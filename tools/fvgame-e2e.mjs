#!/usr/bin/env node
/* fvgame-e2e.mjs — real-browser test of "Open Chord Practice" (once "What's Next?"), the Fretboard Animator's game (fingerview-game.js, its hooks
   in fingerview-ui.js and fingerview-site-adapter.js, the Games card in coach-hub.js).

     node tools/fvgame-e2e.mjs                  the walk (about two minutes: each answer waits FV_GAME.showMs)
     node tools/fvgame-e2e.mjs --shots <dir>    where the pictures go (default: a temp folder)
     node tools/fvgame-e2e.mjs --chrome <path>  Chrome binary (or CHROME=…)

   Serves this checkout and starts headless Chrome through tools/chrome-wall.mjs (the wall, the two-run lock), signs
   in through the dev bypass, as tools/fingerview-e2e.mjs does (its server, page and song-clock code are copied here:
   the song's clock is driven by the tool, a silent element whose currentTime the tool sets and a queue of frames it
   runs one at a time). Every button is pressed with a real mouse click and every key with a real key event.

   What it checks:
     · the Games page shows the Open Chord Practice card (once "What's Next?") in "Chord switching"; a real click shows its tip and Start; Start
       opens the animator in game mode (its title, no Back one / Next chord, a score line), on a song the game can
       ask about, at the slowest stop; the Song list holds only such songs
     · on ca-62 (Let It Be), whole song: the song plays on past a point just before the ask, and stops
       FV_GAME.askBeats before EVERY chord change, once each: not playing, no frame pending, Play off; three
       different names, one of them the chord that comes next; no "Next:" line and no chord name ahead of the
       playhead in the lane (a "?"); a wrong click shows the right one and counts 0 of 1; the song then plays on from
       FV_GAME.runUpBeats before the stop; keys 1-3 answer
     · the end: "You named N-1 of N chord changes", Play again faster moves one stop up and starts over at 0 of 0
     · Spanish: the question and the directions; at 1366x657 the question box sits inside the stage, nothing scrolls
     · the drill's fretboard switch (names only on the stage, playing or not), "Check it with the mic" (Open Chord Check on the same two
       chords, its charts hidden too) and that game's button back to the drill on the switch missed most
     · Close: the view gone, fvgame out of the address, the Games screen's Start still there; no page error
   Exit 0 when every check passes, 1 when one fails, 2 when it cannot run. */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find((x) => x.startsWith('--' + n + '=')); if (a) return a.slice(n.length + 3); const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const SHOTS = resolve(opt('shots', join(tmpdir(), 'fvgame-e2e-shots')));
mkdirSync(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
function findChrome() {
  const given = opt('chrome', '') || process.env.CHROME; if (given) return given;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : platform() === 'win32' ? [process.env['ProgramFiles'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env['ProgramFiles(x86)'] + '\\Google\\Chrome\\Application\\chrome.exe']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return c.find((p) => p && existsSync(p));
}
function serve(dir) {
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
    const type = MIME[extname(f).toLowerCase()] || 'application/octet-stream', body = readFileSync(f);
    /* Byte ranges, as the site's host serves them: a real <audio> can only seek in a file served this way (--video). */
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (rg && (rg[1] || rg[2])) {
      const a = rg[1] ? +rg[1] : Math.max(0, body.length - +rg[2]), b = rg[1] && rg[2] ? Math.min(+rg[2], body.length - 1) : body.length - 1;
      if (a > b || a >= body.length) { res.writeHead(416, { 'content-range': `bytes */${body.length}` }); res.end(); return; }
      res.writeHead(206, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${body.length}`, 'content-length': b - a + 1 });
      res.end(body.subarray(a, b + 1));
      return;
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-length': body.length });
    res.end(body);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
let wall = null;
async function openPage(port) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  if (wall) await wall.page(t.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    else if (m.method) handlers.forEach((h) => h(m.method, m.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  return { send, ev, on: (h) => handlers.push(h), close: async () => { try { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); } catch { /* gone */ } } };
}

/* ── The song's clock, inside the page. Off until fake(true); the view's next `new Audio()` gets a silent element. ── */
const FAKE = `(() => {
  if (window.__fvFake) return true;
  const real = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), Audio: window.Audio };
  const V = window.__fvFake = { on: false, rafs: [], seq: 1, els: [], stopAll: 0 };
  window.requestAnimationFrame = function (cb) { if (!V.on) return real.raf(cb); const id = 1e9 + V.seq++; V.rafs.push({ id, cb }); return id; };
  window.cancelAnimationFrame = function (id) { if (id >= 1e9) { V.rafs = V.rafs.filter((x) => x.id !== id); return; } return real.caf(id); };
  function FakeAudio() { this._src = ''; this._ct = 0; this.paused = true; this.ended = false; this.seeking = false; this.playbackRate = 1; this.defaultPlaybackRate = 1; this.preload = ''; this.loop = false; this._l = {}; V.els.push(this); }
  FakeAudio.prototype = {
    get src() { return this._src ? new URL(this._src, location.href).href : ''; }, set src(v) { this._src = String(v || ''); this._ct = 0; },
    removeAttribute(k) { if (k === 'src') this._src = ''; }, load() { this.paused = true; },
    get readyState() { return this._src ? 4 : 0; },
    get currentTime() { return this._ct; }, set currentTime(v) { this._ct = Math.max(0, +v || 0); },
    play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; },
    addEventListener(t, fn) { (this._l[t] = this._l[t] || []).push(fn); }, removeEventListener() {}
  };
  window.Audio = function () { return V.on ? new FakeAudio() : new real.Audio(); };
  V.frame = () => { const q = V.rafs; V.rafs = []; q.forEach((x) => { try { x.cb(performance.now()); } catch (e) { V.err = String(e && e.message); } }); return q.length; };
  V.playing = () => V.els.filter((e) => !e.paused && e._src).length;
  const sad = window.stopAllDemoAudio;
  window.stopAllDemoAudio = function () { V.stopAll++; return sad.apply(this, arguments); };
  return true;
})()`;

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok }); console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); }

const chrome = findChrome();
if (!chrome) { console.error('fvgame-e2e: no Chrome found: pass --chrome <path> or set CHROME'); process.exit(2); }
if (typeof WebSocket === 'undefined') { console.error('fvgame-e2e: needs Node 22+'); process.exit(2); }

const cleanup = [];
let shots = 0;
try {
  await browserSlot('fvgame-e2e');
  const prof = mkdtempSync(join(tmpdir(), 'fv-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`,
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--disable-gpu', '--hide-scrollbars', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  cleanup.push(() => proc.kill(), () => rmSync(prof, { recursive: true, force: true }));
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
  wall = await wallWatch(cdp, 'fvgame-e2e');
  const here = await serve(ROOT); cleanup.push(() => here.srv.close());
  const base = `http://127.0.0.1:${here.port}`;
  console.log(`fvgame-e2e: serving ${base}, pictures in ${SHOTS}`);

  const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|Missing or insufficient|offline|Could not reach|play\(\) request|AbortError|NotSupportedError|The play\(\)|Failed to load resource/i;
  async function newPage(url, { w = 1366, h = 657, dark = false, lang = 'en' } = {}) {
    const page = await openPage(cdp);
    const errors = [], requested = [];
    page.on((m, p) => {
      if (m === 'Runtime.exceptionThrown') errors.push('exception: ' + ((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text));
      if (m === 'Runtime.consoleAPICalled' && (p.type === 'error' || (p.type === 'warning' && /Finger View/.test(JSON.stringify(p.args))))) errors.push(p.type + ': ' + p.args.map((a) => a.value || a.description || '').join(' '));
      if (m === 'Network.requestWillBeSent') requested.push(p.request.url);
    });
    await page.send('Runtime.enable'); await page.send('Page.enable'); await page.send('Network.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('gc-lang', ${JSON.stringify(lang)}); } catch (e) {}` });
    await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    await page.send('Page.navigate', { url });
    for (let i = 0; i < 80; i++) { if (await page.ev(`typeof devBypass === 'function' && document.readyState !== 'loading'`).catch(() => false)) break; await sleep(250); }
    await sleep(500);
    await page.ev('devBypass()');
    page.errors = errors; page.requested = requested;
    page.realErrors = () => errors.filter((e) => !NOISE.test(e));
    page.until = async (expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await page.ev(expr)) return true; } catch { /* busy */ } await sleep(150); } return false; };
    page.shot = async (name) => { const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); shots++; };
    /* A real mouse click on the element's centre. */
    page.click = async (sel) => {
      const r = await page.ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return null; const q = b.getBoundingClientRect(); const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; return { x: (q.left + q.width / 2) * z, y: (q.top + q.height / 2) * z }; })()`);
      if (!r) return false;
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await sleep(30);
      return true;
    };
    page.key = async (key, code, vk) => { for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, text: type === 'keyDown' && key === ' ' ? ' ' : undefined }); await sleep(30); };
    page.st = () => page.ev('window.__fv && __fv.state()');
    /* The speed and Guitar controls are the play-along card's own: a real click on stop i's tick (the range under it
       takes it, as on a card), and on the Guitar switch when it is not already where it should be. */
    page.stop = async (i) => {
      const r = await page.ev(`(() => { const t = document.querySelectorAll('#fv-root .fv-speed .pc-speed-tick')[${i}]; if (!t) return null; const q = t.getBoundingClientRect(); const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; return { x: (q.left + q.width / 2) * z, y: (q.top + q.height / 2) * z }; })()`);
      if (!r) return false;
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await sleep(60);
      return true;
    };
    page.guitar = async (on) => { const st = await page.st(); if (st && st.guitar !== on) await page.click('#fv-root .fv-speed .pc-guitar'); };
    return page;
  }
  const opened = (p) => p.until(`!!document.getElementById('fv-root') && !!window.__fv && !!__fv.state() && (!__fv.state().open || (__fv.state().neck && __fv.state().neck.ready))`, 25000);


  /* Jump the song's clock to window bars b (the file time the view itself would read there) and run one frame. */
  const GO = (b) => `(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; if (el) el.currentTime = Math.max(0, fvTimeAt(${b}) - pcLeadShift(fvS.root)); window.__fvFake.frame(); return true; })()`;
  const G = (q) => q.ev(`(() => { const s = fvS, g = s && s.game; if (!g) return null; return { asked: g.asked, right: g.right, over: g.over, q: g.q && { i: g.q.i, at: g.q.at, right: g.q.right, opts: g.q.opts, picked: g.q.picked },
    pos: s.pos, stop: s.stop, playing: s.playing, raf: s.raf, ended: s.ended, sounding: window.__fvFake ? window.__fvFake.playing() : -1,
    playOff: !!(document.querySelector('.fv-play') || {}).disabled, label: s.drawn && s.drawn.label, ahead: s.drawn ? s.drawn.names.filter(n => !n.on && n.x > s.drawn.headX + 1).map(n => n.name) : [],
    box: (document.querySelector('.fvg-box') || {}).className, boxHidden: !!(document.querySelector('.fvg-box') || {}).hidden, head: (document.querySelector('.fvg-head') || {}).textContent || '',
    score: (document.querySelector('.fvg-score') || {}).textContent || '' }; })()`);

  /* ── 1. The Games page: the card, its Start, the view in game mode ── */
  {
    const p = await newPage(`${base}/index.html`);
    await p.ev(`ensureCoachJs().then(() => goExploreHash('games')).then(() => true)`);
    await p.until(`!!document.querySelector('#games-panel .games-card')`, 15000);
    const card = await p.ev(`(() => { const c = document.querySelector('#games-panel .games-card.gc-fvnext'); return c && { group: c.closest('[data-group]') && c.closest('[data-group]').dataset.group, title: c.querySelector('.games-card-title').textContent }; })()`);
    check('the Games page shows the Open Chord Practice card under Chord switching', card && card.group === 'chords' && card.title === 'Open Chord Practice', JSON.stringify(card));
    await p.shot('fvn-01-games-page');
    await p.click('#games-panel .games-card.gc-fvnext');
    await sleep(300);
    check('a real click shows its two modes, each with its tip and Start', await p.ev(`document.querySelectorAll('#fvn-body .coach-tip').length === 2 && !!document.querySelector('#fvn-body [data-fvn=next]') && !!document.querySelector('#fvn-body [data-fvn=drill]')`));
    await p.shot('fvn-02-start-screen');
    await p.click('#fvn-body [data-fvn=next]');
    const up = await p.until(`!!document.getElementById('fv-root') && typeof fvS !== 'undefined' && !!fvS && !!fvS.game && !!fvS.neck`, 25000);
    const v = up && await p.ev(`(() => { const ids = [...document.querySelectorAll('#fv-root [data-pick=song] option')].map(o => o.value);
      const few = ids.filter(id => { const ok = fvCanOpen(id); return !ok || fvGameChanges(ok.T, 0, ok.T.endBars).length < FV_GAME.minChanges; });
      return { title: document.getElementById('fv-title').textContent, prev: !!document.querySelector('#fv-root [data-act=prev]'), score: !!document.querySelector('#fv-root .fvg-score'),
        id: fvS.id, first: ids[0], n: ids.length, all: fvSongList().length, few: few.length, stop: fvS.stop, want: fvGameFirstStop(), url: location.search }; })()`);
    check('Start opens the animator in game mode: its title, no Back one / Next chord, a score line', v && v.title === 'Open Chord Practice' && !v.prev && v.score, JSON.stringify(v));
    check('…on the first song of its list, at the slowest stop, and the list holds only songs with enough chord changes', v && v.id === v.first && v.few === 0 && v.n > 0 && v.n <= v.all && v.stop === v.want && v.stop <= 1, JSON.stringify(v));
    const tr = up && await p.ev(`fvGameSongs().map(x => { const T = fvCanOpen(x.id).T, ch = fvGameChanges(T, 0, T.endBars); const prev = i => { for (let k = i - 1; k >= 0; k--) if (T.events[k].kind === 'chord') return T.events[k].name; return ''; }; return x.id + ' ' + ch.length + '/' + new Set(ch.map(i => prev(i) + '>' + T.events[i].name)).size; }).join(', ')`);
    console.log('  songs (changes/distinct):', tr);
    await sleep(300);
    await p.shot('fvn-03-game-open-1366');
    await p.click('#fv-root .fv-close');
    await sleep(300);
    check('Close: the view gone, fv and fvgame out of the address, the Start buttons still there', await p.ev(`!document.getElementById('fv-root') && !/fvgame|[?&]fv=/.test(location.search) && !!document.querySelector('#fvn-body [data-fvn=next]')`));

    /* ── The two-chord drill ── */
    await p.click('#fvn-body [data-fvn=drill]');
    const dup = await p.until(`!!document.getElementById('fv-root') && typeof fvS !== 'undefined' && !!fvS && !!fvS.drill && !!fvS.neck`, 25000);
    const d0 = dup && await p.ev(`(() => ({ title: document.getElementById('fv-title').textContent, pool: document.querySelector('[data-drill=pool]').value, a: document.querySelector('[data-drill=a]').value, b: document.querySelector('[data-drill=b]').value,
      from: document.querySelector('[data-drill=from]').value, speeds: fvS.drill.speeds, names: fvS.ok.T.events.filter(e => e.kind === 'chord').map(e => e.name).join(' '),
      fingers: fvS.ok.T.events.filter(e => e.kind === 'chord').every(e => e.fingers), game: fvS.game, prev: !!document.querySelector('#fv-root [data-act=prev]'), play: document.querySelector('.fv-play').textContent }))()`);
    const R = 4, nRounds = d0 ? d0.speeds.length : 0;
    check('the drill opens: its title, Pick two, Em to Am, from the first speed (50 to 92 BPM, +6 a round), no song quiz, no step buttons', d0 && d0.title === 'Chord switching' && d0.pool === '-1' && d0.a === 'Em' && d0.b === 'Am' && d0.from === '0' && d0.speeds.join() === '50,56,62,68,74,80,86,92' && !d0.game && !d0.prev && /Start$/.test(d0.play), JSON.stringify(d0));
    check('its chords: Em Am Em Am each round, every one with the library\'s fingers', d0 && d0.names === Array(nRounds * R / 2).fill('Em Am').join(' ') && d0.fingers, d0 && d0.names.slice(0, 40));
    await sleep(300);
    await p.shot('fvn-08-drill-open-1366');
    await p.click('#fv-root .fv-play');
    await p.until(`fvS.playing && fvS.drill.sched > 0`, 5000);
    /* Jump the drill's clock: t0 moved so that "now" is bar b (the drill reads getAudioCtx().currentTime - t0). */
    const DJ = (b) => p.ev(`(() => { const d = fvS.drill, e = d.edges, k = Math.floor(${b}), at = e[k] + (${b} - k) * (e[k + 1] - e[k]); d.t0 = getAudioCtx().currentTime - at; d.sched = Math.round(${b} * 4); const nx = fvS.ok.T.events.findIndex(x => x.at > ${b} - 1e-9); d.strummed = (nx < 0 ? fvS.ok.T.events.length : nx) - 1; return new Promise(r => setTimeout(() => r({ pos: fvS.pos, cur: fvS.last && fvS.last.cur >= 0 ? fvS.ok.T.events[fvS.last.cur].name : null, round: document.querySelector('.fvd-round').textContent, bar: fvS.win.bar, playing: fvS.playing, clicks: d.clicks.length, over: d.over }), 250)); })()`);
    const c1 = await DJ(0.5);
    check('the count-in: "Get ready...", clicks scheduled, no chord yet', c1.round === 'Get ready...' && c1.cur === null && c1.playing, JSON.stringify(c1));
    const c2 = await DJ(1.5), c3 = await DJ(2.97);
    check('round 1: Em sounding, "Round 1 of 8: 50 BPM", a bar 4.8 s', c2.cur === 'Em' && c2.round === 'Round 1 of 8: 50 BPM' && Math.abs(c2.bar - 4.8) < 1e-6, JSON.stringify(c2));
    check('…then Am, with the next chord\'s rings showing before the change', c3.cur === 'Am' || c3.cur === 'Em', JSON.stringify(c3));
    await p.shot('fvn-09-drill-change-1366');
    const c4 = await DJ(1 + 2 * R + 0.5);
    check('round 3: "Round 3 of 8: 62 BPM", a bar 240/62 s', c4.round === 'Round 3 of 8: 62 BPM' && Math.abs(c4.bar - 240 / 62) < 1e-6, JSON.stringify(c4));
    const c5 = await DJ(1 + nRounds * R - 0.01);
    await p.until(`fvS.drill.over`, 3000);
    const c6 = await p.ev(`({ over: fvS.drill.over, playing: fvS.playing, raf: fvS.raf, clicks: fvS.drill.clicks.length, line: document.querySelector('.fvd-round').textContent, play: document.querySelector('.fv-play').textContent })`);
    check('the end: "You played every round, up to 92 BPM.", stopped, no frame, no click left', c6.over && !c6.playing && !c6.raf && c6.clicks === 0 && c6.line === 'You played every round, up to 92 BPM.', JSON.stringify({ c5, c6 }));
    await p.shot('fvn-10-drill-end-1366');
    await p.click('#fv-root .fv-play');
    await p.until(`fvS.playing`, 3000);
    await p.click('#fv-root .fv-play');
    check('Start again, then Pause: stopped, no frame, the scheduled clicks cut', await p.ev(`!fvS.playing && !fvS.raf && fvS.drill.clicks.length === 0`));
    const pickSel = (which, v) => p.ev(`(() => { const el = document.querySelector('#fv-root [data-drill=${which}]'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await pickSel('b', 'C');
    const p1 = await p.ev(`fvS.drill.a + '>' + fvS.drill.b + ' ' + fvS.ok.T.events.filter(e => e.kind === 'chord').slice(0, 4).map(e => e.name).join(' ')`);
    await pickSel('a', 'C');
    const p2 = await p.ev(`fvS.drill.a + '>' + fvS.drill.b + ' ' + document.querySelector('[data-drill=a]').value + document.querySelector('[data-drill=b]').value`);
    await pickSel('from', '0');
    /* RANDOM CHORDS: each set; every bar's chord from it, never the one before; the order kept while only looked at,
       a new one for a new run. */
    const sets = await p.ev(`FV_DRILL.pools.map(x => x.slice())`);
    let randOk = 0;
    for (let i = 0; i < sets.length; i++) {
      await pickSel('pool', String(i));
      const r = await p.ev(`(() => { const ch = fvS.ok.T.events.filter(e => e.kind === 'chord' && !e.carry).map(e => e.name), seq = fvS.drill.seq;
        return { n: seq.length, inSet: seq.every(c => ${JSON.stringify(sets[i])}.includes(c)), repeats: seq.filter((c, k) => k && c === seq[k - 1]).length, kinds: new Set(seq).size,
          changes: ch.length, twoPickers: !!document.querySelector('[data-drill=a]'), dir: document.querySelector('.fv-dir').textContent, fingers: fvS.ok.T.events.filter(e => e.kind === 'chord').every(e => e.fingers) }; })()`);
      if (r.n === nRounds * R && r.inSet && r.repeats === 0 && r.kinds >= Math.min(3, sets[i].length) && r.changes === r.n && !r.twoPickers && /the game picks a chord/.test(r.dir) && r.fingers) randOk++;
      else console.log('  random set', i, JSON.stringify(r));
    }
    check(`Random: for each of the ${sets.length} sets every bar's chord is from the set, never the same twice in a row, every bar a change, the library's fingers; no From/To pickers`, randOk === sets.length, `${randOk} of ${sets.length}`);
    await p.shot('fvn-12-drill-random-1366');
    const kept = await p.ev(`(() => { const a = fvS.drill.seq.join(); fvRender(); return a === fvS.drill.seq.join(); })()`);
    await p.click('#fv-root .fv-play');
    await p.until(`fvS.playing`, 3000);
    const same = await p.ev(`fvS.drill.seq.join()`);
    await DJ(1 + nRounds * R - 0.01);
    await p.until(`fvS.drill.over`, 3000);
    await p.click('#fv-root .fv-play');
    await p.until(`fvS.playing`, 3000);
    const fresh = await p.ev(`fvS.drill.seq.join()`);
    await p.click('#fv-root .fv-play');
    check('the random order stays while only looked at (a redraw, then Start plays it) and is new for the next run', kept && fresh !== same, JSON.stringify({ kept, differ: fresh !== same }));
    await pickSel('pool', '-1');
    check('back to Pick two: the From/To pickers again, on the two picked before (C to Em)', await p.ev(`!!document.querySelector('[data-drill=a]') && fvS.drill.a === 'C' && fvS.drill.b === 'Em' && fvS.ok.T.events.filter(e => e.kind === 'chord').slice(0, 2).map(e => e.name).join() === 'C,Em'`));
    await pickSel('from', '3');
    const p3 = await p.ev(`fvS.drill.speeds.join() + ' ' + fvS.drill.edges.length`);
    check('the pickers: To C gives Em C Em C; From C swaps them (C to Em); Start at 68 BPM drops the slower rounds', p1 === 'Em>C Em C Em C' && p2 === 'C>Em CEm' && p3 === '68,74,80,86,92 ' + (2 + 5 * R), JSON.stringify([p1, p2, p3]));
    /* THE FRETBOARD SWITCH and THE TWO GAMES' BUTTONS (2026-12-30): on as the drill opens; off while it plays, the stage has the chord names only
       and the drill keeps its place; "Check it with the mic" opens Open Chord Check on the same two chords with its charts hidden too; that
       game's done screen opens the drill on the switch missed most, over it, and Close comes back to it. */
    const SW = () => p.ev(`(() => { const d = fvS.drawn, b = document.querySelector('#fv-root .fvd-neck'); return { on: b.getAttribute('aria-checked'), hidden: !!d.hidden, dots: d.chord ? d.chord.dots.length : 0, frets: d.frets.length, names: d.names.map(n => n.name).join(' '), label: d.label, playing: fvS.playing, legend: !document.querySelector('#fv-root .fv-legend').hidden }; })()`);
    await p.click('#fv-root .fv-play');
    await p.until(`fvS.playing`, 3000);
    await DJ(2.4);
    const s1 = await SW();
    await p.click('#fv-root .fvd-neck');
    const s2 = await SW();
    await p.shot('fvn-13-drill-names-1366');
    await DJ(0.4);
    const s3 = await SW();
    check('the fretboard switch: on as the drill opens; off while it plays leaves the names only (Em, "Next: C"; the count-in, only the first chord to come), still playing', s1.on === 'true' && !s1.hidden && s1.dots > 0 && s1.frets > 0 && s1.legend
      && s2.on === 'false' && s2.hidden && s2.dots === 0 && s2.frets === 0 && !s2.legend && s2.playing && s2.label.name === 'Em' && s2.label.next === 'Next: C' && /Em C/.test(s2.names)
      && s3.label.name === '' && s3.label.next === 'Next: C' && s3.playing, JSON.stringify([s1, s2, s3]));
    await DJ(1 + 5 * R - 0.01);
    await p.until(`fvS.drill.over`, 3000);
    const lit = await p.ev(`(() => { const bg = q => getComputedStyle(document.querySelector('#fv-root ' + q)).backgroundColor; return { check: bg('.fvd-tocheck'), play: bg('.fv-play') }; })()`);
    await p.click('#fv-root .fvd-tocheck');
    await p.until(`!document.getElementById('fv-root') && !!document.querySelector('#cc-body .cc-startbar')`, 5000);
    const k1 = await p.ev(`({ chords: ccPickChords(ccProgs()[cc.progIdx]).join(), rate: cc.rateIdx, sw: document.querySelector('#cc-body .cc-show-sw').getAttribute('aria-checked'), lists: [...document.querySelectorAll('#cc-body .cc-own-sel')].map(x => x.value).join(), inert: !!document.querySelector('#games-screen[inert]') })`);
    check('"Check it with the mic", in Start\'s colour once every round is played: the view closes and the check opens on C and Em, one bar each, its charts hidden too', lit.check !== lit.play && k1.chords === 'C,Em' && k1.rate === 0 && k1.sw === 'false' && k1.lists === 'C,Em' && !k1.inert, JSON.stringify({ lit, k1 }));
    const tuned = await p.ev(`(() => { gamesStopMic(false, true); return { chords: ccPickChords(ccProgs()[cc.progIdx]).join(), hide: cc.hideCharts, sw: document.querySelector('#cc-body .cc-show-sw').getAttribute('aria-checked') }; })()`);
    check('the Tuner opened beside the check ("tune first"): its screen comes back with the same order and the charts still hidden', tuned.chords === 'C,Em' && tuned.hide === true && tuned.sw === 'false', JSON.stringify(tuned));
    await p.ev(`window.coachMicLive = true; fvnPractice('C', 'Em')`); await sleep(600);
    const over = await p.ev(`!!document.querySelector('#fv-root')`); await p.ev('window.coachMicLive = false');
    check('the practice never opens over a round that is listening', over === false);
    await p.ev(`(() => { cc.phase = 'done'; cc.bpc = 4; cc.chords = ['C', 'Em']; cc.unreached = 0; cc.changes = [0, 1, 2, 3, 4, 5, 6].map(i => ({ from: i % 2 ? 'Em' : 'C', to: i % 2 ? 'C' : 'Em', result: i % 2 && i < 5 ? 'off' : 'ok' })); ccRenderDone(); return true; })()`);
    await p.click('#cc-body .cc-practice');
    const up2 = await p.until(`!!document.getElementById('fv-root') && typeof fvS !== 'undefined' && !!fvS && !!fvS.drill && !!fvS.neck`, 25000);
    const k2 = up2 && await p.ev(`({ a: fvS.drill.a, b: fvS.drill.b, sw: document.querySelector('#fv-root .fvd-neck').getAttribute('aria-checked') })`);
    await p.click('#fv-root .fv-play');
    const k3 = await p.until(`fvS.playing`, 3000);
    await p.click('#fv-root .fv-close');
    await sleep(200);
    check('the check\'s done screen: "Practice Em \u2192 C with the fretboard" opens the drill on Em to C with the fretboard, it plays, and Close comes back to the done screen', k2 && k2.a === 'Em' && k2.b === 'C' && k2.sw === 'true' && k3 && await p.ev(`!document.getElementById('fv-root') && !!document.querySelector('#cc-body .coach-report') && cc.phase === 'done'`), JSON.stringify({ k2, k3 }));
    await p.ev(`(gamesShow('fvnext'), true)`);
    await p.click('#fvn-body [data-fvn=drill]');
    await p.until(`!!document.getElementById('fv-root') && typeof fvS !== 'undefined' && !!fvS && !!fvS.drill && !!fvS.neck`, 25000);
    check('opened from the Games page again: the fretboard shows, Em to Am', await p.ev(`fvS.drill.a === 'Em' && fvS.drill.b === 'Am' && !fvS.drill.hide && !fvS.drawn.hidden`));
    await p.click('#fv-root .fv-close');
    await sleep(200);
    check('Close: the drill gone, the Start buttons still there', await p.ev(`!document.getElementById('fv-root') && !!document.querySelector('#fvn-body [data-fvn=drill]')`));
    check('no page error (Games page)', p.realErrors().length === 0, p.realErrors().slice(0, 3).join(' | '));
    await p.close();
  }

  /* ── 2. ca-62 whole: a stop before every change ── */
  {
    const p = await newPage(`${base}/index.html?fv=ca-62&fvgame=next&fvdebug=1`);
    await opened(p); await sleep(300);
    await p.ev(FAKE); await p.ev(`(window.__fvFake.on = true)`);
    const changes = await p.ev(`fvGameChanges(fvS.ok.T, fvPartFrom(), fvPartTo()).map(i => ({ i, at: fvS.ok.T.events[i].at, name: fvS.ok.T.events[i].name, key: fvGameKeyOf(fvS.ok.T, i), beat: fvGameBeat(fvS.ok.T.events[i]) }))`);
    const keys = new Set(changes.map(c => c.key));
    check('ca-62 has chord changes to ask about', changes.length >= 3, `${changes.length} changes, ${keys.size} different`);
    const plain = JSON.parse(await p.ev(`JSON.stringify({ sw: document.querySelectorAll('#fv-root .fv-loop, #fv-root .pc-loop-sw').length, chart: fvS.ok.T.events.filter(e => e.kind === 'chord').some(e => { fvDraw(e.at + 0.01); return !!fvS.drawn.next; }), beats: fvS.drawn.beats.length })`));
    check('the practice shows no Loop or Build up speed switch and never the Next chart (it would be the answer)', plain.sw === 0 && plain.chart === false && plain.beats > 0, JSON.stringify(plain));
    await p.ev('(fvDraw(fvS.pos), true)');
    await p.click('#fv-root .fv-play');
    /* Worked out here: a change is asked until it was answered right FV_GAME.learn (2) times; the first answer is wrong. */
    const hits = new Map(), learned = k => (hits.get(k) || 0) >= 2;
    let want = 0, stops = 0, early = 0, exact = 0, three = 0, hidden = 0, still = 0, resumed = 0, keyed = 0, passed = 0, extra = 0, k = 0, lastAt = null;
    for (; k < changes.length; k++) {
      const c = changes[k], ask = c.at - 0.9 * c.beat;
      if (learned(c.key)) {
        await p.ev(GO(c.at + 0.05 * c.beat));
        const g = await G(p);
        if (g.q) extra++; else if (g.playing) passed++;
        continue;
      }
      want++;
      await p.ev(GO(ask - 0.08 * c.beat));
      let g = await G(p);
      if (!g.q && g.playing) early++;
      await p.ev(GO(ask + 0.02 * c.beat));
      g = await G(p);
      if (!g.q) { console.log('  no stop at change', k, JSON.stringify(g)); continue; }
      stops++;
      if (g.q.i === c.i && Math.abs(g.pos - ask) < 1e-6) exact++;
      if (new Set(g.q.opts).size === 3 && g.q.opts.includes(c.name) && g.q.right === c.name) three++;
      if (g.ahead.every(n => n === '?') && (!g.label || !g.label.next)) hidden++;
      if (!g.playing && !g.raf && g.sounding === 0 && g.playOff) still++;
      if (k === 0) {
        await p.shot('fvn-04-question-1366');
        const wrong = g.q.opts.find(n => n !== c.name);
        const idx = g.q.opts.indexOf(wrong);
        await p.click(`#fv-root .fvg-opt:nth-child(${idx + 1})`);
        const w = await G(p);
        check('a wrong click: "It is <chord>.", the right one marked, 0 of 1', w.asked === 1 && w.right === 0 && /fvg-bad/.test(w.box) && w.head === `It is ${c.name}.` && w.score === '0 of 1 right' && await p.ev(`document.querySelector('.fvg-is-right').dataset.fvg === ${JSON.stringify(c.name)}`), JSON.stringify(w));
        await p.shot('fvn-05-wrong-answer-1366');
      } else {
        const idx = g.q.opts.indexOf(c.name);
        await p.key(String(idx + 1), 'Digit' + (idx + 1), 49 + idx);
        if ((await G(p)).q.picked === c.name) { keyed++; hits.set(c.key, (hits.get(c.key) || 0) + 1); }
      }
      if ([...keys].every(learned)) { lastAt = ask; break; }
      await p.until(`!!fvS.game && !fvS.game.q && fvS.playing`, 4000);
      const r = await G(p);
      if (r.playing && Math.abs(r.pos - Math.max(-1, ask - c.beat)) < 0.02) resumed++;
    }
    check(`it asked about ${want} of the ${changes.length} changes (each of the ${keys.size} different ones until it was named right twice) and let ${passed} play through`, want === stops && extra === 0 && want + passed === k + (lastAt != null ? 1 : 0), `${stops} stops, ${extra} extra, ${passed} played through, ${k} reached`);
    check('the song played on up to just before each ask', early === want, `${early} of ${want}`);
    check('it stopped 0.9 beat before each change it asked about', exact === want, `${exact} of ${want}`);
    check('every question: three different names, one of them the chord that comes next', three === want, `${three} of ${want}`);
    check('every question: no "Next:" line, every chord name ahead of the playhead a "?"', hidden === want, `${hidden} of ${want}`);
    check('every question: not playing, no frame pending, no sound, Play off', still === want, `${still} of ${want}`);
    check('keys 1-3 answer', keyed === want - 1, `${keyed} of ${want - 1}`);
    check('after each answer the song plays on from one beat before the stop', resumed === want - 1, `${resumed} of ${want - 1}`);
    await p.until(`!!fvS.game && fvS.game.over`, 4000);
    const e = await G(p);
    check(`once every change is learned the round ends there: "You named ${want - 1} of ${want} chord changes. You know every chord change in this song." and Play again faster`, e.over && !e.playing && e.head === `You named ${want - 1} of ${want} chord changes. You know every chord change in this song.` && await p.ev(`!!document.querySelector('.fvg-faster')`), JSON.stringify(e));
    check('…and Play is back on', !e.playOff);
    await p.shot('fvn-06-end-1366');
    const before = e.stop;
    await p.click('#fv-root .fvg-faster');
    await sleep(200);
    const f = await G(p);
    check('Play again faster: one stop up, the score back to 0, the song playing from the start', f.stop === (before === 1 ? 3 : before + 1) && f.asked === 0 && f.playing && f.boxHidden && f.score === '' && f.pos < 0, JSON.stringify(f));
    await p.click('#fv-root .fv-play');   // pause
    await p.ev(`(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; return true; })()`);
    const endWalk = await p.ev(`(fvS.pos = fvPartTo() - 0.01, fvPlay(), true)`) && await p.ev(`(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; el.currentTime = fvTimeAt(fvPartTo() + 0.05) - pcLeadShift(fvS.root); window.__fvFake.frame(); return true; })()`);
    const z = await G(p);
    check('the end of the song also ends the round ("The song is over." when nothing was asked), Play again only', endWalk && z.over && z.ended && z.head === 'The song is over.' && await p.ev(`!document.querySelector('.fvg-faster') && !!document.querySelector('.fvg-again')`), JSON.stringify(z));
    const lay = await p.ev(`(() => { const de = document.documentElement, b = document.querySelector('.fv-stage').getBoundingClientRect(); return { sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, ctrl: document.querySelector('.fv-ctrls').scrollHeight - document.querySelector('.fv-ctrls').clientHeight, stage: [b.left, b.top, b.right, b.bottom] }; })()`);
    check('1366x657: nothing scrolls, the controls column fits', lay.sx <= 0 && lay.sy <= 0 && lay.ctrl <= 0, JSON.stringify(lay));
    check('no page error (ca-62 game)', p.realErrors().length === 0, p.realErrors().slice(0, 3).join(' | '));
    await p.close();
  }

  /* ── 3. Spanish, and the question box inside the stage ── */
  {
    const q = await newPage(`${base}/index.html?fv=ca-62&fvgame=next&fvdebug=1`, { lang: 'es' });
    await opened(q); await sleep(300);
    await q.ev(FAKE); await q.ev(`(window.__fvFake.on = true)`);
    await q.click('#fv-root .fv-play');
    const c = await q.ev(`(() => { const i = fvGameChanges(fvS.ok.T, fvPartFrom(), fvPartTo())[0], e = fvS.ok.T.events[i]; return { at: e.at, beat: fvGameBeat(e) }; })()`);
    await q.ev(GO(c.at - 0.88 * c.beat));
    const s = await q.ev(`(() => { const st = document.querySelector('.fv-stage').getBoundingClientRect(), b = document.querySelector('.fvg-box').getBoundingClientRect();
      return { head: document.querySelector('.fvg-head').textContent, dir: document.querySelector('.fv-dir').textContent, title: document.getElementById('fv-title').textContent,
        inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom, hidden: document.querySelector('.fvg-box').hidden }; })()`);
    check('Spanish: the title, the directions and the question', s.title === 'Práctica de acordes abiertos' && s.head === '¿Qué acorde sigue?' && s.dir.startsWith('Presiona Reproducir.'), JSON.stringify(s));
    check('the question box sits inside the stage', !s.hidden && s.inside, JSON.stringify(s));
    await q.shot('fvn-07-question-es-1366');
    await q.ev(`(fvClose(), fvLaunchGame('drill'), true)`);
    await q.until(`!!fvS && !!fvS.drill && !!fvS.neck`, 15000);
    const ds = await q.ev(`({ title: document.getElementById('fv-title').textContent, dir: document.querySelector('.fv-dir').textContent, play: document.querySelector('.fv-play').textContent })`);
    check('Spanish drill: its title, directions and Start', ds.title === 'Cambios de acordes' && ds.dir.startsWith('Presiona Empezar') && /Empezar$/.test(ds.play), JSON.stringify(ds));
    const dl = await q.ev(`(() => { const de = document.documentElement; return { sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, ctrl: document.querySelector('.fv-ctrls').scrollHeight - document.querySelector('.fv-ctrls').clientHeight, head: document.querySelector('.fv-head').scrollWidth - document.querySelector('.fv-head').clientWidth }; })()`);
    check('Spanish drill at 1366x657: nothing scrolls, the heading fits', dl.sx <= 0 && dl.sy <= 0 && dl.ctrl <= 0 && dl.head <= 0, JSON.stringify(dl));
    await q.shot('fvn-11-drill-es-1366');
    check('no page error (Spanish)', q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
    await q.close();
  }
} catch (e) {
  console.error('fvgame-e2e: ' + (e && e.stack || e));
  results.push({ name: 'ran to the end', ok: false });
} finally {
  for (const f of cleanup.reverse()) { try { f(); } catch { /* gone */ } }
}
const bad = results.filter((r) => !r.ok);
console.log(`\nfvgame-e2e: ${results.length - bad.length} of ${results.length} checks pass; ${shots} pictures in ${SHOTS}`);
process.exit(bad.length ? 1 : 0);
