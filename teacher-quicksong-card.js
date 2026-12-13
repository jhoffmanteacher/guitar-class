/* ── Quick song: the AUTO PRACTICE CARD's engine (stage A, 2026-12-11) ────────────────────────────────────────────────
   Jonathan, 2026-12-11: one page (Quick song) where a "Practice card" switch makes the full built-song card by itself
   (bars, beat grid, sections, Full / Power chords), stopping to ask him only when it truly cannot decide. The Song
   builder (teacher-sb-*.js) makes that card in 7 steps, with his taps and his hands on the grid; this file makes the
   SAME draft from what the Quick song page already has: the levelled recording, its 12-note features
   (teacher-quicksong-listen.js, tqlFeatures) and the chart he pasted. Stage B (later) puts it on the page; nothing here
   touches the DOM, the database or a clock, so tools/quick-song-card-report.mjs and tools/quick-song-card-sim.mjs run
   this file as it is in a Node vm, beside teacher-sb-dsp.js, teacher-sb-chart.js and teacher-quicksong-listen.js
   (whose functions it calls, and whose behaviour it never changes).

   1. THE BEAT (tqcBeat; the builder's Beat step without taps).
        a. THE PULSE. The onset envelope (sbOnsetEnv) less its local mean (±0.25 s) is autocorrelated (tqcAcf, by FFT,
           lags to 8 s). The pulse is the strongest peak between TQC_PULSE_LO and TQC_PULSE_HI BPM.
        b. THE METER. r(k) is the autocorrelation at k pulses (the highest point within ±3%). A bar of THREE pulses
           shows as r(3) standing over r(2) and r(4) (`triple`, at the pulse, or at two pulses when the pulse found is
           half the one the bar groups); over TQC_TRIPLE it is triple. A triple pulse whose six-pulse repeat stands
           over its three-pulse one (`six` over TQC_SIX: the bar's two halves differ) is 6/8, counted in two big beats
           of three pulses (the builder's 6/8, SB_METER); else 3/4 on the pulse, unless HALF the pulse shows its own
           bar of three (`half`: the pulse found was two eighths of a 6/8 bar; its big beat is then three halves).
           Not triple: 4/4. A `triple` above TQC_TRIPLE_ASK but not over TQC_TRIPLE, or a `six` within TQC_ASK_SIX of
           TQC_SIX, leaves the meter open ('meter', as new-playalong's rule asks when both 3/4 and 6/8 fit); the
           chart then votes (tqcMeterVote, in 3) and the question goes only when the chart cannot settle it either.
           Measured on the site's tracks: `triple` on every 4/4 band record -0.07 to -0.01, Luna (6/8, a slow free
           intro) -0.01 to 0.03 (the vote says 6/8), the triple ones 0.13 to 0.63; `six` on the 3/4 ones 0.01 at
           most, on House of the Rising Sun 0.14 and 0.19.
        c. THE TEMPO OCTAVE (4/4 only: 3/4 counts the pulse, 6/8 three pulses). The counted beat is the pulse or two
           pulses: the one inside the class's tempos (TQC_BAND_LO to TQC_BAND_HI); when both are, 'tap' is asked
           (eight taps settle it) and the one nearer TQC_CENTRE is the default.
        d. THE GRID: the builder's own sbAutoGrid with that tempo and meter (and his taps, when he answered with
           them): the beat followed through the song (sbTrack), bar 1 on the first loud PULSE, the end pin. Which
           pulse is "1" is the chart's to say (2).
      → { bpm, meter, beat, conf, ask, why, pulse, triple, six, half, hTriple, fit (his taps' fit) }
   2. THE BARS (tqcBars; the builder's Chart step without hands on the grid).
        a. THE ORDER: sbChartRead(text, meter) reads the chart into sections (each chord one bar; "x2" and a repeated
           section copied out); its chords in order are the tokens, the same chord in a row one stretch (a run).
        b. THE BEATS: every counted beat of the grid over the whole file; each beat's 12-note vector is the mean of the
           0.25 s steps it covers (tqlNormRows, weighted by overlap).
        c. PLACEMENT: dynamic programming over the beats (tqcPlaceBeats): silence before the first run and after the
           last, every run at least one beat, the order never changed; a run's beats score its chord's template
           (tqlTemplate, the bass note included) less TQC_FLOOR (a beat that fits no chord, a quiet intro's ticks,
           is silence, not the first chord); a change scores TQC_ON_BAR on a bar line, TQC_ON_HALF on the
           middle beat of a 4/4 bar or the second big beat of a 6/8 one, TQC_OFF_BEAT anywhere else (chords change
           on bar lines far more often than not). The placement is tried with bar 1 on every PULSE of the first bar
           (bpb x sub tries: which pulse is the beat and which beat is "1"), and the best is kept: the chart's
           chord changes, not the loudness, put bar 1 where it is.
           WHAT IT LISTENS TO: tqlPlace's 12-note vectors fold four octaves (C2 to B5) into one; the template weighs
           the chord's root once more as its bass note. With TQC_BASS above 0 a second vector, the BASS alone
           (tqcBassFeat: E1 to D#3, read from the mono samples), scores each chord's root (or its slash note) too:
           the house rule reads chord changes from the bass (Ain't No Sunshine, 2026-12-10). Measured on the site's
           tracks (bars wholly right, tools/quick-song-card-report.mjs): 0 → 82.5%, 0.3 → 83.1%, 0.5 → 78.4% (more
           and the bass alone outvotes the chord).
        d. THE BARS: bar 1 is moved to the bar the first chord starts in (from its first beat over TQC_EDGE of the
           run's median beat; an intro before the first loud beat is kept), the next bar when that beat is in the
           bar's second half (a pickup) or the bar starts before the file (more than SB_DRIFT_MS before: a hair
           before, bar 1 starts at 0); the last bar is the one the last chord
           ends in, never one that ends after the file. A bar's beats become the split from SB_SPLITS whose parts
           (each its most-heard chord) agree with the most beats ('G', 'G:2 C:2', 'G:3 C:1'; tqcBarString). The
           chart's sections and lyric lines keep their order; each starts on the bar line nearest where its first
           chord was placed (a stretch of one chord shared by several of the chart's tokens is shared evenly).
        e. TRUST (conf, why): tqlPlace's own confidence on the same tokens (ORDER x FIT, 0..1; under TQL_MIN_CONF the
           chart does not fit the recording); the share of changes the placement put off a bar line; the bars the card
           covers against the bars that fit in the recording; the chart's own shorthand (tqlSkips: a part left
           out); and a chord line the builder's reader cannot read (refused, or taken as words: dim, aug, °…). Any
           of these past its line → ask 'chart' with the reason.
      → { chart (the draft's chart), beat (bar 1 and the pins moved), bars, conf, ask, why, ... }
   3. THE DRAFT (tqcDraft): { title, artist, audio, beat, chart, level, step, auto } in the builder's draft shape
      (teacher-sb-core.js): sbSongOf(d) makes its song and sbSongWhy(d, id) has no reason left. The level is Full and
      Power with the switch when every chord has both shapes (sbShapeOf), else Full; it opens on the class setting (level start 'full':
      Songs open on, Full chords unless the console says Power); the whole song. Chords the class has not been taught are kept (chart.kept: the card shows their diagram), never asked.
      THE METER VOTE (tqcMeterVote): when the onsets left the meter open, the chart is placed in 4/4, 3/4 and 6/8
      and the meter whose chord changes land on its bar lines wins (the chart's chord changes are bar lines far
      more often than the onsets' accents say).
      PINS (tqcTrackPins): every bar where the music is (sbFindBar on the beat track) that the straight lines between
      pins would miss by more than TQC_PIN_MS gets a pin, then the drift check's own windows (sbDrift, three rounds,
      as the teacher clicks "Pin bar N to the music"); the chart's last bars are dropped while they end past the
      file. Over SB_PINS_MAX pins NEEDED (sbPinsNeeded: a band played without a click) the builder's own "does not
      fit" warning stands (the card is pinned anyway) and `why` says so; `fits` is false.
   MEASURED: tools/quick-song-card-report.mjs (the public tracks, ffmpeg). PROVED on generated sound:
   tools/quick-song-card-sim.mjs (checks.mjs 1en runs it and pins its count). Console text is English only; no
   student sees anything from this file. */
const TQC_ACF_SEC = 8;                 // the longest lag the autocorrelation keeps (s)
const TQC_PULSE_LO = 80, TQC_PULSE_HI = 250;   // where the pulse is looked for (BPM)
/* 4/4: the tempos a class counts, from the site's own records (SNIPPET_TRACKS): 59 (Let It Be's slow file) to 179
   (Bad Moon Rising), less a margin below. When the pulse and half of it both fall inside, the onsets cannot tell them
   apart (their r differ by 0.01 to 0.04 on every band record), so 'tap' is asked and the one nearer TQC_CENTRE (in
   octaves) is the default: a pulse over TQC_CENTRE x 1.414 (133) is halved. 94 sits halfway, in octaves, between the
   pulses the site counts ON (Sweet Child 125, Seven Nation Army 124) and the ones it counts at HALF (Let It Be 141,
   the cure 142). */
const TQC_BAND_LO = 55, TQC_BAND_HI = 180, TQC_CENTRE = 94;
const TQC_TRIPLE = 0.1;                // r(3) over max(r(2), r(4)) by this: a bar of three pulses
const TQC_TRIPLE_ASK = 0;              // above this but not over TQC_TRIPLE: 'meter' (counted in 4 until he says)
const TQC_SIX = 0.075;                 // a triple pulse whose r(6) stands this far over r(3): 6/8 (3/4 tracks 0.01 at most, 6/8 0.14 at least)
const TQC_EIGHTH_HI = 320;             // a 6/8 eighth this fast at most (BPM): the half-pulse test below
const TQC_ASK_SIX = 0.04;              // within this of TQC_SIX → 'meter' (3/4 and 6/8 both fit)
const TQC_ON_BAR = 0.6, TQC_ON_HALF = 0.15, TQC_OFF_BEAT = -0.25;   // what a chord change scores where it falls
const TQC_FLOOR = 0.25;                // a beat counts as the song only where its chord scores over this (else: the
                                       // silence before or after; a quiet intro of ticks is not bar 1)
const TQC_EDGE = 0.5;                  // the song's first and last beats: the run's own beats score at least this share
                                       // of its median beat
const TQC_VOTE = 0.2, TQC_VOTE_PER = 1.3;   // the chart's vote on the meter: see tqcMeterVote
const TQC_BASS = 0.3;                  // the bass vector's weight beside the 12-note one (measured: 0.3 best of 0, 0.3, 0.5)
const TQC_MIN_OFF = 0.25;              // over this share of the changes off a bar line → 'chart'
const TQC_COVER = 0.7;                 // the card's bars under this share of the recording's → 'chart'
const TQC_PIN_MS = 20;                 // a bar the pins' straight lines miss by more than this gets its own pin
const TQC_PINS_CAP = 64;               // pins at most (a beat map: sbBarTimes)

/* ── The autocorrelation of the onsets: { r (r[0] = 1), fps } ── */
function tqcAcf(E, maxSec){
  const env = E.env, n = env.length, fps = E.fps;
  const w = Math.max(1, Math.round(fps * 0.25)), cs = new Float64Array(n + 1);
  for(let i = 0; i < n; i++) cs[i + 1] = cs[i] + env[i];
  let N = 1; while(N < 2 * n) N <<= 1;
  const re = new Float64Array(N), im = new Float64Array(N);
  for(let i = 0; i < n; i++){ const a = Math.max(0, i - w), b = Math.min(n, i + w + 1); re[i] = Math.max(0, env[i] - (cs[b] - cs[a]) / (b - a)); }
  sbFft(re, im);
  for(let i = 0; i < N; i++){ re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
  /* the power spectrum is real and even: its forward transform is N times the autocorrelation */
  sbFft(re, im);
  const L = Math.max(2, Math.min(n - 1, Math.round((maxSec || TQC_ACF_SEC) * fps))), r = new Float64Array(L);
  for(let l = 0; l < L; l++) r[l] = re[l] / Math.max(1, n - l);
  const r0 = r[0] > 0 ? r[0] : 1;
  for(let l = 0; l < L; l++) r[l] /= r0;
  return { r, fps };
}
/* r at a lag in seconds (straight lines between frames); 0 past the end. */
function tqcAcfAt(A, sec){
  const x = sec * A.fps, i = Math.floor(x), a = x - i;
  return i >= 0 && i + 1 < A.r.length ? A.r[i] * (1 - a) + A.r[i + 1] * a : 0;
}
/* The highest r within ±tol (a share) of a lag. */
function tqcAcfPeak(A, sec, tol){
  const t = tol == null ? 0.03 : tol, a = Math.max(1, Math.floor(sec * (1 - t) * A.fps)), b = Math.ceil(sec * (1 + t) * A.fps);
  let m = 0;
  for(let i = a; i <= b && i < A.r.length; i++) if(A.r[i] > m) m = A.r[i];
  return m;
}
/* The pulse: the lag of the strongest local peak between lo and hi BPM, refined by a parabola. Seconds. */
function tqcPulse(A, lo, hi){
  const a = Math.max(2, Math.floor(60 / hi * A.fps)), b = Math.min(A.r.length - 2, Math.ceil(60 / lo * A.fps));
  let best = -1, bi = 0;
  for(let i = a; i <= b; i++) if(A.r[i] > A.r[i - 1] && A.r[i] >= A.r[i + 1] && A.r[i] > best){ best = A.r[i]; bi = i; }
  if(!bi) return 0;
  const p = A.r[bi - 1], q = A.r[bi], s = A.r[bi + 1], den = p - 2 * q + s;
  return (bi + (den < 0 ? 0.5 * (p - s) / den : 0)) / A.fps;
}
/* ── 1. The beat, with no taps ── */
function tqcBeat(E, mono, fs, durationSec, opts){
  const o = opts || {}, why = [];
  const A = tqcAcf(E, TQC_ACF_SEC);
  let P0 = tqcPulse(A, TQC_PULSE_LO, TQC_PULSE_HI);
  if(!(P0 > 0)) return { bpm: 0, meter: '4/4', beat: null, conf: 0, ask: 'tap', why: ['no steady beat could be heard'], pulse: 0, triple: 0, six: 0 };
  /* the meter's evidence at the pulse, and at two pulses when that is still a pulse (the pulse found may be half of
     the one the bar groups) */
  const ev = P => { const g = k => tqcAcfPeak(A, k * P); return { P, triple: g(3) - Math.max(g(2), g(4)), six: g(6) - g(3) }; };
  let m = ev(P0);
  if(m.triple <= TQC_TRIPLE_ASK && 60 / (2 * P0) >= TQC_BAND_LO){ const m2 = ev(2 * P0); if(m2.triple > TQC_TRIPLE_ASK && m2.triple > m.triple){ m = m2; P0 = m2.P; } }
  const { triple, six } = m;
  /* half the pulse, as a 6/8 eighth: a pulse found at TWO eighths of a 6/8 bar has its bar of three, but the big
     beats are three eighths, not two. `half`: the half pulse's own three-pulse repeat is over TQC_TRIPLE (6/8, not
     3/4); `lean`: over TQC_TRIPLE_ASK (with the meter 6/8 given, the big beat is three of those) */
  const h = 60 / (P0 / 2) <= TQC_EIGHTH_HI ? ev(P0 / 2) : null, hTriple = h ? h.triple : null;
  const half = !!h && h.triple > TQC_TRIPLE, lean = !!h && h.triple > TQC_TRIPLE_ASK;
  let meter, P, ask = null, conf = 1, alt = null;
  if(o.meter) meter = o.meter;
  else if(triple > TQC_TRIPLE) meter = half || six > TQC_SIX ? '6/8' : '3/4';
  else meter = '4/4';
  if(!o.meter){
    if(meter === '4/4' && triple > TQC_TRIPLE_ASK){ ask = 'meter'; why.push('the beats may group in threes (3/4 or 6/8), but only just'); }
    else if(meter !== '4/4' && !half && Math.abs(six - TQC_SIX) < TQC_ASK_SIX){ ask = 'meter'; why.push('3/4 and 6/8 both fit'); }
  }
  if(meter === '6/8') P = (lean ? 1.5 : 3) * P0;
  else if(meter === '3/4') P = P0;
  else {
    const t1 = 60 / P0, t2 = t1 / 2, in1 = t1 >= TQC_BAND_LO && t1 <= TQC_BAND_HI, in2 = t2 >= TQC_BAND_LO && t2 <= TQC_BAND_HI;
    P = in2 && (!in1 || t1 > TQC_CENTRE * Math.SQRT2) ? 2 * P0 : P0;
    if(in1 && in2){
      alt = t1; conf = 0.5;
      if(!ask){ ask = 'tap'; why.push(`${Math.round(t2)} or ${Math.round(t1)} beats a minute: both fit`); }
    }
  }
  /* his answer: taps (the builder's tap fit: the tempo, and which pulse is the beat), else a tempo he typed */
  const fit = o.taps ? sbTapFit(o.taps) : null;
  if(fit){ P = 60 / fit.bpm; conf = 1; }
  else if(o.bpm){ P = 60 / o.bpm; conf = 1; }
  if((fit || o.bpm) && ask === 'tap'){ ask = null; why.length = 0; }
  const bpm0 = 60 / P;
  if(!(bpm0 >= 30 && bpm0 <= 260)) return { bpm: bpm0, meter, beat: null, conf: 0, ask: 'tap', why: [`${Math.round(bpm0)} beats a minute is outside what a card takes (30 to 260)`], pulse: P0, triple, six };
  const gr = sbAutoGrid(E, mono, fs, durationSec, meter, bpm0, fit ? o.taps : null);
  return { bpm: gr.beat.bpm, meter, beat: gr.beat, conf, ask, why, pulse: P0, triple, six, half, hTriple, q: gr.q, alt, track: E.track, fit };
}
/* Pins where the music puts the bars (the builder's "Pin bar N to the music", done for every bar the straight lines
   would miss by more than TQC_PIN_MS): each bar where sbFindBar finds it (the followed bar lined up with the onsets,
   ±30 ms), the followed bar where it is not sure and for the last two bars (sbFindBar looks two bars past them); then pinned one at a time on the bar furthest from the lines so far,
   bar 1 and the last bar to start, as sbPinsNeeded counts them (its 30 ms less a margin: the pins themselves sit a few
   ms off). */
function tqcTrackPins(E, beat, durationSec){
  if(!E.track || !E.track.at.length) return beat;
  const last = sbBarsIn(beat, durationSec);
  if(last < 6) return beat;
  const fb = sbFollowedBars(E, beat, last), tb = fb.map((t, n) => { if(n + 2 >= last) return t; const f = sbFindBar(E, beat, n + 1); return f.sure ? f.t : t; });
  tb[0] = beat.anchor;
  const pins = [0, tb.length - 1];
  const at = n => { let i = 0; while(i < pins.length - 2 && n > pins[i + 1]) i++; const a = pins[i], b = pins[i + 1]; return tb[a] + (n - a) * (tb[b] - tb[a]) / (b - a); };
  while(pins.length < TQC_PINS_CAP){
    let w = -1, wv = TQC_PIN_MS / 1000;
    for(let n = 0; n < tb.length; n++){ const e = Math.abs(tb[n] - at(n)); if(e > wv){ wv = e; w = n; } }
    if(w < 0) break;
    pins.push(w); pins.sort((x, y) => x - y);
  }
  const out = pins.filter(n => n > 0).map(n => ({ bar: n + 1, t: Math.round(tb[n] * 10000) / 10000 }));
  const nb = Object.assign({}, beat, { pins: out });
  nb.bpm = Math.round(sbPinBpm(nb) * 10000) / 10000;
  return nb;
}

/* ── 2. The bars ── */
/* Every counted beat of a grid from the start of the file to its end: [{ t, bar, k }] (k: the beat's place in its bar,
   0 = the bar line). With a beat track (E.track) the beats are FOLLOWED from bar 1 (sbTrackBeatFrom), the bars before
   it counted back on the track too; without one, the grid's own bars (sbBarTime). */
function tqcBeatsOf(beat, durationSec, track){
  const bpb = (SB_METER[beat.meter] || SB_METER['4/4']).bpb, out = [];
  if(track && track.at && track.at.length){
    let j = 0;
    while(j > -20000 && sbTrackBeatFrom(track, beat.anchor, j - 1) >= 0) j--;
    for(; j < 40000; j++){
      const t = sbTrackBeatFrom(track, beat.anchor, j);
      if(t >= durationSec) break;
      if(t >= 0) out.push({ t, bar: Math.floor(j / bpb) + 1, k: ((j % bpb) + bpb) % bpb });
    }
    return out;
  }
  let b0 = 1;
  while(b0 > -2000 && sbBarTime(beat, b0) > 0) b0--;
  for(let bar = b0; bar < 4000; bar++){
    const s = sbBarTime(beat, bar), e = sbBarTime(beat, bar + 1);
    if(s > durationSec) break;
    for(let k = 0; k < bpb; k++){ const t = s + (e - s) * k / bpb; if(t >= 0 && t < durationSec) out.push({ t, bar, k }); }
  }
  return out;
}
/* A bar line's time: bar n of the grid, followed on the track when there is one. */
function tqcLineAt(beat, n, track){
  const bpb = (SB_METER[beat.meter] || SB_METER['4/4']).bpb;
  return track && track.at && track.at.length ? sbTrackBeatFrom(track, beat.anchor, (n - 1) * bpb) : sbBarTime(beat, n);
}
/* Each beat's mean 12-note vector over the 0.25 s steps it covers (Xn: tqlNormRows), weighted by overlap. */
function tqcBeatVecs(Xn, N, step, beats, endT){
  const out = new Float64Array(beats.length * 12);
  for(let b = 0; b < beats.length; b++){
    const a = beats[b].t, e = b + 1 < beats.length ? beats[b + 1].t : endT;
    let wsum = 0;
    for(let q = Math.max(0, Math.floor(a / step)); q < N && q * step < e; q++){
      const w = Math.min(e, (q + 1) * step) - Math.max(a, q * step);
      if(!(w > 0)) continue;
      wsum += w;
      for(let i = 0; i < 12; i++) out[b * 12 + i] += w * Xn[q * 12 + i];
    }
    if(wsum > 0) for(let i = 0; i < 12; i++) out[b * 12 + i] /= wsum;
  }
  return out;
}
/* What a chord change scores at a beat's place in its bar. */
function tqcChangeScore(meter, k){
  if(k === 0) return TQC_ON_BAR;
  if((meter === '4/4' && k === 2) || (meter === '6/8' && k === 1)) return TQC_ON_HALF;
  return TQC_OFF_BEAT;
}
/* The best placement of the runs (rows of S, one per run: each beat's score) over the beats: silence before and after,
   each run at least one beat, the order kept, a change scoring chg[b] at beat b. { score, starts, ends } or null. */
function tqcPlaceBeats(S, B, chg){
  const K = S.length, NEG = -1e18;
  if(!K || B < K) return null;
  /* states: 0 before, 1..K the runs, K+1 after */
  let D = new Float64Array(K + 2).fill(NEG), D2 = new Float64Array(K + 2);
  const from = new Uint8Array((K + 2) * B);
  D[0] = 0; D[1] = S[0][0] + chg[0];
  for(let b = 1; b < B; b++){
    D2[0] = D[0];
    for(let i = 1; i <= K; i++){
      const stay = D[i], come = D[i - 1] + chg[b];
      if(stay >= come){ D2[i] = stay + S[i - 1][b]; from[i * B + b] = 0; } else { D2[i] = come + S[i - 1][b]; from[i * B + b] = 1; }
    }
    if(D[K + 1] >= D[K]){ D2[K + 1] = D[K + 1]; from[(K + 1) * B + b] = 0; } else { D2[K + 1] = D[K]; from[(K + 1) * B + b] = 1; }
    const t = D; D = D2; D2 = t;
  }
  let s = D[K + 1] >= D[K] ? K + 1 : K;
  const score = D[s];
  if(!(score > NEG / 2)) return null;
  const starts = new Int32Array(K).fill(-1), ends = new Int32Array(K).fill(-1);
  for(let b = B - 1; b >= 0; b--){
    if(s >= 1 && s <= K){ starts[s - 1] = b; if(ends[s - 1] < 0) ends[s - 1] = b + 1; }
    if(b === 0) break;
    if(from[s * B + b]) s--;
  }
  if(starts.some(x => x < 0)) return null;
  return { score, starts, ends };
}
/* The chart's tokens in order: [{ name, sec (section index), rb (the read's bar index in its section) }]; rests left
   out (they sound like nothing the order can place). */
function tqcTokens(sections, meter){
  const out = [];
  sections.forEach((s, si) => s.bars.forEach((bar, rb) => sbBarRead(bar, meter).forEach(p => { if(p.name) out.push({ name: p.name, sec: si, rb }); })));
  return out;
}
/* Beat-level chord lists → one bar string in the meter (SB_SPLITS), or '-' for a bar of rests: of the meter's splits,
   the one whose parts (each its most-heard chord, the earliest on a tie) agree with the most beats; parts with the
   same chord side by side are one. */
function tqcBarString(names, meter){
  const n = names.length, all = (SB_SPLITS[meter] || []).filter(sp => sp.reduce((x, y) => x + y, 0) === n);
  let best = null;
  for(const sp of (all.length ? all : [[n]])){
    let at = 0, hit = 0;
    const parts = [];
    for(const len of sp){
      const cnt = new Map();
      let top = names[at], tc = 0;
      for(let i = at; i < at + len; i++){ const c = (cnt.get(names[i]) || 0) + 1; cnt.set(names[i], c); if(c > tc){ tc = c; top = names[i]; } }
      hit += tc; at += len;
      const l = parts[parts.length - 1];
      if(l && l.name === top) l.beats += len; else parts.push({ name: top, beats: len });
    }
    if(!best || hit > best.hit) best = { hit, parts };
  }
  const parts = best.parts;
  if(parts.length === 1) return parts[0].name || '-';
  return parts.map(p => (p.name || '-') + ':' + p.beats).join(' ');
}
/* The grid moved by j pulses (j/sub beats; as the builder's ½ beat and 1 beat buttons move it): on the beat track
   when there is one (the pins then go: tqcTrackPins sets them again), else the anchor and every pin, each by the pulse
   where it sits. */
function tqcShift(beat, j, sub, track){
  if(track && track.at && track.at.length) return Object.assign({}, beat, { anchor: Math.round(sbTrackBeatFrom(track, beat.anchor, j / sub) * 10000) / 10000, pins: [] });
  if(!j) return Object.assign({}, beat, { pins: (beat.pins || []).slice() });
  const bpb = (SB_METER[beat.meter] || SB_METER['4/4']).bpb, len = bar => (sbBarTime(beat, bar + 1) - sbBarTime(beat, bar)) / bpb / sub;
  const pins = (beat.pins || []).filter(p => p.bar > 1).map(p => ({ bar: p.bar, t: Math.round((p.t + j * len(p.bar)) * 10000) / 10000 }));
  return Object.assign({}, beat, { anchor: Math.round((beat.anchor + j * len(1)) * 10000) / 10000, pins });
}
/* Bar n becomes bar 1 (n < 1: bar 1 earlier by 1 - n bars): the anchor is bar n's line, the pins renumbered. */
function tqcRenumber(beat, n, track){
  if(n === 1) return beat;
  const t = tqcLineAt(beat, n, track);
  const pins = (beat.pins || []).map(p => ({ bar: p.bar - n + 1, t: p.t })).filter(p => p.bar > 1);
  return Object.assign({}, beat, { anchor: Math.round(t * 10000) / 10000, pins });
}
/* A chart's section with no name the builder knows: a name from its header's words. No header (only ever the chords
   before the first one): 'intro' when it has no words and headed parts follow, else 'verse' (a chart with no headers
   at all is one verse). */
const TQC_ALIAS = [[/hook|post[\s-]?chorus/i, 'chorus'], [/rap|spoken|hablado/i, 'verse'], [/tag|vamp|fade/i, 'outro'], [/break(?:down)?|instrumental|turnaround/i, 'interlude'], [/lead|melod/i, 'solo']];
function tqcNameOf(label, intro){
  const l = String(label || '');
  if(!l.trim()) return intro ? 'intro' : 'verse';
  for(const [re, name] of TQC_ALIAS) if(re.test(l)) return name;
  return 'interlude';
}
/* The bars: the chart's order placed on the grid's beats by listening. text: the chart; beat: tqcBeat's; feat:
   tqlFeatures' result; opts: { bass (tqcBassFeat's) or mono and fs (to make it), track (E.track: the beats are
   followed on it) }. */
function tqcBars(text, beat, feat, durationSec, opts){
  const o = opts || {}, why = [];
  const fail = w => ({ chart: null, beat, bars: [], conf: 0, ask: 'chart', why: [w] });
  if(!beat) return fail('no beat to put the bars on');
  const meter = beat.meter, bpb = (SB_METER[meter] || SB_METER['4/4']).bpb, track = o.track && o.track.at && o.track.at.length ? o.track : null;
  const sub = Math.max(1, (track && track.sub) || 1);
  const read = sbChartRead(text, meter);
  if(!read.sections.length) return fail('no chords could be read in the chart');
  const toks = tqcTokens(read.sections, meter);
  if(!toks.length) return fail('the chart has no chords, only rests');
  if(!feat || !(feat.N > 0)) return fail('the recording has no features to listen to');
  const runs = [];
  toks.forEach((t, i) => { const l = runs[runs.length - 1]; if(l && l.name === t.name) l.toks.push(i); else runs.push({ name: t.name, toks: [i] }); });
  const Xn = tqlNormRows(feat), tpl = new Map();
  runs.forEach(r => { if(!tpl.has(r.name)) tpl.set(r.name, tqlTemplate(r.name) || new Float64Array(12)); });
  const bass = TQC_BASS > 0 ? (o.bass || (o.mono ? tqcBassFeat(o.mono, o.fs) : null)) : null;
  /* every pulse of the first bar as bar 1: the best placement */
  let best = null;
  for(let j = 0; j < bpb * sub; j++){
    const bt = tqcShift(beat, j, sub, track), beats = tqcBeatsOf(bt, durationSec, track), B = beats.length;
    if(B < runs.length) continue;
    const V = tqcBeatVecs(Xn, feat.N, feat.step, beats, durationSec), bv = bass ? tqcBeatVecs(bass.X, bass.N, bass.step, beats, durationSec) : null;
    const S = runs.map(r => {
      const tp = tpl.get(r.name), row = new Float64Array(B), root = bass ? tqcBassPc(r.name) : -1;
      for(let b = 0; b < B; b++){ let s = -TQC_FLOOR; for(let i = 0; i < 12; i++) s += V[b * 12 + i] * tp[i]; if(bv && root >= 0) s += TQC_BASS * bv[b * 12 + root]; row[b] = s; }
      return row;
    });
    const chg = Float64Array.from(beats, x => tqcChangeScore(meter, x.k));
    const p = tqcPlaceBeats(S, B, chg);
    if(p && (!best || p.score > best.p.score)) best = { j, bt, beats, p, S };
  }
  if(!best) return fail('the chart has more chord changes than the recording has beats');
  const { beats, p } = best;
  /* each token's start, in beats (a run shared evenly by its tokens) */
  const tokAt = new Float64Array(toks.length);
  runs.forEach((r, i) => { const a = p.starts[i], e = p.ends[i]; r.toks.forEach((ti, m) => { tokAt[ti] = a + (e - a) * m / r.toks.length; }); });
  /* bar 1: the bar the first chord starts in; the next one when the chord starts in that bar's second half (a pickup)
     or the bar's line is before the file starts. The last bar: the one the last chord ends in; the one before while
     that bar ends past the file's end */
  /* the first chord from its first beat that sounds like it, the last to its last (the bar-line bonus can pull a
     run's edge over beats that only catch the next strum's attack): a beat under TQC_EDGE of the run's median beat */
  const med = (row, a, e) => { const v = Array.from(row.slice(a, e)).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; };
  const S0 = best.S[0], SN = best.S[runs.length - 1], K1 = runs.length - 1;
  const m0 = TQC_EDGE * Math.max(0, med(S0, p.starts[0], p.ends[0])), mN = TQC_EDGE * Math.max(0, med(SN, p.starts[K1], p.ends[K1]));
  let b0 = p.starts[0], bN = p.ends[K1] - 1;
  while(b0 < p.ends[0] - 1 && S0[b0] < m0) b0++;
  while(bN > p.starts[K1] && SN[bN] < mN) bN--;
  const first = beats[b0], lastB = beats[bN];
  let bar1 = first.bar, barN = lastB.bar;
  if(first.k * 2 >= bpb && bar1 < barN) bar1++;
  while(bar1 < barN && tqcLineAt(best.bt, bar1, track) < -SB_DRIFT_MS / 1000) bar1++;
  while(barN > bar1 && tqcLineAt(best.bt, barN + 1, track) > durationSec + 0.05) barN--;
  const nBars = barN - bar1 + 1;
  if(nBars < 1 || tqcLineAt(best.bt, bar1, track) < -SB_DRIFT_MS / 1000) return fail('the chart\'s chords could not be placed inside the recording');
  /* a bar 1 a hair before the file starts (within SB_DRIFT_MS) starts at 0: the bar is kept, a few ms late */
  const outBeat = Object.assign({}, tqcRenumber(best.bt, bar1, track));
  if(outBeat.anchor < 0) outBeat.anchor = 0;
  /* the chord on every beat of bars bar1..barN */
  const perBeat = new Array(nBars * bpb).fill('');
  runs.forEach((r, i) => { for(let b = p.starts[i]; b < p.ends[i]; b++){ const x = beats[b], at = (x.bar - bar1) * bpb + x.k; if(at >= 0 && at < perBeat.length) perBeat[at] = r.name; } });
  const bars = [];
  for(let n = 0; n < nBars; n++) bars.push(tqcBarString(perBeat.slice(n * bpb, n * bpb + bpb), meter));
  /* a beat index → the card's bar (0-based) whose line is nearest */
  const barAt = bi => { const f = Math.min(beats.length - 1, Math.max(0, bi)), x = beats[Math.floor(f)]; return Math.round((x.bar - bar1) + (x.k + (f - Math.floor(f))) / bpb); };
  /* sections: each from the bar line nearest its first token; lyric lines likewise (by the read's bars) */
  const secStart = read.sections.map((s, si) => { const ti = toks.findIndex(t => t.sec === si); return ti < 0 ? null : Math.max(0, Math.min(nBars - 1, barAt(tokAt[ti]))); });
  let sections = [];
  read.sections.forEach((s, si) => {
    let from = secStart[si];
    if(from == null) return;
    if(sections.length && from <= sections[sections.length - 1].from) from = sections[sections.length - 1].from + 1;
    if(from >= nBars) return;
    sections.push({ si, from });
  });
  if(!sections.length) return fail('the chart\'s sections could not be placed');
  sections[0].from = 0;
  const outSecs = sections.map((x, i) => {
    const s = read.sections[x.si], to = i + 1 < sections.length ? sections[i + 1].from : nBars;
    let lyrics = null;
    if(s.lyrics && s.lyrics.some(l => l.text)){
      /* each line from the bar line nearest its first token, inside the section */
      let rb = 0;
      const starts = s.lyrics.map(l => { const ti = toks.findIndex(t => t.sec === x.si && t.rb >= rb); rb += l.bars; return ti < 0 ? null : Math.max(x.from, Math.min(to - 1, barAt(tokAt[ti]))); });
      const lines = [];
      s.lyrics.forEach((l, k) => {
        const at = k === 0 ? x.from : starts[k];
        if(at == null || (lines.length && at <= lines[lines.length - 1].at)){ if(lines.length && l.text) lines[lines.length - 1].text = (lines[lines.length - 1].text ? lines[lines.length - 1].text + ' / ' : '') + l.text; return; }
        lines.push({ at, text: l.text });
      });
      lyrics = lines.map((l, k) => ({ text: l.text.slice(0, BS_MAX_LYRIC), bars: (k + 1 < lines.length ? lines[k + 1].at : to) - l.at }));
    }
    return { name: s.name || tqcNameOf(s.label, x.si === 0 && read.sections.length > 1 && !s.lyrics), label: s.label, n: s.n, bars: bars.slice(x.from, to), lyrics, copied: s.copied || '', unnamed: !s.name };
  });
  sections = tqcJoinSections(outSecs, BS_MAX_SECTIONS);
  /* trust */
  const pl = tqlPlace(feat, toks.map(t => t.name));
  const changes = runs.length - 1;
  let off = 0;
  for(let i = 1; i < runs.length; i++) if(beats[p.starts[i]].k !== 0) off++;
  const offShare = changes ? off / changes : 0;
  const recBars = sbBarsIn(outBeat, durationSec), cover = recBars ? nBars / recBars : 0;
  if(!pl.ok) why.push(`the chart does not fit the recording well (confidence ${pl.conf.toFixed(2)}, under ${TQL_MIN_CONF})`);
  if(offShare > TQC_MIN_OFF) why.push(`${off} of ${changes} chord changes land between bar lines`);
  if(cover < TQC_COVER) why.push(`the chart covers ${nBars} bars of the recording's ${recBars}`);
  const lines = typeof qsLines === 'function' ? qsLines(text) : null, sk = lines ? tqlSkips(lines, w => QS_CHORD_RE.test(w)) : null;
  if(sk) why.push(`the chart leaves chords out at line ${sk.line} ("${sk.what}")`);
  /* a chord line the sheet reads but the builder's reader does not (dim, °, aug, +, ø, add11, 9sus4…): refused, or
     taken as words. Either way its chords would be missing from the card, so it is asked, never left out unsaid. */
  const lost = read.bad.filter(b => b.why === 'symbol' || b.why === 'crowded');
  lost.forEach(b => why.push(b.why === 'symbol' ? `line ${b.line} has a chord the practice card cannot read ("${b.sym}")` : `line ${b.line} has more chords in a bar than the bar has beats ("${b.sym}")`));
  if(typeof qsIsChords === 'function') read.lines.forEach(l => { if((l.kind === 'lyric' || l.kind === 'skipped') && qsIsChords(l.text)) why.push(`line ${l.n} is chord names the practice card cannot read; it took them as words ("${l.text.trim().slice(0, 40)}")`); });
  const conf = Math.round(pl.conf * Math.max(0, 1 - Math.max(0, offShare - TQC_MIN_OFF)) * Math.min(1, cover / TQC_COVER) * 1000) / 1000;
  const chart = { text: String(text), meter, fmt: read.fmt, sections: sections.map(s => ({ name: s.name, label: s.label, n: s.n || null, bars: s.bars, lyrics: s.lyrics, copied: s.copied })),
    left: read.bad.filter(b => !lost.includes(b)).map(b => b.line), kept: [], edited: false, powerAt: null };
  return { chart, beat: outBeat, bars, nBars, recBars, bar1Was: bar1, phase: best.j, conf, ask: why.length ? 'chart' : null, why, placeConf: pl.conf, offShare, cover, skips: sk,
    tokens: toks.length, runs: runs.length, folds: read.folds, refused: read.bad };
}
/* Over `max` sections: the shortest joins its neighbour (the one with its name, else the one before), until it fits. */
function tqcJoinSections(secs, max){
  const out = secs.map(s => Object.assign({}, s));
  while(out.length > max){
    let k = 0;
    out.forEach((s, i) => { if(s.bars.length < out[k].bars.length) k = i; });
    const into = k > 0 && (k + 1 >= out.length || out[k - 1].name === out[k].name || out[k + 1].name !== out[k].name) ? k - 1 : k + 1;
    const [a, b] = into < k ? [out[into], out[k]] : [out[k], out[into]];
    const lyr = (a.lyrics || b.lyrics) ? (a.lyrics || [{ text: '', bars: a.bars.length }]).concat(b.lyrics || [{ text: '', bars: b.bars.length }]) : null;
    const joined = Object.assign({}, a, { bars: a.bars.concat(b.bars), lyrics: lyr });
    out.splice(Math.min(k, into), 2, joined);
  }
  return out;
}

/* ── The bass alone (TQC_BASS): a 12-note vector every 0.25 s from E1 to D#3 ── */
function tqcBassPc(name){ const p = tqlParse(name); return p ? p.bass : -1; }
function tqcBassFeat(mono, fs){
  const d = Math.max(1, Math.round(fs / 2756)), rate = fs / d, nfft = 2048, hop = 256, m = Math.floor(mono.length / d);
  const x = new Float32Array(m);
  /* a box of d over a box of d (its nulls on the new rate's multiples), then every d-th sample */
  let s1 = 0, s2 = 0;
  const r1 = new Float64Array(d), r2 = new Float64Array(d);
  for(let i = 0, j = 0; i < mono.length && j < m; i++){
    s1 += mono[i] - r1[i % d]; r1[i % d] = mono[i];
    s2 += s1 - r2[i % d]; r2[i % d] = s1;
    if(i % d === d - 1) x[j++] = s2 / (d * d);
  }
  const sec = m / rate, N = Math.max(0, Math.floor(sec / TQL_STEP)), X = new Float32Array(N * 12), cnt = new Uint32Array(N);
  const win = sbHann(nfft), re = new Float64Array(nfft), im = new Float64Array(nfft);
  const lo = 28, hi = 52, F = [], Q = [], P = [];
  for(let f = 0; f * hop + nfft <= m; f++){
    const at = (f * hop + nfft / 2) / rate, q = Math.floor(at / TQL_STEP);
    if(q >= N) break;
    for(let i = 0; i < nfft; i++){ re[i] = x[f * hop + i] * win[i]; im[i] = 0; }
    sbFft(re, im);
    const st = new Float64Array(12);
    for(let k = 1; k < nfft / 2; k++){
      const fr = k * rate / nfft, midi = 69 + 12 * Math.log2(fr / 440), note = Math.round(midi);
      if(note < lo || note >= hi) continue;
      const near = Math.max(0, 1 - 2 * Math.abs(midi - note));
      st[((note % 12) + 12) % 12] += near * (re[k] * re[k] + im[k] * im[k]);
    }
    let e = 0; for(let i = 0; i < 12; i++) e += st[i];
    F.push(st); Q.push(q); P.push(e);
  }
  /* the gate, as the 12-note vectors have one (TQL_GATE_DB): a frame this far under the loud frames has no bass */
  const loud = P.slice().sort((u, v) => u - v)[Math.floor(P.length * 0.95)] || 0, gate = loud * Math.pow(10, -TQL_GATE_DB / 10);
  F.forEach((st, f) => {
    const q = Q[f];
    let mx = 0; for(let i = 0; i < 12; i++) if(st[i] > mx) mx = st[i];
    if(mx > 0 && P[f] >= gate) for(let i = 0; i < 12; i++) X[q * 12 + i] += st[i] / mx;
    cnt[q]++;
  });
  for(let q = 0; q < N; q++) if(cnt[q] > 1) for(let i = 0; i < 12; i++) X[q * 12 + i] /= cnt[q];
  return { X, N, step: TQL_STEP };
}

/* The chart's vote on the meter, when the onsets left it open (tqcBeat asked 'meter'): the chart placed in each meter
   (4/4, 3/4, 6/8, each on its own beat track); the one whose chord changes land on its bar lines wins (its share off
   them TQC_VOTE under the next one's). When two both land on them (a bar of 3/4 is half a bar of 6/8), the one that
   gives the chart's chords the fewest bars each (the chart reads one chord a bar) wins, if the other gives
   TQC_VOTE_PER times as many. → { t (tqcBeat's), b (tqcBars'), track, clear } or null. E.track is left as it was. */
function tqcMeterVote(a){
  const keep = a.E.track, tries = [];
  for(const meter of ['4/4', '3/4', '6/8']){
    const t = tqcBeat(a.E, a.mono, a.fs, a.durationSec, { meter });
    if(!t.beat) continue;
    const b = tqcBars(a.text, t.beat, a.feat, a.durationSec, { bass: a.bass, track: a.E.track });
    if(b.chart) tries.push({ meter, t, b, track: a.E.track, per: b.nBars / Math.max(1, b.tokens) });
  }
  a.E.track = keep;
  if(!tries.length) return null;
  const lo = Math.min(...tries.map(x => x.b.offShare)), on = tries.filter(x => x.b.offShare - lo < TQC_VOTE).sort((x, y) => x.per - y.per);
  let win = on[0], clear = on.length === 1 || on[1].per >= TQC_VOTE_PER * win.per;
  /* 3/4 and 6/8 with the same bar: the chart cannot tell 3 x 2 eighths from 2 x 3; the half pulse's lean can */
  if(!clear && on.length >= 2 && new Set([on[0].meter, on[1].meter]).size === 2 && [on[0].meter, on[1].meter].every(mt => mt !== '4/4')){
    const ht = on[0].t.hTriple;
    if(ht != null && Math.abs(ht) > TQC_TRIPLE / 2){ win = on.find(x => x.meter === (ht > 0 ? '6/8' : '3/4')); clear = on.length === 2 || on[2].per >= TQC_VOTE_PER * win.per; }
  }
  return { t: win.t, b: win.b, track: win.track, clear, tries: tries.map(x => ({ meter: x.meter, off: x.b.offShare, per: x.per })) };
}

/* ── 3. The draft ── */
/* The chart's last bars dropped while the last one ends past the file (the pins can move the end a little):
   its section's bars and its lyric lines' bars both. → how many were dropped. */
function tqcTrimEnd(chart, beat, durationSec){
  let n = chart.sections.reduce((m, s) => m + s.bars.length, 0), cut = 0;
  while(n > 0 && sbBarTime(beat, n + 1) > durationSec + 0.05){
    const s = chart.sections[chart.sections.length - 1];
    s.bars.pop();
    if(s.lyrics && s.lyrics.length){
      const l = s.lyrics[s.lyrics.length - 1];
      l.bars--;
      if(l.bars <= 0){ s.lyrics.pop(); const k = s.lyrics[s.lyrics.length - 1]; if(k && l.text) k.text = ((k.text ? k.text + ' / ' : '') + l.text).slice(0, BS_MAX_LYRIC); if(!s.lyrics.length) s.lyrics = null; }
    }
    if(!s.bars.length) chart.sections.pop();
    n--; cut++;
  }
  return cut;
}
/* a: { E, mono, fs, durationSec, feat, text, title, artist, audio, bass (tqcBassFeat's: made and kept on `a` the first
   time) }; opts: { meter, bpm, taps } (what the teacher said, when he was asked: the meter, or his taps, or a tempo).
   → { draft, ask: null | 'tap' | 'meter' | 'chart', why: [..], beat (tqcBeat's), bars (tqcBars'), fits (the record
   needs no more than SB_PINS_MAX pins) }. */
function tqcDraft(a, opts){
  const o = opts || {};
  let tb = tqcBeat(a.E, a.mono, a.fs, a.durationSec, { meter: o.meter, bpm: o.bpm, taps: o.taps });
  if(!tb.beat) return { draft: null, ask: tb.ask || 'tap', why: tb.why, beat: tb, bars: null, fits: false };
  if(TQC_BASS > 0 && !a.bass && a.mono) a.bass = tqcBassFeat(a.mono, a.fs);
  let bb = null, vote = null;
  if(tb.ask === 'meter' && !o.meter){
    vote = tqcMeterVote(a);
    if(vote){
      const was = tb;
      tb = vote.t; bb = vote.b; a.E.track = vote.track;
      if(vote.clear) tb.why = tb.why.concat([`the onsets left the meter open; the chart's chord changes say ${tb.meter}`]);
      else { tb.ask = 'meter'; tb.why = was.why.concat([`the chart's chord changes do not settle it either (${tb.meter} for now)`]); }
    }
  }
  const tr = a.E.track;
  if(!bb) bb = tqcBars(a.text, tb.beat, a.feat, a.durationSec, { bass: a.bass, track: tr });
  if(!bb.chart) return { draft: null, ask: tb.ask || bb.ask, why: tb.why.concat(bb.why), beat: tb, bars: bb, fits: false };
  /* the pins: every bar the straight lines would miss, set on the beat track (tqcTrackPins); then the drift check's
     windows, as the teacher would click them (three rounds) */
  let beat = tqcTrackPins(a.E, bb.beat, a.durationSec);
  for(let round = 0; round < 3; round++){
    const late = sbDrift(a.E, beat, a.durationSec).filter(w => w.sure && !w.pinned && Math.abs(w.ms) > SB_DRIFT_MS && w.bar > 1);
    if(!late.length) break;
    const pins = (beat.pins || []).slice();
    late.forEach(w => { const f = sbFindBar(a.E, beat, w.bar); if(f.sure) pins.push({ bar: w.bar, t: Math.round(f.t * 10000) / 10000 }); });
    beat = Object.assign({}, beat, { pins: pins.sort((x, y) => x.bar - y.bar) });
  }
  beat.bpm = Math.round(sbPinBpm(beat) * 10000) / 10000;
  const cut = tqcTrimEnd(bb.chart, beat, a.durationSec);
  if(!bb.chart.sections.length) return { draft: null, ask: 'chart', why: tb.why.concat(['the chart\'s bars do not fit inside the recording']), beat: tb, bars: bb, fits: false };
  const need = sbPinsNeeded(a.E, beat, a.durationSec), drift = sbDrift(a.E, beat, a.durationSec);
  const audio = a.audio || null;
  Object.assign(beat, { trackBpm: tr ? tr.bpm : null, trackSub: tr ? tr.sub : null, tapBpm: tb.fit ? Math.round(tb.fit.bpm * 100) / 100 : null, taps: tb.fit ? tb.fit.n : 0, tapSpreadMs: tb.fit ? Math.round(tb.fit.spreadMs) : null,
    driftOff: drift.filter(w => w.sure && !w.pinned && Math.abs(w.ms) > SB_DRIFT_MS).length, driftFor: audio ? audio.sha256 : null, pinsNeeded: need ? need.pins : null });
  const names = sbChartChords(bb.chart.sections);
  const shapes = names.map(sbShapeOf);
  /* Both versions only when they differ: a chart of power chords only (each 5 chord's full shape IS its power shape,
     sbShapeOf) would get a Full / Power switch that changes nothing (Friday check 2026-12-12). */
  const same = shapes.every(s => s && s.full && s.power && JSON.stringify(s.full.frets) === JSON.stringify(s.power.frets));
  const level = { versions: shapes.every(s => s && s.full && s.power) && !same ? 'both' : 'full', start: 'full', range: null };
  bb.chart.kept = names.filter((n, i) => shapes[i] && !shapes[i].taught);
  const fits = !sbBeatTooMuch(need ? need.pins : null);
  const why = tb.why.concat(bb.why);
  if(!fits) why.push(`the record would need about ${need.pins} pins to stay on the beat (a steady record needs 2 or 3): the builder cannot hold its beat`);
  bb.cut = cut;
  const draft = { title: a.title || '', artist: a.artist || '', audio, beat, chart: bb.chart, level, step: 6,
    auto: { at: 'tqc-1', conf: { tempo: tb.conf, chart: bb.conf }, ask: tb.ask || bb.ask || null, why } };
  return { draft, ask: tb.ask || bb.ask || null, why, beat: tb, bars: bb, fits, vote };
}
