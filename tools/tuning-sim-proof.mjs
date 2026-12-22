#!/usr/bin/env node
/* Tuning Simulator proof (2026-11-06, levels added 2026-11-07).

   tuning-sim.html keeps its round logic between /* ROUND-LOGIC-START *\/ and
   /* ROUND-LOGIC-END *\/ with no DOM in it. This pulls that text out, runs it in a
   bare vm context (no document, no window) and plays 1,000 rounds on EACH of the
   four levels, twice: once on a seeded generator (the same every run) and once on
   Math.random. For every round it checks:

     - level 1: the detune is 12..45 cents, flat or sharp, and the tuner's note is
       the string's own note (never already green, never a new note)
     - levels 2-4 (Jonathan, 2026-12-18: the lesson's 12-note circle): the string starts
       whole notes away, plus or minus at most 20 cents: 1 on level 2, 2 on level 3, 1-2
       on level 4 plus about one round in four 3-5 away (far: the right answer is "stop
       and ask", the lesson's "more than 2 notes away"); never 6; the tuner shows ANOTHER
       note, sharps included; the smallest and largest of each level are both drawn
     - the right answer is Up for every flat start and Down for every sharp start
       (stop for a far one), and the circle of notes (ringMove, up = clockwise) gives the
       pitch's way and as many NOTES as frets between the two (worked out here from the
       pitch, not from the circle); the most notes a turned round starts away is the
       level's LEVEL_NOTES (the {m} of the level-up line, said through notesText())
     - no string comes twice in a row
     - turning the peg the pitch's way reaches the tuner showing the string's own note
       AND the sticky green band (the same +-8 in / +-11 out numbers as tuner.js) from
       every start, and never starts already done
   and, for all 120 pairs of different notes on the circle that are not 6 apart, that the
   short way gives the same way as the pitch. The drawing: ringPt puts E at the top and
   each next note 30 degrees CLOCKWISE on the screen, and for every pair the arrow ringArc
   draws turns clockwise for Up and counterclockwise for Down, through exactly the notes
   ringMove counts, round the ring's centre (the SVG arc worked out the way the SVG spec
   does, endpoint to centre). tools/smoke.mjs measures the arrow in a real browser.

   The sound (2026-12-22): ksBuffer and rateFor are run with a stand-in AudioContext at 44,100
   and 48,000 samples a second, and the pitch of what they make is MEASURED (the phase of the
   fundamental over time). At 0 cents, where the needle is centred, all six strings must
   sound within 1 cent of their note (before, they sounded 3 to 13 cents sharp).

   It also checks that what the page copies is still what the site says:
     - STRINGS matches STRING_TARGETS in tuner.js (all six frequencies)
     - the tuner's status words match i18n.js, English and Spanish

     node tools/tuning-sim-proof.mjs                 prove tuning-sim.html
     node tools/tuning-sim-proof.mjs --file <path>   prove another copy (break-it runs)

   Not part of checks.mjs (it is a tool); checks.mjs 1cp pins the defaults and the
   direction words, and runs ringPt / ringArc itself. */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const fi = args.indexOf('--file');
const FILE = fi >= 0 ? resolve(args[fi + 1]) : join(ROOT, 'tuning-sim.html');
const html = readFileSync(FILE, 'utf8');
const fails = [];
const must = (cond, msg) => { if (!cond) fails.push(msg); };

const m = html.match(/\/\* ROUND-LOGIC-START \*\/([\s\S]*?)\/\* ROUND-LOGIC-END \*\//);
if (!m) { console.error('tuning-sim-proof: no ROUND-LOGIC block in ' + FILE); process.exit(1); }
// The block is plain `const`s and functions; return them from one expression.
const ctx = vm.createContext({});
const L = vm.runInContext(`(function(){ ${m[1]}\n return { NOTES, WHEEL, LEVEL_NOTES, NEAR_MAX, STRINGS, MIN_DETUNE, MAX_DETUNE, LEVELS, JITTER, CLEAN_TO_LEVEL_UP, TICK_CENTS, PEG_LIMIT, DONE_MS, DEFAULTS, nearestNote, centsToFreq, makeRound, rightWay, ringMove, stickyInTune, RC, RA, ringPt, ringArc }; })()`, ctx);

/* Letters from the pitch alone: a note's place on the white keys (C D E F G A B, octave after octave). */
const midiOf = f => Math.round(12 * Math.log2(f / 440)) + 69;
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function run(name, rnd, level, N = 1000) {
  const tag = `${name} level ${level}`, LV = L.LEVELS[level - 1];
  const c = { rounds: 0, rangeOk: 0, letterOk: 0, wayOk: 0, ringOk: 0, noRepeat: 0, doneReach: 0, notDoneAtStart: 0, flat: 0, sharp: 0, far: 0, onSharp: 0 };
  const seen = new Set(), notes = new Set(); let prev = -1, minK = 99, maxK = 0, maxNear = 0;
  for (let n = 0; n < N; n++) {
    const r = L.makeRound(prev, rnd, level);
    c.rounds++;
    const k = Math.round(r.cents / 100), d = Math.abs(r.cents), tl = L.STRINGS[r.idx].note, far = Math.abs(k) > L.NEAR_MAX;
    if (Number.isInteger(r.cents)) {
      if (!LV.max) { if (d >= L.MIN_DETUNE && d <= L.MAX_DETUNE) c.rangeOk++; }
      else if (Math.abs(r.cents - k * 100) <= L.JITTER && (far ? LV.far && Math.abs(k) >= LV.farMin && Math.abs(k) <= LV.farMax : Math.abs(k) >= LV.min && Math.abs(k) <= LV.max)) c.rangeOk++;
    }
    minK = Math.min(minK, Math.abs(k)); maxK = Math.max(maxK, Math.abs(k)); notes.add(Math.abs(k));
    if (far) c.far++; else maxNear = Math.max(maxNear, Math.abs(k));
    if (LV.max ? r.letter !== tl : r.letter === tl) c.letterOk++;
    if (r.letter.includes('#')) c.onSharp++;
    if (r.cents < 0) c.flat++; else c.sharp++;
    const way = r.cents < 0 ? 'up' : 'down';
    if (r.way === way && r.far === far && r.answer === (far ? 'stop' : way)) c.wayOk++;
    // The circle counts NOTES (frets), worked out here from the pitch: the tuner's note to the string's.
    const mv = L.ringMove(r.letter, tl), sm = midiOf(L.STRINGS[r.idx].freq), shownM = midiOf(L.centsToFreq(r.idx, r.cents));
    if (mv.n === Math.abs(sm - shownM) && r.steps === mv.n && (mv.n === 0 || mv.way === way) && (mv.n === 0) === (k === 0)) c.ringOk++;
    if (r.idx !== prev) c.noRepeat++;
    seen.add(r.idx); prev = r.idx;
    const startShown = L.nearestNote(L.centsToFreq(r.idx, r.cents));
    if (!(startShown.name === tl && L.stickyInTune(false, startShown.cents))) c.notDoneAtStart++;
    // Turn toward the string one 2-cent tick at a time, the way the peg does, until the tuner shows the string's own note and the sticky band says green (far rounds too: the peg could get there, the page just never asks).
    let cents = r.cents, was = false, ticks = 0, done = false;
    while (ticks < 500) {
      cents = Math.max(-L.PEG_LIMIT, Math.min(L.PEG_LIMIT, cents + (way === 'up' ? 1 : -1) * L.TICK_CENTS)); ticks++;
      const nn = L.nearestNote(L.centsToFreq(r.idx, cents)), shown = Math.max(-50, Math.min(50, nn.cents));
      was = L.stickyInTune(was, shown);
      if (was && nn.name === tl) { done = true; break; }
    }
    if (done) c.doneReach++;
  }
  const farShare = c.far / c.rounds;
  console.log(`${tag}: ${c.rounds} rounds — ${LV.max ? `${LV.min}-${LV.max} notes off${LV.far ? ` or ${LV.farMin}-${LV.farMax} (stop and ask)` : ''} (saw ${minK}..${maxK}, all of ${[...notes].sort().join(',')} drawn)` : `12..45 cents`}: ${c.rangeOk} of ${c.rounds}; tuner note ${LV.max ? 'differs from ' : '= '}the string's: ${c.letterOk} of ${c.rounds}; the right answer (Up for flat, Down for sharp, stop and ask past ${L.NEAR_MAX} notes): ${c.wayOk} of ${c.rounds} (${c.flat} flat, ${c.sharp} sharp, ${c.far} stop and ask); starts on a sharp: ${c.onSharp}; circle gives the pitch's way and its notes: ${c.ringOk} of ${c.rounds} (most for a turned round ${maxNear}, message says ${L.LEVEL_NOTES[level - 1]}); no string twice in a row: ${c.noRepeat} of ${c.rounds}; never done at the start: ${c.notDoneAtStart} of ${c.rounds}; the peg reaches the note in green: ${c.doneReach} of ${c.rounds}; strings seen: ${seen.size} of 6`);
  must(c.rangeOk === c.rounds, `${tag}: ${c.rounds - c.rangeOk} starts outside the level's range`);
  must(c.letterOk === c.rounds, `${tag}: the tuner note was wrong in ${c.rounds - c.letterOk} rounds`);
  must(c.wayOk === c.rounds, `${tag}: the right answer was wrong in ${c.rounds - c.wayOk} rounds`);
  must(c.ringOk === c.rounds, `${tag}: the circle disagreed with the pitch in ${c.rounds - c.ringOk} rounds`);
  must(maxNear === L.LEVEL_NOTES[level - 1], `${tag}: the most notes a turned round starts away is ${maxNear}, but the level-up message says ${L.LEVEL_NOTES[level - 1]}`);
  must(maxNear <= 2, `${tag}: a turned round starts ${maxNear} notes away; the lesson says past 2, stop and ask`);
  must(LV.far ? farShare > 0.18 && farShare < 0.32 : c.far === 0, `${tag}: ${c.far} of ${c.rounds} rounds were stop-and-ask (want ${LV.far ? 'about one in four' : 'none'})`);
  must(maxK <= 5, `${tag}: a string started ${maxK} notes away (6 has no short way round the circle)`);
  must(LV.max ? c.onSharp > 0 : true, `${tag}: no round ever started on a sharp, though the circle has them`);
  must(c.noRepeat === c.rounds, `${tag}: a string came twice in a row ${c.rounds - c.noRepeat} times`);
  must(c.notDoneAtStart === c.rounds, `${tag}: ${c.rounds - c.notDoneAtStart} rounds started already done`);
  must(c.doneReach === c.rounds, `${tag}: the peg never reached the note in green in ${c.rounds - c.doneReach} rounds`);
  must(c.flat > 0 && c.sharp > 0, `${tag}: only one direction was ever drawn`);
  must(seen.size === 6, `${tag}: only ${seen.size} of 6 strings were ever drawn`);
  if (LV.max) must(minK === LV.min && maxK === (LV.far ? LV.farMax : LV.max), `${tag}: drew ${minK}..${maxK} notes off, the level says ${LV.min}..${LV.far ? LV.farMax : LV.max}`);
}
for (let lv = 1; lv <= 4; lv++) { run('seeded', mulberry(20261106 + lv), lv); run('Math.random', Math.random, lv); }

// The circle against the pitch itself: for every pair of different notes (not 6 apart: never drawn), the short way agrees with the pitch and counts the notes.
const CIRCLE = ['E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C', 'C#', 'D', 'D#'];
must(L.WHEEL.join() === CIRCLE.join(), `the circle has [${L.WHEEL}], Jonathan's call (2026-12-18) is the lesson's twelve notes from E: ${CIRCLE}`);
let pairs = 0, pairsWant = 0;
for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
  const A = L.WHEEL[a], B = L.WHEEL[b], ma = 60 + L.NOTES.indexOf(A), mb = 60 + L.NOTES.indexOf(B);
  const up = ((mb - ma) % 12 + 12) % 12;
  if (a === b || up === 6) continue;
  pairsWant++;
  const want = up < 6 ? { n: up, way: 'up' } : { n: 12 - up, way: 'down' }, mv = L.ringMove(A, B);
  if (mv.n !== want.n || mv.way !== want.way) fails.push(`ringMove ${A}->${B}: ${up} notes up, got ${mv.n} ${mv.way}`); else pairs++;
}
console.log(`circle of notes: ${pairs} of ${pairsWant} pairs of notes give the short way and the right number of notes`);
must(pairs === 120 && pairsWant === 120, `only ${pairs} of ${pairsWant} (want 120) note pairs were right on the circle`);

/* The drawing's direction. Screen angle of a point: counterclockwise on the screen is positive (y points down in SVG). */
const scrAng = ([x, y]) => Math.atan2(L.RC - y, x - L.RC) * 180 / Math.PI;
const norm = d => ((d % 360) + 540) % 360 - 180;
let cw = 0;
const STEP = 360 / 12;
for (let i = 0; i < 12; i++) { const step = norm(scrAng(L.ringPt((i + 1) % 12, 88)) - scrAng(L.ringPt(i, 88))); if (Math.abs(step + STEP) < 0.01) cw++; else fails.push(`ringPt: ${L.WHEEL[(i + 1) % 12]} sits ${step.toFixed(1)} degrees from ${L.WHEEL[i]} (expected -${STEP.toFixed(1)}, clockwise)`); }
const top = L.ringPt(0, 88);
must(Math.abs(top[0] - L.RC) < 0.01 && top[1] < L.RC, `ringPt: ${L.WHEEL[0]} is not at the top (${top})`);
/* An SVG arc "M x1 y1 A r r 0 large sweep x2 y2", turned into a signed screen angle (counterclockwise positive), the way SVG 1.1 F.6.5 does it. */
function arcTurn(d) {
  const n = d.match(/-?[\d.]+/g).map(Number), [x1, y1, r, , , fA, fS, x2, y2] = n;
  const hx = (x1 - x2) / 2, hy = (y1 - y2) / 2, h2 = hx * hx + hy * hy;
  const k = (fA !== fS ? 1 : -1) * Math.sqrt(Math.max(0, (r * r - h2) / h2));
  const cx = k * hy + (x1 + x2) / 2, cy = -k * hx + (y1 + y2) / 2;
  let dt = Math.atan2(y2 - cy, x2 - cx) - Math.atan2(y1 - cy, x1 - cx);
  if (!fS && dt > 0) dt -= 2 * Math.PI; if (fS && dt < 0) dt += 2 * Math.PI;
  return { turn: -dt * 180 / Math.PI, cx, cy };   // SVG angles grow clockwise on the screen
}
let arcs = 0, arcsWant = 0;
for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
  const mv = L.ringMove(L.WHEEL[a], L.WHEEL[b]);
  if (mv.n < 1 || mv.n === 6) continue;
  arcsWant++;
  const { turn, cx, cy } = arcTurn(L.ringArc(a, b, mv.way === 'up')), want = (mv.way === 'up' ? -1 : 1) * mv.n * STEP;
  const centred = Math.hypot(cx - L.RC, cy - L.RC) < 1;   // round the ring's own centre, not bulging the other way
  if (centred && Math.abs(turn - want) < 1) arcs++; else fails.push(`ringArc ${L.WHEEL[a]}->${L.WHEEL[b]} (${mv.n} ${mv.way}): the arrow turns ${turn.toFixed(1)} degrees on screen round (${cx.toFixed(1)}, ${cy.toFixed(1)}), expected ${want} (+ = counterclockwise) round the ring's centre (${L.RC}, ${L.RC})`);
}
console.log(`the drawing: ${cw} of 12 notes sit ${STEP.toFixed(1)} degrees clockwise of the one before, E at the top; ${arcs} of ${arcsWant} arrows turn clockwise for Up and counterclockwise for Down through the right number of notes`);
must(cw === 12 && arcs === 120, `the circle is drawn the wrong way round (${cw} of 12 notes, ${arcs} of 120 arrows)`);

// Pinned numbers from the work order.
must(L.MIN_DETUNE === 12 && L.MAX_DETUNE === 45, `detune range is ${L.MIN_DETUNE}..${L.MAX_DETUNE}, the work order says 12..45`);
must(JSON.stringify(L.DEFAULTS) === '{"soundOn":true}', `DEFAULTS is ${JSON.stringify(L.DEFAULTS)}; since 2026-11-09 the only default is sound on (no naming step, no string-names switch)`);
must(L.DONE_MS === 1000, `done = green for ${L.DONE_MS} ms, the work order says 1000`);
must(L.TICK_CENTS === 2, `a peg tick is ${L.TICK_CENTS} cents, the work order says about 2`);
must(JSON.stringify(L.LEVELS) === '[{"min":0,"max":0},{"min":1,"max":1},{"min":2,"max":2},{"min":1,"max":2,"far":0.25,"farMin":3,"farMax":5}]', `LEVELS is ${JSON.stringify(L.LEVELS)}; Jonathan's call (2026-12-18): needle only, 1 note, 2 notes, then 1-2 with about one in four 3-5 away (stop and ask)`);
must(L.NEAR_MAX === 2, `NEAR_MAX is ${L.NEAR_MAX}; the lesson says more than 2 notes away: stop and ask`);
must(L.PEG_LIMIT >= 5 * 100 + L.JITTER + 50, `the peg stops at ${L.PEG_LIMIT} cents, too soon for a string 5 notes away`);
must(L.CLEAN_TO_LEVEL_UP === 3, `a level goes up after ${L.CLEAN_TO_LEVEL_UP} clean rounds, expected 3`);

/* The sound. The page's own ksBuffer / rateFor text, run with a stand-in ctx; the pitch is measured from the phase drift of
   the fundamental between two windows, not read from kActual. */
const between = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); return i >= 0 && j > i ? html.slice(i, j) : ''; };
const ksText = between('function ksBuffer(i){', 'const LEVEL = ['), rateText = (html.match(/function rateFor\(i, cents\)\{[^\n]*\}/) || [''])[0];
let pitchOk = 0, pitchWorst = 0;
if (!ksText || !rateText) fails.push('could not find ksBuffer / rateFor in the page (the sound is not proved)');
else for (const sr of [44100, 48000]) {
  const snd = vm.runInContext(`(function(sr){ ${m[1]}
    const kBuf = {}, kActual = {}, ctx = { sampleRate: sr, createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d }; } };
    ${ksText}
    ${rateText}
    return { ksBuffer, rateFor }; })`, ctx)(sr);
  for (let i = 0; i < 6; i++) {
    const d = snd.ksBuffer(i).getChannelData(0), rate = snd.rateFor(i, 0), want = L.STRINGS[i].freq, len = Math.floor(sr * 0.25), hop = Math.floor(sr * 0.04), at = Math.floor(sr * 0.3);
    const phase = (s, f) => { let re = 0, im = 0; for (let k = 0; k < len; k++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / len), t = 2 * Math.PI * f * (s + k) / sr; re += w * d[s + k] * Math.cos(t); im -= w * d[s + k] * Math.sin(t); } return Math.atan2(im, re); };
    let f = want / rate;
    for (let it = 0; it < 4; it++) { let dp = phase(at + hop, f) - phase(at, f); dp = Math.atan2(Math.sin(dp), Math.cos(dp)); f += dp / (2 * Math.PI * hop / sr); }
    const off = 1200 * Math.log2(f * rate / want);
    if (Math.abs(off) > Math.abs(pitchWorst)) pitchWorst = off;
    if (Math.abs(off) <= 1) pitchOk++; else fails.push(`the sound: with the needle centred the ${L.STRINGS[i].id} string sounds ${off.toFixed(1)} cents off ${want} Hz at ${sr} samples a second (within 1 cent expected)`);
  }
}
console.log(`the sound: ${pitchOk} of 12 (six strings, two sample rates) sound within 1 cent of their note when the needle is centred; the farthest is ${pitchWorst.toFixed(2)} cents`);

// What the page copies from the site.
const tuner = readFileSync(join(ROOT, 'tuner.js'), 'utf8');
const tm = tuner.match(/const STRING_TARGETS = \{([^}]*)\}/);
const targets = {}; if (tm) for (const x of tm[1].matchAll(/'([A-G]\d)':\s*([\d.]+)/g)) targets[x[1]] = +x[2];
must(tm && Object.keys(targets).length === 6, 'could not read the six STRING_TARGETS from tuner.js');
let tFreq = 0;
for (const s of L.STRINGS) { if (targets[s.id] === s.freq) tFreq++; else fails.push(`STRINGS ${s.id} is ${s.freq} but tuner.js has ${targets[s.id]}`); }
const i18n = readFileSync(join(ROOT, 'i18n.js'), 'utf8');
const pair = key => { const r = i18n.match(new RegExp(`'${key.replace('.', '\\.')}':\\s*\\{\\s*en:\\s*'((?:[^'\\\\]|\\\\.)*)',\\s*es:\\s*'((?:[^'\\\\]|\\\\.)*)'`)); return r ? { en: r[1], es: r[2] } : null; };
const copies = [['tools.flat', 'flat'], ['tools.inTune', 'inTune'], ['tools.sharp', 'sharp'], ['tools.inTuneStatus', 'stInTune'], ['tools.tooHighSharp', 'stSharp'], ['tools.tooLowFlat', 'stFlat']];
let words = 0;
for (const [key, pk] of copies) {
  const p = pair(key);
  if (!p) { fails.push(`i18n.js has no ${key}`); continue; }
  for (const lang of ['en', 'es']) {
    const re = new RegExp(`\\b${pk}:'${p[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`);
    if (re.test(html)) words++; else fails.push(`the page's ${lang} ${pk} is not the site's ${key} text (${p[lang]})`);
  }
}
const low = pair('fret.stringLowE');
if (!low || !html.includes(`'${low.es}'`) || !html.includes(`'${low.en}'`)) fails.push(`the page's low E name is not the site's fret.stringLowE (${low && low.en} / ${low && low.es})`);
console.log(`copied from the site: ${tFreq} of 6 string frequencies match tuner.js STRING_TARGETS; ${words} of ${copies.length * 2} tuner words match i18n.js (EN + ES); low E / Mi grave ${low && html.includes(`'${low.es}'`) ? 'matches' : 'DIFFERS'}`);

if (fails.length) { console.error(`tuning-sim-proof: ✗ ${fails.length} problem(s):`); fails.slice(0, 20).forEach(f => console.error('  - ' + f)); process.exit(1); }
console.log('tuning-sim-proof: ✓ all proofs hold');
