#!/usr/bin/env node
/* quick-song-shots.mjs — QUICK SONGS (app/quicksongs.js, stage 1: the reader), 2026-12-09, in headless Chrome at
   1366x657 against a STUB Firestore (made-up songs only; signed in through the dev bypass; never reads live data).
   The page's own builtSongsSync() reads, checks and merges three made-up quick songs from the stub (no recording; a
   recording; a recording with `times`), each recording a made-up sine-tone mp3 stored as songFiles pieces, which the
   page's own songFileLoad() downloads and checks when Play is pressed. Every control is pressed with a real mouse
   click (CDP), so qsToggle, qsSetRate, qsSeek / qsSeekDone, qsBack and qsChordTap run as written.

     node tools/quick-song-shots.mjs                    run it, print each check (about 40 s)
     node tools/quick-song-shots.mjs --shots <dir>      also save a PNG of every state at 1366x657
     node tools/quick-song-shots.mjs --mp3 <file>       the recording to use (default: 75 s of sine tones made with
                                                        ffmpeg in a temporary folder; no real song)
     node tools/quick-song-shots.mjs --chrome <path>    Chrome binary (or CHROME=...)

   What it proves (each line ✓/✗):
     MERGE    the three docs merge as view 'quick' activities and are rows on Songs → More Play Along songs.
     SHEET    opened from the Songs page (songsLibraryOpen): under the Songs heading, the sheet in a monospace face,
              every line white-space: pre, chord lines and headers bold, the title line bigger; a long line scrolls
              sideways INSIDE the sheet (the page never scrolls sideways); no bar without a recording.
     PLAYER   the bar: Play, Back 10 s, the place, the four speeds with Normal pressed. Play: "Loading the song…" while
              the pieces come, then the recording plays at 1, pitch held; Slowest plays at 0.65; the slider moves the
              song; Back 10 s goes back ten seconds; Pause stops and keeps the place.
     STICKY   the page scrolled down by hand: the bar stays on screen, under the page's own bar.
     TIMES    a timed song: the chord being heard is marked, one at a time, filled in the Play button's colours
              (computed style), and its line is in view; a tap on a
              chord plays from that chord, marked at once.
     OUT      another page (the Songs page) stops it; Play into a live mic (window.coachMicLive) does nothing.
     SPANISH  the same views in Spanish: the bar's words and the directions line are the Spanish twins.
     LOOK     no page error (the wall's blocked outside files aside), no sideways scroll at 1366x657.
   Exit 0 when every check passes; 1 a check failed; 2 could not run. At most two headless-Chrome runs at a time
   (tools/chrome-wall.mjs). Not part of checks.mjs (Chrome); run it after a change to app/quicksongs.js or its CSS. */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHOTS = opt('--shots');
const J = JSON.stringify;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };
function findChrome(){
  const given = opt('--chrome') || process.env.CHROME;
  if (given) return given;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'] : ['/usr/bin/google-chrome', '/usr/bin/chromium'];
  return c.find(p => existsSync(p));
}
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
function serve(dir){
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    if (p === '/sw.js'){ res.writeHead(404); res.end(); return; }
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()){ res.writeHead(404); res.end('not found'); return; }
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
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)){ const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(J(m.error))) : res(m.result); } else if (m.method) handlers.forEach(h => h(m.method, m.params)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(J({ id: i, method, params })); });
  const evalJs = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || J(r.exceptionDetails)); return r.result.value; };
  return { send, evalJs, on: h => handlers.push(h), close: async () => { try { ws.close(); } catch {} } };
}
/* Outside files the wall blocks on every load, and the dev bypass's own refused writes: not the page's errors. */
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|offline|Could not reach|sw\.js|ServiceWorker/i;

/* ── the made-up songs ── */
const SHEET = [
  '# Made-Up Road',
  '[Intro]',
  'G    C    G    D',
  '',
  '[Verse 1]',
  'G           C          D',
  'Walking down a made-up road',
  'Em          C      D/F#   G',
  'Singing words that are not real',
  'G           C            D',
  'Every line a little test for you',
  'Em        C          D        G',
  'Nothing here was ever on the radio',
  '',
  '[Chorus]',
  'C     D     G     Em',
  'Hey hey hey, here we go',
  'Am7   D     Gsus2/B   Cmaj7',
  'Every chord a little test',
  'C     D           G                                                                                   Em',
  'A long line that runs past the edge of the sheet so it has to scroll sideways and never wrap at all, ok',
  '',
  '[Verse 2]',
  'G           C          D',
  'Back again on the made-up road',
  'Em          C      D/F#   G',
  'Same four chords and the same old words',
  '',
  '[Outro]',
  'G    C    G    D    G',
].join('\n');
const CHORD_RE = /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/;
const TOKENS = SHEET.split('\n').filter(l => { const w = l.trim().split(/\s+/).filter(Boolean); return w.length && w.every(x => CHORD_RE.test(x)); })
  .flatMap(l => l.trim().split(/\s+/));
const DUR = 75;
const TIMES = TOKENS.map((_, i) => Math.round((1 + i * (DUR - 4) / TOKENS.length) * 100) / 100);
const NOREC = { id: 'no-recording', bytes: 1, sha256: '0'.repeat(64), durationSec: 1, centsOff: 0 };

/* The page-side stub: the store, made-up docs and pieces; reads of a piece wait a little, so "Loading" shows. */
const STUB = String.raw`(async (P) => {
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  class FBlob { constructor(u){ this._u = new Uint8Array(u); } static fromUint8Array(u){ return new FBlob(u); } toUint8Array(){ return new Uint8Array(this._u); } }
  const store = new Map(), INC = '__inc', TS = { __ts: true }, count = { reads: 0, pieceReads: 0, writes: [] };
  window.__qsStore = store; window.__qsCount = count; window.__qsPieceMs = P.pieceMs;
  const clone = v => (v instanceof FBlob) ? v : (v && typeof v === 'object' && !(v instanceof Date)) ? (Array.isArray(v) ? v.map(clone) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]))) : v;
  const apply = (old, d) => { const out = Object.assign({}, old || {}); for (const [k, v] of Object.entries(d)) out[k] = (v && v[INC] != null) ? (Number(out[k]) || 0) + v[INC] : (v === TS ? new Date() : clone(v)); return out; };
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => clone(store.get(p)) });
  function docRef(p){ return { path: p, id: p.split('/').pop(),
    get: async () => { count.reads++; if (/\/pieces\//.test(p)){ count.pieceReads++; await new Promise(r => setTimeout(r, window.__qsPieceMs)); } return snapOf(p); },
    set: async (d, o) => { count.writes.push(p); store.set(p, apply(o && o.merge ? store.get(p) : {}, d)); },
    update: async d => { count.writes.push(p); store.set(p, apply(store.get(p), d)); },
    collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ return { doc: id => docRef(p + '/' + id) }; }
  const fdb = { collection: n => colRef(n) };
  P.docs.forEach(([path, data]) => store.set(path, data));
  P.pieces.forEach(([path, i, b64]) => store.set(path, { i, data: new FBlob(unb64(b64)) }));
  db = fdb; ensureDb = async () => fdb;
  window.firebase = Object.assign({}, window.firebase || {}, { firestore: Object.assign(function(){ return fdb; }, (window.firebase && window.firebase.firestore) || {}, { Blob: FBlob, FieldValue: { serverTimestamp: () => TS, increment: n => ({ [INC]: n }) } }) });
  await builtSongsSync();
  return (window.CLASS_ACTIVITIES || []).filter(a => P.ids.includes(a.id) && a.view === 'quick').map(a => a.id);
})`;

function makeMp3(){
  const given = opt('--mp3');
  if (given) return readFileSync(given);
  const dir = mkdtempSync(join(tmpdir(), 'gc-quick-song-mp3-'));
  const out = join(dir, 'made-up-tones.mp3');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc='0.3*sin(2*PI*(196+49*mod(floor(t/4)\\,4))*t)':s=44100:d=${DUR}`, '-ac', '1', '-b:a', '192k', out], { encoding: 'utf8' });
  if (r.status !== 0 || !existsSync(out)) return null;
  return readFileSync(out);
}

async function main(){
  const chrome = findChrome();
  if (!chrome){ console.error('quick-song-shots: no Chrome found (pass --chrome or set CHROME)'); return 2; }
  const mp3 = makeMp3();
  if (!mp3){ console.error('quick-song-shots: no recording (ffmpeg not found: pass --mp3 <file>)'); return 2; }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const sha = createHash('sha256').update(mp3).digest('hex');
  const PIECE = 900000;
  const songs = [
    { id: 'sb-qsnorec0001', title: 'Made-Up Road', audio: NOREC, song: { kind: 'sheet', text: SHEET } },
    { id: 'sb-qsrec000001', title: 'Another Made-Up Song', audio: { id: 'made-up-tones-' + sha.slice(0, 10), bytes: mp3.length, sha256: sha, durationSec: DUR, centsOff: 0 }, song: { kind: 'sheet', text: SHEET } },
    { id: 'sb-qstimed0001', title: 'A Timed Made-Up Song', audio: { id: 'made-up-tones-' + sha.slice(0, 10), bytes: mp3.length, sha256: sha, durationSec: DUR, centsOff: 0 }, song: { kind: 'sheet', text: SHEET, times: TIMES } },
  ];
  const docs = [], pieces = [], list = {};
  for (const s of songs){
    list[s.id] = 1;
    docs.push([`builtSongs/${s.id}`, { v: 1, title: s.title, artist: 'The Test Band', audio: s.audio, song: s.song, savedAt: new Date(0).toISOString() }]);
  }
  const aid = songs[1].audio.id, n = Math.ceil(mp3.length / PIECE);
  docs.push([`songFiles/${aid}`, { file: aid + '.mp3', bytes: mp3.length, sha256: sha, pieces: n, pieceBytes: PIECE, durationSec: DUR, state: 'ready' }]);
  for (let k = 0; k < n; k++) pieces.push([`songFiles/${aid}/pieces/${k}`, k, mp3.subarray(k * PIECE, Math.min(mp3.length, (k + 1) * PIECE)).toString('base64')]);
  docs.push(['builtSongsMeta/list', { songs: list, updatedAt: new Date(0).toISOString() }]);

  const { srv, port } = await serve(ROOT);
  await browserSlot('quick-song-shots');
  const prof = mkdtempSync(join(tmpdir(), 'gc-quick-song-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  const shots = [];
  let page;
  try {
    for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'quick-song-shots');
    page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map(a => a.value || a.description || '').join(' ')); });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const shot = async (name) => { shots.push(name); if (!SHOTS) return; const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100){ if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
    /* A real click at the middle of the element (a user gesture, as a student's). */
    const click = async (sel) => {
      const r = await js(`(() => { const e = document.querySelector(${J(sel)}); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
      if (!r) throw new Error('nothing to click: ' + sel);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
    };
    const noSideways = () => js(`document.documentElement.scrollWidth <= document.documentElement.clientWidth && (() => { const m = document.querySelector('.main'); return !m || m.scrollWidth <= m.clientWidth + 1; })()`);
    const now = () => js(`qsState ? Math.round(qsState.audio.currentTime * 100) / 100 : -1`);
    const open = async (id) => { await js(`songsLibraryOpen(${J(id)}); true`); return waitFor(`(() => { const q = document.querySelector('.qs[data-id=${J(id)}]'); return !!(q && q.getClientRects().length); })()`); };

    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await waitFor(`typeof devBypass === 'function' && typeof builtSongsSync === 'function' && document.readyState === 'complete'`, 20000);
    await js(`(() => { try { localStorage.clear(); } catch (e) {} return true; })()`);
    await js(`devBypass(); true`);
    ok(await waitFor(`getComputedStyle(document.getElementById('app')).display !== 'none'`, 15000), 'the app is up (dev bypass)');
    await sleep(800);
    const merged = await js(`${STUB}(${J({ docs, pieces, ids: songs.map(s => s.id), pieceMs: 700 })})`);
    ok(J(merged) === J(songs.map(s => s.id)), `MERGE: builtSongsSync() merged the ${songs.length} quick songs from the stub as view 'quick' (${merged.length})`);

    /* the Songs page */
    await js(`goExploreHash('songs'); true`);
    await waitFor(`!!document.querySelector('#songs-screen .sh-lib-table')`);
    const rows = await js(`[...document.querySelectorAll('#songs-screen .sh-lib-song')].filter(r => /qsnorec0001|qsrec000001|qstimed0001/.test(r.innerHTML)).length`);
    ok(rows === 3, `MERGE: Songs → More Play Along songs has a row for each (${rows} of 3)`);
    await js(`(() => { const r = [...document.querySelectorAll('#songs-screen .sh-lib-song')].find(r => /qsrec000001/.test(r.innerHTML)); if (r) r.scrollIntoView({ block: 'center' }); return true; })()`);
    await sleep(300);
    await shot('00-songs-page-rows');

    /* no recording */
    ok(await open(songs[0].id), 'SHEET: a tap on its row opens the song under the Songs heading');
    const look = await js(`(() => {
      const q = document.querySelector('.qs[data-id="sb-qsnorec0001"]'), sh = q.querySelector('.qs-sheet');
      const cs = e => getComputedStyle(e);
      const lines = [...q.querySelectorAll('.qs-line')];
      const ch = q.querySelector('.qs-chords'), wd = q.querySelector('.qs-words'), hd = q.querySelector('.qs-head'), ti = q.querySelector('.qs-title');
      return { mono: /mono|Consolas|Menlo/i.test(cs(sh).fontFamily), pre: lines.every(l => cs(l).whiteSpace === 'pre'), n: lines.length,
        chordBold: Number(cs(ch).fontWeight) >= 700, headBold: Number(cs(hd).fontWeight) >= 700, wordsPlain: Number(cs(wd).fontWeight) < 600,
        titleBig: parseFloat(cs(ti).fontSize) > parseFloat(cs(wd).fontSize) * 1.15, sideways: sh.scrollWidth > sh.clientWidth, bar: !!q.querySelector('.qs-bar'),
        head: (q.closest('.ca-card') && q.closest('.ca-card').previousElementSibling || {}).textContent || '', intro: (q.parentElement.querySelector('.coach-tip') || {}).textContent || '' };
    })()`);
    ok(look.mono && look.pre && look.n === SHEET.split('\n').length, `SHEET: ${look.n} lines in a monospace face, every one white-space: pre (never wrapped)`);
    ok(look.chordBold && look.headBold && look.wordsPlain && look.titleBig, `SHEET: chord lines and headers bold, words not, the title line bigger`);
    ok(look.sideways && await noSideways(), 'SHEET: the long line scrolls sideways inside the sheet; the page does not scroll sideways');
    ok(!look.bar && /from the sheet/.test(look.intro), `SHEET: no recording, no bar; its directions line: "${look.intro}"`);
    await shot('01-no-recording');

    /* a recording */
    ok(await open(songs[1].id), 'PLAYER: the song with a recording opens');
    const bar = await js(`(() => { const q = document.querySelector('.qs[data-id="sb-qsrec000001"]'); const b = q.querySelector('.qs-bar'); const r = b.getBoundingClientRect();
      return { in: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, play: !!b.querySelector('.qs-play'), back: !!b.querySelector('.qs-back'), pos: !!b.querySelector('.qs-pos'),
        speeds: [...b.querySelectorAll('.qs-speed')].map(e => e.textContent + (e.getAttribute('aria-pressed') === 'true' ? '*' : '')), time: b.querySelector('.qs-time').textContent, h: Math.round(r.height) }; })()`);
    ok(bar.in && bar.play && bar.back && bar.pos && J(bar.speeds) === J(['Slowest', 'Slower', 'Slow', 'Normal*']) && bar.time === '0:00 / 1:15',
      `PLAYER: the bar on screen (${bar.h} px tall): Play, Back 10 s, the place ${bar.time}, the speeds ${bar.speeds.join(' / ')} (Normal pressed)`);
    await shot('02-recording-before-play');
    await click('.qs[data-id="sb-qsrec000001"] .qs-play');
    const loading = await waitFor(`/Loading|%/.test((document.querySelector('.qs[data-id="sb-qsrec000001"] .sf-line') || {}).textContent || '')`, 3000);
    const loadLine = await js(`(document.querySelector('.qs[data-id="sb-qsrec000001"] .sf-line') || {}).textContent || ''`);
    ok(loading, `PLAYER: while the pieces come, the bar says "${loadLine}"`);
    await shot('03-loading');
    ok(await waitFor(`qsState && qsState.audio.currentTime > 2`, 20000), 'PLAYER: the file came, was checked, and plays');
    const p1 = await js(`({ rate: qsState.audio.playbackRate, pitch: qsState.audio.preservesPitch !== false, src: /^blob:/.test(qsState.audio.src), label: document.querySelector('.qs[data-id="sb-qsrec000001"] .qs-play').textContent.trim(), line: document.querySelector('.qs[data-id="sb-qsrec000001"] .sf-line').textContent })`);
    ok(p1.rate === 1 && p1.pitch && p1.src && /Pause/.test(p1.label) && p1.line === '', `PLAYER: at Normal (rate ${p1.rate}, pitch held, the page's own copy), the button says "${p1.label}", the loading line gone`);
    await shot('04-playing-normal');
    await click('.qs[data-id="sb-qsrec000001"] .qs-speed[data-rate="0.65"]');
    const t0 = await now(); await sleep(2000); const t1 = await now();
    const p2 = await js(`({ rate: qsState.audio.playbackRate, pitch: qsState.audio.preservesPitch !== false, pressed: [...document.querySelectorAll('.qs[data-id="sb-qsrec000001"] .qs-speed')].map(e => e.getAttribute('aria-pressed')).join() })`);
    ok(p2.rate === 0.65 && p2.pitch && p2.pressed === 'true,false,false,false' && t1 - t0 > 0.9 && t1 - t0 < 1.8, `PLAYER: Slowest: rate ${p2.rate}, pitch held, 2 s of clock moved the song ${(t1 - t0).toFixed(2)} s`);
    await shot('05-playing-slowest');
    await js(`(() => { const i = document.querySelector('.qs[data-id="sb-qsrec000001"] .qs-pos'); i.value = '40'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    const s1 = await now();
    await click('.qs[data-id="sb-qsrec000001"] .qs-back');
    await sleep(150);
    const s2 = await now();
    ok(s1 >= 40 && s1 < 41 && s2 >= 30 && s2 < 31.2, `PLAYER: the slider took the song to ${s1} s; Back 10 s to ${s2} s`);
    await shot('06-after-back-10s');
    /* STICKY: the page scrolled down by hand */
    await js(`(() => { const m = document.querySelector('.main'); const box = m && m.scrollHeight > m.clientHeight ? m : document.scrollingElement; box.scrollBy(0, 420); return true; })()`);
    await sleep(400);
    const st = await js(`(() => { const q = document.querySelector('.qs[data-id="sb-qsrec000001"]'); const b = q.querySelector('.qs-bar').getBoundingClientRect(); const s = q.querySelector('.qs-sheet').getBoundingClientRect();
      const tb = document.querySelector('#class-activities-screen .page-topbar'); const t = tb ? tb.getBoundingClientRect() : { bottom: 0 };
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), sheetTop: Math.round(s.top), under: Math.round(t.bottom), playing: !!qsState }; })()`);
    ok(st.top >= 0 && st.bottom <= 657 && st.sheetTop < st.top && st.top >= st.under - 1 && st.playing, `STICKY: scrolled down, the bar stays on screen at ${st.top}-${st.bottom} px under the page's bar (${st.under} px); the sheet runs under it (its top at ${st.sheetTop})`);
    await shot('07-scrolled-bar-stays');
    await click('.qs[data-id="sb-qsrec000001"] .qs-play');
    await sleep(200);
    const ps = await js(`({ st: qsState, at: Number(document.querySelector('.qs[data-id="sb-qsrec000001"]').dataset.at), label: document.querySelector('.qs[data-id="sb-qsrec000001"] .qs-play').textContent.trim() })`);
    ok(ps.st === null && ps.at > 30 && /Play/.test(ps.label), `PLAYER: Pause stops it and keeps the place (${ps.at} s); the button says "${ps.label}"`);

    /* times */
    ok(await open(songs[2].id), 'TIMES: the timed song opens');
    await click('.qs[data-id="sb-qstimed0001"] .qs-play');
    ok(await waitFor(`!!document.querySelector('.qs[data-id="sb-qstimed0001"] .qs-now') && qsState && qsState.audio.currentTime > 6`, 20000), 'TIMES: playing, a chord is marked');
    const mk = await js(`(() => { const q = document.querySelector('.qs[data-id="sb-qstimed0001"]'); const n = q.querySelectorAll('.qs-now'); const e = n[0]; const r = e.closest('.qs-line').getBoundingClientRect();
      const t = qsState.audio.currentTime; return { n: n.length, i: Number(e.dataset.i), name: e.textContent, t, inView: r.top >= 0 && r.bottom <= innerHeight, bg: getComputedStyle(e).backgroundColor, fg: getComputedStyle(e).color, playBg: getComputedStyle(q.querySelector('.qs-play')).backgroundColor, playFg: getComputedStyle(q.querySelector('.qs-play')).color }; })()`);
    const want = (() => { let k = -1; TIMES.forEach((x, j) => { if (x <= mk.t + 0.05) k = j; }); return k; })();
    ok(mk.n === 1 && Math.abs(mk.i - want) <= 1 && mk.name === TOKENS[mk.i] && mk.inView && mk.bg !== 'rgba(0, 0, 0, 0)' && mk.bg === mk.playBg && mk.fg === mk.playFg, `TIMES: one chord marked (#${mk.i} ${mk.name} at ${mk.t.toFixed(2)} s; ${want} by the times), filled in the Play button's colours (${mk.fg} on ${mk.bg}), its line in view`);
    await shot('08-timed-chord-marked');
    const far = TOKENS.length - 3;
    await click(`.qs[data-id="sb-qstimed0001"] .qs-seek[data-i="${far}"]`);
    await sleep(250);
    const tp = await js(`({ t: qsState ? qsState.audio.currentTime : -1, i: Number((document.querySelector('.qs[data-id="sb-qstimed0001"] .qs-now') || { dataset: {} }).dataset.i), inView: (() => { const e = document.querySelector('.qs[data-id="sb-qstimed0001"] .qs-now'); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })() })`);
    ok(Math.abs(tp.t - TIMES[far]) < 0.6 && tp.i === far && tp.inView, `TIMES: a tap on chord #${far} (${TOKENS[far]}) plays from ${TIMES[far]} s (${tp.t.toFixed(2)}), marked at once, in view`);
    await shot('09-timed-after-tap');

    /* out */
    await js(`goExploreHash('songs'); true`);
    await sleep(300);
    ok(await js(`qsState === null`), 'OUT: another page (Songs) stops the song');
    ok(await open(songs[1].id), 'OUT: opened again');
    await js(`window.coachMicLive = true; true`);
    await click('.qs[data-id="sb-qsrec000001"] .qs-play');
    await sleep(400);
    ok(await js(`qsState === null`), 'OUT: Play while a mic is live (window.coachMicLive) does nothing');
    await js(`window.coachMicLive = false; true`);

    /* Spanish */
    await js(`setLang('es'); true`);
    ok(await open(songs[1].id), 'SPANISH: the song opens in Spanish');
    const es = await js(`(() => { const q = document.querySelector('.qs[data-id="sb-qsrec000001"]'); return { speeds: [...q.querySelectorAll('.qs-speed')].map(e => e.textContent), play: q.querySelector('.qs-play').textContent.trim(), back: q.querySelector('.qs-back').textContent.trim(), intro: (q.parentElement.querySelector('.coach-tip') || {}).textContent || '', title: (document.querySelector('.ca-card[data-id="sb-qsrec000001"] .ca-card-title') || {}).textContent || '' }; })()`);
    const esWant = await js(`({ speeds: ['ca.cardSlowest', 'ca.cardSlower', 'ca.cardSlow', 'ca.cardNormal'].map(k => tIn(k, 'es')), back: tIn('qs.back', 'es'), intro: tIn('qs.intro', 'es'), play: tIn('ca.cardPlay', 'es') })`);
    ok(J(es.speeds) === J(esWant.speeds) && es.back.includes(esWant.back) && es.intro === esWant.intro && es.play.includes(esWant.play), `SPANISH: ${es.play} · ${es.back} · ${es.speeds.join(' / ')}; "${es.intro}"`);
    ok(await noSideways(), 'SPANISH: no sideways scroll');
    await shot('10-spanish-recording');
    ok(await open(songs[2].id), 'SPANISH: the timed song');
    await click('.qs[data-id="sb-qstimed0001"] .qs-play');
    await waitFor(`!!document.querySelector('.qs[data-id="sb-qstimed0001"] .qs-now') && qsState && qsState.audio.currentTime > 3`, 15000);
    await shot('11-spanish-timed-playing');
    await js(`qsStop(); setLang('en'); true`);

    const real = errs.filter(e => !NOISE.test(e));
    ok(!real.length, `LOOK: no page error${real.length ? ': ' + real.slice(0, 3).join(' | ') : ''}`);
    /* The wall's verdict: nonzero (it prints its own lines) when a request left 127.0.0.1 or a Firebase app started. */
    if (await wall.finish(0)) ok(false, 'the wall: a request left 127.0.0.1 or a Firebase app started (above)');
  } catch (e) {
    ok(false, 'the run stopped: ' + (e && e.message || e));
  } finally {
    if (page) await page.close();
    try { proc.kill(); } catch {}
    srv.close();
  }
  console.log(`quick-song-shots: ${pass} of ${pass + fail} checks pass${SHOTS ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fail ? 1 : 0;
}
process.exit(await main());
