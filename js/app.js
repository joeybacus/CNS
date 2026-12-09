import { call, conn, takeSetupLink, makeSetupLink, startDemo, localDate, newId } from './api.js?v=6';
import { ORAL_EXAM, totalOf, countDone, fmt } from './forms/oral-exam.js?v=6';
import { SHEETS, YEAR_LEVELS } from './forms/registry.js?v=6';

/* ================================================================ tiny helpers */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = () => $('#view');

const ICON = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  podium: '<path d="M4 21h16M7 21V10h10v11M9 10V6a3 3 0 0 1 6 0v4"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  home: '<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  back: '<path d="M15 18 9 12l6-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  ext: '<path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};
const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name] || ''}</svg>`;

function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, kind === 'bad' ? 6000 : 3200);
}

function prettyDate(iso) {
  if (!iso) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
}
function prettyDateTime(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function firstName(name) {
  const parts = String(name || '').replace(/^dr\.?\s+/i, '').split(/\s+/);
  return 'Dr. ' + (parts[0] || '');
}

/* ================================================================ state */

const S = { user: null, info: null, records: null, users: null, dirty: false, loadedAt: 0 };

// Each request to the Google script takes 2–4 s, so the last answer is kept on this device and shown at once;
// a fresh copy is fetched in the background. Cleared on sign out.
const CACHE = 'cns.cache';
function saveCache() {
  const c = conn.get();
  if (!c || c.demo || !S.user) return;
  try { localStorage.setItem(CACHE, JSON.stringify({ email: c.email, user: S.user, info: S.info, records: S.records })); } catch {}
}
function readCache(email) {
  try { const x = JSON.parse(localStorage.getItem(CACHE)); return x && x.email === email ? x : null; } catch { return null; }
}
function dropCache() { try { localStorage.removeItem(CACHE); } catch {} }

function takeList(r) {
  S.records = r.records.sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
  S.info = r.info;
  S.loadedAt = Date.now();
  saveCache();
}

async function load(force = false) {
  if (S.records && !force) return;
  takeList(await call('list'));
}

/** Shows what we have now; fetches a fresh list in the background and redraws if it changed. */
function revalidate(redraw) {
  if (Date.now() - S.loadedAt < 3000) return;  // just loaded
  const hash = location.hash, before = JSON.stringify([S.records, S.info]);
  call('list').then(r => {
    takeList(r);
    if (location.hash === hash && !S.dirty && JSON.stringify([S.records, S.info]) !== before) redraw();
  }).catch(() => { /* keep showing the saved copy */ });
}

/* ================================================================ theme */

function applyTheme() {
  let pref = 'dark';
  try { pref = localStorage.getItem('cns.theme') || 'dark'; } catch {}
  if (pref === 'system') pref = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = pref;
}

/* ================================================================ shell + router */

function shell() {
  const u = S.user;
  const isAdmin = u?.role === 'Admin';
  const tabs = [
    ['#/', 'home', 'Home'],
    ...(isAdmin ? [['#/masterfile', 'table', 'Masterfile'], ['#/people', 'users', 'People']] : []),
    ['#/settings', 'gear', 'Settings'],
  ];
  $('#nav').innerHTML = tabs.map(([href, ic, label]) =>
    `<a href="${href}" class="tab" data-href="${href}">${icon(ic)}<span>${label}</span></a>`).join('');
  $('#who').innerHTML = u ? `<span class="avatar">${esc(initials(u.name))}</span><span class="who__text"><b>${esc(u.name)}</b><small>${esc(u.role)}${S.info?.demo ? ' · demo' : ''}</small></span>` : '';
  $('#app').classList.toggle('signed-in', !!u);
  markTab();
}
function initials(n) { return String(n || '?').replace(/^dr\.?\s+/i, '').split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase(); }
function markTab() {
  const h = location.hash || '#/';
  $$('#nav .tab').forEach(a => {
    const href = a.dataset.href;
    a.classList.toggle('on', href === '#/' ? (h === '#/' || h.startsWith('#/oral')) : h.startsWith(href));
  });
}

let lastHash = location.hash;
async function route() {
  if (S.dirty && location.hash !== lastHash) {
    if (!confirm('You have changes that are not submitted yet. Leave this score sheet?')) {
      history.replaceState(null, '', lastHash);
      return;
    }
    S.dirty = false;
  }
  lastHash = location.hash;
  markTab();
  window.scrollTo(0, 0);
  if (!S.user) return renderSignIn();
  const h = (location.hash || '#/').slice(1);
  try {
    if (h === '/' || h === '') return await renderHome();
    if (h === '/oral/new') return await renderOral(null);
    if (h.startsWith('/oral/')) return await renderOral(decodeURIComponent(h.slice(6)));
    if (h === '/masterfile') return await renderMasterfile();
    if (h === '/people') return await renderPeople();
    if (h === '/settings') return renderSettings();
    if (h.startsWith('/sheet/')) return renderPending(h.slice(7));
    location.hash = '#/';
  } catch (err) {
    view().innerHTML = `<div class="page"><div class="card empty"><h2>Something went wrong</h2><p>${esc(err.message)}</p>
      <button class="btn" onclick="location.reload()">Try again</button></div></div>`;
  }
}

/* ================================================================ sign in */

function renderSignIn(msg = '') {
  shell();
  const c = conn.get() || {};
  view().innerHTML = `
  <div class="signin">
    <div class="signin__brand">
      <img src="icons/icon.svg" alt="" width="72" height="72">
      <h1>CNS</h1>
      <p>Neurology residency grading — score sheets that sync to Google Sheets.</p>
    </div>
    <form class="card signin__card" id="signin" autocomplete="on">
      <h2>Sign in</h2>
      ${msg ? `<p class="alert bad">${esc(msg)}</p>` : ''}
      <label class="field ${c.url ? 'hidden' : ''}" id="urlField"><span>Program link</span>
        <input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(c.url || '')}">
        <small>From your program admin. Opening your invite link fills this in.</small></label>
      <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="username" value="${esc(c.email || '')}"></label>
      <label class="field"><span>Access code</span><input name="code" required autocomplete="current-password" autocapitalize="characters" spellcheck="false" value="${esc(c.code || '')}"></label>
      <button class="btn primary wide" type="submit">Sign in</button>
      ${c.url ? `<button type="button" class="link small" id="changeUrl">Use a different program link</button>` : ''}
    </form>
    <div class="signin__demo">
      <span>No program yet? Try the demo with made-up people:</span>
      <div class="row">
        <button class="chip" data-demo="Consultant">As a consultant</button>
        <button class="chip" data-demo="Resident">As a resident</button>
        <button class="chip" data-demo="Admin">As the admin</button>
      </div>
    </div>
  </div>`;
  $('#changeUrl')?.addEventListener('click', () => $('#urlField').classList.remove('hidden'));
  $('#signin').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const url = String(f.get('url') || '').trim() || c.url;
    if (!url || !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return renderSignIn('Paste the program link (it starts with https://script.google.com/).');
    conn.set({ url, email: String(f.get('email')).trim().toLowerCase(), code: String(f.get('code')).trim().toUpperCase() });
    await signIn();
  });
  $$('[data-demo]').forEach(b => b.addEventListener('click', async () => { startDemo(b.dataset.demo); await signIn(); }));
}

async function signIn() {
  const btn = $('#signin button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
  try {
    // Both requests at once: about half the wait of asking one after the other
    const [r, list] = await Promise.all([call('login'), call('list').catch(() => null)]);
    S.user = r.user; S.info = r.info; S.records = null;
    if (list) takeList(list);
    shell();
    if (!location.hash || location.hash === '#' ) location.hash = '#/';
    await route();
  } catch (err) {
    const c = conn.get();
    if (c?.demo) conn.set(null); else { conn.clear(); dropCache(); }
    renderSignIn(err.message);
  }
}

/* ================================================================ home */

async function renderHome() {
  if (S.records) revalidate(renderHome);
  else { view().innerHTML = `<div class="page"><div class="skeleton"></div></div>`; await load(true); }
  const u = S.user, info = S.info;
  const role = u.role;
  const recs = S.records;
  const avg = recs.length ? recs.reduce((a, r) => a + Number(r.total), 0) / recs.length : 0;

  const listTitle = role === 'Resident' ? 'My grades' : role === 'Admin' ? 'All evaluations' : 'My evaluations';
  const canGrade = role !== 'Resident';

  view().innerHTML = `
  <div class="page">
    <header class="hero">
      <div>
        <p class="eyebrow">${esc(new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' }))}</p>
        <h1>${greeting()}, ${esc(firstName(u.name))}</h1>
        <p class="muted">${role === 'Resident' ? `Your grades from the consultants${u.yearLevel ? ' · ' + esc(u.yearLevel) : ''}.` : 'Grade a resident on the website, or use the Google Form — both land in the masterfile.'}</p>
      </div>
      <div class="hero__stats">
        <div class="stat"><b>${recs.length}</b><span>${role === 'Resident' ? 'evaluations' : role === 'Admin' ? 'in masterfile' : 'graded'}</span></div>
        <div class="stat"><b>${recs.length ? fmt(Math.round(avg * 10) / 10) : '—'}</b><span>average</span></div>
      </div>
    </header>

    ${canGrade ? `
    <section class="quick">
      <a class="card quick__main accent-brand" href="#/oral/new">
        <span class="quick__icon">${icon('plus')}</span>
        <span><b>New Oral Examination</b><small>Click a box in each row — the total adds itself up</small></span>
      </a>
      ${info.formUrl ? `<a class="card quick__alt" href="${esc(info.formUrl)}" target="_blank" rel="noopener">
        <span class="quick__icon alt">${icon('form')}</span>
        <span><b>Use the Google Form instead</b><small>Same score sheet; answers sync to the masterfile</small></span>
        ${icon('ext', 'trail')}</a>` : `<div class="card quick__alt muted-card">
        <span class="quick__icon alt">${icon('form')}</span>
        <span><b>Google Form option</b><small>${info.demo ? 'Not in the demo' : 'The admin hasn’t made the form yet'}</small></span></div>`}
    </section>` : ''}

    <section>
      <div class="section-head"><h2>Grading sheets</h2><span class="muted small">Neurology residents</span></div>
      <div class="sheets">
        ${SHEETS.map(s => `
          <a class="card sheet ${s.ready ? '' : 'pending'}" href="${s.ready ? (canGrade ? '#/oral/new' : '#/') : '#/sheet/' + s.key}">
            <span class="sheet__icon">${icon(s.icon)}</span>
            <span class="sheet__text"><b>${esc(s.title)}</b><small>${esc(s.note)}</small></span>
            ${s.ready ? `<span class="pill ok">Ready</span>` : `<span class="pill">Soon</span>`}
          </a>`).join('')}
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>${listTitle}</h2>
        <div class="row">
          <button class="btn ghost small" data-mysheet title="Builds or refreshes your own copy from the masterfile">${icon('sheet')} My Google Sheet</button>
          ${role === 'Admin' && info.masterUrl ? `<a class="btn ghost small" href="${esc(info.masterUrl)}" target="_blank" rel="noopener">${icon('table')} Masterfile</a>` : ''}
        </div>
      </div>
      ${recs.length ? filterBar() : ''}
      <div class="list" id="list">${recordRows(applyFilter(recs))}</div>
    </section>
  </div>`;
  wireFilters(recs);
}

/* ---------------------------------------------------------------- list filters (kept while you move around) */

const F0 = { name: '', sheet: '', year: '', from: '', to: '' };
S.filter = { ...F0 };

function filterBar() {
  const f = S.filter;
  return `
  <div class="filters" id="filters">
    <label class="field f-name"><span>Name</span>
      <input id="fName" type="search" placeholder="Resident or evaluator" value="${esc(f.name)}"></label>
    <label class="field"><span>Grading sheet</span>
      <select id="fSheet"><option value="">All sheets</option>
        ${SHEETS.map(x => `<option value="${x.key}" ${f.sheet === x.key ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>
    <label class="field"><span>Year level</span>
      <select id="fYear"><option value="">All years</option>
        ${YEAR_LEVELS.map(y => `<option ${f.year === y ? 'selected' : ''}>${esc(y)}</option>`).join('')}</select></label>
    <label class="field"><span>From</span><input id="fFrom" type="date" value="${esc(f.from)}"></label>
    <label class="field"><span>To</span><input id="fTo" type="date" value="${esc(f.to)}"></label>
  </div>
  <div class="filters__foot"><span class="muted small" id="fCount"></span>
    <button class="btn ghost small" id="fClear" type="button">Clear filters</button></div>`;
}

function applyFilter(recs) {
  const f = S.filter;
  const words = f.name.toLowerCase().split(/\s+/).filter(Boolean);
  return recs.filter(r => {
    if (f.sheet && (r.form || 'oral') !== f.sheet) return false;
    if (f.year && r.yearLevel !== f.year) return false;
    if (f.from && r.date < f.from) return false;
    if (f.to && r.date > f.to) return false;
    if (words.length) {
      const hay = (r.resident + ' ' + r.evaluator).toLowerCase();
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });
}

function wireFilters(recs) {
  const box = $('#filters');
  if (!box) return;
  const show = () => {
    const shown = applyFilter(recs);
    const on = Object.keys(F0).some(k => S.filter[k]);
    $('#list').innerHTML = on && !shown.length && recs.length
      ? `<div class="card empty"><p>No evaluations match these filters.</p></div>` : recordRows(shown);
    $('#fCount').textContent = on ? `Showing ${shown.length} of ${recs.length}` : `${recs.length} evaluation${recs.length === 1 ? '' : 's'}`;
    $('#fClear').hidden = !on;
  };
  const ids = { fName: 'name', fSheet: 'sheet', fYear: 'year', fFrom: 'from', fTo: 'to' };
  Object.entries(ids).forEach(([id, k]) => $('#' + id).addEventListener('input', e => { S.filter[k] = e.target.value.trim(); show(); }));
  $('#fClear').addEventListener('click', () => {
    S.filter = { ...F0 };
    Object.keys(ids).forEach(id => { $('#' + id).value = ''; });
    show();
  });
  show();
}

function recordRows(recs) {
  if (!recs.length) {
    return `<div class="card empty"><p>${S.user.role === 'Resident' ? 'No grades yet. They appear here once a consultant submits one.' : 'No evaluations yet. Start one with “New Oral Examination”.'}</p></div>`;
  }
  return recs.map(r => `
    <a class="card rec" href="#/oral/${encodeURIComponent(r.id)}">
      <span class="rec__score ${scoreClass(r.total)}"><b>${fmt(r.total)}</b><small>/100</small></span>
      <span class="rec__main">
        <b>${esc(r.resident)}</b>
        <small>${esc(r.yearLevel)} · ${esc((SHEETS.find(x => x.key === (r.form || 'oral')) || SHEETS[0]).title)} · ${esc(prettyDate(r.date))}</small>
        <small class="muted">Evaluator: ${esc(r.evaluator)}${/^Google Form/.test(r.source) ? ' · via ' + esc(r.source) : ''}${r.editedAt ? ' · edited' : ''}</small>
      </span>
      <span class="rec__go">${icon('back', 'flip')}</span>
    </a>`).join('');
}
function scoreClass(t) { t = Number(t); return t >= 90 ? 'top' : t >= 75 ? 'good' : t >= 60 ? 'mid' : 'low'; }

/* ================================================================ Oral Examination score sheet */

async function renderOral(id) {
  if (S.user.role === 'Resident' && !id) { location.hash = '#/'; return; }
  await load();
  let rec = null;
  if (id) {
    rec = S.records.find(r => r.id === id);
    if (!rec) { await load(true); rec = S.records.find(r => r.id === id); }
    if (!rec) throw new Error('That evaluation is not in your list.');
  }
  const canEdit = S.user.role === 'Admin' || (S.user.role !== 'Resident' && (!rec || rec.evaluatorEmail === S.user.email));
  const st = {
    rec,
    mode: rec ? 'view' : 'edit',
    draft: rec ? structuredClone(rec) : { id: newId(), resident: '', yearLevel: '', scores: {}, comments: '', date: localDate() },
  };
  drawOral(st, canEdit);
}

function drawOral(st, canEdit) {
  const { rec, mode, draft } = st;
  const editing = mode === 'edit';
  const residents = S.info?.residents || [];
  const done = countDone(draft.scores);
  const total = totalOf(draft.scores);

  view().innerHTML = `
  <div class="page oral ${editing ? 'is-editing' : 'is-viewing'}">
    <div class="crumbs"><a href="#/">${icon('back')} Home</a></div>
    <header class="oral__head">
      <div>
        <p class="eyebrow">Grading sheet · PNA Adult Neurology Specialty Board</p>
        <h1>${ORAL_EXAM.title}</h1>
        <p class="muted small">${ORAL_EXAM.paperTitle}</p>
      </div>
      ${rec && !editing ? `<div class="row">
        ${canEdit ? `<button class="btn" id="edit">${icon('edit')} Change grades</button>` : ''}
        <button class="btn primary" id="print">${icon('print')} Print to sign</button></div>` : ''}
    </header>

    ${rec && !editing ? `<div class="card submitted">
      <span class="submitted__check">${icon('check')}</span>
      <div><b>Submitted${rec.editedAt ? ' · last changed ' + esc(prettyDateTime(rec.editedAt)) : ''}</b>
      <span>Evaluator: <strong>${esc(rec.evaluator)}</strong> · ${esc(prettyDate(rec.date))}${/^Google Form/.test(rec.source || '') ? ' · via ' + esc(rec.source) : ''}</span></div>
    </div>` : ''}

    <section class="card ident">
      <label class="field"><span>Name of the resident</span>
        <input id="resident" list="residentList" ${editing ? '' : 'disabled'} value="${esc(draft.resident)}" placeholder="Type or pick a name" autocomplete="off">
        <datalist id="residentList">${residents.map(r => `<option value="${esc(r.name)}">${esc(r.yearLevel || '')}</option>`).join('')}</datalist>
      </label>
      <label class="field"><span>Year level</span>
        <select id="year" ${editing ? '' : 'disabled'}>
          <option value="">Choose…</option>
          ${(S.info?.yearLevels || YEAR_LEVELS).map(y => `<option ${y === draft.yearLevel ? 'selected' : ''}>${esc(y)}</option>`).join('')}
        </select>
      </label>
      <div class="field"><span>Date</span><div class="static">${esc(prettyDate(draft.date))}<small>${rec ? 'date accomplished' : 'set automatically'}</small></div></div>
      ${rec ? `<div class="field"><span>Evaluator</span><div class="static">${esc(rec.evaluator)}</div></div>` : ''}
    </section>

    ${editing ? `<p class="hint">${icon('check')} Click the box that fits in each row. Its score appears on the right, and the total adds itself up.</p>` : ''}

    <section class="rubric" role="table" aria-label="Oral examination criteria">
      <div class="rubric__row rubric__head" role="row">
        <div role="columnheader">Criteria (PPOs)</div>
        ${ORAL_EXAM.levels.map(l => `<div role="columnheader">${esc(l)}</div>`).join('')}
        <div role="columnheader" class="sc">Score</div>
      </div>
      ${ORAL_EXAM.criteria.map((c, i) => {
        const v = draft.scores?.[c.key];
        return `
        <div class="rubric__row ${c.scores.includes(Number(v)) ? 'rated' : ''}" role="row" data-key="${c.key}">
          <div class="crit" role="rowheader"><span class="crit__n">${i + 1}</span><b>${esc(c.name)}</b><small>(${esc(c.ppo)})</small></div>
          ${c.scores.map((s, j) => `
            <button type="button" class="box ${Number(v) === s ? 'on' : ''}" data-score="${s}" ${editing ? '' : 'disabled'}
              aria-pressed="${Number(v) === s}" aria-label="${esc(c.name)}: ${esc(ORAL_EXAM.levels[j])}, ${s} points">
              <span class="box__lvl">${esc(ORAL_EXAM.levels[j])}</span>
              <span class="box__pts">${fmt(s)}</span>
              <span class="box__txt">${esc(c.text[j])}</span>
            </button>`).join('')}
          <div class="sc" role="cell"><span class="scv">${v !== undefined && v !== null && v !== '' ? fmt(v) : '—'}</span></div>
        </div>`;
      }).join('')}
      <div class="rubric__row rubric__total" role="row">
        <div><b>TOTAL</b></div>
        <div class="total__bar"><span style="width:${total}%"></span></div>
        <div class="sc"><span class="scv" id="totalCell">${done ? fmt(total) : '—'}</span></div>
      </div>
    </section>

    <section class="card">
      <label class="field"><span>Qualitative feedback / other comments</span>
        <textarea id="comments" rows="4" ${editing ? '' : 'disabled'} placeholder="${editing ? 'Strengths, what to work on, anything else…' : ''}">${esc(draft.comments)}</textarea>
      </label>
    </section>

    ${editing ? `
    <div class="actionbar">
      <div class="actionbar__total">
        <span class="big ${done === 10 ? scoreClass(total) : ''}" id="bigTotal">${fmt(total)}<small> / 100</small></span>
        <span class="muted small" id="progress">${done} of 10 rated</span>
      </div>
      <div class="row">
        ${rec ? `<button class="btn ghost" id="cancel">Cancel</button>` : ''}
        <button class="btn primary" id="submit" ${done === 10 ? '' : 'disabled'}>${rec ? 'Save changes' : 'Submit'}</button>
      </div>
    </div>` : ''}
  </div>`;

  if (!editing) {
    $('#edit')?.addEventListener('click', () => { st.mode = 'edit'; drawOral(st, canEdit); });
    $('#print')?.addEventListener('click', () => printRecord(rec));
    return;
  }

  const refresh = () => {
    const d = countDone(draft.scores), t = totalOf(draft.scores);
    $('#bigTotal').innerHTML = `${fmt(t)}<small> / 100</small>`;
    $('#bigTotal').className = 'big ' + (d === 10 ? scoreClass(t) : '');
    $('#progress').textContent = d === 10 ? 'All 10 rated — ready to submit' : `${d} of 10 rated`;
    $('#totalCell').textContent = d ? fmt(t) : '—';
    $('.total__bar span').style.width = t + '%';
    $('#submit').disabled = d !== 10;
  };

  $$('.rubric__row[data-key]').forEach(row => {
    row.addEventListener('click', e => {
      const b = e.target.closest('.box');
      if (!b) return;
      const key = row.dataset.key, s = Number(b.dataset.score);
      const same = Number(draft.scores[key]) === s;
      if (same) delete draft.scores[key]; else draft.scores[key] = s;
      $$('.box', row).forEach(x => { const on = !same && x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      row.classList.toggle('rated', !same);
      const cell = $('.scv', row);
      cell.textContent = same ? '—' : fmt(s);
      cell.classList.remove('pop'); void cell.offsetWidth; cell.classList.add('pop');
      S.dirty = true;
      refresh();
      // Glide to the next row that still needs a score (on phones the rows are tall)
      if (!same && matchMedia('(max-width: 900px)').matches) {
        const next = $$('.rubric__row[data-key]:not(.rated)')[0];
        if (next) setTimeout(() => next.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
      }
    });
  });
  $('#resident').addEventListener('input', e => {
    draft.resident = e.target.value; S.dirty = true;
    const match = residents.find(r => r.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (match?.yearLevel) { draft.yearLevel = match.yearLevel; $('#year').value = match.yearLevel; }
  });
  $('#year').addEventListener('change', e => { draft.yearLevel = e.target.value; S.dirty = true; });
  $('#comments').addEventListener('input', e => { draft.comments = e.target.value; S.dirty = true; });
  $('#cancel')?.addEventListener('click', () => { S.dirty = false; st.mode = 'view'; st.draft = structuredClone(rec); drawOral(st, canEdit); });
  $('#submit').addEventListener('click', async () => {
    if (!draft.resident.trim()) { toast('Type the resident’s name first.', 'bad'); $('#resident').focus(); return; }
    if (!draft.yearLevel) { toast('Choose the year level.', 'bad'); $('#year').focus(); return; }
    const btn = $('#submit'); btn.disabled = true; btn.textContent = 'Saving to Google Sheets…';
    try {
      const r = await call('save', { record: { id: draft.id, resident: draft.resident.trim(), yearLevel: draft.yearLevel, scores: draft.scores, comments: draft.comments } });
      S.dirty = false;
      const i = S.records.findIndex(x => x.id === r.record.id);
      if (i >= 0) S.records[i] = r.record; else S.records.unshift(r.record);
      saveCache();
      // Update the consultant's and resident's own Google Sheets in the background (no waiting here)
      if (!conn.get()?.demo) call('syncOwn', { id: r.record.id, prevResident: rec && rec.resident !== r.record.resident ? rec.resident : '' }).catch(() => {});
      toast(rec ? 'Changes saved to the masterfile.' : 'Submitted to the masterfile.', 'good');
      if (!rec) { history.replaceState(null, '', '#/oral/' + encodeURIComponent(r.record.id)); lastHash = location.hash; }
      drawOral({ rec: r.record, mode: 'view', draft: structuredClone(r.record) }, canEdit);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast(err.message, 'bad');
      btn.disabled = false; btn.textContent = rec ? 'Save changes' : 'Submit';
    }
  });
}

/* ================================================================ print (paper form to sign) */

function printRecord(r) {
  const P = ORAL_EXAM;
  $('#printout').innerHTML = `
  <div class="paper">
    <header class="paper__head">
      <div class="paper__org">PHILIPPINE NEUROLOGICAL ASSOCIATION</div>
      <div>Adult Neurology Specialty Board</div>
      <div>${esc(P.paperTitle.replace('ORAL EXAMINATION Version 2', ''))}<b>ORAL EXAMINATION Version 2</b></div>
    </header>
    <div class="paper__ident">
      <span>Name of the Resident: <u>${esc(r.resident)}</u></span>
      <span>Year Level: <u>${esc(r.yearLevel)}</u></span>
      <span>Date: <u>${esc(prettyDate(r.date))}</u></span>
    </div>
    <p class="paper__instr"><b><i>Instructions for the evaluators</i></b>: ${esc(P.instructions)}</p>
    <table class="paper__table">
      <thead>
        <tr><th rowspan="2" class="c0">Criteria (PPOs)</th><th colspan="5">Standards</th><th rowspan="2" class="cs">Score</th></tr>
        <tr>${P.levels.map(l => `<th>${esc(l)}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${P.criteria.map(c => `
          <tr>
            <td class="c0">${esc(c.name)}<br>(${esc(c.ppo)})</td>
            ${c.scores.map((s, j) => `<td class="${Number(r.scores[c.key]) === s ? 'picked' : ''}"><b>${fmt(s)}</b><br>${esc(c.text[j])}</td>`).join('')}
            <td class="cs"><b>${fmt(r.scores[c.key])}</b></td>
          </tr>`).join('')}
        <tr class="tot"><td colspan="6"><b>TOTAL</b></td><td class="cs"><b>${fmt(r.total)}</b></td></tr>
      </tbody>
    </table>
    <div class="paper__comments"><span>Qualitative feedback / other comments:</span>
      <div class="paper__lines">${esc(r.comments) || '&nbsp;'}</div></div>
    <div class="paper__sign">
      <div>Evaluator (please sign): <span class="sigline"></span></div>
      <div class="paper__signname">${esc(r.evaluator)}</div>
    </div>
    <footer class="paper__foot">${esc(P.credit)}<br><span>CNS record ${esc(r.id)}${r.editedAt ? ' · last changed ' + esc(prettyDateTime(r.editedAt)) : ''}</span></footer>
  </div>`;
  window.print();
}

/* ================================================================ masterfile (admin) */

async function renderMasterfile() {
  if (S.user.role !== 'Admin') { location.hash = '#/'; return; }
  if (S.records) revalidate(renderMasterfile);
  else { view().innerHTML = `<div class="page"><div class="skeleton"></div></div>`; await load(true); }
  const recs = S.records;
  const byRes = {};
  recs.forEach(r => { const k = r.resident.trim(); (byRes[k] ||= { name: k, year: r.yearLevel, n: 0, sum: 0, lo: 101, hi: -1 }); const b = byRes[k]; b.n++; b.sum += Number(r.total); b.lo = Math.min(b.lo, r.total); b.hi = Math.max(b.hi, r.total); b.year = r.yearLevel || b.year; });
  const rows = Object.values(byRes).sort((a, b) => a.name.localeCompare(b.name));
  const consultants = [...new Set(recs.map(r => r.evaluator))].sort();

  view().innerHTML = `
  <div class="page">
    <header class="hero slim">
      <div><p class="eyebrow">Admin</p><h1>Masterfile</h1>
      <p class="muted">Every grade from every consultant — the same rows as the masterfile Google Sheet.</p></div>
      ${S.info.masterUrl ? `<a class="btn" href="${esc(S.info.masterUrl)}" target="_blank" rel="noopener">${icon('ext')} Open the Google Sheet</a>` : ''}
    </header>

    <section>
      <div class="section-head"><h2>Oral Examination — per resident</h2></div>
      ${rows.length ? `<div class="card tablewrap"><table class="grid">
        <thead><tr><th>Resident</th><th>Year level</th><th class="n">Evaluations</th><th class="n">Average</th><th class="n">Lowest</th><th class="n">Highest</th></tr></thead>
        <tbody>${rows.map(b => `<tr><td>${esc(b.name)}</td><td>${esc(b.year)}</td><td class="n">${b.n}</td>
          <td class="n"><b class="${scoreClass(b.sum / b.n)}-t">${fmt(Math.round(b.sum / b.n * 100) / 100)}</b></td><td class="n">${fmt(b.lo)}</td><td class="n">${fmt(b.hi)}</td></tr>`).join('')}</tbody>
      </table></div>` : `<div class="card empty"><p>No grades yet.</p></div>`}
    </section>

    <section>
      <div class="section-head"><h2>All evaluations</h2>
        <div class="row">
          <select id="fCons" class="small-select"><option value="">All consultants</option>${consultants.map(c => `<option>${esc(c)}</option>`).join('')}</select>
          <input class="search inline" id="fq" type="search" placeholder="Filter">
        </div>
      </div>
      <div class="card tablewrap"><table class="grid" id="allTable">
        <thead><tr><th>Date</th><th>Resident</th><th>Year</th><th>Evaluator</th>${ORAL_EXAM.criteria.map((c, i) => `<th class="n" title="${esc(c.name)}">${i + 1}</th>`).join('')}<th class="n">Total</th><th>Source</th></tr></thead>
        <tbody></tbody></table></div>
    </section>
  </div>`;
  const fill = () => {
    const q = $('#fq').value.toLowerCase(), c = $('#fCons').value;
    const list = recs.filter(r => (!c || r.evaluator === c) && [r.resident, r.evaluator, r.date, r.yearLevel].join(' ').toLowerCase().includes(q));
    $('#allTable tbody').innerHTML = list.map(r => `<tr class="click" data-id="${esc(r.id)}"><td>${esc(r.date)}</td><td>${esc(r.resident)}</td><td>${esc(r.yearLevel)}</td><td>${esc(r.evaluator)}</td>
      ${ORAL_EXAM.criteria.map(cr => `<td class="n">${fmt(r.scores[cr.key])}</td>`).join('')}<td class="n"><b>${fmt(r.total)}</b></td><td>${esc(r.source)}</td></tr>`).join('') ||
      `<tr><td colspan="16" class="muted">Nothing matches.</td></tr>`;
    $$('#allTable tr.click').forEach(tr => tr.addEventListener('click', () => { location.hash = '#/oral/' + encodeURIComponent(tr.dataset.id); }));
  };
  $('#fq').addEventListener('input', fill);
  $('#fCons').addEventListener('change', fill);
  fill();
}

/* ================================================================ people (admin) */

async function renderPeople() {
  if (S.user.role !== 'Admin') { location.hash = '#/'; return; }
  view().innerHTML = `<div class="page"><div class="skeleton"></div></div>`;
  const r = await call('users');
  S.users = r.users;
  const c = conn.get();
  const group = role => S.users.filter(u => u.role === role);
  const card = u => `
    <div class="card person">
      <span class="avatar">${esc(initials(u.name))}</span>
      <span class="person__main"><b>${esc(u.name)}</b><small>${esc(u.email)}${u.yearLevel ? ' · ' + esc(u.yearLevel) : ''}</small></span>
      <span class="row">
        ${u.sheetUrl ? `<a class="btn ghost small" href="${esc(u.sheetUrl)}" target="_blank" rel="noopener" title="Their own Google Sheet">${icon('sheet')}<span class="hide-sm">Sheet</span></a>` : ''}
        ${!c.demo && u.code ? `<button class="btn ghost small" data-invite="${esc(u.email)}" title="Copy their sign-in link (includes their access code)">${icon('copy')}<span class="hide-sm">Invite link</span></button>` : ''}
        <button class="btn ghost small" data-code="${esc(u.code || '')}" title="Show access code">${icon('lock')}<span class="code">••••••</span></button>
      </span>
    </div>`;
  view().innerHTML = `
  <div class="page">
    <header class="hero slim"><div><p class="eyebrow">Admin</p><h1>People</h1>
      <p class="muted">Each person gets an access code and their own Google Sheet. Send them their invite link — one tap signs them in.</p></div></header>

    <form class="card addperson" id="add">
      <h2>Add a person</h2>
      <div class="addperson__grid">
        <label class="field"><span>Name</span><input name="name" required placeholder="Dr. Juan dela Cruz"></label>
        <label class="field"><span>Email (Google account)</span><input name="email" type="email" required></label>
        <label class="field"><span>Role</span><select name="role"><option>Consultant</option><option>Resident</option><option>Admin</option></select></label>
        <label class="field" id="yl"><span>Year level</span><select name="yearLevel"><option value="">—</option>${YEAR_LEVELS.map(y => `<option>${y}</option>`).join('')}</select></label>
      </div>
      <button class="btn primary" type="submit">${icon('plus')} Add and make their sheet</button>
    </form>

    ${['Consultant', 'Resident', 'Admin'].map(role => `
      <section><div class="section-head"><h2>${role === 'Admin' ? 'Admins' : role + 's'}</h2><span class="muted small">${group(role).length}</span></div>
      <div class="list">${group(role).map(card).join('') || `<div class="card empty"><p>None yet.</p></div>`}</div></section>`).join('')}
  </div>`;

  $$('[data-code]').forEach(b => b.addEventListener('click', () => { $('.code', b).textContent = b.dataset.code || '—'; }));
  $$('[data-invite]').forEach(b => b.addEventListener('click', async () => {
    const u = S.users.find(x => x.email === b.dataset.invite);
    const link = makeSetupLink(c.url, u.email, u.code);
    try { await navigator.clipboard.writeText(link); toast('Invite link copied. Send it to ' + u.name + ' privately — it signs them in.', 'good'); }
    catch { prompt('Copy this invite link:', link); }
  }));
  $('#add').addEventListener('submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const btn = $('#add button[type=submit]'); btn.disabled = true; btn.textContent = 'Making their Google Sheet…';
    try {
      const res = await call('addUser', { user: f });
      toast(`${res.user.name} added. Access code: ${res.user.code}`, 'good');
      S.info = (await call('login')).info;
      await renderPeople();
    } catch (err) { toast(err.message, 'bad'); btn.disabled = false; btn.textContent = 'Add and make their sheet'; }
  });
}

/* ================================================================ my Google Sheet (made at the first grade; the button opens / refreshes it) */

async function openMySheet(btn) {
  if (conn.get()?.demo) { toast('The demo has no Google Sheets. Sign in to your program to get yours.'); return; }
  // Open the tab now, while the click still counts, so the browser doesn't block it after the wait
  const w = window.open('about:blank', '_blank');
  const label = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Updating your sheet…';
  try {
    const r = await call('mySheet');
    S.user.sheetUrl = r.url;
    if (w) w.location.href = r.url; else location.href = r.url;
    toast(`Your sheet is up to date (${r.count} grade${r.count === 1 ? '' : 's'}).`, 'good');
  } catch (err) {
    if (w) w.close();
    toast(err.message, 'bad');
  } finally { btn.disabled = false; btn.innerHTML = label; }
}

/* ================================================================ settings + pending sheets */

function renderSettings() {
  const c = conn.get() || {};
  let theme = 'dark'; try { theme = localStorage.getItem('cns.theme') || 'dark'; } catch {}
  view().innerHTML = `
  <div class="page narrow">
    <header class="hero slim"><div><h1>Settings</h1></div></header>
    <section class="card stack">
      <div class="kv"><span>Signed in as</span><b>${esc(S.user.name)} · ${esc(S.user.role)}</b></div>
      <div class="kv"><span>Email</span><b>${esc(S.user.email)}</b></div>
      <div class="kv"><span>Program</span><b>${esc(S.info?.program || '')}</b></div>
      <div class="kv"><span>Your Google Sheet</span><button class="link" data-mysheet>Open (refreshes it) ${icon('ext')}</button></div>
      <div class="kv"><span>Connection</span><b>${c.demo ? 'Demo (this browser only)' : 'Masterfile Web App · script v' + esc(S.info?.version || '?')}</b></div>
    </section>
    <section class="card stack">
      <h2>Appearance</h2>
      <div class="seg" id="theme">${['dark', 'light', 'system'].map(t => `<button class="${t === theme ? 'on' : ''}" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    </section>
    <section class="card stack">
      <button class="btn danger" id="signout">Sign out on this device</button>
      ${c.demo ? `<button class="btn ghost" id="resetDemo">Clear the demo’s made-up grades</button>` : ''}
    </section>
  </div>`;
  $$('#theme button').forEach(b => b.addEventListener('click', () => {
    try { localStorage.setItem('cns.theme', b.dataset.t); } catch {}
    applyTheme(); renderSettings();
  }));
  $('#signout').addEventListener('click', () => {
    if (c.demo) conn.set(null); else conn.clear();
    dropCache();
    S.user = null; S.records = null; location.hash = '#/'; shell(); renderSignIn();
  });
  $('#resetDemo')?.addEventListener('click', () => { try { localStorage.removeItem('cns.demo'); } catch {} startDemo(S.user.role); S.records = null; toast('Demo cleared.'); });
}

function renderPending(key) {
  const s = SHEETS.find(x => x.key === key);
  if (!s) { location.hash = '#/'; return; }
  view().innerHTML = `
  <div class="page narrow">
    <div class="crumbs"><a href="#/">${icon('back')} Home</a></div>
    <div class="card empty tall">
      <span class="sheet__icon big">${icon(s.icon)}</span>
      <h1>${esc(s.title)}</h1>
      <p class="muted">This grading sheet is waiting for its criteria. Once they're in, it will work like the Oral Examination: click a box per row, the total adds up, and it saves to the masterfile — with a Google Form option.</p>
      <a class="btn" href="#/">Back home</a>
    </div>
  </div>`;
}

/* ================================================================ start */

async function start() {
  applyTheme();
  takeSetupLink();
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', e => { if (e.target.closest('[data-mysheet]')) openMySheet(e.target.closest('[data-mysheet]')); });
  window.addEventListener('afterprint', () => { $('#printout').innerHTML = ''; });
  const c = conn.get();
  document.getElementById('boot')?.remove();
  const cached = c && !c.demo && c.email && c.code ? readCache(c.email) : null;
  if (cached) {
    // Open instantly from this device's saved copy, then check the sign-in and refresh in the background
    S.user = cached.user; S.info = cached.info; S.records = cached.records;
    shell();
    route();
    call('login').then(r => {
      S.user = r.user; S.info = Object.assign({}, S.info, r.info);
      saveCache(); shell();
    }).catch(err => {
      if (/do not match/.test(err.message)) { dropCache(); conn.clear(); S.user = null; S.records = null; shell(); renderSignIn(err.message); }
    });
  } else if (c && c.email && c.code) {
    view().innerHTML = `<div class="page"><div class="skeleton"></div></div>`;
    await signIn();
  } else {
    shell();
    renderSignIn();
  }
}

start();
