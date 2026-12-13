/* ── Built songs: Manage → "Built songs" ─────────────────────────────────────────────────────────────────
   A Play Along song that lives in the class database instead of the code (app/builtsongs.js has the format,
   the validator and how every page merges them; firestore.rules "BUILT SONGS" the shape). Jonathan builds most
   songs in the Song builder (teacher-sb-*.js); a song the builder sends to Claude comes in here: Claude prepares
   two files with `tools/new-playalong.mjs` (the song file .json and its levelled .mp3), or the builder's Export
   gives the pair, and Jonathan imports them.

   WHAT IT SHOWS: one row per song on builtSongsMeta/list: its title, artist, length, edit number and the
   validator's verdict TODAY (builtSongCheck, the same function every student page runs: "passes", or the first
   reason it is refused and how many more), and Import.

   IMPORT. Jonathan drops (or picks) the song file (.json: { id, v, title, artist, audio, song }), its .mp3 and its
   sheet, all at once, on one box (teacherBsTakeFiles sorts them by their ending; the box names what it holds). The
   .mp3 is optional too (Jonathan, 2026-12-07: "upload one file only if that is all that is required"): with none
   picked the store must already hold the song file's audio, ready and matching, or the import is refused in one line
   ("Add its .mp3 too"), as for a lyrics sheet with no .pdf below; a song file alone re-imports a song whose files are
   already stored. Checked
   first, before anything is written (a refused file writes nothing and says why in one line):
     - the .json reads as one object with exactly those six fields, at most 1 MB;
     - builtSongCheck(id, doc) passes; its audio id is not on SONG_FILES (the tracked list wins); no other built
       song uses that audio id with other bytes; the list has room (at most 200 songs, the rules' cap);
     - the .mp3's size and SHA-256 are the file's `audio` entry, and its length (as this browser reads it) is
       within 0.5 s of audio.durationSec (when one is picked; with none, the stored audio's length must be, 2026-12-13).
   Then, in this order:
     1. the audio goes into songFiles/{audio.id} through the Song files writer (teacherSfPutFile in
        teacher-songfiles.js: head 'uploading', the pieces, stale pieces removed, head 'ready'), skipped when the
        store already holds that file, ready and matching;
     2. ONE transaction (as the Song builder's Publish): the audio's head read again (it must
        still be ready and match), builtSongs/{id} = { v, title, artist, audio, song, savedAt: the
        server's time } and builtSongsMeta/list with songs[id] a new EDIT number (what tells every page to fetch the
        song again; teacherBsNextVer: never one used before), every other entry kept, updatedAt the server's time; both
        land or neither does.
   A LYRICS SHEET (song.sheet): a song file that names one takes its .pdf in the same drop (optional; the
   builder's Export gives it). Checked before anything is written: the pdf's size and SHA-256 are song.sheet's, its id is
   not on SONG_FILES nor another song's with other bytes; with no pdf picked the store must already hold that sheet,
   ready and matching, or the import is refused in one line ("pick its .pdf"); a pdf picked for a song file that names
   none is refused too. The pdf goes up after the audio, through the same writer (durationSec 1), and its head is read
   again inside the transaction as the audio's is. Import does not check that the sheet follows the song (the Song
   builder's Lyrics sheet row does, teacher-sb-sheet.js; Claude's tools/built-song-check.mjs --sheet checks the file).
   Importing the same id again replaces that song; a Song builder draft of it saved before is then stale and is
   rebuilt from the import when it is next opened (teacherSbImported, teacher-sb-publish.js). One import
   at a time (and never during a Song files action). Leaving Manage stops it before its next write; a stop or a
   failure after step 1 leaves the audio stored and the song and the list as they were, and says so.
   Students see it on their next sign-in or tab return (app/start.js); this console's own Songs view at once
   (builtSongsSync()).

   NOT HERE: Publish, Edit, Unpublish, Delete and Export are the Song builder's (teacher-sb-publish.js),
   which writes builtSongs/{id} and builtSongsMeta/list as Import does (both in one transaction, with the
   draft itself in Publish's; the list first when a song comes off). An imported song shows there as a published song
   with no draft: Edit and Unpublish rebuild one from it, and Delete and Export work on it. Hidden in the Songs view
   (config/class.hiddenActivities, the existing writer) still takes any built song off students' pages. A built
   song is never moved to Class activities (teacher-songs.js shows no such button for an 'sb-' id).

   WRITES go only to songFiles/{id} and its pieces (through teacher-songfiles.js), builtSongs/{id} and
   builtSongsMeta/list: never progress/{uid}, never config/class. tools/song-files-console-sim.mjs runs this
   file against a stub Firestore that checks every write against the rules' shape.

   SAFETY. Every value read from a file or the store (a title, an artist, an id, a reason) is escaped where it is
   drawn; buttons carry nothing but data-* and one delegated listener acts on them. A read that started before a
   newer read, or before this section's write ended, never paints (teacherBsReadGen / teacherBsOpGen), and
   nothing paints once the teacher has left Manage. English only, like the rest of the console. */
const TEACHER_BS_MAX_JSON = 1000000;
/* A song's EDIT number on builtSongsMeta/list: the whole seconds since 2026-01-01
   (UTC) when it is written, and always past the number before it. A Chromebook keeps a song by this number
   (app/builtsongs.js), so a number used twice (a Delete, then an Import of the same id; an Unpublish in one tab and a
   Publish from another) would leave it showing the old song. bsListOf takes numbers up to 1e9: until the year 2057.
   Shared by Import here and the Song builder's Publish (teacher-sb-publish.js). Shown as the time it was made. */
const TEACHER_BS_VER_T0 = Date.UTC(2026, 0, 1);
function teacherBsNextVer(prev){ return Math.max((Number(prev) || 0) + 1, Math.floor((Date.now() - TEACHER_BS_VER_T0) / 1000)); }
function teacherBsVerText(v){
  v = Number(v);
  if(!(v >= 1e6)) return 'edit ' + v;            // a number from before 2026-11-16 (1, 2, 3 …)
  return 'edit of ' + new Date(TEACHER_BS_VER_T0 + v * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
let teacherBsSongs = null;     // Map id -> { ver, doc } read from the store (doc null: the list names it, the doc is missing); null = not read
let teacherBsReadErr = '';
let teacherBsDenied = false;   // the last read of the list was refused: the BUILT SONGS rules are not published yet
let teacherBsReadAt = 0;
let teacherBsReadGen = 0;
let teacherBsOpGen = 0;
let teacherBsBusy = '';        // '' | 'import'
let teacherBsProgress = '';
let teacherBsNote = '';
const teacherBsPicked = { json: null, mp3: null, pdf: null };

/* app/quicksongs.js's two tests of a built song doc (a QUICK SONG; one with the no-recording mark, which names no
   file), for the console parts. A page whose app parts are older than this console part has no quick songs: false. */
function teacherQsDoc(d){ return typeof qsIsQuickDoc === 'function' && qsIsQuickDoc(d); }
function teacherQsNoRec(d){ return typeof qsDocNoRec === 'function' && qsDocNoRec(d); }

/* The built song whose audio (or lyrics sheet, song.sheet: sheet true) is `audioId`, for the Song files rows:
   { title, entry, sheet } or null. A sheet's entry is the one the site checks it against (app/builtsongs.js). */
function teacherBsAudioOwner(audioId){
  if(!teacherBsSongs) return null;
  for(const [, s] of teacherBsSongs){
    if(teacherQsNoRec(s.doc)) continue;   // a quick song with no recording names no file (QS_NO_REC, app/quicksongs.js)
    const a = s.doc && s.doc.audio, sh = s.doc && s.doc.song && s.doc.song.sheet;
    if(a && a.id === audioId && typeof a.bytes === 'number' && typeof a.sha256 === 'string')
      return { title: String(s.doc.title || ''), artist: String(s.doc.artist || ''), sheet: false, entry: { file: audioId + '.mp3', bytes: a.bytes, sha256: a.sha256, durationSec: a.durationSec } };
    if(sh && typeof sh === 'object' && sh.id === audioId && typeof sh.bytes === 'number' && typeof sh.sha256 === 'string')
      return { title: String(s.doc.title || ''), artist: String(s.doc.artist || ''), sheet: true, entry: { file: audioId + '.pdf', bytes: sh.bytes, sha256: sh.sha256, durationSec: 1 } };
  }
  return null;
}
/* Every song on the list whose audio or lyrics sheet (sheet: true) is `audioId`, read fresh from the store (Song files'
   Delete asks this, and the Song builder before it deletes a recording or a sheet nothing should name any more). */
async function teacherBsAudioUsers(audioId){
  await ensureDb();
  /* The list refused (the BUILT SONGS rules not published yet): no built song can exist, since nobody can write
     one either, so no file is in use (Delete works before the paste too). Any other failure throws. */
  let meta;
  try{ meta = await db.collection('builtSongsMeta').doc('list').get(); }
  catch(e){ if(e && e.code === 'permission-denied') return []; throw e; }
  const ids = Object.keys(bsListOf(meta.exists ? meta.data() : null));
  const out = [];
  for(const id of ids){
    const snap = await db.collection('builtSongs').doc(id).get();
    const d = snap.exists ? snap.data() || {} : null;
    if(d && teacherQsNoRec(d)) continue;   // a quick song's no-recording mark is no file (app/quicksongs.js)
    if(d && d.audio && d.audio.id === audioId) out.push({ id, title: String(d.title || id), sheet: false });
    else if(d && d.song && d.song.sheet && d.song.sheet.id === audioId) out.push({ id, title: String(d.title || id), sheet: true });
  }
  return out;
}
function teacherBsVerdict(id, s){
  if(!s.doc) return { ok: false, text: 'the list names it, but its song is not in the database' };
  const why = builtSongCheck(id, s.doc);
  const a = s.doc.audio || {};
  /* A quick song with no recording has no file to clash (app/quicksongs.js); the page leaves it out of the tests too (bsKeep). */
  if(!why.length && teacherQsNoRec(s.doc)) return { ok: true, text: 'passes today’s checks' };
  if(!why.length && typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, a.id)) why.push(`its audio id ${a.id} is on the site's list of song files (the list wins)`);
  if(!why.length && teacherBsSongs) for(const [oid, o] of teacherBsSongs){
    if(oid < id && o.doc && !teacherQsNoRec(o.doc) && o.doc.audio && o.doc.audio.id === a.id && o.doc.audio.sha256 !== a.sha256){ why.push(`its audio id ${a.id} is ${oid}'s, with other bytes`); break; }
  }
  return why.length ? { ok: false, text: why[0] + (why.length > 1 ? ` (and ${why.length - 1} more)` : '') } : { ok: true, text: 'passes today’s checks' };
}
function teacherBsRowHtml(id){
  const s = teacherBsSongs.get(id), d = s.doc || {}, v = teacherBsVerdict(id, s);
  return `<tr><td>${escHtml(String(d.title == null ? '—' : d.title))}</td><td>${escHtml(String(d.artist || ''))}</td>`
    + `<td>${teacherQsNoRec(d) ? '<span title="A chord sheet with no recording">—</span>' : escHtml(teacherSfLen(d.audio && d.audio.durationSec))}</td><td>${d.song && d.song.sheet ? '<span title="Has a lyrics sheet: its card has a Chords / Lyrics switch">✓</span>' : '—'}</td><td>${escHtml(teacherBsVerText(s.ver))}</td><td>${escHtml(id)}</td>`
    + `<td>${v.ok ? '✓ ' : '✗ '}${escHtml(v.text)}</td>`
    + `<td><button type="button" class="tg-seg-btn t-act-danger" data-tbs-act="delete" data-tbs-id="${escAttr(id)}"${teacherBsBusy ? ' disabled' : ''} aria-label="Delete ${escAttr(String(d.title == null ? id : d.title))}">Delete…</button></td></tr>`;
}
/* Delete… on a row: the Song builder's own Delete… (sbDeleteSong, teacher-sb-publish.js: the typed title, one
   transaction, the recording and lyrics sheet deleted when no other song plays them). The row opens the Song builder on
   the song first, so the dialog shows over the song it deletes. */
let teacherBsDelGen = 0;
async function teacherBsDeleteVia(id){
  const gen = ++teacherBsDelGen;
  setTeacherView('songbuilder');
  for(let i = 0; i < 100; i++){
    if(gen !== teacherBsDelGen || teacherView !== 'songbuilder') return;
    if(typeof sbPublished !== 'undefined' && sbPublished && sbDrafts && !sbBusy) break;
    await new Promise(r => setTimeout(r, 100));
  }
  if(gen !== teacherBsDelGen || teacherView !== 'songbuilder' || typeof sbOpen !== 'function') return;
  if(!(sbPublished && sbPublished.has(id))){ sbNote = `Nothing was deleted: the song ${id} is not on the Songs page list any more (Refresh to see what is there).`; teacherSbPaint(); return; }
  sbOpen(id);
  await new Promise(r => setTimeout(r, 150));   // the song's page is drawn behind the dialog
  if(gen === teacherBsDelGen && teacherView === 'songbuilder' && sbSel === id) sbDeleteSong();
}
function teacherBsBlockHtml(){
  const busy = !!teacherBsBusy, off = busy ? ' disabled' : '';
  const ids = teacherBsSongs ? [...teacherBsSongs.keys()].sort() : [];
  let html = `<div class="tg-class"><div class="tg-class-lbl">Import a song</div>
      <span style="font-size:0.8125rem;color:var(--text2)">${teacherBsSongs ? `${ids.length} on the Songs page list` : 'Not read yet.'}</span>
      <button type="button" class="tg-seg-btn" data-tbs-act="refresh"${off}>Refresh</button></div>`;
  const lines = [teacherBsReadErr, teacherBsProgress, teacherBsNote].filter(Boolean);
  if(lines.length) html += `<div class="tg-note" role="status">${lines.map(l => `<b>${escHtml(l)}</b>`).join('<br>')}</div>`;
  html += `<div class="tg-note">Play Along songs kept in the class database: every student sees them under Songs → More Play Along songs, with no code push. Import takes a song file (.json) and its .mp3 that Claude prepared (the .mp3 only when the database does not have it yet); importing the same song again replaces it. The Song builder publishes, unpublishes and deletes them (Delete… on a row opens it there); Hidden in the Songs view takes one off students' pages.</div>
      <div class="tbs-drop" data-tbs-drop>
        <div class="tbs-drop-msg">Drop the song's files here, all at once: the song file (.json), plus its .mp3 and its lyrics sheet (.pdf) only if the database does not have them yet. A song file alone is enough when it does.</div>
        <input type="file" multiple accept=".json,.mp3,.pdf,application/json,audio/mpeg,application/pdf" data-tbs-file="all" aria-label="Pick the song's files"${off}>
        <div class="tbs-held">${teacherBsHeldHtml()}</div>
        <button type="button" class="tg-seg-btn" data-tbs-act="import"${busy || !teacherBsPicked.json ? ' disabled' : ''}>Import</button>
        <button type="button" class="tg-seg-btn" data-tbs-act="clear"${busy || !(teacherBsPicked.json || teacherBsPicked.mp3 || teacherBsPicked.pdf) ? ' disabled' : ''}>Clear</button></div>`;
  if(!teacherBsSongs) return html;
  if(!ids.length) return html + '<div class="t-loading">No built songs yet.</div>';
  return html + `<div class="tg-grid-wrap"><table class="tg-table"><thead><tr><th>Title</th><th>Artist</th><th>Length</th><th>Lyrics</th><th>Edit</th><th>Id</th><th>Check</th><th></th></tr></thead>`
    + `<tbody>${ids.map(teacherBsRowHtml).join('')}</tbody></table></div>`;
}
function teacherBsPaint(){
  if(teacherView !== 'manage') return;
  const el = document.getElementById('t-builtsongs-block');
  if(!el) return;
  el.innerHTML = teacherBsBlockHtml();
  if(!el.dataset.bound){
    el.dataset.bound = '1';
    el.addEventListener('click', teacherBsClick);
    el.addEventListener('change', teacherBsChange);
    el.addEventListener('dragenter', teacherBsDragOver);
    el.addEventListener('dragover', teacherBsDragOver);
    el.addEventListener('dragleave', teacherBsDragLeave);
    el.addEventListener('drop', teacherBsDrop);
  }
}
/* ── The files held for Import (one drop or pick takes them all) ──
   The box always names what it holds, and a repaint draws the names again: Import never takes a file the screen does
   not show. */
function teacherBsKind(f){
  const m = /\.(json|mp3|pdf)$/i.exec(String((f && f.name) || ''));
  return m ? m[1].toLowerCase() : '';
}
function teacherBsHeldHtml(){
  return [['json', 'Song file'], ['mp3', 'Audio'], ['pdf', 'Lyrics sheet']].map(([k, label]) => {
    const f = teacherBsPicked[k];
    return `<div>${label}: ${f ? `<b>✓ ${escHtml(String(f.name || ''))}</b>` : k === 'json' ? 'not added yet' : 'none (the one in the database, if it is there)'}</div>`;
  }).join('');
}
function teacherBsClearPicked(){ teacherBsPicked.json = teacherBsPicked.mp3 = teacherBsPicked.pdf = null; }
/* Dropped or picked files, sorted by their ending. Two of one kind: none is taken (which song's?). A song file and an
   mp3 together are a new set and replace everything held; anything less adds to it or replaces its own kind. */
function teacherBsTakeFiles(files){
  if(teacherView !== 'manage' || teacherBsBusy || !files.length) return;
  const got = { json: [], mp3: [], pdf: [] }, other = [];
  for(const f of files){ const k = teacherBsKind(f); if(k) got[k].push(f); else other.push(String((f && f.name) || '?')); }
  const twice = Object.keys(got).filter(k => got[k].length > 1);
  if(twice.length){
    teacherBsNote = `Nothing was added: more than one .${twice.join(' and more than one .')} at once. Drop one song's files only.`;
    teacherBsPaint();
    return;
  }
  if(got.json.length && got.mp3.length) teacherBsClearPicked();
  for(const k of Object.keys(got)) if(got[k].length) teacherBsPicked[k] = got[k][0];
  teacherBsNote = other.length ? `Left out (not .json, .mp3 or .pdf): ${other.slice(0, 4).join(', ')}${other.length > 4 ? ' and more' : ''}.` : '';
  teacherBsPaint();
}
function teacherBsZoneOf(e){ return e && e.target && e.target.closest ? e.target.closest('[data-tbs-drop]') : null; }
/* While files are over the box (or dropped on it) the page takes them, so the browser does not open one in this tab. */
function teacherBsDragOver(e){
  const z = teacherSfIsFileDrag(e) && teacherBsZoneOf(e);
  if(!z) return;
  e.preventDefault();
  if(z.classList) z.classList.toggle('tbs-drop-over', true);
}
function teacherBsDragLeave(e){
  const z = teacherBsZoneOf(e);
  if(!z || (e.relatedTarget && z.contains && z.contains(e.relatedTarget))) return;   // moved onto a child of the box
  if(z.classList) z.classList.toggle('tbs-drop-over', false);
}
function teacherBsDrop(e){
  const z = teacherSfIsFileDrag(e) && teacherBsZoneOf(e);
  if(!z) return;
  e.preventDefault();
  if(z.classList) z.classList.toggle('tbs-drop-over', false);
  teacherBsTakeFiles(Array.from(e.dataTransfer.files || []));
}
/* Called by renderTeacherManage after it draws: paints from memory, and reads again when that is over 15 s old. */
function teacherBuiltSongsMount(){
  if(!document.getElementById('t-builtsongs-block')) return;
  teacherBsPaint();
  if(!teacherBsBusy && Date.now() - teacherBsReadAt > 15000) teacherBsLoad();
}
/* The app's merge finished (app/builtsongs.js bsRepaint): the Song files rows name a built song's audio. */
function teacherBsOnMerged(){ if(teacherView === 'manage' && typeof teacherSfPaint === 'function') teacherSfPaint(); }
async function teacherBsLoad(){
  const gen = ++teacherBsReadGen, op = teacherBsOpGen;
  let songs = null, err = '', denied = false;
  try{
    await ensureDb();
    const meta = await db.collection('builtSongsMeta').doc('list').get();
    const list = bsListOf(meta.exists ? meta.data() : null);
    songs = new Map();
    await Promise.all(Object.keys(list).map(async id => {
      const snap = await db.collection('builtSongs').doc(id).get();
      const d = snap.exists ? Object.assign({}, snap.data()) : null;
      if(d) delete d.savedAt;
      songs.set(id, { ver: list[id], doc: d });
    }));
  }catch(e){
    denied = !!(e && e.code === 'permission-denied');
    err = denied
      ? 'Built songs are not switched on yet: their rules are not published (firestore.rules, "BUILT SONGS").'
      : 'Could not read the built songs. Check your connection and press Refresh.';
  }
  if(gen !== teacherBsReadGen) return;                        // a newer read owns the section
  if(teacherBsBusy) return;                                   // the import's end reads again
  if(op !== teacherBsOpGen){ teacherBsLoad(); return; }       // overlapped a write: read again
  teacherBsReadAt = Date.now();
  teacherBsReadErr = err;
  teacherBsDenied = denied;
  if(!err) teacherBsSongs = songs;
  teacherBsPaint();
  if(typeof teacherSfPaint === 'function') teacherSfPaint();  // the Song files rows name each built song's audio
}
function teacherBsClick(e){
  if(teacherView !== 'manage') return;
  const b = e.target && e.target.closest ? e.target.closest('[data-tbs-act]') : null;
  if(!b || b.disabled || teacherBsBusy) return;
  const act = b.dataset.tbsAct;
  if(act === 'refresh'){ teacherBsNote = ''; teacherBsLoad(); return; }
  if(act === 'clear'){ teacherBsClearPicked(); teacherBsNote = ''; teacherBsPaint(); return; }
  if(act === 'import') teacherBsImport(teacherBsPicked.json, teacherBsPicked.mp3, teacherBsPicked.pdf);
  if(act === 'delete' && b.dataset.tbsId) teacherBsDeleteVia(b.dataset.tbsId);
}
function teacherBsChange(e){
  const inp = e.target && e.target.closest ? e.target.closest('[data-tbs-file]') : null;
  if(!inp || teacherView !== 'manage') return;
  teacherBsTakeFiles(Array.from(inp.files || []));
}
function teacherBsStart(){ teacherBsBusy = 'import'; teacherBsOpGen++; teacherBsNote = ''; teacherBsProgress = ''; teacherBsPaint(); }
function teacherBsEnd(note){
  teacherBsBusy = ''; teacherBsOpGen++; teacherBsProgress = ''; teacherBsNote = note;
  teacherBsPaint();
  if(teacherView === 'manage'){
    teacherBsLoad();
    if(typeof teacherSfLoad === 'function' && !teacherSfBusy) teacherSfLoad();   // Song files shows the audio it may have stored
  }
}
/* Two lengths a refusal compares, as m:ss; with the tenths too when the two read the same (stored 124.6 s and 125.2 s
   are both 2:05, refused at 0.5 s apart: 2026-12-13 review R4-8). */
function teacherBsTwoLens(a, b){
  const x = teacherSfLen(a), y = teacherSfLen(b);
  return x === y && x !== '—' ? [`${x} (${Number(a).toFixed(1)} s)`, `${y} (${Number(b).toFixed(1)} s)`] : [x, y];
}
/* A file refused before anything is written: one line, nothing else. */
function teacherBsRefuse(line){ teacherBsNote = 'Nothing was imported: ' + line; teacherBsPaint(); }

/* ── Import ── */
async function teacherBsImport(jsonFile, mp3File, pdfFile){
  if(teacherBsBusy || !jsonFile) return;
  if(typeof teacherSfBusy !== 'undefined' && teacherSfBusy){ teacherBsRefuse('a Song files action is still running. Try again when it ends.'); return; }
  /* Before the BUILT SONGS rules are published the song could not be saved, and its audio would be left stored
     with no song: refused up front, nothing written. */
  if(teacherBsDenied){ teacherBsRefuse('built songs are not switched on yet: their rules are not published (firestore.rules, "BUILT SONGS"). Nothing was uploaded.'); return; }
  if(!(jsonFile.size > 0) || jsonFile.size > TEACHER_BS_MAX_JSON){ teacherBsRefuse('the song file is empty or over 1 MB.'); return; }
  let f;
  try{ f = JSON.parse(await jsonFile.text()); }catch(e){ teacherBsRefuse('the song file is not JSON (' + String((e && e.message) || e).slice(0, 80) + ').'); return; }
  if(!f || typeof f !== 'object' || Array.isArray(f)){ teacherBsRefuse('the song file is not one JSON object.'); return; }
  const extra = Object.keys(f).filter(k => !['id', 'v', 'title', 'artist', 'audio', 'song'].includes(k));
  if(extra.length){ teacherBsRefuse(`the song file has field(s) a song does not take: ${extra.slice(0, 4).join(', ')}.`); return; }
  const id = f.id, doc = { v: f.v, title: f.title, artist: f.artist, audio: f.audio, song: f.song };
  /* A quick song (song.kind 'sheet', app/quicksongs.js) is not imported here: it will be made on its own page. */
  if(teacherQsDoc(doc)){ teacherBsRefuse('this is a chord sheet (typed as text). Import takes Play Along songs only.'); return; }
  const why = builtSongCheck(id, doc);
  if(why.length){ teacherBsRefuse(why[0] + (why.length > 1 ? ` (and ${why.length - 1} more)` : '') + '.'); return; }
  const a = doc.audio;
  if(typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, a.id)){ teacherBsRefuse(`its audio id ${a.id} is on the site's list of song files.`); return; }
  if(teacherBsSongs) for(const [oid, o] of teacherBsSongs){
    if(oid !== id && o.doc && o.doc.audio && o.doc.audio.id === a.id && o.doc.audio.sha256 !== a.sha256){ teacherBsRefuse(`its audio id ${a.id} is already ${oid}'s, with other bytes.`); return; }
  }
  if(teacherBsSongs && !teacherBsSongs.has(id) && teacherBsSongs.size >= BS_MAX_SONGS){ teacherBsRefuse(`the list already holds ${BS_MAX_SONGS} songs, the most it can.`); return; }
  if(mp3File && mp3File.size !== a.bytes){ teacherBsRefuse(`the .mp3 is ${Number(mp3File.size).toLocaleString('en-US')} bytes; the song file says ${a.bytes.toLocaleString('en-US')}. Is it the .mp3 that came with it?`); return; }
  /* Its lyrics sheet (see the header): the pdf picked must be song.sheet's; none picked, the store must hold it. */
  const sh = doc.song.sheet && typeof doc.song.sheet === 'object' ? doc.song.sheet : null;
  if(pdfFile && !sh){ teacherBsRefuse('a .pdf was picked, but the song file names no lyrics sheet. Press Clear and add the files without it, or add the song file that names it.'); return; }
  if(sh){
    if(typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, sh.id)){ teacherBsRefuse(`its lyrics sheet id ${sh.id} is on the site's list of song files.`); return; }
    if(teacherBsSongs) for(const [oid, o] of teacherBsSongs){
      const os = o.doc && o.doc.song && o.doc.song.sheet;
      if(oid !== id && os && os.id === sh.id && os.sha256 !== sh.sha256){ teacherBsRefuse(`its lyrics sheet id ${sh.id} is already ${oid}'s, with other bytes.`); return; }
    }
    if(pdfFile && pdfFile.size !== sh.bytes){ teacherBsRefuse(`the .pdf is ${Number(pdfFile.size).toLocaleString('en-US')} bytes; the song file's lyrics sheet is ${sh.bytes.toLocaleString('en-US')}. Is it the .pdf that came with it?`); return; }
  }
  teacherBsStart();
  teacherBsProgress = mp3File ? 'Reading the .mp3…' : 'Checking the audio in the database…'; teacherBsPaint();
  const stopped = () => teacherView !== 'manage';
  const w = { stopped, wrote: false, k: -1, n: 0, progress: line => { teacherBsProgress = line; teacherBsPaint(); } };
  let step = 'audio';
  try{
    /* No .mp3 picked (Jonathan, 2026-12-07: "upload one file only if that is all that is required"): the store must
       already hold the song file's audio, ready and matching (checked below, as a lyrics sheet with no .pdf is). */
    let buf = null;
    if(mp3File){
      buf = new Uint8Array(await mp3File.arrayBuffer());
      const sha = sfHex(await crypto.subtle.digest('SHA-256', buf));
      if(sha !== a.sha256){ teacherBsEnd(`Nothing was imported: the .mp3's SHA-256 (${sha.slice(0, 12)}…) is not the song file's. Is it the .mp3 that came with it?`); return; }
      const dur = await teacherSfDuration(mp3File);
      const lens = teacherBsTwoLens(dur, a.durationSec);
      if(dur == null || Math.abs(dur - a.durationSec) > 0.5){ teacherBsEnd(`Nothing was imported: this browser reads the .mp3 as ${dur == null ? 'no length at all' : lens[0]}, the song file says ${lens[1]}.`); return; }
    }
    const entry = { file: a.id + '.mp3', bytes: a.bytes, sha256: a.sha256 };
    const sentry = sh ? { file: sh.id + '.pdf', bytes: sh.bytes, sha256: sh.sha256 } : null;
    let pbuf = null;
    if(pdfFile){
      pbuf = new Uint8Array(await pdfFile.arrayBuffer());
      const psha = sfHex(await crypto.subtle.digest('SHA-256', pbuf));
      if(psha !== sh.sha256){ teacherBsEnd(`Nothing was imported: the .pdf's SHA-256 (${psha.slice(0, 12)}…) is not the song file's lyrics sheet. Is it the .pdf that came with it?`); return; }
    }
    await ensureDb();
    if(stopped()) throw 'stop';
    let sheetStored = false;
    if(sh){
      const ss = await db.collection('songFiles').doc(sh.id).get();
      sheetStored = teacherSfHeadMatches(ss.exists ? ss.data() || {} : null, sentry);
      if(!sheetStored && !pbuf){ teacherBsEnd(`Nothing was imported: the song file names a lyrics sheet (${sh.id}) that is not in the database. Add its .pdf too.`); return; }
    }
    const hs = await db.collection('songFiles').doc(a.id).get();
    const h = hs.exists ? hs.data() || {} : null;
    if(!teacherSfHeadMatches(h, entry)){
      if(!buf){ teacherBsEnd(`Nothing was imported: the song's audio (${a.id}) is not in the database. Add its .mp3 too.`); return; }
      await teacherSfPutFile(a.id, entry, buf, Math.round(a.durationSec * 100) / 100, w);
    }else if(!buf && typeof h.durationSec === 'number' && Math.abs(h.durationSec - a.durationSec) > 0.5){
      /* No .mp3 to read, so the stored audio's length stands in for the browser's reading (the same 0.5 s as above). */
      const lens = teacherBsTwoLens(h.durationSec, a.durationSec);
      teacherBsEnd(`Nothing was imported: the audio in the database (${a.id}) is ${lens[0]} long, the song file says ${lens[1]}. Is it the song file that goes with that audio?`); return;
    }
    if(sh && !sheetStored){ step = 'sheet'; await teacherSfPutFile(sh.id, sentry, pbuf, 1, w); }
    step = 'song';
    if(stopped()) throw 'stop';
    teacherBsProgress = `Saving ${doc.title}…`; teacherBsPaint();
    /* The song and the list in ONE transaction (as the Song builder's Publish): both land or neither does,
       so a song already on the Songs page is never replaced under its old edit number. The audio's head is read again
       INSIDE it (as Publish): a Delete in another tab that removes the audio before this commits makes
       Firestore run it again, which then finds it gone and writes nothing (the read above, before the upload, could
       leave the song listed with no audio). */
    const ref = db.collection('builtSongsMeta').doc('list');
    let ver = 0;
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref), hs2 = await tx.get(db.collection('songFiles').doc(a.id));
      if(!teacherSfHeadMatches(hs2.exists ? hs2.data() || {} : null, entry)) throw { audioGone: true };
      if(sh){ const ss2 = await tx.get(db.collection('songFiles').doc(sh.id)); if(!teacherSfHeadMatches(ss2.exists ? ss2.data() || {} : null, sentry)) throw { audioGone: true }; }
      const songs = bsListOf(snap.exists ? snap.data() : null);
      ver = teacherBsNextVer(songs[id]);
      songs[id] = ver;
      tx.set(db.collection('builtSongs').doc(id), { v: doc.v, title: doc.title, artist: doc.artist, audio: a, song: doc.song, savedAt: firebase.firestore.FieldValue.serverTimestamp() });
      tx.set(ref, { songs, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    });
    /* The Song builder's copy of this song, and a draft of it saved before this Import. */
    if(typeof teacherSbImported === 'function') teacherSbImported(id, doc, ver);
    teacherBsPicked.json = teacherBsPicked.mp3 = teacherBsPicked.pdf = null;
    teacherBsEnd(`Imported "${doc.title}" (${teacherBsVerText(ver)}). Students see it under Songs → More Play Along songs on their next sign-in or when they come back to the tab.`);
    if(typeof builtSongsSync === 'function') builtSongsSync();
  }catch(e){
    if(e && e.shape){ teacherBsEnd(`Nothing was imported: ${e.shape}.`); return; }
    if(e && e.audioGone){ teacherBsEnd('The import failed: the audio or the lyrics sheet in the database was deleted or changed while the song was being saved (in another tab). The song and the Songs page list were not changed, so students have what they had before. Import again.'); return; }
    const where = step === 'audio'
      ? (w.wrote ? ` The audio is NOT ready (its upload stopped${w.k >= 0 && w.k < w.n ? ` at piece ${w.k + 1} of ${w.n}` : ''}); the song was not added.` : ' Nothing was written.')
      : step === 'sheet' ? ' The audio is stored; the lyrics sheet is NOT ready (its upload stopped); the song was not added.'
      : ' The audio is stored; the song and the Songs page list were not changed, so students have what they had before. Import again.';
    if(e === 'stop'){ teacherBsEnd('Stopped: you left Manage.' + where); return; }
    teacherBsEnd(`The import failed: ${typeof teacherSfWhy === 'function' ? teacherSfWhy(e) : String((e && (e.code || e.message)) || e)}.${where}`);
  }
}
