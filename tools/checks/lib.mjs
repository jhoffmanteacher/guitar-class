/* tools/checks/lib.mjs — what every area file shares: the flags, ROOT, the output helpers (ok, warn, err, head), the
   run's counts (TALLY), the shell/audio/image file lists, and the source readers used by many checks.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged). Every area file imports what it needs from here. */

import { readdirSync } from 'node:fs';
import { siteParts } from '../site-src.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = new Set(process.argv.slice(2));
const CHECK_ONLY = args.has('--check');
const SKIP_LINKS = args.has('--skip-links');
const LIVE_ONLY  = args.has('--live');
/* The gate a student passes in a rules text: isSchool() when the text defines it (firestore.rules since paste-2 day,
   2026-11-14), isSignedIn() in an older text. The pins below read firestore.rules with its own gate; a firestore.rules
   without isSchool() fails check 1dt on its own. */
const rulesGate = text => /function isSchool\(\)/.test(text) ? 'isSchool()' : 'isSignedIn()';

const LIVE_SW_URL = 'https://jhoffmanteacher.github.io/guitar-class/sw.js';

const C = { red:'\x1b[31m', green:'\x1b[32m', yellow:'\x1b[33m', dim:'\x1b[2m', bold:'\x1b[1m', reset:'\x1b[0m' };
/* QUIET (2026-12-14, to cut the tokens a Claude session reads): when Claude runs the checks (CLAUDECODE=1, also in
   the git hooks it starts), or with --quiet, passing lines are not printed: only problems, warnings, their detail
   lines, the heading of a section that printed one, a cache bump, and the verdict. A full run went from ~580 lines
   (84 KB) to ~15. --verbose or GC_CHECKS_VERBOSE=1 prints everything; GitHub (GITHUB_ACTIONS) and --live always do.
   quietEnd() (called before the verdict) says how many lines were hidden. */
const QUIET = (args.has('--quiet') || process.env.CLAUDECODE === '1') && !args.has('--verbose') && !LIVE_ONLY
  && process.env.GC_CHECKS_VERBOSE !== '1' && !process.env.GITHUB_ACTIONS;
const QUIET_STATE = { on: QUIET, hidden: 0, heading: null };
if (QUIET) {
  const raw = console.log.bind(console);
  console.log = (...a) => {
    if (!QUIET_STATE.on) return raw(...a);
    const plain = a.map(String).join(' ').replace(/\x1b\[[0-9;]*m/g, '');
    if (!plain.trim()) return;
    if (/^\s*✓/.test(plain) && !/ bumped \S+ → |audio hash map written/.test(plain)) { QUIET_STATE.hidden++; return; }
    if (/^\s*(i |\d+ pm\.\* strings|\d+ unique YouTube)/.test(plain)) { QUIET_STATE.hidden++; return; }   // pass-only notes
    if (QUIET_STATE.heading) { raw(`\n${C.bold}${QUIET_STATE.heading}${C.reset}`); QUIET_STATE.heading = null; }
    raw(...a);
  };
}
const quietEnd = () => {
  if (!QUIET_STATE.on) return;
  QUIET_STATE.on = false;
  console.log(`\n${C.dim}(quiet: ${QUIET_STATE.hidden} passing lines hidden; --verbose prints them)${C.reset}`);
};
const ok   = m => console.log(`${C.green}✓${C.reset} ${m}`);
const warn = m => console.log(`${C.yellow}!${C.reset} ${m}`);
const err  = m => console.log(`${C.red}✗${C.reset} ${m}`);
const head = m => { if (QUIET_STATE.on) QUIET_STATE.heading = m; else console.log(`\n${C.bold}${m}${C.reset}`); };

/* The run's counts. Every area file adds to them and an imported binding cannot be assigned, so they live in one
   shared object (tools/checks.mjs's single file had three lets: problems, warnings, driftWarnings).
     problems       hard failures — abort the push
     warnings       surfaced but non-blocking
     driftWarnings  1dp's share of warnings, repeated beside the final "N warnings" line (R1-9) */
const TALLY = { problems: 0, warnings: 0, driftWarnings: 0 };

/* ── Files that make up the offline shell (mirror of ASSETS in sw.js) ── */
const MODULE_FILES = readdirSync(ROOT)
  .filter(f => /^module-\d+\.js$/.test(f))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

/* Song Journey pages (and their shared CSS/JS) aren't all in the sw.js
   ASSETS precache list, but the SW runtime-caches every same-origin page
   cache-first — so an edit to any tabs/ file only reaches returning
   students when CACHE_VERSION changes. Include them all in the fingerprint
   so that bump happens automatically. */
let TAB_PAGES = [];
try {
  TAB_PAGES = readdirSync(join(ROOT, 'tabs'))
    .filter(f => /\.(html|css|js)$/.test(f)).sort().map(f => `tabs/${f}`);
} catch { /* no tabs/ dir yet */ }

/* The console's words page (quick songs stage 4, 2026-12-10): lyrics.html and its folder. Only the console's Quick
   song page opens it (teacher-quicksong-lyrics.js); a teacher may also open it by its address. No file a student
   loads names it (checks.mjs 1gd) and it is never precached (SHELL_NOT_PRECACHED below). It is in SHELL_FILES for
   the fingerprint, because the service worker runtime-caches it cache-first and an edit must retire the old copy,
   and for the syntax check. The library it loads (vendor/transformers-4.3.2) has its version in its path and its
   hashes pinned by 1gd, so it is not fingerprinted. CONSOLE_ONLY_PAGES: the pages checkPrecacheCoverage lets the
   console (teacher.js) name without a precache, and only the console. */
const LYRICS_PAGE_FILES = ['lyrics.html', 'lyrics/lyrics.css', 'lyrics/shape.js', 'lyrics/page.js', 'lyrics/worker.js', 'lyrics/engine.js'];
const CONSOLE_ONLY_PAGES = ['lyrics.html'];

const SHELL_FILES = [
  'index.html', '404.html', 'privacy.html', 'mood-chart.html', 'tuning-sim.html', 'styles.css', 'site-fill.js', 'i18n.js', 'guitar-diagrams.js', 'class-activities.js', ...siteParts('app.js', ROOT), 'practice-minutes-config.js', 'practice-minutes.js', 'fab-tools.js', 'tuner.js', 'tuning-guitar.js', ...siteParts('coach.js', ROOT), ...siteParts('teacher.js', ROOT), 'live-quiz.js', 'live-quiz-teacher.js', 'live-changes.js', 'live-hilo.js', 'live-saw.js', 'live-strum.js', 'live-spot.js', 'config-main.js',
  'trainer-core.js', 'trainer-audio.js', 'trainer-ui.js', 'trainer-site-adapter.js',
  'fingerview-core.js', 'fingerview-ui.js', 'fingerview.css', 'fingerview-video.js', 'fingerview-game.js', 'fingerview-site-adapter.js',
  'firebase-config.js', 'appcheck.js', 'manifest.json', 'icon.svg',
  ...MODULE_FILES,
  ...TAB_PAGES,
  ...LYRICS_PAGE_FILES,
];

/* Shell files deliberately NOT in sw.js ASSETS (2026-10-12). Every student's
   service worker re-downloads all of ASSETS on every deploy, so a file no
   student ever loads is pure cost there. They stay in SHELL_FILES — still
   fingerprinted into CACHE_VERSION, because the fetch handler runtime-caches
   them into that cache on first use, and an edit has to retire the old copy.
     teacher.js       only the ?teacher console loads it (ensureTeacherJs)
     mood-chart.html  no link to it anywhere since 2026-10-02
     trainer-core.js, trainer-audio.js, trainer-ui.js
                      "Hear It First" (hidden from students; loaded only by its
                      direct link — WO-hear-it-first). NOT trainer-site-adapter.js:
                      index.html loads that one on every page, so it is precached
                      (Friday check R2-4, 2026-10-31).
     tuning-guitar.js  the 3D tuning guitar, 794 KB (three.js inside): the tuning quiz loads it when a student starts it
                      (app/tunequiz.js), and the sw keeps it from then on.
     fingerview-core.js, fingerview-ui.js, fingerview.css, fingerview-video.js (the teacher only), fingerview-game.js (What's Next?)
                      Fretboard Animation (loaded on demand: a practice card's button or ?fv=<card id>).
                      NOT fingerview-site-adapter.js: every page loads that one, so it
                      is precached like trainer-site-adapter.js (checks.mjs 1ge).
     lyrics.html and lyrics/*
                      the console's words page (quick songs stage 4): only the
                      console opens it (LYRICS_PAGE_FILES above)
   checkSwAssets() fails the push if one of these turns up in ASSETS anyway
   (one of the two lists would be wrong), and checkPrecacheCoverage() still
   fails if a shipped page starts linking mood-chart.html again — at that
   point it is student-facing and goes back in ASSETS, off this list. */
const SHELL_NOT_PRECACHED = [...siteParts('teacher.js', ROOT), 'mood-chart.html', 'trainer-core.js', 'trainer-audio.js', 'trainer-ui.js', 'tuning-guitar.js', 'fingerview-core.js', 'fingerview-ui.js', 'fingerview.css', 'fingerview-video.js', 'fingerview-game.js', ...LYRICS_PAGE_FILES];

/* Backing-track audio isn't in sw.js's ASSETS precache list (they're large —
   precaching them at install would bloat the offline install). The SW's fetch
   handler runtime-caches each track in its own stable audio cache, and evicts a
   track when its hash in the AUDIO_HASHES block changes (syncAudioHashes below
   writes the block, so a re-exported mix reaches returning students without
   renaming the cache or touching CACHE_VERSION). AUDIO_FILES is the list the
   migration fingerprint is taken over; it stays out of SHELL_FILES so
   checkSwAssets doesn't also demand the tracks be precached. */
let AUDIO_FILES = [];
try {
  AUDIO_FILES = readdirSync(join(ROOT, 'audio'))
    .filter(f => /\.(mp3|m4a|wav|ogg)$/i.test(f)).sort().map(f => `audio/${f}`);
} catch { /* no audio/ dir yet */ }

/* Same reasoning as AUDIO_FILES above, for step-figure images: img/ isn't
   fully precached in sw.js's ASSETS list, but the SW's fetch handler still
   runtime-caches same-origin GETs cache-first — so re-exporting a diagram at
   the same filename never reaches a returning student unless it's also
   fingerprinted into CACHE_VERSION. */
let IMG_FILES = [];
try {
  IMG_FILES = readdirSync(join(ROOT, 'img'))
    .filter(f => /\.(svg|png|jpe?g|webp|gif)$/i.test(f)).sort().map(f => `img/${f}`);
} catch { /* no img/ dir yet */ }

/* Same reasoning again for the chord-sheet PDFs a lyric-sheet practice card
   draws (card.sheet, 2026-10-19) and the pdf.js files that draw them: both
   are runtime-cached cache-first and never precached, so re-saving a sheet
   at the same name must bump CACHE_VERSION or returning students keep the
   old page. */
let SHEET_FILES = [];
try {
  SHEET_FILES = readdirSync(join(ROOT, 'sheets'))
    .filter(f => /\.pdf$/i.test(f)).sort().map(f => `sheets/${f}`);
} catch { /* no sheets/ dir */ }
let VENDOR_FILES = [];
try {
  VENDOR_FILES = readdirSync(join(ROOT, 'vendor', 'pdfjs'))
    .filter(f => /\.js$/i.test(f)).sort().map(f => `vendor/pdfjs/${f}`);
} catch { /* no vendor/pdfjs dir */ }
/* Split a declaration block into a property -> value map.
   Later declarations win per property, so a selector written twice (the
   tap-target add-on group at styles.css:2126 plus the full rule further
   down) merges the way the browser sees it rather than the second body
   simply replacing the first. Splitting is paren-aware: max(100%,44px) and
   translate(-50%,-50%) carry commas, and url(a;b) could carry a semicolon. */
function cssDecls(body) {
  const out = new Map();
  let depth = 0, buf = '', parts = [];
  for (const ch of body) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ';' && depth === 0) { parts.push(buf); buf = ''; continue; }
    buf += ch;
  }
  parts.push(buf);
  for (const raw of parts) {
    const d = raw.trim();
    if (!d) continue;
    let i = -1, dep = 0;
    for (let k = 0; k < d.length; k++) {
      const c = d[k];
      if (c === '(') dep++;
      else if (c === ')') dep--;
      else if (c === ':' && dep === 0) { i = k; break; }
    }
    if (i < 0) continue;
    out.set(d.slice(0, i).trim(), d.slice(i + 1).replace(/\s+/g, ' ').trim());
  }
  return out;
}
/* selector -> (media context -> declaration map). Keeping the @media context
   as its own key, rather than gluing it onto the selector and stripping it
   back off with a regex, is what lets 1t see a rule that exists inside a
   media query on one side only (the .tab-body phone padding was journey-only
   for four days) — and it can't be fooled by a compound query or by a
   selector that contains its own parentheses, e.g. :not(.has-finger). */
function cssRuleMap(css) {
  const out = new Map();
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  const parse = (ctx) => {
    let buf = '';
    while (i < clean.length) {
      const c = clean[i++];
      if (c === '}') return;
      if (c !== '{') { buf += c; continue; }
      const sel = buf.trim().replace(/\s+/g, ' '); buf = '';
      if (sel.startsWith('@')) { parse(ctx ? ctx + ' ' + sel : sel); continue; }
      let body = '', depth = 1;
      while (i < clean.length && depth > 0) {
        const d = clean[i++];
        if (d === '{') depth++;
        else if (d === '}') { depth--; if (!depth) break; }
        body += d;
      }
      for (const s of sel.split(',').map(x => x.trim()).filter(Boolean)) {
        if (!out.has(s)) out.set(s, new Map());
        const byMedia = out.get(s);
        if (!byMedia.has(ctx)) byMedia.set(ctx, new Map());
        const decls = byMedia.get(ctx);
        for (const [k, v] of cssDecls(body)) decls.set(k, v);
      }
    }
  };
  parse('');
  return out;
}
/* ONE HTML-entity decoder for every check that reads HTML or an i18n/_es
   value as text (1w-t, 1bp). Hoisted 2026-10-12 the way readJsString was:
   each check had its own private copy and they had drifted — only 1w-t's
   knew &iexcl; / &iquest;. &amp; goes last, so "&amp;nbsp;" decodes to the
   text "&nbsp;", not to a space. */
const decodeHtmlEntities = s => s
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&iexcl;/g, '¡').replace(/&iquest;/g, '¿')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&amp;/g, '&');

/* ════════════════════════════════════════════════════════════════════
   Shared helpers: extract a real JS value out of source text without a
   full parser, by tracking brace/paren/bracket depth and string/comment
   state char-by-char. Used by the 1e/1f/1g checks below instead of
   regexing whole object literals (which breaks on the `{param}` curly
   braces that live INSIDE i18n string values).
   ════════════════════════════════════════════════════════════════════ */
function skipStringOrComment(src, i) {
  // Called only when src[i] opens a string/comment; returns the index just
  // past it, or null if `i` isn't the start of one.
  const c = src[i], d = src[i + 1];
  if (c === "'" || c === '"' || c === '`') {
    let j = i + 1;
    while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
    return j + 1;
  }
  if (c === '/' && d === '/') {
    let j = i + 2;
    while (j < src.length && src[j] !== '\n') j++;
    return j;
  }
  if (c === '/' && d === '*') {
    let j = i + 2;
    while (j < src.length && !(src[j] === '*' && src[j + 1] === '/')) j++;
    return j + 2;
  }
  return null;
}
// Finds `startMarker{...}` and returns the `{...}` text with braces balanced,
// ignoring braces that appear inside strings/comments.
function extractBalancedObjectText(src, startMarker) {
  const markerIdx = src.indexOf(startMarker);
  if (markerIdx < 0) return null;
  const start = src.indexOf('{', markerIdx);
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const skip = skipStringOrComment(src, i);
    if (skip !== null) { i = skip - 1; continue; }
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  return null;
}
// Evaluates a `const NAME = { ... };` object literal in isolation (no
// dependency on the rest of the file) via vm, so DECKS/EAR_POOLS/etc. get
// read the same way the browser would build them, not guessed at with regex.
function loadConstObject(src, constName) {
  const text = extractBalancedObjectText(src, `const ${constName} = `);
  if (!text) throw new Error(`could not find "const ${constName} = {...}" in source`);
  return vm.runInNewContext(`(${text})`, vm.createContext({}));
}
// Blanks out comments (line count preserved, so error locations stay
// accurate), leaving string contents untouched. A template literal's ${…}
// parts are walked as code (2026-10-25): a comment inside one is blanked
// too, and a nested template no longer ends the outer one early — the old
// skip-to-the-next-backtick lost sync at a nested template holding an
// apostrophe (teacher.js, ~640 lines read as code or string by accident).
function stripJsComments(src) {
  let i = 0;
  const code = inInterp => {     // up to the } that closes a ${…}, or the end
    let out = '', depth = 0;
    while (i < src.length) {
      const c = src[i], d = src[i + 1];
      if (c === '`') { out += tmpl(); continue; }
      if (c === "'" || c === '"') { const j = skipStringOrComment(src, i); out += src.slice(i, j); i = j; continue; }
      if (c === '/' && (d === '/' || d === '*')) { const j = Math.min(skipStringOrComment(src, i), src.length); out += src.slice(i, j).replace(/[^\n]/g, ' '); i = j; continue; }
      if (inInterp && c === '{') depth++;
      if (inInterp && c === '}' && depth-- === 0) return out;
      out += c; i++;
    }
    return out;
  };
  const tmpl = () => {           // from the opening backtick to its close
    let out = '`'; i++;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { out += src.slice(i, i + 2); i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; out += '${' + code(true) + '}'; i++; continue; }
      out += src[i++];
    }
    i++;
    return out + '`';
  };
  return code(false);
}
// Every top-level `function name(...)` / `async function name(...)`
// declaration in a classic (non-module) script. This codebase writes every
// top-level declaration flush at column 0 and every nested one indented
// (verified across all seven classic scripts) — a per-line anchor is both
// simpler and more reliable here than brace-depth tracking, which a regex
// literal containing an apostrophe (e.g. `/isn't/`) silently desyncs by
// misreading the apostrophe as a string opening.
function topLevelFunctionDecls(src) {
  const clean = stripJsComments(src);
  const decls = [];
  const re = /^(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/gm;
  let m;
  while ((m = re.exec(clean))) decls.push({ name: m[1], index: m.index });
  return decls;
}
// Body text of ONE top-level declaration, given its start index in the
// ORIGINAL (unstripped) source — only used to byte-compare the one known
// intentional duplicate, so brace-depth tracking's rare regex-literal
// blind spot only ever risks that single comparison, never the name scan.
function functionBodyAt(src, startIndex) {
  let j = src.indexOf('(', startIndex);
  let pd = 0;
  for (; j < src.length; j++) {
    const s2 = skipStringOrComment(src, j);
    if (s2 !== null) { j = s2 - 1; continue; }
    if (src[j] === '(') pd++;
    else if (src[j] === ')') { pd--; if (pd === 0) { j++; break; } }
  }
  while (j < src.length && src[j] !== '{') j++;
  let bd = 0, k = j;
  for (; k < src.length; k++) {
    const s3 = skipStringOrComment(src, k);
    if (s3 !== null) { k = s3 - 1; continue; }
    if (src[k] === '{') bd++;
    else if (src[k] === '}') { bd--; if (bd === 0) { k++; break; } }
  }
  return src.slice(startIndex, k);
}

/* Blank out comments, preserving length and newlines so offsets stay exact.
   Deliberately biased toward NOT stripping: if the scanner can't tell a regex
   literal from division it leaves the text alone, because a wrong strip could
   HIDE a lookbehind, while a missed strip only risks a false positive that a
   human will read in two seconds. */
function maskComments(src) {
  const out = src.split('');
  const blank = (a, b) => { for (let k = a; k < b && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '; };
  /* Stack of {t:'tmpl'} for a template literal and {t:'sub',depth} for the
     code inside its ${…}. A template can hold code that holds another
     template — app.js:2922 nests one two deep — so treating ` as a plain
     quote and scanning to the next ` closed the OUTER literal on the INNER
     one's opening backtick and put everything after it out of phase. */
  const stack = [];
  let i = 0, prev = '';
  const top = () => stack[stack.length - 1];
  const isRegexPos = () => !prev || /[({[,;:!&|?+\-*/%~^=<>]$|\b(return|typeof|instanceof|in|of|new|delete|void|case|do|else|yield|await)$/.test(prev);
  while (i < src.length) {
    const c = src[i];
    if (top() && top().t === 'tmpl') {              // inside `…`, not code
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { stack.pop(); prev = 'x'; i++; continue; }
      if (c === '$' && src[i + 1] === '{') { stack.push({ t: 'sub', depth: 0 }); prev = '{'; i += 2; continue; }
      i++; continue;
    }
    if (c === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); const z = e < 0 ? src.length : e; blank(i, z); i = z; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const z = e < 0 ? src.length : e + 2; blank(i, z); i = z; continue; }
    if (c === '"' || c === "'") {
      const q = c; i++;
      while (i < src.length) { if (src[i] === '\\') { i += 2; continue; } if (src[i] === q || src[i] === '\n') { i++; break; } i++; }
      prev = 'x'; continue;
    }
    if (c === '`') { stack.push({ t: 'tmpl' }); i++; continue; }
    if (c === '{' && top() && top().t === 'sub') { top().depth++; prev = '{'; i++; continue; }
    if (c === '}' && top() && top().t === 'sub') {
      if (top().depth === 0) stack.pop(); else top().depth--;
      prev = '}'; i++; continue;
    }
    /* Deliberately biased toward NOT stripping: if this can't tell a regex
       literal from division it leaves the text alone, because a wrong strip
       could HIDE a lookbehind, while a missed strip only risks a false
       positive a human reads in two seconds. */
    if (c === '/' && isRegexPos()) {
      let j = i + 1, cls = false, closed = false;
      while (j < src.length) {
        const d = src[j];
        if (d === '\\') { j += 2; continue; }
        if (d === '\n') break;                      // unterminated: not a regex
        if (cls) { if (d === ']') cls = false; }
        else if (d === '[') cls = true;
        else if (d === '/') { closed = true; j++; break; }
        j++;
      }
      if (closed) { i = j; prev = 'x'; continue; }
    }
    if (!/\s/.test(c)) prev = (prev + c).slice(-12);
    i++;
  }
  return out.join('');
}
function jsFunctionBody(src, name) {
  const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(src);
  if (!m) return null;
  let i = src.indexOf('{', m.index);
  if (i < 0) return null;
  const start = i;
  let depth = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`' || (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*'))) {
      const skip = skipStringOrComment(src, i);
      if (skip > i) { i = skip; continue; }
    }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) return src.slice(start, i + 1); }
    i++;
  }
  return null;
}
/* The attributes of one HTML start tag (or the attribute text after its name), as a browser reads them (review B2
   R2-2: 1be, 1bk, 1by and 1dx read only double-quoted values, so a page's data-audio='…' went unchecked while
   journey.js still played it): a value in double quotes, in single quotes, or bare. A name starts the text, or
   follows a space or the quote that closed the value before it. Names lower-cased; the first of a repeated name
   wins, as in a browser. */
function htmlTagAttrs(tag) {
  const out = {};
  for (const m of String(tag || '').matchAll(/(?<=^|[\s"'])([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const k = m[1].toLowerCase();
    if (!(k in out)) out[k] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return out;
}

export { ROOT, args, CHECK_ONLY, SKIP_LINKS, LIVE_ONLY, rulesGate, LIVE_SW_URL, C, ok, warn, err, head, TALLY, QUIET, quietEnd,
  MODULE_FILES, TAB_PAGES, SHELL_FILES, SHELL_NOT_PRECACHED, LYRICS_PAGE_FILES, CONSOLE_ONLY_PAGES, AUDIO_FILES, IMG_FILES,
  SHEET_FILES, VENDOR_FILES,
  cssDecls, cssRuleMap, decodeHtmlEntities, skipStringOrComment, loadConstObject, stripJsComments,
  topLevelFunctionDecls, functionBodyAt, maskComments, jsFunctionBody, htmlTagAttrs };
