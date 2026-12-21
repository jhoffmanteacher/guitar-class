/* tools/checks/core.mjs — the scripts parse, the sets render, progress keys never move: JS syntax, the render smoke
   test and what it runs, duplicate globals, inline handlers.
   Sections: 1g, 1u, 0, 0b, 1af, 1ao, 1bs, 1ff.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteText } from '../site-src.mjs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { ROOT, C, ok, warn, err, head, TALLY, MODULE_FILES, SHELL_FILES, decodeHtmlEntities, topLevelFunctionDecls,
  functionBodyAt, maskComments } from './lib.mjs';
import { readTakeToSongSwitch } from './wording.mjs';

/* ════════════════════════════════════════════════════════════════════
   1g. DUPLICATE TOP-LEVEL GLOBALS — a same-named top-level function in two
   shipped classic scripts silently lets whichever loads LAST win, with no
   error (see fab-tools.js/app.js's flashClass history). Two mirrors are
   deliberate and stay allowed as long as the bodies are byte-identical
   (whitespace aside); any other repeated name, or the two known mirrors
   drifting apart, is a real bug.
   ════════════════════════════════════════════════════════════════════ */
const DUPLICATE_GLOBALS_ALLOWED = new Set(['isTuningWarmupSection']);
const CLASSIC_SCRIPTS = ['app.js', 'fab-tools.js', 'tuner.js', 'coach.js', 'teacher.js',
  'live-quiz.js', 'live-quiz-teacher.js', 'live-changes.js', 'live-hilo.js', 'live-saw.js', 'live-strum.js', 'live-spot.js', 'config-main.js', 'guitar-diagrams.js', 'class-activities.js', ...MODULE_FILES];

function checkDuplicateGlobals() {
  head('1g. Duplicate top-level globals');
  const byName = new Map();   // name → [{file, src, index}]
  for (const file of CLASSIC_SCRIPTS) {
    let src;
    try { src = siteText(file, ROOT); } catch { continue; }
    for (const d of topLevelFunctionDecls(src)) {
      if (!byName.has(d.name)) byName.set(d.name, []);
      byName.get(d.name).push({ file, src, index: d.index });
    }
  }
  let bad = 0;
  // Regression guard for Phase 3.8: flashClass must stay fab-tools.js-only.
  if ((byName.get('flashClass') || []).some(o => o.file === 'app.js')) {
    err("flashClass has reappeared in app.js — fab-tools.js is meant to be its only definition (loads on every page app.js does)");
    TALLY.problems++; bad++;
  }
  for (const [name, occurrences] of byName) {
    if (occurrences.length < 2) continue;
    const files = occurrences.map(o => o.file);
    if (DUPLICATE_GLOBALS_ALLOWED.has(name)) {
      const bodies = new Set(occurrences.map(o => functionBodyAt(o.src, o.index).replace(/\s+/g, ' ').trim()));
      if (bodies.size > 1) {
        err(`'${name}' is mirrored in ${files.join(', ')} but the bodies no longer match — the intentional mirror has drifted`);
        TALLY.problems++; bad++;
      }
      continue;
    }
    err(`'${name}' is defined as a top-level function in more than one shipped script (${files.join(', ')}) — whichever loads LAST silently wins`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok('no unexpected duplicate top-level function names across shipped classic scripts');
}

/* coach.js and teacher.js are loaded on first use (ensureCoachJs /
   ensureTeacherJs in app.js), so a function that lives only in one of them
   does not exist yet when the page first paints. An inline on*= handler in
   index.html that calls one throws a ReferenceError on the first click — the
   global safety net shows "Something went wrong", and every click after that
   fails silently. The Games button shipped exactly that way on 2026-09-08
   (toggleGames lived in coach.js). Handlers INSIDE the region a lazy script
   owns are fine: the games screen and the teacher console can only be on
   screen once their script has loaded. */
const LAZY_SCRIPTS = { 'coach.js': ['games-screen'], 'teacher.js': ['teacher-app', 'teacher-denied'] };

// [start, end) of the element whose opening tag contains `attrIndex`, by
// counting same-name open/close tags from there. Only the region roots
// (plain <div>s) are looked up this way, so no void/self-closing handling.
function elementRange(html, attrIndex) {
  const open = html.lastIndexOf('<', attrIndex);
  const tag = /^<([a-zA-Z0-9-]+)/.exec(html.slice(open))[1];
  const re = new RegExp(`<(/?)${tag}\\b`, 'g');
  re.lastIndex = open;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return [open, html.indexOf('>', m.index) + 1];
  }
  return [open, html.length];
}

function checkLazyHandlers() {
  head('1u. Inline handlers in index.html reach only into eagerly-loaded scripts');
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const eager = new Set();
  for (const file of [...CLASSIC_SCRIPTS, 'i18n.js', 'firebase-config.js']) {
    if (LAZY_SCRIPTS[file]) continue;
    let src;
    try { src = siteText(file, ROOT); } catch { continue; }
    for (const d of topLevelFunctionDecls(src)) eager.add(d.name);
  }
  const lazyOnly = new Map();   // name → script file
  const safeRanges = [];        // [start, end, file]
  for (const [file, rootIds] of Object.entries(LAZY_SCRIPTS)) {
    for (const d of topLevelFunctionDecls(siteText(file, ROOT))) {
      if (!eager.has(d.name)) lazyOnly.set(d.name, file);
    }
    for (const id of rootIds) {
      const i = html.indexOf(`id="${id}"`);
      if (i < 0) { err(`index.html has no #${id} — the ${file} region 1u expects is gone; update LAZY_SCRIPTS`); TALLY.problems++; continue; }
      safeRanges.push([...elementRange(html, i), file]);
    }
  }
  let bad = 0;
  for (const m of html.matchAll(/\son[a-z]+="([^"]*)"/g)) {
    for (const call of m[1].matchAll(/([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
      const file = lazyOnly.get(call[1]);
      if (!file) continue;
      if (safeRanges.some(([a, b, f]) => f === file && m.index >= a && m.index < b)) continue;
      const line = html.slice(0, m.index).split('\n').length;
      err(`index.html:${line} handler calls ${call[1]}(), which exists only in lazily-loaded ${file} — define an app.js entry point that loads it first (see coachOpenLazy / toggleGames)`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok('every inline handler resolves before coach.js / teacher.js have loaded');
}

/* ════════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════════
   0. SYNTAX — parse every shipped .js with `node --check`.
   The site has no build step, so a syntax error in app.js/coach.js/etc.
   ships straight to the live site and bricks it on load. validateModules
   already parses module-N.js + config-main.js; this covers everything
   else (app, coach, i18n, fab-tools, tuner, teacher, firebase-config,
   sw.js, tabs/*.js). Cheap (<1s), runs in every mode incl. the
   pre-commit hook's --check --skip-links.
   ════════════════════════════════════════════════════════════════════ */
function syntaxCheck() {
  head('0. JS syntax (node --check)');
  const files = [...SHELL_FILES.filter(f => f.endsWith('.js')), 'sw.js'];
  const inline = inlineScripts();
  let bad = 0;
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
    if (r.status !== 0) {
      err(`syntax error: ${f}`);
      console.log(`${C.dim}${(r.stderr || '').trim().split('\n').slice(0, 4).join('\n')}${C.reset}`);
      bad++; TALLY.problems++;
    }
  }
  /* The inline <script> blocks in the shipped HTML were checked by nothing at
     all until 2026-09-08 — not node --check, not the lookbehind scan below —
     even though a shared Journey link is exactly where an older iPhone lands,
     and those eight pages carry their whole boot in an inline block. */
  let tmp = null;
  try {
    tmp = mkdtempSync(join(tmpdir(), 'gc-inline-'));
    for (const b of inline) {
      const f = join(tmp, `s${b.n}.${b.module ? 'mjs' : 'js'}`);
      writeFileSync(f, b.code);
      const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
      if (r.status !== 0) {
        err(`syntax error: ${b.file} — inline <script> starting at line ${b.line}`);
        console.log(`${C.dim}${(r.stderr || '').trim().split('\n').slice(0, 4).join('\n')}${C.reset}`);
        bad++; TALLY.problems++;
      }
    }
  } catch (e) {
    warn(`could not syntax-check inline <script> blocks (${e.message})`); TALLY.warnings++;
  } finally {
    if (tmp) { try { rmSync(tmp, { recursive: true, force: true }); } catch {} }
  }
  if (!bad) ok(`${files.length} shipped .js files + ${inline.length} inline <script> blocks parse clean`);
  checkNoLookbehind(files, inline);
}

/* Every inline <script> in the shipped HTML, with the line it starts on so a
   failure can be reported against the real file. Skips src= (that's a shipped
   .js, already covered) and non-JS types like application/json. */
function inlineScripts() {
  const out = [];
  let n = 0;
  for (const f of SHELL_FILES.filter(x => x.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      const attrs = m[1] || '';
      if (/\bsrc\s*=/i.test(attrs)) continue;
      const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
      if (type && !/^(module|text\/javascript|application\/javascript)$/i.test(type)) continue;
      if (!m[2].trim()) continue;
      out.push({
        file: f, n: n++, code: m[2], module: /^module$/i.test(type || ''),
        line: src.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length,
        offset: m.index + m[0].indexOf('>') + 1,
      });
    }
  }
  return out;
}
function checkNoLookbehind(files, inline = []) {
  let bad = 0;
  const flag = (where, tok) => {
    err(`${where}: regex lookbehind "${tok}" — a SyntaxError in Safari < 16.4, which stops this whole file from parsing. Capture the preceding character instead (see CHORD_RE / NOTE_SEQ_RE in app.js).`);
    TALLY.problems++; bad++;
  };
  /* Comments are masked by a real scanner, not by line shape. The old
     /^\s*(\/\/|\*|\/\*)/ test both over- and under-matched: a trailing
     `// (?<=` on a line of code false-positived, and a lookbehind on a
     block-comment line that didn't start with * did too. */
  const scan = (text, where, lineBase = 1) => {
    const masked = maskComments(text);
    for (const m of masked.matchAll(/\(\?<[=!]/g))
      flag(`${where}:${lineBase - 1 + masked.slice(0, m.index).split('\n').length}`, m[0]);
  };
  for (const f of files) {
    let src;
    try { src = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    scan(src, f);
  }
  for (const b of inline) scan(b.code, `${b.file} (inline <script>)`, b.line);
  if (!bad) ok(`no regex lookbehind in shipped .js or inline <script> (Safari < 16.4 can't parse it)`);
}

/* ════════════════════════════════════════════════════════════════════
   0b. RENDER SMOKE TEST — actually build every set.

   Why this exists: on 2026-07-27 an i18n conversion added a t() call
   inside a callback whose parameter was already named `t`, shadowing the
   global i18n t(). buildSet() threw on all 21 sets with a songThread, so
   NO module content rendered — and every check above passed, because the
   file is syntactically valid and the module DATA is fine. The bug was
   only visible by running the renderer.

   So: load the real i18n.js + guitar-diagrams.js + module data + app.js
   in a vm against a minimal DOM stub, then call buildSet() on all 36
   sets. No jsdom dependency (the repo has no build step and no
   node_modules) — the stub only needs to be good enough for app.js to
   reach its string-building code, which is where content bugs live.

   Every way this check can end up testing NOTHING is a hard failure, not a
   warning: the harness failing to load (app.js grew a load-time dependency
   the stub doesn't cover), and the harness loading but finding no SETS or no
   buildSet() (something was renamed). Both were silent once, and the point of
   0b is to break silence. A stale stub blocking a good push is the cheaper
   mistake — extend the stub. A set that throws or renders suspiciously short
   is a hard failure too.
   ════════════════════════════════════════════════════════════════════ */
function renderCheck() {
  head('0b. Render smoke test (build every set)');

  const stubStyle = () => ({ setProperty(){}, removeProperty(){}, getPropertyValue(){ return ''; } });
  const el = () => ({
    style: stubStyle(), dataset: {}, children: [],
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    innerHTML: '', textContent: '', value: '', hidden: false, checked: false,
    addEventListener(){}, removeEventListener(){}, appendChild(){}, removeChild(){}, remove(){},
    setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){}, hasAttribute(){ return false; },
    querySelector(){ return el(); }, querySelectorAll(){ return []; }, closest(){ return null; },
    focus(){}, blur(){}, click(){}, scrollIntoView(){}, insertAdjacentHTML(){}, cloneNode(){ return el(); },
    getBoundingClientRect(){ return { top:0, left:0, width:0, height:0, bottom:0, right:0 }; },
  });
  const storage = () => ({ _d:{}, getItem(k){ return this._d[k] ?? null; }, setItem(k,v){ this._d[k]=String(v); },
                           removeItem(k){ delete this._d[k]; }, clear(){ this._d={}; } });

  const ctx = {
    console: { log(){}, warn(){}, error(){}, info(){} },
    document: {
      documentElement: el(), head: el(), body: el(),
      getElementById(){ return el(); }, querySelector(){ return el(); }, querySelectorAll(){ return []; },
      createElement(){ return el(); }, createDocumentFragment(){ return el(); },
      addEventListener(){}, removeEventListener(){},
      fonts: { ready: Promise.resolve() }, hidden: false, visibilityState: 'visible',
    },
    localStorage: storage(), sessionStorage: storage(),
    location: { hostname:'localhost', href:'http://localhost/', pathname:'/', search:'', hash:'', reload(){} },
    history: { scrollRestoration:'auto', replaceState(){}, pushState(){} },
    navigator: { userAgent:'node', language:'en', onLine:true },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: () => 0, cancelAnimationFrame(){},
    matchMedia: () => ({ matches:false, addEventListener(){}, addListener(){} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    fetch: () => Promise.reject(new Error('no network in the render smoke test')),
    CustomEvent: class { constructor(t, o){ this.type = t; Object.assign(this, o || {}); } },
    Image: class {}, Audio: class { play(){ return Promise.resolve(); } pause(){} },
    AudioContext: class {
      createOscillator(){ return { connect(){}, start(){}, stop(){}, frequency:{ value:0 } }; }
      createGain(){ return { connect(){}, gain:{ value:0, setValueAtTime(){} } }; }
      close(){}
    },
    performance: { now: () => 0 },
    // Web APIs app.js touches at load time. URLSearchParams is Node's own —
    // a vm context gets no globals of its own, so it has to be handed in.
    URLSearchParams, URL, TextEncoder, TextDecoder,
    addEventListener(){}, removeEventListener(){}, dispatchEvent(){}, scrollTo(){},
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;

  const FILES = ['i18n.js', 'guitar-diagrams.js', 'class-activities.js', 'config-main.js',
    ...MODULE_FILES, 'app.js'];
  try {
    vm.createContext(ctx);
    for (const f of FILES) vm.runInContext(siteText(f, ROOT), ctx, { filename: f });
  } catch (e) {
    /* A hard failure, not a warning. On 2026-09-05 a new load-time
       URLSearchParams call in app.js dropped this harness, and because it
       only warned, the push stayed green with the renderer never smoke-
       tested — exactly the silence 0b exists to break. */
    err(`render harness could not load (${e.message}) — renderer NOT smoke-tested`);
    TALLY.problems++;
    console.log(`${C.dim}  app.js probably gained a load-time browser dependency: add it to the stub in renderCheck()${C.reset}`);
    return;
  }

  const sets = vm.runInContext('typeof SETS !== "undefined" ? SETS : []', ctx) || [];
  const buildSet = vm.runInContext('typeof buildSet === "function" ? buildSet : null', ctx);
  if (!sets.length || !buildSet) {
    /* Also a hard failure, for the same reason as the load path above:
       renaming buildSet (or SETS) left the push green with the renderer
       never smoke-tested. Both silences now fail. */
    err(`render harness loaded but found ${sets.length ? '' : 'no SETS'}${!sets.length && !buildSet ? ' and ' : ''}${buildSet ? '' : 'no buildSet()'} — renderer NOT smoke-tested`);
    TALLY.problems++;
    return;
  }

  let bad = 0;
  for (const w of sets) {
    let html;
    try {
      html = buildSet(w);
    } catch (e) {
      err(`${w.id}: buildSet() threw — ${e.message}`);
      bad++; TALLY.problems++;
      continue;
    }
    // A set that renders almost nothing means the builder bailed early
    // rather than threw — just as broken from the student's side.
    if (!html || html.length < 200) {
      err(`${w.id}: rendered only ${html ? html.length : 0} chars — builder bailed early`);
      bad++; TALLY.problems++;
    }
  }
  if (!bad) ok(`all ${sets.length} sets render`);
  checkStorageNamespaces(sets, buildSet, ctx);
  checkSetParts(sets, buildSet, ctx);
  checkInlineHandlersParse(sets, buildSet, ctx);
  checkTypedResponsesOff(sets, buildSet, ctx);
  checkSongThreadPlacement(sets, buildSet, ctx);
  checkRespTwoCol(sets, buildSet, ctx);
  checkSetNames(sets, buildSet, ctx);
  return { sets, ctx };
}

/* ════════════════════════════════════════════════════════════════════
   1af. STORAGE NAMESPACES NEVER MOVE — the progress-key rule (app.js
   storageSections, 2026-09-12 hotfix). Every section-level key is
   `${set}-${station}-sec${gi}-${idx}`, and gi is the section's position in
   `station.sections` after excluding ONLY tuning-warmup sections — the
   convention every key in Firestore was written under since July 2026.
   Render-time hides (routine / ear-spark / reflection / empty take-to-song /
   all-steps-hidden) must never renumber gi; the first cut of Phase 3 did,
   and moved Module 2 Set 1 station B's "Play along with the note map" from
   b-sec2 to b-sec1 on the live site for a day.

   Independent of app.js: this rebuilds the expected `data-ns` list for
   every set from the raw module data with its own copy of the rule, renders
   the set through the real buildSet(), and compares the two lists exactly.
   The take-to-song emptiness rule (module has no Journey layer) is the one
   thing borrowed from the sandbox, since that table lives in app.js.
   ════════════════════════════════════════════════════════════════════ */
const RENDER_HIDDEN_KINDS = new Set(['routine', 'ear-spark', 'reflection']);
// Pinned by name so a data edit can't silently re-key a section students are
// mid-way through: set id → station → { section title: expected gi }.
const PINNED_NS = {
  // (m2w1 station C's first section is the tuning warm-up, so "A string" is
  // raw index 2 but storage index 1 — the July convention, not the raw one.)
  m2w1: { b: { 'Play along with the note map': 2 }, c: { 'Name every note on the A string (frets 0–12)': 1 } },
};
function checkStorageNamespaces(sets, buildSet, ctx) {
  head('1af. Storage namespaces (progress keys) never move');
  const journeySongsFor = vm.runInContext('typeof journeySongsFor === "function" ? journeySongsFor : null', ctx);
  if (!journeySongsFor) { err('app.js: journeySongsFor() not found — 1af cannot judge take-to-song emptiness'); TALLY.problems++; return; }
  const takeToSongOn = readTakeToSongSwitch(ctx);
  if (takeToSongOn === null) { err('app.js: TAKE_TO_SONG_ENABLED not found — 1af cannot tell whether take-to-song sections render'); TALLY.problems++; return; }
  let bad = 0, checked = 0;
  const isTuning = (sec, moduleNum) => moduleNum !== 1 && (sec.kind === 'tuning-warmup' || sec.title === 'Warm-up — tuning check (Module 1)');
  for (const w of sets) {
    const expected = [];
    for (const stId of ['b', 'c']) {
      const stn = w.stations && w.stations[stId];
      if (!stn) continue;
      if (!(stn.sections && stn.sections.length)) { if (stn.steps) expected.push(stId); continue; }
      let gi = -1;
      stn.sections.forEach(sec => {
        if (isTuning(sec, w.moduleNum)) return;
        gi++;                                                         // the ONLY hide that counts toward gi
        const pin = ((PINNED_NS[w.id] || {})[stId] || {})[sec.title];
        if (pin !== undefined && pin !== gi) {
          err(`${w.id} · station "${stId}": "${sec.title}" is at storage index ${gi}, pinned at ${pin} — a section was inserted/removed before it, which re-keys students' saved progress`);
          TALLY.problems++; bad++;
        }
        if (RENDER_HIDDEN_KINDS.has(sec.kind)) return;
        // TAKE_TO_SONG_ENABLED false (2026-10-18): a take-to-song section
        // renders in no module. gi was counted above, so the sections after
        // it keep their keys.
        if (sec.kind === 'take-to-song' && !takeToSongOn) return;
        // On: a take-to-song section swaps in the Journey link card (always
        // renderable) only when this module has a layer to link to; with no
        // layer (module 6+) it falls back to a normal section's own "does it
        // have any steps" check below (2026-09-12 restore fix — the first
        // cut of this rule dropped these sections outright).
        if (sec.kind === 'take-to-song' && journeySongsFor(w.moduleNum).length) { expected.push(`${stId}-sec${gi}`); return; }
        if (!(sec.steps || []).some(st => !st.hidden)) return;
        expected.push(`${stId}-sec${gi}`);
      });
    }
    let html;
    try { html = buildSet(w); } catch { continue; }                    // 0b already reported the throw
    const rendered = [...html.matchAll(/<div class="stp-sec[^"]*" data-ns="([^"]+)"/g)].map(m => m[1]);
    checked++;
    if (rendered.join(' ') !== expected.join(' ')) {
      err(`${w.id}: rendered section namespaces [${rendered.join(', ')}] ≠ expected [${expected.join(', ')}] — a render-time hide is renumbering progress keys`);
      TALLY.problems++; bad++;
    }
  }
  if (!bad) ok(`${checked} sets render every section under its July-convention storage namespace (${Object.keys(PINNED_NS).length} pinned by name)`);
}

/* ════════════════════════════════════════════════════════════════════
   1ao. SETS SHOWN IN TWO PARTS — `partOne` on a set and `partBreak` on
   one of its sections split a long ladder into Part 1 / Part 2 for
   DISPLAY ONLY (m4w2, 2026-09-19; see lessonParts() in app.js and the
   schema note at the top of module-2.js). Nothing moves in the data, so
   no progress key moves — 1af above proves that independently. What this
   one guards is the pair of fields themselves, where the failures are
   silent rather than loud: a break on the first renderable section
   renders a Part 1 heading over nothing; a `partBreak` with no `partOne`
   leaves Part 1 unnamed; a missing `title_es` ships an English heading to
   a Spanish reader with nothing to catch it afterwards; a part with zero
   visible steps is a pill that reads "0 of 0".

   It keeps its OWN copy of the render rule (which sections and steps a
   student actually sees), the same way 1af does, so a change in app.js
   can't quietly move what "the first renderable section" means. The last
   assertion goes the other way and reads the real rendered HTML, so
   deleting the render call fails here too.
   ════════════════════════════════════════════════════════════════════ */
// Pinned: only Module 4 Set 2 is split today. A second split set is a
// deliberate content decision — bump this in the same edit.
const PARTED_SETS_EXPECTED = 1;
function checkSetParts(sets, buildSet, ctx) {
  head('1ao. Sets shown in two parts');
  const journeySongsFor = vm.runInContext('typeof journeySongsFor === "function" ? journeySongsFor : null', ctx);
  if (!journeySongsFor) { err('app.js: journeySongsFor() not found — 1ao cannot judge take-to-song emptiness'); TALLY.problems++; return; }
  const takeToSongOn = readTakeToSongSwitch(ctx);
  if (takeToSongOn === null) { err('app.js: TAKE_TO_SONG_ENABLED not found — 1ao cannot tell whether take-to-song sections render'); TALLY.problems++; return; }
  const isTuning = (sec, moduleNum) => moduleNum !== 1 && (sec.kind === 'tuning-warmup' || sec.title === 'Warm-up — tuning check (Module 1)');
  /* The sections a student actually sees, in render order, each with its
     visible step count — b's sections then c's, same as buildLesson. */
  const renderable = (w) => {
    const out = [];
    for (const stId of ['b', 'c']) {
      const stn = w.stations && w.stations[stId];
      if (!stn) continue;
      if (!(stn.sections && stn.sections.length)) {
        if (stn.steps) out.push({ sec: {}, steps: (stn.steps || []).filter(st => !st.hidden).length });
        continue;
      }
      for (const sec of stn.sections) {
        if (isTuning(sec, w.moduleNum)) continue;
        if (RENDER_HIDDEN_KINDS.has(sec.kind)) continue;
        // Switched off (2026-10-18): not a section a student sees at all.
        if (sec.kind === 'take-to-song' && !takeToSongOn) continue;
        // On: a take-to-song section with a Journey layer renders the link
        // card instead of steps: it is renderable, and it contributes no
        // steps to the part's count.
        if (sec.kind === 'take-to-song' && journeySongsFor(w.moduleNum).length) { out.push({ sec, steps: 0 }); continue; }
        const n = (sec.steps || []).filter(st => !st.hidden).length;
        if (!n) continue;
        out.push({ sec, steps: n });
      }
    }
    return out;
  };
  const titled = (w, name, obj) => {
    for (const f of ['title', 'title_es']) {
      if (typeof obj[f] !== 'string' || !obj[f].trim()) {
        err(`${w.id}: ${name} has no ${f} — ${f === 'title_es' ? 'a Spanish reader would get the English heading, and nothing downstream catches that' : 'the heading would render blank'}`);
        TALLY.problems++;
      }
    }
  };
  let parted = 0, bad = 0;
  for (const w of sets) {
    const allSecs = ['b', 'c'].flatMap(id => ((w.stations && w.stations[id] && w.stations[id].sections) || []));
    const breaks = allSecs.filter(sec => sec && sec.partBreak);
    if (w.partBreak) { err(`${w.id}: partBreak sits on the SET — it belongs on the section Part 2 opens at`); TALLY.problems++; bad++; }
    if (!breaks.length && !w.partOne) continue;
    parted++;
    const before = TALLY.problems;
    if (breaks.length > 1) { err(`${w.id}: ${breaks.length} sections carry partBreak — a set is two parts, so at most one break`); TALLY.problems++; }
    if (!breaks.length) { err(`${w.id}: partOne with no partBreak — Part 2 never opens`); TALLY.problems++; }
    if (breaks.length && !w.partOne) { err(`${w.id}: a section carries partBreak but the set has no partOne — Part 1 would render unnamed`); TALLY.problems++; }
    if (w.partOne) titled(w, 'partOne', w.partOne);
    breaks.forEach(sec => titled(w, `partBreak on "${sec.title}"`, sec.partBreak));
    const secs = renderable(w);
    const at = secs.findIndex(x => x.sec && x.sec.partBreak);
    if (breaks.length && at < 0) {
      err(`${w.id}: the section carrying partBreak never renders (hidden kind, or every step hidden) — Part 2 would never open`); TALLY.problems++;
    } else if (at === 0) {
      err(`${w.id}: partBreak sits on the set's FIRST renderable section — Part 1 would be a heading over nothing`); TALLY.problems++;
    } else if (at > 0) {
      const p1 = secs.slice(0, at).reduce((n, x) => n + x.steps, 0);
      const p2 = secs.slice(at).reduce((n, x) => n + x.steps, 0);
      if (!p1 || !p2) { err(`${w.id}: Part 1 has ${p1} visible steps, Part 2 has ${p2} — a part with no steps is a pill reading "0 of 0"`); TALLY.problems++; }
    }
    // And the other direction: the renderer really emits both marks.
    if (TALLY.problems === before) {
      let html = '';
      try { html = buildSet(w); } catch { /* 0b already reported the throw */ }
      const ones = (html.match(/class="stp-partmark stp-partone/g) || []).length;
      const twos = (html.match(/class="stp-partmark stp-partbreak/g) || []).length;
      if (ones !== 1 || twos !== 1) {
        err(`${w.id}: data declares two parts but the ladder rendered ${ones} Part 1 heading(s) and ${twos} Part 2 divider(s) — buildLesson() stopped honouring partOne/partBreak`);
        TALLY.problems++;
      }
    }
    if (TALLY.problems !== before) bad++;
  }
  if (parted !== PARTED_SETS_EXPECTED) {
    err(`${parted} set${parted === 1 ? '' : 's'} declare parts, expected ${PARTED_SETS_EXPECTED} — splitting another set is a content decision, so bump PARTED_SETS_EXPECTED in the same edit`);
    TALLY.problems++; bad++;
  }
  if (!bad) ok(`${parted} set shown in two parts (m4w2), both titles in both languages, neither part empty, both marks rendered`);
}

/* ════════════════════════════════════════════════════════════════════
   1bs. EVERY INLINE HANDLER IN A RENDERED SET PARSES (2026-10-25).
   A step's YouTube <a> becomes a ▶ button whose onclick carries the
   link's url and label as JS strings, inside a double-quoted attribute.
   Until this date only the label's ' was escaped, so a label that opened
   with a quote ("Let It Be" by The Beatles) ended the attribute at that
   quote: the button showed, and clicking it threw a SyntaxError. 15 links
   in Modules 4, 5, 6 and 8, in both languages, were dead that way with 0b
   green, because nothing ever parsed a handler. ytLinksToButtons() now
   passes each argument as an attribute-escaped JSON string (jsonAttrArg).

   Three parts:
   - The fixture feeds ytLinksToButtons() hostile labels (quotes, \, a
     newline, &#39; &bsol; &#92; &lt;…) and runs each handler against a
     stub: it must run, and pass the url and the label EXACTLY as written
     (loadPanel puts the label in with innerHTML, so passing it as written
     is what makes the player show what the link showed). A curriculum
     with no hostile label in it can't hide a regression.
   - The scan renders every set in English and Spanish through the real
     buildSet(), cuts each on*="…" attribute where a browser does (at the
     first matching quote), decodes its entities, and compiles it. Every
     ▶ button is also run: it must pass the label its own text shows, and
     a url with no HTML entity in it (the url goes over as written in the
     href, so &amp; there would reach YouTube as "&amp;").
   - The decoder knows only the references escAttr writes (&amp; &quot;
     &#39; &lt; &gt;) plus numeric ones and a few names, and any OTHER
     `&name` in a handler fails instead of being read wrong: a browser
     decodes every HTML5 name, and a handler that leaves one raw for it
     (&bsol; is a backslash) is one this check would otherwise misread.
   The ▶ count has a floor so the scan can't go blind; the ok line prints
   today's count.
   ════════════════════════════════════════════════════════════════════ */
const YT_BUTTONS_FLOOR = 150;   // a floor, not a pin — see the ok line for the count
function checkInlineHandlersParse(sets, buildSet, ctx) {
  head('1bs. Every inline handler in a rendered set parses');
  const ytLinksToButtons = vm.runInContext('typeof ytLinksToButtons === "function" ? ytLinksToButtons : null', ctx);
  const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
  // A rename in app.js must fail here, not turn the check off (0b's rule).
  if (!setLang) { err('1bs cannot run — setLang() not found in i18n.js (renamed? update this check with it)'); TALLY.problems++; return; }
  const KNOWN_REF = /^&(?:amp|quot|lt|gt|apos|nbsp|iexcl|iquest|#\d+|#x[0-9a-f]+);/i;
  const strange = s => (s.match(/&[A-Za-z#][A-Za-z0-9#]*;?/g) || []).filter(r => !KNOWN_REF.test(r));
  const decodeAttr = s => decodeHtmlEntities(s.replace(/&apos;/g, "'"));
  const ATTR_RE = /\son[a-z]+\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  const BTN_RE = /<button class="rp-trigger" onclick="([^"]*)"[^>]*>&#x25B6; ([^<]*?)(?: <span[^>]*>&#x2197;<\/span>)?<\/button>/g;
  const ENTITY = /&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#x[0-9a-f]+);/i;
  const compiles = code => { try { new vm.Script(`(function(event){${code}\n})`); return true; } catch { return false; } };
  // Runs a ▶ handler against stubs: [what it called, url, title] or null.
  const runYt = code => {
    let got = null;
    try {
      // eslint-disable-next-line no-new-func
      new Function('loadPanel', 'window', code)((...a) => { got = ['loadPanel', a[1], a[2], a[0]]; }, { open: (...a) => { got = ['open', a[0]]; } });
    } catch { return null; }
    return got;
  };
  let bad = 0;
  if (!ytLinksToButtons) { err('app.js: ytLinksToButtons() not found — the YouTube-button escape is untested (renamed? update this check with it)'); TALLY.problems++; bad++; }

  // ── Fixture: hostile labels, as authored HTML. Each must reach the
  // handler exactly as written.
  const url = 'https://www.youtube.com/watch?v=CGj85pVzRJs&t=30';
  const LABELS = [`"Q" &amp; 'A' \\ z`, 'Don&#39;t', 'Don&apos;t', 'a&bsol;b', 'a&#92;n', 'line1\nline2', 'a\rb', 'a&#10;b',
    '&lt;b&gt;x&lt;/b&gt;', 'ends in \\', 'a `b` ${c}', ' '];
  for (const ext of ytLinksToButtons ? [false, true] : []) for (const label of LABELS) {
    const out = String(ytLinksToButtons(`<a href="${url}"${ext ? ' data-ext' : ''} target="_blank">${label}</a>`));
    const m = /\sonclick="([^"]*)"/.exec(out);
    const odd = m ? strange(m[1]) : [];
    const got = m && !odd.length ? runYt(decodeAttr(m[1])) : null;
    const okay = got && got[1] === url && (ext ? got[0] === 'open' : (got[0] === 'loadPanel' && got[3] === 'youtube' && got[2] === label));
    if (!okay) {
      err(`ytLinksToButtons()${ext ? ' (data-ext)' : ''}: a label of ${JSON.stringify(label)} built ${m ? `onclick="${m[1].slice(0, 90)}"` : 'no onclick'} — ${odd.length ? `it leaves ${odd.join(' ')} raw for the browser to decode` : got ? `it passed ${JSON.stringify(got.slice(1, 3))}` : 'it does not run'}; each argument has to be escAttr(JSON.stringify(…))`);
      TALLY.problems++; bad++;
    }
  }

  // ── Scan: every handler the real renderer emits, both languages.
  let handlers = 0, ytButtons = 0, ytChecked = 0;
  const failures = [], wrongArgs = [], oddRefs = [];
  try {
    for (const lang of ['en', 'es']) {
      setLang(lang);
      for (const w of sets) {
        let html = '';
        try { html = buildSet(w); } catch { continue; /* 0b already reported the throw */ }
        for (const m of html.matchAll(ATTR_RE)) {
          const raw = m[1] ?? m[2];
          const odd = strange(raw);
          if (odd.length) { oddRefs.push(`${w.id} (${lang}): ${odd.join(' ')} in ${m[0].trim().slice(0, 90)}`); continue; }
          const code = decodeAttr(raw);
          handlers++;
          if (code.includes("loadPanel('youtube'")) ytButtons++;
          if (!compiles(code)) failures.push(`${w.id} (${lang}): ${m[0].trim().slice(0, 110)}`);
        }
        for (const b of html.matchAll(BTN_RE)) {
          if (strange(b[1]).length) continue;   // reported above
          const got = runYt(decodeAttr(b[1]));
          if (!got) continue;                   // a parse failure, reported above
          const label = b[2];
          if (got[0] === 'loadPanel') ytChecked++;
          if (ENTITY.test(got[1])) wrongArgs.push(`${w.id} (${lang}): the href ${got[1]} carries an HTML entity — write the character itself (the ▶ button passes the href as written)`);
          else if (got[0] === 'loadPanel' && got[2] !== label) wrongArgs.push(`${w.id} (${lang}): the ▶ "${label.slice(0, 50)}" passes the title ${JSON.stringify(String(got[2]).slice(0, 60))}`);
        }
      }
    }
  } finally { setLang('en'); }
  for (const f of failures.slice(0, 12)) err(`handler does not parse — ${f}`);
  if (failures.length > 12) err(`…and ${failures.length - 12} more`);
  for (const f of oddRefs.slice(0, 8)) err(`handler leaves a character reference raw for the browser — ${f} (escAttr its arguments; 1bs decodes only what escAttr writes)`);
  for (const f of wrongArgs.slice(0, 8)) err(f);
  if (failures.length || oddRefs.length || wrongArgs.length) { TALLY.problems++; bad++; }
  if (ytChecked !== ytButtons) {
    err(`BTN_RE checked ${ytChecked} YouTube ▶ buttons but the handler scan counted ${ytButtons} — the button markup changed and 1bs no longer checks what each one passes; update BTN_RE / the loadPanel test`);
    TALLY.problems++; bad++;
  }
  if (ytButtons < YT_BUTTONS_FLOOR) {
    err(`the scan saw only ${ytButtons} YouTube ▶ buttons (floor ${YT_BUTTONS_FLOOR}) — the renderer's button markup changed and 1bs can no longer see it; update ATTR_RE / BTN_RE / the loadPanel test`);
    TALLY.problems++; bad++;
  }
  if (!bad) ok(`${handlers} inline handlers across ${sets.length} sets × EN/ES all parse; all ${ytButtons} YouTube ▶ buttons pass their own label and an entity-free url; ${LABELS.length} hostile labels × 2 reach ytLinksToButtons()'s handlers as written`);
}

/* ════════════════════════════════════════════════════════════════════
   1ab4. THE SONG-THREAD LINE SITS UNFOLDED UNDER THE SET BAND (2026-12-20, Jonathan: "show each set's song line under
   the set header, unfolded"). It was inside the "About this set" fold. Rendered through the real buildSet() in both
   languages: a set WITH a songThread draws exactly one .song-thread, at the top of its lesson panel (before the .dp
   card) and not inside <details class="set-about">, with one link or name per songThread entry; a set WITHOUT one
   (Modules 10, 11 and 13) draws none and invents nothing.
   ════════════════════════════════════════════════════════════════════ */
function checkSongThreadPlacement(sets, buildSet, ctx) {
  head('1ab4. Song-thread line: unfolded under the set band, one per set that has a songThread, none for the rest');
  const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
  if (!setLang) { err('1ab4 cannot run — setLang not found (renamed? update this check with it)'); TALLY.problems++; return; }
  let bad = 0, withThread = 0, without = 0, links = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  try {
    for (const lang of ['en', 'es']) {
      setLang(lang);
      for (const w of sets) {
        let html;
        try { html = buildSet(w); } catch { continue; }
        const want = Array.isArray(w.songThread) ? w.songThread.length : 0;
        const n = (html.match(/<div class="song-thread">/g) || []).length;
        if (!want) { if (n) flag(`${w.id} (${lang}): no songThread in the data, but a .song-thread line is drawn`); if (lang === 'en') without++; continue; }
        if (lang === 'en') withThread++;
        if (n !== 1) { flag(`${w.id} (${lang}): ${n} .song-thread lines, want 1`); continue; }
        const at = html.indexOf('<div class="song-thread">');
        const panel = html.indexOf('class="tab-panel tp-station-b active">');
        const dp = html.indexOf('<div class="dp');
        const aboutOpen = html.indexOf('<details class="set-about">'), aboutEnd = html.indexOf('</details>', aboutOpen);
        if (!(panel >= 0 && panel < at && at < dp)) flag(`${w.id} (${lang}): the song-thread line is not at the top of the lesson panel, above the lesson card`);
        if (aboutOpen >= 0 && at > aboutOpen && at < aboutEnd) flag(`${w.id} (${lang}): the song-thread line is still inside the "About this set" fold`);
        const line = html.slice(at, html.indexOf('</div>', at));
        const k = (line.match(/class="song-thread-(?:link|name)"/g) || []).length;
        links += k;
        if (k !== want) flag(`${w.id} (${lang}): ${k} links/names in the song-thread line, ${want} songThread entries`);
      }
    }
  } finally { setLang('en'); }
  if (!withThread || !without) flag(`1ab4 saw ${withThread} sets with a songThread and ${without} without: it cannot tell the two apart (the data changed? update this check)`);
  if (!bad) ok(`${withThread} sets with a songThread draw one unfolded line under the band (${links} links/names in 2 languages), ${without} sets without one draw none`);
}

/* ════════════════════════════════════════════════════════════════════
   1ab5. TWO-COLUMN RESPONSE STEPS (Part D, 2026-12-20): a lesson step with a response box and no diagrams, figure or tab
   is drawn with class step-resp-2col on its .step-detail (styles.css lays it out in two columns in One step view at
   1100px and wider). Renders every set in both languages and counts the steps: the class is on a step exactly when it
   has a response box and is not already a .step-2col step and shows no tab.
   ════════════════════════════════════════════════════════════════════ */
function checkRespTwoCol(sets, buildSet, ctx) {
  head('1ab5. Response steps draw the two-column class (step-resp-2col) exactly when they should');
  const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
  if (!setLang) { err('1ab5 cannot run — setLang not found (renamed? update this check with it)'); TALLY.problems++; return; }
  let bad = 0, steps = 0, resp = 0, cols = 0;
  const flag = m => { if (bad < 8) err(m); TALLY.problems++; bad++; };
  try {
    for (const lang of ['en', 'es']) {
      setLang(lang);
      for (const w of sets) {
        let html;
        try { html = buildSet(w); } catch { continue; }
        for (const chunk of html.split('<li class="step').slice(1)) {
          const li = chunk;   // a step's own text can hold </li>, so the step runs to the next step
          const detail = /<div class="step-detail([^"]*)">/.exec(li);
          if (!detail) continue;
          steps++;
          const hasResp = /class="step-resp[ "]/.test(li), is2 = /\bstep-2col\b/.test(detail[1]), isR = /\bstep-resp-2col\b/.test(detail[1]);
          const hasTab = /<div class="tab[ "]|class="tab-choice-group"/.test(li);
          if (hasResp) resp++;
          if (isR) cols++;
          const key = (/data-key="([^"]*)"/.exec(chunk) || [])[1];
          if (isR && (!hasResp || is2 || hasTab)) flag(`${w.id} (${lang}) ${key}: step-resp-2col on a step that has no response box, is already two-column, or shows a tab`);
          if (!isR && hasResp && !is2 && !hasTab) flag(`${w.id} (${lang}) ${key}: a response step without step-resp-2col — it would stay one column at 1100px and wider`);
        }
      }
    }
  } finally { setLang('en'); }
  if (!resp || !cols) flag(`1ab5 saw ${resp} response steps and ${cols} two-column ones in ${steps} steps: it cannot tell them apart (the markup changed? update this check)`);
  // The class alone does nothing: styles.css must turn it into a two-column grid, only in One step view at 1100px and wider
  // (a block there, or a rule that drops the media query, leaves the question under the directions or squeezes a narrow screen).
  const css = readFileSync(join(ROOT, 'styles.css'), 'utf8').replace(/\s+/g, ' ');
  const mq = /@media screen and \(min-width:1100px\)\s*\{([^}]*\.step-resp-2col[^}]*\}[^}]*\}[^}]*\}[^}]*\})\s*\}/.exec(css);
  const grid = mq && mq[1];
  if (!grid) flag('styles.css: the .step-resp-2col rules are not inside @media screen and (min-width:1100px) any more (1ab5)');
  else {
    // A later rule OUTSIDE that media block would override the grid for everyone (or squeeze a narrow screen): no other rule may name the class.
    const outside = css.replace(mq[0], '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (/step-resp-2col/.test(outside)) flag('styles.css: a rule naming .step-resp-2col sits outside @media screen and (min-width:1100px): it would override the two columns at every width (1ab5)');
    if (!/\.dp\.focus \.step-detail\.step-resp-2col\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/.test(grid)) flag('styles.css: .dp.focus .step-detail.step-resp-2col is not display:grid with two equal columns (1ab5)');
    if (!/\.step-resp-2col > \.st-text\{grid-column:1;/.test(grid)) flag('styles.css: .step-resp-2col > .st-text is not pinned to column 1 (1ab5)');
    if (!/\.step-resp-2col > \.step-body\{grid-column:2;/.test(grid)) flag('styles.css: .step-resp-2col > .step-body is not pinned to column 2 (1ab5)');
    if (!/\.step-resp-2col > \.step-done-row\{grid-column:1\/-1;/.test(grid)) flag('styles.css: .step-resp-2col > .step-done-row does not span both columns (1ab5)');
  }
  if (!bad) ok(`${cols} of ${resp} response steps (${steps} steps, 2 languages) draw step-resp-2col; none on a figure, chords or tab step; styles.css lays the class out as two grid columns at 1100px and wider`);
}

/* ════════════════════════════════════════════════════════════════════
   1ab6. ONE NAME FOR THE SET, ONE STEP COUNTER (Part E, 2026-12-20): the set band reads "Module 4 · Open Chords · Set 2"
   (one heading, no "SET 2" chip); the rail has no "THIS SET · SET N" heading (index.html) but names the current set's
   topic under the set buttons; a set with parts counts "Part 1 · Step 1 of 13" in its one counter. Renders every set in
   both languages through the real buildSet() and compares with the data.
   ════════════════════════════════════════════════════════════════════ */
function checkSetNames(sets, buildSet, ctx) {
  head('1ab6. The set band names the set once; a parted set has one step counter');
  const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
  const tf = vm.runInContext('typeof tf === "function" ? tf : null', ctx);
  const tSetLabel = vm.runInContext('typeof tSetLabel === "function" ? tSetLabel : null', ctx);
  if (!setLang || !tf || !tSetLabel) { err('1ab6 cannot run — setLang / tf / tSetLabel not found (renamed? update this check with it)'); TALLY.problems++; return; }
  let bad = 0, named = 0, parted = 0;
  const flag = m => { if (bad < 8) err(m); TALLY.problems++; bad++; };
  const idx = readFileSync(join(ROOT, 'index.html'), 'utf8');
  if (/rail-set-label/.test(idx)) flag('index.html: the rail\'s "THIS SET · SET N" heading (#rail-set-label) is back — the set band already names the set');
  if (!/id="rail-set-topic"/.test(idx)) flag('index.html: #rail-set-topic (the current set\'s topic under the set buttons) is missing');
  try {
    for (const lang of ['en', 'es']) {
      setLang(lang);
      for (const w of sets) {
        let html;
        try { html = buildSet(w); } catch { continue; }
        if (/obj-set-tag/.test(html)) flag(`${w.id} (${lang}): the "SET N" chip (.obj-set-tag) is drawn again beside the module name`);
        const want = `<span class="set-eyebrow-title" role="heading" aria-level="2">${tf(w, 'unit')} · <span class="set-eyebrow-set"`;
        if (!w.unit || !w.title) continue;
        named++;
        const at = html.indexOf(want);
        if (at < 0) { flag(`${w.id} (${lang}): the band's heading is not "<module · topic> · <set label>"`); continue; }
        const tail = html.slice(at + want.length, html.indexOf('</span></span>', at));
        if (!tail.includes(`>${tSetLabel(w.title)}`)) flag(`${w.id} (${lang}): the band's set label is not "${tSetLabel(w.title)}"`);
        if (/class="fm-count"[^>]*data-i18n="fm\.partStepOf"/.test(html)) {
          if (lang === 'en') parted++;
          if (!new RegExp(`class="fm-count"[^>]*>(?:Part|Parte) 1 · (?:Step|Paso) 1 (?:of|de) \\d+</span>`).test(html)) flag(`${w.id} (${lang}): a parted set's counter is not "Part 1 · Step 1 of N"`);
        } else if (/class="prog-pill"[^>]*data-i18n="progress\.partStepsDone"/.test(html)) flag(`${w.id} (${lang}): a parted set counts its steps with the plain "Step n of m" counter`);
      }
    }
  } finally { setLang('en'); }
  if (!named || !parted) flag(`1ab6 saw ${named} named sets and ${parted} parted ones: it cannot tell them apart (the markup changed? update this check)`);
  // The counter is drawn once (lessonChromeHtml, checked above) and then rewritten at every step change by
  // syncStationFocus(): both must name the part for a parted set, and the "n of m steps done" pill must hide whenever the
  // step counter shows (1101px and wider), or a parted set shows two counters again / loses the part after the first step.
  const lessonSrc = readFileSync(join(ROOT, 'app/lesson.js'), 'utf8');
  const sync = /function syncStationFocus\(dp\)\{[\s\S]*?\n\}\n/.exec(lessonSrc);
  if (!sync) flag('app/lesson.js: syncStationFocus() not found (renamed? update 1ab6 with it)');
  else if (!/const countKey = parted \? 'fm\.partStepOf' : 'fm\.stepOf';/.test(sync[0]) || !/if\(parted\) params\.p = Number\(part\);/.test(sync[0]))
    flag('app/lesson.js: syncStationFocus() no longer rewrites a parted set\'s counter as fm.partStepOf with its part number — after the first step change the counter would lose "Part n" (1ab6)');
  const styleSrc = readFileSync(join(ROOT, 'styles.css'), 'utf8').replace(/\s+/g, ' ');
  // The pill's display is set by exactly one rule (the one above, display:none): a later one with !important or a higher selector would show it again.
  const pillDisplays = [...styleSrc.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*\.prog-pill(?![\w-])[^{}]*)\{([^}]*)\}/g)].filter(m => /display\s*:/.test(m[2]));
  if (pillDisplays.length !== 1) flag(`styles.css: ${pillDisplays.length} rules set a display on .prog-pill, want exactly the one ".se-chrome.cf-focus .prog-pill{display:none}" (1101px and wider) — another would show the "Part 1 · 0 of 13" pill again (1ab6)`);
  if (!/@media\(min-width:1101px\)\s*\{\s*\.se-chrome\.cf-focus \.prog-pill\{display:none\}\s*\}/.test(styleSrc))
    flag('styles.css: ".se-chrome.cf-focus .prog-pill{display:none}" (1101px and wider) is not the plain rule any more — a parted set would show the "Part 1 · 0 of 13" pill beside its one counter (1ab6)');
  if (!bad) ok(`${named} set bands (2 languages) read "<module · topic> · <set>" with no chip; ${parted} parted set(s) show the one "Part n · Step x of y" counter, built and rewritten by syncStationFocus(), and the steps-done pill hides beside it`);
}

/* ════════════════════════════════════════════════════════════════════
   1ff. TYPED ANSWERS IN MODULE STEPS STAY SWITCHED OFF (2026-11-25).
   Jonathan: "remove the typed responses in all modules." app/lesson.js's
   TYPED_RESPONSES_ENABLED = false stops stepsHtml() drawing a step's
   `response:{type:'short'}` box; the data stays (switched off, never
   deleted, like DAILY5_ENABLED). This renders every set through the real
   buildSet(), English and Spanish, and fails when:
   - the switch is missing or not false;
   - any rendered step draws a typed box (textarea.step-resp-input, or any
     oninput that calls onResponseChange), or a step that carries a short
     response is not found in the render (the check went blind);
   - the data's short responses are not exactly TYPED_DATA_PIN (fewer means
     one was deleted; more means one was added that no student can see);
   - a rendered step (label, text, folds) still tells the student to type or
     to write in the box (TYPED_TEXT_RE, EN and ES), except a step listed in
     TYPED_TEXT_PENDING, which prints a warning every run until its wording
     is settled, and fails once it no longer matches (remove the entry).
   ════════════════════════════════════════════════════════════════════ */
const TYPED_DATA_PIN = 79;
const TYPED_VISIBLE_FLOOR = 20;   // steps with a short response the ladder shows; 26 on 2026-11-25
const TYPED_TEXT_RE = [
  // "the box" alone is also the pentatonic shape, and lower-case "abajo," a down-strum: neither is matched.
  /\btyp(?:e|ed|es|ing)\b(?! of\b)/i, /\bbox (?:below|above)\b/i, /\bwhat you (?:wrote|typed)\b/i,
  /(?:^|[.:]\s*)Below,\s/, /\(or type\b/i, /\bwrit(?:e|es|ing)\b[^.]{0,80}\bbelow\b/i,
  /\ben el (?:cuadro|recuadro)\b/i, /\bcuadro de (?:abajo|arriba)\b/i, /\bescrib\w*\b[^.]{0,80}\babajo\b/i, /\banót\w*/i,
  /(?:^|[.:]\s*)Abajo,\s/, /\blo que (?:escribiste|tecleaste)\b/i, /\bteclea\w*/i, /\(o escribe\b/i,
];
// KEPT (Jonathan, 2026-11-25: "keep"): Module 9 Set 3 is the TAB-writing set. Its Challenge 2 is writing TAB into the
// box (`response.keepTyped: true`, the only step that still draws one) and Challenge 4 plays back, a day later, what
// was typed there. These two may talk about typing; exactly TYPED_BOX_KEPT may draw a box.
const TYPED_BOX_KEPT = ['m9w3-c-sec1-0'];
const TYPED_TEXT_PENDING = {
  'm9w3-c-sec1-0': 'Challenge 2 — write "Seven Nation Army" as TAB in the box (writing IS the task; its box is kept)',
  'm9w3-c-sec3-0': 'Challenge 4 — play back what you typed in Challenge 2 a day later',
};
function checkTypedResponsesOff(sets, buildSet, ctx) {
  head('1ff. Typed answers in module steps stay switched off');
  const on = vm.runInContext('typeof TYPED_RESPONSES_ENABLED === "boolean" ? TYPED_RESPONSES_ENABLED : null', ctx);
  const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
  const storageSections = vm.runInContext('typeof storageSections === "function" ? storageSections : null', ctx);
  const visibleSteps = vm.runInContext('typeof visibleSteps === "function" ? visibleSteps : null', ctx);
  const isRenderableSection = vm.runInContext('typeof isRenderableSection === "function" ? isRenderableSection : null', ctx);
  if (on === null) { err('app.js: TYPED_RESPONSES_ENABLED not found — 1ff cannot tell whether module steps draw a typed box (renamed? update this check with it)'); TALLY.problems++; return; }
  if (!setLang || !storageSections || !visibleSteps || !isRenderableSection) { err('1ff cannot run — setLang / storageSections / visibleSteps / isRenderableSection not found (renamed? update this check with it)'); TALLY.problems++; return; }
  let bad = 0;
  if (on !== false) { err(`app.js: TYPED_RESPONSES_ENABLED is ${on} — typed answers in module steps are switched off (Jonathan, 2026-11-25: "remove the typed responses in all modules")`); TALLY.problems++; bad++; }

  // The data: every short response, rendered or not; and the keys of the ones the ladder shows.
  let dataCount = 0;
  const shown = [];
  for (const w of sets) for (const st of ['b', 'c']) {
    const stn = w.stations && w.stations[st]; if (!stn) continue;
    for (const sec of stn.sections || []) for (const s of sec.steps || []) if (s && s.response && s.response.type === 'short') dataCount++;
    for (const s of stn.steps || []) if (s && s.response && s.response.type === 'short') dataCount++;
    if (w.comingSoon || !stn.sections) continue;
    for (const { sec, gi } of storageSections(stn, w.moduleNum)) {
      if (!isRenderableSection(sec, w.moduleNum)) continue;
      for (const { idx } of visibleSteps(sec, w.moduleNum)) {
        const s = sec.steps[idx];
        if (s && s.response && s.response.type === 'short') shown.push(`${w.id}-${st}-sec${gi}-${idx}`);
      }
    }
  }
  if (dataCount !== TYPED_DATA_PIN) {
    err(`the module data has ${dataCount} short responses, pinned at ${TYPED_DATA_PIN} — ${dataCount < TYPED_DATA_PIN ? 'one was deleted: typed answers are switched off, never deleted (the response object keeps the old answers readable in the console)' : 'one was added, and no student can see it while typed answers are off: make the step a played task with a "You\'ve got it when" line'}`);
    TALLY.problems++; bad++;
  }
  if (shown.length < TYPED_VISIBLE_FLOOR) { err(`1ff sees only ${shown.length} visible steps with a short response (floor ${TYPED_VISIBLE_FLOOR}) — the walk over storageSections/visibleSteps changed and the box test is going blind; update this check`); TALLY.problems++; bad++; }

  const boxes = [], missing = [], wording = [], pendingSeen = new Set(), keptSeen = new Set();
  let steps = 0;
  try {
    for (const lang of ['en', 'es']) {
      setLang(lang);
      const found = new Set();
      for (const w of sets) {
        if (w.comingSoon) continue;
        let html = '';
        try { html = buildSet(w); } catch { continue; /* 0b already reported the throw */ }
        const starts = [...html.matchAll(/<li class="step[ "][^>]*data-key="([^"]*)"/g)];
        starts.forEach((m, k) => {
          const end = k + 1 < starts.length ? starts[k + 1].index : html.length;
          let li = html.slice(m.index, end);
          // Up to its own Mark done button: what follows is the next section or another panel.
          const done = li.indexOf('class="step-done-row"');
          if (done > 0) li = li.slice(0, done);
          const key = m[1];
          steps++; found.add(key);
          if (/step-resp-input|<textarea\b|\soninput="[^"]*onResponseChange\(/.test(li)) { if (TYPED_BOX_KEPT.includes(key)) keptSeen.add(`${key} ${lang}`); else boxes.push(`${key} (${lang})`); }
          const plain = decodeHtmlEntities(li.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
          const hit = TYPED_TEXT_RE.map(re => re.exec(plain)).find(Boolean);
          if (!hit) return;
          if (TYPED_TEXT_PENDING[key]) { pendingSeen.add(key); return; }
          wording.push(`${key} (${lang}): "…${plain.slice(Math.max(0, hit.index - 40), hit.index + 50).trim()}…"`);
        });
      }
      for (const key of shown) if (!found.has(key)) missing.push(`${key} (${lang})`);
    }
  } finally { setLang('en'); }
  for (const b of boxes.slice(0, 8)) err(`a module step draws a typed box — ${b}; typed answers are switched off (TYPED_RESPONSES_ENABLED, app/lesson.js)`);
  if (boxes.length > 8) err(`…and ${boxes.length - 8} more`);
  for (const m of missing.slice(0, 8)) err(`1ff did not find the step ${m} in the rendered set — the step markup changed and the box test is blind there; update this check`);
  for (const w of wording.slice(0, 12)) err(`a module step still tells the student to type — ${w}: reword it to say it out loud or play it`);
  if (wording.length > 12) err(`…and ${wording.length - 12} more`);
  if (boxes.length || missing.length || wording.length) { TALLY.problems++; bad++; }
  for (const [key, why] of Object.entries(TYPED_TEXT_PENDING)) {
    if (pendingSeen.has(key)) continue;
    else { err(`TYPED_TEXT_PENDING lists ${key}, but its rendered text no longer asks for typing (or it is gone) — remove the entry`); TALLY.problems++; bad++; }
  }
  for (const key of TYPED_BOX_KEPT) for (const lang of ['en', 'es']) if (!keptSeen.has(`${key} ${lang}`)) { err(`${key} (${lang}) is a kept typed step (response.keepTyped, Jonathan 2026-11-25) but draws no box`); TALLY.problems++; bad++; }
  if (!bad) ok(`TYPED_RESPONSES_ENABLED is false: ${steps} rendered steps across ${sets.length} sets × EN/ES draw no typed box; all ${shown.length} visible steps with a short response found in both languages; ${dataCount} short responses kept in the data (pinned); ${Object.keys(TYPED_TEXT_PENDING).length} pending wording, no other step asks for typing`);
}

export { checkDuplicateGlobals, checkLazyHandlers, syntaxCheck, renderCheck };
