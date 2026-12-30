// career-ops: runs its scanner, then reads the pending list it keeps in data/pipeline.md.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { log, path, run } from '../lib.mjs';

export function parsePipeline(md) {
  return [...md.matchAll(/^- \[ \] (https?:\/\/\S+)(?: \| (.*))?$/gm)].map(([, url, rest = '']) => {
    const cells = rest.replaceAll('\\[', '[').replaceAll('\\]', ']').split(/ \| ?/).map(s => s.trim());
    const posted = cells.find(c => c.startsWith('posted: '))?.slice(8) || '';
    return { url, company: cells[0] || '', title: cells[1] || '', location: cells[2]?.startsWith('posted:') ? '' : cells[2] || '', posted };
  });
}
export async function collect() {
  const cwd = path('careerOps');
  if (!process.env.AUTOPILOT_SKIP_CRAWL) await run('node', ['scan.mjs', '--quiet'], { cwd, timeout: 1_800_000 }).catch(e => log('scan problem, using saved jobs:', e.message));
  return parsePipeline(readFileSync(join(cwd, 'data/pipeline.md'), 'utf8'));
}
