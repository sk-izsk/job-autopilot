import { AsyncLocalStorage } from 'node:async_hooks';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, renameSync, rmSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const ROOT = import.meta.dirname;
export const DATA = process.env.AUTOPILOT_DATA || join(ROOT, 'data');
// A test copy has its own inbox, so it never takes the links you pasted.
export const INBOX = join(process.env.AUTOPILOT_DATA || ROOT, 'inbox');
mkdirSync(DATA, { recursive: true });
export const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
export const path = name => resolve(ROOT, config.paths[name].replace(/^~/, homedir()));
export const BROWSERS = join(ROOT, '.cache/browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH = BROWSERS;
export const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);
/** What the review page shows as its progress bar: this part runs from `from`% to `to`% of the whole run. Never allowed to break a run. */
export function progress(text, done, total, from, to) {
  const f = join(DATA, 'progress.json'), pct = Math.floor(from + (to - from) * (total ? done / total : 0));
  try {
    const at = Date.now(), last = done && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}, began = last.text === text ? last.began : at;
    writeFileSync(`${f}.new`, JSON.stringify({ text, done, total, pct, at, began }));
    renameSync(`${f}.new`, f);
  } catch (e) { log('  could not save progress:', e.message); }
}

// ---------- job list ----------
export const db = new DatabaseSync(join(DATA, 'autopilot.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS jobs(
  id INTEGER PRIMARY KEY, url TEXT UNIQUE, dupe_key TEXT UNIQUE, source TEXT, source_id TEXT, profile TEXT,
  title TEXT, company TEXT, location TEXT, posted TEXT, description TEXT DEFAULT '',
  score INTEGER, tier TEXT, verdict TEXT, reason TEXT,
  status TEXT DEFAULT 'new', message TEXT DEFAULT '', prep TEXT, form TEXT, gap_answers TEXT DEFAULT '',
  email_status TEXT DEFAULT '', found_at TEXT DEFAULT CURRENT_TIMESTAMP, applied_at TEXT, outcome TEXT DEFAULT '')`);
if (!db.prepare('PRAGMA table_info(jobs)').all().some(c => c.name === 'outcome')) db.exec("ALTER TABLE jobs ADD COLUMN outcome TEXT DEFAULT ''");
// The day a job entered your list, which can be later than the day a search found it.
if (!db.prepare('PRAGMA table_info(jobs)').all().some(c => c.name === 'listed_at')) db.exec('ALTER TABLE jobs ADD COLUMN listed_at TEXT');
// The day it got its score. Empty for jobs scored before this was kept.
if (!db.prepare('PRAGMA table_info(jobs)').all().some(c => c.name === 'scored_at')) db.exec('ALTER TABLE jobs ADD COLUMN scored_at TEXT');
if (!db.prepare('PRAGMA table_info(jobs)').all().some(c => c.name === 'saved_from')) db.exec('ALTER TABLE jobs ADD COLUMN saved_from TEXT');

// Everything the page should tell you, kept until you clear it, and the links you pasted that led to a job under another address.
db.exec(`CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT CURRENT_TIMESTAMP, text TEXT, job_id INTEGER, seen INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS links(url TEXT PRIMARY KEY, job_id INTEGER)`);
export function notice(text, jobId = null) {
  db.prepare('INSERT INTO notices(text, job_id) VALUES(?,?)').run(String(text).slice(0, 500), jobId);
  db.exec('DELETE FROM notices WHERE id <= (SELECT max(id) FROM notices) - 200');
}
export const notices = () => db.prepare('SELECT id, at, text, job_id, seen FROM notices ORDER BY id DESC').all();

// What every AI call used. "input" is new text, "cached" is text the AI had already read, "output" includes its thinking.
db.exec(`CREATE TABLE IF NOT EXISTS usage(at TEXT DEFAULT CURRENT_TIMESTAMP, step TEXT, engine TEXT, model TEXT, input INTEGER, cached INTEGER, output INTEGER, cost REAL)`);
/** Token use of the last `days` days, today included: by step and model, and by day. */
export function usage(days = 1) {
  const sums = 'count(*) calls, count(output) known, sum(input) input, sum(cached) cached, sum(output) output, sum(cost) cost', since = `date(at,'localtime') > date('now','localtime',?)`;
  return { steps: db.prepare(`SELECT step, engine, model, ${sums} FROM usage WHERE ${since} GROUP BY step, engine, model ORDER BY sum(coalesce(input,0)+coalesce(cached,0)+coalesce(output,0)) DESC`).all(`-${days} days`),
    days: db.prepare(`SELECT date(at,'localtime') day, ${sums} FROM usage WHERE ${since} GROUP BY 1 ORDER BY 1 DESC`).all(`-${days} days`) };
}

// Which job it is, such as gh_jid, jobSeqNo or career_job_req_id. Everything else, such as utm_source, only says where you clicked.
const JOB_ID = /^(id|jk|pid|poster)$|(^|_)jid$|(job|req|requisition|vacancy|posting|position|opening)[-_]?(id|no|nr|num|number|code|seq_?no)$/i;
/** The address of a job without what tracks you, so it is fetched clean and the same job is found again. */
export function canonicalUrl(raw) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error('not a web link');
  // A link copied out of LinkedIn or Google can go through a page of theirs first.
  const behind = /(^|\.)linkedin\.com\/(safety\/go|redir\/redirect)|(^|\.)google\.[a-z.]+\/url$/.test((u.hostname + u.pathname).replace(/\/$/, '')) && (u.searchParams.get('url') || u.searchParams.get('q'));
  if (behind && /^https?:/i.test(behind) && URL.canParse(behind)) return canonicalUrl(behind);
  // LinkedIn and Indeed keep the open job of a search in the address.
  const open = /(^|\.)linkedin\.com$/.test(u.hostname) && /^\d+$/.exec(u.searchParams.get('currentJobId') || '')?.[0];
  if (open) return `https://www.linkedin.com/jobs/view/${open}`;
  const seen = /(^|\.)indeed\.com$/.test(u.hostname) && /^\w+$/.exec(u.searchParams.get('vjk') || '')?.[0];
  if (seen) return `${u.origin}/viewjob?jk=${seen}`;
  const keep = [...u.searchParams].filter(([k]) => JOB_ID.test(k));
  u.search = new URLSearchParams(keep).toString();
  if (!/^#!?\//.test(u.hash)) u.hash = ''; // on some sites the job itself comes after the #
  if (/lever\.co$|ashbyhq\.com$/.test(u.hostname)) u.pathname = u.pathname.replace(/\/(apply|application)\/?$/, '');
  return u.href.replace(/\/$/, '');
}
export const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

// shortcut: same company + same title counts as one job, split by location if you ever need both openings
export function addJob(j) {
  const url = canonicalUrl(j.url);
  const key = norm(j.company) && norm(j.title) ? `${norm(j.company)}|${norm(j.title)}` : url;
  const r = db.prepare(`INSERT OR IGNORE INTO jobs(url,dupe_key,source,source_id,profile,title,company,location,posted,description,score,tier,verdict,reason,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(url, key, j.source, j.sourceId ?? null, j.profile || profileOf(j.title), j.title || '', j.company || '',
    j.location || '', j.posted || '', j.description || '', j.score ?? null, j.tier ?? null, j.verdict ?? null, j.reason ?? null, j.verdict ? 'ranked' : 'new');
  return r.changes === 1;
}
const linkedInId = url => /linkedin\.com\/jobs\/view\/(?:[^/?]*-)?(\d{6,})$/.exec(url)?.[1];
/** The job a link leads to, if it is already known. LinkedIn has several addresses for one job, and a job can move to the employer's own page. */
export function jobByLink(raw) {
  const url = canonicalUrl(raw), id = linkedInId(url);
  return db.prepare('SELECT * FROM jobs WHERE url=? OR id=(SELECT job_id FROM links WHERE url=?)').get(url, url)
    ?? (id && db.prepare("SELECT * FROM jobs WHERE url LIKE '%linkedin.com/jobs/view/%' || ?").all(id).find(j => linkedInId(j.url) === id));
}
/** Remembers the old address when a job moves to a better one. */
export const keepLink = (url, id) => db.prepare('INSERT OR REPLACE INTO links(url, job_id) VALUES(?,?)').run(canonicalUrl(url), id);
export function update(id, fields) {
  const k = Object.keys(fields);
  db.prepare(`UPDATE jobs SET ${k.map(x => `${x}=?`).join(',')} WHERE id=?`).run(...Object.values(fields), id);
}
export const getJob = id => db.prepare('SELECT * FROM jobs WHERE id=?').get(id);

/** Tech support or engineering, by the title words your crawler already uses for its support list. */
export function profileOf(title = '') {
  if (!config.profiles.includes('support')) return config.profiles[0];
  support ??= JSON.parse(readFileSync(join(path('crawler'), 'crawler/profiles/support.json'), 'utf8')).filters;
  const t = title.toLowerCase(), has = words => words.some(w => t.includes(w));
  return has(support.title_include) && !has(support.title_exclude) ? 'support' : config.profiles[0];
}
let support;

// ---------- cancelling ----------
/** Work started inside `cancellable.run(signal, ...)` ends when that signal does: its programs are closed and no AI is asked any more. */
export const cancellable = new AsyncLocalStorage();
export const isStopped = () => !!cancellable.getStore()?.aborted;
export const CANCEL = join(DATA, 'cancel');
/** You cancelled the run going on now. An older cancel does not count for a newer run. */
export function runCancelled() { try { return statSync(CANCEL).mtimeMs >= statSync(join(DATA, 'running')).mtimeMs; } catch { return false; } }

// ---------- running programs ----------
export function run(cmd, args, { cwd = ROOT, input = '', env = {}, timeout = 600_000, okCodes = [0], giveUp } = {}) {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, timeout, signal: cancellable.getStore(), killSignal: giveUp ? 'SIGKILL' : 'SIGTERM' });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d; if (giveUp?.test(out)) p.kill('SIGKILL'); });
    p.stderr.on('data', d => (err += d));
    p.stdin.on('error', () => {});
    p.on('error', fail);
    p.on('close', (code, signal) => okCodes.includes(code) ? ok(out)
      : fail(Object.assign(new Error(`${cmd} ${signal ? 'timed out' : `failed (${code})`}: ${(err || out).trim().slice(-600)}`), { out, err })));
    p.stdin.end(input);
  });
}

// ---------- AI: Claude, Codex, Gemini or OpenCode, same call for all ----------
export class LimitError extends Error {}
const LIMIT = /usage limit|quota|RESOURCE_EXHAUSTED|rate limit|limit reached|hit your .*limit|out of .*credits|too many requests/i;
// A stray API key would bill per token instead of using the subscription.
export const NO_KEYS = { ANTHROPIC_API_KEY: undefined, ANTHROPIC_AUTH_TOKEN: undefined, OPENAI_API_KEY: undefined, CODEX_API_KEY: undefined, APIFY_TOKEN: undefined, APIFY_TOKEN_2: undefined, APIFY_TOKEN_3: undefined, HUNTER_API_KEY: undefined, TREG_TOKEN: undefined, TREG_ORG: undefined };
// Codex reads web pages for us, so it gets no commands, files, add-ons or browser that a bad page could misuse.
const CODEX_OFF = ['shell_tool', 'unified_exec', 'apps', 'plugins', 'browser_use', 'browser_use_external', 'in_app_browser', 'computer_use', 'hooks', 'multi_agent', 'view_image', 'image_generation'];
// Gemini and OpenCode have no strict JSON mode, so the shape is asked for in words, checked here, and asked once more if it is wrong.
export function wrongShape(schema, v, at = 'reply') {
  const types = [schema.type].flat(), is = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) && types.includes('integer') ? 'integer' : typeof v;
  if (!types.includes(is)) return `${at} should be ${types.join(' or ')}`;
  if (schema.enum && !schema.enum.includes(v)) return `${at} should be one of ${schema.enum.join(', ')}`;
  if (is === 'array') return v.map((x, i) => wrongShape(schema.items, x, `${at}[${i}]`)).find(Boolean);
  if (is === 'object') return schema.required.map(k => wrongShape(schema.properties[k], v[k], `${at}.${k}`)).find(Boolean);
}
async function asJson(name, schema, prompt, call) {
  let note = '';
  for (let i = 0; ; i++) {
    const text = await call(`${prompt}\n\nReply with one JSON object only: no markdown fences, no other text. Include every field. It must match this JSON Schema:\n${JSON.stringify(schema)}${note}`);
    let v, wrong;
    try { v = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); wrong = wrongShape(schema, v); } catch (e) { wrong = `not valid JSON (${e.message.slice(0, 80)})`; }
    if (!wrong) return v;
    if (i) throw new Error(`${name} did not answer in the right format: ${wrong}`);
    note = `\nYour last reply was rejected: ${wrong}.`;
  }
}
const inTemp = async fn => { const dir = mkdtempSync(join(tmpdir(), 'autopilot-')); try { return await fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); } };
const limited = e => LIMIT.test(e.message) && !(e instanceof LimitError) ? new LimitError(e.message) : e;

// What you picked on the Settings page. The steps n8n runs follow it exactly; for the dashboard itself, options typed after `jobpilot` come first.
const CHOICES = join(DATA, 'choices.json'), EFFORT = /:(none|minimal|low|medium|high|xhigh|max|ultra)$/;
const picked = existsSync(CHOICES) ? JSON.parse(readFileSync(CHOICES, 'utf8')) : {}, isStep = !!process.env.AUTOPILOT_STEP;
export const TASKS = Object.keys(config.work);
/** One AI for every step, with the first other AI in `switchBetween` as the backup. */
function oneAI(name) {
  const other = config.whenLimitHit === 'switch' && config.switchBetween.find(x => x !== name);
  return Object.fromEntries(TASKS.map(t => { const of = n => ({ engine: n, ...config.ai[n]?.[config.work[t]] }); return [t, { ...of(name), backup: other ? of(other) : null }]; }));
}
let steps = {};
// Easy mode, the default: one AI for all the work. `advanced` turns on `steps`, where each step has its own.
let simple = null, advanced = false;
const easy = name => ({ engine: name, model: '', effort: '', ...config.ai[name]?.strong });
const spent = new Map(), failed = new Map();
/** full: search, score and write. write: only write the best waiting jobs. older: score jobs found before, then write. links: only the links you pasted, nothing else. */
export const RUNS = ['full', 'write', 'older', 'links'];
/** A link you pasted yourself. Jobs from alert emails share its source, but not this mark. */
export const isMyLink = j => j.source === 'inbox' && j.source_id === 'link';
config.run = 'full'; config.send = 'ask';
export function useChoices(c) {
  if (c.steps) steps = { ...steps, ...c.steps };
  if (c.simple) simple = c.simple;
  if (c.advanced !== undefined) advanced = c.advanced;
  if (c.profiles) config.profiles = c.profiles;
  if (c.limit) config.maxJobs = c.limit;
  if (RUNS.includes(c.run)) config.run = c.run;
  if (c.send) config.send = c.send;
  if (c.again !== undefined) config.searchAgain = c.again;
  if (Number.isInteger(c.minScore)) config.minScore = c.minScore;
  if (c.apify !== undefined) config.useApify = c.apify;
  if (Number.isInteger(c.apifyToken) && c.apifyToken >= 1 && c.apifyToken <= 3) config.apifyToken = c.apifyToken;
  if (c.usRemote !== undefined) config.usRemote = c.usRemote;
  if (c.sheetUrl !== undefined) config.sheetUrl = c.sheetUrl;
  spent.clear(); failed.clear();
}
export function saveChoices(c) {
  const { engine, ai, ...all } = { ...picked, ...c }; // engine and ai: how choices were saved before each step had its own
  writeFileSync(`${CHOICES}.new`, JSON.stringify(all, null, 1)); renameSync(`${CHOICES}.new`, CHOICES);
  Object.assign(picked, all); useChoices(all);
}
{
  const { AUTOPILOT_ENGINE: name, AUTOPILOT_LIMIT: limit, AUTOPILOT_NO_SEARCH: off, AUTOPILOT_LIGHT: light, AUTOPILOT_STRONG: strong } = process.env;
  const level = s => ({ model: s.replace(EFFORT, ''), effort: EFFORT.exec(s)?.[1] || '' }), typed = name || light || strong, one = name || config.engine;
  if (light) config.ai[one] = { ...config.ai[one], light: level(light) };
  if (strong) config.ai[one] = { ...config.ai[one], strong: level(strong) };
  steps = { ...oneAI(config.engine), ...config.steps }; simple = easy(config.engine);
  if (isStep && picked.simple) useChoices(picked);
  else { useChoices({ ...picked, run: undefined, again: false }); if (light) { steps = oneAI(one); advanced = true; } else if (typed) { simple = easy(one); advanced = false; } useChoices({ limit: Number(limit) || undefined, run: off ? 'write' : undefined }); }
}
/** The AI, model, effort and backup for one kind of work, set on the Settings page. */
export function aiFor(task) {
  if (!steps[task]) throw new Error(`config.json has no "${task}" under "work"`);
  if (advanced) return steps[task];
  const other = config.whenLimitHit === 'switch' && config.switchBetween.find(x => x !== simple.engine);
  return { ...simple, backup: other ? easy(other) : null };
}
export const allSteps = () => steps;
/** The whole AI choice, as it is saved. */
export const aiChoice = () => ({ simple, advanced, steps });

export const engines = {
  async claude({ prompt, fixed, schema, web, model, effort, onUse }) {
    const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--strict-mcp-config', '--setting-sources', '',
      '--no-session-persistence', '--tools', web ? 'WebSearch,WebFetch' : ''];
    if (web) args.push('--allowedTools', 'WebSearch,WebFetch');
    if (model) args.push('--model', model);
    if (effort) args.push('--effort', effort);
    // The part that is the same every time goes first and by itself, so Claude reuses it instead of reading it again.
    const out = await inTemp(dir => {
      if (fixed) { writeFileSync(join(dir, 'fixed.txt'), fixed); args.push('--system-prompt-file', join(dir, 'fixed.txt')); }
      return run('claude', args, { cwd: tmpdir(), input: prompt, env: NO_KEYS, timeout: 900_000, okCodes: [0, 1] });
    });
    let r;
    try { r = JSON.parse(out); } catch { throw new Error(`claude: ${out.slice(0, 300)}`); }
    // Per model, because reading web pages is counted only there.
    for (const [name, u] of Object.entries(r.modelUsage || {})) onUse?.({ model: name, input: u.inputTokens + u.cacheCreationInputTokens, cached: u.cacheReadInputTokens, output: u.outputTokens, cost: u.costUSD });
    if (r.is_error || !r.structured_output) {
      const msg = String(r.result || r.subtype || 'no answer');
      throw LIMIT.test(msg) ? new LimitError(msg) : new Error(`claude: ${msg.slice(0, 300)}`);
    }
    return r.structured_output;
  },
  async codex({ prompt, schema, web, model, effort, onUse }) {
    const events = out => out.split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
    const count = out => { for (const { usage: u } of events(out).filter(e => e.type === 'turn.completed' && e.usage)) onUse?.({ model, input: u.input_tokens - u.cached_input_tokens, cached: u.cached_input_tokens, output: u.output_tokens }); };
    const dir = mkdtempSync(join(tmpdir(), 'autopilot-'));
    try {
      writeFileSync(join(dir, 'schema.json'), JSON.stringify(schema));
      const args = ['exec', '--json', '-s', 'read-only', '--web-search', web ? 'live' : 'disabled', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', ...CODEX_OFF.flatMap(f => ['--disable', f]), '-C', dir,
        '--output-schema', join(dir, 'schema.json'), '-o', join(dir, 'out.json')];
      if (model) args.push('-m', model);
      if (effort) args.push('-c', `model_reasoning_effort="${effort}"`);
      count(await run('codex', [...args, '-'], { cwd: dir, input: prompt, env: NO_KEYS, timeout: 900_000 }));
      return JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
    } catch (e) {
      count(e.out || '');
      const said = events(e.out || '').findLast(x => x.type === 'turn.failed' || x.type === 'error'), why = said?.error?.message || said?.message; // with --json the reason is an event
      throw limited(why ? new Error(`codex: ${why.slice(0, 300)}`) : e);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  },
  async gemini({ prompt, schema, web, model, effort, onUse, timeout = 900_000 }) {
    return inTemp(dir => asJson('gemini', schema, prompt, async full => {
      const rule = (tool, decision, priority) => `[[rule]]\ntoolName = "${tool}"\ndecision = "${decision}"\npriority = ${priority}\n`;
      writeFileSync(join(dir, 'policy.toml'), rule('*', 'deny', 900) + (web ? rule('google_web_search', 'allow', 950) + rule('web_fetch', 'allow', 950) : ''));
      const args = ['-p', 'Do what the text above asks.', '-o', 'json', '--skip-trust', '-e', 'none', '--allowed-mcp-server-names', 'none', '--admin-policy', join(dir, 'policy.toml')];
      if (model) args.push('-m', model);
      // Gemini has no effort flag, only a settings file.
      const thinking = { generateContentConfig: { thinkingConfig: { thinkingLevel: effort.toUpperCase() } } };
      mkdirSync(join(dir, '.gemini'), { recursive: true });
      writeFileSync(join(dir, '.gemini/settings.json'), JSON.stringify(effort ? { modelConfigs: { customOverrides: [{ match: { overrideScope: 'core' }, modelConfig: thinking }] } } : {}));
      const out = await run('gemini', args, { cwd: dir, input: full, env: { ...NO_KEYS, GEMINI_CLI_TRUST_WORKSPACE: 'true' }, timeout }).catch(e => { throw limited(e); });
      const r = JSON.parse(out.slice(out.indexOf('{')));
      for (const [name, { tokens: t }] of Object.entries(r.stats?.models || {})) if (t) onUse?.({ model: name, input: t.prompt - (t.cached || 0), cached: t.cached || 0, output: (t.candidates || 0) + (t.thoughts || 0) });
      return String(r.response || '');
    }));
  },
  async opencode({ prompt, schema, web, model, effort, onUse, timeout = 900_000 }) {
    // OpenCode refuses an effort the model does not have, as most models on your own computer.
    if (effort && (await openCodeModels()).find(m => m.id === model)?.efforts.includes(effort) === false) effort = '';
    return inTemp(dir => asJson('opencode', schema, prompt, async full => {
      const rule = (action, effect) => ({ action, resource: '*', effect });
      const permissions = [rule('*', 'deny'), ...(web ? [rule('webfetch', 'allow'), rule('websearch', 'allow')] : [])];
      const args = ['run', '--standalone', '--archived', '--format', 'json'];
      if (model) args.push('-m', effort ? `${model}#${effort}` : model);
      const out = await run('opencode', args, { cwd: dir, input: full, env: { ...NO_KEYS, OPENCODE_CONFIG_CONTENT: JSON.stringify({ permissions }) }, timeout, okCodes: [0, 1, 143, null], giveUp: /"type":"retry"[^\n]*"attempt":4/ });
      const events = out.split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
      const steps = events.flatMap(e => e.type === 'step_finish' && e.part?.tokens ? [e.part.tokens] : []), sum = get => steps.reduce((n, t) => n + (get(t) || 0), 0);
      if (steps.length) onUse?.({ model, input: sum(t => t.input + (t.cache?.write || 0)), cached: sum(t => t.cache?.read), output: sum(t => t.output + (t.reasoning || 0)) });
      const text = events.filter(e => e.type === 'text').map(e => e.part.text).join('');
      const problem = events.findLast(e => e.error)?.error;
      if (!text) throw limited(new Error(`opencode: ${problem?.message || 'no answer'}. Check this model on the Settings page.`));
      return text;
    }));
  },
};
export const installed = name => run('/usr/bin/which', [name]).then(() => true, () => false);

// ---------- which models there are ----------
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)|\.local$/;
const LISTED = join(DATA, 'opencode-models.json');
let openCodeList;
/** Every model OpenCode can use, with its own efforts. Its address is kept only for a model on your own computers. */
export function openCodeModels() {
  return openCodeList ??= (async () => {
    for (let i = 0; i < 4; i++) { // the list is empty for a moment when OpenCode has just started
      try {
        const { data } = JSON.parse(await run('opencode', ['api', 'get', '/api/model'], { cwd: homedir(), env: NO_KEYS, timeout: 30_000 }));
        const all = data.filter(m => m.enabled !== false).map(m => {
          const at = URL.canParse(m.settings?.baseURL || '') ? new URL(m.settings.baseURL) : null, local = !!at && PRIVATE.test(at.hostname);
          return { id: `${m.providerID}/${m.id}`, name: m.name || m.id, provider: m.providerID, efforts: (m.variants || []).map(v => v.id), context: m.limit?.context || null, free: !local && m.cost?.length > 0 && m.cost.every(c => !c.input && !c.output), ...(local && { local: { host: at.hostname, port: Number(at.port) || (at.protocol === 'https:' ? 443 : 80) } }) };
        });
        if (all.length) { writeFileSync(`${LISTED}.${process.pid}`, JSON.stringify(all)); renameSync(`${LISTED}.${process.pid}`, LISTED); return all; }
      } catch (e) { if (e.code === 'ENOENT') break; }
      await new Promise(r => setTimeout(r, 1000));
    }
    openCodeList = undefined;
    return existsSync(LISTED) ? JSON.parse(readFileSync(LISTED, 'utf8')) : [];
  })();
}

// ---------- a model on your own computer ----------
const reachable = ({ host, port }) => new Promise(ok => { const s = connect({ host, port, timeout: 5000 }); const end = v => { s.destroy(); ok(v); }; s.on('connect', () => end(true)); s.on('timeout', () => end(false)); s.on('error', () => end(false)); });
const localOf = async ai => ai.engine === 'opencode' && ai.model ? (await openCodeModels()).find(m => m.id === ai.model)?.local : undefined;
// Shown next to the progress bar while it loads, then the earlier text comes back.
function say(text) {
  const f = join(DATA, 'progress.json');
  try { const p = JSON.parse(readFileSync(f, 'utf8')), put = t => { writeFileSync(`${f}.new`, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), text: t })); renameSync(`${f}.new`, f); }; put(text); return () => { try { if (JSON.parse(readFileSync(f, 'utf8')).text === text) put(p.text); } catch { /* only a label */ } }; } catch { return () => {}; }
}
const loaded = new Map();
/** The first message makes LM Studio or Ollama load the model, which can take minutes. The run waits for that once. */
function load(ai) {
  if (!loaded.has(ai.model)) loaded.set(ai.model, (async () => {
    const name = ai.model.split('/').slice(1).join('/'), done = say(`Loading ${name} on your computer`);
    log(`Loading ${name} on your computer...`);
    try { await engines.opencode({ prompt: 'Put "yes" in ok.', schema: obj({ ok: str }), model: ai.model, effort: '' }); log(`  ${name} is ready`); }
    catch (e) { loaded.delete(ai.model); throw e; } finally { done(); }
  })());
  return loaded.get(ai.model);
}
let localLine = Promise.resolve(); // your own computer answers one request at a time
const inLine = fn => { const mine = localLine.then(fn); localLine = mine.catch(() => {}); return mine; };

/** Why this AI cannot work right now, or '' when it looks fine. */
export async function whyNot(ai) {
  if (!Object.hasOwn(engines, ai.engine)) return `unknown AI "${ai.engine}".`;
  if (!await installed(ai.engine)) return `${ai.engine} is not installed on this Mac.`;
  const at = await localOf(ai);
  return at && !await reachable(at) ? `the computer with ${ai.model.split('/').slice(1).join('/')} does not answer (${at.host}). Is it on, with its model server running?` : '';
}
/** Before a run: what will use its backup. Throws only when a step has nothing left that works. */
export async function checkSteps(tasks = TASKS) {
  const seen = new Map(), why = ai => { const k = `${ai.engine} ${ai.model}`; if (!seen.has(k)) seen.set(k, whyNot(ai)); return seen.get(k); }, notes = new Set();
  for (const t of tasks) {
    const ai = aiFor(t), bad = await why(ai);
    if (!bad) continue;
    if (!ai.backup || await why(ai.backup)) throw new Error(`${STEP_NAMES[t] || t}: ${bad} ${ai.backup ? 'Its backup does not work either.' : 'It has no backup.'}`);
    notes.add(`Using the backup, because ${bad}`);
  }
  return [...notes];
}
export const STEP_NAMES = { firstLook: 'Quick look', ranking: 'Full scoring', webSearch: 'Web lookups', companyResearch: 'Company research', writing: 'Writing' };

// OpenCode reaches many providers, so there each model counts by itself.
const idOf = ai => ai.engine === 'opencode' ? `opencode ${ai.model}` : ai.engine;
/** Asks the AI you chose for this step. Only its own backup may step in, so your resume never goes to an AI you didn't choose. */
export async function ask(req) {
  const step = aiFor(req.task), tries = [step, step.backup].filter(Boolean);
  let error;
  for (const [i, ai] of tries.entries()) {
    cancellable.getStore()?.throwIfAborted();
    const id = idOf(ai), uses = []; let called = false;
    if (spent.has(id)) { error ??= new LimitError(spent.get(id)); continue; }
    if (!Object.hasOwn(engines, ai.engine)) throw new Error(`Unknown AI "${ai.engine}". Use ${Object.keys(engines).join(', ')}.`);
    // The others reuse the start of a prompt by themselves.
    const text = ai.engine === 'claude' || !req.fixed ? req : { ...req, prompt: `${req.fixed}\n\n${req.prompt}` };
    const call = () => { called = true; return engines[ai.engine]({ ...text, model: ai.model, effort: ai.effort, onUse: u => uses.push(u) }); };
    try {
      const at = await localOf(ai);
      if (at && !await reachable(at)) throw new LimitError(`the computer with ${ai.model} does not answer`);
      const answer = await (at ? inLine(async () => { await load(ai); return call(); }) : call());
      failed.delete(id);
      return answer;
    } catch (e) {
      if (isStopped()) throw e; // cancelled, so the AI is not to blame and its backup is not asked
      // Out of reach for the rest of this step: a used-up limit, a program that is not there, or two failures in a row.
      const times = (failed.get(id) || 0) + 1; failed.set(id, times);
      const out = e instanceof LimitError || e.code === 'ENOENT' || (tries.length > 1 && times >= 2), next = tries.slice(i + 1).find(x => !spent.has(idOf(x)));
      if (out && !spent.has(id)) { spent.set(id, e.message); if (next) log(`${ai.engine} ${ai.model || ''} cannot be used now (${e.message.slice(0, 160)}). Using ${next.engine} ${next.model || ''} instead.`); }
      // When only this one request failed on both, the first reason is the useful one.
      if (!error || (error instanceof LimitError && !(e instanceof LimitError))) error = e;
    } finally {
      // A call that never reported its tokens (cut off, or refused) is still listed, without numbers.
      if (called) try { for (const u of uses.length ? uses : [{}]) db.prepare('INSERT INTO usage(step,engine,model,input,cached,output,cost) VALUES(?,?,?,?,?,?,?)').run(req.step || req.task, ai.engine, u.model || ai.model || 'default', u.input ?? null, u.cached ?? null, u.output ?? null, u.cost ?? null); } catch (e) { log('  could not save token use:', e.message); }
    }
  }
  throw error;
}

// Strict object schema: every field required, no extras (Codex insists on this, Claude accepts it).
export const obj = props => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
export const str = { type: 'string' }, strOrNull = { type: ['string', 'null'] }, list = items => ({ type: 'array', items });

export async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await fn(queue.shift()); }));
}
export const readIf = f => existsSync(f) ? readFileSync(f, 'utf8') : '';
