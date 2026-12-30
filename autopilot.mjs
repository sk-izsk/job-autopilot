// Runs one step: node autopilot.mjs collect | rank | prepare
import { collect } from './collect.mjs';
import { LimitError, log } from './lib.mjs';
import { prepareAll } from './prepare.mjs';
import { rank } from './rank.mjs';

const step = { collect, rank, prepare: prepareAll }[process.argv[2]];
if (!step) { console.error('Use: collect, rank or prepare'); process.exit(1); }
try { await step(); }
catch (e) {
  if (!(e instanceof LimitError)) throw e;
  log(`Usage limit reached: ${e.message.slice(0, 200)}. Everything so far is saved. Run jobpilot again later to continue.`);
}
process.exit(0);
