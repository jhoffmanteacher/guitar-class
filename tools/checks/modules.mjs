/* tools/checks/modules.mjs — module data: every set's fields, section kinds, note shapes, keyed MCs (1ap's pins are
   in tools/checks.mjs), playSeq strings, module i18n.
   Sections: 1, 1r, 1ad, 1ae, 1c, 1h, 1ap, 1at, 1au, 1av, 1p, 1b.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import vm from 'node:vm';
import { FROZEN_MC_THROUGH_MODULE, FROZEN_MC_FINGERPRINTS } from '../checks.mjs';
import { ROOT, C, ok, warn, err, head, TALLY, MODULE_FILES } from './lib.mjs';
import { checkSongAdded } from './songs.mjs';

/* ════════════════════════════════════════════════════════════════════
   1. VALIDATE — load each module in a sandbox and check its Sets
   ════════════════════════════════════════════════════════════════════ */
function validateModules() {
  head('1. Validating module data');
  const configSrc = readFileSync(join(ROOT, 'config-main.js'), 'utf8');
  const allSets = [];
  const reviewsByModule = new Map();  // moduleNum → MODULE_REVIEWS[moduleNum]
  const moduleSongsByModule = new Map(); // moduleNum → MODULE_SONGS[moduleNum] (modules 2–12 only)
  const seenIds = new Map();          // set id → file it first appeared in

  for (const file of MODULE_FILES) {
    const expectedNum = Number(file.match(/\d+/)[0]);
    const sandbox = { console };
    vm.createContext(sandbox);
    // Load config-main.js first so the shared globals (SETS, MODULE_REVIEWS,
    // MODULE_MANIFEST) exist, then run the module the same way the browser does.
    try {
      vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
    } catch (e) {
      err(`config-main.js failed to parse: ${e.message}`); TALLY.problems++; return null;
    }
    try {
      vm.runInContext(readFileSync(join(ROOT, file), 'utf8'), sandbox, { filename: file });
    } catch (e) {
      const line = (e.stack && e.stack.match(new RegExp(`${file}:(\\d+)`)) || [])[1];
      err(`${file} failed to load${line ? ` (line ${line})` : ''}: ${e.message}`);
      TALLY.problems++;
      continue;
    }

    // config-main declares SETS/etc. with `const`, so they're lexical globals in
    // the context — read them back by evaluating the name, not as sandbox props.
    const sets = vm.runInContext('SETS', sandbox) || [];
    if (sets.length === 0) { warn(`${file} pushed no Sets`); TALLY.warnings++; }
    const reviews = vm.runInContext('typeof MODULE_REVIEWS !== "undefined" ? MODULE_REVIEWS : {}', sandbox) || {};
    if (reviews[expectedNum]) reviewsByModule.set(expectedNum, reviews[expectedNum]);
    const moduleSongs = vm.runInContext('typeof MODULE_SONGS !== "undefined" ? MODULE_SONGS : {}', sandbox) || {};
    if (moduleSongs[expectedNum]) moduleSongsByModule.set(expectedNum, moduleSongs[expectedNum]);

    for (const s of sets) {
      const where = `${file} · set "${s && s.id || '??'}"`;
      if (!s || typeof s !== 'object') { err(`${where}: not an object`); TALLY.problems++; continue; }
      // Required fields the app relies on when rendering pills/panels.
      for (const field of ['id', 'label', 'moduleNum']) {
        if (s[field] === undefined || s[field] === null || s[field] === '') {
          err(`${where}: missing required field "${field}"`); TALLY.problems++;
        }
      }
      if (s.moduleNum !== undefined && Number(s.moduleNum) !== expectedNum) {
        err(`${where}: moduleNum is ${s.moduleNum} but lives in ${file}`); TALLY.problems++;
      }
      if (s.id !== undefined) {
        if (seenIds.has(s.id)) { err(`${where}: duplicate set id — also in ${seenIds.get(s.id)}`); TALLY.problems++; }
        else seenIds.set(s.id, file);
      }
      // Shape sanity on the optional-but-structured fields.
      if (s.stations !== undefined && (typeof s.stations !== 'object' || Array.isArray(s.stations)))
        { err(`${where}: "stations" should be an object`); TALLY.problems++; }
      if (s.songs !== undefined && !Array.isArray(s.songs))
        { err(`${where}: "songs" should be an array`); TALLY.problems++; }
      if (Array.isArray(s.songs)) {
        for (const song of s.songs) {
          if (!song || song.loops === undefined) continue;
          const songWhere = `${where} · song "${song.name || '??'}"`;
          if (!song.backingUrl) { warn(`${songWhere}: "loops" set but no "backingUrl" — presets have no video to attach to`); TALLY.warnings++; }
          if (!Array.isArray(song.loops)) { err(`${songWhere}: "loops" should be an array`); TALLY.problems++; continue; }
          song.loops.forEach((loop, i) => {
            const loopWhere = `${songWhere} · loops[${i}]`;
            if (!loop || typeof loop !== 'object') { err(`${loopWhere}: not an object`); TALLY.problems++; return; }
            if (typeof loop.label !== 'string' || !loop.label) { err(`${loopWhere}: "label" should be a non-empty string`); TALLY.problems++; }
            if (typeof loop.a !== 'number' || loop.a < 0) { err(`${loopWhere}: "a" should be a number >= 0`); TALLY.problems++; }
            if (typeof loop.b !== 'number' || !(loop.b > loop.a)) { err(`${loopWhere}: "b" should be a number greater than "a"`); TALLY.problems++; }
          });
        }
      }
      if (s.skills !== undefined && !Array.isArray(s.skills))
        { err(`${where}: "skills" should be an array`); TALLY.problems++; }
      allSets.push(s);
    }
  }

  // Cross-check against the dropdown manifest in config-main.js.
  const manifest = (() => {
    const sb = { console };
    vm.createContext(sb);
    try { vm.runInContext(configSrc, sb, { filename: 'config-main.js' }); } catch { /* reported above */ }
    return vm.runInContext('typeof MODULE_MANIFEST !== "undefined" ? MODULE_MANIFEST : []', sb) || [];
  })();
  const modulesWithSets = new Set(allSets.map(s => Number(s.moduleNum)));
  for (const m of manifest) {
    if (!modulesWithSets.has(m.num))
      { warn(`Module ${m.num} ("${m.name}") is in the dropdown manifest but has no Sets yet`); TALLY.warnings++; }
  }

  // The nav layer (progress strip, dropdown counts) reads per-module skill totals
  // from MODULE_MANIFEST's skillCount + skillIdRe WITHOUT loading module files, so
  // those two fields duplicate data that lives in the module files. Verify they
  // still match the real set-skills — see the sync rule in CLAUDE.md.
  const skillsByModule = new Map();     // moduleNum → [skill id, …]
  const seenSkillIds = new Map();       // moduleNum → Set of skill ids seen so far
  for (const s of allSets) {
    const n = Number(s.moduleNum);
    if (!skillsByModule.has(n)) skillsByModule.set(n, []);
    if (!seenSkillIds.has(n)) seenSkillIds.set(n, new Set());
    const seenInModule = seenSkillIds.get(n);
    const ids = (Array.isArray(s.skills) ? s.skills : []).map(sk => sk && sk.id).filter(Boolean);
    for (const id of ids) {
      if (seenInModule.has(id)) { err(`Module ${n} · set "${s.id}": duplicate skill id "${id}"`); TALLY.problems++; }
      else seenInModule.add(id);
    }
    skillsByModule.get(n).push(...ids);
  }
  for (const m of manifest) {
    if (!modulesWithSets.has(m.num)) continue;     // no sets yet (warned above)
    const ids = skillsByModule.get(m.num) || [];
    if (m.skillCount === undefined) { err(`Module ${m.num}: MODULE_MANIFEST is missing "skillCount"`); TALLY.problems++; }
    else if (ids.length !== m.skillCount)
      { err(`Module ${m.num}: MODULE_MANIFEST skillCount=${m.skillCount} but module-${m.num}.js has ${ids.length} set-skills — update config-main.js`); TALLY.problems++; }
    if (m.skillIdRe === undefined) { err(`Module ${m.num}: MODULE_MANIFEST is missing "skillIdRe"`); TALLY.problems++; continue; }
    let re = null;
    try { re = new RegExp(m.skillIdRe); }
    catch { err(`Module ${m.num}: skillIdRe "${m.skillIdRe}" is not a valid regex`); TALLY.problems++; }
    if (re) {
      const bad = ids.find(id => !re.test(id));
      if (bad) { err(`Module ${m.num}: skillIdRe "${m.skillIdRe}" doesn't match skill id "${bad}"`); TALLY.problems++; }
      // A regex that also matches another module's ids would double-count at runtime.
      for (const [other, otherIds] of skillsByModule) {
        if (other === m.num) continue;
        const clash = otherIds.find(id => re.test(id));
        if (clash) { err(`Module ${m.num}: skillIdRe "${m.skillIdRe}" also matches Module ${other}'s skill "${clash}" — would double-count`); TALLY.problems++; break; }
      }
    }
  }

  if (TALLY.problems === 0) ok(`${allSets.length} Sets across ${MODULE_FILES.length} modules — all valid`);
  checkI18nCompleteness(manifest, allSets, reviewsByModule, moduleSongsByModule);
  checkSongAdded(allSets, moduleSongsByModule);
  validateNoteBeats(allSets);
  checkMcAnswerTells(allSets);
  checkFrozenGradedMcs(allSets);
  checkMcShoutedAnswer(allSets);
  checkMcCatchAllDistractors(allSets);
  checkMcAnswerOnCard(allSets);
  checkPlaySeqStrings(allSets);
  checkTuningWarmupTag(allSets);
  checkSectionKindTitle(allSets);
  checkHiddenStepComments();
  return allSets;
}

/* ════════════════════════════════════════════════════════════════════
   1r. TUNING-WARMUP TAG ↔ TITLE — app.js's isTuningWarmupSection() drops
   these sections from the ladder BEFORE sections are numbered, so every
   stored progress key in the 27 sets that carry one
   (`${set}-b-sec{gi}-{i}`) is a post-filter index. The predicate used to
   match the English title alone, which made a copy edit to that one
   string silently renumber every later section in those sets — moving
   students' done-marks, MC picks and written responses onto the wrong
   steps, with nothing to notice it.

   The predicate now matches `kind: 'tuning-warmup'` and keeps the title
   as a backstop. That only helps while the two agree, so assert both
   directions: a section titled like a tuning warm-up must carry the tag,
   and a tagged section must still be titled that way. Retitling one is
   then a two-line edit that fails loudly if half-done, instead of a
   one-line edit that corrupts progress quietly.
   ════════════════════════════════════════════════════════════════════ */
const TUNING_WARMUP_TITLE = 'Warm-up — tuning check (Module 1)';
const TUNING_WARMUP_COUNT = 27;
function checkTuningWarmupTag(allSets) {
  head('1r. Tuning warm-up sections carry their kind tag');
  let bad = 0, tagged = 0;
  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const sections = (w.stations[stId] || {}).sections || [];
      sections.forEach((sec, si) => {
        const where = `${w.id} · station "${stId}" · section ${si + 1}`;
        const looksLikeWarmup = /^Warm-?up\s*[—-]\s*tuning check/i.test(sec.title || '');
        if (sec.kind === 'tuning-warmup') {
          tagged++;
          if (sec.title !== TUNING_WARMUP_TITLE) {
            err(`${where}: tagged 'tuning-warmup' but titled "${sec.title}" — app.js keeps the exact title as a backstop, so update both or neither`);
            TALLY.problems++; bad++;
          }
        } else if (looksLikeWarmup && Number(w.moduleNum) !== 1) {
          err(`${where}: looks like a tuning warm-up ("${sec.title}") but has no kind:'tuning-warmup' — without the tag it is filtered by title alone, and every later section's progress keys ride on that string`);
          TALLY.problems++; bad++;
        }
      });
    }
  }
  /* Pinned. Both branches above pass if a section's title AND its tag are
     removed in the same edit — which is precisely the state that breaks
     things: isTuningWarmupSection() stops filtering it, and every later
     section in that station shifts its positional progress keys. Only a
     deliberate edit to this number can lower the total. */
  if (tagged !== TUNING_WARMUP_COUNT) {
    err(`${tagged} sections carry kind:'tuning-warmup', expected ${TUNING_WARMUP_COUNT} — if a warm-up was genuinely added or removed, update TUNING_WARMUP_COUNT in checks.mjs in the same commit. A drop usually means a section lost its tag AND its title together, which silently reshuffles every later progress key in that station.`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`${tagged} tuning warm-up sections tagged and titled consistently`);
}

/* ════════════════════════════════════════════════════════════════════
   1ad. RENDER-TIME SECTION KIND ↔ TITLE — Today-first work order, Phase 3.
   Four more `kind` values (take-to-song, routine, ear-spark, reflection)
   now drive visibleSections() in app.js, same render-time-hiding mechanism
   1r protects for tuning-warmup. Module 2 alone shipped one-way (kind ⇒
   title only) while the rest of the course was still untagged; now that
   every module (1, 3–13) is tagged too (step 2 of the work order), this
   checks BOTH directions, same shape as 1r: a tagged section must have the
   matching title, AND a section titled like one of these must carry the
   kind — so a title copy-edit and a dropped tag are equally loud instead
   of one of them silently reshuffling every later section's progress keys
   in that station.
   ════════════════════════════════════════════════════════════════════ */
const KIND_TITLE_TABLE = [
  { kind: 'take-to-song', titles: ['Take It to a Song'] },
  { kind: 'routine', titles: [
    'My Practice Routine — weekly check-in (never graded)',
    'My Practice Routine — session check-in (never graded)',   // Module 1's variant
  ] },
  { kind: 'ear-spark', titles: ['Ear Spark — optional ear bonus'] },
  { kind: 'reflection', titles: ['Checkpoint', 'Wrap-Up'] },
];
const TITLE_TO_KIND = new Map(KIND_TITLE_TABLE.flatMap(r => r.titles.map(t => [t, r.kind])));
// Pinned per kind — a drop usually means a section lost its kind tag while
// keeping its title (or vice versa via a copy-paste), which is exactly the
// silent-renumber risk this ratchet exists to catch. Only a deliberate
// widening (a set gains a genuinely new one of these sections) or
// narrowing (Phase 3's step-level hiding removes one) should move these.
const KIND_TITLE_COUNTS = { 'take-to-song': 29, 'routine': 5, 'ear-spark': 7, 'reflection': 62 };
function checkSectionKindTitle(allSets) {
  head('1ad. Render-time section kind ↔ title');
  let bad = 0;
  const counts = {};
  for (const { kind } of KIND_TITLE_TABLE) counts[kind] = 0;
  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const sections = (w.stations[stId] || {}).sections || [];
      sections.forEach((sec, si) => {
        const where = `${w.id} · station "${stId}" · section ${si + 1}`;
        const expectedKind = TITLE_TO_KIND.get(sec.title);
        if (sec.kind && sec.kind in counts) {
          counts[sec.kind]++;
          const row = KIND_TITLE_TABLE.find(r => r.kind === sec.kind);
          if (!row.titles.includes(sec.title)) {
            err(`${where}: kind:'${sec.kind}' but titled "${sec.title}" — expected one of ${row.titles.map(t => `"${t}"`).join(' / ')}`);
            TALLY.problems++; bad++;
          }
        } else if (expectedKind) {
          err(`${where}: titled "${sec.title}" but has no kind:'${expectedKind}' tag — without it visibleSections() won't hide it, and it silently renumbers every later section's progress keys once it eventually is tagged`);
          TALLY.problems++; bad++;
        }
      });
    }
  }
  for (const kind of Object.keys(KIND_TITLE_COUNTS)) {
    if (counts[kind] !== KIND_TITLE_COUNTS[kind]) {
      err(`${counts[kind]} sections carry kind:'${kind}', expected ${KIND_TITLE_COUNTS[kind]} — if this kind was genuinely added to (or removed from) a set, update KIND_TITLE_COUNTS in checks.mjs in the same commit.`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`${Object.values(counts).reduce((a, b) => a + b, 0)} render-time-hidden sections tagged and titled consistently`);
}

/* ════════════════════════════════════════════════════════════════════
   1ae. HIDDEN STEPS NAME THEIR ACTIVITY — every `hidden: true` step
   (Today-first work order, Phase 3: a song preview a class activity now
   teaches) carries a `// ... ca-<n>` comment on the line directly above it.
   A hidden step is otherwise a step with no visible explanation for why —
   the next person reading the module file (including a future audit) has
   nothing to tell them it's deliberate, let alone which activity replaced
   it. Mechanical: a line-above-line text check, not a data-shape one.
   Since 2026-10-16 a step can also be hidden because it was TRIMMED (the
   Module 3 clean-up: a frozen module can't delete a step without moving
   every key after it, so `hidden` is how a step comes out). The reason
   then reads "Hidden YYYY-MM-DD (...)" instead of naming an activity. The
   comment block directly above (consecutive // lines) must carry one of
   the two; a bare `hidden: true` still fails.
   ════════════════════════════════════════════════════════════════════ */
function checkHiddenStepComments() {
  head('1ae. Hidden steps carry a // ca-<n> or // Hidden <date> reason');
  let bad = 0, hiddenCount = 0;
  for (const file of MODULE_FILES) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      if (!/^\s*hidden:\s*true\s*,?\s*$/.test(line)) return;
      hiddenCount++;
      const block = [];
      for (let k = li - 1; k >= 0 && /^\s*\/\//.test(lines[k]); k--) block.unshift(lines[k].trim());
      const why = block.join(' ');
      if (!block.length || !(/\bca-\d+\b/.test(why) || /\bHidden \d{4}-\d{2}-\d{2}\b/.test(why))) {
        err(`${file}:${li + 1}: 'hidden: true' with no "// ... ca-<n>" or "// Hidden YYYY-MM-DD (why)" comment directly above it — say which class activity now teaches this step, or why it was trimmed`);
        TALLY.problems++; bad++;
      }
    });
  }
  if (hiddenCount === 0) { warn('no hidden:true steps found yet — 1ae has nothing to check'); TALLY.warnings++; return; }
  if (bad === 0) ok(`${hiddenCount} hidden steps all carry a // ca-<n> or // Hidden <date> reason above them`);
}

/* ════════════════════════════════════════════════════════════════════
   1c. NOTE "beats" SHAPE — tab.notes and playSeq.notes entries may
   optionally carry { beats: N } (or, for tab notes, a bare beats field
   alongside string/fret/midi) so a demo can hold a note longer than one
   beat. Default is 1 and every existing entry omits it, so this only
   fires on the new field — nothing else about note shape is checked.
   ════════════════════════════════════════════════════════════════════ */
/* A tab note may also carry `finger` — the fretting finger, drawn in a circle
   under the staff in place of the note name (Finger Gym convention, 2026-08-28).
   Only 1-4 are fingers; a 0 (open) or a 5 is a typo, or a fret number pasted
   into the wrong field. Shared by the module-file walk here and the
   class-activities walk further down. */
function checkFinger(where, n) {
  if (n && n.finger !== undefined && !(Number.isInteger(n.finger) && n.finger >= 1 && n.finger <= 4))
    { err(`${where}: "finger" ${JSON.stringify(n.finger)} is not a fretting finger 1-4`); TALLY.problems++; }
}
function validateNoteBeats(allSets) {
  head('1c. Note "beats" / "finger" field shape');
  const checkBeats = (where, n) => {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return;
    if (n.beats !== undefined && !(typeof n.beats === 'number' && n.beats > 0))
      { err(`${where}: "beats" should be a positive number`); TALLY.problems++; }
    checkFinger(where, n);
  };
  const checkTabNotes = (where, notes) => {
    (notes || []).forEach((n, i) => checkBeats(`${where} · notes[${i}]`, n));
  };
  const checkTab = (where, tabSpec) => {
    if (!tabSpec) return;
    if (Array.isArray(tabSpec.phrases)) tabSpec.phrases.forEach((p, pi) => checkTabNotes(`${where} · phrases[${pi}]`, p.notes));
    else checkTabNotes(where, tabSpec.notes);
  };
  const checkPlaySeq = (where, ps) => {
    if (!ps || !Array.isArray(ps.notes)) return;
    ps.notes.forEach((n, i) => checkBeats(`${where} · notes[${i}]`, n));
  };

  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const st = w.stations[stId];
      const sections = st.sections || (st.steps ? [{ title: '', steps: st.steps }] : []);
      sections.forEach(sec => {
        (sec.steps || []).forEach((step, sti) => {
          const stepWhere = `set "${w.id}" · station "${stId}" · step ${sti + 1}`;
          checkTab(`${stepWhere} · tab`, step.tab);
          if (Array.isArray(step.tabs)) step.tabs.forEach((t, ti) => checkTab(`${stepWhere} · tabs[${ti}]`, t));
          checkPlaySeq(`${stepWhere} · playSeq`, step.playSeq);
        });
      });
    }
    if (Array.isArray(w.skills)) {
      w.skills.forEach(sk => {
        if (sk.practice && sk.practice.type === 'playSeq') checkPlaySeq(`set "${w.id}" · skill "${sk.id}" · practice`, sk.practice);
      });
    }
  }

  if (TALLY.problems === 0) ok('all note "beats" / "finger" fields (where present) are valid');
}

/* ════════════════════════════════════════════════════════════════════
   1h. MC ANSWER-LENGTH TELLS — a keyed choice that stands out by
   LENGTH lets students guess without knowing the material. Two sweeps
   (2026-07-31, 2026-08-01) found and fixed the longest-answer form by
   hand; this makes it structural. Flags any 3+-choice MC, in EITHER
   language, whose keyed answer is strictly longest OR strictly
   shortest, by ≥1.3× and ≥8 characters.

   The shortest form was added 2026-09-05, after an audit found five
   cards where the right answer was the conspicuously short one — "Thumb"
   among three "... finger" options, "vi–I–ii–IV" among three numeral
   strings that each carried their reasoning. Same tell, mirrored, and
   the original check couldn't see it.

   Both bounds need the ≥8-character floor as well as the ratio: without
   it, one-word answers ("Em" against "G", 9 chars against 5) trip a
   ratio test constantly and mean nothing to a student.

   Fix by giving the odd one out the same level of detail as the rest —
   not by padding with filler.
   ════════════════════════════════════════════════════════════════════ */
function checkMcAnswerTells(allSets) {
  head('1h. MC answer-length tells');
  const RATIO = 1.3, MIN_DIFF = 8;
  let total = 0, bad = 0;

  const checkLang = (choices, answer, where, lang) => {
    const lens = choices.map(c => String(c).length);
    const key = lens[answer];
    const others = lens.filter((_, i) => i !== answer);
    const shortest = Math.min(...others);
    if (key < shortest && shortest >= RATIO * key && shortest - key >= MIN_DIFF) {
      err(`${where} [${lang}]: keyed answer is the giveaway-shortest choice (${key} vs ${shortest} chars) — "${String(choices[answer]).slice(0, 50)}…"`);
      TALLY.problems++; bad++;
    }
    const second = Math.max(...others);
    if (key > second && key >= RATIO * second && key - second >= MIN_DIFF) {
      err(`${where} [${lang}]: keyed answer is the giveaway-longest choice (${key} vs ${second} chars) — "${String(choices[answer]).slice(0, 50)}…"`);
      TALLY.problems++; bad++;
    }
  };
  const checkMc = (mc, where) => {
    if (!mc || mc.type !== 'mc' || !Array.isArray(mc.choices) || typeof mc.answer !== 'number') return;
    if (mc.choices.length < 3 || !mc.choices[mc.answer]) return;
    total++;
    checkLang(mc.choices, mc.answer, where, 'en');
    if (Array.isArray(mc.choices_es) && mc.choices_es.length === mc.choices.length)
      checkLang(mc.choices_es, mc.answer, where, 'es');
  };
  const walk = (obj, where) => {
    if (!obj || typeof obj !== 'object') return;
    if (obj.type === 'mc') checkMc(obj, where);
    for (const [k, v] of Object.entries(obj)) {
      if (k.endsWith('_es')) continue;
      if (v && typeof v === 'object') walk(v, where);
    }
  };
  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const st = w.stations[stId];
      const sections = st.sections || (st.steps ? [{ steps: st.steps }] : []);
      sections.forEach(sec => (sec.steps || []).forEach((step, i) =>
        walk(step, `set "${w.id}" · station "${stId}" · step ${i + 1}`)));
    }
    (Array.isArray(w.skills) ? w.skills : []).forEach(sk =>
      walk(sk && sk.practice, `set "${w.id}" · skill "${sk && sk.id}" · practice`));
  }
  if (bad === 0) ok(`no answer-length tells across ${total} MCs (checked in both languages)`);
}
function gradedMcFingerprint(mc) {
  return createHash('sha256')
    .update(JSON.stringify({ choices: mc.choices, choices_es: mc.choices_es, answer: mc.answer }))
    .digest('hex').slice(0, 16);
}
function checkFrozenGradedMcs(allSets) {
  head(`1ap. Keyed MC choices frozen through Module ${FROZEN_MC_THROUGH_MODULE}`);
  let bad = 0;
  const seen = {};
  for (const w of allSets) {
    if (!(Number(w.moduleNum) <= FROZEN_MC_THROUGH_MODULE)) continue;
    for (const stId of Object.keys(w.stations || {})) {
      const st = w.stations[stId];
      const sections = st.sections || (st.steps ? [{ steps: st.steps }] : []);
      sections.forEach((sec, si) => (sec.steps || []).forEach((step, i) => {
        const r = step.response;
        if (!r || r.type !== 'mc' || !Array.isArray(r.choices)) return;
        // Keyed on WHERE the MC lives, never on what it says — the wording is
        // the thing under guard, so it can't also be the identity.
        const key = `${w.id}·${stId}·sec${si}·step${i}`;
        const fp = gradedMcFingerprint(r);
        seen[key] = fp;
        const pinned = FROZEN_MC_FINGERPRINTS[key];
        if (pinned === undefined) {
          err(`${key} — "${step.label}": keyed MC in Module ${w.moduleNum} is not pinned. Students may already have answered it; add its fingerprint to FROZEN_MC_FINGERPRINTS in checks.mjs.`);
          TALLY.problems++; bad++;
        } else if (pinned !== fp) {
          err(`${key} — "${step.label}": FROZEN keyed MC changed (${pinned} → ${fp}). Students store their pick as the choice TEXT, so every answer already given to this card is orphaned — it renders as "answered, nothing selected". Reword only with an old→new map in the renderer (response.renamedChoices); module progress is never wiped, so there is no reset to wait for (skill summer-reset).`);
          TALLY.problems++; bad++;
        }
      }));
    }
  }
  for (const key of Object.keys(FROZEN_MC_FINGERPRINTS)) {
    if (!(key in seen)) {
      err(`${key}: pinned keyed MC no longer exists — a frozen card was removed or moved, which orphans its stored answers too.`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`${Object.keys(seen).length} keyed MCs in Modules 1–${FROZEN_MC_THROUGH_MODULE} match their pinned choices`);
  else console.log(`  ${C.dim}current fingerprints:\n${Object.entries(seen).map(([k, v]) => `    '${k}': '${v}',`).join('\n')}${C.reset}`);
}

/* ════════════════════════════════════════════════════════════════════
   MC GIVEAWAY DETECTORS (1at / 1au / 1av) — added 2026-09-20 after a
   sweep of Modules 7–13 found 47 questions a student could answer
   without knowing the material. All three walk the same surface: every
   MC in the course, graded and practice, in both languages.

   Shared helper — the strings that render on the SAME card as an MC,
   so a detector can ask "was the answer already on screen?".
     · a KEYED MC lives on a lesson step: its label, text, hint, stuck
       and levelUp all render around it (buildLesson in app.js).
     · a PRACTICE MC lives on a skill: buildChecklist prints the skill's
       `text` as an always-visible .sk-label right above the practice
       button (app.js:5140), and `gotItWhen` behind the #gi-<id> fold.
   ════════════════════════════════════════════════════════════════════ */
function mcCards(allSets) {
  const out = [];
  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const st = w.stations[stId];
      const sections = st.sections || (st.steps ? [{ steps: st.steps }] : []);
      sections.forEach((sec, si) => (sec.steps || []).forEach((step, i) => {
        if (!step.response || step.response.type !== 'mc') return;
        /* `parts` keeps each field on its own (1av clause (d) measures how
           near a word sits, and the end of the label is not "next to" the
           start of the text); `visible` is the same fields joined. */
        const parts = ['label', 'text', 'hint', 'stuck', 'levelUp'].map(f => step[f] || '');
        const parts_es = ['label_es', 'text_es', 'hint_es', 'stuck_es', 'levelUp_es'].map(f => step[f] || '');
        out.push({
          key: `${w.id}·${stId}·sec${si}·step${i}`, moduleNum: Number(w.moduleNum), kind: 'graded',
          label: step.label, mc: step.response,
          parts, parts_es, visible: parts.join(' '), visible_es: parts_es.join(' '),
        });
      }));
    }
    (Array.isArray(w.skills) ? w.skills : []).forEach(sk => {
      if (!sk || !sk.practice || sk.practice.type !== 'mc') return;
      const parts = [sk.text || '', sk.gotItWhen || ''], parts_es = [sk.text_es || '', sk.gotItWhen_es || ''];
      out.push({
        key: `skill ${sk.id}`, moduleNum: Number(w.moduleNum), kind: 'practice',
        label: sk.text, mc: sk.practice,
        parts, parts_es, visible: parts.join(' '), visible_es: parts_es.join(' '),
      });
    });
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════════
   1at. THE KEYED CHOICE IS THE ONLY ONE SHOUTING — a choice that
   emphasises a word in CAPITALS when none of its neighbours do is a
   free answer: the student scans for the shouted word and never reads
   the question. A 2026-09-20 sweep found 8, all in Modules 7–12
   ("On the BACK of the neck", "then HAMMER onto fret 7", "contains
   ALL the chords").

   No allowlist and no innocent twin: chord symbols, note names, Roman
   numerals and the handful of real acronyms are excluded by NOT_SHOUT,
   and anything left is emphasis, which CLAUDE.md already says belongs
   at render time rather than in content. The fix is to drop the caps —
   or, where the emphasis genuinely teaches a contrast, to mirror it
   into the distractor it contrasts with (m10w2's relative/parallel
   pair does exactly that).

   Prompts are NOT scanned: a shouted word there ("which STRING?") is
   site convention and gives nothing away.
   ════════════════════════════════════════════════════════════════════ */
const NOT_SHOUT = /^(?:TAB|BPM|[A-G]|I{1,3}|IV|V|VI{1,2}|X|XX|EADGBE|DAH|ONE|TWO|OK|PDF|USA|AC|DC)$/;
function checkMcShoutedAnswer(allSets) {
  head('1at. Keyed MC choice is the only one shouting a word');
  let bad = 0, total = 0;
  const shouts = c => [...String(c).matchAll(/\b[A-Z]{2,}\b/g)].map(m => m[0]).filter(x => !NOT_SHOUT.test(x));
  for (const card of mcCards(allSets)) {
    for (const [lang, arr] of [['en', card.mc.choices], ['es', card.mc.choices_es]]) {
      if (!Array.isArray(arr) || arr.length < 3 || typeof card.mc.answer !== 'number') continue;
      total++;
      const withCaps = arr.map((c, i) => (shouts(c).length ? i : -1)).filter(i => i >= 0);
      if (withCaps.length === 1 && withCaps[0] === card.mc.answer) {
        err(`${card.key} [${lang}] — "${card.label}": the keyed choice is the ONLY one emphasising a word (${shouts(arr[card.mc.answer]).join(', ')}) — "${String(arr[card.mc.answer]).slice(0, 60)}". A student can find the answer by scanning for the capitals. Drop the caps, or mirror the emphasis into the distractor it contrasts with.`);
        TALLY.problems++; bad++;
      }
    }
  }
  if (bad === 0) ok(`no keyed-choice emphasis tells across ${total} MC choice lists (both languages)`);
}

/* ════════════════════════════════════════════════════════════════════
   1au. NEVER-CORRECT DISTRACTORS — "It doesn't matter", "Either works
   equally well", "Nothing at all, ever", "Any string you like", "You
   can't". A student who has learned nothing but how tests are written
   crosses these off for free, so a four-choice question quietly becomes
   a two-choice one. The 2026-09-20 sweep found 30 across 26 MCs.

   ── WHY THIS ONE HAS AN ALLOWLIST AND 1at DOESN'T ──
   .claude/rules/code-hygiene.md: "Reach for a whitelist over a blacklist
   whenever the banned word has an innocent twin." Several of these are real beginner
   beliefs, not filler — m5w1-s6's "Never repeating anything" is the
   plausible OPPOSITE of its keyed "repeat an idea, vary it, leave
   space", and m11w2-s6's "Can't tell from chords alone" is what a
   cautious student genuinely answers. Those are the best distractors on
   their cards, so the phrase list alone cannot decide. MC_CATCHALL_ALLOW
   holds every reviewed exception as `<card key>|<choice index>|<lang>`;
   anything not on it fails the push.

   The KEYED choice is never scanned — exactly two in the course contain
   an absolute ("At exactly the same time", "Never breaks at performance
   tempo") and both are correct. Neither are prompts or explains, where
   "the thumb never stops" is ordinary teaching.

   Entries below in Modules 1–6 are pre-existing and were reviewed, not
   fixed: Module 1–2 keyed MCs are frozen (see 1ap), and the rest were
   out of that sweep's scope. `w2·b·sec0·step0|2` is a genuine defect
   deferred to the reset — see CLAUDE.md's "Summer reset list".
   ════════════════════════════════════════════════════════════════════ */
const MC_CATCHALL_EN = /it doesn'?t matter|either [^.]{0,12}works|equally well|any [^.]{0,20}you like|whichever [^.]{0,20}(?:you like|happens)|as long as you|at random|wherever it|\bnever\b|\balways\b|can'?t be|you can'?t|it isn'?t|it can'?t|exactly the same|nothing at all|only ever|automatically|just pick one|your choice|doesn'?t play at all|can'?t tell/i;
const MC_CATCHALL_ES = /no importa|da igual|cualquier [^.]{0,25}quieras|al azar|donde sea|\bnunca\b|\bsiempre\b|jamás|no se puede|exactamente lo mismo|funciona igual/i;
const MC_CATCHALL_ALLOW = new Set([
  'w2·b·sec0·step0|2|en',        // "It doesn't matter which way" — FROZEN graded (1ap); on the Summer reset list
  'w2·b·sec0·step0|2|es',        //   same card, Spanish twin
  'skill m3w1-s3|1|en',          // "only ever hit the two strings you want" — a real beginner belief about aim
  'skill m5w1-s6|2|en',          // "Never repeating anything" — the plausible opposite of the keyed answer
  'skill m5w1-s6|2|es',          //   same card, Spanish twin
  'm5w2·b·sec1·step0|3|en',      // "They sound exactly the same" — a genuine hammer-on misconception
  'skill m4w2-s5|3|es',          // "Al azar" — a real (wrong) way students pick a practice order
  'skill m11w2-s6|3|en',         // "Can't tell from chords alone" — what a cautious student really answers
  'skill m11w2-s6|3|es',         //   same card, Spanish twin
]);
function checkMcCatchAllDistractors(allSets) {
  head('1au. Never-correct catch-all distractors');
  let bad = 0, allowed = 0;
  for (const card of mcCards(allSets)) {
    for (const [lang, arr, re] of [['en', card.mc.choices, MC_CATCHALL_EN], ['es', card.mc.choices_es, MC_CATCHALL_ES]]) {
      if (!Array.isArray(arr) || typeof card.mc.answer !== 'number') continue;
      arr.forEach((c, i) => {
        if (i === card.mc.answer || !re.test(String(c))) return;
        const id = `${card.key}|${i}|${lang}`;
        if (MC_CATCHALL_ALLOW.has(id)) { allowed++; return; }
        err(`${card.key} [${lang}] choice ${i} — "${card.label}": never-correct catch-all distractor "${String(c).slice(0, 60)}". A student crosses it off without knowing anything. Replace it with a near-miss a real beginner might believe — or, if it IS one, add '${id}' to MC_CATCHALL_ALLOW with a reason.`);
        TALLY.problems++; bad++;
      });
    }
  }
  if (bad === 0) ok(`no unreviewed catch-all distractors (${allowed} reviewed exceptions allowed)`);
}

/* ════════════════════════════════════════════════════════════════════
   1av. THE ANSWER IS ALREADY ON THE CARD — the keyed choice repeats a
   phrase from text the same screen is already showing, and no
   distractor shares it. The student matches strings instead of knowing
   anything. This was the single biggest class in the 2026-09-20 sweep
   and the one every reviewer under-counted, because the leak is usually
   in the step's `hint` or the skill's own always-visible label rather
   than in the question.

   Matching is on 3-word content n-grams after stripping HTML and
   stopwords. Three clauses keep it honest:
     (a) the n-gram appears in the visible text,
     (b) it appears in NO distractor — a phrase shared with a distractor
         is common vocabulary, not a tell, and this clause is the whole
         discriminator,
     (c) it is absent from the prompt, which may legitimately repeat a
         term from the answer.
   Plus MC_LEAK_VOCAB: an n-gram made only of course vocabulary ("the
   low E", "on the fret") says nothing, so at least one token must come
   from outside that list.

   A card whose job IS to restate its own teaching (Module 1's tuner
   step, where the MC is a read-the-card check) goes in MC_LEAK_ALLOW,
   keyed `<card key>|<n-gram>`, the way JOURNEY_ALLOWED_DIFFS works.

   Hardened 2026-10-12: a keyed answer of 1–2 content words (139 of the
   486 choice lists after that day's review, one-letter answers aside —
   the run prints the live count) has no 3-word n-gram and was invisible; it is
   now matched whole (see the short-answer branch, which adds clause (d)).
   Roman numerals keep their case. The first run found 3 cards —
   m3w1-s1's label printed "(root + 5th)", m3w2-s5's printed "octave",
   m8w2-s2's gotItWhen said the ring finger "is hardest" — plus 2 by
   reading what clause (d) excuses: m8w1-s2's and m10w3-s1's gotItWhen
   each printed the whole lookup table its practice MC quizzed.
   Clause (d) was then too generous: it excused a card that named ANY
   distractor ANYWHERE, so "bright means major, dark and moody means
   minor" (m10w3-s4) and "name your strum as corcheas rectas" (m3w2-s6,
   Spanish) passed because the same card also said "major or minor" /
   "redondas, blancas, negras". It now judges each place the answer is
   printed by its nearest neighbours — see the short-answer branch.
   ════════════════════════════════════════════════════════════════════ */
const MC_LEAK_STOP = new Set((
  'the a an and or of to in on at it is are you your for that this from then than so no not but as be by ' +
  'can do does if into its just like make more most one only other out over same some such their them they ' +
  'very what when where which while who will would ' +
  /* Spanish stopwords matter as much as the English ones: without them an
     n-gram like "la nota trasteada" is two articles and a noun, and the check
     fires on ordinary grammar rather than on a leak. */
  'el la los las un una unos unas de del al en y o que se su sus lo le les por para con como es son esta ' +
  'estan ser estar hace hacer no ni mas muy ya si cuando donde cual cuales esto este esos esas tu tus mi ' +
  'mis te cada todo toda todos todas otro otra pero tambien solo entre sobre desde hasta cuerda cuerdas ' +
  /* "misma/mismo" joined 2026-10-12 as the twin of "same", which the English
     half has always had: "Pulsa la misma nota cerca del puente" put one more
     word between the answer and the alternative it sat beside than the
     English did, and clause (d) of 1av counts that distance. */
  'misma mismo mismas mismos'
).split(' '));
/* The Spanish half joined 2026-10-12: the list was English-only, so the
   Spanish twin of a vocabulary-only phrase counted as a leak — "Pulgar" was
   flagged on the very card where "Thumb" was not. */
const MC_LEAK_VOCAB = new Set(('string strings fret frets chord chords note notes beat beats bar bars play plays played playing thumb finger fingers barre pattern scale guitar hand strum strums low high open ' +
  'traste trastes acorde acordes nota notas tiempo tiempos compas compases toca tocar tocas pulgar dedo dedos cejilla patron escala guitarra mano rasgueo rasgueos rasguea grave aguda abierta abiertas').split(' '));
/* 1av clause (d) only: words too general to count as a card "naming" a
   distractor ("They sound identical", "Also major") or as the prompt's own
   cue word sitting beside the answer ("Which POWER chord…", "the same
   SHAPE", "slide along WITH him"). */
const MC_LEAK_GENERIC = new Set(('sound sounds same identical exactly also both neither none all different ' +
  'shape power with ' +
  'suena suenan igual iguales identicos exactamente tambien ambos ninguno ninguna todos diferente ' +
  'forma potencia').split(' '));
/* Every entry here is in Modules 1–6, which the 2026-09-20 sweep did not cover
   (it ran over 7–13). They are reviewed and deliberately carried, not tuned
   away — Modules 1–2's keyed MCs are frozen for good (1ap; module progress
   is never wiped), so two of them cannot be reworded without a one-time move
   (skill summer-reset). Clearing the rest is a
   separate job; when a module gets swept, delete its entries here first and
   let the check tell you what is left. */
const MC_LEAK_ALLOW = new Set([
  'w2·b·sec0·step4|high loosen peg',        // Module 1 tuner card — the MC IS the read-the-card check; FROZEN (1ap)
  'skill w2-s3|3 4 mm',                     // a string gauge; the skill label has to state it
  'skill m2w2-s6|behind middle finger',     // pre-existing Module 2 debt, outside the 7–13 sweep
  'skill m2w2-s6|menos detras dedo',        //   same card, Spanish twin
  /* The skill label IS the one-finger-per-fret rule ("index=1 … ring=3 …")
     and its practice MC asks which finger plays fret 3 — a read-the-card
     check, like the Module 1 tuner card. Taking the table out of the label
     would take the rule out of the skill, so the card is excused instead. */
  'skill m2w2-s2|ring 3',
  'skill m2w2-s2|anular 3',                 //   same card, Spanish twin
  'skill m5w2-s1|p mf f',                   // the skill label has to define p / mf / f to be teachable at all
]);
function checkMcAnswerOnCard(allSets) {
  head('1av. Keyed MC answer already printed on the same card');
  /* Strip accents BEFORE dropping punctuation — otherwise "más" becomes the two
     tokens "m" and "s" and every Spanish n-gram turns to noise.
     A Roman numeral keeps its CASE (2026-10-12): case is the whole answer in
     a numeral question — I–V–vi–IV and I–V–VI–IV are different progressions —
     and lower-casing everything made a keyed "I–V–vi–IV" share its n-grams
     with a "I–V–VI–IV" distractor, so clause (b) read it as vocabulary and
     the check could never fire on a numeral card. */
  const ROMAN = /^(?:I{1,3}|IV|VI{0,2}|i{1,3}|iv|vi{0,2})(?:7|maj7|dim|o)?$/;
  const words = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/<[^>]*>/g, ' ').replace(/[^A-Za-z0-9#]+/g, ' ')
    .split(' ').map(x => (ROMAN.test(x) ? x : x.toLowerCase()))
    .filter(x => x && !MC_LEAK_STOP.has(x));
  const grams = (a, n) => { const o = []; for (let i = 0; i + n <= a.length; i++) o.push(a.slice(i, i + n).join(' ')); return o; };
  const hasRun = (toks, run) => { for (let i = 0; i + run.length <= toks.length; i++) if (run.every((t, k) => toks[i + k] === t)) return true; return false; };
  let bad = 0, allowed = 0, total = 0, short = 0;
  for (const card of mcCards(allSets)) {
    for (const [lang, arr, vis] of [['en', card.mc.choices, card.visible], ['es', card.mc.choices_es, card.visible_es]]) {
      if (!Array.isArray(arr) || typeof card.mc.answer !== 'number' || !arr[card.mc.answer]) continue;
      total++;
      const visW = words(vis);
      if (!visW.length) continue;
      const promptW = words(lang === 'es' ? card.mc.prompt_es : card.mc.prompt);
      const distW = arr.filter((_, i) => i !== card.mc.answer).map(words);
      const keyW = words(arr[card.mc.answer]);
      let leaked;
      if (keyW.length >= 3) {
        const visG = new Set(grams(visW, 3));
        const promptG = new Set(grams(promptW, 3));
        const distG = new Set(distW.flatMap(d => grams(d, 3)));
        leaked = grams(keyW, 3).filter(g =>
          visG.has(g) && !distG.has(g) && !promptG.has(g) && g.split(' ').some(t => !MC_LEAK_VOCAB.has(t)));
      } else if (keyW.length && keyW.join('').length > 1) {
        /* A keyed answer of only 1–2 content words ("I–iii", "Fret 5",
           "An octave") has no 3-word n-gram at all, so until 2026-10-12 this
           check could never see one. Match it whole, word for word, under
           the same three clauses — on the card, in no distractor, not in the
           prompt — plus one more, because a short answer is usually a plain
           term the card has to use: (d) the card is LISTING the
           alternatives where it prints the answer. "Tell major from minor
           by ear" prints the keyed "Minor" and the distractor "Major" side
           by side; a student matching strings still has to choose, so that
           is vocabulary, not a tell.
           (d) is judged at EACH place the answer is printed, within one
           field, by its nearest neighbours (content words, stopwords
           dropped). That place is excused only when a distractor's own
           word — not shared with the keyed answer, not course vocabulary,
           not MC_LEAK_GENERIC — sits within 3 words of it, AND sits nearer
           than any CUE: a word the prompt uses that no distractor does. A
           tie goes against the card. So "call it major or minor before you
           check" is a list, while "bright means major, dark and moody means
           minor" pairs the answer with the prompt's own "moody … dark" and
           fails, and so does a lookup table ("index=1, middle=2, ring=3")
           whose prompt asks for fret 3 — a cue can sit INSIDE the keyed
           phrase. Cues are compared with a trailing plural "s" dropped, so
           "the nut is a real part; the hinge is not" or "…are real parts;
           the hinge is not" both answer "Which is NOT a part…". Until
           2026-10-12 one distractor word anywhere on the card excused every
           print of the answer, which is how m10w3-s4 and m3w2-s6 (Spanish)
           shipped. Known limit: the EN half of m3w2-s6 said "straight
           eighths" against a keyed "Eighth notes" — a different word form,
           which word-for-word matching does not see.
           A ONE-LETTER answer is skipped: a note letter is also a string
           and chord name ("the E and A strings", "low E"), so it collides
           with ordinary text on nearly every card — and for the same reason
           a one-letter prompt word is never a cue. */
        short++;
        const keySet = new Set(keyW);
        const plain = t => !MC_LEAK_VOCAB.has(t) && !MC_LEAK_GENERIC.has(t);
        const stem = t => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t);
        const distTok = distW.flat();
        const distStem = new Set(distTok.map(stem));
        const names = new Set(distTok.filter(t => !keySet.has(t) && plain(t)));
        const cues = new Set(promptW.filter(t => plain(t) && !/^[A-Za-z]$/.test(t) && !distStem.has(stem(t))).map(stem));
        const tellAt = (toks, at) => {
          const end = at + keyW.length - 1;
          const nearest = test => {
            let best = Infinity;
            for (let j = Math.max(0, at - 3); j <= Math.min(toks.length - 1, end + 3); j++) {
              const d = j < at ? at - j : j > end ? j - end : 0;
              if (d < best && test(toks[j])) best = d;
            }
            return best;
          };
          const toName = nearest(t => names.has(t)), toCue = nearest(t => cues.has(stem(t)));
          return !(toName <= 3 && toName < toCue);
        };
        const printed = (lang === 'es' ? card.parts_es : card.parts).map(words).some(toks => {
          for (let i = 0; i + keyW.length <= toks.length; i++)
            if (keyW.every((t, k) => toks[i + k] === t) && tellAt(toks, i)) return true;
          return false;
        });
        leaked = printed && !distW.some(d => hasRun(d, keyW)) && !hasRun(promptW, keyW) &&
          keyW.some(t => !MC_LEAK_VOCAB.has(t)) ? [keyW.join(' ')] : [];
      } else leaked = [];
      if (!leaked.length) continue;
      /* An allowlist entry excuses the CARD, not the phrase. A leaking answer
         usually overlaps its own card in several places at once, so a
         per-phrase exception would just surface the next n-gram and invite
         whoever is holding the push to paste that one in too. One reviewed
         decision per card is the honest unit. */
      if (leaked.some(g => MC_LEAK_ALLOW.has(`${card.key}|${g}`))) { allowed++; continue; }
      err(`${card.key} [${lang}] — "${card.label}": the keyed choice repeats "${leaked[0]}" from text already on screen (its ${card.kind === 'practice' ? 'skill label or gotItWhen' : 'step text or hint'}), and no distractor uses it. Reword whichever one you can — or add '${card.key}|${leaked[0]}' to MC_LEAK_ALLOW with a reason.`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`no keyed answers printed on their own card across ${total} MC choice lists (${short} of them 1–2-word answers matched whole; ${allowed} reviewed exceptions allowed)`);
}

/* ════════════════════════════════════════════════════════════════════
   1p. playSeq PITCHES MUST EXIST ON THE STRING THE STEP NAMES — a step
   whose wording names exactly one string, then plays a ▶ sequence
   containing a note BELOW that string's open pitch, is asking for a
   sound the student cannot produce there. On 2026-08-28 the Module 2
   Set 1 ear exercise shipped exactly that: the text moved from the low
   E string to the A string, the playSeq stayed on the old low-E
   transposition, and two of its seven notes (G2, F#2) sat below the
   open A string — unplayable, so the exercise could not be completed
   as written. 1b/1c validate playSeq SHAPE; nothing checked that the
   audio agreed with the prose. Only the physically-impossible case is
   flagged (below the open string); high frets, unnamed steps and
   steps naming several strings are left alone.
   ════════════════════════════════════════════════════════════════════ */
function checkPlaySeqStrings(allSets) {
  head('1p. playSeq pitches playable on the named string');
  const OPEN = { 'low e': 40, a: 45, d: 50, g: 55, b: 59, 'high e': 64 };
  const NAMES = { 40: 'low E', 45: 'A', 50: 'D', 55: 'G', 59: 'B', 64: 'high e' };
  let checked = 0, bad = 0;

  // Directions only: an <img alt> describes a diagram (often a scale box
  // spanning every string) and must not be read as "this step is on the D
  // string". Tags go too, so markup can't split a phrase.
  const prose = t => String(t).replace(/<img\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ');

  const namedStrings = raw => {
    const text = prose(raw);
    const found = new Set();
    // Plural "strings", or "the E or A string", means the step deliberately
    // spans more than one — there is no single string to judge the pitches against.
    if (/\bstrings\b/i.test(text)) return found;
    if (/\b[EADGBe]\s*(?:,|\/|\bor\b|\band\b)\s*[EADGBe][- ]string\b/.test(text)) return found;
    if (/\blow[ -]E[- ]string\b/i.test(text)) found.add(OPEN['low e']);
    if (/\bhigh[ -]e[- ]string\b/i.test(text)) found.add(OPEN['high e']);
    for (const m of text.matchAll(/\b([ADGB])[- ]string\b/g)) {
      if (/(?:low|high) $/i.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
      found.add(OPEN[m[1].toLowerCase()]);
    }
    // a bare "E string" could be either E — too ambiguous to judge
    if (/\bE[- ]string\b/.test(text) && !/(?:low|high)[ -]e[- ]string/i.test(text)) found.add(-1);
    return found;
  };

  for (const w of allSets) {
    for (const stId of Object.keys(w.stations || {})) {
      const st = w.stations[stId];
      const sections = st.sections || (st.steps ? [{ steps: st.steps }] : []);
      sections.forEach((sec, gi) => (sec.steps || []).forEach((step, i) => {
        const ps = step.playSeq;
        if (!ps || !Array.isArray(ps.notes) || !ps.notes.length) return;
        const pitches = ps.notes
          .map(n => (n && typeof n === 'object' ? n.midi : n))
          .filter(n => typeof n === 'number');
        if (!pitches.length) return;
        const strings = namedStrings([step.label, step.text, ps.label].filter(Boolean).join(' '));
        if (strings.size !== 1 || strings.has(-1)) return;   // unnamed, ambiguous, or crosses strings
        checked++;
        const open = [...strings][0];
        const low = Math.min(...pitches);
        if (low < open) {
          err(`set "${w.id}" · station "${stId}" · section ${gi + 1} · step ${i + 1}: playSeq drops to MIDI ${low}, below the open ${NAMES[open]} string (${open}) that its wording names — unplayable there`);
          TALLY.problems++; bad++;
        }
      }));
    }
  }
  if (bad === 0) ok(`${checked} single-string playSeq sequences all sit at or above their open string`);
}

/* ════════════════════════════════════════════════════════════════════
   1b. I18N COMPLETENESS — every module marked i18nComplete must have a
   real `_es` twin on every required student-facing field. This is what
   makes bilingual shipping automatic: once a module is flagged complete,
   it's structurally impossible to push new English-only content into it.
   See CLAUDE.md's "module/lesson content" i18n section — the field list
   here must track what app.js's tf() calls actually render (a field this
   check doesn't know about is a field a push can silently leave English).
   ════════════════════════════════════════════════════════════════════ */
function checkI18nCompleteness(manifest, allSets, reviewsByModule, moduleSongsByModule) {
  head('1b. Module-content i18n completeness');
  const completeModules = (manifest || []).filter(m => m.i18nComplete);
  if (!completeModules.length) { ok('no modules marked i18nComplete yet — nothing to enforce'); return; }

  const hasVal = v => v !== undefined && v !== null && v !== '';
  // `field` present on the English side but its `_es` twin missing/empty.
  const reqEs = (where, obj, field) => {
    if (!obj || !hasVal(obj[field])) return;
    if (!hasVal(obj[field + '_es'])) { err(`${where}: missing "${field}_es"`); TALLY.problems++; }
  };
  // Array field (e.g. mc choices) — the `_es` twin must exist with the same length.
  const reqEsArray = (where, obj, field) => {
    if (!obj || !Array.isArray(obj[field]) || obj[field].length === 0) return;
    const es = obj[field + '_es'];
    if (!Array.isArray(es) || es.length !== obj[field].length)
      { err(`${where}: "${field}_es" missing or length mismatch (expected ${obj[field].length} items)`); TALLY.problems++; }
  };

  for (const m of completeModules) {
    reqEs(`MODULE_MANIFEST[num=${m.num}]`, m, 'name');
    const sets = allSets.filter(s => Number(s.moduleNum) === m.num);
    if (!sets.length) { warn(`Module ${m.num} is marked i18nComplete but has no Sets loaded`); TALLY.warnings++; continue; }

    for (const w of sets) {
      const where = `module-${m.num}.js · set "${w.id}"`;
      reqEs(where, w, 'unit');
      reqEs(where, w, 'skillFocus');
      reqEs(where, w, 'subtitle');
      reqEs(where, w, 'checklistSub');

      for (const stId of Object.keys(w.stations || {})) {
        const st = w.stations[stId];
        const stWhere = `${where} · station "${stId}"`;
        reqEs(stWhere, st, 'title');
        reqEs(stWhere, st, 'tabTitle');
        reqEs(stWhere, st, 'tabSub');
        const sections = st.sections || (st.steps ? [{ title: '', steps: st.steps }] : []);
        sections.forEach((sec, si) => {
          const secWhere = `${stWhere} · section ${si + 1}`;
          reqEs(secWhere, sec, 'title');
          (sec.steps || []).forEach((step, sti) => {
            const stepWhere = `${secWhere} · step ${sti + 1}`;
            reqEs(stepWhere, step, 'label');
            reqEs(stepWhere, step, 'text');
            reqEs(stepWhere, step, 'hint');
            reqEs(stepWhere, step, 'stuck');
            reqEs(stepWhere, step, 'levelUp');
            if (step.response) {
              reqEs(stepWhere, step.response, 'prompt');
              if (step.response.type === 'short') reqEs(stepWhere, step.response, 'placeholder');
              reqEs(stepWhere, step.response, 'explain');
              reqEsArray(stepWhere, step.response, 'choices');
            }
            if (step.playSeq) reqEs(stepWhere, step.playSeq, 'label');
            if (step.video) reqEs(stepWhere, step.video, 'label');
            if (step.tab) { reqEs(stepWhere, step.tab, 'caption'); reqEs(stepWhere, step.tab, 'title'); }
            if (Array.isArray(step.tabs)) {
              step.tabs.forEach((t, ti) => {
                const tWhere = `${stepWhere} · tabs[${ti}]`;
                reqEs(tWhere, t, 'caption');
                reqEs(tWhere, t, 'title');
              });
            }
          });
        });
      }

      if (Array.isArray(w.songs)) {
        w.songs.forEach((s, i) => reqEs(`${where} · song "${s && s.name || i}"`, s, 'meta'));
      }
      if (Array.isArray(w.skills)) {
        w.skills.forEach(sk => {
          const skWhere = `${where} · skill "${sk && sk.id}"`;
          reqEs(skWhere, sk, 'text');
          reqEs(skWhere, sk, 'gotItWhen');
          if (sk.practice) {
            reqEs(skWhere, sk.practice, 'prompt');
            reqEsArray(skWhere, sk.practice, 'choices');
            if (sk.practice.type === 'playSeq' || sk.practice.type === 'fretboard' || sk.practice.type === 'chord') reqEs(skWhere, sk.practice, 'label');
            if (sk.practice.type === 'mc') reqEs(skWhere, sk.practice, 'explain');
          }
        });
      }
    }

    const mr = reviewsByModule.get(m.num);
    if (mr) {
      const where = `module-${m.num}.js · MODULE_REVIEWS[${m.num}]`;
      reqEs(where, mr, 'module');
      reqEs(where, mr, 'forward');
      reqEsArray(where, mr, 'assessItems');
      if (Array.isArray(mr.skills)) {
        mr.skills.forEach(sk => reqEs(`${where} · skill "${sk && sk.id}"`, sk, 'text'));
      }
    }

    // Module-level "🎵 Songs" list (modules 2–12 only — Module 1 uses per-Set
    // `songs:` arrays instead, already covered above). Rendered by
    // buildModuleSongs() into a `.module-songs` div that gets the same
    // translate="no" gate as the Set/Module-Review panels once i18nComplete.
    const ms = moduleSongsByModule.get(m.num);
    if (Array.isArray(ms)) {
      ms.forEach((s, i) => reqEs(`module-${m.num}.js · MODULE_SONGS[${m.num}][${i}] "${s && s.name || i}"`, s, 'meta'));
    }
  }

  if (TALLY.problems === 0) ok(`${completeModules.length} module${completeModules.length > 1 ? 's' : ''} marked i18nComplete — every required field has a Spanish twin`);
}

export { validateModules, checkFinger };
