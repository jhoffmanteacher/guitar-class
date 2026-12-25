/* Shared script for the Song Journey pages (tabs/*.html) — translate toggle,
   layer accordion, and layer readiness checkboxes. Each page sets `var SONG_ID = '...'`
   in its own inline <script> before loading this file.
   Readiness saves into the SAME Firestore doc the main app uses
   (progress/{uid}), under songReady.<song-id>.<layer> — so no new
   collections and no security-rule changes. If the student isn't signed
   in, or a school filter blocks the Firebase SDK, the highlight quietly
   stays session-only (same behavior the page always had). */
var fbUser = null, fbDb = null, saveTimer = null, dirty = false;
/* Practice minutes (../practice-minutes.js, loaded after this file) counts
   the student's work on this page too. It asks for the signed-in student
   (only once the Firestore SDK has landed, so a write can actually go out)
   and the Firestore handle. No UI here. `period` (and pmDocPeriod, which
   feeds it) is read by the Top 5 (2026-11-04): a Journey page writes this
   week's minutes under the student's class period too. */
var pmDocPeriod = '', pmDocPeriodUid = '';
/* The teacher's Delete marker for the student, from this page's class-settings read (pmLoadWeekGoals): { uid, del }.
   null until that read answers, and again from a sign-out (a later sign-in reads it afresh). */
var pmResetRead = null;
window.PM_HOST = {
  ui: false,
  user: function(){ return (fbUser && fbDb && !fbUser.isAnonymous && typeof firebase !== 'undefined') ? firebase.auth().currentUser : null; },   // an anonymous (guest) user is look-only: no minutes
  db: function(){ return fbDb; },
  /* Seconds other pages left on this Chromebook are picked up only when this page's settings read has answered and
     holds no Delete newer than the one this Chromebook cleared its copies for (gc-resetSeen:<uid>, written by the main
     site: app/save.js progressDeviceReset). This page clears nothing itself; after a Delete it leaves them for the main
     site's next sign-in. A Start over keeps practice minutes, so only the Delete counts here (2026-11-26). */
  localOk: function(){
    var u = fbUser, seen = 0;
    if(!u || !pmResetRead || pmResetRead.uid !== u.uid) return false;
    try { seen = Number(localStorage.getItem('gc-resetSeen:' + u.uid)) || 0; } catch(e) {}
    return !(pmResetRead.del > seen);
  },
  period: function(){
    var known = false;
    try {
      var c = JSON.parse(localStorage.getItem('caPeriodOverride') || 'null');
      if(c && fbUser && c.uid === fbUser.uid){ if(c.v) return c.v; known = true; }
    } catch(e) {}
    /* The student's own answer counts only once THIS device has read their teacher's override (the main page stores it for every student,
       empty or not): a device that has not, answering 7 where the main page says 4, would flip the Top 5 doc's period back and forth.
       Only the answer read for THIS student: a Journey tab left open across a shared-Chromebook switch must not hand the next student the last one's. */
    return (known && fbUser && pmDocPeriodUid === fbUser.uid) ? pmDocPeriod : '';
  }
};
/* This week's practice-minutes goal (2026-11-09). The teacher can set it for one week from the console; it lives in
   config/class.pmWeekGoals, which this page does not otherwise read (the gate read below is switched off). ONE get() of
   that doc each time sign-in resolves to a student (the auth handler below), handed to the engine (PM.setWeekGoals, ../practice-minutes.js). Class data, not a student's, so
   a student switch changes nothing here. A failed read, or no doc, leaves the engine's last known map (its localStorage copy).
   Fire and forget: nothing on this page waits for it. The same read gives the student's Delete marker (pmResetRead, for
   PM_HOST.localOk); a failed read leaves it unknown, and other pages' seconds wait. */
function pmLoadWeekGoals(db){
  var uid = fbUser && fbUser.uid;   // the student this read is for: the auth handler sets fbUser just before the call
  var gen = loadGen;                // a read that answers after a sign-out or another sign-in says nothing about this one
  try {
    db.collection('config').doc('class').get().then(function(snap){
      if(snap && snap.exists && window.PM && typeof PM.setWeekGoals === 'function') PM.setWeekGoals((snap.data() || {}).pmWeekGoals);
      var del = Number((((snap && snap.exists && snap.data()) || {}).progressDeleted || {})[uid]);
      if(uid && gen === loadGen) pmResetRead = { uid: uid, del: isFinite(del) && del > 0 ? del : 0 };
    }).catch(function(){});
  } catch(e) {}
}
/* A rating clicked before Firebase auth resolved — flush it as soon as
   fbUser exists (see queueSave / the onAuthStateChanged handler).

   `authSettled` bounds that to the PAGE-BOOT race only, and it matters on a
   shared Chromebook. Firebase auth persistence is shared across tabs, so a
   journey page left open while signed out will receive an onAuthStateChanged
   for whoever signs in NEXT — in another tab, minutes later. Flushing
   pendingSave on that would write the previous student's ratings straight
   into the new student's doc, unprompted, and {merge:true} would overwrite
   their real values for those layers. So: keep the pending ratings only for
   the first auth resolution after load (the student who was already sitting
   here), and on any later change of user, throw them away instead (the
   resetReadyUi() calls in the onAuthStateChanged handler).

   `sdkFailed` is sticky because the failure is: once the Firestore script
   404s, fbUser never arrives, so every subsequent click needs to be told,
   not just the one that raced the onerror. */
var pendingSave = false, authSettled = false, sdkFailed = false;
var userInteracted = false;

/* Always open at the very top — regardless of a #layer-N hash in the URL
   (deep links, "resume where you left off" buttons) or the browser
   restoring a previous scroll position on back/forward navigation. The
   hash still opens the right layer (see openFromHash below); it just
   shouldn't scroll the page there on first load. */
if('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
window.addEventListener('load', function(){ window.scrollTo(0, 0); });
/* The scrollTo calls above could not beat a BARE '#layer-N' (2026-10-12).
   That hash is also the layer's element id, so the browser jumps to it on
   its own, and Chrome does that only once parsing has finished (after
   every deferred script, so after this file) and re-applies it until
   load. A scrollTo(0, 0) made while the page is still at 0 moves nothing,
   so it never cancels the jump: the-cure.html#layer-3 opened at y=793,
   luna.html#layer-4 at 819. '#layer-N&from=...' always opened at the top
   because no element has that id. So: while parsing is still going on,
   end a hash that names an element with '&' — the separator hashParts()
   already splits on, so 'layer-N' still picks the open layer — and the
   browser has nothing to jump to. Covers every bare '#layer-N' link,
   including the hand-written ones in module step text. Needs this file to
   load at the end of <body> (it does on all six pages), so the layer
   elements exist when it looks for them. */
(function(){
  var h = (location.hash || '').slice(1);
  var id; try { id = decodeURIComponent(h); } catch(e){ id = h; }
  if(h && history.replaceState && document.getElementById(id)) history.replaceState(history.state, '', '#' + h + '&');
})();

/* Spanish toggle — hand-written translations, no Google Translate.
   Every translatable element in a Journey page carries a data-es attribute
   holding its Spanish innerHTML; switching to Spanish stashes the English
   original in data-en-html and swaps, switching back restores it. The
   shared Tuner/Timer/Metronome popups keep their data-i18n keys (i18n.js
   handles those via setLang → applyI18n), and journey.js's own dynamic
   strings go through t() — i18n.js loads synchronously BEFORE this file
   on every Journey page, so t()/getLang() exist even at parse time. */
function applyJourneyLang(lang){
  document.querySelectorAll('[data-es]').forEach(function(el){
    if(lang === 'es'){
      if(el.dataset.enHtml === undefined) el.dataset.enHtml = el.innerHTML;
      el.innerHTML = el.dataset.es;
    } else if(el.dataset.enHtml !== undefined){
      el.innerHTML = el.dataset.enHtml;
    }
  });
  var btn = document.getElementById('btn-translate');
  var lbl = document.getElementById('translate-label');
  if(btn) btn.classList.toggle('active', lang === 'es');
  if(lbl){
    lbl.textContent = (lang === 'es') ? 'English' : 'Español';
    // The label names the OTHER language, in that language — tag it so a
    // screen reader says "Español" in Spanish (same as syncTranslateBtn in app/audio-ui.js).
    lbl.lang = (lang === 'es') ? 'en' : 'es';
  }
  updateProgressPill();
}
function toggleTranslate(){
  setLang(getLang() === 'es' ? 'en' : 'es');
  /* the gc-langchange listener below does the page swap */
}
window.addEventListener('gc-langchange', function(e){ applyJourneyLang(e.detail.lang); });

/* ── Layer accordion ──
   One layer open at a time. Collapsed = `.closed` on `section.layer`
   (CSS hides `.layer-body`) — class toggling only, never innerHTML
   re-render, so in-progress state (rating selections) survives a
   collapse/expand cycle. */
function allLayers(){
  return Array.prototype.slice.call(document.querySelectorAll('.layer'));
}

/* Bonus layers (.bonus) carry no rating widget, so the progress pill and the
   first-unrated-layer scan only look at core layers — a bonus layer would
   otherwise always read as "unrated" and skew both. The accordion itself
   still includes bonus layers (allLayers, above). */
function coreLayers(){
  return Array.prototype.slice.call(document.querySelectorAll('.layer:not(.bonus)'));
}

function closeLayer(section){
  section.classList.add('closed');
  var btn = section.querySelector('.layer-head');
  if(btn) btn.setAttribute('aria-expanded', 'false');
}

function openLayer(section, scroll){
  allLayers().forEach(function(s){ if(s !== section) closeLayer(s); });
  section.classList.remove('closed');
  var btn = section.querySelector('.layer-head');
  if(btn) btn.setAttribute('aria-expanded', 'true');
  // An open whole-song tab is re-measured: a resize while its layer was
  // closed could not size it (a hidden layer measures 0).
  section.querySelectorAll('.ws-fold').forEach(wsReflow);
  // Same rule as app/chordlinks.js's scrollBehavior(): an OS "reduce motion" setting
  // means jump, not slide. Inlined because these pages don't load app.js.
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(scroll) section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

function toggleLayer(btn){
  userInteracted = true;
  var section = btn.closest('.layer');
  if(section.classList.contains('closed')) openLayer(section, false);
  else closeLayer(section);
}

function firstUnreadyLayer(){
  return coreLayers().filter(function(s){
    var box = s.querySelector('.ready-box');
    return box && !box.checked;
  })[0];
}

/* The hash carries up to two things, '&'-separated (journeyHref in app/activities.js):
   'layer-N' (which layer to open) and 'from=<hash without #>' (where on
   the class site the student came from — e.g. class-activities/ca-20).
   hashLayerId() is the first; journeyFrom() the second. Only ever read,
   with one exception: a bare '#layer-N' gets a trailing '&' at load (see
   the top of this file), which neither reader notices. */
function hashParts(){
  return (location.hash || '').replace('#', '').split('&');
}
function hashLayerId(){
  var first = hashParts()[0] || '';
  return first.indexOf('=') === -1 ? first : '';
}
function journeyFrom(){
  var hit = hashParts().filter(function(p){ return p.indexOf('from=') === 0; })[0];
  if(!hit) return '';
  try { return decodeURIComponent(hit.slice(5)); } catch(e){ return ''; }
}
/* Where "Back to class site" goes — the sending card when the site said
   which, otherwise the home page. */
function journeyReturnHref(){
  var from = journeyFrom();
  return '../index.html' + (from ? '#' + from : '');
}
/* Navigability work order 2026-09-23, item 1. The class site opens every
   Journey page in a NEW tab (so the student's place on the site, and the
   5-15 s school-Wi-Fi sign-in, are never thrown away). Before this, the
   crumb link then loaded a second copy of the site into THAT tab — two
   site tabs, the first one still parked on the activity. Now: when this
   tab holds nothing but this page (history.length 1 — the way the site's
   window.open lands here), going back IS closing the tab, which drops the
   student straight onto the tab they came from. If the browser refuses
   (the student typed the URL, or has navigated within the tab), the link
   falls through to a normal load of the return address 300 ms later. */
function wireReturnLink(){
  var a = document.querySelector('.crumb-left a');
  if(!a) return;
  var href = journeyReturnHref();
  a.href = href;
  a.addEventListener('click', function(e){
    if(history.length > 1) return;   // a real page history — let the link navigate
    e.preventDefault();
    window.close();
    setTimeout(function(){ location.href = href; }, 300);
  });
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireReturnLink);
else wireReturnLink();

function openFromHash(scroll){
  var id = hashLayerId();
  if(!id) return false;
  var section = document.getElementById(id);
  if(!section || !section.classList.contains('layer')) return false;
  userInteracted = true;
  openLayer(section, scroll !== false);
  return true;
}

window.addEventListener('hashchange', openFromHash);

/* Printing: show everything — expand all layers and open every fold, so a
   printed handout is the full journey (matches the main app's print rule). */
window.addEventListener('beforeprint', function(){
  allLayers().forEach(function(s){
    s.classList.remove('closed');
    var btn = s.querySelector('.layer-head');
    if(btn) btn.setAttribute('aria-expanded', 'true');
  });
  document.querySelectorAll('details').forEach(function(d){ d.open = true; });
});

/* ── Play-along backing track ──
   The player is only injected on first open (lazy), so the page never
   downloads the track unless the student asks for it. A page can supply
   either a local audio file (data-audio, an <audio> player that loops) or
   a YouTube id (data-video, an embedded iframe).

   A page may also supply a slower stepping-stone tier (data-audio-slow,
   optionally data-audio-slow-metronome) alongside data-bpm / data-bpm-slow.
   The Slow and Metronome toggles are independent, so the audio source is
   picked from whichever of the four combinations is active. Switching the
   Slow toggle mid-song rescales currentTime by the tempo ratio so playback
   resumes at the same musical position instead of the same second.

   A page whose song has a full mix exported may ALSO supply the full twin
   of every file it declares — data-audio-full, plus data-audio-full-metronome
   / data-audio-slow-full / data-audio-slow-full-metronome for each of the
   other three it has. The player then grows a third toggle, the same Guitar
   toggle a class-activity snippet card has (app/snippets.js buildSnippet) and with
   the same i18n keys: ON by default ("Record plays it"), press it and the
   rhythm-down mix plays ("You play it") — the part turned down, not muted,
   which is why the label names who plays it rather than saying "Guitar".
   The two mixes are one take at one tempo, so switching keeps currentTime
   as-is (no rescale). A half-declared set renders no toggle at all rather
   than a toggle that dies on Slow or Metronome; checks.mjs 1be fails the
   push on one, and on a full twin whose length differs from its
   rhythm-down file.

   A page may ALSO ask for the Metronome to be a click the PAGE makes, on the
   beat the room counts, instead of switching to the track's metronome file
   (2026-09-27, "the cure"): data-click-anchor — the fast file's first
   downbeat in seconds, the same number as SNIPPET_TRACKS[...].anchor in
   app/snippets.js — with data-bpm / data-bpm-slow holding the COUNTED tempos (72 /
   60 there, where the files are 144 / 120; the ratio is the same, so the
   Slow rescale doesn't move) and optional data-click-beats (default 4),
   clicks a bar. "the cure"'s metronome files click at the
   file's 144 BPM, twice the pulse the room counts, so the page declares no
   metronome files at all. The click is scheduled on an AudioContext a few
   ms ahead of each beat, offset by the same 80 ms output latency app/snippets.js
   uses (SNIP_OUTPUT_LATENCY), and follows Slow, Guitar and the loop.

   A song played by a band with no click cannot use one anchor and a steady
   tempo — the grid drifts off the record by mid-song — so its page lists
   every bar's downbeat instead (2026-10-01): data-click-bars, seconds on the
   FAST file, comma-separated, the same numbers as SNIPPET_TRACKS[...].barTimes
   in app/snippets.js (checks.mjs 1bk compares them), with data-click-beats clicks
   spread evenly inside each bar, the first on the downbeat. The slow
   tier is the same list scaled by data-bpm / data-bpm-slow. Nothing clicks
   before the first listed downbeat or after the last. Seven Nation Army,
   Sweet Child, Watchtower and Luna work this way, so no page but Let It Be
   declares a metronome file any more, and those files are gone from audio/.

   PER-FILE OFFSETS (2026-11-16, "the cure"): data-click-offsets, four numbers
   in the order data-audio, data-audio-slow, data-audio-full,
   data-audio-slow-full, the same numbers as SNIPPET_TRACKS[...].fileOffset in
   app/snippets.js (checks.mjs 1bk compares them): seconds of that file added
   to every click time on it, because the four files are not on one timeline.
   A Slow or Guitar switch keeps the MUSICAL place (the old file's offset off,
   the new one's on). Absent = 0 on every file, which is every other page.

   PRIVATE SONG FILES (2026-12-03; app/songfiles.js, loaded by every Journey
   page before this file). Any of data-audio, data-audio-slow,
   data-audio-full and data-audio-slow-full may be 'private:<id>': a song
   recording kept behind the sign-in (checks.mjs 1dx allows it nowhere else on
   a page, and only for a switched SONG_FILES id). A private path never goes in
   the element's src. songFileSrc() gives the device copy's blob: address once
   this page has loaded it; until then the element has NO src, and Chrome then
   greys out its own play button (measured 2026-12-03), so the box hides that
   dead player and shows its own "▶ Play backing track" button instead
   (journey.trackFabAria). A press there, the first open of the box, a reopen
   after a close that stopped the song, or the floating pill starts
   songFileWaitThen: "Loading the song… N%" in the box (or, for the pill with
   the box shut or scrolled away, in a bubble beside it: jpPillHost,
   jpFabHost), then the press again once the file is here,
   only if the same tier, the same student and the same press still stand.
   Every stop (closing the box, the pill, the tuner's stopJourneyAudio, a
   sign-in change, pagehide) cancels the wait first (jpPlayer.cancel); a Slow
   or Guitar switch replaces it with the new tier's wait. A press before
   sign-in has settled waits for it (jpAuthPending), showing 0%. While a song
   loads the element is paused with no src, so the Metronome click (clickTick
   returns while a.paused) stays silent until the file plays, then follows it.

   ensurePlayer() builds the <audio> element (and its Slow/Metronome/Guitar
   toggles) exactly once, however it's first reached — the top play-along
   box (togglePlayalong) and the floating backing-track pill (toggleTrackFab)
   both call it, so there's only ever one player on the page. jpPlayer is its
   handle: { play(host), busy(), cancel(), authChange(signedOut), authSettled() }. */
var jpPlayer = null;
var jpAuthUid;   // the signed-in student's uid as the auth handler last saw it (null: nobody; undefined: no answer yet)
function jpIsPrivate(p){ return typeof p === 'string' && p.indexOf('private:') === 0; }
/* Sign-in has not settled yet: the page is still booting, or a student just signed in and this page's Firestore
   handle is not theirs yet. A private song pressed then waits for it, rather than saying "Sign in". */
function jpAuthPending(){
  if(sdkFailed) return false;
  if(!authSettled) return true;
  return !!jpAuthUid && (!fbUser || fbUser.uid !== jpAuthUid);
}
/* songfiles.js asks this page who is signed in, and for the database (songFileHost): the student only once this
   page's Firestore handle is theirs (like PM_HOST.user), so a load never runs under the last student's handle. */
window.SONG_FILE_HOST = {
  user: function(){
    if(!fbUser || !fbDb || typeof firebase === 'undefined') return null;
    var cur = firebase.auth().currentUser;
    return (cur && cur.uid === fbUser.uid) ? cur : null;
  },
  db: function(){ return fbDb; }
};
/* The bubble beside the floating pill that holds a private song's line when the pill was pressed with the box shut
   or scrolled away (jpPillHost). Made the first time. Absolutely placed, so the pill stack does not move. */
function jpFabHost(){
  var wrap = document.getElementById('fab-buttons');
  if(!wrap) return null;
  var h = document.getElementById('jp-sf-float');
  if(!h){
    h = document.createElement('div');
    h.id = 'jp-sf-float';
    h.className = 'jp-sf-float';
    var line = document.createElement('div');
    line.className = 'sf-line';
    line.setAttribute('role', 'status');
    h.appendChild(line);
    wrap.insertBefore(h, wrap.firstChild);
  }
  return h;
}
/* Where a pill press's line goes: the box when it is open and its foot (where the line shows) is on screen, so the
   open box never stands empty in front of the student (review A2 R2-3); else the bubble beside the pill. */
function jpPillHost(){
  var box = document.getElementById('playalong-frame');
  if(box && !box.hidden){
    var r = box.getBoundingClientRect();
    if(r.height && r.bottom > 0 && r.bottom < window.innerHeight) return box;
  }
  return jpFabHost();
}
/* The bubble's line goes when the student moves on (review A R1-2: a failure line stayed over the page text): any
   stop (cancel), the box opening or closing, and JP_FAB_LINE_MS after a line that is not "Loading…" (the wait's end).
   Never while a song is loading or waiting for sign-in. */
var JP_FAB_LINE_MS = 8000;
var jpFabLineTimer = null;
function jpFabLineClear(){
  if(jpFabLineTimer){ clearTimeout(jpFabLineTimer); jpFabLineTimer = null; }
  var h = document.getElementById('jp-sf-float');
  if(h && typeof songFileShow === 'function' && !(jpPlayer && jpPlayer.busy())) songFileShow(h, '');
}
function jpFabLineSoon(){
  if(jpFabLineTimer) clearTimeout(jpFabLineTimer);
  jpFabLineTimer = setTimeout(jpFabLineClear, JP_FAB_LINE_MS);
}
function ensurePlayer(){
  var box = document.getElementById('playalong-frame');
  if(!box || !box.dataset.audio) return null;
  if(box.dataset.loaded) return box.querySelector('audio');

  var a = document.createElement('audio');
  a.controls = true;
  a.setAttribute('controlslist', 'nodownload');   // no Download in Chrome's own menu: a private song plays from its blob: copy
  a.loop = true;
  a.preload = 'none';
  a.title = t('journey.playalongTitle');
  a.setAttribute('data-i18n-attr', 'title:journey.playalongTitle');   // re-translated on a language switch

  var d = box.dataset;
  var fullReady = !!d.audioFull
    && (!d.audioMetronome     || !!d.audioFullMetronome)
    && (!d.audioSlow          || !!d.audioSlowFull)
    && (!d.audioSlowMetronome || !!d.audioSlowFullMetronome);
  var metroOn = false, slowOn = false, guitarOn = fullReady;
  var clickAnchor = parseFloat(d.clickAnchor);
  var gridClick = isFinite(clickAnchor) && parseFloat(d.bpm) > 0 && parseFloat(d.bpmSlow) > 0;
  var clickBars = (d.clickBars || '').split(',').map(parseFloat).filter(isFinite);
  var barClick = clickBars.length > 1;
  var synthClick = barClick || gridClick;
  /* PER-FILE OFFSETS (above): the playing file's, and curOff = the offset of
     the file now loaded or being loaded, so a switch can take it off. */
  var fileOffs = (d.clickOffsets || '').split(',').map(parseFloat);
  var fileOff = function(){
    var v = fileOffs[(slowOn ? 1 : 0) + (guitarOn && fullReady ? 2 : 0)];
    return synthClick && isFinite(v) ? v : 0;
  };
  var curOff = 0;

  var currentSrc = function(){
    if(synthClick) return guitarOn ? (slowOn ? d.audioSlowFull : d.audioFull) : (slowOn ? d.audioSlow : d.audio);
    if(guitarOn){
      if(slowOn) return metroOn ? d.audioSlowFullMetronome : d.audioSlowFull;
      return metroOn ? d.audioFullMetronome : d.audioFull;
    }
    if(slowOn) return metroOn ? d.audioSlowMetronome : d.audioSlow;
    return metroOn ? d.audioMetronome : d.audio;
  };

  /* PRIVATE SONG FILES (above). canLoad: the loader is on the page. needsLoad(p): p is private and not loaded in
     this page for a signed-in student, so it cannot go in the element. srcOf(p): what the element plays for p. */
  var canLoad = typeof songFileWaitThen === 'function';
  var needsLoad = function(p){ return jpIsPrivate(p) && (!canLoad || songFileNeedsLoad(p)); };
  var srcOf = function(p){ return jpIsPrivate(p) ? songFileSrc(p) : p; };

  /* One switch at a time. load() pauses and rewinds to 0 at once, so a
     second press (Slow twice, or Guitar then Slow) before the first
     switch's metadata arrives would read paused / 0:00 back and seek there
     after the first switch's seek. It carries the pending switch's place
     and play state forward instead, and replaces its listener. A private
     file that is not loaded yet keeps its pending switch until it is (a
     second switch reads the place from it, and the wait's press sets play). */
  var pendingSwitch = null;
  var makeResume = function(ps){
    ps.resume = function(){
      if(pendingSwitch === ps) pendingSwitch = null;
      a.currentTime = ps.t;
      if(ps.play) a.play().catch(function(){});
      a.removeEventListener('loadedmetadata', ps.resume);
    };
    return ps;
  };
  var switchSrc = function(rescale){
    clickTakeBack();                   // the file is about to change: see QUEUED CLICKS below
    var waitingHost = busy() ? (waitHost || (authWait && authWait.host)) : null;
    var wasPlaying = !!waitingHost || (pendingSwitch ? pendingSwitch.play : !a.paused);
    var t = pendingSwitch ? pendingSwitch.t : a.currentTime;
    if(pendingSwitch) a.removeEventListener('loadedmetadata', pendingSwitch.resume);
    /* The old wait ends here, once, before the new switch is made: cancel() also clears a pending switch's play,
       so it must run before pendingSwitch is replaced, never after (review R1-1). */
    cancel();
    t -= curOff;                       // PER-FILE OFFSETS: the place on the old file, as a musical place
    if(rescale){
      var bpm = parseFloat(box.dataset.bpm);
      var bpmSlow = parseFloat(box.dataset.bpmSlow);
      if(bpm && bpmSlow) t = slowOn ? t * (bpm / bpmSlow) : t * (bpmSlow / bpm);
    }
    curOff = fileOff();
    t = Math.max(0, t + curOff);
    var ps = pendingSwitch = makeResume({ t: t, play: wasPlaying });
    var p = currentSrc();
    if(needsLoad(p)){
      /* The new tier's file is not here yet: the old one stops now, nothing plays until the new one has loaded, and
         a song that was playing or loading waits for the new file where it waited before (the old wait ends here or
         in songFileWaitThen, so two loads never race to start). Paused, it only waits for the next press. */
      a.pause();
      setSrcFor(null);
      if(wasPlaying) playWanted(waitingHost || (box.hidden ? jpFabHost() || box : box));
      syncUi();
      return;
    }
    a.addEventListener('loadedmetadata', ps.resume);
    a.src = srcOf(p);
    a.load();
    syncUi();
  };

  if(!needsLoad(currentSrc())) a.src = srcOf(currentSrc());
  curOff = fileOff();

  /* PRIVATE SONG FILES: the wait. waitHost is where this player's song is loading (songFileWaitThen's host);
     authWait is { host } while a press waits for sign-in to settle (jpAuthPending). playBtn is the box's own
     "▶ Play backing track", shown in place of the greyed player while a private tier is not loaded and nothing
     loads; made only on a page that names a private file. */
  var waitHost = null, waitTok = null, authWait = null, playBtn = null, sfLine = null;
  var kbWait = false;   // the box's ▶ was pressed from the keyboard and hid itself: focus follows the song (review A R1-4)
  var busy = function(){ return !!authWait || (!!waitHost && canLoad && songFileWaitingFor(waitHost)); };
  var clearLines = function(){
    if(!canLoad) return;
    [box, document.getElementById('jp-sf-float')].forEach(function(h){ if(h) songFileShow(h, ''); });
  };
  /* Every stop path calls this first: a song still loading never starts by itself afterwards. */
  var cancel = function(){
    /* A stop also takes back a pending Slow / Guitar switch's "was playing", or the next switch would start the
       song by itself (review R1-1). */
    if(pendingSwitch) pendingSwitch.play = false;
    waitTok = null;
    if(waitHost && canLoad && songFileWaitingFor(waitHost)) songFileCancelWait();
    waitHost = null;
    if(authWait){ var h = authWait.host; authWait = null; if(canLoad) songFileShow(h, ''); }
    syncUi();
    jpFabLineClear();
  };
  var syncUi = function(){
    if(!playBtn) return;
    var dead = jpIsPrivate(currentSrc()) && !a.hasAttribute('src');
    a.hidden = dead;
    playBtn.hidden = !dead || busy();
  };
  /* Put p's playable address in the element (null, or a file not loaded: none), once. A held place (pendingSwitch)
     is applied when the file's metadata arrives. */
  var setSrcFor = function(p){
    if(p === null || needsLoad(p)){
      if(a.hasAttribute('src')){ a.removeAttribute('src'); a.load(); }
      return;
    }
    var s = srcOf(p);
    if(a.getAttribute('src') === s) return;
    if(pendingSwitch){ a.removeEventListener('loadedmetadata', pendingSwitch.resume); a.addEventListener('loadedmetadata', pendingSwitch.resume); }
    a.src = s;
  };
  /* The student asked for the song: the box's first open or its ▶, a reopen after a close that stopped it, the pill.
     A file that is here plays now; a private one not loaded yet is waited for, its line in `host`. */
  var playWanted = function(host){
    var p = currentSrc();
    host = host || box;
    kbWait = false;
    cancel();
    clearLines();
    if(!needsLoad(p)){
      setSrcFor(p);
      if(pendingSwitch) pendingSwitch.play = true;
      a.play().catch(function(){ /* autoplay may be blocked — the controls still work */ });
      syncUi();
      return;
    }
    if(!canLoad) return;   // a private path with no loader on the page: checks.mjs 1dx fails that page
    if(jpAuthPending()){
      authWait = { host: host };
      songFileShow(host, 'loading', 0);
      syncUi();
      return;
    }
    /* The Firebase scripts never loaded (a school filter, offline): nobody can be signed in on this page, and nothing
       here loads them again, so the line says to reload the page (journey.sfReload), not to press again. */
    if(sdkFailed && !window.SONG_FILE_HOST.user()){ songFileShow(host, 'reload'); syncUi(); jpFabLineSoon(); return; }
    var tok = waitTok = {}, uid = jpAuthUid;
    waitHost = host;
    songFileWaitThen(host, p, function(){
      /* Only the same press still standing: the same tier, the same student, the box still open (a close cancels;
         songFileWaitThen itself asks that the host is still shown). */
      if(waitTok !== tok){ syncUi(); return; }
      waitTok = null; waitHost = null;
      if(currentSrc() !== p || jpAuthUid !== uid || needsLoad(p) || (host === box && box.hidden)){ syncUi(); return; }
      setSrcFor(p);
      if(pendingSwitch) pendingSwitch.play = true;
      a.play().catch(function(){});
      syncUi();
      /* The player is back: the keyboard lands on it (review A R1-4), only if it is still idle on the page or the
         line; a student who moved on meanwhile keeps their place (review A2 R2-1: focus() also scrolls). */
      if(kbWait){
        kbWait = false;
        var ae = document.activeElement;
        if(!ae || ae === document.body || ae === sfLine) a.focus();
      }
    }, { wait: syncUi, done: waitDone });
  };
  /* The wait ended (a cancel, a failure, or the file is here, just before the restart above). A line that follows in
     the bubble fades (jpFabLineSoon); a keyboard press whose button hid itself gets it back (review A R1-4). */
  var waitDone = function(){
    syncUi();
    jpFabLineSoon();
    if(kbWait && !busy() && !playBtn.hidden){
      var ae = document.activeElement;
      if(!ae || ae === document.body || ae === sfLine) playBtn.focus();
    }
  };
  /* Anything else that plays the element (a media key, say) while the current private tier is not what it holds:
     wait for the file instead. Registered before the click's own 'play' listener, which then finds it paused. */
  a.addEventListener('play', function(){
    var p = currentSrc();
    if(!jpIsPrivate(p) || (!needsLoad(p) && a.getAttribute('src') === srcOf(p))) return;
    a.pause();
    if(!busy()) playWanted(box.hidden ? jpFabHost() || box : box);
  });
  /* A sign-in change (the auth handler, jpSongAuth): the wait is cancelled, a stale line cleared. A sign-out also
     stops a private song (a copy loaded in this page plays only while someone is signed in: songFileSrc), keeping
     its place for the next press. */
  var authChange = function(signedOut){
    cancel();
    clearLines();
    if(signedOut && jpIsPrivate(currentSrc()) && a.hasAttribute('src')){
      var ps = pendingSwitch || makeResume({ t: a.currentTime, play: false });
      ps.play = false;
      pendingSwitch = ps;
      a.pause();
      setSrcFor(null);
    }
    syncUi();
  };
  /* Sign-in has settled (the auth handler): a press that waited for it goes on now. */
  var onAuthSettled = function(){
    if(!authWait || jpAuthPending()) return;
    var h = authWait.host, kb = kbWait;
    authWait = null;
    playWanted(h);
    if(!kb) return;
    if(busy()) kbWait = true;            // still the same keyboard press: focus follows it (playBtn.onclick)
    else if(!a.hidden && (document.activeElement === sfLine || document.activeElement === document.body)) a.focus();
  };

  /* The page-made click (data-click-anchor or data-click-bars, above). One
     click per counted beat, the next one scheduled once it is under 100 ms
     away; a jump back (the loop, a seek, a Slow switch) resets lastBeat so no
     beat is lost.
     QUEUED CLICKS (fixed 2026-11-12; the same rule as QUEUED CLICKS in
     app/snippets.js, which this page does not load). A click is queued up to
     ~0.18 s before it sounds (0.1 s ahead of its count, plus the output
     latency). A seek, a Slow or Guitar switch, a pause or the Metronome
     switch used to leave it queued, so it sounded anyway: off the beat, in
     the silence while a new file loads, or after the pause. Each click is
     kept in clickQ until it has sounded, and clickTakeBack() stops the ones
     whose COUNT is still to come (they are queued again once the music is
     back). A click whose count the music has already reached is kept: it is
     only waiting out the output latency. */
  var clickCtx = null, clickRaf = 0, lastBeat = -1, clickQ = [];
  var clickTakeBack = function(){
    if(!clickCtx || !clickQ.length) return;
    var now = clickCtx.currentTime;
    clickQ = clickQ.filter(function(q){
      if(!(q.due > now)) return true;
      try { q.o.stop(0); } catch(e) {}
      try { q.o.disconnect(); } catch(e) {}
      return false;
    });
  };
  var clickBeats = parseInt(d.clickBeats, 10) || 4;
  /* The beat map (data-click-bars). Beat n is click n counted from the first
     listed downbeat; both helpers work in FAST-file seconds.
     barBeatTime: when beat n sounds, or null off either end of the list.
     barNextBeat: the first beat at or after time t, or -1 past the last. */
  var barBeatTime = function(n){
    var i = Math.floor(n / clickBeats), k = n - i * clickBeats, last = clickBars.length - 1;
    if(n < 0 || i > last) return null;
    if(i === last) return k === 0 ? clickBars[last] : null;
    return clickBars[i] + k * (clickBars[i + 1] - clickBars[i]) / clickBeats;
  };
  var barNextBeat = function(t){
    var lo = 0, hi = clickBars.length - 1;
    if(t <= clickBars[0]) return 0;
    if(t > clickBars[hi]) return -1;
    while(hi - lo > 1){
      var mid = (lo + hi) >> 1;
      if(clickBars[mid] <= t) lo = mid; else hi = mid;
    }
    var step = (clickBars[lo + 1] - clickBars[lo]) / clickBeats;
    return lo * clickBeats + Math.ceil((t - clickBars[lo]) / step - 1e-6);
  };
  /* +5 dB (10^(5/20), 2026-10-30), the same constant as PLAYALONG_CLICK_GAIN
     in app/cards.js — this page has no app.js, so it is a hand-kept copy —
     times the track's own clickGain, copied onto the page as data-click-gain
     ("the cure": 1.5, SNIPPET_TRACKS in app/snippets.js), as the card's click is. */
  var CLICK_GAIN = Math.pow(10, 5 / 20) * (parseFloat(d.clickGain) > 0 ? parseFloat(d.clickGain) : 1);
  /* Every click the same, beat 1 and (Luna, six a bar) 1 and 4 too: pcClick in
     app/cards.js, EVERY CLICK THE SAME (Jonathan, 2026-11-25). */
  var clickAt = function(at){
    var o = clickCtx.createOscillator(), g = clickCtx.createGain();
    o.frequency.value = 1000;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.13 * CLICK_GAIN, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    o.connect(g); g.connect(clickCtx.destination);
    o.start(at); o.stop(at + 0.1);
    return o;
  };
  var clickTick = function(){
    clickRaf = 0;
    if(!metroOn || a.paused) return;
    // Mid-seek the file is not playing but is not paused either, and currentTime already reads the new place: wait
    // until the seek has landed, or a click is queued in the silence and the same beat again after it (Friday check 2026-11-14).
    if(a.seeking){ clickRaf = requestAnimationFrame(clickTick); return; }
    var ratio = parseFloat(d.bpm) / parseFloat(d.bpmSlow);
    var now = a.currentTime;
    var nb, due;                       // the next beat, and its time on the file now playing
    if(barClick){
      var scale = slowOn ? ratio : 1;  // slow-file seconds per fast-file second
      nb = barNextBeat((now - curOff) / scale);
      due = nb < 0 ? null : barBeatTime(nb);
      if(due === null){ clickRaf = requestAnimationFrame(clickTick); return; }   // past the last downbeat
      due = due * scale + curOff;
    } else {
      var beat = 60 / parseFloat(slowOn ? d.bpmSlow : d.bpm);
      var anchor = (slowOn ? clickAnchor * ratio : clickAnchor) + curOff;
      nb = Math.ceil((now - anchor) / beat - 1e-6);
      due = anchor + nb * beat;
    }
    if(nb < lastBeat) lastBeat = nb - 1;
    if(nb > lastBeat && nb >= 0){
      var ahead = due - now;
      if(ahead <= 0.1){
        var lat = 0.08 - (clickCtx.outputLatency || clickCtx.baseLatency || 0);
        var at = clickCtx.currentTime + Math.max(0, ahead + lat);
        var cnow = clickCtx.currentTime;
        // Kept until it has sounded, so a seek, a switch or a pause can take it back (QUEUED CLICKS).
        clickQ = clickQ.filter(function(q){ return q.at > cnow; });
        clickQ.push({ o: clickAt(at), at: at, due: cnow + Math.max(0, ahead) });
        lastBeat = nb;
      }
    }
    clickRaf = requestAnimationFrame(clickTick);
  };
  var startClicks = function(){
    if(!synthClick || !metroOn || a.paused || clickRaf) return;
    if(!clickCtx) clickCtx = new (window.AudioContext || window.webkitAudioContext)();
    if(clickCtx.resume) clickCtx.resume();
    lastBeat = -1;
    clickRaf = requestAnimationFrame(clickTick);
  };
  if(synthClick){
    a.addEventListener('play', startClicks);
    // A seek (the loop's own one too) or a pause takes back a click whose count is still to come (QUEUED CLICKS).
    /* The beat count starts over when a seek BEGINS, not on 'seeked': the element is no longer seeking a moment before
       'seeked' is dispatched, so a frame in between queued the new place's first click and the reset on 'seeked' let the
       next frame queue that same count again, about 17 ms later (measured in headless Chrome, 2026-11-16). */
    a.addEventListener('seeking', function(){ clickTakeBack(); lastBeat = -1; });
    a.addEventListener('pause', clickTakeBack);
  }

  if(box.dataset.audioSlow){
    var slowBtn = document.createElement('button');
    slowBtn.type = 'button';
    slowBtn.className = 'metronome-toggle';
    slowBtn.setAttribute('aria-pressed', 'false');
    slowBtn.innerHTML = '&#x1F422; <span data-i18n="journey.slow" data-i18n-params=\'{"bpm":"' + box.dataset.bpmSlow + '"}\'></span>';
    slowBtn.onclick = function(){
      slowOn = !slowOn;
      slowBtn.classList.toggle('on', slowOn);
      slowBtn.setAttribute('aria-pressed', slowOn ? 'true' : 'false');
      switchSrc(true);
    };
    box.appendChild(slowBtn);
  }

  if(box.dataset.audioMetronome || synthClick){
    var metroBtn = document.createElement('button');
    metroBtn.type = 'button';
    metroBtn.className = 'metronome-toggle';
    metroBtn.setAttribute('aria-pressed', 'false');
    metroBtn.innerHTML = '&#x1F3B5; <span data-i18n="tools.metronome"></span>';
    metroBtn.onclick = function(){
      metroOn = !metroOn;
      metroBtn.classList.toggle('on', metroOn);
      metroBtn.setAttribute('aria-pressed', metroOn ? 'true' : 'false');
      // Our click — no file to swap. A click already queued is taken back (QUEUED CLICKS).
      if(synthClick){ clickTakeBack(); lastBeat = -1; if(metroOn) startClicks(); return; }
      switchSrc(false);
    };
    box.appendChild(metroBtn);
  }

  if(fullReady){
    var gtrBtn = document.createElement('button');
    gtrBtn.type = 'button';
    gtrBtn.className = 'metronome-toggle on';
    gtrBtn.setAttribute('aria-pressed', 'true');
    gtrBtn.setAttribute('data-i18n-attr', 'title:ca.snipGuitarTitle');
    gtrBtn.innerHTML = '&#x1F3B8; <span data-i18n="ca.snipGuitarOn"></span>';
    gtrBtn.onclick = function(){
      guitarOn = !guitarOn;
      gtrBtn.classList.toggle('on', guitarOn);
      gtrBtn.setAttribute('aria-pressed', guitarOn ? 'true' : 'false');
      /* The label names who is playing, so it flips with the button. Swap
         the KEY, not just the text, so a later language switch re-renders
         the current state instead of the one the button was built with. */
      var lab = gtrBtn.querySelector('span');
      lab.setAttribute('data-i18n', guitarOn ? 'ca.snipGuitarOn' : 'ca.snipGuitarOff');
      lab.textContent = t(guitarOn ? 'ca.snipGuitarOn' : 'ca.snipGuitarOff');
      switchSrc(false);
    };
    box.appendChild(gtrBtn);
  }

  /* PRIVATE SONG FILES (above): the box's own play button and its status line, on a page that names a private file. */
  if([d.audio, d.audioSlow, d.audioFull, d.audioSlowFull, d.audioMetronome, d.audioSlowMetronome, d.audioFullMetronome, d.audioSlowFullMetronome].some(jpIsPrivate)){
    playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'playalong-btn jp-sf-play';
    playBtn.innerHTML = '<span class="pa-play" aria-hidden="true">&#x25B6;</span> <span data-i18n="journey.trackFabAria"></span>';
    playBtn.hidden = true;
    /* Pressed from the keyboard (detail 0), the button hides itself while the song loads (syncUi): the keyboard stays
       in the box, on the player if it plays now, else on the status line (announced) until the song is here. */
    playBtn.onclick = function(ev){
      playWanted(box);
      if(!ev || ev.detail !== 0 || !playBtn.hidden) return;
      if(!a.hidden) a.focus();
      else if(sfLine){ kbWait = true; sfLine.focus(); }
    };
    box.appendChild(playBtn);
  }
  box.appendChild(a);
  if(playBtn){
    sfLine = document.createElement('div');
    sfLine.className = 'sf-line';
    sfLine.setAttribute('role', 'status');
    sfLine.tabIndex = -1;              // focus can rest on it while the box's ▶ is hidden (playBtn.onclick)
    box.appendChild(sfLine);
  }
  applyI18n(box);  /* fill the lazily-created toggle labels in the current language */

  /* Keep the floating Track pill's aria-pressed in sync with actual
     playback, however playback started or stopped (the pill, the top
     box's native controls, or the auto-pause-on-collapse below) —
     assistive tech only, the pill's ▶ glyph and styling never change. */
  var fabBtn = document.getElementById('fab-track');
  if(fabBtn){
    a.addEventListener('play', function(){ fabBtn.setAttribute('aria-pressed', 'true'); });
    a.addEventListener('pause', function(){ fabBtn.setAttribute('aria-pressed', 'false'); });
  }
  /* Any play (the floating pill while the box is collapsed, say) means
     collapsing is no longer what paused the track: forget the auto-pause,
     so re-opening the box doesn't restart a track paused since then. */
  a.addEventListener('play', function(){ delete box.dataset.autopaused; });

  jpPlayer = { play: playWanted, busy: busy, cancel: cancel, authChange: authChange, authSettled: onAuthSettled };
  syncUi();
  box.dataset.loaded = '1';
  return a;
}

function togglePlayalong(btn){
  var box = document.getElementById('playalong-frame');
  if(!box) return;
  var opening = box.hidden;
  jpFabLineClear();                    // the bubble beside the pill: the box is where the song is now
  if(opening && !box.dataset.loaded){
    if(box.dataset.audio){
      /* The first open plays (a private song not loaded yet: its wait, in the box). */
      if(ensurePlayer() && jpPlayer) jpPlayer.play(box);
    } else if(box.dataset.video){
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube.com/embed/' + box.dataset.video;
      f.title = t('journey.playalongTitle');
      f.setAttribute('data-i18n-attr', 'title:journey.playalongTitle');
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.allowFullscreen = true;
      box.appendChild(f);
      box.dataset.loaded = '1';
    }
  } else {
    /* Already built. Collapsing only sets `hidden` (display:none), which does
       NOT stop an <audio> element — the loop would keep playing with no
       visible transport to stop it. Pause on collapse, and resume on re-open
       only if collapsing is what paused it, so a student who pressed pause on
       the player doesn't get the track restarted behind their back. A private
       song still loading counts as playing: the close cancels its wait (it
       never starts by itself later), and the reopen asks for it again. */
    var player = box.querySelector('audio');
    if(player){
      var loading = !!jpPlayer && jpPlayer.busy();
      if(jpPlayer && !opening) jpPlayer.cancel();
      if(!opening && (loading || !player.paused)){
        player.pause();
        box.dataset.autopaused = '1';
      } else if(opening && box.dataset.autopaused){
        delete box.dataset.autopaused;
        if(jpPlayer) jpPlayer.play(box);
      } else if(opening && loading){
        /* The pill's song is still loading (its line in the bubble): the wait moves into the box, so the open box
           shows its line, not an empty box (review A2 R2-3). Its load goes on. */
        jpPlayer.play(box);
      }
    }
  }
  box.hidden = !opening;
  btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
}

/* Floating backing-track pill — play/pause only, doesn't touch the top
   box's `hidden` state (that stays under togglePlayalong). A private song
   still loading counts as playing: a press stops the wait. Its line shows in
   the bubble beside the pill (jpFabHost), or in the box when the box is open
   and on screen (review A2 R2-3: the open box showed neither its player nor
   its line). */
function toggleTrackFab(){
  var a = ensurePlayer();
  if(!a || !jpPlayer) return;
  if(jpPlayer.busy()){ jpPlayer.cancel(); return; }
  if(a.paused) jpPlayer.play(jpPillHost());
  else a.pause();
}

/* The tuner is opening (fab-tools.js) and it hears everything: pause the
   backing track first. On index.html app/audio-ui.js's stopAllDemoAudio() does this;
   this page has no app.js. The page's own click stops by itself once the
   track is paused (clickTick returns while a.paused). A private song still
   loading is cancelled first, so it does not start under the tuner. */
function stopJourneyAudio(){
  if(jpPlayer) jpPlayer.cancel();
  var box = document.getElementById('playalong-frame');
  var a = box && box.querySelector('audio');
  if(a && !a.paused) a.pause();
}

/* Leaving the page (or going into the back-forward cache): a private song still loading is let go, so its load ends
   before it counts or reads more, and it never starts by itself if the page comes back. */
window.addEventListener('pagehide', function(){ if(jpPlayer) jpPlayer.cancel(); });

/* A sign-in change, from the auth handler: the student who pressed play is not the one here any more (or nobody is),
   so their wait is cancelled. The first answer after load is the student already sitting here (the same rule as
   pendingSave's boot race), so a press made before it goes on (jpSongAuthSettled). */
function jpSongAuth(user){
  var uid = user ? user.uid : null, was = jpAuthUid;
  jpAuthUid = uid;
  if(was === undefined || was === uid) return;
  if(jpPlayer) jpPlayer.authChange(!user);
}
function jpSongAuthSettled(){ if(jpPlayer) jpPlayer.authSettled(); }

/* ── Progress pill ── */
function updateProgressPill(){
  var pill = document.querySelector('.prog-pill');
  if(!pill) return;
  var layers = coreLayers();
  var ready = layers.filter(function(s){
    var box = s.querySelector('.ready-box');
    return box && box.checked;
  }).length;
  pill.textContent = t('journey.progPill', { ready: ready, n: layers.length });
}

/* Shared by readyChanged and applyReady so the chip-painting logic (text +
   the .ok class the CSS keys its green background off of) lives in one
   place. */
function paintChip(section, ready){
  if(!section) return;
  var chip = section.querySelector('.layer-rate-chip');
  if(!chip) return;
  chip.textContent = ready ? '✓' : '';
  chip.classList.toggle('ok', ready);
}

/* Run immediately (script loads at end of body, DOM is already parsed):
   a hash link always wins for which layer opens; otherwise Layer 1 stays
   open (its default HTML state) until saved readiness arrives. Don't scroll
   on this initial call — the page always opens at the top (see the
   scrollRestoration/scrollTo block above). */
openFromHash(false);
updateProgressPill();
/* Future-proofing: every page currently ships data-audio, but a page that
   doesn't shouldn't show a Track pill with nothing to play. */
(function(){
  var fabBtn = document.getElementById('fab-track');
  var frame = document.getElementById('playalong-frame');
  if(fabBtn && (!frame || !frame.dataset.audio)) fabBtn.hidden = true;
})();
/* ── Whole-song tab, drawn from the Play Along card (2026-10-07) ──
   Jonathan: "add whole song tabs from the play along activity to the song
   journey pages for students who prefer that type of visual." Each
   whole-song practice card in class-activities.js (card.wholeSong, with
   `journey` + `journeyLayer`) gets an ASCII copy of its tab at the foot of
   that layer, folded under "The whole song tab", just above the ready row.

   Drawn at load from the card's own notes, never hand-typed: the card is
   the source and this is a different picture of it, so there is nothing to
   keep in step by hand (the hand-typed tabs on the page are a separate
   thing and may still differ from the card — CLAUDE.md, play-along first).
   Shown whatever the card's release date — like every other tab on the
   page, it is something to read, not the activity. Built before the
   language swap below, so its data-es attributes are swapped with the rest.

   Layout: one block per section, its caption on top (which already says
   "4 laps"), the notes once. A note's slot is 3 characters a beat (6 when
   the card has notes shorter than a beat, so an eighth gets 3), never under
   3, so a held note looks held and every bar of the card is the same width
   (one character wider per two-digit fret);
   a note that rings past a bar line is drawn up to it and held on the other
   side (wsNoteSegs). A bar line falls every
   beatsPerBar beats (bars x beatsPerBar = the section's beats, checks.mjs
   1bf); a row holds about 70 characters of bars, split evenly, unless the
   section names its own `rows`. The chord or note name sits over the fret
   at the start of every bar and wherever it changes. In a power chord the upper note is highlighted, like the
   page's own Layer 3 tabs. */
var WS_STRINGS = ['e', 'B', 'G', 'D', 'A', 'E'];
var WS_ROW_CHARS = 70;
function wsEsc(s){
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/* One note → { label, frets: { string: fret }, hl: { string: true } } */
function wsNoteCells(n){
  var frets = {}, hl = {};
  if(n.frets && n.frets.length){
    var lowest = null;
    n.frets.forEach(function(f, i){
      frets[f[0]] = String(f[1]);
      var m = n.midi && n.midi[i];
      if(lowest === null || (m != null && m < lowest.m)) lowest = { s: f[0], m: m == null ? Infinity : m };
    });
    Object.keys(frets).forEach(function(s){ if(!lowest || s !== lowest.s) hl[s] = true; });
  } else if(n.string){
    frets[n.string] = String(n.fret);
  }
  return { label: n.note || '', frets: frets, hl: hl };
}
/* A section's notes → rows of { notes: [...] }, each row ending on a bar line. */
function wsSectionRows(sec, cpb){
  var notes = sec.notes || [];
  if(sec.rows && sec.rows.length){
    var out = [], at = 0;
    sec.rows.forEach(function(k){ out.push(notes.slice(at, at + k)); at += k; });
    if(at < notes.length) out.push(notes.slice(at));
    return out;
  }
  var total = notes.reduce(function(t, n){ return t + (n.beats > 0 ? n.beats : 1); }, 0);
  var bpb = total / Math.max(1, sec.bars || 1);
  /* A note held across a bar line keeps the bars it spans together. */
  var bars = [], widths = [], cur = [], w = 0, acc = 0;
  notes.forEach(function(n){
    cur.push(n);
    wsNoteSegs(n, acc, bpb).forEach(function(b){
      w += wsSlotWidth(b, cpb); acc += b;
      if(acc >= bpb - 1e-6){ w += 4; acc = 0; }
    });
    if(acc === 0){ bars.push(cur); widths.push(w); cur = []; w = 0; }
  });
  if(cur.length){ bars.push(cur); widths.push(w + 4); }
  /* As many bars as fit in WS_ROW_CHARS, then spread evenly over the rows
     that takes — in whole 4-bar phrases when a row holds at least one. */
  var widest = Math.max.apply(null, widths.concat([1]));
  var fit = Math.max(1, Math.floor(WS_ROW_CHARS / widest));
  var counts = [];
  if(fit >= 4 && bars.length > fit){
    /* Whole 4-bar phrases per row, spread evenly; a short tail (Sweet
       Child's 17th bar, a 2-bar tag) joins the last row when it fits there,
       so no row starts or ends mid-phrase. */
    var phrases = Math.floor(bars.length / 4), rem = bars.length % 4;
    /* Fewer phrases a row if that is what lets the tail join the last row;
       if even one phrase a row can't take it, the tail gets its own row. */
    for(var max = Math.floor(fit / 4); max >= 1; max--){
      var ppr = Math.ceil(phrases / Math.ceil(phrases / max));
      counts = [];
      for(var k = phrases; k > 0; k -= ppr) counts.push(Math.min(ppr, k) * 4);
      if(!rem || counts[counts.length - 1] + rem <= fit) break;
    }
    if(rem){
      if(counts[counts.length - 1] + rem <= fit) counts[counts.length - 1] += rem;
      else counts.push(rem);
    }
  } else {
    var per = Math.ceil(bars.length / Math.ceil(bars.length / fit));
    for(var j = 0; j < bars.length; j += per) counts.push(Math.min(per, bars.length - j));
  }
  var rows = [], barAt = 0;
  counts.forEach(function(c){ rows.push([].concat.apply([], bars.slice(barAt, barAt + c))); barAt += c; });
  return rows;
}
/* cpb: characters per beat for the card (wsPreHtml). */
function wsSlotWidth(beats, cpb){
  return Math.max(3, Math.round(beats * cpb));
}
/* A note's beats cut at the bar lines it rings across, from `acc` beats into the bar. */
function wsNoteSegs(n, acc, bpb){
  var left = n.beats > 0 ? n.beats : 1, out = [];
  while(left > 1e-6){
    var b = Math.min(left, bpb - acc);
    if(left - b < 1e-6) b = left;
    out.push(b); left -= b; acc += b;
    if(acc >= bpb - 1e-6) acc = 0;
  }
  return out;
}
/* One row of notes → the label line + six string lines, with a bar line
   every beatsPerBar beats (counted from the row's own first note, which
   always starts a bar). */
function wsRowText(notes, bpb, cpb){
  var label = '', lines = {};
  WS_STRINGS.forEach(function(s){ lines[s] = s + ' |'; });
  var col = 3, labelEnd = 0, prevLabel = null, acc = 0;
  notes.forEach(function(n){
    var c = wsNoteCells(n);
    var digits = 0;
    Object.keys(c.frets).forEach(function(s){ digits = Math.max(digits, c.frets[s].length); });
    var showLabel = c.label && (c.label !== prevLabel || acc === 0);
    var lead = 2;
    if(showLabel && col + lead < labelEnd + 1) lead = labelEnd + 1 - col;
    var segs = wsNoteSegs(n, acc, bpb);
    var slot = lead + digits + (wsSlotWidth(segs[0], cpb) - 3);
    WS_STRINGS.forEach(function(s){
      var f = c.frets[s];
      var cell;
      if(f == null){ cell = new Array(slot + 1).join('-'); lines[s] += cell; }
      else {
        var pre = new Array(lead + digits - f.length + 1).join('-');
        var post = new Array(slot - lead - digits + 1).join('-');
        lines[s] += pre + (c.hl[s] ? '<span class="hl">' + f + '</span>' : f) + post;
      }
    });
    if(showLabel){
      var at = col + lead;
      label += new Array(Math.max(0, at - label.length) + 1).join(' ') + c.label;
      labelEnd = label.length;
      prevLabel = c.label;
    }
    col += slot;
    segs.forEach(function(b, k){
      if(k){
        var held = new Array(wsSlotWidth(b, cpb) + 1).join('-');
        WS_STRINGS.forEach(function(s){ lines[s] += held; });
        col += held.length;
      }
      acc += b;
      if(acc >= bpb - 1e-6){
        WS_STRINGS.forEach(function(s){ lines[s] += '---|'; });
        col += 4; acc = 0;
      }
    });
  });
  if(acc > 0) WS_STRINGS.forEach(function(s){ lines[s] += '---|'; });
  return [wsEsc(label).replace(/\s+$/, '')].concat(WS_STRINGS.map(function(s){ return lines[s]; })).join('\n');
}
function wsPreHtml(a){
  var c = a.card;
  var cpb = (c.sections || []).some(function(sec){
    return (sec.notes || []).some(function(n){ return n.beats > 0 && n.beats < 1 - 1e-6; });
  }) ? 6 : 3;
  var blocks = (c.sections || []).map(function(sec){
    var notes = sec.notes || [];
    var total = notes.reduce(function(t, n){ return t + (n.beats > 0 ? n.beats : 1); }, 0);
    var bpb = total / Math.max(1, sec.bars || 1);
    /* Both languages padded to the same length, so a heading that sits
       beside another one keeps its column when Español swaps the text in
       (the side-by-side padding is counted once, from the English). */
    var capEn = sec.caption || '', capEs = sec.caption_es || capEn;
    var capW = Math.max(capEn.length, capEs.length);
    function capPad(t){ return t + new Array(capW - t.length + 1).join(' '); }
    var head = '<span class="ws-sec" data-es="' + wsEsc(wsEsc(capPad(capEs))) + '">' + wsEsc(capPad(capEn)) + '</span>';
    /* A section's own rows pack side by side first (the two chorus laps of
       a song, each a few bars long, share a line when the width holds). */
    var rowObjs = wsSectionRows(sec, cpb).map(function(r){
      var lines = wsRowText(r, bpb, cpb).split('\n'), w = 0;
      lines.forEach(function(l){ w = Math.max(w, wsPlainLen(l)); });
      return { lines: lines, w: w };
    });
    var packed = [], cur = [], used = 0;
    rowObjs.forEach(function(r){
      if(cur.length && used + WS_GAP + r.w > WS_ROW_CHARS){ packed.push(cur); cur = []; used = 0; }
      used += (cur.length ? WS_GAP : 0) + r.w; cur.push(r);
    });
    if(cur.length) packed.push(cur);
    var rows = packed.map(function(g){ return wsJoinSideBySide(g); });
    return { head: head, rows: rows, one: rows.length === 1, end: !!sec.lineEnd };
  });
  /* Sections that each fit on one row sit side by side while the pair (or
     trio) still fits the row width — the intro and verse 1 of a riff song
     share a line, the way two bars of a chart would. A section that needs
     several rows keeps the full width to itself. A section marked lineEnd
     (the G – A parts of Seven Nation Army) closes its line, so the song
     reads Intro, Verse 1, G – A / Chorus 1, G – A / Verse 2, G – A … */
  var out = [], i = 0;
  while(i < blocks.length){
    var b = blocks[i];
    if(!b.one){ out.push(b.head + '\n' + b.rows.join('\n\n')); i++; continue; }
    var group = [wsBlockLines(b)], used = group[0].w;
    var j = i + 1;
    while(j < blocks.length && blocks[j].one && !blocks[j - 1].end){
      var nx = wsBlockLines(blocks[j]);
      if(used + WS_GAP + nx.w > WS_ROW_CHARS) break;
      group.push(nx); used += WS_GAP + nx.w; j++;
    }
    out.push(wsJoinSideBySide(group));
    i = j;
  }
  return out.join('\n\n\n');
}
var WS_GAP = 4;
function wsPlainLen(s){
  return s.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, '.').length;
}
function wsBlockLines(b){
  var lines = [b.head].concat(b.rows[0].split('\n'));
  var w = 0;
  lines.forEach(function(l){ w = Math.max(w, wsPlainLen(l)); });
  return { lines: lines, w: w };
}
function wsJoinSideBySide(group){
  if(group.length === 1) return group[0].lines.join('\n');
  var n = 0;
  group.forEach(function(g){ n = Math.max(n, g.lines.length); });
  var res = [];
  for(var r = 0; r < n; r++){
    var line = '';
    group.forEach(function(g, k){
      var cell = g.lines[r] || '';
      if(k < group.length - 1){
        cell += new Array(g.w - wsPlainLen(cell) + WS_GAP + 1).join(' ');
      }
      line += cell;
    });
    res.push(line.replace(/\s+$/, ''));
  }
  return res.join('\n');
}
function wsTabHtml(a){
  var c = a.card;
  var icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  return '<details class="fold ws-fold">' +
      '<summary data-es="El tab de la canción completa">The whole song tab</summary>' +
      '<div class="branch" data-es="Cada sección de la canción, en orden. Es el mismo tab de la tarjeta «Toca con la canción». «4 vueltas» quiere decir: toca esa línea 4 veces y luego pasa a la siguiente sección.">Every section of the song, in order. This is the same tab as the Play Along card. &ldquo;4 laps&rdquo; means: play that line 4 times, then go to the next section.</div>' +
      '<div class="tab">' +
        '<div class="tab-head"><span class="tab-icon">' + icon + '</span>' +
          '<span class="tab-title" data-es="' + wsEsc(wsEsc(c.caption_es || c.caption)) + '">' + wsEsc(c.caption) + '</span>' +
          '<span class="tab-kind">Tab</span></div>' +
        '<div class="tab-body"><pre class="tab-ascii">' + wsPreHtml(a) + '</pre></div>' +
      '</div>' +
    '</details>';
}
function addWholeSongTabs(){
  if(typeof SONG_ID === 'undefined') return;
  (window.CLASS_ACTIVITIES || []).forEach(function(a){
    if(a.journey !== SONG_ID || !a.journeyLayer || !a.card || !a.card.wholeSong) return;
    var body = document.getElementById('layer-' + a.journeyLayer + '-body');
    if(!body || body.querySelector('.ws-fold')) return;
    var ready = body.querySelector('.ready-row');
    var holder = document.createElement('div');
    holder.innerHTML = wsTabHtml(a);
    var fold = holder.firstChild;
    fold._wsActivity = a;
    fold.addEventListener('toggle', function(){ wsReflow(fold); });
    body.insertBefore(fold, ready || null);
  });
}
addWholeSongTabs();

/* Full width (Jonathan, 2026-10-07: "use the entire width of a chromebook
   screen"). An open whole-song tab leaves the page's 1000px reading column
   and spans the window less a 24px margin each side, and its rows are
   re-drawn to as many bars as that width holds — about ten bars of "the
   cure" a row at 1366px, against four in the column. Measured, not set in
   CSS: the column's own left edge decides how far out the card has to
   move, and a monospace character's real width decides the bar count.
   Redone when the fold opens and when the window is resized; a closed
   fold is left alone. Printing puts it back in the column at the default
   row length (the beforeprint handler above opens every fold). */
var WS_ROW_DEFAULT = WS_ROW_CHARS;
var WS_SIDE_GAP = 24;
function wsSetPre(fold, rowChars){
  var pre = fold.querySelector('.tab-ascii');
  if(!pre || fold._wsRowChars === rowChars) return;
  fold._wsRowChars = rowChars;
  WS_ROW_CHARS = rowChars;
  pre.innerHTML = wsPreHtml(fold._wsActivity);
  WS_ROW_CHARS = WS_ROW_DEFAULT;
  if(getLang() === 'es'){
    pre.querySelectorAll('[data-es]').forEach(function(el){
      el.dataset.enHtml = el.innerHTML;
      el.innerHTML = el.dataset.es;
    });
  }
}
function wsReflow(fold){
  /* .layer clips its children to its rounded corners; an open wide tab
     needs out of that, so its layer drops the clip while it is open. */
  var layer = fold.closest('.layer');
  if(layer) layer.classList.toggle('ws-wide', !!fold.open);
  if(!fold.open || !fold._wsActivity) return;
  var tab = fold.querySelector('.tab');
  var pre = fold.querySelector('.tab-ascii');
  if(!tab || !pre) return;
  var col = fold.getBoundingClientRect();
  if(!(col.width > 0)) return;   // inside a closed layer: openLayer re-measures
  var vw = document.documentElement.clientWidth;
  var width = Math.max(col.width, vw - 2 * WS_SIDE_GAP);
  tab.style.width = width + 'px';
  tab.style.maxWidth = 'none';
  tab.style.marginLeft = Math.min(0, WS_SIDE_GAP - col.left) + 'px';
  var probe = document.createElement('span');
  probe.textContent = '----------';
  pre.appendChild(probe);
  var charW = probe.getBoundingClientRect().width / 10;
  pre.removeChild(probe);
  var cs = getComputedStyle(pre);
  var inner = pre.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if(!(charW > 0) || !(inner > 0)) return;
  /* 3 characters of string name and first bar line, 1 to spare */
  wsSetPre(fold, Math.max(WS_ROW_DEFAULT, Math.floor(inner / charW) - 4));
}
function wsReflowAll(){
  document.querySelectorAll('.ws-fold').forEach(wsReflow);
}
var wsResizeTimer = null;
window.addEventListener('resize', function(){
  clearTimeout(wsResizeTimer);
  wsResizeTimer = setTimeout(wsReflowAll, 150);
});
window.addEventListener('beforeprint', function(){
  document.querySelectorAll('.ws-fold').forEach(function(fold){
    var tab = fold.querySelector('.tab');
    if(tab){ tab.style.width = ''; tab.style.maxWidth = ''; tab.style.marginLeft = ''; }
    wsSetPre(fold, WS_ROW_DEFAULT);
  });
});
window.addEventListener('afterprint', wsReflowAll);

/* A returning student who chose Spanish shouldn't see a flash of English —
   i18n.js (loaded just above) already restored gc-lang, so swap now. */
applyJourneyLang(getLang());
window.scrollTo(0, 0);

/* ── Layer readiness ──
   locallyClickedLayers tracks which layers the student has checked by hand
   this page load. It guards against a race with the initial Firestore
   `get()` below: if a click lands on a layer before that read resolves,
   `applyReady` must not blow the click away when it paints the saved
   state over the DOM — the pending debounced save reads readiness back out
   of the DOM, so an overwritten checkbox silently loses the click. */
var locallyClickedLayers = {};
/* Whether the signed-in student's saved readiness is on the page yet:
   'pending' until the read of their doc lands, 'done' once applyReady has
   painted it, 'failed' if that read failed. A save sends a layer as
   true/false and {merge:true} overwrites each layer it names, so a save
   built from a page that never showed the saved ✓s would write `false`
   over every layer saved on another day. Hence (readyToSave, flushSave):
   no save while 'pending' (the read flushes when it settles; only a closing
   tab writes early), only the layers clicked this load after 'failed', and
   every layer once 'done' — resumeSongPick() in app/shell.js counts the keys as
   the song's layer total. Same class as app/save.js's progressLoadFailed guard
   (checks.mjs 1bo); checks.mjs 1bw runs this file against a fake Firestore.
   loadGen tells a read that settles after a newer auth change to do nothing. */
var readState = 'pending', loadGen = 0;
function readyChanged(box){
  var row = box.closest('.ready-row');
  var section = box.closest('.layer');
  locallyClickedLayers[row.dataset.layer] = true;
  paintChip(section, box.checked);
  updateProgressPill();
  queueSave();
  /* Checking (not unchecking) advances to the next layer in document order
     — bonus included, so checking the last core layer opens the first
     bonus layer as the reward. Unchecking navigates nowhere. */
  if(box.checked){
    userInteracted = true;
    var layers = allLayers();
    var next = layers[layers.indexOf(section) + 1];
    if(next) openLayer(next, true);
  }
}

function currentReady(){
  var out = {};
  document.querySelectorAll('.ready-row').forEach(function(g){
    var box = g.querySelector('.ready-box');
    out[g.dataset.layer] = !!(box && box.checked);
  });
  return out;
}

/* What a save may send — see readState above. Accepted cost: after a
   failed read (or from a closing tab) a song never saved before is stored
   with only the clicked layers ({"1":true}), and the resume card, which
   counts keys, leaves it out until the next save after a successful read,
   which writes every layer. A fill inside the swap45 transaction was
   considered and declined (2026-10-26). */
function readyToSave(){
  var all = currentReady();
  if(readState === 'done') return all;
  var out = {};
  Object.keys(locallyClickedLayers).forEach(function(layer){
    if(layer in all) out[layer] = all[layer];
  });
  return out;
}

function applyReady(saved){
  Object.keys(saved || {}).forEach(function(layer){
    /* A click already landed on this layer before this (one-time, initial)
       load resolved — the local click wins, don't overwrite it with
       whatever was saved before that click happened. */
    if(locallyClickedLayers[layer]) return;
    var g = document.querySelector('.ready-row[data-layer="' + layer + '"]');
    if(!g) return;
    var box = g.querySelector('.ready-box');
    if(!box) return;
    box.checked = !!saved[layer];
    paintChip(g.closest('.layer'), box.checked);
  });
  updateProgressPill();
  if(!userInteracted && !hashLayerId()){
    var target = firstUnreadyLayer();
    if(target) openLayer(target, false);
  }
}

/* Clears every readiness checkbox and chip. Called when the signed-in
   student goes away (sign-out) or changes (shared Chromebook): applyReady
   only repaints layers the NEXT student has saved, so without this the
   previous student's ✓s stay in the DOM and the next click's flushSave
   (which reads currentReady() off the DOM) writes them into the new
   student's doc. */
function resetReadyUi(){
  document.querySelectorAll('.ready-box').forEach(function(box){
    box.checked = false;
    paintChip(box.closest('.layer'), false);
  });
  locallyClickedLayers = {};
  updateProgressPill();
}

/* Save-status line — takes an I18N key (or '' to clear) and tags the element
   with data-i18n so a language switch re-translates whatever is showing.
   Any new message cancels the timer that clears "Saved" after 2 s, or that
   timer would wipe a "Save failed" shown inside those 2 s. */
var saveMsgTimer = null;
function setSaveMsg(key){
  clearTimeout(saveMsgTimer);
  var el = document.getElementById('save-msg');
  if(!el) return;   // the gate card can replace the page body while a save is in flight
  if(!key){ el.textContent = ''; el.removeAttribute('data-i18n'); return; }
  el.setAttribute('data-i18n', key);
  el.textContent = t(key);
}

/* Debounced save, mirroring the app's queueSave/flushSave pattern: a burst
   of clicks becomes one write, and a failed write stays dirty so the next
   click retries it. */
function queueSave(){
  dirty = true;
  /* Checkboxes are clickable from the moment the HTML parses, but `fbUser`
     only lands after load → onAuthStateChanged → the injected Firestore
     SDK — seconds later on school Wi-Fi. Don't drop the click: remember
     that something is unsaved and flush once `fbUser` has arrived and the
     read of the saved ✓s has settled (see readState). One flush covers
     every layer checked in that window, because flushSave rebuilds the
     readiness map from the DOM (see readyToSave). */
  /* The SDK never arrived (school filter, dead Wi-Fi). fbUser will never be
     set, so every later click would return silently while the chip paints
     "✓ 3" and the pill counts it — the page looks saved and isn't. Say so on
     every click, not just the one that happened to race the script's
     onerror. */
  if(sdkFailed){ setSaveMsg('journey.saveFailed'); return; }
  if(!fbUser){ pendingSave = true; return; }
  /* A guest (the guest preview link) looks only: nothing is saved, and the page says so on every click. */
  if(fbUser.isAnonymous === true){ dirty = false; setSaveMsg('journey.guest'); return; }
  setSaveMsg('journey.saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ flushSave(); }, 800);
}

/* ── Module 4/5 swap (2026-10-12) ──
   Layers 4 and 5 traded places with Modules 4 and 5, and songReady is keyed
   by layer NUMBER. The main app moves each student's doc to the new
   numbering once and marks it `migrations.swap45` (swap45Commit in app/save.js
   — read the comment there); until then the doc holds OLD-numbered data
   only, and it must stay that way, or the move would swap a tick made here
   the wrong way. So this page shows an unmarked doc's Layer 4/5 ticks
   swapped, and writes into an unmarked doc in ITS numbering — checked in
   the same transaction as the write, so a main-app tab that moves the doc
   meanwhile cannot be caught out. A doc this page creates is born in the
   new numbering and carries the marker. Once the doc is known to be
   marked, saves go back to the plain set(), which carries the marker too
   (a teacher's Delete after the read: that set re-creates the doc, 2026-11-26).
   Safe to remove with app/save.js's swap45 block (summer reset at the latest). */
var swap45DocNew = false;   // the stored doc is known to carry migrations.swap45
function swap45IsMarked(d){ return !!(d && d.migrations && d.migrations.swap45 === true); }
function swap45SwapLayers(map){
  if(!map || typeof map !== 'object') return map;
  var out = {};
  Object.keys(map).forEach(function(k){ out[k === '4' ? '5' : k === '5' ? '4' : k] = map[k]; });
  return out;
}

/* closing: the pagehide flush — the tab may be going away before the read
   lands, so it writes the layers clicked this load rather than nothing. */
function flushSave(closing){
  if(!fbUser || !dirty) return;
  if(fbUser.isAnonymous === true){ dirty = false; return; }   // a guest looks only: never written
  if(readState === 'pending' && !closing) return;   // the read's settle flushes (stays dirty)
  var ready = readyToSave();
  /* An empty map in a merge REPLACES the stored one (see checks.mjs 1bo). */
  if(!Object.keys(ready).length) return;
  dirty = false;
  /* Per-song "last touched" stamp (ms). The main app's resume card sorts on
     it to say which song the student was working on most recently; legacy
     docs without it fall back to first-unfinished order over there. */
  var at = Date.now();
  var build = function(oldNumbering, mark){
    var payload = { songReady: {}, songReadyAt: {} };
    payload.songReady[SONG_ID] = oldNumbering ? swap45SwapLayers(ready) : ready;
    payload.songReadyAt[SONG_ID] = at;
    if(mark) payload.migrations = { swap45: true };
    return payload;
  };
  var uid = fbUser.uid, gen = loadGen;
  var ref = fbDb.collection('progress').doc(uid);
  /* The plain set() carries the marker too: the doc was read marked or made marked here, so it is marked or gone, and
     a teacher's Delete after that read leaves it gone; this set then creates it, and it must be born marked (sweep
     JOURNEY-3, 2026-11-26), or the next app sign-in reads these Layer 4/5 ticks as old and swaps them. */
  var write = swap45DocNew
    ? ref.set(build(false, true), { merge: true })
    : fbDb.runTransaction(function(tx){
        return tx.get(ref).then(function(snap){
          var d = snap.exists ? snap.data() : null;
          var isNew = !d || swap45IsMarked(d);
          tx.set(ref, build(!isNew, !d), { merge: true });
          return isNew;
        });
      }).then(function(isNew){ if(isNew && fbUser && fbUser.uid === uid) swap45DocNew = true; });
  write
    .then(function(){ setSaveMsg('journey.saved'); saveMsgTimer = setTimeout(function(){ setSaveMsg(''); }, 2000); })
    .catch(function(){
      /* A save refused after the student signed out or changed is theirs,
         not the next student's: re-marking it dirty would write the reset
         page into the new student's doc once their read lands. */
      if(gen !== loadGen) return;
      /* Still only in the page: a reload would drop it. It retries on its own (every 15 s, and at once when the
         browser says it is back online), so the line can say "it keeps trying" (Friday check 2026-11-14: the old
         "tick any box" asked a student to tick a layer they had not passed). */
      dirty = true; setSaveMsg('journey.saveRetry');
      clearTimeout(saveRetryTimer);
      saveRetryTimer = setTimeout(function(){ if(gen === loadGen) flushSave(false); }, SAVE_RETRY_MS);
    });
}
var SAVE_RETRY_MS = 15000, saveRetryTimer = null;
window.addEventListener('online', function(){ if(dirty) flushSave(false); });

/* ── Activity gate (Today-first work order, Phase 1) ──
   A bookmarked Journey page sits behind the same gate as the main site — see
   caIsVisible in app/activities-2.js and caBlockers in app/activities-list.js, which this deliberately does NOT share:
   app/boot.js's own `activityDates`/`hiddenActivityIds`/`activityClears` globals
   are populated only by loadClassConfig(), the main app's boot path, which
   this page never runs. class-activities.js (a plain data array, no
   dependencies of its own) is loaded on these six pages just for this check.
   If the visibility/blocker rule ever changes, change it in both places. */
function journeyDayStr(d){
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
/* Individual activities (console "Who" picker): config/class.activityStudents,
   id -> { uid -> true }. A card with nobody ticked is the whole class's.
   Mirrors caForMe in app/activities-2.js. */
function journeyForStudent(a, cfg, uid){
  var who = ((cfg && cfg.activityStudents) || {})[a.id];
  if(!who || typeof who !== 'object') return true;
  var any = Object.keys(who).some(function(k){ return who[k] === true; });
  return !any || who[uid] === true;
}
function journeyIsVisible(a, cfg, uid){
  // Archived or deleted from the console — out of the course entirely, so it
  // can never gate a Journey page. Mirrors retiredActivityIds in app/boot.js.
  if(((cfg && cfg.archivedActivities) || {})[a.id] === true) return false;
  if(((cfg && cfg.deletedActivities) || {})[a.id] === true) return false;
  /* Not placed on the console's activity board = not in the course, so it
     cannot gate anything either. Mirrors the assigned check in caIsVisible()
     (app/activities-2.js), and it MATTERS here more than anywhere: un-assigning a card
     deliberately keeps its release date, so without this a dated card pulled
     back to Built would stop blocking the main site while still blanking all
     six Journey pages — a lock with nothing left on In-Class Activities to clear it.
     Keyed off activityBoardSeeded, never off the board being empty, for the
     reason activityBoardOn in app/boot.js spells out.
     A library song or a teacher-only card is never assigned either, whatever
     the board holds — Move to Songs and Move to Teacher view songs keep the
     row for the trip back. Copies caIsSongCard / caIsLibraryCard /
     caIsTeacherSong, which caBoardOrder (app/activities-2.js) applies before it assigns
     anything; this page has no app.js to call them through. */
  var lib = (cfg && cfg.songLibrary) || {};
  var songCard = (a.library === true || a.library === false) && a.kind !== 'check' && !a.journey && !(a.card && (a.card.wholeSong || a.card.sheet));
  var onSongs = songCard && (typeof lib[a.id] === 'boolean' ? lib[a.id] : a.library === true);
  var teacherOnly = a.teacherOnly === true && ((cfg && cfg.classSongs) || {})[a.id] !== true;
  if(onSongs || teacherOnly || (cfg && cfg.activityBoardSeeded === true && !((cfg.activityBoard || {})[a.id]))) return false;
  if(((cfg && cfg.hiddenActivities) || {})[a.id] === true) return false;
  if(!journeyForStudent(a, cfg, uid)) return false;
  var d = ((cfg && cfg.activityDates) || {})[a.id];
  return d ? d <= journeyDayStr(new Date()) : false;
}
/* True when activity b sits LATER on the console board than activity a
   (a higher module, or the same module and a higher pos) — the same order
   caBoardOrder() in app/activities-2.js reads. An unseeded board, or either card
   unplaced, reads as "not later": never lock on a guess. */
function journeyBoardAfter(b, a, cfg){
  if(!cfg || cfg.activityBoardSeeded !== true) return false;
  var board = cfg.activityBoard || {};
  var pb = board[b.id], pa = board[a.id];
  if(!pb || !pa) return false;
  var mb = Number(pb.module) || 0, ma = Number(pa.module) || 0;
  if(mb !== ma) return mb > ma;
  return (Number(pb.pos) || 0) > (Number(pa.pos) || 0);
}
/* The activity gate no longer locks Journey pages (Jonathan, 2026-10-07).
   Kept as a switch, like CA_GATE_LOCKS in app/activities-list.js — true restores it. */
var JOURNEY_GATE_LOCKS = false;
/* Optional: the console's flag (true / false), else the default — Optional
   when the data says `optional: true` or the card is given to individual
   students. Mirrors caIsOptional in app/activities-list.js. */
function journeyOptional(a, cfg){
  var f = ((cfg && cfg.optionalActivities) || {})[a.id];
  if(f === true) return true;
  if(f === false) return false;
  var who = ((cfg && cfg.activityStudents) || {})[a.id];
  var individual = !!who && typeof who === 'object' && Object.keys(who).some(function(k){ return who[k] === true; });
  return a.optional === true || individual;
}
function journeyBlockers(cfg, classActivities, uid, ownPeriod){
  var clears = ((cfg && cfg.activityClears) || {})[uid] || {};
  // CAS students: every activity is optional, so nothing blocks — mirrors
  // caStudentIsCAS() in app/activities-list.js. Effective period = override || own answer.
  if((((cfg && cfg.periodOverrides) || {})[uid] || ownPeriod || '') === 'CAS') return [];
  // Optional activities (console switch) never block — mirrors caBlockers.
  return (window.CLASS_ACTIVITIES || []).filter(function(a){
    return journeyIsVisible(a, cfg, uid) && !journeyOptional(a, cfg) && (classActivities || {})[a.id] !== true && clears[a.id] !== true
      && !journeyIsSemester1(a, cfg);
  });
}
/* Semester 1 cards never block (Jonathan, 2026-12-19). A copy of caIsSemester1Id in app/activities-list.js: a seeded
   board that puts the card in Modules 1 to 3 (CA_SEMESTER_1_THROUGH there). */
function journeyIsSemester1(a, cfg){
  if(!cfg || cfg.activityBoardSeeded !== true) return false;
  var n = Number(((cfg.activityBoard || {})[a.id] || {}).module) || 0;
  return n >= 1 && n <= 3;
}
/* Replaces the whole page — header, layers, tools dock, everything — with
   one card pointing back to In-Class Activities. A gated Journey page has nothing else to
   offer, so this is deliberately total rather than an overlay: nothing
   underneath should still be interactive (or precious CPU/battery running)
   while the student is supposed to be on the main site instead. */
function showJourneyGate(){
  document.body.innerHTML = '';
  var card = document.createElement('div');
  card.className = 'ca-gate-card';
  var h = document.createElement('h1');
  h.className = 'ca-gate-title';
  h.setAttribute('data-i18n', 'journey.gatedTitle');
  h.textContent = t('journey.gatedTitle');
  var p = document.createElement('p');
  p.className = 'ca-gate-body';
  p.setAttribute('data-i18n', 'journey.gatedBody');
  p.textContent = t('journey.gatedBody');
  var btn = document.createElement('a');
  btn.className = 'ca-gate-btn';
  btn.href = journeyFrom() ? journeyReturnHref() : '../index.html#class-activities';
  btn.setAttribute('data-i18n', 'journey.gatedBtn');
  btn.textContent = t('journey.gatedBtn');
  card.appendChild(h); card.appendChild(p); card.appendChild(btn);
  document.body.appendChild(card);
}

/* Same two guards as loadFirestoreSdk() in app/boot.js: one load shared by every
   auth resolution that arrives while it is in flight (no second <script>),
   and a failed tag removed and forgotten so a later sign-in can retry
   without leaving dead tags in <head>. */
var firestoreLoad = null;
function loadFirestoreSdk(){
  if(firestoreLoad) return firestoreLoad;
  firestoreLoad = new Promise(function(resolve, reject){
    if(firebase.firestore){ resolve(); return; }
    var s = document.createElement('script');
    s.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js';
    s.onload = function(){ resolve(); };
    s.onerror = function(){ s.remove(); firestoreLoad = null; reject(new Error('Firestore SDK failed to load')); };
    document.head.appendChild(s);
  });
  return firestoreLoad;
}

function journeyGuestDayEnded(user){
  var d = new Date(), today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  var v = '';
  try { v = localStorage.getItem('gcGuestDay') || ''; } catch(e){ v = ''; }
  return v !== user.uid + '|' + today;
}
/* A guest that is still STARTING in another tab (app/guest.js: gcGuestDay = "starting|<ms>" until its pass is written) is
   not a leftover. This page waits for it (a signed-out page meanwhile) and loads again when the stamp lands; bounded. */
function journeyGuestStarting(){
  var v = '';
  try { v = localStorage.getItem('gcGuestDay') || ''; } catch(e){ v = ''; }
  var m = /^starting\|(\d+)$/.exec(v);
  return !!m && Math.abs(Date.now() - Number(m[1])) < 60000;
}
var journeyGuestWaiting = false;
function journeyGuestWait(){
  if(journeyGuestWaiting) return;
  journeyGuestWaiting = true;
  /* Not once a real account is here (a student signed in on the class site meanwhile): no reload under their work. */
  function over(){ try { var u = firebase.auth().currentUser; return !!(u && u.isAnonymous !== true); } catch(e){ return false; } }
  window.addEventListener('storage', function(e){
    if(!over() && ((e.key === 'gcGuestDay' && !/^starting\|/.test(e.newValue || '')) || e.key === null)) location.reload();
  });
  setTimeout(function(){ if(!over()) location.reload(); }, 61000);
}
/* A page left open comes back (tab return, back-forward cache) on a later day: the guest's day is over, as at load. */
function journeyGuestResume(){
  if(document.hidden || typeof firebase === 'undefined' || journeyGuestStarting()) return;
  try {
    var u = firebase.auth().currentUser;
    if(u && u.isAnonymous === true && journeyGuestDayEnded(u)){
      try { localStorage.removeItem('gcGuestDay'); } catch(e){}
      firebase.auth().signOut().catch(function(){});
    }
  } catch(e){}
}
document.addEventListener('visibilitychange', journeyGuestResume);
window.addEventListener('pageshow', function(e){ if(e.persisted) journeyGuestResume(); });
window.addEventListener('load', function(){
  if(typeof firebase === 'undefined' || typeof firebaseConfig === 'undefined'){
    /* The Firebase scripts themselves were blocked or offline — same
       outcome as a failed Firestore SDK load below: nothing can ever be
       written, so latch sdkFailed and tell a click that is already waiting. */
    sdkFailed = true;
    if(pendingSave){ pendingSave = false; setSaveMsg('journey.saveFailed'); }
    jpSongAuthSettled();   // a private song pressed while booting: say it cannot load
    return;
  }
  firebase.initializeApp(firebaseConfig);
  firebase.auth().onAuthStateChanged(function(user){
    // A signed-out resolution still settles the boot race: anything rated
    // before this point belongs to nobody we can write for, and must NOT be
    // held for whoever signs in next.
    loadGen++;
    jpSongAuth(user);     // a private song loading for the last student stops (PRIVATE SONG FILES, ensurePlayer)
    readState = 'pending';
    pmResetRead = null;   // practice minutes: this sign-in's settings read decides again (PM_HOST.localOk)
    /* A guest session left from an earlier day (a shared browser) is not a visit: signed out, and this page is a signed-out
       page. The same test as the class site's (guestDayEnded, app/guest.js: gcGuestDay is "uid|YYYY-MM-DD", the device's date). */
    if(user && user.isAnonymous === true && journeyGuestDayEnded(user)){
      if(journeyGuestStarting()) journeyGuestWait();
      else {
        try { localStorage.removeItem('gcGuestDay'); } catch(e){}
        try { firebase.auth().signOut().catch(function(){}); } catch(e){}
      }
      user = null;
    }
    if(!user){
      var wasSettled = authSettled;
      authSettled = true; pendingSave = false; setSaveMsg('journey.signin');
      // A real sign-OUT: the student who was here is gone — forget them and
      // clear their ✓s, or the next sign-in's first click saves them into the
      // wrong doc. Not on the first boot-time answer: ticks a signed-out
      // student made before Firebase answered stay on screen, session-only.
      if(wasSettled){ fbUser = null; dirty = false; resetReadyUi(); }
      swap45DocNew = false;   // whoever signs in next has their own doc
      if(typeof lqStopListening === 'function') lqStopListening();
      jpSongAuthSettled();    // a private song pressed while booting: the sign-in line
      return;
    }
    if(!fbUser || fbUser.uid !== user.uid) swap45DocNew = false;   // a different doc — learn its numbering again
    // A DIFFERENT student just signed in (shared Chromebook, another tab).
    // Drop the previous student's unsaved ratings rather than writing them
    // into this one's doc, and clear the local-click guard so the read below
    // can repaint what THIS student actually saved.
    if(authSettled && fbUser && fbUser.uid !== user.uid){
      pendingSave = false; dirty = false; resetReadyUi();
    }
    // Someone signed in (another tab) after auth had already settled with
    // nobody we could save for — the page sat signed out. Its unsaved ✓s
    // belong to nobody: clear them before the read below paints this
    // student's own, or their first click (or the pagehide flush) saves
    // those ✓s into this student's doc. Boot-race ticks are untouched
    // (authSettled is still false then) and flush as before.
    else if(authSettled && !fbUser && dirty){
      pendingSave = false; dirty = false; resetReadyUi();
    }
    var gen = loadGen;
    authSettled = true;
    var sdk = loadFirestoreSdk();
    /* App Check (../appcheck.js, off with no key) is waited for before the first firebase.firestore() (as ensureDb()
       in app/boot.js); the wait is before the gen test below, so a sign-out during it is caught too. Once fbDb exists
       there is nothing to wait for: fbUser must not stay the previous student any longer than the SDK takes. */
    if(!fbDb && typeof APP_CHECK !== 'undefined' && APP_CHECK.on()){
      var check = APP_CHECK.start();
      sdk = sdk.then(function(){ return check; });
    }
    sdk.then(function(){
      /* The SDK took long enough for a sign-out (or another sign-in) to come
         in meanwhile: this student is not the one here any more, so don't
         bring them back as fbUser. The newer auth change runs its own load. */
      if(gen !== loadGen) return null;
      fbDb = firebase.firestore();
      fbUser = user;
      sdkFailed = false;   // an earlier failed load was retried (loadFirestoreSdk) and landed
      setSaveMsg('');
      jpSongAuthSettled();   // a private song pressed while this student's sign-in landed: it loads now
      /* Live quiz (../live-quiz.js): a student parked on a Journey page while
         the class starts a game would otherwise miss the whole thing in
         silence. This page can't show a question, so all it gets is the
         "a game is running" banner, which takes them to the page that can —
         see lqCanPlayHere() over there. Started from here rather than from
         live-quiz.js's own auth hook because this page's Firebase boot (and
         its Firestore SDK load) is journey.js's, and by this line both have
         actually landed. */
      if(user.isAnonymous === true){
        /* A guest (the guest preview link; app/guest.js): look-only. No live-game banner, no minutes, no read or write of
           progress, no activity gate. fbUser and fbDb stay set so a private song file still loads (SONG_FILE_HOST). */
        if(pendingSave || dirty) setSaveMsg('journey.guest');   // ticks made while the page was booting are dropped: say so
        pendingSave = false; dirty = false; readState = 'done';
        return { guest: true };
      }
      if(typeof lqStartListening === 'function') lqStartListening();
      /* Anything rated while we were still booting has been sitting in the
         DOM unsaved (dirty). It is written once the read below has settled,
         never before it: a save names every layer, so one sent before the
         saved ✓s are painted would write `false` over them (see readState).
         applyReady keeps the boot clicks over the saved state. Ratings from
         before a later sign-in are already gone (resetReadyUi above). */
      pendingSave = false;
      pmLoadWeekGoals(fbDb);
      return fbDb.collection('progress').doc(user.uid).get();
    }).then(function(doc){
      if(doc && doc.guest === true) return;   // a guest has no progress to paint and no gate
      /* A read that lands after a DIFFERENT student has signed in (shared
         Chromebook, another tab) is not this page's student any more: paint
         nothing and decide nothing from it, or the last student's ✓s — and
         which numbering their doc was in — would carry over to this one. */
      var current = firebase.auth().currentUser;
      if(gen !== loadGen || !current || current.uid !== user.uid) return;
      var data = doc && doc.exists ? doc.data() : null;
      pmDocPeriod = (data && data.period) || ''; pmDocPeriodUid = user.uid;
      // Module 4/5 swap: an unmarked doc's Layer 4/5 ticks are in the old numbering (see flushSave).
      swap45DocNew = swap45IsMarked(data);
      var saved = data && data.songReady && data.songReady[SONG_ID];
      applyReady(data && !swap45IsMarked(data) ? swap45SwapLayers(saved) : saved);
      // The saved ✓s are on the page: a save may now send every layer.
      readState = 'done';
      if(dirty){ clearTimeout(saveTimer); flushSave(); }
      // Activity gate — skipped for the teacher's own account, same as
      // everywhere else it applies. class-activities.js is a second script
      // tag on this page (see index.html gate work order); CLASS_ACTIVITIES
      // is undefined only if that tag is ever removed, which journeyBlockers
      // treats as "nothing to block on" ([] default).
      if(typeof TEACHER_EMAIL !== 'undefined' && user.email === TEACHER_EMAIL) return;
      // Switched off 2026-10-07 — mirrors CA_GATE_LOCKS in app/activities-list.js.
      if(!JOURNEY_GATE_LOCKS) return;
      var classActivities = (data && data.classActivities) || {};
      return fbDb.collection('config').doc('class').get().then(function(cfgDoc){
        var cfg = cfgDoc && cfgDoc.exists ? cfgDoc.data() : {};
        var blockers = journeyBlockers(cfg, classActivities, user.uid, data && data.period);
        // The one exemption: a pending activity that NAMES this page
        // (`journey: '<slug>'` in class-activities.js) is sending the
        // student here as part of the work — gating it would block the
        // very step they're on. Any other page stays gated.
        var sentHere = blockers.some(function(a){ return a.journey === SONG_ID; }) ||
          // A practice card's Level up (view:'card') points at this page only
          // AFTER the card is marked complete — the student's Mark complete
          // (caToggleComplete, app/activities-2.js; until 2026-11-10 pcCheck
          // completed it once the checks were ticked), before the student
          // has clicked Level up. So a completed card naming this song stays
          // exempt too, or an unrelated pending activity elsewhere locks the
          // very page the student was just sent to for their extra practice.
          // Only while that card is still the newest thing on the board,
          // though: once a LATER activity is what blocks, the student is past
          // the card and this page gates like the other five (2026-09-28 —
          // the first cut had no end, so finishing ca-18 once opened "the
          // cure" for good).
          (window.CLASS_ACTIVITIES || []).some(function(a){
            return a.view === 'card' && a.journey === SONG_ID &&
              journeyIsVisible(a, cfg, user.uid) && classActivities[a.id] === true &&
              !blockers.some(function(b){ return journeyBoardAfter(b, a, cfg); });
          });
        if(blockers.length && !sentHere) showJourneyGate();
      }).catch(function(){
        /* Never lock on a guess: a failed config read leaves the page open,
           same fail-open rule as everywhere else the gate applies to an
           unreadable doc. */
      });
    }).catch(function(){
      /* An offline first read is fine — clicks still queue saves. But if the
         Firestore SDK itself never loaded, fbUser never arrives and NOTHING
         can be written, now or later; latch that so every click says so
         rather than only the one that happened to race this rejection. */
      if(gen !== loadGen) return;
      if(!fbUser){ sdkFailed = true; setSaveMsg('journey.saveFailed'); jpSongAuthSettled(); return; }
      /* The read failed: the saved ✓s are unknown, so saves from now on send
         only the layers clicked on this page (readyToSave). */
      if(readState === 'pending') readState = 'failed';
      if(dirty){ clearTimeout(saveTimer); flushSave(); }
    });
  });
  // Best-effort flush if the tab closes inside the debounce window.
  window.addEventListener('pagehide', function(){ if(dirty){ clearTimeout(saveTimer); flushSave(true); } });
});
