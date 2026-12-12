#!/usr/bin/env node
/* fingerview-e2e.mjs — real-browser test of Finger View (fingerview-site-adapter.js, -core, -ui, fingerview.css).

     node tools/fingerview-e2e.mjs                  the whole walk (about a minute)
     node tools/fingerview-e2e.mjs --shots <dir>    where the pictures go (default: a temp folder)
     node tools/fingerview-e2e.mjs --chrome <path>  Chrome binary (or CHROME=…)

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
     · at each of the 84 note starts (Normal): the bright dot's centre within 1 px of the place the site's neck
       drawing gives, and the pixel there is the dot's colour; the number on the playhead is that note's fret on
       that note's line; the six strings in the same order in the lane and on the neck
     · at each of the 84 note starts at each of the 4 speed stops (336): the picture shows the note HEARD then
     · Play calls stopAllDemoAudio(); Play does nothing while window.coachMicLive; each of the eight ways out (Pause,
       the end, Close, Esc, a hidden tab, pagehide, a language change, stopCardAudio()) leaves no song playing and no
       frame pending
     · with the view open over a play-along card the space bar does not start the card (and without it, it does)
     · the storage key lists are the same before the view opened and after it closed; no page error
     · after Close a reload does not reopen the view
   Pictures: the work order's list, English and Spanish, one in the dark palette, one at 2560x1300.
   Exit 0 when every check passes, 1 when one fails, 2 when it cannot run. */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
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
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(f));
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
    return page;
  }
  const opened = (p) => p.until(`!!document.getElementById('fv-root') && !!window.__fv && !!__fv.state() && (!__fv.state().open || (__fv.state().neck && __fv.state().neck.ready))`, 25000);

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
  const K = JSON.parse(await p.ev(`JSON.stringify({ card: window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10').card, tr: SNIPPET_TRACKS['seven-nation-army'], lead: PC_LEAD, lat: SNIP_OUTPUT_LATENCY, neck: FV_NECK, W: FV_STAGE.W, dot: FV_STAGE.dot })`));
  check('the view opens on Normal and "Record plays it" (FV_DEFAULTS)', await p.ev(`(() => { const s = __fv.state(); return s.stop === 3 && s.guitar === true && document.querySelector('[data-act=stop][data-stop="3"]').getAttribute('aria-pressed') === 'true' && document.querySelector('[data-act=guitar][data-on="1"]').getAttribute('aria-pressed') === 'true'; })()`));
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
  let heard = 0, dotNear = 0, pixel = 0, laneOn = 0, worst = 0;
  for (const stop of STOPS) {
    await p.click(`[data-act=stop][data-stop="${stop}"]`);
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
        const m = JSON.parse(await p.ev(`(() => {
          const all = []; for (let s = 0; s < 6; s++) for (let f = 0; f <= 12; f++) all.push({ s, f });
          const svg = trainerFretboardSvg({ maxFret: 12, fretNumbers: false, dots: all }, { theme: 'web' });
          const c = [...svg.matchAll(/<circle cx="([\\d.]+)" cy="([\\d.]+)"/g)].slice(-all.length)[${want.s} * 13 + ${want.f}];
          const k = ${K.neck.w} / 900, x = ${K.neck.x} + c[1] * k, y = ${K.neck.y} + c[2] * k;
          const d = __fv.drawn().dot;
          const px = document.querySelector('.fv-stage').getContext('2d').getImageData(Math.round(d.x), Math.round(d.y), 1, 1).data;
          return JSON.stringify({ off: Math.hypot(d.x - x, d.y - y), px: [px[0], px[1], px[2]] });
        })()`));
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
          const nx = notes[3], tw = Math.min(0.12, (noteTime(nx, false, c.guitar) - noteTime(o, false, c.guitar)) / 3);
          const mid = await at(noteTime(nx, c.slow, c.guitar) - heardShift(c.rate) - tw / 2);
          check('mid-travel: the dot is between two places with its trail showing', mid.d.dot && mid.d.dot.k > 0 && mid.d.dot.k < 1 && mid.d.trail > 0, `k ${mid.d.dot && mid.d.dot.k.toFixed(2)}, trail ${mid.d.trail}`);
          await p.shot('03-mid-travel-trail-1366');
        }
      }
    }
    await p.click('.fv-play');
  }
  check('at each of the 84 note starts at each of the 4 stops, the picture shows the note HEARD then', heard === 336, `${heard} of 336`);
  check("the bright dot's centre is within 1 px of the neck drawing's place for that string and fret", dotNear === 84, `${dotNear} of 84, worst ${worst.toFixed(3)} px`);
  check("the pixel at the dot's centre is the dot's colour", pixel === 84, `${pixel} of 84`);
  check("the number on the playhead is that note's fret on that note's line", laneOn === 84, `${laneOn} of 84`);
  check('the six strings are in the same top-to-bottom order in the lane and on the neck', await p.ev(`(() => { const d = __fv.drawn(), P = __fv.places(); const lane = ['e','B','G','D','A','E'].map(l => d.laneY[l]); const neck = [5,4,3,2,1,0].map(s => P[s + ':0'].y); return lane.every((y, i) => !i || y > lane[i - 1]) && neck.every((y, i) => !i || y > neck[i - 1]); })()`));

  /* Paused, stepped, the end, Guitar off. */
  await p.click('[data-act=stop][data-stop="3"]');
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
  await p.click('[data-act=guitar][data-on=""]');
  await p.click('[data-act=over]');   // the next press plays the file the switch picked
  check('Guitar "You play it" picks the rhythm-down file', await p.ev(`/rhythm-down/.test(__fv.state().src) && __fv.state().guitar === false && __fv.state().playing`));
  await p.click('.fv-play');
  await p.shot('09-guitar-you-play-it-1366');
  await p.click('[data-act=guitar][data-on="1"]');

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
  await p.click('[data-act=stop][data-stop="1"]'); await p.click('[data-act=next]'); await p.click('.fv-play'); await p.ev('window.__fvFake.frame()'); await p.click('.fv-play');
  await p.ev('window.__fvFake.on = false');
  await p.click('.fv-close');
  const keysAfter = await p.ev(`(async () => JSON.stringify({ l: Object.keys(localStorage).sort(), s: Object.keys(sessionStorage).sort(), i: indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).sort() : [] }))()`);
  check('the localStorage, sessionStorage and IndexedDB key lists are the same before the view opened and after it closed', keysBefore === keysAfter, keysBefore === keysAfter ? `${JSON.parse(keysAfter).l.length} localStorage keys` : `${keysBefore} -> ${keysAfter}`);
  await p.ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), true');
  await p.key(' ', 'Space', 32);
  check('…and with the view closed the same space bar does start the card (the test is not blind)', await p.ev('pcState !== null'));
  await p.ev('stopAllDemoAudio(), true');
  check('Close took fv out of the address', await p.ev(`!/[?&]fv=/.test(location.href)`));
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
      const svg = trainerFretboardSvg({ maxFret: 12, fretNumbers: false, dots: [] }, { theme: 'web' });
      [...svg.matchAll(/font-size="([\\d.]+)"/g)].forEach(m => sizes.push(+m[1] * ${K.neck.w} / 900));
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
      for (const stop of [0, 1, 2]) { await q.click(`[data-act=stop][data-stop="${stop}"]`); await q.shot(`es-05-speed-${['slowest', 'slower', 'slow'][stop]}-1366`); }
      await q.click('[data-act=stop][data-stop="3"]');
      await q.click('[data-act=guitar][data-on=""]'); await q.shot('es-09-guitar-you-play-it-1366');
      check('no page error (Spanish walk)', q.realErrors().length === 0, q.realErrors().slice(0, 3).join(' | '));
    }
    await q.close();
  }
  for (const lang of ['en', 'es']) {
    const q = await newPage(`${base}/index.html?fv=ca-62&fvdebug=1`, { lang });
    await q.until(`!!document.querySelector('.fv-cant-line')`, 25000);
    const txt = await q.ev(`document.querySelector('.fv-cant-line').textContent`);
    check(`${lang}: a card this part cannot show (ca-62, chords) shows the one line and a Close button`, (lang === 'en' ? /^Finger View can't open this song\.$/ : /^Vista de dedos no puede abrir esta canción\.$/).test(txt) && (await q.ev(`!!document.querySelector('#fv-root .fv-close')`)), txt);
    await q.shot(`${lang === 'en' ? '' : 'es-'}10-cant-open-1366`);
    await q.close();
  }
  {
    const q = await newPage(`${base}/index.html?fv=ca-10&fvdebug=1`, { dark: true });
    await opened(q); await sleep(300); await q.ev('__fv.seek(0.3), true');
    const c = await q.ev(`JSON.stringify({ page: getComputedStyle(document.querySelector('.fv')).backgroundColor, px: [...document.querySelector('.fv-stage').getContext('2d').getImageData(5, 5, 1, 1).data].slice(0, 3) })`);
    check('dark palette: the controls follow it, the stage stays light', /"px":\[255,255,255\]/.test(c) && !/rgb\(247, 246, 242\)/.test(c), c);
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
} catch (e) {
  console.error('fingerview-e2e: ' + (e && e.stack || e));
  results.push({ name: 'ran to the end', ok: false });
} finally {
  for (const f of cleanup.reverse()) { try { f(); } catch { /* gone */ } }
}
const bad = results.filter((r) => !r.ok);
console.log(`\nfingerview-e2e: ${results.length - bad.length} of ${results.length} checks pass; ${shots} pictures in ${SHOTS}`);
process.exit(bad.length ? 1 : 0);
