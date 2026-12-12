#!/usr/bin/env node
/* fingerview-proof.mjs — Node proof of Finger View's data and engine (fingerview-core.js, fingerview-ui.js).
   No browser: the whole student app runs in a Node vm (tools/sim-app-page.mjs) with the view's two files loaded
   after it, exactly as fingerview-site-adapter.js loads them on the page.

     node tools/fingerview-proof.mjs              every proof (about 2 seconds)
     node tools/fingerview-proof.mjs --root <dir> a scratch copy of the site (a planted fault)
     node tools/fingerview-proof.mjs --json       also one JSON line of every count (checks.mjs 1ge pins them)

   THE EXPECTED ANSWER IS WORKED OUT HERE, from the card's notes and the track's bar lines, without the engine or
   the site's timing functions (two readings that share a function agree even when it is wrong), by the rules
   tools/playalong-loop.mjs states:
     R1  bar k of a song starts at barTimes[k-1] seconds of the record-tempo file (past the last one, at the
         average bar); a track without barTimes: anchor + (k-1) x beatsPerBar x 60 / feltBpm
     R2  inside a bar the beats are evenly spaced
     R3  the slow file is the same recording stretched by trackBpm / trackBpmSlow (a one-file track has one clock)
     R4  a file's fileOffset (by its key: src, srcSlow, srcFull, srcFullSlow) is added to every bar line of it
   Separately, the engine is checked against the site's own pcLocate(): the note the engine lights is the note the
   card's cursor names.
   Exit 0: every proof holds. 1: one failed. 2: could not run. */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { appPage } from './sim-app-page.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i >= 0 && args[i + 1]) return args[i + 1]; const a = args.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ROOT = resolve(opt('root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const JSON_OUT = args.includes('--json');

let failed = 0;
const pins = {};
function line(ok, text) { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${text}`); }
function ofN(name, got, want, text) { pins[name] = got; line(got === want, `${got} of ${want} ${text}`); }

let page;
try {
  page = appPage(ROOT);
  for (const f of ['fingerview-core.js', 'fingerview-ui.js']) vm.runInContext(readFileSync(join(ROOT, f), 'utf8'), page.ctx, { filename: f });
} catch (e) { console.error('fingerview-proof: could not load the site: ' + (e && e.stack || e)); process.exit(2); }
const run = code => page.run(code);
const C = run('FV_CORE');
console.log(`fingerview-proof: ${ROOT}`);

/* ── R1-R4: the bar lines of one file, worked out here ── */
function fileKey(tr, slow, guitar) {
  if (guitar && tr.srcFull && tr.srcFullSlow) return slow ? 'srcFullSlow' : 'srcFull';
  return slow && tr.srcSlow ? 'srcSlow' : 'src';
}
function barLine(tr, k, slow, guitar) {
  const scale = slow && tr.srcSlow ? tr.trackBpm / tr.trackBpmSlow : 1;
  const off = (tr.fileOffset && typeof tr.fileOffset[fileKey(tr, slow, guitar)] === 'number') ? tr.fileOffset[fileKey(tr, slow, guitar)] : 0;
  let rec;
  if (Array.isArray(tr.barTimes) && tr.barTimes.length > 1) {
    const bt = tr.barTimes, last = bt.length - 1;
    rec = k - 1 <= last ? bt[k - 1] : bt[last] + (k - 1 - last) * (bt[last] - bt[0]) / last;
  } else rec = tr.anchor + (k - 1) * tr.beatsPerBar * 60 / tr.feltBpm;
  return rec * scale + off;
}
/* A note at `beat` beats into song bar `bar` (whole bars from 1), on that file's clock. */
function noteTime(tr, bar, beat, slow, guitar) {
  const bpb = tr.beatsPerBar;
  const k = bar + Math.floor(beat / bpb + 1e-9), inBar = beat - (k - bar) * bpb;
  const a = barLine(tr, k, slow, guitar), b = barLine(tr, k + 1, slow, guitar);
  return a + (b - a) * inBar / bpb;
}
/* Every note of every pass, from the card's notes only. */
function ownNotes(card) {
  const out = [];
  (card.sections || []).forEach((s, si) => {
    const notes = s.notes || [], reps = Math.max(1, s.reps || 1), bars = Math.max(1, s.bars || 1), from = Math.max(1, s.fromBar || 1);
    for (let rep = 0; rep < reps; rep++) {
      let beat = 0;
      notes.forEach((n, ni) => {
        out.push({ si, rep, ni, n, bar: from + rep * bars, beat });
        beat += n.beats > 0 ? n.beats : 1;
      });
    }
  });
  return out;
}
const LETTER_S = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
const OPEN_MIDI = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };

/* The view's clock for one stop and Guitar setting, through its own fvSetRootClock() (a bare view state: no DOM). */
function viewClock(id, stop, guitar) {
  return JSON.parse(run(`(() => {
    const ok = fvCanOpen(${JSON.stringify(id)});
    fvS = { ok, root: { dataset: {} }, stop: ${stop}, guitar: ${guitar}, hasFull: snippetHasFull(ok.L.tr), pos: 0 };
    /* The file is the one fvPlay() asks the song-file gate about: the gate is told "load first", so the press stops
       there, before any <audio>, with the path it would play in fvS.src. */
    const keepNeeds = songFileNeedsLoad, keepWait = songFileWaitThen;
    let asked = null;
    songFileNeedsLoad = src => { asked = src; return true; };
    songFileWaitThen = () => {};
    try { fvPlay(); } finally { songFileNeedsLoad = keepNeeds; songFileWaitThen = keepWait; }
    if (asked !== fvS.src) throw new Error('fvPlay() did not ask the song-file gate about the file it plays');
    const times = ok.T.events.map(e => fvTimeAt(e.at));
    const out = { src: fvS.src, slow: fvS.root.dataset.slow, rate: fvS.root.dataset.rate, times, edge0: fvS.win.edges[0], edgeN: fvS.win.edges[fvS.win.edges.length - 1] };
    fvS = null;
    return JSON.stringify(out);
  })()`));
}

/* Previewer on (the dev bypass), as the tools' pages sign in. */
run(`currentUser = { uid: 'dev-user', email: 'dev@test.local' }; true`);

/* ═══ 1. ca-10, the Seven Nation Army riff ═══ */
console.log('\n1. ca-10 "Seven Nation Army — The Riff"');
const raw10 = run(`window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10')`);
line(run(`caView(window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10')) === window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10')`), 'caView() of ca-10 on a fresh page is the card as written');
const tr10 = run(`SNIPPET_TRACKS[${JSON.stringify(raw10.card.track)}]`);
const pass = raw10.card.sections.flatMap(s => s.notes);
ofN('ca10.midi', pass.filter(n => n.midi === OPEN_MIDI[n.string] + n.fret).length, pass.length, 'notes with midi = open string + fret (E 40, A 45, D 50, G 55, B 59, e 64)');
const noteFiles = run('GUITAR_NOTE_FILES');
const midis = [...new Set(pass.map(n => n.midi))];
ofN('ca10.noteFiles', midis.filter(m => noteFiles[m] && existsSync(join(ROOT, noteFiles[m]))).length, midis.length, 'note files on disk (GUITAR_NOTE_FILES, what playNote() plays)');
const own10 = ownNotes(raw10.card);
const T10 = run(`fvCanOpen('ca-10').T`);
pins['ca10.events'] = T10.events.length;
line(T10.events.length === own10.length && own10.length === 84, `${T10.events.length} engine events, ${own10.length} notes worked out here (with repeats; 84 expected)`);
{
  let dot = 0, lane = 0, loc = 0;
  T10.events.forEach((e, i) => {
    const st = C.fvStateAt(T10, e.at, { travel: true, travelBars: 0.06, laneAhead: 2, laneBehind: 0.7 });
    const o = own10[i], want = { s: LETTER_S[o.n.string], f: o.n.fret };
    if (st.cur === i && st.dot && st.dot.k === 1 && C.samePlace(st.dot.to, want)) dot++;
    const on = st.lane.find(x => Math.abs(x.dx) < 1e-9);
    if (on && on.i === i && on.places.length === 1 && C.samePlace(on.places[0], want)) lane++;
    const pl = run(`(() => { const L = fvCanOpen('ca-10').L; return pcLocate(L, ${e.at} + 1e-7); })()`);
    if (pl && pl.si === o.si && pl.rep === o.rep && pl.ni === o.ni) loc++;
  });
  ofN('ca10.dot', dot, 84, "note starts where the engine's bright dot is that note's string and fret");
  ofN('ca10.lane', lane, 84, "note starts where that note's number is on the playhead, on its string's line");
  ofN('ca10.pcLocate', loc, 84, "note starts where the site's pcLocate() names the same note");
}
{
  let ring = 0, none = 0, lands = 0, moves = 0;
  for (let i = 0; i + 1 < T10.events.length; i++) {
    moves++;
    const a = T10.events[i], b = T10.events[i + 1];
    const st = C.fvStateAt(T10, a.at, { travel: true, travelBars: 0.06 });
    const same = C.samePlace(a.places[0], b.places[0]);
    if (!same && st.ring && C.samePlace(st.ring, b.places[0])) ring++;
    else if (same && !st.ring) none++;
    /* The travel: just before b the dot is on its way to b (or, the same place, sitting on it); at b it lands. */
    const tw = Math.min(0.06, (b.at - a.at) / 3);
    const mid = C.fvStateAt(T10, b.at - tw / 2, { travel: true, travelBars: 0.06 }).dot;
    const at = C.fvStateAt(T10, b.at, { travel: true, travelBars: 0.06 }).dot;
    const end = C.fvStateAt(T10, b.at - 1e-7, { travel: true, travelBars: 0.06 }).dot;
    /* With a long travel asked for, it is held to a third of the gap: still before that, moving after. */
    const gap = b.at - a.at, big = { travel: true, travelBars: 1 };
    const still = C.fvStateAt(T10, b.at - gap / 3 - 1e-6, big).dot, going = C.fvStateAt(T10, b.at - gap / 3 + 1e-6, big).dot;
    const third = still && still.k === 1 && C.samePlace(still.to, a.places[0]) && going && C.samePlace(going.to, b.places[0]) && (same || going.k < 0.01);
    if (mid && C.samePlace(mid.to, b.places[0]) && (same || (mid.k > 0 && mid.k < 1)) && end && end.k > 0.999 && C.samePlace(end.to, b.places[0])
        && at && at.k === 1 && C.samePlace(at.to, b.places[0]) && C.samePlace(at.from, b.places[0]) && third) lands++;
  }
  pins['ca10.ring'] = ring; pins['ca10.noRing'] = none;
  line(ring === 71 && none === 12 && moves === 83, `${moves} moves: the ring is on the next note's place ${ring} times and absent ${none} times (71 and 12 expected)`);
  ofN('ca10.lands', lands, 83, 'moves where the travel starts no earlier than a third of the gap, is under way just before the note and lands exactly on its start');
}
{
  const want0 = barLine(tr10, 1, false, false), wantN = barLine(tr10, 25, false, false);
  const fullN = barLine(tr10, 25, false, true);
  const v0 = viewClock('ca-10', 3, false), v1 = viewClock('ca-10', 3, true);
  const r3 = x => Math.round(x * 1000) / 1000;
  line(r3(want0) === 1.128 && r3(wantN) === 47.771 && r3(fullN) === 47.771 && Math.abs(v0.edge0 - want0) < 1e-3 && Math.abs(v0.edgeN - wantN) < 1e-3 && Math.abs(v1.edge0 - want0) < 1e-3 && Math.abs(v1.edgeN - fullN) < 1e-3,
    `bar 1 begins at ${r3(want0)} s and the 24 bars end at ${r3(wantN)} s (rhythm-down) / ${r3(fullN)} s (full), here and in the view's window`);
}
{
  let combos = 0, close = 0, total = 0, worst = 0;
  for (const guitar of [true, false]) for (let stop = 0; stop < 4; stop++) {
    const v = viewClock('ca-10', stop, guitar);
    const attrs = run(`pcStopAttrs(window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10').card, SNIPPET_TRACKS['seven-nation-army'], ${stop})`);
    const slow = /data-slow="1"/.test(attrs), rate = String(parseFloat(/data-rate="([^"]*)"/.exec(attrs)[1]));
    const src = run(`snippetSrc(SNIPPET_TRACKS['seven-nation-army'], ${slow}, ${guitar})`);
    if (v.src === src && v.rate === rate && (v.slow === '1') === slow) combos++;
    own10.forEach((o, i) => {
      total++;
      const d = Math.abs(v.times[i] - noteTime(tr10, o.bar, o.beat, slow, guitar));
      worst = Math.max(worst, d);
      if (d < 0.001) close++;
    });
  }
  ofN('ca10.stops', combos, 8, "speed stops x Guitar settings where the view's file and rate are snippetSrc()'s and pcStopAttrs()'s");
  ofN('ca10.timing', close, 672, `note starts (84 x 4 stops x 2 Guitar settings) on that file's clock within 1 ms of the arithmetic here (worst ${(worst * 1000).toFixed(3)} ms)`);
}

/* ═══ 2. Every single-note card ═══ */
console.log('\n2. Every practice card with single notes only');
{
  const ids = run(`window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card).map(a => a.id)`);
  let cards = 0, events = 0, ok = 0, refused = [];
  for (const id of ids) {
    const r = run(`(() => { const a = caView(window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)})); const L = pcLayout(a); const T = FV_CORE.fvTimeline(L); return { a, T, chords: T.hasChords, tr: L.tr }; })()`);
    if (r.chords) { continue; }
    cards++;
    const open = run(`!!fvCanOpen(${JSON.stringify(id)})`);
    if (!open) refused.push(id);
    const own = ownNotes(r.a.card);
    const v = open ? viewClock(id, 3, false) : null;
    r.T.events.forEach((e, i) => {
      events++;
      const o = own[i];
      if (!o) return;
      const st = C.fvStateAt(r.T, e.at, { travel: true, travelBars: 0.06 });
      const pl = run(`(() => { const L = pcLayout(caView(window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}))); return pcLocate(L, ${e.at} + 1e-7); })()`);
      const placeOk = e.kind === 'rest' ? (st.cur === -1 && !st.dot) : (st.cur === i && st.dot && C.samePlace(st.dot.to, { s: LETTER_S[o.n.string], f: o.n.fret }));
      const timeOk = v && Math.abs(v.times[i] - noteTime(r.tr, o.bar, o.beat, false, false)) < 0.001;
      if (placeOk && timeOk && pl && pl.si === o.si && pl.rep === o.rep && pl.ni === o.ni) ok++;
    });
  }
  pins['single.cards'] = cards; pins['single.events'] = events;
  line(refused.length === 0, `${cards} single-note cards, every one opens for a previewer${refused.length ? ' (refused: ' + refused.join(', ') + ')' : ''}`);
  ofN('single.ok', ok, events, "notes of every pass on them: the engine's dot, the site's pcLocate() and the note's time on the file (within 1 ms) all agree");
}

/* ═══ 3. The neck: every place read from the site's own drawing ═══ */
console.log('\n3. The neck');
{
  const r = JSON.parse(run(`(() => {
    fvS = { ok: fvCanOpen('ca-10') };
    fvBuildNeck(() => {});
    const places = fvS.neck.places, maxFret = fvS.neck.maxFret;
    fvS = null;
    return JSON.stringify({ places, maxFret });
  })()`));
  const all = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= r.maxFret; f++) all.push({ s, f });
  const svg = run(`trainerFretboardSvg({ maxFret: ${r.maxFret}, fretNumbers: false, dots: ${JSON.stringify(all)} }, { theme: 'web' })`);
  const circ = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].slice(-all.length);
  const k = run('FV_NECK.w') / 900, x0 = run('FV_NECK.x'), y0 = run('FV_NECK.y');
  let ok = 0;
  all.forEach((p, i) => {
    const got = r.places[p.s + ':' + p.f], c = circ[i];
    if (got && c && Math.abs(got.x - (x0 + c[1] * k)) < 1e-6 && Math.abs(got.y - (y0 + c[2] * k)) < 1e-6) ok++;
  });
  /* Each string one row, high e on top; each fret one column, left to right. */
  let order = true;
  for (let s = 0; s < 6; s++) for (let f = 1; f <= r.maxFret; f++) if (!(r.places[s + ':' + f].x > r.places[s + ':' + (f - 1)].x) || Math.abs(r.places[s + ':' + f].y - r.places[s + ':0'].y) > 1e-6) order = false;
  for (let s = 1; s < 6; s++) if (!(r.places[s + ':0'].y < r.places[(s - 1) + ':0'].y)) order = false;
  ofN('neck.places', ok, 78, 'places on the neck (6 strings x frets 0 to 12) read from trainerFretboardSvg()');
  line(order, 'the places run fret by fret left to right, one row per string, high e on top (the lane\'s order)');
}

/* ═══ 4. Who may open ═══ */
console.log('\n4. Who may open a song');
{
  const r = JSON.parse(run(`(() => {
    const a = window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10');
    const saved = { user: currentUser, hidden: hiddenActivityIds };
    currentUser = { uid: 'made-up-student', email: 'made-up-student@example.test' };
    hiddenActivityIds = Object.assign({}, hiddenActivityIds, { 'ca-10': true });
    const student = { vis: caIsVisible(a), pa: caIsPlayAlongOnly(a), prev: isGatePreviewer(), opens: !!fvCanOpen('ca-10') };
    /* The teacher's address is firebase-config.js's, which this page does not load: a made-up one stands in. */
    if (typeof TEACHER_EMAIL === 'undefined') globalThis.TEACHER_EMAIL = 'made-up-teacher@example.test';
    currentUser = { uid: 'teacher', email: TEACHER_EMAIL };
    const teacher = { prev: isGatePreviewer(), opens: !!fvCanOpen('ca-10') };
    currentUser = saved.user; hiddenActivityIds = saved.hidden;
    const unknown = !!fvCanOpen('no-such-card'), notCard = !!fvCanOpen((window.CLASS_ACTIVITIES.find(x => x.view !== 'card') || {}).id);
    return JSON.stringify({ student, teacher, unknown, notCard });
  })()`));
  line(!r.student.vis && !r.student.pa && !r.student.prev && !r.student.opens, 'a made-up student account: a card that caIsVisible() and caIsPlayAlongOnly() both refuse does not open');
  line(r.teacher.prev && r.teacher.opens, "the same card opens for the teacher's account (isGatePreviewer())");
  line(!r.unknown && !r.notCard, 'an unknown id and an activity that is not a practice card do not open');
}

console.log(`\nfingerview-proof: ${failed ? failed + ' FAILED' : 'all proofs hold'}`);
if (JSON_OUT) console.log('FV_PINS ' + JSON.stringify(pins));
process.exit(failed ? 1 : 0);
