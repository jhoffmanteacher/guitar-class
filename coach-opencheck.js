/* ══════════ THE NINE-CHORD CHECK (2026-12-18) ══════════
   A stronger chord check for Change Up's open chords, for a QUIET ROOM with one guitar (Jonathan, 2026-12-18: "design it only for a quiet
   room"). Since 2026-12-21 it grades EVERY student's Change Up (Jonathan: "we are letting the noisy room stuff go", students move to
   quieter spots for mic activities): ccSetup, coach-chords.js, turns it on. Power Chord Switch has its own twin of it, against the power
   chords instead (ocPowerOk, at the end of this file). The teacher's #test-takes page still picks per round: "New check" (ccTestStart) or
   today's vote, to compare (checks 1gi).
   His 2026-12-21 takes (rows 1, 4, 5): right chords 11 of 11, wrong chords caught 22 of 22 (the vote: 9 of 11, 13 of 22).

   Today's vote hears one pitch at a time, and a wrong chord that shares notes with the right one often passes it (the teacher's thirteen
   takes: 28 of 66 wrong chords caught). This check looks at every note of the strum at once and compares the sound with each of the nine
   open chords: the chord that is due must fit the sound best. Measured in tools/mic-sim/cu-chord-checks.mjs; the spectral picture is
   tools/mic-sim/cqt-judge.mjs's (its header explains each step).

   1. SOUND: the mic's processed stream, 70 to 340 ms after the strum (the same time the vote reads), kept in a 1.5 s ring filled by every
      look of the play loop (ocCapture).
   2. PICTURE: one FFT; its clear peaks, each to its nearest semitone, MIDI 36 to 88 (ocPicture).
   3. FIT: for each open chord, every note of its shape with 8 harmonics, as a template; the fit is the cosine, 0 to 1 (ocFits).
   4. VERDICT (ocVerdict): right when the due chord fits at least 0.40 and no other chord fits better by more than 0.02. A near tie goes
      to the student. null (no sound to judge) leaves the strum to the vote.
   5. SECOND LOOK (ocLookAgain, 2026-12-21, for soft strums): a voice louder than a soft strum can start the check a moment BEFORE the strum,
      so the sound judged is the voice's and the strum itself never is. When the first look is wrong but not SURE of another chord, the check
      keeps looking, every 45 ms, at strum moments inside the change's own window (or up to 45 ms past it). Four looks in a row (0.4 s of sound) that all fit the due chord at
      0.60 or better, and better than any other, make the change right. A sure wrong chord gets no second look. ✗ waits until the looks are
      over; ✓ does not.
   Nothing here runs at load: constants and functions only. */
const OC_CHORDS = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F'];
const OC_LO = 36, OC_HI = 88, OC_HARM = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.35];
const OC_MIN_FIT = 0.40, OC_TIE = 0.02, OC_RING_S = 1.5, OC_MIN_MS = 60;
const OC_SURE_FIT = 0.60, OC_SURE_BY = 0.20;   // another chord fits this well, and beats the due one by this much: surely wrong, no second look
const OC_AGAIN_STEP = 45, OC_AGAIN_LOOKS = 4, OC_AGAIN_FIT = 0.60, OC_AGAIN_PAST = 45;   // ms between looks; looks in a row; the due chord's least fit; ms past the window the last look may start (135 let a chord one beat late pass at 120 BPM and up)
let ocRing = null, ocSr = 0, ocEnd = -1, ocEndT = 0, ocTemplates = {};

/* Every look of the play loop (ccLoop, right after coachReadFrame): the newest sound into the ring, by the mic clock's own samples. A gap
   longer than the analyser's buffer is silence; another mic or a clock that went back starts the ring again. */
function ocCapture(){
  if (!coachCtx || !coachFrameBuf || !(coachReadCtxT >= 0)) return;   // no mic clock read yet (or a test sandbox's stubbed reader): nothing to keep
  const sr = coachCtx.sampleRate, L = coachFrameBuf.length, R = Math.ceil(sr * OC_RING_S), end = Math.round(coachReadCtxT * sr);   // the clock coachReadFrame read with this very sound, not read again: it may have moved on
  if (!ocRing || ocSr !== sr || end < ocEnd || end - ocEnd > R){ ocRing = new Float32Array(R); ocSr = sr; ocEnd = end - L; }
  const at = s => ((s % R) + R) % R;
  for (let s = ocEnd; s < end - L; s++) ocRing[at(s)] = 0;
  for (let s = Math.max(ocEnd, end - L); s < end; s++) ocRing[at(s)] = coachFrameBuf[L - (end - s)];
  ocEnd = end; ocEndT = performance.now();
}
/* The sound of the strum at `t` (performance.now() time), or null when under 60 ms of it has arrived. */
function ocSound(t){
  if (!ocRing) return null;
  const R = ocRing.length, at = ms => ocEnd - Math.round((ocEndT - ms) / 1000 * ocSr);
  const a = Math.max(at(t + COACH_ATTACK_SKIP), ocEnd - R), b = Math.min(at(t + COACH_EVENT_TAIL), ocEnd);
  if (!(b - a >= OC_MIN_MS / 1000 * ocSr)) return null;   // also a clock that never read (NaN)
  const x = new Float32Array(b - a);
  for (let s = a; s < b; s++) x[s - a] = ocRing[((s % R) + R) % R];
  return x;
}
function ocFft(re, im){
  const n = re.length, cos = Math.cos, sin = Math.sin, PI = Math.PI;   // locals: the test bench's sandbox looks a global up slowly
  for (let i = 1, j = 0; i < n; i++){
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j){ let v = re[i]; re[i] = re[j]; re[j] = v; v = im[i]; im[i] = im[j]; im[j] = v; }
  }
  for (let len = 2; len <= n; len <<= 1){
    const half = len >> 1, ang = -2 * PI / len;
    for (let k = 0; k < half; k++){
      const wr = cos(ang * k), wi = sin(ang * k);
      for (let i = k; i < n; i += len){
        const b = i + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[i] - xr; im[b] = im[i] - xi; re[i] += xr; im[i] += xi;
      }
    }
  }
}
/* The strum's picture: per semitone OC_LO..OC_HI, how far its clearest peak stands over the sound around it (10 dB over the middle level
   within 4 semitones counts as 0). null = silence. */
function ocPicture(x, sr){
  const cos = Math.cos, sqrt = Math.sqrt, PI = Math.PI;
  let e = 0;
  for (let i = 0; i < x.length; i++) e += x[i] * x[i];
  if (Math.sqrt(e / x.length) < 1e-5) return null;
  const dec = Math.max(1, Math.round(sr / 12000)), sr2 = sr / dec, m = Math.floor(x.length / dec);
  let N = 4096;
  while (N < m) N <<= 1;
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < m; i++){
    let v = 0;
    for (let j = 0; j < dec; j++) v += x[i * dec + j];
    re[i] = v / dec * (0.5 - 0.5 * cos(2 * PI * (i + 0.5) / m));
  }
  ocFft(re, im);
  const H = N >> 1, mag = new Float64Array(H + 1), nb = OC_HI - OC_LO + 1, floor = new Float64Array(nb), bins = new Float64Array(nb);
  for (let k = 0; k <= H; k++) mag[k] = sqrt(re[k] * re[k] + im[k] * im[k]) + 1e-12;
  const binOf = p => 440 * Math.pow(2, (p - 69) / 12) * N / sr2;
  for (let b = OC_LO; b <= OC_HI; b++){
    const c = binOf(b), a = Math.max(1, Math.floor(Math.min(binOf(b - 4), c - 10))), z = Math.min(H, Math.ceil(Math.max(binOf(b + 4), c + 10)));
    const s = mag.slice(a, z + 1).sort(), n = s.length;
    floor[b - OC_LO] = n & 1 ? s[n >> 1] : 0.5 * (s[(n >> 1) - 1] + s[n >> 1]);
  }
  const thr = 10 / 20 * Math.LN10, k1 = Math.min(H - 2, Math.ceil(binOf(OC_HI + 0.5)));
  for (let k = Math.max(2, Math.floor(binOf(OC_LO - 0.5))); k <= k1; k++){
    if (!(mag[k] > mag[k - 1] && mag[k] >= mag[k + 1])) continue;
    const al = Math.log(mag[k - 1]), be = Math.log(mag[k]), ga = Math.log(mag[k + 1]), den = al - 2 * be + ga;
    const d = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (al - ga) / den)) : 0;
    const b = Math.round(69 + 12 * Math.log2((k + d) * sr2 / N / 440)) - OC_LO;
    if (b < 0 || b >= nb) continue;
    const prom = be - 0.25 * (al - ga) * d - Math.log(floor[b]) - thr;
    if (prom > bins[b]) bins[b] = prom;
  }
  return bins;
}
/* A chord's template: every note of its shape with 8 harmonics; under 180 Hz at half weight (a laptop mic hears little of a low string). */
function ocTemplate(name){ return ocTemplates[name] || (ocTemplates[name] = ocTemplateOf(chordMidis(name))); }
function ocTemplateOf(midis){
  const T = new Float64Array(OC_HI - OC_LO + 1);
  midis.forEach(midi => OC_HARM.forEach((w, h) => {
    const p = midi + 12 * Math.log2(h + 1), b = Math.round(p) - OC_LO, v = w * (440 * Math.pow(2, (p - 69) / 12) < 180 ? 0.5 : 1);
    if (b >= 0 && b < T.length && v > T[b]) T[b] = v;
  }));
  return { T, norm: Math.hypot.apply(null, T) };
}
function ocFit(bins, norm, t){
  let dot = 0;
  for (let i = 0; i < bins.length; i++) dot += bins[i] * t.T[i];
  return norm > 0 && t.norm > 0 ? dot / (norm * t.norm) : 0;
}
/* The fit of the picture to each of the nine open chords, and to any other chord of the round. */
function ocFits(bins, extra){
  const norm = Math.hypot.apply(null, bins), out = {};
  OC_CHORDS.concat(extra || []).forEach(n => { out[n] = ocFit(bins, norm, ocTemplate(n)); });
  return out;
}
/* { ok, heard: the chord that fits best (null when none fits 0.40), fit: the due chord's own fit, sure: surely another chord, clear: the due
   chord surely (a second look's bar) }, or null when there is nothing to judge. */
function ocVerdict(x, sr, due, extra){
  const bins = x && ocPicture(x, sr);
  if (!bins) return null;
  const f = ocFits(bins, (extra || []).concat(due)), best = Object.keys(f).reduce((a, n) => f[n] > f[a] ? n : a, due);
  const other = Object.keys(f).reduce((a, n) => n !== due && f[n] > a ? f[n] : a, 0);
  return { ok: f[due] >= OC_MIN_FIT && f[best] - f[due] <= OC_TIE, heard: f[best] >= OC_MIN_FIT ? best : null, fit: Math.round(f[due] * 100) / 100,
    sure: f[best] >= OC_SURE_FIT && f[best] - f[due] >= OC_SURE_BY, clear: f[due] >= OC_AGAIN_FIT && f[due] - other >= OC_TIE };
}
/* One strum of the round for one change (ccResolvePend). `t` starts the second look. */
function ocJudge(ch, t){
  const v = ocVerdict(ocSound(t), ocSr, ch.to, cc.chords);
  return v && Object.assign(v, { t });
}
/* The second look (5 above), every look of the play loop: for each change held wrong but not surely, the sound from 45, 90, 135... ms after
   the judged strum, as soon as it is all in. hold.look is true while there is more to hear, and ccLoop does not show the ✗ until it is
   false. The sound looked at always ends before the next change is due: another chord sounds then. At a fast tempo it can still reach the
   next BEAT's strum, which is why the looks stop so soon after the window (OC_AGAIN_PAST). */
function ocLookAgain(){
  const lat = coachMicLatencyMs();
  cc.changes.forEach(c => {
    const h = c.hold, o = h && h.oc;
    if (c.result !== null || c.pend || !o || h.v !== 'off' || o.sure || o.t == null) return;   // c.pend: a strum closer to the change is being checked, and may take this one's place
    for (;;){
      const t = o.t + ((o.looks || 0) + 1) * OC_AGAIN_STEP, rel = t - lat - cc.listenStart - cc.gridOffset - c.beat * cc.beatMs;
      if (rel > c.win + OC_AGAIN_PAST || rel + COACH_EVENT_TAIL > cc.bpc * cc.beatMs){ h.look = false; return; }
      if (ocEndT < t + COACH_EVENT_TAIL){ h.look = true; return; }
      o.looks = (o.looks || 0) + 1;
      const v = ocVerdict(ocSound(t), ocSr, c.to, cc.chords);
      o.run = v && v.clear ? (o.run || 0) + 1 : 0;
      if (o.run >= OC_AGAIN_LOOKS){ h.v = 'ok'; h.look = false; h.oc = { ok: true, heard: c.to, fit: v.fit, again: true }; return; }
    }
  });
}

/* ── POWER CHORD SWITCH'S CHECK (2026-12-21; Jonathan: "Switch students to it") ──
   The same picture and fit, against the thirteen power chords with their root from the open low E to the A string's 7th fret (MIDI 40 to
   52): every shape the game asks for, and the ones a fret or more off. The chord due must fit the strum at least 0.40, and no other power
   chord better by more than 0.02. coach-chords.js ccSpanResolve asks it, once a strum has at least one pitch reading (rule A: a strum with
   none is never right). His own 61 strums (D5, C5, G5; each asked as every switch): right 324 of 324 (the vote: 320), wrong caught 1750 of
   1750 (the vote: 1363). Games built from recorded notes, quiet room: right 96% -> 98%, wrong caught 89% -> 98%. In a loud room it marks
   more right chords wrong than the vote did: quiet spots only. */
const OC_PW_LO = 40, OC_PW_HI = 52, OC_PW_OCTAVE = 0.08;
function ocPowerTemplate(root){
  const key = 'pw' + root;
  return ocTemplates[key] || (ocTemplates[key] = ocTemplateOf([root, root + 7, root + 12]));
}
/* The fit of the strum at `t` to each of those power chords, by root; null = no sound to judge (the vote decides). `cutAt`: the next strum
   came while this one was still being checked, so the sound ends 10 ms before it. */
function ocPowerFits(t, cutAt){
  let x = ocSound(t);
  if (x && cutAt != null){
    x = x.subarray(0, Math.max(0, Math.round((cutAt - 10 - t - COACH_ATTACK_SKIP) / 1000 * ocSr)));
    if (x.length < OC_MIN_MS / 1000 * ocSr) return null;
  }
  const bins = x && ocPicture(x, ocSr);
  if (!bins) return null;
  const norm = Math.hypot.apply(null, bins), out = {};
  for (let r = OC_PW_LO; r <= OC_PW_HI; r++) out[r] = ocFit(bins, norm, ocPowerTemplate(r));
  return out;
}
/* Does the strum with these fits read as the change's new chord? true / false, or null for a chord outside the thirteen.
   Two rivals count for less:
     E5 (40) never beats B5: B5 with the open low E ringing under it is E, B, F# and B, nearly an E5. E5 played instead of B5 mostly still
       loses, to the E5 an octave up (no switch in the game pairs the two).
     The E5 an octave up (52) beats E5 (40) only by 0.08 more than another chord would need: E5 is the only chord whose octave is among the
       thirteen, and with the same notes it fits a little better when the low strings smear (two strums close together, a slow frame). Open
       high strings alone fit it better by more than that, and are still wrong. */
function ocPowerOk(fits, ch){
  const due = Math.min.apply(null, chordMidis(pwBaseName(ch.to, cc.shapes)));
  if (!(due in fits)) return null;
  let best = 0;
  for (let r = OC_PW_LO; r <= OC_PW_HI; r++){
    const f = due === 40 && r === 52 ? fits[r] - OC_PW_OCTAVE : fits[r];
    if (f > best && !(due === 47 && r === 40)) best = f;
  }
  return fits[due] >= OC_MIN_FIT && best - fits[due] <= OC_TIE;
}
