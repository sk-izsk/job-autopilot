const $ = id => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }), key = `state ${tab.id}`;
let jobs = [];

function show(state) {
  $('text').textContent = state?.text || '';
  $('fill').disabled = !!state?.busy;
  $('stop').hidden = !state?.watching;
  $('inside').hidden = !state?.inside;
  $('inside').onclick = async () => { await chrome.storage.session.remove(key); await chrome.tabs.update(tab.id, { url: state.inside }); close(); };
  $('left').hidden = !state?.left?.length;
  $('list').replaceChildren(...(state?.left || []).map(l => Object.assign(document.createElement('li'), { textContent: l.slice(0, 120) })));
}
function describe() {
  const job = jobs.find(j => String(j.id) === $('job').value);
  $('title').textContent = job ? [job.title, job.company].filter(Boolean).join(' at ') : $('job').value ? 'Only my basic details' : 'Which job is this?';
  $('about').textContent = !job ? ($('job').value ? 'No resume is attached and no answers are kept.' : 'I do not know this address, so please choose.')
    : job.applied ? `Careful: you already applied on ${job.applied}.` : job.ready ? 'With the resume and answers written for it.' : 'Nothing is written for this job yet, so no resume is attached.';
  $('fill').disabled = !$('job').value;
}
async function look() {
  const { code } = await chrome.storage.local.get('code');
  $('connect').hidden = !!code; $('main').hidden = true;
  if (!code) return;
  if (!/^https?:/.test(tab.url || '')) return show({ text: 'Open the application page first, then click me there.' });
  const r = await chrome.runtime.sendMessage({ what: 'look', tab: tab.id, url: tab.url });
  if (r.error) { $('connect').hidden = r.code !== 403; return show({ text: r.error }); }
  jobs = r.job ? [r.job, ...r.choices.filter(j => j.id !== r.job.id)] : r.choices;
  const option = j => new Option([j.company, j.title].filter(Boolean).join(': ').slice(0, 80), j.id), group = (label, list) => list.length ? [Object.assign(document.createElement('optgroup'), { label })].map(g => { g.append(...list.map(option)); return g; }) : [];
  // Short at first: this company and today. Older ones only when you ask.
  const list = (all, chosen) => {
    const rest = r.choices.filter(j => j.id !== r.job?.id), near = rest.filter(j => j.near), today = rest.filter(j => !j.near && j.day === r.today), old = rest.filter(j => !j.near && j.day !== r.today);
    $('job').replaceChildren(...(r.job ? [option(r.job)] : [new Option('Choose a job...', '')]), ...group('This company', near), ...group('Today', today),
      ...(all ? [...Map.groupBy(old, j => j.day)].flatMap(([day, jobs]) => group(new Date(`${day}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' }), jobs)) : old.length ? [new Option(`Show ${old.length} older...`, 'older')] : []), new Option('Not in my list: basic details only', 'none'));
    if (chosen !== undefined) $('job').value = chosen;
  };
  list(false); $('pick').hidden = !!r.job; $('other').hidden = !r.job;
  $('other').onclick = () => { $('pick').hidden = false; $('other').hidden = true; $('job').focus(); };
  $('job').onchange = () => { if ($('job').value === 'older') { list(true, r.job ? String(r.job.id) : ''); $('job').focus(); try { $('job').showPicker(); } catch { /* it opens with a click */ } } describe(); };
  $('main').hidden = false; describe();
  const state = (await chrome.storage.session.get(key))[key];
  // The browser can stop an extension halfway. Then you can simply start again.
  if (state?.busy && Date.now() - state.at > 60_000) return show({ text: 'That stopped halfway. Try again.' });
  if (state) { show(state); $('fill').disabled ||= !$('job').value; }
}
$('stop').onclick = () => chrome.runtime.sendMessage({ what: 'stop', tab: tab.id });
$('fill').onclick = () => { const v = $('job').value; show({ busy: true, text: 'Starting...' }); chrome.runtime.sendMessage({ what: 'run', tab: tab.id, id: v === 'none' ? null : Number(v) }); };
$('connect').onsubmit = async e => { e.preventDefault(); await chrome.storage.local.set({ code: $('code').value.trim() }); show(); look(); };
chrome.storage.session.onChanged.addListener(c => { if (c[key]) show(c[key].newValue); });
look();
