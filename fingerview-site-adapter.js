/* ══════════════════════════════════════════════════════════════════════
   fingerview-site-adapter.js — Finger View: the ONE small file every page
   loads. Hidden from students: nothing on the site links to it.

   It does nothing at all unless the address carries  ?fv=<card id>  (no
   listener, no timer, no storage read, no request). With it, and never on the
   teacher console, it waits for a signed-in app that is on screen (as the
   "Hear It First" adapter, trainer-site-adapter.js, does), then loads the
   view's stylesheet and its two scripts on demand and opens the view on that
   practice card:

     .../index.html?fv=ca-10                the view, after sign-in
     .../index.html?fv=ca-10&fvdebug=1      also window.__fv for tools
     .../index.html?fv=ca-90&gpart=lead     a song's other guitar part (Advanced rhythm: advanced)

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

  /* The button on a practice card: stop the card's song, load the view's files, open the view on that card. The
     card is on screen, so the view trusts it (fromCard), whatever the class's release settings say. */
  window.fvLaunchFromCard = function (id) {
    if (!id || (typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE)) return;
    try { if (typeof stopAllDemoAudio === 'function') stopAllDemoAudio(); } catch (e) { /* nothing playing */ }
    launch(id, { fromCard: true });
  };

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
    if (signedIn()) { clearInterval(poll); launch(cardId, { debug: param('fvdebug') === '1', part: param('part'), gpart: param('gpart') }); }
    else if (waited > 15 * 60 * 1000) clearInterval(poll);
  }, 300);

  function loadCss(href) {
    return new Promise(function (resolve) {
      if (document.querySelector('link[data-fv-css]')) { resolve(); return; }
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-fv-css', '1');
      l.onload = function () { resolve(); };
      l.onerror = function () { resolve(); };
      document.head.appendChild(l);
    });
  }

  function launch(id, opts) {
    /* Each name literal, so tools/never-blocks.mjs's loadedScripts() and tools/lint.mjs find it. */
    Promise.all([loadCss('fingerview.css'), loadScriptOnce('fingerview-core.js')])
      .then(function () { return loadScriptOnce('fingerview-ui.js'); })
      .then(function () {
        if (!window.FV_CORE || typeof fvOpen !== 'function') throw new Error('Finger View files missing');
        fvOpen(id, opts);
      })
      .catch(function (e) {
        if (window.console) console.warn('Finger View could not start:', e && e.message);
      });
  }
})();
