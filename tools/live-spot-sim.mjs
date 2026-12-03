#!/usr/bin/env node
/* tools/live-spot-sim.mjs — "Spot the mistake" (live-spot.js), proved in Node on the REAL files.
   Run after any change to live-spot.js, its `spot` branches in live-quiz.js / live-quiz-teacher.js, the drill it reads
   (app/drills-spot.js: spotModel, spotPick, spotLine, spotLineHtml), the cards behind LQ_SP_LINES or the lq.*.spot
   strings. About 1 s. Exit 1 = a case failed. checks.mjs 1gb runs it.

   It loads the whole app in a VM (tools/sim-app-page.mjs) for the drill's functions, and live-quiz.js,
   live-quiz-teacher.js and live-spot.js into a second VM (DOM and AudioContext stubbed) and checks:
     - the bank: one quiz of type 'spot', no choices or strings, flat scoring, countOnly, quiet;
     - every line of LQ_SP_LINES draws through the drill's model with at least 4 positions, and the tab has a tap
       button (data-spot-pick) for each one, chord lines too;
     - the line chooser (2,000 rounds on a seeded random source): never the same line twice running; the mistake is a
       valid position and never the one the last round on that line changed;
     - the console's round: Play the line writes target { line } and no position anywhere, the round is in memory
       before the write; Reveal writes 'reveal', correct 'p<pos>', target.played, a tally per position and scores the
       students who tapped the right position; Skip scores nobody; with no round in memory Reveal does nothing and the
       strip offers Skip this round;
     - the sound on a fake AudioContext: Play again and Hear it schedule sound, Stop cuts everything;
     - the strip: a chip for every line, Random line and Play the line, and no position named before Reveal.
   Prints one summary line with denominators. */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appPage } from './sim-app-page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8');
let fails = 0, cases = 0;
const ok = (cond, msg) => { cases++; if (!cond) { fails++; console.log('  FAIL ' + msg); } };

const noop = () => {};
const el = () => ({ innerHTML: '', textContent: '', classList: { add: noop, remove: noop, toggle: noop }, style: {}, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] });
const app = appPage(ROOT);

const audio = { voices: [], clicks: [] };
class FakeCtx { constructor() { this.currentTime = 10; this.state = 'suspended'; } resume() { this.state = 'running'; } }
const fakeCtx = new FakeCtx();
const box = {
  console, Math, JSON, Date, Promise, Set, Map, Number, String, Array, Object, isFinite, URLSearchParams,
  setTimeout: noop, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
  addEventListener: noop, removeEventListener: noop,
  localStorage: { getItem: () => null, setItem: noop }, sessionStorage: { getItem: () => null, setItem: noop },
  location: { search: '', hash: '', href: 'http://x/index.html' },
  performance: { timeOrigin: 0, now: () => 0 },
  document: { addEventListener: noop, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, currentScript: null, body: el(), documentElement: el(), activeElement: null },
  fetch: () => Promise.reject(new Error('no network in the sim')),
  getAudioCtx: () => fakeCtx,
  playNote: (midi, gain, at) => { const v = { midi, at, src: { stopped: null, stop(t) { this.stopped = t; } }, gain: { gain: { setTargetAtTime: noop }, disconnect: noop } }; audio.voices.push(v); return v; },
  pcClick: (at) => { const o = { at, stopped: null, stop(t) { this.stopped = t; }, disconnect: noop }; audio.clicks.push(o); return o; },
  // The drill's own functions, from the app's VM.
  spotModel: d => app.ctx.spotModel(d), spotPick: (M, p, r) => app.ctx.spotPick(M, p, r),
  spotLine: (M, w) => app.ctx.spotLine(M, w), spotLineHtml: (st, live) => app.ctx.spotLineHtml(st, live),
  jsonAttrArg: x => "'" + String(x).replace(/'/g, "\\'") + "'",
};
box.window = box;
vm.createContext(box);
const run = (src, name) => vm.runInContext(src, box, { filename: name });
run(read('i18n.js'), 'i18n.js');
run('var escHtml = s => String(s); var escAttr = s => String(s);', 'stubs');
run(read('live-quiz.js'), 'live-quiz.js');
run(read('live-quiz-teacher.js'), 'live-quiz-teacher.js');
run(read('live-spot.js'), 'live-spot.js');
const G = expr => vm.runInContext(expr, box);

/* ── The bank ── */
{
  const ids = G("Object.keys(LIVE_QUIZZES).filter(k => LIVE_QUIZZES[k].type === 'spot')");
  ok(ids.length === 1 && ids[0] === 'spot', `exactly one quiz has type 'spot' (got ${JSON.stringify(ids)})`);
  const q = G("JSON.parse(JSON.stringify(LIVE_QUIZZES['spot']))");
  ok(!q.choices && !q.strings, 'no choices and no strings (the positions come from the line)');
  ok(q.speedBonus === false && q.countOnly === true && q.quiet === true, 'flat scoring, countOnly, quiet');
}

/* ── The lines ── */
const lineIds = G('LQ_SP_LINES.map(l => l.id)');
const L = lineIds.length;
{
  ok(G('lqSpLines().length') === L, `${G('lqSpLines().length')} of ${L} lines draw through the drill's model (the strip offers them all)`);
  let models = 0, enough = 0, buttons = 0, chordLines = 0, chordDrawn = 0;
  for (const id of lineIds) {
    const info = G(`(function(){ var M = lqSpModel(${JSON.stringify(id)}); if(!M) return null; var h = lqSpTabHtml(M, true, -1, -1); return { n: M.items.length, chords: M.chords, picks: (h.match(/data-spot-pick="\\d+"/g) || []).length, line: lqSpLineOf(${JSON.stringify(id)}).chords === true }; })()`);
    if (!info) { console.log('  no model for ' + id); continue; }
    models++;
    if (info.n >= 4) enough++;
    if (info.picks === info.n) buttons++;
    if (info.line) { chordLines++; if (info.chords && info.picks === info.n) chordDrawn++; }
  }
  ok(models === L, `${models} of ${L} lines have a model`);
  ok(enough === L, `${enough} of ${L} lines have at least 4 positions`);
  ok(buttons === L, `${buttons} of ${L} lines draw one data-spot-pick button per position`);
  ok(chordLines > 0 && chordDrawn === chordLines, `${chordDrawn} of ${chordLines} chord lines render as chord lines with a button per position`);
}

/* ── The chooser ── */
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let roundsTotal = 0;
{
  box.__rand = mulberry(4242);
  const items = [];
  let sameLine = 0, badPos = 0, samePos = 0, noWrong = 0; const seenLines = new Set();
  for (let i = 0; i < 2000; i++) {
    const line = G(`lqSpChooseLine('random', ${JSON.stringify(items)}, __rand)`);
    const w = G(`(function(){ var w = lqSpChooseWrong(${JSON.stringify(line)}, ${JSON.stringify(items)}, __rand); return w && JSON.parse(JSON.stringify(w)); })()`);
    roundsTotal++;
    if (!w) { noWrong++; continue; }
    const n = G(`lqSpModel(${JSON.stringify(line)}).items.length`);
    const prevSame = items.filter(x => x.line === line).pop();
    if (items.length && items[items.length - 1].line === line) sameLine++;
    if (!(Number.isInteger(w.pos) && w.pos >= 0 && w.pos < n)) badPos++;
    if (prevSame && prevSame.pos === w.pos) samePos++;
    seenLines.add(line);
    items.push({ line, pos: w.pos });
  }
  ok(noWrong === 0, `2000 of 2000 rounds got a mistake (${noWrong} did not)`);
  ok(sameLine === 0, `the same line never comes twice running (${sameLine} did)`);
  ok(badPos === 0, `every mistake is a valid position of its line (${badPos} were not)`);
  ok(samePos === 0, `never the position the last round on the same line changed (${samePos} were)`);
  ok(seenLines.size === L, `every line turns up (${seenLines.size} of ${L})`);
  ok(G("lqSpChooseLine('wt-verse', [], Math.random)") === 'wt-verse' && G("lqSpChooseLine('nope', [], Math.random)") === null, 'a named line is that line; an unknown one is null');
}

/* ── The console's round ── */
const written = [];
box.__written = written;
run(`
  lqTBusy = false;
  lqWrite = (patch, replace) => { __written.push({ patch, replace }); return Promise.resolve(true); };
  lqPaintControls = () => {};
  var __seen = null; var __realNext = lqTeacherNext;
  lqTeacherNext = function(){ __seen = lqSpRound && lqSpRound.key; return __realNext.apply(this, arguments); };
`, 'console-stubs');
box.firebase = { firestore: { FieldValue: { serverTimestamp: () => ({ __ts: true }) } } };
let opened = null;
{
  run(`lqTSession = { sessionId: 'lq-p1', quizId: 'spot', state: 'lobby', qIndex: -1, totalQ: 10, scores: {}, limitSec: 0 }; lqSpRound = null; lqSpHist = { sessionId: null, items: [] }; lqTSpLine = 'wt-verse';`, 'lobby');
  await G('lqTeacherOpenSpot()');
  ok(written.length === 1 && written[0].patch.state === 'question' && written[0].patch.qIndex === 0, 'Play the line writes question 0');
  const patch = written[0].patch, json = JSON.stringify(patch);
  ok(patch.target && Object.keys(patch.target).join() === 'line' && patch.target.line === 'wt-verse', `target holds the line only (${JSON.stringify(patch.target)})`);
  ok(patch.correct == null && !/"p\d+"/.test(json) && !/played|wrong|pos|midi|fret/.test(json), 'no position and nothing played anywhere in the public doc');
  ok(G('__seen') === 'lq-p1#0', `the round is in memory before the write (${G('__seen')})`);
  opened = G('JSON.parse(JSON.stringify(lqSpRound))');
  ok(opened.line === 'wt-verse' && G('lqSpHist.items.length') === 1, 'the round and its history are kept');
  ok(audio.voices.length > 0 && audio.clicks.length === G("lqSpModel('wt-verse').bpb"), `and the line plays (${audio.voices.length} notes, ${audio.clicks.length} count-in clicks)`);

  // Reveal.
  const pos = opened.wrong.pos, n = G("lqSpModel('wt-verse').items.length"), other = (pos + 1) % n;
  written.length = 0;
  box.__answers = [
    { uid: 'u1', sessionId: 'lq-p1', qIndex: 0, choice: 'p' + pos, ms: 900 },
    { uid: 'u2', sessionId: 'lq-p1', qIndex: 0, choice: 'p' + other, ms: 900 },
    { uid: 'u3', sessionId: 'lq-p1', qIndex: 0, choice: 'p' + pos, ms: 900 },
    { uid: 'u4', sessionId: 'lq-p1', qIndex: 5, choice: 'p' + pos, ms: 900 }
  ];
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0, scores: { 'u-old': { pts: 2000, right: 2, answered: 3, last: 1000, lastRight: true } } }); lqTAnswers = __answers;`, 'to-question');
  await G('lqTeacherRevealSpot()');
  const p = written[0] && written[0].patch;
  ok(p && p.state === 'reveal' && p.correct === 'p' + pos, `Reveal writes state reveal and correct 'p${pos}' (got ${p && p.correct})`);
  const wantPlayed = G('lqSpRound.wrong.fret');
  ok(p && p.target && p.target.line === 'wt-verse' && p.target.played === wantPlayed && wantPlayed !== undefined, `target.played is what was played there (${p && p.target && p.target.played})`);
  ok(p && Object.keys(p.tally).length === n && p.tally['p' + pos] === 2 && p.tally['p' + other] === 1, `a tally per position (${Object.keys(p.tally).length} of ${n}), 2 on the right one, 1 on the other`);
  ok(p && p.scores.u1.right === 1 && p.scores.u3.right === 1 && p.scores.u2.right === 0 && p.scores.u1.pts === 1000 && !p.scores.u4, 'the two who tapped the right position score 1000, the other scores 0, an old round is ignored');
  ok(p && p.scores['u-old'].pts === 2000 && p.scores['u-old'].last === 0, 'a student who sat the round out keeps their points, +0');

  // Replay and Hear it.
  audio.voices.length = 0; audio.clicks.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0 });`, 'again');
  G('lqTeacherSpReplay()');
  ok(audio.voices.length > 0 && audio.clicks.length > 0, `Play again schedules the line (${audio.voices.length} notes, ${audio.clicks.length} clicks)`);
  const replayVoices = audio.voices.slice(), replayClicks = audio.clicks.slice();
  audio.voices.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 0 });`, 'hear');
  G('lqTeacherSpHear()');
  ok(audio.voices.length >= 2 && audio.voices[0].at < audio.voices[audio.voices.length - 1].at && replayVoices.every(v => v.src.stopped === 0) && replayClicks.every(c => c.stopped === 0),
    `Hear it plays wrong then right (${audio.voices.length} notes) and cut the line still sounding`);
  const hear = audio.voices.slice();
  G('lqSpStopAudio()');
  ok(hear.every(v => v.src.stopped === 0) && G('lqSpVoices.length') === 0 && G('lqSpClicks.length') === 0, `Stop cuts all ${hear.length} notes`);

  // Skip.
  written.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0, scores: { 'u-old': { pts: 2000, right: 2, answered: 3, last: 1000, lastRight: true }, u1: { pts: 1000, right: 1, answered: 1, last: 1000, lastRight: true } } });`, 'skip-setup');
  await G('lqTeacherSkipSpot()');
  const sk = written[0] && written[0].patch;
  ok(sk && sk.state === 'reveal' && sk.correct === null && Object.values(sk.scores).every(s => s.last === 0) && sk.scores.u1.pts === 1000 && sk.scores['u-old'].pts === 2000,
    'Skip writes reveal with correct null and scores nobody (every last is 0, totals unchanged)');

  // A reload: no round in memory.
  written.length = 0;
  run(`lqSpRound = null; lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0 });`, 'reload');
  await G('lqTeacherRevealSpot()');
  ok(written.length === 0, 'with no round in memory (a reload) Reveal writes nothing');
  const head = G('lqSpQuestionHeadHtml(lqTSession, lqQuiz("spot"), "")');
  ok(/Skip this round/.test(head) && /lqTeacherSkipSpot\(\)/.test(head) && !/lqTeacherRevealSpot|lqTeacherSpReplay/.test(head), 'and the head offers Skip this round');
  ok(G('(lqTSession = Object.assign({}, lqTSession, { state: "reveal" }), lqSpPickerHtml(""))').indexOf('lqTeacherSpHear') < 0, 'with no round in memory the strip offers no Hear it');

  // Open and last-question rules.
  written.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 0 });`, 'reveal0');
  await Promise.all([G('lqTeacherOpenSpot()'), G('lqTeacherOpenSpot()')]);
  ok(written.length === 1 && written[0].patch.qIndex === 1, `two quick presses open one question (${written.length} writes)`);
  written.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 9 });`, 'last');
  await G('lqTeacherOpenSpot()');
  ok(written.length === 0, 'after the last of 10 questions it opens nothing');
  run(`lqWrite = () => Promise.resolve(false); lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 2 });`, 'failwrite');
  await G('lqTeacherOpenSpot()');
  ok(G('lqSpRound') === null, 'a write that fails leaves no round behind');
}

/* ── The strip ── */
{
  run(`lqTSession = { sessionId: 'lq-p2', quizId: 'spot', state: 'lobby', qIndex: -1, totalQ: 10, scores: {} }; lqSpRound = null; lqTSpLine = 'random';`, 'strip-lobby');
  const picker = G('lqSpPickerHtml("")');
  const labels = G('LQ_SP_LINES.map(l => l.label)');
  const have = labels.filter(l => picker.includes('>' + l + '<')).length;
  ok(have === labels.length, `${have} of ${labels.length} line chips are in the strip`);
  ok(/>Random line</.test(picker) && /lqTeacherOpenSpot\(\)[^>]*>Play the line</.test(picker), 'Random line and Play the line');
  ok(/class="lq-ctl go" onclick="lqTSpLine='random'/.test(picker), 'Random line is the selected chip by default');
  run(`lqSpRound = { key: 'lq-p2#0', line: 'wt-verse', wrong: { pos: 3, midi: [60], fret: 5 } }; lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0 });`, 'strip-open');
  const head = G('lqSpQuestionHeadHtml(lqTSession, lqQuiz("spot"), "")');
  ok(/lqTeacherSpReplay\(\)"[^>]*>Play again</.test(head) && /lqTeacherRevealSpot\(\)"[^>]*>Reveal</.test(head) && !/Skip this round/.test(head), 'an open question: Play again and Reveal');
  ok(![picker, head].some(h => /\bp\d+\b|data-spot-pick|fret|wrong/i.test(h.replace(/class="[^"]*"/g, ''))), 'nothing in the strip names a position before Reveal');
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal' });`, 'strip-reveal');
  ok(/lqTeacherSpHear\(\)/.test(G('lqSpPickerHtml("")')), 'after Reveal the strip offers Hear it');
}

console.log(`live-spot-sim: ${L} lines, ${roundsTotal} rounds; ${cases - fails} of ${cases} cases pass`);
process.exit(fails ? 1 : 0);
