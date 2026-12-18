#!/usr/bin/env node
/* meter-change-proof.mjs — a song card whose meter changes partway, run through the site's own code (2026-12-18).

   METER CHANGES (app/cards.js): a track may carry `meterChanges: [{ bar, beatsPerBar, countSix? }]`; each card
   section counts in its own meter. Jonathan, 2026-12-18: Iris is 6/8 and 4/4 but had to be built in 6/8 throughout.

     node tools/meter-change-proof.mjs            the proof (Node, no browser, about 2 s); exit 1 on any failure
     node tools/meter-change-proof.mjs --json     the same, one JSON line of counts at the end

   A MADE-UP card on a MADE-UP track (never in class-activities.js), loaded into the whole app in a vm
   (tools/sim-app-page.mjs): bars 1-4 in 4/4, bars 5-8 in 6/8 (two big beats a bar, counted 1-6), bars 9-12 in 4/4,
   on one felt pulse (a 6/8 bar is half a 4/4 bar long), timed by barTimes. Then:
     1  the layout: each section's meter (pcLayout's S.bpb / S.six)
     2  the chord grid as drawn (caCardBodyHtml): columns, counted columns, count labels and bar lines per section
     3  the cursor (pcLocate) over the whole song: 4 steps a 4/4 bar, 6 a 6/8 bar, each on its own bar
     4  the click: the REAL pcScheduleClick, driven through the song: one click on every beat (six on a 6/8 bar),
        each at its time on the beat map (worst error in ms), none twice or missed
     5  the count-in (pcCountIn) from each section: 4 clicks before a 4/4 section, 6 before a 6/8 one
     6  the lyric sheet's change list (pcSheetChanges): each chord's bars
     7  the Fretboard Animator's timeline (fingerview-core.js fvTimeline): each chord's start in bars
     8  ONE METER IS UNCHANGED: every shipped card's cursor (pcLocate) against the code before this change
        (OLD_LOCATE below, a copy of it), and every track's click count (meterClickAt) against bars x clicks a bar;
        8b every card on a mixed track (this one and any shipped): cursor steps and click count bar by bar
     9  the checks' own rules (tools/meter-changes.mjs): bad lists refused, a section across a change found
   checks.mjs 1bf runs it on every push (--json). Broken on purpose (2026-12-18): pcLayout giving every section the
   track's beatsPerBar fails sections 1-7 (cursor 12 steps a 6/8 bar, count-in 12, the click 5254 ms off); the click
   counting one meter fails section 4 (50 clicks, not 56). */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { appPage } from './sim-app-page.mjs';
import { meterProblems, meterBreakIn } from './meter-changes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = JSON.stringify;
let fails = 0, passes = 0;
const ok = (cond, what, got) => { if (cond) passes++; else { fails++; console.log(`  ✗ ${what}${got !== undefined ? `  — got ${typeof got === 'string' ? got : J(got)}` : ''}`); } return cond; };
const say = (s) => { if (!process.argv.includes('--json')) console.log(s); };

/* ── The made-up song ── */
const ANCHOR = 1, BEAT = 0.75;   // felt pulse 80 a minute: a 4/4 bar 3 s, a 6/8 bar 1.5 s
const METERS = [4, 4, 4, 4, 2, 2, 2, 2, 4, 4, 4, 4];   // beats a bar, bars 1-12
const SIX = METERS.map((b, i) => i >= 4 && i < 8);
const barTimes = [ANCHOR];
METERS.forEach(b => barTimes.push(barTimes[barTimes.length - 1] + b * BEAT));
const TRACK_ID = 'meter-proof', CARD_ID = 'ca-meterproof';
const track = { src: 'audio/meter-proof-made-up.wav', trackBpm: 80, feltBpm: 80, beatsPerBar: 4, anchor: ANCHOR, anchorVerified: true,
  durationSec: Math.ceil(barTimes[barTimes.length - 1] + 2), barTimes,
  meterChanges: [{ bar: 5, beatsPerBar: 2, countSix: true }, { bar: 9, beatsPerBar: 4 }] };
const CH = {
  G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
  D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
  Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
  Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] },
};
const n = (name, beats) => ({ frets: CH[name].frets, note: name, midi: CH[name].midi, beats });
/* [section, chord, start in song bars] for every change, worked out by hand from the notes below. */
const SECTIONS = [
  { label: 'Riff', label_es: 'Riff', caption: 'Riff · 4/4', caption_es: 'Riff · 4/4', fromBar: 1, bars: 4,
    notes: [n('G', 4), n('D', 2.5), n('G', 1.5), n('D', 4), n('G', 4)] },
  { label: 'Verse', label_es: 'Estrofa', caption: 'Verse · 6/8', caption_es: 'Estrofa · 6/8', fromBar: 5, bars: 4,
    notes: [n('Em', 2), n('Am', 2), n('Em', 5 / 3), n('D', 1 / 3), n('Am', 2)] },
  { label: 'Outro', label_es: 'Final', caption: 'Outro · 4/4', caption_es: 'Final · 4/4', fromBar: 9, bars: 4,
    notes: [n('G', 8), n('D', 8)] },
];
const WANT_CHANGES = [['G', 1], ['D', 2], ['G', 2 + 2.5 / 4], ['D', 3], ['G', 4], ['Em', 5], ['Am', 6], ['Em', 7], ['D', 7 + (5 / 3) / 2], ['Am', 8], ['G', 9], ['D', 11]];
const card = { id: CARD_ID, view: 'card', optional: true, title: 'Meter change proof', title_es: 'Prueba de compás',
  intro: 'Made up (tools/meter-change-proof.mjs).', intro_es: 'Inventada.',
  card: { track: TRACK_ID, chordGrid: true, caption: 'The song', caption_es: 'La canción', directions: 'Made up.', directions_es: 'Inventada.',
    sections: SECTIONS, checks: [{ text: 'a', text_es: 'a' }, { text: 'b', text_es: 'b', levelUp: true }] } };

const page = appPage(ROOT);
const run = (src) => page.run(src);
page.ctx.__track = track; page.ctx.__card = card;
run(`SNIPPET_TRACKS[${J(TRACK_ID)}] = globalThis.__track; window.CLASS_ACTIVITIES.push(globalThis.__card); true`);
const act = run(`window.CLASS_ACTIVITIES.find(a => a.id === ${J(CARD_ID)})`);
const L = run(`pcLayout(window.CLASS_ACTIVITIES.find(a => a.id === ${J(CARD_ID)}))`);
page.ctx.__L = L;

/* 1 the layout */
say('== 1 the layout: each section its own meter');
ok(J(L.sections.map(S => [S.bpb, S.six])) === J([[4, false], [2, true], [4, false]]), 'sections 4/4, 6/8, 4/4 (S.bpb, S.six)', L.sections.map(S => [S.bpb, S.six]));
ok(L.totalBars === 12, 'twelve bars', L.totalBars);

/* 2 the chord grid as drawn */
say('== 2 the chord grid: columns and counts per section');
const html = String(run(`caCardBodyHtml(window.CLASS_ACTIVITIES.find(a => a.id === ${J(CARD_ID)}))`));
const pages = html.split('<div class="tab-page pc-page"').slice(1);
ok(pages.length === 3, 'three section pages', pages.length);
const gridWant = [{ cols: 32, beats: 16, labels: '1+2+3+4+', lines: 3 }, { cols: 24, beats: 24, labels: '123456', lines: 3 }, { cols: 32, beats: 16, labels: '1+2+3+4+', lines: 3 }];
pages.forEach((pg, si) => {
  const w = gridWant[si], rows = pg.split('class="tab-grid chord-grid"').slice(1);
  ok(rows.length === 1, `${SECTIONS[si].label}: one grid row (four bars)`, rows.length);
  const g = rows[0] || '';
  const head = /repeat\((\d+),1fr\)/.exec(g);
  ok(head && +head[1] === w.cols, `${SECTIONS[si].label}: ${w.cols} columns`, head && head[1]);
  const counts = [...g.matchAll(/<div class="tab-count[^"]*"[^>]*>([^<]*)<\/div>/g)].map(m => m[1]).filter(x => x !== '');
  const beatCells = [...g.matchAll(/<div class="tab-count" data-beat="(\d+)"/g)].map(m => +m[1]);
  ok(J(beatCells) === J([...Array(w.beats).keys()]), `${SECTIONS[si].label}: counted columns 0..${w.beats - 1} in order`, beatCells.slice(0, 30).join(','));
  ok(counts.slice(0, w.labels.length).join('') === w.labels, `${SECTIONS[si].label}: the bar counts ${w.labels}`, counts.slice(0, 8).join(''));
  ok((g.match(/tab-bar-line/g) || []).length === w.lines, `${SECTIONS[si].label}: ${w.lines} bar lines`, (g.match(/tab-bar-line/g) || []).length);
});

/* 3 the cursor */
say('== 3 the cursor (pcLocate): steps per bar, on the right bar');
const STEPS = 240;   // samples a bar
const loc = run(`(() => { const out = []; for (let k = 0; k < 12 * ${STEPS}; k++) { const q = pcLocate(__L, (k + 0.5) / ${STEPS}); out.push(q ? [q.si, q.beat, q.bar] : null); } return out; })()`);
const perBar = Array.from({ length: 12 }, () => new Set());
let wrongBar = 0, nulls = 0;
loc.forEach((q, k) => {
  if (!q) { nulls++; return; }
  const songBar = Math.floor(k / STEPS);
  perBar[songBar].add(q.join(':'));
  const secBar = songBar - (SECTIONS[q[0]].fromBar - 1);
  if (q[2] !== secBar) wrongBar++;
});
ok(nulls === 0, 'every sample is somewhere', nulls);
ok(J(perBar.map(s => s.size)) === J(METERS.map((b, i) => SIX[i] ? 6 : b)), 'cursor steps a bar: 4 4 4 4 6 6 6 6 4 4 4 4', perBar.map(s => s.size));
ok(wrongBar === 0, 'every step on its own bar', wrongBar);

/* 4 the click, through the real pcScheduleClick */
say('== 4 the click (pcScheduleClick): every beat once, on the beat map');
const clicks = run(`(() => {
  const L = __L, tr = L.tr, win = snippetWindow(tr, { fromBar: 1, bars: 12 }, false, false);
  const st = { L, win, root: { dataset: {} }, lastBeat: -1, clicks: [], loopSi: -1 };
  const keep = { g: getAudioCtx, r: pcRate, l: snipLatency, q: queueClick };
  let now = 0; const heard = [];
  getAudioCtx = () => ({ currentTime: now, destination: {}, createOscillator(){ return { frequency: {}, connect(){}, start(){}, stop(){} }; }, createGain(){ return { gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} }, connect(){} }; } });
  pcRate = () => 1; snipLatency = () => 0;
  queueClick = (s, o, at, due, nb) => heard.push([nb, at]);
  try { for (now = win.start - 0.05; now < win.end + 0.05; now += 0.004) pcScheduleClick(st, now, -1); }
  finally { getAudioCtx = keep.g; pcRate = keep.r; snipLatency = keep.l; queueClick = keep.q; }
  return heard;
})()`);
const wantTimes = [];
METERS.forEach((b, i) => { const k = SIX[i] ? 6 : b; for (let j = 0; j < k; j++) wantTimes.push(barTimes[i] + (barTimes[i + 1] - barTimes[i]) * j / k); });
ok(clicks.length === wantTimes.length, `${wantTimes.length} clicks (16 + 24 + 16)`, clicks.length);
ok(J(clicks.map(c => c[0])) === J([...wantTimes.keys()]), 'clicks counted 0.. in order, none twice or missed', clicks.map(c => c[0]).slice(0, 20).join(','));
const worstMs = Math.max(...clicks.map((c, i) => Math.abs(c[1] - (wantTimes[i] ?? Infinity)) * 1000));
ok(worstMs < 5, 'every click within 5 ms of its beat (the 4 ms step)', `${worstMs.toFixed(2)} ms`);
const round = run(`(() => { let bad = 0; for (let k = 0; k < 56; k++) { const b = meterBarsAtClick(__L.tr, 1, k); if (Math.abs(meterClickAt(__L.tr, 1, b) - k) > 1e-9) bad++; } return bad; })()`);
ok(round === 0, 'meterClickAt(meterBarsAtClick(k)) is k for all 56', round);

/* 5 the count-in */
say('== 5 the count-in (pcCountIn): the section\'s own meter');
const countIns = run(`(() => {
  const L = __L, tr = L.tr, win = snippetWindow(tr, { fromBar: 1, bars: 12 }, false, false), out = [];
  const keep = { g: getAudioCtx, r: pcRate, c: pcClick };
  getAudioCtx = () => ({ currentTime: 0, resume(){} }); pcRate = () => 1; pcClick = (at) => ({ at });
  try { for (let si = 0; si < 3; si++) { const st = { L, win, root: { dataset: {} }, timers: [], fromRep: 0 }; pcCountIn(st, si, null); st.timers.forEach(clearTimeout); out.push(st.clicks.map(c => +(c.at).toFixed(4))); } }
  finally { getAudioCtx = keep.g; pcRate = keep.r; pcClick = keep.c; }
  return out;
})()`);
ok(J(countIns.map(c => c.length)) === J([4, 6, 4]), 'count-in clicks 4, 6, 4', countIns.map(c => c.length));
const gap = c => +(c[1] - c[0]).toFixed(4);
ok(J(countIns.map(gap)) === J([0.75, 0.25, 0.75]), 'count-in spacing: a beat (0.75 s), an eighth of a 6/8 bar (0.25 s)', countIns.map(gap));

/* 6 the lyric sheet's change list */
say('== 6 the lyric sheet (pcSheetChanges): bars per chord');
const sh = run('pcSheetChanges(__L)');
const shStarts = sh.ch.map(c => [c.name, +(1 + c.beat / sh.bpb).toFixed(6)]);
ok(J(shStarts) === J(WANT_CHANGES.map(([a, b]) => [a, +b.toFixed(6)])), 'each change on its song bar', shStarts);
ok(J(sh.ch.map(c => c.bars)) === J([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2]), 'each change\'s bars', sh.ch.map(c => c.bars));

const barSecs = run(`(() => { const win = snippetWindow(__L.tr, { fromBar: 1, bars: 12 }, false, false); return [0.5, 4.5, 6.2, 9.9].map(b => +pcLocBarSec(__L, win, pcLocate(__L, b)).toFixed(4)); })()`);
ok(J(barSecs) === J([3, 1.5, 1.5, 3]), 'the sheet dot\'s flash length reads the bar\'s own seconds (pcLocBarSec): 3, 1.5, 1.5, 3', barSecs);

/* 7 the Fretboard Animator's timeline */
say('== 7 the Fretboard Animator (fvTimeline): chords start on their bars');
vm.runInContext(readFileSync(join(ROOT, 'fingerview-core.js'), 'utf8'), page.ctx, { filename: 'fingerview-core.js' });
const fv = run(`(() => { const T = FV_CORE.fvTimeline(__L, { chords: typeof CHORD_DIAGRAMS !== 'undefined' ? CHORD_DIAGRAMS : null }); return { ev: T.events.filter(e => e.kind === 'chord' && !e.carry).map(e => [e.name, +(1 + e.at).toFixed(6), e.bpb]), end: T.endBars, bad: T.bad }; })()`);
ok(J(fv.ev.map(e => e.slice(0, 2))) === J(WANT_CHANGES.map(([a, b]) => [a, +b.toFixed(6)])), 'each chord on its song bar', fv.ev.map(e => e.slice(0, 2)));
ok(J(fv.ev.map(e => e[2])) === J([4, 4, 4, 4, 4, 2, 2, 2, 2, 2, 4, 4]), 'each chord event carries its section\'s beats a bar', fv.ev.map(e => e[2]));
ok(fv.end === 12 && fv.bad === 0, 'the timeline ends at bar 12 with no shape it could not place', fv);

/* 8 one meter is unchanged */
say('== 8 one meter: every shipped card and track as before');
const OLD_LOCATE = `function oldLocate(L, barsIn){
  if(!(barsIn >= 0)) return null;
  const songBar = L.firstBar + barsIn;
  for(let si = L.sections.length - 1; si >= 0; si--){
    const S = L.sections[si];
    if(songBar < S.fromBar) continue;
    const beatIn = (songBar - S.fromBar) * L.tr.beatsPerBar;
    const repBeats = S.bars * L.tr.beatsPerBar;
    const rep = Math.min(S.reps - 1, Math.floor(beatIn / repBeats));
    const local = beatIn - rep * repBeats;
    let ni = S.beatEnds.findIndex(e => local < e - 1e-6);
    if(ni < 0) ni = S.notes.length - 1;
    const bpb = L.tr.beatsPerBar > 0 ? L.tr.beatsPerBar : 4;
    if(S.grid && L.tr.countSix){
      const e8 = Math.max(0, Math.min(Math.round(repBeats * 3) - 1, Math.floor(local * 3 + 1e-6)));
      return { si, rep, ni, seq: S.seqOff + ni, beat: e8, bar: Math.floor(e8 / (bpb * 3)) };
    }
    const beat = Math.max(0, Math.min(Math.round(repBeats) - 1, Math.floor(local + 1e-6)));
    return { si, rep, ni, seq: S.seqOff + ni, beat, bar: Math.floor(beat / bpb) };
  }
  return null;
}`;
const same = run(`(() => { ${OLD_LOCATE}
  let cards = 0, samples = 0, off = [], tracks = 0, clickOff = 0;
  for (const a of window.CLASS_ACTIVITIES) {
    if (!a || !a.card || a.id === ${J(CARD_ID)}) continue;
    const L = pcLayout(a); if (!L || trackMeterMixed(L.tr)) continue;
    cards++;
    for (let k = 0; k < L.totalBars * 48 + 48; k++) { const b = k / 48 + 1e-7; samples++;
      const x = pcLocate(L, b), y = oldLocate(L, b);
      if (J(x) !== J(y)) { off.push([a.id, b]); if (off.length > 5) break; } }
  }
  for (const [name, tr] of Object.entries(SNIPPET_TRACKS)) {
    if (trackMeterMixed(tr)) continue; tracks++;
    const cpb = tr.beatsPerBar * clickSub(tr);
    for (const b of [0, 0.37, 1, 2.5, 17.999, 40]) { if (meterClickAt(tr, 1, b) !== b * cpb) clickOff++; if (meterBarsAtClick(tr, 1, Math.round(b * cpb)) !== Math.round(b * cpb) / cpb) clickOff++; }
  }
  return { cards, samples, off, tracks, clickOff };
  function J(x){ return JSON.stringify(x); }
})()`);
ok(same.cards > 40 && same.off.length === 0, `${same.cards} cards: the cursor at ${same.samples} points equals the old code`, same.off);
ok(same.tracks > 20 && same.clickOff === 0, `${same.tracks} tracks: click counts equal bars x clicks a bar, both ways`, same.clickOff);

/* 8b every card on a track that changes meter (the proof's own card and any shipped one, e.g. a rebuilt Iris): the
   cursor steps each song bar in that bar's own meter (6 on a 6/8 bar, else beatsPerBar) and stays on that bar, and
   the click counts the same beats over the whole card. Generic: no hand-worked list, so a new mixed card is held to
   it the day it ships. */
say('== 8b every card on a mixed track: the cursor and the click count each bar in its own meter');
const mixed = run(`(() => {
  const out = [];
  for (const a of window.CLASS_ACTIVITIES) {
    if (!a || !a.card) continue;
    const L = pcLayout(a); if (!L || !trackMeterMixed(L.tr)) continue;
    const steps = [], bad = [];
    for (let b = 0; b < L.totalBars; b++) {
      const m = trackMeterAt(L.tr, L.firstBar + b), want = m.countSix ? 6 : m.beatsPerBar, seen = new Set();
      for (let k = 0; k < 120; k++) { const q = pcLocate(L, b + (k + 0.5) / 120); if (!q) { bad.push(['none', b]); continue; }
        const S = L.sections[q.si], secBar = (L.firstBar + b - S.fromBar) % S.bars;
        if (q.bar !== secBar) bad.push(['bar', b, q.bar, secBar]); seen.add(q.si + ':' + q.beat); }
      if (seen.size !== want) bad.push(['steps', b + L.firstBar, seen.size, want]);
      steps.push(want);
    }
    const clickSum = steps.reduce((t, k, i) => t + trackMeterAt(L.tr, L.firstBar + i).beatsPerBar * clickSub(trackMeterAt(L.tr, L.firstBar + i)), 0);
    const clicks = meterClickAt(L.tr, L.firstBar, L.totalBars);
    if (Math.abs(clicks - clickSum) > 1e-9) bad.push(['clicks', clicks, clickSum]);
    out.push({ id: a.id, bars: L.totalBars, bad: bad.slice(0, 4) });
  }
  return out;
})()`);
ok(mixed.some(x => x.id === CARD_ID), 'the proof card is held to it too', mixed.map(x => x.id));
for (const x of mixed) ok(x.bad.length === 0, `${x.id}: ${x.bars} bars, each in its own meter (cursor steps, its bar, the click count)`, x.bad);

/* 9 the checks' rules */
say('== 9 the checks\' rules (tools/meter-changes.mjs)');
ok(meterProblems(track).length === 0, 'the proof track passes', meterProblems(track));
const bad = [
  [{ ...track, meterChanges: [{ bar: 5, beatsPerBar: 5 }] }, 'no meter the site counts'],
  [{ ...track, meterChanges: [{ bar: 9, beatsPerBar: 4 }, { bar: 5, beatsPerBar: 2, countSix: true }] }, 'rising order'],
  [{ ...track, meterChanges: [{ bar: 5, beatsPerBar: 4 }] }, 'not a change'],
  [{ ...track, barTimes: undefined }, 'needs barTimes'],
  [{ ...track, meterChanges: [{ bar: 40, beatsPerBar: 3 }] }, 'past the last measured bar'],
  [{ ...track, meterChanges: [{ bar: 5, beatsPerBar: 2 }] }, 'no meter the site counts'],
];
bad.forEach(([tr, why]) => ok(meterProblems(tr).some(m => m.includes(why)), `refused: ${why}`, meterProblems(tr)));
ok(meterBreakIn(track, 3, 6) === 5 && meterBreakIn(track, 5, 8) === 0 && meterBreakIn(track, 1, 12) === 5, 'a section across a change is found (bars 3-6: bar 5); one inside a meter is not');

if (process.argv.includes('--json')) console.log(J({ passes, fails, clicks: clicks.length, worstClickMs: +worstMs.toFixed(2), cards: same.cards, samples: same.samples, tracks: same.tracks, mixedCards: mixed.length }));
console.log(`meter-change-proof: ${passes} passed, ${fails} failed${fails ? '' : ` (click worst ${worstMs.toFixed(2)} ms; ${same.cards} one-meter cards, ${same.samples} cursor points equal the old code)`}`);
process.exit(fails ? 1 : 0);
