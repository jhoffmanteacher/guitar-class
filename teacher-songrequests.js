/* ── Song requests view (2026-11-13) ────────────────────────────────────
   Students ask for a song from the Songs page (app/songrequests.js): a
   YouTube video, two yes/no answers (are the lyrics OK for class, is what the
   song is about OK for class), a reason when either answer is No, and an
   optional title. One doc per student per week: songRequests/<uid>_<week>.

   This view reads the newest TEACHER_SR_READ_MAX requests (createdAt, newest
   first) and groups them by video id: one block per video, newest first,
   with "N students asked", the link, and one row per request (when, student,
   period, the two answers, the reason, the title they typed, its state,
   Delete). The block's buttons set the state of every request in it:
   "Adding it", "Not this one", "Back to Waiting", "On the site…" (a picker
   of every song on the Songs page and Save: the state becomes "On the site"
   and the request carries `song`, that song's Songs-page key, so the student
   is told and the name opens the song) and "Note" (a short line the student
   sees under the state). "Make the song" opens the Song builder's New
   song page with the block's title filled in (teacher-quicksong.js; it
   writes nothing here). Filter: Waiting (blocks with a request still
   "asked") or All. "Copy for Terminal" copies one yt-dlp line per
   waiting video for Terminal (the section "Download commands" below).

   WRITES. Field-level updates only (state, note, song), in one batch per
   click; the rules let the teacher change nothing else. Every state but
   "On the site" deletes `song` (FieldValue.delete()) from a request that has
   one; "On the site" needs a song (the rules refuse it without). Delete removes one request,
   after a confirm; a deleted request of this week gives the student their
   turn back. While a write is out, the block's buttons are off. A read that
   started before a write finished is thrown away and read again, and an
   older read never replaces a newer one (teacherSrReadGen), so the screen
   never goes back to a state from before the click.

   THE BADGE on the sidebar item counts requests still "asked" (at most 99+;
   "On the site" is answered, not waiting: not counted, hidden by Waiting),
   at the Reports badge's moments: teacherRefreshReportsBadge() calls
   teacherRefreshSongRequestsBadge() (teacher-core.js), and this view repaints
   it from what it read.

   Every value here was typed by a student (name, email, period, title, the
   reason) or comes from their doc: escaped where it is drawn (escHtml /
   escAttr); the link is rebuilt from a video id that matches the 11-character
   shape, never taken from the doc's url field; no value goes into an inline
   handler (data-* and one delegated listener).

   Needs the songRequests block of firestore.rules pasted into the Firebase
   console. Until then every read is refused, and the view says so. */
const TEACHER_SR_READ_MAX = 500;
const TEACHER_SR_BADGE_MAX = 100;     // shown as "99+" at this many
const TEACHER_SR_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const TEACHER_SR_SONG_RE = /^[a-z0-9]+( [a-z0-9]+)*$/;   // a songsSongKey(); firestore.rules pins the same shape
const TEACHER_SR_STATES = {asked:'Waiting', adding:'Adding it', declined:'Not this one', added:'On the site'};
/* The states a block's plain buttons set (no song needed); "On the site" goes through the picker. */
const TEACHER_SR_PLAIN = ['adding', 'declined', 'asked'];
const TEACHER_SR_DEL = '\u0000delete';   // in a write's fields: this field is deleted (FieldValue.delete())
/* A state the rules allow ('asked' for anything else: a doc of the wrong shape counts as waiting). */
function teacherSrState(s){ return Object.prototype.hasOwnProperty.call(TEACHER_SR_STATES, s) ? s : 'asked'; }
let teacherSrDocs = null;             // the last read: [{id, ...fields}]; null = not read yet
let teacherSrFilter = 'waiting';      // 'waiting' | 'all'
let teacherSrNote = '';               // one line above the list after an action
let teacherSrReadGen = 0;             // a newer read drops an older one
let teacherSrWriteGen = 0;            // bumped when a write settles: a read that overlapped it is read again
let teacherSrWritesOpen = 0;
let teacherSrBusy = new Set();        // video ids (and doc ids) with a write out
let teacherSrBadgeReq = 0;
let teacherSrBound = false;
let teacherSrPickKey = '';            // the block whose "On the site" picker is open ('' = none)
let teacherSrPickVal = '';            // what the picker's box was last set to (a repaint keeps it)
let teacherSrPickPartial = false;     // the last song list read missed a module (some songs may be missing)
let teacherSrPickSongs = null;        // the picker's songs: [{key, label}] A-Z; null = still loading

/* Requests → blocks by video id. Each block: the video id ('' when the doc's
   id has the wrong shape: such docs each get their own block), its requests
   newest first, the title shown (the most common one typed), how many are
   waiting, and the newest time. Blocks: newest first. Never throws on a doc
   of the wrong shape. */
function teacherSrGroups(docs){
  const by = new Map();
  (docs || []).forEach((raw, i) => {
    const d = raw && typeof raw === 'object' ? raw : {};
    const vid = TEACHER_SR_ID_RE.test(String(d.videoId || '')) ? String(d.videoId) : '';
    const key = vid || ('bad:' + i);
    let g = by.get(key);
    if(!g){ g = {key, videoId:vid, rows:[], waiting:0, newest:0}; by.set(key, g); }
    g.rows.push(d);
    if(teacherSrState(d.state) === 'asked') g.waiting++;
    const ms = teacherSrMs(d.createdAt);
    if(ms > g.newest) g.newest = ms;
  });
  const out = [...by.values()];
  out.forEach(g => {
    g.rows.sort((a, b) => teacherSrMs(b.createdAt) - teacherSrMs(a.createdAt));
    const n = new Map();
    g.rows.forEach(r => { const tt = String(r.title || '').trim(); if(tt) n.set(tt, (n.get(tt) || 0) + 1); });
    g.title = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
    g.title = g.title ? g.title[0] : '';
  });
  return out.sort((a, b) => b.newest - a.newest);
}
function teacherSrMs(ts){
  try{ return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : (ts && typeof ts.seconds === 'number' ? ts.seconds * 1000 : 0); }catch(e){ return 0; }
}
function teacherSrWhen(ts){
  const ms = teacherSrMs(ts);
  return ms ? new Date(ms).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}) : '—';
}
/* A Yes, or a No that stands out. */
function teacherSrAnswerHtml(v){
  return v === true ? '<span class="tsr-yes">Yes</span>' : v === false ? '<span class="tsr-no">No</span>' : '<span class="tsr-yes">—</span>';
}
/* Who asked: the roster's name for the doc's uid (the console's loaded
   students, archived ones too), else the doc's email. NEVER the doc's own
   `name` field. The roster name is progress/{uid}.name, which a
   student can write too, so it is a label, not proof: the doc's
   EMAIL is the one value firestore.rules ties to the sign-in token, and it is
   always shown beside the name (teacherSrWhoHtml, teacherSrDeleteText). */
function teacherSrWho(d, fallback){
  const uid = String((d && d.uid) || '');
  let roster = [];
  try{ roster = (typeof allStudentsRaw !== 'undefined' && Array.isArray(allStudentsRaw) && allStudentsRaw.length) ? allStudentsRaw : ((typeof allStudents !== 'undefined' && Array.isArray(allStudents)) ? allStudents : []); }catch(e){ roster = []; }
  const stu = uid ? roster.find(x => x && x.uid === uid) : null;
  return String((stu && (stu.name || stu.email)) || (d && d.email) || fallback);
}
/* The row's Student cell: the name, and the token-tied email on a second
   line whenever it is not the text already shown. */
function teacherSrWhoHtml(d){
  const who = teacherSrWho(d, '—'), email = String((d && d.email) || '');
  return escHtml(who) + (email && email !== who ? `<div class="tsr-email">${escHtml(email)}</div>` : '');
}
/* Delete's confirm (plain text): the name and the email both. */
function teacherSrDeleteText(d, thisWeek){
  const who = teacherSrWho(d, 'this student'), email = String((d && d.email) || '');
  const whoFull = email && email !== who ? `${who} (${email})` : who;
  const what = String((d && d.title) || '').trim() || 'YouTube video ' + String((d && d.videoId) || '');
  return `Delete ${whoFull}'s request (${what})? This cannot be undone.${thisWeek ? ` It is from this week, so ${who} can ask for a song again this week.` : ''}`;
}
/* A reason that is only white space or invisible characters (zero-width
   spaces and joiners, word joiner, Hangul fillers, BOM…) is no reason. */
const TEACHER_SR_INVISIBLE = /[\s\u00AD\u115F\u1160\u180E\u200B-\u200F\u2060-\u2064\u2800\u3164\uFEFF\uFFA0]/g;
function teacherSrReason(d){
  const raw = String((d && d.why) == null ? '' : d.why);
  return raw.replace(TEACHER_SR_INVISIBLE, '') ? raw.trim() : '';
}
function teacherSrStateLabel(s){ return TEACHER_SR_STATES[teacherSrState(s)]; }
/* One request's row. */
function teacherSrRowHtml(d){
  const why = teacherSrReason(d);
  const anyNo = d.lyricsOk === false || d.topicOk === false;
  const busy = teacherSrBusy.has(String(d.id || ''));
  return `<tr${anyNo ? ' class="tsr-row-no"' : ''}>`
    + `<td style="white-space:nowrap">${escHtml(teacherSrWhen(d.createdAt))}</td>`
    + `<td class="nc" title="${escAttr(String(d.email || ''))}">${teacherSrWhoHtml(d)}</td>`
    + `<td>${escHtml(String(d.period || '—'))}</td>`
    + `<td>${teacherSrAnswerHtml(d.lyricsOk)}</td>`
    + `<td>${teacherSrAnswerHtml(d.topicOk)}</td>`
    + `<td class="tsr-why">${why ? escHtml(why) : (anyNo ? '<i>no reason given</i>' : '')}</td>`
    + `<td class="tsr-why">${escHtml(String(d.title || ''))}</td>`
    + `<td style="white-space:nowrap">${escHtml(teacherSrStateLabel(d.state))}${d.note ? `<div class="tg-note">Note: ${escHtml(String(d.note))}</div>` : ''}</td>`
    + `<td><button type="button" class="tg-seg-btn" data-tsr-act="delete" data-tsr-id="${escAttr(String(d.id || ''))}"${busy ? ' disabled' : ''}>Delete</button></td></tr>`;
}
function teacherSrGroupHtml(g){
  const n = g.rows.length;
  const link = g.videoId ? 'https://www.youtube.com/watch?v=' + g.videoId : '';
  const name = g.title || (g.videoId ? 'YouTube video ' + g.videoId : 'A request with no valid video');
  const states = new Set(g.rows.map(r => teacherSrStateLabel(r.state)));
  let stateLine = states.size === 1 ? [...states][0] : 'Mixed: ' + [...states].join(', ');
  const linked = [...new Set(g.rows.filter(r => teacherSrState(r.state) === 'added' && r.song).map(r => teacherSrSongTitle(r.song)))];
  if(linked.length) stateLine += ': ' + linked.join(', ');
  const busy = teacherSrBusy.has(g.key);
  const btn = (act, label) => `<button type="button" class="tg-seg-btn" data-tsr-act="${act}" data-tsr-key="${escAttr(g.key)}"${busy ? ' disabled' : ''}>${label}</button>`;
  return `<div class="tsr-group${g.waiting ? ' tsr-waiting' : ''}">`
    + `<div class="tsr-head"><div class="tsr-title">${link ? `<a href="${escAttr(link)}" target="_blank" rel="noopener noreferrer">${escHtml(name)}</a>` : escHtml(name)}`
    + ` <span class="tsr-count">${n === 1 ? '1 student asked' : `${n} students asked`}</span></div>`
    + `<div class="tsr-state">${escHtml(stateLine)}</div>`
    + `<div class="tsr-actions">${btn('adding', 'Adding it')}${btn('pick', 'On the site…')}${btn('declined', 'Not this one')}${btn('asked', 'Back to Waiting')}${btn('note', n === 1 ? 'Note to the student' : 'Note to the students')}${btn('quick', 'Make the song')}</div></div>${teacherSrPickHtml(g)}`
    + `<div class="t-grid-wrap"><table><thead><tr><th>When</th><th class="nc">Student</th><th>Period</th><th>Lyrics OK?</th><th>Subject OK?</th><th>Why they still want it</th><th>Title they typed</th><th>State</th><th></th></tr></thead>`
    + `<tbody>${g.rows.map(teacherSrRowHtml).join('')}</tbody></table></div></div>`;
}
/* ── "On the site…": the song picker (2026-12-13) ──
   A block's picker lists every song a student finds on the Songs page, A-Z by title, "Title – Artist". The console
   has not loaded a student's own copies of the class settings (activityTitles, hiddenActivityIds, songLibraryIds in
   app/*.js), so songsAllSongs() alone would miss a renamed card, show a hidden or archived one and mis-place a song
   moved to Class activities. The list is therefore the Songs view's own (teacherSongsRows in teacher-songs.js, read
   with this console's class settings) without the songs the Songs view marks Hidden, Archived or Deleted; when the
   settings could not be read it falls back to songsAllSongs(). Both give the same `key`, songsSongKey(title): what
   the student's page looks the song up by. A song with no Play Along card is not listed (2026-12-14): it is not on
   the student's Songs page any more (VIDEO-ONLY SONGS, app/explore.js). The key is written to the request as `song`. */
async function teacherSrLoadSongs(){
  let rows = [], allIn = true;
  try{
    /* ensureAllModuleData() never throws: a module that fails to load makes it answer false, and the list is short. */
    if(typeof ensureAllModuleData === 'function') allIn = (await ensureAllModuleData()) !== false;
    let cfg = (typeof teacherClassConfigLoaded !== 'undefined' && teacherClassConfigLoaded && teacherClassConfigReadOk) ? teacherClassConfig : null;
    if(!cfg && typeof loadTeacherClassConfig === 'function'){ cfg = await loadTeacherClassConfig(); if(!teacherClassConfigReadOk) cfg = null; }
    if(cfg && typeof teacherSongsRows === 'function'){
      const hidden = cfg.hiddenActivities || {};
      const songs = (window.CLASS_ACTIVITIES || []).filter(a => caIsLibraryCard(a, cfg.songLibrary || {}));
      /* Not a card that is only a link on a Core song's row (coreTile: the Watchtower Strum Pattern): the Songs page has no row for it. */
      rows = teacherSongsRows(cfg, songs).filter(r => r.a && !r.a.coreTile && !((r.lib || r.also) && (hidden[r.a.id] === true || teacherActivityRetired(r.a.id, cfg))));
    } else if(typeof songsAllSongs === 'function'){
      songsTakeModuleSongs();
      rows = songsAllSongs();
    }
  }catch(e){ rows = []; }
  const seen = new Set(), out = [];
  rows.forEach(r => {
    const key = String(r && r.key || '');
    if(!key || !TEACHER_SR_SONG_RE.test(key) || key.length > 80 || seen.has(key)) return;
    seen.add(key);
    const title = String(r.title || '').trim() || key;
    out.push({key, title, label: r.artist ? `${title} – ${r.artist}` : title});
  });
  out.sort((a, b) => a.title.localeCompare(b.title, undefined, {sensitivity:'base'}) || a.label.localeCompare(b.label));
  /* An empty list is kept only when the picker waits for it (the "could not be loaded" line, with Cancel); otherwise
     the next open tries again. */
  if(out.length || teacherSrPickKey){ teacherSrPickSongs = out; teacherSrPickPartial = !allIn; }
  return out;
}
/* A song's title for the state line: its Songs-page title once the list is in, else the key itself. */
function teacherSrSongTitle(key){
  const s = (teacherSrPickSongs || []).find(x => x.key === key);
  return s ? s.title : String(key);
}
/* The block's own title ("the song they asked for"), as a Songs-page key, picks the song when the list has it. */
function teacherSrPickHtml(g){
  if(teacherSrPickKey !== g.key) return '';
  const busy = teacherSrBusy.has(g.key);
  if(!teacherSrPickSongs) return `<div class="tsr-pick">Loading the song list…</div>`;
  if(!teacherSrPickSongs.length) return `<div class="tsr-pick">The song list could not be loaded, so no song can be picked. Reload the console and try again. <button type="button" class="tg-seg-btn" data-tsr-act="pickcancel">Cancel</button></div>`;
  const want = typeof songsSongKey === 'function' ? songsSongKey(g.title) : '';
  const cur = (g.rows.find(r => teacherSrState(r.state) === 'added' && r.song) || {}).song || '';
  const has = k => !!k && teacherSrPickSongs.some(x => x.key === k);
  const pre = has(teacherSrPickVal) ? teacherSrPickVal : has(cur) ? cur : has(want) ? want : '';
  const dis = busy ? ' disabled' : '';
  return `<div class="tsr-pick"><label>Which song is it? <select data-tsr-pick-sel${dis}>`
    + `<option value=""${pre ? '' : ' selected'}>Choose a song…</option>`
    + teacherSrPickSongs.map(x => `<option value="${escAttr(x.key)}"${x.key === pre ? ' selected' : ''}>${escHtml(x.label)}</option>`).join('')
    + `</select></label><button type="button" class="tg-seg-btn" data-tsr-act="savesong" data-tsr-key="${escAttr(g.key)}"${dis}>Save</button>`
    + `<button type="button" class="tg-seg-btn" data-tsr-act="pickcancel"${dis}>Cancel</button>`
    + (teacherSrPickPartial ? `<span class="tsr-pick-hint">Some songs could not be loaded, so the list may be short. Cancel and open the picker again to try again.</span>` : '')
    + `<span class="tsr-pick-hint">Save sets every request in this block to "On the site" and the students are told next time they open the site. Hidden and archived songs are not listed.</span></div>`;
}
/* ── Download commands (2026-11-15) ──
   "Copy for Terminal" puts one yt-dlp line per distinct video still
   waiting (a block with a request in state 'asked', the Waiting filter's
   rule) on the clipboard, after one line that makes and enters a folder; the
   teacher pastes them into Terminal to get the mp3s for building Play Along
   songs. "Save as a file" gives the same text as a file. These lines are run by
   a shell, so the ONLY value in them is a video id that matches
   TEACHER_SR_ID_RE, checked again where the line is built: nothing a student
   typed (title, reason, name), not even in a comment. A waiting request with
   no valid video id is left out and counted. Nothing is written anywhere. */
const TEACHER_SR_DL_HEAD = 'mkdir -p ~/Downloads/song-requests && cd ~/Downloads/song-requests';
const TEACHER_SR_DL_FILE = 'song-requests-download.txt';
let teacherSrCmdBox = '';             // the commands, shown in a read-only box when the clipboard refused
/* One video's line; '' for anything that is not an 11-character id. */
function teacherSrDlLine(id){
  const v = String(id == null ? '' : id);
  if(!TEACHER_SR_ID_RE.test(v)) return '';
  return `yt-dlp -x --audio-format mp3 --audio-quality 192K -o "%(title)s [%(id)s].%(ext)s" "https://www.youtube.com/watch?v=${v}"`;
}
/* {lines, songs, noVideo}: lines = the folder line + one per song ([] when
   there is no song); noVideo = waiting requests left out for a bad video id. */
function teacherSrDownloadPlan(docs){
  const songs = [];
  let noVideo = 0;
  teacherSrGroups(docs).forEach(g => {
    if(!g.waiting) return;
    const line = teacherSrDlLine(g.videoId);
    if(line) songs.push(line); else noVideo += g.waiting;
  });
  return {lines: songs.length ? [TEACHER_SR_DL_HEAD].concat(songs) : [], songs: songs.length, noVideo};
}
function teacherSrPlural(n, one, many){ return n === 1 ? '1 ' + one : n + ' ' + many; }
function teacherSrDownloadHtml(docs){
  const p = teacherSrDownloadPlan(docs);
  /* The block buttons' pill border (styles.css .tsr-actions), inline: styles.css is the students' too. */
  const pill = ' style="border:1px solid var(--border2);border-radius:16px;margin-right:6px"';
  const btn = p.songs
    ? `<button type="button" class="tg-seg-btn" data-tsr-act="copycmds"${pill}>Copy for Terminal: download ${teacherSrPlural(p.songs, 'mp3', 'mp3s')}</button>`
      + `<button type="button" class="tg-seg-btn" data-tsr-act="savecmds"${pill}>Save as a file</button>`
    : `<button type="button" class="tg-seg-btn" data-tsr-act="copycmds"${pill} disabled>No waiting songs to download</button>`;
  const bad = p.noVideo ? ` <span class="tsr-count">${teacherSrPlural(p.noVideo, 'waiting request has', 'waiting requests have')} no valid video and ${p.noVideo === 1 ? 'is' : 'are'} left out.</span>` : '';
  return `<div class="tg-note">${btn}${bad}</div>`;
}
/* The read-only box, drawn under the note, only after the clipboard refused. */
function teacherSrCmdBoxHtml(){
  return teacherSrCmdBox
    ? `<div class="tg-note"><textarea readonly aria-label="Download commands" data-tsr-cmdbox rows="${Math.min(8, teacherSrCmdBox.split('\n').length + 1)}" style="width:100%;font-family:monospace;font-size:0.75rem;white-space:pre;overflow-x:auto">${escHtml(teacherSrCmdBox)}</textarea></div>`
    : '';
}
function teacherSrCopyCommands(){
  const p = teacherSrDownloadPlan(teacherSrDocs || []);
  if(!p.songs) return;
  const text = p.lines.join('\n') + '\n';
  const left = p.noVideo ? ` ${teacherSrPlural(p.noVideo, 'request', 'requests')} with no valid video left out.` : '';
  const done = () => { teacherSrCmdBox = ''; teacherSrNote = `Copied ${teacherSrPlural(p.lines.length, 'line', 'lines')} (${teacherSrPlural(p.songs, 'song', 'songs')}). Paste into Terminal.${left}`; teacherSrPaint(); };
  const refused = () => {
    teacherSrCmdBox = text.trimEnd();
    teacherSrNote = `The browser would not copy. Select the ${teacherSrPlural(p.lines.length, 'line', 'lines')} below, copy them, and paste into Terminal.${left}`;
    teacherSrPaint();
    const ta = document.querySelector('#t-grid-container [data-tsr-cmdbox]');
    if(ta){ try{ ta.focus(); ta.select(); }catch(e){} }
  };
  try{
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(done, refused); return; }
  }catch(e){}
  refused();
}
function teacherSrSaveCommands(){
  const p = teacherSrDownloadPlan(teacherSrDocs || []);
  if(!p.songs) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([p.lines.join('\n') + '\n'], {type: 'text/plain'}));
  a.download = TEACHER_SR_DL_FILE;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  teacherSrCmdBox = '';
  teacherSrNote = `Saved ${TEACHER_SR_DL_FILE} (${teacherSrPlural(p.lines.length, 'line', 'lines')}). Open it, copy everything, and paste into Terminal.`;
  teacherSrPaint();
}
function teacherSrHtml(docs){
  const groups = teacherSrGroups(docs);
  const waitingN = (docs || []).filter(d => d && teacherSrState(d.state) === 'asked').length;
  const shown = teacherSrFilter === 'all' ? groups : groups.filter(g => g.waiting);
  const seg = (f, label) => `<button type="button" class="tg-seg-btn${teacherSrFilter === f ? ' on' : ''}" data-tsr-filter="${f}" aria-pressed="${teacherSrFilter === f}">${label}</button>`;
  const head = `<div class="tg-note">${seg('waiting', `Waiting (${waitingN})`)}${seg('all', `All (${(docs || []).length})`)} <button type="button" class="tg-seg-btn" data-tsr-act="refresh">Refresh</button></div>`
    + `<div class="tg-note">Songs students asked for, one per student per week. A block's buttons set every request in it; the student sees the state on their Songs page. Delete gives a student this week's turn back.${(docs || []).length >= TEACHER_SR_READ_MAX ? ` Only the newest ${TEACHER_SR_READ_MAX} are shown.` : ''}</div>`
    + teacherSrDownloadHtml(docs)
    + (teacherSrNote ? `<div class="tg-note"><b>${escHtml(teacherSrNote)}</b></div>` : '')
    + teacherSrCmdBoxHtml();
  if(!shown.length) return head + `<div class="t-loading">${teacherSrFilter === 'all' ? 'No song requests yet.' : 'No song requests waiting.'}</div>`;
  return head + shown.map(teacherSrGroupHtml).join('');
}
function teacherSrPaint(){
  const box = document.getElementById('t-grid-container');
  if(!box || teacherView !== 'songrequests' || !teacherSrDocs) return;
  box.innerHTML = teacherSrHtml(teacherSrDocs);
  teacherPaintSongRequestsBadge(teacherSrDocs.filter(d => d && teacherSrState(d.state) === 'asked').length);
}
function teacherSrFailHtml(e){
  if(e && e.code === 'permission-denied'){
    return '<div class="t-loading">Song requests are not switched on yet: their rules are not published. Paste firestore.rules into the Firebase console (Firestore Database → Rules → Publish), then press Refresh.</div>'
      + '<div class="tg-note"><button type="button" class="tg-seg-btn" data-tsr-act="refresh">Refresh</button></div>';
  }
  return '<div class="t-loading">Could not load the song requests. Check your connection and press Refresh.</div>'
    + '<div class="tg-note"><button type="button" class="tg-seg-btn" data-tsr-act="refresh">Refresh</button></div>';
}
async function renderTeacherSongRequests(){
  const box = document.getElementById('t-grid-container');
  if(!box) return;
  if(!teacherSrBound){
    box.addEventListener('click', teacherSrClick);
    box.addEventListener('change', e => { const sel = e.target.closest && e.target.closest('[data-tsr-pick-sel]'); if(sel) teacherSrPickVal = String(sel.value || ''); });
    teacherSrBound = true;
  }
  if(teacherSrDocs && teacherView === 'songrequests') teacherSrPaint();
  else box.innerHTML = '<div class="t-loading">Loading song requests…</div>';
  const gen = ++teacherSrReadGen, wgen = teacherSrWriteGen;
  let docs;
  try{
    await ensureDb();
    const snap = await db.collection('songRequests').orderBy('createdAt', 'desc').limit(TEACHER_SR_READ_MAX).get({ source: 'server' });
    docs = snap.docs.map(d => Object.assign({}, d.data(), {id: d.id}));
  }catch(e){
    if(gen !== teacherSrReadGen) return;
    if(teacherView === 'songrequests') box.innerHTML = teacherSrFailHtml(e);
    return;
  }
  if(gen !== teacherSrReadGen) return;                 // a newer read owns the screen
  if(teacherSrWritesOpen) return;                      // the write's end reads again
  if(wgen !== teacherSrWriteGen){ renderTeacherSongRequests(); return; }   // overlapped a write: its result may be older than the screen
  teacherSrDocs = docs;
  if(teacherView === 'songrequests') teacherSrPaint();
  /* A request "On the site" names its song by title: read the song list once for that. */
  if(!teacherSrPickSongs && docs.some(d => teacherSrState(d.state) === 'added' && d.song)){
    await teacherSrLoadSongs();
    if(gen === teacherSrReadGen && teacherView === 'songrequests') teacherSrPaint();
  }
}
function teacherSrClick(e){
  if(teacherView !== 'songrequests') return;
  const f = e.target.closest('[data-tsr-filter]');
  if(f){ teacherSrFilter = f.dataset.tsrFilter === 'all' ? 'all' : 'waiting'; teacherSrNote = ''; teacherSrCmdBox = ''; teacherSrPaint(); return; }
  const b = e.target.closest('[data-tsr-act]');
  if(!b || b.disabled) return;
  const act = b.dataset.tsrAct;
  if(act === 'refresh'){ teacherSrNote = ''; teacherSrCmdBox = ''; renderTeacherSongRequests(); return; }
  if(act === 'copycmds'){ teacherSrCopyCommands(); return; }
  if(act === 'savecmds'){ teacherSrSaveCommands(); return; }
  if(act === 'delete'){ teacherSrDelete(b.dataset.tsrId); return; }
  if(act === 'note'){ teacherSrSetNote(b.dataset.tsrKey); return; }
  if(act === 'quick'){ teacherSrQuick(b.dataset.tsrKey); return; }
  if(act === 'pick'){ teacherSrPickOpen(b.dataset.tsrKey); return; }
  if(act === 'pickcancel'){ teacherSrPickKey = ''; teacherSrPickVal = ''; teacherSrPaint(); return; }
  if(act === 'savesong'){ teacherSrSaveSong(b.dataset.tsrKey); return; }
  if(TEACHER_SR_PLAIN.includes(act)) teacherSrSetState(b.dataset.tsrKey, act);
}
/* "Make the song" on a block: the Song builder opens a New song page (teacher-quicksong.js) with the title the students
   typed most often (a request has no artist field). It writes nothing here; the title is a field to check, escaped
   where it is drawn. */
function teacherSrQuick(key){
  const g = teacherSrGroupOf(key);
  if(g && typeof tqsStartFromRequest === 'function') tqsStartFromRequest(g.title || '');
}
function teacherSrGroupOf(key){
  return teacherSrGroups(teacherSrDocs || []).find(g => g.key === key) || null;
}
/* One batch of field-level updates for a block's requests; `fields` is
   {state}, {note}, {state, song} or {state, song: TEACHER_SR_DEL}. A song that is TEACHER_SR_DEL is deleted
   (FieldValue.delete()) from the requests that have one and left alone on the rest. The local copy changes only
   after the batch lands. */
async function teacherSrWrite(key, rows, fields, done){
  if(!rows.length) return;
  teacherSrBusy.add(key); teacherSrWritesOpen++;
  teacherSrPaint();
  let err = null;
  try{
    await ensureDb();
    const batch = db.batch();
    rows.forEach(r => {
      const f = Object.assign({}, fields);
      Object.keys(f).forEach(k => { if(f[k] === TEACHER_SR_DEL){ if(r[k] === undefined) delete f[k]; else f[k] = firebase.firestore.FieldValue.delete(); } });
      batch.update(db.collection('songRequests').doc(String(r.id)), f);
    });
    await batch.commit();
  }catch(e){ err = e || new Error('failed'); }
  teacherSrBusy.delete(key); teacherSrWritesOpen--; teacherSrWriteGen++;
  teacherSrCmdBox = '';   // the copied list may be out of date now
  if(!err){
    const ids = new Set(rows.map(r => String(r.id)));
    (teacherSrDocs || []).forEach(d => {
      if(!ids.has(String(d.id))) return;
      Object.keys(fields).forEach(k => { if(fields[k] === TEACHER_SR_DEL) delete d[k]; else d[k] = fields[k]; });
    });
    teacherSrNote = done;
  } else {
    teacherSrNote = 'Nothing was saved: ' + (err.code === 'permission-denied' ? (fields.state === 'added' ? 'the rules refused it. "On the site" needs the newest firestore.rules pasted into the Firebase console (Firestore Database → Rules → Publish): paste the whole file, then try again.' : 'the rules refused it (are the song request rules published?)')
      : err.code === 'not-found' ? 'a request in this block was deleted meanwhile (the list is read again)'
      : 'a connection problem (' + String(err.code || err.message || err) + ')') + '.';
  }
  teacherSrPaint();
  if(!teacherSrWritesOpen && teacherView === 'songrequests') renderTeacherSongRequests();
}
function teacherSrSetState(key, state){
  const g = teacherSrGroupOf(key);
  if(!g || teacherSrBusy.has(key)) return;
  const rows = g.rows.filter(r => r.id && (r.state !== state || r.song !== undefined));   // a leftover song goes too
  if(!rows.length){ teacherSrNote = `Already "${teacherSrStateLabel(state)}".`; teacherSrPaint(); return; }
  teacherSrPickKey = '';
  teacherSrWrite(key, rows, {state, song: TEACHER_SR_DEL}, `${rows.length === 1 ? '1 request' : rows.length + ' requests'} set to "${teacherSrStateLabel(state)}".`);
}
/* "On the site…": open the block's picker (the song list is read first), Save writes it. */
async function teacherSrPickOpen(key){
  const g = teacherSrGroupOf(key);
  if(!g || teacherSrBusy.has(key)) return;
  teacherSrPickKey = key; teacherSrPickVal = '';
  if(teacherSrPickSongs && !teacherSrPickSongs.length) teacherSrPickSongs = null;   // a failed read: "Loading…" while it tries again
  teacherSrNote = '';
  teacherSrPaint();
  await teacherSrLoadSongs();
  if(teacherSrPickKey !== key) return;
  teacherSrPaint();
  const sel = document.querySelector('#t-grid-container [data-tsr-pick-sel]');
  if(sel){ try{ sel.focus(); }catch(e){} }
}
function teacherSrSaveSong(key){
  const g = teacherSrGroupOf(key);
  if(!g || teacherSrBusy.has(key)) return;
  const sel = document.querySelector('#t-grid-container [data-tsr-pick-sel]');
  const song = sel ? String(sel.value || '') : '';
  if(!song || !TEACHER_SR_SONG_RE.test(song) || song.length > 80){ teacherSrNote = 'Choose a song first.'; teacherSrPaint(); return; }
  const rows = g.rows.filter(r => r.id && (r.state !== 'added' || r.song !== song));
  if(!rows.length){ teacherSrNote = `Already "On the site" as ${teacherSrSongTitle(song)}.`; teacherSrPickKey = ''; teacherSrPaint(); return; }
  teacherSrPickKey = '';
  teacherSrWrite(key, rows, {state: 'added', song}, `${rows.length === 1 ? '1 request' : rows.length + ' requests'} set to "On the site" as ${teacherSrSongTitle(song)}.`);
}
function teacherSrSetNote(key){
  const g = teacherSrGroupOf(key);
  if(!g || teacherSrBusy.has(key)) return;
  const cur = (g.rows.find(r => r.note) || {}).note || '';
  const typed = prompt(`A short note the student${g.rows.length === 1 ? '' : 's'} will see under the state (at most 200 letters; empty removes it):`, String(cur));
  if(typed === null) return;
  const note = srClean(typed, 200);   // app/songrequests.js: well-formed text, cut without splitting an emoji
  const rows = g.rows.filter(r => r.id && (r.note || '') !== note);
  if(!rows.length) return;
  teacherSrWrite(key, rows, {note}, note ? 'Note saved.' : 'Note removed.');
}
async function teacherSrDelete(id){
  const d = (teacherSrDocs || []).find(x => String(x.id) === String(id));
  if(!d || teacherSrBusy.has(String(id))) return;
  let thisWeek = false;
  try{ thisWeek = d.week === PM.calc.weekIdOf(PM.calc.ymd(new Date())); }catch(e){}
  if(!confirm(teacherSrDeleteText(d, thisWeek))) return;
  teacherSrBusy.add(String(id)); teacherSrWritesOpen++;
  teacherSrPaint();
  let err = null;
  try{
    await ensureDb();
    await db.collection('songRequests').doc(String(id)).delete();
  }catch(e){ err = e || new Error('failed'); }
  teacherSrBusy.delete(String(id)); teacherSrWritesOpen--; teacherSrWriteGen++;
  teacherSrCmdBox = '';
  if(!err){
    teacherSrDocs = (teacherSrDocs || []).filter(x => String(x.id) !== String(id));
    teacherSrNote = 'Request deleted.';
  } else {
    teacherSrNote = 'Nothing was deleted: ' + (err.code === 'permission-denied' ? 'the rules refused it' : 'a connection problem (' + String(err.code || err.message || err) + ')') + '.';
  }
  teacherSrPaint();
  if(!teacherSrWritesOpen && teacherView === 'songrequests') renderTeacherSongRequests();
}

/* ── The sidebar badge: requests still waiting ── */
async function teacherRefreshSongRequestsBadge(){
  const req = ++teacherSrBadgeReq;
  let n;
  try{
    await ensureDb();
    const snap = await db.collection('songRequests').where('state', '==', 'asked').limit(TEACHER_SR_BADGE_MAX).get({ source: 'server' });
    n = snap.size;
  }catch(e){
    console.warn('[guitar-class] could not count song requests', e);
    return;   // leave whatever badge is up
  }
  if(req !== teacherSrBadgeReq) return;
  teacherPaintSongRequestsBadge(n);
}
function teacherPaintSongRequestsBadge(n){
  teacherSrBadgeReq++;   // what is on screen now wins over a count in flight
  const btn = document.querySelector('#t-side [data-view="songrequests"]');
  if(!btn) return;
  let b = btn.querySelector('.t-reports-badge');
  if(typeof teacherSetNeedsYou === 'function') teacherSetNeedsYou('songrequests', !n ? '' : n >= TEACHER_SR_BADGE_MAX ? `${TEACHER_SR_BADGE_MAX - 1}+` : String(n));   // the "Needs you" line (teacher-accounts.js)
  if(!n){
    if(b) b.remove();
    btn.removeAttribute('aria-label');
    return;
  }
  const label = n >= TEACHER_SR_BADGE_MAX ? `${TEACHER_SR_BADGE_MAX - 1}+` : String(n);
  if(!b){
    b = document.createElement('span');
    b.className = 'stu-period stu-blocked t-reports-badge';
    b.setAttribute('aria-hidden', 'true');   // the button's aria-label says it in words
    btn.appendChild(b);
  }
  b.textContent = label;
  b.title = `${label} song request${label === '1' ? '' : 's'} waiting`;
  btn.setAttribute('aria-label', `Song requests, ${label} waiting`);
}
