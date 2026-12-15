#!/usr/bin/env node
/* test-takes-shots.mjs — the teacher's TEST TAKES page (#test-takes, coach-recordings.js TEST TAKES; work order "quiet-room
   feedback", 2026-12-14), walked in headless Chrome at 1366x657 on Chrome's fake microphone. The student page is booted through
   the dev bypass, then signed in as a made-up account by swapping currentUser (the teacher's address from firebase-config.js with a
   made-up uid, or a made-up student's). No Firestore at all. Never reads live data.

     node tools/test-takes-shots.mjs                 run it, print each check (about 90 s: ten short rounds)
     node tools/test-takes-shots.mjs --shots <dir>   also save a PNG of every state at 1366x657
     node tools/test-takes-shots.mjs --chrome <path> Chrome binary (or CHROME=...)

   What it checks (each line ✓/✗): the teacher's #test-takes shows ten rows (five kinds on G-D-Em-C, then on Am-Dm-C-F) and the
   quiet-room line; Record runs Change Up's own round (every 2 beats, 60 BPM, the row's loop) with the red label, recording 'cu';
   the round is ended after a short play (ccFinish(true), the round's own end) and the row offers Save and what the game said;
   Save gives two downloads of one name, take-cu-<kind>-<loop>-<date>-<time>.wav and .json (the anchor clicks are caught, no file is
   written); all ten rows recorded and saved; the dark palette; a made-up student typing #test-takes on the home page gets the home
   page, no test page, no round, no recording, and the teacher's takes are gone. No page error; the wall (no request leaves
   127.0.0.1, no Firebase app starts). Exit 0 when every check passes; 1 a check failed; 2 could not run.
   At most two headless-Chrome runs at a time (tools/chrome-wall.mjs). Not part of checks.mjs (Chrome). */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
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
const KINDS = ['right', 'soft', 'allSix', 'ahead', 'behind'], LOOPS = [['loop1', 'G-D-Em-C'], ['loop2', 'Am-Dm-C-F']];
const QUIET_LINE = 'Quiet room: no fan, no music, no talking. Tune first. Laptop on the desk, as students use it. Strum on every click.';

async function main(){
  const chrome = findChrome();
  if (!chrome){ console.error('test-takes-shots: no Chrome found (pass --chrome or set CHROME)'); return 2; }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const { srv, port } = await serve(ROOT);
  await browserSlot('test-takes-shots');
  const prof = mkdtempSync(join(tmpdir(), 'gc-test-takes-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  const shots = [];
  let page;
  try {
    for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'test-takes-shots');
    page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map(a => a.value || a.description || '').join(' ')); });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const shot = async (name) => { shots.push(name); if (!SHOTS) return; await sleep(250); const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100){ if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };

    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await waitFor(`typeof devBypass === 'function' && document.readyState === 'complete'`, 20000);
    await js(`(() => { try { localStorage.clear(); } catch (e) {} return true; })()`);
    await js(`devBypass(); true`);
    await waitFor(`getComputedStyle(document.getElementById('app')).display !== 'none'`, 15000);
    await sleep(800);
    await js(`currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher', photoURL: null }; true`);
    /* the downloads: caught, never written */
    /* (the page's CSP has no blob: in connect-src, so a blob link cannot be fetched back: the blobs are kept as they are made) */
    await js(`(() => { window.__dl = []; HTMLAnchorElement.prototype.click = function(){ if (this.download) window.__dl.push({ name: this.download, href: this.href }); };
      window.__blobs = new Map(); const mk = URL.createObjectURL; URL.createObjectURL = b => { const u = mk.call(URL, b); window.__blobs.set(u, b); return u; }; return true; })()`);
    await js(`location.hash = '#test-takes'; true`);
    const opened = await waitFor(`!!document.querySelector('#test-takes-panel .tt-row')`, 15000);
    const first = await js(`(() => { const s = document.getElementById('test-takes-screen');
      return { shown: !!s && !s.hidden && s.getClientRects().length > 0, rows: [...document.querySelectorAll('#test-takes-panel .tt-row')].map(r => r.querySelector('.tt-loop').textContent + ' | ' + r.querySelector('.tt-line').textContent),
        quiet: document.querySelector('#test-takes-panel .tt-quiet').textContent.replace(/\\s+/g, ' ').trim(), scrolls: s.scrollHeight > s.clientHeight }; })()`);
    ok(opened && first.shown && first.rows.length === 10, `the teacher at #test-takes: the page is on screen with ${first.rows.length} rows`);
    ok(first.quiet === QUIET_LINE, `the top line reads "${first.quiet}"`);
    ok(first.rows[0].startsWith('G – D – Em – C | Play the chord shown.') && first.rows[5].startsWith('Am – Dm – C – F | Play the chord shown.') && first.rows[4].endsWith('one change late.'),
      `the rows: loop 1's five kinds, then loop 2's (${first.rows[0]} ... ${first.rows[9]})`);
    await shot('1-before-any-take-1366');

    const takeRow = async (i, shotDuring) => {
      await js(`document.querySelectorAll('#test-takes-panel .tt-row')[${i}].querySelector('.tt-rec').click(); true`);
      const playing = await waitFor(`!!(cc && cc.testTake && cc.phase === 'play' && cc.firstPlayAt != null && performance.now() - cc.firstPlayAt > 1500)`, 20000);
      const live = await js(`(() => ({ chords: cc && cc.chords ? cc.chords.join('-') : null, bpc: cc && cc.bpc, bpm: cc && cc.bpm, slots: cc && cc.slots, rec: !!(micRec && micRec.live && micRec.mode === 'cu'),
        label: !!document.querySelector('#test-takes-panel #micrec-on'), labelText: (document.querySelector('#test-takes-panel #micrec-on') || {}).textContent || '', revoke: !!document.querySelector('#test-takes-panel #micrec-on button') }))()`);
      if (shotDuring) await shot('2-during-take-red-label-1366');
      await js(`ccFinish(true); true`);
      await waitFor(`!!document.querySelectorAll('#test-takes-panel .tt-row')[${i}].querySelector('.tt-save')`, 5000);
      const after = await js(`(() => { const r = document.querySelectorAll('#test-takes-panel .tt-row')[${i}]; return { save: !!r.querySelector('.tt-save'), heard: (r.querySelector('.tt-heard') || {}).textContent || '', cc: !!cc, rec: !!(micRec && micRec.live) }; })()`);
      return { playing, live, after };
    };
    /* row 1: during, after, saved */
    const r0 = await takeRow(0, true);
    ok(r0.playing && r0.live.chords === 'G-D-Em-C' && r0.live.bpc === 2 && r0.live.bpm === 60 && r0.live.slots === 12 && r0.live.rec && r0.live.label && r0.live.labelText.trim() === 'Recording' && !r0.live.revoke,
      `Record on row 1: Change Up plays ${r0.live.chords}, a change every ${r0.live.bpc} beats (${r0.live.slots} slots) at ${r0.live.bpm} BPM, recording 'cu' (${r0.live.rec}), the red "Recording" label without the student's Stop recording`);
    ok(r0.after.save && /^The game said: \d+ right · \d+ wrong chord · \d+ no strum \(\d+ s\)$/.test(r0.after.heard) && !r0.after.cc && !r0.after.rec, `after the round: Save and "${r0.after.heard}"; the round and the capture gone`);
    await shot('3-after-take-save-1366');
    await js(`window.__dl = []; document.querySelectorAll('#test-takes-panel .tt-row')[0].querySelector('.tt-save').click(); true`);
    await sleep(300);
    const dl = await js(`(async () => { const d = window.__dl.slice(); let j = null, w = 0, err = null;
      try { j = d[1] ? JSON.parse(await window.__blobs.get(d[1].href).text()) : null; w = d[0] ? window.__blobs.get(d[0].href).size : 0; } catch (e) { err = String(e); }
      return { names: d.map(x => x.name), wavBytes: w, idKeys: j ? ['uid', 'name', 'email', 'period'].filter(k => k in j) : null, answerKey: j && j.answerKey, loop: j && j.loop, testTake: j && j.testTake, localTake: j && j.localTake, game: j && j.game, changes: j && j.expected && j.expected.length,
        tick: !!document.querySelectorAll('#test-takes-panel .tt-row')[0].querySelector('.tt-tick'), err }; })()`);
    if (dl.err) console.log('  (download read: ' + dl.err + ')');
    const base = (dl.names[0] || '').replace(/\.wav$/, '');
    ok(/^take-cu-right-loop1-\d{8}-\d{6}$/.test(base) && dl.names.join(' ') === `${base}.wav ${base}.json` && dl.wavBytes > 44 + 24000 * 2 * 5 && dl.idKeys && !dl.idKeys.length &&
      dl.answerKey === 'right' && dl.loop === 'loop1' && dl.testTake === true && dl.localTake === true && dl.game === 'cu' && dl.changes === 11 && dl.tick,
      `Save: two downloads, ${dl.names.join(' and ')} (${Math.round((dl.wavBytes - 44) / 48000)} s of sound), the JSON with answerKey ${dl.answerKey}, ${dl.loop}, testTake, localTake, ${dl.changes} changes and no uid, name, email or period; the row ticked`);
    await shot('4-after-save-tick-1366');
    /* the other nine */
    let all = true;
    for (let i = 1; i < 10; i++){
      const r = await takeRow(i, false);
      const want = LOOPS[Math.floor(i / 5)][1];
      if (!(r.playing && r.live.chords === want && r.live.rec && r.after.save)) { all = false; ok(false, `row ${i + 1}: ${J(r)}`); }
      await js(`window.__dl = []; document.querySelectorAll('#test-takes-panel .tt-row')[${i}].querySelector('.tt-save').click(); true`);
      await sleep(200);
      const names = await js(`window.__dl.map(x => x.name)`);
      const k = KINDS[i % 5], l = LOOPS[Math.floor(i / 5)][0];
      if (!(names.length === 2 && new RegExp(`^take-cu-${k}-${l}-\\d{8}-\\d{6}\\.wav$`).test(names[0]) && names[1] === names[0].replace(/\.wav$/, '.json'))) { all = false; ok(false, `row ${i + 1} Save: ${J(names)}`); }
    }
    const done = await js(`({ ticks: document.querySelectorAll('#test-takes-panel .tt-row.tt-done .tt-tick').length, line: (document.querySelector('#test-takes-panel .tt-how').textContent.match(/\\d+ of 10 saved/) || [''])[0] })`);
    ok(all && done.ticks === 10 && done.line === '10 of 10 saved', `all ten rows recorded and saved (${done.ticks} ticks, "${done.line}")`);
    await js(`document.getElementById('test-takes-screen').scrollTop = 0; true`);
    await shot('5-all-ten-done-1366');
    await js(`document.getElementById('test-takes-screen').scrollTop = 99999; true`);
    await shot('5b-all-ten-done-bottom-1366');
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await sleep(400);
    await js(`document.getElementById('test-takes-screen').scrollTop = 0; true`);
    await shot('6-dark-palette-1366');
    await js(`(async () => { document.querySelectorAll('#test-takes-panel .tt-row')[2].querySelector('.tt-rec').click(); return true; })()`);
    await waitFor(`!!(cc && cc.testTake && cc.phase === 'play' && performance.now() - cc.firstPlayAt > 800)`, 20000);
    await shot('6b-dark-palette-during-1366');
    await js(`testTakesAbort(); true`); await sleep(300);
    const cancelled = await js(`({ note: (document.querySelector('#test-takes-panel .tt-note') || {}).textContent || '', cc: !!cc, rec: !!(micRec && micRec.live), kept: !!ttTakes[2] })`);
    ok(/nothing was kept/.test(cancelled.note) && !cancelled.cc && !cancelled.rec && cancelled.kept, `Cancel during a re-take: "${cancelled.note}", the round and the capture gone, the saved take before it kept`);
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    /* a made-up student types the address on the home page */
    await js(`location.hash = ''; true`); await sleep(800);
    await js(`currentUser = { uid: 'stub-student', email: 'made-up-student@example.test', displayName: 'Made Up', photoURL: null }; true`);
    await js(`location.hash = '#test-takes'; true`); await sleep(1500);
    const st = await js(`(() => { const s = document.getElementById('test-takes-screen');
      return { screen: !!s && !s.hidden && s.getClientRects().length > 0, takes: Object.keys(ttTakes).length, cc: !!cc, rec: !!(micRec && micRec.live), hash: location.hash,
        overlays: ['games-screen', 'songs-screen', 'class-activities-screen', 'my-progress-screen'].filter(id => { const e = document.getElementById(id); return e && !e.hidden; }),
        app: getComputedStyle(document.getElementById('app')).display !== 'none' }; })()`);
    ok(!st.screen && !st.takes && !st.cc && !st.rec && !st.overlays.length && st.app, `a student at ${st.hash}: the home page as it was (no test page, no overlay, no round, nothing recording) and the teacher's takes gone (${st.takes})`);
    await shot('7-student-opens-test-takes-home-page-1366');
    await js(`currentUser = { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local', photoURL: null }; location.hash = ''; true`);
    const pErr = errs.filter(e => !NOISE.test(e));
    ok(!pErr.length, `no page error${pErr.length ? ': ' + pErr.slice(0, 3).join(' | ') : ''}`);
    if (await wall.finish(0)) ok(false, 'the wall: a request left 127.0.0.1 or a Firebase app started (above)');
  } catch (e) {
    ok(false, 'the run stopped: ' + (e && e.message || e));
  } finally {
    if (page) await page.close();
    try { proc.kill(); } catch {}
    srv.close();
  }
  console.log(`test-takes-shots: ${pass} of ${pass + fail} checks pass${SHOTS ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fail ? 1 : 0;
}
process.exit(await main());
