/* tools/checks/sw.mjs — the network and the service worker: section 2 (links), section 3 (the cache version and what
   it checks), the post-push live check.
   Sections: 2, 1cp, 3, 1ce, 1bt.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteSource, siteText } from '../site-src.mjs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { audioHashMap, renderAudioBlock, AUDIO_BLOCK_RE, AUDIO_CACHE_NAME,
  AUDIO_HASH_CACHE_NAME } from '../sw-audio-map.mjs';
import vm from 'node:vm';
import { ROOT, CHECK_ONLY, LIVE_SW_URL, C, ok, warn, err, head, TALLY, MODULE_FILES, TAB_PAGES, SHELL_FILES,
  SHELL_NOT_PRECACHED, CONSOLE_ONLY_PAGES, AUDIO_FILES, IMG_FILES, SHEET_FILES, VENDOR_FILES, stripJsComments,
  maskComments, QUIET } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   2. LINKS — verify external YouTube / Google-Docs URLs still resolve
   ════════════════════════════════════════════════════════════════════ */
function collectUrls() {
  const urls = new Map();          // url → Set(files it appears in)
  const anchorLabels = new Map();  // youtube url → Set(anchor texts, range labels stripped)
  for (const file of [...MODULE_FILES, 'config-main.js', 'index.html']) {
    const src = readFileSync(join(ROOT, file), 'utf8');
    for (const m of src.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
      const u = m[0].replace(/[.,]+$/, '');
      if (!/youtube\.com|youtu\.be|docs\.google\.com/.test(u)) continue;
      if (!urls.has(u)) urls.set(u, new Set());
      urls.get(u).add(file);
    }
    // Anchor text for each YouTube link, so checkLinks can compare it with
    // the real title oEmbed reports (a renamed video otherwise drifts silently).
    // Only "Title – Channel" style anchors qualify — descriptive link text
    // ("a slow Dm practice jam") intentionally doesn't quote the title.
    for (const m of src.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/g)) {
      const u = m[1];
      if (!/youtube\.com|youtu\.be/.test(u)) continue;
      const label = m[2].replace(/\\'/g, "'").replace(/\(\d+:\d{2}[^)]*\)/g, '').trim();
      if (!label || !label.includes(' – ')) continue;
      if (!anchorLabels.has(u)) anchorLabels.set(u, new Set());
      anchorLabels.get(u).add(label);
    }
  }
  return { urls, anchorLabels };
}

function youtubeId(url) {
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function fetchWithTimeout(url, opts = {}, ms = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctrl.signal, redirect: 'follow' }); }
  finally { clearTimeout(t); }
}

async function checkOne(url) {
  const id = youtubeId(url);
  try {
    if (id) {
      // oEmbed: 200 + JSON for a live public video, 401/403/404 otherwise.
      const r = await fetchWithTimeout(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
      if (r.ok) {
        const j = await r.json().catch(() => null);
        return { url, state: 'ok', title: j && j.title, author: j && j.author_name };
      }
      if (r.status === 401 || r.status === 403) return { url, state: 'private', detail: `HTTP ${r.status}` };
      return { url, state: 'dead', detail: `HTTP ${r.status}` };
    }
    // Google Docs & anything else: a HEAD that resolves is good enough.
    // Google often 200s a login page for private docs, so we only hard-fail
    // on an outright 404/410 (a deleted doc).
    const r = await fetchWithTimeout(url, { method: 'GET' });
    if (r.status === 404 || r.status === 410) return { url, state: 'dead', detail: `HTTP ${r.status}` };
    return { url, state: 'ok' };
  } catch (e) {
    return { url, state: 'error', detail: e.name === 'AbortError' ? 'timeout' : e.message };
  }
}

async function checkLinks() {
  head('2. Checking external links');
  const { urls, anchorLabels } = collectUrls();
  const list = [...urls.keys()];
  console.log(`${C.dim}  ${list.length} unique YouTube / Docs links…${C.reset}`);

  const CONCURRENCY = 12;
  const results = [];
  for (let i = 0; i < list.length; i += CONCURRENCY) {
    results.push(...await Promise.all(list.slice(i, i + CONCURRENCY).map(checkOne)));
    if (!QUIET) process.stdout.write(`${C.dim}  ${Math.min(i + CONCURRENCY, list.length)}/${list.length}\r${C.reset}`);
  }
  if (!QUIET) process.stdout.write('\n');

  const dead    = results.filter(r => r.state === 'dead');
  const priv    = results.filter(r => r.state === 'private');
  const errored = results.filter(r => r.state === 'error');

  for (const r of dead) {
    err(`DEAD: ${r.url}  (${r.detail})`);
    for (const f of urls.get(r.url)) console.log(`${C.dim}      ↳ ${f}${C.reset}`);
    TALLY.problems++;
  }
  for (const r of priv) { warn(`private/blocked: ${r.url} (${r.detail}) — verify manually`); TALLY.warnings++; }
  for (const r of errored) { warn(`could not reach: ${r.url} (${r.detail}) — network?`); TALLY.warnings++; }

  // Title drift: the anchor text students see should still resemble the video's
  // real title (creators rename videos; two drifted titles shipped unnoticed
  // before the 2026-08-01 sweep). Warning-level — token overlap is a heuristic.
  const norm = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
  let drifted = 0;
  for (const r of results) {
    if (r.state !== 'ok' || !r.title) continue;
    for (const label of anchorLabels.get(r.url) || []) {
      const have = norm(`${r.title} ${r.author || ''}`).replace(/ /g, '');
      const toks = norm(label).split(' ').filter(w => w.length >= 3);
      if (!toks.length) continue;
      const hit = toks.filter(t => have.includes(t)).length;
      if (hit / toks.length < 0.5) {
        warn(`title drift? link text "${label}" vs actual "${r.title}" (${r.author || '?'}) — ${r.url}`);
        TALLY.warnings++; drifted++;
      }
    }
  }
  if (drifted === 0) ok('anchor texts still match the videos\' real titles');

  if (dead.length === 0) ok(`no dead links (${results.length - priv.length - errored.length} reachable)`);
}

/* ════════════════════════════════════════════════════════════════════
   3. SW BUMP — make CACHE_VERSION a fingerprint of the shell files
   ════════════════════════════════════════════════════════════════════ */
/* Text files are normalised to LF before hashing. On a checkout with
   core.autocrlf=true (the Windows main checkout) git stores LF but writes
   CRLF to disk, while a worktree can hold LF — so hashing raw bytes made
   CACHE_VERSION depend on WHICH checkout ran the checks, and the two would
   overwrite each other’s bump forever. Found 2026-09-08, when a docs-only
   edit in the main checkout demanded a bump. Binary files (audio, raster
   icons) are still hashed byte-exact, so a re-exported track changes its
   fingerprint and its hash in sw.js's AUDIO_HASHES block. */
const TEXT_FOR_HASH = /\.(js|mjs|css|html|json|svg|md|txt|rules|webmanifest)$/i;
function fingerprint(files, extra = '') {
  const h = createHash('sha256');
  if (extra) h.update(extra.replace(/\r\n/g, '\n') + '\0');
  for (const f of files) {
    try {
      const raw = readFileSync(join(ROOT, f));
      h.update(f + '\0');
      h.update(TEXT_FOR_HASH.test(f)
        ? Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')
        : raw);
    }
    catch { /* file may not exist (e.g. optional icon) — skip */ }
  }
  return h.digest('hex').slice(0, 10);
}

/* Parity guard: sw.js's hand-maintained ASSETS list drifts from reality in
   two silent ways — a new shell file that never gets precached (breaks
   offline), or a stale entry for a deleted file (cache.addAll rejects and
   the whole SW install fails). Parse ASSETS out of sw.js and check both. */
/* One regex for both lists. ASSETS used [^']+ and PRECACHE_CRITICAL [^']*,
   so './' — the site root, and the first entry in both — was captured on the
   critical side and then special-cased away, and never captured on the ASSETS
   side at all. The one entry the install depends on most was the one entry
   the cross-check couldn't see. */
const SW_ENTRY_RE = /'\.\/([^']*)'/g;
const swEntries = block => [...block.matchAll(SW_ENTRY_RE)].map(x => x[1]);
function checkSwAssets(src) {
  const m = src.match(/const ASSETS = \[([\s\S]*?)\];/);
  if (!m) { err('could not find ASSETS in sw.js'); TALLY.problems++; return; }
  const assets = swEntries(m[1]);
  let bad = 0;
  for (const a of assets) {
    // './' is the site root: GitHub Pages serves index.html for it.
    try { readFileSync(join(ROOT, a === '' ? 'index.html' : a)); }
    catch { err(`sw.js ASSETS lists './${a}' but the file doesn't exist — SW install would fail`); TALLY.problems++; bad++; }
  }
  // Every fingerprinted shell file belongs in the precache (icons/manifest
  // are listed in ASSETS too, but SHELL_FILES is the must-have core).
  for (const f of SHELL_FILES) {
    if (SHELL_NOT_PRECACHED.includes(f)) {
      if (assets.includes(f)) { err(`'${f}' is in sw.js ASSETS but checks.mjs SHELL_NOT_PRECACHED says it stays out of the precache — drop it from one of the two lists`); TALLY.problems++; bad++; }
      continue;
    }
    if (!assets.includes(f)) { err(`shell file '${f}' is missing from sw.js ASSETS — it won't be precached for offline`); TALLY.problems++; bad++; }
  }
  /* A script index.html loads with a plain <script src> runs on EVERY page, so it
     cannot be "kept out of the precache": offline, every page load would ask for a
     file the cache does not hold (Friday check R2-4, trainer-site-adapter.js,
     2026-10-31). The two lists above only compare each other, so moving such a file
     onto SHELL_NOT_PRECACHED and off ASSETS in ONE edit passed every check (review
     R3-4). Comments are stripped first: index.html names coach.js and teacher.js in
     comments, and they are loaded on demand. */
  let pageScripts = [];
  try {
    const idxHtml = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    pageScripts = [...idxHtml.matchAll(/<script\b[^>]*\bsrc="(?!https?:|\/\/)(?:\.\/)?([^"?#]+)"/g)].map(x => x[1]);
  } catch { err('index.html could not be read \u2014 the every-page scripts cannot be checked against ASSETS'); TALLY.problems++; bad++; }
  /* ...and since the shell-first install (2026-11-09, review R1-1) "precached"
     has to mean PRECACHE_CRITICAL: the page reloads onto a new worker as soon
     as that list is in, and an every-page script outside it is a network
     request at that reload. */
  const critNow = (src.match(/const PRECACHE_CRITICAL = \[([\s\S]*?)\];/) || ['', ''])[1];
  for (const f of pageScripts) {
    if (!new RegExp(`'\\./${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`).test(critNow)) { err(`index.html loads '${f}' with <script src> on every page but sw.js PRECACHE_CRITICAL does not list it \u2014 the page reloads onto a new version before that script is in the cache`); TALLY.problems++; bad++; }
    if (!assets.includes(f)) { err(`index.html loads '${f}' with <script src> on every page but sw.js ASSETS does not precache it${SHELL_NOT_PRECACHED.includes(f) ? ' (SHELL_NOT_PRECACHED keeps it out: that list is for files loaded on demand)' : ''} \u2014 offline, every page load would ask for a script the cache does not hold`); TALLY.problems++; bad++; }
  }
  // An entry for a file that is no longer a shell file excuses nothing — remove it.
  for (const f of SHELL_NOT_PRECACHED) {
    if (!SHELL_FILES.includes(f)) { err(`checks.mjs SHELL_NOT_PRECACHED lists '${f}', which is not in SHELL_FILES — delete the entry`); TALLY.problems++; bad++; }
  }
  /* PRECACHE_CRITICAL is the whole install since 2026-11-09 (shell first: the
     rest of ASSETS is filled best-effort after the worker takes over, by
     precacheRest() in sw.js). An entry that isn't in
     ASSETS would be fetched by the install but skipped by every check above,
     including the ASSETS→disk one — so a typo there could hard-fail the
     install for the whole class with nothing to show for it. */
  /* Its own counter. Sharing `bad` meant an unrelated failure above silently
     suppressed a true "criticals fine" line, so a green run and a run whose
     criticals were never confirmed looked the same. */
  let critBad = 0;
  const cm = src.match(/const PRECACHE_CRITICAL = \[([\s\S]*?)\];/);
  if (!cm) { err('could not find PRECACHE_CRITICAL in sw.js'); TALLY.problems++; critBad++; }
  else {
    const critical = swEntries(cm[1]);
    for (const c of critical) {
      if (!assets.includes(c))
        { err(`sw.js PRECACHE_CRITICAL lists './${c}' but ASSETS doesn't — the install would fetch a file nothing else checks`); TALLY.problems++; critBad++; }
    }
    if (critBad === 0) ok(`${critical.length} critical precache entries all present in ASSETS`);
  }
  if (bad === 0) ok(`sw.js ASSETS ↔ shell files in sync (${assets.length} assets; ${SHELL_NOT_PRECACHED.length} shell files kept out on purpose: ${SHELL_NOT_PRECACHED.join(', ')}); all ${pageScripts.length} scripts index.html loads on every page are precached`);
}

/* Ratchet (2026-09-02 audit): a local file that shipped content REFERENCES but
   sw.js never precaches breaks offline for any student who goes offline before
   first viewing it — then self-heals on their next online view, so it is nearly
   invisible in normal testing. checkSwAssets() above only walks ASSETS→disk and
   SHELL_FILES→ASSETS, and SHELL_FILES carries no img/ or standalone-page
   entries, so this whole class slipped past it. Three were live at once:
   img/m1-note-circle-{en,es}.svg (module-1.js's tuner note-circle figure) and
   mood-chart.html (a student nav button in index.html). Walk the actual
   references rather than a hand-maintained list, so a new figure or page is
   caught the first time it ships.

   tabs/ is deliberately exempt: those pages are runtime-cached cache-first and
   fingerprinted via TAB_PAGES, not precached. Dangling references are left to
   the asset checks — this one only asks "is what we ship also cached?" */
function checkPrecacheCoverage(src) {
  const m = src.match(/const ASSETS = \[([\s\S]*?)\];/);
  if (!m) return;                     // checkSwAssets already reported the parse failure
  const assets = new Set([...m[1].matchAll(/'\.\/([^']+)'/g)].map(x => x[1]));

  const refs = new Map();             // referenced path -> first file referencing it
  const froms = new Map();            // referenced path -> every file referencing it
  /* The trailing lookahead matters: without it `label.htmlFor='…'` in
     teacher.js reads as a reference to a file called label.html. */
  const re = /(?:^|['"(\s])(?:\.\/)?(img\/[A-Za-z0-9._-]+\.(?:svg|jpg|jpeg|png|gif|webp)|[A-Za-z0-9._-]+\.html)(?![A-Za-z0-9._-])/g;
  for (const file of ['index.html', 'app.js', 'teacher.js', 'class-activities.js', ...MODULE_FILES]) {
    let text;
    try { text = siteText(file, ROOT); } catch { continue; }
    /* Comments masked first. class-activities.js documents its own schema in
       a 176-line header comment whose example figure path is deliberately
       fictional — reading it as a real reference would fail every push. */
    text = file.endsWith('.html')
      ? text.replace(/<!--[\s\S]*?-->/g, '')
      : maskComments(text);
    for (const r of text.matchAll(re)) {
      if (!refs.has(r[1])) refs.set(r[1], file);
      if (!froms.has(r[1])) froms.set(r[1], new Set());
      froms.get(r[1]).add(file);
    }
  }

  let bad = 0, missing = 0, consoleOnly = 0;
  for (const [p, from] of refs) {
    /* Does it exist at all? Nothing asked this before 2026-09-08: this walk
       skipped anything not on disk as "another check's job", and there was no
       other check — so a figure path with a typo would have shipped as a
       broken image in a student's card with every check green. */
    try { readFileSync(join(ROOT, p)); }
    catch {
      err(`${from} references './${p}' but no such file exists — it would ship as a broken image`);
      TALLY.problems++; bad++; missing++;
      continue;
    }
    /* A console-only page (CONSOLE_ONLY_PAGES in lib.mjs: lyrics.html, quick songs stage 4) is never precached: no
       student opens it. The console (teacher.js) may name it; any other file named here may not. */
    if (CONSOLE_ONLY_PAGES.includes(p)) {
      const students = [...froms.get(p)].filter(f => f !== 'teacher.js');
      if (students.length) {
        err(`${students.join(', ')} names './${p}', a console-only page (CONSOLE_ONLY_PAGES in tools/checks/lib.mjs): only the console (teacher.js) may open it`);
        TALLY.problems++; bad++;
      } else consoleOnly++;
      continue;
    }
    if (!assets.has(p)) {
      err(`${from} references './${p}' but sw.js ASSETS doesn't precache it — a student who goes offline before opening it gets nothing`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`every referenced img/ file and standalone page exists and is precached (${refs.size} checked${consoleOnly ? `; ${consoleOnly} console-only page named by the console alone, not precached: ${CONSOLE_ONLY_PAGES.join(', ')}` : ''})`);
  else if (!missing) ok(`all ${refs.size} referenced files exist on disk`);
}

/* 1cp. Tuning Simulator (tuning-sim.html, 2026-11-06) — pins only. It practises
   reading a tuner with no guitar and no mic, so: the defaults are the work
   order's (sound on, string names shown in Phase 1, hidden in Phase 2), the page never
   asks for the mic, and it loads neither app.js nor tuner.js (tuner.js owns the
   mic). The round logic itself is run by tools/tuning-sim-proof.mjs (1,000
   rounds), which is NOT part of this file; the circle's drawing direction is run
   here too (2026-11-08). Review round 2 (2026-11-08) added pins on the lines that
   DRAW and TURN (notes at ringPt(i), one arrow, the peg's turn and its two icons,
   Space/Enter, focus after a key, a held Enter, green only when done, the peg-foot
   layout), the answer sentences' way words, where a miss is counted, and the Module 1
   note-circle figure and its step. tools/smoke.mjs runs the same things for real. */
const SIM_CIRCLE = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];   // the simulator's and the Module 1 figure's circle (Jonathan, 2026-12-22)
function checkTuningSim() {
  head('1cp. Tuning Simulator: defaults, levels and the no-mic rule are pinned');
  let src;
  try { src = readFileSync(join(ROOT, 'tuning-sim.html'), 'utf8'); }
  catch { err('tuning-sim.html is missing'); TALLY.problems++; return; }
  const code = src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
  let bad = 0;
  /* Its colours are copies of styles.css's (light, then dark): every token both :root blocks set must be equal. */
  const roots = s => [...s.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/:root\s*\{([^}]*)\}/g)].map(x => Object.fromEntries([...x[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map(y => [y[1], y[2].replace(/\s+/g, '').toLowerCase()])));
  const mine = roots(src), site = roots(readFileSync(join(ROOT, 'styles.css'), 'utf8'));
  let shared = 0;
  ['light', 'dark'].forEach((scheme, i) => Object.entries(mine[i] || {}).forEach(([k, v]) => {
    if (!site[i] || !(k in site[i]) || !/color|#|rgba?\(/.test(v)) return;
    shared++;
    if (site[i][k] !== v) { err(`tuning-sim.html ${scheme} ${k} is ${v}, styles.css has ${site[i][k]}: the simulator's colours are copies, change both`); TALLY.problems++; bad++; }
  }));
  if (shared < 36) { err(`1cp compared only ${shared} colours of tuning-sim.html with styles.css (at least 36): a :root block moved`); TALLY.problems++; bad++; }
  const m = code.match(/const DEFAULTS = \{([^}]*)\};/);
  const want = 'soundOn: true';   // 2026-11-09: no naming step, so no string-names defaults
  if (!m || m[1].trim().replace(/\s+/g, ' ') !== want) { err(`tuning-sim.html DEFAULTS must be { ${want} } (found: ${m ? m[1].trim() : 'nothing'})`); TALLY.problems++; bad++; }
  if (/getUserMedia|mediaDevices/.test(code)) { err('tuning-sim.html asks for the mic (getUserMedia / mediaDevices) — it must never'); TALLY.problems++; bad++; }
  if (/<script\b[^>]*\bsrc=/i.test(code)) { err('tuning-sim.html loads a script file — it is standalone (no app.js, no tuner.js, no i18n.js)'); TALLY.problems++; bad++; }
  /* The one file it adds, after it works without it: the quiz's 3D guitar (Jonathan, 2026-12-22). The drawing stays until 3D is ready, and comes back if 3D gives out. */
  const added = [...code.matchAll(/\.src = ([^;]+);/g)].map(x => x[1]).join();
  if (added !== "'tuning-guitar.js'") { err(`tuning-sim.html adds the script files [${added}], expected only 'tuning-guitar.js'`); TALLY.problems++; bad++; }
  for (const [line, what] of [["window.addEventListener('load', () => setTimeout(load3d, 0))", 'the 3D guitar loads only after the page'], ["if (!i || i.kind !== '3d') { g.destroy(); return; }", 'the drawing stays where 3D cannot run'], ["if (i.kind === 'flat' && guitar) setTimeout(drop3d, 0);", 'the drawing comes back when 3D gives out'],
    ['guitar.turned(S.round.idx, S.cents - was)', 'the 3D button turns with the pitch'], ['guitar.select(S.round.idx)', 'the 3D guitar shows the string to tune'], ['document.head.appendChild(s);', 'the 3D guitar file is really added'], ["document.querySelector('.left').classList.remove('has3d'); $('solid').className = 'solid wait';", 'the drawing back in its place when 3D gives out'], ['still: true', 'one sound and one string picker: this page']]) if (!code.includes(line)) { err(`tuning-sim.html lost its line for: ${what} (${line})`); TALLY.problems++; bad++; }
  if (!/S\.soundOn\s*=\s*DEFAULTS\.soundOn/.test(code) && !/soundOn:\s*DEFAULTS\.soundOn/.test(code)) { err('tuning-sim.html does not start its sound switch from DEFAULTS.soundOn'); TALLY.problems++; bad++; }
  /* 2026-11-09 (Jonathan): no strings picture and no "Which string is this?" — the page says which string to tune and what the tuner shows. */
  if (/id="names-sw"|id="strings"|function answerName|data-name=/.test(code)) { err('tuning-sim.html still has the string-naming step (names-sw, the strings picture, answerName or data-name buttons) — removed 2026-11-09'); TALLY.problems++; bad++; }
  if (!/<b id="t-str"><\/b>/.test(code) || !/<b id="t-shows"[^>]*><\/b>/.test(code) || !/el\.tStr\.textContent = known \? stringLabel\(r\.idx\) : '';/.test(code) || !/el\.tShows\.textContent = S\.disp\.letter \|\| '—';/.test(code)) { err('tuning-sim.html must show the string to tune (#t-str, stringLabel) and the letter the tuner shows (#t-shows, S.disp.letter), filled in ringRender()'); TALLY.problems++; bad++; }
  /* The levels (needle; the next letter; a touching sharp; both, with about one in four 2 or 3 letters away = stop and ask,
     the Module 1 lesson's "More than 1 letter away … stop and ask"; the seven-letter circle is Jonathan's, 2026-12-22), and
     a first visit starts on level 1. Games page: a card that goes to this page. */
  if (!/const LEVELS = \[ \{ kinds:\[\] \}, \{ kinds:\['letter'\] \}, \{ kinds:\['sharp'\] \}, \{ kinds:\['letter','sharp'\], far:0\.25 \} \];/.test(code) || !/const NEAR_MAX = 1;/.test(code)) { err('tuning-sim.html LEVELS must be: needle only, the next letter, a touching sharp, then both with about one round in four far (stop and ask), and NEAR_MAX 1 (the lesson: more than 1 letter away, stop and ask)'); TALLY.problems++; bad++; }
  if (!/function clampLevel\(n\)\{[^}]*\? n : 1;/.test(code) || !/S\.level\s*=\s*loadLevel\(\)/.test(code)) { err('tuning-sim.html must start a first visit on level 1 (clampLevel falls back to 1; S.level = loadLevel())'); TALLY.problems++; bad++; }
  let coachSrc = ''; try { coachSrc = siteSource('coach.js', ROOT); } catch {}
  if (!/key:'tuningsim'[^}]*guitar:false[^}]*href:'tuning-sim\.html'/.test(coachSrc)) { err("coach.js GAMES_META has no { key:'tuningsim', …, guitar:false, …, href:'tuning-sim.html' } card — the Tuning Simulator lives on the Games page, with the games that need no guitar"); TALLY.problems++; bad++; }
  /* 2026-11-08: the direction (Jonathan, settled: Tighten = counterclockwise = the note goes up;
     Loosen = clockwise = down). 2026-12-22: Loosen is the left button and the Left key, Tighten the right,
     as in the tuning quiz. The circle is drawn from ringPt/ringArc in the ROUND-LOGIC
     block, run here: the seven letters A to G (Jonathan, 2026-12-22, as in the Module 1 lesson and the tuning quiz),
     each next one 360/7 degrees CLOCKWISE on the screen (A, B, C…; Jonathan, 2026-11-09), A at the
     top, and the arrow's SVG sweep flag 1 (clockwise on screen) for Up, 0 for Down, small arc, from the tuner's
     note to the string's. tools/tuning-sim-proof.mjs works the arcs out in full; tools/smoke.mjs measures
     the drawn arrow. The words that say the direction are pinned as one set, EN and ES. */
  let dirBad = 0, lvl = null;
  const rl = src.match(/\/\* ROUND-LOGIC-START \*\/([\s\S]*?)\/\* ROUND-LOGIC-END \*\//);
  try { lvl = vm.runInContext(`(function(){ ${rl[1]}\n return { NOTES, wheelPos, WHEEL, RC, RA, ringPt, ringArc, ringMove }; })()`, vm.createContext({})); }
  catch (e) { err(`tuning-sim.html: could not run the ROUND-LOGIC block for ringPt / ringArc (${e.message})`); TALLY.problems++; bad++; }
  if (lvl) {
    const ang = ([x, y]) => Math.atan2(lvl.RC - y, x - lvl.RC) * 180 / Math.PI;
    const W7 = lvl.WHEEL, NW = W7.length, STEP = 360 / 7;
    if (W7.join() !== SIM_CIRCLE.join()) { dirBad++; err(`tuning-sim.html WHEEL is [${W7}] — the circle is the seven letters from A: ${SIM_CIRCLE} (Jonathan, 2026-12-22)`); }
    for (let i = 0; i < NW; i++) {
      const step = ((ang(lvl.ringPt((i + 1) % NW, 88)) - ang(lvl.ringPt(i, 88))) % 360 + 540) % 360 - 180;
      if (Math.abs(step + STEP) > 0.01) { dirBad++; if (dirBad < 3) err(`tuning-sim.html ringPt: ${W7[(i + 1) % NW]} is ${step.toFixed(1)} degrees from ${W7[i]} on screen (+ = counterclockwise) — each next note must be ${STEP.toFixed(1)} degrees CLOCKWISE (A, B, C… going up)`); }
    }
    const top = lvl.ringPt(0, 88);
    if (Math.abs(top[0] - lvl.RC) > 0.01 || top[1] >= lvl.RC) { dirBad++; err(`tuning-sim.html ringPt: ${W7[0]} is not at the top of the circle`); }
    let arcs = 0;
    for (const A of lvl.NOTES) for (const B of W7) {   // every note the tuner can show, sharps too, to every letter
      const mv = lvl.ringMove(A, B), a = lvl.wheelPos(A), b = lvl.wheelPos(B);
      if (!mv.n || mv.n === 3.5) continue;   // 3.5 is never drawn (a sharp starts half a letter away)
      const n = (lvl.ringArc(a, b, mv.way === 'up').match(/-?[\d.]+/g) || []).map(Number), p1 = lvl.ringPt(a, lvl.RA), p2 = lvl.ringPt(b, lvl.RA);
      const same = (u, v) => Math.abs(u - v) < 0.06;
      if (n.length === 9 && same(n[0], p1[0]) && same(n[1], p1[1]) && n[2] === lvl.RA && n[3] === lvl.RA && n[5] === 0 && n[6] === (mv.way === 'up' ? 1 : 0) && same(n[7], p2[0]) && same(n[8], p2[1])) arcs++;
      else { dirBad++; if (dirBad < 3) err(`tuning-sim.html ringArc ${A}->${B} (${mv.way}) draws "${lvl.ringArc(a, b, mv.way === 'up')}" — expected a small arc of radius RA from the tuner's note to the string's, sweep flag ${mv.way === 'up' ? 1 : 0} (${mv.way === 'up' ? 'clockwise' : 'counterclockwise'} on screen)`); }
    }
    if (arcs !== 72) { dirBad++; err(`tuning-sim.html: ${arcs} of 72 circle arrows are drawn the right way`); }
  }
  if (!/arc\.setAttribute\('d', ringArc\(wheelPos\(r\.letter\), wheelPos\(r\.target\), up\)\)/.test(code) || !/const up = r\.way === 'up';/.test(code)) { dirBad++; err("tuning-sim.html ringRender must draw the arrow with ringArc(letter, target, r.way === 'up') (the checked function; r.way is the pitch's way, also on a stop-and-ask round)"); }
  let I = null;
  const im = src.match(/const I = (\{[\s\S]*?\n\});/);
  try { I = vm.runInContext('(' + im[1] + ')', vm.createContext({})); } catch (e) { err(`tuning-sim.html: could not read the en/es word table (${e && e.message})`); TALLY.problems++; bad++; }
  const DIR_WORDS = {
    en: { tightenTurn: 'turn counterclockwise', loosenTurn: 'turn clockwise', ringUp: '↻ up', ringDown: '↺ down',
      up: 'Too low — tighten', down: 'Too high — loosen' },
    es: { tightenTurn: 'gira en sentido antihorario', loosenTurn: 'gira en sentido horario', ringUp: '↻ sube', ringDown: '↺ baja',
      up: 'Muy baja — aprieta', down: 'Muy alta — afloja' }
  };
  const dirWordCount = Object.values(DIR_WORDS).reduce((n, o) => n + Object.keys(o).length, 0);
  let words = 0;
  if (I) for (const lang of ['en', 'es']) for (const [k, want] of Object.entries(DIR_WORDS[lang])) {
    if (I[lang] && I[lang][k] === want) words++; else { dirBad++; err(`tuning-sim.html ${lang} ${k} is "${I[lang] && I[lang][k]}" — the direction words are pinned as one set: "${want}"`); }
  }
  if (!/if \(e\.key !== 'ArrowLeft' && e\.key !== 'ArrowRight'\) return;/.test(code) || !/const dir = e\.key === 'ArrowLeft' \? -1 : 1/.test(code)) { dirBad++; err('tuning-sim.html: the Left arrow key must loosen (dir -1) and the Right arrow key tighten (dir 1)'); }
  /* Every data-t / data-tl key in both languages; the no-script fallback text is the English word; every aria-label or title goes through data-tl. */
  let twins = 0;
  if (I) {
    const html = src.replace(/<script[\s\S]*?<\/script>/g, '');
    const ent = t => t.replace(/&larr;/g, '←').replace(/&rarr;/g, '→').replace(/&middot;/g, '·').replace(/&mdash;/g, '—').replace(/&amp;/g, '&');
    for (const [, k] of html.matchAll(/data-tl?="([A-Za-z0-9]+)"/g)) { if (typeof I.en[k] === 'string' && typeof I.es[k] === 'string') twins++; else { bad++; TALLY.problems++; err(`tuning-sim.html uses "${k}" but its word table has no ${typeof I.en[k] === 'string' ? 'es' : 'en'} "${k}"`); } }
    for (const [, k, text] of html.matchAll(/data-t="([A-Za-z0-9]+)">([^<]*)</g)) if (I.en[k] !== undefined && ent(text) !== I.en[k]) { bad++; TALLY.problems++; err(`tuning-sim.html: the no-script text of data-t="${k}" is "${ent(text)}" but the English word is "${I.en[k]}"`); }
    for (const [tag] of html.matchAll(/<[a-z][^>]*\b(?:aria-label|title)="[^"]*"[^>]*>/g)) if (!/\bdata-tl="[A-Za-z0-9]+"/.test(tag)) { bad++; TALLY.problems++; err(`tuning-sim.html: ${tag.slice(0, 80)} has an aria-label/title with no data-tl (it stays English in Spanish)`); }
  }
  /* A miss (a wrong way; the naming step is gone since 2026-11-09) restarts the three-clean-rounds count; the level-up line names the NEW level's top distance. */
  const missOk = (code.match(/S\.roundClean = false;/g) || []).length === 1 && /S\.roundClean = true;/.test(code) && /S\.clean = S\.roundClean \? S\.clean \+ 1 : 0;/.test(code);
  if (!missOk) { bad++; TALLY.problems++; err('tuning-sim.html: a wrong way must set S.roundClean = false (once), newRound() sets it true, and endRound() does S.clean = S.roundClean ? S.clean + 1 : 0 (a miss starts the count again)'); }
  /* WHERE the two misses are: the wrong branch of each answer, with the right/wrong test on the real answer. */
  if (!/if \(w === r\.answer\) \{ S\.fb = r\.far \? T\('wayOk'\) \+ ' ' \+ sentence : T\('wayOk'\); S\.fbClass = 'ok'; \}\s*else \{ S\.fb = T\(r\.far \? 'stopNo' : w === 'stop' \? 'wayNear' : 'wayWrong'\) \+ sentence; S\.fbClass = 'bad'; S\.roundClean = false; \}/.test(code)) { bad++; TALLY.problems++; err("tuning-sim.html: S.roundClean = false must sit in the WRONG branch of answerWay (if (w === S.round.answer) { …'ok' } else { …'bad'; S.roundClean = false; })"); }
  /* 2026-11-08 (review round 2): the circle as DRAWN and the peg as turned, pinned on the lines that do it.
     tools/smoke.mjs measures the drawn notes and arrow in a real browser; these fail without one. */
  const pin = (re, what) => { if (!re.test(code)) { dirBad++; err(`tuning-sim.html: ${what}`); return 0; } return 1; };
  let pins = 0;
  if (lvl && lvl.WHEEL.join() === SIM_CIRCLE.join()) pins++; else { dirBad++; err(`tuning-sim.html WHEEL is [${lvl && lvl.WHEEL}], expected ${SIM_CIRCLE}`); }
  pins += pin(/WHEEL\.forEach\(\(n, i\) => \{ const \[x, y\] = ringPt\(i, RR\); h \+= '<g class="rn' \+ \(STRINGS\.some\(t => t\.note === n\) \? ' str' : ''\) \+ '" data-note="' \+ n \+ '"><circle cx="' \+ x\.toFixed\(1\) \+ '" cy="' \+ y\.toFixed\(1\)/, "ringInit must draw note i of WHEEL (data-note n; the string notes .str, blue like the lesson's figure) at ringPt(i, RR), the checked function");
  const dSets = (code.match(/\.setAttribute\('d',/g) || []).length, arcSets = (code.match(/arc\.setAttribute\('d', ringArc\(/g) || []).length;
  if (dSets !== 2 || arcSets !== 1 || !/arc\.setAttribute\('d', ''\)/.test(code)) { dirBad++; err(`tuning-sim.html: the arrow's path must be set in exactly two places, once from ringArc(…, up) and once to '' (found ${arcSets} ringArc, ${dSets} in all)`); } else pins++;
  pins += pin(/S\.pegAngle -= dir \* c \* DEG_PER_CENT;/, 'tick() must turn the peg S.pegAngle -= dir * c * DEG_PER_CENT (Tighten, dir 1, turns it counterclockwise: CSS rotate() is clockwise for positive degrees)');
  pins += pin(/const DEG_PER_CENT = [1-9]\d*;/, 'DEG_PER_CENT must be a positive whole number of degrees');
  pins += pin(/id="peg-down" data-dir="-1"[^]*?id="peg-up" data-dir="1"/, 'Loosen (#peg-down, the left button, as in the quiz) must come first with data-dir="-1", then Tighten (#peg-up) with data-dir="1"');
  pins += pin(/b\.addEventListener\('click', e => \{ if \(e\.detail === 0 && S\.state === 'turn'\) \{ ensureCtx\(\); tick\(\+b\.dataset\.dir, TICK_CENTS\); \} \}\);/, "Space/Enter on Tighten or Loosen must turn the peg one tick (the click handler with e.detail === 0), and a mouse click must not tick a second time");
  pins += pin(/g\.classList\.toggle\('done', n === tgt && n === cur && S\.disp\.inTune\)/, "ringRender must mark .rn.done only on the string's note while the tuner shows it AND it is in tune");
  pins += pin(/\.peg-foot \.btn\{white-space:nowrap;flex-shrink:0\}/, '"Pluck again" must stay on one line: .peg-foot .btn{white-space:nowrap;flex-shrink:0}');
  pins += pin(/<div class="peg-foot">\s*<button type="button" class="btn" id="pluck"/, '"Pluck again" (#pluck, class btn) must be the first thing in .peg-foot');
  pins += pin(/\.peg-panel \.peg-btn\{align-self:stretch\}/, 'Tighten and Loosen must stay the same height: .peg-panel .peg-btn{align-self:stretch}');
  pins += pin(/if \(lost \? !lastKey : a\.closest\('\.top'\)\) return;/, 'focusFirst() must move the focus only after a key press, never after a mouse click or out of the top bar');
  pins += pin(/if \(e\.key !== 'Enter' && e\.key !== ' '\) return;\s*if \(!e\.repeat\) keyOn = e\.target;\s*else if \(e\.target !== keyOn\) e\.preventDefault\(\);/, 'a held Enter OR Space must count only on the control it went down on (else it answers the next question by itself: a Space held through the pause clicks the first name button on keyup)');
  pins += pin(/document\.addEventListener\('keydown', e => \{\s*lastKey = true;/, 'every keydown must set lastKey (focusFirst moves the focus only after a key press)');
  pins += pin(/function saveLevel\(\)\{\s*try \{ if \(S\.level > clampLevel\(localStorage\.getItem\(LEVEL_KEY\)\)\) localStorage\.setItem\(LEVEL_KEY, String\(S\.level\)\); \} catch\(e\)\{\}/, 'saveLevel() must never lower the saved level (a ?level=2 look must not undo a level 4)');
  pins += pin(/<button type="button" class="sw" id="restart-btn" data-t="startOver">Start over<\/button>/, 'the "Start over" button (#restart-btn, data-t startOver) must be in the top bar');
  pins += pin(/el\.restart\.addEventListener\('click', \(\) => \{\s*try \{ localStorage\.removeItem\(LEVEL_KEY\); localStorage\.removeItem\('gc-tuningsim-phase2'\); \} catch\(e\)\{\}\s*stopHold\(\);\s*S\.level = 1; S\.clean = 0; S\.tuned = 0; S\.prev = -1; S\.note = '';\s*newRound\(\);/, "Start over must clear the saved level (and the old Phase 2 key), go back to level 1 and drop the old level's line (S.note), then deal a new round");
  /* Which peg is which string (2026-12-22): on a real 3+3 headstock low E and high e are nearest the neck, then A and B, then D and G at the tip. The neck is drawn on the right. */
  const spots = (code.match(/const PEG_SPOTS = (\[\[[\d., \[\]]+\]\]);/) || [])[1], spot = spots ? JSON.parse(spots) : [], drawn = {};
  for (const [, x, , l] of (code.match(/<g class="pl">([\s\S]*?)<\/g>/) || ['', ''])[1].matchAll(/<text x="([\d.]+)" y="([\d.]+)">([EADGBe])<\/text>/g)) drawn[l] = +x;
  const neckX = +(code.match(/<g id="peg-hs">\s*<path d="M([\d.]+) /) || [])[1], xs = 'EADGBe'.split('').map((l, i) => spot[i] && spot[i][0] === drawn[l] ? drawn[l] : NaN);
  if (xs[0] > xs[1] && xs[1] > xs[2] && xs[5] > xs[4] && xs[4] > xs[3] && neckX > xs[0] && neckX > xs[5]) pins++;
  else { dirBad++; err(`tuning-sim.html: the pegs sit at x = ${xs} (low E, A, D, G, B, high e; NaN = PEG_SPOTS and the drawn letter differ), the neck starts at ${neckX}: low E and high e must be nearest the neck, then A and B, then D and G at the tip, as on a real guitar`); }
  pins += pin(/levelUp2:'Level 2\. Now the tuner shows the letter just before or just after the string\\'s letter\. Use the circle to choose Too low or Too high\.',\s*levelUp3:'Level 3\. Now the tuner shows a sharp \(#\)\. A sharp is between two letters: G# is above G and below A\.',\s*levelUp4:'Level 4\. Now the tuner can show the next letter, a sharp, or a letter 2 or more away: then stop and ask\.'/, 'the English level-up lines (what the tuner shows on the new level; level 3 says what a sharp is)');
  pins += pin(/levelUp2:'Nivel 2\. Ahora el afinador muestra la letra justo antes o justo después de la letra de la cuerda\. Usa el círculo para elegir Muy baja o Muy alta\.',\s*levelUp3:'Nivel 3\. Ahora el afinador muestra un sostenido \(#\)\. Un sostenido está entre dos letras: G# está arriba de G y abajo de A\.',\s*levelUp4:'Nivel 4\. Ahora el afinador puede mostrar la letra de al lado, un sostenido, o una letra a 2 o más: entonces detente y pregunta\.'/, 'the Spanish level-up lines');
  /* A sharp: its sentence for each way, the two letters it is between, and its dot half-way between them. */
  pins += pin(/if \(r\.kind === 'sharp'\) return T\(r\.way === 'up' \? 'waySharpUp' : 'waySharpDown', \{ \.\.\.sharpBetween\(r\.letter\), y: r\.target \}\);/, "waySentence must say waySharpUp for a string that is too low and waySharpDown for one too high");
  pins += pin(/function sharpBetween\(x\)\{ const i = WHEEL\.indexOf\(x\.charAt\(0\)\); return \{ x, p: WHEEL\[i\], q: WHEEL\[\(i \+ 1\) % 7\] \}; \}/, 'sharpBetween: a sharp is between its own letter and the next');
  pins += pin(/const \[x, y\] = ringPt\(wheelPos\(cur\), RR\); dot\.setAttribute\('cx', x\.toFixed\(1\)\); dot\.setAttribute\('cy', y\.toFixed\(1\)\); \}\s*dot\.setAttribute\('visibility', onSharp \? 'visible' : 'hidden'\);/, "ringRender must draw the sharp's dot at ringPt(wheelPos(cur)), and only while the tuner shows a sharp");
  /* Green on the circle only once the string is done: every .rn rule that paints green also needs .done. */
  const css = (code.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const greenRn = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => /\.rn\b/.test(sel) && /var\(--green-(?:bg|text)\)/.test(body));
  const greenBad = greenRn.flatMap(([, sel]) => sel.split(',').map(s => s.trim()).filter(s => /\.rn\b/.test(s) && !/\.done\b/.test(s)));
  if (greenBad.length || greenRn.length < 2) { dirBad++; err(`tuning-sim.html: a note on the circle is green without .done (${greenBad.join(' | ') || `${greenRn.length} green .rn rules, expected the circle and its letter`}) — green means the string is tuned`); } else pins++;
  /* The two peg icons: sweep flag 1 is clockwise on screen, and each scale(-1,1) mirrors it. Tighten's must turn counterclockwise, Loosen's clockwise. */
  const iconTurn = id => {
    const b = (src.match(new RegExp(`<button[^>]*id="${id}"[^>]*>[\\s\\S]*?</svg>`)) || [''])[0];
    const sw = (b.match(/<path class="arc" d="M[\d.\s]+A\s*[\d.]+\s+[\d.]+\s+[\d.]+\s+[01]\s+([01])\s/) || [])[1];
    return sw == null ? 'no arc' : ((+sw) ^ ((b.match(/scale\(-1,\s*1\)/g) || []).length % 2)) ? 'clockwise' : 'counterclockwise';
  };
  if (iconTurn('peg-up') !== 'counterclockwise' || iconTurn('peg-down') !== 'clockwise') { dirBad++; err(`tuning-sim.html: the Tighten icon turns ${iconTurn('peg-up')} and the Loosen icon ${iconTurn('peg-down')} (expected counterclockwise, clockwise)`); } else pins++;
  /* The answer sentences: an "up" sentence says up and Tighten, a "down" one down and Loosen, never the other way's words. */
  const WAY = { en: { up: [/\bup\b/, /\bTighten\b/], down: [/\bdown\b/, /\bLoosen\b/] }, es: { up: [/\b(?:arriba|sube|subir)\b/i, /\bAprieta\b/], down: [/\b(?:abajo|bajar)\b/i, /\bAfloja\b/] } };
  let ways = 0;
  if (I) for (const lang of ['en', 'es']) for (const [k, w] of [['wayUpN', 'up'], ['wayFlat', 'up'], ['waySharpUp', 'up'], ['wayDownN', 'down'], ['waySharp', 'down'], ['waySharpDown', 'down']]) {
    const s = String(I[lang] && I[lang][k]), other = w === 'up' ? 'down' : 'up';
    if (WAY[lang][w].every(re => re.test(s)) && !WAY[lang][other].some(re => re.test(s))) ways++;
    else { dirBad++; err(`tuning-sim.html ${lang} ${k} is "${s}" — it must say ${w} with ${w === 'up' ? 'Tighten / Aprieta' : 'Loosen / Afloja'}, and none of the ${other} words`); }
  }
  if (pins !== 25 || ways !== 12) { dirBad++; err(`tuning-sim.html: ${pins} of 25 drawing/peg/keyboard pins and ${ways} of 12 answer sentences held (every one must)`); }
  /* The Module 1 note-circle figure and its step ("Right needle, wrong letter") turn the same way as this page. */
  const FIG = { en: ['HIGHER = tighten ↻', '↺ LOWER = loosen', 'More than 1 letter away? stop and ask'], es: ['MÁS AGUDA = aprieta ↻', '↺ MÁS GRAVE = afloja', '¿A más de 1 letra? detente y pregunta'] };
  const CIRCLE = SIM_CIRCLE;
  let figs = 0;
  for (const lang of ['en', 'es']) {
    let svg = ''; try { svg = readFileSync(join(ROOT, 'img', `m1-note-circle-${lang}.svg`), 'utf8'); } catch {}
    const why = [];
    const g = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="140"/), cx = g ? +g[1] : NaN, cy = g ? +g[2] : NaN;
    const nodes = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="28" fill="([^"]+)"[^>]*\/>\s*<text[^>]*>([^<]+)<\/text>/g)].map(m => ({ a: Math.atan2(cy - +m[2], +m[1] - cx) * 180 / Math.PI, fill: m[3].toLowerCase(), n: m[4] }));
    if (nodes.map(x => x.n).join() !== CIRCLE.join()) why.push(`the letters are [${nodes.map(x => x.n)}], expected [${CIRCLE}] in drawing order`);
    else {
      if (Math.abs(nodes[0].a - 90) > 0.5) why.push(`A sits at ${nodes[0].a.toFixed(1)} degrees, not the top`);
      const off = nodes.filter((x, i) => Math.abs((((nodes[(i + 1) % 7].a - x.a) % 360) + 540) % 360 - 180 + 360 / 7) > 0.5).map(x => x.n);
      if (off.length) why.push(`the letter after ${off.join(', ')} is not 360/7 degrees CLOCKWISE`);
      const blue = nodes.filter(x => x.fill === '#1f4e79').map(x => x.n).sort().join();
      if (blue !== 'A,B,D,E,G') why.push(`the blue letters are [${blue}], expected the string letters A,B,D,E,G`);
    }
    const arrow = svg.match(/<path d="M\s*[\d.]+\s+[\d.]+\s+A\s*[\d.]+\s+[\d.]+\s+[\d.]+\s+[01]\s+([01])\s[^"]*"[^>]*stroke="#3b6d11"/);
    if (!arrow || arrow[1] !== '1') why.push(`the green "higher" arrow's sweep flag is ${arrow ? arrow[1] : 'missing'} (1 = clockwise)`);
    for (const t of FIG[lang]) if (!svg.includes('>' + t + '</text>')) why.push(`no label "${t}"`);
    if (why.length) { dirBad++; err(`img/m1-note-circle-${lang}.svg: ${why.join('; ')}`); } else figs++;
  }
  let m1 = ''; try { m1 = readFileSync(join(ROOT, 'module-1.js'), 'utf8'); } catch {}
  const si = m1.indexOf("label: 'Right needle, wrong letter'"), m1step = si >= 0 ? m1.slice(si, m1.indexOf('skills:', si)) : '';
  const m1f = k => (m1step.match(new RegExp(`\\n\\s*${k}: '((?:[^'\\\\]|\\\\.)*)'`)) || [])[1] || '';
  const m1alt = (k, lang) => (m1f(k).match(new RegExp(`<img src="img/m1-note-circle-${lang}\\.svg" alt="([^"]*)"`)) || [])[1] || '';
  const M1 = { en: { alt: m1alt('text', 'en'), hint: m1f('hint'), yes: /(?<!counter)clockwise/, no: /counterclockwise/i }, es: { alt: m1alt('text_es', 'es'), hint: m1f('hint_es'), yes: /en sentido horario/, no: /antihorario/i } };
  let m1ok = 0;
  for (const lang of ['en', 'es']) for (const part of ['alt', 'hint']) {
    const s = M1[lang][part];
    if (M1[lang].yes.test(s) && !M1[lang].no.test(s)) m1ok++;
    else { dirBad++; err(`module-1.js "Right needle, wrong letter" ${lang} ${part === 'alt' ? `figure alt (img/m1-note-circle-${lang}.svg)` : part} is "${s.slice(0, 90)}…" — it must say the circle goes ${lang === 'en' ? 'clockwise' : 'en sentido horario'}, and never the other word`); }
  }
  if (!/S\.level\+\+; S\.clean = 0; saveLevel\(\); leveled = true;\s*S\.note = T\('levelUp' \+ S\.level\);/.test(code) || !I || !['en', 'es'].every(l => [2, 3, 4].every(n => new RegExp(`^(Level|Nivel) ${n}\\. `).test(I[l]['levelUp' + n])))) { bad++; TALLY.problems++; err("tuning-sim.html: the level-up line must be T('levelUp' + S.level) right after S.level++, and levelUp2 to levelUp4 must name their level in both languages"); }
  /* The same limit in every place that says one: the simulator, the Module 1 step and Part 2 of the tuning lesson (ca-101). */
  let ca = ''; try { ca = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); } catch {}
  const LIMIT = [[code, "stop:'More than 1 letter away — stop and ask'"], [code, "stop:'A más de 1 letra — detente y pregunta'"], [m1step, 'it is still one letter too low on the circle'], [m1step, 'todavía está una letra más abajo en el círculo'], [m1step, 'G# is higher than G and lower than A'], [m1step, 'G# es más agudo que G y más grave que A'], [code, 'More than 1 letter away: stop and ask'], [code, 'A más de 1 letra: detente y pregunta'], [m1step, 'More than 1 letter away from the target'], [m1step, '¿Más de 1 letra de distancia'], [m1, 'more than 1 letter away still means stop and ask'], [m1, 'a más de 1 letra de distancia, igual detente'], [ca, 'more than 1 letter away from your string, stop and ask'], [ca, 'a más de 1 letra de tu cuerda, para y pregunta']];
  const noLimit = LIMIT.filter(([s, w]) => !s.includes(w)).map(x => x[1]), oldLimit = [code, m1, ca].filter(s => /more than 2 notes away|más de 2 notas/i.test(s)).length;
  if (noLimit.length || oldLimit) { dirBad++; err(`the "stop and ask" limit must be the same everywhere (more than 1 letter away): missing "${noLimit.join('", "')}"; files that still say 2 notes: ${oldLimit}`); }
  if (figs !== 2 || m1ok !== 4) { dirBad++; err(`the Module 1 note circle: ${figs} of 2 figures and ${m1ok} of 4 alt/hint texts go clockwise, like the Tuning Simulator (every one must)`); }
  if (dirBad) { TALLY.problems++; bad++; }
  if (bad === 0) ok(`tuning-sim.html: defaults pinned (sound on; level 1 first; the four levels; no naming step, the string to tune and the tuner's letter shown), no mic, no script files, and a card on the Games page with the no-guitar games; the circle is the lesson's and runs clockwise (7 of 7 letters, 72 of 72 arrows), ${words} of ${dirWordCount} direction words (EN + ES), ${ways} of 12 answer sentences say the way with its verb, and the arrow keys pinned; ${pins} of 25 drawing/peg/keyboard/wording lines pinned (notes drawn at ringPt(i), one arrow, the peg's turn and icons, Space/Enter, focus, green only when done, the peg-foot layout); the Module 1 figure (${figs} of 2) and its step (${m1ok} of 4 alt/hint) go clockwise; ${twins} data-t/data-tl uses have both languages; a miss restarts the clean count, from the wrong branch of each answer; the level-up line names the new level`);
}

/* Journey pages are referenced by ~30 hand-typed 'tabs/*.html' strings across
   module files and config — none previously validated (the link checker only
   covers external URLs). A renamed/removed journey page shipped a 404 with no
   net; this catches it. */
function checkJourneyPaths() {
  let bad = 0;
  for (const file of [...MODULE_FILES, 'config-main.js']) {
    const src = readFileSync(join(ROOT, file), 'utf8');
    for (const m of src.matchAll(/tabs\/([a-z0-9-]+\.html)/g)) {
      try { readFileSync(join(ROOT, 'tabs', m[1])); }
      catch { err(`${file} references tabs/${m[1]} which does not exist`); TALLY.problems++; bad++; }
    }
  }
  if (bad === 0) ok('all tabs/*.html journey references resolve');
}

/* The Firestore SDK version (currently 10.12.2) is hardcoded as a gstatic.com
   URL fragment independently in app.js, index.html, and each tabs/*.html
   page (sw.js doesn't reference it directly). Nothing else catches a page
   drifting to a different version, so diff every occurrence found. */
/* The teacher's email is the ONLY thing separating the dashboard's data
   from every student, and it is written in two places: TEACHER_EMAIL in
   firebase-config.js (which decides what the UI shows) and isTeacher() in
   firestore.rules (which decides what Firestore actually hands over). If
   they drift, the failure is silent and one-directional — the dashboard
   renders, then every read comes back empty or permission-denied.

   This cannot verify what the Firebase console has DEPLOYED; rules are
   published by hand there. It only keeps the repo self-consistent. */
function checkFirestoreRules() {
  const rulesPath = join(ROOT, 'firestore.rules');
  let rules;
  try { rules = readFileSync(rulesPath, 'utf8'); }
  catch { warn('no firestore.rules in the repo — the security rules exist only in the Firebase console, unversioned'); TALLY.warnings++; return; }

  const cfg = readFileSync(join(ROOT, 'firebase-config.js'), 'utf8');
  const cfgEmail = (cfg.match(/TEACHER_EMAIL\s*=\s*['"]([^'"]+)['"]/) || [])[1];
  const ruleEmails = [...rules.matchAll(/token\.email\s*==\s*['"]([^'"]+)['"]/g)].map(m => m[1]);

  if (!cfgEmail) { warn('could not read TEACHER_EMAIL from firebase-config.js'); TALLY.warnings++; return; }
  if (!ruleEmails.length) { err('firestore.rules has no teacher email check — the dashboard would be readable by any signed-in student'); TALLY.problems++; return; }
  const mismatched = [...new Set(ruleEmails)].filter(e => e !== cfgEmail);
  if (mismatched.length) {
    err(`teacher email drift: firebase-config.js has "${cfgEmail}", firestore.rules has "${mismatched.join('", "')}"`);
    TALLY.problems++;
  } else {
    ok(`firestore.rules teacher email matches firebase-config.js (${cfgEmail})`);
  }
  if (!/email_verified/.test(rules)) {
    warn('firestore.rules does not check email_verified — an unverified account could claim the teacher address');
    TALLY.warnings++;
  }
}

function checkSdkVersion() {
  const FILES = ['app.js', 'live-quiz.js', 'sw.js', 'index.html', ...TAB_PAGES];
  const found = new Map();   // version → Set(files)
  for (const file of FILES) {
    let src;
    try { src = siteText(file, ROOT); } catch { continue; }
    for (const m of src.matchAll(/firebasejs\/(\d+\.\d+\.\d+)\//g)) {
      if (!found.has(m[1])) found.set(m[1], new Set());
      found.get(m[1]).add(file);
    }
  }
  if (found.size === 0) { warn('no Firestore SDK version references found'); TALLY.warnings++; return; }
  if (found.size > 1) {
    err(`Firestore SDK version mismatch — ${found.size} different versions in use:`);
    for (const [v, files] of found) console.log(`${C.dim}      ${v}: ${[...files].join(', ')}${C.reset}`);
    TALLY.problems++;
    return;
  }
  const [[v, files]] = found;
  ok(`Firestore SDK version consistent (${v}) across ${files.size} files`);
}

/* Bumps ONE named `const NAME = '...';` version constant in sw.js against a
   fingerprint of the given files, independently of any other constant in the
   file. Used for CACHE_VERSION (shell + img/). Audio is not versioned this way
   any more (2026-10-30): see syncAudioHashes, which keeps one stable audio
   cache and evicts per file. */
function bumpVersionConst(constName, prefix, files, src, swPath, label, extra = '') {
  const fp = fingerprint(files, extra);
  const date = new Date().toISOString().slice(0, 10);
  const want = `${prefix}-${date}-${fp}`;

  const re = new RegExp(`const ${constName} = '([^']*)';`);
  const line = src.match(re);
  if (!line) { err(`could not find ${constName} in sw.js`); TALLY.problems++; return src; }
  const current = line[1];

  // The fingerprint is what matters; the date is cosmetic. Consider it current
  // if the content fingerprint already matches (ignore a date-only difference).
  const currentFp = (current.match(/-([0-9a-f]{10})$/) || [])[1];
  if (currentFp === fp) { ok(`${label} up to date (${current})`); return src; }

  if (CHECK_ONLY) {
    err(`${label} stale — files changed but ${constName} wasn't bumped`);
    console.log(`${C.dim}      is:   ${current}${C.reset}`);
    console.log(`${C.dim}      want: ${want}${C.reset}`);
    TALLY.problems++;
    return src;
  }
  ok(`${label} bumped ${current} → ${want}`);
  return src.replace(line[0], `const ${constName} = '${want}';`);
}

/* sw.js's per-file audio hash map (2026-10-30). The worker keeps all audio in
   one stable cache and evicts a file only when its hash here changed or the file
   is gone, so adding a track costs students nothing. Written between the
   AUDIO_HASHES markers by tools/sw-audio-map.mjs (shared with
   tools/sw-audio-proof.mjs); --check fails when it is stale. Also guards the
   things that would quietly bring back the old purge-everything behaviour or
   vouch for the wrong bytes:
   - the cache NAMES (AUDIO_CACHE_NAME, AUDIO_HASH_CACHE_NAME in
     sw-audio-map.mjs): renaming either drops what every student holds. Read from
     the code with comments stripped, one definition each, so a commented-out old
     line cannot satisfy the pin (Phase 5 review R1-4b);
   - the one-time migration (AUDIO_MIGRATION_FP adopts the stored files as-is).
     That is only true of the tree the stored files were saved under, which is the
     fingerprint in AUDIO_CACHE's own name. So it must be '' or exactly that
     fingerprint AND still be audio/'s fingerprint. Setting it to audio/'s NEW
     fingerprint after a re-export used to pass, and adopted the old bytes under
     the new hash for good (Phase 5 review R1-3).
   The block is written with the file's own line endings (CRLF on a Windows
   checkout). */
function syncAudioHashes(src) {
  const map = audioHashMap(ROOT), n = Object.keys(map).length;
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const want = renderAudioBlock(map).replace(/\n/g, eol);
  const code = stripJsComments(src);
  const pin = (what, re, pinned) => {
    const all = [...code.matchAll(re)];
    if (all.length !== 1) { err(`sw.js defines ${what} ${all.length} times outside comments \u2014 it must be defined exactly once, as \`const ${what} = '...';\``); TALLY.problems++; return null; }
    if (all[0][1] !== pinned) { err(`${what} is '${all[0][1]}', pinned at '${pinned}' in tools/sw-audio-map.mjs \u2014 renaming it drops what every student has downloaded, the tracks or their records (the old per-change purge); change the pin only on purpose`); TALLY.problems++; }
    return all[0][1];
  };
  pin('AUDIO_CACHE', /^const AUDIO_CACHE = '([^']*)';/gm, AUDIO_CACHE_NAME);
  pin('AUDIO_HASH_CACHE', /^const AUDIO_HASH_CACHE = '([^']*)';/gm, AUDIO_HASH_CACHE_NAME);
  const migs = [...code.matchAll(/^const AUDIO_MIGRATION_FP = '([0-9a-f]*)';/gm)];
  if (migs.length !== 1) { err(`sw.js defines AUDIO_MIGRATION_FP ${migs.length} times outside comments \u2014 exactly one \`const AUDIO_MIGRATION_FP = '...';\` is needed`); TALLY.problems++; }
  else {
    const fp = migs[0][1], nowFp = fingerprint(AUDIO_FILES), nameFp = AUDIO_CACHE_NAME.split('-').pop();
    if (fp && fp !== nameFp) {
      err(`AUDIO_MIGRATION_FP is '${fp}' but the stored tracks were saved under audio tree '${nameFp}' (the end of AUDIO_CACHE's name) \u2014 the migration adopts every stored track as matching AUDIO_HASHES, so it may only ever be '' or '${nameFp}', never audio/'s new fingerprint`);
      TALLY.problems++;
    } else if (fp && fp !== nowFp) {
      err(`audio/ has changed since the one-time audio migration was set (AUDIO_MIGRATION_FP '${fp}', audio/ now '${nowFp}') \u2014 the migration adopts every stored track as matching AUDIO_HASHES, which is no longer true: set AUDIO_MIGRATION_FP to '' in sw.js (it has served its deploy; NOT to '${nowFp}'), then re-run`);
      TALLY.problems++;
    } else ok(fp ? `audio migration still valid (audio/ unchanged since the stored tracks were saved: ${fp})` : 'audio migration retired (AUDIO_MIGRATION_FP is empty)');
  }
  const m = src.match(AUDIO_BLOCK_RE);
  if (!m) { err('sw.js has no AUDIO_HASHES:BEGIN \u2026 AUDIO_HASHES:END block'); TALLY.problems++; return src; }
  if (m[0] === want) { ok(`audio hash map up to date (${n} files)`); return src; }
  if (CHECK_ONLY) {
    err('audio hash map in sw.js is stale \u2014 audio/ changed but the AUDIO_HASHES block was not regenerated');
    console.log(`${C.dim}      run node tools/checks.mjs (without --check) to write it${C.reset}`);
    TALLY.problems++;
    return src;
  }
  ok(`audio hash map written (${n} files)`);
  return src.replace(m[0], () => want);
}

function bumpServiceWorker() {
  head('3. Service-worker cache version');
  const swPath = join(ROOT, 'sw.js');
  let src = readFileSync(swPath, 'utf8');
  checkJourneyPaths();
  checkSwAssets(src);
  checkPrecacheCoverage(src);
  checkTuningSim();
  checkSdkVersion();
  checkFirestoreRules();

  const before = src;
  /* sw.js's own code is part of the shell fingerprint (2026-10-16), with
     both version lines blanked so a bump can't feed itself. A change to how
     the worker caches (that day: 'no-cache' on a miss) must rebuild every
     visitor's cache, or a copy the old logic stored wrongly stays served
     until some unrelated shell file happens to change. */
  /* The AUDIO_HASHES block is blanked too, so an audio-only push keeps the shell
     cache's NAME. The worker still updates (its bytes changed) and its install
     re-downloads the shell (PRECACHE_CRITICAL) as on any worker update; what students keep is every
     backing track that did not change. */
  const swCode = src.replace(/const CACHE_VERSION = '[^']*';/g, "const CACHE_VERSION = '';").replace(AUDIO_BLOCK_RE, '/* AUDIO_HASHES */');
  const shellFp = [...SHELL_FILES, ...IMG_FILES, ...SHEET_FILES, ...VENDOR_FILES, ...precachedExtraFiles(src)];
  src = bumpVersionConst('CACHE_VERSION', 'guitar-class', shellFp, src, swPath, 'shell cache', swCode);
  src = syncAudioHashes(src);
  if (!CHECK_ONLY && src !== before) writeFileSync(swPath, src);
  checkAudioWorker(swPath);
  checkPrecacheFingerprinted(src, shellFp);
}

/* 1ce. sw.js keeps students' downloaded backing tracks (2026-10-30).
   Reading the worker for the right words proves nothing about what it does to a
   cache, so this RUNS it: tools/sw-audio-proof.mjs boots the real sw.js (install,
   activate, fetch) against a stand-in CacheStorage and counts what survives a
   deploy that adds, re-exports and removes a track, the one-time migration, and
   the fetch paths, a rollback round trip, a 404 or foreign answer and the cache
   names, and the shell-first install with the fill that follows it (2026-11-09);
   then breaks the worker 42 ways and needs every one to turn
   the proof red. The totals are pinned, so deleting a scenario or a breakage to
   get green fails here too. */
const SW_AUDIO_PROOF_PIN = { assertions: 76, scenarios: 11, mutations: 46 };
function checkAudioWorker(swPath) {
  head('1ce. sw.js keeps the audio cache (the worker is run, not read)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'sw-audio-proof.mjs'), swPath], { encoding: 'utf8', timeout: 120000 });
  const lines = (r.stdout || '').trim().split('\n');
  const m = /^sw-audio-proof: (\d+) assertions in (\d+) scenarios, (\d+) of (\d+) mutations caught/.exec(lines[lines.length - 1] || '');
  if (r.status !== 0 || !m) {
    err('tools/sw-audio-proof.mjs failed' + (r.error ? ': ' + r.error.message : ''));
    for (const l of lines.slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
    TALLY.problems++;
    return;
  }
  const [a, s, c, n] = m.slice(1).map(Number), P = SW_AUDIO_PROOF_PIN;
  if (a !== P.assertions || s !== P.scenarios || n !== P.mutations || c !== n) {
    err(`sw-audio-proof ran ${a} assertions in ${s} scenarios and caught ${c} of ${n} breakages; pinned at ${P.assertions} / ${P.scenarios} / ${P.mutations} (all caught) — if you changed the proof on purpose, update SW_AUDIO_PROOF_PIN`);
    TALLY.problems++;
    return;
  }
  /* The proof runs sw.js alone. The page's half of the two messages lives in
     app.js, which nothing runs here: pin that each name is still used on both
     sides, so a rename in one file cannot pass (review R1-3, 2026-11-09). */
  let appSrc = '', swSrc2 = '';
  try { appSrc = siteSource('app.js', ROOT); swSrc2 = readFileSync(swPath, 'utf8'); } catch { /* reported below as missing */ }
  /* Comments out first, so a line that is commented out does not count
     (review R2-3). These are text pins: they catch a rename, a deleted or
     commented-out line and the listeners moving back inside "load"; they
     do not run the page code. What it does was proved in a real browser. */
  /* CRLF first: a Windows checkout (autocrlf) turns every "\n" in these pins into "\r\n" and they all miss. */
  const bare = t => t.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  appSrc = bare(appSrc); swSrc2 = bare(swSrc2);
  const swBlock = appSrc.slice(appSrc.indexOf("if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {"));
  const loadAt = swBlock.indexOf("window.addEventListener('load', () => {\n    navigator.serviceWorker.register('sw.js')");
  const wires = [
    ['app.js reads hadController before "load", from the navigation timing', loadAt > 0 && /const hadController = !!navigator\.serviceWorker\.controller && !\(navTiming && navTiming\.workerStart === 0\);/.test(swBlock.slice(0, loadAt))],
    ['app.js attaches both update listeners outside "load"', /\n    navigator\.serviceWorker\.addEventListener\('controllerchange', onNewWorker\);\s*\n    navigator\.serviceWorker\.addEventListener\('message', /.test(swBlock)],
    ['app.js: a waiting tab asks for the rest once', /askedWhileWaiting = true; askForRest\(\);/.test(swBlock)],
    ['app.js: a page no worker served skips only its own worker\'s takeover', /let ownWorker = hadController \? null : navigator\.serviceWorker\.controller;/.test(swBlock) && /if \(!w \|\| w === ownWorker\) \{[^\n]*return; \}\n\s*\}\n\s*if \(window\.__swReloading\) return;/.test(swBlock)],
    ['sw.js: the fill stops when a newer worker is coming', /while \(queue\.length && !newerWorkerComing\(\)\) \{/.test(swSrc2)],
    ['app.js posts gc-precache-rest', /postMessage\(\{ type: 'gc-precache-rest' \}\)/.test(appSrc)],
    ['sw.js answers gc-precache-rest', /event\.data\.type === 'gc-precache-rest'\) event\.waitUntil\(precacheRest\(\)\)/.test(swSrc2)],
    ['sw.js posts gc-sw-activated', /postMessage\(\{ type: 'gc-sw-activated'/.test(swSrc2)],
    ['app.js reloads on gc-sw-activated', /e\.data\.type === 'gc-sw-activated'\) onNewWorker\(\)/.test(appSrc)],
    ['app.js reloads on controllerchange', /addEventListener\('controllerchange', onNewWorker\)/.test(appSrc)],
    ['app.js asks for the rest on load', /register\('sw\.js'\)[^\n]*\n\s*askForRest\(\);/.test(appSrc)],
  ];
  const cut = wires.filter(w => !w[1]);
  if (cut.length) { err(`the update wiring between app.js and sw.js is broken: ${cut.map(w => w[0]).join('; ')}`); TALLY.problems++; return; }
  ok(`${a} assertions in ${s} scenarios run against the real sw.js (add / re-export / remove a track, the one-time migration, every fetch path, the shell-first install and its fill; ${wires.length} of ${wires.length} update-wiring lines in app.js and sw.js pinned); ${c} of ${n} deliberate breakages each turned the proof red`);
}

/* Precached files that no list above fingerprints (2026-10-25). ASSETS also
   precaches the font and the raster icons (fonts/fraunces.woff2,
   apple-touch-icon.png, icon-*.png), and none of SHELL_FILES / IMG_FILES /
   SHEET_FILES / VENDOR_FILES named them, so a font or icon re-exported under
   the same name never changed CACHE_VERSION and returning students kept the
   old copy. Derived from ASSETS rather than added to SHELL_FILES: SHELL_FILES
   is the must-be-precached core that other checks walk, and deriving means a
   file added to ASSETS later is fingerprinted with no second list to keep.
   fingerprint() hashes these as raw bytes (they aren't TEXT_FOR_HASH). A
   missing file is skipped here; checkSwAssets() already fails on it. */
const FINGERPRINTED_ELSEWHERE = () => new Set([...SHELL_FILES, ...IMG_FILES, ...SHEET_FILES, ...VENDOR_FILES]);
function swAssetFiles(src) {
  const m = src.match(/const ASSETS = \[([\s\S]*?)\];/);
  // './' is the site root: GitHub Pages serves index.html for it.
  return m ? [...new Set(swEntries(m[1]).map(a => a === '' ? 'index.html' : a))] : [];
}
function precachedExtraFiles(src) {
  const have = FINGERPRINTED_ELSEWHERE();
  return swAssetFiles(src).filter(f => !have.has(f) && existsSync(join(ROOT, f))).sort();
}

/* ════════════════════════════════════════════════════════════════════
   1bt. EVERY PRECACHED FILE IS FINGERPRINTED — the class above, as a
   ratchet: a file in sw.js ASSETS that is not part of the CACHE_VERSION
   fingerprint can change on disk without the version changing, so the old
   copy stays in every returning student's cache. Reads the exact list
   bumpServiceWorker() hashed, so dropping a list from that call fails here.
   The count of files that only ASSETS brings in is pinned: one more means
   a new kind of precached file, worth a look; one fewer means one moved.
   ════════════════════════════════════════════════════════════════════ */
const PRECACHED_EXTRA_COUNT = 7;   // 6 + fonts/rubik-mono-one-top5.woff2 (the Top 5 medal, 2026-11-04): a font listed only in ASSETS, like fraunces.woff2

function checkPrecacheFingerprinted(src, hashed) {
  head('1bt. Every precached file is part of the cache fingerprint');
  const set = new Set(hashed);
  const assets = swAssetFiles(src);
  if (!assets.length) { err('could not read ASSETS from sw.js — fingerprint coverage NOT checked'); TALLY.problems++; return; }
  // a file that isn't on disk at all is checkSwAssets()'s error, not this one
  const missing = assets.filter(f => !set.has(f) && existsSync(join(ROOT, f)));
  for (const f of missing) { err(`sw.js ASSETS precaches '${f}' but CACHE_VERSION doesn't fingerprint it — a new copy at the same name would never reach returning students`); TALLY.problems++; }
  const extras = precachedExtraFiles(src);
  if (extras.length !== PRECACHED_EXTRA_COUNT) {
    err(`${extras.length} precached files are fingerprinted only because ASSETS lists them (pinned at ${PRECACHED_EXTRA_COUNT}): ${extras.join(', ')} — update PRECACHED_EXTRA_COUNT on purpose`);
    TALLY.problems++;
  }
  if (!missing.length && extras.length === PRECACHED_EXTRA_COUNT)
    ok(`all ${assets.length} precached files are fingerprinted (${extras.length} via ASSETS alone: ${extras.join(', ')})`);
}

/* ════════════════════════════════════════════════════════════════════
   POST-PUSH: --live — confirm GitHub Pages actually deployed what we
   pushed, by comparing the live sw.js CACHE_VERSION against local.
   Catches a failed/stuck Pages build (students would silently keep the
   old cached site). Run it ~a minute after `git push`.
   ════════════════════════════════════════════════════════════════════ */
async function liveCheck() {
  head('Post-push: live-site deploy check');
  const verRe = /CACHE_VERSION\s*=\s*['"]([^'"]+)['"]/;
  const local = (readFileSync(join(ROOT, 'sw.js'), 'utf8').match(verRe) || [])[1];
  if (!local) { err('could not read local CACHE_VERSION from sw.js'); TALLY.problems++; return; }
  let live;
  try {
    const res = await fetchWithTimeout(`${LIVE_SW_URL}?nocache=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    live = ((await res.text()).match(verRe) || [])[1];
  } catch (e) {
    warn(`could not fetch live sw.js (${e.message}) — check the network and retry`); TALLY.warnings++;
    return 'unreachable';
  }
  if (live === local) { ok(`live site is serving this exact version (${local})`); return 'ok'; }
  err(`live CACHE_VERSION is ${live || 'unreadable'}, local is ${local}`);
  console.log(`${C.dim}      GitHub Pages may still be deploying — wait ~1–2 minutes and re-run:\n      node tools/checks.mjs --live${C.reset}`);
  TALLY.problems++;
  return 'mismatch';
}

export { checkLinks, bumpServiceWorker, liveCheck };
