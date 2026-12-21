/* Score labelled CHANGE UP takes (2026-12-14): the teacher's own takes from the TEST TAKES page (#test-takes, coach-recordings.js), each
   one round of Change Up at a change every 2 beats, 60 BPM, on a known loop, played a known way (its `answerKey`).

     node tools/mic-sim/cu-takes.mjs [folder] [--json=<file>] [--root=<site folder>] [--map=<ms>]
     node tools/mic-sim/cu-takes.mjs --make-fake=<folder> [--seed=<n>] [--root=<site folder>]

   [folder] holds the takes: the J01.wav / J01.json pairs local-takes-in.mjs copied (default: `Claude outputs/takes-anon/` in the main
   checkout), or the downloaded take-cu-*.wav / .json pairs themselves. Only a JSON with game 'cu', testTake: true and an answerKey is
   read; every other file in the folder (the student takes, T01..., and Jonathan's older J takes) is left alone, unopened past that test.
   It prints counts and take numbers only.

   The answer key, per change, from the kind (coach-recordings.js TT_KINDS):
     right, soft, allSix   the new chord was played                         -> the game should say right
     ahead                 the chord AFTER the new one was played           -> wrong chord. Split three ways by what ccResolvePend's
                           two rules do with that shape, worked out HERE from the shapes (closed-loop.mjs wrongClass, one ideal
                           reading per string), never by asking the game: no shared note (rule 1 catches it) / rule 2 (it should still
                           catch it) / passes both (the game lets it through BY DESIGN).
     behind                the old chord was played again (one change late) -> wrong chord. Split the same three ways (the played shape is
                           the old one); a change between a pair the game lets pass on purpose (E/Em, A/Am, C/Am, G/Em; ccResolvePend's
                           comment) is counted apart; neither loop has one.
   Two scores per kind and loop, changes / said right / wrong chord / no strum:
     saved    the verdicts the game gave while he played (the take's `expected`);
     replay   the take's audio played again through TODAY's site code in a vm (closed-loop.mjs makeSite: the real ccLoop, coachReadFrame,
              coachPitchReadings, ccResolvePend, Change Up as ccSetup() starts it, on the take's own loop), at the take's own mean frame
              time and mic delay setting, on the take's own clock (the recording's start, recClock 2; --map=<ms> moves it). A take that saved
              its looks (2026-12-18) is replayed on those instead (alignLooks; --even = evenly spaced frames all the same). "reproduced
              N of N" says how often the replay gives the saved verdict: the replay is only as good as that number (Part 2's hard stop:
              under 90%, stop and report).
   Then where the misses sit, per chord change (G>D, D>Em, ...), from the saved verdicts.

   --make-fake=<folder> writes made-up takes, one of each kind on each loop (ten), in the page's own format, for an end-to-end test of
   local-takes-in.mjs and this tool: a virtual student (student.mjs, quiet room, Chromebook mic) plays a round that the vm's site starts
   the way the page does (cc.testTake: ccPrepare, ccBeginStage, ccLoop, ccFinish's test-take branch, ccRecMeta), and the JSON is built
   by the page's own micRecTestDoc. right = steady, soft = softThumb, allSix = steady on six-string shapes (a muted string rings open),
   ahead / behind = steady reading the loop one chord early / late. Synthetic sound: proof the tools run, not a measurement. */
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeSite, shapeMidis, wrongClass } from './closed-loop.mjs';
import { readWav, prepare } from './replay-takes.mjs';
import { Student, MICS, SR, biquad, rng } from './student.mjs';

const args = process.argv.slice(2);
const bad = m => { console.error('cu-takes: ' + m); process.exit(2); };
const opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const IS_MAIN = !!process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (IS_MAIN) for (const a of args) if (a.startsWith('--') && a !== '--even' && !/^--(json|root|map|make-fake|seed)=/.test(a)) bad('unknown option ' + a);
const ROOT_OPT = opt('root') ? resolve(opt('root')) : null;

export const KINDS = ['right', 'soft', 'allSix', 'ahead', 'behind'];
const WANT = { right: 'right', soft: 'right', allSix: 'right', ahead: 'wrong', behind: 'held' };
const LENIENT = [['E', 'Em'], ['A', 'Am'], ['C', 'Am'], ['G', 'Em']];
const lenientPair = (a, b) => LENIENT.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

const HELPERS = `globalThis.__cu = {
  /* A replay by the take's own looks sets the mic's audio clock itself (ctxMs); null = the site's clock, as in closed-loop.mjs. */
  ctxMs: null,
  ownClock(){ const d = Object.getOwnPropertyDescriptor(__mic.ctx, 'currentTime'); Object.defineProperty(__mic.ctx, 'currentTime', { configurable: true, get(){ return __cu.ctxMs == null ? d.get.call(__mic.ctx) : __cu.ctxMs / 1000; } }); },
  diagrams(){ return JSON.stringify(Object.fromEntries(Object.entries(CHORD_DIAGRAMS).map(([k, v]) => [k, v.chord]))); },
  /* One round of a take, set up as ccPrepare + ccBeginStage leave Change Up (ccSetup() with no mode, the take's loop), then the real ccLoop. */
  start(o){
    setLang('en'); ccSetup();
    nrOffsetMs = o.lat;
    coachAnalyser = __mic.analyser; coachCtx = __mic.ctx; coachFrameBuf = new Float32Array(COACH_FFT); coachReadCtx = null;
    const classes = {};
    [...new Set(o.seq)].forEach(n => { classes[n] = chordMidis(n).map(m => ((m % 12) + 12) % 12); });
    const bad = Object.keys(classes).filter(n => !classes[n].length);
    if (bad.length) return JSON.stringify({ error: 'no shape for ' + bad.join(', ') });
    cc.openCheck = o.nine ? true : undefined;   // the check the take was played with: the new one (coach-opencheck.js; ccSetup turns it on since 2026-12-21) or the old vote
    Object.assign(cc, { chords: [...new Set(o.seq)], shapes: null, bpc: o.bpc, slots: o.seq.length, seq: o.seq, classes,
      ladder: false, stage: 0, stageLog: [], stageBpms: [o.bpm], evLog: [], onsetCount: 0, tempoLog: [], startBpms: [o.bpm], retimedStages: [], countIns: [],
      changes: o.changes.map(c => ({ beat: c.beat, from: c.from, to: c.to, result: null, pend: null })),
      beatMs: 60000 / o.bpm, roundLow: o.bpm, smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, prevOnsetT: -1e9, lastPitchT: 0, gridOffset: 0, lastBeat: -1,
      phase: 'countin', listenStart: o.listenStart });
    ccLoop();
    return JSON.stringify({ mode: cc.mode, span: ccSpanRule() });
  },
  go(){ if (cc && cc.phase === 'countin'){ cc.phase = 'play'; cc.firstPlayAt = performance.now(); } },
  /* Every chord check of the round as ccResolvePend made it (cu-chord-checks.mjs): which change, when its strum was, how far off, its readings. */
  checks: null,
  watch(){ const f = ccResolvePend; ccResolvePend = function(ch){ const p = ch.pend; f(ch); if (__cu.checks) __cu.checks.push({ i: cc.changes.indexOf(ch), t: p.t, dev: p.dev, readings: p.readings.slice() }); }; },
  taken(){ const a = JSON.stringify(__cu.checks); __cu.checks = []; return a; },
  end(){
    cc.changes.forEach(c => { if (c.pend) ccResolvePend(c); if (c.result === null && c.hold) ccHoldFinal(c); if (c.result === null) c.result = 'miss'; });
    const out = cc.changes.map(c => ({ verdict: c.result, readings: c.readings ? c.readings.length : null, heard: c.oc ? c.oc.heard : null, fit: c.oc ? c.oc.fit : null }));
    ccStop(); cc = null;
    return JSON.stringify(out);
  },
  /* --make-fake: a round started the way the TEST TAKES page starts one (ccTestStart, without the microphone): cc.testTake set, so
     ccPrepare reads the take's loop and ccFinish takes the test-take branch, which hands the round to testTakesRoundEnd (caught here). */
  startTest(chords, lat){
    setLang('en');
    testTakesRoundEnd = (tt, rec, meta) => { __cu.looks = rec ? rec.looks : []; __cu.done = { tt, meta: ccRecMeta(true) }; ccStop(); };
    __cu.done = null;
    ccSetup();   // the new check is on, as on the page (it opens on "New check"); makeFake's tt says so
    cc.testTake = { row: 0, kind: 'x', loop: 'x', chords: chords.slice() };
    cc.rateIdx = CC_RATES.findIndex(r => r.id === 'half'); cc.bpm = 60;
    nrOffsetMs = lat;
    coachAnalyser = __mic.analyser; coachCtx = __mic.ctx; coachFrameBuf = new Float32Array(COACH_FFT); coachReadCtx = null;
    ccPrepare(false); ccBeginStage();
    return JSON.stringify({ chords: cc.chords, seq: cc.seq, bpc: cc.bpc, slots: cc.slots, beatMs: cc.beatMs, listenStartMs: cc.listenStart });
  },
  key(){ return cc ? cc.phase + '|' + cc.listenStart : (__cu.done ? 'done' : 'none'); },
  testDoc(rec, tt, iso){
    return JSON.stringify(micRecTestDoc(rec, __cu.done.meta, tt, new Date(iso)));
  }
};`;

let siteMemo = null;
function site(){
  if (!siteMemo){ siteMemo = makeSite(null, 'base', null, false, ROOT_OPT); siteMemo.run(HELPERS); siteMemo.run('__cu.ownClock(); __cu.watch()'); }
  return siteMemo;
}
let diagMemo = null;
export function midisOf(name){
  diagMemo = diagMemo || JSON.parse(site().run('__cu.diagrams()'));
  if (!diagMemo[name]) throw new Error('cu-takes: no diagram for ' + name);
  return shapeMidis(diagMemo[name]);
}

/* What was played on each change, from the kind and the loop (never from the game). */
export function answerFor(kind, loop, from, to){
  const want = WANT[kind];
  if (want === 'right') return { truth: 'right', played: to };
  if (want === 'held'){
    const midis = Object.fromEntries([from, to].map(n => [n, midisOf(n)]));
    return { truth: 'held', played: from, cls: lenientPair(from, to) ? 'lenient' : wrongClass(midis, from, to, from) };
  }
  const k = loop.indexOf(to), played = loop[(k + 1) % loop.length];
  const midis = Object.fromEntries([from, to, played].map(n => [n, midisOf(n)]));
  const cls = wrongClass(midis, from, to, played);
  return { truth: 'wrong', played, cls, byDesign: cls === 'design' };
}

/* The test takes in a folder: a JSON with game 'cu', testTake: true and an answerKey, and its .wav beside it. */
export function loadTakes(folder){
  const out = [];
  const files = readdirSync(folder).filter(f => /\.json$/i.test(f)).sort();
  for (const f of files){
    const wavFile = join(folder, f.replace(/\.json$/i, '.wav'));
    if (!existsSync(wavFile)) continue;
    let d;
    try { d = JSON.parse(readFileSync(join(folder, f), 'utf8')); } catch (e){ continue; }
    if (!d || d.game !== 'cu' || d.testTake !== true || !KINDS.includes(d.answerKey) || !Array.isArray(d.expected) || !d.expected.length) continue;
    if ('uid' in d || 'name' in d || 'email' in d) bad('a test take holding a uid, name or email: stopped, nothing scored');
    const loop = String(d.loopChords || d.progression || '').split('-').filter(Boolean);
    out.push({ id: /^J\d+\.json$/.test(f) ? f.replace(/\.json$/, '') : 'take ' + (out.length + 1), d, loop, wavFile });
  }
  return out;
}

/* The take's own looks (coach-recordings.js micRecTestLooks, 2026-12-18), lined up with its recording: for each look, which sample of the
   recording was the newest one the game had. The mic's audio clock says so to within a shift, and on Jonathan's laptop that shift GROWS
   through a take, always by whole 128-sample blocks (see the README; in Chrome
   with a file as the mic it stays 0). So the path of shifts, in blocks, never going back up, is the one whose levels are nearest the
   levels the game read, over the whole take at once (a shortest path: BEND is the price of a change of shift). Only looks one level
   window covers are compared (coachReadFrame: up to 1024 new samples). Levels only: no verdict is read here.
   Returns { end: [sample per look], lost: the shift gained in samples, err: the middle level difference, exact: the share of compared
   looks within 1% }, or null for a take with no looks. */
const LOOK_WIN = 1024, BLOCK = 128, LOOK_UP = 24, LOOK_DOWN = 160, BEND = 0.3, LOOK_MAX_ERR = 0.08;
export function alignLooks(d, proc){
  const L = d.looks;
  if (!L || !Array.isArray(L.t) || L.t.length < 100 || L.ctx.length !== L.t.length || L.hf.length !== L.t.length) return null;
  const sum = new Float64Array(proc.length + 1);
  for (let i = 0; i < proc.length; i++){ const x = i ? proc[i] - proc[i - 1] : 0; sum[i + 1] = sum[i] + x * x; }
  const n = L.t.length, M = LOOK_UP + LOOK_DOWN + 1, shiftOf = m => (LOOK_UP - m) * BLOCK;
  const off = (k, m) => {
    const end = L.ctx[k] + shiftOf(m);
    if (end - LOOK_WIN < 1 || end > proc.length) return 0.5;
    const h = Math.sqrt(Math.max(0, sum[end] - sum[end - LOOK_WIN]) / LOOK_WIN);
    return h > 0 ? Math.min(0.5, Math.abs(Math.log(h / L.hf[k]))) : 0.5;
  };
  /* (not the last looks, past the sound the recorder had been handed: they keep the shift before them) */
  const use = k => k > 0 && L.ctx[k] <= proc.length && L.ctx[k] >= L.ctx[k - 1] && L.ctx[k] - L.ctx[k - 1] <= LOOK_WIN && L.hf[k] > 0;
  let cost = new Float64Array(M);
  const back = [];
  for (let k = 0; k < n; k++){
    const next = new Float64Array(M), from = new Uint8Array(M), u = use(k);
    let low = Infinity, lowAt = 0;
    for (let m = 0; m < M; m++){
      const stay = cost[m], bend = low + BEND;
      if (k && bend < stay){ next[m] = bend; from[m] = lowAt; } else { next[m] = stay; from[m] = m; }
      if (cost[m] < low){ low = cost[m]; lowAt = m; }
      if (u) next[m] += off(k, m);
    }
    cost = next; back.push(from);
  }
  let m = cost.indexOf(Math.min(...cost));
  const path = new Array(n);
  for (let k = n - 1; k >= 0; k--){ path[k] = m; m = back[k][m]; }
  const e = [];
  for (let k = 0; k < n; k++) if (use(k)) e.push(off(k, path[k]));
  e.sort((a, b) => a - b);
  return { end: path.map((x, k) => L.ctx[k] + shiftOf(x)), lost: (path[n - 1] - path[0]) * BLOCK, err: e.length ? e[e.length >> 1] : Infinity, exact: e.filter(x => x < 0.01).length / Math.max(1, e.length) };
}

/* The site's mic filters as a browser runs them: the Q of a Web Audio lowpass or highpass is in DECIBELS (the spec's alpha_Q_dB), so the
   site's 0.7 is a plain Q of 1.084. The bench's shared biquad() takes the plain Q and is given 0.7 everywhere else in this folder, which
   reads the strum detector's HF level about 20% under the game's (measured on takes recorded in Chrome, 2026-12-18). Put right here only. */
const webQ = db => Math.pow(10, db / 20);
const chainOf = s => Object.assign({}, s.chain, { hpQ: webQ(s.chain.hpQ), lpQ: webQ(s.chain.lpQ) });

/* How well a WAV fits a take's looks (take-report.mjs pairs files that lost their names by it). */
export function fitOf(d, wav){ return alignLooks(d, prepare(wav, Number(d.srcSampleRate) || wav.sr, chainOf(site()))) || { exact: 0, err: Infinity }; }

/* Replays one take through today's site code. Returns one { verdict, readings } per change in d.expected order. */
/* `probe` (cu-chord-checks.mjs): called with every chord check as the round makes it, `sample` = where its strum starts in the processed
   sound `proc`. */
export function replay(tk, mapMs, even, probe, nine){
  const s = site(), d = tk.d, bpc = d.bpc > 0 ? d.bpc : 2, bpm = Number(d.bpm) || 60, beat = 60000 / bpm;
  const exp = d.expected.slice().sort((a, b) => a.t - b.t);
  const listen = exp[0].t - bpc * beat;
  const changes = exp.map(e => ({ beat: Math.round((e.t - listen) / beat), from: e.from, to: e.to }));
  const seq = [changes[0].from].concat(changes.map(c => c.to));
  const cin = Array.isArray(d.countInBeats) && d.countInBeats[0] >= 1 && d.countInBeats[0] <= 4 ? d.countInBeats[0] : 4;
  const wav = readWav(tk.wavFile), srcRate = Number(d.srcSampleRate) || wav.sr, proc = prepare(wav, srcRate, chainOf(s));
  s.reset();
  s.mic.proc = proc; s.mic.upTo = proc.length; s.mic.sr = srcRate; s.mic.offsetMs = mapMs;
  s.clock.now = listen - cin * beat;
  s.run('__cu.checks = ' + (probe ? '[]' : 'null'));
  const see = () => { if (!probe) return; for (const c of JSON.parse(s.run('__cu.taken()'))) probe(Object.assign(c, { e: exp[c.i], sample: Math.round((c.t - s.mic.offsetMs) / 1000 * srcRate), proc, rate: srcRate, raw: wav })); };
  const r = JSON.parse(s.run(`__cu.start(${JSON.stringify({ lat: d.micLatencyMs, bpc, bpm, listenStart: listen, changes, seq, nine: nine == null ? d.chordCheck === 'nine' : nine })})`));
  if (r.error) throw new Error('cu-takes: ' + r.error);
  if (r.mode !== 'open' || r.span) throw new Error('cu-takes: the vm did not start Change Up (mode ' + r.mode + ')');
  /* A take that saved its looks is replayed on them: the site's clock and the sound it sees are the live game's own at every look. */
  const fit = even ? null : alignLooks(d, proc);
  tk.looks = fit && { err: fit.err, exact: fit.exact, lostMs: fit.lost / srcRate * 1000, used: fit.err <= LOOK_MAX_ERR };
  if (tk.looks && tk.looks.used){
    const L = d.looks;
    let going = false;
    for (let k = 0; k < L.t.length; k++){
      s.clock.now = L.t[k];
      s.mic.offsetMs = mapMs + L.t[k] - fit.end[k] / srcRate * 1000;
      s.run('__cu.ctxMs = ' + L.ctx[k] / srcRate * 1000);
      if (!going && L.t[k] >= listen){ s.run('__cu.go()'); going = true; }
      s.tick(); see();
    }
    const got = JSON.parse(s.run('__cu.end()')); see();
    s.run('__cu.ctxMs = null');
    const byT = new Map(exp.map((e, k) => [e, got[k]]));
    return d.expected.map(e => byT.get(e));
  }
  const frameMs = Math.max(8, Math.min(120, Number(d.frameMeanMs) || 16.667));
  /* to just before the round's own end (ccLoop: slots x bpc + 1 beats), so every check, held verdict and miss has resolved as in the game */
  const end = listen + (seq.length * bpc + 0.9) * beat;
  let going = false;
  while (s.clock.now < end){
    s.clock.now += frameMs;
    if (!going && s.clock.now >= listen){ s.run('__cu.go()'); going = true; }
    s.tick(); see();
  }
  const got = JSON.parse(s.run('__cu.end()')); see();
  const byT = new Map(exp.map((e, k) => [e, got[k]]));
  return d.expected.map(e => byT.get(e));
}

const V = v => v === 'ok' ? 'right' : v === 'off' ? 'wrong' : 'miss';
function blank(){ return { n: 0, right: 0, wrong: 0, miss: 0 }; }
function add(row, v){ row.n++; row[V(v)]++; }
const pct = (a, n) => n ? Math.round(100 * a / n) + '%' : '-';

export function score(takes, mapMs, even){
  const rows = {}, perChange = {}, split = {}, takeRows = [];
  let same = 0, total = 0;
  for (const tk of takes){
    const re = replay(tk, mapMs, even);
    const key = tk.d.answerKey + '|' + tk.loop.join('-');
    const R = rows[key] || (rows[key] = { kind: tk.d.answerKey, loop: tk.loop.join('-'), takes: 0, saved: blank(), replay: blank(), same: 0 });
    R.takes++;
    let tSame = 0;
    tk.d.expected.forEach((e, i) => {
      const ans = answerFor(tk.d.answerKey, tk.loop, e.from, e.to), rv = re[i] && re[i].verdict;
      add(R.saved, e.verdict); add(R.replay, rv);
      if (V(rv) === V(e.verdict)){ R.same++; same++; tSame++; }
      total++;
      const pc = perChange[e.from + '>' + e.to + '|' + tk.loop.join('-')] || (perChange[e.from + '>' + e.to + '|' + tk.loop.join('-')] = { change: e.from + '>' + e.to, loop: tk.loop.join('-'), kinds: {} });
      add(pc.kinds[tk.d.answerKey] || (pc.kinds[tk.d.answerKey] = blank()), e.verdict);
      if (ans.truth === 'wrong' || ans.truth === 'held'){
        const sk = tk.d.answerKey + '|' + ans.cls;
        const S = split[sk] || (split[sk] = { saved: blank(), replay: blank(), cases: {} });
        add(S.saved, e.verdict); add(S.replay, rv);
        const c = `${e.from}>${e.to} playing ${ans.played}`; S.cases[c] = (S.cases[c] || 0) + 1;
      }
    });
    takeRows.push({ id: tk.id, looks: tk.looks, kind: tk.d.answerKey, loop: tk.loop.join('-'), changes: tk.d.expected.length, reproduced: tSame,
      saved: tk.d.expected.map(e => V(e.verdict)), replay: re.map(v => V(v && v.verdict)) });
  }
  return { rows, perChange, split, takes: takeRows, reproduced: [same, total] };
}

function print(res, log){
  const order = (a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.loop.localeCompare(b.loop);
  const head = '   kind     loop          takes changes |  said right  wrong chord  no strum | should say';
  const line = (R, S) => `   ${R.kind.padEnd(8)} ${R.loop.padEnd(13)} ${String(R.takes).padStart(5)} ${String(S.n).padStart(7)} |  ${String(S.right).padStart(10)}  ${String(S.wrong).padStart(11)}  ${String(S.miss).padStart(8)} | ${WANT[R.kind] === 'right' ? 'right' : 'wrong chord'}`;
  const rows = Object.values(res.rows).sort(order);
  log('\n== SAVED: what the game said while he played');
  log(head); rows.forEach(R => log(line(R, R.saved)));
  log(`\n== REPLAY: the same audio through today's site code (vm). Reproduced ${res.reproduced[0]} of ${res.reproduced[1]} changes (${pct(res.reproduced[0], res.reproduced[1])})`);
  log(head); rows.forEach(R => log(line(R, R.replay) + `   (reproduced ${R.same} of ${R.saved.n})`));
  const names = { none: 'no shared note (rule 1 catches it)', rule2: 'rule 2 (it should still catch it)', design: 'passes both (by design)',
    lenient: 'a pair the game lets pass on purpose' };
  for (const kind of ['ahead', 'behind']){
    if (!Object.keys(res.split).some(k => k.startsWith(kind + '|'))) continue;
    log(kind === 'ahead' ? '\n== AHEAD (another chord), split by what the two rules do with the played shape (worked out from the shapes, never by asking the game)'
      : '\n== BEHIND (the old chord kept), split the same way');
    for (const c of ['none', 'rule2', 'design', 'lenient']){
      const S = res.split[kind + '|' + c]; if (!S) continue;
      log(`   ${names[c].padEnd(36)} caught (wrong chord) saved ${S.saved.wrong} of ${S.saved.n}, replay ${S.replay.wrong} of ${S.replay.n}   [${Object.entries(S.cases).map(([x, n]) => x + (n > 1 ? ' x' + n : '')).join('; ')}]`);
    }
  }
  log('\n== PER CHORD CHANGE (saved verdicts): right / wrong chord / no strum, per kind');
  Object.values(res.perChange).sort((a, b) => a.loop.localeCompare(b.loop) || a.change.localeCompare(b.change)).forEach(pc => {
    log(`   ${pc.loop.padEnd(13)} ${pc.change.padEnd(7)} ` + KINDS.filter(k => pc.kinds[k]).map(k => `${k} ${pc.kinds[k].right}/${pc.kinds[k].wrong}/${pc.kinds[k].miss}`).join('   '));
  });
  log('\n== per take (saved -> replay, r = right, w = wrong chord, - = no strum)');
  const ch = v => v === 'right' ? 'r' : v === 'wrong' ? 'w' : '-';
  res.takes.forEach(t => log(`   ${t.id.padEnd(8)} ${t.kind.padEnd(7)} ${t.loop.padEnd(13)} ${t.saved.map(ch).join('')}  ->  ${t.replay.map(ch).join('')}   reproduced ${t.reproduced} of ${t.changes}   ${!t.looks ? 'even frames' : t.looks.used ? `its own looks (levels equal to 1% on ${Math.round(t.looks.exact * 100)}% of them; recording ${Math.round(t.looks.lostMs)} ms short by the end)` : `LOOKS DO NOT FIT the recording (${(t.looks.err * 100).toFixed(1)}%): even frames`}`));
}

/* ── --make-fake ── */
const LOOPS = [{ id: 'loop1', chords: ['G', 'D', 'Em', 'C'] }, { id: 'loop2', chords: ['Am', 'Dm', 'C', 'F'] }];
function pcm16(x){
  const out = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++){ const v = Math.max(-1, Math.min(1, x[i])); out[i] = v < 0 ? v * 32768 : v * 32767; }
  return out;
}
function writeWav16(file, pcm, sr){
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  for (let i = 0; i < pcm.length; i++) b.writeInt16LE(pcm[i], 44 + i * 2);
  writeFileSync(file, b);
}
function makeFake(dirOut, seed){
  mkdirSync(dirOut, { recursive: true });
  const s = site(), lagMs = 70, lat = 50, device = MICS.chromebook;
  let n = 0;
  for (const loop of LOOPS) for (const kind of KINDS){
    s.reset();
    const START = 1000, cap = SR * 40;
    const air = new Float32Array(cap), raw = new Float32Array(cap), proc = new Float32Array(cap);
    s.mic.proc = proc; s.mic.upTo = 0;
    const devHp = device.hp ? biquad('highpass', device.hp, 0.7) : x => x;
    const ch = chainOf(s), hp = biquad('highpass', ch.hp, ch.hpQ), lp = biquad('lowpass', ch.lp, ch.lpQ);
    const student = new Student(kind === 'soft' ? 'softThumb' : 'steady', { room: 'quiet', lagMs, seed: seed * 101 + n });
    let rendered = 0, beepsDone = 0;
    /* The audio reaches the page in 10 ms lumps (a Windows laptop's), so a look's newest sound is up to 10 ms old; its looks are saved as the page saves them. */
    const lump = () => { const c = Math.floor(s.clock.now / 10) * 10; s.mic.offsetMs = s.clock.now - c; s.run('__cu.ctxMs = ' + c); };
    const pump = () => {
      const toS = Math.min(cap, Math.round(s.clock.now / 1000 * SR));
      for (; beepsDone < s.beeps.length; beepsDone++){
        const bp = s.beeps[beepsDone], s0 = Math.round((bp.atMs + lagMs) / 1000 * SR), m = Math.round(0.08 * SR);
        for (let i = 0; i < m && s0 + i < cap; i++) if (s0 + i >= rendered) air[s0 + i] += 0.03 * Math.pow(0.0025, i / m) * Math.sin(2 * Math.PI * bp.freq * i / SR);
      }
      student.render(air, rendered / SR * 1000, toS / SR * 1000);
      for (let k = rendered; k < toS; k++){ let v = devHp(air[k]) * device.gain; v = v > 1 ? 1 : v < -1 ? -1 : v; raw[k] = v; proc[k] = lp(hp(v * s.chain.gain)); }
      rendered = toS; s.mic.upTo = toS;
    };
    s.clock.now = START; pump(); lump();
    const round = JSON.parse(s.run(`__cu.startTest(${JSON.stringify(loop.chords)}, ${lat})`));
    /* the chords in the student's hands, from the diagrams (never the game's chordMidis); allSix: every string, a muted one ringing open */
    const OPEN = [40, 45, 50, 55, 59, 64];
    const six = name => { diagMemo = diagMemo || JSON.parse(s.run('__cu.diagrams()')); return diagMemo[name].slice().sort((a, b) => b[0] - a[0]).map(([st, f]) => OPEN[6 - st] + (f === 'x' || f == null || f === '' ? 0 : Number(f))); };
    const midis = Object.fromEntries(round.chords.map(c => [c, kind === 'allSix' ? six(c) : midisOf(c)]));
    /* ahead: each slot plays the chord after the one shown (the last slot wraps round the loop); behind: the chord before it */
    const L = round.seq.length, after = k => k + 1 < L ? round.seq[k + 1] : loop.chords[(loop.chords.indexOf(round.seq[k]) + 1) % loop.chords.length];
    const seq = round.seq.map((c, k) => kind === 'ahead' ? after(k) : kind === 'behind' ? round.seq[Math.max(0, k - 1)] : c);
    student.play({ listenStartMs: round.listenStartMs, beatMs: round.beatMs, bpc: round.bpc, slots: round.slots, seq, midis });
    s.run('micRec = { live: true, n: 1, mode: "cu", lastFrameT: 0, frames: 0, frameSum: 0, frameMax: 0, looks: [] }; 0');
    const jit = rng(seed * 7919 + n);
    let guard = 0;
    for (let k; (k = s.run('__cu.key()')) !== 'done';){
      if (k === 'none') throw new Error('cu-takes: the fake round stopped without finishing');
      s.clock.now += (1000 / 60) * (0.85 + 0.3 * jit());
      pump(); lump(); s.tick();
      if (++guard > 200000) throw new Error('cu-takes: the fake round never ended');
    }
    const looks = JSON.parse(s.run('globalThis.__fl = __cu.looks || []; JSON.stringify(__fl)'));
    s.run('__cu.ctxMs = null; micRec = null; 0');
    const x = raw.subarray(0, rendered);
    const rec = { mode: 'cu', n: x.length, srcRate: SR, startMin: 0, firstPlay: null, ctx0: 0, perf0: 0, frames: 1, frameSum: 16.7, frameMax: 16.7, track: 'virtual student', settings: null, looks };
    const tt = { row: n, kind, loop: loop.id, chords: loop.chords.slice(), check: 'nine' };
    const when = new Date(Date.UTC(2026, 11, 14, 12, 0, n));
    const doc = JSON.parse(s.run(`__cu.testDoc(${JSON.stringify(rec)}, ${JSON.stringify(tt)}, ${JSON.stringify(when.toISOString())})`));
    doc.virtual = { student: kind === 'soft' ? 'softThumb' : 'steady', room: 'quiet', mic: 'chromebook', seed };
    writeWav16(join(dirOut, doc.wav), pcm16(x), doc.sampleRate);
    writeFileSync(join(dirOut, doc.wav.replace(/\.wav$/, '.json')), JSON.stringify(doc, null, 2));
    n++;
  }
  console.log(`cu-takes: wrote ${n} made-up test takes (one of each kind on each loop) to ${dirOut}`);
}

if (IS_MAIN){
  if (opt('make-fake')){ makeFake(resolve(opt('make-fake')), Number(opt('seed')) || 1); process.exit(0); }
  let folder = args.find(a => !a.startsWith('--'));
  if (!folder){
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
    folder = join(dirname(common), 'Claude outputs', 'takes-anon');
  }
  folder = resolve(folder);
  if (!existsSync(folder)) bad('no such folder');
  const mapMs = opt('map') == null ? 0 : Number(opt('map'));
  if (!isFinite(mapMs)) bad('--map takes a number of ms');
  const takes = loadTakes(folder);
  if (!takes.length) bad('no labelled Change Up test takes in the folder (a JSON with game "cu", testTake: true and an answerKey)');
  const kinds = {}; takes.forEach(t => { const k = t.d.answerKey + ' ' + t.loop.join('-'); kinds[k] = (kinds[k] || 0) + 1; });
  console.log(`cu-takes: ${takes.length} labelled Change Up takes (${Object.entries(kinds).map(([k, n]) => k + (n > 1 ? ' x' + n : '')).join(', ')}); site ${ROOT_OPT || 'this checkout'}; clock offset ${mapMs} ms`);
  const virtual = takes.filter(t => t.d.virtual).length;
  if (virtual) console.log(`   ${virtual} of them are MADE-UP takes (--make-fake): synthetic sound, not a measurement`);
  const nine = takes.filter(t => t.d.chordCheck === 'nine').length;
  if (nine) console.log(`   ${nine === takes.length ? 'ALL' : 'MIXED: ' + nine} judged live by the new nine-chord check (the one students have since 2026-12-21)${nine === takes.length ? '' : ': the counts below add both kinds'}`);
  const res = score(takes, mapMs, args.includes('--even'));
  print(res, console.log);
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(res, null, 1));
}
