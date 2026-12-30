// Curated remote and startup boards, read with career-ops' own free board readers. The list is "curated" in config.json.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, log, path } from '../lib.mjs';

const KIND = /front.?end|react|full.?stack|software (engineer|developer)|web (engineer|developer)|javascript|typescript|(technical|customer|product|it|application|desktop) support|support (engineer|specialist|analyst|technician)|help ?desk|service desk/i;

export const wanted = (j, now = Date.now()) => /^https:/.test(j.url || '') && KIND.test(j.title || '') && !(j.postedAt && now - j.postedAt > config.postedDays * 864e5);
export async function collect() {
  const load = f => import(pathToFileURL(join(path('careerOps'), 'providers', `${f}.mjs`)));
  const { makeHttpCtx } = await load('_http');
  const found = await Promise.all(config.curated.map(async entry => {
    try {
      const jobs = await (await load(entry.provider)).default.fetch({ name: entry.provider, ...entry }, makeHttpCtx()), keep = jobs.filter(j => wanted(j));
      log(`  ${entry.provider}: ${keep.length} of ${jobs.length} are your kind of job`);
      return keep;
    } catch (e) { log(`  ${entry.provider} did not answer: ${e.message.slice(0, 150)}`); return []; }
  }));
  return found.flat().map(j => ({ url: j.url, title: j.title, company: j.company || '', location: j.location || '', posted: j.postedAt ? new Date(j.postedAt).toISOString().slice(0, 10) : '', description: j.description || '' }));
}
