#!/usr/bin/env node
/* Teacher console layout smoke test (Layout A, 2026-11-08).

   Boots the real teacher console (index.html?teacher=true + teacher.js) in
   headless Chrome against a STUB Firestore — 30 fake students ("Test Student
   01" …, two of them named with markup) over periods 4, 7 and CAS, and a
   seeded config/class board. It never
   signs in and never reads live data (work-order hard rule: no real student
   names, emails or ids anywhere — not in a log, not in a screenshot).

     node tools/console-layout-smoke.mjs                 run the walk, print counts
     node tools/console-layout-smoke.mjs --shots <dir>   also save screenshots there
     node tools/console-layout-smoke.mjs --chrome <path> Chrome binary (or CHROME=…)

   What it does, and fails on:
     - clicks every sidebar item (the 18 are pinned) and checks that view
       renders its own element with no page error, that exactly that item is
       marked current, and that no view scrolls the page sideways at 1366 px;
     - opens a practice card, a focus-view activity, a paths activity and an
       exit check from the list, and switches all three tabs on each
       (Preview is the default, the other two panes are hidden, the tab
       remembered for the next activity);
     - switches every list filter, folds a unit shut and open again, searches
       by title and by #number, and uses Arrange board and Back to list;
     - checks that clicking a row does not rebuild the list (same element,
       same scroll position), that "Unit" never reads "Module" in the
       Students and Settings panes, and that the minute refresh repaints the
       Students tab (a student marked done in the stub shows up in the tab's
       count, the roll, the done chip and the list row);
     - checks the chips (done + started + not started = the students a card
       is for; a path pick alone is not a start) and an exit check's roll,
       rows and chips against its Who picker;
     - writes through the Settings tab (Hidden, Optional, Pin; then Who,
       release date, Play Along, Move to, Archive, Delete under P4, P7 and
       CAS with the card's song playing) and checks the stub's config/class
       changed, Move to landed in the unit picked, and the Preview pane was
       NOT rebuilt;
     - a rename left open on Settings, then the Students tab: Refresh still
       refreshes, and the box comes back with what was typed (also after a
       failed save); on screen, the box holds Refresh back and the bar says
       why for 8 s, and a refresh that runs clears that note;
     - picking a row stops the card's song (its own row again does not);
       Arrange board and the sidebar stop a TAB playing, and so do Back, the
       sidebar and a tree row from the detail screen;
     - Batch C (2026-12-21): the Settings tab's three groups and help fold; the Who list's Tick all / Untick all for a
       period against the stub's roster, in one write, with no scroller and no jump on the first tick; the board's Built
       cards show Assign to…, Preview and a menu, the menu's buttons, Rename from it, an archived card's row;
     - Move to Songs re-picks a card the list holds; another console
       archiving a student shows after this console's next write or Arrange
       board, under All and P4;
     - opens an activity from the board's Preview (its row on screen in a
       shut unit), from a student's "Blocked by" row and from Songs, checks
       Back returns there and the list keeps its own pick;
     - two stub names are markup: every view draws them as text;
     - the tree's Built row shows the Built list (a refresh keeps it), then a
       board Preview on a card in another unit shows that unit, the card's
       row selected and its tree row lit;
     - the units tree under Class activities (2026-11-09): open by default with Built first,
       then the units newest first, then Unsorted; each row's count equals the board's (worked
       out from the stub's board entries) and the list heading's; a click from Songs, from the
       list with a search typed, and from Arrange board shows that one unit with the search
       cleared, the Preview element not rebuilt, and the right row lit; the counts follow an
       assign, an Un-assign and a song moved to the Songs page and back; the fold survives a
       reload (both ways); the tree is hidden at 390 px;
     - at 2560x1300 (2026-11-16, the console at its normal size): every sidebar view has the fill factor 1 (no zoom
       on <html>, innerWidth 2560) and no sideways scroll; Live In-Class Games fills like the student site (about
       1.874) and the next view puts it back to 1; last, the Student view address (no ?teacher) fills 2560x1300 and is
       1 at 1366x657;
     - the Usage view (2026-11-27, teacher-usage.js) at 1366x657: the stub's made-up usage counts, module steps,
       skills and practice minutes (USAGE_SEED below) worked out here, apart from the console, for All and for P7:
       every tool row's students and opens, most first, the never-opened tools last as "0 students"; with no minutes
       read yet the view offers the Practice minutes read, and its button fills the minutes table; per period the
       table sorted by minutes with each student's numbers, and the Spearman lines equal to rho worked out here (a
       second implementation); names drawn as text, no sideways scroll (usage-*.png with --shots);
     - the Week-later checks view (2026-11-27, teacher-spotcheck.js) at 1366x657: the stub's made-up "last day a skill
       was marked" (SPOT_AGO: 2, 7, 6 or 20 days ago, none, CAS all yesterday) and made-up earlier results in this
       browser's store (SPOT_PRIOR), worked out here: under P7 five rows, every one a student whose day is 7 or more
       days ago with a playable skill marked, no student twice, the one never checked first, as many different
       skills as the students' skills allow (a maximum matching worked out here) with no skill of a student's checked
       fewer times left to no other row, the two-sentence explainer with the rest behind "How rows are picked" (closed,
       opens, stays open over a mark), the skill's wording, its "You've got it when" line and "N days ago"; the same list
       in a second tab of the same browser (a reload); Held / Not yet / Skip marks and the summary's checks, held and
       skipped worked out here, Undo, sizes 3 and 8, Draw again (fewest checks first), P4's one row (the 7-day
       boundary), CAS's empty state, All's period picker; no sideways scroll (spotcheck-*.png with --shots);
     - measures sideways scroll at 390 px;
     - the Song builder's Lyrics sheet row (2026-11-18, teacher-sb-sheet.js) at 1366x657: two made-up built songs in
       the stub, made-up pdfs (tools/made-pdf.mjs) read by the real pdf.js; the row with no sheet, a sheet that follows
       (✓ and Add), one that does not (✗, its reason and the table), a pdf with no text, and a song that has a sheet:
       each drawn, no sideways scroll, the row and its table inside the detail column (sheet-*.png with --shots).
   Needs Node 22+ (global WebSocket) and Chrome or Chromium; serves the repo
   itself. Takes about 40 seconds. */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { FIXTURES, withAudio } from './built-songs-fixtures.mjs';
import { madePdf } from './made-pdf.mjs';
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

/* The Usage view's made-up numbers for stub student i (1..30), used by the stub and, apart from the console, by the
   checks below: usage counts per tool (some tools many students, one a single student, most none), module steps
   done, skills marked "I've got it!" and practice minutes (0: no weeks doc). */
const USAGE_SEED = (i) => {
  const tools = {};
  if (i % 2) tools.tuner = 1 + (i % 4);
  if (i % 3 === 0) tools.metronome = 2;
  if (i <= 12 && i % 2 === 0) tools['game-cc'] = i;
  if (i % 5 === 0) tools['card-song'] = 3;
  if (i % 4 === 1) tools['card-practice'] = 1 + (i % 3);
  if (i % 7 === 0) tools['journey-the-cure'] = 1;
  if (i === 30) tools['mr-record'] = 1;
  const steps = (i * 7) % 23, got = (i * 5) % 11;
  return { tools, steps, got, minutes: i % 6 === 0 ? 0 : 4 + steps * 2 + ((i * 3) % 7) * 4 };
};
/* The Week-later checks view's made-up data: how many days ago stub student i last marked a skill "I've got it" (their
   streak.lastDay; null = none saved), and earlier results in this browser's store ([student, skill, mark, days ago]). */
const SPOT_AGO = (i) => i === 9 ? null : i > 24 ? 1 : [2, 7, 6, 20][i % 4];
const SPOT_PRIOR = [['13', 'w2-s2', 'held', 14], ['15', 'w2-s3', 'notyet', 14], ['17', 'w2-s3', 'notyet', 14], ['19', 'w2-s2', 'held', 21], ['21', 'w2-s3', 'notyet', 21]];
const USAGE_SKILL_IDS = ['module-1.js', 'module-2.js'].flatMap(f => [...readFileSync(join(ROOT, f), 'utf8').matchAll(/\{ id: '((?:m2)?w\d+-s\d+)'/g)].map(m => m[1]));
/* The seeds the STUB reads (see the note inside it): set in the page right before the STUB runs. */
const STUB_SEEDS = `(window.__STUB_SEEDS = { usageSeed: ${USAGE_SEED.toString()}, spotAgo: ${SPOT_AGO.toString()}, skillIds: ${JSON.stringify(USAGE_SKILL_IDS)} }, true)`;
/* The stub: an in-memory Firestore with the calls the console makes (get on a
   doc or a collection, a transaction that merges a patch with FieldValue.delete
   sentinels), plus the seed. Runs in the page. Every name is fake. */
const STUB = String.raw`(() => {
  const DEL = { __del: true };
  const store = new Map();
  window.__store = store;
  const periods = ['4', '7', 'CAS'];
  /* Two names that are markup and an inline-handler breakout: every place a
     name is drawn must show them as text (window.__xss stays unset). Still
     fake — no real student data. */
  const HOSTILE = { '03': 'Evil "><img src=x onerror="window.__xss=(window.__xss||0)+1"> Three', '14': "O'Brien'); window.__xss=14; ('x" };
  window.__hostile = HOSTILE;
  const ids = CLASS_ACTIVITIES.map(a => a.id);
  const has = id => ids.includes(id);
  const board = {};
  const place = (mod, list) => list.filter(has).forEach((id, i) => { board[id] = { module: mod, pos: i + 1 }; });
  place(1, ['ca-1', 'ca-2', 'ca-3', 'ca-4', 'ca-5', 'ca-6', 'ca-7', 'ca-8', 'ca-11', 'ca-14']);
  place(2, ['ca-10', 'ca-12', 'ca-13', 'ca-15', 'ca-17', 'ca-18', 'ca-19', 'ca-20']);
  place(3, ['ca-21', 'ca-22', 'ca-23', 'ca-24', 'ca-25', 'ca-26', 'ca-29', 'ca-30']);
  place(4, ['ca-43', 'ca-46', 'ca-48', 'ca-49']);
  place(0, ['ca-50']);
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); };
  const dates = {};
  const dated = ['ca-1', 'ca-2', 'ca-3', 'ca-4', 'ca-5', 'ca-6', 'ca-7', 'ca-8', 'ca-11', 'ca-14', 'ca-10', 'ca-12', 'ca-13', 'ca-15', 'ca-17', 'ca-18', 'ca-19', 'ca-20', 'ca-21', 'ca-22', 'ca-24', 'ca-25', 'ca-26', 'ca-43'];
  dated.filter(has).forEach((id, i) => { dates[id] = day(i - dated.length - 6); });
  if (has('ca-46')) dates['ca-46'] = day(0);
  if (has('ca-48')) dates['ca-48'] = day(-1);
  if (has('ca-49')) dates['ca-49'] = day(5);
  const students = [];
  // The Usage and Week-later seeds come in through window.__STUB_SEEDS (STUB_SEEDS below, run before this text). The STUB
  // itself stays plain text with no dollar-brace: tools/update-reload-loop.mjs and tools/golden.mjs read it out of this file
  // and run it as it is (2026-11-27: an interpolation here broke both with "Unexpected token"). Without the seeds the
  // class has no usage counts, no skills marked and no last-marked day, as before those views existed.
  const seeds = window.__STUB_SEEDS || {};
  const usageSeed = seeds.usageSeed || (() => ({ tools: {}, steps: 0, got: 0, minutes: 0 }));
  const spotAgo = seeds.spotAgo || (() => null);
  // The console fetches the module files on demand (SETS is empty here): Modules 1 and 2's skill ids, read from the files.
  const skillIds = seeds.skillIds || [];
  for (let i = 1; i <= 30; i++) {
    const n = String(i).padStart(2, '0');
    const period = i <= 12 ? '4' : i <= 24 ? '7' : 'CAS';
    const done = {}, steps = {};
    Object.keys(dates).forEach((id, k) => { if ((i * 7 + k * 3) % 5 < 3) done[id] = true; else if ((i + k) % 3 === 0) steps[id + ':0'] = true; });
    // A path pick alone (ca-46 is a paths activity) is not a start: the "started" chip must not count these.
    if (has('ca-46') && !done['ca-46'] && !steps['ca-46:0'] && i % 2 === 0) steps['ca-46:path:a'] = true;
    const exitChecks = {};
    ['ca-14', 'ca-15'].filter(has).forEach((cid, ci) => {
      if (i % 4 === ci) return;
      const items = (CLASS_ACTIVITIES.find(a => a.id === cid).check || {}).items || [];
      const type = (CLASS_ACTIVITIES.find(a => a.id === cid).check || {}).type;
      const picks = items.map((it, q) => ((i + q) % 4 === 0) ? 'x' : (type === 'nextNote' ? String(it.answer.fret) : it.answer));
      const score = picks.filter((p, q) => p !== 'x').length;
      exitChecks[cid] = { score, total: items.length, at: day(-3), picks };
      delete done[cid];
    });
    const u = usageSeed(i), completed = {}, skills = {};
    for (let k = 0; k < u.steps; k++) completed['m1w1-b-sec0-' + k] = true;
    skillIds.slice(0, u.got).forEach(id => { skills[id] = 'gotit'; });
    if (u.minutes) store.set('minutes/stub-uid-' + n + '/weeks/2026-W45', { seconds: u.minutes * 60 });
    // The Songs page's stars (2026-12-13), made up by index (FAV_WANT below works them out apart from the console).
    const songFavs = {};
    if (i % 3 === 0) songFavs['sweet child o mine'] = true;
    if (i % 4 === 0) songFavs['la bamba'] = true;
    if (i % 5 === 0) songFavs['smoke on the water'] = true;
    const stu = { uid: 'stub-uid-' + n, name: HOSTILE[n] || 'Test Student ' + n, email: 'student' + n + '@example.test', period,
      classActivities: done, caSteps: steps, exitChecks, skills, responses: {}, migrations: { swap45: true }, toolOpens: u.tools, completed, songFavs };
    if (spotAgo(i) !== null) stu.streak = { count: 1, lastDay: day(-spotAgo(i)) };
    students.push(stu);
  }
  students.forEach(s => store.set('progress/' + s.uid, s));
  const who = {};
  if (has('ca-48')) who['ca-48'] = { 'stub-uid-01': true, 'stub-uid-02': true, 'stub-uid-13': true };
  // A Who-limited exit check: its Students tab must count only these three.
  if (has('ca-15')) who['ca-15'] = { 'stub-uid-03': true, 'stub-uid-14': true, 'stub-uid-25': true };
  store.set('config/class', { configVersion: 1, gamesEnabled: true, gameOverrides: {}, activityBoard: board, activityBoardSeeded: true,
    activityDates: dates, hiddenActivities: has('ca-22') ? { 'ca-22': true } : {}, optionalActivities: has('ca-23') ? { 'ca-23': true } : {},
    archivedActivities: has('ca-30') ? { 'ca-30': true } : {}, activityPins: ['ca-25', 'ca-46'].filter(has), activityStudents: who,
    // Two cards kept in Today: the list's Kept in Today filter shows exactly these.
    keepTodayActivities: Object.fromEntries(['ca-43', 'ca-46'].filter(has).map(id => [id, true])),
    // One archived student: off every count, the list's and the board's alike.
    archived: { 'stub-uid-05': true } });
  const clone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
  const merge = (dst, src) => { Object.keys(src).forEach(k => { const v = src[k];
    if (v && v.__del) delete dst[k];
    else if (v && typeof v === 'object' && !Array.isArray(v)) { if (!dst[k] || typeof dst[k] !== 'object' || Array.isArray(dst[k])) dst[k] = {}; merge(dst[k], v); }
    else dst[k] = clone(v); }); return dst; };
  const snapOf = p => ({ exists: store.has(p), data: () => clone(store.get(p)), id: p.split('/').pop(), ref: docRef(p) });
  function docRef(p){ return { path: p, get: async () => snapOf(p),
    set: async (d, o) => { store.set(p, o && o.merge ? merge(clone(store.get(p) || {}), d) : clone(d)); },
    update: async d => store.set(p, merge(clone(store.get(p) || {}), d)), delete: async () => store.delete(p), collection: n => colRef(p + '/' + n) }; }
  function colRef(p){ const q = { doc: id => docRef(p + '/' + id), orderBy: () => q, limit: () => q, where: () => q,
    get: async () => { const docs = [...store.keys()].filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).indexOf('/') < 0).map(snapOf);
      return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; } }; return q; }
  const fdb = { collection: n => colRef(n), runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d), delete: r => r.delete() }),
    batch: () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const f of ops) await f(); } }; } };
  window.db = fdb; try { db = fdb; } catch (e) {}
  window.ensureDb = async () => fdb; try { ensureDb = window.ensureDb; } catch (e) {}
  window.firebase = window.firebase || {};
  firebase.firestore = Object.assign(firebase.firestore || {}, { FieldValue: { serverTimestamp: () => 'ts', delete: () => DEL, increment: n => n }, FieldPath: { documentId: () => '__name__' } });
  window.confirm = () => true; window.alert = m => { window.__alerts = (window.__alerts || []).concat(String(m)); };
  window.prompt = () => null;
  try { navigator.clipboard.writeText = async () => {}; } catch (e) {}
  return students.length;
})()`;

async function main() {
  const chrome = findChrome();
  if (!chrome) { console.error('console-layout-smoke: no Chrome/Chromium found — pass --chrome <path> or set CHROME'); process.exit(2); }
  if (typeof WebSocket === 'undefined') { console.error('console-layout-smoke: needs Node 22+ (global WebSocket)'); process.exit(2); }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const { srv, port } = await serve(ROOT);
  await browserSlot('console-layout-smoke');
  const prof = mkdtempSync(join(tmpdir(), 'gc-console-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  const fails = [];
  const stats = { views: 0, activities: 0, tabs: 0, filters: 0, folds: 0, searches: 0, board: 0, repaint: 0, writes: 0, backs: 0, shots: [] };
  const fail = (step, msg) => fails.push(step + ': ' + msg);
  let page;
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'console-layout-smoke');
    page = await openPage(cdp);
    const pageErrors = [];
    page.on((method, params) => {
      if (method === 'Runtime.exceptionThrown') { const d = params.exceptionDetails; pageErrors.push((d.exception && d.exception.description) || d.text); }
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') pageErrors.push(params.args.map(a => a.value || a.description || '').join(' '));
    });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    const size = async (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    const shot = async (name) => {
      if (!SHOTS) return;
      const r = await page.send('Page.captureScreenshot', { format: 'png' });
      const f = join(SHOTS, name + '.png'); writeFileSync(f, Buffer.from(r.data, 'base64')); stats.shots.push(f);
    };
    const js = (expr) => page.evalJs(expr);
    const errsSince = (n) => pageErrors.slice(n).filter(t => !NOISE.test(t || ''));
    // The two stub names that are markup: drawn as text, they add no element and run nothing.
    const xss = async (where) => {
      const r = await js(`({ ran: window.__xss, imgs: document.querySelectorAll('img[src="x"]').length })`);
      if (r.ran !== undefined || r.imgs) fail('names:' + where, 'a student name was drawn as markup (' + JSON.stringify(r) + ')');
      stats.xss = (stats.xss || 0) + 1;
    };
    await size(1366, 768);
    // Loads the console fresh against a new stub. Run again to prove what survives a reload (the units tree's fold).
    // keepConfig (JSON text of a config/class doc): put THAT doc in the new stub, so a setting survives the reload like it does on the server.
    // The console opens on Today (2026-12-20); every later section of this walk starts on the Class activities list, so a boot
    // clicks that rail row unless stay is set (the first boot checks Today itself).
    const bootConsole = async (keepConfig, stay) => {
      await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?teacher=true` });
      for (let i = 0; i < 80; i++) { await sleep(150); if (await js(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`).catch(() => false)) break; }
      await js(`ensureTeacherJs()`);
      for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`typeof showTeacherApp === 'function'`)) break; }
      await js(STUB_SEEDS);
      const n = await js(STUB);
      if (keepConfig) await js(`__store.set('config/class', ${keepConfig})`);
      await js(`showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; })`);
      for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`!!document.querySelector('#t-grid-container [data-tdy], #t-grid-container [data-ta-list]')`)) break; }
      if (!stay) {
        await js(`document.querySelector('#t-side [data-view="activities"]').click()`);
        for (let i = 0; i < 80; i++) { await sleep(100); if (await js(`!!document.querySelector('#t-grid-container [data-ta-list]')`)) break; }
      }
      return n;
    };
    const nStu = await bootConsole(undefined, true);
    const boot = await js(`({ err: window.__showErr || null, view: teacherView, side: document.querySelectorAll('#t-side [data-view]').length,
      current: [...document.querySelectorAll('#t-side [aria-current="page"]')].map(b => b.dataset.view),
      list: !!document.querySelector('[data-ta-list]'), rows: document.querySelectorAll('[data-ta-pick]').length,
      picked: activityDetailId, students: allStudentsRaw.length })`);
    if (boot.err) fail('boot', 'showTeacherApp threw ' + boot.err);
    if (boot.view !== 'today' || boot.list) fail('boot', 'the console did not open on Today (view ' + boot.view + ')');
    // 21 items for 16 views: the Manage group has one item per Manage section (6: + Lyric sheets), all view 'manage' (2026-12-07); Today is the first (2026-12-20); Practice minutes, Spot checks and Problem reports are tabs on Students, not rows (2026-12-20, A3).
    if (boot.side !== 21) fail('boot', 'the sidebar has ' + boot.side + ' items, expected 21');
    if (JSON.stringify(boot.current) !== '["today"]') fail('boot', 'the current sidebar item is ' + JSON.stringify(boot.current));
    if (boot.students !== nStu) fail('boot', 'the console read ' + boot.students + ' students, the stub has ' + nStu);
    await sleep(300);
    await shot('01-console-on-load-1366');

    // ── Today (2026-12-20, teacher-today.js): the console's opening page, at 1366x657 ──
    {
      const n0 = pageErrors.length;
      let s0 = '', s1 = '';
      await size(1366, 657); await sleep(200);
      // What the stub makes current, worked out here from the stub's own config and students (not from the console's code):
      // dated today (ca-46), Keep practicing (ca-25, ca-46), Kept in Today (ca-43, ca-46). Done = classActivities[id] === true among
      // the students the card is for (its Who list, else everyone) who are not archived.
      const want = await js(`(() => { const cfg = __store.get('config/class'); const today = dayStr(new Date());
        const ids = [...new Set([...Object.keys(cfg.activityDates).filter(i => cfg.activityDates[i] === today && cfg.activityBoard[i]), ...Object.keys(cfg.keepTodayActivities), ...cfg.activityPins])];
        const studs = [...__store.keys()].filter(k => k.startsWith('progress/')).map(k => __store.get(k)).filter(st => !(cfg.archived || {})[st.uid]);
        return ids.map(id => { const who = (cfg.activityStudents || {})[id]; const forIt = studs.filter(st => !who || who[st.uid] === true);
          const done = forIt.filter(st => st.classActivities[id] === true).length; return { id, total: forIt.length, done }; }); })()`);
      const t = await js(`(() => { const rows = [...document.querySelectorAll('[data-tdy] .tdy-act')].map(b => ({ id: b.dataset.id, tab: b.dataset.openTab, text: b.innerText.replace(/\\s+/g, ' '),
          fill: b.querySelector('.ta-bar i') && b.querySelector('.ta-bar i').style.width }));
        const card = document.querySelector('[data-tdy]'); const box = document.getElementById('t-grid-container');
        return { rows, subs: [...document.querySelectorAll('[data-tdy] .tdy-sub')].map(x => x.innerText), written: (document.querySelector('#tdy-h-wr') || {}).parentNode ? document.querySelector('#tdy-h-wr').parentNode.innerText.replace(/\\s+/g, ' ') : '',
          stu: [...document.querySelectorAll('[data-tdy] .tdy-stu')].map(b => ({ uid: b.dataset.uid, text: b.innerText.replace(/\\s+/g, ' ') })),
          more: (document.querySelector('[data-tdy] [data-today-go="behind"]') || {}).innerText || '', trouble: !!document.querySelector('[data-tdy] [data-ta-goto-view="trouble"]'),
          title: document.querySelector('#teacher-app .t-title').textContent, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          pageH: document.documentElement.scrollHeight, winH: innerHeight, needs: !!document.getElementById('t-access-alert'),
          colW: [...document.querySelectorAll('[data-tdy] > *')].map(x => Math.round(x.getBoundingClientRect().width)) }; })()`);
      const wantIds = want.map(w => w.id).sort().join();
      if (t.rows.map(r => r.id).sort().join() !== wantIds) fail('today', 'activity rows ' + t.rows.map(r => r.id) + ', the stub makes current ' + wantIds);
      if (t.rows.length !== new Set(t.rows.map(r => r.id)).size) fail('today', 'an activity is listed twice');
      if (t.rows.some(r => r.tab !== 'students')) fail('today', 'a row does not open the Students tab');
      for (const w of want) {
        const r = t.rows.find(x => x.id === w.id); if (!r) continue;
        const left = w.total - w.done, isCheck = false;
        if (!new RegExp(`${w.done}/${w.total} ${isCheck ? 'turned in' : 'done'}`).test(r.text)) fail('today:' + w.id, `the done count is not ${w.done}/${w.total}: ` + JSON.stringify(r.text));
        if (!(left ? new RegExp(`\\b${left} not done`).test(r.text) : /All done/.test(r.text))) fail('today:' + w.id, `the not-done count is not ${left}: ` + JSON.stringify(r.text));
        if (r.fill !== Math.round(w.done / w.total * 100) + '%') fail('today:' + w.id, 'the bar is ' + r.fill + ', expected ' + Math.round(w.done / w.total * 100) + '%');
      }
      if (JSON.stringify(t.subs.map(x => x.toLowerCase())) !== JSON.stringify(['dated today', 'kept in today', 'keep practicing'])) fail('today', 'the groups are ' + JSON.stringify(t.subs));
      if (t.title !== 'Today') fail('today', 'the page title is ' + JSON.stringify(t.title));
      // The first load with the roster read seeds every answer as seen (teacherWrittenSeed): the stub has none, so "No new written answers, 0 in all"; the answers added below are what count as new.
      if (!/^Written answers\b/.test(t.written) || !/No new written answers/.test(t.written) || !/\b0 in all/.test(t.written)) fail('today', 'written answers card: ' + JSON.stringify(t.written));
      if (t.stu.length > 5) fail('today', t.stu.length + ' students listed, the most is 5');
      if (!t.trouble) fail('today', 'no link to Trouble spots');
      if (t.sideways > 0) fail('today', 'scrolls sideways by ' + t.sideways + 'px');
      if (t.pageH > t.winH) fail('today', `the page is ${t.pageH}px tall, more than one 1366x657 screen (${t.winH}px)`);
      stats.today = { rows: t.rows.length, stu: t.stu.length, more: t.more };
      await shot('today-01-opening-1366x657');
      // A written answer: the stub's first answer slot, filled for two students, is "2 new" after the baseline (set on opening Written answers).
      await js(`document.querySelector('#t-side [data-view="responses"]').click()`); await sleep(300);
      const seen0 = await js(`localStorage.getItem('gc-teacher-written-seen')`);
      if (seen0 !== '[]') fail('today:written', 'opening Written answers left the seen record at ' + JSON.stringify(seen0) + ', expected "[]" (no answers drawn yet)');
      const slotKey = await js(`(() => { for (const w of SETS) { const sl = setShortResponses(w); if (sl.length && !sl[0].isPR) return sl[0].key; } return null; })()`);
      if (!slotKey) fail('today:written', 'no answer slot in the loaded sets');
      else {
        // Added while Today is up (a refresh on Written answers itself would count them as seen).
        await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = { ${JSON.stringify(slotKey)}: 'A made-up answer' }; __store.set('progress/' + u, d); })`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(800);
        const w2 = await js(`document.querySelector('#tdy-h-wr').parentNode.innerText.replace(/\\s+/g, ' ')`);
        if (!/2 new written answers/.test(w2)) fail('today:written', 'after two answers were added the card says ' + JSON.stringify(w2));
        await shot('today-02-new-written-answers-1366x657');
        // Read written answers opens the set with the new answers (teacherTodayGo), whichever set the Skills grid was on.
        await js(`(() => { const o = SETS.find(w => !w.locked && setShortResponses(w).every(s => s.key !== ${JSON.stringify(slotKey)})); if (o) teacherSetId = o.id; })()`);
        await js(`document.querySelector('[data-tdy] [data-today-go="written"]').click()`); await sleep(300);
        if (!(await js(`setShortResponses(SETS.find(w => w.id === teacherSetId)).some(s => s.key === ${JSON.stringify(slotKey)})`))) fail('today:written', 'Read written answers did not open the set with the new answers');
        const seen1 = await js(`(JSON.parse(localStorage.getItem('gc-teacher-written-seen')) || []).length`);
        if (seen1 !== 2) fail('today:written', 'Written answers did not record the 2 it showed (' + JSON.stringify(seen1) + ')');
        await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
        const w3 = await js(`document.querySelector('#tdy-h-wr').parentNode.innerText.replace(/\\s+/g, ' ')`);
        if (!/No new written answers/.test(w3)) fail('today:written', 'after reading them the card says ' + JSON.stringify(w3));
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = {}; __store.set('progress/' + u, d); }); localStorage.removeItem('gc-teacher-written-seen')`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(800);
      }
      // Students falling behind: the stub has nobody 3 required activities behind (only Unit 4 cards can block; Semester 1 never does), so make
      // them: ca-43 stops being kept, ca-48 goes to the whole class dated 6 days ago, ca-49 is dated 7 days ago. Every student not done on all
      // three (and not CAS, not archived) is behind by 3, the oldest 7 days ago: worked out here from the stub's students.
      {
        const keepCfg = await js(`JSON.stringify(__store.get('config/class'))`);
        // Students 01-08 also have none of the three marked done (the stub marks about 60% done at random).
        const keepStu = await js(`JSON.stringify([1,2,3,4,5,6,7,8].map(i => __store.get('progress/stub-uid-0' + i)))`);
        await js(`[1,2,3,4,5,6,7,8].forEach(i => { const d = __store.get('progress/stub-uid-0' + i); ['ca-43', 'ca-48', 'ca-49'].forEach(id => { delete d.classActivities[id]; }); __store.set('progress/stub-uid-0' + i, d); })`);
        const exp = await js(`(() => { const cfg = __store.get('config/class'); const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); };
          delete cfg.keepTodayActivities['ca-43']; delete cfg.activityStudents['ca-48']; cfg.activityDates['ca-48'] = day(-6); cfg.activityDates['ca-49'] = day(-7); __store.set('config/class', cfg);
          return [...__store.keys()].filter(k => k.startsWith('progress/')).map(k => __store.get(k)).filter(st => !cfg.archived[st.uid] && st.period !== 'CAS'
            && ['ca-43', 'ca-48', 'ca-49'].every(id => st.classActivities[id] !== true)).length; })()`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(800);
        await js(`loadTeacherClassConfig().then(() => { teacherApplyRosterFilter(); setTeacherView('activities'); })`); await sleep(400);
        await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(400);
        const b = await js(`({ stu: [...document.querySelectorAll('[data-tdy] .tdy-stu')].map(x => ({ uid: x.dataset.uid, text: x.innerText.replace(/\\s+/g, ' ') })),
          more: (document.querySelector('[data-tdy] [data-today-go="behind"]') || {}).innerText || '', pageH: document.documentElement.scrollHeight, winH: innerHeight,
          subs: [...document.querySelectorAll('[data-tdy] .tdy-sub')].map(x => x.innerText.toLowerCase()) })`);
        if (exp < 6) fail('today:behind', 'the stub makes only ' + exp + ' students behind, the See-all line needs 6 or more');
        if (b.stu.length !== Math.min(5, exp)) fail('today:behind', b.stu.length + ' students listed, expected ' + Math.min(5, exp));
        if (!new RegExp('See all ' + exp + ' who are behind').test(b.more)) fail('today:behind', 'the See-all line is ' + JSON.stringify(b.more) + ', expected ' + exp);
        if (b.stu.some(x => !/3 not done since/.test(x.text))) fail('today:behind', 'a row does not say 3 not done: ' + JSON.stringify(b.stu[0].text));
        if (b.pageH > b.winH) fail('today:behind', `the page is ${b.pageH}px tall with 5 students listed (one screen is ${b.winH}px)`);
        stats.today.behind = exp;
        await shot('today-04-falling-behind-1366x657');
        t.stu = b.stu; t.more = b.more;
        // The stub goes back as it was (the Today page keeps no state of its own).
        s0 = keepCfg; s1 = keepStu;
      }
      // A name opens that student's page; "See all" opens Students on Behind the class.
      if (t.stu.length) {
        await js(`document.querySelector('[data-tdy] .tdy-stu').click()`); await sleep(250);
        const sd = await js(`({ view: teacherView, panel: teacherPanelUid, on: document.getElementById('t-stupanel').classList.contains('on') })`);
        if (sd.view !== 'today' || sd.panel !== t.stu[0].uid || !sd.on) fail('today:student', 'a name opened ' + JSON.stringify(sd) + ' (want the side panel over Today)');
        await js(`teacherPanelClose()`); await sleep(250);
      }
      if (t.more) {
        await js(`document.querySelector('[data-tdy] [data-today-go="behind"]').click()`); await sleep(250);
        const sb = await js(`({ view: teacherView, filter: teacherStuFilter, rows: document.querySelectorAll('.stu-row').length })`);
        if (sb.view !== 'students' || sb.filter !== 'behind') fail('today:behind', 'See all opened ' + JSON.stringify(sb));
        await js(`teacherSetStudentFilter('all'); document.querySelector('#t-side [data-view="today"]').click()`); await sleep(250);
      }
      await js(`__store.set('config/class', JSON.parse(${JSON.stringify(s0)})); JSON.parse(${JSON.stringify(s1)}).forEach(d => __store.set('progress/' + d.uid, d)); document.querySelector('[data-refresh-students]').click()`); await sleep(800);
      await js(`loadTeacherClassConfig().then(() => { teacherApplyRosterFilter(); setTeacherView('today'); })`); await sleep(400);
      // A current activity opens on Students, with its row picked in the list.
      await js(`document.querySelector('[data-tdy] .tdy-act').click()`); await sleep(350);
      const od = await js(`({ view: teacherView, id: activityDetailId, tab: activityDetailTab, sel: document.querySelector('[data-ta-tab][aria-selected="true"]')?.dataset.taTab })`);
      if (od.view !== 'activities' || od.id !== t.rows[0].id || od.tab !== 'students' || od.sel !== 'students') fail('today:open', 'a row opened ' + JSON.stringify(od));
      await shot('today-03-row-opens-students-tab-1366x657');
      await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(250);
      const e = errsSince(n0); if (e.length) fail('today', 'page error: ' + e[0]);
      await xss('Today');
      await size(1366, 768);
    }


    // ── The find box and the student side panel (2026-12-20, teacher-find.js), at 1366x657 ──
    {
      const n0 = pageErrors.length;
      await size(1366, 657);
      await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
      const typeFind = async (txt) => { await js(`(() => { const i = document.getElementById('t-find-input'); i.focus(); i.value = ${JSON.stringify(txt)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(120); };
      const find = () => js(`({ open: !document.getElementById('t-find-list').hidden, items: [...document.querySelectorAll('#t-find-list .t-find-item')].map(x => ({ label: x.querySelector('.t-find-label').innerText, sub: x.querySelector('.t-find-sub').innerText, on: x.classList.contains('on') })),
        heads: [...document.querySelectorAll('#t-find-list .t-find-head')].map(x => x.innerText.toLowerCase()), none: (document.querySelector('#t-find-list .t-find-none') || {}).innerText || '',
        box: (() => { const r = document.getElementById('t-find').getBoundingClientRect(); const h = document.querySelector('header.header').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, hb: h.bottom, hr: h.right, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })() })`);
      const pressKey = (k) => js(`document.getElementById('t-find-input').dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }))`);
      const where = () => js(`({ view: teacherView, uid: studentDetailUid, act: activityDetailId, tab: activityDetailTab, songsFind: teacherSongsFind, manage: typeof teacherManageSection === 'undefined' ? null : teacherManageSection, val: document.getElementById('t-find-input').value })`);
      // The box is in the header, inside it, one row, and the header did not grow.
      let f = await find();
      if (f.box.t < 0 || f.box.b > f.box.hb || f.box.r > f.box.hr) fail('find:box', 'the find box is outside the header ' + JSON.stringify(f.box));
      if (await js(`document.getElementById('t-find-input').getAttribute('role')`) !== 'combobox') fail('find:box', 'the input is not a combobox');
      if (f.open) fail('find:box', 'the list is open with nothing typed');
      // Students: names and the made-up markup name.
      await typeFind('student 07'); f = await find();
      if (!f.open || f.items.length !== 1 || !/Test Student 07/.test(f.items[0].label) || !/Period 4/.test(f.items[0].sub) || f.heads.join() !== 'students') fail('find:student', 'typing "student 07": ' + JSON.stringify(f));
      await shot('find-01-student-1366x657');
      await pressKey('Enter'); await sleep(300);
      let w = await where();
      if (w.view !== 'students' || w.uid !== 'stub-uid-07' || w.val !== '') fail('find:student', 'Enter opened ' + JSON.stringify(w));
      await typeFind('evil'); f = await find();
      if (f.items.length !== 1 || !/Evil/.test(f.items[0].label)) fail('find:xss', 'the markup name is not one result: ' + JSON.stringify(f.items));
      await xss('the find list');
      await pressKey('Escape'); f = await find();
      if (f.open || (await where()).val !== '') fail('find:esc', 'Esc left the list open or text in the box');
      // Activities: by #number, by id and by a title word. ca-46 is current, so it opens on Students; ca-18 is not, so on Settings.
      const num46 = await js(`teacherBoardView(teacherClassConfig).number['ca-46']`);
      await typeFind('#' + num46); f = await find();
      if (!f.items.length || !/^#\d+ · /.test(f.items[0].label) || f.items[0].on !== true || !f.items.some(i => /ca-46/.test(i.sub)) || !f.heads.includes('activities')) fail('find:activity', `"#${num46}": ` + JSON.stringify(f.items));
      await typeFind('ca-46'); f = await find();
      if (f.items.filter(i => /ca-46$/.test(i.sub)).length !== 1 || f.items.length !== 1) fail('find:activity', '"ca-46" is not one result: ' + JSON.stringify(f.items));
      await pressKey('Enter'); await sleep(350);
      w = await where();
      if (w.view !== 'activities' || w.act !== 'ca-46' || w.tab !== 'students') fail('find:activity', 'Enter on ca-46 opened ' + JSON.stringify(w));
      await typeFind('ca-18'); await pressKey('Enter'); await sleep(350);
      w = await where();
      if (w.act !== 'ca-18' || w.tab !== 'settings') fail('find:activity', 'Enter on ca-18 opened ' + JSON.stringify(w));
      await typeFind('strum pattern'); f = await find();
      if (!f.items.some(i => /Strum Pattern/.test(i.label))) fail('find:activity', 'a title word finds nothing: ' + JSON.stringify(f.items));
      // Songs: fills the Songs page's own Find a song box.
      // A song the Songs page lists (a library card, worked out here from the stub's config): its words find it.
      const song = await js(`(() => { const a = CLASS_ACTIVITIES.find(a => caIsLibraryCard(a, teacherClassConfig.songLibrary || {})); return a ? teacherActivityTitle(a, teacherClassConfig).split(' — ')[0].replace(/^["“]|["”]$/g, '') : null; })()`);
      if (!song) fail('find:song', 'the stub has no library song');
      const words = (song || 'x').toLowerCase().replace(/["”“]/g, '').split(/\s+/).slice(0, 2).join(' ');
      await typeFind(words); f = await find();
      const songItems = f.items.filter(i => /Songs page|Teacher-only/.test(i.sub));
      if (!songItems.length || !f.heads.includes('songs')) fail('find:song', `"${words}" finds no song: ` + JSON.stringify(f));
      await shot('find-02-activity-and-song-results-1366x657');
      const songRow = f.items.findIndex(i => /Songs page/.test(i.sub));
      for (let k = 0; k < songRow; k++) await pressKey('ArrowDown');
      await pressKey('Enter'); await sleep(450);
      w = await where();
      const shown = await js(`(document.querySelector('[data-tsongs-find]') || {}).value`);
      if (w.view !== 'songs' || !w.songsFind.toLowerCase().includes(words) || !(shown || '').toLowerCase().includes(words)) fail('find:song', 'Enter on a song opened ' + JSON.stringify(w) + ' with the Songs box at ' + JSON.stringify(shown));
      const listed = await js(`(document.querySelector('[data-tsongs-list]') || {}).innerText || ''`);
      if (!listed.toLowerCase().includes(words.replace(/["”]/g, ''))) fail('find:song', 'the Songs list after the jump does not show the song: ' + JSON.stringify(listed.slice(0, 100)));
      await js(`teacherSongsFind = ''`);
      // Pages: a sidebar row, a Manage section and a page that is not a sidebar row.
      await typeFind('backup'); f = await find();
      if (!f.heads.includes('pages') || !f.items.some(i => i.label === 'Backup')) fail('find:page', '"backup": ' + JSON.stringify(f.items));
      await pressKey('Enter'); await sleep(350);
      w = await where();
      if (w.view !== 'manage' || w.manage !== 'backup') fail('find:page', 'Backup opened ' + JSON.stringify(w));
      await typeFind('practice min'); await pressKey('Enter'); await sleep(350);
      if ((await where()).view !== 'minutes') fail('find:page', '"practice min" did not open Practice minutes');
      await typeFind('zzqxj'); f = await find();
      if (!f.open || f.items.length || !/Nothing matches/.test(f.none)) fail('find:none', JSON.stringify(f));
      await pressKey('Escape');
      // "/" focuses the box from the page (not from a typing box).
      await js(`document.activeElement && document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }))`);
      if (!(await js(`document.activeElement && document.activeElement.id === 't-find-input'`))) fail('find:slash', '"/" did not focus the find box');
      await js(`document.activeElement.blur()`);
      stats.find = 'students, activities (#n, id, title), songs, pages, none, Esc, "/"';

      // ── The side panel ──
      const panel = () => js(`(() => { const p = document.getElementById('t-stupanel'); if (!p) return null; const r = p.getBoundingClientRect(), b = document.getElementById('t-stupanel-body');
        return { on: p.classList.contains('on'), uid: teacherPanelUid, view: teacherView, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width),
          name: (p.querySelector('.stu-detail-name') || {}).innerText || '', back: !!p.querySelector('[data-back-to-students]'), full: !!p.querySelector('[data-stupanel-full]'), x: !!p.querySelector('[data-stupanel-close]'),
          scrollable: b.scrollHeight > b.clientHeight, focus: document.activeElement && (document.activeElement.dataset.stupanelClose !== undefined), winY: Math.round(scrollY) }; })()`);
      // 1. The Skills grid: the page keeps its scroll, the panel is the full page's own renderer.
      await js(`document.querySelector('#t-side [data-view="skills"]').click()`); await sleep(400);
      await js(`window.scrollTo(0, 120); window.__listY = Math.round(scrollY)`); await sleep(100);
      await js(`window.__opener = document.querySelectorAll('td.nc[data-open-student] .t-name-link')[3]; window.__opener.click()`); await sleep(450);
      let pn = await panel();
      const uid3 = await js(`window.__opener.dataset.uid`);
      if (!pn || !pn.on || pn.uid !== uid3 || pn.view !== 'skills') fail('panel:skills', 'a Skills-grid name did not open the panel over the grid: ' + JSON.stringify(pn));
      else {
        if (pn.w > 600 || pn.right !== await js(`document.documentElement.clientWidth`) || pn.top < 40 || pn.bottom !== 657) fail('panel:layout', 'the panel is not docked right under the header at 1366x657: ' + JSON.stringify(pn));
        if (pn.back) fail('panel:renderer', 'the panel carries the "All students" way back');
        if (!pn.full || !pn.x || !pn.focus) fail('panel:controls', 'Open full page / X / focus on X: ' + JSON.stringify(pn));
        if (pn.winY !== await js(`window.__listY`)) fail('panel:scroll', `the page underneath scrolled from ${await js('window.__listY')} to ${pn.winY}`);
        if (!pn.scrollable) fail('panel:scroll', 'the panel body does not scroll');
        const same = await js(`(() => { const d = document.createElement('div'); renderTeacherStudentDetail(teacherPanelUid, d); return d.innerHTML === document.getElementById('t-stupanel-body').innerHTML && d.innerHTML.length > 2000; })()`);
        if (!same) fail('panel:renderer', "the panel's page is not what renderTeacherStudentDetail draws for the full page (or is empty)");
        if (!/Test Student|Evil|O'Brien/.test(pn.name)) fail('panel:name', 'the panel shows ' + JSON.stringify(pn.name));
        await shot('panel-01-skills-grid-1366x657');
        // Another name replaces the student; the panel body keeps one student's page only.
        await js(`document.querySelectorAll('td.nc[data-open-student]')[6].click()`); await sleep(250);
        const pn2 = await panel();
        if (pn2.uid === uid3 || !pn2.on || (await js(`document.querySelectorAll('#t-stupanel .stu-detail-name').length`)) !== 1) fail('panel:replace', 'a second name did not replace the first: ' + JSON.stringify(pn2));
        // Esc closes it and the name that opened it has focus again.
        await js(`window.__opener = document.querySelectorAll('td.nc[data-open-student] .t-name-link')[3]; window.__opener.click()`); await sleep(300);
        await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`); await sleep(350);
        pn = await panel();
        if (pn.on || pn.uid !== null || pn.winY !== await js(`window.__listY`)) fail('panel:esc', 'Esc did not close the panel or the page moved: ' + JSON.stringify(pn));
        if (await js(`document.activeElement !== window.__opener`)) fail('panel:esc', 'focus did not return to the name that opened the panel');
        if ((await js(`document.getElementById('t-stupanel-body').innerHTML`)).length) fail('panel:esc', 'the closed panel still holds a student page');
        // The X closes it.
        await js(`document.querySelectorAll('td.nc[data-open-student]')[3].click()`); await sleep(300);
        await js(`document.querySelector('[data-stupanel-close]').click()`); await sleep(300);
        if ((await panel()).on) fail('panel:x', 'the X did not close the panel');
        // Esc in an EMPTY find box blurs the box and leaves the panel open; a repaint keeps the focus on the same control inside it.
        await js(`document.querySelectorAll('td.nc[data-open-student]')[3].click()`); await sleep(300);
        await js(`(() => { const i = document.getElementById('t-find-input'); i.focus(); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); })()`); await sleep(250);
        if (!(await panel()).on) fail('panel:esc-find', 'Esc in an empty find box also closed the student panel');
        const kept = await js(`(() => { const b = document.getElementById('t-stupanel-body'); const els = [...b.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')]; if (els.length < 2) return 'few'; els[1].focus(); teacherPanelRepaint(); const now = [...b.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')]; return document.activeElement === now[1] && b.contains(document.activeElement) ? 'kept' : 'lost'; })()`);
        if (kept !== 'kept') fail('panel:focus-repaint', 'the panel repaint left the focus ' + kept);
        await js(`document.querySelector('[data-stupanel-close]').click()`); await sleep(300);
        // A Clear takes its own row away: the focus must not slide onto the NEXT row's Clear (a second Enter would clear another
        // activity), and "Clear all" leaves it on the panel itself. A stub student with 2 or more blockers; every clear is undone after.
        // The stub class has no student with 2 blockers (the done flags are made up by index): one student's done flags are emptied for this step, put back after.
        const two = await js(`(() => { const wipe = x => Object.assign({}, x, { classActivities: {}, caSteps: {}, exitChecks: {} });
          const s = allStudents.find(x => teacherBlockersFor(wipe(x), teacherClassConfig).length >= 2); if (!s) return null;
          window.__wiped = { s, ca: s.classActivities, st: s.caSteps, ec: s.exitChecks }; s.classActivities = {}; s.caSteps = {}; s.exitChecks = {}; return s.uid; })()`);
        if (!two) fail('panel:clear-focus', 'no stub student has 2 or more blockers: the Clear focus step cannot run');
        else {
          const clears = () => js(`[...document.querySelectorAll('#t-stupanel-body [data-set-activity-clear]')].map(b => b.dataset.id)`);
          const focusNow = () => js(`({ onClear: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-set-activity-clear]')), onPanel: document.activeElement === document.getElementById('t-stupanel'), inBody: document.getElementById('t-stupanel-body').contains(document.activeElement) })`);
          await js(`teacherOpenStudentPanel(${JSON.stringify(two)}, null)`); await sleep(400);
          const ids0 = await clears();
          await js(`(() => { const b = document.querySelector('#t-stupanel-body [data-set-activity-clear]'); b.focus(); b.click(); })()`); await sleep(500);
          const ids1 = await clears(), f1 = await focusNow();
          if (ids1.length !== ids0.length - 1 || ids1.includes(ids0[0])) fail('panel:clear-focus', `Clear on the first row left ${JSON.stringify(ids1)} of ${JSON.stringify(ids0)}`);
          else if (f1.onClear) fail('panel:clear-focus', 'after Clear removed its row the focus is on another Clear button: ' + JSON.stringify(f1));
          else if (!f1.onPanel) fail('panel:clear-focus', 'after Clear removed its row the focus is not on the panel: ' + JSON.stringify(f1));
          if (ids1.length) {
            await js(`(() => { const b = document.querySelector('#t-stupanel-body [data-clear-all-blockers]'); b.focus(); b.click(); })()`); await sleep(500);
            const f2 = await focusNow();
            if ((await clears()).length || f2.onClear || !f2.onPanel) fail('panel:clear-focus', 'after Clear all the focus is not on the panel: ' + JSON.stringify(f2));
          }
          for (const id of ids0) await js(`teacherSetActivityClear(${JSON.stringify(two)}, ${JSON.stringify(id)}, 'unclear')`);
          await js(`(() => { const w = window.__wiped; w.s.classActivities = w.ca; w.s.caSteps = w.st; w.s.exitChecks = w.ec; })()`);
          await sleep(300);
          await js(`document.querySelector('[data-stupanel-close]').click()`); await sleep(300);
        }
        // Open full page: the Students page on that student, panel gone.
        await js(`document.querySelectorAll('td.nc[data-open-student]')[3].click()`); await sleep(300);
        await js(`document.querySelector('[data-stupanel-full]').click()`); await sleep(350);
        const full = await js(`({ view: teacherView, uid: studentDetailUid, on: document.getElementById('t-stupanel').classList.contains('on'), back: !!document.querySelector('#t-grid-container [data-back-to-students]'), cur: [...document.querySelectorAll('#t-side [aria-current="page"]')].map(b => b.dataset.view) })`);
        if (full.view !== 'students' || full.uid !== uid3 || full.on || !full.back || full.cur.join() !== 'students') fail('panel:full', 'Open full page: ' + JSON.stringify(full));
        // The roster's own rows stay the full page.
        await js(`backToStudentsRoster(); document.querySelector('.stu-row[data-open-student]').click()`); await sleep(300);
        const roster = await js(`({ view: teacherView, uid: studentDetailUid, on: document.getElementById('t-stupanel').classList.contains('on') })`);
        if (roster.view !== 'students' || !roster.uid || roster.on) fail('panel:roster', 'a roster row opened ' + JSON.stringify(roster));
      }
      // 2. An activity's Students tab: its one list (Not done, then Done; the table under it went 2026-12-21), each name once.
      await js(`setTeacherView('activities'); teacherPickActivity('ca-46')`); await sleep(500);
      await js(`teacherSetDetailTab('students')`); await sleep(150);
      const rollN = await js(`document.querySelectorAll('[data-ta-pane="students"] .ta-roll .t-name-link').length`), tabN = await js(`document.querySelectorAll('[data-ta-pane="students"] td.nc .t-name-link').length`);
      const forN = await js(`allStudents.filter(s => teacherActivityForStudent(CLASS_ACTIVITIES.find(a => a.id === 'ca-46'), s.uid, teacherClassConfig)).length`);
      if (!rollN || rollN !== forN || tabN) fail('panel:activity', `names on the Students tab: ${rollN} in the list (${forN} students it is for), ${tabN} in a table (none expected)`);
      await js(`document.querySelector('[data-ta-pane="students"] .ta-roll-not .t-name-link').click()`); await sleep(450);
      pn = await panel();
      if (!pn || !pn.on || pn.view !== 'activities') fail('panel:activity', 'a Students-tab name: ' + JSON.stringify(pn));
      if (await js(`activityDetailId`) !== 'ca-46') fail('panel:activity', 'the activity underneath changed');
      await shot('panel-02-activity-students-tab-1366x657');
      // A change made in the panel's own page (Clear on Today's activity) draws in the panel; the sidebar closes it.
      await js(`document.querySelector('#t-side [data-view="skills"]').click()`); await sleep(300);
      if ((await panel()).on) fail('panel:view', 'a view change left the panel open');
      // 3. Written answers (two made-up answers).
      const slotKey2 = await js(`(() => { for (const w of SETS) { const sl = setShortResponses(w); if (sl.length && !sl[0].isPR) return { key: sl[0].key, set: w.id }; } return null; })()`);
      if (slotKey2) {
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = { ${JSON.stringify(slotKey2.key)}: 'A made-up answer' }; __store.set('progress/' + u, d); }); teacherSetId = ${JSON.stringify(slotKey2.set)}`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(700);
        await js(`document.querySelector('#t-side [data-view="responses"]').click()`); await sleep(400);
        const rn = await js(`document.querySelectorAll('.tr-card .tr-name .t-name-link').length`);
        if (rn !== 2) fail('panel:written', rn + ' linked names on Written answers, expected 2');
        else {
          await js(`document.querySelector('.tr-card .tr-name .t-name-link').click()`); await sleep(450);
          pn = await panel();
          if (!pn || !pn.on || pn.view !== 'responses' || !/made-up answer/.test(await js(`document.getElementById('t-stupanel-body').innerText`))) fail('panel:written', 'a Written-answers name: ' + JSON.stringify(pn));
          await shot('panel-03-written-answers-1366x657');
          await js(`teacherPanelClose()`); await sleep(300);
        }
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = {}; __store.set('progress/' + u, d); }); localStorage.removeItem('gc-teacher-written-seen'); document.querySelector('[data-refresh-students]').click()`); await sleep(700);
      } else fail('panel:written', 'no answer slot in the loaded sets');
      await shot('find-03-header-1366x657');
      await xss('the side panel');
      const e = errsSince(n0); if (e.length) fail('find+panel', 'page error: ' + e[0]);
      await size(1366, 768);
    }

    // ── Every sidebar item ──
    /* Each view's own element (and, where the stub leaves a view empty, its
       own words): a view name the body has no painter for leaves the last
       view's content up, which a "rendered something" test can't tell apart. */
    const MARKERS = { today: ['[data-tdy]'], activities: ['[data-ta-split]'], songs: ['.t-songs'], tsongs: ['[data-tvs]'], livequiz: ['.lq-shell'], students: ['.stu-chart'],
      skills: ['td.nc[data-open-student]'], trouble: ['.tr-meta', /least-mastered skills/], minutes: ['.pm-t-table'], responses: ['.t-loading', /written a response/],
      manage: ['[data-set-open-through]'], games: ['[data-set-games]'], mic: ['.tg-class', /Collect mic recordings/], reports: ['.t-loading', /issue reports/],
      errors: ['.t-loading', /No errors logged/], songrequests: ['.t-loading', /No song requests/], songbuilder: ['[data-sb-root]'],
      usage: ['[data-tview="usage"]', /Which tools students open/], spotcheck: ['[data-tview="spotcheck"]', /Spot checks/] };
    const views = await js(`[...new Set([...document.querySelectorAll('#t-side [data-view]')].map(b => b.dataset.view))]`);
    // The three Students tabs are views with no rail row (2026-12-20): they are walked through the tab strip below.
    const TABV = ['minutes', 'spotcheck', 'reports'];
    const allViews = views.concat(TABV);
    if (JSON.stringify(views.slice().sort()) !== JSON.stringify(Object.keys(MARKERS).filter(k => !TABV.includes(k)).sort())) fail('sidebar', 'the sidebar views are ' + JSON.stringify(views) + ', expected ' + JSON.stringify(Object.keys(MARKERS).filter(k => !TABV.includes(k))));
    for (const v of views) {
      const n0 = pageErrors.length;
      await js(`document.querySelector('#t-side [data-view="${v}"]').click()`);
      await sleep(v === 'activities' ? 400 : 250);
      const r = await js(`({ view: teacherView, cur: [...document.querySelectorAll('#t-side [aria-current="page"]')].map(b => b.dataset.view),
        text: document.getElementById('t-grid-container').innerText.length, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        legend: getComputedStyle(document.getElementById('t-legend')).display, tabs: getComputedStyle(document.getElementById('t-week-tabs')).display })`);
      if (r.view !== v) fail('view:' + v, 'teacherView is ' + r.view);
      if (JSON.stringify(r.cur) !== JSON.stringify([v])) fail('view:' + v, 'current item ' + JSON.stringify(r.cur));
      if (!r.text) fail('view:' + v, 'rendered nothing');
      const mk = MARKERS[v];
      if (!mk) fail('view:' + v, 'no such view (no marker for it)');
      else {
        const m = await js(`(() => { const box = document.getElementById('t-grid-container'); return { el: !!box.querySelector(${JSON.stringify(mk[0])}), text: box.innerText }; })()`);
        if (!m.el || (mk[1] && !mk[1].test(m.text))) fail('view:' + v, 'its own content is not on screen (' + mk[0] + (mk[1] ? ' ' + mk[1] : '') + '): ' + JSON.stringify(m.text.slice(0, 80)));
      }
      if (r.sideways > 0) fail('view:' + v, 'page scrolls sideways by ' + r.sideways + 'px at 1366');
      if ((v === 'skills') !== (r.legend !== 'none')) fail('view:' + v, 'the Skills grid legend is ' + r.legend);
      if ((v === 'skills' || v === 'responses') !== (r.tabs !== 'none')) fail('view:' + v, 'the set tabs (Skills grid and Responses only) are ' + r.tabs);
      const e = errsSince(n0); if (e.length) fail('view:' + v, 'page error: ' + e[0]);
      stats.views++;
      if (v === 'skills') await shot('05-skills-grid-1366');
      if (v === 'manage') await shot('06-manage-1366');
    }
    await xss('every sidebar view');

    // ── Rail navigation (2026-12-20, A3): the rail fits 1366x657, Students folds, three views are tabs, counts, the back link ──
    {
      const n0 = pageErrors.length;
      // A fresh console: nothing folded or opened by the walk above (the rail's own defaults are what is measured).
      await js(`['gc-teacher-side-students', 'gc-teacher-side-manage', 'gc-teacher-side-backstage', 'teacherSideTree'].forEach(k => localStorage.removeItem(k))`);
      await bootConsole(undefined, true);
      await size(1366, 657); await sleep(250);
      const railNow = () => js(`(() => { const s = document.getElementById('t-side'), tr = document.getElementById('t-side-tree'), fb = document.querySelector('#t-side [data-side-fold]');
        return { sh: s.scrollHeight, ch: s.clientHeight, tree: !!tr && tr.offsetParent !== null, arrow: !!fb && fb.offsetParent !== null, rows: s.querySelectorAll('[data-view]').length, used: Math.round([...s.children].reduce((m, c) => Math.max(m, c.getBoundingClientRect().bottom), 0) - s.getBoundingClientRect().top) }; })()`);
      // The rail: no row for the three tab views; the Students group is four rows.
      const stuRows = await js(`[...document.querySelectorAll('#t-side [role=group][aria-label="Students"] [data-view]')].map(b => b.dataset.view).join()`);
      if (stuRows !== 'students,skills,trouble,responses') fail('rail', 'the Students group is ' + stuRows + ', expected students,skills,trouble,responses');
      if (await js(`!!document.querySelector('#t-side [data-view="minutes"], #t-side [data-view="spotcheck"], #t-side [data-view="reports"]')`)) fail('rail', 'a Practice minutes, Spot checks or Problem reports row is still in the rail');
      // The fit, on every rail page: the tree and its arrow only on Class activities; no scroll anywhere else.
      const fit = [];
      for (const v of views) {
        await js(`document.querySelector('#t-side [data-view="${v}"]').click()`); await sleep(v === 'activities' ? 400 : 200);
        const r = await railNow();
        fit.push(v + ' ' + r.used + '/' + r.ch);
        if (v === 'activities') { if (!r.arrow) fail('rail:fit', 'Class activities has no fold arrow for its units'); else if (!r.tree) fail('rail:fit', 'Class activities does not show its units tree'); }
        else {
          if (r.tree || r.arrow) fail('rail:fit', v + ': the units tree (' + r.tree + ') or its arrow (' + r.arrow + ') shows outside Class activities');
          // Usage, Mic recordings and Error log are in "Behind the scenes", which opens by itself for them (and stays open): the extra five rows may scroll.
          if (r.sh > r.ch && !['usage', 'mic', 'errors'].includes(v)) fail('rail:fit', v + ': the rail scrolls at 1366x657 (' + r.sh + 'px of ' + r.ch + 'px)');
        }
      }
      stats.rail = fit.join(', ');
      await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(400);
      await shot('rail-01-class-activities-tree-1366x657');
      // The walk above opened Behind the scenes (Usage, Mic recordings and Error log open it by themselves); fold it back to the rail's default look.
      if (await js(`!document.getElementById('t-side-items-backstage').hidden`)) { await js(`document.querySelector('#t-side [data-side-group-fold="backstage"]').click()`); await js(`localStorage.removeItem('gc-teacher-side-backstage')`); }
      await js(`document.querySelector('#t-side [data-view="students"]').click()`); await sleep(300);
      await shot('rail-02-students-no-scroll-1366x657');
      if (await js(`document.getElementById('t-side').scrollHeight > document.getElementById('t-side').clientHeight`)) fail('rail:fit', 'the rail scrolls on Students with Behind the scenes folded');
      // The tree's own fold choice survives a trip off the page and back.
      await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(300);
      await js(`document.querySelector('#t-side [data-side-fold]').click()`); await sleep(100);
      if (await js(`document.getElementById('t-side-tree').offsetParent !== null`)) fail('rail:tree', 'the arrow did not fold the tree');
      await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(150); await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(300);
      if (await js(`document.getElementById('t-side-tree').offsetParent !== null`)) fail('rail:tree', 'a folded units tree opened itself on coming back to Class activities');
      await js(`document.querySelector('#t-side [data-side-fold]').click()`); await sleep(100);
      if (!(await js(`document.getElementById('t-side-tree').offsetParent !== null`))) fail('rail:tree', 'the arrow did not show the tree again');
      // The Students group folds like Manage and is remembered over a reload; a tab's page opens it by itself.
      await js(`document.querySelector('#t-side [data-side-group-fold="students"]').click()`); await sleep(100);
      let g = await js(`({ hidden: document.getElementById('t-side-items-students').hidden, exp: document.querySelector('#t-side [data-side-group-fold="students"]').getAttribute('aria-expanded'), stored: localStorage.getItem('gc-teacher-side-students') })`);
      if (!g.hidden || g.exp !== 'false' || g.stored !== '0') fail('rail:fold', 'folding Students: ' + JSON.stringify(g));
      await bootConsole(undefined, true);
      g = await js(`({ hidden: document.getElementById('t-side-items-students').hidden, manage: document.getElementById('t-side-items-manage').hidden })`);
      if (!g.hidden || g.manage) fail('rail:fold', 'after a reload Students is ' + (g.hidden ? 'folded' : 'open') + ' (want folded) and Manage is ' + (g.manage ? 'folded' : 'open') + ' (want open)');
      await js(`setTeacherView('minutes')`); await sleep(400);
      g = await js(`({ hidden: document.getElementById('t-side-items-students').hidden, stored: localStorage.getItem('gc-teacher-side-students'), on: [...document.querySelectorAll('#t-side .t-side-item.on')].map(b => b.dataset.view).join() })`);
      if (g.hidden || g.stored !== '0' || g.on !== 'students') fail('rail:fold', 'Practice minutes (a Students tab) should open the folded group without storing it: ' + JSON.stringify(g));
      await js(`localStorage.removeItem('gc-teacher-side-students')`);

      // The tabs along the top of Students.
      await js(`document.querySelector('#t-side [data-view="students"]').click()`); await sleep(300);
      const strip = () => js(`(() => { const h = document.getElementById('t-stutabs'); return { shown: !h.hidden && h.offsetParent !== null, tabs: [...h.querySelectorAll('[data-stu-tab]')].map(b => b.innerText.trim().replace(/\\s+/g, ' ') + (b.getAttribute('aria-selected') === 'true' ? '*' : '')), title: document.querySelector('#teacher-app .t-title').textContent,
        cur: [...document.querySelectorAll('#t-side [aria-current="page"]')].map(b => b.dataset.view).join(), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
      let st = await strip();
      if (!st.shown || st.tabs.join() !== 'Students*,Practice minutes,Spot checks,Problem reports') fail('tabs', 'the Students page tabs are ' + JSON.stringify(st));
      await shot('students-tabs-01-students-1366x657');
      for (const [v, label] of [['minutes', 'Practice minutes'], ['spotcheck', 'Spot checks'], ['reports', 'Problem reports']]) {
        await js(`document.querySelector('#t-stutabs [data-stu-tab="${v}"]').click()`); await sleep(v === 'minutes' ? 700 : 400);
        st = await strip();
        const mk = MARKERS[v], m = await js(`(() => { const box = document.getElementById('t-grid-container'); return { el: !!box.querySelector(${JSON.stringify(mk[0])}), text: box.innerText }; })()`);
        if ((await js(`teacherView`)) !== v) fail('tabs:' + v, 'the tab did not open the view (teacherView ' + (await js(`teacherView`)) + ')');
        if (!st.shown || !st.tabs.includes(label + '*') || st.tabs.filter(x => x.endsWith('*')).length !== 1) fail('tabs:' + v, 'the strip after the click: ' + JSON.stringify(st));
        if (st.title !== label || st.cur !== 'students') fail('tabs:' + v, 'the page title is ' + JSON.stringify(st.title) + ', the lit rail row ' + JSON.stringify(st.cur) + ' (want ' + label + ' and students)');
        if (!m.el || (mk[1] && !mk[1].test(m.text))) fail('tabs:' + v, 'its own content is not on screen: ' + JSON.stringify(m.text.slice(0, 80)));
        if (st.sideways > 0) fail('tabs:' + v, 'sideways scroll by ' + st.sideways + 'px');
        if (await js(`!document.getElementById('t-backbar').hidden`)) fail('tabs:' + v, 'a tab click left a back link');
        await shot('students-tabs-0' + (['minutes', 'spotcheck', 'reports'].indexOf(v) + 2) + '-' + v + '-1366x657');
      }
      // Arrow keys move along the strip like a tab list.
      await js(`(() => { const b = document.querySelector('#t-stutabs [data-stu-tab="reports"]'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); })()`); await sleep(400);
      if ((await js(`teacherView`)) !== 'students' || !(await js(`!!document.activeElement && document.activeElement.dataset.stuTab === 'students'`))) fail('tabs:keys', 'ArrowRight from the last tab did not wrap to Students with focus');
      // A single student's page has no strip; the roster brings it back.
      await js(`openStudentDetail(allStudentsRaw[2].uid)`); await sleep(400);
      if ((await strip()).shown) fail('tabs:detail', 'the strip shows on a student\'s own page');
      await js(`backToStudentsRoster()`); await sleep(300);
      if (!(await strip()).shown) fail('tabs:detail', 'the strip did not come back with the roster');
      // The Problem reports count: on its tab, and the "Needs you" line still gets it (the rail row that used to carry it is gone).
      await js(`teacherPaintReportsBadge(3)`); await sleep(100);
      const rb = await js(`(() => { const b = document.querySelector('#t-stutabs [data-stu-tab="reports"]'); return { text: b.innerText.trim().replace(/\\s+/g, ' '), aria: b.getAttribute('aria-label'), needs: (document.getElementById('t-access-alert') || {}).innerText || '' }; })()`);
      if (!/^Problem reports\s*3$/.test(rb.text) || rb.aria !== 'Problem reports, 3 new' || !/3 new problem reports/.test(rb.needs)) fail('tabs:reports', 'the count: ' + JSON.stringify(rb));
      await shot('students-tabs-05-reports-count-1366x657');
      await js(`teacherPaintReportsBadge(0)`); await sleep(100);
      if ((await js(`document.querySelector('#t-stutabs [data-stu-tab="reports"]').innerText.trim()`)) !== 'Problem reports' || /problem report/.test(await js(`(document.getElementById('t-access-alert') || {}).innerText || ''`))) fail('tabs:reports', 'the count did not clear');

      // Rail counts: Written answers (new answers) only, styled like Song requests'. Trouble spots has none.
      const badge = v => js(`(() => { const b = document.querySelector('#t-side [data-view="${v}"]'); const x = b.querySelector('.t-reports-badge'); return x ? { n: x.textContent, aria: b.getAttribute('aria-label'), cls: x.className } : null; })()`);
      await js(`document.querySelector('#t-side [data-view="responses"]').click()`); await sleep(300);
      if (await badge('responses')) fail('rail:count', 'Written answers shows a count with nothing new');
      const slot = await js(`(() => { for (const w of SETS) { const sl = setShortResponses(w); if (sl.length && !sl[0].isPR) return sl[0].key; } return null; })()`);
      if (slot) {
        await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = { ${JSON.stringify(slot)}: 'A made-up answer' }; __store.set('progress/' + u, d); })`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(800);
        const b1 = await badge('responses');
        if (!b1 || b1.n !== '2' || !/^Written answers, 2 new/.test(b1.aria) || !/stu-blocked/.test(b1.cls)) fail('rail:count', 'two new answers: the Written answers row says ' + JSON.stringify(b1));
        await shot('rail-03-counts-1366x657');
        // Written answers draws ONE set: opened on another set, the new answers stay counted; opened on theirs, they clear.
        const other = await js(`(() => { const w = SETS.find(w => !w.locked && setShortResponses(w).every(s => s.key !== ${JSON.stringify(slot)})); return w ? w.id : null; })()`);
        if (other) {
          await js(`teacherSetId = ${JSON.stringify(other)}; document.querySelector('#t-side [data-view="responses"]').click()`); await sleep(300);
          const bo = await badge('responses');
          if (!bo || bo.n !== '2') fail('rail:count', 'Written answers drew another set, yet the 2 new answers were cleared: ' + JSON.stringify(bo));
          await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
        }
        await js(`teacherSetId = (SETS.find(w => setShortResponses(w).some(s => s.key === ${JSON.stringify(slot)})) || {}).id; document.querySelector('#t-side [data-view="responses"]').click()`); await sleep(300);
        if (await badge('responses')) fail('rail:count', 'the count stayed after Written answers was opened');
        // Folded, the Students group's rows are hidden: its heading wears the Written answers count (none now: they were just opened). Open again afterwards.
        await js(`document.querySelector('#t-side [data-side-group-fold="students"]').click()`); await sleep(150);
        const fh = await js(`(() => { const h = document.querySelector('#t-side [data-side-group-fold="students"]'); const b = h.querySelector('.t-reports-badge'); return { folded: h.getAttribute('aria-expanded') === 'false', n: b ? b.textContent : null }; })()`);
        if (!fh.folded || fh.n !== null) fail('rail:count', 'the folded Students heading says ' + JSON.stringify(fh) + ', expected no count (Written answers was just opened; Trouble spots never counts)');
        await js(`document.querySelector('#t-side [data-side-group-fold="students"]').click()`); await sleep(150);
        if (await js(`!!document.querySelector('#t-side [data-side-group-fold="students"] .t-reports-badge')`)) fail('rail:count', 'the Students heading kept a count once it was open again');
        await js(`['stub-uid-02', 'stub-uid-04'].forEach(u => { const d = __store.get('progress/' + u); d.responses = {}; __store.set('progress/' + u, d); }); localStorage.removeItem('gc-teacher-written-seen')`);
        await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(800);
      } else fail('rail:count', 'no answer slot in the loaded sets');
      // Trouble spots: no count, whatever the class's skills look like.
      const bt = await badge('trouble');
      if (bt) fail('rail:count', 'the Trouble spots row wears a count again: ' + JSON.stringify(bt));
      stats.railCounts = 'trouble none';

      // The back link: a jump that is not a rail click leaves "← Back to <page>"; it returns, scroll and all, and a rail click clears it.
      const back = () => js(`(() => { const h = document.getElementById('t-backbar'); const b = h.querySelector('[data-nav-back]'); return { shown: !h.hidden && h.offsetParent !== null, text: b ? b.innerText.trim() : '', view: teacherView, y: Math.round(scrollY) }; })()`);
      await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
      if ((await back()).shown) fail('back', 'a back link shows on the page the teacher opened from the rail');
      await js(`document.querySelector('[data-tdy] [data-ta-goto-view="trouble"]').click()`); await sleep(300);
      let bk = await back();
      if (!bk.shown || bk.text !== '← Back to Today' || bk.view !== 'trouble') fail('back:today', 'a Today link to Trouble spots: ' + JSON.stringify(bk));
      await shot('back-link-01-from-today-1366x657');
      await js(`document.querySelector('#t-backbar [data-nav-back]').click()`); await sleep(400);
      bk = await back();
      if (bk.shown || bk.view !== 'today' || (await js(`document.querySelector('#t-side [aria-current="page"]').dataset.view`)) !== 'today') fail('back:today', 'Back did not return to Today: ' + JSON.stringify(bk));
      if (!(await js(`!!document.querySelector('[data-tdy] [data-ta-goto-view="trouble"]')`))) fail('back:today', 'Today after Back has no Trouble spots link: ' + JSON.stringify(await js(`({ view: teacherView, text: document.getElementById('t-grid-container').innerText.slice(0, 160), tdy: !!document.querySelector('[data-tdy]') })`)));
      await js(`document.querySelector('[data-tdy] [data-ta-goto-view="trouble"]')?.click()`); await sleep(300);
      await js(`document.querySelector('#t-side [data-view="songs"]').click()`); await sleep(300);
      if ((await back()).shown) fail('back:rail', 'a rail click left the back link up');
      // Scroll kept: the Skills grid scrolled, a name, "Open full page" (a page change), Back.
      await js(`document.querySelector('#t-side [data-view="skills"]').click()`); await sleep(400);
      await js(`window.scrollTo({ top: 150 })`); await sleep(150);
      const y0 = await js(`Math.round(scrollY)`);
      if (y0 < 60) fail('back:scroll', 'the Skills grid does not scroll enough here to test the scroll (' + y0 + 'px)');
      await js(`document.querySelectorAll('td.nc[data-open-student] .t-name-link')[12].click()`); await sleep(500);
      await js(`document.querySelector('[data-stupanel-full]').click()`); await sleep(500);
      bk = await back();
      if (!bk.shown || bk.text !== '← Back to Skills grid' || bk.view !== 'students') fail('back:scroll', 'from the panel\'s Open full page: ' + JSON.stringify(bk));
      await shot('back-link-02-from-skills-grid-1366x657');
      await js(`document.querySelector('#t-backbar [data-nav-back]').click()`); await sleep(700);
      bk = await back();
      if (bk.view !== 'skills' || Math.abs(bk.y - y0) > 3 || bk.shown) fail('back:scroll', 'Back put the Skills grid at ' + bk.y + 'px (was ' + y0 + 'px): ' + JSON.stringify(bk));
      // One step only: a second jump replaces the first, and a Students tab click clears it.
      await js(`window.scrollTo({ top: 0 })`);
      await js(`document.querySelector('#t-side [data-view="today"]').click()`); await sleep(300);
      await js(`document.querySelector('[data-tdy] [data-ta-goto-view="trouble"]').click()`); await sleep(300);
      await js(`setTeacherView('students')`); await sleep(300);
      bk = await back();
      if (!bk.shown || bk.text !== '← Back to Trouble spots') fail('back:chain', 'a second jump: ' + JSON.stringify(bk));
      await js(`document.querySelector('#t-stutabs [data-stu-tab="minutes"]').click()`); await sleep(500);
      if ((await back()).shown) fail('back:chain', 'a Students tab click left the back link up');
      const e = errsSince(n0); if (e.length) fail('rail', 'page error: ' + e[0]);
      await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(300);
      await size(1366, 768); await sleep(200);
      stats.rail3 = 1;
    }

    // ── Songs view: one list of every song (2026-12-13), sort (Most favorited too), Genre and "Find a song" (teacher-songs.js) at 1366x657 ──
    {
      const n0 = pageErrors.length;
      await js(`document.querySelector('#t-side [data-view="songs"]').click()`); await sleep(400);
      // The module songs' rows come in once every module's data is loaded (the list is drawn again then).
      // Since 2026-12-14 they are not rows here (the songs with no card): the Video-only songs button counts them then.
      for (let i = 0; i < 80; i++) { if (await js(`typeof songsModuleEntries !== 'undefined' && songsModuleEntries.length > 0 && /: [1-9]\\d*$/.test((document.querySelector('[data-tsongs-videoonly="open"]') || {}).textContent || '')`).catch(() => false)) break; await sleep(100); }
      await sleep(200);
      const read = () => js(`(() => { const box = document.getElementById('t-grid-container');
        return { ids: [...box.querySelectorAll('[data-tsongs-list] [data-tsongs-row]')].map(e => e.dataset.tsongsRow),
          genres: [...box.querySelectorAll('[data-tsongs-list] [data-tsongs-row] td:nth-child(3)')].map(e => e.textContent),
          genre: (box.querySelector('[data-tsongs-genre]') || {}).value || null,
          core: box.querySelectorAll('[data-tsongs-list] .t-songs-tag').length,
          names: [...box.querySelectorAll('[data-tsongs-list] .t-songs-name')].map(e => e.textContent),
          on: [...box.querySelectorAll('[data-tsongs-sort][aria-pressed="true"]')].map(b => b.dataset.tsongsSort),
          stored: localStorage.getItem('gc-teacher-songs-sort'), status: (box.querySelector('[data-tsongs-list] [role=status]') || {}).textContent || '',
          focus: document.activeElement && document.activeElement.matches('[data-tsongs-find]'),
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          // The table's buttons inside its own box (2026-12-13): a column too many pushes Preview / Copy link / Move to
          // activities past the box's right edge, cut off with no page scroll (the box itself is 20 px narrower than the
          // table on main too, with nothing cut: so the buttons are measured, not the box).
          clipped: (w => w ? [...w.querySelectorAll('.t-songs-c-acts button')].filter(b => b.getBoundingClientRect().right > w.getBoundingClientRect().right + 0.5).length : -1)(box.querySelector('.t-songs')),
          buttons: box.querySelectorAll('.t-songs .t-songs-c-acts button').length }; })()`);
      const r0 = await read();
      if (r0.clipped !== 0 || r0.buttons < 20) fail('songs-sort', r0.clipped + ' of ' + r0.buttons + ' row buttons (Preview, Copy link, Move to activities) cut off at the right of the Songs table at 1366');
      const all = r0.ids.slice().sort().join();
      if (JSON.stringify(r0.on) !== '["title"]') fail('songs-sort', 'the Songs view opened on ' + JSON.stringify(r0.on) + ', not Song title');
      // Every song with a card (20+), none without one (2026-12-14: those are on the Video-only songs page, below).
      if (r0.ids.length < 20 || r0.ids.some(x => x.startsWith('song:')) || r0.genre !== 'all') fail('songs-sort', 'the Songs view should list every song with a card (20+) and no videos-only row, on All genres: ' + JSON.stringify({ n: r0.ids.length, videosOnly: r0.ids.filter(x => x.startsWith('song:')).length, genre: r0.genre }));
      // A song made in the Song builder (an sb- id, the stub's made-up ones) has no genre yet: Other.
      const noGenre = r0.ids.filter((id, i) => !/^sb-/.test(id) && (!r0.genres[i] || r0.genres[i] === 'Other'));
      if (noGenre.length) fail('songs-sort', noGenre.length + ' songs with no genre: ' + JSON.stringify(noGenre.slice(0, 3)));
      if (r0.names.some(nm => /^["“]|\bca-\d+\b|\.(mp3|pdf)\b/.test(nm))) fail('songs-sort', 'a song name shows quotes, an id or a file name: ' + JSON.stringify(r0.names.filter(nm => /^["“]|\bca-\d+\b|\.(mp3|pdf)\b/.test(nm)).slice(0, 3)));
      await shot('songs-01-sort-and-find-1366x657');
      let sorts = 0;
      let favRows = null;
      for (const k of ['artist', 'genre', 'level', 'newest', 'opened', 'fav', 'hidden', 'title']) {
        await js(`document.querySelector('[data-tsongs-sort="${k}"]').click()`); await sleep(150);
        const r = await read();
        /* Most favorited (2026-12-13): the stub's stars (STUB, by index), counted here apart from the console over the
           30 made-up students less the archived stub-uid-05: Sweet Child (ca-33) 10, La Bamba (ca-59) 7, every other row
           0, in that order. The stub's 5 stars on Smoke on the Water (no card) are counted nowhere since 2026-12-14: the
           song is on the Video-only songs page, not in this list. */
        if (k === 'fav') {
          const FAV_WANT = { 'ca-33': 0, 'ca-59': 0 };
          for (let i = 1; i <= 30; i++) { if (i === 5) continue; if (i % 3 === 0) FAV_WANT['ca-33']++; if (i % 4 === 0) FAV_WANT['ca-59']++; }
          const nTop = Object.keys(FAV_WANT).length;
          // The count is the Students cell's last line ("10 favorites"), on every row.
          favRows = await js(`[...document.querySelectorAll('#t-grid-container [data-tsongs-list] [data-tsongs-row]')].map(e => [e.dataset.tsongsRow, ((/^(\\d+) favorites?$/.exec((e.querySelector('.t-songs-c-stu .t-songs-fav') || {}).textContent || '') || [])[1]) || null])`);
          const head = favRows.length > 0 && favRows.every(([, v]) => v !== null);
          const top = favRows.slice(0, nTop).map(([id, v]) => id + ':' + v).join(), wantTop = Object.entries(FAV_WANT).map(([id, v]) => id + ':' + v).join();
          const rest = favRows.slice(nTop).filter(([, v]) => v !== '0');
          if (!head || top !== wantTop || rest.length) fail('songs-fav', 'Most favorited: want ' + wantTop + ' first and 0 on every other row, a favorites line in the Students cell of every row; got ' + top + ', ' + rest.length + ' other rows not 0 ' + JSON.stringify(rest.slice(0, 3)) + ', every row has one: ' + head);
          await shot('songs-05-most-favorited-1366x657');
        }
        if (JSON.stringify(r.on) !== JSON.stringify([k]) || r.stored !== k) fail('songs-sort', k + ': pressed ' + JSON.stringify(r.on) + ', stored ' + r.stored);
        if (r.ids.slice().sort().join() !== all) fail('songs-sort', k + ': the list lost or gained a song');
        if (r.sideways > 0) fail('songs-sort', k + ': the page scrolls sideways by ' + r.sideways + 'px');
        if (r.clipped !== 0) fail('songs-sort', k + ': ' + r.clipped + ' of ' + r.buttons + ' row buttons cut off at the right of the Songs table');
        if (k === 'artist') await shot('songs-02-sorted-by-artist-1366x657');
        sorts++;
      }
      // The Genre drop-down: the first row's genre keeps only songs of that genre, with a count line; All genres brings
      // every song back.
      const pickG = v => js(`(() => { const s = document.querySelector('[data-tsongs-genre]'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      const gv = await js(`(() => { const s = document.querySelector('[data-tsongs-genre]'); const o = [...s.options].find(x => x.textContent === ${JSON.stringify(r0.genres[0])}); return o ? o.value : null; })()`);
      await pickG(gv); await sleep(150);
      const rg = await read();
      if (!gv || rg.genre !== gv || !rg.ids.length || rg.ids.length >= r0.ids.length || rg.genres.some(g => g !== r0.genres[0]) || rg.status !== rg.ids.length + ' of ' + r0.ids.length + ' songs match.') fail('songs-genre', 'Genre ' + gv + ': ' + JSON.stringify({ n: rg.ids.length, genres: [...new Set(rg.genres)], status: rg.status }));
      await shot('songs-04-genre-1366x657');
      await pickG('all'); await sleep(150);
      const rga = await read();
      if (rga.ids.length !== r0.ids.length) fail('songs-genre', 'All genres shows ' + rga.ids.length + ' of ' + r0.ids.length + ' songs');
      // Type the first song's first title word, letter by letter, as a teacher would: the box keeps its focus.
      const word = (r0.names[0].replace(/^["“]/, '').split(/[\s"”]+/)[0] || '').toUpperCase();
      await js(`document.querySelector('[data-tsongs-find]').focus()`);
      await page.send('Input.insertText', { text: word }); await sleep(200);
      const rf = await read();
      if (!rf.focus) fail('songs-find', 'typing in Find a song took the focus off the box');
      if (!rf.ids.includes(r0.ids[0]) || rf.ids.length > r0.ids.length) fail('songs-find', '"' + word + '" shows ' + JSON.stringify(rf.ids));
      if (rf.status !== rf.ids.length + ' of ' + r0.ids.length + ' songs match.') fail('songs-find', 'the count line reads "' + rf.status + '"');
      await shot('songs-03-find-a-song-1366x657');
      await js(`(() => { const s = document.querySelector('[data-tsongs-find]'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(150);
      // The choice is kept: leave the view and come back.
      await js(`document.querySelector('[data-tsongs-sort="artist"]').click()`); await sleep(100);
      await js(`document.querySelector('#t-side [data-view="students"]').click()`); await sleep(250);
      await js(`document.querySelector('#t-side [data-view="songs"]').click()`); await sleep(400);
      const rb = await read();
      if (JSON.stringify(rb.on) !== '["artist"]') fail('songs-sort', 'back on Songs the sort is ' + JSON.stringify(rb.on) + ', not the Artist just picked');
      await js(`document.querySelector('[data-tsongs-sort="title"]').click()`); await sleep(100);
      /* VIDEO-ONLY SONGS (2026-12-14): the button opens the page in place of the list (the songs with no card: the
         number on the button, Smoke on the Water with its Tutorial and Original links), no sideways scroll at 1366;
         "Back to all songs" brings the list back, and so does the Songs item in the menu. The stub boots the console
         without the sign-in callback, so the teacher is put in currentUser here as app/start.js does; a student there
         gets the page's refusal. */
      let voStats = null;
      {
        await js(`(window.__keepCU = currentUser, currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL }, 1)`);
        const btnTxt = await js(`(document.querySelector('[data-tsongs-videoonly="open"]') || {}).textContent || ''`);
        const nBtn = Number((/: (\d+)$/.exec(btnTxt) || [])[1] || -1);
        await js(`document.querySelector('[data-tsongs-videoonly="open"]').click()`); await sleep(300);
        const readVo = () => js(`(() => { const box = document.getElementById('t-grid-container'); const rows = [...box.querySelectorAll('tr.sh-vo-song')];
          const smoke = rows.find(r => (r.querySelector('.sh-lib-title') || {}).textContent === 'Smoke on the Water');
          return { rows: rows.length, list: !!box.querySelector('[data-tsongs-list]'), back: !!box.querySelector('[data-tsongs-videoonly="close"]'), title: (box.querySelector('.sh-vo-title') || {}).textContent || '',
            smoke: smoke ? [...smoke.querySelectorAll('a.sh-ver-link')].map(a => a.textContent + '|' + a.getAttribute('href').slice(0, 24) + '|' + a.target) : null,
            refused: !!box.querySelector('.sh-lib-none'), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
        const v1 = await readVo();
        if (nBtn < 20 || v1.rows !== nBtn || v1.list || !v1.back || v1.title !== 'Video-only songs' || !v1.smoke || !v1.smoke.includes('Tutorial|https://www.youtube.com/|_blank') || !v1.smoke.some(x => /^Original\|https:\/\/www\.youtube/.test(x)) || v1.sideways > 0)
          fail('songs-videoonly', 'the Video-only songs page: ' + JSON.stringify({ button: btnTxt, ...v1 }));
        await shot('songs-06-video-only-1366x657');
        await js(`(currentUser = { uid: 'stub-uid-01', email: 'student01@example.test' }, document.querySelector('[data-tsongs-videoonly="close"]').click(), 1)`); await sleep(300);
        await js(`document.querySelector('[data-tsongs-videoonly="open"]').click()`); await sleep(300);
        const vStu = await readVo();
        if (vStu.rows !== 0 || !vStu.refused) fail('songs-videoonly', 'with a student account the page must refuse: ' + JSON.stringify(vStu));
        await js(`(currentUser = window.__keepCU, delete window.__keepCU, document.querySelector('[data-tsongs-videoonly="close"]').click(), 1)`); await sleep(300);
        const v2 = await read();
        if (v2.ids.length !== r0.ids.length) fail('songs-videoonly', 'Back to all songs shows ' + v2.ids.length + ' of ' + r0.ids.length + ' songs');
        await js(`document.querySelector('[data-tsongs-videoonly="open"]').click()`); await sleep(200);
        await js(`document.querySelector('#t-side [data-view="songs"]').click()`); await sleep(400);
        const v3 = await read();
        if (v3.ids.length !== r0.ids.length) fail('songs-videoonly', 'the Songs menu item from the Video-only songs page shows ' + v3.ids.length + ' of ' + r0.ids.length + ' songs');
        voStats = { button: nBtn, rows: v1.rows, studentRefused: vStu.refused, back: v2.ids.length, menu: v3.ids.length };
      }
      const e = errsSince(n0); if (e.length) fail('songs-sort', 'page error: ' + e[0]);
      stats.songsSort = { songs: r0.ids.length, buttons: r0.buttons, sorts, found: rf.ids.length, word, genre: gv, genreRows: rg.ids.length, favTop: favRows ? favRows.slice(0, 2).map(([, v]) => v).join('/') : null, videoOnly: voStats };
    }

    // ── Usage (teacher-usage.js, 2026-11-27): both tables against the stub's made-up roster, worked out here ──
    {
      const n0 = pageErrors.length;
      const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
      // The roster the view shows: the stub's students, the archived one (05) left out, under the period filter.
      const roster = per => Array.from({ length: 30 }, (_, k) => k + 1).filter(i => i !== 5 && (!per || (i <= 12 ? '4' : i <= 24 ? '7' : 'CAS') === per));
      const ids = await js(`JSON.stringify(teacherUsageTools().map(t => [t.label, t.id]))`).then(JSON.parse);
      const idOf = Object.fromEntries(ids);
      const want = per => { const r = roster(per), out = {};
        for (const [, id] of ids) { let who = 0, opens = 0; r.forEach(i => { const v = USAGE_SEED(i).tools[id] || 0; if (v > 0) { who++; opens += v; } }); out[id] = { who, opens }; }
        return { n: r.length, out }; };
      const read = () => js(`(() => { const cells = tr => [...tr.children].map(td => td.textContent.trim());
        return { rows: [...document.querySelectorAll('[data-usage-tools] tbody tr:not(.tg-group)')].map(cells),
          rho: [...document.querySelectorAll('[data-usage-rho]')].map(li => [li.dataset.usageRho, li.textContent.replace(/\\s+/g, ' ')]),
          mins: [...document.querySelectorAll('[data-usage-minutes] tbody tr')].map(tr => tr.classList.contains('tg-group') ? ['#', tr.textContent.trim()] : cells(tr)),
          button: !!document.querySelector('[data-usage-pm-load]'), text: document.getElementById('t-grid-container').innerText,
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          wraps: [...document.querySelectorAll('[data-usage-tools], [data-usage-minutes]')].map(w => w.scrollWidth - w.clientWidth) }; })()`);
      const checkTools = (r, per) => {
        const w = want(per), plural = (k, one, many) => k + ' ' + (k === 1 ? one : many);
        let last = [Infinity, Infinity], zeroSeen = false, opened = 0;
        if (r.rows.length !== ids.length) fail('usage', `${per || 'All'}: ${r.rows.length} tool rows, the console lists ${ids.length} tools`);
        for (const [label, , who, opens] of r.rows) {
          const id = idOf[label], e = id && w.out[id];
          if (!e) { fail('usage', `${per || 'All'}: a row for "${label}", no such tool`); continue; }
          const whoText = e.who ? plural(e.who, 'student', 'students') + ' of ' + w.n : '0 students';
          if (who !== whoText || opens !== plural(e.opens, 'open', 'opens')) fail('usage', `${per || 'All'}, ${label}: "${who}" / "${opens}", worked out here "${whoText}" / "${plural(e.opens, 'open', 'opens')}"`);
          if (e.who > last[0] || (e.who === last[0] && e.opens > last[1])) fail('usage', `${per || 'All'}: "${label}" (${e.who} students, ${e.opens} opens) is below a tool with fewer`);
          if (e.who && zeroSeen) fail('usage', `${per || 'All'}: "${label}" was opened but is listed after a "0 students" row`);
          if (!e.who) zeroSeen = true; else opened++;
          last = [e.who, e.opens];
        }
        return opened;
      };
      /* Spearman's rho, a second implementation: a value's rank is 1 + the values below it + half the others equal to it
         (ties share the average place); then the Pearson correlation of the ranks. */
      const rho = (xs, ys) => {
        const rk = v => v.map(x => 1 + v.filter(y => y < x).length + (v.filter(y => y === x).length - 1) / 2);
        const a = rk(xs), b = rk(ys), n = xs.length, ma = a.reduce((p, q) => p + q, 0) / n, mb = b.reduce((p, q) => p + q, 0) / n;
        let sab = 0, saa = 0, sbb = 0; for (let k = 0; k < n; k++) { sab += (a[k] - ma) * (b[k] - mb); saa += (a[k] - ma) ** 2; sbb += (b[k] - mb) ** 2; }
        return n < 3 ? 'few' : (!saa || !sbb) ? 'flat' : sab / Math.sqrt(saa * sbb);
      };
      await size(1366, 657);
      await js(`teacherSetPeriodFilter('all')`); await sleep(200);
      // The Practice minutes view's own read (started by the walk above) has ended before this one is undone.
      await waitFor(`!teacherPmLoading`);
      // No minutes read yet this session: the view offers the Practice minutes view's read; its button fills the table.
      await js(`(() => { teacherPmData = null; setTeacherView('usage'); return true; })()`); await sleep(200);
      const before = await read();
      if (!before.button || !/Practice minutes have not been read yet this session\./.test(before.text) || before.mins.length) fail('usage', 'with no minutes read the view must offer the read and draw no minutes table: ' + JSON.stringify({ button: before.button, rows: before.mins.length }));
      await shot('usage-01-tools-and-minutes-button-1366x657');
      await js(`document.querySelector('[data-usage-pm-load]').click()`);
      if (!(await waitFor(`!!document.querySelector('[data-usage-minutes]')`))) fail('usage', 'the "Read practice minutes" button never drew the minutes table');
      const all = await read();
      const openedAll = checkTools(all, null);
      // The minutes table, per period: sorted by minutes, each row's numbers the seed's; and the rho lines.
      const acts = await js(`JSON.stringify(Object.fromEntries(allStudentsRaw.map(s => [s.uid, Object.values(s.classActivities || {}).filter(v => v === true).length])))`).then(JSON.parse);
      const rhoText = x => x === 'few' ? 'too few students' : x === 'flat' ? 'no order to compare' : '\u03c1 = ' + x.toFixed(2) + ',';
      let groups = 0, minRows = 0;
      for (const per of ['4', '7', 'CAS']) {
        const r = roster(per).map(i => ({ i, ...USAGE_SEED(i), acts: acts['stub-uid-' + String(i).padStart(2, '0')] }));
        const at = all.mins.findIndex(x => x[0] === '#' && x[1].startsWith((per === 'CAS' ? 'CAS' : 'Period ' + per) + ' ('));
        if (at < 0) { fail('usage', 'no minutes group for ' + per); continue; }
        let end = all.mins.findIndex((x, k) => k > at && x[0] === '#');
        if (end < 0) end = all.mins.length;
        const rows = all.mins.slice(at + 1, end);
        groups++; minRows += rows.length;
        const got = rows.map(x => [parseInt(x[1], 10), +x[2], +x[3], +x[4]].join()).sort().join(' '), exp = r.map(s => [s.minutes, s.got, s.steps, s.acts].join()).sort().join(' ');
        if (got !== exp) fail('usage', `Period ${per}: the minutes table holds ${got}, the stub ${exp} (minutes, skills, steps, activities)`);
        const m = rows.map(x => parseInt(x[1], 10));
        if (m.some((v, k) => k && v > m[k - 1])) fail('usage', `Period ${per}: the table is not sorted by minutes, most first: ${m.join(', ')}`);
        const line = (all.rho.find(x => x[0] === per) || [, ''])[1];
        for (const [label, k] of [['skills got', 'got'], ['steps done', 'steps'], ['activities done', 'acts']]) {
          const x = rho(r.map(s => s.minutes), r.map(s => s[k]));
          if (!line.includes(label + ' ' + rhoText(x)) || !line.includes('(' + r.length + ' students)')) fail('usage', `Period ${per}, minutes and ${label}: the line reads "${line}", worked out here ${typeof x === 'number' ? x.toFixed(4) : x} with n = ${r.length}`);
        }
      }
      if (all.sideways > 0 || all.wraps.some(x => x > 0)) fail('usage', 'sideways scroll at 1366x657: page ' + all.sideways + 'px, tables ' + JSON.stringify(all.wraps));
      await shot('usage-02-tools-all-1366x657');
      await js(`document.querySelector('[data-usage-minutes] thead').scrollIntoView({ block: 'start' })`); await sleep(150);
      await shot('usage-03-minutes-table-1366x657');
      await js(`document.querySelector('.us-t-rho').scrollIntoView({ block: 'start' })`); await sleep(150);
      await shot('usage-04-rho-lines-1366x657');
      await xss('usage view');
      // The period filter at the top: P7's numbers.
      await js(`teacherSetPeriodFilter('7')`); await sleep(300);
      const p7 = await read();
      const openedP7 = checkTools(p7, '7');
      if (p7.mins.filter(x => x[0] === '#').length !== 1) fail('usage', 'under P7 the minutes table shows ' + p7.mins.filter(x => x[0] === '#').map(x => x[1]).join(', '));
      await js(`document.getElementById('t-grid-container').scrollIntoView({ block: 'start' }); window.scrollTo(0, 0)`); await sleep(100);
      await shot('usage-05-tools-p7-1366x657');
      await js(`teacherSetPeriodFilter('all')`); await sleep(200);
      const e = errsSince(n0); if (e.length) fail('usage', 'page error: ' + e[0]);
      stats.usage = { tools: ids.length, openedAll, openedP7, groups, minRows };
    }

    // ── Week-later checks (teacher-spotcheck.js, 2026-11-27): the list, marks, Undo, sizes, Draw again, the summary ──
    {
      const n0 = pageErrors.length;
      const SK = 'gc-teacher-spotcheck-v1', SZ = 'gc-teacher-spotcheck-size';
      const per = i => (i <= 12 ? '4' : i <= 24 ? '7' : 'CAS');
      const uidOf = i => 'stub-uid-' + String(i).padStart(2, '0');
      const today = await js(`teacherSpotDayStr(new Date())`);
      const minus = n => { const t = new Date(today + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
      const playable = await js(`JSON.stringify(Object.fromEntries(Object.entries(teacherSpotSkillInfo(SETS)).map(([k, v]) => [k, v.playable])))`).then(JSON.parse);
      const gotItWhen = await js(`JSON.stringify(Object.fromEntries(SETS.flatMap(w => w.skills || []).map(s => [s.id, s.gotItWhen || ''])))`).then(JSON.parse);
      const ticked = i => USAGE_SKILL_IDS.slice(0, USAGE_SEED(i).got).filter(id => playable[id]);
      // Who can be drawn, worked out here: a saved day 7 or more days ago and a playable skill marked; archived 05 never.
      const pool = p => Array.from({ length: 30 }, (_, k) => k + 1).filter(i => i !== 5 && per(i) === p && SPOT_AGO(i) !== null && SPOT_AGO(i) >= 7 && ticked(i).length);
      // The earlier results put in this browser's store first (and one undo step for a markup name, drawn in the Undo button).
      const prior = SPOT_PRIOR.map(([n, skill, result, ago], k) => ({ uid: 'stub-uid-' + n, skill, result, day: minus(ago), at: k + 1, period: '7', list: minus(ago) + '|7|0', ticked: minus(ago + 7), by: 'teacher' }));
      const seedState = { v: 1, results: prior, lists: {}, undo: [{ list: minus(21) + '|4|0', uid: 'stub-uid-03', skill: 'w2-s2', result: 'held', prev: null }] };
      await js(`(() => { localStorage.setItem(${JSON.stringify(SK)}, ${JSON.stringify(JSON.stringify(seedState))}); localStorage.removeItem(${JSON.stringify(SZ)}); return true; })()`);
      const marks = new Map(), spotDistinct = [];
      // The checks a list was drawn from: the earlier results plus the marks made before that draw (drawn = a copy of them).
      let drawn = new Map();
      const checksOf = (uid, mk = drawn) => prior.filter(r => r.uid === uid && r.result !== 'skip').length + [...mk.values()].filter(m => m.uid === uid && m.result !== 'skip').length;
      const pairOf = (uid, skill, mk = drawn) => prior.filter(r => r.uid === uid && r.skill === skill && r.result !== 'skip').length + [...mk.values()].filter(m => m.uid === uid && m.skill === skill && m.result !== 'skip').length;
      const readSpot = (ev = js) => ev(`(() => ({
        rows: [...document.querySelectorAll('#t-grid-container [data-spot-row]')].map(tr => ({ uid: tr.dataset.spotUid, skill: tr.dataset.spotSkill, state: tr.dataset.spotState, text: tr.innerText.replace(/\\s+/g, ' ') })),
        pool: (document.querySelector('[data-spot-pool]') || {}).dataset ? +document.querySelector('[data-spot-pool]').dataset.spotPool : null,
        sum: (() => { const e = document.querySelector('[data-spot-summary]'); return e ? { checks: +e.dataset.spotSummary, held: +(e.dataset.spotHeld || 0), skipped: +(e.dataset.spotSkipped || 0) } : null; })(),
        mods: [...document.querySelectorAll('[data-spot-mod]')].map(tr => [...tr.children].map(td => td.textContent.trim())),
        failed: [...document.querySelectorAll('[data-spot-fail]')].map(li => li.dataset.spotFail),
        howto: !!document.querySelector('[data-spot-howto]'), empty: !!document.querySelector('[data-spot-empty]'), pick: [...document.querySelectorAll('[data-spot-period]')].map(b => b.dataset.spotPeriod),
        undo: (document.querySelector('[data-spot-undo]') || {}).textContent || '', undoOff: !!(document.querySelector('[data-spot-undo]') || {}).disabled,
        said: (document.querySelector('[data-spot-said]') || {}).textContent || '', text: document.getElementById('t-grid-container').innerText,
        listRows: (() => { try { const L = JSON.parse(localStorage.getItem('gc-teacher-spotcheck-v1')).lists[teacherPeriodFilter]; return L ? L.rows : null; } catch (e) { return null; } })(),
        explain: (document.querySelector('[data-spot-explain]') || {}).innerText || '',
        more: (() => { const d = document.querySelector('details[data-spot-more]'), m = d && d.querySelector(':scope > summary'); return d ? { open: d.open, summary: m ? m.textContent.trim() : '', shown: d.innerText.trim() } : null; })(),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        wraps: [...document.querySelectorAll('#t-grid-container .tg-grid-wrap')].map(w => w.scrollWidth - w.clientWidth) }))()`);
      const checkRows = (r, p, where, size) => {
        const ok = pool(p), uids = r.rows.map(x => x.uid), full = r.listRows || r.rows;
        // As many different skills as the students' skills allow: a maximum matching of the whole stored list, worked out here.
        const most = rows => {
          const hold = new Map(), sets = rows.map(o => ticked(+o.uid.slice(-2)));
          const aug = (k, seen) => { for (const id of sets[k]) { if (seen.has(id)) continue; seen.add(id); if (!hold.has(id) || aug(hold.get(id), seen)) { hold.set(id, k); return true; } } return false; };
          return sets.filter((_, k) => aug(k, new Set())).length;
        };
        // The whole stored list, and the rows on screen (its first rows): each as many different skills as possible.
        for (const [rows, what] of [[full, 'the ' + full.length + ' rows of the list'], [r.rows, 'the ' + r.rows.length + ' rows on screen']]) {
          const diff = new Set(rows.map(o => o.skill)).size, can = most(rows);
          if (diff !== can) fail('spotcheck', `${where}: ${diff} different skills on ${what}, worked out here ${can} possible`);
        }
        spotDistinct.push(`${where} ${new Set(full.map(o => o.skill)).size}/${full.length} (on screen ${new Set(r.rows.map(o => o.skill)).size}/${r.rows.length})`);
        if (r.rows.length !== Math.min(size, ok.length)) fail('spotcheck', `${where}: ${r.rows.length} rows, worked out here min(${size}, ${ok.length})`);
        if (r.pool !== ok.length) fail('spotcheck', `${where}: the view says ${r.pool} can be drawn, worked out here ${ok.length}`);
        if (new Set(uids).size !== uids.length) fail('spotcheck', `${where}: a student twice: ${uids.join(', ')}`);
        for (const x of r.rows) {
          const i = +x.uid.slice(-2);
          if (!ok.includes(i)) fail('spotcheck', `${where}: ${x.uid} drawn (last marked ${SPOT_AGO(i)} days ago, ${ticked(i).length} playable skills marked)`);
          if (!ticked(i).includes(x.skill)) fail('spotcheck', `${where}: ${x.uid} drawn on ${x.skill}, not a playable skill they marked`);
          // A skill of theirs checked fewer times may be passed over only when another row of the list holds it (one skill per row).
          const free = ticked(i).filter(id => pairOf(x.uid, id) < pairOf(x.uid, x.skill) && !full.some(o => o.uid !== x.uid && o.skill === id));
          if (free.length) fail('spotcheck', `${where}: ${x.uid} on ${x.skill} (${pairOf(x.uid, x.skill)} checks) when ${free[0]} of theirs has ${pairOf(x.uid, free[0])} and no other row holds it`);
          if (!x.text.includes(gotItWhen[x.skill]) || !/You’ve got it when/.test(x.text)) fail('spotcheck', `${where}: ${x.uid}'s row lacks its "You've got it when" line`);
          if (!x.text.includes(SPOT_AGO(i) + ' days ago') || !/on or before/.test(x.text)) fail('spotcheck', `${where}: ${x.uid}'s row does not say "on or before … ${SPOT_AGO(i)} days ago": ${x.text.slice(0, 160)}`);
        }
        const c = r.rows.map(x => checksOf(x.uid));
        if (c.some((v, k) => k && v < c[k - 1])) fail('spotcheck', `${where}: not fewest checks first: ${c.join(', ')}`);
        const left = ok.filter(i => !uids.includes(uidOf(i))).map(i => checksOf(uidOf(i)));
        if (c.length && left.length && Math.max(...c) > Math.min(...left)) fail('spotcheck', `${where}: a student with ${Math.max(...c)} checks drawn over one with ${Math.min(...left)}`);
        if (r.sideways > 0 || r.wraps.some(w => w > 0)) fail('spotcheck', `${where}: sideways scroll at 1366x657: page ${r.sideways}px, tables ${JSON.stringify(r.wraps)}`);
      };
      const checkSum = (r, where) => {
        const all = prior.concat([...marks.values()]).filter(x => per(+x.uid.slice(-2)) === '7');
        const checks = all.filter(x => x.result !== 'skip'), held = checks.filter(x => x.result === 'held').length, skipped = all.filter(x => x.result === 'skip').length;
        const got = r.sum || {};
        if (got.checks !== checks.length || got.held !== held || got.skipped !== skipped) fail('spotcheck', `${where}: the summary says ${JSON.stringify(got)}, worked out here ${JSON.stringify({ checks: checks.length, held, skipped })}`);
        const m1 = r.mods.find(x => /^Module 1\b/.test(x[0]));
        if (!m1 || m1[1] !== String(held) || m1[2] !== String(checks.length)) fail('spotcheck', `${where}: the Module 1 row is ${JSON.stringify(m1)}, worked out here held ${held} of ${checks.length}`);
        const fails = {}; checks.filter(x => x.result === 'notyet').forEach(x => { fails[x.skill] = (fails[x.skill] || 0) + 1; });
        const top = Math.max(0, ...Object.values(fails));
        if (top && (!r.failed.length || fails[r.failed[0]] !== top)) fail('spotcheck', `${where}: "Failed most" starts with ${r.failed[0]}, worked out here a skill with ${top} Not yet`);
      };
      await size(1366, 657);
      await js(`teacherSetPeriodFilter('7')`); await js(`setTeacherView('spotcheck')`); await sleep(250);
      await js(`window.scrollTo(0, 0)`);
      let r = await readSpot();
      if (!r.howto || !/no backing track, no help/.test(r.text)) fail('spotcheck', 'the one-line instruction (once, no backing track, no help) is not at the top');
      if (!/A week is counted from the last day the student marked ANY skill/.test(r.text) || !/Not a grade/.test(r.text) || !/this browser on this computer only/.test(r.text)) fail('spotcheck', 'the view does not say what a week is measured from, where results are kept, or that it is not a grade');
      /* The stub's skill sets are nested, so its lists can come out different by luck: one directed draw too. b (no checks)
         comes first and has only s1; a would rather s1 (its s2 was checked once), so a different skill means a moves to s2. */
      const dd = await js(`JSON.stringify(teacherSpotDraw([{ uid: 'a', skills: ['s1', 's2'], day: '2026-11-01' }, { uid: 'b', skills: ['s1'], day: '2026-11-01' }], [{ uid: 'a', skill: 's2', result: 'held' }], 'x', 8))`);
      if (dd !== '[{"uid":"b","skill":"s1","day":"2026-11-01"},{"uid":"a","skill":"s2","day":"2026-11-01"}]') fail('spotcheck', 'a directed draw repeated a skill it could have avoided: ' + dd);
      // The grey explainer: two sentences in view; the rest behind a native "How rows are picked" disclosure, closed.
      const sentences = r.explain.split(/(?<=[.!?])\s+/).filter(Boolean).length;
      if (sentences > 2 || !/^Each row is a skill/.test(r.explain) || !/last 7 days is not drawn yet/.test(r.explain)) fail('spotcheck', `the explainer under the instruction is ${sentences} sentences: ${r.explain.slice(0, 200)}`);
      if (!r.more || r.more.open || r.more.summary !== 'How rows are picked' || r.more.shown !== 'How rows are picked' || /20 seconds/.test(r.text)) fail('spotcheck', 'no closed native "How rows are picked" disclosure holding the rest: ' + JSON.stringify(r.more));
      checkRows(r, '7', 'P7', 5);
      const firstList = JSON.stringify(r.rows.map(x => [x.uid, x.skill]));
      const never = pool('7').filter(i => !checksOf(uidOf(i))).map(uidOf);
      if (never.length && !never.includes(r.rows[0] && r.rows[0].uid)) fail('spotcheck', `P7: the never-checked ${never.join(', ')} is not first (${r.rows[0] && r.rows[0].uid})`);
      if (!/Undo “Held” for Evil/.test(r.undo)) fail('spotcheck', 'the Undo button does not name the seeded last mark: ' + r.undo);
      await xss('week-later checks (the Undo button names a markup name)');
      checkSum(r, 'P7 before any mark');
      await shot('spotcheck-01-list-1366x657');
      // The same list again: another view and back, then a second tab of the same browser (a reload).
      await js(`setTeacherView('usage')`); await sleep(150); await js(`setTeacherView('spotcheck')`); await sleep(200);
      r = await readSpot();
      if (JSON.stringify(r.rows.map(x => [x.uid, x.skill])) !== firstList) fail('spotcheck', 'another view and back drew another list');
      {
        const p2 = await openPage(cdp);
        await p2.send('Runtime.enable'); await p2.send('Page.enable');
        await p2.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
        const js2 = e => p2.evalJs(e);
        await p2.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?teacher=true` });
        for (let i = 0; i < 80; i++) { await sleep(150); if (await js2(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`).catch(() => false)) break; }
        await js2(`ensureTeacherJs()`);
        for (let i = 0; i < 80; i++) { await sleep(100); if (await js2(`typeof showTeacherApp === 'function'`)) break; }
        await js2(STUB_SEEDS);
        await js2(STUB);
        await js2(`showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; })`);
        for (let i = 0; i < 80; i++) { await sleep(100); if (await js2(`!!document.querySelector('#t-grid-container [data-ta-list]')`)) break; }
        await js2(`setTeacherView('spotcheck')`);
        for (let i = 0; i < 40; i++) { await sleep(100); if (await js2(`!!document.querySelector('[data-spot-row]')`)) break; }
        const r2 = await readSpot(js2);
        const err2 = await js2(`window.__showErr || null`);
        if (err2) fail('spotcheck', 'the second tab: showTeacherApp threw ' + err2);
        if (JSON.stringify(r2.rows.map(x => [x.uid, x.skill])) !== firstList) fail('spotcheck', `a second tab (a reload) drew another list: ${JSON.stringify(r2.rows.map(x => [x.uid, x.skill]))} vs ${firstList}`);
        await p2.close();
      }
      // Marks: Held, Not yet, Skip on the first three rows.
      const markRow = async (k, result) => {
        const row = r.rows[k];
        await js(`document.querySelectorAll('#t-grid-container [data-spot-row]')[${k}].querySelector('[data-spot-mark="${result}"]').click()`); await sleep(120);
        marks.set(row.uid + '|' + row.skill, { uid: row.uid, skill: row.skill, result });
      };
      // Open "How rows are picked" first: the repaint each mark makes must keep it open.
      await js(`document.querySelector('details[data-spot-more] > summary').click()`); await sleep(80);
      await markRow(0, 'held'); await markRow(1, 'notyet'); await markRow(2, 'skip');
      r = await readSpot();
      if (!r.more || !r.more.open || !/20 seconds/.test(r.more.shown) || !/a different skill/.test(r.more.shown)) fail('spotcheck', 'opened, "How rows are picked" did not stay open over three marks or lacks the rest: ' + JSON.stringify(r.more).slice(0, 200));
      await js(`document.querySelector('details[data-spot-more] > summary').click()`); await sleep(80);
      if (r.rows.slice(0, 3).map(x => x.state).join() !== 'held,notyet,skip' || r.rows.slice(3).some(x => x.state !== 'open')) fail('spotcheck', 'the marks on screen are ' + r.rows.map(x => x.state).join());
      if (JSON.stringify(r.rows.map(x => [x.uid, x.skill])) !== firstList) fail('spotcheck', 'marking changed the list');
      checkSum(r, 'after Held, Not yet, Skip');
      await js(`window.scrollTo(0, 0)`); await sleep(80);
      await shot('spotcheck-02-marked-1366x657');
      await js(`document.querySelector('[data-spot-summary]').scrollIntoView({ block: 'start' })`); await sleep(120);
      await shot('spotcheck-03-summary-1366x657');
      const sum3 = r.sum;
      // Undo takes the Skip back (the line says so); Skip again.
      await js(`document.querySelector('[data-spot-undo]').click()`); await sleep(120);
      marks.delete(r.rows[2].uid + '|' + r.rows[2].skill);
      r = await readSpot();
      if (r.rows[2].state !== 'open' || !/^Undone: “Skip \(absent\)” for /.test(r.said)) fail('spotcheck', `Undo: row 3 is ${r.rows[2].state}, the line "${r.said}"`);
      checkSum(r, 'after Undo');
      await markRow(2, 'skip');
      // Sizes: 3 (marked rows beyond stay; none here), 8, back to 5.
      await js(`document.querySelector('[data-spot-size="3"]').click()`); await sleep(120);
      r = await readSpot(); if (r.rows.length !== 3) fail('spotcheck', 'size 3 shows ' + r.rows.length + ' rows');
      await js(`document.querySelector('[data-spot-size="8"]').click()`); await sleep(120);
      r = await readSpot(); checkRows(Object.assign({}, r, { rows: r.rows }), '7', 'P7 size 8', 8);
      if (JSON.stringify(r.rows.slice(0, 5).map(x => [x.uid, x.skill])) !== firstList) fail('spotcheck', 'size 8 is not the same list made longer');
      const size8 = r.rows.length;
      await js(`document.querySelector('[data-spot-size="5"]').click()`); await sleep(120);
      // Draw again: a new list, still fewest checks first.
      await js(`document.querySelector('[data-spot-again]').click()`); await sleep(150);
      drawn = new Map(marks);
      r = await readSpot();
      checkRows(r, '7', 'P7 after Draw again', 5);
      checkSum(r, 'after Draw again');
      if (r.rows.some(x => x.state !== 'open')) fail('spotcheck', 'Draw again kept marks on the new list');
      // P4: one student can be drawn (01, last marked exactly 7 days ago); the 6-day students never.
      await js(`teacherSetPeriodFilter('4')`); await sleep(200);
      r = await readSpot(); checkRows(r, '4', 'P4', 5);
      const p4 = r.rows.length;
      // CAS: everyone marked a skill yesterday: the empty state.
      await js(`teacherSetPeriodFilter('CAS')`); await sleep(200);
      r = await readSpot();
      if (!r.empty || r.rows.length || !/No ticks older than a week yet/.test(r.text)) fail('spotcheck', 'CAS: no empty state ("No ticks older than a week yet")');
      await js(`window.scrollTo(0, 0)`); await sleep(80);
      await shot('spotcheck-04-empty-1366x657');
      // All: a period picker; its P7 button sets the filter at the top.
      await js(`teacherSetPeriodFilter('all')`); await sleep(200);
      r = await readSpot();
      if (JSON.stringify(r.pick) !== '["4","7","CAS"]' || r.rows.length) fail('spotcheck', 'All: the period picker offers ' + JSON.stringify(r.pick));
      await js(`document.querySelector('[data-spot-period="7"]').click()`); await sleep(200);
      if ((await js(`teacherPeriodFilter`)) !== '7' || !(await readSpot()).rows.length) fail('spotcheck', 'All: the P7 button did not show P7\'s list');
      // The backup section carries every stored result.
      const bk = await js(`(() => { const b = teacherSpotBackupSection(); return { n: b && b.count, stored: JSON.parse(localStorage.getItem(${JSON.stringify(SK)})).results.length }; })()`);
      if (bk.n !== bk.stored || bk.n !== prior.length + marks.size) fail('spotcheck', `the backup section holds ${bk.n} results, the store ${bk.stored}, worked out here ${prior.length + marks.size}`);
      await js(`teacherSetPeriodFilter('all')`); await sleep(150);
      await js(`(() => { localStorage.removeItem(${JSON.stringify(SK)}); localStorage.removeItem(${JSON.stringify(SZ)}); return true; })()`);
      const e = errsSince(n0); if (e.length) fail('spotcheck', 'page error: ' + e[0]);
      stats.spot = { rows: 5, pool: pool('7').length, marks: 4, checks: sum3 && sum3.checks, held: sum3 && sum3.held, skipped: sum3 && sum3.skipped, size8, p4, distinct: spotDistinct.join(', ') };
    }

    // ── Practice minutes: the "This week's goal (minutes)" box (2026-11-09) ──
    /* Real keys (Input.insertText, Backspace, Enter) in the real console against the stub: type 30 and Enter saves ONE cell of
       config/class.pmWeekGoals; a reload shows 30; a blank box + Enter clears it back to the placeholder 60 (the default is pinned
       here); 0 makes this week a break in the table; a bad entry writes nothing; a week the settings file already makes a break
       shows the box switched off. A fixed day (Wed 2026-11-18, week 2026-W47) so a real Thanksgiving week cannot switch the box
       off under the test; the page's Date is put back at the end. 1366x657, the Chromebook. */
    {
      const n0 = pageErrors.length, WK = '2026-W47';
      const fakeDay = (y, m, d) => js(`(() => { window.__RealDate = window.__RealDate || Date; const R = window.__RealDate, t = new R(${y}, ${m}, ${d}, 9, 0, 0).getTime();
        window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; return true; })()`);
      const realDay = () => js(`(() => { if (window.__RealDate) window.Date = window.__RealDate; return true; })()`);
      const waitFor = async (expr, ms = 4000) => { for (let t = 0; t < ms; t += 100) { if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
      const openMinutes = async () => { await js(`setTeacherView('minutes')`); await waitFor(`!!document.querySelector('.pm-t-goal') && !!document.querySelector('.pm-t-table')`, 8000); };
      const key = async (k, code, vk) => { for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }); };
      // Focus the box, replace what is in it with `text` (blank = Backspace over the selection) and press Enter: the real path, Enter blurs, blur fires change.
      const typeGoal = async (text) => {
        await js(`(() => { const i = document.querySelector('[data-pm-goal]'); i.focus(); i.select(); return true; })()`);
        if (text === '') await key('Backspace', 'Backspace', 8); else await page.send('Input.insertText', { text });
        await key('Enter', 'Enter', 13);
      };
      const cell = () => js(`(__store.get('config/class').pmWeekGoals || {})[${JSON.stringify(WK)}]`);
      const version = () => js(`__store.get('config/class').configVersion`);
      const boxInfo = () => js(`(() => { const i = document.querySelector('[data-pm-goal]'), t = document.querySelector('.pm-t-table'), b = document.querySelector('.pm-t-goal');
        return { value: i && i.value, ph: i && i.placeholder, week: i && i.dataset.week, off: i ? i.disabled : null, label: b ? b.querySelector('label').textContent : null, help: b ? b.querySelector('.pm-t-goal-note').textContent : null,
          state: b ? b.querySelector('.pm-t-goal-state').textContent : null, above: !!(b && t && b.getBoundingClientRect().bottom <= t.getBoundingClientRect().top + 1),
          foot: [...document.querySelectorAll('.tr-meta')].map(x => x.textContent).find(x => /The goal this week/.test(x)) || '', table: t ? t.innerText : '',
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
      await size(1366, 657);
      await fakeDay(2026, 10, 18);
      await openMinutes();
      const a = await boxInfo(), v0 = await version();
      if (a.value === null || a.value === undefined) fail('goalbox', 'no goal box on the Practice minutes view');
      else {
        if (a.value !== '' || a.ph !== '60') fail('goalbox', 'the default must be blank with the placeholder 60 (the flat goal): value ' + JSON.stringify(a.value) + ', placeholder ' + JSON.stringify(a.ph));
        if (a.week !== WK) fail('goalbox', 'the box is for ' + a.week + ', expected ' + WK + ' (Wed 2026-11-18)');
        if (a.label !== 'This week’s goal (minutes)' || !/Blank = 60\. 0 = break week\. Goes back to 60 next Monday\./.test(a.help) || !/Nov(ember)? 16/.test(a.help) || !/Nov(ember)? 22/.test(a.help)) fail('goalbox', 'label or help line: ' + JSON.stringify([a.label, a.help]));
        if (!a.above) fail('goalbox', 'the box is not above the minutes table');
        if (a.sideways > 0) fail('goalbox', 'page scrolls sideways by ' + a.sideways + 'px at 1366');
        if (!/The goal this week: 60 minutes\./.test(a.foot)) fail('goalbox', 'footnote: ' + JSON.stringify(a.foot.slice(0, 120)));
        await shot('07-minutes-goal-blank-1366x657');
        /* Today (2026-11-18): seed 15 minutes today for one student, Refresh, click Today: the button is on, that student tops their
           period with "15 min" in the Today column (the column right after Period), and a reload of the view keeps the sort. */
        await js(`(() => { __store.set('minutes/stub-uid-03/days/2026-11-18', { seconds: 900 }); __store.set('minutes/stub-uid-03/days/2026-11-17', { seconds: 3000 }); return true; })()`);
        await js(`document.querySelector('[data-pm-refresh]').click()`);
        await waitFor(`!document.querySelector('[data-pm-refresh]').disabled && !!document.querySelector('.pm-t-table')`, 8000);
        await js(`document.querySelector('[data-pm-sort="today"]').click()`);
        const td = await js(`(() => { const on = document.querySelector('[data-pm-sort="today"]'); const row = document.querySelector('tr[data-pm-uid="stub-uid-03"]');
          const grp = row ? (() => { let r = row.previousElementSibling; while (r && !r.classList.contains('tg-group')) { if (r.matches('tr[data-pm-uid]')) return false; r = r.previousElementSibling; } return true; })() : false;
          const heads = [...document.querySelectorAll('.pm-t-table thead th')].map(x => x.textContent);
          return { on: !!(on && on.classList.contains('on')), cell: row ? row.children[2].textContent : null, first: grp, head: heads[2],
            others: [...document.querySelectorAll('tr[data-pm-uid]')].filter(r => r.dataset.pmUid !== 'stub-uid-03').map(r => r.children[2].textContent).filter(t => t !== '0 min').length,
            sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
        if (!td.on || td.cell !== '15 min' || !td.first || td.head !== 'Today' || td.others !== 0 || td.sideways > 0) fail('pm-today', 'Today sort/column: ' + JSON.stringify(td));
        else stats.pmToday = true;
        await shot('07b-minutes-today-sort-1366x657');
        // Last week (2026-11-30): the button turns on, the Last week column is the 5th, the page does not scroll sideways.
        await js(`document.querySelector('[data-pm-sort="last"]').click()`);
        const lw = await js(`(() => { const on = document.querySelector('[data-pm-sort="last"]'); const heads = [...document.querySelectorAll('.pm-t-table thead th')].map(x => x.textContent);
          return { on: !!(on && on.classList.contains('on')), label: on ? on.textContent : null, head: heads[4], rows: document.querySelectorAll('tr[data-pm-uid]').length, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
        if (!lw.on || lw.label !== 'Last week' || lw.head !== 'Last week' || !lw.rows || lw.sideways > 0) fail('pm-last', 'Last week sort: ' + JSON.stringify(lw));
        await shot('07c-minutes-last-week-sort-1366x657');
        await js(`document.querySelector('[data-pm-sort="week"]').click()`);
        await js(`(() => { __store.delete('minutes/stub-uid-03/days/2026-11-18'); __store.delete('minutes/stub-uid-03/days/2026-11-17'); return true; })()`);
        await typeGoal('30');
        if (!(await waitFor(`document.querySelector('.pm-t-goal-state')?.textContent === 'Saved'`))) fail('goalbox', 'typing 30 + Enter never reached "Saved": ' + JSON.stringify((await boxInfo()).state));
        const b = await boxInfo();
        if ((await cell()) !== 30) fail('goalbox', 'the stub holds ' + JSON.stringify(await cell()) + ' for ' + WK + ', expected 30');
        if ((await version()) !== v0 + 1) fail('goalbox', 'one save moved configVersion ' + v0 + ' -> ' + (await version()));
        if (await js(`Object.keys(__store.get('config/class').pmWeekGoals || {}).length`) !== 1) fail('goalbox', 'the map must hold exactly one week after one save');
        if (b.value !== '30' || b.ph !== '60' || !/30 minutes, set for this week only \(usually 60\)/.test(b.foot)) fail('goalbox', 'after saving 30: ' + JSON.stringify([b.value, b.ph, b.foot.slice(0, 140)]));
        if (!/0 \/ 30 min/.test(b.table)) fail('goalbox', 'the table still judges this week by 60: ' + JSON.stringify(b.table.slice(0, 160)));
        await shot('08-minutes-goal-30-1366x657');
        // Half-typed text survives a repaint (a load finishing, a tab return) and Escape puts the saved 30 back and writes nothing.
        const vEsc = await version();
        await js(`(() => { const i = document.querySelector('[data-pm-goal]'); i.focus(); i.select(); return true; })()`);
        await page.send('Input.insertText', { text: '45' });
        await js(`renderTeacherMinutes()`);
        const typed = await js(`(() => { const i = document.querySelector('[data-pm-goal]'); return { v: i.value, focus: document.activeElement === i }; })()`);
        if (typed.v !== '45' || !typed.focus) fail('goalbox', 'a repaint while typing ate the half-typed value: ' + JSON.stringify(typed));
        await key('Escape', 'Escape', 27);
        const esc = await js(`(() => { const i = document.querySelector('[data-pm-goal]'); return { v: i.value, focus: document.activeElement === i }; })()`);
        if (esc.v !== '30' || (await version()) !== vEsc || (await cell()) !== 30) fail('goalbox', 'Escape must put the saved 30 back and write nothing: ' + JSON.stringify([esc, await version(), await cell()]));
        // A reload: the doc comes back from the stub's config/class and the box shows what was saved.
        const keep = await js(`JSON.stringify(__store.get('config/class'))`);
        await bootConsole(keep); await size(1366, 657); await fakeDay(2026, 10, 18); await openMinutes();
        const c = await boxInfo();
        if (c.value !== '30') fail('goalbox', 'after a reload the box shows ' + JSON.stringify(c.value) + ', expected 30');
        // Clear it: blank + Enter takes the cell out of the doc (never null, never ""), and the box is back to the placeholder 60.
        await typeGoal('');
        await waitFor(`document.querySelector('.pm-t-goal-state')?.textContent === 'Saved'`);
        if ((await js(`'${WK}' in (__store.get('config/class').pmWeekGoals || {})`))) fail('goalbox', 'a blank box left ' + JSON.stringify(await cell()) + ' in config/class');
        const keep2 = await js(`JSON.stringify(__store.get('config/class'))`);
        await bootConsole(keep2); await size(1366, 657); await fakeDay(2026, 10, 18); await openMinutes();
        const d = await boxInfo();
        if (d.value !== '' || d.ph !== '60' || !/The goal this week: 60 minutes\./.test(d.foot)) fail('goalbox', 'after clearing and a reload: ' + JSON.stringify([d.value, d.ph, d.foot.slice(0, 80)]));
        // 0 = a break week: the table says so for every student, and the footnote too.
        await typeGoal('0');
        await waitFor(`document.querySelector('.pm-t-goal-state')?.textContent === 'Saved'`);
        const z = await boxInfo();
        if ((await cell()) !== 0 || z.value !== '0') fail('goalbox', '0 saved as ' + JSON.stringify(await cell()) + ', box ' + JSON.stringify(z.value));
        if (!/break/.test(z.table) || !/none: this is a break week/.test(z.foot)) fail('goalbox', 'a goal of 0 does not read as a break week in the table: ' + JSON.stringify([z.table.slice(0, 120), z.foot.slice(0, 100)]));
        await shot('09-minutes-goal-0-break-1366x657');
        // A bad entry writes nothing and says why; a value over the cap too: 600 since ac0a2ad7 (2026-11-15, "The
        // console's 'This week's goal' box takes 0 to 600 (was 7 x 20 = 140)"; practice-minutes.js MAX_WEEK_GOAL_MINUTES).
        for (const bad of ['abc', '601', '1.5']) {
          const vb = await version();
          await typeGoal(bad);
          await waitFor(`/whole number/.test(document.querySelector('.pm-t-goal-state')?.textContent || '')`);
          const zb = await boxInfo();
          if ((await version()) !== vb || (await cell()) !== 0) fail('goalbox', JSON.stringify(bad) + ' wrote something (cell ' + JSON.stringify(await cell()) + ', version ' + vb + ' -> ' + (await version()) + ')');
          if (!/whole number from 0 to 600,/.test(zb.state || '')) fail('goalbox', JSON.stringify(bad) + ' gave no explanation: ' + JSON.stringify(zb.state));
        }
        await shot('10-minutes-goal-bad-entry-1366x657');
        await typeGoal('');
        await waitFor(`document.querySelector('.pm-t-goal-state')?.textContent === 'Saved'`);
        // A week the settings file already makes a break (Thanksgiving, Tue 2026-11-24 = W48): the box says so and is switched off.
        await fakeDay(2026, 10, 24);
        await js(`renderTeacherMinutes()`);
        await waitFor(`!!document.querySelector('.pm-t-goal-off')`, 8000);
        const e = await js(`(() => { const i = document.querySelector('.pm-t-goal-off'); return i ? { value: i.value, off: i.disabled, hook: !!document.querySelector('[data-pm-goal]') } : null; })()`);
        if (!e || e.value !== 'Break week (set in config)' || !e.off || e.hook) fail('goalbox', 'a config break week must show "Break week (set in config)", switched off, with no save hook: ' + JSON.stringify(e));
        await shot('11-minutes-goal-config-break-1366x657');
        stats.goalbox = { saves: 4, reloads: 2 };
      }
      await realDay();
      await size(1366, 768);
      const er = errsSince(n0); if (er.length) fail('goalbox', 'page error: ' + er[0]);
    }
    await js(`setTeacherView('activities')`); await sleep(400);

    // ── Filters, folds, search ──
    const filters = await js(`[...document.querySelectorAll('[data-ta-filter]')].map(b => b.dataset.taFilter)`);
    if (JSON.stringify(filters) !== JSON.stringify(['units', 'week', 'pins', 'kept', 'undated', 'all'])) fail('filters', 'filter buttons are ' + JSON.stringify(filters));
    const defFilter = await js(`document.querySelector('[data-ta-filter][aria-pressed="true"]')?.dataset.taFilter`);
    if (defFilter !== 'units') fail('filters', 'the default filter is ' + defFilter);
    const units = await js(`(() => { const h = [...document.querySelectorAll('[data-ta-unit]')]; return h.map(x => ({ key: x.dataset.taUnit, open: x.getAttribute('aria-expanded') === 'true', text: x.innerText.replace(/\\s+/g, ' ').trim() })); })()`);
    if (!units.length || !/^Unit 4\b/.test(units[0].text) || !units[0].open || units.slice(1).some(u => u.open)) fail('units', 'expected Unit 4 first and the only one open: ' + JSON.stringify(units.map(u => u.text + (u.open ? ' (open)' : ''))));
    if (units.some(u => /Module/.test(u.text))) fail('units', 'a unit heading says Module: ' + units.map(u => u.text).join(' | '));
    for (const f of filters) {
      const n0 = pageErrors.length;
      await js(`document.querySelector('[data-ta-filter="${f}"]').click()`); await sleep(120);
      const r = await js(`({ rows: document.querySelectorAll('[data-ta-list-body] [data-ta-pick]').length, on: document.querySelector('[data-ta-filter][aria-pressed="true"]')?.dataset.taFilter, heads: document.querySelectorAll('[data-ta-list-body] [data-ta-unit]').length })`);
      if (r.on !== f) fail('filter:' + f, 'pressed is ' + r.on);
      if (f !== 'units' && r.heads) fail('filter:' + f, 'a flat filter shows ' + r.heads + ' unit headings');
      if (f === 'pins' && r.rows !== 2) fail('filter:pins', r.rows + ' rows, the stub pins 2');
      if (f === 'kept' && r.rows !== 2) fail('filter:kept', r.rows + ' rows, the stub keeps 2 in Today');
      if (f === 'pins' || f === 'kept') {
        const n = await js(`document.querySelector('[data-ta-filter-n="${f}"]')?.textContent`);
        if (n !== '2') fail('filter:' + f, 'the button counts ' + JSON.stringify(n) + ', expected "2"');
      }
      if (f === 'all' && r.rows < 30) fail('filter:all', 'only ' + r.rows + ' rows');
      const e = errsSince(n0); if (e.length) fail('filter:' + f, 'page error: ' + e[0]);
      stats.filters++;
    }
    await js(`document.querySelector('[data-ta-filter="units"]').click()`); await sleep(120);
    for (const step of ['shut', 'open']) {
      const r = await js(`(() => { const h = document.querySelector('[data-ta-unit="1"]'); h.click(); const h2 = document.querySelector('[data-ta-unit="1"]'); return { open: h2.getAttribute('aria-expanded') === 'true', rows: h2.closest('.ta-unit').querySelectorAll('[data-ta-pick]').length }; })()`);
      // Unit 1 starts shut (only the newest is open): the first click opens it, the second shuts it.
      const wantOpen = step === 'shut';
      if (r.open !== wantOpen || (wantOpen ? r.rows === 0 : r.rows !== 0)) fail('fold', `after click ${step === 'shut' ? 1 : 2} Unit 1 is ${r.open ? 'open' : 'shut'} with ${r.rows} rows`);
      stats.folds++;
    }
    const search = async (q) => js(`(() => { const box = document.querySelector('[data-ta-search]'); box.value = ${JSON.stringify(q)}; box.dispatchEvent(new Event('input', { bubbles: true }));
      return [...document.querySelectorAll('[data-ta-list-body] [data-ta-pick]')].map(r => r.dataset.id); })()`);
    const byNum = await js(`(() => { const v = teacherBoardView(teacherClassConfig); const id = Object.keys(v.number).find(k => v.number[k] === 5); return id; })()`);
    const s1 = await search('#5');
    if (!byNum || !s1.includes(byNum)) fail('search', '"#5" found ' + JSON.stringify(s1) + ', expected ' + byNum);
    stats.searches++;
    const title18 = await js(`teacherActivityTitle(CLASS_ACTIVITIES.find(a => a.id === 'ca-18'), teacherClassConfig)`);
    const word = title18.split(/\s+/).filter(w => w.length > 4)[0] || title18;
    const s2 = await search(word);
    if (!s2.includes('ca-18')) fail('search', JSON.stringify(word) + ' did not find ca-18 (' + JSON.stringify(s2) + ')');
    stats.searches++;
    const s3 = await search('zzzz no such activity');
    if (s3.length) fail('search', 'nonsense matched ' + s3.length);
    const empty = await js(`!!document.querySelector('[data-ta-list-body] .ta-list-empty')`);
    if (!empty) fail('search', 'no "nothing matches" line for an empty search');
    stats.searches++;
    await search('');

    // ── "Keep in Today's activities" from the list row (2026-12-18): tick it without opening the activity ──
    {
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(80);
      const kid = 'ca-48'; // a Unit 4 card: Semester 1 cards (Units 1-3) carry no Keep in Today tick since bfecbf50
      const rowState = () => js(`(() => { const p = document.querySelector('[data-ta-pick][data-id="${kid}"]'); const w = p && p.closest('.ta-row-wrap');
        const b = w && w.querySelector('.ta-row-keep input[data-set-activity-keep-today]');
        return { box: !!b, checked: !!(b && b.checked), inButton: !!(p && p.querySelector('input')), kept: !!((teacherClassConfig.keepTodayActivities || {})["${kid}"]),
          picked: activityDetailId, boxes: document.querySelectorAll('[data-ta-list-body] .ta-row-keep input').length, rows: document.querySelectorAll('[data-ta-list-body] [data-ta-pick]').length }; })()`);
      const r0 = await rowState();
      if (!r0.box) fail('keep-row', 'no Keep in Today tick on the row of ' + kid);
      if (r0.inButton) fail('keep-row', 'the tick is inside the row button');
      const was = r0.checked, pickedBefore = r0.picked;
      await js(`document.querySelector('[data-ta-pick][data-id="${kid}"]').closest('.ta-row-wrap').querySelector('.ta-row-keep input').click()`); await sleep(400);
      const r1 = await rowState();
      if (r1.kept === was || r1.checked === was) fail('keep-row', `the tick did not change the setting (kept ${r1.kept}, box ${r1.checked}, was ${was})`);
      if (r1.picked !== pickedBefore) fail('keep-row', 'ticking the row opened ' + r1.picked);
      if (SHOTS) await shot('19-list-keep-today-ticked-1366');
      await js(`document.querySelector('[data-ta-pick][data-id="${kid}"]').closest('.ta-row-wrap').querySelector('.ta-row-keep input').click()`); await sleep(400);
      const r2 = await rowState();
      if (r2.kept !== was || r2.checked !== was) fail('keep-row', `unticking did not put it back (kept ${r2.kept}, box ${r2.checked}, was ${was})`);
      console.log(`  keep-row: ${r0.boxes} ticks on ${r0.rows} rows; ${kid} ticked and unticked from its row, nothing opened`);
    }
    // ── Open four kinds of activity; switch every tab ──
    const kinds = [['card', 'ca-18'], ['focus', 'ca-21'], ['paths', 'ca-46'], ['check', 'ca-14']];
    let firstPick = true;
    for (const [kind, id] of kinds) {
      const n0 = pageErrors.length;
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(80);
      const before = await js(`(() => { const body = document.querySelector('[data-ta-list-body]'); body.scrollTop = 200; window.__listEl = body; window.__listY = body.scrollTop; return body.scrollTop; })()`);
      await js(`document.querySelector('[data-ta-pick][data-id="${id}"]').click()`); await sleep(250);
      const r = await js(`(() => { const body = document.querySelector('[data-ta-list-body]');
        const tabs = [...document.querySelectorAll('[data-ta-tab]')].map(t => ({ tab: t.dataset.taTab, sel: t.getAttribute('aria-selected') === 'true', text: t.innerText.trim() }));
        const panes = [...document.querySelectorAll('[data-ta-pane]')].map(p => ({ pane: p.dataset.taPane, hidden: p.hidden }));
        return { picked: activityDetailId, sameList: body === window.__listEl, scroll: body.scrollTop, sel: [...document.querySelectorAll('[data-ta-pick].is-sel')].map(x => x.dataset.id),
          tabs, panes, head: (document.querySelector('[data-ta-head]') || {}).innerText || '' }; })()`);
      if (r.picked !== id) fail('open:' + kind, 'picked is ' + r.picked);
      if (!r.sameList) fail('open:' + kind, 'clicking a row rebuilt the list');
      if (r.scroll !== before) fail('open:' + kind, 'the list scrolled from ' + before + ' to ' + r.scroll);
      if (JSON.stringify(r.sel) !== JSON.stringify([id])) fail('open:' + kind, 'selected rows ' + JSON.stringify(r.sel));
      if (JSON.stringify(r.tabs.map(t => t.tab)) !== '["preview","students","settings"]') fail('open:' + kind, 'tabs are ' + JSON.stringify(r.tabs));
      // Every newly opened activity starts on Settings (Jonathan, 2026-12-18), whatever tab the last one was left on, except a CURRENT one
      // (dated today, kept in Today or on Keep practicing; here ca-46, ca-43, ca-25), which opens on Students (2026-12-20).
      const cur = ['ca-46', 'ca-43', 'ca-25'].includes(id), tabIx = cur ? 1 : 2;
      if (!(r.tabs[tabIx] && r.tabs[tabIx].sel)) fail('open:' + kind, `${cur ? 'Students' : 'Settings'} is not the tab it opened on${firstPick ? '' : ' (the last activity was left on Preview)'}`);
      if (!/^Students \d+\/\d+$/.test((r.tabs[1] || {}).text || '')) fail('open:' + kind, 'Students tab label is ' + JSON.stringify((r.tabs[1] || {}).text));
      if (!/Unit \d|Unsorted/.test(r.head) || /Module/.test(r.head)) fail('open:' + kind, 'header says ' + JSON.stringify(r.head.slice(0, 120)));
      firstPick = false;
      for (const tab of ['preview', 'students', 'settings']) {
        await js(`document.querySelector('[data-ta-tab="${tab}"]').click()`); await sleep(120);
        const t = await js(`(() => { const p = [...document.querySelectorAll('[data-ta-pane]')]; const vis = p.filter(x => !x.hidden);
          return { vis: vis.map(x => x.dataset.taPane), sel: [...document.querySelectorAll('[data-ta-tab][aria-selected="true"]')].map(x => x.dataset.taTab), len: vis[0] ? vis[0].innerText.length : 0,
            module: vis[0] ? (/.{0,40}\\bModule\\b.{0,40}/.exec(vis[0].innerText) || [''])[0] : '',
            card: !!(vis[0] && vis[0].querySelector('.pc')), check: !!(vis[0] && vis[0].querySelector('[id^="ec-preview-body-"]')), live: vis[0] ? vis[0].querySelectorAll('[data-ta-live]').length : 0,
            sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
        if (JSON.stringify(t.vis) !== JSON.stringify([tab]) || JSON.stringify(t.sel) !== JSON.stringify([tab])) fail(`tab:${kind}:${tab}`, 'visible ' + JSON.stringify(t.vis) + ', selected ' + JSON.stringify(t.sel));
        if (!t.len) fail(`tab:${kind}:${tab}`, 'the pane is empty');
        // The console says Unit; Module is the student side's word.
        if (tab !== 'preview' && t.module) fail(`tab:${kind}:${tab}`, 'the pane says Module: ' + JSON.stringify(t.module));
        if (tab === 'preview' && kind === 'card' && !t.card) fail('tab:card:preview', 'no practice card in the Preview');
        if (tab === 'preview' && kind === 'check' && !t.check) fail('tab:check:preview', 'no exit-check preview');
        if (tab === 'students' && !t.live) fail(`tab:${kind}:students`, 'no [data-ta-live] boxes in the Students pane');
        if (t.sideways > 0) fail(`tab:${kind}:${tab}`, 'page scrolls sideways by ' + t.sideways + 'px');
        stats.tabs++;
        if (SHOTS && kind === 'card') await shot(`02-units-${id}-${tab}-1366`);
      }
      // Left on Preview: the next activity still opens on Settings (checked above).
      await js(`document.querySelector('[data-ta-tab="preview"]').click()`); await sleep(80);
      const e = errsSince(n0); if (e.length) fail('open:' + kind, 'page error: ' + e[0]);
      stats.activities++;
    }
    await xss('four activities x three tabs');
    const remembered = await js(`(() => { document.querySelector('[data-ta-pick][data-id="ca-21"]').click(); return document.querySelector('[data-ta-tab][aria-selected="true"]')?.dataset.taTab; })()`);
    if (remembered !== 'settings') fail('tab-memory', 'the next activity opened on ' + remembered + ', not the last tab used (settings)');

    // ── The minute refresh repaints the Students tab (a student finishes in the stub) ──
    {
      await js(`document.querySelector('[data-ta-pick][data-id="ca-21"]').click()`); await sleep(150);
      await js(`document.querySelector('[data-ta-tab="students"]').click()`); await sleep(80);
      const read = `(() => { const pane = document.querySelector('[data-ta-pane="students"]');
        const chips = Object.fromEntries([...pane.querySelectorAll('[data-ta-live="counts"] .ta-count')].map(c => [c.className.replace(/.*ta-count-(\\w+).*/, '$1'), Number((c.querySelector('b') || {}).innerText)]));
        return { label: document.querySelector('[data-ta-tab="students"]').innerText.trim(), done: (pane.querySelector('.ta-roll-done .ta-roll-head') || {}).innerText || '',
          row: (document.querySelector('[data-ta-pick][data-id="ca-21"] .ta-row-done') || {}).innerText || '', chips }; })()`;
      const before = await js(read);
      const uid = await js(`(() => { const s = allStudents.find(x => (x.classActivities || {})['ca-21'] !== true); if (!s) return null;
        const d = __store.get('progress/' + s.uid); d.classActivities = Object.assign({}, d.classActivities, { 'ca-21': true }); __store.set('progress/' + s.uid, d); return s.uid; })()`);
      if (!uid) fail('repaint', 'every stub student already finished ca-21');
      else {
        // The timer's own path (not teacherRepaintActivityStudents called by hand).
        const ran = await js(`(async () => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); const at = teacherStudentsAt = teacherStudentsAt - 70000; await teacherRefreshStudents(); return teacherStudentsAt !== at; })()`);
        await sleep(150);
        const after = await js(read);
        const n = t => Number((/(\d+)\//.exec(t) || [])[1]);
        const d = t => Number((/\((\d+)\)/.exec(t) || [])[1]);
        if (!ran) fail('repaint', 'the minute refresh did not run');
        if (n(after.label) !== n(before.label) + 1) fail('repaint', 'after the minute refresh the tab label went ' + before.label + ' -> ' + after.label);
        if (d(after.done) !== d(before.done) + 1) fail('repaint', 'after the minute refresh the Done column went ' + before.done + ' -> ' + after.done);
        if (n(after.row) !== n(before.row) + 1) fail('repaint', 'after the minute refresh the list row went ' + before.row + ' -> ' + after.row);
        if (after.chips.done !== before.chips.done + 1) fail('repaint', 'after the minute refresh the done chip went ' + before.chips.done + ' -> ' + after.chips.done);
        stats.repaint++;
      }
      if (!/\d+\/\d+ done/.test(before.row)) fail('repaint', 'the list row reads ' + JSON.stringify(before.row));
    }

    // ── The Students tab's chips: done + started + not started = the students it is for ──
    for (const id of ['ca-21', 'ca-46', 'ca-48']) {
      await js(`document.querySelector('[data-ta-pick][data-id="${id}"]').click()`); await sleep(120);
      const r = await js(`(() => { const a = CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}), cfg = teacherClassConfig, pre = a.id + ':';
        const forIt = allStudents.filter(s => teacherActivityForStudent(a, s.uid, cfg));
        const isDone = s => (s.classActivities || {})[a.id] === true;
        const ticked = s => Object.keys(s.caSteps || {}).filter(k => s.caSteps[k] && k.startsWith(pre));
        const want = { total: forIt.length, done: forIt.filter(isDone).length, started: forIt.filter(s => !isDone(s) && ticked(s).some(k => !k.startsWith(pre + 'path:'))).length,
          pathOnly: forIt.filter(s => !isDone(s) && ticked(s).length && ticked(s).every(k => k.startsWith(pre + 'path:'))).length };
        const pane = document.querySelector('[data-ta-pane="students"]');
        const chip = k => { const c = pane.querySelector('[data-ta-live="counts"] .ta-count-' + k + ' b'); return c ? Number(c.innerText) : null; };
        const tab = /(\\d+)\\/(\\d+)/.exec(document.querySelector('[data-ta-tab="students"]').innerText) || [];
        return { want, got: { done: chip('done'), started: chip('started'), not: chip('not'), tabDone: +tab[1], tabTotal: +tab[2] } }; })()`);
      const { want, got } = r;
      if (got.done + got.started + got.not !== want.total) fail('chips:' + id, `done ${got.done} + started ${got.started} + not started ${got.not} != ${want.total} students it is for`);
      if (got.done !== want.done || got.started !== want.started || got.not !== want.total - want.done - want.started) fail('chips:' + id, 'chips ' + JSON.stringify(got) + ', the stub says ' + JSON.stringify(want));
      if (got.tabDone !== want.done || got.tabTotal !== want.total) fail('chips:' + id, 'tab label ' + got.tabDone + '/' + got.tabTotal + ', the stub says ' + want.done + '/' + want.total);
      if (id === 'ca-46' && !want.pathOnly) fail('chips:ca-46', 'the stub has no student with only a path pick — the "a path pick is not a start" case is not tested');
      stats.chips = (stats.chips || 0) + 1;
    }

    // ── Settings writes: the stub changes, the Preview is not rebuilt ──
    {
      await js(`document.querySelector('[data-ta-pick][data-id="ca-18"]').click()`); await sleep(200);
      await js(`window.__prevEl = document.querySelector('[data-ta-pane="preview"]').firstElementChild`);
      await js(`document.querySelector('[data-ta-tab="settings"]').click()`); await sleep(60);
      const steps = [
        ['hidden', `[data-ta-pane="settings"] [data-set-activity-hidden][data-state="hide"]`, `(__store.get('config/class').hiddenActivities || {})['ca-18'] === true`],
        ['shown', `[data-ta-pane="settings"] [data-set-activity-hidden][data-state="show"]`, `!(__store.get('config/class').hiddenActivities || {})['ca-18']`],
        ['optional', `[data-ta-pane="settings"] [data-set-activity-optional][data-state="optional"]`, `(__store.get('config/class').optionalActivities || {})['ca-18'] === true`],
        ['required', `[data-ta-pane="settings"] [data-set-activity-optional][data-state="required"]`, `(__store.get('config/class').optionalActivities || {})['ca-18'] === false || !('ca-18' in (__store.get('config/class').optionalActivities || {}))`],
        ['pin', `[data-ta-head] [data-set-activity-pin][data-state="on"]`, `(__store.get('config/class').activityPins || []).includes('ca-18')`],
        ['unpin', `[data-ta-head] [data-set-activity-pin][data-state="off"]`, `!(__store.get('config/class').activityPins || []).includes('ca-18')`],
      ];
      for (const [name, sel, ok] of steps) {
        const n0 = pageErrors.length;
        const found = await js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return false; b.click(); return true; })()`);
        if (!found) { fail('write:' + name, 'no control ' + sel); continue; }
        await sleep(350);
        const r = await js(`({ ok: ${ok}, same: document.querySelector('[data-ta-pane="preview"]').firstElementChild === window.__prevEl, alerts: (window.__alerts || []).length,
          tab: document.querySelector('[data-ta-tab][aria-selected="true"]')?.dataset.taTab })`);
        if (!r.ok) fail('write:' + name, 'config/class in the stub did not change');
        if (!r.same) fail('write:' + name, 'the Preview pane was rebuilt (a song playing there would stop)');
        if (r.alerts) fail('write:' + name, 'an alert: ' + await js(`window.__alerts.join(' | ')`));
        if (r.tab !== 'settings') fail('write:' + name, 'the tab jumped to ' + r.tab);
        const e = errsSince(n0); if (e.length) fail('write:' + name, 'page error: ' + e[0]);
        stats.writes++;
      }
      /* Keep practicing has ONE home on an activity's page since 2026-12-21: the header button (the Settings tab's box
         went; the board keeps its own). A press pins, the button and the list's Keep practicing count follow at once,
         a second press unpins. Screenshots of the pinned header and of the Keep practicing and Kept in Today lists. */
      for (const [name, on] of [['pin-box', true], ['unpin-box', false]]) {
        const n0 = pageErrors.length;
        if (await js(`!!document.querySelector('[data-ta-pane="settings"] [data-set-activity-pin-box]')`)) fail('write:' + name, 'the Settings tab still has a Keep practicing box (its one home is the header button)');
        const found = await js(`(() => { const b = document.querySelector('[data-ta-head] [data-set-activity-pin][data-id="ca-18"][data-state="${on ? 'on' : 'off'}"]'); if (!b) return false; b.click(); return true; })()`);
        if (!found) { fail('write:' + name, 'no ' + (on ? 'Add to' : 'In') + ' Keep practicing button on ca-18'); continue; }
        await sleep(350);
        const r = await js(`({ pinned: (__store.get('config/class').activityPins || []).includes('ca-18'), box: document.querySelector('[data-ta-head] [data-set-activity-pin][data-id="ca-18"]')?.getAttribute('aria-pressed') === 'true',
          n: document.querySelector('[data-ta-filter-n="pins"]')?.textContent, alerts: (window.__alerts || []).length })`);
        if (r.pinned !== on) fail('write:' + name, 'config/class in the stub ' + (on ? 'does not pin' : 'still pins') + ' ca-18');
        if (r.box !== on) fail('write:' + name, 'the header button reads pressed=' + r.box + ' after the write');
        if (r.n !== (on ? '3' : '2')) fail('write:' + name, 'the Pinned filter counts ' + JSON.stringify(r.n));
        if (r.alerts) fail('write:' + name, 'an alert: ' + await js(`window.__alerts.join(' | ')`));
        const e = errsSince(n0); if (e.length) fail('write:' + name, 'page error: ' + e[0]);
        if (on) await shot('17-header-pinned-1366');
        stats.writes++;
      }
      for (const f of ['pins', 'kept']) {
        await js(`document.querySelector('[data-ta-filter="${f}"]').click()`); await sleep(150);
        await shot('18-list-filter-' + f + '-1366');
      }
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(120);
    }

    // ── The list's counts are the board's (doneSummary), under All and under P4 ──
    {
      const cmp = async () => js(`(() => { const cfg = teacherClassConfig, acts = teacherActivityListActivities(cfg), kit = teacherActivityCtlKit(cfg, acts);
        const per = { '4': 'P4', '7': 'P7', 'CAS': 'CAS', 'none': 'Unassigned', all: null }[teacherPeriodFilter];
        const bad = []; let n = 0;
        acts.filter(a => kit.view.assigned[a.id]).forEach(a => {
          const html = kit.doneSummary(a); let done = 0, total = 0;
          for (const m of html.matchAll(/<strong>([^:<]+): (\\d+) \\/ (\\d+) (?:done|turned in)/g)) if (!per || m[1] === per) { done += +m[2]; total += +m[3]; }
          const c = teacherActivityDoneCounts(a, cfg); n++;
          if (c.done !== done || c.total !== total) bad.push(a.id + ' list ' + c.done + '/' + c.total + ' board ' + done + '/' + total);
          const row = document.querySelector('[data-ta-pick][data-id="' + a.id + '"] .ta-row-done');
          if (row && !row.innerText.startsWith(c.done + '/' + c.total + ' ')) bad.push(a.id + ' row reads ' + row.innerText);
        });
        return { n, bad }; })()`);
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(100);
      const all = await cmp();
      await js(`teacherSetPeriodFilter('4')`); await sleep(300);
      const p4 = await cmp();
      await js(`teacherSetPeriodFilter('all')`); await sleep(300);
      if (!all.n || all.bad.length) fail('counts:all', all.n + ' cards, ' + all.bad.slice(0, 4).join('; '));
      if (!p4.n || p4.bad.length) fail('counts:P4', p4.n + ' cards, ' + p4.bad.slice(0, 4).join('; '));
      stats.counts = all.n + p4.n;
      // A Who-limited exit check: the tab, the chips and the note all count the same three students.
      await js(`document.querySelector('[data-ta-pick][data-id="ca-15"]').click()`); await sleep(200);
      await js(`document.querySelector('[data-ta-tab="students"]').click()`); await sleep(60);
      const chk = await js(`(() => { const pane = document.querySelector('[data-ta-pane="students"]'), grid = pane.querySelector('[data-ta-live="grid"]');
        const chip = k => { const c = pane.querySelector('[data-ta-live="counts"] .ta-count-' + k + ' b'); return c ? Number(c.innerText) : null; };
        const head = k => Number((/\\((\\d+)\\)/.exec((grid.querySelector('.ta-roll-' + k + ' .ta-roll-head') || {}).innerText || '') || [])[1]);
        return { tab: document.querySelector('[data-ta-tab="students"]').innerText.trim(), note: pane.querySelector('[data-ta-live="note"]').innerText,
          rows: [...grid.querySelectorAll('tbody tr')].filter(tr => !/^Missed by/.test(tr.innerText.trim())).length,
          names: [...grid.querySelectorAll('tbody tr td.nc')].map(td => td.innerText).filter(t => t !== 'Missed by'),
          rollDone: head('done'), rollNot: head('not'), chipIn: chip('done'), chipOut: chip('not') }; })()`);
      const tabN = (/(\d+)\/(\d+)/.exec(chk.tab) || []), noteN = (/(\d+) of (\d+) turned in/.exec(chk.note) || []);
      if (tabN[2] !== '3' || noteN[2] !== '3' || tabN[1] !== noteN[1]) fail('counts:who-check', 'ca-15 tab ' + chk.tab + ', note "' + (noteN[0] || chk.note.slice(0, 80)) + '"');
      // The roll, the result rows and the chips count the same three students the Who picker names.
      if (chk.rows !== 3) fail('counts:who-check', 'ca-15 shows ' + chk.rows + ' student rows, the Who picker names 3');
      if (chk.rollDone + chk.rollNot !== 3 || String(chk.rollDone) !== tabN[1]) fail('counts:who-check', `ca-15 roll Done (${chk.rollDone}) + Not done (${chk.rollNot}), the tab says ${chk.tab}`);
      if (chk.chipIn + chk.chipOut !== 3 || String(chk.chipIn) !== tabN[1]) fail('counts:who-check', `ca-15 chips ${chk.chipIn} turned in + ${chk.chipOut} not, the tab says ${chk.tab}`);
      const who15 = await js(`Object.keys(teacherClassConfig.activityStudents['ca-15']).map(u => allStudents.find(s => s.uid === u)).filter(Boolean).map(s => s.name).sort()`);
      if (JSON.stringify(chk.names.slice().sort()) !== JSON.stringify(who15)) fail('counts:who-check', 'ca-15 rows name ' + JSON.stringify(chk.names) + ', the Who picker ' + JSON.stringify(who15));
    }

    // ── A write and a refresh keep the list's scroll and the Preview ──
    {
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(100);
      await js(`document.querySelector('[data-ta-pick][data-id="ca-18"]').click()`); await sleep(200);
      await js(`document.querySelector('[data-ta-tab="settings"]').click()`); await sleep(60);
      const y0 = await js(`(() => { const b = document.querySelector('[data-ta-list-body]'); b.scrollTop = 600; window.__prevEl = document.querySelector('[data-ta-pane="preview"]').firstElementChild; return b.scrollTop; })()`);
      if (y0 < 300) fail('scroll', 'the list could only scroll to ' + y0 + 'px');
      await js(`document.querySelector('[data-ta-pane="settings"] [data-set-activity-hidden][data-state="hide"]').click()`); await sleep(400);
      const y1 = await js(`document.querySelector('[data-ta-list-body]').scrollTop`);
      if (y1 !== y0) fail('scroll', 'a Settings write moved the list from ' + y0 + ' to ' + y1);
      await js(`document.querySelector('[data-ta-pane="settings"] [data-set-activity-hidden][data-state="show"]').click()`); await sleep(400);
      for (const manual of [false, true]) {
        const r = await js(`(async () => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); const at = teacherStudentsAt = teacherStudentsAt - 70000;
          await teacherRefreshStudents(${manual ? '{ manual: true }' : ''}); await new Promise(r => setTimeout(r, 400));
          return { ran: teacherStudentsAt !== at, same: document.querySelector('[data-ta-pane="preview"]').firstElementChild === window.__prevEl, y: document.querySelector('[data-ta-list-body]').scrollTop }; })()`);
        const what = manual ? 'the Refresh button' : 'the minute refresh';
        if (!r.ran) fail('refresh', what + ' did not run');
        if (!r.same) fail('refresh', what + ' rebuilt the Preview (a song playing there would stop)');
        if (r.y !== y0) fail('refresh', what + ' moved the list from ' + y0 + ' to ' + r.y);
        stats.refreshes = (stats.refreshes || 0) + 1;
      }
    }

    // ── A rename left open on Settings, then the Students tab: Refresh still refreshes, and the typed name stays ──
    {
      const label = async () => js(`document.querySelector('[data-ta-tab="students"]').innerText.trim()`);
      const bar = async () => js(`document.querySelector('[data-refresh-when]').innerText`);
      const n = t => Number((/(\d+)\//.exec(t) || [])[1]);
      const finishOne = () => js(`(() => { const s = allStudents.find(x => (x.classActivities || {})['ca-21'] !== true); const d = __store.get('progress/' + s.uid); d.classActivities = Object.assign({}, d.classActivities, { 'ca-21': true }); __store.set('progress/' + s.uid, d); })()`);
      const DRAFT = 'Typed draft name';
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(80);
      await js(`document.querySelector('[data-ta-pick][data-id="ca-21"]').click()`); await sleep(150);
      const ed = await js(`(async () => { document.querySelector('[data-ta-tab="settings"]').click(); document.querySelector('[data-ta-pane="settings"] [data-rename-activity]').click();
        await new Promise(r => setTimeout(r, 100)); const box = document.querySelector('[data-ta-pane="settings"]:not([hidden]) .t-act-title-edit'); if (box) box.value = ${JSON.stringify(DRAFT)}; return !!box; })()`);
      if (!ed) fail('rename-refresh', 'the Settings pencil did not open the rename editor');
      // On screen, the editor holds a Refresh back; the bar says why, for 8 seconds.
      await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(300);
      const held = await bar();
      if (!/^Not refreshed: a rename is open/.test(held)) fail('rename-refresh', 'Refresh with the rename box on screen: the bar says ' + JSON.stringify(held));
      await sleep(8200);
      const expired = await bar();
      if (/Not refreshed/.test(expired)) fail('rename-refresh', '8 seconds after a held-back Refresh the bar still says ' + JSON.stringify(expired));
      // Hidden on the Students tab, the editor no longer holds a refresh back.
      await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(300);
      await js(`document.querySelector('[data-ta-tab="students"]').click()`); await sleep(80);
      const lab0 = await label();
      await finishOne();
      await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(700);
      const lab1 = await label(), b1 = await bar();
      if (n(lab1) !== n(lab0) + 1) fail('rename-refresh', 'rename open on the hidden Settings tab: Refresh left the Students tab at ' + lab0 + ' -> ' + lab1 + ' (bar: ' + JSON.stringify(b1) + ')');
      if (/Not refreshed/.test(b1)) fail('rename-refresh', 'after a Refresh that ran the bar still says ' + JSON.stringify(b1));
      // Back on Settings: the same editor, with what was typed.
      await js(`document.querySelector('[data-ta-tab="settings"]').click()`); await sleep(80);
      const back = await js(`({ edit: activityEditId, value: (document.querySelector('[data-ta-pane="settings"] .t-act-title-edit') || {}).value })`);
      if (back.edit !== 'ca-21' || back.value !== DRAFT) fail('rename-refresh', 'back on Settings after a Refresh the rename box is ' + JSON.stringify(back) + ', expected the box open with ' + JSON.stringify(DRAFT));
      // A save that fails keeps the box and the text; a Refresh after it (from another tab) still does.
      const failed = await js(`(async () => { const real = db.runTransaction; db.runTransaction = async () => { throw new Error('offline (smoke)'); };
        try { const save = document.querySelector('[data-ta-pane="settings"] [data-rename-save]'); if (!save) return 'no rename box to save'; save.click(); await new Promise(r => setTimeout(r, 300)); } finally { db.runTransaction = real; }
        window.__alerts = []; const box = document.querySelector('[data-ta-pane="settings"] .t-act-title-edit'); return box ? box.value : null; })()`);
      if (failed !== DRAFT) fail('rename-refresh', 'after a failed save the rename box holds ' + JSON.stringify(failed));
      await js(`document.querySelector('[data-ta-tab="students"]').click()`); await sleep(60);
      await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(700);
      await js(`document.querySelector('[data-ta-tab="settings"]').click()`); await sleep(60);
      const after = await js(`(document.querySelector('[data-ta-pane="settings"] .t-act-title-edit') || {}).value`);
      if (after !== DRAFT) fail('rename-refresh', 'a failed save, then a Refresh: the rename box went from ' + JSON.stringify(DRAFT) + ' to ' + JSON.stringify(after));
      // Rename open again (on screen): Refresh is held, then Cancel and the minute refresh: the note goes.
      await js(`document.querySelector('[data-refresh-students]').click()`); await sleep(300);
      const held2 = await bar();
      await js(`document.querySelector('[data-ta-pane="settings"] [data-rename-cancel]')?.click()`); await sleep(150);
      await finishOne();
      await js(`(async () => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); teacherStudentsAt -= 70000; await teacherRefreshStudents(); })()`); await sleep(300);
      const b2 = await bar();
      if (!/^Not refreshed/.test(held2) || /Not refreshed/.test(b2)) fail('rename-refresh', 'held ' + JSON.stringify(held2) + ', then Cancel and the minute refresh ran: the bar says ' + JSON.stringify(b2));
      stats.renameRefresh = 1;
    }

    // ── Picking a row stops the song; Arrange board and the sidebar stop a TAB playing ──
    {
      await js(`document.querySelector('[data-ta-pick][data-id="ca-18"]').click()`); await sleep(150);
      await js(`document.querySelector('[data-ta-tab="preview"]').click()`); await sleep(60);
      // Clicking the row of the card already playing keeps its song; another row stops it.
      const r = await js(`(() => { document.querySelector('[data-ta-pane="preview"] .pc-play').click(); const on = pcState;
        document.querySelector('[data-ta-pick][data-id="ca-18"]').click(); const same = !!pcState && pcState === on;
        document.querySelector('[data-ta-pick][data-id="ca-17"]').click(); return { on: !!on, same, after: !!pcState }; })()`);
      if (!r.on) fail('audio:pick', 'the practice card ca-18 did not start its song');
      else {
        if (!r.same) fail('audio:pick', 'clicking ca-18\'s own row again stopped its song');
        if (r.after) fail('audio:pick', 'picking another row left ca-18\'s song playing');
      }
      const tabAct = await js(`(() => { for (const id of ['ca-46', ...[...document.querySelectorAll('[data-ta-pick]')].map(x => x.dataset.id)]) {
        const row = document.querySelector('[data-ta-pick][data-id="' + id + '"]'); if (!row) continue; row.click(); if (document.querySelector('[data-ta-pane="preview"] .play-seq-btn')) return id; } return null; })()`);
      if (!tabAct) fail('audio:tab', 'no activity on the stub board has a TAB player in its Preview');
      else {
        for (const [name, code] of [['Arrange board', `document.querySelector('[data-ta-board-open]').click()`], ['the sidebar (Skills grid)', `document.querySelector('#t-side [data-view="skills"]').click()`]]) {
          await js(`setTeacherView('activities')`); await sleep(400);
          await js(`(() => { document.querySelector('[data-ta-filter="all"]').click(); document.querySelector('[data-ta-pick][data-id="${tabAct}"]').click(); document.querySelector('[data-ta-tab="preview"]').click(); })()`); await sleep(100);
          await js(`document.querySelector('[data-ta-pane="preview"] .play-seq-btn').click()`); await sleep(400);
          const on = await js(`!!playSeqState`);
          await js(code); await sleep(300);
          const left = await js(`!!playSeqState`);
          if (!on) fail('audio:tab', tabAct + '\'s TAB did not start');
          else if (left) fail('audio:tab', tabAct + '\'s TAB kept playing after ' + name);
          await js(`typeof stopCardAudio === 'function' && stopCardAudio()`);
        }
        stats.audio = 3;
        // The same TAB on the detail screen, opened from a student's page (as a Blocked by row does): Back to the
        // student, the sidebar's Class activities and a tree row each stop it.
        const uid = await js(`allStudents[0].uid`);
        for (const [name, code] of [['Back to the student', `document.querySelector('[data-back-to-activities]').click()`], ['the sidebar\'s Class activities', `document.querySelector('#t-side [data-view="activities"]').click()`],
          ['a tree row', `document.querySelector('#t-side-tree [data-side-unit="1"]').click()`]]) {
          await js(`openStudentDetail(${JSON.stringify(uid)})`); await sleep(200);
          await js(`openActivityDetail(${JSON.stringify(tabAct)})`); await sleep(300);
          const scr = await js(`teacherActivityScreen()`);
          await js(`(() => { document.querySelector('[data-ta-tab="preview"]').click(); document.querySelector('[data-ta-pane="preview"] .play-seq-btn').click(); })()`); await sleep(400);
          const on = await js(`!!playSeqState`);
          await js(code); await sleep(300);
          const left = await js(`!!playSeqState`);
          if (scr !== 'detail' || !on) fail('audio:detail', tabAct + ' opened from a student: screen ' + scr + ', TAB playing ' + on);
          else if (left) fail('audio:detail', tabAct + '\'s TAB on the detail screen kept playing after ' + name);
          else stats.audio++;
          await js(`typeof stopCardAudio === 'function' && stopCardAudio()`);
        }
      }
      await js(`setTeacherView('activities')`); await sleep(400);
    }

    // ── Settings writes under P4, P7 and CAS with the song playing: the Preview is never rebuilt ──
    {
      const id = 'ca-18';
      const day = await js(`(() => { const d = new Date(); d.setDate(d.getDate() - 40); return dayStr(d); })()`);
      const S = `[data-ta-pane="settings"]`;
      const steps = [
        ['Who tick', '4', `(async () => { const d = document.querySelector('${S} details[data-board-who]'); if (!d) return false; d.open = true; await new Promise(r => setTimeout(r, 60)); const b = d.querySelector('[data-set-activity-student][data-uid="stub-uid-01"]'); b && b.click(); return !!b; })()`, `((__store.get('config/class').activityStudents || {})['${id}'] || {})['stub-uid-01'] === true`],
        ['Who untick', '7', `(async () => { const d = document.querySelector('${S} details[data-board-who]'); if (!d) return false; d.open = true; await new Promise(r => setTimeout(r, 60)); const b = d.querySelector('[data-set-activity-student][data-uid="stub-uid-01"]'); b && b.click(); return !!b; })()`, `!((__store.get('config/class').activityStudents || {})['${id}'] || {})['stub-uid-01']`],
        ['release date', 'CAS', `(() => { const b = document.querySelector('${S} [data-set-activity-date]'); if (!b) return false; b.value = '${day}'; b.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, `(__store.get('config/class').activityDates || {})['${id}'] === '${day}'`],
        ['Play Along now', '4', `(() => { const b = document.querySelector('${S} [data-set-activity-playalong][data-state="now"]'); b && b.click(); return !!b; })()`, `(__store.get('config/class').playAlongActivities || {})['${id}'] === true`],
        ['Play Along by date', '7', `(() => { const b = document.querySelector('${S} [data-set-activity-playalong][data-state="date"]'); b && b.click(); return !!b; })()`, `!(__store.get('config/class').playAlongActivities || {})['${id}']`],
        // Picked by the label the teacher reads, so an option whose value names another unit is caught.
        ['Move to Unit 3', 'CAS', `(() => { const b = document.querySelector('${S} [data-move-activity]'); if (!b) return false; const o = [...b.options].find(x => /^Unit 3\\b/.test(x.textContent)); if (!o) return false; b.value = o.value; b.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, `((__store.get('config/class').activityBoard || {})['${id}'] || {}).module === 3`],
        ['Move to Unit 2', '4', `(() => { const b = document.querySelector('${S} [data-move-activity]'); if (!b) return false; const o = [...b.options].find(x => /^Unit 2\\b/.test(x.textContent)); if (!o) return false; b.value = o.value; b.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, `((__store.get('config/class').activityBoard || {})['${id}'] || {}).module === 2`],
        ['Archive', '7', `(() => { const b = document.querySelector('${S} [data-set-activity-archived][data-state="archive"]'); b && b.click(); return !!b; })()`, `(__store.get('config/class').archivedActivities || {})['${id}'] === true`],
        ['Restore', 'CAS', `(() => { const b = document.querySelector('${S} [data-set-activity-archived][data-state="restore"]'); b && b.click(); return !!b; })()`, `!(__store.get('config/class').archivedActivities || {})['${id}']`],
        ['Delete', '4', `(() => { const b = document.querySelector('${S} [data-delete-activity]'); b && b.click(); return !!b; })()`, `(__store.get('config/class').deletedActivities || {})['${id}'] === true`],
        ['Restore after Delete', '7', `(() => { const b = document.querySelector('${S} [data-set-activity-archived][data-state="restore"]'); b && b.click(); return !!b; })()`, `!(__store.get('config/class').deletedActivities || {})['${id}']`],
      ];
      for (const [name, per, act, ok] of steps) {
        const n0 = pageErrors.length;
        await js(`teacherSetPeriodFilter(${JSON.stringify(per)})`); await sleep(250);
        const there = await js(`(() => { if (activityDetailId !== '${id}') { if (!document.querySelector('[data-ta-pick][data-id="${id}"]')) document.querySelector('[data-ta-filter="all"]').click(); const row = document.querySelector('[data-ta-pick][data-id="${id}"]'); if (!row) return 'no row for it in the list'; row.click(); }
          const tab = document.querySelector('[data-ta-tab="settings"]'); if (!tab) return 'no Settings tab'; tab.click(); return ''; })()`); await sleep(60);
        if (there) { fail('write:' + name, id + ': ' + there + ' (under ' + per + ', picked ' + await js(`activityDetailId`) + ', screen ' + await js(`teacherActivityScreen()`) + ')'); continue; }
        const ready = await js(`(() => { const play = document.querySelector('[data-ta-pane="preview"] .pc-play'); if (!pcState && play) play.click();
          window.__prevEl = document.querySelector('[data-ta-pane="preview"]').firstElementChild; window.__pc = pcState; return pcState ? '' : play ? 'its song did not start' : 'no Play button in its Preview (picked ' + activityDetailId + ')'; })()`);
        if (ready) { fail('write:' + name, id + ': ' + ready + ' (under ' + per + ')'); continue; }
        const found = await js(act);
        if (!found) { fail('write:' + name, 'no control under ' + per); continue; }
        await sleep(450);
        const r = await js(`({ ok: ${ok}, same: document.querySelector('[data-ta-pane="preview"]').firstElementChild === window.__prevEl, playing: !!pcState && pcState === window.__pc && pcState.root.isConnected,
          alerts: (window.__alerts || []).length, picked: activityDetailId })`);
        if (!r.ok) fail('write:' + name, 'config/class in the stub did not change (under ' + per + ')');
        if (!r.same) fail('write:' + name, 'the Preview pane was rebuilt under ' + per);
        if (!r.playing) fail('write:' + name, 'the song stopped under ' + per);
        if (r.picked !== id) fail('write:' + name, 'the pick moved to ' + r.picked);
        if (r.alerts) fail('write:' + name, 'an alert: ' + await js(`window.__alerts.join(' | ')`));
        const e = errsSince(n0); if (e.length) fail('write:' + name, 'page error: ' + e[0]);
        stats.periodWrites = (stats.periodWrites || 0) + 1;
      }
      await js(`typeof stopCardAudio === 'function' && stopCardAudio()`);
      await js(`teacherSetPeriodFilter('all')`); await sleep(300);
    }

    // ── Move to Songs from Settings: the split picks a card the list still holds ──
    {
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(80);
      await js(`(() => { document.querySelector('[data-ta-pick][data-id="ca-41"]').click(); document.querySelector('[data-ta-tab="settings"]').click(); })()`); await sleep(100);
      const moved = await js(`(() => { const b = document.querySelector('[data-ta-pane="settings"] [data-set-song-place][data-state="songs"]'); b && b.click(); return !!b; })()`);
      await sleep(500);
      const r = await js(`({ lib: (__store.get('config/class').songLibrary || {})['ca-41'], picked: activityDetailId, head: document.querySelector('[data-ta-head]')?.dataset.id,
        row: !!document.querySelector('[data-ta-pick][data-id="' + activityDetailId + '"].is-sel'), gone: !document.querySelector('[data-ta-pick][data-id="ca-41"]') })`);
      if (!moved) fail('to-songs', 'ca-41 has no Move to Songs in Settings');
      else if (r.lib !== true || !r.gone) fail('to-songs', 'Move to Songs did not take ca-41 off the list (' + JSON.stringify(r) + ')');
      else if (r.picked === 'ca-41' || !r.row || r.head !== r.picked) fail('to-songs', 'after Move to Songs the split shows ' + r.head + ', picked ' + r.picked + ', its row selected: ' + r.row);
      await js(`teacherSetSongPlace('ca-41', 'activities')`); await sleep(500);
      if (await js(`(__store.get('config/class').songLibrary || {})['ca-41'] === true`)) fail('to-songs', 'could not move ca-41 back');
    }

    // ── Another console archives a student: this console's next write, or Arrange board, shows it (under All and P4) ──
    for (const [per, via] of [['all', 'write'], ['4', 'write'], ['all', 'board'], ['4', 'board']]) {
      await js(`teacherSetPeriodFilter(${JSON.stringify(per)})`); await sleep(300);
      await js(`(() => { document.querySelector('[data-ta-filter="all"]').click(); document.querySelector('[data-ta-pick][data-id="ca-21"]').click(); document.querySelector('[data-ta-tab="settings"]').click(); })()`); await sleep(120);
      const uid = await js(`(() => { const a = CLASS_ACTIVITIES.find(x => x.id === 'ca-21'); const s = allStudents.find(x => x.uid !== 'stub-uid-05' && teacherStudentPeriod(x) === '4' && teacherActivityForStudent(a, x.uid, teacherClassConfig)); return s.uid; })()`);
      const t0 = await js(`document.querySelector('[data-ta-tab="students"]').innerText.trim()`);
      const archive = on => js(`(() => { const c = __store.get('config/class'); c.configVersion += 1; const a = Object.assign({}, c.archived); if (${on}) a[${JSON.stringify(uid)}] = true; else delete a[${JSON.stringify(uid)}]; c.archived = a; __store.set('config/class', c); })()`);
      const nudge = async () => {
        if (via === 'write') {
          const cur = await js(`(__store.get('config/class').optionalActivities || {})['ca-21'] === true ? 'required' : 'optional'`);
          await js(`document.querySelector('[data-ta-pane="settings"] [data-set-activity-optional][data-state="${cur}"]').click()`); await sleep(600);
        } else {
          // The board's own read, then Back to list (which paints from that copy without reading again).
          await js(`document.querySelector('[data-ta-board-open]').click()`);
          for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
          await sleep(200);
          await js(`document.querySelector('[data-ta-board-back]').click()`); await sleep(300);
          await js(`document.querySelector('[data-ta-pick][data-id="ca-21"]')?.click()`); await sleep(100);
        }
      };
      await archive(true); await nudge();
      const r = await js(`({ tab: document.querySelector('[data-ta-tab="students"]').innerText.trim(), listed: allStudents.some(s => s.uid === ${JSON.stringify(uid)}) })`);
      const tot = t => Number((/\/(\d+)/.exec(t) || [])[1]);
      if (r.listed || tot(r.tab) !== tot(t0) - 1) fail('two-consoles', `${per === 'all' ? 'All' : 'P' + per}, via ${via === 'write' ? "this console's write" : 'Arrange board'}: another console archived ${uid}; the tab went ${t0} -> ${r.tab}${r.listed ? ', still on the roster' : ''}`);
      await archive(false); await nudge();
      if (!(await js(`allStudents.some(s => s.uid === ${JSON.stringify(uid)})`))) fail('two-consoles', `${per}, via ${via}: ${uid} did not come back after the other console un-archived them`);
      stats.twoConsoles = (stats.twoConsoles || 0) + 1;
    }
    await js(`teacherSetPeriodFilter('all')`); await sleep(300);

    // ── Arrange board and back ──
    {
      const n0 = pageErrors.length;
      await js(`document.querySelector('[data-ta-board-open]').click()`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
      const r = await js(`({ board: !!document.querySelector('.t-board'), cards: document.querySelectorAll('.t-board [data-board-card]').length, back: !!document.querySelector('[data-ta-board-back]'),
        secs: [...document.querySelectorAll('.t-board-sechead')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()),
        opts: [...document.querySelectorAll('.t-board [data-move-activity] option')].slice(0, 4).map(o => o.textContent),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth })`);
      if (!r.board || r.cards < 20) fail('board', 'Arrange board showed ' + r.cards + ' cards');
      if (!r.back) fail('board', 'no Back to list button');
      if (r.secs.some(t => /Module/.test(t)) || !r.secs.some(t => /^Unit \d/.test(t))) fail('board', 'section headings: ' + JSON.stringify(r.secs));
      if (r.opts.some(t => /Module/.test(t))) fail('board', 'move-to options say Module: ' + JSON.stringify(r.opts));
      if (r.sideways > 0) fail('board', 'page scrolls sideways by ' + r.sideways + 'px');
      await shot('03-arrange-board-1366');
      await js(`document.querySelector('[data-ta-board-back]').click()`); await sleep(300);
      const b = await js(`({ list: !!document.querySelector('[data-ta-list]'), picked: activityDetailId, sel: document.querySelector('[data-ta-pick].is-sel')?.dataset.id })`);
      if (!b.list || b.sel !== b.picked) fail('board', 'Back to list did not return to the list with the picked activity (' + JSON.stringify(b) + ')');
      // A card's Preview button on the board opens it in the list — with its
      // row on screen, on whatever folds the walk so far has left.
      await js(`document.querySelector('[data-ta-filter="units"]').click()`); await sleep(80);
      await js(`document.querySelector('[data-ta-board-open]').click()`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
      await js(`document.querySelector('.t-board [data-open-activity][data-id="ca-13"]').click()`); await sleep(300);
      const c = await js(`({ list: !!document.querySelector('[data-ta-list]'), picked: activityDetailId, sel: document.querySelector('[data-ta-pick].is-sel')?.dataset.id || null })`);
      if (!c.list || c.picked !== 'ca-13') fail('board', 'Preview on the board did not open ca-13 in the list (' + JSON.stringify(c) + ')');
      if (c.sel !== 'ca-13') fail('board', 'Preview on the board opened ca-13, but its row is not on screen in the list (selected row: ' + c.sel + ')');
      const e = errsSince(n0); if (e.length) fail('board', 'page error: ' + e[0]);
      stats.board++;
    }

    // ── The 2026-12-21 UI review's Batch C: a whole period ticked at once, Settings in three groups, lighter board cards ──
    {
      const n0 = pageErrors.length, id = 'ca-46', S = '[data-ta-pane="settings"]';
      await size(1366, 657);
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(100);
      await js(`(() => { document.querySelector('[data-ta-pick][data-id="${id}"]').click(); document.querySelector('[data-ta-tab="settings"]').click(); })()`); await sleep(200);
      const set = await js(`(() => { const p = document.querySelector('${S}'); return { heads: [...p.querySelectorAll('.ta-set-head')].map(h => h.textContent), lbls: [...p.querySelectorAll('.ta-set-lbl')].map(h => h.textContent),
        notes: p.querySelectorAll('.ta-set-note').length, help: p.querySelector('[data-ta-set-help]')?.open, h: Math.round(p.getBoundingClientRect().height) }; })()`);
      if (JSON.stringify(set.heads) !== '["Release","Who and where","Name and retire"]') fail('settings-groups', 'the groups are ' + JSON.stringify(set.heads));
      if (JSON.stringify(set.lbls) !== '["Release date","Students see it","Sign-in gate","Who","Unit","Name","Retire"]') fail('settings-groups', 'the rows are ' + JSON.stringify(set.lbls));
      if (set.notes || set.help !== false) fail('settings-groups', set.notes + ' notes under the rows and the help fold open=' + set.help + ', want none and shut');
      if (set.h > 440) fail('settings-groups', id + '\'s Settings are ' + set.h + 'px tall, want 440 or less at 1366');
      await shot('batchc-1-settings-1366x657');
      // The help fold stays open through a write's repaint.
      await js(`document.querySelector('${S} [data-ta-set-help] summary').click()`); await sleep(100);
      await js(`document.querySelector('${S} [data-set-activity-optional][data-state="optional"]').click()`); await sleep(400);
      if (!(await js(`document.querySelector('${S} [data-ta-set-help]').open`))) fail('settings-groups', 'a write shut the help fold');
      await js(`document.querySelector('${S} [data-set-activity-optional][data-state="required"]').click()`); await sleep(400);
      await js(`document.querySelector('${S} [data-ta-set-help] summary').click()`); await sleep(100);
      // The Who list, against the stub's own roster: each period's count and button, one press for the period, its undo, no scroller of its own.
      const want = await js(`(() => { const cfg = __store.get('config/class'), by = {}; [...__store.keys()].filter(k => k.startsWith('progress/')).map(k => __store.get(k)).filter(st => !(cfg.archived || {})[st.uid])
        .forEach(st => { const p = (cfg.periodOverrides || {})[st.uid] || st.period || ''; (by[p] = by[p] || []).push(st.uid); }); return by; })()`);
      const stored = () => js(`Object.keys((__store.get('config/class').activityStudents || {})['${id}'] || {}).sort()`);
      const before = await js(`(__store.get('config/class').activityStudents || {})['${id}'] || null`);
      if (before) fail('who-period', id + ' already has a Who list in the stub');
      await js(`(() => { const d = document.querySelector('${S} details[data-board-who]'); d.open = true; })()`); await sleep(150);
      const groups = () => js(`[...document.querySelectorAll('${S} [data-who-group]')].map(g => ({ n: g.querySelectorAll('[data-set-activity-student]').length, on: g.querySelectorAll('[data-set-activity-student]:checked').length, count: g.querySelector('.t-who-n').textContent, btn: g.querySelector('[data-who-period]').textContent }))`);
      const g0 = await groups();
      for (const [i, p] of ['4', '7', 'CAS'].entries()) {
        const n = (want[p] || []).length, name = p === 'CAS' ? 'CAS' : 'P' + p, g = g0[i] || {};
        if (g.n !== n || g.count !== `0 of ${n} ticked` || g.btn !== 'Tick all ' + name) fail('who-period', name + ' reads ' + JSON.stringify(g) + ', the stub has ' + n);
      }
      if (!(await js(`document.querySelector('${S} [data-activity-whole-class]').disabled`))) fail('who-period', 'Back to whole class can be pressed with nobody ticked');
      const inner = await js(`(() => { const b = document.querySelector('${S} .t-who-body'); return b.scrollHeight - b.clientHeight; })()`);
      if (inner > 1) fail('who-period', 'the Who list scrolls inside itself (' + inner + 'px)');
      await js(`document.querySelector('${S} details[data-board-who]').scrollIntoView({ block: 'center' })`); await sleep(80);
      await shot('batchc-2-who-1366x657');
      // The first tick moves nothing: the same box is under the pointer after it.
      const boxY = () => js(`Math.round(document.querySelector('${S} [data-set-activity-student][data-uid="${want['7'][0]}"]').getBoundingClientRect().top)`);
      const y0 = await boxY();
      await js(`document.querySelector('${S} [data-set-activity-student][data-uid="${want['7'][0]}"]').click()`); await sleep(400);
      const y1 = await boxY();
      if (Math.abs(y1 - y0) > 2) fail('who-period', 'the first tick moved the list by ' + (y1 - y0) + 'px under the pointer');
      const press = async name => { const ok = await js(`(() => { const b = [...document.querySelectorAll('${S} [data-who-period]')].find(x => x.textContent === ${JSON.stringify(name)}); if (!b) return false; b.click(); return true; })()`); if (!ok) fail('who-period', 'no button ' + name); await sleep(450); };
      const v0 = await js(`__store.get('config/class').configVersion`);
      await press('Tick all P4');
      const st1 = await stored(), v1 = await js(`__store.get('config/class').configVersion`);
      if (JSON.stringify(st1) !== JSON.stringify([...want['4'], want['7'][0]].sort())) fail('who-period', 'Tick all P4 left ' + st1.length + ' students ticked, want P4\'s ' + want['4'].length + ' and the one from P7');
      if (v1 !== v0 + 1) fail('who-period', 'Tick all P4 took ' + (v1 - v0) + ' writes, want 1');
      const g1 = await groups();
      if (g1[0].btn !== 'Untick all P4' || g1[1].btn !== 'Tick all P7' || g1[1].count !== `1 of ${want['7'].length} ticked`) fail('who-period', 'after Tick all P4 the headings read ' + JSON.stringify(g1.slice(0, 2)));
      if (await js(`document.querySelector('${S} [data-activity-whole-class]').disabled`)) fail('who-period', 'Back to whole class is off with students ticked');
      const tab = await js(`document.querySelector('[data-ta-tab="students"]').innerText.trim()`);
      if (!tab.endsWith('/' + (want['4'].length + 1))) fail('who-period', 'the Students tab reads ' + tab + ', want it out of ' + (want['4'].length + 1));
      await shot('batchc-3-who-p4-ticked-1366x657');
      await press('Untick all P4');
      const st2 = await stored(); if (JSON.stringify(st2) !== JSON.stringify([want['7'][0]])) fail('who-period', 'Untick all P4 left ' + JSON.stringify(st2));
      await js(`document.querySelector('${S} [data-activity-whole-class]').click()`); await sleep(400);
      if (await js(`!!(__store.get('config/class').activityStudents || {})['${id}']`)) fail('who-period', 'Back to whole class left a Who list');
      await js(`(() => { const d = document.querySelector('${S} details[data-board-who]'); d.open = false; })()`); await sleep(80);
      // The board: a Built card shows Assign to… and Preview; the rest is behind its menu, shut until pressed.
      await js(`document.querySelector('[data-ta-board-open]').click()`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
      await js(`scrollTo(0, 0)`); await sleep(80);
      const seen = `const vis = e => !!e.getClientRects().length; const txt = c => [...c.querySelectorAll('button, select')].filter(vis).map(b => b.tagName === 'SELECT' ? b.options[0].textContent : b.textContent.trim());`;
      const cards = await js(`(() => { ${seen} const cs = [...document.querySelectorAll('[data-board-built] [data-board-card]:not(.t-board-retired)')]; const odd = cs.filter(c => txt(c).join() !== 'Assign to…,Preview,\u22EF');
        return { n: cs.length, odd: odd.slice(0, 3).map(c => c.dataset.id + ': ' + txt(c).join()), top: Math.round(document.querySelector('.t-board').getBoundingClientRect().top), spill: cs.filter(c => { const m = c.querySelector('.t-board-main'); return m.scrollWidth > m.clientWidth + 1; }).length }; })()`);
      if (cards.n < 10 || cards.odd.length) fail('board-cards', cards.n + ' Built cards; not just Assign to…, Preview and the menu: ' + cards.odd.join(' | '));
      if (cards.spill) fail('board-cards', cards.spill + ' Built cards spill their buttons sideways');
      if (cards.top > 260) fail('board-cards', 'the columns start at ' + cards.top + 'px, want 260 or less');
      await shot('batchc-4-board-1366x657');
      const cid = await js(`document.querySelector('[data-board-built] [data-board-card]:not(.t-board-retired)').dataset.id`);
      const C = `[data-board-built] [data-board-card][data-id="${cid}"]`;
      await js(`document.querySelector('${C} [data-board-edit]').click()`); await sleep(80);
      const menu = await js(`(() => { ${seen} return { t: txt(document.querySelector('${C} [data-board-fold-body]')), exp: document.querySelector('${C} [data-board-edit]').getAttribute('aria-expanded') }; })()`);
      if (menu.t.join() !== 'Rename,Copy link,Archive,Delete' && menu.t.join() !== 'Rename,Copy link,Move to Songs,Archive,Delete') fail('board-cards', cid + '\'s menu holds ' + menu.t.join());
      if (menu.exp !== 'true') fail('board-cards', 'the open menu reads aria-expanded=' + menu.exp);
      await shot('batchc-5-board-menu-1366x657');
      await js(`document.querySelector('${C} [data-rename-activity]').click()`); await sleep(300);
      if (!(await js(`document.activeElement === document.querySelector('${C} .t-act-title-edit')`))) fail('board-cards', 'Rename in the menu did not open the name box with the cursor in it');
      if (await js(`!!document.querySelector('${C} [data-rename-activity]')`)) fail('board-cards', 'the menu still offers Rename while the name box is open (a press would wipe what was typed)');
      await js(`document.querySelector('${C} [data-rename-cancel]').click()`); await sleep(300);
      await js(`document.querySelector('${C} [data-set-activity-archived][data-state="archive"]').click()`); await sleep(500);
      const arch = await js(`(() => { const c = document.querySelector('${C}.t-board-retired'); if (!c) return null; c.closest('details').open = true; ${seen} return txt(c); })()`);
      if (!arch || arch.join() !== 'Restore,Preview,\u22EF') fail('board-cards', cid + ' after Archive shows ' + JSON.stringify(arch) + ', want Restore, Preview and a shut menu');
      await js(`document.querySelector('${C} [data-set-activity-archived][data-state="restore"]').click()`); await sleep(500);
      // An assigned card: its Edit fold holds Rename and Copy link, neither is on the closed card.
      const as = await js(`(() => { ${seen} const c = document.querySelector('.t-board-assigned [data-board-card]'); const shut = txt(c); c.querySelector('[data-board-edit]').click(); const open = txt(c); c.querySelector('[data-board-edit]').click(); return { shut, open }; })()`);
      if (/Rename|Copy link/.test(as.shut.join()) || !as.open.includes('Rename') || !as.open.includes('Copy link')) fail('board-cards', 'an assigned card: shut ' + as.shut.join() + ' / open ' + as.open.join());
      await js(`document.querySelector('[data-ta-board-back]').click()`); await sleep(300);
      const e = errsSince(n0); if (e.length) fail('batch-c', 'page error: ' + e[0]);
      stats.batchC = cards.n;
      await size(1366, 768); await sleep(100);
    }

    // ── Opened from elsewhere: Back returns there, and the list keeps its pick ──
    {
      const n0 = pageErrors.length;
      const LIST_PICK = 'ca-19';
      const pickIs = async (where) => {
        await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(400);
        const p = await js(`({ picked: activityDetailId, sel: document.querySelector('[data-ta-pick].is-sel')?.dataset.id || null })`);
        if (p.picked !== LIST_PICK || p.sel !== LIST_PICK) fail('list-pick', 'after ' + where + ' and back to Class activities the list picks ' + JSON.stringify(p) + ', not ' + LIST_PICK);
        else stats.listPicks = (stats.listPicks || 0) + 1;
      };
      await js(`setTeacherView('activities')`); await sleep(400);
      await js(`(() => { document.querySelector('[data-ta-filter="all"]').click(); document.querySelector('[data-ta-pick][data-id="${LIST_PICK}"]').click(); })()`); await sleep(150);
      await js(`document.querySelector('#t-side [data-view="songs"]').click()`); await sleep(300);
      await pickIs('the Songs tab');
      // A student named with markup: the Back label shows the name as text.
      const uid = await js(`(() => { const has = x => x && teacherBlockersFor(x, teacherClassConfig).length; const by = u => allStudents.find(x => x.uid === u);
        const s = [by('stub-uid-03'), by('stub-uid-14')].find(has) || allStudents.find(has); return s ? s.uid : null; })()`);
      if (!uid) fail('from-student', 'no stub student has a blocker');
      else {
        await js(`openStudentDetail(${JSON.stringify(uid)})`); await sleep(200);
        const opened = await js(`(() => { const r = document.querySelector('#t-grid-container [data-open-activity]'); if (!r) return null; r.click(); return r.dataset.id; })()`);
        await sleep(250);
        const r = await js(`({ screen: teacherActivityScreen(), tabs: document.querySelectorAll('[data-ta-tab]').length, back: (document.querySelector('[data-back-to-activities]') || {}).innerText || '', cur: document.querySelector('#t-side [aria-current="page"]')?.dataset.view,
          name: allStudentsRaw.find(s => s.uid === ${JSON.stringify(uid)}).name, injected: document.querySelectorAll('img[src="x"]').length })`);
        if (!opened || r.screen !== 'detail' || r.tabs !== 3) fail('from-student', 'Blocked by row opened ' + JSON.stringify(r));
        if (r.cur !== 'students') fail('from-student', 'sidebar marks ' + r.cur);
        if (!r.back.endsWith('Back to ' + r.name) || r.injected) fail('from-student', 'the Back label reads ' + JSON.stringify(r.back) + ' for the student ' + JSON.stringify(r.name) + (r.injected ? ' (' + r.injected + ' injected <img>)' : ''));
        if (!/^stub-uid-(03|14)$/.test(uid)) fail('from-student', 'neither student named with markup has a blocker — the Back label is not tested with one');
        await js(`document.querySelector('[data-back-to-activities]').click()`); await sleep(200);
        const back = await js(`({ view: teacherView, uid: studentDetailUid })`);
        if (back.view !== 'students' || back.uid !== uid) fail('from-student', 'Back went to ' + JSON.stringify(back));
        else stats.backs++;
        await pickIs('a Blocked by row and Back');
      }
      await js(`setTeacherView('songs')`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('#t-grid-container [data-open-activity]')`)) break; }
      const sid = await js(`(() => { const r = document.querySelector('#t-grid-container [data-open-activity]'); if (!r) return null; r.click(); return r.dataset.id; })()`);
      await sleep(250);
      const r = await js(`({ screen: teacherActivityScreen(), tabs: document.querySelectorAll('[data-ta-tab]').length, cur: document.querySelector('#t-side [aria-current="page"]')?.dataset.view })`);
      if (!sid || r.screen !== 'detail' || r.tabs !== 3 || r.cur !== 'songs') fail('from-songs', 'a Songs row opened ' + JSON.stringify(r));
      await js(`document.querySelector('[data-back-to-activities]').click()`); await sleep(300);
      const back = await js(`teacherView`);
      if (back !== 'songs') fail('from-songs', 'Back went to ' + back); else stats.backs++;
      await pickIs('a Songs row and Back');
      const e = errsSince(n0); if (e.length) fail('from-elsewhere', 'page error: ' + e[0]);
    }

    await xss('after the writes, the board and the Back labels');

    // ── The units tree under Class activities (2026-11-09) ──
    {
      const n0 = pageErrors.length;
      const treeState = () => js(`(() => { const t = document.getElementById('t-side-tree'), f = document.querySelector('#t-side [data-side-fold]');
        return { hidden: t.hidden, height: Math.round(t.getBoundingClientRect().height), exp: f.getAttribute('aria-expanded'), label: f.getAttribute('aria-label'),
          stored: (() => { try { return localStorage.getItem('teacherSideTree'); } catch (e) { return 'ERR'; } })(),
          rows: [...t.querySelectorAll('[data-side-unit]')].map(b => ({ key: b.dataset.sideUnit, n: Number(b.querySelector('.t-side-sub-n').textContent), on: b.classList.contains('on'),
            cur: b.getAttribute('aria-current'), text: b.innerText.replace(/\\s+/g, ' ').trim() })),
          page: [...document.querySelectorAll('#t-side [aria-current="page"]')].map(b => b.dataset.view) }; })()`);
      const listState = () => js(`(() => { const body = document.querySelector('[data-ta-list-body]'); if (!body) return null;
        const heads = [...body.querySelectorAll('[data-ta-unit]')].map(h => ({ key: h.dataset.taUnit, open: h.getAttribute('aria-expanded') === 'true', n: Number(h.querySelector('.ta-unit-count').textContent) }));
        const bt = body.getBoundingClientRect().top;
        return { view: teacherView, screen: teacherActivityScreen(), filter: activityListFilter, query: activityListQuery, input: document.querySelector('[data-ta-search]').value,
          heads, open: heads.filter(h => h.open).map(h => h.key), scrollTop: Math.round(body.scrollTop),
          offsets: Object.fromEntries(heads.map(h => [h.key, Math.round(body.querySelector('[data-ta-unit="' + h.key + '"]').getBoundingClientRect().top - bt)])),
          atEnd: body.scrollTop + body.clientHeight >= body.scrollHeight - 2, board: !!document.querySelector('.t-board') }; })()`);
      // The board's own numbers, worked out from the stub's board entries and nothing the list or the tree computes.
      const expected = await js(`(() => { const cfg = teacherClassConfig, board = cfg.activityBoard || {}, by = {}; let all = 0;
        CLASS_ACTIVITIES.filter(a => !caIsLibraryCard(a, cfg.songLibrary || {}) && !caIsTeacherSong(a, cfg.classSongs || {})).forEach(a => {
          const e = board[a.id], k = e ? String(Number(e.module) || 0) : 'built'; by[k] = (by[k] || 0) + 1; all++; });
        return { by, all }; })()`);
      const sum = t => t.rows.reduce((x, r) => x + r.n, 0);
      const countOf = (t, k) => (t.rows.find(r => r.key === k) || {}).n;
      const litKeys = t => JSON.stringify(t.rows.filter(r => r.on).map(r => r.key));
      const sameAsList = (step, t, L) => {
        for (const r of t.rows) { const h = L.heads.find(x => x.key === r.key); if (!h || h.n !== r.n) fail(step, `tree row ${r.key} says ${r.n}, the list heading says ${h ? h.n : 'nothing'}`); }
        if (L.heads.length !== t.rows.length) fail(step, `the tree has ${t.rows.length} rows, the list ${L.heads.length} headings`);
      };

      // Default: open, Built first, then the units newest first, then Unsorted; counts are the board's and the list's.
      await js(`setTeacherView('activities')`); await sleep(500);
      // Earlier blocks leave the list on another filter or a search: compare against the Units screen with nothing typed.
      await js(`(() => { const s = document.querySelector('[data-ta-search]'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-ta-filter="units"]').click(); })()`); await sleep(200);
      let t = await treeState(), L = await listState();
      const wantKeys = ['built', ...Object.keys(expected.by).filter(k => k !== 'built' && k !== '0').sort((a, b) => Number(b) - Number(a)), ...(expected.by['0'] ? ['0'] : [])];
      if (t.hidden || t.exp !== 'true' || t.height <= 0) fail('tree:default', 'the tree is not open by default: ' + JSON.stringify({ hidden: t.hidden, exp: t.exp, height: t.height }));
      if (JSON.stringify(t.rows.map(r => r.key)) !== JSON.stringify(wantKeys)) fail('tree:default', 'rows are ' + JSON.stringify(t.rows.map(r => r.key)) + ', expected ' + JSON.stringify(wantKeys));
      for (const r of t.rows) if (r.n !== expected.by[r.key]) fail('tree:counts', `row ${r.key} says ${r.n}, the board has ${expected.by[r.key]}`);
      if (sum(t) !== expected.all) fail('tree:counts', `the rows add up to ${sum(t)}, the board holds ${expected.all} cards`);
      if (!/^Built, not assigned/.test((t.rows[0] || {}).text || '') || t.rows.some(r => /Module/.test(r.text)) || t.rows.slice(1).some(r => !/^(Unit \d|Unsorted)/.test(r.text))) fail('tree:labels', JSON.stringify(t.rows.map(r => r.text)));
      if (JSON.stringify(t.page) !== '["activities"]') fail('tree:default', 'current page items ' + JSON.stringify(t.page));
      sameAsList('tree:default', t, L);
      stats.tree = { rows: t.rows.length, cards: expected.all, clicks: 0, repaints: 0, reloads: 0 };

      // From another page: since 2026-12-20 the tree and its arrow are Class activities' alone (the rail has to fit 1366x657), so Songs shows no tree;
      // Class activities brings it back, and Built opens the list on Built alone, scrolled to it.
      await js(`setTeacherView('songs')`); await sleep(500);
      const tSongs = await treeState();
      if (tSongs.height !== 0) fail('tree:songs', 'the units tree shows on Songs (height ' + tSongs.height + '); it belongs to Class activities alone');
      await js(`document.querySelector('#t-side [data-view="activities"]').click()`); await sleep(500);
      await js(`document.querySelector('#t-side-tree [data-side-unit="built"]').click()`); await sleep(500);
      L = await listState(); t = await treeState(); stats.tree.clicks++;
      if (!L || L.view !== 'activities' || L.screen !== 'split' || L.filter !== 'units') fail('tree:built', 'after the click: ' + JSON.stringify(L && { view: L.view, screen: L.screen, filter: L.filter }));
      else {
        if (L.query !== '' || L.input !== '') fail('tree:built', 'the search was not cleared: ' + JSON.stringify([L.query, L.input]));
        if (JSON.stringify(L.open) !== '["built"]') fail('tree:built', 'open units are ' + JSON.stringify(L.open) + ', expected only built');
        if (L.scrollTop <= 0 || !(L.offsets.built <= 2 || L.atEnd)) fail('tree:built', 'the list is not scrolled to Built: scrollTop ' + L.scrollTop + ', heading at ' + L.offsets.built + ', at end ' + L.atEnd);
      }
      if (litKeys(t) !== '["built"]' || t.rows.filter(r => r.cur === 'true').length !== 1) fail('tree:built', 'lit rows ' + litKeys(t));
      if (JSON.stringify(t.page) !== '["activities"]') fail('tree:built', 'current page items ' + JSON.stringify(t.page));
      await shot('15-tree-built-1366');

      // On the list with a search typed and another filter on: a unit row clears both and leaves the Preview alone.
      await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(100);
      await js(`(() => { const s = document.querySelector('[data-ta-search]'); s.value = 'chord'; s.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(150);
      const pre = await js(`({ rows: document.querySelectorAll('[data-ta-list-body] [data-ta-pick]').length, q: activityListQuery, f: activityListFilter })`);
      if (pre.f !== 'all' || pre.q !== 'chord' || !pre.rows) fail('tree:unit-2', 'the setup failed: ' + JSON.stringify(pre));
      await js(`window.__prevEl = document.querySelector('[data-ta-pane="preview"]').firstElementChild; window.__prevList = document.querySelector('[data-ta-list]'); window.__prevId = activityDetailId`);
      await js(`document.querySelector('#t-side-tree [data-side-unit="2"]').click()`); await sleep(300);
      L = await listState(); t = await treeState(); stats.tree.clicks++;
      const kept = await js(`({ preview: document.querySelector('[data-ta-pane="preview"]').firstElementChild === window.__prevEl, list: document.querySelector('[data-ta-list]') === window.__prevList, id: activityDetailId === window.__prevId })`);
      if (L.filter !== 'units' || L.query !== '' || L.input !== '' || JSON.stringify(L.open) !== '["2"]') fail('tree:unit-2', 'filter ' + L.filter + ', search ' + JSON.stringify([L.query, L.input]) + ', open ' + JSON.stringify(L.open));
      if (!kept.preview || !kept.list || !kept.id) fail('tree:unit-2', 'the click rebuilt something it should not have: ' + JSON.stringify(kept));
      if (litKeys(t) !== '["2"]') fail('tree:unit-2', 'lit rows ' + litKeys(t));

      // From Arrange board: the tree is still drawn there, and a unit row returns to the list on that unit.
      await js(`document.querySelector('[data-ta-board-open]').click()`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
      const tBoard = await treeState();
      if (JSON.stringify(tBoard.rows.map(r => [r.key, r.n])) !== JSON.stringify(t.rows.map(r => [r.key, r.n])) || litKeys(tBoard) !== '[]') fail('tree:board', 'the tree on the board: ' + JSON.stringify(tBoard.rows.map(r => r.key + ':' + r.n + (r.on ? '*' : ''))));
      await js(`document.querySelector('#t-side-tree [data-side-unit="1"]').click()`); await sleep(500);
      L = await listState(); t = await treeState(); stats.tree.clicks++;
      if (!L || L.board || L.screen !== 'split' || L.filter !== 'units' || JSON.stringify(L.open) !== '["1"]') fail('tree:board', 'after the click: ' + JSON.stringify(L && { board: L.board, screen: L.screen, filter: L.filter, open: L.open }));
      if (litKeys(t) !== '["1"]') fail('tree:board', 'lit rows ' + litKeys(t));

      // Counts follow a write: assign a Built card to Unit 4 and send it back, then move a song to the Songs page and back.
      const before = await treeState();
      const cardId = await js(`teacherActivityListModel(teacherClassConfig).groups.find(g => g.key === 'built').ids.find(i => !teacherActivityRetired(i, teacherClassConfig))`);
      if (!cardId) fail('tree:assign', 'the stub has no live Built card');
      else {
        await js(`teacherMoveActivity(${JSON.stringify(cardId)}, 4, null)`); await sleep(700);
        const mid = await treeState(); L = await listState(); stats.tree.repaints++;
        if (countOf(mid, 'built') !== countOf(before, 'built') - 1 || countOf(mid, '4') !== countOf(before, '4') + 1) fail('tree:assign', `Built ${countOf(before, 'built')} -> ${countOf(mid, 'built')}, Unit 4 ${countOf(before, '4')} -> ${countOf(mid, '4')}`);
        sameAsList('tree:assign', mid, L);
        await js(`teacherUnassignActivity(${JSON.stringify(cardId)})`); await sleep(700);
        const end = await treeState(); L = await listState(); stats.tree.repaints++;
        if (JSON.stringify(end.rows.map(r => [r.key, r.n])) !== JSON.stringify(before.rows.map(r => [r.key, r.n]))) fail('tree:unassign', 'counts after Un-assign ' + JSON.stringify(end.rows.map(r => r.key + ':' + r.n)) + ', before ' + JSON.stringify(before.rows.map(r => r.key + ':' + r.n)));
        sameAsList('tree:unassign', end, L);
      }
      const songId = await js(`(() => { const cfg = teacherClassConfig; const a = CLASS_ACTIVITIES.find(x => caIsSongCard(x) && !caIsLibraryCard(x, cfg.songLibrary || {}) && !caIsTeacherSong(x, cfg.classSongs || {})); return a ? a.id : null; })()`);
      if (!songId) fail('tree:song', 'the stub has no song card on the board');
      else {
        const s0 = await treeState();
        await js(`setTeacherView('songs')`); await sleep(500);
        await js(`teacherSetSongPlace(${JSON.stringify(songId)}, 'songs')`); await sleep(700);
        const s1 = await treeState(); stats.tree.repaints++;
        if (sum(s1) !== sum(s0) - 1) fail('tree:song', `moving a song to the Songs page left the rows adding up to ${sum(s1)}, was ${sum(s0)}`);
        await js(`teacherSetSongPlace(${JSON.stringify(songId)}, 'activities')`); await sleep(700);
        const s2 = await treeState(); stats.tree.repaints++;
        if (JSON.stringify(s2.rows.map(r => [r.key, r.n])) === JSON.stringify(s1.rows.map(r => [r.key, r.n])) || sum(s2) !== sum(s0)) fail('tree:song', `moving it back left ${sum(s2)} cards, was ${sum(s0)}`);
        await js(`setTeacherView('activities')`); await sleep(400);
      }

      // Fold: the arrow hides the tree, the choice survives a reload, and so does opening it again.
      await js(`document.querySelector('#t-side [data-side-fold]').click()`); await sleep(100);
      t = await treeState();
      if (!t.hidden || t.exp !== 'false' || t.label !== 'Show units' || t.stored !== '0' || t.height !== 0) fail('tree:fold', 'after folding: ' + JSON.stringify({ hidden: t.hidden, exp: t.exp, label: t.label, stored: t.stored, height: t.height }));
      await shot('16-tree-folded-1366');
      await bootConsole(); await sleep(400); stats.tree.reloads++;
      t = await treeState();
      if (!t.hidden || t.exp !== 'false' || t.height !== 0) fail('tree:fold-reload', 'after a reload the tree is ' + JSON.stringify({ hidden: t.hidden, exp: t.exp, height: t.height }) + ', expected still folded');
      await js(`document.querySelector('#t-side [data-side-fold]').click()`); await sleep(100);
      t = await treeState();
      if (t.hidden || t.exp !== 'true' || t.label !== 'Hide units' || t.stored !== '1' || t.height <= 0) fail('tree:unfold', 'after opening: ' + JSON.stringify({ hidden: t.hidden, exp: t.exp, label: t.label, stored: t.stored, height: t.height }));
      await bootConsole(); await sleep(400); stats.tree.reloads++;
      t = await treeState();
      if (t.hidden || t.exp !== 'true' || t.rows.length !== wantKeys.length) fail('tree:unfold-reload', 'after a reload the tree is ' + JSON.stringify({ hidden: t.hidden, exp: t.exp, rows: t.rows.length }) + ', expected open with ' + wantKeys.length + ' rows');
      const e = errsSince(n0); if (e.length) fail('tree', 'page error: ' + e[0]);
    }

    // ── The tree's Built row, then a card picked in another unit from Arrange board: they do not fight ──
    {
      const n0 = pageErrors.length;
      const state = `(() => { const heads = [...document.querySelectorAll('[data-ta-list-body] [data-ta-unit]')].map(h => ({ key: h.dataset.taUnit, open: h.getAttribute('aria-expanded') === 'true',
          rows: h.closest('.ta-unit').querySelectorAll('[data-ta-pick]').length }));
        return { open: heads.filter(h => h.open).map(h => h.key), rows: Object.fromEntries(heads.map(h => [h.key, h.rows])), sel: document.querySelector('[data-ta-pick].is-sel')?.dataset.id || null,
          lit: [...document.querySelectorAll('#t-side-tree [data-side-unit].on')].map(b => b.dataset.sideUnit), picked: activityDetailId }; })()`;
      await js(`setTeacherView('activities')`); await sleep(400);
      // A card picked under All in a unit the Units list has shut (Unit 1, folded by the tree clicks above): back on
      // Units, its unit is open, and with two units open the tree lights the picked card's.
      await js(`(() => { document.querySelector('[data-ta-filter="all"]').click(); document.querySelector('[data-ta-pick][data-id="ca-6"]').click(); document.querySelector('[data-ta-filter="units"]').click(); })()`); await sleep(200);
      const p = await js(state);
      if (p.sel !== 'ca-6' || !p.open.includes('1')) fail('tree+pick', 'ca-6 picked under All, then Units: ' + JSON.stringify({ open: p.open, sel: p.sel }) + ', expected Unit 1 open with ca-6 selected');
      if (p.open.length < 2 || JSON.stringify(p.lit) !== '["1"]') fail('tree+pick', 'with units ' + JSON.stringify(p.open) + ' open and ca-6 (Unit 1) picked, the tree lights ' + JSON.stringify(p.lit) + ', expected ["1"] (and two units open to test it)');
      // A row click in the other open unit moves the lit row with it (nothing else repaints the tree).
      const other = p.open.find(k => k !== '1');
      const oid = other && await js(`document.querySelector('[data-ta-list-body] .ta-unit[data-unit="${other}"] [data-ta-pick]')?.dataset.id || null`);
      if (!oid) fail('tree+pick', 'no row in the other open unit ' + other);
      else {
        await js(`document.querySelector('[data-ta-pick][data-id="${oid}"]').click()`); await sleep(150);
        const p2 = await js(state);
        if (JSON.stringify(p2.lit) !== JSON.stringify([other])) fail('tree+pick', 'picked ' + oid + ' in Unit ' + other + ' with ' + JSON.stringify(p2.open) + ' open: the tree lights ' + JSON.stringify(p2.lit));
      }
      // The newest choice wins: the tree's Built row, then a pick under All in Unit 3, then Units.
      await js(`document.querySelector('#t-side-tree [data-side-unit="built"]').click()`); await sleep(300);
      await js(`(() => { document.querySelector('[data-ta-filter="all"]').click(); document.querySelector('[data-ta-pick][data-id="ca-24"]').click(); document.querySelector('[data-ta-filter="units"]').click(); })()`); await sleep(200);
      const q = await js(state);
      if (q.sel !== 'ca-24' || !q.open.includes('3') || JSON.stringify(q.lit) !== '["3"]') fail('tree+pick', 'tree Built, then ca-24 (Unit 3) picked under All, then Units: ' + JSON.stringify({ open: q.open, sel: q.sel, lit: q.lit }) + ', expected Unit 3 open, ca-24 selected, the Unit 3 row lit');
      await js(`document.querySelector('#t-side-tree [data-side-unit="built"]').click()`); await sleep(400);
      const a = await js(state);
      if (JSON.stringify(a.open) !== '["built"]' || !a.rows.built || JSON.stringify(a.lit) !== '["built"]') fail('tree+pick', 'the tree\'s Built row shows units ' + JSON.stringify(a.open) + ' (' + a.rows.built + ' Built rows), lit ' + JSON.stringify(a.lit));
      // A repaint (the minute refresh) keeps the tree's choice: the pick's unit rule never reopens over it.
      await js(`(async () => { teacherStudentsAt -= 70000; await teacherRefreshStudents(); })()`); await sleep(300);
      const a2 = await js(state);
      if (JSON.stringify(a2.open) !== '["built"]') fail('tree+pick', 'after a refresh the list shows ' + JSON.stringify(a2.open) + ', not the Built list the tree picked');
      await js(`document.querySelector('[data-ta-board-open]').click()`);
      for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board')`)) break; }
      await js(`document.querySelector('.t-board [data-open-activity][data-id="ca-13"]').click()`); await sleep(400);
      const b = await js(state);
      if (b.picked !== 'ca-13' || b.sel !== 'ca-13' || JSON.stringify(b.open) !== '["2"]' || JSON.stringify(b.lit) !== '["2"]')
        fail('tree+pick', 'after the Built row, Preview on ca-13 (Unit 2) from the board: ' + JSON.stringify({ open: b.open, sel: b.sel, lit: b.lit, picked: b.picked }) + ', expected Unit 2 open, ca-13 selected, the Unit 2 row lit');
      const e = errsSince(n0); if (e.length) fail('tree+pick', 'page error: ' + e[0]);
      stats.treePick = 1;
    }

    // ── 1920×1080 and 390 px ──
    await js(`setTeacherView('activities')`); await sleep(400);
    await js(`document.querySelector('[data-ta-filter="units"]').click()`); await sleep(100);
    await js(`(document.querySelector('[data-ta-pick][data-id="ca-18"]') || document.querySelector('[data-ta-pick]')).click()`); await sleep(200);
    await js(`document.querySelector('[data-ta-tab="preview"]').click()`); await sleep(100);
    await size(1920, 1080); await sleep(300);
    const wide = await js(`({ sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, list: document.querySelector('[data-ta-list]').getBoundingClientRect().width, side: document.getElementById('t-side').getBoundingClientRect().width, detail: document.querySelector('[data-ta-detail]').getBoundingClientRect().width })`);
    if (wide.sideways > 0) fail('1920', 'page scrolls sideways by ' + wide.sideways + 'px');
    await shot('07-console-1920');
    for (const tab of ['students', 'settings']) { await js(`document.querySelector('[data-ta-tab="${tab}"]').click()`); await sleep(120); await shot(`08-${tab}-1920`); }
    await js(`setTeacherView('skills')`); await sleep(200); await shot('09-skills-grid-1920');
    await js(`setTeacherView('manage')`); await sleep(300); await shot('10-manage-1920');
    await js(`setTeacherView('activities')`); await sleep(300);
    await js(`document.querySelector('[data-ta-board-open]').click()`); await sleep(500); await shot('11-arrange-board-1920');
    await js(`document.querySelector('[data-ta-board-back]').click()`); await sleep(300);
    /* ── 2560×1300: the console at its normal size (Jonathan, 2026-11-16: "Console at normal size, everything else as
       now") ── site-fill.js gives the console the factor 1 at every window size: every sidebar view at 2560×1300 reads
       window pixels (innerWidth 2560, no zoom on <html>) with no sideways scroll; Live In-Class Games, the projector's
       view, fills like the student site (about 1.874, innerWidth 1366 page pixels), and the next view puts it all back. */
    {
      await size(2560, 1300); await sleep(300);
      const FILL = 2560 / 1366, bigBad = [];
      const fillNow = () => js(`({ s: siteFill(), zoom: document.documentElement.style.zoom || '', sf: document.documentElement.style.getPropertyValue('--site-fill'), iw: Math.round(innerWidth), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth })`);
      for (const v of [...allViews, 'activities']) {
        await js(`setTeacherView('${v}')`); await sleep(v === 'activities' ? 400 : 200);
        const r = await fillNow();
        const ok = v === 'livequiz' ? Math.abs(r.s - FILL) < 0.001 && Math.abs(+r.zoom - FILL) < 0.001 && r.iw === 1366 : r.s === 1 && r.zoom === '' && r.sf === '' && r.iw === 2560;
        if (!ok) bigBad.push(v + ' ' + JSON.stringify(r));
        if (r.sideways > 0) fail('2560', v + ' scrolls sideways by ' + r.sideways + 'px at 2560x1300');
        if (v === 'livequiz') await shot('11b-live-games-2560');
      }
      if (bigBad.length) fail('2560', 'the console must be at factor 1 on every view but Live In-Class Games (which fills, about 1.874): ' + bigBad.join('; '));
      await shot('11c-console-2560');
      stats.big = allViews.length + 1;
    }
    await size(1366, 768); await sleep(200);
    const at1366 = await js(`({ list: document.querySelector('[data-ta-list]').getBoundingClientRect().width, side: document.getElementById('t-side').getBoundingClientRect().width, detail: document.querySelector('[data-ta-detail]').getBoundingClientRect().width })`);
    await size(390, 844); await sleep(300);
    const narrow = [];
    for (const v of allViews) {
      await js(`setTeacherView('${v}')`); await sleep(v === 'activities' ? 400 : 200);
      const sw = await js(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      if (sw > 0) narrow.push(v + ' +' + sw + 'px');
    }
    await js(`setTeacherView('activities')`); await sleep(400);
    await shot('12-console-390');
    {
      // The sideways strip has no room for a tree: only the 21 items stay (the Manage group shows its items even when folded).
      const r = await js(`({ tree: getComputedStyle(document.getElementById('t-side-tree')).display, fold: getComputedStyle(document.querySelector('#t-side [data-side-fold]')).display, items: document.querySelectorAll('#t-side [data-view]').length })`);
      if (r.tree !== 'none' || r.fold !== 'none' || r.items !== 21) fail('390', 'the units tree at 390px: ' + JSON.stringify(r));
    }
    for (const tab of ['preview', 'students', 'settings']) {
      await js(`document.querySelector('[data-ta-tab="${tab}"]').click()`); await sleep(120);
      const sw = await js(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      if (sw > 0) narrow.push('activities/' + tab + ' +' + sw + 'px');
    }
    if (narrow.length) fail('390', 'sideways scroll at 390px: ' + narrow.join(', '));
    // Dark mode: the console is drawn on the palette tokens, so it follows prefers-color-scheme like the rest of the site.
    await size(1366, 768);
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await sleep(200);
    const dark = await js(`['[data-ta-list]', '#t-side', '#t-side-tree .t-side-sub:not(.on)', '[data-ta-pane]:not([hidden])'].map(q => { const c = getComputedStyle(document.querySelector(q)); return q + ' ' + c.backgroundColor + ' / ' + c.color; })`);
    // Light text on a dark ground: the text channel average must beat the background's (a transparent pane reads as the dark body).
    for (const line of dark) {
      const [bg, fg] = line.split(' ').slice(1).join(' ').split(' / ').map(c => (c.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number));
      const avg = v => v.reduce((x, y) => x + y, 0) / 3;
      const transparent = /rgba\(0, 0, 0, 0\)/.test(line);
      if ((!transparent && avg(bg) > 80) || avg(fg) < 150) fail('dark', 'not dark-mode colours: ' + line);
    }
    await shot('13-dark-1366');
    for (const tab of ['students', 'settings']) { await js(`document.querySelector('[data-ta-tab="${tab}"]').click()`); await sleep(120); await shot(`14-dark-${tab}-1366`); }
    await page.send('Emulation.setEmulatedMedia', { features: [] });
    /* The Song builder's Lyrics sheet row (2026-11-18, teacher-sb-sheet.js), at 1366x657. Made-up songs and pdfs only. */
    {
      await size(1366, 657); await sleep(200);
      const A = FIXTURES.fourFour.id, B = FIXTURES.beatMap.id, hex = c => c.repeat(64);
      const docA = withAudio(FIXTURES.fourFour.doc, 900000, hex('a')); docA.audio.id = A + '-aaaaaaaaaa';
      const docB = withAudio(FIXTURES.beatMap.doc, 800000, hex('b')); docB.audio.id = B + '-bbbbbbbbbb';
      docB.song.sheet = { id: 'sheet-' + B + '-bbbbbbbb', bytes: 2345, sha256: hex('c') };
      await js(`__store.set('builtSongs/${A}', ${JSON.stringify(docA)}); __store.set('builtSongs/${B}', ${JSON.stringify(docB)});
        __store.set('builtSongsMeta/list', { songs: { '${A}': 3, '${B}': 2 } }); sbReadAt = 0; teacherBsReadAt = 0;`);   // teacherBsReadAt: Manage's built-songs list is read at most every 15 s, and a fast walk visits Manage just before this (2026-12-13)
      await js(`setTeacherView('songbuilder')`);
      for (let i = 0; i < 60; i++) { await sleep(100); if (await js(`!!(sbPublished && sbPublished.has('${A}'))`)) break; }
      const LINES = ['G C D Em', 'Test Song Four', '[Intro]', 'G C G C', '[Verse 1]', 'G D Em C', 'Test words for a line', 'G7 D Em C', 'Test words again', '[Chorus]', 'D G C D G C', 'Test more words here', 'D G C D G'];
      const pdfs = { good: madePdf(LINES), bad: madePdf(LINES.map(l => l === 'D G C D G C' ? 'D G C D A C' : l)), scan: madePdf([]) };
      const measure = async (state, want) => {
        const r = await js(`(() => { const row = document.querySelector('[data-sb-sheet]'), det = document.querySelector('[data-sb-detail]'), tbl = document.querySelector('.sb-sheet-tbl');
          if(row) row.scrollIntoView({ block: 'start' });
          const rr = row && row.getBoundingClientRect(), dr = det && det.getBoundingClientRect();
          return { row: !!row, text: row ? row.innerText : '', sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            right: rr ? Math.round(rr.right) : 0, detRight: dr ? Math.round(dr.right) : 0, tbl: tbl ? { sw: tbl.scrollWidth, cw: tbl.clientWidth, rows: tbl.querySelectorAll('tbody tr').length, h: Math.round(tbl.getBoundingClientRect().height) } : null }; })()`);
        if (!r.row) fail('sheet:' + state, 'no Lyrics sheet row on the song\'s page');
        else {
          if (!want.test(r.text)) fail('sheet:' + state, 'the row does not say ' + want + ': ' + JSON.stringify(r.text.slice(0, 160)));
          if (r.sideways > 0) fail('sheet:' + state, 'the page scrolls sideways by ' + r.sideways + 'px');
          if (r.right > r.detRight + 1) fail('sheet:' + state, `the row ends at ${r.right}px, past the detail column (${r.detRight}px)`);
          if (r.tbl && r.tbl.sw > r.tbl.cw + 1) fail('sheet:' + state, `the table is wider than its box (${r.tbl.sw} > ${r.tbl.cw})`);
        }
        stats.sheet = (stats.sheet || []).concat(state + (r.tbl ? ` (table ${r.tbl.rows} rows, ${r.tbl.h}px)` : ''));
        await sleep(150); await shot('sheet-' + state);
      };
      await js(`sbOpen('${A}')`); await sleep(300);
      await measure('1-empty', /No lyrics sheet\./);
      const pick = async (name, bytes) => {
        await js(`sbSheetPick(new File([Uint8Array.from(atob('${Buffer.from(bytes).toString('base64')}'), c => c.charCodeAt(0))], ${JSON.stringify(name)}, { type: 'application/pdf' }))`);
        for (let i = 0; i < 100; i++) { await sleep(100); if (await js(`!sbSh.reading && !!sbSh.res`)) break; }
        await sleep(200);
      };
      await pick('test-sheet-good.pdf', pdfs.good); await measure('2-follows', /The sheet follows the song: 23 chord names over 23 changes\./);
      await pick('test-sheet-bad.pdf', pdfs.bad); await measure('3-does-not-follow', /The sheet does not follow the song\.[\s\S]*Chord change 17/);
      await pick('test-scan.pdf', pdfs.scan); await measure('4-no-text', /That pdf has no text \(a scan or a photo\)\. Save it as a pdf with text\./);
      await js(`sbOpen('${B}')`); await sleep(300);
      await measure('5-has-sheet', /This song has a lyrics sheet/);
      /* Manage → Built songs: Delete… on each row (2026-12-07, Jonathan: "there's no delete button on that page"). The
         row opens the Song builder on its song and runs the builder's own Delete… (the typed title). Made-up songs only:
         a wrong title deletes nothing; the right one deletes B (its list entry and doc) and leaves A. */
      {
        await js(`setTeacherView('manage'); teacherManageOpen('built');`);
        let rows = 0;
        for (let i = 0; i < 150 && rows < 2; i++) { await sleep(100); rows = await js(`document.querySelectorAll('#t-builtsongs-block [data-tbs-act="delete"]').length`); }
        if (rows !== 2) fail('built-delete', `Manage → Built songs draws ${rows} Delete… buttons for 2 songs`);
        const fits = await js(`(() => { const t = document.querySelector('#t-builtsongs-block table'), w = t && t.closest('.tg-grid-wrap'); return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, sw: w ? w.scrollWidth : 0, cw: w ? w.clientWidth : 0 }; })()`);
        if (fits.sideways > 0) fail('built-delete', 'the page scrolls sideways by ' + fits.sideways + 'px');
        await shot('built-delete-1-rows');
        const tB = String(docB.title);
        const press = async (answer) => {
          await js(`window.__askedDel = null; window.__realPrompt = window.__realPrompt || window.prompt; window.prompt = function(m){ window.__askedDel = String(m); return ${JSON.stringify(answer)}; }; setTeacherView('manage'); teacherManageOpen('built');`);
          for (let i = 0; i < 60; i++) { await sleep(100); if (await js(`!!document.querySelector('#t-builtsongs-block [data-tbs-id="${B}"]')`)) break; }
          await js(`document.querySelector('#t-builtsongs-block [data-tbs-id="${B}"]').click()`);
          for (let i = 0; i < 100; i++) { await sleep(100); if (await js(`window.__askedDel !== null && !sbBusy`)) break; }
          await sleep(300);
          return js(`({ asked: window.__askedDel, view: teacherView, sel: sbSel, hasB: __store.has('builtSongs/${B}'), hasA: __store.has('builtSongs/${A}'), list: Object.keys(((__store.get('builtSongsMeta/list') || {}).songs) || {}), note: sbNote })`);
        };
        const wrong = await press('not the title');
        if (!wrong.asked || !wrong.asked.includes(tB)) fail('built-delete', 'the row\'s Delete… did not ask for the title of ' + tB + ': ' + JSON.stringify(wrong.asked));
        if (wrong.view !== 'songbuilder' || wrong.sel !== B) fail('built-delete', `the row's Delete… did not open the Song builder on the song (view ${wrong.view}, song ${wrong.sel})`);
        if (!wrong.hasB || !wrong.list.includes(B)) fail('built-delete', 'a wrong title deleted the song');
        const right = await press(tB);
        if (right.hasB || right.list.includes(B)) fail('built-delete', 'the typed title did not delete the song: ' + JSON.stringify(right.note));
        if (!right.hasA || !right.list.includes(A)) fail('built-delete', 'deleting one song touched the other');
        await shot('built-delete-2-deleted');
        await js(`window.prompt = window.__realPrompt`);
        stats.builtDelete = `${rows} rows with Delete… for 2 songs; a wrong title kept the song, the typed title deleted it (list ${right.list.length} left)`;
      }
      await size(1366, 768);
    }
    /* ── "Built for Unit N" and Assign all (2026-12-03, FOR UNIT atop class-activities.js) ── A fresh console at
       1366x657. No shipped card may need the hint for this test, so the page gives it to four of the stub's live Built
       cards (made up here: three for Unit 4 out of id order, one for Unit 5). Then: both groups are drawn above the
       other Built cards, cards in id order, the button reads "Assign all 3 to Unit 4"; a click puts the three at the
       end of Unit 4 at consecutive pos in id order, every write through teacherWriteConfig, one transaction each, no
       config/class key but activityBoard and configVersion changed (no date, no pin); the Unit 4 group is gone, the
       Unit 5 one stays, the three sit in Unit 4 as Not published; and the REAL student loader (loadClassConfig) over
       the stub's doc makes them assigned but not visible (caIsVisible false: no date). */
    {
      await size(1366, 657);
      await bootConsole();
      const n0 = pageErrors.length;
      const fu = stats.forUnit = {};
      const pick = await js(`(() => { const cfg = teacherClassConfig, view = teacherBoardView(cfg);
        const built = teacherActivityListActivities(cfg).filter(a => !view.assigned[a.id] && !teacherActivityRetired(a.id, cfg) && a.kind !== 'check')
          .sort((x, y) => teacherActivityIdNum(x) - teacherActivityIdNum(y));
        return built.map(a => a.id); })()`);
      if (pick.length < 6) fail('forunit', 'the stub has only ' + pick.length + ' live Built cards; the test needs 6');
      else {
        const four = [pick[5], pick[1], pick[3]], five = [pick[0]];
        const want4 = four.slice().sort((x, y) => +x.slice(3) - +y.slice(3));
        // The file's own marks come off first (2026-12-03: the Unit 4 cards ca-63..ca-84 carry forUnit: 4), so the groups
        // hold exactly the cards this test marks; realMarked says how many there were.
        fu.realMarked = await js(`(() => { let n = 0; CLASS_ACTIVITIES.forEach(a => { if ('forUnit' in a) { n++; delete a.forUnit; } }); return n; })()`);
        if (!(fu.realMarked >= 22)) fail('forunit', 'the file ships ' + fu.realMarked + ' cards with forUnit, expected at least the 22 built for Unit 4 (ca-63 to ca-84; checks.mjs 1d pins the exact set)');
        await js(`(() => { const by = id => CLASS_ACTIVITIES.find(a => a.id === id);
          ${JSON.stringify(four)}.forEach(id => { by(id).forUnit = 4; }); ${JSON.stringify(five)}.forEach(id => { by(id).forUnit = 5; }); return true; })()`);
        await js(`document.querySelector('[data-ta-board-open]').click()`);
        for (let i = 0; i < 30; i++) { await sleep(100); if (await js(`!!document.querySelector('.t-board [data-board-forunit]')`)) break; }
        const before = await js(`(() => { const col = document.querySelector('[data-board-built]');
          const groups = [...col.querySelectorAll('[data-board-forunit]')].map(g => ({ unit: g.dataset.boardForunit, head: g.querySelector('[role=heading]').textContent,
            btn: g.querySelector('[data-board-assign-unit]').textContent, ids: [...g.querySelectorAll('[data-board-card]')].map(c => c.dataset.id) }));
          const all = [...col.querySelectorAll(':scope > [data-board-card], :scope > [data-board-forunit] [data-board-card]')].map(c => c.dataset.id);
          return { groups, all, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
        fu.groups = before.groups.map(g => g.head);
        const g4 = before.groups.find(g => g.unit === '4'), g5 = before.groups.find(g => g.unit === '5');
        if (before.groups.length !== 2 || !g4 || !g5 || before.groups[0].unit !== '4') fail('forunit', 'want the Unit 4 group then the Unit 5 group: ' + JSON.stringify(before.groups));
        else {
          if (g4.head !== 'Built for Unit 4 · Open Chords (3)') fail('forunit', 'Unit 4 heading reads ' + JSON.stringify(g4.head));
          if (g4.btn !== 'Assign all 3 to Unit 4') fail('forunit', 'Unit 4 button reads ' + JSON.stringify(g4.btn));
          if (g4.ids.join() !== want4.join()) fail('forunit', 'Unit 4 group cards ' + g4.ids.join() + ', want id order ' + want4.join());
          if (g5.ids.join() !== five.join() || g5.btn !== 'Assign all 1 to Unit 5') fail('forunit', 'Unit 5 group ' + JSON.stringify(g5));
          // The groups come before every other Built card.
          if (before.all.slice(0, 4).join() !== want4.concat(five).join()) fail('forunit', 'the groups are not above the other Built cards: ' + before.all.slice(0, 6).join());
        }
        if (before.sideways > 0) fail('forunit', 'the board scrolls sideways by ' + before.sideways + 'px');
        await shot('forunit-1-built-groups-1366x657');
        // Record every write: teacherWriteConfig's patches, the stub's transactions and its config/class sets.
        const doc0 = await js(`JSON.stringify(__store.get('config/class'))`);
        await js(`(() => { window.__fu = { twc: [], tx: 0, sets: 0 }; const real = teacherWriteConfig;
          teacherWriteConfig = function(p, b){ window.__fu.twc.push({ keys: Object.keys(p), base: b !== undefined, board: p.activityBoard ? JSON.parse(JSON.stringify(p.activityBoard)) : null }); return real.apply(this, arguments); };
          // Each write takes 150 ms here, so the run can be seen while it goes.
          const rt = db.runTransaction; db.runTransaction = async function(){ window.__fu.tx++; await new Promise(r => setTimeout(r, 150)); return rt.apply(this, arguments); };
          const st = __store.set.bind(__store); __store.set = (k, v) => { if (k === 'config/class') window.__fu.sets++; return st(k, v); }; return true; })()`);
        // While it runs (after the first write has started): the button is disabled and says so, and a second
        // click and a direct second call write nothing more.
        const shown = await js(`(async () => { document.querySelector('[data-board-assign-unit][data-module="4"]').click();
          await new Promise(r => setTimeout(r, 60));
          const b = document.querySelector('[data-board-assign-unit][data-module="4"]'); const out = b ? { disabled: b.disabled, text: b.textContent } : null;
          if (b) b.click(); teacherAssignAllForUnit(4); return out; })()`);
        fu.during = shown;
        if (!shown || !shown.disabled || shown.text !== 'Assigning…') fail('forunit', 'the button while it runs: ' + JSON.stringify(shown));
        for (let i = 0; i < 60; i++) { await sleep(100); if (await js(`boardAssignAllBusy === null && !document.querySelector('[data-board-forunit="4"]')`)) break; }
        await sleep(600);
        const res = await js(`(() => { const d = __store.get('config/class'), b0 = (${doc0}).activityBoard, b = d.activityBoard;
          const in4 = Object.keys(b0).filter(id => b0[id].module === 4).length;
          return { doc: JSON.stringify(d), fu: window.__fu, in4, got: ${JSON.stringify(want4)}.map(id => b[id] || null) }; })()`);
        const d0 = JSON.parse(doc0), d1 = JSON.parse(res.doc);
        fu.posBefore = res.in4; fu.got = res.got; fu.writes = res.fu.twc.length; fu.tx = res.fu.tx; fu.sets = res.fu.sets;
        res.got.forEach((e, k) => { if (!e || e.module !== 4 || e.pos !== res.in4 + 1 + k) fail('forunit', want4[k] + ' landed at ' + JSON.stringify(e) + ', want { module: 4, pos: ' + (res.in4 + 1 + k) + ' }'); });
        if (res.fu.twc.length !== 3 || res.fu.tx !== 3 || res.fu.sets !== 3) fail('forunit', `want 3 writes, each through teacherWriteConfig: ${res.fu.twc.length} teacherWriteConfig calls, ${res.fu.tx} transactions, ${res.fu.sets} config/class sets`);
        if (res.fu.twc.some(w => w.keys.join() !== 'activityBoard' || w.base)) fail('forunit', 'a write was not a strict activityBoard patch: ' + JSON.stringify(res.fu.twc.map(w => w.keys)));
        // Each patch names only the card it moved (appending re-packs nothing).
        res.fu.twc.forEach((w, k) => { if (Object.keys(w.board || {}).join() !== want4[k]) fail('forunit', 'write ' + (k + 1) + ' sent ' + JSON.stringify(w.board) + ', want only ' + want4[k]); });
        const changed = [...new Set(Object.keys(d0).concat(Object.keys(d1)))].filter(k => JSON.stringify(d0[k]) !== JSON.stringify(d1[k])).sort();
        fu.changed = changed;
        if (changed.join() !== 'activityBoard,configVersion') fail('forunit', 'config/class keys changed: ' + changed.join());
        const otherRows = Object.keys(d0.activityBoard).filter(id => JSON.stringify(d0.activityBoard[id]) !== JSON.stringify(d1.activityBoard[id]));
        if (otherRows.length) fail('forunit', 'board rows that were already there changed: ' + otherRows.join());
        if (d1.configVersion !== d0.configVersion + 3) fail('forunit', 'configVersion ' + d0.configVersion + ' -> ' + d1.configVersion + ', want +3');
        const after = await js(`(() => { const col = document.querySelector('[data-board-built]');
          const groups = [...col.querySelectorAll('[data-board-forunit]')].map(g => g.dataset.boardForunit);
          const sec = document.querySelector('.t-board-section[data-module="4"]');
          const cards = sec ? ${JSON.stringify(want4)}.map(id => { const c = sec.querySelector('[data-board-card][data-id="' + id + '"]'); return c ? /Not published/.test(c.textContent) : null; }) : [];
          return { groups, cards, inBuilt: ${JSON.stringify(want4)}.filter(id => col.querySelector('[data-board-card][data-id="' + id + '"]')), alerts: window.__alerts || [] }; })()`);
        fu.after = after;
        if (after.groups.join() !== '5') fail('forunit', 'Built groups after Assign all: ' + JSON.stringify(after.groups) + ', want only Unit 5');
        if (after.inBuilt.length) fail('forunit', 'still in Built: ' + after.inBuilt.join());
        if (after.cards.length !== 3 || after.cards.some(x => x !== true)) fail('forunit', 'the three in Unit 4, each Not published: ' + JSON.stringify(after.cards));
        if (after.alerts.length) fail('forunit', 'an alert showed: ' + after.alerts[0]);
        await js(`document.querySelector('.t-board-section[data-module="4"]').scrollIntoView({ block: 'start' })`); await sleep(150);
        await shot('forunit-2-assigned-in-unit-4-1366x657');
        // A student: the real loader over the doc the stub now holds, then the real visibility rule.
        const stu = await js(`(async () => { const keepUser = currentUser; currentUser = { uid: 'stub-uid-01', email: 'student01@example.test' };
          try { await loadClassConfig(); return ${JSON.stringify(want4)}.map(id => { const a = CLASS_ACTIVITIES.find(x => x.id === id);
            return { assigned: !!caBoardView().assigned[id], visible: caIsVisible(a), dev: isDevBypassUser() }; }); }
          finally { currentUser = keepUser; } })()`);
        fu.student = stu;
        if (stu.length !== 3 || stu.some(s => !s.assigned || s.visible || s.dev)) fail('forunit', 'a student page over that board: ' + JSON.stringify(stu) + ' (want assigned, not visible)');
        // The list view tags the Unit 5 card that is still Built.
        await js(`document.querySelector('[data-ta-board-back]').click()`); await sleep(300);
        await js(`document.querySelector('[data-ta-filter="all"]').click()`); await sleep(150);
        fu.listTag = await js(`(() => { const r = document.querySelector('[data-ta-pick][data-id="${five[0]}"]'); return r ? [...r.querySelectorAll('.ta-tag')].map(t => t.textContent) : null; })()`);
        if (!fu.listTag || !fu.listTag.includes('Built for Unit 5')) fail('forunit', 'the list row of ' + five[0] + ' has tags ' + JSON.stringify(fu.listTag));
        await js(`document.querySelector('[data-ta-filter="units"]').click()`); await sleep(100);
      }
      const e = errsSince(n0); if (e.length) fail('forunit', 'page error: ' + e[0]);
      await size(1366, 768); await sleep(200);
    }
    stats.widths = { at1366, at1920: wide };
    await xss('the end of the walk');
    const late = errsSince(0); if (late.length) fail('page', late.length + ' page error(s), first: ' + late[0]);
    /* Student view: the address the console's button opens (teacherOpenStudentView, no ?teacher) is the student site,
       which still fills a big screen: about 1.874 at 2560x1300 and 1 at 1366x657. Last, because it leaves the console. */
    {
      const sv = await js(`(() => { const o = window.open; let u = null; window.open = x => { u = String(x); return null; }; try { teacherOpenStudentView(); } finally { window.open = o; } return u; })()`);
      if (!sv || /[?&]teacher/.test(sv)) fail('student-view', 'the Student view address is ' + JSON.stringify(sv));
      else {
        await size(2560, 1300);
        await page.send('Page.navigate', { url: sv });
        for (let i = 0; i < 60; i++) { await sleep(150); if (await js(`typeof siteFill === 'function' && document.readyState !== 'loading'`).catch(() => false)) break; }
        const big = await js(`({ s: siteFill(), zoom: document.documentElement.style.zoom || '', iw: Math.round(innerWidth) })`);
        await size(1366, 657); await sleep(300);
        const small = await js(`({ s: siteFill(), zoom: document.documentElement.style.zoom || '', iw: Math.round(innerWidth) })`);
        if (!(Math.abs(big.s - 2560 / 1366) < 0.001 && big.iw === 1366 && small.s === 1 && small.zoom === '' && small.iw === 1366)) fail('student-view', 'the student site from Student view must fill 2560x1300 (about 1.874) and be 1 at 1366x657: ' + JSON.stringify({ big, small }));
        else stats.studentView = big.s;
      }
    }
  } finally {
    if (wall && await wall.finish(0)) fail('wall', 'a page tried to leave 127.0.0.1 or started Firebase (the lines above)');
    try { if (page) await page.close(); } catch { /* gone */ }
    proc.kill('SIGKILL'); srv.close();
    try { rmSync(prof, { recursive: true, force: true }); } catch { /* best effort */ }
  }
  console.log(`console-layout-smoke: ${stats.views} sidebar views, ${stats.activities} activities opened (practice card, focus, paths, exit check) x ${stats.tabs / Math.max(stats.activities, 1)} tabs = ${stats.tabs} tab switches, ${stats.filters} filters, ${stats.folds} folds, ${stats.searches} searches, ${stats.writes} Settings writes with the Preview kept, ${stats.repaint} Students repaint, ${stats.counts || 0} list counts equal to the board's (All + P4), ${stats.refreshes || 0} refreshes with the Preview and list scroll kept, ${stats.board} board round trip, ${stats.batchC || 0} Built cards with Assign to…, Preview and a menu (a whole period ticked and unticked in one write each), ${stats.backs} Backs, `
    + `${stats.chips || 0} chip checks, ${stats.periodWrites || 0} writes under P4/P7/CAS with the song playing, ${stats.renameRefresh || 0} Refresh past a hidden rename, ${stats.audio || 0} sound stops, ${stats.listPicks || 0} list picks kept, ${stats.xss || 0} markup-name checks, ${stats.treePick || 0} tree Built row + board pick, ${stats.twoConsoles || 0} two-console archives (All/P4, write/board)`);
  if (stats.rail) console.log(`console-layout-smoke: rail at 1366x657 (content/rail height, px): ${stats.rail}; Trouble spots count: ${stats.railCounts}`);
  if (stats.pmToday) console.log('  Practice minutes Today: 15 min seeded today (and 50 yesterday, not counted), Today sort puts that student first in their period, every other row 0 min');
  if (stats.goalbox) console.log(`  Practice minutes goal box: blank = 60, 30 saved as one cell and read back after a reload, cleared with a blank box, 0 = a break week, 3 bad entries wrote nothing, a config break week switched off`);
  if (stats.tree) console.log(`  units tree: ${stats.tree.rows} rows adding up to the board's ${stats.tree.cards} cards, ${stats.tree.clicks} row clicks (Songs, list with a search, Arrange board), ${stats.tree.repaints} repaints after a write, ${stats.tree.reloads} reloads with the fold kept`);
  if (stats.widths) console.log(`  column widths at 1366: sidebar ${Math.round(stats.widths.at1366.side)}, list ${Math.round(stats.widths.at1366.list)}, detail ${Math.round(stats.widths.at1366.detail)}; at 1920: ${Math.round(stats.widths.at1920.side)}, ${Math.round(stats.widths.at1920.list)}, ${Math.round(stats.widths.at1920.detail)}`);
  if (stats.big) console.log(`  2560x1300: ${stats.big} view switches, the console at factor 1 with no sideways scroll, Live In-Class Games filling (1.874) and the next view back at 1; Student view's student site ${stats.studentView ? 'fills (' + stats.studentView + ') and is 1 at 1366x657' : 'NOT checked'}`);
  if (stats.songsSort) console.log(`  Songs view at 1366x657: ${stats.songsSort.songs} songs, opens on Song title; ${stats.songsSort.sorts} sorts each pressed, stored and the same songs; "${stats.songsSort.word}" typed in Find a song keeps ${stats.songsSort.found} with the focus kept and the count line; Genre "${stats.songsSort.genre}" keeps ${stats.songsSort.genreRows} songs, All genres all again; Artist kept after leaving the view; Most favorited puts the made-up stars first (${stats.songsSort.favTop}, every other row 0); none of the ${stats.songsSort.buttons} row buttons cut off at the right in any order`);
  if (stats.usage) console.log(`  Usage at 1366x657: ${stats.usage.tools} tool rows equal to the stub worked out here under All (${stats.usage.openedAll} opened, the rest "0 students" last) and P7 (${stats.usage.openedP7} opened); the minutes read from the view's button; ${stats.usage.minRows} minutes rows in ${stats.usage.groups} periods sorted by minutes, each with the stub's numbers; 9 rho lines equal to a second implementation`);
  if (stats.spot) console.log(`  Week-later checks at 1366x657: P7 ${stats.spot.rows} rows of ${stats.spot.pool} who can be drawn (worked out here), the never-checked student first, the same list in a second tab; ${stats.spot.marks} marks and the summary (${stats.spot.checks} checks, ${stats.spot.held} held, ${stats.spot.skipped} skipped) worked out here, Undo, sizes 3 / 8 (${stats.spot.size8} rows), Draw again by fewest checks; different skills (${stats.spot.distinct}, each = the most possible); the explainer two sentences, the rest behind "How rows are picked"; P4 ${stats.spot.p4} row (the 7-day boundary); CAS empty; All asks for a period`);
  if (stats.forUnit && stats.forUnit.got) console.log(`  Built for Unit N at 1366x657: groups ${JSON.stringify(stats.forUnit.groups)}; Assign all put ${stats.forUnit.got.length} cards at Unit 4 pos ${stats.forUnit.got.map(e => e && e.pos).join(', ')} after the ${stats.forUnit.posBefore} already there, in id order, in ${stats.forUnit.writes} teacherWriteConfig writes (${stats.forUnit.tx} transactions, ${stats.forUnit.sets} config/class sets), keys changed: ${stats.forUnit.changed.join(', ')}; a student page: ${stats.forUnit.student.filter(s => s.assigned && !s.visible).length} of ${stats.forUnit.student.length} assigned and not visible`);
  if (stats.sheet) console.log(`  Song builder Lyrics sheet row at 1366x657: ${stats.sheet.length} states (${stats.sheet.join(', ')}), no sideways scroll, inside the detail column`);
  if (stats.builtDelete) console.log(`  Manage → Built songs at 1366x657: ${stats.builtDelete}`);
  if (stats.shots.length) console.log('  screenshots:\n    ' + stats.shots.join('\n    '));
  if (fails.length) { console.log(`\x1b[31m✗ ${fails.length} problem(s):\x1b[0m\n  ` + fails.join('\n  ')); process.exit(1); }
  console.log('\x1b[32m✓ console layout smoke passed\x1b[0m');
}
main().catch(e => { console.error(e); process.exit(1); });
