/* fv-clip/selftest.mjs — `node tools/fv-clip.mjs selftest [--browser]`.
   Without Chrome: the plan arithmetic at three tempos, the chord table (every usable name's MIDI numbers and sample
   files), the serve-time patches on today's class-activities.js and app/snippets.js (applied, and the result
   parses), the sound's first strum on the sample the plan puts it, the default titles, and the refusals.
   With --browser: one real 4-bar clip end to end, checked by tools/fv-clip/verify.mjs. Prints "N of N". */
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import * as P from './plan.mjs';
import { buildAudio, RATE, STRUM_GAP_SEC } from './audio.mjs';

export async function selftest({ browser = false, chrome = '' } = {}) {
  const { ROOT, makeClip } = await import('./make.mjs');
  let n = 0, bad = 0;
  const ok = (cond, what) => { n++; if (!cond) bad++; console.log(`  ${cond ? 'ok  ' : 'FAIL'}  ${what}`); };
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const refuses = (fn, re) => { try { fn(); return false; } catch (e) { return e instanceof P.Refusal && re.test(e.message); } };

  const lib = P.chordLibrary(ROOT), samples = P.sampleFiles(ROOT), table = P.chordTable(lib, samples, ROOT);
  const leadIn = P.viewLeadInBars(ROOT);
  console.log('fv-clip selftest');

  /* 1. The plan at three tempos. */
  for (const bpm of [60, 78, 120]) {
    const chords = P.parseChords('Em Am:1 Em', 2, table);
    const p = P.makePlan({ chords, loops: 2, bpm, strum: 'quarters', leadIn, click: true });
    const beat = 60 / bpm, bar = 4 * beat;
    const want = [0, 2, 3].map((b) => leadIn * bar + b * bar);   // Em at bar 1, Am at bar 3, Em at bar 4
    ok(near(p.bar, bar) && near(p.anchor, leadIn * bar) && p.totalBars === 10 && p.blocks.length === 6
      && p.blocks.slice(0, 3).every((b, i) => near(b.start, want[i])) && near(p.blocks[3].start, leadIn * bar + 5 * bar),
    `${bpm} BPM: bar ${bar.toFixed(3)} s, bar 1 at ${p.anchor.toFixed(3)} s (lead-in ${leadIn}), blocks at bars 0, 2, 3, 5…; 10 bars`);
    ok(p.strums.length === 40 && near(p.strums[0].t, p.anchor) && near(p.strums[5].t, p.anchor + bar + beat) && p.clicks.length === 4 * leadIn && near(p.clicks[3].t, 3 * beat),
      `${bpm} BPM: 40 quarter strums, strum 6 at bar 2 beat 2, ${4 * leadIn} count-in clicks a beat apart`);
    ok(near(p.videoSec, P.TITLE_SEC + (leadIn + 10) * bar + P.HOLD_SEC) && near(p.audioSec, (leadIn + 10) * bar + P.PAD_SEC) && near(p.firstStrumInVideo, P.TITLE_SEC + leadIn * bar),
      `${bpm} BPM: video ${p.videoSec.toFixed(2)} s = title + lead-in + 10 bars + hold; audio padded ${P.PAD_SEC} s`);
  }
  const e8 = P.makePlan({ chords: P.parseChords('G D', 1, table), loops: 1, bpm: 80, strum: 'eighths', leadIn, click: false });
  ok(e8.strums.length === 16 && e8.strums[1].dir === 'up' && near(e8.strums[1].t, e8.anchor + 0.375) && e8.clicks.length === 0, 'eighths: down-up, the up on the "and"; --no-click: no clicks');
  ok(P.makePlan({ chords: P.parseChords('C', 1, table), loops: 1, bpm: 70, strum: 'whole', leadIn, click: true }).strums.length === 1
    && P.makePlan({ chords: P.parseChords('C', 1, table), loops: 1, bpm: 70, strum: 'halves', leadIn, click: true }).strums.length === 2, 'whole: one strum a bar; halves: two');
  ok(P.parseChords('Em>Am>Em', 2, table).map((c) => c.name).join() === 'Em,Am,Em' && P.parseChords('Em,Am', 2, table).length === 2
    && P.parseChords('Em:2,Am:4', 2, table).map((c) => c.bars).join() === '2,4', 'chord lists: spaces, commas, ">", per-chord bars "Em:2,Am:4"');

  /* 2. The chord table. */
  const usable = table.filter((c) => c.usable), pos0 = table;
  const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
  const midiOk = usable.every((c) => c.strings.length && c.strings.every((x) => x.midi === OPEN[x.s] + x.f && samples[x.midi] && existsSync(join(ROOT, samples[x.midi]))));
  ok(midiOk, `chord table: ${usable.length} of ${pos0.length} names usable (library shapes and power chords); every one's MIDI numbers (open string + fret) have a sample file on disk`);
  ok(usable.every((c) => c.strings.every((x) => x.f === 0 || (x.finger >= 1 && x.finger <= 4))), `chord table: every fretted string of the ${usable.length} usable names has a finger`);
  const em = table.find((c) => c.name === 'Em');
  ok(em && em.strings.map((x) => x.midi).join() === '40,47,52,55,59,64', 'Em = 40 47 52 55 59 64 (the card ca-89 uses the same)');

  /* 2b. Bm, F#m, C#m and the power chords (2026-12-18). The view's own engine (fingerview-core.js, run in a vm)
     decides the finger numbers from the made-up card's notes, as the page does. */
  const core = (() => { const m = { exports: {} }; vm.runInNewContext(readFileSync(join(ROOT, 'fingerview-core.js'), 'utf8'), { module: m, window: {} }); return m.exports; })();
  const SI = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
  const viewFingers = (note) => {   /* the view's rule: the note's own fingers, else the library's exact shape */
    const frets = {}; note.frets.forEach(([st, f]) => { frets[SI[st]] = f; });
    const own = core.ownFingers(note, frets), libF = core.libraryFingers(lib, note.note, frets);
    return own || libF;
  };
  const fingersStr = (note) => { const f = viewFingers(note); return f ? note.frets.filter(([, fr]) => fr > 0).map(([st, fr]) => `${st}${fr}/${f[SI[st]] || '-'}`).join(' ') : 'none'; };
  const cardOf = (text, bars = 1) => { const tb = P.tableFor(ROOT, table, P.parseChords(text, bars, table).map((c) => c.name), samples);
    const pl = P.makePlan({ chords: P.parseChords(text, bars, table), loops: 1, bpm: 70, strum: 'quarters', leadIn, click: true });
    return { tb, notes: P.makeCard(pl, tb).card.sections[0].notes }; };
  const want = {
    Bm: 'D4/4 G4/3 B3/2 e2/1', 'F#m': 'D4/3 G2/1 B2/1 e2/1', 'C#m': 'D6/4 G6/3 B5/2 e4/1',
  };
  for (const [name, w] of Object.entries(want)) {
    const { notes } = cardOf(name);
    ok(fingersStr(notes[0]) === w && !notes[0].fingers, `${name}: the library's own shape on the card, the view gives a finger to every fretted dot (${fingersStr(notes[0])})`);
  }
  const placed = (text) => { const { notes } = cardOf(text); const seen = new Map(); notes.forEach((x) => seen.set(x.note, x)); return [...seen.values()]; };
  const eg = placed('E5 G5 A5');
  ok(eg.map((x) => `${x.note}:${fingersStr(x)}`).join(' | ') === 'E5:A7/1 D9/3 G9/4 | G5:E3/1 A5/3 D5/4 | A5:E5/1 A7/3 D7/4',
    `"E5 G5 A5": the play-along spots (as ca-89: E5 on A7, G5 on E3, A5 on E5), fingers 1 3 4 on every dot (${eg.map((x) => x.note + ' ' + fingersStr(x)).join(', ')})`);
  const ad = placed('A5 D5');
  ok(ad.map((x) => `${x.note}:${fingersStr(x)}`).join(' | ') === 'A5:E5/1 A7/3 D7/4 | D5:A5/1 D7/3 G7/4', `"A5 D5": A5 on E5, D5 on A5 (as ca-89), fingers 1 3 4 (${ad.map((x) => x.note + ' ' + fingersStr(x)).join(', ')})`);
  ok(eg.every((x) => Array.isArray(x.fingers) && x.fingers.length === 3 && JSON.stringify(x.midi) === JSON.stringify(x.frets.map(([st, f]) => OPEN[st] + f))),
    'power notes carry their own `fingers` (the card writer\'s field) and MIDI = open string + fret');
  const pw = table.filter((c) => c.power);
  ok(pw.length === P.POWER_ROOTS.length && pw.every((c) => c.usable && c.strings.length === 3 && Math.max(...c.strings.map((x) => x.f)) <= 10 && c.strings.every((x) => x.f > 0)),
    `${pw.length} power chords (X5 for every root, sharps and flats), each three fretted strings, top fret 10 or under, never open`);
  const tl = core.fvTimeline({ firstBar: 1, tr: { beatsPerBar: 4 }, sections: [{ notes: cardOf('Bm G E5 C#m').notes, fromBar: 1, bars: 4, reps: 1, beatEnds: [4, 8, 12, 16] }] }, { chords: lib });
  const ch = tl.events.filter((e) => e.kind === 'chord');
  ok(ch.length === 4 && ch.every((e) => e.fingers && e.places.every((q) => q.f === 0 || (q.finger >= 1 && q.finger <= 4))),
    `the view's own timeline (fvTimeline) on "Bm G E5 C#m": ${ch.filter((e) => e.fingers).length} of ${ch.length} chords with a finger on every fretted dot`);

  /* 3. The serve-time patches on today's files. */
  const plan = P.makePlan({ chords: P.parseChords('Em Am', 2, table), loops: 1, bpm: 70, strum: 'quarters', leadIn, click: true });
  const card = P.makeCard(plan, table), track = P.makeTrack(plan);
  const acts = P.patchActivities(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), card);
  const snip = P.patchSnippets(readFileSync(join(ROOT, 'app/snippets.js'), 'utf8'), track);
  let parses = true;
  for (const [f, t] of [['class-activities.js', acts], ['app/snippets.js', snip]]) { try { new vm.Script(t, { filename: f }); } catch (e) { parses = false; console.log('    ' + f + ': ' + e.message); } }
  ok(parses, 'the two patches apply to today\'s class-activities.js and app/snippets.js and the results parse');
  ok(card.card.sections[0].notes.length === 4 && card.card.sections[0].notes.every((x) => x.beats === 4)
    && JSON.stringify(card.card.sections[0].notes[2].frets) === JSON.stringify([['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]]),
  'the made-up card: one note a bar, Am\'s frets the library\'s (A0 D2 G2 B1 e0)');
  ok(track.beatsPerBar === 4 && !track.barTimes && near(track.anchor, plan.anchor) && !String(track.src).startsWith('private:'), 'the made-up track: bpm, 4 beats a bar, no barTimes, a public-style src');
  ok(/changed shape/.test((() => { try { P.patchSnippets('var x = 1;', track); } catch (e) { return e.message; } return ''; })()), 'a file that changed shape fails the patch loudly');

  /* 4. The sound: bar 1 beat 1 on the sample the plan puts it. */
  const pcm = buildAudio(plan, table, samples, ROOT);
  const a = Math.round(plan.anchor * RATE);
  let first = -1;
  for (let i = Math.round((plan.anchor - plan.beat / 2) * RATE); i < pcm.length; i++) if (pcm[i] !== 0) { first = i; break; }
  ok(first === a && pcm.length === Math.ceil(plan.audioSec * RATE), `the sound: first strum starts on sample ${first} (plan ${a}); ${(pcm.length / RATE).toFixed(2)} s long`);
  let clickAt = -1;
  for (let i = 0; i < pcm.length; i++) if (pcm[i] !== 0) { clickAt = i; break; }
  ok(clickAt <= 1 && STRUM_GAP_SEC === 0.012, 'the count-in click starts the file; strings 12 ms apart');

  /* 5. Titles. */
  const T = (s) => P.defaultTitle(s.split(' '));
  ok(T('Em Am Em') === 'Em to Am and Back' && T('Em Am Em Am') === 'Em to Am and Back' && T('G D') === 'G to D' && T('Em Am Dm') === 'Em to Am to Dm' && T('Em Am Dm Em') === 'Em to Am to Dm and Back',
    'titles: "Em to Am and Back", "G to D", "Em to Am to Dm", "Em to Am to Dm and Back"');

  /* 6. Refusals. */
  ok(refuses(() => P.parseChords('Em Xm', 2, table), /"Xm" is not in CHORD_DIAGRAMS\. Usable: E Em/), 'refused: an unknown chord (with the usable list)');
  ok(refuses(() => P.parseChords('Bm7b5', 2, table), /not in CHORD_DIAGRAMS/) && refuses(() => P.parseChords('H5', 2, table), /not in CHORD_DIAGRAMS/), 'refused: Bm7b5 and H5 (not chord names it knows)');
  const noSample = P.powerRow(ROOT, 'E5', 'A7', { 45: 'x' });
  ok(!noSample.usable && /no sample for MIDI 52, 59, 64/.test(noSample.why), 'refused by name: a pitch with no sample file (E5 at A7 without 52, 59, 64)');
  const noFinger = P.chordTable({ Q: { position: 0, chord: [[6, 'x', ''], [5, 3, ''], [4, 2, 2], [3, 0, 0], [2, 1, 1], [1, 0, 0]] } }, samples);
  ok(!noFinger[0].usable && /no finger on string 5/.test(noFinger[0].why), 'refused: a chord with a fretted string and no finger');
  ok(refuses(() => P.makePlan({ chords: P.parseChords('C', 1, table), loops: 1, bpm: 39, strum: 'quarters', leadIn, click: true }), /--bpm must be 40 to 160/)
    && refuses(() => P.makePlan({ chords: P.parseChords('C', 1, table), loops: 1, bpm: 161, strum: 'quarters', leadIn, click: true }), /--bpm/), 'refused: bpm 39 and 161');
  ok(refuses(() => P.makePlan({ chords: P.parseChords('C', 1, table), loops: 1, bpm: 70, strum: 'triplets', leadIn, click: true }), /--strum must be one of/), 'refused: an unknown strum');
  let inside = false;
  try { await makeClip({ chords: 'Em Am', bars: 1, loops: 1, bpm: 70, strum: 'quarters', click: true, out: join(ROOT, 'tmp-out'), lang: 'en', log: () => {} }); }
  catch (e) { inside = e instanceof P.Refusal && /inside the checkout/.test(e.message); }
  ok(inside, 'refused: --out inside the checkout');

  /* 6b. --gif on a made-up 5 s movie (ffmpeg's test picture; no Chrome): starts after the title, gif, frames, loop 0. */
  {
    const { makeGif, gifLoopCount } = await import('./gif.mjs');
    const { spawnSync } = await import('node:child_process');
    const d = mkdtempSync(join(tmpdir(), 'fv-clip-gif-'));
    try {
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=30:duration=5', '-pix_fmt', 'yuv420p', join(d, 't.mp4')]);
      const g = makeGif(join(d, 't.mp4'), join(d, 't.gif'), P.TITLE_SEC);
      ok(g.ok && g.frames === 30 && g.fps === 10 && g.width === 640 && g.loop === 0, `--gif: a 5 s movie from ${P.TITLE_SEC} s gives a gif of ${g.frames} frames (10 fps, want 30), ${g.width} px, loop ${g.loop}`);
      ok(gifLoopCount(Buffer.from('GIF89a')) === null, '--gif: a GIF with no loop block reads as "plays once" (refused)');
    } finally { rmSync(d, { recursive: true, force: true }); }
  }

  /* 7. One real clip. */
  if (browser) {
    const out = mkdtempSync(join(tmpdir(), 'fv-clip-selftest-'));
    try {
      const r = await makeClip({ chords: 'Em Am', bars: 2, loops: 1, bpm: 80, strum: 'quarters', click: true, out, lang: 'en', chrome, gif: true, log: (s) => console.log('    ' + s) });
      ok(r.ok && !!r.gif, `--browser: a real 4-bar clip and its GIF end to end (${r.verify.duration.toFixed(2)} s, first strum ${Math.round(r.verify.onsetErr * 1000)} ms off the plan, made in ${Math.round(r.seconds)} s)`);
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
  console.log(`fv-clip selftest: ${n - bad} of ${n}${bad ? ` (${bad} failed)` : ''}`);
  return bad ? 1 : 0;
}
