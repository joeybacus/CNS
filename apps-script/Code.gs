/**
 * CNS — Neurology residency grading · Google Sheets backend
 * ---------------------------------------------------------------------------
 * This script lives in the MASTERFILE Google Sheet. It:
 *   • keeps the Users tab (consultants, residents, admins) and their access codes,
 *   • writes every evaluation to the masterfile (the one true record),
 *   • at a person's first grade (given or received) builds their own Google Sheet
 *     (in the "CNS Grading Sheets" Drive folder); after that it is updated after every new or changed grade,
 *   • answers the CNS website (Web App), and
 *   • builds the Google Form version of each grading sheet and syncs its answers the same way.
 *
 * One-time setup (README → "Set up the Google side"):
 *   1. Paste this file into the masterfile: Extensions → Apps Script. Save.
 *   2. Choose "setup" in the toolbar → Run (allow access). Your admin access code is in the Users tab.
 *   3. Choose "createOralExamForm" → Run. The form link is saved in the Settings tab.
 *   4. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the /exec URL.
 * After changing this code: Deploy → Manage deployments → Edit → Version: New version → Deploy.
 */

const SCRIPT_VERSION = 5; // 2: own sheets made on request; 3: existing own sheets update after every grade (in the background);
                          // 4: the Google Form asks for the evaluator's name (someone may be signed in with another person's account);
                          // 5: own sheets are made automatically at a person's first grade (given or received)
const YEAR_LEVELS = ['1st year', '2nd year', '3rd year', '4th year'];
const ROLES = ['Admin', 'Consultant', 'Resident'];

const TAB = { users: 'Users', settings: 'Settings', oral: 'Oral Exam', summary: 'Summary' };
const USER_HEAD = ['Name', 'Email', 'Role', 'Year level', 'Access code', 'Own sheet', 'Added'];

// Keep in step with js/forms/oral-exam.js in the website.
const ORAL = {
  key: 'oral',
  tab: TAB.oral,
  title: 'Oral Examination Score Sheet',
  levels: ['Unsatisfactory', 'Needs Improvement', 'Satisfactory', 'Good', 'Exceptional'],
  criteria: [
    ['history', 'Data gathering: Clinical history', 'PPO 1', [3.125, 6.25, 9.375, 11, 12.5]],
    ['exam', 'Data gathering: Physical examination', 'PPO 1', [3.125, 6.25, 9.375, 11, 12.5]],
    ['summary', 'Case summary', 'PPO 1', [2.5, 5, 7.5, 8.75, 10]],
    ['localization', 'Localization', 'PPO 1', [2.5, 5, 7.5, 8.75, 10]],
    ['ddx', 'Differential diagnoses', 'PPO 1, PPO 5', [2.5, 5, 7.5, 8.75, 10]],
    ['impression', 'Primary working impression', 'PPO 1, PPO 5', [2.5, 5, 7.5, 8.75, 10]],
    ['management', 'Management plan and collaborative practice', 'PPO 1, PPO 4, PPO 5, PPO 9', [2.5, 5, 7.5, 8.75, 10]],
    ['diagnostics', 'Interpretation of diagnostics and laboratory results', 'PPO 1, PPO 5', [1.25, 2.5, 3.75, 4.375, 5]],
    ['knowledge', 'Fund of knowledge and clinical reasoning', 'PPO 1, PPO 5', [2.5, 5, 7.5, 8.75, 10]],
    ['professionalism', 'Professionalism: bedside etiquette, presentation', 'PPO 8', [2.5, 5, 7.5, 8.75, 10]],
  ],
};
// Columns of every "Oral Exam" tab (masterfile and own sheets): A ID … U Form response
const ORAL_HEAD = ['ID', 'Date accomplished', 'Resident', 'Year level', 'Evaluator', 'Evaluator email']
  .concat(ORAL.criteria.map(c => c[1]))
  .concat(['Total', 'Comments', 'Source', 'Last edited', 'Form response']);
const COL = { id: 0, date: 1, resident: 2, year: 3, evaluator: 4, email: 5, first: 6, total: 16, comments: 17, source: 18, edited: 19, response: 20 };

/* ------------------------------------------------------------------ setup */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const users = tab_(ss, TAB.users, USER_HEAD);
  tab_(ss, TAB.oral, ORAL_HEAD);
  const settings = tab_(ss, TAB.settings, ['Setting', 'Value']);
  setSetting_('Program', getSetting_('Program') || 'CNS — Neurology Residency');
  setSetting_('Script version', SCRIPT_VERSION);
  if (!getSetting_('Folder ID')) {
    const folder = DriveApp.createFolder('CNS Grading Sheets');
    setSetting_('Folder ID', folder.getId());
  }
  settings.setColumnWidth(1, 180); settings.setColumnWidth(2, 520);

  // The owner is the first admin
  const me = Session.getEffectiveUser().getEmail();
  if (!findUser_(me)) {
    users.appendRow([ownerName_(me), me, 'Admin', '', newCode_(), '', new Date()]);
  }
  summaryTab_(ss);
  users.setFrozenRows(1);
  safeToast_('CNS is set up. Your access code is in the Users tab.');
}

function summaryTab_(ss) {
  let sh = ss.getSheetByName(TAB.summary);
  if (!sh) sh = ss.insertSheet(TAB.summary);
  sh.clear();
  sh.getRange('A1').setValue('Oral Examination — average per resident (updates by itself)').setFontWeight('bold');
  sh.getRange('A3').setFormula(
    "=IFERROR(QUERY('" + TAB.oral + "'!A:Q, \"select C, D, count(Q), avg(Q), min(Q), max(Q) where C is not null group by C, D " +
    "label C 'Resident', D 'Year level', count(Q) 'Evaluations', avg(Q) 'Average', min(Q) 'Lowest', max(Q) 'Highest'\", 1), \"No evaluations yet\")");
}

function ownerName_(email) {
  return email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, s => s.toUpperCase());
}

/* ------------------------------------------------------------------ the website (Web App) */

function doGet(e) {
  const p = e && e.parameter || {};
  if (!p.p) return ContentService.createTextOutput('CNS grading backend is running (version ' + SCRIPT_VERSION + ').');
  let body; try { body = JSON.parse(p.p); } catch (err) { body = {}; }
  const out = JSON.stringify(handle_(body));
  if (p.callback && /^[\w.$]+$/.test(p.callback)) {
    return ContentService.createTextOutput(p.callback + '(' + out + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let body; try { body = JSON.parse(e.postData.contents); } catch (err) { body = {}; }
  return ContentService.createTextOutput(JSON.stringify(handle_(body))).setMimeType(ContentService.MimeType.JSON);
}

function handle_(body) {
  try {
    const action = body.action;
    if (action === 'hello') return { ok: true, version: SCRIPT_VERSION, program: getSetting_('Program') };
    const user = auth_(body.email, body.code);
    if (!user) return { ok: false, error: 'That email and access code do not match. Ask your program admin for your code.' };
    const isAdmin = user.role === 'Admin';

    if (action === 'login') return { ok: true, user: publicUser_(user, true), info: info_(user) };
    if (action === 'list') return { ok: true, records: listFor_(user), info: info_(user) };
    if (action === 'mySheet') {
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try { return Object.assign({ ok: true }, refreshOwnSheet_(user)); }
      finally { lock.releaseLock(); }
    }
    if (action === 'save') {
      if (user.role === 'Resident') return { ok: false, error: 'Residents cannot grade.' };
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try { return { ok: true, record: saveOral_(body.record || {}, user, 'Website') }; }
      finally { lock.releaseLock(); }
    }
    if (action === 'syncOwn') {
      // Sent by the website right after a save, without waiting for it: makes or updates the own sheets.
      if (user.role === 'Resident') return { ok: false, error: 'Residents cannot grade.' };
      const lock = LockService.getScriptLock(); lock.waitLock(30000);
      try { return { ok: true, updated: syncOwnSheets_(body.id, body.prevResident) }; }
      finally { lock.releaseLock(); }
    }
    if (action === 'users') {
      if (!isAdmin) return { ok: false, error: 'Admins only.' };
      return { ok: true, users: allUsers_().map(u => Object.assign(publicUser_(u, true), { code: u.code })) };
    }
    if (action === 'addUser') {
      if (!isAdmin) return { ok: false, error: 'Admins only.' };
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try { const nu = addUser_(body.user || {}); return { ok: true, user: Object.assign(publicUser_(nu, true), { code: nu.code }) }; }
      finally { lock.releaseLock(); }
    }
    return { ok: false, error: 'Unknown action: ' + action };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

function info_(user) {
  const out = {
    program: getSetting_('Program'),
    version: SCRIPT_VERSION,
    formUrl: getSetting_('Oral Exam form') || '',
    residents: allUsers_().filter(u => u.role === 'Resident').map(u => ({ name: u.name, yearLevel: u.yearLevel })),
    yearLevels: YEAR_LEVELS,
  };
  if (user.role === 'Admin') out.masterUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  return out;
}

function publicUser_(u, withSheet) {
  const o = { name: u.name, email: u.email, role: u.role, yearLevel: u.yearLevel };
  if (withSheet) o.sheetUrl = u.sheetId ? 'https://docs.google.com/spreadsheets/d/' + u.sheetId + '/edit' : '';
  return o;
}

/* ------------------------------------------------------------------ users */

function allUsers_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.users);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEAD.length).getValues().map((r, i) => ({
    row: i + 2, name: String(r[0]).trim(), email: String(r[1]).trim().toLowerCase(),
    role: ROLES.indexOf(String(r[2]).trim()) >= 0 ? String(r[2]).trim() : 'Consultant',
    yearLevel: String(r[3]).trim(), code: String(r[4]).trim(), sheetId: idFromUrl_(String(r[5]).trim()),
  })).filter(u => u.email);
}

function findUser_(email) {
  email = String(email || '').trim().toLowerCase();
  return allUsers_().filter(u => u.email === email)[0] || null;
}

function auth_(email, code) {
  const u = findUser_(email);
  if (!u || !u.code || String(code || '').trim().toUpperCase() !== u.code.toUpperCase()) return null;
  return u;
}

function addUser_(d) {
  const name = String(d.name || '').trim(), email = String(d.email || '').trim().toLowerCase();
  const role = ROLES.indexOf(d.role) >= 0 ? d.role : 'Consultant';
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('A name and a valid email are needed.');
  if (findUser_(email)) throw new Error(email + ' is already a user.');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.users);
  sh.appendRow([name, email, role, role === 'Resident' ? (d.yearLevel || '') : '', newCode_(), '', new Date()]);
  if (role !== 'Resident') { try { refreshFormEvaluators(); } catch (e) { console.warn('Form evaluator list: ' + e); } }
  return findUser_(email);
}

/**
 * The person's own Google Sheet, made at their first grade (or when they click "My Google Sheet" on the website)
 * and shared with them as a viewer. Each request rewrites it from the masterfile, so it never drifts.
 */
function refreshOwnSheet_(u) {
  const sheetId = ensureOwnSheet_(u);
  const sh = ownTab_(sheetId);
  const rows = ownRows_(u);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, ORAL_HEAD.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, ORAL_HEAD.length).setValues(rows);
  const when = Utilities.formatDate(new Date(), tz_(), 'MMM d, yyyy h:mm a');
  sh.getRange(1, 1).setNote('Copied from the CNS masterfile on ' + when + '. Open "My Google Sheet" on the CNS website to refresh it.');
  return { url: 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit', count: rows.length, refreshed: when };
}

/** Masterfile rows that belong in a person's own sheet: grades they gave, or (residents) grades they received. */
function ownRows_(u) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.oral);
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, ORAL_HEAD.length).getValues().filter(r => r[COL.id]);
  if (u.role === 'Resident') return rows.filter(r => nameKey_(r[COL.resident]) === nameKey_(u.name));
  return rows.filter(r => String(r[COL.email]).toLowerCase() === u.email);
}

/**
 * After a grade is saved: makes (first grade) or rewrites the own sheets of the evaluator and the resident, if they
 * are in the Users tab. A previous resident or evaluator (the name was changed) is rewritten only if they have a sheet.
 */
function syncOwnSheets_(id, prevResident, prevEmail) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.oral);
  let row = null;
  if (id && sh.getLastRow() > 1) {
    const data = sh.getRange(2, 1, sh.getLastRow() - 1, ORAL_HEAD.length).getValues();
    for (let i = 0; i < data.length; i++) if (String(data[i][COL.id]) === String(id)) { row = data[i]; break; }
  }
  if (!row) return 0;
  const users = allUsers_();
  const keys = [nameKey_(row[COL.resident]), nameKey_(prevResident)].filter(Boolean);
  const email = String(row[COL.email]).toLowerCase(), key = nameKey_(row[COL.resident]);
  const emails = [email, String(prevEmail || '').toLowerCase()].filter(Boolean);
  const isNow = u => u.email === email || (u.role === 'Resident' && nameKey_(u.name) === key);
  const who = users.filter(u => isNow(u) || (u.sheetId && (emails.indexOf(u.email) >= 0 || (u.role === 'Resident' && keys.indexOf(nameKey_(u.name)) >= 0))));
  who.forEach(u => { try { refreshOwnSheet_(u); } catch (e) { console.warn('Own sheet of ' + u.email + ': ' + e); } });
  return who.length;
}

function ensureOwnSheet_(u) {
  if (u.sheetId) return u.sheetId;
  const ss = SpreadsheetApp.create('CNS grades — ' + u.name);
  const first = ss.getSheets()[0];
  first.setName(TAB.oral);
  first.getRange(1, 1, 1, ORAL_HEAD.length).setValues([ORAL_HEAD]).setFontWeight('bold');
  first.setFrozenRows(1);
  const file = DriveApp.getFileById(ss.getId());
  const folderId = getSetting_('Folder ID');
  if (folderId) { try { file.moveTo(DriveApp.getFolderById(folderId)); } catch (e) {} }
  try { file.addViewer(u.email); } catch (e) { /* not a Google account: share by hand */ }
  const users = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.users);
  users.getRange(u.row, 6).setValue(ss.getUrl());
  if (!users.getRange(u.row, 5).getValue()) users.getRange(u.row, 5).setValue(newCode_());
  u.sheetId = ss.getId();
  return u.sheetId;
}

/** Run from the editor after typing users straight into the Users tab: gives everyone without a code an access code. */
function fillCodes() {
  const users = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.users);
  allUsers_().forEach(u => { if (!u.code) users.getRange(u.row, 5).setValue(newCode_()); });
}

function newCode_() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
  return s;
}

/* ------------------------------------------------------------------ evaluations */

function rowToRecord_(r) {
  const scores = {};
  ORAL.criteria.forEach((c, i) => { scores[c[0]] = r[COL.first + i] === '' ? null : Number(r[COL.first + i]); });
  return {
    id: String(r[COL.id]), form: 'oral', date: dateStr_(r[COL.date]), resident: String(r[COL.resident]),
    yearLevel: String(r[COL.year]), evaluator: String(r[COL.evaluator]), evaluatorEmail: String(r[COL.email]).toLowerCase(),
    scores: scores, total: Number(r[COL.total]) || 0, comments: String(r[COL.comments]),
    source: String(r[COL.source]), editedAt: r[COL.edited] ? new Date(r[COL.edited]).toISOString() : '',
  };
}

function listFor_(user) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.oral);
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, ORAL_HEAD.length).getValues().filter(r => r[COL.id]);
  const all = rows.map(rowToRecord_);
  if (user.role === 'Admin') return all;
  if (user.role === 'Resident') return all.filter(r => nameKey_(r.resident) === nameKey_(user.name));
  return all.filter(r => r.evaluatorEmail === user.email);
}

/**
 * Creates or updates one Oral Exam evaluation everywhere it belongs.
 * fromForm: the evaluator comes from the form's "Name of evaluator" answer, so an edited response may change it.
 */
function saveOral_(rec, user, source, responseId, fromForm) {
  const master = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.oral);
  const resident = String(rec.resident || '').trim();
  if (!resident) throw new Error('The resident\'s name is missing.');
  const scores = [];
  ORAL.criteria.forEach(c => {
    const v = Number(rec.scores && rec.scores[c[0]]);
    if (c[3].indexOf(v) < 0) throw new Error('Pick a score for "' + c[1] + '".');
    scores.push(v);
  });
  const total = Math.round(scores.reduce((a, b) => a + b, 0) * 1000) / 1000;

  // Find an existing row: by id (website) or by form response id (Google Form edits)
  let rowIdx = -1, old = null;
  if (master.getLastRow() > 1) {
    const data = master.getRange(2, 1, master.getLastRow() - 1, ORAL_HEAD.length).getValues();
    for (let i = 0; i < data.length; i++) {
      if ((rec.id && String(data[i][COL.id]) === String(rec.id)) || (responseId && data[i][COL.response] === responseId)) {
        rowIdx = i + 2; old = data[i]; break;
      }
    }
  }
  // New evaluations carry an id made by the website, so a save sent twice (lost reply, retry) stays one row.
  if (rec.id && !/^OE-[\w-]{6,40}$/.test(String(rec.id))) throw new Error('Bad evaluation id.');
  if (old && !fromForm && user.role !== 'Admin' && String(old[COL.email]).toLowerCase() !== user.email) {
    throw new Error('Only the consultant who gave this grade can change it.');
  }

  const now = new Date();
  const id = old ? String(old[COL.id]) : rec.id ? String(rec.id) : 'OE-' + Utilities.formatDate(now, tz_(), 'yyyyMMdd-HHmmss') + '-' + newCode_().slice(0, 3);
  const row = [
    id,
    old ? old[COL.date] : Utilities.formatDate(now, tz_(), 'yyyy-MM-dd'),
    resident,
    String(rec.yearLevel || ''),
    old && !fromForm ? old[COL.evaluator] : user.name,
    old && !fromForm ? old[COL.email] : user.email,
  ].concat(scores).concat([
    total, String(rec.comments || ''), old && !fromForm ? old[COL.source] : source, old ? now : '', old ? old[COL.response] : (responseId || ''),
  ]);

  // Only the masterfile is written here; own sheets are made or updated just after (syncOwnSheets_).
  if (rowIdx > 0) master.getRange(rowIdx, 1, 1, row.length).setValues([row]);
  else master.appendRow(row);
  return rowToRecord_(row);
}

function ownTab_(sheetId) {
  const ss = SpreadsheetApp.openById(sheetId);
  return tab_(ss, TAB.oral, ORAL_HEAD);
}

/* ------------------------------------------------------------------ Google Form option */

/** Run once from the editor. Builds the Oral Exam Google Form and links its answers to this script. */
function createOralExamForm() {
  if (getSetting_('Oral Exam form ID')) throw new Error('The form already exists: ' + getSetting_('Oral Exam form') + ' (clear the three "Oral Exam form" rows in Settings to make a new one).');
  const form = FormApp.create('CNS — ' + ORAL.title);
  form.setDescription(FORM_DESCRIPTION);
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); } catch (e) { form.setCollectEmail(true); }
  form.setAllowResponseEdits(true);
  form.setProgressBar(false);
  form.addListItem().setTitle(EVALUATOR_Q).setHelpText(EVALUATOR_HELP).setChoiceValues(evaluatorNames_()).setRequired(true);
  form.addTextItem().setTitle('Name of the resident').setRequired(true);
  form.addListItem().setTitle('Year level').setChoiceValues(YEAR_LEVELS).setRequired(true);
  const texts = ORAL_TEXTS_();
  ORAL.criteria.forEach((c, i) => {
    const item = form.addMultipleChoiceItem().setTitle(c[1] + ' (' + c[2] + ')').setRequired(true);
    item.setChoiceValues(c[3].map((s, j) => s + ' — ' + ORAL.levels[j] + ': ' + texts[i][j]));
  });
  form.addParagraphTextItem().setTitle('Qualitative feedback / other comments');
  form.setConfirmationMessage(FORM_THANKS);

  // Keep raw answers next to the masterfile too (a "Form responses" tab), then link the trigger
  try { form.setDestination(FormApp.DestinationType.SPREADSHEET, SpreadsheetApp.getActiveSpreadsheet().getId()); } catch (e) {}
  ScriptApp.newTrigger('onOralFormSubmit').forForm(form).onFormSubmit().create();
  setSetting_('Oral Exam form ID', form.getId());
  setSetting_('Oral Exam form', form.getPublishedUrl());
  setSetting_('Oral Exam form (edit)', form.getEditUrl());
  const folderId = getSetting_('Folder ID');
  if (folderId) { try { DriveApp.getFileById(form.getId()).moveTo(DriveApp.getFolderById(folderId)); } catch (e) {} }
  safeToast_('Google Form created. Its link is in the Settings tab.');
}

const FORM_THANKS = 'Thank you. The grade is saved to the CNS masterfile and your own Google Sheet. You can also see and change it on the CNS website.';
const FORM_DESCRIPTION = 'Philippine Neurological Association · Adult Neurology Specialty Board — Assessment Tool for ORAL EXAMINATION Version 2.\n\n' +
  'IMPORTANT: Sign in with YOUR OWN Google account — the email registered in the CNS masterfile (the same one you use on the CNS website). ' +
  'If you are using someone else\'s phone or computer, switch to your account first (tap the account name at the top → Switch account). ' +
  'Either way, choose your own name under "Name of evaluator": the grade is recorded under that name.\n\n' +
  'In each row, choose the level that matches the trainee. The total is computed for you, and the grade goes to the CNS masterfile. ' +
  'You can edit your answers later from the link in your confirmation, or on the CNS website.';
const EVALUATOR_Q = 'Name of evaluator';
const EVALUATOR_HELP = 'Choose YOUR name, even if this phone is signed in to another person\'s account. The grade is recorded under the name you choose.';

/** Consultants and admins in the Users tab, A to Z: the choices for "Name of evaluator". */
function evaluatorNames_() {
  const names = allUsers_().filter(u => u.role !== 'Resident' && u.name).map(u => u.name);
  return names.length ? names.sort((a, b) => a.localeCompare(b)) : ['(no consultants yet)'];
}

/**
 * Run after typing consultants straight into the Users tab (adding one on the website does this by itself):
 * brings the form's "Name of evaluator" choices up to date. The first run (script version 4) also adds the
 * question and the sign-in notice to the existing form.
 */
function refreshFormEvaluators() {
  const id = getSetting_('Oral Exam form ID');
  if (!id) return;
  const form = FormApp.openById(id);
  const found = form.getItems(FormApp.ItemType.LIST).filter(i => i.getTitle() === EVALUATOR_Q)[0];
  let item = found ? found.asListItem() : null;
  if (!item) {
    item = form.addListItem().setTitle(EVALUATOR_Q).setHelpText(EVALUATOR_HELP).setRequired(true);
    form.moveItem(item.getIndex(), 0);
  }
  item.setChoiceValues(evaluatorNames_());
  form.setDescription(FORM_DESCRIPTION);
}

/** Run once after updating to script version 2: brings the existing form's wording in line (grades go to the masterfile). */
function refreshFormText() {
  const id = getSetting_('Oral Exam form ID');
  if (!id) throw new Error('No Oral Exam form yet. Run createOralExamForm first.');
  const form = FormApp.openById(id);
  form.setDescription(form.getDescription().replace('goes to your own CNS sheet and the masterfile', 'goes to the CNS masterfile'));
  form.setConfirmationMessage(FORM_THANKS);
}

/** Trigger: a consultant submitted (or edited) the Google Form. */
function onOralFormSubmit(e) {
  const resp = e.response;
  const email = String(resp.getRespondentEmail() || '').toLowerCase();
  const answers = {};
  resp.getItemResponses().forEach(ir => { answers[ir.getItem().getTitle()] = ir.getResponse(); });
  const rec = { resident: answers['Name of the resident'], yearLevel: answers['Year level'], comments: answers['Qualitative feedback / other comments'] || '', scores: {} };
  ORAL.criteria.forEach(c => {
    const a = String(answers[c[1] + ' (' + c[2] + ')'] || '');
    rec.scores[c[0]] = parseFloat(a);
  });
  // The evaluator is the name chosen in the form; the signed-in account is only a fallback
  // (a consultant may be using a colleague's phone that is signed in to the colleague's account).
  const account = findUser_(email);
  const chosen = nameKey_(answers[EVALUATOR_Q]);
  const named = chosen ? allUsers_().filter(u => u.role !== 'Resident' && nameKey_(u.name) === chosen)[0] : null;
  let user = named || account;
  if (!user) user = { name: String(answers[EVALUATOR_Q] || email || 'Unknown') + ' (not in Users tab)', email: email, role: 'Consultant' };
  let source = 'Google Form';
  if (user.email !== email) source += ' (sent from ' + (account ? account.name + '\'s' : 'another') + ' account)';
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const before = rowByResponse_(resp.getId());
    const saved = saveOral_(rec, user, source, resp.getId(), true);
    syncOwnSheets_(saved.id, before ? before[COL.resident] : '', before ? before[COL.email] : '');
  }
  finally { lock.releaseLock(); }
}

function rowByResponse_(responseId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.oral);
  if (!sh || sh.getLastRow() < 2) return null;
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, ORAL_HEAD.length).getValues();
  for (let i = 0; i < data.length; i++) if (data[i][COL.response] === responseId) return data[i];
  return null;
}

function ORAL_TEXTS_() {
  const dg = ['Lacks majority of the pertinent details', 'Lacks some pertinent details; needs constant prompting', 'Relevant details are presented when hinted', 'Relevant details are presented; just enough to arrive at a sound localization'];
  return [
    dg.concat(['Exhaustive clinical history; goes beyond basic details']),
    dg.concat(['Exhaustive physical examination']),
    ['Fails to outline relevant details in the case summary', 'Needs constant prompting in outlining relevant details in the case summary', 'Shows basic integration of relevant details when hinted', 'Able to integrate relevant details in the case summary', 'Demonstrates mastery in justifying relevant details in the case summary'],
    ['Erroneous or inadequate correlation of clinical findings and localization', 'Needs constant prompting to arrive at correct correlation and localization', 'Shows basic correlation between symptoms and localization when hinted', 'Appropriate correlation of clinical findings and localization', 'There is mastery in correlating clinical findings and localization'],
    ['Fails to outline plausible differential diagnoses', 'Needs constant prompting to outline plausible differential diagnoses', 'Presents basic outline of differential diagnosis when hinted', 'Able to outline plausible differential diagnoses', 'Demonstrates mastery in differentiating plausible and improbable differentials; cites relevant evidence on clinical presentations'],
    ['Fails to identify the logical primary diagnosis', 'Able to identify the logical primary diagnosis but fails to give adequate justification', 'Presents basic justification of the primary diagnosis when hinted', 'Able to identify and justify the logical primary diagnosis', 'Able to identify logical primary diagnosis using relevant evidence from literature'],
    ['Fails to outline logical pharmacologic and non-pharmacologic management plan', 'Needs constant prompting in outlining logical pharmacologic and non-pharmacologic plan', 'Presents basic justification of essential pharmacologic and non-pharmacologic plan when hinted', 'Able to identify and justify all pharmacologic and non-pharmacologic plan; able to identify appropriate referrals and indicate prognosis', 'Goes beyond basic justification; cites relevant evidence from the literature to support the plan; cites local context in justifying therapeutic plan'],
    ['Fails to provide the correct interpretation of the given laboratory results', 'Needs constant prompting to arrive at the correct interpretation of the given laboratory results', 'Presents basic interpretations of diagnostic studies results when hinted', 'Able to provide correct interpretations of the given laboratory results; somehow familiar with sensitivity and specificity of the given tests', 'Demonstrates mastery in interpreting laboratory results; erudite about the specificity and sensitivity of the given tests'],
    ['Fails to provide correct answers to theoretical questions', 'Needs constant prompting to arrive at correct answers to theoretical questions', 'Shows basic knowledge related to theoretical questions but could not go deeper', 'Able to provide logical answers to theoretical questions', 'Demonstrates mastery in answering theoretical questions'],
    ['Fails to demonstrate empathetic and sensitive behavior towards the patient and tribunal', 'Needs constant prompting to be able to demonstrate professional etiquette', 'Generally presentable; exerts demonstrable extra effort when communicating with the patient and tribunal', 'Conducts the interview, physical examination, and presentation with professional attitude and etiquette', 'Empathetic and sensitive to the needs of the patient; professionally conducts self towards the patient and the tribunal'],
  ];
}

/* ------------------------------------------------------------------ helpers */

function tab_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getSetting_(key) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB.settings);
  if (!sh || sh.getLastRow() < 2) return '';
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) if (rows[i][0] === key) return rows[i][1];
  return '';
}

function setSetting_(key, value) {
  const sh = tab_(SpreadsheetApp.getActiveSpreadsheet(), TAB.settings, ['Setting', 'Value']);
  if (sh.getLastRow() > 1) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < rows.length; i++) if (rows[i][0] === key) { sh.getRange(i + 2, 2).setValue(value); return; }
  }
  sh.appendRow([key, value]);
}

function nameKey_(s) { return String(s || '').toLowerCase().replace(/^dr\.?\s+/, '').replace(/[^a-z0-9ñ]+/g, ' ').trim(); }
function idFromUrl_(s) { const m = /\/d\/([\w-]{20,})/.exec(s); return m ? m[1] : (/^[\w-]{20,}$/.test(s) ? s : ''); }
function tz_() { return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Manila'; }
function dateStr_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') : String(v || ''); }
function safeToast_(msg) { try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'CNS', 8); } catch (e) {} }
