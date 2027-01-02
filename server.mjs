// The review page. Nothing is submitted or emailed unless you press the button for that job here.
import { writeToRecruiter } from './contacts.mjs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { basename, dirname, join } from 'node:path';
import { apifyBalance, availableApifyTokens } from './apify.mjs';
import { sameTitle } from './find.mjs';
import { apply, asksCaptcha, isManualSite, youSubmit } from './form.mjs';
import { aiChoice, aiFor, allSteps, CANCEL, cancellable, config, DATA, engines, installed, openCodeModels, readIf, RUNS, saveChoices, STEP_NAMES, TASKS, db, canonicalUrl, getJob, INBOX, isMyLink, jobByLink, keepLink, LimitError, log, norm, notice, notices, path, pool, ROOT, run, runCancelled, update, usage } from './lib.mjs';
import { recent, searched } from './collect.mjs';
import { allowed, answerBrowser, answerPage, cutoff, jobFiles, LAST, prepare, usOnly, waiting } from './prepare.mjs';
import { readInFull } from './rank.mjs';
import { localDay, OUTCOMES, rememberAnswers, swapEmail, takeSlot, writeSheet } from './records.mjs';

export const PORT = Number(process.env.AUTOPILOT_PORT || 5680);
/** The address without a port, which portless passes on to PORT. See main.mjs. */
export const NAME = 'job-autopilot.localhost';
const token = randomBytes(24).toString('hex');
const FILES = { 'resume.pdf': 'application/pdf', 'cover_letter.pdf': 'application/pdf', 'resume.tex': 'text/plain; charset=utf-8' };

// ---------- the browser extension ----------
// It proves itself with a code you copy over once, because every website you visit could try to reach this address.
const CODE = join(DATA, 'extension-code');
function extensionCode() {
  if (!existsSync(CODE)) writeFileSync(CODE, randomBytes(24).toString('hex'), { mode: 0o600 });
  return readFileSync(CODE, 'utf8').trim();
}
const isExtension = given => { const a = Buffer.from(String(given ?? '')), b = Buffer.from(extensionCode()); return a.length === b.length && timingSafeEqual(a, b); };
/** Which job a page in your own browser belongs to: by its address, or else the job page it was opened from. Never a guess: without either you choose. */
export function jobForPage(raw, from) {
  const url = canonicalUrl(raw), all = db.prepare(`SELECT * FROM jobs WHERE status NOT IN ('new','ranked')`).all();
  const formAt = j => { try { return canonicalUrl(JSON.parse(j.form).url); } catch { return null; } };
  const same = all.filter(j => formAt(j) === url), job = jobByLink(url) ?? (same.length === 1 ? same[0] : null) ?? (Number.isInteger(from) ? getJob(from) : null);
  const here = norm(url), near = j => norm(j.company).length > 2 && here.includes(norm(j.company));
  const show = j => ({ id: j.id, title: j.title, company: j.company, ready: existsSync(jobFiles(j)['resume.pdf']), day: localDay(`${(j.listed_at || j.found_at).replace(' ', 'T')}Z`), near: near(j), applied: j.applied_at ? localDay(j.applied_at) : '' });
  const choices = all.filter(j => !['submitted', 'skipped', 'dismissed', 'preparing'].includes(j.status)).map(show).filter(j => j.ready).sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
  return { job: job ? show(job) : null, choices, today: localDay(Date.now()) };
}
const TYPES = /^(file|select|combobox|buttons|radio|checkbox|checkboxes|textarea|text|email|tel|url|number|date|month|search)$/;
/** Only the parts of a question the program knows. Passwords are never read or filled. */
const cleanFields = list => (Array.isArray(list) ? list : []).slice(0, 200).filter(f => TYPES.test(f?.type) && typeof f.key === 'string' && typeof f.label === 'string').map(f => ({ key: f.key.slice(0, 700), label: f.label.slice(0, 600), type: f.type, required: f.required === true, named: f.named === true,
  help: String(f.help ?? '').slice(0, 1500), options: (Array.isArray(f.options) ? f.options : []).filter(o => typeof o === 'string').slice(0, 300).map(o => o.slice(0, 300)) }));
// The AI can take longer than a browser lets an extension wait, so it gets a ticket and asks again.
const tickets = new Map();
const extension = {
  look: ({ url, from }) => jobForPage(url, from),
  fill({ id, fields }) {
    if (id !== null && !(Number.isInteger(id) && getJob(id))) throw new Error('That job is not in your list any more');
    const ticket = randomBytes(12).toString('hex');
    tickets.set(ticket, { busy: true });
    answerBrowser(id, cleanFields(fields)).catch(e => ({ error: e.message })).then(r => { tickets.set(ticket, r); setTimeout(() => tickets.delete(ticket), 10 * 60_000).unref(); });
    return { ticket };
  },
  result({ ticket }) { const r = tickets.get(ticket); if (!r) throw new Error('jobpilot was restarted. Try again.'); if (r.error) throw new Error(r.error); return r; },
};

function progressNow() {
  const started = join(DATA, 'running'), f = join(DATA, 'progress.json');
  try { const since = statSync(started).mtimeMs, p = JSON.parse(readFileSync(f, 'utf8')); if (runCancelled()) return { ...p, text: 'Stopping', done: 0, total: 0, since }; return p.at >= since ? { ...p, since } : { text: 'Starting', done: 0, total: 0, pct: 0, since }; } catch { return { text: 'Starting', done: 0, total: 0, pct: 0 }; }
}


// Google Sheets opens in the browser where you are signed in, with the list on the clipboard ready to paste.
async function openSheet() {
  await run('pbcopy', [], { input: writeSheet(), env: { LC_ALL: 'en_US.UTF-8' } });
  await run('open', [config.sheetUrl || 'https://sheets.new']);
}

const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];
// Codex and OpenCode know which versions and efforts your account has. Claude and Gemini have no such list, so theirs is in config.json.
async function modelsFor(name) {
  if (name === 'opencode') return (await openCodeModels()).map(({ local, ...m }) => ({ ...m, local: !!local }));
  try { if (name === 'codex') { const l = JSON.parse(readFileSync(join(homedir(), '.codex/models_cache.json'), 'utf8')).models.filter(m => m.visibility === 'list').map(m => ({ id: m.slug, efforts: (m.supported_reasoning_levels || []).map(x => x.effort) })); if (l.length) return l; } } catch { /* use config.json */ }
  return (config.models?.[name] || []).map(id => ({ id, efforts: name === 'gemini' ? LEVELS.slice(0, 3) : /haiku-4|sonnet-4-5/.test(id) ? [] : /-4-6$/.test(id) ? LEVELS.filter(x => x !== 'xhigh') : LEVELS }));
}
const allModels = async () => ({ engines: await Promise.all(Object.keys(engines).map(async name => { const has = await installed(name); return { name, installed: has, models: has || name !== 'opencode' ? await modelsFor(name) : [] }; })) });
const PROFILES = ['engineering', 'support'], SEND = ['ask', 'auto', 'practice'];
/** Your pasted links that are not done yet: still in the file, not scored, or scored and not written. */
const myLinks = () => (readIf(join(INBOX, 'links.txt')).match(/https?:\/\/\S+/g) || []).length
  + [...db.prepare(`SELECT * FROM jobs WHERE status='new'`).all(), ...waiting()].filter(j => isMyLink(j) && (!j.title || config.profiles.includes(j.profile))).length;
/** Everything the home page and the Settings page show. */
function settings() {
  const count = (rows, p) => rows.filter(j => j.profile === p).length, fresh = db.prepare(`SELECT profile FROM jobs WHERE status='new'`).all();
  return { limit: config.maxJobs, profiles: config.profiles, minScore: config.minScore, usRemote: config.usRemote !== false, sheetUrl: config.sheetUrl || '', send: process.env.AUTOPILOT_PRACTICE ? 'practice' : config.send, ...aiChoice(), easyBackup: aiChoice().advanced ? null : aiFor('writing').backup, stepNames: STEP_NAMES,
    ownCutoffs: config.minScoreBySource, recent: recent().length, links: myLinks(), last: existsSync(join(DATA, 'running')) ? '' : readIf(LAST), waiting: Object.fromEntries(PROFILES.map(p => [p, { fresh: count(fresh, p) }])),
    scored: db.prepare(`SELECT profile, score, source, location FROM jobs WHERE status='ranked' AND score IS NOT NULL`).all().map(j => ({ profile: j.profile, score: j.score, own: config.minScoreBySource[j.source] ?? null, us: usOnly(j.location) })) };
}
/** Pasted links, separated by commas, semicolons, spaces or new lines. A comma inside a link stays part of it. */
export function splitLinks(text) {
  const links = new Set(), bad = [];
  for (const t of String(text ?? '').split(/\s+|[,;]+(?=\s|https?:\/\/|$)/i).filter(Boolean)) {
    if (/^https?:\/\//i.test(t) && URL.canParse(t)) links.add(new URL(t).href); else bad.push(t);
  }
  return { links: [...links], bad };
}
const KNOWN = { ready: 'ready to review', manual: 'written, waiting for you to apply', needs_you: 'waiting for your answer', needs_jd: 'waiting for its job description', approved: 'being sent', submitting: 'being sent', your_turn: 'open in a browser window', preparing: 'being written', unconfirmed: 'sent, but not confirmed', failed: 'stopped by a problem', dismissed: 'saved for later', skipped: 'skipped by you' };
/** Pasted links that are new go to the next run. For a job it already knows, it only says what happened to it. */
export function addLinks(links, file = join(INBOX, 'links.txt')) {
  const waiting = new Set((readIf(file).match(/https?:\/\/\S+/g) || []).flatMap(l => URL.canParse(l) ? [canonicalUrl(l)] : [])), fresh = [], known = [];
  for (const link of links) {
    const j = jobByLink(link), url = canonicalUrl(link), name = j ? [j.title, j.company].filter(Boolean).join(' at ') || j.url : link;
    if (j?.status === 'new') { update(j.id, { source: 'inbox', source_id: 'link' }); known.push({ id: j.id, text: `Already found: ${name}. It is not scored yet, so it goes first in the next run.` }); }
    else if (j) known.push({ id: j.id, text: `Already checked: ${name}. ${j.status === 'submitted' ? `You applied${j.applied_at ? ` on ${localDay(j.applied_at)}` : ''}` : j.status === 'ranked' ? `Scored ${j.score}${j.score < (config.minScoreBySource[j.source] ?? config.minScore) ? ', below your lowest score. You can still choose it under Scored jobs' : ', waiting to be written'}` : `It is ${KNOWN[j.status] || j.status}`}. Nothing was done again.` });
    else if (waiting.has(url)) known.push({ id: null, text: `Already saved for the next run: ${link}` });
    else { waiting.add(url); fresh.push(url); }
  }
  if (fresh.length) { mkdirSync(dirname(file), { recursive: true }); appendFileSync(file, fresh.map(l => `${l}\n`).join('')); }
  for (const k of known) notice(k.text, k.id);
  return { added: fresh.length, known };
}
/** Checks what the Settings page sent. It may send only the part that changed. */
export function checkSettings(b) {
  const out = {}, has = k => b[k] !== undefined;
  const ai = x => {
    if (!Object.hasOwn(engines, x?.engine ?? '')) throw new Error('Choose an AI');
    if (typeof x.model !== 'string' || !/^(?!-)[\w.\/:@~+-]{0,120}$/.test(x.model) || typeof x.effort !== 'string' || !/^[a-z]{0,12}$/.test(x.effort)) throw new Error('That model or effort is not valid');
    return { engine: x.engine, model: x.model, effort: x.effort };
  };
  if (has('steps')) { out.steps = {}; for (const [t, x] of Object.entries(b.steps)) { if (!TASKS.includes(t)) throw new Error('Unknown step'); out.steps[t] = { ...ai(x), backup: x.backup ? ai(x.backup) : null }; } out.steps = { ...allSteps(), ...out.steps }; }
  if (has('simple')) out.simple = ai(b.simple);
  if (has('advanced')) out.advanced = b.advanced === true;
  if (has('profiles')) { out.profiles = PROFILES.filter(p => b.profiles?.includes(p)); if (!out.profiles.length) throw new Error('Choose at least one kind of job'); }
  if (has('limit')) { if (!Number.isInteger(b.limit) || b.limit < 1 || b.limit > 200) throw new Error('Choose between 1 and 200 applications'); out.limit = b.limit; }
  if (has('minScore')) { if (!Number.isInteger(b.minScore) || b.minScore < 0 || b.minScore > 100) throw new Error('The lowest score is a number from 0 to 100'); out.minScore = b.minScore; }
  if (has('send')) { if (!SEND.includes(b.send)) throw new Error('Choose how to send'); out.send = b.send; }
  if (has('usRemote')) out.usRemote = b.usRemote === true;
  if (has('sheetUrl')) { const id = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/.exec(String(b.sheetUrl).trim())?.[1]; if (b.sheetUrl && !id) throw new Error('Paste the link of a Google Sheet, or leave it empty'); out.sheetUrl = id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : ''; }
  return out;
}

/** A question as a person reads it. Forms saved before kept hidden messages and the choices of a list in it. */
const tidy = f => { const l = f.label.replace(/\s*No location found\. Try entering a different location\s*(Loading)?/i, '').replace(/(\S)(Select all that apply)/, '$1 $2'); return (f.options?.length ? l.replace(/(\S)\s*Select\s?\.\.\.[^]*$/, '$1') : l).replace(/\s*[*✱]+\s*$/, '').trim() || f.label; };
const AGREES = /arbitrat|\bagree|certif|acknowledg|consent/i;
/** Ready with nothing left for a person: a form it can fill, every required answer there, no warning. */
function isComplete(j, form, prep) {
  return j.status === 'ready' && !!form?.fields && !asksCaptcha(form.url) && !prep?.trap && (!j.message || j.message.startsWith('Practice run: everything filled')) && existsSync(jobFiles(j)['resume.pdf'])
    && form.fields.every(f => !f.required || f.type === 'file' || prep.answers?.[f.key]?.value?.trim());
}

function publicJob(j) {
  const prep = j.prep ? JSON.parse(j.prep) : null, form = j.form ? JSON.parse(j.form) : null;
  const { answers, gap_block, gap_questions, gap_found, trap, pivot, note, cover_text, email_to, email_subject, email_body, contact, handoff, pages } = prep || {};
  return { id: j.id, day: localDay(`${(j.listed_at || j.found_at).replace(' ', 'T')}Z`), url: j.url, title: j.title, company: j.company, location: j.location, posted: j.posted, source: j.source, score: j.score, tier: j.tier, reason: j.reason,
    status: j.status, canRestore: !!j.saved_from, message: j.message, emailStatus: j.email_status, outcome: j.outcome, appliedOn: j.applied_at, foundOn: localDay(`${j.found_at.replace(' ', 'T')}Z`), gap_block, gap_questions, gap_found, trap, pivot, note, cover_text, email_to, email_subject, email_body, contact, handoff, pages, looking: looking.has(j.id),
    formUrl: form?.url, refused: !!form?.refused, canSubmit: !!form?.fields, captcha: !!form?.fields && asksCaptcha(form.url), youSubmit: !!form?.fields && youSubmit(form.url), complete: isComplete(j, form, prep), agreements: agreements(form, answers).map(f => `${tidy(f)} → ${answers[f.key].value}`), files: Object.keys(FILES).filter(f => existsSync(jobFiles(j)[f])),
    questions: (form?.fields || []).filter(f => f.type !== 'file').map(f => ({ key: f.key, label: tidy(f), help: f.help, type: f.type, required: f.required, options: f.options, value: answers?.[f.key]?.value || '', why: answers?.[f.key]?.why || '', last: answers?.[f.key]?.last })) };
}

function markApplied(j, how) {
  update(j.id, { status: 'submitted', message: how, applied_at: new Date().toISOString() });
  // The 30 days count from when you sent them.
  for (const f of Object.keys(FILES)) { const file = jobFiles(j)[f]; if (existsSync(file)) utimesSync(file, new Date(), new Date()); }
  writeSheet();
  if (j.source !== 'ai-job-crawler' || !j.source_id || process.env.AUTOPILOT_DATA) return;
  // Same row your crawler's web app writes when you mark a job applied. The first applied date is kept.
  const d = new DatabaseSync(join(path('crawler'), 'data/jobs.db'));
  try {
    const now = new Date(), day = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    d.exec('PRAGMA busy_timeout=5000');
    d.prepare(`INSERT INTO state(id,status,updated_at,applied_at) VALUES(?,'applied',?,?)
      ON CONFLICT(id) DO UPDATE SET status='applied', updated_at=excluded.updated_at, applied_at=COALESCE(state.applied_at, excluded.applied_at)`).run(j.source_id, now.toISOString(), day);
  } catch (e) { log('could not mark it applied in the crawler:', e.message); } finally { d.close(); }
}

const agreements = (form, answers) => (form?.fields || []).filter(f => AGREES.test(f.label) && answers?.[f.key]?.value);
// Automatic sending, chosen on the Settings page. It starts with a run and ends with it. It never accepts an agreement and never sends twice to one company in a week.
const weekAgo = () => Date.now() - 7 * 864e5;
let auto = null;
export function autoSend() {
  if (!auto || process.env.AUTOPILOT_PRACTICE) return;
  if (auto.bad >= 2) { auto = null; notice('Automatic sending stopped: two applications in a row were not confirmed.'); return log('Automatic sending stopped: two applications in a row were not confirmed.'); }
  const all = db.prepare(`SELECT * FROM jobs WHERE status IN ('ready','approved','submitting','your_turn','unconfirmed','submitted')`).all();
  // Windows waiting for you do not hold up the rest, until there are six.
  if (all.some(j => ['approved', 'submitting'].includes(j.status)) || all.filter(j => j.status === 'your_turn').length >= 6) return;
  const name = j => norm(j.company);
  const recent = new Set(all.filter(j => ['your_turn', 'unconfirmed'].includes(j.status) || (j.status === 'submitted' && Date.parse(j.applied_at) > weekAgo())).map(name));
  for (const j of all.filter(j => j.status === 'ready' && j.score >= config.minScore && allowed(j) && !auto.skip.has(j.id) && !recent.has(name(j))).sort((a, b) => b.score - a.score)) {
    const form = JSON.parse(j.form || 'null'), prep = JSON.parse(j.prep || 'null');
    if (!isComplete(j, form, prep) || agreements(form, prep.answers).length) continue;
    auto.skip.add(j.id);
    try { return actions.approve(j, { answers: Object.fromEntries(Object.entries(prep.answers).map(([k, a]) => [k, a.value || ''])) }, auto); }
    catch (e) { log(`  not sent automatically: ${j.company}: ${e.message}`); }
  }
}

/** When the site refuses the email address, sends once more with each of your backup addresses. Never when it is unsure or already has your application. */
export async function withBackupEmails(fields, prep, send) {
  const values = () => Object.fromEntries(Object.entries(prep.answers).map(([k, a]) => [k, a.value || '']));
  for (let r = await send(values()), left = config.emails.length - 1; ; left--) {
    if (r.status !== 'email_used' || left < 1) return r;
    const next = swapEmail(fields, prep.answers, config.emails);
    if (!next || !config.emails.includes(next)) return r;
    log(`  the site refused that email address, trying ${next}`);
    r = await send(values());
  }
}

let line = Promise.resolve(); // one form is filled at a time
const tellAbout = (j, text) => { if (j) notice(`${j.company || j.title}: ${text}`, j.id); };
const background = (id, fn) => fn().catch(e => { log(e.message); tellAbout(getJob(id), e.message); update(id, { status: 'failed', message: e.message.slice(0, 300) }); });

/** Waits its turn. Once a window is waiting for you, the next one may start, so several can be open side by side. */
export const queue = (id, work) => { line = line.then(() => new Promise(next => background(id, () => work((status, message) => { update(id, { status, message }); if (status === 'your_turn') { tellAbout(getJob(id), message); next(); } })).finally(next))); };

let writingStop = new AbortController();
/** Writes one job outside a run. `j` is the job as it was before, and cancelling makes it that again. */
function write(j, work = () => prepare(j.id), { signal } = writingStop) {
  const undo = () => { if (getJob(j.id).status === 'preparing') update(j.id, { status: j.status, message: j.message, form: j.form, url: j.url }); };
  return background(j.id, () => cancellable.run(signal, async () => {
    const cancelled = new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
    try { signal.throwIfAborted(); await Promise.race([work(), cancelled]); }
    catch (e) { if (!signal.aborted) throw e; undo(); }
  }));
}
/** Stops the run and everything being written. Applications already being sent go on, because half a form helps nobody. */
function cancel() {
  const running = existsSync(join(DATA, 'running')), busy = db.prepare(`SELECT count(*) n FROM jobs WHERE status='preparing'`).get().n;
  if (!running && !busy) throw new Error('Nothing is running any more');
  if (running) { auto = null; writeFileSync(CANCEL, ''); writeFileSync(LAST, 'cancelled by you. Everything finished before that is kept.'); }
  writingStop.abort(new Error('Cancelled')); writingStop = new AbortController();
  log('Cancelled by you'); notice('You cancelled the work going on. What was finished is kept, and jobs that were half written are back where they were.');
}

const isScored = j => j.score !== null && ['ranked', 'new'].includes(j.status);
/** Every job with a score that was not written, best first. "quick" ones only had the first look. */
export function scoredJobs() {
  const applied = db.prepare(`SELECT title, company, applied_at FROM jobs WHERE status='submitted' ORDER BY applied_at DESC`).all().filter(a => norm(a.company) && Date.parse(a.applied_at) > weekAgo());
  // The same job first, or else another one at that company.
  // A link you pasted has no company until it is written, so there the name is looked for in the link and the start of the page.
  const at = (j, a) => norm(j.company) ? norm(a.company) === norm(j.company) : norm(a.company).length > 3 && (norm(j.url).includes(norm(a.company)) || sameTitle(`${j.title} ${j.start}`, a.company));
  // Its title can still be that of the page, such as "Engineer - Company".
  const titles = j => [j.title, ...norm(j.company) ? [] : j.title.split(/\s+[-|–—@]\s+|\s+at\s+/i)].map(norm).filter(Boolean);
  const before = j => { const there = applied.filter(a => at(j, a)), same = there.find(a => titles(j).includes(norm(a.title))), a = same ?? there[0]; return a ? { day: localDay(a.applied_at), same: !!same } : null; };
  return db.prepare(`SELECT id, url, title, company, location, posted, source, source_id, score, tier, reason, status, substr(description, 1, 300) start, coalesce(scored_at, found_at) at FROM jobs WHERE status IN ('ranked','new') AND score IS NOT NULL ORDER BY score DESC, id DESC`).all()
    .map(({ at, status, source_id, start, ...j }) => ({ ...j, applied: before({ ...j, start }), mine: isMyLink({ ...j, source_id }), day: localDay(`${at.replace(' ', 'T')}Z`), quick: status === 'new', lowest: cutoff(j.source) }));
}
/** Your pasted links without a score yet: still in the file, or read and waiting for the next run. */
export const unscoredLinks = (file = join(INBOX, 'links.txt')) => [
  ...(readIf(file).match(/https?:\/\/\S+/g) || []).map(url => ({ url, title: '', company: '' })),
  ...db.prepare(`SELECT * FROM jobs WHERE status='new' AND score IS NULL`).all().filter(j => isMyLink(j) && (!j.title || config.profiles.includes(j.profile))).map(({ url, title, company }) => ({ url, title, company })),
];
let writing = Promise.resolve();
/** Writes the jobs you chose under Scored jobs, whatever their score. */
export function writeChosen(ids) {
  const running = existsSync(join(DATA, 'running')), chosen = [], failed = []; let stopped = false;
  for (const id of new Set(Array.isArray(ids) ? ids : [])) {
    const j = Number.isInteger(id) ? getJob(id) : null;
    if (!j || !isScored(j)) failed.push(`${j?.company || id}: not in this list any more`);
    else if (running && j.status === 'new') failed.push(`${j.company || j.title}: the run going on now may still score it, so try again after it`);
    else { update(id, { status: 'preparing', message: 'Waiting to be written' }); chosen.push(j); }
  }
  // After the ones you chose before, so there are never more at once than a run would write.
  const stop = writingStop;
  writing = writing.then(() => pool(chosen, config.parallel, before => write(before, async () => {
    const { id } = before, back = () => update(id, { status: before.status, message: '' });
    if (stopped) return back();
    try {
      const j = getJob(id);
      if (j.description.length < 800) {
        if (!await readInFull(j)) return;
        if (j.description.length < 400) return update(id, { status: 'needs_jd', message: 'The page has almost no text, so nothing could be written from it. Paste the job description here.' });
      }
      await prepare(id);
    } catch (e) {
      if (!(e instanceof LimitError)) throw e;
      if (!stopped) notice(`Usage limit reached: ${e.message.slice(0, 200)}. The chosen jobs that were not written are back under Scored jobs.`);
      stopped = true; back();
    }
  }, stop)));
  return { writing: chosen.length, failed };
}

const looking = new Set();
/** Takes a job off the board, and remembers where it was for "Move back". */
function putAside(j, status, message) {
  if ([status, 'preparing', 'approved', 'submitting', 'submitted'].includes(j.status)) throw new Error('Cannot move this one now');
  notInRun(j);
  // Its window may be closed by the time it comes back, and it may have been sent there.
  const from = ['dismissed', 'skipped'].includes(j.status) ? j.saved_from : JSON.stringify({ status: j.status === 'your_turn' ? 'unconfirmed' : j.status, message: j.message });
  update(j.id, { status, message, saved_from: from, listed_at: listedAt(j) });
}
// The run going on now may still score it, and would put it back in the list.
const notInRun = j => { if (j.status === 'new' && existsSync(join(DATA, 'running'))) throw new Error('A run is going on and may still score this one. Try again after it.'); };
// A job from Scored jobs comes on the board today, not on the day it was found.
const listedAt = j => j.listed_at || (isScored(j) ? new Date().toISOString().slice(0, 19) : null);

const actions = {
  approve(j, { answers }, batch) {
    if (j.status !== 'ready') throw new Error('This job is not ready');
    const form = JSON.parse(j.form), prep = JSON.parse(j.prep);
    if (!form.fields) throw new Error('This one has to be submitted by you');
    const clean = {};
    for (const f of form.fields) if (typeof answers?.[f.key] === 'string') clean[f.key] = answers[f.key];
    const blank = form.fields.filter(f => f.required && !f.page && f.type !== 'file' && !clean[f.key]?.trim());
    if (blank.length) throw new Error(`Still needs an answer: ${blank.map(tidy).join('; ')}`);
    if (!process.env.AUTOPILOT_PRACTICE) takeSlot(form.url);
    rememberAnswers(form.fields, prep.answers, clean, j);
    for (const k in clean) prep.answers[k] = { value: clean[k], why: '' };
    update(j.id, { status: 'approved', message: 'Waiting for its turn', prep: JSON.stringify(prep) });
    const mine = jobFiles(j), cover = mine['cover_letter.pdf'];
    const files = { resume: mine['resume.pdf'], ...(existsSync(cover) ? { cover } : {}) };
    queue(j.id, async tell => {
      let doubt = false;
      const onState = (status, message) => { if (batch && status === 'your_turn' && !doubt && message.startsWith('I pressed submit')) { doubt = true; batch.bad++; } tell(status, message); };
      if (batch?.bad >= 2) return update(j.id, { status: 'ready', message: 'Not sent: the two before it were not confirmed, so I stopped.' });
      update(j.id, { status: 'submitting', message: 'Filling in the form' });
      let turn = 0;
      const r = await withBackupEmails(form.fields, prep, async answers => {
        if (turn++) { if (!process.env.AUTOPILOT_PRACTICE) takeSlot(form.url); update(j.id, { status: 'submitting', prep: JSON.stringify(prep), message: 'The site refused that email address. Sending again with your backup email' }); }
        return apply({ url: form.url, saved: form.fields, answers, files, submit: !process.env.AUTOPILOT_PRACTICE, byHand: youSubmit(form.url), picture: join(mine.dir, 'not-confirmed.png'), answerPage: fields => answerPage(j.id, fields), onState });
      });
      if (batch) { if (r.status === 'submitted') batch.bad = 0; else if (r.status === 'unconfirmed' && !doubt) batch.bad++; }
      if (r.status === 'submitted') markApplied(j, r.message);
      else if (r.status === 'email_used') {
        const next = swapEmail(form.fields, prep.answers, config.emails);
        update(j.id, { status: 'ready', prep: JSON.stringify(prep), message: `The site did not accept this application: "${r.message}". ${next ? `Your email is now ${next}. Approve it again to use that one.` : ''} If you applied before, press "I already applied".` });
      } else update(j.id, { status: r.status === 'practice' ? 'ready' : r.status, message: r.message });
      log(`${j.company} - ${j.title}: ${r.message}`);
      tellAbout(j, r.message);
    });
  },
  async recruiter(j) {
    if (looking.has(j.id)) throw new Error('Already looking');
    looking.add(j.id);
    try { await writeToRecruiter(j.id); } finally { looking.delete(j.id); }
  },
  async email(j, { subject, body }) {
    const prep = JSON.parse(j.prep || '{}');
    if (!prep.email_to || j.email_status === 'sent' || j.email_status === 'sending') throw new Error('No email to send for this job');
    if (!subject?.trim() || !body?.trim()) throw new Error('Subject and message cannot be empty');
    if (process.env.AUTOPILOT_PRACTICE) throw new Error('Practice run: emails are not sent');
    update(j.id, { email_status: 'sending' });
    try {
      const secret = readFileSync(join(DATA, 'webhook-secret'), 'utf8').trim();
      const r = await fetch(`http://127.0.0.1:5678/webhook/email-${secret}`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ to: prep.email_to, subject, body, file: jobFiles(j)['resume.pdf'] }), signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(r.status === 404 ? 'Email is not set up in n8n yet (see README)' : `n8n could not send it (${r.status})`);
      update(j.id, { email_status: 'sent' });
      writeSheet();
    } catch (e) { update(j.id, { email_status: e.name === 'TimeoutError' ? 'unknown' : '' }); throw e; }
  },
  answer(j, { text, trapOk, remember }) {
    const prep = JSON.parse(j.prep || '{}');
    if (j.status !== 'needs_you' && !(j.status === 'ready' && prep.gap_questions?.length)) throw new Error('Nothing to answer');
    if (prep.trap && !prep.gap_questions.length && !trapOk) throw new Error('Choose continue or save it for later');
    const said = `${prep.gap_questions.map(q => `Q: ${q}`).join('\n')}\nUser: ${String(text || 'skip').slice(0, 9000)}`;
    if (remember && prep.gap_questions.length) appendFileSync(join(DATA, 'gap-answers.md'), `\n${said}\n`);
    update(j.id, { gap_answers: `${j.gap_answers}\n${trapOk ? '[TRAP OK]' : ''}\n${prep.gap_questions.length ? said : ''}`, status: 'preparing', message: 'Writing the documents' });
    write(j);
  },
  jd(j, { text }) {
    if (j.status !== 'needs_jd' || !(text?.trim().length > 200)) throw new Error('Paste the full job description');
    update(j.id, { description: text.slice(0, 30_000), status: 'preparing', message: 'Writing the documents' });
    write(j);
  },
  /** Opens the form filled in again and leaves submit to you, for one that may not have gone through. */
  reopen(j, { answers }) {
    const form = JSON.parse(j.form || 'null'), prep = JSON.parse(j.prep || '{}'), mine = jobFiles(j), cover = mine['cover_letter.pdf'];
    if (j.status !== 'unconfirmed' || !form?.fields) throw new Error('Cannot open this one again');
    if (process.env.AUTOPILOT_PRACTICE) throw new Error('Practice run: not opened, because you could send it by accident');
    const values = Object.fromEntries(form.fields.map(f => [f.key, typeof answers?.[f.key] === 'string' ? answers[f.key] : prep.answers?.[f.key]?.value || '']));
    const files = { resume: mine['resume.pdf'], ...(existsSync(cover) ? { cover } : {}) };
    update(j.id, { status: 'approved', message: 'Opening the form' });
    queue(j.id, async onState => {
      update(j.id, { status: 'submitting', message: 'Filling in the form. I will not press submit' });
      const r = await apply({ url: form.url, saved: form.fields, answers: values, files, submit: true, byHand: true, answerPage: fields => answerPage(j.id, fields), onState });
      if (r.status === 'submitted') markApplied(j, r.message); else update(j.id, { status: 'unconfirmed', message: r.message });
      log(`${j.company} - ${j.title}: ${r.message}`);
      tellAbout(j, r.message);
    });
  },
  applied(j) {
    if (['preparing', 'approved', 'submitting', 'submitted'].includes(j.status)) throw new Error('Cannot mark this one now');
    notInRun(j); update(j.id, { listed_at: listedAt(j), saved_from: null }); markApplied(j, 'Marked applied by you');
  },
  outcome(j, { value }) {
    if (!j.applied_at || !OUTCOMES.includes(value)) throw new Error('Cannot set that');
    update(j.id, { outcome: value }); writeSheet();
  },
  later(j) { putAside(j, 'dismissed', 'You saved this one for later.'); },
  skip(j) { putAside(j, 'skipped', 'You skipped this one.'); },
  restore(j) {
    if (!['dismissed', 'skipped'].includes(j.status) || !j.saved_from) throw new Error('Cannot move this one back');
    update(j.id, { ...JSON.parse(j.saved_from), saved_from: null });
  },
  /** You found the real application page of a job I could not fill. */
  link(j, { url }) {
    const to = new URL(String(url || '').trim());
    if (to.protocol !== 'https:') throw new Error('Paste a link that starts with https://');
    for (const k of [...to.searchParams.keys()]) if (/^utm_|^(gclid|fbclid|msclkid)$/i.test(k)) to.searchParams.delete(k); // the rest may be a step of the form
    if (isManualSite(to.href)) throw new Error('LinkedIn and Indeed do not let me fill their forms. Paste the link to the employer\'s own page.');
    if (!['ready', 'manual', 'failed'].includes(j.status)) throw new Error('Cannot change this one now');
    const other = db.prepare('SELECT * FROM jobs WHERE url=? AND id<>?').get(to.href, j.id);
    if (other) throw Object.assign(new Error(`That link belongs to another job in your list: ${[other.title, other.company].filter(Boolean).join(' at ') || other.url} (${KNOWN[other.status] || (other.status === 'submitted' ? 'applied' : 'under Scored jobs')})`), { jobId: other.id });
    keepLink(j.url, j.id);
    keepLink(to.href, j.id); // so pasting it again finds this job, also when it had more in its address
    update(j.id, { url: to.href, form: null, status: 'preparing', message: 'Reading the form' });
    write(j);
  },
  retry(j) {
    if (!['failed', 'ready', 'dismissed', 'skipped'].includes(j.status)) throw new Error('Cannot redo this one now');
    update(j.id, { status: 'preparing', message: 'Trying again', form: null });
    write(j);
  },
  /** Everything about the job goes, so a search can find it again as new. Its documents go to the Trash. */
  async delete(j) {
    if (['preparing', 'approved', 'submitting', 'your_turn'].includes(j.status) || j.email_status === 'sending' || looking.has(j.id)) throw new Error('This job is being worked on right now. Delete it when that is done.');
    if (existsSync(join(DATA, 'running'))) throw new Error('A run is going on and may be using this job. Delete it after the run.');
    const { dir } = jobFiles(j);
    if (existsSync(dir)) await run('trash', [dir]);
    for (const sql of ['DELETE FROM links WHERE job_id=?', 'DELETE FROM notices WHERE job_id=?', 'DELETE FROM jobs WHERE id=?']) db.prepare(sql).run(j.id);
    if (j.applied_at) writeSheet();
  },
  async show(j, { file }) { await run('open', [Object.hasOwn(FILES, file || '') ? jobFiles(j)[file] : jobFiles(j).dir]); }, // the page never loads a PDF: some browsers download it
};

let starting = false;
// Every part that sends checks this switch.
const practice = () => { if (config.send === 'practice') process.env.AUTOPILOT_PRACTICE = '1'; else delete process.env.AUTOPILOT_PRACTICE; };
export function serve(onFinish, onStart) {
  if (!process.env.AUTOPILOT_PRACTICE) practice(); // jobpilot --practice wins until you change it on the Settings page
  const server = createServer(async (req, res) => {
    const send = (code, body, type = 'application/json', more = {}) => { res.writeHead(code, { ...more, 'content-type': type, 'cache-control': 'no-store', 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
    try {
      // Only this page, on this Mac, may talk to the server.
      if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`, NAME].includes(req.headers.host)) return send(403, { error: 'forbidden' });
      const url = new URL(req.url, `http://${req.headers.host}`);
      // The page is built from ui/. The page from before stays at /old, and opens by itself when nothing is built yet.
      const built = join(ROOT, 'ui/dist/index.html');
      if (req.method === 'GET' && ['/', '/old'].includes(url.pathname)) return send(200, readFileSync(url.pathname === '/' && existsSync(built) ? built : join(ROOT, 'review.html'), 'utf8').replace('__TOKEN__', token), 'text/html; charset=utf-8');
      const part = /^\/assets\/([\w-]+\.(js|css))$/.exec(url.pathname), asset = part && join(dirname(built), 'assets', part[1]);
      if (req.method === 'GET' && asset && existsSync(asset)) return send(200, readFileSync(asset), part[2] === 'js' ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8');
      const file = /^\/files\/(\d+)\/([\w.]+)$/.exec(url.pathname);
const doc = file && FILES[file[2]] && getJob(Number(file[1]));
      if (req.method === 'GET' && doc && existsSync(jobFiles(doc)[file[2]])) { const f = jobFiles(doc)[file[2]]; return send(200, readFileSync(f), FILES[file[2]], { 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(basename(f))}` }); }
      const ext = /^\/api\/extension\/(look|fill|result)$/.exec(url.pathname)?.[1];
      if (ext && !isExtension(req.headers['x-extension'])) return send(403, { error: 'That code is not right. Copy it again from Settings.' });
      if (!ext && req.headers['x-token'] !== token) return send(403, { error: 'Reload this page' });
      if (req.method === 'GET' && url.pathname === '/api/jobs') return send(200, {
        practice: !!process.env.AUTOPILOT_PRACTICE, auto: !!auto, running: existsSync(join(DATA, 'running')), cancelling: existsSync(join(DATA, 'running')) && runCancelled(), progress: progressNow(), notices: notices(), keepFilesDays: config.keepFilesDays,
        jobs: db.prepare(`SELECT * FROM jobs WHERE status NOT IN ('new','ranked') ORDER BY score DESC`).all().map(publicJob) });
      if (req.method === 'GET' && url.pathname === '/api/apify') return send(200, { on: config.useApify !== false, tokens: await apifyBalance() });
      if (req.method === 'GET' && url.pathname === '/api/settings') return send(200, settings());
      if (req.method === 'GET' && url.pathname === '/api/scored') return send(200, { jobs: scoredJobs(), waiting: unscoredLinks() });
      const posting = /^\/api\/scored\/(\d+)$/.exec(url.pathname);
      if (req.method === 'GET' && posting) return send(200, { description: getJob(Number(posting[1]))?.description || '' });
      if (req.method === 'GET' && url.pathname === '/api/extension') return send(200, { code: extensionCode(), folder: join(ROOT, 'extension') });
      if (req.method === 'GET' && url.pathname === '/api/models') return send(200, await allModels());
      if (req.method === 'GET' && url.pathname === '/api/usage') return send(200, usage([1, 7, 30].find(n => n === Number(url.searchParams.get('days'))) || 1));
      if (req.method !== 'POST') return send(404, { error: 'not found' });
      let raw = '';
      for await (const c of req) { raw += c; if (raw.length > 500_000) return send(413, { error: 'Too long' }); }
      const body = JSON.parse(raw || '{}');
      if (ext) return send(200, extension[ext](body));
      if (url.pathname === '/api/link') {
        const { links, bad } = splitLinks(body.urls);
        if (!links.length) throw new Error('Paste at least one full link, starting with https://');
        return send(200, { ...addLinks(links), bad });
      }
      if (url.pathname === '/api/cancel') { cancel(); return send(200, { ok: true }); }
      if (url.pathname === '/api/write') return send(200, writeChosen(body.ids));
      if (url.pathname === '/api/send-all') {
        const batch = { bad: 0 }, failed = []; let sending = 0;
        for (const id of Array.isArray(body.ids) ? body.ids : []) {
          const j = Number.isInteger(id) && getJob(id), prep = j?.prep && JSON.parse(j.prep);
          try {
            if (!prep || !isComplete(j, JSON.parse(j.form || 'null'), prep)) throw new Error('not complete any more');
            actions.approve(j, { answers: Object.fromEntries(Object.entries(prep.answers).map(([k, a]) => [k, a.value || ''])) }, batch); sending++;
          } catch (e) { failed.push(`${j?.company || id}: ${e.message}`); }
        }
        return send(200, { sending, failed });
      }
      if (url.pathname === '/api/start') {
        if (starting || existsSync(join(DATA, 'running'))) return send(409, { error: 'A run is already going' });
        if (!RUNS.includes(body.run)) throw new Error('Choose what to do');
        starting = true; let notes;
        try {
          // The steps n8n starts read these from the file.
          saveChoices({ ...aiChoice(), limit: config.maxJobs, run: body.run, again: body.again === true });
          auto = null;
          notes = await onStart();
          if (config.send === 'auto' && !process.env.AUTOPILOT_PRACTICE) auto = { bad: 0, skip: new Set() };
        } finally { starting = false; }
        return send(200, { ok: true, notes: notes || [] });
      }
      if (url.pathname === '/api/settings') {
        saveChoices(checkSettings(body));
        if (body.send !== undefined) { practice(); if (config.send !== 'auto') auto = null; }
        return send(200, settings());
      }
      if (url.pathname === '/api/use-apify') { saveChoices({ apify: body.on === true }); return send(200, { on: body.on === true }); }
      if (url.pathname === '/api/apify-token') {
        if (!Number.isInteger(body.token) || !availableApifyTokens().includes(body.token)) throw new Error('Choose an available Apify token');
        saveChoices({ apifyToken: body.token });
        return send(200, { token: body.token });
      }
      if (url.pathname === '/api/notices') {
        if (body.clear) db.exec('DELETE FROM notices'); else if (body.text) notice(body.text, Number.isInteger(body.jobId) ? body.jobId : null); else db.exec('UPDATE notices SET seen=1');
        return send(200, { notices: notices() });
      }
      if (url.pathname === '/api/auto-off') { auto = null; return send(200, { ok: true }); }
      if (url.pathname === '/api/sheet') { await openSheet(); return send(200, { again: !!config.sheetUrl }); }
      if (url.pathname === '/api/finish') {
        const busy = db.prepare(`SELECT count(*) n FROM jobs WHERE status IN ('approved','submitting','your_turn')`).get().n;
        if (busy && !body.force) return send(409, { error: `${busy} application(s) still being sent` });
        send(200, { ok: true });
        return onFinish();
      }
      const m = /^\/api\/jobs\/(\d+)\/(\w+)$/.exec(url.pathname);
      const job = m && getJob(Number(m[1]));
      if (!job || !Object.hasOwn(actions, m[2])) return send(404, { error: 'not found' });
      await actions[m[2]](job, body);
      const now = getJob(job.id);
      send(200, now ? publicJob(now) : { ok: true }); // it may just have been deleted
    } catch (e) { send(400, { error: e.message, jobId: e.jobId }); }
  });
  // A crash mid-submit leaves the outcome unknown, so never send those again by themselves.
  db.prepare(`UPDATE jobs SET status='unconfirmed', message='Interrupted while sending. Check your email before trying again.' WHERE status IN ('submitting','your_turn')`).run();
  db.prepare(`UPDATE jobs SET status='unconfirmed' WHERE status='approved' AND message='Opening the form'`).run();
  db.prepare(`UPDATE jobs SET status='ready', message='' WHERE status='approved'`).run();
  db.prepare(`UPDATE jobs SET status='ranked' WHERE status='preparing'`).run();
  // Older jobs that stopped at a skill question are written on the next run, without claiming that skill.
  for (const j of db.prepare(`SELECT id, prep, form FROM jobs WHERE status='needs_you'`).all()) { const p = JSON.parse(j.prep || '{}'); if (!p.trap && !p.resume_latex) update(j.id, { status: 'ranked', message: '', form: j.form?.includes('"fields":[') ? j.form : null }); } // no form found: look for the company's page again
  setInterval(() => { try { autoSend(); } catch (e) { log(e.message); } }, 3000).unref();
  return new Promise((ok, fail) => { server.on('error', fail); server.listen(PORT, '127.0.0.1', () => ok(server)); });
}
