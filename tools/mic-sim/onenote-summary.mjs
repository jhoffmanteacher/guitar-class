/* Take SUMMARIES of the one-note games (2026-12-07): Note Hunt ('fret'), Riff Runner's Wait Mode ('rnw') and Pentatonic Simon Guitar
   Hero ('psg'), the games that settle one pluck at a time with coachSettlePitch / coachIdleTick (coach-core.js). takes-in.mjs writes one
   per take into tools/mic-sim/takes/<fingerprint>.json; no audio, no name, no id, no device label, no time of day (the day and the class
   period are kept), like the Power Chord Switch, Listening Coach and Note Runner summaries beside them (replay-takes.mjs summarize,
   replay-listen.mjs summarizeListen). There is no replay of these games yet: this file only makes and loads the summaries.

   THE FORMAT (summary: 1, kind: 'fret' | 'rnw' | 'psg'):
     id, day, period, chromebook   as the other summaries (id = a hash of the audio, so a take brought in twice is one file)
     srcRate                       the analyser's sample rate on the student's machine: every block below is at this rate
     hop                           SUM_HOP (512) samples per block: block g covers samples [g*hop, (g+1)*hop) of the processed stream
     detector, measured            the pitch detector / mic chain stamp and COACH_LVL_WIN / COACH_LVL_HOP / COACH_FFT the numbers were made
                                   with (replay-takes.mjs detectorStamp, measuredWith): a replay on another detector or window must refuse
                                   (staleReasons)
     E, D                          base64 Float32: the energy (sum of v^2) and first-difference energy of each block of the stream as the
                                   site's analyser holds it (the recording through COACH_MIC_GAIN and coachAcquireMic's high- and low-pass,
                                   replay-takes.mjs prepare). closed-loop.mjs readSummaries makes the site's coachReadFrame and
                                   coachPitchReadings read these instead of audio: the way the other summaries are replayed
     rms, hf                       base64 Float32, one per block: what the site's own coachReadFrame returns (rms) and leaves in coachHfRms
                                   (hf) for the COACH_LVL_WIN window that ends at that block's end, run in the vm at one frame per block
                                   (each frame then reads exactly that one window)
     bg                            base64 Float32: coachBgRms after that frame (the room level coachSettlePitch's standout test compares
                                   against), on that steady frame; a replay at the take's own frame time runs coachReadFrame itself
     pitch                         { '0.22': base64 Float32, '[0.22,0.45]': base64 Float32 }: the pitch (Hz, 0 = none) the site's
                                   coachDetectPitch reads in the window ending at each block end, at the plain gate every one-note listener
                                   uses and at RNW_POWER_CLARITY (Riff Runner's power-chord tokens). coachPitchReadings reads windows 40 ms
                                   apart back from the frame's newest sample; a replay takes the nearest block end (5.3 ms at 48 kHz at most)
     take                          the game's own record, times in ms on the recording's clock (0 = the first sample):
       game, ended ('end' | 'cap' | 'stop'), micLatencyMs, frameMeanMs, frameMaxMs, durationSec, listener (the coach-core.js numbers the take
       was heard with), recClock / recClockShiftMs, eventTimes, and the game's settings (fret: level, levelStrings, maxFret, roundLen;
       rnw: song, songBpm, notes; psg: showMs, notes, pads, round, seq)
       expected   the prompts, in order: { i, t, targets, midi, string, fret, floorT, needSilence } (+ rnw: label, power, clarity, note;
                  psg: pad, step; fret: level). `targets` is exactly what the game handed coachSettlePitch from t on, `clarity` its gates
       events     { t, kind, ... }: 'ok' / 'wrong' (midi, attackT, readings, floorT: what coachSettlePitch settled, the pluck it was dated
                  from, its readings, and the floor the game set after it), 'skip', 'level', and for psg 'show' (the loop stops reading the
                  mic), 'demo' (a reference note from the speakers: midi) and 'turn' (the loop reads again; floorT = armAt)

   WHAT A REPLAY NEEDS, and where it is: run the REAL game loop (fretLoop, rnwLoop or psgLoop with coachSettlePitch / coachIdleTick) in the
   closed-loop.mjs vm, from the summary (readSummaries: E, D, pitch), at the take's own frame time (frameMeanMs; frames are evenly spaced,
   as in the other replays), with the game state set from each prompt at its t (targets, floorT as cooldownUntil / armAt, needSilence; for
   psg, not reading between 'show' and 'turn'), and compare what it settles with the take's own events (the site's verdicts; there is no
   evaluator truth for these games yet). The site's clock and the recording's are the same clock here (eventTimes 'page': no mic delay is
   taken off), so no clock offset is needed beyond the recording's own start (recClock 2: within one audio burst). rms / hf / bg let a rule
   on the levels be read without the vm. What it cannot test: a change to coachDetectPitch, the mic chain, or the level window, hop or
   analyser size (the stamps above). */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { SUM_HOP } from './closed-loop.mjs';
import { detectorStamp, measuredWith, baseSite } from './replay-takes.mjs';

export const ONE_NOTE_KINDS = ['fret', 'rnw', 'psg'];
export const ONE_NOTE_GATES = [0.22, [0.22, 0.45]];
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const unb64 = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };

/* The site's coachReadFrame at one frame per block, in the vm: rms, hf and the room level after each block end. */
const VM_FRAMES = `globalThis.__on = globalThis.__on || {
  frames(n, hop){
    coachAnalyser = __mic.analyser; coachCtx = __mic.ctx; coachFrameBuf = new Float32Array(COACH_FFT); coachReadCtx = null; micRec = null;
    coachBgRms = 0; coachBgPrev = 0;
    const rms = new Float32Array(n), hf = new Float32Array(n), bg = new Float32Array(n);
    for (let g = 0; g < n; g++){ __mic.seek((g + 1) * hop); rms[g] = coachReadFrame(); hf[g] = coachHfRms; bg[g] = coachBgRms; }
    return [rms, hf, bg];
  },
  gates(){ return JSON.stringify([0.22, RNW_POWER_CLARITY]); }
};`;
/* The fields of a take a summary keeps (the take's own record; nothing that names a student or a device). */
const KEEP = ['game', 'ended', 'micLatencyMs', 'frameMeanMs', 'frameMaxMs', 'durationSec', 'listener', 'recClock', 'recClockShiftMs', 'eventTimes',
  'level', 'levelStrings', 'maxFret', 'roundLen', 'results', 'song', 'songBpm', 'waitMode', 'firstTry', 'notes', 'showMs', 'pads', 'round', 'seq'];
export function summarizeOneNote(tk){
  const site = baseSite();
  site.reset();
  site.mic.proc = tk.proc; site.mic.upTo = tk.proc.length; site.mic.sr = tk.srcRate; site.mic.offsetMs = 0;
  const n = Math.floor(tk.proc.length / SUM_HOP), E = new Float32Array(n), D = new Float32Array(n);
  for (let g = 0; g < n; g++){
    let e = 0, dd = 0;
    for (let i = g * SUM_HOP; i < (g + 1) * SUM_HOP; i++){ const v = tk.proc[i], d = v - (i ? tk.proc[i - 1] : 0); e += v * v; dd += d * d; }
    E[g] = e; D[g] = dd;
  }
  site.run(VM_FRAMES);
  const gates = JSON.parse(site.run('__on.gates()'));
  if (JSON.stringify(gates) !== JSON.stringify(ONE_NOTE_GATES)) throw new Error('onenote-summary: RNW_POWER_CLARITY is ' + JSON.stringify(gates[1]) + ', not the ' + JSON.stringify(ONE_NOTE_GATES[1]) + ' this format names: update ONE_NOTE_GATES');
  site.run('globalThis.__gates = ' + JSON.stringify(gates));
  const P = site.run(`__rp.yin(__gates, ${n}, ${SUM_HOP})`), pitch = {};
  gates.forEach((g, k) => { pitch[JSON.stringify(g)] = b64(Float32Array.from(P[k])); });
  const [rms, hf, bg] = site.run(`__on.frames(${n}, ${SUM_HOP})`);
  site.reset();
  const take = {};
  KEEP.forEach(k => { if (tk.d[k] !== undefined) take[k] = tk.d[k]; });
  const keepEv = e => { const o = {}; ['i', 't', 'kind', 'targets', 'midi', 'string', 'fret', 'label', 'power', 'clarity', 'note', 'pad', 'step', 'level', 'first',
    'attackT', 'readings', 'floorT', 'needSilence', 'seq', 'round'].forEach(k => { if (e[k] !== undefined) o[k] = e[k]; }); return o; };
  take.expected = (Array.isArray(tk.d.expected) ? tk.d.expected : []).filter(e => e && typeof e === 'object').map(keepEv);
  take.events = (Array.isArray(tk.d.events) ? tk.d.events : []).filter(e => e && typeof e === 'object').map(keepEv);
  return { summary: 1, kind: tk.kind, id: tk.id, day: tk.day, period: tk.period, chromebook: tk.chromebook, hop: SUM_HOP, srcRate: tk.srcRate,
    detector: detectorStamp(site), measured: measuredWith(site), take,
    E: b64(E), D: b64(D), rms: b64(Float32Array.from(rms)), hf: b64(Float32Array.from(hf)), bg: b64(Float32Array.from(bg)), pitch };
}
/* The summaries of these games in a folder (the other kinds are left to their own loaders). */
export function loadOneNoteSummaries(dir){
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => /^[0-9a-f]{12}\.json$/.test(f)).sort().map(f => { const text = readFileSync(join(dir, f), 'utf8'); return Object.assign(JSON.parse(text), { __hash: createHash('sha1').update(text).digest('hex') }); })
    .filter(s => s.summary === 1 && ONE_NOTE_KINDS.includes(s.kind))
    .map(s => ({ id: s.id, hash: s.__hash, kind: s.kind, day: s.day, period: s.period, d: s.take, srcRate: s.srcRate, detector: s.detector, measured: s.measured,
      sum: { E: unb64(s.E), D: unb64(s.D), rms: unb64(s.rms), hf: unb64(s.hf), bg: unb64(s.bg), pitch: Object.fromEntries(Object.entries(s.pitch).map(([k, v]) => [k, unb64(v)])) } }));
}
/* One line per summary for takes-in.mjs: counts only, no name. */
export function oneNoteLine(s){
  const ev = s.take.events || [], n = k => ev.filter(e => e.kind === k).length;
  return `${s.id} ${s.kind}: ${s.take.durationSec} s, ${(s.take.expected || []).length} prompts, ${n('ok')} ok, ${n('wrong')} wrong, ${n('skip')} skip` +
    (s.kind === 'psg' ? `, ${n('demo')} demo notes` : '') + `, ended ${s.take.ended}, ${Buffer.from(s.rms, 'base64').length / 4} frames of rms/hf, pitch at ${Object.keys(s.pitch).join(' and ')}`;
}
