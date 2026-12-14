/* tools/checks/tooling.mjs — the tools around the site: the Chrome wall, part sizes, review labels, twice-encoded
   text, the practice copy, plant a fault, the a11y ratchet's switch.
   Sections: 1fh, 1cv, 1dw, 1eq, 1ed, 1ea, 1gg.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteParts, SPLIT_NAMES } from '../site-src.mjs';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { reviewLabelReport } from '../review-labels.mjs';
import vm from 'node:vm';
import { ROOT, ok, warn, err, head, TALLY, maskComments, jsFunctionBody } from './lib.mjs';
/* ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   1fh. EVERY CHROME TOOL GOES THROUGH THE WALL (2026-11-26, tools/chrome-wall.mjs). A test page on 127.0.0.1 gets the
   CLASS Firebase project's settings; before the wall, ten tools' pages loaded the real SDK and four sent answered
   requests to firestore.googleapis.com.
   WHO LAUNCHES A BROWSER, read from the RAW text so nothing can hide it (comments included: the safe side): spawn of
   chrome / CHROME, process.env.CHROME, --remote-debugging-port, google-chrome, chromium.launch…(, puppeteer,
   playwright / playwright-core / @playwright/…, npx playwright, --headless; and any .mjs that names a .sh or .py
   under tools/ that starts Chrome. Such a .sh / .py is itself red: Chrome starts from a .mjs, through the wall.
   WHAT IT MUST DO, read from the code alone (wallCode() blanks comments, strings, template literals and regular
   expressions in place, so positions match the raw text, and import lines are dropped):
   - call browserSlot( and wallWatch( or wallPlaywright(;
   - pass WALL_FLAGS INTO each launch call (best effort, review R2-5): every spawn / execFile / exec call whose text
     names Chrome (chrome / CHROME as the program, --headless, --remote-debugging-port, --user-data-dir, playwright)
     and every .launch…( call must hold WALL_FLAGS, or a name assigned from an expression that holds it;
   - not import or reach the wall's QUIET list, statically or by a dynamic import(): a tool that adds to it quiets a
     host it should fail on.
   A HELPER: a tool with no launch call of its own that calls a name imported from another tools/ .mjs which itself
   launches Chrome and passes all of this is through the wall too (so a shared launcher is not a false red).
   Fails with the tool's path and what is missing. Pinned: at least 15 tools found.
   KNOWN LIMITS (stated, not fixed; review R3-2): the launch-call test follows WALL_FLAGS only when it is spread in
   the launch call itself or through ONE direct const/let/var whose value names it (a second name built from that
   one, const b = [...a], is not followed: a false red); and a .sh / .py under tools/ that names
   Chrome anywhere, a comment included, counts as a launcher. The fix for a tool author is to spread ...WALL_FLAGS
   in the launch call itself.
   ════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const WALL_LAUNCH_RE = /\bspawn(?:Sync)?\(\s*(?:chrome|CHROME)\b|process\.env\.CHROME\b|--remote-debugging-port|google-chrome|chromium\.launch\w*\(|puppeteer|['"](?:@playwright\/[-\w/]*|playwright[-\w/]*)['"]|npx\s+playwright|--headless/;
const WALL_SCRIPT_RE = /google-chrome|chromium|--headless|--remote-debugging-port|playwright|puppeteer|\bCHROME\b/;
/* Comments, strings, template literals and regular expressions replaced by spaces (newlines kept), quotes kept. */
function wallCode(src) {
  const out = src.split('');
  const blank = (i, j) => { for (let k = i; k < j; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0, last = '';
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? n : e; blank(i, j); i = j; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; blank(i, j); i = j; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; else if (c !== '`' && src[j] === '\n') break; j++; }
      blank(i + 1, j); i = j + 1; last = c; continue;
    }
    if (c === '/' && (!last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /\b(return|typeof|case|in|of)\s*$/.test(src.slice(Math.max(0, i - 8), i)))) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') { const x = src[j]; if (x === '\\') { j += 2; continue; } if (x === '[') cls = true; else if (x === ']') cls = false; else if (x === '/' && !cls) break; j++; }
      blank(i + 1, j); j++; while (j < n && /[a-z]/i.test(src[j])) j++; i = j; last = '/'; continue;
    }
    if (!/\s/.test(c)) last = c;
    i++;
  }
  return out.join('').replace(/^\s*import\s*\{[^}]*\}\s*from\s*['"]\s*['"]\s*;?/gm, m => m.replace(/[^\n]/g, ' ')).replace(/^\s*import\s+[^;\n]*;?/gm, m => m.replace(/[^\n]/g, ' '));
}
/* The (start, end) of the balanced (...) after position i in code. */
const wallParens = (code, i) => { let d = 0; for (let k = i; k < code.length; k++) { if (code[k] === '(') d++; else if (code[k] === ')' && --d === 0) return k + 1; } return code.length; };
function wallToolFiles(dir, rel = 'tools') {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = join(dir, e.name), r = rel + '/' + e.name;
    if (e.isDirectory()) out.push(...wallToolFiles(p, r));
    else if (/\.(mjs|sh|py)$/.test(e.name)) out.push({ p, r });
  }
  return out;
}
function wallUnwalled(root) {
  const files = wallToolFiles(join(root, 'tools'));
  const scripts = files.filter(f => /\.(sh|py)$/.test(f.r) && WALL_SCRIPT_RE.test(readFileSync(f.p, 'utf8')));
  const scriptNames = scripts.map(f => f.r.split('/').pop());
  const byRel = new Map(files.map(f => [f.r, f]));
  const memo = new Map();
  /* { launcher, lacks[], launches (own launch calls), exports (names it exports) } for one .mjs. */
  const judge = (r) => {
    if (memo.has(r)) return memo.get(r);
    const f = byRel.get(r), raw = readFileSync(f.p, 'utf8'), code = wallCode(raw), lacks = [];
    const res = { launcher: false, lacks, launches: 0, walled: false };
    memo.set(r, res);
    const runsScript = scriptNames.filter(nm => raw.includes(nm));
    res.launcher = WALL_LAUNCH_RE.test(raw) || runsScript.length > 0;
    if (!res.launcher) return res;
    for (const nm of runsScript) lacks.push(`it runs ${nm}, which starts Chrome outside the wall`);
    const flagNames = new Set(['WALL_FLAGS']);
    for (const m of code.matchAll(/\b(?:const|let|var)?\s*([A-Za-z_$][\w$]*)\s*=(?!=)([^;]*)/g)) if (/\bWALL_FLAGS\b/.test(m[2])) flagNames.add(m[1]);
    const holdsFlags = (span) => [...flagNames].some(nm => new RegExp('\\b' + nm.replace(/\$/g, '\\$') + '\\b').test(span));
    for (const m of code.matchAll(/\b(spawn|spawnSync|execFile|execFileSync|exec|execSync)\s*\(|\.(launch\w*)\s*\(/g)) {
      const open = m.index + m[0].length - 1, end = wallParens(code, open), rawSpan = raw.slice(m.index, end), span = code.slice(m.index, end);
      const chromeCall = m[2] ? true : /^\w+\s*\(\s*(?:chrome|CHROME|process\.env\.CHROME)\b/.test(span) || /--headless|--remote-debugging-port|--user-data-dir|playwright/.test(rawSpan);
      if (!chromeCall) continue;
      res.launches++;
      if (!holdsFlags(span)) lacks.push(`WALL_FLAGS in its launch call at line ${raw.slice(0, m.index).split('\n').length}`);
    }
    const quiets = /\bimport\s*\{[^}]*\bQUIET\b[^}]*\}\s*from\s*['"][^'"]*chrome-wall\.mjs['"]|\.QUIET\b/.test(raw)
      || (/\bimport\s*\(\s*['"`][^'"`]*chrome-wall\.mjs/.test(raw) && /\bQUIET\b/.test(code));
    if (quiets) lacks.push("to leave the wall's QUIET list alone (only tools/chrome-wall.mjs may touch it)");
    const ownUse = /\bbrowserSlot\s*\(/.test(code) && /\b(?:wallWatch|wallPlaywright)\s*\(/.test(code);
    if (res.launches === 0 && !ownUse && !runsScript.length && !quiets) {
      /* A helper route: names imported from another tools/ .mjs that launches Chrome and is walled, and called here. */
      for (const im of raw.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"](\.{1,2}\/[^'"]+\.mjs)['"]/g)) {
        const target = join(dirname(r), im[2]).replace(/\\/g, '/');
        if (target === 'tools/chrome-wall.mjs' || !byRel.has(target)) continue;
        const h = judge(target);
        const names = im[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean);
        if (h.walled && h.launches > 0 && names.some(nm => new RegExp('\\b' + nm + '\\s*\\(').test(code))) { res.walled = true; return res; }
      }
    }
    if (!/\bbrowserSlot\s*\(/.test(code)) lacks.push('browserSlot(');
    if (!/\b(?:wallWatch|wallPlaywright)\s*\(/.test(code)) lacks.push('wallWatch( or wallPlaywright(');
    if (!holdsFlags(code)) lacks.push('WALL_FLAGS');
    res.walled = !lacks.length;
    return res;
  };
  const launchers = [], missing = [];
  for (const f of scripts) { launchers.push(f.r); missing.push(`${f.r} (it starts Chrome from a ${f.r.split('.').pop()} script: start it from a .mjs that uses the wall)`); }
  for (const f of files) {
    if (!f.r.endsWith('.mjs') || f.r === 'tools/chrome-wall.mjs' || f.r === 'tools/checks.mjs' || f.r.startsWith('tools/checks/')) continue;
    const j = judge(f.r);
    if (!j.launcher) continue;
    launchers.push(f.r);
    if (!j.walled) missing.push(`${f.r} (needs: ${j.lacks.join('; ')})`);
  }
  return { launchers, missing };
}
function checkChromeWall() {
  head('1fh. Every tool that launches Chrome goes through tools/chrome-wall.mjs (the wall and the two-run lock)');
  const { launchers, missing } = wallUnwalled(ROOT);
  for (const r of missing) { err(`1fh: ${r} launches a browser but does not go through tools/chrome-wall.mjs as tools/smoke.mjs does. Known limit: 1fh follows WALL_FLAGS only when it is spread in the launch call or through one direct const, and a .sh/.py that names Chrome anywhere counts as a launcher; spread ...WALL_FLAGS in the launch call itself`); TALLY.problems++; }
  if (launchers.length < 15) { err(`1fh: found ${launchers.length} tools that launch a browser (pinned: at least 15): the matcher may have stopped finding them`); TALLY.problems++; }
  if (!missing.length && launchers.length >= 15) ok(`${launchers.length} of ${launchers.length} tools that launch a browser use tools/chrome-wall.mjs (WALL_FLAGS, the watch, browserSlot)`);
}
/* 1cv. The parts stay parts (2026-11-11). app.js, coach.js and teacher.js reached 17,900, 10,700 and 7,200 lines
   one reasonable addition at a time, and were cut into 29 files. Nothing but a number stops them growing back.
   A part over PART_SOFT lines prints a warning naming it (never a reason to stop a quick change: splitting a
   part is its own change at a quiet moment, CLAUDE.md "Where the code lives"); a part over PART_HARD lines
   fails the push. The hard limit fails only UPWARD: raising it needs Jonathan's word. The three whole files must not
   come back beside their parts (tools/site-src.mjs refuses that tree too; said here in the checks' own words). */
const PART_SOFT = 2000, PART_HARD = 2600;
function checkPartSizes() {
  head('1cv. The app, arcade and console parts stay small');
  let bad = 0; const sizes = [];
  for (const name of SPLIT_NAMES) {
    const parts = siteParts(name, ROOT);
    if (parts.length > 1 && existsSync(join(ROOT, name))) { err(`${name} is on disk again beside its ${parts.length} parts: delete it (the parts are the script)`); TALLY.problems++; bad++; }
    for (const f of parts) sizes.push([f, readFileSync(join(ROOT, f), 'utf8').split('\n').length - 1, parts.length > 1]);
  }
  // The arcade's load order that gamesStopMic / gamesHideStop rely on: they wait only for bcStop (found by its definition; coach-more.js today), so every part whose stop or state they read loads before it (review R1-4, 2026-11-16; coach-score.js, 2026-11-18: coachMicOff).
  { const c = siteParts('coach.js', ROOT), m = c.findIndex(f => /^function bcStop\(/m.test(readFileSync(join(ROOT, f), 'utf8'))); if (c.length > 1) for (const f of ['coach-score.js', 'coach-hub.js', 'coach-chords.js', 'coach-chordcards.js', 'coach-ear.js', 'coach-strum.js', 'coach-runner.js', 'coach-noterunner.js']) if (m < 0 || c.indexOf(f) < 0 || c.indexOf(f) > m) { err(`COACH_JS_PARTS (app/boot.js): ${f} must load before the part that defines bcStop (${m < 0 ? 'not found' : c[m]}): gamesStopMic and gamesHideStop wait only for bcStop`); TALLY.problems++; bad++; } }
  // A tree that is not cut (an old commit, a rolled-back site) has three whole files: nothing to hold to a size.
  const cut = sizes.filter(x => x[2]);
  for (const [f, n] of cut) if (n > PART_HARD) { err(`${f} is ${n} lines, over the limit of ${PART_HARD}: move one of its banner sections into a new part (CLAUDE.md, "Where the code lives": a new part file)`); TALLY.problems++; bad++; }
  const big = cut.filter(x => x[1] > PART_SOFT && x[1] <= PART_HARD).sort((x, y) => y[1] - x[1]);
  if (big.length) { warn(`1cv (soft rule): ${big.length} part${big.length === 1 ? ' is' : 's are'} over ${PART_SOFT} lines: ${big.map(x => `${x[0]} (${x[1]})`).join(', ')}. Not a reason to stop a change: mention it in the report. Splitting a part is its own change at a quiet moment (CLAUDE.md, "Where the code lives").`); TALLY.warnings++; }
  if (!bad) ok(cut.length ? `${cut.length} parts, none over ${PART_HARD} lines (largest ${cut.slice().sort((x, y) => y[1] - x[1])[0].join(' at ').replace(/ at true$/, '')} lines, median ${cut.map(x => x[1]).sort((x, y) => x - y)[cut.length >> 1]}); no whole app.js, coach.js or teacher.js beside them` : 'the three scripts are whole files in this tree: no part sizes to hold');
}

/* 1dw. REVIEW LABELS (2026-11-13; CLAUDE.md "Fast by default"). A WARNING, never a failure: on the commits not yet on
   origin/main (merge-base..HEAD), one change carrying both "Review: Fast" and "Review: Reviewed", or a Fast commit that
   changes a danger-zone file (firestore.rules, app/save.js, sw.js code). The reading is tools/review-labels.mjs; the
   fix is tools/review-trailer.mjs. Quiet on origin/main itself and in a clone with no origin/main. */
function checkReviewLabels() {
  head('1dw. Review labels on the commits not yet on origin/main (warning only)');
  const r = reviewLabelReport(ROOT);
  if (r.why) { ok(`1dw: nothing to read (${r.why})`); return; }
  for (const w of r.warnings) { warn(`1dw: ${w}`); TALLY.warnings++; }
  if (!r.warnings.length) ok(r.commits ? `1dw: ${r.commits} commit${r.commits === 1 ? '' : 's'} since origin/main (${r.fast} Fast, ${r.reviewed} Reviewed, ${r.commits - r.fast - r.reviewed} with neither): one label, no danger-zone file shipped Fast` : '1dw: no commits since origin/main');
}

/* 1ed. THE PRACTICE COPY (2026-11-14). The same files are served from a second
   address, https://guitar-class-practice.web.app (Firebase Hosting of the
   PRACTICE project), and talk to that project there. firebase-config.js
   decides, by the page's address, and that decision is the one thing that
   could send the class to the wrong database. So this check RUNS the file in a
   sandbox, once per address and per page around it, and reads what it chose:
   - the class settings, on every address but the practice copy's own, are
     exactly the pinned values (CLASS_PIN), and the practice settings exactly
     PRACTICE_PIN; the teacher email is the same on both;
   - exactly three forms get the practice settings: the two Hosting addresses
     and the practice site's preview channels (guitar-class-practice--<channel>
     -<8-character hash>.web.app); a page with no address at all (a tool's
     sandbox, a file) gets the class settings; look-alikes, an upper-case or a
     trailing-dot address, and any address that merely CONTAINS "practice" get
     the class settings (a loosened test fails here);
   - the choice depends on the HOSTNAME ALONE: each address is also run inside
     two hostile pages (a query, hash, path, port, host, origin, referrer,
     window.name and storage that all say "practice", or all say "class") and
     must choose the same; no script of the site assigns to firebaseConfig or
     its fields after its one definition, `const firebaseConfig =
     IS_PRACTICE_COPY ? {`;
   - the host test is written with exactly the two names and the pinned
     pattern (comments left out), and privacy.html (which loads no script file)
     repeats it under the same pins and is run on every address too: strip and
     title on the practice addresses only;
   - on a class address the strip code touches nothing on the page; on the
     practice address it adds its strip and its style;
   - the strip's list of bottom-fixed controls that ride up covers every one
     styles.css lifts above the offline bar ("OFFLINE BANNER");
   - .firebaserc names ONLY guitar-class-practice (a stray `firebase deploy`
     on this repo can then never reach the class project); never add a second
     project to it;
   - .github/workflows/practice.yml, PARSED (parseWorkflowYaml below, a subset
     reader for this repo's workflow files): triggers exactly push to main and
     ci-try/** plus a manual run with no inputs; permissions contents: read
     only; every job guarded to this repository; no action but checkout and
     setup-node; every firebase command line says --project
     guitar-class-practice literally; the rules are published only by steps
     gated to the live (main) deploy; the key reaches one step, which checks
     its project_id and only writes it to a file;
   - firebase.json names no other project, keeps its ignore list (the site's
     own files must stay published: none is matched) and the predeploy that
     stops a deploy typed on a Mac;
   - rules.yml and the emulator rules tools still use a demo- project. */
function parseWorkflowYaml(src) {
  /* A reader for the YAML this repo's workflow files use: block mappings and
     sequences by indentation, `- key: value` items, | and > block text, quoted
     and plain scalars, [a, 'b'] lists, # comments. It throws on anything else,
     so 1ed fails loudly rather than reading a file wrong. */
  const lines = src.replace(/\r/g, '').split('\n');
  let i = 0;
  const blank = l => /^\s*(#.*)?$/.test(l);
  const ind = l => l.match(/^ */)[0].length;
  const uncomment = s => {
    let q = null;
    for (let k = 0; k < s.length; k++) {
      const c = s[k];
      if (q) { if (c === q) { if (q === "'" && s[k + 1] === "'") { k++; continue; } q = null; } else if (c === '\\' && q === '"') k++; continue; }
      if ((c === '"' || c === "'") && (k === 0 || /[\s[,:]/.test(s[k - 1]))) q = c;
      else if (c === '#' && (k === 0 || /\s/.test(s[k - 1]))) return s.slice(0, k).trimEnd();
    }
    return s.trimEnd();
  };
  const splitFlow = s => { const out = []; let q = null, cur = ''; for (const c of s) { if (q) { cur += c; if (c === q) q = null; continue; } if (c === '"' || c === "'") { q = c; cur += c; continue; } if (c === ',') { out.push(cur); cur = ''; continue; } cur += c; } if (cur.trim()) out.push(cur); return out; };
  const scalar = s => {
    s = s.trim();
    if (s === '' || s === '~' || s === 'null') return null;
    if (s[0] === "'") { if (!/'$/.test(s)) throw new Error(`unclosed quote at line ${i}`); return s.slice(1, -1).replace(/''/g, "'"); }
    if (s[0] === '"') return JSON.parse(s);
    if (s[0] === '[') { if (!/]$/.test(s)) throw new Error(`unclosed [ at line ${i}`); return splitFlow(s.slice(1, -1)).map(scalar); }
    if (s[0] === '{' || s[0] === '&' || s[0] === '*' || s[0] === '!') throw new Error(`unsupported YAML "${s.slice(0, 20)}" at line ${i}`);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
    if (/:\s|\s#/.test(s)) throw new Error(`a plain value holds ": " or " #" at line ${i} (GitHub would not read it either)`);
    return s;
  };
  const text = (n, style) => {
    const body = [];
    while (i < lines.length && (lines[i].trim() === '' || ind(lines[i]) > n)) body.push(lines[i++]);
    while (body.length && body[body.length - 1].trim() === '') body.pop();
    const cut = Math.min(...body.filter(l => l.trim()).map(ind));
    const rows = body.map(l => l.slice(cut));
    return style === '>' ? rows.join(' ') : rows.join('\n') + '\n';
  };
  const skip = () => { while (i < lines.length && blank(lines[i])) i++; };
  const value = (rest, n) => {
    const r = (rest || '').trim();
    if (/^[|>][-+]?$/.test(r)) return text(n, r[0]);
    if (r !== '') return scalar(r);
    skip();
    if (i >= lines.length) return null;
    const k = ind(lines[i]);
    if (k > n) return node(k);
    if (k === n && /^\s*-(\s|$)/.test(lines[i])) return seq(k);
    return null;
  };
  const KEY = /^(\s*)((?:'[^']*'|"[^"]*"|[^\s'"#:][^:]*?))\s*:(?:\s+(.*)|\s*)$/;
  const map = n => {
    const o = {};
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const l = lines[i], k = ind(l);
      if (k < n) break;
      if (k > n || /^\s*-(\s|$)/.test(l)) throw new Error(`unexpected indentation at line ${i + 1}`);
      const m = KEY.exec(uncomment(l));
      if (!m) throw new Error(`not a "key: value" line at line ${i + 1}: ${l.trim().slice(0, 40)}`);
      const key = String(scalar(m[2]));
      if (Object.prototype.hasOwnProperty.call(o, key)) throw new Error(`the key "${key}" appears twice (line ${i + 1})`);
      i++;
      o[key] = value(m[3], n);
    }
    return o;
  };
  const seq = n => {
    const a = [];
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const l = lines[i], k = ind(l);
      if (k < n || !/^\s*-(\s|$)/.test(l)) { if (k > n) throw new Error(`unexpected indentation at line ${i + 1}`); break; }
      if (k > n) throw new Error(`unexpected indentation at line ${i + 1}`);
      const rest = uncomment(l).replace(/^\s*-\s?/, '');
      if (rest.trim() === '') { i++; a.push(value('', n)); continue; }
      if (KEY.test(' '.repeat(n + 2) + rest)) { lines[i] = ' '.repeat(n + 2) + rest; a.push(map(n + 2)); continue; }
      i++; a.push(scalar(rest));
    }
    return a;
  };
  const node = n => (/^\s*-(\s|$)/.test(lines[i]) ? seq(n) : map(n));
  skip();
  const out = i < lines.length ? node(ind(lines[i])) : {};
  skip();
  if (i < lines.length) throw new Error(`could not read past line ${i + 1}`);
  return out;
}
/* 1eq. Twice-encoded text (W20). On 2026-11-16 a `perl` edit read UTF-8 as Latin-1 and "Está" shipped garbled on the
   Spanish privacy page for two hours; the pin recorded the garbled text. The patterns are the byte signatures of UTF-8
   read as Latin-1 / CP1252 (a letter-pair garble, a single garbled punctuation mark, an emoji) and of a Latin-1 file read
   as UTF-8 (U+FFFD), written as \u escapes so this file never trips on itself. No allowlist: a real string that trips
   it is reported and fixed or discussed, never listed. Reads what the site serves: every .html, .js and .css, every .svg
   (img/, icon.svg), manifest.json (the only served .json; firebase.json and firestore.indexes.json are tool config, not
   referenced by the site) and any .webmanifest, in the repo minus tools, .git, .github, .githooks, .claude and
   node_modules, plus CHANGELOG.md and docs/changelog-archive.md. MIN_FILES is a floor (the walk broke if it drops); each of MUST_DIRS must also give at
   least one file, so skipping a whole directory goes red. */
function checkTwiceEncoded(root = ROOT, label = '') {
  head('1eq. Twice-encoded text (UTF-8 read as Latin-1) in what the site serves' + label);
  const MIN_FILES = 133;
  const MUST_DIRS = ['', 'app', 'tabs', 'vendor', 'img'];   // '' = the site root
  const SKIP = new Set(['.git', '.github', '.githooks', '.claude', 'node_modules', 'tools']);
  const CP = '\u20AC\u201A\u0192\u201E\u2026\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u017D\u2018\u2019\u201C\u201D\u2022\u2013\u2014\u02DC\u2122\u0161\u203A\u0153\u017E\u0178';
  const RES = [
    [/\u00C3[\u0080-\u00BF]/, 'A-tilde before a U+0080-U+00BF character'],
    [new RegExp('\\u00C3[' + CP + ']'), 'A-tilde before a CP1252 character (an accented capital garbled)'],
    [/\u00E2\u20AC/, 'a-circumflex + euro sign'],
    [/\u00E2[\u0080-\u00BF]/, 'a-circumflex before a U+0080-U+00BF character (Latin-1 punctuation garbled)'],
    [/\u00F0\u0178/, 'eth + Y-diaeresis (an emoji garbled)'],
    [/\u00C2[\u0020\u00A0-\u00BF!-\u002F:-\u0040\u005B-\u0060{-~]/, 'A-circumflex before a space or punctuation'],
    [/\uFFFD/, 'U+FFFD replacement character (a Latin-1 file read as UTF-8)'],
  ];
  let n = 0, bad = 0;
  const byDir = {};
  const served = (name, p) => /\.(html|js|css|svg|webmanifest)$/.test(name) || p === 'CHANGELOG.md' || p === 'docs/changelog-archive.md' || p === 'manifest.json';
  const walk = d => {
    for (const e of readdirSync(join(root, d), { withFileTypes: true })) {
      const p = d ? d + '/' + e.name : e.name;
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); continue; }
      if (!served(e.name, p)) continue;
      n++;
      const top = p.includes('/') ? p.split('/')[0] : '';
      byDir[top] = (byDir[top] || 0) + 1;
      const t = readFileSync(join(root, p), 'utf8');
      for (const [re, what] of RES) {
        const m = re.exec(t);
        if (m) { err(`1eq: ${p} line ${t.slice(0, m.index).split('\n').length} has ${what}: "${t.slice(Math.max(0, m.index - 15), m.index + 15).replace(/\s+/g, ' ')}" (fix the text, never allowlist)`); TALLY.problems++; bad++; break; }
      }
    }
  };
  walk('');
  if (n < MIN_FILES) { err(`1eq: read only ${n} files, fewer than ${MIN_FILES}: the walk is broken`); TALLY.problems++; bad++; }
  for (const d of MUST_DIRS) if (!byDir[d]) { err(`1eq: no file read from ${d ? d + '/' : 'the site root'}: the walk skipped a whole directory`); TALLY.problems++; bad++; }
  if (!bad) ok(`1eq: read ${n} files (${MUST_DIRS.map(d => (d || 'root') + ' ' + byDir[d]).join(', ')}), none twice-encoded`);
  return bad;
}

function checkPracticeCopy() {
  head('1ed. The practice copy: which Firebase project each address talks to');
  let bad = 0;
  const flag = m => { err(`1ed: ${m}`); TALLY.problems++; bad++; };
  const CLASS_PIN = {
    apiKey: 'AIzaSyB2QKByMeNpV_CaCgvf-oS9HuBDF29dfzU',
    authDomain: 'guitar-class-2fd21.firebaseapp.com',
    projectId: 'guitar-class-2fd21',
    storageBucket: 'guitar-class-2fd21.firebasestorage.app',
    messagingSenderId: '182670968497',
    appId: '1:182670968497:web:6e2596b9a0262e70e4c490',
    measurementId: 'G-M0QVQKTH3C',
  };
  const PRACTICE_PIN = {
    apiKey: 'AIzaSyDTqXYfN6PUnAeN1y-_KeGJ767VAv4fRy4',
    authDomain: 'guitar-class-practice.firebaseapp.com',
    projectId: 'guitar-class-practice',
    storageBucket: 'guitar-class-practice.firebasestorage.app',
    messagingSenderId: '279579135228',
    appId: '1:279579135228:web:7e82eb05d68f65b97a1b79',
  };
  const PRACTICE = 'guitar-class-practice', CLASS = 'guitar-class-2fd21';
  const PREVIEW_RE_SRC = '^guitar-class-practice--[a-z0-9-]+-[a-z0-9]{8}\\.web\\.app$';
  // [hostname (null = no location at all), the project it must choose]
  const HOSTS = [
    ['jhoffmanteacher.github.io', CLASS],
    ['localhost', CLASS],
    ['127.0.0.1', CLASS],
    ['[::1]', CLASS],
    ['', CLASS],
    [null, CLASS],
    ['guitar-class-2fd21.web.app', CLASS],
    ['guitar-class-2fd21.firebaseapp.com', CLASS],
    ['guitar-class-practice.web.app', PRACTICE],
    ['guitar-class-practice.firebaseapp.com', PRACTICE],
    ['guitar-class-practice--try-banner-a1b2c3d4.web.app', PRACTICE],
    ['guitar-class-practice--x-0z9y8x7w.web.app', PRACTICE],
    ['guitar-class-practice.web.app.evil.example', CLASS],
    ['xguitar-class-practice.web.app', CLASS],
    ['guitar-class-practice--x.web.app.evil.example', CLASS],
    ['guitar-class-practice--x-a1b2c3d4.web.app.evil.example', CLASS],
    ['guitar-class-practice--x-a1b2c3d4.firebaseapp.com', CLASS],
    ['guitar-class-practice--x-a1b2c3d.web.app', CLASS],
    ['guitar-class-practice-x-a1b2c3d4.web.app', CLASS],
    ['GUITAR-CLASS-PRACTICE.WEB.APP', CLASS],
    ['guitar-class-practice.web.app.', CLASS],
    ['practice.example', CLASS],
    ['guitar-class-practice.example', CLASS],
    ['my-guitar-class-practice.web.app', CLASS],
    ['guitar-class-practice.web.app.github.io', CLASS],
  ];
  /* The page around the address. 'plain' is what a browser would give; the two hostile pages make every OTHER
     signal say one project, so a chooser that reads anything but the hostname picks differently in one of them. */
  const PAGES = {
    plain: h => ({ search: '', hash: '', port: '', pathname: '/', host: h || '', origin: h ? 'https://' + h : 'null', referrer: '', name: '', store: null }),
    practiceSays: () => ({ search: '?practice=1&project=guitar-class-practice&h=guitar-class-practice.web.app', hash: '#guitar-class-practice.web.app',
      port: '5000', pathname: '/guitar-class-practice.web.app/practice/', host: 'guitar-class-practice.web.app', origin: 'https://guitar-class-practice.web.app',
      referrer: 'https://guitar-class-practice.web.app/', name: 'practice', store: 'practice' }),
    classSays: () => ({ search: '?practice=0&project=guitar-class-2fd21', hash: '#class', port: '443', pathname: '/guitar-class/', host: 'jhoffmanteacher.github.io',
      origin: 'https://jhoffmanteacher.github.io', referrer: 'https://jhoffmanteacher.github.io/guitar-class/', name: 'class', store: 'class' }),
  };
  let src = '', privacy = '';
  try { src = readFileSync(join(ROOT, 'firebase-config.js'), 'utf8'); } catch { flag('cannot read firebase-config.js'); return; }
  try { privacy = readFileSync(join(ROOT, 'privacy.html'), 'utf8'); } catch { /* privacy.html absent: its part is skipped below */ }
  const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());
  const fakeDoc = (referrer) => {
    const made = [];
    const el = tag => ({ tag, style: { setProperty() {} }, classList: { add() {} }, setAttribute() {}, appendChild() {}, offsetHeight: 32 });
    const doc = {
      made, title: 'Guitar Class', referrer, cookie: '',
      documentElement: Object.assign(el('html'), { classList: { add: c => made.push('class:' + c) } }),
      createElement: t => { made.push(t); return el(t); },
      getElementById: () => ({}), querySelector: () => null, addEventListener() {},
    };
    doc.head = Object.assign(el('head'), { appendChild: () => made.push('head+') });
    doc.body = Object.assign(el('body'), { appendChild: () => made.push('body+') });
    return doc;
  };
  const runAt = (code, host, page, tail) => {
    const p = PAGES[page](host);
    const doc = fakeDoc(p.referrer);
    const storage = { getItem: () => p.store, setItem() {}, removeItem() {}, key: () => p.store, length: p.store ? 1 : 0 };
    const c = { document: doc, localStorage: storage, sessionStorage: storage, name: p.name, navigator: { userAgent: p.store || '' } };
    c.window = c; c.self = c; c.top = c; c.parent = c;
    if (host !== null) c.location = { hostname: host, host: p.host, port: p.port, search: p.search, hash: p.hash, pathname: p.pathname, origin: p.origin,
      href: (p.origin === 'null' ? 'file://' : p.origin) + p.pathname + p.search + p.hash, protocol: 'https:' };
    vm.runInNewContext(code + '\n;' + tail, c, { filename: 'firebase-config.js', timeout: 2000 });
    return { ...c.__out, made: doc.made, title: doc.title };
  };
  let practiceN = 0, classN = 0, runs = 0;
  const te = new Set();
  for (const [host, want] of HOSTS) {
    const label = host === null ? '(no location)' : JSON.stringify(host);
    for (const page of Object.keys(PAGES)) {
      let r;
      try { r = runAt(src, host, page, 'globalThis.__out = { cfg: JSON.parse(JSON.stringify(firebaseConfig)), te: TEACHER_EMAIL, p: IS_PRACTICE_COPY };'); runs++; }
      catch (e) { flag(`firebase-config.js threw on ${label} (${page} page): ${e.message}`); continue; }
      const got = r.cfg && r.cfg.projectId;
      te.add(r.te);
      const where = page === 'plain' ? label : `${label} inside a page whose ${page === 'practiceSays' ? 'query, port, referrer, name and storage say "practice"' : 'query, port, referrer, name and storage say "class"'}`;
      if (got !== want) { flag(`on ${where} the page talks to ${got}, it must be ${want}: the choice must depend on the hostname alone${want === CLASS ? ' (only the practice copy\'s own three address forms may choose the practice project)' : ''}`); continue; }
      if (want === CLASS) {
        if (page === 'plain') classN++;
        if (!same(r.cfg, CLASS_PIN)) flag(`on ${where} the class settings are not exactly the pinned values (CLASS_PIN): ${JSON.stringify(r.cfg)}`);
        if (r.p !== false) flag(`on ${where} IS_PRACTICE_COPY is ${r.p}, must be false`);
        if (r.made.length || r.title !== 'Guitar Class') flag(`on ${where} firebase-config.js changed the page (${r.made.join(', ') || 'title ' + r.title}): on a class address it must touch nothing`);
      } else {
        if (page === 'plain') practiceN++;
        if (!same(r.cfg, PRACTICE_PIN)) flag(`on ${where} the practice settings are not exactly the pinned values (PRACTICE_PIN): ${JSON.stringify(r.cfg)}`);
        if (r.p !== true) flag(`on ${where} IS_PRACTICE_COPY is ${r.p}, must be true`);
        if (!r.made.includes('div') || !r.made.includes('style') || !r.made.includes('class:practice-on') || !/^\[practice\] /.test(r.title)) flag(`on ${where} the practice strip, its style, html.practice-on or the "[practice] " title is missing (${r.made.join(', ')}; title ${r.title})`);
      }
    }
  }
  if (te.size !== 1 || !te.has('jhoffman@seq.org')) flag(`TEACHER_EMAIL differs between addresses or moved: ${[...te].join(', ')}`);
  // The host test as written (comments left out): exactly the two names and the pinned preview pattern.
  const hostTest = (text, decl) => {
    const at = text.indexOf(decl);
    if (at < 0) return null;
    const open = text.indexOf('{', at);
    if (open < 0) return null;
    const masked = maskComments(text);
    let depth = 0, k = open;
    for (; k < masked.length; k++) { const ch = masked[k]; if (ch === '{') depth++; else if (ch === '}' && --depth === 0) break; }
    return k < masked.length ? masked.slice(open + 1, k) : null;
  };
  const pinHostTest = (body, where) => {
    const names = [...body.replace(/\/\^[^\n]*\$\//g, '').matchAll(/'([^']*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2]).filter(s => /\./.test(s));
    const want = ['guitar-class-practice.web.app', 'guitar-class-practice.firebaseapp.com'];
    if (names.length !== 2 || want.some(w => !names.includes(w))) flag(`${where}: the host test names ${JSON.stringify(names)}, it must name exactly ${JSON.stringify(want)}`);
    const res = [...body.matchAll(/\/(\^[^\n/]*(?:\\\/[^\n/]*)*\$)\//g)].map(m => m[1]);
    if (res.length !== 1 || res[0] !== PREVIEW_RE_SRC) flag(`${where}: the preview-channel pattern is ${JSON.stringify(res)}, it must be exactly /${PREVIEW_RE_SRC}/`);
    if (/\.(?:includes|indexOf|lastIndexOf|endsWith|startsWith|search|match|toLowerCase|toUpperCase)\s*\(|\/[gimsuy]*i[gimsuy]*\.test|\blocation\.(?!hostname\b)\w+|\bdocument\b|\bwindow\b|Storage\b|\bname\b/.test(body)) flag(`${where}: the host test reads more than location.hostname or tests it loosely (includes/indexOf/endsWith/startsWith/search/match, case-insensitive, another location field, document, window, storage): exact names and the anchored pattern only`);
  };
  const body = hostTest(src, 'const IS_PRACTICE_COPY = (function');
  if (!body) flag('firebase-config.js has no `const IS_PRACTICE_COPY = (function () { … })`: the host test moved (update 1ed)');
  else pinHostTest(body, 'firebase-config.js');
  const pBlock = privacy && (/<script data-practice-copy>([\s\S]*?)<\/script>/.exec(privacy) || [])[1];
  if (pBlock) {
    const pBody = hostTest(pBlock, 'var IS_PRACTICE_COPY = (function');
    if (!pBody) flag('privacy.html lost its practice-copy host test (`var IS_PRACTICE_COPY = (function () { … })`): the page would look like the real site on the practice copy');
    else pinHostTest(pBody, 'privacy.html');
  }
  // firebaseConfig is defined once and never written to afterwards, in any script of the site.
  {
    const decl = [...src.matchAll(/\bconst firebaseConfig = IS_PRACTICE_COPY \? \{/g)].length;
    if (decl !== 1) flag(`firebase-config.js must define the settings once, as \`const firebaseConfig = IS_PRACTICE_COPY ? {\` (found ${decl})`);
    const files = [];
    const SKIP = new Set(['.git', '.claude', '.github', 'tools', 'node_modules', 'audio', 'docs', 'Claude outputs', 'Relevant reference docs', 'img', 'fonts', 'sheets']);
    const walk = d => { let names = []; try { names = readdirSync(join(ROOT, d), { withFileTypes: true }); } catch { }
      for (const e of names) { const rel = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(rel); } else if (/\.(js|html)$/.test(e.name)) files.push(rel); } };
    walk('');
    const WRITE = /\bfirebaseConfig\s*(?:\??\.\s*[\w$]+|\[[^\]]*\])*\s*(?:\*\*|<<|>>>?|&&|\|\||\?\?|[-+*/%&|^])?=(?!=)|\b(?:Object\.(?:assign|defineProperty|defineProperties|setPrototypeOf)|Reflect\.(?:set|defineProperty|deleteProperty))\s*\(\s*firebaseConfig\b|\bdelete\s+firebaseConfig\b|\b(?:var|let|const)\s+firebaseConfig\b|\bfunction\s+firebaseConfig\b|\bfirebaseConfig\s*(?:\.\s*[\w$]+)+\s*(?:\+\+|--)|(?:\+\+|--)\s*firebaseConfig\b/g;
    const hits = [];
    for (const f of files) {
      let t; try { t = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
      if (!/firebaseConfig/.test(t)) continue;
      const code = f.endsWith('.html') ? [...t.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => maskComments(m[1])).join('\n') : maskComments(t);
      for (const m of code.matchAll(WRITE)) hits.push(`${f}: ${m[0].trim()}`);
    }
    const allowed = hits.filter(h => h === 'firebase-config.js: const firebaseConfig');
    if (hits.length !== 1 || allowed.length !== 1) flag(`firebaseConfig is written ${hits.length} times in the site's ${files.length} scripts and pages (${hits.join('; ')}): only its one definition in firebase-config.js may set it`);
    else ok(`firebaseConfig set once in ${files.length} site scripts and pages (firebase-config.js), never written to after`);
  }
  // privacy.html, run: strip and title on the practice addresses only (it has no project to choose).
  if (privacy) {
    const block = (/<script data-practice-copy>([\s\S]*?)<\/script>/.exec(privacy) || [])[1];
    if (!block) flag('privacy.html has no <script data-practice-copy> block');
    else {
      let wrong = 0;
      for (const [host, want] of HOSTS) for (const page of Object.keys(PAGES)) {
        let r;
        try { r = runAt(block, host, page, 'globalThis.__out = {};'); runs++; } catch (e) { flag(`privacy.html's practice-copy block threw on ${JSON.stringify(host)}: ${e.message}`); wrong++; continue; }
        const shown = r.made.includes('div') && /^\[practice\] /.test(r.title);
        if (shown !== (want === PRACTICE) || (want === CLASS && (r.made.length || r.title !== 'Guitar Class'))) { wrong++; if (wrong <= 3) flag(`privacy.html on ${JSON.stringify(host)} (${page} page) ${shown ? 'shows' : 'does not show'} the practice strip and title; it must ${want === PRACTICE ? '' : 'not '}(and touch nothing on a class address)`); }
      }
      const t1 = (/bar\.textContent = '([^']+)'/.exec(src) || [])[1], t2 = (/bar\.textContent = '([^']+)'/.exec(block) || [])[1];
      if (!t1 || t1 !== t2) flag(`the strip's words differ: firebase-config.js "${t1}", privacy.html "${t2}"`);
    }
  }
  // The strip's ride-up list covers every control styles.css lifts above the offline bar.
  try {
    const css = readFileSync(join(ROOT, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
    const lifted = [];
    for (const m of css.matchAll(/([^{}]*)\{\s*translate\s*:/g)) {
      const sels = m[1].split(',').map(s => s.replace(/\s+/g, ' ').trim()).filter(s => /^html\.offline-on\s/.test(s));
      for (const s of sels) lifted.push(s.replace(/^html\.offline-on\s+/, ''));
    }
    const ride = ((src.match(/var PC_RIDE_UP = \[([^\]]*)\]/) || [])[1] || '').match(/'[^']+'/g)?.map(s => s.slice(1, -1)) || [];
    if (!lifted.length) flag('styles.css has no `html.offline-on … { translate: … }` rule to compare the practice strip with (update 1ed)');
    if (!ride.length) flag('firebase-config.js has no `var PC_RIDE_UP = [ … ]` (update 1ed)');
    const miss = lifted.filter(s => !ride.includes(s));
    if (miss.length) flag(`styles.css lifts ${miss.join(', ')} above the offline bar, the practice strip's PC_RIDE_UP (firebase-config.js) does not: the strip would cover ${miss.length === 1 ? 'it' : 'them'}`);
  } catch (e) { flag(`cannot compare the ride-up lists: ${e.message}`); }
  // .firebaserc: the practice project only.
  try {
    const rc = JSON.parse(readFileSync(join(ROOT, '.firebaserc'), 'utf8'));
    if (JSON.stringify(rc) !== JSON.stringify({ projects: { default: PRACTICE } })) flag(`.firebaserc is ${JSON.stringify(rc)}: it must be exactly {"projects":{"default":"${PRACTICE}"}} (never add a second project)`);
  } catch (e) { flag(`.firebaserc missing or not JSON (${e.message}): without it a stray \`firebase deploy\` asks for a project`); }
  // practice.yml, parsed.
  let yml = '', wf = null;
  try { yml = readFileSync(join(ROOT, '.github/workflows/practice.yml'), 'utf8'); } catch { flag('.github/workflows/practice.yml is missing'); }
  if (yml) { try { wf = parseWorkflowYaml(yml); } catch (e) { flag(`practice.yml cannot be read: ${e.message}`); } }
  let fbCmds = 0, stepsN = 0;
  if (wf) {
    const J = JSON.stringify;
    const on = wf.on;
    if (!on || typeof on !== 'object' || J(Object.keys(on).sort()) !== J(['push', 'workflow_dispatch'])) flag(`practice.yml runs on ${J(on && Object.keys(on))}: it must run on exactly push and workflow_dispatch (no pull_request*, workflow_run, schedule…)`);
    else {
      if (J(on.push) !== J({ branches: ['main', 'ci-try/**'] })) flag(`practice.yml's push trigger is ${J(on.push)}: it must be exactly branches [main, 'ci-try/**']`);
      if (on.workflow_dispatch !== null) flag(`practice.yml's manual run takes ${J(on.workflow_dispatch)}: no inputs (a project must never come from one)`);
    }
    if (J(wf.permissions) !== J({ contents: 'read' })) flag(`practice.yml's permissions are ${J(wf.permissions)}: contents: read is all it needs`);
    const jobs = wf.jobs && typeof wf.jobs === 'object' ? Object.entries(wf.jobs) : [];
    if (!jobs.length) flag('practice.yml has no jobs: this check went blind');
    const steps = [];
    for (const [name, job] of jobs) {
      if (!job || job.if !== "github.repository == 'jhoffmanteacher/guitar-class'") flag(`practice.yml job ${name}: its if must be exactly github.repository == 'jhoffmanteacher/guitar-class' (never on a fork; found ${J(job && job.if)})`);
      if (job && job.permissions !== undefined) flag(`practice.yml job ${name} sets its own permissions (${J(job.permissions)}): only the file's contents: read`);
      for (const [k, v] of Object.entries((job && job.env) || {})) {
        if (/^(GCLOUD_PROJECT|FIREBASE_PROJECT|CLOUDSDK_CORE_PROJECT|GOOGLE_CLOUD_PROJECT|GOOGLE_APPLICATION_CREDENTIALS)$/.test(k)) flag(`practice.yml job ${name} sets ${k} in its env`);
        if (/secrets\./.test(String(v)) && !(k === 'HAS_KEY' && v === "${{ secrets.FIREBASE_PRACTICE_SA != '' }}")) flag(`practice.yml job ${name}: env ${k} reads a secret (${v}); only HAS_KEY may, as \${{ secrets.FIREBASE_PRACTICE_SA != '' }}`);
      }
      for (const s of (job && job.steps) || []) steps.push(s);
    }
    stepsN = steps.length;
    const kindStep = steps.find(s => s.id === 'kind');
    const job0 = jobs.length ? jobs[0][1] : {};
    if (!kindStep || !/^ *if \[ "\$REF" = "refs\/heads\/main" \]; then\n +echo "kind=live" >> "\$GITHUB_OUTPUT"$/m.test(kindStep.run || '') || ((kindStep.run || '').match(/kind=live/g) || []).length !== 1 || (job0.env || {}).REF !== '${{ github.ref }}') flag('practice.yml: "kind=live" must be set in exactly one place, right under `if [ "$REF" = "refs/heads/main" ]; then`, with REF = ${{ github.ref }} (the live deploy and the rules are for main only)');
    const keySteps = steps.filter(s => Object.values(s.env || {}).some(v => /secrets\./.test(String(v))));
    if (keySteps.length !== 1 || J(keySteps[0].env) !== J({ SA: '${{ secrets.FIREBASE_PRACTICE_SA }}' })) flag(`practice.yml: the key must reach exactly one step, as env SA: \${{ secrets.FIREBASE_PRACTICE_SA }} (found ${keySteps.length})`);
    else {
      const kr = keySteps[0].run || '';
      if (!kr.includes(`printf '%s' "$SA" > "$RUNNER_TEMP/practice-sa.json"`) || (kr.match(/\$\{?SA\b/g) || []).length !== 1) flag('practice.yml: the key step may use $SA once, only to write it to "$RUNNER_TEMP/practice-sa.json" (never echo, encode or send it)');
      if (!kr.includes('if(k.project_id!=="guitar-class-practice"){') || !/process\.exit\(1\)/.test(kr)) flag('practice.yml: the key step lost its project_id test (a key of another project must stop the run before anything is published)');
      if (!/umask 077/.test(kr)) flag('practice.yml: the key step lost `umask 077`');
    }
    const nonStr = steps.filter(s => s.run !== undefined && typeof s.run !== 'string');
    if (nonStr.length) flag(`practice.yml: ${nonStr.length} step(s) with a run that is not text`);
    for (const s of steps) {
      if (s.uses !== undefined && !/^actions\/(checkout|setup-node)@[0-9a-f]{40}$/.test(s.uses)) flag(`practice.yml uses ${s.uses}: only actions/checkout and actions/setup-node, pinned to a full SHA (no third-party deploy action gets the key)`);
      if (/GOOGLE_APPLICATION_CREDENTIALS|GCLOUD_PROJECT|FIREBASE_PROJECT|CLOUDSDK_CORE_PROJECT|GOOGLE_CLOUD_PROJECT/.test(J(s.env || {}))) flag(`practice.yml step "${s.name || s.uses}" sets a credential or project through env`);
      const run = typeof s.run === 'string' ? s.run : '';
      if (/GOOGLE_APPLICATION_CREDENTIALS/.test(run) && s !== keySteps[0]) flag(`practice.yml step "${s.name}" points GOOGLE_APPLICATION_CREDENTIALS somewhere: only the key step may`);
      const cmdLines = run.split('\n').map(l => l.trim()).filter(l => l && !/^(#|echo\b|printf\b)/.test(l));
      for (const l of cmdLines) {
        const fb = /(?:^|[\s;&|(`])(?:npx\s+(?:--\S+\s+)*)?(?:firebase|firebase-tools(?:@\S+)?|gcloud)\s+(?:deploy|hosting:|firestore:|use|target|apps:|projects:|database:|functions:|auth:|init|login)/.test(l);
        const projects = [...l.matchAll(/(?:--project|(?<![\w-])-P)(?:[=\s]+)("[^"]*"|'[^']*'|\S+)/g)].map(m => m[1].replace(/^["']|["']$/g, ''));
        if (fb) {
          fbCmds++;
          if (!projects.length) flag(`practice.yml step "${s.name}": a firebase command without --project ${PRACTICE}: "${l}"`);
        }
        for (const p of projects) if (p !== PRACTICE) flag(`practice.yml step "${s.name}": "${l}" deploys to ${p}: the project must be written literally as ${PRACTICE}`);
        if (/firestore:rules|firestore\b(?!\.)/.test(l) && fb && !/steps\.kind\.outputs\.kind == 'live'/.test(String(s.if || ''))) flag(`practice.yml step "${s.name}" publishes rules without the live (main only) gate in its if: ${J(s.if)}`);
        if (/\bdeploy\b/.test(l) && fb && /\bfirestore\b|--only\s+(?!hosting\b)/.test(l) && !/--only (firestore:rules|hosting)\b/.test(l)) flag(`practice.yml step "${s.name}": "${l}" deploys more than hosting or the rules`);
        if (fb && /--only\s+hosting\b/.test(l) && !/steps\.kind\.outputs\.kind == 'live'/.test(String(s.if || ''))) flag(`practice.yml step "${s.name}" publishes the live site without the live (main only) gate`);
      }
      // The rules go out through the Admin SDK since 2026-11-19 (the CLI's Service Usage pre-check was refused): the
      // same guards as a firebase command: the project written literally, nothing else named, main only.
      if (/require\(\s*["'`]firebase-admin|from\s+["'`]firebase-admin|securityRules\(|initializeApp\(/.test(run)) {
        fbCmds++;
        const pids = [...run.matchAll(/projectId\s*:\s*("[^"]*"|'[^']*'|[^\s,}]+)/g)].map(m => m[1].replace(/^["']|["']$/g, ''));
        if (!pids.length || pids.some(p => p !== PRACTICE)) flag(`practice.yml step "${s.name}": the Admin SDK call must name projectId "${PRACTICE}" literally and nothing else (found ${J(pids)})`);
        if ((run.match(/initializeApp\(/g) || []).length !== 1 || !/securityRules\(\)\.releaseFirestoreRulesetFromSource\(/.test(run) || /\.(firestore|auth|database|storage|messaging)\(\)|releaseStorage|setCustomUserClaims/.test(run)) flag(`practice.yml step "${s.name}": the Admin SDK step may only initialize one app and publish the Firestore rules`);
        if (!/steps\.kind\.outputs\.kind == 'live'/.test(String(s.if || ''))) flag(`practice.yml step "${s.name}" publishes rules without the live (main only) gate in its if: ${J(s.if)}`);
      }
    }
    if (fbCmds < 4) flag(`practice.yml has ${fbCmds} firebase commands, expected at least 4 (live, rules, preview, delete): this check went blind`);
    if (/guitar-class-2fd21/.test(yml)) flag('practice.yml names the class project');
  }
  // firebase.json: no project named, the ignore list kept, the site's own files still published, the predeploy guard.
  try {
    const fj = readFileSync(join(ROOT, 'firebase.json'), 'utf8');
    const j = JSON.parse(fj);
    if (/guitar-class-2fd21/.test(fj) || /"project"/.test(fj)) flag('firebase.json names a project: it must name none (.firebaserc is the one place)');
    const ig = (j.hosting && j.hosting.ignore) || [];
    const MUST = ['**/.*', '**/.*/**', '**/node_modules/**', 'firebase.json', 'firestore.rules', '**/*.md', 'tools/**', 'docs/**',
      'Relevant reference docs/**', 'Claude outputs/**', '**/*.zip', '**/guitar-class-backup-*', '**/mic-recordings-*'];
    const lost = MUST.filter(m => !ig.includes(m));
    if (lost.length) flag(`firebase.json hosting.ignore lost ${lost.map(m => `"${m}"`).join(', ')}: a deploy would publish ${lost.length === 1 ? 'it' : 'them'}`);
    if (!j.hosting || j.hosting.public !== '.') flag('firebase.json hosting.public must stay "." (the files are the same on both addresses)');
    // The predeploy is run, not read: firebase-tools passes it through cross-env-shell, which strips quotes, so it
    // must be the one quote-free command below, and the script must refuse off GitHub and pass on it (2026-11-18:
    // the old inline `node -e "…'true'…"` crashed on GitHub and blocked every publish).
    const preList = (j.hosting && j.hosting.predeploy) || [];
    if (JSON.stringify(preList) !== JSON.stringify(['node tools/practice-predeploy.cjs'])) flag('firebase.json hosting.predeploy must be exactly ["node tools/practice-predeploy.cjs"] (no quotes: firebase-tools strips them)');
    else {
      const runPre = gha => spawnSync(process.execPath, [join(ROOT, 'tools', 'practice-predeploy.cjs')], { env: { ...process.env, GITHUB_ACTIONS: gha }, encoding: 'utf8' }).status;
      const off = runPre(''), on = runPre('true');
      if (off !== 1 || on !== 0) flag(`tools/practice-predeploy.cjs must exit 1 off GitHub and 0 on it (got ${off} and ${on}): a deploy typed on a Mac would publish, or GitHub could not`);
    }
    if (!j.firestore || j.firestore.rules !== 'firestore.rules') flag('firebase.json lost its firestore block (the emulator tools and the practice rules deploy read it)');
    // Every file a page needs stays published: sw.js's lists, every top-level page and script, tabs/, app/.
    const { matchesGlob } = (process.getBuiltinModule && process.getBuiltinModule('node:path')) || {};
    if (typeof matchesGlob !== 'function') { warn('1ed: this Node has no path.matchesGlob: the ignore list was not run against the site\'s files'); TALLY.warnings++; }
    else {
      const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
      const need = new Set([...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter(Boolean));
      for (const d of ['', 'app', 'tabs']) for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) if (e.isFile() && /\.(html|js|css|json|png|svg|txt)$/.test(e.name) && !/^(firebase|firestore|package|eslint)/.test(e.name) && !e.name.startsWith('.')) need.add(d ? `${d}/${e.name}` : e.name);
      const hidden = [...need].filter(f => ig.some(g => matchesGlob(f, g)));
      if (hidden.length) flag(`firebase.json hosting.ignore hides ${hidden.length} file(s) the site serves: ${hidden.slice(0, 6).join(', ')}`);
    }
  } catch (e) { flag(`firebase.json unreadable: ${e.message}`); }
  // The emulator tests stay on a demo- project.
  try {
    const ry = parseWorkflowYaml(readFileSync(join(ROOT, '.github/workflows/rules.yml'), 'utf8'));
    const runs2 = Object.values(ry.jobs || {}).flatMap(jb => (jb.steps || []).map(s => (typeof s.run === 'string' ? s.run : '')));
    const ps = runs2.flatMap(r => [...r.matchAll(/--project[=\s]+(\S+)/g)].map(m => m[1]));
    if (!ps.length || ps.some(p => !/^demo-/.test(p))) flag(`rules.yml runs its emulator with --project ${ps.join(', ') || '(none)'}: it must be a demo- project`);
    let tools = 0;
    for (const f of readdirSync(join(ROOT, 'tools')).filter(f => /rules.*test\.mjs$/.test(f))) {
      const t = maskComments(readFileSync(join(ROOT, 'tools', f), 'utf8'));
      const calls = [...t.matchAll(/initializeTestEnvironment\s*\(\s*\{([^}]*)/g)];
      if (!calls.length) continue;
      tools++;
      for (const c of calls) {
        const id = (/projectId\s*:\s*(['"])([^'"]+)\1/.exec(c[1]) || [])[2];
        if (!id || !/^demo-/.test(id)) flag(`tools/${f} starts the emulator under ${id ? id : 'a projectId that is not a literal'}: it must be a literal demo- project`);
      }
    }
    if (tools < 3) flag(`only ${tools} emulator rules tools found: this check went blind`);
  } catch (e) { flag(`cannot read the emulator settings: ${e.message}`); }
  if (!bad) ok(`firebase-config.js run on ${HOSTS.length} addresses x ${Object.keys(PAGES).length} pages around them (${runs} runs, privacy.html's block included): ${practiceN} chose the practice project (the two Hosting names and preview channels), ${classN} the class project with the pinned settings and no change to the page, whatever else the page says; host test exact, privacy.html's copy too; .firebaserc = ${PRACTICE} only; practice.yml parsed: ${stepsN} steps, push main + ci-try/** and a manual run only, contents: read, fork guard, ${fbCmds} firebase commands all --project ${PRACTICE}, rules from main only, the key in one step; firebase.json names no project, hides none of the site's files, stops a deploy typed on a Mac; rules.yml and the emulator tools on demo-`);
}

/* ════════════════════════════════════════════════════════════════════
   1ea. PLANT A FAULT (2026-11-14) — WARNING ONLY, never a failure. The
   weekly run that plants small mistakes in the risky code
   (tools/plant-a-fault.mjs, run by .github/workflows/plant-a-fault.yml;
   report-only) names that code in its REGIONS table by file, function,
   top-level constant and block. This reads the table against today's
   code, so a renamed function is noticed at the commit, not a week later:
   every file must exist, every function be declared once at the top level,
   every constant and block be found, every tool the table runs exist, and
   tools/plant-a-fault-known.json parse. Anything it finds is a `!` line:
   a report-only tool must not be able to stop a push (review round 2,
   the lead's decision). The weekly run reports the same as "table stale".
   It plants nothing and runs no tool.
   ════════════════════════════════════════════════════════════════════ */
async function checkPlantAFault() {
  head('1ea. Plant a fault: the region table names code that exists; the known file parses (warning only)');
  const say = m => { warn('1ea: ' + m); TALLY.warnings++; };
  let r, mod;
  try {
    mod = await import(pathToFileURL(join(ROOT, 'tools', 'plant-a-fault.mjs')).href);
    r = mod.tableCheck(ROOT);
  } catch (e) { say(`tools/plant-a-fault.mjs could not read its table (${e.message}): the weekly run will say why`); return; }
  for (const p of r.problems) say(p + ' (update REGIONS in tools/plant-a-fault.mjs)');
  for (const w of r.warnings) say(w);
  if (r.problems.length || r.warnings.length) return;
  try {
    const ts = mod.REGIONS.flatMap(x => x.targets);
    const n = k => ts.reduce((s, t) => s + (t[k] ? (Array.isArray(t[k]) ? t[k].length : 1) : 0), 0);
    ok(`1ea: plant-a-fault's ${mod.REGIONS.length} regions name ${n('fns')} functions, ${n('consts')} constants, ${n('block')} blocks and ${n('whole') + n('rules')} whole files, all present; its known file parses (${mod.readKnown(ROOT).length} entries)`);
  } catch (e) { say(e.message); }
}

/* 1gg. THE ACCESSIBILITY RATCHET STAYS ON (2026-12-13; WORKFLOW "no checks pin of A11Y_RATCHET = true"). The ratchet
   (a finding whose signature tools/a11y-baseline.json lacks fails the run) is ON since 2026-11-27 by one const in
   tools/smoke.mjs, `const A11Y_RATCHET = true;`, read as `const ratchet = A11Y_RATCHET || args.includes('--a11y-ratchet')`.
   GitHub's a11y job (.github/workflows/browser.yml, `node tools/smoke.mjs --only a11y --a11y-out …`) passes no
   --a11y-ratchet, so that const is its only switch: set to false, the ratchet would go off there with no red. Read from
   the code with comments blanked; turning it off is Jonathan's call (CLAUDE.md "Accessibility scan").
   What the switch does is RUN too (2026-12-13 review R4-6): smoke.mjs's own a11yReport (with a11ySig, a11yLastCompound,
   A11Y_SIG_KEEP and the A11Y_RATCHET line, cut out of the file) gets one screen with two findings, one in a made-up
   baseline and one not, and must return one 'a11y-new' event; with no readable baseline, one 'a11y-setup' event. And
   GitHub's step "node tools/smoke.mjs --only a11y" (.github/workflows/browser.yml) must run that command with no
   continue-on-error on the step or its job and no `|| true`, so the failure it returns fails the job. */
function checkA11yRatchetPin() {
  head('1gg. The accessibility ratchet stays on (A11Y_RATCHET = true in tools/smoke.mjs)');
  let src = '', yml = '';
  try { src = maskComments(readFileSync(join(ROOT, 'tools', 'smoke.mjs'), 'utf8')); } catch { /* missing: red below */ }
  try { yml = readFileSync(join(ROOT, '.github', 'workflows', 'browser.yml'), 'utf8'); } catch { /* missing: red below */ }
  const set = src.match(/\bconst A11Y_RATCHET\s*=\s*([^;\n]*);/g) || [];
  const on = set.length === 1 && /=\s*true;$/.test(set[0]);
  const used = /const ratchet = A11Y_RATCHET \|\| args\.includes\('--a11y-ratchet'\);/.test(src);
  const bad = [];
  if (!(on && used)) bad.push(`tools/smoke.mjs must set \`const A11Y_RATCHET = true;\` once (found: ${set.length ? set.join(' | ') : 'none'}) and read it as \`const ratchet = A11Y_RATCHET || args.includes('--a11y-ratchet');\`${used ? '' : ' (that line is gone)'}: the accessibility ratchet is ON since 2026-11-27 and GitHub's a11y job turns it on through that const alone. Turning it off is Jonathan's call (CLAUDE.md "Accessibility scan")`);
  /* Run the real a11yReport: a new signature must come back as an error event. */
  let ran = '';
  try {
    const fn = n => { const m = new RegExp(`function\\s+${n}\\s*\\([^)]*\\)`).exec(src), b = jsFunctionBody(src, n); if (!m || !b) throw new Error(`no function ${n}`); return m[0] + ' ' + b; };
    const keep = /^const A11Y_SIG_KEEP = \[[^\]\n]*\];/m.exec(src);
    if (!keep || set.length !== 1) throw new Error('no single A11Y_SIG_KEEP / A11Y_RATCHET line');
    const code = [set[0], keep[0], fn('a11yLastCompound'), fn('a11ySig'), fn('a11yReport'), 'this.a11yReport = a11yReport;'].join('\n');
    const found = { axe: '1gg', excluded: [], screens: { 'en:home': { unsure: [], errored: [], rules: [{ id: 'image-alt', impact: 'critical', help: '',
      nodes: [{ target: 'img.pinned', html: '<img class="pinned">' }, { target: 'img.fresh', html: '<img class="fresh">' }] }] } } };
    const kinds = baseline => {
      const ctx = { say(){}, LANGS: ['en', 'es'], A11Y_NOT_SCANNED: '', opt: () => null, args: [], A11Y_BASELINE: 'a11y-baseline.json', writeFileSync(){}, console: { log(){}, error(){} },
        readFileSync: () => { if (!baseline) throw new Error('ENOENT'); return JSON.stringify(baseline); } };
      vm.createContext(ctx); vm.runInContext(code, ctx);
      return ctx.a11yReport(found).map(e => e.kind).join(',');
    };
    ran = 'new:' + kinds({ version: 2, screens: ['en:home'], findings: { 'image-alt|img.pinned': { screens: ['en:home'], html: '' } } }) + ' none:' + kinds(null);
  } catch (e) { ran = 'could not run: ' + e.message; }
  if (ran !== 'new:a11y-new none:a11y-setup') bad.push(`tools/smoke.mjs's own a11yReport, one finding in the baseline and one not, then no baseline: ${JSON.stringify(ran)}, want "new:a11y-new none:a11y-setup" (a new signature and a missing baseline each fail the run)`);
  /* GitHub's a11y step: present, running the scan, not allowed to fail quietly. */
  const lines = yml.split('\n'), at = lines.findIndex(l => /^\s*- name: node tools\/smoke\.mjs --only a11y\s*$/.test(l));
  let stepTxt = '', jobHead = '';
  if (at >= 0) {
    const ind = lines[at].indexOf('-');
    let end = at + 1;
    while (end < lines.length && !(lines[end].trim() && (lines[end].search(/\S/) < ind || (lines[end].search(/\S/) === ind && lines[end].trim().startsWith('-'))))) end++;
    stepTxt = lines.slice(at, end).join('\n');
    let j = at; while (j > 0 && !/^  [\w-]+:\s*$/.test(lines[j])) j--;
    jobHead = lines.slice(j, lines.findIndex((l, i) => i > j && /^\s+steps:\s*$/.test(l))).join('\n');
  }
  if (at < 0 || !/node tools\/smoke\.mjs --only a11y\b/.test(stepTxt.split('\n').slice(1).join('\n')) || /continue-on-error:\s*(?!false\b)\S/.test(stepTxt + '\n' + jobHead) || /\|\|\s*(?:true\b|:(?=\s|$)|exit 0\b)/.test(stepTxt))
    bad.push(`.github/workflows/browser.yml: the step "node tools/smoke.mjs --only a11y" must run \`node tools/smoke.mjs --only a11y\` with no continue-on-error on the step or its job and no \`|| true\` (step found: ${at >= 0}): otherwise a new signature fails nothing on GitHub`);
  /* The events must reach the run's exit code, and the step must run and keep that code (review 2026-12-13 Q2-1). */
  if (!/if \(now\.stats\.a11y\) report\.push\(\.\.\.a11yReport\(now\.stats\.a11y\)\);/.test(src) || !/if \(report\.length\) \{\s*exitCode = 1;/.test(src))
    bad.push('tools/smoke.mjs must push a11yReport\'s events onto the report (`if (now.stats.a11y) report.push(...a11yReport(now.stats.a11y));`) and a report with any event must set exitCode = 1: otherwise the scan prints and a new signature fails nothing');
  if (at >= 0 && (/^\s*if:/m.test(stepTxt) || /\bexit 0\b|\bset \+e\b|;\s*true\b/.test(stepTxt)))
    bad.push('.github/workflows/browser.yml: the step "node tools/smoke.mjs --only a11y" must have no `if:` and no `exit 0`, `set +e` or `; true` after the run: otherwise a new signature fails nothing on GitHub');
  if (!bad.length) { ok('1gg: tools/smoke.mjs sets A11Y_RATCHET = true once and the a11y run reads it (GitHub passes no --a11y-ratchet); its a11yReport, run, returns 1 a11y-new event for 1 new signature of 2 and 1 a11y-setup with no baseline; GitHub\'s a11y step runs it with no continue-on-error'); return; }
  for (const b of bad) err('1gg: ' + b);
  TALLY.problems++;
}

export { checkChromeWall, checkPartSizes, checkReviewLabels, checkTwiceEncoded, checkPracticeCopy,
  checkPlantAFault, checkA11yRatchetPin };
