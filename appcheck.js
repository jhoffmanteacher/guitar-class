/* ══════════════════════════════════════════════════════════════════════
   APP CHECK — Firebase App Check tokens for the site's Firestore requests.
   BUILT, SWITCHED OFF: a project with no key below gets no extra script, no
   request and no extra wait. Proof: tools/app-check-sim.mjs (checks.mjs 1gr).

   The SDK's own ReCaptchaEnterpriseProvider is NOT used: in 10.12.2 it adds
   its script with no onerror, so a school filter that blocks reCAPTCHA leaves
   getToken() pending for ever, and Firestore waits on it for every request,
   even with enforcement off. Ours is a CustomProvider where every wait ends.
   Only ONE wait is ever paid: after a token request times out (a silently
   dropped reCAPTCHA), later ones on that page, and for 24 hours on later page
   loads ('gcAppCheckSlow' = the time of it, no student data), are refused at
   once while the attempt runs behind them.

   The reCAPTCHA badge is hidden. Google allows that only if the site says it
   uses reCAPTCHA: privacy.html must say so before a key is filled in (the
   wording is Jonathan's; 1gr fails a key without it).

   Hooks: ensureDb() (app/boot.js) and tabs/journey.js wait for start() before
   their first firebase.firestore(); practice-minutes.js's keepalive sends
   token(). NEVER start at page load or in signIn(): App Check active before
   the Google popup makes Auth wait for a token and the popup gets blocked.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  /* projectId -> reCAPTCHA Enterprise site key (public by design). '' = off. */
  var APP_CHECK_KEYS = { 'guitar-class-2fd21': '', 'guitar-class-practice': '' };
  var SDK_URL = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check-compat.js';
  var RECAPTCHA_URL = 'https://www.google.com/recaptcha/enterprise.js?render=';
  var SCRIPT_MS = 4000;       // start() never holds Firestore longer than this
  var TOKEN_MS = 8000;        // one caller's wait for a token
  var ATTEMPT_MS = 60000;     // an attempt older than this is abandoned
  var RETRY_MS = 600000;      // after a failure, nothing is tried again for this long
  var PROBE_MS = 1500;        // the wait for IndexedDB to answer
  /* Set true in the push just BEFORE enforcement is turned on in Firebase. While it is false (watch-only) a browser
     that timed out once sends its next requests with no token rather than wait; enforced, those would be refused, so
     every caller waits its TOKEN_MS again. */
  var ENFORCED = false;
  var SLOW_KEY = 'gcAppCheckSlow', SLOW_MS = 86400000;   // how long a timeout is remembered

  var started = null, sdkFailedAt = -Infinity, sdkRetry = 0, latest = '';
  var recaptcha = null;       // the reCAPTCHA script: { el, promise, ready }
  var gaveUp = null;          // true: nobody waits for a token any more; null: localStorage not read yet
  var attempt = null;         // the one token attempt under way: { at, timedOut, promise }
  var late = null;            // a token that arrived after its callers gave up
  var retryAt = 0, warned = {}, badgeHidden = false;

  function siteKey(){
    if(typeof firebaseConfig === 'undefined' || !firebaseConfig) return '';
    var p = firebaseConfig.projectId;
    return Object.prototype.hasOwnProperty.call(APP_CHECK_KEYS, p) ? APP_CHECK_KEYS[p] : '';
  }
  function on(){
    try {
      return !!siteKey() && typeof firebase !== 'undefined' && /^https?:$/.test(location.protocol)
        && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    } catch(e){ return false; }
  }
  function warn(reason){
    if(warned[reason]) return;
    warned[reason] = true;
    console.warn('[guitar-class] App Check: ' + reason);
  }
  /* A script tag whose failure removes it, so a retry can add a fresh one. */
  function addScript(src, reason){
    var el = document.createElement('script');
    var promise = new Promise(function(resolve, reject){
      el.onload = function(){ resolve(); };
      el.onerror = function(){ el.remove(); reject(new Error(reason)); };
    });
    el.src = src;
    document.head.appendChild(el);
    return { el: el, promise: promise, ready: false };
  }

  function activate(){
    try {
      var ac = firebase.appCheck();
      ac.activate(new firebase.appCheck.CustomProvider({ getToken: getToken }), true);
      ac.onTokenChanged(function(r){ if(r && r.token) latest = r.token; }, function(){});
    } catch(e){ warn('activate'); }
  }
  /* The SDK waits on IndexedDB before it ever calls our provider, so an IndexedDB that never answers would hang every
     Firestore request: asked first, with our own empty database (nothing is deleted). */
  function probeDb(){
    return new Promise(function(resolve, reject){
      if(typeof indexedDB === 'undefined') return resolve();   // then the SDK does not wait for it either
      var timer = setTimeout(no, PROBE_MS);
      function no(){ clearTimeout(timer); reject(new Error('indexeddb')); }
      try {
        var req = indexedDB.open('gc-appcheck-probe');
        req.onsuccess = function(){ clearTimeout(timer); try { req.result.close(); } catch(e){} resolve(); };
        req.onerror = function(e){ if(e && e.preventDefault) e.preventDefault(); no(); };
      } catch(e){ no(); }
    });
  }
  /* Always resolves, within SCRIPT_MS. An SDK that lands later is still activated, and one that failed is asked for
     again after RETRY_MS by a timer: ensureDb() does not call this again once `db` is set. */
  function start(){
    if(started) return started;
    if(!on() || Date.now() - sdkFailedAt < RETRY_MS) return Promise.resolve();
    clearTimeout(sdkRetry);
    started = new Promise(function(resolve){
      var timer = setTimeout(resolve, SCRIPT_MS);
      function done(){ clearTimeout(timer); resolve(); }
      function failed(){
        started = null; sdkFailedAt = Date.now(); warn('sdk-script');
        sdkRetry = setTimeout(function(){ sdkFailedAt = -Infinity; start(); }, RETRY_MS);
        done();
      }
      try {
        var usable = probeDb().then(function(){ return true; }, function(){ return false; });
        var sdk = firebase.appCheck ? Promise.resolve() : addScript(SDK_URL, 'sdk-script').promise;
        sdk.then(function(){
          return usable.then(function(ok){ if(ok) activate(); else warn('indexeddb'); done(); });
        }, failed);
      } catch(e){ failed(); }
    });
    return started;
  }

  function hideBadge(){
    if(badgeHidden) return;
    var s = document.createElement('style');
    s.textContent = '.grecaptcha-badge{visibility:hidden!important}';
    document.head.appendChild(s);
    badgeHidden = true;
  }
  function loadRecaptcha(key){
    if(recaptcha) return recaptcha.promise;
    hideBadge();
    var s = recaptcha = addScript(RECAPTCHA_URL + encodeURIComponent(key), 'recaptcha-script');
    s.promise.then(null, function(){ if(recaptcha === s) recaptcha = null; });
    return s.promise;
  }
  /* A promise around one reCAPTCHA call; a throw or a refusal rejects with `reason`. */
  function step(reason, run){
    return new Promise(function(resolve, reject){
      var no = function(){ reject(new Error(reason)); };
      try { run(resolve, no); } catch(e){ no(); }
    });
  }
  function exchange(proof){
    var c = firebaseConfig;
    var url = 'https://content-firebaseappcheck.googleapis.com/v1/projects/' + c.projectId + '/apps/' + c.appId
      + ':exchangeRecaptchaEnterpriseToken?key=' + c.apiKey;
    function shape(){ throw new Error('exchange-shape'); }
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recaptcha_enterprise_token: proof }) })
      .then(function(res){
        if(!res.ok) throw new Error('exchange-' + res.status);
        return res.json().then(null, shape);
      }, function(){ throw new Error('exchange-network'); })
      .then(function(d){
        var ttl = d && /^(\d+(?:\.\d+)?)s$/.exec(d.ttl);
        if(!d || typeof d.token !== 'string' || !d.token || !ttl || !(+ttl[1] > 0)) shape();
        return { token: d.token, expireTimeMillis: Date.now() + (+ttl[1]) * 1000 };
      });
  }
  function run(){
    var key = siteKey();
    return Promise.resolve()
      .then(function(){ return loadRecaptcha(key); })
      .then(function(){ return step('recaptcha-ready', function(yes){ var tag = recaptcha; window.grecaptcha.enterprise.ready(function(){ if(tag) tag.ready = true; yes(); }); }); })
      .then(function(){ return step('recaptcha-execute', function(yes, no){ window.grecaptcha.enterprise.execute(key, { action: 'fire_app_check' }).then(yes, no); }); })
      .then(exchange);
  }
  function newAttempt(){
    /* A script that never got as far as `ready` (not loaded, or its second script dropped) would hang every later
       attempt too: a fresh tag. Once `ready` has fired, the tag stays. */
    if(recaptcha && !recaptcha.ready){ recaptcha.el.remove(); recaptcha = null; }
    var a = attempt = { at: Date.now(), timedOut: false, promise: run() };
    a.promise.then(function(r){
      forgetSlow();
      if(attempt !== a) return;
      attempt = null;
      if(Date.now() - a.at >= ATTEMPT_MS) return;
      retryAt = 0;
      if(a.timedOut) late = r;
    }, function(e){
      if(attempt !== a) return;
      attempt = null;
      if(Date.now() - a.at >= ATTEMPT_MS) return;
      retryAt = Date.now() + RETRY_MS;
      warn(e.message);
    });
  }
  /* The timeout remembered across page loads. Every touch of localStorage may throw. */
  function givenUp(){
    if(ENFORCED) return false;
    if(gaveUp === null){
      gaveUp = false;
      try {
        var at = Number(localStorage.getItem(SLOW_KEY)), age = Date.now() - at;   // no key: at is 0
        gaveUp = at > 0 && age >= 0 && age < SLOW_MS;
      } catch(e){}
    }
    return gaveUp;
  }
  function rememberSlow(){
    gaveUp = true;
    try { localStorage.setItem(SLOW_KEY, String(Date.now())); } catch(e){}
  }
  function forgetSlow(){
    try { localStorage.removeItem(SLOW_KEY); } catch(e){}
  }
  function refuse(reason){
    warn(reason);
    return Promise.reject(new Error(reason));
  }
  /* The provider. The SDK handles each rejection: the request goes out without a token. */
  function getToken(){
    var now = Date.now();
    if(late){
      var kept = late;
      late = null;
      if(kept.expireTimeMillis > now) return Promise.resolve(kept);
    }
    if(now < retryAt) return refuse('waiting');
    if(!attempt || now - attempt.at >= ATTEMPT_MS) newAttempt();
    var a = attempt;
    /* A wait has been paid already: this one is not. The result is taken later, through `late`. */
    if(givenUp()){ a.timedOut = true; retryAt = now + RETRY_MS; return refuse('waiting'); }
    return new Promise(function(resolve, reject){
      var timer = setTimeout(function(){
        a.timedOut = true;
        rememberSlow();
        retryAt = Date.now() + RETRY_MS;
        warn('timeout');
        reject(new Error('timeout'));
      }, TOKEN_MS);
      a.promise.then(function(r){ clearTimeout(timer); resolve(r); }, function(e){ clearTimeout(timer); reject(e); });
    });
  }

  /* The last token the SDK handed out, while its own `exp` is in the future. Synchronous (the pagehide keepalive). */
  function token(){
    try {
      var b = latest.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while(b.length % 4) b += '=';
      return JSON.parse(atob(b)).exp * 1000 > Date.now() ? latest : '';
    } catch(e){ return ''; }
  }

  /* An unhandled rejection out of reCAPTCHA's own script (it rejects with nothing, or 'Timeout'): not the site's fault
     and nothing for a student to read about. With no key, never. */
  function ownNoise(reason){
    try {
      if(!on()) return false;
      if(reason === null || reason === undefined || reason === 'Timeout' || reason.message === 'Timeout') return true;
      return /recaptcha/i.test(String(reason.stack || '') + ' ' + String(reason.message || reason));
    } catch(e){ return false; }
  }

  window.APP_CHECK = { on: on, start: start, token: token, ownNoise: ownNoise };
})();
