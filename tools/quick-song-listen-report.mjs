#!/usr/bin/env node
/* quick-song-listen-report.mjs — how well the quick song page places the chords in time (teacher-quicksong-listen.js,
   quick songs stage 3, 2026-12-10), measured on the site's PUBLIC backing tracks (audio/) against their own practice
   cards, as the research did (test2-no-beat-grid.py, results-2026-12-09.txt). A REPORT, not a check: it needs ffmpeg
   and a few minutes, so checks.mjs does not run it (tools/quick-song-listen-sim.mjs is the check, on synthesized sound).

     node tools/quick-song-listen-report.mjs                 the per-song table and the confidence table
     node tools/quick-song-listen-report.mjs --only luna     one or more songs (keys below)
     node tools/quick-song-listen-report.mjs --py            the research's own features (ffmpeg to 22,050 Hz mono, an
                                                             8,192-point FFT every 1,024, the energy gate off: the
                                                             research had none): proves the port, number for number
     node tools/quick-song-listen-report.mjs --json <file>   also write every number to a file

   The CODE is the page's own: teacher-quicksong-listen.js run in a bare Node vm (its maths is pure). The audio: ffmpeg
   decodes each mp3 to 32-bit float PCM at the file's own rate and channels (Node has no mp3 decoder), the way the
   page's sbDecode hands the levelled copy over. The TRUTH: each card's chords on its track's bar grid (SNIPPET_TRACKS,
   CLASS_ACTIVITIES, loaded from the repo as tools/beat-audit.py loads them), one chord per beat (the research's
   truth_units and bar_starts); the score is the share of the card's 0.25 s steps whose placed chord is the true one.
   The chart given is the card's chord ORDER (adjacent repeats merged), as the research gave it.

   CONFIDENCE TABLE: for each song, tqlPlace's conf for the right chart and for wrong ones: each of the 7 other songs'
   charts, the chart without its intro (the chords of the card's first section), and the chart without one repeat (its
   "Chorus 2", else "Verse 2", else one pass of the first repeated section after the intro), each with the share of
   steps placed right. TQL_MIN_CONF is chosen from it. Made-up data only: public tracks, no student data. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ONLY = [];
args.forEach((a, i) => { if (args[i - 1] === '--only') ONLY.push(...a.split(',')); });
const PY = args.includes('--py');
/* The research's eight songs, their cards and its numbers (results-2026-12-09.txt, second test). */
const PICK = [['let-it-be', 'ca-62', 93], ['sweet-child-o-mine', 'ca-33', 89], ['the-cure', 'ca-30', 62], ['seven-nation-army', 'ca-31', 84],
  ['luna', 'ca-32', 91], ['house-of-the-rising-sun', 'ca-60', 99], ['de-colores', 'ca-61', 99], ['cielito-lindo', 'ca-76', 100]];

/* ── the page's code, as it is ── */
export function loadListen(root = ROOT){
  const box = { Math, Float32Array, Float64Array, Uint8Array, Uint32Array, Int32Array, Map, Set, Array, Object, Number, String, JSON };
  vm.createContext(box);
  vm.runInContext(readFileSync(join(root, 'teacher-quicksong-listen.js'), 'utf8'), box, { filename: 'teacher-quicksong-listen.js' });
  /* top-level consts are not properties of the context: read them out */
  Object.assign(box, vm.runInContext('({ TQL_STEP, TQL_MIN_CONF, TQL_MIN_STEPS })', box));
  return box;
}

/* ── the site's tracks and cards (dump.js's loader) ── */
function siteData(){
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
/* Per beat: the chord (or null) and which section (and pass) wrote it: the research's truth_units. */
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
/* np.round is half-to-even; the research used Python's int(round()) on floats: the same for these cards. */
function barStarts(tr, nbars){
  const bt = tr.barTimes || [], off = (tr.fileOffset || {}).src || 0, bar = tr.beatsPerBar * 60 / tr.feltBpm, out = [];
  for (let n = 0; n <= nbars; n++){
    let t;
    if (bt.length >= 2) t = n < bt.length ? bt[n] : bt[bt.length - 1] + (n - bt.length + 1) * (bt[bt.length - 1] - bt[0]) / (bt.length - 1);
    else t = tr.anchor + n * bar;
    out.push(t + off);
  }
  return out;
}
function merged(names){ const out = []; for (const n of names) if (n && (!out.length || out[out.length - 1] !== n)) out.push(n); return out; }

export function decode(path){
  if (PY){
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
    if (r.status !== 0) throw new Error('ffmpeg could not decode ' + path);
    return { chans: [new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length / 4)], fs: 22050 };
  }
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

/* The share of the card's steps where the placed chord is the true one (the research's score). */
export function score(L, res, tokens, truthAt, N){
  let ok = 0, n = 0;
  for (let k = 0; k < N; k++){
    const tr = truthAt((k + 0.5) * L.TQL_STEP);
    if (!tr) continue;
    n++;
    if (!res.times) continue;
    const t = k * L.TQL_STEP;
    if (t >= res.end) continue;
    let i = -1;
    for (let j = 0; j < res.times.length; j++) if (res.times[j] <= t + 1e-6) i = j; else break;
    if (i >= 0 && tokens[i] === tr) ok++;
  }
  return { ok, n, pct: n ? 100 * ok / n : 0 };
}

/* The eight songs with their truth and their charts (right, without the intro, without one repeat). */
export function prepareSongs(){
  const { tracks, acts } = siteData();
  const songs = [];
  for (const [key, cid, py] of PICK){
    const tr = tracks[key], card = acts.find(a => a && a.id === cid);
    if (!tr || !card || !card.card) throw new Error('no track or card for ' + key);
    const secs = secsOf(card.card), upb = tr.beatsPerBar, { U, W, nbars } = truthUnits(secs, upb), bs = barStarts(tr, nbars);
    const truthAt = t => {
      if (t < bs[0] || t >= bs[bs.length - 1]) return null;
      let b = 0; while (b + 1 < bs.length && bs[b + 1] <= t) b++;
      b = Math.min(b, nbars - 1);
      const u = Math.min(upb - 1, Math.floor((t - bs[b]) / (bs[b + 1] - bs[b]) * upb));
      return U[b * upb + u];
    };
    /* the variants: the intro's units, one repeat's units */
    const intro = '0:';
    let rep = secs.findIndex(s => /^Chorus 2\b/i.test(s.label));
    let repTag = rep >= 0 ? rep + ':' : null;
    if (rep < 0){ rep = secs.findIndex(s => /^Verse 2\b/i.test(s.label)); repTag = rep >= 0 ? rep + ':' : null; }
    if (rep < 0){ rep = secs.findIndex((s, i) => i > 0 && s.reps >= 2); repTag = rep >= 0 ? rep + ':' + (secs[rep].reps - 1) : null; }
    const without = tag => merged(U.filter((n, i) => !(W[i] && (tag.endsWith(':') ? W[i].startsWith(tag) : W[i] === tag))));
    songs.push({ key, cid, py, tr, secs, truthAt, right: merged(U), noIntro: without(intro), noRepeat: repTag ? without(repTag) : null,
      repLabel: rep >= 0 ? secs[rep].label + (repTag.endsWith(':') ? '' : ' (one pass)') : '', introStart: bs[0], introLabel: secs[0].label });
  }
  return songs;
}

export async function report(){
  const L = loadListen();
  const songs = prepareSongs();
  const want = ONLY.length ? songs.filter(s => ONLY.includes(s.key)) : songs;
  const rows = [];
  for (const s of want){
    const t0 = Date.now();
    const { chans, fs } = decode(join(ROOT, s.tr.src));
    const t1 = Date.now();
    const feat = L.tqlFeatures(chans, fs, PY ? { rate: 22050, nfft: 8192, hop: 1024, gateDb: Infinity } : undefined);
    const t2 = Date.now();
    const place = toks => { const r = L.tqlPlace(feat, toks); return { r, sc: score(L, r, toks, s.truthAt, feat.N) }; };
    const right = place(s.right);
    const t3 = Date.now();
    const row = { key: s.key, card: s.cid, py: s.py, fs, sec: Math.round(feat.sec), chords: s.right.length, ok: right.sc.ok, n: right.sc.n, pct: right.sc.pct,
      conf: right.r.conf, featMs: t2 - t1, placeMs: t3 - t2, others: [], noIntro: null, noRepeat: null };
    for (const o of songs) if (o !== s){ const p = place(o.right); row.others.push({ key: o.key, conf: p.r.conf, pct: p.sc.pct }); }
    { const p = place(s.noIntro); row.noIntro = { conf: p.r.conf, pct: p.sc.pct, chords: s.noIntro.length, first: p.r.times ? p.r.times[0] : null }; }
    if (s.noRepeat){ const p = place(s.noRepeat); row.noRepeat = { conf: p.r.conf, pct: p.sc.pct, chords: s.noRepeat.length, label: s.repLabel }; }
    rows.push(row);
    console.log(`${s.key.padEnd(24)} ${s.cid}  ${String(row.sec).padStart(3)} s ${String(row.chords).padStart(3)} chords | placed right ${String(row.ok).padStart(4)} of ${String(row.n).padStart(4)} steps = ${row.pct.toFixed(0).padStart(3)}% (research ${s.py}%, ${row.pct.toFixed(0) - s.py >= 0 ? '+' : ''}${(row.pct.toFixed(0) - s.py)}) | conf ${row.conf.toFixed(3)} | features ${row.featMs} ms, placement and its 16 shuffles ${row.placeMs} ms`);
  }
  return rows;
}

function table(rows, minConf){
  console.log('\nCONFIDENCE (tqlPlace conf; in brackets the share of steps placed right):');
  console.log('song                      right         other songs\' charts (min / max)     no intro          no repeat');
  for (const r of rows){
    const oc = r.others.map(o => o.conf), best = r.others.reduce((a, o) => o.conf > a.conf ? o : a, r.others[0] || { conf: 0, key: '' });
    console.log(`${r.key.padEnd(24)}  ${r.conf.toFixed(3)} [${r.pct.toFixed(0)}%]   ${Math.min(...oc).toFixed(3)} / ${Math.max(...oc).toFixed(3)} (max: ${best.key})`.padEnd(88)
      + `${r.noIntro.conf.toFixed(3)} [${r.noIntro.pct.toFixed(0)}%]   ` + (r.noRepeat ? `${r.noRepeat.conf.toFixed(3)} [${r.noRepeat.pct.toFixed(0)}%] (${r.noRepeat.label})` : '(none)'));
  }
  const right = rows.map(r => r.conf), others = rows.flatMap(r => r.others.map(o => o.conf));
  const pass = right.filter(c => c >= minConf).length, refused = others.filter(c => c < minConf).length;
  const ni = rows.filter(r => r.noIntro.conf >= minConf).length, nr = rows.filter(r => r.noRepeat && r.noRepeat.conf >= minConf).length;
  console.log(`\nAt TQL_MIN_CONF ${minConf}: right charts kept ${pass} of ${right.length} (lowest ${Math.min(...right).toFixed(3)}); other songs' charts refused ${refused} of ${others.length} (highest ${Math.max(...others).toFixed(3)});`
    + ` no intro kept ${ni} of ${rows.length}; no repeat kept ${nr} of ${rows.filter(r => r.noRepeat).length}.`);
}

if (import.meta.url === `file://${process.argv[1]}` || resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)){
  const t0 = Date.now();
  const rows = await report();
  const L = loadListen();
  const real = rows.filter(r => ['let-it-be', 'sweet-child-o-mine', 'the-cure', 'seven-nation-army', 'luna'].includes(r.key));
  const sum = (a, k) => a.reduce((x, r) => x + r[k], 0);
  if (real.length) console.log(`\nFive real band recordings: ${sum(real, 'ok')} of ${sum(real, 'n')} steps = ${(100 * sum(real, 'ok') / sum(real, 'n')).toFixed(0)}% (research 4175 of 5039 = 83%).`);
  console.log(`Within 3 points of the research: ${rows.filter(r => Math.abs(Math.round(r.pct) - r.py) <= 3).length} of ${rows.length} songs.`);
  table(rows, L.TQL_MIN_CONF);
  const j = opt('--json');
  if (j) writeFileSync(j, JSON.stringify(rows, null, 1));
  console.log(`quick-song-listen-report: ${rows.length} songs in ${((Date.now() - t0) / 1000).toFixed(0)} s${PY ? ' (the research\'s features: --py)' : ''}`);
}
