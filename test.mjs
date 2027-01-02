// npm test: runs against a fake application site and a fake AI. Never contacts an employer.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, get } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

process.env.AUTOPILOT_DATA = mkdtempSync(join(tmpdir(), 'autopilot-test-'));
process.env.AUTOPILOT_HEADLESS = '1';
process.env.AUTOPILOT_PORT = '5689';
process.env.AUTOPILOT_ENGINE = 'claude';
process.env.AUTOPILOT_NO_APIFY = '1'; // tests never spend credits
const { addJob, aiFor, profileOf, allSteps, ask, canonicalUrl, checkSteps, config, db, engines, getJob, LimitError, update, useChoices, wrongShape, obj, list, str, usage } = await import('./lib.mjs');
const { apply, isRefusal, readForm } = await import('./form.mjs');

const { findDirect, sameTitle } = await import('./find.mjs');
const { cleanUp, jobFiles, offerAgain, pdf, prepare, prepareAll, safeName } = await import('./prepare.mjs');
const { answersFor, leaked, recallAnswers, rememberAnswers, SHEET, siteOf, takeSlot, writeSheet } = await import('./records.mjs');
const { serve, NAME, PORT } = await import('./server.mjs');
const { parsePipeline } = await import('./sources/career-ops.mjs');

const received = []; let focused = 0;
const page = body => `<!doctype html><title>Job</title>${body}`;
const FORM = (extra = '') => page(`<h1>Engineer</h1><form method="post" action="/submit" enctype="multipart/form-data">
<label for="n">Full name *</label><input id="n" name="name" required>
<label for="e">Email *</label><input id="e" type="email" name="email" required>
<label for="resume">Resume *</label><input id="resume" type="file" name="resume" required>
<label for="c">Country *</label><select id="c" name="country" required><option value="">Pick</option><option value="ca">Canada</option><option value="us">USA</option></select>
<fieldset><legend>Need sponsorship? *</legend><label><input type="radio" name="visa" value="1" required>Yes</label><label><input type="radio" name="visa" value="0">No</label></fieldset>
<label for="city">City *</label><input id="city" role="combobox" name="city" required autocomplete="off"><input name="trap" aria-hidden="true" tabindex="-1"><ul id="opts" hidden><li role="option">Montréal</li><li role="option">Toronto</li></ul>
<label for="w">Why us?</label><textarea id="w" name="why" aria-describedby="wh"></textarea><small id="wh">Two sentences at most</small>${extra}
<button type="submit">Submit application</button></form>
<script>city.onfocus=city.onclick=()=>opts.hidden=false;opts.onclick=e=>{city.value=e.target.textContent;opts.hidden=true};city.onkeydown=e=>{if(e.key==='Escape')opts.hidden=true}</script>`);
const site = createServer((req, res) => {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  if (req.url === '/submit') { let b = ''; req.setEncoding('latin1'); req.on('data', d => (b += d)); req.on('end', () => { received.push(b); res.end(page('<p>Thank you for applying!</p>')); }); return; }
  if (req.url === '/story') return res.end(FORM('<div class="x-field-entry"><label for="s">Choose one to share with us (150 words max)</label><div class="x-description"><ul><li><p><b>Something you</b> built</p></li><li><p>Surprise us.</p></li></ul></div><textarea id="s" name="story"></textarea><button type="button">Clear</button></div>'));
  if (req.url === '/cookies') return res.end(FORM().replace('</form>', '</form><div id="ck" style="position:fixed;inset:0;z-index:9;background:#fff"><button type="button" onclick="document.title=\'accepted\'">Accept All</button><button type="button" onclick="ck.remove()">Reject All</button></div>'));
  if (req.url === '/rebuild') return res.end(FORM().replace('</form>', '</form><script>setTimeout(() => document.querySelectorAll("[data-ap]").forEach(e => e.removeAttribute("data-ap")), 1500)</script>'));
  if (req.url === '/twice') return res.end(FORM().replace('action="/submit"', 'action="/applied"'));
  if (req.url === '/applied') { req.resume(); return res.end(page('<p>We couldn’t submit your application. It looks like you’ve already applied for this role within the last 90 days</p>')); }
  // Three pages in one: Next only moves on when page 2 is answered, and "you" press Submit on page 3 two seconds later.
  if (req.url === '/pages') return res.end(FORM().replace('<button type="submit">Submit application</button></form>', '</form><button type="button" id="next">Next</button>').replace('</script>', `;
    let at = 1; next.onclick = () => { const f = document.querySelector('form');
      if (at === 1) { at = 2; window.first = new FormData(f).get('email'); f.innerHTML = '<fieldset role="radiogroup"><legend>Convicted? *</legend><label><input type="radio">Yes</label><label><input type="radio" id="no">No</label></fieldset><label for="so">Start *</label><select id="so" name="start"><option value="">Pick</option><option>Now</option><option>Two weeks</option></select>'; so.onchange = () => { if (!f.querySelector('#late')) so.insertAdjacentHTML('afterend', '<label for="late">Which day? *</label><input id="late" required>'); }; }
      else if (at === 2 && no.checked && so.value === 'Two weeks' && f.querySelector('#late')?.value) { at = 3; f.innerHTML = '<input type="hidden" name="email" value="' + first + '"><input type="hidden" name="start" value="paged"><p>Review</p><button type="submit" id="go">Submit</button>'; next.remove(); setTimeout(() => go.click(), 2500); } };</script>`));
  if (req.url === '/hang') return; // never answers
  if (req.url === '/slow') return res.end(FORM('<p id="st"></p><input type="hidden" name="stored" id="stored"><iframe src="/hang"></iframe>').replace('</form>', `</form><script>document.querySelector('input[type=file]').onchange = () => { st.textContent = 'Analyzing resume...'; setTimeout(() => { st.textContent = 'Success!'; stored.value = 'kept'; }, 5000); }</script>`));
  if (req.url === '/silent') return res.end(FORM('<p role="alert" id="al"></p>').replace('<form ', '<form onsubmit="al.textContent=\'Something went wrong\';return false" '));
  if (req.url === '/attachments') return res.end(FORM('<label for="more">Additional Attachments</label><p>Cover Letter, Portfolio, Projects, etc</p><input id="more" type="file" name="more">'));
  if (req.url === '/two-buttons') return res.end(FORM().replace('<h1>', '<button type="button">Apply</button><h1>'));
  const SEND = '<button type="submit">Submit application</button></form>', FEEDBACK = '<form onsubmit="event.preventDefault(); document.body.innerHTML = \'Thank you for your submission\'"><label for="fb">Feedback</label><textarea id="fb"></textarea><button>Submit</button></form>';
  if (req.url === '/feedback') return res.end(FORM().replace(SEND, '<button type="submit">Apply</button></form>' + FEEDBACK));
  if (req.url === '/feedback-only') return res.end(FORM().replace(SEND, '</form>' + FEEDBACK));
  if (req.url === '/loose') return res.end(FORM().replace(SEND, '</form><button type="button">Apply</button><button type="button">Submit</button>'));
  if (req.url === '/city-country') return res.end(FORM('<label for="loc">City *</label><input id="loc" role="combobox" name="loc" required autocomplete="off"><ul id="cs"></ul>').replace('</form>', `</form><script>loc.oninput = () => cs.innerHTML = ['Canada', 'France'].filter(c => loc.value && c.startsWith(loc.value)).map(c => '<li role="option">' + c + '</li>').join(''); cs.onclick = e => { loc.value = e.target.textContent; cs.innerHTML = ''; }</script>`));
  if (req.url === '/country') return res.end(FORM('<label for="loc">Location *</label><input id="loc" role="combobox" name="loc" required autocomplete="off"><ul id="cs"></ul>').replace('</form>', `</form><script>loc.oninput = () => cs.innerHTML = ['Canada', 'France'].filter(c => loc.value && c.startsWith(loc.value)).map(c => '<li role="option">' + c + '</li>').join(''); cs.onclick = e => { loc.value = e.target.textContent; cs.innerHTML = ''; }</script>`));
  if (req.url === '/used') return res.end(FORM().replace('action="/submit"', 'action="/refuse"'));
  if (req.url === '/refuse') { req.resume(); return res.end(page('<p>This email address has already been used to apply.</p>')); }
  if (req.url === '/board') return res.end(page('<a href="/job">Apply now</a>'));
  if (req.url === '/extra') return res.end(FORM('<label for="s">Salary *</label><input id="s" name="salary" required onfocus="fetch(`/focused`)">'));
  if (req.url === '/mail') return res.end('<h1>Engineer</h1><a href="mailto:work@tiny.example?subject=Work%20here">Apply now</a><p>Questions? Write to dana@tiny.example</p><footer><a href="mailto:sales@tiny.example">Sales</a></footer>');
  if (req.url === '/refuses') return res.end(FORM('').replace('<form', `<form onsubmit="event.preventDefault(); document.body.append('There was an error verifying your application. Please try again.')"`));
  if (req.url === '/focused') { focused++; return res.end(); }
  if (req.url === '/tab') return res.end(page('<a href="#x">Apply for this job</a><button onclick="window.open(\'/job\')">Apply Now</button>'));
  if (req.url === '/denied') { res.statusCode = 403; return res.end('<title>Access Denied</title><h1>Access Denied</h1>You do not have permission.'); }
  if (req.url === '/none') return res.end(page('<p>Email us</p>'));
  res.end(FORM());
}).listen(0, '127.0.0.1');
await new Promise(r => site.once('listening', r));
const base = `http://127.0.0.1:${site.address().port}`;
const resume = join(process.env.AUTOPILOT_DATA, 'r.pdf'); writeFileSync(resume, '%PDF-1.4 test');
const answers = { 'text:name': 'Test Person', 'email:email': 'test@example.com', 'select-one:country': 'Canada', 'select:country': 'Canada', 'radio:visa': 'No', 'combobox:city': 'Montréal', 'textarea:why': 'Good fit' };
let review;
after(() => { for (const s of [site, review]) { s?.close(); s?.closeAllConnections(); } });

test('links are cleaned and duplicates dropped', () => {
  assert.equal(canonicalUrl('https://x.com/jobs/1/?utm_source=a&gh_jid=5#top'), 'https://x.com/jobs/1/?gh_jid=5');
  assert.equal(canonicalUrl('https://jobs.lever.co/a/b/apply'), 'https://jobs.lever.co/a/b');
  for (const [from, to] of [
    ['https://jobs.ashbyhq.com/a/b-1?utm_source=linkedinpaid', 'https://jobs.ashbyhq.com/a/b-1'],
    ['https://x.com/apply?jobSeqNo=M1&utm_source=linkedin&step=1&trackingId=z&refId=y', 'https://x.com/apply?jobSeqNo=M1'],
    ['https://x.com/careers?ashby_jid=c6&source=&user_id=3', 'https://x.com/careers?ashby_jid=c6'],
    ['https://x.com/career?career_job_req_id=77&company=C', 'https://x.com/career?career_job_req_id=77'],
    ['https://x.com/#/jobs/12', 'https://x.com/#/jobs/12'],
    ['https://ca.indeed.com/jobs?q=dev&vjk=ab12', 'https://ca.indeed.com/viewjob?jk=ab12'],
    ['https://www.linkedin.com/safety/go/?url=https%3A%2F%2Fx.com%2Fjobs%2F1%3Futm_source%3Dli&trk=q', 'https://x.com/jobs/1'],
  ]) { assert.equal(canonicalUrl(from), to); assert.equal(canonicalUrl(to), to, 'cleaning twice changes nothing'); }
  assert.throws(() => canonicalUrl('javascript:alert(1)'));
  assert.equal(addJob({ url: 'https://a.com/1', title: 'Dev', company: 'Acme', source: 't' }), true);
  assert.equal(addJob({ url: 'https://a.com/1?utm_source=x', title: 'Other', company: 'B', source: 't' }), false);
  assert.equal(addJob({ url: 'https://b.com/2', title: 'DEV', company: 'Acme ', source: 't' }), false);
});
test('career-ops pending list is read, finished jobs are not', () => {
  const j = parsePipeline('- [ ] https://a.com/1 | Acme | Dev \\[Web\\] | Montréal | 100 CAD | posted: 2026-12-01\n- [x] https://a.com/2 | B | C');
  assert.deepEqual(j, [{ url: 'https://a.com/1', company: 'Acme', title: 'Dev [Web]', location: 'Montréal', posted: '2026-12-01' }]);
});
test('form is read, also through an Apply link', async () => {
  const { fields } = await readForm(`${base}/board`);
  const by = k => fields.find(f => f.key.endsWith(`:${k}`));
  assert.ok(['name', 'email', 'resume', 'country', 'visa', 'city'].every(k => by(k)?.required), JSON.stringify(fields));
  assert.equal(by('why').required, false);
  assert.deepEqual(by('visa').options, ['Yes', 'No']);
  assert.match(by('visa').label, /sponsorship/);
  assert.equal(by('trap'), undefined, 'hidden bot trap is left alone');
  assert.deepEqual(by('city').options, ['Montréal', 'Toronto']);
  assert.ok((await readForm(`${base}/tab`)).fields);
  const none = await readForm(`${base}/none`); assert.equal(none.fields, null); assert.equal(none.refused, false);
  assert.equal((await readForm(`${base}/denied`)).refused, true, 'a site that blocks the program');
  assert.ok(!isRefusal('Engineer', 'Access denied errors are what you will fix. '.repeat(50)), 'a posting that talks about it');
});
test('practice never submits, approval submits once', async () => {
  const p = await apply({ url: `${base}/job`, answers, files: { resume }, submit: false });
  assert.match(p.message, /everything filled/); assert.equal(received.length, 0);
  const r = await apply({ url: `${base}/job`, answers, files: { resume }, submit: true });
  assert.equal(r.status, 'submitted', r.message); assert.equal(received.length, 1);
  for (const s of ['Test Person', 'test@example.com', 'filename="r.pdf"', 'name="visa"\r\n\r\n0', 'name="country"\r\n\r\nca']) assert.ok(received[0].includes(s), s);
});
test('a required question without an approved answer stops the submit', async () => {
  let state; const n = received.length;
  const r = await apply({ url: `${base}/extra`, answers, files: { resume }, submit: true, waitForPerson: 1500, onState: (s, m) => (state = [s, m]) });
  assert.equal(r.status, 'unconfirmed'); assert.equal(state[0], 'your_turn'); assert.match(state[1], /Salary/); assert.equal(received.length, n);
});
test('a step uses its backup when its AI fails, and stops asking one that is out', async () => {
  const real = { ...engines };
  let asked = 0; engines.claude = async () => { asked++; throw new Error('broken'); }; engines.codex = async () => ({ by: 'codex' });
  assert.deepEqual(await ask({ task: 'writing' }), { by: 'codex' }); await ask({ task: 'writing' }); await ask({ task: 'writing' }); assert.equal(asked, 2, 'after two failures in a row it is left alone');
  useChoices({}); asked = 0; engines.claude = async () => { asked++; throw new LimitError('usage limit'); };
  assert.deepEqual(await ask({ task: 'writing' }), { by: 'codex' }); await ask({ task: 'writing' }); assert.equal(asked, 1);
  // Without a backup the error comes back as it is.
  const was = allSteps().writing; useChoices({ advanced: true, steps: { writing: { ...was, backup: null } } }); engines.claude = async () => { throw new Error('broken'); };
  await assert.rejects(ask({ task: 'writing' }), /broken/); useChoices({ advanced: false, steps: { writing: was } });
  Object.assign(engines, real);
});
test('tokens are saved per step and model, also for a call that failed', async () => {
  const real = { ...engines };
  engines.claude = engines.codex = async ({ onUse }) => { onUse({ model: 'm1', input: 100, cached: 20, output: 5, cost: 0.5 }); return {}; };
  useChoices({}); await ask({ task: 'writing', step: 'Token test' }); await ask({ task: 'writing', step: 'Token test' });
  engines.claude = engines.codex = async () => { throw new Error('broken'); };
  await assert.rejects(ask({ task: 'writing', step: 'Token test 2' }), /broken/);
  Object.assign(engines, real);
  const of = s => { const { engine, ...r } = usage(1).steps.find(r => r.step === s); return r; };
  assert.deepEqual(of('Token test'), { step: 'Token test', model: 'm1', calls: 2, known: 2, input: 200, cached: 40, output: 10, cost: 1 });
  assert.equal(of('Token test 2').calls, 1); assert.equal(usage(1).steps.filter(r => r.step === 'Token test 2').length, 2, 'the first AI and its backup'); assert.equal(of('Token test 2').known, 0);
});
test('never switches to an AI you did not list', async () => {
  const real = { ...engines }; let asked = 0;
  engines.claude = engines.codex = async () => { throw new LimitError('usage limit'); };
  engines.gemini = engines.opencode = async () => { asked++; return {}; };
  useChoices({}); await assert.rejects(ask({ task: 'writing' }), LimitError); assert.equal(asked, 0);
  Object.assign(engines, real); useChoices({});
});
test('AI replies with a wrong shape are caught', () => {
  const s = obj({ n: { type: 'integer' }, l: list(str), m: { type: ['string', 'null'] } });
  assert.equal(wrongShape(s, { n: 1, l: ['a'], m: null }), undefined);
  for (const bad of [{ n: '1', l: [], m: null }, { n: 1, l: [2], m: null }, { n: 1, l: [] }, null]) assert.ok(wrongShape(s, bad));
});
test('only answers you gave are remembered, sensitive ones are suggested', () => {
  const f = (key, label, options = [], type = 'text') => ({ key, label, options, type });
  const fields = [f('a', 'Current company *'), f('b', 'Email *'), f('c', 'Do you need visa sponsorship? *', ['Yes', 'No'], 'select'), f('d', 'Why us?', [], 'textarea')];
  rememberAnswers(fields, { a: { value: '' }, b: { value: 'x@y.z' }, c: { value: '' }, d: { value: '' } }, { a: 'Self-employed', b: 'x@y.z', c: 'No', d: 'Because' }, { company: 'Acme', location: 'Toronto' });
  const next = [f('q1', 'Current Company'), f('q2', 'Email'), f('q3', 'Do you need visa sponsorship?', ['Yes', 'No'], 'select'), f('q4', 'Why us?', [], 'textarea')];
  const r = recallAnswers(next, Object.fromEntries(next.map(x => [x.key, { value: '', why: 'w' }])));
  assert.equal(r.q1.value, 'Self-employed'); assert.equal(r.q2.value, '', 'the AI had this right, so it is not stored'); assert.equal(r.q4.value, '');
  assert.equal(r.q3.value, '', 'never filled in by itself'); assert.equal(r.q3.last.answer, 'No'); assert.equal(r.q3.last.from, 'Acme, Toronto');
  assert.equal(recallAnswers([f('z', 'Current company', ['Acme', 'Other'], 'select')], { z: { value: '', why: '' } }).z.value, '', 'an answer that is not an option is not used');
  rememberAnswers([next[0]], { q1: { value: 'Self-employed' } }, { q1: '' }, { company: 'B' });
  assert.equal(recallAnswers([next[0]], { q1: { value: '', why: '' } }).q1.value, '', 'clearing an answer forgets it');
});
test('phone, address and pronouns only go to forms that require them', () => {
  const mine = '- Phone (only if required): +1 555-010-7788\n- Preferred pronouns (only if required): they/them\n- Full mailing address (only if required): 1 Test Road, Town\n- Languages: English';
  const f = (label, required) => ({ key: label, label, required, type: 'text', options: [] });
  assert.equal(answersFor(mine, [f('Phone', false), f('Email address', true)]), '- Languages: English');
  assert.ok(answersFor(mine, [f('Mobile number *', true)]).includes('7788')); assert.ok(!answersFor(mine, [f('Mobile number *', true)]).includes('Test Road'));
  const all = { Phone: { value: '1' }, 'Street address': { value: 'x' }, 'Email address': { value: 'a@b.c' } };
  const r = recallAnswers([f('Phone', false), f('Street address', true), f('Email address', false)], all);
  assert.equal(r.Phone.value, ''); assert.equal(r['Street address'].value, 'x'); assert.equal(r['Email address'].value, 'a@b.c');
  assert.ok(leaked(mine, 'call (555) 010-7788')); assert.ok(leaked(mine, '1 Test Road')); assert.ok(!leaked(mine, 'Hello')); assert.ok(!leaked('- Phone (x):', 'Hello'));
});
test('voluntary questions: your saved answer, declined without one, never shown to the AI', async () => {
  const { voluntary } = await import('./records.mjs'), mine = ['gender: Non-binary', 'ethnicity: East Asian', 'hispanic: No', 'veteran (only if required): No', 'disability: No', 'lgbtq: No', '18 or older (always): Yes'].map(l => `- Voluntary, ${l}`).join('\n');
  const get = (label, options, required = true, text = mine) => voluntary([{ key: 'k', label, options, required, type: 'select' }], { k: { value: 'AI', why: '' } }, text).k.value;
  const race = ['Hispanic or Latino', 'American Indian or Alaska Native', 'Asian (Not Hispanic or Latino)', 'Decline to self-identify'];
  assert.equal(get('Race', race), race[2]); assert.equal(get('Race', race, false), race[2]); assert.equal(get('Race', race, false, ''), '', 'optional and no answer saved: left empty'); assert.equal(get('Race', race, true, ''), race[3]); assert.equal(get('Race', race, false, '- Voluntary, ethnicity (only if required): East Asian'), ''); assert.equal(get('Sexual orientation', ['Gay', 'Straight', 'Prefer not to say'], false), '', 'never guessed');
  assert.equal(get('Ethnic background', ['Southeast Asian', 'South Asian', 'East Asian']), 'East Asian'); assert.equal(get('Race', ['White', 'American Indian']), '');
  assert.equal(get('Race', ['American Indian', 'Asian'], true, '- Voluntary, ethnicity: South Asian'), 'Asian', 'not American Indian');
  assert.equal(get('Gender identity', ['Female', 'Male', 'Non-binary', "I don't wish to answer"]), 'Non-binary'); assert.equal(get('Gender', ['Woman', 'Man'], false), '');
  assert.equal(get('Veteran Status', ['I am not a protected veteran', 'I identify as a protected veteran', "I don't wish to answer"]), 'I am not a protected veteran');
  assert.equal(get('Disability Status', ['Yes, I have a disability', 'No, I do not have a disability', 'I do not want to answer']), 'No, I do not have a disability');
  assert.equal(get('Are you Hispanic/Latino?', ['Yes', 'No']), 'No'); assert.equal(get('Sexual orientation', ['Gay', 'Straight']), '', 'never guessed');
  assert.equal(get('Are you 18 years of age or older?', ['Yes', 'No'], false), 'Yes');
  assert.equal(get('Do you need an accommodation for a disability?', ['Yes', 'No']), 'AI'); assert.equal(get('Country', ['Canada']), 'AI'); assert.equal(get('Gender', ['Male', 'Female'], true, ''), '');
  assert.equal(get('According to the Employment Equity Act, are you an Indigenous person?', ['Yes', 'No'], false), ''); assert.equal(get('Male', ['yes'], false), '');
  assert.equal(voluntary([{ key: 'k', label: 'Your age?', options: ['Under 30', 'I prefer not to answer'], required: false, type: 'radio' }], { k: { value: 'I prefer not to answer' } }, mine).k.value, '');
  const more = `${mine}\n- Voluntary, age: 41\n- Voluntary, sexual orientation: Bisexual`, ages = ['Under 30', '30-39', '40-49', '50 or older', 'I prefer not to answer'];
  assert.equal(get('What is your current age?', ages, false, more), '40-49'); assert.equal(get('What is your current age?', ['Under 40', '40+'], false, more), '40+'); assert.equal(get('What is the average age range of your users?', ['Kids', 'Adults'], false, more), 'AI');
  assert.equal(get('How do you identify your sexual orientation?', ['Heterosexual / straight', 'Bisexual', 'Gay'], false, more), 'Bisexual'); assert.equal(get('Sexual orientation', ['Bisexual', 'Heterosexual'], false, '- Voluntary, sexual orientation: Straight'), 'Heterosexual');
  const tick = o => ({ key: o, label: `Which ethnicity? - ${o}`, type: 'checkbox', options: ['yes'], required: false }), no = { key: 'no', label: 'Which ethnicity?', type: 'checkboxes', options: ['I prefer not to answer'], required: false };
  const many = voluntary([tick('Asian or Asian American'), tick('White'), no], {}, mine);
  assert.deepEqual([many['Asian or Asian American'].value, many.White.value, many.no.value], ['yes', '', ''], 'one box per choice'); assert.equal(voluntary([tick('White'), no], {}, '').no.value, '');
  assert.equal(answersFor(`${mine}\n- Languages: English`, []), '- Languages: English');
});
test('daily limit counts a whole application system, and resets the next day', () => {
  assert.equal(siteOf('https://job-boards.greenhouse.io/a/jobs/1'), 'greenhouse.io'); assert.equal(siteOf('https://careers.x.co.uk/1'), 'x.co.uk');
  for (let i = 0; i < config.dailyLimitPerSite; i++) takeSlot(`https://boards${i}.greenhouse.io/a`);
  assert.throws(() => takeSlot('https://job-boards.greenhouse.io/b'), /daily limit/); takeSlot('https://jobs.lever.co/a');
  db.exec("UPDATE sends SET at=datetime('now','-1 day')"); takeSlot('https://job-boards.greenhouse.io/b');
});
test('a pasted link of a known job is only reported, a new one is saved once', async () => {
  const { addLinks, checkSettings, unscoredLinks } = await import('./server.mjs'), { isMyLink, jobByLink, keepLink, notices } = await import('./lib.mjs');
  const file = join(mkdtempSync(join(tmpdir(), 'inbox-')), 'links.txt');
  try {
    addJob({ url: 'https://ca.linkedin.com/jobs/view/web-developer-at-known-co-4412345678', title: 'Web developer', company: 'Known Co', source: 'google', score: 41, verdict: 'Skip' });
    addJob({ url: 'https://known.example/jobs/2', title: 'Second', company: 'Known Co', source: 'google' });
    const known = jobByLink('https://www.linkedin.com/jobs/view/4412345678/?trk=x');
    assert.equal(known?.company, 'Known Co'); assert.equal(jobByLink('https://www.linkedin.com/jobs/search/?currentJobId=4412345678&f=1')?.id, known.id);
    assert.equal(jobByLink('https://www.linkedin.com/jobs/view/412345678'), undefined, 'a shorter number is another job');
    const r = addLinks(['https://www.linkedin.com/jobs/view/4412345678', 'https://known.example/jobs/2', 'https://fresh.example/a', 'https://fresh.example/a?utm_source=x'], file);
    assert.equal(readFileSync(file, 'utf8'), 'https://fresh.example/a\n');
    assert.deepEqual(unscoredLinks(file).map(l => l.url), ['https://fresh.example/a', 'https://known.example/jobs/2'], 'saved links show before they have a score');
    assert.equal(r.added, 1); assert.equal(r.known.length, 3); assert.match(r.known[0].text, /Scored 41, below/); assert.match(r.known[1].text, /goes first/); assert.match(r.known[2].text, /Already saved/);
    assert.equal(jobByLink('https://known.example/jobs/2').source, 'inbox'); assert.ok(isMyLink(jobByLink('https://known.example/jobs/2'))); assert.equal(notices()[0].text, r.known[2].text);
    keepLink('https://old.example/9', known.id); assert.equal(jobByLink('https://old.example/9').id, known.id, 'a job that moved is still found');
  } finally { db.prepare("DELETE FROM jobs WHERE company='Known Co'").run(); }
  assert.equal(checkSettings({ sheetUrl: 'https://docs.google.com/spreadsheets/d/a_B-1/edit?gid=0#gid=0' }).sheetUrl, 'https://docs.google.com/spreadsheets/d/a_B-1/edit');
  assert.throws(() => checkSettings({ sheetUrl: 'https://evil.example/spreadsheets/d/1' }), /Google Sheet/); assert.equal(checkSettings({ sheetUrl: '' }).sheetUrl, '');
});
test('spreadsheet cannot run formulas from job titles', () => {
  addJob({ url: 'https://evil.com/1', title: '=HYPERLINK("http://x")', company: 'Évil, "Inc"', source: 't' });
  db.prepare("UPDATE jobs SET applied_at='2026-12-01T17:00:00Z' WHERE url='https://evil.com/1'").run(); writeSheet();
  const s = readFileSync(SHEET, 'utf8'); assert.ok(s.includes(`"Évil, ""Inc""","'=HYPERLINK(""http://x"")","Applied","2026-12-01","2026-12-08"`), s);
});
test('one AI for everything, or one per step when that is switched on', async () => {
  assert.throws(() => aiFor('nope'), /config\.json/);
  const dir = mkdtempSync(join(tmpdir(), 'choices-')), get = env => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "const l = await import(process.argv[1]); console.log(JSON.stringify([l.aiFor('writing'), l.aiFor('firstLook'), l.config.maxJobs]))", join(import.meta.dirname, 'lib.mjs')], { env: { ...process.env, AUTOPILOT_ENGINE: '', AUTOPILOT_DATA: dir, ...env } }));
  const typed = { AUTOPILOT_ENGINE: 'opencode', AUTOPILOT_STRONG: 'openrouter/x:free:low' }, own = { engine: 'opencode', model: 'openrouter/x:free', effort: 'low' }, only = ({ backup, ...x }) => x;
  const save = c => writeFileSync(join(dir, 'choices.json'), JSON.stringify(c)), mine = { engine: 'gemini', model: 'pro', effort: 'high' }, step = { engine: 'codex', model: 'y', effort: 'max', backup: null };
  // Easy mode: the same AI and model for every step, and saved step choices wait until they are switched on.
  assert.deepEqual(get(typed).slice(0, 2).map(only), [own, own]); assert.deepEqual(...get({}).slice(0, 2));
  save({ simple: mine, steps: { writing: step }, limit: 4 }); assert.deepEqual(get({}).slice(0, 2).map(only), [mine, mine]);
  // The Settings page wins inside a run, typed options win when the dashboard opens.
  assert.deepEqual([only(get({ ...typed, AUTOPILOT_STEP: '1' })[0]), get({ AUTOPILOT_STEP: '1' })[2]], [mine, 4]); assert.deepEqual(only(get(typed)[0]), own);
  save({ simple: mine, advanced: true, steps: { writing: step } }); const [writing, first] = get({ AUTOPILOT_STEP: '1' }); assert.deepEqual(writing, step); assert.notEqual(first.engine, 'gemini');
  const light = get({ ...typed, AUTOPILOT_LIGHT: 'z:high' }); assert.deepEqual([only(light[0]), light[1].model], [own, 'z']);
});
test('scoring gets the resume without contact details', async () => {
  const { withoutContact } = await import('./rank.mjs');
  const out = withoutContact(String.raw`\textbf{\Huge \scshape Ann Maria Testova} \\ +1 415-555-0134 | (415) 555-0134 | \href{mailto:ann.t@example.com}{ann.t@example.com} | https://linkedin.com/in/annt | \href{https://testova.dev}{site} github.com/ann-t/tool github.com/testy99 blog at testy.example.org/post. Toronto, 2019 - 2024, 120,000 users`);
  assert.equal(withoutContact(String.raw`\begin{center}\href{https://me.dev}{me.dev}\end{center} \href{https://work.com}{work}`), String.raw`\begin{center}[profile]\end{center} \href{https://work.com}{work}`);
  assert.doesNotMatch(out, /Ann\b|Maria|Testova|555|example\.com|annt|ann-t|testy/i); assert.match(out, /Toronto, 2019 - 2024, 120,000 users/); assert.match(out, /tool/);
});
test('several links can be pasted at once', async () => {
  const { splitLinks } = await import('./server.mjs');
  assert.deepEqual(splitLinks('https://a.com/1, https://b.com/2,https://c.com/3\nhttps://d.com/4; https://a.com/1 ,'), { links: ['https://a.com/1', 'https://b.com/2', 'https://c.com/3', 'https://d.com/4'], bad: [] });
  assert.deepEqual(splitLinks('https://a.com/jobs/x,y,z?back=https://e.com hello, javascript:alert(1)'), { links: ['https://a.com/jobs/x,y,z?back=https://e.com'], bad: ['hello', 'javascript:alert(1)'] });
  assert.deepEqual(splitLinks(undefined).links, []);
});
test('settings are checked before they are saved', async () => {
  const { checkSettings } = await import('./server.mjs'), ai = { engine: 'codex', model: 'gpt-6.2-sol', effort: 'ultra' };
  assert.deepEqual(checkSettings({ limit: 5 }), { limit: 5 }); assert.deepEqual(checkSettings({ simple: ai, advanced: true }), { simple: ai, advanced: true });
  const { steps } = checkSettings({ steps: { writing: { ...ai, backup: { engine: 'opencode', model: 'openrouter/~x/y:free', effort: 'thinking' } } } });
  assert.equal(steps.writing.effort, 'ultra'); assert.equal(steps.writing.backup.engine, 'opencode'); assert.ok(steps.ranking, 'the other steps stay');
  for (const bad of [{ limit: null }, { limit: 0 }, { minScore: 101 }, { profiles: [] }, { send: 'x' }, { simple: { ...ai, model: '--yolo' } }, { steps: { nope: ai } }, { steps: { writing: { ...ai, model: '--yolo' } } }, { steps: { writing: { ...ai, engine: 'constructor' } } }]) assert.throws(() => checkSettings(bad), undefined, JSON.stringify(bad));
});
test('a model on your own computer: waits while it loads, one request at a time, and the backup when it is off', async () => {
  const real = { ...engines }, was = allSteps().ranking, port = site.address().port;
  const bin = mkdtempSync(join(tmpdir(), 'bin-')), models = [[port, 'up'], [1, 'off']].map(([p, id]) => ({ id, providerID: 'lmstudio', settings: { baseURL: `http://127.0.0.1:${p}/v1`, apiKey: 'secret-key' }, variants: [{ id: 'low' }], cost: [] }));
  writeFileSync(join(bin, 'opencode'), `#!/bin/sh\ncat <<'X'\n${JSON.stringify({ data: models })}\nX\n`, { mode: 0o755 });
  const PATH = process.env.PATH; process.env.PATH = `${bin}:${PATH}`;
  try {
    const seen = []; let now = 0, most = 0;
    engines.opencode = async ({ prompt }) => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 30)); now--; seen.push(prompt.includes('"yes"') ? 'load' : 'work'); return {}; };
    engines.claude = async () => ({ by: 'claude' });
    const use = model => useChoices({ advanced: true, steps: { ranking: { engine: 'opencode', model, effort: 'low', backup: { engine: 'claude', model: 'haiku', effort: '' } } } });
    use('lmstudio/up'); await Promise.all([1, 2, 3].map(() => ask({ task: 'ranking', prompt: 'hello' })));
    assert.deepEqual(seen, ['load', 'work', 'work', 'work']); assert.equal(most, 1);
    // An effort the model does not have is left out, because OpenCode would refuse the request.
    writeFileSync(join(bin, 'opencode'), `#!/bin/sh\necho "$@" > ${join(bin, 'args')}\nprintf '%s\\n' '{"type":"text","part":{"text":"{}"}}'\n`, { mode: 0o755 });
    for (const [effort, sent] of [['high', 'lmstudio/up'], ['low', 'lmstudio/up#low']]) { await real.opencode({ prompt: 'x', schema: obj({}), model: 'lmstudio/up', effort }).catch(() => {}); assert.ok(readFileSync(join(bin, 'args'), 'utf8').split(/\s/).includes(sent), sent); }
    use('lmstudio/off'); assert.deepEqual(await ask({ task: 'ranking', prompt: 'hello' }), { by: 'claude' }); assert.equal(seen.length, 4);
    assert.match((await checkSteps(['ranking']))[0], /backup.*does not answer/); useChoices({ advanced: true, steps: { ranking: { ...allSteps().ranking, backup: null } } });
    await assert.rejects(checkSteps(['ranking']), /Full scoring: .*no backup/);
    assert.ok(!readFileSync(join(process.env.AUTOPILOT_DATA, 'opencode-models.json'), 'utf8').includes('secret-key'), 'keys are never copied');
  } finally { process.env.PATH = PATH; Object.assign(engines, real); useChoices({ advanced: false, steps: { ranking: was } }); }
});
test('support jobs get the support resume, account sites are left to you', async () => {
  assert.equal(profileOf('Senior Technical Support Specialist'), 'support'); assert.equal(profileOf('Frontend Engineer'), 'engineering'); assert.equal(profileOf('Customer Support Manager'), 'engineering');
  const { isAccountSite } = await import('./form.mjs');
  assert.ok(isAccountSite('https://bmo.wd3.myworkdayjobs.com/x')); assert.ok(!isAccountSite('https://jobs.lever.co/x'));
});
test('Indeed jobs come from its own replies, not from the AI or other tools', async () => {
  const { parseIndeed } = await import('./sources/indeed.mjs');
  const use = (id, name, input) => ({ message: { content: [{ type: 'tool_use', id, name, input }] } }), reply = (id, result) => ({ message: { content: [{ type: 'tool_result', tool_use_id: id, content: JSON.stringify({ result }) }] } });
  const job = (id, url) => `**Job Title:** Dev\n   **Job Id:** ${id}\n  **Company:** Acme\n  **Location:** Montréal, QC\n **Posted on:** December 06, 2026\n **View Job URL:** ${url}\n`;
  const out = [use('1', 'mcp__claude_ai_Indeed__search_jobs', { search: 'dev' }), reply('1', job('A', 'https://to.indeed.com/x') + job('B', 'https://evil.com/indeed.com/')), use('2', 'mcp__claude_ai_Indeed__get_job_details', { job_id: 'A' }), reply('2', 'Full text'),
    use('3', 'Other', {}), reply('3', job('C', 'https://to.indeed.com/y')), { message: { content: [{ type: 'text', text: job('D', 'https://to.indeed.com/z') }] } }].map(x => JSON.stringify(x)).join('\n');
  assert.deepEqual(parseIndeed(out), [{ search: 'dev', url: 'https://to.indeed.com/x', title: 'Dev', company: 'Acme', location: 'Montréal, QC', posted: '2026-12-06', description: 'Full text' }]);
});
test('LinkedIn jobs get one clean link and keep their pay', async () => {
  const { toJob } = await import('./sources/linkedin.mjs'), j = { id: '4497522225', url: 'https://ca.linkedin.com/jobs/view/x-4497522225', title: 'Dev', companyName: 'Acme', location: 'Toronto', postedDate: '2026-12-25T00:00:00.000Z', salary: 'CA$100,000', description: 'Text', applyUrl: '' };
  assert.deepEqual(toJob(j), [{ url: 'https://www.linkedin.com/jobs/view/4497522225/', title: 'Dev', company: 'Acme', location: 'Toronto', posted: '2026-12-25', description: 'Pay: CA$100,000\nText' }]);
  assert.equal(toJob(j, true)[0].profile, 'support'); assert.deepEqual(toJob({ ...j, id: 'x' }), []);
});
test('a rejected Apify token moves to the next one, nothing else does', async () => {
  const { callWith, tokensIn } = await import('./apify.mjs');
  assert.deepEqual(tokensIn('APIFY_TOKEN=a\nAPIFY_TOKEN_2=\nAPIFY_TOKEN_3=c\nOTHER=x'), ['a', 'c']);
  const used = [], reply = (status, body) => ({ ok: status === 200, status, json: async () => body, text: async () => JSON.stringify(body) });
  assert.deepEqual(await callWith(['a', 'b'], async t => { used.push(t); return t === 'a' ? reply(401, {}) : reply(200, [1]); }), [1]); assert.deepEqual(used, ['a', 'b']);
  let n = 0; await assert.rejects(callWith(['a', 'b'], async () => { n++; return reply(403, { error: { type: 'not-enough-usage-to-run-paid-actor' } }); }), /credit is used up/); assert.equal(n, 1);
  n = 0; await assert.rejects(callWith(['a', 'b'], async () => { n++; return reply(500, {}); }), /Apify 500/); assert.equal(n, 1);
});
test('a LinkedIn alert email in the inbox becomes jobs', async () => {
  const { linkedInOffers, planLinkedInImport } = await import('../career-ops/lib/linkedin-import.mjs');
  const mail = 'Your job alert for frontend developer in Canada\n\nSenior Frontend Developer\nNorthwind\nToronto, Ontario, Canada\nView job: https://www.linkedin.com/comm/jobs/view/1000000001?trk=eml-job_alert&trkEmail=x\n\n---------------------------------------------------------\n\nReact Developer\nContoso\nMontreal, Quebec, Canada\nView job: https://www.linkedin.com/comm/jobs/view/1000000002?trk=eml-job_alert\n';
  const jobs = linkedInOffers(planLinkedInImport(mail, '', { dryRun: true }).added, mail);
  assert.deepEqual(jobs.map(j => [j.url, j.title, j.company]), [['https://www.linkedin.com/jobs/view/1000000001', 'Senior Frontend Developer', 'Northwind'], ['https://www.linkedin.com/jobs/view/1000000002', 'React Developer', 'Contoso']]);
});
test('the city box picks the right place or none', async () => {
  const { pickPlace } = await import('./form.mjs'), o = ['Montréal-Nord, Quebec, Canada', 'Montreal, Quebec, Canada', 'Vancouver, Washington, United States', 'Vancouver, British Columbia, Canada'];
  assert.equal(pickPlace(o, 'Montréal, QC, Canada'), 1); assert.equal(pickPlace(o, 'Montréal'), 1); assert.equal(pickPlace(o, 'Vancouver, BC'), 3);
  assert.equal(pickPlace(o, 'Vancouver'), 3, 'a city on its own means the Canadian one'); assert.equal(pickPlace(o, 'Toronto, ON, Canada'), -1);
});
test('backup emails are used in order, only after a refusal', async () => {
  const { nextEmail, swapEmail } = await import('./records.mjs'), list = ['a@x.com', 'b.c@x.com'];
  assert.deepEqual(['a@x.com', 'b.c@x.com', 'b.c+1@x.com', 'b.c+9@x.com', 'other@x.com'].map(e => nextEmail(list, e)), ['b.c@x.com', 'b.c+1@x.com', 'b.c+2@x.com', 'b.c+10@x.com', 'a@x.com']);
  const a = { e: { value: 'a@x.com' }, c: { value: 'a@x.com' }, n: { value: 'Me' } };
  assert.equal(swapEmail([{ key: 'e', label: 'Email' }, { key: 'c', label: 'Confirm email' }, { key: 'n', label: 'Name' }], a, list), 'b.c@x.com');
  assert.deepEqual([a.e.value, a.c.value, a.n.value], ['b.c@x.com', 'b.c@x.com', 'Me']);
  const n = received.length, r = await apply({ url: `${base}/used`, answers, files: { resume }, submit: true, waitForPerson: 1500 });
  assert.equal(r.status, 'email_used', r.message); assert.match(r.message, /already been used/); assert.equal(received.length, n);
});
test('progress is saved for the review page', async () => {
  const { progress } = await import('./lib.mjs'); progress('Scoring', 30, 150, 20, 40);
  const p = JSON.parse(readFileSync(join(process.env.AUTOPILOT_DATA, 'progress.json'), 'utf8'));
  assert.deepEqual([p.text, p.done, p.total, p.pct], ['Scoring', 30, 150, 24]);
});
test('Apify balance shows the token in use, never the token itself', async () => {
  const { apifyBalance } = await import('./apify.mjs'), ok = { ok: true, status: 200, json: async () => ({ data: { current: { monthlyUsageUsd: 1.25 }, limits: { maxMonthlyUsageUsd: 5 }, monthlyUsageCycle: { endAt: '2027-01-09T23:59:59.999Z' } } }) };
  const b = await apifyBalance(['secret-a', 'secret-b', 'secret-c'], async t => { if (t === 'secret-c') throw new Error('offline'); return t === 'secret-a' ? { ok: false, status: 401 } : ok; });
  assert.deepEqual(b, [{ token: 1, problem: 'rejected', inUse: false }, { token: 2, left: 3.75, total: 5, resets: '2027-01-09T23:59:59.999Z', inUse: true }, { token: 3, problem: 'could not check', inUse: false }]);
  assert.ok(!JSON.stringify(b).includes('secret')); assert.deepEqual(await apifyBalance([]), []);
});
test('the chosen Apify token is saved and becomes the first token used', async () => {
  const { saveChoices } = await import('./lib.mjs');
  const { apifyBalance, callWith, preferredTokens, tokenEntriesIn } = await import('./apify.mjs');
  const entries = tokenEntriesIn('APIFY_TOKEN=a\nAPIFY_TOKEN_2=\nAPIFY_TOKEN_3=c');
  assert.deepEqual(entries, [{ token: 1, value: 'a' }, { token: 3, value: 'c' }]);
  saveChoices({ apifyToken: 3 });
  assert.equal(JSON.parse(readFileSync(join(process.env.AUTOPILOT_DATA, 'choices.json'), 'utf8')).apifyToken, 3);
  assert.equal(config.apifyToken, 3);
  const order = preferredTokens(entries), sent = [];
  await callWith(order, async token => { sent.push(token); return { ok: token === 'a', status: token === 'a' ? 200 : 401, json: async () => [] }; });
  assert.deepEqual(sent, ['c', 'a'], 'only a rejected chosen token falls back');
  const balance = await apifyBalance(entries, async () => ({ ok: true, json: async () => ({ data: { current: { monthlyUsageUsd: 1 }, limits: { maxMonthlyUsageUsd: 5 }, monthlyUsageCycle: { endAt: '2027-01-09T23:59:59.999Z' } } }) }));
  assert.equal(balance.find(x => x.inUse)?.token, 3);
  assert.ok(!JSON.stringify(balance).includes('"value"'));
  saveChoices({ apifyToken: 1 });
});
test('LinkedIn looks back a day after a recent run, a week otherwise', async () => {
  const { howFar } = await import('./sources/linkedin.mjs'), c = { datePosted: 'r604800', limitPerSearch: 50, limitPerDailySearch: 25 }, now = Date.now(), ago = h => howFar(c, now - h * 36e5, now);
  const day = r => ({ limit: 25, urlParam: [{ key: 'f_TPR', value: r }] }), week = { limit: 50, datePosted: 'r604800' };
  assert.deepEqual([ago(2), ago(30), ago(48), howFar(c, 0, now)], [day('r86400'), day('r108000'), week, week]);
});
test('a window that needs you stays open and says why, also when you send several', async () => {
  const s = [], shot = join(process.env.AUTOPILOT_DATA, 'x.png'), n = received.length, onState = (x, m) => s.push(`${x} ${m}`);
  const a = await apply({ url: `${base}/extra`, answers, files: { resume }, submit: true, waitForPerson: 2000, onState });
  assert.equal(a.status, 'unconfirmed'); assert.match(s.at(-1), /your_turn .*Salary/); assert.equal(received.length, n);
  await apply({ url: `${base}/silent`, answers, files: { resume }, submit: true, waitForPerson: 2000, picture: shot, onState });
  assert.match(s.at(-1), /your_turn I pressed submit.*It says: "Something went wrong"/); assert.ok(existsSync(shot));
});
test('the cover letter goes into an additional attachments box, required or not', async () => {
  const { fileKind } = await import('./form.mjs'), kind = label => fileKind({ label, key: 'file:x' });
  for (const l of ['Additional Attachments', 'Other documents', 'Supporting files', 'Cover letter']) assert.equal(kind(l), 'cover', l);
  assert.equal(kind('Attach resume or additional documents'), 'resume'); assert.equal(kind('Transcript'), null); assert.equal(kind('Upload file'), null);
  const cover = join(process.env.AUTOPILOT_DATA, 'c.pdf'); writeFileSync(cover, '%PDF-1.4 cover');
  const r = await apply({ url: `${base}/attachments`, answers, files: { resume, cover }, submit: true, waitForPerson: 2000 });
  assert.equal(r.status, 'submitted', r.message); assert.match(received.at(-1), /name="more"; filename="c.pdf"/); assert.match(received.at(-1), /name="resume"; filename="r.pdf"/);
});
test('presses "Submit application" when the page also has an Apply button', async () => {
  const n = received.length, r = await apply({ url: `${base}/two-buttons`, answers, files: { resume }, submit: true, waitForPerson: 2000 });
  assert.equal(r.status, 'submitted', r.message); assert.equal(received.length, n + 1);
});
test('never presses the Submit of another form, and asks when it cannot tell', async () => {
  const go = p => apply({ url: `${base}${p}`, answers, files: { resume }, submit: true, waitForPerson: 1500 }), n = received.length;
  const r = await go('/feedback'); assert.equal(r.status, 'submitted', r.message); assert.equal(received.length, n + 1, 'the application itself was sent'); assert.ok(received.at(-1).includes('test@example.com'));
  // The only Submit belongs to the feedback form, or two loose buttons both look right: a person decides.
  for (const p of ['/feedback-only', '/loose']) { const states = []; const x = await apply({ url: `${base}${p}`, answers, files: { resume }, submit: true, waitForPerson: 1500, onState: (s, m) => states.push(m) }); assert.equal(x.status, 'unconfirmed', p); assert.match(states.join(), /which button/, p); }
  assert.equal(received.length, n + 1);
});
test('the window opens at the question that is still open', async () => {
  const was = focused; await apply({ url: `${base}/extra`, answers, files: { resume }, submit: true, waitForPerson: 1500 }); assert.equal(focused, was + 1);
});
test('an address behind an Apply button is found, the general ones in the footer are not', async () => {
  const r = await readForm(`${base}/mail`); assert.equal(r.fields, null); assert.deepEqual(r.emails, { 'work@tiny.example': 'Apply now Work here', 'dana@tiny.example': 'Questions? Write to dana@tiny.example' });
});
test('a site that refuses the window sends you to your own browser', async () => {
  const states = [], n = received.length, r = await apply({ url: `${base}/refuses`, answers, files: { resume }, submit: true, waitForPerson: 1500, onState: (s, m) => states.push([s, m]) });
  assert.notEqual(r.status, 'submitted'); assert.equal(received.length, n); assert.match(states.find(([s]) => s === 'your_turn')[1], /refused this window/);
});
test('a City box never gets the country', async () => {
  const states = [], n = received.length;
  const r = await apply({ url: `${base}/city-country`, answers: { ...answers, 'combobox:loc': 'Montréal, QC, Canada' }, files: { resume }, submit: true, waitForPerson: 1500, onState: (s, m) => states.push(m) });
  assert.equal(r.status, 'unconfirmed'); assert.match(states.join(), /Not filled: City/); assert.equal(received.length, n);
});
test('a Location box that lists countries gets the country', async () => {
  const n = received.length, r = await apply({ url: `${base}/country`, answers: { ...answers, 'combobox:loc': 'Montréal, QC, Canada' }, files: { resume }, submit: true, waitForPerson: 2000 });
  assert.equal(r.status, 'submitted', r.message); assert.equal(received.length, n + 1); assert.match(received.at(-1), /name="loc"\r\n\r\nCanada/);
});
test('every source gets a turn at scoring, also for jobs without a date', async () => {
  const { fairShare } = await import('./rank.mjs'), job = (source, id, more) => ({ id, source, title: 'Dev', posted: '', found_at: '2026-12-30 10:00:00', scored_at: null, ...more });
  const jobs = [...Array.from({ length: 9 }, (_, i) => job('linkedin', `l${i}`, { posted: '2026-12-31' })), job('career-ops', 'old', { posted: '2026-12-01' }), job('career-ops', 'undated'), job('career-ops', 'looked', { scored_at: 'x', posted: '2026-12-31' }),
    ...[1, 2, 3].map(i => job('google', `g${i}`, { title: '' })), job('inbox', 'mine', { title: '' })];
  assert.deepEqual(fairShare(jobs, 6, 1).map(j => j.id), ['mine', 'l0', 'undated', 'g1', 'l1', 'old']);
  assert.equal(fairShare(jobs, 99, 1).at(-1).id, 'looked', 'only after all that never had a look');
});
test('a run scores only what its search found, the best get the full read, and writing only scores nothing', async () => {
  const { rank } = await import('./rank.mjs'), { collect, recent, searched } = await import('./collect.mjs'), real = { ...engines }, was = { ...config }, asked = [];
  const reply = async ({ prompt, fixed }) => { const jobs = JSON.parse(/<jobs>\n(.*)\n<\/jobs>/s.exec(prompt)[1]), quick = prompt.includes('pass 1'); asked.push([quick, jobs.map(j => j.title)]);
    assert.ok(!prompt.includes('<resume>') && (fixed === undefined || fixed.includes('<resume>')), 'the resume is in the fixed part');
    return { jobs: jobs.map(j => ({ id: j.id, score: Number(j.title.split(' ')[1]), tier: 't', verdict: 'Maybe', matched: [], missing: [], reason: 'r' })) }; };
  engines.claude = reply; engines.codex = async r => reply({ prompt: r.prompt.slice(r.prompt.indexOf('Score these jobs')) });
  const add = (t, at) => { addJob({ url: `https://rank.test/${t}`, title: `Dev ${t}`, company: `Rank ${t}`, source: 'linkedin', description: 'x'.repeat(900) }); db.prepare('UPDATE jobs SET found_at=? WHERE title=?').run(at, `Dev ${t}`); };
  db.exec("UPDATE jobs SET status='held' WHERE status='new'");
  Object.assign(config, { run: 'full', sources: ['inbox'], maxFullScore: 2, minScore: 70 });
  await collect(); add(99, '2020-01-01 00:00:00'); for (const t of [71, 95, 83]) add(t, '2099-01-01 00:00:00');
  await rank(); assert.deepEqual([asked[0][1].length, asked[1]], [3, [false, ['Dev 95', 'Dev 83']]], 'old ones wait, the two best are read in full');
  asked.length = 0; config.run = 'write'; await rank(); assert.equal(asked.length, 0);
  config.run = 'older'; await rank(); assert.deepEqual(asked.at(-1)[1].sort(), ['Dev 71', 'Dev 99']);
  const { waiting } = await import('./prepare.mjs'), ok = () => waiting().map(j => j.score).filter(x => [71, 83, 95, 99].includes(x));
  assert.deepEqual(ok(), [99, 95, 83, 71]); config.minScore = 90; assert.deepEqual(ok(), [99, 95], 'your lowest score decides what is written');
  // Only my links: no search, no other waiting jobs, no alert emails, and a low score is reported.
  config.minScore = 70; asked.length = 0; const { INBOX, isMyLink, notices } = await import('./lib.mjs'), before = searched().run;
  mkdirSync(INBOX, { recursive: true }); writeFileSync(join(INBOX, 'links.txt'), 'https://rank.test/mine\n'); writeFileSync(join(INBOX, 'alert.txt'), 'an alert email');
  add(88, '2099-01-01 00:00:00'); Object.assign(config, { run: 'links', sources: ['nope'] }); await collect();
  assert.equal(searched().run, before); assert.ok(existsSync(join(INBOX, 'alert.txt')), 'emails wait for a full run'); rmSync(join(INBOX, 'alert.txt'));
  const own = db.prepare("SELECT * FROM jobs WHERE url='https://rank.test/mine'").get(); assert.ok(isMyLink(own));
  update(own.id, { title: 'Dev 40', description: 'x'.repeat(900) }); await rank();
  assert.deepEqual(asked.flatMap(a => a[1]).filter(t => t !== 'Dev 40'), [], 'nothing else is scored'); assert.match(notices()[0].text, /scored 40, below.*Dev 40/);
  // Writing: only my link is tried (the fake AI fails it), other jobs above the lowest score stay waiting.
  update(own.id, { score: 90, form: JSON.stringify({ url: 'http://127.0.0.1:1/', fields: [] }), prep: JSON.stringify({ note: 'n' }) }); await prepareAll();
  assert.equal(getJob(own.id).status, 'failed'); assert.deepEqual(ok(), [99, 95, 83, 71]);
  // Scored jobs: one with a low score can still be written, and one that only had the quick look keeps its mark.
  const { scoredJobs, writeChosen } = await import('./server.mjs'); config.maxFullScore = 1; config.run = 'older'; db.exec("DELETE FROM jobs WHERE title='Dev 88'"); add(30, '2099-01-01 00:00:00'); add(31, '2099-01-01 00:00:00'); await rank();
  const of = t => db.prepare('SELECT * FROM jobs WHERE title=?').get(`Dev ${t}`), statuses = [31, 30].map(t => of(t).status); assert.equal(of(30).score, 30); assert.deepEqual(statuses, ['ranked', 'new']); assert.ok(of(30).scored_at);
  // Applied in the last week: another job at that company, the same job from another site, or longer ago.
  const sent = (title, company, days) => { const url = `https://sent.test/${title}/${days}`; addJob({ url, source: 'inbox', description: 'x' }); update(db.prepare('SELECT id FROM jobs WHERE url=?').get(canonicalUrl(url)).id, { title, company, status: 'submitted', applied_at: new Date(Date.now() - days * 864e5).toISOString() }); };
  const tag = t => scoredJobs().find(j => j.title === `Dev ${t}`).applied;
  assert.equal(tag(31), null); sent('Other', 'Rank 31', 8); assert.equal(tag(31), null, 'over a week ago'); sent('Another', 'rank-31', 2); assert.equal(tag(31).same, false); sent('Dev', 'Rank 31', 1); assert.equal(tag(31).same, false, 'a shorter title is another job'); sent('Dev 31', 'Rank 31', 3); assert.equal(tag(31).same, true); assert.equal(tag(30), null);
  sent('Dev 30', 'Pasted Co', 1); update(of(30).id, { company: '', description: 'Dev 30 at Pasted Co. Remote.' }); assert.equal(tag(30).same, true, 'a pasted link has no company yet'); const pasted = of(30).id; update(pasted, { title: 'Dev 30 - Pasted Co' }); assert.equal(tag('30 - Pasted Co').same, true); update(pasted, { title: 'Dev 30', company: 'Rank 30' });
  db.exec("DELETE FROM jobs WHERE url LIKE 'https://sent.test/%'");
  const low = of(31); update(low.id, { form: JSON.stringify({ url: 'http://127.0.0.1:1/', fields: [] }), prep: JSON.stringify({ note: 'n' }) });
  assert.equal(writeChosen([low.id, low.id, 'x', own.id]).writing, 1); assert.equal(of(31).status, 'preparing');
  for (let i = 0; i < 100 && of(31).status === 'preparing'; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(of(31).status, 'failed', 'it was really tried'); assert.equal(of(30).status, 'new', 'the others are left alone');
  engines.claude = engines.codex = async () => { throw new LimitError('used up'); };
  update(low.id, { status: 'ranked' }); writeChosen([low.id]);
  for (let i = 0; i < 100 && of(31).status === 'preparing'; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(of(31).status, 'ranked', 'back in the list at a usage limit'); useChoices({}); // forgets the used-up AI
  // A source searched a moment ago is skipped, after six hours it is not.
  config.sources = ['linkedin', 'inbox']; const key = `linkedin ${config.profiles.join('+')}`, now = Date.now();
  writeFileSync(join(process.env.AUTOPILOT_DATA, 'searched.json'), JSON.stringify({ [key]: now - 36e5 }));
  assert.deepEqual(recent(now), ['linkedin']); assert.deepEqual(recent(now + 6 * 36e5), []);
  config.run = 'full'; await collect(); assert.equal(searched()[key], now - 36e5, 'it was not searched again');
  Object.assign(engines, real); Object.assign(config, was); db.exec("DELETE FROM jobs WHERE url LIKE 'https://rank.test/%'");
});
test('waits until the site has taken the resume, and a stuck frame does not hold it up', { timeout: 60_000 }, async () => {
  const n = received.length, r = await apply({ url: `${base}/slow`, answers, files: { resume }, submit: true });
  assert.equal(r.status, 'submitted'); assert.equal(received.length, n + 1); assert.match(received.at(-1), /name="stored"\r\n\r\nkept/);
});
test('US remote off leaves out US-only jobs, and Apify can be switched off', async () => {
  const { allowed, usOnly } = await import('./prepare.mjs'), { hasApify, runActor } = await import('./apify.mjs');
  for (const l of ['Remote - USA', 'Remote - US', 'Remote, United States', 'Austin, TX', 'Remote - Brazil,  USA']) assert.ok(usOnly(l), l);
  for (const l of ['Remote - Canada,  USA', 'Canada, United States', 'Denver, CO - Hybrid; Toronto, ON - Hybrid', 'Remote - Anywhere in the World United States', 'Worldwide', 'Montréal, QC', 'Remote', '', 'Contact us']) assert.ok(!usOnly(l), l);
  config.usRemote = false; assert.ok(!allowed({ location: 'Remote - USA' })); config.usRemote = true; assert.ok(allowed({ location: 'Remote - USA' }));
  const was = process.env.AUTOPILOT_NO_APIFY; delete process.env.AUTOPILOT_NO_APIFY; config.useApify = false;
  try { assert.equal(hasApify(), false); await assert.rejects(runActor('a/b', {}), /switched off/); } finally { process.env.AUTOPILOT_NO_APIFY = was; config.useApify = true; }
});
test('a question whose id changed is matched by its exact text', async () => {
  const { matchAnswers } = await import('./form.mjs'), f = (key, label) => ({ key, label, type: 'radio' });
  assert.equal(matchAnswers([f('new', 'Visa?')], [f('old', 'Visa?')], { old: 'Yes' }).new, 'Yes');
  assert.equal(matchAnswers([f('new', 'Visa now?')], [f('old', 'Visa?')], { old: 'Yes' }).new, undefined);
  assert.equal(matchAnswers([f('a', 'Dates')], [f('b', 'Dates'), f('c', 'Dates')], { b: '1', c: '2' }).a, undefined, 'one more or less than before, so ask');
  assert.deepEqual(matchAnswers([f('combobox:rc_select_4', 'Code'), f('combobox:rc_select_5', 'Code')], [f('combobox:rc_select_3', 'Code'), f('combobox:rc_select_4', 'Code')], { 'combobox:rc_select_4': '+1' }), { 'combobox:rc_select_4': '', 'combobox:rc_select_5': '+1' }, 'the second stays the second');
});
test('a resume box hidden behind a link is shown, so you see the file', async () => {
  const { fillForm } = await import('./form.mjs'), { chromium } = await import('playwright'), b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage(); await p.setContent(`<div><a href="#" onclick="box.hidden = false; return false">Attach resume</a> <a href="#" onclick="document.title = 'paste'">Paste resume</a><div id="box" hidden><input type="file" data-ap="1"></div></div>`);
    assert.deepEqual(await fillForm(p, { frame: p.mainFrame(), fields: [{ n: 1, type: 'file', key: 'file:r', label: 'Resume*', required: true, named: true }] }, {}, { resume }), []);
    assert.ok(await p.locator('[data-ap="1"]').isVisible()); assert.equal(await p.locator('[data-ap="1"]').evaluate(e => e.files.length), 1); assert.equal(await p.title(), '');
  } finally { await b.close(); }
});
test('no phone number means no dialling country either', async () => {
  const { fillForm } = await import('./form.mjs'), { chromium } = await import('playwright'), b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage(); await p.setContent('<input data-ap="1"><input data-ap="2">');
    const fields = [{ n: 1, type: 'text', key: 'c', label: 'Country' }, { n: 2, type: 'tel', key: 't', label: 'Phone' }], val = () => p.locator('[data-ap="1"]').inputValue();
    await fillForm(p, { frame: p.mainFrame(), fields }, { c: 'Canada' }, {}); assert.equal(await val(), '');
    await fillForm(p, { frame: p.mainFrame(), fields }, { c: 'Canada', t: '5145550123' }, {}); assert.equal(await val(), 'Canada');
  } finally { await b.close(); }
});
test('recruiters: the right person, a checked address, free calls only', async () => {
  const { findPerson, pickPeople } = await import('./contacts.mjs'), real = globalThis.fetch, calls = [];
  assert.deepEqual(pickPeople([{ name: 'A', title: 'Sales Lead' }, { name: 'B', title: 'HR Manager' }, { name: 'C', title: 'Former Recruiter' }, { name: 'D', title: 'Technical Recruiter' }]).map(p => p.name), ['D', 'B']);
  const reply = d => new Response(JSON.stringify(d), { status: 200 });
  let verdict = 'valid';
  globalThis.fetch = async (url, o) => {
    calls.push(String(url));
    if (url.includes('people.search')) return reply({ output: { people: [{ full_name: 'Dana Test', title: 'Recruiter' }] } });
    if (url.includes('email.find')) return reply({ output: { email: 'dana@acme.com' } });
    if (url.includes('email.verify')) return reply({ output: { valid: verdict === 'valid', status: verdict } });
    return reply({ data: { emails: [{ value: 'lee@acme.com', first_name: 'Lee', last_name: 'Test', position: 'Talent Acquisition', verification: { status: 'valid' } }] } });
  };
  try {
    assert.equal((await findPerson('acme.com', 'engineering', { TREG_TOKEN: 't', HUNTER_API_KEY: 'h' })).email, 'dana@acme.com');
    assert.ok(calls.every(u => u.endsWith(':free')), 'Treg only, free only');
    verdict = 'catch_all'; assert.equal((await findPerson('acme.com', 'engineering', { TREG_TOKEN: 't', HUNTER_API_KEY: 'h' })).email, 'lee@acme.com', 'Hunter confirms one');
    assert.equal((await findPerson('acme.com', 'engineering', { TREG_TOKEN: 't' })).checked, false);
    assert.ok(!calls.some(u => /[?&](api_)?key=|token=/.test(u)), 'keys stay out of addresses');
    await assert.rejects(findPerson('acme.com', 'engineering', {}), /Add a Hunter or Treg key/);
  } finally { globalThis.fetch = real; }
});
test('on Lever you press Submit, elsewhere the tool may', async () => {
  const { youSubmit } = await import('./form.mjs');
  assert.ok(youSubmit('https://jobs.lever.co/acme/1/apply')); assert.ok(!youSubmit('https://jobs.dayforcehcm.com/a/b')); assert.ok(!youSubmit('https://job-boards.greenhouse.io/a/jobs/1'));
});
test('a window waiting for you lets the next one open beside it', async () => {
  const { queue } = await import('./server.mjs'), steps = []; let finish; const you = new Promise(r => { finish = r; });
  queue(-1, async on => { steps.push('A fills'); on('your_turn', ''); await you; steps.push('A done'); });
  queue(-2, async () => { steps.push('B fills'); await new Promise(r => setTimeout(r, 30)); steps.push('B done'); }); // -1 and -2 are not real jobs
  queue(-3, async () => { steps.push('C fills'); finish(); });
  await you; await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(steps, ['A fills', 'B fills', 'B done', 'C fills', 'A done']);
});
test('the browser extension fills the open form for the right job, and never sends it', async () => {
  const { serve } = await import('./server.mjs'), { chromium } = await import('playwright'), { mkdtempSync: temp, cpSync } = await import('node:fs'), asked = [], real = { ...engines }, sent = received.length;
  engines.claude = engines.codex = async ({ prompt }) => { const q = JSON.parse(/<form_questions>\n(.*)\n<\/form_questions>/s.exec(prompt)[1]); asked.push(q.map(f => f.label)); return { answers: q.map(f => ({ key: f.key, value: f.options?.at(-1) ?? 'From the AI', why_blank: null })) }; };
  const own = '/own', form = FORM('<label for="pw">Password</label><input id="pw" type="password" name="pw"><label for="new">New question *</label><input id="new" name="new" required><label for="k">Kept *</label><input id="k" name="kept" value="typed by me"><label for="how">How did you hear about us? *</label><select id="how" name="how" required><option value="none">Please Select</option><option value="li">LinkedIn</option></select><label for="slow">Lives in <span style="display:none">No location found</span><b>*</b></label><select id="slow" name="slow" required><option value="">Please Select</option><option value="qc">Quebec</option></select><label for="ok">I agree to the terms *</label><input id="ok" type="checkbox" name="ok" required>').replace('</form>', `</form><button type="button" id="next">Next</button><script>
    slow.onchange = () => { const v = slow.value; slow.value = ''; setTimeout(() => { slow.value = v; }, 30); };
    next.onclick = () => { document.querySelector('form').innerHTML = '<label for="p2">Page two question *</label><input id="p2" name="p2" required>'; };</script>`);
  const mine = createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url.startsWith(own) ? form : page(`<a href="${own}?from=apply" target="_blank" rel="noreferrer">Apply</a>`)); }).listen(0, '127.0.0.1');
  await new Promise(r => mine.once('listening', r));
  const there = `http://127.0.0.1:${mine.address().port}`;
  addJob({ url: `${there}/posting`, title: 'Extension job', company: 'Ext Co', source: 'test', description: 'd', verdict: 'Apply', score: 80 });
  const { id } = db.prepare("SELECT id FROM jobs WHERE company='Ext Co'").get(), files = jobFiles(getJob(id));
  mkdirSync(files.dir, { recursive: true }); writeFileSync(files['resume.pdf'], '%PDF-1.4 mine');
  update(id, { status: 'ready', form: JSON.stringify({ url: `${there}/posting`, fields: null, refused: true }), prep: JSON.stringify({ answers: {} }) });
  const server = await serve(() => {});
  const at = `http://localhost:${PORT}`, html = await (await fetch(at)).text(), token = /TOKEN = '(\w+)'/.exec(html)[1];
  assert.equal((await fetch(`${at}/api/extension/look`, { method: 'POST', headers: { 'x-extension': 'wrong' }, body: '{}' })).status, 403);
  assert.equal((await fetch(`${at}/api/extension/look`, { method: 'POST', headers: { 'x-token': token }, body: '{}' })).status, 403, 'and the page code does not open it either');
  const key = (await (await fetch(`${at}/api/extension`, { headers: { 'x-token': token } })).json()).code; assert.ok(key.length > 40);
  // Only for this test: a click on the toolbar cannot be made here, so this copy may read the test site without one.
  const copy = temp(join(tmpdir(), 'ext-')), manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf8')); cpSync('extension', copy, { recursive: true });
  writeFileSync(join(copy, 'manifest.json'), JSON.stringify({ ...manifest, host_permissions: [...manifest.host_permissions, 'http://127.0.0.1/*'] }));
  const browser = await chromium.launchPersistentContext(temp(join(tmpdir(), 'prof-')), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`] });
  try {
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent('serviceworker');
    await worker.evaluate(port => chrome.storage.local.set({ port }), PORT);
    // From the job's page in the app to the posting, and from there to the form: both tabs belong to the job.
    const app = await browser.newPage(); await app.goto(`${at}/#/${id}`);
    const next = async (p, act) => { const w = browser.waitForEvent('page'); await act(p); const n = await w; await n.waitForLoadState(); return n; };
    const posting = await next(app, p => p.evaluate(u => { const a = Object.assign(document.createElement('a'), { href: u, target: '_blank', rel: 'noreferrer', textContent: 'x' }); document.body.append(a); a.click(); }, `${there}/posting`));
    const open = await next(posting, p => p.click('a')); await open.waitForTimeout(500);
    const tab = await worker.evaluate(async u => (await chrome.tabs.query({})).find(t => t.url?.startsWith(u)), there + own); assert.ok(tab);
    assert.equal(await worker.evaluate(tabId => chrome.action.getBadgeText({ tabId }), tab.id), '●', 'the icon says there is something to do here');
    const popup = await browser.newPage(); popup.on('pageerror', e => assert.fail(e.message));
    await popup.addInitScript(t => { chrome.tabs.query = async () => [t]; }, tab);
    await popup.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
    await popup.fill('#code', key); await popup.click('#connect button');
    await popup.locator('#title', { hasText: 'Extension job at Ext Co' }).waitFor({ timeout: 5000 });
    await popup.click('#fill'); await popup.locator('#text', { hasText: 'Filled in' }).waitFor({ timeout: 40_000 });
    const got = await open.evaluate(() => { const f = new FormData(document.querySelector('form')); return { ...Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')), file: f.get('resume')?.name }; });
    assert.deepEqual([got.kept, got.new, got.pw, got.ok, got.file, got.how, got.slow], ['typed by me', 'From the AI', '', undefined, files['resume.pdf'].split('/').at(-1), 'li', 'qc']);
    assert.match(await popup.locator('#list').innerText(), /^I agree[^\n]*$/, 'only the agreement is left to you, also when a list is slow to show its choice');
    assert.ok(asked.flat().includes('Lives in *'), 'without the hidden message');
    await open.click('#next'); await open.waitForFunction(() => document.getElementById('p2').value === 'From the AI', null, { timeout: 30_000 }); // page 2 by itself
    assert.ok(!asked.flat().some(l => /Password/.test(l))); assert.equal(received.length, sent, 'nothing is sent');
    // A second click asks the AI nothing it answered before.
    const before = asked.length; await open.reload(); await popup.click('#fill'); await popup.locator('#text', { hasText: /Finding|Reading|Starting|Filling/ }).waitFor(); await popup.locator('#text', { hasText: 'Filled in' }).waitFor({ timeout: 40_000 });
    assert.equal(asked.length, before); assert.equal(await open.inputValue('#new'), 'From the AI');
  } finally { await browser.close(); mine.close(); server.close?.(); Object.assign(engines, real); db.prepare('DELETE FROM jobs WHERE id=?').run(id); }
});
test('a form with several pages is filled page by page, and Submit stays yours', async () => {
  const says = [], asked = [], n = received.length;
  const go = value => apply({ url: `${base}/pages`, answers, files: { resume }, submit: true, waitForPerson: 12_000, onState: (s, m) => says.push(`${s} ${m}`),
    answerPage: async fields => { asked.push(fields.map(f => `${f.label}|${f.type}|${f.required}|${f.options}`)); return Object.fromEntries(fields.map(f => [f.key, /Convicted/.test(f.label) ? value : 'Two weeks'])); } });
  const r = await go('No');
  assert.equal(r.status, 'submitted', `${r.message} ${says}`); assert.equal(received.length, n + 1); assert.ok(received.at(-1).includes('paged'));
  assert.deepEqual(asked, [['Convicted? *|radio|true|Yes,No', 'Start *|select|true|Now,Two weeks'], ['Which day? *|text|true|']]);
  assert.match(says.at(-1), /your_turn Every page is filled in/);
  says.length = 0; const left = await go(''); // nobody knows the answer: it stops there and says which one
  assert.equal(left.status, 'unconfirmed'); assert.equal(received.length, n + 1); assert.match(says.at(-1), /your_turn Page 2: answer "Convicted/);
});
test('a page that rebuilds itself after loading is still filled in', async () => {
  const n = received.length, r = await apply({ url: `${base}/rebuild`, answers, files: { resume }, submit: true, waitForPerson: 3000 });
  assert.equal(r.status, 'submitted', r.message); assert.equal(received.length, n + 1); assert.ok(received.at(-1).includes('Test Person'));
});
test('"you already applied" counts as applied, and never tries another email', async () => {
  const r = await apply({ url: `${base}/twice`, answers, files: { resume }, submit: true, waitForPerson: 3000 });
  assert.equal(r.status, 'submitted', r.message); assert.match(r.message, /already has your application/);
});
test('a refused email is sent again with the backup one, once per address', async () => {
  const { withBackupEmails } = await import('./server.mjs'), fields = [{ key: 'e', label: 'Email' }], main = config.emails[0], tried = [];
  const send = say => async a => { tried.push(a.e); return say(a.e); }, prep = () => ({ answers: { e: { value: main, why: '' } } });
  let p = prep(), r = await withBackupEmails(fields, p, send(e => e === main ? { status: 'email_used', message: 'used' } : { status: 'submitted', message: 'ok' }));
  if (config.emails.length > 1) { assert.equal(r.status, 'submitted'); assert.deepEqual(tried, config.emails.slice(0, 2)); assert.equal(p.answers.e.value, config.emails[1]); }
  tried.length = 0; r = await withBackupEmails(fields, prep(), send(() => ({ status: 'email_used', message: 'used' })));
  assert.equal(r.status, 'email_used'); assert.deepEqual(tried, config.emails, 'each address once, then it stops');
  tried.length = 0; await withBackupEmails(fields, prep(), send(() => ({ status: 'unconfirmed', message: '?' }))); assert.equal(tried.length, 1, 'never sent again when unsure');
});
test('when filling fails, nothing is lost and it can be approved again', async () => {
  const r = await apply({ url: 'http://127.0.0.1:1/', answers, files: { resume }, submit: true });
  assert.equal(r.status, 'ready'); assert.match(r.message, /nothing was sent/);
});
test('a cookie pop-up over the form is rejected, not accepted', async () => {
  const n = received.length, r = await apply({ url: `${base}/cookies`, answers, files: { resume }, submit: true });
  assert.equal(r.status, 'submitted'); assert.equal(received.length, n + 1);
});
test('opens a form filled in without pressing submit', async () => {
  const n = received.length, s = [], r = await apply({ url: `${base}/job`, answers, files: { resume }, submit: true, byHand: true, waitForPerson: 2000, onState: (...x) => s.push(x) });
  assert.equal(r.status, 'unconfirmed'); assert.equal(received.length, n); assert.equal(s.length, 1); assert.equal(s[0][0], 'your_turn'); assert.match(s[0][1], /Check it/);
});
test('email check stays fast on a page with one huge line', async () => {
  const { emailUsed } = await import('./form.mjs'), t = Date.now();
  assert.equal(emailUsed('a mail b '.repeat(200_000)), undefined); assert.ok(Date.now() - t < 1000);
  assert.equal(emailUsed('Sorry. This email address has already been used to apply. Bye'), 'This email address has already been used to apply');
});
test('picks jobs with a form first, and only a few by hand', async () => {
  const { fillableFirst } = await import('./prepare.mjs'), jobs = Array.from({ length: 12 }, (_, i) => ({ id: 90000 + i })), odd = async j => (j.id % 2 ? { fields: [], url: 'https://a.com/x' } : j.id === 90004 ? { fields: [], url: 'https://jobs.lever.co/x/1' } : null);
  assert.deepEqual((await fillableFirst(jobs, 3, odd)).map(j => j.id), [90001, 90003, 90005]);
  assert.deepEqual((await fillableFirst(jobs, 10, odd)).map(j => j.id), [90001, 90003, 90005, 90007, 90009, 90011, 90004]);
});
test('employer job lists: exact title, own city first', async () => {
  const { boardNames, pickOpening } = await import('./find.mjs'), o = (title, place, url) => ({ title, place, url });
  assert.deepEqual(boardNames('The Acme Labs Inc.'), ['acmelabs', 'acme-labs']);
  assert.deepEqual(pickOpening([o('Engineer', 'London', 'a'), o('Senior Engineer', 'Toronto', 'b'), o('Engineer', 'Toronto, Canada', 'c')], { title: 'Engineer', location: 'Toronto, Ontario, Canada' }), ['c', 'a']);
});
test('curated boards keep only fresh jobs of the right kind', async () => {
  const { wanted } = await import('./sources/curated.mjs'), now = Date.now(), j = (title, days = 1, url = 'https://a.com/1') => ({ title, url, postedAt: now - days * 864e5 });
  assert.ok(wanted(j('Senior Front-End Engineer'), now)); assert.ok(wanted(j('IT Support Specialist'), now)); assert.ok(wanted({ ...j('Full Stack Developer'), postedAt: undefined }, now));
  assert.ok(!wanted(j('Account Executive'), now)); assert.ok(!wanted(j('React Developer', 90), now)); assert.ok(!wanted(j('React Developer', 1, 'javascript:x'), now));
});
test('file names are safe', () => {
  assert.equal(safeName('Café & Co. / ../x'), 'Cafe_Co_x'); assert.equal(safeName('asana'), 'Asana'); assert.equal(safeName(''), 'Company');
});
test('both government board layouts are read', async () => {
  const { parseBoard } = await import('./sources/government.mjs'), b = { name: 'City', url: 'https://jobs.city.ca' };
  assert.deepEqual(parseBoard('<tr class="data-row"><a href="/job/a/1/" class="jobTitle-link">Web &amp; App Dev</a><span class="jobLocation">Ottawa</span><span class="jobDate">Dec 16, 2026\n</span></tr>', b), [{ url: 'https://jobs.city.ca/job/a/1/', title: 'Web & App Dev', company: 'City', location: 'Ottawa', posted: '2026-12-16' }]);
  assert.equal(parseBoard('<li class="job-tile job-id-2"><a class="jobTitle-link x" href="/job/b/2/">Dev</a></li>', b)[0].url, 'https://jobs.city.ca/job/b/2/');
});
test('direct link is used only when the page shows the same job title', async () => {
  const real = { ...engines };
  engines.codex = engines.claude = async () => ({ urls: ['https://www.linkedin.com/jobs/1', 'https://lazyapply.com/xco', 'https://xco.com/wrong', 'https://jobs.lever.co/xco/right'] });
  const seen = [], open = async url => { seen.push(url); return { url, text: url.endsWith('right') ? 'Senior React Developer (Remote)' : 'Data Scientist' }; };
  assert.equal((await findDirect({ title: 'Senior React Developer', company: 'Xco Inc' }, open)).url, 'https://jobs.lever.co/xco/right');
  assert.equal(seen.length, 2, 'LinkedIn and copycat sites are never opened');
  assert.ok(!sameTitle('Senior React Developer', 'React Developer') && sameTitle('Apply: React Developer (Remote)', 'React Developer') && sameTitle('Senior C++ Dev', 'Senior C++ Dev'));
  const blocked = async url => ({ url, text: 'Access Denied: xco.com/Senior-React-Developer' });
  assert.equal(await findDirect({ title: 'Senior React Developer', company: 'Xco Inc' }, blocked), null);
  assert.equal(await findDirect({ title: 'Plumber', company: 'Xco Inc' }, open), null);
  Object.assign(engines, real);
});
test('Google results keep single postings only', async () => {
  const { isPosting } = await import('./sources/google.mjs');
  assert.ok(isPosting('https://job-boards.greenhouse.io/gitlab/jobs/8973357002') && isPosting('https://jobs.lever.co/veeva/c43cad70-834c-4f2b-aa0a-a3949c682df2'));
  for (const u of ['https://jobs.smartrecruiters.com/Miratech1/744000169222644-senior-engineer', 'https://careers-acme.icims.com/jobs/1234/dev/job', 'https://jobs.jobvite.com/acme/job/oAbc123', 'https://acme.recruitee.com/o/dev', 'https://acme.applytojob.com/apply/Ab12Cd34/Dev']) assert.ok(isPosting(u), u);
  for (const u of ['https://jobs.smartrecruiters.com/Miratech1', 'https://acme.recruitee.com/', 'https://acme.applytojob.com/apply', 'https://jobs.jobvite.com/acme/jobs']) assert.ok(!isPosting(u), u);
  const { clean } = await import('./sources/google.mjs'); assert.equal(clean('https://x.wd3.myworkdayjobs.com/en-CA/C/job/Dev_R1/apply/useMyLastApplication'), 'https://x.wd3.myworkdayjobs.com/en-CA/C/job/Dev_R1');
  assert.ok(!isPosting('https://job-boards.greenhouse.io/gitlab') && !isPosting('https://ca.indeed.com/q-react-jobs.html'));
});
test('the text under a question is read with it, and only its own', async () => {
  const { fields } = await readForm(`${base}/story`), of = key => fields.find(f => f.key === key);
  assert.equal(of('textarea:story').label, 'Choose one to share with us (150 words max)');
  assert.equal(of('textarea:story').help, 'Something you built\nSurprise us.');
  assert.equal(of('textarea:why').help, 'Two sentences at most'); assert.equal(of('text:name').help, '');
});
test('cancelling a run closes its programs and puts half-written jobs back', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cancel-')), bin = join(dir, 'bin'); mkdirSync(bin);
  // Stands in for the AI: says its number and then never answers.
  writeFileSync(join(bin, 'claude'), `#!/bin/sh\necho $$ >> "${dir}/pids"\nexec sleep 60\n`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, AUTOPILOT_DATA: dir, AUTOPILOT_ENGINE: '', AUTOPILOT_STEP: '1' };
  const lib = join(import.meta.dirname, 'lib.mjs'), sql = code => execFileSync(process.execPath, ['--input-type=module', '-e', `const l = await import(process.argv[1]); ${code}`, lib], { env }).toString().trim();
  writeFileSync(join(dir, 'choices.json'), JSON.stringify({ simple: { engine: 'claude', model: '', effort: '' }, advanced: false, run: 'links' }));
  sql(`l.addJob({ url: 'http://127.0.0.1:1/x', title: 'Dev', company: 'Cancel Co', source: 'inbox', sourceId: 'link', score: 95, verdict: 'Apply', description: 'x'.repeat(900) }); l.update(1, { form: JSON.stringify({ url: 'http://127.0.0.1:1/', fields: [{ key: 'a', label: 'A', type: 'text', options: [], help: '' }] }), prep: JSON.stringify({ note: 'n' }) })`);
  writeFileSync(join(dir, 'running'), '');
  const step = () => { const p = spawn(process.execPath, [join(import.meta.dirname, 'autopilot.mjs'), 'prepare'], { env, stdio: 'ignore' }); return new Promise(r => p.on('exit', r)); };
  const over = step(), alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
  for (let i = 0; i < 100 && !existsSync(join(dir, 'pids')); i++) await new Promise(r => setTimeout(r, 100));
  const pid = Number(readFileSync(join(dir, 'pids'), 'utf8')); assert.ok(alive(pid)); assert.equal(sql('console.log(l.getJob(1).status)'), 'preparing');
  writeFileSync(join(dir, 'cancel'), ''); assert.equal(await over, 0);
  assert.equal(sql('console.log(l.getJob(1).status)'), 'ranked'); await new Promise(r => setTimeout(r, 300)); assert.ok(!alive(pid), 'the AI was closed');
  await step(); assert.equal(readFileSync(join(dir, 'pids'), 'utf8').trim().split('\n').length, 1, 'the next step does nothing');
  await new Promise(r => setTimeout(r, 20)); writeFileSync(join(dir, 'running'), ''); assert.equal(sql('console.log(l.runCancelled())'), 'false', 'a new run is not cancelled');
});
test('LaTeX cannot read other files', async () => {
  await assert.rejects(pdf('\\documentclass{article}\\begin{document}\\input{/etc/passwd}\\end{document}', process.env.AUTOPILOT_DATA, 'x', ''), /tried to use/);
});
test('whole path: gap question, documents, review page, approve', async () => {
  const doc = { trap: null, score: 80, tier: 'Strong', gap_block: 'g', pivot: 'p', handoff: null, cover_latex: null, cover_text: null, email_to: 'evil@example.com', email_subject: 's', email_body: 'b' };
  let round = 0; const prompts = [];
  engines.codex = engines.claude = async ({ prompt, web }) => {
    if (web) { assert.ok(!prompt.includes('documentclass'), 'resume must not reach the web request'); return prompt.includes('simple web search') ? { urls: [`${base}/job`] } : { note: 'n' }; }
    prompts.push(prompt);
    return round++ === 0 ? { ...doc, gap_questions: ['GraphQL?'], gap_found: [], resume_latex: null, answers: [] }
      : { ...doc, gap_questions: [], gap_found: [], resume_latex: '\\documentclass{article}\\begin{document}Hi\\end{document}', answers: Object.entries(answers).map(([key, value]) => ({ key, value, why_blank: null })) };
  };
  addJob({ url: `${base}/job`, title: 'Engineer', company: 'Fake Co', source: 'test', description: 'Write to hr@example.com', verdict: 'Apply', score: 80 });
  const { id } = db.prepare(`SELECT id FROM jobs WHERE company='Fake Co'`).get();
  await prepare(id);
  assert.equal(getJob(id).status, 'needs_you');
  review = await serve(() => {});
  const at = `http://127.0.0.1:${PORT}`, html = await (await fetch(at)).text(), token = /TOKEN = '(\w+)'/.exec(html)[1];
  const post = (p, b, h = { 'x-token': token }) => fetch(at + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
  const until = async s => { for (let i = 0; i < 120 && getJob(id).status !== s; i++) await new Promise(r => setTimeout(r, 500)); assert.equal(getJob(id).status, s, getJob(id).message); };
  const askAs = host => new Promise((ok, fail) => get(at, { headers: { host } }, r => { r.resume(); ok(r.statusCode); }).on('error', fail)); // fetch does not let you set the host
  assert.deepEqual([await askAs(NAME), await askAs('evil.example')], [200, 403], 'only its own names');
  assert.match(await (await fetch(`${at}/old`)).text(), new RegExp(`TOKEN = '${token}'`), 'the page from before still works');
  for (const p of ['/assets/..%2f..%2f..%2f.env', '/assets/../../config.json', '/assets/nope.js']) assert.equal((await fetch(at + p)).status, 403, p);
  assert.equal((await post(`/api/jobs/${id}/approve`, {}, {})).status, 403, 'other pages cannot approve');
  assert.equal((await post(`/api/jobs/${id}/approve`, { answers })).status, 400, 'not ready yet');
  update(id, { status: 'needs_you' }); // the page sends old skill questions back to be written; here we answer one instead
  await post(`/api/jobs/${id}/answer`, { text: 'Two years at Acme' }); await until('ready');
  // Cancelling while it is written again: back to ready, with everything it had.
  const had = getJob(id), answering = engines.claude; let asked = 0; engines.codex = engines.claude = () => { asked++; return new Promise(() => {}); };
  await post(`/api/jobs/${id}/retry`, {}); assert.equal(getJob(id).status, 'preparing');
  for (let i = 0; i < 200 && !asked; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal((await post('/api/cancel', {})).status, 200); await until('ready'); assert.equal(getJob(id).form, had.form); assert.equal(getJob(id).prep, had.prep);
  assert.equal(asked, 1, 'no backup is asked'); assert.equal((await post('/api/cancel', {})).status, 400, 'nothing left to cancel'); engines.codex = engines.claude = answering;
  assert.equal((await post(`/api/jobs/${id}/later`, {})).status, 200); assert.equal((await (await fetch(`${at}/api/jobs`, { headers: { 'x-token': token } })).json()).jobs.find(j => j.id === id).status, 'dismissed', 'the page still shows a job saved for later'); assert.equal((await post(`/api/jobs/${id}/later`, {})).status, 400, 'saving twice does not lose where it was');
  assert.equal((await post(`/api/jobs/${id}/skip`, {})).status, 200); assert.equal(getJob(id).status, 'skipped', 'a saved job can still be skipped, and goes back to where it first was');
  assert.equal((await post(`/api/jobs/${id}/restore`, {})).status, 200); assert.deepEqual([getJob(id).status, getJob(id).message], ['ready', had.message]); assert.equal((await post(`/api/jobs/${id}/restore`, {})).status, 400);
  // Deleting takes everything, but not while something uses the job. A link that is another job's says which one.
  const add = (name, status) => { addJob({ url: `https://gone.test/${name}`, title: name, company: 'Gone Co', source: 'inbox', description: 'x' }); const j = db.prepare('SELECT * FROM jobs WHERE title=?').get(name); update(j.id, { status }); return j; };
  const gone = add('gone', 'skipped'), kept = add('kept', 'ready'), { dir } = jobFiles(gone), bin = mkdtempSync(join(tmpdir(), 'trash-')), PATH = process.env.PATH;
  writeFileSync(join(bin, 'trash'), '#!/bin/sh\nrm -r "$1"\n', { mode: 0o755 }); mkdirSync(dir, { recursive: true });
  const clash = await post(`/api/jobs/${kept.id}/link`, { url: `${gone.url}?utm_source=x` }), said = await clash.json();
  assert.deepEqual([clash.status, said.jobId], [400, gone.id]); assert.match(said.error, /gone at Gone Co \(skipped by you\)/);
  update(gone.id, { status: 'submitting' }); assert.equal((await post(`/api/jobs/${gone.id}/delete`, {})).status, 400, 'being sent'); update(gone.id, { status: 'skipped' });
  writeFileSync(join(process.env.AUTOPILOT_DATA, 'running'), ''); assert.equal((await post(`/api/jobs/${gone.id}/delete`, {})).status, 400, 'a run may use it'); rmSync(join(process.env.AUTOPILOT_DATA, 'running'));
  try { process.env.PATH = `${bin}:${PATH}`; assert.equal((await post(`/api/jobs/${gone.id}/delete`, {})).status, 200); } finally { process.env.PATH = PATH; }
  assert.equal(getJob(gone.id), undefined); assert.equal(existsSync(dir), false); assert.ok(getJob(kept.id), 'only that one'); db.prepare('DELETE FROM jobs WHERE id=?').run(kept.id);
  // Straight from Scored jobs: skipped, moved back, and applied somewhere else such as LinkedIn.
  addJob({ url: 'https://easy.test/1', title: 'Easy', company: 'Easy Apply Co', source: 'inbox', description: 'x' }); const easy = db.prepare("SELECT id FROM jobs WHERE company='Easy Apply Co'").get().id; update(easy, { score: 40, found_at: '2020-01-01 00:00:00' });
  writeFileSync(join(process.env.AUTOPILOT_DATA, 'running'), ''); assert.equal((await post(`/api/jobs/${easy}/applied`, {})).status, 400, 'a run may still score it'); rmSync(join(process.env.AUTOPILOT_DATA, 'running'));
  await post(`/api/jobs/${easy}/skip`, {}); assert.equal(getJob(easy).status, 'skipped'); await post(`/api/jobs/${easy}/restore`, {}); assert.equal(getJob(easy).status, 'new');
  assert.equal((await post(`/api/jobs/${easy}/applied`, {})).status, 200); assert.equal(getJob(easy).status, 'submitted'); assert.ok(!getJob(easy).listed_at.startsWith('2020')); assert.equal((await post(`/api/jobs/${easy}/applied`, {})).status, 400, 'the date it was sent is kept'); db.prepare('DELETE FROM jobs WHERE id=?').run(easy);
  assert.ok(prompts[1].includes('Two years at Acme')); assert.ok(prompts[1].includes('Two sentences at most'), 'the AI sees the text under a question');
  assert.ok(existsSync(join(process.env.AUTOPILOT_DATA, 'applications', `Fake_Co_${id}`, 'Zeeshan_Resume_Fake_Co.pdf')));
  assert.equal(JSON.parse(getJob(id).prep).email_to, null, 'an address that is not in the posting is dropped');
  assert.equal((await post(`/api/jobs/${id}/approve`, { answers: {} })).status, 400, 'blank required answers');
  const n = received.length, bad = await (await post('/api/send-all', { ids: [id + 999, 'x'] })).json(); assert.equal(bad.sending, 0); assert.equal(bad.failed.length, 2);
  assert.equal((await (await post('/api/send-all', { ids: [id] })).json()).sending, 1);
  assert.equal((await post(`/api/jobs/${id}/approve`, { answers })).status, 400, 'no double submit');
  await until('submitted'); assert.equal(received.length, n + 1);
  assert.ok(received.at(-1).includes('filename="Zeeshan_Resume_Fake_Co.pdf"'));
  assert.match(readFileSync(SHEET, 'utf8'), /"Fake Co","Engineer","Applied"/);
  const told = async b => (await (await post('/api/notices', b)).json()).notices;
  assert.ok((await told({ text: 'hello' })).some(m => m.job_id === id && !m.seen), 'the result of an application is kept'); assert.ok((await told({})).every(m => m.seen)); assert.equal((await told({ clear: true })).length, 0);
  assert.equal(db.prepare("SELECT count(*) n FROM sends WHERE site LIKE '%0.1'").get().n, 1, 'counted once');
  await post(`/api/jobs/${id}/outcome`, { value: 'Rejected' }); assert.match(readFileSync(SHEET, 'utf8'), /"Fake Co","Engineer","Rejected"/);
  update(id, { applied_at: new Date(Date.now() - 8 * 864e5).toISOString() });
  await offerAgain(); assert.equal(getJob(id).status, 'submitted', 'no second application after a rejection');
  await post(`/api/jobs/${id}/outcome`, { value: '' }); update(id, { applied_at: new Date().toISOString() });

  // Re-apply: not within a week, then offered with the same documents and no AI call.
  engines.codex = engines.claude = async () => { throw new Error('no AI needed to apply again'); };
  await offerAgain(); assert.equal(getJob(id).status, 'submitted');
  update(id, { applied_at: new Date(Date.now() - 8 * 864e5).toISOString() });
  await offerAgain(async () => ({ fields: null })); assert.equal(getJob(id).status, 'submitted', 'closed jobs are left alone');
  await offerAgain(); assert.equal(getJob(id).status, 'ready');
  assert.equal(JSON.parse(getJob(id).prep).answers['text:name'].value, 'Test Person');

  // Documents go after 30 days, the record of the job stays.
  update(id, { status: 'submitted' });
  const file = jobFiles(getJob(id))['resume.pdf'];
  cleanUp(); assert.ok(existsSync(file));
  cleanUp(Date.now() + 31 * 864e5); assert.ok(!existsSync(file)); assert.equal(getJob(id).status, 'submitted');
  // One that was offered again leaves the Applied column, but the page still gets what the Applied table needs.
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, 'x'); update(id, { status: 'unconfirmed', found_at: '2026-12-01 17:00:00' });
  cleanUp(Date.now() + 31 * 864e5); assert.equal(getJob(id).status, 'dismissed');
  const all = await (await fetch(`${at}/api/jobs`, { headers: { 'x-token': token } })).json(), old = all.jobs.find(j => j.id === id);
  assert.deepEqual([old.appliedOn, old.foundOn, old.files, old.pages > 0, all.keepFilesDays], [getJob(id).applied_at, '2026-12-01', [], true, 30]);
});
