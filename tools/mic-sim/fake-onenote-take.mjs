/* A MADE-UP take of a one-note game (2026-12-07): Note Hunt ('fret'), Riff Runner's Wait Mode ('rnw') or Pentatonic Simon Guitar Hero
   ('psg'), shaped like the console's Download WAV + Download data pair (coach-recordings.js micRecNoteEnd + micRecSaveNow), to prove
   takes-in.mjs and onenote-summary.mjs on it. No student, no real audio: synthetic plucks over a little noise.
     node tools/mic-sim/fake-onenote-take.mjs <out-base> <fret|rnw|psg>
   writes <out-base>.wav (24 kHz 16-bit mono) and <out-base>.json. Run takes-in.mjs on a folder of these with --out=<scratch folder>, never
   into tools/mic-sim/takes/.
   The script per game (times in ms on the recording's clock; a verdict comes 220 ms after its pluck, dated 5 ms after the attack):
     fret  level 1 (low E and A strings): G on the low E, right first time; A on the A string, a wrong B first, then right 1.0 s
           after the wrong one; C on the A string, skipped; E on the low E, right
     rnw   Seven Nation Army's riff: the first four notes, the third one fret low first, then right
     psg   two rounds: the game plays A2, the student plays it; the game plays A2 C3, the student plays A2 then D3: wrong, the run ends
   Each pluck is in the audio; Simon's reference notes too (from the speakers, softer). */
import fs from 'fs';
const [out, game] = process.argv.slice(2);
if (!out || !['fret', 'rnw', 'psg'].includes(game)){ console.error('usage: node tools/mic-sim/fake-onenote-take.mjs <out-base> <fret|rnw|psg>'); process.exit(2); }
const R = 24000, DUR = 14;
let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const x = new Float32Array(R * DUR);
for (let i = 0; i < x.length; i++) x[i] = (rnd() - 0.5) * 0.002;
const S = ms => Math.round(ms / 1000 * R);
function tone(atMs, f, amp, durMs, tau){
  const s0 = S(atMs), n = S(durMs);
  for (let i = 0; i < n && s0 + i < x.length; i++) x[s0 + i] += amp * Math.exp(-i / R / tau) * Math.sin(2 * Math.PI * f * i / R);
}
function pluck(atMs, midi, amp){
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  [[1, 1], [0.5, 2], [0.4, 3], [0.2, 4]].forEach(([a, k]) => tone(atMs, f * k, amp * a, 1400, 0.45));
  const s0 = S(atMs); for (let i = 0; i < S(5); i++) x[s0 + i] += (rnd() - 0.5) * amp * 2;
}
const OPEN = { 6: 40, 5: 45, 4: 50 };
const expected = [], events = [];
let i = 0;
const prompt = (t, o) => expected.push(Object.assign({ i: i++, t, kind: 'prompt' }, o));
/* a pluck at `at` and the verdict the game made of it; floor = how long the game stays deaf after it */
const play = (at, midi, kind, floor, extra) => {
  pluck(at, midi, 0.12);
  const t = at + 220;
  events.push(Object.assign({ t, kind, midi, attackT: at + 5, readings: [midi + 0.02, midi - 0.03, midi + 0.01], floorT: t + floor }, extra || {}));
  return t;
};
let fields;
if (game === 'fret'){
  const P = (t, s, f, floorT) => prompt(t, { targets: [OPEN[s] + f], midi: OPEN[s] + f, string: s, fret: f, level: 1, floorT, needSilence: floorT != null });
  P(300, 6, 3, null);
  let v = play(1500, 43, 'ok', 700, { first: true });
  P(v + 900, 5, 0, v + 700);
  v = play(v + 2000, 47, 'wrong', 700);
  v = play(v + 1000, 45, 'ok', 700, { first: false });
  P(v + 900, 5, 3, v + 700);
  const sk = v + 3200;
  events.push({ t: sk, kind: 'skip', midi: 48, floorT: sk + 1600 });
  P(sk + 1600, 6, 0, sk + 1600);
  play(sk + 2600, 40, 'ok', 700, { first: true });
  fields = { level: 1, levelStrings: [6, 5], maxFret: 10, roundLen: 10, results: [true, false, false, true] };
} else if (game === 'rnw'){
  const notes = [[5, 7, 0], [5, 7, 1], [5, 10, 2], [5, 7, 3]];
  let t = 200, floor = null;
  notes.forEach(([s, f], k) => {
    const m = OPEN[s] + f;
    prompt(t, { targets: [m], midi: m, string: s, fret: f, label: '', power: false, clarity: null, note: k, floorT: floor, needSilence: floor != null });
    if (k === 2){ const w = play(t + 1400, m - 1, 'wrong', 350, { note: k }); t = w + 900; }
    const v = play(t + 1200, m, 'ok', 350, { note: k, first: k !== 2 });
    floor = v + 350; t = v + 220;
  });
  fields = { song: 'sna', waitMode: true, songBpm: 60, firstTry: 3,
    notes: notes.map(([s, f, b], k) => ({ string: s, fret: f, midi: OPEN[s] + f, label: '', beat: b, result: k === 2 ? 'ok' : 'first' })) };
} else {
  const NOTES = [45, 48, 50, 52, 55, 57], SHOW = 750;
  let t = 100;
  const round = seq => {
    events.push({ t, kind: 'show', seq: seq.slice() });
    seq.forEach((p, k) => { const at = t + k * SHOW; events.push({ t: at, kind: 'demo', midi: NOTES[p], pad: p }); pluck(at, NOTES[p], 0.05); });
    const turn = t + seq.length * SHOW + 300;
    events.push({ t: turn, kind: 'turn', floorT: turn + 250 });
    return turn;
  };
  const P = (t, p, step, floorT) => prompt(t, { targets: NOTES.indexOf(NOTES[p] + 12) < 0 ? [NOTES[p], NOTES[p] + 12] : [NOTES[p]], midi: NOTES[p],
    string: [6, 6, 5, 5, 4, 4][p], fret: [5, 8, 5, 7, 5, 7][p], pad: p, step, floorT, needSilence: true });
  let turn = round([0]);
  P(turn, 0, 0, turn + 250);
  let v = play(turn + 1500, 45, 'ok', 450, { pad: 0 });
  events.push({ t: v, kind: 'show', round: 1 });
  t = v + 1200;
  turn = round([0, 1]);
  P(turn, 0, 0, turn + 250);
  v = play(turn + 1400, 45, 'ok', 450, { pad: 0 });
  P(v, 1, 1, v + 450);
  play(v + 1100, 50, 'wrong', 450, { pad: 1 });
  fields = { round: 1, seq: [0, 1], showMs: SHOW, notes: NOTES, pads: [[6, 5], [6, 8], [5, 5], [5, 7], [4, 5], [4, 7]].map(([string, fret]) => ({ string, fret })) };
}
const pcm = new Int16Array(x.length);
for (let k = 0; k < x.length; k++) pcm[k] = Math.max(-32768, Math.min(32767, Math.round(x[k] * 32767)));
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length * 2, 4); h.write('WAVE', 8); h.write('fmt ', 12);
h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(R, 24); h.writeUInt32LE(R * 2, 28);
h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length * 2, 40);
fs.writeFileSync(out + '.wav', Buffer.concat([h, Buffer.from(pcm.buffer)]));
fs.writeFileSync(out + '.json', JSON.stringify(Object.assign(fields, {
  game, ended: game === 'psg' ? 'end' : 'cap', eventTimes: 'page (performance.now() when the game read the frame; no mic delay taken off)',
  listener: { pitchGate: 0.004, onsetRatio: 1.4, hfRatio: 1.7, refractMs: 140, attackSkipMs: 70, standout: 3, standoutTarget: 2, ownMs: 1500, ownFloor: 0.7 },
  expected, events, uid: 'fake', period: '3', mode: game, micLatencyMs: 50, sampleRate: R, srcSampleRate: 48000, durationSec: DUR,
  micLabel: 'Internal Microphone (Built-in)', userAgent: 'Mozilla/5.0 (X11; CrOS x86_64 16093.68.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
  frameMeanMs: 33.4, frameMaxMs: 90, lang: 'en', recClock: 2, recClockShiftMs: 88.1, chunks: 1, savedAt: '2026-12-07T17:00:00.000Z'
}), null, 1));
console.log(`wrote ${out}.wav/.json: ${game}, ${expected.length} prompts, ${events.filter(e => e.kind === 'ok').length} ok, ${events.filter(e => e.kind === 'wrong').length} wrong`);
