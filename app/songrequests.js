/* ══════════ Song requests ══════════
   A student requests a song: a link to the youtube video and two yes/no
   questions (are the lyrics appropriate, is the subject matter appropriate).
   A No still sends, with a short box where the student says why (a clean
   version exists, say). One request per student per week.

   WHERE: the Songs page (renderSongsHub in app/explore.js draws the slots
   and calls srLoad()). A line and the "Request a song" button (or, once this
   week's request is in, when the student can ask again), and the student's
   own requests with their state. The line
   and the button sit in the page's top bar (#sr-slot.sr-box--bar) and the
   requests at the top of the page (#sr-list-slot); without the bar slot,
   one box holds both.

   THE DOC: songRequests/<uid>_<week>, one per student per ISO week (the week
   practice minutes uses: PM.calc, Monday first, the student's local date).
   firestore.rules "SONG REQUESTS" pins the shape, makes the doc create-only for
   students (a second request the same week is refused) and lets the teacher
   change only `state`, `note` and `song`. The page sends the 11-character video id
   and the one link built from it (srParseYouTube); pasted text is never
   stored as a link, and nothing here fetches YouTube.

   STATES the student sees: asked → "Asked", adding → "Your teacher is adding
   it", declined → "Not this one", added → "On the site" (teacher-songrequests.js
   sets them). "added" carries `song`, the Songs-page key of the song the
   teacher linked (songsSongKey in app/explore.js: lowercase a-z0-9 and single
   spaces; SR_SONG_RE, the same shape firestore.rules pins). In the list the
   request's name then opens that song (srOpenSong).

   THE POP-UP (2026-12-13): once per page load, after sign-in, a real student
   (srCanSend(), not the teacher previewing, not paused) whose list holds an
   "added" request they have not been told about gets one small dialog: "A song
   you asked for is on the site", with Open it and Close (srAddedStart, started
   from app/start.js after showApp). It waits while any overlay is open or the
   activity gate, the Find panel or a focused text box is up (a two-second
   look, at most 5 minutes), steps aside for a live-game invite that arrives
   after it (srAddedYield), and marks each request it names as seen the moment
   it appears (taken back if it goes away unclosed: srAddedUnmark) (srSeen*, localStorage gc-srSeen:<uid>, via _uidKey: one list per
   student, only "<request id>|<song key>" of requests still "added", the rest
   dropped on the next read, so a song the teacher re-links is told again).

   ON A SHARED CHROMEBOOK: the list lives in memory only (srState), tagged with
   the uid it was read for and drawn only for that uid. The one thing kept on
   the device is the seen list above, under the student's own uid key (read and
   written only while that student is signed in). Sign-out reloads the page.

   NOT OPEN YET: until the rules block is published, the list read is refused
   (permission-denied) and the box says requests are not open yet, with no
   button. The dev bypass cannot send (nothing saves), as with the live game.
   A paused student never sees the Songs page (showPausedScreen), and the
   Songs button is hidden behind the activity gate (data-gate="hide"). */
const SR_LINK_MAX = 500;
const SR_WHY_MAX = 200;
const SR_TITLE_MAX = 80;
const SR_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];
const SR_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const SR_SONG_MAX = 80;
const SR_SONG_RE = /^[a-z0-9]+( [a-z0-9]+)*$/;   // a songsSongKey(); firestore.rules pins the same shape
function srSongKey(r){ const k = r && typeof r.song === 'string' ? r.song : ''; return k && k.length <= SR_SONG_MAX && SR_SONG_RE.test(k) ? k : ''; }

/* A pasted YouTube link → { id, url } (url = the one link this site stores),
   or null. Accepts youtube.com/watch?v=, youtu.be/, youtube.com/shorts/,
   /embed/ and /live/, on www., m. and music., with or without https://, with
   any extra parameters (si=, t=, list=, feature=). Refuses anything else: a
   scheme other than http(s), a user name or port, a host that only looks like
   YouTube, white space inside the link, a playlist or channel with no video. */
function srParseYouTube(raw){
  let s = String(raw == null ? '' : raw).trim();
  if(!s || s.length > SR_LINK_MAX || /\s/.test(s)) return null;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  let u;
  try{ u = new URL(s); }catch(e){ return null; }
  if(u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if(u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  let id = '';
  if(host === 'youtu.be'){
    const m = /^\/([^/]+)\/?$/.exec(u.pathname);
    id = m ? m[1] : '';
  } else if(SR_HOSTS.includes(host)){
    if(/^\/watch\/?$/.test(u.pathname)) id = u.searchParams.get('v') || '';
    else { const m = /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(u.pathname); id = m ? m[1] : ''; }
  } else return null;
  if(!SR_ID_RE.test(id)) return null;
  return { id, url: 'https://www.youtube.com/watch?v=' + id };
}

/* Well-formed text only (Firestore retries a string with half an emoji for
   ever, and the save queued behind it never lands), cut to n UTF-16 units
   without splitting a pair. */
function srClean(s, n){
  s = String(s == null ? '' : s).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, m => m.length === 2 ? m : '\uFFFD')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '\uFFFD').trim();
  if(s.length <= n) return s;
  s = s.slice(0, n);
  if(/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1);
  return s.trim();
}

/* The form's rules, as a pure function: { link, lyricsOk, topicOk, why,
   title } (each answer true, false or null for not answered) →
   { err: i18n key } or { ok: true, video, lyricsOk, topicOk, why, title }.
   A No on either question needs a why; with two Yes answers the why box is
   hidden and anything typed in it is dropped. */
function srCheckForm(f){
  f = f || {};
  if(!String(f.link == null ? '' : f.link).trim()) return { err: 'sr.errNoLink' };
  const video = srParseYouTube(f.link);
  if(!video) return { err: 'sr.errBadLink' };
  if(typeof f.lyricsOk !== 'boolean' || typeof f.topicOk !== 'boolean') return { err: 'sr.errAnswer' };
  const bothYes = f.lyricsOk && f.topicOk;
  const why = bothYes ? '' : srClean(f.why, SR_WHY_MAX);
  if(!bothYes && !why) return { err: 'sr.errWhy' };
  return { ok: true, video, lyricsOk: f.lyricsOk, topicOk: f.topicOk, why, title: srClean(f.title, SR_TITLE_MAX) };
}

/* This week's id ('2026-W47') and the day the next one starts, from the
   student's local date, through practice minutes' own calendar maths. */
function srWeekNow(){
  try{ return PM.calc.weekIdOf(PM.calc.ymd(new Date())); }catch(e){ return ''; }
}
function srNextWeekDay(week){
  try{
    const d = PM.calc.weekMonday(PM.calc.weekAdd(week, 1));
    return d.toLocaleDateString(getLang() === 'es' ? 'es' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }catch(e){ return ''; }
}

/* uid: whose list this is. status: idle · loading · ready · closed (the rules
   refuse the read: not published yet) · failed (a connection problem). */
let srState = { uid: '', status: 'idle', list: [] };
let srLoadGen = 0;
function srCanSend(){
  return !!(firebaseReady && currentUser && !isLookOnlyUser() && !(typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE));
}
function srMine(){
  return (currentUser && srState.uid === currentUser.uid) ? srState : { uid: '', status: 'idle', list: [] };
}
function srThisWeek(list){
  const w = srWeekNow();
  return w ? (list || []).find(r => r.week === w) || null : null;
}
function srStateLabel(state){
  return t(state === 'adding' ? 'sr.stateAdding' : state === 'declined' ? 'sr.stateDeclined' : state === 'added' ? 'sr.stateAdded' : 'sr.stateAsked');
}
/* The student's own requests, newest week first, at most SR_LIST_SHOWN (in
   #sr-list-slot at the top of the Songs page,
   while the line and the button sit in the top bar). Every value is escaped: the title and the
   note are typed text. The link is rebuilt from the video id. */
const SR_LIST_SHOWN = 5;
function srListHtml(list){
  if(!list.length) return '';
  const rows = list.slice(0, SR_LIST_SHOWN).map(r => {
    const id = SR_ID_RE.test(String(r.videoId || '')) ? r.videoId : '';
    const name = r.title ? escHtml(r.title) : escHtml(t('sr.untitled'));
    const song = r.state === 'added' ? srSongKey(r) : '';
    const link = song ? `<button type="button" class="sr-song-link" onclick="srOpenSong(${jsonAttrArg(song)})">${name}</button>`
      : id ? `<a href="${escAttr('https://www.youtube.com/watch?v=' + id)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name;
    const st = r.state === 'adding' || r.state === 'declined' || r.state === 'added' ? r.state : 'asked';
    const note = r.note ? `<div class="sr-note">${escHtml(t('sr.note', { note: r.note }))}</div>` : '';
    return `<li class="sr-item"><span class="sr-item-name">${link}</span><span class="sr-state sr-state-${st}">${escHtml(srStateLabel(st))}</span>${note}</li>`;
  }).join('');
  return `<div class="sr-mine-title">${escHtml(t('sr.mineTitle'))}</div><ul class="sr-list">${rows}</ul>`;
}
/* The box in two parts: the line (and the button) and the student's own list.
   srSlotHtml() is both together. */
function srSlotParts(){
  if(isDevBypassUser()) return { head: `<div class="sr-line">${escHtml(t('sr.intro'))}</div><p class="coach-tip">${escHtml(t('sr.devBypass'))}</p>`, list: '' };
  if(!srCanSend()) return { head: '', list: '' };
  const s = srMine();
  if(s.status === 'idle' || s.status === 'loading') return { head: `<div class="sr-line">${escHtml(t('sr.loading'))}</div>`, list: '' };
  if(s.status === 'closed') return { head: `<div class="sr-line">${escHtml(t('sr.closed'))}</div>`, list: '' };
  if(s.status === 'failed') return { head: `<div class="sr-line">${escHtml(t('sr.loadFailed'))}</div>`, list: '' };
  const mine = srThisWeek(s.list);
  const head = mine
    ? `<div class="sr-line">${escHtml(t('sr.weekUsed', { day: srNextWeekDay(mine.week) }))}</div>`
    : `<div class="sr-head"><div class="sr-line">${escHtml(t('sr.intro'))}</div><button type="button" class="panel-next-btn" id="sr-open-btn" onclick="srOpen()">${escHtml(t('sr.btn'))}</button></div>`;
  return { head, list: srListHtml(s.list) };
}
function srSlotHtml(){ const p = srSlotParts(); return p.head + p.list; }
/* #sr-list-slot present (the Songs page since Look 1, Part 3): the line and the
   button in #sr-slot (the top bar), the list in #sr-list-slot (the page). */
function srPaint(){
  const slot = document.getElementById('sr-slot');
  if(!slot) return;
  const listSlot = document.getElementById('sr-list-slot');
  const p = srSlotParts();
  /* The bar slot never takes the list, even in the moment a re-render has
     emptied the page and #sr-list-slot is gone. */
  const inBar = !!(slot.classList && slot.classList.contains('sr-box--bar'));
  const html = (listSlot || inBar) ? p.head : p.head + p.list;
  slot.innerHTML = html;
  slot.hidden = !html;
  if(listSlot){ listSlot.innerHTML = p.list; listSlot.hidden = !p.list; }
}
/* Reads the student's own requests (one equality on uid: no composite index)
   and repaints the slot. A newer load drops an older one's answer. */
async function srLoad(){
  if(!srCanSend()){ srPaint(); return; }
  const uid = currentUser.uid, gen = ++srLoadGen;
  if(srState.uid !== uid) srState = { uid, status: 'loading', list: [] };
  else if(srState.status !== 'ready') srState.status = 'loading';
  srPaint();
  let list, status = 'ready';
  try{
    await ensureDb();
    const snap = await db.collection('songRequests').where('uid', '==', uid).get();
    list = [];
    snap.forEach(d => list.push(Object.assign({ id: d.id }, d.data())));
    list.sort((a, b) => String(b.week || '').localeCompare(String(a.week || '')));
  }catch(e){
    status = (e && e.code === 'permission-denied') ? 'closed' : 'failed';
  }
  if(gen !== srLoadGen || !currentUser || currentUser.uid !== uid) return;
  srState = { uid, status, list: list || (srState.uid === uid ? srState.list : []) };
  srPaint();
  return status;
}

/* ── The form ── */
let srCloseTimer = null;
function srFormHtml(){
  const yn = (name, key) => `<fieldset class="sr-q"><legend>${escHtml(t(key))}</legend>`
    + `<label class="sr-yn"><input type="radio" name="${name}" value="yes" onchange="srFormSync()"> <span>${escHtml(t('sr.yes'))}</span></label>`
    + `<label class="sr-yn"><input type="radio" name="${name}" value="no" onchange="srFormSync()"> <span>${escHtml(t('sr.no'))}</span></label></fieldset>`;
  return `<div class="daily5-head"><h3 id="sr-title" style="font:inherit;margin:0">${escHtml(t('sr.btn'))}</h3><button type="button" class="tp-close" onclick="srClose()" aria-label="${escAttr(t('sr.closeAria'))}">&#x2715;</button></div>
    <label class="sr-label" for="sr-link">${escHtml(t('sr.linkLabel'))}</label>
    <input id="sr-link" class="sr-input" type="text" inputmode="url" autocomplete="off" spellcheck="false" maxlength="${SR_LINK_MAX}" placeholder="https://www.youtube.com/watch?v=…">
    <label class="sr-label" for="sr-song">${escHtml(t('sr.songLabel'))}</label>
    <input id="sr-song" class="sr-input" type="text" autocomplete="off" maxlength="${SR_TITLE_MAX}">
    ${yn('sr-lyrics', 'sr.qLyrics')}
    ${yn('sr-topic', 'sr.qTopic')}
    <div id="sr-why-box" hidden>
      <label class="sr-label" for="sr-why">${escHtml(t('sr.whyLabel'))}</label>
      <textarea id="sr-why" class="reflection-ta" rows="3" maxlength="${SR_WHY_MAX}" placeholder="${escAttr(t('sr.whyPlaceholder'))}"></textarea>
    </div>
    <div class="issue-status" id="sr-status" aria-live="polite"></div>
    <div class="issue-actions"><button type="button" class="panel-next-btn" id="sr-send-btn" onclick="srSend()">${escHtml(t('sr.send'))}</button></div>`;
}
function srOpen(){
  if(!srCanSend()) return;
  srClose();
  const ov = document.createElement('div');
  ov.className = 'daily5-overlay';
  ov.id = 'sr-overlay';
  ov.innerHTML = `<div class="daily5-modal sr-modal" role="dialog" aria-modal="true" aria-labelledby="sr-title">${srFormHtml()}</div>`;
  ov.addEventListener('click', e => { if(e.target === ov) srClose(); });
  document.body.appendChild(ov);
  document.addEventListener('keydown', srEscClose);
  openOverlay(ov, document.getElementById('sr-link'));
}
function srEscClose(e){ if(e.key === 'Escape') srClose(); }
function srClose(){
  clearTimeout(srCloseTimer); srCloseTimer = null;
  const ov = document.getElementById('sr-overlay');
  if(!ov) return;
  ov.remove();
  document.removeEventListener('keydown', srEscClose);
  closeOverlay();
}
function srAnswer(name){
  const el = document.querySelector(`#sr-overlay input[name="${name}"]:checked`);
  return el ? el.value === 'yes' : null;
}
/* The why box shows only when either answer is No. */
function srFormSync(){
  const box = document.getElementById('sr-why-box');
  if(!box) return;
  const show = srAnswer('sr-lyrics') === false || srAnswer('sr-topic') === false;
  box.hidden = !show;
}
function srSay(key, kind, params){
  const st = document.getElementById('sr-status');
  if(st){ st.textContent = key ? t(key, params) : ''; st.className = 'issue-status' + (kind ? ' ' + kind : ''); }
}
async function srSend(){
  const linkEl = document.getElementById('sr-link');
  const btn = document.getElementById('sr-send-btn');
  if(!linkEl || !btn || btn.disabled || !srCanSend()) return;
  const f = srCheckForm({
    link: linkEl.value, lyricsOk: srAnswer('sr-lyrics'), topicOk: srAnswer('sr-topic'),
    why: (document.getElementById('sr-why') || {}).value, title: (document.getElementById('sr-song') || {}).value,
  });
  if(f.err){ srSay(f.err, 'err'); return; }
  const week = srWeekNow();
  if(!week){ srSay('sr.errFailed', 'err'); return; }
  const uid = currentUser.uid;
  const period = periodOverride || studentPeriod || '';
  const doc = {
    uid, name: srClean(currentUser.displayName, 200), email: srClean(currentUser.email, 200),
    period: ['4', '7', 'CAS'].includes(period) ? period : '',
    week, videoId: f.video.id, url: f.video.url, lyricsOk: f.lyricsOk, topicOk: f.topicOk,
    why: f.why, title: f.title, createdAt: firebase.firestore.FieldValue.serverTimestamp(), state: 'asked',
  };
  btn.disabled = true; btn.textContent = t('sr.sending');
  srSay('', '');
  /* As the problem report: no retry timer (a write cannot be cancelled, so a
     second press could only be refused as a second request this week); the
     button stays off and after 10 s the line says it is still on its way.
     `cancelled`: the form was closed or replaced. */
  const cancelled = () => !document.contains(linkEl);
  const slowT = setTimeout(() => { if(!cancelled()) srSay('sr.stillSending', ''); }, 10000);
  let err = null;
  try{
    await ensureDb();
    await db.collection('songRequests').doc(uid + '_' + week).set(doc);
  }catch(e){ err = e || new Error('failed'); }
  clearTimeout(slowT);
  if(err){
    /* Refused by the rules: this week's request is already in, the rules are
       not published yet, or this device's date is off by more than a day.
       The student's own list tells the three apart. */
    let key = 'sr.errFailed';
    if(err.code === 'permission-denied'){
      const status = await srLoad();
      key = status === 'closed' ? 'sr.closed' : srThisWeek(srMine().list) ? 'sr.errAlready' : status === 'ready' ? 'sr.errDate' : 'sr.errFailed';
    }
    if(cancelled() || !currentUser || currentUser.uid !== uid) return;
    srSay(key, 'err');
    if(key === 'sr.errFailed' || key === 'sr.errDate'){ btn.disabled = false; btn.textContent = t('sr.send'); }
    else btn.remove();
    return;
  }
  if(currentUser && currentUser.uid === uid){
    const s = srMine();
    srState = { uid, status: 'ready', list:[Object.assign({}, doc, { id: uid + '_' + week, createdAt: null })].concat(s.list.filter(r => r.week !== week)) };
    srPaint();
  }
  if(cancelled()) return;
  srSay('sr.sent', 'ok');
  btn.remove();
  ['sr-link', 'sr-song', 'sr-why'].forEach(id => { const el = document.getElementById(id); if(el) el.disabled = true; });
  document.querySelectorAll('#sr-overlay input[type="radio"]').forEach(el => { el.disabled = true; });
  clearTimeout(srCloseTimer);
  srCloseTimer = setTimeout(srClose, 2500);
}

/* ── Opening the song a request is now on the site as ──
   The same click the Songs page row makes (songsLibraryHtml): a main card opens through
   songsLibraryOpen, which counts the open (a Core song's card too, since 2026-12-19). A key the page does
   not know: the Songs page. That includes a song with no card: since 2026-12-14 it is not on the page (VIDEO-ONLY
   SONGS, app/explore.js), and the console's picker no longer offers one (teacherSrLoadSongs).
   The module songs are read in first (ensureAllModuleData + songsTakeModuleSongs), as the Songs page does. */
async function srOpenSong(key){
  srAddedClose();
  key = String(key == null ? '' : key);
  let row = null;
  try{
    if(typeof ensureAllModuleData === 'function') await ensureAllModuleData();
    songsTakeModuleSongs();
    row = srRowFor(songsAllSongs(), key);
  }catch(e){ row = null; }
  if(!currentUser) return;
  if(row && row.main){
    songsLibraryOpen(row.main.id);
    return;
  }
  if(row) songsFindSet(row.title);
  goExploreHash('songs');
  const inp = document.getElementById('sh-find-input');
  if(inp && row) inp.value = songsFind;   // the page was already open: its box is outside the redrawn list
}

/* The Songs-page row for a key. The console writes the key from the English title; a page in Spanish keys its
   module songs by the Spanish one ("12-bar blues in E"), so the English name of a row's module song matches too. */
function srRowFor(rows, key){
  const en = r => r && r.sg ? songsSongKey(String(r.sg.name || '').split(' \u2014 ')[0].replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, '')) : '';
  return (rows || []).find(r => r.key === key) || (rows || []).find(r => en(r) === key) || null;
}

/* ── The pop-up: "A song you asked for is on the site" ── */
const SR_SEEN_KEY = 'gc-srSeen';
const SR_SEEN_MAX = 50;
/* The ids this device has told THIS student about: "<request id>|<song key>". A signed-out page has no uid key. */
function srSeenRead(){
  if(!currentUser) return [];
  try{
    const v = JSON.parse(localStorage.getItem(_uidKey(SR_SEEN_KEY)));
    return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, SR_SEEN_MAX) : [];
  }catch(e){ return []; }
}
function srSeenWrite(list){
  if(!currentUser) return;
  try{
    if(list.length) localStorage.setItem(_uidKey(SR_SEEN_KEY), JSON.stringify(list.slice(0, SR_SEEN_MAX)));
    else localStorage.removeItem(_uidKey(SR_SEEN_KEY));
  }catch(e){ /* storage blocked: told again next load */ }
}
/* The "added" requests of a list that have a valid song key: [{ id, song, title }] (title: what the student typed). */
function srAddedOf(list){
  const out = [];
  (list || []).forEach(r => {
    const song = r && r.state === 'added' ? srSongKey(r) : '';
    if(song && r.id) out.push({ id: String(r.id), song, title: String(r.title || '') });
  });
  return out;
}
/* What a pop-up shows for these (added and not yet seen) requests: one entry per song, with the Songs-page title
   when the song is found, else the title the student typed, else the list's untitled line. */
function srAddedEntries(items){
  let rows = [];
  try{ songsTakeModuleSongs(); rows = songsAllSongs(); }catch(e){ rows = []; }
  const seen = new Set(), out = [];
  items.forEach(it => {
    if(seen.has(it.song)) return;
    seen.add(it.song);
    const row = srRowFor(rows, it.song);
    out.push({ song: it.song, title: (row && row.title) || it.title || t('sr.untitled') });
  });
  return out;
}
function srAddedHtml(entries){
  const open = e => `<button type="button" class="panel-next-btn" onclick="srOpenSong(${jsonAttrArg(e.song)})" aria-label="${escAttr(t('sr.addedOpen') + ': ' + e.title)}">${escHtml(t('sr.addedOpen'))}</button>`;
  const close = `<button type="button" class="sr-added-close" onclick="srAddedClose()">${escHtml(t('sr.addedClose'))}</button>`;
  const body = entries.length === 1
    ? `<p class="sr-added-body">${escHtml(t('sr.addedBody', { title: entries[0].title }))}</p><div class="issue-actions sr-added-actions">${open(entries[0])}${close}</div>`
    : `<ul class="sr-added-list">${entries.map(e => `<li><span class="sr-added-body">${escHtml(t('sr.addedBody', { title: e.title }))}</span>${open(e)}</li>`).join('')}</ul><div class="issue-actions sr-added-actions">${close}</div>`;
  return `<div class="daily5-head"><h3 id="sr-added-title" style="font:inherit;margin:0">${escHtml(t('sr.addedTitle'))}</h3></div>${body}`;
}
function srAddedEsc(e){ if(e.key === 'Escape') srAddedClose(); }
function srAddedClose(){
  const ov = document.getElementById('sr-added-overlay');
  srAddedShownKeys = null;   // the student closed it (or opened a song): told
  if(!ov) return;
  ov.remove();
  document.removeEventListener('keydown', srAddedEsc);
  closeOverlay();
}
/* The keys the open pop-up marked seen, and its student: null when none is open. Taken off the seen list again when
   the pop-up goes away without the student closing it: a live-game invite arriving on top of it (srAddedYield, from
   lqSyncInvite in live-quiz.js), or the page unloading (a deploy reload, the tab closed). The next look, or the next
   load, tells them again. */
let srAddedShownKeys = null;
function srAddedUnmark(){
  const k = srAddedShownKeys;
  srAddedShownKeys = null;
  if(!k || !currentUser || currentUser.uid !== k.uid) return;
  srSeenWrite(srSeenRead().filter(x => !k.keys.includes(x)));
}
/* A dialog the student did not open (the live-game invite) is coming up: the pop-up steps aside and waits for it. */
function srAddedYield(){
  if(!document.getElementById('sr-added-overlay')) return;
  const uid = srAddedShownKeys && srAddedShownKeys.uid;
  srAddedUnmark();
  srAddedClose();
  if(uid && currentUser && currentUser.uid === uid){ clearTimeout(srAddedTimer); srAddedTimer = setTimeout(() => srAddedTry(uid, 0), 2000); }
}
/* pagehide may only put the page in the back/forward cache: the keys are kept, and a page shown again with the
   pop-up still open writes them back (so a pop-up closed after Back, then Forward, stays told). */
let srAddedHiddenKeys = null;
window.addEventListener('pagehide', () => {
  if(!document.getElementById('sr-added-overlay')) return;
  srAddedHiddenKeys = srAddedShownKeys;
  srAddedUnmark();
  srAddedShownKeys = srAddedHiddenKeys;
});
window.addEventListener('pageshow', e => {
  const k = srAddedHiddenKeys;
  srAddedHiddenKeys = null;
  if(!e || !e.persisted || !k || !document.getElementById('sr-added-overlay') || !currentUser || currentUser.uid !== k.uid) return;
  const seen = srSeenRead();
  srSeenWrite(seen.concat(k.keys.filter(x => !seen.includes(x))));
});
function srAddedShow(entries){
  const ov = document.createElement('div');
  ov.className = 'daily5-overlay';
  ov.id = 'sr-added-overlay';
  ov.innerHTML = `<div class="daily5-modal sr-modal" role="dialog" aria-modal="true" aria-labelledby="sr-added-title">${srAddedHtml(entries)}</div>`;
  ov.addEventListener('click', e => { if(e.target === ov) srAddedClose(); });
  document.body.appendChild(ov);
  document.addEventListener('keydown', srAddedEsc);
  /* Focus on Close, not Open it: the pop-up can come up while the student is typing elsewhere, and a Space or
     Enter meant for that must not open a song (song help does the same). */
  openOverlay(ov, ov.querySelector('.sr-added-close'));
}
/* Something already on top of the page, or the page not up yet: another dialog (a .daily5-overlay, #app made inert
   by openOverlay, or any shown [aria-modal="true"]: Live In-Class Games and its "Join the game" invite, as
   songHelpOtherOverlay tests), a running game or a layer over the column (no dialogs, but a mic round would go on
   behind the pop-up), the Find panel, the student typing in a box, the video overlay, the
   activity gate (it would send the student back from Songs), or no app on screen. */
function srAddedBlocked(){
  const app = document.getElementById('app');
  if(!app || app.style.display === 'none' || app.inert) return true;
  if(document.querySelector('.daily5-overlay, .games-playing:not([hidden]), #fv-root')) return true;
  if(Array.from(document.querySelectorAll('[aria-modal="true"]')).some(el => !el.closest('[hidden]') && el.getClientRects().length > 0)) return true;
  const find = document.getElementById('search-panel');
  if(find && !find.hidden) return true;
  const act = document.activeElement;
  if(act && (/^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName || '') || act.isContentEditable)) return true;
  const vid = document.getElementById('video-overlay');
  if(vid && !vid.hidden) return true;
  return document.body.classList.contains('ca-gated');
}
let srAddedStarted = false;
let srAddedTimer = null;
/* One look per two seconds while something is in the way, at most SR_ADDED_TRIES times (5 minutes): then this load
   does without. Each look reads the list as it is now (the Songs page may have read it again meanwhile). */
const SR_ADDED_TRIES = 150;
function srAddedTry(uid, tries){
  srAddedTimer = null;
  if(!srCanSend() || isGatePreviewer() || currentUser.uid !== uid) return;
  const s = srMine();
  if(s.status === 'idle' || s.status === 'loading'){   // the Songs page's own read is in flight: look again
    if(tries < SR_ADDED_TRIES) srAddedTimer = setTimeout(() => srAddedTry(uid, tries + 1), 2000);
    return;
  }
  if(s.status !== 'ready') return;
  const added = srAddedOf(s.list);
  const seenNow = srSeenRead();
  const keyOf = it => it.id + '|' + it.song;
  const pending = added.filter(it => !seenNow.includes(keyOf(it)));
  const kept = seenNow.filter(k => added.some(it => keyOf(it) === k));
  if(!pending.length){ if(kept.length !== seenNow.length) srSeenWrite(kept); return; }
  if(srAddedBlocked()){
    if(tries < SR_ADDED_TRIES) srAddedTimer = setTimeout(() => srAddedTry(uid, tries + 1), 2000);
    return;
  }
  srSeenWrite(kept.concat(pending.map(keyOf)));   // told now, whichever button (or Escape) closes it
  srAddedShow(srAddedEntries(pending));
  srAddedShownKeys = { uid, keys: pending.map(keyOf) };
}
/* Called once per sign-in from app/start.js, after showApp. Reads the student's requests (srLoad: the one query the
   Songs page makes), and only when one is "added" and new loads the module songs for the titles. */
async function srAddedStart(){
  if(srAddedStarted) return;
  srAddedStarted = true;
  if(!srCanSend() || isGatePreviewer()) return;
  const uid = currentUser.uid;
  await srLoad();
  if(!currentUser || currentUser.uid !== uid) return;
  if(srMine().status !== 'ready'){ if(srMine().status === 'loading') srAddedTry(uid, 0); return; }
  const seen = srSeenRead();
  if(srAddedOf(srMine().list).some(it => !seen.includes(it.id + '|' + it.song))){
    try{ if(typeof ensureAllModuleData === 'function') await ensureAllModuleData(); }catch(e){ /* titles fall back to what the student typed */ }
  }
  if(!currentUser || currentUser.uid !== uid) return;
  srAddedTry(uid, 0);
}
