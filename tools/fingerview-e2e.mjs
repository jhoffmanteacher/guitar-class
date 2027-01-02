#!/usr/bin/env node
/* fingerview-e2e.mjs — real-browser test of Finger View (fingerview-site-adapter.js, -core, -ui, fingerview.css).

     node tools/fingerview-e2e.mjs                  the whole walk (about a minute)
     node tools/fingerview-e2e.mjs --shots <dir>    where the pictures go (default: a temp folder)
     node tools/fingerview-e2e.mjs --chrome <path>  Chrome binary (or CHROME=…)
     node tools/fingerview-e2e.mjs --video          Save video (Part 3) instead, in real time (about 3 minutes): the
                                                    videos go in <shots>/videos/. Reads the files with ffmpeg and
                                                    ffprobe when they are installed (and says so when they are not)

   Serves this checkout, starts headless Chrome through tools/chrome-wall.mjs (the wall: no request may leave
   127.0.0.1; the two-run lock), signs in through the dev bypass (localhost only) as tools/trainer-e2e.mjs does, and
   opens  index.html?fv=ca-10&fvdebug=1  at 1366x657. Every control is pressed with a real mouse click (the
   DevTools protocol's Input events) and every key with a real key event. No Firebase, no student data.

   THE SONG'S CLOCK is driven by the tool, as tools/playalong-loop.mjs drives it: once the view is open, `new
   Audio()` gives an element with no sound whose currentTime the tool sets, and requestAnimationFrame callbacks
   wait in a queue the tool runs one frame at a time. The view's own path is untouched between them: the element's
   clock, pcLeadShift(), snipBarsAt(), the engine, the canvas. The expected answer at each moment is worked out
   HERE from the card's notes and the track's bar lines (R1-R4 of tools/fingerview-proof.mjs) plus the lead the
   site declares (PC_LEAD and SNIP_OUTPUT_LATENCY, times the stop's rate), never through the view's arithmetic.

   What it checks (the work order's Part 1 "Prove it"):
     · the site opened without fv= loads none of the on-demand files and shows no view
     · at 1366x657, English and Spanish: nothing scrolls either way, the stage is at least 960 px wide, every control
       is inside the screen, the smallest text on the stage is at least 14 px as shown; the canvas stays readable
     · at each of the 84 note starts (Normal): the gold disc's centre within 1 px of the angled neck's place for that
       string and fret under that frame's camera, and the pixel there is the disc's gold; the stage is not blank (at
       least GOLD_MIN gold pixels on the neck); the number on the playhead is that note's fret on that note's line;
       the six strings in the same order in the lane and on the neck; mid-glide the disc is lifted with a streak, and
       the streak is gone within FV_STREAK_FADE_SEC of landing
     · ca-62 half-way from F to C: finger 1 stays (green ring, "Finger 1 stays down."), fingers 2 and 3 lifted, moving
     · at each of the 84 note starts at each of the 4 speed stops (336): the picture shows the note HEARD then
     · Play calls stopAllDemoAudio(); Play does nothing while window.coachMicLive; each of the eight ways out (Pause,
       the end, Close, Esc, a hidden tab, pagehide, a language change, stopCardAudio()) leaves no song playing and no
       frame pending
     · with the view open over a play-along card the space bar does not start the card (and without it, it does)
     · the storage key lists are the same before the view opened and after it closed; no page error
     · after Close a reload does not reopen the view
     · at each of ca-62's 132 chord starts: the Next chart is the card's next chord, and one gold beat number, the
       card's beat, stands on the playhead
     · 4c: the view opens at the speed, section, Loop and Build the song's card is on (real clicks on the card); Build up
       speed climbs two rounds a speed to Normal; each round hands over to a second <audio> with one song sounding; every
       way out in the middle of a hand-over is silent; the arrows and Next go round the loop; in every song the Next
       chart covers no dot, ring or fret number; the open-string ring and X against the disc behind them (3:1)
   Pictures: the work order's list, English and Spanish, one in the dark palette, one at 2560x1300.
   --video (Part 3, the dev bypass is the teacher's account here): saves ca-10 whole at Normal and one ca-62 part
   (English and Spanish) for real, then checks each FILE: the type the browser chose, size and MB a minute, Chrome's
   <video> element plays it (its size, the length it shows, a skip), one picture and one sound track, the length,
   silence under the title card, the title card against the canvas's own, where the song sits in the file (its sound
   lined up against the song's own file), picture against sound (the frame where each step's playhead number turns
   the dot's colour, against that step's sound in the file: within 50 ms), and for ca-10 the dot at each note's place;
   Stop and discard, a hidden tab and stopCardAudio() leave no file and no sound; a student account (the same page
   with isGatePreviewer() answering false before the view opens) gets no button and never requests the file.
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
const SHOTS = resolve(opt('shots', join(tmpdir(), 'fv-e2e-shots')));
const VIDEO = args.includes('--video');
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
    getAttribute(k) { return k === 'src' && this._src ? this._src : null; }, removeAttribute(k) { if (k === 'src') this._src = ''; }, load() { this.paused = true; },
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
if (!chrome) { console.error('fingerview-e2e: no Chrome found: pass --chrome <path> or set CHROME'); process.exit(2); }
if (typeof WebSocket === 'undefined') { console.error('fingerview-e2e: needs Node 22+'); process.exit(2); }

const cleanup = [];
let shots = 0;
try {
  await browserSlot('fingerview-e2e');
  const prof = mkdtempSync(join(tmpdir(), 'fv-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`,
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--disable-gpu', '--hide-scrollbars', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  cleanup.push(() => proc.kill(), () => rmSync(prof, { recursive: true, force: true }));
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
  wall = await wallWatch(cdp, 'fingerview-e2e');
  const here = await serve(ROOT); cleanup.push(() => here.srv.close());
  const base = `http://127.0.0.1:${here.port}`;
  console.log(`fingerview-e2e: serving ${base}, pictures in ${SHOTS}`);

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

  /* ───── --video: Save video (Part 3), the teacher's account only. Real time: about 3 minutes. ───── */
  async function videoWalk() {
    const VID = join(SHOTS, 'videos');
    mkdirSync(VID, { recursive: true });
    const ff = spawnSync('ffprobe', ['-version']).status === 0 && spawnSync('ffmpeg', ['-version']).status === 0;
    if (!ff) console.log('  (no ffmpeg/ffprobe on this machine: the checks that read the file\'s frames and sound are skipped and said so)');
    const run = (cmd, a, max = 512 * 1024 * 1024) => { const r = spawnSync(cmd, a, { maxBuffer: max }); if (r.status !== 0) throw new Error(cmd + ' failed: ' + String(r.stderr).slice(0, 300)); return r.stdout; };
    const probe = (f) => JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=index,codec_type,codec_name,width,height:format=duration,format_name', '-of', 'json', f]).toString());
    const ptsOf = (f) => run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'csv=p=0', f]).toString().trim().split('\n').map(Number);
    const pcm = (f, ss) => { const b = run('ffmpeg', ['-v', 'error', ...(ss ? ['-ss', String(ss)] : []), '-i', f, '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-']); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
    const rms = (x, a, b) => { let s = 0, n = 0; for (let i = Math.max(0, Math.floor(a * 8000)); i < Math.min(x.length, Math.floor(b * 8000)); i++) { s += x[i] * x[i]; n++; } return n ? Math.sqrt(s / n) : 0; };
    const clock = (sec) => { const s = Math.max(0, Math.round(sec)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const TRACK = `(() => { if (window.__fvEls) return true; const A = window.Audio; window.__fvEls = []; window.Audio = function () { const a = new A(...arguments); window.__fvEls.push(a); return a; }; window.Audio.prototype = A.prototype; return true; })()`;
    const sounding = (q) => q.ev(`window.__fvEls.filter(a => !a.paused && a.getAttribute('src')).length`);
    const vstate = async (q) => JSON.parse(await q.ev('JSON.stringify(__fv.video())'));
    const ready = (q) => q.until('!!document.querySelector("#fv-root .fv-vsave") && !!(window.__fv && __fv.video)', 15000);
    const hide = (q) => q.ev(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return true; })()`);
    const enabled = (q) => q.ev(`JSON.stringify([...document.querySelectorAll('#fv-root button, #fv-root select')].filter(b => !b.disabled && !b.hidden && b.getClientRects().length).map(b => b.className))`).then(JSON.parse);
    /* The file, out of the page's memory, 4 MB at a time. */
    const saveBlob = async (q, url, file) => {
      await q.ev(`(() => { const b = __fv.videoBlob(); if (!b || !${JSON.stringify(url)}.startsWith('blob:')) throw new Error('no saved file'); window.__vb = b; return b.size; })()`);
      const size = await q.ev('window.__vb.size'), parts = [];
      for (let o = 0; o < size; o += 4 << 20) parts.push(Buffer.from(await q.ev(`new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1] || ''); f.readAsDataURL(window.__vb.slice(${o}, ${o + (4 << 20)})); })`), 'base64'));
      const buf = Buffer.concat(parts);
      writeFileSync(file, buf);
      return buf.length;
    };
    /* Chrome's own <video> element: plays it? its size, the length it shows, and whether it can skip. */
    const inChrome = (q, url) => q.ev(`(async () => {
      const v = document.createElement('video'); v.muted = true; v.src = ${JSON.stringify(url)};
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('video error ' + (v.error && v.error.code))); setTimeout(() => rej(new Error('no metadata in 10 s')), 10000); });
      const out = { w: v.videoWidth, h: v.videoHeight, duration: isFinite(v.duration) ? v.duration : String(v.duration) };
      await v.play(); await new Promise(r => setTimeout(r, 1000)); out.played = v.currentTime; v.pause();
      const to = 8; let seeked = false; v.currentTime = to;
      await new Promise(r => { v.onseeked = () => { seeked = true; r(); }; setTimeout(r, 6000); });
      out.seek = { seeked, at: v.currentTime };
      v.removeAttribute('src'); v.load();
      return JSON.stringify(out);
    })()`).then(JSON.parse);
    /* The stage's picture, 160x90, from the canvas. */
    const canvasSmall = (q, prep) => q.ev(`(() => { ${prep || ''}; const c = document.createElement('canvas'); c.width = 160; c.height = 90; c.getContext('2d').drawImage(document.querySelector('.fv-stage'), 0, 0, 160, 90); const d = [...c.getContext('2d').getImageData(0, 0, 160, 90).data].filter((v, i) => i % 4 !== 3); return JSON.stringify(d); })()`).then(JSON.parse);
    const frameSmall = (f, t) => [...run('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', f, '-frames:v', '1', '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])];
    const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
    const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const barLine = (tr, k) => { const bt = tr.barTimes, last = bt.length - 1; return (k - 1 <= last ? bt[k - 1] : bt[last] + (k - 1 - last) * (bt[last] - bt[0]) / last); };
    const vpick = (q, which, value) => q.ev(`(() => { const el = document.querySelector('#fv-root [data-pick=${which}]'); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    const titleShot = async (q, name) => { const d = await q.ev(`(() => { fvVideoTitle(); const u = document.querySelector('.fv-stage').toDataURL('image/png'); fvDraw(fvS.pos); return u.split(',')[1]; })()`); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(d, 'base64')); shots++; };

    /* Everything one saved video is checked for. `steps`: [{ fileT (song file seconds), s, f, bars (the note's start) }]. */
    async function checkFile(q, label, file, o) {
      const pr = probe(file);
      const vs = pr.streams.filter((s) => s.codec_type === 'video'), as = pr.streams.filter((s) => s.codec_type === 'audio');
      const pts = ptsOf(file);
      const A = pcm(file);
      const audioLen = A.length / 8000, picLen = pts[pts.length - 1] + 1 / o.fps;
      const len = Math.max(audioLen, picLen);
      check(`${label}: one picture track (${vs.map((s) => s.codec_name).join()}) ${vs[0] ? vs[0].width + 'x' + vs[0].height : ''} and one sound track (${as.map((s) => s.codec_name).join()})`, vs.length === 1 && as.length === 1 && vs[0].width === 1280 && vs[0].height === 720);
      check(`${label}: its length is within 0.5 s of ${o.want.toFixed(2)} s (title ${o.title} s + the lead-in and the song ${o.song.toFixed(2)} s + hold ${o.hold} s)`, Math.abs(len - o.want) <= 0.5, `sound ${audioLen.toFixed(2)} s, pictures ${picLen.toFixed(2)} s (${pts.length} pictures); the file's header says ${pr.format.duration || 'no length'}`);
      const quiet = rms(A, 0.1, o.title - 0.15), loud = rms(A, o.title + 0.6, Math.min(len - o.hold, o.title + 8));
      check(`${label}: silent during the title card, not silent after it`, quiet < 0.002 && loud > 0.02, `rms ${quiet.toFixed(5)} then ${loud.toFixed(4)}`);
      /* The title card: the file's picture at 1 s against the canvas's own title card (and, as a control, a song picture). */
      const tFile = frameSmall(file, Math.min(1, o.title / 2)), song = frameSmall(file, o.title + 3);
      const dTitle = diff(tFile, o.titlePic), dSong = diff(song, o.titlePic);
      check(`${label}: the first second's picture is the title card`, dTitle < 6 && dSong > dTitle * 3, `mean difference ${dTitle.toFixed(2)} of 255 (a song picture: ${dSong.toFixed(2)})`);
      /* Where the song is in the file: line the file's sound up against the song's own file (file time = song time + D). */
      const S = pcm(o.songFile);
      const from = o.t0 + 0.5, to = Math.min(o.t0 + 12, S.length / 8000 - 1), sr = 8000;
      const d0 = o.title - o.t0;
      let best = -2, bestD = 0;
      const a0 = Math.floor(from * sr), a1 = Math.floor(to * sr);
      let ss = 0; for (let i = a0; i < a1; i++) ss += S[i] * S[i];
      for (let lag = Math.floor((d0 - 0.15) * sr); lag <= Math.floor((d0 + 0.8) * sr); lag++) {
        let c = 0, vv = 0;
        for (let i = a0; i < a1; i++) { const v = A[i + lag] || 0; c += S[i] * v; vv += v * v; }
        const r = c / Math.sqrt(ss * vv || 1);
        if (r > best) { best = r; bestD = lag / sr; }
      }
      check(`${label}: the song's own file lines up with the file's sound`, best > 0.6, `correlation ${best.toFixed(3)} at ${bestD.toFixed(4)} s (the song started ${(bestD - d0).toFixed(3)} s after the title card)`);
      /* Picture against sound: the frame where each step's number on the playhead turns the dot's colour (it turns
         when the step is HEARD), against where the step sounds in the file. */
      const HX = o.headX, CX = HX - 15, CY = o.laneTop - 20, CW = 50, CH = 5 * o.gap + 40;
      const raw = run('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-fps_mode', 'passthrough', '-vf', `crop=${CW}:${CH}:${CX}:${CY}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
      const fsz = CW * CH * 3, nF = Math.floor(raw.length / fsz);
      const dot = hexRgb(o.dotHex), ink = hexRgb(o.textHex);
      /* The number's dark pixels right on the playhead (10 px left of it to 12 px right): the step's number is dark
         while it comes in and turns the dot's colour when HEARD, so the dark pixels there vanish at that frame. (The
         playhead line is the dot's colour too, which is why the dark ones are counted, not the coloured ones.) */
      const darkAt = (k, row) => {
        const y0 = o.laneTop + row * o.gap - CY; let n = 0;
        for (let y = y0 - 14; y <= y0 + 14; y++) for (let x = 5; x <= 27; x++) {
          const i = k * fsz + (y * CW + x) * 3;
          if (Math.abs(raw[i] - ink[0]) + Math.abs(raw[i + 1] - ink[1]) + Math.abs(raw[i + 2] - ink[2]) < 90) n++;
        }
        return n;
      };
      const offs = [];
      let found = 0;
      for (const st of o.steps) {
        const e = bestD + st.fileT / 1, row = 5 - st.s;
        let k = pts.findIndex((t) => t >= e - 0.2);
        if (k < 1) continue;
        let flip = -1;
        for (; k < Math.min(nF, pts.length) && pts[k] <= e + 0.2; k++) if (darkAt(k, row) < 6 && darkAt(k - 1, row) >= 15) { flip = k; break; }
        if (flip < 0) continue;
        found++;
        offs.push(pts[flip] - e);
        o.trace && o.trace.push([+e.toFixed(3), +((pts[flip] - e) * 1000).toFixed(1)]);
      }
      const ms = offs.map((x) => x * 1000).sort((a, b) => a - b);
      const mean = ms.reduce((a, b) => a + b, 0) / (ms.length || 1);
      check(`${label}: picture against sound, in the file: each step's playhead number turns the dot's colour within 50 ms of its sound`, found === o.steps.length && ms.length && ms[0] >= -50 && ms[ms.length - 1] <= 50,
        `${found} of ${o.steps.length} steps found; first picture after the sound: min ${ms[0] && ms[0].toFixed(1)} ms, median ${ms.length ? ms[ms.length >> 1].toFixed(1) : '-'} ms, mean ${mean.toFixed(1)} ms, max ${ms.length ? ms[ms.length - 1].toFixed(1) : '-'} ms (pictures come every ${(1000 / o.fps).toFixed(1)} ms, so a perfect file reads 0 to ${(1000 / o.fps).toFixed(0)})`);
      /* The bright dot at each step's place, 60 ms after it sounds in the file (half-size pictures). */
      if (o.dots) {
        const want = o.steps.map((st) => pts.findIndex((t) => t >= bestD + st.fileT + 0.06));
        const sel = want.map((k) => `eq(n\\,${k})`).join('+');
        const half = run('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-fps_mode', 'passthrough', '-vf', `select='${sel}',scale=640:360`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
        const hs = 640 * 360 * 3;
        let at = 0;
        const missed = [];
        const order = want.map((k, i) => ({ k, i })).sort((a, b) => a.k - b.k);
        const frameOf = new Map(); let idx = 0; for (const x of order) { if (!frameOf.has(x.k)) frameOf.set(x.k, idx++); }
        for (const [i, st] of o.steps.entries()) {
          const fi = frameOf.get(want[i]);
          if (fi == null || (fi + 1) * hs > half.length) continue;
          /* The place under the camera of that very picture (the camera follows the riff, up to about 3 px a picture
             at its fastest): the picture's own time after the note's sound on the song's clock, give or take the one
             picture (33 ms) that picture and sound may differ by (the check above allows 50 ms). */
          const lag = pts[want[i]] - (bestD + st.fileT);
          const places = JSON.parse(await q.ev(`JSON.stringify([${lag} - 1 / ${o.fps}, ${lag}, ${lag} + 1 / ${o.fps}].map(l => __fv.placeAt(${st.bars} + l / fvSecPerBar(), ${st.s}, ${st.f})))`));
          let j = 0;
          const hit = places.some((pl) => { j = fi * hs + (Math.round(pl.y / 2) * 640 + Math.round(pl.x / 2)) * 3; return Math.abs(half[j] - dot[0]) + Math.abs(half[j + 1] - dot[1]) + Math.abs(half[j + 2] - dot[2]) < 90; });
          if (hit) at++;
          else if (missed.length < 6) missed.push(`#${i} ${st.s}:${st.f} rgb ${half[j]},${half[j + 1]},${half[j + 2]}`);
        }
        check(`${label}: 60 ms after each note sounds in the file, the gold disc is at that note's place`, at === o.steps.length, `${at} of ${o.steps.length}${missed.length ? '; missed ' + missed.join(' | ') : ''}`);
      }
      return { len, audioLen, picLen, pictures: pts.length, D: bestD, corr: best, offsets: ms, header: pr.format.duration || null, format: pr.format.format_name, codecs: [...vs, ...as].map((s) => s.codec_name) };
    }

    const TRACE = process.env.FV_TRACE ? [] : null;   // FV_TRACE=1: print each ca-10 note's picture-against-sound offset
    let ext = 'webm', r10 = null, v1 = null, ch10 = null, bytes10 = 0, want10 = 0;
    {
    /* ── 1. ca-10, whole song, Normal, English: the full save ── */
    console.log('\nV1. Save video: ca-10 whole song at Normal (real time)');
    const p = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`);
    if (!(await opened(p)) || !(await ready(p))) throw new Error('the view or its Save video button did not open');
    await p.ev(TRACK);
    await sleep(300);
    await p.shot('40-video-button-1366');
    const K = JSON.parse(await p.ev(`JSON.stringify({ card: window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10').card, tr: SNIPPET_TRACKS['seven-nation-army'], lead: PC_LEAD, headX: FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt, laneTop: FV_LANE.top, gap: FV_LANE.gap, dot: FV_STAGE.dot, text: FV_STAGE.text, noteBars: __fv.timeline().events.map(e => e.at), src: snippetSrc(fvS.ok.L.tr, fvS.root.dataset.slow === '1', fvS.root.dataset.guitar === '1'), V: FV_VIDEO })`));
    const v0 = await vstate(p);
    console.log(`  the browser records: ${v0.type || 'nothing'}`);
    const first = Math.min(...K.card.sections.map((s) => s.fromBar)), end = Math.max(...K.card.sections.map((s) => s.fromBar + s.bars * s.reps));
    /* One bar of lead-in before the first bar, as far back as the file goes. */
    const leadIn = barLine(K.tr, first + 1) - barLine(K.tr, first);
    const t0 = Math.max(0, barLine(K.tr, first) - leadIn);
    const songSec = barLine(K.tr, end) - t0;
    want10 = K.V.titleSec + songSec + K.V.holdSec;
    const line0 = await p.ev(`document.querySelector('#fv-root .fv-vline').textContent`);
    check(`the teacher's view has Save video and the line "${line0}"`, !!v0.type && line0.includes('Keep this tab in front') && [clock(want10 - 0.5), clock(want10), clock(want10 + 0.5)].some((c) => line0.includes('about ' + c + '.')), `want about ${clock(want10)}`);
    check(`the constants are the work order's (1280x720, ${K.V.fps} pictures a second, ${K.V.videoBps / 1e6} Mbit/s, ${K.V.audioBps / 1000} kbit/s, title ${K.V.titleSec} s, hold ${K.V.holdSec} s)`, K.V.w === 1280 && K.V.h === 720 && K.V.fps === 30 && K.V.videoBps === 2500000 && K.V.audioBps === 128000 && K.V.titleSec === 2 && K.V.holdSec === 1);
    await p.click('.fv-vsave');
    await sleep(900);
    await p.shot('41-video-title-card-while-saving-1366');
    await p.until(`__fv.video().phase === 'song'`, 8000);
    await sleep(8000);
    await p.shot('42-video-saving-1366');
    const on = await enabled(p);
    check('while it saves, every control is off but Stop and discard', on.length === 1 && /fv-vstop/.test(on[0]), JSON.stringify(on));
    const sline = await p.ev(`document.querySelector('#fv-root .fv-vline').textContent`);
    const sm = /^Saving the video… (\d):(\d\d) of (\d):(\d\d)$/.exec(sline);
    check(`the saving line counts the time ("${sline}")`, sm && Math.abs(+sm[3] * 60 + +sm[4] - want10) <= 1 && +sm[1] * 60 + +sm[2] >= 9);
    await p.key(' ', 'Space', 32);
    await p.key('ArrowRight', 'ArrowRight', 39);
    const vs1 = await vstate(p), st1 = await p.st();
    check('Space and the arrows do nothing while it saves', vs1.state === 'saving' && !st1.playing, `video ${vs1.state}, view playing ${st1.playing}`);
    const tStart = Date.now();
    if (!(await p.until(`__fv.video().state === 'ready'`, (want10 + 30) * 1000))) throw new Error('the video did not finish');
    await sleep(200);
    await p.shot('43-video-ready-1366');
    v1 = await vstate(p);
    ext = /mp4/.test(v1.type) ? 'mp4' : 'webm';
    const link = JSON.parse(await p.ev(`JSON.stringify((() => { const a = document.querySelector('#fv-root .fv-vget'); return { href: a.href, name: a.getAttribute('download'), shown: !a.hidden, line: document.querySelector('#fv-root .fv-vline').textContent }; })())`));
    check(`ready: "${link.line}" and a Download link named ${link.name}`, link.shown && link.href.startsWith('blob:') && link.name === `fretboard-animation-ca-10-whole-normal-en.${ext}` && link.line === 'The video is ready.');
    check('the view is as it was before the press: on its place, not playing, its controls back on', await p.ev(`(() => { const s = __fv.state(); return !s.playing && !s.recording && s.pos === -1 && !document.querySelector('[data-act=play]').disabled && !document.querySelector('[data-pick=song]').disabled; })()`), JSON.stringify(await p.st()));
    check('no song left playing after the save', (await sounding(p)) === 0);
    const file10 = join(VID, link.name);
    bytes10 = await saveBlob(p, link.href, file10);
    ch10 = await inChrome(p, link.href);
    check(`Chrome's <video> element plays it: ${ch10.w}x${ch10.h}`, ch10.w === 1280 && ch10.h === 720 && ch10.played > 0.3, `played ${ch10.played.toFixed(2)} s in 1 s; length shown: ${ch10.duration}; skip to 8 s: ${ch10.seek.seeked ? 'yes, at ' + ch10.seek.at.toFixed(2) : 'no'}`);
    console.log(`  the file: ${v1.type}, ${(bytes10 / 1e6).toFixed(2)} MB for ${want10.toFixed(1)} s = ${(bytes10 / 1e6 / (want10 / 60)).toFixed(2)} MB a minute; a 4-minute song: about ${(bytes10 / 1e6 / (want10 / 60) * 4).toFixed(0)} MB (saved in ${((Date.now() - tStart) / 1000).toFixed(0)} s after the bars started)`);
    const notes = [];
    K.card.sections.forEach((s) => { for (let rep = 0; rep < s.reps; rep++) { let beat = 0; s.notes.forEach((n) => { notes.push({ n, bar: s.fromBar + rep * s.bars, beat }); beat += n.beats; }); } });
    const LETTER_S = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
    const noteTime = (o) => { const bpb = K.tr.beatsPerBar, k = o.bar + Math.floor(o.beat / bpb + 1e-9), inBar = o.beat - (k - o.bar) * bpb, a = barLine(K.tr, k), b = barLine(K.tr, k + 1); return a + (b - a) * inBar / bpb; };
    const titlePic10 = await canvasSmall(p, 'fvVideoTitle()');
    await p.ev('fvDraw(fvS.pos), true');
    if (ff) {
      r10 = await checkFile(p, 'ca-10 video', file10, { fps: K.V.fps, want: want10, title: K.V.titleSec, hold: K.V.holdSec, song: songSec, titlePic: titlePic10, trace: TRACE, songFile: join(ROOT, decodeURIComponent(new URL(K.src, base).pathname)), t0,
        headX: K.headX, laneTop: K.laneTop, gap: K.gap, dotHex: K.dot, textHex: K.text, dots: true,
        steps: notes.map((o, i) => { const s = LETTER_S[o.n.string]; return { fileT: noteTime(o), s, f: o.n.fret, bars: K.noteBars[i] }; }) });
    }
    check('no page error (ca-10 save)', p.realErrors().length === 0, p.realErrors().slice(0, 3).join(' | '));

    /* ── 2. Stop and discard; a hidden tab ── */
    console.log('\nV2. Stop and discard, a hidden tab, a silencer');
    await p.click('.fv-vsave');
    await p.until(`__fv.video().phase === 'song'`, 8000);
    await sleep(1500);
    await p.click('.fv-vstop');
    await sleep(500);
    const vd = await vstate(p);
    check('Stop and discard: no file, no sound, the button back', vd.state === 'idle' && !vd.url && (await sounding(p)) === 0 && (await p.ev(`!document.querySelector('.fv-vsave').hidden && document.querySelector('.fv-vget').hidden`)), JSON.stringify(vd));
    check('a new save freed the last file (its address no longer opens in a <video>)', await p.ev(`new Promise(r => { const v = document.createElement('video'); v.muted = true; v.onerror = () => r(true); v.onloadedmetadata = () => r(false); v.src = ${JSON.stringify(link.href)}; setTimeout(() => r(false), 5000); })`));
    await p.click('.fv-vsave');
    await p.until(`__fv.video().phase === 'song'`, 8000);
    await sleep(1000);
    await hide(p);
    await sleep(400);
    const vh = await vstate(p);
    const hline = await p.ev(`document.querySelector('#fv-root .fv-vline').textContent`);
    check(`a hidden tab stops the run and throws it away: "${hline}"`, vh.state === 'stopped' && !vh.url && (await sounding(p)) === 0 && hline.startsWith('The video stopped because this tab was not in front.'));
    await p.shot('44-video-hidden-tab-1366');
    await p.click('.fv-vsave');
    await p.until(`__fv.video().phase === 'song'`, 8000);
    await p.ev('stopCardAudio(), true');
    await sleep(300);
    const vsil = await vstate(p);
    check('the site\'s silencer (stopCardAudio) stops the run and throws it away, with its line', vsil.state === 'stopped' && (await sounding(p)) === 0 && (await p.ev(`document.querySelector('#fv-root .fv-vline').textContent`)).startsWith('The video stopped before the end'));
    /* Title cards from the canvas: whole song at Normal, and one part at Slower. */
    await p.close();
    if (TRACE) console.log('  TRACE ' + JSON.stringify(TRACE));
    }

    /* ── 3. ca-62, one part, Normal: the chord song saved the same way ── */
    console.log('\nV3. Save video: ca-62, one part at Normal');
    for (const lang of ['en', 'es']) {
      const q = await newPage(`${base}/index.html?fv=ca-62&fvdebug=1`, { lang });
      if (!(await opened(q)) || !(await ready(q))) throw new Error('ca-62 did not open');
      await q.ev(TRACK);
      ext = /mp4/.test((await vstate(q)).type) ? 'mp4' : 'webm';
      const pre = lang === 'es' ? 'es-' : '';
      /* The shortest part of 8 bars or more with at least three chord steps (the test video Jonathan gets). */
      const P = JSON.parse(await q.ev(`JSON.stringify((() => { const L = fvS.ok.L, T = fvS.ok.T; const opts = L.sections.map((S, i) => { const from = S.fromBar - L.firstBar, to = from + S.bars * S.reps; const steps = T.events.filter(e => FV_CORE.isStep(e) && e.at >= from - 1e-9 && e.at < to - 1e-9); return { i, from, to, bars: S.bars * S.reps, steps: steps.length }; }).filter(o => o.steps >= 3); const long = opts.filter(o => o.bars >= 8).sort((a, b) => a.bars - b.bars || a.i - b.i); return long[0] || opts.sort((a, b) => b.bars - a.bars)[0]; })())`));
      await titleShot(q, `${pre}47-title-card-whole-normal-${lang}`);
      await vpick(q, 'part', String(P.i));
      await sleep(200);
      await q.click('[data-act=stop][data-stop="1"]');
      await titleShot(q, `${pre}48-title-card-part-slower-${lang}`);
      await q.click('[data-act=stop][data-stop="3"]');
      const K2 = JSON.parse(await q.ev(`JSON.stringify((() => { const L = fvS.ok.L, T = fvS.ok.T, w = fvS.win; const from = ${P.from} - 1, to = ${P.to}; const t0 = Math.max(0, fvTimeAt(from)); return { tr: L.tr, t0, end: fvTimeAt(to), steps: T.events.filter(e => FV_CORE.isStep(e) && e.at >= ${P.from} - 1e-9 && e.at < to - 1e-9).map(e => ({ fileT: snipTimeAtBars(w, e.at), s: e.places[0].s, f: e.places[0].f, name: e.name })), src: snippetSrc(L.tr, fvS.root.dataset.slow === '1', fvS.root.dataset.guitar === '1'), headX: FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt, laneTop: FV_LANE.top, gap: FV_LANE.gap, dot: FV_STAGE.dot, text: FV_STAGE.text, V: FV_VIDEO }; })())`));
      /* Its length from the track's own bar lines (not the view's arithmetic): one bar of lead-in to the part's end. */
      const fb = (await q.ev('fvS.ok.L.firstBar'));
      const a = barLine(K2.tr, fb + P.from - 1), b = barLine(K2.tr, fb + P.to);
      const want62 = K2.V.titleSec + (b - Math.max(0, a)) + K2.V.holdSec;
      await q.click('.fv-vsave');
      await sleep(4500);
      await q.shot(pre + '45-ca62-part-saving-1366');
      if (!(await q.until(`__fv.video().state === 'ready'`, (want62 + 30) * 1000))) throw new Error('the ca-62 video did not finish: ' + await q.ev(`JSON.stringify({ v: __fv.video(), els: __fvEls.map(a => ({ p: a.paused, e: a.ended, t: a.currentTime, d: a.duration, rs: a.readyState, err: a.error && a.error.code })), win: __fv.win() && __fv.win().edges && __fv.win().edges.slice(-3) })`));
      await sleep(200);
      await q.shot(pre + '46-ca62-part-ready-1366');
      const lk = JSON.parse(await q.ev(`JSON.stringify((() => { const a = document.querySelector('#fv-root .fv-vget'); return { href: a.href, name: a.getAttribute('download'), line: document.querySelector('#fv-root .fv-vline').textContent }; })())`));
      check(`ca-62 (${lang}), part ${P.i + 1} (${P.bars} bars, ${P.steps} chord steps): ready, "${lk.line}", named ${lk.name}`, lk.name === `fretboard-animation-ca-62-part${P.i + 1}-normal-${lang}.${ext}` && lk.line === (lang === 'es' ? 'El video está listo.' : 'The video is ready.'));
      const f62 = join(VID, lk.name);
      const by62 = await saveBlob(q, lk.href, f62);
      const ch62 = await inChrome(q, lk.href);
      check(`ca-62 (${lang}): Chrome's <video> element plays it, ${ch62.w}x${ch62.h}`, ch62.w === 1280 && ch62.h === 720 && ch62.played > 0.3, `length shown: ${ch62.duration}; skip to 8 s: ${ch62.seek.seeked ? 'yes, at ' + ch62.seek.at.toFixed(2) : 'no'}; ${(by62 / 1e6).toFixed(2)} MB`);
      if (ff && lang === 'en') {
        const tp = await canvasSmall(q, 'fvVideoTitle()');
        await q.ev('fvDraw(fvS.pos), true');
        await checkFile(q, `ca-62 part ${P.i + 1} video`, f62, { fps: K2.V.fps, want: want62, title: K2.V.titleSec, hold: K2.V.holdSec, song: b - Math.max(0, a), titlePic: tp, songFile: join(ROOT, decodeURIComponent(new URL(K2.src, base).pathname)), t0: K2.t0,
          headX: K2.headX, laneTop: K2.laneTop, gap: K2.gap, dotHex: K2.dot, textHex: K2.text, dots: false, steps: K2.steps });
      }
      if (lang === 'es') {
        await q.click('.fv-vsave');
        await sleep(2500);
        await hide(q);
        await sleep(300);
        await q.shot('es-44-video-hidden-tab-1366');
        check('Spanish: the hidden-tab line', (await q.ev(`document.querySelector('#fv-root .fv-vline').textContent`)).startsWith('El video se detuvo porque esta pestaña no estaba al frente.'));
      }
      check(`no page error (ca-62 save, ${lang})`, q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
      await q.close();
    }

    /* ── 4. A song behind the sign-in: one more line ── */
    for (const lang of ['en', 'es']) {
      const q = await newPage(`${base}/index.html?fv=ca-89&fvdebug=1`, { lang });
      await opened(q); await ready(q); await sleep(300);
      const note = await q.ev(`(document.querySelector('#fv-root .fv-vnote') || {}).textContent || ''`);
      check(`ca-89 (${lang}): the private-song line under Save video`, lang === 'en' ? note === "This video will hold the song's recording. On the site, students hear it only after signing in." : note.startsWith('Este video llevará la grabación'), note);
      await q.shot((lang === 'es' ? 'es-' : '') + '49-ca89-private-song-line-1366');
      await q.close();
    }

    /* ── 5. A made-up student account: no button, the file never requested ── */
    console.log('\nV4. A student account');
    {
      /* The dev bypass is a previewer; a student account is the same page with isGatePreviewer() answering false
         from before the view opens (the one thing that tells the two apart here). */
      const q = await newPage(`${base}/index.html`);
      await q.until(`typeof appIsOnScreen === 'function' && appIsOnScreen() && !!currentUser`, 20000);
      await q.ev(`(() => { window.isGatePreviewer = () => false; history.replaceState(history.state, '', 'index.html?fv=ca-10&fvdebug=1'); const s = document.createElement('script'); s.src = 'fingerview-site-adapter.js?student=1'; document.head.appendChild(s); return true; })()`);
      await opened(q); await sleep(1500);
      const r = JSON.parse(await q.ev(`JSON.stringify({ open: !!(window.__fv && __fv.state() && __fv.state().open), slot: !!document.querySelector('#fv-root .fv-video'), button: !!document.querySelector('#fv-root .fv-vsave'), defined: typeof fvVideoSave !== 'undefined', prev: isGatePreviewer() })`));
      const asked = q.requested.filter((u) => /fingerview-video\.js/.test(u));
      check('a student account: the view opens, no Save video, fingerview-video.js never requested', r.open && !r.slot && !r.button && !r.defined && !r.prev && asked.length === 0, JSON.stringify({ ...r, requested: asked.length }));
      await q.shot('50-video-student-no-button-1366');
      await q.close();
    }
    /* ── 6. A guest (look-only) visitor: a gate previewer too (app/guest.js), and still no Save video ── */
    console.log('\nV5. A guest');
    {
      const q = await newPage(`${base}/index.html`);
      await q.until(`typeof appIsOnScreen === 'function' && appIsOnScreen() && !!currentUser`, 20000);
      await q.ev(`(() => { window.isGuestUser = () => true; history.replaceState(history.state, '', 'index.html?fv=ca-10&fvdebug=1'); const s = document.createElement('script'); s.src = 'fingerview-site-adapter.js?guest=1'; document.head.appendChild(s); return true; })()`);
      await opened(q); await sleep(1500);
      const r = JSON.parse(await q.ev(`JSON.stringify({ open: !!(window.__fv && __fv.state() && __fv.state().open), slot: !!document.querySelector('#fv-root .fv-video'), button: !!document.querySelector('#fv-root .fv-vsave'), defined: typeof fvVideoSave !== 'undefined', prev: isGatePreviewer(), guest: isGuestUser() })`));
      const asked = q.requested.filter((u) => /fingerview-video\.js/.test(u));
      check('a guest: the view opens, no Save video, fingerview-video.js never requested (a guest is a gate previewer too)', r.open && r.prev && r.guest && !r.slot && !r.button && !r.defined && asked.length === 0, JSON.stringify({ ...r, requested: asked.length }));
      await q.close();
    }
    if (r10) console.log(`  VIDEO_SUMMARY ${JSON.stringify({ type: v1.type, bytes: bytes10, mbPerMin: +(bytes10 / 1e6 / (want10 / 60)).toFixed(2), len: +r10.len.toFixed(3), want: +want10.toFixed(3), header: r10.header, D: r10.D, offsets: { min: r10.offsets[0], max: r10.offsets[r10.offsets.length - 1] }, chrome: ch10 })}`);
  }

  if (VIDEO) await videoWalk();
  else {

  /* ───── 1. a normal visit loads none of the view ───── */
  console.log('\n1. Hidden: a page without fv=');
  {
    const p = await newPage(`${base}/index.html`);
    await sleep(2500);
    const root = await p.ev(`!!document.getElementById('fv-root') || typeof window.FV_CORE !== 'undefined' || typeof fvOpen !== 'undefined'`);
    const fetched = p.requested.filter((u) => /fingerview(-core|-ui)?\.(js|css)/.test(u) && !/site-adapter/.test(u));
    check('a page without fv= has no view and requests none of fingerview.css, fingerview-core.js, fingerview-ui.js', !root && fetched.length === 0, `adapter requested: ${p.requested.some((u) => /fingerview-site-adapter/.test(u))}`);
    check('no page error', p.realErrors().length === 0, p.realErrors().slice(0, 2).join(' | '));
    await p.close();
  }

  /* ───── 2. the view, English, the song's clock driven here ───── */
  console.log('\n2. ?fv=ca-10 at 1366x657');
  const p = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`);
  if (!(await opened(p))) { console.log('  page errors:', JSON.stringify(p.errors.slice(0, 5))); throw new Error('the view did not open'); }
  await sleep(300);
  await p.shot('01-opens-1366');
  const K = JSON.parse(await p.ev(`JSON.stringify({ card: window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10').card, tr: SNIPPET_TRACKS['seven-nation-army'], lead: PC_LEAD, lat: SNIP_OUTPUT_LATENCY, W: FV_STAGE.W, dot: FV_STAGE.dot, travel: FV_TRAVEL_SEC, fade: FV_STREAK_FADE_SEC, band: FV_LANE.band })`));
  check('the view opens on Normal and "Record plays it" (FV_DEFAULTS)', await p.ev(`(() => { const s = __fv.state(); return s.stop === 3 && s.guitar === true && document.querySelector('.fv-speed .pc-speed-range').value === '3' && document.querySelector('.fv-speed .pc-speed-x.on') === document.querySelectorAll('.fv-speed .pc-speed-x')[3] && document.querySelector('.fv-speed .pc-guitar').getAttribute('aria-checked') === 'true'; })()`));
  await p.ev('__fv.seek(0.3), true');
  const stageCorner = JSON.parse(await p.ev(`JSON.stringify([...document.querySelector('.fv-stage').getContext('2d').getImageData(5, 5, 1, 1).data].slice(0, 3))`));
  check('the canvas stays readable by code (toDataURL after the neck is drawn)', await p.ev(`(() => { try { return document.querySelector('.fv-stage').toDataURL().length > 1000; } catch (e) { return false; } })()`));

  /* R1-R4 (tools/fingerview-proof.mjs): the note times on one file, here. */
  const fileKey = (slow, guitar) => (guitar && K.tr.srcFull && K.tr.srcFullSlow) ? (slow ? 'srcFullSlow' : 'srcFull') : (slow && K.tr.srcSlow ? 'srcSlow' : 'src');
  const barLine = (k, slow, guitar) => {
    const tr = K.tr, scale = slow && tr.srcSlow ? tr.trackBpm / tr.trackBpmSlow : 1, off = (tr.fileOffset && typeof tr.fileOffset[fileKey(slow, guitar)] === 'number') ? tr.fileOffset[fileKey(slow, guitar)] : 0;
    const bt = tr.barTimes, last = bt.length - 1;
    return (k - 1 <= last ? bt[k - 1] : bt[last] + (k - 1 - last) * (bt[last] - bt[0]) / last) * scale + off;
  };
  const notes = [];
  K.card.sections.forEach((s) => { for (let rep = 0; rep < s.reps; rep++) { let beat = 0; s.notes.forEach((n) => { notes.push({ n, bar: s.fromBar + rep * s.bars, beat }); beat += n.beats; }); } });
  const noteTime = (o, slow, guitar) => { const bpb = K.tr.beatsPerBar, k = o.bar + Math.floor(o.beat / bpb + 1e-9), inBar = o.beat - (k - o.bar) * bpb, a = barLine(k, slow, guitar), b = barLine(k + 1, slow, guitar); return a + (b - a) * inBar / bpb; };
  const LETTER_S = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
  const STOPS = [0, 1, 2, 3];
  const stopOf = async () => JSON.parse(await p.ev(`JSON.stringify({ slow: __fv.state().slow === '1', rate: parseFloat(__fv.state().rate), guitar: __fv.state().guitar })`));
  /* Put the decoder where the heard beat is `t` file seconds (plus a hair), run one frame, read what was drawn. */
  const at = async (t) => JSON.parse(await p.ev(`(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; el.currentTime = ${t}; window.__fvFake.frame(); return JSON.stringify({ d: __fv.drawn(), e: __fv.engine(), s: __fv.state() }); })()`));
  const heardShift = (rate) => (K.lead - K.lat) * rate;

  await p.ev(FAKE);
  await p.ev('window.__fvFake.on = true');
  let heard = 0, dotNear = 0, pixel = 0, laneOn = 0, worst = 0, goldOn = 0, goldLeast = Infinity;
  /* The smallest gold disc this camera draws, with its lit fret number, covers about 900 canvas pixels of pure gold; a
     blank or dim stage has none. */
  const GOLD_MIN = 500;
  for (const stop of STOPS) {
    await p.stop(stop);
    if (stop === 3) await p.shot('05-speed-normal-1366'); else await p.shot(`05-speed-${['slowest', 'slower', 'slow'][stop]}-1366`);
    const before = await p.ev('window.__fvFake.stopAll');
    await p.click('.fv-play');
    if (stop === 0) check('Play called stopAllDemoAudio()', (await p.ev('window.__fvFake.stopAll')) > before);
    const c = await stopOf();
    for (let i = 0; i < notes.length; i++) {
      const o = notes[i], want = { s: LETTER_S[o.n.string], f: o.n.fret };
      const r = await at(noteTime(o, c.slow, c.guitar) - heardShift(c.rate) + 0.0005 * c.rate);
      if (r.e && r.e.cur === i && r.d.dot && r.d.dot.s === want.s && r.d.dot.f === want.f) heard++;
      if (stop === 3) {
        /* The place: the angled neck's own place for that string and fret under the camera of this very frame (the
           camera follows a travelling riff; tools/fingerview-proof.mjs works the places out from the fret rule). And
           the stage is not blank: gold pixels on the neck while the note is on (GOLD_MIN, below). */
        const m = JSON.parse(await p.ev(`(() => {
          const P = __fv.places()['${want.s}:${want.f}'];
          const d = __fv.drawn().dot, g = document.querySelector('.fv-stage').getContext('2d');
          const px = g.getImageData(Math.round(d.x), Math.round(d.y), 1, 1).data;
          const all = g.getImageData(0, ${K.band}, ${K.W}, 720 - ${K.band}).data; let gold = 0;
          for (let i = 0; i < all.length; i += 4) if (Math.abs(all[i] - 245) + Math.abs(all[i + 1] - 181) + Math.abs(all[i + 2] - 46) < 40) gold++;
          return JSON.stringify({ off: Math.hypot(d.x - P.x, d.y - P.y), px: [px[0], px[1], px[2]], gold });
        })()`));
        if (m.gold >= GOLD_MIN) goldOn++;
        goldLeast = Math.min(goldLeast, m.gold);
        worst = Math.max(worst, m.off);
        if (m.off <= 1) dotNear++;
        const hex = '#' + m.px.map((v) => v.toString(16).padStart(2, '0')).join('');
        if (hex === K.dot) pixel++;
        const lane = r.d.lane.find((x) => x.on);
        if (lane && Math.abs(lane.x - r.d.headX) < 1 && lane.y === r.d.laneY[o.n.string] && lane.text === String(o.n.fret)) laneOn++;
        if (i === 0) await p.shot('02-fretted-note-with-ring-1366');
        if (i === 1) await p.shot('04-repeat-same-note-1366');
        if (i === 2) {
          /* The middle of a travel: half the travel before the next note. */
          const nx = notes[3], tw = Math.min(K.travel, (noteTime(nx, false, c.guitar) - noteTime(o, false, c.guitar)) / 3);
          const mid = await at(noteTime(nx, c.slow, c.guitar) - heardShift(c.rate) - tw / 2);
          check('mid-travel: the disc is between two places, lifted off the board (no glow, a shadow under it: not a fretted note) with a white streak back to where it left', mid.d.dot && mid.d.dot.k > 0 && mid.d.dot.k < 1 && mid.d.streak && mid.d.dot.lifted, `k ${mid.d.dot && mid.d.dot.k.toFixed(2)}, streak ${mid.d.streak}, lifted ${mid.d.dot && mid.d.dot.lifted}`);
          /* Just after it lands: down on its note, the streak still fading; gone within FV_STREAK_FADE_SEC. No trail of discs. */
          /* (Into the 7th note, 2 beats long, so the next glide has not begun when the streak is due to be gone.) */
          const n6 = notes[6];
          const landed = await at(noteTime(n6, c.slow, c.guitar) - heardShift(c.rate) + 0.04);
          const later = await at(noteTime(n6, c.slow, c.guitar) - heardShift(c.rate) + K.fade + 0.03);
          check(`just after landing: the disc down on its note (not lifted), its streak fading; ${(K.fade * 1000).toFixed(0)} ms later no streak, nothing left behind it`,
            landed.d.dot && landed.d.dot.k === 1 && !landed.d.dot.lifted && landed.d.trail === 0 && landed.d.streak && later.d.dot && !later.d.streak && later.d.trail === 0, `streak ${landed.d.streak} then ${later.d.streak}`);
          await at(noteTime(nx, c.slow, c.guitar) - heardShift(c.rate) - tw / 2);
          await p.shot('03-mid-travel-trail-1366');
        }
      }
    }
    await p.click('.fv-play');
  }
  check('at each of the 84 note starts at each of the 4 stops, the picture shows the note HEARD then', heard === 336, `${heard} of 336`);
  check("the gold disc's centre is within 1 px of the angled neck's place for that string and fret (this frame's camera)", dotNear === 84, `${dotNear} of 84, worst ${worst.toFixed(3)} px`);
  check("the pixel at the disc's centre is the disc's gold", pixel === 84, `${pixel} of 84`);
  check(`the stage is not blank: at every note start at least ${GOLD_MIN} gold pixels on the neck`, goldOn === 84, `${goldOn} of 84, least ${goldLeast}`);
  check("the number on the playhead is that note's fret on that note's line", laneOn === 84, `${laneOn} of 84`);
  check('the six strings are in the same top-to-bottom order in the lane and on the neck', await p.ev(`(() => { const d = __fv.drawn(), P = __fv.places(); const lane = ['e','B','G','D','A','E'].map(l => d.laneY[l]); const neck = [5,4,3,2,1,0].map(s => P[s + ':0'].y); return lane.every((y, i) => !i || y > lane[i - 1]) && neck.every((y, i) => !i || y > neck[i - 1]); })()`));

  /* Paused, stepped, the end, Guitar off. */
  await p.stop(3);
  await p.click('.fv-play');
  await at(noteTime(notes[5], false, true) - heardShift(1) + 0.05);
  await p.click('.fv-play');
  check('Pause stops the song and the frame loop', await p.ev(`!__fv.state().playing && !__fv.state().raf && window.__fvFake.playing() === 0`));
  await p.shot('06-paused-1366');
  await p.click('[data-act=next]');
  const stepped = await p.ev(`JSON.stringify({ pos: __fv.state().pos, cur: __fv.engine().cur, now: document.querySelector('.fv-now').textContent, live: document.querySelector('.fv-now').getAttribute('aria-live') })`);
  check('Next note moves to the next note, shows it and says it ("now" line read aloud when stepped)', /"cur":6/.test(stepped) && /A string, fret 2/.test(stepped) && /polite/.test(stepped), stepped);
  await p.shot('07-stepped-1366');
  await p.click('[data-act=prev]');
  check('Back one note moves back one note', await p.ev(`__fv.engine().cur === 5`));
  await p.click('.fv-play');
  const endT = barLine(25, false, true) - heardShift(1) + 0.01;
  await at(endT);
  check('the end of the part stops the song and the frame loop', await p.ev(`!__fv.state().playing && __fv.state().ended && !__fv.state().raf && window.__fvFake.playing() === 0`));
  await p.shot('08-the-end-1366');
  await p.guitar(false);
  await p.click('[data-act=over]');   // the next press plays the file the switch picked
  check('Guitar "You play it" picks the rhythm-down file', await p.ev(`/rhythm-down/.test(__fv.state().src) && __fv.state().guitar === false && __fv.state().playing`));
  await p.click('.fv-play');
  await p.shot('09-guitar-you-play-it-1366');
  await p.guitar(true);

  /* Every way out. */
  console.log('\n3. Every way out');
  const playing = async () => { await p.click('[data-act=over]'); await p.ev('window.__fvFake.frame()'); return p.ev('__fv.state().playing && window.__fvFake.playing() === 1'); };
  const silent = () => p.ev(`(() => { const s = window.__fv && __fv.state(); return (!s || (!s.playing && !s.raf)) && window.__fvFake.playing() === 0; })()`);
  const outs = [
    ['Pause', async () => p.click('.fv-play')],
    ['a hidden tab', async () => p.ev(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return true; })()`)],
    ['pagehide', async () => p.ev(`window.dispatchEvent(new Event('pagehide'))`)],
    ['a language change', async () => p.ev(`(setLang('es'), setLang('en'), true)`)],
    ["the site's silencer stopCardAudio()", async () => p.ev('(stopCardAudio(), true)')],
    ['Esc', async () => p.key('Escape', 'Escape', 27)],
    ['Close', async () => p.click('.fv-close')],
  ];
  let outsOk = 0;
  for (const [name, fn] of outs) {
    if (!(await p.ev('!!document.getElementById("fv-root")'))) await p.ev(`(fvOpen('ca-10', { debug: true }), true)`);
    await p.until('__fv.state().neck && __fv.state().neck.ready', 5000);
    const was = await playing();
    await fn();
    const ok = was && (await silent());
    if (ok) outsOk++;
    check(`${name} leaves no song playing and no frame pending`, ok);
  }
  check('the end (above) and these seven: eight ways out', outsOk === 7, `${outsOk + 1} of 8`);
  await p.ev(`(fvOpen('ca-10', { debug: true }), true)`);
  await p.until('__fv.state().neck && __fv.state().neck.ready', 5000);
  await p.ev('window.coachMicLive = true');
  const n0 = await p.ev('window.__fvFake.els.length');
  await p.click('.fv-play');
  check('Play does nothing while a game is listening (window.coachMicLive)', await p.ev(`!__fv.state().playing && window.__fvFake.els.length === ${n0}`));
  await p.ev('window.coachMicLive = false');
  await p.ev('fvClose(), true');
  await p.ev('window.__fvFake.on = false');

  /* The space bar over a play-along card. */
  console.log('\n4. The card behind the view');
  await p.ev(`(openClassActivitiesScreen(), caFocusActivity('ca-10'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc')`, 10000);
  await sleep(500);
  await p.ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), true');
  const keysBefore = await p.ev(`(async () => JSON.stringify({ l: Object.keys(localStorage).sort(), s: Object.keys(sessionStorage).sort(), i: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).sort() : [] }))()`);
  await p.ev(`(fvOpen('ca-10', { debug: true }), true)`);
  await p.until('__fv.state().neck && __fv.state().neck.ready', 5000);
  await p.ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), true');
  await p.key(' ', 'Space', 32);
  check('with the view open over a play-along card, the space bar does not start the card', await p.ev('pcState === null'));
  /* use the view a little: speed, step, play, pause */
  await p.ev('window.__fvFake.on = true');
  await p.stop(1); await p.click('[data-act=next]'); await p.click('.fv-play'); await p.ev('window.__fvFake.frame()'); await p.click('.fv-play');
  await p.ev('window.__fvFake.on = false');
  await p.click('.fv-close');
  const keysAfter = await p.ev(`(async () => JSON.stringify({ l: Object.keys(localStorage).sort(), s: Object.keys(sessionStorage).sort(), i: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).sort() : [] }))()`);
  check('the localStorage, sessionStorage and IndexedDB key lists are the same before the view opened and after it closed', keysBefore === keysAfter, keysBefore === keysAfter ? `${JSON.parse(keysAfter).l.length} localStorage keys` : `${keysBefore} -> ${keysAfter}`);
  await p.ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), true');
  await p.key(' ', 'Space', 32);
  check('…and with the view closed the same space bar does start the card (the test is not blind)', await p.ev('pcState !== null'));
  await p.ev('stopAllDemoAudio(), true');
  check('Close took fv out of the address', await p.ev(`!/[?&]fv=/.test(location.href)`));

  /* THE BUTTON IN THE SONG (Jonathan, 2026-12-13): every practice card a student opens carries "Fretboard Animation";
     a real click opens the view on that song, and Close goes back to the song. */
  console.log('\n4b. The Fretboard Animation button in the song');
  const btns = JSON.parse(await p.ev(`(() => {
    const cards = CLASS_ACTIVITIES.filter(a => a && a.view === 'card' && a.card);
    const n = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.querySelectorAll('.pc > .ca-fv-open').length; };
    return JSON.stringify({ cards: cards.length, student: cards.filter(a => n(caCardBodyHtml(a)) === 1).length, preview: cards.filter(a => n(caCardBodyHtml(a, { preview: true })) > 0).length,
      label: (() => { const d = document.createElement('div'); d.innerHTML = caCardBodyHtml(cards[0]); return d.querySelector('.ca-fv-open').textContent; })() });
  })()`));
  check(`the button on every practice card a student opens (${btns.student} of ${btns.cards}), on none in the console's previews (${btns.preview}), named "Fretboard Animator"`,
    btns.cards >= 36 && btns.student === btns.cards   // 36 since 2026-12-13: ca-38, ca-44 and ca-45 retired into their cards' Lyrics views
      && btns.preview === 0 && btns.label === 'Fretboard Animator', JSON.stringify(btns));
  await p.ev(`(caFocusActivity('ca-62'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc[data-id="ca-62"] .ca-fv-open')`, 10000);
  await sleep(400);
  await p.shot('40-ca62-song-with-button-1366');
  const sa0 = await p.ev('window.__fvFake.stopAll');
  await p.click('.ca-card[open] .pc[data-id="ca-62"] .ca-fv-open');
  await p.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000);
  await sleep(500);
  const fb = JSON.parse(await p.ev(`JSON.stringify({ sel: document.querySelector('#fv-root [data-pick=song]').value, cant: !!document.querySelector('.fv-cant-line'), stopAll: window.__fvFake.stopAll, url: location.search, from: fvS && fvS.fromCard })`));
  check('a real click on it opens the view on that song (ca-62), the song stopped first, the address left alone', fb.sel === 'ca-62' && !fb.cant && fb.stopAll > sa0 && !/[?&]fv=/.test(fb.url) && fb.from === 'ca-62', JSON.stringify(fb));
  await p.shot('41-ca62-opened-from-the-song-1366');
  await p.click('.fv-close');
  check('Close goes back to the same song, still open', await p.ev(`!document.getElementById('fv-root') && !!document.querySelector('.ca-card[open] .pc[data-id="ca-62"] .ca-fv-open')`));
  /* A guest (look-only) visitor: a real click on the button opens the view; and the view trusts the card on screen even
     where the class's release settings would not let a guest open it by address (ca-40 is not out on this made-up page,
     so it is opened through fvLaunchFromCard, the function the button calls). */
  const g = JSON.parse(await p.ev(`(() => { window.__fvRealGuest = window.isGuestUser; window.isGuestUser = () => true; const raw = CLASS_ACTIVITIES.find(a => a.id === 'ca-40'); return JSON.stringify({ guest: isGuestUser(), out: !!(caIsVisible(raw) || caIsPlayAlongOnly(raw)) }); })()`));
  await p.ev(`(caFocusActivity('ca-62'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc[data-id="ca-62"] .ca-fv-open')`, 10000);
  await p.click('.ca-card[open] .pc[data-id="ca-62"] .ca-fv-open');
  const g1 = await p.until(`!!document.querySelector('#fv-root .fv-stage') && document.querySelector('#fv-root [data-pick=song]').value === 'ca-62'`, 10000);
  await p.click('.fv-close');
  await p.ev(`(fvLaunchFromCard('ca-40'), true)`);
  await p.until(`!!document.querySelector('#fv-root .fv-stage, #fv-root .fv-cant-line')`, 10000);
  const g2 = JSON.parse(await p.ev(`JSON.stringify({ stage: !!document.querySelector('#fv-root .fv-stage'), sel: document.querySelector('#fv-root [data-pick=song]') && document.querySelector('#fv-root [data-pick=song]').value, byAddress: (() => { const keep = fvS; fvS = null; const r = !!fvCanOpen('ca-40'); fvS = keep; return r; })() })`));
  check('a guest: a real click on the button opens the view (ca-62), and the view opens on a song on screen that the guest could not open by address (ca-40)', g.guest && !g.out && g1 && g2.stage && g2.sel === 'ca-40' && !g2.byAddress, JSON.stringify({ g, g1, g2 }));
  if (await p.ev(`!!document.getElementById('fv-root')`)) await p.click('.fv-close');
  await p.ev('(window.isGuestUser = window.__fvRealGuest, true)');
  /* GUITAR PARTS (Jonathan, 2026-12-13): Just Like Heaven (ca-90) in Rhythm, Advanced rhythm and Lead, by the card's own
     Part switch; the view opens on the part the card shows; the card behind keeps its own choice. */
  await p.ev(`(caFocusActivity('ca-90'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc[data-id="ca-90"] .ca-fv-open')`, 10000);
  await p.click('.ca-card[open] .pc[data-id="ca-90"] [data-view="lead"]');
  await sleep(300);
  await p.click('.ca-card[open] .pc[data-id="ca-90"] .ca-fv-open');
  await p.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000);
  const gp = [];
  for (const name of ['lead', 'rhythm', 'advanced']) {
    if (name !== 'lead') await p.click(`#fv-root [data-gpart="${name}"]`);
    await sleep(250);
    gp.push(JSON.parse(await p.ev(`(() => { const T = fvS.ok.T; return JSON.stringify({ name: fvS.gpart, on: [...document.querySelectorAll('#fv-root [data-gpart].on')].map(b => b.dataset.gpart).join(), buttons: [...document.querySelectorAll('#fv-root [data-gpart]')].map(b => b.textContent).join('|'), notes: T.events.filter(e => e.kind === 'note').length, chords: T.events.filter(e => e.kind === 'chord').length, bad: T.bad, maxFret: T.maxFret, gpartInAddress: new URLSearchParams(location.search).get('gpart'), card: caCardViewModes['ca-90'] }); })()`)));
    await p.shot(`43-ca90-${name}-1366`);
  }
  const [gl, gr, ga] = gp;
  check('Just Like Heaven: the Part switch (Rhythm | Advanced rhythm | Lead), opened on the part the card shows (Lead), each part its own notes, none it cannot place; the card keeps its own choice',
    gp.every(x => x.buttons === 'Rhythm|Advanced rhythm|Lead' && x.bad === 0 && x.card === 'lead') && gl.name === 'lead' && gl.on === 'lead' && gl.notes > 0 && gl.gpartInAddress === null
    && gr.name === 'rhythm' && gr.on === 'rhythm' && gr.notes === 0 && gr.chords > 0 && gr.gpartInAddress === null
    && ga.name === 'advanced' && ga.on === 'advanced' && ga.chords > 0 && ga.gpartInAddress === 'advanced'
    && new Set(gp.map(x => x.notes + '/' + x.chords + '/' + x.maxFret)).size === 3, JSON.stringify(gp.map(x => [x.name, x.notes, x.chords, x.maxFret, x.gpartInAddress])));
  /* Save video's title card and file name for a guitar part at a slower speed (the run itself: --video). */
  await p.stop(0);
  const vt = JSON.parse(await p.ev(`(() => { try { const s = fvS, g = s.g, seen = []; const ft = g.fillText; g.fillText = function (x) { seen.push(String(x)); return ft.apply(this, arguments); }; fvVideoTitle(); g.fillText = ft; const name = fvVideoName('video/webm;codecs=vp9,opus'); fvDraw(s.pos); return JSON.stringify({ seen, name }); } catch (e) { return JSON.stringify({ err: String(e && e.message) }); } })()`));
  check('Save video for Advanced rhythm at the slowest stop: the title card says the part and the speed, the file is named for them', !vt.err && vt.seen.includes('Advanced rhythm \u00b7 0.65\u00d7') && vt.name === 'fretboard-animation-ca-90-advanced-whole-slowest-en.webm', JSON.stringify(vt));
  await p.click('.fv-close');
  check('a song without other guitar parts shows no Part switch (ca-62)', await p.ev(`(fvOpen('ca-62', { debug: true }), !document.querySelector('#fv-root [data-gpart]'))`));
  await p.ev('fvClose(), true');
  /* MAGGOT BRAIN (ca-93, 2026-12-14): a part card whose Rhythm is its own tab (no other rhythm view): Rhythm | Lead in
     the view, the arpeggio with finger numbers, the solo from Solo 1 (the Intro is the lead resting). */
  await p.ev(`(caFocusActivity('ca-93'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc[data-id="ca-93"] .ca-fv-open')`, 10000);
  await p.click('.ca-card[open] .pc[data-id="ca-93"] .ca-fv-open');
  await p.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000);
  const mb = [], mbHold = [];
  for (const name of ['rhythm', 'lead']) {
    if (name !== 'rhythm') await p.click(`#fv-root [data-gpart="${name}"]`);
    await sleep(250);
    await p.ev(`(() => { const sel = document.querySelector('#fv-root [data-pick=part]'); sel.value = '1'; sel.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    mb.push(JSON.parse(await p.ev(`(() => { const T = fvS.ok.T; return JSON.stringify({ name: fvS.gpart, buttons: [...document.querySelectorAll('#fv-root [data-gpart]')].map(b => b.textContent.trim()).join('|'), notes: T.events.filter(e => e.kind === 'note').length, bad: T.bad, maxFret: T.maxFret }); })()`)));
    await p.shot(`47-ca93-${name}-solo1-1366`);
    if (name === 'rhythm') {
      /* HELD SHAPES (Jonathan, 2026-12-14): the whole Em shape down, the picked B-string note bright; then the change to D. */
      mbHold.push(JSON.parse(await p.ev(`(() => { fvDraw(0.5 + 1e-4); const h = fvS.drawn.hold; return JSON.stringify(h && { key: h.key, lit: h.lit, dots: h.dots.map(d => d.s + ':' + d.f + ':' + d.finger), dim: h.dots.every(d => d.a < 0.5), moving: h.moving, dot: !!fvS.drawn.dot, ring: !!fvS.drawn.ring }); })()`)));
      await p.shot('47-ca93-rhythm-held-em-1366');
      mbHold.push(JSON.parse(await p.ev(`(() => { fvDraw(2 - 0.02); const h = fvS.drawn.hold; return JSON.stringify(h && { key: h.key, moving: h.moving, streaks: fvS.drawn.streaks }); })()`)));
      await p.shot('47-ca93-rhythm-change-em-to-d-1366');
      mbHold.push(JSON.parse(await p.ev(`(() => { fvDraw(2.5 + 1e-4); const h = fvS.drawn.hold; return JSON.stringify(h && { key: h.key, lit: h.lit, dots: h.dots.map(d => d.s + ':' + d.f + ':' + d.finger) }); })()`)));
      await p.shot('47-ca93-rhythm-held-d-1366');
    }
  }
  check('Maggot Brain Rhythm: the whole held shape (dim, finger numbers) with the picked note bright; fingers move only at the chord change',
    mbHold.length === 3 && mbHold[0] && mbHold[0].lit.s === 4 && mbHold[0].lit.f === 8 && mbHold[0].dots.join(' ') === '1:7:1 2:9:3 3:9:4' && mbHold[0].dim && mbHold[0].moving === 0 && mbHold[0].dot && !mbHold[0].ring
      && mbHold[1] && mbHold[1].moving > 0 && mbHold[1].streaks > 0 && mbHold[2] && mbHold[2].key !== mbHold[0].key && mbHold[2].dots.length === 3, JSON.stringify(mbHold));
  check('Maggot Brain: the Part switch (Rhythm | Lead) on a card whose Rhythm is its own tab, each part its own notes, none it cannot place',
    mb.every(x => x.buttons === 'Rhythm|Lead' && x.bad === 0 && x.notes > 0) && mb[0].name === 'rhythm' && mb[1].name === 'lead' && mb[0].notes !== mb[1].notes, JSON.stringify(mb));
  await p.click('.fv-close');
  /* MIDDLE OF THE ROAD (ca-94, 2026-12-16): three-string shapes the chord library does not have, with the card's OWN
     finger numbers (a chord note's `fingers`): A 7-6-5 and G 5-4-3 on D-G-B as 3-2-1, D 7-7-7 and C 5-5-5 as a
     one-finger bar, E 0-2-2-1 on the low four strings as open-2-3-1. Main Theme, a hit on beats 2 and 4. */
  await p.ev(`(caFocusActivity('ca-94'), true)`);
  await p.until(`!!document.querySelector('.ca-card[open] .pc[data-id="ca-94"] .ca-fv-open')`, 10000);
  await p.click('.ca-card[open] .pc[data-id="ca-94"] .ca-fv-open');
  await p.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000);
  await sleep(250);
  await p.ev(`(() => { const sel = document.querySelector('#fv-root [data-pick=part]'); sel.value = '1'; sel.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await sleep(300);
  const mr = [];
  for (const [at, name] of [[8.25, 'A'], [8.75, 'G'], [9.25, 'D'], [9.75, 'C']]) {   // song bars from the card's bar 1: bar 9 beat 2 and 4, bar 10 beat 2 and 4
    mr.push(JSON.parse(await p.ev(`(() => { fvDraw(${at} + 0.02); const c = fvS.drawn.chord; return JSON.stringify(c && { name: c.name, dots: c.dots.map(d => d.s + ':' + d.f + ':' + d.finger).join(' ') }); })()`)));
    await p.shot(`48-ca94-main-theme-${name}-1366`);
  }
  await p.ev(`(() => { const sel = document.querySelector('#fv-root [data-pick=part]'); sel.value = '3'; sel.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await sleep(300);
  mr.push(JSON.parse(await p.ev(`(() => { fvDraw(33.5); const c = fvS.drawn.chord; return JSON.stringify(c && { name: c.name, dots: c.dots.map(d => d.s + ':' + d.f + ':' + d.finger).join(' '), open: c.open.map(o => o.s).join(' ') }); })()`)));
  await p.shot('48-ca94-chorus-E-1366');
  check('Middle of the Road: the card\'s own finger numbers on three-string shapes (A 3-2-1, G 3-2-1, D and C a one-finger bar) and on E (open low E, 2-3-1)',
    mr.length === 5 && mr.every(Boolean) && mr.map(x => x.name).join('') === 'AGDCE'
      && mr[0].dots === '2:7:3 3:6:2 4:5:1' && mr[1].dots === '2:5:3 3:4:2 4:3:1' && mr[2].dots === '2:7:1 3:7:1 4:7:1' && mr[3].dots === '2:5:1 3:5:1 4:5:1'
      && mr[4].dots === '1:2:2 2:2:3 3:1:1' && mr[4].open === '0', JSON.stringify(mr));
  await p.click('.fv-close');
  /* ───── 4c. LOOP THIS PART, BUILD UP SPEED, THE NEXT CHART IN EVERY SONG (Jonathan, 2026-12-31) ─────
     Its own page. Every press on the song's card and on the view's switches is a real click; the song's clock is the
     tool's, and the hand-over at the end of a round runs on the view's own timers. */
  console.log('\n4c. Loop this part, Build up speed, the Next chart in every song');
  {
    const q = await newPage(`${base}/index.html`);
    await q.ev(FAKE); await q.ev('window.__fvFake.on = true');
    const CARD = '.ca-card[open] .pc[data-id="ca-62"]';
    const press = async (sel) => { await q.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) e.scrollIntoView({ block: 'center' }); return true; })()`); await sleep(80); return q.click(sel); };
    const S = async () => JSON.parse(await q.ev(`JSON.stringify(fvS ? { stop: fvS.stop, part: fvS.part, loop: fvS.loop, build: fvS.build, laps: fvS.laps, playing: fvS.playing, sounding: window.__fvFake.playing(), at: fvS.pos,
      from: fvPartFrom(), to: fvPartTo(), sel: document.querySelector('#fv-root [data-pick=part]').value, sws: [...document.querySelectorAll('#fv-root .fv-loop .pc-loop-sw:not([hidden])')].map(b => b.getAttribute('aria-checked')).join(),
      round: document.querySelector('#fv-root .fv-round').textContent, spare: !!fvS.spare, next: fvS.drawn && fvS.drawn.next && fvS.drawn.next.name } : null)`));
    const toView = async () => { await press(CARD + ' .ca-fv-open'); await q.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000); await sleep(300); return S(); };
    const back = async () => { await q.click('.fv-close'); await sleep(100); };
    await q.ev(`(caFocusActivity('ca-62'), true)`);
    await q.until(`!!document.querySelector(${JSON.stringify(CARD + ' .ca-fv-open')})`, 10000);
    await sleep(400);

    /* The view opens as the song's card stands. */
    let r = await toView();
    check('a card nobody has touched: the view opens on Whole song, Normal, both switches off', r.part === null && r.stop === 3 && !r.loop && !r.build && r.sws === 'false,false' && r.round === '', JSON.stringify(r));
    await back();
    await q.ev(`(() => { const e = document.querySelector(${JSON.stringify(CARD + ' .pc-speed-tick')}); e.scrollIntoView({ block: 'center' }); return true; })()`); await sleep(80);
    await q.click(`${CARD} .pc-speed-tick[style*="--i:1"]`);
    await press(`${CARD} .pc-sec[data-sec="2"]`);
    r = await toView();
    check('the card on 0.85x and its third section: the view opens there, no loop; the card\'s song is silent', r.stop === 1 && r.part === 2 && r.sel === '2' && !r.loop && !r.build && r.sounding === 0, JSON.stringify(r));
    await back();
    await press(`${CARD} [data-loop-sw="loop"]`);
    r = await toView();
    check('…with Loop this part on the card: the view loops that section too', r.part === 2 && r.loop && !r.build && r.sws === 'true,false', JSON.stringify(r));
    await back();
    await press(`${CARD} [data-loop-sw="build"]`);
    r = await toView();
    check('…with Build up speed on the card: the view starts the climb at the slowest speed', r.part === 2 && r.loop && r.build && r.stop === 0 && r.round === 'Round 1 of 2 at Slowest', JSON.stringify(r));
    await back();
    await press(`${CARD} [data-loop-sw="hold"]`);
    await q.ev(`(() => { const x = document.querySelector('${CARD} .pc-speed-range'); x.value = '2'; })()`);
    r = await toView();
    check('…with Stay at this speed on the card too: the view loops at the card\'s own speed, no climb', r.part === 2 && r.loop && !r.build && r.stop === 2 && r.sws === 'true,false', JSON.stringify(r));
    await back();
    await press(`${CARD} [data-loop-sw="hold"]`);
    r = await toView();

    /* The climb: two rounds a speed up to Normal, never a silent or a doubled moment left behind. `ready`: the second
       element has its file (the made-up element never says so itself). */
    const frame = (left) => q.ev(`(() => { if (fvS.spare && fvS.spare.readyState >= 1) (fvS.spare._l.loadedmetadata || []).splice(0).forEach(f => f()); fvS.audio.currentTime = fvTimeAt(fvPartTo()) - ${left}; window.__fvFake.frame(); return !!fvS.leaving; })()`);
    const lap = async () => { const el = await q.ev('(window.__fvWas = fvS.audio, true)') && (await S()); await frame(0.05); await sleep(220); await q.ev('window.__fvFake.frame()'); const x = await S(); x.swapped = await q.ev('fvS.audio !== window.__fvWas'); x.was = el; return x; };
    await q.click('.fv-play'); await q.ev('window.__fvFake.frame()');
    const climb = [(await S()).round]; let one = 0, swapped = 0, back0 = 0;
    for (let i = 0; i < 7; i++) { const x = await lap(); climb.push(x.round); if (x.sounding === 1 && x.playing) one++; if (x.swapped) swapped++; if (x.at >= x.from - 0.2 && x.at < x.from + 0.3) back0++; }
    check('Build up speed climbs: two rounds at each speed, then it stays at Normal',
      climb.join(' | ') === 'Round 1 of 2 at Slowest | Round 2 of 2 at Slowest | Round 1 of 2 at Slower | Round 2 of 2 at Slower | Round 1 of 2 at Slow | Round 2 of 2 at Slow | Round 1 at Normal | Round 2 at Normal', climb.join(' | '));
    check(`each of the 7 rounds hands over to the second element (${swapped}), one song sounding after it (${one}), the picture back at the section's start (${back0})`, one === 7 && swapped === 7 && back0 === 7);
    await q.shot('49-ca62-build-climb-1366');
    await q.stop(1);
    r = await S();
    check('a speed picked by hand turns Build up speed off and leaves the loop on', !r.build && r.loop && r.stop === 1 && r.round === '', JSON.stringify(r));
    /* The next round's file is another one: at once from the section's start when it is here, after a lead-in bar when it has to download. */
    const playing = async () => { if (!(await S()).playing) await q.click('.fv-play'); await q.ev('window.__fvFake.frame()'); };
    const swap = (needs) => q.ev(`(() => { const keep = [songFileNeedsLoad, twinSrcIs, fvPlay, fvSpareReady]; songFileNeedsLoad = () => ${needs}; twinSrcIs = () => false; fvSpareReady = () => false; fvPlay = () => {};
      try { fvS.audio.currentTime = fvTimeAt(fvPartTo()); fvLapTick(); return fvS.pos - fvPartFrom(); } catch (e) { return String(e); } finally { [songFileNeedsLoad, twinSrcIs, fvPlay, fvSpareReady] = keep; } })()`);
    await playing(); const there = await swap(false); await playing(); const away = await swap(true);
    check('a round on another file starts on the section when the file is here, one lead-in bar before it when it must download', there === 0 && away === -1, `${there}, ${away}`);

    /* The second element not ready in time: the first one goes back to the section's start itself. */
    if (!(await S()).playing) await q.click('.fv-play');
    await q.ev('window.__fvFake.frame()');
    await q.ev(`(window.__fvWas = fvS.audio, fvS.spare && Object.defineProperty(fvS.spare, 'readyState', { configurable: true, get: () => 0 }), true)`);
    const L0 = (await S()).laps;
    await q.ev(`(fvS.audio.currentTime = fvTimeAt(fvPartTo()) - 0.01, window.__fvFake.frame(), window.__fvFake.frame(), true)`);
    await sleep(60); r = await S();
    check('the second element not ready: the same one goes back to the section\'s start, still playing', r.laps === L0 + 1 && r.playing && r.sounding === 1 && await q.ev('fvS.audio === window.__fvWas') && r.at < r.from + 0.3, JSON.stringify(r));

    await q.click('.fv-play');   // paused: the next Play makes a second element of its own, without the made-up "not ready"

    /* Every way out in the middle of a hand-over: nothing left sounding, no timer that starts a song again. */
    const outs4 = [
      ['Pause', () => q.click('.fv-play')], ['Start over', async () => { await q.click('[data-act=over]'); await q.click('.fv-play'); }],
      ['Loop off, then Pause', async () => { await q.click('#fv-root .fv-loop [data-loop-sw="loop"]'); await q.click('.fv-play'); }],
      ['another section', () => q.ev(`(() => { const el = document.querySelector('#fv-root [data-pick=part]'); el.value = '1'; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`)],
      ["the site's silencer stopCardAudio()", () => q.ev('(stopCardAudio(), true)')],
      ['a hidden tab', () => q.ev(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return true; })()`)],
      ['Close', () => q.click('.fv-close')]];
    let quiet = 0; const loud = [];
    for (const [name, out] of outs4) {
      let s0 = await S();
      if (!s0.loop) { await q.click('#fv-root .fv-loop [data-loop-sw="loop"]'); s0 = await S(); }
      if (!s0.playing) await q.click('.fv-play');
      await q.ev('window.__fvFake.frame()');
      const mid = await frame(0.07);
      await out(); await sleep(260);
      const left = await q.ev('window.__fvFake.playing()'), pl = await q.ev('!!(fvS && fvS.playing)');
      if (mid && left === 0 && !pl) quiet++; else { loud.push(`${name}: hand-over ${mid}, ${left} sounding, playing ${pl}`); await q.ev('fvS && fvStop(), true'); }
    }
    check(`${quiet} of ${outs4.length} ways out in the middle of a hand-over leave nothing sounding`, quiet === outs4.length, loud.join(' | '));

    /* Loop from Whole song, while it plays: the section it is in, no restart; off again: the song goes on. */
    await q.ev(`(fvOpen('ca-62', { debug: true }), true)`);
    await q.until(`!!document.querySelector('#fv-root .fv-stage')`, 10000); await sleep(200);
    await q.click('.fv-play');
    await q.ev(`(fvS.audio.currentTime = fvTimeAt(fvS.ok.L.sections[3].fromBar - fvS.ok.L.firstBar + 1.5), window.__fvFake.frame(), true)`);
    const t0 = await q.ev('fvS.audio.currentTime');
    await q.click('#fv-root .fv-loop [data-loop-sw="loop"]'); await q.ev('window.__fvFake.frame()');
    r = await S();
    check('Loop this part pressed while the whole song plays: it loops the section it is in, with no restart', r.part === 3 && r.sel === '3' && r.loop && r.playing && r.sounding === 1 && Math.abs(await q.ev('fvS.audio.currentTime') - t0) < 0.01, JSON.stringify(r));
    await q.shot('50-ca62-loop-from-whole-song-1366');
    await lap();
    /* The next chord at the end of the section is the section's own first chord (its first new one, where it starts on
       the chord already down): what comes next in a loop. */
    const wrapN = JSON.parse(await q.ev(`(() => { const T = fvS.ok.T, f = fvPartFrom(), to = fvPartTo(), ch = T.events.filter(e => e.kind === 'chord' && !e.carry && e.at >= f - 1e-6 && e.at < to - 1e-6); fvS.audio.currentTime = fvTimeAt(ch[ch.length - 1].at + 0.1); window.__fvFake.frame(); const last = ch[ch.length - 1].name; return JSON.stringify({ last, first: (ch.find(e => e.name !== last) || {}).name, next: fvS.drawn.next && fvS.drawn.next.name }); })()`));
    check('on a looped section\'s last chord, Next is the section\'s first chord', !!wrapN.first && wrapN.first === wrapN.next, JSON.stringify(wrapN));
    await q.click('#fv-root .fv-loop [data-loop-sw="loop"]'); await q.ev('window.__fvFake.frame()');
    r = await S();
    check('…and pressed again: Whole song, still playing from there', r.part === null && r.sel === '' && !r.loop && r.playing && r.sounding === 1, JSON.stringify(r));
    await q.click('.fv-play');
    await q.key('l', 'KeyL', 76);
    r = await S();
    check('the L key is the Loop switch, as on the song\'s card', r.loop && r.sws === 'true,false', JSON.stringify(r));

    /* The arrows go round the loop: from the lead-in to its first chord, past its last one back to the first, and back. */
    const steps = JSON.parse(await q.ev(`(() => { const f = fvPartFrom(), to = fvPartTo(), ch = fvS.ok.T.events.filter(e => e.kind === 'chord' && !e.carry && e.at >= f - 1e-6 && e.at < to - 1e-6), n = ch.length, again = ch[0].name === ch[n - 1].name ? 1 : 0; fvS.laps = 0; fvS.pos = f - fvLeadInBars(); const p = []; for (let i = 0; i <= n; i++) { fvStepBy(1); p.push(fvS.pos); } fvStepBy(-1); return JSON.stringify({ n, f, to, p, again, b: fvS.pos }); })()`));
    check(`Next chord goes through the ${steps.n} chords of the loop and round to the first (its second, where the first is the chord already down); Back one chord from it is the last`,
      steps.n > 1 && steps.p.every((x) => x >= steps.f - 1e-6 && x < steps.to) && Math.abs(steps.p[steps.n] - steps.p[steps.again]) < 1e-6 && Math.abs(steps.b - steps.p[steps.n - 1]) < 1e-6, JSON.stringify(steps));

    /* Every song: the chart at each different chord change covers no disc, ring or fret number and holds the next chord;
       with both switches on, the student's column does not scroll in English. */
    const all = JSON.parse(await q.ev(`(async () => {
      const out = { views: 0, changes: 0, over: [], bad: [], tall: [] };
      const real = window.fvTeacher; if (typeof real === 'function') window.fvTeacher = () => false;
      const hit = (b, x, y, r) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h;
      for (const a of CLASS_ACTIVITIES.filter(a => a && a.view === 'card' && a.card)) {
        fvS.fromCard = a.id;
        const gps = fvGuitarParts(a).length ? fvGuitarParts(a) : [null];
        for (const gp of gps) for (const ch of (caHasChordVersions(a) ? ['full', 'power'] : [null])) {
          fvLoadSong(a.id, null, gp, false, ch); if (!fvS.ok) continue;
          out.views++; const tag = [a.id, gp, ch].filter(Boolean).join('/');
          fvSetBuild(true); const col = document.querySelector('.fv-ctrls'); if (col.scrollHeight > col.clientHeight + 1) out.tall.push(tag + ' +' + (col.scrollHeight - col.clientHeight)); fvSetLoop(false); fvPickPart(null);
          const seen = new Set();
          const cs = fvS.ok.T.events.filter(e => e.kind === 'chord' && !e.carry);
          cs.forEach((e, i) => {
            const k = e.name + '>' + (cs[i + 1] ? cs[i + 1].name : ''); if (seen.has(k)) return; seen.add(k);   // each different change once
            fvDraw(e.at + 1e-6); const d = fvS.drawn;
            fvDraw(e.at + e.len - 0.03);
            for (const D of [d, fvS.drawn]) { if (!D.next) continue; out.changes++; const b = D.next.box, n = fvT().events[fvS.last.next];
              const discs = [...(D.chord ? D.chord.dots : []), ...D.rings.map(r => ({ x: r.x, y: r.y, r: 30 })), ...(D.dot ? [D.dot] : []), ...(D.hold ? D.hold.dots : [])];
              if (discs.some(z => hit(b, z.x, z.y, z.r || 30)) || D.frets.some(z => hit(b, z.x, z.y, 14)) || (D.open && hit(b, D.open.x, D.open.y, D.open.half))) out.over.push(tag + ' ' + k);
              if (D.next.dots.length + D.next.open.length + D.next.muted.length !== 6 || D.next.dots.some(z => z.f < D.next.base || z.f >= D.next.base + D.next.rows)) out.bad.push(tag + ' ' + k); }
          });
        }
        await new Promise(r => setTimeout(r, 0));
      }
      if (typeof real === 'function') window.fvTeacher = real;
      return JSON.stringify(out);
    })()`));
    check(`every song (${all.views} views, ${all.changes} looks at a chord change): the Next chart covers no dot, ring or fret number`, all.views >= 70 && all.changes > 500 && all.over.length === 0, all.over.slice(0, 5).join(' | '));
    check('…and every chart has all six strings, its dots inside the chart', all.bad.length === 0, all.bad.slice(0, 5).join(' | '));
    check('…and with both switches on nothing in a student\'s column has to scroll', all.tall.length === 0, all.tall.slice(0, 5).join(' | '));
    /* The open-string ring and X stand on a dark disc of their own, not on the tan headstock. */
    const nut = JSON.parse(await q.ev('JSON.stringify({ ring: FV_STAGE.dot, x: FV_STAGE.text, plate: FV_NUT_PLATE })'));
    const hexLum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const x = hexLum(a), y = hexLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const rings = await q.ev(`(() => { fvS.fromCard = 'ca-62'; fvLoadSong('ca-62'); const g = fvS.g, seen = []; const f = g.fill; g.fill = function () { seen.push(this.fillStyle); return f.apply(this, arguments); }; fvDraw(0.01); g.fill = f; return seen.filter(c => c === FV_NUT_PLATE).length; })()`);
    check(`the open-string ring (${ratio(nut.ring, nut.plate).toFixed(1)}:1) and the X (${ratio(nut.x, nut.plate).toFixed(1)}:1) against the disc behind them, one disc for each open or unplayed string of ca-62's first C (${rings})`,
      ratio(nut.ring, nut.plate) >= 3 && ratio(nut.x, nut.plate) >= 3 && rings === 3, JSON.stringify(nut));
    check('4c: no page error', q.realErrors().length === 0, q.realErrors().slice(0, 2).join(' | '));
    await q.close();
  }
  await p.send('Page.reload', {});
  await sleep(1500);
  for (let i = 0; i < 40; i++) { if (await p.ev(`typeof devBypass === 'function' && document.readyState !== 'loading'`).catch(() => false)) break; await sleep(250); }
  await p.ev('devBypass()');
  await sleep(2500);
  check('after Close, a reload does not reopen the view', await p.ev(`!document.getElementById('fv-root')`));
  check('no page error (English walk)', p.realErrors().length === 0, p.realErrors().slice(0, 3).join(' | '));
  await p.close();

  /* ───── 5. layout and the pictures, both languages, dark, big screen ───── */
  console.log('\n5. Layout');
  for (const lang of ['en', 'es']) {
    const q = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`, { lang });
    await opened(q); await sleep(300);
    const L = JSON.parse(await q.ev(`(() => {
      const de = document.documentElement, box = document.querySelector('.fv-box'), cv = document.querySelector('.fv-stage');
      const r = cv.getBoundingClientRect(), scale = r.width / ${K.W};
      const sizes = [];
      const g = cv.getContext('2d'), ft = g.fillText;
      g.fillText = function () { const m = /(\\d+(?:\\.\\d+)?)px/.exec(this.font); if (m) sizes.push(+m[1]); return ft.apply(this, arguments); };
      __fv.seek(0.3);
      g.fillText = ft;
      const out = [...document.querySelectorAll('#fv-root button, #fv-root .fv-now, #fv-root .fv-legend, #fv-root .fv-dir')].filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5; }).length;
      return JSON.stringify({ sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, bx: box.scrollWidth - box.clientWidth, by: box.scrollHeight - box.clientHeight, ctrl: [...document.querySelectorAll('.fv-ctrls')].map(c => c.scrollHeight - c.clientHeight)[0], w: r.width, minPx: Math.min(...sizes) * scale, out });
    })()`));
    check(`${lang}: nothing scrolls in either direction at 1366x657`, L.sx <= 0 && L.sy <= 0 && L.bx <= 0 && L.by <= 0 && L.ctrl <= 0, `page ${L.sx}/${L.sy}, view ${L.bx}/${L.by}, controls ${L.ctrl}`);
    check(`${lang}: the stage is at least 960 px wide`, L.w >= 960, `${L.w.toFixed(1)} px`);
    check(`${lang}: every control is inside the screen`, L.out === 0, `${L.out} outside`);
    check(`${lang}: the smallest text on the stage is at least 14 px tall as shown`, L.minPx >= 14, `${L.minPx.toFixed(1)} px`);
    if (lang === 'es') {
      await q.shot('es-01-opens-1366');
      await q.ev(FAKE); await q.ev('window.__fvFake.on = true');
      await q.click('.fv-play');
      const at2 = (t) => q.ev(`(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; el.currentTime = ${t}; window.__fvFake.frame(); return true; })()`);
      await at2(noteTime(notes[0], false, true) - heardShift(1) + 0.0005); await q.shot('es-02-fretted-note-with-ring-1366');
      await at2(noteTime(notes[1], false, true) - heardShift(1) + 0.0005); await q.shot('es-04-repeat-same-note-1366');
      await at2(noteTime(notes[3], false, true) - heardShift(1) - 0.05); await q.shot('es-03-mid-travel-trail-1366');
      await q.click('.fv-play'); await q.shot('es-06-paused-1366');
      await q.click('[data-act=next]'); await q.shot('es-07-stepped-1366');
      await q.click('.fv-play'); await at2(barLine(25, false, true) - heardShift(1) + 0.01); await q.shot('es-08-the-end-1366');
      for (const stop of [0, 1, 2]) { await q.stop(stop); await q.shot(`es-05-speed-${['slowest', 'slower', 'slow'][stop]}-1366`); }
      await q.stop(3);
      await q.guitar(false); await q.shot('es-09-guitar-you-play-it-1366');
      check('no page error (Spanish walk)', q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
    }
    await q.close();
  }
  for (const lang of ['en', 'es']) {
    const q = await newPage(`${base}/index.html?fv=no-such-card&fvdebug=1`, { lang });
    await q.until(`!!document.querySelector('.fv-cant-line')`, 25000);
    const txt = await q.ev(`document.querySelector('.fv-cant-line').textContent`);
    check(`${lang}: an id that is no practice card shows the one line and a Close button`, (lang === 'en' ? /^Fretboard Animator can't open this song\.$/ : /^El animador del diapasón no puede abrir esta canción\.$/).test(txt) && (await q.ev(`!!document.querySelector('#fv-root .fv-close')`)), txt);
    await q.shot(`${lang === 'en' ? '' : 'es-'}10-cant-open-1366`);
    await q.close();
  }
  {
    const q = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`, { dark: true });
    await opened(q); await sleep(300); await q.ev('__fv.seek(0.3), true');
    const c = JSON.parse(await q.ev(`JSON.stringify({ page: getComputedStyle(document.querySelector('.fv')).backgroundColor, px: [...document.querySelector('.fv-stage').getContext('2d').getImageData(5, 5, 1, 1).data].slice(0, 3), css: getComputedStyle(document.querySelector('.fv-stage')).backgroundColor })`));
    check('dark palette: the controls follow it, the stage is the same dark stage as in the light palette (and its CSS ground the same dark: no white flash)', c.page !== 'rgb(247, 246, 242)' && JSON.stringify(c.px) === JSON.stringify(stageCorner) && c.px.every((v) => v < 60) && c.css === 'rgb(21, 19, 31)', JSON.stringify({ ...c, light: stageCorner }));
    await q.shot('11-dark-palette-1366');
    await q.close();
  }
  {
    const q = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`, { w: 2560, h: 1300 });
    await opened(q); await sleep(500); await q.ev('__fv.seek(0.3), true');
    const L = JSON.parse(await q.ev(`(() => { const de = document.documentElement, z = parseFloat(getComputedStyle(de).zoom) || 1; const out = [...document.querySelectorAll('#fv-root button, #fv-root .fv-stage')].filter(e => { const b = e.getBoundingClientRect(); return b.right * z > 2560.5 || b.bottom * z > 1300.5; }).length; return JSON.stringify({ z, sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, out }); })()`));
    check('2560x1300: enlarged, nothing cut off, nothing scrolls', L.z > 1 && L.out === 0 && L.sx <= 0 && L.sy <= 0, JSON.stringify(L));
    await q.shot('12-big-screen-2560x1300');
    await q.close();
  }

  /* ───── 6. Chord songs (Part 2): ca-62, ca-89 (private), a card with plain dots, ca-35's longer neck ───── */
  console.log('\n6. Chord songs');
  /* R1-R4 for any track, and the card's chord starts worked out here (same-name neighbours in a pass are one). */
  const lineOf = (tr, k, slow) => {
    const scale = slow && tr.srcSlow ? tr.trackBpm / tr.trackBpmSlow : 1, key = slow && tr.srcSlow ? 'srcSlow' : 'src';
    const off = (tr.fileOffset && typeof tr.fileOffset[key] === 'number') ? tr.fileOffset[key] : 0;
    let rec;
    if (Array.isArray(tr.barTimes) && tr.barTimes.length > 1) { const bt = tr.barTimes, last = bt.length - 1; rec = k - 1 <= last ? bt[k - 1] : bt[last] + (k - 1 - last) * (bt[last] - bt[0]) / last; }
    else rec = tr.anchor + (k - 1) * tr.beatsPerBar * 60 / tr.feltBpm;
    return rec * scale + off;
  };
  const timeOf = (tr, bar, beat, slow) => { const bpb = tr.beatsPerBar, k = bar + Math.floor(beat / bpb + 1e-9), inBar = beat - (k - bar) * bpb, a = lineOf(tr, k, slow), b = lineOf(tr, k + 1, slow); return a + (b - a) * inBar / bpb; };
  const chordStarts = (card) => {
    const out = [];
    card.sections.forEach((S, si) => { const reps = Math.max(1, S.reps || 1), bars = Math.max(1, S.bars || 1);
      for (let rep = 0; rep < reps; rep++) { let beat = 0, hold = null;
        S.notes.forEach((n) => { const len = n.beats > 0 ? n.beats : 1;
          if (!Array.isArray(n.frets)) { hold = null; beat += len; return; }
          if (hold && hold.name === n.note) { hold.beats += len; beat += len; return; }
          hold = { si, rep, name: n.note, frets: n.frets, midi: n.midi, bar: S.fromBar + rep * bars, beat, beats: len }; out.push(hold); beat += len; }); } });
    return out;
  };
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pick = (q, which, value) => q.ev(`(() => { const el = document.querySelector('#fv-root [data-pick=${which}]'); el.focus(); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  const measure = (q) => q.ev(`(() => {
      const de = document.documentElement, box = document.querySelector('.fv-box'), cv = document.querySelector('.fv-stage');
      const r = cv.getBoundingClientRect(), scale = r.width / ${K.W};
      const sizes = [], g = cv.getContext('2d'), ft = g.fillText;
      g.fillText = function () { const m = /(\\d+(?:\\.\\d+)?)px/.exec(this.font); if (m) sizes.push(+m[1]); return ft.apply(this, arguments); };
      __fv.seek(__fv.timeline().events.find(e => e.kind === 'chord').at + 0.01);
      g.fillText = ft;
      const out = [...document.querySelectorAll('#fv-root button, #fv-root select, #fv-root .fv-now, #fv-root .fv-legend, #fv-root .fv-dir')].filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5; }).length;
      return JSON.stringify({ sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, bx: box.scrollWidth - box.clientWidth, by: box.scrollHeight - box.clientHeight,
        ctrl: document.querySelector('.fv-ctrls').scrollHeight - document.querySelector('.fv-ctrls').clientHeight, legend: document.querySelectorAll('.fv-legend li').length, w: r.width, scale, minPx: Math.min(...sizes) * scale, out });
    })()`).then(JSON.parse);
  /* The seconds the decoder must show for the beat heard at file time t (THE LEAD). */
  const decoderAt = (t, rate) => t - (K.lead - K.lat) * rate + 0.0005 * rate;
  const atQ = (q, t) => q.ev(`(() => { const el = window.__fvFake.els[window.__fvFake.els.length - 1]; el.currentTime = ${t}; window.__fvFake.frame(); return JSON.stringify({ d: __fv.drawn(), e: __fv.engine(), s: __fv.state() }); })()`).then(JSON.parse);

  for (const lang of ['en', 'es']) {
    const en = lang === 'en', pre = en ? '' : 'es-';
    const q = await newPage(`${base}/index.html?fv=ca-62&fvdebug=1`, { lang });
    if (!(await opened(q))) throw new Error('ca-62 did not open: ' + JSON.stringify(q.errors.slice(0, 3)));
    await sleep(300);
    await q.ev('window.__fvMark = 1');
    await q.shot(pre + '21-ca62-opens-1366');
    check(`${lang}: the view's two switches in the page's language, off`, await q.ev(`[...document.querySelectorAll('#fv-root .fv-loop .pc-loop-sw:not([hidden])')].map(b => b.textContent.trim() + ' ' + b.getAttribute('aria-checked')).join(' | ')`) === (en ? 'Loop this part false | Build up speed false' : 'Repetir esta parte false | Subir la velocidad false'));
    if (en) check('ca-62 opens on Whole song and Normal (FV_DEFAULTS part, stop)', await q.ev(`__fv.state().part === null && __fv.state().stop === 3 && document.querySelector('[data-pick=part]').value === '' && __fv.defaults.part === 'whole' && __fv.defaults.nextBeats === 1`));
    const M = await measure(q);
    check(`${lang}: ca-62 at 1366x657: nothing scrolls, every control inside, stage ${M.w.toFixed(1)} px, smallest stage text ${M.minPx.toFixed(1)} px, the ${M.legend}-line legend fits`,
      M.sx <= 0 && M.sy <= 0 && M.bx <= 0 && M.by <= 0 && M.ctrl <= 0 && M.out === 0 && M.w >= 960 && M.minPx >= 14 && M.legend === 4, JSON.stringify(M));
    const D = JSON.parse(await q.ev(`JSON.stringify({ card: caView(window.CLASS_ACTIVITIES.find(x => x.id === 'ca-62')).card, dot: FV_STAGE.dot, bg: FV_STAGE.bg, ink: FV_STAGE.ink })`));
    const tr62 = await q.ev(`SNIPPET_TRACKS[${JSON.stringify(D.card.track)}]`);
    const own = chordStarts(D.card);
    await q.ev(FAKE); await q.ev('window.__fvFake.on = true');
    await q.click('.fv-play');
    if (en) {
      /* Every chord start at Normal: the chord drawn is the card's, every fretted dot on its string and fret (within 1 px of
         the site's neck drawing), the pixel there the dot's colour. */
      /* (ca-62 is seen close: its camera never moves, so one read of the places serves every chord.) */
      const probeMap = JSON.parse(await q.ev(`JSON.stringify(__fv.places())`));
      const where = (st, f) => probeMap[st + ':' + f];
      let ok = 0, px = 0, worst = 0, fingerPx = Infinity, chart = 0, beatOk = 0;
      const chartBad = [], beatBad = [];
      for (const [ci, c] of own.entries()) {
        const r = await atQ(q, decoderAt(timeOf(tr62, c.bar, c.beat, false), 1));
        /* THE NEXT CHART: the chord after this one, every string of it, the whole time this one sounds (here: from its first
           moment); a new section that starts on the chord already down is no change, so the one after it; after the last
           chord there is none. THE BEATS: the gold number under the playhead is the beat it is
           on, one gold number at a time, and a bar line stands just left of every beat 1 shown. */
        const nx = own.slice(ci + 1).find((x) => x.name !== c.name), N = r.d.next, inBar = Math.floor(c.beat + 1e-6) % 4 + 1;
        const strs = (fr, f) => fr.filter(([, x]) => f(x)).map(([l, x]) => LETTER_S[l] + ':' + x).sort().join();
        if (!nx ? !N : N && N.words === 'Next: ' + nx.name && N.dots.map((d) => d.s + ':' + d.f).sort().join() === strs(nx.frets, (x) => x > 0)
          && N.open.map((s) => s + ':0').sort().join() === strs(nx.frets, (x) => x === 0) && N.dots.length + N.open.length + N.muted.length === 6) chart++;
        else chartBad.push(`${ci} ${c.name}: ${JSON.stringify(N && [N.words, N.dots.map((d) => d.s + ':' + d.f)])}`);
        const lit = r.d.beats.filter((b) => b.on), ones = r.d.beats.filter((b) => b.n === 1);
        if (lit.length === 1 && lit[0].n === inBar && Math.abs(lit[0].x - r.d.headX) < 1.5 && ones.length && ones.every((b) => r.d.barLines.some((l) => b.x - l.x > 0 && b.x - l.x < 25))) beatOk++;
        else beatBad.push(`${ci} ${c.name} beat ${c.beat}: ${JSON.stringify(lit)}`);
        const want = c.frets.filter(([, f]) => f > 0).map(([l, f]) => ({ s: LETTER_S[l], f }));
        const dots = (r.d.chord && r.d.chord.dots) || [];
        let good = r.d.chord && r.d.chord.name === c.name && dots.length === want.length;
        for (const w of want) { const d = dots.find((x) => x.s === w.s && x.f === w.f), e = where(w.s, w.f); if (!d || !e) { good = false; continue; } const off = Math.hypot(d.x - e.x, d.y - e.y); worst = Math.max(worst, off); if (off > 1) good = false; }
        if (good) ok++;
        /* Inside the disc, clear of its number: four points at 0.6 of its radius, left, right, above, below; at least two gold. */
        if (dots.length) {
          const d0 = dots[0], k6 = 0.6 * d0.r;
          const pts = [[-k6, 0], [k6, 0], [0, -k6 * 0.5], [0, k6 * 0.5]].map(([dx, dy]) => [Math.round(d0.x + dx), Math.round(d0.y + dy)]);
          const pxv = JSON.parse(await q.ev(`JSON.stringify(${JSON.stringify(pts)}.map(([x, y]) => [...document.querySelector('.fv-stage').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3)))`));
          if (pxv.filter((v) => '#' + v.map((n) => n.toString(16).padStart(2, '0')).join('') === D.dot).length >= 2) px++;
          dots.forEach((d) => { fingerPx = Math.min(fingerPx, d.r * 1.25); });
        }
      }
      check(`${ok} of ${own.length} ca-62 chord starts: the chord drawn is the card's, every fretted dot on its string and fret (worst ${worst.toFixed(3)} px)`, ok === own.length && own.length === 132);
      check(`${px} of ${own.length} chord starts: inside a disc, clear of its number, the pixels are the disc's gold`, px === own.length);
      check(`${chart} of ${own.length} chord starts: the Next chart is the card's next chord, every string of it (none after the last chord)`, chart === own.length, chartBad.slice(0, 3).join(' | '));
      check(`${beatOk} of ${own.length} chord starts: one gold beat number, the card's beat, on the playhead, and a bar line at every beat 1`, beatOk === own.length, beatBad.slice(0, 3).join(' | '));
      /* The finger number: tall enough and clear against the disc. */
      check(`a finger number is at least ${(fingerPx * M.scale).toFixed(1)} px tall as shown (at least 14) at ${contrast(D.dot, D.ink).toFixed(2)}:1 against the disc (at least 4.5)`, fingerPx * M.scale >= 14 && contrast(D.dot, D.ink) >= 4.5);
    }
    const seekTo = async (c, dBeats) => atQ(q, decoderAt(timeOf(tr62, c.bar, c.beat + dBeats, false), 1));
    const idx = (a, b) => own.findIndex((c, i) => i > 0 && own[i - 1].name === a && c.name === b);
    let r = await seekTo(own[3], own[3].beats / 2); await q.shot(pre + '22-ca62-mid-chord-1366');
    const gf = idx('G', 'F'), ca = idx('C', 'Am');
    r = await seekTo(own[gf], -0.5); await q.shot(pre + '23-ca62-last-beat-G-to-F-1366');
    const nextWord = en ? 'Next: F' : 'Sigue: F';
    check(`${lang}: the last beat before G to F: 4 rings and "${nextWord}"`, r.d.rings.length === 4 && r.d.label && r.d.label.next === nextWord, `${r.d.rings.length} rings, ${JSON.stringify(r.d.label)}`);
    r = await seekTo(own[ca], -0.5);
    check(`${lang}: the last beat before C to Am: 1 ring`, r.d.rings.length === 1, `${r.d.rings.length}`);
    await q.shot(pre + '24-ca62-last-beat-C-to-Am-1366');
    const fi = own.findIndex((c) => c.name === 'F');
    r = await seekTo(own[fi], 0.25);
    check(`${lang}: F: two dots numbered 1 and two X at the nut`, r.d.chord.dots.filter((d) => d.finger === 1).length === 2 && r.d.chord.muted.length === 2, JSON.stringify(r.d.chord.dots.map((d) => d.finger)));
    await q.shot(pre + '25-ca62-F-1366');
    /* The change F to C, half-way: finger 1 stays down (a green ring, the line under the name), fingers 2 and 3 lifted
       on their way with a streak each; the line in both languages. */
    {
      const fc = own.findIndex((c, i) => i > 0 && own[i - 1].name === 'F' && c.name === 'C');
      const spBeat = await q.ev(`fvSecPerBar() / __fv.timeline().bpb`);
      r = await seekTo(own[fc], -Math.min(K.travel, own[fc - 1].beats * spBeat / 3) / 2 / spBeat);
      const want = en ? 'Finger 1 stays down.' : 'El dedo 1 se queda en su lugar.';
      const ch = r.d.chord || { dots: [], moving: [] };
      check(`${lang}: half-way from F to C: finger 1 stays (green ring), fingers 2 and 3 lifted and moving with streaks, "${want}"`,
        r.d.stayLine === want && ch.dots.some((d) => d.finger === 1 && d.stay && !d.lifted) && ch.moving.length === 2 && ch.moving.every((m) => m.lifted && m.k > 0 && m.k < 1) && r.d.streaks >= 2,
        JSON.stringify({ line: r.d.stayLine, stay: ch.dots.filter((d) => d.stay).map((d) => d.finger), moving: ch.moving.map((m) => m.finger), streaks: r.d.streaks }));
      await q.shot(pre + '25b-ca62-F-to-C-finger-1-stays-1366');
      const gc = own.findIndex((c, i) => i > 0 && own[i - 1].name === 'C' && c.name === 'G');
      r = await seekTo(own[gc], -0.5);
      check(`${lang}: the last beat before C to G: "${en ? 'Every finger moves.' : 'Todos los dedos se mueven.'}", no green ring`, r.d.stayLine === (en ? 'Every finger moves.' : 'Todos los dedos se mueven.') && !r.d.chord.dots.some((d) => d.stay), r.d.stayLine);
    }
    /* A step: pause, Next chord, the card's own notes strummed from the lowest up. */
    await q.click('.fv-play');
    await q.ev(`(() => { window.__fvNotes = []; const pn = window.playNote; window.playNote = function (m, g, w) { window.__fvNotes.push({ m, g, w: w || 0 }); return pn.apply(this, arguments); }; window.__fvPN = pn; return true; })()`);
    await q.click('[data-act=next]');
    const step = JSON.parse(await q.ev(`(() => { const r = { notes: window.__fvNotes, e: __fv.engine(), now: document.querySelector('.fv-now').textContent }; window.playNote = window.__fvPN; return JSON.stringify(r); })()`));
    const sc = step.e && step.e.cur >= 0 ? await q.ev(`JSON.stringify(__fv.timeline().events[${step.e.cur}])`).then(JSON.parse) : null;
    const gaps = step.notes.slice(1).map((n, i) => n.w - step.notes[i].w);
    const sortedMidi = sc ? sc.midi.slice().sort((a, b) => a - b) : [];
    if (en) check('Next chord: paused, on the next chord, its card notes strummed once from the lowest up, 35 ms apart, at chordGain(n, true)',
      sc && sc.kind === 'chord' && JSON.stringify(step.notes.map((n) => n.m)) === JSON.stringify(sortedMidi) && gaps.every((g) => Math.abs(g - 0.035) < 1e-6) && (await q.ev(`Math.abs(${step.notes[0] ? step.notes[0].g : 0} - chordGain(${sortedMidi.length}, true)) < 1e-9`)) && step.now === sc.name,
      `${step.notes.length} notes, gaps ${gaps.map((g) => (g * 1000).toFixed(1)).join('/')} ms, now "${step.now}"`);
    await q.shot(pre + '26-ca62-stepped-1366');
    /* A part: the Part picker, then Play plays that section once and stops at its end. */
    await pick(q, 'part', '3');
    const ps = JSON.parse(await q.ev(`JSON.stringify({ s: __fv.state(), url: location.search, L: (() => { const L = fvCanOpen('ca-62').L, S = L.sections[3]; return { from: S.fromBar - L.firstBar, to: S.fromBar - L.firstBar + S.bars * S.reps, bar: S.fromBar + S.bars * S.reps }; })() })`));
    if (en) check('the Part picker: the 4th part, its number in the address (part=4), paused one bar before it', ps.s.part === 3 && /[?&]part=4\b/.test(ps.url) && Math.abs(ps.s.pos - (ps.L.from - 1)) < 1e-9 && !ps.s.playing);
    await q.click('.fv-play');
    r = await atQ(q, decoderAt(lineOf(tr62, ps.L.bar, false), 1) + 0.01);
    if (en) check('the part plays once and stops at its last bar', !r.s.playing && r.s.ended && Math.abs(r.s.pos - ps.L.to) < 1e-9 && (await q.ev('window.__fvFake.playing() === 0')));
    await q.ev(`__fv.seek(${ps.L.from} + 0.3), true`);
    await q.shot(pre + '27-ca62-one-part-1366');
    /* The Song picker: every card this account opens, the one on screen picked; a pick shows that song without a reload. */
    const sp = JSON.parse(await q.ev(`JSON.stringify({ n: document.querySelectorAll('[data-pick=song] option').length, want: fvSongList().length, sel: document.querySelector('[data-pick=song]').value })`));
    if (en) check(`the Song picker lists ${sp.n} songs (whole songs only, one per song, as the Songs page has them), on ca-62`, sp.n === sp.want && sp.n >= 20 && sp.sel === 'ca-62', JSON.stringify(sp));
    /* Whole songs only (Jonathan, 2026-12-13): every entry is a Core song's best whole-song card or a library song's
       main card, no song twice, none of the riff / section / strum / drill cards; sorted by name. */
    const wl = JSON.parse(await q.ev(`(() => { const L = fvSongList(), core = new Set(CLASS_ACTIVITIES.filter(a => a.card && a.card.wholeSong && a.journey).map(a => songsCoreBestCard(a.journey)).filter(Boolean).map(a => a.id)), lib = new Set(songsLibSongs().map(x => x.main.id)); const bare = x => x.title.replace(/^["\u201c]/, ''); return JSON.stringify({ n: L.length, ids: L.map(x => x.id), notWhole: L.filter(x => !core.has(x.id) && !lib.has(x.id)).map(x => x.id), twice: L.length - new Set(L.map(x => x.title.replace(/["\u201c\u201d]/g, '').toLowerCase())).size, sorted: L.every((x, i) => !i || bare(L[i - 1]).localeCompare(bare(x), undefined, { sensitivity: 'base' }) <= 0), drills: ['ca-10', 'ca-13', 'ca-18', 'ca-19', 'ca-20', 'ca-40', 'ca-54', 'ca-58'].filter(id => L.some(x => x.id === id)) }); })()`));
    if (en) check(`…every one a whole song (${wl.n - wl.notWhole.length} of ${wl.n}), no song twice, no riff / section / strum / drill card, sorted by name`, wl.notWhole.length === 0 && wl.twice === 0 && wl.drills.length === 0 && wl.sorted, JSON.stringify(wl));
    const fromRiff = JSON.parse(await q.ev(`(() => { const keep = fvS.id; fvS.id = 'ca-10'; const L = fvSongList(); fvS.id = keep; return JSON.stringify({ first: L[0] && L[0].id, n: L.length }); })()`));
    if (en) check('…and the song on screen is always in it (a riff opened from its own button: first, under its own title)', fromRiff.first === 'ca-10' && fromRiff.n === wl.n + 1, JSON.stringify(fromRiff));
    await q.ev(`document.querySelector('[data-pick=song]').focus(), true`);
    await q.shot(pre + '28-song-picker-1366');
    await pick(q, 'song', 'ca-89');
    await q.until('__fv.state().neck && __fv.state().neck.ready && __fv.state().id === "ca-89"', 5000);
    const sw = JSON.parse(await q.ev(`JSON.stringify({ s: __fv.state(), url: location.search, mark: window.__fvMark })`));
    if (en) check('picking ca-89: no reload, fv=ca-89 in the address (no part), Normal, Whole song, stopped', sw.mark === 1 && /[?&]fv=ca-89\b/.test(sw.url) && !/part=/.test(sw.url) && sw.s.stop === 3 && sw.s.part === null && !sw.s.playing);
    await q.shot(pre + '31-ca89-opens-1366');
    /* ca-89's file is behind the sign-in: a made-up signed-in host and a download that never ends hold "Loading the song…". */
    const SRC = await q.ev(`SNIPPET_TRACKS['aint-no-sunshine'].src`), AID = SRC.replace(/^private:/, '');
    await q.ev(`(() => { window.SONG_FILE_HOST = { user: () => ({ uid: 'made-up-fv-user' }), db: () => null }; window.__fvJob = { listeners: new Set(), waiters: 0, direct: 0, promise: new Promise(() => {}) }; sfInflight.set(${JSON.stringify(AID)}, window.__fvJob); return true; })()`);
    const waiting = () => q.ev(`!!__fv.state().waiting && songFileWaitingFor(document.getElementById('fv-root')) && window.__fvJob.waiters === 1`);
    const notWaiting = () => q.ev(`(() => { const s = window.__fv && __fv.state(); return (!s || !s.waiting) && sfWait === null && window.__fvJob.waiters === 0 && window.__fvFake.playing() === 0; })()`);
    await q.click('.fv-play');
    const line = await q.ev(`document.querySelector('#fv-root .sf-line').textContent`);
    if (en) check('Play on ca-89 before its file is here: the site\'s own "Loading the song…" line, Play reads Pause', (await waiting()) && /^Loading the song/.test(line) && (await q.ev(`document.querySelector('.fv-play').textContent === 'Pause'`)), line);
    await q.shot(pre + '32-ca89-loading-1366');
    if (en) {
      const outs = [
        ['Pause', () => q.click('.fv-play')],
        ['a hidden tab', () => q.ev(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return true; })()`)],
        ['pagehide', () => q.ev(`window.dispatchEvent(new Event('pagehide'))`)],
        ['a language change', () => q.ev(`(setLang('es'), setLang('en'), true)`)],
        ["the site's silencer stopCardAudio()", () => q.ev('(stopCardAudio(), true)')],
        ['Next chord', () => q.click('[data-act=next]')],
        ['a new part', () => pick(q, 'part', '1')],
        ['a new song', () => pick(q, 'song', 'ca-62')],
        ['Esc', () => q.key('Escape', 'Escape', 27)],
        ['Close', () => q.click('.fv-close')],
      ];
      let n = 0;
      for (const [name, fn] of outs) {
        if (!(await q.ev(`!!document.getElementById('fv-root') && __fv.state().id === 'ca-89'`))) { if (await q.ev(`!!document.getElementById('fv-root')`)) await q.ev('fvClose(), true'); await q.ev(`(fvOpen('ca-89', { debug: true }), true)`); await q.until('__fv.state().neck && __fv.state().neck.ready', 5000); }
        await q.ev(`__fv.seek(0), true`);
        await q.click('.fv-play');
        const was = await waiting();
        await fn();
        const ok = was && (await notWaiting());
        if (ok) n++;
        check(`ca-89 loading: ${name} cancels the wait (and starts nothing)`, ok);
      }
      check('every way out cancels a private song\'s wait', n === outs.length, `${n} of ${outs.length}`);
      if (!(await q.ev(`!!document.getElementById('fv-root') && __fv.state().id === 'ca-89'`))) { if (await q.ev(`!!document.getElementById('fv-root')`)) await q.ev('fvClose(), true'); await q.ev(`(fvOpen('ca-89', { debug: true }), true)`); await q.until('__fv.state().neck && __fv.state().neck.ready', 5000); }
    } else await q.click('.fv-play');
    /* The file "arrives": it stands in under its own path, as tools/playalong-loop.mjs walks a private track. */
    await q.ev(`(sfInflight.delete(${JSON.stringify(AID)}), sfUrls.set(${JSON.stringify(AID)}, ${JSON.stringify(SRC)}), true)`);
    const D89 = JSON.parse(await q.ev(`JSON.stringify({ card: caView(window.CLASS_ACTIVITIES.find(x => x.id === 'ca-89')).card, tr: SNIPPET_TRACKS['aint-no-sunshine'] })`));
    const own89 = chordStarts(D89.card);
    if (en) {
      let heard = 0;
      for (const stop of STOPS) {
        await q.stop(stop);
        await q.click('.fv-play');
        const c = JSON.parse(await q.ev(`JSON.stringify({ rate: parseFloat(__fv.state().rate), src: __fv.state().audio && __fv.state().audio.src })`));
        for (const o of own89) {
          const rr = await atQ(q, decoderAt(timeOf(D89.tr, o.bar, o.beat, false), c.rate));
          const want = o.frets.filter(([, f]) => f > 0).map(([l, f]) => LETTER_S[l] + ':' + f).sort().join(' ');
          if (rr.d.chord && rr.d.chord.name === o.name && rr.d.chord.dots.map((d) => d.s + ':' + d.f).sort().join(' ') === want) heard++;
        }
        await q.click('.fv-play');
        if (stop === 0) check('the private file plays under its own path (the stand-in)', /private:/.test(c.src || ''), c.src);
      }
      check(`${heard} of ${own89.length * 4} ca-89 chord starts at the 4 stops: the chord drawn is the one heard`, heard === own89.length * 4 && own89.length === 65);
      await q.stop(3);
    }
    const dm = own89.findIndex((c) => c.name === 'Dm');
    await q.click('.fv-play');
    await atQ(q, decoderAt(timeOf(D89.tr, own89[dm].bar, own89[dm].beat + 1, false), 1));
    await q.click('.fv-play');
    await q.shot(pre + '33-ca89-Dm-1366');
    /* A card whose chords have no library shape: plain dots, no finger number, no finger line in the legend. */
    await pick(q, 'song', 'ca-37');
    await q.until('__fv.state().neck && __fv.state().neck.ready && __fv.state().id === "ca-37"', 5000);
    r = JSON.parse(await q.ev(`JSON.stringify(__fv.seek(__fv.timeline().events.find(e => e.kind === 'chord' && !e.fingers).at + 0.01))`));
    const leg = JSON.parse(await q.ev(`JSON.stringify({ line: [...document.querySelectorAll('.fv-legend li')].some(li => /number in a dot/.test(li.textContent)), any: __fv.timeline().events.some(e => e.kind === 'chord' && e.fingers), plain: [...new Set(__fv.timeline().events.filter(e => e.kind === 'chord' && !e.fingers).map(e => e.name))] })`));
    if (en) check(`ca-37: a chord with no library shape (${leg.plain.join(', ')}) has plain dots, no finger numbers; the finger line is in the legend only while one of its chords has the library's fingers`,
      r.chord && r.chord.dots.length > 0 && r.chord.dots.every((d) => !d.finger) && leg.line === leg.any, JSON.stringify({ dots: r.chord && r.chord.dots.map((d) => d.s + ':' + d.f), leg }));
    await q.shot(pre + '34-ca37-plain-dots-1366');
    /* ca-35 goes to fret 14: the neck goes there too. */
    await pick(q, 'song', 'ca-35');
    await q.until('__fv.state().neck && __fv.state().neck.ready && __fv.state().id === "ca-35"', 5000);
    const hi = JSON.parse(await q.ev(`JSON.stringify((() => { const T = __fv.timeline(); const e = T.events.find(x => x.places.some(p => p.f === 14)); const d = __fv.seek(e.at + 0.01); return { max: __fv.state().neck.maxFret, has14: !!__fv.places()['0:14'], drawn: (d.chord ? d.chord.dots : d.dot ? [d.dot] : []).some(x => x.f === 14) }; })())`));
    if (en) check('ca-35: the neck runs to fret 14 and its fret-14 note is drawn there', hi.max === 14 && hi.has14 && hi.drawn, JSON.stringify(hi));
    await q.shot(pre + '35-ca35-longer-neck-1366');
    check(`no page error (chord songs, ${lang})`, q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
    await q.close();
  }
  /* THE CHORDS ROW (Jonathan, 2026-12-17: "fretboard animator needs full chord/power chord switch on it"; "everything
     should default to full chord"): ca-29 is written in power chords with a Full version. It opens on Full (the card's
     own mode, the class setting's default); Power redraws the same song in its power chords, the address keeps it, a
     reload opens there; the card's own stored pick is never touched; a card with one version has no row. */
  for (const lang of ['en', 'es']) {
    const en = lang === 'en', pre = en ? '' : 'es-';
    const q = await newPage(`${base}/index.html?fv=ca-29&fvdebug=1`, { lang });
    if (!(await opened(q))) throw new Error('ca-29 did not open: ' + JSON.stringify(q.errors.slice(0, 3)));
    await sleep(300);
    const names = `[...new Set(__fv.timeline().events.filter(e => e.kind === 'chord').map(e => e.name))].join(' ')`;
    const at0 = `__fv.seek(__fv.timeline().events.find(e => e.kind === 'chord').at + 0.3), true`;
    await q.ev(at0);
    const A = JSON.parse(await q.ev(`JSON.stringify({ chords: __fv.state().chords, names: ${names}, row: [...document.querySelectorAll('#fv-root [data-chords]')].map(b => b.dataset.chords + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' '), stored: localStorage.getItem('caChordModes') })`));
    if (en) check('ca-29 opens on Full chords, the Chords row shows Full pressed, its chords are the full names', A.chords === 'full' && A.row === 'full* power' && !/\d/.test(A.names), JSON.stringify(A));
    const M = await measure(q);
    /* The row sits in the heading: the page and the box never scroll and every control is on screen. (The controls
       column's own scroll is not judged here: on a song with a private recording the teacher's Save video panel adds
       a line of its own, before and after this row.) */
    const H = JSON.parse(await q.ev(`(() => { const r = [...document.querySelectorAll('#fv-head-probe, .fv-head > *')].map(e => e.getBoundingClientRect()); let over = 0; for (let i = 1; i < r.length; i++) if (r[i].left < r[i - 1].right - 0.5) over++; return JSON.stringify({ over, top: Math.min(...r.map(b => b.top)), bottom: Math.max(...r.map(b => b.bottom)) }); })()`));
    check(`${lang}: ca-29 with the Chords row in the heading at 1366x657: nothing scrolls, every control inside, nothing in the heading overlaps`, M.sx <= 0 && M.sy <= 0 && M.bx <= 0 && M.by <= 0 && M.out === 0 && H.over === 0, JSON.stringify({ M, H }));
    await q.shot(pre + '38-ca29-chords-full-1366');
    await q.click('#fv-root [data-chords=power]');
    await q.until('__fv.state().chords === "power" && __fv.state().neck && __fv.state().neck.ready', 5000);
    await q.ev(at0);
    const B = JSON.parse(await q.ev(`JSON.stringify({ chords: __fv.state().chords, names: ${names}, url: location.search, row: [...document.querySelectorAll('#fv-root [data-chords]')].map(b => b.dataset.chords + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' '), stored: localStorage.getItem('caChordModes') })`));
    if (en) check('ca-29: Power redraws it in power chords, the address says chords=power, the card\'s stored pick is untouched', B.chords === 'power' && B.row === 'full power*' && /^(\S+5 ?)+$/.test(B.names) && /chords=power/.test(B.url) && B.stored === A.stored, JSON.stringify(B));
    await q.shot(pre + '39-ca29-chords-power-1366');
    if (en) {
      const q2 = await newPage(`${base}/index.html?fv=ca-29&fvdebug=1&chords=power`, { lang });
      await opened(q2); await sleep(300);
      check('ca-29: the address chords=power opens on Power', await q2.ev(`__fv.state().chords === 'power'`));
      await q2.close();
      const one = await q.ev(`[...document.querySelectorAll('#fv-root [data-pick=song] option')].map(o => o.value).find(id => !caHasChordVersions(window.CLASS_ACTIVITIES.find(x => x.id === id))) || ''`);
      await pick(q, 'song', one);
      await q.until(`__fv.state().neck && __fv.state().neck.ready && __fv.state().id === ${JSON.stringify(one)}`, 5000);
      const C = JSON.parse(await q.ev(`JSON.stringify({ chords: __fv.state().chords, row: document.querySelectorAll('#fv-root [data-chords]').length, url: location.search })`));
      check(`a card with one chord version (${one}) has no Chords row and no chords= in the address`, !!one && C.chords === null && C.row === 0 && !/chords=/.test(C.url), JSON.stringify(C));
    }
    check(`no page error (Chords row, ${lang})`, q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
    await q.close();
  }
  for (const id of ['ca-62', 'ca-89']) {
    const q = await newPage(`${base}/index.html?fv=${id}&fvdebug=1`, { dark: true });
    await opened(q); await sleep(300);
    await q.ev(`__fv.seek(__fv.timeline().events.find(e => e.kind === 'chord').at + 0.3), true`);
    const c = await q.ev(`JSON.stringify([...document.querySelector('.fv-stage').getContext('2d').getImageData(5, 5, 1, 1).data].slice(0, 3))`);
    check(`dark palette, ${id}: the stage is its own dark stage, the same as in the light palette`, c === JSON.stringify(stageCorner), c);
    await q.shot(`36-${id}-dark-palette-1366`);
    await q.close();
  }
  {
    const q = await newPage(`${base}/index.html?fv=ca-62&fvdebug=1`, { w: 2560, h: 1300 });
    await opened(q); await sleep(500);
    await q.ev(`__fv.seek(__fv.timeline().events.find(e => e.kind === 'chord').at + 0.3), true`);
    const L = JSON.parse(await q.ev(`(() => { const de = document.documentElement, z = parseFloat(getComputedStyle(de).zoom) || 1; const out = [...document.querySelectorAll('#fv-root button, #fv-root select, #fv-root .fv-stage')].filter(e => { const b = e.getBoundingClientRect(); return b.right * z > 2560.5 || b.bottom * z > 1300.5; }).length; return JSON.stringify({ z, sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight, out }); })()`));
    check('ca-62 at 2560x1300: enlarged, nothing cut off, nothing scrolls', L.z > 1 && L.out === 0 && L.sx <= 0 && L.sy <= 0, JSON.stringify(L));
    await q.shot('37-ca62-big-screen-2560x1300');
    await q.close();
  }
  }   // the walk without --video
} catch (e) {
  console.error('fingerview-e2e: ' + (e && e.stack || e));
  results.push({ name: 'ran to the end', ok: false });
} finally {
  for (const f of cleanup.reverse()) { try { f(); } catch { /* gone */ } }
}
const bad = results.filter((r) => !r.ok);
console.log(`\nfingerview-e2e: ${results.length - bad.length} of ${results.length} checks pass; ${shots} pictures in ${SHOTS}`);
process.exit(bad.length ? 1 : 0);
