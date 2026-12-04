const app = document.querySelector('#app'), nav = document.querySelector('#nav');
let user = null;
// Initialize Supabase client for browser
let supabase = null;
if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
  supabase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
}
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const workCategories = [
  { name: 'Farming & agriculture', jobs: ['Farmer', 'Farm labourer', 'Sowing worker', 'Harvesting worker', 'Weeding worker', 'Irrigation worker', 'Crop sorting worker'] },
  { name: 'Gardening & outdoor work', jobs: ['Gardener', 'Grass cutter', 'Woodcutter'] },
  { name: 'Cleaning & sanitation', jobs: ['House cleaner', 'Shop cleaner', 'Building cleaner', 'Bathroom cleaner', 'Kitchen cleaner', 'Window cleaner', 'Industrial cleaner', 'Water tank cleaner', 'Street cleaner', 'Waste collection worker', 'Pest control worker'] },
  { name: 'Construction & skilled trades', jobs: ['Painter', 'Carpenter', 'Electrician', 'Plumber', 'Mason', 'Construction labourer', 'Welder', 'Technician'] },
  { name: 'Loading, packing & delivery', jobs: ['Loading and unloading worker', 'Packing worker', 'Warehouse labourer', 'Delivery worker', 'Water can delivery worker', 'Driver'] },
  { name: 'Security & household services', jobs: ['Security guard', 'Pet caretaker', 'Cook', 'Dishwasher'] }
];
const trades = workCategories.flatMap(category => category.jobs);
const stages = ['Applied','Under review','Shortlisted','Interview','Offer','Accepted','Joined','Completed'];
async function api(url, options = {}) {
  // Add Supabase auth token to requests if available
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (supabase) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  }
  const response = await fetch(url, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Something went wrong.');
  return data;
}
function toast(message) { const t = document.querySelector('#toast'); t.textContent = message; t.style.display = 'block'; clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => t.style.display = 'none', 4000); }
function go(page) { location.hash = page; }
function navRender() {
  nav.innerHTML = user ? `<a href="#dashboard">Dashboard</a>${user.role === 'worker' ? '<a href="#jobs">Find jobs</a><a href="#profile">My profile</a>' : '<a href="#create">Post a job</a>'}<a href="#applications">Applications</a><button class="btn secondary small" id="logout">Sign out</button>` : '<a href="#how">How it works</a><a href="#login">Sign in</a><a class="btn small" href="#register">Get started →</a>';
  document.querySelector('#logout')?.addEventListener('click', async () => { await api('/api/auth/logout', { method:'POST' }); if (supabase) await supabase.auth.signOut(); user = null; go('home'); render(); });
}
async function home() {
  // Fetch latest jobs for homepage
  let jobs = [];
  try {
    const { jobs: fetchedJobs } = await api('/api/jobs');
    jobs = fetchedJobs.slice(0, 6); // Show latest 6 jobs
  } catch (e) {
    console.warn('Could not load jobs for homepage:', e);
  }
  
  app.innerHTML = `
    <section class="hero">
      <div>
        <span class="pill"><span class="dot"></span> DAILY-WAGE OPPORTUNITIES</span>
        <h1>Find work.<br>Hire workers.<br><span>Get it done.</span></h1>
        <p>India's platform for daily-wage jobs. No recruitment fees for workers. Transparent pay. Local opportunities.</p>
        <div class="actions">
          <a class="btn" href="#register">I'm looking for work →</a>
          <a class="btn secondary" href="#register">I need workers</a>
        </div>
        <div class="trust">✓ Free for workers &nbsp;&nbsp; ✓ Verified employers &nbsp;&nbsp; ✓ Direct contact</div>
      </div>
      <div class="hero-stats">
        <div class="stat"><strong id="stat-jobs">0</strong><span>Active jobs</span></div>
        <div class="stat"><strong id="stat-workers">0</strong><span>Workers registered</span></div>
        <div class="stat"><strong id="stat-cities">0</strong><span>Cities covered</span></div>
      </div>
    </section>
    
    <section class="section" id="live-jobs">
      <div class="section-head">
        <div>
          <span class="eyebrow">LIVE OPPORTUNITIES</span>
          <h2>Latest job postings</h2>
          <p>Real-time listings from verified employers. Updated automatically.</p>
        </div>
        <a class="btn secondary" href="#jobs">View all jobs →</a>
      </div>
      <div class="stack" id="home-jobs">
        ${jobs.length ? jobs.map(j => jobCard(j, true)).join('') : `
          <div class="card empty">
            <strong>No jobs posted yet</strong>
            <p>Be the first to post a requirement or check back soon.</p>
            <a class="btn" href="#register">Post a job</a>
          </div>
        `}
      </div>
    </section>
    
    <section class="section" id="categories">
      <div class="section-head">
        <span class="eyebrow">BROWSE BY CATEGORY</span>
        <h2>Types of daily-wage work</h2>
        <p>Explore work categories. Tap any to filter jobs.</p>
      </div>
      <div class="grid">
        ${workCategories.map(category => `
          <article class="card category-card" data-category="${esc(category.name)}">
            <h3>${esc(category.name)}</h3>
            <div class="tags">${category.jobs.slice(0, 5).map(trade => `<span class="tag">${esc(trade)}</span>`).join('')}${category.jobs.length > 5 ? `<span class="tag">+${category.jobs.length - 5} more</span>` : ''}</div>
            <p class="muted" style="margin-top:8px;font-size:13px">${category.jobs.length} job types</p>
          </article>
        `).join('')}
      </div>
    </section>
    
    <section class="section" id="wage-guide">
      <div class="card">
        <span class="eyebrow">WAGE PLANNING GUIDE</span>
        <h2>Indicative daily worker pay</h2>
        <p>Historical planning estimates for rural Andhra Pradesh, based on January 2026 Labour Bureau observations. These are not live offers, statutory minimum wages, or rates for every location.</p>
        <div class="stack" style="margin:18px 0">
          <div class="row"><strong>Farm work</strong><span>₹530–₹690 / day</span></div>
          <div class="row"><strong>Construction &amp; loading</strong><span>₹520–₹650 / day</span></div>
          <div class="row"><strong>Cleaning</strong><span>₹410–₹510 / day</span></div>
          <div class="row"><strong>Electrician</strong><span>₹650–₹810 / day</span></div>
          <div class="row"><strong>Plumber</strong><span>₹660–₹820 / day</span></div>
        </div>
        <p>Ranges are illustrative estimates of ±10% around selected published observations, rounded outward. Farm work uses two agricultural references. Rates vary by location, skills, hours and season. Employers must check and pay the applicable legal minimum. Agree on pay before work starts; these amounts are worker wages, not platform fees.</p>
        <p style="margin-top:12px"><a class="match" href="https://labourbureau.gov.in/rural-wages" target="_blank" rel="noopener noreferrer">Source: Labour Bureau rural wages ↗</a></p>
      </div>
    </section>
    
    <section class="section" id="how">
      <div class="section-head">
        <span class="eyebrow">HOW IT WORKS</span>
        <h2>Simple, human, effective</h2>
        <p>Everything you need to take the next step, all in one place.</p>
      </div>
      <div class="grid">
        <div class="card"><div class="feature-icon">📝</div><h3>1. Post or apply</h3><p>Employers post requirements in simple language. Workers apply in 2 minutes — even without a resume.</p></div>
        <div class="card"><div class="feature-icon">🤖</div><h3>2. AI matches</h3><p>Our system scores compatibility by skills, experience, distance, salary &amp; availability — with clear reasons.</p></div>
        <div class="card"><div class="feature-icon">💬</div><h3>3. Connect directly</h3><p>Message, schedule interviews, share documents — all inside the platform.</p></div>
        <div class="card"><div class="feature-icon">✅</div><h3>4. Track work</h3><p>Track pipeline, attendance, wages and reviews. Rehire trusted workers in one tap.</p></div>
      </div>
    </section>
    
    <div class="cta">
      <div>
        <h2>Ready for what's next?</h2>
        <p>Create an account and make your next connection today.</p>
      </div>
      <a class="btn secondary" href="#register">Get started for free →</a>
    </div>
  `;
  
  // Update stats
  try {
    const [{ jobs: allJobs }, { applications: allApps }] = await Promise.all([
      api('/api/jobs'),
      api('/api/applications')
    ]);
    document.querySelector('#stat-jobs').textContent = allJobs.filter(j => j.status === 'Open').length;
    document.querySelector('#stat-workers').textContent = allApps.length; // approximate
    const cities = new Set(allJobs.map(j => j.location.toLowerCase()));
    document.querySelector('#stat-cities').textContent = cities.size;
  } catch (e) {
    console.warn('Stats load failed:', e);
  }
  
  // Category card click handlers
  document.querySelectorAll('.category-card').forEach(card => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      const cat = card.dataset.category;
      const firstJobInCat = workCategories.find(c => c.name === cat)?.jobs[0];
      if (firstJobInCat) {
        go('jobs');
        setTimeout(() => {
          const searchInput = document.querySelector('#search [name=q]');
          if (searchInput) {
            searchInput.value = firstJobInCat;
            searchInput.form?.requestSubmit?.();
          }
        }, 100);
      }
    });
  });
}
function addFarmContent() {
  const translations = {
    en: ['Farm work', 'Sowing, harvesting, weeding, irrigation, crop sorting and other farm work.'],
    hi: ['खेती का काम', 'बुवाई, कटाई, निराई, सिंचाई, फसल छँटाई और अन्य कृषि कार्य।'],
    kn: ['ಕೃಷಿ ಕೆಲಸ', 'ಬಿತ್ತನೆ, ಕೊಯ್ಲು, ಕಳೆ ತೆಗೆಯುವುದು, ನೀರಾವರಿ ಮತ್ತು ಬೆಳೆ ವಿಂಗಡಣೆ.'],
    te: ['వ్యవసాయ పని', 'విత్తడం, కోత, కలుపు తీయడం, ನೀర్ పెట్టడం మరియు పంట వేరు చేయడం.'],
    ta: ['விவசாய வேலை', 'விதைத்தல், அறுவடை, களை எடுத்தல், நீர்ப்பாசனம் மற்றும் பயிர் தரம் பிரித்தல்.'],
    mr: ['शेतीचे काम', 'पेरणी, कापणी, तण काढणे, सिंचन आणि पिकांची वर्गवारी.']
  };
  const section = document.createElement('section');
  section.className = 'card';
  section.innerHTML = `<div class="row"><div><span class="eyebrow">DAILY-WAGE OPPORTUNITIES</span><h2 id="farm-title">Farm work</h2></div><div class="field"><label for="farm-language">Farm information language</label><select id="farm-language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="kn">ಕನ್ನಡ</option><option value="te">తెలుగు</option><option value="ta">தமிழ்</option><option value="mr">मराठी</option></select></div></div><p id="farm-description"></p><p class="muted">Agree on the daily wage, working hours and responsibilities before starting.</p><div class="actions"><a class="btn" href="${user ? (user.role === 'worker' ? '#jobs' : '#create') : '#register'}">${user?.role === 'employer' ? 'Post a requirement' : 'Find work'} →</a></div>`;
  const update = () => { const [title, description] = translations[section.querySelector('#farm-language').value]; section.querySelector('#farm-title').textContent = title; section.querySelector('#farm-description').textContent = description; };
  section.querySelector('#farm-language').addEventListener('change', update);
  update();
  app.querySelector('.stats').after(section);
  section.insertAdjacentHTML('afterend', `<section class="section"><div class="section-head"><span class="eyebrow">FIND YOUR KIND OF WORK</span><h2>Daily-wage work categories</h2><p>Explore the types of work employers can post. These are categories, not guaranteed open jobs.</p></div><div class="grid">${workCategories.map(category => `<article class="card"><h3>${esc(category.name)}</h3><div class="tags">${category.jobs.map(trade => `<span class="tag">${esc(trade)}</span>`).join('')}</div></article>`).join('')}</div><div class="actions"><a class="btn" href="${user ? (user.role === 'worker' ? '#jobs' : '#create') : '#register'}">${user?.role === 'employer' ? 'Post a requirement' : 'Find available jobs'} →</a></div></section>`);
  section.insertAdjacentHTML('afterend', `<section class="section"><div class="card"><span class="eyebrow">WAGE PLANNING GUIDE</span><h2>Indicative daily worker pay</h2><p>Historical planning estimates for rural Andhra Pradesh, based on January 2026 Labour Bureau observations. These are not live offers, statutory minimum wages, or rates for every location.</p><div class="stack" style="margin:18px 0"><div class="row"><strong>Farm work</strong><span>₹530–₹690 / day</span></div><div class="row"><strong>Construction &amp; loading</strong><span>₹520–₹650 / day</span></div><div class="row"><strong>Cleaning</strong><span>₹410–₹510 / day</span></div><div class="row"><strong>Electrician</strong><span>₹650–₹810 / day</span></div><div class="row"><strong>Plumber</strong><span>₹660–₹820 / day</span></div></div><p>Ranges are illustrative estimates of ±10% around selected published observations, rounded outward. Farm work uses two agricultural references. Rates vary by location, skills, hours and season. Employers must check and pay the applicable legal minimum. Agree on pay before work starts; these amounts are worker wages, not platform fees.</p><p style="margin-top:12px"><a class="match" href="https://labourbureau.gov.in/rural-wages" target="_blank" rel="noopener noreferrer">Source: Labour Bureau rural wages ↗</a></p></div></section>`);
}
function auth(register) {
  const isOTP = register && supabase && false; // Enable OTP when needed
  app.innerHTML = `<div class="card form-card"><span class="eyebrow">WELCOME TO WORKCONNECT</span><h1>${register ? 'Create your account' : 'Welcome back'}</h1><p>${register ? 'Let\'s find the right opportunity for you.' : 'Sign in to continue to your workspace.'}</p>
    <div id="auth-tabs" class="auth-tabs" style="display:flex;gap:8px;margin-bottom:16px;border-bottom:1px solid #e8edf5;padding-bottom:8px">
      ${!register ? `<button type="button" class="auth-tab active" data-mode="password">Password</button><button type="button" class="auth-tab" data-mode="otp">Email OTP</button>` : ''}
    </div>
    <form id="auth" data-mode="${register ? 'register' : 'password'}">
      ${register ? `<div class="field"><label for="name">Full name</label><input id="name" name="name" required autocomplete="name"></div><div class="field"><label for="role">I am here to</label><select id="role" name="role"><option value="worker">Find work</option><option value="employer">Hire workers</option></select></div>` : ''}
      <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" required autocomplete="email"></div>
      <div id="password-field" class="field" style="display:${register || !isOTP ? 'block' : 'none'}"><label for="password">Password</label><input id="password" name="password" type="password" minlength="8" required autocomplete="${register ? 'new-password' : 'current-password'}"></div>
      <div id="otp-field" class="field" style="display:none"><label for="otp">OTP Code</label><input id="otp" name="otp" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="Enter 6-digit code"><div class="otp-actions" style="margin-top:8px"><button type="button" class="btn secondary small" id="resend-otp" style="display:none">Resend code</button><span id="otp-timer" class="muted" style="margin-left:8px"></span></div></div>
      ${register ? '<div class="field"><label><input type="checkbox" name="terms" required> I agree to the Terms of Service and Privacy Policy</label></div>' : ''}
      <button class="btn" id="auth-submit">${register ? 'Create account' : 'Sign in'} →</button>
      <div id="auth-status" class="notice" style="display:none;margin-top:12px"></div>
    </form>
    <p class="muted" style="margin-top:20px">${register ? 'Already have an account? <a href="#login">Sign in</a>' : 'New here? <a href="#register">Create an account</a>'}</p></div>`;
  
  // Tab switching
  document.querySelectorAll('.auth-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      document.querySelector('#auth').dataset.mode = mode;
      document.querySelector('#password-field').style.display = mode === 'password' ? 'block' : 'none';
      document.querySelector('#otp-field').style.display = mode === 'otp' ? 'block' : 'none';
      document.querySelector('#auth-submit').textContent = mode === 'otp' ? 'Send code →' : 'Sign in →';
      clearOTPState();
    });
  });
  
  let otpTimer = null;
  let otpSeconds = 0;
  function startOTPTimer() {
    otpSeconds = 60;
    document.querySelector('#resend-otp').style.display = 'none';
    document.querySelector('#otp-timer').textContent = `Resend in ${otpSeconds}s`;
    otpTimer = setInterval(() => {
      otpSeconds--;
      document.querySelector('#otp-timer').textContent = otpSeconds > 0 ? `Resend in ${otpSeconds}s` : '';
      if (otpSeconds <= 0) {
        clearInterval(otpTimer);
        document.querySelector('#resend-otp').style.display = 'inline-flex';
        document.querySelector('#otp-timer').textContent = '';
      }
    }, 1000);
  }
  function clearOTPState() {
    if (otpTimer) clearInterval(otpTimer);
    document.querySelector('#otp').value = '';
    document.querySelector('#resend-otp').style.display = 'none';
    document.querySelector('#otp-timer').textContent = '';
  }
  
  document.querySelector('#resend-otp')?.addEventListener('click', async () => {
    const email = document.querySelector('#email').value;
    if (!email) return toast('Enter your email first');
    try {
      if (supabase) {
        await supabase.auth.signInWithOtp({ email });
        startOTPTimer();
        toast('OTP sent');
      }
    } catch(err) { toast(err.message); }
  });
  
  document.querySelector('#auth').onsubmit = async e => { 
    e.preventDefault(); 
    try { 
      const form = e.target;
      const mode = form.dataset.mode;
      const data = Object.fromEntries(new FormData(form));
      const statusEl = document.querySelector('#auth-status');
      statusEl.style.display = 'none';
      
      if (register) {
        if (!data.terms) return toast('Please accept the terms');
        if (supabase) {
          const { data: authData, error } = await supabase.auth.signUp({ 
            email: data.email, 
            password: data.password,
            options: { data: { name: data.name, role: data.role } }
          });
          if (error) throw Error(error.message);
          if (authData.user?.identities?.length === 0) throw Error('This email is already registered');
          statusEl.style.display = 'block';
          statusEl.innerHTML = 'Account created! <strong>Check your email to verify your account.</strong> You can sign in after verification.';
          statusEl.className = 'notice';
          setTimeout(() => go('login'), 3000);
        } else {
          const result = await api('/api/auth/register', { method:'POST', body:data });
          toast(result.message);
          go('login');
        }
      } else if (mode === 'otp') {
        if (supabase) {
          if (!data.otp || data.otp.length !== 6) throw Error('Enter the 6-digit code');
          const { data: authData, error } = await supabase.auth.verifyOtp({ email: data.email, token: data.otp, type: 'email' });
          if (error) throw Error(error.message);
          const { data: profile } = await supabase.from('users').select('name,role').eq('id', authData.user.id).single();
          user = { id: authData.user.id, name: profile?.name || '', email: authData.user.email, role: profile?.role || '' };
          go('dashboard'); render();
        }
      } else {
        if (supabase) {
          const { data: authData, error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
          if (error) throw Error(error.message);
          const { data: profile } = await supabase.from('users').select('name,role').eq('id', authData.user.id).single();
          user = { id: authData.user.id, name: profile?.name || '', email: authData.user.email, role: profile?.role || '' };
          go('dashboard'); render();
        } else {
          const result = await api('/api/auth/login', { method:'POST', body:data });
          user = result.user;
          go('dashboard'); render();
        }
      }
    } catch(err) { 
      const statusEl = document.querySelector('#auth-status');
      statusEl.style.display = 'block';
      statusEl.textContent = err.message;
      statusEl.className = 'notice';
      statusEl.style.background = '#fee';
      statusEl.style.borderColor = '#fcc';
      statusEl.style.color = '#c00';
      toast(err.message); 
    } 
  };
  
  // Auto-send OTP when switching to OTP tab
  if (supabase) {
    document.querySelector('[data-mode="otp"]')?.addEventListener('click', async () => {
      const email = document.querySelector('#email').value;
      if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        try {
          await supabase.auth.signInWithOtp({ email });
          startOTPTimer();
          toast('OTP sent to your email');
        } catch(err) { console.warn(err); }
      }
    });
  }
}
function heading(title, subtitle, action = '') { return `<div class="page-head"><div><span class="eyebrow">YOUR WORKSPACE</span><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${action}</div>`; }
async function profile() {
  const { profile: p } = await api('/api/profile');
  app.innerHTML = `${heading('Your worker profile','Tell employers what you do best.')}<div class="card form-card" style="margin:0 0 60px"><form id="profile"><div class="form-grid"><div class="field"><label>City or district *</label><input name="location" required value="${esc(p.location)}" placeholder="e.g. Pune"></div><div class="field"><label>Skills, separated by commas *</label><input name="skills" required value="${esc(p.skills)}" placeholder="e.g. electrical, wiring"></div><div class="field"><label>Experience</label><input name="experience" value="${esc(p.experience)}" placeholder="e.g. 3 years"></div><div class="field"><label>Expected salary or wage</label><input name="salary" value="${esc(p.salary)}" placeholder="e.g. ₹800 per day"></div><div class="field"><label>Availability</label><select name="availability">${['Available now','Available later','Not available'].map(x => `<option ${p.availability === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field"><label>Preferred work type</label><select name="preference">${['Daily wage'].map(x => `<option ${p.preference === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field full"><label>Phone number (optional)</label><input name="phone" type="tel" autocomplete="tel" value="${esc(p.phone)}" placeholder="e.g. +91 98765 43210"><label><input type="checkbox" name="sharePhone" value="yes" ${p.sharePhone ? 'checked' : ''} style="width:auto"> Share my phone with an employer after they mark my application Accepted, Joined or Completed. These stages are currently set by the employer.</label></div><div class="field full"><label>About your work</label><textarea name="bio" placeholder="Share a little about your experience">${esc(p.bio)}</textarea></div></div><button class="btn">Save profile</button></form></div>`;
  document.querySelector('#profile').onsubmit = async e => { e.preventDefault(); try { const data = Object.fromEntries(new FormData(e.target)); data.sharePhone = data.sharePhone === 'yes'; await api('/api/profile', { method:'PUT', body:data }); toast('Profile saved.'); go('dashboard'); } catch(err) { toast(err.message); } };
}
async function create() {
  app.innerHTML = `${heading('Post a requirement','Tell workers what you need.')}<div class="card form-card" style="margin:0 0 60px"><form id="create"><div class="form-grid">${[['title','Job title','e.g. Farmer, painter, cleaner'],['company','Business or contractor name','Your business'],['location','City or district','e.g. Bengaluru'],['salary','Salary or daily wage','e.g. ₹800 per day'],['skills','Required skills, separated by commas','e.g. wiring, electrical'],['vacancies','Number of openings','1']].map(([n,l,p]) => `<div class="field"><label>${l}${n !== 'skills' ? ' *' : ''}</label><input name="${n}" placeholder="${p}" ${n !== 'skills' ? 'required' : ''} ${n === 'vacancies' ? 'type="number" min="1" max="10000"' : n === 'title' ? 'list="trades"' : ''}></div>`).join('')}<datalist id="trades">${trades.map(t => `<option value="${esc(t)}"></option>`).join('')}</datalist><div class="field"><label>Employment type *</label><select name="type">${['Daily wage'].map(x => `<option>${x}</option>`).join('')}</select></div><div class="field"><label>Urgency</label><select name="urgent"><option value="">Normal</option><option value="yes">Urgent</option></select></div><div class="field full"><label>Responsibilities and details *</label><textarea name="description" required placeholder="Describe the work, hours and requirements"></textarea></div></div><button class="btn">Publish requirement →</button></form></div>`;
  document.querySelector('#create').onsubmit = async e => { e.preventDefault(); try { const b = Object.fromEntries(new FormData(e.target)); b.urgent = !!b.urgent; await api('/api/jobs', { method:'POST', body:b }); toast('Requirement published.'); go('dashboard'); } catch(err) { toast(err.message); } };
}
function jobCard(j, canApply) { return `<article class="card job-card"><div class="row"><div><h3>${esc(j.title)} ${j.urgent ? '<span class="stage">Urgent</span>' : ''}</h3><div class="company">${esc(j.company)} · ${esc(j.location)}</div></div>${j.match ? `<span class="match">${j.match.score}% match</span>` : ''}</div><div class="tags"><span class="tag">${esc(j.type)}</span><span class="tag">${esc(j.salary)}</span><span class="tag">${j.vacancies} opening(s)</span></div><p class="description">${esc(j.description)}</p><div class="muted">Skills: ${esc(j.skills || 'Not specified')}</div>${j.match ? `<div class="notice">Match is an advisory score, not a hiring decision. ${esc(j.match.reasons.join(' · ') || 'Add more profile details for relevant matches.')}</div>` : ''}${canApply ? `<div class="bottom row"><span class="muted">Posted ${new Date(j.createdAt).toLocaleDateString()}</span><button class="btn small apply" data-id="${esc(j.id)}">Apply now →</button></div>` : ''}</article>`; }
async function jobs() {
  app.innerHTML = `${heading('Find your next opportunity','Explore work that fits your skills and location.')}<form class="filters" id="search"><input name="q" placeholder="Job title, skill or company" aria-label="Search jobs"><input name="location" placeholder="City or district" aria-label="Location"><button class="btn">Search</button></form><div id="results" class="stack"></div>`;
  async function load() { const params = new URLSearchParams(new FormData(document.querySelector('#search'))); const { jobs } = await api('/api/jobs?' + params); document.querySelector('#results').innerHTML = jobs.length ? jobs.map(j => jobCard(j, user.role === 'worker')).join('') : '<div class="card empty"><strong>No jobs found</strong>Try another search or check back later.</div>'; document.querySelectorAll('.apply').forEach(b => b.onclick = async () => { try { await api(`/api/jobs/${b.dataset.id}/apply`, { method:'POST' }); toast('Application submitted!'); } catch(err) { toast(err.message); } }); }
  document.querySelector('#results').insertAdjacentHTML('beforebegin', `<div class="notice"><strong>Popular daily-wage work:</strong> ${trades.map(t => `<button type="button" class="tag trade-filter" data-trade="${esc(t)}">${esc(t)}</button>`).join(' ')}</div>`); document.querySelectorAll('.trade-filter').forEach(b => b.onclick = () => { document.querySelector('[name=q]').value = b.dataset.trade; load().catch(err => toast(err.message)); });
  document.querySelector('#search').onsubmit = e => { e.preventDefault(); load().catch(err => toast(err.message)); }; await load();
}
async function applications() {
  const { applications: items } = await api('/api/applications');
  app.innerHTML = `${heading('Application tracker',user.role === 'worker' ? 'See where your applications stand.' : 'Review candidates and update their progress.')}<div class="stack">${items.length ? items.map(a => `<article class="card job-card"><div class="row"><div><h3>${esc(a.job.title)}</h3><div class="company">${esc(a.job.company)} · ${esc(a.job.location)}</div></div><span class="stage">${esc(a.stage)}</span></div>${a.worker ? `<p class="description"><strong>${esc(a.worker.name)}</strong> · ${esc(a.worker.email)}<br>Skills: ${esc(a.profile?.skills)} · ${esc(a.profile?.experience || 'Experience not specified')}</p>${a.profile?.phone ? `<p class="description">Phone: <a href="tel:${esc(a.profile.phone)}">${esc(a.profile.phone)}</a></p>` : ''}<div class="notice">${a.match?.score ?? 0}% advisory match · ${esc(a.match?.reasons.join(' · ') || 'Review profile')}</div><label for="stage-${a.id}">Update stage</label><select id="stage-${a.id}" class="update" data-id="${a.id}">${stages.map(s => `<option ${a.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : `<p class="description">Applied ${new Date(a.createdAt).toLocaleDateString()}</p>`}</article>`).join('') : '<div class="card empty"><strong>No applications yet</strong>Your recruitment activity will appear here.</div>'}</div>`;
  document.querySelectorAll('.update').forEach(el => el.onchange = async () => { try { await api(`/api/applications/${el.dataset.id}`, { method:'PATCH', body:{ stage:el.value } }); toast('Application stage updated.'); await applications(); } catch(err) { toast(err.message); } });
}
async function dashboard() {
  if (user.role === 'worker') { const [{ applications: a }, { profile: p }, { jobs: j }] = await Promise.all([api('/api/applications'),api('/api/profile'),api('/api/jobs')]); app.innerHTML = `${heading(`Welcome, ${user.name}`, 'Your next opportunity starts here.', '<a class="btn" href="#jobs">Explore jobs →</a>')}<div class="grid"><div class="card"><span class="eyebrow">YOUR APPLICATIONS</span><h2>${a.length}</h2><p>Applications submitted</p><a href="#applications" class="match">View tracker →</a></div><div class="card"><span class="eyebrow">YOUR PROFILE</span><h2>${p.location && p.skills ? 'Ready' : 'Get started'}</h2><p>Help employers get to know you.</p><a href="#profile" class="match">Edit profile →</a></div><div class="card"><span class="eyebrow">OPEN OPPORTUNITIES</span><h2>${j.length}</h2><p>Jobs available to explore</p><a href="#jobs" class="match">Find work →</a></div></div><section class="section"><div class="row"><h2>Explore opportunities</h2><a class="match" href="#jobs">View all →</a></div><div class="stack">${j.slice(0,3).map(x => jobCard(x, false)).join('') || '<div class="card empty"><strong>No jobs posted yet</strong>Check back soon.</div>'}</div></section>`; }
  else { const [{ jobs: j }, { applications: a }] = await Promise.all([api('/api/employer/jobs'),api('/api/applications')]); app.innerHTML = `${heading(`Welcome, ${user.name}`, 'Manage your hiring in one place.', '<a class="btn" href="#create">+ Post a requirement</a>')}<div class="grid"><div class="card"><span class="eyebrow">ACTIVE REQUIREMENTS</span><h2>${j.length}</h2><p>Published job requirements</p></div><div class="card"><span class="eyebrow">APPLICATIONS</span><h2>${a.length}</h2><p>Workers interested in your jobs</p><a href="#applications" class="match">Review applications →</a></div><div class="card"><span class="eyebrow">SHORTLISTED</span><h2>${a.filter(x => x.stage === 'Shortlisted').length}</h2><p>Candidates shortlisted</p></div></div><section class="section"><h2>Your requirements</h2><div class="stack">${j.length ? j.map(x => `<div class="card job-card"><div class="row"><div><h3>${esc(x.title)}</h3><div class="company">${esc(x.company)} · ${esc(x.location)}</div></div><span class="stage">${x.applications} applications</span></div><div class="tags"><span class="tag">${esc(x.type)}</span><span class="tag">${esc(x.salary)}</span><span class="tag">${x.vacancies} openings</span></div></div>`).join('') : '<div class="card empty"><strong>No requirements yet</strong>Post your first job to start receiving applications.</div>'}</div></section>`; }
}
async function initializeAuth() {
  if (supabase) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      const { data: profile } = await supabase.from('users').select('name,role').eq('id', session.user.id).single();
      if (profile) { user = { id: session.user.id, name: profile.name, email: session.user.email, role: profile.role }; }
    }
  } else {
    const res = await fetch('/api/me');
    const data = await res.json();
    user = data.user;
  }
}
async function render() {
  if (!user) await initializeAuth();
  navRender(); let page = location.hash.slice(1) || 'home'; if (page === 'how') { page = 'home'; setTimeout(() => document.querySelector('#how')?.scrollIntoView(), 0); }
  if (!user && !['home','login','register'].includes(page)) { go('login'); return; }
  try { if (page === 'home') { await home(); } else if (page === 'login' || page === 'register') auth(page === 'register'); else if (page === 'dashboard') await dashboard(); else if (page === 'jobs') await jobs(); else if (page === 'profile' && user.role === 'worker') await profile(); else if (page === 'create' && user.role === 'employer') await create(); else if (page === 'applications') await applications(); else { await home(); } } catch(err) { app.innerHTML = '<div class="card empty"><strong>Something went wrong</strong>Please try again.</div>'; toast(err.message); }
}
window.addEventListener('hashchange', render);
initializeAuth().then(render).catch(() => { app.innerHTML = '<div class="card empty"><strong>Unable to connect</strong>Please check the server and refresh.</div>'; });