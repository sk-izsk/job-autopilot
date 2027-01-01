// Talks to the program on this Mac and fills the page. It goes on when the small window closes.
import { fill, readOptions } from './fill.mjs';
import { scan } from './scan.mjs';

const stateOf = tab => `state ${tab}`, jobOf = tab => `job ${tab}`;
const say = (tab, state) => chrome.storage.session.set({ [stateOf(tab)]: { at: Date.now(), ...state } });

async function call(what, body) {
  const { code, port = 5680 } = await chrome.storage.local.get(['code', 'port']);
  const r = await fetch(`http://localhost:${port}/api/extension/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-extension': code || '' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('jobpilot is not running. Start it, then try again.'); });
  const data = await r.json();
  if (!r.ok) throw Object.assign(new Error(data.error), { code: r.status });
  return data;
}

// A dot on the icon: this tab belongs to one of your jobs, so there is something to fill in. The browser removes it on every new page.
const dot = async tab => { const key = jobOf(tab); if (!runs.has(tab) && (await chrome.storage.session.get(key))[key]) await chrome.action.setBadgeText({ tabId: tab, text: '●' }).catch(() => {}); };
chrome.action.setBadgeBackgroundColor({ color: '#b3261e' }); chrome.action.setBadgeTextColor({ color: '#ffffff' });
chrome.tabs.onUpdated.addListener((tab, change) => { if (change.status === 'complete') dot(tab); });

// A tab opened from a job's page belongs to that job, and so does a tab opened from that tab. The job is the number in the page's address.
chrome.tabs.onCreated.addListener(async tab => {
  if (tab.openerTabId === undefined) return;
  const from = await chrome.tabs.get(tab.openerTabId).catch(() => null), page = from?.url && /^(https:\/\/job-autopilot\.localhost|http:\/\/localhost:\d+)\/#\/?(\d+)$/.exec(from.url);
  const job = page ? Number(page[2]) : (await chrome.storage.session.get(jobOf(tab.openerTabId)))[jobOf(tab.openerTabId)];
  if (job) { await chrome.storage.session.set({ [jobOf(tab.id)]: job }); await dot(tab.id); }
});
chrome.tabs.onRemoved.addListener(tab => chrome.storage.session.remove([stateOf(tab), jobOf(tab)]));

const inPage = async (target, func, args = []) => (await chrome.scripting.executeScript({ target, func, args })).map(r => ({ frame: r.frameId, result: r.result }));
/** The questions on the page, in whichever part of it has the most. */
async function read(tab) {
  await inPage({ tabId: tab, allFrames: true }, () => document.querySelectorAll('[data-ap]').forEach(e => e.removeAttribute('data-ap')));
  const all = await inPage({ tabId: tab, allFrames: true }, scan);
  const best = all.sort((a, b) => (b.result?.length || 0) - (a.result?.length || 0))[0];
  return { frame: best?.frame ?? 0, fields: (best?.result || []).filter(f => f.type !== 'password') };
}
/** Many employers show the form of another site inside their page. The extension may only see the site you clicked it on. */
const formInside = async tab => (await inPage({ tabId: tab }, () => [...document.querySelectorAll('iframe[src^="https:"]')].filter(f => { const r = f.getBoundingClientRect(); return r.width > 300 && r.height > 300 && new URL(f.src).origin !== location.origin; }).map(f => f.src)))[0]?.result?.[0];

async function file(id, name) {
  const { port = 5680 } = await chrome.storage.local.get('port'), r = await fetch(`http://localhost:${port}/files/${id}/${name}`);
  if (!r.ok) throw new Error('The resume could not be read');
  const bytes = new Uint8Array(await r.arrayBuffer());
  let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { name: decodeURIComponent(/filename\*=UTF-8''(.+)$/.exec(r.headers.get('content-disposition') || '')?.[1] || name), data: btoa(text) };
}

const idOf = f => `${f.key}|${f.label}`, pause = ms => new Promise(r => setTimeout(r, ms));
/** Fills the questions in `fields`, and returns what the page then still needs from you. */
async function fillThese(tab, id, { frame, fields }) {
  const target = { tabId: tab, frameIds: [frame] }, looking = `Finding answers to ${fields.length} questions. New ones can take a minute...`;
  const [{ result: options }] = await inPage(target, readOptions, [fields.map(f => f.n)]);
  for (const f of fields) if (options[f.n]) f.options = options[f.n];
  await say(tab, { busy: true, text: looking });
  const { ticket } = await call('fill', { id, fields });
  let got;
  while ((got = await call('result', { ticket })).busy) { await say(tab, { busy: true, text: looking }); await pause(1000); }
  await say(tab, { busy: true, text: 'Filling in the form...' });
  const files = {};
  for (const [key, name] of Object.entries(got.files)) files[key] = await file(id, name);
  // The page may have redrawn itself in the meantime, so its boxes are looked up again.
  const asked = new Map(fields.map(f => [idOf(f), f])), now = (await read(tab)).fields.filter(f => asked.has(idOf(f))).map(f => ({ ...f, options: asked.get(idOf(f)).options || f.options }));
  const [{ result }] = await inPage(target, fill, [now, got.answers, files]);
  return { ...result, of: now.length, problem: got.problem };
}

// The run going on in each tab. Starting again, closing the tab or pressing Stop ends it.
const runs = new Map();
/** Fills the page, and then each page or box that appears after it, until you stop it or leave the site. You press Next and Submit. */
async function run(tab, id) {
  const me = {}, mine = () => runs.get(tab) === me;
  runs.set(tab, me);
  const badge = text => chrome.action.setBadgeText({ tabId: tab, text }).catch(() => {});
  let began = false;
  try {
    await badge('...'); await say(tab, { busy: true, text: 'Reading the questions...' });
    const first = await read(tab), inside = first.fields.length < 3 && await formInside(tab);
    if (inside) return await say(tab, { inside, text: 'This form belongs to another site, shown inside this page. Open it by itself, then click the extension there again.' });
    if (!first.fields.length) return await say(tab, { text: 'I see no form here. Press Apply on the page first, then click me again.' });
    const seen = new Set(); let page = first, before = '', quiet = Date.now();
    while (mine() && Date.now() - quiet < 20 * 60_000) {
      const ids = page.fields.map(idOf).join('\n'), fresh = page.fields.filter(f => !seen.has(idOf(f)));
      // A new page counts once it stopped changing.
      if (fresh.length && (!began || ids === before)) {
        fresh.forEach(f => seen.add(idOf(f)));
        const r = await fillThese(tab, id, { ...page, fields: fresh });
        if (!mine()) return;
        began = true; quiet = Date.now();
        await badge(r.left.length ? String(r.left.length) : '✓');
        await say(tab, { watching: true, left: r.left, text: `Filled in ${r.filled} of ${r.of}. Check this page, then press Next or Submit yourself. I fill in the next page when it appears.${r.problem ? ` The AI could not help with new questions this time: ${r.problem}` : ''}` });
      }
      before = ids;
      await pause(1500);
      // Sent: another application on the same site must not get these answers.
      if (began && mine() && (await inPage({ tabId: tab }, () => /thank(s| you) for (applying|your (application|submission|interest))|application (has been |was |is )?(successfully )?(submitted|received)/i.test(document.body.innerText)))[0].result) { await badge(''); return await say(tab, { text: 'The site says it has your application. Press "I already applied" in jobpilot.' }); }
      if (mine()) page = await read(tab);
    }
  } catch (e) {
    if (!mine()) return;
    const gone = /cannot access|cannot be scripted|no tab with|no frame|frame .*removed/i.test(e.message);
    await say(tab, { text: !gone ? e.message : began ? 'The page changed, so I stopped. If the form goes on here, click Fill this form again.' : 'The browser does not let me read this page. Click the extension again on the page with the form.' });
  } finally { if (mine()) { runs.delete(tab); if (!began) await badge(''); } }
}
chrome.tabs.onRemoved.addListener(tab => runs.delete(tab));

chrome.runtime.onMessage.addListener(({ what, ...rest }, _, reply) => {
  if (what === 'run') { run(rest.tab, rest.id); reply({}); return; }
  if (what === 'stop') { runs.delete(rest.tab); chrome.action.setBadgeText({ tabId: rest.tab, text: '' }); say(rest.tab, { text: 'Stopped.' }); reply({}); return; }
  if (what === 'look') {
    chrome.storage.session.get(jobOf(rest.tab)).then(s => call('look', { url: rest.url, from: s[jobOf(rest.tab)] })).then(reply, e => reply({ error: e.message, code: e.code }));
    return true;
  }
});
