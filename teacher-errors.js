/* ── Error log view ──────────────────────────────────────────────────────
   What the site's safety net caught on students' (and this console's)
   devices: one anonymous siteErrors/{autoId} doc per error, written by
   SITE_ERRORS in app/boot.js (at most 5 per page load, each message once).
   A doc holds kind, message, file, line, col, stack (top 3 frames), page,
   version, day, lang: no uid, no name, no time finer than the day.

   This view reads the newest TEACHER_ERRORS_READ_MAX docs (by day) dated no
   later than the latest day the rules accept (teacherErrorsLatestDay()),
   groups them by message, newest day first, and shows a count per day, the
   pages, versions and places seen, and the stack top on demand. A doc dated
   later is impossible (a wrong clock, or written by hand before the rules
   checked the day): it is left out and counted in one line, so a pile of
   them can never hide the real ones. "Delete older than 30 days" removes
   every doc whose day is before the cutoff, every impossible one and every
   test entry, after a confirm.

   "Send a test entry" tells a dead log from a quiet one (both show "No
   errors logged."): it sends SITE_ERRORS.TEST_MESSAGE through the logger's
   own path (SITE_ERRORS.test() in app/boot.js: the same scrub, caps, fits()
   and add() as a real error), reads the entry back from the server, and
   says which of three things happened: the log works, it is NOT working
   (the write was refused), or it could not be checked (and why). A refused
   or failed write turns the logger off for this page load, so the answer
   then says to reload the console before testing again. The test entry is
   listed, marked as a test.

   Every value here was written by a student's device: it is
   untrusted and escaped at the point it is drawn (escHtml / escAttr), and no
   value is ever put inside an inline handler.

   Needs the siteErrors block of firestore.rules pasted into the Firebase
   console. Until then every read is refused, and the view says so. */
const TEACHER_ERRORS_READ_MAX = 1000;
const TEACHER_ERRORS_KEEP_DAYS = 30;
let teacherErrorsNote = '';      // one line shown above the list after a delete
let teacherErrorsBusy = false;   // a delete or a test is running: a second click does nothing
const TEACHER_ERRORS_TEST_WAIT_MS = 20000;

/* YYYY-MM-DD, this computer's date, n days before today. */
function teacherErrorsDay(n){
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
/* The latest day firestore.rules "ERROR LOG" accepts: tomorrow by the UTC
   date (the rules allow a device's date one day either side of it). */
function teacherErrorsLatestDay(){
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}
/* Groups docs by kind + message. Each group: the newest day, the total, a
   count per day (newest first), and the distinct pages, versions, places
   (file:line:col), languages and stack tops, each with its count. Groups are
   newest day first, then the biggest. Every field is coerced to a string or
   number here, so a doc of the wrong shape cannot throw. */
function teacherErrorGroups(docs){
  const by = new Map();
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for(const raw of docs || []){
    const d = raw && typeof raw === 'object' ? raw : {};
    const kind = d.kind === 'rejection' ? 'rejection' : 'error';
    const msg = String(d.message == null ? '' : d.message);
    const key = kind + '\u0000' + msg;
    let g = by.get(key);
    if(!g){ g = { kind, message: msg, total: 0, newest: '', days: new Map(), pages: new Map(), versions: new Map(), places: new Map(), langs: new Map(), stacks: new Map() }; by.set(key, g); }
    const day = String(d.day == null ? '' : d.day);
    g.total++;
    if(day > g.newest) g.newest = day;
    bump(g.days, day || '—');
    bump(g.pages, String(d.page == null ? '' : d.page) || '—');
    bump(g.versions, String(d.version == null ? '' : d.version) || '—');
    const file = String(d.file == null ? '' : d.file);
    bump(g.places, file ? file + ':' + (Number(d.line) || 0) + ':' + (Number(d.col) || 0) : '—');
    bump(g.langs, String(d.lang == null ? '' : d.lang) || '—');
    const st = String(d.stack == null ? '' : d.stack);
    if(st) bump(g.stacks, st);
  }
  return [...by.values()].sort((a, b) => (a.newest < b.newest ? 1 : a.newest > b.newest ? -1 : b.total - a.total));
}
/* "a ×3 · b ×1": a count map, biggest first, at most `max` entries. */
function teacherErrorsCounts(m, max, byKeyDesc){
  const list = [...m.entries()].sort(byKeyDesc ? (a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0) : (a, b) => b[1] - a[1]);
  const shown = list.slice(0, max).map(([k, n]) => `${escHtml(k)} <b>×${n}</b>`).join(' · ');
  return list.length > max ? `${shown} · <i>+${list.length - max} more</i>` : shown;
}
function teacherErrorsHtml(docs, more, future, latest){
  const groups = teacherErrorGroups(docs);
  const head = `<div class="tg-note">
      <button class="tg-seg-btn t-btn" onclick="renderTeacherErrors()">Refresh</button>
      <button class="tg-seg-btn t-btn" onclick="teacherErrorsDeleteOld()">Delete older than ${TEACHER_ERRORS_KEEP_DAYS} days</button>
      <button class="tg-seg-btn t-btn" onclick="teacherErrorsSendTest()">Send a test entry</button>
    </div>
    <div class="tg-note">Errors the site hit on students' devices (and on this console), with no names: at most 5 per page load, each message once per load. A count is page loads that hit it.${more ? ` More than ${TEACHER_ERRORS_READ_MAX} are logged: only the newest ${TEACHER_ERRORS_READ_MAX} are counted here, so the counts on the oldest day shown may be low.` : ''}</div>`
    + (future ? `<div class="tg-note">${future >= TEACHER_ERRORS_READ_MAX ? `${TEACHER_ERRORS_READ_MAX} or more entries` : future === 1 ? '1 entry' : `${future} entries`} with an impossible date (after ${escHtml(latest || '')}) ${future === 1 ? 'was' : 'were'} hidden. "Delete older than ${TEACHER_ERRORS_KEEP_DAYS} days" deletes them too.</div>` : '')
    + teacherErrorsNoteHtml();
  if(!groups.length) return head + '<div class="t-loading">No errors logged.</div>';
  const rows = groups.map(g => {
    const stacks = [...g.stacks.entries()].sort((a, b) => b[1] - a[1]);
    const stackCell = stacks.length
      ? `<details><summary>Stack top (${stacks.length})</summary>${stacks.slice(0, 5).map(([s, n]) => `<pre style="white-space:pre-wrap;word-break:break-all;margin:6px 0;font-size:12px">${escHtml(s)}${stacks.length > 1 ? `\n<b>×${n}</b>` : ''}</pre>`).join('')}${stacks.length > 5 ? `<i>+${stacks.length - 5} more</i>` : ''}</details>`
      : '—';
    const isTest = g.message === teacherErrorsTestMessage();
    return `<tr><td style="max-width:420px;word-break:break-word"><b>${escHtml(g.message)}</b>${isTest ? ' <i>(a test entry, from "Send a test entry")</i>' : ''}<br><span class="tg-note">${g.kind === 'rejection' ? 'Unhandled promise rejection' : 'Error'} · ${teacherErrorsCounts(g.places, 3)}</span></td>`
      + `<td>${g.total}</td>`
      + `<td style="white-space:nowrap">${teacherErrorsCounts(g.days, 7, true).split(' · ').join('<br>')}</td>`
      + `<td style="word-break:break-word">${teacherErrorsCounts(g.pages, 5)}</td>`
      + `<td style="word-break:break-word">${teacherErrorsCounts(g.versions, 4)}<br><span class="tg-note">${teacherErrorsCounts(g.langs, 2)}</span></td>`
      + `<td style="max-width:360px">${stackCell}</td></tr>`;
  }).join('');
  return head + `<div class="t-grid-wrap"><table><thead><tr><th>Message</th><th>Total</th><th>Days</th><th>Pages</th><th>Versions · language</th><th>Stack</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function teacherErrorsNoteHtml(){
  return teacherErrorsNote ? `<div class="tg-note"><b>${escHtml(teacherErrorsNote)}</b></div>` : '';
}
/* The logger's test message ('' if the logger is missing: nothing is then marked). */
function teacherErrorsTestMessage(){
  try{ return (typeof SITE_ERRORS !== 'undefined' && SITE_ERRORS && SITE_ERRORS.TEST_MESSAGE) || ''; }catch(_){ return ''; }
}
/* A refused read or delete before the rules are published comes back as
   permission-denied; anything else is a connection problem. */
function teacherErrorsFailHtml(e, what){
  if(e && e.code === 'permission-denied'){
    return '<div class="t-loading">The error log is not switched on yet: its rules are not published. Paste firestore.rules into the Firebase console (Firestore Database → Rules → Publish), then press Refresh.</div>';
  }
  return `<div class="t-loading">Could not ${escHtml(what)} the error log. Check your connection and press Refresh.</div>`
    + '<div class="tg-note"><button class="tg-seg-btn t-btn" onclick="renderTeacherErrors()">Refresh</button></div>';
}
async function renderTeacherErrors(){
  const box = document.getElementById('t-grid-container');
  if(!box) return;
  box.innerHTML = '<div class="t-loading">Loading the error log…</div>';
  let docs, more = false, future = 0;
  const latest = teacherErrorsLatestDay();
  try{
    await ensureDb();
    /* One more than shown, to know whether more exist. A range and an
       orderBy on the same field (day) need no composite index. */
    const [snap, fut] = await Promise.all([
      db.collection('siteErrors').where('day', '<=', latest).orderBy('day', 'desc').limit(TEACHER_ERRORS_READ_MAX + 1).get({ source: 'server' }),
      db.collection('siteErrors').where('day', '>', latest).limit(TEACHER_ERRORS_READ_MAX).get({ source: 'server' }),
    ]);
    more = snap.docs.length > TEACHER_ERRORS_READ_MAX;
    docs = snap.docs.slice(0, TEACHER_ERRORS_READ_MAX).map(d => d.data());
    future = fut.docs.length;
  }catch(e){
    // Same stale-view guard as the success path: a late failure must not paint over another view.
    if(teacherView === 'errors') box.innerHTML = teacherErrorsNoteHtml() + teacherErrorsFailHtml(e, 'load');
    teacherErrorsNote = '';
    return;
  }
  if(teacherView !== 'errors') return;
  box.innerHTML = teacherErrorsHtml(docs, more, future, latest);
  teacherErrorsNote = '';   // said once
}
/* Deletes every doc whose day is before today minus 30 days, then every doc
   dated after the latest day the rules accept (an impossible date), then
   every test entry, 400 at a time (a batch holds at most 500), for at most
   50 rounds (20,000 docs) each. */
async function teacherErrorsDeleteOld(){
  if(teacherErrorsBusy) return;
  const cutoff = teacherErrorsDay(TEACHER_ERRORS_KEEP_DAYS), latest = teacherErrorsLatestDay(), testMsg = teacherErrorsTestMessage();
  if(!confirm(`Delete every logged error from before ${cutoff}, every test entry, and every one with an impossible date (after ${latest})? This cannot be undone.`)) return;
  teacherErrorsBusy = true;
  let n = 0, nTest = 0;
  try{
    await ensureDb();
    const passes = [['day', '<', cutoff], ['day', '>', latest]];
    if(testMsg) passes.push(['message', '==', testMsg]);
    for(const [field, op, value] of passes){
      for(let round = 0; round < 50; round++){
        const snap = await db.collection('siteErrors').where(field, op, value).limit(400).get({ source: 'server' });
        if(snap.empty) break;
        const batch = db.batch();
        snap.docs.forEach(d => batch.delete(d.ref));
        await batch.commit();
        n += snap.docs.length;
        if(field === 'message') nTest += snap.docs.length;
      }
    }
    const nOld = n - nTest;
    teacherErrorsNote = !n ? `Nothing from before ${cutoff} or after ${latest}, and no test entry, to delete.`
      : (nOld ? `Deleted ${nOld} error${nOld === 1 ? '' : 's'} from before ${cutoff} or after ${latest}.` : '')
        + (nTest ? `${nOld ? ' ' : ''}Deleted ${nTest} test entr${nTest === 1 ? 'y' : 'ies'}.` : '');
  }catch(e){
    teacherErrorsBusy = false;
    teacherErrorsNote = n ? `Deleted ${n}, then the delete stopped. Press the button again to finish.` : '';
    const box = document.getElementById('t-grid-container');
    if(teacherView === 'errors' && box) box.innerHTML = teacherErrorsNoteHtml() + teacherErrorsFailHtml(e, 'delete from');
    teacherErrorsNote = '';
    return;
  }
  teacherErrorsBusy = false;
  if(teacherView === 'errors') renderTeacherErrors();
}

/* "Send a test entry": one entry through the logger's own path, then a read
   from the server. The answer is shown above the list (teacherErrorsNote),
   which is then re-read, so the test entry shows in it. Never says the log
   works without the entry read back from the server, field for field. */
async function teacherErrorsSendTest(){
  if(teacherErrorsBusy) return;
  teacherErrorsBusy = true;
  let note;
  try{ note = await teacherErrorsRunTest(); }
  catch(e){ note = 'The log could not be checked: ' + String((e && (e.code || e.message)) || e) + '.'; }
  teacherErrorsBusy = false;
  teacherErrorsNote = note;
  if(teacherView === 'errors') renderTeacherErrors();
  else teacherErrorsNote = '';
}
async function teacherErrorsRunTest(){
  const RELOAD = ' The error log is now off on this console page: reload the console before testing again.';
  const REFUSED = what => `The log is NOT working: ${what} was refused (the rules for the error log are not published, or do not match this version of the site).`;
  const cannot = why => 'The log could not be checked: ' + why + '.';
  if(typeof SITE_ERRORS === 'undefined' || !SITE_ERRORS || typeof SITE_ERRORS.test !== 'function') return cannot('the error logger is not on this page (reload the console)');
  try{ await ensureDb(); }catch(e){ return cannot('Firestore did not load (' + String((e && (e.code || e.message)) || e) + '), a connection problem'); }
  let timer = null;
  const r = await Promise.race([
    SITE_ERRORS.test(),
    new Promise(res => { timer = setTimeout(() => res({ state: 'timeout' }), TEACHER_ERRORS_TEST_WAIT_MS); }),
  ]);
  clearTimeout(timer);
  const code = r && r.code ? String(r.code) : '';
  switch(r && r.state){
    case 'sent': break;
    case 'failed':
      if(code === 'permission-denied') return REFUSED('the test entry') + RELOAD;
      return cannot('the write failed (' + (code || 'no reason given') + '), a connection problem') + RELOAD;
    case 'timeout': return cannot(`no answer from Firestore within ${TEACHER_ERRORS_TEST_WAIT_MS / 1000} seconds, a connection problem`) + ' The test entry may still be sent later; reload the console before testing again.';
    /* Off because an earlier entry on this page (a real console error) was
       refused: the rules refuse, the same answer as a refused test (the test
       entry itself was never sent, so the sentence names the earlier one). */
    case 'off':
      if(code === 'permission-denied') return REFUSED('an earlier entry from this console page (this test entry was not sent)') + RELOAD;
      return cannot('the logger had already turned itself off on this page, after a write failed (' + (code || 'no reason given') + ')') + ' Reload the console before testing again.';
    case 'cap': return cannot('this page has already sent the 5 entries one page load may send') + ' Reload the console before testing again.';
    case 'repeat': return cannot('a test entry was already sent from this page') + ' Reload the console before testing again.';
    case 'storm': return cannot('this page has seen too many different errors to log another') + ' Reload the console before testing again.';
    case 'dropped': return cannot("the test entry was not sent: it would not fit the error log's rules (is this computer's date right?)");
    case 'not-ready': return cannot('nobody is signed in, or Firestore never loaded');
    default: return cannot('the logger gave no answer (' + String(r && r.state) + ')');
  }
  if(!r.id) return cannot('the test entry was sent, but Firestore gave no id to read it back by');
  let snap;
  try{ snap = await db.collection('siteErrors').doc(r.id).get({ source: 'server' }); }
  catch(e){ return cannot('the test entry was saved, but reading it back failed (' + String((e && (e.code || e.message)) || e) + ')'); }
  const got = snap && snap.exists ? snap.data() : null;
  if(!got) return cannot('the test entry was saved, but it was not there when read back');
  const sent = r.doc || {};
  const same = Object.keys(sent).length === Object.keys(got).length && Object.keys(sent).every(k => got[k] === sent[k]);
  if(!same) return cannot('the test entry read back is not the one sent');
  return 'The log works: the test entry was saved and read back.';
}
