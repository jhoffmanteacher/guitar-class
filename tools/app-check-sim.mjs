#!/usr/bin/env node
/* app-check-sim.mjs — RUNS appcheck.js in a vm with a fake document, firebase, grecaptcha, fetch and a FAKE clock (no
   network, no browser): every wait ends, a blocked or hanging reCAPTCHA never holds a request, nothing rejects
   unhandled. The repo ships with no key, so the cases that need App Check on put a made-up one into the source text.
     node tools/app-check-sim.mjs            the cases (checks.mjs 1gr runs this and pins their count)
     node tools/app-check-sim.mjs --breaks   also: the source broken on purpose, each break caught by a case */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = readFileSync(join(ROOT, 'appcheck.js'), 'utf8').replace(/\r\n/g, '\n');
const KEY = 'MADE-UP-SITE-KEY', MIN = 60000;
const CFG = { projectId: 'guitar-class-2fd21', appId: '1:2:web:3', apiKey: 'made-up-api-key' };
const EXCHANGE = 'https://content-firebaseappcheck.googleapis.com/v1/projects/guitar-class-2fd21/apps/1:2:web:3:exchangeRecaptchaEnterpriseToken?key=made-up-api-key';

let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });
const drain = () => new Promise(r => setImmediate(r));

/* One page. `net` says how each outside thing behaves; a case may change it as it goes. */
function page(src, { key = true, host = 'jhoffmanteacher.github.io', protocol = 'https:', project = CFG.projectId, ...net } = {}) {
  const P = { net: { sdk: 'ok', rc: 'ok', ready: 'ok', execute: 'ok', exchange: 'ok', delay: 10, ttl: '604800s', ...net },
    now: 1000000, timers: [], seq: 0, tags: [], fetches: [], executes: [], warns: [], provider: null, auto: null, listener: null, activations: 0 };
  const setT = (fn, ms) => { P.timers.push({ id: ++P.seq, at: P.now + (ms || 0), fn }); return P.seq; };
  const clearT = id => { P.timers = P.timers.filter(t => t.id !== id); };
  P.tick = async ms => {
    const end = P.now + ms;
    for (;;) {
      await drain();
      const due = P.timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!due) break;
      clearT(due.id); P.now = due.at; due.fn();
    }
    P.now = end; await drain();
  };
  const firebase = {};
  const addAppCheck = () => {
    firebase.appCheck = () => ({ activate: (p, auto) => { P.activations++; P.provider = p; P.auto = auto; }, onTokenChanged: (fn, err) => { P.listener = fn; P.listenerError = err; } });
    firebase.appCheck.CustomProvider = function (o) { this.getToken = o.getToken; };
  };
  const addGrecaptcha = () => {
    ctx.grecaptcha = { enterprise: {
      ready: cb => { if (P.net.ready === 'ok') setT(cb, 1); else if (P.net.ready === 'throw') throw new Error('x'); },
      execute: (k, o) => { P.executes.push([k, o && o.action]);
        if (P.net.execute === 'throw') throw new Error('x');
        return new Promise((res, rej) => { if (P.net.execute === 'ok') setT(() => res('proof-' + P.executes.length), 1); else if (P.net.execute === 'reject') setT(() => rej(new Error('x')), 1); }); },
    } };
  };
  const document = {
    createElement: tag => ({ tag, removed: false, remove() { this.removed = true; } }),
    head: { appendChild: el => { P.tags.push(el); if (el.tag !== 'script') return;
      const isSdk = el.src.includes('app-check-compat'), how = isSdk ? P.net.sdk : P.net.rc;
      if (how === 'hang') return;
      setT(() => { if (el.removed) return; if (how === 'error') return el.onerror(); (isSdk ? addAppCheck : addGrecaptcha)(); el.onload(); }, typeof how === 'number' ? how : 10); } },
  };
  const fetch = (url, opts) => {
    P.fetches.push({ url, opts });
    const n = P.fetches.length, how = P.net.exchange;
    return new Promise((res, rej) => {
      if (how === 'hang') return;
      setT(() => {
        if (how === 'network') return rej(new TypeError('failed to fetch'));
        if (typeof how === 'number') return res({ ok: false, status: how, json: async () => ({}) });
        const body = how === 'notoken' ? { ttl: P.net.ttl } : { token: 'tok-' + n, ttl: P.net.ttl };
        res({ ok: true, status: 200, json: how === 'badjson' ? async () => { throw new SyntaxError('x'); } : async () => body });
      }, P.net.delay);
    });
  };
  const ctx = { document, firebase, fetch, firebaseConfig: { ...CFG, projectId: project }, location: { hostname: host, protocol },
    setTimeout: setT, clearTimeout: clearT, atob, Date: { now: () => P.now }, console: { warn: m => P.warns.push(String(m)) } };
  ctx.window = ctx;
  vm.createContext(ctx);
  const set = /('guitar-class-2fd21': )'[^']*'(, 'guitar-class-practice': )'[^']*'/;
  if (!set.test(src)) throw new Error('APP_CHECK_KEYS is not in the shape the sim rewrites');
  vm.runInContext(src.replace(set, (m, a, b) => `${a}'${key ? KEY : ''}'${b}''`), ctx, { filename: 'appcheck.js' });
  P.AC = ctx.APP_CHECK;
  P.addAppCheck = addAppCheck;
  P.scripts = part => P.tags.filter(t => t.tag === 'script' && t.src.includes(part));
  /* A promise's fate, readable after the clock has moved. */
  P.watch = p => { const w = { state: 'pending' }; p.then(v => { w.state = 'ok'; w.value = v; }, e => { w.state = 'no'; w.why = e && e.message; }); return w; };
  P.get = () => P.watch(P.provider.getToken());
  P.boot = async () => { P.AC.start(); await P.tick(20); };
  return P;
}

const jwt = exp => 'h.' + Buffer.from(JSON.stringify({ exp })).toString('base64url') + '.s';

/* Every case: [name, async (src, ok)] — ok(condition, what) fails the case. */
const CASES = [];
const test = (name, fn) => CASES.push([name, fn]);

async function offCase(src, ok, opts, what) {
  const p = page(src, opts);
  ok(p.AC.on() === false, `${what}: on() is false`);
  const w = p.watch(p.AC.start()); await p.tick(1);
  ok(w.state === 'ok', `${what}: start() resolves at once`);
  ok(p.tags.length === 0 && p.fetches.length === 0 && p.timers.length === 0 && p.activations === 0, `${what}: no tag, fetch, timer or activate`);
  ok(p.AC.token() === '', `${what}: token() is ''`);
}
test('off with no key', (s, ok) => offCase(s, ok, { key: false }, 'no key'));
test('off for a project with no key', async (s, ok) => { await offCase(s, ok, { project: 'guitar-class-practice' }, 'practice'); await offCase(s, ok, { project: 'constructor' }, 'inherited name'); });
test('off on localhost and files', async (s, ok) => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) await offCase(s, ok, { host, protocol: 'http:' }, host);
  await offCase(s, ok, { host: '', protocol: 'file:' }, 'file');
});
test('happy path', async (s, ok) => {
  const p = page(s);
  ok(p.AC.on() === true, 'on() is true');
  const a = p.AC.start(), b = p.AC.start();
  ok(a === b, 'start() is one shared promise');
  const w = p.watch(a); await p.tick(20);
  ok(w.state === 'ok' && p.scripts('app-check-compat').length === 1 && p.activations === 1 && p.auto === true, 'one SDK tag, activated once, auto refresh on');
  ok(p.scripts('app-check-compat')[0].src === 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check-compat.js', 'the SDK address');
  ok(p.scripts('recaptcha').length === 0, 'reCAPTCHA is not loaded before a token is asked for');
  const g = p.get(); await p.tick(100);
  ok(g.state === 'ok' && g.value.token === 'tok-1' && g.value.expireTimeMillis <= p.now + 604800000 && g.value.expireTimeMillis > p.now + 604800000 - 200, 'the token and its expiry');
  ok(p.scripts('recaptcha')[0].src === 'https://www.google.com/recaptcha/enterprise.js?render=' + KEY, 'the reCAPTCHA address');
  ok(p.tags[1].tag === 'style' && p.tags[1].textContent === '.grecaptcha-badge{visibility:hidden!important}' && p.tags[2].src.includes('recaptcha'), 'the badge is hidden just before the script');
  ok(p.executes.length === 1 && p.executes[0][0] === KEY && p.executes[0][1] === 'fire_app_check', 'execute(key, fire_app_check)');
  const f = p.fetches[0];
  ok(p.fetches.length === 1 && f.url === EXCHANGE, 'the exchange address: ' + (f && f.url));
  ok(f.opts.method === 'POST' && f.opts.headers['Content-Type'] === 'application/json' && f.opts.body === '{"recaptcha_enterprise_token":"proof-1"}', 'the exchange body');
  const g2 = p.get(); await p.tick(100);
  ok(g2.state === 'ok' && p.fetches.length === 2 && p.scripts('recaptcha').length === 1 && p.tags.filter(t => t.tag === 'style').length === 1, 'a later token: new exchange, same script and style');
  ok(p.warns.length === 0, 'no warning');
});
test('SDK already there', async (s, ok) => {
  const p = page(s); p.addAppCheck(); await p.boot();
  ok(p.activations === 1 && p.tags.length === 0, 'activated, no tag');
});
test('SDK script blocked, retried later', async (s, ok) => {
  const p = page(s, { sdk: 'error' });
  const w = p.watch(p.AC.start()); await p.tick(20);
  ok(w.state === 'ok' && p.scripts('app-check-compat')[0].removed && p.activations === 0, 'resolves, tag removed');
  p.net.sdk = 'ok';
  await p.tick(9 * MIN); p.AC.start(); await p.tick(20);
  ok(p.scripts('app-check-compat').length === 1, 'not retried before 10 minutes');
  await p.tick(2 * MIN); p.AC.start(); await p.tick(20);
  ok(p.scripts('app-check-compat').length === 2 && p.activations === 1, 'retried after 10 minutes');
  ok(p.warns.length === 1, 'one warning');
});
test('SDK script hangs or lands late', async (s, ok) => {
  const p = page(s, { sdk: 'hang' });
  const w = p.watch(p.AC.start()); await p.tick(3999);
  ok(w.state === 'pending', 'still waiting at 3999 ms');
  await p.tick(1);
  ok(w.state === 'ok', 'gives up at 4000 ms');
  const q = page(s, { sdk: 9000 });
  const x = q.watch(q.AC.start()); await q.tick(4000);
  ok(x.state === 'ok' && q.activations === 0, 'resolved before the script landed');
  await q.tick(6000);
  ok(q.activations === 1, 'activated when it lands');
});
/* One failure: the caller is refused with `why`, nothing is tried for 10 minutes, then it works again. */
async function failure(s, ok, net, why, wait = 100) {
  const p = page(s, net); await p.boot();
  const g = p.get(); await p.tick(wait);
  ok(g.state === 'no' && g.why === why, `${why}: got ${g.state} ${g.why}`);
  const tries = p.scripts('recaptcha').length + p.executes.length + p.fetches.length;
  Object.assign(p.net, { rc: 'ok', ready: 'ok', execute: 'ok', exchange: 'ok' });
  await p.tick(9 * MIN);
  const h = p.get(); await p.tick(1);
  ok(h.state === 'no' && h.why === 'waiting' && p.scripts('recaptcha').length + p.executes.length + p.fetches.length === tries, `${why}: nothing tried again before 10 minutes`);
  await p.tick(2 * MIN);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok', `${why}: works after 10 minutes (${i.state} ${i.why})`);
  ok(p.warns.filter(w => w === '[guitar-class] App Check: ' + why).length === 1, `${why}: warned once: ${p.warns.join(' | ')}`);
  return p;
}
test('reCAPTCHA script blocked', async (s, ok) => {
  const p = await failure(s, ok, { rc: 'error' }, 'recaptcha-script');
  ok(p.scripts('recaptcha')[0].removed && p.scripts('recaptcha').length === 2, 'the failed tag is removed and a fresh one added');
});
test('reCAPTCHA script hangs', async (s, ok) => {
  const p = page(s, { rc: 'hang' }); await p.boot();
  const g = p.get(); await p.tick(7999);
  ok(g.state === 'pending', 'still waiting at 7999 ms');
  await p.tick(1);
  ok(g.state === 'no' && g.why === 'timeout', 'timeout at 8000 ms');
  const h = p.get(); await p.tick(1);
  ok(h.why === 'waiting', 'the next caller is refused at once');
  p.net.rc = 'ok'; await p.tick(11 * MIN);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok' && p.scripts('recaptcha')[0].removed && p.scripts('recaptcha').length === 2, 'the hung tag is dropped and a fresh attempt works');
});
test('ready never fires', (s, ok) => failure(s, ok, { ready: 'never' }, 'timeout', 8000));
test('ready throws', (s, ok) => failure(s, ok, { ready: 'throw' }, 'recaptcha-ready'));
test('execute rejects', (s, ok) => failure(s, ok, { execute: 'reject' }, 'recaptcha-execute'));
test('execute throws', (s, ok) => failure(s, ok, { execute: 'throw' }, 'recaptcha-execute'));
test('execute hangs', (s, ok) => failure(s, ok, { execute: 'hang' }, 'timeout', 8000));
test('exchange 403', (s, ok) => failure(s, ok, { exchange: 403 }, 'exchange-403'));
test('exchange 500', (s, ok) => failure(s, ok, { exchange: 500 }, 'exchange-500'));
test('exchange network', (s, ok) => failure(s, ok, { exchange: 'network' }, 'exchange-network'));
test('exchange not JSON', (s, ok) => failure(s, ok, { exchange: 'badjson' }, 'exchange-shape'));
test('exchange without a token', (s, ok) => failure(s, ok, { exchange: 'notoken' }, 'exchange-shape'));
test('exchange with a bad ttl', async (s, ok) => {
  for (const ttl of ['0s', 'soon', '', '-5s']) {
    const p = page(s, { ttl }); await p.boot();
    const g = p.get(); await p.tick(100);
    ok(g.why === 'exchange-shape', `ttl "${ttl}" is refused`);
  }
});
test('a late token is used', async (s, ok) => {
  const p = page(s, { delay: 20000 }); await p.boot();
  const g = p.get(); await p.tick(8100);
  ok(g.why === 'timeout', 'the caller gave up');
  const h = p.get(); await p.tick(1);
  ok(h.why === 'waiting', 'refused while it is under way');
  await p.tick(15000);
  const i = p.get(); await p.tick(1);
  ok(i.state === 'ok' && i.value.token === 'tok-1' && p.fetches.length === 1, `the late token at once (${i.state} ${i.why})`);
  const j = p.get(); await p.tick(30000);
  ok(p.fetches.length === 2 && j.why === 'timeout', 'used once; the next call tries again with no 10-minute wait');
});
test('an attempt over 60 s is abandoned', async (s, ok) => {
  const p = page(s, { delay: 70000 }); await p.boot();
  const g = p.get(); await p.tick(71000);
  ok(g.why === 'timeout', 'the caller gave up');
  const h = p.get(); await p.tick(1);
  ok(h.why === 'waiting', 'its token is not kept');
  p.net.delay = 10; await p.tick(10 * MIN);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok' && i.value.token === 'tok-2', 'a fresh attempt');
  const q = page(s, { exchange: 'hang' }); await q.boot();
  q.get(); await q.tick(11 * MIN);
  q.net.exchange = 'ok';
  const k = q.get(); await q.tick(100);
  ok(k.state === 'ok' && q.fetches.length === 2, 'a hung exchange does not block later attempts');
});
test('one attempt for concurrent callers', async (s, ok) => {
  const p = page(s, { delay: 5000 }); await p.boot();
  const a = p.get(); await p.tick(2000);
  const b = p.get(); await p.tick(4000);
  ok(a.state === 'ok' && b.state === 'ok' && a.value.token === b.value.token && p.fetches.length === 1 && p.executes.length === 1 && p.scripts('recaptcha').length === 1, 'one script, one execute, one exchange');
});
test('token()', async (s, ok) => {
  const p = page(s); await p.boot();
  ok(p.AC.token() === '', 'nothing yet');
  const t = jwt(p.now / 1000 + 100);
  p.listener({ token: t });
  ok(p.AC.token() === t, 'the remembered token');
  await p.tick(101000);
  ok(p.AC.token() === '', 'not after its exp');
  for (const bad of ['garbage', 'a.b.c', jwt(undefined)]) { p.listener({ token: bad }); ok(p.AC.token() === '', `never throws, '' for ${bad.slice(0, 12)}`); }
  p.listener(null); p.listenerError(new Error('x'));
  ok(p.AC.token() === '', 'an empty result and an error do nothing');
});

async function runAll(src) {
  let passed = 0; const fails = [];
  for (const [name, fn] of CASES) {
    const bad = [], before = unhandled;
    try { await fn(src, (c, what) => { if (!c) bad.push(what); }); }
    catch (e) { bad.push('threw: ' + e.message); }
    await drain(); await drain();
    if (unhandled > before) bad.push('an unhandled rejection');
    if (bad.length) fails.push(`${name}: ${bad[0]}`); else passed++;
  }
  return { passed, fails };
}

const BREAKS = [
  ['on for localhost', `&& !/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)`, ''],
  ['on with no key', `return !!siteKey() && typeof`, `return typeof`],
  ['start() waits for the script for ever', `var timer = setTimeout(resolve, SCRIPT_MS);`, `var timer = 0;`],
  ['a failed SDK tag stays', `el.onerror = function(){ el.remove(); `, `el.onerror = function(){ `],
  ['no time limit for a caller', `}, TOKEN_MS);`, `}, 1e12);`],
  ['no wait after a failure', `if(now < retryAt) return refuse('waiting');`, ``],
  ['a late token is thrown away', `if(a.timedOut) late = r;`, ``],
  ['an old attempt is never abandoned', `if(!attempt || now - attempt.at >= ATTEMPT_MS) newAttempt();`, `if(!attempt) newAttempt();`],
  ['a hung script is kept', `if(recaptcha && !recaptcha.loaded){`, `if(false){`],
  ['each caller starts its own attempt', `if(!attempt || now - attempt.at >= ATTEMPT_MS) newAttempt();`, `newAttempt();`],
  ['an expired token is sent', `.exp * 1000 > Date.now() ? latest : ''`, `.exp ? latest : ''`],
  ['a refused exchange is accepted', `if(!res.ok) throw new Error('exchange-' + res.status);`, ``],
  ['a failed attempt is unhandled', `}, function(e){\n      if(attempt !== a) return;`, `});\n    (function(e){\n      if(attempt !== a) return;`],
  ['the badge shows', `document.head.appendChild(s);\n    badgeHidden = true;`, `badgeHidden = true;`],
];

const { passed, fails } = await runAll(SOURCE);
for (const f of fails) console.log('✗ ' + f);
console.log(`app-check-sim: ${passed} passed, ${fails.length} failed`);
let missed = 0;
if (process.argv.includes('--breaks')) {
  for (const [name, find, to] of BREAKS) {
    if (SOURCE.split(find).length !== 2) { missed++; console.log(`✗ break "${name}": its text is not in appcheck.js exactly once`); continue; }
    const r = await runAll(SOURCE.replace(find, () => to));
    if (!r.fails.length) { missed++; console.log(`✗ break "${name}": NOT caught`); }
    else console.log(`  caught "${name}" (${r.fails.length} case(s): ${r.fails[0]})`);
  }
  console.log(`app-check-sim: ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
}
process.exit(fails.length || missed ? 1 : 0);
