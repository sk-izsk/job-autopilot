// Both run inside the page you clicked the extension on, so they can use nothing from outside themselves.

/** Opens each list once to see its choices, so an answer can be one of them. */
export async function readOptions(only) {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
  const listed = () => [...document.querySelectorAll('[role="option"], .ant-select-item-option')].filter(o => o.checkVisibility());
  for (const e of document.querySelectorAll('[data-ap][role="combobox"], [data-ap][aria-haspopup="listbox"]')) {
    if (e.matches('select') || !only.includes(Number(e.dataset.ap))) continue;
    for (const type of ['mousedown', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }));
    await wait(400);
    out[e.dataset.ap] = listed().map(o => o.textContent.trim()).filter(Boolean).slice(0, 80);
    e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    e.blur();
    await wait(100);
  }
  return out;
}

/** Fills what is still empty and never touches what you typed. Never presses a button that sends. Returns what is left for you. */
export async function fill(fields, answers, files) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const same = (a, b) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase();
  const fold = s => s.normalize('NFKD').replace(/\p{M}/gu, '').trim().toLowerCase();
  // The options that are clearly the city in your answer: "Montréal, QC, CAN" for "Montréal, QC, Canada", but not the Montréal in France.
  const placesIn = (all, v) => {
    const parts = s => s.split(',').map(p => ({ can: 'canada', usa: 'united states', us: 'united states' })[fold(p)] || fold(p)), [city, ...rest] = parts(v);
    return all.filter(o => { const [c, ...r] = parts(o.textContent); return c === city && (!rest.length || r.includes(rest.at(-1))); });
  };
  const tell = (e, ...types) => types.forEach(t => e.dispatchEvent(new Event(t, { bubbles: true })));
  // React only notices a value that is set past its own copy of the property.
  const set = (e, v) => { e.focus(); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, v); tell(e, 'input', 'change'); };
  const press = e => { for (const type of ['mousedown', 'mouseup']) e.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); e.click(); };
  const listed = () => [...document.querySelectorAll('[role="option"], .ant-select-item-option')].filter(o => o.checkVisibility());
  const until = async (test, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(150)) if (test()) return true; return false; };
  // "Please select" can have a value of its own, but it is not an answer.
  const shows = e => e.matches('select') ? (/^\W*(please )?(select|choose|pick)\b|^\W*$/i.test(e.selectedOptions[0]?.textContent || '') ? '' : e.value) : e.value?.trim() || e.closest('[class*="control" i], [class*="selector" i]')?.querySelector('[class*="single-value" i], [class*="singleValue"], [class*="multi-value" i], .ant-select-selection-item')?.textContent.trim() || '';

  const put = {
    async file(e, f) {
      if (e.files.length) return true;
      const { name, data } = files[f.key], bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), box = new DataTransfer();
      box.items.add(new File([bytes], name, { type: 'application/pdf' }));
      e.files = box.files; tell(e, 'input', 'change');
      await wait(1500);
      return true; // many sites empty the box again once they have taken the file
    },
    async select(e, f, v) {
      if (shows(e)) return true;
      const o = [...e.options].find(o => same(o.textContent, v));
      if (!o) return false;
      set(e, o.value);
      return until(() => e.value === o.value, 2000); // some forms put the old choice back for a moment, and then yours
    },
    buttons(e, f, v) {
      const all = [...e.querySelectorAll('button')];
      if (e.querySelector('input:checked, [aria-pressed="true"], [aria-checked="true"]')) return true;
      const b = all.find(b => same(b.textContent, v)); b?.click(); return !!b;
    },
    async checkbox(e, f, v) { if (!/^(yes|true)$/i.test(v)) return !f.required; if (!e.checked) e.click(); return until(() => e.checked, 1000); },
    async radio(e, f, v) {
      const all = [...e.querySelectorAll('[data-ap-opt]')];
      if (all.some(o => o.checked)) return true;
      const hits = v.split('\n').map(x => all.find(o => same(o.dataset.apOpt, x)));
      for (const o of hits) { o?.click(); await wait(50); }
      return until(() => hits.every(o => o?.checked), 1000);
    },
    async combobox(e, f, v) {
      if (shows(e)) return true;
      // City boxes search as you type, and find nothing for "Montréal, QC, Canada".
      const place = !f.options.length && /location|city/i.test(f.label + f.key), cities = () => place ? placesIn(listed(), v) : [];
      e.focus(); press(e); await wait(300);
      if (!e.readOnly && 'value' in e) set(e, place ? v.split(',')[0] : v.replace(/^[^\p{L}\p{N}]*(\+\d+ )?(?=\p{L})/u, '').slice(0, 60));
      await until(() => listed().length, 5000); await wait(500);
      const all = listed(), exact = all.find(o => same(o.textContent, v));
      const o = exact || (cities().length === 1 ? cities()[0] : null);
      if (o) { press(o); await wait(200); return true; }
      if ('value' in e && !e.readOnly) set(e, '');
      e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      return false;
    },
    async text(e, f, v) {
      if (e.value.trim()) return true;
      if (e.matches('.location-input')) { // Lever empties this one unless a city is picked from its list
        const found = () => [...document.querySelectorAll('.dropdown-location')].filter(o => o.checkVisibility());
        e.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v.split(',')[0]);
        for (const type of ['keydown', 'keyup']) e.dispatchEvent(new KeyboardEvent(type, { key: 'l', bubbles: true }));
        tell(e, 'input'); await until(() => found().length, 8000);
        const hits = placesIn(found(), v);
        if (hits.length === 1) { press(hits[0]); await wait(300); } else set(e, '');
        return !!e.value;
      }
      set(e, v); e.blur(); return until(() => !!e.value, 1000);
    },
  };
  put.checkboxes = put.radio; put.textarea = put.text;

  const left = []; let filled = 0;
  const isDone = e => e.matches('input[type=checkbox], input[type=radio]') ? e.checked : e.matches('input, select, textarea') ? !!(e.files?.length || shows(e)) : !!e.querySelector(':checked, [aria-pressed="true"]');
  // The resume first: some sites read it and fill boxes in themselves.
  for (const f of [...fields].sort((a, b) => (b.type === 'file') - (a.type === 'file'))) {
    const e = document.querySelector(`[data-ap="${f.n}"]`), v = answers[f.key]?.trim(), has = f.type === 'file' ? files[f.key] : v;
    if (!e) continue;
    let ok = false;
    if (has) { const before = isDone(e); try { ok = await (put[f.type] || put.text)(e, f, v); } catch { /* left for you */ } if (ok && !before) filled++; }
    else ok = isDone(e);
    if (!ok && (has || f.required)) left.push({ label: f.label, n: f.n });
  }
  for (const { n } of left) { const e = document.querySelector(`[data-ap="${n}"]`); e.style.outline = '3px solid #f59e0b'; e.style.outlineOffset = '3px'; e.addEventListener('input', () => { e.style.outline = ''; }, { once: true }); }
  document.querySelector(`[data-ap="${left[0]?.n}"]`)?.scrollIntoView({ block: 'center' });
  return { filled, left: left.map(l => l.label) };
}
