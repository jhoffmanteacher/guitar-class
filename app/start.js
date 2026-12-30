/* ════════════════════════════════════════════════
   Service worker — light PWA / offline resilience.
   Registers on any http(s) origin (incl. Live Server's
   http://localhost and the live GitHub Pages site); skipped
   when the file is opened directly via file://. See sw.js + CLAUDE.md.
   ════════════════════════════════════════════════ */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  /* Was this page already controlled by a service worker when it loaded?
     If so, a new worker taking over means a NEW version is live (see sw.js:
     install→skipWaiting→activate→clients.claim on every push). The cached
     shell that already loaded is now stale, so reload ONCE to pick up the
     fresh code automatically — no reloading two or three times after a
     deploy, and returning students do not stay on old code. A page that
     came straight from the network (a first-ever visit, or a second tab
     opened while the first worker was still installing) must NOT reload:
     it already is the current version, and that would bounce the load.

     "Controlled when it loaded" is read from the navigation's own timing,
     not only from navigator.serviceWorker.controller: the
     first worker can claim a page that is still waiting on its scripts, so
     by the time this line runs there IS a controller, though no worker
     served the page. workerStart is 0 when no worker handled the
     navigation. Where the browser has no such entry, the controller alone
     decides.

     Read NOW, while this file runs, and both listeners attached now too:
     sw.js installs only the shell before it takes over, so the takeover
     can come a second or two after the page opens. Wired from the window
     "load" event, a takeover that beat the event (it waits for the Firebase
     scripts and every image) would be missed and the tab would stay on the
     old page with the new cache behind it.
     Two signals, one reload: "controllerchange", and the "gc-sw-activated"
     message sw.js posts at the end of activate. The browser holds a
     message for a page that is still loading, so that one is heard even
     when the takeover came before this line ran. */
  const navTiming = (typeof performance !== 'undefined' && performance.getEntriesByType) ? performance.getEntriesByType('navigation')[0] : null;
  const hadController = !!navigator.serviceWorker.controller && !(navTiming && navTiming.workerStart === 0);
  /* Ask the worker for the files its install left for later (sw.js,
     precacheRest). Sent once the page has loaded, so those downloads don't
     compete with the page's own start-up. Harmless to send twice, and an
     older worker simply ignores it. */
  const askForRest = () => {
    try { if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({ type: 'gc-precache-rest' }); }
    catch(e) { /* best-effort: the fetch handler caches each file on first use anyway */ }
  };
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {/* offline support is best-effort */});
    askForRest();
  });
  /* ...and again when the connection or the tab comes back: a
     lid closed mid-fill fails the downloads in flight, and a tab that stays
     open all day has no second "load". Once the cache is complete this
     costs the worker one lookup per file and no request. */
  window.addEventListener('online', askForRest);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) askForRest(); });
  {
    /* A page no worker served is the version of ITS worker only: the one
       that takes it over first (a first visit, cleared site data), or that
       had already claimed it before this line ran. That
       takeover, both signals of it, gets no reload. Any other worker taking
       over later is a new deploy and reloads like any update: skipping
       every takeover would leave the tab on its old parts for the rest of
       the day, with their cache deleted by the new worker.
       A hard reload (Ctrl+Shift+R) loads with no controller while the
       site's worker is active: that worker never claims the page, so it
       is the page's own, and the first takeover after it is a deploy.
       Told apart by the worker object, which stays the same for one worker
       in one page. */
    let ownWorker = hadController ? null : navigator.serviceWorker.controller;
    if (!hadController && !ownWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(reg => { if (!ownWorker && reg && reg.active) ownWorker = reg.active; }, () => {});
    }
    const onNewWorker = () => {
      if (!hadController) {
        const w = navigator.serviceWorker.controller;
        if (!ownWorker) ownWorker = w;
        // Its own worker just took control: no reload, but it has only the
        // shell so far.
        if (!w || w === ownWorker) { if (document.readyState === 'complete') askForRest(); else window.addEventListener('load', askForRest, { once: true }); return; }
      }
      if (window.__swReloading) return;
      window.__swReloading = true;
      /* Everything the reload must not walk over. Jonathan pushes during
         class, so this fires while students are mid-task — and a reload here
         costs whatever is still only in memory.

         Waits, but not forever: a drill left open on an abandoned Chromebook
         would otherwise pin that tab to the old build for the rest of the
         day. The sign-in popup is unbounded — reloading the
         opener destroys the pending signInWithPopup promise, so the student
         finishes the popup and lands back on the sign-in wall, forced to
         sign in a second time — and so is unsaved work (in reload, below). */
      const SW_RELOAD_MAX_WAIT = 5 * 60 * 1000;
      const SW_RELOAD_SAVE_WAIT = 4000;   // one try at sending unsaved work, as long as Sign out's
      const startedWaiting = Date.now();
      const anyValue = (obj, fn) => Object.keys(obj || {}).some(k => obj[k] && fn(obj[k]));
      const busyReason = () => {
        // A live mic check / count-in (coach.js), or a take still recording:
        // a MediaRecorder blob lives in memory until the student keeps it.
        // Mid-sign-in. __authPopupPending (checked separately, and unbounded)
        // only covers the Google popup itself; this covers the Firestore boot
        // that follows it, which is the part that looks like a second sign-in
        // when a reload lands in it. See onAuthStateChanged.
        if (window.__authBootPending) return 'auth';
        if (window.coachMicLive) return 'mic';
        if (anyValue(recState, s => s.starting || s.recording)) return 'recording';
        // Mid-round in a Shuffle ('play') / Deck or Ear ('run') drill: the
        // round's score is only written when it finishes.
        if (anyValue(shuffleDrills, s => s.phase === 'play')) return 'drill';
        if (anyValue(deckDrills,    s => s.phase === 'run'))  return 'drill';
        if (anyValue(earDrills,     s => s.phase === 'run'))  return 'drill';
        // A Name the power chord round of ten ('play', app/drills-call.js): nothing of it is saved, but a reload throws
        // away the round and its score on screen. Not its play-along (Show answer on, st.answer, the default), which
        // never ends and has no score: holding for it would hold every deploy for the full 5 minutes.
        if (anyValue(powerNames,    s => s.phase === 'play' && !s.answer)) return 'drill';
        // An exit check part-way through: its picks are in memory only until
        // the last question, and a one-try check restarted by a reload would
        // hand the student a second go (or lose the first). Still bounded by
        // SW_RELOAD_MAX_WAIT, like the drills, if one is abandoned open.
        if (Object.keys(ecRuns).length) return 'check';
        // The tuning quiz part-way through (app/tunequiz.js): only the pass is saved, so a reload starts it again.
        if (typeof tuneQuizzes !== 'undefined' && anyValue(tuneQuizzes, s => (s.phase === 'ask' || s.phase === 'tune') && !!tqBox(s.key))) return 'quiz';
        // A Note Call round in progress (ncLive): its score is only written
        // when the round ends, and a reload drops it mid-level.
        if (ncLive) return 'drill';
        if (chcLive) return 'drill';
        // A practice card counting in or playing (pcState is set from pcStart
        // until pcStop): a reload cuts the song off mid-line and drops the
        // card's speed / Guitar / Metronome switches.
        if (pcState) return 'playing';
        // A quick song's recording playing (app/quicksongs.js, an earlier part: qsState from qsPlay until qsStop), the
        // same reason.
        if (typeof qsState !== 'undefined' && qsState) return 'playing';
        // An arcade game on screen (the no-mic ones too: their round and score are in memory only), and the Fretboard
        // Animator playing or part-way through a game (fvS, set by a file loaded on demand). Games' list and an Animator
        // standing still do not hold. Bounded by SW_RELOAD_MAX_WAIT.
        const games = document.getElementById('games-screen');
        if (games && !games.hidden && games.classList.contains('games-playing')) return 'game';
        // The Tuning Simulator over a step (simOpen, app/shell.js): the clean rounds toward the next level are in memory only.
        if (document.getElementById('sim-layer')) return 'game';
        if (typeof fvS !== 'undefined' && fvS && (fvS.playing || (fvS.game && fvS.game.asked > 0 && !fvS.game.over))) return 'game';
        // The teacher's TEST TAKES page (#test-takes, coach-recordings.js, an arcade part loaded on demand): a round
        // starting or running, a take not yet saved, or one saved under a minute ago (Chrome may still be asking whether the
        // site may download the second file). Its takes live only in this page's memory: a reload loses them. Bounded by
        // SW_RELOAD_MAX_WAIT; past it the reload goes ahead without asking (the page has no beforeunload question on purpose).
        if (typeof testTakesBusy === 'function' && testTakesBusy()) return 'takes';
        // A private song still downloading (app/songfiles.js, an earlier part): a card showing "Loading the song…
        // 40%" (sfWait), or any private file in flight (sfInflight, a lyric sheet too). A reload throws the download
        // away and the song counts against the month again: its "counted once" record lasts one page.
        if ((typeof sfWait !== 'undefined' && sfWait) || (typeof sfInflight !== 'undefined' && sfInflight.size)) return 'song';
        // The console's Delete or Start over for one student, while it runs (teacher-remove.js, a console part loaded on
        // demand): a reload cuts it off between two kinds of data. And one that stopped, until its result is closed: a
        // reload drops the "failed at …" the teacher is reading. Both within SW_RELOAD_MAX_WAIT.
        if (typeof trm !== 'undefined' && trm && (trm.phase === 'running' || (trm.phase === 'done' && trm.result && !trm.result.ok))) return 'delete';
        // The console's quick song page (teacher-quicksong.js, a console part) with changes not published, or its Publish
        // or Delete writing: a reload loses the page (its only copy) or cuts the write between the recording and the
        // song, and the page's own beforeunload question would stop the reload half-way. Within SW_RELOAD_MAX_WAIT.
        if (typeof tqs !== 'undefined' && tqs && typeof tqsDirty === 'function' && (tqsDirty() || (typeof TQS_WRITES !== 'undefined' && typeof sbBusy !== 'undefined' && TQS_WRITES.includes(sbBusy)))) return 'quicksong';
        // Echo, Spot the mistake and Record mine part-way: an Echo phrase playing or an Echo
        // game on screen, a Spot game on screen, a Record mine take made, played or kept on an open card. The tests are
        // cardGamesBusy's (app/save.js; the sign-in read's redraw asks it a narrower question). Bounded by SW_RELOAD_MAX_WAIT.
        const cardGame = cardGamesBusy();
        if (cardGame) return cardGame;
        // A Live In-Class Game round (live-quiz.js and its game files, live-changes.js ... live-spot.js: later files,
        // index.html only, so typeof). On a student's page: a question open on the game screen that this student can
        // still answer (the reload eats answer time, and the round's clock runs on: lqRoundOpenedAt), or whose pick is
        // still being sent; and a "Hear the chord change" round this page will send a result for (joined, or a press
        // made) and has not sent yet: its presses are in memory only until the section ends. On the console: its chord-change song playing or waiting to reveal
        // (lqTCc: a reload stops the song, and the Reveal that fires itself after it), and its open question (below).
        // The reload then lands between questions. Bounded by SW_RELOAD_MAX_WAIT like the rest.
        if (typeof lqSessionIsLive === 'function' && typeof lqSession !== 'undefined' && lqSessionIsLive(lqSession) && lqSession.state === 'question') {
          const s = lqSession, scr = document.getElementById('live-quiz-screen');
          if (typeof lqCcIsRound === 'function' && lqCcIsRound(s)) {
            if (!lqCcDone(s) && (lqCcRound.presses.length || lqCcJoinedId === s.sessionId)) return 'live';
          } else {
            const answered = !!(lqMyAnswer && lqMyAnswer.qIndex === s.qIndex);
            // A pick still being written (lqAnswer paints it first and sends it after): a reload now can lose it, game
            // screen open or not.
            if (answered && lqMyAnswer.sending) return 'live';
            if (scr && !scr.hidden && lqCanPlayHere() && (!answered || lqQuiz(s.quizId).changeAnswer) && !(Number(s.limitSec) && lqSecsLeft(s) === 0)) return 'live';
          }
        }
        if (typeof lqCcCurrent === 'function' && typeof lqTCc !== 'undefined' && lqCcCurrent(lqTCc)) return 'live';
        // The console's open question: a round whose answer only this page holds ("Higher or lower?" lqHlRound, "Which
        // strum is it?" lqSmRound, "Spot the mistake" lqSpRound: after a reload Reveal cannot score it), and a timed
        // question whose clock is still running (a reload starts the projector's countdown, and its auto-Reveal, again).
        const tq = typeof lqTSession !== 'undefined' && lqTSession && lqTSession.state === 'question' ? lqTSession : null;
        if (tq && ((typeof lqHlCurrent === 'function' && lqHlCurrent(tq)) || (typeof lqSmCurrent === 'function' && lqSmCurrent(tq)) || (typeof lqSpCurrent === 'function' && lqSpCurrent(tq)))) return 'live';
        if (tq && Number(tq.limitSec) > 0 && typeof lqTQOpenedAt !== 'undefined' && (performance.now() - lqTQOpenedAt) / 1000 < Number(tq.limitSec)) return 'live';
        // ...and past it, until its auto-Reveal has fired (lqTAutoTimer: the clock plus LQ_AUTO_REVEAL_GRACE_MS) and any
        // write of the strip is done (lqTBusy): a reload between the two starts the countdown again.
        if (tq && ((typeof lqTAutoTimer !== 'undefined' && lqTAutoTimer) || (typeof lqTBusy !== 'undefined' && lqTBusy))) return 'live';
        return null;
      };
      /* A throw inside busyReason (a part that loaded half, a state object of an unexpected shape) would end reload()
         before it set its next look, and the tab would stay on the old build for the rest of its life. So a throw counts
         as busy, because it cannot tell that nothing is mid-way and a reload is the one step that cannot be taken back,
         but only inside SW_RELOAD_MAX_WAIT like every other reason, so a test that keeps throwing never holds for
         good. Warned, and sent to the error log, once, not every 1.5 s. */
      let busyThrew = false;
      const busyNow = () => {
        try { return busyReason(); }
        catch (e) {
          if (!busyThrew) {
            busyThrew = true;
            console.warn('[guitar-class] the update reload could not tell if the page is busy: waiting, at most until the 5-minute cap', e);
            // To the error log, as the unhandled rejection it would otherwise be (app/boot.js
            // unhandledrejection), once.
            try { if (typeof SITE_ERRORS !== 'undefined') SITE_ERRORS.report('rejection', { reason: e }); } catch (_) { /* the log is best-effort */ }
          }
          return 'unknown';
        }
      };
      /* While this tab waits, the new worker holds only the shell. Ask it for
         the rest now, once, so that whenever the reload does come (up to 5
         minutes later, maybe with the Wi-Fi gone) the page it loads is all
         in the cache. A tab that reloads at once asks from
         its next "load" instead, after its own start-up requests. */
      let askedWhileWaiting = false;
      const waitMore = () => { if (!askedWhileWaiting) { askedWhileWaiting = true; askForRest(); } setTimeout(reload, 1500); };
      const reload = async () => {
        if (window.__authPopupPending) { waitMore(); return; }
        const inTime = Date.now() - startedWaiting < SW_RELOAD_MAX_WAIT;
        if (busyNow() && inTime) { waitMore(); return; }
        /* Work not saved yet (hasUnsavedWrites: a category inside queueSave's
           800 ms debounce or its retry backoff, or a write on the wire,
           _flushP) holds the reload with NO time limit: a student's unsaved
           work outranks a prompt update. A reload
           drops it — pagehide's flush is a Firestore write started during
           unload and is not reliably delivered. A tick still in the debounce
           is sent now (flushBeforeLeaving, the step Sign out uses, at most
           SW_RELOAD_SAVE_WAIT); a write on the wire, or a retry flushSave has
           scheduled, is left to the save code, and the tab looks again every
           1.5 s, busy states included, until it lands (offline: Firestore
           sends it when the connection is back).
           The one exception, so a write that can never land does not pin the
           tab forever: flushSave has given up ("Not saving", after
           SAVE_MAX_AUTO_RETRIES failed tries) while the device is online.
           Nothing re-sends those categories until the student's next save,
           so they hold the reload like the busy states above: until 5
           minutes after the takeover, then one last try, then the reload.
           Offline they are not given up on: the "online" listener
           (app/shell.js) re-arms them, and the tab waits for it. */
        if (hasUnsavedWrites()) {
          const gaveUp = !_flushP && _saveFailCount > SAVE_MAX_AUTO_RETRIES && navigator.onLine !== false;
          if (!gaveUp) {
            if (!_flushP && !_saveFailCount && await flushBeforeLeaving(SW_RELOAD_SAVE_WAIT)) return reload();
            waitMore(); return;
          }
          if (inTime) { waitMore(); return; }
          await flushBeforeLeaving(SW_RELOAD_SAVE_WAIT);
          /* A tick made during that last try re-armed the save code (queueSave
             starts its count again): that work is not given up on, so it holds
             the reload like any other. The last try's own write,
             if still out, does not. */
          if (_saveFailCount <= SAVE_MAX_AUTO_RETRIES && hasUnsavedWrites()) return reload();
        }
        /* Tell the next load this refresh was the site updating itself, so the
           wall says "Updating…" rather than walking the student back through
           the sign-in screens it shows after a real sign-in. */
        try { sessionStorage.setItem('gcSwUpdating', '1'); } catch(e) { /* storage blocked — reload anyway, just without the message */ }
        /* ...and where this tab was, so the next load can open the same
           page instead of the home page (swResumeSave, near SW_UPDATE_BOOT). */
        swResumeSave();
        location.reload();
      };
      reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onNewWorker);
    /* No guard on the message. The worker posts it once, as it takes over,
       to the pages open at that moment; the page this reload produces is not
       one of them (its request waits for the takeover to finish). A "quiet
       window" on the reloaded page would be wrong: it
       could swallow the only signal of a second deploy that took over
       before this file ran. The worst case without it is one extra reload,
       never a loop. */
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'gc-sw-activated') onNewWorker(); });
  }
}

/* ── The hash router listens from here on: every function it calls is defined by now ──
   pushState/go() traversals fire popstate, not hashchange — listen for both (the lastRoutedHash guard in
   routeExploreHash absorbs the browsers that fire both). */
window.addEventListener('hashchange', routeExploreHash);
window.addEventListener('popstate', routeExploreHash);

/* The access screen (app/boot.js showAccessScreen) checks again when the tab
   comes back, at most once every 30 s: "Check back later" without a timer. */
document.addEventListener('visibilitychange', () => { if(!document.hidden && accessLocked) accessRecheck(false); });
/* After a failed sign-in read: the Wi-Fi is back, try the read now (progressLoadRetryOnline, app/save.js; it does
   nothing unless a retry is running). */
window.addEventListener('online', progressLoadRetryOnline);
/* Built songs: read their list again when the tab comes back, at most once every 15 minutes (BS_RETURN_MS, app/builtsongs.js). */
document.addEventListener('visibilitychange', () => { if(!document.hidden && !(isGuestUser() && !appIsOnScreen())) builtSongsSyncSoon(); });   // a guest still booting reads after its pass (app/guest.js)
/* A guest tab that stayed open comes back on a later day (a lid shut overnight, the back-forward cache): its day is over
   (guestResumeCheck, app/guest.js): it signs out, and the signed-out answer reloads the tab to the sign-in screen. */
document.addEventListener('visibilitychange', guestResumeCheck);
window.addEventListener('pageshow', e => { if(e.persisted) guestResumeCheck(); });
/* Usage counts (app/save.js countToolOpen): the opens not sent yet go as the tab goes out of sight (a lid shut, another
   tab, a Song Journey page opened in a new tab, the page closing). Nothing pending, nothing sent. */
document.addEventListener('visibilitychange', () => { if(document.hidden) flushToolOpens(); });
/* ...and a Song Journey link in a step's text counts its open (countJourneyLinkClick, app/save.js); capture, so a
   handler that stops the click on the way cannot hide it. */
document.addEventListener('click', countJourneyLinkClick, { capture: true, passive: true });
/* ...and a Tuning Simulator link in a step's text counts its open and opens the simulator over the step (simLinkClick,
   app/save.js): not passive, it keeps the browser from following the link. */
document.addEventListener('click', simLinkClick, { capture: true });

/* ── The practice-card player's keys (KEYS in app/cards.js): one keydown listener, the two that note which
   card the student last touched or tabbed into, and the pointerup and click that let go of the focus a mouse or
   touch press left on a card control. Registered after audio-ui.js's role="button" Space handler, so a Space that
   handler took arrives here already cancelled. For the page's life, like the site's other keys. */
document.addEventListener('keydown', pcKeydown);
document.addEventListener('pointerdown', pcKeyNote, { capture: true, passive: true });
document.addEventListener('focusin', pcKeyNote);
document.addEventListener('pointerup', pcKeyPointerUp, { capture: true, passive: true });
document.addEventListener('click', pcKeyClick, { capture: true, passive: true });

/* ── Start sign-in: the LAST statement of the app script ──
   Everything above is defined by now, so the callback can use any of it. See the note in app/boot.js after
   "Back where you were". Keep it last: a statement added after it would be code the callback cannot
   count on. */
if(auth) auth.onAuthStateChanged(async user=>{
  clearTimeout(_authRevealTimer);
  if(user){
    /* A DIFFERENT student, with no signed-out answer in between (Firebase
       reports B straight over A — another tab's sign-in on a shared
       Chromebook). Everything the null branch below guards against applies
       here too, plus a pending save of A's that would now go out under B's
       uid. Same hard reset, same loop guard: after the reload currentUser
       starts null. Leave currentUser alone so no flush can write A's work
       into B's doc.
       This reloads even while signOut() is running. It cannot stand aside
       ("signOut reloads itself"): signOut() does not always reload. When
       its wait runs out unsaved it stays on A's screen with the "not saved"
       notice — with Firebase signed in as B, every later save of A's would
       be refused under B's credentials, and "Sign out anyway" would sign
       B out.
       A's queued work can't be sent under B either way. _authUserSwapped
       stops that signOut(), once its wait ends, from signing B out of every
       tab in the moment before this page goes. */
    if(currentUser && !isDevBypassUser() && currentUser.uid !== user.uid){
      _authUserSwapped = true;
      guestSessionClearKeepCode();   // clears the session, but not a guest link's code still waiting for its pass (app/guest.js)
      location.reload();
      return;
    }
    /* A "guest link not open" or "no internet" card is on screen and a sign-in reaches this tab (a student with Google, or
       another guest, in another tab): the card goes, by a reload that boots the new user. Its Leave button never signs a
       student out (app/guest.js). */
    /* Another tab's NEW guest: join it, never run this card's own (maybe old) kept code, which the rules would refuse and
       the card would sign the new guest out. */
    if(guestCardUp && !IS_TEACHER_MODE){ if(user.isAnonymous === true) guestPendingClear(); location.reload(); return; }
    /* An anonymous user is a guest (app/guest.js). On the console it is not an account: the normal sign-in screen. On the
       student site a guest session left from an earlier day (a shared browser) is signed out; the null branch below then
       shows the sign-in screen. A guest that is still STARTING in another tab (its pass and day stamp not written yet) is
       not a leftover: this tab waits for that tab and loads again (guestAwaitOtherTab). */
    if(user.isAnonymous === true){
      if(IS_TEACHER_MODE){ guestConsoleSignedOut(); return; }
      if(guestDayEnded(user)){ if(guestStartingElsewhere()) guestAwaitOtherTab(); else guestEndDay(); return; }
    }
    currentUser = user;
    // They're in — but showApp() is still two Firestore round trips away.
    // Take BOTH sign-in buttons off the screen NOW, before the awaits below,
    // or the student spends that whole wait looking at a sign-in page they
    // just came back from and signs in a second time. See setAuthWallChecking().
    // The header goes straight to the real user header rather than blank: their
    // own name appearing is the clearest possible "it worked, stop clicking",
    // and it's the same markup showApp()/showTeacherApp() is about to write.
    /* The sign-in is NOT over when the popup closes. __authPopupPending clears
       the instant signInWithPopup resolves, but showApp() is still a ~100 KB
       Firestore SDK download and two reads away — 5-15 s on school Wi-Fi, and
       a new service worker takes over inside that time (a few seconds, with
       the shell-first install).
       A post-deploy reload landing in that window throws the finished sign-in
       away and replays the whole sequence: the "it signed me in twice" report.
       The reload at the bottom of this file waits on this flag, bounded by its
       own 5-minute cap so a Firestore read that never returns still can't pin
       a tab to the old build for the rest of the day. */
    window.__authBootPending = true;
    /* A guest (app/guest.js): an anonymous user, never on the console. A real Google user who opened a guest link keeps
       their own session: the code is dropped. */
    const guest = isGuestUser();
    if(!guest && guestCodeThisLoad) guestPendingClear();
    setAuthWallChecking(guest ? 'guest.opening' : (SW_UPDATE_BOOT ? 'auth.updating' : 'auth.loading'));
    document.getElementById('user-area').innerHTML = userHeaderHtml(user);
    if(window.PM) PM.syncHeader(false);   // hidden until showApp: no app behind it yet, and never on the teacher console
    startAuthStallTimer();   // ...but don't strand them there if the load never finishes
    try{
      /* Built songs (app/builtsongs.js): one read of their list, started here and not waited for; the Songs page,
         the console's Songs view and a deep link to one pick them up when it lands. */
      if(!guest) builtSongsSync();   // a guest's list read waits for its pass (guestBoot, app/guest.js)
      if(IS_TEACHER_MODE){ await ensureTeacherJs(); showTeacherApp(user); clearAuthStallTimer(); }
      else if(guest){
        /* No progress, no start-over, no access screen: the pass, the class settings, then the app with the guest bar. */
        if(await guestBoot(user)){ clearAuthStallTimer(); showApp(user); }
      }
      else {
        /* The legacy ticks are folded in after the settings read: its comparison with this Chromebook's reset marker
           (app/save.js progressDeviceReset) clears copies a Delete made old before anything kept here is sent. */
        await loadProgress(); await loadClassConfig(); caAdoptLocalTicks();
        await progressStartOverAtSignIn();   // the teacher's Start over / Delete, once, at sign-in only (app/save.js)
        clearAuthStallTimer();   // cleared here, not inside showApp/showPausedScreen, so every exit from the wait is covered
        /* An account the rules refused (not @seq.org, not allowed by the
           teacher): the access screen instead of the site. Decided from the
           two reads above, no read of its own (accessRefusedAtBoot in
           app/boot.js). */
        if(accessRefusedAtBoot(user)) showAccessScreen(user);
        else if(accountPaused) showPausedScreen(user); else showApp(user);
        /* "A song you asked for is on the site": once per page load, a student whose app is on screen only (not the
           access or paused screen; app/songrequests.js). Not waited for. */
        if(appIsOnScreen() && typeof srAddedStart === 'function') srAddedStart().catch(() => {});
        /* The read above failed: keep trying it while the student changes nothing (app/save.js). Only a student
           whose app is on screen: the access and paused screens have nothing to load into. */
        if(progressLoadFailed && appIsOnScreen()) progressLoadRetryStart();
      }
    } finally {
      // finally, not after the branch: a throw in there must not leave the flag
      // set, or the tab would sit on old code until the 5-minute cap expires.
      window.__authBootPending = false;
    }
  } else {
    /* Signed out from ANOTHER tab (or the session ended under us) while this
       one was showing a student. The resets below don't reach the built
       #week-panels DOM (_modulesRendered keeps it), so the next student to
       sign in on this tab would see — and, through toggleStepDone /
       saveReflection reading that DOM, save into their own doc — the last
       student's ticks and typed answers. Same hard reset signOut() does.
       Can't loop: after the reload currentUser starts null. signOut()'s own
       path skips this (it reloads itself), and so does the dev bypass, which
       never signed in to Firebase. */
    /* A guest card (offline, or "not open") is on screen and another tab signs its anonymous user out: the card stays. A reload
       here would keep the code and sign a NEW guest in on its own: two tabs doing that to each other never stop, and a card
       left open would pull the next person's plain tab into guest view. Only "Try again" starts a guest sign-in again
       (app/guest.js). */
    if(guestCardUp && !IS_TEACHER_MODE){ currentUser = null; window.__authBootPending = false; return; }
    if(currentUser && !isDevBypassUser() && !_signOutReloading){
      guestSessionClearKeepCode();   // as above
      location.reload();
      return;
    }
    /* A visit by guest link: sign in anonymously, then this handler runs again with that user (app/guest.js). */
    if(guestWanted()){ guestBegin(); return; }
    window.__authBootPending = false;
    progressLoadRetryStop();   // a retry of the last student's read never reaches the next one (app/save.js)
    currentUser = null; progress = {}; responses = {}; completed = {}; completedDeletes = new Map(); classActivities = {}; classActivitiesDeletes = new Map(); caStepDone = {}; caStepDeletes = new Map(); exitChecks = {}; games = {}; streak = { count:0, lastDay:null }; gamesAccessOn = true; micSampling = { on: false, max: 0 }; micTakesCount = Infinity; studentPeriod = ''; periodOverride = ''; moduleOpenThrough = 0; hiddenActivityIds = {}; activityForMe = {}; activityDates = {}; activityTitles = {}; activityNumbers = {}; activityBoard = {}; activityBoardOn = false; activityClears = {}; retiredActivityIds = {}; optionalActivityIds = {}; activityPins = []; songLibraryIds = {}; classSongIds = {}; progressLoadFailed = false;
    songFavs = {}; songFavsMine = {}; songFavsSaved = {};   // the Songs page's stars, this session's taps and what the doc holds go with the student (app/save.js, Song favorites)
    document.body.classList.remove('ca-gated');   // next sign-in recomputes it fresh — don't leave a stale gate showing over the sign-in wall
    if(typeof gamesResetForUser === 'function') gamesResetForUser();   // Note Runner's module caches must not leak into the next signed-in user
    if(typeof lqStopListening === 'function') lqStopListening();       // and the live-quiz listener must not keep firing under the next student
    practiceLog = loadLocalPracticeLog();   // per-skill rep history: back to the local copy on sign-out
    _moduleStripStates = {};   // next user's first strip render is a first paint, not a celebration
    revealAuthWallSignIn();   // a real "signed out" answer — checking is over, show the buttons
    document.getElementById('auth-wall').style.display='block';
    document.getElementById('app').style.display='none';
    document.getElementById('teacher-app').style.display='none';
    document.getElementById('teacher-denied').style.display='none';
    document.getElementById('fab-group').style.display='none';
    document.getElementById('search-btn').style.display='none';
    document.getElementById('user-area').innerHTML=`<button class="btn-sign" onclick="signIn()" data-i18n="header.signIn">${t('header.signIn')}</button>`;
    if(window.PM) PM.syncHeader(false);   // signed out: the practice-minutes strip goes with the student
    builtSongsClear();   // signed out: no built song stays on the page (app/builtsongs.js)
    if(typeof qsStop === 'function') qsStop();   // …and a quick song's recording stops now, not at its frame's backstop (app/quicksongs.js)
  }
});
