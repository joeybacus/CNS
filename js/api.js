// Talks to the Apps Script Web App in the masterfile — or, in demo mode, to a pretend one in this browser.
import { ORAL_EXAM, totalOf } from './forms/oral-exam.js?v=6';
import { YEAR_LEVELS } from './forms/registry.js?v=6';

const KEY = 'cns.conn';
const DEMO_KEY = 'cns.demo';

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

export const conn = {
  get: () => read(KEY, null),
  set: v => write(KEY, v),
  clear: () => { const c = read(KEY, null); write(KEY, c && c.url ? { url: c.url } : null); },
};

/** A setup link looks like …/#setup=<base64 of {"url":"…/exec","email":"…","code":"…"}> */
export function takeSetupLink() {
  const m = /[#&]setup=([^&]+)/.exec(location.hash);
  if (!m) return false;
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
    if (data.url) conn.set({ url: data.url, email: data.email || '', code: data.code || '' });
  } catch { /* ignore a broken link */ }
  history.replaceState(null, '', location.pathname + location.search + '#/');
  return true;
}

export function makeSetupLink(url, email, code) {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify({ url, email, code }))));
  return location.origin + location.pathname + '#setup=' + encodeURIComponent(b);
}

export async function call(action, payload = {}) {
  const c = conn.get();
  if (!c) throw new Error('Not connected.');
  const body = { action, email: c.email, code: c.code, ...payload };
  const res = c.demo ? demo(body) : await google(c.url, body);
  if (!res || !res.ok) throw new Error(res?.error || 'The masterfile did not answer.');
  return res;
}

/* ---------------------------------------------------------------- Google (fetch, then a script tag) */

let preferScriptTag = false;

async function google(url, body) {
  if (!preferScriptTag) {
    try {
      const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
      return await r.json();
    } catch (err) {
      // Some browsers lose Apps Script replies; the script-tag route always works for small requests.
      if (JSON.stringify(body).length > 7000) throw err;
      // A save that did reach the script is safe to send again: records carry their id from the start.
      preferScriptTag = true;
    }
  }
  return jsonp(url, body);
}

function jsonp(url, body) {
  return new Promise((resolve, reject) => {
    const cb = '__cns' + Date.now() + Math.floor(Math.random() * 1e6);
    const s = document.createElement('script');
    const timer = setTimeout(() => { cleanup(); reject(new Error('The masterfile took too long to answer. Check your connection.')); }, 45000);
    function cleanup() { clearTimeout(timer); delete window[cb]; s.remove(); }
    window[cb] = data => { cleanup(); resolve(data); };
    s.onerror = () => { cleanup(); reject(new Error('Could not reach the masterfile. Check the program link.')); };
    s.src = url + (url.includes('?') ? '&' : '?') + 'p=' + encodeURIComponent(JSON.stringify(body)) + '&callback=' + cb;
    document.head.appendChild(s);
  });
}

/* ---------------------------------------------------------------- demo mode (made-up people, this browser only) */

const DEMO_USERS = [
  { name: 'Dr. Ana Demo', email: 'admin@demo.cns', role: 'Admin', code: 'DEMO01', yearLevel: '' },
  { name: 'Dr. Ben Sample', email: 'consultant@demo.cns', role: 'Consultant', code: 'DEMO02', yearLevel: '' },
  { name: 'Dr. Carla Trial', email: 'resident@demo.cns', role: 'Resident', code: 'DEMO03', yearLevel: '2nd year' },
  { name: 'Dr. Dan Example', email: 'dan@demo.cns', role: 'Resident', code: 'DEMO04', yearLevel: '1st year' },
];

export function startDemo(role = 'Consultant') {
  const u = DEMO_USERS.find(x => x.role === role) || DEMO_USERS[1];
  if (!read(DEMO_KEY, null)) write(DEMO_KEY, { users: DEMO_USERS, records: [] });
  conn.set({ demo: true, email: u.email, code: u.code });
}

function demo(body) {
  const db = read(DEMO_KEY, { users: DEMO_USERS, records: [] });
  const user = db.users.find(u => u.email === String(body.email).toLowerCase() && u.code === String(body.code).toUpperCase());
  if (!user) return { ok: false, error: 'That email and access code do not match.' };
  const pub = u => ({ name: u.name, email: u.email, role: u.role, yearLevel: u.yearLevel, sheetUrl: '' });
  const info = {
    program: 'CNS — Neurology Residency (demo)', version: 1, formUrl: '', demo: true, yearLevels: YEAR_LEVELS,
    residents: db.users.filter(u => u.role === 'Resident').map(u => ({ name: u.name, yearLevel: u.yearLevel })),
    masterUrl: user.role === 'Admin' ? '' : undefined,
  };
  const key = s => String(s || '').toLowerCase().replace(/^dr\.?\s+/, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
  switch (body.action) {
    case 'login': return { ok: true, user: pub(user), info };
    case 'list': {
      let r = db.records;
      if (user.role === 'Resident') r = r.filter(x => key(x.resident) === key(user.name));
      else if (user.role !== 'Admin') r = r.filter(x => x.evaluatorEmail === user.email);
      return { ok: true, records: r, info };
    }
    case 'save': {
      if (user.role === 'Resident') return { ok: false, error: 'Residents cannot grade.' };
      const rec = body.record || {};
      if (!String(rec.resident || '').trim()) return { ok: false, error: 'The resident’s name is missing.' };
      for (const c of ORAL_EXAM.criteria) {
        if (!c.scores.includes(Number(rec.scores?.[c.key]))) return { ok: false, error: `Pick a score for "${c.name}".` };
      }
      const now = new Date();
      const old = rec.id ? db.records.find(x => x.id === rec.id) : null;
      if (old && user.role !== 'Admin' && old.evaluatorEmail !== user.email) return { ok: false, error: 'Only the consultant who gave this grade can change it.' };
      const saved = {
        id: old ? old.id : rec.id || 'OE-' + now.toISOString().replace(/\D/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(),
        form: 'oral',
        date: old ? old.date : localDate(now),
        resident: rec.resident.trim(), yearLevel: rec.yearLevel || '',
        evaluator: old ? old.evaluator : user.name, evaluatorEmail: old ? old.evaluatorEmail : user.email,
        scores: Object.fromEntries(ORAL_EXAM.criteria.map(c => [c.key, Number(rec.scores[c.key])])),
        total: totalOf(rec.scores), comments: rec.comments || '', source: old ? old.source : 'Website',
        editedAt: old ? now.toISOString() : '',
      };
      if (old) db.records[db.records.indexOf(old)] = saved; else db.records.push(saved);
      write(DEMO_KEY, db);
      return { ok: true, record: saved };
    }
    case 'mySheet': return { ok: false, error: 'The demo has no Google Sheets.' };
    case 'users':
      if (user.role !== 'Admin') return { ok: false, error: 'Admins only.' };
      return { ok: true, users: db.users.map(u => ({ ...pub(u), code: u.code })) };
    case 'addUser': {
      if (user.role !== 'Admin') return { ok: false, error: 'Admins only.' };
      const d = body.user || {};
      const email = String(d.email || '').trim().toLowerCase();
      if (!d.name || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'A name and a valid email are needed.' };
      if (db.users.some(u => u.email === email)) return { ok: false, error: email + ' is already a user.' };
      const nu = { name: d.name.trim(), email, role: d.role || 'Consultant', yearLevel: d.role === 'Resident' ? d.yearLevel || '' : '', code: 'DEMO' + String(db.users.length + 1).padStart(2, '0') };
      db.users.push(nu); write(DEMO_KEY, db);
      return { ok: true, user: { ...pub(nu), code: nu.code } };
    }
    default: return { ok: false, error: 'Unknown action.' };
  }
}

export function localDate(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function newId() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `OE-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-` +
    Math.random().toString(36).slice(2, 6).toUpperCase();
}
