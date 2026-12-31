// Reads an application form, and fills it in with approved answers.
import './lib.mjs'; // first: tells Playwright where the browser is
import { chromium } from 'playwright';

export const MANUAL_SITES = /(^|\.)(linkedin|indeed)\.com$/;
// These make you create an account for each employer before they show the form.
const ACCOUNT_SITES = /(^|\.)(myworkdayjobs\.com|myworkdaysite\.com|icims\.com|taleo\.net|successfactors\.(com|eu)|brassring\.com|oraclecloud\.com)$/;
export const isAccountSite = url => ACCOUNT_SITES.test(new URL(url).hostname);
// These sites show a CAPTCHA on every submit (Dayforce also has more pages), so a person has to be there.
export const hasPages = url => /(^|\.)dayforcehcm\.com$/.test(new URL(url).hostname);
export const asksCaptcha = url => hasPages(url) || /(^|\.)lever\.co$/.test(new URL(url).hostname);
/** Lever checks that a person is sending, so the tool fills the form in and you press Submit. */
export const youSubmit = url => asksCaptcha(url) && !hasPages(url);
export const isManualSite = url => MANUAL_SITES.test(new URL(url).hostname);

/** The site turned the program away and shows a short refusal instead of its page. That is its choice, so the job is yours to open. */
export const isRefusal = (title, text) => text.length < 1500 && [title, text].some(t => /^\s*(access denied|403 forbidden|just a moment|attention required|pardon our interruption)/i.test(t || ''));

function applyUrl(raw) {
  const u = new URL(raw);
  if (/(^|\.)lever\.co$/.test(u.hostname) && !u.pathname.endsWith('/apply')) u.pathname += '/apply';
  if (u.hostname === 'jobs.ashbyhq.com' && !u.pathname.endsWith('/application')) u.pathname += '/application';
  return u.href;
}

// Runs inside the page: lists the fields and marks each with data-ap so we can find it again.
function scan() {
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const byIds = ids => clean((ids || '').split(/\s+/).map(i => document.getElementById(i)?.textContent || '').join(' '));
  const own = e => clean(byIds(e.getAttribute('aria-labelledby')) || (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent) || e.closest('label')?.textContent || e.getAttribute('aria-label'));
  const INPUTS = 'input:not([type=hidden]):not([aria-hidden=true]), select, textarea';
  const isLabelOf = (l, e) => !e.contains(l) && !l.contains(e) && !l.querySelector('input') && !(l.htmlFor && /^(radio|checkbox)$/.test(document.getElementById(l.htmlFor)?.type));
  // Finds the question text around a field, stopping before it reaches a neighbouring field.
  const question = e => {
    const entry = e.closest('fieldset, [role="group"], [role="radiogroup"], [class*="field-entry" i], [class*="application-question" i]');
    for (let p = e.parentElement, i = 0; p && i < 6; p = p.parentElement, i++) {
      if (p !== entry && !entry?.contains(p) && [...p.querySelectorAll(INPUTS)].some(x => x !== e && !e.contains(x))) return null;
      const l = [...p.querySelectorAll('legend, label, [class*="label" i], [class*="question-title" i]')].find(l => clean(l.textContent) && isLabelOf(l, e));
      if (l) return l;
    }
    return null;
  };
  const near = e => clean(question(e)?.textContent);
  // The text under a question, such as "Choose one: ..." or a word limit. One line per paragraph or list item.
  const help = e => {
    const q = question(e), lines = new Map();
    let box = q && e.parentElement;
    while (box && !box.contains(q)) box = box.parentElement;
    const described = (e.getAttribute('aria-describedby') || '').split(/\s+/).map(i => i && document.getElementById(i));
    for (const root of [box, ...described].filter(Boolean)) {
      for (let w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t; (t = w.nextNode());) {
        const p = t.parentElement;
        if (!clean(t.data) || q?.contains(t) || !shown(p) || p.closest('label[for], button, select, textarea, script, style, [role=alert], [role=listbox], [aria-live]')) continue;
        const line = p.closest('li, p, div') || root;
        lines.set(line, (lines.get(line) || new Set()).add(t));
      }
    }
    return [...lines.values()].map(ts => clean([...ts].map(t => t.data).join(''))).filter(l => /\p{L}/u.test(l)).join('\n').slice(0, 1500);
  };
  const isReq = (e, label) => e.required || e.getAttribute('aria-required') === 'true' || /[*✱]\s*$|\(required\)/i.test(label) || /(^|[\s_-])required/i.test(question(e)?.className || '');
  const fields = [], groups = new Set();
  let n = 0;
  const add = (e, type, label, extra = {}) => {
    e.setAttribute('data-ap', ++n);
    fields.push({ n, type, label: label.slice(0, 600), key: `${type}:${e.name || e.id || label}`, required: isReq(e, label), options: [], named: !!(e.name || e.id), ...extra });
  };
  for (const e of document.querySelectorAll('input, select, textarea')) {
    const type = e.type;
    if (['hidden', 'submit', 'button', 'image', 'reset'].includes(type) || (type === 'search' && (e.getAttribute('role') !== 'combobox' || e.closest('header, nav') || /lang/i.test(e.name + e.id))) || /_(work|education)History_/.test(e.id) || e.disabled || /captcha/i.test(e.name + e.id)) continue;
    // Hidden helper fields and bot traps: people never see these, so never fill them.
    if (!['file', 'radio', 'checkbox'].includes(type) && (e.getAttribute('aria-hidden') === 'true' || e.closest('[aria-hidden="true"]') || e.tabIndex < 0)) continue;
    if (type === 'file') {
      let label = clean(`${own(e)} ${near(e)}`) || e.name || e.id;
      // Some upload boxes are named only by their button, such as "Add Cover Letter".
      if (!/resume|résumé|\bcv\b|cover/i.test(label + e.name)) for (let p = e.parentElement, i = 0; p && i < 5 && p.querySelectorAll('input[type=file]').length === 1; p = p.parentElement, i++) { const b = p.querySelector('button'); if (b && clean(b.textContent)) { label = `${label} ${clean(b.textContent)}`; break; } }
      add(e, 'file', label); continue;
    }
    if (type === 'radio' || type === 'checkbox') {
      const set = type === 'radio' && !e.name && e.closest('[role="radiogroup"], [class*="radio-group" i], fieldset');
      const same = e.name ? [...document.querySelectorAll(`input[type="${type}"][name="${CSS.escape(e.name)}"]`)] : set ? [...set.querySelectorAll('input[type=radio]')] : [e];
      if (type === 'checkbox' && same.length === 1) {
        // Yes/No button pairs often hide a checkbox behind them.
        const box = e.parentElement, btns = [...(box?.querySelectorAll('button') || [])].filter(b => /^(yes|no)$/i.test(clean(b.textContent)));
        if (btns.length === 2) { add(box, 'buttons', near(e) || near(box) || own(e), { key: `buttons:${e.name || e.id}`, options: btns.map(b => clean(b.textContent)) }); fields.at(-1).required = isReq(e, fields.at(-1).label); continue; }
        if (shown(e) || shown(e.closest('label') || e)) { const q = near(e), l = own(e); add(e, 'checkbox', q && l && q !== l ? `${q} - ${l}` : l || q, { options: ['yes'], key: `checkbox:${e.name || e.id}:${l}` }); fields.at(-1).required = e.required || e.getAttribute('aria-required') === 'true'; }
        continue;
      }
      const group = set || type + e.name;
      if (groups.has(group)) continue;
      groups.add(group);
      let box = e.parentElement;
      while (box && !same.every(x => box.contains(x))) box = box.parentElement;
      const legend = byIds(box?.closest('[role="radiogroup"],[role="group"]')?.getAttribute('aria-labelledby')) || clean(box?.closest('fieldset')?.querySelector('legend')?.textContent) || near(e) || near(box || e);
      same.forEach(x => x.setAttribute('data-ap-opt', clean(own(x) || x.value)));
      add(box, type === 'radio' ? 'radio' : 'checkboxes', legend, { key: `${type}:${e.name || legend}`, options: same.map(x => clean(own(x) || x.value)) });
      fields.at(-1).required = same.some(x => isReq(x, legend));
      continue;
    }
    if (!shown(e)) continue;
    const label = own(e) || near(e) || e.placeholder || e.name || '';
    if (e.tagName === 'SELECT') add(e, 'select', label, { options: [...e.options].filter(o => o.value).map(o => clean(o.textContent)) });
    else if (e.getAttribute('role') === 'combobox' || e.getAttribute('aria-haspopup') === 'listbox') add(e, 'combobox', label);
    else add(e, e.tagName === 'TEXTAREA' ? 'textarea' : type || 'text', label, { help: help(e) });
  }
  return fields;
}

async function findForm(page) {
  for (const frame of page.frames()) {
    const fields = await frame.evaluate(scan).catch(() => []);
    if (fields.some(f => f.type === 'file') && fields.some(f => /e-?mail/i.test(f.label + f.key))) return { frame, fields };
  }
  return null;
}

async function open(page, url) {
  const go = () => page.goto(applyUrl(url), { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await go().catch(async e => { if (page.isClosed()) throw e; await page.waitForTimeout(2000); await go(); }); // a page that breaks off once usually loads the second time
  for (let hop = 0; hop < 4; hop++) {
    for (let i = 0; i < 6; i++) { const f = await findForm(page); if (f) return f; await page.waitForTimeout(1000); }
    // No form here: follow the page's own Apply link, for example from a job board to the employer.
    const links = page.locator('a[href]:visible, button:visible').filter({ hasText: /^\s*(apply|apply now|apply for this (job|position|role)|apply on company (site|website)|apply without an account|apply as (a )?guest|continue as (a )?guest)\s*[→↗>]?\s*$/i });
    const here = page.url().split('#')[0];
    const all = await links.evaluateAll(els => els.map(e => e.tagName === 'A' ? e.href : ''));
    const i = all.findIndex(h => !/^(mailto|tel):/i.test(h) && (!h.startsWith('http') || h.split('#')[0] !== here));
    if (i < 0) return null;
    await rejectCookies(page);
    if (all[i].startsWith('http')) {
      if (isManualSite(all[i])) return null;
      await page.goto(applyUrl(all[i]), { waitUntil: 'domcontentloaded', timeout: 45_000 });
    } else {
      const tab = page.context().waitForEvent('page', { timeout: 5000 }).catch(() => null);
      if (!await links.nth(i).click({ timeout: 5000 }).then(() => true, () => false)) return null;
      const opened = await tab;
      if (opened) { await opened.waitForURL(/^http/, { timeout: 10_000 }).catch(() => {}); const to = opened.url(); await opened.close(); if (!/^http/.test(to) || isManualSite(to)) return null; await page.goto(applyUrl(to), { waitUntil: 'domcontentloaded', timeout: 45_000 }); }
    }
  }
  return null;
}

async function readOptions(page, { frame, fields }) {
  for (const f of fields.filter(f => f.type === 'combobox')) {
    await frame.locator(`[data-ap="${f.n}"]`).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
    f.options = (await frame.locator('.ant-select-item-option:visible, [role="option"]:visible:not(.ant-select-dropdown *)').allTextContents()).map(s => s.trim()).filter(Boolean).slice(0, 80);
    await page.keyboard.press('Escape');
  }
}

/** Email addresses on the page with the words around them, also those behind a button. Not the general ones in the header or footer. */
const emailsOn = page => within(page.evaluate(() => {
  const out = {}, general = e => e.closest('header, footer, nav, script, style');
  for (const a of document.querySelectorAll('a[href^="mailto:" i]')) {
    try { const u = new URL(a.href), to = decodeURIComponent(u.pathname); if (to && !general(a)) out[to] = `${a.textContent.trim()} ${u.searchParams.get('subject') || ''}`.trim().slice(0, 200); } catch { /* a broken link */ }
  }
  for (let w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), t; (t = w.nextNode());) {
    if (general(t.parentElement)) continue;
    for (const to of t.data.match(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi) || []) out[to] ??= t.parentElement.textContent.trim().slice(0, 200);
  }
  return Object.fromEntries(Object.entries(out).slice(0, 8));
}), {});

export async function readForm(url) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const form = await open(page, url);
    const title = await page.title(), body = await page.locator('body').innerText(), text = `${title}\n${body}`;
    if (!form) return { url: page.url(), fields: null, refused: isRefusal(title, body), text, emails: await emailsOn(page) };
    await readOptions(page, form);
    return { url: page.url(), fields: form.fields, text };
  } finally { await browser.close(); }
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const fold = s => s.normalize('NFKD').replace(/\p{M}/gu, '').trim().toLowerCase();
const REGIONS = { ab: 'alberta', bc: 'british columbia', mb: 'manitoba', nb: 'new brunswick', nl: 'newfoundland and labrador', ns: 'nova scotia', on: 'ontario', pe: 'prince edward island', qc: 'quebec', sk: 'saskatchewan', us: 'united states', usa: 'united states', can: 'canada' };
/** Picks "Montreal, Quebec, Canada" for "Montréal, QC, Canada". -1 when no option is clearly the same place. */
export function pickPlace(options, value) {
  const parts = s => s.split(',').map(p => REGIONS[fold(p)] || fold(p)), [city, ...rest] = parts(value);
  const hits = options.flatMap((o, i) => { const [c, ...r] = parts(o); return c === city && rest.every(p => r.includes(p)) ? [i] : []; });
  const home = hits.filter(i => parts(options[i]).includes('canada')); // a city on its own means the Canadian one
  return hits.length === 1 || (rest.length && hits.length) ? hits[0] : !rest.length && home.length === 1 ? home[0] : -1;
}
// Boxes for extra papers, such as "Additional Attachments", take the cover letter too. One that asks only for something else, such as a transcript, does not.
const EXTRA = /\b(additional|other|supporting|supplementa\w+|extra|optional|more)\b.{0,20}\b(attachments?|documents?|files?|materials?|uploads?)\b/i;
export const fileKind = f => { const t = `${f.label} ${f.key}`; return /cover/i.test(t) ? 'cover' : /resume|résumé|\bcv\b/i.test(t) ? 'resume' : EXTRA.test(t) ? 'cover' : null; };

// A frame that never finishes loading, such as a CAPTCHA, must not hold everything up.
const within = (promise, other, ms = 3000) => { let t; return Promise.race([promise.catch(() => other), new Promise(r => { t = setTimeout(r, ms, other); })]).finally(() => clearTimeout(t)); };
// Sites like Lever read the resume first (about 6 seconds) and lose it when submit is pressed before that.
async function uploaded(page, frame, wait = 45_000) {
  for (const end = Date.now() + wait; Date.now() < end; await page.waitForTimeout(500)) {
    const text = await within(frame.evaluate(() => document.body.innerText), '');
    if (!/\b(analy[sz]ing|uploading|parsing|processing)\b[^.\n]{0,30}(\.\.\.|…)/i.test(text)) return true;
  }
  return false;
}

const REJECT = /^\s*((reject|decline|refuse|deny)( all)?( (non-essential|optional|unnecessary))?( cookies)?|(use |accept )?(only )?(strictly )?(necessary|essential)( cookies)?( only)?|tout refuser|refuser( tout)?)\s*$/i;
/** Cookie pop-ups cover the form. Always the most private choice; never accepts. */
export async function rejectCookies(page, wait = 0) {
  const b = page.getByRole('button', { name: REJECT }).filter({ visible: true }).first();
  if (wait) await b.waitFor({ timeout: wait }).catch(() => {});
  if (await b.count()) { await b.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(800); }
}

/** Some sites give a question a new id on every visit. Finds its answer by the exact question text. When that text is there twice, by its place among them. */
export function matchAnswers(fields, saved, answers) {
  const out = { ...answers }, twins = (list, f) => list.filter(x => x.type === f.type && x.label === f.label);
  // rc_select_3 is only a running number, so the same one can be another question next time.
  const known = new Set(saved.map(f => f.key).filter(k => !/rc_select_\d+$/.test(k)));
  for (const f of fields) if (!known.has(f.key) && f.label) { const now = twins(fields, f), was = twins(saved, f); if (now.length === was.length) out[f.key] = answers[was[now.indexOf(f)].key] || ''; }
  return out;
}

/** Some sites (JazzHR) hide the upload box behind an "Attach resume" link. A file put in it is sent, but you would not see it in the window. */
async function showUpload(page, box) {
  const ignore = () => {}; page.on('filechooser', ignore); // so a link that opens the file window does not leave it on your screen
  await within(box.evaluate(e => {
    if (e.checkVisibility()) return;
    for (let p = e.parentElement; p && p.querySelectorAll('input[type=file]').length === 1; p = p.parentElement) {
      const link = [...p.querySelectorAll('a')].find(a => a.checkVisibility() && /^(#|javascript:|$)/i.test(a.getAttribute('href') || '') && /^(attach|upload)( (a|your))? (resume|résumé|cv|cover letter|file)( file)?$/i.test(a.textContent.trim()));
      if (link) return link.click();
    }
  }), null);
  await page.waitForTimeout(100); page.off('filechooser', ignore);
}

// Returns the required questions it could not fill. Never presses submit.
export async function fillForm(page, { frame, fields }, answers, files) {
  const at = f => frame.locator(`[data-ap="${f.n}"]`);
  // Some pages rebuild themselves after loading, and our marks are gone. Mark the boxes again and find each one by its key.
  const find = async f => {
    if (await at(f).count()) return;
    await page.waitForTimeout(1000);
    await frame.evaluate(() => document.querySelectorAll('[data-ap]').forEach(e => e.removeAttribute('data-ap')));
    const now = await frame.evaluate(scan), id = x => `${x.key}|${x.label}`;
    for (const x of fields) { const nth = fields.filter(y => id(y) === id(x)).indexOf(x), twins = now.filter(y => id(y) === id(x)); x.n = (twins[nth] || twins[0])?.n ?? -1; }
  };
  const given = f => answers[f.key]?.trim() || '';
  await rejectCookies(page, 2500);
  const missing = [];
  const attached = new Set();
  // Some pages have an extra "autofill from resume" slot, so real (required, named) slots go first.
  const slots = fields.filter(f => f.type === 'file').sort((a, b) => /cover/i.test(b.label + b.key) - /cover/i.test(a.label + a.key) || b.required - a.required || b.named - a.named); // a real cover letter box before an "additional documents" one
  for (const f of slots) {
    const file = files[fileKind(f)];
    if (file && !attached.has(file)) { await find(f); await showUpload(page, at(f)); if (!await at(f).setInputFiles(file, { timeout: 8000 }).then(() => true, () => false)) { if (f.required) missing.push(f.label); continue; } attached.add(file); await page.waitForTimeout(2500); if (!await uploaded(page, frame)) missing.push(`${f.label.slice(0, 40)} (the site is still uploading it)`); }
    else if (f.required && !attached.has(file)) missing.push(f.label);
  }
  if (files.resume && !attached.has(files.resume)) missing.push('Resume upload');
  // An optional country right before a phone box is its dialling code: no phone, no country.
  const dialCode = f => { const next = fields[fields.indexOf(f) + 1]; return !f.required && /^country( code)?$/i.test(f.label.trim()) && next?.type === 'tel' && !given(next); };
  for (const f of fields.filter(f => f.type !== 'file' && !dialCode(f))) {
    const v = given(f);
    try {
      if (!v) { if (f.required) missing.push(f.label); continue; }
      await find(f);
      if (f.type === 'select') await at(f).selectOption({ label: f.options.find(o => same(o, v)) ?? v }, { timeout: 5000 });
      else if (f.type === 'buttons') await at(f).getByRole('button', { name: v, exact: true }).click({ timeout: 5000 });
      else if (f.type === 'checkbox') { if (/^(yes|true)$/i.test(v)) await at(f).setChecked(true, { force: true, timeout: 5000 }); else if (f.required) missing.push(f.label); }
      else if (f.type === 'radio' || f.type === 'checkboxes') {
        for (const one of f.type === 'radio' ? [v] : v.split('\n')) {
          const i = await at(f).locator('[data-ap-opt]').evaluateAll((els, w) => els.findIndex(e => e.getAttribute('data-ap-opt').trim().toLowerCase() === w), one.trim().toLowerCase());
          if (i < 0) throw new Error('option not found');
          await at(f).locator('[data-ap-opt]').nth(i).setChecked(true, { force: true, timeout: 5000 });
        }
      } else if (f.type === 'combobox') {
        await at(f).click({ timeout: 5000 });
        // City boxes search as you type, and find nothing for "Montréal, QC, Canada".
        const place = !f.options.length && /location|city/i.test(f.label + f.key);
        if (await at(f).isEditable()) await at(f).fill((place ? v.split(',')[0] : v.replace(/^[^\p{L}\p{N}]*(\+\d+ )?(?=\p{L})/u, '')).slice(0, 60)); // "🇨🇦 +1 Canada" is found by "Canada"
        // some lists only open, you cannot type in them
        const opts = frame.locator('.ant-select-dropdown:visible').first().locator('.ant-select-item-option').or(frame.locator('[role="option"]:visible:not(.ant-select-dropdown *)'));
        await page.waitForTimeout(1200);
        const found = () => opts.first().waitFor({ timeout: 6000 }).then(() => true, () => false);
        if (place && !await found()) { await at(f).fill(''); await at(f).fill(v.split(',')[0]); await found(); }
        const texts = await opts.allTextContents();
        let i = texts.findIndex(t => same(t, v));
        const country = v.split(',').at(-1).trim();
        if (place && !texts.length && country !== v && !/city|town|ville\b/i.test(f.label)) { // "Location" can also mean the country you live in, "City" cannot
          await at(f).fill(''); await at(f).pressSequentially(country, { delay: 50 }); await found();
          const j = (await opts.allTextContents()).findIndex(t => same(t, country));
          if (j >= 0) { await opts.nth(j).click(); continue; }
        }
        if (i < 0 && place) i = pickPlace(texts, v);
        else if (i < 0 && !f.options.length) i = texts.findIndex(t => t.trim().toLowerCase().startsWith(v.split(',')[0].trim().toLowerCase()));
        if (i < 0) throw new Error('option not found');
        await opts.nth(i).click();
      } else if (await at(f).evaluate(e => e.matches('.location-input')).catch(() => false)) { // Lever empties the box unless a city is picked from its list
        await at(f).fill(''); await at(f).pressSequentially(v.split(',')[0], { delay: 50 });
        const opts = frame.locator('.dropdown-location:visible'); await opts.first().waitFor({ timeout: 8000 });
        const i = pickPlace(await opts.allTextContents(), v); if (i < 0) throw new Error('city not in the list');
        await opts.nth(i).click();
      } else {
        await at(f).fill(v, { timeout: 5000 });
        if (!await at(f).inputValue()) throw new Error('did not stick');
      }
    } catch { missing.push(f.label); }
  }
  return missing;
}

/** Goes to the first question that is still open, so you see it at once in the window. */
async function showMissing(frame, missing) {
  const fields = await within(frame.evaluate(scan), []), f = fields.find(f => missing.includes(f.label));
  if (f) await within(frame.locator(`[data-ap="${f.n}"]`).evaluate(e => {
    e.scrollIntoView({ block: 'center' }); e.style.outline = '3px solid #f59e0b'; e.style.outlineOffset = '3px';
    (e.matches('input, select, textarea') ? e : e.querySelector('input, select, textarea, button'))?.focus({ preventScroll: true });
  }), null);
}

const CAPTCHA = 'iframe[src*="hcaptcha.com"]:visible, iframe[src*="recaptcha/api2/bframe"]:visible, iframe[src*="recaptcha/api2/anchor"]:not([src*="size=invisible"]):visible, iframe[src*="challenges.cloudflare.com"]:visible';
const DONE = /thank(s| you) for (applying|your (application|submission))|application (has been |was |is )?(successfully )?(submitted|received)|we('ve| have) received your application/i;

const APPLIED = /(?<!\bif )\b(you(['’]ve| have)? already (applied|submitted an application)|already (have|received) (an|your) application)\b/i;
// The site refuses this email address.
const EMAIL_USED = /e-?mail( address)?\b.{0,40}\b(already|in use|been used|is taken)/i;
// One short sentence at a time: a page can hold one huge line, and searching that whole froze the program.
export const emailUsed = text => text.split(/[.!?\n]/).find(t => t.length < 500 && EMAIL_USED.test(t))?.trim();

// The site does not accept this window, such as Lever: "There was an error verifying your application".
const REFUSED = /error verifying your application|flagged as (possible |potential )?spam/i;

const SUBMITS = /^submit( (your )?application)?$|^(send|apply|apply now)$/i, NEXT = /^(next|continue|next (step|page)|(save|submit) (and|&) (continue|next))$/i;
// Which visible buttons match, by position.
async function buttonsLike(frame, what) {
  const all = frame.locator('button:visible, input[type=submit]:visible, input[type=button]:visible').filter({ visible: true });
  const names = await all.evaluateAll(els => els.map(e => e.disabled ? '' : (e.textContent || e.value || '').replace(/\s+/g, ' ').trim()));
  return names.flatMap((t, i) => what.test(t) ? [all.nth(i)] : []);
}
/** The buttons that can send the application. Those of another form, such as feedback or a newsletter, never count. */
async function submitsIn(frame) {
  const all = await buttonsLike(frame, SUBMITS);
  // The application is the form with the resume upload, or else the one with the most fields. Some sites use no form element at all.
  const where = await Promise.all(all.map(b => b.evaluate(e => {
    const count = new Map(); for (const f of document.querySelectorAll('[data-ap]')) { const o = f.closest('form'); count.set(o, (count.get(o) || 0) + (f.matches('input[type=file]') || f.querySelector('input[type=file]') ? 100 : 1)); }
    const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, mine = e.form || e.closest('form');
    return { ours: !!main && mine === main, loose: !mine, text: (e.textContent || e.value || '').replace(/\s+/g, ' ').trim() };
  })));
  const pick = test => all.filter((_, i) => test(where[i])), ours = pick(w => w.ours);
  // Inside the application form, "Submit" beats an "Apply" link. Outside any form only the full words do.
  const hits = ours.length ? ours : pick(w => w.loose), named = pick(w => ours.length ? w.ours && /^submit/i.test(w.text) : w.loose && /^submit (your )?application$/i.test(w.text));
  return named.length === 1 ? named : hits;
}
const idOf = f => `${f.key}|${f.label}`;
let windows = 0;

/** Opens a visible window, fills the form, and submits only when `submit` is true and nothing is left for a person. */
export async function apply({ url, saved = [], answers, files, submit, onState, waitForPerson = 60 * 60_000, picture, byHand = false, answerPage }) {
  const headless = !!process.env.AUTOPILOT_HEADLESS, browser = await chromium.launch({ headless, args: ['--window-size=1280,950', `--window-position=${(windows % 6) * 70},${(windows++ % 6) * 45}`] }); // each one a step aside, so none hides another
  let maySend = false; // true once we pressed submit or handed you the window
  try {
    const page = await browser.newPage(headless ? {} : { viewport: null }); // the page follows the window when you resize it
    const form = await open(page, url);
    if (form) answers = matchAnswers(form.fields, saved, answers);
    else { await browser.close(); return { status: 'manual', message: 'No form I can fill on this page. Use the link and your files.' }; }
    const text = async () => (await Promise.all(page.frames().map(f => within(f.evaluate(() => document.body?.innerText || ''), '')))).join('\n');
    const before = await text(), already = DONE.test(before);
    const missing = await fillForm(page, form, answers, files);
    const blocked = async () => (await Promise.all(page.frames().map(f => within(f.locator(CAPTCHA).evaluateAll(els => els.some(e => e.getBoundingClientRect().height > 40)), false)))).some(Boolean);
    await rejectCookies(page); // some appear late
    let why = missing.length ? `Not filled: ${missing.join('; ')}` : await blocked() ? 'The site shows a CAPTCHA' : '';
    if (byHand) why = why || 'Filled in. Check it';
    const next = await buttonsLike(form.frame, NEXT), pages = hasPages(page.url()) || (next.length === 1 && !(await buttonsLike(form.frame, SUBMITS)).length);
    if (!submit) return { status: 'practice', message: why || 'Practice run: everything filled, nothing sent.' };
    let pressed = false;
    if (pages) {
      return await walk({ page, form, missing, why, byHand, files, answerPage, onState, waitForPerson, text, before, already, started: () => { maySend = true; } });
    }
    if (!why) {
      const hits = await submitsIn(form.frame);
      if (hits.length !== 1) why = 'Could not tell which button submits';
      else { onState?.('submitting', 'Pressing submit'); pressed = maySend = true; await hits[0].click(); }
    }
    if (why) maySend = true;
    await showMissing(form.frame, missing);
    if (why) onState?.('your_turn', `${why}. Finish it in the open browser window, then press submit there.`);
    const until = Date.now() + (why ? waitForPerson : 25_000);
    let end = until, asked = !!why, refused = false;
    while (Date.now() < end) {
      if (page.isClosed() || !browser.isConnected()) break;
      if (!already && DONE.test(await text())) return { status: 'submitted', message: 'The site confirmed your application.' };
      if (!refused && REFUSED.test(await text()) && !REFUSED.test(before)) {
        refused = asked = true; end = Date.now() + waitForPerson;
        onState?.('your_turn', 'The site refused this window, so it did not take your application. Open the form in your own browser and copy the answers below.');
      }
      const used = pressed && emailUsed(await text());
      // It already has your application, so there is nothing left to send, and never with another address.
      if (!already && APPLIED.test(await text()) && !APPLIED.test(before)) return { status: 'submitted', message: `The site already has your application for this role. It says: "${(await text()).split(/[.!?\n]/).find(t => t.length < 500 && APPLIED.test(t))?.trim() || 'already applied'}"` };
      if (used && !before.includes(used)) return { status: 'email_used', message: used.slice(0, 200) };
      if (!asked && (await blocked() || Date.now() > until - 1000)) {
        asked = true; end = Date.now() + waitForPerson;
        if (picture) await page.screenshot({ path: picture, fullPage: true }).catch(() => {});
        const says = (await form.frame.locator('[role=alert]:visible, [aria-live=assertive]:visible, [class*=error i]:visible').allInnerTexts().catch(() => [])).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean)[0]?.slice(0, 200);
        const note = `I pressed submit but the site has not confirmed${says ? `. It says: "${says}"` : ''}`;
        onState?.('your_turn', `${note}. Check the open browser window for a CAPTCHA, code or error.`);
      }
      await new Promise(r => setTimeout(r, 1000));
    }
    return { status: 'unconfirmed', message: pressed ? 'Submit was pressed, but the site never confirmed. Check your email before trying again.' : 'The window closed before the site confirmed. Mark it applied if you sent it.' };
  } catch (e) {
    const problem = e.message.split('\n')[0].slice(0, 150);
    return maySend ? { status: 'unconfirmed', message: `The window stopped (${problem}). Check your email before trying again.` } : { status: 'ready', message: `I could not fill in the form, so nothing was sent (${problem}). Approve it again to retry.` };
  } finally {
    // Time to read what the site says before the window goes.
    if (maySend && !headless) await new Promise(r => { const t = setTimeout(r, 10_000); browser.once('disconnected', () => { clearTimeout(t); r(); }); if (!browser.isConnected()) r(); });
    await browser.close().catch(() => {});
  }
}

/** Forms with several pages: fills each new page and presses Next. The last Submit is always yours, and so is a page with a question it cannot answer. */
async function walk({ page, form, missing, why, byHand, files, answerPage, onState, waitForPerson, text, before, already, started }) {
  const { frame } = form, seen = new Set(form.fields.map(idOf));
  let n = 1, end = Date.now() + waitForPerson, waiting = 0, last = '', told = false;
  const yours = say => { waiting = 0; onState?.('your_turn', say); };
  // Page 1 was approved, a later page has only what is saved or known. Either way an open question stops it.
  const goOn = async (left, note) => {
    await showMissing(frame, left);
    if (left.length || note) return yours(`Page ${n}: ${left.length ? `answer ${left.map(l => `"${l.slice(0, 90)}"`).join('; ')}` : note}, then press Next in the browser window. I fill in the pages after it.`);
    const next = await buttonsLike(frame, NEXT);
    if (next.length !== 1) return yours(`Page ${n} is filled in. Check it and continue in the browser window.`);
    // Dayforce opens an empty job and school entry that blocks Next. Your resume has both, so close the ones still empty.
    for (const [box, first] of [['workHistory', 'title'], ['educationHistory', 'degreeName']]) {
      const e = frame.locator(`[id$="_${box}_0_${first}"]`);
      if (await e.count() && !await e.inputValue()) await frame.locator(`[test-id="${box}-cancel-button"]`).click({ timeout: 3000 }).catch(() => {});
    }
    started();
    const [press] = await buttonsLike(frame, NEXT); // looked up again: closing a box moves the buttons
    if (!press || !await press.click({ timeout: 8000 }).then(() => true, () => false)) return yours(`Page ${n} is filled in. Check it and press Next in the browser window.`);
    waiting = Date.now() + 20_000;
  };
  // Some boxes appear only after an answer, such as Province once the country is picked.
  const revealed = async () => {
    await page.waitForTimeout(1200);
    const fields = (await within(frame.evaluate(scan), [])).filter(f => !seen.has(idOf(f)));
    if (!fields.length) return [];
    fields.forEach(f => seen.add(idOf(f)));
    await readOptions(page, { frame, fields });
    return fillForm(page, { frame, fields }, await answerPage?.(fields) || {}, {});
  };
  started();
  missing = [...missing, ...await revealed()];
  await goOn(missing, byHand ? 'check it' : missing.length ? '' : why);
  while (Date.now() < end && !page.isClosed()) {
    await new Promise(r => setTimeout(r, 1000));
    const now = await text().catch(() => '');
    if (!already && DONE.test(now)) return { status: 'submitted', message: 'The site confirmed your application.' };
    if (!already && APPLIED.test(now) && !APPLIED.test(before)) return { status: 'submitted', message: 'The site already has your application for this role.' };
    const fields = await within(frame.evaluate(scan), []), id = fields.map(idOf).join('\n'), steady = id === last;
    last = id;
    if (fields.length && steady && !fields.some(f => seen.has(idOf(f)))) {
      n++; end = Date.now() + waitForPerson; waiting = 0; told = false;
      fields.forEach(f => seen.add(idOf(f)));
      onState?.('submitting', `Page ${n}: filling it in`);
      try {
        await readOptions(page, { frame, fields });
        const answers = await answerPage?.(fields) || {};
        const left = [...await fillForm(page, { frame, fields }, answers, fields.some(f => fileKind(f)) ? files : {}), ...await revealed()];
        told = left.length > 0;
        await goOn(left);
      } catch (e) { if (page.isClosed()) break; yours(`Page ${n}: I could not fill it in (${e.message.split('\n')[0].slice(0, 100)}). Fill it in and press Next in the browser window.`); }
    } else if (!told && steady && !(await buttonsLike(frame, NEXT).catch(() => [])).length && (await buttonsLike(frame, SUBMITS).catch(() => [])).length) { told = true; yours('Every page is filled in. Check it in the browser window, then press Submit there.'); }
    else if (waiting && Date.now() > waiting) yours(`Page ${n}: the site did not move on. Look for a red message in the browser window, fix it and press Next.`);
  }
  return { status: 'unconfirmed', message: 'The window closed before the site confirmed. Mark it applied if you sent it.' };
}
