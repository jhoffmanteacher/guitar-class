#!/usr/bin/env node
/* fingerview-proof.mjs — Node proof of Finger View's data and engine (fingerview-core.js, fingerview-ui.js).
   No browser: the whole student app runs in a Node vm (tools/sim-app-page.mjs) with the view's two files loaded
   after it, exactly as fingerview-site-adapter.js loads them on the page.

     node tools/fingerview-proof.mjs              every proof (under a second)
     node tools/fingerview-proof.mjs --root <dir> a scratch copy of the site (a planted fault)
     node tools/fingerview-proof.mjs --json       also one JSON line of every count (checks.mjs 1ge pins them)
     node tools/fingerview-proof.mjs --camera     section 13 in full (about a minute): every frame of every close-camera
                                                  card at Normal and Slowest, and ca-90's Lead (reported, not held)

   THE EXPECTED ANSWER IS WORKED OUT HERE, from the card's notes and the track's bar lines, without the engine or
   the site's timing functions (two readings that share a function agree even when it is wrong), by the rules
   tools/playalong-loop.mjs states:
     R1  bar k of a song starts at barTimes[k-1] seconds of the record-tempo file (past the last one, at the
         average bar); a track without barTimes: anchor + (k-1) x beatsPerBar x 60 / feltBpm
     R2  inside a bar the beats are evenly spaced
     R3  the slow file is the same recording stretched by trackBpm / trackBpmSlow (a one-file track has one clock)
     R4  a file's fileOffset (by its key: src, srcSlow, srcFull, srcFullSlow) is added to every bar line of it
   Separately, the engine is checked against the site's own pcLocate(): the note the engine lights is the note the
   card's cursor names. Part 2 (sections 5-9): the chord songs ca-89 and ca-62 (chord starts, shapes, the library's
   fingers, the rings, the clock at every stop), every practice card and the other versions caView() can return,
   a made-up Song builder song, and made-up chord layouts (section 10: a fold or a carry needs the same frets;
   section 11: a chord's own `fingers` win over the library's, a list that is not whole is ignored whole). Solos S3
   (2026-12-17): section 12, the lead technique (tools/fingerview-lead-fixture.mjs's made-up lick: the bend curve, the
   release, vibrato, no glide or lift into h / p, a slide on the board, and the sound's plan against the picture's curve);
   section 13, the close camera (FV_CLOSE) measured every frame.
   Exit 0: every proof holds. 1: one failed. 2: could not run. */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { appPage } from './sim-app-page.mjs';
import { FIXTURES, withAudio, audioIdFor } from './built-songs-fixtures.mjs';
import { FIXTURE_ID, LICK, INSTALL_JS } from './fingerview-lead-fixture.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i >= 0 && args[i + 1]) return args[i + 1]; const a = args.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ROOT = resolve(opt('root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const JSON_OUT = args.includes('--json');
/* --camera: section 13 in full: every real close-camera card at both speeds, every frame, and ca-90's Lead (slow: about a minute). */
const CAMERA = args.includes('--camera');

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
/* Every sounding note of every pass is an engine event, or folds into the chord event just before it in that pass with
   the SAME name and the SAME frets (a note folded into a different voicing has no event, so the pcLocate() lines below
   never see it: ca-90's Lead, 2026-12-13). Worked out from the card's notes, not the engine's rule. And a chord start
   is a carry (no rings, no lane number) exactly when the event before it is the same name and frets and ends where it
   starts. In-page, as fvProofCover(L, T) -> { notes, covered, missed: ['si/rep/ni', ...], starts, carryOk }. */
run(`globalThis.fvProofCover = function (L, T) {
  const S_OF = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 }, at = {};
  T.events.forEach(e => { at[e.si + '/' + e.rep + '/' + e.ni] = e; });
  let notes = 0, covered = 0;
  const missed = [];
  L.sections.forEach((S, si) => {
    for (let rep = 0; rep < S.reps; rep++) {
      let hold = null;
      S.notes.forEach((n, ni) => {
        const e = at[si + '/' + rep + '/' + ni];
        if (e) { hold = e; if (!n.rest) { notes++; covered++; } return; }
        if (n.rest) { hold = null; return; }
        notes++;
        const own = Array.isArray(n.frets) ? n.frets.map(p => S_OF[p[0]] + ':' + p[1]).sort().join(',') : null;
        const held = hold && hold.kind === 'chord' ? hold.places.map(p => p.s + ':' + p.f).sort().join(',') : undefined;
        if (own !== null && hold && hold.kind === 'chord' && hold.name === n.note && held === own) covered++;
        else { missed.push(si + '/' + rep + '/' + ni); hold = null; }
      });
    }
  });
  const key = e => e.places.map(p => p.s + ':' + p.f).sort().join(',');
  const starts = T.events.filter(e => e.kind === 'chord');
  const carryOk = starts.filter(e => {
    const b = T.events[e.i - 1];
    return !!e.carry === !!(b && b.kind === 'chord' && b.name === e.name && key(b) === key(e) && Math.abs(b.at + b.len - e.at) < 1e-6);
  }).length;
  return { notes, covered, missed, starts: starts.length, carryOk };
}; true`);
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

/* ═══ 2b. Held shapes (HELD SHAPES, fingerview-core.js; Maggot Brain ca-93's Rhythm) ═══ */
console.log('\n2b. Held shapes (an arpeggio picked from a chord shape held down)');
{
  const ids = run(`window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card && (a.card.sections || []).some(s => s.holdRows)).map(a => a.id)`);
  let cards = 0, notes = 0, ok = 0, changes = 0, glide = 0, still = 0, inShape = 0;
  for (const id of ids) {
    const T = run(`FV_CORE.fvTimeline(pcLayout(caView(window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}))))`);
    cards++;
    T.events.forEach((e, i) => {
      if (e.kind !== 'note') return;
      notes++;
      const o = { travel: true, travelBars: 0.06 };
      const st = C.fvStateAt(T, e.at + 1e-6, o);
      /* On each note: the shape is down, the picked place bright and one of the shape's places, nothing moving. */
      if (st.hold && C.samePlace(st.hold.lit, e.places[0]) && st.hold.dots.some(p => C.samePlace(p, e.places[0])) && st.hold.k === -1 && st.dot.k === 1) ok++;
      const nx = T.events[i + 1];
      if (nx && nx.kind === 'note' && nx.hold && e.hold) {
        const mid = C.fvStateAt(T, nx.at - 0.01, o);
        if (nx.hold.key === e.hold.key) { inShape++; if (mid.hold.k === -1 && mid.dot.k === 1 && !mid.ring) still++; }
        else { changes++; if (mid.hold.k > 0 && mid.hold.moving.length > 0) glide++; }
      }
    });
  }
  pins['hold.cards'] = cards; pins['hold.notes'] = notes;
  ofN('hold.ok', ok, notes, 'notes picked from a held shape: the whole shape down, the picked place bright and in it, no finger moving');
  ofN('hold.still', still, inShape, 'note-to-note steps inside one shape: no finger moves, no glide, no ring for a place already down');
  ofN('hold.glide', glide, changes, 'shape changes: the fingers glide to the next shape just before it');
}

/* ═══ 3. The neck: the angled neck's places (THE LOOK, 2026-12-14), worked out here from the fret rule ═══ */
console.log('\n3. The neck');
{
  /* The view draws the neck in perspective from real fret spacing (fvFX: 25.5 x (1 - 2^(-f/12)) inches from the nut).
     Here, without the view's projection: every place it reports lies on the canvas under the TAB band, each string runs
     fret by fret toward the near right (x grows), the strings keep the lane's order (high e furthest, on top), and the
     place for fret f sits between the projected wires of frets f-1 and f, as a finger does. */
  const r = JSON.parse(run(`(() => {
    fvS = { ok: fvCanOpen('ca-10'), win: { bar: 2 }, root: { dataset: {} } };
    fvBuildNeck(() => {});
    fvS.cam = fvCamAt(0);
    const places = fvPlaces(), nk = fvS.neck, c = fvS.cam;
    const wires = {};
    for (let s = 0; s < 6; s++) for (let f = 0; f <= nk.maxFret; f++) { const x = 25.5 * (1 - Math.pow(2, -f / 12)); const q = fvP(c, x, fvSY(s, x), ${0.1}); wires[s + ':' + f] = { x: q[0], y: q[1] }; }
    fvS = null;
    return JSON.stringify({ places, maxFret: nk.maxFret, wires, W: FV_STAGE.W, H: FV_STAGE.H, band: FV_LANE.band });
  })()`));
  let ok = 0, between = 0, order = true;
  for (let s = 0; s < 6; s++) for (let f = 0; f <= r.maxFret; f++) {
    const p = r.places[s + ':' + f];
    if (p && p.r > 5 && Number.isFinite(p.x) && Number.isFinite(p.y)) ok++;
    if (f >= 1) {
      const a = r.wires[s + ':' + (f - 1)], b = r.wires[s + ':' + f];
      if (p && p.x > a.x && p.x < b.x && Math.min(a.y, b.y) - 1 < p.y && p.y < Math.max(a.y, b.y) + 1) between++;
      if (!(p.x > r.places[s + ':' + (f - 1)].x)) order = false;
    }
  }
  for (let f = 0; f <= r.maxFret; f++) for (let s = 1; s < 6; s++) if (!(r.places[s + ':' + f].y < r.places[(s - 1) + ':' + f].y)) order = false;
  ofN('neck.places', ok, 78, 'places on the neck (6 strings x frets 0 to 12), each a disc of real size');
  const seen = JSON.parse(run(`(() => {
    fvS = { ok: fvCanOpen('ca-10'), win: { bar: 2 }, root: { dataset: {} } }; fvBuildNeck(() => {});
    let inView = 0, total = 0;
    fvS.ok.T.events.forEach(e => e.places.forEach(p => { total++; const q = fvPlaceIn(fvCamAt(e.at + 1e-6), p); if (q.x - q.r > 0 && q.x + q.r < FV_STAGE.W && q.y - q.r > FV_LANE.band && q.y + q.r < FV_STAGE.H) inView++; }));
    fvS = null; return JSON.stringify({ inView, total }); })()`));
  line(seen.total === 84 && seen.inView === 84, `${seen.inView} of ${seen.total} ca-10 notes: the whole disc is on the canvas, below the TAB band, under the camera at that note (it follows the riff)`);
  line(between === 72, `${between} of 72 fretted places lie between the wires of their fret and the one before it (25.5-inch fret rule, worked out here)`);
  line(order, 'each string runs fret by fret toward the near right; at every fret the strings keep the lane\'s order, high e furthest (on top)');
}

/* ═══ 4. Who may open ═══ */
console.log('\n4. Who may open a song');
{
  const r = JSON.parse(run(`(() => {
    const a = window.CLASS_ACTIVITIES.find(x => x.id === 'ca-10');
    const saved = { user: currentUser, hidden: hiddenActivityIds, pins: activityPins };
    currentUser = { uid: 'made-up-student', email: 'made-up-student@example.test' };
    /* A "Keep practicing" pin (caIsPinOnly) opens the card by its id, as the page does; a Hidden card stays shut even
       when pinned. */
    activityPins = ['ca-10'];
    const pinned = { pinOnly: caIsPinOnly(a), opens: !!fvCanOpen('ca-10') };
    hiddenActivityIds = Object.assign({}, hiddenActivityIds, { 'ca-10': true });
    pinned.hiddenOpens = !!fvCanOpen('ca-10');
    activityPins = saved.pins;
    const student = { vis: caIsVisible(a), pa: caIsPlayAlongOnly(a), prev: isGatePreviewer(), opens: !!fvCanOpen('ca-10') };
    /* The teacher's address is firebase-config.js's, which this page does not load: a made-up one stands in. */
    if (typeof TEACHER_EMAIL === 'undefined') globalThis.TEACHER_EMAIL = 'made-up-teacher@example.test';
    currentUser = { uid: 'teacher', email: TEACHER_EMAIL };
    const teacher = { prev: isGatePreviewer(), opens: !!fvCanOpen('ca-10') };
    currentUser = saved.user; hiddenActivityIds = saved.hidden; activityPins = saved.pins;
    const unknown = !!fvCanOpen('no-such-card'), notCard = !!fvCanOpen((window.CLASS_ACTIVITIES.find(x => x.view !== 'card') || {}).id);
    return JSON.stringify({ student, teacher, unknown, notCard, pinned });
  })()`));
  line(!r.student.vis && !r.student.pa && !r.student.prev && !r.student.opens, 'a made-up student account: a card that caIsVisible() and caIsPlayAlongOnly() both refuse does not open');
  line(r.teacher.prev && r.teacher.opens, "the same card opens for the teacher's account (isGatePreviewer())");
  line(r.pinned.pinOnly && r.pinned.opens && !r.pinned.hiddenOpens, 'a made-up student account: a card it reaches only by a "Keep practicing" pin (caIsPinOnly) opens by its id (a reload); the same card Hidden does not');
  line(!r.unknown && !r.notCard, 'an unknown id and an activity that is not a practice card do not open');
}

/* ═══ 5-6. Chord songs (Part 2): ca-89 and ca-62 ═══
   Worked out here from the card's notes and CHORD_DIAGRAMS read as data: the chord starts (neighbours in a pass with
   the same name and frets are one chord; a start that carries the same chord, same frets, on across a pass or section
   line is not a change), the
   library shapes, the finger rows and the rings at each change. The engine is then held against each. */
const LIB = run('CHORD_DIAGRAMS');
/* A card shape as { s: fret } (low E = 0), from its frets pairs. */
const shapeOf = n => Object.fromEntries(n.frets.map(([l, f]) => [LETTER_S[l], f]));
/* The library's fingers for a card shape when the shapes are the same in all six strings, else null. */
function ownFingers(name, shape) {
  const d = LIB[name];
  if (!d) return null;
  const want = {};
  d.chord.forEach(([num, fret, finger]) => { want[6 - num] = fret === 'x' ? null : { f: fret, finger }; });
  for (let st = 0; st < 6; st++) {
    const w = want[st], has = st in shape;
    if (w === null ? has : (!w || !has || shape[st] !== w.f)) return null;
  }
  const out = {};
  for (let st = 0; st < 6; st++) if (want[st] && want[st].f > 0) out[st] = want[st].finger;
  return out;
}
/* The finger row, low E first: x not played, O open, else the finger. */
function fingerRow(name) {
  const rows = {};
  LIB[name].chord.forEach(([num, fret, finger]) => { rows[6 - num] = fret === 'x' ? 'x' : fret === 0 ? 'O' : String(finger); });
  return [0, 1, 2, 3, 4, 5].map(st => rows[st]).join(' ');
}
/* A CHORD'S OWN FINGERS, worked out here (section 11 has the cases): the note's `fingers` pairs when every one is a string
   the shape frets above 0 with a finger 1..4, once each, and every fretted string has one; else null. */
function cardFingers(c) {
  if (!Array.isArray(c.fingers) || !c.fingers.length) return null;
  const out = {};
  for (const p of c.fingers) {
    if (!Array.isArray(p) || !(p[0] in LETTER_S) || ![1, 2, 3, 4].includes(p[1])) return null;
    const st = LETTER_S[p[0]];
    if (st in out || !(c.shape[st] > 0)) return null;
    out[st] = p[1];
  }
  return Object.keys(c.shape).every(st => !(c.shape[st] > 0) || out[st]) ? out : null;
}
function ownChords(card) {
  const out = [];
  let prev = null;
  (card.sections || []).forEach((S, si) => {
    const reps = Math.max(1, S.reps || 1), bars = Math.max(1, S.bars || 1), from = Math.max(1, S.fromBar || 1);
    for (let rep = 0; rep < reps; rep++) {
      let beat = 0, hold = null;
      (S.notes || []).forEach((n, ni) => {
        const len = n.beats > 0 ? n.beats : 1;
        if (n.rest || !Array.isArray(n.frets)) { hold = null; prev = { rest: true }; beat += len; return; }
        const sh = JSON.stringify(shapeOf(n));
        if (hold && hold.name === n.note && JSON.stringify(hold.shape) === sh) { hold.beats += len; beat += len; return; }
        const c = { si, rep, ni, name: n.note, shape: shapeOf(n), midi: n.midi, bar: from + rep * bars, beat, beats: len, fingers: n.fingers };
        c.carry = !!(prev && !prev.rest && prev.name === c.name && JSON.stringify(prev.shape) === sh);
        out.push(c);
        hold = c; prev = c;
        beat += len;
      });
    }
  });
  return out;
}
/* The rings at the change into chord b from chord a: b's fretted places the same finger does not already hold. */
function ownRings(a, b) {
  const fa = ownFingers(a.name, a.shape) || {}, fb = ownFingers(b.name, b.shape) || {};
  return Object.keys(b.shape).map(Number).filter(st => b.shape[st] > 0 && !(st in a.shape && a.shape[st] === b.shape[st] && (fa[st] || 0) === (fb[st] || 0))).length;
}
function chordSong(id, want) {
  const tag = id.replace('-', '');
  const raw = run(`window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)})`);
  const v = run(`caView(window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}))`);
  const vw = run(`typeof caCardViewPick === 'function' ? caCardViewPick(window.CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)})) : null`);
  const sameNotes = JSON.stringify(v.card.sections.map(S => S.notes)) === JSON.stringify(raw.card.sections.map(S => S.notes));
  line(sameNotes && (!want.view || vw === want.view), `caView() on a fresh page gives the ${vw || 'card\'s own'} view, and its notes are the card's own`);
  const own = ownChords(v.card), T = run(`fvCanOpen(${JSON.stringify(id)}).T`);
  const ev = T.events.filter(e => e.kind === 'chord');
  const perSec = v.card.sections.map((S, si) => own.filter(c => c.si === si).length);
  const changes = own.filter((c, i) => i > 0 && !c.carry).length;
  pins[tag + '.starts'] = ev.length; pins[tag + '.changes'] = T.changes;
  line(ev.length === own.length && own.length === want.starts && T.changes === changes && changes === want.changes && JSON.stringify(perSec) === JSON.stringify(want.perSec || perSec),
    `${ev.length} chord starts (${perSec.join(', ')}), ${T.changes} changes; worked out here ${own.length} and ${changes} (${want.starts} and ${want.changes} expected)`);
  /* At each start: the engine's shape is the card's frets, the strings it leaves out are X, and pcLocate() names a note of that chord. */
  let shapeOk = 0;
  ev.forEach((e, i) => {
    const c = own[i];
    if (!c) return;
    const places = Object.fromEntries(e.places.map(p => [p.s, p.f]));
    const muted = [0, 1, 2, 3, 4, 5].filter(st => !(st in c.shape));
    const pl = run(`(() => { const L = fvCanOpen(${JSON.stringify(id)}).L; const r = pcLocate(L, ${e.at} + 1e-7); return r && { r, n: L.sections[r.si].notes[r.ni] }; })()`);
    if (e.name === c.name && JSON.stringify(places) === JSON.stringify(c.shape) && JSON.stringify(e.muted) === JSON.stringify(muted)
        && pl && pl.r.si === c.si && pl.r.rep === c.rep && pl.n && pl.n.note === c.name && JSON.stringify(shapeOf(pl.n)) === JSON.stringify(c.shape)) shapeOk++;
  });
  ofN(tag + '.shapes', shapeOk, want.starts, "chord starts where the engine's shape is the card's frets (X on the strings it leaves out) and the site's pcLocate() names a note of that chord");
  /* The library: each chord the song uses equals CHORD_DIAGRAMS' shape, and the engine's fingers are the library's. */
  const names = [...new Set(own.map(c => c.name))];
  let libOk = 0;
  names.forEach(nm => {
    const c = own.find(x => x.name === nm), e = ev[own.indexOf(c)], f = ownFingers(nm, c.shape);
    const got = Object.fromEntries(e.places.filter(p => p.f > 0).map(p => [p.s, p.finger]));
    if (f && e.fingers && JSON.stringify(got) === JSON.stringify(f) && fingerRow(nm) === want.rows[nm]) libOk++;
  });
  ofN(tag + '.library', libOk, names.length, `chords (${names.join(', ')}) equal the library's shape, the engine's finger numbers are its own, and the finger rows read ${names.map(n => n + ' ' + fingerRow(n)).join(' · ')}`);
  /* The rings: just before each change, in its last counted beat, the engine shows the next shape's places the same finger does not hold. */
  let rings = 0, ringOk = 0, before = 0, perChange = {};
  for (let i = 1; i < own.length; i++) {
    if (own[i].carry) continue;
    const want1 = ownRings(own[i - 1], own[i]);
    const key = own[i - 1].name + '>' + own[i].name;
    perChange[key] = want1;
    rings += want1;
    const at = ev[i].at, oneBeat = 1 / T.bpb, head = ev[ev[i - 1].head];
    const w = Math.min(oneBeat, at - head.at);
    const st = C.fvStateAt(T, at - 1e-6, { travel: true, travelBars: 0.06, nextBeats: 1 });
    const st0 = C.fvStateAt(T, at - w - 1e-4, { travel: true, travelBars: 0.06, nextBeats: 1 });
    const fb = ownFingers(own[i].name, own[i].shape) || {};
    const rset = st.rings.map(r => r.s + ':' + r.f + ':' + (r.finger || 0)).sort().join(' ');
    const wset = Object.keys(own[i].shape).map(Number).filter(s2 => own[i].shape[s2] > 0 && !(s2 in own[i - 1].shape && own[i - 1].shape[s2] === own[i].shape[s2] && ((ownFingers(own[i - 1].name, own[i - 1].shape) || {})[s2] || 0) === (fb[s2] || 0))).map(s2 => s2 + ':' + own[i].shape[s2] + ':' + (fb[s2] || 0)).sort().join(' ');
    if (rset === wset && st.nextName === own[i].name) ringOk++;
    /* A chord of one beat or less shows the rings for its whole length, so before it the rings are the change into it. */
    if (st0.rings.length === 0 || st0.next !== ev[i].i) before++;
  }
  pins[tag + '.rings'] = rings;
  line(rings === want.rings && ringOk === changes && before === changes,
    `${rings} rings over ${changes} changes (${want.rings} expected): at ${ringOk} of ${changes} the engine's rings are those places with the library's fingers and "Next:" names the chord; before its last beat, none at ${before} of ${changes}`);
  if (want.ringsPer) {
    const bad = Object.entries(want.ringsPer).filter(([k, n]) => k in perChange && perChange[k] !== n);
    line(!bad.length, `rings per change as listed: ${Object.entries(want.ringsPer).filter(([k]) => k in perChange).map(([k]) => k.replace('>', '→') + ' ' + perChange[k]).join(', ')}`);
  }
  /* The clock: every chord start on the file the view plays, at every stop, against R1-R4 here. */
  const tr = run(`SNIPPET_TRACKS[${JSON.stringify(v.card.track)}]`);
  let close = 0, total = 0, worst = 0;
  const rates = [];
  for (let stop = 0; stop < 4; stop++) {
    const vc = viewClock(id, stop, false);
    rates.push(Number(vc.rate));
    const slow = vc.slow === '1';
    let k = 0;
    T.events.forEach((e, i) => {
      if (e.kind !== 'chord') return;
      const c = own[k++];
      total++;
      const d = Math.abs(vc.times[i] - noteTime(tr, c.bar, c.beat, slow, false));
      worst = Math.max(worst, d);
      if (d < 0.001) close++;
    });
  }
  const first = run(`fvCanOpen(${JSON.stringify(id)}).T.events.find(e => e.kind === 'chord').at`);
  const firstT = viewClock(id, 3, false).times[T.events.findIndex(e => e.kind === 'chord')];
  line(first === 0 && Math.abs(firstT - want.bar1) < 0.001 && Math.abs(barLine(tr, 1, false, false) - want.bar1) < 1e-9, `the first chord starts on bar 1's line, ${firstT.toFixed(3)} s on the file (${want.bar1} expected)`);
  pins[tag + '.timing'] = close;
  line(close === total && total === want.starts * 4, `${close} of ${total} chord starts (${want.starts} x 4 stops) on that stop's file within 1 ms of the arithmetic here (worst ${(worst * 1000).toFixed(3)} ms)`);
  if (want.oneFile) line(JSON.stringify(rates) === JSON.stringify(run('PC_ONE_FILE_RATES')), `one file: the four stops play it at ${rates.join(', ')} (PC_ONE_FILE_RATES)`);
  return { T, own };
}
console.log('\n5. ca-89 "Ain\'t No Sunshine" (one private file, a sung pickup)');
chordSong('ca-89', { starts: 65, perSec: [14, 16, 3, 16, 16], changes: 64, rings: 176, bar1: 3.019, oneFile: true, view: 'lyrics',
  rows: { Am: 'x O 2 3 1 O', Em: 'O 2 3 O O O', G: '2 1 O O O 3', Dm: 'x x O 2 3 1' },
  ringsPer: { 'Am>Em': 2, 'Em>G': 3, 'G>Am': 3, 'Am>G': 3, 'Em>Dm': 3, 'Dm>Am': 3 } });
console.log('\n6. ca-62 "Let It Be" (public normal and slow files)');
chordSong('ca-62', { starts: 132, changes: 127, rings: 355, bar1: 0.631, view: 'lyrics',
  rows: { C: 'x 3 2 O 1 O', G: '2 1 O O O 3', Am: 'x O 2 3 1 O', F: 'x x 3 2 1 1' },
  ringsPer: { 'C>G': 3, 'Am>F': 3, 'F>C': 2, 'G>F': 4, 'C>Am': 1, 'C>F': 3 } });

/* ═══ 7. Every practice card ═══ */
console.log('\n7. Every practice card, as caView() returns it on a fresh page');
{
  const ids = run(`window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card).map(a => a.id)`);
  let total = 0, ok = 0, single = 0, chordOnly = 0, both = 0, withChords = 0, allFingers = 0, placesOk = true, refused = [];
  let coverN = 0, coverOk = 0, carryN = 0, carryOk = 0;
  const coverMiss = [];
  const plain = [];
  let maxFret = 0, maxId = '';
  for (const id of ids) {
    const r = run(`(() => { const ok = fvCanOpen(${JSON.stringify(id)}); return ok && { v: ok.v, T: ok.T }; })()`);
    if (!r) { refused.push(id); continue; }
    const T = r.T, notes = T.events.filter(e => e.kind === 'note').length, chords = T.events.filter(e => e.kind === 'chord');
    if (chords.length && notes) both += T.events.length; else if (chords.length) chordOnly += T.events.length; else single += T.events.length;
    if (chords.length) {
      withChords++;
      const miss = [...new Set(chords.filter(e => !e.fingers).map(e => e.name))];
      const ownMiss = [...new Set(ownChords(r.v.card).filter(c => !(cardFingers(c) || ownFingers(c.name, c.shape))).map(c => c.name))];
      if (JSON.stringify(miss.slice().sort()) !== JSON.stringify(ownMiss.slice().sort())) placesOk = false;
      if (miss.length) plain.push(`${id} (${miss.join(', ')})`); else allFingers++;
    }
    if (T.maxFret > maxFret) { maxFret = T.maxFret; maxId = id; }
    /* The site's answer at every event start, in one call (pcLocate() and the note it names). */
    const cv = run(`(() => { const ok = fvCanOpen(${JSON.stringify(id)}); return fvProofCover(ok.L, ok.T); })()`);
    coverN += cv.notes; coverOk += cv.covered; carryN += cv.starts; carryOk += cv.carryOk;
    if (cv.missed.length) coverMiss.push(`${id} ${cv.missed.slice(0, 3).join(' ')}`);
    const locs = run(`(() => { const ok = fvCanOpen(${JSON.stringify(id)}); return ok.T.events.map(e => { const pl = pcLocate(ok.L, e.at + 1e-7); return pl && { si: pl.si, rep: pl.rep, ni: pl.ni, n: ok.L.sections[pl.si].notes[pl.ni] }; }); })()`);
    T.events.forEach((e, ei) => {
      total++;
      const pl = locs[ei], n = pl && pl.n;
      let same = pl && pl.si === e.si && pl.rep === e.rep && pl.ni === e.ni;
      if (same && e.kind === 'chord') same = n.note === e.name && JSON.stringify(shapeOf(n)) === JSON.stringify(Object.fromEntries(e.places.map(p => [p.s, p.f])));
      else if (same && e.kind === 'note') same = e.places[0].s === LETTER_S[n.string] && e.places[0].f === n.fret;
      else if (same && e.kind === 'rest') same = !!n.rest;
      if (same) ok++;
      if (e.places.some(p => !(p.f >= 0 && p.f <= Math.max(12, T.maxFret)))) placesOk = false;
    });
  }
  /* Not pinned in checks 1ge: a new card moves these, and a new card is not a Finger View change. The proof is that
     every event agrees, and that the engine's plain chords are the ones worked out here. */
  line(!refused.length, `${ids.length} practice cards, every one opens for a previewer${refused.length ? ' (refused: ' + refused.join(', ') + ')' : ''}`);
  line(ok === total && total > 0,
    `${ok} of ${total} events of every pass agree with the site's pcLocate() (${single} on single-note cards, ${chordOnly} on chord cards, ${both} on cards with both)`);
  line(coverN > 0 && coverOk === coverN, `${coverOk} of ${coverN} sounding notes of every pass are an engine event or fold into the chord just before it with the same name and frets${coverMiss.length ? ' (missed: ' + coverMiss.join('; ') + ')' : ''}`);
  line(carryN > 0 && carryOk === carryN, `${carryOk} of ${carryN} chord starts are a carry exactly when the chord before them has the same name and frets and ends where they start`);
  line(placesOk, `every place a card uses is on the neck the view draws (12 frets, or the card's highest: ${maxId} to fret ${maxFret}); the engine's plain chords are the ones worked out here`);
  {
    /* ca-35 goes to fret 14: its neck too, and at every one of its events the camera there keeps that event's places on
       the canvas, below the TAB band. */
    const nk = JSON.parse(run(`(() => {
      fvS = { ok: fvCanOpen('ca-35'), win: { bar: 2 }, root: { dataset: {} } }; fvBuildNeck(() => {}); fvS.cam = fvCamAt(0);
      const n = fvS.neck, places = Object.keys(fvPlaces()).length; let inView = 0, total = 0;
      fvS.ok.T.events.forEach(e => e.places.forEach(p => { total++; const q = fvPlaceIn(fvCamAt(e.at + 1e-6), p); if (q.x - q.r > 0 && q.x + q.r < FV_STAGE.W && q.y - q.r > FV_LANE.band && q.y + q.r < FV_STAGE.H) inView++; }));
      fvS = null; return JSON.stringify({ maxFret: n.maxFret, count: n.count, want: n.want, places, inView, total }); })()`));
    pins['neck35.places'] = nk.places;
    line(nk.maxFret === 14 && nk.count === nk.want && nk.places === 90, `ca-35's neck runs to fret ${nk.maxFret}: ${nk.places} places (6 strings x frets 0 to 14)`);
    line(nk.total > 0 && nk.inView === nk.total, `ca-35: ${nk.inView} of ${nk.total} places of its events are on the canvas, below the TAB band, under the camera at that moment`);
  }
  {
    /* Every card (and each of ca-90's guitar parts): at every event, under the camera at that moment, every place of
       the event is a whole disc on the canvas below the TAB band (the camera comes from the song's own frets). */
    const v = JSON.parse(run(`(() => {
      let inView = 0, total = 0; const miss = [];
      const one = (id, gp) => {
        fvS = { ok: fvCanOpen(id, gp), win: { bar: 2 }, root: { dataset: {} } }; if (!fvS.ok) { fvS = null; return; } fvBuildNeck(() => {});
        fvS.ok.T.events.forEach(e => e.places.forEach(p => { total++; const q = fvPlaceIn(fvCamAt(e.at + 1e-6), p); if (q.x - q.r > 0 && q.x + q.r < FV_STAGE.W && q.y - q.r > FV_LANE.band && q.y + q.r < FV_STAGE.H) inView++; else if (miss.length < 4) miss.push(id + (gp ? '/' + gp : '') + ' ' + p.s + ':' + p.f); }));
        fvS = null;
      };
      window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card).forEach(a => { one(a.id); fvGuitarParts(a).filter(n => n !== 'rhythm').forEach(n => one(a.id, n)); });
      return JSON.stringify({ inView, total, miss }); })()`));
    line(v.total > 0 && v.inView === v.total, `${v.inView} of ${v.total} places of every event of every card and guitar part are whole discs on the canvas below the TAB band, under the camera at that moment${v.miss.length ? ' (off: ' + v.miss.join('; ') + ')' : ''}`);
  }
  line(withChords > 0, `${allFingers} of ${withChords} chord cards have fingers for every chord (their own or the library's); plain dots on ${plain.join('; ')}`);
}
/* ═══ 8. The other versions caView() can return ═══ */
console.log('\n8. The other versions caView() can return (a stored choice, as a student\'s switch leaves it)');
{
  const r = JSON.parse(run(`(() => {
    const out = [];
    const cards = window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card);
    const tryView = (a, label, set, undo) => {
      set();
      try {
        const v = caView(a);
        if (v === a) { out.push({ id: a.id, label, same: true }); return; }
        const L = pcLayout(v), T = L && FV_CORE.fvTimeline(L, { chords: CHORD_DIAGRAMS });
        let agree = 0, n = 0;
        if (T) T.events.forEach(e => { n++; const pl = pcLocate(L, e.at + 1e-7); if (pl && pl.si === e.si && pl.rep === e.rep && pl.ni === e.ni) agree++; });
        const cv = T ? fvProofCover(L, T) : { notes: 0, covered: 0, missed: [], starts: 0, carryOk: 0 };
        out.push({ id: a.id, label, n, agree, bad: T ? T.bad : -1, cn: cv.notes, cok: cv.covered, cmiss: cv.missed.slice(0, 3), sn: cv.starts, sok: cv.carryOk });
      } finally { undo(); }
    };
    /* One stored choice at a time, put back after (the switches' own maps: caChordModes, caKeyModes, caBassModes,
       caCardViewModes by card id; caRecordingModes by recording group). */
    const setOne = (map, k, val) => { const had = Object.prototype.hasOwnProperty.call(map, k), was = map[k]; return [() => { map[k] = val; }, () => { if (had) map[k] = was; else delete map[k]; }]; };
    cards.forEach(a => {
      if (caHasChordVersions(a)) ['power', 'full'].forEach(m => tryView(a, 'chords:' + m, ...setOne(caChordModes, a.id, m)));
      if (caHasKeyVersions(a)) caKeyList(a).forEach(k => tryView(a, 'key:' + k, ...setOne(caKeyModes, a.id, k)));
      if (caHasRecordingVersions(a)) caRecordingList(a).forEach(rc => tryView(a, 'recording:' + rc, ...setOne(caRecordingModes, a.recordingGroup, rc)));
      if (caHasBass(a)) tryView(a, 'bass:on', ...setOne(caBassModes, a.id, 'on'));
      caCardViewList(a).forEach(vw => tryView(a, 'view:' + vw, ...setOne(caCardViewModes, a.id, vw)));
    });
    return JSON.stringify(out);
  })()`));
  const tried = r.filter(x => !x.same), good = tried.filter(x => x.n > 0 && x.agree === x.n && x.bad === 0);
  const cn = tried.reduce((a, x) => a + (x.cn || 0), 0), cok = tried.reduce((a, x) => a + (x.cok || 0), 0);
  const cmiss = tried.filter(x => x.cmiss && x.cmiss.length).map(x => `${x.id} ${x.label} ${x.cmiss.join(' ')}`);
  const sn = tried.reduce((a, x) => a + (x.sn || 0), 0), sok = tried.reduce((a, x) => a + (x.sok || 0), 0);
  const smiss = tried.filter(x => x.sok !== x.sn).map(x => `${x.id} ${x.label}`);
  line(tried.length > 0 && good.length === tried.length, `${good.length} of ${tried.length} other versions (${[...new Set(tried.map(x => x.label.split(':')[0]))].join(', ')}) give an engine timeline whose every event agrees with pcLocate() (${tried.reduce((a, x) => a + x.n, 0)} events)`);
  line(cn > 0 && cok === cn, `${cok} of ${cn} sounding notes of every pass of those versions are an engine event or fold into the chord just before it with the same name and frets${cmiss.length ? ' (missed: ' + cmiss.join('; ') + ')' : ''}`);
  line(sn > 0 && sok === sn, `${sok} of ${sn} chord starts of those versions are a carry exactly when the chord before them has the same name and frets and ends where they start${smiss.length ? ' (wrong on ' + smiss.join(', ') + ')' : ''}`);
}

/* ═══ 9. A made-up Song builder song ═══ */
console.log('\n9. A made-up Song builder song (tools/built-songs-fixtures.mjs), put on the page as builtSongsSync() would');
{
  const f = FIXTURES.fourFour, sha = 'a'.repeat(64), d = withAudio(f.doc, 1000, sha);
  d.audio.id = audioIdFor(f.id, sha);
  const r = JSON.parse(run(`(() => {
    const kept = bsKeep([{ id: ${JSON.stringify(f.id)}, ver: 1, doc: ${JSON.stringify(d)} }]);
    bsApply(kept);
    const ok = fvCanOpen(${JSON.stringify(f.id)});
    let agree = 0;
    if (ok) ok.T.events.forEach(e => { const pl = pcLocate(ok.L, e.at + 1e-7); if (pl && pl.si === e.si && pl.rep === e.rep && pl.ni === e.ni) agree++; });
    const out = { kept: kept.length, opens: !!ok, n: ok ? ok.T.events.length : 0, chords: ok ? ok.T.events.filter(e => e.kind === 'chord').length : 0,
                  fingers: ok ? ok.T.events.filter(e => e.kind === 'chord' && e.fingers).length : 0, agree, listed: fvSongList().some(x => x.id === ${JSON.stringify(f.id)}) };
    bsApply([]);
    return JSON.stringify(out);
  })()`));
  line(r.kept === 1 && r.opens && r.n > 0 && r.agree === r.n && r.listed, `${f.id} opens by its id and is on the Song picker's list: ${r.agree} of ${r.n} events agree with pcLocate(), ${r.chords} chord starts (${r.fingers} with the library's fingers)`);
}

/* ═══ 10. Made-up chord layouts: a chord folds or carries only on the SAME frets ═══
   No card has a chord name played in two voicings back to back, so sections 5-8 cannot see an engine that compares
   strings and not frets (a fret-blind sameShape stayed green, 2026-12-13). Each answer is worked out here by hand:
   one bar per chord, 4/4. */
console.log('\n10. Made-up chord layouts: a chord folds or carries only on the same frets');
{
  const OPEN = [['D', 0], ['G', 2], ['B', 3], ['e', 2]], HIGH = [['D', 7], ['G', 7], ['B', 7], ['e', 5]];
  const SHUFFLED = [['e', 2], ['B', 3], ['D', 0], ['G', 2]];
  const lay = (list, reps) => ({ firstBar: 1, tr: { beatsPerBar: 4 }, sections: [{ notes: list.map(f => ({ note: 'D', frets: f })),
    fromBar: 1, bars: list.length, reps: reps || 1, beatEnds: list.map((_, i) => 4 * (i + 1)) }] });
  const chords = (list, reps) => JSON.parse(run(`JSON.stringify(FV_CORE.fvTimeline(${JSON.stringify(lay(list, reps))}, { chords: CHORD_DIAGRAMS }).events
    .filter(e => e.kind === 'chord').map(e => ({ at: e.at, len: e.len, carry: !!e.carry, frets: e.places.map(p => p.s + ':' + p.f).join(',') })))`));
  const show = r => JSON.stringify(r.map(e => `${e.frets}@${e.at}+${e.len}${e.carry ? ' carry' : ''}`));
  const OPEN_F = '2:0,3:2,4:3,5:2', HIGH_F = '2:7,3:7,4:7,5:5';
  let r = chords([OPEN, HIGH]);
  line(r.length === 2 && r[0].frets === OPEN_F && r[1].frets === HIGH_F && r[1].at === 1 && !r[1].carry,
    `D open then D at the 7th fret, back to back: 2 chord starts, the second not a carry (got ${show(r)})`);
  r = chords([OPEN, SHUFFLED]);
  line(r.length === 1 && r[0].frets === OPEN_F && r[0].len === 2,
    `D open, then the same frets listed in another order: 1 chord start, 2 bars long, its places low E first (got ${show(r)})`);
  r = chords([OPEN, HIGH, HIGH]);
  line(r.length === 2 && r[1].frets === HIGH_F && r[1].len === 2,
    `D open, then D at the 7th fret twice: the third folds into the second, 2 chord starts (got ${show(r)})`);
  /* One string apart (review 2026-12-13 Q1-3): OPEN and HIGH differ on every string, so a sameShape that compared only
     some of the strings still told them apart. These differ from OPEN on the top string alone and on the lowest alone. */
  const LAST = [['D', 0], ['G', 2], ['B', 3], ['e', 5]], FIRST = [['D', 4], ['G', 2], ['B', 3], ['e', 2]];
  r = chords([OPEN, LAST]);
  line(r.length === 2 && r[1].frets === '2:0,3:2,4:3,5:5' && !r[1].carry,
    `D open, then the same but the top string at fret 5: 2 chord starts (got ${show(r)})`);
  r = chords([OPEN, FIRST]);
  line(r.length === 2 && r[1].frets === '2:4,3:2,4:3,5:2' && !r[1].carry,
    `D open, then the same but the lowest string at fret 4: 2 chord starts (got ${show(r)})`);
  r = chords([OPEN, HIGH], 2);
  line(r.length === 4 && r.every(e => !e.carry),
    `D open then D at the 7th fret, two passes: 4 chord starts, none a carry (pass 2's D open follows the 7th-fret D) (got ${show(r)})`);
  r = chords([OPEN], 2);
  line(r.length === 2 && !r[0].carry && r[1].carry,
    `D open, two passes: 2 chord starts, the second a carry (got ${show(r)})`);
}

/* ═══ 11. A chord's own fingers (2026-12-17, play-along builder Part 1) ═══
   A card chord note may carry `fingers` (pairs like its frets: a custom shape typed from Jonathan's tab). They win over
   the library's, then the library's, then none; a list that is not whole and sound is ignored whole. Made-up notes, one
   bar each; each answer worked out here by hand. */
console.log('\n11. A chord\'s own fingers: the card\'s own, then the library\'s, then none');
{
  const one = (note) => JSON.parse(run(`JSON.stringify((() => { const e = FV_CORE.fvTimeline({ firstBar: 1, tr: { beatsPerBar: 4 }, sections: [{ notes: [${JSON.stringify(note)}], fromBar: 1, bars: 1, reps: 1, beatEnds: [4] }] }, { chords: CHORD_DIAGRAMS }).events.filter(x => x.kind === 'chord')[0]; return e ? { fingers: !!e.fingers, at: e.places.map(p => p.s + ':' + p.f + (p.finger ? '/' + p.finger : '')).join(' ') } : null; })())`));
  const TRIAD = [['D', 7], ['G', 6], ['B', 5]], DOPEN = [['D', 0], ['G', 2], ['B', 3], ['e', 2]];
  const cases = [
    ['a triad with its own fingers 3 2 1: each dot carries its finger', { note: 'A', frets: TRIAD, fingers: [['D', 3], ['G', 2], ['B', 1]] }, true, '2:7/3 3:6/2 4:5/1'],
    ['the same triad with no fingers: plain dots (no library shape is the same)', { note: 'A', frets: TRIAD }, false, '2:7 3:6 4:5'],
    ['D open with no fingers: the library\'s (1 2 3)', { note: 'D', frets: DOPEN }, true, '2:0 3:2/1 4:3/3 5:2/2'],
    ['D open with its own fingers 2 4 3: its own win over the library\'s', { note: 'D', frets: DOPEN, fingers: [['G', 2], ['B', 4], ['e', 3]] }, true, '2:0 3:2/2 4:3/4 5:2/3'],
    ['own fingers listed in another order: the same dots', { note: 'A', frets: TRIAD, fingers: [['B', 1], ['D', 3], ['G', 2]] }, true, '2:7/3 3:6/2 4:5/1'],
    ['a finger on the open D string: ignored whole, the library\'s', { note: 'D', frets: DOPEN, fingers: [['D', 1], ['G', 2], ['B', 4], ['e', 3]] }, true, '2:0 3:2/1 4:3/3 5:2/2'],
    ['a finger on a string the note does not play (A): ignored whole, plain dots', { note: 'A', frets: TRIAD, fingers: [['A', 4], ['D', 3], ['G', 2], ['B', 1]] }, false, '2:7 3:6 4:5'],
    ['a fretted string with no finger: ignored whole, plain dots', { note: 'A', frets: TRIAD, fingers: [['D', 3], ['G', 2]] }, false, '2:7 3:6 4:5'],
    ['finger 5: ignored whole, plain dots', { note: 'A', frets: TRIAD, fingers: [['D', 5], ['G', 2], ['B', 1]] }, false, '2:7 3:6 4:5'],
    ['one string twice: ignored whole, plain dots', { note: 'A', frets: TRIAD, fingers: [['D', 3], ['D', 3], ['G', 2], ['B', 1]] }, false, '2:7 3:6 4:5'],
  ];
  let ok = 0;
  for (const [what, note, fingers, at] of cases) {
    const r = one(note);
    const good = !!r && r.fingers === fingers && r.at === at;
    if (good) ok++;
    line(good, `${what} (got ${r ? (r.fingers ? 'fingers ' : 'no fingers ') + r.at : 'no chord'})`);
  }
  pins['own.ok'] = ok;
  /* The finger rows move with them: a triad's own fingers are the moving fingers into the next chord. */
  const two = JSON.parse(run(`JSON.stringify((() => { const L = { firstBar: 1, tr: { beatsPerBar: 4 }, sections: [{ notes: [${JSON.stringify({ note: 'A', frets: TRIAD, fingers: [['D', 3], ['G', 2], ['B', 1]] })}, ${JSON.stringify({ note: 'G', frets: [['D', 5], ['G', 4], ['B', 3]], fingers: [['D', 3], ['G', 2], ['B', 1]] })}], fromBar: 1, bars: 2, reps: 1, beatEnds: [4, 8] }] };
    const T = FV_CORE.fvTimeline(L, { chords: CHORD_DIAGRAMS }); const st = FV_CORE.fvStateAt(T, 0.95, { travel: true, travelBars: 0.25 }); return st && st.chord ? { moving: st.chord.moving.map(m => m.finger + ':' + m.from.s + ':' + m.from.f + '>' + m.to.s + ':' + m.to.f).join(' '), next: st.chord.nextFingers } : null; })())`));
  line(!!two && two.next === true && two.moving === '1:4:5>4:3 2:3:6>3:4 3:2:7>2:5', `A triad then G triad (both with their own fingers 3 2 1), late in the A: each finger glides to its G place (got ${JSON.stringify(two)})`);
  if (two && two.next === true && two.moving === '1:4:5>4:3 2:3:6>3:4 3:2:7>2:5') pins['own.ok']++;
}

/* ═══ 12. Lead technique (solos S3): bends, release, vibrato, slides, hammer-ons and pull-offs ═══
   The made-up lick of tools/fingerview-lead-fixture.mjs, put on the page as a copy of ca-93 with the lick as its Lead.
   Each expected number is worked out HERE from the rule (fingerview-core.js, LEAD TECHNIQUE), not read from the engine. */
console.log('\n12. Lead technique: the curve, the timeline, the dot, and the sound\'s plan agree');
{
  run(INSTALL_JS);
  const ok = run(`!!fvCanOpen(${JSON.stringify(FIXTURE_ID)}, 'lead')`);
  line(ok, `the made-up lick opens as ${FIXTURE_ID}'s Lead (a copy of ca-93 that exists only in this tool)`);
  const T = run(`(() => { const ok = fvCanOpen(${JSON.stringify(FIXTURE_ID)}, 'lead'); globalThis.__fxT = ok.T; return { n: ok.T.events.length, bpb: ok.T.bpb, hasTech: ok.T.hasTech,
    tech: ok.T.events.filter(e => e.tech).map(e => ({ i: e.i, at: e.at, len: e.len, s: e.places[0].s, f: e.places[0].f, tech: { bend: e.tech.bend, release: e.tech.release, prebend: e.tech.prebend, vibrato: e.tech.vibrato, into: e.tech.into, from: e.tech.from ? e.tech.from.place.s + ':' + e.tech.from.place.f : null } })) }; })()`);
  /* The lick's own notes with a technique field, and the place each h / p / slide comes from (the note before it). */
  const own = LICK.map((n, i) => ({ n, i })).filter(x => ['bend', 'release', 'prebend', 'vibrato', 'into'].some(k => k in x.n));
  const S_OF = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
  let carried = 0;
  own.forEach((x, j) => {
    const e = T.tech[j], n = x.n, pv = LICK[x.i - 1];
    const from = n.into ? S_OF[pv.string] + ':' + pv.fret : null;
    if (e && e.s === S_OF[n.string] && e.f === n.fret && e.tech.bend === n.bend && e.tech.release === n.release && e.tech.prebend === n.prebend && e.tech.vibrato === n.vibrato && e.tech.into === n.into && e.tech.from === from) carried++;
  });
  ofN('lead.carried', carried, own.length, `lick notes whose technique reaches their engine event as written (and an h, p or slide names the note before it as where it comes from); T.hasTech ${T.hasTech}`);
  /* Real parts written WITH technique (solos S4): each named here, the rest must draw exactly as before. */
  const REAL_LEADS = ['ca-93:lead', 'ca-90:lead'];
  const realTech = run(`window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card && a.id !== ${JSON.stringify(FIXTURE_ID)}).flatMap(a => { const ps = fvGuitarParts(a); return (ps.length ? ps : [null]).map(gp => { const ok = fvCanOpen(a.id, gp); return ok ? { id: a.id + ':' + (gp || ''), tech: ok.T.hasTech ? 1 : 0, n: ok.T.events.filter(e => e.tech).length } : null; }); }).filter(x => x != null)`);
  const plain = realTech.filter(x => !REAL_LEADS.includes(x.id)), leads = realTech.filter(x => REAL_LEADS.includes(x.id));
  ofN('lead.realNone', plain.filter(x => !x.tech).length, plain.length, 'real cards and guitar parts with no technique on any event (they draw exactly as before)');
  ofN('lead.realLeads', leads.filter(x => x.tech).length, REAL_LEADS.length, `real lead parts written with technique carry it to the engine (${leads.map(x => x.id + ' ' + x.n + ' events').join(', ')})`);
  pins['lead.realTechEvents'] = leads.reduce((a, x) => a + x.n, 0);

  /* Bend over time, by hand. Note 0: B15, a full bend, 2 beats: rise = clamp(0.35 x 2, 0.25, 1.25) = 0.7 beats. */
  const st = (bars, o) => run(`(() => { const st = FV_CORE.fvStateAt(__fxT, ${bars}, ${JSON.stringify(Object.assign({ travel: true, travelBars: 0.1 }, o || {}))}); return { lead: st.lead, dot: st.dot, cur: st.cur }; })()`);
  const bpb = T.bpb, E = i => T.tech.find(e => e.i === i) || T.tech[i];
  const at = (e, beats) => e.at + beats / bpb;
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const cases = [];
  const b0 = T.tech[0];
  [[0, 0], [0.35, 0.5], [0.7, 1], [1.9, 1]].forEach(([tb, want]) => cases.push([`full bend, 2 beats: ${want} whole step at ${tb} beats`, near(st(at(b0, tb)).lead.steps, want)]));
  /* Note 1: B15 re-picked bent and let down, 2 beats: 1 at once; release from max(0.05, 1.2) = 1.2 over min(0.4, 0.6) = 0.4 beats. */
  const b1 = T.tech[1];
  [[0, 1], [1.19, 1], [1.4, 0.5], [1.65, 0]].forEach(([tb, want]) => cases.push([`held bend re-picked and let down: ${want} at ${tb} beats`, near(st(at(b1, tb)).lead.steps, want)]));
  /* Vibrato on B17 (3 beats, no bend): on from the start; off on a bend with no vibrato. */
  const vib = T.tech.find(e => e.tech.vibrato && !e.tech.bend);
  cases.push(['vibrato note: vibrato on just after its start', st(at(vib, 0.01)).lead.vib === true]);
  cases.push(['vibrato note: its cents move with secPerBeat (22 cents at 5.5 Hz)', Math.abs(Math.abs(st(at(vib, 0.1), { secPerBeat: 60 / 131 }).lead.vibCents) - Math.abs(22 * Math.sin(2 * Math.PI * 5.5 * 0.1 * 60 / 131))) < 1e-6]);
  cases.push(['a bend with no vibrato: vibrato off', st(at(b0, 1)).lead.vib === false]);
  /* No lift on h / p / slide: just before a hammer-on the dot stays on its note (a plain next note glides: the positive control). */
  const hEv = T.tech.find(e => e.tech.into === 'h'), pEv = T.tech.find(e => e.tech.into === 'p'), sEv = T.tech.find(e => e.tech.into === 'slide');
  const before = e => st(e.at - 0.02 / bpb).dot;
  const plainNext = run(`(() => { const ev = __fxT.events; for (let i = 1; i < ev.length; i++) if (ev[i].kind === 'note' && !ev[i].tech && ev[i - 1].kind === 'note' && !FV_CORE.samePlace(ev[i].places[0], ev[i - 1].places[0])) return ev[i].at; return null; })()`);
  const pd = st(plainNext - 0.02 / bpb).dot;
  cases.push(['positive control: a plain next note is glided to (the dot on its way, k < 1)', pd && pd.k < 1]);
  for (const [nm, e] of [['hammer-on', hEv], ['pull-off', pEv], ['slide', sEv]]) {
    const d = before(e);
    cases.push([`no glide or lift before a ${nm}: the dot sits on the note before it until the ${nm} starts`, d && d.k === 1 && !d.slide]);
  }
  for (const [nm, e] of [['hammer-on', hEv], ['pull-off', pEv]]) {
    const d = st(at(e, 0.001)).dot;
    cases.push([`a ${nm}: the dot is on its new fret at its start (no glide after)`, d && d.k === 1 && d.to.f === e.f]);
  }
  /* A slide of len beats glides over min(0.25, 0.3 x len) beats, on the board (slide: true), linearly. */
  const sl = Math.min(0.25, 0.3 * sEv.len * bpb), ds = st(at(sEv, sl / 2)).dot, de = st(at(sEv, sl + 0.01)).dot;
  cases.push([`a slide: half-way through its ${sl} beats the dot is half-way along the string, flat (k 0.5, slide)`, ds && ds.slide === true && Math.abs(ds.k - 0.5) < 1e-9 && ds.from.f !== ds.to.f]);
  cases.push(['a slide: after it, the dot sits on its fret', de && de.k === 1 && !de.slide]);
  let good = 0;
  cases.forEach(([what, okk]) => { if (okk) good++; line(!!okk, what); });
  pins['lead.cases'] = good;

  /* The sound's plan (leadPitchPlan, app/audio-ui.js, as loaded on the page) against the picture's curve (leadCurve): the
     same cents within 1 at 201 points of every note, for every technique, lengths from a sixteenth to 8 beats, three tempos. */
  const agree = run(`(() => { const C = FV_CORE; let n = 0, okc = 0, worst = 0, vibOk = 0, vibN = 0;
    const cases = [{ bend: 1 }, { bend: 0.5 }, { bend: 1.5, release: true }, { bend: 2, release: true }, { bend: 1, prebend: true }, { bend: 1, prebend: true, release: true },
      { vibrato: true }, { bend: 1, vibrato: true }, { bend: 1.5, release: true, vibrato: true }, { into: 'h', from: 67 }, { into: 'p', from: 71 },
      { into: 'slide', from: 67 }, { into: 'slide', from: 74 }, { into: 'slide', from: 66, bend: 0.5, release: true }, { into: 'slide', from: 72, bend: 1, prebend: true }];
    for (const sh of cases) for (const len of [0.25, 0.5, 1, 1.5, 2, 3, 4, 8]) for (const B of [0.3, 60 / 131, 1.4]) {
      const p = leadPitchPlan(Object.assign({ midi: 69 }, sh), len * B, 1, B);
      const at = t => { let v = 0; p.pts.forEach(([pt, c, k], i) => { if (t >= pt) { v = c; const nx = p.pts[i + 1]; if (nx && nx[2] === 'ramp' && t < nx[0]) v = c + (nx[1] - c) * (t - pt) / (nx[0] - pt); } }); return v; };
      for (let k = 0; k <= 200; k++) { const tb = len * k / 200, c = C.leadCurve(Object.assign({ midi: 69 }, sh), len, tb); const d = Math.abs(c.cents - at(tb * B)); n++; if (d <= 1) okc++; worst = Math.max(worst, d); }
      if (sh.vibrato) { vibN++; const c = C.leadCurve(Object.assign({ midi: 69 }, sh), len, 0); if (Math.abs(p.vibFrom - c.arrive * B) < 1e-9 && LEAD_VIB_HZ === C.FV_LEAD.vibHz && LEAD_VIB_CENTS === C.FV_LEAD.vibCents) vibOk++; }
    }
    return { n, okc, worst, vibOk, vibN }; })()`);
  ofN('lead.agree', agree.okc, agree.n, `moments where the sound's plan (leadPitchPlan) and the picture's curve (leadCurve) are within 1 cent (worst ${agree.worst.toExponential(1)} cents; 15 techniques x 8 lengths x 3 tempos x 201 points)`);
  ofN('lead.vibAgree', agree.vibOk, agree.vibN, 'vibrato notes where the sound starts its wobble when the picture does, at the same rate and depth');
  /* A slower speed is a slower bend: the same full bend at Slowest (0.65) reaches the top 1/0.65 times later in seconds. */
  const slow = run(`(() => { const B = 60 / 131, a = leadPitchPlan({ midi: 69, bend: 1 }, 2 * B, 1, B), b = leadPitchPlan({ midi: 69, bend: 1 }, 2 * B / 0.65, 0.65, B / 0.65); return [a.pts[a.pts.length - 1][0], b.pts[b.pts.length - 1][0]]; })()`);
  line(Math.abs(slow[1] / slow[0] - 1 / 0.65) < 1e-9, `a full bend over 2 beats reaches the top at ${slow[0].toFixed(3)} s at Normal and ${slow[1].toFixed(3)} s at Slowest (x ${(slow[1] / slow[0]).toFixed(3)} = 1 / 0.65)`);
  if (Math.abs(slow[1] / slow[0] - 1 / 0.65) < 1e-9) pins['lead.cases']++;
}

/* ═══ 13. The close camera (FV_CLOSE): a followed part of single notes only stays close on the hand ═══
   Every frame at 30 a second, at Normal and Slowest, under the camera the view would draw (fvCamAt): the sounding
   note's place inside the middle 70% of the stage's width; the view's width in frets while the hand stays within 5
   frets; the camera's direction reversals across each move of 7 frets or more. The width is read along the neck's middle
   line: the frets (fractional) of that line that show on the stage below the TAB band, from the nut. */
console.log('\n13. The close camera: on the hand, close while it stays, one smooth pan for a move');
run(`globalThis.fvCamMeasure = function (id, gpart, stop, forceClose, fps) {
  const ok = fvCanOpen(id, gpart);
  fvS = { ok, root: { dataset: {} }, stop, guitar: true, hasFull: snippetHasFull(ok.L.tr), pos: 0 };
  fvSetRootClock();
  fvBuildNeck(() => {});
  if (forceClose) { fvS.neck.close = true; fvS.neck.closeCache = null; }
  const T = ok.T, ev = T.events, spb = fvSecPerBar(), W = FV_STAGE.W;
  const lo = W * 0.15, hi = W * 0.85;
  fps = fps || 30;
  /* The frets of the neck's middle line that show on the stage below the TAB band: the line runs left to right and
     down the stage as the frets go up, so each edge is one bisection (the nut at most on the left). */
  const at = (c, f, k) => fvP(c, fvFX(f), 0, 0)[k];
  const fretAt = (c, k, X) => { let a = 0, b = 30; if (at(c, a, k) >= X) return a; if (at(c, b, k) <= X) return b; for (let n = 0; n < 24; n++) { const m = (a + b) / 2; if (at(c, m, k) < X) a = m; else b = m; } return (a + b) / 2; };
  const widthOf = c => Math.max(0, Math.min(fretAt(c, 0, W), fretAt(c, 1, FV_STAGE.H)) - Math.max(fretAt(c, 0, 0), fretAt(c, 1, FV_LANE.band)));
  const first = ev.find(e => e.kind !== 'rest').at, end = T.endBars;
  let frames = 0, inBand = 0, worstOut = 0;
  const still2 = [], still1 = [], cams = [];
  const fretsIn = (b0, b1) => { const fr = []; for (let i = Math.max(0, FV_CORE.startedAt(T, b0)); i < ev.length && ev[i].at <= b1; i++) { const e = ev[i]; if (e.kind === 'rest' || e.at + e.len < b0) continue; e.places.forEach(p => { if (p.f > 0) fr.push(p.f); }); } return fr; };
  for (let t = first * spb - 1; t <= end * spb; t += 1 / fps) {
    const bars = t / spb, c = fvCamAt(bars), w = widthOf(c);
    cams.push({ bars, tx: c.tx, w });
    const k = FV_CORE.startedAt(T, bars), e = k >= 0 ? ev[k] : null;
    if (e && e.kind !== 'rest' && bars < e.at + e.len) {
      frames++;
      const xs = e.places.map(p => fvPlaceIn(c, p).x);
      if (xs.every(x => x >= lo && x <= hi)) inBand++; else worstOut = Math.max(worstOut, ...xs.map(x => x < lo ? lo - x : x - hi));
    }
    for (const [sec, arr] of [[2, still2], [1, still1]]) { const fr = fretsIn(bars - sec / spb, bars + sec / spb); if (fr.length && Math.max(...fr) - Math.min(...fr) <= 5) arr.push(w); }
  }
  /* Moves of 7 frets or more between one sounding event and the next (the mean fretted place). */
  const mid = e => { const fr = e.places.filter(p => p.f > 0).map(p => p.f); return fr.length ? fr.reduce((a, b) => a + b, 0) / fr.length : null; };
  const snd = ev.filter(e => e.kind !== 'rest' && mid(e) != null);
  const moves = [];
  for (let i = 1; i < snd.length; i++) if (Math.abs(mid(snd[i]) - mid(snd[i - 1])) >= 7) moves.push([snd[i - 1].at, snd[i].at, mid(snd[i]) > mid(snd[i - 1]) ? 1 : -1]);
  let reversals = 0, wrongWay = 0, maxStep = 0;
  /* Each move's stretch: 1.5 s either side of it, but never past half-way to the move before or after it (a riff that
     goes back and forth would otherwise count the next move's pan as this one's reversal). */
  const per = moves.map(([a, b, dir], m) => {
    const from = Math.max(a - 1.5 / spb, m ? (moves[m - 1][1] + a) / 2 : -Infinity), to = Math.min(b + 1.5 / spb, m + 1 < moves.length ? (b + moves[m + 1][0]) / 2 : Infinity);
    const seg = cams.filter(x => x.bars >= from && x.bars <= to);
    let r = 0, last = 0;
    for (let i = 1; i < seg.length; i++) {
      const d = seg[i].tx - seg[i - 1].tx;
      maxStep = Math.max(maxStep, Math.abs(d));
      if (Math.abs(d) < 1e-4) continue;
      const sg = Math.sign(d);
      if (last && sg !== last) r++;
      last = sg;
    }
    reversals += r;
    return r;
  });
  const res = { frames, inBand, worstOut: +worstOut.toFixed(1), still2: still2.length, w2: still2.length ? +Math.max(...still2).toFixed(2) : null, still1: still1.length, w1: still1.length ? +Math.max(...still1).toFixed(2) : null,
    moves: moves.length, reversals, per, maxStepIn: +maxStep.toFixed(3), close: fvS.neck.close, follow: fvS.neck.follow, spb: +spb.toFixed(3) };
  fvS = null;
  return res;
}; true`);
{
  const say = (name, r) => `${name}: ${r.inBand} of ${r.frames} frames with the sounding place in the middle 70%${r.worstOut ? ' (worst ' + r.worstOut + ' px outside)' : ''}; widest view ${r.w2} frets over ${r.still2} frames whose +/-2 s stay within 5 frets (${r.w1} over ${r.still1} frames for +/-1 s); ${r.moves} moves of 7+ frets, ${r.reversals} direction reversals (${r.per.join(' ')}); largest step ${r.maxStepIn} in a frame`;
  const fx = [3, 0].map(stop => run(`fvCamMeasure(${JSON.stringify(FIXTURE_ID)}, 'lead', ${stop}, false)`));
  fx.forEach((r, k) => line(r.close && r.inBand === r.frames && r.w2 <= 11 && r.reversals === 0 && r.moves > 0, say(`the made-up lick at ${k ? 'Slowest' : 'Normal'} (close camera)`, r)));
  pins['cam.fixture'] = fx.every(r => r.close && r.inBand === r.frames && r.w2 <= 11 && r.reversals === 0 && r.moves > 0) ? fx[0].frames + fx[1].frames : 0;
  /* The real followed parts of single notes only: every frame in the band. */
  const riffs = run(`window.CLASS_ACTIVITIES.filter(a => a.view === 'card' && a.card && a.id !== ${JSON.stringify(FIXTURE_ID)} && !fvGuitarParts(a).length).map(a => a.id).filter(id => { const ok = fvCanOpen(id); if (!ok) return false; fvS = { ok, win: { bar: 2 }, root: { dataset: {} } }; fvBuildNeck(() => {}); const c = fvS.neck.close; fvS = null; return c; })`);
  let rf = 0, rn = 0;
  /* Quick by default (Normal, 10 frames a second); --camera: both speeds, every frame. */
  const riffFps = CAMERA ? 30 : 10, riffStops = CAMERA ? [3, 0] : [3];
  for (const id of riffs) for (const stop of riffStops) { const r = run(`fvCamMeasure(${JSON.stringify(id)}, null, ${stop}, false, ${riffFps})`); rf += r.inBand; rn += r.frames; line(r.inBand === r.frames && r.reversals === 0, say(`${id} at ${stop ? 'Normal' : 'Slowest'}, ${riffFps} frames a second`, r)); }
  if (!CAMERA) pins['cam.riffs'] = rf;
  line(rf === rn, `${riffs.length} real cards take the close camera (${riffs.join(', ')}): ${rf} of ${rn} frames in the band`);
  /* ca-90's Lead has chords (two- to five-string shapes), so it keeps fvCamAt()'s follow camera: its numbers as it is, and
     (not drawn anywhere) what the close camera would give it. Reported, not held. */
  if (CAMERA) for (const stop of [3, 0]) {
    console.log('  info  ' + say(`ca-90 Lead at ${stop ? 'Normal' : 'Slowest'}, its own camera (chords: not the close camera)`, run(`fvCamMeasure('ca-90', 'lead', ${stop}, false)`)));
    console.log('  info  ' + say(`ca-90 Lead at ${stop ? 'Normal' : 'Slowest'}, IF it took the close camera`, run(`fvCamMeasure('ca-90', 'lead', ${stop}, true)`)));
  }
}

console.log(`\nfingerview-proof: ${failed ? failed + ' FAILED' : 'all proofs hold'}`);
if (JSON_OUT) console.log('FV_PINS ' + JSON.stringify(pins));
process.exit(failed ? 1 : 0);
