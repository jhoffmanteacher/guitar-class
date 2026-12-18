#!/usr/bin/env node
/* tools/song-build/closed-loop.mjs — the play-along builder's closed loop (review 2026-12-17: "Closed-loop testing:
   yes"). Each case in tools/song-build/closed-loop/cases/ is a KNOWN chart: synth.py renders a synthetic record from
   it (sine bass on the root, triad comping, drums; made-up chords and made-up words, no real song), then
   `song-build.mjs prepare` reads it like one of Jonathan's records, and this checks what came back against the truth:

     - the meter (beats a bar);
     - every bar line within 40 ms;
     - every chart chord on the right beat (chordTimes);
     - the section starts;
     - the pickup;
     - EXACTLY the questions for Jonathan the case expects (none for a clean record);
     - for a tuning case, the level step (tools/song-build/level.mjs) on the record with the answer prepare proposes
       (a shift) or Jonathan's rule (a distorted record left as recorded): it must pass.

   A synthetic record has a clean bass and no voice, so this proves the RULES and the plumbing, not the accuracy on a
   real mix; the real-song regressions (Ain't No Sunshine, Just Like Heaven, Maggot Brain analysis.json byte-equal)
   stay for that, and real records outrank synthetic ones when a threshold is tuned.

   Not in checks.mjs (it needs the song-check venv and ffmpeg). Run it after any change to tools/song-analyze.py,
   tools/song-build/ or tools/song-build.mjs, the way trainer-sim.mjs runs for the trainer. Cases run one at a time:
   two song-analyze.py runs at once can corrupt librosa's numba cache (review m7).

   Usage: node tools/song-build/closed-loop.mjs [--only a,b] [--out <dir>] [--verbose]
   About 15-25 s a case; exit 0 when every case passes.

   A case file: the synth keys (see synth.py's header) plus "expect":
     meter          the beats a bar song-analyze should count (default: the case's bpb)
     jonathan       the kinds of the questions for Jonathan, in any order (default: none)
     firstPass      kinds that must be among the first-pass flags
     prepareArgs    extra prepare arguments (["--meter", "6/8"])
     skip           checks that do not apply: "bars", "chords", "sections"
     chordsOffAtLeast  the run SHOWS a failure: at least this many chords off the beat (a case's plain run, fixed by its layout run)
     barSlackMs     { "<bar>": ms }: a known limit at one bar line (said in the case's note), never a whole case
     level          "proposal" (level with tuning-shift's proposal) or "asRecorded" (tuning-distorted answered "leave")
     note           why the case is here (printed with --verbose)
   and, for --layout (prepare's web tab prior, 2026-12-18), "layout": a second run of the same record, "<case>+layout",
   with chart-import's import.json built from the record's own parts and the chords-only chart merge writes from it
   (chartFromLayout): every part the tab has (a section's "inTab": false leaves a part out of the tab; only before the
   first one, the tab's bar 1 then being the next part's), its chords as the changes the record plays. Keys:
     tabChart       true: the plain run reads that chords-only chart too (else synth.py's chart with words)
     lengthen       { "<part>": n }: a WRONG tab, that part n bars longer (the parts after it n bars later)
     expect         the layout run's expect (the keys above, plus "layoutDisagrees": how many layout-disagrees flags,
                    default 0, and "sameAsPlain": its chord times, sections, anchor and every other flag kind as the plain
                    run's) */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLevelPy } from './level.mjs';
import { chartFromLayout } from '../chart-import/songsterr.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const CASES = join(HERE, 'closed-loop', 'cases');
const VENV_PY = join(homedir(), '.cache/gc-song-check/venv/bin/python');
const PY = existsSync(VENV_PY) ? VENV_PY : 'python3';
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const OUT = opt('--out') || '/tmp/song-build-closed-loop';
const ONLY = opt('--only') ? opt('--only').split(',') : null;
const VERBOSE = argv.includes('--verbose');
const BAR_MS = 40;

const names = readdirSync(CASES).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort()
  .filter(n => !ONLY || ONLY.includes(n));
if (!names.length) { console.error('closed-loop: no case matches --only'); process.exit(2); }

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const tail = (s, n = 6) => s.trim().split('\n').slice(-n).join('\n    ');

/* The tab a chart-import merge would hand prepare for this record: its parts (inTab), the changes the record plays
   (truth.json's chords, an equal neighbour dropped), numbered from the tab's own bar 1; `lengthen` makes it wrong.
   Returns the layout, the chords-only chart merge writes from the TRUE tab, and that chart's chords and parts on the
   record's bars (chartFromLayout writes the chord in force again at each 4-bar line). */
function tabOf(kase, T, lengthen = {}) {
  let bar = 1, lead = 0, seenTab = false, prev = null;
  const parts = [];
  for (const s of kase.sections) {
    const n = s.bars.length, from = bar;
    bar += n;
    if (s.inTab === false) { if (seenTab) throw new Error('closed-loop: "inTab": false only before the first tab part'); lead += n; continue; }
    seenTab = true;
    const chords = [];
    for (const c of T.chords.filter(c => c.bar >= from && c.bar < from + n)) {
      if (c.chord !== prev) chords.push({ bar: c.bar - lead, beat: c.beat, name: c.chord });
      prev = c.chord;
    }
    parts.push({ section: s.name, fromBar: from - lead, bars: n, chords });
  }
  const tokens = [];
  let cur = null;
  for (const p of parts) for (let b = p.fromBar; b < p.fromBar + p.bars; b += 4) {
    const inLine = p.chords.filter(c => c.bar >= b && c.bar < b + 4), nm = [];
    if (cur && !(inLine[0] && inLine[0].bar === b && inLine[0].beat === 1)) { nm.push(cur); tokens.push({ chord: cur, bar: b + lead, beat: 1 }); }
    for (const c of inLine) { if (c.name !== nm[nm.length - 1]) { nm.push(c.name); tokens.push({ chord: c.name, bar: c.bar + lead, beat: c.beat }); } cur = c.name; }
  }
  const chart = chartFromLayout(parts, ['# merged (closed loop): parts and bars from the tab, chords only']);
  const wrong = parts.map(p => ({ ...p, chords: p.chords.map(c => ({ ...c })) }));
  for (const [name, n] of Object.entries(lengthen)) {
    const k = wrong.findIndex(p => p.section === name);
    if (k < 0) throw new Error(`closed-loop: lengthen names no tab part "${name}"`);
    wrong[k].bars += n;
    for (const p of wrong.slice(k + 1)) { p.fromBar += n; p.chords.forEach(c => { c.bar += n; }); }
  }
  const layout = { source: 'merge', date: '2026-12-18', song: 'closed loop', artist: 'Test Band', bpm: kase.bpm,
    meter: `${kase.bpb}/${kase.feel === 'six8' ? 8 : 4}`, barsTotal: wrong.reduce((a, p) => a + p.bars, 0), layout: wrong };
  return { layout, chart, tokens, sections: parts.map(p => ({ name: p.section, fromBar: p.fromBar + lead })) };
}

let failed = 0, runs = 0;
const t00 = Date.now();
const kinds = (FL) => FL.filter(f => f.kind !== 'layout-disagrees').map(f => f.kind).sort().join(',');

function check(label, kase, ex, rec, prep, { chart, layout, truthChords, truthSections, plain }) {
  const t0 = Date.now();
  runs++;
  const skip = new Set(ex.skip || []);
  const bad = [], got = [];
  const done = (keep) => {
    const s = Math.round((Date.now() - t0) / 1000);
    if (bad.length) failed++;
    console.log(`${bad.length ? '✗' : '✓'} ${label} (${s} s): ${got.join('; ')}`);
    for (const b of bad) console.log('    ✗ ' + b);
    if (VERBOSE && ex.note) console.log('    · ' + ex.note);
    return keep;
  };
  const T = JSON.parse(readFileSync(join(rec, 'truth.json'), 'utf8'));
  const pr = run('node', [join(ROOT, 'tools/song-build.mjs'), 'prepare', join(rec, 'record.mp3'), chart,
    '--song', `Closed loop ${label}`, '--artist', 'Test Band', '--lang', 'en', '--words', join(rec, 'words.json'),
    '--out', prep, ...(layout ? ['--layout', layout] : []), ...(ex.prepareArgs || [])], { cwd: ROOT });
  const anPath = join(prep, 'work', 'analysis', 'analysis.json');
  if (pr.status !== 0) bad.push(`prepare exited ${pr.status}:\n    ${tail(pr.out)}`);
  if (!existsSync(anPath)) { bad.push('no analysis.json'); return done(null); }
  const A = JSON.parse(readFileSync(anPath, 'utf8'));
  const bpb = A.meter.beatsPerBar, wantBpb = ex.meter || kase.bpb;
  got.push(`meter ${bpb}`);
  if (bpb !== wantBpb) bad.push(`meter: counted ${bpb}, the truth is ${wantBpb}`);
  const same = bpb === T.beatsPerBar;
  // bar lines
  if (same && !skip.has('bars')) {
    const bm = A.beatMap, span = 60 * bpb / A.tempo.bpm;
    const bt = bm.barTimes || A.bars.map((_, i) => bm.anchor + i * span).concat([bm.anchor + A.bars.length * span]);
    const n = Math.min(bt.length, T.barTimes.length);
    const slack = ex.barSlackMs || {};
    const err = Array.from({ length: n }, (_, i) => Math.abs(bt[i] - T.barTimes[i]) * 1000);
    const lim = (i) => slack[String(i + 1)] || BAR_MS;
    const over = err.filter((e, i) => e > lim(i)).length, worst = Math.max(...err);
    got.push(`bar lines ${n - over} of ${n} within ${BAR_MS} ms (largest ${Math.round(worst)})`);
    if (over) bad.push(`${over} bar line(s) more than ${BAR_MS} ms off; first at bar ${err.findIndex((e, i) => e > lim(i)) + 1}`);
  }
  // chord changes
  if (same && !skip.has('chords')) {
    const ct = A.chordTimes || [], tc = truthChords || T.chords;
    if (ct.length !== tc.length) bad.push(`chordTimes has ${ct.length} chords, the truth ${tc.length}`);
    else {
      const off = ct.map((c, i) => (c.bar - tc[i].bar) * bpb + (c.beat - tc[i].beat));
      const wrong = off.map((o, i) => [o, i]).filter(([o]) => Math.abs(o) >= 0.5);
      got.push(`chords ${ct.length - wrong.length} of ${ct.length} on the beat`);
      if (ex.chordsOffAtLeast) { if (wrong.length < ex.chordsOffAtLeast) bad.push(`${wrong.length} chord(s) off the beat: this case shows a failure without a layout (at least ${ex.chordsOffAtLeast})`); }
      else if (wrong.length) bad.push(`${wrong.length} chord(s) off the beat: ${wrong.slice(0, 4).map(([o, i]) => `#${i} ${tc[i].chord} bar ${tc[i].bar} by ${o} beats`).join(', ')}`);
    }
  }
  // sections
  if (same && !skip.has('sections')) {
    const ms = (A.sections || []).map(s => s.fromBar), ts = (truthSections || T.sections).map(s => s.fromBar);
    got.push(`sections ${ms.join('/')}`);
    if (JSON.stringify(ms) !== JSON.stringify(ts)) bad.push(`sections start at bars ${ms.join(', ')}; the truth ${ts.join(', ')}`);
  }
  // pickup
  const pk = A.beatMap.pickupBeats || 0;
  if (pk !== (T.pickupBeats || 0)) bad.push(`pickup ${pk} beats; the truth ${T.pickupBeats || 0}`);
  else if (pk) got.push(`pickup ${pk}`);
  // questions
  const FL = existsSync(join(prep, 'FLAGS.json')) ? JSON.parse(readFileSync(join(prep, 'FLAGS.json'), 'utf8')).flags : (A.flags || []);
  const jk = FL.filter(f => f.owner === 'jonathan').map(f => f.kind).sort(), wantJ = [...(ex.jonathan || [])].sort();
  got.push(`for Jonathan: ${jk.join(', ') || 'none'}`);
  if (JSON.stringify(jk) !== JSON.stringify(wantJ)) {
    bad.push(`questions for Jonathan: ${jk.join(', ') || 'none'}; expected ${wantJ.join(', ') || 'none'}`);
    for (const f of FL.filter(f => f.owner === 'jonathan' && !wantJ.includes(f.kind))) bad.push(`  ${f.id}: ${String(f.question).slice(0, 220)}`);
  }
  for (const k of ex.firstPass || []) if (!FL.some(f => f.kind === k && f.owner === 'first-pass')) bad.push(`no first-pass ${k} flag`);
  // the layout prior
  if (layout) {
    const ld = FL.filter(f => f.kind === 'layout-disagrees');
    got.push(`layout: ${A.layout ? `${A.layout.groupsWithPrior} of ${A.layout.groups} groups by the tab` : 'not read'}, ${ld.length} layout-disagrees`);
    if (ld.length !== (ex.layoutDisagrees || 0)) bad.push(`${ld.length} layout-disagrees flag(s); expected ${ex.layoutDisagrees || 0}${ld[0] ? ': ' + ld[0].question.slice(0, 200) : ''}`);
    if (ex.sameAsPlain) {
      const P = plain;
      if (!P) bad.push('no plain run to compare with');
      else {
        const key = (X) => JSON.stringify({ ct: X.A.chordTimes.map(c => [c.bar, c.beat]), sec: X.A.sections.map(s => [s.name, s.fromBar]), anchor: X.A.beatMap.anchor, flags: kinds(X.FL) });
        if (key({ A, FL }) !== key(P)) bad.push(`not the plain run's result: ${['chordTimes', 'sections', 'anchor', 'flags'].filter(k => { const a = JSON.parse(key({ A, FL })), b = JSON.parse(key(P)); return JSON.stringify(a[k === 'chordTimes' ? 'ct' : k === 'sections' ? 'sec' : k]) !== JSON.stringify(b[k === 'chordTimes' ? 'ct' : k === 'sections' ? 'sec' : k]); }).join(', ')} differ`);
        else got.push('same as the plain run');
      }
    }
  }
  // the level step
  if (ex.level) {
    let a = null;
    if (ex.level === 'proposal') {
      const f = FL.find(f => f.kind === 'tuning-shift');
      if (!f) bad.push('no tuning-shift flag to take the proposal from');
      else {
        a = { cents: f.proposed.cents };
        if (Math.sign(f.proposed.cents) !== Math.sign(T.cents)) bad.push(`tuning-shift proposes ${f.proposed.cents} cents for a record ${T.cents} off: the sign is the record's own (level.mjs)`);
      }
    } else if (ex.level === 'asRecorded') {
      if (!FL.some(f => f.kind === 'tuning-distorted')) bad.push('no tuning-distorted flag');
      a = { cents: 0, asRecorded: true };
    }
    if (a) {
      mkdirSync(join(dirname(prep), 'level'), { recursive: true });
      const r = runLevelPy(ROOT, { src: join(rec, 'record.mp3'), out: join(dirname(prep), 'level', 'copy.mp3'), ...a });
      got.push(`level ${r.ok ? 'ok' : 'refused'} (copy ${r.centsOut == null ? '?' : (r.centsOut >= 0 ? '+' : '') + Number(r.centsOut).toFixed(1)} cents)`);
      if (!r.ok) bad.push('level step refused: ' + r.why);
    }
  }
  return done({ A, FL });
}

for (const name of names) {
  const kase = JSON.parse(readFileSync(join(CASES, name + '.json'), 'utf8'));
  const ex = kase.expect || {}, LX = kase.layout || null;
  const rec = join(OUT, name, 'record');
  rmSync(join(OUT, name), { recursive: true, force: true });
  mkdirSync(rec, { recursive: true });
  const syn = run(PY, ['-I', join(HERE, 'closed-loop', 'synth.py'), join(CASES, name + '.json'), rec]);
  if (syn.status !== 0) { runs++; failed++; console.log(`✗ ${name}: synth.py failed:\n    ${tail(syn.out)}`); continue; }
  let tab = null;
  if (LX) {
    const T = JSON.parse(readFileSync(join(rec, 'truth.json'), 'utf8'));
    tab = tabOf(kase, T, LX.lengthen || {});
    writeFileSync(join(rec, 'chart-tab.txt'), tab.chart);
    writeFileSync(join(rec, 'import.json'), JSON.stringify(tab.layout, null, 1) + '\n');
  }
  const tabChart = LX && LX.tabChart;
  const plain = check(name, kase, ex, rec, join(OUT, name, 'prep'), tabChart
    ? { chart: join(rec, 'chart-tab.txt'), truthChords: tab.tokens, truthSections: tab.sections }
    : { chart: join(rec, 'chart.txt') });
  if (LX) check(`${name}+layout`, kase, LX.expect || {}, rec, join(OUT, name, 'prep-layout'),
    { chart: join(rec, 'chart-tab.txt'), layout: join(rec, 'import.json'), truthChords: tab.tokens, truthSections: tab.sections, plain });
}
console.log(`\nclosed-loop: ${runs - failed} of ${runs} runs pass (${names.length} case${names.length === 1 ? '' : 's'}); ${Math.round((Date.now() - t00) / 1000)} s; work in ${OUT}`);
process.exit(failed ? 1 : 0);
