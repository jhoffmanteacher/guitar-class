#!/usr/bin/env node
/* quick-song-card-sim.mjs — the AUTO PRACTICE CARD's engine (teacher-quicksong-card.js, stage A, 2026-12-11) RUN in
   Node on sound this tool SYNTHESIZES itself: no files, no ffmpeg, about 20 s. checks.mjs 1en runs it and pins the
   case count (QUICK_SONG_CARD_SIM_PIN). The measured side, on the site's own records, is
   tools/quick-song-card-report.mjs (a report: ffmpeg, a minute).

     node tools/quick-song-card-sim.mjs                  every case; the last line is "quick-song-card-sim: N cases, M failed"
     node tools/quick-song-card-sim.mjs --break=<name>   a copy of the engine with one planted fault (BREAKS below): the
                                                         run must go red
     node tools/quick-song-card-sim.mjs --breaks         every break in turn; each must turn the run red
     -v                                                  every case, passed or not

   THE CODE is the console's own (tools/quick-song-card-report.mjs's loadEngine: the builder's files, the listening file
   and the card file in one bare vm).

   THE SOUND (made here, never by the code under test): a strummed guitar (tools/quick-song-listen-sim.mjs's VOICING,
   each note a fundamental and four harmonics with a decay) on every eighth note, the bar's beats accented the way the
   meter has them (4/4: 1 strongest, 3 next; 3/4: 1, then 2 and 3; 6/8: 1, then 4), the chord's lowest note on beat 1
   only, white noise 50 dB down; 6/8 is an arpeggio instead, one note of the chord each eighth (low to high and back),
   as the site's House of the Rising Sun is played. Before bar 1 a QUIET INTRO: two bars of soft unpitched ticks on the beats. The chart is
   chords-only lines under [Verse] and [Chorus], one chord a bar. The truth is the synthesis's own bar lines.

   WHAT IS PROVED:
     beat     4/4, 3/4 and 6/8, each at three tempos (4/4 and 3/4 counted at 70, 100 and 140; 6/8's big beat at 45, 54
              and 66: eighths 135 to 198, the site's 6/8 cards' range), heard with no taps: the meter right; the
              tempo right within 1.5%, or (4/4 at 70 and 140, where the pulse and half of it are both a class's tempo)
              'tap' asked, and right once the taps (eight, on the true beats, a few ms of scatter) are given
     grid     bar 1 on the true bar 1 (the first chord after the quiet intro), every bar line within 30 ms
     chords   every bar's chord right, the sections where the chart puts them
     draft    the builder's own sbSongWhy finds nothing to refuse; Full and Power; untaught chords kept, never asked; a
              chart of power chords only gets Full only (no switch that changes nothing)
     edges    a PICKUP (the first chord strummed through the half bar before bar 1: bar 1 stays on its bar line); a
              record that SLOWS 3% (the pins keep every bar line within 30 ms); a file that starts a fifth of a beat
              into bar 1 (bar 1 is the next bar, never before the file) or 15 ms into it (the bar kept, bar 1 at most
              50 ms in), and one that ends mid-bar (the last bar inside the file); a WRONG chart and a chart in
              SHORTHAND ("Repeat chorus") ask 'chart' with the reason; silence asks 'tap' and makes no draft
     unread   a chord line the builder's reader cannot read (Ddim: refused; "Em Cdim": taken as words) asks 'chart' and
              names the line, never left out unsaid (Friday check R1-1); a wordless part before the first header is an
              Intro (R1-6); a lyric joined at the trimmed end stays within BS_MAX_LYRIC (R1-4)
     bars     tqcBarString: a bar's beats to a split the builder takes (SB_SPLITS), in each meter
   Prints "quick-song-card-sim: N cases, F failed" and exits 1 on any failure. */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEngine } from './quick-song-card-report.mjs';
import { VOICING } from './quick-song-listen-sim.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = process.argv.slice(2), VERBOSE = ARGS.includes('-v');
const BREAK = (ARGS.find(a => a.startsWith('--break=')) || '').slice(8);
const FS = 22050;

/* Planted faults: [name, [[from, to], ...]]. Each must turn the run red. */
const BREAKS = [
  ['power-switch', [["shapes.every(s => s && s.full && s.power) && !same ? 'both' : 'full'", "shapes.every(s => s && s.full && s.power) ? 'both' : 'full'"]]],
  ['no-six', [["meter = half || six > TQC_SIX ? '6/8' : '3/4';", "meter = '3/4';"], ['if(ht != null && Math.abs(ht) > TQC_TRIPLE / 2){', 'if(false){']]],
  ['no-triple', [['  const { triple, six } = m;', '  const six = m.six, triple = -1;']]],
  ['octave', [['P = in2 && (!in1 || t1 > TQC_CENTRE * Math.SQRT2) ? 2 * P0 : P0;', 'P = P0;']]],
  ['no-tap-ask', [["if(!ask){ ask = 'tap';", "if(false){ ask = 'tap';"]]],
  ['one-phase', [['for(let j = 0; j < bpb * sub; j++){', 'for(let j = 0; j < 1; j++){']]],
  ['change-score', [['if(k === 0) return TQC_ON_BAR;', 'if(k === 0) return TQC_OFF_BEAT;']]],
  ['no-pickup', [['if(first.k * 2 >= bpb && bar1 < barN) bar1++;', '']]],
  ['no-pins', [['let beat = tqcTrackPins(a.E, bb.beat, a.durationSec);', 'let beat = bb.beat;'], ['for(let round = 0; round < 3; round++){', 'for(let round = 0; round < 0; round++){']]],
  ['start-clamp', [['while(bar1 < barN && tqcLineAt(best.bt, bar1, track) < -SB_DRIFT_MS / 1000) bar1++;', ''], ['if(outBeat.anchor < 0) outBeat.anchor = 0;', '']]],
  ['end-clamp', [['while(barN > bar1 && tqcLineAt(best.bt, barN + 1, track) > durationSec + 0.05) barN--;', ''], ['while(n > 0 && sbBarTime(beat, n + 1) > durationSec + 0.05){', 'while(false){']]],
  ['no-chart-ask', [["ask: why.length ? 'chart' : null, why, placeConf", 'ask: null, why, placeConf']]],
  ['no-skips', [['if(sk) why.push(', 'if(false) why.push(']]],
  ['kept', [['bb.chart.kept = names.filter((n, i) => shapes[i] && !shapes[i].taught);', 'bb.chart.kept = [];']]],
  ['split', [['if(!best || hit > best.hit) best = { hit, parts };', 'if(!best) best = { hit, parts };']]],
  ['no-floor', [['let s = -TQC_FLOOR;', 'let s = 0;']]],
  ['no-vote', [["if(tb.ask === 'meter' && !o.meter){", 'if(false){']]],
  ['unread-ok', [["lost.forEach(b => why.push(", "lost.forEach(b => (b => b)("], ["if((l.kind === 'lyric' || l.kind === 'skipped') && qsIsChords(l.text)) why.push(", "if(false) why.push("]]],
  ['no-intro', [["return intro ? 'intro' : 'verse';", "return 'verse';"]]],
  ['trim-long', [["+ l.text).slice(0, BS_MAX_LYRIC);", "+ l.text);"]]],
];

/* ── the synthesizer ── */
function rand(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const WT = 4096, WAVE = Float64Array.from({ length: WT }, (_, i) => { const w = 2 * Math.PI * i / WT; return Math.sin(w) + 0.5 * Math.sin(2 * w) + 0.33 * Math.sin(3 * w) + 0.25 * Math.sin(4 * w) + 0.2 * Math.sin(5 * w); });
/* Per meter: eighths a bar, each eighth's strum (0: none; 1 = the bar's first beat), each eighth's kick (a low thump:
   the band's bass drum), and eighths a counted beat. 4/4: a rock strum on every eighth, the kick on 1 and 3; 3/4: a
   waltz, the kick on 1 and the chord on 1, 2 and 3 (soft "and"s between, so a slow one still has a pulse); 6/8: an
   arpeggio, 1 and 4 stronger. */
export const METERS = {
  '4/4': { n: 8, acc: [1, 0.35, 0.8, 0.35, 0.9, 0.35, 0.8, 0.35], kick: [1, 0, 0, 0, 0.8, 0, 0, 0], per: 2 },
  '3/4': { n: 6, acc: [1, 0.25, 0.6, 0.25, 0.6, 0.25], kick: [1.5, 0, 0, 0, 0, 0], per: 2 },
  '6/8': { n: 6, acc: [1, 0.5, 0.5, 0.7, 0.5, 0.5], kick: [0, 0, 0, 0, 0, 0], per: 3, arp: [0, 1, 2, 3, 2, 1] },
};
function kick(x, fs, t0, amp){
  const i0 = Math.round(t0 * fs), n = Math.min(x.length - i0, Math.round(0.25 * fs));
  for(let j = 0; j < n; j++){ const t = j / fs, f = 50 + 70 * Math.exp(-t / 0.03); x[i0 + j] += amp * 0.5 * Math.exp(-t / 0.08) * Math.sin(2 * Math.PI * f * t); }
}
function note(x, fs, midi, t0, t1, amp){
  const f = 440 * Math.pow(2, (midi - 69) / 12), i0 = Math.max(0, Math.round(t0 * fs)), i1 = Math.min(x.length, Math.round(t1 * fs));
  const inc = f / fs * WT, att = Math.round(0.004 * fs), dec = Math.exp(-1 / (0.5 * fs));
  let ph = 0, env = 1;
  for(let i = i0; i < i1; i++){ const j = i - i0; x[i] += amp * (j < att ? j / att : 1) * env * WAVE[ph | 0]; env *= dec; ph += inc; if(ph >= WT) ph -= WT; }
}
/* o: { meter, bpm (counted: 6/8's big beat), bars: [chord per bar], intro (bars of ticks, 2), pickup (the first chord
   strummed through the half bar before bar 1), slow (the tempo falls by this share over the song), rit ({ bars, by }: the
   last bars slow, the last eighth by that share longer), cutStart / cutEnd
   (eighths of the file cut off at either end; cutSec: the file starts this long after bar 1's line), seed }. → { x, sec, lines: [bar 1's line, ..., the end of the last
   bar] (s, in the file), eighth (s) } */
export function make(o){
  const M = METERS[o.meter], r = rand(o.seed || 11), intro = o.intro == null ? 2 : o.intro, lead = 0.4;
  const eighth = 60 / o.bpm / M.per, total = (intro + o.bars.length) * M.n;
  const tAt = [];
  let t = lead;
  /* rit: { bars, by }: the last `bars` bars slow down, their last eighth `by` longer (a held, slowing ending) */
  const ritAt = o.rit ? (intro + o.bars.length - o.rit.bars) * M.n : Infinity;
  for(let i = 0; i <= total; i++){ tAt.push(t); const p = Math.max(0, i - intro * M.n) / (o.bars.length * M.n); t += eighth * (1 + (o.slow || 0) * p + (i >= ritAt ? o.rit.by * (i - ritAt) / (o.rit.bars * M.n) : 0)); }
  const sec = tAt[total] + 1.2, x = new Float32Array(Math.round(sec * FS));
  for(let i = 0; i < intro * M.n; i++) if(M.acc[i % M.n] >= 0.6){ const i0 = Math.round(tAt[i] * FS); for(let k = 0; k < 0.01 * FS; k++) x[i0 + k] += 0.02 * (r() * 2 - 1) * (1 - k / (0.01 * FS)); }
  const strum = (name, t0, t1, a, bass) => {
    const v = VOICING[name];
    if(!v) throw new Error('no voicing for ' + name);
    const ns = bass ? v : a >= 0.6 ? v.slice(1) : v.slice(-3);
    ns.forEach((m, k) => note(x, FS, m, t0 + 0.01 * k, t1, (k === 0 && bass ? 0.17 : 0.1) * a * (0.9 + 0.2 * r())));
  };
  if(o.pickup) for(let e = M.n / 2; e < M.n; e++){ const i = (intro - 1) * M.n + e; strum(o.bars[0], tAt[i], tAt[i + 1] + 0.3, M.acc[e], false); }
  /* an arpeggio (6/8): one note of the chord each eighth, low to high and back, ringing to the bar's end */
  const arp = (name, e, t0, t1, a) => { const v = VOICING[name], k = Math.min(v.length - 1, M.arp[e] + (e === 0 ? 0 : 1)); note(x, FS, v[e === 0 ? 0 : k], t0, t1, 0.16 * a * (0.9 + 0.2 * r())); };
  o.bars.forEach((name, b) => {
    for(let e = 0; e < M.n; e++){
      const i = (intro + b) * M.n + e;
      if(M.arp) arp(name, e, tAt[i], tAt[(intro + b + 1) * M.n] + 0.2, M.acc[e]);
      else if(M.acc[e]) strum(name, tAt[i], tAt[i + 1] + 0.3, M.acc[e], e === 0);
      if(M.kick[e]) kick(x, FS, tAt[i], M.kick[e]);
    }
  });
  for(let i = 0; i < x.length; i++) x[i] += 0.002 * (r() * 2 - 1);
  let lines = o.bars.map((_, b) => tAt[(intro + b) * M.n]).concat([tAt[total]]), out = x;
  if(o.cutStart || o.cutSec){ const c = o.cutSec != null ? tAt[intro * M.n] + o.cutSec : tAt[intro * M.n + o.cutStart]; out = x.slice(Math.round(c * FS)); lines = lines.map(v => v - c); }
  if(o.cutEnd){ const e = tAt[total - o.cutEnd] - (x.length - out.length) / FS; out = out.slice(0, Math.round(e * FS)); }
  return { x: out, sec: out.length / FS, lines, eighth, per: M.per };
}
const PROG = { verse: ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G'], chorus: ['C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G'] };
const chartOf = (v, c) => `[Verse]\n${v.slice(0, 4).join(' ')}\n${v.slice(4).join(' ')}\n\n[Chorus]\n${c.slice(0, 4).join(' ')}\n${c.slice(4).join(' ')}\n`;

/* ── the cases ── */
let cases = 0, failed = 0;
const fails = [];
function check(name, ok, detail){
  cases++;
  if(!ok){ failed++; fails.push(name); console.log(`✗ ${name}${detail ? ' — ' + detail : ''}`); }
  else if(VERBOSE) console.log(`✓ ${name}${detail ? ' — ' + detail : ''}`);
}
function tapsOf(s, from){
  const J = [5, -7, 3, -2, 8, -4, 0, 6], out = [], bar = s.lines[1] - s.lines[0], beats = Math.round(bar / (s.eighth * s.per));
  for(let k = 0; k < 8; k++){ const b = from + Math.floor(k / beats); out.push(s.lines[b] + (k % beats) * (s.lines[b + 1] - s.lines[b]) / beats + J[k] / 1000); }
  return out;
}
function run(S, s, text){
  const E = S.sbOnsetEnv(s.x, FS), feat = S.tqlFeatures([s.x], FS);
  const audio = { id: 'sim', bytes: 1, sha256: 'b'.repeat(64), durationSec: Math.round(s.sec * 1000) / 1000, centsOff: 0 };
  const a = { E, mono: s.x, fs: FS, durationSec: s.sec, feat, text, title: 'sim', artist: 'sim', audio };
  return { a, r: S.tqcDraft(a), again: o => S.tqcDraft(a, o) };
}
/* The draft's bar lines and bar strings against the truth: { bar1Ms, maxMs, wrong: [bar numbers], n } */
function against(S, d, lines, want){
  const bars = d.chart.sections.flatMap(x => x.bars);
  let maxMs = 0;
  const n = Math.min(bars.length + 1, lines.length);
  for(let k = 1; k <= n; k++) maxMs = Math.max(maxMs, Math.abs(S.sbBarTime(d.beat, k) - lines[k - 1]) * 1000);
  const wrong = [];
  want.forEach((c, i) => { if(bars[i] !== c) wrong.push(i + 1); });
  return { bar1Ms: Math.abs(d.beat.anchor - lines[0]) * 1000, maxMs, wrong, n: bars.length };
}
function songCase(S, label, o, expect){
  const bars = PROG.verse.concat(PROG.chorus), s = make(Object.assign({ bars }, o));
  const { r, again } = run(S, s, o.chart || chartOf(PROG.verse, PROG.chorus));
  const bpmOf = res => res.draft ? S.sbPinBpm(res.draft.beat) : res.beat && res.beat.bpm;
  check(`${label}: meter`, r.beat && r.beat.meter === o.meter, `found ${r.beat && r.beat.meter}`);
  const tol = expect.tol || 0.015, off = res => Math.abs(bpmOf(res) / o.bpm - 1) / tol * 0.015;
  if(expect.ask === 'tap'){
    check(`${label}: asks 'tap'`, r.ask === 'tap', `ask ${r.ask} (${(r.why || []).join('; ')})`);
    if(expect.defaultRight) check(`${label}: the default tempo is the counted one`, off(r) < 0.015, `${bpmOf(r).toFixed(2)} for ${o.bpm}`);
  } else check(`${label}: tempo with no taps, nothing asked`, !r.ask && off(r) < 0.015, `${bpmOf(r) && bpmOf(r).toFixed(2)} for ${o.bpm}, ask ${r.ask} (${(r.why || []).join('; ')})`);
  const res = r.ask === 'tap' ? again({ taps: tapsOf(s, 4) }) : r;
  if(r.ask === 'tap') check(`${label}: after the taps, the tempo and nothing more asked`, !res.ask && off(res) < 0.015, `${bpmOf(res).toFixed(2)} for ${o.bpm}, ask ${res.ask}`);
  if(!res.draft){ check(`${label}: a draft`, false, (res.why || []).join('; ')); return; }
  const d = res.draft, lines = s.lines, want = expect.bars || bars;
  const m = against(S, d, lines, want);
  check(`${label}: bar 1 on the first chord's bar line (±30 ms)`, m.bar1Ms <= 30, `${m.bar1Ms.toFixed(0)} ms`);
  check(`${label}: every bar line within 30 ms`, m.maxMs <= 30, `${m.maxMs.toFixed(0)} ms`);
  check(`${label}: every bar's chord`, !m.wrong.length && m.n === want.length, `${m.n} bars for ${want.length}; wrong at ${m.wrong.slice(0, 6).join(', ') || '-'} (${d.chart.sections.flatMap(x => x.bars).join(' ')})`);
  const why = S.sbSongWhy(d, 'sb-simcheck1');
  check(`${label}: the builder takes the draft`, !why.length, why.join('; '));
  if(!expect.noSections){
    const secs = d.chart.sections.map(x => `${x.name}@${x.bars.length}`).join(' ');
    check(`${label}: sections`, secs === 'verse@8 chorus@8', secs);
  }
  return { s, r, res, d };
}

function main(src){
  const S = loadEngine(ROOT, src);
  /* beat, grid, chords, draft: three meters at three tempos */
  const T = [
    ['4/4', 70, { ask: 'tap', defaultRight: true }], ['4/4', 100, {}], ['4/4', 140, { ask: 'tap' }],
    ['3/4', 70, {}], ['3/4', 100, {}], ['3/4', 140, {}],
    ['6/8', 45, {}], ['6/8', 54, {}], ['6/8', 66, {}],
  ];
  let first = null;
  for(const [meter, bpm, ex] of T){ const out = songCase(S, `${meter} at ${bpm}`, { meter, bpm, seed: bpm * 7 + meter.length }, ex); if(!first && out) first = out; }
  if(first){
    const d = first.d;
    check('draft: Full and Power, opens on Full, the whole song', d.level.versions === 'both' && d.level.start === 'full' && d.level.range === null, JSON.stringify(d.level));
    check('draft: the builder\'s shape (step, auto, beat fields)', d.step === 6 && d.auto && d.auto.at === 'tqc-1' && Number.isFinite(d.beat.pinsNeeded) && d.beat.driftFor === 'b'.repeat(64), JSON.stringify({ step: d.step, auto: d.auto && d.auto.at, pins: d.beat.pinsNeeded }));
    const song = S.sbSongOf(d);
    check('draft: sbSongOf makes a song of the chart\'s bars', song && Array.isArray(song.bars) && song.bars.length === 16 && song.sections.length === 2, song ? `${song.bars.length} bars, ${song.sections.length} sections` : 'none');
  }
  /* A chart of power chords only (Friday check 2026-12-12): Full and Power would be the same shapes, so no switch. */
  {
    const P5 = { verse: ['E5', 'A5', 'E5', 'A5', 'E5', 'E5', 'A5', 'E5'], chorus: ['A5', 'E5', 'A5', 'E5', 'A5', 'A5', 'E5', 'E5'] };
    const out = songCase(S, 'power chords only', { meter: '4/4', bpm: 100, seed: 23, bars: P5.verse.concat(P5.chorus), chart: chartOf(P5.verse, P5.chorus) }, { bars: P5.verse.concat(P5.chorus) });
    if(out) check('power chords only: Full chords only, no Full / Power switch that changes nothing', out.d.level.versions === 'full' && out.d.level.range === null, JSON.stringify(out.d.level));
  }
  /* edges */
  songCase(S, 'pickup', { meter: '4/4', bpm: 100, pickup: true, seed: 3 }, {});
  songCase(S, 'slows 3%', { meter: '4/4', bpm: 100, slow: 0.03, seed: 5 }, { tol: 0.03 });
  for(const [label, cutSec, bar, n] of [['starts a fifth of a beat into bar 1', 0.12, 1, 15], ['starts a hair after bar 1\'s line', 0.015, 0, 16]]){
    const bars = PROG.verse.concat(PROG.chorus), s = make({ meter: '4/4', bpm: 100, bars, cutSec, seed: 9 });
    const { r } = run(S, s, chartOf(PROG.verse, PROG.chorus));
    const d = r.draft;
    if(d){
      const k = d.chart.sections.reduce((m, x) => m + x.bars.length, 0), want = Math.max(0, s.lines[bar]);
      check(`${label}: bar 1 ${bar ? 'is the first whole bar' : 'kept, from at most 50 ms in'}, inside the file`, d.beat.anchor >= 0 && Math.abs(d.beat.anchor - want) <= (bar ? 0.03 : 0.05) && k === n, `anchor ${d.beat.anchor.toFixed(3)} for ${want.toFixed(3)}, ${k} bars for ${n}`);
      const why = S.sbSongWhy(d, 'sb-simcheck1');
      check(`${label}: the builder takes the draft`, !why.length, why.join('; '));
    } else check(`${label}: a draft`, false, (r.why || []).join('; '));
  }
  {
    const bars = PROG.verse.concat(PROG.chorus), s = make({ meter: '4/4', bpm: 100, bars, cutEnd: 4, seed: 13 });
    s.sec = s.x.length / FS;
    const { r } = run(S, s, chartOf(PROG.verse, PROG.chorus));
    const d = r.draft;
    check('ends mid-bar: a draft', !!d, (r.why || []).join('; '));
    if(d){
      const n = d.chart.sections.reduce((m, x) => m + x.bars.length, 0);
      check('ends mid-bar: the last bar ends inside the file', S.sbBarTime(d.beat, n + 1) <= s.sec + 0.05 && n === 15, `${n} bars, the last ends at ${S.sbBarTime(d.beat, n + 1).toFixed(2)} of ${s.sec.toFixed(2)} s`);
      const why = S.sbSongWhy(d, 'sb-simcheck1');
      check('ends mid-bar: the builder takes the draft', !why.length, why.join('; '));
    }
  }
  {
    const bars = PROG.verse.concat(PROG.chorus), s = make({ meter: '4/4', bpm: 100, bars, seed: 17 });
    const wrong = run(S, s, '[Verse]\nF Bb Eb F\nDm Bb Eb F\n\n[Chorus]\nBb Eb F Dm\nBb Eb F F\n').r;
    check('a wrong chart asks \'chart\'', wrong.ask === 'chart' && wrong.why.some(w => /does not fit/.test(w)), `ask ${wrong.ask} (${wrong.why.join('; ')})`);
    const short = run(S, s, '[Verse]\nG C D G\nEm C D G\n\n[Chorus]\nC D G Em\nC D G G\n\nRepeat chorus\n').r;
    check('a chart in shorthand asks \'chart\' and says where', short.ask === 'chart' && short.why.some(w => /leaves chords out at line 9/.test(w)), `ask ${short.ask} (${short.why.join('; ')})`);
    const unt = PROG.verse.map(c => c === 'Em' ? 'Bb' : c), s2 = make({ meter: '4/4', bpm: 100, bars: unt.concat(PROG.chorus), seed: 19 });
    const u = run(S, s2, chartOf(unt, PROG.chorus)).r;
    /* R1-1: a chord line the builder cannot read: asked, the line named, not pre-left-out for Fix by hand */
    const ref = run(S, s, '[Verse]\nG C D G\nEm C Ddim G\n\n[Chorus]\nC D G Em\nC D G G\n').r;
    check('a refused chord line (Ddim) asks \'chart\' and names line 3', ref.ask === 'chart' && ref.why.some(w => /^line 3 has a chord the practice card cannot read \("Ddim"\)$/.test(w)) && !(ref.draft && ref.draft.chart.left.includes(3)),
      `ask ${ref.ask} (${ref.why.join('; ')}), left ${ref.draft && JSON.stringify(ref.draft.chart.left)}`);
    const wd = run(S, s, '[Verse]\nG C D G\nEm Cdim\nD G\n\n[Chorus]\nC D G Em\nC D G G\n').r;
    check('a chord line read as words ("Em Cdim") asks \'chart\' and names line 3', wd.ask === 'chart' && wd.why.some(w => /^line 3 is chord names the practice card cannot read; it took them as words \("Em Cdim"\)$/.test(w)),
      `ask ${wd.ask} (${wd.why.join('; ')})`);
    /* R1-6: the chords before the first header are an Intro; a chart with no header is one Verse */
    const it = run(S, s, 'G C D G\n\n[Verse]\nEm C D G\n\n[Verse]\nC D G Em\nC D G G\n').r;
    const its = it.draft ? it.draft.chart.sections.map(x => x.name + (x.n ? x.n : '')).join(' ') : 'no draft';
    check('a wordless part before the first header is an Intro (Intro, Verse, Verse 2)', its === 'intro verse verse2' && !it.ask, `${its}, ask ${it.ask} (${it.why.join('; ')})`);
    const one = run(S, s, 'G C D G\nEm C D G\nC D G Em\nC D G G\n').r;
    check('a chart with no header is one Verse', one.draft && one.draft.chart.sections.map(x => x.name).join(' ') === 'verse', one.draft ? one.draft.chart.sections.map(x => x.name).join(' ') : 'no draft');
    check('an untaught chord is kept, nothing asked', u.draft && !u.ask && u.draft.chart.kept.includes('Bb') && !S.sbSongWhy(u.draft, 'sb-simcheck1').length, u.draft ? `kept ${JSON.stringify(u.draft.chart.kept)}, ask ${u.ask} (${u.why.join('; ')})` : 'no draft');
  }
  {
    const x = new Float32Array(FS * 20), E = S.sbOnsetEnv(x, FS);
    const r = S.tqcDraft({ E, mono: x, fs: FS, durationSec: 20, feat: S.tqlFeatures([x], FS), text: chartOf(PROG.verse, PROG.chorus), title: 's', artist: 's', audio: null });
    check('silence: no draft, asks \'tap\'', !r.draft && r.ask === 'tap', `ask ${r.ask}`);
  }
  /* R1-4: the last bars trimmed past the file: a lyric joined onto the one before stays within BS_MAX_LYRIC */
  {
    const chart = { sections: [{ name: 'verse', bars: ['G', 'C', 'D'], lyrics: [{ text: 'a'.repeat(100), bars: 2 }, { text: 'b'.repeat(100), bars: 1 }] }] };
    const cut = S.tqcTrimEnd(chart, { meter: '4/4', bpm: 60, anchor: 0, pins: [] }, 10), ly = chart.sections[0].lyrics;
    check('the end trimmed: a joined lyric stays within BS_MAX_LYRIC', cut === 1 && ly.length === 1 && ly[0].bars === 2 && ly[0].text.length === S.BS_MAX_LYRIC && ly[0].text.startsWith('a'.repeat(100) + ' / b'),
      `cut ${cut}, ${JSON.stringify(ly.map(l => ({ len: l.text.length, bars: l.bars })))}`);
  }
  /* bars */
  const B = [[['G', 'G', 'C', 'C'], '4/4', 'G:2 C:2'], [['G', 'C', 'C', 'C'], '4/4', 'G:1 C:3'], [['G', 'G', 'G', 'G'], '4/4', 'G'],
    [['G', 'C', 'G', 'C'], '4/4', 'G:3 C:1'], [['G', 'G', 'C'], '3/4', 'G:2 C:1'], [['G', 'C'], '6/8', 'G:1 C:1'], [['', '', 'G', 'G'], '4/4', '-:2 G:2']];
  for(const [beats, meter, want] of B){
    const got = S.tqcBarString(beats, meter), ok = want ? got === want : S.sbBarRead(got, meter).length === 2;
    check(`tqcBarString ${beats.map(b => b || '-').join(' ')} in ${meter}`, ok, got);
  }
  return failed;
}

if(resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)){
  const t0 = Date.now(), file = join(ROOT, 'teacher-quicksong-card.js');
  let src = readFileSync(file, 'utf8');
  if(ARGS.includes('--breaks')){
    let missed = 0;
    for(const [name, pairs] of BREAKS){
      let b = src;
      for(const [from, to] of pairs){ if(!b.includes(from)){ console.log(`✗ break ${name}: its line is gone: ${from}`); missed++; continue; } b = b.split(from).join(to); }
      cases = 0; failed = 0; fails.length = 0;
      const log = console.log; console.log = () => {};
      try { main(b); } catch(e){ failed++; fails.push('threw: ' + e.message); }
      console.log = log;
      console.log(`${failed ? '✓' : '✗'} break ${name}: ${failed} of ${cases} red${failed ? ' (' + fails.slice(0, 3).join('; ') + ')' : ''}`);
      if(!failed) missed++;
    }
    console.log(`quick-song-card-sim: ${BREAKS.length - missed} of ${BREAKS.length} breaks caught (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    process.exit(missed ? 1 : 0);
  }
  if(BREAK){
    const b = BREAKS.find(x => x[0] === BREAK);
    if(!b){ console.error('quick-song-card-sim: no such break: ' + BREAK); process.exit(2); }
    for(const [from, to] of b[1]){ if(!src.includes(from)){ console.error('quick-song-card-sim: the break\'s line is gone: ' + from); process.exit(2); } src = src.split(from).join(to); }
  }
  main(src);
  console.log(`quick-song-card-sim: ${cases} cases, ${failed} failed (${((Date.now() - t0) / 1000).toFixed(1)} s)${BREAK ? ' [break: ' + BREAK + ']' : ''}`);
  process.exit(failed ? 1 : 0);
}
