#!/usr/bin/env node
/* tools/song-build/parts-proof.mjs — the play-along builder's GUITAR PARTS (solos S5, 2026-12-17): the spec's "parts"
   branch (spec-v2.mjs model()), the part reader (parts.mjs partView / partJs), the lead audit's flags (leadFlags) and
   the card writer's dry run (card-v2.mjs through tools/new-playalong.mjs), each run on made-up or shipped data.
   checks.mjs 1gj runs it and pins its case count (PARTS_PROOF_PIN in tools/checks/cards.mjs).

     node tools/song-build/parts-proof.mjs        prints "parts-proof: N cases, F failed"; exit 1 on a failure

   1. Maggot Brain's shipped Lead (ca-93) rebuilt from its part file (parts-cases/maggot-brain-lead.txt, S4's notes plus
      the card's words): every note, every row count and every caption equal to class-activities.js's.
   2. partJs's JavaScript read back in a vm gives partView's data, every beat in full (each section adds up within 1bf's
      1e-6; a 6-digit rounding did not: S4's 95.999995).
   3. Each refusal, one made-up part (or spec) per rule, by the words of its sentence.
   4. The rows: two bars a row, split at the bar, the half bar, the beat over 12 notes.
   5. leadFlags: the owner by the share found (under 90%: Jonathan) and by a bend's target (always Jonathan); no miss, no
      flag; the video line on Jonathan's flags.
   6. new-playalong.mjs --dry-run on a made-up spec v2 with a part: the card gets otherViews.lead, 1er's EXPECT pin gets
      parts: true and the view list, REAL_LEADS gets the card; a spec with "otherViews" is refused. */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { partView, partJs, leadFlags, restCaption, EXPECT_END } from './parts.mjs';
import { model } from './spec-v2.mjs';
import { fretboard } from './shapes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let cases = 0, failed = 0;
const J = JSON.stringify;
function check(ok, what, detail = '') { cases++; if (!ok) { failed++; console.log(`✗ ${what}${detail ? ' — ' + detail : ''}`); } else if (process.argv.includes('--verbose')) console.log(`✓ ${what}`); }

/* ── 1. ca-93's Lead from its part file ── */
const ctx = { window: {}, console }; ctx.self = ctx.window; vm.createContext(ctx);
vm.runInContext(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), ctx);
const mb = ctx.window.CLASS_ACTIVITIES.find(x => x.id === 'ca-93');
const mbSecs = mb.card.sections.map(s => ({ label: s.label, label_es: s.label_es, fromBar: s.fromBar, bars: s.bars }));
const mbText = readFileSync(join(ROOT, 'tools/song-build/parts-cases/maggot-brain-lead.txt'), 'utf8');
const mbPart = partView('lead', mbText, { bpb: 6, secs: mbSecs });
check(mbPart.refusals.length === 0, 'Maggot Brain lead: the part file reads with no refusal', mbPart.refusals.join(' | '));
const L = mb.card.otherViews && mb.card.otherViews.lead;
check(!!L, 'ca-93 has otherViews.lead to compare with');
if (L && mbPart.part) {
  let eq = 0, tot = 0;
  L.sections.forEach((s, i) => { s.notes.forEach((n, k) => { tot++; if (J(n) === J(mbPart.part.sections[i].notes[k])) eq++; }); });
  check(eq === tot && J(mbPart.part.sections.map(s => s.notes.length)) === J(L.sections.map(s => s.notes.length)), `Maggot Brain lead: ${eq} of ${tot} card notes equal to ca-93's (key order included)`);
  check(J(mbPart.part.sections.map(s => s.rows)) === J(L.sections.map(s => s.rows)), 'Maggot Brain lead: every section\'s rows equal to ca-93\'s', J(mbPart.part.sections.map(s => s.rows)));
  check(mbPart.part.sections.every((s, i) => s.caption === L.sections[i].caption && s.caption_es === L.sections[i].caption_es), 'Maggot Brain lead: every section caption (EN + ES) equal to ca-93\'s');
  check(J(mbPart.part.caption) === J([L.caption, L.caption_es]) && J(mbPart.part.directions) === J([L.directions, L.directions_es]), 'Maggot Brain lead: the part\'s caption and directions equal to ca-93\'s');
  check(mbPart.counts.notes === 562 && mbPart.counts.bend === 110 && mbPart.counts.tech === 180, 'Maggot Brain lead: 562 notes, 110 bends, 180 with a technique (S4\'s counts)', J(mbPart.counts));
  /* ── 2. the JavaScript written reads back to the same data, full precision ── */
  const js = `({\n${partJs('lead', mbPart.part, mbSecs)}\n})`;
  const back = vm.runInNewContext(js).lead;
  check(J(back.sections.map(s => s.notes)) === J(L.sections.map(s => s.notes)), 'partJs: the written notes read back equal to ca-93\'s');
  check(J(back.sections.map(s => [s.label, s.label_es, s.fromBar, s.bars, s.rows])) === J(L.sections.map(s => [s.label, s.label_es, s.fromBar, s.bars, s.rows])), 'partJs: labels, bars and rows read back equal');
  const sums = back.sections.map(s => s.notes.reduce((a, n) => a + n.beats, 0) - s.bars * 6);
  check(sums.every(d => Math.abs(d) <= 1e-6), 'partJs: every section adds up to its bars within 1bf\'s 1e-6', J(sums));
  const r6 = back.sections.map(s => s.notes.reduce((a, n) => a + Math.round(n.beats * 1e6) / 1e6, 0) - s.bars * 6);
  check(r6.some(d => Math.abs(d) > 1e-6), 'the reason for full precision: a 6-digit rounding of the same notes misses 1bf\'s 1e-6 in some section', J(r6));
}

/* ── 3. the refusals: one made-up part per rule ── */
const SECS = [{ label: 'Intro', label_es: 'Intro', fromBar: 1, bars: 2 }, { label: 'Solo', label_es: 'Solo', fromBar: 3, bars: 2 }];
const HEAD = 'caption Lead · the solo | Punteo · el solo\ndirections Play it. | Tócalo.\n@Solo | Solo · bends | Solo · bends\nbpb 4\n';
const good = HEAD + '3 G14b1:2 G12:1 G14~:1\n4 r:4\n';
const ok0 = partView('lead', good, { bpb: 4, secs: SECS });
check(ok0.refusals.length === 0 && ok0.part.sections[0].rest && ok0.part.sections[0].notes.length === 1 && ok0.part.sections[1].notes.length === 4, 'a small part: the Intro is one rest, the Solo its notes and a rest', J(ok0.refusals.concat(ok0.part ? ok0.part.sections.map(s => s.notes.length) : [])));
check(J(restCaption('Intro', 'Intro', 2)) === J(['Intro · rest for 2 bars', 'Intro · descansa 2 compases']) && J(restCaption('Break', 'Pausa', 1)) === J(['Break · rest for one bar', 'Pausa · descansa un compás']), 'a rest-only section\'s caption: the two templates, one bar and many');
const refuses = (what, text, want, opts = {}) => {
  const r = partView('lead', text, { bpb: opts.bpb || 4, secs: opts.secs || SECS });
  check(r.refusals.some(x => x.includes(want)) && !r.part, `refused: ${what}`, r.refusals.join(' | ') || 'no refusal');
};
refuses('a bar that does not add up', HEAD + '3 G14:2 G12:1\n', 'adds up to 3 beats, not 4');
refuses('the part counts another meter', HEAD.replace('bpb 4', 'bpb 6') + '3 G14:6\n', 'the card 4');
refuses('no caption line', HEAD.replace(/^caption .*\n/m, '') + '3 G14:4\n', 'no "caption');
refuses('no directions line', HEAD.replace(/^directions .*\n/m, '') + '3 G14:4\n', 'no "directions');
refuses('a caption half missing', HEAD.replace('Punteo · el solo', '') + '3 G14:4\n', 'is "<English> | <Spanish>"');
refuses('an "@" line naming no section', HEAD + '@Chorus | Chorus · x | Coro · x\n3 G14:4\n', '"@Chorus" names no section');
refuses('a section it plays in with no caption', HEAD.replace(/^@Solo.*\n/m, '') + '3 G14:4\n', 'has no caption for it');
refuses('bars past the card', HEAD + '4 G14:4\n5 G14:4\n', "the card's bars are 1-4");
refuses('a note across a section line', HEAD.replace('@Solo', '@Intro | Intro · x | Intro · x\n@Solo') + '2 r:2 G14:2\n3 =:2 G12:2\n', 'sounds across the line between two sections');
refuses('a hammer-on opening a section', HEAD.replace('@Solo', '@Intro | Intro · x | Intro · x\n@Solo') + '2 r:3 G12:1\n3 hG14:4\n', 'section "Solo", notes[0]: into');
refuses('a bend that is no amount', HEAD + '3 G14b3:4\n', 'is not one of 0.5, 1, 1.5, 2');
refuses('13 notes in one beat', HEAD + '3 ' + Array(13).fill('G12:1/13').join(' ') + ' G12:3\n', 'holds 13 notes in one beat');
refuses('no note at all', HEAD + '3 r:4\n', 'has no note to play');

/* ── 4. the rows ── */
const dense = HEAD + '3 ' + Array(16).fill('G12:0.25').join(' ') + '\n4 G14:4\n';
const dv = partView('lead', dense, { bpb: 4, secs: SECS });
check(dv.part && J(dv.part.sections[1].rows) === J([8, 8, 1]), 'rows: 17 notes over two bars split at the bar (16 > 12), then the half bar (8 + 8), the next bar its own row', dv.part ? J(dv.part.sections[1].rows) : dv.refusals.join(' | '));
const two = partView('lead', HEAD + '3 G12:2 G14:2\n4 G12:4\n', { bpb: 4, secs: SECS });
check(two.part && J(two.part.sections[1].rows) === J([3]), 'rows: three notes over two bars are one row', two.part ? J(two.part.sections[1].rows) : '');
const long = partView('lead', HEAD + '3 G12:4\n4 =:4\n', { bpb: 4, secs: [{ label: 'Intro', fromBar: 1, bars: 2 }, { label: 'Solo', fromBar: 3, bars: 4 }] });
check(long.part && J(long.part.sections[1].rows) === J([1, 1]), 'rows: a row with no note starting in it is left out (a note held two bars, then a rest)', long.part ? J(long.part.sections[1].rows) : long.refusals.join(' | '));

/* strings struck together (a double stop, Just Like Heaven's riff): card chord data, named by the melody */
const dy = partView('lead', HEAD + '3 e0+B14:1 e0+B0+G4:1 A5+D7:1 r:1\n', { bpb: 4, secs: SECS });
const dn = dy.part && dy.part.sections[1].notes;
check(dn && J(dn.slice(0, 3)) === J([{ frets: [['e', 0], ['B', 14]], note: 'C#', midi: [64, 73], beats: 1 }, { frets: [['e', 0], ['B', 0], ['G', 4]], note: 'B', midi: [64, 59, 59], beats: 1 }, { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 }]), 'two or three strings at once: frets top string first, named by the highest fretted pitch, a fifth as a power chord', dn ? J(dn) : dy.refusals.join(' | '));
check(dy.part && J(vm.runInNewContext(`({\n${partJs('lead', dy.part, SECS)}\n})`).lead.sections[1].notes) === J(dn), 'partJs writes a double stop\'s lists and reads back equal');
refuses('a double stop naming one string twice', HEAD + '3 e0+e2:4\n', 'a string named twice');
refuses('a slide onto a double stop', HEAD + '3 G2:2 /G4+B0:2\n', 'is not a note, a rest or a tie');

/* ── 5. the lead audit's flags ── */
const row = (bar, ok, extra = {}) => ({ bar, beat: 0, midi: 69, ok, string: 'G', fret: 14, checks: ok ? [] : [{ check: 'pitch', midi: 69, rank: 9, below: 15, heard: false }], ...extra });
const C = { file: 'in/part-lead.txt', id: 'ca-99', record: 'x.mp3', dir: '/tmp/x' };
const all = leadFlags('lead', Array.from({ length: 20 }, (_, i) => row(i + 1, true)), C);
check(all.flags.length === 0 && all.line === 'lead: 20 of 20 notes found', 'leadFlags: every note found, no flag', J(all));
const most = leadFlags('lead', Array.from({ length: 20 }, (_, i) => row(i + 1, i !== 3)), C);
check(most.flags.length === 1 && most.flags[0].kind === 'lead-audit' && most.flags[0].owner === 'first-pass' && most.flags[0].evidence.misses.length === 1 && !most.flags[0].evidence.video, 'leadFlags: 19 of 20 (95%) is the first pass\'s, its miss listed, no video', J(most.flags));
const few = leadFlags('lead', Array.from({ length: 20 }, (_, i) => row(i + 1, i > 2)), C);
check(few.flags.length === 1 && few.flags[0].owner === 'jonathan' && few.flags[0].evidence.video && /--card ca-99 --part lead --from-bar 1/.test(few.flags[0].evidence.video.command), 'leadFlags: 17 of 20 (85%) is Jonathan\'s, with the Save video line', J(few.flags[0] && few.flags[0].owner));
const bentRows = Array.from({ length: 20 }, (_, i) => row(i + 1, true));
bentRows[5] = { ...row(6, true), bend: 1, checks: [{ check: 'target', midi: 71, rank: 2, below: 3, heard: true }] };
bentRows[6] = { ...row(7, false), bend: 1, checks: [{ check: 'target', midi: 71, rank: 8, below: 14, heard: false }, { check: 'fretted', midi: 69, rank: 9, below: 15, heard: false }] };
const bent = leadFlags('lead', bentRows, C);
const lb = bent.flags.find(f => f.kind === 'lead-bend'), la = bent.flags.find(f => f.kind === 'lead-audit');
check(lb && lb.owner === 'jonathan' && lb.evidence.notHeard.length === 1 && lb.evidence.notHeard[0].target === 'B4' && lb.evidence.video, 'leadFlags: a bend whose target is not heard is Jonathan\'s even at 95% found (its target named, the video line)', J(bent.flags.map(f => [f.kind, f.owner])));
check(la && la.owner === 'first-pass' && /target B4 not heard/.test(la.evidence.misses[0].why) && !/fretted/.test(la.evidence.misses[0].why), 'leadFlags: the miss says why (the target), not the fretted start the audit forgives');

/* ── 5b. review round 1 (2026-12-18): the EXPECT end matches an entry this writer wrote; a caption keeps its # ── */
{
  const tail = "'ca-89': { own: 'chords', list: ['lyrics', 'chords'] } };   // note";
  const tailP = "'ca-93': { own: 'tab', list: ['lead', 'tab'], parts: true } };   // note";
  check(EXPECT_END.test(tail) && EXPECT_END.test(tailP), 'EXPECT_END finds the map\'s end after a plain entry and after a parts entry (two builds with parts in a row)', J([EXPECT_END.test(tail), EXPECT_END.test(tailP)]));
  const sharp = partView('lead', HEAD.replace('caption Lead · the solo | Punteo · el solo', 'caption Lead · up to F# | Punteo · hasta el Fa#   # from the tab p2') + '3 G14:4  # a comment\n4 r:4\n', { bpb: 4, secs: SECS });
  check(sharp.refusals.length === 0 && J(sharp.part.caption) === J(['Lead · up to F#', 'Punteo · hasta el Fa#']), 'a caption keeps its # (F#, Fa#) and drops a " # " comment; a comment after a bar\'s notes still drops', J(sharp.refusals.concat(sharp.part ? [sharp.part.caption] : [])));
}

/* ── 6. the card writer's dry run, and the spec's parts branch ── */
const fb = fretboard(readFileSync(join(ROOT, 'guitar-diagrams.js'), 'utf8'), (m) => { throw new Error(m); });
const spec = {
  specVersion: 2, oneFile: true, songLang: 'en', song: 'Parts Proof Song', artist: 'Nobody', slug: 'parts-proof-song', fileSlug: 'nobody-parts-proof-song',
  key: 'Am', bpm: 100, feltBpm: 100, beatsPerBar: 4, anchor: 1, durationSec: 30, library: false, date: '2026-12-17', id: 'ca-999',
  intro: 'Play it.', intro_es: 'Tócalo.', loop: ['Am', 'G'],
  sections: [{ label: 'Intro', caption: 'Intro · Am and G', caption_es: 'Intro · Am y G', fromBar: 1, bars: 2 }, { label: 'Solo', caption: 'Solo · Am and G', caption_es: 'Solo · Am y G', fromBar: 3, bars: 2 }],
  parts: { lead: 'lead.txt' },
};
const mm = model(spec, fb, { partTexts: { lead: good } });
check(mm.refusals.length === 0 && mm.m.parts.lead && mm.m.parts.lead.part, 'spec v2: "parts" with its file reads through model()', mm.refusals.join(' | '));
const specRefuses = (what, S, want, partTexts = { lead: good }) => { const r = model(S, fb, { partTexts }); check(r.refusals.some(x => x.includes(want)), `spec v2 refuses ${what}`, r.refusals.join(' | ') || 'no refusal'); };
specRefuses('card data in "otherViews"', { ...spec, otherViews: { lead: {} } }, '"otherViews" is not a spec field');
specRefuses('a part named "rhythm"', { ...spec, parts: { rhythm: 'x.txt' } }, 'a part is "lead" or "advanced"');
specRefuses('a part with no file', { ...spec, parts: { lead: 3 } }, 'is the part file\'s path');
specRefuses('a part file it could not read', spec, 'could not be read', {});
specRefuses('"parts" not a map', { ...spec, parts: ['lead.txt'] }, '"parts" is { "lead"');
specRefuses('a part file that breaks a rule', spec, 'Part "lead": notes[0]: into \'h\'', { lead: HEAD + '3 hG14:4\n' });
const tmp = mkdtempSync(join(tmpdir(), 'parts-proof-'));
try {
  writeFileSync(join(tmp, 'lead.txt'), good);
  writeFileSync(join(tmp, 'spec.json'), J(spec));
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/new-playalong.mjs'), join(tmp, 'spec.json'), '--dry-run', '--root', ROOT], { encoding: 'utf8', timeout: 60000 });
  const out = (r.stdout || '') + (r.stderr || '');
  check(r.status === 0, 'new-playalong --dry-run takes a spec with a part', out.split('\n').filter(l => /refused|  - |new-playalong:/.test(l)).slice(0, 4).join(' | '));
  const card = /── class-activities\.js, last in the array ──\n([\s\S]*?)\n\n── the pins/.exec(out);
  let a = null;
  try { a = card && vm.runInNewContext('(' + card[1].trim().replace(/^\/\*[\s\S]*?\*\/\s*/, '').replace(/,\s*$/, '') + ')'); } catch (e) { check(false, 'the dry run\'s card is JavaScript', e.message); }
  const lv = a && a.card.otherViews && a.card.otherViews.lead;
  check(!!lv && lv.sections.length === 2 && J(lv.sections.map(s => [s.label, s.fromBar, s.bars])) === J(a.card.sections.map(s => [s.label, s.fromBar, s.bars])), 'the card gets otherViews.lead, section for section the card\'s', lv ? J(lv.sections.map(s => s.label)) : 'none');
  check(!!lv && lv.sections[0].caption === 'Intro · rest for 2 bars' && lv.sections[0].caption_es === 'Intro · descansa 2 compases' && lv.sections[1].notes[0].bend === 1 && lv.sections[1].notes[2].vibrato === true, 'the part as written: the resting Intro\'s caption, the bend, the vibrato', lv ? J(lv.sections) : '');
  check(/1er EXPECT 'ca-999': \{ own: 'chords', list: \['lead', 'chords'\], parts: true \} \(the Part switch: lead\)/.test(out) && /REAL_LEADS \(lead\.realLeads: ca-999:lead\)/.test(out), 'the pins it moves: 1er EXPECT with the Part switch, REAL_LEADS with the card', out.split('\n').filter(l => /card-views|fingerview-proof/.test(l)).join(' | '));
  check(/part lead: bars 3-4, 3 notes/.test(out), 'the dry run prints the part\'s counts');
  writeFileSync(join(tmp, 'spec.json'), J({ ...spec, otherViews: { lead: { sections: [] } } }));
  const r2 = spawnSync(process.execPath, [join(ROOT, 'tools/new-playalong.mjs'), join(tmp, 'spec.json'), '--dry-run', '--root', ROOT], { encoding: 'utf8', timeout: 60000 });
  check(r2.status === 2 && /"otherViews" is not a spec field/.test(r2.stderr || ''), 'new-playalong refuses a spec v2 with "otherViews" (exit 2, the sentence)', (r2.stderr || '').slice(0, 200));
} finally { rmSync(tmp, { recursive: true, force: true }); }

console.log(`parts-proof: ${cases} cases, ${failed} failed`);
process.exit(failed ? 1 : 0);
