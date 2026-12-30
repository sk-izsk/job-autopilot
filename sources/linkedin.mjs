// LinkedIn's public job pages, through Apify. Never uses your LinkedIn account.
import { runActor } from '../apify.mjs';
import { config, db, log } from '../lib.mjs';

export function toJob(j, support) {
  if (!/^\d+$/.test(j.id) || !j.title) return [];
  return [{ url: /^https:/.test(j.applyUrl || '') ? j.applyUrl : `https://www.linkedin.com/jobs/view/${j.id}/`, title: j.title, company: j.companyName, location: j.location, posted: (j.postedDate || '').slice(0, 10),
    description: [j.salary && `Pay: ${j.salary}`, j.description].filter(Boolean).join('\n'), ...(support ? { profile: 'support' } : {}) }];
}

/** After a run in the last day and a half, only what is new since then (at least 24 hours). Otherwise the full period. */
export function howFar({ datePosted, limitPerSearch, limitPerDailySearch }, lastRun, now = Date.now()) {
  const hours = (now - lastRun) / 36e5;
  return hours >= 0 && hours < 36 ? { limit: limitPerDailySearch, urlParam: [{ key: 'f_TPR', value: `r${Math.ceil(Math.max(24, hours) * 3600)}` }] } : { limit: limitPerSearch, datePosted };
}

export async function collect() {
  const { searches, location } = config.apify.linkedin, jobs = [];
  const last = db.prepare(`SELECT max(found_at) at FROM jobs WHERE source='linkedin'`).get().at;
  const range = howFar(config.apify.linkedin, last ? Date.parse(`${last.replace(' ', 'T')}Z`) : 0);
  // Jobs you already have are left out, so they are not paid for twice.
  const skipJobId = db.prepare(`SELECT url FROM jobs WHERE url LIKE '%linkedin.com/jobs/view/%'`).all().flatMap(r => /(\d{6,})\/?$/.exec(r.url)?.[1] || []);
  for (const s of searches) {
    if (s.support && !config.profiles.includes('support')) continue;
    try { jobs.push(...(await runActor('valig/linkedin-jobs-scraper', { keywords: s.search, location, ...range, skipJobId })).flatMap(j => toJob(j, s.support))); }
    catch (e) { log(`  LinkedIn "${s.search}": ${e.message.slice(0, 150)}`); }
  }
  return [...new Map(jobs.map(j => [j.url, j])).values()];
}
