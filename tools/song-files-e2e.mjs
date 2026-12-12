#!/usr/bin/env node
/* Song files, end to end in headless Chrome for Testing (2026-11-14). A MADE-UP private track (a sine tone ffmpeg
   writes, the length of the card's real full mix) goes through the whole Step 1 path against a STUB Firestore, never
   the real one, and nobody signs in:
     1. the console (index.html?teacher=true, the stub) — Manage → Song files: the file picked through the real
        file input (CDP DOM.setFileInputFiles), split into pieces and written to the stub; the view then lists it as
        uploaded and matching; Verify passes;
     2. the student page (dev bypass) with the same stub: one practice card's track paths switched, in the page only,
        to 'private:e2e-made-up' (nothing in the repo is switched). Play → "Loading the song… N%" (pieces slowed so
        the line can be seen) → the card plays the blob: copy; the month's count rose by the cost;
     3. reload, then the network cut (CDP offline) and the stub database emptied: Play again → it plays from the
        device copy (IndexedDB), with 0 database reads;
     4. signed out (currentUser null): Play → the plain line "Sign in to hear this song.", no player started;
     5. the monthly limit tripped (the stub's count at the limit, the device copy deleted): Play → the limit line;
     6. a BUILT song (Song builder Part a2, app/builtsongs.js): a generated click track (96 BPM, 4/4) and two made-up
        charts (tools/built-songs-fixtures.mjs: fourFour, with lyric lines; sixEight, Full / Power, sharing the same
        mp3) imported through the console's Manage → Built songs (the real file inputs; the second import finds the
        audio already stored); a refused file (centsOff 12) writes nothing and says why in one line; then on the
        student page the real merge (builtSongsSync) puts both on Songs → More Play Along songs; the card opens on
        Normal (1×: every play-along since 2026-11-20, PC_START_NORMAL in app/cards.js; it was 0.85 before), Play
        shows the loading line and plays the blob: copy at 1, and the four stops play the SAME file at
        0.65 / 0.85 / 0.9 / 1 with data-slow empty (ONE-FILE SPEEDS, app/cards.js).
   (The Song Journey pages' player is walked by tools/journey-songfiles-loop.mjs, not here.)
   Steps 2, 4 and 5 are screenshotted at 1366x657 in English and Spanish, the console view in English; step 6: the
   console's Built songs (a song listed; a refused file's line), the Songs page with the built rows, the card in
   Full and Power chords, a section with lyric lines, the speed slider on its opening stop, in English and Spanish.
     node tools/song-files-e2e.mjs [--shots <dir>] [--chrome <path>]   (or CHROME=…; Chrome for Testing only)
   Exit 0: every step passed. 1: a step failed (each is printed). 2: could not run. Needs ffmpeg and Node 22+.
   At most two headless-Chrome runs at a time on the machine; tools/chrome-wall.mjs's lock makes a third wait. */
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import net from 'node:net';
import { FIXTURES, withAudio, audioIdFor, importFile } from './built-songs-fixtures.mjs';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const SHOTS = opt('--shots');
const CHROME = opt('--chrome') || process.env.CHROME;
const ID = 'e2e-made-up';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
/* The stub store travels between the console page and the student page through the server (POST, then GET at
   /__e2e/store), never through one big DevTools message. */
let STORE_TEXT = '';
function serve(dir){
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p === '/__e2e/store') {
      if (req.method === 'POST') { const parts = []; req.on('data', c => parts.push(c)); req.on('end', () => { STORE_TEXT = Buffer.concat(parts).toString('utf8'); res.writeHead(200); res.end('ok'); }); return; }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(STORE_TEXT); return;
    }
    if (p.endsWith('/')) p += 'index.html';
    if (p === '/sw.js') { res.writeHead(404); res.end(); return; }     // no service worker: it would cache the shell across runs
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
/* The wall (tools/chrome-wall.mjs): set once Chrome is up; every tab is watched before its first navigation. */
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
  /* Every evaluation gives up after 30 s (a hang names its expression instead of stopping the run for good). */
  const evalJs = async expression => { const r = await Promise.race([send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }),
      new Promise((_, j) => setTimeout(() => j(new Error('no answer in 30 s to: ' + expression.slice(0, 120))), 30000))]);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails)); return r.result.value; };
  return { send, evalJs, on: h => handlers.push(h) };
}

/* The stub Firestore, in the page: doc/collection get, set (merge, FieldValue.increment and serverTimestamp
   sentinels), update, delete; Blob with fromUint8Array / toUint8Array. window.__sf counts reads and can slow the
   pieces (ms) or fail every call ('unavailable'). The store can be exported (base64) and imported, so the console's
   upload reaches the student page. Made-up data only. */
const STUB = String.raw`(() => {
  const store = new Map();
  window.__store = store;
  window.__sf = { reads: 0, pieceReads: 0, slow: 0, fail: null };
  class FBlob { constructor(u){ this._u = new Uint8Array(u); } static fromUint8Array(u){ return new FBlob(u); } toUint8Array(){ return new Uint8Array(this._u); } }
  const INC = '__inc', TS = { __ts: true };
  const clone = v => (v instanceof FBlob) ? v : (v && typeof v === 'object') ? (Array.isArray(v) ? v.map(clone) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]))) : v;
  const apply = (old, d) => { const out = Object.assign({}, old || {}); for (const [k, v] of Object.entries(d)) out[k] = (v && v[INC] != null) ? (Number(out[k]) || 0) + v[INC] : (v === TS ? new Date() : clone(v)); return out; };
  const gate = async (p, read) => {
    if (read){ __sf.reads++; if (/\/pieces\//.test(p)){ __sf.pieceReads++; if (__sf.slow) await new Promise(r => setTimeout(r, __sf.slow)); } }
    if (__sf.fail){ const e = new Error(__sf.fail); e.code = __sf.fail; throw e; }
  };
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => clone(store.get(p)), ref: docRef(p) });
  function docRef(p){ return { path: p, id: p.split('/').pop(),
    get: async () => { await gate(p, true); return snapOf(p); },
    set: async (d, o) => { await gate(p); store.set(p, apply(o && o.merge ? store.get(p) : {}, d)); },
    update: async d => { await gate(p); store.set(p, apply(store.get(p), d)); },
    delete: async () => { await gate(p); store.delete(p); },
    collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ const q = { doc: id => docRef(p + '/' + id), orderBy: () => q, limit: () => q, where: () => q,
    get: async () => { await gate(p, true); const docs = [...store.keys()].filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).indexOf('/') < 0).sort().map(snapOf);
      return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; } }; return q; }
  const fdb = { collection: n => colRef(n), batch: () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), update: (r, d) => ops.push(() => r.update(d)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const f of ops) await f(); } }; },
    runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d) }) };
  window.db = fdb; try { db = fdb; } catch (e) {}
  window.ensureDb = async () => fdb; try { ensureDb = window.ensureDb; } catch (e) {}
  window.firebase = window.firebase || {};
  firebase.firestore = Object.assign(firebase.firestore || {}, { Blob: FBlob, FieldValue: { serverTimestamp: () => TS, delete: () => ({ __del: true }), increment: n => ({ [INC]: n }) } });
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  window.__storeOut = prefix => JSON.stringify([...store].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([f, x]) => [f, x instanceof FBlob ? { __b64: b64(x._u) } : (x instanceof Date ? x.toISOString() : x)]))]));
  window.__storeIn = text => { for (const [k, v] of JSON.parse(text)) store.set(k, Object.fromEntries(Object.entries(v).map(([f, x]) => [f, x && x.__b64 != null ? new FBlob(unb64(x.__b64)) : x]))); };
  window.confirm = () => true; window.alert = m => { window.__alerts = (window.__alerts || []).concat(String(m)); };
  return true;
})()`;

async function main(){
  if (!CHROME || !existsSync(CHROME)) { console.error('song-files-e2e: no Chrome for Testing: set CHROME or pass --chrome <path>'); return 2; }
  if (/\/Applications\/Google Chrome\.app\//.test(CHROME)) { console.error('song-files-e2e: refusing /Applications/Google Chrome.app (use Chrome for Testing)'); return 2; }
  if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('song-files-e2e: needs ffmpeg'); return 2; }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'gc-songfiles-e2e-'));
  const { srv, port } = await serve(ROOT);
  await browserSlot('song-files-e2e');
  /* The 10 minutes start once the browser slot is held: a queued run waits for its turn, not into its watchdog
     (review R1-1). */
  const watchdog = setTimeout(() => { console.log('song-files-e2e: ✗ HUNG (10 minutes)'); process.exit(3); }, 600000);
  watchdog.unref();
  const prof = join(work, 'chrome');
  const cdp = await freePort();
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  const fails = [], passes = [];
  const check = (name, cond, why) => { (cond ? passes : fails).push(name + (cond || why == null ? '' : ' — ' + why)); console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || why == null ? '' : ' — ' + why)); };
  const shots = [];
  let page;
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'song-files-e2e');
    page = await openPage(cdp);
    const errs = [];
    // A leave-page dialog (the console during or after a write) is accepted, or it would hold every later call.
    page.on((m, p) => { if (m === 'Page.javascriptDialogOpening') page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown') errs.push((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text); });
    await page.send('Runtime.enable'); await page.send('Page.enable'); await page.send('DOM.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
    const shot = async name => { if (!SHOTS) return; const r = await page.send('Page.captureScreenshot', { format: 'png' }); const f = join(SHOTS, name + '.png'); writeFileSync(f, Buffer.from(r.data, 'base64')); shots.push(f); };
    const nav = async url => { console.log('   … ' + url.replace(/^http:\/\/[^/]+/, '')); await page.send('Page.navigate', { url }); await sleep(600); };

    /* ── the student page: pick the card, learn its track's length ── */
    const bootStudent = async () => {
      await nav(`http://127.0.0.1:${port}/index.html`);
      if (!(await waitFor(`typeof devBypass === 'function' && document.readyState === 'complete'`, 15000))) throw new Error('the page did not boot');
      await js(`devBypass()`); await sleep(1500);
      await js(STUB);
    };
    await bootStudent();
    const pick = await js(`(() => { const a = (window.CLASS_ACTIVITIES || []).find(x => x.view === 'card' && x.card && SNIPPET_TRACKS[x.card.track] && snippetHasFull(SNIPPET_TRACKS[x.card.track]));
      const tr = SNIPPET_TRACKS[a.card.track]; return { id: a.id, track: a.card.track, dur: tr.durationSec }; })()`);
    console.log(`== card ${pick.id}, track ${pick.track} (${pick.dur} s): its paths become private:${ID} in the page only`);
    const mp3 = join(work, ID + '.mp3');
    const ff = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=220:duration=${Math.ceil(pick.dur) + 1}`, '-ac', '2', '-ar', '44100', '-b:a', '128k', '-y', mp3]);
    if (ff.status !== 0) throw new Error('ffmpeg: ' + ff.stderr);
    const bytes = readFileSync(mp3), sha = createHash('sha256').update(bytes).digest('hex');
    const entry = JSON.stringify({ file: ID + '.mp3', bytes: bytes.length, sha256: sha, durationSec: Math.ceil(pick.dur) + 1 });
    const pieces = Math.ceil(bytes.length / 900000);
    console.log(`== the made-up file: ${bytes.length} bytes, ${pieces} pieces, sha256 ${sha.slice(0, 12)}…`);

    /* ── 1. the console uploads it ── */
    await nav(`http://127.0.0.1:${port}/index.html?teacher=true`);
    await waitFor(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`, 15000);
    await js(`ensureTeacherJs()`);
    await waitFor(`typeof showTeacherApp === 'function' && typeof renderTeacherManage === 'function'`, 15000);
    await js(STUB);
    await js(`SONG_FILES[${JSON.stringify(ID)}] = ${entry}; true`);
    await js(`showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; })`);
    await sleep(800);
    await js(`setTeacherView('manage')`);
    const hasView = await waitFor(`!!document.querySelector(${JSON.stringify(CONSOLE.view)})`, 8000);
    check('the console shows Manage → Song files', hasView);
    await waitFor(`!!document.querySelector(${JSON.stringify(CONSOLE.toggle)})`, 8000);
    await js(`(document.querySelector(${JSON.stringify(CONSOLE.input)}) || document.querySelector(${JSON.stringify(CONSOLE.toggle)}).click(), true)`);   // already open: a click would close it
    await waitFor(`!!document.querySelector(${JSON.stringify(CONSOLE.input)})`, 8000);
    const inputSel = CONSOLE.input;
    const { root } = await page.send('DOM.getDocument', { depth: -1 });
    const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: inputSel });
    if (!nodeId) check('the upload file input is on the page', false, inputSel);
    else {
      await page.send('DOM.setFileInputFiles', { nodeId, files: [mp3] });
      // Chrome fires change for setFileInputFiles; only if nothing started after 3 s is it dispatched by hand.
      if (!(await waitFor(`__store.has('songFiles/${ID}')`, 3000)))
        await js(`(() => { const i = document.querySelector(${JSON.stringify(inputSel)}); i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`).catch(() => {});
      const up = await waitFor(`(__store.get('songFiles/${ID}') || {}).state === 'ready'`, 30000);
      check(`the console uploaded it: the head is ready and ${pieces} pieces are in the store`, up && await js(`[...__store.keys()].filter(k => k.startsWith('songFiles/${ID}/pieces/')).length`) === pieces);
      await sleep(600);
      const listed = await js(`document.querySelector(${JSON.stringify(CONSOLE.view)}).innerText`);
      check('the console lists it as uploaded and matching', listed.includes(ID) && CONSOLE.matches.test(listed), listed.slice(0, 300));
      // Manage opens on its Students tab: show the Song files tab for the screenshots
      await js(`(() => { const t = document.getElementById('tm-tab-songs'); if (t) t.click(); return !!t; })()`);
      await sleep(300);
      await shot('console-song-files-en');
      const vbtn = await js(`(() => { const b = document.querySelector(${JSON.stringify(CONSOLE.verify)}); if (b) b.click(); return !!b; })()`);
      const verified = vbtn && await waitFor(`new RegExp(${JSON.stringify(CONSOLE.verified.source)}).test(document.querySelector(${JSON.stringify(CONSOLE.view)}).innerText)`, 20000);
      check('Verify passes on the uploaded file', !!verified);
      // Remembered checks (2026-12-03): the pass is kept, so nothing is left for "Verify new"
      const after = await js(`document.querySelector(${JSON.stringify(CONSOLE.view)}).innerText`);
      check('after Verify new, the button reads "Verify new (0)" and the row keeps its ✓', /Verify new \(0\)/.test(after) && /✓/.test(after), after.slice(0, 300));
      await shot('console-song-files-verified-en');
    }
    // The files and pieces, not the console's own count.
    await js(`fetch('/__e2e/store', { method: 'POST', body: __storeOut('songFiles/') }).then(r => r.ok)`);
    if (!/pieces/.test(STORE_TEXT)) throw new Error('nothing was uploaded; the student half has nothing to load');
    const storeIn = `fetch('/__e2e/store').then(r => r.text()).then(t => { __storeIn(t); return true; })`;

    /* ── 2. the student plays it ── */
    const switchCard = `(() => { const tr = SNIPPET_TRACKS[${JSON.stringify(pick.track)}]; for (const k of ['src', 'srcSlow', 'srcFull', 'srcFullSlow']) if (tr[k]) tr[k] = 'private:${ID}';
      SONG_FILES[${JSON.stringify(ID)}] = ${entry}; openClassActivitiesScreen(${JSON.stringify(pick.id)}); return true; })()`;
    const cardRoot = `document.querySelector('.pc[data-id="${pick.id}"]')`;
    const play = `(() => { const b = ${cardRoot}.querySelector('.pc-play'); b.click(); return true; })()`;
    const line = `((${cardRoot}.querySelector('.pc-status') || {}).innerText || '')`;
    const playing = `!!(pcState && pcState.root === ${cardRoot} && /^blob:/.test(pcState.audio.src))`;
    const dropCopy = () => js(`new Promise(r => { const q = indexedDB.deleteDatabase('gc-song-files'); q.onsuccess = q.onerror = q.onblocked = () => r(true); })`);
    for (const lang of ['en', 'es']) {
      await bootStudent();
      await dropCopy();
      await bootStudent();
      await js(storeIn);
      await js(`__sf.slow = 700; setLang(${JSON.stringify(lang)}); true`);
      await js(switchCard); await sleep(1200);
      await js(play);
      const seen = await waitFor(`/\\d+%/.test(${line}) && !/ 0%/.test(${line})`, 10000);
      const txt = await js(line);
      check(`[${lang}] the card shows the loading line with a % (${JSON.stringify(txt)})`, seen && (lang === 'en' ? /^Loading the song… \d+%$/ : /^Cargando la canción… \d+%$/).test(txt), txt);
      await shot(`loading-line-${lang}`);
      check(`[${lang}] the card then plays the device copy (a blob: address)`, await waitFor(playing, 20000));
      if (lang === 'en') {
        const u = await js(`(__store.get('songFilesUsage/' + songFileMonth()) || {}).bytes`);
        check(`the month's count rose by the cost (${u} = ceil(${bytes.length} × 4/3))`, u === Math.ceil(bytes.length * 4 / 3), String(u));
      }
      await js(`pcStop(); true`);
    }

    /* ── 3. reload; the network cut; the database empty: it plays from the device copy ── */
    await bootStudent();
    await page.send('Network.enable');
    await page.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await js(`__sf.fail = 'unavailable'; setLang('en'); true`);
    await js(switchCard); await sleep(1200);
    const r0 = await js(`__sf.reads`);
    await js(play);
    check('offline after a reload, with the store unreachable: it plays from the device copy', await waitFor(playing, 10000));
    check('…with 0 database reads', await js(`__sf.reads`) === r0);
    await js(`pcStop(); true`);
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

    /* ── 4. signed out ── 5. the limit ── */
    for (const lang of ['en', 'es']) {
      await bootStudent();
      await js(storeIn);
      await js(`setLang(${JSON.stringify(lang)}); true`);
      await js(switchCard); await sleep(1200);
      await js(`currentUser = null; true`);
      await js(play); await sleep(500);
      const so = await js(line);
      check(`[${lang}] signed out: one plain line, nothing playing (${JSON.stringify(so)})`, so === (lang === 'en' ? 'Sign in to hear this song.' : 'Inicia sesión para escuchar esta canción.') && !(await js(`!!pcState`)), so);
      await shot(`signed-out-line-${lang}`);
      await js(`currentUser = { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local' }; true`);
      await dropCopy();
      await bootStudent();
      await js(storeIn);
      await js(`__store.set('songFilesUsage/' + songFileMonth(), { bytes: SONG_FILES_MONTH_LIMIT }); setLang(${JSON.stringify(lang)}); true`);
      await js(switchCard); await sleep(1200);
      const pr0 = await js(`__sf.pieceReads`);
      await js(play);
      await waitFor(`/month|mes/.test(${line})`, 8000);
      const lim = await js(line);
      check(`[${lang}] the limit tripped: one plain line, nothing read, nothing playing (${JSON.stringify(lim)})`, /next month|próximo mes/.test(lim) && await js(`__sf.pieceReads`) === pr0 && !(await js(`!!pcState`)), lim);
      await shot(`limit-line-${lang}`);
    }

    /* ── 6. a built song: imported in the console, merged and played on the student page ── */
    {
      const click = join(work, 'built-click.mp3');
      const ffc = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', "aevalsrc='if(lt(mod(t,0.625),0.03),0.6*sin(2*PI*1500*t),0)':s=44100:d=56", '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', '-y', click]);
      if (ffc.status !== 0) throw new Error('ffmpeg (click): ' + ffc.stderr);
      const cb = readFileSync(click), csha = createHash('sha256').update(cb).digest('hex');
      const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', click], { encoding: 'utf8' });
      const cdur = Math.round(Number(pr.stdout) * 100) / 100;
      const songs = ['fourFour', 'sixEight'].map(k => { const f = FIXTURES[k]; const d = withAudio(f.doc, cb.length, csha, cdur); d.audio.id = audioIdFor('sb-e2eclick', csha); d.audio.gainDb = 0; return { id: f.id, doc: d, json: join(work, f.id + '.json') }; });
      songs.forEach(x => writeFileSync(x.json, JSON.stringify(importFile(x.id, x.doc), null, 2)));
      const bad = join(work, 'refused.json');
      { const d = JSON.parse(JSON.stringify(songs[0].doc)); d.audio.centsOff = 12; writeFileSync(bad, JSON.stringify(importFile('sb-e2erefused1', d))); }
      console.log(`== built songs: a ${cdur} s click track, ${cb.length} bytes, sha256 ${csha.slice(0, 12)}…, imported as ${songs.map(x => x.id).join(' and ')}`);
      await nav(`http://127.0.0.1:${port}/index.html?teacher=true`);
      await waitFor(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`, 15000);
      await js(`ensureTeacherJs()`);
      await waitFor(`typeof showTeacherApp === 'function' && typeof teacherBsImport === 'function'`, 15000);
      await js(STUB);
      // As the sign-in callback does (app/start.js): currentUser first, then the console; the merge runs for the teacher too.
      await js(`currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }; true`);
      await js(`showTeacherApp(currentUser).catch(e => { window.__showErr = e.message; })`);
      await sleep(800);
      await js(`setTeacherView('manage')`);
      check('the console shows Manage → Built songs', await waitFor(`!!document.querySelector('#t-builtsongs-block [data-tbs-file="all"]')`, 8000));
      const pickAndImport = async (jsonPath, mp3Path) => {
        // One input takes both files at once; setting its files fires the change the console listens for.
        const { root } = await page.send('DOM.getDocument', { depth: -1 });
        const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#t-builtsongs-block input[data-tbs-file="all"]' });
        await page.send('DOM.setFileInputFiles', { nodeId, files: [jsonPath, mp3Path] });
        await sleep(300);
        await js(`(() => { const b = document.querySelector('#t-builtsongs-block [data-tbs-act="import"]'); if (b) b.click(); return !!b; })()`);
      };
      for (const [i, x] of songs.entries()) {
        /* Its EDIT number on the list: the whole seconds since 2026-01-01 UTC when it was written (teacherBsNextVer,
           teacher-builtsongs.js, since 2026-11-16; it was 1, 2, 3 … before), so at least the seconds before the import. */
        const ver0 = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 1000);
        await pickAndImport(x.json, click);
        const done = await waitFor(`(v => Number.isInteger(v) && v >= ${ver0})(((__store.get('builtSongsMeta/list') || {}).songs || {})[${JSON.stringify(x.id)}]) && /Imported/.test(document.querySelector('#t-builtsongs-block').innerText)`, 30000);
        check(`the console imported ${x.id}${i ? ' (the audio already stored: no upload)' : ''}: the song doc and the list entry are in the store`, done && __okDoc(await js(`JSON.stringify(__store.get('builtSongs/${x.id}') || null)`), x.doc));
        await sleep(1200);
      }
      await shot('console-built-songs-en');
      const listed = await js(`document.querySelector('#t-builtsongs-block').innerText`);
      check('the console lists both built songs, each passing today\'s checks', /Test Song Four/.test(listed) && /Test Six Eight/.test(listed) && (listed.match(/passes today/g) || []).length === 2, listed.slice(0, 300));
      const nBefore = await js(`__store.size`);
      await pickAndImport(bad, click);
      await waitFor(`/Nothing was imported/.test(document.querySelector('#t-builtsongs-block').innerText)`, 8000);
      const refusedLine = await js(`(document.querySelector('#t-builtsongs-block [role=status]') || {}).innerText || ''`);
      check(`a refused file writes nothing and says why in one line (${JSON.stringify(refusedLine.slice(0, 90))})`, /^Nothing was imported: audio\.centsOff is 12/.test(refusedLine) && !/\n/.test(refusedLine.trim()) && await js(`__store.size`) === nBefore);
      await shot('console-built-refused-en');
      /* The console's Songs view lists them (the console merges too), Visible / Hidden, no Move to Class activities. */
      await js(`setTeacherView('songs')`);
      const sv = await waitFor(`/Test Song Four/.test((document.getElementById('t-grid-container') || {}).innerText || '') && /Test Six Eight/.test(document.getElementById('t-grid-container').innerText)`, 10000);
      const svInfo = await js(`(() => { const g = document.getElementById('t-grid-container'); return { move: g.querySelectorAll('[data-set-song-place][data-id^="sb-"]').length, hide: g.querySelectorAll('[data-set-activity-hidden][data-id^="sb-"]').length, label: (g.innerText.match(/Practice card/g) || []).length }; })()`);
      check(`the console's Songs view lists both built songs with Visible / Hidden and no Move to Class activities (${JSON.stringify(svInfo)})`, sv && svInfo.move === 0 && svInfo.hide === 4 && svInfo.label === 2);
      await shot('console-songs-view-en');
      await js(`fetch('/__e2e/store', { method: 'POST', body: __storeOut('') }).then(r => r.ok)`);
      const four = songs[0].id, six = songs[1].id;
      const card = id => `document.querySelector('.pc[data-id="${id}"]')`;
      for (const lang of ['en', 'es']) {
        await bootStudent();
        await dropCopy();
        await bootStudent();
        await js(storeIn);
        await js(`setLang(${JSON.stringify(lang)}); true`);
        await js(`builtSongsSync().then(() => true)`);
        await js(`goExploreHash('songs'); true`);
        const rows = await waitFor(`/Test Song Four/.test((document.querySelector('.sh-lib-slot') || {}).innerText || '') && /Test Six Eight/.test(document.querySelector('.sh-lib-slot').innerText)`, 10000);
        check(`[${lang}] the merge puts both built songs on Songs → More Play Along songs`, rows);
        await js(`(() => { const r = [...document.querySelectorAll('.sh-lib-slot .song-row')].find(x => /Test Song Four/.test(x.innerText)); if (r) r.scrollIntoView({ block: 'center' }); return true; })()`);
        await sleep(300);
        await shot(`built-songs-page-${lang}`);
        await js(`songsLibraryOpen(${JSON.stringify(four)}); true`);
        check(`[${lang}] the built card opens`, await waitFor(`!!${card(four)}`, 8000));
        await sleep(600);
        const open = await js(`(() => { const r = ${card(four)}; const t = r.querySelector('.pc-speed-tick.on'); return { slow: r.dataset.slow, rate: r.dataset.rate, tick: t && t.dataset.rate, one: !!r.querySelector('.pc-speed4[data-one-file="1"]') }; })()`);
        check(`[${lang}] the card opens on the one-file stop 1, Normal (${JSON.stringify(open)})`, open.slow === '' && open.rate === '1' && open.tick === '1' && open.one);
        await js(`${card(four)}.scrollIntoView({ block: 'start' }); true`);
        await sleep(300);
        await shot(`built-card-${lang}`);
        await js(`(() => { const b = ${card(four)}.querySelectorAll('.pc-pager .tab-pager-btn')[1]; if (b) b.click(); return true; })()`);
        await sleep(400);
        const lyr = await js(`[...${card(four)}.querySelectorAll('.pc-page:not([hidden]) .pc-row-label')].map(x => x.textContent)`);
        check(`[${lang}] the verse shows its lyric lines, as text (${JSON.stringify(lyr)})`, lyr.length === 2 && lyr[1] === 'Test line <two> & "three"');
        await shot(`built-card-lyrics-${lang}`);
        if (lang === 'en') {
          await js(`__sf.slow = 300; true`);
          await js(`(() => { ${card(four)}.querySelector('.pc-play').click(); return true; })()`);
          const bl = await waitFor(`/^Loading the song… \\d+%$/.test((${card(four)}.querySelector('.pc-status') || {}).innerText || '')`, 10000);
          check('the built card shows the loading line while its file downloads', bl);
          check('the built card plays its blob: copy, at 1 (Normal)', await waitFor(`!!(pcState && pcState.root === ${card(four)} && /^blob:/.test(pcState.audio.src) && Math.abs(pcState.audio.playbackRate - 1) < 1e-6)`, 20000));
          const src0 = await js(`pcState.audio.src`);
          const seen = [];
          for (const [i, want] of [[0, 0.65], [1, 0.85], [2, 0.9], [3, 1]]) {
            await js(`(() => { const r = ${card(four)}.querySelector('.pc-speed-range'); r.value = '${i}'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
            await sleep(500);
            seen.push(await js(`({ rate: pcState && pcState.audio.playbackRate, same: !!pcState && pcState.audio.src === ${JSON.stringify(src0)}, slow: ${card(four)}.dataset.slow, want: ${want} })`));
          }
          check(`the four stops play the same file at 0.65 / 0.85 / 0.9 / 1 (${seen.map(x => Math.round(x.rate * 100) / 100).join(' / ')})`, seen.every(x => Math.abs(x.rate - x.want) < 1e-6 && x.same && x.slow === ''));
          await js(`pcStop(); true`);
          await js(`songsLibraryOpen(${JSON.stringify(six)}); true`);
          await waitFor(`!!${card(six)}`, 8000); await sleep(500);
          await js(`${card(six)}.scrollIntoView({ block: 'start' }); true`); await sleep(300);
          const pw = await js(`${card(six)}.innerText`);
          check('the six-eight card opens on Power chords (A5)', /A5/.test(pw) && !/\bAm\b/.test(pw.split('\n').filter(l => !/Full|Power|Acordes/.test(l)).join(' ')));
          await shot('built-card-power-en');
          await js(`caSetChordMode(${JSON.stringify(six)}, 'full'); true`); await sleep(600);
          await js(`${card(six)}.scrollIntoView({ block: 'start' }); true`); await sleep(300);
          check('…and switches to Full chords (Am)', /\bAm\b/.test(await js(`${card(six)}.innerText`)));
          await shot('built-card-full-en');
        }
      }
    }

    const pageErrs = errs.filter(e => !/firebase|firestore|googleapis|gstatic|net::|Failed to fetch|NotAllowedError|play\(\)|AbortError|NotSupportedError|offline/i.test(e || ''));
    check('no page error', !pageErrs.length, pageErrs.slice(0, 3).join(' | '));
  } catch (e) {
    check('the run finished', false, e.message);
  } finally {
    if (wall && await wall.finish(0)) fails.push('the wall');
    try { proc.kill('SIGKILL'); } catch {}
    srv.close();
    try { rmSync(work, { recursive: true, force: true }); } catch {}
  }
  console.log(`\nsong-files-e2e: ${passes.length + fails.length} steps, ${fails.length} failed${shots.length ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fails.length ? 1 : 0;
}
/* The song doc in the store holds the file's chart and audio entry unchanged (savedAt is the server's time). */
function __okDoc(text, want){
  const d = JSON.parse(text || 'null');
  return !!d && JSON.stringify(d.song) === JSON.stringify(want.song) && JSON.stringify(d.audio) === JSON.stringify(want.audio) && d.title === want.title && d.v === 1 && 'savedAt' in d;
}
/* The console's Song files view (teacher-songfiles.js): where it is, its file input, a Verify button, and the words
   that mean "uploaded and matching" / "verified". */
const CONSOLE = { view: '#t-songfiles-block', toggle: '#t-songfiles-block [data-tsf-act="toggle"]', input: '#t-songfiles-block input[type=file][data-tsf-file]', verify: '#t-songfiles-block [data-tsf-act="verify-new"]', matches: /on the list, uploaded, matches/, verified: /Verified 1 of 1 song file/ };
process.exit(await main());
