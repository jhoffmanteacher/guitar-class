/* ── Firestore ── */
/* Did we actually read this student's doc? A failed read leaves every local
   store empty — which is indistinguishable from a brand-new student unless we
   say so. Two things key off this flag, because "empty" means "unknown", not
   "nothing there": the sequential gate stops locking (their real work is on the
   server, and a blocked school network must not wall them out of sets they
   finished weeks ago), and the derived save categories are held back so a
   session started from a blank slate can't overwrite the real record. */
let progressLoadFailed = false;
/* Was a failed read REFUSED by the rules (permission-denied), not lost to the
   network? Set by the two boot reads below and read only by
   accessRefusedAtBoot() (app/boot.js), which turns a refusal into the access
   screen for an account that is not @seq.org. Nothing here
   changes what is read, written, or when. */
let progressLoadDenied = false;
let classConfigLoadDenied = false;

/* ── Module 4/5 swap: one-time move of saved progress (2026-10-12) ─────────
   On 2026-10-12 Modules 4 and 5 traded places (Open Chords is Module 4,
   Pentatonic is Module 5) and every id moved WITH its content: what was
   m4w1 is now m5w1, mr4-* is now mr5-*, the chords-m5 deck is chords-m4,
   and the Journey pages' Layers 4 and 5 traded places. Set numbers and the
   step/section positions inside each set did not change. Work saved under
   the OLD ids (ticked steps, typed and graded answers, lastSet, game skill
   records, Journey "I'm ready" ticks) would otherwise attach to the other
   module's lessons. The console cannot write progress/{uid}
   (firestore.rules: owner only), so each student's own browser moves its
   own doc, once.

   One rule every writer keeps: a doc WITHOUT migrations.swap45 holds only
   OLD-numbered data; a doc WITH it holds only NEW-numbered data.
     - loadProgress() remaps an unmarked doc in memory (swap45OnLoad) before
       anything renders, and starts swap45Commit() straight away — the
       moved fields plus the marker, or the marker alone when nothing moves.
       One marker write per student, once. A failed read commits nothing.
     - flushSave() awaits swap45Commit() before its own write, so no
       new-numbered key can merge into an unmarked doc (the next load would
       swap it the wrong way) even when the load-time commit failed. A
       student with no doc yet gets it created already marked by that first
       save; loading writes nothing for them. Every save carries the marker
       too, so a page still open after the teacher's Delete re-creates the
       doc marked. So do the usage counts' toolOpens write
       (flushToolOpens, the end of this file) and the Songs page's star
       (songFavWrite, Song favorites at the very end), but only once this
       page knows the stored doc is marked (swap45Done): a tool tap is the
       likeliest write after a Delete. The two other writes
       that can create a doc, the Songs row's songOpens +1 (app/explore.js)
       and Hear It First's trainer field, do not: what they create holds no
       Module 4/5 key, so the next load marks it with nothing to move, and
       either can land on an unmarked doc that is still old-numbered (after a
       Delete, a Journey tick written to the doc one of them re-created goes
       in as the old layer, and this page's next save marks it as it is).
     - swap45Commit() is a transaction: it re-reads the doc, does nothing if
       another tab already marked it, and otherwise REPLACES each affected
       field with its remapped copy and sets the marker in the same write.
       update() with a whole map replaces the field; set({merge:true}) would
       merge the old keys back in.
     - A failed commit leaves the stored doc unmarked and unchanged. Memory
       stays remapped, every save retries the commit first (and fails, and
       retries, like any failed save), and the next load starts again from
       the same stored doc — nothing is lost and nothing swaps twice.
     - tabs/journey.js writes songReady in the doc's own numbering, and
       teacher.js remaps unmarked docs for display only.
   swap45MapId is its own inverse, so the data alone cannot say which
   numbering a doc is in — only the marker does. The one assumption: every
   Module 4/5 key in an unmarked doc was saved BEFORE the swap went live
   (pushed 2026-10-12 14:53 PDT). Work the swap build saved between then
   and this move shipping is already new-numbered and would be swapped the
   wrong way; the docs' update times are the way to check. And one gap no
   client can close: a tab still running a build from before this one,
   holding the doc as it was before the move, merges its old-numbered maps
   back into the marked doc on its next save (CLAUDE.md, the swap section).

   Safe to remove once every doc holding Module 4/5 data or Layer 4/5 ticks
   carries migrations.swap45, or after the school year resets progress
   (summer reset). Remove the flushSave gate, the teacher.js display remap
   and the journey.js swap45 block with it. */
function swap45MapId(id){
  if(typeof id !== 'string') return id;
  const flip = d => d === '4' ? '5' : '4';
  let m = /^(practice-)?m([45])w\d/.exec(id);           // m4w1-b-sec0-1, m5w2-s3, practice-m4w1-s3, m4w1
  if(m){ const p = m[1] || ''; return p + 'm' + flip(m[2]) + id.slice(p.length + 2); }
  m = /^mr([45])(-|$)/.exec(id);                        // mr4, mr4-s1, mr5-complete, mr5-reflection
  if(m) return 'mr' + flip(m[1]) + id.slice(3);
  m = /^chords-m([45])$/.exec(id);                      // the Open Chords deck (games.dk)
  if(m) return 'chords-m' + flip(m[1]);
  return id;
}
function swap45IsMap(v){ return !!v && typeof v === 'object' && !Array.isArray(v); }
function swap45Keys(map, fn){
  const out = {};
  Object.keys(map).forEach(k => { out[fn(k)] = map[k]; });   // fn is a bijection, so no two keys collide
  return out;
}
const swap45Layer = k => k === '4' ? '5' : k === '5' ? '4' : k;
// Whole maps keyed by set / step / skill / Module Review ids.
const SWAP45_MAPS = ['skills', 'responses', 'completed', 'practiceLog'];
// games.* maps keyed by skill ids (coachSkill, drillSkill) or deck ids (dk).
const SWAP45_GAME_MAPS = ['coachSkill', 'drillSkill', 'dk'];
function swap45Marked(d){ return !!(d && d.migrations && d.migrations.swap45 === true); }
/* The doc in the other numbering — a new object; values are carried over
   untouched (a graded MC answer is its choice TEXT, and the content moved
   intact, so it still matches). Fields it does not name are left as they
   are: classActivities / caSteps / exitChecks (activity ids), streak,
   period, songReadyAt (song ids), name, email, migrations. */
function swap45Remap(d){
  if(!swap45IsMap(d)) return d;
  const out = Object.assign({}, d);
  SWAP45_MAPS.forEach(f => { if(swap45IsMap(d[f])) out[f] = swap45Keys(d[f], swap45MapId); });
  if(swap45IsMap(d.games)){
    const g = Object.assign({}, d.games);
    SWAP45_GAME_MAPS.forEach(f => { if(swap45IsMap(d.games[f])) g[f] = swap45Keys(d.games[f], swap45MapId); });
    out.games = g;
  }
  if('lastModule' in d){
    const v = d.lastModule;
    out.lastModule = v === 4 ? 5 : v === 5 ? 4 : v === '4' ? '5' : v === '5' ? '4' : v;
  }
  if('lastSet' in d) out.lastSet = swap45MapId(d.lastSet);
  if(swap45IsMap(d.songReady)){
    const s = {};
    Object.keys(d.songReady).forEach(song => {
      const v = d.songReady[song];
      s[song] = swap45IsMap(v) ? swap45Keys(v, swap45Layer) : v;
    });
    out.songReady = s;
  }
  return out;
}
function swap45Canon(v){
  if(Array.isArray(v)) return '[' + v.map(swap45Canon).join(',') + ']';
  if(v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + swap45Canon(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
/* The update() that moves a stored doc: each field (or games.* sub-map) the
   remap changed, whole, by field path. null when nothing moves. */
function swap45Patch(d){
  if(!swap45IsMap(d)) return null;
  const r = swap45Remap(d), patch = {};
  SWAP45_MAPS.concat(['lastModule', 'lastSet', 'songReady']).forEach(f => {
    if(f in d && swap45Canon(d[f]) !== swap45Canon(r[f])) patch[f] = r[f];
  });
  if(swap45IsMap(d.games)) SWAP45_GAME_MAPS.forEach(f => {
    if(f in d.games && swap45Canon(d.games[f]) !== swap45Canon(r.games[f])) patch['games.' + f] = r.games[f];
  });
  return Object.keys(patch).length ? patch : null;
}
let swap45Done = false;   // the stored doc is known to be in the new numbering
let _swap45P = null;      // the swap45Commit() in flight, shared by every caller
/* Make sure the stored doc is in the new numbering. Resolves at once when
   it is known to be; otherwise one transaction (shared by concurrent
   callers). Rejects on any failure, leaving the doc as it was. */
function swap45Commit(){
  if(swap45Done || !currentUser || isLookOnlyUser()) return Promise.resolve();
  if(_swap45P) return _swap45P;
  const user = currentUser;
  const p = _swap45P = (async () => {
    await ensureDb();
    if(!db) throw new Error('swap45: Firestore not available');
    const ref = db.collection('progress').doc(user.uid);
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if(!snap.exists){
        // The doc this browser is about to create is born in the new numbering.
        tx.set(ref, { name:user.displayName||'', email:user.email||'', migrations:{ swap45:true } }, { merge:true });
        return;
      }
      const d = snap.data();
      if(swap45Marked(d)) return;   // another tab (or an earlier visit) already moved it
      tx.update(ref, Object.assign(swap45Patch(d) || {}, { 'migrations.swap45': true }));
    });
    if(currentUser === user) swap45Done = true;
  })().finally(() => { if(_swap45P === p) _swap45P = null; });
  return p;
}
/* loadProgress()'s half: the stored doc as this session should see it. */
function swap45OnLoad(stored){
  if(swap45Marked(stored)){ swap45Done = true; return stored; }
  if(!currentUser || isLookOnlyUser()) return stored;   // never reached — dev bypass loads no doc
  /* Every unmarked doc is committed now: the move when swap45Patch has one,
     the marker alone when it doesn't. Teacher mode never loads a student
     doc; if it ever did, its first save's gate would commit instead. */
  if(!IS_TEACHER_MODE) swap45Commit().catch(e => console.warn('[guitar-class] Module 4/5 progress move not saved yet — the next save retries it', e));
  return swap45Remap(stored);
}

/* A brand-new student (no doc) and a failed read start from the same empty
   state. The signed-out branch of onAuthStateChanged keeps its own list on
   purpose, and it is not a superset of this one: it also clears the delete
   maps and the class config, but leaves lastModuleNum, lastSetId, songReady
   and songReadyAt alone and never calls restoreLocalPlace() — loadProgress
   sets all of those at the next sign-in. */
function resetLoadedProgress(){
  // This Chromebook's practice log and place: not while a reset may be waiting unseen (progressDeviceSure, below).
  const unsure = progressDeviceSure === false;
  if(currentUser) progressDeviceReadSeen = progressSeenGet(currentUser.uid);
  progress={}; lastModuleNum=1; lastSetId=null; responses={}; completed={}; classActivities={}; caStepDone={}; exitChecks={}; games={};
  streak={ count:0, lastDay:null }; practiceLog=unsure ? {} : loadLocalPracticeLog(); songReady={}; songReadyAt={}; studentPeriod='';
  songFavs = songFavsFromDoc(null);   // no stars read: only this session's own taps (Song favorites, the end of this file)
  progressLogFromDevice = !unsure;
  progressLogAside = unsure ? progressLogCopy() : null;
  if(!unsure) restoreLocalPlace();
}
async function loadProgress(){
  progressLoadRetryStop();   // this read replaces any retry of an earlier one (progressLoadRetryStart)
  progressLoadFailed = false;
  progressLoadDenied = false;
  swap45Done = false;
  songFavsMine = {};   // a sign-in read: no tap of this session yet (Song favorites, the end of this file)
  progressDocFound = false; progressStartOverApplied = 0; progressDocHasLog = false;   // Start over (progressStartOverAtSignIn)
  try{
    await ensureDb();
    const doc = await db.collection('progress').doc(currentUser.uid).get();
    progressApplyDoc(doc);
  } catch(e){ progressLoadFailed=true; progressLoadDenied = !!(e && e.code === 'permission-denied'); console.warn('[guitar-class] progress load failed — running read-only on derived data', e); resetLoadedProgress(); }
}
/* The doc read at sign-in (or by progressLoadRetryNow, after a failed one), into the session's state. Throws only
   on a malformed doc; both callers then fall back to the empty state of a failed read. */
function progressApplyDoc(doc){
    if(doc.exists){
      progressDocFound = true; progressStartOverApplied = Number((doc.data() || {}).startOverApplied) || 0;
      // Module 4/5 swap: an unmarked doc is read in the new numbering — see swap45OnLoad.
      const data = swap45OnLoad(doc.data());
      const raw = data.skills||{};
      progress = {};
      Object.keys(raw).forEach(k=>{
        if(raw[k]===true) progress[k]='gotit';
        else if(raw[k]==='working'||raw[k]==='gotit') progress[k]=raw[k];
        else if(raw[k]==='1'||raw[k]==='2'||raw[k]==='3') progress[k]=raw[k];
        else if((k.endsWith('-reflection')||k.endsWith('-performance')) && raw[k] && typeof raw[k]==='object') progress[k]=raw[k];
        else progress[k]='none';
      });
      lastModuleNum = data.lastModule||1;
      lastSetId     = data.lastSet||null;
      responses     = data.responses || {};
      completed     = data.completed || {};
      classActivities = data.classActivities || {};
      caStepDone    = caCleanTicks(data.caSteps);
      exitChecks    = data.exitChecks || {};
      games         = data.games || {};
      streak        = data.streak || { count:0, lastDay:null };
      // practiceLog (per-skill rep history): Firestore is the source of truth
      // when signed in; fall back to the localStorage copy for older docs that
      // predate the field, then mirror back so the offline copy stays fresh.
      // Not for a doc the teacher emptied (progressDeviceLogStale): the copy
      // here is then the old log, so it is dropped and the mirror overwrites it.
      // (That local fallback is NOT swap45-remapped: nothing records which
      // numbering a device copy was written in, and remapping a copy this
      // code already wrote would swap it back.)
      // Nor while a reset may be waiting that this Chromebook has not seen
      // (progressDeviceSure false: the settings read failed); the copy is
      // then left as it is, not mirrored over.
      progressDocHasLog = !!data.practiceLog;
      progressDeviceReadSeen = progressSeenGet(currentUser.uid);
      const stale = progressDeviceLogStale(), unsure = !data.practiceLog && !stale && progressDeviceSure === false;
      practiceLog   = data.practiceLog || (stale || unsure ? {} : loadLocalPracticeLog());
      progressLogFromDevice = !data.practiceLog && !stale && !unsure;
      progressLogAside = unsure ? progressLogCopy() : null;
      if(!unsure) savePracticeLogLocal();
      songReady     = data.songReady || {};
      songReadyAt   = data.songReadyAt || {};
      studentPeriod = data.period || '';
      songFavs      = songFavsFromDoc(data.songFavs);   // the stars, then this session's own taps (Song favorites, the end of this file)
    } else resetLoadedProgress();
}

/* ── After a failed sign-in read: keep trying, while the student has changed nothing ──
   A failed read (bad Wi-Fi as the page opened, a blocked SDK, a stalled read) leaves the whole session on the
   empty state above: every set open, the held-back categories, a "got it" that shows as not done. So the read
   is tried again in the background (LOAD_RETRY_MS, and at once on the 'online' event) and, when it comes
   back, the doc is applied exactly as at sign-in (progressApplyDoc) and the page is redrawn
   (progressLoadRedraw). A line at the top of the screen says the work has not loaded yet (save.notLoaded).
   ONLY WHILE THE STUDENT HAS CHANGED NOTHING. Nothing in this file merges a doc read late into work the session
   already changed (progressStartOverAtSignIn's re-read throws the pending work away, and runs only before the
   app is on screen), so the first change stops the retry for good and the rest of the session runs on the rules
   of a failed read, as before. "Changed" = the loaded-work state differs from the one the retry started on
   (progressWorkSnapshot): a tick, an answer, a rep, a deck best, a streak bump, an exit check, a path pick, a
   period, an un-tick still queued. Browsing sets is not a change: the place (lastModule / lastSet) is left out,
   and the late load keeps the set the student is on.
   Not applied, and the retry stops (as before: the next sign-in loads it), when the teacher's Start over or
   Delete is waiting for this student: that runs only at sign-in (progressStartOverAtSignIn), and old lesson
   work loaded here would be saved back over it. Not applied YET (tried again in LOAD_RETRY_BUSY_MS) while the
   redraw would cut something off: progressLoadRetryBusy.
   Everything here belongs to one signed-in student: progressLoadRetryStop() runs at the next loadProgress()
   (any sign-in) and in the signed-out branch (app/start.js), and an answer is applied only when it is still the
   current retry's and both currentUser and Firebase's signed-in user are the student it read for.
   Proofs: tools/save-loop.mjs (family late-load, directed L1-L8, reset cases S3/S8) and
   tools/shared-chromebook-loop.mjs (family load-retry). */
const LOAD_RETRY_MS = [2000, 4000, 8000, 15000, 30000, 60000];   // then every 60 s
const LOAD_RETRY_READ_MS = 15000;    // a read still out after this counts as failed (a stalled get() never settles)
const LOAD_RETRY_BUSY_MS = 5000;
let _loadRetry = null;               // { user, n, timer, reading, base } while a retry runs
function progressWorkSnapshot(){
  return swap45Canon([progress, responses, completed, classActivities, caStepDone, exitChecks, games, streak, practiceLog,
    songReady, songReadyAt, studentPeriod, completedDeletes.size, classActivitiesDeletes.size, caStepDeletes.size]);
}
/* Called by the sign-in (app/start.js) once the app is on screen, when that sign-in's read failed. */
function progressLoadRetryStart(){
  progressLoadRetryStop();
  if(!progressLoadFailed || !currentUser || IS_TEACHER_MODE || isLookOnlyUser()) return;
  _loadRetry = { user: currentUser, n: 0, timer: null, reading: false, base: progressWorkSnapshot() };
  progressLoadNoticeShow();
  progressLoadRetryLater();
}
function progressLoadRetryStop(){
  if(!_loadRetry) return;
  clearTimeout(_loadRetry.timer);
  _loadRetry = null;
  progressLoadNoticeHide();
}
function progressLoadRetryLater(ms){
  const r = _loadRetry;
  if(!r) return;
  clearTimeout(r.timer);
  r.timer = setTimeout(progressLoadRetryNow, ms != null ? ms : LOAD_RETRY_MS[Math.min(r.n, LOAD_RETRY_MS.length - 1)]);
}
/* Called by queueSave() and the held-back PR entry (onResponseChange): the student's change stops the retry at once
   (and takes the "still trying" line down), not only at its next attempt. Browsing (a place save) changes nothing. */
function progressLoadRetryNoteChange(){
  if(_loadRetry && progressWorkSnapshot() !== _loadRetry.base) progressLoadRetryStop();
}
/* The 'online' event (app/start.js): try now rather than wait out the backoff. */
function progressLoadRetryOnline(){
  if(_loadRetry && !_loadRetry.reading) progressLoadRetryNow();
}
/* Echo, Spot the mistake and Record mine (app/echo.js, app/drills-spot.js, app/cards-rec.js: LATER parts than this
   one, so each name is looked up when this runs, behind typeof). Returns the reason ('drill' / 'recording') or null.
   For the update reload (busyReason, app/start.js), which loses everything in memory: an Echo phrase playing, or an
   Echo game part-way (its "Got it?" or a later phrase's setup) on screen; a Spot game part-way on screen (its rounds
   are on screen only); a Record mine take being asked for, made or played back, or kept on a card still open (in
   memory only). A game or take in a closed card holds nothing.
   For the sign-in read's redraw (`redraw`, progressLoadRetryBusy below), only what a card
   drawn again cuts off: an Echo phrase or a Spot line PLAYING, a take being RECORDED or PLAYED BACK. A game part-way
   keeps its place, dots and score on a rebuild (echo.js, drills-spot.js renderSpot), so it does not hold the late
   load; nor does a kept take: the redraw leaves it on the old card (cards-rec.js: "the new card's Play mine stays
   off"), and holding the late load for it as long as the card stays open would lose the student's next
   saves. */
function cardGamesBusy(redraw){
  const anyValue = (obj, fn) => Object.keys(obj || {}).some(k => obj[k] && fn(obj[k]));
  const onScreen = b => !!b && b.isConnected && !b.closest('details:not([open]), [hidden], [inert]') && b.getClientRects().length > 0;
  if(typeof echoLive !== 'undefined' && echoLive) return 'drill';
  if(typeof pcRecLive !== 'undefined' && (pcRecLive || pcRecPlayer)) return 'recording';
  if(redraw) return typeof spots !== 'undefined' && anyValue(spots, s => s.playing) ? 'drill' : null;
  if(typeof spots !== 'undefined' && typeof spotBox === 'function' && anyValue(spots, s => s.phase === 'round' && onScreen(spotBox(s.key)))) return 'drill';
  if(typeof echoes !== 'undefined' && typeof echoBox === 'function' && anyValue(echoes, s => (s.phase === 'ask' || (s.phase === 'setup' && (s.idx > 0 || s.got.some(Boolean)))) && onScreen(echoBox(s.key)))) return 'drill';
  if(typeof pcRecLive !== 'undefined' && pcRecTake && typeof pcRecSeen === 'function' && pcRecSeen(pcRecTake.root)) return 'recording';
  return null;
}
/* Would the redraw cut something off? The update reload's busyReason (app/start.js, the service worker block)
   minus the sign-in and the Live In-Class Games, plus what the redraw itself stops: an exit check part-way (its picks
   are in memory, and a one-try check started on the empty state must not be filed over a stored score), a drill round
   (Name the power chord too, a round of ten: stopCardAudio quits it; not its play-along, !s.answer, which never ends
   and has no score, so holding for it would keep the late load out while the card stays open), a take
   recording, the mic listening (a Coach check's card sits inside the step it was opened from, coach-core.js coachOpen,
   and rebuildModuleContentPanels replaces every set panel's HTML), a practice card, a backing-track snippet or a tab
   line playing (rebuildModuleContentPanels stops card audio), and an Echo phrase or a Spot line playing or a Record
   mine take recorded or played back (cardGamesBusy(true), above: redrawAllViews draws the open In class page again,
   and a card drawn again stops its play).
   Not here, because the redraw does not touch them: the tuner and the metronome (fab-tools.js), Live In-Class Games
   (live-quiz.js), the song request form (its own overlay), and a text box: every box in the set panels saves on
   input (onResponseChange, saveReflection, savePerformance), so its first keystroke is a change and stops the retry. */
function progressLoadRetryBusy(){
  const anyValue = (obj, fn) => Object.keys(obj || {}).some(k => obj[k] && fn(obj[k]));
  try{
    if(Object.keys(ecRuns).length || pcState || snipState || playSeqState || ncLive || chcLive || window.coachMicLive) return true;
    if(cardGamesBusy(true)) return true;
    if(anyValue(recState, s => s.starting || s.recording)) return true;
    return anyValue(shuffleDrills, s => s.phase === 'play') || anyValue(deckDrills, s => s.phase === 'run') || anyValue(earDrills, s => s.phase === 'run')
      || anyValue(powerNames, s => s.phase === 'play' && !s.answer);
  }catch(e){ return true; }
}
/* Would progressStartOverAtSignIn have acted on this doc? (Its own tests, without its side effects.) */
function progressResetWaiting(doc){
  if(!progressMarkers.ok) return false;   // no markers read this sign-in: a sign-in would not act either
  if(!doc.exists) return !!progressMarkers.del;
  const T = progressMarkers.over;
  return !!T && T > (Number((doc.data() || {}).startOverApplied) || 0) && !(progressMarkers.del > T);
}
async function progressLoadRetryNow(){
  const r = _loadRetry;
  if(!r || r.reading) return;
  clearTimeout(r.timer);
  if(progressWorkSnapshot() !== r.base){ progressLoadRetryStop(); return; }   // the student changed something: as before from here on
  r.reading = true; r.n++;
  let doc = null;
  try{
    await ensureDb();
    if(!db) throw new Error('Firestore not available');
    /* The SERVER's doc only. A plain get() with no server answer resolves from the SDK's cache, and after a failed
       sign-in read that cache holds only this page's own queued writes (a songOpens +1, a toolOpens count, a place save): a PARTIAL doc
       (exists, fromCache, hasPendingWrites) that applied here would empty the work and then save the empty state over
       the stored streak, bests and scores (tools/save-loop.mjs L9, L10).
       Second net: a snapshot from the cache is never applied, whatever asked for it. */
    doc = await withTimeout(db.collection('progress').doc(r.user.uid).get({ source: 'server' }), LOAD_RETRY_READ_MS);
    if(!doc || (doc.metadata && doc.metadata.fromCache)) doc = null;
  }catch(e){ doc = null; }
  if(_loadRetry !== r) return;              // stopped while the read was out (sign-out, a new sign-in)
  r.reading = false;
  /* Still this student, for the page AND for Firebase: a tab woken from the browser's freeze can run this before its
     auth callback hears that another student signed in on the Chromebook (that callback then reloads the page). */
  if(currentUser !== r.user || !(auth && auth.currentUser && auth.currentUser.uid === r.user.uid)){ progressLoadRetryStop(); return; }
  if(!doc){ progressLoadRetryLater(); return; }
  /* From here to the end: one synchronous step, so no click can land between the test and the apply. */
  if(progressWorkSnapshot() !== r.base || progressResetWaiting(doc)){ progressLoadRetryStop(); return; }
  if(progressLoadRetryBusy()){ progressLoadRetryLater(LOAD_RETRY_BUSY_MS); return; }
  const placeM = lastModuleNum, placeS = lastSetId;
  try{
    progressApplyDoc(doc);
  }catch(e){
    // A doc the sign-in could not have applied either: the empty state of a failed read, and no more tries.
    console.warn('[guitar-class] progress loaded late but could not be applied — staying on the failed-read rules', e);
    resetLoadedProgress(); lastModuleNum = placeM; lastSetId = placeS;
    progressLoadRetryStop();
    return;
  }
  lastModuleNum = placeM; lastSetId = placeS;   // the set on screen stays; the doc's place is the next sign-in's
  progressLoadFailed = false; progressLoadDenied = false;
  progressLoadRetryStop();
  caAdoptLocalTicks();
  progressLoadRedraw();
}
/* What showApp() draws from the loaded work, drawn again. */
function progressLoadRedraw(){
  if(!appIsOnScreen()) return;
  redrawAllViews();   // the language switch's redraw (app/audio-ui.js): pills, rail, panels, open pages
  onModuleChange(lastModuleNum || 1, lastSetId, { quiet: true });   // the set gate on the real work (renderAll's catch-up does the same)
  applyActivityGate();
  maybeShowPeriodPicker();
}
/* The line at the top of the screen (the box of the "Not saved yet" save message, topNoticeParts in app/boot.js). */
function progressLoadNoticeShow(){
  const { d, msg, close } = topNoticeParts('load-notice', 'status', 'save.notLoaded');
  d.append(msg, close);
  document.body.appendChild(d);
}
function progressLoadNoticeHide(){
  const el = document.getElementById('load-notice');
  if(el) el.remove();
}

/* ── Start over / Delete, from the console (teacher-remove.js) ──
   The console never creates or edits a progress doc. "Start this student
   over…" writes a marker in config/class, progressStartOver[uid] = T (a time);
   "Delete this student's data…" deletes the doc (and the rest) and writes
   progressDeleted[uid] = T. The student's own page looks at them ONCE, here, at
   sign-in on the main site, and nowhere else (not before saves, not on tab
   return, not on Song Journey pages), and only when BOTH sign-in reads of this
   load succeeded (the student's doc and the class settings): never on a guess.
     - Start over: when T is newer than the doc's own startOverApplied (absent =
       never), ONE transaction on the student's own doc deletes the lesson
       fields (PROGRESS_START_OVER_FIELDS) and sets startOverApplied: T; this
       Chromebook's copies of them are cleared; the doc is read again and the
       load goes on with it (the app is not on screen yet: no page reload). A
       failed read or transaction does nothing; the next sign-in tries again.
     - Delete: the doc is gone and T is set: this Chromebook's copies of the
       student's work are cleared, so the new-student start (resetLoadedProgress
       reads the local practice log and place, caAdoptLocalTicks the legacy
       activity ticks) re-uploads nothing old.
     - Every other Chromebook keeps its copies until the student signs in there.
       It then finds a doc (emptied by the Start over, or re-created after the
       Delete), so none of the above runs. Its copies are cleared by the
       per-Chromebook marker instead (progressDeviceReset, below):
       each browser remembers the newest marker it cleared them for, and every
       sign-in compares it with the class settings before anything kept on the
       Chromebook is used or sent.
   THE LIMIT (said in the console's dialogs and in Manage): a page that is
   already open keeps its old copy and saves it again on its next save (after a
   Delete it re-creates the record, after a Start over it puts old lesson work
   back). Nothing here engineers that away (each attempt so far put an
   ordinary student's save at risk). The teacher presses
   the button again. Two Chromebooks too: when
   another Chromebook re-creates the deleted record unmarked and a Journey page
   writes an old-numbered tick to it, a marked write from a page open across the
   Delete (its tool counts, flushToolOpens, or any flushSave) marks the record
   with that tick in it, so the tick reads as the next layer up. */
/* What Start over empties, by group. Today only 'lessons' (modules only);
   adding a group is one word in START_OVER_CLEARS.
   If you add one, change what the student's notice (reset.startedOver,
   i18n.js) and the console's dialog (trmStartOverLine) say is kept. */
const START_OVER_GROUPS = {
  lessons:    ['skills', 'responses', 'completed', 'lastModule', 'lastSet', 'songReady', 'songReadyAt', 'practiceLog'],
  activities: ['classActivities', 'caSteps', 'exitChecks'],
  games:      ['games'],
  streak:     ['streak'],
};
const START_OVER_CLEARS = ['lessons'];
const PROGRESS_START_OVER_FIELDS = START_OVER_CLEARS.flatMap(g => START_OVER_GROUPS[g]);
let progressDocFound = false;          // this load's progress read found a doc
let progressStartOverApplied = 0;      // that doc's startOverApplied (0 = never)
let progressDocHasLog = false;         // that doc held a practiceLog (progressDeviceLogStale)
let progressMarkers = { over: 0, del: 0, ok: false };   // this load's config/class read: this student's markers
let progressResetNotice = '';          // 'over' | 'del': showApp says it once (showProgressResetNotice)
function progressMarkersOf(d, uid){
  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  return { over: num(((d && d.progressStartOver) || {})[uid]), del: num(((d && d.progressDeleted) || {})[uid]), ok: true };
}
/* This student's copies on the Chromebook: the lesson ones for a Start over
   (practice log, place, Keep-it-sharp picks); for a Delete also the legacy
   activity ticks, the recording consent, the practice-minutes copies (the
   totals, the toast and Top 5 weeks, the board, every page's unsent seconds)
   and the Hear It First copy. Returns how many it removed. */
function progressClearDevice(del){
  const uid = currentUser && currentUser.uid;
  if(!uid) return 0;
  const keys = ['practiceLog', 'gc-lastModule', 'gc-lastSet', 'gc-srPicks'].map(k => k + ':' + uid);
  if(del) keys.push('caStepsToday:' + uid, 'micRecConsent:' + uid, 'hif:v1:' + uid, 'pm:c:' + uid, 'pm:t:' + uid, 'pm:t5:' + uid, 'pm:w:' + uid, 'pm:q:' + uid);
  let n = 0;
  try{
    if(del) for(let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if(k && k.indexOf('pm:q:' + uid + ':') === 0) keys.push(k); }
    keys.forEach(k => { if(localStorage.getItem(k) !== null){ localStorage.removeItem(k); n++; } });
  }catch(e){ /* storage unavailable: nothing kept there either */ }
  return n;
}
/* A doc with no practiceLog falls back to this Chromebook's copy (progressApplyDoc: a doc that predates the field).
   Not when the teacher emptied the record: the doc says a Start over was applied (startOverApplied), or this load's
   class settings hold a Delete for the student (the doc is then one re-created since). The copy is then the old log
   another Chromebook kept, and reading it back would upload it whole with the next rep. Only a reset this Chromebook
   had not cleared its copies for when it read this one (progressDeviceReadSeen, the per-Chromebook marker below): a
   copy on a Chromebook that already cleared for it is the student's own work since, whose save has not landed yet,
   and stays.
   A doc that never had the field and was never reset keeps the fallback. */
function progressDeviceLogStale(){
  return progressDocFound && !progressDocHasLog && (progressStartOverApplied > progressDeviceReadSeen || (progressMarkers.ok && progressMarkers.del > progressDeviceReadSeen));
}

/* ── This Chromebook's copies after a Start over or a Delete: the per-Chromebook marker ──
   A Start over or a Delete reaches the record once, but EVERY Chromebook the student used keeps its own copies
   (localStorage, keyed by uid: progressClearDevice lists them). Each browser remembers, per student, the newest marker
   it has cleared them for: gc-resetSeen:<uid> = the larger of progressStartOver[uid] and progressDeleted[uid] then
   (the console writes each new marker later than both: trmWriteMarker, teacher-remove.js). progressDeviceReset
   compares it with the class settings: once per sign-in, at its settings read (loadClassConfig, before the app is
   drawn); if that read fails, at the first later one that works (every tab return reads them again).
     - A Delete newer than the stored marker: every copy progressClearDevice(true) lists goes. A newer Start over only:
       the lesson copies (progressClearDevice(false)); a Start over keeps activities, game scores, practice minutes and
       the recording answer. Then the marker is stored.
     - What this page already took from those copies (the doc is read before the settings) is dropped from memory: a
       practice log standing in for the record's (progressLogFromDevice) and, before the app is drawn, the place of a
       student with no record. Compared with the marker as it stood when this page read them (progressDeviceReadSeen),
       so a second tab whose copies another tab cleared a moment earlier drops its own too.
     - Nothing kept on the Chromebook is SENT before the comparison: the legacy activity ticks are folded in after it
       (app/start.js, caAdoptLocalTicks), the practice-minutes engine picks up other pages' unsent seconds only after it
       (PM_HOST.localOk, app/boot.js), Hear It First waits for it, and a take is recorded only after a settings read
       that works (micSampling), which runs the comparison first.
   WHILE IT IS NOT KNOWN (the sign-in's settings read failed: progressDeviceSure === false), the page uses none of
   those copies in place of the record's and sends none of them: a practice log copy standing in for the record's
   is not shown (the page starts from {}, the copy stays on the Chromebook until a rep writes over it), a student with
   no record starts at the first set, the legacy ticks and other pages' minutes wait on the Chromebook. Bounded by the
   next settings read that works (this tab's next return, or the next sign-in), which clears or keeps them. Not held:
   a failed PROGRESS read's copies, shown as before (the practice log is held back from saving then anyway,
   LOAD_DEPENDENT_SAVE_KEYS, and the late load decides again), and the place they open on.
   A student with no marker: the comparison finds nothing newer and changes nothing.
   THE LIMIT stands: a page open across the click keeps its old copy (and its copies on the Chromebook) and saves it
   again; the comparison runs once per page, so it never clears under that page's feet. */
const RESET_SEEN_KEY = 'gc-resetSeen';
let progressDeviceSure = null;       // null: this sign-in has not compared yet; false: its settings read failed; true: compared
let progressDeviceReadSeen = 0;      // the stored marker when this page last read the copies (progressApplyDoc / resetLoadedProgress)
let progressLogFromDevice = false;   // practiceLog came from this Chromebook's copy, not from the record
let progressDeviceCleared = 0;       // copies a Delete's comparison removed before the app was drawn (the 'del' notice)
let progressLogAside = null;         // a practice log copy set aside while it was not known (progressDeviceUnsure)
function progressLogCopy(){ const c = loadLocalPracticeLog(); return Object.keys(c).length ? c : null; }
function progressSeenGet(uid){
  try{ return Number(localStorage.getItem(RESET_SEEN_KEY + ':' + uid)) || 0; }catch(e){ return 0; }
}
/* PM_HOST.localOk (app/boot.js), Hear It First, caAdoptLocalTicks: may something kept on this Chromebook for the
   student be used now? The localhost dev bypass reads no class settings and has no marker: always. */
function progressDeviceLocalOk(){ return progressDeviceSure === true || isLookOnlyUser(); }
/* Rep strips and review cards from practiceLog again, when it changed under a drawn app. */
function progressRepsRedraw(){
  document.querySelectorAll('.rep-strip[data-sid]').forEach(el => refreshRepStrips(el.dataset.sid));
  refreshReviewCards();
}
/* The copy set aside (progressDeviceUnsure) with what the page logged since, as logPracticeRep would have built it
   from the copy: reps added, the later day and time, the higher best, and today's count from each side that is
   today's (repsToday reads it only when lastDay is today; the next rep starts it again on another day). */
function progressLogMerge(old, cur){
  const out = Object.assign({}, old), today = dayStr(new Date());
  const todays = e => (e.lastDay === today ? (e.todayCount || 0) : 0);
  Object.keys(cur).forEach(k => {
    const a = old[k], b = cur[k];
    if(!a || typeof a !== 'object' || !b || typeof b !== 'object'){ out[k] = b; return; }
    const e = Object.assign({}, a, b, { reps: (a.reps || 0) + (b.reps || 0), todayCount: todays(a) + todays(b) });
    if(a.best != null || b.best != null) e.best = Math.max(a.best || 0, b.best || 0);
    out[k] = e;
  });
  return out;
}
/* Called with the markers of a settings read that worked (loadClassConfig), while this page has not compared. */
function progressDeviceReset(){
  const uid = currentUser && currentUser.uid;
  if(!uid || IS_TEACHER_MODE || isLookOnlyUser() || progressDeviceSure === true) return;
  const m = progressMarkers, top = Math.max(m.over, m.del), seen = progressSeenGet(uid), drawn = appIsOnScreen();
  if(top > seen){
    const n = progressClearDevice(m.del > seen);
    if(!drawn && m.del > seen) progressDeviceCleared += n;
    // Stored after the clear: a tab that reads this value finds the copies already gone.
    try{ localStorage.setItem(RESET_SEEN_KEY + ':' + uid, String(top)); }catch(e){ /* storage blocked: no copies kept either */ }
  }
  if(top > progressDeviceReadSeen){
    if(progressLogFromDevice){
      practiceLog = {}; progressLogFromDevice = false;
      if(drawn) progressRepsRedraw();
    }
    if(!progressDocFound && !drawn){ lastModuleNum = 1; lastSetId = null; }
    progressDeviceReadSeen = top;
  } else if(progressLogAside){
    /* Nothing waits that this Chromebook had not cleared for: the copy set aside while it was not known is the
       student's own, and comes back as it would have at sign-in, with the reps logged since on top. Those reps
       went out alone; the whole log goes out again. */
    const logged = Object.keys(practiceLog || {}).length > 0;
    practiceLog = progressLogMerge(progressLogAside, practiceLog || {});
    savePracticeLogLocal();
    if(logged) queueSave('practiceLog');
    if(drawn) progressRepsRedraw();
  }
  progressLogAside = null;
  progressDeviceSure = true;
}
/* The sign-in's settings read failed (progressStartOverAtSignIn): nothing kept on the Chromebook stands in for the
   record until a settings read works. The copies themselves stay where they are; the practice log copy is also kept
   aside in memory, so the first read that works can put it back (progressDeviceReset) even if a rep has written over it
   on the Chromebook meanwhile. */
function progressDeviceUnsure(){
  progressDeviceSure = false;
  if(progressLoadFailed) return;
  if(progressLogFromDevice){ progressLogAside = Object.keys(practiceLog || {}).length ? practiceLog : null; practiceLog = {}; progressLogFromDevice = false; }
  if(!progressDocFound){ lastModuleNum = 1; lastSetId = null; }
}
/* Called once per sign-in, after loadProgress() and loadClassConfig() (app/start.js). Never throws. */
async function progressStartOverAtSignIn(){
  if(!currentUser || IS_TEACHER_MODE || isLookOnlyUser()) return;
  if(progressDeviceSure !== true) progressDeviceUnsure();   // the settings read failed: see progressDeviceReset
  if(progressLoadFailed || !progressMarkers.ok) return;
  const user = currentUser;
  if(!progressDocFound){
    /* Deleted: start as a new student with nothing old from this Chromebook.
       caAdoptLocalTicks already ran (it adopts the legacy local ticks), so the
       state it built is dropped and the new-student start runs again. */
    /* What the settings read's comparison cleared counts (progressDeviceReset: the copies go before anything reads
       them), and _dirtyKeys too: caAdoptLocalTicks may have taken the only device copy (the legacy ticks). */
    if(progressMarkers.del && (progressDeviceCleared + progressClearDevice(true) + _dirtyKeys.size)){
      clearTimeout(saveTimer); _dirtyKeys.clear(); caStepDone = {};
      resetLoadedProgress();
      progressResetNotice = 'del';
    }
    return;
  }
  /* A Delete is known only now (the class settings are read after the doc), so progressApplyDoc kept this
     Chromebook's practice log for a doc re-created since with none: drop it here. Nothing is on screen or queued yet. */
  if(progressDeviceLogStale() && Object.keys(practiceLog || {}).length){ practiceLog = {}; savePracticeLogLocal(); }
  const T = progressMarkers.over;
  // A Delete pressed after the Start over replaces it: the record now is a new student's.
  if(!T || !(T > progressStartOverApplied) || progressMarkers.del > T) return;
  try{
    await ensureDb();
    if(!db) return;
    const ref = db.collection('progress').doc(user.uid);
    let applied = false;
    await db.runTransaction(async tx => {
      applied = false;
      const snap = await tx.get(ref);
      if(!snap.exists || !(T > (Number((snap.data() || {}).startOverApplied) || 0))) return;   // gone, or another tab applied it
      const patch = { startOverApplied: T };
      PROGRESS_START_OVER_FIELDS.forEach(f => { patch[f] = firebase.firestore.FieldValue.delete(); });
      tx.update(ref, patch);
      applied = true;
    });
    if(currentUser !== user) return;
    // This Chromebook's place, Keep-it-sharp picks and practice log (the read below would not read the log back either).
    progressClearDevice(false);
    /* The legacy ticks caAdoptLocalTicks adopted just before (it removed their key) are the only save that can be
       queued here. A Start over keeps activities, so they go back on top of the read below and are saved (the
       Delete branch above drops them on purpose). The map also holds the first read's ticks: sending
       them whole is what the save would have done without the Start over. */
    const adopted = _dirtyKeys.has('caSteps') ? Object.assign({}, caStepDone) : null;
    clearTimeout(saveTimer); _dirtyKeys.clear();
    await loadProgress();                    // the emptied doc (another tab's apply counts the same)
    if(adopted){ Object.keys(adopted).forEach(k => { caStepDone[k] = true; }); queueSave('caSteps'); }
    if(applied) progressResetNotice = 'over';
  }catch(e){ console.warn('[guitar-class] the teacher\'s start over is not applied yet; the next sign-in tries again', e); }
}
/* One line, once, after a start over or a delete reached this Chromebook. */
function showProgressResetNotice(){
  const kind = progressResetNotice;
  progressResetNotice = '';
  if(kind !== 'over' && kind !== 'del') return;
  const { d, msg, close } = topNoticeParts('reset-notice', 'status', kind === 'del' ? 'reset.deleted' : 'reset.startedOver');
  d.append(msg, close);
  document.body.appendChild(d);
}

/* ── Games access (teacher-controlled) ──
   One class-config doc (config/class) holds the whole-class master switch
   (gamesEnabled) plus a per-student override map (gameOverrides: uid → bool).
   The effective answer for THIS student: an override wins if present, else the
   class master, else ON. Only the teacher writes this doc (teacher.js); every
   student reads it. Reads that fail (offline / rules) leave games ON so a
   connection hiccup never locks a student out of the arcade. */
async function loadClassConfig(){
  /* Deliberately no upfront reset of the gate/visibility globals here — every
     one of them already carries its safe default at declaration, and this
     function reruns on every tab-visibility return (see the
     `visibilitychange` handler). Resetting them synchronously before the
     `await`s below would open a real window, on every such call, where a
     render sees an empty board/date/hidden/retired/clears set and reads the
     student as gated-with-nothing-posted or ungated-with-nothing-blocking.
     Each field is overwritten in place once its real value
     is known, whether that's a fresh read below or the cache restore in the
     early-return/catch paths, so it keeps showing the last known
     good value for the length of the read instead of blanking first. */
  const openBefore = moduleOpenThrough;
  classConfigLoadDenied = false;
  try{
    await ensureDb();
    if(!db){ restoreClassConfigFromCache(); applyActivityGate(); return; }
    const doc = await db.collection('config').doc('class').get();
    /* No class settings at all: an answer, and it holds no marker (the per-Chromebook comparison, progressDeviceReset). */
    if(!doc.exists){ progressMarkers = progressMarkersOf(null, currentUser.uid); progressDeviceReset(); restoreClassConfigFromCache(); applyActivityGate(); return; }
    const d = doc.data()||{};
    /* Practice minutes: this week's goal set from the console (config/class.pmWeekGoals, { 'YYYY-Www': minutes }).
       Handed to the engine on every SUCCESSFUL read, an absent field as nothing; a failed read never gets here, so
       the engine keeps its last known map (its own localStorage copy). The engine repaints the strip if it changed. */
    try{ if(window.PM && PM.setWeekGoals) PM.setWeekGoals(d.pmWeekGoals); }catch(e){ console.warn('[guitar-class] practice minutes: this week\'s goal not applied', e); }
    // Teacher-set hold (teacher.js Manage view). Classroom management, not
    // security — the real boundary is the Firestore rules, which already
    // stop a student reading or writing anyone else's doc.
    accountPaused = (d.paused||{})[currentUser.uid] === true;
    // Teacher's period correction (teacher.js Manage view). A CAS override
    // must not fail open to '' — that would drop a CAS student's exemption
    // and let caBlockers() gate them — so it's cached like the dates and
    // the clears, not left to fail open like a cosmetic field. Unlike those,
    // it's one student's value, so the cache carries the uid: on a shared
    // Chromebook the next student must not inherit the last one's CAS.
    periodOverride = (d.periodOverrides||{})[currentUser.uid] || '';
    try{ localStorage.setItem('caPeriodOverride', JSON.stringify({uid: currentUser.uid, v: periodOverride})); }catch(e){}
    // Teacher's "Open through Module N" — see moduleOpenThrough. Only a whole
    // number 2..12 counts; anything else is no override.
    const openN = Number((d.moduleOpenThrough||{})[currentUser.uid]);
    moduleOpenThrough = (Number.isInteger(openN) && openN >= 2 && openN <= 12) ? openN : 0;
    try{ localStorage.setItem('caOpenThrough', JSON.stringify({uid: currentUser.uid, v: moduleOpenThrough})); }catch(e){}
    // The teacher's Start over / Delete markers for this student (progressStartOverAtSignIn). From THIS read only: never cached.
    progressMarkers = progressMarkersOf(d, currentUser.uid);
    /* This Chromebook's copies against them, before anything kept here is used or sent: before micSampling just below
       (a recording answer from before a Delete is gone before a take could be recorded). */
    progressDeviceReset();
    const ms = d.micSampling || {};
    const msMax = Number(ms.max);
    micSampling = { on: ms.on === true && msMax > 0 && !isGuestUser(), max: msMax > 0 ? msMax : 0 };   // a guest is never asked to record a take, and may not read the take counter
    if(micSampling.on){
      db.collection('micTakesMeta').doc('count').get()
        .then(c => { micTakesCount = c.exists ? (Number(c.data().n) || 0) : 0; })
        .catch(() => { micTakesCount = Infinity; });
    } else micTakesCount = Infinity;
    // An already-drawn "each take is saved" footer (coach.js) follows an
    // On/Off flip. coach.js loads lazily, so it may not be here yet.
    if(typeof micRecFootSync === 'function') micRecFootSync();
    const ov = (d.gameOverrides||{})[currentUser.uid];
    if(ov===true)       gamesAccessOn = true;
    else if(ov===false) gamesAccessOn = false;
    else                gamesAccessOn = (d.gamesEnabled!==false);   // field absent ⇒ on
    /* In-Class Activities the teacher has hidden (teacher.js Class activities
       view) — pulling something back, either because it went out early or
       because the room ran out of time. Cached, and for the same "must not
       fail open" reason as the dates, the clears and the retired map below:
       the activity gate reads it, so it is not a cosmetic field.
       An assigned, dated, already-live activity that the teacher has hidden
       would come back on a blocked read — the cache restores the date and
       the board entry, so it reads visible again — and then BLOCK the whole
       site on a card nobody can finish, with only a per-student Clear as the
       way out. Last known beats {} here. */
    hiddenActivityIds = d.hiddenActivities || {};
    try{ localStorage.setItem('caHidden', JSON.stringify(hiddenActivityIds)); }catch(e){}
    // Release dates (teacher.js Class activities view) — the actual on/off
    // switch for an activity now that class-activities.js ships them undated.
    // Unlike hiddenActivityIds, a failed/missing read here must NOT fail
    // open (that would show every activity, dated or not, to everyone) —
    // it fails to the last successfully loaded copy in localStorage instead,
    // via restoreClassConfigFromCache() in every early-return/catch path.
    activityDates = d.activityDates || {};
    try{ localStorage.setItem('caDates', JSON.stringify(activityDates)); }catch(e){}
    // Teacher renames (teacher.js Class activities view) — id -> { en, base }.
    // This one really does fail open to {} rather than to a cache: losing a
    // rename shows the shipped title, which is a cosmetic fallback, not a
    // leak of unreleased content and not something that can gate the site.
    // See caTitle().
    activityTitles = d.activityTitles || {};
    // Teacher renumbering (same view) — id -> { n, base }. Fails open to
    // {} like the renames: losing it shows the shipped teaching order,
    // which is a cosmetic fallback. See caNumber().
    activityNumbers = d.activityNumbers || {};
    // The console's Songs open on (teacher-songs.js): what a card with both chord versions opens on until the
    // student picks. Cosmetic like the renames: a failed read keeps the last value (Full on a page that never read
    // one). See SONGS OPEN ON, app/activities.js.
    if(typeof caSetClassChordStart === 'function') caSetClassChordStart(d.chordDefault);
    // Per-student activity-gate clears (teacher.js Class activities /
    // Students view) — uid -> { activityId -> true }, see caBlockers().
    // Same "must not fail open" rule as activityDates above: a failed read
    // here must not look like every blocker just got cleared, so it falls
    // back to the cache too rather than to {}.
    activityClears = d.activityClears || {};
    try{ localStorage.setItem('caClears', JSON.stringify(activityClears)); }catch(e){}
    /* Archived + deleted activities (teacher.js Class activities view),
       merged into one set — see retiredActivityIds. Cached like the dates
       and the clears, and for the same "must not fail open" reason: a
       blocked read that reset this to {} would bring a retired activity
       back onto In-Class Activities, and a retired activity a student can no longer see
       the point of is exactly the kind of thing that should not start
       blocking the site again on a flaky connection. */
    retiredActivityIds = Object.assign({}, d.archivedActivities || {}, d.deletedActivities || {});
    try{ localStorage.setItem('caRetired', JSON.stringify(retiredActivityIds)); }catch(e){}
    // Optional activities (teacher.js board) — see optionalActivityIds.
    optionalActivityIds = d.optionalActivities || {};
    try{ localStorage.setItem('caOptional', JSON.stringify(optionalActivityIds)); }catch(e){}
    /* Individual activities (teacher.js board "Who" picker) — see
       activityForMe. Cached, never failed open: a blocked read that reset
       this to {} would turn one student's card into a whole-class card and
       start sending everyone to it at sign-in. The cache carries the uid,
       like caPeriodOverride: on a shared Chromebook the next student gets
       every individual card read as someone else's, not the last
       student's cards. */
    activityForMe = caReduceForMe(d.activityStudents, currentUser.uid);
    try{ localStorage.setItem('caForMe', JSON.stringify({uid: currentUser.uid, v: activityForMe})); }catch(e){}
    // "Play Along now" practice cards (teacher.js board) — see playAlongActivityIds.
    playAlongActivityIds = d.playAlongActivities || {};
    try{ localStorage.setItem('caPlayAlong', JSON.stringify(playAlongActivityIds)); }catch(e){}
    // "Keep in Today's activities" (teacher.js, beside the release date) — see keepTodayActivityIds.
    keepTodayActivityIds = d.keepTodayActivities || {};
    try{ localStorage.setItem('caKeepToday', JSON.stringify(keepTodayActivityIds)); }catch(e){}
    // Songs moved between Class activities and the Songs page — see songLibraryIds.
    songLibraryIds = d.songLibrary || {};
    try{ localStorage.setItem('caSongLib', JSON.stringify(songLibraryIds)); }catch(e){}
    // Teacher-only cards moved to Class activities — see classSongIds.
    classSongIds = d.classSongs || {};
    try{ localStorage.setItem('caClassSongs', JSON.stringify(classSongIds)); }catch(e){}
    // "Keep practicing" pins (teacher.js board) — see activityPins.
    activityPins = caCleanPins(d.activityPins);
    try{ localStorage.setItem('caPins', JSON.stringify(activityPins)); }catch(e){}
    /* The activity board (teacher.js) — which activities are placed in the
       course, in which module, in what order. Cached, and for the same
       "must not fail open" reason as the dates: an empty board reads as
       "nothing has been placed yet" and would take every card off
       In-Class Activities,
       so a blocked read has to fall back to the last known copy rather
       than to {}. See caBoardOrder. */
    activityBoard = d.activityBoard || {};
    activityBoardOn = d.activityBoardSeeded === true;
    try{ localStorage.setItem('caBoard', JSON.stringify({on: activityBoardOn, map: activityBoard})); }catch(e){}
  }catch(e){ classConfigLoadDenied = !!(e && e.code === 'permission-denied'); console.warn('[guitar-class] class config load failed — using the cached copy', e); restoreClassConfigFromCache(); /* leave games on, nothing hidden */ }
  finally{
    // Every exit, early returns included: the teacher's "Open through" may
    // have changed under a rail that's already drawn (see repaintModuleGate).
    if(moduleOpenThrough !== openBefore) repaintModuleGate();
    // Same for the teacher's games switch (the visibilitychange re-read):
    // without this, turning games OFF mid-class would leave a button that
    // silently refuses and ON would leave it hidden until a reload. The
    // boot-time run is skipped — showApp() applies it itself.
    // (A Pause is deliberately NOT applied live.)
    if(appIsOnScreen()) applyGamesAccess();
  }
  applyActivityGate();
  refreshSongsPlayAlong();   // the Songs page's Play along list reads the same board and dates
}
/* moduleOpenThrough changed under an app that may already be on screen (the
   visibilitychange re-read — the teacher set it mid-class). Redraw the two
   places the gate is drawn: renderPills() also strips .set-peek from any set
   that is now open, so a set the student was peeking at becomes writable
   without a reload. No-op before showApp() has built the rail. */
function repaintModuleGate(){
  if(!document.getElementById('week-pills') || typeof lastModuleNum === 'undefined') return;
  if(!SETS.some(w=>w.moduleNum===lastModuleNum)) return;
  renderPills(lastModuleNum);
  populateModuleDropdown();
  renderProgressStrip();
}
// A student who has loaded config at least once keeps seeing that last-known
// set of release dates (and gate clears) through a later offline/blocked
// read, rather than every activity going dark or every blocker snapping back
// on. A student who has NEVER loaded config sees no activities — acceptable,
// since they also have no progress connection yet.
function restoreClassConfigFromCache(){
  try{
    const cached = JSON.parse(localStorage.getItem('caPeriodOverride') || 'null');
    if(cached && currentUser && cached.uid === currentUser.uid) periodOverride = cached.v || '';
  }catch(e){ /* ignore — periodOverride stays '' */ }
  try{
    const cached = JSON.parse(localStorage.getItem('caOpenThrough') || 'null');
    if(cached && currentUser && cached.uid === currentUser.uid) moduleOpenThrough = Number(cached.v) || 0;
  }catch(e){ /* ignore — moduleOpenThrough keeps its last value */ }
  try{
    const raw = localStorage.getItem('caDates');
    if(raw) activityDates = JSON.parse(raw) || {};
  }catch(e){ /* ignore — activityDates stays {} */ }
  try{
    const raw = localStorage.getItem('caClears');
    if(raw) activityClears = JSON.parse(raw) || {};
  }catch(e){ /* ignore — activityClears stays {} */ }
  try{
    const raw = localStorage.getItem('caRetired');
    if(raw) retiredActivityIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — retiredActivityIds stays {} */ }
  try{
    const raw = localStorage.getItem('caHidden');
    if(raw) hiddenActivityIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — hiddenActivityIds stays {} */ }
  try{
    const raw = localStorage.getItem('caOptional');
    if(raw) optionalActivityIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — optionalActivityIds stays {} */ }
  try{
    const raw = localStorage.getItem('caForMe');
    const c = raw ? JSON.parse(raw) : null;
    if(c && c.v && typeof c.v === 'object'){
      const mine = c.uid === (currentUser && currentUser.uid);
      activityForMe = {};
      Object.keys(c.v).forEach(id => { activityForMe[id] = mine ? c.v[id] === true : false; });
    }
  }catch(e){ /* ignore — activityForMe stays {} */ }
  try{
    const raw = localStorage.getItem('caPlayAlong');
    if(raw) playAlongActivityIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — playAlongActivityIds stays {} */ }
  try{
    const raw = localStorage.getItem('caKeepToday');
    if(raw) keepTodayActivityIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — keepTodayActivityIds stays {} */ }
  try{
    const raw = localStorage.getItem('caSongLib');
    if(raw) songLibraryIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — songLibraryIds stays {} */ }
  try{
    const raw = localStorage.getItem('caClassSongs');
    if(raw) classSongIds = JSON.parse(raw) || {};
  }catch(e){ /* ignore — classSongIds stays {} */ }
  try{
    const raw = localStorage.getItem('caPins');
    if(raw) activityPins = caCleanPins(JSON.parse(raw));
  }catch(e){ /* ignore — activityPins stays [] */ }
  try{
    const raw = localStorage.getItem('caBoard');
    const cached = raw ? JSON.parse(raw) : null;
    if(cached && typeof cached === 'object'){ activityBoard = cached.map || {}; activityBoardOn = cached.on === true; }
  }catch(e){ /* ignore — activityBoard stays {}, unseeded */ }
}
/* Show/hide the 🎮 Games button to match this student's access, and if games
   get turned off while the arcade is open, close it. */
function applyGamesAccess(){
  const btn = document.getElementById('games-btn');
  if(btn) btn.style.display = gamesAccessOn ? '' : 'none';
  if(!gamesAccessOn){
    const screen = document.getElementById('games-screen');
    if(screen && !screen.hasAttribute('hidden')){
      if(location.hash==='#games') exitExploreHash(true);   // replace: Back must not reopen a page that is off
      if(typeof gamesClosePanel==='function') gamesClosePanel();
    }
  }
}

/* Last-place persistence: Firestore is the source of truth, but
   we also stash the last module/set in localStorage so a returning student
   lands where they left off instantly — even before Firestore loads, on a
   flaky connection, or in dev-bypass mode. */
function restoreLocalPlace(){
  try{
    const m = parseInt(localStorage.getItem(_uidKey('gc-lastModule')));
    const s = localStorage.getItem(_uidKey('gc-lastSet'));
    if(m) lastModuleNum = m;
    if(s) lastSetId = s;
  }catch(e){/* localStorage may be unavailable (private mode) — ignore */}
}
function saveLocalPlace(){
  try{
    localStorage.setItem(_uidKey('gc-lastModule'), String(lastModuleNum||1));
    if(lastSetId) localStorage.setItem(_uidKey('gc-lastSet'), lastSetId);
  }catch(e){/* ignore */}
}

/* PR (personal-record BPM) response slots keep a short history instead of a
   single overwritten value, so a student (and the teacher view) can see
   progress over time. Legacy docs still have a bare scalar for these keys —
   prLatestValue() below reads either shape. */
function prLatestValue(raw){
  if(Array.isArray(raw)) return raw.length ? (raw[raw.length-1].value || '') : '';
  return raw || '';
}
const _prEditingKeys = new Set();
function onResponseChange(key, value, isPR){
  if(isPeekedResponseKey(key)) return;   // read-only preview of a locked set
  if(isPR){
    const arr = Array.isArray(responses[key]) ? responses[key].slice()
      : (responses[key] != null && responses[key] !== '' ? [{value:responses[key], date:null}] : []);
    if(_prEditingKeys.has(key) && arr.length){
      arr[arr.length-1] = {value, date:arr[arr.length-1].date};
    } else {
      arr.push({value, date:new Date().toISOString()});
      if(arr.length > 8) arr.shift();
      _prEditingKeys.add(key);
    }
    responses[key] = arr;
    /* After a failed load this history was built from nothing, so it is not
       sent (flushSave filters it out too): say so instead of a false "Saved". */
    if(progressLoadFailed){ progressLoadRetryNoteChange(); setSaveMsg('save.notSaving'); return; }
  } else {
    responses[key] = value;
  }
  saveResponses();
}
function onResponsePRBlur(key){ _prEditingKeys.delete(key); }
/* Graded in-step MC (factual, has answer:). Stores the choice TEXT (so the
   teacher dashboard reads it unchanged); recolors and reveals the explanation. */
function onStepMcSelect(key, btn){
  if(isPeekedResponseKey(key)) return;   // read-only preview of a locked set
  const choice = btn.dataset.choice;
  responses[key] = choice;
  saveResponses();
  const group = btn.closest('.step-mc-keyed');
  if(!group) return;
  group.classList.add('answered');
  group.querySelectorAll('.step-mc-opt').forEach(b=>{ b.classList.remove('correct','incorrect'); b.setAttribute('aria-pressed', String(b === btn)); });
  const right = btn.dataset.correct === '1';
  btn.classList.add(right ? 'correct' : 'incorrect');
  // Say what the colours show: right or not, the answer, then the explain.
  const resp = group.closest('.step-resp');
  const sr = resp && resp.querySelector('.step-mc-sr');
  if(sr){
    const ans = group.querySelector('.step-mc-opt.is-answer .step-mc-text');
    const ex = resp.querySelector('.step-mc-explain');
    const said = right ? t('step.correct') : t('step.mcAnswerIs', {answer: ans ? ans.textContent : ''});
    sr.textContent = ex ? said.replace(/([^.!?])$/, '$1.') + ' ' + ex.textContent : said;
  }
}
/* ── Unified progress writer ──
   skills, last-place, responses, and completed all live in the SAME Firestore
   doc, so instead of three independent debounced writers (which could fire
   several near-simultaneous .set() calls), we mark which categories are dirty
   and flush them together in ONE write. The payload is built from live state at
   flush time, so it always sends the current values. saveProgress /
   saveResponses / saveCompleted are kept as named entry points (called from
   inline handlers and all over app.js). */
const SAVE_MAX_AUTO_RETRIES = 5;   // then give up quietly until the next user action re-arms it
let _saveFailCount = 0;
/* The flushSave() run in flight, if any — a promise that settles (never
   rejects) when it has finished, landed or not. signOut() waits on it: the
   run took the dirty keys with it, so a second flushSave() sees nothing to
   send and returns at once while the first write is still on the wire. */
let _flushP = null;
/* p, or a rejection after ms. A Firestore call on a network that accepts the
   connection and then stalls never settles (see startAuthStallTimer), so a
   button the student is waiting on gets a ceiling. The call itself is not
   cancelled — it may still land later. */
function withTimeout(p, ms){
  let timer;
  return Promise.race([p, new Promise((_, rej)=>{ timer = setTimeout(()=>rej(new Error('timeout')), ms); })])
    .finally(()=>clearTimeout(timer));
}
/* Categories whose new value is computed FROM the old one: a streak count, an
   all-time best, a rep tally. If loadProgress() never read the doc, every one
   of them restarts from zero — and because flushSave writes {merge:true},
   Firestore happily merges that zero-based leaf over the real one (streak 15 →
   1; a 10/10 arcade best → 4; 47 reps → 1). The other categories are safe to
   keep writing: skills, responses and completed are statements the student
   makes outright this session, and merge leaves every key they didn't touch
   alone — PROVIDED the map has at least one key in it. One exception inside
   responses: a PR slot is a HISTORY built from its old value (onResponseChange),
   and an array is replaced whole, so after a failed load a new PR entry would
   replace the stored history with a one-entry one. Those keys are held back
   instead (flushSave sends responses without them; onResponseChange says "Not
   saving"). An EMPTY map is the
   exception: Firestore puts the bare field in the update mask and REPLACES
   the stored map with {} (every "I've got it", every rating, gone). After a
   failed load an empty map means "unknown", not "nothing", so flushSave drops
   it from the payload — see LOAD_FAILED_EMPTY_MAPS. So we hold back only
   these four whole categories, and only until a load succeeds — skipping a
   save costs one session's streak bump; letting it through costs the record
   itself. */
const LOAD_DEPENDENT_SAVE_KEYS = new Set(['streak','games','practiceLog','exitChecks']);
/* The whole-map categories flushSave sends that a failed load leaves EMPTY
   (loadProgress's catch). Each is dropped from the payload while empty after a
   failed load — see the comment at the drop in flushSave. Pinned by checks.mjs
   1bo: a new whole-map payload field must be added here or to its list of
   fields that can't wipe a map. */
const LOAD_FAILED_EMPTY_MAPS = ['skills','responses','completed','classActivities','caSteps'];
function queueSave(...keys){
  if(!currentUser) return;
  progressLoadRetryNoteChange();   // after a failed sign-in read: a change stops the background retry now
  keys.forEach(k=>{ if(!(progressLoadFailed && LOAD_DEPENDENT_SAVE_KEYS.has(k))) _dirtyKeys.add(k); });
  // Everything asked for was held back — say so rather than flash a false
  // "Saved ✓" (or arm a flush with nothing in it).
  if(!_dirtyKeys.size){ setSaveMsg('save.notSaving'); return; }
  if(_dirtyKeys.has('place')) saveLocalPlace();   // local mirror, immediate
  /* Dev bypass never signs in to Firebase Auth, so every Firestore write under
     that uid is rejected by the rules — arming a flush only buys five failed
     retries and a "save failed" flash. Say plainly that nothing is being saved
     (the local place mirror above still runs, which is what devBypass's
     restoreLocalPlace() reads back). */
  if(isLookOnlyUser()){ _dirtyKeys.clear(); if(!isGuestUser()) setSaveMsg('save.notSaving'); return; }   // a guest is told once, by the guest bar, not by a "check the internet" line
  _saveFailCount = 0;   // a fresh user action gets its own full retry budget
  clearTimeout(saveTimer);
  setSaveMsg('save.saving');
  saveTimer = setTimeout(flushSave, 800);
}
async function flushSave(){
  if(!currentUser) return;
  if(isLookOnlyUser()){ _dirtyKeys.clear(); return; }   // belt and braces: queueSave already sends nothing for dev bypass or a guest
  const keys = _dirtyKeys; _dirtyKeys = new Set();
  if(!keys.size) return;
  let flushDone;
  const thisFlush = _flushP = new Promise(r=>{ flushDone = r; });
  /* Each category is sent WHOLE, not just the keys this tab touched. What
     that does and doesn't cost: Firestore's {merge:true} merges a map field
     key by key (which is exactly why removing one needs the
     FieldValue.delete() sentinels below — omitting it would not remove it).
     So a second tab's ADDED keys are never lost. The one real exposure is a
     key BOTH tabs hold: this tab's copy, read when it loaded, overwrites the
     other tab's newer value. Fixing that properly means tracking dirtiness
     per key rather than per category — a change to the save path, not a
     comment. Left alone deliberately. */
  const payload = { name:currentUser.displayName||'', email:currentUser.email||'' };
  if(keys.has('skills'))    payload.skills    = progress;
  if(keys.has('place')){    payload.lastModule = lastModuleNum; payload.lastSet = lastSetId||null; }
  /* After a failed load a PR history (an array) was built from nothing:
     sending it would replace the stored history whole, so it is held back.
     The student's other answers in this save still go. */
  if(keys.has('responses')) payload.responses = progressLoadFailed
    ? Object.fromEntries(Object.entries(responses).filter(([, v])=>!Array.isArray(v)))
    : responses;
  let sentDeletes = null;
  let sentCaDeletes = null;
  let sentStepDeletes = null;
  // Copies, so the FieldValue.delete() sentinels stamped in below never leak
  // into local state.
  if(keys.has('completed'))       payload.completed       = Object.assign({}, completed);
  if(keys.has('classActivities')) payload.classActivities = Object.assign({}, classActivities);
  if(keys.has('caSteps'))         payload.caSteps         = Object.assign({}, caStepDone);
  // Whole map, {merge:true} as everywhere else. No delete path: a student
  // never removes an exit-check result, only adds or (on a retake) replaces one.
  if(keys.has('exitChecks')) payload.exitChecks = exitChecks;
  if(keys.has('games'))     payload.games     = games;
  if(keys.has('streak'))    payload.streak    = streak;
  if(keys.has('practiceLog')) payload.practiceLog = practiceLog;
  if(keys.has('period'))    payload.period    = studentPeriod;
  try{
    await ensureDb();
    /* Module 4/5 swap: this write must never land on a doc
       still in the old numbering, or the next load swaps its new keys the
       wrong way — so the move (or, for a doc with nothing to move, just its
       marker) lands first. Resolves at once after the first success; a
       rejection is an ordinary failed save, retried below. See swap45Commit. */
    await swap45Commit();
    /* So the stored doc is now marked, or gone: a page that read it marked (swap45Done) and is still open after the
       teacher's Delete re-creates it with this write (the stated limit, teacher-remove.js). It must be born marked,
       or the next sign-in reads this page's new-numbered maps as old and swaps them.
       Merging the marker into a marked doc changes nothing. */
    payload.migrations = { swap45: true };
    /* The delete sentinels are stamped in HERE, after ensureDb(), and not
       where the payload is assembled: `firebase.firestore` doesn't exist
       until the Firestore SDK has actually loaded, so building them earlier
       would throw a TypeError from OUTSIDE this try — an unhandled rejection that
       raises the global "Something went wrong" banner instead of the ordinary
       save-failed retry. Un-marking a step with the SDK still unloaded (a
       first visit that went offline, or a blocked CDN) is enough to do it. */
    // Each entry is [key, seq] — see completedDeletes for why the seq rides along.
    if(payload.completed && completedDeletes.size){
      sentDeletes = [...completedDeletes];
      sentDeletes.forEach(([k])=>{ payload.completed[k] = firebase.firestore.FieldValue.delete(); });
    }
    if(payload.classActivities && classActivitiesDeletes.size){
      sentCaDeletes = [...classActivitiesDeletes];
      sentCaDeletes.forEach(([k])=>{ payload.classActivities[k] = firebase.firestore.FieldValue.delete(); });
    }
    if(payload.caSteps && caStepDeletes.size){
      sentStepDeletes = [...caStepDeletes];
      sentStepDeletes.forEach(([k])=>{ payload.caSteps[k] = firebase.firestore.FieldValue.delete(); });
    }
    /* A failed load left these maps empty, and an empty map sent with
       {merge:true} REPLACES the server's map instead of merging into it (the
       bare field lands in the update mask). So after a failed load, an empty
       whole-map category is dropped here — last, after the delete sentinels
       are stamped, so a map holding only sentinels (a step ticked and
       un-ticked this session) still goes, and a re-tick that emptied the
       delete set during the await above can't slip an empty map through.
       A NON-empty map is the student's own new work, and merge keeps the
       rest. checks.mjs 1bo pins this list against every whole-map payload
       field in this function. */
    if(progressLoadFailed){
      LOAD_FAILED_EMPTY_MAPS.forEach(f=>{
        if(payload[f] && !Object.keys(payload[f]).length) delete payload[f];
      });
    }
    await db.collection('progress').doc(currentUser.uid).set(payload,{merge:true});
    // Only now that the write landed: retire the deletes it carried — each
    // one only if it is still the SAME un-mark this write sent. A key
    // re-ticked and un-ticked again during the write has a newer seq and
    // stays queued for the next flush.
    const retire = (sent, queue)=>{ if(sent) sent.forEach(([k, seq])=>{ if(queue.get(k) === seq) queue.delete(k); }); };
    retire(sentDeletes, completedDeletes);
    retire(sentCaDeletes, classActivitiesDeletes);
    retire(sentStepDeletes, caStepDeletes);
    setSaveMsg('save.saved', 2000);
    _saveFailCount = 0;
    /* A period save landing closes the picker and refreshes the gate — win
       here rather than only in periodPick's own synchronous await, so a
       DELAYED auto-retry (this function, called again by its own catch
       branch below) also clears a modal that periodPick already gave up on
       and left showing "answer didn't save, try again". */
    if(keys.has('period') && document.getElementById('period-overlay')){
      closePeriodPicker();
      refreshOpenClassActivitiesScreen();
      applyActivityGate();   // picking CAS lifts the gate even off this screen
    }
  } catch(e){
    keys.forEach(k=>_dirtyKeys.add(k));   // keep dirty so the next save retries
    _saveFailCount++;
    clearTimeout(saveTimer);
    if(_saveFailCount <= SAVE_MAX_AUTO_RETRIES){
      setSaveMsg('save.failed');
      saveTimer = setTimeout(flushSave, 3000);
    } else {
      // Stop auto-retrying (a persistently rejected write — e.g. dev-bypass
      // mode, or a blocked account — would otherwise loop forever). The
      // dirty keys stay queued; the next real save (queueSave) resets the
      // counter and tries again.
      setSaveMsg('save.notSaving');
    }
  } finally {
    flushDone();
    if(_flushP === thisFlush) _flushP = null;
  }
}
function saveResponses(){ queueSave('responses'); }

/* Un-marked step keys awaiting a Firestore delete. flushSave writes with
   set(…,{merge:true}), which preserves any key missing from the payload — so
   `delete completed[key]` alone never un-marks the step server-side. Each
   un-marked key is queued here, written as FieldValue.delete() on the next
   flush, and cleared only after that write lands (a failed write retries it,
   same as the dirty keys).
   A Map of key → the seq of the un-mark that queued it, not a Set: untick,
   re-tick, untick again while the first delete's write is still in flight
   (2 s+ on school Wi-Fi) would let that first write's success retire the
   SECOND un-mark too — the next flush would carry no delete, the re-tick's
   `true` would stand on the server, and the step would come back done at
   next sign-in. flushSave retires an entry only if its seq still matches. */
let _deleteSeq = 0;
let completedDeletes = new Map();
function onCompleteChange(key, isDone){
  if(isDone){ completed[key] = true; completedDeletes.delete(key); }
  else { delete completed[key]; completedDeletes.set(key, ++_deleteSeq); }
  saveCompleted();
}
function saveCompleted(){ queueSave('completed'); }

// Same shape as completed/completedDeletes/onCompleteChange/saveCompleted
// above, for In-Class Activities' own top-level Firestore field.
let classActivitiesDeletes = new Map();
function onClassActivityChange(id, isDone){
  if(isDone){ classActivities[id] = true; classActivitiesDeletes.delete(id); }
  else { delete classActivities[id]; classActivitiesDeletes.set(id, ++_deleteSeq); }
  saveClassActivities();
}
function saveClassActivities(){ queueSave('classActivities'); }
/* Class-activity step and practice-card check ticks ("ca-18:0", "ca-18:c2"):
   the student's own top-level `caSteps` field, same set/delete shape as
   classActivities above. Kept in Firestore, not on the Chromebook, so they
   follow the student to any device and never reset. */
let caStepDeletes = new Map();
function onCaStepChange(key, isDone){
  if(isDone){ caStepDone[key] = true; caStepDeletes.delete(key); }
  else { delete caStepDone[key]; caStepDeletes.set(key, ++_deleteSeq); }
  queueSave('caSteps');
}
function saveExitChecks(){ queueSave('exitChecks'); }
function saveGames(){ queueSave('games'); }   // per-game bests (games arcade, coach.js)
function saveStreak(){ queueSave('streak'); }

function saveProgress(){ queueSave('skills','place'); }

/* Site-wide practice streak, independent of any one game (coach-strum.js's
   rrSetDone applies the same day-string rule to Riff Roulette). Weekends never
   break it: dayStreakContinues, app/boot.js. */
function dayStr(d){
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function bumpPracticeStreak(){
  if(!currentUser || isLookOnlyUser()) return;
  const today = dayStr(new Date());
  if(streak.lastDay === today) return;
  streak.count = dayStreakContinues(streak.lastDay, today) ? (streak.count || 0) + 1 : 1;
  streak.lastDay = today;
  saveStreak();
}
let _saveMsgT = null;
// `key` is an i18n key (or '' to clear) — save-ind elements are tagged
// data-i18n so a language switch mid-message (e.g. still showing "Saving…"
// when the toggle is hit) re-resolves it instead of staying stuck in
// whichever language it was first drawn in.
function setSaveMsg(key, clearAfterMs){
  /* "Saved ✓" only when nothing is left to send: a write that lands while a
     newer change is still waiting out the debounce has not saved THAT one,
     and the next flush will report it either way. */
  if(key === 'save.saved' && _dirtyKeys.size){ key = 'save.saving'; clearAfterMs = 0; }
  clearTimeout(_saveMsgT);
  document.querySelectorAll('.save-ind').forEach(el=>{
    if(key){ el.textContent = t(key); el.setAttribute('data-i18n', key); }
    else { el.textContent = ''; el.removeAttribute('data-i18n'); }
  });
  if(clearAfterMs) _saveMsgT = setTimeout(()=>setSaveMsg(''), clearAfterMs);
}

/* ── Usage counts: which tools students open ───────────────────────────────
   A DELIBERATE open of a tool adds 1 to toolOpens[<tool id>]
   in the student's OWN progress doc, as songOpens does for the Songs page's
   extra songs (app/explore.js songsLibraryOpen): one whole number per tool,
   nothing else. No time, no log of events, nothing about the student beyond
   what the doc already holds. The console's Usage view (teacher-usage.js)
   shows, per tool, how many students opened it and the total.
   The ids and who counts them (one call per tap, never per render):
     tuner, metronome, timer   fab-tools.js togglePopup (a popup opening)
     coach, strum-check        coach-core.js coachOpen (a Listening Coach card)
     game-<key>                coach-hub.js gamesOpenGame (an Arcade game from
                               the hub, or Free play's Riff Roulette)
     card-song, card-practice  app/activities-2.js caCountCardOpen (an In-Class
                               practice card opened by a tap: a whole-song
                               play-along, or any other practice card)
     mr-record                 app/review.js startRec (Module Review's Record)
     journey-<slug>            openJourneyTab below (a Song Journey page opened
                               from this site's buttons) and countJourneyLinkClick
                               below (a Journey link in a step's text); the
                               Journey pages have their own save code and count
                               nothing themselves
   Not counted: a render or a reload that reopens something (a deep link), the
   teacher account and the dev bypass (isGatePreviewer), the console
   (IS_TEACHER_MODE), a signed-out visitor, and a tap inside a locked set's
   read-only preview (a .set-peek panel) or a locked Module Review.
   FEWER WRITES: the opens of TOOL_OPENS_FLUSH_MS go out together as ONE
   merge-write of increment()s (atomic, so two tabs never overwrite each
   other), and whatever is pending goes when the tab is hidden (app/start.js)
   or the student signs out (flushBeforeLeaving, app/boot.js). Never part of
   flushSave()'s payload (a failed progress load cannot touch it, 1bo), never
   shown, never throws: a refused or failed write is dropped, and a tab closed
   first loses its last few counts (light counts, not work). Waited on in two
   places only, both the Tuning Simulator's open, which leaves this page: it
   waits for its write's answer at most a second, and not at all offline (the
   Games card, gamesOpenGame in coach-hub.js; a link in a step's text,
   simLinkClick below).
   SHARED CHROMEBOOK: the pending counts carry the uid they were made under,
   and are written only while BOTH this page and Firebase still have that
   student signed in, so a count can never land in the next student's doc; a
   switch drops them. Start over keeps toolOpens (it is in no
   START_OVER_GROUPS group, like songOpens); Delete removes it with the doc;
   the backup and "Download this student's data" carry the doc as stored. The
   write can create the doc (name and email ride along, as songsLibraryOpen's
   do: no nameless row in the console); see the Module 4/5 note at the top of
   this file. */
const TOOL_OPENS_FLUSH_MS = 30000;
const TOOL_OPEN_ID_RE = /^[a-z][a-z0-9-]{0,39}$/;
let toolOpensPending = null;   // { uid, counts: { id: n }, timer } — this page's opens not sent yet
function countToolOpen(id, el){
  try {
    if(IS_TEACHER_MODE || !currentUser || !currentUser.uid || isGatePreviewer()) return;
    if(typeof id !== 'string' || !TOOL_OPEN_ID_RE.test(id)) return;
    // A locked set's read-only preview, or a locked Module Review: looking, not using.
    if(el && typeof el.closest === 'function' && el.closest('.week-panel.set-peek, .week-panel.mr-locked')) return;
    const uid = currentUser.uid;
    if(toolOpensPending && toolOpensPending.uid !== uid){ clearTimeout(toolOpensPending.timer); toolOpensPending = null; }
    if(!toolOpensPending) toolOpensPending = { uid, counts: Object.create(null), timer: setTimeout(flushToolOpens, TOOL_OPENS_FLUSH_MS) };
    toolOpensPending.counts[id] = (toolOpensPending.counts[id] || 0) + 1;
  } catch(e) { /* a count is never worth an error */ }
}
/* Returns the write's promise (settled when Firestore answers, never rejected), or null when nothing was sent. Only
   the Tuning Simulator's open waits on it, briefly (gamesOpenGame, coach-hub.js; simLinkClick below); every other
   caller ignores it. */
function flushToolOpens(){
  const p = toolOpensPending;
  toolOpensPending = null;
  if(!p) return null;
  try {
    clearTimeout(p.timer);
    if(isLookOnlyUser()) return null;   // a guest or the dev bypass counts nothing
    // Still this student, for the page AND for Firebase (a tab frozen across a switch hears of it late).
    if(!(currentUser && currentUser.uid === p.uid && auth && auth.currentUser && auth.currentUser.uid === p.uid)) return null;
    if(!db || typeof firebase === 'undefined' || !firebase.firestore || !firebase.firestore.FieldValue) return null;
    const inc = {};
    Object.keys(p.counts).forEach(k => { inc[k] = firebase.firestore.FieldValue.increment(p.counts[k]); });
    if(!Object.keys(inc).length) return null;
    const data = { name: currentUser.displayName || '', email: currentUser.email || '', toolOpens: inc };
    /* Module 4/5 (the note at the top of this file): a page that knows the stored doc is marked (swap45Done) knows it
       is marked or gone, and after a teacher's Delete this write re-creates it, so it must be born marked as flushSave's
       is, or a Journey tick written to it next goes in as the old layer and the next save's marker keeps it there
       (tools/save-loop.mjs S31). Not before that is known: a new student's first save moves a Journey
       tick written meanwhile (swap45Commit). */
    if(swap45Done) data.migrations = { swap45: true };
    return db.collection('progress').doc(p.uid).set(data, { merge: true }).catch(() => {});
  } catch(e) { /* dropped: see above */ return null; }
}
/* Every Song Journey link the site opens: the page in a new tab (this one
   stays, so its count is sent as usual), counted by the page's slug. */
function openJourneyTab(href){
  const m = /tabs\/([a-z0-9-]+)\.html/.exec(String(href || ''));
  if(m) countToolOpen('journey-' + m[1]);
  window.open(href, '_blank', 'noopener');
}
/* A Song Journey link written into a step's text (<a href="tabs/<slug>.html"
   target="_blank"> in the module files), from the document's click listener
   (app/start.js): one count per click, not in a locked set's preview (the link
   is passed). A link with its own onclick goes through openJourneyTab already
   (a Songs row's song-thread-link) and is left to it, so nothing counts twice. */
function countJourneyLinkClick(e){
  try {
    const a = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('a[href]') : null;
    if(!a || a.hasAttribute('onclick')) return;
    const m = /^tabs\/([a-z0-9-]+)\.html(?:[?#]|$)/.exec(a.getAttribute('href') || '');
    if(m) countToolOpen('journey-' + m[1], a);
  } catch(e2) { /* a count is never worth an error */ }
}
/* A Tuning Simulator link written into a step's text (<a href="tuning-sim.html"> in Module 1's tuner section and
   class activity ca-92), from the document's click listener (app/start.js): one count, the same id as the Games
   card ('game-tuningsim', gamesOpenGame in coach-hub.js), not in a locked set's preview. The link opens the page in
   THIS tab, and an unanswered write dies with the page, so the count is sent now and the page leaves once Firestore
   answers, at most SIM_LINK_WAIT_MS later, exactly like the Games card (review R1-3 there). Offline, or nothing to
   send (a guest, the console): the browser follows the link at once. In a locked set's preview the link counts
   nothing, but other counts still pending go now and the link waits for them like any other. A click that opens
   another tab or window (Ctrl / Cmd / Shift, a target): counted, never held. Alt + click (a download): not counted. A middle click is an auxclick, not a click:
   not counted. A second click during the wait does nothing: one count, one page load. Back from the back-forward
   cache mid-wait (simLinkRestored): the wait ends, and its late answer or timer never takes the student away (each
   wait has its own number, simLinkWait). */
const SIM_LINK_WAIT_MS = 1000, SIM_LINK_GAME = 'tuningsim';   // its GAMES_META key (coach-hub.js)
let simLinkLeaving = false, simLinkWait = 0;
function simLinkClick(e){
  try {
    const a = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('a[href]') : null;
    if(!a || a.hasAttribute('onclick') || !/^tuning-sim\.html(?:[?#]|$)/.test(a.getAttribute('href') || '')) return;
    if(simLinkLeaving){ e.preventDefault(); return; }
    if(e.altKey) return;   // Alt + click saves the page as a file: not an open
    countToolOpen('game-' + SIM_LINK_GAME, a);
    // Another tab or window (Ctrl / Cmd / Shift, a target): this page stays, so the count is sent as usual.
    if(e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey || (a.target && a.target !== '_self')) return;
    const sent = flushToolOpens();
    if(!sent || typeof sent.then !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    e.preventDefault();
    simLinkLeaving = true;
    const href = a.href, mine = ++simLinkWait;
    const go = () => { if(!simLinkLeaving || mine !== simLinkWait) return; simLinkLeaving = false; location.href = href; };
    sent.then(go, go);
    setTimeout(go, SIM_LINK_WAIT_MS);
  } catch(e2) { /* a count is never worth an error; the link still works */ }
}
function simLinkRestored(e){ if(e && e.persisted){ simLinkLeaving = false; simLinkWait++; } }

/* ── Song favorites: the stars on the Songs page ──────────────────────────
   (Jonathan, 2026-12-13: "a favorites button for students to build a favorites menu of their own".) A star on a
   Songs row puts songFavs[<song key>] = true in the student's OWN progress doc; taking it off deletes that key. The
   key is the song's ENGLISH title folded by songsSongKey (songsFavKeyOf, app/explore.js), the same in both
   languages. A tap is ONE merge-write of that one key, { name, email, songFavs: { <key>: true } } or the same with
   FieldValue.delete(): never part of flushSave()'s payload (a failed progress load cannot touch it, 1bo), never
   shown as "saving", never throws. The console's Songs view counts, per song, the students who starred it
   (teacherFetchStudents keeps only what songFavsClean keeps).
   LOOK-ONLY: a guest, the dev bypass, the teacher previewing the student page (isGatePreviewer) and the console
   (IS_TEACHER_MODE): the star flips for this page only and nothing is written.
   OPTIMISTIC: the star flips at once. A write that fails (refused, or the Firestore SDK never loads) puts the star
   back to what the stored doc is known to hold (songFavsSaved: the doc as read, then every star write Firestore took;
   after a failed read, only those), unless the student has tapped that star again since (the newer tap decides), and
   nothing else changes. Not "the opposite of the failed tap": two taps that both fail would end on the wrong side
   (review R1-1; tools/save-loop.mjs F4, F5; a landed star then a refused tap: F6). Offline,
   the write waits in Firestore's own queue for the connection; a tab closed first, or a Sign out (the page reloads:
   signOut does not wait for a star, as for the usage counts), loses it: a star, not work.
   SHARED CHROMEBOOK: a tap writes only while BOTH this page and Firebase have the student signed in whose page made
   it (checked before and after the SDK load), so a star can never land in the next student's doc. The stars in memory
   (songFavs), this session's own taps (songFavsMine) and what the stored doc holds (songFavsSaved) belong to one
   student: loadProgress empties the taps at every sign-in read and the read sets the other two, before anything is
   drawn; the signed-out branch (app/start.js) empties all three; a write's answer changes them only while the page
   still has the student who tapped.
   LOADING: the sign-in read gives songFavs (songFavsClean: only keys of songsSongKey's shape with the value true,
   at most SONG_FAVS_MAX); a failed read leaves none and writes none. The late load after a failed read
   (progressLoadRetryNow) applies the doc and then this session's own taps on top (songFavsFromDoc), so a star made
   before the doc came back stays as the student left it. A tap is not a "change" that stops that late load
   (progressWorkSnapshot leaves songFavs out): the late load replaces nothing a tap made.
   Start over keeps songFavs (it is in no START_OVER_GROUPS group, like songOpens and toolOpens); Delete removes it
   with the doc; the backup and "Download this student's data" carry the doc as stored. The write can create the
   doc (name and email ride along, as songsLibraryOpen's do: no nameless row in the console); Module 4/5: the marker
   rule of flushToolOpens above (the note at the top of this file). Proofs: checks.mjs 1ch, tools/save-loop.mjs
   (directed F1-F6), tools/shared-chromebook-loop.mjs (family fav). */
const SONG_FAVS_MAX = 200;
const SONG_FAV_KEY_RE = /^[a-z0-9]+(?: [a-z0-9]+)*$/;
let songFavs = {};        // the signed-in student's stars: { <song key>: true }
let songFavsMine = {};    // this session's own taps: { <song key>: { on, seq } }, laid over a doc that loads late
let songFavsSaved = {};   // what the stored doc is known to hold: { <song key>: true } (OPTIMISTIC, above)
let songFavSeq = 0;
function songFavIsKey(k){ return typeof k === 'string' && k.length > 0 && k.length <= 80 && SONG_FAV_KEY_RE.test(k); }
/* A student-written map, kept the careful way: only song keys with the value true, at most SONG_FAVS_MAX of them.
   The console's roster read (teacherFetchStudents, teacher-core.js) keeps the same rule, written out there: harnesses
   lift that function alone into their own context. */
function songFavsClean(raw){
  const out = {};
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for(const k of Object.keys(raw)){
    if(n >= SONG_FAVS_MAX) break;
    if(raw[k] === true && songFavIsKey(k)){ out[k] = true; n++; }
  }
  return out;
}
/* The doc's stars with this session's own taps on top. Also keeps the doc's own as what the stored doc holds
   (songFavsSaved): the read's two callers, progressApplyDoc and resetLoadedProgress (no doc, or a failed read: none). */
function songFavsFromDoc(raw){
  songFavsSaved = songFavsClean(raw);
  const out = Object.assign({}, songFavsSaved);
  Object.keys(songFavsMine).forEach(k => { if(songFavsMine[k].on) out[k] = true; else delete out[k]; });
  return out;
}
/* Star (on) or unstar one song: memory first, then the write. Returns the write's promise (true when Firestore took
   it, false when it failed and the star was put back, null when nothing was sent), or null for a key that is no song
   key. Never rejects, never throws. `repaint` is called after a failed write puts the star back (to songFavsSaved). */
function songFavSet(key, on, repaint){
  try {
    if(!songFavIsKey(key)) return null;
    on = on === true;
    if(on) songFavs[key] = true; else delete songFavs[key];
    const seq = ++songFavSeq;
    songFavsMine[key] = { on, seq };
    if(IS_TEACHER_MODE || !currentUser || !currentUser.uid || isGatePreviewer()) return null;   // look-only: this page only
    const uid = currentUser.uid;
    const stillHere = () => !!(currentUser && currentUser.uid === uid && auth && auth.currentUser && auth.currentUser.uid === uid);
    if(!stillHere()) return null;   // Firebase has moved on to another student: this page is about to reload
    const p = songFavWrite(uid, key, on, stillHere).catch(() => false);
    return p.then(ok => {
      const same = !!(currentUser && currentUser.uid === uid);
      if(ok === true && same){ if(on) songFavsSaved[key] = true; else delete songFavsSaved[key]; }   // Firestore took it
      if(ok !== false) return ok;
      /* Put the star back to what the stored doc holds: only for the same student, and only when this is still their
         last tap on that star. */
      const mine = songFavsMine[key];
      if(same && mine && mine.seq === seq){
        if(songFavsSaved[key] === true) songFavs[key] = true; else delete songFavs[key];
        delete songFavsMine[key];
        if(typeof repaint === 'function'){ try { repaint(); } catch(e) {} }
      }
      return false;
    });
  } catch(e) { return null; }
}
/* The write itself: one merge-write of one key to the student's own doc. Resolves true, null (not this student any
   more: nothing sent) or rejects. */
async function songFavWrite(uid, key, on, stillHere){
  await ensureDb();
  if(!db || typeof firebase === 'undefined' || !firebase.firestore || !firebase.firestore.FieldValue) throw new Error('songFavs: Firestore not available');
  if(!stillHere()) return null;
  const data = { name: currentUser.displayName || '', email: currentUser.email || '', songFavs: { [key]: on ? true : firebase.firestore.FieldValue.delete() } };
  if(swap45Done) data.migrations = { swap45: true };
  await db.collection('progress').doc(uid).set(data, { merge: true });
  return true;
}
