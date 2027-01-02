/* tools/checks/activities.mjs — In-Class Activities data: the activity list, decks, exit checks, series numbers, the
   three visibility gates.
   Sections: 1d, 1bi, 1y, 1l, 1ah.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { siteParts, siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, skipStringOrComment, loadConstObject, stripJsComments } from './lib.mjs';
import { checkFinger } from './modules.mjs';
import { SLANG_RE } from './wording.mjs';
import { audioInfo, constTableEntry } from './audio.mjs';

/* ════════════════════════════════════════════════════════════════════
   1d. IN-CLASS ACTIVITIES — class-activities.js loads cleanly and every
   entry (once any exist — v1 ships CLASS_ACTIVITIES empty) matches the
   schema documented at the top of that file: a permanent, unique `ca-<n>`
   id (an authoring counter, and the only permanent handle — student
   progress is keyed to it), NO `date` field (release dates live in
   Firestore config/class.activityDates, set from the teacher console — see
   app.js/teacher.js), an _es twin on every required string, any video
   referenced actually exists / isn't a placeholder, and no step carries a
   `figure`/`figureAlt`/`figureAlt_es` key — activities carry no figures
   (Jonathan, 2026-09-23).

   `number` is NO LONGER CHECKED for a 1..N run, and is optional on a new
   entry (2026-09-16): order and module placement moved to the teacher
   console's activity board (config/class.activityBoard), so the file no
   longer decides either. It survives only as the migration tiebreak for a
   class whose board hasn't been seeded yet — see caBoardOrder in app.js. A
   `number` that IS present still has to be a positive integer, since a
   string or a zero there would sort as garbage.
   ════════════════════════════════════════════════════════════════════ */
/* The steps a student on a paths activity's longest route meets (the PATHS
   note atop class-activities.js): the longest path's own steps plus the
   shared ones, in file order. Without `paths` it is the flat array. Used by
   1am and 1bb, which size an activity by what one student walks. */
function caLongestRoute(a) {
  const steps = (a && Array.isArray(a.steps)) ? a.steps : [];
  if (!a || !Array.isArray(a.paths) || !a.paths.length) return steps;
  let best = [];
  for (const p of a.paths) {
    const route = steps.filter(s => s && (!s.path || s.path === p.key));
    if (route.length > best.length) best = route;
  }
  return best;
}
function validateClassActivities() {
  head('1d. In-Class Activities data');
  let src;
  let strumSteps = 0;   // steps with a drawn strum pattern (step.strum)
  let pathActivities = 0;   // activities with `paths` (a chooser, then one path's steps + the shared ones)
  try { src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); }
  catch { err('class-activities.js is missing'); TALLY.problems++; return; }

  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { filename: 'class-activities.js' }); }
  catch (e) { err(`class-activities.js failed to load: ${e.message}`); TALLY.problems++; return; }

  const activities = sandbox.CLASS_ACTIVITIES;
  if (!Array.isArray(activities)) { err('class-activities.js must set window.CLASS_ACTIVITIES to an array'); TALLY.problems++; return; }
  /* The chord names a step's chordCharts may use: guitar-diagrams.js's CHORD_DIAGRAMS, run in a box of its own. */
  let chordDiagrams = {}, chordChartSteps = 0, chordChartCount = 0;
  try {
    const gd = { console }; gd.window = gd; vm.createContext(gd);
    vm.runInContext(readFileSync(join(ROOT, 'guitar-diagrams.js'), 'utf8') + '\n;globalThis.__CD = CHORD_DIAGRAMS;', gd, { filename: 'guitar-diagrams.js' });
    chordDiagrams = gd.__CD || {};
  } catch (e) { err(`guitar-diagrams.js failed to load for 1d's chordCharts check: ${e.message}`); TALLY.problems++; }
  if (!Object.keys(chordDiagrams).length) { err('1d: guitar-diagrams.js gave no CHORD_DIAGRAMS — chordCharts names NOT checked'); TALLY.problems++; }
  if (activities.length === 0) { ok('CLASS_ACTIVITIES is empty (v1 ships empty)'); return; }

  const idRe = /^ca-\d+$/;
  const seenIds = new Set();
  const hasVal = v => v !== undefined && v !== null && v !== '';
  const reqEs = (where, obj, field) => {
    if (!obj || !hasVal(obj[field])) return;
    if (!hasVal(obj[field + '_es'])) { err(`${where}: missing "${field}_es"`); TALLY.problems++; }
  };

  /* FOR UNIT (2026-12-03; the note atop class-activities.js): `forUnit` names a unit in MODULE_MANIFEST. Read here
     from config-main.js, not copied, so a new unit is allowed the day it is added. */
  const unitNums = (() => {
    try { const sb = { console }; vm.createContext(sb); vm.runInContext(readFileSync(join(ROOT, 'config-main.js'), 'utf8'), sb, { filename: 'config-main.js' }); return vm.runInContext('MODULE_MANIFEST.map(m => m.num)', sb); }
    catch { return []; }
  })();
  let forUnitCards = 0, forUnitBad = 0;

  activities.forEach((a, i) => {
    const where = `CLASS_ACTIVITIES[${i}]`;
    if (!a || typeof a !== 'object') { err(`${where}: not an object`); TALLY.problems++; return; }
    /* `forUnit: N` — the unit a card was built for; only the console's Built column reads it (its "Built for Unit N"
       group and Assign all button). A whole number that is a MODULE_MANIFEST unit; never on a card that is not on
       the board when it ships: a `library: true` card (the Songs page) or a `teacherOnly` card (Teacher view songs).
       An exit check is allowed: it is placed on the board like any card. */
    if ('forUnit' in a) {
      forUnitCards++;
      if (!Number.isInteger(a.forUnit) || !unitNums.includes(a.forUnit)) { err(`${where} (${a.id}): forUnit ${JSON.stringify(a.forUnit)} — a whole number that is a unit in MODULE_MANIFEST (${unitNums.join(', ') || 'none read from config-main.js'}), or leave it off (FOR UNIT atop class-activities.js)`); TALLY.problems++; forUnitBad++; }
      if (a.library === true) { err(`${where} (${a.id}): forUnit on a library: true card — it starts on the Songs page and never sits in the board's Built column, so the hint would do nothing; take it off`); TALLY.problems++; forUnitBad++; }
      if (a.teacherOnly === true) { err(`${where} (${a.id}): forUnit on a teacherOnly card — it lives on Teacher view songs, not the board's Built column, so the hint would do nothing; take it off`); TALLY.problems++; forUnitBad++; }
    }
    if ('date' in a) { err(`${where}: has a "date" field — release dates now live in Firestore (config/class.activityDates), not class-activities.js`); TALLY.problems++; }
    if (!idRe.test(a.id || '')) { err(`${where}: id "${a.id}" doesn't match ^ca-\\d+$`); TALLY.problems++; }
    else if (seenIds.has(a.id)) { err(`${where}: duplicate id "${a.id}"`); TALLY.problems++; }
    else seenIds.add(a.id);
    /* An EXIT CHECK (kind:'check') carries no `number` and no `steps` — it
       never enters the teaching-order run and its body is a quiz, not a
       ladder. Everything else about it is an ordinary activity, so the id,
       the _es twins and the no-`date` rule all still apply. Its own data is
       validated by 1y below. */
    const isCheck = a.kind === 'check';
    if (isCheck) {
      if ('number' in a) { err(`${where}: kind:'check' must not carry a "number" — checks take no #N slot`); TALLY.problems++; }
      if ('steps' in a) { err(`${where}: kind:'check' must not carry "steps" — the check object is the card body`); TALLY.problems++; }
    } else if (a.kind !== undefined) {
      err(`${where}: unknown kind "${a.kind}" — the only kind is 'check'`); TALLY.problems++;
    }
    // Optional now (see the header above), but still has to be a real
    // number if it's there — the legacy ordering fallback sorts on it.
    if (!isCheck && 'number' in a && (!Number.isInteger(a.number) || a.number < 1)) {
      err(`${where}: number "${a.number}" is not a positive integer — it is optional now, but a present one has to be a real position`); TALLY.problems++;
    }
    reqEs(where, a, 'title');
    reqEs(where, a, 'intro');
    /* `journey: '<slug>'` (see the JOURNEY note atop class-activities.js)
       has to name a real tabs/<slug>.html page, and `journeyLayer` a layer
       that page actually has (counted from its layer-num spans) — a typo
       here would exempt nothing from the gate and open a 404 in a new tab. */
    if ('journey' in a) {
      const page = join(ROOT, 'tabs', `${a.journey}.html`);
      let pageSrc = null;
      try { pageSrc = readFileSync(page, 'utf8'); } catch {}
      if (typeof a.journey !== 'string' || !/^[a-z0-9-]+$/.test(a.journey) || pageSrc === null) {
        err(`${where}: journey "${a.journey}" — no tabs/${a.journey}.html Journey page exists`); TALLY.problems++;
      } else if ('journeyLayer' in a) {
        const layers = [...pageSrc.matchAll(/<span class="layer-num"[^>]*>(\d+)<\/span>/g)].map(m => Number(m[1]));
        if (!Number.isInteger(a.journeyLayer) || !layers.includes(a.journeyLayer)) {
          err(`${where}: journeyLayer ${a.journeyLayer} — tabs/${a.journey}.html has layers ${layers.join(', ') || '(none found)'}`); TALLY.problems++;
        }
      }
    } else if ('journeyLayer' in a) { err(`${where}: journeyLayer without journey`); TALLY.problems++; }
    /* `view: 'focus'` — Focus view, one step at a time (VIEW note atop
       class-activities.js; caIsFocus in app.js). Anything else is a typo
       that would silently render the accordion. */
    if ('view' in a && a.view !== 'focus' && a.view !== 'card') { err(`${where}: view "${a.view}" — the values are 'focus' and 'card' (or leave it off)`); TALLY.problems++; }
    /* A practice card needs its card object and nothing else does — the
       card's own shape is checked by 1bf. */
    if (a.view === 'card' && (!a.card || typeof a.card !== 'object')) { err(`${where}: view 'card' needs a "card" object (see CARD atop class-activities.js)`); TALLY.problems++; }
    // metronome: BPM the Metro tool starts at when the card is opened (caAutoStartMetro in app.js). Same 40–220 range as the slider.
    if ('metronome' in a && !(Number.isInteger(a.metronome) && a.metronome >= 40 && a.metronome <= 220)) { err(`${where}: metronome ${JSON.stringify(a.metronome)} — a whole-number BPM from 40 to 220 (or leave it off)`); TALLY.problems++; }
    if ('card' in a && a.view !== 'card') { err(`${where}: has a "card" object but view is not 'card' — it would never render`); TALLY.problems++; }
    /* CHORD VERSIONS (2026-10-16, ca-34/ca-35 — caView in app.js). The power
       map's every shape is a real chord (pitches recomputed from the
       fretboard, a root + 5th named for its root); every `<field>_power`
       anywhere in the activity has its `<field>_power_es` twin and the
       reverse, because caView swaps the pair in together and a missing half
       shows the other version's words in one language; and `_power` fields
       on an activity with no map would never show. */
    {
      const pw = [];
      (function walk(v, path) {
        if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
        if (!v || typeof v !== 'object') return;
        for (const k of Object.keys(v)) {
          if (path === '' && (k === 'chordVersions' || k === 'keyVersions')) continue;
          const m = /^(.+)_(power|full)(_es)?$/.exec(k);
          if (m) pw.push({ path, obj: v, base: m[1], ver: m[2], es: !!m[3], k });
          walk(v[k], `${path}.${k}`);
        }
      })(a, '');
      if ('chordVersions' in a) {
        /* Either direction (FULL CHORDS beside caView, 2026-12-11): `power` on a card written in full chords, or `full`
           (+ `fullAlt`, the shapes a note picks with fullAs) on a card written in power chords — never both, and never
           `full` with key versions (caView renames through one map). A `full` map is keyed by the power chords the card
           plays and each shape is a full chord on that root: its lowest note is the root, its name starts with it. */
        const cv = a.chordVersions || {};
        const dir = cv.power ? 'power' : cv.full ? 'full' : null;
        const extra = Object.keys(cv).filter(k => dir === 'full' ? !['full', 'fullAlt'].includes(k) : k !== 'power');
        const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
        const rootOf = nm => { const m = /^([A-G])([#b♯♭]?)/.exec(String(nm || '')); return m ? (PCN[m[1]] + ({ '#': 1, '♯': 1, b: 11, '♭': 11 }[m[2]] || 0)) % 12 : null; };
        const shapeOk = (label, c) => {
          if (!c || !Array.isArray(c.frets)) { err(`${where}: ${label} needs frets / note / midi`); TALLY.problems++; return false; }
          caChordProblems(c).forEach(p => { err(`${where}: ${label}: ${p}`); TALLY.problems++; });
          if (!hasVal(c.note)) { err(`${where}: ${label} is missing "note"`); TALLY.problems++; return false; }
          return true;
        };
        const map = dir && cv[dir];
        if (!map || typeof map !== 'object' || !Object.keys(map).length) { err(`${where}: chordVersions needs a non-empty "power" map ({ <chord>: { frets, note, midi } }), or a "full" map on a power-chord card`); TALLY.problems++; }
        else Object.entries(map).forEach(([name, c]) => {
          if (!shapeOk(`chordVersions.${dir}['${name}']`, c) || dir !== 'full') return;
          const lo = Array.isArray(c.midi) && c.midi.length ? Math.min(...c.midi) % 12 : null;
          if (!/^[A-G][#b]?5$/.test(name)) { err(`${where}: chordVersions.full['${name}'] — a full map is keyed by the power chords the card plays (A5, D5 ...)`); TALLY.problems++; }
          else if (rootOf(c.note) !== rootOf(name) || lo !== rootOf(name)) { err(`${where}: chordVersions.full['${name}'] is ${c.note} with its lowest note on another root — a full chord for ${name} is built on ${name.replace(/5$/, '')}`); TALLY.problems++; }
        });
        if (dir === 'full') {
          const alt = cv.fullAlt || {};
          if ('fullAlt' in cv && (typeof alt !== 'object' || !Object.keys(alt).length)) { err(`${where}: chordVersions.fullAlt must be a non-empty map ({ <name>: { frets, note, midi } }) or left out`); TALLY.problems++; }
          Object.entries(alt).forEach(([name, c]) => { if (shapeOk(`chordVersions.fullAlt['${name}']`, c) && c.note !== name) { err(`${where}: chordVersions.fullAlt['${name}'] is named ${c.note} — the key is the name it shows`); TALLY.problems++; } });
          if ('keyVersions' in a) { err(`${where}: chordVersions.full with keyVersions — caView renames through one map`); TALLY.problems++; }
          // Every note that plays a power chord has a full shape, and every fullAs names a fullAlt shape on the same root.
          (function notes(v) {
            if (Array.isArray(v)) { v.forEach(notes); return; }
            if (!v || typeof v !== 'object' || v === a.chordVersions) return;
            if (Array.isArray(v.frets) && /^[A-G][#b]?5$/.test(String(v.note || '')) && map && !map[v.note]) { err(`${where}: plays ${v.note} but chordVersions.full has no shape for it — it would stay a power chord in Full`); TALLY.problems++; }
            if ('fullAs' in v && (!alt[v.fullAs] || rootOf(v.fullAs) !== rootOf(v.note))) { err(`${where}: a ${v.note} note has fullAs '${v.fullAs}', which is not a chordVersions.fullAlt shape on its root`); TALLY.problems++; }
            Object.values(v).forEach(notes);
          })(a);
        }
        /* What Full SHOWS, read statically (R1-1, R1-2 of the 2026-12-11 review): every power-chord name in a string is
           one the map renames, a string that says "power chords" has a _full twin (or Full would show it), and every
           sheet the card draws has its full-chord sheet (sheet_full), or Full would draw the power-chord sheet. */
        if (dir === 'full' && map) (function words(v, path) {
          if (Array.isArray(v)) { v.forEach((x, i) => words(x, `${path}[${i}]`)); return; }
          if (!v || typeof v !== 'object' || v === a.chordVersions) return;
          for (const k of Object.keys(v)) {
            const x = v[k];
            if (typeof x === 'string' && !/_full(_es)?$/.test(k)) {
              const base = k.replace(/(_es)?$/, '_full$1');
              for (const m of x.matchAll(/(^|[^A-Za-z0-9#♯♭])([A-G][#b]?5)(?![A-Za-z0-9#♯♭])/g))
                if (!map[m[2]] && !hasVal(v[base])) { err(`${where}${path}.${k}: names ${m[2]}, which chordVersions.full does not rename — Full would show a power chord`); TALLY.problems++; }
              if (/power chords?|acordes? de potencia/i.test(x) && !hasVal(v[base])) { err(`${where}${path}.${k}: says power chords but has no ${base} — Full would show it`); TALLY.problems++; }
            }
            if (k === 'sheet' && typeof x === 'string' && !hasVal(v.sheet_full)) { err(`${where}${path}: draws ${x} with no sheet_full — Full would draw the power-chord sheet`); TALLY.problems++; }
            words(x, `${path}.${k}`);
          }
        })(a, '');
        if (cv.power && cv.full) { err(`${where}: chordVersions has both "power" and "full" — a card is written in one kind of chord and maps to the other`); TALLY.problems++; }
        else if (extra.length) { err(`${where}: chordVersions has ${extra.join(', ')} — the versions are "power" (on a full-chord card) or "full" and "fullAlt" (on a power-chord card)`); TALLY.problems++; }
        const wrong = pw.filter(f => f.ver !== dir);
        if (dir && wrong.length) { err(`${where}: has ${wrong[0].k} but its switch shows ${dir} chords — the ${wrong[0].ver} text would never show`); TALLY.problems++; }
      } else if (pw.length) { err(`${where}: has ${pw[0].k} but no chordVersions — the ${pw[0].ver} text would never show`); TALLY.problems++; }
      if ('chordStart' in a) {
        if (a.chordStart !== 'power' && a.chordStart !== 'full') { err(`${where}: chordStart "${a.chordStart}" — 'power' or 'full' (or leave it off for full)`); TALLY.problems++; }
        else if (!('chordVersions' in a)) { err(`${where}: chordStart without chordVersions — there is no other version to start on`); TALLY.problems++; }
      }
      /* BASS NOTES (2026-10-27, ca-35 — caBassSwitchHtml / pcBassMarks in
         app.js). The map is drawn only on a chord-grid practice card. It is
         keyed by the chord name the card SHOWS, so it must name every chord
         a grid section plays in every chord view (A and A5) and nothing
         else; each root is that chord's root note and each fifth the note
         7 semitones above it (any octave); each root sits in the chord's
         own shape, so a bar where the chord starts on beat 1 marks a fret
         the shape already draws. bassStart is 'on' / 'off'; bassDirections has
         its Spanish twin. */
      if ('bassNotes' in a || 'bassStart' in a || 'bassDirections' in a || 'bassDirections_es' in a) {
        const bn = a.bassNotes;
        const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
        const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
        const rootPc = name => { const m = /^([A-G])([#b♯♭]?)/.exec(String(name)); return m ? (PC[m[1]] + ({ '#': 1, '♯': 1, b: -1, '♭': -1 }[m[2]] || 0) + 12) % 12 : null; };
        const pitch = p => (Array.isArray(p) && p.length === 2 && (p[0] in OPEN) && Number.isInteger(p[1]) && p[1] >= 0) ? OPEN[p[0]] + p[1] : null;
        if (!bn || typeof bn !== 'object' || !Object.keys(bn).length) { err(`${where}: bassNotes needs a non-empty map ({ <chord>: { root: [string, fret], fifth: [string, fret] } })`); TALLY.problems++; }
        else if (a.view !== 'card' || !a.card || !a.card.chordGrid) { err(`${where}: bassNotes is drawn only on a chord-grid practice card (view 'card', card.chordGrid) — here it would never show`); TALLY.problems++; }
        else {
          // The shapes each view shows, by the name it shows them under.
          const shapes = new Map();
          (a.card.sections || []).filter(sec => sec.chordGrid !== false).forEach(sec => (sec.notes || []).forEach(n => {
            if (n.rest || !Array.isArray(n.frets)) return;
            shapes.set(n.note, n.frets);
            const pw = a.chordVersions && a.chordVersions.power && a.chordVersions.power[n.note];
            if (pw) shapes.set(pw.note, pw.frets);
          }));
          for (const name of shapes.keys()) if (!(name in bn)) { err(`${where}: bassNotes has no entry for ${name} — a bar of ${name} would get no bass note`); TALLY.problems++; }
          Object.entries(bn).forEach(([name, b]) => {
            if (!shapes.has(name)) { err(`${where}: bassNotes['${name}'] — no chord-grid section shows a ${name}`); TALLY.problems++; return; }
            const r = b && pitch(b.root), f = b && pitch(b.fifth);
            if (r === null || f === null) { err(`${where}: bassNotes['${name}'] needs root and fifth as [string, fret] (string e/B/G/D/A/E, fret a whole number)`); TALLY.problems++; return; }
            if (r % 12 !== rootPc(name)) { err(`${where}: bassNotes['${name}'].root ${b.root.join(' fret ')} is not a ${String(name).replace(/[^A-G#b♯♭].*$/, '')}`); TALLY.problems++; }
            if ((f - r + 120) % 12 !== 7) { err(`${where}: bassNotes['${name}'].fifth ${b.fifth.join(' fret ')} is not the 5th of the root`); TALLY.problems++; }
            if (!shapes.get(name).some(([s, fr]) => s === b.root[0] && fr === b.root[1])) { err(`${where}: bassNotes['${name}'].root ${b.root.join(' fret ')} is not in the ${name} shape the card draws`); TALLY.problems++; }
          });
        }
        if ('bassStart' in a && a.bassStart !== 'on' && a.bassStart !== 'off') { err(`${where}: bassStart "${a.bassStart}" — 'on' or 'off' (or leave it off for off)`); TALLY.problems++; }
        if (!bn && ('bassStart' in a || 'bassDirections' in a)) { err(`${where}: bassStart / bassDirections without bassNotes — there is no bass to switch on`); TALLY.problems++; }
        if (('bassDirections' in a) !== ('bassDirections_es' in a)) { err(`${where}: bassDirections and bassDirections_es come as a pair — one language would show no bass directions`); TALLY.problems++; }
      }
      /* KEY VERSIONS (2026-10-16, ca-36 — caView in app.js): `key` names the
         key the data is written in, `keyVersions` the others. Each other
         key plays its own track, which must be the same record with the
         timing held — so the same bar map, anchor, tempo fields and length
         as the card's own track, or the highlight runs on the wrong bars in
         that key. Its `full` map (and its `power` map, when the activity
         has a chord switch) must name every chord the card plays, each a
         real shape, or one chord stays in the old key. */
      if ('keyVersions' in a || 'key' in a || 'keyStart' in a) {
        const kv = a.keyVersions;
        const used = new Set();
        (function names(v) {
          if (Array.isArray(v)) { v.forEach(names); return; }
          if (!v || typeof v !== 'object' || v === a.keyVersions || v === a.chordVersions) return;
          if (Array.isArray(v.frets) && hasVal(v.note)) used.add(v.note);
          Object.values(v).forEach(names);
        })(a);
        let tracks = null;
        try { tracks = loadConstObject(siteSource('app.js', ROOT), 'SNIPPET_TRACKS'); } catch {}
        if (!hasVal(a.key) || !kv || typeof kv !== 'object' || !Object.keys(kv).length) { err(`${where}: key versions need "key" (the key the chords are written in) and a non-empty "keyVersions" map`); TALLY.problems++; }
        else {
          if (kv[a.key]) { err(`${where}: keyVersions has '${a.key}', the key the data is already in`); TALLY.problems++; }
          if ('keyStart' in a && a.keyStart !== a.key && !kv[a.keyStart]) { err(`${where}: keyStart '${a.keyStart}' is neither key '${a.key}' nor a keyVersions entry`); TALLY.problems++; }
          const baseTr = tracks && a.card && tracks[a.card.track];
          for (const [k, v] of Object.entries(kv)) {
            const w = `${where}: keyVersions.${k}`;
            if (!v || typeof v !== 'object') { err(`${w} is not an object`); TALLY.problems++; continue; }
            const tr = tracks && tracks[v.track];
            if (!tracks) { err(`${w}: could not load SNIPPET_TRACKS to check its track`); TALLY.problems++; }
            else if (!tr) { err(`${w}: track '${v.track}' is not in SNIPPET_TRACKS`); TALLY.problems++; }
            else if (baseTr) {
              for (const f of ['anchor', 'beatsPerBar', 'feltBpm', 'trackBpm', 'trackBpmSlow', 'durationSec'])
                if (tr[f] !== baseTr[f]) { err(`${w}: track '${v.track}' has ${f} ${tr[f]} but '${a.card.track}' has ${baseTr[f]} — a key version is the same record, timing held`); TALLY.problems++; }
              if (JSON.stringify(tr.barTimes || null) !== JSON.stringify(baseTr.barTimes || null)) { err(`${w}: track '${v.track}' and '${a.card.track}' have different barTimes — the two keys must share one bar map`); TALLY.problems++; }
              for (const f of ['src', 'srcSlow']) {
                const x = tr[f] ? audioInfo(tr[f]).sec : null;
                const y = baseTr[f] ? audioInfo(baseTr[f]).sec : null;
                if (x !== null && y !== null && Math.abs(x - y) > 0.25) { err(`${w}: ${tr[f]} is ${x.toFixed(2)}s but ${baseTr[f]} is ${y.toFixed(2)}s — the two keys must be the same length`); TALLY.problems++; }
              }
            }
            const maps = [['full', v.full]];
            if ('chordVersions' in a) maps.push(['power', v.power]);
            else if ('power' in v) { err(`${w}: has a power map but the activity has no chordVersions — it would never show`); TALLY.problems++; }
            for (const [mn, map] of maps) {
              if (!map || typeof map !== 'object') { err(`${w}: needs a "${mn}" map ({ <chord>: { frets, note, midi } })`); TALLY.problems++; continue; }
              for (const name of used) if (!map[name]) { err(`${w}.${mn}: no shape for '${name}' — that chord would stay in key ${a.key}`); TALLY.problems++; }
              for (const [name, c] of Object.entries(map)) {
                if (!used.has(name)) { err(`${w}.${mn}: '${name}' is not a chord the card plays`); TALLY.problems++; }
                if (!c || !Array.isArray(c.frets)) { err(`${w}.${mn}['${name}'] needs frets / note / midi`); TALLY.problems++; continue; }
                caChordProblems(c).forEach(pr => { err(`${w}.${mn}['${name}']: ${pr}`); TALLY.problems++; });
                if (!hasVal(c.note)) { err(`${w}.${mn}['${name}'] is missing "note"`); TALLY.problems++; }
              }
            }
          }
        }
      }
      for (const f of pw) {
        // A sheet and its column count are files and numbers, not words: no Spanish twin, and the file must be in the repo.
        if (f.ver === 'full' && (f.base === 'sheet' || f.base === 'sheetColumns') && !f.es) {
          if (f.base === 'sheet' && !(typeof f.obj[f.k] === 'string' && /^sheets\/[^/]+\.pdf$/.test(f.obj[f.k]) && existsSync(join(ROOT, f.obj[f.k])))) { err(`${where}${f.path}: ${f.k} "${f.obj[f.k]}" must be a PDF in sheets/ that is in the repo`); TALLY.problems++; }
          if (f.base === 'sheet' && !hasVal(f.obj.sheet)) { err(`${where}${f.path}: ${f.k} without a sheet — there is no sheet for it to replace`); TALLY.problems++; }
          if (f.base === 'sheetColumns' && ![1, 2].includes(f.obj[f.k])) { err(`${where}${f.path}: ${f.k} must be 1 or 2`); TALLY.problems++; }
          continue;
        }
        const twin = f.es ? `${f.base}_${f.ver}` : `${f.base}_${f.ver}_es`;
        if (!hasVal(f.obj[twin])) { err(`${where}${f.path}: ${f.k} has no ${twin} — write both, or the switch shows the other version's words in one language`); TALLY.problems++; }
      }
    }
    /* PATHS (`paths` + `path` on steps — ca-46, 2026-11-04; the PATHS note
       atop class-activities.js, caRoute in app.js): Focus view only; two or
       more paths with unique lower-case keys, each with label / blurb and
       their Spanish twins and at least one step; every step's `path` names a
       listed path. A student's route is one path's steps plus the shared
       (untagged) ones, so the pick is what makes the card walkable. */
    const pathKeys = new Set();
    if ('paths' in a) {
      if (!Array.isArray(a.paths) || a.paths.length < 2) { err(`${where}: "paths" needs two or more paths`); TALLY.problems++; }
      else {
        if (a.view !== 'focus') { err(`${where}: "paths" needs view: 'focus' — the chooser and the route are Focus-view only`); TALLY.problems++; }
        a.paths.forEach((p, pi) => {
          const pWhere = `${where} · paths[${pi}]`;
          if (!p || typeof p !== 'object') { err(`${pWhere}: not an object`); TALLY.problems++; return; }
          if (!/^[a-z][a-z0-9-]*$/.test(String(p.key || ''))) { err(`${pWhere}: key "${p.key}" should be lower-case letters, digits and hyphens`); TALLY.problems++; }
          else if (pathKeys.has(p.key)) { err(`${pWhere}: key "${p.key}" is used twice`); TALLY.problems++; }
          else pathKeys.add(p.key);
          reqEs(pWhere, p, 'label');
          reqEs(pWhere, p, 'blurb');
          if (!hasVal(p.label)) { err(`${pWhere}: a path needs a label (the chooser card's name)`); TALLY.problems++; }
          const own = (Array.isArray(a.steps) ? a.steps : []).filter(s => s && s.path === p.key).length;
          if (!own) { err(`${pWhere}: path "${p.key}" has no steps — tag at least one step with path: '${p.key}'`); TALLY.problems++; }
        });
        pathActivities++;
      }
    }
    /* Shared steps come LAST (the PATHS note in app.js: an untagged step "comes after whichever path was
       taken (the tail)"). The student's route keeps file order, but the chooser and the console preview list each path's
       steps and then the shared ones, so a shared step written before a path step is walked in one order and previewed in
       another (found by the 2026-11-06 Friday check; no card was affected). Needs a tagged step AFTER it to be wrong. */
    if ('paths' in a && Array.isArray(a.paths) && a.paths.length >= 2 && Array.isArray(a.steps)) {
      const lastTagged = a.steps.reduce((m, s, si) => (s && s.path ? si : m), -1);
      a.steps.forEach((s, si) => {
        /* `!('path' in s)`: a present-but-empty `path` is reported by the steps loop above; one report per bad step. */
        if (s && typeof s === 'object' && !('path' in s) && si < lastTagged) {
          err(`${where} · steps[${si}]: a step with no path comes before the path step at steps[${lastTagged}] — the route walks file order but the chooser and the console preview put shared steps last; move it after the last path step (on a card students have used, moving a step shifts the ticks of every step it passes: tag it to a path instead, or move it before the class reaches the card)`);
          TALLY.problems++;
        }
      });
    }
    if (isCheck) { /* no steps — see 1y */ }
    /* A practice card has no help ladder: `steps: []` (Jonathan,
       2026-10-07). Every other activity needs its steps. */
    else if (!Array.isArray(a.steps) || (!a.steps.length && !(a.view === 'card' && a.card))) { err(`${where}: "steps" should be a non-empty array`); TALLY.problems++; }
    else {
      a.steps.forEach((s, si) => {
        const sWhere = `${where} · steps[${si}]`;
        if (!s || typeof s !== 'object') { err(`${sWhere}: not an object`); TALLY.problems++; return; }
        if ('path' in s) {
          if (!('paths' in a)) { err(`${sWhere}: path "${s.path}" on an activity with no "paths"`); TALLY.problems++; }
          else if (!pathKeys.has(s.path)) { err(`${sWhere}: path "${s.path}" is not one of the activity's paths (${[...pathKeys].join(', ')})`); TALLY.problems++; }
        }
        reqEs(sWhere, s, 'text');
        reqEs(sWhere, s, 'label');   // optional step head ("Step 4: Tune it back")
        if ('figure' in s || 'figureAlt' in s || 'figureAlt_es' in s) {
          err(`${a.id} step ${si + 1}: activities carry no figures (2026-09-23) — delete the step or the key`); TALLY.problems++;
        }
        /* CHORD CHARTS (step.chordCharts, caChordChartsHtml — 2026-12-03; the note atop class-activities.js): 1 to 4
           chord names, each a key of guitar-diagrams.js's CHORD_DIAGRAMS, no name twice. The one drawn picture an
           activity step may carry; the figure ban above stays. A name that is not a key would draw nothing. */
        if ('chordCharts' in s) {
          const cc = s.chordCharts, cWhere = `${a.id} step ${si + 1} · chordCharts`;
          if (!Array.isArray(cc) || cc.length < 1 || cc.length > 4) { err(`${cWhere}: should be an array of 1 to 4 chord names (got ${Array.isArray(cc) ? `${cc.length} names` : JSON.stringify(cc)})`); TALLY.problems++; }
          else {
            const seen = new Set();
            cc.forEach((n, ni) => {
              if (typeof n !== 'string' || !Object.prototype.hasOwnProperty.call(chordDiagrams, n)) { err(`${cWhere}[${ni}]: "${n}" is not a chord in guitar-diagrams.js's CHORD_DIAGRAMS (${Object.keys(chordDiagrams).length} names, e.g. Em, Am, C, G, D) — the chart would draw nothing`); TALLY.problems++; }
              else if (seen.has(n)) { err(`${cWhere}[${ni}]: "${n}" is listed twice`); TALLY.problems++; }
              else { seen.add(n); chordChartCount++; }
            });
            chordChartSteps++;
          }
        }
        /* CHART NOTE (step.chartNote, 2026-12-11): one line drawn after the charts, so only on a step with charts; its
           Spanish twin like every step line. */
        reqEs(sWhere, s, 'chartNote');
        if (('chartNote' in s || 'chartNote_es' in s) && !('chordCharts' in s)) { err(`${a.id} step ${si + 1}: chartNote on a step with no chordCharts — the note is drawn after the charts, so it would never show`); TALLY.problems++; }
        if (s.video) {
          if (!s.video.id || /placeholder/i.test(s.video.id)) { err(`${sWhere}: video.id is missing or a placeholder — verify via oEmbed before shipping (see CLAUDE.md "Videos")`); TALLY.problems++; }
          if (s.video.label) reqEs(sWhere, s.video, 'label');
        }
        if (s.link) reqEs(sWhere, s.link, 'label');
        /* A drawn strum pattern (step.strum, buildStrum in app.js — ca-46,
           2026-11-03): eight eighth-note slots of D / U / . / - (a stop; no card uses it), starting on a
           strum (the first sequence entry plays at once); every bar names a
           chord in `chords`; every chord's midi recomputed from its frets. */
        if (s.strum) {
          strumSteps++;
          const mWhere = `${sWhere} · strum`;
          reqEs(mWhere, s.strum, 'caption');
          if (!/^[DU][DU.\-]{7}$/.test(String(s.strum.pattern || ''))) { err(`${mWhere}: pattern "${s.strum.pattern}" must be 8 slots of D, U, . or - and start on D or U`); TALLY.problems++; }
          const chords = (s.strum.chords && typeof s.strum.chords === 'object') ? s.strum.chords : {};
          if (!Array.isArray(s.strum.bars) || !s.strum.bars.length) { err(`${mWhere}: "bars" should be a non-empty array of chord names`); TALLY.problems++; }
          if ('barsPerRow' in s.strum && ![1, 2, 4].includes(s.strum.barsPerRow)) { err(`${mWhere}: barsPerRow ${s.strum.barsPerRow} — 1, 2 or 4 (buildStrum draws two a row by default)`); TALLY.problems++; }
          else s.strum.bars.forEach((name, bi) => { if (!chords[name]) { err(`${mWhere} · bars[${bi}]: "${name}" is not in "chords"`); TALLY.problems++; } });
          Object.keys(chords).forEach(name => {
            const c = chords[name] || {};
            if (!Array.isArray(c.frets)) { err(`${mWhere} · chords.${name}: needs "frets"`); TALLY.problems++; return; }
            caChordProblems({ frets: c.frets, midi: c.midi, note: name }).forEach(p => { err(`${mWhere} · chords.${name}: ${p}`); TALLY.problems++; });
          });
        }
        if (s.tab) {
          const tWhere = `${sWhere} · tab`;
          reqEs(tWhere, s.tab, 'caption');
          reqEs(tWhere, s.tab, 'title');
          const strRe = /^[eBGDAE]$/;
          const checkNote = (n, where) => {
            if (!n || typeof n !== 'object') { err(`${where}: not an object`); TALLY.problems++; return; }
            // A chord on one beat (a power chord — ca-29..ca-33, 2026-10-05):
            // `frets: [[string, fret], ...]` with `midi` the matching array,
            // the same shape Module 3's tabs use. Checked by caChordProblems.
            if (Array.isArray(n.frets)) {
              caChordProblems(n).forEach(p => { err(`${where}: ${p}`); TALLY.problems++; });
              if (!hasVal(n.note)) { err(`${where}: missing "note"`); TALLY.problems++; }
              return;
            }
            if (!strRe.test(n.string || '')) { err(`${where}: string "${n.string}" is not one of e/B/G/D/A/E`); TALLY.problems++; }
            if (!Number.isInteger(n.fret) || n.fret < 0) { err(`${where}: fret "${n.fret}" is not an integer >= 0`); TALLY.problems++; }
            if (!hasVal(n.note)) { err(`${where}: missing "note"`); TALLY.problems++; }
            if (typeof n.midi !== 'number') { err(`${where}: midi "${n.midi}" is not numeric`); TALLY.problems++; }
            checkFinger(where, n);
          };
          if (Array.isArray(s.tab.phrases)) {
            s.tab.phrases.forEach((p, pi) => {
              const pWhere = `${tWhere} · phrases[${pi}]`;
              reqEs(pWhere, p, 'label');
              (p.notes || []).forEach((n, ni) => checkNote(n, `${pWhere} · notes[${ni}]`));
            });
          } else if (Array.isArray(s.tab.notes)) {
            s.tab.notes.forEach((n, ni) => checkNote(n, `${tWhere} · notes[${ni}]`));
          }
        }
      });
    }
  });

  /* The old 1..N contiguity rule is GONE (2026-09-16). It guarded a
     teaching order the file no longer owns: the console's activity board
     does, and `number` there is only the tiebreak used to seed a board
     that has never been written. A gap in it now means nothing, and
     failing a push over one would force a pointless retype every time an
     activity is added or retired. Ids are still unique (checked above) and
     that is the one thing progress is keyed to. */
  /* Both step renderers draw step.strum through the one builder — a field
     wired into one renderer is invisible in the other (CLAUDE.md, "TWO step
     renderers"). Only checked while some step uses it. */
  if (strumSteps) {
    const appSrc = siteSource('app.js', ROOT);
    const tchSrc = siteSource('teacher.js', ROOT);
    /* THE STEP PLAN (2026-12-03): each renderer draws a strum with its table's `strum` drawer; 1v runs both. */
    if (!/buildStrum\(\s*step\.strum\s*,/.test(constTableEntry(appSrc, 'CA_STEP_PART_HTML', 'strum') || '')) { err('1d: caStepHtml()\'s strum drawer (CA_STEP_PART_HTML.strum, app.js) no longer draws step.strum with buildStrum()'); TALLY.problems++; }
    if (!/buildStrum\(\s*s\.strum\s*,/.test(constTableEntry(tchSrc, 'TEACHER_STEP_PART_HTML', 'strum') || '')) { err('1d: the console preview\'s strum drawer (TEACHER_STEP_PART_HTML.strum, teacher.js) no longer draws step.strum with buildStrum()'); TALLY.problems++; }
    /* ▶ Play clicks on every strum board (2026-11-04): it opens the rail Metronome at 60 BPM
       in 4/4 and starts it. The smoke test clicks it for real; this pins the wiring. */
    const sm = appSrc.match(/function strumOpenMetro\(btn\)\{([\s\S]*?)\n\}/);
    if (!/class="play-seq-btn strum-clicks-btn" onclick="strumOpenMetro\(this\)"/.test(appSrc)) { err('1d: buildStrum() no longer draws the ▶ Play clicks button (strum-clicks-btn → strumOpenMetro())'); TALLY.problems++; }
    if (!/data-clicks="\$\{spec\.bars\.length \* 4\}"/.test(appSrc) || !/down: h\.dir === 'D'/.test(appSrc)) { err('1d: ▶ Play strum no longer carries data-clicks (4 per bar) and a down flag per strum'); TALLY.problems++; }
    if (!/const nClicks = btnEl && btnEl\.dataset \? parseInt\(btnEl\.dataset\.clicks, 10\) : 0;/.test(appSrc) || !/m\.down === true \? STRUM_DOWN_GAIN : hasBeats && m\.down === false \? STRUM_UP_GAIN/.test(appSrc) || !/const STRUM_DOWN_GAIN = 1\.25;/.test(appSrc) || !/const STRUM_UP_GAIN = 0\.8;/.test(appSrc)) { err('1d: startPlaySequence() no longer clicks every beat for a data-clicks button or accents down strums'); TALLY.problems++; }
    if (!/const STRUM_METRO_BPM = 60;/.test(appSrc)) { err('1d: STRUM_METRO_BPM is no longer 60 (the fallback tempo for Play clicks when a card has no BPM slider)'); TALLY.problems++; }
    if (!sm || !/setTimeout\(\(\) => \{ if\(!pop\.classList\.contains\('open'\)\) togglePopup\('metro'\); \}, 0\)/.test(sm[1]) || !/readGroupBpm\(btn, STRUM_METRO_BPM\)/.test(sm[1]) || !/onBpmSlider\(String\(slider\.value\)\)/.test(sm[1]) || !/setMetroMeter\(4\)/.test(sm[1]) || !/startMetro\(\)/.test(sm[1])) { err('1d: strumOpenMetro() must open the Metronome popup, set STRUM_METRO_BPM, put the meter on 4/4 and start it'); TALLY.problems++; }
    if (!/'strum\.clicks':\s*\{ en: 'Play clicks', es: 'Tocar clics' \}/.test(readFileSync(join(ROOT, 'i18n.js'), 'utf8'))) { err('1d: i18n strum.clicks (Play clicks / Tocar clics) is missing'); TALLY.problems++; }
  }
  const numbered = activities.filter(a => a && a.kind !== 'check');
  const checks = activities.length - numbered.length;
  /* Both renderers draw a paths activity through the one chooser builder
     (caPathChooserHtml) and walk the same route split (caPathSteps /
     caSharedSteps) — the student card in caCardBodyBlockHtml, the console
     preview in renderTeacherActivityDetail. A field wired into one side only
     is invisible on the other (CLAUDE.md, two renderers). */
  if (pathActivities) {
    const appSrc = siteSource('app.js', ROOT);
    const tchSrc = siteSource('teacher.js', ROOT);
    /* Since Look 1 (2026-11-17) an open Focus card's "Change path" row sits at the right end of the step row (caStepRowHtml). */
    if (!/\$\{chooser \? caPathChooserHtml\(a\) : stepsHtml && focus \? caStepRowHtml\(a, openStepIdx\) : caPathRowHtml\(a\)\}/.test(appSrc)
      || !/function caStepRowHtml\(a, cur\)\{\s*return `<div class="ca-step-row">\$\{caFocusDotsHtml\(a, cur\)\}\$\{caPathRowHtml\(a\)\}<\/div>`;/.test(appSrc)) { err('1d: caCardBodyBlockHtml() in app.js no longer draws the path chooser / the "Change path" row (in the step row, caStepRowHtml)'); TALLY.problems++; }
    if (!/const stepsHtml = \(card \|\| chooser\) \? '' : route\.map\(\(si, pos\) => caStepHtml\(a, steps\[si\], si, si === openStepIdx/.test(appSrc)) { err('1d: caCardBodyBlockHtml() in app.js no longer walks caRoute(a) with the step\'s flat index as the key'); TALLY.problems++; }
    if (!/caPathChooserHtml\(a,\{preview:true\}\)/.test(tchSrc) || !/caPathSteps\(a,pathKey\)\.concat\(caSharedSteps\(a\)\)/.test(tchSrc)) { err('1d: renderTeacherActivityDetail() in teacher.js no longer draws the path chooser and walks the route by path'); TALLY.problems++; }
  }
  /* `forUnit` is a CONSOLE-ONLY hint: no student-side file may name it, comments included (a student read of it
     would make an author's note change what a student sees). Every app and arcade part, i18n.js, index.html (its
     inline scripts), the stand-alone student scripts (tuner.js, fab-tools.js, site-fill.js, guitar-diagrams.js), the
     live-*.js, trainer-*.js and fingerview-*.js parts, and every .js / .html under tabs/. A computed key is out of a grep's reach. */
  {
    const rootJs = readdirSync(ROOT).filter(f => /^(live|trainer|fingerview)-.*\.js$/.test(f));
    const tabFiles = readdirSync(join(ROOT, 'tabs')).filter(f => /\.(js|html)$/.test(f)).map(f => 'tabs/' + f);
    /* Review 2026-12-03 (R2-1): the hand-kept list missed practice-minutes.js, which index.html loads on every
       student page. So every local script index.html tags is read too (class-activities.js itself carries the
       field and is the one left out), with config-main.js and the other student pages at the root. */
    const tagged = [...readFileSync(join(ROOT, 'index.html'), 'utf8').matchAll(/<script[^>]*\bsrc="([^"?#]+\.js)/g)].map(m => m[1]).filter(f => !/^https?:/.test(f) && f !== 'class-activities.js' && existsSync(join(ROOT, f)));
    const rootHtml = readdirSync(ROOT).filter(f => /\.html$/.test(f));
    const files = [...new Set([...siteParts('app.js', ROOT), ...siteParts('coach.js', ROOT), 'i18n.js', 'config-main.js', 'tuner.js', 'fab-tools.js', 'site-fill.js', 'guitar-diagrams.js', ...tagged, ...rootHtml, ...rootJs, ...tabFiles])];
    if (!files.includes('practice-minutes.js') || !files.includes('index.html')) { err('1d: the forUnit student-side file list no longer holds practice-minutes.js and index.html — index.html\'s script tags are not being read'); TALLY.problems++; }
    /* Review 2026-12-03 (R2-10): which cards carry the hint is pinned, unit by unit, because it decides what the
       console's "Assign all N to Unit U" button places. A card that loses or gains `forUnit` is a decision: re-pin. */
    const FOR_UNIT_PIN = { 4: ['ca-63', 'ca-91', 29] };   // 2026-12-12: +1, ca-90 (Just Like Heaven, the Play Along on The Cure's record, three parts). 2026-12-12: +1, ca-91 (Open Chords — The Easy F). 2026-12-10: +1, ca-89 (Ain't No Sunshine, the Play Along on the Bill Withers record). 2026-12-08: +1, ca-88 (I Was Made For Lovin' You, the Play Along on the KISS record). 2026-12-07: +3, ca-85 to ca-87 (Finger Gyms 7 to 9). 2026-12-03: Unit 4 (Open Chords), ca-63 to ca-84, 22 cards
    const forUnitNow = {};
    activities.forEach(a => { if (a && 'forUnit' in a) (forUnitNow[a.forUnit] = forUnitNow[a.forUnit] || []).push(a.id); });
    const forUnitShape = o => JSON.stringify(Object.keys(o).sort().map(u => [u, ...o[u]]));
    const forUnitGot = Object.fromEntries(Object.entries(forUnitNow).map(([u, ids]) => { const n = ids.map(x => +x.slice(3)).sort((x, y) => x - y); return [u, ['ca-' + n[0], 'ca-' + n[n.length - 1], n.length]]; }));
    if (forUnitShape(forUnitGot) !== forUnitShape(FOR_UNIT_PIN)) { err(`1d: the cards that carry forUnit changed — now ${JSON.stringify(forUnitGot)} (unit: lowest id, highest id, count), pinned ${JSON.stringify(FOR_UNIT_PIN)}. This is what the console's "Assign all" button places for that unit. Meant → update FOR_UNIT_PIN in checks.mjs 1d`); TALLY.problems++; forUnitBad++; }
    const readers = files.filter(f => { try { return /\bforUnit\b/.test(readFileSync(join(ROOT, f), 'utf8')); } catch { return false; } });
    if (readers.length) { err(`1d: forUnit is a console-only hint (FOR UNIT atop class-activities.js), but ${readers.join(', ')} name${readers.length === 1 ? 's' : ''} it — student code must never read it; only teacher-*.js may`); TALLY.problems++; }
    else if (forUnitBad === 0) ok(`1d: forUnit on ${forUnitCards} card${forUnitCards === 1 ? '' : 's'}, every one a MODULE_MANIFEST unit (${unitNums.length} units read); named in none of ${files.length} student-side files (the app, arcade, live and trainer parts, every local script index.html tags but class-activities.js, the root *.html pages, config-main.js, i18n.js, tabs/*.js and *.html)`);
  }
  if (TALLY.problems === 0) ok(`${activities.length} class activit${activities.length === 1 ? 'y' : 'ies'} (${checks} exit check${checks === 1 ? '' : 's'}) — all valid; order lives on the console board; ${strumSteps} strum step${strumSteps === 1 ? '' : 's'}, both renderers draw them; ${pathActivities} with paths, both renderers draw the chooser, every shared step after the last path step; ${chordChartSteps} step${chordChartSteps === 1 ? '' : 's'} with chord charts (${chordChartCount} charts, every name one of the ${Object.keys(chordDiagrams).length} in CHORD_DIAGRAMS)`);
  checkExitChecks(activities);
  checkActivityTitleNumbers(activities);
  checkActivityDeckAnswers(activities);
}

/* ════════════════════════════════════════════════════════════════════
   1bi. A CLASS-ACTIVITY DECK SHOWS ITS ANSWER (2026-09-29). ca-11, ca-12,
   ca-17 and ca-22 all dealt the one-sided `naturals` deck — a note name and
   a "Done" button, nothing to check against — under a "7 of 7" or "five in
   a row" standard the student had no way to score. Jonathan found it on
   ca-22 step 2. Two rules:
   - every `drill: { type:'deck' }` in class-activities.js names a deck with
     a `back`, so the card can be flipped to the answer;
   - every `naturals-<string>` deck's backs are recomputed from the
     fretboard (natural notes, frets 0–12, the open note at "0 / 12"), the
     way 1y recomputes exit-check keys — a wrong fret doesn't look broken,
     it just tells a student who was right that they were wrong.
   ════════════════════════════════════════════════════════════════════ */
function checkActivityDeckAnswers(activities) {
  head('1bi. Class-activity decks show the answer');
  let DECKS;
  try { DECKS = loadConstObject(siteSource('app.js', ROOT), 'DECKS'); }
  catch (e) { err(`could not load DECKS from app.js — 1bi cannot check this: ${e.message}`); TALLY.problems++; return; }
  let bad = 0, used = 0;
  activities.forEach(a => (a && a.steps || []).forEach((st, si) => {
    const d = st && st.drill;
    if (!d || d.type !== 'deck') return;
    used++;
    const def = DECKS[d.deck];
    if (!def) return;   // an unknown id is 1f's to report
    if (!def.back) { err(`${a.id} step ${si + 1}: deck '${d.deck}' has no back — the student can't check the answer (use a two-sided deck, e.g. naturals-lowE / naturals-A)`); TALLY.problems++; bad++; }
  }));
  const OPEN = { lowE: 'E', A: 'A', D: 'D', G: 'G', B: 'B', e: 'E' };
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  let decks = 0;
  for (const [id, def] of Object.entries(DECKS)) {
    const m = /^naturals-(lowE|A|D|G|B|e)$/.exec(id);
    if (!m) continue;
    decks++;
    const open = NAMES.indexOf(OPEN[m[1]]);
    const frets = {};
    for (let f = 0; f <= 12; f++) {
      const n = NAMES[(open + f) % 12];
      if (n.includes('#')) continue;
      (frets[n] = frets[n] || []).push(f);
    }
    const want = Object.fromEntries(Object.entries(frets).map(([n, fs]) => [n, fs.join(' / ')]));
    const seen = new Set();
    for (const c of def.cards || []) {
      seen.add(c.f);
      if (want[c.f] === undefined) { err(`DECKS['${id}']: card '${c.f}' is not a natural note on that string`); TALLY.problems++; bad++; }
      else if (c.b !== want[c.f]) { err(`DECKS['${id}']: '${c.f}' says fret "${c.b}", the fretboard says "${want[c.f]}"`); TALLY.problems++; bad++; }
    }
    for (const n of Object.keys(want)) if (!seen.has(n)) { err(`DECKS['${id}']: no card for ${n}`); TALLY.problems++; bad++; }
  }
  if (used === 0) { err('1bi found no deck drill in class-activities.js — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (decks === 0) { err('1bi found no naturals-<string> deck in app.js — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (bad === 0) ok(`${used} class-activity deck drills all show their answer; ${decks} per-string note decks match the fretboard`);
}

/* ════════════════════════════════════════════════════════════════════
   1y. EXIT-CHECK DATA — every kind:'check' activity in class-activities.js
   is a self-grading assessment, which makes a typo in it worse than a typo
   anywhere else on the site: a wrong `answer` doesn't look broken, it just
   silently marks a correct student wrong and lands that score on their
   progress doc in front of the teacher.

   So this does not merely shape-check the data — it RECOMPUTES every
   answer from the fretboard. A noteName answer is checked against
   NOTE_NAMES[(OPEN[string] + fret) % 12] (the same 12-name table app.js
   uses as SD_NOTE_NAMES), and every nextNote note and answer must carry
   the midi its own string+fret implies. The choice list is checked for
   exactly one entry matching the answer, so an item can neither be
   unanswerable nor have two right answers.

   noteName answers must also be NATURALS: the choice row is the seven
   naturals A–G in fixed order (app.js SD_NATURALS), so a fret whose true
   note is a sharp has no correct button to press.

   Item `label`s are swept for the same retired slang 1w guards. 1w's own
   FIELD_RE has no `label` (widening it would re-scan every module step
   label), so the compiled regex is hoisted to module scope and reused here.
   ════════════════════════════════════════════════════════════════════ */
const EC_OPEN_MIDI = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
const EC_STRING_KINDS = { lowE: 40, A: 45, D: 50, G: 55, B: 59, highE: 64 };
const EC_NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const EC_NATURALS = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
const ecNorm = n => String(n == null ? '' : n).replace(/#/g, '♯').trim();

/* A chord note in a class-activity tab or practice card (2026-10-05, the
   power-chord whole songs ca-29..ca-33): `frets: [[string, fret], ...]`
   and `midi` the matching array, in the same order. Every pitch is
   recomputed from the fretboard — a wrong midi plays a chord the tab
   doesn't show — and a two-note chord a 5th apart must be named for its
   root ("A5"). A function declaration, so the step-tab check (which runs
   before the consts above are reached) can call it; it reads no consts. */
function caChordProblems(n) {
  const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const out = [];
  const fr = n.frets;
  if (fr.length < 2) out.push(`frets has ${fr.length} entr${fr.length === 1 ? 'y' : 'ies'} — use string/fret for one note`);
  if (!Array.isArray(n.midi) || n.midi.length !== fr.length) { out.push(`midi must be an array with one pitch per frets entry`); return out; }
  const seen = new Set();
  fr.forEach((p, i) => {
    const [s, f] = Array.isArray(p) ? p : [];
    if (!(s in OPEN)) { out.push(`frets[${i}]: string "${s}" is not one of e/B/G/D/A/E`); return; }
    if (!Number.isInteger(f) || f < 0) { out.push(`frets[${i}]: fret "${f}" is not an integer >= 0`); return; }
    if (seen.has(s)) out.push(`frets[${i}]: string ${s} appears twice`);
    seen.add(s);
    if (n.midi[i] !== OPEN[s] + f) out.push(`midi[${i}] ${n.midi[i]} is not ${s}-string fret ${f} (${OPEN[s] + f})`);
  });
  const rootNamed = lo => {
    const want = NAMES[lo % 12] + '5';
    /* A flat spelling is the same chord — Bb5 in the key of F (ca-36),
       where A#5 would be wrong on the page. */
    const FLAT = { 'D♭': 'C♯', 'E♭': 'D♯', 'G♭': 'F♯', 'A♭': 'G♯', 'B♭': 'A♯' };
    const got = ecNorm(n.note).replace(/^([A-G])b/, '$1♭').replace(/^([A-G]♭)/, (m, f) => FLAT[f] || f);
    return got !== want ? `note "${n.note}" — a root and the 5th above it is ${want}` : null;
  };
  if (!out.length && fr.length === 2) {
    const lo = Math.min(...n.midi), hi = Math.max(...n.midi);
    if (hi - lo === 7) { const bad = rootNamed(lo); if (bad) out.push(bad); }
  }
  // The three-finger power chord the cards draw (root, 5th, root an octave up): named for its root too. An F5 carrying G5's frets read as fine before.
  if (!out.length && fr.length === 3) {
    const m3 = n.midi.slice().sort((x, y) => x - y);
    if (m3[1] - m3[0] === 7 && m3[2] - m3[0] === 12) { const bad = rootNamed(m3[0]); if (bad) out.push(bad); }
  }
  return out;
}

function checkExitChecks(activities) {
  head('1y. Exit-check data (answers recomputed from the fretboard)');
  const checks = (activities || []).filter(a => a && a.kind === 'check');
  if (!checks.length) { ok('no exit checks yet'); return; }
  let bad = 0;
  const fail = (where, msg) => { err(`${where}: ${msg}`); TALLY.problems++; bad++; };

  for (const a of checks) {
    const w = `${a.id}`;
    const c = a.check;
    if (!c || typeof c !== 'object') { fail(w, 'missing a "check" object'); continue; }
    if (c.type !== 'nextNote' && c.type !== 'noteName') { fail(w, `check.type "${c.type}" is not 'nextNote' or 'noteName'`); continue; }
    if ('retake' in c && typeof c.retake !== 'boolean') fail(w, `check.retake "${c.retake}" is not a boolean`);
    const items = c.items;
    if (!Array.isArray(items) || !items.length) { fail(w, 'check.items should be a non-empty array'); continue; }
    if (items.length > 10) fail(w, `check.items has ${items.length} items — 10 is the ceiling (a check is a quick turn-in, not a test)`);

    // Slang sweep over item labels — 1w's field list can't see these.
    items.forEach((it, i) => {
      for (const f of ['label', 'label_es']) {
        if (!it || !it[f]) continue;
        for (const m of String(it[f]).matchAll(SLANG_RE)) fail(`${w} · items[${i}].${f}`, `banned phrase "${m[0]}" (see 1w)`);
      }
    });

    if (c.type === 'nextNote') {
      if ('bpm' in c && (!Number.isInteger(c.bpm) || c.bpm < 40 || c.bpm > 160))
        fail(w, `check.bpm "${c.bpm}" is not an integer 40–160`);
      const note = (n, nw) => {
        if (!n || typeof n !== 'object') { fail(nw, 'not an object'); return; }
        if (!/^[eBGDAE]$/.test(n.string || '')) { fail(nw, `string "${n.string}" is not one of e/B/G/D/A/E`); return; }
        if (!Number.isInteger(n.fret) || n.fret < 0) { fail(nw, `fret "${n.fret}" is not an integer >= 0`); return; }
        if (n.note === undefined || n.note === null || n.note === '') { fail(nw, 'missing "note"'); return; }
        if (typeof n.midi !== 'number') { fail(nw, `midi "${n.midi}" is not numeric`); return; }
        const want = EC_OPEN_MIDI[n.string] + n.fret;
        if (n.midi !== want) fail(nw, `midi ${n.midi} does not match ${n.string}-string fret ${n.fret} (should be ${want}) — the site would play a note the tab doesn't show`);
        const trueNote = EC_NOTE_NAMES[want % 12];
        if (ecNorm(n.note) !== trueNote) fail(nw, `note "${n.note}" is not ${n.string}-string fret ${n.fret} (that is ${trueNote})`);
      };
      items.forEach((it, i) => {
        const iw = `${w} · items[${i}]`;
        if (!it || typeof it !== 'object') { fail(iw, 'not an object'); return; }
        for (const f of ['label', 'label_es']) if (!it[f]) fail(iw, `missing "${f}"`);
        if (!Array.isArray(it.notes) || !it.notes.length) fail(iw, '"notes" should be a non-empty array');
        else it.notes.forEach((n, ni) => note(n, `${iw} · notes[${ni}]`));
        if (!it.answer || typeof it.answer !== 'object') { fail(iw, 'missing an "answer" note'); return; }
        note(it.answer, `${iw} · answer`);
        const ch = it.choices;
        if (!Array.isArray(ch) || ch.length < 3) { fail(iw, `"choices" needs at least 3 entries (has ${Array.isArray(ch) ? ch.length : 0})`); return; }
        const frets = new Set();
        ch.forEach((x, xi) => {
          const cw = `${iw} · choices[${xi}]`;
          if (!x || typeof x !== 'object') { fail(cw, 'not an object'); return; }
          if (!Number.isInteger(x.fret) || x.fret < 0) fail(cw, `fret "${x.fret}" is not an integer >= 0`);
          if (!x.note) fail(cw, 'missing "note"');
          // Picks are stored as the fret alone, so two choices on one fret
          // would be indistinguishable in the saved result.
          if (frets.has(x.fret)) fail(cw, `fret ${x.fret} appears twice — a pick is stored as its fret, so duplicates are ambiguous`);
          frets.add(x.fret);
        });
        const hits = ch.filter(x => x && x.fret === it.answer.fret && ecNorm(x.note) === ecNorm(it.answer.note)).length;
        if (hits !== 1) fail(iw, `${hits} of ${ch.length} choices match the answer (fret ${it.answer.fret} · ${it.answer.note}) — exactly 1 required`);
      });
    } else {
      const open = EC_STRING_KINDS[c.string];
      if (open === undefined) { fail(w, `check.string "${c.string}" is not one of lowE/A/D/G/B/highE`); continue; }
      items.forEach((it, i) => {
        const iw = `${w} · items[${i}]`;
        if (!it || typeof it !== 'object') { fail(iw, 'not an object'); return; }
        if (!Number.isInteger(it.fret) || it.fret < 0 || it.fret > 12) { fail(iw, `fret "${it.fret}" is not an integer 0–12`); return; }
        const trueNote = EC_NOTE_NAMES[(open + it.fret) % 12];
        if (!EC_NATURALS.has(trueNote))
          fail(iw, `${c.string} fret ${it.fret} is ${trueNote}, a sharp — the choice row is the seven naturals, so this item has no right button`);
        else if (ecNorm(it.answer) !== trueNote)
          fail(iw, `answer "${it.answer}" is wrong — ${c.string} fret ${it.fret} is ${trueNote}`);
      });
    }
  }
  if (bad === 0) {
    const n = checks.reduce((t, a) => t + ((a.check && a.check.items) || []).length, 0);
    ok(`${checks.length} exit check${checks.length === 1 ? '' : 's'}, ${n} question${n === 1 ? '' : 's'} — every answer key recomputed from the fretboard`);
  }
}

/* ════════════════════════════════════════════════════════════════════
   1l. SERIES NUMBERS INSIDE ACTIVITY TITLES — some activities come in a
   named series ("Finger Gym 1", "Finger Gym 2", …). That digit counts
   within the series, NOT within the course: the first Finger Gym is
   Finger Gym 1 even though the class meets it as activity #3 (Jonathan,
   2026-08-20). So it is deliberately independent of the course position,
   and this check does NOT pin the two together — an earlier version did,
   which is what pushed the series to 3..8 in the first place.

   What it does enforce is that each series reads 1, 2, 3, … : group
   titles by the words before the digit, sort, and fail on a gap, a
   duplicate, or a backwards jump. The sort is by NUMERIC ID (2026-09-16),
   not by `number` as it was — a series is authored in order, ids are
   handed out in order and never move, and the course position now lives
   on the console's activity board where this file can't see it. Inserting
   a Gym in the middle still means retyping every later Gym's digit.
   EN and ES are grouped separately, so a translated series has to stay
   in step with itself too.

   Only a number in "series position" counts — one that ends the title or
   is followed by a — / – / - / : separator. A number that is part of the
   prose ("Play 3 Chords", "Happy Birthday in 6/8") is left alone. If a
   title ever legitimately ends in a non-series number, reword it rather
   than loosening this.
   ════════════════════════════════════════════════════════════════════ */
const activityIdNum = id => { const m = /^ca-(\d+)$/.exec(String(id)); return m ? Number(m[1]) : Infinity; };
function checkActivityTitleNumbers(activities) {
  head('1l. Numbered activity series run 1..N in order');
  // A standalone integer that ends the string or hands off to a separator.
  const POS_RE = /(?:^|\s)(\d+)(?=\s*(?:[—–:-]\s|$))/;
  // series key -> [{ id, idNum, seriesNum, title }], one map per language.
  const series = new Map();
  for (const a of activities) {
    for (const field of ['title', 'title_es']) {
      const title = a[field];
      if (typeof title !== 'string') continue;
      const m = POS_RE.exec(title);
      if (!m) continue;
      const name = title.slice(0, m.index).trim();
      if (!name) continue;               // a bare "3" is prose, not a series
      const key = `${field}::${name.toLowerCase()}`;
      if (!series.has(key)) series.set(key, { field, name, entries: [] });
      series.get(key).entries.push({ id: a.id, idNum: activityIdNum(a.id), seriesNum: Number(m[1]), title });
    }
  }
  let bad = 0;
  for (const { field, name, entries } of series.values()) {
    entries.sort((x, y) => x.idNum - y.idNum);
    entries.forEach((e, i) => {
      if (e.seriesNum === i + 1) return;
      err(`${e.id}: ${field} "${e.title}" is #${i + 1} of the "${name}" series (by authoring order) but reads ${e.seriesNum} — the series has to run 1..${entries.length} (see class-activities.js header)`);
      TALLY.problems++; bad++;
    });
  }
  if (bad === 0) {
    const n = series.size;
    ok(n ? `${n} numbered title series — each runs 1..N by authoring order` : 'no numbered activity title series');
  }
}

/* ════════════════════════════════════════════════════════════════════
   1ah. THE THREE VISIBILITY RULES STAY IN STEP — "can a student see this
   class activity?" is answered by three hand-kept copies that deliberately
   do NOT share code, because each reads a different source: caIsVisible()
   in app.js (the student's own globals, populated by loadClassConfig),
   teacherActivityVisible() in teacher.js (the config object the console
   already holds), and journeyIsVisible() in tabs/journey.js (the config
   journey.js fetches for itself, on pages that never load app.js).

   All three carry a comment telling the next person to change them
   together, and on 2026-09-16 two of the three were changed and one was
   not — the board's new "assigned" condition went into app.js alone. The
   result was not a cosmetic drift: un-assigning a still-dated activity
   stopped blocking the main site while still blanking all six Journey
   pages, with nothing left on In-Class Activities to clear it. The console meanwhile
   kept counting it as a blocker for every student.

   So: each copy must test every CONCEPT below, and each must have the
   pinned number of early "not visible" guards. The counts are what make
   this a real ratchet rather than a keyword sweep — adding a fifth
   condition to one copy and not the others fails the push, which is the
   exact mistake it exists to catch. Journey's count is one higher because
   it reads the two retire maps separately instead of a merged set.
   ════════════════════════════════════════════════════════════════════ */
/* journey.js's copy of "assigned" (1ah). It has no app.js to ask, so its
   guard tests the two moves itself, through local variables. Matching the
   tokens anywhere in the body passed with the variables still defined but
   dropped from the guard (2026-10-25 review), so this finds the
   `if(…activityBoardSeeded…) return false;` guard and follows the names in
   its condition back through their var/let/const lines: the guard must reach
   cfg.songLibrary AND cfg.classSongs. */
function journeyAssignedGuardOk(raw) {
  const body = stripJsComments(raw);
  const decls = {};
  for (const m of body.matchAll(/\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;]*);/g)) decls[m[1]] = m[2];
  let cond = null;
  for (const m of body.matchAll(/\bif\s*\(/g)) {
    let depth = 0, i = m.index + m[0].length - 1, end = -1;
    for (; i < body.length; i++) {
      if (body[i] === '(') depth++;
      else if (body[i] === ')' && --depth === 0) { end = i; break; }
    }
    if (end < 0) continue;
    const c = body.slice(m.index + m[0].length, end);
    if (c.includes('activityBoardSeeded') && /^\s*return false;/.test(body.slice(end + 1))) { cond = c; break; }
  }
  if (cond === null) return false;
  const reaches = (expr, token, seen) => {
    if (expr.includes(token)) return true;
    return [...expr.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)].map(x => x[0])
      .some(id => decls[id] !== undefined && !seen.has(id) && reaches(decls[id], token, new Set([...seen, id])));
  };
  return reaches(cond, 'cfg.songLibrary', new Set()) && reaches(cond, 'cfg.classSongs', new Set());
}
function checkVisibilityParity() {
  head('1ah. caIsVisible / teacherActivityVisible / journeyIsVisible stay in step');
  const COPIES = [
    { file: 'app.js',          fn: 'caIsVisible',            guards: 4 },
    { file: 'teacher.js',      fn: 'teacherActivityVisible', guards: 4 },
    { file: 'tabs/journey.js', fn: 'journeyIsVisible',       guards: 5 },
  ];
  // Concept -> the token each copy is allowed to express it with. A copy
  // satisfies the concept if ANY of its patterns appears in its body.
  const CONCEPTS = [
    { name: 'archived/deleted', re: /retiredActivityIds|teacherActivityRetired|archivedActivities/ },
    /* Per file since 2026-10-25. "Assigned" is caBoardOrder's answer, which
       never assigns a library song or a teacher-only card — and Move to
       Songs / Move to Teacher view songs keep the card's board row for the
       trip back. teacher.js used to accept the bare activityBoardSeeded test
       here, read the raw row, and kept counting a moved card as a blocker for
       every student. So app.js and teacher.js must read the resolver itself,
       and journey.js (no app.js on those pages) must test both moves. */
    { name: 'assigned to the board (caBoardOrder: library songs and teacher-only cards never are)', re: {
      // In the guard itself, not just somewhere in the body.
      'app.js': /if\s*\(\s*!\s*caBoardView\(\)\.assigned\[a\.id\]\s*\)\s*return false;/,
      'teacher.js': /if\s*\(\s*!\s*\(\s*(?:view\s*\|\|\s*)?teacherBoardView\(cfg\)\s*\)\.assigned\[a\.id\]\s*\)\s*return false;/,
      'tabs/journey.js': { test: journeyAssignedGuardOk },
    } },
    { name: 'teacher hide toggle', re: /hiddenActivityIds|hiddenActivities/ },
    { name: 'release date', re: /caDate\(|activityDates/ },
    // 2026-10-13: the board's "Who" picker (config/class.activityStudents).
    { name: 'given to individual students', re: /caForMe\(|teacherActivityForStudent\(|journeyForStudent\(/ },
  ];
  let bad = 0;
  for (const c of COPIES) {
    let src;
    try { src = siteText(c.file, ROOT); }
    catch { err(`${c.file} is missing`); TALLY.problems++; bad++; continue; }
    const start = src.indexOf(`function ${c.fn}(`);
    if (start < 0) { err(`${c.file}: ${c.fn}() not found — if it was renamed, update 1ah`); TALLY.problems++; bad++; continue; }
    // Body = from the opening brace to its balancing one.
    const open = src.indexOf('{', start);
    let depth = 0, end = -1;
    for (let i = open; i < src.length; i++) {
      const skip = skipStringOrComment(src, i);
      if (skip !== null) { i = skip - 1; continue; }
      if (src[i] === '{') depth++;
      else if (src[i] === '}' && --depth === 0) { end = i; break; }
    }
    if (end < 0) { err(`${c.file}: could not read ${c.fn}()'s body`); TALLY.problems++; bad++; continue; }
    const body = src.slice(open, end + 1);
    for (const con of CONCEPTS) {
      const re = con.re instanceof RegExp ? con.re : con.re[c.file];
      if (!re || !re.test(body)) {
        err(`${c.file} · ${c.fn}(): never tests "${con.name}" — the other copies do, and all three have to agree on what hides an activity`);
        TALLY.problems++; bad++;
      }
    }
    const guards = (body.match(/return false;/g) || []).length;
    if (guards !== c.guards) {
      err(`${c.file} · ${c.fn}(): ${guards} early "return false" guards, expected ${c.guards} — a condition was added or removed here without matching the other two copies (see 1ah)`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok('all 3 visibility rules test the same 5 conditions, with matching guard counts');
}

export { caLongestRoute, validateClassActivities, EC_OPEN_MIDI, EC_NOTE_NAMES, ecNorm, caChordProblems,
  checkVisibilityParity };
