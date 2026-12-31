// Step 1: ask every source for jobs and add the new ones. A new crawler is one new file in sources/ plus its name in config.json.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { addJob, config, DATA, log, progress, ROOT, notice } from './lib.mjs';
import { cleanUp } from './prepare.mjs';

const SEARCHED = join(DATA, 'searched.json');
/** When each source last gave results, and when the last search began ("run"). */
export const searched = () => { try { return existsSync(SEARCHED) ? JSON.parse(readFileSync(SEARCHED, 'utf8')) : {}; } catch { return {}; } };
const key = name => `${name} ${config.profiles.join('+')}`;
/** The sources a search would skip now, because they were searched a few hours ago. */
export const recent = (now = Date.now()) => { const at = searched(); return config.sources.filter(n => n !== 'inbox' && now - at[key(n)] < (config.searchEveryHours ?? 6) * 36e5); };

export async function collect() {
  cleanUp();
  const mine = config.run === 'links', sources = mine ? ['inbox'] : config.sources;
  if (config.run !== 'full' && !mine) return log('Not searching this time, using the jobs already found');
  const at = searched(), skip = mine || config.searchAgain ? [] : recent();
  const save = () => writeFileSync(SEARCHED, JSON.stringify(at));
  if (!mine) { at.run = Date.now(); save(); }
  if (skip.length) log(`Searched less than ${config.searchEveryHours ?? 6} hours ago, so skipped: ${skip.join(', ')}`);
  for (const [i, name] of sources.entries()) {
    progress(`Searching for jobs: ${name}`, i, sources.length, 0, 15);
    if (skip.includes(name)) continue;
    try {
      log(`Looking in ${name}...`);
      const { collect } = await import(pathToFileURL(join(ROOT, 'sources', `${name}.mjs`)));
      const found = await collect();
      let added = 0;
      for (const j of found) { try { added += addJob({ ...j, source: name }); } catch (e) { log(`  skipped a bad link from ${name}: ${e.message}`); } }
      log(`  ${name}: ${found.length} found, ${added} new`);
      if (found.length) { at[key(name)] = Date.now(); save(); } // nothing found can mean it did not work, so it is tried again
    } catch (e) { log(`  ${name} failed, continuing without it: ${e.message}`); notice(`${name} could not be searched: ${e.message}`); }
  }
}
