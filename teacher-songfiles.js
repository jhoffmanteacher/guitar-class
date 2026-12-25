/* ── Song files: Manage → "Song files" (2026-11-14) ─────────────────────
   Song recordings behind the sign-in. The site plays a private
   song from the free database, in pieces (app/songfiles.js: the store's
   format, the site's list SONG_FILES, the monthly limit). This section of
   Manage is the ONLY writer of that store.

   WHAT IT SHOWS
     - This month's song downloads (songFilesUsage/<songFileMonth()>) against
       SONG_FILES_MONTH_LIMIT, in GiB and %, and "Reset this month's count"
       (a confirm, then { bytes: 0 }).
     - One row per song: every SONG_FILES entry (the site's list) and every
       songFiles doc in the store, merged by id: id, file name, size, length,
       state, and a status (TEACHER_SF_STATUS below).
     - Upload (.mp3 files from the teacher's Mac: picked, or dropped on the drop zone, many at once; and a .pdf on the
       list, a coded card's private lyrics sheet, 2026-12-07: its length is 1, as a built song's sheet), Verify / Verify new / Re-check all,
       Download, Delete.

   MANY FILES. Picked or dropped files go up ONE AT A TIME through the same path as one file
   (teacherSfUploadOne), so each is still taken only if it is exactly a file on the list. One progress line for
   the batch ("3 of 18: <file>"); a refused or failed file never stops the rest; at the end, how many went up
   and every file not uploaded with its reason (not on the list, wrong bytes, a connection problem…). A second
   drop while a batch runs is refused with a line; folders, files that are not .mp3 and an empty drop get one
   plain line each. Leaving Manage stops the batch as it stops one upload. Nothing is verified for the teacher:
   Verify new stays his click. A dropped file's name is untrusted and is escaped wherever it is drawn. While a
   batch runs, a drop that misses the zone is swallowed (a window listener added at the batch's start and
   removed at its end, however it ends), so the dropped file never replaces the console in the tab.

   UPLOAD. The browser reads the file, works out its SHA-256 (crypto.subtle)
   and its length (an Audio element's metadata; a file whose length cannot be
   read is refused), and looks for the SONG_FILES entry with that SHA-256 AND
   that size: Upload only ever writes what the list names, and the list is
   what the site checks every download against (the store
   also holds BUILT songs' audio, written by Manage → Built songs' Import,
   teacher-builtsongs.js, through teacherSfPutFile below, and checked against
   that song's own `audio` entry). No match → refused, nothing
   written. Over 36,000,000 bytes (the rules' cap) → refused before it is even
   read. A match is written in this order:
     1. songFiles/{id}  { file, bytes, sha256, pieces, pieceBytes,
        durationSec, state:'uploading', uploadedAt }  (the site refuses a
        song in this state);
     2. songFiles/{id}/pieces/{i} = { i, data } for i = 0 … pieces-1, in
        order, SONG_FILE_PIECE bytes each (the last one shorter), with
        "Uploading… 3 of 16";
     3. pieces pieces … TEACHER_SF_MAX_PIECES-1 deleted (one batch): what an
        earlier, longer upload of the same id left (deleting a piece that is
        not there is no error, so nothing is read for it);
     4. the head again with state 'ready'.
   `file` is the LIST's file name (the match is by content, so a renamed
   copy on the Mac still uploads under the list's name). durationSec is the
   length this browser read, to the hundredth of a second. One upload at a
   time. Leaving Manage stops it before its next write: the head stays
   'uploading' and the section says the song is not ready.

   VERIFY reads a song back the way a Chromebook does: the head must match
   the list (state, size, SHA-256, piece count), then the read is counted
   against the month with songFileCount(db, songFileCost(bytes)) (when that
   would pass the limit, it says so and reads nothing), then
   songFileReadPieces checks every piece and the SHA-256.

   DOWNLOAD (2026-12-07) saves one stored file to this computer under its file name (the head's `file`, the name the
   list gave it at upload; characters a file name cannot hold become "-"). It is offered on every row whose head is
   'ready', and reads the song exactly as Verify does: the read is counted against the month first (refused, reading
   nothing, when that would pass the limit), then songFileReadPieces checks every piece and the SHA-256 against the
   STORED head (bytes, sha256), so a stray file or a draft's copy downloads too. When the head is the list's (or a built
   song's) entry, a whole read is also a passed Verify and is remembered as one. Only the teacher console offers it,
   and the store is read only by the accounts the rules allow; nothing is written but the month's count.

   REMEMBERED CHECKS. A passed Verify is kept in THIS browser (localStorage TEACHER_SF_VERIFIED_KEY: id -> { sig,
   at }), where sig is the stored head it passed against (SHA-256, size, pieces, uploadedAt). It counts only
   while the store's head still has that sig, so a new upload (here, on another computer, or a built song's
   Import) makes the song "not verified" again; this tab's own upload, a Delete and a failed Verify forget it at
   once. "Verify new" reads only the songs on the list and in the store that have no such pass; "Re-check all"
   reads every one again.
   Nothing about it is written to the class database (the rules' head shape is unchanged).

   A BUILT SONG'S AUDIO (not on the list) is shown as "Built song: <title>",
   checked against that song's audio entry (Verify works on it too); its LYRICS
   SHEET (song.sheet, a .pdf, teacher-sb-sheet.js) as "Built song:
   <title> (lyrics sheet)", checked against song.sheet. A Song
   builder draft's levelled copy (teacher-sb-core.js) is shown as "Song builder
   draft: <title>" once the drafts are read (Song files asks for them); Delete
   works on it as on any stray file, and the draft then asks for its mp3 again.

   DELETE removes one song: never the audio or the lyrics sheet a built song on
   builtSongsMeta/list uses (that list and its songs are read fresh first;
   the refusal names the song; a list that cannot be read refuses too). Then,
   after the teacher types its id (prompt), one batch
   deletes pieces 0 … TEACHER_SF_MAX_PIECES-1 (every piece id the rules allow)
   and the head. Nothing else.

   WRITES go only to songFiles/{id}, songFiles/{id}/pieces/{i} and
   songFilesUsage/{month}: never progress/{uid}, never config/class.
   tools/song-files-console-sim.mjs (checks.mjs 1dy) runs this file against a
   stub Firestore and checks each write against the rules' shape.

   SAFETY. Every value read from the store (an id, a file name, a size…) is
   escaped where it is drawn; buttons carry the id in data-* and one
   delegated listener on the section acts on them (nothing in an inline
   handler). A read that started before a newer read, or before one of this
   section's writes ended, never paints (teacherSfReadGen / teacherSfOpGen),
   and nothing paints once the teacher has left Manage.

   The console is not translated: English only, like the rest of it. */
const TEACHER_SF_MAX_BYTES = 36000000;      // firestore.rules: bytes <= 36000000 (40 pieces' worth)
const TEACHER_SF_MAX_PIECES = 40;           // firestore.rules: a piece id is 0 … 39
const TEACHER_SF_MAX_SEC = 1800;            // firestore.rules: durationSec <= 1800
const TEACHER_SF_ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;   // firestore.rules: the doc id
const TEACHER_SF_SHA_RE = /^[0-9a-f]{64}$/;
const TEACHER_SF_STATUS = {
  match: 'on the list, uploaded, matches',
  notUp: 'on the list, not uploaded',
  awaitNotUp: 'on the site as a public file; upload it, then it can be switched',
  awaitMatch: 'uploaded, matches; ready to switch (the site still plays the public file)',
  stray: 'in the store, not on the list',
  differs: 'uploaded, but its size or SHA-256 is not the list’s',
  unfinished: 'upload not finished (uploading)',
  built: 'Built song: ',
  draft: 'Song builder draft: ',
};
let teacherSfHeads = null;      // Map id -> head fields from the store; null = not read yet
let teacherSfUsed = null;       // this month's count in bytes; null = not read
let teacherSfReadErr = '';      // '' | a sentence
let teacherSfReadAt = 0;
let teacherSfReadGen = 0;       // a newer read drops an older one
let teacherSfOpGen = 0;         // bumped as each write starts and ends: a read that overlapped one is read again
let teacherSfBusy = '';         // '' | 'upload' | 'verify' | 'download' | 'delete' | 'reset': one at a time
let teacherSfProgress = '';     // the busy line ("Uploading… 3 of 16")
let teacherSfNote = '';         // one line after an action (plain text)
let teacherSfOpen = true;       // the list and the upload are shown: open from the start, not behind a Show button
let teacherSfRefused = [];      // after a batch: one plain-text line per file not uploaded ("<name>: <why>")
let teacherSfDragOver = false;  // files are being dragged over the drop zone
const teacherSfChecks = new Map();   // id -> { ok, text, sig }: the last Verify in this tab
const TEACHER_SF_VERIFIED_KEY = 'gc-teacher-songfiles-verified';   // this browser: id -> { sig, at } of a passed Verify

function teacherSfEntry(id){
  if(typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, id)) return SONG_FILES[id];
  /* A built song's audio (Manage → Built songs, teacher-builtsongs.js): checked against that song's own audio entry,
     never on the list. The list wins an id on both. */
  const own = typeof teacherBsAudioOwner === 'function' ? teacherBsAudioOwner(id) : null;
  return own ? own.entry : null;
}
function teacherSfOnList(id){ return typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, id); }
function teacherSfPiecesOf(bytes){ return Math.ceil(bytes / SONG_FILE_PIECE); }
/* The song a built song's or a draft's file belongs to, for its row: "<title>", or "<title> (lyrics sheet)" for a pdf. */
function teacherSfOwnerText(st, id){
  const o = st === 'built' ? teacherBsAudioOwner(id) : st === 'draft' ? teacherSbAudioOwner(id) : null;
  return o ? o.title + (o.sheet ? ' (lyrics sheet)' : '') : '';
}
/* The stored head matches the list's entry the way the site checks it (app/songfiles.js sfLoadOnce). */
function teacherSfHeadMatches(h, entry){
  return !!(h && entry && h.state === 'ready' && h.bytes === entry.bytes && h.sha256 === entry.sha256 && h.pieces === teacherSfPiecesOf(entry.bytes));
}
/* An entry the site still plays from audio/ ("awaitingSwitch": true, app/songfiles.js): uploaded and verified like
   any listed file, only its two plain states read differently. */
function teacherSfAwaiting(id){ return teacherSfOnList(id) && SONG_FILES[id] && SONG_FILES[id].awaitingSwitch === true; }
function teacherSfStatus(id){
  const entry = teacherSfEntry(id), h = teacherSfHeads ? teacherSfHeads.get(id) : null;
  if(!h) return teacherSfAwaiting(id) ? 'awaitNotUp' : 'notUp';
  if(!entry) return typeof teacherSbAudioOwner === 'function' && teacherSbAudioOwner(id) ? 'draft' : 'stray';
  if(h.state !== 'ready') return 'unfinished';
  if(!teacherSfHeadMatches(h, entry)) return 'differs';
  return teacherSfOnList(id) ? (teacherSfAwaiting(id) ? 'awaitMatch' : 'match') : 'built';
}
/* The stored head a Verify passed against: a new upload of the song changes it (uploadedAt is the server's time). */
function teacherSfSig(h){
  if(!h) return '';
  const u = h.uploadedAt;
  const at = u && typeof u.toMillis === 'function' ? u.toMillis()
    : u && typeof u.seconds === 'number' ? u.seconds * 1000 + Math.floor((u.nanoseconds || 0) / 1e6)
    : JSON.stringify(u === undefined ? null : u);
  return [h.sha256, h.bytes, h.pieces, at].join('|');
}
function teacherSfSavedRead(){
  let v = null;
  try{ v = JSON.parse(localStorage.getItem(TEACHER_SF_VERIFIED_KEY) || 'null'); }catch(e){ v = null; }
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
function teacherSfSavedWrite(v){ try{ localStorage.setItem(TEACHER_SF_VERIFIED_KEY, JSON.stringify(v)); }catch(e){} }
function teacherSfRemember(id, sig){
  if(!TEACHER_SF_ID_RE.test(id) || !sig) return;
  const v = teacherSfSavedRead();
  v[id] = { sig, at: Date.now() };
  teacherSfSavedWrite(v);
}
/* This browser's remembered pass only (a failed Verify keeps its ✗ line in this tab). */
function teacherSfUnremember(id){
  const v = teacherSfSavedRead();
  if(Object.prototype.hasOwnProperty.call(v, id)){ delete v[id]; teacherSfSavedWrite(v); }
}
/* A new upload or a Delete: both this tab's last Verify and the remembered pass go. */
function teacherSfForget(id){ teacherSfChecks.delete(id); teacherSfUnremember(id); }
/* When the song in the store passed a Verify (remembered by this browser, or in this tab) against the head the store
   has now: the time in ms (0 = this tab, time not kept), or null when it has not. */
function teacherSfPassedAt(id){
  const h = teacherSfHeads ? teacherSfHeads.get(id) : null;
  const st = teacherSfStatus(id);
  if(!h || !(st === 'match' || st === 'awaitMatch' || st === 'built')) return null;
  const sig = teacherSfSig(h), saved = teacherSfSavedRead();
  const r = Object.prototype.hasOwnProperty.call(saved, id) ? saved[id] : null;
  if(r && r.sig === sig && Number.isFinite(r.at) && r.at > 0) return r.at;
  const chk = teacherSfChecks.get(id);
  return chk && chk.ok && chk.sig === sig ? 0 : null;
}
/* The songs Verify can read: on the list (or a built song's) and in the store. */
function teacherSfVerifiable(){ return teacherSfIds().filter(id => teacherSfEntry(id) && teacherSfHeads && teacherSfHeads.has(id)); }
/* Of those, the ones with no pass for the file the store has now: what "Verify new" reads. */
function teacherSfUnverified(){ return teacherSfVerifiable().filter(id => teacherSfPassedAt(id) == null); }
function teacherSfMb(n){ n = Number(n); return Number.isFinite(n) && n >= 0 ? (n / 1e6).toFixed(1) + ' MB' : '—'; }
function teacherSfLen(s){
  s = Number(s);
  if(!Number.isFinite(s) || s <= 0) return '—';
  const r = Math.round(s);
  return Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0');
}
function teacherSfGiB(n){ return (n / (1024 * 1024 * 1024)).toFixed(1) + ' GiB'; }
function teacherSfUsageLine(){
  const lim = teacherSfGiB(SONG_FILES_MONTH_LIMIT);
  if(teacherSfUsed == null) return `Song downloads this month (${songFileMonth()}): not read yet. Limit ${lim}.`;
  const pct = Math.round(teacherSfUsed / SONG_FILES_MONTH_LIMIT * 1000) / 10;
  return `Song downloads this month (${songFileMonth()}): ${teacherSfGiB(teacherSfUsed)} of ${lim} (${pct}%).`;
}
/* Every id: the list's, then any the store has that the list does not. */
function teacherSfIds(){
  const ids = Object.keys(typeof SONG_FILES !== 'undefined' ? SONG_FILES : {});
  if(teacherSfHeads) for(const id of teacherSfHeads.keys()) if(!ids.includes(id)) ids.push(id);
  return ids.sort();
}
/* ── Names, kinds, groups and sorting (2026-12-10) ─────────────────────────
   Jonathan: "the manage song file page needs clearer names and sorting by artist/song title". DISPLAY ONLY: nothing
   here touches an id, a hash, the list or any write. Each file is shown under its song ("AC/DC – Highway to Hell"),
   as a plain kind ("Full mix · 116 bpm · key of A", "Lyric sheet"; "Am" is written "A minor"), with the file name in small grey under it.
   - The song: TEACHER_SF_SONGS maps the id's song part (the audio naming convention's "<artist-slug>-<song-slug>")
     to how a person writes it. An id it does not name still gets a group, under its song part with the dashes
     turned into spaces ("Bill Withers Aint No Sunshine"); checks.mjs 1dy warns about every listed id it misses, so
     add the song here when a new one goes on SONG_FILES. A built song's or a Song builder draft's file is grouped
     under that song's own title and artist.
   - The kind is read from the id ("-backing-<key>-<bpm>bpm-<hz>hz-<mix>", "-lyrics-sheet", "-full"), the key's
     capitals from the list's file name ("Bb", "Am").
   - Groups are sorted by artist, song title, "Needs attention first" (a file that differs or did not finish, then
     one not uploaded, then one not verified on this computer) or newest upload; the choice is kept in this browser
     (TEACHER_SF_SORT_KEY). Inside a group: the faster tempo first, the full mix before the turned-down one, the
     lyric sheet last. "Find a song" keeps only the songs whose artist, title or file names hold the words typed
     (accents and capitals ignored); typing repaints only the list, so the box keeps its focus, and a whole-block
     repaint (each piece of an upload, a Verify or a Download) gives the box its focus and caret back (teacherSfPaint). */
const TEACHER_SF_SONGS = {
  'ac-dc-highway-to-hell': ['AC/DC', 'Highway to Hell'],
  'ariel-camacho-las-mananitas': ['Ariel Camacho', 'Las Mañanitas'],
  'ben-e-king-stand-by-me': ['Ben E. King', 'Stand By Me'],
  'bill-withers-aint-no-sunshine': ['Bill Withers', 'Ain’t No Sunshine'],
  'chuy-montana-perdon-mama': ['Chuy Montana', 'Perdón Mamá'],
  'creedence-clearwater-revival-bad-moon-rising': ['Creedence Clearwater Revival', 'Bad Moon Rising'],
  'efecto-elegante-vuelve-a-la-vida': ['Efecto Elegante', 'Vuelve a la Vida'],
  'foo-fighters-everlong': ['Foo Fighters', 'Everlong'],
  'goo-goo-dolls-iris': ['Goo Goo Dolls', 'Iris'],
  'guns-n-roses-sweet-child-o-mine': ['Guns N’ Roses', 'Sweet Child O’ Mine'],
  'jimi-hendrix-all-along-the-watchtower': ['Jimi Hendrix', 'All Along the Watchtower'],
  'junior-h-ella': ['Junior H', 'Ella'],
  'junior-h-intro': ['Junior H', 'Intro'],
  'junior-h-las-noches': ['Junior H', 'Las Noches'],
  'kiss-i-was-made-for-lovin-you': ['KISS', 'I Was Made For Lovin’ You'],
  'lolo-felix-arsenal-efectivo': ['Lolo Félix', 'Arsenal Efectivo'],
  'los-enanitos-verdes-frances-limon': ['Los Enanitos Verdes', 'Francés Limón'],
  'neil-young-all-along-the-watchtower': ['Neil Young', 'All Along the Watchtower'],
  'nirvana-smells-like-teen-spirit': ['Nirvana', 'Smells Like Teen Spirit'],
  'olivia-rodrigo-the-cure': ['Olivia Rodrigo', 'The Cure'],
  'peso-pluma-junior-h-luna': ['Peso Pluma & Junior H', 'Luna'],
  'queen-dont-stop-me-now': ['Queen', 'Don’t Stop Me Now'],
  'return-to-normal-wayfaring-stranger': ['Return to Normal', 'Wayfaring Stranger'],
  'ritchie-valens-la-bamba': ['Ritchie Valens', 'La Bamba'],
  'stuck-in-the-sound-lets-go': ['Stuck in the Sound', 'Let’s Go'],
  'the-beatles-let-it-be': ['The Beatles', 'Let It Be'],
  'the-cure-just-like-heaven': ['The Cure', 'Just Like Heaven'],
  'funkadelic-maggot-brain': ['Funkadelic', 'Maggot Brain'],
  'pretenders-middle-of-the-road': ['The Pretenders', 'Middle of the Road'],
  'the-white-stripes-seven-nation-army': ['The White Stripes', 'Seven Nation Army'],
  'traditional-cielito-lindo': ['Traditional', 'Cielito Lindo'],
  'traditional-de-colores': ['Traditional', 'De Colores'],
  'traditional-house-of-the-rising-sun': ['Traditional', 'House of the Rising Sun'],
  'vicente-fernandez-madrecita-querida': ['Vicente Fernández', 'Madrecita Querida'],
  'weezer-island-in-the-sun': ['Weezer', 'Island in the Sun'],
};
const TEACHER_SF_SORTS = [['artist', 'Artist'], ['title', 'Song title'], ['attention', 'Needs attention first'], ['newest', 'Newest upload']];
const TEACHER_SF_SORT_KEY = 'gc-teacher-songfiles-sort';
let teacherSfSort = (() => { try{ const v = localStorage.getItem(TEACHER_SF_SORT_KEY); return TEACHER_SF_SORTS.some(s => s[0] === v) ? v : 'artist'; }catch(e){ return 'artist'; } })();
let teacherSfFind = '';         // "Find a song": the words typed (this tab only)
const TEACHER_SF_KIND_RE = /^(.+?)-(?:backing-([a-g][b#]?m?7?)-(\d+)bpm-(\d+)hz-([a-z][a-z-]*)|(lyrics-sheet)|(full))$/;
const TEACHER_SF_MIX = { full: 'Full mix', 'rhythm-down': 'Rhythm guitar turned down', 'lead-down': 'Lead guitar turned down', 'guitar-down': 'Guitar turned down', 'vocals-down': 'Singing turned down' };
/* One id's parts: { base, key, bpm, hz, mix, sheet }; base is the whole id when the id follows no known shape. */
function teacherSfParse(id, file){
  const m = TEACHER_SF_KIND_RE.exec(String(id));
  if(!m) return { base: String(id), key: '', bpm: 0, hz: 0, mix: '', sheet: /\.pdf$/i.test(String(file || '')) };
  let key = m[2] || '';
  const fk = key && /-backing-([A-Ga-g][b#]?m?7?)-\d+bpm-/.exec(String(file || ''));
  if(fk && fk[1].toLowerCase() === key) key = fk[1];
  else if(key) key = key.charAt(0).toUpperCase() + key.slice(1);
  return { base: m[1], key, bpm: Number(m[3]) || 0, hz: Number(m[4]) || 0, mix: m[5] || (m[7] ? 'full' : ''), sheet: !!m[6] };
}
function teacherSfTitleCase(slug){ return String(slug).split('-').filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); }
/* The song a file belongs to: { key, artist, title, tag } (tag: '' | 'Built song' | 'Song builder draft' | 'Not on the list'). */
function teacherSfSongOf(id, st){
  const src = (teacherSfHeads && teacherSfHeads.get(id)) || teacherSfEntry(id) || {};
  if(st === 'built' || st === 'draft'){
    const o = st === 'built' ? teacherBsAudioOwner(id) : teacherSbAudioOwner(id);
    if(o) return { key: st + ':' + String(o.title).toLowerCase() + '|' + String(o.artist || '').toLowerCase(), artist: String(o.artist || ''), title: String(o.title || ''), tag: st === 'built' ? 'Built song' : 'Song builder draft' };
  }
  const p = teacherSfParse(id, src.file);
  const known = Object.prototype.hasOwnProperty.call(TEACHER_SF_SONGS, p.base) ? TEACHER_SF_SONGS[p.base] : null;
  // A stray copy gets a group of its own: a group takes its tag from its first id, so one stray that sorts first
  // would tag its song's listed files "Not on the list" and sink them in the sort.
  return { key: (st === 'stray' ? 'stray:' : 'list:') + p.base, artist: known ? known[0] : '', title: known ? known[1] : teacherSfTitleCase(p.base), tag: st === 'stray' ? 'Not on the list' : '' };
}
/* A file's plain kind: "Full mix · 116 bpm · key of A", "Lyric sheet", "Recording" (a built song's audio). */
function teacherSfKindOf(id, st){
  const src = (teacherSfHeads && teacherSfHeads.get(id)) || teacherSfEntry(id) || {};
  if(st === 'built' || st === 'draft'){
    const o = st === 'built' ? teacherBsAudioOwner(id) : teacherSbAudioOwner(id);
    if(o) return o.sheet ? 'Lyric sheet' : 'Recording';
  }
  const p = teacherSfParse(id, src.file);
  if(p.sheet) return 'Lyric sheet';
  const bits = [];
  if(p.mix) bits.push(TEACHER_SF_MIX[p.mix] || teacherSfTitleCase(p.mix));
  if(p.bpm) bits.push(p.bpm + ' bpm');
  if(p.key) bits.push('key of ' + (/m$/.test(p.key) ? p.key.slice(0, -1) + ' minor' : p.key));
  if(p.hz && p.hz !== 440) bits.push('tuned to ' + p.hz + ' Hz');
  return bits.length ? bits.join(' · ') : 'Recording';
}
/* How much a file needs the teacher: 3 differs / unfinished / stray, 2 not uploaded, 1 not verified here, 0 fine. */
function teacherSfNeed(id){
  const st = teacherSfStatus(id);
  if(st === 'differs' || st === 'unfinished' || st === 'stray') return 3;
  if(st === 'notUp' || st === 'awaitNotUp') return 2;
  if((st === 'match' || st === 'awaitMatch' || st === 'built') && teacherSfPassedAt(id) == null) return 1;
  return 0;
}
function teacherSfUploadedMs(id){
  const h = teacherSfHeads ? teacherSfHeads.get(id) : null, u = h && h.uploadedAt;
  return u && typeof u.toMillis === 'function' ? u.toMillis() : u && typeof u.seconds === 'number' ? u.seconds * 1000 : 0;
}
function teacherSfFold(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
/* Every id in song groups, sorted: [{ key, artist, title, tag, ids, need, newest }]. */
function teacherSfGroups(){
  const by = new Map();
  for(const id of teacherSfIds()){
    const st = teacherSfStatus(id), s = teacherSfSongOf(id, st);
    if(!by.has(s.key)) by.set(s.key, Object.assign(s, { ids: [], need: 0, newest: 0 }));
    const g = by.get(s.key);
    g.ids.push(id); g.need = Math.max(g.need, teacherSfNeed(id)); g.newest = Math.max(g.newest, teacherSfUploadedMs(id));
  }
  const fileOrder = id => { const src = (teacherSfHeads && teacherSfHeads.get(id)) || teacherSfEntry(id) || {}; const p = teacherSfParse(id, src.file); return [p.sheet ? 1 : 0, -p.bpm, p.key, p.mix === 'full' ? 0 : 1, id]; };
  const cmpArr = (a, b) => { for(let i = 0; i < a.length; i++){ if(a[i] < b[i]) return -1; if(a[i] > b[i]) return 1; } return 0; };
  const groups = [...by.values()];
  groups.forEach(g => g.ids.sort((a, b) => cmpArr(fileOrder(a), fileOrder(b))));
  const col = (a, b) => teacherSfFold(a).localeCompare(teacherSfFold(b));
  const byArtist = (a, b) => (!a.artist - !b.artist) || col(a.artist, b.artist) || col(a.title, b.title);
  const byTitle = (a, b) => col(a.title, b.title) || col(a.artist, b.artist);
  const sorts = { artist: byArtist, title: byTitle, attention: (a, b) => (b.need - a.need) || byArtist(a, b), newest: (a, b) => (b.newest - a.newest) || byArtist(a, b) };
  groups.sort((a, b) => (!!a.tag - !!b.tag) * (teacherSfSort === 'attention' || teacherSfSort === 'newest' ? 0 : 1) || (sorts[teacherSfSort] || byArtist)(a, b));
  return groups;
}
/* The group's line: the sort's own field first ("AC/DC – Highway to Hell"; by title, "Highway to Hell – AC/DC"). */
function teacherSfGroupName(g){
  if(!g.artist) return escHtml(g.title);
  return teacherSfSort === 'title' ? `${escHtml(g.title)} <span class="tsf-g-by">– ${escHtml(g.artist)}</span>` : `${escHtml(g.artist)} – ${escHtml(g.title)}`;
}
function teacherSfGroupSummary(g){
  const up = g.ids.filter(id => teacherSfHeads && teacherSfHeads.has(id)).length;
  const bits = [`${g.ids.length} file${g.ids.length === 1 ? '' : 's'}`];
  if(teacherSfHeads) bits.push(up === g.ids.length ? 'all uploaded' : `${up} uploaded`);
  const notVer = g.ids.filter(id => teacherSfNeed(id) === 1).length;
  if(notVer) bits.push(`${notVer} not verified here`);
  return bits.join(' · ');
}
function teacherSfListHtml(){
  const groups = teacherSfGroups();
  const words = teacherSfFold(teacherSfFind).split(/\s+/).filter(Boolean);
  const shown = words.length ? groups.filter(g => {
    const hay = teacherSfFold([g.artist, g.title, g.tag, ...g.ids, ...g.ids.map(id => { const s = (teacherSfHeads && teacherSfHeads.get(id)) || teacherSfEntry(id) || {}; return s.file || ''; })].join(' '));
    return words.every(w => hay.includes(w));
  }) : groups;
  const count = words.length ? `<div class="tg-note" role="status">${shown.length} of ${groups.length} songs match.</div>` : '';
  if(!shown.length) return count;
  const body = shown.map(g => `<tbody class="tsf-group"><tr class="tsf-group-row"><th colspan="5" scope="colgroup"><span class="tsf-g-name">${teacherSfGroupName(g)}</span>`
    + `${g.tag ? ` <span class="tsf-g-tag">${escHtml(g.tag)}</span>` : ''}<span class="tsf-g-sum">${escHtml(teacherSfGroupSummary(g))}</span></th></tr>`
    + g.ids.map(teacherSfRowHtml).join('') + `</tbody>`).join('');
  return count + `<div class="tg-grid-wrap"><table class="tg-table tsf-table"><thead><tr><th>File</th><th>Size</th><th>Length</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>${body}</table></div>`;
}
function teacherSfToolsHtml(){
  const btns = TEACHER_SF_SORTS.map(([k, label]) => `<button type="button" class="tg-seg-btn${k === teacherSfSort ? ' on' : ''}" data-tsf-sort="${k}" aria-pressed="${k === teacherSfSort}">${label}</button>`).join('');
  return `<div class="tsf-tools"><span class="tsf-tools-lbl" id="tsf-sort-lbl">Sort by</span><span role="group" aria-labelledby="tsf-sort-lbl">${btns}</span>`
    + `<label class="tsf-find">Find a song <input type="search" data-tsf-find value="${escAttr(teacherSfFind)}" placeholder="artist, title or file" autocomplete="off"></label></div>`;
}
function teacherSfRowHtml(id){
  const entry = teacherSfEntry(id), h = teacherSfHeads ? teacherSfHeads.get(id) : null;
  const st = teacherSfStatus(id);
  const src = h || entry || {};
  const chk = teacherSfChecks.get(id);
  const passedAt = !chk && entry && h ? teacherSfPassedAt(id) : null;
  const chkNote = chk ? `${chk.ok ? '✓ ' : '✗ '}${escHtml(chk.text)}`
    : passedAt ? `✓ verified on this computer ${escHtml(new Date(passedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}`
    : entry && h && (st === 'match' || st === 'awaitMatch' || st === 'built') ? 'not verified yet' : '';
  const off = teacherSfBusy ? ' disabled' : '';
  const btn = (act, label) => `<button type="button" class="tg-seg-btn" data-tsf-act="${act}" data-tsf-id="${escAttr(id)}"${off}>${label}</button>`;
  /* The kind in plain words, the file name small under it (the id, which the Delete box names, on hover). */
  return `<tr data-tsf-row="${escAttr(id)}">`
    + `<td class="tsf-file" title="${escAttr(id)}"><div class="tsf-kind">${escHtml(teacherSfKindOf(id, st))}</div><div class="tsf-fname">${escHtml(String(src.file == null ? '—' : src.file))}</div></td>`
    + `<td style="white-space:nowrap">${escHtml(Number(src.bytes) > 0 && Number(src.bytes) < 1e5 ? Math.max(1, Math.round(Number(src.bytes) / 1000)) + ' KB' : teacherSfMb(src.bytes))}</td>`
    + `<td>${/\.pdf$/i.test(String(src.file || '')) ? '—' : escHtml(teacherSfLen(src.durationSec))}</td>`
    + `<td class="tsf-status">${escHtml(TEACHER_SF_STATUS[st] + teacherSfOwnerText(st, id))}${chkNote ? `<div class="tg-note">${chkNote}</div>` : ''}</td>`
    + `<td style="white-space:nowrap">${entry && h ? btn('verify', 'Verify') : ''}${teacherSfDownloadable(h) ? btn('download', 'Download') : ''}${h ? btn('delete', 'Delete') : ''}</td></tr>`;
}
function teacherSfBlockHtml(){
  const busy = !!teacherSfBusy, off = busy ? ' disabled' : '';
  const ids = teacherSfIds();
  const listN = Object.keys(typeof SONG_FILES !== 'undefined' ? SONG_FILES : {}).length;
  const upN = teacherSfHeads ? teacherSfHeads.size : 0;
  const open = teacherSfOpen || busy;
  let html = `<div class="tg-class">
        <div class="tg-class-lbl">Song files</div>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <span style="font-size:0.8125rem;color:var(--text2)">${escHtml(teacherSfUsageLine())}</span>
          <button type="button" class="tg-seg-btn" data-tsf-act="reset"${off}>Reset this month's count</button>
          <button type="button" class="tg-seg-btn" data-tsf-act="toggle" aria-expanded="${open}"${busy ? ' disabled' : ''}>${open ? 'Hide song files' : `Show song files (${listN} on the list, ${teacherSfHeads ? upN + ' in the store' : 'store not read yet'})`}</button>
        </div>
      </div>`;
  /* teacherSfNote may hold several lines (a batch's summary, a drop's left-out files): one <b> each. A dropped
     file's name is untrusted: every line and every refused file is escaped here. */
  const lines = [teacherSfReadErr, teacherSfProgress, ...String(teacherSfNote || '').split('\n')].filter(Boolean);
  const refused = teacherSfRefused.length ? `<ul class="tsf-refused">${teacherSfRefused.map(l => `<li>${escHtml(l)}</li>`).join('')}</ul>` : '';
  const status = lines.length || refused ? `<div class="tg-note" role="status">${lines.map(l => `<b>${escHtml(l)}</b>`).join('<br>')}${refused}</div>` : '';
  /* Closed: the lines under the title. Open: right under the drop zone, where the files were dropped. */
  if(!open) return html + status;
  /* The monthly limit is the site's own count of honest use; the rules cannot count reads, so any account the rules
     let read can download the pieces directly. That is a school account or an outside account Jonathan allowed;
     the line says so. */
  html += `<div class="tg-note">Only school accounts, and the outside accounts you allowed, can read these files. The monthly limit counts only what the site itself downloads.</div>`;
  html += `<div class="tg-note">The site's song recordings, kept on the site, behind the school sign-in, and played only to signed-in accounts. Upload takes an .mp3 (or a lyrics sheet .pdf) from this computer only if it is exactly one of the site's recordings. Verify reads a song back the way a Chromebook does and counts against this month's downloads. Download does the same read and saves the file to this computer under its own name. A song that passed is remembered on this computer until it is uploaded again: Verify new reads only the others, Re-check all reads every song again.</div>
      <div class="tsf-drop${teacherSfDragOver ? ' tsf-drop-over' : ''}${busy ? ' tsf-drop-busy' : ''}" data-tsf-drop>
        <div class="tsf-drop-msg">${busy && teacherSfBusy === 'upload' ? 'Uploading: wait for these files to finish before dropping more.' : teacherSfDragOver ? 'Let go to upload these files.' : 'Drop .mp3 files (or a lyrics sheet .pdf on the list) here, as many as you like. They go up one at a time.'}</div>
        <label>Or pick them: <input type="file" accept=".mp3,audio/mpeg,.pdf,application/pdf" multiple data-tsf-file${off}></label>
      </div>${status}
      <div class="tg-note"><button type="button" class="tg-seg-btn" data-tsf-act="verify-new"${off}>Verify new (${teacherSfHeads ? teacherSfUnverified().length : 0})</button>
        <button type="button" class="tg-seg-btn" data-tsf-act="verify-all"${off}>Re-check all</button>
        <button type="button" class="tg-seg-btn" data-tsf-act="refresh"${off}>Refresh</button></div>`;
  if(!ids.length) return html + '<div class="t-loading">No song files: the site’s list is empty and the store holds none.</div>';
  /* One group per song (teacherSfGroups); the list alone is repainted while "Find a song" is typed in. */
  return html + teacherSfToolsHtml() + `<div data-tsf-list>${teacherSfListHtml()}</div>`;
}
function teacherSfPaint(){
  if(teacherView !== 'manage') return;
  const el = document.getElementById('t-songfiles-block');
  if(!el) return;
  /* An upload, a Verify or a Download repaints the whole block on every piece, "Find a song" included: if the box
     is being typed in, the new box gets its focus and caret back (its value is teacherSfFind, kept by teacherSfInput). */
  const oldFind = el.querySelector('[data-tsf-find]');
  const typing = oldFind && document.activeElement === oldFind ? [oldFind.selectionStart, oldFind.selectionEnd, oldFind.selectionDirection] : null;
  el.innerHTML = teacherSfBlockHtml();
  const newFind = typing ? el.querySelector('[data-tsf-find]') : null;
  if(newFind){
    newFind.focus({ preventScroll: true });
    try{ if(typing[0] != null) newFind.setSelectionRange(typing[0], typing[1], typing[2] || 'none'); }catch(e){}
  }
  if(!el.dataset.bound){
    el.dataset.bound = '1';
    el.addEventListener('click', teacherSfClick);
    el.addEventListener('change', teacherSfChange);
    el.addEventListener('input', teacherSfInput);
    /* The drop zone's handlers live on the section's element, like the two above: leaving Manage draws other
       HTML into the box, which drops this element and every listener on it. */
    el.addEventListener('dragenter', teacherSfDragEnter);
    el.addEventListener('dragover', teacherSfDragOverZone);
    el.addEventListener('dragleave', teacherSfDragLeave);
    el.addEventListener('drop', teacherSfDrop);
  }
}
/* Called by renderTeacherManage after it draws: paints from memory, and reads again when that is over 15 s old. */
function teacherSongFilesMount(){
  if(!document.getElementById('t-songfiles-block')) return;
  teacherSfDragOver = false;   // a drag that ended off the page left no dragleave behind
  teacherSfPaint();
  if(!teacherSfBusy && Date.now() - teacherSfReadAt > 15000) teacherSfLoad();
}
async function teacherSfLoad(){
  const gen = ++teacherSfReadGen, op = teacherSfOpGen;
  let heads, used, err = '';
  try{
    await ensureDb();
    const [snap, u] = await Promise.all([
      db.collection('songFiles').get({ source: 'server' }),
      db.collection('songFilesUsage').doc(songFileMonth()).get(),
    ]);
    heads = new Map();
    snap.docs.forEach(d => { const v = d.data(); heads.set(String(d.id), v && typeof v === 'object' ? v : {}); });
    used = u.exists ? (Number((u.data() || {}).bytes) || 0) : 0;
  }catch(e){
    err = e && e.code === 'permission-denied'
      ? 'Song files are not switched on yet: their rules are not published (firestore.rules, "SONG FILES").'
      : 'Could not read the song files. Check your connection and press Refresh.';
  }
  if(gen !== teacherSfReadGen) return;                        // a newer read owns the section
  if(teacherSfBusy) return;                                   // the write's end reads again
  if(op !== teacherSfOpGen){ teacherSfLoad(); return; }       // overlapped a write: read again
  teacherSfReadAt = Date.now();
  teacherSfReadErr = err;
  if(!err){ teacherSfHeads = heads; teacherSfUsed = used; }
  teacherSfPaint();
  /* A store id no list names may be a Song builder draft's levelled copy: read the drafts once, to name it. */
  if(!err && typeof teacherSbLoad === 'function' && typeof sbDrafts !== 'undefined' && !sbDrafts) teacherSbLoad();
}
function teacherSfClick(e){
  if(teacherView !== 'manage') return;
  /* Sorting changes only what is drawn: it works while an upload or a Verify runs. */
  const so = e.target && e.target.closest ? e.target.closest('[data-tsf-sort]') : null;
  if(so){
    if(TEACHER_SF_SORTS.some(x => x[0] === so.dataset.tsfSort)){ teacherSfSort = so.dataset.tsfSort; try{ localStorage.setItem(TEACHER_SF_SORT_KEY, teacherSfSort); }catch(err){} teacherSfPaint(); }
    return;
  }
  const b = e.target && e.target.closest ? e.target.closest('[data-tsf-act]') : null;
  if(!b || b.disabled) return;
  const act = b.dataset.tsfAct, id = b.dataset.tsfId;
  if(act === 'toggle'){ teacherSfOpen = !teacherSfOpen; teacherSfPaint(); return; }
  if(teacherSfBusy) return;
  if(typeof teacherBsBusy !== 'undefined' && teacherBsBusy) return;   // a built-song import is writing (teacher-builtsongs.js)
  if(act === 'refresh'){ teacherSfNote = ''; teacherSfRefused = []; teacherSfLoad(); return; }
  if(act === 'reset'){ teacherSfReset(); return; }
  if(act === 'verify-new'){ teacherSfVerifyNew(); return; }
  if(act === 'verify-all'){ teacherSfVerifyAll(); return; }
  if(act === 'verify'){ teacherSfVerify(String(id || '')); return; }
  if(act === 'download'){ teacherSfDownload(String(id || '')); return; }
  if(act === 'delete'){ teacherSfDelete(String(id || '')); }
}
/* "Find a song": only the list is drawn again, so the box keeps its focus and what is typed. */
function teacherSfInput(e){
  const inp = e.target && e.target.closest ? e.target.closest('[data-tsf-find]') : null;
  if(!inp || teacherView !== 'manage') return;
  teacherSfFind = String(inp.value || '').slice(0, 100);
  const list = document.querySelector('#t-songfiles-block [data-tsf-list]');
  if(list) list.innerHTML = teacherSfListHtml();
}
function teacherSfChange(e){
  const inp = e.target && e.target.closest ? e.target.closest('[data-tsf-file]') : null;
  if(!inp || teacherView !== 'manage') return;
  teacherSfTakeFiles(Array.from(inp.files || []), 0);
}

/* ── The drop zone (W21, 2026-11-17) ── */
function teacherSfIsFileDrag(e){
  const types = e && e.dataTransfer && e.dataTransfer.types;
  return !!types && Array.from(types).includes('Files');
}
function teacherSfZoneOf(e){ return e && e.target && e.target.closest ? e.target.closest('[data-tsf-drop]') : null; }
/* The drag-over look, on the zone itself (no repaint under the pointer mid-drag) and remembered for the next paint. */
function teacherSfSetOver(on){
  if(teacherSfDragOver === on) return;
  teacherSfDragOver = on;
  const el = document.getElementById('t-songfiles-block');
  const z = el && el.querySelector ? el.querySelector('[data-tsf-drop]') : null;
  if(z && z.classList){
    z.classList.toggle('tsf-drop-over', on);
    const msg = z.querySelector('.tsf-drop-msg');
    if(msg && teacherSfBusy !== 'upload') msg.textContent = on ? 'Let go to upload these files.' : 'Drop .mp3 files (or a lyrics sheet .pdf on the list) here, as many as you like. They go up one at a time.';
  }
}
function teacherSfDragEnter(e){
  if(!teacherSfIsFileDrag(e) || !teacherSfZoneOf(e)) return;
  e.preventDefault();
  teacherSfSetOver(true);
}
function teacherSfDragOverZone(e){
  if(!teacherSfIsFileDrag(e) || !teacherSfZoneOf(e)) return;
  e.preventDefault();
  try{ e.dataTransfer.dropEffect = 'copy'; }catch(err){}
  teacherSfSetOver(true);
}
function teacherSfDragLeave(e){
  const z = teacherSfZoneOf(e);
  if(!z) return;
  if(e.relatedTarget && z.contains && z.contains(e.relatedTarget)) return;   // moved onto a child of the zone
  teacherSfSetOver(false);
}
function teacherSfDrop(e){
  if(!teacherSfIsFileDrag(e) || !teacherSfZoneOf(e)) return;
  e.preventDefault();
  teacherSfSetOver(false);
  if(teacherView !== 'manage') return;
  /* A folder comes in as an item whose entry is a directory: counted and left out (its files are not read). The
     items are read now: the browser empties them once this handler returns. */
  const dt = e.dataTransfer, files = [];
  let folders = 0;
  const items = dt.items ? Array.from(dt.items) : [];
  if(items.length){
    for(const it of items){
      if(it.kind !== 'file') continue;
      const en = typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null;
      if(en && en.isDirectory){ folders++; continue; }
      const f = it.getAsFile();
      if(f) files.push(f);
    }
  } else files.push(...Array.from(dt.files || []));
  teacherSfTakeFiles(files, folders);
}
/* While a batch runs, a drop that misses the zone must not open the dropped file in this tab (that would leave the
   console mid-batch): the page takes it and does nothing. Added at a batch's start, removed at its end, whichever
   way it ends. */
function teacherSfGuardDrag(e){ if(teacherSfIsFileDrag(e)) e.preventDefault(); }
function teacherSfWindowGuard(on){
  if(typeof window === 'undefined') return;
  const f = on ? 'addEventListener' : 'removeEventListener';
  if(typeof window[f] !== 'function') return;
  window[f]('dragover', teacherSfGuardDrag);
  window[f]('drop', teacherSfGuardDrag);
}
const teacherSfIsSongFile = f => /\.(mp3|pdf)$/i.test(String(f && f.name || '')) || ['audio/mpeg', 'application/pdf'].includes(String(f && f.type || ''));   // a song, or a lyrics sheet on the list (.pdf, 2026-12-07)
/* Files picked or dropped: refuses while something else runs, leaves out folders and files that are not .mp3 (a
   plain line each), then one .mp3 goes up as a single upload and two or more as a batch. */
function teacherSfTakeFiles(files, folders){
  if(teacherView !== 'manage') return;
  if(teacherSfBusy){
    teacherSfNote = teacherSfBusy === 'upload'
      ? 'One batch at a time: the files you just dropped were not taken. Drop them again when this batch has finished.'
      : 'Wait for the current action to finish, then drop the files again.';
    teacherSfPaint(); return;
  }
  if(typeof teacherBsBusy !== 'undefined' && teacherBsBusy){ teacherSfNote = 'Wait for the built-song import to finish.'; teacherSfPaint(); return; }
  const mp3 = files.filter(teacherSfIsSongFile), other = files.filter(f => !teacherSfIsSongFile(f));
  const pre = [];
  if(folders) pre.push(`${folders === 1 ? 'A folder was' : folders + ' folders were'} left out: open the folder and drop the .mp3 files themselves.`);
  if(other.length) pre.push(`${other.length === 1 ? '1 file was' : other.length + ' files were'} left out because ${other.length === 1 ? 'it is' : 'they are'} not .mp3 or .pdf: ${other.slice(0, 5).map(f => String(f.name || '?')).join(', ')}${other.length > 5 ? ` and ${other.length - 5} more` : ''}.`);
  if(!files.length && !folders) pre.push('Nothing to upload: no files came with that drop. Drag .mp3 files from your computer.');
  if(!mp3.length){ teacherSfRefused = []; teacherSfNote = pre.join('\n'); teacherSfPaint(); return; }
  if(mp3.length === 1 && !pre.length){ teacherSfUpload(mp3[0]); return; }
  teacherSfUploadFiles(mp3, pre);
}
function teacherSfStart(kind){ teacherSfBusy = kind; teacherSfOpen = true; teacherSfOpGen++; teacherSfNote = ''; teacherSfRefused = []; teacherSfProgress = ''; teacherSfPaint(); }
function teacherSfEnd(note){
  teacherSfBusy = ''; teacherSfOpGen++; teacherSfProgress = ''; teacherSfNote = note;
  teacherSfPaint();
  if(teacherView === 'manage') teacherSfLoad();
}
function teacherSfWhy(e){
  if(e && e.code === 'permission-denied') return 'the rules refused it (are the song file rules published?)';
  return 'a connection problem (' + String((e && (e.code || e.message)) || e) + ')';
}

/* ── Upload ── */
/* The file's length in seconds from its metadata, or null when the browser cannot read it (15 s at most). */
function teacherSfDuration(file){
  return new Promise(resolve => {
    let url = null, a = null, done = false, timer = 0;
    const end = v => {
      if(done) return;
      done = true; clearTimeout(timer);
      try{ if(a){ a.removeAttribute('src'); a.load(); } }catch(e){}
      try{ if(url) URL.revokeObjectURL(url); }catch(e){}
      resolve(v);
    };
    try{ url = URL.createObjectURL(file); a = new Audio(); }catch(e){ end(null); return; }
    a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => end(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : null));
    a.addEventListener('error', () => end(null));
    timer = setTimeout(() => end(null), 15000);
    a.src = url;
  });
}
/* The list's entry with this SHA-256 and size: its id, or null. */
function teacherSfMatch(sha, bytes){
  const list = typeof SONG_FILES !== 'undefined' ? SONG_FILES : {};
  return Object.keys(list).find(id => list[id] && list[id].sha256 === sha && list[id].bytes === bytes) || null;
}
/* The head as the rules require it (firestore.rules "SONG FILES"), or a sentence saying what is wrong. */
function teacherSfHead(id, entry, durationSec, state){
  const h = { file: String(entry.file || ''), bytes: entry.bytes, sha256: entry.sha256, pieces: teacherSfPiecesOf(entry.bytes),
    pieceBytes: SONG_FILE_PIECE, durationSec, state, uploadedAt: firebase.firestore.FieldValue.serverTimestamp() };
  if(!TEACHER_SF_ID_RE.test(id)) return 'its id on the list is not one the database takes (lower-case letters, digits and dashes, up to 80)';
  if(!h.file || h.file.length > 200) return 'its file name on the list is empty or longer than 200 letters';
  if(!Number.isInteger(h.bytes) || h.bytes <= 0 || h.bytes > TEACHER_SF_MAX_BYTES) return 'its size is over 36,000,000 bytes';
  if(!TEACHER_SF_SHA_RE.test(String(h.sha256))) return 'its SHA-256 on the list is not 64 lower-case hex letters';
  if(!(durationSec > 0 && durationSec <= TEACHER_SF_MAX_SEC)) return 'it is longer than 30 minutes';
  return h;
}
/* Write one song file into the store, in this order: the head 'uploading'; the pieces, in order, SONG_FILE_PIECE
   bytes each (the last one shorter); the pieces an earlier, longer upload of the same id left, deleted (one batch);
   the head 'ready'. Shared by Upload below (a file on the site's list) and Manage → Built songs' Import (a built
   song's own audio entry, teacher-builtsongs.js). `w` is the caller's: w.stopped() ends it before its next write
   (throws 'stop'); w.progress(text) shows a line; it fills w.wrote (the head was written), w.k and w.n (the piece
   being written, of how many). A head the rules would refuse throws { shape: <sentence> } and writes nothing. */
async function teacherSfPutFile(id, entry, buf, durationSec, w){
  const head = teacherSfHead(id, entry, durationSec, 'uploading');
  if(typeof head === 'string') throw { shape: head };
  if(w.stopped()) throw 'stop';
  const n = w.n = head.pieces;
  await ensureDb();
  const ref = db.collection('songFiles').doc(id);
  w.wrote = true;
  await ref.set(head);
  for(let k = 0; k < n; k++){
    w.k = k;
    if(w.stopped()) throw 'stop';
    w.progress(`Uploading ${id}… ${k + 1} of ${n}`);
    const slice = buf.subarray(k * SONG_FILE_PIECE, Math.min(buf.length, (k + 1) * SONG_FILE_PIECE));
    await ref.collection('pieces').doc(String(k)).set({ i: k, data: firebase.firestore.Blob.fromUint8Array(slice) });
  }
  w.k = n;
  if(w.stopped()) throw 'stop';
  if(n < TEACHER_SF_MAX_PIECES){
    w.progress(`Uploading ${id}… removing pieces left by an earlier upload`);
    const batch = db.batch();
    for(let j = n; j < TEACHER_SF_MAX_PIECES; j++) batch.delete(ref.collection('pieces').doc(String(j)));
    await batch.commit();
  }
  if(w.stopped()) throw 'stop';
  await ref.set(teacherSfHead(id, entry, durationSec, 'ready'));
}
/* A file refused on its size alone, before it is read: { note, why } or null. */
function teacherSfSizeRefusal(file){
  const size = Number(file.size);
  if(!(size > 0)) return { note: 'That file is empty. Nothing was uploaded.', why: 'the file is empty' };
  if(size > TEACHER_SF_MAX_BYTES) return { note: `That file is ${size.toLocaleString('en-US')} bytes; the most a song file may be is 36,000,000. Nothing was uploaded.`, why: `it is ${size.toLocaleString('en-US')} bytes; the most a song file may be is 36,000,000` };
  return null;
}
/* A list entry with this file name or this size (the file's bytes did not match it): its id, or null. */
function teacherSfNear(name, bytes){
  const list = typeof SONG_FILES !== 'undefined' ? SONG_FILES : {};
  const nm = String(name || '').toLowerCase();
  return Object.keys(list).find(id => list[id] && (String(list[id].file || '').toLowerCase() === nm || list[id].bytes === bytes)) || null;
}
/* One file through the upload path: the size, the read, the match on the list, the question before replacing a
   matching song, the length, the writes (teacherSfPutFile). It never starts or ends the section's busy state: its
   caller does (teacherSfUpload for one file, teacherSfUploadFiles for a batch). It never throws. Resolves
   { ok, id, note, why, stop }: `note` is the sentence a single upload ends with, `why` the short reason a batch
   lists, `stop` true when the teacher left Manage (the batch then stops). `seen` (a batch's ids so far, or null)
   refuses a second file of the same song in one batch. */
async function teacherSfUploadOne(file, progress, seen){
  const pre = teacherSfSizeRefusal(file);
  if(pre) return { ok: false, id: null, note: pre.note, why: pre.why };
  progress('Reading the file…');
  let id = null;
  const stopped = () => teacherView !== 'manage';
  const w = { stopped, wrote: false, k: -1, n: 0, progress };
  try{
    const buf = new Uint8Array(await file.arrayBuffer());
    const sha = sfHex(await crypto.subtle.digest('SHA-256', buf));
    id = teacherSfMatch(sha, buf.length);
    if(!id){
      const near = teacherSfNear(file.name, buf.length);
      const said = `SHA-256 ${sha.slice(0, 12)}…, ${buf.length.toLocaleString('en-US')} bytes`;
      return { ok: false, id: null,
        note: `This file is not on the site's list of song files (${said}). Claude adds a song to the list first.`,
        why: near ? `wrong bytes: the list has ${near} under this name or size, but this file is not that file (${said})` : `not on the site's list of song files (${said})` };
    }
    if(seen && seen.has(id)) return { ok: false, id, note: '', why: `the same song as an earlier file in this batch (${id}), which was uploaded once` };
    const entry = teacherSfEntry(id);
    /* Uploading over a song that is already there and matching: it goes back to "uploading" for the
       minutes the upload takes, and a Chromebook with no copy is refused in that time. Ask first. */
    const was = teacherSfHeads && teacherSfHeads.get(id);
    if(was && was.state === 'ready' && teacherSfHeadMatches(was, entry)
       && !confirm(`${id} is already uploaded and matches the list. Upload it again? While it uploads, Chromebooks that do not have it yet see "not ready".`)){
      return { ok: false, id, note: `Nothing uploaded: ${id} is already there and matches the list.`, why: `${id} is already there and matches the list (you chose not to upload it again)` };
    }
    /* A lyrics sheet on the list (its listed name ends .pdf, songFileType in app/songfiles.js) has no length to read: 1, as a built song's sheet. */
    const dur = /\.pdf$/i.test(String(entry.file || '')) ? 1 : await teacherSfDuration(file);
    if(dur == null) return { ok: false, id, note: `This browser could not read the length of that file, so it was not uploaded. Is it a whole .mp3?`, why: 'this browser could not read its length (is it a whole .mp3?)' };
    const durationSec = Math.round(dur * 100) / 100;
    try{ await teacherSfPutFile(id, entry, buf, durationSec, w); }
    catch(e){ if(e && e.shape) return { ok: false, id, note: `${id} was not uploaded: ${e.shape}.`, why: `${id}: ${e.shape}` }; throw e; }
    return { ok: true, id, why: '', note: `${id} uploaded: ${w.n} piece${w.n === 1 ? '' : 's'}, ${teacherSfMb(entry.bytes)}, ${teacherSfLen(durationSec)}. Press Verify to read it back.` };
  }catch(e){
    const { wrote, k, n } = w;
    if(e === 'stop' && !wrote) return { ok: false, stop: true, id, wrote, note: 'Stopped: you left Manage before the upload started. Nothing was written.' };
    if(e === 'stop') return { ok: false, stop: true, id, wrote, note: `Stopped: you left Manage during the upload. ${id} is NOT ready (it stays "uploading", which the site refuses to play). Upload it again.` };
    if(!id) return { ok: false, id, note: `Could not read that file: ${String((e && e.message) || e)}. Nothing was uploaded.`, why: `could not read the file (${String((e && e.message) || e)})` };
    const at = k >= 0 && k < n ? ` at piece ${k + 1} of ${n}` : '';
    return { ok: false, id,
      note: `The upload of ${id} failed${at}: ${teacherSfWhy(e)}. It is NOT ready; the site will not play it. Upload it again.`,
      why: `${id} failed${at}: ${teacherSfWhy(e)}. It is NOT ready; upload it again` };
  }
}
async function teacherSfUpload(file){
  if(teacherSfBusy || !file) return;
  if(typeof teacherBsBusy !== 'undefined' && teacherBsBusy){ teacherSfNote = 'Wait for the built-song import to finish.'; teacherSfPaint(); return; }
  const pre = teacherSfSizeRefusal(file);
  if(pre){ teacherSfNote = pre.note; teacherSfPaint(); return; }
  teacherSfStart('upload');
  const r = await teacherSfUploadOne(file, line => { teacherSfProgress = line; teacherSfPaint(); }, null);
  if(r.ok) teacherSfForget(r.id);
  teacherSfEnd(r.note);
}
/* Many files: one at a time through teacherSfUploadOne, the same path as one file, so each is
   still taken only if it is exactly a file on the list. One progress line ("3 of 18: <file>"); a refused or
   failed file never stops the rest; leaving Manage does (the file being written stays "uploading", as with one
   upload, and the rest are not tried). The end names every file not uploaded and why. Verify new stays the
   teacher's click. `pre`: lines about what the drop left out (folders, files that are not .mp3). */
async function teacherSfUploadFiles(files, pre){
  if(teacherSfBusy || !files.length) return;
  if(typeof teacherBsBusy !== 'undefined' && teacherBsBusy){ teacherSfNote = 'Wait for the built-song import to finish.'; teacherSfPaint(); return; }
  teacherSfStart('upload');
  teacherSfWindowGuard(true);
  const N = files.length, seen = new Set(), refused = [];
  let good = 0, stop = null, stopAt = -1;
  try{
    for(let i = 0; i < N; i++){
      const name = String((files[i] && files[i].name) || 'a file');
      if(teacherView !== 'manage'){ stopAt = i; stop = { wrote: false }; break; }
      const head = `${i + 1} of ${N}: ${name}`;
      teacherSfProgress = head; teacherSfPaint();
      const r = await teacherSfUploadOne(files[i], line => { teacherSfProgress = `${head} (${line})`; teacherSfPaint(); }, seen);
      if(r.stop){ stopAt = i; stop = r; break; }
      if(r.ok){ good++; seen.add(r.id); teacherSfForget(r.id); }
      else refused.push(`${name}: ${r.why}`);
    }
  }catch(e){
    refused.push(`the batch stopped on an error: ${String((e && e.message) || e)}`);
  }finally{
    teacherSfWindowGuard(false);
  }
  const lines = pre.slice();
  if(stop){
    const left = N - stopAt;
    lines.push(`Stopped: you left Manage at file ${stopAt + 1} of ${N} (${String(files[stopAt].name || 'a file')}). ${good} of ${N} went up before that; ${left === 1 ? 'that file was' : `that file and the ${left - 1} after it were`} not uploaded.`
      + (stop.wrote && stop.id ? ` ${stop.id} is NOT ready (it stays "uploading", which the site refuses to play).` : '') + ' Drop them again.');
  } else {
    lines.push(`Uploaded ${good} of ${N} file${N === 1 ? '' : 's'}.${refused.length ? ` Not uploaded: ${refused.length} (listed below).` : ''}${good ? ' Press Verify new to read them back.' : ''}`);
  }
  teacherSfRefused = refused;   // shown under the note until the next action (teacherSfStart) or Refresh
  teacherSfEnd(lines.join('\n'));
}

/* ── Verify ── */
/* Reads one song back like a Chromebook. Resolves { ok, text, limit }. */
async function teacherSfVerifyOne(id){
  const entry = teacherSfEntry(id);
  if(!entry) return { ok: false, text: 'not on the site’s list: there is nothing to check it against' };
  await ensureDb();
  const hs = await db.collection('songFiles').doc(id).get();
  const h = hs.exists ? (hs.data() || {}) : null;
  if(!h) return { ok: false, text: 'not uploaded' };
  if(h.state !== 'ready') return { ok: false, text: 'the upload did not finish (state "uploading"); upload it again' };
  if(!teacherSfHeadMatches(h, entry)) return { ok: false, text: 'the stored file is not the one on the list (size, SHA-256 or piece count); upload it again' };
  try{ await songFileCount(db, songFileCost(entry.bytes)); }
  catch(e){
    if(e && e.code === 'limit') return { ok: false, limit: true, text: `not read: reading it (${teacherSfMb(songFileCost(entry.bytes))}) would pass this month's limit of ${teacherSfGiB(SONG_FILES_MONTH_LIMIT)}. Reset the count, or wait for next month` };
    throw e;
  }
  try{
    await songFileReadPieces(db, id, entry, f => { teacherSfProgress = `Verifying ${id}… ${Math.floor(f * 100)}%`; teacherSfPaint(); });
  }catch(e){
    if(e && (e.code === 'missing' || e.code === 'bad')) return { ok: false, text: String(e.message || e.code) };
    throw e;
  }
  return { ok: true, sig: teacherSfSig(h), text: `read back whole: ${teacherSfPiecesOf(entry.bytes)} pieces and the SHA-256 match the list` };
}
async function teacherSfVerifyIds(ids){
  if(teacherSfBusy) return;
  teacherSfStart('verify');
  let good = 0, done = 0, note = '';
  for(const id of ids){
    if(teacherView !== 'manage'){ note = 'Stopped: you left Manage.'; break; }
    teacherSfProgress = `Verifying ${id}…`; teacherSfPaint();
    let r;
    try{ r = await teacherSfVerifyOne(id); }
    catch(e){ r = { ok: false, text: 'could not read it: ' + teacherSfWhy(e) }; }
    teacherSfChecks.set(id, r);
    /* A pass is remembered in this browser; a real failure forgets it (a read the month's limit stopped is no verdict). */
    if(r.ok) teacherSfRemember(id, r.sig);
    else if(!r.limit) teacherSfUnremember(id);
    done++; if(r.ok) good++;
    if(r.limit){ note = 'Stopped: this month’s song-download limit.'; break; }
  }
  teacherSfEnd(`Verified ${good} of ${done} song file${done === 1 ? '' : 's'}${note ? '. ' + note : '.'}`);
}
function teacherSfVerify(id){ return teacherSfVerifyIds([id]); }
/* Re-check all: every song on the list (or a built song's) that is in the store, passed before or not. */
function teacherSfVerifyAll(){
  const ids = teacherSfVerifiable();
  if(!ids.length){ teacherSfNote = 'Nothing to verify: no song on the list is in the store.'; teacherSfPaint(); return; }
  return teacherSfVerifyIds(ids);
}
/* Verify new: only the songs with no pass for the file the store has now (teacherSfPassedAt). */
function teacherSfVerifyNew(){
  const all = teacherSfVerifiable();
  if(!all.length){ teacherSfNote = 'Nothing to verify: no song on the list is in the store.'; teacherSfPaint(); return; }
  const ids = teacherSfUnverified();
  if(!ids.length){ teacherSfNote = `Nothing new to verify: ${all.length === 1 ? 'the song file in the store' : `all ${all.length} song files in the store`} passed a check on this computer. Re-check all reads them again.`; teacherSfPaint(); return; }
  return teacherSfVerifyIds(ids);
}

/* ── Download one file to this computer ── */
/* A head the read can be checked against: 'ready', with a size the rules allow and a SHA-256. */
function teacherSfDownloadable(h){
  return !!(h && h.state === 'ready' && Number.isInteger(h.bytes) && h.bytes > 0 && h.bytes <= TEACHER_SF_MAX_BYTES && TEACHER_SF_SHA_RE.test(String(h.sha256 || '')));
}
/* The name the file is saved under: the head's file name, minus what a Mac, Windows or ChromeOS name cannot hold. */
function teacherSfSaveName(id, h){
  const ext = /\.pdf$/i.test(String((h && h.file) || '')) ? '.pdf' : '.mp3';
  const n = String((h && h.file) || '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '-').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 200);
  return n || id + ext;
}
function teacherSfSaveFile(name, blob){
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function teacherSfDownload(id){
  if(teacherSfOtherBusy() || !id) return;
  teacherSfStart('download');
  teacherSfProgress = `Downloading ${id}…`; teacherSfPaint();
  try{
    await ensureDb();
    const hs = await db.collection('songFiles').doc(id).get();
    const h = hs.exists ? (hs.data() || {}) : null;
    if(!h){ teacherSfEnd(`${id} was not downloaded: it is not in the store any more. Press Refresh.`); return; }
    if(!teacherSfDownloadable(h)){ teacherSfEnd(`${id} was not downloaded: its upload did not finish. Upload it again.`); return; }
    const expect = { bytes: h.bytes, sha256: h.sha256 };
    try{ await songFileCount(db, songFileCost(h.bytes)); }
    catch(e){
      if(e && e.code === 'limit'){ teacherSfEnd(`${id} was not downloaded: reading it (${teacherSfMb(songFileCost(h.bytes))}) would pass this month's limit of ${teacherSfGiB(SONG_FILES_MONTH_LIMIT)}. Reset the count, or wait for next month.`); return; }
      throw e;
    }
    let bytes;
    try{
      bytes = await songFileReadPieces(db, id, expect, f => { teacherSfProgress = `Downloading ${id}… ${Math.floor(f * 100)}%`; teacherSfPaint(); });
    }catch(e){
      if(e && (e.code === 'missing' || e.code === 'bad')){ teacherSfEnd(`${id} was not downloaded: the stored copy is damaged (${String(e.message || e.code)}). Upload it again.`); return; }
      throw e;
    }
    const name = teacherSfSaveName(id, h);
    const entry = teacherSfEntry(id);
    teacherSfSaveFile(name, new Blob([bytes], { type: songFileType({ file: name }) }));
    /* The same read as Verify, so a file that is the list's (or a built song's) has now passed one. */
    if(entry && teacherSfHeadMatches(h, entry)){
      const r = { ok: true, sig: teacherSfSig(h), text: `read back whole when downloaded: ${teacherSfPiecesOf(entry.bytes)} pieces and the SHA-256 match the list` };
      teacherSfChecks.set(id, r);
      teacherSfRemember(id, r.sig);
    }
    teacherSfEnd(`${name} downloaded (${teacherSfMb(h.bytes)}). Look in this computer's Downloads folder.`);
  }catch(e){
    teacherSfEnd(`${id} was not downloaded: ${teacherSfWhy(e)}.`);
  }
}

/* ── Delete one song ── */
/* Another write is running in this section or in Manage → Built songs (an Import uploads into the same store). */
function teacherSfOtherBusy(){ return !!teacherSfBusy || (typeof teacherBsBusy !== 'undefined' && !!teacherBsBusy); }
async function teacherSfDelete(id){
  if(teacherSfOtherBusy() || !id) return;
  /* Never the audio a built song plays (Manage → Built songs): the list of built songs is read fresh, and a file one
     of them uses is refused, naming the song. A list that cannot be read refuses too, except a REFUSED read (the
     BUILT SONGS rules not published yet: no built song can exist), which counts as no built songs. */
  if(typeof teacherBsAudioUsers === 'function'){
    let users;
    try{ users = await teacherBsAudioUsers(id); }
    catch(e){ teacherSfNote = `Nothing was deleted: could not check whether a built song plays ${id} (${teacherSfWhy(e)}).`; teacherSfPaint(); return; }
    if(users.length){ teacherSfNote = `Nothing was deleted: the built song "${users[0].title}"${users.length > 1 ? ` and ${users.length - 1} more` : ''} ${users[0].sheet ? `uses ${id} as its lyrics sheet. Remove the sheet on the song's Song builder page, or delete that song,` : `plays ${id}. Delete or re-import that song`} first.`; teacherSfPaint(); return; }
    if(teacherSfOtherBusy()) return;   // an Import or another action began during the read
  }
  /* A plain OK / Cancel. */
  if(!confirm(`Delete the song file "${id}" from the database? Its pieces and its entry go; the site cannot play it until it is uploaded again.`)) return;
  teacherSfStart('delete');
  teacherSfProgress = `Deleting ${id}…`; teacherSfPaint();
  try{
    await ensureDb();
    const ref = db.collection('songFiles').doc(id);
    const batch = db.batch();
    for(let j = 0; j < TEACHER_SF_MAX_PIECES; j++) batch.delete(ref.collection('pieces').doc(String(j)));
    batch.delete(ref);
    await batch.commit();
    teacherSfForget(id);
    if(teacherSfHeads) teacherSfHeads.delete(id);
    teacherSfEnd(`${id} deleted.`);
  }catch(e){
    teacherSfEnd(`Nothing was deleted: ${teacherSfWhy(e)}.`);
  }
}

/* ── Reset this month's count ── */
async function teacherSfReset(){
  if(teacherSfBusy) return;
  const month = songFileMonth();
  if(!confirm(`Set this month's count of song downloads (${month}) back to 0? Chromebooks that were refused a song can then download it again.`)) return;
  teacherSfStart('reset');
  try{
    await ensureDb();
    await db.collection('songFilesUsage').doc(month).set({ bytes: 0 });
    teacherSfUsed = 0;
    teacherSfEnd(`This month's count is back to 0.`);
  }catch(e){
    teacherSfEnd(`The count was not reset: ${teacherSfWhy(e)}.`);
  }
}
