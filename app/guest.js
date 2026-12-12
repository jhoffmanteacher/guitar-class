/* ══════════ The guest preview link ══════════
   A look-only way into the student site for people with no @seq.org account (a colleague, a visitor). Jonathan turns
   it on and off, gives it an end date and makes a new link in the console (teacher-guestlink.js, "Guest link"); the
   link is  <site>/?guest=<code>  with a code of 32 lower-case hex characters, kept in config/guest. Nobody without the
   link gets in.

   WHAT A GUEST IS: a Firebase ANONYMOUS user (no Google sign-in), signed in with LOCAL persistence (Firebase's default), so a
   Song Journey page opened in a new tab is in guest view too, and guest view lasts until "Leave guest view" or the end of
   the day it began (A SHARED BROWSER, below) (2026-12-12:
   SESSION persistence left Journey tabs signed out, with no private songs).
   isGuestUser() and isLookOnlyUser() (app/boot.js) say so; every "does this write?" test in the site asks
   isLookOnlyUser(). A guest is a gate previewer (isGatePreviewer(), app/shell.js): every module, set and Module Review is
   open, so a visitor can look at the whole course (the lead's call 2026-12-12, matching "see the whole thing"), not only what a student has reached. The ONLY Firestore write a guest page makes is its own guestPasses/{uid} doc (below). It READS this
   month's song-file download counter and stops at its limit like a student, but never raises it (songFilesUsage:
   app/songfiles.js; the rules let a guest read it, never write it, so a leaked link cannot fill the month's count). It loads no progress, no live quiz,
   no practice minutes, no mic-take prompt, no song requests, no error log, no problem report (firestore.rules
   isGuest() allows only config/class, song files, built songs, the built-songs list and lyric sheet edits and the counter: reads).

   THE PASS: guestPasses/{uid} = { code, at }. The rules let a guest read the class settings only while its pass holds
   the CURRENT code of an open link, so the pass is written BEFORE the first read of a load that came with a code
   (guestBoot), and a new link or turning the link off locks every old pass out at once. A reload keeps the guest
   (LOCAL persistence, no code needed); the read of config/class is the check, and a refusal is the "link not open"
   screen.

   THE CODE: read from ?guest= at load, taken out of the address bar at once (history.replaceState; other parameters
   and the hash stay), and kept in sessionStorage (gcGuestCode, "<code>|YYYY-MM-DD") until the pass is written, so a reload in the middle of
   the boot (the update reload) does not lose it. A kept code counts only on the day it was kept: a tab restored, or a Try
   again pressed, on a later day is not a visit. Student mode only: the console (?teacher) ignores ?guest. A student
   already signed in with Google who opens a guest link keeps their own session: the code is dropped.

   BOOT (app/start.js onAuthStateChanged): signed out with a code → guestBegin() signs in anonymously and the handler
   fires again with that user → guestBoot() writes the pass, reads the class settings, shows the bar → showApp().
   Failure → the "link not open" screen (a different title and line, and a Try again button that reloads keeping the code,
   only when it is a real network failure: guestIsNetworkFailure).
   Leaving: guestLeave() signs out and loads the site address (the sign-in screen).

   A SHARED BROWSER (2026-12-12, LOCAL persistence keeps a guest signed in): the next person who opens the plain site
   must reach the sign-in screen. So (1) every "link not open" screen signs the anonymous user out behind itself
   (guestSignOutBehind), and (2) guest view ends by itself at the end of the day it began: the day the pass was written
   is kept in localStorage (gcGuestDay, "uid|YYYY-MM-DD", the device's own date); a load on a later day, with an
   anonymous user and no fresh ?guest code, signs it out and shows the sign-in screen (guestDayEnded, app/start.js; the
   same test on Journey pages, tabs/journey.js). A fresh link writes the pass again and restarts the day. A tab that
   stays open ends it too when it comes back on a later day (guestResumeCheck: tab return, back-forward cache).
   ANOTHER TAB, WHILE A GUEST IS STARTING (2026-12-12): the new anonymous user reaches every open tab of the site at
   once, before its pass and day stamp exist; a plain tab would read that as a leftover and sign the guest out mid-boot.
   So guestBegin first writes gcGuestDay = "starting|<ms>"; for the next 60 s another tab that finds an anonymous user
   with that marker waits (guestStartingElsewhere, guestAwaitOtherTab) and reloads when the stamp lands, or at 61 s; never once
   a real account reached that tab or a Google popup is open (guestWaitOver). A "no internet" card that finds another
   tab's new anonymous user drops its own kept code before it reloads (app/start.js).

   Nothing here runs at load but guestReadAddress(); it uses only app/boot.js (IS_TEACHER_MODE, auth, currentUser). */
const GUEST_CODE_RE = /^[0-9a-f]{32}$/;
const GUEST_PENDING_KEY = 'gcGuestCode';   // sessionStorage: "<code>|YYYY-MM-DD" (the device's day), a code taken from the address until its pass is written
const GUEST_KEPT_RE = /^([0-9a-f]{32})\|(\d{4}-\d{2}-\d{2})$/;
const GUEST_PASS_WAIT_MS = 10000;          // the pass write: no answer by then reads as offline
let guestCodeThisLoad = '';                // a well-formed code this load came with (address, or kept from this tab's earlier load)
let guestBadLink = false;                  // ?guest= was in the address but is not a well-formed code
let guestBeginning = false;                // the anonymous sign-in is in flight (one at a time)
function guestReadAddress(){
  const teacher = typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE;
  if(teacher && !/[?&]guest=/.test(location.search)) return;
  try {
    const u = new URL(location.href);
    if(u.searchParams.has('guest')){
      const raw = String(u.searchParams.get('guest') || '').trim();
      u.searchParams.delete('guest');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      if(teacher) return;   // the console never opens a guest view: the code only leaves the address
      if(GUEST_CODE_RE.test(raw)){
        guestCodeThisLoad = raw;
        try { sessionStorage.setItem(GUEST_PENDING_KEY, raw + '|' + guestToday()); } catch(e){ /* storage blocked: this load still has the code */ }
      } else guestBadLink = true;
    }
    if(!guestCodeThisLoad && !teacher) guestCodeThisLoad = guestKeptCode();
  } catch(e){ /* an address that will not parse: no guest */ }
}
/* The code kept by an earlier load of this tab, only while it is the day the link was opened: a tab restored, or a Try
   again pressed, on a later day is not a visit (guestDayEnded then ends its guest session). A stale one is dropped. */
function guestKeptCode(){
  let kept = '';
  try { kept = sessionStorage.getItem(GUEST_PENDING_KEY) || ''; } catch(e){ kept = ''; }
  const m = GUEST_KEPT_RE.exec(kept);
  if(m && m[2] === guestToday()) return m[1];
  if(kept){ try { sessionStorage.removeItem(GUEST_PENDING_KEY); } catch(e){ /* nothing kept */ } }
  return '';
}
guestReadAddress();
function guestPendingClear(){
  guestCodeThisLoad = '';
  try { sessionStorage.removeItem(GUEST_PENDING_KEY); } catch(e){ /* nothing kept */ }
}
/* ── The guest's day (see the header): "uid|YYYY-MM-DD" by the device's own date ── */
const GUEST_DAY_KEY = 'gcGuestDay';
function guestToday(){
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function guestDayStamp(user){
  try { localStorage.setItem(GUEST_DAY_KEY, user.uid + '|' + guestToday()); } catch(e){ /* storage blocked: the next load ends this guest view */ }
}
function guestDayClear(){
  try { localStorage.removeItem(GUEST_DAY_KEY); } catch(e){ /* nothing kept */ }
}
/* A guest sign-in under way in some tab (guestBegin): "starting|<ms>" stands in gcGuestDay until its pass is written. */
const GUEST_STARTING_MS = 60000;
const GUEST_STARTING_RE = /^starting\|(\d+)$/;
function guestStartingElsewhere(){
  let v = '';
  try { v = localStorage.getItem(GUEST_DAY_KEY) || ''; } catch(e){ v = ''; }
  const m = GUEST_STARTING_RE.exec(v);
  return !!m && Math.abs(Date.now() - Number(m[1])) < GUEST_STARTING_MS;
}
/* The sign-in did not work, or the pass did not land: the marker must not keep other tabs waiting. */
function guestStartingClear(){
  try { if(GUEST_STARTING_RE.test(localStorage.getItem(GUEST_DAY_KEY) || '')) localStorage.removeItem(GUEST_DAY_KEY); } catch(e){ /* nothing kept */ }
}
/* This tab found a guest that is still starting in another tab: wait for that tab's stamp (or its marker going away),
   then load again. Bounded: a guest tab closed mid sign-in leaves a marker that is stale after 60 s. */
let guestWaiting = false;
let guestWaitShowSignIn = false;   // 15 s of waiting have passed: the normal sign-in button shows under the line
const GUEST_WAIT_SIGNIN_MS = 15000;
/* The wait is over once a real account reached this tab (the sign-in button below, or another tab) or a Google popup is
   open: no reload under that account's work, no button over its loading line. Nobody signing in: the reloads still come. */
function guestWaitOver(){ return !!(currentUser || window.__authPopupPending); }
function guestWaitSignInShow(){
  if(guestWaitOver()) return;
  guestWaitShowSignIn = true;
  const s = document.getElementById('auth-signin');
  if(s) s.hidden = false;
}
function guestAwaitOtherTab(){
  setAuthWallChecking('guest.opening');
  if(guestWaitShowSignIn) guestWaitSignInShow();
  if(guestWaiting) return;
  guestWaiting = true;
  setTimeout(guestWaitSignInShow, GUEST_WAIT_SIGNIN_MS);   // a marker left by a closed tab holds for 60 s: a way out for the person waiting
  window.addEventListener('storage', e => { if(!guestWaitOver() && ((e.key === GUEST_DAY_KEY && !GUEST_STARTING_RE.test(e.newValue || '')) || e.key === null)) location.reload(); });
  setTimeout(() => { if(!guestWaitOver()) location.reload(); }, GUEST_STARTING_MS + 1000);
}
/* A tab that stayed open comes back (tab return, back-forward cache) on a later day: the guest's day is over. Nothing
   while a guest is still starting in some tab (the marker, above) or while this load's own pass is not written yet. */
function guestResumeCheck(){
  if(document.hidden || !isGuestUser() || guestStartingElsewhere()) return;
  if(guestDayEnded(currentUser)) guestEndDay();
}
/* sessionStorage.clear() for a reload that must forget a student, but not a guest link's code still waiting for its pass. */
function guestSessionClearKeepCode(){
  const kept = guestKeptCode();
  try { sessionStorage.clear(); } catch(e){ /* nothing to clear */ }
  if(kept){ try { sessionStorage.setItem(GUEST_PENDING_KEY, kept + '|' + guestToday()); } catch(e){ /* storage blocked */ } }
}
/* An anonymous user this load did not come to by a fresh link, whose day is over (no stamp, another user's stamp, an
   earlier date)? Then it is a leftover on a shared browser, not a visit. */
function guestDayEnded(user){
  if(guestCodeThisLoad) return false;
  let v = '';
  try { v = localStorage.getItem(GUEST_DAY_KEY) || ''; } catch(e){ v = ''; }
  return v !== user.uid + '|' + guestToday();
}
/* Ends a leftover guest session: signed out, and the boot's signed-out branch shows the sign-in screen. */
function guestEndDay(){
  guestDayClear();
  try { if(auth) auth.signOut().catch(() => {}); } catch(e){ /* nothing to sign out */ }
}
/* The "link not open" screen is up: sign the anonymous user out behind it, so the next person who opens the plain site
   gets the sign-in screen, not this card. The signed-out branch of the boot (app/start.js) leaves the screen alone
   (guestCardUp). */
function guestSignOutBehind(){
  guestDayClear();
  try {
    if(auth && auth.currentUser && auth.currentUser.isAnonymous === true){ _signOutReloading = true; auth.signOut().catch(() => {}); }
  } catch(e){ /* the Leave button signs out too */ }
}
/* The console on a browser that holds a guest session: an anonymous user is not a console account. The normal
   signed-out screen (the Google sign-in replaces the guest), no "?" name, no denied card. */
function guestConsoleSignedOut(){
  revealAuthWallSignIn();
  const w = document.getElementById('auth-wall');
  if(w) w.style.display = 'block';
  ['app', 'teacher-app', 'teacher-denied', 'fab-group', 'search-btn'].forEach(id => { const n = document.getElementById(id); if(n) n.style.display = 'none'; });
  const ua = document.getElementById('user-area');
  if(ua) ua.innerHTML = `<button class="btn-sign" onclick="signIn()" data-i18n="header.signIn">${t('header.signIn')}</button>`;
  if(window.PM) PM.syncHeader(false);
}

/* Signed out and this load came with a guest link (or a malformed one)? The boot then does not show the sign-in screen. */
function guestWanted(){
  return !(typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE) && (guestBadLink || !!guestCodeThisLoad);
}

/* A real network failure: the device says it is offline, or the SDK says it could not reach the server (Firestore
   'unavailable', or the pass write that never answered; Auth 'network-request-failed'). Any other failure (the day's
   quota used up, a refused read, an internal error) is NOT "no internet": it reads as "link not open". */
const GUEST_NET_CODES = ['unavailable', 'deadline-exceeded', 'auth/network-request-failed'];
function guestIsNetworkFailure(e){
  return (typeof navigator !== 'undefined' && navigator.onLine === false) || !!(e && GUEST_NET_CODES.indexOf(e.code) !== -1);
}

/* ── Signing in as a guest ── */
async function guestBegin(){
  if(guestBeginning) return;
  guestBeginning = true;
  window.__authBootPending = true;   // the update reload waits: the code would survive it, but the sign-in would start over
  setAuthWallChecking('guest.opening');
  startAuthStallTimer();
  if(guestBadLink){ guestBeginning = false; window.__authBootPending = false; guestClosedShow('closed'); return; }
  try { localStorage.setItem(GUEST_DAY_KEY, 'starting|' + Date.now()); } catch(e){ /* storage blocked: other tabs may end this guest */ }
  try {
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    await auth.signInAnonymously();    // onAuthStateChanged fires again with the guest: app/start.js → guestBoot()
  } catch(e){
    console.warn('[guitar-class] guest sign-in did not work', e);
    const offline = guestIsNetworkFailure(e);
    guestStartingClear();
    if(!offline) guestPendingClear();   // offline keeps the code (sessionStorage): a reload when the Wi-Fi is back works
    window.__authBootPending = false;
    guestClosedShow(offline ? 'offline' : 'closed');
  }
  guestBeginning = false;
  /* On success __authBootPending stays set: the handler that now runs with the guest sets it again and clears it after
     the whole boot (the pass, the class settings, showApp), so the update reload waits for all of it. */
}

/* ── The pass ── 'ok' | 'closed' (the rules refuse: the code is old or wrong, or the link is off) | 'offline' | 'slow' (no answer in 10 s while online) */
async function guestWritePass(user, code){
  try {
    try { await ensureDb(); } catch(e){ return 'offline'; }   // the Firestore script itself did not load: nothing reached the server
    if(!db) return 'offline';
    const sent = db.collection('guestPasses').doc(user.uid).set({ code, at: firebase.firestore.FieldValue.serverTimestamp() });
    await Promise.race([sent, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'deadline-exceeded' })), GUEST_PASS_WAIT_MS))]);
    guestDayStamp(user);   // a pass written is the start of this guest's day
    return 'ok';
  } catch(e){
    /* The 10 s wait ran out on a device that says it is online: the site did not answer (its own title); the same card
       and Try again as offline. */
    if(e && e.code === 'deadline-exceeded' && navigator.onLine !== false) return 'slow';
    return guestIsNetworkFailure(e) ? 'offline' : 'closed';
  }
}
/* Called by the boot with the anonymous user, before showApp. True: show the app (the bar is up). False: a screen is
   up already (link not open). Order: the pass first (when a code came with this load), then the class settings, so no
   read goes out before the rules can know the guest. Never throws. */
async function guestBoot(user){
  try {
    if(guestCodeThisLoad){
      const r = await guestWritePass(user, guestCodeThisLoad);
      if(r !== 'ok'){ if(r === 'closed') guestPendingClear(); guestStartingClear(); guestClosedShow(r); return false; }
      guestPendingClear();
    }
    if(typeof builtSongsSync === 'function') builtSongsSync();   // the list read, now that the pass is in (the rules allow it to a guest)
    restoreLocalPlace();
    await loadClassConfig();
    if(classConfigLoadDenied === true){ guestClosedShow('closed'); return false; }   // (signs this guest out behind the card)
    guestBarShow();
    return true;
  } catch(e){
    console.warn('[guitar-class] guest view could not open', e);
    guestClosedShow('closed');
    return false;
  }
}

/* ── The bar: the second thing under the header on every page ── */
function guestBarShow(){
  let bar = document.getElementById('guest-bar');
  if(!bar){
    bar = document.createElement('div');
    bar.id = 'guest-bar';
    bar.className = 'guest-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('data-i18n-attr', 'aria-label:guest.name');
    bar.setAttribute('aria-label', t('guest.name'));
    bar.innerHTML =
      `<span class="guest-bar-txt" data-i18n="guest.bar">${escHtml(t('guest.bar'))}</span>`+
      `<button type="button" class="guest-bar-btn" onclick="guestLeave()" data-i18n="guest.leave">${escHtml(t('guest.leave'))}</button>`;
    const hdr = document.querySelector('.header');
    if(hdr && hdr.parentNode) hdr.parentNode.insertBefore(bar, hdr.nextSibling); else document.body.insertBefore(bar, document.body.firstChild);
    /* --hdr (the header's height, which #app's height and the drawer are worked out from) takes the bar in
       (syncHeaderHeight, app/audio-ui.js); the bar changes height with the language and the window width. */
    if(typeof ResizeObserver !== 'undefined' && typeof syncHeaderHeightNextFrame === 'function') new ResizeObserver(syncHeaderHeightNextFrame).observe(bar);
  }
  bar.hidden = false;
  document.body.classList.add('guest-on');
  if(typeof syncHeaderHeight === 'function') syncHeaderHeight();
}
function guestBarHide(){
  const bar = document.getElementById('guest-bar');
  if(bar) bar.hidden = true;
  document.body.classList.remove('guest-on');
  if(typeof syncHeaderHeight === 'function') syncHeaderHeight();
}

/* ── The "link not open" screen: why = 'closed' | 'offline' | 'slow'. Same card as the paused and access screens. 'closed' also
   signs the anonymous user out behind it (guestSignOutBehind); 'offline' and 'slow' (no answer in 10 s, device online) keep it,
   with the code, for a reload. ── */
/* A card is on screen (either kind): a real sign-in reaching this tab replaces it by a reload, and a signed-out answer
   (another tab ended its anonymous user) leaves it alone, so it never restarts a guest sign-in by itself (app/start.js). */
let guestCardUp = false;
function guestClosedShow(why){
  clearAuthStallTimer();
  guestCardUp = true;
  if(why === 'closed') guestSignOutBehind();
  guestBarHide();
  ['auth-wall', 'app', 'teacher-app', 'teacher-denied', 'fab-group', 'search-btn'].forEach(id => { const n = document.getElementById(id); if(n) n.style.display = 'none'; });
  let el = document.getElementById('guest-screen');
  if(!el){
    el = document.createElement('div');
    el.id = 'guest-screen';
    el.className = 'paused-screen';
    document.querySelector('.wrap, main, body').appendChild(el);
  }
  const body = why === 'closed' ? 'guest.closedBody' : (why === 'slow' ? 'guest.slowBody' : 'guest.offline');
  const title = why === 'closed' ? 'guest.closedTitle' : (why === 'slow' ? 'guest.slowTitle' : 'guest.offlineTitle');
  el.innerHTML =
    `<div class="paused-card" role="region" aria-labelledby="guest-title">`+
      `<h2 id="guest-title" data-i18n="${title}">${escHtml(t(title))}</h2>`+
      `<p data-i18n="${body}">${escHtml(t(body))}</p>`+
      /* Offline or slow: "Try again" first, a reload that keeps the code (sessionStorage); "not open" has nothing to try again. */
      (why !== 'closed' ? `<button type="button" class="btn-sign" onclick="guestRetry()" data-i18n="guest.retry">${escHtml(t('guest.retry'))}</button>` : '')+
      `<button type="button" class="btn-sign" onclick="guestLeave()" data-i18n="guest.leave">${escHtml(t('guest.leave'))}</button>`+
    `</div>`;
  el.style.display = 'block';
  const ua = document.getElementById('user-area');
  if(ua) ua.innerHTML = '';
  if(window.PM) PM.syncHeader(false);
}

/* ── Try again (the offline card): load the page again; the code and the guest user are kept ── */
function guestRetry(){ location.reload(); }

/* ── Leaving: sign out, then the site address with no ?guest (the sign-in screen) ── */
async function guestLeave(){
  guestPendingClear();
  guestDayClear();
  /* A real (Google) student who signed in elsewhere while this card was up is never signed out from here. */
  let real = false;
  try { real = !!(auth && auth.currentUser && auth.currentUser.isAnonymous !== true); } catch(e){ real = false; }
  if(real){ location.replace(location.pathname + location.search); return; }
  _signOutReloading = true;   // the signed-out branch of the boot stands aside: this reloads itself
  try { sessionStorage.clear(); } catch(e){ /* nothing to clear */ }
  try { if(auth) await auth.signOut(); } catch(e){ /* the reload below is the way out either way */ }
  try { sessionStorage.clear(); } catch(e){ /* see above */ }
  location.replace(location.pathname + location.search);
}
