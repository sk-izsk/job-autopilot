// The `jobpilot` command: starts n8n, runs the workflow, opens the review page, and closes everything when you finish.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help') || args.some(a => !/^--(claude|codex|gemini|opencode|practice|review|setup|models|now|no-search|limit=[1-9]\d*|(light|strong)=[\w.\/:@-]+)$/.test(a))) {
  console.log(`jobpilot              open the dashboard and press Find new jobs
jobpilot --now        start right away with the options you used last time
jobpilot --setup      only open n8n, to add your email login
jobpilot --models     show which model does which work

These replace your saved settings:
--claude, --codex, --gemini, --opencode   one AI for all the work
--strong=sonnet:medium                    its model and effort
--light=haiku:high                        another model for the small steps
--limit=5             how many applications
--no-search           only write: no search and no scoring
--practice            fill forms but never submit or email`);
  process.exit(args.includes('--help') ? 0 : 1);
}
const chosen = args.find(a => /^--(claude|codex|gemini|opencode)$/.test(a));
if (chosen) process.env.AUTOPILOT_ENGINE = chosen.slice(2);
for (const a of args) { const m = /^--(light|strong)=(.+)$/.exec(a); if (m) process.env[`AUTOPILOT_${m[1].toUpperCase()}`] = m[2]; }
if (args.includes('--practice')) process.env.AUTOPILOT_PRACTICE = '1';
if (args.includes('--no-search')) process.env.AUTOPILOT_NO_SEARCH = '1';
const limit = args.find(a => a.startsWith('--limit='));
if (limit) process.env.AUTOPILOT_LIMIT = limit.slice(8);
const { aiFor, aiChoice, checkSteps, config, DATA, log, path, ROOT, run, saveChoices, STEP_NAMES, TASKS } = await import('./lib.mjs');
const { NAME, PORT, serve } = await import('./server.mjs');

if (args.includes('--models')) {
  const say = a => `${a.engine} ${a.model || 'default model'}${a.effort ? `, ${a.effort} effort` : ''}`;
  for (const t of TASKS) { const a = aiFor(t); console.log(`${STEP_NAMES[t].padEnd(17)} ${say(a)}${a.backup ? `   (backup: ${say(a.backup)})` : ''}`); }
  console.log('Change it on the Settings page of the dashboard.');
  process.exit(0);
}
for (const p of ['crawler', 'careerOps', 'zskJd']) if (!existsSync(path(p))) { console.error(`Can't find ${path(p)}. Fix "paths" in config.json.`); process.exit(1); }
const N8N = 'http://127.0.0.1:5678';
if (await fetch(`${N8N}/healthz`).then(() => true, () => false)) { console.error('Something is already running on port 5678 (n8n?). Close it first.'); process.exit(1); }

const secretFile = join(DATA, 'webhook-secret');
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(24).toString('hex'), { mode: 0o600 });
const secret = readFileSync(secretFile, 'utf8').trim(), running = join(DATA, 'running');
rmSync(running, { force: true });
const env = {
  ...process.env, AUTOPILOT_DIR: ROOT, AUTOPILOT_NODE: process.execPath, AUTOPILOT_STEP: '1',
  N8N_USER_FOLDER: ROOT, N8N_LISTEN_ADDRESS: '127.0.0.1', N8N_DIAGNOSTICS_ENABLED: 'false', N8N_PERSONALIZATION_ENABLED: 'false', N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
  NODES_EXCLUDE: '[]', // n8n hides its Execute Command step by default
  N8N_RESTRICT_FILE_ACCESS_TO: `${DATA};${join(ROOT, 'inbox')}`,
};
const bin = join(ROOT, 'node_modules/n8n/bin/n8n'), n8nLog = createWriteStream(join(DATA, 'n8n.log'));
const cli = (...a) => run(process.execPath, [bin, ...a], { env, timeout: 180_000 });

// Install the workflows once. After that your own edits in n8n are kept.
const installed = join(DATA, 'workflows-installed');
if (!existsSync(installed)) {
  log('First start: adding the workflows to n8n...');
  const file = join(DATA, 'workflows.json');
  writeFileSync(file, readFileSync(join(ROOT, 'workflows.json'), 'utf8').replaceAll('__SECRET__', secret).replaceAll('__DIR__', ROOT), { mode: 0o600 });
  await cli('import:workflow', `--input=${file}`);
  await cli('publish:workflow', '--id=jobautopilotmain');
  rmSync(file);
  writeFileSync(installed, new Date().toISOString());
}

log('Starting n8n...');
const n8n = spawn(process.execPath, [bin, 'start'], { env, cwd: ROOT, detached: true });
n8n.stdout.pipe(n8nLog); n8n.stderr.pipe(n8nLog);
let closing = false;
async function close(code = 0) {
  if (closing) return; closing = true;
  log('Closing n8n...');
  rmSync(running, { force: true });
  const gone = new Promise(r => n8n.once('exit', r));
  // The whole group, so a crawl or AI call still running stops too.
  if (n8n.exitCode === null) { try { process.kill(-n8n.pid, 'SIGTERM'); } catch {} await Promise.race([gone, new Promise(r => setTimeout(r, 15_000))]); try { process.kill(-n8n.pid, 'SIGKILL'); } catch {} }
  process.exit(code);
}
n8n.on('exit', c => { if (!closing) { console.error(`n8n stopped by itself (${c}). See data/n8n.log`); closing = true; process.exit(1); } });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => close());

for (let i = 0; ; i++) {
  if (await fetch(`${N8N}/healthz/readiness`).then(r => r.ok, () => false)) break;
  if (i > 120) { console.error('n8n did not start. See data/n8n.log'); await close(1); }
  await new Promise(r => setTimeout(r, 1000));
}
/** The page's address without a port. Portless keeps running after this closes, for your other projects too. */
async function address() {
  const plain = `http://localhost:${PORT}`, portless = (...a) => run(process.execPath, [join(ROOT, 'ui/node_modules/portless/dist/cli.js'), ...a], { timeout: 20_000 });
  if (process.env.AUTOPILOT_PORT) return plain; // a trial next to the real one must not take its name
  try {
    await portless('alias', NAME.replace('.localhost', ''), String(PORT));
    await portless('proxy', 'start', '--unprivileged', '--https').catch(() => {}); // it also refuses when one runs already, so the next line decides
    await run('/usr/bin/curl', ['-sfo', '/dev/null', '--max-time', '5', '--retry', '3', '--retry-connrefused', `https://${NAME}`]); // fails too when the Mac does not trust its certificate
    return `https://${NAME}`;
  } catch (e) { log(`No short address this time: ${e.message.split('\n')[0]}`); return plain; }
}
if (args.includes('--setup')) {
  log(`n8n is open at ${N8N}. Press Ctrl+C here when you are done.`);
  if (!process.env.AUTOPILOT_NO_OPEN) await run('open', [N8N]);
} else {
  const start = async () => {
    const notes = await checkSteps(config.run === 'write' ? TASKS.filter(t => !['firstLook', 'ranking'].includes(t)) : TASKS);
    for (const n of notes) log(n);
    writeFileSync(running, '');
    let ok = false;
    for (let i = 0; i < 15 && !ok; i++) { // the webhook registers a moment after n8n is up
      ok = await fetch(`${N8N}/webhook/run-${secret}`, { method: 'POST' }).then(r => r.ok, () => false);
      if (!ok) await new Promise(r => setTimeout(r, 1000));
    }
    if (!ok) { rmSync(running, { force: true }); throw new Error('The n8n workflow did not start. Open n8n and check that "Job autopilot" is published.'); }
    log('Started. Jobs appear on the page as they are ready.');
    return notes;
  };
  await serve(() => close(), start);
  const at = await address();
  log(`Dashboard: ${at}   n8n: ${N8N}`);
  if (!process.env.AUTOPILOT_NO_OPEN) await run('open', [at]);
  if (args.includes('--now')) { saveChoices({ ...aiChoice(), limit: config.maxJobs, run: config.run, again: false }); await start().catch(e => console.error(e.message)); }
  else log('Press Find new jobs on the page. Your options are under Settings.');
  log('Press "Finish and close" on the page, or Ctrl+C here, to stop everything.');
}
