#!/usr/bin/env node
/* quick-song-console-shots.mjs — the console's QUICK SONG page (teacher-quicksong.js, quick songs stage 2,
   2026-12-09; the chords placed by listening, teacher-quicksong-listen.js, stage 3, 2026-12-10) in headless Chrome at 1366x657 against a STUB Firestore (made-up songs only; the console booted with a
   stub teacher, the student page through the dev bypass; never reads live data). Every control is pressed with a real
   mouse click (CDP) or real typing (Input.insertText); files go in through the page's own file inputs
   (DOM.setFileInputFiles), so the page's routes run as written: sbClick / sbInput / sbChange → tqsAct, tqsInput,
   tqsPickMp3 (the REAL levelling: sbCents, sbLevel, the lamejs encoder in a Worker), tqsReadPdf (the vendored pdf.js),
   tqsPublish (the Song files writer, then one transaction on the stub).

     node tools/quick-song-console-shots.mjs                 run it, print each check (about a minute)
     node tools/quick-song-console-shots.mjs --shots <dir>   also save a PNG of every state at 1366x657
     node tools/quick-song-console-shots.mjs --chrome <path> Chrome binary (or CHROME=...)

   The recordings are made in a temporary folder: the song is the made-up chart's own chords, one a second
   (tools/quick-song-listen-sim.mjs's synth, an mp3 by ffmpeg), so the page can place them; the record refused is a
   sine tone at 452 Hz (46 cents sharp). The pdfs are tools/made-pdf.mjs's (a made-up chord sheet, and one with no
   text at all).
   What it checks (each line ✓/✗): the Song builder's list has ONE "+ New song" (the New song page, "Quick song" until 2026-12-11); the empty page; a pasted chart drawn by
   the student's renderer in the preview; a problem shown beside its field with Publish off; a pdf read into the box,
   a pdf with no text said plainly; a record off pitch refused; a record levelled (the status line while it runs);
   Publish (the stub holds the song, the list and the recording's pieces); the list's "Quick" tag; an edit; the
   preview's bar sticking inside its box; STAGE 3: the chords placed after levelling (the switch on, its line, the
   times against where each chord is played), another song's chart refused (the switch greyed, one line), a chart that
   says it skips chords ("Repeat chorus": no times, the line names the line; review 3, R3-1), an intro written as bars
   ("| G | D |", drawn as words: placed all the same, the switch on, and one note names the line; the lead, review 7), the switch off and on, Publish carrying the times, the edit's chords placed again before it publishes, the preview and the
   student's sheet marking the chord being played, and a 6-minute recording's listening TIMED in this Chrome; R1-4: in the console's Songs view the quick song's bar sticks UNDER the
   console header, never over it; a reason for no field drawn just above the Publish button (review 2, R2-3); a song
   request's "Make the song" button (its page clean until something is typed: review 2, R2-4); STAGE 4, the words by listening
   (tools/quick-song-lyrics-walk.mjs, its header lists what it checks: the console's button and the words tab it opens,
   lyrics.html on its own, its policy, no request before the press; the engine a stand-in served at lyrics/engine.js); the
   PRACTICE CARD switch (auto practice card stage B, tools/quick-song-card-walk.mjs: its header lists what it checks;
   --no-card skips it);
   then the STUDENT page on the same store: the
   song on Songs → More Play Along songs, opened, playing. No page error; the wall (no request leaves 127.0.0.1, no
   Firebase app starts). Exit 0 when every check passes; 1 a check failed; 2 could not run. At most two headless-Chrome
   runs at a time (tools/chrome-wall.mjs). Not part of checks.mjs (Chrome). */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';
import { madePdf } from './made-pdf.mjs';
import { synth, wavOf } from './quick-song-listen-sim.mjs';
import { lyricsWalk, lyricsServe } from './quick-song-lyrics-walk.mjs';
import { cardWalk, cardMp3s } from './quick-song-card-walk.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHOTS = opt('--shots');
const J = JSON.stringify;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.mjs': 'text/javascript; charset=utf-8' };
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
    const ly = lyricsServe(p);
    if (ly){ res.writeHead(200, { 'content-type': ly.type, 'cache-control': 'no-store' }); res.end(ly.body); return; }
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
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|offline|Could not reach|sw\.js|ServiceWorker/i;

/* ── the made-up chart ── */
const CHART = [
  '# Made-Up Harbour',
  '[Verse 1]',
  'G\t\tC          D   ',
  'Rowing out on a made-up sea',
  'Em          C          D',
  'Every word is only a test for me',
  '',
  '[Chorus]',
  'C       D        G       Em',
  'Sing it loud, it is not a real song',
  'C       D           G',
  'Made up words to play along',
  '',
  '[Verse 2]',
  'G           C          D',
  'Back again on the made-up sea',
  'Em          C      D/F#   G',
  'Same four chords for you and me',
  '',
  '[Chorus]',
  'C       D        G       Em',
  'Sing it loud, it is not a real song',
  'C       D           G',
  'Made up words to play along',
  '',
  '[Verse 3]',
  'G           C          D',
  'Out once more on the made-up tide',
  'Em          C      D/F#   G',
  'Nothing here but a test inside',
  '',
  '[Outro]',
  'G    C    G    D    G',
].join('\r\n');
const CHORD_LINES = CHART.split('\r\n').filter(l => { const w = l.trim().split(/\s+/).filter(Boolean); return w.length && w.every(x => /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/.test(x)); }).length;
/* Stage 3: the chart's chord names in reading order (quickSongCheck's count), and the edit below adds two more. The
   made-up recording plays all of them, one a second after a second of silence: the chart as pasted lacks only its
   last two (an ending it does not write down), the edited chart has every one. */
const isChordLine = l => { const w = l.trim().split(/\s+/).filter(Boolean); return w.length > 0 && w.every(x => /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/.test(x)); };
const EDIT_ADD = '\r\nC       D\r\nOne more made-up line at the end';
const TOKENS = (CHART + EDIT_ADD).split('\r\n').filter(isChordLine).flatMap(l => l.trim().split(/\s+/));
const SONG_LEAD = 1, SONG_EACH = 1;
const TRUTH = TOKENS.map((c, i) => SONG_LEAD + i * SONG_EACH);
const PDF_LINES = ['[Intro]', 'A    D    E    A', '[Verse]', 'A           D          E', 'A made up line read from a pdf', 'F#m         D          E', 'Another made up line for the test'];

/* The console's stub store: docs, transactions, batches, Blobs and server times; everything the quick page writes lands here. */
const STUB = String.raw`(() => {
  class FBlob { constructor(u){ this._u = new Uint8Array(u); } static fromUint8Array(u){ return new FBlob(u); } toUint8Array(){ return new Uint8Array(this._u); } }
  const TS = { __ts: 1 }, store = new Map(), writes = [];
  window.__store = store; window.__writes = writes; window.__FBlob = FBlob;
  const stamp = v => v === TS ? { __at: Date.now() } : v;
  const clone = v => (v instanceof FBlob) ? v : (v && typeof v === 'object') ? (Array.isArray(v) ? v.map(clone) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(stamp(x))]))) : v;
  const out = v => (v instanceof FBlob) ? v : (v && typeof v === 'object') ? (v.__at ? { toMillis: () => v.__at, toDate: () => new Date(v.__at) } : Array.isArray(v) ? v.map(out) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, out(x)]))) : v;
  const merge = (a, d) => { const o = Object.assign({}, a || {}); for (const [k, v] of Object.entries(d)) o[k] = v && v.__inc != null ? (Number(o[k]) || 0) + v.__inc : clone(stamp(v)); return o; };
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => store.has(p) ? out(store.get(p)) : undefined, ref: docRef(p) });
  function docRef(p){ return { path: p, id: p.split('/').pop(), get: async () => snapOf(p),
    set: async (d, o) => { writes.push('set ' + p); store.set(p, o && o.merge ? merge(store.get(p), d) : clone(d)); },
    update: async d => { writes.push('set ' + p); store.set(p, merge(store.get(p), d)); },
    delete: async () => { writes.push('del ' + p); store.delete(p); }, collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ const q = { doc: id => docRef(p + '/' + id), orderBy: () => q, limit: () => q, where: () => q,
    get: async () => { const docs = [...store.keys()].filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).indexOf('/') < 0).sort().map(snapOf); return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; } }; return q; }
  const fdb = { collection: n => colRef(n),
    runTransaction: async fn => { const ops = []; const r = await fn({ get: x => x.get(), set: (x, d, o) => ops.push(() => x.set(d, o)), update: (x, d) => ops.push(() => x.update(d)), delete: x => ops.push(() => x.delete()) }); for (const f of ops) await f(); return r; },
    batch: () => { const ops = []; return { set: (x, d, o) => ops.push(() => x.set(d, o)), update: (x, d) => ops.push(() => x.update(d)), delete: x => ops.push(() => store.has(x.path) ? x.delete() : null), commit: async () => { for (const f of ops) await f(); } }; } };
  window.db = fdb; try { db = fdb; } catch (e) {}
  window.ensureDb = async () => fdb; try { ensureDb = window.ensureDb; } catch (e) {}
  window.firebase = window.firebase || {};
  firebase.firestore = Object.assign(firebase.firestore || {}, { Blob: FBlob, FieldValue: { serverTimestamp: () => TS, delete: () => ({ __del: true }), increment: n => ({ __inc: n }) }, FieldPath: { documentId: () => '__name__' } });
  store.set('config/class', { configVersion: 1, gamesEnabled: true, gameOverrides: {}, activityBoard: {}, activityBoardSeeded: true });
  const wk = 'stubreq_2026-W50';
  store.set('songRequests/' + wk, { uid: 'stub-student', name: 'Test Student', email: 'student@example.test', period: '7', week: '2026-W50', videoId: 'aaaaaaaaaaa',
    url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', title: 'A Made-Up Request', lyricsOk: true, subjectOk: true, reason: '', state: 'asked', note: '', createdAt: { __at: Date.now() - 86400000 } });
  window.confirm = m => { (window.__confirms = window.__confirms || []).push(String(m)); return true; };
  window.alert = m => { (window.__alerts = window.__alerts || []).push(String(m)); };
  return true;
})()`;
/* The student page's stub: the console's store handed over (songs, the list, the recording's head and pieces). */
const STUDENT_STUB = String.raw`(async (P) => {
  class FBlob { constructor(u){ this._u = new Uint8Array(u); } static fromUint8Array(u){ return new FBlob(u); } toUint8Array(){ return new Uint8Array(this._u); } }
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const store = new Map();
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => store.get(p) });
  function docRef(p){ return { path: p, id: p.split('/').pop(), get: async () => snapOf(p), set: async (d, o) => { store.set(p, Object.assign({}, o && o.merge ? store.get(p) : {}, d)); }, update: async d => { store.set(p, Object.assign({}, store.get(p), d)); }, collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ return { doc: id => docRef(p + '/' + id) }; }
  const fdb = { collection: n => colRef(n) };
  P.docs.forEach(([path, data]) => store.set(path, data));
  P.pieces.forEach(([path, i, b64]) => store.set(path, { i, data: new FBlob(unb64(b64)) }));
  db = fdb; ensureDb = async () => fdb;
  window.firebase = Object.assign({}, window.firebase || {}, { firestore: Object.assign(function(){ return fdb; }, (window.firebase && window.firebase.firestore) || {}, { Blob: FBlob, FieldValue: { serverTimestamp: () => new Date(), increment: n => n } }) });
  await builtSongsSync();
  return (window.CLASS_ACTIVITIES || []).filter(a => a.view === 'quick').map(a => a.id);
})`;

function tones(dir){
  const make = (hz, name) => {
    const out = join(dir, name);
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:sample_rate=44100:duration=24`, '-af', 'volume=0.4', '-ac', '2', '-b:a', '192k', out], { encoding: 'utf8' });
    return r.status === 0 && existsSync(out) ? out : null;
  };
  /* the made-up song: every chord name of the edited chart, one a second, after a second of silence */
  const song = (() => {
    const wav = join(dir, 'made-up-song.wav'), out = join(dir, 'made-up-song.mp3');
    writeFileSync(wav, wavOf(synth(TOKENS.map(c => [c, SONG_EACH]), { fs: 44100, lead: SONG_LEAD, tail: 1, seed: 21, stereo: true })));
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-ar', '44100', '-ac', '2', '-b:a', '192k', out], { encoding: 'utf8' });
    return r.status === 0 && existsSync(out) ? out : null;
  })();
  return { good: song, sharp: make(452, 'made-up-tone-452.mp3') };
}

async function main(){
  const chrome = findChrome();
  if (!chrome){ console.error('quick-song-console-shots: no Chrome found (pass --chrome or set CHROME)'); return 2; }
  const tmp = mkdtempSync(join(tmpdir(), 'gc-quick-console-'));
  const mp3 = tones(tmp);
  if (!mp3.good || !mp3.sharp){ console.error('quick-song-console-shots: ffmpeg could not make the made-up recordings'); return 2; }
  const cardFiles = args.includes('--no-card') ? null : cardMp3s(tmp);
  const pdfText = join(tmp, 'made-up-chords.pdf'), pdfScan = join(tmp, 'made-up-scan.pdf');
  writeFileSync(pdfText, madePdf(PDF_LINES)); writeFileSync(pdfScan, madePdf([]));
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });

  const { srv, port } = await serve(ROOT);
  await browserSlot('quick-song-console-shots');
  const prof = mkdtempSync(join(tmpdir(), 'gc-quick-console-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  const shots = [];
  let page;
  try {
    for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'quick-song-console-shots');
    page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map(a => a.value || a.description || '').join(' ')); });
    /* The page's own "Leave site?" (teacher-quicksong.js's beforeunload, a quick song not published): counted, then
       answered Leave, so the walk can go on to the student page. */
    const dialogs = [];
    page.on((m, p) => { if (m === 'Page.javascriptDialogOpening'){ dialogs.push(p.type); page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); } });
    await page.send('Runtime.enable'); await page.send('Page.enable'); await page.send('DOM.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const shot = async (name, on = page) => { shots.push(name); if (!SHOTS) return; await sleep(120); const r = await on.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100){ if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
    const click = async (sel) => {
      const r = await js(`(() => { const e = document.querySelector(${J(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
      if (!r) throw new Error('nothing to click: ' + sel);
      await sleep(60);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
    };
    const typeInto = async (sel, text, replace) => {
      await js(`(() => { const e = document.querySelector(${J(sel)}); e.scrollIntoView({ block: 'center' }); e.focus(); ${replace ? 'e.select();' : 'e.setSelectionRange(e.value.length, e.value.length);'} return true; })()`);
      await page.send('Input.insertText', { text });
    };
    const setFile = async (sel, path) => {
      const { root } = await page.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
      if (!nodeId) throw new Error('no file input ' + sel);
      await page.send('DOM.setFileInputFiles', { nodeId, files: [path] });
    };
    const scrollTo = async (sel, block = 'start') => { await js(`(() => { const e = document.querySelector(${J(sel)}); if (e) e.scrollIntoView({ block: ${J(block)} }); if (${J(block)} === 'start') window.scrollBy(0, -70); return true; })()`); await sleep(200); };
    const noSideways = () => js(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`);
    const idle = () => waitFor(`!sbBusy && !(tqs && tqs.pdfReading)`, 60000);

    /* ── the console ── */
    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?teacher=true` });
    for (let i = 0; i < 80; i++){ await sleep(150); if (await js(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`).catch(() => false)) break; }
    await js(`ensureTeacherJs()`);
    await waitFor(`typeof showTeacherApp === 'function' && typeof tqsAct === 'function'`, 15000);
    await js(STUB);
    await js(`try { currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }; } catch (e) {} showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; }); true`);
    await waitFor(`!!document.querySelector('#t-grid-container [data-ta-list], #t-grid-container [data-tdy]')`, 20000);
    await js(`setTeacherView('songbuilder'); true`);
    ok(await waitFor(`!!document.querySelector('.ta-list [data-sb-act="quick-new"]') && !document.querySelector('.ta-list [data-sb-act="new"]') && sbDrafts !== null`, 10000), 'the Song builder\'s list has ONE "+ New song" (the New song page; the 7 steps only from the start screen\'s link)');
    await click('.ta-list [data-sb-act="quick-new"]');
    ok(await waitFor(`!!document.querySelector('[data-tqs]')`), '"+ New song" opens the one-page form');
    const empty = await js(`({ why: [...document.querySelectorAll('[data-tqs-why]')].filter(e => !e.hidden).length, pub: document.querySelector('[data-tqs-pub]').disabled, line: document.querySelector('[data-tqs-pubwhy]').textContent, pv: !!document.querySelector('.tqs-pv-empty') })`);
    ok(empty.why === 0 && empty.pub && empty.line === 'Paste the chart to start.' && empty.pv, `the empty page: no reasons yet, Publish off ("${empty.line}"), the preview waiting`);
    await js(`window.scrollTo(0, 0); true`); await shot('01-empty-page');

    await typeInto('[data-tqs-field="title"]', 'Made-Up Harbour');
    await typeInto('[data-tqs-field="artist"]', 'The Test Band');
    await typeInto('[data-tqs-field="text"]', CHART);
    await sleep(600);
    const pasted = await js(`({ sheet: !!document.querySelector('.tqs-pv .qs .qs-sheet'), chords: document.querySelectorAll('.tqs-pv .qs-chords').length, title: (document.querySelector('.tqs-pv .sb-pv-title') || {}).textContent,
      pub: document.querySelector('[data-tqs-pub]').disabled, intro: (document.querySelector('.tqs-pv .coach-tip') || {}).textContent, focus: document.activeElement && document.activeElement.dataset.tqsField })`);
    ok(pasted.sheet && pasted.chords === CHORD_LINES && /Made-Up Harbour/.test(pasted.title) && !pasted.pub && pasted.focus === 'text', `a pasted chart: the student's view in the preview (${pasted.chords} chord lines, "${pasted.title}"), Publish on, the caret still in the box`);
    await scrollTo('[data-tqs-field="text"]'); await shot('02-chart-pasted');
    await scrollTo('.tqs-pvh'); await shot('03-preview');

    /* a problem beside its field */
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); window.__keep = e.value; e.value = 'Only words here and no chord names at all'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await js(`(() => { const e = document.querySelector('[data-tqs-field="title"]'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(300);
    const prob = await js(`({ text: document.querySelector('[data-tqs-why="text"]').textContent, title: document.querySelector('[data-tqs-why="title"]').textContent, pub: document.querySelector('[data-tqs-pub]').disabled, line: document.querySelector('[data-tqs-pubwhy]').textContent })`);
    ok(prob.text === 'No chord line yet: a chord line is a line with only chord names, like G  D  Em  C' && prob.title === 'Type the song\'s title.' && prob.pub, `problems beside their fields: "${prob.title}" / "${prob.text.slice(0, 40)}…"; Publish off ("${prob.line}")`);
    await js(`window.scrollTo(0, 0); true`); await shot('04-problem-by-its-field');

    /* Read a pdf */
    await setFile('[data-tqs-pdf]', pdfScan); await idle(); await sleep(200);
    const scan = await js(`tqs.textNote`);
    ok(/^made-up-scan\.pdf has no text to read: it is a picture/.test(scan), `a pdf with no text: "${scan.slice(0, 70)}…"`);
    await setFile('[data-tqs-pdf]', pdfText); await idle(); await sleep(500);
    const pdf = await js(`({ note: tqs.textNote, text: tqs.text, box: document.querySelector('[data-tqs-field="text"]').value, chords: document.querySelectorAll('.tqs-pv .qs-chords').length })`);
    ok(/^\d+ lines read from made-up-chords\.pdf/.test(pdf.note) && /A made up line read from a pdf/.test(pdf.box) && pdf.chords === 3, `a chords pdf read into the box (${pdf.note.slice(0, 40)}…), ${pdf.chords} chord lines in the preview`);
    await scrollTo('[data-tqs-field="text"]'); await shot('05-pdf-read-in');
    /* back to the pasted chart and the title */
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = window.__keep; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await typeInto('[data-tqs-field="title"]', 'Made-Up Harbour', true);
    await sleep(300);

    /* the recording: one off pitch, then one on */
    await setFile('[data-tqs-mp3]', mp3.sharp); await idle(); await sleep(200);
    const sharp = await js(`({ note: tqs.recNote, rec: tqs.rec })`);
    ok(sharp.rec === null && /^This record is \d+(\.\d)? cents above A = 440\. A song more than 10 cents off cannot be published\. Send the mp3 to Claude/.test(sharp.note), `a record off pitch refused: "${sharp.note.slice(0, 60)}…"`);
    await scrollTo('.tqs-rec'); await shot('06-recording-refused-off-pitch');
    await setFile('[data-tqs-mp3]', mp3.good);
    const levelling = await waitFor(`sbBusy === 'level' && /Encoding|Measuring|Decoding|Levelling|try/.test((document.querySelector('[data-sb-status]') || {}).textContent || '')`, 15000);
    const st = await js(`(document.querySelector('[data-sb-status]') || {}).textContent || ''`);
    ok(levelling, `while it levels, the status line: "${st}"`);
    await js(`window.scrollTo(0, 0); true`); await shot('07-recording-levelling');
    await idle(); await sleep(300);
    const rec = await js(`({ a: tqs.rec && tqs.rec.audio, note: tqs.recNote, bar: !!document.querySelector('.tqs-pv .qs-bar'), pub: document.querySelector('[data-tqs-pub]').disabled, line: document.querySelector('[data-tqs-pubwhy]').textContent })`);
    ok(rec.a && new RegExp('^' + await js('tqs.id') + '-[0-9a-f]{8}$').test(rec.a.id) && Math.abs(rec.a.centsOff) <= 2 && rec.bar && !rec.pub && /^Levelled: /.test(rec.note),
      `the record levelled: ${rec.a && rec.a.id}, ${rec.a && rec.a.gainDb} dB, ${rec.a && rec.a.centsOff} cents; the preview has the bar; Publish on ("${rec.line}")`);
    /* Stage 3: the chords placed by listening once it is levelled */
    const placed = await waitFor(`tqsListenNow().state === 'ok'`, 30000);
    await waitFor(`!!document.querySelector('.tqs-pv .qs[data-timed="1"]')`, 3000);
    const pl = await js(`(() => { const n = tqsListenNow(), b = document.querySelector('[data-tqs-markbox]'), l = document.querySelector('[data-tqs-markline]');
      return { state: n.state, conf: n.conf, times: n.times, on: !!b && b.checked && !b.disabled, label: b ? b.parentNode.textContent.trim() : '', line: l ? l.textContent : '', timed: !!document.querySelector('.tqs-pv .qs[data-timed="1"]') }; })()`);
    const chartN = TOKENS.length - 2, nearN = (pl.times || []).filter((t, i) => Math.abs(t - TRUTH[i]) <= 0.5).length;
    ok(placed && pl.on && pl.label === 'Mark the chords as the song plays' && pl.line === 'Placed by listening to the recording. The right line is marked only if the chart writes out every part the recording plays, repeats included.' && pl.times.length === chartN && nearN >= chartN - 2 && pl.timed,
      `stage 3: levelled, the chords placed by listening: ${nearN} of ${chartN} within 0.5 s of where they are played (the chart leaves out the ending the recording plays: its last chords are drawn over it; confidence ${pl.conf}); the switch on, its line, the preview timed${placed && pl.on && pl.timed && pl.times.length === chartN ? '' : ' ✗ ' + J({ placed, on: pl.on, label: pl.label, line: pl.line, n: (pl.times || []).length, timed: pl.timed })}`);
    await scrollTo('.tqs-rec'); await shot('08-ready-to-publish');
    await scrollTo('[data-tqs-mark]'); await shot('08b-chords-placed');
    /* another song's chart on this recording: refused */
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); window.__keep2 = e.value; e.value = ${J(PDF_LINES.join('\n'))}; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const lowSeen = await waitFor(`tqsListenNow().state === 'low'`, 15000);
    const low = await js(`(() => { const n = tqsListenNow(), b = document.querySelector('[data-tqs-markbox]'); return { conf: n.conf, off: !!b && b.disabled && !b.checked, line: document.querySelector('[data-tqs-markline]').textContent, times: 'times' in tqsDocOf().song }; })()`);
    ok(lowSeen && low.off && !low.times && low.line === 'The recording and the chart do not line up well enough to mark the chords, so students get the sheet with its recording and no chord marked.',
      `another song's chart (A D E F#m) on this recording: confidence ${low.conf}, no times, the switch greyed, one line says so`);
    await scrollTo('[data-tqs-mark]'); await shot('08c-poor-match');
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = window.__keep2; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await waitFor(`tqsListenNow().state === 'ok'`, 15000);
    /* Review 3, R3-1: a chart that says it skips chords ("Repeat chorus" on its last line): no times, the switch
       greyed, one line names the line */
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = window.__keep2.replace(/\\s+$/, '') + '\\nRepeat chorus'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const skipSeen = await waitFor(`tqsListenNow().state === 'skips'`, 5000);
    const sk = await js(`(() => { const b = document.querySelector('[data-tqs-markbox]'); return { n: document.querySelector('[data-tqs-field="text"]').value.split('\\n').length, off: !!b && b.disabled && !b.checked, line: document.querySelector('[data-tqs-markline]').textContent, times: 'times' in tqsDocOf().song }; })()`);
    ok(skipSeen && sk.off && !sk.times && sk.line === `The chart skips chords: line ${sk.n} says "Repeat chorus". Write every chord out to mark the chords; as it is, students get the sheet with its recording and no chord marked.`,
      `a chart that says "Repeat chorus" (line ${sk.n}): no times, the switch greyed, the line names it: "${sk.line.slice(0, 60)}…"`);
    await scrollTo('[data-tqs-mark]'); await shot('08e-chart-skips-chords');
    /* The lead, review 7: an intro written as bars ("| G | D |", drawn as words) never costs the times: placed, the
       switch on, and one note after the line names the bars' line */
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = '[Intro]\\n| G | D | Em | C |\\n\\n' + window.__keep2; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const awSeen = await waitFor(`tqsListenNow().state === 'ok'`, 15000);
    const aw = await js(`(() => { const b = document.querySelector('[data-tqs-markbox]'); return { on: !!b && !b.disabled && b.checked, line: document.querySelector('[data-tqs-markline]').textContent, times: 'times' in tqsDocOf().song }; })()`);
    ok(awSeen && aw.on && aw.times && aw.line === 'Placed by listening to the recording. The right line is marked only if the chart writes out every part the recording plays, repeats included. Line 2 is drawn as words on the students\' sheet, so its chords are not marked: write them as a plain line of chord names to mark them.',
      `an intro written as bars ("| G | D | Em | C |"): placed all the same, the switch on, one note names line 2: "${aw.line.slice(-90)}"`);
    await scrollTo('[data-tqs-mark]'); await shot('08f-intro-as-bars');
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = window.__keep2; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await waitFor(`tqsListenNow().state === 'ok'`, 15000);
    /* the switch off, then on */
    await click('[data-tqs-markbox]');
    const offSeen = await waitFor(`tqsListenNow().state === 'off'`, 5000);
    const off = await js(`({ on: document.querySelector('[data-tqs-markbox]').checked, line: document.querySelector('[data-tqs-markline]').textContent, times: 'times' in tqsDocOf().song, timed: !!document.querySelector('.tqs-pv .qs[data-timed="1"]') })`);
    await sleep(500);
    const offPv = await js(`!document.querySelector('.tqs-pv .qs[data-timed="1"]')`);
    ok(offSeen && !off.on && !off.times && offPv && /^Off: students get the sheet with its recording and no chord marked\./.test(off.line), `the switch off: no times, the preview not timed, the line: "${off.line.slice(0, 60)}…"`);
    await scrollTo('[data-tqs-mark]'); await shot('08d-switch-off');
    await click('[data-tqs-markbox]');
    ok(await waitFor(`tqsListenNow().state === 'ok' && document.querySelector('[data-tqs-markbox]').checked`, 5000), 'the switch on again: the same times at once');
    /* 2026-12-10, Jonathan: "it is forcing me to put a chord chart": with the box empty, "Guess the chords by listening"
       writes the chords it hears, and they are placed in time as any chart's */
    const setBox = v => js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = ${J(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await setBox('');
    const gb = await waitFor(`!!document.querySelector('[data-sb-act="tqs-guess-go"]')`, 3000);
    await scrollTo('[data-tqs-guess]'); await shot('08g-guess-button');
    await click('[data-sb-act="tqs-guess-go"]');
    const guessed = await waitFor(`!!tqs.guess && tqs.guess.state === 'done' && tqsHasChordLine(document.querySelector('[data-tqs-field="text"]').value)`, 15000);
    const gs = await js(`({ text: document.querySelector('[data-tqs-field="text"]').value, line: (document.querySelector('[data-tqs-guessline]') || {}).textContent || '', button: !!document.querySelector('[data-sb-act="tqs-guess-go"]') })`);
    const gp = await waitFor(`tqsListenNow().state === 'ok'`, 15000);
    ok(gb && guessed && gp && !gs.button && /chords guessed by listening put in the chart box, 4 a row\. They are a first guess/.test(gs.line),
      `"Guess the chords by listening" on an empty box: ${gs.text.split('\n').length} rows (${J(gs.text.split('\n')[0])} first), placed in time; the button gone; the line: "${gs.line.slice(0, 70)}…"`);
    await scrollTo('[data-tqs-guess]'); await shot('08h-chords-guessed');
    /* "allow drag/drop on quick song": a REAL drag of a file from this disk (Input.dispatchDragEvent), dropped on the
       chart box itself: the page outlined while it is over it, the pdf read in, the browser never leaves the page; a text
       file dropped on the mp3 picker: the picker takes nothing, a line says what to drop */
    const drag = async (sel, type, files) => {
      const r = await js(`(() => { const e = document.querySelector(${J(sel)}); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
      await page.send('Input.dispatchDragEvent', { type, x: r.x, y: r.y, data: { items: [], files, dragOperationsMask: 1 } });
    };
    await setBox('');
    const href0 = await js('location.href'), txt = join(tmp, 'made-up-notes.txt');
    writeFileSync(txt, 'made up notes\n');
    await drag('[data-tqs-field="text"]', 'dragEnter', [pdfText]); await drag('[data-tqs-field="text"]', 'dragOver', [pdfText]);
    const glow = await js(`document.querySelector('[data-tqs]').classList.contains('tqs-dropping')`);
    await shot('08i-file-dragged-over');
    await drag('[data-tqs-field="text"]', 'drop', [pdfText]);
    await idle(); await sleep(400);
    const dr = await js(`({ href: location.href, box: document.querySelector('[data-tqs-field="text"]').value, note: tqs.textNote, glow: document.querySelector('[data-tqs]').classList.contains('tqs-dropping') })`);
    ok(glow && !dr.glow && dr.href === href0 && dr.box === pdf.box && /lines? read from /.test(dr.note),
      `a pdf really dragged onto the chart box: the page outlined while over it (${glow}), the pdf read in ("${dr.note.slice(0, 40)}…"), the page never left`);
    await drag('[data-tqs-mp3]', 'dragEnter', [txt]); await drag('[data-tqs-mp3]', 'dragOver', [txt]); await drag('[data-tqs-mp3]', 'drop', [txt]);
    await sleep(300);
    const dt = await js(`({ href: location.href, files: document.querySelector('[data-tqs-mp3]').files.length, note: (document.querySelector('[data-tqs-dropnote]') || {}).textContent || '', rec: tqs.rec && tqs.rec.audio.id })`);
    ok(dt.href === href0 && dt.files === 0 && dt.note === '"made-up-notes.txt" is not a pdf or an mp3: drop a pdf (the chart) or an mp3 (the recording).' && dt.rec === rec.a.id,
      `a text file really dropped on the mp3 picker: the picker took nothing (${dt.files} files), the recording kept, the line: "${dt.note.slice(0, 50)}…"`);
    await scrollTo('[data-tqs-dropnote]'); await shot('08j-other-file-dropped');
    await js(`(() => { const e = document.querySelector('[data-tqs-field="text"]'); e.value = window.__keep2; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await waitFor(`tqsListenNow().state === 'ok'`, 15000);
    await scrollTo('.tqs-pubrow', 'end'); await shot('09-ready-publish-button');
    /* Review 2, R2-3: a reason that belongs to no field (here the id made a song in the site's code, for a moment) is
       drawn just above the Publish button, whose words point above it. */
    await js(`window.CLASS_ACTIVITIES.push({ id: tqs.id }); tqsRefresh(); true`);
    const gen = await js(`(() => { const g = document.querySelector('[data-tqs-why="general"]'), b = document.querySelector('[data-tqs-pub]');
      return { shown: !!g && !g.hidden, text: g ? g.textContent : '', gBottom: g ? Math.round(g.getBoundingClientRect().bottom) : 0, bTop: Math.round(b.getBoundingClientRect().top), off: b.disabled, line: document.querySelector('[data-tqs-pubwhy]').textContent }; })()`);
    await scrollTo('.tqs-pubrow', 'end'); await shot('09b-general-reason-above-publish');
    await js(`(() => { const l = window.CLASS_ACTIVITIES; for (let i = l.length - 1; i >= 0; i--) if (l[i] && l[i].id === tqs.id && !l[i].quick) l.splice(i, 1); tqsRefresh(); return true; })()`);
    ok(gen.shown && gen.off && gen.gBottom <= gen.bTop && /marked above/.test(gen.line) && !(await js(`document.querySelector('[data-tqs-pub]').disabled`)),
      `R2-3: a reason for no field sits above the Publish button (reason ends at ${gen.gBottom}, button at ${gen.bTop}; "${gen.line}"); taken away, Publish is on again`);

    /* Publish */
    const w0 = await js(`__writes.length`);
    await click('[data-tqs-pub]');
    await idle(); await sleep(400);
    const id = await js(`tqs.id`);
    const pubd = await js(`({ w: __writes.slice(${w0}), song: __store.get('builtSongs/' + tqs.id), list: (__store.get('builtSongsMeta/list') || {}).songs, done: tqs.done })`);
    const aid = rec.a.id;
    ok(pubd.song && pubd.song.audio.id === aid && pubd.song.song.text === CHART.replace(/\r\n/g, '\n').replace(/\t/g, '    ').split('\n').map(l => l.replace(/\s+$/, '')).join('\n') && pubd.list && pubd.list[id] > 0
      && pubd.w[0] === 'set songFiles/' + aid && pubd.w.slice(-2).sort().join() === ['set builtSongs/' + id, 'set builtSongsMeta/list'].sort().join(),
      `Publish: the recording first (${pubd.w.length - 2} writes to songFiles/${aid}), then the song and the list; the text saved normalised`);
    ok(JSON.stringify(pubd.song.song.times) === JSON.stringify(pl.times), `stage 3: Publish carries the times (${(pubd.song.song.times || []).length} of ${chartN} chord names)`);
    ok(/^Published "Made-Up Harbour"/.test(pubd.done) && await js(`!!document.querySelector('[data-sb-act="tqs-another"]')`), `the page says it is on the Songs page and offers "+ Another song"`);
    await js(`window.scrollTo(0, 0); true`); await shot('10-published');
    const tag = await js(`(() => { const r = document.querySelector('.ta-list [data-sb-pick=${J(id)}]'); return r ? r.textContent : ''; })()`);
    ok(/Published/.test(tag) && /Quick/.test(tag), `the Song builder's list: the song tagged "Published" and "Quick"`);
    await shot('11-list-quick-tag');

    /* editing */
    await typeInto('[data-tqs-field="text"]', EDIT_ADD);
    /* stage 3: new chord names, so no times until they are placed again (TQS_LISTEN_WAIT after typing stops) */
    await scrollTo('[data-tqs-mark]');
    const due = await js(`({ state: tqsListenNow().state, line: document.querySelector('[data-tqs-markline]').textContent, times: 'times' in tqsDocOf().song })`);
    ok(due.state === 'due' && !due.times && due.line === 'Placing the chords in time by listening to the recording…', `stage 3: new chord names typed: no times at once (never the old ones), the line: "${due.line}"`);
    await shot('12b-chords-to-place-again');
    await sleep(500);
    const ed = await js(`({ meta: document.querySelector('.ta-meta').textContent, pub: document.querySelector('[data-tqs-pub]').disabled, label: document.querySelector('[data-tqs-pub]').textContent, done: !!document.querySelector('[data-tqs-done]'), dirty: tqsDirty() })`);
    ok(/New song · Published/.test(ed.meta) && !ed.pub && ed.label === 'Publish the changes' && !ed.done && ed.dirty, `editing the published song: "${ed.label}" on, the done line gone`);
    await js(`window.scrollTo(0, 0); true`); await shot('12-editing');
    const v0 = pubd.list[id];
    await click('[data-tqs-pub]');
    await waitFor(`!tqs.pubWait`, 30000); await idle(); await sleep(300);
    const v1 = await js(`(__store.get('builtSongsMeta/list') || {}).songs[${J(id)}]`);
    ok(v1 > v0 && (await js(`window.__confirms || []`)).some(c => /^Publish your changes to "Made-Up Harbour"/.test(c)), `the edit published after one question: edit number ${v0} -> ${v1}`);
    const ed3 = await js(`({ stored: (__store.get('builtSongs/' + tqs.id) || {}).song.times, page: tqsListenNow() })`);
    const nearE = (ed3.stored || []).filter((t, i) => Math.abs(t - TRUTH[i]) <= 0.5).length;
    ok(Array.isArray(ed3.stored) && ed3.stored.length === TOKENS.length && JSON.stringify(ed3.stored) === JSON.stringify(ed3.page.times) && nearE >= TOKENS.length - 1,
      `stage 3: the edit's two new chord names placed before it published (${ed3.stored ? ed3.stored.length : 0} times, ${nearE} of ${TOKENS.length} within 0.5 s)`);

    /* the preview's bar sticks inside its box */
    await scrollTo('.tqs-pv');
    await click('.tqs-pv .qs-play');
    await waitFor(`qsState && qsState.audio.currentTime > 0.5`, 10000);
    await js(`(() => { const b = document.querySelector('.tqs-pv'); b.scrollTop = 200; return true; })()`); await sleep(300);
    const pvBar = await js(`(() => { const box = document.querySelector('.tqs-pv').getBoundingClientRect(), bar = document.querySelector('.tqs-pv .qs-bar').getBoundingClientRect(); return { box: Math.round(box.top), bar: Math.round(bar.top), playing: !!qsState }; })()`);
    ok(pvBar.playing && Math.abs(pvBar.bar - pvBar.box) <= 2, `the preview plays the tab's copy; scrolled inside its box, the bar sticks to the box's top (${pvBar.bar} vs ${pvBar.box})`);
    await shot('13-preview-playing-bar-sticks');
    /* stage 3: the preview marks the chord being played */
    await js(`(() => { const b = document.querySelector('.tqs-pv'); b.scrollTop = 0; return true; })()`);
    await waitFor(`qsState && qsState.audio.currentTime > 6.3`, 15000);
    const pvMark = await js(`(() => { const now = document.querySelector('.tqs-pv .qs-now'), t = qsState.audio.currentTime; return { at: t, i: now ? +now.dataset.i : -1, name: now ? now.textContent : '', want: qsIndexAt(tqsDocOf().song.times, t), truth: ${J(TRUTH)}.filter(x => x <= t).length - 1 }; })()`);
    ok(pvMark.i >= 0 && Math.abs(pvMark.i - pvMark.want) <= 1 && Math.abs(pvMark.i - pvMark.truth) <= 1, `stage 3: the playing preview marks chord ${pvMark.i + 1} ("${pvMark.name}") at ${pvMark.at.toFixed(1)} s (the times say ${pvMark.want + 1}, the recording plays ${pvMark.truth + 1})`);
    await scrollTo('.tqs-pvh'); await shot('13b-preview-marks-the-chord');
    await js(`qsStop(); true`);

    /* R1-4: the console's Songs view: the quick song's preview bar sticks UNDER the header */
    await js(`setTeacherView('songs'); true`); await sleep(500);
    const inList = await js(`(CLASS_ACTIVITIES || []).some(a => a.id === ${J(id)} && a.view === 'quick')`);
    await js(`openActivityDetail(${J(id)}); true`);
    await waitFor(`!!document.querySelector('#t-grid-container .qs .qs-bar')`, 8000);
    await js(`window.scrollTo(0, 900); true`); await sleep(400);
    const r14 = await js(`(() => { const h = document.querySelector('.header').getBoundingClientRect(), b = document.querySelector('#t-grid-container .qs .qs-bar').getBoundingClientRect(), s = document.querySelector('#t-grid-container .qs .qs-sheet').getBoundingClientRect(); return { h: Math.round(h.bottom), top: Math.round(b.top), sheet: Math.round(s.top), y: Math.round(scrollY) }; })()`);
    ok(inList && r14.y > 100 && Math.abs(r14.top - r14.h) <= 1 && r14.sheet < r14.top, `R1-4: in the Songs view, scrolled ${r14.y} px, the quick song's bar sticks under the console header (bar ${r14.top}, header bottom ${r14.h}), the sheet runs under it`);
    await shot('14-console-songs-preview-bar-under-header');
    await js(`window.scrollTo(0, 0); true`);

    /* stage 4: the words by listening, both pages, a stand-in engine (tools/quick-song-lyrics-walk.mjs) */
    await lyricsWalk({ cdp, port, wall, page, js, click, typeInto, setFile, waitFor, shot, ok, scrollTo, idle, mp3, errs, NOISE });

    /* auto practice card stage B: the Practice card switch (tools/quick-song-card-walk.mjs) */
    if (cardFiles) await cardWalk({ js, click, typeInto, setFile, waitFor, shot, ok, scrollTo, idle, files: cardFiles });
    else ok(false, 'ffmpeg could not make the practice card walk\'s made-up recordings');

    /* a song request's "Make the song" */
    await js(`setTeacherView('songrequests'); true`);
    if (await waitFor(`!!document.querySelector('[data-tsr-act="quick"]')`, 8000)){
      await click('[data-tsr-act="quick"]');
      await waitFor(`teacherView === 'songbuilder' && !!document.querySelector('[data-tqs]')`, 8000);
      const rq = await js(`({ title: document.querySelector('[data-tqs-field="title"]').value, artist: document.querySelector('[data-tqs-field="artist"]').value, id: tqs.id })`);
      ok(rq.title === 'A Made-Up Request' && rq.artist === '' && rq.id !== id, `a song request's "Make the song": the New song page with the request's title ("${rq.title}"; a request has no artist)`);
      await js(`window.scrollTo(0, 0); true`); await shot('15-from-a-song-request');
      /* Review 2, R2-4: nothing typed yet, so nothing to lose; typed in, the page has changes (used below). */
      const clean = await js(`!tqsDirty()`);
      await typeInto('[data-tqs-field="artist"]', 'A Made-Up Band');
      ok(clean && await js(`tqsDirty()`), `the request's quick song: clean until something is typed (${clean}), then it has changes`);
    } else ok(false, 'the Song requests view shows a "Make the song" button on the made-up request');
    /* stage 3: the listening TIMED in this Chrome on a 6-minute recording (44.1 kHz stereo, 360 chords, made in the
       page): the features as the page makes them (in pieces, the page breathing between), then the placement */
    const six = await js(`(async () => {
      const fs = 44100, sec = 360, n = fs * sec, L = new Float32Array(n), R = new Float32Array(n);
      const prog = [[43, 47, 50, 55, 59], [48, 52, 55, 60, 64], [50, 57, 62, 66], [40, 47, 52, 55, 59]], names = ['G', 'C', 'D', 'Em'];
      for (let c = 0; c < sec; c++) prog[c % 4].forEach(m => { const f = 440 * Math.pow(2, (m - 69) / 12), w = 2 * Math.PI * f / fs; for (let i = c * fs, j = 0; i < (c + 1) * fs; i++, j++) L[i] += 0.1 * Math.sin(w * j) * Math.exp(-j / (0.6 * fs)); });
      for (let i = 0; i < n; i++) R[i] = 0.8 * L[i];
      const tokens = Array.from({ length: sec }, (x, c) => names[c % 4]);
      const a = performance.now(), feat = await tqsListenFeatRun([L, R], fs, null, () => true), b = performance.now(), res = tqlPlace(feat, tokens), c = performance.now();
      return { feat: (b - a) / 1000, place: (c - b) / 1000, conf: res.conf, ok: res.ok, near: res.times.filter((t, k) => Math.abs(t - k) <= 0.5).length };
    })()`);
    console.log(`  · a 6-minute recording (44.1 kHz stereo, 360 chord names) in this headless Chrome: the features ${six.feat.toFixed(2)} s in pieces as the page makes them, the placement with its shuffles ${six.place.toFixed(2)} s (confidence ${six.conf}; ${six.near} of 360 within 0.5 s)`);
    ok(six.ok && six.near >= 356, `stage 3: a 6-minute recording placed (${six.near} of 360 within 0.5 s, confidence ${six.conf}) in ${(six.feat + six.place).toFixed(1)} s`);
    ok(await noSideways(), 'no sideways scroll on the console at 1366x657');
    const cErr = errs.filter(e => !NOISE.test(e));
    ok(!cErr.length, `the console: no page error${cErr.length ? ': ' + cErr.slice(0, 3).join(' | ') : ''}`);

    /* ── the student page on the same store ── */
    const handed = await js(`(() => { const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
      const plain = v => v && typeof v === 'object' ? (v.__at ? new Date(v.__at).toISOString() : Array.isArray(v) ? v.map(plain) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]))) : v;
      const docs = [], pieces = [];
      for (const [p, d] of __store) { if (/^builtSongs\\/|^builtSongsMeta\\/list$/.test(p) || /^songFiles\\/[^/]+$/.test(p)) docs.push([p, plain(d)]); else if (/^songFiles\\/[^/]+\\/pieces\\//.test(p)) pieces.push([p, d.i, b64(d.data.toUint8Array())]); }
      return { docs, pieces }; })()`);
    const e0 = errs.length;
    ok(await js(`tqsDirty()`), 'the request\'s quick song, typed in and not published: the page counts it as unsaved');
    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await waitFor(`typeof devBypass === 'function' && typeof builtSongsSync === 'function' && document.readyState === 'complete'`, 20000);
    await js(`(() => { try { localStorage.clear(); } catch (e) {} return true; })()`);
    await js(`devBypass(); true`);
    await waitFor(`getComputedStyle(document.getElementById('app')).display !== 'none'`, 15000);
    ok(dialogs.includes('beforeunload'), `leaving the console with a quick song not published: the browser asks first (${J(dialogs)})`);
    await sleep(800);
    const merged = await js(`${STUDENT_STUB}(${J(handed)})`);
    ok(merged.includes(id), `the student page merges the published quick song from the same store (${merged.length} quick song${merged.length === 1 ? '' : 's'})`);
    await js(`goExploreHash('songs'); true`);
    await waitFor(`!!document.querySelector('#songs-screen .sh-lib-table')`);
    await js(`(() => { const r = [...document.querySelectorAll('#songs-screen .sh-lib-song')].find(r => r.innerHTML.includes(${J(id)})); if (r) r.scrollIntoView({ block: 'center' }); return true; })()`);
    await sleep(300);
    const row = await js(`[...document.querySelectorAll('#songs-screen .sh-lib-song')].filter(r => r.innerHTML.includes(${J(id)})).map(r => r.textContent.replace(/\\s+/g, ' ').trim())[0] || ''`);
    ok(/Made-Up Harbour/.test(row), `Songs → More Play Along songs has its row ("${row.slice(0, 70)}")`);
    await shot('16-student-songs-page-row');
    await js(`songsLibraryOpen(${J(id)}); true`);
    ok(await waitFor(`(() => { const q = document.querySelector('.qs[data-id=${J(id)}]'); return !!(q && q.getClientRects().length); })()`), 'the student opens it: the chord sheet');
    await sleep(300); await shot('17-student-song-open');
    await click(`.qs[data-id="${id}"] .qs-play`);
    ok(await waitFor(`qsState && qsState.audio.currentTime > 1.5`, 20000), 'the student presses Play: the recording loads from the store and plays');
    await waitFor(`qsState && qsState.audio.currentTime > 4.4`, 15000);
    const stMark = await js(`(() => { const q = document.querySelector('.qs[data-id=${J(id)}]'), now = q.querySelector('.qs-now'), t = qsState.audio.currentTime, a = qsActivityById(${J(id)}); return { timed: q.dataset.timed === '1', at: t, i: now ? +now.dataset.i : -1, name: now ? now.textContent : '', want: qsIndexAt(a.quick.times, t), truth: ${J(TRUTH)}.filter(x => x <= t).length - 1 }; })()`);
    ok(stMark.timed && stMark.i >= 0 && Math.abs(stMark.i - stMark.want) <= 1 && Math.abs(stMark.i - stMark.truth) <= 1, `stage 3: the student's sheet marks the chord being played: chord ${stMark.i + 1} ("${stMark.name}") at ${stMark.at.toFixed(1)} s (the recording plays ${stMark.truth + 1})`);
    await shot('18-student-song-playing');
    await js(`qsStop(); true`);
    const sErr = errs.slice(e0).filter(e => !NOISE.test(e));
    ok(!sErr.length, `the student page: no page error${sErr.length ? ': ' + sErr.slice(0, 3).join(' | ') : ''}`);
    if (await wall.finish(0)) ok(false, 'the wall: a request left 127.0.0.1 or a Firebase app started (above)');
  } catch (e) {
    ok(false, 'the run stopped: ' + (e && e.message || e));
  } finally {
    if (page) await page.close();
    try { proc.kill(); } catch {}
    srv.close();
  }
  console.log(`quick-song-console-shots: ${pass} of ${pass + fail} checks pass${SHOTS ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fail ? 1 : 0;
}
process.exit(await main());
