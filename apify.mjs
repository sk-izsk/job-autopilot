// Apify calls. Tokens are read from .env and only ever sent to api.apify.com.
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { config, log, readIf, ROOT } from './lib.mjs';

/** Keep the .env slot number stable even when an earlier slot is empty. */
export const tokenEntriesIn = text => { const env = parseEnv(text); return ['APIFY_TOKEN', 'APIFY_TOKEN_2', 'APIFY_TOKEN_3'].map((k, i) => ({ token: i + 1, value: env[k]?.trim() })).filter(x => x.value); };
export const tokensIn = text => tokenEntriesIn(text).map(x => x.value);
const tokens = () => tokenEntriesIn(readIf(join(ROOT, '.env')));
export const availableApifyTokens = () => tokens().map(x => x.token);
export const preferredTokens = (list, selected = config.apifyToken) => list.some(x => x.token === selected) ? [list.find(x => x.token === selected), ...list.filter(x => x.token !== selected)] : list;
export const hasApify = () => !process.env.AUTOPILOT_NO_APIFY && config.useApify !== false && tokens().length > 0;

export async function runActor(actor, input) {
  if (!hasApify()) throw new Error(config.useApify === false ? 'Apify is switched off on the dashboard' : 'no APIFY_TOKEN in .env yet');
  return callWith(preferredTokens(tokens()), t => fetch(`https://api.apify.com/v2/acts/${actor.replace('/', '~')}/run-sync-get-dataset-items?clean=true&maxTotalChargeUsd=${config.apify.maxUsdPerSearch}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` }, body: JSON.stringify(input), signal: AbortSignal.timeout(310_000) }));
}

/** Only a rejected token (401) moves on to the next. Running out of credit does not: Apify allows one personal account per person. */
export async function callWith(list, send) {
  for (const [i, entry] of list.entries()) {
    const t = typeof entry === 'string' ? entry : entry.value, number = typeof entry === 'string' ? i + 1 : entry.token;
    const r = await send(t);
    if (r.ok) return r.json();
    if (r.status === 401 && i < list.length - 1) { log(`  Apify token ${number} was rejected, trying the next one`); continue; }
    const text = (await r.text()).slice(0, 300);
    throw new Error(/not-enough-usage|usage-limit|usage hard limit/i.test(text) ? 'your Apify credit is used up for this month. Add credit at apify.com, or wait for the monthly reset.' : `Apify ${r.status}: ${text.slice(0, 200)}`);
  }
}

/** What each token has left this month and when it resets. Never returns a token itself. */
export async function apifyBalance(list = process.env.AUTOPILOT_NO_APIFY ? [] : tokens(), get = t => fetch('https://api.apify.com/v2/users/me/limits', { headers: { authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(10_000) })) {
  const all = await Promise.all(list.map(async (entry, i) => {
    const t = typeof entry === 'string' ? entry : entry.value, number = typeof entry === 'string' ? i + 1 : entry.token;
    try {
      const r = await get(t);
      if (!r.ok) return { token: number, problem: r.status === 401 ? 'rejected' : 'could not check' };
      const { current, limits, monthlyUsageCycle } = (await r.json()).data, total = limits.maxMonthlyUsageUsd;
      return { token: number, left: Math.max(0, total - current.monthlyUsageUsd), total, resets: monthlyUsageCycle.endAt };
    } catch { return { token: number, problem: 'could not check' }; }
  }));
  const used = preferredTokens(all).find(x => x.problem !== 'rejected');
  return all.map(x => ({ ...x, inUse: x === used }));
}

/** Google results. `range` is Google's own date filter: d1 = past 24 hours, d7 = past week. */
export async function google(queries, range) {
  const pages = await runActor('apify/google-search-scraper', { queries: queries.join('\n'), maxPagesPerQuery: 1, countryCode: 'ca', saveHtmlToKeyValueStore: false, ...(range ? { quickDateRange: range } : {}) });
  return pages.flatMap(p => p.organicResults || []);
}
