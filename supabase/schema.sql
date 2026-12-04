-- WorkConnect AI Supabase Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends Supabase auth.users)
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('worker', 'employer')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Worker profiles
CREATE TABLE public.worker_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  location TEXT,
  skills TEXT,
  experience TEXT,
  salary TEXT,
  availability TEXT,
  preference TEXT,
  bio TEXT,
  phone TEXT,
  share_phone BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Employer profiles / companies
CREATE TABLE public.employer_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  company_name TEXT,
  description TEXT,
  verified BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Job requirements
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  skills TEXT,
  salary TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type = 'Daily wage'),
  description TEXT NOT NULL,
  vacancies INTEGER NOT NULL DEFAULT 1 CHECK (vacancies > 0 AND vacancies <= 10000),
  urgent BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Closed', 'Filled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Job applications
CREATE TABLE public.applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'Applied' CHECK (stage IN ('Applied', 'Under review', 'Shortlisted', 'Interview', 'Offer', 'Accepted', 'Joined', 'Completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(job_id, worker_id)
);

-- Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can view own profile" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Worker profiles policies
CREATE POLICY "Workers can manage own profile" ON public.worker_profiles
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Employers can view worker profiles for their applications" ON public.worker_profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON a.job_id = j.id
      WHERE a.worker_id = worker_profiles.user_id
      AND j.employer_id = auth.uid()
    )
  );

-- Employer profiles policies
CREATE POLICY "Employers can manage own profile" ON public.employer_profiles
  FOR ALL USING (auth.uid() = user_id);

-- Jobs policies
CREATE POLICY "Anyone can view open jobs" ON public.jobs
  FOR SELECT USING (status = 'Open');

CREATE POLICY "Employers can manage own jobs" ON public.jobs
  FOR ALL USING (auth.uid() = employer_id);

-- Applications policies
CREATE POLICY "Workers can view own applications" ON public.applications
  FOR SELECT USING (auth.uid() = worker_id);

CREATE POLICY "Workers can create applications" ON public.applications
  FOR INSERT WITH CHECK (auth.uid() = worker_id);

CREATE POLICY "Employers can view applications for their jobs" ON public.applications
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.jobs WHERE jobs.id = applications.job_id AND jobs.employer_id = auth.uid())
  );

CREATE POLICY "Employers can update application stages for their jobs" ON public.applications
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.jobs WHERE jobs.id = applications.job_id AND jobs.employer_id = auth.uid())
  );

-- Indexes
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_jobs_employer ON public.jobs(employer_id);
CREATE INDEX idx_applications_job ON public.applications(job_id);
CREATE INDEX idx_applications_worker ON public.applications(worker_id);
CREATE INDEX idx_applications_stage ON public.applications(stage);

-- Function to create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, name, role)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'role');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();