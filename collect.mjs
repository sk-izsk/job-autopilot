// Step 1: ask every source for jobs and add the new ones. A new crawler is one new file in sources/ plus its name in config.json.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { addJob, config, log, progress, ROOT } from './lib.mjs';
import { cleanUp } from './prepare.mjs';

export async function collect() {
  cleanUp();
  if (config.search === false) return log('Not searching this time, using the jobs already found');
  for (const [i, name] of config.sources.entries()) {
    progress(`Searching for jobs: ${name}`, i, config.sources.length, 0, 15);
    try {
      log(`Looking in ${name}...`);
      const { collect } = await import(pathToFileURL(join(ROOT, 'sources', `${name}.mjs`)));
      const found = await collect();
      let added = 0;
      for (const j of found) { try { added += addJob({ ...j, source: name }); } catch (e) { log(`  skipped a bad link from ${name}: ${e.message}`); } }
      log(`  ${name}: ${found.length} found, ${added} new`);
    } catch (e) { log(`  ${name} failed, continuing without it: ${e.message}`); }
  }
}
