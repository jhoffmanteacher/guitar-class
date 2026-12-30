#!/usr/bin/env node
/* Real-browser smoke test (2026-10-25).

   checks.mjs reads source text; it cannot click anything. A lesson's ▶ video
   buttons shipped dead for weeks (a label with quote marks ended the onclick
   attribute early) because the file parsed and every check stayed green. This
   boots the site in headless Chrome, signs in through the dev bypass, walks
   every module and set in English and Spanish, opens the Songs / Class
   activities / My progress / Games screens, visits every game view and the
   tuner, and fails on any uncaught exception, console error, step that threw,
   or inline handler that does not compile.

     node tools/smoke.mjs                      walk this checkout
     node tools/smoke.mjs --baseline <ref>     if this checkout has errors, also walk
                                               git <ref> and report only what this
                                               checkout ADDS (a pre-existing bug is
                                               then not blamed on you). A clean
                                               checkout skips the <ref> walk: it
                                               could only remove errors, and there
                                               are none (2026-11-09).
     node tools/smoke.mjs --en-only            walk English only (2026-11-09: a change's
                                               smoke; the end-of-day and Friday walks
                                               do both languages). A step that SWITCHES
                                               language mid-round still switches.
     node tools/smoke.mjs --only <areas>       walk only these areas, comma-separated:
                                               sets, games, activities,
                                               practice-minutes, tuning-sim (below).
                                               Boot and the four screens always run.
     node tools/smoke.mjs --chrome <path>      Chrome/Chromium binary (or CHROME=…)
     node tools/smoke.mjs --quiet              print only the verdict
     node tools/smoke.mjs --self-test          no browser, about 5 s: the walks on a made-up page whose newer
                                               steps fail (a --baseline that lacks them), and the compare
     node tools/smoke.mjs --stall <s>          stop if no step starts for <s> seconds (default 120)
     node tools/smoke.mjs --timeout <s>        stop if the whole run passes <s> seconds (default 2400)
     node tools/smoke.mjs --a11y               also run the accessibility scan (area a11y, below); --only a11y
                                               runs it alone. --a11y-out <file> writes every finding as JSON,
                                               a finding not in tools/a11y-baseline.json is an error (the ratchet,
                                               ON since 2026-11-27; --a11y-ratchet is kept and now changes
                                               nothing), --a11y-write-baseline rewrites that file (both
                                               languages only).

   It is a tool, not part of checks.mjs: it needs a browser, takes 3-4
   minutes per walk on a quiet Mac (about 7 on a busy one), and is for big changes (renderers, escaping, many files at once), not
   every commit. Needs Node 22+ (global WebSocket) and Chrome or Chromium; it
   serves the repo itself, so Python and a separate server are not needed.
   Network noise (Firebase, Google, YouTube) is ignored — it is offline-safe.
   Behind the wall (tools/chrome-wall.mjs, 2026-11-26): no request leaves 127.0.0.1 and no Firebase app starts,
   or the walk fails with a "smoke: ✗ wall:" line naming the host and the page. Before the wall, this walk loaded
   the real Firebase SDK and started the CLASS project's app on every page (GitHub runs included).

   It prints one line as each walk starts and nothing else until the end, so do
   not pipe it through `tail`; redirect to a file (`> file 2>&1`) and read that.
   It cannot hang for hours any more: the watchdog (--stall, --timeout above)
   prints `smoke: ✗ HUNG: … Stuck at "<walk>: <step>"`, closes its Chrome and
   exits 3. Do not run it while another session's pm-e2e.mjs or the Stop hook's
   checks.mjs are running: the load starves it. It hung on Chrome 156
   (2026-11-04; Chrome 157 fixed it) and again on 2026-11-07, cause unknown: if
   it hangs, suspect the browser version first, then the named step. Only if
   the process was killed from outside are leftovers possible: `pkill -f
   gc-smoke-chrome`.

   Areas (--only, Jonathan 2026-11-09: "it's taking forever to make new
   changes"). A change walks the areas it touches; the full walk (no --only)
   is for the Friday check, a big change, or a change whose reach is unclear.
     sets              every module and set, EN + ES; every lesson handler compiled
                       (module-N.js, lesson renderers, i18n.js, escaping)
     games             the Games screen and exits, every game view, Power Chord
                       Switch, Change Up, every mic set-up screen (EN + ES always),
                       Chord Blitz / Fret Zap, the tuner, the teacher's test takes
                       page (#test-takes: one take recorded and saved, a student
                       turned away) (coach.js, games-*.js, tuner.js, fab-tools.js)
     activities        In-Class Activities cards: the Optional edge, chord grids,
                       Note Call, Call the chord, Name the power chord, Spot the mistake, Record and compare, recording
                       switches, strum patterns, paths, the folded view and the bar's
                       tool buttons, Today's side-by-side tiles, the practice-card
                       keys, Back out of a full-screen play-along (Songs page,
                       app/shell.js syncExploreNav), quick songs' controls and a reload (app/quicksongs.js, a stub
                       holding two made-up quick songs), the song help pop-up (app/songhelp.js), the big-screen fill at 2560x1300 (site-fill.js,
                       styles.css; class-activities.js, the ca* renderers in app.js)
     practice-minutes  the practice-minutes strip (practice-minutes*.js)
     tuning-sim        the Tuning Simulator
     a11y              the accessibility scan (axe-core) of the screens a student meets; a finding the
                       baseline does not have fails the run (the ratchet, ON since 2026-11-27).
                       NOT in a walk without --only unless --a11y is given. Details, and what it does
                       NOT scan, above a11yWalk().
   app.js or styles.css touched broadly, or unsure → no --only.

   Proved to be able to fail: against 194696b it reports 60+ dead video-button
   handlers; against the fixed tree it reports none. */
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, existsSync, statSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { WALL_FLAGS, wallWatch, browserSlot, SITE_BOOTED } from './chrome-wall.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/* Is today in a practice-minutes skipWeeks week (practice-minutes-config.js, Mondays)? Then the strip has no goal and
   reads "N min K", not "N/M min K" (Friday check 2026-11-23: the Thanksgiving week turned pm-header red). Same
   machine clock as the page. */
const PM_SKIP_WEEK_NOW = (() => {
  try {
    const src = readFileSync(join(ROOT, 'practice-minutes-config.js'), 'utf8');
    const block = (/skipWeeks\s*:\s*\[([\s\S]*?)\]/.exec(src) || [])[1] || '';
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const p = n => String(n).padStart(2, '0');
    const monday = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    return [...block.matchAll(/'(\d{4}-\d{2}-\d{2})'/g)].some(x => x[1] === monday);
  } catch (e) { return false; }
})();
/* THE LEAD the smoke expects (app/cards.js PC_LEAD; checks.mjs 1bf PC_LEAD_PIN): its own number, so a fault in the
   page's pcLeadBars cannot move the expectation with it (W17). A new lead is Jonathan's: re-pin it here too. */
const SMOKE_PC_LEAD = 0;
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const QUIET = args.includes('--quiet');
const BASELINE = opt('--baseline');
// --en-only (2026-11-09): every per-language loop walks English only. No flag = English and Spanish, as before.
const LANGS = args.includes('--en-only') ? ['en'] : ['en', 'es'];
// --only (2026-11-09): which areas walk() takes. No --only = all of them, as before.
const AREAS = ['sets', 'games', 'activities', 'practice-minutes', 'tuning-sim', 'a11y'];
const ONLY = args.includes('--only') ? (opt('--only') || '') : null;
const ON = Object.fromEntries(AREAS.map(a => [a, ONLY === null]));
if (ONLY !== null) {
  const picked = ONLY.split(',').map(x => x.trim()).filter(Boolean);
  const bad = picked.filter(a => !AREAS.includes(a));
  if (!picked.length || bad.length) { console.error(`smoke: --only takes ${AREAS.join(', ')} (comma-separated)${bad.length ? `; not an area: ${bad.join(', ')}` : ''}`); process.exit(2); }
  picked.forEach(a => { ON[a] = true; });
}
if (ONLY === null) ON.a11y = false;   // the accessibility scan runs only when asked for (2026-11-13)
if (args.includes('--a11y')) ON.a11y = true;
const say = (...a) => { if (!QUIET) console.log(...a); };

/* The watchdog (2026-11-09). The run hung twice (2026-11-04, 2026-11-07): it sat for hours, printed nothing, and
   once froze Jonathan's own Chrome. Every walk step goes through run(), which marks where the walk is; the setup
   between walks marks too. If no step starts for --stall seconds (default 120: the longest deliberate gap between
   steps is a reload, about 18.5 s), or the whole run passes --timeout seconds (default 2400), the run prints the
   step it was on, closes its Chrome and its servers, deletes its temp folders and exits 3. */
const numOpt = (name, dflt) => { const v = opt(name); if (v == null) return dflt; const n = Number(v); if (!(n > 0)) { console.error(`smoke: ${name} needs a number of seconds, got "${v}"`); process.exit(2); } return n; };
const STALL_S = numOpt('--stall', 120), TIMEOUT_S = numOpt('--timeout', 2400);
const progress = { where: 'starting', at: Date.now() };
const T0 = Date.now();
/* t0 moves on by the time spent waiting for a browser slot, during the wait too (review R2-1). */
let t0 = T0;
const mark = (where) => { progress.where = where; progress.at = Date.now(); };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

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

/* A silent WAV of `sec` seconds (8 kHz, 8-bit mono: about 8 KB a second), for a private song file's stand-in (serve). */
function smokeSilenceWav(sec) {
  const n = 8000 * Math.max(1, sec), b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
/* Appended to app/songfiles.js as the smoke serves it: every listed mp3 counts as loaded in this page, under its silent
   stand-in (the same map a real download fills: sfUrls). */
const songFileStandInJs = `
;(function(){ Object.keys(SONG_FILES).forEach(function(id){ var e = SONG_FILES[id]; if(/\\.mp3$/i.test(e.file)) sfUrls.set(id, '/__smoke/silence-' + Math.ceil(e.durationSec + 1) + '.wav'); }); })();
`;
function serve(dir) {
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    /* PRIVATE SONG FILES (2026-12-03, Watchtower's 8 recordings). A 'private:<id>' track is not in the repo and the
       stub has no song store, so this walk stands each listed song file in with a silent WAV of the entry's length
       (smokeSilenceWav), marked as already loaded in the page (songFileStandInJs, appended to app/songfiles.js as it
       is served). The walks then play the private song's card exactly as a public one; the download itself, the
       device copy and "Loading the song… 40%" are tools/song-files-sim.mjs's and tools/journey-songfiles-loop.mjs's. */
    const sil = /^\/__smoke\/silence-(\d{1,4})\.wav$/.exec(p);
    let buf, type;
    if (sil) { buf = smokeSilenceWav(+sil[1]); type = 'audio/wav'; }
    else {
      const f = normalize(join(dir, p));
      if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
      buf = readFileSync(f); type = MIME[extname(f).toLowerCase()] || 'application/octet-stream';
      if (p === '/app/songfiles.js') buf = Buffer.concat([buf, Buffer.from(songFileStandInJs)]);
    }
    /* Byte ranges (2026-11-24, ca-54): an <audio> element seeks into a file with Range requests. A card that starts deep in
       its track (the speed ladder's verse is 58 s in) never started playing against a server that always sent the whole file. */
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range && +range[1] < buf.length) {
      const a = +range[1], b = Math.min(buf.length - 1, range[2] ? +range[2] : buf.length - 1);
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${buf.length}`, 'content-length': b - a + 1 });
      res.end(buf.subarray(a, b + 1));
      return;
    }
    res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': buf.length });
    res.end(buf);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

/* A copy of git <ref> to compare against. audio/ is linked from this checkout
   (it is hundreds of MB and never decides a JavaScript error). */
function extractRef(ref) {
  const dir = mkdtempSync(join(tmpdir(), 'gc-smoke-base-'));
  const tar = execFileSync('git', ['-C', ROOT, 'archive', ref], { maxBuffer: 1 << 30 });
  execFileSync('tar', ['-x', '-C', dir, '--exclude=audio'], { input: tar });
  try { symlinkSync(join(ROOT, 'audio'), join(dir, 'audio')); } catch { /* best effort */ }
  return dir;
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

/* A reload inside a walk waits for the page itself after its fixed pause. The app's parts are `defer` scripts, so
   every one has run once the document is complete. The fixed 3.5 s alone was too short once on a GitHub runner
   (2026-11-14, main a0f4047: the Note Call walk called functions from two parts that had not run yet). It gives up
   after 30 s and lets the next step report what is missing. */
const pageLoaded = async (page, ms = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if (await page.evalJs(`document.readyState === 'complete' && typeof devBypass === 'function'`)) return true; } catch { /* between two documents */ }
    await sleep(200);
  }
  return false;
};

// Network and browser-policy noise that says nothing about our code.
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|Missing or insufficient|offline|Could not reach|NotAllowedError|play\(\) request|AbortError|NotSupportedError|The play\(\)/i;

/* A card that opens on its lyric sheet draws it at once, and the browser then reports "ResizeObserver loop completed
   with undelivered notifications": app/boot.js only warns on it ("nothing threw and nothing is broken"). Dropped on the
   steps that open such a card (2026-11-30), and only in the app's own warning form. */
const sheetOpenNoise = e => /^(today:open|song-tiles:click-|chord-grid:sheet)/.test(e.step || '') && /\[guitar-class\] ResizeObserver loop/.test(e.text || '');

/* Chord-grid practice cards (card.chordGrid, 2026-10-26). checks.mjs 1bv renders
   them and executes pcLocate; this runs the real pcFrame / pcPaint /
   pcSheetStrip against a fake clock in a real browser, because the cursor is
   the thing a student sees and no source check can see it. A checkout without
   chord grids (the baseline) skips it. For every opted-in card: step the clock
   through its first sections and fail if the cursor ever lights a cell with no
   data-beat (a "+" column), lights the wrong beat, lights the count row's "+"
   cell, or sits on a page that is not the visible one; then measure every grid
   page at 1366 and 390px wide for sideways overflow and for beat columns that
   drift out of line between rows (the 2026-10-26 phone-width bug: 32 columns
   with a count in each pushed the board 78px past a 390px screen), and for a
   row that opens on no visible label at column 0 (a chord, the rest word, or a
   held "(Chord)" — 1bv works out which). A lyric sheet's (the first
   whole-song card's Lyrics/Chords view, ca-29's; until 2026-12-13 the card
   ca-38) "This bar" strip must light beat cells only and its dot must fill once per
   beat, never on a "+". */
/* A card with a lyrics view opens on it (app/cards-views.js, 2026-11-30). A walk about a card's chords or tab picks the
   card's OWN view first, for the ids `ids` evaluates to in the page; card-view-switch walks the opening view itself. */
const pickOwnViews = ids => `(() => { if (typeof caCardViewList !== 'function') return 0; (${ids}).forEach(id => { const a = CLASS_ACTIVITIES.find(x => x.id === id);
  if (a && caCardViewList(a).length) caCardViewModes[id] = caCardViewOwn(caCardViewHost(a)); }); return 1; })()`;   // for this page only (cards-views.js THE CHOICE): pick again after a reload
const forgetViews = `(typeof caCardViewList === 'function' && (caCardViewModes = {}), 1)`;
async function chordGridWalk(page, run, events, stats) {
  const ids = await run('chord-grid:list', `typeof pcChordGrid === 'function' ? CLASS_ACTIVITIES.filter(a => a.card && a.card.chordGrid).map(a => a.id) : []`, 50);
  if (!ids || !ids.length) return;
  stats.chordCards = ids.length;
  await run('chord-grid:open', `openClassActivitiesScreen()`, 600);
  await run('chord-grid:own-views', pickOwnViews(JSON.stringify(ids)), 10);
  /* THE LEAD (app/cards.js), worked out here and NOT with the page's pcLeadBars / pcLeadShift (W17, 2026-11-17), so a
     fault inside them goes red: the cursor reads the file (lead - latency) x the card's rate from the decoder, and
     never back past where the pass began once the decoder is there. The lead is pinned here (checks.mjs 1bf pins
     the page's PC_LEAD to the same number); the latency and the clock (snipBarsAt) are the page's. */
  await run('chord-grid:lead-def', `window.__smokeLeadBars = function(st, ct){
    const lead = ${SMOKE_PC_LEAD}, r = parseFloat(st.root.dataset.rate) > 0 ? parseFloat(st.root.dataset.rate) : 1;
    const read = snipBarsAt(st.win, ct + (lead - snipLatency()) * r);
    return read < st.passFrom && snipBarsAt(st.win, ct) >= st.passFrom - 1e-6 ? st.passFrom : read;
  }; 1`, 50);
  await run('chord-grid:sim-def', `window.__cgSim = function(id, si, maxSec, dt, lap){
    caFocusActivity(id);
    const root = document.querySelector('.ca-card[open] .pc');
    const a = pcActivity(root), L = pcLayout(a);
    const fake = { currentTime: 0, paused: false, ended: false, playbackRate: 1, src: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', play(){ return Promise.resolve(); }, pause(){} };
    const st = { root, L, audio: fake, win: pcWindow(L, root.dataset.slow === '1'), loopFrom: si, fromRep: 0, wholeSong: !!a.card.wholeSong, sheet: false, raf: 0, timers: [], lastBeat: -1, counting: false, si: -1, seq: -1, rep: -1, beat: -1, key: '', row: null, passFrom: L.sections[si].fromBar - L.firstBar };
    pcState = st;
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    pcShowSection(root, L, si);
    fake.currentTime = snipTimeAtBars(st.win, L.sections[si].fromBar - L.firstBar);
    // A lap test starts a few seconds before the end of the window, so one short walk crosses the loop point.
    if (lap) fake.currentTime = Math.max(fake.currentTime, st.win.end - 6);
    const issues = []; const seen = new Set(), after = new Set(); let frames = 0, paints = 0, last = '', prevT = fake.currentTime, lapped = false;
    const t0 = fake.currentTime;
    try {
      while (fake.currentTime - t0 < maxSec && frames < 6000) {
        pcFrame(); frames++;
        if (pcState !== st) break;
        const t = fake.currentTime;
        if (t < prevT - 0.5) { lapped = true; after.clear(); }
        prevT = t;
        // THE LEAD (app/cards.js), worked out by the smoke itself (__smokeLeadBars): on every row alike, never back past where the pass began.
        const here = pcLocate(L, window.__smokeLeadBars(st, t));
        const lit = [...root.querySelectorAll('.pc-tab .beat-now')];
        const sig = lit.map(e => (e.closest('.pc-page').dataset.page) + ':' + (e.dataset.beat ?? '-') + ':' + (e.dataset.seq ?? '-')).join(',');
        if (here && L.sections[here.si].grid) {
          if (!lit.length) issues.push('nothing lit at ' + t.toFixed(2));
          else {
            if (lit.some(e => e.dataset.beat == null)) issues.push('a cell with no data-beat (a "+" column?) lit at ' + t.toFixed(2) + ' ' + sig);
            if (lit.some(e => e.classList.contains('tab-count-held'))) issues.push('a "+" count cell lit at ' + t.toFixed(2));
            const beats = [...new Set(lit.map(e => +e.dataset.beat))], pg = [...new Set(lit.map(e => +e.closest('.pc-page').dataset.page))];
            if (beats.length !== 1 || pg.length !== 1) issues.push('lit more than one beat or page: ' + sig + ' at ' + t.toFixed(2));
            else if (pg[0] === here.si && beats[0] === here.beat) { seen.add(pg[0] + ':' + beats[0]); if (lapped) after.add(pg[0] + ':' + beats[0]); }
            else issues.push('wrong beat ' + pg[0] + ':' + beats[0] + ' (the clock and the lead say ' + here.si + ':' + here.beat + ') at ' + t.toFixed(2));
            if (lit.length !== 7) issues.push(lit.length + ' cells lit, expected 7 (six string cells and the count cell) at ' + t.toFixed(2));
            const cnt = lit.find(e => e.classList.contains('tab-count'));
            if (cnt) { const cs = getComputedStyle(cnt); if (cs.color === cs.backgroundColor) issues.push('the lit count cell has its text colour equal to its background at ' + t.toFixed(2)); }
            const vis = root.querySelector('.pc-tab .pc-page:not([hidden])');
            if (vis && pg.length === 1 && +vis.dataset.page !== pg[0]) issues.push('lit page ' + pg[0] + ' is not the visible page ' + vis.dataset.page);
          }
        }
        if (sig !== last) { paints++; last = sig; }
        fake.currentTime += dt;
      }
    } finally { window.requestAnimationFrame = raf; pcState = null; root.querySelectorAll('.beat-now').forEach(e => e.classList.remove('beat-now')); }
    if (lap && !lapped) issues.push('the walk never reached the end of the loop');
    if (lap && lapped && !after.has(si + ':0')) issues.push('after the lap the cursor never came back to beat 0 of section ' + si);
    return { frames, paints, beats: seen.size, issues: issues.slice(0, 6), n: issues.length };
  }; 1`, 50);
  let walked = 0;
  for (const id of ids) {
    const info = await run(`chord-grid:${id}:info`, `(() => { caFocusActivity('${id}'); const L = pcLayout(pcActivity(document.querySelector('.ca-card[open] .pc'))); const a = pcActivity(document.querySelector('.ca-card[open] .pc')); return { opened: document.querySelector('.ca-card[open] .pc').dataset.id === '${id}', whole: !!a.card.wholeSong, grid: L.sections.map(S => S.grid), beats: L.sections.map(S => S.bars * L.tr.beatsPerBar) }; })()`, 200);
    if (!info) continue;
    // A teacher-only card (ca-40) is not on the student page: it cannot be opened here and is not counted as walked.
    if (info.opened !== true) { (stats.chordSkipped = stats.chordSkipped || []).push(id); continue; }
    walked++;
    // A looping card's LAST grid section, run past the end of its window: the lap must come back to beat 0 (wholeSong cards stop instead).
    if (!info.whole) {
      const lastGrid = info.grid.lastIndexOf(true);
      if (lastGrid === info.grid.length - 1) {
      const lr = await run(`chord-grid:${id}:lap`, `window.__cgSim('${id}', ${lastGrid}, 40, 0.05, true)`, 50);
      if (lr && lr.n) events.push({ step: `chord-grid:${id}:lap`, kind: 'chord-grid-cursor', text: lr.issues.join(' | ') });
      }
    }
    // The first two grid sections, ~40 s of card time each, 50 ms frames.
    const todo = info.grid.map((g, i) => g ? i : -1).filter(i => i >= 0).slice(0, 2);
    for (const si of todo) {
      const r = await run(`chord-grid:${id}:cursor-${si}`, `window.__cgSim('${id}', ${si}, 40, 0.05)`, 50);
      if (!r) continue;
      if (r.n) events.push({ step: `chord-grid:${id}:cursor-${si}`, kind: 'chord-grid-cursor', text: r.issues.join(' | ') + (r.n > r.issues.length ? ` … (+${r.n - r.issues.length})` : '') });
      else if (r.paints < 4) events.push({ step: `chord-grid:${id}:cursor-${si}`, kind: 'chord-grid-cursor', text: `the cursor painted only ${r.paints} times in ${r.frames} frames — it is not moving` });
    }
  }
  stats.chordCards = walked;
  /* The Strum only / Alternating bass switch (bassNotes, ca-35), clicked for
     real: Strum only clears every bass mark and saves 'off'; Alternating bass
     brings them all back and saves 'on' (review R1-4, 2026-10-27). */
  const bassIds = await run('chord-grid:bass-list', `CLASS_ACTIVITIES.filter(a => a.bassNotes && a.card && !a.teacherOnly).map(a => a.id)`, 10) || [];
  for (const id of bassIds) {
    const r = await run(`chord-grid:${id}:bass-switch`, `(() => { caFocusActivity('${id}'); const q = s => document.querySelector('.ca-card[open] ' + s); const count = () => document.querySelectorAll('.ca-card[open] .tab-bass').length; const saved = () => { try { return (JSON.parse(localStorage.getItem('caBassModes') || '{}') || {})['${id}']; } catch (e) { return 'unreadable'; } }; const out = { start: count() }; q('.ca-bass-switch button:nth-child(1)').click(); out.off = count(); out.savedOff = saved(); q('.ca-bass-switch button:nth-child(2)').click(); out.on = count(); out.savedOn = saved(); return out; })()`, 50);
    if (!r) { events.push({ step: `chord-grid:${id}:bass-switch`, kind: 'chord-grid-bass', text: 'the bass switch could not be clicked' }); continue; }
    if (r.off !== 0 || r.savedOff !== 'off') events.push({ step: `chord-grid:${id}:bass-switch`, kind: 'chord-grid-bass', text: `Strum only left ${r.off} bass notes and saved ${r.savedOff}` });
    if (!(r.on > 0) || r.savedOn !== 'on') events.push({ step: `chord-grid:${id}:bass-switch`, kind: 'chord-grid-bass', text: `Alternating bass drew ${r.on} bass notes and saved ${r.savedOn}` });
    stats.bassClicks = (stats.bassClicks || 0) + 1;
  }
  // Layout: every grid page, wide and phone-sized.
  for (const [w, h] of [[1366, 657], [390, 844], [360, 740]]) {
    await run(`chord-grid:width-${w}`, `(window.__cgW = ${w}, 1)`, 10);
    await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(500);
    for (const id of ids) {
      const r = await run(`chord-grid:${id}:layout-${w}`, `(() => { caFocusActivity('${id}'); const root = document.querySelector('.ca-card[open] .pc'); const A = pcActivity(root), L = pcLayout(A); const bad = []; /* card.restWord:false (ca-29, ca-94 Middle of the Road): a row opening inside a rest is left empty at column 0, as checks 1bv allows */ const quiet = !!(A && A.card && A.card.restWord === false); let pages = 0; L.sections.forEach((S, si) => { if (!S.grid) return; pcShowSection(root, L, si); pages++; const pg = root.querySelector('.pc-page:not([hidden])'), board = pg.querySelector('.tab-board'); if (board.scrollWidth > board.clientWidth + 1) bad.push(S.s.label + ': board ' + board.scrollWidth + ' > ' + board.clientWidth); const rows = [...pg.querySelectorAll('.tab-grid')].map(g => [...g.querySelectorAll('.tab-count[data-beat]')].map(c => c.getBoundingClientRect().left - g.getBoundingClientRect().left)); const n = Math.min(...rows.map(r => r.length)); let worst = 0; for (let i = 0; i < n; i++) { const col = rows.map(r => r[i]); worst = Math.max(worst, Math.max(...col) - Math.min(...col)); } if (worst > 1) bad.push(S.s.label + ': beat columns drift ' + worst.toFixed(1) + 'px between rows'); const cnt = pg.querySelector('.tab-count[data-beat]'); if (!cnt || !cnt.offsetHeight) bad.push(S.s.label + ': the count row is not showing'); const bl = pg.querySelector('.tab-bar-line'); if (bl && (!bl.offsetHeight || getComputedStyle(bl).borderLeftWidth === '0px')) bad.push(S.s.label + ': the bar lines are not visible'); const rw = pg.querySelector('.tab-rest-lab'); if (rw && (!rw.offsetWidth || !rw.offsetHeight)) bad.push(S.s.label + ': the rest word is not visible'); [...pg.querySelectorAll('.tab-grid.chord-grid')].forEach((g, ri) => { const lab = [...g.children].find(c => c.style.gridRowStart === '7' && c.style.gridColumnStart === '2' && (c.classList.contains('tab-chord-btn') || c.classList.contains('tab-rest-lab'))); if (!lab && quiet) return; if (!lab || !lab.offsetWidth || !lab.textContent.trim()) bad.push(S.s.label + ' row ' + (ri + 1) + ': opens with no chord name, rest word or (Chord) at column 0'); }); }); return { pages, bad }; })()`, 30);
      if (r && r.bad.length) events.push({ step: `chord-grid:${id}:layout-${w}`, kind: 'chord-grid-layout', text: r.bad.slice(0, 4).join(' | ') });
    }
  }
  await page.send('Emulation.clearDeviceMetricsOverride');
  // A lyric sheet (ca-29's Lyrics/Chords view; ca-38 until 2026-12-13): "This bar" lights beat cells only; the dot fills once per beat.
  const sheet = await run('chord-grid:sheet', `(() => { const a = CLASS_ACTIVITIES.find(x => x.card && x.card.otherViews && x.card.otherViews.lyrics && /^sheets\\//.test(x.card.otherViews.lyrics.sheet || '')); if (!a) return null; caCardViewModes[a.id] = 'lyrics'; caFocusActivity(a.id); const root = document.querySelector('.ca-card[open] .pc'); const L = pcLayout(pcActivity(root)); const bpb = L.tr.beatsPerBar; const fake = { currentTime: 0, paused: false, ended: false, playbackRate: 1, src: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', play(){ return Promise.resolve(); }, pause(){} }; const st = { root, L, audio: fake, win: pcWindow(L, false), loopFrom: 0, fromRep: 0, wholeSong: true, sheet: true, raf: 0, timers: [], lastBeat: -1, counting: false, si: -1, seq: -1, rep: -1, beat: -1, key: '', row: null, sheetLine: null, stripKey: null, passFrom: 0 };
      const paper = root.querySelector('.pc-sheet-paper'); const map = pcSheetMap(L); const tk = { x0: 0, x1: 10, y0: 0, y1: 10, name: 'x' };
      paper._sheet = { ok: true, map, model: { crop: { x: 0, y: 0 }, toks: Array.from({ length: map.count + 1 }, () => tk) }, scale: 1 };
      const hits = [], oMark = window.pcSheetMark; window.pcSheetMark = function(pp, idx, hit){ hits.push(!!hit); return null; };
      const oFollow = window.pcSheetFollow; window.pcSheetFollow = function(){};
      pcState = st; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
      const lit = new Set(), wrong = []; let frames = 0; const t0 = snipTimeAtBars(st.win, 0); fake.currentTime = t0;
      try { while (fake.currentTime - t0 < 12 && frames < 2000) {
        pcFrame(); frames++;
        const cells = [...root.querySelectorAll('.pc-strip-cell')]; const on = cells.map((c, i) => c.classList.contains('now') ? i : -1).filter(i => i >= 0);
        on.forEach(i => lit.add(i));
        // The strip must be on the beat's own cell and carry each chord name on the cell where it starts.
        const loc = pcLocate(L, window.__smokeLeadBars(st, fake.currentTime));
        if (loc && frames > 3 && !(frames > 3 && st.stripKey == null)) {
          const exp = 2 * (loc.beat % bpb);
          if (on.length !== 1 || on[0] !== exp) { if (wrong.length < 3) wrong.push('strip lit [' + on + '] expected ' + exp + ' at beat ' + loc.beat); }
          const want = []; pcChordGrid(L.sections[loc.si].notes, bpb).forEach(ev => { if (!ev.rest && ev.bar === loc.bar) want[Math.round((ev.start - loc.bar * bpb) * 2)] = ev.name; });
          const got = cells.map(c => c.querySelector('.pc-strip-ch').textContent);
          if (want.some((n, i) => (n || '') !== got[i]) || got.some((n, i) => n && !want[i])) { if (wrong.length < 3) wrong.push('strip names [' + got.join('|') + '] expected [' + Array.from({ length: got.length }, (_, i) => want[i] || '').join('|') + '] in bar ' + loc.bar); }
        }
        fake.currentTime += 0.02; } }
      finally { window.requestAnimationFrame = raf; window.pcSheetMark = oMark; window.pcSheetFollow = oFollow; pcState = null; }
      const secPerBeat = st.win.bar / bpb;
      return { lit: [...lit].sort(), fills: hits.filter(Boolean).length, expect: Math.floor(12 / secPerBeat), calls: hits.length, wrong }; })()`, 100);
  if (sheet) {
    if (sheet.wrong && sheet.wrong.length) events.push({ step: 'chord-grid:sheet', kind: 'chord-grid-sheet', text: sheet.wrong.join(' | ') });
    if (sheet.lit.some(i => i % 2)) events.push({ step: 'chord-grid:sheet', kind: 'chord-grid-sheet', text: `"This bar" lit a "+" cell: ${sheet.lit.join(',')}` });
    if (Math.abs(sheet.fills - sheet.expect) > 2) events.push({ step: 'chord-grid:sheet', kind: 'chord-grid-sheet', text: `the dot filled ${sheet.fills} times in 12 s; one per beat is about ${sheet.expect}` });
  }
  await run('chord-grid:views-back', forgetViews, 10);
  await run('chord-grid:done', `(typeof caFocusActivity === 'function') ? (document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1) : 0`, 100);
}

/* Call the chord (ca-48, 2026-11-05). checks.mjs 1cn runs the engine on a fake
   clock; this is the real page: each of ca-48's four steps, in English and
   Spanish, opens on its drill with Slower pressed (the pinned default), the
   Slower / Normal switch clicks both ways, Start begins a round (the song's own
   audio element, the box, the chord buttons in Call and none in Follow), a real
   space-bar keydown taps in Follow and is cancelled so the page cannot scroll,
   Stop puts the setup screen back with the listeners gone, and a round is ended
   by moving to another step and by switching language. After a reload the
   speed is back on its default. A checkout without ca-48 (the baseline) skips
   it. */
async function chordCallWalk(page, run, events, stats, base) {
  const list = await run('chc:list', `(CLASS_ACTIVITIES.find(a => a.id === 'ca-48') || { steps: [] }).steps.map(s => s.drill || null)`, 10);
  if (!list || !list.length) return;
  const fail = (step, text) => events.push({ step: 'chordcall:' + step, kind: 'chordcall', text });
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('chc:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'chc:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await run('chc:open', 'openClassActivitiesScreen()', 600);
  const K = i => 'ca-48-s' + i;
  const q = (i, sel) => `document.querySelector('#chcr-${K(i)} ${sel}')`;
  const state = i => `(() => { const b = document.getElementById('chcr-${K(i)}'); const s = chordCalls['${K(i)}']; if (!b || !s) return null;
    return { phase: s.phase, slow: s.slow, call: s.M.call, live: chcLive, keyOn: chcKeyFn !== null, keyUp: chcKeyUpFn !== null,
             pressed: [...b.querySelectorAll('[data-chc-slow]')].map(x => x.getAttribute('aria-pressed')), hasStart: !!b.querySelector('[data-chc-start]'),
             picks: b.querySelectorAll('[data-chc-pick]').length, chords: s.M.chords.length, box: (b.querySelector('.chc-next') || {}).id || null,
             nextName: (document.getElementById('chc-nextname-${K(i)}') || {}).textContent || null, hasAudio: !!s.audio, head: b.querySelector('.sdr-head').textContent }; })()`;
  let rounds = 0;
  for (const lang of LANGS) {
    await run('chc:' + lang, `setLang('${lang}')`, 600);
    await run('chc:focus:' + lang, "caFocusActivity('ca-48')", 700);
    for (let i = 0; i < list.length; i++) {
      const w = lang + ' step ' + (i + 1);
      await run('chc:go:' + w, `caFocusGo('ca-48', ${i})`, 600);
      const s0 = await run('chc:state0:' + w, state(i), 10);
      if (!s0) { fail(w, 'the Call the chord drill is not on the step'); continue; }
      if (s0.slow !== true || s0.pressed[0] !== 'true' || s0.pressed[1] !== 'false') fail(w, `opens with the speed ${JSON.stringify(s0.pressed)} (slow=${s0.slow}), not Slower pressed`);
      if (!s0.hasStart || s0.phase !== 'setup' || s0.live !== null) fail(w, `opens on ${s0.phase} with live=${s0.live}, expected the setup screen with nothing running`);
      // The speed switch, both ways.
      await run('chc:normal:' + w, `${q(i, '[data-chc-slow="0"]')}.click()`, 100);
      const sn = await run('chc:normal-state:' + w, state(i), 10);
      if (!sn || sn.slow !== false || sn.pressed[1] !== 'true') fail(w, 'clicking Normal left slow=' + (sn && sn.slow));
      await run('chc:slower:' + w, `${q(i, '[data-chc-slow="1"]')}.click()`, 100);
      const ss = await run('chc:slower-state:' + w, state(i), 10);
      if (!ss || ss.slow !== true || ss.pressed[0] !== 'true') fail(w, 'clicking Slower left slow=' + (ss && ss.slow));
      // Start: a round runs.
      await run('chc:start:' + w, `${q(i, '[data-chc-start]')}.click()`, 900);
      const sp = await run('chc:play-state:' + w, state(i), 10);
      if (!sp || sp.phase !== 'play' || sp.live !== K(i) || !sp.hasAudio || !sp.box) fail(w, 'Start did not begin a round: ' + JSON.stringify(sp));
      else {
        if (sp.call) { if (sp.picks !== sp.chords || sp.nextName !== '?') fail(w, `Call shows ${sp.picks} of ${sp.chords} chord buttons and ${JSON.stringify(sp.nextName)} in the box (expected all of them and "?")`); }
        else {
          if (sp.picks !== 0) fail(w, 'Follow shows chord buttons');
          if (!sp.keyOn || !sp.keyUp) fail(w, 'Follow has no space-bar listeners while it runs');
          // A real space bar: taken (and cancelled so the page does not scroll). Far from any window, so it only says "too early".
          const sp2 = await run('chc:space:' + w, `(() => { const e = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true }); document.body.dispatchEvent(e); const r = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true, repeat: true }); document.body.dispatchEvent(r); return { prevented: e.defaultPrevented, heldPrevented: r.defaultPrevented }; })()`, 50);
          if (!sp2 || !sp2.prevented) fail(w, 'a space bar keydown was not cancelled — the page would scroll');
          if (sp2 && sp2.heldPrevented) fail(w, 'a held space bar (repeat) was cancelled');
        }
      }
      // Stop: back to setup, nothing left running.
      await run('chc:stop:' + w, `${q(i, '[data-chc-stop]')}.click()`, 150);
      const st = await run('chc:stop-state:' + w, state(i), 10);
      if (!st || st.phase !== 'setup' || st.live !== null || st.keyOn || st.keyUp || st.hasAudio || !st.hasStart) fail(w, 'Stop left ' + JSON.stringify(st));
      // A round ends when the student moves to another step.
      await run('chc:restart:' + w, `${q(i, '[data-chc-start]')}.click()`, 700);
      await run('chc:leave:' + w, `caFocusGo('ca-48', ${(i + 1) % list.length})`, 600);
      const sl = await run('chc:leave-state:' + w, state(i), 10);
      if (sl && (sl.phase === 'play' || sl.live !== null || sl.keyOn || sl.keyUp || sl.hasAudio)) fail(w, 'moving to another step left the round running: ' + JSON.stringify(sl));
      await run('chc:back:' + w, `caFocusGo('ca-48', ${i})`, 500);
      rounds++;
    }
    // Switching language mid-round ends it.
    await run('chc:lang-start:' + lang, `caFocusGo('ca-48', 0); 1`, 500);
    await run('chc:lang-go:' + lang, `${q(0, '[data-chc-start]')}.click()`, 700);
    await run('chc:lang-switch:' + lang, `setLang('${lang === 'en' ? 'es' : 'en'}')`, 800);
    const sw = await run('chc:lang-state:' + lang, `(() => { const s = chordCalls['${K(0)}']; return s ? { phase: s.phase, live: chcLive, keyOn: chcKeyFn !== null, hasAudio: !!s.audio } : null; })()`, 10);
    if (sw && (sw.phase === 'play' || sw.live !== null || sw.keyOn || sw.hasAudio)) fail(lang + ' language switch', 'switching language left the round running: ' + JSON.stringify(sw));
  }
  // After a reload the speed is back on its default.
  await run('chc:set-normal', `${q(0, '[data-chc-slow="0"]')} ? ${q(0, '[data-chc-slow="0"]')}.click() : 0`, 100);
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('chc:devBypass2', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'chc:devBypass2' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await run('chc:reopen', 'openClassActivitiesScreen()', 600);
  await run('chc:reopen-focus', "caFocusActivity('ca-48')", 700);
  const rl = await run('chc:reload-state', state(0), 10);
  if (!rl || rl.slow !== true || rl.pressed[0] !== 'true') fail('after a reload', 'the speed is ' + JSON.stringify(rl && rl.pressed) + ' after a reload, expected the default (Slower)');
  stats.chordCallRounds = rounds;
  await run('chc:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Spot the mistake (ca-57, 2026-11-28; app/drills-spot.js). checks.mjs 1fs runs the engine with no sound; this is the
   real page: each of ca-57's two steps opens on its setup screen (the tab, Start, no tap target), Start plays a round
   (the count-in, then the line on the AudioContext clock), a real click on a column once the line has started is the
   answer (the round's dot is filled and the feedback shows), Next starts round 2 with a new mistake, Stop puts the
   setup screen back with nothing playing. After a reload the drill is on its setup screen again (nothing stored). A
   checkout without ca-57 (the baseline) skips it. */
async function spotWalk(page, run, events, stats, base) {
  const fresh = async w => {
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run('spot:devBypass:' + w, 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (/^spot:devBypass/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await run('spot:open:' + w, 'openClassActivitiesScreen()', 600);
    await run('spot:focus:' + w, "caFocusActivity('ca-57')", 700);
  };
  await fresh('first');
  const list = await run('spot:list', `typeof renderSpot === 'function' ? (CLASS_ACTIVITIES.find(a => a.id === 'ca-57') || { steps: [] }).steps.map(s => s.drill || null) : []`, 10);
  if (!list || !list.length) return;
  const fail = (step, text) => events.push({ step: 'spot:' + step, kind: 'spot', text });
  const K = i => 'ca-57-s' + i;
  const state = i => `(() => { const b = document.getElementById('spotr-${K(i)}'); const s = spots['${K(i)}']; if (!b || !s) return null;
    return { phase: s.phase, idx: s.idx, res: s.res.slice(), playing: s.playing, answered: !!s.answer, voices: s.voices.length, timers: s.timers.length,
             started: s.playing ? getAudioCtx().currentTime >= s.lineAt : null, taps: b.querySelectorAll('[data-spot-pick]').length,
             hasStart: !!b.querySelector('[data-spot-start]'), fb: (b.querySelector('.spot-fb') || {}).textContent || '', items: s.M.items.length }; })()`;
  let steps = 0;
  for (let i = 0; i < list.length; i++) {
    const w = 'step ' + (i + 1);
    await run('spot:go:' + w, `caFocusGo('ca-57', ${i})`, 600);
    const s0 = await run('spot:state0:' + w, state(i), 10);
    if (!s0) { fail(w, 'the Spot the mistake drill is not on the step'); continue; }
    if (s0.phase !== 'setup' || !s0.hasStart || s0.taps !== 0 || s0.playing) fail(w, 'opens on ' + JSON.stringify(s0) + ', expected the setup screen with no tap target and nothing playing');
    await run('spot:start:' + w, `document.querySelector('#spotr-${K(i)} [data-spot-start]').click()`, 300);
    let sp = null;
    for (let k = 0; k < 40; k++) {   // the line's first note: notes loaded, then a bar of count-in (about 2.5 s)
      sp = await run('spot:wait:' + w, state(i), 200);
      if (sp && (sp.started || !sp.playing)) break;
    }
    if (!sp || sp.phase !== 'round' || sp.taps !== sp.items) { fail(w, 'Start did not begin a round with a tap target per position: ' + JSON.stringify(sp)); continue; }
    if (sp.playing && sp.voices === 0) fail(w, 'the line is "playing" with no notes scheduled');
    // A real click on a column: the answer.
    await run('spot:tap:' + w, `document.querySelector('#spotr-${K(i)} [data-spot-pick="1"]').click()`, 200);
    const st = await run('spot:tapped:' + w, state(i), 10);
    if (!st || !st.answered || st.res.length !== 1 || !/^(hit|miss)$/.test(st.res[0]) || !st.fb || st.playing) fail(w, 'a tap on a column did not answer round 1: ' + JSON.stringify(st));
    await run('spot:next:' + w, `document.querySelector('#spotr-${K(i)} [data-spot-next]').click()`, 300);
    const sn = await run('spot:next-state:' + w, state(i), 10);
    if (!sn || sn.phase !== 'round' || sn.idx !== 1 || sn.answered || sn.taps !== sn.items) fail(w, 'Next did not move to round 2: ' + JSON.stringify(sn));
    await run('spot:stop:' + w, `document.querySelector('#spotr-${K(i)} [data-spot-stop]').click()`, 150);
    const ss = await run('spot:stop-state:' + w, state(i), 10);
    if (!ss || ss.phase !== 'setup' || ss.playing || ss.voices || ss.timers || !ss.hasStart) fail(w, 'Stop left ' + JSON.stringify(ss));
    steps++;
  }
  // Start, then a reload: the drill opens on its setup screen again, nothing kept.
  await run('spot:restart', `caFocusGo('ca-57', 0); document.querySelector('#spotr-${K(0)} [data-spot-start]').click(); 1`, 600);
  await fresh('reload');
  const rl = await run('spot:reload-state', state(0), 10);
  if (!rl || rl.phase !== 'setup' || rl.res.length || rl.playing) fail('after a reload', 'expected the setup screen with no rounds: ' + JSON.stringify(rl));
  stats.spotSteps = steps;
  await run('spot:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* The tuning quiz (ca-92's last step, 2026-12-22; app/tunequiz.js) on the real page; checks.mjs 1gp runs its rules with a
   stand-in guitar. Part 2 (ca-101) is locked for a student; the quiz step has no Got it; a missed question adds one; the real
   guitar (3D or flat, whichever this Chrome gets) loads and draws; holding Tighten turns the string and letting go stops
   it; closing the card removes the guitar and keeps the strings; six in tune pass, tick the step and open Part 2. The dev
   bypass is never locked, so the walk plays a student by answering isGatePreviewer itself. A checkout without it skips. */
async function tuneQuizWalk(page, run, events, stats, base) {
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('tunequiz:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'tunequiz:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  if (!await run('tunequiz:here', `typeof renderTuneQuiz === 'function'`, 10)) return;
  const fail = (step, text) => events.push({ step: 'tunequiz:' + step, kind: 'tunequiz', text });
  const K = 'ca-92-s3', btn = (what, n) => `document.querySelector('#tqz-${K} [data-tq="${what}"]${n === undefined ? '' : `[data-n="${n}"]`}')`;
  const state = `(() => { const s = tuneQuizzes['${K}']; return s ? { phase: s.phase, q: s.q.length, c: s.g ? s.g.c.slice() : null, ready: !!(s.guitar && s.guitar.info.kind),
    kind: s.guitar ? s.guitar.info.kind : '', shown: !!document.querySelector('.tqz-guitar .tqz-host'), hosts: document.querySelectorAll('.tqz-host').length, failed: s.failed } : null; })()`;
  await run('tunequiz:student', `(isGatePreviewer = () => false, openClassActivitiesScreen(), 1)`, 600);
  await run('tunequiz:locked', `caFocusActivity('ca-101')`, 700);
  const lock = `(() => { const c = document.querySelector('.ca-card[open]'); return { shut: !!c && !!c.querySelector('.ca-needs-pass'), steps: c ? c.querySelectorAll('.ca-focus-dot').length : -1 }; })()`;
  const l0 = await run('tunequiz:lock', lock, 10);
  if (!l0 || !l0.shut || l0.steps !== 0) fail('Part 2 before the pass', JSON.stringify(l0) + ', expected the locked note and no steps');
  await run('tunequiz:open', `caFocusActivity('ca-92')`, 700);
  /* Step 3's main button (step.link, 2026-12-30): the simulator opens over the step, and Back returns to it. */
  await run('tunequiz:simStep', `caFocusGo('ca-92', 2)`, 600);
  await run('tunequiz:simOpen', `(() => { const b = document.querySelector('.ca-card[open] .ca-step:not(.ca-step-collapsed) .ca-step-go'); if (b) b.click(); return 1; })()`, 700);
  const sim = await run('tunequiz:simUp', `(() => { const up = !!document.querySelector('#sim-layer .sim-frame'), b = document.getElementById('sim-back'); if (b) b.click(); return { up, back: !!b && !document.getElementById('sim-layer') && !!document.querySelector('.ca-card[open] .ca-step-go') }; })()`, 600);
  if (!sim || !sim.up || !sim.back) fail('the simulator button', JSON.stringify(sim) + ', expected the simulator over step 3, then step 3 again');
  await run('tunequiz:step', `caFocusGo('ca-92', 3)`, 600);
  if (await run('tunequiz:gotit', `!!document.querySelector('.ca-card[open] .ca-step:not(.ca-step-collapsed) .ca-focus-next')`, 10)) fail('the quiz step', 'shows a Got it button before the pass');
  await run('tunequiz:start', `${btn('start')}.click()`, 200);
  for (let i = 0; i < 5; i++) {
    await run('tunequiz:answer' + i, `(() => { const s = tuneQuizzes['${K}'], a = s.q[s.i].answer; document.querySelector('#tqz-${K} [data-tq="pick"][data-n="' + (${i} === 0 ? (a + 1) % 4 : a) + '"]').click(); return 1; })()`, 100);
    await run('tunequiz:next' + i, `${btn('next')}.click()`, 100);
  }
  let s = null;
  for (let k = 0; k < 60; k++) { s = await run('tunequiz:load', state, 250); if (!s || s.ready || s.failed) break; }
  if (!s || s.phase !== 'tune' || s.q !== 5 || !s.ready || !s.shown) { fail('the guitar', 'after four right and one miss: ' + JSON.stringify(s)); return; }
  await run('tunequiz:hold', `(${btn('turn', 1)}.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })), 1)`, 900);
  await run('tunequiz:release', `(window.dispatchEvent(new PointerEvent('pointerup')), 1)`, 50);
  const t1 = await run('tunequiz:turned', state, 400), t2 = await run('tunequiz:still', state, 10);
  if (!t1 || !(t1.c[0] > s.c[0] + 10) || t1.c[0] !== t2.c[0]) fail('holding Tighten', `low E went ${s.c[0]} -> ${t1 && t1.c[0]} -> ${t2 && t2.c[0]} cents, expected up, then still`);
  await run('tunequiz:close', `document.querySelector('.ca-bar-back').click()`, 500);
  const cl = await run('tunequiz:closed', state, 10);
  if (!cl || cl.hosts !== 0 || cl.ready || !cl.c || cl.c[0] !== t2.c[0]) fail('closing the card', JSON.stringify(cl) + ', expected no guitar left and the strings where they were');
  /* Reopened by its own title, which redraws nothing: the guitar has to come back by itself. */
  await run('tunequiz:reopen', `document.querySelector('.ca-card[data-id="ca-92"] > summary').click()`, 700);
  for (let k = 0; k < 60; k++) { s = await run('tunequiz:reload', state, 250); if (!s || s.ready || s.failed) break; }
  if (!s || !s.ready || !s.shown) fail('reopening the card by its title', JSON.stringify(s) + ', expected the guitar back');
  await run('tunequiz:tune', `(tuneQuizzes['${K}'].g.c = [0, 0, 0, 0, 0, 0], ${btn('check')}.click(), 1)`, 700);   // the pass shows at once: no strum (Jonathan, 2026-12-22)
  const won = await run('tunequiz:won', `({ phase: tuneQuizzes['${K}'].phase, pass: tuneQuizPassed('ca-92'), step: caStepDone['ca-92:3'] === true, done: classActivities['ca-92'] === true })`, 10);
  if (!won || won.phase !== 'won' || !won.pass || !won.step || !won.done) fail('six strings in tune', JSON.stringify(won));
  await run('tunequiz:part2', `caFocusActivity('ca-101')`, 700);
  const l1 = await run('tunequiz:unlocked', lock, 10);
  if (!l1 || l1.shut || l1.steps !== 4) fail('Part 2 after the pass', JSON.stringify(l1) + ', expected its four steps');
  stats.tuneQuiz = s && s.kind;
  await run('tunequiz:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Name the power chord (ca-49, 2026-11-05). checks.mjs 1co recomputes every
   answer and runs the state machine; this is the real page, in English and
   Spanish: step 1 is a Note Call on frets 5-12, steps 2-4 are the pcname drill.
   Every step's board draws all six strings (Jonathan, 2026-11-11); a name
   card lights the three dots of the chord's shape.
   Each opens with Show answer ON on a language's first step (the pinned default; the choice is then remembered per browser), the switch clicks both
   ways, Start deals a card, a REAL click on the right chord button (name) or
   the right fret's hit zone (fret, either string) scores a hit and a wrong one
   a miss that waits for Next, Stop puts the setup screen back, and a round is
   ended by another step and by a language switch. The Show answer choice is
   remembered per browser: after a reload it is still what was clicked. A
   checkout without ca-49 (the baseline) skips it. */
async function powerNameWalk(page, run, events, stats, base) {
  const list = await run('pwn:list', `(CLASS_ACTIVITIES.find(a => a.id === 'ca-49') || { steps: [] }).steps.map(s => s.drill || null)`, 10);
  if (!list || !list.length) return;
  const fail = (step, text) => events.push({ step: 'pcname:' + step, kind: 'pcname', text });
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('pwn:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'pwn:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await run('pwn:clear', `(function(){ try { localStorage.removeItem('pwnAnswer'); } catch (e) {} return 1; })()`, 10);
  await run('pwn:open', 'openClassActivitiesScreen()', 600);
  const K = i => 'ca-49-s' + i;
  const q = (i, sel) => `document.querySelector('#pwn-${K(i)} ${sel}')`;
  const state = i => `(() => { const b = document.getElementById('pwn-${K(i)}'); const s = powerNames['${K(i)}']; if (!b || !s) return null;
    return { phase: s.phase, answer: s.answer, mode: s.cfg.mode, pressed: [...b.querySelectorAll('[data-pwn-answer]')].map(x => x.getAttribute('aria-pressed')), hasStart: !!b.querySelector('[data-pwn-start]'),
             picks: [...b.querySelectorAll('[data-pwn-pick]')].map(x => x.getAttribute('data-pwn-pick')), hits: b.querySelectorAll('.fg-hit').length, rows: ['highE', 'B', 'G', 'D', 'A', 'lowE'].filter(k => document.getElementById('fgm-${K(i)}-' + k + '-0')).length, asked: b.querySelectorAll('.fg-marker.pwn-ask').length, idx: s.idx, res: s.res || [],
             cardMode: s.cards ? s.cards[s.idx].mode : null, note: s.cards ? s.cards[s.idx].note : null, nextHidden: (document.getElementById('pwn-next-${K(i)}') || { hidden: null }).hidden }; })()`;
  let steps = 0;
  const NAMES12 = ['E5', 'F5', 'F♯5', 'G5', 'G♯5', 'A5', 'A♯5', 'B5', 'C5', 'C♯5', 'D5', 'D♯5'];
  for (const lang of LANGS) {
    await run('pwn:clear:' + lang, `(function(){ try { localStorage.removeItem('pwnAnswer'); } catch (e) {} return 1; })()`, 10);   // a language's first pcname step opens on the default
    await run('pwn:' + lang, `setLang('${lang}')`, 600);
    await run('pwn:focus:' + lang, "caFocusActivity('ca-49')", 700);
    // Step 1: Note Call, frets 5-12.
    await run('pwn:go1:' + lang, `caFocusGo('ca-49', 0)`, 600);
    const nc = await run('pwn:nc:' + lang, `(() => { const s = noteCalls['ca-49-s0']; return s ? { min: s.cfg.minFret, max: s.cfg.maxFret, strings: s.cfg.strings.join(','), power: s.cfg.power, all: s.cfg.allStrings, box: !!document.getElementById('ncr-ca-49-s0') } : null; })()`, 10);
    if (!nc || nc.min !== 5 || nc.max !== 12 || nc.strings !== 'lowE,A' || nc.power || nc.all !== true || !nc.box) fail(lang + ' step 1', 'the Note Call step is ' + JSON.stringify(nc) + ', expected frets 5-12 on the low E and A strings, on the six-string board');
    steps++;
    for (let i = 1; i < list.length; i++) {
      const w = lang + ' step ' + (i + 1);
      await run('pwn:go:' + w, `caFocusGo('ca-49', ${i})`, 600);
      const s0 = await run('pwn:state0:' + w, state(i), 10);
      if (!s0) { fail(w, 'the drill is not on the step'); continue; }
      // The first step of a language opens on the default (On). The choice is remembered per browser, like Note Call's: after the Off clicked on step 2 the later steps open Off.
      const wantOn = i === 1;
      if (s0.answer !== wantOn || s0.pressed[0] !== String(wantOn) || s0.pressed[1] !== String(!wantOn)) fail(w, `opens with Show answer ${JSON.stringify(s0.pressed)}, expected ${wantOn ? 'On (the default)' : 'Off (the choice made on step 2)'}`);
      if (!s0.hasStart || s0.phase !== 'setup') fail(w, 'opens on ' + s0.phase);
      await run('pwn:off:' + w, `${q(i, '[data-pwn-answer="0"]')}.click()`, 100);
      const so = await run('pwn:off-state:' + w, state(i), 10);
      if (!so || so.answer !== false || so.pressed[1] !== 'true') fail(w, 'clicking Off left answer=' + (so && so.answer));
      await run('pwn:on:' + w, `${q(i, '[data-pwn-answer="1"]')}.click()`, 100);
      const sn = await run('pwn:on-state:' + w, state(i), 10);
      if (!sn || sn.answer !== true || sn.pressed[0] !== 'true') fail(w, 'clicking On left answer=' + (sn && sn.answer));
      await run('pwn:off2:' + w, `${q(i, '[data-pwn-answer="0"]')}.click()`, 100);
      // Start (scored): one right answer by a real click, one wrong, then Next.
      await run('pwn:start:' + w, `${q(i, '[data-pwn-start]')}.click()`, 300);
      const sp = await run('pwn:play:' + w, state(i), 10);
      if (!sp || sp.phase !== 'play' || sp.cardMode == null) { fail(w, 'Start did not deal a card: ' + JSON.stringify(sp)); continue; }
      const mode = list[i].mode;
      if (sp.rows !== 6) fail(w, 'the board draws ' + sp.rows + ' strings, expected all six');
      if (sp.cardMode === 'name' && sp.asked !== 3) fail(w, 'a name card lights ' + sp.asked + ' dots, expected the root, the 5th and the octave');
      if (mode === 'name' && (JSON.stringify(sp.picks) !== JSON.stringify(NAMES12) || sp.hits !== 0)) fail(w, `name step shows buttons ${JSON.stringify(sp.picks)} and ${sp.hits} board taps; expected the 12 names in fret order and none on the board`);
      if (mode === 'fret' && (sp.picks.length !== 0 || sp.hits !== 2 * (list[i].maxFret - list[i].minFret + 1))) fail(w, `fret step shows ${sp.picks.length} name buttons and ${sp.hits} board taps; expected none and ${2 * (list[i].maxFret - list[i].minFret + 1)}`);
      // A right answer, by a real click.
      const click = (right) => `(() => { const s = powerNames['${K(i)}'], c = s.cards[s.idx];
        if (c.mode === 'name') { const want = ${right} ? c.note : PWN_NAMES.find(n => n !== c.note); document.querySelector('#pwn-${K(i)} [data-pwn-pick="' + want + '"]').click(); return 'name'; }
        const spots = pwnSpotsOf(s, c); const bad = [['lowE', 0], ['lowE', 1], ['A', 0], ['A', 1]].find(([k, f]) => sdNoteAt(k, f) + '5' !== c.note);
        const tgt = ${right} ? spots[0] : { k: bad[0], f: bad[1] };
        const rect = [...document.querySelectorAll('#pwn-${K(i)} .fg-hit')].find(r => (r.getAttribute('onclick') || '').indexOf("'" + tgt.k + "'," + tgt.f + ")") >= 0);
        if (!rect) return 'no rect'; rect.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'fret'; })()`;
      const r1 = await run('pwn:right:' + w, click(true), 100);
      const a1 = await run('pwn:right-state:' + w, state(i), 10);
      if (!a1 || a1.res[0] !== 'hit') fail(w, `a real click on the right answer (${r1}) scored ${a1 && a1.res[0]}`);
      await sleep(900);   // a hit moves on by itself
      const a2 = await run('pwn:moved:' + w, state(i), 10);
      if (!a2 || a2.idx !== 1) fail(w, 'a right answer did not move on by itself (card ' + (a2 && a2.idx) + ')');
      const r2 = await run('pwn:wrong:' + w, click(false), 100);
      const a3 = await run('pwn:wrong-state:' + w, state(i), 10);
      if (!a3 || a3.res[1] !== 'miss' || a3.nextHidden !== false) fail(w, `a real click on a wrong answer (${r2}) scored ${a3 && a3.res[1]} with Next ${a3 && (a3.nextHidden ? 'hidden' : 'shown')}`);
      // Another browser tab and back keeps the round: same card, same score (Jonathan, 2026-11-09).
      await run('pwn:hide:' + w, `(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); return 1; })()`, 200);
      const ah = await run('pwn:hide-state:' + w, state(i), 10);
      if (!ah || ah.phase !== 'play' || ah.idx !== a3.idx || JSON.stringify(ah.res) !== JSON.stringify(a3.res) || ah.nextHidden !== false) fail(w, 'a hidden tab changed the round: ' + JSON.stringify(ah && { phase: ah.phase, idx: ah.idx, res: ah.res, next: ah.nextHidden }) + ' (expected play, card ' + (a3 && a3.idx) + ', ' + JSON.stringify(a3 && a3.res) + ', Next shown)');
      await run('pwn:next:' + w, `${q(i, '[data-pwn-next]')}.click()`, 150);
      const a4 = await run('pwn:next-state:' + w, state(i), 10);
      if (!a4 || a4.idx !== 2) fail(w, 'Next did not move on (card ' + (a4 && a4.idx) + ')');
      // Stop: the setup screen.
      await run('pwn:stop:' + w, `${q(i, '[data-pwn-stop]')}.click()`, 150);
      const st = await run('pwn:stop-state:' + w, state(i), 10);
      if (!st || st.phase !== 'setup' || !st.hasStart) fail(w, 'Stop left ' + JSON.stringify(st));
      // A round ends when the student moves to another step.
      await run('pwn:restart:' + w, `${q(i, '[data-pwn-start]')}.click()`, 300);
      await run('pwn:leave:' + w, `caFocusGo('ca-49', ${i === list.length - 1 ? 1 : i + 1})`, 600);
      const sl = await run('pwn:leave-state:' + w, state(i), 10);
      if (sl && sl.phase === 'play') fail(w, 'moving to another step left the round running');
      await run('pwn:back:' + w, `caFocusGo('ca-49', ${i})`, 500);
      steps++;
    }
    // Switching language mid-round ends it.
    await run('pwn:lang-go:' + lang, `caFocusGo('ca-49', 1); 1`, 500);
    await run('pwn:lang-start:' + lang, `${q(1, '[data-pwn-start]')}.click()`, 300);
    await run('pwn:lang-switch:' + lang, `setLang('${lang === 'en' ? 'es' : 'en'}')`, 800);
    const sw = await run('pwn:lang-state:' + lang, `(() => { const s = powerNames['${K(1)}']; return s ? { phase: s.phase, timer: !!s.timer } : null; })()`, 10);
    if (sw && (sw.phase === 'play' || sw.timer)) fail(lang + ' language switch', 'switching language left the round running: ' + JSON.stringify(sw));
  }
  // Show answer is remembered per browser: the Off clicked above is still Off after a reload, and On comes back when clicked.
  await run('pwn:reload-pref', `(function(){ try { return localStorage.getItem('pwnAnswer'); } catch (e) { return null; } })()`, 10);
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('pwn:devBypass2', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'pwn:devBypass2' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await run('pwn:reopen', 'openClassActivitiesScreen()', 600);
  await run('pwn:reopen-focus', "caFocusActivity('ca-49')", 700);
  await run('pwn:reopen-go', "caFocusGo('ca-49', 1)", 600);
  const rl = await run('pwn:reload-state', state(1), 10);
  if (!rl || rl.answer !== false || rl.pressed[1] !== 'true') fail('after a reload', 'Show answer is ' + JSON.stringify(rl && rl.pressed) + ' after a reload, expected Off (what was clicked last and remembered)');
  await run('pwn:restore', `(function(){ try { localStorage.removeItem('pwnAnswer'); } catch (e) {} return 1; })()`, 10);
  stats.pwnSteps = steps;
  await run('pwn:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Recording switch (recordingVersions, 2026-10-30 — the Jimi Hendrix / Neil
   Young switch on the Watchtower play-alongs). checks.mjs 1cc renders every
   recording through the real app.js; this clicks the switch for real. For each
   card with versions: it opens on the card's own recording with nothing saved,
   one press moves to the other recording (the other track, the pressed button,
   the Guitar switch only where that track has a full mix, the choice saved for
   the whole song), a second press moves back, and after a page reload the
   saved choice is still the one showing. Leaves nothing saved. Teacher-only
   cards (ca-40) are not walked: a student cannot open them; 1cc renders them. A checkout
   without recording versions (the baseline) skips it. */
async function recordingWalk(page, run, events, stats, base) {
  const cards = await run('recording:list', `typeof caRecordingSwitchHtml === 'function' ? CLASS_ACTIVITIES.filter(a => a.recordingVersions && !a.teacherOnly).map(a => ({ id: a.id, group: a.recordingGroup, label: a.recordingLabel })) : []`, 20);
  if (!cards || !cards.length) return;
  const fail = (id, text) => events.push({ step: 'recording:' + id, kind: 'recording-switch', text });
  await run('recording:own-views', pickOwnViews(JSON.stringify(cards.map(c => c.id))), 10);
  const state = `(() => { const q = s => document.querySelector('.ca-card[open] ' + s); const sw = q('.ca-rec-switch'); if (!sw) return { missing: true };
    const L = pcLayout(pcActivity(q('.pc')));
    return { pressed: [...sw.querySelectorAll('button')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent.trim()), track: Object.keys(SNIPPET_TRACKS).find(k => SNIPPET_TRACKS[k] === L.tr),
             secs: L.sections.length, chips: document.querySelectorAll('.ca-card[open] .pc-sec').length, guitar: !!q('.pc-guitar'), full: snippetHasFull(L.tr), saved: localStorage.getItem('caRecordingModes'),
             names: q('.chord-grid') ? q('.chord-grid').querySelectorAll('.tab-chord-btn').length : null,
             dir: q('.pc-dir') ? q('.pc-dir').textContent.trim() : '', strumDir: tf(caView(pcActivity(q('.pc'))).card, 'directions') || t('ca.cardStrumDirections') }; })()`;   // the card's own line (card.directions, 2026-11-27), else the every-strum key
  // ca-29 draws a strum on every eighth with its chord name (Jonathan, 2026-10-28 for Jimi, 10-30 for Neil): one lap of its first section shows
  // 14 names on Jimi's recording (the bar-2 rest is empty) and 16 on Neil Young's, and the directions say each strum has its name.
  const LAP_NAMES = { 'ca-29': { jimi: 14, neil: 16 } };
  const strums = (id, st, where) => {
    const pin = LAP_NAMES[id]; if (!pin || !st || st.missing) return;
    const want = pin[/-neil$/.test(st.track) ? 'neil' : 'jimi'];
    if (st.names !== want) fail(id, where + ': a lap shows ' + st.names + ' chord names on ' + st.track + ', expected ' + want);
    if (!st.dir.startsWith(st.strumDir) || /once|una vez|donde empieza cada/i.test(st.dir)) fail(id, where + ': the directions read ' + JSON.stringify(st.dir.slice(0, 70)) + ', not the card\'s own line (or the every-strum key)');
  };
  const press = `(() => { const b = [...document.querySelector('.ca-card[open] .ca-rec-switch').querySelectorAll('button')].find(x => x.getAttribute('aria-pressed') !== 'true'); b.click(); return 1; })()`;
  await run('recording:open', 'openClassActivitiesScreen()', 600);
  await run('recording:clear', `(localStorage.removeItem('caRecordingModes'), caRecordingModes = {}, 1)`, 10);
  for (const { id, group, label } of cards) {
    await run('recording:' + id + ':open', "caFocusActivity('" + id + "')", 500);
    const a = await run('recording:' + id + ':default', state, 10);
    if (!a || a.missing) { fail(id, 'the recording switch is not on the card'); continue; }
    if (a.pressed[0] !== label) fail(id, 'opens with ' + JSON.stringify(a.pressed) + ' pressed, not the card\'s own recording ' + JSON.stringify(label));
    if (a.chips !== a.secs) fail(id, 'shows ' + a.chips + ' section buttons for ' + a.secs + ' sections');
    strums(id, a, 'on Jimi, first open');
    if (a.pressed.length !== 1 || a.saved) fail(id, 'opens with ' + JSON.stringify(a.pressed) + ' pressed and ' + a.saved + ' saved — it should open on the card\'s own recording with nothing saved');
    await run('recording:' + id + ':press', press, 500);
    const b = await run('recording:' + id + ':other', state, 10);
    if (!b || b.missing) { fail(id, 'the switch is gone after one press'); continue; }
    if (b.track === a.track || b.pressed[0] === a.pressed[0] || b.pressed.length !== 1) fail(id, 'one press left ' + a.track + ' playing / ' + JSON.stringify(b.pressed) + ' pressed');
    if (b.chips !== b.secs) fail(id, 'after one press: ' + b.chips + ' section buttons for ' + b.secs + ' sections');
    strums(id, b, 'after one press');
    if (b.guitar !== b.full) fail(id, 'the Guitar switch is ' + (b.guitar ? 'shown' : 'missing') + ' on ' + b.track + ', which ' + (b.full ? 'has' : 'has no') + ' full mix');
    let saved = null; try { saved = JSON.parse(b.saved || '{}')[group]; } catch (e) { /* reported below */ }
    if (!saved) fail(id, 'the choice was not saved for the song (' + b.saved + ')');
    // Reload: the saved choice must still be the one showing.
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run('recording:' + id + ':devBypass', 'devBypass()', 3500);
    // The app downgrades this benign browser warning to console.warn (app.js, near the top); a second boot trips it.
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'recording:' + id + ':devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await run('recording:' + id + ':own-views-again', pickOwnViews(JSON.stringify(cards.map(c => c.id))), 10);   // a load opens on Lyrics/Chords again (THE CHOICE)
    await run('recording:' + id + ':reopen', "caFocusActivity('" + id + "')", 700);
    const c = await run('recording:' + id + ':after-reload', state, 10);
    if (!c || c.missing || c.track !== b.track || c.pressed[0] !== b.pressed[0]) fail(id, 'after a reload the card shows ' + (c && c.track) + ' / ' + JSON.stringify(c && c.pressed) + ', not the saved ' + b.track);
    strums(id, c, 'after a reload');
    await run('recording:' + id + ':back', press, 500);
    const d = await run('recording:' + id + ':restored', state, 10);
    if (!d || d.track !== a.track || d.pressed[0] !== a.pressed[0]) fail(id, 'a second press did not return to ' + a.track);
    strums(id, d, 'back on Jimi');
    stats.recordingClicks = (stats.recordingClicks || 0) + 1;
    await run('recording:' + id + ':reset', `(localStorage.removeItem('caRecordingModes'), caRecordingModes = {}, 1)`, 10);
  }
  await run('recording:views-back', forgetViews, 10);
  await run('recording:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Card views (card.otherViews, 2026-11-17 — the Chords / Tab / Lyrics switch,
   app/cards-views.js). checks.mjs 1er renders every view; this clicks the switch
   for real. For each card with views: it opens on its lyrics
   view when it has one, else on its own view; with the song playing, each press shows that view (a sheet, a chord
   grid or a tab), keeps the same player and audio element playing, and lights
   the new view; the choice is kept for that card on the page, never in localStorage; after a page reload the card
   opens on its default view again (Jonathan, 2026-12-11: Lyrics/Chords "automatically selected"); the switch row is
   one line in English and Spanish, Lyrics/Chords first among the rhythm views. A card with parts (ca-90, THE PARTS
   in app/cards-views.js) lists its parts first; a rhythm view is pressed through the Rhythm button. A checkout without
   card views skips it. */
async function cardViewsWalk(page, run, events, stats, base) {
  const cards = await run('cardviews:list', `typeof caViewSwitchHtml === 'function' ? CLASS_ACTIVITIES.filter(a => caCardViewList(a).length > 1 && !a.teacherOnly).map(a => ({ id: a.id, own: caCardViewOwn(a.card), list: caCardViewList(a) })) : []`, 20);
  if (!cards || !cards.length) return;
  const fail = (id, text) => events.push({ step: 'cardviews:' + id, kind: 'card-view-switch', text });
  const state = `(() => { const q = s => document.querySelector('.ca-card[open] ' + s); const sw = q('.ca-view-switch'); if (!sw) return { missing: true };
    const btns = [...sw.querySelectorAll('button[data-view]')], h = btns.length ? btns[0].getBoundingClientRect().height : 0;   /* THE PARTS (ca-90): the Rhythm button has no data-view */
    return { pressed: btns.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.view),
             drew: q('.pc-sheet') ? 'lyrics' : q('.pc-tab [data-beat]') ? 'chords' : q('.pc-tab [data-seq]') ? 'tab' : 'nothing',
             chips: document.querySelectorAll('.ca-card[open] .pc-sec').length, secs: (L => L.rounds ? (L.rounds.length > 1 ? L.rounds.length : 0) : L.sections.length)(pcLayout(pcActivity(q('.pc')))),   /* a rounds card has a button per round; ca-54's ONE round has none (Play starts it) */
             oneLine: sw.getBoundingClientRect().height <= h * 1.5, playerTop: q('.pc-player').getBoundingClientRect().top - sw.getBoundingClientRect().bottom,
             saved: localStorage.getItem('caCardViews'), order: btns.map(b => b.dataset.view),
             rhythm: (r => r ? { pressed: r.getAttribute('aria-pressed') === 'true', views: btns.filter(b => !['advanced', 'lead'].includes(b.dataset.view)).length } : null)(sw.querySelector('button[data-part="rhythm"]')), playing: !!(pcState && pcState.root === q('.pc')),
             st: pcState && pcState.__smk, el: pcState && pcState.audio && pcState.audio.__smk, paused: pcState && pcState.audio ? pcState.audio.paused : null,
             lit: !!(q('.pc-tab .beat-now') || q('.pc-strip-cell.now')) }; })()`;
  /* THE PARTS (app/cards-views.js, ca-90): a part shown hides the rhythm row, so a rhythm view is pressed after Rhythm. */
  const press = view => `(() => { const q = () => document.querySelector('.ca-card[open] .ca-view-switch button[data-view="${view}"]'); let b = q();
    if (!b) { const r = document.querySelector('.ca-card[open] .ca-view-switch button[data-part="rhythm"]'); if (r && r.getAttribute('aria-pressed') !== 'true') { r.click(); b = q(); } }
    if (!b) return 0; b.click(); return 1; })()`;
  const PARTS = ['advanced', 'lead'], drawsAs = v => PARTS.includes(v) ? 'tab' : v;   // a part draws a tab
  /* A part card with ONE rhythm view (ca-93 Maggot Brain: Rhythm is its own tab) shows the Part row only: its Rhythm
     button stands for that view (no rhythm row, no data-view button for it). Read the Rhythm button as the own view's. */
  const asViews = (x, own) => {
    if (!x || x.missing || !x.rhythm || x.rhythm.views) return x;
    return { ...x, pressed: x.rhythm.pressed ? [own, ...x.pressed] : x.pressed, order: [...x.order, own] };
  };
  const pressOwnOnly = `(() => { const r = document.querySelector('.ca-card[open] .ca-view-switch button[data-part="rhythm"]'); if (!r) return 0; r.click(); return 1; })()`;
  const clear = `(caCardViewModes = {}, 1)`;
  await run('cardviews:open', 'openClassActivitiesScreen()', 600);
  await run('cardviews:clear', clear, 10);
  for (const { id, own, list } of cards) {
    const opens = list.includes('lyrics') ? 'lyrics' : own;
    for (const lang of ['en', 'es']) {
      await run('cardviews:' + id + ':' + lang, `(setLang('${lang}'), 1)`, 300);
      await run('cardviews:' + id + ':open-' + lang, "caFocusActivity('" + id + "')", 500);
      const a = asViews(await run('cardviews:' + id + ':default-' + lang, state, 10), own);
      if (!a || a.missing) { fail(id, 'the view switch is not on the card (' + lang + ')'); continue; }
      if (JSON.stringify(a.pressed) !== JSON.stringify([opens]) || a.drew !== opens || a.saved) fail(id, `opens (${lang}) with ${JSON.stringify(a.pressed)} pressed, drawing ${a.drew}, ${a.saved} saved — it should open on ${opens} with nothing saved`);
      if (!a.oneLine) fail(id, `the switch row wraps onto two lines (${lang})`);
      if (JSON.stringify(a.order) !== JSON.stringify(list) || (list.includes('lyrics') && a.order.filter(v => !PARTS.includes(v))[0] !== 'lyrics')) fail(id, `the switch's buttons are ${JSON.stringify(a.order)} (${lang}), want ${JSON.stringify(list)} with Lyrics/Chords first`);
    }
    await run('cardviews:' + id + ':en', `(setLang('en'), 1)`, 300);
    await run('cardviews:' + id + ':reopen', "caFocusActivity('" + id + "')", 500);
    // Play, then press every other view and back to the card's own, the song going on.
    await run('cardviews:' + id + ':play', `(() => { document.querySelector('.ca-card[open] .pc-play').click(); return 1; })()`, 5000);
    // A song can open on bars before the card's first (Luna: about 10 s at Slower): press once its own view lights.
    let litOwn = false;
    for (let i = 0; i < 60 && !litOwn; i++) litOwn = await run('cardviews:' + id + ':wait-lit', `!!(pcState && pcState.si >= 0)`, 500);
    if (!litOwn) fail(id, 'the song never lit a place in its own view (30 s after the count-in)');
    await run('cardviews:' + id + ':tag', `(() => { if (pcState){ pcState.__smk = 'st1'; pcState.audio.__smk = 'el1'; } return !!pcState; })()`, 10);
    let last = null;
    for (const view of [...list.filter(v => v !== own), own]) {
      if (!await run('cardviews:' + id + ':press-' + view, press(view), 700) && !(view === own && await run('cardviews:' + id + ':press-rhythm', pressOwnOnly, 700))) { fail(id, 'no ' + view + ' button'); continue; }
      const b = asViews(await run('cardviews:' + id + ':after-' + view, state, 10), own);
      if (!b || b.missing) { fail(id, 'the switch is gone after pressing ' + view); continue; }
      if (JSON.stringify(b.pressed) !== JSON.stringify([view]) || b.drew !== drawsAs(view)) fail(id, `after pressing ${view}: ${JSON.stringify(b.pressed)} pressed, drawing ${b.drew}`);
      if (b.chips !== b.secs) fail(id, `after pressing ${view}: ${b.chips} section buttons for ${b.secs} sections`);
      if (!b.playing || b.st !== 'st1' || b.el !== 'el1' || b.paused) fail(id, `pressing ${view} stopped or restarted the song (playing ${b.playing}, same player ${b.st === 'st1'}, same audio element ${b.el === 'el1'}, paused ${b.paused})`);
      if (!b.lit) fail(id, `after pressing ${view} nothing is lit in the new view`);
      if (b.saved) fail(id, `after pressing ${view} localStorage holds caCardViews ${b.saved} — the choice is for the page only`);
      last = view;
    }
    await run('cardviews:' + id + ':stop', `(() => { if (pcState) pcStop(); return 1; })()`, 100);
    // Leave it on another view, then reload: that view must be the one showing.
    const other = list.find(v => v !== own && v !== opens) || list.find(v => v !== opens);
    await run('cardviews:' + id + ':pick', press(other), 500);
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run('cardviews:' + id + ':devBypass', 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'cardviews:' + id + ':devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await run('cardviews:' + id + ':reopen2', "caFocusActivity('" + id + "')", 700);
    const c = asViews(await run('cardviews:' + id + ':after-reload', state, 10), own);
    if (!c || c.missing || JSON.stringify(c.pressed) !== JSON.stringify([opens]) || c.drew !== opens) fail(id, `after a reload (${other} picked before it) the card shows ${c && JSON.stringify(c.pressed)} / ${c && c.drew}, not its default ${opens}`);
    stats.cardViewClicks = (stats.cardViewClicks || 0) + list.length + 1;
    /* A card that opens on the lyric sheet draws a sheet at once: the page's known, harmless ResizeObserver warning
       (app/boot.js only warns on it; the sheet-follow walks drop it the same way). */
    if (opens === 'lyrics') for (let i = events.length - 1; i >= 0; i--) if (events[i].step.startsWith('cardviews:' + id + ':') && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    if (!await run('cardviews:' + id + ':back', press(own), 500)) await run('cardviews:' + id + ':back-rhythm', pressOwnOnly, 500);
    await run('cardviews:' + id + ':reset', clear, 10);
    void last;
  }
  await run('cardviews:done', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Note Call power chords (ca-43, 2026-10-30). checks.mjs 1cd executes the mic
   rule and every string; this is the real page, in tap mode (the mic is not
   what is under test here): each of ca-43's steps, in English and Spanish,
   draws six strings with a tap area only on the low E and A strings (one per
   fret of the step's range), shows the prompt in that language, and counts a tap
   as it should: the right root fret a hit (English), a wrong string a miss
   (Spanish; for a low-E root, the 5th's fret on the A string). Level 1 is sped up in the page (it runs
   at 20 BPM: a count-in alone is 12 s) — a harness change, not the code
   under test. A checkout without ca-43 skips it. */
async function noteCallWalk(page, run, events, stats, base) {
  const drills = await run('nc:list', `(CLASS_ACTIVITIES.find(a => a.id === 'ca-43') || { steps: [] }).steps.map(s => s.drill || null)`, 10);
  if (!drills || !drills.length) return;
  const fail = (step, text) => events.push({ step: 'notecall:' + step, kind: 'notecall', text });
  /* A FRESH page, with coach.js not loaded: it is lazy-loaded and only the mic
     path loads it, so a student in tap mode (the default) deals every card
     without it. The first version of the power-chord change called a coach.js
     helper from ncDeal, and Start did nothing on exactly this page (the walk
     had loaded coach.js earlier, so nothing saw it). The first Start below runs
     here. */
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('nc:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'nc:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  const lazy = await run('nc:no-coach', `typeof coachReadFrame === 'undefined' && typeof coachPowerTargets === 'function'`, 10);
  if (!lazy) fail('fresh page', 'coach.js is already loaded on a fresh page (or coachPowerTargets is not in app.js) \u2014 this walk cannot show that Note Call deals its cards without coach.js');
  await run('nc:open', 'openClassActivitiesScreen()', 600);
  await run('nc:fast', 'NC_LEVELS[0].bpm = 150; NC_LEVELS[0].beats = 2; 1', 10);
  const K = k => JSON.stringify(k);
  const state = k => `(() => { const k = ${K(k)}, s = noteCalls[k]; if (!s) return null; const p = s.seq[s.idx];
    return { idx: s.idx, phase: s.phase, res: p ? p.res : null, str: p && p.str, frets: p && p.frets, card: (document.getElementById('nc-card-' + k) || {}).textContent || '',
             want: p ? t('ncp.onString', { string: ncStrName(p.str) }) : '', fb: (document.getElementById('nc-fb-' + k) || {}).textContent || '' }; })()`;
  const waitFor = async (step, k, ok, tries = 40) => {
    for (let i = 0; i < tries; i++) { const st = await run(step, state(k), 150); if (st && ok(st)) return st; }
    return null;
  };
  for (const lang of LANGS) {
    await run('nc:' + lang, `setLang('${lang}')`, 600);
    await run('nc:focus:' + lang, "caFocusActivity('ca-43')", 700);
    for (let i = 0; i < drills.length; i++) {
      const w = lang + ' step ' + (i + 1), d = drills[i] || {};
      await run('nc:go:' + w, `caFocusGo('ca-43', ${i})`, 700);
      // Focus view keeps every step's drill in the page (the others collapsed), so the step's own drill is found by its key.
      const key = await run('nc:key:' + w, `(() => { const b = document.getElementById('ncr-ca-43-s${i}'); return b ? 'ca-43-s${i}' : null; })()`, 10);
      if (!key) { fail(w, 'the Note Call drill is not on the step'); continue; }
      await run('nc:start:' + w, `(ncSet(${K(key)}, 'answer', false), ncSet(${K(key)}, 'coach', false), ncStart(${K(key)}), 1)`, 200);
      const first = await waitFor('nc:first:' + w, key, st => st.idx >= 0 && st.phase === 'play');
      if (!first) { fail(w, 'no card came up after Start'); await run('nc:quit:' + w, `ncQuit(${K(key)})`, 100); continue; }
      const board = await run('nc:board:' + w, `(() => { const b = document.getElementById('nc-board-' + ${K(key)}); const per = {};
        [...b.querySelectorAll('.fg-hit')].forEach(e => { const m = /ncTap\\(([^)]*)\\)/.exec(e.getAttribute('onclick') || ''); const str = m ? m[1].split(',')[1].replace(/['"]/g, '') : '?'; per[str] = (per[str] || 0) + 1; });
        return { lines: [...b.querySelectorAll('line')].filter(l => l.getAttribute('y1') === l.getAttribute('y2')).length, per }; })()`, 10);
      const frets = (d.maxFret != null ? d.maxFret : 5) - (d.minFret != null ? d.minFret : 0) + 1;
      if (!board || board.lines !== 6) fail(w, 'the board draws ' + (board && board.lines) + ' strings, not six');
      else if (JSON.stringify(Object.keys(board.per).sort()) !== JSON.stringify(['A', 'lowE']) || board.per.A !== frets || board.per.lowE !== frets) fail(w, 'tap areas are ' + JSON.stringify(board.per) + ', expected only A and lowE with ' + frets + ' frets each');
      if (!first.card.includes(first.want)) fail(w, 'the card reads ' + JSON.stringify(first.card) + ', expected it to say ' + JSON.stringify(first.want));
      // One tap on the first card, decided in one eval (a 150 BPM card is 0.8 s, so nothing waits on a later one): English taps the right root fret
      // (a hit), Spanish taps the wrong string (a miss: for a low-E root the 5th's fret on the A string, for an A-string root the same fret on the low E string).
      const tapped = await run('nc:tap:' + w, `(() => { const k = ${K(key)}, s = noteCalls[k], p = s.seq[s.idx], str = p.str;
        if (${lang === 'en'}) ncTap(k, p.str, p.frets[0]); else if (p.str === 'lowE') ncTap(k, 'A', p.frets[0] + 2); else ncTap(k, 'lowE', p.frets[0]);
        return { str, res: p.res, fb: document.getElementById('nc-fb-' + k).textContent }; })()`, 10);
      if (lang === 'en' && (!tapped || tapped.res !== 'hit' || !/^\u2713/.test(tapped.fb))) fail(w, 'a tap on the right root fret gave ' + JSON.stringify(tapped) + ', expected a hit');
      if (lang === 'es' && (!tapped || tapped.res !== 'miss')) fail(w, 'a tap on the wrong string (' + (tapped && tapped.str) + ' root) gave ' + JSON.stringify(tapped) + ', expected a miss');
      await run('nc:quit:' + w, `ncQuit(${K(key)})`, 100);
      stats.noteCallSteps = (stats.noteCallSteps || 0) + 1;
    }
  }
  await run('nc:en', "setLang('en')", 600);
}

/* Power Chord Switch at the real window, 1366x657 (2026-10-30, redone
   2026-10-31). Its two 180px charts once pushed Start to 728-772px on a 657px
   screen; the setup is now two columns (settings left, the two charts and the tip
   right) and fits without scrolling, so Start's bar (.cc-startbar) does not
   stick. This opens the games screen through its route (so it is on screen, not
   only in the page), and for the default, a fixed pair and a jump pair asserts
   Start is fully on screen, the tempo row too, the games screen does NOT need
   to scroll, the two charts sit side by side at 200px or wider (a fixed pair),
   and the four pair columns share one top. Then it reloads
   and re-asserts what a new student sees: it opens on Every beat with the
   computer's pick selected and the speed and tempo above the chords. A checkout
   without the game (the baseline) skips it. */
async function powerSwitchWalk(page, run, events, stats, base) {
  const has = await run('pw:has', `typeof CC_POWER_PROGRESSIONS !== 'undefined' && typeof gamesShow === 'function'`, 10);
  if (!has) return;
  const fail = (step, text) => events.push({ step: 'power-layout:' + step, kind: 'power-layout', text });
  const size = { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false };
  const measure = `(() => { const sc = document.getElementById('games-screen'), st = document.querySelector('#cc-body .coach-start'), bpm = document.querySelector('#cc-body [onclick*="ccNudgeBpm"]');
    const s = st && st.getBoundingClientRect(), b = bpm && bpm.getBoundingClientRect();
    return { shown: sc.clientHeight > 0, innerH: window.innerHeight, scrollH: sc.scrollHeight, clientH: sc.clientHeight, start: s && { top: Math.round(s.top), bottom: Math.round(s.bottom) }, tempoBottom: b && Math.round(b.bottom), bar: !!document.querySelector('#cc-body .cc-startbar .coach-start'),
      charts: [...document.querySelectorAll('#cc-body .cc-col-pic .cc-dia svg')].map(e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), w: Math.round(r.width) }; }),
      cols: [...document.querySelectorAll('#cc-body .cc-groups .cc-group')].map(e => Math.round(e.getBoundingClientRect().top)), songBtns: document.querySelectorAll('#cc-body .cc-songs .ts-btn').length,
      back: (() => { const b = document.querySelector('#cc-body .cc-back-btn'); if (!b) return null; const r = b.getBoundingClientRect(), st = document.querySelector('#cc-body .cc-speedtempo'), col = b.closest('.cc-col-set');
        return { n: document.querySelectorAll('#cc-body .cc-back-btn').length, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), clipped: b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight,
          aboveSpeed: !!st && r.bottom <= st.getBoundingClientRect().top + 0.5, colTop: col ? Math.round(col.getBoundingClientRect().top) : null, first: document.querySelector('#cc-body .cc-col-set button') === b }; })(),
      bodyOverflow: document.getElementById('cc-body').scrollWidth > document.getElementById('cc-body').clientWidth, colOverflow: [...document.querySelectorAll('#cc-body .cc-groups .cc-group, #cc-body .cc-col-set, #cc-body .cc-col-pic')].filter(e => e.scrollWidth > e.clientWidth).length,
      colWidths: [...document.querySelectorAll('#cc-body .cc-groups .cc-group')].map(e => Math.round(e.getBoundingClientRect().width)),
      clipped: [...document.querySelectorAll('#cc-body .cc-groups .ts-btn')].filter(e => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight).map(e => e.textContent.trim().slice(0, 30)),
      parts: ['.cc-speedtempo', '.cc-groups', '.cc-startbar', '.coach-foot', '.cc-col-set', '.cc-col-pic'].map(s => { const e = document.querySelector('#cc-body ' + s); return s + '=' + (e ? Math.round(e.getBoundingClientRect().height) : '-'); }).join(' '), prog: typeof cc !== 'undefined' && cc ? cc.progIdx : null,
      chartTops: [...new Set([...document.querySelectorAll('#cc-body .cc-col-pic .cc-dia')].map(e => Math.round(e.getBoundingClientRect().top)))].length }; })()`;
  const defaults = `(() => { gamesShow('power'); const rowAt = document.querySelector('#cc-body [onclick*="ccPickRate"]'), progAt = document.querySelector('#cc-body [onclick*="ccPickProg"]'), bpmAt = document.querySelector('#cc-body [onclick*="ccNudgeBpm"]');
    return { rate: CC_RATES[cc.rateIdx].id, prog: cc.progIdx, random: !!CC_POWER_PROGRESSIONS[0].random, active: [...document.querySelectorAll('#cc-body .ts-btn.active')].length,
      speedFirst: !!(rowAt && progAt && (rowAt.compareDocumentPosition(progAt) & Node.DOCUMENT_POSITION_FOLLOWING)), tempoFirst: !!(bpmAt && progAt && (bpmAt.compareDocumentPosition(progAt) & Node.DOCUMENT_POSITION_FOLLOWING)) }; })()`;
  const check = (step, m) => {
    if (!m || !m.shown) { fail(step, 'the games screen is not on screen — the measurement would be of a hidden panel'); return; }
    if (!m.start || m.start.top < 0 || m.start.bottom > m.innerH) fail(step, `Start sits at ${m.start && m.start.top}-${m.start && m.start.bottom}px on a ${m.innerH}px screen — it must be fully on screen (see .cc-startbar)`);
    if (m.tempoBottom == null || m.tempoBottom > m.innerH) fail(step, `the tempo row ends at ${m.tempoBottom}px on a ${m.innerH}px screen`);
    if (!m.bar) fail(step, 'Start is not inside .cc-startbar');
    if (m.scrollH > m.clientH) fail(step, `the setup is ${m.scrollH}px tall on a ${m.clientH}px screen — Power Chord Switch's two columns must fit without scrolling (pick ${m.prog}; ${m.parts})`);
    if (!((m.cols.length === 5 && new Set(m.cols).size === 1 && m.songBtns === 0) || (m.cols.length === 0 && m.songBtns === 16))) fail(step, `the choices are neither five columns on one row (four pair groups and Songs) nor the 16 song switches (column tops: ${m.cols.join(', ')}; ${m.songBtns} song buttons)`);
    if (m.bodyOverflow || m.colOverflow) fail(step, `something overflows sideways: #cc-body ${m.bodyOverflow}, ${m.colOverflow} column(s) wider than their box`);
    if (m.clipped.length) fail(step, `a button label is clipped: ${m.clipped.join(' | ')}`);
    /* The way back to the chords (2026-11-05): on the songs view, one .cc-back-btn, the first button of the left column at its very top,
       above the speed and tempo, 44px tall or more, its label not clipped, on screen; the pairs view has none. */
    if (m.songBtns === 16) {
      const b = m.back;
      if (!b || b.n !== 1 || !b.first || b.top !== b.colTop || !b.aboveSpeed || b.h < 44 || b.clipped || b.bottom > m.innerH) fail(step, `the songs view's way back to the chords is not one 44px button at the top of the left column, above the speed and tempo: ${JSON.stringify(b)}`);
    } else if (m.back) fail(step, `the pairs view draws a way back to the chords (${JSON.stringify(m.back)}) — only the songs view has one`);
    /* A pair and a song switch both keep their two charts side by side at 200px or wider (the 150px floor of diagram-size:power is separate). */
    if (m.charts.length && (m.charts.length !== 2 || m.charts[0].top !== m.charts[1].top || Math.min(...m.charts.map(c => c.w)) < 200)) fail(step, `the two charts are not side by side and 200px or wider: ${JSON.stringify(m.charts)}`);
    stats.powerLayouts = (stats.powerLayouts || 0) + 1;
  };
  await page.send('Emulation.setDeviceMetricsOverride', size);
  await sleep(400);
  await run('pw:route', `ensureCoachJs().then(() => goExploreHash('games'))`, 1500);
  /* The song buttons (2026-11-02) are measured like the pairs: each one picked, English and Spanish, with and without a "Best today" score. */
  const songIdx = (await run('pw:song-idx', `CC_POWER_PROGRESSIONS.map((p, i) => p.song ? i : -1).filter(i => i >= 0)`, 10)) || [];
  /* Three of the 16 song switches are measured: the first, one with the open A5 (its label is the longest) and the last. */
  const songViews = songIdx.length === 16 ? [songIdx[0], songIdx[4], songIdx[15]] : [];
  const views = [['the default', `sessionStorage.removeItem('pwProg'); gamesShow('power')`], ['a fixed pair', `gamesShow('power'); ccPickProg(1)`], ['a jump pair', `gamesShow('power'); ccPickProg(7)`], ...songViews.map((i, n) => [`song switch ${n + 1}`, `gamesShow('power'); ccPickProg(${i})`])];
  if (songIdx.length !== 16) fail('songs', `Power Chord Switch has ${songIdx.length} song switches, expected 16`);
  for (const [name, expr] of views) {
    await run('pw:show:' + name, expr, 500);
    const m = await run('pw:measure:' + name, measure, 10);
    check(name, m);
    if (name === 'a fixed pair' && m && m.shown && m.charts.length !== 2) fail(name, `a fixed pair drew ${m.charts.length} charts — this check cannot show the charts fit`);
  }
  /* The setup's tempo controls (Jonathan, 2026-11-05: more control over the BPM): real clicks on +5, +5, −5, then the slider moved the way a
     drag does (value set, "input" fired). Each step must show on the readout and the slider and survive a reload of the setup screen (the
     tempo is remembered for the session); the layout is measured again after each, in English and in Spanish (longer labels). */
  const tempoSteps = await run('pw:tempo:clicks', `(() => { sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('pwProg'); setLang('en'); gamesShow('power'); ccPickProg(1);
    const click = h => document.querySelector('#cc-body [onclick="' + h + '"]').click(), read = () => ({ readout: document.getElementById('cc-bpm-readout').textContent, slider: document.getElementById('cc-bpm-slider').value });
    const out = [read()]; click('ccNudgeBpm(5)'); out.push(read()); click('ccNudgeBpm(5)'); out.push(read()); click('ccNudgeBpm(-5)'); out.push(read());
    const sl = document.getElementById('cc-bpm-slider'); sl.value = '77'; sl.dispatchEvent(new Event('input', { bubbles: true })); out.push(read());
    sl.value = '140'; sl.dispatchEvent(new Event('input', { bubbles: true })); out.push(read());
    gamesShow('hub'); gamesShow('power'); out.push(read());
    return { out, aria: document.getElementById('cc-bpm-slider').getAttribute('aria-label') }; })()`, 200);
  const wantTempo = ['30', '35', '40', '35', '75', '140', '140'];   // the slider is dragged to 77 and lands on 75 (steps of 5)
  if (!tempoSteps || tempoSteps.out.some((o, k) => o.readout !== wantTempo[k] + ' BPM' || o.slider !== wantTempo[k])) fail('tempo-setup', `the setup tempo went ${tempoSteps && tempoSteps.out.map(o => o.readout + '/' + o.slider).join(', ')}, expected ${wantTempo.join(', ')} (readout / slider), the last after leaving and reopening the game`);
  if (!tempoSteps || tempoSteps.aria !== 'Tempo, beats per minute') fail('tempo-setup', `the slider's label reads "${tempoSteps && tempoSteps.aria}"`);
  for (const lang of LANGS) {
    for (const [name, expr] of [['a fixed pair', `setLang('${lang}'); gamesShow('power'); ccPickProg(1); ccSetBpm(140)`], ['a song switch', `setLang('${lang}'); gamesShow('power'); ccPickProg(${songViews[0] != null ? songViews[0] : 1}); ccSetBpm(100)`]]) {
      await run(`pw:tempo:${lang}:${name}`, expr, 400);
      check(`${name} with the tempo controls (${lang})`, await run(`pw:tempo:measure:${lang}:${name}`, measure, 10));
    }
  }
  await run('pw:tempo:reset', `(() => { setLang('en'); sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('pwProg'); return 1; })()`, 200);
  stats.tempoSetup = 1;
  /* A new student's Power Chord Switch opens on 30 BPM (Jonathan, 2026-11-05; 55 before, 60 before that), and a PAIR's play screen says its
     tempo (a song switch's already names its round and BPM). Started for real, halted on a fake clock like the song walk below, measured at
     1366x657: the setup readout, the play-screen line, the play screen not scrolling, Stop and the BPM line on screen. */
  await run('pw:pair-play:start', `(() => { sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('pwProg'); setLang('en'); gamesShow('power'); ccPickProg(1); ccPickRate(2); window.__pwReadout = (document.getElementById('cc-bpm-readout') || {}).textContent; ccStart(); return 1; })()`, 900);
  const pairPhase = await run('pw:pair-play:wait', `new Promise(r => { const t0 = Date.now(); const f = () => (cc && cc.phase === 'countin') || Date.now() - t0 > 8000 ? r(cc && cc.phase) : setTimeout(f, 50); f(); })`, 50);
  if (pairPhase !== 'countin') fail('pair-play', `a pair round did not reach its count-in (phase "${pairPhase}")`);
  else {
    const pp = await run('pw:pair-play:measure', `(() => { cancelAnimationFrame(ccRaf); ccRaf = null; (cc.timeouts || []).forEach(clearTimeout); cc.phase = 'play'; ccRenderPlay();
      const sc = document.getElementById('games-screen'), stage = document.getElementById('cc-stage'), stop = document.querySelector('#cc-body .coach-stop'), r = stage && stage.getBoundingClientRect();
      return { readout: window.__pwReadout, stage: stage && stage.textContent.trim(), ladder: !!cc.ladder, bpms: cc.stageBpms, scrollH: sc.scrollHeight, clientH: sc.clientHeight, innerH: window.innerHeight,
        stopBottom: stop && Math.round(stop.getBoundingClientRect().bottom), stageBottom: r && Math.round(r.bottom), stageShown: !!(r && r.width > 0) }; })()`, 100);
    if (!pp || pp.readout !== '30 BPM') fail('pair-play', `a new student's setup reads "${pp && pp.readout}", expected "30 BPM"`);
    if (!pp || pp.ladder || !pp.stageShown || pp.stage !== '30 BPM' || JSON.stringify(pp.bpms) !== '[30]') fail('pair-play', `a pair's play screen says "${pp && pp.stage}" (ladder ${pp && pp.ladder}, tempos ${pp && JSON.stringify(pp.bpms)}), expected "30 BPM" and one tempo, 30`);
    else if (pp.scrollH > pp.clientH || pp.stopBottom > pp.innerH || pp.stageBottom > pp.innerH) fail('pair-play', `the pair play screen is ${pp.scrollH}px tall on a ${pp.clientH}px screen; Stop ends at ${pp.stopBottom}px, the BPM line at ${pp.stageBottom}px of ${pp.innerH}`);
    /* The play screen's live tempo buttons, clicked for real (Jonathan, 2026-11-05): +5 twice moves the line to 40, −5 back to 35, and the
       screen still fits; the button row stays on screen. */
    const lv = await run('pw:pair-play:live', `(() => { const click = h => document.querySelector('#cc-body [onclick="' + h + '"]').click(); const sc = document.getElementById('games-screen'), row = document.querySelector('#cc-body .cc-live-bpm');
      click('ccLiveBpm(5)'); click('ccLiveBpm(5)'); const a = document.getElementById('cc-stage').textContent; click('ccLiveBpm(-5)'); const b = document.getElementById('cc-stage').textContent;
      const r = row && row.getBoundingClientRect(); return { a, b, bpms: cc.stageBpms, low: cc.roundLow, scrollH: sc.scrollHeight, clientH: sc.clientHeight, rowBottom: r && Math.round(r.bottom), innerH: window.innerHeight, buttons: document.querySelectorAll('#cc-body .cc-live-bpm .tp-btn').length }; })()`, 100);
    if (!lv || lv.a !== '40 BPM' || lv.b !== '35 BPM' || JSON.stringify(lv.bpms) !== '[35]' || lv.low !== 30 || lv.buttons !== 2) fail('pair-play', `the live tempo buttons gave ${lv && lv.a} then ${lv && lv.b} (tempos ${lv && JSON.stringify(lv.bpms)}, lowest ${lv && lv.low}, ${lv && lv.buttons} buttons), expected 40 BPM, 35 BPM, [35], 30 and 2`);
    else if (lv.scrollH > lv.clientH || lv.rowBottom > lv.innerH) fail('pair-play', `after the live tempo buttons the play screen is ${lv.scrollH}px tall on a ${lv.clientH}px screen; the row ends at ${lv.rowBottom}px of ${lv.innerH}`);
    stats.pairPlay = 1;
  }
  await run('pw:pair-play:stop', `(() => { ccStop(); sessionStorage.removeItem('pwBpm'); return 1; })()`, 200);
  /* The done screen's −5 / +5 row (Jonathan, 2026-11-05: the BPM button must take more than one click and show the tempo). Real clicks at
     1366x657: a game with every change missed opens the row on 30, the tempo it opened on (nothing was heard, so the advice is "strum a little firmer" and the
     tempo stays; it is not a slow-down); +5 clicked twice shows 40 on the row and on Again, nothing on the screen moves off it; Again starts the next game at 40. */
  await run('pw:done-row:render', `(() => { sessionStorage.removeItem('pwBpm'); setLang('en'); gamesShow('power'); ccPickProg(1); ccPickRate(2); cc.phase = 'done'; cc.nextBpm = null;
    cc.changes = Array.from({ length: 15 }, (_, i) => ({ from: i % 2 ? 'G5' : 'F5', to: i % 2 ? 'F5' : 'G5', result: 'miss' })); ccRenderDone(); return 1; })()`, 200);
  const dr0 = await run('pw:done-row:before', `(document.getElementById('cc-done-bpm') || {}).textContent`, 50);
  for (let k = 0; k < 2; k++) await run('pw:done-row:click' + k, `(() => { const b = [...document.querySelectorAll('#cc-body button')].find(x => x.textContent.trim() === '+5'); if (b) b.click(); return !!b; })()`, 100);
  const dr = await run('pw:done-row:after', `(() => { const sc = document.getElementById('games-screen'), again = document.getElementById('cc-done-again'), r = again && again.getBoundingClientRect();
    return { readout: (document.getElementById('cc-done-bpm') || {}).textContent, again: again && again.textContent.trim(), scrollH: sc.scrollHeight, clientH: sc.clientHeight, againBottom: r && Math.round(r.bottom), innerH: window.innerHeight }; })()`, 50);
  if (dr0 !== '30 BPM') fail('done-row', `after a game with every change missed the done screen's row reads "${dr0}", expected "30 BPM" (the tempo it opened on: nothing was heard, so the advice is firmer, not slower)`);
  if (!dr || dr.readout !== '40 BPM' || !/Again at 40/.test(dr.again || '')) fail('done-row', `after +5 clicked twice the row reads "${dr && dr.readout}" and the button "${dr && dr.again}", expected 40 on both`);
  else if (dr.scrollH > dr.clientH || dr.againBottom > dr.innerH) fail('done-row', `the done screen is ${dr.scrollH}px tall on a ${dr.clientH}px screen; Again ends at ${dr.againBottom}px of ${dr.innerH}`);
  await run('pw:done-row:again', `(() => { document.getElementById('cc-done-again').click(); return 1; })()`, 900);
  const drPhase = await run('pw:done-row:wait', `new Promise(r => { const t0 = Date.now(); const f = () => (cc && cc.phase === 'countin') || Date.now() - t0 > 8000 ? r(JSON.stringify({ phase: cc && cc.phase, bpms: cc && cc.stageBpms })) : setTimeout(f, 50); f(); })`, 50);
  if (!/"phase":"countin"/.test(drPhase || '') || !/"bpms":\[40\]/.test(drPhase || '')) fail('done-row', `Again after the row read 40 gave ${drPhase}, expected a count-in at 40 BPM`);
  stats.doneRow = 1;
  await run('pw:done-row:stop', `(() => { ccStop(); sessionStorage.removeItem('pwBpm'); return 1; })()`, 200);
  /* With a "Best today" score showing (2026-11-01). The score joins the tempo
     row, and once it made the speed and tempo rows too wide to sit side by side:
     the tempo row dropped to its own line and the setup grew to ~698px on a 657px
     screen, cutting off the privacy line under it. Same three views, English and
     Spanish, with the widest score (CC_BPM_MAX). Asserts the "Best today" label is
     really on screen (so the check cannot pass on a page that never drew it), the
     games screen does not scroll, the speed and tempo rows share one top, and the
     privacy line (the bottom of the card) is fully on screen. */
  const bestMeasure = `(() => { const sc = document.getElementById('games-screen'), g = [...document.querySelectorAll('#cc-body .cc-speedtempo > .cc-group')].map(e => Math.round(e.getBoundingClientRect().top)),
    best = document.querySelector('#cc-body .cc-best'), foot = document.querySelector('#cc-body .coach-foot'), f = foot && foot.getBoundingClientRect(), b = best && best.getBoundingClientRect();
    return { shown: sc.clientHeight > 0, innerH: window.innerHeight, scrollH: sc.scrollHeight, clientH: sc.clientHeight, groupTops: g, best: best ? best.textContent.trim() : null, bestVisible: !!(b && b.width > 0 && b.bottom <= window.innerHeight),
      foot: f && { top: Math.round(f.top), bottom: Math.round(f.bottom) }, groupsTop: Math.round(document.querySelector('#cc-body .cc-groups').getBoundingClientRect().top) }; })()`;
  for (const lang of LANGS) {
    await run('pw:lang:' + lang, `setLang(${JSON.stringify(lang)})`, 400);
    for (const [name, expr] of views) {
      const step = `${name} with a best score (${lang})`;
      await run('pw:best:show:' + step, expr, 300);
      await run('pw:best:clearscore:' + step, `(() => { Object.keys(sessionStorage).filter(k => k.indexOf('ccBest:') === 0).forEach(k => sessionStorage.removeItem(k)); ccRenderSetup(); return 1; })()`, 150);
      check(`${name} without a score (${lang})`, await run('pw:best:nostart:' + step, measure, 10));
      const pre = await run('pw:best:pre:' + step, `Math.round(document.querySelector('#cc-body .cc-groups').getBoundingClientRect().top)`, 10);
      await run('pw:best:set:' + step, `(() => { const k = ccBestKey(ccProgs()[cc.progIdx], cc.rateIdx); sessionStorage.setItem(k, String(CC_BPM_MAX)); ccRenderSetup(); return k; })()`, 300);
      check(step, await run('pw:best:start:' + step, measure, 10));
      const m = await run('pw:best:measure:' + step, bestMeasure, 10);
      if (!m || !m.shown) { fail(step, 'the games screen is not on screen \u2014 the measurement would be of a hidden panel'); continue; }
      if (!m.best || !m.bestVisible) fail(step, `the "Best today" score is not on screen (text: ${JSON.stringify(m.best)}) \u2014 this check cannot show the setup fits with one`);
      if (m.scrollH > m.clientH) fail(step, `with a best score the setup is ${m.scrollH}px tall on a ${m.clientH}px screen \u2014 it must fit without scrolling`);
      if (m.groupTops.length !== 2 || new Set(m.groupTops).size !== 1) fail(step, `with a best score the speed and tempo rows are not side by side (tops: ${m.groupTops.join(', ')})`);
      if (pre !== m.groupsTop) fail(step, `the pair columns sit at ${pre}px with no score and ${m.groupsTop}px once "Best today" shows \u2014 the buttons would jump under a student's pointer`);
      if (!m.foot || m.foot.bottom > m.innerH) fail(step, `with a best score the privacy line ends at ${m.foot && m.foot.bottom}px on a ${m.innerH}px screen \u2014 it is cut off`);
      stats.powerBestLayouts = (stats.powerBestLayouts || 0) + 1;
    }
  }
  /* The two cosmetic checks that go with it (2026-11-01), English and Spanish:
     the group title "Slide along the low E string" must not break between "low"
     and "E" ("Mi" and "grave"), and the done screen's way back to the chords
     needs side padding (.tp-btn has none: the label touched the border). Since 2026-11-05 Power Chord Switch's way back is the
     .cc-back-btn at the top of the done screen and the songs view (measured and clicked below); Change Up keeps .cc-change-loop.
     The title's line breaks depend on the window width (the four pair columns
     share the games screen), so it is measured at every width from 1366 down to
     920 in steps of 6, not only at 1366. */
  const titleProbe = `(() => {
      sessionStorage.removeItem('pwProg'); gamesShow('power');
      const title = [...document.querySelectorAll('#cc-body .cc-groups .cc-group-title')].find(e => /low[\\s\\u00a0]E|Mi[\\s\\u00a0]grave/.test(e.textContent));
      if (!title) return { found: false };
      const n = title.firstChild, txt = n.textContent, m = txt.match(/(low)[\\s\\u00a0](E)|(Mi)[\\s\\u00a0](grave)/), a = m.index, mid = a + (m[1] || m[3]).length, end = mid + 1 + (m[2] || m[4]).length;
      const top = (x, y) => { const r = document.createRange(); r.setStart(n, x); r.setEnd(n, y); return Math.round(r.getBoundingClientRect().top); };
      return { found: true, words: txt.slice(a, end).replace(/\\u00a0/g, '<nbsp>'), broken: top(a, mid) !== top(mid + 1, end) }; })()`;
  for (const lang of LANGS) {
    await run('pw:cosmetic:lang:' + lang, `setLang(${JSON.stringify(lang)})`, 400);
    let widths = 0, brokenAt = [], missing = false, words = '';
    for (let w = 1366; w >= 920; w -= 6) {
      await page.send('Emulation.setDeviceMetricsOverride', { ...size, width: w });
      await sleep(120);
      const c = await run('pw:cosmetic:title:' + lang + ':' + w, titleProbe, 10);
      if (!c || !c.found) { missing = true; break; }
      widths++; words = c.words;
      if (c.broken) brokenAt.push(w);
    }
    await page.send('Emulation.setDeviceMetricsOverride', size);
    await sleep(150);
    if (missing) fail('cosmetic (' + lang + ')', 'the "Slide along the low E string" title was not found, so its line break cannot be checked');
    else {
      if (brokenAt.length) fail('cosmetic (' + lang + ')', `the title breaks inside "${words}" at window widths ${brokenAt.join(', ')} — the two words must stay on one line`);
      if (!/<nbsp>/.test(words)) fail('cosmetic (' + lang + ')', `the title joins its two words with an ordinary space (${words}), not a no-break space`);
    }
    /* Power Chord Switch's way back to the chords (2026-11-05: one button, the same words, at the top): a pair's and a song switch's done
       screen, then the songs view. Each: the first button on the screen, above the verdict (done) or the speed row (songs view), the same
       words ("◀ " + games.pw.pickDifferent) and class, 44px or taller, 12px side padding or more, bold, not clipped, the screen not
       scrolling; then a real click: the done screen's opens Power Chord Switch's setup, the songs view's goes back to the last pair. */
    const backProbe = `(() => { const b = document.querySelector('#cc-body .cc-back-btn'), sc = document.getElementById('games-screen'), v = document.querySelector('#cc-body .coach-overall, #cc-body .cc-speedtempo');
      if (!b) return null; const cs = getComputedStyle(b), r = b.getBoundingClientRect();
      return { n: document.querySelectorAll('#cc-body .cc-back-btn').length, first: document.querySelector('#cc-body button') === b, above: !!v && r.bottom <= v.getBoundingClientRect().top + 0.5, text: b.textContent.trim(), want: '\\u25C0 ' + t('games.pw.pickDifferent'),
        cls: b.className, h: Math.round(r.height), bottom: Math.round(r.bottom), innerH: window.innerHeight, padL: parseFloat(cs.paddingLeft), padR: parseFloat(cs.paddingRight), bold: parseInt(cs.fontWeight, 10) >= 600,
        clipped: b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight, scrollH: sc.scrollHeight, clientH: sc.clientHeight, oldBottom: !!document.querySelector('#cc-body .cc-change-loop') }; })()`;
    const backOk = (what, c) => {
      if (!c || c.n !== 1 || !c.first || !c.above || c.text !== c.want || c.cls !== 'cc-back-btn' || c.h < 44 || c.padL < 12 || c.padR < 12 || !c.bold || c.clipped || c.bottom > c.innerH || c.scrollH > c.clientH || c.oldBottom)
        fail('back (' + lang + ')', `${what}: the way back to the chords is not one bold 44px "${c && c.want}" button first on the screen, above everything else, padded, on screen, with no scrolling: ${JSON.stringify(c)}`);
    };
    const songAt = songIdx.length ? songIdx[4] : 1;
    for (const [what, setup] of [['a pair\'s done screen', `gamesShow('power'); ccPickProg(1); cc.ladder = false; cc.changes = [{ from: 'A5', to: 'D5', result: 'miss' }];`],
      ['a song switch\'s done screen', `gamesShow('power'); ccPickProg(${songAt}); cc.ladder = true; cc.stageLog = [30, 35, 40].map(bpm => ({ bpm, changes: Array.from({ length: 8 }, (_, i) => ({ from: 'B5', to: 'A5o', result: ['ok', 'off', 'miss'][i % 3] })) })); cc.changes = cc.stageLog.reduce((a, s) => a.concat(s.changes), []);`]]) {
      const c = await run('pw:back:' + what + ':' + lang, `(() => { ${setup} cc.phase = 'done'; cc.nextBpm = null; cc.bpm = 60; ccRenderDone(); return ${backProbe}; })()`, 300);
      backOk(what, c);
      const after = await run('pw:back:click:' + what + ':' + lang, `(() => { document.querySelector('#cc-body .cc-back-btn').click(); return { phase: cc.phase, mode: cc.mode, setup: !!document.querySelector('#cc-body .cc-startbar .coach-start') }; })()`, 300);
      if (!after || after.phase !== 'setup' || after.mode !== 'power' || !after.setup) fail('back (' + lang + ')', `${what}: a click on the way back gave ${JSON.stringify(after)}, expected Power Chord Switch's setup`);
    }
    const sv = await run('pw:back:songs:' + lang, `(() => { gamesShow('power'); ccPickProg(7); ccPickProg(${songAt}); return ${backProbe}; })()`, 300);
    backOk('the songs view', sv);
    const svAfter = await run('pw:back:songs:click:' + lang, `(() => { document.querySelector('#cc-body .cc-back-btn').click(); return { prog: cc.progIdx, back: !!document.querySelector('#cc-body .cc-back-btn') }; })()`, 300);
    if (!svAfter || svAfter.prog !== 7 || svAfter.back) fail('back (' + lang + ')', `the songs view's way back, clicked, gave ${JSON.stringify(svAfter)}, expected the last pair (7) and no way back on the pairs view`);
    stats.powerBack = (stats.powerBack || 0) + 3;
    /* Change Up's done screen carries the same button on the same class (2026-11-02). */
    const c3 = await run('pw:cosmetic:cu-button:' + lang, `(() => { gamesShow('cc'); ccPickProg(1); cc.changes = [{ from: 'C', to: 'G', result: 'miss' }]; cc.bpm = 60; ccRenderDone();
      const btn = document.querySelector('#cc-body .cc-change-loop'), cs = btn && getComputedStyle(btn);
      return { power: document.getElementById('cc-body').classList.contains('cc-power'), padL: cs && parseFloat(cs.paddingLeft), padR: cs && parseFloat(cs.paddingRight), text: btn && btn.textContent.trim() }; })()`, 300);
    if (!c3 || !c3.text || c3.power) fail('cosmetic (' + lang + ')', 'Change Up\'s done screen did not draw its "Pick different loop" button in Change Up mode, so its padding cannot be checked');
    else if (c3.padL < 12 || c3.padR < 12) fail('cosmetic (' + lang + ')', `Change Up's done-screen "${c3.text}" button has ${c3.padL}px / ${c3.padR}px side padding \u2014 it needs 12px or more`);
    stats.powerCosmetic = (stats.powerCosmetic || 0) + 1;
    stats.powerTitleWidths = (stats.powerTitleWidths || 0) + widths;
  }
  await run('pw:best:clear', `(() => { Object.keys(sessionStorage).filter(k => k.indexOf('ccBest:') === 0).forEach(k => sessionStorage.removeItem(k)); setLang('en'); return 1; })()`, 300);
  await page.send('Emulation.clearDeviceMetricsOverride');
  // Reload: a new student's first look (the remembered pick is sessionStorage, so a new session starts without it).
  await run('pw:new-session', `(sessionStorage.clear(), 1)`, 10);
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('pw:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'pw:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await page.send('Emulation.setDeviceMetricsOverride', size);
  await sleep(400);
  await run('pw:route-again', `ensureCoachJs().then(() => goExploreHash('games'))`, 1500);
  const d = await run('pw:fresh', defaults, 400);
  if (!d || d.rate !== 'beat' || d.prog !== 0 || !d.random || !d.speedFirst || !d.tempoFirst) fail('after a reload', `Power Chord Switch opened on speed "${d && d.rate}", choice ${d && d.prog} (the computer's pick first: ${d && d.random}), speed row above the choices: ${d && d.speedFirst}, tempo above them: ${d && d.tempoFirst} — it must open on Every beat with the computer's pick, speed and tempo first`);
  check('after a reload', await run('pw:measure:reload', measure, 10));
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* Change Up at the real window, 1366x657 (Friday check R1-3, Jonathan
   2026-10-31). Its 80px charts (639248b) pushed the -5/+5 row and Start down the
   scrolling games screen. Since the wide setup (2026-10-31: the three loop lists
   across the top, settings left, charts right) none of its views needs to scroll.
   For the default screen and a 2-, 3- and 4-chord loop and Random 4, assert Start
   is fully on screen and inside .cc-startbar (whose position:sticky is only a
   safety net for a shorter window; checks.mjs 1ca pins the rule), that the games
   screen does not scroll, and that the three loop lists share one row. Runs after
   powerSwitchWalk, on the same page, with coach.js already loaded. */
async function changeUpWalk(page, run, events, stats) {
  const has = await run('cu:has', `typeof CC_PROGRESSIONS !== 'undefined' && typeof gamesShow === 'function' && typeof ccPickProg === 'function'`, 10);
  if (!has) return;
  const fail = (step, text) => events.push({ step: 'changeup-layout:' + step, kind: 'changeup-layout', text });
  const size = { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false };
  const measure = `(() => { const sc = document.getElementById('games-screen'), st = document.querySelector('#cc-body .coach-start');
    const s = st && st.getBoundingClientRect();
    return { shown: sc.clientHeight > 0, innerH: window.innerHeight, scrollH: sc.scrollHeight, clientH: sc.clientHeight, start: s && { top: Math.round(s.top), bottom: Math.round(s.bottom) },
      bar: !!(st && st.parentElement && st.parentElement.classList.contains('cc-startbar')), power: document.getElementById('cc-body').classList.contains('cc-power'),
      cols: [...document.querySelectorAll('#cc-body .cc-up-groups .cc-group')].map(e => Math.round(e.getBoundingClientRect().top)) }; })()`;
  const idx = pred => `CC_PROGRESSIONS.findIndex(${pred})`;
  const views = [['the default', `gamesShow('cc')`],
    ['a 2-chord loop', `gamesShow('cc'); ccPickProg(${idx('p => !p.random && p.chords.length === 2')})`],
    ['a 3-chord loop', `gamesShow('cc'); ccPickProg(${idx('p => !p.random && p.chords.length === 3')})`],
    ['a 4-chord loop', `gamesShow('cc'); ccPickProg(${idx('p => !p.random && p.chords.length === 4')})`],
    ['Random 4', `gamesShow('cc'); ccPickProg(${idx('p => p.random')})`],
    /* Stand By Me's loop (2026-12-07), whose pill names the song on a second line (songKey). A checkout without it (the
       baseline) measures the default screen again. */
    ['the Stand By Me loop', `gamesShow('cc'); ((i) => { if (i >= 0) ccPickProg(i); })(${idx('p => p.songKey')})`],
    /* 2026-12-30: a pair only the "Pick any two" lists reach, and Random 4 from a smaller set (the same baseline rule). */
    ['a pair from the two lists', `gamesShow('cc'); if (typeof ccPickOwn === 'function') { ccPickOwn(0, 'Dm'); ccPickOwn(1, 'C'); }`],
    ['Random 4 from six chords', `gamesShow('cc'); ((i) => { if (i >= 0) ccPickProg(i); })(${idx('p => p.random && p.pool && p.pool.length === 6')})`]];
  await page.send('Emulation.setDeviceMetricsOverride', size);
  await sleep(400);
  await run('cu:route', `ensureCoachJs().then(() => goExploreHash('games'))`, 1500);
  for (const [name, expr] of views) {
    await run('cu:show:' + name, expr, 500);
    const m = await run('cu:measure:' + name, measure, 10);
    if (!m || !m.shown) { fail(name, 'the games screen is not on screen \u2014 the measurement would be of a hidden panel'); continue; }
    if (m.power) fail(name, 'the setup is in Power Chord Switch mode, not Change Up');
    if (!m.start || m.start.top < 0 || m.start.bottom > m.innerH) fail(name, `Change Up's Start sits at ${m.start && m.start.top}-${m.start && m.start.bottom}px on a ${m.innerH}px screen \u2014 it must be fully on screen (see .cc-startbar)`);
    if (!m.bar) fail(name, "Change Up's Start is not inside .cc-startbar");
    if (m.scrollH > m.clientH) fail(name, `the setup is ${m.scrollH}px tall on a ${m.clientH}px screen \u2014 Change Up's wide setup must fit without scrolling`);
    if (m.cols.length !== 3 || new Set(m.cols).size !== 1) fail(name, `the three loop lists are not on one row (tops: ${m.cols.join(', ')})`);
    stats.changeUpLayouts = (stats.changeUpLayouts || 0) + 1;
  }
  /* The two lists and the charts switch, used as a student does (2026-12-30): a list's change event picks the pair and keeps the focus; the switch
     turns off on a click, stays off on another loop, and is on again once the game was left and opened again. */
  if (await run('cu:switch:has', `typeof ccSetCharts === 'function'`, 10)) {
    const r = await run('cu:switch', `(() => { const sw = () => document.querySelector('#cc-body .cc-show-sw'), on = () => sw() && sw().getAttribute('aria-checked'), out = [];
      gamesShow('cc'); out.push(on()); sw().click(); out.push(on());
      const pick = (side, v) => { const el = document.getElementById('cc-own-' + side); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
      pick(0, 'F'); pick(1, 'A'); out.push(on(), ccPickChords(CC_PROGRESSIONS[cc.progIdx]).join('-'), document.activeElement.id, [...document.querySelectorAll('#cc-body .cc-dia')].map(e => e.id).join(' '));
      gamesShow('hub'); gamesShow('cc'); out.push(on()); return out.join('|'); })()`, 50);
    if (r !== 'true|false|false|F-A|cc-own-1|cc-dia-F cc-dia-A|true') fail('switch', `the chord charts switch and the two lists went ${r} (want on, off after a click, still off on F-A picked in the lists with the second list focused and both charts drawn, on again after leaving the game)`);
    else stats.changeUpSwitch = (stats.changeUpSwitch || 0) + 1;
  }
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* The teacher's TEST TAKES page (#test-takes, 2026-12-14; coach-recordings.js TEST TAKES). On this computer the dev bypass may open
   it (testTakesAllowed: the same hosts as local recording mode), so the walk can: through the real address, the page shows its ten
   rows and the quiet-room line; the first row's Record starts Change Up's own round on Chrome's fake mic (every 2 beats, 60 BPM,
   G-D-Em-C) with the red label and a 'cu' capture; the round is ended early (ccFinish(true), as the round's own end calls it, after
   the count-in and over a second of play), and Save offers both files, take-cu-right-loop1-<date>-<time>.wav and .json, the JSON with the answer
   key and no uid, name or email. Then a made-up student (set as currentUser) on the home page types #test-takes: nothing opens,
   nothing records, the takes are gone. A checkout without the page (the baseline) skips it. */
async function testTakesWalk(page, run, events, stats) {
  const has = await run('tt:has', `typeof testTakesAllowed === 'function' && typeof openTestTakesScreen === 'function'`, 10);
  if (!has) return;
  const fail = (step, text) => events.push({ step: 'test-takes:' + step, kind: 'test-takes', text });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  await run('tt:route', `(location.hash = '#test-takes', true)`, 2500);
  const open = await run('tt:open', `(() => { const s = document.getElementById('test-takes-screen');
    return { shown: !!s && !s.hidden && s.getClientRects().length > 0, rows: document.querySelectorAll('#test-takes-panel .tt-row').length,
      quiet: ((document.querySelector('#test-takes-panel .tt-quiet') || {}).textContent || '').replace(/\\s+/g, ' ').trim(),
      cmd: ((document.querySelector('#test-takes-panel .tt-cmd code') || {}).textContent || '').trim() }; })()`, 10);
  if (!open || !open.shown || open.rows !== 10) { fail('open', `the dev bypass on this computer at #test-takes: ${JSON.stringify(open)} (want the page on screen with 10 rows)`); return; }
  if (open.quiet !== 'Quiet room: no fan, no music, no talking. Tune first. Laptop on the desk, as students use it. Strum on every click.') fail('open', `the top line reads "${open.quiet}"`);
  if (open.cmd !== 'node tools/mic-sim/local-takes-in.mjs <the folder>') fail('open', `the intake command reads "${open.cmd}"`);
  /* the chord check: the new one (what students have since 2026-12-21) is picked when the page opens; the old vote is picked, then New check
     again, so the round below is judged by coach-opencheck.js */
  const pick = await run('tt:check', `(() => { const on = () => [...document.querySelectorAll('#test-takes-panel .tt-check button')].map(b => b.dataset.check + ':' + b.getAttribute('aria-pressed')).join(' ');
    const btn = v => document.querySelector('#test-takes-panel .tt-check [data-check="' + v + '"]');
    const before = on(); btn('today').click(); const old = on(); btn('nine').click(); return { before, old, after: on() }; })()`, 50);
  if (!pick || pick.before !== 'nine:true today:false' || pick.old !== 'nine:false today:true' || pick.after !== 'nine:true today:false') fail('check', `the chord check buttons: ${JSON.stringify(pick)} (want the new one picked at first, the old one after its click, the new one again after its click)`);
  await run('tt:record', `(document.querySelector('#test-takes-panel .tt-rec').click(), true)`, 1500);
  let live = null;
  for (let i = 0; i < 60; i++) {
    live = await run('tt:recording', `(() => ({ phase: cc && cc.phase, test: !!(cc && cc.testTake && cc.openCheck === true && ocEnd > 0), chords: cc && cc.chords ? cc.chords.join('-') : null, bpc: cc && cc.bpc, bpm: cc && cc.bpm,
      rec: !!(micRec && micRec.live && micRec.mode === 'cu'), label: !!document.querySelector('#test-takes-panel #micrec-on'), revoke: !!document.querySelector('#test-takes-panel #micrec-on button'),
      firstPlay: cc && cc.firstPlayAt != null ? Math.round(performance.now() - cc.firstPlayAt) : null }))()`, 250);
    if (live && live.phase === 'play' && live.firstPlay > 1500) break;
  }
  if (!live || !live.test || live.phase !== 'play' || live.chords !== 'G-D-Em-C' || live.bpc !== 2 || live.bpm !== 60 || !live.rec || !live.label || live.revoke)
    { fail('record', `Record on the first row: ${JSON.stringify(live)} (want Change Up playing G-D-Em-C every 2 beats at 60 BPM, a 'cu' capture live, the red label without the student's Stop recording)`); await run('tt:cancel', `testTakesAbort()`, 300); return; }
  /* the blobs are kept as they are made: the page's CSP has no blob: in connect-src, so a blob link cannot be fetched back */
  const done = await run('tt:end', `(async () => { const blobs = new Map(), mk = URL.createObjectURL;
    URL.createObjectURL = b => { const u = mk.call(URL, b); blobs.set(u, b); return u; };
    try { ccFinish(true); await new Promise(r => setTimeout(r, 400)); } finally { URL.createObjectURL = mk; }
    const names = [], hrefs = [], keep = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function(){ names.push(this.download); hrefs.push(this.href); };
    try { const b = document.querySelector('#test-takes-panel .tt-save'); if (b) b.click(); } finally { HTMLAnchorElement.prototype.click = keep; }
    const j = hrefs[1] && blobs.get(hrefs[1]) ? JSON.parse(await blobs.get(hrefs[1]).text()) : null;
    const w = hrefs[0] && blobs.get(hrefs[0]) ? blobs.get(hrefs[0]).size : 0;
    return { names, wavBytes: w, idKeys: j ? ['uid', 'name', 'email', 'period'].filter(k => k in j) : null, answerKey: j && j.answerKey, testTake: j && j.testTake, localTake: j && j.localTake, game: j && j.game, check: j && j.chordCheck,
      changes: j && j.expected ? j.expected.length : null, tick: !!document.querySelector('#test-takes-panel .tt-row.tt-done .tt-tick'), cc: typeof cc !== 'undefined' && !!cc, rec: !!(micRec && micRec.live) }; })()`, 300);
  const base = done && done.names[0] ? done.names[0].replace(/\.wav$/, '') : '';
  if (!done || !/^take-cu-right-loop1-\d{8}-\d{6}$/.test(base) || done.names.join(' ') !== `${base}.wav ${base}.json` || done.wavBytes < 44 + 24000 * 2 * 5 || (done.idKeys || ['?']).length ||
      done.answerKey !== 'right' || done.testTake !== true || done.localTake !== true || done.game !== 'cu' || done.check !== 'nine' || !done.changes || !done.tick || done.cc || done.rec)
    fail('save', `after the round, Save: ${JSON.stringify(done)} (want two downloads take-cu-right-loop1-<date>-<time>.wav and .json, 5 s or more of sound, the JSON with answerKey right, testTake, localTake, game cu, its changes, and no uid, name, email or period; the row ticked; the round and the capture gone)`);
  else stats.testTakes = (stats.testTakes || 0) + 1;
  /* a made-up student on the home page types the address */
  const student = await run('tt:student', `(async () => { const keep = currentUser;
    location.hash = ''; await new Promise(r => setTimeout(r, 600));
    currentUser = { uid: 'test-student-0', displayName: 'Test 0', email: 'test-0-student@example.com', photoURL: null };
    try {
      location.hash = '#test-takes'; await new Promise(r => setTimeout(r, 1200));
      const s = document.getElementById('test-takes-screen');
      return { allowed: testTakesAllowed(), screen: !!s && !s.hidden && s.getClientRects().length > 0, takes: Object.keys(ttTakes).length, cc: typeof cc !== 'undefined' && !!cc, rec: !!(micRec && micRec.live),
        overlays: ['games-screen', 'songs-screen', 'class-activities-screen', 'my-progress-screen'].filter(id => { const e = document.getElementById(id); return e && !e.hidden; }),
        app: getComputedStyle(document.getElementById('app')).display !== 'none' };
    } finally { currentUser = keep; location.hash = ''; await new Promise(r => setTimeout(r, 600)); } })()`, 300);
  if (!student || student.allowed || student.screen || student.takes || student.cc || student.rec || student.overlays.length || !student.app)
    fail('student', `a student at #test-takes: ${JSON.stringify(student)} (want the home page as it was: no test page, no takes, no round, nothing recording)`);
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* Every mic set-up screen at 1366x657, in English AND Spanish (2026-11-13). The
   set-up line (coach.js coachSetupLineHtml, micpre.setup) made Change Up's setup
   682px tall and Strum Radar's, in Spanish, 690px: the games screen scrolled.
   For each screen that carries the line (Change Up as opened, with the pick an
   earlier walk left, then a 2-, 3- and 4-chord loop and Random 4; Power Chord
   Switch as opened, every pair and the songs view; every Strum Radar pattern;
   Pentatonic Simon on guitar; every Finger Gym level; Riff Runner's "My
   guitar" on every open song; every Note Runner level's ready screen) assert: the games screen does
   not scroll, the line is there once and on one row, and Start and the privacy
   line end on screen. A mic fold (coachMicFoldHtml) is measured closed for the height and Start, opened for the one-row line. Always both languages, even with --en-only: the Spanish
   text is the one that overflowed, and the walk takes about half a minute.
   Runs after changeUpWalk, with coach.js loaded. */
async function setupScreensWalk(page, run, events, stats) {
  const has = await run('su:has', `typeof gamesShow === 'function' && typeof coachSetupLineHtml === 'function' && typeof srPickPat === 'function'`, 10);
  if (!has) return;
  const fail = (step, text) => events.push({ step: 'setup-fit:' + step, kind: 'setup-fit', text });
  const screens = [
    ['Change Up', 'cc-body', `[0]`, () => `gamesShow('cc')`],
    ['Change Up, a 2-chord loop', 'cc-body', `[0]`, () => `gamesShow('cc'); ccPickProg(CC_PROGRESSIONS.findIndex(p => !p.random && p.chords.length === 2))`],
    ['Change Up, a 3-chord loop', 'cc-body', `[0]`, () => `gamesShow('cc'); ccPickProg(CC_PROGRESSIONS.findIndex(p => !p.random && p.chords.length === 3))`],
    ['Change Up, a 4-chord loop', 'cc-body', `[0]`, () => `gamesShow('cc'); ccPickProg(CC_PROGRESSIONS.findIndex(p => !p.random && p.chords.length === 4))`],
    ['Change Up, Random 4', 'cc-body', `[0]`, () => `gamesShow('cc'); ccPickProg(CC_PROGRESSIONS.findIndex(p => p.random))`],
    ['Change Up, a pair from the two lists', 'cc-body', `[0]`, () => `gamesShow('cc'); ((i) => { if (i >= 0) ccPickProg(i); })(CC_PROGRESSIONS.findIndex(p => p.own))`],
    ['Power Chord Switch', 'cc-body', `[0]`, () => `gamesShow('power')`],
    ['Power Chord Switch, pair', 'cc-body', `CC_POWER_PROGRESSIONS.map((p, i) => i).filter(i => !CC_POWER_PROGRESSIONS[i].song && !CC_POWER_PROGRESSIONS[i].random)`, i => `gamesShow('power'); ccPickProg(${i})`],
    ['Power Chord Switch, the songs view', 'cc-body', `[0]`, () => `gamesShow('power'); ccPickProg(ccProgs().findIndex(pr => pr.song))`],
    ['Strum Radar, pattern', 'sr-body', `SH_PATTERNS.map((_, i) => i)`, i => `gamesShow('radar'); srPickPat(${i})`],
    ['Pentatonic Simon on guitar', 'psg-body', `[0]`, () => `gamesShow('simonguitar')`],
    ['Finger Gym, level', 'nr-body', `FG_LEVELS.map((_, i) => i)`, i => `gamesShow('fingergym'); fgPick(${i})`],
    ['Note Runner: Fretboard, level', 'nr-body', `FB_LEVELS.map((_, i) => i)`, i => `gamesShow('fretrunner'); fbPick(${i})`],
    ['Riff Runner, My guitar, song', 'rn-body', `RN_SONGS.map((_, i) => i).filter(i => rnSongUnlocked(i))`, i => `gamesShow('runner'); rnPick(${i}); rnSetMode(true)`],
    ['Note Runner, level', 'nr-body', `NR_LEVELS.map((_, i) => i)`, i => `gamesShow('noterunner'); nrPick(${i})`]];
  // Rows are counted over the line's TEXT nodes only: its line icon (gcIco, vertical-align -0.15em) sits a pixel off the text's top and is not a row.
  // The games with a mic fold; opened, all three still end Start on a 657px screen (measured 2026-12-20, EN and ES).
  const OPEN_FOLD_FITS = ['Change Up', 'Power Chord Switch', 'Strum Radar'];
  const probe = body => `(() => { const sc = document.getElementById('games-screen'), want = t('micpre.setup');
    const scrollH0 = sc.scrollHeight, start0 = [...document.querySelectorAll('#${body} .coach-start')].find(e => e.offsetParent);
    const startBottom0 = start0 ? Math.round(start0.getBoundingClientRect().bottom) : null;
    document.querySelectorAll('#${body} details.coach-mic-fold').forEach(d => { d.open = true; });
    const scrollOpen = sc.scrollHeight, startO = [...document.querySelectorAll('#${body} .coach-start')].find(e => e.offsetParent);
    const startOpen = startO ? Math.round(startO.getBoundingClientRect().bottom) : null;
    const lines = [...document.querySelectorAll('#${body} .coach-tip')].filter(e => e.textContent.includes(want));
    let rows = 0; if (lines[0]) { const tops = new Set(), w = document.createTreeWalker(lines[0], NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].filter(x => x.width > 1).forEach(x => tops.add(Math.round(x.top))); } rows = tops.size; }
    const st = [...document.querySelectorAll('#${body} .coach-start')].find(e => e.offsetParent), ft = [...document.querySelectorAll('#games-panel .coach-foot')].find(e => e.offsetParent);
    document.querySelectorAll('#${body} details.coach-mic-fold').forEach(d => { d.open = false; });
    return { shown: sc.clientHeight > 0, scrollH: scrollH0, scrollOpen, startOpen, clientH: sc.clientHeight, innerH: innerHeight, lines: lines.length, rows,
      start: startBottom0, foot: ft ? Math.round(ft.getBoundingClientRect().bottom) : null, footWanted: !!document.querySelector('#games-panel .coach-foot') }; })()`;
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
  for (const lang of ['en', 'es']) {
    await run('su:lang:' + lang, `setLang('${lang}')`, 600);
    await run('su:route:' + lang, `ensureCoachJs().then(() => goExploreHash('games'))`, 1200);
    for (const [name, body, list, go] of screens) {
      const vs = (await run('su:list:' + name, list, 10)) || [];
      if (!vs.length) fail(name + ' (' + lang + ')', 'nothing to walk');
      for (const v of vs) {
        const w = `${name}${vs.length > 1 || list !== '[0]' ? ' ' + (v + 1) : ''} (${lang})`;
        await run('su:show:' + w, go(v), 350);
        const m = await run('su:measure:' + w, probe(body), 10);
        if (!m || !m.shown) { fail(w, 'the games screen is not on screen'); continue; }
        if (m.scrollH > m.clientH) fail(w, `the set-up screen is ${m.scrollH}px tall on a ${m.clientH}px screen — it must fit 1366x657 without scrolling`);
        if (m.lines !== 1) fail(w, `the set-up line (micpre.setup) is there ${m.lines} times, want once`);
        else if (m.rows !== 1) fail(w, `the set-up line wraps to ${m.rows} rows, want one`);
        if (m.start == null || m.start > m.innerH) fail(w, `Start ends at ${m.start}px on a ${m.innerH}px screen`);
        // The fold OPEN (a student who opened it): Start must stay on screen too, for the games that have room.
        if (OPEN_FOLD_FITS.some(n => name.startsWith(n)) && (m.startOpen == null || m.startOpen > m.innerH)) fail(w, `with the mic fold open Start ends at ${m.startOpen}px on a ${m.innerH}px screen`);
        if (m.footWanted && (m.foot == null || m.foot > m.innerH)) fail(w, `the privacy line ends at ${m.foot}px on a ${m.innerH}px screen`);
        stats.setupScreens = (stats.setupScreens || 0) + 1;
      }
    }
  }
  await run('su:lang-en', `setLang('en')`, 600);
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* Chord Blitz and Fret Zap at 1366x657 (2026-10-31): the picture on the left and
   the four answers as a 2x2 grid on the right (.cb-cols), the clock across the
   top. Starts each game, and for Chord Blitz both directions (name the shape,
   spot the shape), and asserts the answers are two columns by two rows with the
   picture to their left, the screen does not scroll, and every answer button is
   fully on screen. A checkout without the two columns (the baseline) fails it. */
async function twoColumnQuizWalk(page, run, events, stats) {
  const has = await run('qz:has', `typeof gamesShow === 'function' && typeof cbPickDir === 'function'`, 10);
  if (!has) return;
  const size = { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false };
  const measure = body => `(() => { const sc = document.getElementById('games-screen'), a = [...document.querySelectorAll('#${body} .cb-answer')].map(e => e.getBoundingClientRect()),
    pic = document.querySelector('#${body} .cb-cols > :first-child'), p = pic && pic.getBoundingClientRect();
    return { scrollH: sc.scrollHeight, clientH: sc.clientHeight, innerH: window.innerHeight, n: a.length, lefts: [...new Set(a.map(r => Math.round(r.left)))].length, tops: [...new Set(a.map(r => Math.round(r.top)))].length,
      minLeft: a.length ? Math.round(Math.min(...a.map(r => r.left))) : 0, bottom: a.length ? Math.round(Math.max(...a.map(r => r.bottom))) : 0, picRight: p ? Math.round(p.right) : null }; })()`;
  await page.send('Emulation.setDeviceMetricsOverride', size);
  await sleep(400);
  await run('qz:route', `ensureCoachJs().then(() => goExploreHash('games'))`, 1500);
  for (const [name, body, expr] of [['Chord Blitz, name it', 'cb-body', `gamesShow('blitz'); cbPickDir('name')`], ['Chord Blitz, spot it', 'cb-body', `gamesShow('blitz'); cbPickDir('spot')`], ['Fret Zap', 'fz-body', `gamesShow('fretzap')`]]) {
    await run('qz:show:' + name, expr, 400);
    await run('qz:start:' + name, `document.querySelector('#${body} .coach-start').click()`, 500);
    const m = await run('qz:measure:' + name, measure(body), 10);
    const fail = text => events.push({ step: 'quiz-layout:' + name, kind: 'quiz-layout', text: `${name}: ${text}` });
    if (!m || m.n !== 4) { fail(`${m && m.n} answer buttons, expected 4`); continue; }
    if (m.lefts !== 2 || m.tops !== 2) fail(`the answers are ${m.lefts} columns by ${m.tops} rows, expected a 2x2 grid`);
    if (m.picRight == null || m.picRight > m.minLeft) fail(`the picture (right edge ${m.picRight}px) is not to the left of the answers (${m.minLeft}px)`);
    if (m.scrollH > m.clientH) fail(`the play screen is ${m.scrollH}px tall on a ${m.clientH}px screen \u2014 it must fit without scrolling`);
    if (m.bottom > m.innerH) fail(`the answers end at ${m.bottom}px on a ${m.innerH}px screen`);
    stats.quizLayouts = (stats.quizLayouts || 0) + 1;
    await run('qz:stop:' + name, `typeof cbStop === 'function' && cbStop(); typeof fzStop === 'function' && fzStop(); 1`, 100);
  }
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* Drawn strum patterns (step.strum, buildStrum — ca-46, 2026-11-03). Every
   class-activity step with a `strum`, in English and Spanish, on its own
   Focus step: one cell per eighth note (8 per bar), an arrow cell numbered
   0..N-1 for every D / U in the pattern and none for a dot, the chord name over
   the first cell of each bar, the same columns in every row, nothing sticking
   out sideways at 1366 or 390 px; then ▶ Play strum lights one arrow and Stop
   puts the button back. A checkout without strum steps skips it. */
async function strumWalk(page, run, events, stats) {
  const list = await run('strum:list', `typeof buildStrum === 'function' ? CLASS_ACTIVITIES.filter(a => !a.teacherOnly && (a.steps || []).some(s => s.strum)).map(a => ({ id: a.id, steps: a.steps.map((s, i) => s.strum ? { i, pattern: s.strum.pattern, bars: s.strum.bars, hideNames: s.strum.hideNames === true, path: s.path || '', listen: s.strum.listen === true } : null).filter(Boolean) })) : []`, 10);
  if (!list || !list.length) return;
  const fail = (w, text) => events.push({ step: 'strum:' + w, kind: 'strum', text });
  const metrics = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await run('strum:open', 'openClassActivitiesScreen()', 600);
  for (const lang of LANGS) {
    await run('strum:' + lang, `setLang('${lang}')`, 600);
    for (const a of list) {
      await run('strum:focus:' + a.id, `caFocusActivity('${a.id}')`, 700);
      for (const st of a.steps) {
        const w = `${a.id} step ${st.i + 1} ${lang}`;
        // A step on a path (ca-46) is on screen only once that path is picked — see pathsWalk.
        if (st.path) await run('strum:path:' + w, `caPickPath('${a.id}', '${st.path}')`, 600);
        await run('strum:go:' + w, `caFocusGo('${a.id}', ${st.i})`, 600);
        const hits = [...String(st.pattern)].filter(c => c === 'D' || c === 'U').length * st.bars.length;
        const probe = `(() => { const li = document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"]'); const bd = li && li.querySelector('.strum-board'); if (!bd || !bd.offsetParent) return null;
          const rows = [...bd.querySelectorAll('.strum-row')]; const cells = [...bd.querySelectorAll('.strum-cell')];
          const xs = rows.map(r => [...r.children].map(c => Math.round(c.getBoundingClientRect().left)));
          return { cells: cells.length, seqs: cells.filter(c => c.hasAttribute('data-seq')).map(c => +c.getAttribute('data-seq')),
            names: cells.map(c => c.querySelector('.strum-chord').textContent).filter(Boolean),
            aligned: xs.every(x => x.every((v, k) => v === xs[0][k])), over: bd.scrollWidth - bd.clientWidth, docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`;
        const m = await run('strum:probe:' + w, probe, 10);
        if (!m) { fail(w, 'no strum board on screen'); continue; }
        if (m.cells !== st.bars.length * 8) fail(w, `${m.cells} cells for ${st.bars.length} bars, not ${st.bars.length * 8}`);
        if (JSON.stringify(m.seqs) !== JSON.stringify([...Array(hits).keys()])) fail(w, `arrow cells numbered ${JSON.stringify(m.seqs)}, not 0..${hits - 1}`);
        // hideNames (ca-53's muted step, 2026-11-17): the bars carry a chord only for ▶ Play strum's sound; no name is drawn.
        const wantNames = st.hideNames ? [] : st.bars;
        if (JSON.stringify(m.names) !== JSON.stringify(wantNames)) fail(w, `chord names ${JSON.stringify(m.names)}, not ${JSON.stringify(wantNames)}`);
        if (!m.aligned) fail(w, 'the columns do not line up from row to row');
        if (m.over > 0 || m.docOver > 0) fail(w, `sticks out sideways at 1366 px (${m.over} / ${m.docOver})`);
        await metrics(390, 800); await sleep(400);
        const n = await run('strum:narrow:' + w, probe, 10);
        if (!n || n.over > 0 || n.docOver > 0 || !n.aligned) fail(w, 'at 390 px: ' + JSON.stringify(n && { over: n.over, docOver: n.docOver, aligned: n.aligned }));
        await metrics(1366, 657); await sleep(400);
        if (lang === 'en') {
          await run('strum:play:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 1300);
          const litNow = () => run('strum:lit:' + w, `[...document.querySelectorAll('.ca-card[open] .ca-step[data-idx="${st.i}"] .strum-cell.beat-now')].map(c => +c.getAttribute('data-seq'))`, 10);
          let lit = await litNow();
          /* A pattern whose second strum is three eighths after the first (ca-53's D..U..DU) is still on its first
             arrow at 1.3 s at 60 BPM (the second is due at 1.5 s): correct, and it failed this step on 2026-11-16.
             So while only the FIRST arrow is lit, look again for up to 2.4 s more (a whole bar at 60 BPM is 4 s;
             no pattern's second strum is later than that). Anything else lit, or nothing, fails at once as before. */
          /* 2026-12-03: a one-strum-a-bar pattern ('D.......', the Unit 4 chord-switching steps) has its second strum a
             whole bar after the first: 4 s at 60 BPM, past that 3.7 s. So the wait is worked out from the step: the
             eighths from the first strum to the second (into the next bar when the pattern has one strum) at the
             slider's tempo, plus one second, and never less than the 2.4 s above. */
          const litBpm = (await run('strum:lit-bpm:' + w, `(() => { const r = document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum input[type="range"]'); return r ? +r.value : 0; })()`, 10)) || 60;
          const hitAt = [...String(st.pattern)].map((c, k) => (c === 'D' || c === 'U') ? k : -1).filter(k => k >= 0);
          /* Counted from ▶ Play, not from the first strum (review 2026-12-03, R2-7): a pattern that opens on a rest
             has its second strum that much later. Every pattern on the site opens on a strum today. */
          const gapEighths = hitAt.length > 1 ? hitAt[1] : hitAt[0] + 8;
          const litPolls = Math.max(12, Math.ceil((gapEighths * 30 / litBpm + 1 - 1.3) / 0.2));
          for (let i = 0; i < litPolls && lit && lit.length === 1 && lit[0] === 0; i++) { await sleep(200); lit = await litNow(); }
          if (!lit || lit.length !== 1 || !(lit[0] >= 1 && lit[0] < hits)) fail(w, 'after 1.3 to ' + (1.3 + litPolls * 0.2).toFixed(1) + ' s of ▶ Play strum the lit arrows are ' + JSON.stringify(lit) + ', expected one, past the first');
          await run('strum:stop:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 300);
          const idle = await run('strum:idle:' + w, `(() => { const b = document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn'); return !b.classList.contains('playing') && b.textContent.includes(t('strum.play')); })()`, 10);
          if (!idle) fail(w, 'Stop did not put ▶ Play strum back');
          /* ▶ Play strum clicks on every beat the whole time, every click the same (2026-11-09; the 1 was higher before), sounds a down
             strum louder than an up strum (2026-11-04), and stops a running Metronome first (2026-11-09). pcClick/playNote are recorded, not muted. */
          await run('strum:metro-pre:' + w, `(() => { if (!metroRunning) startMetro(); return metroRunning; })()`, 100);
          await run('strum:rec-on:' + w, `(() => { window.__sc = { clicks: [], gains: [] }; window.__pcClick0 = window.pcClick; window.__playNote0 = window.playNote;
            window.pcClick = function(at, countIn, gain){ window.__sc.clicks.push(!!countIn + '/' + gain); return window.__pcClick0.apply(this, arguments); };
            window.playNote = function(m, g){ window.__sc.gains.push(+g.toFixed(4)); return window.__playNote0.apply(this, arguments); }; })()`, 10);
          await run('strum:rec-play:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 1800);
          const rec = await run('strum:rec-read:' + w, `(() => { const r = window.__sc; r.metro = metroRunning; window.pcClick = window.__pcClick0; window.playNote = window.__playNote0; return r; })()`, 10);
          await run('strum:rec-stop:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 300);
          const gset = rec ? [...new Set(rec.gains)].sort((x, y) => y - x) : [];
          const firstUpSec = String(st.pattern).indexOf('U') * 30 / litBpm;   // an eighth is 30 / BPM seconds; -1 (no up strum) is negative
          if (!rec || rec.metro !== false) fail(w, '▶ Play strum left the Metronome running under its own clicks');
          if (!rec || rec.clicks.length < 2 || rec.clicks.some(a => a !== rec.clicks[0])) fail(w, '▶ Play strum clicks were ' + JSON.stringify(rec && rec.clicks) + ' (count-in/gain; pcClick has no accent since 2026-11-25), expected at least two clicks, all the same, in the first 1.8 s');
          /* 2026-12-03: a pattern with no up strum ('D.......', 'D.D.D.D.': the Unit 4 chord cards) has nothing quieter to
             compare with: there every strum heard must be the same loudness (one gain). A pattern with an up strum keeps
             the old rule unchanged. */
          /* That one gain must be a DOWN strum's (review 2026-12-03, R2-6): chordGain(strings) × STRUM_DOWN_GAIN for
             some string count 1 to 6, so an all-down step also fails when its strums play at the up gain or unmarked. */
          /* The same holds for a pattern whose first up strum falls outside the 1.8 s listened to (2026-12-03: ca-71's
             'D.D.DUDU' at 70 BPM has it at 2.1 s): only down strums are heard. From 1.5 to 2.0 s either is right. */
          else if (!String(st.pattern).includes('U') || (firstUpSec >= 1.5 && gset.length === 1)) {
            const downGains = await run('strum:down-gains:' + w, `[1, 2, 3, 4, 5, 6].map(n => +(chordGain(n) * STRUM_DOWN_GAIN).toFixed(4))`, 10);
            if (gset.length !== 1) fail(w, 'an all-down pattern played strums at ' + JSON.stringify(rec.gains) + ', expected every down strum at one loudness');
            else if (!downGains || !downGains.includes(gset[0])) fail(w, 'an all-down pattern played its strums at gain ' + gset[0] + ', expected a down strum\'s gain, one of ' + JSON.stringify(downGains));
          }
          else if (gset.length !== 2 || Math.abs(gset[0] / gset[1] - 1.25 / 0.8) > 0.02 || rec.gains[0] !== gset[0]) fail(w, 'down/up strum loudness was ' + JSON.stringify(rec.gains) + ', expected a louder first (down) strum and quieter up strums, ratio 1.56');
          /* ▶ Play clicks opens the site's Metronome at the card's slider tempo (60 by default), in 4/4, running (2026-11-04, tempo 2026-11-06). The meter is parked
             in 6/8 first (setMetroMeter(6); no buttons since 2026-11-25) so "put back to one click per beat" is tested. */
          /* The card's own slider tempo: 60 unless the step sets one (ca-52 opens at 85, 2026-11-15). */
          const wantBpm = (await run('strum:card-bpm:' + w, `(() => { const r = document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum input[type="range"]'); return r ? +r.value : 0; })()`, 10)) || 60;
          await run('strum:metro-set:' + w, `(() => { const s = document.getElementById('bpm-slider'); s.value = 100; onBpmSlider('100'); setMetroMeter(6); if (metroRunning) stopMetro(); })()`, 100);
          await run('strum:clicks:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .strum-clicks-btn').click()`, 400);
          const mt = await run('strum:metro-state:' + w, `({ open: document.getElementById('metro-popup').classList.contains('open'), bpm: +document.getElementById('bpm-slider').value, shown: document.getElementById('bpm-display').textContent, running: metroRunning, meter: getMetroMeter(), clickSec: metroClickSec(), meterRow: !!document.querySelector('#metro-popup .meter-btn'), strumStopped: !document.querySelector('.tab--strum .play-seq-btn.playing') })`, 10);
          if (!mt || !mt.open || mt.bpm !== wantBpm || mt.shown !== String(wantBpm) || !mt.running || mt.meter !== 4 || Math.abs(mt.clickSec - 60 / wantBpm) > 1e-9 || mt.meterRow || !mt.strumStopped) fail(w, '▶ Play clicks did not open a running metronome at ' + wantBpm + ' BPM, one click per beat (it was parked in 6/8), with no time-signature buttons: ' + JSON.stringify(mt));
          await run('strum:metro-off:' + w, `(() => { if (metroRunning) stopMetro(); closePopup('metro'); })()`, 100);
          /* The card's slider moved off its default (a drag: value set, "input" fired): ▶ Play clicks must follow it. Left at 60 the test above
             cannot tell "follows the slider" from "always 60" (2026-11-06 Friday check). The metronome is parked at 100 first, so "left where it
             was" fails too; the card's slider goes back afterwards (its value is saved in localStorage per step). */
          const SL = `.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .bpm-slider`;
          const moved = await run('strum:slider-move:' + w, `(() => { const s = document.querySelector('${SL}'); if (!s) return null; const was = s.value, lo = +s.min, hi = +s.max,
            to = [77, 83, 71, 89, 95].find(x => x >= lo && x <= hi && x !== +was && x !== 60 && x !== 100); if (to == null) return null;
            s.value = String(to); s.dispatchEvent(new Event('input', { bubbles: true })); return { was, to, readout: s.parentNode.querySelector('.bpm-readout').textContent }; })()`, 50);
          if (!moved || moved.readout !== moved.to + ' BPM') fail(w, 'could not move the strum card\'s tempo slider off its default: ' + JSON.stringify(moved));
          else {
            await run('strum:metro-set2:' + w, `(() => { const s = document.getElementById('bpm-slider'); s.value = 100; onBpmSlider('100'); setMetroMeter(6); if (metroRunning) stopMetro(); })()`, 100);
            await run('strum:clicks2:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .strum-clicks-btn').click()`, 400);
            const mt2 = await run('strum:metro-state2:' + w, `({ bpm: +document.getElementById('bpm-slider').value, shown: document.getElementById('bpm-display').textContent, running: metroRunning, meter: getMetroMeter() })`, 10);
            if (!mt2 || mt2.bpm !== moved.to || mt2.shown !== String(moved.to) || !mt2.running || mt2.meter !== 4) fail(w, '▶ Play clicks did not follow the card\'s tempo slider (' + moved.to + ' BPM; the Metronome was parked at 100): ' + JSON.stringify(mt2));
            /* ▶ Play strum at the moved tempo: the gap between its first two clicks follows the slider (60000 / BPM ms), not the default 60 (review 2026-11-08: the Play strum checks above pass at any tempo). */
            await run('strum:rec2-on:' + w, `(() => { window.__sc = { ts: [] }; window.__pcClick0 = window.pcClick; window.pcClick = function(at, countIn, gain){ window.__sc.ts.push(performance.now()); return window.__pcClick0.apply(this, arguments); }; })()`, 10);
            await run('strum:rec2-play:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 1700);
            const rec2 = await run('strum:rec2-read:' + w, `(() => { const r = window.__sc; window.pcClick = window.__pcClick0; return r; })()`, 10);
            await run('strum:rec2-stop:' + w, `document.querySelector('.ca-card[open] .ca-step[data-idx="${st.i}"] .tab--strum .play-seq-btn').click()`, 300);
            const gap2 = rec2 && rec2.ts.length >= 2 ? rec2.ts[1] - rec2.ts[0] : null;
            if (gap2 == null || Math.abs(gap2 - 60000 / moved.to) > 90) fail(w, '▶ Play strum at the card\'s ' + moved.to + ' BPM clicked ' + (gap2 == null ? 'fewer than twice' : Math.round(gap2) + ' ms apart') + ', expected about ' + Math.round(60000 / moved.to) + ' ms');
            await run('strum:metro-off2:' + w, `(() => { if (metroRunning) stopMetro(); closePopup('metro'); const s = document.querySelector('${SL}'); s.value = ${JSON.stringify(String(moved.was))}; s.dispatchEvent(new Event('input', { bubbles: true })); })()`, 100);
          }
        }
        /* The strum-pattern check (coach-strumcheck.js, 2026-11-14): one button, in a row UNDER the board, on a `listen` step and none on
           any other (Jonathan: no box; "it should be underneath"). The microphone refused through the "Turn on the microphone" panel
           (Block) leaves the button ready with the refusal line, the mic off and no mark on the board. Then one real round (the fake mic,
           the step's slider at its top) at 1366x657: the board and the button inside the window, the bar being played in the window at
           bars 1, 4, 5 and 8 ("it doesn't scroll down to reveal what's next"), the row one line (32 px measured; 36 allowed), the button Stop
           during it; after it one summary line, no line per bar, the button back to its word, the frame's beat classes off.
           getUserMedia and the Permissions API are replaced for the refusal only and put back. */
        const SCQ = `.ca-card[open] .ca-step[data-idx="${st.i}"]`;
        const scBtns = await run('strum:sc-count:' + w, `document.querySelectorAll('${SCQ} .coach-btn[data-strumcheck]').length`, 10);
        if (scBtns !== (st.listen ? 1 : 0)) fail(w, `${scBtns} strum-check buttons, want ${st.listen ? 1 : 0}`);
        if (st.listen && lang === 'en') {
          const SCBOX = `(() => { const R = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
            const b = R(document.querySelector('${SCQ} .strum-board')), u = R(document.querySelector('${SCQ} .coach-btn[data-strumcheck]')), row = R(document.querySelector('${SCQ} .sc-row'));
            const c = typeof sc !== 'undefined' && sc && sc.cells && sc.cur >= 0 ? R(sc.cells[sc.cur]) : null, H = innerHeight;
            return { b, u, row, c, H, below: !!(b && u && u.top >= b.bottom), boardIn: !!b && b.top >= 0 && b.bottom <= H, btnIn: !!u && u.top >= 0 && u.bottom <= H, curIn: c ? c.top >= 0 && c.bottom <= H : null,
              label: (document.querySelector('${SCQ} .sc-play-label') || {}).textContent || '', phase: typeof sc !== 'undefined' && sc ? sc.phase : null, bar: typeof sc !== 'undefined' && sc ? Math.floor(Math.max(0, sc.cur) / 8) + 1 : 0 }; })()`;
          const pl = await run('strum:sc-place:' + w, SCBOX, 10);
          if (!pl || !pl.below) fail(w, 'the strum-check button is not under the board: ' + JSON.stringify(pl));
          await run('strum:sc-stub:' + w, `(() => { window.__scGum = navigator.mediaDevices.getUserMedia; window.__scPerm = navigator.permissions && navigator.permissions.query; window.__scAsked = 0;
            navigator.mediaDevices.getUserMedia = () => { window.__scAsked++; return Promise.reject(new DOMException('blocked', 'NotAllowedError')); };
            if (navigator.permissions) navigator.permissions.query = () => Promise.resolve({ state: 'prompt' });
            try { localStorage.removeItem('gc-mic-ok'); } catch (e) {} })()`, 10);
          /* One tempo: the step's slider (the only tempo control) set to 100 before the click; the check takes 100. */
          const slWas = await run('strum:sc-tempo-was:' + w, `document.querySelector('${SCQ} .tab--strum .bpm-slider').value`, 10);
          await run('strum:sc-tempo-set:' + w, `(() => { const s = document.querySelector('${SCQ} .tab--strum .bpm-slider'); s.value = '100'; s.dispatchEvent(new Event('input', { bubbles: true })); })()`, 100);
          await run('strum:sc-open:' + w, `document.querySelector('${SCQ} .coach-btn[data-strumcheck]').click()`, 2500);
          const o1 = await run('strum:sc-strip:' + w, `(() => { const c = document.querySelector('${SCQ} .sc-row #coach-card'); return c ? { bpm: sc ? sc.bpm : null, panel: !!c.querySelector('.micpre-ask button'), box: !!document.querySelector('.sc-card, ${SCQ} .coach-bpm-row'), rowH: Math.round(document.querySelector('${SCQ} .sc-row').getBoundingClientRect().height) } : null; })()`, 10);
          if (!o1) fail(w, 'the strum-check button opened nothing in its row under the board');
          else {
            if (o1.bpm !== 100) fail(w, `with the step's slider set to 100 the check took ${o1.bpm} BPM`);
            if (o1.box) fail(w, 'the old Listening Coach box or its tempo row is back');
            if (!o1.panel) fail(w, 'the click did not show the "Turn on the microphone" panel in the row (Permissions API says prompt)');
            else {
              if (o1.rowH > 64) fail(w, `the row with the one-time mic panel is ${o1.rowH} px tall, want two lines at most (64)`);
              await run('strum:sc-allow:' + w, `document.querySelector('${SCQ} #coach-card .micpre-ask button').click()`, 1200);
            }
            const o2 = await run('strum:sc-refused:' + w, `(() => { const c = document.querySelector('${SCQ} #coach-card'); return { strip: !!c, note: c ? (c.querySelector('.coach-note') || {}).textContent || '' : '', label: (document.querySelector('${SCQ} .sc-play-label') || {}).textContent || '', live: !!window.coachMicLive, asked: window.__scAsked, marks: document.querySelectorAll('${SCQ} .strum-cell.sc-now, ${SCQ} .strum-cell.sc-ok, ${SCQ} .strum-cell.sc-bad, ${SCQ} .sc-mark').length, said: [t('micpre.again'), t('tools.micDenied')], word: t('sc.play') }; })()`, 10);
            if (!o2 || !o2.strip || o2.label !== o2.word || o2.asked !== 1 || o2.live || o2.marks || !o2.said.some(x => x && o2.note.includes(x.slice(0, 20)))) fail(w, 'after the mic was refused: ' + JSON.stringify(o2));
          }
          await run('strum:sc-unstub:' + w, `(() => { navigator.mediaDevices.getUserMedia = window.__scGum; if (window.__scPerm) navigator.permissions.query = window.__scPerm; if (typeof coachClose === 'function') coachClose(); })()`, 100);
          /* One real round, the fake mic, the slider at its top (no tempo limit; the shortest round). */
          await run('strum:sc-top:' + w, `(() => { const s = document.querySelector('${SCQ} .tab--strum .bpm-slider'); s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); try { localStorage.setItem('gc-mic-ok', '1'); } catch (e) {} })()`, 100);
          /* the page scrolled so the board starts half above the window: the round must bring the board and its row back (scKeepInView) */
          const off = await run('strum:sc-scroll-off:' + w, `(() => { const bd = document.querySelector('${SCQ} .strum-board'), b = bd.getBoundingClientRect();
            let el = bd.parentElement; while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
            const box = el || document.scrollingElement; box.style.paddingBottom = '700px'; box.scrollTop += Math.round(b.top + b.height / 2);
            return { top: Math.round(bd.getBoundingClientRect().top), box: box === document.scrollingElement ? 'page' : (box.className || box.tagName) }; })()`, 200);
          if (!off || !(off.top < 0)) fail(w, `could not scroll the board's top above the window (${JSON.stringify(off)}): the scroll check below proves nothing`);
          await run('strum:sc-go:' + w, `document.querySelector('${SCQ} .coach-btn[data-strumcheck]').click()`, 1500);
          const seen = {}; let tallest = 0, stopWord = null;
          for (let i = 0; i < 300; i++) {
            const x = await run('strum:sc-watch:' + w, SCBOX, 0);
            if (!x) break;   // the step failed (it is in the list already): nothing to watch
            if (x.row) tallest = Math.max(tallest, x.row.h);
            if (x.phase === 'listening'){ if (stopWord == null) stopWord = x.label; if ([1, 4, 5, 8].includes(x.bar) && !seen[x.bar]) seen[x.bar] = x; }
            if (x.phase === 'report' || x.phase == null) break;
            await sleep(100);
          }
          for (const b of [1, 4, 5, 8]) { const x = seen[b]; if (!x) fail(w, `the round never showed bar ${b} being played`); else if (!x.curIn || !x.boardIn || !x.btnIn) fail(w, `at bar ${b} the bar being played, the board or the button is outside the window: ${JSON.stringify({ c: x.c, b: x.b, u: x.u, H: x.H })}`); }
          if (tallest > 36) fail(w, `the row under the board grew to ${tallest} px during the round, want one line (32 measured; 36 at most)`);
          if (stopWord !== await run('strum:sc-stopword:' + w, `t('games.common.stop')`, 0)) fail(w, `during the round the button read "${stopWord}", want Stop`);
          const o3 = await run('strum:sc-after:' + w, `(() => { const c = document.querySelector('${SCQ} #coach-card'), txt = c ? c.textContent : ''; return { phase: sc ? sc.phase : null, summary: !!(c && c.querySelector('.sc-summary')), perBar: /\\bBar \\d/.test(txt) || !!(c && c.querySelector('.sc-line')), label: (document.querySelector('${SCQ} .sc-play-label') || {}).textContent || '', word: t('sc.play'), frame: document.querySelector('${SCQ} .strum-board').className }; })()`, 10);
          if (!o3 || o3.phase !== 'report' || !o3.summary || o3.perBar || o3.label !== o3.word || /sc-(frame|pulse)/.test(o3.frame)) fail(w, 'after the round: ' + JSON.stringify(o3));
          /* the too-noisy gate (count-in level, 2026-11-14): whichever way it went, the board and the line agree */
          const g = await run('strum:sc-gate:' + w, `(() => { const c = document.querySelector('${SCQ} #coach-card'); return { tooLoud: !!(sc && sc.tooLoud), level: sc ? sc.gateLevel : null, coloured: document.querySelectorAll('${SCQ} .strum-cell.sc-ok, ${SCQ} .strum-cell.sc-bad, ${SCQ} .sc-mark').length, line: c ? (c.querySelector('.sc-summary') || {}).textContent || '' : '', want: t('sc.tooLoudCounted') }; })()`, 10);   /* a full round: the line says it counted */
          if (g && g.tooLoud && (g.coloured || g.line !== g.want)) fail(w, 'a too-noisy round coloured the board or did not say so: ' + JSON.stringify(g));
          if (g && !g.tooLoud && g.line === g.want) fail(w, 'a round the gate let through says it was too noisy: ' + JSON.stringify(g));
          if (g) stats.strumGate = (stats.strumGate || '') + (g.tooLoud ? 'too noisy' : 'graded') + ' (count-in level ' + (g.level == null ? '-' : g.level.toFixed(4)) + ')';
          await run('strum:sc-tempo-back:' + w, `(() => { document.querySelectorAll('[style*="padding-bottom: 700px"]').forEach(el => { el.style.paddingBottom = ''; }); if (typeof coachClose === 'function') coachClose(); ['ca-52:0', 'ca-52:0:r1'].forEach(k => { try { if (caStepDone[k]) onCaStepChange(k, false); } catch (e) {} }); const s = document.querySelector('${SCQ} .tab--strum .bpm-slider'); s.value = ${JSON.stringify(String(slWas))}; s.dispatchEvent(new Event('input', { bubbles: true })); })()`, 100);
          const o4 = await run('strum:sc-closed:' + w, `({ strip: !!document.querySelector('#coach-card'), next: !!document.querySelector('${SCQ} .ca-focus-next, ${SCQ} .ca-mark-btn, ${SCQ} .sc-rounds'), board: !!document.querySelector('${SCQ} .strum-board'), label: (document.querySelector('${SCQ} .sc-play-label') || {}).textContent || '', word: t('sc.play') })`, 10);
          if (!o4 || o4.strip || !o4.next || !o4.board || o4.label !== o4.word) fail(w, 'after the check was closed the step is not as it was: ' + JSON.stringify(o4));
          stats.strumChecks = (stats.strumChecks || 0) + 1;
        }
        stats.strumSteps = (stats.strumSteps || 0) + 1;
      }
    }
  }
  if (list.some(a => a.steps.some(s => s.listen)) && !stats.strumChecks) fail('sc', 'a step has the strum-pattern check and the walk never opened it');
  await run('strum:en', "setLang('en')", 600);
  await run('strum:close', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* Paths (`paths` on a Focus-view activity — ca-46, 2026-11-04). For every
   paths activity, in both languages: the open card shows the chooser (one
   .ca-path per path, each with a silent strum preview with no buttons and a
   step list of its route's length, a Start button) and no steps or dots;
   Start on path 1 shows that route's steps (dots = route length, "Step 1 of
   N" by route), the "Path: …" row and no chooser; Got it ticks the first step
   and moves to the second; Change path brings the chooser back; Start on
   path 2 shows ITS route with no tick carried over, and a tick on its first
   step then survives a switch back to path 1 and forward again (ticks hang
   off the flat index). The pick itself is saved in caSteps as <id>:path:<key>
   and only one path key is ever set. Finally the pick is cleared so the walk
   leaves nothing behind. A checkout without paths activities skips it. */
async function pathsWalk(page, run, events, stats) {
  const list = await run('paths:list', `typeof caHasPaths === 'function' ? CLASS_ACTIVITIES.filter(a => !a.teacherOnly && caHasPaths(a)).map(a => ({ id: a.id, keys: a.paths.map(p => p.key), routes: a.paths.map(p => a.steps.filter(s => !s.path || s.path === p.key).length), own: a.paths.map(p => a.steps.findIndex(s => s.path === p.key)) })) : []`, 10);
  if (!list || !list.length) return;
  const fail = (w, text) => events.push({ step: 'paths:' + w, kind: 'paths', text });
  await run('paths:open', 'openClassActivitiesScreen()', 600);
  const q = (id) => `document.querySelector('.ca-card[data-id="${id}"]')`;
  const state = (id) => `(() => { const c = ${q(id)}; if (!c || !c.open) return null; const paths = [...c.querySelectorAll('.ca-path')];
    return { paths: paths.map(p => ({ preview: !!p.querySelector('.ca-path-preview .strum-board'), buttons: p.querySelectorAll('.ca-path-preview button').length, listed: p.querySelectorAll('.ca-path-steps li').length, start: !!p.querySelector('.ca-path-start:not([disabled])') })),
      steps: c.querySelectorAll('.ca-step').length, shown: [...c.querySelectorAll('.ca-step:not(.ca-step-collapsed)')].map(li => +li.dataset.idx), head: (c.querySelector('.ca-step:not(.ca-step-collapsed) .ca-step-label') || {}).textContent || '',
      dots: c.querySelectorAll('.ca-step-row .ca-focus-dot').length, row: (c.querySelector('.ca-path-current') || {}).textContent || '', change: !!c.querySelector('.ca-path-change'), mark: !!c.querySelector('.ca-mark-btn'),
      picks: Object.keys(caStepDone).filter(k => k.startsWith('${id}:path:')), ticks: Object.keys(caStepDone).filter(k => /^${id}:\\d+$/.test(k)).map(k => +k.split(':')[1]).sort((x, y) => x - y) }; })()`;
  for (const lang of LANGS) {
    await run('paths:' + lang, `setLang('${lang}')`, 600);
    for (const a of list) {
      const w = `${a.id} ${lang}`;
      const [k1, k2] = a.keys;
      await run('paths:clear:' + w, `(() => { caPickPath('${a.id}', null); ['${k1}', '${k2}'].forEach(k => { delete caStepDone['${a.id}:path:' + k]; }); a = CLASS_ACTIVITIES.find(x => x.id === '${a.id}'); a.steps.forEach((s, i) => { delete caStepDone['${a.id}:' + i]; }); })()`, 100);
      await run('paths:focus:' + w, `caFocusActivity('${a.id}')`, 700);
      const s0 = await run('paths:chooser:' + w, state(a.id), 10);
      if (!s0) { fail(w, 'the card did not open'); continue; }
      if (s0.paths.length !== a.keys.length) fail(w, `chooser shows ${s0.paths.length} paths, not ${a.keys.length}`);
      s0.paths.forEach((p, i) => {
        if (!p.preview) fail(w, `path ${i + 1} has no strum preview`);
        if (p.buttons) fail(w, `path ${i + 1}'s preview has ${p.buttons} buttons — it should be silent`);
        if (p.listed !== a.routes[i]) fail(w, `path ${i + 1} lists ${p.listed} steps, its route has ${a.routes[i]}`);
        if (!p.start) fail(w, `path ${i + 1} has no live Start button`);
      });
      if (s0.steps || s0.dots || s0.change || s0.mark) fail(w, `the chooser shows steps/dots/Change path/Mark complete: ${JSON.stringify({ steps: s0.steps, dots: s0.dots, change: s0.change, mark: s0.mark })}`);
      if (s0.picks.length) fail(w, 'a path is picked before the student picked one: ' + s0.picks.join(','));
      await run('paths:start1:' + w, `${q(a.id)}.querySelector('.ca-path .ca-path-start').click()`, 700);
      const s1 = await run('paths:route1:' + w, state(a.id), 10);
      if (!s1 || s1.paths.length) fail(w, 'Start on path 1 did not replace the chooser');
      else {
        if (s1.steps !== a.routes[0]) fail(w, `path 1 renders ${s1.steps} steps, not its route's ${a.routes[0]}`);
        if (s1.dots !== a.routes[0]) fail(w, `path 1 shows ${s1.dots} step buttons, not ${a.routes[0]}`);
        if (JSON.stringify(s1.shown) !== JSON.stringify([a.own[0]])) fail(w, `path 1 opens on step ${JSON.stringify(s1.shown)}, not its first own step ${a.own[0]}`);
        if (!/\b1\b/.test(s1.head) || !s1.head.includes(String(a.routes[0]))) fail(w, `path 1's first head reads "${s1.head}", not "Step 1 of ${a.routes[0]}"`);
        if (!s1.change || !s1.row) fail(w, 'no "Path: … · Change path" row on path 1');
        if (JSON.stringify(s1.picks) !== JSON.stringify([`${a.id}:path:${k1}`])) fail(w, 'saved pick after Start on path 1: ' + JSON.stringify(s1.picks));
        if (s1.mark) fail(w, 'Mark complete shows on path 1\'s first step');
      }
      await run('paths:gotit1:' + w, `${q(a.id)}.querySelector('.ca-step:not(.ca-step-collapsed) .ca-focus-next').click()`, 700);
      const s2 = await run('paths:after-gotit:' + w, state(a.id), 10);
      if (!s2 || JSON.stringify(s2.ticks) !== JSON.stringify([a.own[0]])) fail(w, 'Got it on path 1 step 1 ticked ' + JSON.stringify(s2 && s2.ticks) + ', not ' + a.own[0]);
      if (!s2 || s2.shown[0] === a.own[0]) fail(w, 'Got it did not move to the second step of path 1');
      await run('paths:change:' + w, `${q(a.id)}.querySelector('.ca-path-change').click()`, 700);
      const s3 = await run('paths:chooser-again:' + w, state(a.id), 10);
      if (!s3 || s3.paths.length !== a.keys.length || s3.picks.length) fail(w, 'Change path did not bring the chooser back with no pick: ' + JSON.stringify(s3 && { paths: s3.paths.length, picks: s3.picks }));
      await run('paths:start2:' + w, `${q(a.id)}.querySelectorAll('.ca-path .ca-path-start')[1].click()`, 700);
      const s4 = await run('paths:route2:' + w, state(a.id), 10);
      if (!s4 || s4.paths.length) fail(w, 'Start on path 2 did not replace the chooser');
      else {
        if (s4.steps !== a.routes[1] || s4.dots !== a.routes[1]) fail(w, `path 2 renders ${s4.steps} steps / ${s4.dots} buttons, not ${a.routes[1]}`);
        if (JSON.stringify(s4.shown) !== JSON.stringify([a.own[1]])) fail(w, `path 2 opens on step ${JSON.stringify(s4.shown)}, not its first own step ${a.own[1]} (path 1's tick must not carry over)`);
        if (JSON.stringify(s4.picks) !== JSON.stringify([`${a.id}:path:${k2}`])) fail(w, 'saved pick after Start on path 2: ' + JSON.stringify(s4.picks));
      }
      await run('paths:gotit2:' + w, `${q(a.id)}.querySelector('.ca-step:not(.ca-step-collapsed) .ca-focus-next').click()`, 700);
      await run('paths:back-to-1:' + w, `caPickPath('${a.id}', '${k1}')`, 700);
      const s5 = await run('paths:route1-again:' + w, state(a.id), 10);
      if (!s5 || JSON.stringify(s5.ticks) !== JSON.stringify([a.own[0], a.own[1]].sort((x, y) => x - y))) fail(w, 'after a tick on each path the ticks are ' + JSON.stringify(s5 && s5.ticks) + ', expected both first steps');
      if (!s5 || s5.shown[0] === a.own[0] || s5.shown[0] === a.own[1]) fail(w, 'back on path 1 the open step is ' + JSON.stringify(s5 && s5.shown) + ', expected its second step (the first is ticked)');
      await run('paths:clear-end:' + w, `(() => { caPickPath('${a.id}', null); const a = CLASS_ACTIVITIES.find(x => x.id === '${a.id}'); a.steps.forEach((s, i) => { delete caStepDone['${a.id}:' + i]; }); })()`, 300);
      stats.pathsActivities = (stats.pathsActivities || 0) + 1;
    }
  }
  await run('paths:en', "setLang('en')", 600);
  await run('paths:close', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), 1)`, 100);
}

/* One-line directions keep their tap dots (Jonathan, 2026-11-10: every
   activity direction is one line; the dots come from the count in it,
   caStepHtml's wholeLine). In a real browser, in each language: the first
   Focus step whose line names a count shows that many dots; tapping them
   fills them one by one and the last tap ticks the step and moves to the
   next one (repDotFinish → caFocusGotIt); on that next step "Got it — next
   step" ticks it and moves on again. A checkout whose activity steps still
   carry a got-it label skips it; a one-line checkout with no step to walk
   fails. */
async function dotsWalk(page, run, events, stats) {
  /* An older tree still writes "You've got it when:" in its activity steps: nothing to walk there. On a one-line tree,
     finding no step to walk is itself a failure (the walk must not switch itself off). */
  const pick = await run('dots:pick', `(() => { if (CLASS_ACTIVITIES.some(x => (x.steps || []).some(s => GOT_IT_RE.test(s.text || '')))) return { old: true };
    const a = CLASS_ACTIVITIES.find(x => x.view === 'focus' && !x.teacherOnly && !(x.paths && x.paths.length) && x.steps.length > 2 && x.steps[0].text && repCountFromGotIt(x.steps[0].text) >= 2);
    return a ? { id: a.id, n: repCountFromGotIt(a.steps[0].text) } : { none: true }; })()`, 10);
  const fail = (w, text) => events.push({ step: 'dots:' + w, kind: 'dots', text });
  if (!pick || pick.old) return;
  if (pick.none) { fail('pick', 'no Focus activity whose first one-line step names a count of 2-5: the tap-dot walk has nothing to walk'); return; }
  const { id, n } = pick;
  const state = `(() => { const c = document.querySelector('.ca-card[open][data-id="${id}"]'); if (!c) return null; const li = c.querySelector('.ca-step:not(.ca-step-collapsed)');
    return { idx: li ? +li.dataset.idx : -1, dots: li ? li.querySelectorAll('.rep-dot:not(.rep-dot-reset)').length : 0, on: li ? li.querySelectorAll('.rep-dot.on').length : 0,
      ticks: Object.keys(caStepDone).filter(k => /^${id}:\\d+$/.test(k)).map(k => +k.split(':')[1]).sort((x, y) => x - y) }; })()`;
  for (const lang of LANGS) {
    const w = `${id} ${lang}`;
    await run('dots:' + lang, `setLang('${lang}')`, 500);
    await run('dots:clear:' + w, `(() => { const a = CLASS_ACTIVITIES.find(x => x.id === '${id}'); a.steps.forEach((s, i) => { delete caStepDone['${id}:' + i]; }); repDotState = {}; delete classActivities['${id}']; return 1; })()`, 50);
    await run('dots:open:' + w, `(openClassActivitiesScreen(), caFocusActivity('${id}'), caFocusGo('${id}', 0), 1)`, 700);
    const s0 = await run('dots:first:' + w, state, 10);
    if (!s0 || s0.idx !== 0 || s0.dots !== n) { fail(w, `step 1 should show ${n} dots: ${JSON.stringify(s0)}`); continue; }
    for (let i = 0; i < n - 1; i++) {
      await run(`dots:tap${i + 1}:` + w, `document.querySelectorAll('.ca-card[open][data-id="${id}"] .ca-step:not(.ca-step-collapsed) .rep-dot:not(.rep-dot-reset)')[${i}].click()`, 150);
      const s = await run(`dots:after${i + 1}:` + w, state, 10);
      if (!s || s.on !== i + 1 || s.idx !== 0) fail(w, `after tap ${i + 1} of ${n}: ${JSON.stringify(s)} (want ${i + 1} filled, still on step 1)`);
    }
    await run('dots:last:' + w, `document.querySelectorAll('.ca-card[open][data-id="${id}"] .ca-step:not(.ca-step-collapsed) .rep-dot:not(.rep-dot-reset)')[${n - 1}].click()`, 700);
    const s1 = await run('dots:moved:' + w, state, 10);
    if (!s1 || s1.idx !== 1 || JSON.stringify(s1.ticks) !== '[0]') fail(w, `the last dot should tick step 1 and open step 2: ${JSON.stringify(s1)}`);
    await run('dots:gotit:' + w, `document.querySelector('.ca-card[open][data-id="${id}"] .ca-step:not(.ca-step-collapsed) .ca-focus-next').click()`, 700);
    const s2 = await run('dots:gotit-moved:' + w, state, 10);
    if (!s2 || s2.idx !== 2 || JSON.stringify(s2.ticks) !== '[0,1]') fail(w, `"Got it — next step" on step 2 should tick it and open step 3: ${JSON.stringify(s2)}`);
    await run('dots:reset:' + w, `(() => { const a = CLASS_ACTIVITIES.find(x => x.id === '${id}'); a.steps.forEach((s, i) => { delete caStepDone['${id}:' + i]; }); repDotState = {}; caCloseOpen(); return 1; })()`, 300);
    stats.dotsWalks = (stats.dotsWalks || 0) + 1;
  }
  await run('dots:en', "setLang('en')", 500);
}

/* An open Focus step fills the screen (Look 1, Jonathan, 2026-11-17). In a real browser at 1366x657, in each language:
   a ladder opens wide (body.ca-wide, the column past 1000px), its step row is one row of named buttons (each name is the
   step's label less "Practice — ", the step on screen marked current), the direction line is one line, and Got it
   sits pinned at the bottom; pressing it ticks the step, moves to the next, and the button has NOT moved (same left and
   top) while the next name is now the current one. A practice card is not wide. A reload on #class-activities/<id>
   reopens the same wide view with the row and Got it in the same place. A checkout without the step row skips it. */
async function wideStepWalk(page, run, events, stats, base) {
  const pick = await run('wide:pick', `typeof caStepRowHtml !== 'function' ? null : (() => {
    const a = CLASS_ACTIVITIES.find(x => x.view === 'focus' && !x.teacherOnly && !(x.paths && x.paths.length) && x.steps.length >= 3 && x.steps.every(s => s.label) && caIsVisible(x));
    const c = CLASS_ACTIVITIES.find(x => x.view === 'card' && !x.teacherOnly && caIsVisible(x));
    return a && c ? { id: a.id, card: c.id } : { none: true }; })()`, 10);
  if (!pick) return;
  const fail = (w, text) => events.push({ step: 'wide:' + w, kind: 'wide-step', text });
  if (pick.none) { fail('pick', 'no visible labelled Focus ladder (3+ steps) and practice card to walk'); return; }
  const { id, card } = pick;
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const state = `(() => { const c = document.querySelector('.ca-card[open][data-id="${id}"]'); if (!c) return null; const a = CLASS_ACTIVITIES.find(x => x.id === '${id}');
    const li = c.querySelector('.ca-step:not(.ca-step-collapsed)'), row = c.querySelector('.ca-step-row'), nx = li && li.querySelector('.ca-focus-next'), dir = li && li.querySelector('.ca-step-dir');
    const r = nx ? nx.getBoundingClientRect() : null, now = row && row.querySelector('.ca-focus-dot.is-now .ca-focus-dot-name');
    return { idx: li ? +li.dataset.idx : -1, wide: document.body.classList.contains('ca-wide'), mainW: Math.round(document.querySelector('.app-layout .main').getBoundingClientRect().width),
      rows: row ? caBarRows(row, '.ca-focus-dot, .ca-path-row') : 0, names: row ? [...row.querySelectorAll('.ca-focus-dot-name')].filter(n => getComputedStyle(n).display !== 'none').map(n => n.textContent) : [],
      want: caRoute(a).map(i => caStepShortName(a.steps[i])), now: now ? now.textContent : '', next: r ? [Math.round(r.left), Math.round(r.top)] : null, fixed: nx ? getComputedStyle(nx.closest('.ca-focus-nav')).position : '',
      dirLines: dir ? Math.round(dir.getBoundingClientRect().height / parseFloat(getComputedStyle(dir).lineHeight)) : 1, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ticks: Object.keys(caStepDone).filter(k => /^${id}:\\d+$/.test(k)).map(k => +k.split(':')[1]).sort((x, y) => x - y) }; })()`;
  const clear = `(() => { const a = CLASS_ACTIVITIES.find(x => x.id === '${id}'); a.steps.forEach((s, i) => { delete caStepDone['${id}:' + i]; }); delete caStepOpen['${id}']; repDotState = {}; delete classActivities['${id}']; return 1; })()`;
  let first = null;
  for (const lang of LANGS) {
    const w = `${id} ${lang}`;
    await run('wide:' + lang, `setLang('${lang}')`, 500);
    await run('wide:clear:' + w, clear, 50);
    await run('wide:open:' + w, `(openClassActivitiesScreen(), caFocusActivity('${id}'), caFocusGo('${id}', 0), 1)`, 800);
    const s0 = await run('wide:first:' + w, state, 10);
    if (!s0) { fail(w, 'the ladder did not open'); continue; }
    if (!s0.wide || s0.mainW <= 1000) fail(w, `an open Focus step should be wide (body.ca-wide, column past 1000px): ${JSON.stringify({ wide: s0.wide, mainW: s0.mainW })}`);
    if (s0.rows !== 1) fail(w, `the step row is ${s0.rows} rows, want 1`);
    if (s0.names.length !== s0.want.length ? !(s0.names.length === 1 && s0.names[0] === s0.want[0]) : JSON.stringify(s0.names) !== JSON.stringify(s0.want)) fail(w, `step names ${JSON.stringify(s0.names)}, want ${JSON.stringify(s0.want)} (or the current one alone when they do not fit)`);
    if (s0.now !== s0.want[0]) fail(w, `the current button reads "${s0.now}", want "${s0.want[0]}"`);
    if (s0.fixed !== 'fixed' || !s0.next) fail(w, `Got it is not pinned to the bottom: ${JSON.stringify({ fixed: s0.fixed, next: s0.next })}`);
    if (s0.dirLines !== 1) fail(w, `the direction line is ${s0.dirLines} lines`);
    if (s0.over > 0) fail(w, `the page scrolls sideways by ${s0.over}px`);
    await run('wide:gotit:' + w, `document.querySelector('.ca-card[open][data-id="${id}"] .ca-step:not(.ca-step-collapsed) .ca-focus-next').click()`, 800);
    const s1 = await run('wide:after-gotit:' + w, state, 10);
    if (!s1 || s1.idx !== 1 || JSON.stringify(s1.ticks) !== '[0]') fail(w, `Got it should tick step 1 and open step 2: ${JSON.stringify(s1 && { idx: s1.idx, ticks: s1.ticks })}`);
    else {
      if (JSON.stringify(s1.next) !== JSON.stringify(s0.next)) fail(w, `Got it moved from ${JSON.stringify(s0.next)} to ${JSON.stringify(s1.next)}`);
      if (s1.now !== s1.want[1]) fail(w, `after Got it the current button reads "${s1.now}", want "${s1.want[1]}"`);
    }
    if (!first) first = s0;
    stats.wideSteps = (stats.wideSteps || 0) + 1;
  }
  await run('wide:en', "setLang('en')", 500);
  await run('wide:card', `(caFocusActivity('${card}'), 1)`, 800);
  const pc = await run('wide:card-state', `({ open: !!document.querySelector('.ca-card[open][data-id="${card}"]'), wide: document.body.classList.contains('ca-wide'), mainW: Math.round(document.querySelector('.app-layout .main').getBoundingClientRect().width) })`, 10);
  if (!pc || !pc.open || pc.wide || pc.mainW > 1000) fail(`${card} en`, `a practice card should keep the 1000px column: ${JSON.stringify(pc)}`);
  // A reload on the ladder's own link reopens the same wide view.
  await run('wide:clear-reload', clear, 50);
  await page.send('Page.navigate', { url: `${base}/index.html#class-activities/${id}` });
  await sleep(3500); await pageLoaded(page);
  await run('wide:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'wide:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  const r = await run('wide:after-reload', state, 10);
  if (!r || !r.wide || r.rows !== 1 || r.idx !== 0 || !first || JSON.stringify(r.next) !== JSON.stringify(first.next)) fail('reload', `a reload on #class-activities/${id} should reopen the wide step 1 with Got it in place: ${JSON.stringify(r && { wide: r.wide, rows: r.rows, idx: r.idx, next: r.next, was: first && first.next })}`);
  else stats.wideReload = 1;
  await run('wide:done', `(caCloseOpen(), 1)`, 300);
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* No checklist on a practice card; no Mark complete on an extra song (Jonathan, 2026-11-10: "get rid of the
   checklists on the activities. only have mark complete or next step" / "remove mark complete from the extra songs
   since they're extra"). In a real browser, in each language: a practice card opens with no checkbox, no "n of m"
   in its bar and one Mark complete; pressing it completes the card (the card closes, it is done) and pressing it on
   the reopened card un-marks it; an extra song (the Songs page's More Play Along songs) opens with no Mark complete.
   A checkout whose cards still count their checks (the baseline) skips it; finding no card to walk fails. */
async function noChecklistWalk(page, run, events, stats) {
  const pick = await run('nochk:pick', `(() => { if (typeof caTickKeys !== 'function' || typeof caIsLibraryCard !== 'function') return { old: true };
    const card = CLASS_ACTIVITIES.find(a => a.view === 'card' && !a.teacherOnly && !caIsLibraryCard(a) && (caIsVisible(a) || caIsPlayAlongOnly(a)));
    if (card && caTickKeys(card).length) return { old: true };
    const extra = CLASS_ACTIVITIES.find(a => caIsLibraryCard(a) && caIsLibrarySong(a));
    return { card: card ? card.id : null, extra: extra ? extra.id : null }; })()`, 10);
  const fail = (w, text) => events.push({ step: 'nochk:' + w, kind: 'no-checklist', text });
  if (!pick || pick.old) return;
  if (!pick.card || !pick.extra) { fail('pick', 'no practice card or no extra song to walk: ' + JSON.stringify(pick)); return; }
  const state = (id) => `(() => { const c = document.querySelector('.ca-card[open][data-id="${id}"]');
    return { open: !!c, checks: c ? c.querySelectorAll('.pc-check, [role="checkbox"]').length : -1, marks: c ? c.querySelectorAll('.ca-mark-btn').length : -1,
      prog: !!document.querySelector('#ca-bar-open .ca-bar-prog'), done: classActivities['${id}'] === true, openId: caOpenId }; })()`;
  for (const lang of LANGS) {
    const w = lang;
    await run('nochk:' + lang, `setLang('${lang}')`, 500);
    await run('nochk:reset:' + w, `(delete classActivities['${pick.card}'], openClassActivitiesScreen(), 1)`, 400);
    await run('nochk:open:' + w, `caFocusActivity('${pick.card}')`, 900);
    const s0 = await run('nochk:card:' + w, state(pick.card), 10);
    if (!s0 || !s0.open || s0.checks !== 0 || s0.marks !== 1 || s0.prog) fail(w, `${pick.card} should open with no checklist, no "n of m" and one Mark complete: ${JSON.stringify(s0)}`);
    await run('nochk:mark:' + w, `document.querySelector('.ca-card[open][data-id="${pick.card}"] .ca-mark-btn').click()`, 900);
    const s1 = await run('nochk:marked:' + w, state(pick.card), 10);
    if (!s1 || !s1.done || s1.open) fail(w, `Mark complete should complete ${pick.card} and close it: ${JSON.stringify(s1)}`);
    await run('nochk:reopen:' + w, `caFocusActivity('${pick.card}')`, 900);
    await run('nochk:unmark:' + w, `document.querySelector('.ca-card[open][data-id="${pick.card}"] .ca-mark-btn').click()`, 900);
    const s2 = await run('nochk:unmarked:' + w, state(pick.card), 10);
    if (!s2 || s2.done) fail(w, `pressing it again on the reopened card should un-mark ${pick.card}: ${JSON.stringify(s2)}`);
    await run('nochk:close:' + w, `caCloseOpen()`, 400);
    await run('nochk:extra:' + w, `caFocusActivity('${pick.extra}')`, 900);
    const s3 = await run('nochk:extra-state:' + w, state(pick.extra), 10);
    if (!s3 || !s3.open || s3.marks !== 0 || s3.checks !== 0) fail(w, `the extra song ${pick.extra} should open with no Mark complete and no checklist: ${JSON.stringify(s3)}`);
    await run('nochk:extra-close:' + w, `(caCloseOpen(), delete classActivities['${pick.card}'], 1)`, 400);
    stats.noChecklist = (stats.noChecklist || 0) + 1;
  }
  await run('nochk:en', "setLang('en')", 500);
}

/* The practice-card player's keys (KEYS in app/cards.js, 2026-11-13). Real key presses (CDP Input events) on
   practice card ca-18 at 1366x657, in English: with the focus on the page body Space plays (the Play button shows its
   Stop state) and Space again stops; < then > move the speed control one stop and back (the card opens on Normal,
   the top stop, so > first must leave it there; a card opening lower gets > then <); a MOUSE click on a section
   chip leaves the focus on <body> once the press is over, so Space then stops instead of restarting that section;
   a reload brings the card back at its first speed (nothing persisted). WHILE THE SONG PLAYS (styles.css, 2026-12-03):
   the directions, section chips, Loop this part and the pager are shown as the card opens, fold while it plays (Space,
   a chip) and come back on Stop. LOOP THIS PART / BUILD UP SPEED
   (app/cards-loop.js, 2026-11-14): both open off; a mouse click on Loop turns it on, L turns it off and on again, a
   click on Build turns Build on with Stay at this speed shown and the speed control on its slowest stop; after the
   reload both are off again and the speed is back on its first stop (nothing stored). It starts from a fresh page and puts the
   language back. checks.mjs 1db runs the same handlers on a small page in Node, the touchscreen event order
   included; this is Chrome's own focus and key handling, with a mouse (this file sends no touch events). A
   checkout without the keys skips it. */
async function cardKeysWalk(page, run, events, stats, base) {
  const ID = 'ca-18';
  /* A FRESH page, like noteCallWalk's: a state an earlier walk left behind (a Call-the-chord round still live, a tool
     popup open, the rail open, a card playing) would make the first Space do nothing for a reason that is not the keys. */
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('keys:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'keys:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  if (!(await run('keys:present', `typeof pcKeydown === 'function' && typeof pcKeyPointerUp === 'function' && CLASS_ACTIVITIES.some(a => a.id === '${ID}')`, 10))) return;
  const lang0 = await run('keys:lang', 'getLang()', 10);
  const fail = (w, text) => events.push({ step: 'keys:' + w, kind: 'card-keys', text });
  const KEYS = { ' ': ['Space', 32], '>': ['Period', 190, 8], '<': ['Comma', 188, 8], 'l': ['KeyL', 76] };
  const key = async k => { const [code, vk, mods = 0] = KEYS[k];
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods, text: k, unmodifiedText: k });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods }); await sleep(250); };
  const state = `(() => { const root = document.querySelector('.ca-card[open][data-id="${ID}"] .pc'); const r = root && root.querySelector('.pc-speed-range');
    const a = document.activeElement;
    return { open: !!root, playing: !!(root && pcState && pcState.root === root), stopLabel: !!(root && root.querySelector('.pc-play').classList.contains('playing')),
      speed: r ? r.value : (root ? root.dataset.slow : null), focus: !a || a === document.body ? 'body' : a.className || a.tagName,
      loop: root ? [root.dataset.loop || '', (root.querySelector('.pc-loop-sw[data-loop-sw="loop"]') || {}).getAttribute ? root.querySelector('.pc-loop-sw[data-loop-sw="loop"]').getAttribute('aria-checked') : 'none'].join('/') : null,
      build: root ? [root.dataset.build || '', (root.querySelector('.pc-loop-sw[data-loop-sw="build"]') || {}).getAttribute ? root.querySelector('.pc-loop-sw[data-loop-sw="build"]').getAttribute('aria-checked') : 'none'].join('/') : null,
      hold: root && root.querySelector('.pc-loop-sw[data-loop-sw="hold"]') ? (root.querySelector('.pc-loop-sw[data-loop-sw="hold"]').hidden ? 'hidden' : 'shown') : null,
      fold: root ? ['.pc-dir', '.pc-sec', '.pc-loop-sw[data-loop-sw="loop"]', '.pc-pager'].map(q => { const e = root.querySelector(q); return !e ? 'none' : e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' ? 'shown' : 'hidden'; }).join('/') : null,
      playTop: root ? Math.round(root.querySelector('.pc-play').getBoundingClientRect().top + scrollY) : null,
      more: root && root.querySelector('.pc-more') ? (root.querySelector('.pc-more').getClientRects().length ? root.querySelector('.pc-more').getAttribute('aria-expanded') + ':' + root.querySelector('.pc-more').textContent : 'hidden') : 'none' }; })()`;
  /* WHILE THE SONG PLAYS (styles.css, 2026-12-03): the directions, the section chips, Loop this part and the pager fold
     from Play to Stop, and come back on Stop. */
  const SHOWN = 'shown/shown/shown/shown', FOLDED = 'hidden/hidden/hidden/hidden', OPENED = 'shown/shown/shown/hidden';
  const clickMore = async () => {
    const at = await run('keys:more-at', `(() => { const b = document.querySelector('.ca-card[open][data-id="${ID}"] .pc-more'); if (!b || !b.getClientRects().length) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 100);
    if (!at) return false;
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(300);
    return true;
  };
  const OFF = '/false', ON1 = '1/true';
  const clickSw = async (name) => {
    const at = await run('keys:loop-at:' + name, `(() => { const b = document.querySelector('.ca-card[open][data-id="${ID}"] .pc-loop-sw[data-loop-sw="${name}"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 100);
    if (!at) return false;
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(300);
    return true;
  };
  const openCard = async w => {
    await run('keys:open-ca:' + w, `(setLang('en'), openClassActivitiesScreen(), 1)`, 500);
    await run('keys:open:' + w, `caFocusActivity('${ID}')`, 900);
    await run('keys:body:' + w, `(() => { const p = document.querySelector('.ca-card[open][data-id="${ID}"] .pc-player'); if (p) p.scrollIntoView({ block: 'center' }); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); return true; })()`, 200);
  };
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  try {
    await openCard('first');
    const s0 = await run('keys:start', state, 10);
    if (!s0 || !s0.open) { fail('open', `${ID} did not open`); return; }
    await key(' ');
    const s1 = await run('keys:space-play', state, 10);
    if (!s1 || !s1.playing || !s1.stopLabel) fail('space-play', `Space with the focus on the page did not start ${ID} (the Play button should show Stop): ${JSON.stringify(s1)}`);
    if (s0.fold !== SHOWN) fail('fold-open', `${ID} should open with its directions, section chips, Loop this part and pager shown (${SHOWN}): ${JSON.stringify(s0)}`);
    /* The directions line sits above the player row, so it folds in place (visibility): Play turns into Stop under the
       pointer (Friday check 2026-12-05: taken out, it moved the button 24 px up and a second click missed Stop). */
    /* 10 px of the 44 px button: the player row itself settles 4 px as Play turns into Stop (as before the fold). */
    if (s1 && s1.playing && Math.abs(s0.playTop - s1.playTop) > 10) fail('play-moved', `${ID}'s Play button moved from ${s0.playTop} to ${s1.playTop} px when the song started: a second click there misses Stop`);
    if (s1 && s1.playing && s1.fold !== FOLDED) fail('fold-play', `while ${ID} plays, its directions, section chips, Loop this part and pager should fold (${FOLDED}): ${JSON.stringify(s1)}`);
    if (s0.more !== 'hidden') fail('more-stopped', `${ID}'s Show controls should show only while the song plays: ${JSON.stringify(s0)}`);
    if (s1 && s1.playing && s1.more !== 'false:Show controls') fail('more-play', `while ${ID} plays, Show controls should show, closed: ${JSON.stringify(s1)}`);
    /* Show controls (Jonathan, 2026-12-03): a mouse click opens the fold without stopping (the pager stays folded),
       a second click closes it, and Space still stops (the click leaves the focus on the page). */
    if (!(await clickMore())) fail('more-click', `${ID} has no Show controls to click while it plays`);
    else {
      const m1 = await run('keys:more-open', state, 10);
      if (!m1 || !m1.playing || m1.fold !== OPENED || m1.more !== 'true:Hide controls' || m1.focus !== 'body') fail('more-open', `Show controls should open the fold (${OPENED}) while ${ID} keeps playing, read "Hide controls" and leave the focus on the page: ${JSON.stringify(m1)}`);
      await clickMore();
      const m2 = await run('keys:more-close', state, 10);
      if (!m2 || !m2.playing || m2.fold !== FOLDED || m2.more !== 'false:Show controls') fail('more-close', `Hide controls should fold ${ID} again while it plays (${FOLDED}): ${JSON.stringify(m2)}`);
    }
    await key(' ');
    const s2 = await run('keys:space-stop', state, 10);
    if (!s2 || s2.playing || s2.stopLabel) fail('space-stop', `a second Space did not stop ${ID}: ${JSON.stringify(s2)}`);
    if (s2 && !s2.playing && s2.fold !== SHOWN) fail('fold-stop', `Stop should bring back ${ID}'s directions, section chips, Loop this part and pager (${SHOWN}): ${JSON.stringify(s2)}`);
    /* > and <: one stop each way from where the card opens, then back. Cards open on Normal (1x), the TOP stop, since
       66b5585 (PC_START_NORMAL), so there < goes first and > must also do nothing more at the top. */
    const top = await run('keys:speed-max', `(() => { const r = document.querySelector('.ca-card[open][data-id="${ID}"] .pc .pc-speed-range'); return r ? r.max : null; })()`, 10);
    const atTop = top != null && s0.speed === top;
    if (atTop) {
      await key('>');
      const s2b = await run('keys:faster-at-top', state, 10);
      if (!s2b || s2b.speed !== s0.speed) fail('faster-at-top', `> at the top stop should leave the speed control there: ${JSON.stringify(s0)} -> ${JSON.stringify(s2b)}`);
    }
    const [k1, n1, k2, n2] = atTop ? ['<', 'slower', '>', 'faster'] : ['>', 'faster', '<', 'slower'];
    await key(k1);
    const s3 = await run('keys:' + n1, state, 10);
    if (!s3 || s3.speed === s0.speed) fail(n1, `${k1} did not move the speed control: ${JSON.stringify(s0)} -> ${JSON.stringify(s3)}`);
    await key(k2);
    const s4 = await run('keys:' + n2, state, 10);
    if (!s4 || s4.speed !== s0.speed) fail(n2, `${k2} did not bring the speed control back: ${JSON.stringify(s0)} -> ${JSON.stringify(s4)}`);
    // Loop this part / Build up speed: off as the card opens; a click, the L key, Build.
    if (s0.loop !== OFF || s0.build !== OFF || s0.hold !== 'hidden') fail('loop-default', `${ID} should open with Loop and Build off and Stay hidden: ${JSON.stringify(s0)}`);
    if (!(await clickSw('loop'))) fail('loop-click', `${ID} has no Loop this part switch`);
    const l1 = await run('keys:loop-on', state, 10);
    if (!l1 || l1.loop !== ON1 || l1.focus !== 'body') fail('loop-click', `a mouse click on Loop this part should turn it on and leave the focus on the page: ${JSON.stringify(l1)}`);
    await key('l');
    const l2 = await run('keys:loop-l-off', state, 10);
    if (!l2 || l2.loop !== OFF) fail('loop-l', `L should turn Loop this part off: ${JSON.stringify(l2)}`);
    await key('l');
    const l3 = await run('keys:loop-l-on', state, 10);
    if (!l3 || l3.loop !== ON1) fail('loop-l', `L again should turn Loop this part on: ${JSON.stringify(l3)}`);
    await clickSw('build');
    const b1 = await run('keys:build-on', state, 10);
    if (!b1 || b1.build !== ON1 || b1.loop !== ON1 || b1.hold !== 'shown' || b1.speed !== '0') fail('build-click', `Build up speed should be on with Loop on, Stay at this speed shown and the speed on its slowest stop (0): ${JSON.stringify(b1)}`);
    // R1-1: a mouse click on a section chip, then Space stops (not a restart of that section with a new count-in).
    const at = await run('keys:chip-at', `(() => { const b = document.querySelectorAll('.ca-card[open][data-id="${ID}"] .pc-sec')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 100);
    if (!at) fail('chip', `${ID} has no second section chip to click`);
    else {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
      await sleep(300);
      const c1 = await run('keys:chip-clicked', state, 10);
      if (!c1 || !c1.playing || c1.focus !== 'body') fail('chip-click', `a mouse click on a section chip should play from it and leave the focus on the page: ${JSON.stringify(c1)}`);
      if (c1 && c1.playing && c1.fold !== FOLDED) fail('fold-chip', `a section chip starts ${ID}, so the card should fold (${FOLDED}): ${JSON.stringify(c1)}`);
      await key(' ');
      const c2 = await run('keys:chip-space', state, 10);
      if (!c2 || c2.playing) fail('chip-space', `Space after a mouse click on a section chip did not stop the card (it pressed the chip again?): ${JSON.stringify(c2)}`);
    }
    await run('keys:stop', `(pcStop(), 1)`, 100);
    // A reload: the card opens at its first speed, stopped.
    await page.send('Page.navigate', { url: `${base}/index.html#class-activities/${ID}` });
    await sleep(3500); await pageLoaded(page);
    await run('keys:devBypass', 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'keys:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await openCard('reload');
    const r = await run('keys:after-reload', state, 10);
    if (!r || !r.open || r.playing || r.speed !== s0.speed) fail('reload', `after a reload ${ID} should open stopped at its first speed (${s0.speed}): ${JSON.stringify(r)}`);
    else if (r.loop !== OFF || r.build !== OFF || r.hold !== 'hidden') fail('reload', `after a reload ${ID} should open with Loop and Build off (nothing stored): ${JSON.stringify(r)}`);
    else stats.cardKeys = (stats.cardKeys || 0) + 1;
    await run('keys:done', `(caCloseOpen(), 1)`, 300);
  } finally {
    if (lang0 && lang0 !== 'en') await run('keys:lang-back', `setLang(${JSON.stringify(lang0)})`, 500);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* Release day (Jonathan, 2026-11-27: on the day a card is released "it starts slow and climbs"; pcReleaseDay in
   app/cards.js, checks.mjs 1fj). ca-18 dated TODAY opens with Loop this part and Build up speed on, on its bottom stop
   (slider stop 0); a speed picked by hand (Normal) turns Build off and leaves Loop on (the take-over rule); closing and
   opening the card brings Build back on; a reload with the same date opens it the same way again (nothing stored);
   dated yesterday it opens on Normal with both switches off. A checkout without release day skips it. */
async function releaseDayWalk(page, run, events, stats, base) {
  const ID = 'ca-18';
  const fresh = async w => {
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run('release:devBypass:' + w, 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (/^release:devBypass/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  };
  await fresh('first');
  if (!(await run('release:present', `typeof pcReleaseDay === 'function' && CLASS_ACTIVITIES.some(a => a.id === '${ID}')`, 10))) return;
  /* Switched off 2026-11-29 (PC_RELEASE_DAY_SLOW false): dated today the card opens on Normal with Loop and Build off,
     exactly as on any other day. */
  const relOn = await run('release:switch', `typeof PC_RELEASE_DAY_SLOW === 'undefined' || PC_RELEASE_DAY_SLOW === true`, 10);
  const lang0 = await run('release:lang', 'getLang()', 10);
  const fail = (w, text) => events.push({ step: 'release:' + w, kind: 'release-day', text });
  const state = `(() => { const root = document.querySelector('.ca-card[open][data-id="${ID}"] .pc'); const r = root && root.querySelector('.pc-speed-range');
    const sw = n => { const b = root && root.querySelector('.pc-loop-sw[data-loop-sw="' + n + '"]'); return b ? (b.hidden ? 'hidden' : 'shown') + '/' + b.getAttribute('aria-checked') : 'none'; };
    return root ? { open: true, speed: r ? r.value : null, slow: root.dataset.slow || '', rate: root.dataset.rate || '', loop: (root.dataset.loop || '') + ':' + sw('loop'), build: (root.dataset.build || '') + ':' + sw('build'), hold: sw('hold') } : { open: false }; })()`;
  // The date is set on the page (the console's activityDates), then the list is drawn again and the card opened.
  const openOn = async (w, day) => {
    await run('release:date:' + w, `(() => { activityDates = Object.assign({}, activityDates, { '${ID}': ${day === 'today' ? 'caTodayStr()' : 'caTodayWindow()[1]'} }); setLang('en'); openClassActivitiesScreen(); caCloseOpen(); renderClassActivities(); return true; })()`, 600);
    await run('release:open:' + w, `caFocusActivity('${ID}')`, 900);
    return run('release:state:' + w, state, 10);
  };
  const ON = '1:shown/true', OFF = ':shown/false';
  const isRelease = x => x && x.open && x.speed === '0' && x.slow === '1' && x.loop === ON && x.build === ON && x.hold === 'shown/false';
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  try {
    const s0 = await openOn('today', 'today');
    if (!relOn) {
      if (!s0 || !s0.open || s0.speed !== '3' || s0.slow !== '' || s0.loop !== ':shown/false' || s0.build !== ':shown/false' || s0.hold !== 'hidden/false') fail('off', `release day is switched off: ${ID} dated today should open on Normal with Loop and Build off: ${JSON.stringify(s0)}`);
      else stats.releaseDay = (stats.releaseDay || 0) + 1;
      await run('release:done', `(caCloseOpen(), activityDates = Object.assign({}, activityDates), delete activityDates['${ID}'], renderClassActivities(), 1)`, 300);
      return;
    }
    if (!isRelease(s0)) { fail('today', `${ID} dated today should open with Loop and Build up speed on, on its bottom stop (0), Stay shown: ${JSON.stringify(s0)}`); return; }
    // Normal by hand: the slider's own change path (pcSetSpeedTo), as a tap on its last stop.
    await run('release:normal', `(() => { const r = document.querySelector('.ca-card[open][data-id="${ID}"] .pc .pc-speed-range'); r.value = '3'; pcSpeedShow(r); r.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, 300);
    const s1 = await run('release:after-normal', state, 10);
    if (!s1 || s1.speed !== '3' || s1.slow !== '' || s1.build !== OFF || s1.loop !== ON) fail('normal', `picking Normal by hand should turn Build up speed off and leave Loop on, at Normal: ${JSON.stringify(s1)}`);
    // Closed and opened again: the release-day state comes back (pcLoopReset).
    await run('release:close', `(() => { const d = document.querySelector('.ca-card[open][data-id="${ID}"]'); d.open = false; return true; })()`, 400);
    await run('release:reopen', `(() => { const d = document.querySelector('.ca-card[data-id="${ID}"]'); d.open = true; return true; })()`, 400);
    const s2 = await run('release:after-reopen', state, 10);
    if (!isRelease(s2)) fail('reopen', `closing and opening ${ID} on its release day should bring Build up speed back on, on the bottom stop: ${JSON.stringify(s2)}`);
    // A reload: nothing was stored, so the same date opens it the same way.
    await fresh('reload');
    const s3 = await openOn('reload', 'today');
    if (!isRelease(s3)) fail('reload', `after a reload ${ID} dated today should open with Build up speed on again (nothing stored): ${JSON.stringify(s3)}`);
    // Dated yesterday: Normal, both switches off, Stay hidden — as every card opens on any other day.
    const s4 = await openOn('yesterday', 'yesterday');
    if (!s4 || !s4.open || s4.speed !== '3' || s4.slow !== '' || s4.loop !== ':shown/false' || s4.build !== ':shown/false' || s4.hold !== 'hidden/false') fail('yesterday', `${ID} dated yesterday should open on Normal with Loop and Build off: ${JSON.stringify(s4)}`);
    else stats.releaseDay = (stats.releaseDay || 0) + 1;
    await run('release:done', `(caCloseOpen(), activityDates = Object.assign({}, activityDates), delete activityDates['${ID}'], renderClassActivities(), 1)`, 300);
  } finally {
    if (lang0 && lang0 !== 'en') await run('release:lang-back', `setLang(${JSON.stringify(lang0)})`, 500);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* Record and compare (card.recordCompare, ca-18 and ca-54, app/cards-rec.js, 2026-11-27). Real mouse clicks at
   1366x657 on ca-18: the row's three buttons draw (Record mine, Play mine disabled, Play the model) with the hint naming
   the Chorus; Play the model plays the Chorus (a recPass that does not record, Guitar on) and its button reads Stop; a
   second press stops it; a reload brings the row back with no take (nothing stored). checks.mjs 1ft pins the data and
   the passage; tools/stop-loop.mjs rec@card / model@card every way out. A checkout without the row skips it. */
async function recordCompareWalk(page, run, events, stats, base) {
  const ID = 'ca-18';
  const fresh = async w => {
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run('reccmp:devBypass:' + w, 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (/^reccmp:devBypass/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  };
  await fresh('first');
  if (!(await run('reccmp:present', `typeof pcRecRowHtml === 'function' && CLASS_ACTIVITIES.some(a => a.id === '${ID}' && a.card && a.card.recordCompare)`, 10))) return;
  const lang0 = await run('reccmp:lang', 'getLang()', 10);
  const fail = (w, text) => events.push({ step: 'reccmp:' + w, kind: 'record-compare', text });
  const state = `(() => { const root = document.querySelector('.ca-card[open][data-id="${ID}"] .pc'); if (!root) return null; const row = root.querySelector('.pc-rec');
    const b = c => { const x = row && row.querySelector(c); return x ? x.textContent + (x.disabled ? '[off]' : '') : null; };
    return { rec: b('.pc-rec-go'), mine: b('.pc-rec-mine'), model: b('.pc-rec-model'), hint: (root.querySelector('.pc-rec-hint') || {}).textContent || '', red: row ? !row.querySelector('.pc-rec-live').hidden : null,
      playing: !!(pcState && pcState.root === root), pass: pcState && pcState.root === root && pcState.recPass ? (pcState.recPass.rec ? 'rec' : 'model') : '', endBars: pcState && pcState.recPass ? pcState.recPass.endBars : -1,
      guitar: root.dataset.guitar || '', take: !!pcRecTake }; })()`;
  const click = async sel => {
    const at = await run('reccmp:at:' + sel, `(() => { const b = document.querySelector('.ca-card[open][data-id="${ID}"] ${sel}'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 100);
    if (!at) return false;
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(350);
    return true;
  };
  const openCard = async w => {
    await run('reccmp:open-ca:' + w, `(setLang('en'), openClassActivitiesScreen(), 1)`, 500);
    await run('reccmp:open:' + w, `caFocusActivity('${ID}')`, 900);
  };
  const idle = x => x && x.rec === 'Record mine' && x.mine === 'Play mine[off]' && x.model === 'Play the model' && /Chorus/.test(x.hint) && x.red === false && !x.playing && !x.take;
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  try {
    await openCard('first');
    const s0 = await run('reccmp:start', state, 10);
    if (!idle(s0)) { fail('row', `${ID} should draw Record mine, Play mine (disabled) and Play the model, the hint naming the Chorus, nothing playing: ${JSON.stringify(s0)}`); return; }
    if (!(await click('.pc-rec-model'))) { fail('model', 'no Play the model button'); return; }
    const s1 = await run('reccmp:model', state, 10);
    if (!s1 || !s1.playing || s1.pass !== 'model' || s1.endBars !== 28 || s1.guitar !== '1' || s1.model !== 'Stop') fail('model', `Play the model should play the Chorus to bar 28 with Guitar on, no recording, its button reading Stop: ${JSON.stringify(s1)}`);
    await click('.pc-rec-model');
    const s2 = await run('reccmp:stopped', state, 10);
    if (!s2 || s2.playing || s2.pass !== '' || s2.model !== 'Play the model') fail('stop', `a second press of Play the model should stop it: ${JSON.stringify(s2)}`);
    // A reload: the row as it was drawn, no take (nothing is stored).
    await page.send('Page.navigate', { url: `${base}/index.html#class-activities/${ID}` });
    await sleep(3500); await pageLoaded(page);
    await run('reccmp:devBypass2', 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'reccmp:devBypass2' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await openCard('reload');
    const r = await run('reccmp:after-reload', state, 10);
    if (!idle(r)) fail('reload', `after a reload ${ID} should draw the row as at first, with no take: ${JSON.stringify(r)}`);
    else stats.recordCompare = (stats.recordCompare || 0) + 1;
    await run('reccmp:done', `(caCloseOpen(), 1)`, 300);
  } finally {
    for (let i = events.length - 1; i >= 0; i--) if (/^reccmp:/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await run('reccmp:stop-end', `(pcStop(), 1)`, 100);
    if (lang0 && lang0 !== 'en') await run('reccmp:lang-back', `setLang(${JSON.stringify(lang0)})`, 500);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* The speed ladder (ca-54, "Sweet Child O' Mine — Speed Ladder", 2026-11-24; card.rounds, app/cards.js and
   app/cards-loop.js). Real mouse clicks at 1366x657: the card opens on its bottom stop (slider stop 0, the slow file at
   rate 0.9) with NO round or section buttons and no Loop / Build / Stay switch (one round: Play starts it); Play starts
   the ladder on stop 0 with Loop and Build on; at the end of a time through (pcLadderAsk is called here instead of
   waiting 64 s: tools/speed-ladder-loop.mjs plays it for real) the song stops and the prompt shows the tempo; "Got it"
   plays the next stop up, "Practice again" the same one, at 125 "Got it" finishes; a speed picked by hand (100) turns
   Build off, and Play starts the ladder again from that speed, not 90 (THE LADDER REMEMBERS, app/cards.js; Jonathan,
   2026-12-09); the prompt reads in Spanish at the remembered 100; a reload brings the card back on that stop, stopped,
   with every switch off (only the stop is stored, per student). tools/speed-ladder-loop.mjs also walks a close, a reload
   and a second student. checks.mjs 1fc runs the stop logic. A checkout without the ladder
   skips it. */
async function speedLadderWalk(page, run, events, stats, base) {
  const ID = 'ca-54';
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('ladder:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'ladder:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  if (!(await run('ladder:present', `CLASS_ACTIVITIES.some(a => a.id === '${ID}' && a.card && a.card.rounds)`, 10))) return;
  const lang0 = await run('ladder:lang', 'getLang()', 10);
  const fail = (w, text) => events.push({ step: 'ladder:' + w, kind: 'speed-ladder', text });
  const state = `(() => { const root = document.querySelector('.ca-card[open][data-id="${ID}"] .pc'); if (!root) return null; const r = root.querySelector('.pc-speed-range');
    const sw = n => { const b = root.querySelector('.pc-loop-sw[data-loop-sw="' + n + '"]'); return b ? (b.hidden ? 'hidden' : 'shown') + '/' + b.getAttribute('aria-checked') : 'none'; };
    return { stop: r ? +r.value : -1, slow: root.dataset.slow, rate: root.dataset.rate, round: root.dataset.round || '', rounds: root.querySelectorAll('.pc-round').length, chips: root.querySelectorAll('.pc-sec[data-sec]').length,
      loop: sw('loop'), build: sw('build'), hold: sw('hold'), flags: (root.dataset.loop || '') + '/' + (root.dataset.build || ''), secs: root.querySelectorAll('.pc-secs').length,
      ask: (() => { const q = root.querySelector('.pc-ask'); return q && !q.hidden ? q.textContent.replace(/\\s+/g, ' ').trim() : null; })(), playing: !!(pcState && pcState.root === root), from: pcState && pcState.root === root ? pcState.loopFrom : -1,
      bstop: pcState && pcState.root === root && pcState.build ? pcState.build.stop : -1, cur: [...root.querySelectorAll('.pc-round.cur')].map(b => b.dataset.round).join(',') }; })()`;
  const click = async sel => {
    const at = await run('ladder:at:' + sel, `(() => { const b = document.querySelector('.ca-card[open][data-id="${ID}"] ${sel}'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 100);
    if (!at) return false;
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(350);
    return true;
  };
  const openCard = async w => {
    await run('ladder:open-ca:' + w, `(setLang('en'), openClassActivitiesScreen(), 1)`, 500);
    await run('ladder:open:' + w, `caFocusActivity('${ID}')`, 900);
  };
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  try {
    await openCard('first');
    const s0 = await run('ladder:start', state, 10);
    if (!s0) { fail('open', `${ID} did not open`); return; }
    if (s0.stop !== 0 || s0.slow !== '1' || +s0.rate !== 0.9) fail('opens', `${ID} should open on its bottom stop (slider 0, the slow file, rate 0.9): ${JSON.stringify(s0)}`);
    if (s0.rounds !== 0 || s0.chips !== 0 || s0.secs !== 0) fail('buttons', `${ID} should show no round buttons and no section chips (one round: Play starts it): ${JSON.stringify(s0)}`);
    if (s0.loop !== 'none' || s0.build !== 'none' || s0.hold !== 'none' || s0.flags !== '/' || s0.ask !== null) fail('switches', `${ID} should open with no Loop, Build or Stay switch, nothing on and no prompt: ${JSON.stringify(s0)}`);
    // Play: the ladder from the bottom stop, Loop and Build on (data flags; no switch is drawn), no prompt.
    if (!(await click('.pc-play'))) { fail('play', 'no Play button'); return; }
    const a1 = await run('ladder:play1', state, 10);
    if (!a1 || !a1.playing || a1.stop !== 0 || a1.bstop !== 0 || a1.from !== 0 || a1.flags !== '1/1' || a1.ask !== null) fail('play', `Play should start the ladder from the verse on stop 0 with Loop and Build on and no prompt: ${JSON.stringify(a1)}`);
    // The end of a time through: the song stops and the prompt names the tempo.
    const ask = async (w, bpm) => {
      await run('ladder:end:' + w, `(pcLadderAsk(pcState), 1)`, 300);
      const q = await run('ladder:asked:' + w, state, 10);
      if (!q || q.playing || !q.ask || !q.ask.includes(bpm + ' BPM') || !/Got it/.test(q.ask) || !/Practice again/.test(q.ask)) fail('ask:' + w, `after a time through the song should stop and ask, naming ${bpm} BPM: ${JSON.stringify(q)}`);
      return q;
    };
    await ask('90', 90);
    // Got it: the next stop up (100), playing, prompt gone.
    if (!(await click('.pc-ask-got'))) { fail('got', 'no Got it button'); return; }
    const g1 = await run('ladder:got1', state, 10);
    if (!g1 || !g1.playing || g1.stop !== 1 || g1.bstop !== 1 || g1.ask !== null || g1.slow !== '1' || +g1.rate !== 1) fail('got', `Got it should play the next stop (100: the slow file at 1x) with the prompt gone: ${JSON.stringify(g1)}`);
    // Practice again: the same stop (100) once more.
    await ask('100', 100);
    if (!(await click('.pc-ask-again'))) { fail('again', 'no Practice again button'); return; }
    const p0 = await run('ladder:again', state, 10);
    if (!p0 || !p0.playing || p0.stop !== 1 || p0.bstop !== 1 || p0.ask !== null) fail('again', `Practice again should play stop 1 (100) once more: ${JSON.stringify(p0)}`);
    // Up to the top: 112, then 125, where the prompt says finish and Got it closes it.
    await ask('100b', 100); await click('.pc-ask-got');
    const g2 = await run('ladder:got2', state, 10);
    if (!g2 || !g2.playing || g2.stop !== 2 || g2.bstop !== 2 || g2.slow !== '' || +g2.rate !== 0.9) fail('got2', `the third time should be 112 (the fast file at 0.9): ${JSON.stringify(g2)}`);
    await ask('112', 112); await click('.pc-ask-got');
    const g3 = await run('ladder:got3', state, 10);
    if (!g3 || !g3.playing || g3.stop !== 3 || g3.bstop !== 3) fail('got3', `the fourth time should be 125 (stop 3): ${JSON.stringify(g3)}`);
    const top = await ask('125', 125);
    if (top && !/finish/.test(top.ask || '')) fail('top', `the prompt at 125 should say finish: ${JSON.stringify(top.ask)}`);
    await click('.pc-ask-got');
    const done = await run('ladder:done-top', state, 10);
    if (!done || done.playing || done.ask !== null) fail('top', `Got it at 125 should close the prompt and stay stopped: ${JSON.stringify(done)}`);
    // A speed picked by hand (100, not the 125 the ladder was left on) turns Build off; Play starts the ladder again from
    // that speed (THE LADDER REMEMBERS: never back to 90).
    await click('.pc-play');
    await run('ladder:slider', `(() => { const r = document.querySelector('.ca-card[open][data-id="${ID}"] .pc-speed-range'); r.value = '1'; pcSetSpeedTo(r); return true; })()`, 200);
    const t1 = await run('ladder:takeover', state, 10);
    if (!t1 || t1.flags !== '1/' || t1.bstop !== -1) fail('takeover', `a speed picked by hand should turn Build off and leave Loop on: ${JSON.stringify(t1)}`);
    await run('ladder:stop', `(pcStop(), 1)`, 200);
    await click('.pc-play');
    const p1 = await run('ladder:play2', state, 10);
    if (!p1 || !p1.playing || p1.stop !== 1 || p1.bstop !== 1 || p1.flags !== '1/1') fail('play2', `Play after a hand-picked speed should start the ladder again from that speed (100, stop 1), not 90: ${JSON.stringify(p1)}`);
    await run('ladder:stop2', `(pcStop(), 1)`, 200);
    // Spanish: the prompt and its buttons.
    await run('ladder:es', `(() => { setLang('es'); renderClassActivities(); caFocusActivity('${ID}'); return 1; })()`, 900);
    await click('.pc-play');
    await run('ladder:es-end', `(pcLadderAsk(pcState), 1)`, 300);
    const eq = await run('ladder:es-ask', state, 10);
    if (!eq || !eq.ask || !/100 BPM/.test(eq.ask) || !/Lo tengo/i.test(eq.ask) || !/Practicar otra vez/.test(eq.ask)) fail('spanish', `the prompt in Spanish reads "${eq && eq.ask}"`);
    await run('ladder:es-stop', `(pcStop(), 1)`, 200);
    await run('ladder:en', `(setLang('en'), 1)`, 400);
    // A reload: the remembered stop (100, stop 1), stopped, every switch off, no round picked (only the stop is stored).
    await page.send('Page.navigate', { url: `${base}/index.html#class-activities/${ID}` });
    await sleep(3500); await pageLoaded(page);
    await run('ladder:devBypass2', 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'ladder:devBypass2' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await openCard('reload');
    const r = await run('ladder:after-reload', state, 10);
    if (!r || r.playing || r.stop !== 1 || r.slow !== '1' || +r.rate !== 1 || r.round !== '' || r.flags !== '/' || r.ask !== null) fail('reload', `after a reload ${ID} should open stopped on its remembered stop 1 (100: the slow file at 1x) with nothing picked: ${JSON.stringify(r)}`);
    else stats.speedLadder = (stats.speedLadder || 0) + 1;
    await run('ladder:done', `(caCloseOpen(), 1)`, 300);
  } finally {
    // The page's known, harmless ResizeObserver warning (a sheet card draws its sheet; the other walks drop it the same way).
    for (let i = events.length - 1; i >= 0; i--) if (/^ladder:/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    await run('ladder:stop-end', `(pcStop(), 1)`, 100);
    if (lang0 && lang0 !== 'en') await run('ladder:lang-back', `setLang(${JSON.stringify(lang0)})`, 500);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* Today's activities side by side (Jonathan, 2026-11-10, work order Part 3). In a real browser, in each language,
   with today stubbed, at 1366x657 (set here: between walks the page is at the headless window's own size, which is
   phone width): the three longest titles a student can be given plus a finished card make a two-column grid (equal
   widths, reading order = Tab order); no tile's title runs past three lines and nothing sticks out of its tile or the
   page; at 390px the same four are one column with no sideways scroll; one Today card takes the whole width; an open
   Today card takes the whole width. Everything it sets (today, the dates, the finished mark, the window size) is put
   back. A checkout without the grid (the baseline) skips it. */
async function todayGridWalk(page, run, events, stats) {
  const fail = (w, text) => events.push({ step: 'today:' + w, kind: 'today-grid', text });
  const probe = (cards, doneId) => `(() => {
    const ids = ${JSON.stringify(cards)}, doneId = ${JSON.stringify(doneId)};
    activityDates = Object.fromEntries(ids.map(id => [id, '2026-11-10']));
    if (doneId) classActivities[doneId] = true;
    caOpenId = null; renderClassActivities();
    if (doneId) delete classActivities[doneId];
    const g = document.querySelector('#class-activities-screen .ca-today-grid');
    if (!g) return null;
    const G = g.getBoundingClientRect();
    const lines = el => { const r = document.createRange(); r.selectNodeContents(el); const tops = [];
      for (const q of r.getClientRects()) if (q.width >= 1 && !tops.some(t => Math.abs(t - q.top) < 4)) tops.push(q.top); return tops.length; };
    const tiles = [...g.children].map(c => { const T = c.getBoundingClientRect(); const out = [];
      for (const el of c.querySelectorAll('*')) {
        if (!el.getClientRects().length || !el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue;
        if (r.left < T.left - 0.5 || r.right > T.right + 0.5 || r.top < T.top - 0.5 || r.bottom > T.bottom + 0.5) out.push(el.getAttribute('class') || el.tagName);
      }
      const t = c.querySelector('.ca-hero-title') || c.querySelector('.ca-card-title');
      return { id: c.dataset.id, x: Math.round(T.left), y: Math.round(T.top), w: Math.round(T.width), lines: t ? lines(t) : 0, title: t ? t.textContent.trim() : '', out }; });
    const byEye = tiles.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x)).map(t => t.id).join(' ');
    return { multi: g.classList.contains('ca-today-grid--multi'), gridW: Math.round(G.width), tiles, byEye, dom: tiles.map(t => t.id).join(' '),
      pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  })()`;
  const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await size(1366, 657);
  try {
    for (const lang of LANGS) {
      const w = lang;
      await run('today:' + lang, `setLang('${lang}')`, 500);
      const pick = await run('today:pick:' + w, `(() => { if (typeof caHeroCardHtml !== 'function') return { old: true };
        window.__smokeToday = { str: caTodayStr, dates: activityDates };
        caTodayStr = () => '2026-11-10'; openClassActivitiesScreen(); caCloseOpen(); activityDates = {}; renderClassActivities();
        if (!document.querySelector('#class-activities-screen .ca-card[data-id]')) return { none: true };
        const vis = [...new Set([...document.querySelectorAll('#class-activities-screen .ca-card[data-id]')].map(c => c.dataset.id))];
        const long = vis.slice().sort((a, b) => caTitle({ id: b }).length - caTitle({ id: a }).length);
        /* The card that stands alone in Today is the longest-titled REQUIRED one (2026-12-03): an optional card
           dated today has the page's required hero drawn above it in Today (by design, 2026-11-14), which makes two
           tiles. The longest title became an optional play-along with the Unit 4 cards. */
        const req = long.find(id => { const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id); return a && !caIsOptional(a); });
        return { long: long.slice(0, 3), done: long[long.length - 1], one: req || long[0], innerW: innerWidth }; })()`, 300);
      if (!pick || pick.old) return;
      const restore = `(caCloseOpen(), caTodayStr = window.__smokeToday.str, activityDates = window.__smokeToday.dates, delete window.__smokeToday, renderClassActivities(), 1)`;
      if (pick.none) { fail(w, 'no activity on the In class page to put in Today'); await run('today:none:' + w, restore, 300); continue; }
      const four = await run('today:four:' + w, probe(pick.long.concat(pick.done), pick.done), 300);
      if (!four) { await run('today:old:' + w, restore, 300); return; }
      const widths = [...new Set(four.tiles.map(t => t.w))], cols = [...new Set(four.tiles.map(t => t.x))];
      if (pick.innerW !== 1366) fail(w, `the walk should run 1366px wide, not ${pick.innerW}px`);
      if (!four.multi || four.tiles.length !== 4 || widths.length !== 1 || cols.length !== 2)
        fail(w, `4 Today cards should be a two-column grid of equal tiles: ${JSON.stringify(four.tiles.map(t => [t.id, t.x, t.w]))}`);
      if (four.byEye !== four.dom) fail(w, `reading order ${four.byEye} is not the Tab order ${four.dom}`);
      for (const t of four.tiles) {
        // The whole title, at most three lines (2026-11-18; one line with an ellipsis from 2026-11-17 cut most titles).
        if (t.lines > 3) fail(w, `${t.id}'s title runs to ${t.lines} lines in a tile (three at most): "${t.title}"`);
        if (t.out.length) fail(w, `${t.id}: ${t.out.slice(0, 4).join(', ')} sticks out of its tile`);
      }
      if (four.pageScroll > 0) fail(w, `the page scrolls sideways by ${four.pageScroll}px`);
      await size(390, 844);
      const narrow = await run('today:390:' + w, probe(pick.long.concat(pick.done), pick.done), 300);
      if (!narrow || narrow.tiles.length !== 4 || new Set(narrow.tiles.map(t => t.x)).size !== 1 || narrow.pageScroll > 0)
        fail(w, `at 390px the 4 Today cards should be one column with no sideways scroll: ${JSON.stringify(narrow && [narrow.tiles.map(t => [t.id, t.x, t.w]), narrow.pageScroll])}`);
      await size(1366, 657);
      const one = await run('today:one:' + w, probe([pick.one], null), 300);
      if (!one || one.multi || one.tiles.length !== 1 || Math.abs(one.tiles[0].w - one.gridW) > 1)
        fail(w, `one Today card should take the whole width: ${JSON.stringify(one && one.tiles.map(t => [t.id, t.w]))} of ${one && one.gridW}`);
      await run('today:two:' + w, probe(pick.long.slice(0, 2), null), 300);
      await run('today:open:' + w, `caFocusActivity(${JSON.stringify(pick.long[1])})`, 900);
      const open = await run('today:open-state:' + w, `(() => { const g = document.querySelector('.ca-today-grid'); const c = document.querySelector('.ca-card[open]');
        return g && c ? { id: c.dataset.id, w: Math.round(c.getBoundingClientRect().width), gw: Math.round(g.getBoundingClientRect().width), disp: getComputedStyle(g).display } : null; })()`, 10);
      if (!open || open.id !== pick.long[1] || open.disp !== 'block' || Math.abs(open.w - open.gw) > 1)
        fail(w, `an open Today card should take the whole width: ${JSON.stringify(open)}`);
      /* The Unfinished rows in two columns (Look 1, Part 2): at 1366x657 two equal columns, read left to right then down,
         each row with its kind picture; a card opened from either column takes the whole width like one from the other. */
      await run('today:todo:' + w, probe([pick.one], null), 300);
      const todoProbe = `(() => { const g = document.querySelector('#class-activities-screen .ca-todo-grid'); if (!g) return null;
        const rows = [...g.children].filter(c => c.getClientRects().length).map(c => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), pic: !!c.querySelector(':scope > summary > .ca-kind') && getComputedStyle(c.querySelector(':scope > summary > .ca-kind')).display !== 'none' }; });
        return { rows, byEye: rows.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x)).map(r => r.id).join(' '), dom: rows.map(r => r.id).join(' ') }; })()`;
      const todo = await run('today:todo-grid:' + w, todoProbe, 10);
      if (!todo || todo.rows.length < 2) fail(w, 'the Unfinished fold has no two rows to lay out: ' + JSON.stringify(todo));
      else {
        const xs = [...new Set(todo.rows.map(r => r.x))].sort((a, b) => a - b);
        if (xs.length !== 2 || new Set(todo.rows.map(r => r.w)).size !== 1) fail(w, `the Unfinished rows should be two equal columns: ${JSON.stringify(todo.rows.slice(0, 4).map(r => [r.id, r.x, r.w]))}`);
        if (todo.byEye !== todo.dom) fail(w, `the Unfinished reading order ${todo.byEye} is not the Tab order ${todo.dom}`);
        if (!todo.rows.every(r => r.pic)) fail(w, `${todo.rows.filter(r => !r.pic).length} Unfinished rows have no kind picture`);
        for (const col of xs) {
          const id = todo.rows.find(r => r.x === col).id;
          await run(`today:todo-open-${col}:` + w, `caFocusActivity(${JSON.stringify(id)})`, 900);
          // The card opened may be a lyric-sheet card (ca-54): the page's known, harmless ResizeObserver warning.
          for (let i = events.length - 1; i >= 0; i--) if (events[i].step === `today:todo-open-${col}:` + w && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
          const o = await run(`today:todo-open-state-${col}:` + w, `(() => { const c = document.querySelector('.ca-card[open]'); const g = c && c.closest('.ca-todo-grid');
            return c ? { id: c.dataset.id, solo: c.classList.contains('ca-solo-card'), disp: g ? getComputedStyle(g).display : null } : null; })()`, 10);
          if (!o || o.id !== id || !o.solo || o.disp !== 'block') fail(w, `a card opened from Unfinished column ${xs.indexOf(col) + 1} should open on its own, the grid out of the way: ${JSON.stringify(o)}`);
          await run(`today:todo-close-${col}:` + w, `(caCloseOpen(), 1)`, 500);
        }
      }
      await run('today:restore:' + w, restore, 400);
      stats.todayGrid = (stats.todayGrid || 0) + four.tiles.length + 1;
    }
    await run('today:en', "setLang('en')", 500);
  } finally { await page.send('Emulation.clearDeviceMetricsOverride'); }
}

/* The left menu (Look 1, Part 5, Jonathan, 2026-11-17). In a real browser at 1366x657: with no railCollapsed saved, In
   class shows the slim strip (88px, a word under each icon) and Modules the wide menu, and nothing is saved; the arrow
   pressed on In class saves '1' and after a reload Modules is slim too; pressed again it saves '0' and after a reload In
   class is wide. The key is removed at the end. A checkout without the automatic state skips it. */
async function railDefaultWalk(page, run, events, stats, base) {
  const fail = (w, text) => events.push({ step: 'rail:' + w, kind: 'rail-default', text });
  if (!(await run('rail:has', `typeof railAutoSync === 'function'`, 10))) return;
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const st = `(() => ({ slim: document.body.classList.contains('rail-collapsed'), w: Math.round(document.querySelector('.rail').getBoundingClientRect().width), saved: localStorage.getItem('railCollapsed') }))()`;
  // A query that changes each time, so a hash-only change still loads a new document.
  const reload = async (hash, label) => { await page.send('Page.navigate', { url: `${base}/index.html?rail=${label}${hash}` }); await sleep(3500); await pageLoaded(page); await run('rail:devBypass:' + label, 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'rail:devBypass:' + label && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1); };
  try {
    await run('rail:clear', `(localStorage.removeItem('railCollapsed'), 1)`, 50);
    await run('rail:in-class', `(toggleClassActivities(), 1)`, 900);
    const a = await run('rail:in-class-state', st, 10);
    await run('rail:modules', `(returnToPractice(), 1)`, 900);
    const b = await run('rail:modules-state', st, 10);
    if (!a || !a.slim || a.w !== 88 || a.saved !== null) fail('no saved choice', `In class should show the 88px strip with nothing saved: ${JSON.stringify(a)}`);
    if (!b || b.slim || b.saved !== null) fail('no saved choice', `Modules should show the wide menu with nothing saved: ${JSON.stringify(b)}`);
    await run('rail:in-class-2', `(toggleClassActivities(), 1)`, 900);
    await run('rail:press-1', `(document.getElementById('rail-collapse-btn').click(), 1)`, 400);
    const c = await run('rail:pressed-1', st, 10);
    if (!c || c.slim || c.saved !== '0') fail('arrow', `pressing the arrow on the slim strip should widen it and save '0': ${JSON.stringify(c)}`);
    await run('rail:press-2', `(document.getElementById('rail-collapse-btn').click(), 1)`, 400);
    const d = await run('rail:pressed-2', st, 10);
    if (!d || !d.slim || d.saved !== '1') fail('arrow', `pressing it again should slim it and save '1': ${JSON.stringify(d)}`);
    await reload('', 'saved1');
    await run('rail:saved1-modules', `(returnToPractice(), 1)`, 900);
    const e = await run('rail:saved1-state', st, 10);
    if (!e || !e.slim || e.saved !== '1') fail('saved 1', `after a reload a saved '1' should keep Modules slim: ${JSON.stringify(e)}`);
    await run('rail:set0', `(localStorage.setItem('railCollapsed', '0'), 1)`, 50);
    await reload('#class-activities', 'saved0');
    const f = await run('rail:saved0-state', st, 10);
    if (!f || f.slim || f.saved !== '0') fail('saved 0', `after a reload a saved '0' should keep In class wide: ${JSON.stringify(f)}`);
    if (a && b && c && d && e && f && a.slim && !b.slim && d.slim && e.slim && !f.slim) stats.railDefault = 1;
  } finally {
    await run('rail:cleanup', `(localStorage.removeItem('railCollapsed'), 1)`, 50);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* The landing and the Back button (Jonathan, 2026-12-08: "continue to open on class activities, but once a student
   clicks off it, it doesn't default back to that each time but the back button works normally in the browser"). In a
   real browser, through the real rail buttons: a new visit (a new address) lands on In class; In class → Songs →
   Modules, then the browser's Back walks Songs, In class, and Forward walks back to Modules; a reload on Modules stays
   on Modules; a reload on Songs stays on Songs; Back from the landing leaves the page's own entries (no Modules page
   the student never saw under it). A checkout without landingIsArrival (the baseline) skips it. */
async function landingBackWalk(page, run, events, stats, base) {
  const fail = (w, text) => events.push({ step: 'landing:' + w, kind: 'landing-back', text });
  if (!(await run('landing:has', `typeof landingIsArrival === 'function'`, 10))) return;
  const where = `(() => { const vis = id => { const e = document.getElementById(id); return !!e && !e.hasAttribute('hidden'); };
    return { hash: location.hash, ca: vis('class-activities-screen'), songs: vis('songs-screen'), depth: (history.state && history.state.xDepth) || 0 }; })()`;
  const settle = async label => { for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'landing:devBypass:' + label && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1); };
  // A new address each time, so it is a new visit (navigation type "navigate"), as a student's would be.
  await page.send('Page.navigate', { url: `${base}/index.html?land=1` }); await sleep(3500); await pageLoaded(page);
  await run('landing:devBypass:visit', 'devBypass()', 3500); await settle('visit');
  const a = await run('landing:visit', where, 10);
  if (!a || a.hash !== '#class-activities' || !a.ca || a.depth !== 0) fail('visit', `a new visit should land on In class with no entry pushed under it: ${JSON.stringify(a)}`);
  await run('landing:songs', `(document.getElementById('songs-hub-btn').click(), 1)`, 900);
  await run('landing:modules', `(document.getElementById('practice-nav-btn').click(), 1)`, 900);
  const b = await run('landing:on-modules', where, 10);
  if (!b || b.hash !== '' || b.ca || b.songs) fail('modules', `the Modules button should show Modules: ${JSON.stringify(b)}`);
  await run('landing:back-1', 'history.back()', 900);
  const c = await run('landing:back-1-state', where, 10);
  if (!c || c.hash !== '#songs' || !c.songs) fail('back', `Back from Modules should return to Songs: ${JSON.stringify(c)}`);
  await run('landing:back-2', 'history.back()', 900);
  const d = await run('landing:back-2-state', where, 10);
  if (!d || d.hash !== '#class-activities' || !d.ca) fail('back', `Back again should return to In class: ${JSON.stringify(d)}`);
  await run('landing:fwd', 'history.forward()', 900);
  await run('landing:fwd-2', 'history.forward()', 900);
  const e = await run('landing:fwd-state', where, 10);
  if (!e || e.hash !== '' || e.ca || e.songs) fail('forward', `Forward twice should return to Modules: ${JSON.stringify(e)}`);
  await page.send('Page.reload', {}); await sleep(3500); await pageLoaded(page);
  await run('landing:devBypass:reload-modules', 'devBypass()', 3500); await settle('reload-modules');
  const f = await run('landing:reload-modules', where, 10);
  if (!f || f.hash !== '' || f.ca || f.songs) fail('reload', `a reload on Modules should stay on Modules: ${JSON.stringify(f)}`);
  await run('landing:songs-2', `(document.getElementById('songs-hub-btn').click(), 1)`, 900);
  await page.send('Page.reload', {}); await sleep(3500); await pageLoaded(page);
  await run('landing:devBypass:reload-songs', 'devBypass()', 3500); await settle('reload-songs');
  const g = await run('landing:reload-songs', where, 10);
  if (!g || g.hash !== '#songs' || !g.songs || g.ca) fail('reload', `a reload on Songs should stay on Songs: ${JSON.stringify(g)}`);
  const okA = !!a && a.hash === '#class-activities' && a.ca && a.depth === 0, okB = !!b && b.hash === '' && !b.ca && !b.songs;
  const okC = !!c && c.hash === '#songs' && c.songs, okD = !!d && d.hash === '#class-activities' && d.ca, okE = !!e && e.hash === '' && !e.ca && !e.songs;
  const okF = !!f && f.hash === '' && !f.ca && !f.songs, okG = !!g && g.hash === '#songs' && g.songs && !g.ca;
  stats.landingBack = [okA, okB, okC, okD, okE, okF, okG].filter(Boolean).length;
  // Leave the page as the walks after this one expect it: a fresh visit on In class.
  await page.send('Page.navigate', { url: `${base}/index.html?land=2` }); await sleep(3500); await pageLoaded(page);
  await run('landing:devBypass:after', 'devBypass()', 3500); await settle('after');
}

/* A lesson step with its chords beside it (Look 1, Part 4, Jonathan, 2026-11-17). In a real browser at 1366x657, in each
   language, One step view: Module 3 Set 1's first step (chord diagrams, no tab) is two columns (the directions left, the
   diagrams right), its Mark done row is pinned (sticky) with the got-it line beside it, nothing sticks out of the 1000px
   column; pressing Mark done ticks it and the next step shows. All steps view draws it one column. A checkout without the
   two-column mark skips it. */
async function lessonTwoColWalk(page, run, events, stats) {
  const fail = (w, text) => events.push({ step: 'lesson-2col:' + w, kind: 'lesson-2col', text });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  try {
    for (const lang of LANGS) {
      const w = lang;
      await run('lesson-2col:' + lang, `(setLang('${lang}'), setStationView(true), returnToPractice(), onModuleChange(3), 1)`, 900);
      await run('lesson-2col:set:' + lang, `(activateSet('m3w1'), 1)`, 1200);
      const st = `(() => { const dp = [...document.querySelectorAll('.dp')].find(d => d.getClientRects().length && d.querySelector('li.step')); if (!dp) return null;
        const li = [...dp.querySelectorAll('li.step')].find(x => !x.classList.contains('collapsed') && x.getClientRects().length); if (!li) return null;
        const d = li.querySelector('.step-detail'), row = li.querySelector('.step-done-row'), media = li.querySelector('.step-2col-media'), text = li.querySelector('.st-text');
        const R = e => e.getBoundingClientRect(), dr = R(dp); let over = 0; li.querySelectorAll('*').forEach(e => { if (!e.getClientRects().length) return; const r = R(e); if (r.width) over = Math.max(over, Math.round(r.right - dr.right)); });
        return { key: li.dataset.key, two: d.classList.contains('step-2col'), grid: getComputedStyle(d).display, side: media && text ? Math.round(R(media).left - R(text).left) : 0, sticky: row ? getComputedStyle(row).position : '',
          got: !!(row && row.querySelector('.step-done-gotit')) && getComputedStyle(row.querySelector('.step-done-gotit')).display !== 'none', over, done: completed[li.dataset.key] === true }; })()`;
      if (!(await run('lesson-2col:has:' + lang, `!!document.querySelector('.step-2col')`, 10))) return;
      await run('lesson-2col:first:' + lang, `(() => { const dp = [...document.querySelectorAll('.dp')].find(d => d.getClientRects().length && d.querySelector('li.step .step-2col')); const li = dp.querySelector('li.step .step-2col').closest('li.step');
        if (completed[li.dataset.key]) li.querySelector('.step-done-btn').click(); dp.querySelectorAll('li.step').forEach(x => x.classList.toggle('collapsed', x !== li)); syncStationFocus(dp); return li.dataset.key; })()`, 400);
      const a = await run('lesson-2col:state:' + lang, st, 10);
      if (!a || !a.two || a.grid !== 'grid' || a.side < 200 || a.sticky !== 'sticky' || !a.got || a.over > 0) fail(w, `the two-column step should be a grid with the diagrams beside the text, Mark done sticky with the got-it line, nothing past the column: ${JSON.stringify(a)}`);
      await run('lesson-2col:done:' + lang, `(() => { const li = document.querySelector('li.step[data-key=${JSON.stringify(a ? a.key : '')}]'); li.querySelector('.step-done-btn').click(); return 1; })()`, 900);
      const b = await run('lesson-2col:after:' + lang, `({ done: completed[${JSON.stringify(a ? a.key : '')}] === true, now: (([...document.querySelectorAll('.dp li.step')].find(x => !x.classList.contains('collapsed') && x.getClientRects().length)) || { dataset: {} }).dataset.key || null })`, 10);
      if (!b || !b.done || !b.now || b.now === (a && a.key)) fail(w, `Mark done on the two-column step should tick it and show the next step: ${JSON.stringify(b)}`);
      else stats.lesson2col = (stats.lesson2col || 0) + 1;
      await run('lesson-2col:undo:' + lang, `(() => { const li = document.querySelector('li.step[data-key=${JSON.stringify(a ? a.key : '')}]'); if (completed[li.dataset.key]) li.querySelector('.step-done-btn').click(); return 1; })()`, 400);
      await run('lesson-2col:list:' + lang, `(setStationView(false), 1)`, 500);
      const c = await run('lesson-2col:list-state:' + lang, `(() => { const d = document.querySelector('li.step[data-key=${JSON.stringify(a ? a.key : '')}] .step-detail'); const g = d && d.querySelector('.step-done-gotit'); return d ? { grid: getComputedStyle(d).display, got: g ? getComputedStyle(g).display : 'none' } : null; })()`, 10);
      if (!c || c.grid === 'grid' || c.got !== 'none') fail(w, `All steps view should draw the step in one column with no got-it copy: ${JSON.stringify(c)}`);
      await run('lesson-2col:back:' + lang, `(setStationView(true), 1)`, 400);
    }
    await run('lesson-2col:en', "setLang('en')", 500);
  } finally { await page.send('Emulation.clearDeviceMetricsOverride'); }
}

/* THE SONG LIST (Jonathan, 2026-12-13: "One A–Z list of every song", then a Versions column). In a real browser at
   1366x657, in each language: one table of every song (the six Core songs tagged on their rows), no sideways scroll;
   the defaults (Song A-Z, All songs, All languages, an empty Find box); "sweet" TYPED into the Find box (real key
   input) leaves Sweet Child's row alone with the box still focused; its Play Along opens its card; Back keeps the
   Find; every Core row's Play Along opens the card its button names; its Song Journey link opens the Journey page
   and an Original link opens the video (window.open stubbed); Show (Core songs, Play Along) and every sort head and
   language button pressed and shown pressed; every library button opens its own card; a reload opens on the
   defaults again. FAVORITES (2026-12-13): one star per row, none pressed; a real click on the first row's star presses
   it and the strip says "1 favorite"; My favorites keeps that row alone (and is the Show button shown pressed); its
   star clicked again takes the row away, the "no favorites yet" line shows and the focus lands on My favorites; All songs
   brings every row back; a star made before the reload is gone after it (the walk runs under the dev bypass, which
   writes nothing). A checkout without the list skips it. */
async function songListWalk(page, run, events, stats, base) {
  const fail = (w, text) => events.push({ step: 'song-list:' + w, kind: 'song-list', text });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const toSongs = `(caCloseOpen(), goExploreHash('songs'), 1)`;
  const state = `(() => { const rows = [...document.querySelectorAll('#songs-screen tr.sh-lib-song')]; const w = document.querySelector('#songs-screen .sh-lib-wrap'); const f = document.getElementById('sh-find-input');
    return { n: rows.length, core: document.querySelectorAll('#songs-screen tr.sh-core-song').length, titles: rows.map(r => r.querySelector('.sh-lib-title').textContent),
      plays: rows.filter(r => r.querySelector('.sh-lib-play')).length, find: f ? f.value : null, focus: document.activeElement === f,
      genre: (document.querySelector('#songs-screen .sh-genre-sel') || {}).value || null, genres: [...new Set(rows.map(r => (r.querySelector('.sh-lib-c-genre') || {}).textContent))],
      pressed: [...document.querySelectorAll('#songs-screen .sh-lib-slot button[onclick^="songsLibSet"][aria-pressed="true"]')].map(x => x.getAttribute('onclick')),
      stars: rows.filter(r => r.querySelector('.sh-fav-btn')).length, starsOn: document.querySelectorAll('#songs-screen .sh-fav-btn[aria-pressed="true"]').length,
      favs: ((document.querySelector('#sh-prog .sh-prog-favs') || {}).textContent || '').trim(), none: !!document.querySelector('#songs-screen .sh-lib-none'),
      focusOn: (document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('onclick')) || null,
      wide: !w || w.scrollWidth > w.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth, vers: document.querySelectorAll('#songs-screen .sh-lib-c-vers .sh-ver').length }; })()`;
  const DEFAULTS = ['songsLibSetShow("all")', 'songsLibSetLang("all")', 'songsLibSetSort("title")'];
  /* No star drawn pressed (2026-12-13): the walk's dev bypass stores none, and a new student has none. */
  const defaultsOk = s => s && s.find === '' && s.genre === 'all' && DEFAULTS.every(d => s.pressed.includes(d)) && s.pressed.length === 3 && s.starsOn === 0;
  try {
    for (const lang of LANGS) {
      const w = lang;
      await run('song-list:' + lang, `setLang('${lang}')`, 500);
      await run('song-list:open:' + lang, toSongs, 1800);
      const s0 = await run('song-list:state:' + lang, `typeof songsAllSongs === 'function' && document.getElementById('sh-find-input') ? ${state} : null`, 10);
      if (!s0) return;   // a checkout without the list
      /* Every song with a card (20+; the songs with videos only left the list on 2026-12-14 for the console's Video-only
         songs page), each with its Play Along button. */
      if (s0.n < 20 || s0.plays !== s0.n || s0.core !== 6 || !s0.vers) fail(w, `want every song with a card (20+), each with a Play Along button, 6 Core rows and version tags: ${JSON.stringify({ n: s0.n, plays: s0.plays, core: s0.core, vers: s0.vers })}`);
      if (s0.wide) fail(w, 'the song list scrolls sideways at 1366x657');
      if (!defaultsOk(s0)) fail(w, `the list should open on Song A-Z, All songs, All languages and an empty Find box: ${JSON.stringify({ find: s0.find, pressed: s0.pressed })}`);
      /* Find: real typing into the box. */
      await run('song-list:find-focus:' + w, `(document.getElementById('sh-find-input').focus(), 1)`, 100);
      await page.send('Input.insertText', { text: 'sweet' });
      await sleep(400);
      const s1 = await run('song-list:find:' + w, state, 10);
      if (!s1 || s1.n !== 1 || !/^Sweet Child/.test(s1.titles[0] || '') || !s1.focus || s1.find !== 'sweet') fail(w, `typing "sweet" should leave Sweet Child alone with the box focused: ${JSON.stringify(s1 && { n: s1.n, titles: s1.titles, focus: s1.focus, find: s1.find })}`);
      else stats.songList = (stats.songList || 0) + 1;
      const id1 = await run('song-list:find-play:' + w, `(() => { const b = document.querySelector('#songs-screen tr.sh-lib-song .sh-lib-play'); if (!b) return null; const id = (/\\("([^"]+)"\\)/.exec(b.getAttribute('onclick')) || [])[1]; b.click(); return id; })()`, 1500);
      const o1 = await run('song-list:find-opened:' + w, `({ id: (document.querySelector('.ca-card[open]') || { dataset: {} }).dataset.id || null, hash: location.hash })`, 10);
      if (!id1 || !o1 || o1.id !== id1 || o1.hash !== '#class-activities/' + id1) fail(w, `Sweet Child's Play Along (${id1}) opened ${JSON.stringify(o1)}`);
      await run('song-list:find-back:' + w, `(document.fullscreenElement && document.exitFullscreen(), history.back(), 1)`, 1800);
      const s2 = await run('song-list:find-kept:' + w, state, 10);
      if (!s2 || s2.find !== 'sweet' || s2.n !== 1) fail(w, `Back to Songs should keep the Find ("sweet", 1 row): ${JSON.stringify(s2 && { find: s2.find, n: s2.n, hash: location.hash })}`);
      await run('song-list:find-clear:' + w, `(() => { const f = document.getElementById('sh-find-input'); f.value = ''; f.dispatchEvent(new Event('input')); return 1; })()`, 300);
      /* Every Core row's Play Along, its Song Journey and Original (window.open stubbed). */
      const cores = await run('song-list:cores:' + w, `[...document.querySelectorAll('#songs-screen tr.sh-core-song .sh-lib-play')].map(b => (/\\("([^"]+)"\\)/.exec(b.getAttribute('onclick')) || [])[1] || '')`, 10);
      let ok = 0;
      for (const [i, id] of (cores || []).entries()) {
        await run(`song-list:core-${i}:` + w, `(document.querySelectorAll('#songs-screen tr.sh-core-song .sh-lib-play')[${i}].click(), 1)`, 1300);
        const r = await run(`song-list:core-after-${i}:` + w, `({ id: (document.querySelector('.ca-card[open]') || { dataset: {} }).dataset.id || null, hash: location.hash })`, 10);
        if (r && id && r.id === id && r.hash === '#class-activities/' + id) ok++; else fail(w, `Core row ${i + 1}'s Play Along (${id}) opened ${JSON.stringify(r)}`);
        await run(`song-list:core-back-${i}:` + w, `((document.fullscreenElement && document.exitFullscreen()), 1)`, 300);
        await run(`song-list:core-songs-${i}:` + w, toSongs, 1500);
      }
      if ((cores || []).length !== 6) fail(w, `${(cores || []).length} Core rows with a Play Along button, want 6`);
      stats.songListCore = (stats.songListCore || 0) + ok;
      for (const [k, want] of [['journey', 'tabs/'], ['original', 'youtube']]) {
        const r = await run(`song-list:${k}:` + w, `(() => { window.__opened = []; window.__wo = window.__wo || window.open; window.open = u => { window.__opened.push(String(u)); return null; };
          const b = document.querySelector('#songs-screen tr.sh-core-song .sh-ver-link[onclick$="${k}\\')"]'); if (b) b.click(); const o = window.__opened.slice(); window.open = window.__wo; return { found: !!b, opened: o }; })()`, 600);
        if (!r || !r.found || r.opened.length !== 1 || !r.opened[0].includes(want)) fail(w, `a Core row's ${k} link opened ${JSON.stringify(r)}`);
        else stats.songListLinks = (stats.songListLinks || 0) + 1;
        await run(`song-list:${k}-back:` + w, toSongs, 1200);
      }
      /* Show, the column heads and the language buttons: each pressed, it is the one shown pressed and the rows are
         drawn again; the defaults last. */
      for (const [fn, k] of [['songsLibSetShow', 'core'], ['songsLibSetShow', 'all'], ['songsLibSetSort', 'artist'], ['songsLibSetSort', 'genre'], ['songsLibSetSort', 'level'], ['songsLibSetSort', 'added'], ['songsLibSetSort', 'chords'], ['songsLibSetLang', 'es'], ['songsLibSetLang', 'en'], ['songsLibSetLang', 'all'], ['songsLibSetSort', 'title']]) {
        const r = await run(`song-list:${fn}-${k}:` + w, `(() => { const b = [...document.querySelectorAll('#songs-screen .sh-lib-slot button[onclick^="songsLibSet"]')].find(x => (x.getAttribute('onclick') || '') === ${JSON.stringify(`${fn}("${k}")`)});
          if (!b) return { missing: true }; b.click(); return ${state}; })()`, 300);
        if (!r || r.missing) { fail(w, `no ${fn}("${k}") button on the song list`); continue; }
        // Play Along keeps every row since 2026-12-14: no row without a card is left on the list.
        const rowsOk = k === 'core' ? r.n === 6 && r.core === 6 : k === 'play' ? r.n === r.plays && r.n === s0.n : r.n > 0;
        if (!r.pressed.includes(`${fn}("${k}")`) || r.pressed.length !== 3 || !rowsOk) fail(w, `${fn}("${k}"): ${JSON.stringify({ pressed: r.pressed, n: r.n, core: r.core, plays: r.plays })}`);
        else stats.songLibSorts = (stats.songLibSorts || 0) + 1;
      }
      /* The Genre drop-down (2026-12-13): Soul picked keeps only soul rows (Reggae until 2026-12-14, when its songs, all
         video-only, left the list); All genres brings every row back. */
      const g1 = await run('song-list:genre-soul:' + w, `(() => { const sel = document.querySelector('#songs-screen .sh-genre-sel'); if (!sel) return null; sel.value = 'soul'; sel.dispatchEvent(new Event('change', { bubbles: true })); return ${state}; })()`, 300);
      if (!g1 || g1.genre !== 'soul' || g1.n < 2 || g1.genres.length !== 1) fail(w, `Genre: Soul should keep only the soul songs: ${JSON.stringify(g1 && { genre: g1.genre, n: g1.n, genres: g1.genres })}`);
      const g2 = await run('song-list:genre-all:' + w, `(() => { const sel = document.querySelector('#songs-screen .sh-genre-sel'); sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true })); return ${state}; })()`, 300);
      if (!g2 || g2.genre !== 'all' || g2.n !== s0.n) fail(w, `Genre: All genres should bring back all ${s0.n} rows: ${JSON.stringify(g2 && { genre: g2.genre, n: g2.n })}`);
      else stats.songListGenre = (stats.songListGenre || 0) + 1;
      /* FAVORITES (2026-12-13): a real click on the first row's star, My favorites, the star clicked off, All songs. */
      if (s0.stars !== s0.n || s0.starsOn !== 0) fail(w, `want one star per row (${s0.n}), none pressed: ${JSON.stringify({ stars: s0.stars, on: s0.starsOn })}`);
      const f1 = await run('song-list:fav-star:' + w, `(() => { const b = document.querySelector('#songs-screen tr.sh-lib-song .sh-fav-btn'); if (!b) return null; const t = b.closest('tr').querySelector('.sh-lib-title').textContent; b.click(); return Object.assign(${state}, { starred: t }); })()`, 300);
      if (!f1 || f1.starsOn !== 1 || f1.favs !== (lang === 'es' ? '1 favorita' : '1 favorite')) fail(w, `a click on the first row's star should press it and the strip say one favorite: ${JSON.stringify(f1 && { on: f1.starsOn, favs: f1.favs })}`);
      const f2 = await run('song-list:fav-show:' + w, `(() => { const b = [...document.querySelectorAll('#songs-screen .sh-lib-slot button[onclick^="songsLibSet"]')].find(x => x.getAttribute('onclick') === 'songsLibSetShow("fav")'); if (!b) return { missing: true }; b.click(); return ${state}; })()`, 300);
      if (!f2 || f2.missing || f2.n !== 1 || !f1 || f2.titles[0] !== f1.starred || !f2.pressed.includes('songsLibSetShow("fav")') || f2.pressed.length !== 3 || f2.starsOn !== 1)
        fail(w, `My favorites should keep the starred row alone and be shown pressed: ${JSON.stringify(f2 && { missing: f2.missing, n: f2.n, titles: f2.titles, pressed: f2.pressed })}`);
      const f3 = await run('song-list:fav-off:' + w, `(() => { const b = document.querySelector('#songs-screen tr.sh-lib-song .sh-fav-btn[aria-pressed="true"]'); if (!b) return null; b.focus(); b.click(); return ${state}; })()`, 300);
      if (!f3 || f3.n !== 0 || !f3.none || f3.starsOn !== 0 || f3.focusOn !== 'songsLibSetShow("fav")') fail(w, `the star clicked off under My favorites should take the row away, show the "no favorites yet" line and put the focus on My favorites: ${JSON.stringify(f3 && { n: f3.n, none: f3.none, focus: f3.focusOn })}`);
      const f4 = await run('song-list:fav-all:' + w, `(() => { songsLibSetShow('all'); return ${state}; })()`, 300);
      if (!f4 || f4.n !== s0.n || f4.starsOn !== 0) fail(w, `All songs should bring back all ${s0.n} rows with no star pressed: ${JSON.stringify(f4 && { n: f4.n, on: f4.starsOn })}`);
      if (f1 && f2 && f3 && f4 && f1.starsOn === 1 && f2.n === 1 && f3.n === 0 && f4.n === s0.n) stats.songListFav = (stats.songListFav || 0) + 1;
      const lib = await run('song-list:lib:' + w, `[...document.querySelectorAll('#songs-screen [onclick*="songsLibraryOpen("]')].map(b => (/songsLibraryOpen\\("([^"]+)"\\)/.exec(b.getAttribute('onclick')) || [])[1] || '')`, 10);
      if (!lib || !lib.length) fail(w, 'no library button (songsLibraryOpen) on the Songs page');
      for (const id of lib || []) {
        if (!id) { fail(w, 'a library button whose song id cannot be read from its onclick'); continue; }
        await run(`song-list:lib-${id}:` + w, `(() => { const b = [...document.querySelectorAll('#songs-screen [onclick*="songsLibraryOpen("]')].find(x => x.getAttribute('onclick').includes(${JSON.stringify(JSON.stringify(id))})); if (b) b.click(); return !!b; })()`, 1200);
        const r = await run(`song-list:lib-after-${id}:` + w, `({ id: (document.querySelector('.ca-card[open]') || { dataset: {} }).dataset.id || null, hash: location.hash })`, 10);
        if (!r || r.id !== id || r.hash !== '#class-activities/' + id) fail(w, `the library button for ${id} opened ${JSON.stringify(r)}`);
        else stats.songLibBtns = (stats.songLibBtns || 0) + 1;
        await run(`song-list:lib-fs-${id}:` + w, `((document.fullscreenElement && document.exitFullscreen()), 1)`, 300);
        await run(`song-list:lib-back-${id}:` + w, toSongs, 1500);
      }
    }
    /* A reload opens on the defaults again (nothing is stored). */
    await run('song-list:before-reload', `(goExploreHash('songs'), songsLibSetShow('core'), songsLibSetSort('artist'), songsLibSetGenre('regional'), songsFindSet('luna'), songsFavToggle('luna'), 1)`, 600);
    await page.send('Page.navigate', { url: `${base}/index.html?songlist=reload#songs` });
    await sleep(3500); await pageLoaded(page); await run('song-list:devBypass', 'devBypass()', 3500);
    await run('song-list:after-reload-open', toSongs, 1800);
    const s3 = await run('song-list:after-reload', state, 10);
    if (!defaultsOk(s3)) fail('reload', `after a reload the list should be back on its defaults (no star pressed): ${JSON.stringify(s3 && { find: s3.find, genre: s3.genre, pressed: s3.pressed, starsOn: s3.starsOn })}`);
    else stats.songListReload = 1;
    await run('song-list:en', "setLang('en')", 500);
  } finally { await page.send('Emulation.clearDeviceMetricsOverride'); }
}

/* An open activity fills the page (Jonathan, 2026-11-10). checks.mjs 1cr runs
   caSyncSolo / caSyncTopbar against stubs; this is the real page at 1366x657,
   in each language: a Focus card and a practice card open with the header and
   the left menu off screen and no full screen; each of the bar's three tool
   buttons (Tuner, Timer, Metro; Record was removed 2026-11-14) opens its own popup fully on screen and on top (and a second press
   closes it); the bar is one row; "All activities" brings the header and the
   menu back; a reload on #class-activities/<id> opens the card folded. A
   checkout without the bar's tools (the baseline) skips it. */
async function foldWalk(page, run, events, stats, base) {
  const ids = await run('fold:list', `typeof caBarTool === 'function' ? [(CLASS_ACTIVITIES.find(a => a.view === 'focus' && !a.teacherOnly && !(a.paths && a.paths.length)) || {}).id, (CLASS_ACTIVITIES.find(a => a.view === 'card' && !a.teacherOnly) || {}).id].filter(Boolean) : []`, 10);
  if (!ids || !ids.length) return;
  const fail = (w, text) => events.push({ step: 'fold:' + w, kind: 'fold', text });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const state = `(() => { const shown = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
    const bar = document.getElementById('ca-bar-open');
    return { fold: document.body.classList.contains('ca-fold'), full: document.body.classList.contains('ca-full'), header: shown(document.querySelector('.header')), rail: shown(document.querySelector('.rail')),
      open: !!document.querySelector('.ca-card[open]'), rows: bar && !bar.hidden && typeof caBarRows === 'function' ? caBarRows(bar) : 0, tools: document.querySelectorAll('#ca-bar-open .ca-bar-tool').length, hash: location.hash }; })()`;
  const popup = (w) => `(() => { const p = document.getElementById('${w}-popup'); const r = p.getBoundingClientRect(); const b = document.querySelector('#ca-bar-open .ca-bar-tool[data-tool="${w}"]');
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2));
    return { open: p.classList.contains('open'), vis: getComputedStyle(p).visibility, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, onTop: !!top && p.contains(top), expanded: b && b.getAttribute('aria-expanded') }; })()`;
  for (const lang of LANGS) {
    await run('fold:' + lang, `setLang('${lang}')`, 600);
    await run('fold:open-ca:' + lang, 'openClassActivitiesScreen()', 600);
    for (const id of ids) {
      const w = `${id} ${lang}`;
      await run('fold:focus:' + w, `caFocusActivity('${id}')`, 700);
      const s = await run('fold:state:' + w, state, 10);
      if (!s || !s.open) { fail(w, 'the card did not open'); continue; }
      if (!s.fold || s.full || s.header || s.rail) fail(w, `a card open in the normal window should fold the header and the menu away: ${JSON.stringify(s)}`);
      if (s.rows !== 1) fail(w, `the bar is ${s.rows} rows at 1366x657, want 1`);
      if (s.tools !== 3) fail(w, `the bar has ${s.tools} tool buttons, want 3`);
      for (const tool of ['tuner', 'timer', 'metro']) {
        await run(`fold:press-${tool}:` + w, `document.querySelector('#ca-bar-open .ca-bar-tool[data-tool="${tool}"]').click()`, 400);
        const p = await run(`fold:popup-${tool}:` + w, popup(tool), 10);
        if (!p || !p.open || p.vis !== 'visible' || !p.onTop || p.r[0] < 0 || p.r[1] < 0 || p.r[2] > p.vw || p.r[3] > p.vh || p.r[2] - p.r[0] < 100) fail(w, `the ${tool} button's popup is not fully on screen and on top: ${JSON.stringify(p)}`);
        if (p && p.expanded !== 'true') fail(w, `the ${tool} button's aria-expanded is ${p.expanded} with its popup open`);
        await run(`fold:close-${tool}:` + w, `document.querySelector('#ca-bar-open .ca-bar-tool[data-tool="${tool}"]').click()`, 300);
        const q = await run(`fold:closed-${tool}:` + w, popup(tool), 10);
        if (!q || q.open || q.expanded !== 'false') fail(w, `a second press did not close the ${tool} popup: ${JSON.stringify(q)}`);
      }
      await run('fold:back:' + w, `document.querySelector('#ca-bar-open .ca-bar-back').click()`, 600);
      const b = await run('fold:after-back:' + w, state, 10);
      if (!b || b.fold || !b.header || !b.rail || b.open) fail(w, `"All activities" did not bring the header and the menu back: ${JSON.stringify(b)}`);
      stats.foldCards = (stats.foldCards || 0) + 1;
    }
  }
  await run('fold:en', "setLang('en')", 600);
  // A reload on the card's own link reopens it folded, in the normal window.
  await page.send('Page.navigate', { url: `${base}/index.html#class-activities/${ids[0]}` });
  await sleep(3500); await pageLoaded(page);
  await run('fold:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'fold:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  const r = await run('fold:after-reload', state, 10);
  if (!r || !r.open || !r.fold || r.full || r.header || r.rail) fail('reload', `a reload on #class-activities/${ids[0]} should open the card folded, not full screen: ${JSON.stringify(r)}`);
  else stats.foldReload = 1;
  await run('fold:done', `(caCloseOpen(), 1)`, 300);
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* The page fills a big screen (site-fill.js, 2026-11-13). checks.mjs 1df runs the factor in a stub window; this is the
   real page in a 2560x1300 window (the classroom display at 150% Windows scaling): the In class list with the header
   across the whole window, then an open activity, with the content column more than 1,400 px wide on screen (it is
   1,000 px at 1x: the page is the Chromebook layout enlarged by about 1.874). Then back to 1366x657, where the factor is
   1 and the column is 1,000 px again. A checkout without site-fill.js (the baseline) skips it. */
async function fillWalk(page, run, events, stats) {
  if (!(await run('fill:has', `typeof siteFill === 'function' && typeof siteFillScale === 'function'`, 10))) return;
  const fail = (w, text) => events.push({ step: 'fill:' + w, kind: 'fill', text });
  const metrics = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  /* On-screen sizes: getBoundingClientRect reads page pixels while the fill is on (site-fill.js), so times the factor. */
  const measure = `(() => { const s = siteFill(), hdr = document.querySelector('.header').getBoundingClientRect(), main = document.querySelector('.app-layout .main').getBoundingClientRect();
    return { s, hdrLeft: hdr.left * s, hdrW: hdr.width * s, hdrShown: getComputedStyle(document.querySelector('.header')).visibility === 'visible', mainW: main.width * s,
      open: !!document.querySelector('.ca-card[open]'), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`;
  await metrics(2560, 1300); await sleep(600);
  await run('fill:en', `setLang('en')`, 400);
  await run('fill:list', `(document.querySelectorAll('.ca-card[open]').forEach(c => { c.open = false; }), goExploreHash('class-activities'), 1)`, 900);
  const a = await run('fill:list-measure', measure, 10);
  if (!a) fail('list', 'could not measure the In class list');
  else {
    if (Math.abs(a.s - 2560 / 1366) > 0.001) fail('list', `the factor at 2560x1300 is ${a.s}, want about 1.874`);
    if (!a.hdrShown || Math.abs(a.hdrLeft) > 1 || Math.abs(a.hdrW - 2560) > 1) fail('list', `the header should span the 2560 px window: left ${a.hdrLeft}, width ${a.hdrW}`);
    if (!(a.mainW > 1400)) fail('list', `the content column is ${Math.round(a.mainW)} px wide on screen, want more than 1,400`);
    if (a.over > 0) fail('list', `the page scrolls sideways by ${a.over}px`);
  }
  const id = await run('fill:pick', `(CLASS_ACTIVITIES.find(x => x.view === 'focus' && !x.teacherOnly && !(x.paths && x.paths.length)) || {}).id || null`, 10);
  if (id) {
    await run('fill:open', `caFocusActivity(${JSON.stringify(id)})`, 900);
    const b = await run('fill:open-measure', measure, 10);
    if (!b || !b.open) fail('open', `activity ${id} did not open`);
    else {
      if (!(b.mainW > 1400)) fail('open', `with ${id} open the content column is ${Math.round(b.mainW)} px wide on screen, want more than 1,400`);
      if (b.over > 0) fail('open', `with ${id} open the page scrolls sideways by ${b.over}px`);
    }
    await run('fill:close', `(caCloseOpen(), 1)`, 400);
  }
  await metrics(1366, 657); await sleep(600);
  const c = await run('fill:back-measure', measure, 10);
  if (!c || c.s !== 1 || Math.abs(c.mainW - 1000) > 1) fail('1366', `back at 1366x657 the factor should be 1 and the column 1,000 px: ${JSON.stringify(c)}`);
  else stats.fillViews = 3;
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* A lyric sheet keeps the line being played in view, full screen or not (2026-11-16, ca-45, now ca-33's Lyrics view: "does not scroll
   properly in full-screen mode"). Full screen zooms .main (--ca-zoom) and pcFollow measured in zoomed pixels but
   scrolled in the box's own, so every follow went 1.37x too far. For every sheet card, at 1366x657 (full screen:
   the real button, then the Chromebook's 1366x768) and 2560x1300 (the fill), normal and full screen: from the top,
   the sheet's last chord line; from the bottom, its middle one. "Every sheet card": a card's own sheet (ca-54) and every
   Lyrics/Chords view on a sheet in sheets/ (ca-29, ca-30, ca-33, ca-60; a private: sheet needs the sign-in's files). pcFollow(line, true) must leave the line where it
   aims (12 px under the sticky bars or 12 px above the bottom, within 2 px) unless the scroll hit an end. */
async function sheetFollowWalk(page, run, events, stats) {
  const ids = await run('sheet-follow:list', `CLASS_ACTIVITIES.filter(a => a.card && !a.teacherOnly && (a.card.sheet || (a.card.otherViews && a.card.otherViews.lyrics && /^sheets\\//.test(a.card.otherViews.lyrics.sheet || '')))).map(a => a.id)`, 10) || [];
  const fail = (w, text) => events.push({ step: 'sheet-follow:' + w, kind: 'sheet-follow', text });
  await page.send('Page.bringToFront').catch(() => {}); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  const metrics = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: Math.max(h, 768) });
  const probe = `(() => { const root = document.querySelector('.ca-card[open] .pc'), paper = root.querySelector('.pc-sheet-paper'), sh = paper._sheet, main = document.querySelector('.app-layout .main'); const sb = window.scrollBehavior; window.scrollBehavior = () => 'auto'; const out = [];
    try { for (const [idx, from] of [[sh.model.toks.length - 1, 0], [Math.floor(sh.model.toks.length / 2), 1e9]]) { main.scrollTop = from; const line = pcSheetMark(paper, idx, false); pcFollow(line, true);
      let top = main.getBoundingClientRect().top; const bottom = main.getBoundingClientRect().bottom; [document.querySelector('.ca-screen .page-topbar'), root.querySelector('.pc-sheet-bar')].forEach(el => { const r = el && el.offsetHeight && el.getBoundingClientRect(); if (r && r.top <= top + 1 && r.bottom > top) top = r.bottom; });
      const r = line.getBoundingClientRect(), off = Math.min(Math.abs(r.top - (top + 12)), Math.abs(r.bottom - (bottom - 12))), end = main.scrollTop < 1 || main.scrollTop > main.scrollHeight - main.clientHeight - 1;
      if (off > 2 && !end) out.push('chord ' + (idx + 1) + ' of ' + sh.model.toks.length + ': the line is ' + Math.round(off) + ' px from where the follow aims (line ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ', view ' + Math.round(top) + '-' + Math.round(bottom) + ', zoom ' + getComputedStyle(main).zoom + ')'); } }
    finally { window.scrollBehavior = sb; } return { full: !!document.fullscreenElement, bad: out }; })()`;
  for (const [w, h, fw, fh] of [[1366, 657, 1366, 768], [2560, 1300, 2560, 1300]]) {
    for (const id of ids) {
      await metrics(w, h); await sleep(400);
      await run(`sheet-follow:${id}:open`, `(() => { const a = CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}); if (a && !a.card.sheet) caCardViewModes[a.id] = 'lyrics'; return caFocusActivity(a.id); })()`, 300);
      /* The page's known, harmless ResizeObserver warning (app/boot.js only warns on it; the other walks drop it
         at their own opening step too): three lines here, one per sheet, were counted as error events (2026-11-16). */
      for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'sheet-follow:' + id + ':open' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
      for (let i = 0; i < 40 && !(await run(`sheet-follow:${id}:ready`, `!!(document.querySelector('.ca-card[open] .pc-sheet-paper') || {})._sheet`, 250)); i++);
      const a = await run(`sheet-follow:${id}:${w}`, probe, 10);
      if (!a) { fail(`${id}:${w}`, 'the sheet did not draw'); continue; }
      a.bad.forEach(t => fail(`${id}:${w}`, t));
      const b = await run(`sheet-follow:${id}:button`, `(() => { const r = document.querySelector('#ca-bar-open .ca-bar-full').getBoundingClientRect(), s = siteFill(); return { x: (r.left + r.width / 2) * s, y: (r.top + r.height / 2) * s }; })()`, 10);
      if (b) for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: 'left', clickCount: 1 });
      await sleep(500); await metrics(fw, fh); await sleep(1200);
      const c = await run(`sheet-follow:${id}:${w}-full`, probe, 10);
      if (!c || !c.full) fail(`${id}:${w}-full`, 'full screen did not open from the bar button');
      else { c.bad.forEach(t => fail(`${id}:${w}-full`, t)); stats.sheetFollow = (stats.sheetFollow || 0) + 1; }
      await run(`sheet-follow:${id}:exit`, `(document.fullscreenElement && document.exitFullscreen(), 1)`, 500);
      await run(`sheet-follow:${id}:close`, `(caCloseOpen(), 1)`, 300);
    }
  }
  /* WHEN, not only where (W16-1, 2026-11-16), and THE SHEET'S TOP (2026-11-17). The follow above is forced instant,
     so it cannot see a line that arrives late or a sheet that moves too often. Here the page's own pcFrame runs on its
     real requestAnimationFrame loop with REAL smooth scrolling (the reduce-motion jump is not used); only the audio
     element is fake, its clock running in real time. On the first two-column sheet card (sheetColumns not 1), at
     1366x657, at the speed the card opens on: the first 6 new lines and the first 2 column changes, each played from
     1 s before its first chord is heard (the clock jumps there with instant scrolling) to 0.7 s after. ONE LONG
     COLUMN (2026-11-17): the sheet is drawn as one column, so no new line may sit above the one before it (a jump
     back up), and a column change (the model's `col` changing on one page) is checked as a line down. For each:
     - at the first frame its first chord is heard, that chord name is fully on screen (under the sticky bars);
     - a new line one line DOWN (not a jump): its first chord name was fully on screen at least 200 ms before it is
       heard (it was the line below the one being played);
     - from the frame it is heard until 0.7 s after (or until 0.4 s before the next line), its chord name does not
       move on screen (no scroll ON the beat: the dot, lit in the same frame as "This bar", must not then ride up the
       screen; Jonathan, 2026-11-17, "the highlights are a few ms late": 6 to 9 frames of motion until then);
     - 0.7 s after it is heard, the line being played sits at the top (12 px under the sticky bars, within 3 px),
       or lower only where the scroll box is at its end. Before 2026-11-17 the follow only kept the line on screen,
       about 500 px down at 1366x657;
     - a new line one line down scrolls the sheet exactly once in that window (pcFollowScroll's scrollBy on the
       scroll box), not on every beat; the first new line after the start may take two (the start only brought its
       line on screen);
     - every frame, a lit line (with its lyric) that was on screen stays on screen, except in the last
       PC_SHEET_FOLLOW_AHEAD + 50 ms before the next line's first chord is heard (the next line goes to the top
       before its beat, and the line ending leaves the screen then; never before the dot is on its last chord). */
  await metrics(1366, 657); await sleep(400);
  const whenId = await run('sheet-follow:when:pick', `(() => { const ids = ${JSON.stringify(ids)}; return ids.find(id => { const a = CLASS_ACTIVITIES.find(x => x.id === id); return a && a.card.sheetColumns !== 1; }) || ids[0] || null; })()`, 10);
  if (whenId) {
    /* The two-column sheet is the card's power-chord one: a power-chord card opens on Full chords and its one-column
       full-chord sheet since 2026-12-11 (chordVersions.full), so the walk shows its Power chords, then lets go. */
    await run(`sheet-follow:when:${whenId}:power`, `(caChordModes[${JSON.stringify(whenId)}] = 'power', 1)`, 10);
    await run(`sheet-follow:when:${whenId}:open`, `caFocusActivity(${JSON.stringify(whenId)})`, 300);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === `sheet-follow:when:${whenId}:open` && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    for (let i = 0; i < 40 && !(await run(`sheet-follow:when:${whenId}:ready`, `!!(document.querySelector('.ca-card[open] .pc-sheet-paper') || {})._sheet`, 250)); i++);
    const when = await run(`sheet-follow:when:${whenId}`, `(async () => {
      const frame = () => new Promise(r => requestAnimationFrame(r));
      const root = document.querySelector('.ca-card[open] .pc'), paper = root.querySelector('.pc-sheet-paper'), sh = paper && paper._sheet;
      if (!sh || !sh.ok) return { fatal: 'the sheet did not draw' };
      if (scrollBehavior() !== 'smooth') return { fatal: 'scrollBehavior() is not smooth in this browser' };
      if (pcState) pcStop();
      const rate = pcRate(root), L = pcLayout(pcActivity(root)), win = pcWindow(L, root.dataset.slow === '1'), lat = snipLatency(), bpb = L.tr.beatsPerBar, toks = sh.model.toks;
      const leaveAhead = typeof PC_SHEET_FOLLOW_AHEAD === 'number' ? PC_SHEET_FOLLOW_AHEAD : 0;
      const heard = new Array(toks.length).fill(null);
      L.sections.forEach((S, si) => { for (let rep = 0; rep < S.reps; rep++) S.notes.forEach((n, ni) => { const i = sh.map.tok[si][rep][ni]; if (i == null || heard[i] != null) return;
        heard[i] = snipTimeAtBars(win, S.fromBar - L.firstBar + rep * S.bars + (ni ? S.beatEnds[ni - 1] : 0) / bpb) + lat * rate; }); });
      const firsts = []; for (let i = 1; i < toks.length; i++) if (heard[i] != null && toks[i].y0 !== toks[i - 1].y0) firsts.push(i);
      const jumps = firsts.filter(i => toks[i].y0 < toks[i - 1].y0);
      const colChanges = firsts.filter(i => toks[i].col != null && toks[i - 1].col != null && toks[i].page === toks[i - 1].page && toks[i].col !== toks[i - 1].col);
      const bad = jumps.map(i => 'chord ' + (i + 1) + ' (' + toks[i].name + '): its line is drawn above the line before it (the top of the next column): the sheet should read as one long column');
      const pick = [...new Set([...firsts.slice(0, 6), ...jumps.slice(0, 2), ...colChanges.slice(0, 2)])].sort((a, b) => a - b);
      const nextFirst = i => firsts.find(f => f > i);
      let box = paper.parentElement; while (box && box !== document.body) { const oy = getComputedStyle(box).overflowY; if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight) break; box = box.parentElement; }
      const view = () => { const br = box.getBoundingClientRect(); let top = br.top; [document.querySelector('.ca-screen .page-topbar'), root.querySelector('.pc-sheet-bar')].forEach(el => { const q = el && el.offsetHeight && getComputedStyle(el).position === 'sticky' && el.getBoundingClientRect(); if (q && q.top <= top + 1 && q.bottom > top) top = q.bottom; }); return { top, bottom: br.bottom }; };
      const inView = (r, v) => r.top >= v.top - 0.5 && r.bottom <= v.bottom + 0.5;
      const hits = root.querySelectorAll('.pc-sheet-hit');
      const fake = { _base: 0, _p0: performance.now(), paused: false, ended: false, seeking: false, playbackRate: rate, src: '', play() { return Promise.resolve(); }, pause() {},
        get currentTime() { return this._base + (performance.now() - this._p0) / 1000 * rate; }, set currentTime(v) { this._base = v; this._p0 = performance.now(); } };
      const metro = root.dataset.metro; root.dataset.metro = '';
      const st = { root, L, audio: fake, win, loopFrom: 0, fromRep: 0, wholeSong: true, sheet: true, raf: 0, timers: [], lastBeat: -1, counting: false, si: -1, seq: -1, rep: -1, beat: -1, key: '', row: null, sheetLine: null, stripKey: null, loopSi: -1, laps: 0, passFrom: 0, build: null };
      const sb = window.scrollBehavior; let checked = 0, frames = 0, jumping = false, scrolls = 0, tops = 0;
      const ownBy = box.scrollBy; box.scrollBy = function () { if (!jumping) scrolls++; return Element.prototype.scrollBy.apply(this, arguments); };
      pcState = st; pcSheetStarted(st); st.raf = requestAnimationFrame(pcFrame);
      try {
        for (const i of pick) {
          const isJump = jumps.includes(i), isFirst = i === firsts[0];
          window.scrollBehavior = () => 'auto'; jumping = true;
          fake.currentTime = Math.max(snipTimeAtBars(win, 0), heard[i] - 1.0 * rate);
          for (let k = 0; k < 4; k++) await frame();
          window.scrollBehavior = sb; jumping = false; scrolls = 0;
          const seen = new Set(); let onFrom = null, late = null, judged = false, y0 = null, moved = 0;
          const settle = heard[i] + 0.7 * rate, nf = nextFirst(i), quiet = nf == null || heard[nf] > settle + 0.05 * rate;
          const stillTo = Math.min(settle, nf == null ? Infinity : heard[nf] - 0.4 * rate);
          while (true) {
            await frame(); frames++;
            if (pcState !== st) return { fatal: 'the player stopped' };
            const ct = fake.currentTime, v = view(), now = performance.now();
            const litIdx = st.si >= 0 ? sh.map.tok[st.si][st.rep][st.seq - L.sections[st.si].seqOff] : -1, line = paper.querySelector('.pc-sheet-line');
            if (line && litIdx >= 0) { const on = inView(line.getBoundingClientRect(), v), toGo = (heard[i] - ct) / rate * 1000; if (on) seen.add(litIdx); else if (seen.has(litIdx)) { if (!(toGo >= 0 && toGo <= leaveAhead * 1000 + 50)) bad.push('chord ' + (litIdx + 1) + ' (' + toks[litIdx].name + ') is being played and its line was scrolled off screen ' + Math.round(toGo) + ' ms before chord ' + (i + 1) + ' is heard'); seen.delete(litIdx); } }
            if (ct < heard[i]) { if (inView(hits[i].getBoundingClientRect(), v)) { if (onFrom == null) onFrom = now; } else onFrom = null; continue; }
            if (!judged) {
              judged = true; checked++; const hReal = now - (ct - heard[i]) / rate * 1000;
              if (!isJump && (onFrom == null || hReal - onFrom < 200)) bad.push('chord ' + (i + 1) + ' (' + toks[i].name + '), the first on a new line one line down, was on screen only ' + (onFrom == null ? 'from after' : Math.round(hReal - onFrom) + ' ms before') + ' it is heard; want at least 200 ms (it is the line below the one being played)');
              late = inView(hits[i].getBoundingClientRect(), v) ? 0 : hReal;
              y0 = hits[i].getBoundingClientRect().top;
            }
            if (!late && y0 != null && ct < stillTo) moved = Math.max(moved, Math.abs(hits[i].getBoundingClientRect().top - y0));
            if (late) { if (inView(hits[i].getBoundingClientRect(), v)) { bad.push('chord ' + (i + 1) + ' (' + toks[i].name + '), the first on its line' + (isJump ? ' (a jump up to the next column)' : '') + ', is not on screen when it is heard: it arrives ' + Math.round(now - late) + ' ms after'); late = 0; }
              else if (now - late > 1500) { bad.push('chord ' + (i + 1) + ' (' + toks[i].name + ') never came on screen'); break; } }
            if (ct >= settle) {
              if (moved > 0.5) bad.push('chord ' + (i + 1) + ' (' + toks[i].name + ')' + (isJump ? ', a jump up to the next column' : '') + ': its chord name moved ' + Math.round(moved) + ' px on screen after it was heard (the sheet scrolled on the beat, so the dot lands after "This bar" lights)');
              if (quiet && line) {
                // The line being played at the top, 12 px under the sticky bars, or lower only where the scroll box is at its end.
                const want = 12;
                const r = line.getBoundingClientRect(), off = r.top - v.top, end = box.scrollTop >= box.scrollHeight - box.clientHeight - 1;
                if (end ? off < want - 3 : Math.abs(off - want) > 3) bad.push('chord ' + (i + 1) + ' (' + toks[i].name + ')' + (isJump ? ', a jump up to the next column' : '') + ': 0.7 s after it is heard its line is ' + Math.round(off) + ' px under the sticky bars; want ' + Math.round(want) + (end ? ', or lower at the end of the scroll' : ''));
                else tops++;
              }
              if (!isJump && !isFirst && scrolls !== 1) bad.push('chord ' + (i + 1) + ' (' + toks[i].name + '), a new line one line down: the sheet scrolled ' + scrolls + ' times from 1 s before it is heard to 0.7 s after; want once');
              break;
            }
          }
        }
      } finally { window.scrollBehavior = sb; box.scrollBy = ownBy; pcStop(); root.dataset.metro = metro; }
      return { checked, of: pick.length, jumps: pick.filter(i => jumps.includes(i)).length, cols: pick.filter(i => colChanges.includes(i)).length, frames, tops, bad };
    })()`, 10);
    if (!when || when.fatal) fail(`when:${whenId}`, `the timed follow did not run: ${when ? when.fatal : 'no answer'}`);
    else {
      when.bad.forEach(t => fail(`when:${whenId}`, t));
      if (when.checked !== when.of || when.of < 6) fail(`when:${whenId}`, `checked ${when.checked} of ${when.of} new lines (want at least 6, all checked)`);
      else if (!when.cols && !when.jumps) fail(`when:${whenId}`, 'no column change was found to check (a two-column sheet with no right column read, or the model lost its col)');
      else if (!when.bad.length) stats.sheetWhen = `${whenId}: ${when.checked} new lines (${when.cols} column change${when.cols === 1 ? "" : "s"}, read as one column) on screen when heard, ${when.tops} at the top 0.7 s after`;
    }
    await run(`sheet-follow:when:${whenId}:close`, `(caCloseOpen(), delete caChordModes[${JSON.stringify(whenId)}], 1)`, 300);
  }
  await page.send('Emulation.clearDeviceMetricsOverride');
}

/* Back out of a full-screen play-along (Friday check 2026-11-23). A play-along opened by a tap goes full screen
   (caSongFullscreen); the browser's Back used to leave the page in full screen with no Exit button. REAL full screen
   (no stub): each tap is a real mouse click through the DevTools protocol, which Chrome takes as a user gesture, as
   sheetFollowWalk's Full screen button. At 1366x657, from the Songs page each time (so Back has a page to go to),
   the three ways a student opens a play-along by a tap: the Songs page's Play Along button, a card on the In class
   list, and a pin in the Keep practicing row (a pin is set for the walk and taken off after). Each: full screen
   after the tap, the card open on '#class-activities/<id>'; then history.back(): the Songs page, full screen OFF.
   After the Songs path, history.forward() reopens the card in the normal window (no tap, no full screen) with no
   error. checks.mjs 1cr2 runs the same rule in Node, with the routing gap. A checkout without caSongFullscreen (the
   baseline) skips it. */
async function fullscreenBackWalk(page, run, events, stats) {
  if (!(await run('fs-back:has', `typeof caSongFullscreen === 'function' && typeof caOpenPin === 'function'`, 10))) return;
  const fail = (w, text) => events.push({ step: 'fs-back:' + w, kind: 'fs-back', text });
  await page.send('Page.bringToFront').catch(() => {}); await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false, screenWidth: 1366, screenHeight: 768 });
  const state = `({ full: !!document.fullscreenElement, hash: location.hash, open: (document.querySelector('.ca-card[open]') || { dataset: {} }).dataset.id || null,
    songs: !document.getElementById('songs-screen').hidden, ca: !document.getElementById('class-activities-screen').hidden })`;
  // A real click on the element `sel` (a JS expression) picks: scrolled into view, its centre in window pixels.
  const tap = async (name, sel) => {
    const p = await run(`fs-back:${name}:where`, `(() => { const el = ${sel}; if (!el) return null; el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect(), s = typeof siteFill === 'function' ? siteFill() : 1; return { x: (r.left + r.width / 2) * s, y: (r.top + r.height / 2) * s, id: el.dataset.id || (el.closest('[data-id]') || { dataset: {} }).dataset.id || null }; })()`, 400);
    if (!p) return null;
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(1500);
    return p;
  };
  const leave = async () => { await run('fs-back:reset', `((document.fullscreenElement && document.exitFullscreen()), caCloseOpen(), goExploreHash('songs'), 1)`, 1500); };
  const isCard = `(c => { const a = CLASS_ACTIVITIES.find(x => x.id === c.dataset.id); return caIsCard(a) && c.getClientRects().length > 0; })`;
  const paths = [
    ['songs', null, `document.querySelector('#songs-screen tr.sh-core-song .sh-lib-play')`],
    ['in-class', `goExploreHash('class-activities')`, `([...document.querySelectorAll('#class-activities-body .ca-card:not([open])')].find(${isCard}) || { querySelector: () => null }).querySelector(':scope > summary')`],
    ['pin', `(() => { const a = CLASS_ACTIVITIES.find(x => caIsCard(x) && !x.teacherOnly && caIsVisible(x)) || CLASS_ACTIVITIES.find(x => caIsCard(x) && !x.teacherOnly);
      window.__fsPins = activityPins; activityPins = [a.id]; goExploreHash('class-activities'); renderClassActivities(); return a.id; })()`, `document.querySelector('#class-activities-body .ca-pin')`],
  ];
  let held = 0;
  try {
    for (const [w, prep, sel] of paths) {
      await leave();
      if (prep) await run(`fs-back:${w}:prep`, prep, 1200);
      const p = await tap(w, sel);
      if (!p) { fail(w, `nothing to tap (${sel.slice(0, 80)})`); continue; }
      const a = await run(`fs-back:${w}:after-tap`, state, 10);
      if (!a || !a.full || !a.open || !/^#class-activities\//.test(a.hash)) { fail(w, `the tap should open a play-along card in full screen: ${JSON.stringify(a)}`); continue; }
      await run(`fs-back:${w}:back`, 'history.back()', 1800);
      const b = await run(`fs-back:${w}:after-back`, state, 10);
      if (!b || b.full || b.hash !== '#songs' || !b.songs) { fail(w, `Back from ${a.hash} should land on the Songs page in the normal window: ${JSON.stringify(b)}`); continue; }
      if (w === 'songs') {
        await run(`fs-back:${w}:forward`, 'history.forward()', 1800);
        const f = await run(`fs-back:${w}:after-forward`, state, 10);
        if (!f || f.full || f.hash !== a.hash || f.open !== a.open) { fail(w, `Forward should reopen ${a.hash} in the normal window: ${JSON.stringify(f)}`); continue; }
      }
      held++;
    }
  } finally {
    await run('fs-back:unpin', `((window.__fsPins !== undefined && (activityPins = window.__fsPins, delete window.__fsPins)), (document.fullscreenElement && document.exitFullscreen()), caCloseOpen(), renderClassActivities(), 1)`, 500);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
  /* The page's known, harmless ResizeObserver warning (app/boot.js only warns on it; the other walks drop it at their
     own opening step too). On GitHub's Linux Chrome the scroll-into-view of each path's first tap raised it once
     (the activities job on 93b6a7a5, 2026-11-23); Windows never shows it. Only that warning, only at these steps. */
  for (let i = events.length - 1; i >= 0; i--) if (/^fs-back:[a-z-]+:where$/.test(events[i].step) && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  stats.fsBack = `${held} of ${paths.length}`;
}

/* The song help pop-up (app/songhelp.js, 2026-11-25): what a song that does not load shows. In a real browser at
   1366x657, in each language and both states ('full' and 'unknown', opened directly: no real failing network), the
   pop-up fits with no scrolling, focus starts on its ✕, Escape closes it. A first failure through the real entry
   (songLoadFailed, as an <audio> error calls it) opens it; after a close, a failure shows the toast with a Help button, and a real click on Help opens the pop-up again. Then a real click on
   "Clear saved songs and reload": the page reloads, the two audio caches are gone, a cache of another name and a
   localStorage key are still there. A checkout without the pop-up skips it. */
/* QUICK SONGS (app/quicksongs.js, 2026-12-09): a chord sheet typed as text, with its recording. The dev bypass has
   no Firestore, so the walk gives the page a stub holding two made-up quick songs (no recording; a recording with
   `times`) and lets the page's own builtSongsSync() merge them; the recording's "loaded copy" (sfUrls) is this
   server's silent stand-in (serve(), smokeSilenceWav), as for the private song files, so nothing is downloaded. Opened from the Songs page (songsLibraryOpen), at
   1366x657, in each language: no bar without a recording; with one, the bar on screen, Normal pressed alone (the
   pinned default, checks.mjs 1em); real clicks on Slowest, Play, the slider, Back 10 s, a chord name (it plays from
   that chord, marked) and Pause; the page never scrolls sideways. Then a reload: opened again it is back on Normal,
   at 0:00, nothing playing (nothing is remembered). A last reload leaves the next walk a page with no stub. A checkout
   without app/quicksongs.js (the baseline) skips it. */
async function quickSongWalk(page, run, events, stats, base) {
  if (!(await run('qs:has', `typeof qsViewHtml === 'function' && typeof builtSongsSync === 'function'`, 10))) return;
  let fails = 0;
  const fail = (w, text) => { fails++; events.push({ step: 'quick-song:' + w, kind: 'quick-song', text }); };
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const TIMED = 'sb-smokeqstime1', NOREC = 'sb-smokeqsnone1', AID = 'smoke-quick-take-0123456789';
  const TEXT = '# Made-Up Smoke Song\n[Verse]\nG       C       D\nmade up words for the smoke walk\nEm      C       G\nmore made up words here';
  const install = `(async () => {
    const store = new Map(), snap = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => JSON.parse(JSON.stringify(store.get(p))) });
    const ref = p => ({ path: p, id: p.split('/').pop(), get: async () => snap(p), set: async () => {}, update: async () => {}, collection: n => ({ doc: id => ref(p + '/' + n + '/' + id) }) });
    const fdb = { collection: n => ({ doc: id => ref(n + '/' + id) }) };
    const doc = (title, audio, song) => ({ v: 1, title, artist: 'Smoke Test', audio, song, savedAt: new Date(0).toISOString() });
    store.set('builtSongs/${NOREC}', doc('Made-Up Sheet Only', { id: 'no-recording', bytes: 1, sha256: '0'.repeat(64), durationSec: 1, centsOff: 0 }, { kind: 'sheet', text: ${JSON.stringify(TEXT)} }));
    store.set('builtSongs/${TIMED}', doc('Made-Up Timed Song', { id: '${AID}', bytes: 4000, sha256: 'a'.repeat(64), durationSec: 60, centsOff: 0 }, { kind: 'sheet', text: ${JSON.stringify(TEXT)}, times: [1, 5, 9, 13, 17, 21] }));
    store.set('builtSongsMeta/list', { songs: { '${NOREC}': 1, '${TIMED}': 1 }, updatedAt: new Date(0).toISOString() });
    db = fdb; ensureDb = async () => fdb;
    await builtSongsSync();
    sfUrls.set('${AID}', '/__smoke/silence-61.wav');
    return CLASS_ACTIVITIES.filter(a => a.view === 'quick').map(a => a.id).sort().join();
  })()`;
  const root = id => `document.querySelector('.qs[data-id="${id}"]')`;
  const open = async (name, id) => { await run(`qs:${name}:open`, `(songsLibraryOpen('${id}'), 1)`, 900); return run(`qs:${name}:shown`, `!!(${root(id)} && ${root(id)}.getClientRects().length)`, 10); };
  const click = async (name, sel) => {
    const p = await run(`qs:${name}:where`, `(() => { const el = ${sel}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(), s = typeof siteFill === 'function' ? siteFill() : 1; return { x: (r.left + r.width / 2) * s, y: (r.top + r.height / 2) * s }; })()`, 50);
    if (!p) { fail(name, 'nothing to click: ' + sel); return false; }
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(400);
    return true;
  };
  const state = id => `(() => { const q = ${root(id)}; if (!q) return null; const b = q.querySelector('.qs-bar'); const r = b ? b.getBoundingClientRect() : null;
    return { rate: q.dataset.rate, at: q.dataset.at, pressed: [...q.querySelectorAll('.qs-speed')].filter(e => e.getAttribute('aria-pressed') === 'true').map(e => e.dataset.rate).join(),
      playing: !!(qsState && qsState.root === q), t: qsState && qsState.root === q ? qsState.audio.currentTime : null, arate: qsState && qsState.root === q ? qsState.audio.playbackRate : null,
      now: (q.querySelector('.qs-now') || { dataset: {} }).dataset.i || null, barIn: !!r && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth }; })()`;
  const reload = async (name) => {
    await page.send('Page.navigate', { url: base + '/index.html' });
    await sleep(3500); await pageLoaded(page);
    await run(`qs:${name}:devBypass`, 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === `qs:${name}:devBypass` && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  };
  let views = 0;
  try {
    const got = await run('qs:install', install, 300);
    if (got !== [NOREC, TIMED].sort().join()) { fail('merge', `the page's builtSongsSync() should merge the two made-up quick songs from the stub: ${JSON.stringify(got)}`); return; }
    for (const lang of LANGS) {
      const before = fails;
      await run(`qs:${lang}:lang`, `setLang('${lang}')`, 500);
      if (!(await open(lang + ':norec', NOREC))) { fail(lang + ':norec', 'the sheet-only song did not open from the Songs page'); continue; }
      const nb = await run(`qs:${lang}:norec:bar`, `(() => { const q = ${root(NOREC)}; return { bar: !!q.querySelector('.qs-bar'), lines: q.querySelectorAll('.qs-line').length, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth }; })()`, 10);
      if (!nb || nb.bar || nb.lines !== 6 || nb.sideways) fail(lang + ':norec', `a sheet with no recording draws its 6 lines and no bar, with no sideways scroll: ${JSON.stringify(nb)}`);
      if (!(await open(lang + ':timed', TIMED))) { fail(lang + ':timed', 'the timed song did not open from the Songs page'); continue; }
      const s0 = await run(`qs:${lang}:default`, state(TIMED), 10);
      if (!s0 || s0.rate !== '1' || s0.pressed !== '1' || s0.playing || !s0.barIn || s0.sideways) { fail(lang + ':default', `it should open on Normal alone, stopped, its bar on screen: ${JSON.stringify(s0)}`); continue; }
      await click(lang + ':slowest', `${root(TIMED)}.querySelector('.qs-speed[data-rate="0.65"]')`);
      await click(lang + ':play', `${root(TIMED)}.querySelector('.qs-play')`);
      await sleep(800);
      const s1 = await run(`qs:${lang}:playing`, state(TIMED), 10);
      if (!s1 || !s1.playing || s1.arate !== 0.65 || s1.pressed !== '0.65') fail(lang + ':play', `Slowest then Play should play at 0.65 with Slowest pressed alone: ${JSON.stringify(s1)}`);
      await run(`qs:${lang}:slider`, `(() => { const i = ${root(TIMED)}.querySelector('.qs-pos'); i.value = '20'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 300);
      await click(lang + ':back', `${root(TIMED)}.querySelector('.qs-back')`);
      const s2 = await run(`qs:${lang}:back`, state(TIMED), 10);
      if (!s2 || !s2.playing || !(s2.t >= 9.5 && s2.t < 11.5)) fail(lang + ':back', `the slider to 20 s, then Back 10 s, should play from about 10 s: ${JSON.stringify(s2)}`);
      await click(lang + ':chord', `${root(TIMED)}.querySelector('.qs-seek[data-i="3"]')`);
      const s3 = await run(`qs:${lang}:chord`, state(TIMED), 10);
      if (!s3 || !s3.playing || s3.now !== '3' || !(s3.t >= 13 && s3.t < 14.5)) fail(lang + ':chord', `a click on chord 4 (13 s) should play from it, marked: ${JSON.stringify(s3)}`);
      await click(lang + ':pause', `${root(TIMED)}.querySelector('.qs-play')`);
      const s4 = await run(`qs:${lang}:paused`, state(TIMED), 10);
      if (!s4 || s4.playing || !(Number(s4.at) > 12)) fail(lang + ':pause', `Pause should stop it and keep the place: ${JSON.stringify(s4)}`);
      if (fails === before) views++;   // a language counts only when every check in it held
    }
    await run('qs:lang-en', `setLang('en')`, 500);
    /* A reload: nothing is remembered. */
    await reload('reload');
    const again = await run('qs:reinstall', install, 300);
    if (again !== [NOREC, TIMED].sort().join() || !(await open('reload', TIMED))) fail('reload', `after a reload the song should merge and open again: ${JSON.stringify(again)}`);
    else {
      const s5 = await run('qs:reload:state', state(TIMED), 10);
      if (!s5 || s5.rate !== '1' || s5.pressed !== '1' || s5.at !== '0' || s5.playing) fail('reload', `after a reload it should open on Normal, at 0:00, stopped: ${JSON.stringify(s5)}`);
      else if (views) stats.quickSong = views;
    }
  } finally {
    await run('qs:cleanup', `(typeof qsStop === 'function' && qsStop(), 1)`, 50);
    await reload('leave');   // the next walk gets a page with no stub
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

async function songHelpWalk(page, run, events, stats, base) {
  if (!(await run('sh:has', `typeof songHelpOpen === 'function' && typeof songLoadFailed === 'function'`, 10))) return;
  const fail = (w, text) => events.push({ step: 'song-help:' + w, kind: 'song-help', text });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const click = async (name, sel) => {
    const p = await run(`sh:${name}:where`, `(() => { const el = ${sel}; if (!el) return null; const r = el.getBoundingClientRect(), s = typeof siteFill === 'function' ? siteFill() : 1; return { x: (r.left + r.width / 2) * s, y: (r.top + r.height / 2) * s }; })()`, 50);
    if (!p) return false;
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(500);
    return true;
  };
  const measure = `(() => { const ov = document.getElementById('song-help-overlay'), m = ov && ov.querySelector('.song-help'); if (!m) return null; const r = m.getBoundingClientRect();
    return { state: m.dataset.state, fits: m.scrollHeight <= m.clientHeight + 1 && r.bottom <= innerHeight && r.top >= 0, h: Math.round(r.height), focus: document.activeElement && document.activeElement.classList.contains('tp-close'),
      inert: document.getElementById('app').inert, lines: m.querySelectorAll('li').length }; })()`;
  let views = 0;
  try {
    await run('sh:screen', `(openClassActivitiesScreen(), 1)`, 900);
    for (const lang of LANGS) {
      await run(`sh:${lang}:lang`, `setLang('${lang}')`, 500);
      for (const state of ['full', 'unknown']) {
        await run(`sh:${lang}:${state}:open`, `(songHelpClosedOnce = false, songHelpOpen('${state}'), 1)`, 400);
        const m = await run(`sh:${lang}:${state}:measure`, measure, 10);
        if (!m || m.state !== state || !m.fits || !m.focus || !m.inert || m.lines !== (state === 'full' ? 8 : 10)) { fail(`${lang}:${state}`, `the pop-up should show ${state}, fit 1366x657 with no scrolling, start on its ✕, mark the page inert, and list ${state === 'full' ? 8 : 10} lines: ${JSON.stringify(m)}`); continue; }
        for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await sleep(300);
        const after = await run(`sh:${lang}:${state}:after-esc`, `({ open: !!document.getElementById('song-help-overlay'), inert: document.getElementById('app').inert, closed: songHelpClosedOnce })`, 10);
        if (!after || after.open || after.inert || !after.closed) { fail(`${lang}:${state}:escape`, `Escape should close the pop-up and give the page back: ${JSON.stringify(after)}`); continue; }
        views++;
      }
    }
    await run('sh:lang-en', `setLang('en')`, 500);
    // The real entry, as an <audio> error calls it: on the real page (its hidden Games screens carry aria-modal) it opens the pop-up.
    const first = await run('sh:fail-first', `(songHelpClosedOnce = false, songLoadFailed())`, 600);
    const opened = await run('sh:fail-first-open', measure, 10);
    if (first !== 'popup' || !opened || opened.state !== 'unknown') fail('first-failure', `the first failure should open the pop-up (unknown cause): route ${first}, ${JSON.stringify(opened)}`);
    await run('sh:fail-first-close', `(songHelpClose(), 1)`, 200);
    const route = await run('sh:fail-again', `songLoadFailed()`, 300);
    const helped = route === 'toast-help' && await click('help', `document.querySelector('#gate-toast.show .gate-toast-act')`);
    await sleep(400);
    const re = await run('sh:help-reopened', measure, 10);
    if (!helped || !re) fail('help', `after a close, a failure should show the toast with Help, and Help should reopen the pop-up: route ${route}, ${JSON.stringify(re)}`);
    // The main button: a real click, a real reload.
    const NAMES = await run('sh:names', `SONG_HELP_AUDIO_CACHES.slice()`, 10);
    await run('sh:seed', `(async () => { for (const n of [...SONG_HELP_AUDIO_CACHES, 'gc-smoke-keep']) { const c = await caches.open(n); await c.put(new Request('/gc-smoke-test.mp3'), new Response('x')); } localStorage.setItem('gcSmokeKeep', '1'); return 1; })()`, 100);
    if (!(await click('clear', `document.getElementById('song-help-clear')`))) fail('clear', 'no "Clear saved songs and reload" button to click');
    await sleep(3500); await pageLoaded(page);
    await run('sh:devBypass', 'devBypass()', 3500);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'sh:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
    const kept = await run('sh:after-reload', `(async () => ({ gone: (await Promise.all(${JSON.stringify(NAMES || [])}.map(n => caches.has(n)))).every(h => !h), keep: await caches.has('gc-smoke-keep'), ls: localStorage.getItem('gcSmokeKeep'), open: !!document.getElementById('song-help-overlay') }))()`, 10);
    if (!NAMES || NAMES.length !== 2 || !kept || !kept.gone || !kept.keep || kept.ls !== '1' || kept.open) fail('clear', `the button should reload with both audio caches gone and other caches and localStorage kept: ${JSON.stringify(kept)}`);
    else stats.songHelp = views;
  } finally {
    await run('sh:cleanup', `(async () => { if (typeof songHelpClose === 'function') songHelpClose(); await caches.delete('gc-smoke-keep'); localStorage.removeItem('gcSmokeKeep'); if (typeof songHelpClosedOnce !== 'undefined') songHelpClosedOnce = false; return 1; })()`, 50);
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}

/* The practice-minutes strip in the main top bar (2026-11-03). The site's own host has no Firebase user under the dev
   bypass, so the engine is given a fake signed-in student and a do-nothing Firestore (what tools/pm-e2e.mjs does, smaller:
   this walk is about WHERE the strip is, not what it counts). Looks at six views in both languages at 1366x657 and at
   390 px: the strip is a button, shown, nothing sideways-scrolls, and a practice card OPEN on In class folds the header
   and its strip away (2026-11-10, body.ca-fold) with none drawn in the card's own bar. The Games list sits in the page under the header, so the header's strip shows there; a RUNNING game is a full-screen layer (z 120) over the header, and its own bar carries a twin (#pm-games). Clicking that twin opens My progress (and a second click keeps it open); after a reload it comes back. */
async function pmHeaderWalk(page, run, events, stats) {
  const fail = (w, text) => events.push({ step: 'pm-header:' + w, kind: 'pm-header', text });
  const metrics = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const FAKE = `(() => { window.__pmWho = 'smoke-pm-student'; const doc = { collection: () => ({ get: () => Promise.resolve({ forEach() {} }), where: () => ({ get: () => Promise.resolve({ forEach() {} }) }), doc: () => ({ set: () => Promise.resolve() }) }), set: () => Promise.resolve() };
    const db = { collection: () => ({ doc: () => doc }), batch: () => ({ set() {}, commit: () => Promise.resolve() }) };
    PM.setHost({ ui: true, user: () => window.__pmWho ? { uid: window.__pmWho, getIdToken: () => Promise.resolve('tok') } : null, db: () => db, period: () => '7' });
    PRACTICE_MINUTES_CONFIG.uiOn = true; PM.syncHeader(true); return true; })()`;
  if (!(await run('pm-header:present', `!!window.PM && !!document.getElementById('pm-header')`, 50))) { fail('boot', 'no PM engine or no #pm-header on the page'); return; }
  await metrics(1366, 657);
  await run('pm-header:fake-student', FAKE, 600);
  const card = await run('pm-header:card', `(() => { const a = CLASS_ACTIVITIES.find(x => x.view === 'card' && !x.teacherOnly && (caIsVisible(x) || caIsPlayAlongOnly(x))); return a ? a.id : null; })()`, 20);
  /* 'In class' is the LIST (a card left open folds the header away, below), and 'a practice card' really opens the card on
     In class: openClassActivitiesScreen(id) from another page left the screen hidden with the card open, so until 2026-11-10
     this view never had a card on screen. */
  const views = [['Modules', 'returnToPractice()'], ['In class', '(toggleClassActivities(), caOpenId && caCloseOpen(), 1)'], ['Songs', 'toggleSongsHub()'], ['Games', 'toggleGames()'], ['My progress', 'toggleMyProgress()'], ['a practice card', card ? `(goExploreHash('class-activities'), caFocusActivity(${JSON.stringify(card)}), 1)` : '0']];
  /* Exactly one strip is showing and on top in every view: the header's, or while a game runs its own bar's (#pm-games, checked by the games-click step below). An open
     card is the exception: the header (and the strip in it) folds away while a card is open on In class (Jonathan,
     2026-11-10: "an open activity should fill the page"; body.ca-fold), and minutes still count (tools/pm-sim.mjs); the
     one strip on top is then the copy in the card's own bar (Look 1, 2026-11-17), which has no id. */
  const probe = (id) => `(() => { const h = document.getElementById('${id}');
    const top = [...document.querySelectorAll('.pm-strip')].filter(e => { if (e.hidden || !e.getClientRects().length) return false; const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return t && e.contains(t); }).map(e => e.id);
    return { shown: !h.hidden && !!h.getClientRects().length && getComputedStyle(h).visibility !== 'hidden', isButton: h.tagName === 'BUTTON' && /(^|\\s)pm-strip(\\s|$)/.test(h.className), text: h.innerText.replace(/\\s+/g, ' ').trim(), top, inCardBar: [...document.querySelectorAll('#ca-bar-open .pm-strip')].filter(e => e.getClientRects().length).length,
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth, hdrH: Math.round(document.querySelector('.header').getBoundingClientRect().height), tip: h.title,
      fold: document.body.classList.contains('ca-fold') && !document.getElementById('class-activities-screen').hidden && !!document.querySelector('.ca-card[open]') }; })()`;
  for (const [w, h] of [[1366, 657], [390, 844]]) {
    await metrics(w, h); await sleep(300);
    for (const lang of LANGS) {
      await run(`pm-header:${lang}`, `setLang('${lang}')`, 500);
      for (const [name, call] of views) {
        const label = `${name} ${lang} ${w}px`;
        await run(`pm-header:go:${label}`, call, 900);
        const m = await run(`pm-header:probe:${label}`, probe('pm-header'), 10);
        if (!m) { fail(label, 'probe failed'); continue; }
        if (name === 'a practice card' && card) {
          /* The header's strip folds away with the header; the card's own bar carries the one strip on screen (Look 1, 2026-11-17). */
          if (!m.fold || m.shown || m.top.length !== 1 || m.top[0] !== '') fail(label, 'an open card should fold the header (and the strip in it) away and show the card bar\'s strip on top: ' + JSON.stringify(m));
          if (m.inCardBar !== 1) fail(label, `the practice card's bar carries ${m.inCardBar} strips, want 1`);
          if (m.over > 0) fail(label, `the page scrolls sideways by ${m.over}px`);
          stats.pmHeaderViews = (stats.pmHeaderViews || 0) + 1;
          continue;
        }
        if (!m.shown || !m.isButton) fail(label, 'the strip is not a shown button: ' + JSON.stringify(m));
        else if (m.top.length !== 1 || m.top[0] !== 'pm-header') fail(label, 'the strips showing and on top are ' + JSON.stringify(m.top) + ', expected only pm-header');
        if (m.inCardBar) fail(label, 'a strip is also drawn in the practice card\'s bar');
        if (m.over > 0) fail(label, `the page scrolls sideways by ${m.over}px`);
        if (w === 1366 && lang === 'en' && !(PM_SKIP_WEEK_NOW ? /^\d+ min \d+$/ : /^\d+\/\d+ min \d+$/).test(m.text)) fail(label, 'strip text is ' + JSON.stringify(m.text) + (PM_SKIP_WEEK_NOW ? ' (a skipWeeks week: no goal, want "N min K")' : ''));
        if (w === 1366 && m.hdrH > 56) fail(label, `the top bar is ${m.hdrH}px tall (one row is ≤ 56px)`);
        if (m.tip !== (lang === 'en' ? 'Open My progress' : 'Abrir Mi progreso')) fail(label, 'tooltip is ' + JSON.stringify(m.tip));
        stats.pmHeaderViews = (stats.pmHeaderViews || 0) + 1;
      }
    }
  }
  await metrics(1366, 657); await sleep(300);
  await run('pm-header:en', `setLang('en')`, 400);
  await run('pm-header:to-card', card ? `openClassActivitiesScreen(${JSON.stringify(card)})` : '0', 900);
  await run('pm-header:click', `document.getElementById('pm-header').click()`, 900);
  const open1 = await run('pm-header:open1', `!document.getElementById('my-progress-screen').hasAttribute('hidden')`, 10);
  if (!open1) fail('click', 'clicking the strip did not open My progress');
  await run('pm-header:click2', `document.getElementById('pm-header').click()`, 700);
  if (!(await run('pm-header:open2', `!document.getElementById('my-progress-screen').hasAttribute('hidden')`, 10))) fail('click', 'a second click closed My progress (it must only scroll to the top)');
  stats.pmHeaderClicks = 2;
  await run('pm-header:to-games', '(toggleGames(), gamesShow(\'blitz\'), 1)', 1200);
  await run('pm-header:games-click', `document.getElementById('pm-games').click()`, 1200);
  if (!(await run('pm-header:games-open', `document.getElementById('games-screen').hasAttribute('hidden') && !document.getElementById('my-progress-screen').hasAttribute('hidden')`, 10))) fail('games-click', 'clicking the Games bar strip did not close Games and open My progress');
  stats.pmHeaderClicks = 3;
  /* A reload: the dev bypass is gone with the page, so sign in again; the strip must come back and still open My progress. */
  const loadedAgain = new Promise(r => page.on(m => { if (m === 'Page.loadEventFired') r(); }));
  await run('pm-header:reload', `location.reload()`, 10);
  await Promise.race([loadedAgain, sleep(15000)]); await sleep(3500);
  await run('pm-header:devBypass', `devBypass()`, 3500);
  await run('pm-header:fake-student-2', FAKE, 800);
  const back = await run('pm-header:after-reload', `(() => { const h = document.getElementById('pm-header'); return !h.hidden && !!h.getClientRects().length; })()`, 10);
  if (!back) fail('reload', 'after a reload and a new sign-in the strip is not showing');
  await run('pm-header:click3', `document.getElementById('pm-header').click()`, 900);
  if (!(await run('pm-header:open3', `!document.getElementById('my-progress-screen').hasAttribute('hidden')`, 10))) fail('reload', 'after a reload, clicking the strip did not open My progress');
  stats.pmHeaderReload = true;
  /* Signed out: hidden at once and empty. */
  await run('pm-header:out', `(() => { window.__pmWho = null; PM.syncHeader(false); return true; })()`, 200);
  if (!(await run('pm-header:out-check', `(() => { const h = document.getElementById('pm-header'); return h.hidden && h.innerHTML === '' && !h.getClientRects().length; })()`, 10))) fail('signed-out', 'the strip is still showing with nobody signed in');
}

/* Tuning Simulator (tuning-sim.html, 2026-11-06; levels, the circle of notes and the
   counterclockwise peg 2026-11-07). tools/tuning-sim-proof.mjs runs the round logic
   4,000 times; this is the real page, in English and Spanish: it opens at level 1 with
   sound ON (the pinned default) on the question, with the card saying which string to
   tune and what the tuner shows (no strings picture and no naming step since
   2026-11-09); one round is played the way a student plays it (click Too low or Too
   high in the pop-up, HOLD the peg button until the needle is green, then the round
   ends and the next one starts), the keys turn the peg (Left = counterclockwise =
   tighten) and are cancelled, hiding the tab stops the keys, three clean rounds move
   up a level (saved), a wrong way resets that count, the sound switch is clicked both
   ways, and after a reload the level is still on with sound back on its default. Level 4 is then played: the tuner shows ANOTHER letter, the circle of notes
   is the seven letters A to G (2026-12-22) with the string and the tuner marked, the arrow appears after
   Up or Down and turns clockwise for Up, counterclockwise for Down (the notes go up clockwise), Tighten turns the peg counterclockwise and raises the note, there are no
   answer buttons while turning, and green on the wrong letter does not end the round. Stop and ask: a string 2-3 letters
   away answered "stop" is clean and never turned, answered Up is a miss, and a near string answered "stop" is a miss.
   The notes are measured where they are DRAWN (A at the top, each next one 360/7 degrees
   clockwise) and the arrow's two ends on the tuner's note and the string's.
   Then real key presses and clicks (CDP Input events, 2026-11-08): a held Enter on a
   name answers only the name and the focus moves on to Up; Enter on the right way
   moves it to that peg button; Space and Enter on Tighten turn one tick each and a
   mouse click exactly one; a mouse answer does not move the focus. A ?level=2 look that
   levels up keeps a saved level 4, ?level=9 opens on the saved level, and at level 1
   the string's note on the circle turns green (.rn.done) only once it is in tune.
   getUserMedia is counted from before the page loads and must stay at 0. A checkout
   without tuning-sim.html (the baseline) skips it. */
async function tuningSimWalk(page, run, events, stats, base) {
  const exists = await run('tsim:exists', `fetch('tuning-sim.html', { cache: 'no-store' }).then(r => r.ok)`, 10);
  if (!exists) return;
  const fail = (w, text) => events.push({ step: 'tsim:' + w, kind: 'tuning-sim', text });
  const gum = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__gumCalls = 0; try { const md = navigator.mediaDevices; if (md && md.getUserMedia) { const o = md.getUserMedia.bind(md); md.getUserMedia = function(){ window.__gumCalls++; return o.apply(md, arguments); }; } } catch (e) {}` });
  const go = async (q = '') => {
    const l = new Promise(r => page.on(m => { if (m === 'Page.loadEventFired') r(); }));
    await page.send('Page.navigate', { url: base + '/tuning-sim.html' + q });
    await Promise.race([l, sleep(10000)]); await sleep(500);
  };
  const waitFor = (cond, ms = 6000) => `(async () => { const t0 = Date.now(); const ok = () => (${cond}); while (!ok() && Date.now() - t0 < ${ms}) await new Promise(r => setTimeout(r, 40)); return ok(); })()`;
  const S = 'TuningSim.S';
  const wayRight = `(() => { document.querySelector('.ans[data-way="' + ${S}.round.answer + '"]').click(); return true; })()`;
  /* Turn toward the string's own note (cents 0) in big steps while far, 2-cent steps near, so a level 4 start (up to 550 cents) is reachable and never overshot. */
  const toGreen = `(() => { let n = 0; while (!${S}.disp.inTune && n++ < 600) { const c = ${S}.cents, d = c < 0 ? 1 : -1; TuningSim.tick(d, Math.abs(c) > 60 ? 24 : 2); } return ${S}.disp.inTune; })()`;
  /* Which way the drawn arrow turns round the ring's centre: 17 points along #rarc, the screen angle summed from one to the
     next (counterclockwise positive; y points down in SVG), and how far any point strays from the first point's radius
     (a flipped sweep flag bulges the arrow across the circle instead of along it). */
  const arcTurn = `(() => { const p = document.getElementById('rarc'), g = document.querySelector('#ring .rguide'), len = p.getTotalLength(), cx = +g.getAttribute('cx'), cy = +g.getAttribute('cy'); let turn = 0, off = 0, prev = null, r0 = 0; for (let k = 0; k <= 16; k++) { const q = p.getPointAtLength(len * k / 16), ang = Math.atan2(cy - q.y, q.x - cx) * 180 / Math.PI, d = Math.hypot(q.x - cx, q.y - cy); if (prev === null) r0 = d; else turn += ((ang - prev) % 360 + 540) % 360 - 180; off = Math.max(off, Math.abs(d - r0)); prev = ang; } return { deg: Math.round(turn), off: Math.round(off * 10) / 10 }; })()`;
  /* Where the circle's notes are DRAWN (each .rn circle's angle round the ring's centre, counterclockwise positive): A at the top,
     each next letter 360/7 degrees clockwise (the seven letters; Jonathan, 2026-12-22); a sharp is half-way (posAng); and how far the drawn arrow's two ends sit from the tuner's start note and the string's note. */
  const ringGeom = `(() => { const g = document.querySelector('#ring .rguide'), cx = +g.getAttribute('cx'), cy = +g.getAttribute('cy'), ang = (x, y) => Math.atan2(cy - y, x - cx) * 180 / Math.PI, norm = d => ((d % 360) + 540) % 360 - 180, at = {}; document.querySelectorAll('#ring .rn').forEach(n => { const c = n.querySelector('circle'); at[n.getAttribute('data-note')] = ang(+c.getAttribute('cx'), +c.getAttribute('cy')); }); const N = ['A','B','C','D','E','F','G'], off = N.filter((n, i) => !(Math.abs(norm(at[N[(i + 1) % 7]] - at[n]) + 360 / 7) <= 0.5)), posAng = n => at[n[0]] - (n.length > 1 ? 180 / 7 : 0); const r = ${S}.round, p = document.getElementById('rarc'), len = p.getTotalLength(), a = p.getPointAtLength(0), b = p.getPointAtLength(len); return { off, top: Math.round(at.A), start: Math.round(Math.abs(norm(ang(a.x, a.y) - posAng(r.letter)))), end: Math.round(Math.abs(norm(ang(b.x, b.y) - at[r.target]))) }; })()`;
  /* Real key presses and mouse clicks (CDP Input events): the browser's own Space/Enter activation, auto-repeat, focus and pointer events. */
  const key = (type, k, autoRepeat = false) => { const e = k === 'Enter'; return page.send('Input.dispatchKeyEvent', { type, key: e ? 'Enter' : ' ', code: e ? 'Enter' : 'Space', windowsVirtualKeyCode: e ? 13 : 32, nativeVirtualKeyCode: e ? 13 : 32, ...(type === 'keyDown' ? { text: e ? '\r' : ' ', unmodifiedText: e ? '\r' : ' ', autoRepeat } : {}) }); };
  const press = async (k, repeats = 0) => { await key('keyDown', k); for (let i = 0; i < repeats; i++) await key('keyDown', k, true); await key('keyUp', k); await sleep(80); };
  const clickAt = async (w, sel) => {
    const at = await run(w, `(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; })()`, 10);
    if (!at) return false;
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(80); return true;
  };
  const focusWhere = `(() => { const a = document.activeElement; return !a || a === document.body ? 'body' : a.id || (a.dataset.way ? 'way:' + a.dataset.way : a.dataset.name != null ? 'name:' + a.dataset.name : a.className); })()`;
  const names = { en: ['low E', 'A', 'D', 'G', 'B', 'high e'], es: ['Mi grave', 'La', 'Re', 'Sol', 'Si', 'mi aguda'] };   // the glossary's "mi aguda" (lower case, as fret.stringHighE; 9c6f642)
  const titles = { en: 'Tuning Simulator', es: 'Simulador de afinación' };
  let rounds = 0, checks = 0;
  for (const lang of LANGS) {
    const W = lang + ': ';
    await run(`tsim:${lang}:prep`, `(() => { try { localStorage.setItem('gc-lang', '${lang}'); localStorage.removeItem('gc-tuningsim-phase2'); localStorage.removeItem('gc-tuningsim-level'); localStorage.setItem('gc-tuning-guitar-flat', '1'); } catch (e) {} return true; })()`, 10);   // the flat drawing: what these steps measure; the 3D guitar has its own step
    await go();
    const d0 = await run(`tsim:${lang}:defaults`, `({ ok: typeof TuningSim === 'object', lang: document.documentElement.lang, h1: document.querySelector('h1').textContent, state: ${S}.state, sound: ${S}.soundOn, soundSw: document.getElementById('sound-sw').getAttribute('aria-checked'), level: ${S}.level, old: !!document.getElementById('names-sw') || !!document.getElementById('strings') || document.querySelectorAll('[data-name]').length, pop: !document.getElementById('qpop').hidden, q: document.getElementById('qpop-q').textContent, str: document.getElementById('t-str').textContent, shows: document.getElementById('t-shows').textContent, lcd: document.getElementById('note').textContent, idx: ${S}.round.idx })`, 10);
    if (!d0 || !d0.ok) { fail(W + 'load', 'tuning-sim.html did not boot (no TuningSim)'); continue; }
    checks++;
    if (d0.lang !== lang || d0.h1 !== titles[lang]) fail(W + 'language', `lang "${d0.lang}", heading "${d0.h1}"`);
    if (d0.state !== 'read' || d0.level !== 1 || !d0.pop) fail(W + 'start', `opened in state ${d0.state}, level ${d0.level}, question shown ${d0.pop} (expected read, 1, the question up)`);
    if (d0.sound !== true || d0.soundSw !== 'true') fail(W + 'default-sound', `sound is ${d0.sound} / aria-checked ${d0.soundSw}; the default is ON`);
    if (d0.old) fail(W + 'no-naming', 'the strings picture, the string-names switch or a name button is back (removed 2026-11-09)');
    /* The card names the string to tune and the letter the tuner shows; the question names the string too. */
    const nm = names[lang][d0.idx], lt = ['E', 'A', 'D', 'G', 'B', 'E'][d0.idx], wantStr = (lang === 'en' ? nm + ' string' : 'cuerda ' + nm) + (nm === lt ? '' : ' (' + lt + ')');
    if (d0.str !== wantStr || d0.shows !== d0.lcd || !d0.q.includes(nm)) fail(W + 'card', `the card says "${d0.str}" / "${d0.shows}" (tuner "${d0.lcd}"), the question "${d0.q}"; expected "${wantStr}", the tuner's letter, and the string's name in the question`);
    // Round 1, played for real: Too low / Too high, hold the peg until green.
    await sleep(200);
    if ((await run(`tsim:${lang}:r1:state1`, `({ s: ${S}.state, lcd: document.getElementById('lcd').dataset.mode, note: document.getElementById('note').textContent, letter: TuningSim.STRINGS[${S}.round.idx].note })`, 10)) ) {
      const r = await run(`tsim:${lang}:r1:read`, `({ s: ${S}.state, lcd: document.getElementById('lcd').dataset.mode, note: document.getElementById('note').textContent, letter: TuningSim.STRINGS[${S}.round.idx].note, voice: ${S}.soundOn, status: document.getElementById('status').textContent })`, 10);
      if (r.s !== 'read' || r.lcd === 'off' || r.note !== r.letter) fail(W + 'r1:read', `on the question: state ${r.s}, LCD ${r.lcd}, letter "${r.note}" vs "${r.letter}"`);
      // "Which way?" is the student's to answer: the status line stays blank until then (Jonathan, 2026-11-09).
      if (r.status !== '') fail(W + 'r1:read-status', `during "Which way?" the tuner's status line says "${r.status}" (it gives the answer away; expected blank)`);
    }
    await run(`tsim:${lang}:r1:way`, wayRight, 150);
    const st1 = await run(`tsim:${lang}:r1:way-status`, `({ s: ${S}.state, status: document.getElementById('status').textContent, sharp: ${S}.disp.shown > 0 })`, 10);
    const words = { en: ['Too high', 'Too low'], es: ['Muy alta', 'Muy baja'] }[lang];
    if (st1.s !== 'turn' || !st1.status.startsWith(words[st1.sharp ? 0 : 1])) fail(W + 'r1:way-status', `after the Up/Down answer: state ${st1.s}, status "${st1.status}" (expected turn and a line starting "${words[st1.sharp ? 0 : 1]}")`);
    const dir = await run(`tsim:${lang}:r1:dir`, `(${S}.round.answer === 'up' ? 'peg-up' : 'peg-down')`, 10);
    await run(`tsim:${lang}:r1:hold`, `document.getElementById('${dir}').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))`, 10);
    const reached = await run(`tsim:${lang}:r1:green`, waitFor(`${S}.disp.inTune`, 9000), 10);
    await run(`tsim:${lang}:r1:release`, `window.dispatchEvent(new PointerEvent('pointerup'))`, 10);
    if (!reached) fail(W + 'r1:green', 'holding the peg button never turned the needle green');
    const fin = await run(`tsim:${lang}:r1:done`, waitFor(`${S}.state === 'between'`, 3500), 10);
    if (!fin || (await run(`tsim:${lang}:r1:tuned`, `${S}.tuned`, 10)) !== 1) fail(W + 'r1:done', 'a second of green did not end the round and count one string tuned');
    rounds++;
    // Keys, on round 2.
    await run(`tsim:${lang}:r2:new`, `(TuningSim.newRound(), true)`, 100);
    await run(`tsim:${lang}:r2:way`, wayRight, 100);
    const k = await run(`tsim:${lang}:r2:keys`, `(() => { const c0 = ${S}.cents; const a0 = ${S}.pegAngle; const ev = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }); document.dispatchEvent(ev); const c1 = ${S}.cents; const a1 = ${S}.pegAngle; const rep = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, repeat: true }); document.dispatchEvent(rep); const c2 = ${S}.cents; const ev2 = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }); document.dispatchEvent(ev2); const c3 = ${S}.cents; return { loosen: c1 - c0, loosenTurn: a1 - a0, prevented: ev.defaultPrevented && ev2.defaultPrevented, repeatMoved: Math.abs(c2 - c1), tighten: c3 - c2 }; })()`, 10);
    if (!k || k.loosen !== -2 || k.tighten !== 2 || !k.prevented || !(k.loosenTurn > 0)) fail(W + 'keys', `Left (clockwise, loosen) moved ${k && k.loosen} cents and turned the peg ${k && k.loosenTurn} degrees, Right (counterclockwise, tighten) moved ${k && k.tighten}, arrows cancelled: ${k && k.prevented} (expected -2 with a positive, clockwise turn; +2; true)`);
    if (k && k.repeatMoved !== 0 && k.repeatMoved !== 2) fail(W + 'keys-repeat', `an immediate key repeat moved ${k.repeatMoved} cents`);
    const hid = await run(`tsim:${lang}:r2:hidden`, `(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); const c0 = ${S}.cents; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); const stopped = ${S}.cents === c0; Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); const c1 = ${S}.cents; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); return { stopped, back: c1 - ${S}.cents }; })()`, 10);
    if (!hid || !hid.stopped || hid.back !== 2) fail(W + 'hidden', `with the tab hidden the arrow key ${hid && hid.stopped ? 'was ignored' : 'still turned the peg'}; after it came back the key moved ${hid && hid.back} cents (expected ignored, then loosen by 2)`);
    await run(`tsim:${lang}:r2:green`, toGreen, 10);
    await run(`tsim:${lang}:r2:wait`, waitFor(`${S}.state === 'between'`, 3500), 10);
    rounds++;
    // Sound switch.
    const sw = await run(`tsim:${lang}:sound`, `(() => { const b = document.getElementById('sound-sw'); b.click(); const off = [${S}.soundOn, b.getAttribute('aria-checked')]; b.click(); return { off, on: [${S}.soundOn, b.getAttribute('aria-checked')] }; })()`, 10);
    if (!sw || sw.off.join() !== 'false,false' || sw.on.join() !== 'true,true') fail(W + 'sound-switch', `sound switch: off ${sw && sw.off}, on again ${sw && sw.on}`);
    // Rounds 3-6: clean rounds move up a level every three.
    for (let i = 3; i <= 6; i++) {
      await run(`tsim:${lang}:r${i}:new`, `(TuningSim.newRound(), true)`, 80);
      await run(`tsim:${lang}:r${i}:way`, wayRight, 80);
      await run(`tsim:${lang}:r${i}:green`, toGreen, 10);
      await run(`tsim:${lang}:r${i}:wait`, waitFor(`${S}.state === 'between'`, 3500), 10);
      rounds++;
      // Three clean rounds in a row move up a level (saved); not before.
      const lvl = await run(`tsim:${lang}:r${i}:level`, `({ level: ${S}.level, saved: (() => { try { return localStorage.getItem('gc-tuningsim-level'); } catch (e) { return 'unreadable'; } })(), note: document.getElementById('note2').textContent })`, 10);
      const wantLvl = i < 3 ? 1 : i < 6 ? 2 : 3;
      if (!lvl || lvl.level !== wantLvl) fail(W + 'level-up', `after ${i} clean rounds in a row the level is ${lvl && lvl.level}, expected ${wantLvl} (three clean rounds per level)`);
      else if (i === 3 && (lvl.saved !== '2' || !lvl.note)) fail(W + 'level-saved', `reaching level 2: saved "${lvl.saved}", message "${lvl.note}" (expected "2" and a message)`);
    }
    /* A wrong way: the question goes, the answer sentence starts "Other way", and the clean count starts again. */
    const miss = await run(`tsim:${lang}:miss`, `(() => { TuningSim.newRound(); const w = ${S}.round.answer === 'up' ? 'down' : 'up'; document.querySelector('.ans[data-way="' + w + '"]').click(); return { state: ${S}.state, roundClean: ${S}.roundClean, fb: document.getElementById('feedback').textContent, pop: !document.getElementById('qpop').hidden }; })()`, 80);
    await run(`tsim:${lang}:miss:green`, toGreen, 10);
    await run(`tsim:${lang}:miss:wait`, waitFor(`${S}.state === 'between'`, 3500), 10);
    const missClean = await run(`tsim:${lang}:miss:clean`, `${S}.clean`, 10);
    if (!miss || miss.state !== 'turn' || miss.roundClean !== false || miss.pop || !miss.fb.startsWith(lang === 'en' ? 'Other way' : 'Al revés') || missClean !== 0) fail(W + 'way-miss', `after a wrong way: ${JSON.stringify(miss)}, clean count ${missClean} (expected turn, not clean, the question gone, "Other way…", count 0)`);
    const back = { level: await run(`tsim:${lang}:miss:level`, `${S}.level`, 10) };
    // Reload: the level remembered, sound back on its default.
    await go();
    const rl = await run(`tsim:${lang}:reload`, `({ level: ${S}.level, sound: ${S}.soundOn, soundSw: document.getElementById('sound-sw').getAttribute('aria-checked') })`, 10);
    if (!rl || rl.level !== back.level || rl.sound !== true || rl.soundSw !== 'true') fail(W + 'reload', `after a reload: ${JSON.stringify(rl)} (expected level ${back.level}, sound on)`);
    // Level 4, played for real: another letter on the tuner, the circle of notes, the arrow, the peg's direction.
    const word = lang === 'en' ? { ccw: 'counterclockwise', cw: 'clockwise', other: 'The tuner shows' } : { ccw: 'sentido antihorario', cw: 'sentido horario', other: 'El afinador muestra' };
    /* A turned round (not a stop-and-ask one): the next letter, or a sharp (half a letter). */
    await run(`tsim:${lang}:lv4:new`, `(TuningSim.setLevel(4), (() => { let k = 0; do TuningSim.newRound(); while (${S}.round.far && k++ < 200); })(), true)`, 100);
    const rd = await run(`tsim:${lang}:lv4:read`, `(() => { const r = ${S}.round, g = q => [...document.querySelectorAll(q)].map(n => n.textContent); return { target: r.target, start: r.letter, steps: r.steps, lcd: document.getElementById('note').textContent, status: document.getElementById('status').textContent, ring: g('#ring .rn').join(), tgt: g('#ring .rn.tgt'), cur: g('#ring .rn.cur'), dot: document.getElementById('rsharp').getAttribute('visibility') === 'visible', arc: document.getElementById('rarc').getAttribute('d'), ways: document.querySelectorAll('.ans[data-way]').length }; })()`, 10);
    if (!rd || rd.ring !== 'A,B,C,D,E,F,G') fail(W + 'ring', `the circle of notes has [${rd && rd.ring}], expected the seven letters from A`);
    else {
      checks++;
      if (rd.lcd === rd.target || rd.lcd !== rd.start) fail(W + 'lv4:letter', `level 4: the tuner shows "${rd.lcd}", the string is "${rd.target}", the round started on "${rd.start}" (expected another letter, the start letter)`);
      if (rd.tgt.join() !== rd.target || rd.cur.join() !== (rd.lcd.length > 1 ? '' : rd.lcd) || rd.dot !== rd.lcd.length > 1) fail(W + 'lv4:ring-marks', `the circle marks string [${rd.tgt}] and tuner [${rd.cur}], sharp dot ${rd.dot}; expected [${rd.target}] and [${rd.lcd}] (a sharp is the dot, not a letter)`);
      if (rd.arc) fail(W + 'lv4:arc-early', 'the arrow on the circle shows before Up or Down was answered');
      if (rd.ways !== 3 || !rd.status.startsWith(word.other)) fail(W + 'lv4:read', `${rd.ways} answer buttons, status "${rd.status}" (expected 3 on level 4: Up, Down, stop and ask; and a line starting "${word.other}")`);
      if (rd.steps !== 1 && rd.steps !== 0.5) fail(W + 'lv4:steps', `a turned level-4 round started ${rd.steps} letters away, expected 1, or 0.5 for a sharp`);
    }
    await run(`tsim:${lang}:lv4:way`, wayRight, 150);
    const tn = await run(`tsim:${lang}:lv4:turn`, `(() => { const r = ${S}.round, up = document.getElementById('peg-up'), dn = document.getElementById('peg-down'); return { arc: document.getElementById('rarc').getAttribute('d'), c1: document.getElementById('rc1').textContent, buttons: document.querySelectorAll('.ans[data-way]').length + (document.getElementById('qpop').hidden ? 0 : 1), downLeft: dn.getBoundingClientRect().left < up.getBoundingClientRect().left && !!(dn.compareDocumentPosition(up) & 4), upText: up.textContent, dnText: dn.textContent, steps: r.steps, answer: r.answer, turn: ${arcTurn}, geom: ${ringGeom} }; })()`, 10);
    if (!tn || !tn.arc || !tn.c1.includes(tn.steps < 1 ? '→' : String(tn.steps))) fail(W + 'lv4:arc', `after answering the circle's arrow is "${tn && tn.arc}" and its label "${tn && tn.c1}" (expected an arrow and ${tn && tn.steps} letters, or "G# → A" for a sharp)`);
    if (tn && (!tn.turn || tn.turn.off > 2 || Math.abs(tn.turn.deg - (tn.answer === 'up' ? -1 : 1) * 360 / 7 * tn.steps) > 3)) fail(W + 'lv4:arc-direction', `the arrow for ${tn.answer} (${tn.steps} letters) turns ${tn.turn && tn.turn.deg} degrees round the circle and strays ${tn.turn && tn.turn.off} px off it; expected ${Math.round((tn.answer === 'up' ? -1 : 1) * 360 / 7 * tn.steps)} (+ = counterclockwise: Up turns clockwise, Down counterclockwise) along the circle`);
    if (tn && (!tn.geom || tn.geom.off.length || Math.abs(tn.geom.top - 90) > 1)) fail(W + 'ring-drawn', `the circle's letters as drawn: A at ${tn.geom && tn.geom.top} degrees (expected 90, the top); the note after [${tn.geom && tn.geom.off}] is not 360/7 degrees clockwise`);
    if (tn && tn.geom && (tn.geom.start > 2 || tn.geom.end > 2)) fail(W + 'arc-ends', `the drawn arrow starts ${tn.geom.start} degrees from the tuner's start note (${tn && tn.answer}) and ends ${tn.geom.end} degrees from the string's note (expected on both, within 2)`);
    if (tn && tn.buttons !== 0) fail(W + 'lv4:no-answers', `${tn.buttons} answer buttons are still on screen while turning the peg`);
    if (tn && (!tn.downLeft || !tn.upText.includes(word.ccw) || tn.dnText.includes(word.ccw) || !tn.dnText.includes(word.cw))) fail(W + 'peg-labels', `Loosen must be the left button (first for Tab too); Tighten says "${word.ccw}", Loosen "${word.cw}" (Loosen first: ${tn && tn.downLeft}; "${tn && tn.upText}" / "${tn && tn.dnText}")`);
    const pegDir = await run(`tsim:${lang}:lv4:dir`, `(() => { const c0 = ${S}.cents, a0 = ${S}.pegAngle; TuningSim.tick(1); const up = ${S}.cents - c0, ang = ${S}.pegAngle - a0, tr = document.getElementById('peg-rot').style.transform; TuningSim.tick(-1); return { up, ang, tr, back: ${S}.cents - c0 }; })()`, 10);
    if (!pegDir || pegDir.up !== 2 || !(pegDir.ang < 0) || !/rotate\(-/.test(pegDir.tr) || pegDir.back !== 0) fail(W + 'peg-direction', `Tighten moved the note ${pegDir && pegDir.up} cents and turned the peg ${pegDir && pegDir.ang} degrees (${pegDir && pegDir.tr}); expected +2 cents and a negative (counterclockwise) turn`);
    // Hold the right button for a second and a half: it must move toward the string's note, far past 2-cent ticks.
    const hb = await run(`tsim:${lang}:lv4:hold-start`, `(() => { const b = document.getElementById(${S}.round.answer === 'up' ? 'peg-up' : 'peg-down'); window.__c0 = Math.abs(${S}.cents); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return true; })()`, 1500);
    await run(`tsim:${lang}:lv4:hold-end`, `window.dispatchEvent(new PointerEvent('pointerup'))`, 10);
    const moved = await run(`tsim:${lang}:lv4:moved`, `window.__c0 - Math.abs(${S}.cents)`, 10);
    if (!hb || !(moved > 40)) fail(W + 'peg-speed', `holding the button for 1.5 s moved the string only ${moved} cents closer (expected more than 40; the hold speeds up)`);
    // Green on the WRONG letter must not end the round: sit exactly one note away and wait past the one second.
    const wrong = await run(`tsim:${lang}:lv4:wrong-green`, `(() => { ${S}.cents = 100; TuningSim.tick(0); return { green: ${S}.disp.green, inTune: ${S}.disp.inTune, lcd: document.getElementById('note').textContent, target: ${S}.round.target }; })()`, 1400);
    const still = await run(`tsim:${lang}:lv4:wrong-green2`, `({ state: ${S}.state, tuned: ${S}.tuned })`, 10);
    if (!wrong || !wrong.green || wrong.inTune || wrong.lcd === wrong.target || !still || still.state !== 'turn') fail(W + 'wrong-letter-green', `green on "${wrong && wrong.lcd}" while the string is "${wrong && wrong.target}": ${JSON.stringify(wrong)} then state ${still && still.state} (expected green, not done, still turning)`);
    await run(`tsim:${lang}:lv4:green`, toGreen, 10);
    const fin4 = await run(`tsim:${lang}:lv4:done`, waitFor(`${S}.state === 'between'`, 3500), 10);
    if (!fin4) fail(W + 'lv4:done', 'level 4: the string showing its own letter in green for a second did not end the round');
    rounds++;
    /* Stop and ask (Jonathan, 2026-12-18; the lesson: more than 1 letter away, stop and ask). A far round answered "stop":
       no turning, clean, the next string comes; answered Up: not clean, still no turning, the sentence starts "Stop". A
       turned round answered "stop": not clean, and the peg turns as usual. */
    const farNew = `(() => { let k = 0; do TuningSim.newRound(); while (!${S}.round.far && k++ < 400); return ${S}.round.far; })()`;
    await run(`tsim:${lang}:far:new`, `(${S}.clean = 0, ${farNew})`, 50);
    const f1 = await run(`tsim:${lang}:far:stop`, `(() => { const r = ${S}.round, t0 = ${S}.tuned; document.querySelector('.ans[data-way="stop"]').click(); return { steps: r.steps, state: ${S}.state, clean: ${S}.clean, roundClean: ${S}.roundClean, tuned: ${S}.tuned - t0, pegOff: document.getElementById('peg-up').disabled && document.getElementById('peg-down').disabled, arc: !!document.getElementById('rarc').getAttribute('d'), fb: document.getElementById('feedback').textContent }; })()`, 50);
    /* It waits for "Next string" (no timer, 2026-12-22), and that button deals the next one. */
    await sleep(400);
    const fn = await run(`tsim:${lang}:far:next`, `(() => { const b = document.getElementById('next-btn'), was = { shown: !b.hidden && b.getBoundingClientRect().height > 0, label: b.textContent, state: ${S}.state }; b.click(); return { ...was, after: ${S}.state, gone: b.hidden }; })()`, 50);
    if (!fn || !fn.shown || fn.state !== 'between' || fn.after !== 'read' || !fn.gone || fn.label !== (lang === 'en' ? 'Next string' : 'Siguiente cuerda')) fail(W + 'far-next', `the "Next string" button after a far string: ${JSON.stringify(fn)} (expected shown, between, then read and gone)`);
    if (!f1 || f1.steps < 2 || f1.steps > 3 || f1.state !== 'between' || f1.clean !== 1 || !f1.roundClean || f1.tuned !== 0 || !f1.pegOff || !f1.arc || !f1.fb.startsWith(lang === 'en' ? 'Right.' : 'Correcto.')) fail(W + 'far-stop', `a string ${f1 && f1.steps} letters away answered "stop and ask": ${JSON.stringify(f1)} (expected 2-3 letters, between, clean count 1, no string counted tuned, the peg off, the arrow shown, "Right…")`);
    await run(`tsim:${lang}:far:new2`, farNew, 50);
    const f2 = await run(`tsim:${lang}:far:up`, `(() => { document.querySelector('.ans[data-way="up"]').click(); return { state: ${S}.state, roundClean: ${S}.roundClean, clean: ${S}.clean, fb: document.getElementById('feedback').textContent }; })()`, 50);
    if (!f2 || f2.state !== 'between' || f2.roundClean || f2.clean !== 0 || !f2.fb.startsWith(lang === 'en' ? 'Stop.' : 'Detente.')) fail(W + 'far-turn', `a far string answered Up: ${JSON.stringify(f2)} (expected between, not clean, count 0, "Stop…")`);
    await run(`tsim:${lang}:far:near`, `(() => { let k = 0; do TuningSim.newRound(); while (${S}.round.far && k++ < 200); return true; })()`, 50);
    const f3 = await run(`tsim:${lang}:far:near-stop`, `(() => { document.querySelector('.ans[data-way="stop"]').click(); return { state: ${S}.state, roundClean: ${S}.roundClean, fb: document.getElementById('feedback').textContent }; })()`, 50);
    if (!f3 || f3.state !== 'turn' || f3.roundClean || !f3.fb.startsWith(lang === 'en' ? 'Not that far.' : 'No está tan lejos.')) fail(W + 'far-near', `a string 1 letter or a sharp away answered "stop and ask": ${JSON.stringify(f3)} (expected turn, not clean, "Not that far…")`);
    checks++;
    const mic = await run(`tsim:${lang}:mic`, `window.__gumCalls`, 10);
    if (mic !== 0) fail(W + 'mic', `the page called getUserMedia ${mic} time(s) — it must never ask for the mic`);
    checks++;
    /* The headstock picture (2026-12-11): the player's view, like Jonathan's photo: the headstock side with its tuner plate,
       tip to the left, low E, A, D buttons in front and high e, B, G behind them, all six facing the player; low E and high e
       nearest the neck, D and G at the tip (2026-12-22). For each of the
       six strings: Tighten turns the lit button COUNTERCLOCKWISE AS DRAWN ON THE SCREEN (its screen matrix, so a flip or
       mirror anywhere above it is caught, not just the rotate() number), with no mirror (determinant > 0); the lit button
       sits on that string's own still button (hidden under it, the only one hidden) and its letter is the one lit. */
    /* The 3D guitar (2026-12-22) takes the drawing's place, turns with Tighten, follows the string, and hands the place back when it goes. */
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });   // the Chromebook: it must fit with no scrolling
    await go('?level=1&view=3d');
    const solid = await run(`tsim:${lang}:3d`, `(async () => { if (!document.createElement('canvas').getContext('webgl2')) return { none: true }; const left = document.querySelector('.left'), t0 = Date.now(); while (!left.classList.contains('has3d') && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 50));
      const box = document.getElementById('solid'), on = () => [...box.querySelectorAll('span')].filter(s => s.style.color === 'rgb(255, 255, 255)').map(s => s.textContent).join(), hid = getComputedStyle(document.querySelector('.peg-view')).display === 'none'; const lit = [];
      for (let i = 0; i < 6; i++) { for (let k = 0; k < 300 && ${S}.round.idx !== i; k++) TuningSim.newRound(); lit.push(on()); }
      const r = { is3d: left.classList.contains('has3d'), canvas: !!box.querySelector('canvas'), hid, lit: lit.join(''), tall: document.documentElement.scrollHeight - innerHeight, buttons: box.querySelectorAll('button').length };
      const G = TuningSim.guitar, nap = ms => new Promise(r => setTimeout(r, ms)); if (G) { await nap(700); ${S}.state = 'turn'; ${S}.cents = -100; const a = G.look(); TuningSim.tick(1, 12); await nap(500); const b = G.look(); r.turn = Math.round(b.turned - a.turned); r.held = G.info.detail === 3 ? !b.hand : b.hand && b.left && b.off < 0.1; /* the slowest computers get no hand */ }
      const gl = box.querySelector('canvas'); if (gl) gl.dispatchEvent(new Event('webglcontextlost', { cancelable: true })); await new Promise(r => setTimeout(r, 200)); r.back = !left.classList.contains('has3d') && getComputedStyle(document.querySelector('.peg-view')).display !== 'none' && !box.querySelector('canvas'); r.tallBack = document.documentElement.scrollHeight - innerHeight; return r; })()`, 10);
    await go('?level=1'); const flat = await run(`tsim:${lang}:3d-flat`, `(async () => { await new Promise(r => setTimeout(r, 1500)); return { solid: document.querySelector('.left').classList.contains('has3d'), tall: document.documentElement.scrollHeight - innerHeight }; })()`, 10);   // this browser is marked slow: the drawing, in its old place
    if (!flat || flat.solid || flat.tall > 0) fail(W + '3d-flat', `a browser marked slow at 3D: ${JSON.stringify(flat)} (expected the drawing and no scrolling)`);
    if (!solid) fail(W + '3d', 'the 3D guitar step gave no answer');
    else if (solid.none) console.log(`smoke: tuning-sim ${lang}: this Chrome has no WebGL, so the 3D guitar was not looked at`);
    else if (!solid.is3d || !solid.canvas || !solid.hid || solid.lit !== 'EADGBe' || solid.buttons || solid.tall > 0 || !solid.back || solid.tallBack > 0 || !(solid.turn > 20) || !solid.held) fail(W + '3d', `the 3D guitar: ${JSON.stringify(solid)} (expected it in the drawing's place, lit EADGBe, no buttons, no scrolling, Tighten turning the button counterclockwise with the left hand on it, and the drawing back in its place when 3D is lost)`);
    checks++;
    await page.send('Emulation.clearDeviceMetricsOverride');
    await go();
    const pegLetters = ['E', 'A', 'D', 'G', 'B', 'e'];
    const pegPic = await run(`tsim:${lang}:peg-picture`, `(() => { const T = TuningSim, out = [], g = document.getElementById('peg-rot'), hs = document.getElementById('peg-hs'); g.style.transition = 'none';
      const ang = () => { const m = g.getScreenCTM(); return { a: Math.atan2(m.b, m.a) * 180 / Math.PI, det: m.a * m.d - m.b * m.c }; };
      const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
      for (let idx = 0; idx < 6; idx++) {
        for (let k = 0; k < 300 && T.S.round.idx !== idx; k++) T.newRound();
        if (T.S.round.idx !== idx) { out.push({ idx, miss: true }); continue; }
        T.S.state = 'turn'; T.S.cents = -300; const a0 = ang(); T.tick(1); const a1 = ang();
        const at0 = document.getElementById('peg-at'), arcT = () => at0.classList.contains('turning') && at0.querySelector('.parc').getAttribute('transform').includes('scale(-') ? 'ccw' : at0.classList.contains('turning') ? 'cw' : 'none';
        const arcUp = arcT(); T.tick(-1); const arcDown = arcT(); T.tick(1);
        const hid = [...hs.querySelectorAll('.pb')].filter(x => x.style.visibility === 'hidden'), on = [...hs.querySelectorAll('.pl text.on')].map(t => t.textContent);
        const at = mid(g.getBoundingClientRect()), under = hid.length === 1 ? mid(hid[0].getBoundingClientRect()) : null;
        out.push({ idx, x: at[0], turn: ((a1.a - a0.a + 540) % 360) - 180, det: a1.det, on, arcUp, arcDown, hidden: hid.length, off: under ? Math.hypot(at[0] - under[0], at[1] - under[1]) : null });
      }
      g.style.transition = ''; return out; })()`, 10);
    if (!pegPic || pegPic.length !== 6) fail(W + 'peg-picture', `the headstock picture could not be read (${JSON.stringify(pegPic)})`);
    else if (pegPic.every(p => !p.miss) && !(pegPic[0].x > pegPic[1].x && pegPic[1].x > pegPic[2].x && pegPic[5].x > pegPic[4].x && pegPic[4].x > pegPic[3].x)) fail(W + 'peg-picture-order', `the lit buttons sit at x = ${pegPic.map(p => Math.round(p.x))} (low E, A, D, G, B, high e); low E and high e must be nearest the neck (right), D and G at the tip`);
    if (pegPic && pegPic.length === 6) for (const p of pegPic) {
      if (p.miss) { fail(W + 'peg-picture', `no round on string ${p.idx} in 300 tries`); continue; }
      if (!(p.turn < -1) || !(p.det > 0)) fail(W + 'peg-picture-turn', `${pegLetters[p.idx]}: one Tighten tick turned the drawn button ${p.turn.toFixed(1)} degrees on screen, determinant ${p.det.toFixed(2)} (expected a negative, counterclockwise turn and no mirror)`);
      if (p.arcUp !== 'ccw' || p.arcDown !== 'cw') fail(W + 'peg-picture-arrow', `${pegLetters[p.idx]}: the arrow round the turning button after Tighten is ${p.arcUp}, after Loosen ${p.arcDown} (expected ccw, the Tighten icon's mirror, then cw)`);
      if (p.on.join() !== pegLetters[p.idx] || p.hidden !== 1 || p.off == null || p.off > 1.5) fail(W + 'peg-picture-slot', `${pegLetters[p.idx]}: lit letter [${p.on}], ${p.hidden} still button(s) hidden, the lit button ${p.off == null ? 'not over one' : p.off.toFixed(1) + ' px from the hidden one'} (expected "${pegLetters[p.idx]}", 1, on top of it)`);
    }
    checks++;
    /* The keyboard and the mouse, for real (review round 2, 2026-11-08). A held Enter on the right way (1 press, 4
       auto-repeats) answers once, moves the focus to the peg button for that way and does not turn the peg; on Tighten,
       Space and Enter each turn one tick and one mouse click exactly one; a mouse answer leaves the focus alone (no jump). */
    await go();
    await run(`tsim:${lang}:kb:focus-way`, `(window.__kc0 = ${S}.cents, document.querySelector('.ans[data-way="' + ${S}.round.answer + '"]').focus(), true)`, 10);
    await press('Enter', 4);
    const kb2 = await run(`tsim:${lang}:kb:way`, `({ state: ${S}.state, way: ${S}.wayPicked, answer: ${S}.round.answer, focus: ${focusWhere}, moved: ${S}.cents - window.__kc0 })`, 10);
    if (!kb2 || kb2.state !== 'turn' || kb2.way !== kb2.answer || kb2.moved !== 0) fail(W + 'kb-way', `a held Enter (1 press + 4 repeats) on the right way: state ${kb2 && kb2.state}, picked "${kb2 && kb2.way}", the peg moved ${kb2 && kb2.moved} cents (expected turn, ${kb2 && kb2.answer}, 0: a repeat must not turn the peg)`);
    else if (kb2.focus !== (kb2.answer === 'up' ? 'peg-up' : 'peg-down')) fail(W + 'kb-focus-peg', `after answering ${kb2.answer} with Enter the focus is on ${kb2.focus}, expected ${kb2.answer === 'up' ? 'peg-up' : 'peg-down'} (the button that turns that way)`);
    // Far from green, so no tick can end the round.
    await run(`tsim:${lang}:kb:far`, `(${S}.cents = -300, TuningSim.tick(0), document.getElementById('peg-up').focus(), true)`, 10);
    const cents = w => run(`tsim:${lang}:kb:${w}`, `${S}.cents`, 10);
    const c0 = await cents('c0'); await press(' '); const c1 = await cents('space'); await press('Enter'); const c2 = await cents('enter');
    /* A mouse press ticks once at pointerdown and keeps ticking while it is held past the hold delay (130 ms), so on a slow machine a "click" can hold a tick or two more.
       What must hold: the press ticks (2 cents each), and the click event that follows the release adds NOTHING (the keyboard handler skips detail > 0). Cents are read at pointerup. */
    await run(`tsim:${lang}:kb:upwatch`, `(window.__upC = null, window.addEventListener('pointerup', () => { window.__upC = ${S}.cents; }, { capture: true, once: true }), true)`, 10);
    await clickAt(`tsim:${lang}:kb:click`, '#peg-up'); const c3 = await cents('click');
    const upC = await run(`tsim:${lang}:kb:atup`, `window.__upC`, 10);
    if ([c1 - c0, c2 - c1].join() !== '2,2' || upC == null || upC - c2 < 2 || (upC - c2) % 2 !== 0 || c3 - upC !== 0) fail(W + 'peg-keys', `on Tighten: Space moved ${c1 - c0} cents, Enter ${c2 - c1}; a mouse press moved ${upC == null ? 'unknown' : upC - c2} by its release and the click after it ${upC == null ? 'unknown' : c3 - upC} more (expected 2, 2, then at least 2 in steps of 2 and 0 from the click event itself)`);
    await run(`tsim:${lang}:mouse:new`, `(TuningSim.newRound(), document.activeElement && document.activeElement.blur(), true)`, 50);
    await clickAt(`tsim:${lang}:mouse:way`, '.ans[data-way="up"]');
    const ms = await run(`tsim:${lang}:mouse:focus`, `({ state: ${S}.state, focus: ${focusWhere} })`, 10);
    if (!ms || ms.state !== 'turn' || ms.focus !== 'body') fail(W + 'mouse-focus', `after answering with a mouse click: state ${ms && ms.state}, focus on ${ms && ms.focus} (expected turn, and the focus not moved: body)`);
    checks++;
    /* The saved level: a teacher's ?level=2 look plus a level-up never lowers a saved 4; ?level=9 opens on the saved level. */
    await run(`tsim:${lang}:lvl:save4`, `(localStorage.setItem('gc-tuningsim-level', '4'), true)`, 10);
    await go('?level=2');
    await run(`tsim:${lang}:lvl:two-clean`, `(${S}.clean = 2, ${S}.level)`, 10);   // CLEAN_TO_LEVEL_UP is 3: one clean round levels up
    await run(`tsim:${lang}:lvl:way`, wayRight, 80);
    await run(`tsim:${lang}:lvl:green`, toGreen, 10);
    await run(`tsim:${lang}:lvl:wait`, waitFor(`${S}.state === 'between'`, 3500), 10);
    const sv = await run(`tsim:${lang}:lvl:saved`, `({ level: ${S}.level, saved: localStorage.getItem('gc-tuningsim-level'), note: document.getElementById('note2').textContent })`, 10);
    if (!sv || sv.level !== 3 || sv.saved !== '4') fail(W + 'level-not-lowered', `a ?level=2 look that levels up: now level ${sv && sv.level}, saved "${sv && sv.saved}" (expected 3, and the saved 4 kept)`);
    else if (!sv.note.includes(lang === 'en' ? 'Level 3. Now the tuner shows a sharp' : 'Nivel 3. Ahora el afinador muestra un sostenido')) fail(W + 'level-up-line', `the level-up line is "${sv.note}" (expected level 3's: a sharp)`);
    /* The saved level is 3 (not 4, the highest) so "falls through to the saved level" can be told from "clamps to the top level". */
    await run(`tsim:${lang}:lvl:save3`, `localStorage.setItem('gc-tuningsim-level', '3')`, 10);
    await go('?level=9');
    const l9 = await run(`tsim:${lang}:lvl:nine`, `${S}.level`, 10);
    if (l9 !== 3) fail(W + 'level-9', `?level=9 opened on level ${l9}, expected the saved level 3`);
    checks++;
    /* Green on the circle only once the string is done: at level 1 the tuner shows the string's own letter, out of tune. */
    await go('?level=1');
    const greenFill = `(() => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.style.fill = 'var(--green-bg)'; document.getElementById('ring').appendChild(c); const v = getComputedStyle(c).fill; c.remove(); return v; })()`;
    const mark = `(() => { const t = document.querySelector('#ring .rn[data-note="' + ${S}.round.target + '"]'); return { tgtCur: t.classList.contains('tgt') && t.classList.contains('cur'), done: [...document.querySelectorAll('#ring .rn.done')].map(n => n.getAttribute('data-note')), green: getComputedStyle(t.querySelector('circle')).fill === ${greenFill}, inTune: ${S}.disp.inTune, target: ${S}.round.target }; })()`;
    const d1 = await run(`tsim:${lang}:done:before`, mark, 10);
    await run(`tsim:${lang}:done:way`, wayRight, 80);
    await run(`tsim:${lang}:done:green`, toGreen, 10);
    const d2 = await run(`tsim:${lang}:done:after`, mark, 10);
    if (!d1 || !d1.tgtCur || d1.inTune || d1.done.length || d1.green) fail(W + 'green-early', `level 1 before tuning: ${JSON.stringify(d1)} (expected the string's note marked tgt and cur, not done and not green)`);
    if (!d2 || !d2.inTune || d2.done.join() !== d2.target || !d2.green) fail(W + 'green-done', `level 1 once in tune: ${JSON.stringify(d2)} (expected the string's note marked done and green)`);
    checks++;
    /* Start over (Jonathan, 2026-11-09): from a saved level 4 (a shared Chromebook's last student), one click puts the page back at level 1 and clears the saved level (and the old Phase 2 key). */
    await run(`tsim:${lang}:restart:save`, `(localStorage.setItem('gc-tuningsim-level', '4'), localStorage.setItem('gc-tuningsim-phase2', '1'), true)`, 10);
    await go('');
    const r0 = await run(`tsim:${lang}:restart:before`, `(${S}.note = 'Level 4', document.getElementById('note2').textContent = 'Level 4', { level: ${S}.level })`, 10);
    await clickAt(`tsim:${lang}:restart:click`, '#restart-btn');
    const r1 = await run(`tsim:${lang}:restart:after`, `({ level: ${S}.level, state: ${S}.state, savedLevel: localStorage.getItem('gc-tuningsim-level'), savedPhase: localStorage.getItem('gc-tuningsim-phase2'), label: document.getElementById('restart-btn').textContent.trim(), note: document.getElementById('note2').textContent })`, 10);
    if (!r0 || r0.level !== 4) fail(W + 'start-over-before', `a saved level 4 opened as ${JSON.stringify(r0)}, expected level 4 (the Start over test has nothing to undo)`);
    else if (!r1 || r1.level !== 1 || r1.state !== 'read' || r1.savedLevel !== null || r1.savedPhase !== null || r1.note !== '' || r1.label !== (lang === 'en' ? 'Start over' : 'Empezar de nuevo')) fail(W + 'start-over', `after Start over: ${JSON.stringify(r1)} (expected level 1, state read, both saved keys gone, no level-up line left, the label ${lang === 'en' ? '"Start over"' : '"Empezar de nuevo"'})`);
    checks++;
  }
  try { await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: gum.identifier }); } catch { /* best effort */ }
  await run('tsim:cleanup', `(() => { try { localStorage.removeItem('gc-tuningsim-phase2'); localStorage.removeItem('gc-tuningsim-level'); localStorage.setItem('gc-lang', 'en'); } catch (e) {} return true; })()`, 10);
  stats.tuningSimRounds = rounds; stats.tuningSimChecks = checks;
}

/* ── area: a11y — the accessibility scan (2026-11-13, Jonathan: "an accessibility scan in the browser walk";
   review round 1 the same day: R1-3, R1-4, R1-5, R1-11 to R1-15) ──
   Off unless asked for (--a11y, or --only a11y): the normal smoke walks exactly as before. It runs LAST. It starts
   from a clean page: it clears localStorage and sessionStorage and reloads, so in a full walk it does not inherit
   what the other areas left. It scans, at 1366x657, the screens a student meets: sign-in, a lesson set and its
   checklist, Songs, the In-Class Activities list (no card open) and one open practice card, My progress, the live
   game's student screen (no game, then a made-up question), the Games hub and one game's set-up, and (added
   2026-12-05, website-ideas item 13) two games mid-play (Chord Blitz with a question up, its clock stopped; Change
   Up playing, started on the fake mic and halted at its count-in), the tuner, the metronome and practice timer
   pop-ups, Search with results, Report a problem, the check-off gate, the Module Review heads-up pop-up and the
   Module Review itself, and an exit check on its first question (all in every language of the walk), and one Song
   Journey page (English). Before each scan it checks that the screen is the one it claims (the right panel open,
   exactly its own dialog open and nothing else, the right language) and records an event if not; an opener that
   does not finish (returns anything but 1) is an event too. A baseline screen of a walked language that was not
   scanned is an error (a11yReport), so a screen cannot drop out of the scan unseen.
   NOT scanned (said on every run, so the summary is not read as coverage): A11Y_NOT_SCANNED below — the other games
   mid-play, a game's done screen, the mic panel, the resource viewer and the less-used pop-ups, the narrow-window
   drawer, an exit check's intro and result, 5 of the 6 Song Journey pages, and keyboard order and focus, which axe
   does not test at all.

   The engine is axe-core, vendored as ONE file under tools/vendor/axe-core/ with its licence (MPL-2.0) beside it.
   It is a test-only file: never loaded by the site, in no sw.js list (checks.mjs fingerprints only the site's
   files; tools/lint.mjs lints only the scripts a page loads). It is injected through the DevTools connection the
   walk already has. Pinned: axe-core 4.14.0 (npm, published 2026-10-05), axe.min.js SHA-256 below (the same file
   as axe-core's own sri-history.json entry sha256-IMCf4Veoo0ow4kGqofza3mV3NPCKs3ns++t9RcxG6Hg=). A file that does
   not match is refused: to move to a new axe, replace the file, its licence and both lines below.

   Rules: axe's WCAG 2.0/2.1/2.2 A and AA rules and its best-practice rules, plus its two id rules that are off by
   default (duplicate-id, duplicate-id-active). That covers names on images and icon buttons (image-alt,
   button-name, link-name, svg-img-alt), form labels (label, select-name), duplicate ids, text contrast
   (color-contrast: 4.5:1, 3:1 for large text; pseudo elements ignored, see A11Y_RUN), focusable elements hidden from
   screen readers (aria-hidden-focus), the page language (html-has-lang, html-lang-valid) and heading order.
   A11Y_EXCLUDE lists what is left out on purpose, each with its reason.

   A finding fails the run only through the ratchet (below; ON since 2026-11-27). The run also fails, as any smoke step does, when the axe
   file is missing or not the pinned one, when a scan returns nothing, when a screen is not the one it claims, when
   the page logs a console error, or (ratchet on) when tools/a11y-baseline.json is missing or unreadable. It prints one line per rule (its count and first elements), a summary line
   and the list of what is not scanned; --a11y-out <file> writes every finding as JSON.
   The RATCHET: tools/a11y-baseline.json pins today's findings as SIGNATURES — a rule plus what the element is (its
   tag, id or sorted classes, and a few language-free attribute values; see a11ySig), not where it sits, so the
   same element has the same signature on every screen and in both languages; a page-wide finding (no h1, no main
   landmark) is pinned per screen. A screen whose rule ERRORED is never judged "gone" for that rule. Switched on
   (A11Y_RATCHET = true below; ON since 2026-11-27, so --a11y-ratchet changes nothing now), a signature the baseline does not have is ONE error
   event, however many screens show it, naming those screens and the element's markup. A known signature on more
   screens or more often (a new card with the same markup) is not a failure; a baseline signature no longer seen on
   any of its screens prints "the baseline can be lowered" and never fails. --a11y-write-baseline rewrites the file
   (both languages only: it refuses --en-only) and prints every signature it adds or drops.
   WHEN THE RATCHET WENT ON: 2026-11-27 (Jonathan's call of 2026-11-24, made on the evidence): GitHub's a11y job
   (browser.yml, then report-only) agreed with the baseline on Linux in every run on main from 2026-11-19 to
   2026-11-27 — 0 new signatures, 0 gone, no "would fail" line (W26 in WORKFLOW.md: 68 runs to 2026-11-24, 34 more
   to 2026-11-27) — and the both-language scan on Windows (2026-11-24) found 0 findings on 22 screens. Off again
   only by setting A11Y_RATCHET = false (a revert), never by loosening the baseline.
   The --baseline <ref> walk does not scan: the pinned file is the a11y baseline. */
const A11Y_AXE = join(ROOT, 'tools', 'vendor', 'axe-core', 'axe.min.js');
const A11Y_AXE_VERSION = '4.14.0';
const A11Y_AXE_SHA256 = '20c09fe157a8a34a30e241aaa1fcdade657734f08ab379ecfbeb7d45cc46e878';   // of axe.min.js, LF line ends
const A11Y_BASELINE = join(ROOT, 'tools', 'a11y-baseline.json');
/* The sign-in scan's stand-in for the Firebase SDK (2026-11-26), run before the page's own scripts. Only what
   app/boot.js and app/start.js touch before a sign-in: initializeApp, auth() with onAuthStateChanged answering
   "signed out" (null) and GoogleAuthProvider. It sends nothing, and it has no apps list, so the wall's Firebase
   probe sees no app. A sign-in click is refused. */
const A11Y_SIGNED_OUT_FIREBASE = `(() => { if (window.firebase) return;
  const a = { currentUser: null, onAuthStateChanged(cb) { setTimeout(() => cb(null), 0); return () => {}; },
    signInWithPopup() { return Promise.reject(new Error('smoke a11y stub: no sign-in')); }, signOut() { return Promise.resolve(); } };
  const auth = () => a; auth.GoogleAuthProvider = function () {};
  window.firebase = { initializeApp() { return {}; }, auth }; })();`;
const A11Y_RATCHET = true;    // the switch: ON since 2026-11-27 (Jonathan's call; a week of GitHub runs with 0 new signatures, W26)
const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/* Shuts what a pop-up screen of the walk may have left open (the tool pop-ups, the overlays, Search), so the next
   one opens alone. Statements, spliced at the start of an opener. */
const A11Y_SHUT = `['metro', 'timer', 'tuner'].forEach(w => { const e = document.getElementById(w + '-popup'); if (e && e.classList.contains('open')) closePopup(w); });
  closeIssueModal(); closeCoachGate(); closeMrAssess(); searchClosePanel();`;
const A11Y_NOT_SCANNED = 'the other games mid-play (Chord Blitz and Change Up are), a game\'s done screen, the mic panel, the resource viewer (videos) and the less-used pop-ups (Daily 5, the drill gate, song help, song requests, the period picker), the narrow-window drawer, an exit check\'s intro and result, 5 of 6 Song Journey pages, keyboard order and focus (axe does not test those)';
/* Left out on purpose, each with its reason (R1-15). Matched on the rule and the element's markup. EMPTY on purpose:
   the review asked to leave out the header's page title (h1.header-title), which is clipped to 1 px as screen-reader
   text below 480 px. The scan runs at 1366x657 only, where the title is visible, and with ignorePseudo on axe DECIDES
   its contrast on all 20 app screens (it passes); the "partially obscured" undecided entries seen on 2026-11-13
   came from a planted fault that gave the h1 its own background. Leaving it out would hide a real regression of
   the most visible text on the site, so it stays in. Shape of an entry:
     { rule: 'color-contrast', html: /^<h1 [^>]*class="header-title"/, why: '…' }   */
const A11Y_EXCLUDE = [];
/* Violations decide; "incomplete" (what axe could not decide, e.g. text over a picture) is kept in the JSON and
   counted on one line, never in the baseline. ignorePseudo: a ::before / ::after box (the fret numbers, the game
   cards' title bands) no longer stops axe deciding the text's contrast against its real background (R1-15). It is
   set ON TOP of the check's own options: axe.configure REPLACES a check's options, and the first try (ignorePseudo
   alone) made color-contrast error on every page — every contrast finding turned into "Axe encountered an error".
   A rule that errors is now an event (see scan()), so that cannot pass quietly again. */
const A11Y_RUN = `((() => { const c = axe._audit.checks['color-contrast']; if (!c.options.ignorePseudo) axe.configure({ checks: [{ id: 'color-contrast', options: Object.assign({}, c.options, { ignorePseudo: true }) }] }); })(), axe.run(document, { resultTypes: ['violations', 'incomplete'], runOnly: { type: 'tag', values: ${JSON.stringify(A11Y_TAGS)} },
  rules: { 'duplicate-id': { enabled: true }, 'duplicate-id-active': { enabled: true } } })).then(r => { const pick = list => list.map(v => ({ id: v.id, impact: v.impact, help: v.help,
  nodes: v.nodes.map(n => ({ target: n.target.map(String).join(' '), html: String(n.html).slice(0, 240), why: String(n.failureSummary || '').replace(/\\s+/g, ' ').slice(0, 300) })) }));
  return { rules: pick(r.violations), unsure: pick(r.incomplete) }; })`;
/* The element's signature (R1-3; review R2-2): what the element IS, not where it sits — the LAST compound of axe's
   selector only (no path, so a wrapper added above it does not change it), rebuilt from the element's own markup:
   tag, then its id, or else its classes sorted, then the attributes in A11Y_SIG_KEEP with their values (values that
   are the same in both languages and on every screen: an i18n key, a link target, a type), sorted. Other attribute
   values (aria-label, data-key, onclick) are dropped: they differ by language, by set or by position. A rule found on
   the whole page (the target is `html`: no h1, no main landmark) is pinned PER SCREEN, `html@<screen>`, or one screen
   without an h1 would let every screen lose its h1 unseen. */
const A11Y_SIG_KEEP = ['data-i18n', 'href', 'for', 'name', 'type', 'role'];
function a11yLastCompound(target) {
  // Split on combinators outside [...] and quotes (an attribute value may hold spaces or ">").
  let depth = 0, q = '', cur = '';
  const parts = [];
  for (const ch of String(target)) {
    if (q) { cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '[') depth++; else if (ch === ']') depth--;
    if (!depth && /[\s>+~]/.test(ch)) { if (cur) parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur) parts.push(cur);
  return parts.pop() || '';
}
function a11ySig(target, html, screen) {
  const last = a11yLastCompound(target);
  if (last === 'html') return `html@${screen}`;
  // From the markup's opening tag (it may be cut short at 240 characters: read what is there).
  const head = /^<([a-z][a-z0-9-]*)([^>]*)/i.exec(String(html || ''));
  const attr = (src, n) => { const m = new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(src); return m ? m[1] : null; };
  // From the selector: tag, #id, .classes, [attr=value] (positions and pseudo-classes dropped).
  const sel = { tag: (/^[a-z][a-z0-9-]*/i.exec(last) || [''])[0].toLowerCase(), id: (/#([\w-]+)/.exec(last) || [])[1] || null,
    cls: [...last.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map(m => m[1]),
    attrs: [...last.matchAll(/\[([\w:-]+)(?:[~|^$*]?=("[^"]*"|'[^']*'|[^\]]*))?\]/g)].map(m => [m[1], m[2] ? m[2].replace(/^["']|["']$/g, '') : null]) };
  const tag = (head ? head[1] : sel.tag).toLowerCase();
  const id = (head && attr(head[2], 'id')) || sel.id;
  const cls = head && attr(head[2], 'class') !== null ? attr(head[2], 'class').trim().split(/\s+/).filter(Boolean) : sel.cls;
  const kept = new Map();
  for (const [n, v] of sel.attrs) if (A11Y_SIG_KEEP.includes(n) && v !== null) kept.set(n, v);
  if (head) for (const n of A11Y_SIG_KEEP) { const v = attr(head[2], n); if (v !== null) kept.set(n, v); }
  const keptS = [...kept].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([n, v]) => `[${n}="${v}"]`).join('');
  return tag + (id ? `#${id}` : [...new Set(cls)].sort().map(c => '.' + c).join('')) + keptS;
}
let a11ySrc = null;
async function a11yWalk(page, run, events, stats, base) {
  const fail = (step, text) => events.push({ step: 'a11y:' + step, kind: 'a11y-setup', text });
  if (a11ySrc === null) {
    let src = '';
    try { src = readFileSync(A11Y_AXE, 'utf8'); } catch { fail('engine', `${A11Y_AXE} is missing: the scan cannot run`); return; }
    const sha = createHash('sha256').update(src.replace(/\r\n/g, '\n')).digest('hex');
    if (sha !== A11Y_AXE_SHA256) { fail('engine', `${A11Y_AXE} is not the pinned axe-core ${A11Y_AXE_VERSION} (SHA-256 ${sha}, want ${A11Y_AXE_SHA256})`); return; }
    a11ySrc = src;
  }
  const found = stats.a11y = { screens: {}, axe: A11Y_AXE_VERSION, excluded: [] };
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const scan = async (key, what) => {
    // The file itself is the evaluated script (not an eval() inside the page), so the page's CSP does not apply to it.
    const ok = (await run(`a11y:${key}:has-axe`, `typeof axe !== 'undefined'`, 10)) || (await run(`a11y:${key}:inject`, `${a11ySrc}\n;typeof axe !== 'undefined'`, 10));
    if (ok !== true) { fail(key, 'axe-core did not load on this page'); return; }
    const v = await run(`a11y:${key}:scan`, A11Y_RUN, 10);
    if (!v || !Array.isArray(v.rules)) { fail(key, 'the scan returned nothing'); return; }
    // A rule that errored decided nothing: its findings would be missing, not passed.
    const broke = [...new Set((v.unsure || []).filter(r => r.nodes.some(n => /Axe encountered an error/.test(n.why))).map(r => r.id))];
    if (broke.length) fail(key, `axe-core errored in ${broke.join(', ')} on this screen: those rules decided nothing`);
    const keep = list => list.map(r => ({ ...r, nodes: r.nodes.filter(n => { const x = A11Y_EXCLUDE.find(e => e.rule === r.id && e.html.test(n.html)); if (x) found.excluded.push({ screen: key, rule: r.id, target: n.target }); return !x; }) })).filter(r => r.nodes.length);
    found.screens[key] = { what, rules: keep(v.rules), unsure: keep(v.unsure || []), errored: broke };
  };
  // A clean start (R1-4): in a full walk the other areas leave storage behind (a picked path, a pinned card, a
  // remembered game choice). Nothing is restored afterwards: this area runs last.
  await run('a11y:clear-storage', `(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* none */ } return 1; })()`, 10);
  /* Sign-in: a fresh page, not signed in. Behind the wall the Firebase SDK cannot load, so the page would show its
     "could not load" screen instead of the sign-in screen (tools/chrome-wall.mjs). For this one page a local stub
     of the SDK's globals answers "signed out" (A11Y_SIGNED_OUT_FIREBASE); then the stub is taken out and the page
     reloaded without it, and the dev bypass signs in below as the walk's boot does. */
  const fbStub = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: A11Y_SIGNED_OUT_FIREBASE });
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  // R2-6: sign-in has its identity check too: the sign-in panel shown, the app not.
  const si = await run('a11y:en:sign-in:is', `(() => { const p = document.getElementById('auth-signin'), app = document.getElementById('app');
    return { ok: !!p && !p.hidden && p.getClientRects().length > 0 && !!app && getComputedStyle(app).display === 'none', lang: document.documentElement.lang }; })()`, 10);
  if (!si || !si.ok || si.lang !== 'en') fail('en:sign-in', `the screen is not the sign-in screen in en: ${JSON.stringify(si)}`);
  else await scan('en:sign-in', 'the sign-in screen');
  try { await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: fbStub.identifier }); } catch { /* best effort */ }
  await page.send('Page.navigate', { url: base + '/index.html' });
  await sleep(3500); await pageLoaded(page);
  await run('a11y:devBypass', 'devBypass()', 3500);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].step === 'a11y:devBypass' && /ResizeObserver loop/.test(events[i].text)) events.splice(i, 1);
  await run('a11y:load-coach', `ensureCoachJs()`, 1500);
  const setId = await run('a11y:pick-set', `(SETS.find(s => s.id === 'm4w1') || SETS[0]).id`, 10);
  const cardId = await run('a11y:pick-card', `(CLASS_ACTIVITIES.find(a => a.view === 'card' && !a.teacherOnly && (caIsVisible(a) || caIsPlayAlongOnly(a))) || {}).id || null`, 10);
  if (!setId || !cardId) fail('pick', `no lesson set (${setId}) or no practice card (${cardId}) to scan`);
  // The screens added 2026-12-05 (website-ideas item 13) pick what they open the same way, and fail the same way.
  const pick2 = await run('a11y:pick-more', `({ check: (CLASS_ACTIVITIES.find(a => a.kind === 'check' && !a.teacherOnly && caIsVisible(a)) || {}).id || null,
    gated: (SETS.flatMap(w => (w.skills || []).map(k => ({ w: w.id, k: k.id }))).find(x => skillIsCoachGated(x.k)) || null),
    review: (MODULE_REVIEWS[(SETS.find(s => s.id === ${JSON.stringify(setId)}) || {}).moduleNum] ? (SETS.find(s => s.id === ${JSON.stringify(setId)}) || {}).moduleNum : null),
    cc2: typeof CC_PROGRESSIONS === 'undefined' ? -1 : CC_PROGRESSIONS.findIndex(p => !p.random && p.chords.length === 2) })`, 10) || {};
  const checkId = pick2.check || null, gated = pick2.gated || null, reviewNum = pick2.review || null, cc2 = pick2.cc2 == null ? -1 : pick2.cc2;
  if (!checkId || !gated || !reviewNum || cc2 < 0) fail('pick', `no exit check (${checkId}), no skill with a check-off gate (${JSON.stringify(gated)}), no Module Review for the set's module (${reviewNum}) or no 2-chord Change Up loop (${cc2}) to scan`);
  const J = JSON.stringify;
  /* Each screen: how to open it, and what must be true before it is scanned (R1-5: the Spanish "list" was the card
     the English pass left open). `top` = the full-page screens that may be open: exactly the named one, or none. */
  const TOPS = ['songs-screen', 'my-progress-screen', 'class-activities-screen', 'games-screen', 'live-quiz-screen'];
  const only = id => `(${J(TOPS)}.filter(x => { const e = document.getElementById(x); return e && !e.hidden; }).join() === ${J(id || '')})`;
  const screens = [
    ['lesson', `a lesson set (${setId})`, `(() => { closeTopPanels(); const s = SETS.find(x => x.id === ${J(setId)}); onModuleChange(s.moduleNum); activateSet(s.id); switchTabById(s.id, LESSON_TAB, true); return 1; })()`,
      `${only('')} && !!document.querySelector('#${setId}-' + LESSON_TAB + '.tab-panel.active')`],
    ['checklist', `its checklist (${setId})`, `(switchTabById(${J(setId)}, 'checklist', true), 1)`, `${only('')} && !!document.querySelector('#${setId}-checklist.tab-panel.active')`],
    ['songs', 'the Songs hub', `(openSongsScreen(), 1)`, only('songs-screen')],
    ['class-activities', 'the In-Class Activities list, no card open', `(openClassActivitiesScreen(), caOpenId && caCloseOpen(), 1)`, `${only('class-activities-screen')} && !caOpenId && !document.querySelector('.ca-card[open]')`],
    ['practice-card', `a practice card open (${cardId})`, `(caFocusActivity(${J(cardId)}), 1)`, `${only('class-activities-screen')} && !!document.querySelector('.ca-card[open][data-id=${J(cardId)}]')`],
    ['my-progress', 'My progress', `(caOpenId && caCloseOpen(), openMyProgressScreen(), 1)`, `${only('my-progress-screen')} && !caOpenId`],
    ['live-game', 'the live game, no game running', `(lqSession = null, openLiveQuizScreen(), lqRenderStudent(), 1)`, `${only('live-quiz-screen')} && !document.querySelector('#live-quiz-body .lq-choice')`],
    ['live-game-question', 'the live game, a question open', `(() => { lqSession = { sessionId: 'a11y-made-up', state: 'question', quizId: LQ_DEFAULT_QUIZ, qIndex: 0, totalQ: 5, limitSec: 20 }; lqMyAnswer = null; lqRenderStudent(); return 1; })()`,
      `${only('live-quiz-screen')} && !!document.querySelector('#live-quiz-body .lq-choice')`],
    ['games-hub', 'the Games hub', `(() => { lqSession = null; closeLiveQuizScreen(); openGamesScreen(); gamesShow('hub'); return 1; })()`, `${only('games-screen')} && !!document.querySelector('#games-panel .games-card')`],
    ['game-setup', 'a game set-up (Change Up)', `(gamesShow('cc'), 1)`, `${only('games-screen')} && !!document.querySelector('#cc-body .coach-start') && !document.querySelector('#games-panel .games-card')`],
    /* Added 2026-12-05 (website-ideas item 13): games mid-play, the tuner, the pop-ups a student opens most, Module
       Review and an exit check. A 5th entry = the dialogs that must be open (by id, or class for the overlays with
       no id on the dialog itself): exactly those, nothing else. Each opener first shuts what the one before left. */
    // The card clock is stopped once the question is up, so the scan sees the question, never the time-up reveal.
    ['game-play-tap', 'a tap-only game mid-play (Chord Blitz, name it, a question up)', `(() => { gamesShow('blitz'); cbPickDir('name'); document.querySelector('#cb-body .coach-start').click(); clearInterval(cbTick); cbTick = null; return 1; })()`,
      `${only('games-screen')} && document.querySelectorAll('#cb-body .cb-answer').length === 4 && cb.phase === 'play' && !cb.locked`],
    /* Change Up playing: started for real (the fake mic of the walk's Chrome), halted at its count-in and drawn as
       play, like powerSwitchWalk's pair-play. */
    ['game-play-chords', 'a chord game mid-play (Change Up, a 2-chord loop)', `(async () => { cbStop(); gamesShow('cc'); ccPickProg(${cc2}); ccStart(); const t0 = Date.now();
      while (!(cc && cc.phase === 'countin') && Date.now() - t0 < 8000) await new Promise(r => setTimeout(r, 50));
      if (!cc || cc.phase !== 'countin') return 'stuck at ' + (cc && cc.phase);
      cancelAnimationFrame(ccRaf); ccRaf = null; (cc.timeouts || []).forEach(clearTimeout); cc.phase = 'play'; ccRenderPlay(); return 1; })()`,
      `${only('games-screen')} && cc.phase === 'play' && !!document.querySelector('#cc-body .coach-stop') && !!document.getElementById('cc-chord')`],
    ['tuner', 'the tuner open (on the lesson set)', `(() => { ccStop(); closeGamesScreen(); ${A11Y_SHUT} togglePopup('tuner'); return 1; })()`,
      `${only('')} && document.getElementById('tuner-popup').classList.contains('open')`, ['tuner-popup']],
    ['metronome', 'the metronome pop-up', `(() => { ${A11Y_SHUT} togglePopup('metro'); return 1; })()`, `${only('')} && document.getElementById('metro-popup').classList.contains('open')`, ['metro-popup']],
    ['timer', 'the practice timer pop-up', `(() => { ${A11Y_SHUT} togglePopup('timer'); return 1; })()`, `${only('')} && document.getElementById('timer-popup').classList.contains('open')`, ['timer-popup']],
    ['search', 'Search, with results for "chord"', `(async () => { ${A11Y_SHUT} openSearchPanel(); const t0 = Date.now(); let i;
      while (!(i = document.getElementById('search-input')) && Date.now() - t0 < 5000) await new Promise(r => setTimeout(r, 50));
      i.value = 'chord'; runSearch(i.value);
      while (!document.querySelector('#search-results .search-hit') && Date.now() - t0 < 8000) { await new Promise(r => setTimeout(r, 100)); runSearch(i.value); }
      return 1; })()`, `${only('')} && !document.getElementById('search-panel').hidden && !!document.querySelector('#search-results .search-hit')`],
    ['report-problem', 'the Report a problem pop-up', `(() => { ${A11Y_SHUT} openIssueModal(); return 1; })()`, `${only('')} && !!document.querySelector('#issue-overlay .daily5-modal')`, ['daily5-modal']],
    ['check-off-gate', 'the check-off gate (a skill with a Listening Coach check)', `(() => { ${A11Y_SHUT} openCoachGate(${J(gated && gated.k)}, ${J(gated && gated.w)}); return 1; })()`,
      `${only('')} && !!document.querySelector('#coach-gate-overlay .daily5-modal')`, ['daily5-modal']],
    // onModuleChange is async and opens its restore set at its end: awaited, with the review as that set.
    ['module-review-popup', `the Module Review heads-up pop-up (module ${reviewNum})`, `(async () => { ${A11Y_SHUT} await onModuleChange(${J(reviewNum)}, 'mr' + ${J(reviewNum)}); return 1; })()`,
      `${only('')} && !!document.querySelector('#mr-assess-overlay .mr-assess-modal')`, ['daily5-modal mr-assess-modal']],
    ['module-review', `Module Review (module ${reviewNum})`, `(async () => { ${A11Y_SHUT} await onModuleChange(${J(reviewNum)}, 'mr' + ${J(reviewNum)}); closeMrAssess(); return 1; })()`,
      `${only('')} && !!document.querySelector('#week-panels .week-panel[data-id="mr' + ${J(reviewNum)} + '"]') && activeWeekPanel() && activeWeekPanel().dataset.id === 'mr' + ${J(reviewNum)}`],
    ['exit-check', `an exit check mid-question (${checkId})`, `(() => { ${A11Y_SHUT} openClassActivitiesScreen(); caFocusActivity(${J(checkId)}); ecStart(${J(checkId)}); return 1; })()`,
      `${only('class-activities-screen')} && !!document.querySelector('.ca-card[open][data-id=${J(checkId)}] .ec-q')`],
  ];
  for (const lang of LANGS) {
    await run(`a11y:${lang}:lang`, `setLang('${lang}')`, 600);
    for (const [name, what, expr, want, dialogs = []] of screens) {
      if (!setId && (name === 'lesson' || name === 'checklist' || name === 'tuner')) continue;
      if (!cardId && name === 'practice-card') continue;
      // A missing pick is already a 'pick' event (above).
      if ((!checkId && name === 'exit-check') || (!gated && name === 'check-off-gate') || (!reviewNum && name.startsWith('module-review')) || (cc2 < 0 && name === 'game-play-chords')) continue;
      const opened = await run(`a11y:${lang}:${name}:open`, expr, 900);
      if (opened == null) continue;   // a step that threw is already an event
      if (opened !== 1) { fail(`${lang}:${name}`, `"${what}" did not open: ${JSON.stringify(opened)}`); continue; }
      // No tool popup or other dialog may be open on top but the screen's own (`dialogs`), and the page must be in this language.
      // Limits (R2-8): it sees only .tool-popup.open and visible [role="dialog"] elements (the Games and live-game
      // screens are dialogs by role and are judged by `want` instead); an overlay with neither (the resource viewer's
      // backdrop, the nav drawer, a toast) is not seen, and it cannot tell a dialog that is on screen but behind.
      const st = await run(`a11y:${lang}:${name}:is`, `(() => { const ok = ${want}; const dlg = [...document.querySelectorAll('.tool-popup.open, [role="dialog"]:not([hidden]):not(.games-screen)')].filter(e => e.getClientRects().length).map(e => e.id || e.className);
        return { ok, lang: getLang(), htmlLang: document.documentElement.lang, dlg, tops: ${J(TOPS)}.filter(x => { const e = document.getElementById(x); return e && !e.hidden; }), card: typeof caOpenId === 'undefined' ? null : caOpenId, set: (document.querySelector('.week-panel.active') || { dataset: {} }).dataset.id || null }; })()`, 10);
      if (!st || !st.ok || st.lang !== lang || st.htmlLang !== lang || J(st.dlg) !== J(dialogs)) { fail(`${lang}:${name}`, `the screen is not "${what}" in ${lang}: ${J(st)}`); continue; }
      await scan(`${lang}:${name}`, what);
    }
    await run(`a11y:${lang}:close`, `(!document.getElementById('games-screen').hidden && document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 1)`, 400);
  }
  await run('a11y:lang-en', `setLang('en')`, 400);
  // One Song Journey page, English (the walk has no Spanish Journey pages).
  const loaded = new Promise(r => page.on(m => { if (m === 'Page.loadEventFired') r(); }));
  await page.send('Page.navigate', { url: base + '/tabs/luna.html' });
  await Promise.race([loaded, sleep(15000)]);
  await sleep(1500);
  // R2-6: the Journey page has its identity check too: this page, and its Spanish-ready lines are there.
  const jp = await run('a11y:en:journey-luna:is', `({ ok: location.pathname.endsWith('/tabs/luna.html') && !!document.querySelector('[data-es]'), lang: document.documentElement.lang, path: location.pathname })`, 10);
  if (!jp || !jp.ok || jp.lang !== 'en') fail('en:journey-luna', `the screen is not the Luna Song Journey page in en: ${JSON.stringify(jp)}`);
  else await scan('en:journey-luna', 'a Song Journey page (Luna)');
  await page.send('Emulation.clearDeviceMetricsOverride');
}
/* After the walk: print the findings, write --a11y-out, compare with the pinned baseline. Returns the ratchet's
   error events (one per new signature) and the refusal of an English-only --a11y-write-baseline. */
function a11yReport(found) {
  const out = [], screens = Object.keys(found.screens);
  const byRule = new Map();
  for (const key of screens) for (const v of found.screens[key].rules) {
    const r = byRule.get(v.id) || { id: v.id, impact: v.impact, help: v.help, count: 0, screens: new Set(), targets: [] };
    r.count += v.nodes.length; r.screens.add(key);
    for (const n of v.nodes) if (!r.targets.includes(n.target)) r.targets.push(n.target);
    byRule.set(v.id, r);
  }
  const RANK = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const rules = [...byRule.values()].sort((a, b) => (RANK[a.impact] ?? 4) - (RANK[b.impact] ?? 4) || b.count - a.count);
  for (const r of rules) say(`a11y: ${r.id} (${r.impact}) — ${r.count} element${r.count === 1 ? '' : 's'} (${r.targets.length} distinct) on ${r.screens.size} screen${r.screens.size === 1 ? '' : 's'}: ${r.targets.slice(0, 3).join(' | ').slice(0, 300)}`);
  const total = rules.reduce((s, r) => s + r.count, 0);
  say(`a11y: ${rules.length} rules with findings, ${total} elements, on ${screens.filter(k => found.screens[k].rules.length).length} of ${screens.length} screens scanned (axe-core ${found.axe}${LANGS.length === 1 ? ', English only' : ''})`);
  say(`a11y: not scanned: ${A11Y_NOT_SCANNED}`);
  const unsure = screens.flatMap(k => (found.screens[k].unsure || []).map(v => [v.id, v.nodes.length]));
  if (unsure.length) { const by = {}; for (const [id, n] of unsure) by[id] = (by[id] || 0) + n; say(`a11y: not decided by axe (incomplete; listed in --a11y-out, never counted): ${Object.entries(by).map(([id, n]) => `${id} ${n}`).join(', ')}`); }
  if (found.excluded && found.excluded.length) say(`a11y: left out on purpose (A11Y_EXCLUDE, each with its reason): ${found.excluded.length} element${found.excluded.length === 1 ? '' : 's'} (${[...new Set(found.excluded.map(x => x.rule + ' ' + x.target))].join(', ')})`);
  const A11Y_OUT = opt('--a11y-out');
  if (A11Y_OUT) { try { writeFileSync(A11Y_OUT, JSON.stringify(found, null, 1)); say(`a11y: every finding written to ${A11Y_OUT}`); } catch (e) { console.error(`a11y: could not write ${A11Y_OUT}: ${e.message}`); } }
  // This run by signature: rule|signature → { rule, sig, screens: Set, html }.
  const now = new Map();
  for (const key of screens) for (const v of found.screens[key].rules) for (const n of v.nodes) {
    const sig = a11ySig(n.target, n.html, key), id = `${v.id}|${sig}`;
    const e = now.get(id) || { rule: v.id, sig, screens: new Set(), html: n.html, target: n.target };
    e.screens.add(key); now.set(id, e);
  }
  let pinned = null;
  try { pinned = JSON.parse(readFileSync(A11Y_BASELINE, 'utf8')); } catch { /* none yet */ }
  const pinnedOk = pinned && pinned.version === 2 && pinned.findings && typeof pinned.findings === 'object' && Array.isArray(pinned.screens);   // R2-1: no screens list = unreadable, not a crash
  const flat = h => String(h || '').replace(/\s+/g, ' ').slice(0, 110);
  if (args.includes('--a11y-write-baseline')) {
    // R1-11: a baseline from an English-only run would drop every Spanish screen.
    if (LANGS.length === 1) { out.push({ step: 'a11y:write-baseline', kind: 'a11y-setup', text: '--a11y-write-baseline refuses an --en-only run: the Spanish screens would drop out of the baseline. Run it in both languages.' }); return out; }
    const doc = { _about: `The accessibility scan's baseline (tools/smoke.mjs, area a11y): the findings on ${new Date().toLocaleDateString('en-CA')} as signatures (a rule and the element's selector without positions or attribute values; see a11ySig). A new signature fails once the ratchet is on; the screens and markup only name it. Rewrite with: node tools/smoke.mjs --only a11y --a11y-write-baseline (both languages).`,
      version: 2, axe: found.axe, screens: [...screens].sort(), findings: {} };
    for (const id of [...now.keys()].sort()) { const e = now.get(id); doc.findings[id] = { screens: [...e.screens].sort(), html: flat(e.html) }; }
    const before = pinnedOk ? new Set(Object.keys(pinned.findings)) : new Set();
    for (const id of Object.keys(doc.findings)) if (!before.has(id)) say(`a11y: baseline ADDS ${id} (on ${doc.findings[id].screens.length} screen${doc.findings[id].screens.length === 1 ? '' : 's'}: ${doc.findings[id].screens.join(', ')})`);
    for (const id of before) if (!(id in doc.findings)) say(`a11y: baseline DROPS ${id}`);
    writeFileSync(A11Y_BASELINE, JSON.stringify(doc, null, 1) + '\n');
    say(`a11y: baseline written to ${A11Y_BASELINE} (${screens.length} screens, ${now.size} signatures)`);
    return out;
  }
  const ratchet = A11Y_RATCHET || args.includes('--a11y-ratchet');
  // R1-1 (2026-11-27): with the ratchet on, a missing, unreadable (conflict markers) or wrong-version baseline is an
  // error, never a silent pass.
  if (!pinnedOk) {
    // R2-2: rewriting it from this tree would pin every new finding, so restore the file first.
    const text = `no readable baseline (version 2) at ${A11Y_BASELINE} — nothing to compare. Restore it from git (git checkout -- tools/a11y-baseline.json; a merge conflict: keep one side whole); write a new one with --a11y-write-baseline (both languages) only when none was ever pinned, since that records every finding of this tree`;
    if (ratchet) out.push({ step: 'a11y:baseline', kind: 'a11y-setup', text: `${text}; the ratchet is on, so this fails the run` });
    else say(`a11y: ${text}`);
    return out;
  }
  const missing = pinned.screens.filter(k => !screens.includes(k));
  /* A baseline screen in a language this run walked that was not scanned (2026-12-05): the screen failed to open, or
     was dropped from a11yWalk. With the ratchet on that is an error, so a screen cannot stop being scanned unseen;
     a screen taken out on purpose leaves the baseline through --a11y-write-baseline. The other language's screens
     (an --en-only run) are only listed. */
  const lost = missing.filter(k => LANGS.includes(k.slice(0, k.indexOf(':'))));
  if (missing.length) say(`a11y: ${missing.length} baseline screen${missing.length === 1 ? '' : 's'} not scanned in this run (not compared): ${missing.join(', ')}`);
  if (lost.length && ratchet) out.push({ step: 'a11y:screens', kind: 'a11y-setup', text: `${lost.length} screen${lost.length === 1 ? '' : 's'} in the baseline ${lost.length === 1 ? 'was' : 'were'} not scanned in a language this run walked: ${lost.join(', ')} — a screen that did not open (see its own event) or was dropped from a11yWalk; a screen removed on purpose leaves the baseline with --a11y-write-baseline` });
  let fresh = 0, gone = 0;
  for (const [id, e] of now) {
    if (pinned.findings[id]) continue;
    fresh++;
    // ONE event per new signature, however many screens show it (R1-3).
    const text = `new ${e.rule}: ${e.sig} on ${e.screens.size} screen${e.screens.size === 1 ? '' : 's'} (${[...e.screens].join(', ')}): ${flat(e.html)}`;
    if (ratchet) out.push({ step: `a11y:${[...e.screens][0]}`, kind: 'a11y-new', text });
    else say(`a11y: (ratchet off) would fail: ${text}`);
  }
  for (const [id, b] of Object.entries(pinned.findings)) {
    if (now.has(id) || !b.screens.every(k => screens.includes(k))) continue;   // still there, or not every one of its screens was scanned
    // R2-7: on a screen where this rule ERRORED it decided nothing, so "gone" there means nothing.
    const rule = id.slice(0, id.indexOf('|'));
    if (b.screens.some(k => (found.screens[k].errored || []).includes(rule))) { say(`a11y: ${id} not judged: ${rule} errored on ${b.screens.filter(k => (found.screens[k].errored || []).includes(rule)).join(', ')}`); continue; }
    gone++; say(`a11y: ${id} is gone from all ${b.screens.length} of its screens — the baseline can be lowered`);
  }
  say(`a11y: against the baseline: ${fresh} new signature${fresh === 1 ? '' : 's'}, ${gone} gone (ratchet ${ratchet ? 'ON: a new one is an error' : 'off: report only'})`);
  return out;
}

/* A walk that throws is ONE error event ("walk-stopped", naming the walk, the step it was on and the message), and
   the walks after it still run (2026-11-16). A step that fails gives null (run() below), and a line that then reads
   a property of it throws. Until then that throw left walk(), and the whole run ended with "could not run" (exit 2)
   and NO list of errors: with --baseline that happened on any <ref> that lacks something a newer walk expects,
   exactly when this checkout had errors to sort. A stopped walk may leave what it changed (a window size, a stub)
   for the walks after it: read the first walk-stopped line first. node tools/smoke.mjs --self-test proves it. */
async function tryWalk(name, fn, events, where) {
  try { await fn(); }
  catch (e) { events.push({ step: `${name} (at ${where()})`, kind: 'walk-stopped', text: String((e && e.message) || e).split('\n')[0].slice(0, 300) }); }
}
/* What this checkout ADDS to the baseline's errors (all of them with no baseline). A baseline error is "the same"
   when kind + step-without-language + text match; a bad-handler count that grew is new. */
function newErrors(now, base) {
  const norm = e => `${e.kind}|${e.step.replace(/^(en|es):/, '')}|${e.kind === 'bad-handler' ? '' : e.text}`;
  const baseCount = new Map(); (base ? base.errors : []).forEach(e => baseCount.set(norm(e), Math.max(baseCount.get(norm(e)) || 0, e.kind === 'bad-handler' ? +e.text : 1)));
  return base ? now.errors.filter(e => (e.kind === 'bad-handler' ? +e.text : 1) > (baseCount.get(norm(e)) || 0)) : now.errors;
}
async function walk(base, chromePort, label) {
  mark(`${label}: opening the page`);
  const page = await openPage(chromePort);
  mark(`${label}: boot (loading index.html)`);
  let step = 'boot'; const events = []; const stats = { sets: 0, modules: 0, games: 0, buttons: 0 };
  page.on((method, p) => {
    if (method === 'Runtime.exceptionThrown') { const d = p.exceptionDetails; events.push({ step, kind: 'exception', text: (d.exception && (d.exception.description || d.exception.value)) || d.text }); }
    else if (method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'warning')) events.push({ step, kind: 'console.' + p.type, text: p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300) });
    else if (method === 'Log.entryAdded' && p.entry.level === 'error') events.push({ step, kind: 'log.error', text: (p.entry.text + ' ' + (p.entry.url || '')).slice(0, 300) });
  });
  await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable');
  const run = async (name, expr, wait = 250) => {
    step = name; mark(`${label}: ${name}`);
    try { const v = await page.evalJs(expr); await sleep(wait); return v; }
    catch (e) { events.push({ step: name, kind: 'step-failed', text: String(e.message).split('\n')[0].slice(0, 300) }); return null; }
  };
  const tw = (name, fn) => tryWalk(name, fn, events, () => step);   // every named walk below goes through it
  const loaded = new Promise(r => page.on(m => { if (m === 'Page.loadEventFired') r(); }));
  await page.send('Page.navigate', { url: `${base}/index.html` });
  await Promise.race([loaded, sleep(15000)]);
  await sleep(3000);
  if (!(await run('dev-bypass-present', SITE_BOOTED))) events.push({ step: 'boot', kind: 'step-failed', text: 'no dev bypass button — the page did not boot' });
  await run('devBypass', `devBypass()`, 3500);
  if (!(await run('app-visible', `getComputedStyle(document.getElementById('app')).display !== 'none'`))) events.push({ step: 'boot', kind: 'step-failed', text: 'the app did not open after the dev bypass' });

  const sets = (await run('list-sets', `SETS.map(s => ({ id: s.id, m: s.moduleNum || s.module || null }))`, 50)) || [];
  const modules = [...new Set(sets.map(s => s.m).filter(Boolean))].sort((a, b) => a - b);
  if (ON.sets) { stats.sets = sets.length; stats.modules = modules.length; }
  if (ON.sets) for (const lang of LANGS) {
    await run(`${lang}:lang`, `setLang('${lang}')`, 600);
    for (const m of modules) {
      await run(`${lang}:module-${m}`, `onModuleChange(${m})`, 350);
      for (const s of sets.filter(x => x.m === m)) {
        await run(`${lang}:set-${s.id}`, `activateSet(${JSON.stringify(s.id)})`, 120);
        // Every lesson ▶ button's handler must compile (the bug that shipped dead for weeks).
        // Panels from earlier sets stay on the page, so count each distinct handler once.
        const r = await run(`${lang}:buttons-${s.id}`, `(() => { const seen = (window.__gcSeen = window.__gcSeen || new Set()); let n = 0, bad = 0; document.querySelectorAll('#week-panels [onclick]').forEach(b => { const h = b.getAttribute('onclick'); if (seen.has(h)) return; seen.add(h); n++; try { new Function(h); } catch (e) { bad++; } }); return { n, bad }; })()`, 10);
        if (r) { stats.buttons += r.n; if (r.bad) events.push({ step: `${lang}:buttons-${s.id}`, kind: 'bad-handler', text: String(r.bad) }); }
      }
    }
  }
  await run('lang-en', `setLang('en')`, 600);
  if (ON.sets) await tw('lessonTwoColWalk', () => lessonTwoColWalk(page, run, events, stats));
  if (ON.sets) await tw('railDefaultWalk', () => railDefaultWalk(page, run, events, stats, base));
  await tw('landingBackWalk', () => landingBackWalk(page, run, events, stats, base));   // boot, every walk: the landing and Back (2026-12-08)
  await run('load-coach', `ensureCoachJs()`, 1500);   // coach.js (the games) is lazy-loaded
  for (const [name, expr] of [['songs', `openSongsScreen()`], ['class-activities', `openClassActivitiesScreen()`], ['my-progress', `openMyProgressScreen()`], ['games-hub', `openGamesScreen()`]]) await run(name, expr, 900);
  if (ON.games) {   // ── area: games (to the optional edge) ──
  /* The Games screen has two looks (2026-12-20, coach-hub.js gamesSyncTopbar). The hub (the list) is an in-column
     page: header and rail on screen, no exit button ("Main site" is gone, the rail is the way out), no focus trap,
     role "region". A game that RUNS fills the same column (.games-playing; since 2026-12-30 no dialog, no aria-modal, no
     body.games-open), header and rail still on screen, with "All games" back to the hub. Clicked for real; Escape (below) still goes back. */
  const exits = await run('games-exits', `(() => {
    const vis = id => { const b = document.getElementById(id); return !!b && !b.hidden && b.getClientRects().length > 0; };
    const shown = sel => { const e = document.querySelector(sel); const r = e && e.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0; };
    const sc = () => document.getElementById('games-screen');
    const look = () => ({ all: vis('games-all-btn'), inColumn: sc().classList.contains('games-in-column'), playing: sc().classList.contains('games-playing'),
      pos: getComputedStyle(sc()).position, role: sc().getAttribute('role'), modal: sc().getAttribute('aria-modal'), bodyOpen: document.body.classList.contains('games-open') });
    openGamesScreen();
    const out = { hub: { ...look(), noMainBtn: !document.getElementById('games-main-btn'), header: shown('.header'), rail: shown('.rail'), cards: !!document.querySelector('#games-panel .games-card') } };
    gamesShow('blitz'); out.game = { ...look(), header: shown('.header'), rail: shown('.rail') };
    { const r = sc().getBoundingClientRect(), h = document.querySelector('.header').getBoundingClientRect(), n = document.querySelector('.rail').getBoundingClientRect();
      out.game.beside = r.top >= h.bottom - 1 && r.left >= n.right - 1; out.game.named = document.getElementById('games-now').textContent.trim() === t('games.cb.title'); }
    out.labels = [document.getElementById('games-all-btn').textContent.trim()];
    document.getElementById('games-all-btn').click();
    out.afterAll = { open: !sc().hidden, hub: !!document.querySelector('#games-panel .games-card'), ...look() };
    gamesShow('blitz'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return out;
  })()`, 600);
  const gamesClosed = await run('games-main-closed', `document.getElementById('games-screen').hidden`, 400);
  /* Escape goes back to the page Games was opened FROM (2026-11-02), not
     all the way to the lesson: In class → Games → Escape lands on In class.
     Through the real hash router, since that is where the bug lived. */
  await run('games-from-ca-reset', `(() => { history.replaceState(null, '', location.pathname + location.search); routeExploreHash(); })()`, 600);
  await run('games-from-ca-open-ca', `goExploreHash('class-activities')`, 900);
  await run('games-from-ca-open-games', `goExploreHash('games')`, 900);
  await run('games-from-ca-main', `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`, 900);
  const backTo = await run('games-from-ca-where', `({ hash: location.hash, ca: !document.getElementById('class-activities-screen').hidden, games: !document.getElementById('games-screen').hidden })`, 50);
  if (backTo && (backTo.hash !== '#class-activities' || !backTo.ca || backTo.games)) events.push({ step: 'games-exits', kind: 'games-exits', text: `In class → Games → Escape landed on ${JSON.stringify(backTo)} (want In class open, games closed)` });
  /* The Games list sits beside the rail, so the rail's tools can be open with it (2026-12-21 review). Escape aimed at a
     tool popup closes the popup only; the next Escape, with focus in the Games screen, goes back as above. The rail's
     Games button, tapped on the list, keeps the page (like Songs and My progress). A game closed from outside (Back)
     leaves no dialog claim on the hidden screen. */
  await run('games-popup-reset', `(() => { history.replaceState(null, '', location.pathname + location.search); routeExploreHash(); })()`, 600);
  await run('games-popup-open-ca', `goExploreHash('class-activities')`, 900);
  await run('games-popup-open-games', `goExploreHash('games')`, 900);
  await run('games-popup-open-metro', `(togglePopup('metro'), 1)`, 400);
  const popState = () => `({ hash: location.hash, games: !document.getElementById('games-screen').hidden, metro: document.getElementById('metro-popup').classList.contains('open'), focusIn: document.getElementById('games-screen').contains(document.activeElement) })`;
  const popOpen = await run('games-popup-state', popState(), 50);
  await run('games-popup-escape', `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`, 700);
  const popEsc = await run('games-popup-after', popState(), 50);
  if (!popOpen || !popOpen.metro || popOpen.hash !== '#games' || !popOpen.games) events.push({ step: 'games-popup', kind: 'games-popup', text: `the Metronome popup did not open beside the Games list: ${JSON.stringify(popOpen)}` });
  else if (popEsc.hash !== '#games' || !popEsc.games || popEsc.metro) events.push({ step: 'games-popup', kind: 'games-popup', text: `Escape in the Metronome popup must close the popup and keep the Games list (got ${JSON.stringify(popEsc)})` });
  await run('games-popup-tap', `document.getElementById('games-btn').click()`, 700);
  const popTap = await run('games-popup-tap-state', popState(), 50);
  if (popTap.hash !== '#games' || !popTap.games) events.push({ step: 'games-popup', kind: 'games-popup', text: `tapping the Games rail button on the Games list must keep the page (got ${JSON.stringify(popTap)})` });
  const popBtn = await run('games-popup-btn', `({ exp: document.getElementById('games-btn').hasAttribute('aria-expanded'), ctl: document.getElementById('games-btn').hasAttribute('aria-controls'), cur: document.getElementById('games-btn').getAttribute('aria-current') })`, 50);
  if (popBtn.exp || popBtn.ctl || popBtn.cur !== 'page') events.push({ step: 'games-popup', kind: 'games-popup', text: `the Games rail button is navigation like Songs: no aria-expanded / aria-controls, aria-current=page on the list (got ${JSON.stringify(popBtn)})` });
  await run('games-popup-focus', `(document.getElementById('games-btn').focus(), 1)`, 100);   // where focus is after the tap above: the rail's own button, outside the list and outside every tool popup
  await run('games-popup-escape2', `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`, 900);
  const popBack = await run('games-popup-back', popState(), 50);
  if (popBack.hash !== '#class-activities' || popBack.games) events.push({ step: 'games-popup', kind: 'games-popup', text: `Escape with focus on the rail's Games button (not in a tool popup) must still go back to In class (got ${JSON.stringify(popBack)})` });
  const hiddenGame = await run('games-popup-hidden', `(() => { gamesShow('blitz'); const sc = document.getElementById('games-screen'); sc.hidden = false; gamesClosePanel(); return { hidden: sc.hidden, role: sc.getAttribute('role'), modal: sc.getAttribute('aria-modal'), playing: sc.classList.contains('games-playing') }; })()`, 100);
  if (hiddenGame.role === 'dialog' || hiddenGame.modal || hiddenGame.playing) events.push({ step: 'games-popup', kind: 'games-popup', text: `a closed Games screen must not still claim to be a modal dialog (got ${JSON.stringify(hiddenGame)})` });
  /* The games that are not in the panel stay in the site too (2026-12-30): the Tuning Simulator in its frame, from its
     card and from a link in a step's text (over the step, Back to it), and Open Chord Practice's animator. The tuner
     opened from the rail beside a game stops it and leaves its own first screen up. */
  const inSite = await run('games-in-site', `(async () => {
    if (typeof simLinkRestored === 'function') return null;   // the baseline before 2026-12-30, where they left the page
    const wait = async (f, ms = 15000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 60)); return !!f(); };
    const beside = el => { const r = el.getBoundingClientRect(), h = document.querySelector('.header').getBoundingClientRect(), n = document.querySelector('.rail').getBoundingClientRect(); return h.height > 0 && n.width > 0 && r.width > 0 && r.top >= h.bottom - 1 && r.left >= n.right - 1; };
    const sim = () => { const f = document.querySelector('.sim-frame'); return !!(f && f.contentWindow && f.contentWindow.TuningSim); };
    const fits = () => { const f = document.querySelector('.sim-frame'), d = f.contentDocument.scrollingElement; return d.scrollHeight <= d.clientHeight && getComputedStyle(f.contentDocument.querySelector('.crumb')).display === 'none'; };
    const out = {}, here = location.pathname;
    await ensureCoachJs(); openGamesScreen(); gamesOpenGame('tuningsim');
    out.simCard = await wait(sim) && beside(document.querySelector('.sim-frame')) && (innerHeight < 657 || fits());
    gamesShow('hub'); out.simGone = !document.querySelector('.sim-frame');
    gamesOpenGame('fvnext'); document.querySelector('#fvn-body [data-fvn=drill]').click();
    out.animator = await wait(() => document.querySelector('#fv-root .fv-stage')) && beside(document.getElementById('fv-root')) && !document.getElementById('fv-root').hasAttribute('aria-modal') && !document.getElementById('app').inert;
    /* Escape with the focus outside it (a click on the header): it closes, and Games under it stays. */
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    out.animatorClosed = !document.getElementById('games-screen').hidden && !document.getElementById('fv-root') && !!document.querySelector('#fvn-body [data-fvn=drill]') && !document.querySelector('.main > [inert]');
    gamesOpenGame('blitz'); document.querySelector('#cb-body .coach-start').click(); out.noPopupOver = srAddedBlocked(); togglePopup('tuner');
    out.tunerKeepsGame = !!document.querySelector('#cb-body .coach-start') && document.getElementById('games-screen').classList.contains('games-playing');
    closePopup('tuner', true); gamesClosePanel();
    const a = document.createElement('a'); a.href = 'tuning-sim.html'; a.textContent = 'x'; document.getElementById('main-content').prepend(a); a.click();
    out.simLink = await wait(sim) && !!document.getElementById('sim-layer') && beside(document.getElementById('sim-layer')) && location.pathname === here;
    if (document.getElementById('sim-back')) document.getElementById('sim-back').click();
    out.simBack = !document.getElementById('sim-layer') && !document.querySelector('.main > [inert]') && !document.body.classList.contains('main-layer');
    /* The browser's Back and Escape come back to the step too, and never leave the site. */
    const up = () => !!document.getElementById('sim-layer'), gone = () => wait(() => !up() && !(history.state && history.state.sim), 3000);
    await gone(); const at0 = location.href; a.click(); await wait(sim); history.back(); out.simBrowserBack = await gone() && location.href === at0;
    /* A tap in its frame closes an open tool popup, as a tap on the page does; the next page picked takes its history entry over. */
    a.click(); await wait(sim); togglePopup('metro'); const popped = document.getElementById('metro-popup').classList.contains('open');
    document.querySelector('.sim-frame').contentWindow.dispatchEvent(new Event('pointerdown'));
    out.simTapPopup = popped && !document.getElementById('metro-popup').classList.contains('open') && up();
    const n0 = history.length; goExploreHash('songs'); out.simEntryReused = !up() && history.length === n0 && !history.state.sim;
    history.back(); await wait(() => location.href === at0, 3000); await new Promise(r => setTimeout(r, 200));
    a.click(); await wait(sim); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); out.simEscape = !up() && await gone();
    a.remove();
    /* Over an open activity, which folds the header away: still beside it after In class is drawn again, folded again after. */
    goExploreHash('class-activities'); await wait(() => document.querySelector('.ca-card'));
    const card = document.querySelector('.ca-card'); card.open = true; await wait(() => document.body.classList.contains('ca-fold'), 3000);
    out.folded = document.body.classList.contains('ca-fold');
    simOpen('tuning-sim.html'); renderClassActivities(); out.noFoldUnder = up() && !document.body.classList.contains('ca-fold');
    await new Promise(r => setTimeout(r, 300)); simLeave(); out.foldBack = await gone() && document.body.classList.contains('ca-fold');
    caCloseOpen();
    return out;
  })()`, 300);
  if (inSite && Object.values(inSite).some(v => v !== true)) events.push({ step: 'games-in-site', kind: 'games-in-site', text: `every game stays inside the site, header and rail beside it: ${JSON.stringify(inSite)} (want all true)` });
  await run('games-from-ca-leave', `exitExploreHash()`, 900);
  await run('games-reopen', `openGamesScreen()`, 400);   // the steps after this one need the screen open
  /* The Games page by what each game teaches (GAMES_GROUPS, 2026-11-14), clicked for real: "More games" opens
     closed; a game in it opens by its direct entry point (gamesShow, which an activity's free-play button reaches
     through gamesOpenGame) with the fold closed; the fold's summary opens it and a card inside starts its game (its
     onclick is gamesOpenGame since 2026-11-27, gamesShow before: either is matched, for a --baseline checkout);
     "All games" comes back to it still open in the same visit, and the next visit opens it closed again. A checkout
     without the groups (the baseline) skips it. The steps after this one still find the screen open, on the hub. */
  const more = await run('games-more', `(async () => {
    if (typeof GAMES_GROUPS === 'undefined') return null;
    const d = () => document.querySelector('#games-panel .games-more');
    const has = id => { const b = document.getElementById(id); return !!b && b.children.length > 0; };
    gamesClosePanel(); openGamesScreen();
    if (!d()) return { exists: false };
    /* A closed <details> keeps its content laid out under content-visibility:hidden in today's Chrome, so
       "shown" is checkVisibility(), not getClientRects(). The toggle event is a task of its own: wait one. */
    const shown = c => (typeof c.checkVisibility === 'function' ? c.checkVisibility() : c.getClientRects().length > 0);
    const tick = () => new Promise(r => setTimeout(r, 50));
    const out = { exists: true, closedAtOpen: !d().open, total: d().querySelectorAll('.games-card').length, shownWhileClosed: [...d().querySelectorAll('.games-card')].filter(shown).length };
    gamesShow('blitz'); out.direct = has('cb-body');
    gamesShow('hub'); out.closedAfterDirect = !d().open;
    d().querySelector('summary').click(); await tick(); out.openAfterClick = d().open;
    const card = [...d().querySelectorAll('.games-card')].find(c => ["gamesOpenGame('detective')", "gamesShow('detective')"].includes(c.getAttribute('onclick')));
    out.cardShown = !!card && shown(card);
    if (card) card.click();
    out.fromFold = has('cd-body');
    document.getElementById('games-all-btn').click(); out.keptOpenInVisit = !!d() && d().open;
    gamesClosePanel(); openGamesScreen(); out.closedNextVisit = !!d() && !d().open;
    return out;
  })()`, 600);
  if (more) {
    const w = { exists: true, closedAtOpen: true, shownWhileClosed: 0, direct: true, closedAfterDirect: true, openAfterClick: true, cardShown: true, fromFold: true, keptOpenInVisit: true, closedNextVisit: true };
    const off = Object.keys(w).filter(k => more[k] !== w[k]);
    if (off.length || !(more.total > 0)) events.push({ step: 'games-more', kind: 'games-more', text: `"More games": ${off.map(k => `${k} = ${more[k]} (want ${w[k]})`).join('; ') || `${more.total} cards inside`}` });
  }
  if (exits) {
    const j = JSON.stringify;
    const h = exits.hub, g = exits.game, aa = exits.afterAll;
    if (!h.noMainBtn || h.all || !h.header || !h.rail || !h.cards || !h.inColumn || h.playing || h.pos === 'fixed' || h.role !== 'region' || h.modal || h.bodyOpen) events.push({ step: 'games-exits', kind: 'games-exits', text: `the Games hub must sit in the column (header and rail showing, no Main site button, no All games, not fixed, region, not modal): ${j(h)}` });
    if (!g.all || !g.playing || g.inColumn || g.pos !== 'absolute' || g.role !== 'region' || g.modal || g.bodyOpen || !g.header || !g.rail || !g.beside || !g.named) events.push({ step: 'games-exits', kind: 'games-exits', text: `a running game must fill the main column under the header and beside the rail, with All games and its name (playing, absolute, region, not modal): ${j(g)}` });
    if (!aa.open || !aa.hub || aa.all || !aa.inColumn || aa.playing || aa.bodyOpen) events.push({ step: 'games-exits', kind: 'games-exits', text: `All games did not land on the in-column hub: ${j(aa)}` });
    if (gamesClosed !== true) events.push({ step: 'games-exits', kind: 'games-exits', text: 'Escape did not close the games screen' });
    const wantLabels = await run('games-exit-labels', `[t('games.common.allGames')].map(x => '\u2190 ' + x)`, 50);
    if (wantLabels && j(exits.labels.map(x => x.replace(/\s+/g, ' '))) !== j(wantLabels)) events.push({ step: 'games-exits', kind: 'games-exits', text: `exit labels ${j(exits.labels)} (want ${j(wantLabels)})` });
  }
  /* The Live quiz screen shares .games-topbar but keeps ONE bare .games-exit
     (index.html). 8a4376f dropped the rule that sized it to its text, and its
     Back pill stretched across the whole grid column (84px → 306px). */
  const lqBack = await run('lq-back-width', `(() => { const s = document.getElementById('live-quiz-screen'); const was = s.hidden; s.hidden = false; const b = s.querySelector('.games-topbar > .games-exit'); const w = b ? b.getBoundingClientRect().width : -1; s.hidden = was; return w; })()`, 50);
  if (typeof lqBack === 'number' && (lqBack < 0 || lqBack > 160)) events.push({ step: 'lq-back-width', kind: 'lq-back-width', text: `Live quiz Back button is ${Math.round(lqBack)}px wide (want it sized to its text, ≤160px)` });
  }   // ── end area: games ──
  if (ON.activities) {   // ── area: activities (the optional edge) ──
  /* The quiet "optional" edge (2026-11-01): every card that shows the Optional tag
     gets it — teacher flag, optional-in-its-data, or the board's Who picker — and
     a CAS student, for whom every card is optional, gets none. Cards are rendered
     for real with the three sources of "optional", then the state is put back. */
  const edge = await run('optional-edge', `(() => {
    const all = (window.CLASS_ACTIVITIES || []).filter(a => a.kind !== 'check');
    const data = all.find(a => a.optional === true), req = all.find(a => a.optional !== true && a.id !== (data && data.id));
    if (!data || !req) return { missing: true };
    const keep = { f: optionalActivityIds, m: activityForMe, c: classActivities, p: periodOverride, s: studentPeriod };
    const read = html => { const d = document.createElement('div'); d.innerHTML = html; const c = d.firstElementChild; return { edge: c.classList.contains('ca-card--optional'), tag: !!c.querySelector('.ca-optional-tag') }; };
    /* Every renderer that can draw the Optional tag: the list card, the Today
       (hero) card, and both exit-check cards — the list card alone missed the
       Today and check cards on 2026-11-01. Each must agree with the list card. */
    const chk = (window.CLASS_ACTIVITIES || []).find(a => a.kind === 'check');
    const cls = a => { const r = read(caActivityCardHtml(a)), h = read(caHeroCardHtml(a));
      if (h.edge !== r.edge || h.tag !== r.tag) return { edge: 'today card ' + JSON.stringify(h), tag: 'list card ' + JSON.stringify(r) };
      if (chk) { const was = optionalActivityIds[chk.id], wasDone = classActivities[chk.id]; optionalActivityIds = Object.assign({}, optionalActivityIds, { [chk.id]: r.tag });
        if (classActivities[a.id] === true) classActivities = Object.assign({}, classActivities, { [chk.id]: true });
        const c1 = read(caCheckCardHtml(chk)), c2 = read(caHeroCheckHtml(chk));
        optionalActivityIds = Object.assign({}, optionalActivityIds, { [chk.id]: was }); if (was === undefined) delete optionalActivityIds[chk.id];
        classActivities = Object.assign({}, classActivities, { [chk.id]: wasDone }); if (wasDone === undefined) delete classActivities[chk.id];
        if (c1.edge !== r.edge || c2.edge !== r.edge) return { edge: 'check cards ' + JSON.stringify([c1, c2]), tag: 'list card ' + JSON.stringify(r) }; }
      return r; };
    try {
      optionalActivityIds = {}; activityForMe = {}; classActivities = {}; periodOverride = ''; studentPeriod = '';
      const out = { data: cls(data), req: cls(req) };
      optionalActivityIds = { [req.id]: true }; out.flag = cls(req);
      optionalActivityIds = { [data.id]: false }; out.switchedRequired = cls(data);
      optionalActivityIds = {}; activityForMe = { [req.id]: {} }; out.who = cls(req);
      activityForMe = {}; classActivities = { [data.id]: true }; out.done = cls(data);
      classActivities = {}; periodOverride = 'CAS'; out.cas = cls(data); out.casReq = cls(req);
      return out;
    } finally { optionalActivityIds = keep.f; activityForMe = keep.m; classActivities = keep.c; periodOverride = keep.p; studentPeriod = keep.s; }
  })()`, 100);
  if (edge && edge.missing) events.push({ step: 'optional-edge', kind: 'step-failed', text: 'no optional-in-its-data card and a required card to test' });
  else if (edge) {
    const want = { data: [true, true], req: [false, false], flag: [true, true], switchedRequired: [false, false], who: [true, true], done: [false, true], cas: [false, true], casReq: [false, true] };
    for (const [k, [e, t]] of Object.entries(want)) if (!edge[k] || edge[k].edge !== e || edge[k].tag !== t) events.push({ step: 'optional-edge', kind: 'optional-edge', text: `${k}: grey edge ${edge[k] && edge[k].edge} (want ${e}), Optional tag ${edge[k] && edge[k].tag} (want ${t})` });
  }
  }   // ── end area: activities ──
  if (ON.games) {   // ── area: games (game views, Power Chord Switch, the tuner) ──
  const views = (await run('games-meta', `(typeof GAMES_META !== 'undefined') ? GAMES_META.filter(g => !g.href).map(g => g.view || g.id || g.key) : []`, 50)) || [];
  stats.games = views.length;
  for (const v of views) await run(`game:${v}`, `gamesShow(${JSON.stringify(v)})`, 300);
  /* Loop Maker (2026-12-26, coach-loopmaker.js), clicked for real: its opening state, its tables (every chord has a diagram and a bass root, every
     beat a legal strum), a pick filling the bar and moving on, Play lighting one bar and one strum slot, a change of beat and guitar while it plays,
     and Stop, All games ending the sound's timer. A checkout without the game skips it. */
  if (views.includes('loopmaker')) {
    const at = q => `document.querySelector('#lm-body ${q}')`;
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });   // the Chromebook: `fits` is measured there
    await sleep(300);
    const open = await run('loopmaker:open', `(() => { lmResetForUser(); gamesShow('loopmaker');
      const names = [...Object.values(LM_CHORDS).flat(), ...Object.values(LM_SURPRISES).flat(2)];
      const out = { loop: lm.loop.join(), beat: LM_BEATS[lm.beat].id, bpm: lm.bpm, guitar: lm.guitar, bars: document.querySelectorAll('#lm-body .lm-bar svg').length,
        bad: names.filter(n => !CHORD_DIAGRAMS[n] || !LM_BASS_ROOT[n[0]]).concat(LM_BEATS.filter(b => !/^[DU.]{8}$/.test(b.strum) || b.bpm < LM_MIN_BPM || b.bpm > LM_MAX_BPM).map(b => b.id)),
        fits: ${at('[data-lm-play]')}.getBoundingClientRect().bottom <= innerHeight };
      ${at('[data-lm-chord="D5"]')}.click(); out.picked = lm.loop.join() + ' ' + lm.sel;
      ${at('[data-lm-play]')}.click(); return out; })()`, 6500);
    const playing = await run('loopmaker:playing', `(() => { const out = { run: !!lm.run, bar: document.querySelectorAll('#lm-body .lm-bar.now').length, slot: document.querySelectorAll('#lm-body .beat-now').length };
      ${at('[data-lm-beat="2"]')}.click(); ${at('[data-lm-guitar="0"]')}.click(); out.live = !!lm.run && lm.beat === 2 && lm.bpm === LM_BEATS[2].bpm && !lm.guitar; return out; })()`, 400);
    const ended = await run('loopmaker:stop', `(() => { ${at('[data-lm-play]')}.click(); const out = { stop: !lm.run && !document.querySelector('#lm-body .now, #lm-body .beat-now') };
      ${at('[data-lm-play]')}.click(); gamesShow('hub'); out.hub = !lm.run; lmResetForUser(); return out; })()`, 200);
    const ok = open && playing && ended && open.loop === 'A5,F5,C5,G5' && open.beat === 'rock' && open.bpm === 100 && open.guitar && open.bars === 4 && !open.bad.length && open.fits &&
      open.picked === 'D5,F5,C5,G5 1' && playing.run && playing.bar === 1 && playing.slot === 1 && playing.live && ended.stop && ended.hub;
    if (!ok) events.push({ step: 'loopmaker', kind: 'loop-maker', text: `Loop Maker: ${JSON.stringify({ open, playing, ended })}` });
  }
  /* Chord diagrams in the two games on the Change Up engine must be big enough
     to read (2026-10-30): localChordSvg strips an SVG's width and height, and
     for months nothing gave it one back, so every diagram collapsed to the
     width of its label (8-20px). No source check can see a layout. A checkout
     without the game (the baseline) skips it. */
  for (const v of ['cc', 'power'].filter(x => views.includes(x))) {
    /* Power Chord Switch opens on "the computer picks" (no chart until Start),
       on the every-beat speed, with the speed row above the chord choices — read
       that fresh state first, then pick the first fixed pair so charts are drawn. */
    if (v === 'power') {
      const fresh = await run('power:opens-on', `(() => { gamesShow('power'); const rowAt = document.querySelector('#cc-body [onclick*="ccPickRate"]'), progAt = document.querySelector('#cc-body [onclick*="ccPickProg"]');
        const bpmAt = document.querySelector('#cc-body [onclick*="ccNudgeBpm"]');
        return { rate: CC_RATES[cc.rateIdx].id, prog: cc.progIdx, random: !!CC_POWER_PROGRESSIONS[0].random, speedFirst: !!(rowAt && progAt && (rowAt.compareDocumentPosition(progAt) & Node.DOCUMENT_POSITION_FOLLOWING)),
          tempoFirst: !!(bpmAt && progAt && (bpmAt.compareDocumentPosition(progAt) & Node.DOCUMENT_POSITION_FOLLOWING)),
          /* The tempo buttons must be on a 657px screen without scrolling. */
          tempoOnScreen: !!bpmAt && bpmAt.getBoundingClientRect().bottom <= window.innerHeight }; })()`, 200);
      if (fresh && (fresh.rate !== 'beat' || fresh.prog !== 0 || !fresh.random || !fresh.speedFirst || !fresh.tempoFirst)) events.push({ step: 'power:opens-on', kind: 'power-opens-on', text: `Power Chord Switch opened on speed "${fresh.rate}", choice ${fresh.prog} (computer's pick first: ${fresh.random}), speed row above the chords: ${fresh.speedFirst}, tempo buttons above the chords: ${fresh.tempoFirst} — it must open on every beat with the computer's pick, speed and tempo first` });
      if (fresh && !fresh.tempoOnScreen) events.push({ step: 'power:opens-on', kind: 'power-tempo-visible', text: `Power Chord Switch's tempo buttons are below the fold at this window height — a student would have to scroll to change the tempo` });
    }
    const w = await run(`diagram-size:${v}`, `(() => { gamesShow(${JSON.stringify(v)}); ${v === 'power' ? 'ccPickProg(1);' : ''} return [...document.querySelectorAll('#cc-body .cc-dia svg')].map(s => Math.round(s.getBoundingClientRect().width)); })()`, 400);
    /* Power Chord Switch shows two chords, so its charts fill their half of the
       right-hand column (2026-10-31; 180px before that); Change Up keeps the shared 80. */
    const minW = v === 'power' ? 150 : 48;
    if (w && (!w.length || Math.min(...w) < minW)) events.push({ step: `diagram-size:${v}`, kind: 'diagram-size', text: `${v}: ${w.length ? `${w.length} chord diagrams, the smallest ${Math.min(...w)}px wide` : 'no chord diagrams drawn'} — too small to read, need ${minW}px (see .cc-diagrams .cc-dia svg and #cc-body.cc-power)` });
  }
  /* Power Chord Switch's loop picker, clicked for real: pick a loop, leave the
     game, come back — the same loop is still picked — and Change Up, which
     shares the engine, still opens on its own first loop (the two games keep
     separate remembered choices, ccSk). A checkout without the game skips it. */
  if (views.includes('power')) {
    const r = await run('power:pick-and-reopen', `(() => {
      const pills = () => [...document.querySelectorAll('#cc-body .cc-group .ts-btn, #cc-body .cc-songs .ts-btn')].filter(b => /ccPickProg/.test(b.getAttribute('onclick') || ''));
      const active = () => pills().filter(b => b.classList.contains('active')).map(b => b.textContent.trim());
      sessionStorage.removeItem('pwProg');
      gamesShow('power');
      const n = pills().length, want = pills()[3].textContent.trim();
      pills()[3].click();
      gamesShow('hub'); gamesShow('power');
      const again = active();
      gamesShow('cc');
      const ccFirst = pills()[0].textContent.trim(), ccActive = active();
      gamesShow('power');
      /* Power Chord Switch offers the computer's pick, 11 fixed pairs and (2026-11-03) 16 song switches: every choice but the first has two chords,
         and the speed row is clicked for real and remembered across the reopen. */
      const twoOnly = pills().length === 12 && pills().slice(1).every(b => b.textContent.split('↔').length === 2);
      const speedBtns = [...document.querySelectorAll('#cc-body [onclick*="ccPickRate"]')];
      speedBtns[1].click();
      gamesShow('hub'); gamesShow('power');
      const rate = CC_RATES[cc.rateIdx].id;
      ccPickRate(2);   // back to every beat for the steps after this one
      return { n, want, again, ccFirst, ccActive, twoOnly, speedCount: speedBtns.length, rate };
    })()`, 400);
    if (r && (r.n !== 12 || r.again.length !== 1 || r.again[0] !== r.want || r.ccActive.length !== 1 || r.ccActive[0] !== r.ccFirst)) {
      events.push({ step: 'power:pick-and-reopen', kind: 'power-loop-memory', text: `${r.n} choices on the Chord pairs view (want 12: the computer's pick, 11 pairs); picked "${r.want}", reopened on "${r.again.join('|')}"; Change Up opened on "${r.ccActive.join('|')}", its first loop is "${r.ccFirst}"` });
    }
    if (r && (!r.twoOnly || r.speedCount !== 3 || r.rate !== 'half')) {
      events.push({ step: 'power:pairs-and-speed', kind: 'power-pairs-and-speed', text: `Power Chord Switch: every fixed choice is a pair (12 in all): ${r.twoOnly}; ${r.speedCount} speed buttons (want 3); after clicking "Every 2 beats" and reopening it ran at "${r.rate}"` });
    }
  }
  /* Power Chord Switch's SONG switches (2026-11-03), clicked and run for real, all 16:
     1. each picked, the game left and reopened: the same one is still picked, and Start reads its rounds ("Start — 3 rounds");
     2. a game started on the real engine (fake mic) and driven on a fake clock: round 1's count-in and play screen say "Round 1 of 3 · 60 BPM", the play
        screen fits the 657px window (no scrolling, Stop and the BPM buttons on screen), ccBeatTick is stepped through all 8 chords (exactly one .cc-dia.cur,
        the box of that chord, "next:" never empty); then round 2 and round 3 are started the way the engine starts them (ccStageEnd): each at its own tempo,
        the BPM buttons on the play screen move only the rounds still to come (and are off in round 3);
     3. 200 draws of "Two random chords" (the real Start path) are always one of the listed pairs. */
  if (views.includes('power')) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    await sleep(300);
    const songStep = (step, text) => events.push({ step: 'power:songs:' + step, kind: 'power-songs', text });
    const idxs = (await run('power:songs:idx', `CC_POWER_PROGRESSIONS.map((p, i) => p.song ? i : -1).filter(i => i >= 0)`, 10)) || [];
    if (idxs.length !== 16) songStep('count', `${idxs.length} song switches, expected 16`);
    stats.songs = 0;
    for (const i of idxs) {
      const r = await run('power:songs:reopen:' + i, `(() => { const p = CC_POWER_PROGRESSIONS[${i}];
        setLang(${idxs.indexOf(i) % 2 ? "'es'" : "'en'"}); gamesShow('power'); ccPickProg(${i}); gamesShow('hub'); gamesShow('power');
        const active = [...document.querySelectorAll('#cc-body .cc-groups .ts-btn.active')].filter(b => /ccPickProg/.test(b.getAttribute('onclick') || '')).map(b => b.textContent.trim());
        const start = document.querySelector('#cc-body .coach-start'), want = t('games.pw.ladder.start', { n: 3 });
        return { song: p.song, chords: p.chords.join('-'), idx: cc.progIdx, active, start: start && start.textContent.trim(), want }; })()`, 300);
      if (!r || r.idx !== i || r.active.length !== 1 || r.active[0].split('↔').length !== 2 || !r.start || !r.start.includes(r.want)) {
        songStep('reopen', `${r && r.song} ${r && r.chords}: picked choice ${i}, reopened on ${r && r.idx} "${r && r.active.join('|')}"; Start reads "${r && r.start}", expected "${r && r.want}"`);
      }
      /* The game itself. Speed "Every beat" (CC_RATES index 2): chord k is beat k. */
      await run('power:songs:start:' + i, `(() => { ${idxs.indexOf(i) % 3 === 0 ? "isGatePreviewer = () => false; micSampling = { on: true, max: 40 }; micTakesCount = 0; localStorage.setItem(micRecAskKey(), 'yes');" : ''} gamesShow('power'); ccPickProg(${i}); ccPickRate(2); cc.bpm = 60; ccStart(); return 1; })()`, 900);
      const phase = await run('power:songs:wait:' + i, `new Promise(r => { const t0 = Date.now(); const f = () => (cc && cc.phase === 'countin') || Date.now() - t0 > 8000 ? r(cc && cc.phase) : setTimeout(f, 50); f(); })`, 50);
      if (phase !== 'countin') { songStep('start', `the game did not reach its count-in (phase "${phase}") for choice ${i}`); await run('power:songs:stop:' + i, `ccStop(); 1`, 50); continue; }
      const walked = await run('power:songs:ticks:' + i, `(() => {
        const halt = () => { cancelAnimationFrame(ccRaf); ccRaf = null; (cc.timeouts || []).forEach(clearTimeout); };
        const bad = [], sc = document.getElementById('games-screen');
        const stageOf = () => (document.getElementById('cc-stage') || {}).textContent;
        const play = () => { halt(); cc.phase = 'play'; ccRenderPlay(); };
        const fits = (label) => {
          const stop = document.querySelector('#cc-body .coach-stop'), nb = document.querySelector('#cc-body [onclick*="ccNudgeNext"]');
          const sb = stop && stop.getBoundingClientRect().bottom, bb = nb && nb.getBoundingClientRect().bottom;
          if (sc.scrollHeight > sc.clientHeight) bad.push(label + ': the play screen is ' + sc.scrollHeight + 'px tall on a ' + sc.clientHeight + 'px screen (' + ['.cc-col-set', '.cc-col-pic', '.cc-chord', '.cc-next', '.cc-beats', '.cc-last', '.coach-strip', '.coach-live', '.cc-play-bpm', '.coach-stop', '.games-topbar'].map(s => { const e = document.querySelector('#cc-body ' + s) || document.querySelector(s); return s + '=' + (e ? Math.round(e.getBoundingClientRect().height) : '-'); }).join(' ') + ')');
          if (!stop || sb > window.innerHeight) bad.push(label + ': Stop ends at ' + Math.round(sb) + 'px of ' + window.innerHeight);
          if (!nb || bb > window.innerHeight) bad.push(label + ': the BPM buttons end at ' + Math.round(bb) + 'px of ' + window.innerHeight);
          if (document.getElementById('cc-body').scrollWidth > document.getElementById('cc-body').clientWidth) bad.push(label + ': sideways overflow');
        };
        const stageTxt = (n, b) => t('games.pw.ladder.stage', { n, total: 3, bpm: b });
        if (stageOf() !== stageTxt(1, 60)) bad.push('count-in 1 says "' + stageOf() + '"');
        play();
        if (stageOf() !== stageTxt(1, 60)) bad.push('play 1 says "' + stageOf() + '"');
        const widest = () => cc.changes.forEach((c, k) => { c.result = 'off'; ccChipRefresh(k); });   // every chip graded, with the widest symbol and the longest line
        fits('round 1 (nothing graded)');
        widest();
        fits('round 1');
        const lastOne = t('games.cc.lastOne');
        for (let k = 0; k < cc.slots; k++){
          ccBeatTick(k * cc.bpc);
          const cur = [...document.querySelectorAll('.cc-dia.cur')].map(e => e.id), next = document.getElementById('cc-next').textContent;
          if (cur.length !== 1 || cur[0] !== 'cc-dia-' + cc.seq[k]) bad.push('chord ' + k + ' lights [' + cur.join(',') + '], expected cc-dia-' + cc.seq[k]);
          if (!next.trim()) bad.push('chord ' + k + ' has an empty "next:" line');
          if ((k + 1 < cc.slots) === (next === lastOne)) bad.push('chord ' + k + ' next: "' + next + '"');
        }
        const rects = [...document.querySelectorAll('#cc-body .cc-col-pic .cc-dia')].map(e => e.getBoundingClientRect());
        if (rects.length !== 2 || Math.min(...rects.map(r => r.width)) < 100) bad.push('the charts: ' + rects.length + ' boxes, narrowest ' + Math.round(Math.min(...rects.map(r => r.width))));
        document.querySelector('#cc-body [onclick="ccNudgeNext(5)"]').click();
        /* The rounds are 5 BPM apart since 2026-11-05 (CC_LADDER_STEP; the old 15 step made these numbers 80 / 95 and 75 / 90). */
        if (cc.stageBpms.join() !== '60,70,75') bad.push('+5 gave rounds ' + cc.stageBpms.join('/'));
        document.querySelector('#cc-body [onclick="ccNudgeNext(-5)"]').click();
        /* The round's own tempo buttons (2026-11-05): real clicks on +5 and −5 move this round's line and nothing else on the screen. */
        document.querySelector('#cc-body [onclick="ccLiveBpm(5)"]').click();
        if (stageOf() !== stageTxt(1, 65) || cc.stageBpms[0] !== 65) bad.push('live +5 says "' + stageOf() + '", tempos ' + cc.stageBpms.join('/'));
        document.querySelector('#cc-body [onclick="ccLiveBpm(-5)"]').click();
        if (stageOf() !== stageTxt(1, 60) || cc.stageBpms[0] !== 60 || cc.roundLow !== 60) bad.push('live +5, −5 says "' + stageOf() + '", tempos ' + cc.stageBpms.join('/') + ', lowest ' + cc.roundLow);
        fits('round 1 (after the live buttons)');
        cc.changes.forEach(c => { c.result = 'ok'; });
        ccStageEnd(); halt();
        if (cc.stage !== 1 || Math.round(cc.beatMs) !== 923 || stageOf() !== stageTxt(2, 65)) bad.push('round 2 is stage ' + cc.stage + ' at ' + Math.round(cc.beatMs) + ' ms, says "' + stageOf() + '"');
        play(); widest(); fits('round 2');
        cc.changes.forEach(c => { c.result = 'ok'; });
        ccStageEnd(); halt();
        if (cc.stage !== 2 || Math.round(cc.beatMs) !== 857 || stageOf() !== stageTxt(3, 70)) bad.push('round 3 is stage ' + cc.stage + ' at ' + Math.round(cc.beatMs) + ' ms, says "' + stageOf() + '"');
        play();
        const off = [...document.querySelectorAll('#cc-body [onclick*="ccNudgeNext"]')].map(b => b.disabled);
        if (off.length !== 2 || !off.every(Boolean)) bad.push('round 3: the BPM buttons are not both off (' + off.join(',') + ')');
        widest(); fits('round 3');
        cc.changes.forEach(c => { c.result = 'ok'; });
        ccStageEnd(); halt();
        const done = cc.phase === 'done' && cc.changes.length === 21 && document.querySelectorAll('#cc-body .cc-rounds span').length === 3;
        if (!done) bad.push('after round 3 the game is ' + cc.phase + ' with ' + cc.changes.length + ' changes and ' + document.querySelectorAll('#cc-body .cc-rounds span').length + ' round lines');
        ccStop();
        return { bad };
      })()`, 300);
      if (!walked || walked.bad.length) songStep('rounds', `choice ${i}: ${walked && walked.bad.slice(0, 5).join('; ')}`);
      else stats.songs += 3;
    }
    const draws = await run('power:songs:draws', `(() => { gamesShow('power'); const listed = new Set(CC_POWER_PROGRESSIONS.filter(p => !p.random && p.group !== 'song').map(p => [...p.chords].sort().join())), bad = [];
      for (let i = 0; i < 200; i++){ const d = ccPickChords(CC_POWER_PROGRESSIONS[0]); if (d.length !== 2 || d.includes('A5o') || !listed.has([...d].sort().join())) bad.push(d.join('>')); }
      return bad; })()`, 50);
    if (draws && draws.length) songStep('draws', `"Two random chords" drew something that is not a listed pair in ${draws.length} of 200 draws (${draws.slice(0, 3).join(', ')})`);
    stats.songDraws = 200;
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
  await run('games-hub-again', `openGamesScreen()`, 600);
  await run('lang-es-games', `setLang('es')`, 600);
  await run('lang-en-final', `setLang('en')`, 600);
  // The tuner, opened the way its rail button does (fab-tools.js togglePopup). This
  // used to call a toggleTuner() that does not exist, so the step silently did nothing.
  // Chrome runs with a fake mic, so the tuner must open, start listening, and stop on close.
  // A step that throws is already recorded by run(), so only a clean "no" is added here.
  const tunerFail = (step, text) => events.push({ step, kind: 'step-failed', text });
  const tunerOpen = await run('tuner-open', `(() => { togglePopup('tuner'); return document.getElementById('tuner-popup').classList.contains('open'); })()`, 1200);
  if (tunerOpen === false) tunerFail('tuner-open', 'togglePopup(\'tuner\') did not open the tuner popup');
  const tunerOn = await run('tuner-listening', `typeof tunerRunning !== 'undefined' && tunerRunning === true`, 10);
  if (tunerOn === false) tunerFail('tuner-listening', 'the tuner opened but did not start listening to the (fake) mic');
  const tunerShut = await run('tuner-close', `(() => { togglePopup('tuner'); return !document.getElementById('tuner-popup').classList.contains('open') && tunerRunning === false; })()`, 500);
  if (tunerShut === false) tunerFail('tuner-close', 'a second togglePopup(\'tuner\') did not close the popup and stop the mic');
  await run('click-away', `document.body.click()`, 300);
  }   // ── end area: games ──
  if (ON.activities) await tw('chordGridWalk', () => chordGridWalk(page, run, events, stats));
  // Before Note Call's walk: that one reloads a fresh page with no coach.js, and this one needs gamesShow (coach.js) to be there.
  if (ON.games) {
    await tw('powerSwitchWalk', () => powerSwitchWalk(page, run, events, stats, base));
    await tw('changeUpWalk', () => changeUpWalk(page, run, events, stats));
    await tw('testTakesWalk', () => testTakesWalk(page, run, events, stats));
    await tw('setupScreensWalk', () => setupScreensWalk(page, run, events, stats));
    await tw('twoColumnQuizWalk', () => twoColumnQuizWalk(page, run, events, stats));
  }
  if (ON.activities) {
    await tw('noteCallWalk', () => noteCallWalk(page, run, events, stats, base));
    await tw('chordCallWalk', () => chordCallWalk(page, run, events, stats, base));
    await tw('spotWalk', () => spotWalk(page, run, events, stats, base));
    await tw('tuneQuizWalk', () => tuneQuizWalk(page, run, events, stats, base));
    await tw('powerNameWalk', () => powerNameWalk(page, run, events, stats, base));
    await tw('recordingWalk', () => recordingWalk(page, run, events, stats, base));
    await tw('cardViewsWalk', () => cardViewsWalk(page, run, events, stats, base));
    await tw('strumWalk', () => strumWalk(page, run, events, stats));
    await tw('pathsWalk', () => pathsWalk(page, run, events, stats));
    await tw('foldWalk', () => foldWalk(page, run, events, stats, base));
    await tw('wideStepWalk', () => wideStepWalk(page, run, events, stats, base));
    await tw('fillWalk', () => fillWalk(page, run, events, stats));
    await tw('sheetFollowWalk', () => sheetFollowWalk(page, run, events, stats));
    await tw('fullscreenBackWalk', () => fullscreenBackWalk(page, run, events, stats));
    await tw('dotsWalk', () => dotsWalk(page, run, events, stats));
    await tw('noChecklistWalk', () => noChecklistWalk(page, run, events, stats));
    await tw('todayGridWalk', () => todayGridWalk(page, run, events, stats));
    await tw('songListWalk', () => songListWalk(page, run, events, stats, base));
    await tw('cardKeysWalk', () => cardKeysWalk(page, run, events, stats, base));
    await tw('releaseDayWalk', () => releaseDayWalk(page, run, events, stats, base));
    await tw('speedLadderWalk', () => speedLadderWalk(page, run, events, stats, base));
    await tw('recordCompareWalk', () => recordCompareWalk(page, run, events, stats, base));
    await tw('quickSongWalk', () => quickSongWalk(page, run, events, stats, base));   // it reloads the page twice
    await tw('songHelpWalk', () => songHelpWalk(page, run, events, stats, base));   // last: it reloads the page
  }
  if (ON['practice-minutes']) await tw('pmHeaderWalk', () => pmHeaderWalk(page, run, events, stats));
  if (ON['tuning-sim']) await tw('tuningSimWalk', () => tuningSimWalk(page, run, events, stats, base));
  if (ON.a11y && label === 'this checkout') await tw('a11yWalk', () => a11yWalk(page, run, events, stats, base));   // last: it reloads the page
  await page.close();
  return { label, stats, errors: events.filter(e => !NOISE.test(e.text || '') && !sheetOpenNoise(e)) };
}

/* --self-test (2026-11-16): Node only, no Chrome, about 5 s. The real walk functions on a MADE-UP page whose newer
   steps fail (run() gives null), as on a --baseline commit that lacks them; the net; and the compare with made-up
   walk results. Exit 0 = every case held, 1 = one did not. */
async function selfTest() {
  const BARS = ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'];
  const fakePage = { send: async () => ({}), on(fn) { setTimeout(() => fn('Page.loadEventFired'), 0); } };
  const world = answer => {
    const w = { events: [], stats: {}, last: '' };
    w.run = async name => { w.last = name; const v = answer(name); if (v === undefined) { w.events.push({ step: name, kind: 'step-failed', text: 'made up: this page has no such thing' }); return null; } return v; };
    return w;
  };
  const strumPage = name => name === 'strum:list' ? [{ id: 'ca-52', steps: [{ i: 0, pattern: 'D.DU.UDU', bars: BARS, path: '', listen: true }] }]
    : /^strum:(probe|narrow):/.test(name) ? { cells: 64, seqs: [...Array(48).keys()], names: BARS, aligned: true, over: 0, docOver: 0 }
    : /^strum:sc-count:/.test(name) ? 1
    : /^strum:sc-/.test(name) ? undefined   /* the strum-pattern check: nothing of it on this page */
    : /^strum:(open|en|es|focus:|go:|close)/.test(name) ? true : undefined;
  const tsimPage = name => name === 'tsim:exists' ? true : /:prep$/.test(name) ? true
    : /:defaults$/.test(name) ? { ok: true, lang: /tsim:es:/.test(name) ? 'es' : 'en', h1: /tsim:es:/.test(name) ? 'Simulador de afinación' : 'Tuning Simulator', state: 'read', sound: true, soundSw: 'true', level: 1, old: false, pop: true, idx: 1, str: /tsim:es:/.test(name) ? 'cuerda La' : 'A string', shows: 'A', lcd: 'A', q: /tsim:es:/.test(name) ? 'La' : 'A' }
    : undefined;   // an older tuning-sim.html: every later probe fails
  let bad = 0;
  const check = (ok, text) => { console.log(`  ${ok ? '✓' : '✗'} ${text}`); if (!ok) bad++; };
  /* 1. The strum walk itself returns: each failed strum-check step is a line, not a throw. */
  { const w = world(strumPage); let threw = null;
    try { await strumWalk(fakePage, w.run, w.events, w.stats); } catch (e) { threw = e; }
    check(!threw && w.events.some(e => e.kind === 'strum') && w.events.some(e => e.kind === 'step-failed'),
      threw ? `the strum walk THREW at "${w.last}" on a page with a strum-check step and none of the check's parts: ${threw.message}`
            : `the strum walk returns on a page with a strum-check step and none of the check's parts (${w.events.filter(e => e.kind === 'strum').length} strum lines, ${w.events.filter(e => e.kind === 'step-failed').length} failed steps listed)`); }
  /* 2. The net: a walk that throws is one walk-stopped event, and the next walk still runs. */
  { const w = world(tsimPage); let threw = null, after = false;
    try { await tryWalk('tuningSimWalk', () => tuningSimWalk(fakePage, w.run, w.events, w.stats, 'http://made-up'), w.events, () => w.last);
          await tryWalk('madeUpWalk', async () => { after = true; const r = await w.run('made-up:probe'); return r.value; }, w.events, () => w.last); } catch (e) { threw = e; }
    const stops = w.events.filter(e => e.kind === 'walk-stopped');
    check(!threw && after && stops.some(e => /^madeUpWalk \(at made-up:probe\)$/.test(e.step) && /null/.test(e.text)),
      threw ? `a walk's throw got past tryWalk: ${threw.message}` : `a walk that reads a failed step's result is one walk-stopped line and the walk after it runs (${stops.length} stopped: ${stops.map(e => e.step).join('; ')})`); }
  /* 3. The compare: the baseline's own errors are taken off, everything else stays. */
  { const E = (step, kind, text) => ({ step, kind, text });
    const now = { errors: [E('en:set-m1w1', 'exception', 'boom'), E('strum:ca-52 step 1 en', 'strum', 'a new failure'), E('es:buttons-m2w1', 'bad-handler', '3'), E('strumWalk (at strum:sc-place:x)', 'walk-stopped', 'Cannot read properties of null'), E('en:set-m9w9', 'exception', 'only here')] };
    const base = { errors: [E('es:set-m1w1', 'exception', 'boom'), E('en:buttons-m2w1', 'bad-handler', '2'), E('tuningSimWalk (at tsim:en:r1:way-status)', 'walk-stopped', 'Cannot read properties of null')] };
    const got = newErrors(now, base).map(e => e.step), want = ['strum:ca-52 step 1 en', 'es:buttons-m2w1', 'strumWalk (at strum:sc-place:x)', 'en:set-m9w9'];
    check(JSON.stringify(got) === JSON.stringify(want) && newErrors(now, null).length === 5, `the compare reports what this checkout adds: ${JSON.stringify(got)} (and all 5 with no baseline)`); }
  console.log(`smoke: self-test ${bad ? '✗' : '✓'} ${3 - bad} of 3 cases held`);
  return bad ? 1 : 0;
}
if (args.includes('--self-test')) process.exit(await selfTest());

const chrome = findChrome();
if (!chrome) { console.error('smoke: no Chrome/Chromium found — pass --chrome <path> or set CHROME'); process.exit(2); }
if (typeof WebSocket === 'undefined') { console.error('smoke: needs Node 22+ (global WebSocket)'); process.exit(2); }

const cleanup = [];
let exitCode = 0;
/* Chrome is stopped FIRST and waited for (SIGKILL after 1 s, give up after 3 s): deleting its profile while it is still
   shutting down left a small profile folder behind after every run (it writes Default/ and Local State on the way out). */
let chromeProc = null;
const stopChrome = () => new Promise(res => {
  const p = chromeProc;
  if (!p || p.exitCode !== null || p.signalCode !== null) return res();
  let kill = null, cap = null;
  const done = () => { clearTimeout(kill); clearTimeout(cap); res(); };
  p.once('exit', done);
  p.kill();
  kill = setTimeout(() => { try { p.kill('SIGKILL'); } catch { /* gone */ } }, 1000);
  cap = setTimeout(done, 3000);
});
const runCleanup = async () => { await stopChrome(); for (const f of cleanup.splice(0).reverse()) { try { f(); } catch { /* best effort */ } } };
const watchdog = setInterval(() => {
  const now = Date.now(), quiet = (now - progress.at) / 1000, total = (now - t0) / 1000;
  if (quiet < STALL_S && total < TIMEOUT_S) return;
  clearInterval(watchdog);
  const why = quiet >= STALL_S ? `no step started for ${Math.round(quiet)} s (--stall ${STALL_S})` : `the whole run passed ${Math.round(total)} s (--timeout ${TIMEOUT_S})`;
  console.error(`smoke: ✗ HUNG: ${why}. Stuck at "${progress.where}", which started ${Math.round(quiet)} s ago. Closing Chrome and exiting.`);
  runCleanup().finally(() => process.exit(3));
}, 1000);
watchdog.unref();
try {
  mark('setup: waiting for a browser slot');
  /* While it waits for a browser slot, each poll marks progress (the stall watchdog stays fed) and the wait is left out
     of --timeout's total (review R1-1). */
  t0 = T0 + (await browserSlot('smoke', { onWait: (ms) => { mark('setup: waiting for a browser slot'); t0 = T0 + ms; } })).waitedMs;
  mark('setup: starting Chrome');
  const prof = mkdtempSync(join(tmpdir(), 'gc-smoke-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-gpu', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  chromeProc = proc;   // stopped and waited for by runCleanup() before the profile below is deleted
  cleanup.push(() => rmSync(prof, { recursive: true, force: true }));
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
  wall = await wallWatch(cdp, 'smoke');

  const here = await serve(ROOT); cleanup.push(() => here.srv.close());
  say(`smoke: walking this checkout on http://127.0.0.1:${here.port} …`);
  const now = await walk(`http://127.0.0.1:${here.port}`, cdp, 'this checkout');
  let base = null;
  // The baseline walk only sorts errors into "yours" and "already there": a clean checkout has nothing to sort (2026-11-09).
  if (BASELINE && !now.errors.length) say(`smoke: this checkout is clean, so ${BASELINE} is not walked`);
  else if (BASELINE) {
    mark(`setup: extracting ${BASELINE}`);
    const dir = extractRef(BASELINE); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const bs = await serve(dir); cleanup.push(() => bs.srv.close());
    say(`smoke: walking ${BASELINE} for comparison …`);
    base = await walk(`http://127.0.0.1:${bs.port}`, cdp, BASELINE);
  }

  const report = newErrors(now, base);
  say(`smoke: ${now.stats.sets} sets in ${now.stats.modules} modules (${LANGS.join(' + ').toUpperCase()}), ${now.stats.games} game views, ${now.stats.buttons} inline handlers compiled${now.stats.chordCards ? `, ${now.stats.chordCards} chord-grid cards walked (cursor, lap, layout at 1366/390/360, lyric sheet${now.stats.bassClicks ? `, bass switch clicked on ${now.stats.bassClicks}` : ''}${now.stats.recordingClicks ? `, recording switch clicked, reloaded and flipped back on ${now.stats.recordingClicks}` : ''}${now.stats.cardViewClicks ? `, card views (Chords / Tab / Lyrics) pressed ${now.stats.cardViewClicks} times with the song playing and reloaded` : ''}${now.stats.chordSkipped ? `; ${now.stats.chordSkipped.join(', ')} is teacher-only and not walked` : ''})` : ''}${now.stats.noteCallSteps ? `, ${now.stats.noteCallSteps} Note Call power-chord steps (EN + ES: six strings, taps on low E and A only, a hit and a miss)` : ''}${now.stats.pwnSteps ? `, ${now.stats.pwnSteps} Name the power chord steps (EN + ES: Note Call frets 5-12; Show answer on by default and clicked both ways; the 12 buttons in fret order and a real click on a right and a wrong answer on the buttons and the board; Next, Stop, another step, a language switch; the choice remembered after a reload)` : ''}${now.stats.spotSteps ? `, ${now.stats.spotSteps} Spot the mistake steps (the setup screen, Start, a real click on a column answers the round, Next, Stop, the setup screen after a reload)` : ''}${now.stats.chordCallRounds ? `, ${now.stats.chordCallRounds} Call the chord steps (EN + ES: Slower by default, the speed switch both ways, Start, a space bar that is cancelled, Stop, a round ended by another step and by a language switch, the default after a reload)` : ''}${now.stats.powerLayouts ? `, a pair play screen says its BPM and its live tempo buttons are clicked (${now.stats.pairPlay || 0} run), the setup's \u22125 / +5 and slider are clicked and measured, EN + ES (${now.stats.tempoSetup || 0} run), the done screen's −5/+5 row clicked twice and Again (${now.stats.doneRow || 0} run), Power Chord Switch at 1366\u00d7657 (Start and tempo on screen: ${now.stats.powerLayouts} views, incl. after a reload${now.stats.powerBestLayouts ? `; with a "Best today" score, EN + ES, no scrolling and the privacy line on screen: ${now.stats.powerBestLayouts} views` : ''}${now.stats.songs ? `; song buttons picked and reopened, ${now.stats.songs} song-switch rounds (16 switches x 3) run on a fake clock: round tempos, the BPM buttons, the play screen fitting 657px, one lit chart per chord, the done screen with 21 changes, ${now.stats.songDraws} random draws, none a song` : ""}${now.stats.powerCosmetic ? `; "low E" title kept together at ${now.stats.powerTitleWidths} window widths and the done-screen button padded, EN + ES: ${now.stats.powerCosmetic}` : ''}${now.stats.powerBack ? `; the way back to the chords measured and clicked on ${now.stats.powerBack} screens (a pair's and a song switch's done screen and the songs view, EN + ES)` : ''})` : ''}${now.stats.changeUpLayouts ? `, Change Up at 1366\u00d7657 (Start on screen, no scrolling: ${now.stats.changeUpLayouts} views${now.stats.changeUpSwitch ? '; two chords picked in its lists, the chord charts switch clicked' : ''})` : ''}${now.stats.testTakes ? `, the teacher's test takes page (the dev bypass at 1366\u00d7657: ten rows, one take recorded and saved as its .wav and .json with no uid, name or email; a made-up student typing #test-takes stays on the home page: ${now.stats.testTakes} run)` : ''}${now.stats.setupScreens ? `, ${now.stats.setupScreens} mic set-up screens at 1366\u00d7657, EN + ES even with --en-only (no scrolling, the set-up line once on one row, Start and the privacy line on screen)` : ''}${now.stats.quizLayouts ? `, Chord Blitz (both directions) and Fret Zap at 1366\u00d7657 (picture left, 2\u00d72 answers right, no scroll: ${now.stats.quizLayouts} views)` : ''}${now.stats.pmHeaderViews ? `, practice-minutes strip in the top bar: ${now.stats.pmHeaderViews} view checks (6 views x EN/ES x 1366 and 390 px: a shown button, exactly one strip on top, the Games bar's own on Games, folded away with a practice card open and the card bar's own strip on top, no sideways scroll), ${now.stats.pmHeaderClicks} clicks open My progress, back after a reload, hidden when signed out` : ''}${now.stats.strumSteps ? `, ${now.stats.strumSteps} strum-pattern steps (EN + ES: cells, arrows, chord names, columns, 1366 and 390 px; Play strum lights an arrow, clicks every beat and sounds down strums louder; Play clicks opens the Metronome at 60 BPM, and again at the card's slider once it is dragged; Stop resets${now.stats.strumChecks ? `; the strum-pattern check run ${now.stats.strumChecks} time(s): its button under the board, the step's slider the only tempo (set to 100 first), the mic refused through the "Turn on the microphone" panel in its row (the button ready, the mic off, no marks), then one real round at the slider's top with the board, the button and the bar being played inside 1366x657 at bars 1, 4, 5 and 8, the row one line, Stop during it, one summary line and no line per bar after it` : ''})` : ''}${now.stats.pathsActivities ? `, ${now.stats.pathsActivities} paths-activity walks (EN + ES: chooser with a silent preview and step list per path, Start, route length, Got it, Change path, ticks kept across a switch, one saved pick)` : ''}${now.stats.noChecklist ? `, ${now.stats.noChecklist} no-checklist walks (a practice card opens with no checkbox and one Mark complete, which completes it and un-marks it; an extra song opens with none)` : ''}${now.stats.dotsWalks ? `, ${now.stats.dotsWalks} one-line step dot walks (EN + ES: the count's dots shown, each tap fills one, the last ticks the step and moves on, Got it on the next step moves on again)` : ''}${now.stats.todayGrid ? `, ${now.stats.todayGrid} Today tiles walked (EN + ES: at 1366x657 the three longest titles and a finished card side by side, two equal columns, reading order = Tab order, titles on one line, nothing outside its tile; one column at 390px; one card and an open card take the whole width; the Unfinished rows two equal columns with their kind pictures, a card opened from each column)` : ''}${now.stats.foldCards ? `, ${now.stats.foldCards} folded-card walks at 1366x657 (header and menu off screen with no full screen, a one-row bar, each of its 3 tool buttons opens its popup on screen and closes it, All activities brings both back${now.stats.foldReload ? '; a reload on the card\'s link reopens it folded' : ''})` : ''}${now.stats.wideSteps ? `, ${now.stats.wideSteps} wide Focus-step walks at 1366x657 (the column past 1000px, one row of named step buttons, a one-line direction, Got it pinned and not moving when pressed while the next name becomes current; a practice card keeps 1000px${now.stats.wideReload ? '; a reload on the ladder\'s link reopens the same view' : ''})` : ''}${now.stats.landingBack ? `, the landing and Back (a new visit lands on In class; In class, Songs, Modules by the rail, then Back, Back, Forward, Forward; a reload on Modules and on Songs stays put: ${now.stats.landingBack} of 7 states right)` : ''}${now.stats.railDefault ? `, the left menu (no saved choice: the 88px strip on In class, the wide menu on Modules, nothing saved; the arrow saves '0' then '1'; a saved '1' and '0' each held after a reload)` : ''}${now.stats.lesson2col ? `, ${now.stats.lesson2col} two-column lesson steps (Module 3 Set 1 step 1: diagrams beside the text, Mark done sticky with its got-it line, pressed: ticked and the next step shown; one column in All steps)` : ''}${now.stats.songList ? `, the song list (one row per song, 6 Core rows, no sideways scroll at 1366x657; "sweet" typed in the Find box left Sweet Child alone: ${now.stats.songList}; Core Play Along buttons that opened their card: ${now.stats.songListCore || 0}; Song Journey and Original links: ${now.stats.songListLinks || 0}; library buttons that opened their own card: ${now.stats.songLibBtns || 0}; Show, sort heads and language buttons pressed and shown pressed: ${now.stats.songLibSorts || 0}; the Genre drop-down picked and cleared: ${now.stats.songListGenre || 0}; a star clicked on, My favorites, the star clicked off, All songs: ${now.stats.songListFav || 0}${now.stats.songListReload ? '; back on its defaults after a reload' : ''})` : ''}${now.stats.fillViews ? `, the big-screen fill at 2560x1300 (the header across the window and the column over 1,400 px on screen, on the In class list and an open activity; factor 1 again at 1366x657)` : ''}${now.stats.sheetFollow ? `, the lyric sheet's follow measured on ${now.stats.sheetFollow} card views in full screen (and out of it) at 1366x768 and 2560x1300: a far line lands where it aims` : ''}${now.stats.sheetWhen ? `, the lyric sheet's follow timed with real smooth scrolling (${now.stats.sheetWhen}, the line being played never scrolled away but in a jump's last moment, one scroll per new line)` : ''}${now.stats.fsBack ? `, Back out of a full-screen play-along (real full screen, real taps at 1366x657: Songs Play Along, an In class card, a Keep practicing pin; full screen after the tap, off after Back on the Songs page, Forward reopens the card windowed): ${now.stats.fsBack}` : ''}${now.stats.speedLadder ? `, the speed ladder on ca-54 (opens on 90 with three round buttons and the switches hidden; Round 1 and 2 start on the bottom stop, Round 3 on 100; Play plays the round again; a hand-picked speed turns Build off; Spanish labels; a reload keeps nothing)` : ''}${now.stats.quickSong ? `, quick songs (${now.stats.quickSong} language(s) at 1366x657: a sheet with no recording has no bar; a timed one opens on Normal alone, real clicks on Slowest, Play, the slider, Back 10 s, a chord name and Pause; after a reload it is on Normal at 0:00 again)` : ''}${now.stats.songHelp ? `, the song help pop-up (${now.stats.songHelp} views at 1366x657, full and unknown: no scrolling, focus on its ✕, Escape closes; after a close the toast's Help reopens it; a real click on Clear saved songs and reload: both audio caches gone after the reload, another cache and localStorage kept)` : ''}${now.stats.cardKeys ? `, practice-card keys on ca-18 (Space plays and stops, > and < move the speed and back, Space after a mouse click on a section chip stops, Loop this part off on opening, clicked on, L off and on, Build up speed on at the slowest stop, a reload keeps nothing)` : ''}${now.stats.releaseDay ? `, release day on ca-18 (switched off, PC_RELEASE_DAY_SLOW false: dated today it opens on Normal with Loop and Build off, as any day)` : ''}${now.stats.recordCompare ? `, record and compare on ca-18 (Record mine, Play mine disabled and Play the model drawn, the hint naming the Chorus; Play the model plays the Chorus with Guitar on and stops on a second press; a reload keeps no take)` : ''}`);
  if (now.stats.tuningSimRounds) say(`smoke: Tuning Simulator (EN + ES): ${now.stats.tuningSimRounds} rounds played (round 1 with a real held peg button), ${now.stats.tuningSimChecks} checkpoints — defaults (sound on, level 1, the question up, no naming step), the card (the string to tune and the tuner's letter), the arrow keys (Left = counterclockwise = tighten) and a hidden tab, three clean rounds per level (saved), the sound switch, a wrong way resetting the count, a reload, level 4 (another note on the tuner, the lesson's twelve-note circle and its arrow, which turns clockwise for Up and counterclockwise for Down, Tighten turns counterclockwise, the held button speeds up, the headstock picture for all six strings (the lit button turns counterclockwise on screen with no mirror, on the string's own button, its letter lit, the arrow round it counterclockwise after Tighten and clockwise after Loosen), green on the wrong letter does not finish), stop and ask (a far string answered stop is clean and never turned; answered Up is a miss; a near string answered stop is a miss), the notes and arrow as drawn, real keys and clicks (a held Enter answers once, focus after a key, Space/Enter/click = one tick), the saved level never lowered, green on the circle only when done, and no getUserMedia call`);
  if (LANGS.length === 1) say('smoke: --en-only — Spanish not walked (the end-of-day / Friday full walk does it); "EN + ES" below means English only');
  if (ONLY !== null) say(`smoke: --only ${AREAS.filter(a => ON[a]).join(', ')} — not walked: ${AREAS.filter(a => !ON[a]).join(', ')}`);
  if (now.stats.a11y) report.push(...a11yReport(now.stats.a11y));   // prints the scan; ratchet events (one per new signature)
  if (base) say(`smoke: ${BASELINE} had ${base.errors.length} error event(s); this checkout has ${now.errors.length}`);
  if (report.length) {
    exitCode = 1;
    console.error(`smoke: ✗ ${report.length} error event(s)${base ? ' that the baseline did not have' : ''}:`);
    for (const e of report.slice(0, 40)) console.error(`  - [${e.step}] ${e.kind}: ${(e.text || '').replace(/\s+/g, ' ').slice(0, 220)}`);
    if (report.length > 40) console.error(`  … and ${report.length - 40} more`);
  } else console.log(`smoke: ✓ no JavaScript errors${base ? ' beyond the baseline' : ''}`);
} catch (e) { console.error('smoke: could not run —', e && e.message); exitCode = 2; }
finally { clearInterval(watchdog); if (wall) exitCode = await wall.finish(exitCode); await runCleanup(); }
process.exit(exitCode);
