const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'workconnect-test-'));
const { server, match } = require('../server');
after(() => { server.close(); fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }); });
test('complete recruitment workflow and ownership controls', async () => {
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function req(url, method = 'GET', body, cookie) {
    const r = await fetch(base + url, { method, headers: { 'Content-Type':'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status:r.status, data:await r.json(), cookie:r.headers.get('set-cookie')?.split(';')[0] };
  }
  for (const [name, email, role] of [['Employer','employer@test.in','employer'],['Worker','worker@test.in','worker'],['Other','other@test.in','employer']]) {
    assert.equal((await req('/api/auth/register','POST',{ name,email,role,password:'password123' })).status,201);
  }
  assert.equal((await req('/api/auth/login','POST',{email:'worker@test.in',password:'wrong'})).status,401);
  const employer = (await req('/api/auth/login','POST',{email:'employer@test.in',password:'password123'})).cookie;
  const worker = (await req('/api/auth/login','POST',{email:'worker@test.in',password:'password123'})).cookie;
  const other = (await req('/api/auth/login','POST',{email:'other@test.in',password:'password123'})).cookie;
  assert.equal((await req('/api/jobs','POST',{title:'bad'}, worker)).status,404);
  const job = await req('/api/jobs','POST',{title:'Electrician',company:'Example Co',location:'Pune',salary:'₹800/day',skills:'wiring, electrical',type:'Daily wage',description:'Wiring work',vacancies:2}, employer);
  assert.equal(job.status,201);
  assert.equal((await req(`/api/jobs/${job.data.job.id}/apply`,'POST',{},worker)).status,400);
  assert.equal((await req('/api/profile','PUT',{location:'Pune',skills:'wiring',availability:'Available now',preference:'Daily wage',phone:'+91 98765 43210',sharePhone:true},worker)).status,200);
  const found = await req('/api/jobs?q=electrician&location=pune','GET',null,worker);
  assert.equal(found.data.jobs.length,1);
  assert.equal(found.data.jobs[0].match.score,70);
  assert.match(found.data.jobs[0].match.reasons.join(' '), /electrical/);
  const application = await req(`/api/jobs/${job.data.job.id}/apply`,'POST',{},worker);
  assert.equal(application.status,201);
  assert.equal((await req(`/api/jobs/${job.data.job.id}/apply`,'POST',{},worker)).status,409);
  const employerApplications = (await req('/api/applications','GET',null,employer)).data.applications;
  assert.equal(employerApplications.length,1);
  assert.equal(employerApplications[0].profile.phone, undefined);
  assert.equal((await req(`/api/applications/${application.data.application.id}`,'PATCH',{stage:'Shortlisted'},other)).status,404);
  assert.equal((await req(`/api/applications/${application.data.application.id}`,'PATCH',{stage:'Shortlisted'},employer)).status,200);
  assert.equal((await req('/api/applications','GET',null,worker)).data.applications[0].stage,'Shortlisted');
  assert.equal((await req(`/api/applications/${application.data.application.id}`,'PATCH',{stage:'Accepted'},employer)).status,200);
  assert.equal((await req('/api/applications','GET',null,employer)).data.applications[0].profile.phone, '+91 98765 43210');
  assert.equal((await req('/api/profile','PUT',{location:'Pune',skills:'wiring',phone:'+91 98765 43210',sharePhone:false},worker)).status,200);
  assert.equal((await req('/api/applications','GET',null,employer)).data.applications[0].profile.phone, undefined);
  assert.equal((await req('/api/auth/logout','POST',{},worker)).status,200);
  assert.equal((await req('/api/applications','GET',null,worker)).status,401);
});
test('matching avoids non-job-related characteristics', () => {
  assert.deepEqual(match({skills:'wiring',location:'Pune',availability:'Available now',preference:'Daily wage'}, {skills:'wiring',location:'Pune',type:'Daily wage'}).score,100);
});
