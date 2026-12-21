#!/usr/bin/env node
/* tools/song-build/settle-test.mjs — the builder's 2026-12-21 rules on made-up numbers (Node only, under a second):
   which placement wins (place.mjs), which flags the code settles (settle.mjs), and that decisions.json may leave a
   settled flag out but never one of Jonathan's (flags.mjs). The whole chain on sound: closed-loop.mjs, case
   repeat-misheard. */
import { hasTrouble, recordIsBetter, nearIsGood, placedFlag } from './place.mjs';
import { settle, openFlags } from './settle.mjs';
import { checkDecisions, mergeFlags } from './flags.mjs';
let n = 0, bad = 0;
const ok = (what, cond) => { n++; if (!cond) { bad++; console.log('✗ ' + what); } };
const m = (off, fit, bars = 100, meter = 4) => ({ off, fit, bars, meter });

ok('the record wins when far more bars fit and no fewer words do', recordIsBetter(m(20, 10), m(2, 40)));
ok('a tie keeps the words', !recordIsBetter(m(2, 36), m(2, 36)));
ok('two bars better is not clear', !recordIsBetter(m(4, 30), m(2, 30)));
ok('4 bars of 100 is under the share', !recordIsBetter(m(10, 30), m(6, 30)));
ok('fewer chords on their words keeps the words', !recordIsBetter(m(20, 30), m(2, 29)));
ok('another meter keeps the words', !recordIsBetter(m(20, 10), m(2, 40, 100, 3)));
ok('the near run must be no worse on both', nearIsGood(m(2, 40), m(2, 40)) && !nearIsGood(m(2, 40), m(3, 40)) && !nearIsGood(m(2, 40), m(1, 39)));
ok('trouble is one of the placement flags', hasTrouble({ flags: [{ kind: 'chord-vs-bass' }] }) && !hasTrouble({ flags: [{ kind: 'record-longer' }] }));
{
  const w = { flags: [{ kind: 'chart-lacks-bars', owner: 'jonathan' }] };
  ok('a question only the dropped run asked Jonathan is named', /asked Jonathan about: chart-lacks-bars/.test(placedFlag(m(20, 10), m(2, 40), w, { flags: [] }, 'x').question));
  ok('and not when both ask it', !/asked Jonathan/.test(placedFlag(m(20, 10), m(2, 40), w, w, 'x').question));
}

const chart = '# "Song" - Band\n@Intro\n!Am G\n@Verse\n!Am  G\nba da ga\n!C\nla ma na\n';
const an = { bars: [['Am', 'A'], ['G', 'G'], ['Am', 'A'], ['Am', 'A'], ['C', 'C']].map(([c, r], i) => ({ bar: i + 1, chart: c, bassRoot: r, agree: true })) };
const sec = (bar, why) => ({ kind: 'section-start', question: 'q', proposed: bar, evidence: { bar, why } });
const F = (list, a = an, c = chart) => settle(mergeFlags([['t', list]]), { an: a, chart: c }).map(f => !!f.settled);
const one = (f, a, c) => F([f], a, c)[0];
const S3 = sec(3, 'first chord Am at 5.00 s (bar 3 beat 1); singing from 5.10 s (bar 3 beat 1)');
ok('a section start the bass and the singing both mark', one(S3));
ok('bar 1 is always looked at', !one(sec(1, 'first chord Am at 1.00 s (bar 1 beat 1); no words: the band alone')));
ok('not on another beat', !one(sec(3, 'first chord Am at 5.00 s (bar 3 beat 3); singing from 5.10 s (bar 3 beat 1)')));
ok('not when the singing is elsewhere', !one(sec(3, 'first chord Am at 5.00 s (bar 3 beat 1); singing from 9.10 s (bar 5 beat 1)')));
ok('not when the bass disagrees', !one(S3, { bars: an.bars.map(b => ({ ...b, agree: b.bar !== 3 })) }));
ok('a band-only start needs the bass to move there', one(sec(5, 'first chord C at 9.00 s (bar 5 beat 1); no words: the band alone')) && !one(sec(4, 'first chord Am at 7.00 s (bar 4 beat 1); no words: the band alone')));
ok('no section start is sure while a bar question is open', !F([S3, { kind: 'chart-lacks-bars', question: 'q', proposed: null, evidence: {} }])[0]);
ok('the language only when heard', one({ kind: 'language', proposed: 'en', evidence: { whisper: 'en' } }) && !one({ kind: 'language', proposed: 'en', evidence: { whisper: null } }) && !one({ kind: 'language', proposed: 'en', evidence: { whisper: 'es' } }));
ok('beat map: far from the line only', one({ kind: 'beat-map', proposed: 'map', evidence: { maxGapMs: 80 } }) && !one({ kind: 'beat-map', proposed: 'map', evidence: { maxGapMs: 18 } }) && !one({ kind: 'beat-map', proposed: 'grid', evidence: { maxGapMs: 12 } }));
ok('a chord line with no words', one({ kind: 'chord-word-missing', proposed: 'keep', evidence: { chordIndex: 0 } }) && !one({ kind: 'chord-word-missing', proposed: 'keep', evidence: { chordIndex: 2 } }));
ok('extra singing only on a chords-only chart', !one({ kind: 'sung-not-in-chart', proposed: null, evidence: {} }) && one({ kind: 'sung-not-in-chart', proposed: null, evidence: {} }, an, '@A\n!Am G\n'));
{
  const q = mergeFlags([['t', [{ kind: 'line-not-sung', proposed: 'keep', evidence: { line: 6 } }, { kind: 'chart-not-sung', proposed: 'keep', evidence: { line: 6 } }]]]);
  const s = settle(q, { an, chart });
  ok('one line, one question', /chart-not-sung-1/.test(s[0].settled) && !s[1].settled);
}
ok('left to the first pass', ['genre', 'songs-level', 'chord-vs-bass', 'word-vs-change', 'placed-by', 'chord-folded'].every(k => !one({ kind: k, proposed: 'x', evidence: {} })));

{
  const fl = settle(mergeFlags([['t', [{ kind: 'audit-shift', proposed: 'apply-once', evidence: {} }, { kind: 'genre', proposed: 'rock', evidence: {} }, { kind: 'meter', proposed: '4/4', evidence: {} }]]]), { an, chart });
  ok('Jonathan\'s flag is never settled', openFlags(fl).map(f => f.kind).join() === 'genre,meter');
  const chk = (answers, flags = fl) => checkDecisions(flags, 'x', { flags: 'x', answers });
  const g = { 'genre-1': { answer: 'pop', by: 'first-pass' } };
  const r = chk(g);
  ok('a settled flag needs no answer, the others do', r.answers['audit-shift-1'] === 'apply-once' && r.refusals.length === 1 && /meter-1/.test(r.refusals[0]));
  ok('an answer to a settled flag wins', chk({ ...g, 'audit-shift-1': { answer: 'none', by: 'first-pass' } }).answers['audit-shift-1'] === 'none');
  ok('"settled" on a flag of his changes nothing', chk(g, fl.map(f => ({ ...f, settled: 'x' }))).refusals.some(x => /meter-1/.test(x)));
}
console.log(`settle-test: ${n} cases, ${bad} failed`);
process.exit(bad ? 1 : 0);
