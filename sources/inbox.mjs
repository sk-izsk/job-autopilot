// Links you paste on the review page (inbox/links.txt) and LinkedIn alert emails (inbox/*.eml or *.txt).
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, INBOX, path } from '../lib.mjs';

export async function collect() {
  const dir = INBOX, done = join(dir, 'done');
  mkdirSync(done, { recursive: true });
  const { planLinkedInImport, linkedInOffers } = await import(pathToFileURL(join(path('careerOps'), 'lib/linkedin-import.mjs')));
  const jobs = [];
  for (const f of readdirSync(dir).filter(f => config.run === 'links' ? f === 'links.txt' : /\.(eml|txt)$/.test(f))) {
    const text = readFileSync(join(dir, f), 'utf8');
    if (f === 'links.txt') jobs.push(...(text.match(/https?:\/\/\S+/g) || []).map(url => ({ url, sourceId: 'link' })));
    else jobs.push(...linkedInOffers(planLinkedInImport(text, '', { dryRun: true }).added, text));
    let to = join(done, `${Date.now()}-${f}`);
    if (existsSync(join(dir, f))) renameSync(join(dir, f), to);
  }
  return jobs;
}
