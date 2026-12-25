#!/usr/bin/env node
/* app-check-sim.mjs — RUNS appcheck.js in a vm with a fake document, firebase, grecaptcha, fetch and a FAKE clock (no
   network, no browser): every wait ends, a blocked or hanging reCAPTCHA never holds a request, nothing rejects
   unhandled. The repo ships with no key, so the cases that need App Check on put a made-up one into the source text.
     node tools/app-check-sim.mjs            the cases (checks.mjs 1gr runs this and pins their count)
     node tools/app-check-sim.mjs --breaks   also: the source broken on purpose, each break caught by a case
   The shipped ENFORCED value does not matter: enforce() sets it, false for every case but the `enforced:` ones. */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const SOURCE = read('appcheck.js');
/* The real code around appcheck.js, cut as text: a top-level function, or a listener, from its first line to the
   closing brace at the same indent. */
function cut(file, first) {
  const src = read(file), at = src.indexOf(first);
  const indent = src.slice(src.lastIndexOf('\n', at) + 1, at);
  const end = new RegExp('\n' + indent + '\\}\\)?;?\n').exec(src.slice(at));
  if (at < 0 || !end) throw new Error(`"${first}" is not in ${file}`);
  return src.slice(at, at + end.index + end[0].length);
}
const KEY = 'MADE-UP-SITE-KEY', MIN = 60000, START = 1800000000000;   // the fake clock's first moment (ms)
const CFG = { projectId: 'guitar-class-2fd21', appId: '1:2:web:3', apiKey: 'made-up-api-key' };
const EXCHANGE = 'https://content-firebaseappcheck.googleapis.com/v1/projects/guitar-class-2fd21/apps/1:2:web:3:exchangeRecaptchaEnterpriseToken?key=made-up-api-key';

let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });
const drain = () => new Promise(r => setImmediate(r));

/* One page. `net` says how each outside thing behaves; a case may change it as it goes. */
function page(src, { key = true, host = 'jhoffmanteacher.github.io', protocol = 'https:', project = CFG.projectId, store = new Map(), now = START, ...net } = {}) {
  const P = { net: { sdk: 'ok', rc: 'ok', ready: 'ok', execute: 'ok', exchange: 'ok', idb: 'ok', storage: 'ok', delay: 10, ttl: '604800s', ...net },
    now, store, timers: [], seq: 0, tags: [], fetches: [], executes: [], warns: [], order: [], provider: null, auto: null, listener: null, activations: 0,
    idbOpens: [], idbClosed: 0, idbDeleted: 0 };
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
    firebase.appCheck = () => ({ activate: (p, auto) => { P.activations++; P.order.push('activate'); P.provider = p; P.auto = auto; }, onTokenChanged: (fn, err) => { P.listener = fn; P.listenerError = err; } });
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
      if (el.src.includes('firestore-compat')) return void setT(() => { addFirestore(); el.onload(); }, 10);
      const isSdk = el.src.includes('app-check-compat'), how = isSdk ? P.net.sdk : P.net.rc;
      if (how === 'hang') return;
      setT(() => { if (el.removed) return; if (how === 'error') return el.onerror(); (isSdk ? addAppCheck : addGrecaptcha)(); el.onload(); }, typeof how === 'number' ? how : 10); } },
  };
  const addFirestore = () => { firebase.firestore = () => { P.order.push('firestore()'); return { made: P.order.length }; }; };
  const touch = () => { if (P.net.storage === 'throw') throw new Error('SecurityError'); };
  const localStorage = {
    getItem: k => { touch(); return store.has(k) ? store.get(k) : null; },
    setItem: (k, v) => { touch(); store.set(k, String(v)); },
    removeItem: k => { touch(); store.delete(k); },
  };
  const indexedDB = {
    open: name => {
      P.idbOpens.push(name);
      if (P.net.idb === 'throw') throw new Error('SecurityError');
      const req = { result: { close: () => { P.idbClosed++; } } };
      if (P.net.idb === 'error') setT(() => req.onerror({ preventDefault() {} }), 1);
      else if (P.net.idb !== 'hang') setT(() => req.onsuccess(), typeof P.net.idb === 'number' ? P.net.idb : 1);
      return req;
    },
    deleteDatabase: () => { P.idbDeleted++; },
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
    setTimeout: setT, clearTimeout: clearT, atob, localStorage, Date: { now: () => P.now }, console: { warn: m => P.warns.push(String(m)) } };
  if (P.net.idb !== 'none') ctx.indexedDB = indexedDB;
  ctx.window = ctx;
  vm.createContext(ctx);
  const set = /('guitar-class-2fd21': )'[^']*'(, 'guitar-class-practice': )'[^']*'/;
  if (!set.test(src)) throw new Error('APP_CHECK_KEYS is not in the shape the sim rewrites');
  vm.runInContext(src.replace(set, (m, a, b) => `${a}'${key ? KEY : ''}'${b}''`), ctx, { filename: 'appcheck.js' });
  P.AC = ctx.APP_CHECK;
  P.addAppCheck = addAppCheck;
  P.ctx = ctx;
  P.scripts = part => P.tags.filter(t => t.tag === 'script' && t.src.includes(part));
  /* A promise's fate, readable after the clock has moved. */
  P.watch = p => { const w = { state: 'pending' }; p.then(v => { w.state = 'ok'; w.value = v; }, e => { w.state = 'no'; w.why = e && e.message; }); return w; };
  P.get = () => P.watch(P.provider.getToken());
  P.boot = async () => { P.AC.start(); await P.tick(20); };
  return P;
}

const jwt = exp => 'h.' + Buffer.from(JSON.stringify({ exp })).toString('base64url') + '.s';
function enforce(src, value) {
  const line = /^  var ENFORCED = (?:true|false);$/gm, found = (src.match(line) || []).length;
  if (found !== 1) throw new Error(`"var ENFORCED = …;" is in appcheck.js ${found} times, expected once`);
  return src.replace(line, `  var ENFORCED = ${value};`);
}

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
test('SDK script blocked: retried by a timer', async (s, ok) => {
  const p = page(s, { sdk: 'error' });
  const w = p.watch(p.AC.start()); await p.tick(20);
  ok(w.state === 'ok' && p.scripts('app-check-compat')[0].removed && p.activations === 0, 'resolves, tag removed');
  await p.tick(9 * MIN); p.AC.start(); await p.tick(20);
  ok(p.scripts('app-check-compat').length === 1, 'not retried before 10 minutes, even when asked');
  await p.tick(1 * MIN + 100);
  ok(p.scripts('app-check-compat').length === 2 && p.activations === 0, 'retried by itself after 10 minutes, and fails again');
  p.net.sdk = 'ok'; await p.tick(10 * MIN + 100);
  ok(p.scripts('app-check-compat').length === 3 && p.activations === 1, 'and again, with no one calling start()');
  await p.tick(30 * MIN);
  ok(p.scripts('app-check-compat').length === 3 && p.warns.length === 1, 'no more once it loaded; one warning');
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
  if (why === 'timeout') {   // a wait was paid: the retry runs behind a refusal
    const r = p.get(); await p.tick(100);
    ok(r.state === 'no' && r.why === 'waiting', `${why}: the retry is not waited for (${r.state} ${r.why})`);
  }
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok', `${why}: works after 10 minutes (${i.state} ${i.why})`);
  ok(p.warns.filter(w => w === '[guitar-class] App Check: ' + why).length === 1, `${why}: warned once: ${p.warns.join(' | ')}`);
  ok(!p.store.has('gcAppCheckSlow'), `${why}: nothing left remembered`);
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
  p.get(); await p.tick(100);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok' && p.scripts('recaptcha')[0].removed && p.scripts('recaptcha').length === 2, 'the hung tag is dropped and a fresh attempt works');
});
test('ready never fires: a fresh tag next time', async (s, ok) => {
  const p = await failure(s, ok, { ready: 'never' }, 'timeout', 8000);
  ok(p.scripts('recaptcha').length === 2 && p.scripts('recaptcha')[0].removed, 'the tag that loaded but never got ready is replaced');
});
test('after ready has fired, the tag stays', async (s, ok) => {
  const p = page(s); await p.boot();
  p.get(); await p.tick(100);
  p.net.execute = 'hang'; p.get(); await p.tick(11 * MIN);
  p.net.execute = 'ok'; p.get(); await p.tick(100);
  ok(p.scripts('recaptcha').length === 1 && !p.scripts('recaptcha')[0].removed && p.executes.length === 3, 'one tag through a hung execute and the next attempt');
});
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
  const j = p.get(); await p.tick(10);
  ok(j.why === 'waiting' && p.fetches.length === 2, 'used once; the next call tries again with no 10-minute wait, and is not held');
  await p.tick(30000);
  const k = p.get(); await p.tick(1);
  ok(k.state === 'ok' && k.value.token === 'tok-2', 'and takes that one late too');
});
test('an attempt over 60 s is abandoned', async (s, ok) => {
  const p = page(s, { delay: 70000 }); await p.boot();
  const g = p.get(); await p.tick(71000);
  ok(g.why === 'timeout', 'the caller gave up');
  const h = p.get(); await p.tick(1);
  ok(h.why === 'waiting', 'its token is not kept');
  p.net.delay = 10; await p.tick(10 * MIN);
  p.get(); await p.tick(100);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok' && i.value.token === 'tok-2', 'a fresh attempt');
  const q = page(s, { exchange: 'hang' }); await q.boot();
  q.get(); await q.tick(11 * MIN);
  q.net.exchange = 'ok';
  q.get(); await q.tick(100);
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

/* An abandoned attempt that answers while a newer one is under way must not take its place. */
async function oldAnswer(s, ok, first, what) {
  const p = page(s, { delay: 630000, exchange: first }); await p.boot();
  p.get(); await p.tick(8000); await p.tick(10 * MIN + 100);
  Object.assign(p.net, { delay: 40000, exchange: 'ok' });
  p.get(); await p.tick(25000);
  ok(p.fetches.length === 2, `${what}: the newer attempt is under way when the old one answers`);
  await p.tick(20000);
  const i = p.get(); await p.tick(1);
  ok(i.state === 'ok' && i.value.token === 'tok-2', `${what}: the newer token is kept (${i.state} ${i.why})`);
}
test('an old success does not disturb a newer attempt', (s, ok) => oldAnswer(s, ok, 'ok', 'old success'));
test('an old failure does not disturb a newer attempt', (s, ok) => oldAnswer(s, ok, 'network', 'old failure'));
test('an old success does not take the newer attempt\'s place', async (s, ok) => {
  const p = page(s, { delay: 630000 }); await p.boot();
  p.get(); await p.tick(8000); await p.tick(10 * MIN + 100);
  Object.assign(p.net, { delay: 40000, exchange: 500 });
  p.get(); await p.tick(50000);
  ok(p.warns.includes('[guitar-class] App Check: exchange-500'), 'the newer attempt\'s failure still counts: ' + p.warns.join(' | '));
});
test('a success ends the caller\'s timer', async (s, ok) => {
  const p = page(s); await p.boot();
  const g = p.get(); await p.tick(100); await p.tick(20000);
  ok(g.state === 'ok' && p.warns.length === 0 && !p.store.has('gcAppCheckSlow'), 'no timeout afterwards');
  const h = p.get(); await p.tick(100);
  ok(h.state === 'ok', 'and nothing is refused');
});
test('an expired late token is not used', async (s, ok) => {
  const p = page(s, { delay: 20000, ttl: '5s' }); await p.boot();
  p.get(); await p.tick(31000);
  const i = p.get(); await p.tick(1);
  ok(i.state === 'no', `refused, not handed a dead token (${i.state} ${i.value && i.value.token})`);
});
test('only one wait on a page', async (s, ok) => {
  const p = page(s, { rc: 'hang' }); await p.boot();
  p.get(); await p.tick(8000);
  await p.tick(10 * MIN + 100);
  const h = p.get(); await p.tick(0);
  ok(h.state === 'no' && h.why === 'waiting', `the next attempt holds no one (${h.state} ${h.why})`);
  ok(p.scripts('recaptcha').length === 2, 'but it does run');
});
test('enforced: a remembered timeout does not skip the wait', async (s, ok) => {
  const p = page(enforce(s, true), { delay: 3000 }); p.store.set('gcAppCheckSlow', String(p.now - 1000)); await p.boot();
  const g = p.get(); await p.tick(0);
  ok(g.state === 'pending', `the caller waits (${g.state} ${g.why})`);
  await p.tick(4000);
  ok(g.state === 'ok', `and gets the token (${g.state} ${g.why})`);
});
test('a timeout is remembered for 24 hours', async (s, ok) => {
  const store = new Map(), p = page(s, { rc: 'hang', store }); await p.boot();
  p.get(); await p.tick(8000);
  const at = Number(store.get('gcAppCheckSlow'));
  ok(store.size === 1 && at === p.now, 'one key, the time of the timeout: ' + [...store]);
  const q = page(s, { store: new Map(store), now: at + 23 * 60 * MIN, delay: 5000 }); await q.boot();
  const a = q.get(), b = q.get(); await q.tick(0);
  ok(a.why === 'waiting' && b.why === 'waiting', 'the next page load waits for nothing');
  await q.tick(6000);
  const c = q.get(); await q.tick(1);
  ok(c.state === 'ok' && q.fetches.length === 1 && !q.store.has('gcAppCheckSlow'), 'the attempt ran behind them; its success removes the key');
  for (const [what, value, when] of [['over 24 hours old', String(at), at + 24 * 60 * MIN], ['not a time', 'x', at], ['in the future', String(at), at - 60 * MIN]]) {
    const r = page(s, { rc: 'hang', store: new Map([['gcAppCheckSlow', value]]), now: when }); await r.boot();
    const g = r.get(); await r.tick(100);
    ok(g.state === 'pending', `a key ${what} is ignored`);
  }
  const t = page(s, { rc: 'hang', storage: 'throw' }); await t.boot();
  const g = t.get(); await t.tick(8000);
  ok(g.why === 'timeout', 'storage that throws: the wait still ends');
  await t.tick(11 * MIN);
  const h = t.get(); await t.tick(0);
  ok(h.why === 'waiting', 'and the page itself still remembers');
  const u = page(s, { storage: 'throw' }); await u.boot();
  const i = u.get(); await u.tick(100);
  ok(i.state === 'ok', 'and a token still comes');
});
test('IndexedDB is asked first', async (s, ok) => {
  const p = page(s); p.AC.start();
  ok(p.scripts('app-check-compat').length === 1 && p.idbOpens.join() === 'gc-appcheck-probe', 'our own database, beside the script load');
  await p.tick(20);
  ok(p.activations === 1 && p.idbClosed === 1 && p.idbDeleted === 0, 'closed, nothing deleted');
  const n = page(s, { idb: 'none' }); await n.boot();
  ok(n.activations === 1, 'no IndexedDB at all: the SDK does not wait for it, so activate');
  for (const idb of ['error', 'throw']) {
    const q = page(s, { idb }); const w = q.watch(q.AC.start()); await q.tick(20);
    ok(w.state === 'ok' && q.activations === 0 && q.warns.join() === '[guitar-class] App Check: indexeddb', `${idb}: not activated, one warning`);
  }
  const h = page(s, { idb: 'hang' }); h.addAppCheck(); const w = h.watch(h.AC.start()); await h.tick(1499);
  ok(w.state === 'pending', 'waiting at 1499 ms');
  await h.tick(1);
  ok(w.state === 'ok' && h.activations === 0, 'no answer by 1500 ms: not activated');
  const t = page(s); await t.boot();
  ok(t.timers.length === 0, 'an answer in time leaves no timer behind');
});
test('a late IndexedDB answer still activates', async (s, ok) => {
  const l = page(s, { idb: 3000 }); await l.boot(); await l.tick(2000);
  ok(l.activations === 0, 'not yet');
  await l.tick(2000);
  ok(l.activations === 1 && l.idbClosed === 1, 'activated when it answers, closed');
  await l.tick(30 * MIN);
  ok(l.activations === 1 && l.idbOpens.length === 1 && l.timers.length === 0, 'and no retry after that');
  const e = page(s, { idb: 3000, sdk: 9000 }); await e.boot(); await e.tick(60 * MIN);
  ok(e.activations === 1 && e.idbOpens.length === 1, `an answer before the SDK lands: activated once, no retry (${e.activations}, ${e.idbOpens.length})`);
  const f = page(s, { idb: 3000, sdk: 'error' }); await f.boot(); await f.tick(5000);
  ok(f.activations === 0 && f.warns.join() === '[guitar-class] App Check: sdk-script', 'no SDK: nothing to activate: ' + f.warns.join(' | '));
});
test('IndexedDB that fails or never answers is asked again', async (s, ok) => {
  for (const idb of ['error', 'throw', 'hang']) {
    const p = page(s, { idb }); await p.boot(); await p.tick(1500);
    await p.tick(9 * MIN); p.AC.start(); await p.tick(20);
    ok(p.idbOpens.length === 1, `${idb}: not before 10 minutes`);
    p.net.idb = 'ok'; await p.tick(1 * MIN + 100);
    ok(p.idbOpens.length === 2 && p.activations === 1 && p.scripts('app-check-compat').length === 1 && p.warns.length === 1, `${idb}: asked again by itself, then activated (${p.idbOpens.length}, ${p.activations})`);
  }
});
test('a retry already asked for leaves no second timer', async (s, ok) => {
  const p = page(s, { sdk: 'error' }); await p.boot();
  const due = p.timers[0] && p.timers[0].at;
  p.now = due; p.AC.start();   // asked before the timer has had its turn
  ok(!!due && p.scripts('app-check-compat').length === 2 && !p.timers.some(t => t.at === due), 'the old retry timer is cleared');
});
test('a slow reCAPTCHA is waited for once, not on every page load', async (s, ok) => {
  const store = new Map(), waits = [];
  let now = START;
  for (let i = 0; i < 5; i++) {
    const p = page(s, { delay: 9000, store, now }); await p.boot();
    const g = p.get(); await p.tick(0); waits.push(g.state === 'pending' ? 'waited' : g.why);
    await p.tick(20000); now = p.now + 1000;
  }
  ok(waits.join() === 'waited,waiting,waiting,waiting,waiting', 'five page loads: ' + waits);
});
test('a remembered timeout keeps the 10-minute pause', async (s, ok) => {
  const p = page(s, { rc: 'hang', store: new Map([['gcAppCheckSlow', String(START - 1000)]]) }); await p.boot();
  p.get(); await p.tick(61000);
  const h = p.get(); await p.tick(0);
  ok(h.why === 'waiting' && p.scripts('recaptcha').length === 1, `no new attempt 61 s later (${p.scripts('recaptcha').length} tags)`);
});
test('a replaced attempt that answered in time still forgets', async (s, ok) => {
  const p = page(s, { delay: 5000 }); await p.boot();
  p.get(); await p.tick(100);
  p.store.set('gcAppCheckSlow', String(p.now));   // as another tab would
  p.now += 61000; p.net.delay = 30000;            // the Chromebook slept: the clock moved, the timers have not run
  p.get(); await p.tick(1000);
  ok(p.fetches.length === 2 && !p.store.has('gcAppCheckSlow'), 'the old answer removes the key');
});
test('an abandoned attempt\'s late failure starts no new pause', async (s, ok) => {
  const p = page(s, { delay: 70000, exchange: 'network' }); await p.boot();
  p.get(); await p.tick(75000);
  ok(!p.warns.includes('[guitar-class] App Check: exchange-network'), 'not reported');
  await p.tick(10 * MIN + 10000 - 75000);
  p.get(); await p.tick(100);
  ok(p.scripts('recaptcha').length === 1 && p.executes.length === 2, `tried again 10 minutes after the timeout (${p.executes.length})`);
});
test('enforced: one failed exchange, then a good network', async (s, ok) => {
  const p = page(enforce(s, true), { exchange: 'network' }); await p.boot();
  const g = p.get(); await p.tick(100);
  ok(g.why === 'exchange-network', 'it failed');
  p.net.exchange = 'ok'; await p.tick(14000);
  const h = p.get(); await p.tick(1);
  ok(h.why === 'waiting' && p.fetches.length === 1, 'not before 15 s');
  await p.tick(1000);
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok', `a token after 15 s (${i.state} ${i.why})`);
});
test('enforced: a hung script', async (s, ok) => {
  const p = page(enforce(s, true), { rc: 'hang' }); await p.boot();
  p.get(); await p.tick(8001);
  const h = p.get(); await p.tick(0);
  ok(h.state === 'pending' && p.scripts('recaptcha').length === 1, `the next caller joins the attempt (${h.state} ${h.why})`);
  await p.tick(60000);
  p.net.rc = 'ok';
  const i = p.get(); await p.tick(100);
  ok(i.state === 'ok' && p.scripts('recaptcha').length === 2 && p.scripts('recaptcha')[0].removed, `after 60 s a fresh attempt (${i.state} ${i.why})`);
});
test('enforced: a caller 1 ms after a timeout', async (s, ok) => {
  const p = page(enforce(s, true), { delay: 9000 }); await p.boot();
  const g = p.get(); await p.tick(8000);
  ok(g.why === 'timeout', 'the first caller gave up');
  await p.tick(1);
  const h = p.get(); await p.tick(1500);
  ok(h.state === 'ok' && h.value.token === 'tok-1' && p.fetches.length === 1, `the second gets that attempt's token (${h.state} ${h.why})`);
});
test('enforced: SDK script and IndexedDB retried after 15 s', async (s, ok) => {
  for (const net of [{ sdk: 'error' }, { idb: 'error' }]) {
    const p = page(enforce(s, true), net); await p.boot(); await p.tick(14000);
    ok(p.activations === 0, 'nothing yet');
    Object.assign(p.net, { sdk: 'ok', idb: 'ok' }); await p.tick(1100);
    ok(p.activations === 1, `${Object.keys(net)}: activated after 15 s (${p.activations})`);
  }
});
test('reCAPTCHA\'s own rejections', async (s, ok) => {
  const noise = [null, undefined, 'Timeout', new Error('Timeout'), { message: 'x', stack: 'at https://www.gstatic.com/recaptcha/releases/a/recaptcha__en.js:1' }, 'reCAPTCHA placeholder element must be an element or id'];
  const ours = [new Error('boom'), 'boom', {}, 0, new Error('Firestore SDK failed to load')];
  const p = page(s);
  ok(noise.every(r => p.AC.ownNoise(r) === true), 'all of reCAPTCHA\'s: ' + noise.map(r => p.AC.ownNoise(r)));
  ok(ours.every(r => p.AC.ownNoise(r) === false), 'none of the site\'s: ' + ours.map(r => p.AC.ownNoise(r)));
  const off = page(s, { key: false });
  ok([...noise, ...ours].every(r => off.AC.ownNoise(r) === false), 'no key: nothing is');
  /* window 'error', through app/boot.js's real listener */
  const G = 'https://www.gstatic.com/recaptcha/releases/a/recaptcha__en.js', bare = { message: 'Script error.', filename: '', error: null };
  const heardBy = (q, ev) => {
    let heard, banners = 0, reports = 0;
    const box = { APP_CHECK: q.AC, window: { addEventListener: (t, fn) => { heard = fn; } }, console: { warn() {}, error() {} },
      showBanner: () => banners++, SITE_ERRORS: { report: () => reports++ } };
    vm.runInNewContext(cut('app/boot.js', "window.addEventListener('error'"), box);
    heard(ev);
    return banners === 0 && reports === 0;
  };
  const theirs = [{ message: 'x', filename: G, error: new Error('x') }, { message: 'x', filename: 'https://www.google.com/recaptcha/enterprise.js?render=k', error: null },
    { message: 'x', filename: '', error: { stack: 'at ' + G + ':1:2' } }];
  const site = [{ message: 'boom', filename: 'https://jhoffmanteacher.github.io/app/boot.js', error: new Error('boom') },
    { message: 'boom', filename: 'https://jhoffmanteacher.github.io/app/boot.js', error: { stack: 'at ' + G + ':1:2' } },
    { message: 'x', filename: 'https://example.com/?u=https://www.google.com/recaptcha/', error: null }];
  const e = page(s, { rc: 'hang' }); await e.boot();
  ok(theirs.every(ev => heardBy(e, ev)), 'errors from reCAPTCHA\'s files are quiet');
  ok(site.every(ev => !heardBy(e, ev)), 'the site\'s are not');
  ok(!heardBy(e, bare), '"Script error." before reCAPTCHA is asked for: banner');
  e.get(); await e.tick(1);
  ok(heardBy(e, bare), '"Script error." while its script is not ready: quiet');
  const r = page(s); await r.boot(); r.get(); await r.tick(100);
  ok(!heardBy(r, bare), '"Script error." once it is ready: banner');
  ok([...theirs, ...site, bare].every(ev => !heardBy(off, ev)), 'no key: every one is a banner');
  /* app/boot.js's real listener */
  for (const [q, reason, quiet] of [[p, null, true], [p, new Error('boom'), false], [off, null, false], [off, 'Timeout', false]]) {
    let heard, banners = 0, reports = 0;
    const box = { APP_CHECK: q.AC, window: { addEventListener: (t, fn) => { heard = fn; } }, console: { warn() {}, error() {} },
      showBanner: () => banners++, SITE_ERRORS: { report: () => reports++ } };
    vm.runInNewContext(cut('app/boot.js', "window.addEventListener('unhandledrejection'"), box);
    heard({ reason });
    ok(banners === (quiet ? 0 : 1) && reports === banners, `boot.js with ${reason}: ${banners} banner(s), ${reports} report(s)`);
  }
});
test('the real ensureDb() waits for App Check', async (s, ok) => {
  const code = 'var db = null, firebaseReady = true, _firestoreLoad = null;\n' + cut('app/boot.js', 'function loadFirestoreSdk()') + cut('app/boot.js', 'async function ensureDb()');
  for (const sdk of ['ok', 3000, 'hang']) {
    const p = page(s, { sdk });
    vm.runInContext(code, p.ctx);
    const a = p.watch(p.ctx.ensureDb()), b = p.watch(p.ctx.ensureDb());
    await p.tick(2000);
    if (sdk !== 'ok') ok(a.state === 'pending', `${sdk}: no Firestore before App Check`);
    await p.tick(2000);
    ok(a.state === 'ok' && b.state === 'ok' && !!a.value && !!b.value, `${sdk}: both calls get db within 4 s (${a.state} ${a.why})`);
    if (sdk !== 'hang') ok(p.order[0] === 'activate' && p.order[1] === 'firestore()' && p.activations === 1, `${sdk}: activate, then firestore(): ${p.order}`);
    else ok(p.activations === 0, 'a hung SDK: db without App Check');
  }
  const off = page(s, { key: false });
  vm.runInContext(code, off.ctx);
  const w = off.watch(off.ctx.ensureDb()); await off.tick(20);
  ok(w.state === 'ok' && off.scripts('app-check').length === 0 && off.tags.length === 1, 'no key: the Firestore script alone');
});
test('the real keepaliveFlush() sends the token', async (s, ok) => {
  const code = cut('practice-minutes.js', 'function keepaliveFlush()');
  const run = async (opts, token) => {
    const p = page(s, opts); await p.boot();
    if (token) p.listener && p.listener({ token });
    let sent = null;
    vm.runInContext(`var S = { uid: 'u', loading: false, inflight: null, pend: {} }, idToken = 'id', idTokenUid = 'u', deniedUntil = 0, DEAD_LINK_MS = 1,
      navigator = { onLine: true }, takePending = function(){ return { d: 1 }; }, applyConfirmed = function(){},
      buildOps = function(){ return [{ kind: 'day', id: 'd', inc: 1 }]; };` + code, p.ctx);
    p.ctx.fetch = (url, o) => { sent = o; return { catch() {} }; };
    p.ctx.keepaliveFlush();
    return sent && sent.headers;
  };
  const good = jwt(START / 1000 + 5000);
  const on = await run({}, good);
  ok(on && on['X-Firebase-AppCheck'] === good && on.Authorization === 'Bearer id', 'the header: ' + JSON.stringify(on));
  for (const [what, h] of [['no token yet', await run({})], ['an expired token', await run({}, jwt(1))], ['no key', await run({ key: false }, good)]]) {
    ok(h && !('X-Firebase-AppCheck' in h) && Object.keys(h).join() === 'Content-Type,Authorization', `${what}: today's headers`);
  }
});

async function runAll(src) {
  let passed = 0; const fails = [];
  for (const [name, fn] of CASES) {
    const bad = [], before = unhandled;
    try { await fn(enforce(src, false), (c, what) => { if (!c) bad.push(what); }); }
    catch (e) { bad.push('threw: ' + e.message); }
    await drain(); await drain();
    if (unhandled > before) bad.push('an unhandled rejection');
    if (bad.length) fails.push(`${name}: ${bad[0]}`); else passed++;
  }
  return { passed, fails };
}

const BREAKS = [
  ['the enforced switch does nothing', 'if(ENFORCED) return false;', ''],
  ['on for localhost', `&& !/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)`, ''],
  ['on with no key', `return !!siteKey() && typeof`, `return typeof`],
  ['start() waits for the script for ever', `var timer = setTimeout(resolve, SCRIPT_MS);`, `var timer = 0;`],
  ['a failed SDK tag stays', `el.onerror = function(){ el.remove(); `, `el.onerror = function(){ `],
  ['no time limit for a caller', `}, TOKEN_MS);`, `}, 1e12);`],
  ['no wait after a failure', `if(now < retryAt && !(ENFORCED && live)) return refuse('waiting');`, ``],
  ['a late token is thrown away', `if(a.timedOut) late = r;`, ``],
  ['an old attempt is never abandoned', `var live = !!attempt && now - attempt.at < ATTEMPT_MS;`, `var live = !!attempt;`],
  ['a hung script is kept', `if(recaptcha && !recaptcha.ready){`, `if(false){`],
  ['a loaded tag that never got ready is kept', `s.promise.then(null, `, `s.promise.then(function(){ s.ready = true; }, `],
  ['a ready tag is dropped', `if(recaptcha && !recaptcha.ready){`, `if(recaptcha){`],
  ['an old success takes over', `forgetSlow();\n      if(attempt !== a) return;`, `forgetSlow();`],
  ['a late answer forgets the timeout', `if(!a.timedOut) forgetSlow();`, `forgetSlow();`],
  ['a late token handed out keeps the key', `{ forgetSlow(); return Promise.resolve(kept); }`, `return Promise.resolve(kept);`],
  ['only the current attempt forgets', `if(!a.timedOut) forgetSlow();\n      if(attempt !== a) return;`, `if(attempt !== a) return;\n      if(!a.timedOut) forgetSlow();`],
  ['the old retry timer stays', `    clearTimeout(sdkRetry);\n    started = new Promise`, `    started = new Promise`],
  ['a remembered timeout has no pause', `a.timedOut = true; retryAt = now + RETRY_MS; return`, `a.timedOut = true; return`],
  ['an abandoned failure is counted', `attempt = null;\n      if(Date.now() - a.at >= ATTEMPT_MS) return;\n      retryAt = Date.now()`, `attempt = null;\n      retryAt = Date.now()`],
  ['the probe timer runs on', `req.onsuccess = function(){ clearTimeout(timer); `, `req.onsuccess = function(){ `],
  ['enforced: a live attempt is not joined', `!(ENFORCED && live)`, `true`],
  ['enforced: the long pause', `return ENFORCED ? ENFORCED_RETRY_MS : RETRY_MS;`, `return RETRY_MS;`],
  ['a late IndexedDB answer is ignored', `db.ok.then(activate);`, `db.soon.then(function(yes){ if(yes) activate(); });`],
  ['IndexedDB is not asked again', `if(!inTime && !activated) failed('indexeddb'); else done();`, `done();`],
  ['ownError speaks with no key', `if(!on() || !e) return false;`, `if(!e) return false;`],
  ['ownError swallows every file', `return new RegExp('^' + OWN_URL).test(e.filename);`, `return true;`],
  ['every bare "Script error." is quiet', ` && !!recaptcha && !recaptcha.ready;`, `;`],
  ['an old failure takes over', `}, function(e){\n      if(attempt !== a) return;`, `}, function(e){`],
  ['the caller\'s timer runs on', `function(r){ clearTimeout(timer); resolve(r); }`, `function(r){ resolve(r); }`],
  ['an expired late token is used', `if(kept.expireTimeMillis > now){`, `{`],
  ['every caller waits again', `if(givenUp()){ a.timedOut`, `if(false){ a.timedOut`],
  ['a timeout is not remembered', `try { localStorage.setItem(SLOW_KEY, String(Date.now())); } catch(e){}`, ``],
  ['a success keeps the key', `try { localStorage.removeItem(SLOW_KEY); } catch(e){}`, ``],
  ['the key never ages', ` && age < SLOW_MS`, ``],
  ['ownNoise speaks with no key', `if(!on()) return false;`, ``],
  ['ownNoise swallows everything', `return /recaptcha/i.test(`, `return true || /recaptcha/i.test(`],
  ['activated without IndexedDB', `db.ok.then(activate);`, `activate();`],
  ['no time limit for IndexedDB', `var timer = setTimeout(no, PROBE_MS);`, `var timer = 0;`],
  ['the probe stays open', `try { req.result.close(); } catch(e){} `, ``],
  ['a failed SDK is never retried', `sdkRetry = setTimeout(function(){ sdkFailedAt = -Infinity; start(); }, pause());`, ``],
  ['each caller starts its own attempt', `if(!live) newAttempt();`, `newAttempt();`],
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
