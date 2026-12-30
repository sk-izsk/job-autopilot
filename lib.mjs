import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const ROOT = import.meta.dirname;
export const DATA = process.env.AUTOPILOT_DATA || join(ROOT, 'data');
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

// What every AI call used. "input" is new text, "cached" is text the AI had already read, "output" includes its thinking.
db.exec(`CREATE TABLE IF NOT EXISTS usage(at TEXT DEFAULT CURRENT_TIMESTAMP, step TEXT, engine TEXT, model TEXT, input INTEGER, cached INTEGER, output INTEGER, cost REAL)`);
/** Token use of the last `days` days, today included: by step and model, and by day. */
export function usage(days = 1) {
  const sums = 'count(*) calls, count(output) known, sum(input) input, sum(cached) cached, sum(output) output, sum(cost) cost', since = `date(at,'localtime') > date('now','localtime',?)`;
  return { steps: db.prepare(`SELECT step, engine, model, ${sums} FROM usage WHERE ${since} GROUP BY step, engine, model ORDER BY sum(coalesce(input,0)+coalesce(cached,0)+coalesce(output,0)) DESC`).all(`-${days} days`),
    days: db.prepare(`SELECT date(at,'localtime') day, ${sums} FROM usage WHERE ${since} GROUP BY 1 ORDER BY 1 DESC`).all(`-${days} days`) };
}

export function canonicalUrl(raw) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error('not a web link');
  const keep = [...u.searchParams].filter(([k]) => /^(gh_jid|id|jobid|job_id|jid|jk|poster)$/i.test(k));
  u.search = new URLSearchParams(keep).toString();
  u.hash = '';
  if (/lever\.co$|ashbyhq\.com$/.test(u.hostname)) u.pathname = u.pathname.replace(/\/(apply|application)\/?$/, '');
  return u.href.replace(/\/$/, '');
}
const norm = s => (s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

// shortcut: same company + same title counts as one job, split by location if you ever need both openings
export function addJob(j) {
  const url = canonicalUrl(j.url);
  const key = norm(j.company) && norm(j.title) ? `${norm(j.company)}|${norm(j.title)}` : url;
  const r = db.prepare(`INSERT OR IGNORE INTO jobs(url,dupe_key,source,source_id,profile,title,company,location,posted,description,score,tier,verdict,reason,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(url, key, j.source, j.sourceId ?? null, j.profile || profileOf(j.title), j.title || '', j.company || '',
    j.location || '', j.posted || '', j.description || '', j.score ?? null, j.tier ?? null, j.verdict ?? null, j.reason ?? null, j.verdict ? 'ranked' : 'new');
  return r.changes === 1;
}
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

// ---------- running programs ----------
export function run(cmd, args, { cwd = ROOT, input = '', env = {}, timeout = 600_000, okCodes = [0], giveUp } = {}) {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, timeout, killSignal: giveUp ? 'SIGKILL' : 'SIGTERM' });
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

// What you picked on the start screen. The steps n8n runs follow it exactly; for the start screen itself, options typed after `jobpilot` come first.
const CHOICES = join(DATA, 'choices.json'), EFFORT = /:(minimal|low|medium|high|xhigh|max)$/;
const picked = existsSync(CHOICES) ? JSON.parse(readFileSync(CHOICES, 'utf8')) : {}, isStep = !!process.env.AUTOPILOT_STEP;
let engine = (!isStep && process.env.AUTOPILOT_ENGINE) || picked.engine || process.env.AUTOPILOT_ENGINE || config.engine;
const spent = new Set();
/** full: search, score and write. write: only write the best waiting jobs. older: score jobs found before, then write. */
export const RUNS = ['full', 'write', 'older'];
config.run = 'full';
export function useChoices(c) {
  if (c.engine) engine = c.engine;
  for (const [name, levels] of Object.entries(c.ai || {})) config.ai[name] = { ...config.ai[name], ...levels };
  if (c.profiles) config.profiles = c.profiles;
  if (c.limit) config.maxJobs = c.limit;
  if (RUNS.includes(c.run)) config.run = c.run;
  if (c.again !== undefined) config.searchAgain = c.again;
  if (Number.isInteger(c.minScore)) config.minScore = c.minScore;
  if (c.apify !== undefined) config.useApify = c.apify;
  if (Number.isInteger(c.apifyToken) && c.apifyToken >= 1 && c.apifyToken <= 3) config.apifyToken = c.apifyToken;
  if (c.usRemote !== undefined) config.usRemote = c.usRemote;
  spent.clear();
}
export function saveChoices(c) {
  const all = { ...picked, ...c, ai: { ...picked.ai, ...c.ai } };
  writeFileSync(`${CHOICES}.new`, JSON.stringify(all, null, 1)); renameSync(`${CHOICES}.new`, CHOICES);
  Object.assign(picked, all); useChoices(all);
}
{
  const { AUTOPILOT_LIMIT: limit, AUTOPILOT_NO_SEARCH: off, AUTOPILOT_LIGHT: light, AUTOPILOT_STRONG: strong } = process.env;
  const level = s => ({ model: s.replace(EFFORT, ''), effort: EFFORT.exec(s)?.[1] || '' });
  const typed = { limit: Number(limit) || undefined, run: off ? 'write' : undefined, ai: { [engine]: { ...(light && { light: level(light) }), ...(strong && { strong: level(strong) }) } } };
  if (isStep && picked.engine) useChoices(picked); else { useChoices({ ...picked, engine, run: undefined, again: false }); useChoices(typed); }
}
/** Model and effort for one kind of work: "ai" and "work" in config.json, changed by the start screen or --light= / --strong=. */
export function aiFor(name, task) {
  const level = config.work[task];
  const ai = config.ai[name]?.[level];
  if (!ai) throw new Error(`config.json has no "${level}" model for ${name} (work: ${task})`);
  return ai;
}
export const currentEngine = () => engine;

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
      if (!text) throw limited(new Error(`opencode: ${problem?.message || 'no answer'}. Check the model in config.json ("ai" > "opencode").`));
      return text;
    }));
  },
};
export const installed = name => run('/usr/bin/which', [name]).then(() => true, () => false);

export async function ask(req) {
  if (!Object.hasOwn(engines, engine)) throw new Error(`Unknown engine "${engine}". Use ${Object.keys(engines).join(', ')}.`);
  for (;;) {
    const used = engine, ai = aiFor(used, req.task), uses = [];
    // The others reuse the start of a prompt by themselves.
    const text = used === 'claude' || !req.fixed ? req : { ...req, prompt: `${req.fixed}\n\n${req.prompt}` };
    try { return await engines[used]({ ...text, ...ai, onUse: u => uses.push(u) }); }
    catch (e) {
      if (!(e instanceof LimitError)) throw e;
      spent.add(used);
      // Only moves to an AI you listed, so your resume never goes to one you didn't choose.
      const next = config.whenLimitHit === 'switch' && config.switchBetween.find(x => !spent.has(x));
      if (!next) throw e;
      if (engine === used) { log(`${used} hit its limit, switching to ${next}`); engine = next; }
    } finally {
      // A call that never reported its tokens (cut off, or refused) is still listed, without numbers.
      try { for (const u of uses.length ? uses : [{}]) db.prepare('INSERT INTO usage(step,engine,model,input,cached,output,cost) VALUES(?,?,?,?,?,?,?)').run(req.step || req.task, used, u.model || ai.model || 'default', u.input ?? null, u.cached ?? null, u.output ?? null, u.cost ?? null); } catch (e) { log('  could not save token use:', e.message); }
    }
  }
}

// Strict object schema: every field required, no extras (Codex insists on this, Claude accepts it).
export const obj = props => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
export const str = { type: 'string' }, strOrNull = { type: ['string', 'null'] }, list = items => ({ type: 'array', items });

export async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await fn(queue.shift()); }));
}
export const readIf = f => existsSync(f) ? readFileSync(f, 'utf8') : '';
