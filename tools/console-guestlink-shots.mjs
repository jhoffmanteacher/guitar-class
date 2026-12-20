#!/usr/bin/env node
/* Manage -> Accounts -> Guest link box (teacher-guestlink.js, 2026-12-12), in the real console against the console
   smoke's STUB Firestore (read from tools/console-layout-smoke.mjs so the two never drift) with config/guest replaced
   by a recording fake.

     node tools/console-guestlink-shots.mjs --shots <dir>   screenshots (console-*.png) at 1366x657
     CHROME=<path> or --chrome <path>

   Walks the five states (no doc, on with no end date, on until a date, ended, refused), then clicks Turn on, Copy, Make a
   new link, Set end date (a past day is refused with no write), No end date and Turn off, and checks every write is
   the whole doc: exactly on, code (32 hex), until (a Timestamp at the END of the chosen day in this browser's zone, or
   null) and changedAt (server time). The link must be this page's address without ?teacher, + ?guest=<code>.
   Two consoles (a stale tab) and the read-back cases are Node only: tools/guestlink-sim.mjs. */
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
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const SHOTS = opt('--shots');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

function findChrome() {
  const given = opt('--chrome') || process.env.CHROME;
  if (given) return given;
  const c = platform() === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : platform() === 'win32'
      ? [process.env['ProgramFiles'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env['ProgramFiles(x86)'] + '\\Google\\Chrome\\Application\\chrome.exe']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return c.find(p => p && existsSync(p));
}
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function serve(dir) {
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    // No service worker here: it would cache-first the shell across runs.
    if (p === '/sw.js') { res.writeHead(404); res.end(); return; }
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
/* The wall (tools/chrome-wall.mjs): set once Chrome is up; every tab is watched before its first navigation. */
let wall = null;
async function openPage(port) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  if (wall) await wall.page(t.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    else if (m.method) handlers.forEach(h => h(m.method, m.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  return { send, evalJs, on: h => handlers.push(h), close: async () => { try { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); } catch { /* gone */ } } };
}
// Network noise that says nothing about our code (the page tries Firebase and Google; nothing is signed in).
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|offline|Could not reach|NotAllowedError|play\(\) request|AbortError|NotSupportedError|The play\(\)|sw\.js|ServiceWorker/i;

// The console's fake class and Firestore: tools/console-layout-smoke.mjs's STUB, read from that file so the two never drift.
const STUB = /const STUB = String\.raw`([\s\S]*?)`;\n/.exec(readFileSync(join(ROOT, 'tools', 'console-layout-smoke.mjs'), 'utf8'))[1];
/* config/guest, replaced by a recording fake: mode 'absent' | 'doc' | 'denied' (the read is refused). Every set is
   logged as it arrives (before the stub's JSON copy), with the Timestamp as { ts: ms }. */
const GUEST_FAKE = String.raw`(() => {
  window.__g = { mode: 'absent', doc: null, writes: [] };
  firebase.firestore.Timestamp = { fromDate: d => ({ __ts: d.getTime(), toMillis() { return this.__ts; } }) };
  const orig = db.collection.bind(db);
  db.collection = n => {
    const c = orig(n);
    if (n !== 'config') return c;
    const od = c.doc;
    c.doc = id => id !== 'guest' ? od(id) : {
      get: async () => { if (window.__g.mode === 'denied') throw { code: 'permission-denied' }; const d = window.__g.mode === 'doc' ? window.__g.doc : null; return { exists: !!d, data: () => d }; },
      set: async d => {
        window.__g.writes.push({ keys: Object.keys(d), on: d.on, code: d.code, until: d.until && d.until.toMillis ? d.until.toMillis() : d.until, changedAt: d.changedAt });
        window.__g.mode = 'doc'; window.__g.doc = d;
      },
    };
    return c;
  };
  return true;
})()`;

const fails = [];
const fail = (step, msg) => fails.push(step + ': ' + msg);
let checks = 0;
const expect = (step, ok, msg) => { checks++; if (!ok) fail(step, msg); };

async function main() {
  const chrome = findChrome();
  if (!chrome) { console.error('console-guestlink-shots: no Chrome found, pass --chrome <path> or set CHROME'); process.exit(2); }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const { srv, port } = await serve(ROOT);
  await browserSlot('console-guestlink-shots');
  const prof = mkdtempSync(join(tmpdir(), 'gc-guestlink-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let page; const shots = [];
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'console-guestlink-shots');
    page = await openPage(cdp);
    const pageErrors = [];
    page.on((method, params) => {
      if (method === 'Runtime.exceptionThrown') { const d = params.exceptionDetails; pageErrors.push((d.exception && d.exception.description) || d.text); }
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') pageErrors.push(params.args.map(a => a.value || a.description || '').join(' '));
    });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = (e) => page.evalJs(e);
    const shot = async (name) => {
      if (!SHOTS) return;
      const r = await page.send('Page.captureScreenshot', { format: 'png' });
      const f = join(SHOTS, 'console-' + name + '.png'); writeFileSync(f, Buffer.from(r.data, 'base64')); shots.push(f);
    };
    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?teacher=true` });
    for (let i = 0; i < 80; i++) { await sleep(150); if (await js(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`).catch(() => false)) break; }
    await js(`ensureTeacherJs()`);
    for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`typeof showTeacherApp === 'function'`)) break; }
    await js(STUB);
    await js(GUEST_FAKE);
    await js(`showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; })`);
    for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`!!document.querySelector('#t-grid-container [data-ta-list], #t-grid-container [data-tdy]')`)) break; }
    await js(`teacherManageOpen('accounts')`);
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await js(expr)) return true; await sleep(100); } return false; };
    expect('open', await waitFor(`!!document.querySelector('#t-guest-block [data-guest-block]') && !/Loading/.test(document.getElementById('t-guest-block').textContent)`), 'the Guest link box did not draw');
    const box = () => js(`(() => { const b = document.getElementById('t-guest-block'); const q = s => b.querySelector(s);
      return { text: b.textContent.replace(/\\s+/g, ' ').trim(), state: (q('[data-guest-state]') || {}).dataset ? q('[data-guest-state]').dataset.guestState : null,
        link: q('[data-guest-link]') ? q('[data-guest-link]').value : null, linkReadonly: q('[data-guest-link]') ? q('[data-guest-link]').readOnly : null,
        buttons: [...b.querySelectorAll('button')].map(x => x.textContent.trim() + (x.disabled ? ' (off)' : '')), date: q('[data-guest-until]') ? q('[data-guest-until]').value : null,
        above: b.compareDocumentPosition(document.getElementById('t-access-block')) & Node.DOCUMENT_POSITION_FOLLOWING ? true : false,
        sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth }; })()`);
    const refresh = async () => { await js(`document.querySelector('#t-guest-block [data-guest-refresh]').click()`); await sleep(400); };
    const setServer = (mode, doc) => js(`(() => { __g.mode = ${JSON.stringify(mode)}; __g.doc = ${doc}; return true; })()`);
    const HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const dayMs = (n) => `(() => { const d = new Date(); d.setDate(d.getDate() + (${n})); d.setHours(23, 59, 59, 999); return d.getTime(); })()`;
    const tsOf = (ms) => `{ on: true, code: '${HEX}', until: ${ms}, changedAt: 'ts' }`;
    const withTs = (o) => o;
    const ISO = String.raw`(ms) => { const d = new Date(ms), p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }`;

    // 1. No doc yet.
    let b = await box();
    expect('absent', b.state === 'none' && /No guest link has been made yet/.test(b.text), 'state ' + b.state + ': ' + b.text.slice(0, 120));
    expect('absent', b.link === null && b.buttons.includes('Turn on') && !b.buttons.includes('Make a new link'), 'buttons ' + JSON.stringify(b.buttons));
    expect('absent', b.above === true, 'the box must sit above the allow-list block');
    expect('absent', b.sideways === false, 'a sideways scroll at 1366');
    await shot('1-no-link-yet');

    // 2. On, no end date.
    await setServer('doc', `{ on: true, code: '${HEX}', until: null, changedAt: 'ts' }`); await refresh();
    b = await box();
    expect('on-open', b.state === 'live' && /On, no end date/.test(b.text), 'state ' + b.state + ': ' + b.text.slice(0, 120));
    expect('on-open', b.link === (await js(`location.origin + '/?guest=${HEX}'`)) && b.linkReadonly === true, 'link ' + b.link);
    expect('on-open', !/teacher/.test(b.link || ''), 'the link keeps the console query');
    expect('on-open', b.buttons.includes('Turn off') && b.buttons.includes('Make a new link') && b.buttons.includes('Copy'), 'buttons ' + JSON.stringify(b.buttons));
    await shot('2-on-no-end-date');

    // 3. On until a date.
    await setServer('doc', `{ on: true, code: '${HEX}', until: { __ts: ${dayMs(10)}, toMillis() { return this.__ts; } }, changedAt: 'ts' }`); await refresh();
    b = await box();
    const want = await js(`new Date(${dayMs(10)}).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })`);
    expect('on-until', b.state === 'live' && b.text.includes('On until ' + want + '.'), 'state ' + b.state + ': ' + b.text.slice(0, 140));
    expect('on-until', b.date === await js(`(${ISO})(${dayMs(10)})`), 'date box ' + b.date);
    await shot('3-on-until-a-date');

    // 4. Ended.
    await setServer('doc', `{ on: true, code: '${HEX}', until: { __ts: ${dayMs(-3)}, toMillis() { return this.__ts; } }, changedAt: 'ts' }`); await refresh();
    b = await box();
    expect('ended', b.state === 'ended' && /Ended .*The link no longer opens\. Setting a new end date or pressing No end date opens it again\./.test(b.text), 'state ' + b.state + ': ' + b.text.slice(0, 160));
    expect('ended', b.link === null && b.buttons.includes('Turn on') && !b.buttons.includes('Turn off'), 'an ended link must show no link box: ' + JSON.stringify(b));
    await shot('4-ended');

    // 5. Off, with a link kept.
    await setServer('doc', `{ on: false, code: '${HEX}', until: null, changedAt: 'ts' }`); await refresh();
    b = await box();
    expect('off', b.state === 'off' && b.link === null && b.buttons.includes('Turn on') && b.buttons.includes('Make a new link'), 'state ' + b.state + ' ' + JSON.stringify(b.buttons));
    await shot('5-off');

    // 6. Refused (rules not pasted).
    await setServer('denied', 'null'); await refresh();
    b = await box();
    expect('refused', /The guest link needs the new rules pasted in the Firebase console first\./.test(b.text), 'note missing: ' + b.text.slice(0, 200));
    expect('refused', b.buttons.filter(x => x !== 'Refresh').every(x => /\(off\)$/.test(x)) && b.buttons.length >= 2, 'buttons ' + JSON.stringify(b.buttons));
    await shot('6-refused');

    // The walk of clicks, from no doc at all.
    await setServer('absent', 'null'); await refresh();
    await js(`window.confirm = () => true; window.__copied = null; navigator.clipboard.writeText = async t => { window.__copied = t; };`);
    const click = async (sel) => { await js(`document.querySelector('#t-guest-block ${sel}').click()`); await sleep(500); };
    const W = () => js(`__g.writes`);
    const hex32 = /^[0-9a-f]{32}$/;
    const four = (w) => JSON.stringify(w.keys.slice().sort()) === JSON.stringify(['changedAt', 'code', 'on', 'until']);

    await click('[data-guest-turn="on"]');
    let w = await W();
    expect('turn-on', w.length === 1 && four(w[0]) && w[0].on === true && hex32.test(w[0].code) && w[0].until === null && w[0].changedAt === 'ts', 'write ' + JSON.stringify(w));
    b = await box();
    expect('turn-on', b.state === 'live' && b.link && b.link.endsWith('/?guest=' + w[0].code), 'after Turn on: ' + b.state + ' ' + b.link);
    await shot('7-after-turn-on');
    const code1 = w[0].code;

    await click('[data-guest-copy]');
    expect('copy', (await js(`window.__copied`)) === b.link && /Link copied/.test((await box()).text), 'copied ' + (await js(`window.__copied`)));
    await shot('8-copied');

    await click('[data-guest-new]');
    w = await W();
    expect('new-link', w.length === 2 && four(w[1]) && w[1].on === true && hex32.test(w[1].code) && w[1].code !== code1 && w[1].until === null, 'write ' + JSON.stringify(w[1]));
    expect('new-link', (await box()).link.endsWith(w[1].code), 'the box still shows the old link');
    await js(`window.confirm = () => false`); await click('[data-guest-new]');
    expect('new-link', (await W()).length === 2, 'Cancel on the confirm still wrote');
    await js(`window.confirm = () => true`);

    const day = await js(`(${ISO})(${dayMs(5)})`);
    await js(`(() => { const i = document.getElementById('t-guest-until'); i.value = '${day}'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await click('[data-guest-setend]');
    w = await W();
    expect('set-end', w.length === 3 && four(w[2]) && w[2].until === await js(`${dayMs(5)}`) && w[2].on === true && w[2].code === w[1].code, 'write ' + JSON.stringify(w[2]));
    expect('set-end', (await js(`new Date(__g.writes[2].until).toTimeString().slice(0, 8)`)) === '23:59:59', 'not the end of the day');
    b = await box();
    expect('set-end', b.state === 'live' && /On until /.test(b.text) && b.date === day, 'after Set end date: ' + b.text.slice(0, 160));
    await shot('9-after-end-date');

    const pastDay = await js(`(${ISO})(${dayMs(-2)})`);
    await js(`(() => { const i = document.getElementById('t-guest-until'); i.value = '${pastDay}'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await click('[data-guest-setend]');
    expect('past-day', (await W()).length === 3 && /already passed/.test((await box()).text), 'a past day was written or not explained');
    await shot('10-past-day-refused');

    await click('[data-guest-noend]');
    w = await W();
    expect('no-end', w.length === 4 && four(w[3]) && w[3].until === null && w[3].on === true, 'write ' + JSON.stringify(w[3]));
    expect('no-end', /On, no end date/.test((await box()).text), 'state after No end date');

    await click('[data-guest-turn="off"]');
    w = await W();
    expect('turn-off', w.length === 5 && four(w[4]) && w[4].on === false && w[4].code === w[3].code && w[4].until === null, 'write ' + JSON.stringify(w[4]));
    b = await box();
    expect('turn-off', b.state === 'off' && b.link === null, 'after Turn off: ' + b.state);
    await shot('11-after-turn-off');

    // A write the database refuses says so and changes nothing on screen.
    await js(`(() => { const o = db.collection; db.collection = n => { const c = o(n); if (n !== 'config') return c; const od = c.doc; c.doc = id => id === 'guest' ? { get: async () => ({ exists: true, data: () => __g.doc }), set: async () => { throw { code: 'permission-denied' }; } } : od(id); return c; }; return true; })()`);
    await click('[data-guest-turn="on"]');
    b = await box();
    expect('refused-write', /Nothing was saved: the database refused/.test(b.text) && b.state === 'off', 'text ' + b.text.slice(0, 200));
    await shot('12-write-refused');

    const errs = pageErrors.filter(t => !NOISE.test(t || ''));
    expect('page-errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    if (wall && await wall.finish(0)) fail('wall', 'a page tried to leave 127.0.0.1 or started Firebase');
    try { if (page) await page.close(); } catch { /* gone */ }
    proc.kill('SIGKILL'); srv.close();
    try { rmSync(prof, { recursive: true, force: true }); } catch { /* best effort */ }
  }
  console.log(`console-guestlink-shots: ${checks} checks, ${shots.length} screenshots`);
  if (shots.length) console.log('  ' + shots.join('\n  '));
  if (fails.length) { console.log(`\x1b[31m✗ ${fails.length} problem(s):\x1b[0m\n  ` + fails.join('\n  ')); process.exit(1); }
  console.log('\x1b[32m✓ guest link console walk passed\x1b[0m');
}
main().catch(e => { console.error(e); process.exit(1); });
