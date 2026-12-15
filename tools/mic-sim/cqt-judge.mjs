/* A WHOLE-CHORD judge for Power Chord Switch (2026-12-14, work order "CQT bake-off"). MEASUREMENT ONLY: nothing on the site uses it.
   candidates.mjs puts its text into the site's code IN MEMORY (rules cqt, cqtAnd, cqtAll), so closed-loop.mjs and replay-takes.mjs can play it
   inside the real ccLoop. Plain JS, no dependencies: the functions between the two JUDGE lines below are injected as they are written, so they
   use nothing from outside themselves.

     node tools/mic-sim/cqt-judge.mjs --self-test            made-up chords through the site's mic chain: what the judge says, and the cost
     node tools/mic-sim/cqt-judge.mjs --bench <audio folder> [--rules=cqt,cqtAnd,cqtAll] [--json=<file>]
                                                             the anonymized takes (takes-in.mjs --keep-anon) replayed from AUDIO through the
                                                             real ccLoop with each rule at today's strum ratios: the judge's cost per strum on
                                                             this machine (median, 90th percentile, worst), the audio it got, its verdicts
                                                             against today's pitch-class vote. Prints take numbers and counts only.

   Why (the 2026-12-06 listening review): today one strum's chord check is a vote over 3 to 7 YIN readings, one pitch each, reduced to pitch
   classes (coach-chords.js ccToneOk); one reading on a note of the new chord passes. A voice has a pitch too, a held chord shares notes with
   the new one, and a wrong fret moves every note by a semitone that one reading may not show. A spectrum shows every partial sounding at
   once, so the question can be "does this strum look like the WHOLE new chord, better than the old chord or any other?"

   WHAT IT HEARS. The same audio coachPitchReadings() reads: the site's processed stream (gain x3, high-pass 70 Hz, low-pass 1500 Hz), from
   70 ms to 340 ms after the onset (COACH_ATTACK_SKIP .. COACH_EVENT_TAIL): 270 ms, built from successive 4096-sample analyser frames the way
   coachReadFrame's catch-up scan walks them (a frame's fresh samples are appended to a 1.5 s history; the glue is in candidates.mjs). A strum
   cut short by the next onset gets the audio up to 10 ms before that onset; under 60 ms of audio, or silence, it says null (cannot tell).

   METHOD (a constant-Q view built from one FFT, not a filter bank):
     1. Decimate to about 12 kHz (a boxcar of 4 samples: the site's 1500 Hz low-pass leaves nothing above), Hann window, zero-pad to 4096
        points: 2.9 Hz bins, which is a semitone at 49 Hz; a 270 ms window resolves about 5 Hz, a semitone at 85 Hz (the low E string).
     2. Spectral PEAKS only (a local maximum, its frequency refined by a parabola through the log magnitudes), so the slopes of a strong
        partial never count as a neighbouring note. Each peak's PROMINENCE is its height over the median magnitude within 4 semitones (the
        local noise floor) less 10 dB, in nepers; a peak not 10 dB over its floor does not count (white noise gives about one such peak
        in a thousand bins). Broadband sound (taps, scrapes, bumps, typing, a room's hiss) has no prominent peaks.
     3. The peaks are pooled into SEMITONE bins, MIDI 36 (65 Hz) to 88 (1319 Hz), each to its nearest semitone: the bin keeps its most
        prominent peak. This is the constant-Q picture: one bin per semitone at every height, so a note's harmonics sit at fixed distances
        (+12, +19, +24, +28, +31, +34, +36 semitones) whatever the note. No tuning shift: one that followed the peaks (tried first, on
        made-up sounds) moved a voice gliding by a semitone onto a chord's series.
     4. TEMPLATES: a power chord is root, fifth, octave (every chord this game plays: chordMidis). Its template marks the first 8 harmonics
        of each of its three notes (weights 1, .9, .8, .7, .6, .5, .4, .35; a partial under 180 Hz at half weight, because a laptop mic hears
        little of a low string's fundamental). A SINGLE NOTE's template marks its own 8 harmonics. The fit is the cosine between the
        semitone bins and a template.
     5. Every one of the 12 power chords is tried, each at every octave whose root lies in MIDI 36..55 (the best octave counts), so the
        new chord is compared with the old chord, with the shape one or two frets off, and with any other chord a sound could resemble.
        Octaves of the same chord are the same chord (the game grades pitch classes, and a thin mic loses the low octave). Every single
        note from MIDI 40 to 71 (82 to 494 Hz: a low string, a voice) is tried too: a power chord is nearly the harmonic series of its own
        root, so what tells a strummed chord from one note (a voice, one string) is the fifth's own partials (+7, +26, +35 semitones).
     6. VERDICT. true: the new chord fits best, at least 0.40, by 0.05 over every other chord and by 0.03 over the best single note. false:
        another chord fits better by 0.05 (a held chord, a wrong fret), one note fits better by 0.03 (a voice, a single string), or
        nothing fits even 0.25 (not pitched at all: noise, a scrape, a tap). null otherwise (the new chord ties with something, or fits
        only weakly), and when there is too little audio.
   The numbers in cqtParams() were set from first principles and checked only on the made-up chords of --self-test, BEFORE any run on the
   virtual rooms or the real takes (CQT-BAKEOFF-REPORT.md says what was run in what order).

   What it does not do: it does not look at how partials move over time (a voice glides, a string does not: a later test), and it does not
   know which chord a classmate is playing. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/* ---- JUDGE (begin): injected into the site's vm as text by candidates.mjs ---- */
function cqtParams(){
  return {
    skipMs: 70, tailMs: 340, cutMs: 10, minMs: 60, minRms: 1e-5,
    rate: 12000, nfft: 4096,
    lo: 36, hi: 88, floorSemis: 4, floorMinBins: 10, promDb: 10,
    harm: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.35], lowHz: 180, lowW: 0.5,
    shape: [0, 7, 12], rootLo: 36, rootHi: 55, noteLo: 40, noteHi: 71,
    fitTrue: 0.40, fitNone: 0.25, margin: 0.05, marginNote: 0.03
  };
}
/* In-place radix-2 FFT of re/im (Float64Array, length a power of 2). */
function cqtFft(re, im){
  const n = re.length, cos = Math.cos, sin = Math.sin, PI = Math.PI;
  for (let i = 1, j = 0; i < n; i++){
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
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
/* One template per root (MIDI), cached: a Float64Array over the semitone bins lo..hi, and its norm. `one`: a single note's harmonics
   (a voice, one string) instead of a power chord's three notes. */
function cqtTemplate(root, one){
  const P = cqtParams(), cache = cqtTemplate.cache || (cqtTemplate.cache = {}), key = (one ? 'n' : 'c') + root;
  if (cache[key]) return cache[key];
  const nb = P.hi - P.lo + 1, T = new Float64Array(nb);
  (one ? [0] : P.shape).forEach(iv => P.harm.forEach((w, h0) => {
    const p = root + iv + 12 * Math.log2(h0 + 1), b = Math.round(p);
    if (b < P.lo || b > P.hi) return;
    const f = 440 * Math.pow(2, (p - 69) / 12), v = w * (f < P.lowHz ? P.lowW : 1);
    if (v > T[b - P.lo]) T[b - P.lo] = v;
  }));
  let s = 0;
  for (let i = 0; i < nb; i++) s += T[i] * T[i];
  return (cache[key] = { T, norm: Math.sqrt(s) });
}
/* The semitone picture of one strum: x = the processed stream's samples (any length), sr its rate. Returns null when there is too little audio
   or only silence; else { bins: prominence per semitone lo..hi, norm, fits: the best power-chord fit per pitch class of the root (0 = C),
   note: the best single-note fit, peaks, ms }. */
function cqtFeatures(x, sr){
  /* Math's functions as locals: a page's globals are cheap, but in the test bench's vm every global lookup goes through the sandbox (6x slower) */
  const P = cqtParams(), sqrt = Math.sqrt, cos = Math.cos, log = Math.log, log2 = Math.log2, pow = Math.pow, PI = Math.PI, fft = cqtFft, tpl = cqtTemplate;
  if (!x || x.length < P.minMs / 1000 * sr) return null;
  let e = 0;
  for (let i = 0; i < x.length; i++) e += x[i] * x[i];
  if (sqrt(e / x.length) < P.minRms) return null;
  const dec = Math.max(1, Math.round(sr / P.rate)), sr2 = sr / dec, m = Math.floor(x.length / dec);
  let N = P.nfft;
  while (N < m) N <<= 1;
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < m; i++){
    let v = 0;
    for (let j = 0; j < dec; j++) v += x[i * dec + j];
    re[i] = v / dec * (0.5 - 0.5 * cos(2 * PI * (i + 0.5) / m));
  }
  fft(re, im);
  const H = N >> 1, mag = new Float64Array(H + 1);
  for (let k = 0; k <= H; k++) mag[k] = sqrt(re[k] * re[k] + im[k] * im[k]) + 1e-12;
  const binOf = p => 440 * pow(2, (p - 69) / 12) * N / sr2;
  /* the local floor per semitone: the median magnitude within floorSemis semitones (at least floorMinBins bins each side) */
  const nb = P.hi - P.lo + 1, floor = new Float64Array(nb), tmp = new Float64Array(H + 1);
  for (let b = P.lo; b <= P.hi; b++){
    const c = binOf(b);
    const a = Math.max(1, Math.floor(Math.min(binOf(b - P.floorSemis), c - P.floorMinBins))), z = Math.min(H, Math.ceil(Math.max(binOf(b + P.floorSemis), c + P.floorMinBins)));
    const n = z - a + 1, s = tmp.subarray(0, n);
    for (let k = 0; k < n; k++) s[k] = mag[a + k];
    s.sort();
    floor[b - P.lo] = n & 1 ? s[n >> 1] : 0.5 * (s[(n >> 1) - 1] + s[n >> 1]);
  }
  /* peaks between half a semitone under lo and half a semitone over hi */
  const peaks = [], thr = P.promDb / 20 * Math.LN10;
  const k0 = Math.max(2, Math.floor(binOf(P.lo - 0.5))), k1 = Math.min(H - 2, Math.ceil(binOf(P.hi + 0.5)));
  for (let k = k0; k <= k1; k++){
    if (!(mag[k] > mag[k - 1] && mag[k] >= mag[k + 1])) continue;
    const al = log(mag[k - 1]), be = log(mag[k]), ga = log(mag[k + 1]), den = al - 2 * be + ga;
    const d = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (al - ga) / den)) : 0, top = be - 0.25 * (al - ga) * d;
    const pitch = 69 + 12 * log2((k + d) * sr2 / N / 440), b = Math.round(pitch);
    if (b < P.lo || b > P.hi) continue;
    const prom = top - log(floor[b - P.lo]) - thr;
    if (prom > 0) peaks.push({ pitch, prom });
  }
  /* each peak to its nearest semitone (no tuning shift: one tried on 2026-12-14 pulled a voice gliding a semitone onto a chord's series) */
  const bins = new Float64Array(nb);
  peaks.forEach(p => { const b = Math.round(p.pitch); if (p.prom > bins[b - P.lo]) bins[b - P.lo] = p.prom; });
  let s2 = 0;
  for (let i = 0; i < nb; i++) s2 += bins[i] * bins[i];
  const norm = sqrt(s2), fits = new Float64Array(12);
  for (let r = P.rootLo; r <= P.rootHi; r++){
    const t = tpl(r);
    let dot = 0;
    for (let i = 0; i < nb; i++) dot += bins[i] * t.T[i];
    const f = norm > 0 ? dot / (norm * t.norm) : 0;
    if (f > fits[r % 12]) fits[r % 12] = f;
  }
  let note = 0;
  for (let r = P.noteLo; r <= P.noteHi && norm > 0; r++){
    const t = tpl(r, true);
    let dot = 0;
    for (let i = 0; i < nb; i++) dot += bins[i] * t.T[i];
    if (dot / (norm * t.norm) > note) note = dot / (norm * t.norm);
  }
  return { bins, norm, fits, note, peaks: peaks.length, ms: x.length / sr * 1000 };
}
/* The verdict for one change: does the strum read as the chord rooted on pitch class newPc (0 = C), coming from the one on oldPc?
   true / false / null (cannot tell), and why. */
function cqtVerdict(F, newPc, oldPc){
  const P = cqtParams();
  if (!F) return { v: null, why: 'audio' };
  const fNew = F.fits[newPc];
  let best = -1, other = 0;
  for (let c = 0; c < 12; c++){ if (best < 0 || F.fits[c] > F.fits[best]) best = c; if (c !== newPc && F.fits[c] > other) other = F.fits[c]; }
  if (Math.max(F.fits[best], F.note) < P.fitNone) return { v: false, why: 'none' };
  if (fNew >= P.fitTrue && fNew - other >= P.margin && fNew - F.note >= P.marginNote) return { v: true, why: 'new' };
  if (other - fNew >= P.margin) return { v: false, why: best === oldPc ? 'old' : 'other' };
  if (F.note - fNew >= P.marginNote) return { v: false, why: 'note' };
  return { v: null, why: 'close' };
}
/* ---- JUDGE (end) ---- */

/* The judge's functions as source text, for candidates.mjs to put into the site's code. */
export const JUDGE_SRC = [cqtParams, cqtFft, cqtTemplate, cqtFeatures, cqtVerdict].map(f => f.toString()).join('\n');
export { cqtParams, cqtFeatures, cqtVerdict };

/* ---- the command line ---- */
const HERE = dirname(fileURLToPath(import.meta.url));
const pct = (a, q) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const r2 = v => v == null ? '-' : v.toFixed(2);

/* Made-up chords: harmonic partials with a string's decay and a little stretch, random phases, through the site's chain (gain, high-pass 70,
   low-pass 1500, Web Audio biquads), with room noise. A design check of the judge, not a measurement of the game. */
async function selfTest(){
  const { biquad, rng, gauss } = await import('./student.mjs');
  const SRT = 48000, r = rng(7);
  const note = (out, midi, amp, opt) => {
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    for (let h = 1; h <= 12; h++){
      const f = f0 * h * Math.sqrt(1 + 0.0002 * h * h), a = amp * Math.pow(opt.bright, h - 1) / Math.sqrt(h) * (f < opt.micLowHz ? f / opt.micLowHz : 1), ph = 2 * Math.PI * r(), dec = 1.2 + 0.4 * h;
      if (f > 5000) break;
      for (let i = 0; i < out.length; i++) out[i] += a * Math.exp(-dec * i / SRT) * Math.sin(2 * Math.PI * f * i / SRT + ph);
    }
  };
  const voice = (out, f0, amp) => {
    const f1 = 500 + 300 * r();
    for (let h = 1; h * f0 < 3000; h++){ const d = (h * f0 - f1) / 250, a = amp * (0.25 / h + Math.exp(-d * d)), ph = 2 * Math.PI * r(); for (let i = 0; i < out.length; i++) out[i] += a * Math.sin(2 * Math.PI * h * f0 * (1 + 0.03 * i / out.length) * i / SRT + ph); }
  };
  const chain = x => { const hp = biquad('highpass', 70, 0.7, SRT), lp = biquad('lowpass', 1500, 0.7, SRT), y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = lp(hp(x[i] * 3)); return y; };
  const make = (parts, opt) => {
    const n = Math.round((opt.ms || 270) / 1000 * SRT), out = new Float64Array(n);
    parts.forEach(p => p.voice ? voice(out, p.voice, p.amp) : p.midis.forEach(m => note(out, m + (p.detune || 0), p.amp, opt)));
    for (let i = 0; i < n; i++) out[i] += (opt.noise || 0) * gauss(r);
    return chain(out);
  };
  const ROOTS = { E5: 40, F5: 41, G5: 43, A5: 45, B5: 47, C5: 48, D5: 50 }, names = Object.keys(ROOTS);
  const pw = n => [ROOTS[n], ROOTS[n] + 7, ROOTS[n] + 12];
  const MIC = { good: { bright: 0.8, micLowHz: 60 }, thin: { bright: 0.8, micLowHz: 220 }, dark: { bright: 0.55, micLowHz: 120 } };
  const cases = [];
  const want = (label, expect, x, nw, old) => { const t0 = performance.now(), F = cqtFeatures(x, SRT), v = cqtVerdict(F, ROOTS[nw] % 12, ROOTS[old] % 12), ms = performance.now() - t0; cases.push({ label, expect, got: v.v, why: v.why, ms, fit: F ? F.fits[ROOTS[nw] % 12] : null }); };
  for (const mic of Object.keys(MIC)) for (const noise of [0.0005, 0.004]) for (let i = 0; i < names.length; i++){
    const nw = names[i], old = names[(i + 1) % names.length], o = Object.assign({ noise }, MIC[mic]);
    want(`right chord ${nw} (${mic} mic, noise ${noise})`, true, make([{ midis: pw(nw), amp: 0.04 }], o), nw, old);
    want(`held ${old} into ${nw} (${mic}, ${noise})`, false, make([{ midis: pw(old), amp: 0.04 }], o), nw, old);
    want(`one fret high on ${nw} (${mic}, ${noise})`, false, make([{ midis: pw(nw).map(m => m + 1), amp: 0.04 }], o), nw, old);
    want(`right chord ${nw}, 30 cents flat (${mic}, ${noise})`, true, make([{ midis: pw(nw), amp: 0.04, detune: -0.3 }], o), nw, old);
  }
  for (let i = 0; i < names.length; i++){
    const nw = names[i], old = names[(i + 3) % names.length];
    want(`noise only (${nw})`, false, make([], { noise: 0.01 }), nw, old);
    want(`the root string alone (${nw})`, false, make([{ midis: [ROOTS[nw]], amp: 0.05 }], { noise: 0.001, bright: 0.8, micLowHz: 60 }), nw, old);
    want(`a voice on the root, octave up (${nw})`, false, make([{ voice: 440 * Math.pow(2, (ROOTS[nw] + 12 - 69) / 12), amp: 0.03 }], { noise: 0.001 }), nw, old);
    want(`a voice off the chord (${nw})`, false, make([{ voice: 440 * Math.pow(2, (ROOTS[nw] + 18 + 5 - 69) / 12), amp: 0.03 }], { noise: 0.001 }), nw, old);
    want(`silence (${nw})`, null, new Float32Array(Math.round(0.27 * SRT)), nw, old);
    want(`40 ms of audio (${nw})`, null, make([{ midis: pw(nw), amp: 0.04 }], { noise: 0.001, ms: 40, bright: 0.8, micLowHz: 60 }), nw, old);
    want(`100 ms, right chord (${nw})`, true, make([{ midis: pw(nw), amp: 0.04 }], { noise: 0.001, ms: 100, bright: 0.8, micLowHz: 60 }), nw, old);
  }
  const groups = {};
  cases.forEach(c => { const g = c.label.replace(/ [A-G]5\b.*| \(.*$/, '').replace(/ into$/, ''); (groups[g] = groups[g] || { n: 0, ok: 0, got: {} }).n++; if (c.got === c.expect) groups[g].ok++; groups[g].got[String(c.got)] = (groups[g].got[String(c.got)] || 0) + 1; });
  console.log('cqt-judge self-test: made-up chords through the site\'s mic chain (gain x3, high-pass 70, low-pass 1500), 48 kHz, 270 ms unless said');
  Object.entries(groups).forEach(([g, s]) => console.log(`  ${g.padEnd(30)} ${String(s.ok).padStart(3)} of ${String(s.n).padEnd(3)} as expected   (true ${s.got.true || 0}, false ${s.got.false || 0}, null ${s.got.null || 0})`));
  const ms = cases.filter(c => c.got !== null || c.label.startsWith('100')).map(c => c.ms);
  console.log(`  cost: median ${r2(pct(ms, 0.5))} ms, worst ${r2(Math.max(...ms))} ms per strum on this machine (one call; the first call also builds the templates)`);
  const bad = cases.filter(c => c.got !== c.expect);
  if (bad.length) console.log('  not as expected:\n' + bad.map(c => `    ${c.label}: ${c.got} (${c.why}, fit ${r2(c.fit)})`).join('\n'));
  return bad.length;
}

/* The real takes from audio, through the real ccLoop with each judge rule: cost and verdicts, read from the site's own stats (candidates.mjs
   keeps them in the vm as __cqtStats). */
async function bench(folder, rules, jsonOut){
  const RT = await import('./replay-takes.mjs');
  const NOW = RT.todayRatios();
  const t0 = Date.now(), a = RT.loadAudio(folder);
  console.log(`cqt-judge bench: ${a.takes.length} Power Chord Switch takes of ${a.total} in the folder, from AUDIO, at today's strum ratios ${NOW.join(' / ')} · rules ${rules.join(', ')}`);
  const out = {};
  for (const rule of rules){
    a.takes.forEach(tk => { tk.res = {}; const site = RT.siteFor(rule, NOW, false, null, RT.capOf(tk)); tk.res[rule] = RT.replayTake(site, tk.d, tk.proc, tk.srcRate, tk.mapMs); });
    const sites = [...new Set(a.takes.map(tk => RT.capOf(tk)))].map(cap => RT.siteFor(rule, NOW, false, null, cap));
    const S = sites.map(s => JSON.parse(s.run('JSON.stringify(globalThis.__cqtStats || null)'))).filter(Boolean);
    const all = S.flatMap(s => s.calls), ms = all.filter(c => c.ms != null).map(c => c.ms), len = all.map(c => c.len);
    const tally = {}, cross = {};
    all.forEach(c => { tally[c.why] = (tally[c.why] || 0) + 1; const k = `${c.n >= 3 ? '3+' : c.n} readings, vote ${c.vote}, judge ${c.v}`; cross[k] = (cross[k] || 0) + 1; });
    console.log(`\n== ${rule}: ${all.length} judge calls (one per strum and change it was checked for), ${S.reduce((k, s) => k + s.strums, 0)} strums analysed`);
    console.log(`   cost per strum (the spectrum; the per-change verdicts after it are a few microseconds): median ${r2(pct(ms, 0.5))} ms, 90th percentile ${r2(pct(ms, 0.9))} ms, worst ${r2(ms.length ? Math.max(...ms) : null)} ms`);
    console.log(`   audio per strum: median ${r2(pct(len, 0.5))} ms, 10th percentile ${r2(pct(len, 0.1))} ms (70..340 ms after the onset, cut 10 ms before the next onset)`);
    console.log(`   verdicts: ${Object.entries(tally).sort().map(([k, v]) => k + ' ' + v).join(', ')}  (new = the new chord fits best; old / other = the old chord or another fits better; none = nothing chord-like; close = a tie; audio = too little audio)`);
    console.log('   against the vote (today\'s ccToneOk, rule A included):\n' + Object.entries(cross).sort().map(([k, v]) => `     ${k.padEnd(44)} ${v}`).join('\n'));
    out[rule] = { calls: all.length, strums: S.reduce((k, s) => k + s.strums, 0), msMedian: pct(ms, 0.5), ms90: pct(ms, 0.9), msMax: ms.length ? Math.max(...ms) : null, lenMedian: pct(len, 0.5), len10: pct(len, 0.1), tally, cross };
  }
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(out, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]){
  const args = process.argv.slice(2);
  const opt = (k, d) => { const x = args.find(a => a.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : d; };
  if (args.includes('--self-test')) process.exit(await selfTest() ? 1 : 0);
  else if (args.includes('--bench')){
    const folder = args.find(a => !a.startsWith('--'));
    if (!folder){ console.error('cqt-judge: --bench needs the anonymized audio folder (takes-in.mjs --keep-anon)'); process.exit(2); }
    /* Not awaited here: replay-takes.mjs imports candidates.mjs, which imports this file; a top-level await would hold this module
       unfinished while that import waits for it. */
    bench(folder, opt('rules', 'cqt,cqtAnd').split(','), opt('json', null)).catch(e => { console.error(e); process.exit(1); });
  } else { console.error('usage: node tools/mic-sim/cqt-judge.mjs --self-test | --bench <audio folder> [--rules=cqt,cqtAnd] [--json=<file>]'); process.exit(2); }
}
