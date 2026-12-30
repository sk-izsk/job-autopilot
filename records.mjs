// What you applied to (a spreadsheet), the form answers you gave, and how many went to each site today.
import { readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { config, DATA, db } from './lib.mjs';

// ---------- spreadsheet ----------
export const SHEET = join(DATA, 'Applications.csv');
export const OUTCOMES = ['', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
export const localDay = (iso, plus = 0) => { const d = new Date(iso); d.setDate(d.getDate() + plus); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
// Company and job names come from the web: a leading = + - @ would run as a formula in Excel.
const plain = v => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return /^[=+\-@]/.test(s) ? `'${s}` : s; };
const cell = v => `"${plain(v).replaceAll('"', '""')}"`;
/** Writes the file and returns the same list with tabs, which is what a spreadsheet takes from the clipboard. */
export function writeSheet() {
  const rows = db.prepare('SELECT * FROM jobs WHERE applied_at IS NOT NULL ORDER BY applied_at DESC').all().map(j => [
    j.company, j.title, j.outcome || 'Applied', localDay(j.applied_at), j.outcome ? '' : localDay(j.applied_at, 7), j.score, j.location, j.source, j.email_status === 'sent' ? 'Yes' : '', j.url]);
  const all = [['Company', 'Role', 'Status', 'Date applied', 'Follow up on', 'Score', 'Location', 'Found in', 'Recruiter emailed', 'Link'], ...rows];
  writeFileSync(SHEET, `\uFEFF${all.map(r => r.map(cell).join(',')).join('\r\n')}\r\n`); // the BOM keeps é readable in Excel
  return all.map(r => r.map(v => plain(v).replace(/^"/, "'\"")).join('\t')).join('\n');
}

// ---------- form answers ----------
const ANSWERS = join(DATA, 'form-answers.json');
const load = () => existsSync(ANSWERS) ? JSON.parse(readFileSync(ANSWERS, 'utf8')) : {};
const keyOf = f => f.label.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// The right answer can change with the country, employer or role, so these are shown but never filled in for you.
const ASK_EACH_TIME = /sponsor|visa|work permit|authori[sz]|eligib|legal|citizen|resident|export|government|clearance|salary|compensation|pay (range|expect)|relocat|commut|on.?site|hybrid|previous|former|ever (been|work)|employed by|worked (for|at)|relative|certif|agree|consent|acknowledg|criminal|convict|years|experience/i;
const usable = f => !['file', 'textarea', 'checkbox'].includes(f.type) && keyOf(f).length > 2;

// Given out only when the form makes them mandatory. The first pattern matches the line in my-answers.md, the second the form question.
const PRIVATE = [[/^- phone/i, /phone|mobile|\bcell\b|\btel\b/i], [/^- preferred pronouns/i, /pronoun/i], [/^- full mailing address/i, /(?<!e-?mail )(?<!web )address|street|postal|postcode|\bzip\b/i]];
/** my-answers.md without the private lines this form does not require. */
export const answersFor = (text, fields) => text.split('\n').filter(l => { if (/^- voluntary/i.test(l)) return false; const p = PRIVATE.find(([line]) => line.test(l)); return !p || fields.some(f => f.required && p[1].test(f.label)); }).join('\n');
// Voluntary questions, answered here and never shown to the AI. Each: the line in my-answers.md, the form question, and how forms word each answer.
const DECLINE = /prefer not|decline|(don.?t|do not) (wish|want) to|choose not|rather not|not to (answer|say|disclose)/i, YES_NO = { yes: [/^yes\b/i], no: [/^no\b/i] };
const VOLUNTARY = [
  ['transgender', /transgender/i, YES_NO],
  ['lgbtq', /lgbt|2s\+/i, YES_NO],
  ['sexual orientation', /sexual orientation/i, { straight: [/^(?!.*\bnot\b).*(heterosexual|straight)/i], gay: [/^gay\b/i], lesbian: [/^lesbian\b/i, /gay.*lesbian/i], bisexual: [/^bisexual\b/i], asexual: [/^asexual\b/i] }],
  ['veteran', /veteran|military|armed forces/i, { no: [/not a (protected )?veteran/i, /^no\b/i] }],
  ['disability', /disabilit/i, YES_NO],
  ['hispanic', /hispanic|latin[oax]\b/i, YES_NO],
  ['gender', /\bgender\b|\bsex\b/i, { male: [/^(cis(gender)? )?(male|man)\b/i], female: [/^(cis(gender)? )?(female|woman)\b/i], 'non-binary': [/^non.?binary/i] }],
  // "American Indian" is a different answer from Indian.
  ['ethnicity', /\brace\b|racial|ethnic/i, {
    'south asian': [/^(?!.*(american|native|alaska)).*\b(south asian|indian)\b/i, /^asian\b/i], 'east asian': [/\beast asian/i, /^asian\b/i], 'southeast asian': [/southeast asian/i, /^asian\b/i],
    black: [/\bblack\b/i], white: [/\bwhite\b|caucasian/i], 'middle eastern': [/middle eastern/i], indigenous: [/indigenous|first nations|american indian/i] }],
];
const EQUITY = /^(fe)?male$|^(wo)?man$|employment equity|self.identif|indigenous|raciali[sz]ed|designated group|visible minorit/i;
const AGE = /\b(current|your) age\b|\bage (range|group|bracket)\b|how old are you|^age\W*$/i;
/** The choice your age falls in: "Under 30", "30-39", "60 or older". */
export function ageChoice(options, age) {
  return options.find(o => {
    const [a, b] = (o.match(/\d+/g) || []).map(Number);
    if (a === undefined || DECLINE.test(o)) return false;
    if (b !== undefined) return age >= a && age <= b;
    return /under|below|younger|less than|^</i.test(o) ? age < a || (/or (under|below|younger)/i.test(o) && age === a) : /\+|over|above|older|more than/i.test(o) ? age > a || (age === a && !/^(over|above|older than|more than)/i.test(o.trim())) : age === a;
  });
}
const ADULT = /\b(18|eighteen) (years|or (older|over))|(at least|over) (18|eighteen)\b/i;
/** Your saved answer, required or not. Without one, an optional question stays empty and a required one gets "prefer not to answer". */
export function voluntary(fields, answers, text) {
  const mine = Object.fromEntries([...text.matchAll(/^- voluntary, ([^:(]+?)\s*(\([^)]*\))?:[ \t]*(.+)$/gim)].map(m => [m[1].toLowerCase(), m[3].trim()])), out = { ...answers };
  const held = new Set([...text.matchAll(/^- voluntary, ([^:(]+?)\s*\(only if required\):/gim)].map(m => m[1].toLowerCase())), ticked = new Set();
  const blank = why => ({ value: '', why }), decline = f => { const o = f.required && f.options?.find(o => DECLINE.test(o)); return o ? { value: o, why: '' } : blank(''); };
  // Longer voluntary questions, such as Canada's Employment Equity ones.
  for (const f of fields) if (!f.required && f.type !== 'file' && EQUITY.test(f.label)) out[f.key] = decline(f);
  // One tick box per choice, such as "Which ethnicity? - Asian": ticks yours and clears the others.
  const boxes = fields.filter(f => f.type === 'checkbox' && f.label.includes(' - ')).map(f => ({ f, q: f.label.slice(0, f.label.lastIndexOf(' - ')), o: f.label.slice(f.label.lastIndexOf(' - ') + 3).trim() }));
  for (const q of new Set(boxes.map(b => b.q))) {
    const hit = VOLUNTARY.find(([, x]) => x.test(q)), set = boxes.filter(b => b.q === q), said = hit && mine[hit[0]]?.toLowerCase();
    if (!said || (held.has(hit[0]) && !set.some(b => b.f.required))) continue;
    const real = (hit[2][said] || []).map(w => set.find(b => !DECLINE.test(b.o) && w.test(b.o))).find(Boolean);
    if (!real) continue;
    for (const b of set) out[b.f.key] = blank('');
    out[real.f.key] = { value: 'yes', why: '' }; ticked.add(q);
  }
  for (const f of fields.filter(f => f.type !== 'file' && f.type !== 'checkbox' && f.options?.length)) {
    if (ADULT.test(f.label) && mine['18 or older']) { const o = f.options.find(o => new RegExp(`^${mine['18 or older']}\\b`, 'i').test(o)); if (o) out[f.key] = { value: o, why: '' }; continue; }
    if (AGE.test(f.label) && Number(mine.age)) { const o = ageChoice(f.options, Number(mine.age)); if (o) { out[f.key] = { value: o, why: '' }; continue; } }
    const hit = f.label.length < 300 && !/accommodat|experience|spouse|clearance/i.test(f.label) && VOLUNTARY.find(([, q]) => q.test(f.label));
    if (!hit) continue;
    const no = f.options.find(o => DECLINE.test(o)), said = mine[hit[0]]?.toLowerCase();
    if (ticked.has(f.label)) { out[f.key] = blank(''); continue; } // the "prefer not to answer" box of a question answered above
    if ((!f.required && held.has(hit[0])) || !said || DECLINE.test(said)) { out[f.key] = no && f.required ? { value: no, why: '' } : blank(f.required ? 'Voluntary question with no way to decline. Choose it yourself.' : ''); continue; }
    const real = (hit[2][said] || []).map(w => f.options.find(o => !DECLINE.test(o) && w.test(o))).find(Boolean);
    out[f.key] = real ? { value: real, why: '' } : !f.required ? decline(f) : blank('None of the choices clearly matches your saved answer. Choose it yourself.');
  }
  for (const f of fields) if (AGE.test(f.label) && !f.options?.length && ['text', 'number'].includes(f.type) && f.label.length < 60 && Number(mine.age)) out[f.key] = { value: mine.age, why: '' };
  // The AI may pick it too, for example for your age.
  for (const f of fields) if (!f.required && f.options?.length && DECLINE.test(out[f.key]?.value || '')) out[f.key] = blank('');
  return out;
}
/** Which private details ended up in a document, where they never belong. */
export const leaked = (text, doc) => { const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''); return text.split('\n').filter(l => /^- (phone|full mailing)/i.test(l)).some(l => { const v = l.slice(l.indexOf(':') + 1).split(',')[0], n = flat(v).replace(/^1(?=\d{10}$)/, ''); return n.length > 6 && flat(doc).includes(n); }); };

/** Saves what you typed or corrected yourself, not what the AI already had right. */
export function rememberAnswers(fields, proposed, given, job) {
  const saved = load();
  for (const f of fields.filter(usable)) {
    const now = given[f.key]?.trim() || '', before = proposed[f.key]?.value?.trim() || '';
    if (now === before) continue;
    if (now && now.length <= 200) saved[keyOf(f)] = { answer: now, from: [job.company, job.location].filter(Boolean).join(', '), on: localDay(Date.now()) };
    else delete saved[keyOf(f)];
  }
  writeFileSync(`${ANSWERS}.new`, JSON.stringify(saved, null, 1), { mode: 0o600 }); renameSync(`${ANSWERS}.new`, ANSWERS);
}
/** Adds saved answers to a form's proposed answers. Sensitive ones come back as `last`, a suggestion you have to click. */
export function recallAnswers(fields, answers) {
  const saved = load(), out = { ...answers };
  for (const f of fields.filter(usable)) {
    const s = saved[keyOf(f)];
    if (!s) continue;
    const option = f.options.length ? s.answer.split('\n').every(a => f.options.some(o => o.toLowerCase() === a.toLowerCase())) : true;
    if (!option) continue;
    out[f.key] = ASK_EACH_TIME.test(f.label) ? { value: out[f.key]?.value || '', why: out[f.key]?.why || '', last: s } : { value: s.answer, why: '' };
  }
  for (const f of fields) if (!f.required && PRIVATE.some(([, q]) => q.test(f.label))) out[f.key] = { value: '', why: 'Optional, so left out' };
  return out;
}

// ---------- backup emails ----------
/** The next address to try: down the list, then name+1@, name+2@ of the last one. */
export function nextEmail(list, current) {
  const at = list.findIndex(e => e.toLowerCase() === current.toLowerCase()), [name, host] = list.at(-1).split('@');
  if (at >= 0 && at < list.length - 1) return list[at + 1];
  const [, n] = current.toLowerCase().startsWith(`${name}+`.toLowerCase()) && /\+(\d+)@/.exec(current) || [];
  return at < 0 && !n ? list[0] : `${name}+${Number(n || 0) + 1}@${host}`;
}
/** Puts the next address in every email box of the form. Returns it, or null when the form has no email box. */
export function swapEmail(fields, answers, list) {
  const boxes = fields.filter(f => /e-?mail/i.test(f.label + f.key) && /^\S+@\S+$/.test(answers[f.key]?.value?.trim() || ''));
  if (!boxes.length || !list?.length) return null;
  const old = answers[boxes[0].key].value.trim(), next = nextEmail(list, old);
  for (const f of boxes) if (answers[f.key].value.trim() === old) answers[f.key] = { value: next, why: '' };
  return next;
}

// ---------- daily limit ----------
db.exec('CREATE TABLE IF NOT EXISTS sends(site TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP)');
/** greenhouse.io for job-boards.greenhouse.io, so every company on one system counts together. */
export function siteOf(url) {
  const p = new URL(url).hostname.split('.');
  return p.slice(p.length > 2 && p.at(-1).length === 2 && p.at(-2).length <= 3 ? -3 : -2).join('.');
}
export function takeSlot(url) {
  const site = siteOf(url), n = db.prepare(`SELECT count(*) n FROM sends WHERE site=? AND date(at,'localtime')=date('now','localtime')`).get(site).n;
  if (n >= config.dailyLimitPerSite) throw new Error(`${n} applications already went to ${site} today, which is your daily limit. Approve this one tomorrow.`);
  db.prepare('INSERT INTO sends(site) VALUES(?)').run(site);
}
