/* tools/checks/i18n.mjs — the i18n.js table: key parity, English changed but Spanish not, key references, Spanish
   button names, English terms in Spanish.
   Sections: 1e, 1dp, 1f, 1bc/1bd, 1bp.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import { driftReport } from '../i18n-drift.mjs';
import vm from 'node:vm';
import { ROOT, C, ok, warn, err, head, TALLY, MODULE_FILES, TAB_PAGES, decodeHtmlEntities, loadConstObject,
  stripJsComments } from './lib.mjs';
import { STUDENT_FIELD_RE, STUDENT_LABEL_RE, readJsString, unescapeJs } from './wording.mjs';

/* ════════════════════════════════════════════════════════════════════
   1e. I18N TABLE PARITY — the hand-written i18n.js table (app SHELL
   strings — see 1b above for module/lesson content, a separate table).
   Extracts the real I18N object by vm-executing i18n.js with minimal
   DOM/localStorage stubs, so this checks the object the browser would
   actually build, not a regex guess at where the object literal ends.
   ════════════════════════════════════════════════════════════════════ */
function loadI18nTable(src = readFileSync(join(ROOT, 'i18n.js'), 'utf8')) {   // src: another version of i18n.js (1dp)
  const patched = src.replace('const I18N = {', 'const I18N = globalThis.__I18N_TABLE__ = {');
  if (patched === src) throw new Error('could not find "const I18N = {" — has i18n.js been restructured?');
  const doc = { documentElement: {}, querySelectorAll: () => [], addEventListener(){} };
  const sandbox = {
    document: doc,
    localStorage: { getItem(){ return null; }, setItem(){} },
    CustomEvent: function(){},
    console,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(patched, sandbox, { filename: 'i18n.js' });
  return sandbox.__I18N_TABLE__;
}

// en uses {ord}, es uses {fret} — a deliberate exception, not a drift bug.
const I18N_PARAM_EXCEPTIONS = new Set(['diagram.noteFret']);

function checkI18nParity() {
  head('1e. i18n key parity (en/es + params)');
  let I18N;
  try { I18N = loadI18nTable(); }
  catch (e) { err(`could not load i18n.js's I18N table: ${e.message}`); TALLY.problems++; return; }
  const keys = Object.keys(I18N);
  const paramsOf = s => [...new Set(String(s).match(/\{[a-zA-Z0-9_]+\}/g) || [])].sort().join('|');
  let bad = 0;
  for (const k of keys) {
    const entry = I18N[k];
    if (!entry || typeof entry !== 'object') { err(`i18n.js: '${k}' is not an {en, es} object`); TALLY.problems++; bad++; continue; }
    if (typeof entry.en !== 'string' || !entry.en) { err(`i18n.js: '${k}' is missing "en"`); TALLY.problems++; bad++; continue; }
    if (typeof entry.es !== 'string' || !entry.es) { err(`i18n.js: '${k}' is missing "es"`); TALLY.problems++; bad++; continue; }
    if (I18N_PARAM_EXCEPTIONS.has(k)) continue;
    const pe = paramsOf(entry.en), pf = paramsOf(entry.es);
    if (pe !== pf) { err(`i18n.js: '${k}' param mismatch — en:[${pe}] es:[${pf}]`); TALLY.problems++; bad++; }
  }
  if (bad === 0) ok(`${keys.length} i18n.js keys — every one has en+es and matching {param}s`);
  return I18N;
}

/* ════════════════════════════════════════════════════════════════════
   1dp. ENGLISH CHANGED, SPANISH DID NOT — a WARNING, never a failure
   (Jonathan, 2026-11-13: "a warning when an English string changes and
   its Spanish twin doesn't"; review round 1 the same day). The rules are in
   the header of tools/i18n-drift.mjs: it compares this tree with where the
   branch left origin/main (GC_DRIFT_BASE=<ref> overrides) on every twin
   the site has (i18n.js keys, every X / X_es pair in the data files, the
   Journey pages' data-es). A change with a number, a chord or note name,
   3+ content words, words that only changed order, or a short meaning flip
   (before/after, major/minor, a "don't") prints in full; a rewording
   prints as one compact line.
   No base, or nothing to compare: an info line, no tick.
   The one FAILURE: the floor below. It is the count of twins read on the
   whole tree (2026-11-13: 7,472 pairs over 34 field names, 1,582 i18n keys,
   515 Journey lines), so a change to the reader cannot shrink the guard
   without someone seeing it. Lower a floor only when twins were removed
   on purpose: a pin-only edit, in the same commit as the removal.
   ════════════════════════════════════════════════════════════════════ */
const DRIFT_FLOOR = { pairs: 7300, fields: 34, i18n: 1550, journey: 500 };   // counts about 2% under today's; fields exact (R2-4)
function checkSpanishDrift() {
  head('1dp. English changed, Spanish did not (warning only)');
  let r;
  try { r = driftReport(ROOT, { loadI18n: loadI18nTable }); }
  catch (e) { err(`1dp could not run: ${e.message}`); TALLY.problems++; return; }
  const low = Object.keys(DRIFT_FLOOR).filter(k => !(r.totals[k] >= DRIFT_FLOOR[k]));
  if (low.length) { err(`1dp read too few twins: ${low.map(k => `${k} ${r.totals[k]} (floor ${DRIFT_FLOOR[k]})`).join(', ')} — either the reader in tools/i18n-drift.mjs lost some (fix the reader), or twins were removed on purpose (a Journey page retired, the Power Chord Switch strings in December): then lowering DRIFT_FLOOR in tools/checks.mjs to the new count is a pin-only edit, in the same commit as the removal`); TALLY.problems++; }
  const tot = `${r.totals.pairs} twins on the tree (${r.totals.fields} data field names, ${r.totals.i18n} i18n keys, ${r.totals.journey} Journey lines)`;
  if (r.nothing) { console.log(`  ${C.dim}i ${r.nothing}; ${tot}${C.reset}`); return; }
  // A long text is shown from a little before its first changed character, so the change is on screen.
  const flat = s => String(Array.isArray(s) ? s.join(' | ') : s).replace(/\s+/g, ' ').trim();
  const cut = (s, from = 0) => { s = flat(s); const t = s.slice(from, from + 140); return (from ? '…' : '') + t + (from + 140 < s.length ? '…' : ''); };
  for (const e of r.errors) { warn(`1dp could not read ${e}`); TALLY.warnings++; }
  const full = r.hits.filter(h => h.weight.full), small = r.hits.filter(h => !h.weight.full);
  for (const h of full) {
    const a = flat(h.enOld), b = flat(h.enNew);
    let d = 0; while (d < a.length && d < b.length && a[d] === b[d]) d++;
    const from = d > 70 ? d - 50 : 0;
    warn(`${h.file} ${h.key}: the English changed and the Spanish did not${h.weight.fact ? ' (a number or a chord / note name changed)' : ''}\n      was: "${cut(a, from)}"\n      now: "${cut(b, from)}"\n      es:  "${cut(h.es)}"`);
  }
  // A rewording (no number or chord changed, under 3 content words): one line each.
  const words = l => l.slice(0, 6).join(' ') + (l.length > 6 ? ' …' : '');
  for (const h of small) warn(`${h.file} ${h.key}: rewording only, check the Spanish still matches ("${words(h.weight.wGone)}" → "${words(h.weight.wAdded)}")`);
  TALLY.warnings += r.hits.length; TALLY.driftWarnings = r.hits.length;
  const at = `${r.base.slice(0, 7)} (${r.baseHow})`;
  if (!r.hits.length) ok(`compared with ${at}: ${r.files} changed file${r.files === 1 ? '' : 's'} with twins, ${r.pairs} pairs compared, no English-only change; ${tot}`);
  else console.log(`  ${C.dim}${r.hits.length} English-only change${r.hits.length === 1 ? '' : 's'} against ${at} (${full.length} in full, ${small.length} rewording${small.length === 1 ? '' : 's'}): if the Spanish says the same thing still, ignore it; ${tot}${C.reset}`);
}

/* ════════════════════════════════════════════════════════════════════
   1f. I18N KEY REFERENCES — every literal t('...'), data-i18n,
   data-i18n-attr reference across the shipped shell scripts + HTML must
   resolve to a real i18n.js key (data-i18n-setlabel is exempt — it goes
   through tSetLabel() against curriculum data, not the I18N table).
   Dynamic key families (built as `t('prefix.' + someId)` at runtime, so no
   literal string for the regex below to find) are enumerated straight from
   their real sources — DECKS/EAR_POOLS ids in app.js, FRET_STRING_NAMES
   values in coach.js — instead of guessed at.
   ════════════════════════════════════════════════════════════════════ */
const I18N_SCAN_JS_FILES = ['app.js', 'coach.js', 'fab-tools.js', 'tuner.js', 'teacher.js',
  'live-quiz.js', 'live-quiz-teacher.js', 'live-changes.js', 'live-hilo.js', 'live-saw.js', 'live-strum.js', 'live-spot.js', 'guitar-diagrams.js', 'class-activities.js', 'config-main.js', 'i18n.js'];

// (stripJsComments lives in the shared-helpers block above — i18n.js's own
// top-of-file "how to add a key" doc comment uses example strings like
// data-i18n="your.key" that would otherwise false-positive as a missing key.)
function scanI18nRefs(file, KEYS, used, missing) {
  let src;
  try { src = siteText(file, ROOT); } catch { return; }
  if (/\.js$/.test(file)) src = stripJsComments(src);
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    let m;
    // literal t('key') / t("key") — t(variable) / t('a'+b) calls are dynamic,
    // deliberately not matched here (nothing after the quote but the quote).
    const tRe = /(?:^|[^A-Za-z0-9_$.])t\(\s*(['"])([^'"\n]+)\1\s*[,)]/g;
    while ((m = tRe.exec(ln))) {
      const k = m[2]; used.add(k);
      if (!KEYS.has(k)) missing.push({ file, line: i + 1, key: k });
    }
    // data-i18n="key" / data-i18n-html="key" (both plain and \"-escaped, for
    // template-literal HTML built inside a .js file) — -attr/-setlabel skipped.
    const dRe = /data-i18n(?:-html)?=\\?["']([a-zA-Z0-9_.]+)\\?["']/g;
    while ((m = dRe.exec(ln))) {
      const k = m[1]; used.add(k);
      if (!KEYS.has(k)) missing.push({ file, line: i + 1, key: k });
    }
    // data-i18n-attr="attr:key;attr2:key2" (one or more attr:key pairs)
    const aRe = /data-i18n-attr=\\?["']([^"'\\]+)\\?["']/g;
    while ((m = aRe.exec(ln))) {
      m[1].split(';').forEach(pair => {
        const key = (pair.split(':')[1] || '').trim();
        if (key) { used.add(key); if (!KEYS.has(key)) missing.push({ file, line: i + 1, key }); }
      });
    }
  });
}

function checkMissingI18nKeys(I18N) {
  head('1f. i18n key references resolve');
  if (!I18N) { warn('skipped — the i18n.js table failed to load (see 1e above)'); TALLY.warnings++; return; }
  const KEYS = new Set(Object.keys(I18N));

  let dynamicBad = 0;
  try {
    const DECKS = loadConstObject(siteSource('app.js', ROOT), 'DECKS');
    for (const id of Object.keys(DECKS)) {
      const k = 'deck.' + id;
      if (!KEYS.has(k)) { err(`app.js DECKS['${id}'] has no matching i18n key '${k}'`); TALLY.problems++; dynamicBad++; }
    }
  } catch (e) { warn(`could not enumerate DECKS from app.js: ${e.message}`); TALLY.warnings++; }
  try {
    const EAR_POOLS = loadConstObject(siteSource('app.js', ROOT), 'EAR_POOLS');
    for (const id of Object.keys(EAR_POOLS)) {
      const k = 'ear.' + id;
      if (!KEYS.has(k)) { err(`app.js EAR_POOLS['${id}'] has no matching i18n key '${k}'`); TALLY.problems++; dynamicBad++; }
    }
  } catch (e) { warn(`could not enumerate EAR_POOLS from app.js: ${e.message}`); TALLY.warnings++; }
  /* live-quiz.js's LIVE_QUIZZES stores its student-facing text as i18n KEYS
     (titleKey/promptKey/choice.key) rather than as strings, so a typo or a
     deleted key would show a student the raw key at the exact moment a whole
     class is looking at it. Enumerated from the real bank, same as DECKS and
     EAR_POOLS above — an added quiz is covered automatically. */
  /* `type` picks the question shape — missing/'mc' needs `choices`
     (each with id/key/color); 'fret' needs `strings` instead (a valid,
     de-duped guitar-diagrams kind list) and no `choices`, plus a promptKey
     whose EN and ES text both carry {note} and {string} (the live quiz's
     tIn() fills them in per-language on the projector); 'pcname' ("Name the
     power chord") needs `strings` from lowE/A only, no `choices`, and a
     prompt with no {param} at all. Any other `type` is an error. Structural, not just key-existence — a fret quiz that
     silently kept an mc `choices` array, or a prompt missing a param in
     just one language, wouldn't show up as a missing i18n key. */
  const LQ_VALID_STRINGS = new Set(['lowE', 'A', 'D', 'G', 'B', 'highE']);
  try {
    const LIVE_QUIZZES = loadConstObject(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), 'LIVE_QUIZZES');
    for (const id of Object.keys(LIVE_QUIZZES)) {
      const q = LIVE_QUIZZES[id];
      const keys = [q.titleKey, q.promptKey, ...(q.choices || []).map(c => c.key)];
      for (const k of keys) {
        if (!k) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is missing an i18n key (titleKey/promptKey/choice key)`); TALLY.problems++; dynamicBad++; continue; }
        if (!KEYS.has(k)) { err(`live-quiz.js LIVE_QUIZZES['${id}'] references i18n key '${k}' which does not exist`); TALLY.problems++; dynamicBad++; }
      }
      const type = q.type == null ? 'mc' : q.type;
      if (type === 'mc') {
        /* "Which strum is it?" (strum:true, live-strum.js, 2026-12-03): exactly four choices a, b, c, d in that order (the
           round's four patterns are target.opts, A to D), flat scoring (the console plays after the round opens). */
        if (q.strum && (JSON.stringify((q.choices || []).map(c => c.id)) !== '["a","b","c","d"]' || q.speedBonus !== false)) { err(`live-quiz.js LIVE_QUIZZES['${id}'] has strum:true: its choices must be a, b, c, d in that order and speedBonus false`); TALLY.problems++; dynamicBad++; }
        if (q.strum && q.hilo) { err(`live-quiz.js LIVE_QUIZZES['${id}'] has both strum and hilo`); TALLY.problems++; dynamicBad++; }
        if (!Array.isArray(q.choices) || !q.choices.length) {
          err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'mc' but has no choices`); TALLY.problems++; dynamicBad++;
        } else {
          for (const c of q.choices) {
            if (!c.id || !c.key || !c.color) { err(`live-quiz.js LIVE_QUIZZES['${id}'] has a choice missing id/key/color`); TALLY.problems++; dynamicBad++; }
          }
        }
      } else if (type === 'fret') {
        if (q.choices) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'fret' but also has choices`); TALLY.problems++; dynamicBad++; }
        const strings = Array.isArray(q.strings) ? q.strings : [];
        if (!strings.length) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'fret' but has no strings`); TALLY.problems++; dynamicBad++; }
        const seen = new Set();
        for (const k2 of strings) {
          if (!LQ_VALID_STRINGS.has(k2)) { err(`live-quiz.js LIVE_QUIZZES['${id}'].strings has invalid entry '${k2}'`); TALLY.problems++; dynamicBad++; }
          if (seen.has(k2)) { err(`live-quiz.js LIVE_QUIZZES['${id}'].strings has a duplicate entry '${k2}'`); TALLY.problems++; dynamicBad++; }
          seen.add(k2);
        }
        // A `power:true` fret quiz ("Find the power chord") names a chord, not a note: its prompt carries {chord} where the others carry {note}.
        const want = q.power ? '{chord}' : '{note}';
        const entry = I18N && q.promptKey ? I18N[q.promptKey] : null;
        if (entry) {
          for (const lang of ['en', 'es']) {
            const str = entry[lang] || '';
            if (!str.includes(want) || !str.includes('{string}')) {
              err(`live-quiz.js LIVE_QUIZZES['${id}'].promptKey '${q.promptKey}' (${lang}) must contain both ${want} and {string}`); TALLY.problems++; dynamicBad++;
            }
          }
        }
        /* "Find the power chord" (Jonathan, 2026-11-13): the board shows all six strings, high E on top and low E at the bottom, and
           the root is asked on low E or A only (`rootStrings`: the strip's chips and Random). Without `rootStrings` the strip would
           offer a root on every board string, and lqPcRootAt knows only low E and A. */
        if (q.power) {
          const roots = Array.isArray(q.rootStrings) ? q.rootStrings : [];
          if (strings.join(',') !== 'highE,B,G,D,A,lowE') { err(`live-quiz.js LIVE_QUIZZES['${id}'].strings must be all six strings, high E first and low E last (the board, low E at the bottom); got ${strings.join(',')}`); TALLY.problems++; dynamicBad++; }
          if (roots.join(',') !== 'lowE,A') { err(`live-quiz.js LIVE_QUIZZES['${id}'].rootStrings must be lowE, A (a power chord's root string); got ${roots.join(',') || 'none'}`); TALLY.problems++; dynamicBad++; }
        } else if (q.rootStrings) { err(`live-quiz.js LIVE_QUIZZES['${id}'] has rootStrings but is not a power quiz`); TALLY.problems++; dynamicBad++; }
      } else if (type === 'pcname') {
        /* "Name the power chord": the chord box is the question. It needs `strings` drawn only from the two root strings (lowE, A — a power
           chord's root sits on one of them), no `choices` (the eight names are lqPcNames(), fixed) and no `power` flag (that is a fret quiz's),
           and a prompt with NO {param} in either language: the only thing a param could carry is the name, and that is the answer. */
        if (q.choices) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'pcname' but has choices (its eight names are fixed: lqPcNames)`); TALLY.problems++; dynamicBad++; }
        if (q.power) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'pcname' but has power:true (a fret-quiz flag)`); TALLY.problems++; dynamicBad++; }
        const strings = Array.isArray(q.strings) ? q.strings : [];
        if (!strings.length) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'pcname' but has no strings`); TALLY.problems++; dynamicBad++; }
        const seen = new Set();
        for (const k2 of strings) {
          if (k2 !== 'lowE' && k2 !== 'A') { err(`live-quiz.js LIVE_QUIZZES['${id}'].strings has '${k2}': a pcname quiz's roots are on lowE or A only`); TALLY.problems++; dynamicBad++; }
          if (seen.has(k2)) { err(`live-quiz.js LIVE_QUIZZES['${id}'].strings has a duplicate entry '${k2}'`); TALLY.problems++; dynamicBad++; }
          seen.add(k2);
        }
        const entry = I18N && q.promptKey ? I18N[q.promptKey] : null;
        if (entry) {
          for (const lang of ['en', 'es']) {
            if (/\{\w+\}/.test(entry[lang] || '')) { err(`live-quiz.js LIVE_QUIZZES['${id}'].promptKey '${q.promptKey}' (${lang}) carries a {param}: a Name prompt must not name the chord`); TALLY.problems++; dynamicBad++; }
          }
        }
      } else if (q.type === 'spot') {
        /* "Spot the mistake" (2026-12-03, live-spot.js): the lines are its own (LQ_SP_LINES, read through the drill's
           spotModel); the bank entry carries no choices and no strings, flat scoring (the console plays the line after the
           round opens), and a prompt with no {param} (a param could only carry the answer). */
        if (q.choices || q.strings) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'spot' but has choices or strings (its lines are LQ_SP_LINES, live-spot.js)`); TALLY.problems++; dynamicBad++; }
        if (q.speedBonus !== false) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'spot' and must have speedBonus:false (the line sounds after the round opens)`); TALLY.problems++; dynamicBad++; }
        const entry = I18N && q.promptKey ? I18N[q.promptKey] : null;
        for (const lang of ['en', 'es']) if (entry && /\{\w+\}/.test(entry[lang] || '')) { err(`live-quiz.js LIVE_QUIZZES['${id}'].promptKey '${q.promptKey}' (${lang}) carries a {param}`); TALLY.problems++; dynamicBad++; }
      } else if (q.type === 'changes') {
        /* "Hear the Chord Change" (2026-11-20, live-changes.js): the songs are its own (LQ_CC_SONGS); the bank entry
           carries no choices, no strings, and no speed scoring (the console plays the song after the round opens). */
        if (q.choices || q.strings) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'changes' but has choices or strings (its songs are LQ_CC_SONGS, live-changes.js)`); TALLY.problems++; dynamicBad++; }
        if (q.speedBonus !== false) { err(`live-quiz.js LIVE_QUIZZES['${id}'] is type 'changes' and must have speedBonus:false (the teacher's song sounds after the round opens)`); TALLY.problems++; dynamicBad++; }
      } else {
        err(`live-quiz.js LIVE_QUIZZES['${id}'] has unknown type '${q.type}'`); TALLY.problems++; dynamicBad++;
      }
    }
    /* Pins (Jonathan, 2026-11-13): the two power chord quizzes let a student change an answer while the question is open and
       show a count, not the spread of picks, at Reveal; no other quiz lets a student change an answer. Jonathan, 2026-12-03
       ("Count only" for the two new games): "Which strum is it?" and "Spot the mistake" show the count too. And the
       Questions box starts at 10. */
    const LQ_COUNT_ONLY = ['pc-find', 'pc-name', 'strum', 'spot'], LQ_CHANGE_ANSWER = ['pc-find', 'pc-name'];
    for (const id of Object.keys(LIVE_QUIZZES)) {
      const q = LIVE_QUIZZES[id];
      for (const [flag, on] of [['changeAnswer', LQ_CHANGE_ANSWER], ['countOnly', LQ_COUNT_ONLY]]) {
        if ((q[flag] === true) !== on.includes(id)) { err(`live-quiz.js LIVE_QUIZZES['${id}'].${flag} is ${JSON.stringify(q[flag])}: it is true on ${on.join(', ')} only (a product decision: ask Jonathan before changing it)`); TALLY.problems++; dynamicBad++; }
      }
    }
    for (const id of LQ_COUNT_ONLY) if (!LIVE_QUIZZES[id]) { err(`live-quiz.js LIVE_QUIZZES has no ${id}: the changeAnswer / countOnly pin has nothing to read`); TALLY.problems++; dynamicBad++; }
    if (!/\bconst LQ_TOTAL_DEFAULT = 10, /.test(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'))) { err(`live-quiz-teacher.js: the Questions box no longer defaults to 10 (LQ_TOTAL_DEFAULT)`); TALLY.problems++; dynamicBad++; }
  } catch (e) { warn(`could not enumerate LIVE_QUIZZES from live-quiz.js: ${e.message}`); TALLY.warnings++; }
  try {
    const FRET_STRING_NAMES = loadConstObject(siteSource('coach.js', ROOT), 'FRET_STRING_NAMES');
    for (const suffix of Object.values(FRET_STRING_NAMES)) {
      const k = 'games.fret.string.' + suffix;
      if (!KEYS.has(k)) { err(`coach.js FRET_STRING_NAMES has no matching i18n key '${k}'`); TALLY.problems++; dynamicBad++; }
    }
  } catch (e) { warn(`could not enumerate FRET_STRING_NAMES from coach.js: ${e.message}`); TALLY.warnings++; }

  const used = new Set(), missing = [];
  const htmlFiles = ['index.html', '404.html', ...TAB_PAGES.filter(f => f.endsWith('.html'))];
  for (const f of I18N_SCAN_JS_FILES) scanI18nRefs(f, KEYS, used, missing);
  for (const f of MODULE_FILES) scanI18nRefs(f, KEYS, used, missing);
  for (const f of htmlFiles) scanI18nRefs(f, KEYS, used, missing);
  // tabs/journey.js calls t() too (journey.saving/saved/gatedTitle/…) but
  // isn't in I18N_SCAN_JS_FILES — it's the one shipped script that's neither
  // a shell script nor a Journey HTML page. Scanned on its own rather than
  // widening that list, since it's the only exception.
  scanI18nRefs('tabs/journey.js', KEYS, used, missing);

  for (const m of missing) { err(`${m.file}:${m.line} references i18n key '${m.key}' which does not exist`); TALLY.problems++; }
  if (missing.length === 0 && dynamicBad === 0) {
    ok(`every i18n key reference across ${I18N_SCAN_JS_FILES.length + MODULE_FILES.length + htmlFiles.length + 1} files (+ the dynamic deck/ear/fret-string/live-quiz families) resolves`);
  }
}

/* ════════════════════════════════════════════════════════════════════
   1bc. SPANISH DIRECTIONS NAME THE SPANISH BUTTON — 2026-09-25 sweep
   found 12 class-activity steps whose text_es said "Pulsa Play", while
   the Spanish buttons read «Tocar el tab» (tab.playTab) and «Toca con la
   banda» (ca.snipPlay). A Spanish reader has no "Play" on screen. Any
   `_es` student field in the module files or class-activities.js that
   still says Play outside a link (video titles stay English) fails.

   1bd. NO PEN OR PAPER IN A CLASS ACTIVITY — the same sweep found the
   Finger Gym series (ca-2…ca-7) asking students to write their best BPM
   down and bring it to the next Gym, 7 times, against the standing
   "nothing student-facing asks for scissors, index cards or a pen" rule.
   Scoped to class-activities.js on purpose: module steps have typed
   answer boxes and notation lessons where "write" is the task, and
   module 13 really does need wire cutters or scissors — those are the
   innocent twins a site-wide list would trip on.
   ════════════════════════════════════════════════════════════════════ */

const ES_FIELD_RE = /\b(?:text|hint|stuck|levelUp|gotItWhen|explain|forward|subtitle|meta|intro|note|label|prompt|placeholder|caption|title)_es:\s*'((?:\\.|[^'\\])*)'/g;
const ES_PLAY_RE = /\bPlay\b/;
const CA_PAPER_RE = /\bwrite\b(?:\s+\w+){0,3}\s+down\b|\b(?:written down|wrote down|pencil|pen and paper|piece of paper|index cards?|scissors)\b|\ban[oó]t(?:a|as|e|en|ar|aste|ado|ada|alo|ala|alos|alas)\b|\b(?:escr[ií]bel[oa]s?|l[aá]piz|papel|tijeras|fichas)\b/i;
function checkCaButtonNamesAndPaper() {
  head('1bc/1bd. Spanish button names; no pen or paper in class activities');
  let bad = 0, esSeen = 0, caSeen = 0;
  const stripLinks = v => v.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ');
  for (const file of [...MODULE_FILES, 'class-activities.js']) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      if (/^\s*(?:\/\/|\/?\*)/.test(line)) return;
      for (const f of line.matchAll(ES_FIELD_RE)) {
        esSeen++;
        if (ES_PLAY_RE.test(stripLinks(unescapeJs(f[1])))) {
          err(`${file}:${li + 1} — Spanish text says "Play"; name the Spanish button («Tocar el tab», «Toca con la banda») (1bc)`);
          TALLY.problems++; bad++;
        }
      }
      if (file !== 'class-activities.js') return;
      for (const re of [STUDENT_FIELD_RE, STUDENT_LABEL_RE, ES_FIELD_RE]) {
        for (const f of line.matchAll(re)) {
          caSeen++;
          const v = unescapeJs(f[f.length - 1]);
          const m = v.match(CA_PAPER_RE);
          if (m) { err(`class-activities.js:${li + 1} — asks for pen or paper: "${m[0]}" — give it a digital deck or drop the record (1bd)`); TALLY.problems++; bad++; }
        }
      }
    });
  }
  if (esSeen === 0 || caSeen === 0) { err('1bc/1bd saw no fields — the field regexes no longer match the content'); TALLY.problems++; return; }
  if (bad === 0) ok(`${esSeen} Spanish fields name no "Play" button; ${caSeen} class-activity fields ask for no pen or paper`);
}

/* ════════════════════════════════════════════════════════════════════
   1bp. ENGLISH GUITAR TERMS INSIDE SPANISH TEXT. The site's Spanish for
   "power chord" is "acorde de potencia" (~150 uses). The 2026-10-11
   Spanish audit found six i18n.js values still saying "power chords"
   (Note Runner levels 13–15 and its meta line, the Watchtower Riff
   Runner hint, Riff Roulette card 12) — English sitting in the middle of
   a Spanish sentence, the class of slip nothing else reads Spanish for.
   This also bans the English string names "low E" / "high e" inside
   Spanish (the site says "Mi grave" / "mi aguda"); there were zero of
   those when this check was written, so it only guards a relapse.

   Scope — every Spanish value the site ships:
   - i18n.js: the `es` side of every key, read from the REAL I18N table
     (1e's vm load), so a value split across lines is still one string.
   - module-*.js, class-activities.js, config-main.js: every `<field>_es`
     value — a quoted string, a template literal, or an array of strings
     (choices_es, assessItems_es), on one line or many. A `_es:` whose
     value is none of those FAILS, so a new shape cannot slip past unread
     — and so does a literal joined to another literal with `+`.
   - index.html, 404.html and tabs/*.html: every data-es="…" attribute.
   Values are unescaped (unescapeJs) and entity-decoded before matching,
   and the text of a YouTube link (<a href="…youtube…">…</a>) is dropped
   first: a YouTube title is the video's real name ("What Is A Power
   Chord?" in module-3) and stays English. Comments are
   blanked, so a note ABOUT the rule (like the glossary) never trips it.
   Fix: write the Spanish term from the glossary at the top of i18n.js.
   ════════════════════════════════════════════════════════════════════ */
/* Separators widened 2026-10-11 (review): \s already covers the
   non-breaking space; U+2010-U+2015 adds the Unicode hyphens and dashes
   (a non-breaking hyphen, U+2011, let "power‑chord" read as clean),
   and `*` catches "powerchord" written as one word. */
const ES_ENGLISH_TERMS = [
  { re: /\bpower[\s\u2010-\u2015-]*chords?\b/i, fix: 'acorde(s) de potencia' },
  { re: /\b(?:low|high)[\s\u2010-\u2015-]+e\b/i, fix: 'Mi grave / mi aguda' },
];
function checkEnglishTermsInSpanish(I18N) {
  head('1bp. English guitar terms inside Spanish text');
  let bad = 0;
  const seen = { i18n: 0, content: 0, dataEs: 0 };
  /* Only a YOUTUBE link's text is exempt (2026-10-11 review) — that is the
     video's real English title. A link to one of our own pages has text we
     wrote, so it is Spanish like the rest. */
  const visible = v => v
    .replace(/<a\b[^>]*\bhref=["']https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^"']*["'][^>]*>[\s\S]*?<\/a>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  /* Entities are decoded in EVERY value, not only data-es (2026-10-11
     review): "power&nbsp;chords" in an i18n es value read as clean. The
     decoder is the shared decodeHtmlEntities (2026-10-12), not a copy. */
  /* `where` is a function: the file:line lookup only runs on a hit. */
  const scan = (where, value) => {
    const v = visible(decodeHtmlEntities(value));
    for (const { re, fix } of ES_ENGLISH_TERMS) {
      const m = v.match(re);
      if (m) { err(`${where()} — Spanish text says "${m[0]}"; use "${fix}" (1bp)`); TALLY.problems++; bad++; }
    }
  };
  const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;

  /* i18n.js — the es side of the real table. */
  if (!I18N) { err('1bp: the i18n.js table failed to load (see 1e) — its Spanish was not checked'); TALLY.problems++; bad++; }
  else {
    let lines = [];
    try { lines = readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n'); } catch { /* 1e already failed */ }
    for (const [k, entry] of Object.entries(I18N)) {
      if (!entry || typeof entry.es !== 'string') continue;   // 1e reports it
      seen.i18n++;
      scan(() => `i18n.js:${lines.findIndex(l => l.includes(`'${k}'`)) + 1} '${k}'`, entry.es);
    }
  }

  /* Module content, class activities, songs config — every _es value.
     readJsString is the shared reader (hoisted above 1w, 2026-10-12). */
  /* A literal followed by `+ '…'` is a concatenation whose later pieces
     would go unread, so refuse it like any other unreadable shape. A bare
     named constant is allowed — module-13's `'…' + M13_P8_ES` appends a
     figure, whose only Spanish is an alt attribute scan() drops with the
     tag anyway — but the chain is followed past it, and a call, member or
     anything else after a `+` is refused too. */
  const concatAfter = (src, j) => {
    for (;;) {
      const plus = /^\s*\+\s*/.exec(src.slice(j, j + 200));
      if (!plus) return false;
      j += plus[0].length;
      const id = /^[A-Za-z_$][\w$]*/.exec(src.slice(j, j + 200));
      if (!id) return true;                                   // a literal, or anything else
      j += id[0].length;
      if (/^\s*[(.[`]/.test(src.slice(j, j + 50))) return true;   // a call / member / tagged template
    }
  };
  const unreadable = where => {
    err(`${where()} — 1bp cannot read this _es value (not a string or an array of strings); teach 1bp the new shape so its Spanish is checked`);
    TALLY.problems++; bad++;
  };
  for (const file of [...MODULE_FILES, 'class-activities.js', 'config-main.js']) {
    let src;
    try { src = stripJsComments(readFileSync(join(ROOT, file), 'utf8')); } catch { continue; }
    for (const m of src.matchAll(/\b([A-Za-z0-9]+_es)\s*:\s*/g)) {
      let i = m.index + m[0].length;
      const where = (at = m.index) => () => `${file}:${lineOf(src, at)} ${m[1]}`;
      if (src[i] === "'" || src[i] === '"' || src[i] === '`') {
        const s = readJsString(src, i);
        if (concatAfter(src, s.end)) { unreadable(where()); continue; }
        seen.content++; scan(where(), s.text);
      } else if (src[i] === '[') {
        let depth = 0;
        for (; i < src.length; i++) {
          const c = src[i];
          if (c === "'" || c === '"' || c === '`') {
            const s = readJsString(src, i);
            if (concatAfter(src, s.end)) unreadable(where(i));
            else { seen.content++; scan(where(i), s.text); }
            i = s.end - 1; continue;
          }
          if (c === '[') depth++;
          else if (c === ']' && --depth === 0) break;
        }
      } else {
        unreadable(where());
      }
    }
  }

  /* Shell, 404 and Journey pages — data-es attributes (scan decodes). */
  for (const file of ['index.html', '404.html', ...TAB_PAGES.filter(f => f.endsWith('.html'))]) {
    let src;
    try { src = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/\bdata-es="([^"]*)"/g)) {
      seen.dataEs++;
      scan(() => `${file}:${lineOf(src, m.index)} data-es`, m[1]);
    }
  }

  for (const [surface, n] of Object.entries(seen))
    if (n === 0) { err(`1bp read no Spanish values from ${surface} — the scan has gone blind there`); TALLY.problems++; bad++; }
  if (bad === 0) ok(`${seen.i18n} i18n.js es values, ${seen.content} content _es values and ${seen.dataEs} data-es attributes — no English "power chord" or "low E"/"high e"`);
}

export { loadI18nTable, checkI18nParity, checkSpanishDrift, checkMissingI18nKeys, checkCaButtonNamesAndPaper,
  checkEnglishTermsInSpanish };
