/* ── Quick song: placing the chords in time by listening (stage 3 of quick songs, 2026-12-10) ─────────────────────────
   Jonathan, 2026-12-09: "let's auto place chords too. i think they just need to be good enough." The quick song page
   (teacher-quicksong.js) listens to its levelled recording and works out song.times by itself: one second of the
   recording per chord name of the chart, in reading order (the format app/quicksongs.js reads; quickSongCheck checks
   it). No tapping, no bars, no beats: the student's sheet marks the chord being played.

   THE METHOD (tools/quick-song-listen-report.mjs measures it on the site's public tracks against their cards; the
   research it ports is test2-no-beat-grid.py, 2026-12-09):
     1. FEATURES (tqlFeatJob, once per recording): the levelled audio made mono and taken down to about 11 kHz (a
        triangle filter whose nulls sit on the new rate's multiples, then every d-th sample); a 4096-point FFT every
        512 samples (Hann); each semitone C2..B5 the weighted mean of the power of the bins nearest it; log1p(1000 x
        the frame's peak share); the four octaves summed into 12 notes; the frames averaged into ONE 12-note vector
        every TQL_STEP (0.25 s). Pure and run in chunks (the page stays responsive): a 6-minute song is about 7,750
        FFTs.
     2. PLACEMENT (tqlPlace, on every chart change: milliseconds): the chart's chord names IN ORDER (repeats in a row
        merged into one stretch), each a 12-note template (tqlTemplate: its notes, their 3rd and 5th harmonics, the bass
        note); dynamic programming over the 0.25 s grid: silence allowed before the first chord and after the last,
        every chord at least TQL_MIN_STEPS steps (0.5 s), the order never changed. A merged stretch is shared evenly by
        the chord names it stands for, so `times` has one start per chord name, strictly increasing (the page's
        tqsListenClamp parts any two that round to the same hundredth, within the recording's length; review 3, N1).
     3. CONFIDENCE (tqlPlace's conf, 0..1) = ORDER x FIT:
          order = (placed - shuffled) / (free - shuffled)   how much of the gap between the chart's chords in SHUFFLED
                                                            orders (TQL_SHUFFLES of them, the same every run) and a free
                                                            fit (each 0.25 s its best chord of the chart) the chart's
                                                            real order closes;
          fit   = free / any                                how much of a fit by ANY chord (36 major, minor and power
                                                            chords) the chart's own chords reach.
        Under TQL_MIN_CONF the song publishes without times (a still sheet with its recording) and the page says so in
        one line. Measured 2026-12-10 (tools/quick-song-listen-report.mjs, the eight public tracks): right charts 0.419
        to 0.931, every other song's chart 0.000 to 0.262 (56 of 56 below 0.33); TQL_MIN_CONF sits between the two
        groups. NOT told apart: a chart that leaves a part out WITHOUT saying so (its intro, one repeat or its last
        fifth; 24 charts): 24 of 24 keep their times (0.355 to 0.866), and the chord marked is on the right LINE of the
        sheet only 1% to 100% of the time (under 60% on 5 of 24: luna's three, the-cure and house-of-the-rising-sun
        without their last fifth), though its NAME is right far more often (a verse marked over another verse of the
        same chords). Review 3 measured the LINE; the twin lines' lengths did not tell those charts apart either, so
        the page's line for placed times says to write every part out, and a chart that SAYS it skips gets none (4).
        A chart with a line of chord names the sheet draws as words is one of these (its chords are left out), and so is
        a tab intro or solo: after a part's name ("Intro: Am F C G", "[Final] G D G"), beside "N.C.", in bars or dashes
        ("| G | D |", "C  Am  F-G"), with marks or a note ("D*", "(fade out)"); the page keeps its times and names the
        line (4). The eight tracks (review 5, R5-1; review 7, the lead's decision): such a line at the start (the
        intro), one of 4 chord names in the middle, two of 8 in the middle (two labelled lines, or a solo), the last
        3 names: 32 of 32 kept, 0.387 to 0.907, the right LINE 27% to 100%, under 60% on 3 of 32 (luna's intro and
        ending, cielito-lindo without 8 names).
        tools/quick-song-listen-sim.mjs proves the method on synthesized sound.
     4. SHORTHAND (tqlSkips, review 3, R3-1): a chart that SAYS it leaves chords out ("x2", "Repeat chorus", "(bis)", a
        part with nothing chord-like under it, a verse without its chords) gets no times, whatever the confidence: the
        placement would mark the right chord names on the wrong lines. The page names the line that says so. A line of
        chord names the sheet draws as words ("Intro: Am F C G", "| G | D |", "C  Am  F-G") never does (the lead,
        review 7): its times are kept, and the page names that line once.
   Everything above is PURE (arrays in, arrays out; no DOM, no site globals, no clock): the Node tools run this file
   as it is. Nothing here touches the microphone, any coach-*.js, tuner.js or trainer-*.js.

   THE PAGE (below "The page's side"): the page asks tqsListenTimes() for the times of the doc it shows. They exist
   only for the EXACT chord names of the chart and the exact recording (sha256) they were placed for, so a changed text
   or recording never carries old times. Features come from the levelled copy decoded in this tab (tqsPickMp3), or,
   for a published song whose recording is only stored, from the stored copy read back once (songFileLoadBytes: the
   preview's own loader, one song download) when the chord names change or the switch is turned on. One switch, "Mark
   the chords as the song plays", on by default; off, Publish writes no times. Publish waits for a placement in
   flight. Console text is English only. */
const TQL_STEP = 0.25;                 // seconds per 12-note vector (the grid the chords are placed on)
const TQL_MIN_STEPS = 2;               // a chord lasts at least this many steps (0.5 s)
const TQL_RATE = 11025;                // about the rate the audio is analysed at (fs / d, d a whole number)
const TQL_NFFT = 4096, TQL_HOP = 512;  // 2.7 Hz bins at 11,025 Hz; a frame every 46 ms
const TQL_LO = 36, TQL_HI = 84;        // C2 .. B5 (MIDI), whole octaves: column 0 is C
const TQL_GATE_DB = 30;                // a step this far under the recording's loud steps is silence (no chord fits it)
const TQL_SHUFFLES = 16;               // shuffled orders the confidence compares with
const TQL_MAX_CELLS = 30e6;            // states x steps the placement may take (a 6-minute song: about 10,000 chord names)
const TQL_MIN_CONF = 0.33;             // under this, no times: between other songs' charts (at most 0.262) and right ones (at least 0.419), 2026-12-10
const TQL_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/* Any chord, for the confidence's fit: the 12 major, 12 minor and 12 power chords. */
const TQL_ANY = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap(r => [r, r + 'm', r + '5']);

/* ── Chord names (anything QS_CHORD_RE accepts) → pitch classes. Never throws: an unknown tail is the triad. ── */
function tqlNote(s){
  const m = /^([A-G])(#|b)?/.exec(s || '');
  if(!m) return null;
  return (TQL_PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
}
/* { root, bass, tones: [[interval, weight]] } or null when the name has no root. */
function tqlParse(name){
  const s = String(name || '');
  const root = tqlNote(s);
  if(root == null) return null;
  const head = /^[A-G](#|b)?/.exec(s)[0];
  const slash = s.indexOf('/', head.length);
  const q = slash >= 0 ? s.slice(head.length, slash) : s.slice(head.length);
  const bassPc = slash >= 0 ? tqlNote(s.slice(slash + 1)) : null;
  const toks = q.match(/maj|min|dim|aug|sus|add|m|\+|°|ø|[0-9]+|./g) || [];
  let third = 4, fifth = 7, power = false, maj7 = false, dim = false;
  const extra = [];
  const seventh = () => (dim && !maj7 ? 9 : maj7 ? 11 : 10);
  for(let i = 0; i < toks.length; i++){
    const t = toks[i], next = toks[i + 1], num = /^[0-9]+$/.test(next || '') ? Number(next) : null;
    if(t === 'm' || t === 'min'){ if(!i) third = 3; }
    else if(t === 'maj'){ maj7 = true; }
    else if(t === 'dim' || t === '°'){ third = 3; fifth = 6; dim = true; }
    else if(t === 'ø'){ third = 3; fifth = 6; extra.push(10); }
    else if(t === 'aug' || t === '+'){ fifth = 8; }
    else if(t === 'sus'){ third = null; extra.push(num === 2 ? 2 : 5); if(num != null) i++; }
    else if(t === 'add'){ if(num != null){ extra.push(num === 9 || num === 2 ? 2 : num === 11 || num === 4 ? 5 : num === 13 || num === 6 ? 9 : 2); i++; } }
    else if(/^[0-9]+$/.test(t)){
      const n = Number(t);
      if(n === 5 && !i && toks.length === 1){ power = true; third = null; }
      else if(n === 6) extra.push(9);
      else if(n === 7) extra.push(seventh());
      else if(n === 9) extra.push(seventh(), 2);
      else if(n === 11) extra.push(seventh(), 5);
      else if(n === 13) extra.push(seventh(), 9);
      else if(n === 2) extra.push(2);
      else if(n === 4){ third = null; extra.push(5); }
    }
  }
  /* "maj" alone (Cmaj) is the major triad; with a number its seventh is 11 (pushed above through seventh()). */
  if(maj7 && !toks.some(x => /^[0-9]+$/.test(x))) maj7 = false;
  const tones = [[0, 1]];
  if(third != null) tones.push([third, 1]);
  tones.push([fifth, 1]);
  if(!power) extra.forEach(iv => { if(!tones.some(x => x[0] === iv)) tones.push([iv, 0.7]); });
  return { root, bass: bassPc == null ? root : bassPc, tones };
}
/* The 12-note template of a chord name (unit length; null without a root): each note with its 3rd harmonic (a fifth
   up) and 5th (a third up), and the bass, which usually plays the root (the slash note when there is one). */
function tqlTemplate(name){
  const p = tqlParse(name);
  if(!p) return null;
  const t = new Float64Array(12);
  for(const [iv, w] of p.tones){
    const pc = p.root + iv;
    t[pc % 12] += w; t[(pc + 7) % 12] += 0.35 * w; t[(pc + 4) % 12] += 0.15 * w;
  }
  t[p.bass] += 0.4;
  let n = 0;
  for(let i = 0; i < 12; i++) n += t[i] * t[i];
  n = Math.sqrt(n) || 1;
  for(let i = 0; i < 12; i++) t[i] /= n;
  return t;
}

/* ── Features: a recording's 12-note vector every TQL_STEP. A job run in pieces (run(frames) → true when done). ── */
const tqlTables = new Map();
function tqlTablesFor(rate, nfft){
  const key = rate + '/' + nfft;
  if(tqlTables.has(key)) return tqlTables.get(key);
  /* A real frame of nfft samples is FFT'd as nfft / 2 complex ones (even samples real, odd imaginary), then split. */
  const h = nfft >> 1;
  const cos = new Float64Array(h >> 1), sin = new Float64Array(h >> 1);
  for(let i = 0; i < (h >> 1); i++){ cos[i] = Math.cos(-2 * Math.PI * i / h); sin[i] = Math.sin(-2 * Math.PI * i / h); }
  const rev = new Uint32Array(h);
  for(let i = 1, j = 0; i < h; i++){
    let bit = h >> 1;
    for(; j & bit; bit >>= 1) j ^= bit;
    j ^= bit; rev[i] = j;
  }
  const win = new Float64Array(nfft);
  for(let i = 0; i < nfft; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (nfft - 1));
  /* Each bin's nearest semitone (TQL_LO..TQL_HI-1) and its weight: (1 - 2 x the distance)^2, each semitone's weights
     summing to 1 (a weighted MEAN of its bins); and the bin's twiddle for the split (e^-2pi.i.k/nfft). */
  const bins = [], notes = [], wts = [], sums = new Float64Array(TQL_HI - TQL_LO);
  for(let k = 1; k <= h; k++){
    const f = k * rate / nfft, midi = 69 + 12 * Math.log2(f / 440), note = Math.round(midi);
    if(note < TQL_LO || note >= TQL_HI) continue;
    const near = Math.max(0, 1 - 2 * Math.abs(midi - note)) ** 2;
    if(!(near > 0)) continue;
    bins.push(k); notes.push(note - TQL_LO); wts.push(near); sums[note - TQL_LO] += near;
  }
  const w = Float64Array.from(wts, (x, i) => x / sums[notes[i]]);
  const wr = Float64Array.from(bins, k => Math.cos(2 * Math.PI * k / nfft)), wi = Float64Array.from(bins, k => -Math.sin(2 * Math.PI * k / nfft));
  const out = { h, cos, sin, rev, win, bins: Int32Array.from(bins), notes: Int32Array.from(notes), w, wr, wi };
  tqlTables.set(key, out);
  return out;
}
/* In place, radix 2, on re/im of length T.h. */
function tqlFft(re, im, T){
  const n = T.h;
  for(let i = 1; i < n; i++){ const j = T.rev[i]; if(i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for(let len = 2; len <= n; len <<= 1){
    const half = len >> 1, step = n / len;
    for(let i = 0; i < n; i += len){
      for(let k = 0, tw = 0; k < half; k++, tw += step){
        const a = i + k, b = a + half, cr = T.cos[tw], ci = T.sin[tw];
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}
/* chans: the decoded channels (Float32Array each, the same length) at fs Hz. opts (for the report tool only):
   { rate, nfft, hop }. The job: run(n) does up to n more units of work (an FFT frame each, or 2,048 input samples
   of the downsampling: about the same work) and returns true when the features are ready; progress() is 0..1; result() then gives
   { X: Float32Array(N x 12), N, step, sec }; work() the samples and frames done so far. Memory: the downsampled mono
   copy (about 16 MB for 6 minutes) and X. */
function tqlFeatJob(chans, fs, opts){
  const o = opts || {};
  const len = chans && chans[0] ? chans[0].length : 0, sec = fs > 0 ? len / fs : 0;
  const d = Math.max(1, Math.round(fs / (o.rate || TQL_RATE))), rate = fs / d;
  const nfft = o.nfft || TQL_NFFT, hop = o.hop || TQL_HOP;
  const N = Math.max(0, Math.floor(sec / TQL_STEP));
  const T = tqlTablesFor(rate, nfft);
  const m = Math.floor(len / d), x = new Float32Array(m), nc = chans ? chans.length : 0, k = 1 / (Math.max(1, nc) * d * d);
  const frames = m >= nfft ? 1 + Math.floor((m - nfft) / hop) : 0;
  const X = new Float32Array(N * 12), cnt = new Uint32Array(N), E = new Float64Array(N);
  const re = new Float64Array(nfft >> 1), im = new Float64Array(nfft >> 1), st = new Float64Array(TQL_HI - TQL_LO);
  /* Mono, then a triangle filter (a box of d over a box of d: its nulls fall on the new rate's multiples, where the
     folded sound would land on the notes) and every d-th sample, streamed: out[j] = the second box's sum over input
     samples j*d + d - 1 .. j*d + 2d - 2. */
  const ring = new Float64Array(d), c0 = nc ? chans[0] : null, c1 = nc > 1 ? chans[1] : null;
  let i0 = 0, s1 = 0, ri = 0, jj = 0, jn = 0, f = 0, nf = 0, done = N === 0 || nc === 0;
  const PIECE = 2048;
  function down(upto){
    const end = Math.min(len, upto);
    for(let i = i0; i < end; i++){
      let v = c0[i];
      if(c1) v += c1[i];
      for(let c = 2; c < nc; c++) v += chans[c][i];
      s1 += v - ring[ri]; ring[ri] = v; ri = ri + 1 === d ? 0 : ri + 1;
      if(i < d - 1) continue;
      if(jj < m) x[jj] += s1 * k;
      if(++jn === d){ jn = 0; jj++; }
    }
    i0 = end;
  }
  function frame(){
    const at = (f * hop + nfft / 2) / rate, kk = Math.floor(at / TQL_STEP);
    if(kk >= N){ f = frames; return; }
    const o0 = f * hop;
    const h = T.h;
    for(let i = 0; i < h; i++){ re[i] = x[o0 + 2 * i] * T.win[2 * i]; im[i] = x[o0 + 2 * i + 1] * T.win[2 * i + 1]; }
    tqlFft(re, im, T);
    st.fill(0);
    let mx = 0;
    /* bin k of the real frame from the half-size one: X[k] = E + W^k O, E = (Z[k] + conj Z[h-k]) / 2,
       O = (Z[k] - conj Z[h-k]) / 2i */
    for(let b = 0; b < T.bins.length; b++){
      const k = T.bins[b] % h, c = (h - k) % h;
      const er = (re[k] + re[c]) / 2, ei = (im[k] - im[c]) / 2, or = (im[k] + im[c]) / 2, oi = (re[c] - re[k]) / 2;
      const xr = er + T.wr[b] * or - T.wi[b] * oi, xi = ei + T.wr[b] * oi + T.wi[b] * or;
      st[T.notes[b]] += T.w[b] * (xr * xr + xi * xi);
    }
    let e = 0;
    for(let i = 0; i < st.length; i++){ e += st[i]; if(st[i] > mx) mx = st[i]; }
    E[kk] += e;
    const row = kk * 12;
    for(let i = 0; i < st.length; i++) X[row + (i % 12)] += Math.log1p(1000 * st[i] / (mx + 1e-12));
    cnt[kk]++;
    f++; nf++;
  }
  /* Work units: the downsampling counts len / PIECE units, each frame one. */
  const units = Math.ceil(len / PIECE) + frames;
  return {
    N, step: TQL_STEP, sec,
    progress(){ return done ? 1 : units ? (Math.ceil(i0 / PIECE) + f) / units : 1; },
    run(budget){
      let left = budget == null ? Infinity : Math.max(1, budget);
      while(!done && left > 0){
        if(i0 < len){ down(i0 + PIECE); left--; continue; }
        if(f < frames){ frame(); left--; continue; }
        for(let q = 0; q < N; q++) if(cnt[q] > 1){ const r = q * 12; for(let i = 0; i < 12; i++) X[r + i] /= cnt[q]; E[q] /= cnt[q]; }
        /* THE GATE: each frame's vector is its notes' SHARES (log1p of 1000 x its peak share), the same for a whisper as
           for the band; a step TQL_GATE_DB under the loud steps (the 95th percentile) is a silent lead-in, a count-in's
           hiss, a fade's tail: its vector is cleared, so it fits no chord and the silence before or after takes it. */
        const loud = Array.from(E).filter((v, q) => cnt[q] > 0).sort((a, b) => a - b);
        const ref = loud.length ? loud[Math.min(loud.length - 1, Math.floor(loud.length * 0.95))] : 0, gate = ref * Math.pow(10, -(o.gateDb == null ? TQL_GATE_DB : o.gateDb) / 10);
        for(let q = 0; q < N; q++) if(cnt[q] > 0 && E[q] < gate) X.fill(0, q * 12, q * 12 + 12);
        done = true;
      }
      return done;
    },
    result(){ return done ? { X, N, step: TQL_STEP, sec } : null; },
    /* the work done so far, for the listen sim: input samples taken down (each over every channel), FFT frames made */
    work(){ return { samples: i0, frames: nf }; },
  };
}
function tqlFeatures(chans, fs, opts){ const j = tqlFeatJob(chans, fs, opts); j.run(); return j.result(); }

/* ── Placement ── */
/* Each step's vector centred and made unit length (a silent step stays all zero: it fits no chord). */
function tqlNormRows(feat){
  const { X, N } = feat, out = new Float64Array(N * 12);
  for(let t = 0; t < N; t++){
    let m = 0;
    for(let i = 0; i < 12; i++) m += X[t * 12 + i];
    m /= 12;
    let n = 0;
    for(let i = 0; i < 12; i++){ const v = X[t * 12 + i] - m; out[t * 12 + i] = v; n += v * v; }
    n = Math.sqrt(n);
    if(n > 0) for(let i = 0; i < 12; i++) out[t * 12 + i] /= n;
  }
  return out;
}
/* The best placement of `seq` (indexes into the score rows S, one row of N per distinct chord) with silence before
   and after and at least M steps a chord: { score, starts, ends } (ends[i] = the step after chord i), or null when the
   chords cannot fit (fewer than K x M steps). The research's dynamic programming, state for state (test2). */
function tqlAlign(S, N, seq, M){
  const K = seq.length, NS = K * M + 2, E = K * M + 1, NEG = -1e18;
  if(!K || N < K * M || NS * N > TQL_MAX_CELLS) return null;
  let D = new Float64Array(NS).fill(NEG), D2 = new Float64Array(NS);
  /* One choice bit per step for the states that have two ways in: each chord's last sub-state (stay, or come from
     the one before it) and the state after the last chord (stay, or come from the last chord). */
  const choice = new Uint8Array((K + 1) * N);
  D[0] = 0; D[1] = S[seq[0]][0];
  for(let t = 1; t < N; t++){
    D2[0] = D[0];
    for(let i = 0; i < K; i++){
      const sc = S[seq[i]][t], base = 1 + i * M;
      for(let j = 0; j < M; j++){
        const s = base + j;
        if(j === 0){
          const prev = i > 0 ? base - 1 : 0;
          if(M === 1){
            const a = D[prev], b = D[s];
            if(b > a){ D2[s] = b + sc; choice[i * N + t] = 1; } else D2[s] = a + sc;
          } else D2[s] = D[prev] + sc;
        } else if(j === M - 1){
          const a = D[s - 1], b = D[s];
          if(b > a){ D2[s] = b + sc; choice[i * N + t] = 1; } else D2[s] = a + sc;
        } else D2[s] = D[s - 1] + sc;
      }
    }
    { const a = D[E], b = D[E - 1]; if(b > a){ D2[E] = b; choice[K * N + t] = 1; } else D2[E] = a; }
    const tmp = D; D = D2; D2 = tmp;
  }
  let s = D[E] > D[E - 1] ? E : E - 1;
  const score = D[s];
  if(!(score > NEG / 2)) return null;
  const starts = new Int32Array(K).fill(-1), ends = new Int32Array(K).fill(-1);
  for(let t = N - 1; t >= 0; t--){
    if(s !== 0 && s !== E){
      const i = Math.floor((s - 1) / M);
      starts[i] = t;
      if(ends[i] < 0) ends[i] = t + 1;
    }
    if(t === 0) break;
    if(s === 0) continue;
    if(s === E){ if(choice[K * N + t]) s = E - 1; continue; }
    const i = Math.floor((s - 1) / M), j = (s - 1) % M;
    if(j === 0 && M > 1) s = i > 0 ? s - 1 : 0;
    else if(j === 0){ if(!choice[i * N + t]) s = i > 0 ? s - 1 : 0; }
    else if(j === M - 1){ if(!choice[i * N + t]) s = s - 1; }
    else s = s - 1;
  }
  return { score, starts, ends };
}
/* How well each step fits a chord name: its normalised vector against the chord's template. */
function tqlRow(Xn, N, name){
  const tp = tqlTemplate(name) || new Float64Array(12), row = new Float64Array(N);
  for(let t = 0; t < N; t++){ let s = 0; for(let i = 0; i < 12; i++) s += Xn[t * 12 + i] * tp[i]; row[t] = s; }
  return row;
}
/* A small seeded random (the shuffles are the same every run: the page and the tools agree). */
function tqlRand(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* Adjacent repeats merged: [[chord, count], ...]. */
function tqlRuns(names){
  const out = [];
  for(const n of names){ if(out.length && out[out.length - 1][0] === n) out[out.length - 1][1]++; else out.push([n, 1]); }
  return out;
}
/* tokens: the chart's chord names in reading order (qsChordTokens). feat: tqlFeatJob's result. → {
     times: one start (seconds, 2 decimals, never going back; two can round to the same hundredth when a stretch holds
       more than 100 names a second: tqsListenClamp parts them) per chord name, or null;
     end: where the last chord stops (seconds); conf: 0..1 (see the header); ok: conf >= TQL_MIN_CONF;
     why: '' or why there are no times ('no chords', 'too short', 'too many') }. */
function tqlPlace(feat, tokens, opts){
  const o = opts || {}, M = o.minSteps || TQL_MIN_STEPS;
  const none = why => ({ times: null, end: 0, conf: 0, ok: false, why, order: 0, fit: 0 });
  if(!feat || !(feat.N > 0) || !Array.isArray(tokens) || !tokens.length) return none('no chords');
  const N = feat.N, Xn = tqlNormRows(feat);
  const runs = tqlRuns(tokens.map(String));
  const vocab = [...new Set(runs.map(r => r[0]))];
  const S = vocab.map(name => tqlRow(Xn, N, name));
  const idx = new Map(vocab.map((n, i) => [n, i]));
  const seq = runs.map(r => idx.get(r[0]));
  if(N < seq.length * M) return none('too short');
  if((seq.length * M + 2) * N > TQL_MAX_CELLS) return none('too many');
  const best = tqlAlign(S, N, seq, M);
  if(!best) return none('too short');
  /* The free fit: each step its best chord of the chart, or silence (F); and its best chord of ANY (G: the 36 major,
     minor and power chords, and the chart's own). */
  const U = TQL_ANY.map(name => tqlRow(Xn, N, name));
  let free = 0, any = 0;
  for(let t = 0; t < N; t++){
    let m = 0, g = 0;
    for(let v = 0; v < S.length; v++) if(S[v][t] > m) m = S[v][t];
    for(let v = 0; v < U.length; v++) if(U[v][t] > g) g = U[v][t];
    free += m; any += Math.max(m, g);
  }
  /* Shuffled orders of the same stretches (adjacent equal chords merged again): their mean score (R). */
  const rnd = tqlRand(0x51ab + seq.length * 7919 + N);
  let shuf = 0, nsh = 0;
  if(vocab.length > 1){
    for(let r = 0; r < (o.shuffles || TQL_SHUFFLES); r++){
      const p = seq.slice();
      for(let i = p.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
      const q = p.filter((v, i) => !i || v !== p[i - 1]);
      const a = tqlAlign(S, N, q, M);
      if(a){ shuf += a.score; nsh++; }
    }
  }
  const sh = nsh ? shuf / nsh : 0;
  /* conf = ORDER x FIT. Order: the share of the gap between the shuffled orders and the free fit that the chart's
     order closes, (placed - R) / (F - R). Fit: how much of the any-chord fit the chart's chords reach, F / G. A chart of
     one chord has no order to test: its placed score against G. */
  const clamp = x => Math.max(0, Math.min(1, x));
  const fit = any > 1e-9 ? clamp(free / any) : 0;
  const order = vocab.length > 1 ? (nsh && free - sh > 1e-9 ? clamp((best.score - sh) / (free - sh)) : 0) : (free > 1e-9 ? clamp(best.score / free) : 0);
  const conf = order * fit;
  /* One start per chord name: a merged stretch shared evenly by its names. */
  const times = [];
  let k = 0;
  runs.forEach(([, n], i) => {
    const a = best.starts[i] * TQL_STEP, b = best.ends[i] * TQL_STEP;
    for(let r = 0; r < n; r++) times[k++] = Math.round((a + (b - a) * r / n) * 100) / 100;
  });
  for(let i = 1; i < times.length; i++) if(times[i] < times[i - 1]) times[i] = times[i - 1];
  const end = best.ends[best.ends.length - 1] * TQL_STEP;
  const c = Math.round(conf * 1000) / 1000;
  return { times, end, conf: c, ok: c >= TQL_MIN_CONF, why: '', order: Math.round(order * 1000) / 1000, fit: Math.round(fit * 1000) / 1000 };
}

/* ── The FREE guess: chords by listening, no chart given (Jonathan, 2026-12-10: "it is forcing me to put a chord chart") ──
   A port of the research's no-chart-guess.py (2026-12-10: Las Noches' Bm C#m D C#m loop; 77% of bars on five band
   tracks) on this file's own 0.25 s grid: each step's 12-note vector (tqlNormRows) scored against the 24 major and minor
   triads (tqlTemplate's shape, bass note included, centred and made unit length as the research's templates are); a
   Viterbi pass where changing chord costs TQL_GUESS_PEN, so a chord holds; a silent step (the gate cleared it) has no
   chord; then the same chords in a row merged, and blips under TQL_GUESS_MIN_SEC dropped (a short silence inside a
   chord is that chord; a short chord joins its neighbour). The research found beats first; this grid has none, so the
   penalty is per step: tools/quick-song-listen-report.mjs --guess measures it on the site's public tracks.
   feat: tqlFeatJob's result. → [{ start, end, name }] in seconds, in order, never overlapping; [] for silence. */
const TQL_GUESS_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
const TQL_GUESS_PEN = 0.7;             // what changing chord costs, in step scores (each step scores -1..1)
const TQL_GUESS_MIN_SEC = 1;           // a chord or a silence shorter than this is a blip
function tqlGuess(feat, opts){
  const o = opts || {}, pen = o.pen == null ? TQL_GUESS_PEN : o.pen, minSteps = Math.round((o.minSec == null ? TQL_GUESS_MIN_SEC : o.minSec) / TQL_STEP);
  if(!feat || !(feat.N > 0)) return [];
  const N = feat.N, Xn = tqlNormRows(feat), K = TQL_GUESS_NAMES.length;
  const T = TQL_GUESS_NAMES.map(name => {
    const t = tqlTemplate(name);
    let m = 0, n = 0;
    for(let i = 0; i < 12; i++) m += t[i] / 12;
    const c = Float64Array.from(t, v => v - m);
    for(let i = 0; i < 12; i++) n += c[i] * c[i];
    n = Math.sqrt(n) || 1;
    return c.map(v => v / n);
  });
  const silent = new Uint8Array(N);
  let D = new Float64Array(K), D2 = new Float64Array(K);
  const back = new Uint8Array(N * K), sc = new Float64Array(K);
  for(let t = 0; t < N; t++){
    let any = false;
    for(let i = 0; i < 12; i++) if(Xn[t * 12 + i] !== 0){ any = true; break; }
    silent[t] = any ? 0 : 1;
    for(let c = 0; c < K; c++){ let s = 0; if(any) for(let i = 0; i < 12; i++) s += Xn[t * 12 + i] * T[c][i]; sc[c] = s; }
    if(!t){ D.set(sc); continue; }
    let best = 0;
    for(let c = 1; c < K; c++) if(D[c] > D[best]) best = c;
    for(let c = 0; c < K; c++){
      const stay = D[c], sw = D[best] - pen;
      if(stay >= sw){ D2[c] = stay + sc[c]; back[t * K + c] = c; } else { D2[c] = sw + sc[c]; back[t * K + c] = best; }
    }
    const tmp = D; D = D2; D2 = tmp;
  }
  const path = new Uint8Array(N);
  let c = 0;
  for(let k = 1; k < K; k++) if(D[k] > D[c]) c = k;
  for(let t = N - 1; t >= 0; t--){ path[t] = c; c = back[t * K + c]; }
  /* runs of one chord (or of silence: -1), in steps */
  let segs = [];
  for(let t = 0; t < N; t++){
    const v = silent[t] ? -1 : path[t], last = segs[segs.length - 1];
    if(last && last.v === v) last.b = t + 1; else segs.push({ v, a: t, b: t + 1 });
  }
  const join = s => { const out = []; for(const g of s){ const l = out[out.length - 1]; if(l && l.v === g.v) l.b = g.b; else out.push(g); } return out; };
  /* blips, shortest first: a silence between two chords goes to the chord before it; a chord to the chord before it,
     else the one after it, else to silence */
  for(;;){
    let k = -1;
    segs.forEach((g, i) => {
      const p = segs[i - 1], q = segs[i + 1];
      if(g.b - g.a < minSteps && (g.v >= 0 || (p && q && p.v >= 0 && q.v >= 0)) && (k < 0 || g.b - g.a < segs[k].b - segs[k].a)) k = i;
    });
    if(k < 0) break;
    const p = segs[k - 1], q = segs[k + 1];
    segs[k].v = p && p.v >= 0 ? p.v : q && q.v >= 0 ? q.v : -1;
    segs = join(segs);
  }
  const r2 = x => Math.round(x * 100) / 100;
  return segs.filter(g => g.v >= 0).map(g => ({ start: r2(g.a * TQL_STEP), end: r2(g.b * TQL_STEP), name: TQL_GUESS_NAMES[g.v] }));
}

/* ── The guess written as a chart (the page's "Write the words" and "Guess the chords" put it in the box) ──
   tqlChordsOverWords(lines, guess): the words heard (lines: [{ text, start, end }], a blank line { text: '' }; end may be
   missing: then the next line's start, at most TQL_SUNG_SEC a word and TQL_SUNG_PAD after the start, as lyrics/shape.js
   reckons it) with a chord row over each line, the rule the lead used on Las Noches (join.py, 2026-12-10): the chord
   sounding at the line's start at column 0; each change inside the line at the same share of the line's characters as
   of its time, moved on to the next word's start (else the last word's), a later one at the same place winning; and for
   a stretch of TQL_GUESS_GAP_SEC or more with no words (the intro, an instrumental, the outro) rows of chord names alone,
   TQL_GUESS_ROW a row, between blank lines. A line heard with no start gets no row.
   tqlChordsOnly(guess): rows of chord names alone, TQL_GUESS_ROW a row, a blank line where the music stops for
   TQL_GUESS_GAP_SEC or more. Both → text ('' for an empty guess and no words). */
const TQL_GUESS_ROW = 4, TQL_GUESS_GAP_SEC = 2;
const TQL_SUNG_SEC = 0.6, TQL_SUNG_PAD = 2;      // = lyrics/shape.js's LY_SUNG_SEC and LY_SUNG_PAD
function tqlNameRows(names){
  const out = [];
  for(let i = 0; i < names.length; i += TQL_GUESS_ROW) out.push(names.slice(i, i + TQL_GUESS_ROW).join('   '));
  return out;
}
function tqlChordsOnly(guess){
  const g = Array.isArray(guess) ? guess : [], out = [];
  let run = [];
  g.forEach((c, i) => {
    if(i && c.start - g[i - 1].end >= TQL_GUESS_GAP_SEC){ out.push(...tqlNameRows(run), ''); run = []; }
    run.push(c.name);
  });
  out.push(...tqlNameRows(run));
  return out.join('\n').replace(/\n+$/, '');
}
function tqlChordsOverWords(lines, guess){
  const g = Array.isArray(guess) ? guess : [], L = Array.isArray(lines) ? lines : [], out = [];
  const at = t => { for(const c of g) if(c.start <= t && t < c.end) return c.name; return null; };
  const blank = () => { if(out.length && out[out.length - 1] !== '') out.push(''); };
  let prevEnd = 0, gapOpen = false;
  const gap = (a, b) => {
    if(!(b - a >= TQL_GUESS_GAP_SEC)) return;
    const names = g.filter(c => c.end > a + 0.5 && c.start < b - 0.5).map(c => c.name);
    if(!names.length) return;
    blank(); out.push(...tqlNameRows(names)); gapOpen = true;
  };
  L.forEach((l, i) => {
    const text = String(l && l.text || '');
    if(!text.trim()){ blank(); return; }
    const a = l && typeof l.start === 'number' && isFinite(l.start) ? l.start : null;
    if(a == null){ if(gapOpen){ blank(); gapOpen = false; } out.push(text); return; }
    let next = null;
    for(let j = i + 1; j < L.length; j++) if(L[j] && L[j].text && typeof L[j].start === 'number'){ next = L[j].start; break; }
    const words = text.trim().split(/\s+/).length, guessEnd = Math.min(next == null ? Infinity : next, a + words * TQL_SUNG_SEC + TQL_SUNG_PAD);
    const b = Math.max(a + 0.25, typeof l.end === 'number' && isFinite(l.end) && l.end > a ? l.end : guessEnd);
    gap(prevEnd, a);
    if(gapOpen){ blank(); gapOpen = false; }
    const starts = [];
    for(const m of text.matchAll(/\S+/g)) starts.push(m.index);
    const marks = new Map(), first = at(a);
    if(first) marks.set(0, first);
    for(const c of g){
      if(!(c.start > a && c.start < b)) continue;
      const pos = Math.round((c.start - a) / (b - a) * text.length);
      marks.set(starts.find(s => s >= pos) ?? starts[starts.length - 1], c.name);
    }
    let row = '';
    for(const pos of [...marks.keys()].sort((x, y) => x - y)){
      if(row.length < pos) row += ' '.repeat(pos - row.length);
      else if(row) row += ' ';
      row += marks.get(pos);
    }
    if(row) out.push(row);
    out.push(text);
    prevEnd = b;
  });
  if(g.length) gap(prevEnd, g[g.length - 1].end);
  return out.join('\n').replace(/\n+$/, '');
}

/* ── Shorthand: a chart that says it leaves chords out (review 3, R3-1, 2026-12-10) ──
   Chord sheets on the web write a repeat instead of its chords ("Chorus x2", "Repeat chorus", "(bis)", a [Chorus]
   with nothing under it, the chords over verse 1 only). The placement cannot see that: it marks the right chord NAMES
   on the wrong LINES (a verse over another verse), so such a chart gets no times and the page names the line.
   lines: qsLines' [{ kind, s }]; isChord(word): QS_CHORD_RE's test (the page's; a Node tool passes its own); seen: an
   object or nothing, given seen.drawn = { line, what } for the first line of chord names the sheet draws as words
   (below, "drawn").
   → null, or { line (from 1), why: 'mark' | 'part' | 'words', what (the line or heading, at most 40 characters), to }:
     mark   a line that says to repeat: "x2", "2x", "x 3", "bis" at a line's start or end or in brackets; "repeat",
            "repetir", "se repite", "D.C.", "D.S.", "etc.", "twice", "2 times", "dos veces", "same as" only where every
            other word is a chord, a part's name, a number or a filler ("Repeat the chorus", "G C D (repeat)"), so a
            sung "Repeat after me" or "Washington D.C." is not one; "ad lib", and "%" on a line of its own (play the bar
            again; review 4, R4-4). Before the chart's first chord line, only on a line
            that names a part or a chord ("Intro x2"): a title "Twice", "Two Times" or "Repeat" is not one (review 4, R4-2);
     part   a part's heading with no chord line before the next heading or the end. A heading needs the evidence of
            one (review 4, R4-1: a short sung line such as "hasta el final", "the chorus" or "Solo" is not one): a
            [bracketed] line that names a part ([Chorus], [Verso 2], [A]; not [Capo 2], [Tuning], [Chords], [End], nor a
            bracketed sung line such as [oh yeah]), or, after the chart's first chord line, a line of only a part's name
            and numbers ("Chorus", "CORO:", "Verse 2", "Pre Chorus", "Guitar Solo") after a blank line; in a sheet with a
            blank line under each chord line, not under a chord line across that blank (there it is that line's words).
            A part marked "N.C.", "a cappella" or "(drums)" is written, all its words with it: the chart says no chord
            plays there. A [Capo 2] or [Tuning] line under a heading does not end its part. A drawn line or tab is
            the part's chord line (below);
     words  two or more lines of three words or more, between gaps, with no chord line, after the chart's first chord
            line and before its last (a verse written without its chords between written parts; a footer, the credits or
            a pdf's page footer are not one: TQL_CREDIT_RE, review 4, R4-2), and only after a written block of two chord
            lines or more (the verse it leaves out; after a block of one chord line the words are that chord held across
            a blank line, review 4, R4-2). A chord held so after two chord lines or more still looks like a verse without
            its chords, and is found;
   drawn: a line of chord names the sheet draws as words, so its chords are neither counted nor marked: after a part's
   name ("Intro: G D Em C", "Intro Am F C G", "[Intro] Am F C G"), beside "N.C." ("G  D  N.C."), between bar lines,
   dashes or slashes ("| G | D |", "G - D", "C  Am  F-G", "G / / /"), with a note in brackets ("G  A  D  (fade out)")
   or a mark after a chord ("D*  A*  Bm  G"). It is NEVER a finding (the lead, review 7, after four review rounds each
   found a written chart refused by such a rule): it is its part's chord line, so the part is written, and the page
   keeps the times and names the first one (seen.drawn). The placement then has no chords there, like a chart that
   leaves its intro out (3 above). Tab ("e|---0---2---|") is a part's chord line too (not sung words: a tab intro or
   solo is played, not left out), but not named: it has no chord names to write as a chord line. So a part refuses the
   times only with nothing chord-like at all (no chord line, drawn line, tab or "N.C."). A second verse's words with no
   heading, no blank line and no chord line (right under verse 1) are not found: no rule tried kept every written
   chart quiet (a chord held over three lines of words looks the same). */
const TQL_PARTS = new Set(('intro introduction introduccion verse verso estrofa chorus coro estribillo refrain refran prechorus pre-chorus precoro pre-coro '
  + 'postchorus post-chorus bridge puente interlude interludio instrumental break breakdown solo riff requinto outro coda ending final tag hook vamp rap').split(' '));
const TQL_FILL = new Set(('the a an all last first second third fourth 1st 2nd 3rd 4th again to till until fade from top beginning start chords chord '
  + 'as and then of on with play more once time times x × el la los las lo de del al hasta otra vez veces dos tres cuatro primer primera primero '
  + 'segunda segundo tercera tercero ultima ultimo todo toda desde principio inicio con y e acordes acorde mismo misma mismos que como una uno se '
  + 'toca tocar guitar guitarra short long pre post go back volver ir part parte end fin fine capo segno n.c nc').split(' '));
const TQL_MARKS = new Set('repeat repeats repeated rpt repetir repite repitase repeticion repetimos repetir bis twice etc d.c d.s dc ds adlib'.split(' '));
/* a word beside a part's name that says which ("Pre Chorus", "Last Chorus", "Guitar Solo", "Solo de guitarra") */
const TQL_PART_WITH = new Set('guitar guitarra de pre post last double'.split(' '));
const TQL_INFO = new Set('capo cejilla tuning afinacion key tono tonalidad tempo bpm strum strumming rasgueo ritmo chords acordes tab tabs tablatura lyrics letra notes notas by'.split(' '));
const TQL_MULT_RE = /^(?:[x×]\d{1,2}|\d{1,2}[x×])$/i;
/* A line can hold a mark only if it has one of these (most lines have none: the word by word test is skipped). */
const TQL_MARK_HINT = /[x×]\s*\d|\d\s*[x×]|rep[eiíé]|rpt|bis|d\.?\s?[cs]\b|etc|\.\.\.|…|twice|times|veces|same|igual|%|ad[\s-]?lib/i;
/* The chart saying no chord is played there: "N.C.", "(N.C.)", "NC", "a cappella", "no chords", "sin acordes", a note in
   brackets that only drums or claps play ("(drums)", "(batería)", "(count in)", "(palmas)"). */
const TQL_NC_RE = /(?:^|[\s(\[{])(?:[Nn]\.\s?[Cc]\.?|NC)(?=$|[\s)\]}.,:;])|\b[Aa]\s?[Cc]ap+el+a\b|\b(?:[Nn]o [Cc]hords?|[Ss]in [Aa]cordes?|[Tt]acet)\b|[(\[](?:[Dd]rums?|[Bb]ater[ií]a|[Pp]ercussion|[Pp]ercusi[oó]n|[Cc]ount(?:[ -]in)?|[Cc]laps?|[Pp]almas|[Ss]ilence|[Ss]ilencio)(?: only| solo| sola)?[)\]]/;
/* Lines of three words or more that are not a verse's words: a page's footer, a url, the song's credits. */
const TQL_CREDIT_RE = /https?:|www\.|\.(?:com|net|org)\b|©|copyright|tabbed by|transcri|\bp[aá]g(?:e|ina)? ?\d+\s*(?:of|de|\/)\s*\d+|words and music|music and lyrics|lyrics by|written by|composed by|rights reserved|all rights|by permission|printed (?:from|by|with|on)|letra y m[uú]sica|m[uú]sica y letra|derechos reservados|todos los derechos/i;
function tqlSkips(lines, isChord, seen){
  if(!Array.isArray(lines)) return null;
  const chord = w => !!w && typeof isChord === 'function' && isChord(w);
  const raw = w => String(w).replace(/^[(\[{"'¡¿*|:]+/, '').replace(/[)\]}"'!?:;,*|]+$/, '');
  const norm = w => raw(w).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\.+$/, '');
  const bar = w => /^(?:\|+|\|:|:\||[\/%–—-]+)$/.test(w);
  const num = w => /^(?:\d+(?:st|nd|rd|th|a|o|º|ª)?|[ivx]+)$/.test(w);
  /* One group of words (a line, or what one pair of brackets holds) → a mark in it, or ''. */
  const markIn = (text, whole) => {
    const ws = String(text).replace(/(^|[\s(\[{])([x×])\s+(\d{1,2})(?=$|[\s)\]}])/gi, '$1$2$3').replace(/(^|[\s(\[{])(\d{1,2})\s+([x×])(?=$|[\s)\]}])/gi, '$1$2$3')
      .replace(/\bad[\s-]?lib\b/gi, 'adlib').replace(/(\S)(\.{3,}|…)(?=\s|$)/g, '$1 $2').trim().split(/\s+/).filter(w => w && !bar(w));
    const ts = ws.map(norm), at = [], dot = i => /^(?:\.{3,}|…)$/.test(ws[i]);
    ts.forEach((t, i) => {
      const prev = ts[i - 1] || '', next = ts[i + 1] || '';
      if(TQL_MULT_RE.test(t) || TQL_MARKS.has(t) || ((t === 'times' || t === 'veces') && (num(prev) || ['dos', 'tres', 'cuatro', 'two', 'three', 'four'].includes(prev)))
        || ((t === 'same' || t === 'igual') && ['as', 'que', 'al', 'a', 'chords', 'acordes'].includes(next)) || dot(i)) at.push(i);
    });
    if(!at.length) return '';
    const ok = (t, i) => at.includes(i) || TQL_PARTS.has(t) || TQL_FILL.has(t) || TQL_INFO.has(t) || num(t) || chord(raw(ws[i])) || ['two', 'three', 'four', 'twice', 'same', 'igual'].includes(t);
    /* "..." says "and so on" only after chord names ("G C D ..."); a sung line often ends with it */
    if(at.every(dot) ? ws.some((w, i) => !dot(i) && chord(raw(w))) && ws.every((w, i) => dot(i) || chord(raw(w))) : ts.every(ok)) return 'all';
    /* the strong marks: x2 and bis at a line's start or end */
    if(whole && at.some(i => (i === 0 || i === ts.length - 1) && (TQL_MULT_RE.test(ts[i]) || ts[i] === 'bis'))) return 'end';
    return '';
  };
  const markOf = s => {
    if(!TQL_MARK_HINT.test(s)) return false;
    /* "%" (play the bar again) on a line of its own, bar lines and all */
    if(/^[\s|:\/]*%[\s|:\/%]*$/.test(s)) return true;
    if(markIn(s, true)) return true;
    const re = /[(\[{]([^()\[\]{}]*)[)\]}]/g;
    for(let m; (m = re.exec(s));) if(markIn(m[1], false)) return true;
    return false;
  };
  const words = s => String(s).trim().replace(/^\[|\]$/g, '').split(/\s+/).map(norm).filter(Boolean);
  const firstChord = lines.findIndex(l => l && l.kind === 'chords');
  let lastChord = -1;
  lines.forEach((l, i) => { if(l && l.kind === 'chords') lastChord = i; });
  /* a line that names a part or a chord ("Intro x2", "G D (x2)"), for a mark before the first chord line */
  const named = s => words(s).some(t => TQL_PARTS.has(t)) || String(s).split(/\s+/).some(w => chord(raw(w)));
  /* a part's heading (review 4, R4-1: only with the evidence of a heading, so a short sung line is never one):
     [anything] that names a part ([Chorus], [Verso 2], [Bridge - a cappella], [A], [Part 2]); or, after the chart's
     first chord line, a line of only a part's name and numbers ("Chorus", "CORO:", "(Coro)", "Verse 2") that starts a
     block: after a blank line, and, in a sheet with a blank line under each chord line, not under a chord line across
     it (review 5, R5-2: elsewhere "Chorus" after an instrumental's chord line or a turnaround is a heading) */
  /* only a part's name and numbers, at most 4 words ("Chorus", "CORO:", "Verse 2"), or with a word that says which
     ("Pre Chorus", "Last Chorus", "Guitar Solo", "Solo de guitarra"; review 5, R5-2) */
  const nameOnly = s => {
    if(String(s).trim().split(/\s+/).length > 4) return false;
    const ts = words(String(s).replace(/:\s*$/, ''));
    return ts.length > 0 && (TQL_PARTS.has(ts[0]) || (TQL_PART_WITH.has(ts[0]) && TQL_PARTS.has(ts[ts.length - 1])))
      && ts.every(t => TQL_PARTS.has(t) || num(t) || TQL_PART_WITH.has(t));
  };
  /* a sheet with a blank line under each chord line: some chord line has, across one blank, words that are not a
     part's name (its lyric); there a part's name across a blank from a chord line is that line's sung words. Not the
     last chord line: what follows it is a footer or a closer, never the layout's lyric (review 7, R7-2) */
  const spaced = lines.some((l, i) => l && l.kind === 'chords' && i !== lastChord && lines[i + 1] && lines[i + 1].kind === 'gap'
    && lines[i + 2] && lines[i + 2].kind === 'words' && !nameOnly(lines[i + 2].s));
  const partOf = (l, i) => {
    if(l.kind === 'head'){
      const ts = words(l.s);
      return ts.some(t => TQL_PARTS.has(t)) || (ts.length > 0 && ts.every(t => t === 'part' || t === 'parte' || /^[a-h]$/.test(t) || num(t)));
    }
    if(l.kind !== 'words' || i <= firstChord || !lines[i - 1] || lines[i - 1].kind !== 'gap') return false;
    if(spaced) for(let j = i - 1; j >= 0; j--) if(lines[j] && lines[j].kind !== 'gap'){ if(lines[j].kind === 'chords') return false; break; }
    return nameOnly(l.s);
  };
  /* a heading that names no part to play: info ([Capo 2], [Tuning], [Chords]) or the end ([End]) */
  const infoOf = l => { const ts = words(l.s); return ts.some(t => TQL_INFO.has(t)) || ts.every(t => t === 'end' || t === 'fin' || t === 'fine' || t === 'the'); };
  /* chord names in a form the sheet reads as words → 'sep' between bar lines, dashes or slashes ("| G | D |", "G - D",
     "G-D-Em-C", "C  Am  F-G", "G / / /"), 'label' after a part's name ("Intro: G D Em C", "Intro Am F C G"), 'nc'
     beside "N.C." ("G  D  N.C."), or false. Every word must be one of those, so a sung line (it has other words) never
     is; and without a part's name, two chord names or more, so a strumming box ("|   A   |" over the beats on
     the-cure's sheet, "| D D D D |") is not one. */
  const LABEL_RE = /^(?:\[([^\]]{1,30})\]|\(([^)]{1,30})\)|([^\s:|]+(?:\s+[0-9ivx]+)?)(?:\s*[:–—-]|\s+(?=\S)))\s*/;
  const formOf = s => {
    let t = String(s).trim(), label = false, sep = false, nc = false;
    const n = new Set();
    const m = LABEL_RE.exec(t);
    if(m){ const ts = words(m[1] || m[2] || m[3]); if(ts.length && TQL_PARTS.has(ts[0]) && ts.every(x => TQL_PARTS.has(x) || num(x))){ label = true; t = t.slice(m[0].length); } }
    for(const w of t.split(/\s+/).filter(Boolean)){
      const c = w.replace(/^[|:]+|[|:]+$/g, '');
      if(/\|/.test(w)) sep = true;
      if(!c || /^[\/%–—.-]+$/.test(c)){ sep = true; continue; }
      if(TQL_NC_RE.test(c)){ nc = true; continue; }
      if(chord(c)){ n.add(c); continue; }
      const ps = c.split(/[–—-]/);
      if(ps.length > 1 && ps.every(p => chord(p))){ ps.forEach(p => n.add(p)); sep = true; continue; }
      return false;
    }
    if(label) return n.size > 0 && 'label';
    return n.size >= 2 && (sep ? 'sep' : nc && 'nc');
  };
  /* a line of chord names the sheet draws as words: such a form, a chord with a note in brackets ("G (let ring)",
     "D  A  Bm  G  (fade out)") or with a mark after it ("D*  A*  Bm  G", "G~"; review 7, R7-4) */
  const drawnOf = s => !!formOf(s)
    || (/[(\[]/.test(s) && (ws => ws.length > 0 && ws.every(w => chord(w.replace(/^[|:]+|[|:]+$/g, ''))))(String(s).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean)))
    || (ws => ws.some(w => /[*~^!>]$/.test(w)) && ws.some(w => chord(w.replace(/^[|:]+|[|:*~^!>]+$/g, '')))
      && ws.every(w => /^[*~^!>]+$/.test(w) || chord(w.replace(/^[|:]+|[|:*~^!>]+$/g, ''))))(String(s).trim().split(/\s+/));
  /* tab ("e|---0---2---|"): no chord names, but no sung words either: the part is played, not left out */
  const tabOf = s => (String(s).match(/-/g) || []).length >= 4 && /\|/.test(s) && /^[\sA-Ga-g#|:0-9hpbrsxv\/\\~().*-]+$/.test(s);
  const lyric = s => {
    const ws = String(s).trim().split(/\s+/);
    return ws.length >= 3 && !TQL_CREDIT_RE.test(s) && !ws.every(w => /^[(\[]?[A-G]/.test(w))
      && !((String(s).match(/-/g) || []).length >= 4 && /-{2}/.test(s));
  };
  const cut = s => { const t = String(s).trim(); return t.length > 40 ? t.slice(0, 39) + '…' : t; };
  let found = null;
  const take = f => { if(!found || f.line < found.line) found = f; };
  let part = null, block = null, heldBy = 0;
  /* a part whose own lines say to repeat is named by that line (the mark), not by its heading */
  const endPart = () => { if(part && !part.chords && !part.mark) take({ line: part.at + 1, why: 'part', what: cut(lines[part.at].s), to: part.at + 1 }); part = null; };
  /* words between written parts only, after a block of 2+ chord lines (review 4, R4-2): not a footer, credits or a held
     chord; nor a preamble (heldBy is 0 until a block of chord lines has ended, so the words come after the first one) */
  const endBlock = () => { if(block && !block.chords && block.n >= 2 && block.last < lastChord && heldBy >= 2) take({ line: block.at + 1, why: 'words', what: '', to: block.last + 1 }); if(block && block.nc) heldBy = block.nc; block = null; };
  lines.forEach((l, i) => {
    if(!l || l.kind === 'title') return;
    /* before the first chord line, only a line that names a part or a chord: a title "Twice" is not a mark */
    const mark = (l.kind === 'words' || l.kind === 'head') && markOf(l.s) && (i > firstChord || named(l.s));
    if(mark) take({ line: i + 1, why: 'mark', what: cut(l.s), to: i + 1 });
    if(l.kind === 'gap'){ endBlock(); return; }
    /* "N.C." and the like: the chart says no chord plays there, so the part and the block are written */
    const nc = (l.kind === 'words' || l.kind === 'head') && TQL_NC_RE.test(l.s);
    /* [Capo 2], [Tuning], [End]: not a part, and not the end of the one above ("[Intro]" then "[Capo 2]" then its chords) */
    if(l.kind === 'head' && !nc && infoOf(l)){ endBlock(); return; }
    if(partOf(l, i)){
      endBlock(); endPart();
      part = { at: i, chords: nc, mark, nc };
      return;
    }
    if(mark && part) part.mark = true;
    if(nc && part) part.nc = true;
    /* in a part the chart marks a cappella ("[Bridge - a cappella]", "N.C."), every block of words is written */
    if(!block) block = { at: i, last: i, n: 0, chords: !!(part && part.nc), nc: 0 };
    block.last = i;
    /* a line of chord names drawn as words, or tab: not a verse's words; its part and block are written, and the page
       names the first such line (the lead, review 7: such a line never costs the song its times) */
    const drawn = l.kind === 'words' && !mark && drawnOf(l.s);
    if(drawn && seen && !seen.drawn) seen.drawn = { line: i + 1, what: cut(l.s) };
    if(l.kind === 'chords' || nc || drawn || (l.kind === 'words' && tabOf(l.s))){ block.chords = true; if(l.kind === 'chords') block.nc++; if(part) part.chords = true; }
    else if(l.kind === 'words' && lyric(l.s)) block.n++;
  });
  endBlock(); endPart();
  return found;
}

/* ══ The page's side (teacher-quicksong.js calls these; they read and write `tqs`, its page) ══════════════════════ */
const TQS_MARK_DEFAULT = true;         // "Mark the chords as the song plays": on (checks.mjs 1en pins it)
const TQS_LISTEN_WAIT = 700;           // ms after typing stops before the chords are placed again
const TQS_LISTEN_MS = 12;              // ms of work per piece of the features job, then the page breathes (see tqsListenFeatRun)
const TQS_LISTEN_STEP = 8;             // the job's units (an FFT frame, or 2,048 samples) between looks at the clock
/* How long Publish waits for the chords, and how long the stored copy may take to be read back, in ms (review 3, R3-3:
   neither had a limit). An object, so the console sim can shorten them. */
const TQS_WAITS = { publish: 30000, read: 90000 };

/* The chord names `times` counts (quickSongCheck's own), and whether the text is a chart the page can place at all
   (quickSongCheck's text rules: 1 to QS_MAX_TEXT characters, no control character, at least one chord line). */
function tqsListenTokens(text){ return qsChordTokens(qsLines(text)); }
function tqsListenChartOk(text){
  return typeof text === 'string' && text.length > 0 && text.length <= QS_MAX_TEXT && !QS_CTRL_RE.test(text) && tqsListenTokens(text).length > 0;
}
/* Where the chart says it leaves chords out (tqlSkips on the page's own line rules), or null. */
let tqsSkipMemo = { text: null, res: null, drawn: null };
function tqsListenSkips(text){
  /* asked several times a keystroke for the same text: one answer kept (a 40,000-character chart takes a few ms) */
  if(tqsSkipMemo.text !== text){ const seen = {}; tqsSkipMemo = { text, res: tqlSkips(qsLines(text), w => QS_CHORD_RE.test(w), seen), drawn: seen.drawn || null }; }
  return tqsSkipMemo.res;
}
/* The chart's first line of chord names the sheet draws as words ({ line, what }), or null (tqlSkips's seen.drawn). */
function tqsListenDrawn(text){ tqsListenSkips(text); return tqsSkipMemo.drawn; }
/* Times belong to one recording (id and sha256) and one list of chord names: this string. */
function tqsListenKey(audio, tokens){ return audio.id + '|' + audio.sha256 + '|' + tokens.join(' '); }
/* The switch's start for a published song: on when it has times or no recording; off when it was published with a
   recording and no times (switched off, a poor match, or published before 2026-12-10): turning it on places them. */
function tqsListenMarkOf(doc){ return qsIsNoRec(doc.audio) || !!(doc.song && Array.isArray(doc.song.times)); }
/* Times from 0 to the recording's length (quickSongCheck's rules) and STRICTLY increasing, a hundredth of a second
   apart at least (review 3, N1: two equal times leave a chord that is never marked, and quickSongCheck allows them), or
   null when the length has no room for that (the page then says the chart and the recording do not line up). The
   features can run past durationSec (the levelled copy's length, rounded; a decoder's padding): those times are
   pulled back inside it, each a hundredth before the next. Worked in whole hundredths, so rounding makes no tie. */
function tqsListenClamp(times, dur){
  const d = Number(dur) || 0, c = times.map(t => Math.round(t * 100));
  let D = Math.floor(d * 100);
  if(D / 100 > d) D--;
  for(let i = 0; i < c.length; i++) c[i] = Math.max(c[i], i ? c[i - 1] + 1 : 0);
  for(let i = c.length - 1; i >= 0; i--) c[i] = Math.min(c[i], i < c.length - 1 ? c[i + 1] - 1 : D);
  if(c.length && c[0] < 0) return null;
  return c.map(x => x / 100);
}

/* The times the page's doc carries for this text and recording, and the state the switch's line tells:
     norec    no recording (no times; the row is not drawn)
     nochart  the chart cannot be placed yet (no chord line, a hidden character)
     skips    the chart says it leaves chords out (skip: tqlSkips's answer): no times, whatever the switch
     off      the switch is off
     kept     the published times: the same recording and the same chord names
     due      to be placed (typing stopped TQS_LISTEN_WAIT ago, or the switch was turned on)
     run      being placed (pct: how far)
     ok       placed with enough confidence (conf)
     low      placed, but not well enough (conf, why): no times
     fail     the recording could not be read back (why): no times */
function tqsListenTimes(text, audio){
  if(!tqs || !audio || qsIsNoRec(audio)) return { times: null, state: 'norec' };
  if(!tqsListenChartOk(text)) return { times: null, state: 'nochart' };
  const skip = tqsListenSkips(text);
  if(skip) return { times: null, state: 'skips', skip };
  const key = tqsListenKey(audio, tqsListenTokens(text));
  if(!tqs.markOn) return { times: null, state: 'off', key };
  const b = tqs.baseDoc;
  if(b && b.song && Array.isArray(b.song.times) && b.audio && !qsIsNoRec(b.audio) && typeof b.song.text === 'string'
    && tqsListenKey(b.audio, tqsListenTokens(b.song.text)) === key) return { times: b.song.times, state: 'kept', key };
  const l = tqs.lis && tqs.lis.key === key ? tqs.lis : null;
  if(l && l.state === 'done') return l.res.ok && l.times ? { times: l.times, state: 'ok', key, conf: l.res.conf } : { times: null, state: 'low', key, conf: l.res.conf, why: l.res.why };
  if(l && l.state === 'fail') return { times: null, state: 'fail', key, why: l.why };
  if(l) return { times: null, state: 'run', key, pct: l.pct };
  return { times: null, state: 'due', key };
}
function tqsListenNow(){ return tqs ? tqsListenTimes(tqsTextOf(tqs.text), tqs.rec && tqs.rec.audio) : { times: null, state: 'norec' }; }
/* A placement due or in flight for the page's exact chart and recording (Publish waits for it). */
function tqsListenPending(){ const s = tqsListenNow().state; return s === 'due' || s === 'run'; }

/* ── The features of the page's recording (once per recording; a chart change only places again) ── */
/* chans at fs → the features, in pieces of about TQS_LISTEN_MS of work, each followed by a turn of the event loop, so a
   key typed meanwhile waits that long at most, whatever the computer's speed (review 3, R3-2: a piece counted in units
   took 59 ms, 181 ms at a quarter of the speed). Measured 2026-12-10 in headless Chrome on a 6-minute 44.1 kHz stereo
   recording: the longest piece 13 ms (21 to 28 ms at CPU x4), the whole job 0.8 to 1.2 s (4.9 to 5.4 s at x4; before:
   0.9 to 1.4 s and 4.0 to 4.4 s). live() false stops it ('stop') before its next piece (review 3, R3-4: no piece
   runs after the page is left). onPct(0..1). */
async function tqsListenFeatRun(chans, fs, onPct, live){
  const job = tqlFeatJob(chans, fs), now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  for(;;){
    if(!live()) throw 'stop';
    const t0 = now();
    let done = job.run(TQS_LISTEN_STEP);
    while(!done && now() - t0 < TQS_LISTEN_MS) done = job.run(TQS_LISTEN_STEP);
    if(done) break;
    if(onPct) onPct(job.progress());
    await new Promise(r => setTimeout(r, 0));
  }
  if(!live()) throw 'stop';
  return job.result();
}
/* The features of `audio` for page `me`: those made when it was levelled in this tab (tqsPickMp3), else decoded
   from the bytes this tab holds, else from the stored copy read back (songFileLoadBytes: the same loader, checks,
   device copy and monthly count as the preview's Play). One job per recording at a time. job.stop() (tqsListenStop:
   the page let go or the view left) ends it at once, even while the stored copy is still being read or decoded: what
   those bring back later goes unused (review 3, R3-4). */
function tqsListenFeat(me, audio, onPct){
  const rec = me.rec;
  if(rec && rec.feat && rec.feat.sha === audio.sha256) return Promise.resolve(rec.feat);
  if(me.featJob && me.featJob.sha === audio.sha256) return me.featJob.promise;
  const job = { sha: audio.sha256, stopped: false, stop: null };
  const halted = new Promise((res, rej) => { job.stop = () => { job.stopped = true; rej('stop'); }; });
  halted.catch(() => {});
  const live = () => !job.stopped && tqs === me && !!me.rec && me.rec.audio.sha256 === audio.sha256;
  job.promise = (async () => {
    let bytes = rec && rec.bytes;
    if(!bytes){
      if(typeof songFileLoadBytes !== 'function') throw { why: 'the stored recording cannot be read here' };
      /* songFileLoad's own waits are bounded (the device copy 5 s, another tab's lock 60 s) but not its reads from the
         store: a stalled one ends the placement here ('fail', said on the page); the switch off and on reads again */
      bytes = await tqsListenWithin(Promise.race([songFileLoadBytes(audio.id), halted]), TQS_WAITS.read, `the stored recording took more than ${tqsSecs(TQS_WAITS.read)} to read`);
      if(!live()) throw 'stop';
      /* kept with the recording: the practice card decodes the same bytes (teacher-quicksong-cardui.js), no second read */
      if(rec && me.rec === rec) rec.readBytes = bytes;
    }
    const info = sbMp3Info(bytes);
    if(!info) throw { why: 'the recording is not an mp3 this page can read' };
    const chans = await Promise.race([sbDecode(bytes, info.sampleRate), halted]);
    if(!live()) throw 'stop';
    const feat = await tqsListenFeatRun(chans, info.sampleRate, onPct, live);
    feat.sha = audio.sha256;
    if(me.rec === rec && rec) rec.feat = feat;
    return feat;
  })();
  me.featJob = job;
  job.promise.then(() => { if(me.featJob === job) me.featJob = null; }, () => { if(me.featJob === job) me.featJob = null; });
  return job.promise;
}
/* p, or { why } once ms have passed. */
function tqsListenWithin(p, ms, why){
  let timer = 0;
  const late = new Promise((res, rej) => { timer = setTimeout(() => rej({ why }), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
function tqsSecs(ms){ const n = Math.round(ms / 1000); return n + (n === 1 ? ' second' : ' seconds'); }
/* Why the stored copy could not be read back, in plain words (songFileLoad's codes). */
function tqsListenWhy(e){
  const c = e && (e.code || '') || '';
  if(e && e.why) return e.why;
  if(c === 'offline') return 'this computer is offline';
  if(c === 'limit') return 'this month\'s song downloads are used up';
  if(c === 'signin' || c === 'denied') return 'the stored recording could not be read with this sign-in';
  if(c === 'notready') return 'the stored recording is not on this tab\'s list of songs (reload the page)';
  return 'the recording could not be read (' + String(c || (e && e.message) || e).slice(0, 60) + ')';
}

/* ── Placing: when typing stops, when the switch is turned on, after a recording is levelled, and before Publish ── */
function tqsListenSoon(ms){
  const me = tqs;
  if(!me) return;
  clearTimeout(me.lisTimer); me.lisTimer = 0;
  if(tqsListenNow().state !== 'due') return;
  me.lisTimer = setTimeout(() => { me.lisTimer = 0; if(tqs === me) tqsListenGo(); }, ms == null ? TQS_LISTEN_WAIT : ms);
}
/* Place the page's chart now (a promise that settles when the placement for this chart and recording is done). */
function tqsListenGo(){
  const me = tqs;
  if(!me) return Promise.resolve();
  clearTimeout(me.lisTimer); me.lisTimer = 0;
  const text = tqsTextOf(me.text), audio = me.rec && me.rec.audio, tm = tqsListenTimes(text, audio);
  if(tm.state === 'run') return me.lis.promise;
  if(tm.state !== 'due') return Promise.resolve();
  const tokens = tqsListenTokens(text), gen = ++me.lisGen;
  const lis = { key: tm.key, state: 'run', pct: 0, times: null, res: null, why: '', promise: null };
  me.lis = lis;
  const show = () => { if(tqs === me && me.lis === lis) tqsMarkRefresh(); };
  lis.promise = (async () => {
    try{
      const feat = await tqsListenFeat(me, audio, p => { lis.pct = Math.floor(p * 100); show(); });
      /* the page let go, or this placement stopped (tqsListenStop bumps lisGen): its result goes unused */
      if(tqs !== me || me.lisGen !== gen) return;
      const res = tqlPlace(feat, tokens);
      lis.res = res;
      lis.times = res.times ? tqsListenClamp(res.times, audio.durationSec) : null;
      lis.state = 'done';
    }catch(e){
      if(e !== 'stop' && tqs === me && me.lisGen === gen){ lis.state = 'fail'; lis.why = tqsListenWhy(e); }
    }finally{
      /* Stopped half way (the recording changed, the page was let go): never left "being placed" for good. */
      if(lis.state === 'run' && me.lis === lis) me.lis = null;
      if(tqs === me && me.lisGen === gen) tqsRefresh();
    }
  })();
  show();
  return lis.promise;
}
/* Publish's wait: placements until none is due for the chart on the page, with ways out (review 3, R3-3). It ends at
   once when tqsListenWake is called (the switch pressed, a recording or pdf started or removed, the page left) and then
   looks again; never longer than ms. → 'done' (nothing due any more), 'time' (ms passed), 'rounds' (the chart's chord
   names changed three times while it waited), 'busy' (a pdf is read or an mp3 levelled: Publish cannot write now) or
   'gone' (the page was let go, or the view left: nothing more is placed for it, review 3, R3-4). */
async function tqsListenSettle(ms){
  const me = tqs, gen = sbViewGen;
  if(!me) return 'gone';
  const end = Date.now() + (ms == null ? Infinity : ms);
  let rounds = 0, key = null;
  while(tqs === me && !sbStopped(gen) && tqsListenPending()){
    if(sbBusy || me.pdfReading) return 'busy';
    const left = end - Date.now(), k = tqsListenNow().key;
    if(left <= 0) return 'time';
    if(k !== key){ key = k; if(++rounds > 3) return 'rounds'; }
    let timer = 0;
    const wake = new Promise(r => { me.lisWake = r; if(left < Infinity) timer = setTimeout(r, left); });
    try{ await Promise.race([tqsListenGo(), wake]); }finally{ clearTimeout(timer); me.lisWake = null; }
  }
  return tqs === me && !sbStopped(gen) ? 'done' : 'gone';
}
/* Publish's wait looks again now (something it waits on changed). */
function tqsListenWake(s){ const w = s && s.lisWake; if(w){ s.lisWake = null; w(); } }
/* Everything this page started for listening, stopped (the page is let go, or the view is left): the timer, the
   placement (lisGen: its result unused), the features job (at once, even mid-read) and Publish's wait. Coming back to
   the view (tqsMounted) places again what is due. */
function tqsListenStop(s){
  if(!s) return;
  clearTimeout(s.lisTimer); s.lisTimer = 0;
  s.lisGen++;
  if(s.featJob){ const j = s.featJob; s.featJob = null; j.stop(); }
  tqsListenWake(s);
}

/* ── The switch and its line (drawn only with a recording) ── */
/* With times placed or to be placed, drawn: the chart's first line of chord names drawn as words (the line names it). */
function tqsMarkState(doc){
  const m = tqsListenTimes(doc.song.text, doc.audio);
  if(m.times || m.state === 'due' || m.state === 'run') m.drawn = tqsListenDrawn(doc.song.text);
  return m;
}
/* The state's line, then one note when a line of chord names is drawn as words: its chords are left out, the times kept
   (the lead, review 7). */
function tqsMarkLine(m){
  const say = tqsMarkSay(m);
  return m.drawn ? `${say} Line ${m.drawn.line} is drawn as words on the students' sheet, so its chords are not marked: write them as a plain line of chord names to mark them.` : say;
}
function tqsMarkSay(m){
  const none = ', so students get the sheet with its recording and no chord marked.';
  switch(m.state){
    case 'nochart': return 'Once the chart has a chord line, the page places the chords in time by listening to the recording.';
    case 'off': return 'Off: students get the sheet with its recording and no chord marked. On, the page places the chords by listening to the recording.';
    case 'kept': return 'The published timing is kept: the recording and the chord names are the same.';
    case 'due': return 'Placing the chords in time by listening to the recording…';
    case 'run': return 'Placing the chords in time by listening to the recording…' + (m.pct ? ` ${m.pct}%` : '');
    case 'skips': return `${tqsMarkSkipWhere(m.skip)}; as it is, students get the sheet with its recording and no chord marked.`;
    case 'ok': return 'Placed by listening to the recording. The right line is marked only if the chart writes out every part the recording plays, repeats included.';
    case 'low': return m.why === 'too short' ? 'The chart has more chords than the recording has room for (half a second each)' + none
      : m.why === 'too many' ? 'The chart has too many chords to place in time' + none
      : 'The recording and the chart do not line up well enough to mark the chords' + none;
    case 'fail': return `The chords could not be placed in time (${m.why})` + none;
    default: return '';
  }
}
/* What tqlSkips found and what to do, in the box's own line numbers (the line then says what students get). A line of
   chord names drawn as words is never one (the lead, review 7: tqsMarkLine's note instead). */
function tqsMarkSkipWhere(k){
  const fix = 'Write every chord out to mark the chords';
  if(!k) return `The chart skips chords: it leaves a part out. ${fix}`;
  if(k.why === 'mark') return `The chart skips chords: line ${k.line} says "${k.what}". ${fix}`;
  if(k.why === 'part') return `The chart skips chords: the part "${k.what}" on line ${k.line} has no chord line. ${fix}`;
  return `The chart skips chords: ${k.to > k.line ? `the words on lines ${k.line} to ${k.to} have` : `the words on line ${k.line} have`} no chord line. ${fix}`;
}
function tqsMarkHtml(doc){
  /* not drawn while the Practice card switch is on (teacher-quicksong-cardui.js): a card marks its bars itself */
  if(!tqs || !tqs.rec || (typeof tqcuActive === 'function' && tqcuActive())) return '<div class="tqs-mark" data-tqs-mark hidden></div>';
  const m = tqsMarkState(doc), on = !!m.times || ((m.state === 'due' || m.state === 'run' || m.state === 'nochart') && tqs.markOn);
  const off = m.state === 'low' || m.state === 'skips' || m.state === 'nochart' || sbBusy ? ' disabled' : '';
  return `<div class="tqs-mark" data-tqs-mark><label class="tqs-markrow"><input type="checkbox" data-tqs-markbox${on ? ' checked' : ''}${off}> Mark the chords as the song plays</label>`
    + `<div class="tqs-note tqs-markline" data-tqs-markline data-state="${escAttr(m.state)}" role="status">${escHtml(tqsMarkLine(m))}</div></div>`;
}
/* In place (a full paint would lose the caret in the chart box). */
function tqsMarkRefresh(){
  if(!tqs || typeof document === 'undefined') return;
  const box = document.querySelector('[data-tqs-mark]');
  if(!box) return;
  const html = tqsMarkHtml(tqsDocOf());
  const t = document.createElement('div');
  t.innerHTML = html;
  const fresh = t.firstElementChild;
  if(!fresh) return;
  box.hidden = fresh.hidden;
  const cb = box.querySelector('[data-tqs-markbox]'), ncb = fresh.querySelector('[data-tqs-markbox]');
  const line = box.querySelector('[data-tqs-markline]'), nline = fresh.querySelector('[data-tqs-markline]');
  if(cb && ncb && line && nline){
    cb.checked = ncb.checked; cb.disabled = ncb.disabled;
    if(line.textContent !== nline.textContent) line.textContent = nline.textContent;
    line.dataset.state = nline.dataset.state;
  } else box.innerHTML = fresh.innerHTML;
}
/* The switch pressed (sbChange → tqsChange). On after a failed read: read it again. */
function tqsMarkSet(on){
  if(!tqs) return;
  tqs.markOn = !!on;
  if(on && tqs.lis && tqs.lis.state === 'fail') tqs.lis = null;
  tqs.done = '';
  tqsRefresh();
  if(on) tqsListenSoon(0);
  /* off: Publish's wait for the chords ends here, and the song publishes without times */
  tqsListenWake(tqs);
}

/* ── The chords guessed by listening, with no chart (Jonathan, 2026-12-10: "it is forcing me to put a chord chart") ──
   An mp3 alone is enough. Two ways in, both from tqlGuess on the recording's features (tqsListenFeat: those made when
   it was levelled, else the stored copy read back once, one song download), kept per recording (rec.guess):
     1. "Write the words by listening" (teacher-quicksong-lyrics.js) fills the box, and the box then has NO chord line:
        a chord row goes over each line of words from the guess (tqlChordsOverWords, each line's start and end), and
        rows of chord names alone where no words are sung (tqsWordsChords). Only while the box is as the words left it.
     2. The button "Guess the chords by listening" (this block), drawn while the page has a recording and the box has no
        chord line (a song with no words, or before the words): rows of chord names alone (tqlChordsOnly), TQL_GUESS_ROW
        a row. An EMPTY box is filled; a box with text is never replaced without the question the words ask (in place of
        its N lines, under them, or nowhere), asked again if the box changes under it.
   Each says on the page that the chords were guessed by listening and are to be checked. The chart is then like any
   other: stage 3 places its chords in time as usual, and Publish needs what quickSongCheck needs. Writes nothing. */
function tqsHasChordLine(text){ return qsLines(tqsTextOf(text)).some(l => l.kind === 'chords'); }
/* The guess for page me's recording (a promise; the same one each time for one recording). */
function tqsGuessGet(me){
  const rec = me && me.rec;
  if(!rec) return Promise.reject({ why: 'there is no recording' });
  const sha = rec.audio.sha256;
  if(rec.guess && rec.guess.sha === sha) return rec.guess.promise;
  const g = { sha, promise: tqsListenFeat(me, rec.audio).then(feat => tqlGuess(feat)) };
  rec.guess = g;
  g.promise.catch(() => { if(rec.guess === g) rec.guess = null; });
  return g.promise;
}
function tqsGuessShows(){ return !!(tqs && tqs.rec && (!tqsHasChordLine(tqs.text) || (tqs.guess && tqs.guess.line))); }
function tqsGuessHtml(){
  if(!tqsGuessShows()) return '<div class="sb-field tqs-guess" data-tqs-guess hidden></div>';
  const g = tqs.guess, busy = !!g && g.state === 'run', off = sbBusy || tqs.pdfReading ? ' disabled' : '';
  const btn = tqsHasChordLine(tqs.text) ? '' : `<div class="sb-row"><button type="button" class="sb-btn small" data-sb-act="tqs-guess-go"${busy ? ' disabled' : off}>Guess the chords by listening</button></div>`;
  return `<div class="sb-field tqs-guess" data-tqs-guess data-state="${g ? escAttr(g.state) : 'none'}"><div class="sb-h">The chords by listening <span class="tqs-opt">(optional, with no chord chart)</span></div>${btn}`
    + `<div class="tqs-note" role="status" data-tqs-guessline${g && g.line ? '' : ' hidden'}>${g && g.line ? escHtml(g.line) : ''}</div>`
    + (g && g.state === 'ask' ? tqsGuessAskHtml(g) : '')
    + (btn ? `<div class="sb-hint">The page listens to the recording and writes the chords it hears, ${TQL_GUESS_ROW} a row: a first guess, major and minor chords only. Check each one against the song.</div>` : '')
    + `</div>`;
}
/* The question when the box has text (the words' own, R6-4 included): it names the box as it was when asked
   (g.askedOn, set when it is asked and asked again), however often it is drawn while typing goes on. */
function tqsGuessAskHtml(g){
  const lines = String(g.askedOn).replace(/\s+$/, '').split('\n'), first = (lines.find(l => l.trim()) || '').trim();
  const n = lines.length, m = g.names, s = k => k === 1 ? '' : 's';
  return `<div class="sb-flag" data-tqs-guessask><span class="fi">?</span><div class="sb-flag-body"><b>${m} chord${s(m)} guessed. The chart box already has ${n} line${s(n)}</b> (it starts “${escHtml(first.length > 60 ? first.slice(0, 60) + '…' : first)}”). Where do the chords go?`
    + `<div class="sb-row"><button type="button" class="sb-btn small" data-sb-act="tqs-guess-replace">In place of the box's ${n} line${s(n)} (they are replaced)</button>`
    + `<button type="button" class="sb-btn small" data-sb-act="tqs-guess-under">Under them</button>`
    + `<button type="button" class="sb-btn small" data-sb-act="tqs-guess-keep">Nowhere: keep the box as it is</button></div></div></div>`;
}
/* In place, only when it changed (tqsRefresh calls it on every key: a full paint would lose the caret, and the block
   drawn again on every key would be a new status line each time). */
let tqsGuessDrawn = { el: null, markup: '' };
function tqsGuessShow(){
  if(typeof document === 'undefined') return;
  const el = document.querySelector('[data-tqs-guess]');
  if(!el) return;
  const html = tqsGuessHtml();
  if(tqsGuessDrawn.el === el && tqsGuessDrawn.markup === html) return;
  el.outerHTML = html;
  tqsGuessDrawn = { el: document.querySelector('[data-tqs-guess]'), markup: html };
}
/* tqsAct routes 'tqs-guess-*' here. */
function tqsGuessAct(act){
  const me = tqs, g = me && me.guess;
  if(act === 'tqs-guess-go'){ tqsGuessGo(); return true; }
  if(!g || g.state !== 'ask') return true;
  if((act === 'tqs-guess-replace' || act === 'tqs-guess-under') && String(me.text) !== g.askedOn){
    g.askedOn = String(me.text);
    g.line = 'The chart box changed since the question was asked: here it is again, for the box as it is now.';
    tqsGuessShow();
    return true;
  }
  if(act === 'tqs-guess-replace' || act === 'tqs-guess-under') tqsGuessFill(me, g, act === 'tqs-guess-under' ? 'under' : 'replace');
  else if(act === 'tqs-guess-keep'){ me.guess = { state: 'done', line: 'The box is as it was.' }; tqsGuessShow(); }
  return true;
}
async function tqsGuessGo(){
  const me = tqs;
  if(!me || !me.rec || sbBusy || me.pdfReading || (me.guess && me.guess.state === 'run')) return;
  const g = me.guess = { state: 'run', line: 'Listening to the recording for its chords…' };
  tqsGuessShow();
  let list = null;
  try{ list = await tqsGuessGet(me); }
  catch(e){
    if(tqs === me && me.guess === g && e !== 'stop'){ g.state = 'fail'; g.line = `The chords could not be guessed (${tqsListenWhy(e)}). Press again.`; tqsGuessShow(); }
    return;
  }
  if(tqs !== me || me.guess !== g) return;
  g.text = tqlChordsOnly(list); g.names = list.length;
  if(!list.length){ g.state = 'done'; g.line = 'No chords were heard: the recording is silent, or too quiet to tell. Nothing was put in the box.'; tqsGuessShow(); return; }
  if(!String(me.text).trim()){ tqsGuessFill(me, g, 'replace'); return; }
  g.state = 'ask'; g.line = ''; g.askedOn = String(me.text);
  tqsGuessShow();
}
function tqsGuessFill(me, g, how){
  const was = String(me.text).replace(/\s+$/, ''), under = how === 'under' && was.trim();
  me.text = under ? was + '\n\n' + g.text : g.text;
  me.touched = true; me.done = ''; me.textNote = '';
  me.guess = { state: 'done', line: `${g.names} chord${g.names === 1 ? '' : 's'} guessed by listening put in the chart box${under ? ', under what was there' : ''}, ${TQL_GUESS_ROW} a row. They are a first guess: check each one against the song, and put the words under them.` };
  if(tqs !== me) return;
  const box = document.querySelector('[data-tqs-field="text"]');
  if(box) box.value = me.text;
  const note = document.querySelector('[data-tqs-textnote]'); if(note) note.remove();
  const d = document.querySelector('[data-tqs-done]'); if(d) d.remove();
  tqsGuessShow();
  tqsRefresh();
}
