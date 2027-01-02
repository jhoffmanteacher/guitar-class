/* ══════════════════════════════════════════════════════════════════════
   fingerview-site-adapter.js — Fretboard Animation (first called Finger
   View): the ONE small file every page loads. Students reach it from one door,
   the "Fretboard Animation" button in a practice card's song (below).

   Apart from that button it does nothing at all unless the address carries
   ?fv=<card id>  (no listener, no timer, no storage read, no request). With
   it (the view writes it there itself on a Section or Part pick), and never on the
   teacher console, it waits for a signed-in app that is on screen (as the
   "Hear It First" adapter, trainer-site-adapter.js, does), then loads the
   view's stylesheet and its two scripts on demand and opens the view on that
   practice card:

     .../index.html?fv=ca-10                the view, after sign-in
     .../index.html?fv=ca-10&fvdebug=1      also window.__fv for tools
     .../index.html?fv=ca-90&gpart=lead     a song's other guitar part (Advanced rhythm: advanced)
     .../index.html?fv=ca-29&chords=power   a song's other chord version (full / power), where the card has both

   The on-demand files (fingerview.css, fingerview-core.js, fingerview-ui.js)
   are in no sw.js list (tools/checks/lib.mjs SHELL_NOT_PRECACHED). This file
   is in PRECACHE_CRITICAL and ASSETS, because every page loads it.
   tools/checks/fingerview.mjs pins all of it.

   THE BUTTON IN THE SONG (Jonathan, 2026-12-13, "not the card but within the song"): every practice card a student
   opens carries a "Fretboard Animation" button (fvCardButtonHtml, app/cards-views.js) that calls fvLaunchFromCard()
   below. Defining that function runs nothing: still no listener, timer, storage read or request until it is pressed.
   A guest (look-only) visitor gets the same button.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function param(name) {
    var m = new RegExp('[?&#]' + name + '=([^&#]*)').exec(window.location.href || '');
    return m ? decodeURIComponent(m[1]) : null;
  }

  /* The button on a practice card: load the view's files, then stop the card's song and open the view on that card, at
     the speed and section it is on
     (files that can't load leave the song playing and say so). The card is on screen, so the view trusts it
     (fromCard), whatever the class's release settings say. A student who goes to another page while the files load
     gets no view (and keeps the song): `from` is the page the button was pressed on. */
  window.fvLaunchFromCard = function (id) {
    if (!id || (typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE)) return;
    launch(id, { fromCard: true }, window.location.hash);
  };

  /* WHAT'S NEXT? (fingerview-game.js): the Games page's card (gamesShow('fvnext'), coach-hub.js) opens the view in game
     mode: 'next' (the song quiz, on the first song the game can ask about) or 'drill' (the two-chord drill, on `pair`'s
     two chords when the other game's button opened it, fvnPractice in coach-hub.js). Defining it runs nothing, as
     fvLaunchFromCard. */
  window.fvLaunchGame = function (mode, pair) {
    if (typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE) return;
    launch('', { game: mode === 'drill' ? 'drill' : 'next', pair: pair || null }, window.location.hash);
  };

  /* The stylesheet's one load, shared by every press (loadCss). Above the early return: the button works with or
     without ?fv= in the address. */
  var cssLoad = null;

  var cardId = param('fv');
  if (!cardId) return;
  if (typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE) return;

  /* ── Wait for a signed-in, painted app (never over the sign-in screen) ── */
  function signedIn() {
    try { return typeof currentUser !== 'undefined' && !!currentUser && typeof appIsOnScreen === 'function' && appIsOnScreen() && typeof progressDeviceLocalOk === 'function' && progressDeviceLocalOk(); }
    catch (e) { return false; }
  }
  var waited = 0, poll = setInterval(function () {
    waited += 300;
    if (signedIn()) { clearInterval(poll); launch(cardId, { debug: param('fvdebug') === '1', part: param('part'), gpart: param('gpart'), chords: param('chords'), game: param('fvgame') === 'next' ? 'next' : null }); }
    else if (waited > 15 * 60 * 1000) clearInterval(poll);
  }, 300);

  /* The view opens only once its stylesheet is in: without it the view lies unstyled below the fold while the page
     behind it is inert. Every press shares the one promise, so a second press while it loads waits for it too; a
     failed load drops the dead <link> and the promise (as loadScriptOnce does), so the next press fetches it again. */
  function loadCss(href) {
    if (cssLoad) return cssLoad;
    cssLoad = new Promise(function (resolve, reject) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-fv-css', '1');
      l.onload = function () { resolve(); };
      l.onerror = function () { l.remove(); cssLoad = null; reject(new Error(href + ' failed to load')); };
      document.head.appendChild(l);
    });
    return cssLoad;
  }

  function launch(id, opts, from) {
    /* Each name literal, so tools/never-blocks.mjs's loadedScripts() and tools/lint.mjs find it. */
    Promise.all([loadCss('fingerview.css'), loadScriptOnce('fingerview-core.js')])
      .then(function () { return loadScriptOnce('fingerview-ui.js'); })
      .then(function () { return opts.game ? loadScriptOnce('fingerview-game.js') : null; })
      .then(function () {
        if (!window.FV_CORE || typeof fvOpen !== 'function') throw new Error('Finger View files missing');
        if (opts.game && typeof fvGameNew !== 'function') throw new Error('Finger View game file missing');
      })
      /* Two handlers, not a .catch: only a load failure blames the internet. A throw inside fvOpen is a code error,
         so it is left to reject unhandled, and the site's safety net (app/boot.js) shows its banner and logs it, as
         any other code error; the half-open view is closed first so the page behind it is not left inert. */
      .then(function () {
        if ((opts.fromCard || (opts.game && from !== undefined)) && window.location.hash !== from) return;
        if (opts.game && window.coachMicLive) return;   /* "Again" was pressed while the files loaded: a round is listening, so the view must not cover it */
        if (opts.fromCard) opts.card = fvCardState(id);   /* the speed and section the card is on, read before its song is stopped */
        if (opts.fromCard) { try { if (typeof stopAllDemoAudio === 'function') stopAllDemoAudio(); } catch (e) { /* nothing playing */ } }
        try { fvOpen(id, opts); } catch (e) {
          try { if (typeof fvClose === 'function') fvClose(); } catch (e2) { /* already gone */ }
          throw e;
        }
      }, function (e) {
        if (window.console) console.warn('Finger View could not start:', e && e.message);
        /* Offline, or a file that failed: the view's files are not precached (SHELL_NOT_PRECACHED). */
        try { if (typeof gateToast === 'function' && typeof t === 'function') gateToast(t('fv.cantLoad')); } catch (e2) { /* no toast here */ }
      });
  }
})();
