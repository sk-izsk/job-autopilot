// Your crawler (ai-job-search-crawller): crawls, then hands over recent jobs. Ranks you already have are reused.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { config, log, path, run } from '../lib.mjs';

export async function collect() {
  const cwd = path('crawler');
  if (!process.env.AUTOPILOT_SKIP_CRAWL) await run('python3', ['crawler/crawl.py'], { cwd, timeout: 1_800_000 }).catch(e => log('crawl problem, using saved jobs:', e.message));
  const db = new DatabaseSync(join(cwd, 'data/jobs.db'), { readOnly: true });
  const rows = db.prepare(`SELECT j.*, r.score, r.tier, r.verdict, r.reason FROM jobs j LEFT JOIN ranks r USING(id) LEFT JOIN state s USING(id)
    WHERE COALESCE(s.status,'new') IN ('new','interested') AND COALESCE(j.dup_of,'')='' AND j.first_seen >= date('now','localtime',?)
    AND COALESCE(NULLIF(j.posted,''), j.first_seen) >= date('now','localtime',?)`).all(`-${config.foundDays} day`, `-${config.postedDays} day`);
  db.close();
  return rows.flatMap(r => {
    const profile = config.profiles.find(p => r.profiles.includes(`,${p},`));
    return profile ? [{ ...r, sourceId: r.id, profile }] : [];
  });
}
