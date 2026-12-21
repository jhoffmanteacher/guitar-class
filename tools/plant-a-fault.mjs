#!/usr/bin/env node
/* plant-a-fault.mjs — plant small mistakes in the risky code, one at a time, and list any that no tool caught
   (2026-11-14; Jonathan's plan, Wave 3 item 2: "Every week GitHub plants small mistakes in the risky code (save,
   rules, offline cache, listening) one at a time and lists any that no tool caught. A short report you can ignore
   when it is clean.").

     node tools/plant-a-fault.mjs                       every region, 20 mistakes each, seed = this ISO week
     node tools/plant-a-fault.mjs --seed 2026-W46 --per-region 30 --region save,listening
     node tools/plant-a-fault.mjs --list                print the mistakes the seed picks, run nothing
     node tools/plant-a-fault.mjs --replay <id>         plant ONE mistake in a scratch copy, run its tools there,
                                                        and leave the copy for a person to look at (--no-run: plant only)

   HOW IT WORKS. REGIONS below names the risky code (files and functions) and the tools that guard it. For each region:
     1. a scratch copy of the site is made (audio/ is linked, not copied; .git is left out) and every tool of the region
        runs on it UNMUTATED. A tool that fails there fails the whole run (exit 1): its verdicts on a mistake would mean
        nothing. Tools that compare with an earlier run (`--against`) get their baseline here.
     2. small mistakes are planted, one at a time, each in the scratch copy: flip a comparison (< to <=, === to !==),
        swap && and ||, change a number (by one when it is small, else times 2, a decimal times 1.5), remove one
        statement, negate an if / while condition, swap true and false; in the rules also delete one condition line and
        loosen isSchool() / isTeacher() to isSignedIn() in one place. Never inside a comment, a string or a template,
        and never on a line that logs (console.*). A mistake that does not even parse is not planted (the sample skips
        it). The sample is seeded: the same seed and the same code give the same mistakes (`--list` twice is
        identical), spread evenly over the kinds of mistake.
     3. for each mistake the region's tools run in order (fastest first) until one CATCHES it: the tool exits non-zero,
        prints more ✗ lines than on the clean copy, or does not finish in its time (4 x its clean time + 60 s: a weak
        catch, so the other tools still run and the report counts "caught by timeout" on its own line). A tool
        that compares runs (`--against`) and answers "cannot judge this" is not a catch: the next tool runs. checks.mjs
        is run as `--check --skip-links`, and its "stale — files changed but CACHE_VERSION wasn't bumped" line, which
        any edit to a cached file prints, does not count. A mistake no tool caught GOT THROUGH.
   Each mistake has an id made from the file, the function, the kind and the changed line's text (not its number),
   so an id stays the same while the code around it moves.

   THE KNOWN FILE, tools/plant-a-fault-known.json: mistakes that got through, were read by a person, and were judged
     harmless   the change cannot change what the code does (an "equivalent" mistake: `n >= 0` vs `n > 0` where n is
                never 0, a timeout that only a hang reaches), or
     accepted   a real change that no tool needs to catch (a cosmetic wait, a retry count nobody relies on).
   A real hole in the tools is NOT listed there: it stays in the report, week after week when the sample picks it,
   until a test in the tool that should catch it is written.
   Each entry: id, region, file, where, before, after, class, reason (one line) and date. The report lists only the
   NEW mistakes that got through; known ones are counted. An entry whose mistake no longer exists (the code changed)
   is reported as stale, and an entry that a tool now catches is reported too.

   NOT IN THE WEEKLY RUN: the browser tools (tools/update-reload-loop.mjs and tools/slow-load.mjs guard the offline
   cache and the update reload, tools/smoke.mjs and tools/playalong-loop.mjs the pages); the report says so. The
   rules tests that need the Firestore emulator run only with --emu (the rules job of .github/workflows/plant-a-fault.yml).

   OPTIONS
     --seed S            any text (default: this ISO week, e.g. 2026-W46)
     --per-region K      mistakes per region (default 20)
     --region a,b        only these regions (names: --list prints them; REGIONS below)
     --list              print the region table summary and the sampled mistakes; plant nothing
     --replay ID         plant one mistake (from any region) in <scratch>/replay-ID, run its tools with their output,
                         and keep the copy; --no-run plants only
     --ids a,b           run exactly these mistakes (ids from a report or --list) instead of the sample
     --plant "F|OLD|NEW" a hand-made mistake (the proof's: OLD must occur once in file F), in the one --region given
     --jobs N            scratch copies run side by side (default 2); rules tests on the emulator always run one at a time
     --max-load L        wait before a new mistake while the 1-minute load is above L (default 8; at most 10 minutes
                         at a time, never past --budget)
     --budget MIN        a hard end for the whole run, clean checks included: a mistake starts only if its tools fit
                         in the time left, a tool still running at the end is stopped and its mistake counted
                         "skipped for time" (never caught), and the report is written; exit 0
     --all-tools         run every tool on every mistake (slower; default stops at the first that catches it)
     --emu DIR --emu-port P   a folder with the rules tests' npm packages and a running emulator on port P (default
                         8089); the rules tests are copied there and run against the planted rules
     --root DIR          the site to test (default: this checkout)
     --scratch DIR       where the scratch copies go (default: a new folder under the system temp folder). Refused
                         when it is the site or the checkout, inside or above either, or a non-empty folder this
                         tool did not make (it leaves a .plant-a-fault-scratch marker in the ones it makes)
     --keep              keep the scratch copies
     --json FILE         every mistake, every tool's verdict and time
     --md FILE           the report as Markdown (also appended to $GITHUB_STEP_SUMMARY when GitHub sets it)
   Exit 0 = the run finished (mistakes that got through never fail it: this is report-only); 1 = a region's tools fail
   on the UNMUTATED tree, a tool could not be started, or a planted file could not be put back; 2 = bad arguments or
   this tool crashed. Stopped by SIGTERM (a job's deadline) it still writes the report and the JSON of what was
   finished and exits 0 (SIGINT: 130). The last line is one summary line ("plant-a-fault: …"), for the annotation.
   checks.mjs 1ea WARNS (never fails: this tool is report-only) when a file, top-level function, constant or block
   named in REGIONS is gone or the known file does not parse; a run whose table names something gone reports that
   region as "table stale", plants nothing there, and exits 1. Node only, no packages. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, cpSync, symlinkSync, readdirSync, copyFileSync, mkdtempSync, appendFileSync, realpathSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname, resolve, relative, basename, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir, loadavg } from 'node:os';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..');
export const KNOWN_FILE = 'tools/plant-a-fault-known.json';

/* ── THE RISKY REGIONS ───────────────────────────────────────────────────────────────────────────────────────────
   targets: { file, fns: [function declarations] } | { file, block: 'unique text', label } (the { … } that follows the
   text) | { file, consts: [top-level const names] } | { file, whole: true } | { file, rules: true } (a rules text).
   tools: run in this order on every mistake (a target may name its own). notRun: the browser tools that guard this
   region and are not in the weekly run. */
/* The unpublished second rules text (the school-accounts paste 2, checks.mjs 1dt), while it exists. Its file name is
   built from parts on purpose: the day its text moves into firestore.rules and the file is deleted, a repo-wide check
   fails on any tracked file that still names it. With the file gone, every rules mistake is planted in the one text
   and nothing here needs to change. */
const RULES_PASTE_2 = ['firestore', 'rules', 'paste' + 2].join('.');
export const REGIONS = [
  { name: 'save',
    why: "the progress save: a fault here loses a student's work (CLAUDE.md danger zone; the save-loop header names these writers)",
    targets: [
      { file: 'app/save.js', fns: ['swap45MapId', 'swap45Keys', 'swap45Marked', 'swap45Remap', 'swap45Canon', 'swap45Patch', 'swap45Commit',
        'swap45OnLoad', 'resetLoadedProgress', 'loadProgress', 'progressApplyDoc', 'progressDeviceLogStale', 'progressStartOverAtSignIn',
        'onResponseChange', 'onStepMcSelect', 'withTimeout', 'queueSave', 'flushSave',
        'onCompleteChange', 'onClassActivityChange', 'onCaStepChange', 'bumpPracticeStreak'] },
      { file: 'app/drills.js', fns: ['logPracticeRep'] },
      { file: 'app/activities-2.js', fns: ['ecSubmit'] },
      { file: 'app/activities-list.js', fns: ['flushOnHide'] },
      { file: 'app/activities.js', fns: ['caPickPath'] },
    ],
    tools: ['save-loop', 'visible-loop', 'shared-chromebook', 'checks'],
    notRun: ['smoke (the browser walk)'] },
  { name: 'cache',
    why: 'the offline cache and the update reload: a fault here leaves students on a broken or stale copy (BREAK-GLASS.md)',
    targets: [
      { file: 'sw.js', whole: true },
      { file: 'app/start.js', block: "if ('serviceWorker' in navigator", label: 'the service-worker block' },
      { file: 'app/boot.js', fns: ['swResumeTake', 'swResumeSave', 'swResumeWatch', 'swResumeScroll', 'swResumeLessonSnap', 'swResumeApply'] },
    ],
    tools: ['kill-switch', 'sw-audio', 'checks'],
    notRun: ['update-reload-loop', 'slow-load'] },
  { name: 'rules',
    why: "firestore.rules is the real security boundary: a fault here lets the wrong account read or write (danger zone)",
    targets: [
      { file: 'firestore.rules', rules: true, pairWith: RULES_PASTE_2, tools: ['site-errors-sim', 'song-files-console', 'pm-rules', 'rules-core', 'site-errors-rules', 'song-requests-rules', 'song-files-rules', 'built-songs-rules', 'live-quiz-loop', 'checks'] },
      { file: RULES_PASTE_2, rules: true, optional: true, pairWith: 'firestore.rules', sharedFromPair: true, tools: ['pm-rules', 'rules-core', 'site-errors-rules', 'song-requests-rules', 'song-files-rules', 'checks'] },
    ],
    tools: [] },
  { name: 'listening',
    why: 'how the games hear: a fault here grades a student wrong (coach detection is danger zone)',
    targets: [
      { file: 'coach-core.js', consts: ['COACH_FFT', 'COACH_PITCH_GATE', 'CHK_ONSET_FLOOR', 'CHK_ONSET_RATIO', 'CHK_HF_FLOOR', 'CHK_HF_RATIO',
        'CC_POWER_ONSET_RATIO', 'CC_POWER_HF_RATIO', 'COACH_ONSET_REFRACT', 'COACH_ATTACK_SKIP', 'COACH_EVENT_TAIL', 'COACH_LOOK_TAIL', 'COACH_LOOK_MIN',
        'COACH_TAIL_BEATS', 'COACH_STALL_BEATS', 'COACH_MAX_LISTEN_X', 'COACH_PULSE_TIGHT_FRAC', 'COACH_MATCH_FRAC', 'COACH_MATCH_MIN_MS',
        'COACH_ON_BEAT_FRAC', 'COACH_ON_BEAT_MIN_MS', 'COACH_MIC_GAIN', 'COACH_LVL_WIN', 'COACH_LVL_HOP', 'COACH_CATCHUP_MAX_MS', 'COACH_VOTE_SHARE',
        'COACH_VOTE_TOL', 'COACH_STANDOUT', 'COACH_STANDOUT_TARGET', 'COACH_OWN_MS', 'COACH_OWN_FLOOR', 'COACH_TONE_FEW'] },
      { file: 'coach-core.js', fns: ['coachMatchWinMs', 'coachOnBeatMs', 'coachReadFrame', 'coachSmooth', 'coachPitchReadings', 'coachTargetShare',
        'coachOnsetTick', 'coachIdleTick', 'coachSettlePitch', 'coachLoop', 'coachDetectPitch', 'coachFinalizeEvent', 'coachMelodyVote', 'coachLookFeed',
        'coachLookPass', 'coachLookResolve', 'coachToneShare', 'coachToneCredit', 'coachMatchEvent'] },
      { file: 'coach-score.js', fns: ['coachMinHeard', 'coachScorePitch', 'coachScoreTiming', 'coachScoreTempo', 'coachScoreChanges', 'coachScoreCompletion'] },
      { file: 'coach-chords.js', consts: ['CC_GRID_STEP_CAP_MS'] },
      { file: 'coach-chords.js', fns: ['ccLoop', 'ccResolvePend', 'ccToneOk', 'ccHoldFinal', 'ccFinish', 'ccLiveBpm', 'ccSpanOnset', 'ccSpanResolve'] },
      { file: 'coach-opencheck.js', fns: ['ocPowerFits', 'ocPowerOk', 'ocSound', 'ocPicture', 'ocTemplateOf', 'ocFit'] },
    ],
    tools: ['tone-test', 'takes', 'change-up', 'power-switch', 'listen-chords', 'listen-melody', 'checks'],
    notRun: [] },
  { name: 'signin',
    why: 'sign-in, sign-out and the access screen: a fault here shows one student another\'s work or locks a class out',
    targets: [
      { file: 'app/start.js', block: 'auth.onAuthStateChanged(', label: 'the sign-in callback' },
      { file: 'app/boot.js', fns: ['accessRefusedAtBoot', 'accessCheck', 'showAccessScreen', 'accessReadMine', 'accessAsk', 'accessRecheck', 'signOut', 'flushBeforeLeaving', '_uidKey'] },
    ],
    tools: ['access-sim', 'save-loop', 'shared-chromebook', 'checks'],
    notRun: ['smoke (the browser walk)'] },
  { name: 'songfiles',
    why: 'the song-files loader: a fault here plays the wrong bytes, keeps a broken copy or spends the monthly download budget',
    targets: [{ file: 'app/songfiles.js', whole: true }],
    tools: ['song-files-sim', 'song-files-console', 'checks'],
    notRun: [] },
  { name: 'console-config',
    why: "the console's one writer of config/class: a fault here loses a teacher's change or hides an activity (danger zone)",
    targets: [{ file: 'teacher-config.js', fns: ['teacherWriteConfig', 'loadTeacherClassConfig', 'teacherReadClassConfig', 'teacherConfigWritesSettled',
      'teacherConfigAt', 'teacherConfigCanon', 'teacherConfigSame', 'teacherStaleConfigError', 'teacherConfigSaveFailed'] }],
    tools: ['visible-loop', 'two-consoles', 'checks'],
    notRun: [] },
];

/* ── THE TOOLS ─────────────────────────────────────────────────────────────────────────────────────────────────────
   cmd: a Node script of the site under test and its arguments. against: the clean run adds --json=<baseline>, a
   mistake's run --against=<baseline>; `refuse` (exit 2 with that text) means "cannot judge". diff: the clean tree
   already prints ✗ lines (known faults the tool lists): a mistake is caught when the SET of ✗ lines changes.
   ignore: ✗ lines that do not count. emu: a rules test, run in the --emu folder against the planted rules text. */
export const TOOLS = {
  'save-loop':          { cmd: ['tools/save-loop.mjs'] },
  'visible-loop':       { cmd: ['tools/visible-loop.mjs'] },
  'shared-chromebook':  { cmd: ['tools/shared-chromebook-loop.mjs'] },
  'two-consoles':       { cmd: ['tools/two-consoles-loop.mjs', '--workers', '2'], diff: true, cleanExit: [0, 1] },
  'access-sim':         { cmd: ['tools/access-sim.mjs'] },
  /* --no-mutations: the proof's own breakages edit start.js by exact text, so a mistake planted on one of those lines
     made it exit 1 with "its target text occurs 0 times" and counted as caught with no assertion red (review R2-1).
     Only the scenarios' assertions judge a mistake here. */
  'kill-switch':        { cmd: ['tools/kill-switch/proof.mjs', '--no-mutations'] },
  'sw-audio':           { cmd: ['tools/sw-audio-proof.mjs'] },
  'tone-test':          { cmd: ['tools/tone-test.mjs'] },
  'song-files-sim':     { cmd: ['tools/song-files-sim.mjs'] },
  'song-files-console': { cmd: ['tools/song-files-console-sim.mjs'] },
  'site-errors-sim':    { cmd: ['tools/site-errors-sim.mjs'] },
  'live-quiz-loop':     { cmd: ['tools/live-quiz-loop.mjs'] },
  'takes':              { cmd: ['tools/mic-sim/closed-loop.mjs', '--takes-only'], against: true },
  'change-up':          { cmd: ['tools/mic-sim/closed-loop.mjs', '--game=changeup', '--students=beginner,wrongFret,neverMoves', '--rooms=quiet', '--bpm=90', '--seeds=1', '--no-takes'], against: true },
  'power-switch':       { cmd: ['tools/mic-sim/closed-loop.mjs', '--students=beginner,wrongFret,neverMoves', '--rooms=quiet', '--seeds=1', '--no-takes'], against: true },
  'listen-chords':      { cmd: ['tools/mic-sim/listen-loop.mjs', '--game=chords', '--rooms=quiet'], against: true },
  'listen-melody':      { cmd: ['tools/mic-sim/listen-loop.mjs', '--game=melody', '--rooms=quiet'], against: true },
  'checks':             { cmd: ['tools/checks.mjs', '--check', '--skip-links'], ignore: [/stale — files changed but \w+ wasn't bumped/, /\d+ problems? found.*do not push/], exitOnlyWithoutIgnored: true },
  'pm-rules':           { emu: 'tools/pm-rules-test.mjs' },
  'rules-core':         { emu: 'tools/rules-core-test.mjs' },
  'site-errors-rules':  { emu: 'tools/site-errors-rules-test.mjs', site: true },
  'song-requests-rules': { emu: 'tools/song-requests-rules-test.mjs' },
  'song-files-rules':   { emu: 'tools/song-files-rules-test.mjs' },
  'built-songs-rules':  { emu: 'tools/built-songs-rules-test.mjs' },
};
/* "Cannot judge this": the tool says so (a changed detector, other takes), or its own text rewrite of the site (the
   older grading rules it replays the takes with, tools/mic-sim/candidates.mjs) no longer finds the line it rewrites. */
const REFUSE_RE = /CANNOT JUDGE|NOT THE SAME|not the same command|not comparable|candidates: (expected this line|no )/i;

const OPS = {   // kind of mistake -> plain words
  compare: 'flip a comparison', logic: 'swap && and ||', number: 'change a number', remove: 'remove one statement',
  negate: 'negate a condition', bool: 'swap true and false', 'rules-line': 'delete one rules condition line',
  'rules-gate': 'loosen a gate to isSignedIn()', plant: 'a hand-made mistake (--plant)',
};
const OP_ORDER = ['compare', 'logic', 'number', 'remove', 'negate', 'bool', 'rules-line', 'rules-gate'];

/* ── A small tokenizer: enough of JavaScript (and of the rules language) to never touch a comment, a string, a
   template or a regex, and to match brackets. ── */
const PUNCT = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.',
  '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'];
const KW_BEFORE_EXPR = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const WS = /[\s\u00a0\ufeff\u2028\u2029]/;
function skipString(s, i) { const q = s[i]; let j = i + 1; while (j < s.length) { const c = s[j]; if (c === '\\') { j += 2; continue; } if (c === q) return j + 1; if (c === '\n') return j; j++; } return j; }
function skipRegex(s, i) { let j = i + 1, cls = false; while (j < s.length) { const c = s[j]; if (c === '\\') { j += 2; continue; } if (c === '\n') return j; if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') { j++; while (j < s.length && /[a-z]/i.test(s[j])) j++; return j; } j++; } return j; }
function skipComment(s, i) { if (s[i + 1] === '/') { const e = s.indexOf('\n', i); return e < 0 ? s.length : e; } const e = s.indexOf('*/', i + 2); return e < 0 ? s.length : e + 2; }
function skipTemplate(s, i) { let j = i + 1; while (j < s.length) { const c = s[j]; if (c === '\\') { j += 2; continue; } if (c === '`') return j + 1; if (c === '$' && s[j + 1] === '{') { j = skipCodeToBrace(s, j + 2); continue; } j++; } return j; }
/* Inside ${ … }: code up to the matching }, with strings, templates, comments and (by the previous character) regexes. */
function skipCodeToBrace(s, j) {
  let depth = 0, prev = '(';
  while (j < s.length) {
    const c = s[j];
    if (WS.test(c)) { j++; continue; }
    if (c === '/' && (s[j + 1] === '/' || s[j + 1] === '*')) { j = skipComment(s, j); continue; }
    if (c === '"' || c === "'") { j = skipString(s, j); prev = 'a'; continue; }
    if (c === '`') { j = skipTemplate(s, j); prev = 'a'; continue; }
    if (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]/.test(prev)) { j = skipRegex(s, j); prev = 'a'; continue; }
    if (c === '{') depth++;
    else if (c === '}') { if (depth === 0) return j + 1; depth--; }
    prev = /[\w$)\]]/.test(c) ? 'a' : c;
    j++;
  }
  return j;
}
/* Is a '/' after token p the start of a regex? After a value (a name, a number, a string, `]`, `++`, `--`) it divides;
   after `)` it divides unless that `)` closes the condition of an if / while / for / with (`if (s) /x/.test(s)`). */
function regexAllowed(p, pp) {
  if (!p) return true;
  if (p.type === 'name') return KW_BEFORE_EXPR.has(p.v) && !(pp && (pp.v === '.' || pp.v === '?.'));   // obj.in / 2 divides
  if (p.type !== 'punct') return false;
  if (p.v === ')') return !!p.ctrl;
  return p.v !== ']' && p.v !== '++' && p.v !== '--';
}
export function tokenize(src, mode = 'js') {
  const toks = [];
  let i = 0, prev = null, prev2 = null;
  const n = src.length, parens = [];
  const add = (type, a, b) => {
    const t = { type, a, b, v: src.slice(a, b) };
    if (type === 'punct' && t.v === '(') parens.push(prev && prev.type === 'name' && /^(if|while|for|with)$/.test(prev.v) && !(prev2 && (prev2.v === '.' || prev2.v === '?.')));   // a.with(…) is a call
    else if (type === 'punct' && t.v === ')') t.ctrl = parens.pop() === true;
    toks.push(t); if (type !== 'comment') { prev2 = prev; prev = t; }
  };
  while (i < n) {
    const c = src[i];
    if (WS.test(c)) { i++; continue; }
    if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) { const b = skipComment(src, i); add('comment', i, b); i = b; continue; }
    if (c === '"' || c === "'") { const b = skipString(src, i); add('str', i, b); i = b; continue; }
    if (c === '`' && mode === 'js') { const b = skipTemplate(src, i); add('tmpl', i, b); i = b; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(?:0[xXbBoO][0-9a-fA-F_]+n?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?)/.exec(src.slice(i, i + 64));
      add('num', i, i + m[0].length); i += m[0].length; continue;
    }
    if (/[A-Za-z_$\u0080-\uffff]/.test(c)) { let b = i + 1; while (b < n && /[\w$\u0080-\uffff]/.test(src[b]) && !WS.test(src[b])) b++; add('name', i, b); i = b; continue; }
    if (c === '/' && mode === 'js' && regexAllowed(prev, prev2)) { const b = skipRegex(src, i); add('regex', i, b); i = b; continue; }
    let p = PUNCT.find(x => src.startsWith(x, i)) || c;
    if (p === '?.' && /[0-9]/.test(src[i + 2] || '')) p = '?';
    add('punct', i, i + p.length); i += p.length;
  }
  return toks;
}
const OPEN = { '(': ')', '[': ']', '{': '}' };
/* The index of the token closing the bracket at code[i] (code = tokens without comments), or -1. */
function matchClose(code, i) {
  let depth = 0;
  for (let j = i; j < code.length; j++) {
    const v = code[j].type === 'punct' ? code[j].v : '';
    if (v in OPEN) depth++;
    else if (v === ')' || v === ']' || v === '}') { depth--; if (depth === 0) return j; if (depth < 0) return -1; }
  }
  return -1;
}

/* ── Reading a file of the site: tokens, lines, and the code ranges a target names ── */
const fileCache = new Map();
function loadFile(root, file, mode) {
  const key = root + '\0' + file + '\0' + mode;
  if (fileCache.has(key)) return fileCache.get(key);
  const path = join(root, file);
  if (!existsSync(path)) { fileCache.set(key, null); return null; }
  const src = readFileSync(path, 'utf8');
  const toks = tokenize(src, mode);
  const code = toks.filter(t => t.type !== 'comment');
  const nl = []; for (let i = 0; i < src.length; i++) if (src[i] === '\n') nl.push(i);
  const lineOf = off => { let lo = 0, hi = nl.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (nl[mid] < off) lo = mid + 1; else hi = mid; } return lo + 1; };
  const lineStart = off => { const k = src.lastIndexOf('\n', off - 1); return k + 1; };
  const lineEnd = off => { const k = src.indexOf('\n', off); return k < 0 ? src.length : k; };
  let bal = 0; for (const t of code) if (t.type === 'punct') { if (t.v in OPEN) bal++; else if (t.v === ')' || t.v === ']' || t.v === '}') bal--; }
  const f = { file, src, toks, code, lineOf, lineStart, lineEnd, balanced: bal === 0, mode };
  fileCache.set(key, f);
  return f;
}
function depthMap(code) { const d = new Array(code.length); let k = 0; for (let i = 0; i < code.length; i++) { const v = code[i].type === 'punct' ? code[i].v : ''; if (v === ')' || v === ']' || v === '}') k--; d[i] = k; if (v in OPEN) k++; } return d; }

/* Each target -> [{ scope, from, to }] token-index ranges (in f.code, exclusive) or a problem text. */
function targetRanges(f, t) {
  const out = [], problems = [];
  const d = depthMap(f.code);
  if (t.whole || t.rules) out.push({ scope: '(file)', from: -1, to: f.code.length });
  /* Only TOP-LEVEL declarations and blocks count (review R2-1): a local helper with the same name inside another
     function, or a second service-worker check inside some function, is not the code the table names. */
  for (const name of t.fns || []) {
    const hits = [];
    for (let i = 0; i + 1 < f.code.length; i++) if (d[i] === 0 && f.code[i].v === 'function' && f.code[i + 1].type === 'name' && f.code[i + 1].v === name) hits.push(i);
    if (hits.length !== 1) { problems.push(hits.length ? `${t.file} ${name}(), which is declared ${hits.length} times` : `${t.file} ${name}(), which is gone`); continue; }
    let j = hits[0] + 2;
    if (f.code[j]?.v !== '(') { problems.push(`${t.file} ${name}(), which no longer reads as a function`); continue; }
    j = matchClose(f.code, j);
    const open = j + 1;
    if (j < 0 || f.code[open]?.v !== '{') { problems.push(`${t.file} ${name}(), which no longer reads as a function`); continue; }
    const close = matchClose(f.code, open);
    if (close < 0) { problems.push(`${t.file} ${name}(), whose body does not close`); continue; }
    out.push({ scope: name + '()', from: open, to: close });
  }
  if (t.block) {
    /* Found in the CODE tokens, so a comment or a string that quotes it does not count and spacing does not matter. */
    /* A string is compared by its content, so 'x' and "x" are the same token. */
    const key = x => x.type === 'str' ? 'str:' + x.v.slice(1, -1) : x.v;
    const want = tokenize(t.block, 'js').filter(x => x.type !== 'comment').map(key);
    const hits = [];
    for (let i = 0; i + want.length <= f.code.length; i++) { if (d[i] !== 0) continue; let k = 0; while (k < want.length && key(f.code[i + k]) === want[k]) k++; if (k === want.length) hits.push(i); }
    if (hits.length !== 1) problems.push(`${t.file} the block starting "${t.block}", which is ${hits.length ? 'there more than once' : 'gone'}`);
    else {
      /* Its { … } is the one right after the ( … ) the anchor opens (an if), or the first one inside it (a callback);
         a brace anywhere later in the file is not it (review R2-6a). */
      const p = f.code.findIndex((x, i) => i >= hits[0] && x.v === '(');
      const pc = p < 0 ? -1 : matchClose(f.code, p);
      let open = -1;
      if (pc > 0 && f.code[pc + 1]?.v === '{') open = pc + 1;
      else if (pc > 0) { const k = f.code.findIndex((x, i) => i > p && i < pc && x.v === '{'); open = k; }
      const close = open < 0 ? -1 : matchClose(f.code, open);
      if (close < 0) problems.push(`${t.file} the block starting "${t.block}", which no longer has a { … } after it`);
      else out.push({ scope: t.label || t.block, from: open, to: close });
    }
  }
  if (t.consts) {
    for (const name of t.consts) {
      let at = -1;
      for (let i = 1; i + 1 < f.code.length; i++) if (d[i] === 0 && f.code[i].v === name && f.code[i + 1].v === '=' && /^(const|let|var|,)$/.test(f.code[i - 1].v)) { at = i; break; }
      if (at < 0) { problems.push(`${t.file} the constant ${name}, which is gone`); continue; }
      let e = at + 2; while (e < f.code.length && !(d[e] === 0 && (f.code[e].v === ',' || f.code[e].v === ';'))) e++;
      out.push({ scope: name, from: at + 1, to: e });
    }
  }
  return { ranges: out, problems };
}

/* ── The mistakes in one target ── */
const COMPARE = { '<': '<=', '<=': '<', '>': '>=', '>=': '>', '===': '!==', '!==': '===', '==': '!=', '!=': '==' };
const NO_REMOVE_START = new Set(['if', 'for', 'while', 'else', 'const', 'let', 'var', 'function', 'try', 'catch', 'finally', 'switch', 'case', 'default',
  'break', 'continue', 'do', 'async', 'class', 'console', 'import', 'export']);
function newNumber(text) {
  const clean = text.replace(/_/g, '');
  if (/^0[xXbBoO]|n$/.test(clean)) return null;
  const v = Number(clean);
  if (!Number.isFinite(v)) return null;
  if (Number.isInteger(v) && !/[.eE]/.test(clean)) return String(Math.abs(v) <= 16 ? v + 1 : v * 2);
  return String(Number((v * 1.5).toPrecision(6)));
}
function mistakesIn(f, range, region, target) {
  const out = [];
  const { code, src } = f;
  const isLog = tok => /\bconsole\.(log|warn|error|info|debug)\b/.test(src.slice(f.lineStart(tok.a), f.lineEnd(tok.a)));
  const add = (op, a, b, rep) => out.push({ region: region.name, file: f.file, scope: range.scope, op, a, b, rep, target });
  const lo = range.from + 1, hi = range.to;
  for (let i = lo; i < hi; i++) {
    const t = code[i];
    if (isLog(t)) continue;
    if (t.type === 'punct' && COMPARE[t.v]) add('compare', t.a, t.b, COMPARE[t.v]);
    else if (t.type === 'punct' && (t.v === '&&' || t.v === '||')) add('logic', t.a, t.b, t.v === '&&' ? '||' : '&&');
    else if (t.type === 'num') { const nv = newNumber(t.v); if (nv != null && nv !== t.v) add('number', t.a, t.b, nv); }
    else if (t.type === 'name' && (t.v === 'true' || t.v === 'false')) add('bool', t.a, t.b, t.v === 'true' ? 'false' : 'true');
    else if (f.mode === 'js' && t.type === 'name' && (t.v === 'if' || t.v === 'while') && code[i + 1]?.v === '(') {
      const c = matchClose(code, i + 1);
      if (c > 0 && c < hi) { const a = code[i + 1].b, b = code[c].a; add('negate', a, b, '!(' + src.slice(a, b) + ')'); }
    }
    if (f.mode === 'rules' && t.type === 'name' && (t.v === 'isSchool' || t.v === 'isTeacher') && code[i + 1]?.v === '(' && code[i - 1]?.v !== 'function') add('rules-gate', t.a, t.b, 'isSignedIn');
    /* remove one statement: it starts its line, follows ; { or }, and ends with ; at its own depth within 12 lines */
    if (f.mode === 'js' && i > lo && t.type === 'name' && !NO_REMOVE_START.has(t.v)) {
      const p = code[i - 1];
      if (f.lineOf(p.a) < f.lineOf(t.a) && (p.v === ';' || p.v === '{' || p.v === '}')) {
        let depth = 0, e = -1;
        for (let j = i; j < hi; j++) {
          const v = code[j].type === 'punct' ? code[j].v : '';
          if (v in OPEN) depth++;
          else if (v === ')' || v === ']' || v === '}') { depth--; if (depth < 0) break; }
          else if (v === ';' && depth === 0) { e = j; break; }
        }
        if (e > 0 && f.lineOf(code[e].a) - f.lineOf(t.a) <= 12 && !(t.v === 'return' && e === i + 1 && code[e + 1]?.v === '}' && e + 1 === hi)) {
          const text = src.slice(t.a, code[e].b);
          add('remove', t.a, code[e].b, text.replace(/[^\n]/g, ''));
        }
      }
    }
  }
  if (f.mode === 'rules') {
    /* delete one condition line: a line that starts with && or ||, brackets balanced on it (a trailing ; is kept) */
    const seen = new Set();
    for (let i = lo; i < hi; i++) {
      const t = code[i];
      if (t.type !== 'punct' || (t.v !== '&&' && t.v !== '||')) continue;
      const ls = f.lineStart(t.a), le = f.lineEnd(t.a);
      if (seen.has(ls) || src.slice(ls, t.a).trim() !== '') continue;
      seen.add(ls);
      const lineToks = code.filter(x => x.a >= ls && x.b <= le);
      let bal = 0; for (const x of lineToks) if (x.type === 'punct') { if (x.v in OPEN) bal++; else if (x.v === ')' || x.v === ']' || x.v === '}') bal--; }
      if (bal !== 0) continue;
      const last = lineToks[lineToks.length - 1];
      add('rules-line', ls, le, last && last.v === ';' ? src.slice(ls, t.a) + ';' : '');
    }
  }
  return out;
}

/* ── Ids, the lines a mistake touches, and whether the planted file still parses ── */
const norm = s => s.replace(/\s+/g, ' ').trim();
function describe(f, m) {
  const L0 = f.lineStart(m.a), L1 = f.lineEnd(Math.max(m.a, m.b - 1));
  const before = f.src.slice(L0, L1);
  const after = f.src.slice(L0, m.a) + m.rep + f.src.slice(m.b, L1);
  return { line: f.lineOf(m.a), before, after, col: m.a - L0 };
}
/* A long line is cut to a window around the change, so before and after show the part that differs. */
function aroundChange(text, col) {
  const flat = text.replace(/\n/g, ' ⏎ ');
  if (flat.length <= 220) return oneLine(text);
  const from = Math.max(0, Math.min(col - 90, flat.length - 200));
  return (from > 0 ? '…' : '') + flat.slice(from, from + 200).trim() + (from + 200 < flat.length ? '…' : '');
}
const oneLine = s => { const x = s.split('\n').map(l => l.trim()).filter(Boolean).join(' ⏎ '); return x.length > 220 ? x.slice(0, 217) + '…' : (x || '(nothing: the line is gone)'); };
function finishMistakes(f, list) {
  const occ = new Map();
  for (const m of list) {
    const d = describe(f, m);
    m.line = d.line; m.before = aroundChange(d.before, d.col); m.after = aroundChange(d.after, d.col);
    const base = [m.file, m.scope, m.op, norm(d.before), norm(d.after)].join('\n');
    const n = occ.get(base) || 0; occ.set(base, n + 1);
    m.id = createHash('sha1').update(base + '\n' + n).digest('hex').slice(0, 10);
  }
  return list;
}
function parses(f, m) {
  if (f.mode !== 'js') return true;
  const text = f.src.slice(0, m.a) + m.rep + f.src.slice(m.b);
  try { new vm.Script(text, { filename: f.file }); return true; } catch { return false; }
}

/* Every mistake of a region (deterministic, in file order), and the table's problems. */
export function regionMistakes(root, region) {
  const all = [], problems = [], warnings = [], blind = [];
  for (const t of region.targets) {
    const mode = t.rules ? 'rules' : 'js';
    const f = loadFile(root, t.file, mode);
    if (!f) { if (!t.optional) problems.push(`${t.file}, which is gone`); continue; }
    /* This tool's small tokenizer cannot read the file (a construct it does not know): that is the tool's blind spot,
       not a mistake in the site, so it is a WARNING; the weekly run plants nothing there until the tokenizer learns
       it. The names the table gives for the file are still looked for in its text, so a real removal still fails. */
    if (!f.balanced) { warnings.push(`plant-a-fault cannot read ${t.file} (its tokenizer lost its place in the brackets): that file is left out of the weekly run until tools/plant-a-fault.mjs's tokenizer is taught the new construct`); blind.push(t.file); problems.push(...textNames(f, t)); continue; }
    const { ranges, problems: p } = targetRanges(f, t);
    problems.push(...p);
    const list = [];
    const seen = new Set();
    for (const r of ranges) for (const m of mistakesIn(f, r, region, t)) { const k = m.a + ':' + m.b + ':' + m.op; if (!seen.has(k)) { seen.add(k); list.push(m); } }
    list.sort((x, y) => x.a - y.a || x.b - y.b || x.op.localeCompare(y.op));
    const other = t.pairWith ? loadFile(root, t.pairWith, 'rules') : null;
    if (other) { pairRules(f, other, list); for (const m of list) if (!m.pair) m.oneText = true; }
    /* paste 2's shared lines are already planted, in both texts, from firestore.rules: keep only its own lines */
    all.push(...finishMistakes(f, t.sharedFromPair ? list.filter(m => !m.pair) : list));
  }
  return { all, problems, warnings, blind };
}
/* The names a target gives, looked for in the plain text (the fallback for a file the tokenizer cannot read). */
function textNames(f, t) {
  const out = [], esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* comments out (crudely: this is the fallback), so a name kept only in a comment counts as gone (review R2-6b) */
  f = { src: f.src.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"\\])\/\/[^\n]*/g, '$1') };
  for (const name of t.fns || []) if (!new RegExp(`\\bfunction\\s+${esc(name)}\\s*\\(`).test(f.src)) out.push(`${t.file} ${name}(), which is gone`);
  for (const name of t.consts || []) if (!new RegExp(`(\\b(const|let|var)\\s+|,\\s*)${esc(name)}\\s*=`).test(f.src)) out.push(`${t.file} the constant ${name}, which is gone`);
  if (t.block && !f.src.replace(/\s+/g, '').includes(t.block.replace(/\s+/g, ''))) out.push(`${t.file} the block starting "${t.block}", which is gone`);
  return out;
}
/* The two rules texts (firestore.rules and the unpublished paste 2) must stay in step (checks.mjs 1dt compares their
   TEXT), so a mistake in one alone is always caught by that text compare, which says nothing about what the rules
   tests would see. A mistake on a line the two texts share is therefore planted in BOTH (the same line, by its
   position among identical lines), and the emulator tests run on both: what is left to catch it is behaviour. */
function pairRules(f, g, list) {
  if (!g) return;
  const linesOf = h => { const out = []; let at = 0; for (const l of h.src.split('\n')) { out.push({ at, text: l }); at += l.length + 1; } return out; };
  const fl = linesOf(f), gl = linesOf(g);
  for (const m of list) {
    const ls = f.lineStart(m.a), le = f.lineEnd(Math.max(m.a, m.b - 1));
    if (f.src.slice(ls, le).includes('\n')) continue;
    const text = f.src.slice(ls, le);
    const mine = fl.filter(x => x.text === text), theirs = gl.filter(x => x.text === text);
    if (!theirs.length || mine.length !== theirs.length) continue;
    const k = mine.findIndex(x => x.at === ls);
    m.pair = { file: g.file, a: theirs[k].at + (m.a - ls), b: theirs[k].at + (m.b - ls), rep: m.rep };
  }
}

/* For checks.mjs 1ea: every name in the table exists, the tools exist, and the known file parses (problems: 1ea fails);
   a file this tool's tokenizer cannot read (warnings: 1ea warns, the push goes on). */
export function tableCheck(root = REPO) {
  fileCache.clear();
  const out = [], warnings = [];
  for (const r of REGIONS) {
    const rm = regionMistakes(root, r);
    out.push(...rm.problems.map(p => `plant-a-fault's region table names ${p} (region ${r.name})`));
    for (const w of rm.warnings) if (!warnings.includes(w)) warnings.push(w);
    for (const name of [...r.tools, ...r.targets.flatMap(t => t.tools || [])]) {
      const tool = TOOLS[name];
      if (!tool) { out.push(`plant-a-fault's region table (${r.name}) names the tool "${name}", which TOOLS does not define`); continue; }
      const file = tool.emu || tool.cmd[0];
      if (!existsSync(join(root, file))) out.push(`plant-a-fault's TOOLS names ${file}, which is gone`);
    }
  }
  try { readKnown(root); } catch (e) { out.push(`${KNOWN_FILE} does not parse: ${e.message}`); }
  return { problems: out, warnings };
}
export function tableProblems(root = REPO) { return tableCheck(root).problems; }
const KNOWN_CLASSES = new Set(['harmless', 'accepted']);
export function readKnown(root = REPO) {
  const path = join(root, KNOWN_FILE);
  if (!existsSync(path)) return [];
  const j = JSON.parse(readFileSync(path, 'utf8'));
  if (!j || !Array.isArray(j.entries)) throw new Error('no "entries" list');
  const ids = new Set();
  for (const [i, e] of j.entries.entries()) {
    for (const k of ['id', 'region', 'file', 'before', 'after', 'class', 'reason', 'date']) if (typeof e[k] !== 'string' || !e[k]) throw new Error(`entry ${i + 1} has no "${k}"`);
    if (!REGIONS.some(r => r.name === e.region)) throw new Error(`entry ${i + 1} (${e.id}): region "${e.region}" is not one of ${REGIONS.map(r => r.name).join(', ')}`);
    if (!KNOWN_CLASSES.has(e.class)) throw new Error(`entry ${i + 1} (${e.id}): class "${e.class}" is not harmless or accepted`);
    if (!/^\d{4}-\d\d-\d\d$/.test(e.date)) throw new Error(`entry ${i + 1} (${e.id}): date "${e.date}" is not YYYY-MM-DD`);
    if (ids.has(e.id)) throw new Error(`entry ${i + 1}: id ${e.id} is listed twice`);
    ids.add(e.id);
  }
  return j.entries;
}

/* ── The seeded sample: even over the kinds of mistake, skipping any that would not parse ── */
function prng(text) { let s = createHash('sha256').update(String(text)).digest().readUInt32LE(0); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function sample(root, region, all, k, seed) {
  const groups = OP_ORDER.map(op => shuffle(all.filter(m => m.op === op), prng(`${seed}|${region.name}|${op}`))).filter(g => g.length);
  const out = []; let unparsable = 0;
  while (out.length < k && groups.some(g => g.length)) {
    for (const g of groups) {
      if (out.length >= k) break;
      while (g.length) {
        const m = g.shift();
        if (parses(loadFile(root, m.file, m.target.rules ? 'rules' : 'js'), m)) { out.push(m); break; }
        unparsable++;
      }
    }
  }
  out.sort((x, y) => x.file.localeCompare(y.file) || x.a - y.a || x.op.localeCompare(y.op));
  return { picked: out, unparsable };
}
function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}

/* ── Scratch copies of the site ── */
const SKIP_TOP = new Set(['.git', 'node_modules', 'Claude outputs', 'screens', 'song-journey-build', '.DS_Store']);
function makeScratch(root, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const e of readdirSync(root)) {
    if (SKIP_TOP.has(e)) continue;
    if (e === 'audio') { symlinkSync(join(root, 'audio'), join(dir, 'audio'), 'dir'); continue; }
    cpSync(join(root, e), join(dir, e), { recursive: true, filter: s => { const r = relative(root, s).split('\\').join('/'); return !r.startsWith('.claude/worktrees') && !r.includes('node_modules'); } });
  }
}

/* ── Running one tool ── */
const live = new Set();
function run(cmd, args, cwd, timeoutMs) {
  return new Promise(res => {
    const t0 = Date.now();
    let out = '', done = false, timedOut = false, child;
    const finish = r => { if (done) return; done = true; clearTimeout(timer); live.delete(child); res({ ...r, out, secs: (Date.now() - t0) / 1000, timedOut }); };
    try { child = spawn(cmd, args, { cwd, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } }); }
    catch (e) { return res({ code: null, startError: e.message, out: '', secs: 0 }); }
    live.add(child);
    const take = c => { out += c.toString('utf8'); if (out.length > 4e6) out = out.slice(-2e6); };
    child.stdout.on('data', take); child.stderr.on('data', take);
    const timer = setTimeout(() => { timedOut = true; killTree(child); }, timeoutMs);
    child.on('error', e => finish({ code: null, startError: e.message }));
    child.on('close', (code, signal) => finish({ code, signal }));
  });
}
function killTree(child) { try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch { /* gone */ } } }
const plain = s => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
const xLines = (out, tool) => plain(out).split('\n').filter(l => /✗/.test(l) && !(tool.ignore || []).some(r => r.test(l))).map(l => l.replace(/\d+(\.\d+)? ?(s|ms)\b/g, '#').trim());

let emuLock = Promise.resolve();
function withEmuLock(fn) { const p = emuLock.then(fn, fn); emuLock = p.catch(() => {}); return p; }

/* One tool on one scratch copy. mode: 'clean' (records the baseline) or 'mutant'. Returns { verdict, … }:
   verdict 'pass' | 'caught' | 'timeout' | 'refused' | 'skipped' | 'start-failed'. */
async function runTool(name, ctx, scratch, mode, rulesFile) {
  const tool = TOOLS[name];
  const key = name + (tool.emu ? ':' + rulesFile : '');
  const base = ctx.baseline.get(key);
  const ownLimit = mode === 'clean' ? 30 * 60000 : Math.max(90, 4 * (base?.secs || 60) + 60) * 1000;
  /* --budget is a hard end for the whole run: no tool runs past it (it is stopped and the mistake counted "not
     finished for time", never "caught"). */
  const left = (ctx.hardEnd || Infinity) - Date.now();
  if (left < 2000) return { tool: name, verdict: 'no-time', why: 'the time budget ran out' };
  let timeoutMs = Math.min(ownLimit, left);
  let r;
  if (tool.emu) {
    if (!ctx.emu) return { tool: `${name} (${rulesFile})`, verdict: 'skipped', why: 'no --emu', secs: 0 };
    r = await withEmuLock(async () => {
      /* the time left is worked out again here: the other copy may have held the emulator for minutes (R2-4) */
      const leftNow = (ctx.hardEnd || Infinity) - Date.now();
      if (leftNow < 2000) return { noTime: true };
      timeoutMs = Math.min(ownLimit, leftNow);
      copyFileSync(join(scratch, tool.emu), join(ctx.emu, basename(tool.emu)));
      /* Under another name: the emulator watches its own firestore.rules (firebase.json) and would reload it in the
         middle of a test, over the rules the test loaded itself. The tests read the gate from the text, not the name. */
      const planted = 'planted-' + basename(rulesFile);
      copyFileSync(join(scratch, rulesFile), join(ctx.emu, planted));
      /* Empty the emulator first: a test may leave documents behind (pm-rules-test run twice in a row fails 4 cases
         on its own leftovers), and its next run would then "catch" every mistake. The rules tests use project demo-gc. */
      try { await fetch(`http://127.0.0.1:${ctx.emuPort}/emulator/v1/projects/demo-gc/databases/(default)/documents`, { method: 'DELETE', signal: AbortSignal.timeout(15000) }); }
      catch (e) { return { code: null, startError: `the emulator on port ${ctx.emuPort} does not answer (${e.message}); run under firebase emulators:exec`, out: '', secs: 0 }; }
      const args = [basename(tool.emu), planted, '--port', String(ctx.emuPort)];
      if (tool.site) args.push('--site', scratch);
      return run(process.execPath, args, ctx.emu, timeoutMs);
    });
  } else {
    const args = [join(scratch, tool.cmd[0]), ...tool.cmd.slice(1)];
    if (tool.against) args.push(mode === 'clean' ? `--json=${join(ctx.baseDir, name + '.json')}` : `--against=${join(ctx.baseDir, name + '.json')}`);
    r = await run(process.execPath, args, scratch, timeoutMs);
  }
  if (r.noTime) return { tool: `${name} (${rulesFile})`, verdict: 'no-time', why: 'the time budget ran out', secs: 0 };
  const lines = xLines(r.out, tool);
  const res = { tool: name + (tool.emu ? ` (${rulesFile})` : ''), exit: r.code, secs: Math.round(r.secs * 10) / 10 };
  if (r.startError) return { ...res, verdict: 'start-failed', why: r.startError };
  if (r.timedOut && timeoutMs < ownLimit) return { ...res, verdict: 'no-time', why: 'stopped: the time budget ran out' };
  if (r.timedOut) return { ...res, verdict: 'timeout', why: `no result after ${Math.round(timeoutMs / 1000)} s` };
  if (mode === 'clean') {
    const okExit = (tool.cleanExit || [0]).includes(r.code);
    const ignoredOnly = tool.exitOnlyWithoutIgnored && r.code !== 0 && plain(r.out).split('\n').some(l => (tool.ignore || []).some(x => x.test(l))) && !lines.length;
    /* The clean verdict is kept with the baseline: a later region that uses the same tool is judged on it too
       (review R1-1: a tool red on the unplanted tree in one region used to look fine to the next). */
    ctx.baseline.set(key, { secs: r.secs, lines: new Set(lines), count: lines.length, cleanOk: okExit || ignoredOnly, cleanResult: null });
    if (!okExit && !ignoredOnly) { const bad = { ...res, verdict: 'caught', first: lines.slice(0, 6), tail: plain(r.out).trim().split('\n').slice(-12) }; ctx.baseline.get(key).cleanResult = bad; return bad; }
    return { ...res, verdict: 'pass' };
  }
  const fresh = lines.filter(l => !base?.lines.has(l));
  if (tool.against && r.code === 2 && REFUSE_RE.test(r.out)) return { ...res, verdict: 'refused', why: (plain(r.out).split('\n').find(l => REFUSE_RE.test(l)) || '').trim().slice(0, 160) };
  let caught;
  if (tool.diff) caught = fresh.length > 0 || lines.length !== base.count || !(tool.cleanExit || [0]).includes(r.code);
  else if (tool.exitOnlyWithoutIgnored) caught = lines.length > base.count || (r.code !== 0 && !plain(r.out).split('\n').some(l => (tool.ignore || []).some(x => x.test(l))));
  else caught = r.code !== 0 || lines.length > base.count;
  return { ...res, verdict: caught ? 'caught' : 'pass', first: caught ? (fresh.length ? fresh : lines).slice(0, 3) : undefined };
}
const CAUGHT = new Set(['caught', 'timeout']);
const toolsFor = (region, m) => (m.target.tools || region.tools);

/* ── Planting one mistake, running its tools, putting the file back ── */
async function runMistake(m, region, ctx, scratch, allTools) {
  const path = join(scratch, m.file);
  const original = readFileSync(path, 'utf8');
  const f = loadFile(ctx.root, m.file, m.target.rules ? 'rules' : 'js');
  if (original !== f.src) throw new Error(`the scratch copy of ${m.file} is not the site's (a mistake was not put back?)`);
  const planted = [[m.file, original]];
  writeFileSync(path, f.src.slice(0, m.a) + m.rep + f.src.slice(m.b));
  if (m.pair) {
    const g = loadFile(ctx.root, m.pair.file, 'rules');
    planted.push([m.pair.file, g.src]);
    writeFileSync(join(scratch, m.pair.file), g.src.slice(0, m.pair.a) + m.pair.rep + g.src.slice(m.pair.b));
  }
  const results = [];
  let noTime = false;
  ctx.inFlight.set(scratch, planted);
  try {
    run: for (const name of toolsFor(region, m)) {
      for (const file of TOOLS[name].emu ? planted.map(p => p[0]) : [m.file]) {
        const r = await runTool(name, ctx, scratch, 'mutant', file);
        results.push(r);
        if (r.verdict === 'start-failed') ctx.startFailures.push(`${r.tool}: ${r.why}`);
        if (r.verdict === 'no-time') { noTime = true; break run; }
        /* A tool that did not finish is a weak catch (its limit comes from one clean run on a machine whose load
           moves): the other tools still run, and a real catch by one of them wins (review R1-6). */
        if (r.verdict === 'caught' && !allTools) break run;
      }
    }
  } finally {
    restorePlanted(ctx, scratch, planted);
  }
  const by = results.find(r => r.verdict === 'caught') || results.find(r => r.verdict === 'timeout');
  return { caught: !!by, byTimeout: !!by && by.verdict === 'timeout', noTime: noTime && !by,
    caughtBy: by ? by.tool + (by.verdict === 'timeout' ? ' (did not finish: counted as caught)' : '') : null, results };
}
function restorePlanted(ctx, scratch, planted) {
  for (const [file, text] of planted) {
    try { writeFileSync(join(scratch, file), text); } catch { /* checked below */ }
    let back = null; try { back = readFileSync(join(scratch, file), 'utf8'); } catch { /* missing */ }
    if (back !== text) ctx.restoreFailures.push(`${scratch}/${file}`);
  }
  ctx.inFlight.delete(scratch);
}

/* ── The report ── */
function report(ctx, regions, outcomes, known, stale, cleanFail, notRunBudget, stopped) {
  const L = [];
  const all = outcomes.filter(o => o.res && !o.res.noTime);
  const unfinished = outcomes.filter(o => o.res && o.res.noTime).length;
  const got = all.filter(o => !o.res.caught);
  const knownById = new Map(known.map(e => [e.id, e]));
  const fresh = got.filter(o => !knownById.has(o.m.id));
  const again = got.filter(o => knownById.has(o.m.id));
  const nowCaught = all.filter(o => o.res.caught && knownById.has(o.m.id));
  L.push(`plant-a-fault · seed ${ctx.seed} · ${ctx.perRegion} per region · regions: ${regions.map(r => r.name).join(', ')}`);
  L.push('');
  for (const c of cleanFail) {
    L.push(`✗ ${c.region}: its tools FAIL ON THE UNMUTATED TREE, so nothing was planted there. Fix the tool or the site first.`);
    for (const r of c.bad) { L.push(`    ${r.tool}: exit ${r.exit}${r.why ? ' (' + r.why + ')' : ''}`); for (const l of (r.first && r.first.length ? r.first : r.tail || []).slice(0, 8)) L.push('      ' + l); }
  }
  for (const x of ctx.tableStale || []) {
    L.push(`✗ ${x.region}: table stale, so nothing was planted there. tools/plant-a-fault.mjs's REGIONS names what is gone:`);
    for (const w of x.what) L.push(`    ${w}`);
  }
  if (cleanFail.length || (ctx.tableStale || []).length) L.push('');
  if (stopped) { L.push(`Stopped from outside (${stopped}) before the end: what is below is what was finished.`); L.push(''); }
  const caughtN = all.length - got.length;
  /* Nothing planted is never a quiet week (R2-3): said first, loudly, and as a GitHub warning. */
  if (!all.length) {
    L.push(`Planted NOTHING this run: no mistake was judged, so this run says nothing about the tools.`);
    console.log(`::warning title=Plant a fault: nothing planted::0 mistakes were planted (time, a stop, a stale table or a failing clean check): read the report`);
  } else if (!fresh.length) L.push(`Planted ${all.length} small mistake${all.length === 1 ? '' : 's'} in the risky code; the tools caught ${caughtN}. Nothing new got through${got.length ? ` (${got.length} that got through were read before: see below)` : ''}.`);
  else L.push(`Planted ${all.length} small mistake${all.length === 1 ? '' : 's'} in the risky code; the tools caught ${caughtN}. ${fresh.length} got through and ${fresh.length === 1 ? 'is' : 'are'} new this week:`);
  fresh.forEach((o, i) => {
    const m = o.m;
    L.push('');
    L.push(` ${i + 1}. [${m.region}] ${m.file}:${m.line} in ${m.scope}: ${OPS[m.op]}${m.pair ? ` (planted in ${m.pair.file} too, the same line)` : ''}`);
    L.push(`      before: ${m.before}`);
    L.push(`      after:  ${m.after}`);
    const ran = o.res.results.map(r => r.tool + (r.verdict === 'refused' ? ' (cannot judge this)' : r.verdict === 'skipped' ? ' (not run: ' + r.why + ')' : '')).join(', ');
    L.push(`      tools run: ${ran}; none caught it`);
    L.push(`      replay: node tools/plant-a-fault.mjs --replay ${m.id}${m.plantSpec ? ` --region ${m.region} --plant '${m.plantSpec}'` : ''}`);
  });
  if (again.length) {
    const by = {}; for (const o of again) { const c = knownById.get(o.m.id).class; by[c] = (by[c] || 0) + 1; }
    L.push('');
    L.push(`Also got through, already read (${KNOWN_FILE}): ${Object.entries(by).map(([c, n]) => `${n} ${c}`).join(', ')}.`);
  }
  for (const o of nowCaught) {
    const e = knownById.get(o.m.id);
    L.push(`Listed as ${e.class} in the known file but CAUGHT this week by ${o.res.caughtBy}: ${o.m.id} (${o.m.file}:${o.m.line}). Read the entry again: a tool sees a difference.`);
  }
  if (stale.length) { L.push(''); L.push(`Stale entries in the known file (the code they name has changed; take them out): ${stale.length}: ${stale.map(e => `${e.id} (${e.file}: ${e.before.slice(0, 60)})`).join('; ')}`); }
  const skipped = notRunBudget + unfinished + (ctx.stoppedMid || 0) + (ctx.timeOutRegions || []).reduce((n, x) => n + x.count, 0);
  if (skipped) { L.push(''); L.push(`${skipped} skipped for time: ${notRunBudget} not started, ${unfinished + (ctx.stoppedMid || 0)} stopped before a tool had judged them${(ctx.timeOutRegions || []).length ? `, ${ctx.timeOutRegions.map(x => x.count + ' in ' + x.region + ' (its clean check did not finish)').join(', ')}` : ''} (${stopped ? 'the run was stopped by ' + stopped : '--budget ' + ctx.budgetMin + ' min'}). Not a fault in the site: the next run plants others.`); }
  const byTimeout = all.filter(o => o.res.byTimeout);
  if (byTimeout.length) { L.push(''); L.push(`Caught by timeout: ${byTimeout.length} (a tool did not finish and no other tool caught them; read these: a slow tool can hide a real gap): ${byTimeout.map(o => o.m.id).join(', ')}`); }
  L.push('');
  L.push('By region (caught of planted):');
  for (const r of regions) {
    const os = all.filter(o => o.m.region === r.name);
    if ((ctx.tableStale || []).some(x => x.region === r.name)) { L.push(`  ${r.name.padEnd(15)} not run: table stale`); continue; }
    if (cleanFail.some(c => c.region === r.name)) { L.push(`  ${r.name.padEnd(15)} not run: its tools fail on the unmutated tree`); continue; }
    if ((ctx.timeOutRegions || []).some(x => x.region === r.name)) { L.push(`  ${r.name.padEnd(15)} not run: its clean check did not finish inside the time budget`); continue; }
    const g = os.filter(o => !o.res.caught), n = g.filter(o => !knownById.has(o.m.id)).length;
    const mins = ctx.regionSecs[r.name] ? ` · ${(ctx.regionSecs[r.name] / 60).toFixed(1)} min` : '';
    L.push(`  ${r.name.padEnd(15)} ${String(os.length - g.length).padStart(3)} of ${String(os.length).padEnd(3)}${g.length ? ` (${g.length} got through: ${n} new, ${g.length - n} known)` : ''}${mins}`);
    /* A rules mistake on a line only one rules text has is always caught by checks.mjs 1dt's text compare of the two
       texts, whatever the rules tests see: counted on its own line so the rules catch rate is not flattered (R1-7). */
    const oneText = os.filter(o => o.m.oneText);
    if (oneText.length) L.push(`  ${''.padEnd(15)} of these, ${oneText.length} sit in one rules text only (${oneText.filter(o => o.res.caught).length} caught, ${oneText.filter(o => o.res.caught && /^checks/.test(o.res.caughtBy)).length} of them only by checks.mjs's text compare): without them ${os.length - oneText.length - g.filter(o => !oneText.includes(o)).length} of ${os.length - oneText.length}`);
    const tr = (ctx.timeOutRegions || []).find(x => x.region === r.name);
    if (tr) L.push(`  ${''.padEnd(15)} its clean check did not finish inside the time budget: ${tr.count} not planted`);
  }
  /* A tool that fails the same way on every mistake is failing on something else (left-over state, a clock): its
     catches mean nothing. Seen once (pm-rules-test on an emulator it had already written to). */
  for (const r of regions) {
    const firsts = all.filter(o => o.m.region === r.name && o.res.caught).map(o => { const c = o.res.results.find(x => CAUGHT.has(x.verdict)); return c.tool + ' ' + (c.first || []).join(' | '); });
    if (firsts.length >= 5 && firsts.every(x => x === firsts[0])) L.push(`! ${r.name}: all ${firsts.length} catches are the same tool failing the same way (${firsts[0].slice(0, 160)}): read one with --replay before trusting them.`);
  }
  const notRun = [...new Set(regions.flatMap(r => r.notRun || []))];
  if (notRun.length) L.push(`Not exercised (browser tools are not in the weekly run): ${notRun.join(', ')}.`);
  if (regions.some(r => r.name === 'rules') && !ctx.emu) L.push('Not exercised: the rules tests on the Firestore emulator (no --emu): only the Node tools and checks.mjs judged the rules.');
  for (const s of ctx.startFailures) L.push(`✗ a tool could not be started: ${s}`);
  for (const s of ctx.restoreFailures) L.push(`✗ a planted file could not be put back: ${s}`);
  for (const w of ctx.tableWarnings || []) L.push(`! ${w}`);
  L.push('');
  const stales = ctx.tableStale || [];
  const problems = cleanFail.length + stales.length + ctx.startFailures.length + ctx.restoreFailures.length;
  L.push(`plant-a-fault: ${all.length} planted, ${caughtN} caught${byTimeout.length ? ` (${byTimeout.length} by timeout)` : ''}, ${fresh.length} new got through, ${again.length} known got through, ${stale.length} stale${skipped ? `, ${skipped} skipped for time` : ''}` +
    (stales.length ? `, table stale: ${stales.map(x => x.region + ' (' + x.what[0].replace(/, which is gone$/, ' gone') + (x.what.length > 1 ? ` +${x.what.length - 1}` : '') + ')').join(', ')}` : '') +
    (cleanFail.length + ctx.startFailures.length + ctx.restoreFailures.length ? `, ${cleanFail.length} region(s) failing on the clean tree, ${ctx.startFailures.length + ctx.restoreFailures.length} tool problem(s)` : '') + ` · seed ${ctx.seed}`);
  return { text: L.join('\n'), fresh, problems };
}

/* ── Main ── */
/* --scratch must be a folder of this tool's own: never the site, the checkout, inside either or above either, and
   never a folder with other things in it that this tool did not make (it holds a marker file). Review R1-4. */
const SCRATCH_MARK = '.plant-a-fault-scratch';
/* The real path of p, links followed, also for a folder that does not exist yet (its deepest existing parent). */
function realPath(p) {
  let head = resolve(p), tail = '';
  while (!existsSync(head)) { const up = dirname(head); if (up === head) break; tail = join(basename(head), tail); head = up; }
  try { head = realpathSync(head); } catch { /* keep */ }
  return tail ? join(head, tail) : head;
}
function claimScratch(dir, roots, bad) {
  const d = resolve(dir), real = realPath(d);
  const under = (a, b) => a === b || a.startsWith(b.endsWith(sep) ? b : b + sep);
  for (const r of roots.map(realPath)) if (under(real, r) || under(r, real)) bad(`--scratch ${d} is the site or the checkout, inside it, or above it: pick a folder of its own`);
  if (existsSync(d) && readdirSync(d).length && !existsSync(join(d, SCRATCH_MARK))) bad(`--scratch ${d} already holds other files and is not a folder this tool made: pick an empty or new folder`);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, SCRATCH_MARK), 'scratch copies made by tools/plant-a-fault.mjs; safe to delete\n');
  return d;
}

async function main() {
  const tStart = Date.now();
  const argv = process.argv.slice(2);
  const val = n => { const i = argv.indexOf(n); if (i < 0) return null; const v = argv[i + 1]; if (v == null || v.startsWith('--')) bad(`${n} needs a value`); return v; };
  const bad = m => { console.error('plant-a-fault: ' + m); process.exit(2); };
  const KNOWN_FLAGS = new Set(['--seed', '--per-region', '--region', '--list', '--replay', '--no-run', '--plant', '--ids', '--jobs', '--max-load', '--budget', '--all-tools', '--emu', '--emu-port', '--root', '--scratch', '--keep', '--json', '--md', '--help']);
  for (const a of argv) if (a.startsWith('--') && !KNOWN_FLAGS.has(a)) bad(`unknown option ${a} (see the header of tools/plant-a-fault.mjs)`);
  if (argv.includes('--help')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); return 0; }
  const root = resolve(val('--root') || REPO);
  const seed = val('--seed') || isoWeek();
  const perRegion = +(val('--per-region') || 20);
  if (!(perRegion > 0)) bad('--per-region takes a positive number');
  const jobs = +(val('--jobs') || 2), maxLoad = +(val('--max-load') || 8), budgetMin = val('--budget') == null ? 0 : +val('--budget');
  const regionNames = val('--region') ? val('--region').split(',') : null;
  for (const n of regionNames || []) if (!REGIONS.some(r => r.name === n)) bad(`no region "${n}" (regions: ${REGIONS.map(r => r.name).join(', ')})`);
  let regions = REGIONS.filter(r => !regionNames || regionNames.includes(r.name));
  const emu = val('--emu') ? resolve(val('--emu')) : null;
  if (emu && !existsSync(join(emu, 'node_modules', '@firebase', 'rules-unit-testing'))) bad(`--emu ${emu} has no node_modules/@firebase/rules-unit-testing (the rules tests' packages: see the header of tools/rules-core-test.mjs)`);
  if (!(budgetMin >= 0) || !(maxLoad > 0) || !(jobs >= 1)) bad('--budget, --max-load and --jobs take positive numbers');
  /* --budget is the whole run's time, a hard end: 20 s are kept for putting files back and writing the report. */
  const ctx = { root, seed, perRegion, emu, emuPort: +(val('--emu-port') || 8089), baseline: new Map(), startFailures: [], restoreFailures: [], regionSecs: {}, budgetMin,
    hardEnd: budgetMin ? tStart + budgetMin * 60000 - 20000 : Infinity, inFlight: new Map(), timeOutRegions: [] };

  /* every mistake of every region in the run */
  /* A region whose table names something that is gone is NOT planted, and NOT silently skipped: the report, the
     summary line and the exit code say "table stale" (checks.mjs 1ea only warns, so this is where it is noticed). */
  const table = [];
  const tableWarnings = [];
  ctx.tableStale = []; ctx.blindFiles = new Set();
  for (const r of regions) {
    const { all, problems, warnings, blind } = regionMistakes(root, r);
    for (const w of warnings) if (!tableWarnings.includes(w)) { tableWarnings.push(w); console.error('! ' + w); }
    for (const b of blind) ctx.blindFiles.add(b);
    if (problems.length) { for (const p of problems) console.error(`✗ table stale (region ${r.name}): plant-a-fault's region table names ${p}`); ctx.tableStale.push({ region: r.name, what: problems }); continue; }
    table.push({ region: r, all });
  }
  ctx.tableWarnings = tableWarnings;

  /* the hand-made mistake (--plant "file|old|new") */
  const plantSpec = val('--plant');
  if (plantSpec) {
    if (!regionNames || regionNames.length !== 1) bad('--plant needs exactly one --region');
    if (!table.length) bad('--plant: the region table is stale (above)');
    const [file, old, neu] = plantSpec.split('|');
    if (file == null || old == null || neu == null) bad('--plant takes "file|old text|new text"');
    const r = regions[0];
    const target = r.targets.find(t => t.file === file);
    if (!target) bad(`--plant: ${file} is not a file of region ${r.name}`);
    const f = loadFile(root, file, target.rules ? 'rules' : 'js');
    const at = f.src.indexOf(old);
    if (at < 0 || f.src.indexOf(old, at + 1) >= 0) bad(`--plant: "${old}" must occur exactly once in ${file} (found ${at < 0 ? 0 : 'more than 1'})`);
    const m = finishMistakes(f, [{ region: r.name, file, scope: '(hand-made)', op: 'plant', a: at, b: at + old.length, rep: neu, target }])[0];
    m.plantSpec = plantSpec; table[0].all = [m]; table[0].plant = true;
  }

  /* --replay: find the mistake in any region */
  const replayId = val('--replay');
  if (replayId) {
    let hit = null, hitRegion = null;
    for (const r of REGIONS) { const { all } = regionMistakes(root, r); const m = all.find(x => x.id === replayId); if (m) { hit = m; hitRegion = r; break; } }
    if (!hit && plantSpec && table[0].all[0].id === replayId) { hit = table[0].all[0]; hitRegion = regions[0]; }
    if (!hit) bad(`no mistake has the id ${replayId} in today's code (the code may have changed: run --list with the seed that found it)`);
    const scratch = join(claimScratch(val('--scratch') || join(tmpdir(), 'plant-a-fault'), [root, REPO], bad), 'replay-' + replayId);
    makeScratch(root, scratch);
    const f = loadFile(root, hit.file, hit.target.rules ? 'rules' : 'js');
    writeFileSync(join(scratch, hit.file), f.src.slice(0, hit.a) + hit.rep + f.src.slice(hit.b));
    writeFileSync(join(scratch, 'PLANTED.txt'), `plant-a-fault ${hit.id} (${hitRegion.name})\n${hit.file}:${hit.line} in ${hit.scope}: ${OPS[hit.op]}\nbefore: ${hit.before}\nafter:  ${hit.after}\n`);
    console.log(`Planted ${hit.id} in a copy of the site: ${scratch}`);
    console.log(`  ${hit.file}:${hit.line} in ${hit.scope}: ${OPS[hit.op]}`);
    console.log(`  before: ${hit.before}`);
    console.log(`  after:  ${hit.after}`);
    const tools = toolsFor(hitRegion, hit);
    console.log(`Its region's tools: ${tools.join(', ')}. Run one there as: cd ${scratch} && node ${(TOOLS[tools[0]].cmd || [TOOLS[tools[0]].emu]).join(' ')}`);
    if (argv.includes('--no-run')) return 0;
    const clean = resolve(scratch + '-clean');
    makeScratch(root, clean);
    ctx.baseDir = join(clean, '.plant-a-fault-baseline'); mkdirSync(ctx.baseDir, { recursive: true });
    for (const name of tools) {
      const c = await runTool(name, ctx, clean, 'clean', hit.file);
      if (c.verdict !== 'pass') { console.log(`  ${name}: fails on the UNMUTATED copy too (exit ${c.exit}): its verdict means nothing`); continue; }
      const r = await runTool(name, ctx, scratch, 'mutant', hit.file);
      console.log(`  ${r.tool}: ${r.verdict === 'caught' ? 'CAUGHT it' : r.verdict === 'timeout' ? 'did not finish (counted as caught)' : r.verdict === 'refused' ? 'cannot judge this (' + r.why + ')' : r.verdict === 'skipped' ? 'not run (' + r.why + ')' : r.verdict === 'no-time' ? 'stopped: the time budget ran out' : 'passed: did not catch it'} (exit ${r.exit}, ${r.secs} s)${r.first ? '\n      ' + r.first.join('\n      ') : ''}`);
    }
    rmSync(clean, { recursive: true, force: true });
    console.log(`The copy is left at ${scratch} (delete it when done).`);
    return 0;
  }

  /* the sample (or, with --ids, exactly those mistakes: to run again the ones that got through, say after a new test) */
  const onlyIds = val('--ids') ? new Set(val('--ids').split(',').filter(Boolean)) : null;
  let plan = [];
  for (const { region, all, plant } of table) {
    const s = plant ? { picked: all, unparsable: 0 } : onlyIds ? { picked: all.filter(m => onlyIds.has(m.id)), unparsable: 0 } : sample(root, region, all, perRegion, seed);
    plan.push({ region, all, picked: s.picked, unparsable: s.unparsable });
  }
  if (onlyIds) {
    const found = new Set(plan.flatMap(p => p.picked.map(m => m.id)));
    const missing = [...onlyIds].filter(id => !found.has(id));
    if (!onlyIds.size) bad('--ids: give at least one id (from a report or --list)');
    if (!missing.length) { plan = plan.filter(p => p.picked.length); regions = regions.filter(r => plan.some(p => p.region === r) || ctx.tableStale.some(x => x.region === r.name)); }   // only the regions the ids are in (R2-10)
    if (missing.length) bad(`--ids: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not a mistake of ${regionNames ? 'the regions asked for' : 'today\'s code'} (ids from a report or --list; the code may have changed)`);
  }
  if (argv.includes('--list')) {
    console.log(`plant-a-fault --list · seed ${seed} · ${perRegion} per region`);
    for (const x of ctx.tableStale) console.log(`\n${x.region}: TABLE STALE, nothing listed: ${x.what.join('; ')}`);
    for (const p of plan) {
      const byOp = {}; for (const m of p.all) byOp[m.op] = (byOp[m.op] || 0) + 1;
      console.log(`\n${p.region.name}: ${p.all.length} possible mistakes (${Object.entries(byOp).map(([k, v]) => `${v} ${k}`).join(', ')}); ${p.picked.length} picked${p.unparsable ? `, ${p.unparsable} skipped (would not parse)` : ''}; tools: ${[...new Set(p.region.targets.flatMap(t => t.tools || []).concat(p.region.tools))].join(', ')}`);
      for (const m of p.picked) console.log(`  ${m.id}  ${m.file}:${m.line} ${m.scope} · ${m.op}${m.pair ? ' · in ' + m.pair.file + ' too' : ''}\n      - ${m.before}\n      + ${m.after}`);
    }
    return 0;
  }

  /* the known file */
  let known;
  try { known = readKnown(root); } catch (e) { console.error(`✗ ${KNOWN_FILE} does not parse: ${e.message}`); return 1; }
  /* Stale: an entry whose mistake no longer exists in ANY region (so a region the run did not plant still counts). */
  const staleRegionsAll = new Set();
  const allIds = new Set(plan.flatMap(p => p.all.map(m => m.id)));
  for (const r of REGIONS) if (!regions.includes(r)) { const x = regionMistakes(root, r); for (const m of x.all) allIds.add(m.id); for (const b of x.blind) ctx.blindFiles.add(b); if (x.problems.length) staleRegionsAll.add(r.name); }
  /* an entry of a file this tool cannot read (or of a stale region) is not stale: its mistakes were not listed (R2-7) */
  const staleRegions = new Set(ctx.tableStale.map(x => x.region));
  const stale = plantSpec ? [] : known.filter(e => !allIds.has(e.id) && !ctx.blindFiles.has(e.file) && !staleRegions.has(e.region) && !staleRegionsAll.has(e.region));

  /* scratch copies */
  const scratchBase = claimScratch(val('--scratch') || mkdtempSync(join(tmpdir(), 'plant-a-fault-')), [root, REPO], bad);
  ctx.baseDir = join(scratchBase, 'baseline'); mkdirSync(ctx.baseDir, { recursive: true });
  const workers = Array.from({ length: Math.max(1, jobs) }, (_, i) => join(scratchBase, 'copy-' + (i + 1)));
  for (const w of workers) makeScratch(root, w);
  const cleanFail = [], outcomes = [];
  const jsonOut = val('--json');
  const writeJson = () => { if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ seed, perRegion, regionSecs: ctx.regionSecs, cleanFail, stale,
    mistakes: outcomes.map(o => ({ id: o.m.id, region: o.m.region, file: o.m.file, line: o.m.line, scope: o.m.scope, op: o.m.op, before: o.m.before, after: o.m.after,
      pair: o.m.pair ? o.m.pair.file : null, caught: o.res.caught, caughtBy: o.res.caughtBy, byTimeout: !!o.res.byTimeout, notFinished: !!o.res.noTime, known: (known.find(e => e.id === o.m.id) || {}).class || null, results: o.res.results })) }, null, 1)); };
  let notRunBudget = 0;
  const log = s => process.stderr.write(s + '\n');
  /* The end, whatever happens: the report, the JSON and the job summary are always written, also when the run is
     stopped from outside (SIGTERM from a job's deadline: exit 0 with what was finished; SIGINT, a person: 130). */
  let finished = false;
  const finish = stopped => {
    if (finished) return null;
    finished = true;
    for (const c of live) killTree(c);
    const stoppedMid = ctx.inFlight.size;
    for (const [scratch, planted] of [...ctx.inFlight]) restorePlanted(ctx, scratch, planted);
    if (stopped && ctx.cleanNow && ctx.cleanNow.bad.length) cleanFail.push({ region: ctx.cleanNow.region, bad: ctx.cleanNow.bad });
    if (stopped) { ctx.stoppedMid = stoppedMid; notRunBudget += plan.reduce((n, p) => n + p.picked.length, 0) - outcomes.length - stoppedMid - plan.filter(p => cleanFail.some(c => c.region === p.region.name) || ctx.timeOutRegions.some(x => x.region === p.region.name)).reduce((n, p) => n + p.picked.length, 0) - notRunBudget; }
    outcomes.sort((x, y) => REGIONS.findIndex(r => r.name === x.m.region) - REGIONS.findIndex(r => r.name === y.m.region) || x.m.file.localeCompare(y.m.file) || x.m.a - y.m.a);
    const rep = report(ctx, regions, outcomes, known, stale, cleanFail, notRunBudget, stopped);
    console.log(rep.text);
    try { writeJson(); } catch (e) { console.error('plant-a-fault: the JSON could not be written: ' + e.message); }
    const md = '```\n' + rep.text + '\n```\n';
    try { if (val('--md')) writeFileSync(val('--md'), md); } catch { /* best effort */ }
    if (process.env.GITHUB_STEP_SUMMARY) { try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Plant a fault: ${regions.map(r => r.name).join(', ')}\n\n` + md); } catch { /* best effort */ } }
    if (ctx.emu) for (const f of readdirSync(ctx.emu)) if (f.startsWith('planted-')) { try { rmSync(join(ctx.emu, f)); } catch { /* gone */ } }
    if (!argv.includes('--keep') && !val('--scratch')) rmSync(scratchBase, { recursive: true, force: true });
    else if (!argv.includes('--keep')) for (const w of workers) rmSync(w, { recursive: true, force: true });
    return rep;
  };
  /* SIGTERM (a job's deadline): exit 0 when what was finished is clean, 1 when a real failure was already seen. */
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { const rep = finish(sig); process.exit(sig === 'SIGINT' ? 130 : rep && rep.problems ? 1 : 0); });
  const outOfTime = () => Date.now() >= ctx.hardEnd;

  for (const p of plan) {
    const r = p.region, rt0 = Date.now();
    /* 1. every tool of the region on the clean copy (each tool once per run; a rules test once per rules text) */
    const needs = [];
    for (const t of r.targets) for (const name of (t.tools || r.tools)) { const key = name + (TOOLS[name].emu ? ':' + t.file : ''); if (!needs.some(n => n.key === key) && !(t.optional && !existsSync(join(root, t.file)))) needs.push({ name, key, file: t.file }); }
    const bad = [];
    ctx.cleanNow = { region: r.name, bad };   // what a stop in the middle of the clean check must still report (R2-2)
    let cleanNoTime = false;
    /* A tool an earlier region already ran on the clean tree is not run again, but its verdict there still holds:
       red there is red here (review R1-1). */
    for (const n of needs) { const b = ctx.baseline.get(n.key); if (b && b.cleanOk === false) bad.push({ ...b.cleanResult, why: 'failed on the unmutated tree earlier in this run' }); }
    const q = needs.filter(n => !ctx.baseline.has(n.key));
    await Promise.all(workers.map(async w => { while (q.length) { const n = q.shift(); const c = await runTool(n.name, ctx, w, 'clean', n.file); if (c.verdict !== 'skipped') log(`  clean ${r.name}: ${c.tool} ${c.verdict === 'pass' ? 'passes' : c.verdict === 'caught' ? 'FAILS' : c.verdict} (${c.secs} s)`); if (c.verdict === 'no-time') { cleanNoTime = true; continue; } if (c.verdict !== 'pass' && c.verdict !== 'skipped') bad.push(c); if (c.verdict === 'start-failed') ctx.startFailures.push(`${c.tool}: ${c.why}`); } }));
    ctx.cleanNow = null;
    if (bad.length) { cleanFail.push({ region: r.name, bad }); ctx.regionSecs[r.name] = (Date.now() - rt0) / 1000; continue; }
    if (cleanNoTime) { ctx.timeOutRegions.push({ region: r.name, count: p.picked.length }); ctx.regionSecs[r.name] = (Date.now() - rt0) / 1000; continue; }
    /* 2. the mistakes, a few at a time */
    const queue = [...p.picked];
    let done = 0;
    const emuOnly = p.picked.length && p.picked.every(m => toolsFor(r, m).some(n => TOOLS[n].emu));
    const ws = emuOnly && ctx.emu ? workers.slice(0, Math.min(workers.length, 2)) : workers;
    await Promise.all(ws.map(async w => {
      while (queue.length) {
        /* Wait while the machine is busy, but never past the time budget and never more than 10 minutes in a row. */
        const waitFrom = Date.now();
        while (loadavg()[0] > maxLoad && !outOfTime() && Date.now() - waitFrom < 10 * 60000) await new Promise(res => setTimeout(res, 5000));
        if (!queue.length) break;   // another copy took the last one while this one waited for the load to fall
        /* Start a mistake only if its tools, at their clean times plus a fifth, fit in the time left; any tool still
           running at the hard end is stopped (runTool) and the mistake counted "skipped for time", never "caught". */
        const worst = toolsFor(r, queue[0]).filter(n => !(TOOLS[n].emu && !ctx.emu)).reduce((t, n) => t + (TOOLS[n].emu ? 2 : 1) * ((ctx.baseline.get(n + (TOOLS[n].emu ? ':' + queue[0].file : ''))?.secs) || 60), 0) * 1.2 * 1000;
        if (outOfTime() || Date.now() + worst > ctx.hardEnd) { notRunBudget += queue.length; queue.length = 0; break; }
        const m = queue.shift();
        const res = await runMistake(m, r, ctx, w, argv.includes('--all-tools'));
        outcomes.push({ m, res });
        done++;
        log(`  [${r.name} ${done}/${p.picked.length}] ${m.id} ${m.file}:${m.line} ${m.op}: ${res.caught ? 'caught by ' + res.caughtBy : res.noTime ? 'not finished (time budget)' : 'GOT THROUGH'} (${res.results.filter(x => x.verdict !== 'skipped').map(x => x.tool + ' ' + x.secs + 's').join(', ')})`);
        writeJson();
      }
    }));
    ctx.regionSecs[r.name] = (Date.now() - rt0) / 1000;
    log(`  region ${r.name} done in ${(ctx.regionSecs[r.name] / 60).toFixed(1)} min`);
    writeJson();
  }
  const rep = finish(null);
  return rep.problems ? 1 : 0;
}

const realOr = p => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && realOr(process.argv[1]) === realOr(fileURLToPath(import.meta.url))) {   // also when started through a link (R2-10)
  main().then(code => process.exit(code), e => { for (const c of live) killTree(c); console.error('plant-a-fault: the tool itself failed: ' + (e && e.stack || e)); process.exit(2); });
}
