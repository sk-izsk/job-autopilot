// Runs one step: node autopilot.mjs collect | rank | prepare
import { collect } from './collect.mjs';
import { cancellable, getJob, LimitError, log, notice, runCancelled, update } from './lib.mjs';
import { inWork, prepareAll } from './prepare.mjs';
import { rank } from './rank.mjs';

const step = { collect, rank, prepare: prepareAll }[process.argv[2]];
if (!step) { console.error('Use: collect, rank or prepare'); process.exit(1); }
if (runCancelled()) process.exit(0); // n8n still starts the steps after the one you cancelled
const stop = new AbortController();
setInterval(() => {
  if (!runCancelled()) return;
  // All in one go, so nothing can still change a job after it was put back.
  for (const id of inWork) if (getJob(id).status === 'preparing') update(id, { status: 'ranked', message: '' });
  log('Cancelled');
  stop.abort();
  process.exit(0);
}, 500).unref();
try { await cancellable.run(stop.signal, step); }
catch (e) {
  if (!(e instanceof LimitError)) { notice(`The run stopped at "${process.argv[2]}": ${e.message.slice(0, 300)}`); throw e; }
  notice(`Usage limit reached: ${e.message.slice(0, 200)}. Everything so far is saved. Start again later to continue.`);
  log(`Usage limit reached: ${e.message.slice(0, 200)}. Everything so far is saved. Run jobpilot again later to continue.`);
}
process.exit(0);
