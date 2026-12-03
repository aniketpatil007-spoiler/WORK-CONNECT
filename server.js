const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const dataDir = process.env.DATA_DIR || (process.env.VERCEL ? path.join('/tmp', 'workconnect-data') : path.join(__dirname, 'data'));
const dataFile = path.join(dataDir, 'db.json');
fs.mkdirSync(dataDir, { recursive: true });
const empty = () => ({ users: [], profiles: [], jobs: [], applications: [], sessions: [] });
let db = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : empty();
function save() { fs.writeFileSync(dataFile, JSON.stringify(db, null, 2)); }
const id = () => crypto.randomUUID();
const stages = ['Applied', 'Under review', 'Shortlisted', 'Interview', 'Offer', 'Accepted', 'Joined', 'Completed'];
const text = (v, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const list = v => text(v).split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
function match(profile, job) {
  const required = list(job.skills), have = list(profile.skills);
  const matched = required.filter(s => have.includes(s));
  const missing = required.filter(s => !have.includes(s));
  let score = required.length ? Math.round(60 * matched.length / required.length) : 60;
  const reasons = [];
  if (matched.length) reasons.push(`Matching skills: ${matched.join(', ')}`);
  if (missing.length) reasons.push(`Skills to review: ${missing.join(', ')}`);
  if (profile.location && job.location && profile.location.toLowerCase() === job.location.toLowerCase()) { score += 20; reasons.push('Same city or district'); }
  if (profile.availability === 'Available now') { score += 10; reasons.push('Available now'); }
  if (profile.preference && profile.preference === job.type) { score += 10; reasons.push('Employment type matches preference'); }
  return { score, reasons };
}
function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}
function cookie(req) { return (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('session='))?.slice(8); }
function userFor(req) {
  const token = cookie(req);
  const session = db.sessions.find(s => s.token === token && s.expires > Date.now());
  return session && db.users.find(u => u.id === session.userId);
}
function publicUser(u) { return { id: u.id, name: u.name, email: u.email, role: u.role }; }
async function body(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw Error('Request too large'); }
  return JSON.parse(raw || '{}');
}
function fail(res, status, error) { return send(res, status, { error }); }
async function api(req, res, url) {
  const method = req.method, p = url.pathname;
  if (p === '/api/auth/register' && method === 'POST') {
    const b = await body(req), name = text(b.name, 100), email = text(b.email, 200).toLowerCase();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 200 || !['worker', 'employer'].includes(b.role)) return fail(res, 400, 'Enter a name, valid email, password of at least 8 characters and account type.');
    if (db.users.some(u => u.email === email)) return fail(res, 409, 'An account with this email already exists.');
    const salt = crypto.randomBytes(16).toString('hex');
    const u = { id: id(), name, email, role: b.role, salt, hash: crypto.scryptSync(b.password, salt, 64).toString('hex') };
    db.users.push(u); save();
    return send(res, 201, { message: 'Account created. Please sign in.' });
  }
  if (p === '/api/auth/login' && method === 'POST') {
    const b = await body(req), u = db.users.find(x => x.email === text(b.email, 200).toLowerCase());
    if (!u || typeof b.password !== 'string' || b.password.length > 200 || !crypto.timingSafeEqual(Buffer.from(u.hash, 'hex'), crypto.scryptSync(b.password, u.salt, 64))) return fail(res, 401, 'Invalid email or password.');
    const token = crypto.randomBytes(32).toString('hex');
    db.sessions.push({ token, userId: u.id, expires: Date.now() + 7 * 86400000 }); save();
    return send(res, 200, { user: publicUser(u) }, { 'Set-Cookie': `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${process.env.VERCEL ? '; Secure' : ''}` });
  }
  if (p === '/api/auth/logout' && method === 'POST') {
    db.sessions = db.sessions.filter(s => s.token !== cookie(req)); save();
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }
  const user = userFor(req);
  if (p === '/api/me' && method === 'GET') return send(res, 200, { user: user ? publicUser(user) : null });
  if (!user) return fail(res, 401, 'Please sign in.');
  if (p === '/api/profile' && user.role === 'worker') {
    if (method === 'GET') return send(res, 200, { profile: db.profiles.find(x => x.userId === user.id) || {} });
    if (method === 'PUT') {
      const b = await body(req);
      const phone = text(b.phone, 20);
      if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone)) return fail(res, 400, 'Enter a valid phone number.');
      const profile = { userId: user.id, location: text(b.location, 100), skills: text(b.skills), experience: text(b.experience, 100), salary: text(b.salary, 100), availability: text(b.availability, 50), preference: text(b.preference, 50), bio: text(b.bio, 1000), phone, sharePhone: b.sharePhone === true };
      db.profiles = db.profiles.filter(x => x.userId !== user.id); db.profiles.push(profile); save();
      return send(res, 200, { profile });
    }
  }
  if (p === '/api/jobs' && method === 'GET') {
    const q = text(url.searchParams.get('q'), 100).toLowerCase(), location = text(url.searchParams.get('location'), 100).toLowerCase();
    const profile = db.profiles.find(x => x.userId === user.id);
    const jobs = db.jobs.filter(j => j.status === 'Open' && j.type === 'Daily wage' && (!q || [j.title, j.skills, j.company].join(' ').toLowerCase().includes(q)) && (!location || j.location.toLowerCase().includes(location))).map(j => ({ ...j, ...(profile ? { match: match(profile, j) } : {}) }));
    return send(res, 200, { jobs });
  }
  if (p === '/api/jobs' && method === 'POST' && user.role === 'employer') {
    const b = await body(req);
    const job = { id: id(), employerId: user.id, title: text(b.title, 120), company: text(b.company, 120), location: text(b.location, 100), skills: text(b.skills), salary: text(b.salary, 100), type: text(b.type, 50), description: text(b.description, 2000), vacancies: Number(b.vacancies), urgent: !!b.urgent, status: 'Open', createdAt: new Date().toISOString() };
    if (!job.title || !job.company || !job.location || !job.salary || job.type !== 'Daily wage' || !job.description || !Number.isInteger(job.vacancies) || job.vacancies < 1 || job.vacancies > 10000) return fail(res, 400, 'Complete all required fields, select daily wage, and enter a valid number of openings.');
    db.jobs.push(job); save(); return send(res, 201, { job });
  }
  if (p === '/api/employer/jobs' && method === 'GET' && user.role === 'employer') {
    return send(res, 200, { jobs: db.jobs.filter(j => j.employerId === user.id).map(j => ({ ...j, applications: db.applications.filter(a => a.jobId === j.id).length })) });
  }
  const apply = p.match(/^\/api\/jobs\/([^/]+)\/apply$/);
  if (apply && method === 'POST' && user.role === 'worker') {
    const job = db.jobs.find(j => j.id === apply[1] && j.status === 'Open' && j.type === 'Daily wage');
    if (!job) return fail(res, 404, 'Job not found.');
    if (!db.profiles.some(x => x.userId === user.id && x.location && x.skills)) return fail(res, 400, 'Add your location and skills to your profile before applying.');
    if (db.applications.some(a => a.jobId === job.id && a.workerId === user.id)) return fail(res, 409, 'You have already applied to this job.');
    const application = { id: id(), jobId: job.id, workerId: user.id, stage: 'Applied', createdAt: new Date().toISOString() };
    db.applications.push(application); save(); return send(res, 201, { application });
  }
  if (p === '/api/applications' && method === 'GET') {
    const applications = db.applications.filter(a => user.role === 'worker' ? a.workerId === user.id : db.jobs.some(j => j.id === a.jobId && j.employerId === user.id)).map(a => {
      const job = db.jobs.find(j => j.id === a.jobId), worker = db.users.find(u => u.id === a.workerId), profile = db.profiles.find(x => x.userId === a.workerId);
      const publicProfile = profile && (({ phone, sharePhone, ...rest }) => ({ ...rest, ...((a.stage === 'Accepted' || a.stage === 'Joined' || a.stage === 'Completed') && sharePhone && phone ? { phone } : {}) }))(profile);
      return { ...a, job: { id: job.id, title: job.title, company: job.company, location: job.location }, ...(user.role === 'employer' ? { worker: { name: worker.name, email: worker.email }, profile: publicProfile, match: profile ? match(profile, job) : null } : {}) };
    });
    return send(res, 200, { applications });
  }
  const update = p.match(/^\/api\/applications\/([^/]+)$/);
  if (update && method === 'PATCH' && user.role === 'employer') {
    const a = db.applications.find(x => x.id === update[1]), job = a && db.jobs.find(j => j.id === a.jobId && j.employerId === user.id);
    if (!job) return fail(res, 404, 'Application not found.');
    const b = await body(req);
    if (!stages.includes(b.stage)) return fail(res, 400, 'Invalid stage.');
    a.stage = b.stage; save(); return send(res, 200, { application: a });
  }
  return fail(res, 404, 'Not found.');
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
    const file = files[url.pathname];
    if (!file || req.method !== 'GET') return fail(res, 404, 'Not found.');
    res.writeHead(200, { 'Content-Type': `${file[1]}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com; script-src 'self'; base-uri 'none'; frame-ancestors 'none'" });
    fs.createReadStream(path.join(__dirname, 'public', file[0])).pipe(res);
  } catch (err) { console.error(err); if (!res.headersSent) fail(res, 400, 'Unable to process request.'); else res.end(); }
});
if (require.main === module) server.listen(process.env.PORT || 3000, () => console.log(`WorkConnect AI running at http://localhost:${process.env.PORT || 3000}`));
module.exports = server;
module.exports.server = server;
module.exports.match = match;
