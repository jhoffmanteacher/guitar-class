/* ══════════════════════════════════════════════════════════════════════
   APP CHECK — Firebase App Check tokens for the site's Firestore requests.
   BUILT, SWITCHED OFF: a project with no key below gets no extra script, no
   request and no extra wait. Proof: tools/app-check-sim.mjs (checks.mjs 1gr).

   The SDK's own ReCaptchaEnterpriseProvider is NOT used: in 10.12.2 it adds
   its script with no onerror, so a school filter that blocks reCAPTCHA leaves
   getToken() pending for ever, and Firestore waits on it for every request,
   even with enforcement off. Ours is a CustomProvider where every wait ends.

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

  var started = null, sdkFailedAt = -Infinity, latest = '';
  var recaptcha = null;       // the reCAPTCHA script: { el, promise, loaded }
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
    return { el: el, promise: promise, loaded: false };
  }

  function activate(){
    try {
      var ac = firebase.appCheck();
      ac.activate(new firebase.appCheck.CustomProvider({ getToken: getToken }), true);
      ac.onTokenChanged(function(r){ if(r && r.token) latest = r.token; }, function(){});
    } catch(e){ warn('activate'); }
  }
  /* Always resolves, within SCRIPT_MS. An SDK that lands later is still activated. */
  function start(){
    if(started) return started;
    if(!on() || Date.now() - sdkFailedAt < RETRY_MS) return Promise.resolve();
    started = new Promise(function(resolve){
      var timer = setTimeout(resolve, SCRIPT_MS);
      function done(){ clearTimeout(timer); resolve(); }
      function ready(){ activate(); done(); }
      function failed(){ started = null; sdkFailedAt = Date.now(); warn('sdk-script'); done(); }
      try {
        if(firebase.appCheck) ready();
        else addScript(SDK_URL, 'sdk-script').promise.then(ready, failed);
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
    s.promise.then(function(){ s.loaded = true; }, function(){ if(recaptcha === s) recaptcha = null; });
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
      .then(function(){ return step('recaptcha-ready', function(yes){ window.grecaptcha.enterprise.ready(function(){ yes(); }); }); })
      .then(function(){ return step('recaptcha-execute', function(yes, no){ window.grecaptcha.enterprise.execute(key, { action: 'fire_app_check' }).then(yes, no); }); })
      .then(exchange);
  }
  function newAttempt(){
    /* A script that neither loaded nor failed would hang every later attempt too. */
    if(recaptcha && !recaptcha.loaded){ recaptcha.el.remove(); recaptcha = null; }
    var a = attempt = { at: Date.now(), timedOut: false, promise: run() };
    a.promise.then(function(r){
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
    return new Promise(function(resolve, reject){
      var timer = setTimeout(function(){
        a.timedOut = true;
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

  window.APP_CHECK = { on: on, start: start, token: token };
})();
