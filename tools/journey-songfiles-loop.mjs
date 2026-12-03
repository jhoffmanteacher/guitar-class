#!/usr/bin/env node
/* The Song Journey player and PRIVATE song files, in headless Chrome for Testing (2026-12-03). tabs/journey.js
   ensurePlayer ("PRIVATE SONG FILES") plays a 'private:<id>' data-audio* path through app/songfiles.js; this RUNS it
   on tabs/all-along-the-watchtower.html against a STUB Firebase (auth + Firestore, in the page; nothing real is
   reached: tools/chrome-wall.mjs), with real mouse presses (CDP Input) and Chrome's default autoplay rule, so a song
   that starts after its download does so the way a student's would.

   THE SWITCH. If the page still names public files (before the switch commit), the served page names its four
   files 'private:<id>' instead, in the page only (each id is the one SONG_FILES lists for that file); after the
   switch the page is served as it is. Either way the bytes are MADE UP: four sine-tone mp3s ffmpeg writes (a
   different pitch and length per tier, about 3 minutes at 320 kbps: 9 pieces each, more than the loader's 4 reads
   at once, so a cancelled load can be seen to stop), and SONG_FILES' four entries are replaced
   in the page by those files' size, SHA-256 and length, so a run never needs the real recordings. The stub serves
   their pieces one at a time, PIECE_MS each, so the loading line can be seen and pressed through.

   What it proves (each case prints ✓/✗; the summary line counts them):
     signed out   the box's open and its ▶, and the floating pill: the sign-in line (box / bubble beside the pill),
                  no src, nothing read; signing in clears the stale lines and starts nothing
     loading      ▶: "Loading the song… N%" rises, no src and the greyed player hidden meanwhile; then the Guitar
                  (full) file plays from its blob: copy; the month's count rose by its cost, every piece read once
     switches     Guitar mid-play: the new tier loads and plays from the same second; Slow then Guitar mid-load: only
                  the last tier ever gets a src, the cancelled one stops reading pieces, it plays from the rescaled
                  place
     close        closing the box mid-load: the line goes, nothing starts after the load time, pieces stop; the
                  reopen asks again and plays
     device copy  a new page plays all four from IndexedDB: no piece read, nothing counted; close + reopen in the
                  same page plays at once (no wait)
     pill         the pill with the box shut: the bubble's loading line, then it plays; a pill press mid-load stops
                  the wait; a tier switch while paused starts no download
     stops        the tuner (stopJourneyAudio), a language switch (the line turns Spanish, one start only), a
                  different student signing in mid-load (cancelled, pieces stop; their own press then plays), a
                  sign-out mid-play (stopped, no src; a press says sign in), pagehide
     click        Metronome on before the first play: no click while the song loads; clicks once it plays, each made
                  while the element is playing; a switch mid-play to a tier still loading: no click until it plays
     a stop       (review A R1-1) the pill mid tier-load, then Guitar back to a loaded tier: nothing starts (R1); the
                  same, then Slow to a tier never loaded: no download, nothing counted, nothing plays (R1b); the tuner
                  mid tier-load, then Guitar with the tuner open: nothing starts (R2)
     small        (review A R1-2..4) signed out, the line says to sign in on the class site, EN and ES; the bubble's
                  line beside the pill goes after about 8 s, and at once when the box opens or closes; the box's ▶
                  pressed with Enter leaves the keyboard on the loading line, then on the player
     round 2      (review A2) Enter on ▶, then the student moves on: the song's arrival leaves focus and scroll where
                  they are (R2-1); the pill with the box open and on screen, and the box opened during the pill's load: the line is
                  in the box, the bubble empty, the load goes on and plays once (R2-3); the player offers no Download;
                  the Firebase scripts never loaded: the line says to reload the page, EN and ES
     boot         a press before sign-in has answered: 0% first, then the song (or, signed out, the sign-in line)
     public       a public Journey page (the-cure) is unchanged: plays signed out, no line, no ▶ of its own, Slow
                  mid-play keeps playing
   Screenshots at 1366x657 (--shots <dir>): the box signed out, loading, playing, loading in Spanish; the bubble
   beside the pill loading and signed out.
     node tools/journey-songfiles-loop.mjs [--root <dir>] [--shots <dir>] [--chrome <path>]   (or CHROME=…)
   Exit 0: every case passed. 1: a case failed. 2: could not run (no Chrome, no ffmpeg, Node < 22). 3: hung.
   At most two headless-Chrome runs at a time on the machine (tools/chrome-wall.mjs's lock). Made-up data only. */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';
import { readSongFiles } from './song-files.mjs';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || HERE);
const SHOTS = opt('--shots');
const PAGE = 'tabs/all-along-the-watchtower.html';
const PUBLIC_PAGE = 'tabs/the-cure.html';
const PIECE = 900000;
const PIECE_MS = 250;            // the stub's time per piece read; pieces are read one at a time
const TIERS = ['audio', 'audio-slow', 'audio-full', 'audio-slow-full'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
function findChrome(){
  const given = opt('--chrome') || process.env.CHROME;
  if (given) return given;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']
    : platform() === 'win32' ? [] : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return c.find(p => existsSync(p));
}

/* The page's four tiers: attribute -> { id, file }. A public path is mapped to the id SONG_FILES lists for its file. */
function tiersOf(html, list){
  const box = (html.match(/<div\b[^>]*\bid="playalong-frame"[^>]*>/) || [''])[0];
  const byFile = Object.fromEntries(Object.entries(list).map(([id, e]) => [e.file, id]));
  const out = {};
  for (const k of TIERS) {
    const m = new RegExp(`\\bdata-${k}="([^"]*)"`).exec(box);
    if (!m) throw new Error(`${PAGE} has no data-${k}`);
    const v = m[1];
    if (v.startsWith('private:')) out[k] = { id: v.slice(8), was: null };
    else {
      const f = v.replace(/^\.\.\/audio\//, '');
      if (!byFile[f]) throw new Error(`${PAGE} data-${k} is ${v}, and SONG_FILES lists no entry for ${f}`);
      out[k] = { id: byFile[f], was: v };
    }
  }
  return out;
}

let SERVED_PAGE = '';
const STANDINS = {};             // url path -> Buffer
function serve(dir){
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (STANDINS[p]) { res.writeHead(200, { 'content-type': 'audio/mpeg' }); res.end(STANDINS[p]); return; }
    if (p === '/' + PAGE) { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end(SERVED_PAGE); return; }
    if (p === '/sw.js') { res.writeHead(404); res.end(); return; }     // no service worker: it would cache across runs
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
let wall = null;
async function openPage(port){
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  if (wall) await wall.page(t.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    else if (m.method) handlers.forEach(h => h(m.method, m.params)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expression => { const r = await Promise.race([send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }),
      new Promise((_, j) => setTimeout(() => j(new Error('no answer in 30 s to: ' + expression.slice(0, 120))), 30000))]);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails)); return r.result.value; };
  return { send, evalJs, on: h => handlers.push(h) };
}

/* The stub, before any page script: firebase (auth with a user the run sets, Firestore in memory), and the records the
   cases read: every src the page sets, every 'playing', every click oscillator with the player's state at that
   moment, piece reads per song. __jp.user / __jp.authDelay are set through the URL (?user=a|none&authDelay=ms). */
const STUB = String.raw`(() => {
  const q = new URLSearchParams(location.search);
  const J = window.__jp = { reads: 0, songReads: 0, pieces: {}, slow: 0, srcs: [], playing: [], osc: [], authCbs: [] };
  const noFirebase = q.get('nofb') === '1';   // ?nofb=1: the Firebase scripts never loaded (a school filter): no window.firebase
  const who = q.get('user');
  J.cur = who && who !== 'none' ? { uid: 'made-up-' + who, email: who + '@example.test' } : null;
  J.authDelay = Number(q.get('authDelay') || 0);
  const player = () => document.querySelector('#playalong-frame audio');
  const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get(){ return desc.get.call(this); },
    set(v){ J.srcs.push({ src: String(v), at: performance.now() }); desc.set.call(this, v); } });
  document.addEventListener('playing', e => { J.playing.push({ src: e.target.getAttribute('src'), at: performance.now() }); }, true);
  const AC = window.AudioContext || window.webkitAudioContext;
  const mk = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function(){ const a = player();
    J.osc.push({ at: performance.now(), paused: a ? a.paused : null, ct: a ? a.currentTime : null, rs: a ? a.readyState : null, src: a ? a.getAttribute('src') : null });
    return mk.call(this); };
  class FBlob { constructor(u){ this._u = new Uint8Array(u); } static fromUint8Array(u){ return new FBlob(u); } toUint8Array(){ return new Uint8Array(this._u); } }
  const store = J.store = new Map();
  const clone = v => (v instanceof FBlob) ? v : (v && typeof v === 'object') ? (Array.isArray(v) ? v.map(clone) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]))) : v;
  const apply = (old, d) => { const out = Object.assign({}, old || {}); for (const [k, v] of Object.entries(d)) out[k] = (v && v.__inc != null) ? (Number(out[k]) || 0) + v.__inc : (v && v.__ts ? new Date() : clone(v)); return out; };
  let chain = Promise.resolve();
  const gate = p => { J.reads++; if (/^songFiles/.test(p)) J.songReads++; const m = /^songFiles\/([^/]+)\/pieces\//.exec(p);
    if (!m) return Promise.resolve();
    J.pieces[m[1]] = (J.pieces[m[1]] || 0) + 1;
    const mine = chain.then(() => new Promise(r => setTimeout(r, J.slow)));
    chain = mine; return mine; };
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => clone(store.get(p)) });
  function docRef(p){ return { path: p, id: p.split('/').pop(),
    get: async () => { await gate(p); return snapOf(p); },
    set: async (d, o) => { store.set(p, apply(o && o.merge ? store.get(p) : {}, d)); },
    update: async d => { store.set(p, apply(store.get(p), d)); },
    delete: async () => { store.delete(p); },
    onSnapshot: (cb) => { setTimeout(() => { try { cb(snapOf(p)); } catch (e) {} }, 0); return () => {}; },
    collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ const c = { doc: id => docRef(p + '/' + id), orderBy: () => c, limit: () => c, where: () => c,
    get: async () => { const docs = [...store.keys()].filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).indexOf('/') < 0).sort().map(snapOf);
      return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; },
    onSnapshot: (cb) => { setTimeout(() => { try { cb({ docs: [], empty: true, size: 0, forEach: () => {}, docChanges: () => [] }); } catch (e) {} }, 0); return () => {}; } }; return c; }
  const fdb = { collection: n => colRef(n), batch: () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), update: (r, d) => ops.push(() => r.update(d)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const f of ops) await f(); } }; },
    runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d) }), enablePersistence: async () => {} };
  const auth = { get currentUser(){ return J.cur; },
    onAuthStateChanged(cb){ J.authCbs.push(cb); setTimeout(() => cb(J.cur), J.authDelay); return () => {}; },
    signOut: async () => J.setUser(null) };
  J.setUser = u => { J.cur = u ? { uid: 'made-up-' + u, email: u + '@example.test' } : null; J.authCbs.forEach(cb => cb(J.cur)); };
  const firestore = () => fdb;
  Object.assign(firestore, { Blob: FBlob, FieldValue: { serverTimestamp: () => ({ __ts: true }), delete: () => ({ __del: true }), increment: n => ({ __inc: n }), arrayUnion: (...x) => x },
    FieldPath: { documentId: () => '__name__' }, Timestamp: { now: () => ({ toMillis: () => Date.now() }) } });
  /* No app on any project: chrome-wall reads firebase.apps. */
  if (!noFirebase) window.firebase = { apps: [], initializeApp(){ return {}; }, auth: () => auth, firestore };
  /* The four made-up files: SONG_FILES' entries replaced in the page by theirs, and their pieces put in the store. */
  J.fill = async files => {
    for (const f of files) {
      const u = new Uint8Array(await (await fetch(f.url)).arrayBuffer());
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(b => b.toString(16).padStart(2, '0')).join('');
      const n = Math.ceil(u.length / ${PIECE});
      SONG_FILES[f.id] = { file: f.id + '.mp3', bytes: u.length, sha256: sha, durationSec: f.sec };
      store.set('songFiles/' + f.id, { file: f.id + '.mp3', bytes: u.length, sha256: sha, pieces: n, pieceBytes: ${PIECE}, durationSec: f.sec, state: 'ready' });
      for (let k = 0; k < n; k++) store.set('songFiles/' + f.id + '/pieces/' + k, { i: k, data: new FBlob(u.subarray(k * ${PIECE}, (k + 1) * ${PIECE})) });
      J.pieces[f.id] = 0;
    }
    J.reads = 0; J.songReads = 0;
    return files.map(f => SONG_FILES[f.id].bytes);
  };
  J.usage = () => { let b = 0; for (const [k, v] of store) if (k.startsWith('songFilesUsage/')) b += Number(v.bytes) || 0; return b; };
})();`;

async function main(){
  const CHROME = findChrome();
  if (!CHROME || !existsSync(CHROME)) { console.error('journey-songfiles-loop: no Chrome for Testing: set CHROME or pass --chrome <path>'); return 2; }
  if (typeof WebSocket === 'undefined') { console.error('journey-songfiles-loop: needs Node 22+ (global WebSocket)'); return 2; }
  if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('journey-songfiles-loop: needs ffmpeg (the made-up recordings)'); return 2; }
  const list = readSongFiles(ROOT);
  const html = readFileSync(join(ROOT, PAGE), 'utf8');
  const tiers = tiersOf(html, list);
  const switchedInPage = Object.values(tiers).some(x => x.was);
  SERVED_PAGE = html;
  for (const k of TIERS) if (tiers[k].was) SERVED_PAGE = SERVED_PAGE.replace(`data-${k}="${tiers[k].was}"`, `data-${k}="private:${tiers[k].id}"`);
  console.log(`== ${PAGE}: ${switchedInPage ? 'its four files switched to private:<id> in the served page only (the page still names public files)' : 'served as it is (its four files are private)'}`);
  const work = mkdtempSync(join(tmpdir(), 'gc-jp-songfiles-'));
  /* Made-up recordings: a tone per tier, the slow tiers 115/105 as long (the page's two tempos). */
  const files = TIERS.map((k, i) => {
    const sec = k.includes('slow') ? 219 : 200, out = join(work, k + '.mp3');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${[220, 247, 262, 294][i]}:duration=${sec}`, '-ac', '2', '-ar', '44100', '-b:a', '320k', '-y', out]);
    if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr));
    STANDINS['/__jp/' + k + '.mp3'] = readFileSync(out);
    return { k, id: tiers[k].id, url: '/__jp/' + k + '.mp3', sec };
  });
  const byK = Object.fromEntries(files.map(f => [f.k, f]));
  const { srv, port } = await serve(ROOT);
  await browserSlot('journey-songfiles-loop');
  const watchdog = setTimeout(() => { console.log('journey-songfiles-loop: ✗ HUNG (10 minutes)'); process.exit(3); }, 600000);
  watchdog.unref();
  const cdp = await freePort();
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${join(work, 'chrome')}`, '--no-first-run', '--disable-gpu',
    '--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  const fails = [], passes = [], shots = [];
  const check = (name, cond, why) => { (cond ? passes : fails).push(name); console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || why == null ? '' : ' — ' + why)); };
  let current = '';
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'journey-songfiles-loop');
    const page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown') errs.push((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text); });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: STUB });
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 50) { if (await js(expr).catch(() => false)) return true; await sleep(50); } return false; };
    const shot = async name => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const r = await page.send('Page.captureScreenshot', { format: 'png' }); const f = join(SHOTS, name + '.png'); writeFileSync(f, Buffer.from(r.data, 'base64')); shots.push(f); };
    /* A real press: the element scrolled into view (a fixed one stays put), then a mouse press and release at its middle. */
    const press = async sel => {
      const r = await js(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null;
        if (getComputedStyle(el).position !== 'fixed' && !el.closest('.fab-group')) el.scrollIntoView({ block: 'center' });
        const b = el.getBoundingClientRect(); return b.width && b.height ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; })()`);
      if (!r) throw new Error('nothing to press at ' + sel);
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await sleep(60);
    };
    const open = async (path, query) => {
      current = path;
      await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/${path}?${query}` });
      if (!(await waitFor(`document.readyState === 'complete' && typeof ensurePlayer === 'function' && !!window.__jp`, 15000))) throw new Error(path + ' did not load');
      await sleep(150);
      if (path === PAGE) await js(`__jp.fill(${JSON.stringify(files.map(f => ({ id: f.id, url: f.url, sec: f.sec })))})`);
      await js(`__jp.slow = ${PIECE_MS}; true`);
    };
    const S = {
      box: `document.getElementById('playalong-frame')`,
      a: `document.querySelector('#playalong-frame audio')`,
      boxLine: `((document.querySelector('#playalong-frame .sf-line') || {}).textContent || '')`,
      fabLine: `((document.querySelector('#jp-sf-float .sf-line') || {}).textContent || '')`,
    };
    const st = () => js(`(() => { const a = ${S.a}, b = document.querySelector('.jp-sf-play');
      return { src: a ? a.getAttribute('src') : null, paused: a ? a.paused : null, ct: a ? a.currentTime : null, hidden: a ? a.hidden : null,
        btn: b ? !b.hidden && !!b.getClientRects().length : null, box: ${S.boxLine}, fab: ${S.fabLine}, boxOpen: !${S.box}.hidden,
        reads: __jp.songReads, pieces: Object.assign({}, __jp.pieces), usage: __jp.usage(), srcs: __jp.srcs.length, playing: __jp.playing.length, osc: __jp.osc.length }; })()`);
    const blobOf = k => js(`songFileSrc('private:' + ${JSON.stringify(byK[k].id)})`);
    const nPieces = k => Math.ceil(STANDINS[byK[k].url].length / PIECE);
    const cost = k => Math.ceil(STANDINS[byK[k].url].length * 4 / 3);
    /* A Journey page's own sign-in line (journey.sfSignIn): it has no sign-in button, so it points to the class site. */
    const EN = { signIn: 'Sign in on the class site to hear this song.', loading: /^Loading the song… (\d+)%$/ };
    const ES_SIGNIN = 'Inicia sesión en el sitio de la clase para escuchar esta canción.';
    /* A keyboard press: Enter on the element, focused first (a button's click then has detail 0). */
    const pressKey = async sel => {
      if (!(await js(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.focus(); return document.activeElement === el; })()`))) throw new Error('nothing to focus at ' + sel);
      for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
      await sleep(60);
    };
    const focusIs = () => js(`(() => { const f = document.activeElement; return !f || f === document.body ? 'body' : f.matches('#playalong-frame .sf-line') ? 'line' : f.matches('#playalong-frame audio') ? 'player' : f.matches('.jp-sf-play') ? 'button' : f.tagName.toLowerCase() + (f.id ? '#' + f.id : ''); })()`);
    const waitPlaying = async (k, ms = 12000) => {
      const ok = await waitFor(`(() => { const a = ${S.a}; return !!a && !a.paused && a.currentTime > 0.2 && a.getAttribute('src') === songFileSrc('private:' + ${JSON.stringify(byK[k].id)}) && /^blob:/.test(a.getAttribute('src')); })()`, ms);
      return ok;
    };
    /* Sample the line every 50 ms while it says Loading; the percentages seen. */
    const watchLoading = async (expr, ms = 10000) => {
      const seen = [];
      for (let t = 0; t < ms; t += 50) { const s = await js(expr); const m = EN.loading.exec(s); if (m) seen.push(+m[1]); else if (seen.length) break; await sleep(50); }
      return seen;
    };

    /* ═══ 1. signed out ═══ */
    console.log('== signed out');
    await open(PAGE, 'user=none');
    await press('.playalong-btn');
    await waitFor(`${S.boxLine} !== ''`, 4000);
    let s = await st();
    check('signed out: opening the box shows the sign-in line in the box, with no src and nothing read', s.box === EN.signIn && s.src === null && s.reads === 0, JSON.stringify(s));
    check('…the greyed player is hidden and the box\'s own ▶ stands in its place', s.hidden === true && s.btn === true, JSON.stringify(s));
    await shot('jp-signin-box');
    await js(`${S.box}.querySelector('.sf-line').textContent = ''; true`);
    await press('.jp-sf-play');
    await waitFor(`${S.boxLine} !== ''`, 4000);
    s = await st();
    check('signed out: the box\'s ▶ answers too (the sign-in line again), nothing read', s.box === EN.signIn && s.reads === 0, JSON.stringify(s));
    await js(`window.scrollTo(0, 900); true`); await sleep(150);                // the box out of view (on screen, its line is in the box: R2-3)
    await press('#fab-track');
    await waitFor(`${S.fabLine} !== ''`, 4000);
    s = await st();
    check('signed out: the floating pill, the box scrolled away, shows the sign-in line in the bubble beside it (the box\'s line cleared)', s.fab === EN.signIn && s.box === '' && s.reads === 0, JSON.stringify(s));
    await shot('jp-signin-pill');
    await js(`window.scrollTo(0, 0); true`);
    await js(`__jp.setUser('a'); true`); await sleep(400);
    s = await st();
    check('signing in clears both stale lines and starts nothing (no src, nothing read)', s.box === '' && s.fab === '' && s.src === null && s.paused && s.reads === 0, JSON.stringify(s));

    /* ═══ 2. signed in: loading, then playing ═══ */
    console.log('== signed in: the load, then the song');
    await press('.jp-sf-play');
    const pcts = await watchLoading(S.boxLine);
    s = await st();
    check(`the box's ▶: "Loading the song… N%" rises (${pcts.filter((v, i, x) => x.indexOf(v) === i).join(', ')}%)`, pcts.length > 3 && pcts.some(v => v > 0 && v < 99) && pcts.every((v, i) => !i || v >= pcts[i - 1]), JSON.stringify(pcts));
    check('…then the Guitar (full) tier plays from its blob: copy, the line gone, the player back', await waitPlaying('audio-full') && (await st()).box === '' && (await st()).hidden === false && (await st()).btn === false, JSON.stringify(await st()));
    s = await st();
    check('…the month\'s count rose by its cost (bytes × 4/3) and each piece was read once', s.usage === cost('audio-full') && s.pieces[byK['audio-full'].id] === nPieces('audio-full'), `${s.usage} vs ${cost('audio-full')}, ${JSON.stringify(s.pieces)}`);
    await shot('jp-playing');

    /* A loading shot: the next tier, caught mid-load. */
    await sleep(1200);
    const t0 = (await st()).ct;
    const srcs0 = (await st()).srcs;
    await press('.playalong-frame .metronome-toggle[aria-pressed="true"]');   // Guitar on -> off: the rhythm-down tier
    await sleep(250);
    s = await st();
    check('Guitar mid-play, the new tier not loaded: the old file stops, no src, the loading line shows', s.paused && s.src === null && EN.loading.test(s.box), JSON.stringify(s));
    await shot('jp-loading');
    check('…then the rhythm-down tier plays from the same second (Guitar keeps the time)', await waitPlaying('audio') && Math.abs((await st()).ct - t0) < 4.5, `${t0} -> ${(await st()).ct}`);
    s = await st();
    const srcSet1 = (await js(`__jp.srcs.slice(${srcs0}).map(x => x.src)`));
    check('…and only that file was put in the player', srcSet1.length === 1 && srcSet1[0] === await blobOf('audio'), JSON.stringify(srcSet1));

    /* Slow, then Guitar, both mid-load: only the last tier ever gets a src; the cancelled one stops reading pieces. */
    await sleep(1000);
    const t1 = (await st()).ct, srcs1 = (await st()).srcs;
    const slowSel = `.playalong-frame .metronome-toggle:first-child`;
    await press(slowSel);                                                     // Slow on: slow rhythm-down (not loaded)
    await sleep(500);
    const midSlow = await st();
    await press('.playalong-frame .metronome-toggle:nth-of-type(3)');        // Guitar on: slow full (not loaded)
    const ok2 = await waitPlaying('audio-slow-full');
    s = await st();
    const srcSet2 = await js(`__jp.srcs.slice(${srcs1}).map(x => x.src)`);
    check('Slow then Guitar, both mid-load: only the slow full tier ever gets a src, and it plays', ok2 && srcSet2.length === 1 && srcSet2[0] === await blobOf('audio-slow-full') && EN.loading.test(midSlow.box), JSON.stringify(srcSet2));
    check(`…from the rescaled place (${t1.toFixed(1)} s × 115/105 ≈ ${(t1 * 115 / 105).toFixed(1)} s; plays at ${s.ct.toFixed(1)} s)`, s.ct > t1 * 115 / 105 - 1 && s.ct < t1 * 115 / 105 + 5, String(s.ct));
    await sleep(PIECE_MS * 3);
    s = await st();
    check(`…the cancelled slow rhythm-down load stopped reading (${s.pieces[byK['audio-slow'].id]} of ${nPieces('audio-slow')} pieces) and is not loaded`, s.pieces[byK['audio-slow'].id] < nPieces('audio-slow') && await js(`songFileNeedsLoad('private:' + ${JSON.stringify(byK['audio-slow'].id)})`), JSON.stringify(s.pieces));

    /* Close mid-load: Guitar off again -> the slow rhythm-down (not loaded) loads; close the box half way. */
    const slowPieces0 = (await st()).pieces[byK['audio-slow'].id];
    await press('.playalong-frame .metronome-toggle:nth-of-type(3)');
    await sleep(600);
    const before = await st();
    await press('.playalong-btn');                                            // close
    await sleep(100);
    s = await st();
    check('closing the box mid-load: the line goes at once, nothing plays', EN.loading.test(before.box) && s.box === '' && s.paused && !s.boxOpen, JSON.stringify({ before: before.box, s }));
    await sleep(PIECE_MS * (nPieces('audio-slow') + 3));
    s = await st();
    const readHere = s.pieces[byK['audio-slow'].id] - slowPieces0;
    check(`…and nothing starts after the load time; that load stopped (${readHere} of ${nPieces('audio-slow')} pieces) and the file is not loaded`, s.paused && s.src === null && s.playing === before.playing && readHere < nPieces('audio-slow') && await js(`songFileNeedsLoad('private:' + ${JSON.stringify(byK['audio-slow'].id)})`), JSON.stringify(s));
    await press('.playalong-btn');                                            // reopen
    await sleep(200);
    check('the reopen asks again (the loading line) and then plays that tier', EN.loading.test((await st()).box) && await waitPlaying('audio-slow'), JSON.stringify(await st()));

    /* ═══ 3. the device copy ═══ */
    console.log('== a new page: the device copy');
    await open(PAGE, 'user=a');
    await press('.playalong-btn');
    check('a new page plays from the device copy (IndexedDB): no piece read, nothing counted', await waitPlaying('audio-full') && (await st()).pieces[byK['audio-full'].id] === 0 && (await st()).usage === 0, JSON.stringify(await st()));
    for (const [k, sel] of [['audio', '.playalong-frame .metronome-toggle:nth-of-type(3)'], ['audio-slow', slowSel], ['audio-slow-full', '.playalong-frame .metronome-toggle:nth-of-type(3)']]) {
      await press(sel); await waitPlaying(k);
    }
    s = await st();
    check('…all four tiers from the device: 0 pieces read in this page', Object.values(s.pieces).every(n => n === 0) && s.usage === 0, JSON.stringify(s.pieces));
    await press('.playalong-btn'); await sleep(200);
    const srcs3 = (await st()).srcs;
    await press('.playalong-btn');
    await sleep(150);
    check('close and reopen in the same page: it plays at once, no loading line, no new src', !EN.loading.test((await st()).box) && await waitPlaying('audio-slow-full', 3000) && (await st()).srcs === srcs3, JSON.stringify(await st()));

    /* ═══ 4. the pill, a switch while paused, the stops ═══ */
    console.log('== the pill, a switch while paused, the stops');
    await open(PAGE, 'user=a');
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await js(`window.scrollTo(0, 900); true`);
    await press('#fab-track');
    await sleep(500);
    s = await st();
    check('the pill with the box shut: the bubble beside it says Loading, the box stays shut', EN.loading.test(s.fab) && !s.boxOpen && s.paused, JSON.stringify(s));
    await shot('jp-loading-pill');
    check('…then it plays, the bubble cleared', await waitPlaying('audio-full') && (await st()).fab === '', JSON.stringify(await st()));
    await press('#fab-track'); await sleep(200);
    check('the pill again: paused', (await st()).paused);
    await js(`window.scrollTo(0, 0); true`);
    await press('.playalong-btn'); await sleep(300);
    s = await st();
    check('opening the box after the pill\'s pause does not start it (as before)', s.paused && s.boxOpen && s.hidden === false, JSON.stringify(s));
    const r4 = (await st()).reads;
    await press(slowSel); await sleep(PIECE_MS * 3);
    s = await st();
    check('Slow while paused, its file not loaded: no download starts; the ▶ stands in for the player', s.reads === r4 && s.src === null && s.btn && s.hidden, JSON.stringify(s));
    await js(`window.scrollTo(0, 900); true`);
    await press('#fab-track'); await sleep(500);
    const midPill = await st();
    await press('#fab-track'); await sleep(100);
    s = await st();
    check('the pill mid-load stops the wait: the bubble clears at once', EN.loading.test(midPill.fab) && s.fab === '' && s.paused, JSON.stringify({ midPill: midPill.fab, s }));
    await sleep(PIECE_MS * (nPieces('audio-slow-full') + 3));
    s = await st();
    check('…and nothing starts later', s.paused && s.src === null && s.playing === midPill.playing, JSON.stringify(s));
    await js(`window.scrollTo(0, 0); true`);

    /* The tuner (fab-tools.js calls stopJourneyAudio) mid-load. */
    await press('.jp-sf-play'); await sleep(500);
    const midT = await st();
    await press('#fab-tuner'); await sleep(150);
    s = await st();
    check('the tuner opening mid-load (stopJourneyAudio): the line clears, the wait is cancelled', EN.loading.test(midT.box) && s.box === '' && s.paused, JSON.stringify({ mid: midT.box, s }));
    await sleep(PIECE_MS * (nPieces('audio-slow-full') + 3));
    check('…and nothing starts later', (await st()).playing === midT.playing && (await st()).src === null, JSON.stringify(await st()));
    await press('#fab-tuner'); await sleep(200);

    /* A language switch mid-load: the line turns Spanish, one start only. */
    await press('.jp-sf-play'); await sleep(400);
    const srcs4 = (await st()).srcs, pl4 = (await st()).playing;
    await press('#btn-translate'); await sleep(150);
    const es = await js(S.boxLine);
    await shot('jp-loading-es');
    check(`a language switch mid-load: the line turns Spanish ("${es}")`, /^Cargando la canción… \d+%$/.test(es), es);
    check('…the load goes on and the song starts once', await waitPlaying('audio-slow-full') && (await js(`__jp.srcs.slice(${srcs4}).length`)) === 1 && (await st()).playing === pl4 + 1, JSON.stringify(await st()));
    await press('#btn-translate'); await sleep(150);

    /* A different student signs in mid-load (a shared Chromebook): cancelled; their own press then plays. */
    const notLoaded = 'audio-slow';                                            // never pressed in this page
    await press('.playalong-frame .metronome-toggle:nth-of-type(3)'); await sleep(500);   // Guitar off, mid-play: the slow rhythm-down loads
    const midB = await st();
    await js(`__jp.setUser('b'); true`); await sleep(100);
    s = await st();
    check('another student signs in mid-load: the line clears at once, nothing plays', EN.loading.test(midB.box) && s.box === '' && s.paused && s.src === null, JSON.stringify({ mid: midB.box, s }));
    const pb = notLoaded ? s.pieces[byK[notLoaded].id] : -1;
    await sleep(PIECE_MS * 6);
    s = await st();
    check(`…nothing starts for them; the load stopped (${notLoaded}: ${notLoaded ? s.pieces[byK[notLoaded].id] : '?'} of ${notLoaded ? nPieces(notLoaded) : '?'} pieces)`, !!notLoaded && s.paused && s.src === null && s.playing === midB.playing && s.pieces[byK[notLoaded].id] <= pb + 1 && s.pieces[byK[notLoaded].id] < nPieces(notLoaded), JSON.stringify(s));
    await press('.jp-sf-play'); await sleep(200);
    const host = await js(`window.SONG_FILE_HOST.user() && window.SONG_FILE_HOST.user().uid`);
    check(`…their own press loads it under their sign-in (${host}) and plays`, host === 'made-up-b' && await waitPlaying(notLoaded || 'audio'), JSON.stringify(await st()));

    /* A sign-out mid-play: the private song stops; a press says sign in. */
    await js(`__jp.setUser(null); true`); await sleep(200);
    s = await st();
    check('a sign-out mid-play stops the private song: paused, no src, the ▶ in its place', s.paused && s.src === null && s.btn, JSON.stringify(s));
    await press('.jp-sf-play'); await waitFor(`${S.boxLine} !== ''`, 4000);
    check('…a press then shows the sign-in line', (await st()).box === EN.signIn, (await st()).box);

    /* pagehide mid-load. */
    await js(`__jp.setUser('a'); true`); await sleep(300);
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn'); await sleep(400);
    const midH = await st();
    await js(`window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); true`); await sleep(100);
    s = await st();
    check('pagehide mid-load: the line clears, the wait is cancelled', EN.loading.test(midH.box) && s.box === '', JSON.stringify({ mid: midH.box, s }));
    await sleep(PIECE_MS * (nPieces('audio-full') + 3));
    check('…and nothing starts later', (await st()).paused && (await st()).playing === midH.playing, JSON.stringify(await st()));

    /* ═══ 4b. a stop mid tier-load takes back the switch's play (review A R1-1: R1, R1b, R2) ═══ */
    console.log('== a stop mid tier-load, then a Slow or Guitar press');
    const gtrSel = '.playalong-frame .metronome-toggle:nth-of-type(3)';
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn');
    check('R1 setup: the box plays the full tier', await waitPlaying('audio-full'), JSON.stringify(await st()));
    await sleep(800);
    await press(gtrSel); await sleep(500);                                    // Guitar off: the rhythm-down tier loads
    const midR1 = await st();
    await press('#fab-track'); await sleep(200);                              // the pill: stop
    s = await st();
    check('R1 the pill mid tier-load: paused, the line gone', EN.loading.test(midR1.box) && s.paused && s.box === '', JSON.stringify({ mid: midR1.box, s }));
    const plR1 = s.playing;
    await press(gtrSel); await sleep(2000);                                   // Guitar on: back to the loaded full tier
    s = await st();
    check('R1 …then Guitar back to the loaded tier does NOT start the song', s.paused && s.playing === plR1, JSON.stringify(s));
    /* R1b: play the full tier again, Guitar off (rhythm-down loads), the pill, then Slow (a tier never loaded). */
    await press('#fab-track');
    check('R1b setup: the pill plays the full tier again', await waitPlaying('audio-full', 4000), JSON.stringify(await st()));
    await press(gtrSel); await sleep(500);
    const midR1b = await st();
    await press('#fab-track'); await sleep(200);
    const r1b = await st();
    await press(slowSel); await sleep(PIECE_MS * 4);                          // Slow on: the slow rhythm-down, not loaded
    s = await st();
    check('R1b after a stop mid tier-load, Slow starts no download and counts nothing', EN.loading.test(midR1b.box) && r1b.paused && s.reads === r1b.reads && s.usage === r1b.usage && !EN.loading.test(s.box), JSON.stringify({ before: r1b, s }));
    await sleep(PIECE_MS * 14);
    s = await st();
    check('R1b …and nothing plays later', s.paused && s.playing === r1b.playing, JSON.stringify(s));
    /* R2: the tuner opens mid tier-load; a Guitar press while it is open. */
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn');
    await waitPlaying('audio-full');
    await press(gtrSel); await sleep(500);
    const midR2 = await st();
    await press('#fab-tuner'); await sleep(200);
    s = await st();
    const plR2 = s.playing;
    check('R2 the tuner opening mid tier-load: stopped, the line gone', EN.loading.test(midR2.box) && s.paused && s.box === '', JSON.stringify({ mid: midR2.box, s }));
    await press(gtrSel); await sleep(2000);
    s = await st();
    check('R2 …a Guitar press with the tuner open does not start the song under it', s.paused && s.playing === plR2, JSON.stringify(s));
    await press('#fab-tuner'); await sleep(200);

    /* ═══ 4c. the sign-in line, the bubble, the keyboard (review A R1-2, R1-3, R1-4) ═══ */
    console.log('== the sign-in line, the bubble, the keyboard');
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=none');
    await press('.playalong-btn');
    await waitFor(`${S.boxLine} !== ''`, 4000);
    check('R1-3 signed out: the line sends the student to the class site (this page has no sign-in button)', (await st()).box === EN.signIn, (await st()).box);
    await press('#btn-translate'); await sleep(150);
    const esIn = await js(S.boxLine);
    check(`R1-3 …in Spanish too ("${esIn}")`, esIn === ES_SIGNIN, esIn);
    await press('#btn-translate'); await sleep(150);
    await js(`window.scrollTo(0, 900); true`);
    await press('#fab-track');
    await waitFor(`${S.fabLine} !== ''`, 4000);
    const fab0 = await js(S.fabLine);
    await sleep(8600);
    const fab1 = await js(S.fabLine);
    check('R1-2 the bubble\'s sign-in line beside the pill goes by itself after about 8 s', fab0 === EN.signIn && fab1 === '', JSON.stringify({ fab0, fab1 }));
    await press('#fab-track');
    await waitFor(`${S.fabLine} !== ''`, 4000);
    const fab2 = await js(S.fabLine);
    await js(`window.scrollTo(0, 0); true`);
    await press('.playalong-btn'); await sleep(150);                          // the box closes
    check('R1-2 …and at once when the box opens or closes', fab2 === EN.signIn && (await js(S.fabLine)) === '', JSON.stringify({ fab2, now: await js(S.fabLine) }));
    await press('.playalong-btn'); await sleep(300);                          // open again (signed out: the line, no load)
    await js(`__jp.setUser('a'); true`); await sleep(400);
    s = await st();
    const kbBefore = s.btn;
    await pressKey('.jp-sf-play'); await sleep(300);
    const kbMid = await focusIs(), lineMid = await js(S.boxLine);
    check(`R1-4 the box's ▶ pressed with Enter hides itself while it loads; the keyboard lands on the line (${kbMid}), not the page`, kbBefore === true && kbMid === 'line' && EN.loading.test(lineMid), JSON.stringify({ kbBefore, kbMid, lineMid }));
    const kbPlay = await waitPlaying('audio-full');
    const kbEnd = await focusIs();
    check(`R1-4 …and on the player once the song plays (${kbEnd})`, kbPlay && kbEnd === 'player', kbEnd);
    check('R2 the player offers no Download in Chrome\'s own menu (controlslist="nodownload")', await js(`(() => { const a = ${S.a}; return a.getAttribute('controlslist') === 'nodownload' && a.controlsList.contains('nodownload'); })()`));

    /* ═══ 4d. review A2 round 2: R2-1, R2-3, the reload line ═══ */
    console.log('== review A2 round 2');
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn'); await sleep(300);                          // the first open loads...
    await press('#fab-track'); await sleep(150);                              // ...and the pill stops it
    await pressKey('.jp-sf-play'); await sleep(300);                          // Enter on the box's ▶: focus on the line
    const kb2 = await focusIs();
    await js(`document.querySelectorAll('.layer-head')[3].focus(); true`); await sleep(200);   // the student moves on
    const onLayer = `document.activeElement === document.querySelectorAll('.layer-head')[3] ? 'layer-head' : 'elsewhere'`;
    /* Where the student is: the focused Layer's place on the screen (the box above it changes height as the song
       arrives, and Chrome's scroll anchoring moves scrollY to keep the Layer in place). */
    const layerTop = `Math.round(document.querySelectorAll('.layer-head')[3].getBoundingClientRect().top)`;
    const kbAway = await js(onLayer), yAway = await js(layerTop), sAway = await js('window.scrollY');
    const kbPlay2 = await waitPlaying('audio-full');
    const kbAfter = await js(onLayer) === 'layer-head' ? 'layer-head' : await focusIs(), yAfter = await js(layerTop);
    check(`R2-1 Enter on ▶, then the student moves on (${kbAway}, at y=${yAway} on screen): the song arrives and focus and place stay (${kbAfter}, y=${yAfter})`,
      kb2 === 'line' && kbAway === 'layer-head' && kbPlay2 && kbAfter === kbAway && Math.abs(yAfter - yAway) < 2 && sAway > 300, JSON.stringify({ kb2, kbAway, yAway, sAway, kbAfter, yAfter }));
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn'); await sleep(300);
    await press('#fab-track'); await sleep(150);                              // stop the first open's load: the box is open and idle
    const pl23 = (await st()).playing;
    await js(`window.scrollTo(0, 0); true`);
    await press('#fab-track'); await sleep(400);                              // the pill, the box open and on screen
    s = await st();
    check('R2-3 the pill with the box open and on screen: the loading line is in the box, the bubble empty', s.boxOpen && EN.loading.test(s.box) && s.fab === '', JSON.stringify(s));
    check('R2-3 …then it plays, once', await waitPlaying('audio-full') && (await st()).playing === pl23 + 1, JSON.stringify(await st()));
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await js(`window.scrollTo(0, 900); true`);
    await press('#fab-track'); await sleep(400);                              // the pill, the box shut: the bubble loads
    const mid7 = await st();
    await js(`window.scrollTo(0, 0); true`);
    await press('.playalong-btn'); await sleep(200);                          // the box opens mid-load
    s = await st();
    check('R2-3 the box opened during the pill\'s load: the line moves into the box, the bubble empty', EN.loading.test(mid7.fab) && !mid7.boxOpen && s.boxOpen && EN.loading.test(s.box) && s.fab === '', JSON.stringify({ mid: mid7.fab, s }));
    const ok7 = await waitPlaying('audio-full');
    s = await st();
    check(`R2-3 …the load went on (each piece read once: ${s.pieces[byK['audio-full'].id]} of ${nPieces('audio-full')}) and it plays once`, ok7 && s.pieces[byK['audio-full'].id] === nPieces('audio-full') && s.playing === mid7.playing + 1, JSON.stringify(s));
    await open(PAGE, 'user=a&nofb=1');
    await press('.playalong-btn');
    await waitFor(`${S.boxLine} !== ''`, 4000);
    const rl = (await st()).box;
    await press('#btn-translate'); await sleep(150);
    const rlEs = await js(S.boxLine);
    await press('#btn-translate'); await sleep(150);
    check(`the Firebase scripts never loaded: the line says to reload the page ("${rl}" / "${rlEs}"), nothing read`,
      rl === 'This song didn’t load. Check the internet connection, then reload the page.' && rlEs === 'Esta canción no se cargó. Revisa la conexión a internet y luego actualiza la página.' && (await st()).reads === 0 && (await st()).src === null, JSON.stringify({ rl, rlEs }));

    /* ═══ 5. the click ═══ */
    console.log('== the click');
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a');
    await press('.playalong-btn'); await sleep(100);
    await press('.playalong-frame .metronome-toggle:nth-of-type(2)');          // Metronome on, while the song loads
    await sleep(PIECE_MS * 2);
    check('Metronome on while the song loads: no click yet', (await st()).osc === 0 && EN.loading.test((await st()).box), JSON.stringify(await st()));
    await waitPlaying('audio-full');
    await sleep(4000);
    let osc = await js(`__jp.osc`);
    const pl = await js(`__jp.playing.filter(p => /^blob:/.test(p.src || '')).map(p => p.at)`);
    check(`…clicks once it plays (${osc.length} in 4 s), each made while the player was playing a loaded file`, osc.length >= 4 && osc.every(o => o.paused === false && o.rs >= 3 && /^blob:/.test(o.src || '') && o.at >= pl[0]), JSON.stringify(osc.slice(0, 3)));
    const o1 = osc.length;
    await press(slowSel); await sleep(PIECE_MS * 2);
    s = await st();
    check('a switch mid-play to a tier still loading: no click while it loads', EN.loading.test(s.box) && s.osc === o1, JSON.stringify(s));
    await waitPlaying('audio-slow-full');
    await sleep(4000);
    osc = await js(`__jp.osc`);
    check(`…the click follows the new file once it plays (${osc.length - o1} more)`, osc.length - o1 >= 3 && osc.slice(o1).every(o => o.paused === false && o.src === osc[osc.length - 1].src), JSON.stringify(osc.slice(o1, o1 + 2)));

    /* ═══ 6. a press before sign-in has answered ═══ */
    console.log('== a press before sign-in has answered');
    await js(`songFilesClearDevice()`);
    await open(PAGE, 'user=a&authDelay=2500');
    await press('.playalong-btn'); await sleep(200);
    s = await st();
    check('a press while sign-in is still answering: "Loading the song… 0%", nothing read', s.box === 'Loading the song… 0%' && s.reads === 0, JSON.stringify(s));
    check('…then, once it answers, the song loads and plays', await waitPlaying('audio-full', 15000), JSON.stringify(await st()));
    await open(PAGE, 'user=none&authDelay=2000');
    await press('.playalong-btn'); await sleep(200);
    const pre = (await st()).box;
    await waitFor(`${S.boxLine} === ${JSON.stringify(EN.signIn)}`, 6000);
    check('…and signed out, the 0% line turns into the sign-in line', pre === 'Loading the song… 0%' && (await st()).box === EN.signIn, `${pre} -> ${(await st()).box}`);

    /* ═══ 7. a public page is unchanged ═══ */
    console.log('== a public page (the-cure)');
    await open(PUBLIC_PAGE, 'user=none');
    await press('.playalong-btn');
    const pubOk = await waitFor(`(() => { const a = ${S.a}; return !!a && !a.paused && a.currentTime > 0.2 && /^\\.\\.\\/audio\\//.test(a.getAttribute('src')); })()`, 12000);
    s = await st();
    check('the-cure, signed out: the box plays its public file as before; no line, no ▶ of its own', pubOk && s.box === '' && s.btn === null && s.hidden === false, JSON.stringify(s));
    const tp = s.ct;
    await press(slowSel);
    const pubSlow = await waitFor(`(() => { const a = ${S.a}; return !!a && !a.paused && a.currentTime > 0.2 && /120bpm/.test(a.getAttribute('src')); })()`, 12000);
    check('…Slow mid-play keeps playing, on the slow file, from the rescaled place', pubSlow && (await st()).ct > tp, JSON.stringify(await st()));
    await press('#fab-track'); await sleep(200);
    check('…the pill pauses it', (await st()).paused);

    const pageErrs = errs.filter(e => !/net::|Failed to fetch|NotAllowedError|AbortError|The play\(\) request|NotSupportedError/i.test(e || ''));
    check('no page error', !pageErrs.length, pageErrs.slice(0, 3).join(' | '));
  } catch (e) {
    check('the run finished (' + current + ')', false, e.message);
  } finally {
    if (wall && await wall.finish(0)) fails.push('the wall');
    try { proc.kill('SIGKILL'); } catch {}
    srv.close();
    try { rmSync(work, { recursive: true, force: true }); } catch {}
  }
  console.log(`\njourney-songfiles-loop: ${passes.length + fails.length} cases, ${fails.length} failed${shots.length ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fails.length ? 1 : 0;
}
process.exit(await main());
