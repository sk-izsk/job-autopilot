// Wellfound, through the provider career-ops already has.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { config, path } from '../lib.mjs';

export async function collect() {
  const load = f => import(pathToFileURL(join(path('careerOps'), 'providers', f)));
  const [{ default: provider }, { makeHttpCtx }] = await Promise.all([load('wellfound.mjs'), load('_http.mjs')]);
  const { titleMatch, locationMatch, ...wellfound } = config.wellfound;
  const jobs = await provider.fetch({ name: 'Wellfound', provider: 'wellfound', wellfound, max_pages: 3 }, makeHttpCtx());
  const oldest = Date.now() - config.postedDays * 864e5;
  return jobs.filter(j => j.postedAt >= oldest && new RegExp(titleMatch, 'i').test(j.title) && new RegExp(locationMatch, 'i').test(j.location))
    .map(j => ({ ...j, posted: new Date(j.postedAt).toISOString().slice(0, 10) }));
}
