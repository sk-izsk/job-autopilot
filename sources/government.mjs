// Government jobs from the official boards: GC Jobs (federal) plus provinces and cities that share one job-board system.
import { chromium } from 'playwright';
import { config, log } from '../lib.mjs';

const text = s => s.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&nbsp;/g, ' ').replace(/&hellip;/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(r => setTimeout(r, ms));

export function parseBoard(html, board) {
  return [...html.matchAll(/<tr class="data-row[\s\S]*?<\/tr>|<li class="job-tile[\s\S]*?<\/li>/g)].flatMap(([row]) => {
    const a = /<a[^>]*href="([^"]+)"[^>]*class="jobTitle-link[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(row) || /<a[^>]*class="jobTitle-link[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(row);
    if (!a) return [];
    const at = Date.parse(text(/class="jobDate[^"]*"[^>]*>([\s\S]*?)<\/span>/.exec(row)?.[1] || '') + ' UTC');
    return [{ url: new URL(text(a[1]), board.url).href, title: text(a[2]), company: board.name, location: text(/class="jobLocation[^"]*"[^>]*>([\s\S]*?)<\/span>/.exec(row)?.[1] || '') || 'Canada', posted: at ? new Date(at).toISOString().slice(0, 10) : '' }];
  });
}

async function boards({ boards, searches }) {
  const all = await Promise.all(boards.map(async board => {
    const found = [];
    for (const q of searches) {
      try {
        const r = await fetch(`${board.url}/search/?q=${encodeURIComponent(q)}&sortColumn=referencedate&sortDirection=desc`, { signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(`answered ${r.status}`);
        found.push(...parseBoard(await r.text(), board));
      } catch (e) { log(`  ${board.name}: ${e.message}`); break; }
      await wait(1000); // be gentle with each site
    }
    return found;
  }));
  return all.flat();
}

async function federal({ federalSearches, titleMatch }) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), found = [];
    for (const q of federalSearches) {
      await page.goto('https://emploisfp-psjobs.cfp-psc.gc.ca/psrs-srfp/applicant/page2440?fromMenu=true&toggleLanguage=en', { waitUntil: 'domcontentloaded', timeout: 45_000 });
      await page.waitForTimeout(3000);
      await page.fill('#title', q); await page.click('#search'); await page.waitForTimeout(5000);
      found.push(...await page.locator('a[href*="poster="]').evaluateAll(as => as.map(a => {
        const lines = (a.closest('li') || a.parentElement.parentElement).innerText.split('\n').map(s => s.trim()).filter(Boolean), i = lines.findIndex(l => /^Closing date/i.test(l));
        return { url: a.href, title: a.textContent.trim(), company: lines[i + 1] || 'Government of Canada', location: (lines[i + 2] || 'Canada').split('\t')[0], posted: '' };
      })));
    }
    const wanted = [...new Map(found.filter(j => new RegExp(titleMatch, 'i').test(j.title)).map(j => [j.url, j])).values()];
    for (const j of wanted) {
      await page.goto(j.url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      const body = await page.locator('body').innerText();
      if (!/You will leave the GC Jobs/i.test(body)) { j.description = body.slice(0, 15_000); continue; }
      // Some employers only link out to their own site.
      const out = await page.locator('a').evaluateAll((as, t) => as.find(a => a.textContent.trim() === t && !a.href.includes('cfp-psc.gc.ca'))?.href, j.title);
      if (out) j.url = out;
    }
    return wanted;
  } finally { await browser.close(); }
}

export async function collect() {
  const g = config.government, oldest = new Date(Date.now() - config.postedDays * 864e5).toISOString().slice(0, 10);
  const jobs = [...await federal(g).catch(e => { log('  GC Jobs:', e.message.slice(0, 150)); return []; }), ...await boards(g)];
  const wanted = new RegExp(g.titleMatch, 'i');
  return [...new Map(jobs.map(j => [j.url, j])).values()].filter(j => wanted.test(j.title) && (!j.posted || j.posted >= oldest));
}
