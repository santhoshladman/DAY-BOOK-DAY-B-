const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toLocaleDateString('en-CA');
const F = (k, l, t = 'text', req = 0, opts) => ({ k, l, t, req, opts });
const money = [F('title','Title','text',1), F('amount','Amount','number',1), F('date','Date','date',1), F('category','Category')];
const TYPES = {
  task: ['Task', [F('title','Title','text',1), F('desc','Description','textarea'), F('date','Due date','date'), F('priority','Priority','select',0,['Medium','High','Low']), F('category','Category')]],
  expense: ['Expense', [...money, F('method','Payment method','select',0,['UPI','Cash','Card','Bank']), F('desc','Description','textarea')]],
  income: ['Income', [...money, F('desc','Description','textarea')]],
  goal: ['Savings goal', [F('title','Goal name','text',1), F('amount','Target amount','number',1), F('date','Target date','date')]],
  note: ['Note', [F('title','Title','text',1), F('desc','Note','textarea'), F('category','Category'), F('pin','Pin to top','select',0,['No','Yes'])]],
  diary: ['Diary entry', [F('date','Date','date',1), F('title','Title','text',1), F('desc','Entry','textarea',1)]]
};
let data = [], view = 'home', filter = 'All', query = '';
const of = t => data.filter(r => r.type === t);
const cfg = () => data.find(r => r.id === 'settings') || { id: 'settings', type: 'settings', opening: 0, currency: 'INR', theme: 'light', dateFmt: 'en-IN' };
const paise = list => list.reduce((s, r) => s + Math.round(r.amount * 100), 0);
const fmt = p => new Intl.NumberFormat('en-IN', { style: 'currency', currency: cfg().currency }).format(p / 100);
const day = d => d ? new Date(d + 'T00:00').toLocaleDateString(cfg().dateFmt) : '';
const saved = id => paise(of('move').filter(m => m.goal === id));
// Savings moves are transfers, never income or expense
const balance = () => Math.round(cfg().opening * 100) + paise(of('income')) - paise(of('expense')) - paise(of('move'));
function toast(m) { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t.h); t.h = setTimeout(() => t.style.display = 'none', 3000); }
async function save(puts, dels, clear, msg = 'Saved') {
  try {
    await DB.write(puts, dels, clear);
    data = await DB.all(); render(); toast(msg); return true;
  } catch (e) { toast('Not saved. Check phone storage and try again.'); return false; }
}
const stamp = r => ({ ...r, id: r.id || crypto.randomUUID(), createdAt: r.createdAt || Date.now(), updatedAt: Date.now() });

function item(r) {
  const isMoney = ['income','expense','move'].includes(r.type);
  const title = r.type === 'move' ? `${r.amount > 0 ? 'Saved to' : 'Withdrawn from'} ${data.find(g => g.id === r.goal)?.title || 'goal'}` : r.title;
  return `<div class="card row">${r.type === 'task' ? `<input type="checkbox" aria-label="Done" data-act="done" data-id="${r.id}" ${r.done ? 'checked' : ''}>` : ''}
  <div class="grow" ${r.type === 'move' ? '' : `data-act="edit" data-id="${r.id}"`}>
  <b>${r.pin === 'Yes' ? '📌 ' : ''}${esc(title)}</b><br><small>${esc([TYPES[r.type]?.[0] || 'Transfer', day(r.date), r.priority, r.category, r.method].filter(Boolean).join(', '))}</small></div>
  ${isMoney ? `<b>${fmt(paise([r]) * (r.type === 'expense' ? -1 : 1))}</b>` : ''}<button data-act="del" data-id="${r.id}" aria-label="Delete">✕</button></div>`;
}
const list = a => a.map(item).join('') || '<p class="mut">Nothing here yet. Tap Create to add something.</p>';
const newest = a => [...a].sort((x, y) => (y.date || '').localeCompare(x.date || '') || y.createdAt - x.createdAt);
function goals() {
  return of('goal').map(g => {
    const s = saved(g.id), t = paise([g]), pct = Math.min(100, Math.floor(s / t * 100));
    return `<div class="card"><div class="row"><b class="grow">${esc(g.title)}</b><button data-act="edit" data-id="${g.id}">Edit</button><button data-act="del" data-id="${g.id}" aria-label="Delete">✕</button></div>
    <progress max="100" value="${pct}"></progress><small>${fmt(s)} of ${fmt(t)} (${pct}%), ${fmt(Math.max(0, t - s))} left${g.date ? ', by ' + day(g.date) : ''}</small>
    <div class="row"><button class="pri grow" data-act="add" data-id="${g.id}">Add money</button><button class="grow" data-act="take" data-id="${g.id}">Withdraw</button></div></div>`;
  }).join('') || '<p class="mut">No goals yet. Create a savings goal.</p>';
}
const stats = () => `<div class="card hero" data-act="go" data-id="money">Available balance<b>${fmt(balance())}</b></div>
<div class="grid">${[['Income', paise(of('income'))], ['Expenses', paise(of('expense'))], ['Savings', paise(of('move'))]].map(([l, v]) => `<div class="card" data-act="go" data-id="money"><small>${l}</small><br><b>${fmt(v)}</b></div>`).join('')}
<div class="card" data-act="go" data-id="library"><small>Tasks done</small><br><b>${of('task').filter(t => t.done).length} of ${of('task').length}</b></div></div>`;

function results() {
  const q = query.toLowerCase(), t = today();
  let a = data.filter(r => TYPES[r.type]);
  if (q) a = a.filter(r => [r.title, r.desc, r.category].join(' ').toLowerCase().includes(q));
  const f = { All: () => true, Today: r => r.type === 'task' && !r.done && r.date === t, Upcoming: r => r.type === 'task' && !r.done && r.date > t,
    Overdue: r => r.type === 'task' && !r.done && r.date && r.date < t, Done: r => r.done, Tasks: r => r.type === 'task', Notes: r => r.type === 'note', Diary: r => r.type === 'diary' };
  return list(newest(a.filter(f[filter])).sort((x, y) => (y.pin === 'Yes') - (x.pin === 'Yes')));
}
const VIEWS = {
  home: () => { const h = new Date().getHours(), t = today();
    return `<h1>Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}</h1><small>${new Date().toLocaleDateString(cfg().dateFmt, { dateStyle: 'full' })}</small>${stats()}
    <h2>Today and overdue</h2>${list(of('task').filter(r => !r.done && r.date && r.date <= t))}<h2>Goals</h2>${goals()}`; },
  money: () => `<h1>Money</h1>${stats()}<h2>Savings and goals</h2>${goals()}<h2>History</h2>${list(newest(data.filter(r => ['income','expense','move'].includes(r.type))))}`,
  create: () => `<h1>Create</h1><div class="grid">${Object.entries(TYPES).map(([k, v]) => `<button data-act="new" data-id="${k}">${v[0]}</button>`).join('')}</div>`,
  library: () => `<h1>Library</h1><input id="q" class="wide" type="search" placeholder="Search everything" value="${esc(query)}">
    <div class="chips">${['All','Tasks','Today','Upcoming','Overdue','Done','Notes','Diary'].map(f => `<button data-act="filter" data-id="${f}" class="${f === filter ? 'on' : ''}">${f}</button>`).join('')}</div><div id="res">${results()}</div>`,
  profile: () => { const c = cfg(), sel = (k, l, o) => `<label>${l}<select data-set="${k}">${o.map(([v, n]) => `<option value="${v}" ${c[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<h1>Profile</h1><div class="card"><label>Your name<input data-set="name" value="${esc(c.name)}"></label>
    <label>Opening balance<input data-set="opening" type="number" step="0.01" value="${c.opening}"></label>
    ${sel('currency','Currency',[['INR','₹ INR'],['USD','$ USD'],['EUR','€ EUR'],['GBP','£ GBP']])}${sel('dateFmt','Date format',[['en-IN','Day/month/year'],['en-US','Month/day/year'],['en-CA','Year-month-day']])}${sel('theme','Theme',[['light','Light'],['dark','Dark']])}</div>
    <h2>Your data</h2><button class="pri wide" data-act="backup">Export backup</button><label>Restore from backup<input type="file" id="file" accept=".json"></label><button class="wide" data-act="wipe">Clear all data</button>
    <p class="mut">Data lives only on this phone. Clearing browser data or uninstalling can erase it, so export a backup often. Backup files are not encrypted.</p><p class="mut">Daybook 0.1</p>`; }
};
function render() {
  document.documentElement.dataset.theme = cfg().theme;
  $('#view').innerHTML = VIEWS[view]();
  $('#nav').innerHTML = [['home','🏠','Home'],['money','💰','Money'],['create','➕','Create'],['library','📚','Library'],['profile','👤','Profile']]
    .map(([v, i, l]) => `<button data-act="go" data-id="${v}" class="${v === view ? 'on' : ''}">${i}<br>${l}</button>`).join('');
}
function dialog(title, fields, values, onSave) {
  const d = $('#dlg');
  d.innerHTML = `<form><h2>${title}</h2>${fields.map(f => {
    const v = esc(values[f.k] ?? (f.k === 'date' && f.req ? today() : ''));
    const a = `name="${f.k}" ${f.req ? 'required' : ''}`;
    return `<label>${f.l}${f.t === 'textarea' ? `<textarea ${a} rows="4">${v}</textarea>` : f.t === 'select' ? `<select ${a}>${f.opts.map(o => `<option ${o === values[f.k] ? 'selected' : ''}>${o}</option>`).join('')}</select>` : `<input ${a} type="${f.t}" value="${v}" ${f.t === 'number' ? 'min="0.01" step="0.01" inputmode="decimal"' : ''}>`}</label>`;
  }).join('')}<div class="row"><button type="button" class="grow" data-act="close">Cancel</button><button class="pri grow">Save</button></div></form>`;
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const o = Object.fromEntries(new FormData(e.target));
    for (const f of fields) {
      if (typeof o[f.k] === 'string') o[f.k] = o[f.k].trim();
      if (f.req && !o[f.k]) return toast(`${f.l} is required`);
      if (f.t === 'number') o[f.k] = Math.round(o[f.k] * 100) / 100;
    }
    const b = e.submitter; b.disabled = true; // blocks double taps
    if (await onSave(o) !== false) d.close(); else b.disabled = false;
  };
  d.showModal();
}
const edit = (type, r = {}) => dialog(TYPES[type][0], TYPES[type][1], r, o => save([stamp({ ...r, ...o, type })]));
const ACT = {
  go: id => { view = id; render(); scrollTo(0, 0); },
  new: id => edit(id),
  edit: id => { const r = data.find(x => x.id === id); edit(r.type, r); },
  close: () => $('#dlg').close(),
  filter: id => { filter = id; render(); },
  done: id => { const r = data.find(x => x.id === id); save([stamp({ ...r, done: !r.done })]); },
  del: id => {
    const r = data.find(x => x.id === id);
    if (r.type === 'move' && saved(r.goal) - paise([r]) < 0) return toast('Delete the later withdrawal first');
    if (!confirm(r.type === 'goal' ? 'Delete this goal and its history? Saved money returns to your balance.' : 'Delete this permanently?')) return;
    save([], [id, ...data.filter(m => m.goal === id).map(m => m.id)], false, 'Deleted');
  },
  add: id => transfer(id, 1), take: id => transfer(id, -1),
  backup: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'daybook', version: 1, records: data })], { type: 'application/json' }));
    a.download = `daybook-backup-${today()}.json`; a.click(); toast('Backup downloaded');
  },
  wipe: () => { if (prompt('This erases everything. Type DELETE to confirm.') === 'DELETE') save([], [], true, 'All data cleared'); }
};
function transfer(goal, sign) {
  dialog(sign > 0 ? 'Add to savings' : 'Withdraw', [money[1], money[2]], {}, o => {
    if (sign < 0 && paise([o]) > saved(goal)) { toast('That is more than you have saved'); return false; }
    return save([stamp({ type: 'move', goal, date: o.date, amount: sign * o.amount })]);
  });
}
async function restore(file) {
  try {
    const j = JSON.parse(await file.text());
    const ok = j.app === 'daybook' && j.version === 1 && Array.isArray(j.records) && j.records.every(r =>
      r && /^[\w-]+$/.test(r.id) && (TYPES[r.type] || ['move','settings'].includes(r.type)) && (!('amount' in r) || Number.isFinite(r.amount)));
    if (!ok) throw 0;
    const d = $('#dlg');
    d.innerHTML = `<h2>Restore ${j.records.length} records</h2><p><b>Merge</b> keeps your current data and adds the backup; for the same record, the newer one wins.</p><p><b>Replace</b> erases current data first.</p>
    <div class="row"><button data-m="merge" class="pri grow">Merge</button><button data-m="replace" class="grow">Replace</button><button data-act="close">Cancel</button></div>`;
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      const rep = b.dataset.m === 'replace', cur = new Map(data.map(r => [r.id, r]));
      await save(rep ? j.records : j.records.filter(r => !cur.has(r.id) || r.updatedAt > cur.get(r.id).updatedAt), [], rep, 'Restored');
      d.close();
    });
    d.showModal();
  } catch (e) { toast('That file is not a valid Daybook backup'); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) ACT[b.dataset.act](b.dataset.id);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; $('#res').innerHTML = results(); } });
document.addEventListener('change', e => {
  const t = e.target, k = t.dataset.set;
  if (t.id === 'file' && t.files[0]) restore(t.files[0]);
  if (k) save([stamp({ ...cfg(), [k]: k === 'opening' ? Number(t.value) || 0 : t.value })]);
});
(async () => {
  try { data = await DB.all(); render(); }
  catch (e) { $('#view').textContent = 'Could not open storage. Leave private browsing and reload.'; }
  $('#splash').remove();
  navigator.storage?.persist?.();
  navigator.serviceWorker?.register('sw.js').catch(() => toast('Offline mode could not start'));
})();
