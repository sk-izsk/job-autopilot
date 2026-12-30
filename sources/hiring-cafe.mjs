// Hiring Cafe, through Apify. Its onlyNew option stays off: jobs delivered to a run that then failed would never come back. We skip repeats ourselves.
import { runActor } from '../apify.mjs';
import { config } from '../lib.mjs';

export async function collect() {
  const jobs = await runActor('scrapewise/hiring-cafe-scraper', { ...config.apify.hiringCafe, includeDescription: true });
  return jobs.filter(j => j.url).map(j => ({ url: /^https:/.test(j.applyUrl || '') ? j.applyUrl : j.url, title: j.title, company: j.companyName, location: [j.location, j.workplaceType].filter(Boolean).join(', '),
    posted: (j.publishedAt || '').slice(0, 10), description: j.descriptionText || String(j.description || '').replace(/<[^>]+>/g, ' ') }));
}
