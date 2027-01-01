// Used by the program (form.mjs) and by the browser extension, so both see the same questions.
// Runs inside the page: lists the fields and marks each with data-ap so we can find it again.
export function scan() {
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  // What a label says to a person: not its hidden messages ("No location found"), and not the choices of a list inside it.
  const said = l => {
    if (!l) return '';
    let out = '', last = null;
    for (let w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT), t; (t = w.nextNode());) {
      const p = t.parentElement;
      if (!t.data.trim() && p === last) { out += ' '; continue; }
      if (p.closest('select, script, style, button, [role=listbox]') || !p.checkVisibility()) continue;
      out += (last && p !== last ? ' ' : '') + t.data; last = p;
    }
    return clean(out) || clean(l.textContent);
  };
  const byIds = ids => clean((ids || '').split(/\s+/).map(i => document.getElementById(i)?.textContent || '').join(' '));
  const own = e => clean(byIds(e.getAttribute('aria-labelledby')) || (e.id && said(document.querySelector(`label[for="${CSS.escape(e.id)}"]`))) || said(e.closest('label')) || e.getAttribute('aria-label'));
  const INPUTS = 'input:not([type=hidden]):not([aria-hidden=true]), select, textarea';
  // A label of another box that you can see is not the question of this one.
  const others = (l, e) => { const x = l.htmlFor && document.getElementById(l.htmlFor); return !!x && x !== e && !e.contains(x) && x.matches('input, select, textarea') && shown(x); };
  const isLabelOf = (l, e) => !others(l, e) && !e.contains(l) && !l.contains(e) && !l.querySelector('input') && !(l.htmlFor && /^(radio|checkbox)$/.test(document.getElementById(l.htmlFor)?.type));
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
  const near = e => said(question(e));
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
