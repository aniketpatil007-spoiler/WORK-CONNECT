# WorkConnect AI — local recruitment MVP

WorkConnect AI is an early, mobile-responsive web MVP for connecting workers and employers in India. It implements a complete basic recruitment workflow without external services. **It is not a production-ready recruitment platform or a native mobile app.**

## Run

Requires Node.js 20 or later. No packages or external credentials are needed.

```sh
npm start
```

Visit http://localhost:3000. Register an employer and a worker in separate browser sessions (or sign out between them). Employers can post jobs; workers can create a profile, search jobs and apply; employers can review applicants and update their stage; workers can see that update in their application tracker. Data is saved in `data/db.json`. The landing page's example jobs are illustrative and are not actual listings; all marketplace data starts empty.

Run automated workflow tests with `npm test`. Set `PORT` as an environment variable if needed. `.env.example` documents the available setting; Node does not automatically load that file.

## Implemented

- Email/password registration and login, separate worker/employer roles, password hashing, HTTP-only session cookie and server-side ownership checks.
- Worker profile with location, skills, experience, wage expectations, availability and work preference.
- Employer job creation with salary, location, skills, work type, vacancies, description and urgency.
- Job search, application submission and duplicate prevention.
- Explainable, deterministic matching: skill overlap (60 points), exact city/district match (20), availability (10) and work-type preference (10). Missing skills are shown for human review. This is **not an AI/LLM integration**, and does not automatically reject or hire anyone.
- Employer application review and stage updates, worker application tracking and basic dashboards.
- Responsive web UI and a Node test covering the core workflow and ownership checks.

## Important limitations

This is a **single-process local demonstration**, not safe for real personal data or production deployment. JSON file persistence has no transactional concurrency, backups or database policies. Authentication lacks email verification, password recovery, rate limiting, secure-cookie configuration for HTTPS, session rotation and production monitoring. The app has not received a security or accessibility audit. Do not use real personal data. The application stages are manually set by employers; offers, acceptance, joining and completion are labels, not consent, contract or payment workflows. Vacancy counts do not decrease automatically. Matching does not calculate distance, salary, experience, qualifications or working-hours compatibility, and should not be used as a sole hiring decision. The Google Fonts stylesheet is optional and may be blocked by the site's content security policy; system fonts are used instead.

## Vercel preview (demonstration only)

Import this GitHub repository in Vercel, choose the **Other** framework preset and deploy. `vercel.json` routes API requests to `api/index.js`. No credentials are needed for this preview.

**The preview is not a functioning persistent marketplace.** Vercel instances use separate temporary `/tmp` storage that can disappear at any time. Accounts, sessions, jobs and applications can vanish or be unavailable between requests or instances. Do not enter personal information or use it for real recruitment. A real launch requires hosted persistent storage, managed authentication and the security work described below.

The following are **not implemented**: OTP, Google sign-in, admin role, identity or employer verification, maps and proximity, LLM assistant, resume uploads, messaging, real-time subscriptions, notifications, interviews, worker management, payments, reviews, reporting, moderation, multilingual/voice support, dark mode, native Android/iOS apps, Supabase/PostGIS, or deployment configuration. Urgent jobs are labelled only; no alerts are sent. No demonstration notifications or integrations are represented as real.

## Production roadmap

Before real-world use: migrate to PostgreSQL/Supabase with migrations, transactional writes, row-level security, audit logs, encrypted storage and backups; use managed authentication and recovery with verified email/OTP/Google and rate limits; add HTTPS and secure cookies, CSRF protection, security headers and abuse controls; obtain appropriate privacy, labour-law and accessibility review. Introduce role-specific consent-based transitions, vacancy accounting, moderation and reporting. Add PostGIS with approximate locations, real-time messaging and notifications, and a configurable LLM with validated structured output and human oversight. Build and test a separate Expo app for Android/iOS. External providers require their own credentials and operating costs; none are configured in this MVP.
