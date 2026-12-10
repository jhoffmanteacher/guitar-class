#!/usr/bin/env node
/* ca-peek-shots.mjs — the teacher's direct link to an activity students can't see (caIsTeacherPeek, caPeekNoteHtml in
   app/activities-2.js; Jonathan, 2026-12-10: "when i click a link to an activity that isn't published even with my
   teacher account, i can't see it"). Headless Chrome at 1366x657, the student page booted through the dev bypass, then
   signed in as a made-up account by swapping currentUser (the teacher's address from firebase-config.js, or a made-up
   student's). No Firestore at all: the class settings are set on the page's own globals. Never reads live data.

     node tools/ca-peek-shots.mjs                 run it, print each check (about 20 s)
     node tools/ca-peek-shots.mjs --shots <dir>   also save a PNG of every state at 1366x657
     node tools/ca-peek-shots.mjs --chrome <path> Chrome binary (or CHROME=...)

   What it checks (each line ✓/✗): the TEACHER's link to an undated practice card, a Hidden step card, a card dated
   later, an archived card, a card off the board and an undated exit check opens that card with the matching note
   inside it and no "isn't posted yet" line; the note in Spanish; the note still shows once the card is alone on the
   page (caSyncSolo); closing it takes the card off the page; a STUDENT's same link opens no card and says "isn't
   posted yet"; a teacher's link to a card students CAN see carries no note. No page error; the wall (no request
   leaves 127.0.0.1, no Firebase app starts). Exit 0 when every check passes; 1 a check failed; 2 could not run.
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

/* The cases: the card, the class settings that keep it from students, and the note the teacher should read. */
const TOMORROW = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })();
const CASES = [
  { name: 'practice card, no date', id: 'ca-10', set: '', key: 'ca.peekNoDate', en: /Not published \(no date yet\)/ },
  { name: 'step card, Hidden', id: 'ca-1', set: `hiddenActivityIds = { 'ca-1': true }; activityDates = { 'ca-1': caTodayStr() };`, key: 'ca.peekHidden', en: /Not published \(Hidden\)/ },
  { name: 'step card, dated later', id: 'ca-1', set: `activityDates = { 'ca-1': ${J(TOMORROW)} };`, key: 'ca.peekLater', en: /Not published until .+: students can’t see this yet\./ },
  { name: 'practice card, archived', id: 'ca-10', set: `retiredActivityIds = { 'ca-10': true };`, key: 'ca.peekArchived', en: /Not published \(archived\)/ },
  { name: 'practice card, off the board', id: 'ca-10', set: `activityBoard = {}; activityBoardOn = true;`, key: 'ca.peekUnplaced', en: /Not published \(not on the board yet\)/ },
  { name: 'exit check, no date', id: 'ca-14', set: '', key: 'ca.peekNoDate', en: /Not published \(no date yet\)/ },
];
const RESET = `hiddenActivityIds = {}; activityDates = {}; retiredActivityIds = {}; activityBoard = {}; activityBoardOn = false; caOpenId = null; caLinkMissingId = null; caSwap = null;`;

async function main(){
  const chrome = findChrome();
  if (!chrome){ console.error('ca-peek-shots: no Chrome found (pass --chrome or set CHROME)'); return 2; }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const { srv, port } = await serve(ROOT);
  await browserSlot('ca-peek-shots');
  const prof = mkdtempSync(join(tmpdir(), 'gc-ca-peek-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  const shots = [];
  let page;
  try {
    for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'ca-peek-shots');
    page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map(a => a.value || a.description || '').join(' ')); });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const shot = async (name) => { shots.push(name); if (!SHOTS) return; await sleep(250); const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100){ if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };

    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await waitFor(`typeof devBypass === 'function' && typeof caIsTeacherPeek === 'function' && document.readyState === 'complete'`, 20000);
    await js(`(() => { try { localStorage.clear(); } catch (e) {} return true; })()`);
    await js(`devBypass(); true`);
    await waitFor(`getComputedStyle(document.getElementById('app')).display !== 'none'`, 15000);
    await sleep(800);
    const asTeacher = `currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher', photoURL: null };`;
    const asStudent = `currentUser = { uid: 'stub-student', email: 'made-up-student@example.test', displayName: 'Made Up', photoURL: null };`;
    /* Open a link the way the router does (goExploreHash → caFocusActivity), from the list, and read the page. */
    const open = async (who, c) => {
      await js(`(() => { ${RESET} ${who} ${c.set} caBoardCache = null; location.hash = ''; return true; })()`);
      await js(`goExploreHash('class-activities'); true`); await sleep(300);
      await js(`goExploreHash(${J('class-activities/' + c.id)}); true`);
      await sleep(900);
      return js(`(() => {
        const card = document.querySelector('#class-activities-body .ca-card[data-id=${J(c.id)}]');
        const note = card && card.querySelector('.ca-peek-note');
        const r = note && note.getBoundingClientRect();
        return { card: !!card, open: !!(card && card.open), solo: !!(card && card.classList.contains('ca-solo-card')),
          note: note ? note.textContent : null, key: note ? note.getAttribute('data-i18n') : null,
          noteShown: !!(r && r.height > 0 && r.bottom > 0 && r.top < innerHeight),
          missing: !!document.querySelector('#class-activities-body [data-i18n="ca.linkMissing"]'),
          notes: document.querySelectorAll('.ca-peek-note').length };
      })()`);
    };

    let n = 0;
    for (const c of CASES){
      const r = await open(asTeacher, c);
      ok(r.card && r.open && r.solo && r.key === c.key && c.en.test(r.note || '') && r.noteShown && !r.missing && r.notes === 1,
        `teacher, ${c.name} (${c.id}): the card opens alone on the page, the note inside it reads "${r.note}" and shows on screen; no "isn't posted yet" line`);
      await shot(`${++n}-teacher-${c.name.replace(/[^a-z]+/gi, '-').toLowerCase()}-1366`);
    }
    // Spanish: the same note in the other language, redrawn in place by setLang.
    {
      const r = await open(asTeacher, CASES[0]);
      await js(`setLang('es'); true`); await sleep(600);
      const es = await js(`(() => { const n = document.querySelector('.ca-peek-note'); return n ? n.textContent : null; })()`);
      ok(r.card && es === 'No publicada (todavía sin fecha): los estudiantes no la pueden ver.', `teacher, Spanish: "${es}"`);
      await shot(`${++n}-teacher-spanish-1366`);
      const r2 = await open(asTeacher, CASES[2]);
      const es2 = await js(`(() => { const n = document.querySelector('.ca-peek-note'); return n ? n.textContent : null; })()`);
      ok(r2.card && /^No publicada hasta .+: los estudiantes todavía no la pueden ver\.$/.test(es2 || ''), `teacher, Spanish, dated later: "${es2}"`);
      await js(`setLang('en'); true`); await sleep(400);
    }
    // Closing the card takes it off the page (it is there only as the open card).
    {
      await open(asTeacher, CASES[0]);
      await js(`caCloseOpen(); true`); await sleep(600);
      const gone = await js(`!document.querySelector('#class-activities-body .ca-card[data-id="ca-10"]') && !document.querySelector('.ca-peek-note')`);
      ok(gone, 'teacher closes it ("All activities"): the card and its note leave the page');
      await shot(`${++n}-teacher-after-close-1366`);
    }
    // A student following the same links: no card, the "isn't posted yet" line.
    for (const c of CASES){
      const r = await open(asStudent, c);
      ok(!r.card && r.missing && r.notes === 0, `student, ${c.name} (${c.id}): no card, no note, "isn't posted yet" shown`);
      if (c === CASES[0]) await shot(`${++n}-student-same-link-1366`);
    }
    // A card students CAN see: the teacher's link opens it as usual, with no note.
    {
      const r = await open(asTeacher, { id: 'ca-1', set: `activityDates = { 'ca-1': caTodayStr() };` });
      ok(r.card && r.open && r.notes === 0 && !r.missing, 'teacher, a published card (ca-1 dated today): opens with no note');
    }
    await js(`(() => { ${RESET} currentUser = { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local', photoURL: null }; return true; })()`);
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
  console.log(`ca-peek-shots: ${pass} of ${pass + fail} checks pass${SHOTS ? `; ${shots.length} screenshots in ${SHOTS}` : ''}`);
  return fail ? 1 : 0;
}
process.exit(await main());
