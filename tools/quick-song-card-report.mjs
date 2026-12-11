#!/usr/bin/env node
/* quick-song-card-report.mjs — how well the AUTO PRACTICE CARD (teacher-quicksong-card.js, stage A, 2026-12-11) makes a
   built song's card from a recording and a pasted chart with no taps: the tempo, the meter, the bar grid and the chords
   per bar, measured on the site's PUBLIC backing tracks (audio/) against their own SNIPPET_TRACKS grid and practice
   cards. A REPORT, not a check: it needs ffmpeg and a few minutes, so checks.mjs does not run it
   (tools/quick-song-card-sim.mjs is the check, on generated sound).

     node tools/quick-song-card-report.mjs                    every public recording of every track with a card
     node tools/quick-song-card-report.mjs --only luna        one or more tracks (keys below, comma separated)
     node tools/quick-song-card-report.mjs --cache <dir>      keep each recording's decoded mono, onset envelope and
                                                              12-note features there (the second run takes a minute)
     node tools/quick-song-card-report.mjs --json <file>      also write every number to a file
     node tools/quick-song-card-report.mjs --charts           also print each chart as given

   THE CODE is the console's own: i18n.js, guitar-diagrams.js, app/songfiles.js, app/builtsongs.js, app/quicksongs.js,
   teacher-sb-dsp.js, teacher-sb-chart.js, teacher-quicksong-listen.js and teacher-quicksong-card.js run in one bare
   Node vm (their maths is pure). The audio: ffmpeg decodes each mp3 to 32-bit float PCM at the file's own rate (Node
   has no mp3 decoder), the way the page's sbDecode hands a copy over.

   THE RECORDINGS: each public track that has a whole-song card (the eight of tools/quick-song-listen-report.mjs), in
   every file it has in audio/: the record-speed and slow rhythm-down mixes and, where there is one, the full mixes.
   The slow files are the same master time-stretched (app/snippets.js): their grid is the record's scaled by
   trackBpm / trackBpmSlow, plus the file's own fileOffset. 24 recordings.

   THE TRUTH: the track's counted tempo (feltBpm, scaled for a slow file) and meter (beatsPerBar; 2 with countSix is
   6/8), its bar lines (barTimes when it has a beat map, else anchor + bars), and the card's chord on every counted beat
   (the listen report's truth units).

   THE CHART GIVEN: the card's chords written the way a teacher's pasted chart looks: a [Section] header for each of
   the card's sections (a label the builder cannot name, such as "G5 – A5", is written [Interlude]) and under it one
   chord line per 4 bars, each chord written where it starts (and the held chord again at the start of a line), every
   repeat written out. No words: the engine never reads them.

   PER RECORDING:
     tempo     the engine's counted BPM against the truth: % off, and "x2" / "/2" / "x3/2" … for an octave error
     meter     the engine's meter against the truth
     bar 1     how far the card's bar 1 sits from the nearest true bar line (ms), and which true bar that is
     max bar   the furthest any of the card's bar lines sits from its true bar line, over the bars the card plays (ms);
               with the median
     chords    the share of the card's counted beats (the truth's) where the card plays the true chord, and the share
               of the truth's bars whose every beat is right
     ask       what the engine would ask the teacher ('tap', 'meter', 'chart' or nothing) and why
     miss      what a teacher listening once would hear wrong: the tempo or meter, bar 1 over 70 ms from a true bar
               line, any bar line over 100 ms off (tempo and meter right), under 75% of the bars' chords right
     after     when 'tap' or 'meter' was asked, the same run again with HIS ANSWER taken from the truth (the meter;
               or eight taps on the true beats a third of the way in, a few ms of scatter), at most twice
   THE SUMMARY counts each of these over the recordings, then again after his answers; "flagged" adds the builder's
   own "does not fit" (over SB_PINS_MAX pins needed) to the asks. The true bar lines are carried back before the
   card's bar 1 at its first bar's length (a draft may start in an intro the card leaves out): a bar 1 there is
   numbered 0, -1, ...
   Made-up data only: public tracks, no student data. */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ONLY = [];
args.forEach((a, i) => { if (args[i - 1] === '--only') ONLY.push(...a.split(',')); });

/* The eight tracks with a whole-song card (tools/quick-song-listen-report.mjs's PICK). */
export const PICK = [['let-it-be', 'ca-62'], ['sweet-child-o-mine', 'ca-33'], ['the-cure', 'ca-30'], ['seven-nation-army', 'ca-31'],
  ['luna', 'ca-32'], ['house-of-the-rising-sun', 'ca-60'], ['de-colores', 'ca-61'], ['cielito-lindo', 'ca-76']];
const FILE_KEYS = ['src', 'srcSlow', 'srcFull', 'srcFullSlow'];

/* ── the console's code, as it is, in one vm ── */
export function loadEngine(root = ROOT, cardSrc){
  const el = () => ({ style: {}, dataset: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } }, setAttribute(){}, getAttribute(){ return null; },
    querySelector(){ return null; }, querySelectorAll(){ return []; }, addEventListener(){}, appendChild(){} });
  const store = () => ({ _d: {}, getItem(k){ return this._d[k] ?? null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; } });
  const ctx = { console, setTimeout, clearTimeout, URL, TextEncoder, Math, Float32Array, Float64Array, Int8Array, Int16Array, Int32Array, Uint8Array, Uint32Array,
    document: { documentElement: el(), body: el(), head: el(), getElementById(){ return null; }, querySelector(){ return null; }, querySelectorAll(){ return []; }, addEventListener(){}, createElement: el },
    localStorage: store(), sessionStorage: store(), navigator: { language: 'en', onLine: true }, location: { hostname: 'localhost', href: 'http://localhost/', hash: '', search: '' },
    addEventListener(){}, matchMedia: () => ({ matches: false, addEventListener(){} }) };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['i18n.js', 'guitar-diagrams.js', 'app/songfiles.js', 'app/builtsongs.js', 'app/quicksongs.js', 'teacher-sb-dsp.js', 'teacher-sb-beat.js', 'teacher-sb-chart.js', 'teacher-quicksong-listen.js'])
    vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
  vm.runInContext(cardSrc != null ? cardSrc : readFileSync(join(root, 'teacher-quicksong-card.js'), 'utf8'), ctx, { filename: 'teacher-quicksong-card.js' });
  return new Proxy({}, { get: (t, k) => typeof k === 'string' ? vm.runInContext(`typeof ${k} === 'undefined' ? undefined : ${k}`, ctx) : undefined });
}

/* ── the site's tracks and cards (as tools/quick-song-listen-report.mjs loads them) ── */
export function siteData(){
  const stub = new Proxy(function(){}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : stub, apply: () => stub, construct: () => stub });
  const ctx = { console: { log(){}, warn(){}, error(){} }, Math, JSON, Array, Object, String, Number, RegExp, Date, Map, Set, WeakMap, Promise,
    setTimeout: () => 0, clearTimeout: () => 0, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => {}, removeEventListener: () => {} };
  ctx.window = ctx; ctx.location = { href: '', search: '', hash: '' }; ctx.document = stub; ctx.navigator = { userAgent: '' };
  ctx.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'app/snippets.js'), 'utf8') + '\n;window.__ST = SNIPPET_TRACKS;', ctx, { filename: 'app/snippets.js' });
  vm.runInContext(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), ctx, { filename: 'class-activities.js' });
  return { tracks: ctx.__ST, acts: ctx.CLASS_ACTIVITIES || [] };
}
const notesOf = s => (s.notes || []).map(n => ({ note: n.rest ? null : (n.note == null ? null : String(n.note)), beats: n.beats > 0 ? n.beats : 1 }));
const secsOf = c => (c.sections || []).map(s => ({ label: String(s.label || ''), fromBar: Math.max(1, s.fromBar || 1), bars: Math.max(1, s.bars || 1), reps: Math.max(1, s.reps || 1), notes: notesOf(s) }));
/* Per counted beat: the chord (or null) and which section wrote it (the listen report's truth_units). */
function truthUnits(secs, upb){
  const last = Math.max(...secs.map(s => s.fromBar - 1 + s.bars * s.reps));
  const U = new Array(last * upb).fill(null), W = new Array(last * upb).fill(null);
  secs.forEach((s, si) => {
    for (let r = 0; r < s.reps; r++){
      const b0 = (s.fromBar - 1 + r * s.bars) * upb;
      let pos = 0;
      for (const n of s.notes){
        let a = Math.round(pos), e = Math.round(pos + n.beats);
        if (n.beats < 1){ a = Math.floor(pos + 1e-6); e = a + 1; }
        for (let u = a; u < Math.min(e, s.bars * upb); u++) if (n.note && U[b0 + u] == null){ U[b0 + u] = n.note; W[b0 + u] = si + ':' + r; }
        pos += n.beats;
      }
    }
  });
  return { U, W, nbars: last };
}
/* The track's bar lines 0 .. nbars on the record-speed clock (barTimes, else anchor + whole bars). */
function barStarts(tr, nbars){
  const bt = tr.barTimes || [], bar = tr.beatsPerBar * 60 / tr.feltBpm, out = [];
  for (let n = 0; n <= nbars; n++){
    let t;
    if (bt.length >= 2) t = n < bt.length ? bt[n] : bt[bt.length - 1] + (n - bt.length + 1) * (bt[bt.length - 1] - bt[0]) / (bt.length - 1);
    else t = tr.anchor + n * bar;
    out.push(t);
  }
  return out;
}

/* The chart a teacher would paste for this card (the header's THE CHART GIVEN). */
export function chartOf(secs, upb){
  const lines = [];
  secs.forEach(s => {
    const named = /intro|verse|chorus|refrain|bridge|interlude|solo|riff|requinto|outro|ending|coro|verso|puente/i.test(s.label);
    const head = named ? s.label.replace(/\s*\(.*\)\s*/g, ' ').replace(/^\d+\s+(\w+?)s$/i, '$1').trim() : 'Interlude';
    if (lines.length) lines.push('');
    lines.push(`[${head}]`);
    /* the notes that start in each bar, with the beat they start on (a rest ends the chord held) */
    const perBar = [];
    for (let b = 0; b < s.bars; b++) perBar.push([]);
    let pos = 0;
    for (const n of s.notes){
      const b = Math.floor(pos / upb + 1e-6);
      if (b < s.bars) perBar[b].push({ c: n.note, at: pos - b * upb });
      pos += n.beats;
    }
    for (let r = 0; r < s.reps; r++){
      let held = null;
      for (let b0 = 0; b0 < s.bars; b0 += 4){
        const row = [];
        /* the chord held over from the line before, written again at the start of the line */
        if (held && !(perBar[b0].length && perBar[b0][0].at < 1e-6)) row.push(held);
        for (let b = b0; b < Math.min(s.bars, b0 + 4); b++) for (const { c } of perBar[b]){ held = c; if (c && row[row.length - 1] !== c) row.push(c); }
        if (row.length) lines.push(row.join('   '));
      }
    }
  });
  return lines.join('\n');
}

/* Every public recording with its truth. */
export function recordings(){
  const { tracks, acts } = siteData();
  const out = [];
  for (const [key, cid] of PICK){
    const tr = tracks[key], card = acts.find(a => a && a.id === cid);
    if (!tr || !card || !card.card) throw new Error('no track or card for ' + key);
    const secs = secsOf(card.card), upb = tr.beatsPerBar, { U, nbars } = truthUnits(secs, upb), bs0 = barStarts(tr, nbars);
    const meter = upb === 2 && tr.countSix ? '6/8' : upb === 3 ? '3/4' : '4/4';
    const chart = chartOf(secs, upb);
    for (const fk of FILE_KEYS){
      const src = tr[fk];
      if (!src || String(src).startsWith('private:') || !existsSync(join(ROOT, src))) continue;
      const slow = /Slow$/.test(fk), scale = slow ? tr.trackBpm / tr.trackBpmSlow : 1, off = (tr.fileOffset && typeof tr.fileOffset[fk] === 'number') ? tr.fileOffset[fk] : 0;
      const bars = bs0.map(t => t * scale + off);
      const bpm = (bars.length > 1 ? upb * 60 * (bars.length - 1) / (bars[bars.length - 1] - bars[0]) : tr.feltBpm / scale);
      out.push({ key, cid, fk, src, file: basename(src), meter, upb, bpm, bars, U, nbars, chart });
    }
  }
  return out;
}

/* ── decoding (and the cache) ── */
export function decode(path){
  const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate,channels', '-of', 'csv=p=0', path], { encoding: 'utf8' });
  const [fs, nc] = (p.stdout || '').trim().split(',').map(Number);
  if (!(fs > 0) || !(nc > 0)) throw new Error('ffprobe could not read ' + path);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error('ffmpeg could not decode ' + path);
  const all = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length));
  const n = Math.floor(all.length / nc), chans = [];
  for (let c = 0; c < Math.min(2, nc); c++){ const ch = new Float32Array(n); for (let i = 0; i < n; i++) ch[i] = all[i * nc + c]; chans.push(ch); }
  return { chans, fs };
}
const f32 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const readF32 = p => { const b = readFileSync(p); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/* { mono, fs, durationSec, E (sbOnsetEnv), feat (tqlFeatures) } for one recording, from the cache when it is there. */
export function analyse(S, rec, cacheDir){
  const base = cacheDir ? join(cacheDir, rec.file.replace(/\.mp3$/, '')) : null;
  if (base && existsSync(base + '.json')){
    const m = JSON.parse(readFileSync(base + '.json', 'utf8'));
    const mono = readF32(base + '.mono'), env = readF32(base + '.env'), low = readF32(base + '.low'), X = readF32(base + '.feat');
    return { mono, fs: m.fs, durationSec: m.durationSec, E: { env, low, fps: m.fps, t0: m.t0 }, feat: { X, N: m.N, step: m.step, sec: m.sec } };
  }
  const { chans, fs } = decode(join(ROOT, rec.src));
  const mono = S.sbMono(chans), E = S.sbOnsetEnv(mono, fs), feat = S.tqlFeatures(chans, fs), durationSec = mono.length / fs;
  if (base){
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(base + '.mono', f32(mono)); writeFileSync(base + '.env', f32(E.env)); writeFileSync(base + '.low', f32(E.low)); writeFileSync(base + '.feat', f32(feat.X));
    writeFileSync(base + '.json', JSON.stringify({ fs, durationSec, fps: E.fps, t0: E.t0, N: feat.N, step: feat.step, sec: feat.sec }));
  }
  return { mono, fs, durationSec, E, feat };
}

/* ── the measures ── */
const OCT = [[1, 'right'], [2, 'x2'], [0.5, '/2'], [1.5, 'x3/2'], [2 / 3, 'x2/3'], [3, 'x3'], [1 / 3, '/3'], [4, 'x4'], [0.25, '/4']];
export function octaveOf(ratio){
  let best = OCT[0];
  for (const o of OCT) if (Math.abs(Math.log(ratio / o[0])) < Math.abs(Math.log(ratio / best[0]))) best = o;
  return Math.abs(ratio / best[0] - 1) <= 0.04 ? best[1] : 'off';
}
/* The card's chord at a time (its bars on its own grid): a name, '' for a rest, null outside the card. */
function chordAt(S, beat, bars, t){
  const bpb = S.SB_METER[beat.meter].bpb;
  if (t < S.sbBarTime(beat, 1)) return null;
  let n = 1;
  while (n <= bars.length && S.sbBarTime(beat, n + 1) <= t) n++;
  if (n > bars.length) return null;
  const a = S.sbBarTime(beat, n), e = S.sbBarTime(beat, n + 1), pos = (t - a) / (e - a) * bpb;
  let acc = 0;
  for (const p of S.sbBarRead(bars[n - 1], beat.meter)){ acc += p.beats; if (pos < acc - 1e-9) return p.name; }
  return null;
}
export function measure(S, rec, res, durationSec){
  const m = { tempo: null, octave: '-', meterOk: false, bar1Ms: null, bar1Of: null, maxBarMs: null, medBarMs: null, beatsOk: 0, beatsN: 0, barsOk: 0, barsN: 0 };
  const d = res.draft;
  const bpmFound = d ? S.sbPinBpm(d.beat) : res.beat && res.beat.bpm;
  if (bpmFound){ m.tempo = bpmFound; m.octave = octaveOf(bpmFound / rec.bpm); }
  const meterFound = d ? d.beat.meter : res.beat && res.beat.meter;
  m.meterOk = meterFound === rec.meter;
  if (!d) return m;
  const beat = d.beat, bars = d.chart.sections.flatMap(s => s.bars);
  /* the true bar lines, carried back before the card's bar 1 at its first bar's length (an intro the card leaves
     out: a draft may start there), and on past its end at its last bar's */
  const T = rec.bars.slice(), L0 = T[1] - T[0], L1 = T[T.length - 1] - T[T.length - 2];
  let pre = 0;
  while (T[0] - L0 > -L0 / 2){ T.unshift(T[0] - L0); pre++; }
  while (T[T.length - 1] < durationSec + L1) T.push(T[T.length - 1] + L1);
  const near = t => { let k = 0; for (let i = 1; i < T.length; i++) if (Math.abs(T[i] - t) < Math.abs(T[k] - t)) k = i; return k; };
  const k1 = near(beat.anchor);
  m.bar1Ms = Math.round(Math.abs(beat.anchor - T[k1]) * 1000); m.bar1Of = k1 + 1 - pre; if (m.bar1Of <= 0) m.bar1Of--;
  if (m.octave === 'right' && m.meterOk){
    const errs = [];
    for (let n = 1; n <= bars.length + 1; n++){
      const t = S.sbBarTime(beat, n), j = k1 + n - 1;
      if (j >= 0 && j < T.length) errs.push(Math.abs(t - T[j]) * 1000);
    }
    errs.sort((a, b) => a - b);
    if (errs.length){ m.maxBarMs = Math.round(errs[errs.length - 1]); m.medBarMs = Math.round(errs[errs.length >> 1]); }
  }
  /* every counted beat of the truth that has a chord: is the card's chord the true one there? */
  const fold = n => { const r = S.sbChordRead(n); return r ? r.name : n; };
  for (let b = 0; b < rec.nbars; b++){
    const a = rec.bars[b], e = rec.bars[b + 1];
    let ok = 0, n = 0;
    for (let k = 0; k < rec.upb; k++){
      const tc = rec.U[b * rec.upb + k];
      if (!tc) continue;
      n++;
      const t = a + (k + 0.5) * (e - a) / rec.upb;
      if (t > durationSec) continue;
      const mine = chordAt(S, beat, bars, t);
      if (mine && mine === fold(tc)) ok++;
    }
    m.beatsOk += ok; m.beatsN += n;
    if (n){ m.barsN++; if (ok === n) m.barsOk++; }
  }
  return m;
}
/* A card that is wrong in a way the teacher would hear: the tempo or the meter, bar 1 or the grid off, or under 75% of
   the bars' chords right. */
export function missOf(m){
  const why = [];
  if (m.octave !== 'right') why.push('tempo ' + m.octave);
  if (!m.meterOk) why.push('meter');
  if (m.bar1Ms == null || m.bar1Ms > 70) why.push('bar 1');
  if (m.maxBarMs != null && m.maxBarMs > 100) why.push('grid');
  if (!(m.barsN && m.barsOk / m.barsN >= 0.75)) why.push('chords');
  return why;
}

/* The teacher's answer to an ask, from the truth: 'meter' → the true meter; 'tap' → eight taps on the true beats a
   third of the way in (a few ms of human scatter). 'chart' has no answer here (he would fix the chart). */
const JITTER = [5, -7, 3, -2, 8, -4, 0, 6];
export function answerOf(rec, ask, prev){
  const o = Object.assign({}, prev || {});
  if (ask === 'meter') o.meter = rec.meter;
  else if (ask === 'tap'){
    const T = rec.bars, b = Math.floor(rec.nbars / 3), taps = [];
    for (let i = 0; taps.length < 8; i++){
      const bar = b + Math.floor(i / rec.upb), k = i % rec.upb;
      taps.push(T[bar] + k * (T[bar + 1] - T[bar]) / rec.upb + JITTER[taps.length] / 1000);
    }
    o.taps = taps;
    if (!o.meter) o.meter = rec.meter;
  } else return null;
  return o;
}
function rowOf(S, rec, a, res, t0){
  const m = measure(S, rec, res, a.durationSec);
  const why = res.draft ? S.sbSongWhy(res.draft, 'sb-reportcheck') : ['no draft'];
  const miss = missOf(m);
  return { key: rec.key, fk: rec.fk, meter: rec.meter, bpm: rec.bpm, found: m.tempo, octave: m.octave, meterFound: res.beat && res.beat.meter, meterOk: m.meterOk,
    bar1Ms: m.bar1Ms, bar1Of: m.bar1Of, maxBarMs: m.maxBarMs, medBarMs: m.medBarMs, beatsPct: m.beatsN ? 100 * m.beatsOk / m.beatsN : 0, barsPct: m.barsN ? 100 * m.barsOk / m.barsN : 0,
    beatsOk: m.beatsOk, beatsN: m.beatsN, barsOk: m.barsOk, barsN: m.barsN, ask: res.ask, why: res.why, songWhy: why, miss, fits: res.fits,
    pins: res.draft ? (res.draft.beat.pins || []).length + 1 : 0, pinsNeeded: res.draft ? res.draft.beat.pinsNeeded : null, nBars: res.bars && res.bars.nBars, recBars: res.bars && res.bars.recBars,
    placeConf: res.bars && res.bars.placeConf, chartConf: res.bars && res.bars.conf, tempoConf: res.beat && res.beat.conf, pulse: res.beat && res.beat.pulse ? 60 / res.beat.pulse : null,
    triple: res.beat && res.beat.triple, six: res.beat && res.beat.six, offShare: res.bars && res.bars.offShare, ms: Date.now() - t0 };
}
function lineOf(row){
  const f = (x, n = 0) => x == null ? '-' : Number(x).toFixed(n);
  return `found ${String(row.meterFound).padEnd(3)} ${f(row.found, 1).padStart(5)} ${row.octave.padEnd(5)} (pulse ${f(row.pulse)}, tr ${f(row.triple, 2)} six ${f(row.six, 2)}, tconf ${f(row.tempoConf, 2)})`
    + ` | bar1 ${f(row.bar1Ms).padStart(4)} ms (bar ${row.bar1Of}) max ${f(row.maxBarMs).padStart(4)} med ${f(row.medBarMs).padStart(3)} pins ${row.pins}/${f(row.pinsNeeded)}`
    + ` | chords beats ${f(row.beatsPct).padStart(3)}% bars ${f(row.barsPct).padStart(3)}% | conf ${f(row.chartConf, 2)} (place ${f(row.placeConf, 2)}, off ${f(row.offShare, 2)}) bars ${row.nBars}/${row.recBars}`
    + ` | ask ${row.ask || '-'}${row.why.length ? ' (' + row.why.join('; ') + ')' : ''} | miss ${row.miss.join(',') || '-'}${row.songWhy.length ? ' | SONG REFUSED: ' + row.songWhy.join('; ') : ''} | ${row.ms} ms`;
}
export async function report(){
  const S = loadEngine(), cache = opt('--cache');
  const recs = recordings().filter(r => !ONLY.length || ONLY.includes(r.key));
  const rows = [];
  for (const rec of recs){
    const t0 = Date.now();
    const a = analyse(S, rec, cache);
    const audio = { id: 'report-' + rec.key, bytes: 1, sha256: 'a'.repeat(64), durationSec: Math.round(a.durationSec * 1000) / 1000, centsOff: 0 };
    const arg = { E: a.E, mono: a.mono, fs: a.fs, durationSec: a.durationSec, feat: a.feat, text: rec.chart, title: rec.key, artist: 'report', audio };
    const run = o => S.tqcDraft(arg, o);
    const row = rowOf(S, rec, a, run(), t0);
    console.log(`${(rec.key + ' ' + rec.fk).padEnd(36)} ${rec.meter} ${row.bpm.toFixed(1).padStart(5)} | ${lineOf(row)}`);
    /* his answers, as many as are asked (at most 2) */
    let o = null, last = row;
    row.answers = [];
    for (let k = 0; k < 2; k++){
      const o2 = answerOf(rec, last.ask, o);
      if (!o2) break;
      row.answers.push(last.ask);
      o = o2;
      last = rowOf(S, rec, a, run(o), Date.now());
      console.log(`${('   after ' + row.answers.join('+')).padEnd(36)}           | ${lineOf(last)}`);
    }
    row.after = row.answers.length ? last : null;
    rows.push(row);
    if (args.includes('--charts') && rec.fk === 'src') console.log(rec.chart);
  }
  return rows;
}

export function summary(rows){
  const n = rows.length, c = f => rows.filter(f).length;
  const lines = [];
  lines.push(`Recordings: ${n}`);
  lines.push(`Tempo right (within 4%) on ${c(r => r.octave === 'right')} of ${n}; octave errors: ${rows.filter(r => r.octave !== 'right').map(r => `${r.key} ${r.fk} ${r.octave}`).join(', ') || 'none'}`);
  lines.push(`Meter right on ${c(r => r.meterOk)} of ${n}${c(r => !r.meterOk) ? ': wrong on ' + rows.filter(r => !r.meterOk).map(r => `${r.key} ${r.fk} (${r.meterFound} for ${r.meter})`).join(', ') : ''}`);
  const b1 = rows.filter(r => r.bar1Ms != null);
  lines.push(`Bar 1 on a true bar line within 50 ms on ${c(r => r.bar1Ms != null && r.bar1Ms <= 50)} of ${n} (within 30 ms: ${c(r => r.bar1Ms != null && r.bar1Ms <= 30)}); the true bar it lands on: ${b1.map(r => r.bar1Of).join(' ')}`);
  const g = rows.filter(r => r.maxBarMs != null);
  lines.push(`Max bar-line error (tempo and meter right, ${g.length} recordings): ${g.map(r => r.maxBarMs).sort((a, b) => a - b).join(' ')} ms; within 100 ms on ${c(r => r.maxBarMs != null && r.maxBarMs <= 100)}`);
  const bo = rows.reduce((s, r) => s + r.beatsOk, 0), bn = rows.reduce((s, r) => s + r.beatsN, 0), ro = rows.reduce((s, r) => s + r.barsOk, 0), rn = rows.reduce((s, r) => s + r.barsN, 0);
  lines.push(`Chords: ${bo} of ${bn} counted beats right (${(100 * bo / bn).toFixed(1)}%); ${ro} of ${rn} bars wholly right (${(100 * ro / rn).toFixed(1)}%)`);
  const asked = rows.filter(r => r.ask), missed = rows.filter(r => r.miss.length);
  lines.push(`Ask fired on ${asked.length} of ${n} (${['tap', 'meter', 'chart'].map(k => k + ' ' + c(r => r.ask === k)).join(', ')}); of those, ${asked.filter(r => r.miss.length).length} were real misses. Real misses ${missed.length}: ${missed.length - asked.filter(r => r.miss.length).length} not asked (${missed.filter(r => !r.ask).map(r => `${r.key} ${r.fk}: ${r.miss.join(',')}`).join('; ') || 'none'})`);
  lines.push(`Drafts the builder's own sbSongWhy refuses: ${c(r => r.songWhy.length)} of ${n}`);
  lines.push(`Flagged (an ask, or the builder's own "does not fit" over SB_PINS_MAX pins): ${c(r => r.ask || !r.fits)} of ${n}; real misses flagged neither way: ${missed.filter(r => !r.ask && r.fits).map(r => `${r.key} ${r.fk}: ${r.miss.join(',')}`).join('; ') || 'none'}`);
  return lines;
}

if (import.meta.url === `file://${process.argv[1]}` || resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)){
  const t0 = Date.now();
  const rows = await report();
  console.log('');
  summary(rows).forEach(l => console.log(l));
  const ans = rows.filter(r => r.answers && r.answers.length);
  if (ans.length){
    console.log('');
    console.log(`AFTER HIS ANSWERS (${ans.length} recordings asked tap or meter; the answer taken from the truth):`);
    summary(rows.map(r => Object.assign({}, r.after || r, { key: r.key, fk: r.fk }))).forEach(l => console.log('  ' + l));
  }
  const j = opt('--json');
  if (j) writeFileSync(j, JSON.stringify(rows, null, 1));
  console.log(`quick-song-card-report: ${rows.length} recordings in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
