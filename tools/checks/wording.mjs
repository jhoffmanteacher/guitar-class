/* tools/checks/wording.mjs — student-facing wording: numbered strings, blocked TAB sites, retired names, gone UI,
   lead-ins, slang, teacher speak, lick labels, watch ranges.
   Sections: 1j, 1k, 1n, 1n2, 1br, 1m, 1w, 1w-t, 1w2, 1i.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, warn, err, head, TALLY, MODULE_FILES, TAB_PAGES, decodeHtmlEntities, skipStringOrComment,
  stripJsComments } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   1j. NUMBERED STRINGS IN STUDENT-FACING TEXT — course convention
   (Jonathan, 2026-08-06): strings are named (low E · A · D · G · B ·
   high e; ES solfège cuerda Mi grave … mi aguda), never numbered. A
   2026-08-06 sweep converted ~90 instances across modules 4–8 and 12.
   The ONLY allowed form is a digit immediately anchored to its name —
   "string 6 (the low E)" / "cuerda 5 (la La)" — used where a card
   deliberately teaches chart numbering (two Module 7 MCs). Chord
   shorthand like xx4432 carries no "string/cuerda" word and never
   matches. Fix by naming the string, not by adding an anchor.
   ════════════════════════════════════════════════════════════════════ */
/* Anchored teaching exceptions are PINNED (2026-09-28 double-check): the
   reversed "(6th string)" anchor used to accept any parenthesised ordinal
   with no string name in front of it, and a count that only prints can
   grow without anyone noticing. Bump on purpose when a card legitimately
   adds one. 17 -> 53 on 2026-11-13: the six Journey pages' tuner buttons carry
   the app's screen-reader names (aria-label="Low E (6th string)" .. "High E
   (1st string)", the diagram.string* labels), 6 pages x 6. */
const NUMBERED_STRING_ANCHORS = 53;
function checkNumberedStrings() {
  head('1j. Numbered strings in student-facing text');
  const RE = /\b(?:string|strings|cuerda|cuerdas) [0-6]\b|\b[0-6](?:st|nd|rd|th)[\s-]+strings?\b|\b[0-6]\.?[ºª]\s+cuerdas?\b/gi;
  let bad = 0, anchored = 0;
  const files = [...MODULE_FILES, 'class-activities.js', 'i18n.js', 'config-main.js', ...TAB_PAGES.filter(f => f.endsWith('.html'))];
  for (const file of files) {
    const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, li) => {
      for (const m of line.matchAll(RE)) {
        const after = line.slice(m.index + m[0].length);
        const before = line.slice(Math.max(0, m.index - 12), m.index);
        const oldForm = /^(?:string|cuerda)/i.test(m[0]);   // "string 6" — the ordinal form starts with the digit
        if (/^ \((?:the|la|el) /.test(after)) { anchored++; continue; }   // "string 6 (the low E)" teaching anchor
        // "Low E (6th string)" — same anchor, reversed order. The string NAME
        // has to be right before the paren, or "the thin one (1st string)"
        // would count as anchored too.
        if (/(?:\b[ADGBE]|\be|\b(?:Mi|La|Re|Sol|Si)|aguda|grave)\s?\($/.test(before) && /^\)/.test(after)) { anchored++; continue; }
        // "the A string 4 times" — a named string followed by a count, not a
        // numbered string. Only for the old form: before an ordinal, a lone
        // "a" is the article ("Find a 5th string root"), not the A string.
        if (oldForm && /(?:\b[ADGBE]|\be|aguda|grave)\s$/.test(before)) continue;
        err(`${file}:${li + 1}: numbered string in student-facing text — "${line.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20).trim()}" (use the string's name)`);
        TALLY.problems++; bad++;
      }
    });
  }
  if (anchored !== NUMBERED_STRING_ANCHORS) {
    err(`1j: ${anchored} anchored numbered-string exception${anchored === 1 ? '' : 's'} found, but NUMBERED_STRING_ANCHORS pins ${NUMBERED_STRING_ANCHORS} — a new "(the low E)"-style anchor needs a deliberate bump (or is a numbered string hiding behind a paren)`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`no numbered strings in student-facing text (${anchored} anchored teaching exception${anchored === 1 ? '' : 's'} allowed, pinned)`);
}

/* ════════════════════════════════════════════════════════════════════
   1k. FILTER-BLOCKED TAB SITES BY NAME — student-facing text must not
   send students to a specific external TAB site. School Chromebooks
   filter them, so a named site is a dead end mid-challenge (Jonathan,
   2026-08-07). A 2026-08-07 sweep pulled 6 instances (3 EN/ES pairs)
   out of module-7.js. The cards still teach "find a TAB online" — it
   is naming the destination that breaks. Fix by describing what to
   look for (rhythm stems above the numbers), not where to go.
   ════════════════════════════════════════════════════════════════════ */
function checkBlockedTabSites() {
  head('1k. Filter-blocked TAB sites named in student-facing text');
  const RE = /songsterr|ultimate[\s-]?guitar/gi;
  let bad = 0;
  for (const file of [...MODULE_FILES, 'class-activities.js', 'i18n.js', 'index.html', ...TAB_PAGES]) {
    const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, li) => {
      for (const m of line.matchAll(RE)) {
        err(`${file}:${li + 1}: names a filter-blocked TAB site — "${line.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).trim()}" (describe what to look for, not which site)`);
        TALLY.problems++; bad++;
      }
    });
  }
  if (bad === 0) ok('no filter-blocked TAB sites named in student-facing text');
}

/* ════════════════════════════════════════════════════════════════════
   1n. RETIRED STATION WORDING — the classroom's three-group B/C
   rotation ended 2026-08-27 (Work Order 7). The room is two groups now
   (one with the teacher, one on the site), so a set renders as ONE
   linear ladder and nothing student-facing names a station. That sweep
   retired 208 instances: 94 "Station Wrap-Up", 104 "Cierre de la
   estación", 10 "Station wrap-up", plus the nav/search i18n keys.
   The mid-set reflection card is "Checkpoint" / "Punto de control";
   the end-of-set one is "Wrap-Up" / "Cierre".
   The DATA layer keeps `stations.b` / `stations.c` and their progress
   keys untouched, so this only looks at text students read — quoted
   string literals in the module files and i18n.js, and visible text in
   index.html / the Journey pages. Fix by naming the work, not the
   station. (The student tour was deleted rather than rewritten — it was
   the last surface still teaching the B/C model, and Jonathan is building a
   new one against the merged ladder.)
   ════════════════════════════════════════════════════════════════════ */
function checkRetiredStationWording() {
  head('1n. Retired station wording in student-facing text');
  const RE = /\b(?:Station|Estaci[oó]n)\s+[BC]\b|Station Wrap-?Up|Cierre de la estaci[oó]n/gi;
  let bad = 0;
  for (const file of [...MODULE_FILES, 'class-activities.js', 'i18n.js', 'index.html', ...TAB_PAGES]) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      if (/^\s*(\/\/|\*|\/\*|<!--)/.test(line)) return;   // a comment may still discuss the old model
      for (const m of line.matchAll(RE)) {
        err(`${file}:${li + 1}: retired station wording — "${line.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25).trim()}" (the ladder is one linear block; use Checkpoint / Wrap-Up)`);
        TALLY.problems++; bad++;
      }
    });
  }
  if (bad === 0) ok('no retired station wording in student-facing text');
}

/* ════════════════════════════════════════════════════════════════════
   1n2. ROTATION-STATION NAMES IN STUDENT-FACING TEXT — the sibling of
   1n. Where 1n bans the retired "Station B/C" labels, this bans the two
   places they named: the "computer station" and the "practice station".
   Since WO7 (2026-08-27) a set renders as ONE continuous ladder, so a
   card that says "you'll drill this at the practice station" points at a
   room layout the student cannot see. The station titles are not even
   rendered any more — buildLesson()'s seam divider keeps only what
   follows the em-dash ("Practice station — melodies & TAB" shows as
   "Now practice — melodies & TAB"), so the words reach nobody.

   The 2026-09-09 sweep rewrote 10 EN/ES pairs across modules 1, 2, 4, 7,
   8, 9 and 11 into ladder-relative wording — "further down this set",
   "earlier in this set", "in the challenges below" / "más adelante en
   esta unidad", "antes en esta unidad", "en los retos de abajo".
   Fix a relapse the same way: say where in the ladder, not which station.

   Scope is deliberately the two NAMES, not the word "station". Module 13
   uses "your station is clear" for the student's own work area during a
   restring — a different sense, still correct — and Spanish "estacionados"
   ("i-m-a stay parked") shares the stem. Banning the bare word would
   force a whitelist for both, which is exactly the fragile shape
   CLAUDE.md warns about; the two-name ban collides with neither.

   The `stations.b` / `stations.c` DATA and their `title` fields are
   untouched and out of scope — progress keys hang off them, and the
   titles are internal labels now. So the field list below deliberately
   omits `title`, and `\b` keeps `title` from matching inside `tabTitle`.

   HONEST LIMIT: this pins the two retired names, not every way of
   naming a place. "Over at the computers" would slip past. That is the
   same trade 1k and 1w make — catch the exact wording a sweep retired.
   ════════════════════════════════════════════════════════════════════ */
const STATION_NAME_RE =
  /\b(?:computer|practice)\s+stations?\b|\bestaci[oó]n(?:es)?\s+de\s+(?:computadora|pr[aá]ctica)\b/gi;
function checkStationNames() {
  head('1n2. Rotation-station names in student-facing text');
  const RE = STATION_NAME_RE;
  let bad = 0;
  const flag = (file, li, phrase) => {
    err(`${file}:${li + 1}: names a rotation station — "${phrase}" (the ladder is one block; say where in the set)`);
    TALLY.problems++; bad++;
  };

  /* Module content + class activities — student-facing authoring fields in
     BOTH languages. `title`/`title_es` are excluded on purpose (see above);
     Spanish matters as much as English here, since nothing else reads it. */
  const FIELD_RE = new RegExp(
    '\\b(?:text|hint|stuck|levelUp|gotItWhen|explain|forward|subtitle|meta|intro|note|label|prompt|placeholder|caption|sub|tabTitle|tabSub)' +
    '(?:_es)?:\\s*\'((?:\\\\.|[^\'\\\\])*)\'', 'g');
  for (const file of [...MODULE_FILES, 'class-activities.js']) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      for (const f of line.matchAll(FIELD_RE))
        for (const m of f[1].matchAll(RE)) flag(file, li, m[0]);
    });
  }

  /* i18n.js — both sides of each key. */
  const VAL_RE = /\b(?:en|es):\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
  try {
    readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n').forEach((line, li) => {
      for (const e of line.matchAll(VAL_RE))
        for (const m of (e[1] ?? e[2] ?? '').matchAll(RE)) flag('i18n.js', li, m[0]);
    });
  } catch { /* checked elsewhere */ }

  /* Shell + Journey pages — visible text and data-es alike. */
  for (const file of ['index.html', ...TAB_PAGES]) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      if (/^\s*<!--/.test(line)) return;
      for (const m of line.matchAll(RE)) flag(file, li, m[0]);
    });
  }

  if (bad === 0) ok('no rotation-station names in student-facing text');
}

/* ════════════════════════════════════════════════════════════════════
   1br. A STEP POINTS AT PAGE PARTS THAT NO LONGER RENDER (2026-10-25).
   Two places a step used to send students are gone:
     · the per-module Songs fold at the foot of a set page — removed with
       the per-set Songs tab (2026-08-27); MODULE_SONGS now reaches students
       only through the Songs page in the left menu and search;
     · the "song card at the bottom of this station" — every
       kind:'take-to-song' section, hidden since TAKE_TO_SONG_ENABLED went
       false (2026-10-18).
   The 2026-10-25 sweep of Modules 7–13 found four rendered steps still
   pointing at one or the other: m12w3's "this module's Songs section at
   the bottom of the page", m8w2's "the song card at the bottom of this
   station", and two that named a hidden step by its module — m10w2's
   "your full Bm barre shape from Module 7" and m12w2's "you already
   fingerpicked this verse in Module 8".

   This bans the wording of the first two kinds, in BOTH languages: every
   student-facing field 1w reads (STUDENT_VALUE_NAME_RE), every `*_es`
   field 1w-t reads (ES_VALUE_NAME_RE), and both sides of i18n.js, through
   readFieldStrings, matched on the UNESCAPED value with &nbsp; read as a
   space. Hidden sections are read too — the take-to-song switch can be
   turned back on, and the Songs fold would still be gone. Fix a relapse by
   putting the link in the step, or by naming where the thing really is:
   the Songs page (left menu), or a place in the ladder ("Set 3,
   Challenge 2").

   Widened the same day after review: "end of this set / module / page /
   station" and "al final de esta unidad" / "al final del módulo" (the
   Songs fold sat there too), "pestaña Canciones" / "sección Canciones"
   without the "de", and "tarjeta de la canción".

   Two innocent twins are carved out. "Whole Song card" (EN) / "tarjeta
   de La canción completa" (ES) is the real name of the whole-song
   play-along cards (ca-24…ca-28), which five class-activity steps send
   students to — so "song card" never matches after "whole", and the
   Spanish "tarjeta de (la) canción" never matches before "completa". The
   carve-out excuses only those words: "the Whole Song card at the bottom
   of this station" still fails on "bottom of this station". And it is
   plural "songs section/tab" only: a singular "song tab" is a song's TAB.
   One i18n.js key is excused (GONE_UI_I18N_OK, below).

   HONEST LIMIT: phrases only. A pointer at a hidden step by its module
   number ("you did this in Module 8") passes; only reading finds those.
   ════════════════════════════════════════════════════════════════════ */
const GONE_UI_RE = new RegExp(
  '(?<!whole[ -])\\bsong cards?\\b|\\bsongs (?:section|tab|fold)s?\\b' +
  '|\\bbottom of (?:this|the) (?:station|page)\\b|\\bend of (?:this|the) (?:station|page|set|module)\\b' +
  '|\\btarjetas? de (?:la )?canci[oó]n(?! completa)|\\b(?:secci[oó]n|pesta[ñn]a)(?: de)? canciones' +
  '|\\bal final de (?:esta|la) (?:estaci[oó]n|p[aá]gina|unidad)|\\bal final del (?:m[oó]dulo|set)',
  'gi');
/* review.assessPopNote's "the bottom of this page" is the Module Review
   popup, and that page does end in the section it names. */
const GONE_UI_I18N_OK = new Set(['review.assessPopNote']);
/* 17,801 values on 2026-10-25 (9,199 EN · 5,912 ES · 2,690 i18n.js). The
   floor sits ~4% under that: losing i18n.js or the Spanish pass, or a big
   module file, fails; ordinary rewording does not. Lower it on purpose
   when content is deleted on purpose. */
const GONE_UI_READ_FLOOR = 17000;
function checkGoneUiPointers() {
  head('1br. Steps that point at page parts that no longer render');
  let bad = 0, read = 0;
  const scan = (file, line, field, text) => {
    read++;
    // &nbsp; / U+00A0 count as a space: "Songs&nbsp;section" is the same pointer.
    const t = straightQuotes(text).replace(/&nbsp;|\u00a0/g, ' ');
    for (const m of t.matchAll(GONE_UI_RE)) {
      err(`${file}:${line}: ${field} points at a page part that no longer renders — "${m[0]}" (link it in the step, or name the Songs page or a place in the ladder)`);
      TALLY.problems++; bad++;
    }
  };
  /* English through 1w's field list, Spanish through 1w-t's (every `*_es`
     field), so each error names the field it is really in. */
  for (const file of STUDENT_VALUE_FILES) {
    for (const v of readFieldStrings(file, STUDENT_VALUE_NAME_RE) || [])
      if (!v.field.endsWith('_es')) scan(file, v.line, v.field, v.text);   // choices_es etc.: the ES pass reads them
    for (const v of readFieldStrings(file, ES_VALUE_NAME_RE) || []) scan(file, v.line, v.field, v.text);
  }
  /* i18n.js — both sides of every key but the one excused above. A key's
     values may sit on the lines after it, so the last key seen owns them. */
  try {
    let key = '';
    readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n').forEach((line, li) => {
      const k = /^\s*'([\w.-]+)'\s*:/.exec(line);
      if (k) key = k[1];
      if (GONE_UI_I18N_OK.has(key)) return;
      for (const re of [STUDENT_I18N_EN_RE, STUDENT_I18N_ES_RE])
        for (const e of line.matchAll(re)) scan('i18n.js', li + 1, `${key} ${re === STUDENT_I18N_EN_RE ? 'en' : 'es'}`, unescapeJs(e[1] ?? e[2] ?? ''));
    });
  } catch { /* checked elsewhere */ }
  /* A floor, not just "read anything": a reader that silently loses a file
     or a language still reads thousands of values. */
  if (read < GONE_UI_READ_FLOOR) { err(`1br read only ${read} values (floor ${GONE_UI_READ_FLOOR}) — the field reader has lost a file or a language`); TALLY.problems++; return; }
  if (bad === 0) ok(`no step points at the removed Songs fold or a hidden song card (${read} EN + ES values read, i18n.js included)`);
}

/* ════════════════════════════════════════════════════════════════════
   1m. NARRATIVE LEAD-INS IN STEP TEXT — a step's `text`/`text_es` opens
   directly with the verb, not an announcement that an instruction is
   coming. A 2026-08-24 sweep removed ~45 instances of a handful of
   recurring phrases across every module + class-activities.js
   (Jonathan): "Now …", "Try it …", "Listen for it …", "Ahora …". Not
   every narrative lead-in is mechanically detectable — that sweep also
   hand-rewrote plenty of one-off descriptive openers — but these
   specific phrases recur, so catch a relapse of exactly those.
   ════════════════════════════════════════════════════════════════════ */
function checkNarrativeLeadIns() {
  head('1m. Narrative lead-ins in step text');
  const FIELD_RE = /\b(text|text_es):\s*'((?:\\.|[^'\\])*)'/g;
  const LEAD_IN = /^(Now\b|Try it\b|Listen for it\b|Ahora\b)/;
  let bad = 0;
  for (const file of [...MODULE_FILES, 'class-activities.js']) {
    const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, li) => {
      for (const m of line.matchAll(FIELD_RE)) {
        const val = m[2];
        if (LEAD_IN.test(val)) {
          err(`${file}:${li + 1}: ${m[1]} opens with a narrative lead-in instead of the verb — "${val.slice(0, 50)}${val.length > 50 ? '…' : ''}"`);
          TALLY.problems++; bad++;
        }
      }
    });
  }
  if (bad === 0) ok('no narrative lead-ins at the start of step text');
}

/* ════════════════════════════════════════════════════════════════════
   1w. SLANG AND FIGURATIVE PHRASING IN STUDENT-FACING TEXT — copy tells
   students what happens: louder, quieter, higher, in front of,
   underneath. It does not describe a sound through a metaphor ("the
   band slams the loop; the lead flies over the top") or an informal
   idiom ("nail it", "for real", "rock solid"). The 2026-09-08 sweep
   rewrote ~120 such phrases across the six Song Journey pages, every
   module, class-activities.js and i18n.js; this catches a relapse of
   the exact phrases it retired.

   What this does NOT ban: standard music vocabulary the course defines
   in context — riff, lick, hook, loop, lap, solo, wah, slide,
   hammer-on, pull-off, palm-mute, chug, vamp, requinto, barre,
   pentatonic box, backing track, call and response, turnaround, fill,
   roll, groove, shuffle — nor the UI conventions ("Stuck?", "Level
   up", "Finger Gym", "You've got it when"), nor the figurative lick
   nicknames on the Journey pages ("the taunt", "the dive"), which are
   titles beside a diagram rather than instructions.

   The list is English, and so is nearly everything it reads: the HTML
   scan blanks every data-es="…" attribute before matching (keeping line
   numbers intact) and i18n.js is read through its `en:` values only. The
   module scan is the exception — STUDENT_VALUE_NAME_RE also names
   `choices_es` and `assessItems_es`, so those Spanish arrays ARE read
   against this English list (harmless, but not "exempt"); every other
   `_es` field is not read here. Spanish reassurance is 1w-t's job
   (TEACHER_PHRASES_ES).
   ════════════════════════════════════════════════════════════════════ */
const SLANG_PHRASES = [
  'slams the loop', 'flies over the top', 'straight out of the box', 'played bigger',
  'pure stomp', 'tore through', 'hit hard', 'out front', 'the whole ride', 'sneak them',
  'sneak the', 'steal them', 'sound like a record', 'for real', 'nail it',
  'the whole trick', 'the same trick', 'whisper-quiet', 'at a whisper', 'fights you',
  'fight the', 'toolkit', 'payoff', 'pays off', 'backbone', 'slam your', 'slam a finger',
  'rock solid', 'like a pro', 'wants to be played', 'dialed down', 'the boss',
  'big finish', 'gets bigger every time', 'skinny',
  /* Practice-chunks work order, 2026-09-19, item 3s — the nine sample
     phrases named in the work order (added as permanent guards whether or
     not this sweep's own content still has them) plus every additional
     idiom/figurative phrase the five Phase 3 content agents actually found
     and reworded in Modules 2–6 and class-activities.js. Deliberately NOT
     banning "two homes" or "top of the ladder" — content agents reworded
     one instance of each, but both turned out to be established,
     deliberately-defined site-wide terms predating this sweep (module-5/7/
     11's "Two Homes for F"; i18n.js's own tools.ladderMax metronome-ladder
     string and its module-4/6 companions — numbers as of the 2026-10-12
     Modules 4/5 swap), the same innocent-twin situation
     1w2's whitelist exists for. */
  'nine times out of ten', 'a hair toward the wire', 'park on just g5', 'park on the slide',
  'play it cold', 'read a lick cold', 'what will eat most of your practice time',
  'line them up like soldiers', 'disappear into it', 'pass line 100 bpm', 'rung 4',
  'read it cold', 'sight-read it cold', 'hearing it cold', 'park on just the f',
  "that one's free", 'trip up the neck', 'driving riff',
  'carries the whole job', 'holding the two bars out', 'the module bar', 'on call',
  'cold read', 'cold-read', 'feels like a punchline', 'parked in one place',
  'rushed at first, then locked in', 'runs on autopilot', 'test the names cold',
  /* Content-style backlog, 2026-09-26/27 follow-up sweep. "lives in/on/at/
     around/inside" and "live in/on/at/around" describe which string, key,
     fret or box a note/chord/riff belongs to using a figurative verb where
     the site's own convention elsewhere is the literal "is on/in" — ~45
     instances reworded across Modules 2, 4–12, class-activities.js and the
     Journey pages. Deliberately NOT banning "home"/"feels like home"/"home
     to <chord>" — that's a separate, established teaching device for the
     TONIC (module-11's "home chord" unit, mirrored by "back home to Am" in
     module-9/11 and the Watchtower Journey page), not this pattern; banning
     it would also hit "two homes", which 1w already carves out. "owns
     the"/"own the" is the matching verb for finger/string responsibility
     ("which finger owns the root note"); "rock-steady", "stay parked",
     "still fighting" and "rattle off" are single-family idioms found the
     same sweep. */
  'lives in', 'lives on', 'lives at', 'lives around', 'lives inside',
  'live in', 'live on', 'live at', 'live around',
  'owns the', 'own the',
  'rock-steady', 'stay parked', 'still fighting', 'rattle off',
  /* Language pass, 2026-10-25. The preposition list above let the same
     verb through with any other word after it — "the octave lives two
     strings toward the floor", "the intro lives up high", "the ball end
     lives under the bridge", "Part A lives down low", "a line living
     entirely at fret 5", "where each note lives" (i18n), "Where do IV and V
     live?" — eight found and reworded to is / goes / stays. So the bare
     verb is banned now: no student text uses "lives" or "living" in any
     other sense. Plain "live" stays legal ("live quiz", "Try it live"); its
     figurative prepositions are still listed above. "parked" joined for the
     same reason as "stay parked": "hand parked in 5th position", "parked at
     the semester's highest position" (both Journey pages). The Spanish twin
     ("la octava vive…") is SLANG_PHRASES_ES, below. "stays put" (seven
     uses, Modules 1, 4, 8, 9, 13 — "the guitar stays put on your leg")
     joined the same day: its Spanish twins were already the literal "se
     queda quieta / en su lugar", so English now says "stays still / in
     place" too. */
  'lives', 'living', 'parked', 'stays put', 'stay put',
];
/* Reviewed occurrences that stay, matched at their exact position the way
   TEACHER_PHRASE_ALLOW is. None today: the one entry (module-9.js's m9w3
   sight-reading card, "It lives entirely at frets 5–10") was reworded on
   2026-10-25. An unused entry only stands ready to excuse a new one, so add
   one only for a phrase that is genuinely right where it is. */
const SLANG_ALLOW = [];
/* Spanish figurative "vive / viven" for where a note, riff or chord sits —
   the twin of 'lives' above (eight found 2026-10-25: "la bolita vive debajo
   del puente", "¿Dónde viven el IV y el V?", "el riff vive en el mismo
   mundo…"). Matched on the accent-folded, lower-cased value with Unicode
   word edges, so "en vivo" and "vivir" are not hits. Read from every `_es`
   value, the es: side of i18n.js and every data-es attribute. */
const SLANG_PHRASES_ES = ['vive', 'viven'];
const SLANG_ALLOW_ES = [];   // none today — see SLANG_ALLOW
/* Hoisted to module scope so 1y can sweep exit-check item labels with the
   exact same list — 1w's own FIELD_RE has no `label`, and widening it would
   re-scan every module step label. matchAll clones the regex, so sharing one
   /g instance across checks carries no lastIndex state between them. */
/* "live in" is the figurative verb ("these notes live in the box"). The adjective "live" in front
   of the compound "in-class" is not it: "Live In-Class Games" is the whole-class game's name
   (Jonathan, 2026-11-13). So "live in" followed by a hyphen is not a hit; "live in the box",
   "lives in" and every other entry match as before. */
const SLANG_RE = new RegExp(
  '\\b(?:' + SLANG_PHRASES.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (p === 'live in' ? '(?!-)' : '')).join('|') + ')\\b',
  'gi');
/* Single-line field regexes. 1w and 1w-t no longer use these for module
   content (they read through readFieldStrings, below, since 2026-10-12);
   1bc/1bd still do. `choices` was the first ARRAY field — until 2026-09-20
   neither check could see inside it, which is how a banned phrase in an
   answer choice shipped while the identical phrase in its `explain` failed
   the push; `caption` and `label` joined 2026-09-26 (module-9.js's TAB
   cards shipped "cold-read" invisibly in both). The STUDENT_CHOICES_RE /
   STUDENT_CAPTION_RE line regexes were retired with the switch. */
const STUDENT_FIELD_RE =
  /\b(text|hint|stuck|levelUp|gotItWhen|explain|forward|subtitle|meta|intro|note|prompt|placeholder):\s*'((?:\\.|[^'\\])*)'/g;
const STUDENT_I18N_EN_RE = /\ben:\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
const STUDENT_I18N_ES_RE = /\bes:\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
const STUDENT_LABEL_RE = /\blabel:\s*'((?:\\.|[^'\\])*)'/g;

/* ════════════════════════════════════════════════════════════════════
   Shared value reader for 1w, 1w-t and 1bp (2026-10-12). The line regexes
   above only see a SINGLE-quoted value that opens and closes on ONE line,
   so until this date 1w and 1w-t never read:
     · a `choices: [` array whose elements sit on their own lines — about
       50 of them, nearly all graded "Watch:" MCs in Modules 1–8;
     · `assessItems` / `assessItems_es` (the Module Review's assessment
       list, app.js renderModuleReview) and exit-check `items`;
     · a double-quoted or template-literal value — module-13.js's nine
       `text: \`…\`` restringing cards.
   module-7.js's "Buzz a little — that's normal for this shape" sat in a
   multi-line choices array with 1w-t green because of exactly this.

   readJsString is 1bp's reader, hoisted so all three share one. The
   source is comment-stripped, then every string's CONTENTS are masked
   (maskJsStrings), so a field name is only matched in code — never inside
   another value's text. Each value is read as one literal plus any
   `+ 'literal'` pieces chained after it, or as every literal at any depth
   inside an array. Each piece reports its OWN line, and a piece reachable
   twice (a `label:` inside an `items:` array) is read once.
   ════════════════════════════════════════════════════════════════════ */
const readJsString = (src, i) => {   // src[i] is the opening quote
  const end = skipStringOrComment(src, i);
  return { text: unescapeJs(src.slice(i + 1, end - 1)), end };
};
function maskJsStrings(src) {
  let out = '';
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') {
      const end = Math.min(skipStringOrComment(src, i), src.length);
      out += c + src.slice(i + 1, end - 1).replace(/[^\n]/g, ' ') + src.slice(Math.max(i + 1, end - 1), end);
      i = end; continue;
    }
    out += c; i++;
  }
  return out;
}
const lineLookup = src => {
  const nl = [];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) nl.push(i);
  return idx => { let lo = 0, hi = nl.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (nl[mid] < idx) lo = mid + 1; else hi = mid; } return lo + 1; };
};
const isQuote = c => c === "'" || c === '"' || c === '`';
/* Every string value of every field whose name nameRe (global, group 1 =
   the field name, match ending at the value) finds in `file`. Returns
   [{ field, line, text }] with 1-based lines, or null if the file is
   missing. */
function readFieldStrings(file, nameRe) {
  let src;
  try { src = stripJsComments(readFileSync(join(ROOT, file), 'utf8')); } catch { return null; }
  const masked = maskJsStrings(src), lineAt = lineLookup(src), seen = new Set(), out = [];
  const take = (field, i) => {
    const s = readJsString(src, i);
    if (!seen.has(i)) { seen.add(i); out.push({ field, line: lineAt(i), text: s.text }); }
    return s.end;
  };
  for (const m of masked.matchAll(nameRe)) {
    const field = m[1];
    let i = m.index + m[0].length;
    if (isQuote(masked[i])) {
      for (;;) {                                 // a literal, then any `+ literal` / `+ NAME` chain
        let j = take(field, i), next = -1;
        for (;;) {
          const plus = /^\s*\+\s*/.exec(masked.slice(j, j + 200));
          if (!plus) break;
          j += plus[0].length;
          if (isQuote(masked[j])) { next = j; break; }
          const id = /^[A-Za-z_$][\w$]*/.exec(masked.slice(j, j + 200));
          if (!id) break;
          j += id[0].length;
        }
        if (next < 0) break;
        i = next;
      }
    } else if (masked[i] === '[') {
      for (let depth = 0; i < src.length; i++) {
        const c = masked[i];
        if (isQuote(c)) { i = take(field, i) - 1; continue; }
        if (c === '[') depth++;
        else if (c === ']' && --depth === 0) break;
      }
    }
  }
  return out;
}
/* The student-facing fields 1w and 1w-t read in module files and
   class-activities.js: STUDENT_FIELD_RE's names plus label and caption
   (the line regexes above), and the array fields. Joined 2026-10-12, as
   every English field that has a Spanish `_es` twin somewhere in the
   content (so it renders to students) but that neither check read:
   title, unit, skillFocus, name, module, checklistSub, tabTitle, tabSub,
   repLabel, bassDirections. */
const STUDENT_VALUE_NAME_RE = new RegExp(
  '\\b(text|hint|stuck|levelUp|gotItWhen|explain|forward|subtitle|meta|intro|note|prompt|placeholder|' +
  'label|caption|title|unit|skillFocus|name|module|checklistSub|tabTitle|tabSub|repLabel|bassDirections|' +
  'blurb|choices|choices_es|assessItems|assessItems_es|items|rowLabels|rowLabels_es)(?:_power)?\\s*:\\s*', 'g');   // `_power`: the chord-version twin (caView)
/* The JS files 1w and 1w-t read values from: the module content, class
   activities and — since 2026-10-12 — config-main.js, whose MODULE_MANIFEST
   `name` / `name_es` are the module titles students see on every page (and
   whose WARMUP_BANK keeps label/text twins ready to switch back on). 1bp
   already read it; 1w and 1w-t did not. */
const STUDENT_VALUE_FILES = [...MODULE_FILES, 'class-activities.js', 'config-main.js'];
function checkSlangPhrasing() {
  head('1w. Slang and figurative phrasing in student-facing text');
  const RE = SLANG_RE;
  let bad = 0;
  const flag = (file, li, phrase) => {
    err(`${file}:${li + 1} — "${phrase}"`);
    TALLY.problems++; bad++;
  };

  /* The shell, 404 and Journey pages — English text only. Blanking each
     data-es="…" and each comment in place (spaces, newlines kept) leaves
     every line number correct. */
  for (const file of STUDENT_HTML_PAGES()) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    htmlEnglishLines(raw).forEach((line, li) => {
      for (const m of line.matchAll(RE)) flag(file, li, m[0]);
    });
  }

  /* Module content, class activities and config-main.js
     (STUDENT_VALUE_FILES) — the EN authoring fields only.
     Matched against the UNESCAPED value: a regex-captured field is still raw
     source text (e.g. "that one\'s free"), and a banned phrase containing an
     apostrophe can never match that raw form. Also scans `caption` and
     nested `label` (a tab/playSeq heading, not a step/Challenge title) —
     found missing 2026-09-26 when module-9.js's TAB cards shipped "cold-read"
     and "read it cold" invisibly in both. */
  /* Read through readFieldStrings (2026-10-12): every quote style, every
     element of a multi-line array, each on its own line — see the shared
     reader above. Values arrive unescaped: the raw capture kept `\'`, so a
     phrase with an apostrophe ("that one's free") could never match a
     single-quoted field — see the 1w-t note on the same fix (2026-09-25). */
  let read = 0;
  for (const file of STUDENT_VALUE_FILES) {
    const vals = readFieldStrings(file, STUDENT_VALUE_NAME_RE);
    if (!vals) continue;
    for (const v of vals) {
      read++;
      const value = straightQuotes(v.text), lower = value.toLowerCase();
      for (const m of value.matchAll(RE)) {
        if (SLANG_ALLOW.some(a => a.file === file && lower.startsWith(a.phrase, m.index))) continue;
        flag(file, v.line - 1, m[0]);
      }
    }
  }
  if (read === 0) { err('1w read no module values — the field reader has gone blind'); TALLY.problems++; bad++; }

  /* i18n.js — the en: side of each key. Curly apostrophes straightened
     (straightQuotes, below): i18n.js writes ’ in ~70 en values. */
  try {
    readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n').forEach((line, li) => {
      for (const e of line.matchAll(STUDENT_I18N_EN_RE))
        for (const m of straightQuotes(unescapeJs(e[1] ?? e[2] ?? '')).matchAll(RE)) flag('i18n.js', li, m[0]);
    });
  } catch { /* checked elsewhere */ }

  /* Spanish (2026-10-25) — SLANG_PHRASES_ES on the folded value, the same
     three sources 1w-t's Spanish sweep reads. */
  const RE_ES = new RegExp('(?<![\\p{L}\\p{N}])(?:' + SLANG_PHRASES_ES.join('|') + ')(?![\\p{L}\\p{N}])', 'gu');
  let esRead = 0;
  const sweepEs = (file, li, text) => {
    esRead++;
    const folded = foldEs(text);
    for (const m of folded.matchAll(RE_ES)) {
      if (SLANG_ALLOW_ES.some(a => a.file === file && folded.startsWith(a.phrase, m.index))) continue;
      flag(file, li, m[0]);
    }
  };
  for (const file of STUDENT_VALUE_FILES)
    for (const v of readFieldStrings(file, ES_VALUE_NAME_RE) || []) sweepEs(file, v.line - 1, v.text);
  for (const file of STUDENT_HTML_PAGES()) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    for (const v of htmlDataEsValues(raw)) sweepEs(file, v.line - 1, v.text);
  }
  try {
    readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n').forEach((line, li) => {
      for (const e of line.matchAll(STUDENT_I18N_ES_RE)) sweepEs('i18n.js', li, unescapeJs(e[1] ?? e[2] ?? ''));
    });
  } catch { /* checked elsewhere */ }
  if (esRead === 0) { err('1w read no Spanish values — the Spanish sweep has gone blind'); TALLY.problems++; bad++; }

  if (bad === 0) ok(`no banned slang phrases in student-facing text (${read} module values read, ${esRead} Spanish values)`);
}

/* ════════════════════════════════════════════════════════════════════
   1w-t. TEACHER SPEAK IN STUDENT-FACING TEXT — the jargon-cut work order
   (2026-09-23) rewrote 433 hits of lesson-plan language across the site:
   edu-words (self-assessment, benchmark lap, Identify/Demonstrate/Apply),
   poster talk ("slow and clean is better than fast and buzzy, every
   time", "That's completely fine:", "Don't worry"), why-this-matters
   asides, abstract nouns (a deliberate musical decision, phrasing
   strategy, confident level) and vague prompts (How did it go?). This
   guards a relapse of the exact phrases that sweep retired.

   Shares 1w's own reader and field list (readFieldStrings with
   STUDENT_VALUE_NAME_RE; STUDENT_I18N_EN_RE for i18n.js) rather than a
   second copy. Since 2026-10-12 it also reads Spanish — see
   TEACHER_PHRASES_ES below.

   Hidden sections are exempt, the same way the audit itself excluded
   them: kind:tuning-warmup / routine / ear-spark / reflection, every
   take-to-song section while app.js's TAKE_TO_SONG_ENABLED is false (it
   was only modules 1–5, the Journey link card, before 2026-10-18), and
   any individual step with hidden:true. This walks the REAL
   parsed SETS objects (the same ones 1af/1ao already load in
   renderCheck) rather than raw text, so it can tell a hidden step's
   field value from a visible one — collectHiddenStrings() builds the
   set of every hidden step's field values, and a text-sweep match is
   skipped when its captured field value is one of them.

   The word "assessment" itself is not banned — Decision 1 kept it,
   framed as preparation ("(assessment preparation)"), so only the
   specific retired phrases below are guarded, not the word.
   ════════════════════════════════════════════════════════════════════ */
const TEACHER_PHRASES = [
  'self-assessment', 'assessment piece', 'benchmark lap', 'next layer of learning',
  'answer in a frame', 'better than fast and', "that's completely fine", 'totally normal',
  /* Widened from "that's normal!" 2026-10-11, with the four entries after
     it: the 2026-10-11 Modules 6–8 audit found the same reassurance class
     six more times in module-7.js's barre cards ("If your hand cramps,
     that's normal", "Cramping is normal;" twice, "Short tries are better
     than one long tiring session", "...better than one long, tiring
     session") plus "that's normal.)" on the Sweet Child intro. Say the
     action ("If your hand cramps, shake it loose") and drop the comfort.
     "better than one long rushed session" still appears in the Modules 1–5
     practice-routine hints, which are kind:'routine' (hidden) and so exempt.
     Narrowed 2026-10-11 (review): bare 'better than one long' also hit the
     musical "two short notes sound better than one long note", so it now
     names the session — the exact shapes the audit found, plus the
     routine's. A phrase ending in "normal" gets a closing \b when the
     regex is built (TEACHER_RE below), so "That's normally played..." is
     not a hit; that is also what let 'is normal;' / 'is normal.' widen to
     plain 'is normal' ("Buzz is normal, so...", "is normal at first"). Its
     one innocent use is allowlisted: module-13's "Restringing a guitar is
     normal maintenance". */
  "that's normal", 'cramping is normal', 'is normal',
  'better than one long session', 'better than one long tiring',
  'better than one long, tiring', 'better than one long rushed',
  /* Same class, 2026-10-11: m6w1's upstroke hint opened "It's normal for
     upstrokes to feel weaker at first." — the only use on the site, now
     reworded to the action ("Play the upstrokes lighter..."). Not bare
     "it's normal": that would hit module-10's innocent "it's normally used". */
  "it's normal for", "it's normal to",
  "you've got this", 'it will feel easy', 'confident level',
  'confident volume', 'confident pluck', 'nafme', "don't worry", "it's okay if",
  'trust the', 'quality first', 'quality over speed', 'make them your own',
  /* Widened from 'a stepping stone' 2026-09-27: the article-only match let
     module-6.js's bare step labels "Stepping stone 1 — one gap" / "...2 —
     the hard gap" ship invisibly (found in the content-style backlog
     follow-up sweep; those labels were reworded to "Rhythm step N" in the
     same sweep). Matches with or without the article now. */
  'stepping stone', "that's the point", 'phrasing strateg', 'tone parameters',
  'deliberate musical', 'expressive tool', 'i can demonstrate', 'in your own words',
  'pause and think',
];
/* "every time." after a comparison — the "slow and X is better than fast and
   Y, every time." maxim family. Matched as its own pattern since it needs the
   trailing period, not folded into the plain-substring list above. */
const TEACHER_MAXIM_RE = /\bbetter than fast and \w+,?\s*every time\./gi;
/* Anchored to the START of a field's own value (not the line) — a field that
   OPENS with a standards-verb, not one that merely contains the word
   somewhere (a step can legitimately use "identify" mid-sentence as an
   ordinary verb; it's the checklist-style opening that's the tell). */
const TEACHER_PREFIXES = [/^Demonstrate /, /^Apply /, /^Identify /];
const TEACHER_RE = new RegExp(
  '\\b(?:' + TEACHER_PHRASES.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/normal$/.test(p) ? '\\b' : '')).join('|') + ')',
  'gi');
/* 'trust the' guards the "trust the process" reassurance maxim, but it has
   real innocent twins — pointing a student at a tuner needle or a printed
   fret number is a literal instruction, not a pep-talk aside, and module-7's
   "Trust the one with the highest star rating" is a practice-MC DISTRACTOR
   about vetting TABs online, not reassurance to the reader at all (it's the
   wrong answer, being rejected by the card's own `explain`). Same shape as
   MC_CATCHALL_ALLOW / MC_LEAK_ALLOW: an allowlist entry excuses one
   verified-innocent occurrence, not the phrase everywhere else. Matched by
   exact position (`lower.startsWith(phrase, m.index)`), not "the value
   merely contains it somewhere", so a second, genuinely bad "trust the"
   later in the same field still fails the push. */
const TEACHER_PHRASE_ALLOW = [
  { file: 'module-1.js', phrase: 'trust the needle' },
  /* 'trust the fret numbers' (module-2.js) removed 2026-10-12: no such text
     was left anywhere, so the entry only stood ready to excuse a new one.
     The star-rating choice is scoped to `choices` — it is the distractor,
     and the same words in a hint or step text would be advice. */
  { file: 'module-7.js', field: 'choices', phrase: 'trust the one with the highest star rating' },
  /* A plain fact about guitars, not comfort to the reader. */
  { file: 'module-13.js', phrase: 'is normal maintenance' },
  /* m7w3's keyed MC offers "Buzz a little — that's normal for this shape"
     as a WRONG answer (the beginner belief being rejected, and the best
     distractor on the card). Removed 2026-10-11 while it was dead (the
     multi-line choices array was unread, and the bare file+phrase entry
     excused the phrase in every other module-7.js value); back 2026-10-12
     now that readFieldStrings reads that array — scoped by `field` this
     time, so only an answer CHOICE may say it. The Spanish twin is in
     TEACHER_PHRASE_ALLOW_ES. */
  { file: 'module-7.js', field: 'choices', phrase: "that's normal for this shape" },
  /* m2w2 Challenge 3's "(your low-E assessment piece)" label is frozen —
     Module 2 is in rule-zero-proof.mjs's FROZEN_THROUGH regime, where a step
     LABEL must match the base commit BYTE-FOR-BYTE by index (a rename would
     hide an insertion from that proof). Decision 1's "(assessment
     preparation)" retitle can't ship without a declared label → label map
     (skill summer-reset): module progress is never wiped, and raising
     FROZEN_THROUGH only freezes MORE modules, it never unlocks Module 2. Scoped to `label` (2026-10-12):
     the frozen use is a step label, and the phrase in any text, hint or
     got-it is new. (The Seven Nation Army Challenge's "(your A-string
     assessment piece)" sits in a take-to-song section, which Modules 1–5
     render as the Journey card, so it is exempt as hidden, not by this.) */
  { file: 'module-2.js', field: 'label', phrase: 'assessment piece' },
];

/* Spanish reassurance (2026-10-12). 1w-t read English only, so the
   Spanish twin of every retired comfort line could survive its English
   fix: the pentatonic "Compose It in Scale Degrees" Challenge 2 hint
   (module-5.js since the 2026-10-12 swap; module-4.js when found) said
   "Simple is fine." / "Está bien si es simple." Each phrase was checked
   against every Spanish value in the site before it went in:
     · 'es normal' — one use, module-7's deliberate wrong-answer choice
       (allowlisted below by file + field). A closing boundary keeps
       "normalmente" clear.
     · 'totalmente normal' — the twin of 'totally normal'; no uses.
     · 'no te preocupes' — "don't worry"; no uses.
     · 'está bien si' — "it's okay if"; one use (that hint, reworded).
       Plain "está bien" is NOT banned: "Está bien puesto cuando…" (the
       latency slider) and "…está bien — presionar Tocar el tab… no lo
       está" (a rule about what is allowed) are literal.
     · 'tú puedes' — "you've got this", but ONLY where it ends a sentence
       ("¡Tú puedes!"): "Tú puedes elegir…" is an ordinary verb phrase.
   Matched on the accent-folded, lower-cased value (so "esta bien si" and
   "tu puedes" typed without accents are caught too), with Unicode-aware
   word edges — \b would treat "á" as a boundary. Read from every `_es`
   value in the module files, class-activities.js and config-main.js
   (readFieldStrings over STUDENT_VALUE_FILES), the `es:` side of i18n.js,
   and every data-es="…" on index.html, 404.html and the Journey pages
   (htmlDataEsValues). */
const TEACHER_PHRASES_ES = ['es normal', 'totalmente normal', 'no te preocupes', 'esta bien si'];
const foldEs = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const TEACHER_RE_ES = new RegExp(
  '(?<![\\p{L}\\p{N}])(?:' + TEACHER_PHRASES_ES.join('|') + '|tu puedes(?=\\s*(?:[!.?…]|$)))(?![\\p{L}\\p{N}])', 'gu');
const TEACHER_PHRASE_ALLOW_ES = [
  /* m7w3's keyed MC — the Spanish twin of the English entry above. */
  { file: 'module-7.js', field: 'choices_es', phrase: 'es normal en esta forma' },
];
const ES_VALUE_NAME_RE = /\b([A-Za-z0-9]+(?:_power)?_es)\s*:\s*/g;   // `_power_es`: the chord-version twin (caView)

const HIDDEN_SECTION_KINDS = new Set(['routine', 'ear-spark', 'reflection']);
/* app.js's TAKE_TO_SONG_ENABLED (false since 2026-10-18): off, a take-to-song
   section renders in NO module — neither the Journey card (1–5) nor its own
   steps (6–12). Read through the sandbox so 1w-t, 1af and 1ao judge the same
   switch the real renderer does; null = the constant is gone. */
const readTakeToSongSwitch = ctx => {
  try { const v = vm.runInContext('TAKE_TO_SONG_ENABLED', ctx); return typeof v === 'boolean' ? v : null; }
  catch { return null; }
};
const HIDDEN_STEP_FIELDS = [
  'text', 'hint', 'stuck', 'levelUp', 'gotItWhen', 'explain', 'label',
  'prompt', 'placeholder', 'meta', 'note', 'forward', 'subtitle', 'intro',
];
/* Keyed by FILE + value (2026-10-11 review): keyed by value alone, a
   verbatim copy of a hidden routine hint pasted into a visible card in any
   file was exempt too. A set's file is module-<moduleNum>.js — every
   module file defines only its own module's sets. */
const hiddenKey = (file, value) => `${file}\u0000${value}`;
function collectHiddenStrings(sets, journeySongsFor, takeToSongOn) {
  const out = new Set();
  let file = '';
  const add = v => out.add(hiddenKey(file, v));
  const addObj = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const f of HIDDEN_STEP_FIELDS) {
      if (typeof obj[f] === 'string') add(obj[f]);
      if (typeof obj[f + '_es'] === 'string') add(obj[f + '_es']);
    }
    for (const sub of [obj.response, obj.practice]) {
      if (!sub || typeof sub !== 'object') continue;
      for (const f of ['prompt', 'explain', 'placeholder']) {
        if (typeof sub[f] === 'string') add(sub[f]);
        if (typeof sub[f + '_es'] === 'string') add(sub[f + '_es']);
      }
      for (const f of ['choices', 'choices_es']) {
        if (Array.isArray(sub[f])) sub[f].forEach(c => { if (typeof c === 'string') add(c); });
      }
    }
  };
  const isTuning = (sec, moduleNum) => moduleNum !== 1 && sec.kind === 'tuning-warmup';
  for (const w of sets) {
    file = `module-${w.moduleNum}.js`;
    for (const stId of ['b', 'c']) {
      const stn = w.stations && w.stations[stId];
      if (!stn || !(stn.sections && stn.sections.length)) continue;   // single-flow stations hide nothing
      for (const sec of stn.sections) {
        if (isTuning(sec, w.moduleNum) || HIDDEN_SECTION_KINDS.has(sec.kind)) {
          (sec.steps || []).forEach(addObj);
          continue;
        }
        if (sec.kind === 'take-to-song' && (takeToSongOn === false || journeySongsFor(w.moduleNum).length > 0)) {
          (sec.steps || []).forEach(addObj);   // switched off (every module), or the Journey card renders instead — steps invisible
          continue;
        }
        (sec.steps || []).forEach(st => { if (st.hidden) addObj(st); });
      }
    }
  }
  return out;
}
/* The naive unescape 1w-t needs to compare a regex-captured field value
   (raw source text, backslash-escapes intact) against the same string as
   parsed by the vm sandbox (real characters) — these files only ever use
   \' \" \\ \n inside single-quoted strings, so a generic \X → X pass plus
   the \n special case covers every field this check reads. */
const unescapeJs = s => s.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
/* Curly apostrophes read as straight ones before a phrase match
   (2026-10-11 review): i18n.js writes ’ in ~70 en values, and "that’s
   normal" there slipped past a list spelled with '. One char for one char,
   so a match index still lines up with the original value. */
const straightQuotes = s => s.replace(/[‘’]/g, "'");
/* The HTML pages 1w and 1w-t read (2026-10-12): the shell and 404 page as
   well as the Journey pages — 1bp already read all three, 1w/1w-t only the
   Journey pages, so a phrase on index.html or 404.html shipped unread. */
const STUDENT_HTML_PAGES = () => ['index.html', '404.html', ...TAB_PAGES.filter(f => f.endsWith('.html'))];
/* HTML comments blanked in place (newlines kept, so a match index still
   gives the right line) — a developer note is not student text. */
const blankHtmlComments = raw => raw.replace(/<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, ' '))
  /* …and a block comment inside an inline <script> (2026-10-25): 404.html's
     note on GitHub Pages paths ("the site lives one segment deep") is a
     developer note too. Only the comments are blanked — the script's own
     strings are still read. */
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, s => s.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')));
/* A page's English text, line by line: comments and every data-es="…"
   attribute blanked in place, curly apostrophes straightened. */
const htmlEnglishLines = raw =>
  straightQuotes(blankHtmlComments(raw).replace(/data-es="[^"]*"/g, m => m.replace(/[^\n]/g, ' '))).split('\n');
/* Every data-es="…" value on a page, decoded, with its 1-based line. Matched
   over the WHOLE page, not line by line: a value that wraps (the six Journey
   "Mapa de la canción" songmap paragraphs) never matches a per-line regex. */
const htmlDataEsValues = raw => {
  const src = blankHtmlComments(raw), lineAt = lineLookup(src);
  return [...src.matchAll(/\bdata-es="([^"]*)"/g)].map(m => ({ line: lineAt(m.index), text: decodeHtmlEntities(m[1]) }));
};

function checkTeacherSpeak(sets, journeySongsFor, takeToSongOn) {
  head('1w-t. Teacher speak in student-facing text');
  const hidden = sets && journeySongsFor ? collectHiddenStrings(sets, journeySongsFor, takeToSongOn) : new Set();
  if (!sets || !journeySongsFor) warn('1w-t: no parsed SETS available — hidden-section exemption skipped this run');
  let bad = 0;
  const flag = (file, li, phrase) => { err(`${file}:${li + 1} — "${phrase}"`); TALLY.problems++; bad++; };
  /* Match the UNESCAPED value (2026-09-25). The raw capture keeps `\'`,
     so every banned phrase with an apostrophe — "don't worry", "it's okay
     if", "that's the point", "you've got this" — could never match a
     single-quoted field, and a live "Don't worry about pressing any frets
     yet" sat in Module 1's first strum card with this check green. */
  /* `parsed` is the real string (readFieldStrings unescapes); `field` lets
     an allowlist entry be scoped to one field, not the whole file. */
  const sweepParsed = (file, li, parsed, field) => {
    if (hidden.has(hiddenKey(file, parsed))) return;
    const value = straightQuotes(parsed);
    const lower = value.toLowerCase();
    const allowed = (a, at) => a.file === file && (!a.field || a.field === field) && lower.startsWith(a.phrase, at);
    for (const m of value.matchAll(TEACHER_RE)) {
      if (TEACHER_PHRASE_ALLOW.some(a => allowed(a, m.index))) continue;
      flag(file, li, m[0]);
    }
    for (const m of value.matchAll(TEACHER_MAXIM_RE)) flag(file, li, m[0]);
    for (const re of TEACHER_PREFIXES) if (re.test(value)) flag(file, li, value.slice(0, 20) + '…');
  };
  const sweepValue = (file, li, raw) => sweepParsed(file, li, unescapeJs(raw), null);
  /* Spanish: the folded value keeps one char per char of the original only
     after folding, so the allowlist is matched on the folded value too. */
  let esRead = 0;
  const sweepEs = (file, li, parsed, field) => {
    esRead++;
    if (hidden.has(hiddenKey(file, parsed))) return;
    const folded = foldEs(parsed);
    for (const m of folded.matchAll(TEACHER_RE_ES)) {
      if (TEACHER_PHRASE_ALLOW_ES.some(a => a.file === file && (!a.field || a.field === field) && folded.startsWith(a.phrase, m.index))) continue;
      flag(file, li, m[0]);
    }
  };
  /* The shell, 404 and Journey pages (STUDENT_HTML_PAGES, 2026-10-12 — the
     Journey pages only, before). English per line; Spanish over the whole
     page, because a data-es value that wraps onto a second line never
     matched the per-line regex this used to run — the six Journey songmap
     paragraphs went unread that way (htmlDataEsValues). */
  for (const file of STUDENT_HTML_PAGES()) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    htmlEnglishLines(raw).forEach((line, li) => {
      for (const m of line.matchAll(TEACHER_RE)) flag(file, li, m[0]);
      for (const m of line.matchAll(TEACHER_MAXIM_RE)) flag(file, li, m[0]);
    });
    for (const v of htmlDataEsValues(raw)) sweepEs(file, v.line - 1, v.text, 'data-es');
  }

  /* Every value through readFieldStrings (2026-10-12): multi-line arrays,
     assessItems, exit-check items and template literals included. */
  let read = 0;
  for (const file of STUDENT_VALUE_FILES) {
    for (const v of readFieldStrings(file, STUDENT_VALUE_NAME_RE) || []) { read++; sweepParsed(file, v.line - 1, v.text, v.field); }
    for (const v of readFieldStrings(file, ES_VALUE_NAME_RE) || []) sweepEs(file, v.line - 1, v.text, v.field);
  }
  if (read === 0) { err('1w-t read no module values — the field reader has gone blind'); TALLY.problems++; bad++; }

  try {
    readFileSync(join(ROOT, 'i18n.js'), 'utf8').split('\n').forEach((line, li) => {
      for (const e of line.matchAll(STUDENT_I18N_EN_RE)) sweepValue('i18n.js', li, e[1] ?? e[2] ?? '');
      for (const e of line.matchAll(STUDENT_I18N_ES_RE)) sweepEs('i18n.js', li, unescapeJs(e[1] ?? e[2] ?? ''), 'es');
    });
  } catch { /* checked elsewhere */ }
  if (esRead === 0) { err('1w-t read no Spanish values — the Spanish sweep has gone blind'); TALLY.problems++; bad++; }

  if (bad === 0) ok(`no banned teacher-speak phrases in student-facing text (${read} module values in English, ${esRead} Spanish values)`);
}

/* ════════════════════════════════════════════════════════════════════
   1w2. JOURNEY LICK LABELS NAME THE SHAPE — the 12 "Lick N — …" tab
   cards across the six Song Journey pages used to carry a nickname
   each ("the taunt", "the dive", "the wail", "the run-up", "the
   roll-down", "the sigh", "the reach", "the lift", "the fall", "the
   climb", "the answer"). Twelve names for what are really only four
   shapes — and one of them was wrong: luna's "the fall" is the same
   down-then-back-up figure as "the roll-down" and "the taunt", not a
   fall. Renamed 2026-09-08 so a student who learns "ascending lick"
   on one page recognises it on the next.

   A free-text ban can't guard this: "the reach" is also a Finger Gym
   event and "the climb"/"the fall" are ordinary words elsewhere on
   these very pages. So pin it positively instead — every lick label
   must use one of the four approved descriptors, in both languages,
   and the total is pinned so a card can't quietly disappear.
   ════════════════════════════════════════════════════════════════════ */
const LICK_LABELS_EN = ['down and back up', 'ascending lick', 'descending lick', 'the slide-in'];
const LICK_LABELS_ES = ['baja y vuelve a subir', 'lick ascendente', 'lick descendente', 'el deslizado'];
const LICK_CARD_COUNT = 12;
function checkJourneyLickLabels() {
  head('1w2. Journey lick labels name the shape');
  const TITLE_RE = /<span class="tab-title"[^>]*data-es="([^"]*)"[^>]*>([^<]*)</g;
  const descriptor = s => s.replace(/^Lick \d+ —\s*/, '').split('&middot;')[0].trim();
  let bad = 0, seen = 0;
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    raw.split('\n').forEach((line, li) => {
      for (const m of line.matchAll(TITLE_RE)) {
        const [es, en] = [m[1], m[2]];
        if (!/^Lick \d+ —/.test(en)) continue;
        seen++;
        const dEn = descriptor(en), dEs = descriptor(es);
        if (!LICK_LABELS_EN.includes(dEn)) {
          err(`${file}:${li + 1}: lick label "${dEn}" is not one of ${LICK_LABELS_EN.map(s => `"${s}"`).join(', ')} — name the shape, not a nickname`);
          TALLY.problems++; bad++;
        }
        if (!LICK_LABELS_ES.includes(dEs)) {
          err(`${file}:${li + 1}: Spanish lick label "${dEs}" is not one of ${LICK_LABELS_ES.map(s => `"${s}"`).join(', ')}`);
          TALLY.problems++; bad++;
        }
      }
    });
  }
  if (seen !== LICK_CARD_COUNT) {
    err(`expected ${LICK_CARD_COUNT} "Lick N — …" cards across the Journey pages, found ${seen}`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`${seen} Journey lick labels name their shape in both languages`);
}

/* ════════════════════════════════════════════════════════════════════
   1i. WATCH-RANGE LABELS ↔ URL TIME PARAMS — lesson links carry a
   "(M:SS–M:SS)" label (inside the anchor text or right after </a>)
   telling students what part of the video the card uses, and the URL
   often carries t=/start=(&end=) doing the seek. Editing one without
   the other shipped 20 stale labels across two sweeps; this pins them
   together. A label with no time param must start at 0:00.
   ════════════════════════════════════════════════════════════════════ */
function checkWatchRanges() {
  head('1i. Watch-range labels match URL time params');
  const toSec = (m, s) => Number(m) * 60 + Number(s);
  const fmt = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const RANGE = /^\s*\((\d+):(\d{2})\s*[–—-]\s*(?:(\d+):(\d{2}))?[^)]*\)/;
  let ranged = 0, bad = 0;

  for (const file of [...MODULE_FILES, 'config-main.js', 'index.html']) {
    const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
    lines.forEach((line, li) => {
      const where = `${file}:${li + 1}`;
      let consumed = 0;
      for (const m of line.matchAll(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>(\s*\([^)]*\))?/g)) {
        const [, href, label, after] = m;
        if (!/youtu\.be|youtube\.com/.test(href)) continue;
        // the range lives in the anchor text, or in the parens right after it
        const r = label.match(/\((\d+):(\d{2})\s*[–—-]\s*(?:(\d+):(\d{2}))?[^)]*\)/) ||
                  (after && after.match(RANGE));
        if (!r) continue;
        ranged++; consumed++;
        const start = toSec(r[1], r[2]);
        const end = r[3] !== undefined ? toSec(r[3], r[4]) : null;
        const t = href.match(/[?&](?:t|start)=(\d+)/);
        const e = href.match(/[?&]end=(\d+)/);
        const tSec = t ? Number(t[1]) : 0;
        if (tSec !== start) {
          err(`${where}: watch-range label starts at ${fmt(start)} but the URL ${t ? `seeks to t=${t[1]} (${fmt(tSec)})` : 'has no time param (starts 0:00)'} — align them`);
          TALLY.problems++; bad++;
        }
        if (e && end !== null && Number(e[1]) !== end) {
          err(`${where}: watch-range label ends at ${fmt(end)} but the URL has end=${e[1]} (${fmt(Number(e[1]))}) — align them`);
          TALLY.problems++; bad++;
        }
      }
      const totalRanges = (line.match(/\(\d+:\d{2}\s*[–—-]/g) || []).length;
      if (totalRanges > consumed && /youtu/.test(line)) {
        warn(`${where}: ${totalRanges - consumed} "(M:SS–…)" range(s) not attached to a YouTube anchor — can't verify against a time param`);
        TALLY.warnings++;
      }
    });
  }
  if (bad === 0) ok(`${ranged} watch-range labels agree with their URLs' time params`);
}

export { checkNumberedStrings, checkBlockedTabSites, checkRetiredStationWording, checkStationNames,
  checkGoneUiPointers, checkNarrativeLeadIns, SLANG_RE, STUDENT_FIELD_RE, STUDENT_LABEL_RE, readJsString, lineLookup,
  isQuote, checkSlangPhrasing, readTakeToSongSwitch, unescapeJs, blankHtmlComments, checkTeacherSpeak,
  checkJourneyLickLabels, checkWatchRanges };
