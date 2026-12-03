#!/usr/bin/env node
/* tools/live-strum-sim.mjs — "Which strum is it?" (live-strum.js), proved in Node on the REAL files.
   Run after any change to live-strum.js, its `strum` branches in live-quiz.js / live-quiz-teacher.js or the lq.*.strum
   strings. About 1 s. Exit 1 = a case failed. checks.mjs 1ga runs it.

   It loads live-quiz.js, live-quiz-teacher.js and live-strum.js into one VM (DOM and AudioContext stubbed) and checks:
     - the bank: exactly one quiz carries `strum`, choices a to d, flat scoring, countOnly, quiet;
     - the pool: 8 patterns of 8 slots (D, U, '.'), each one the site already teaches (SH_PATTERNS in coach-strum.js or
       a strumming card in class-activities.js);
     - the picker, for both levels, 5,000 rounds each on a seeded random source: four different known patterns, the
       played one among them under the letter named, never the same pattern twice running, Close = the three nearest,
       never the same letter three rounds running, every letter and every pattern turns up;
     - the console's round: Play a strum writes target.opts (four patterns) and neither the played pattern nor the
       answer anywhere in the patch, the round is in memory before the write, Reveal marks the in-memory answer through
       lqTeacherReveal, a console with no round in memory does nothing at Reveal and the strip offers the mark buttons;
     - the strip: both level chips and Play a strum; an open question shows Play again and Reveal; neither names the
       answer;
     - the sound on a fake AudioContext: scheduled, Stop cuts everything, a new Play cuts the old one first.
   Prints one summary line with denominators. */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8');
let fails = 0, cases = 0;
const ok = (cond, msg) => { cases++; if (!cond) { fails++; console.log('  FAIL ' + msg); } };

const noop = () => {};
const el = () => ({ innerHTML: '', textContent: '', classList: { add: noop, remove: noop, toggle: noop }, style: {}, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] });

/* A fake AudioContext and the site's playNote / pcClick, writing down what the game schedules. */
const audio = { ctxs: 0, voices: [], clicks: [] };
class FakeCtx { constructor() { audio.ctxs++; this.currentTime = 10; this.state = 'suspended'; } resume() { this.state = 'running'; } }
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
};
box.window = box;
vm.createContext(box);
const run = (src, name) => vm.runInContext(src, box, { filename: name });
run(read('i18n.js'), 'i18n.js');
run('var escHtml = s => String(s); var escAttr = s => String(s);', 'stubs');
run(read('live-quiz.js'), 'live-quiz.js');
run(read('live-quiz-teacher.js'), 'live-quiz-teacher.js');
run(read('live-strum.js'), 'live-strum.js');
const G = expr => vm.runInContext(expr, box);

/* ── The bank ── */
{
  const ids = G('Object.keys(LIVE_QUIZZES).filter(k => LIVE_QUIZZES[k].strum)');
  ok(ids.length === 1, `exactly one quiz carries strum (got ${JSON.stringify(ids)})`);
  const q = G(`JSON.parse(JSON.stringify(LIVE_QUIZZES[${JSON.stringify(ids[0])}]))`);
  ok(q.strum === true && JSON.stringify(q.choices.map(c => c.id)) === '["a","b","c","d"]', `choices are a, b, c, d (got ${JSON.stringify(q.choices && q.choices.map(c => c.id))})`);
  ok(q.speedBonus === false && q.countOnly === true && q.quiet === true, 'flat scoring, countOnly, quiet');
}

/* ── The pool ── */
const pats = G('lqSmPatterns()');
{
  ok(pats.length === 8 && new Set(pats).size === 8, `8 different patterns (got ${pats.length})`);
  ok(pats.every(p => /^[DU.]{8}$/.test(p)), 'each is 8 characters of D, U and .');
  // Sources: SH_PATTERNS slots (coach-strum.js) or a `pattern: '...'` in class-activities.js.
  const cs = read('coach-strum.js');
  const m = /const SH_PATTERNS = (\[[\s\S]*?\n\]);/.exec(cs);
  let sh = [];
  if (m) { try { sh = vm.runInNewContext(m[1]).map(p => p.slots.map(x => x || '.').join('')); } catch (e) { sh = []; } }
  const ca = read('class-activities.js');
  let found = 0; const lost = [];
  for (const p of pats) {
    if (sh.includes(p) || ca.includes(`pattern: '${p}'`)) found++; else lost.push(p);
  }
  ok(found === pats.length, `${found} of ${pats.length} patterns are in SH_PATTERNS (${sh.length} read) or a strumming card${lost.length ? ' (missing ' + lost.join(', ') + ')' : ''}`);
}

/* ── The picker ── */
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const diff = (a, b) => { let n = 0; for (let i = 0; i < 8; i++) if ((a[i] !== '.') !== (b[i] !== '.')) n++; return n; };
box.__rand = null;
let roundsTotal = 0;
for (const level of ['mixed', 'close']) {
  box.__rand = mulberry(level.length * 7919 + 5);
  const items = [];
  const seenAns = new Set(), seenPlayed = new Set(), seenOpt = new Set();
  let badOpts = 0, noPlayed = 0, badAns = 0, repeat = 0, run3 = 0, farther = 0;
  for (let i = 0; i < 5000; i++) {
    const r = G(`(function(){ var r = lqSmPick(${JSON.stringify(level)}, ${JSON.stringify(items.slice(-3))}, __rand); return JSON.parse(JSON.stringify(r)); })()`);
    roundsTotal++;
    if (r.opts.length !== 4 || new Set(r.opts).size !== 4 || !r.opts.every(p => pats.includes(p))) badOpts++;
    if (!r.opts.includes(r.played)) noPlayed++;
    if (r.opts['abcd'.indexOf(r.ans)] !== r.played) badAns++;
    if (items.length && items[items.length - 1].played === r.played) repeat++;
    const l2 = items.slice(-2).map(x => x.ans);
    if (l2.length === 2 && l2[0] === l2[1] && r.ans === l2[0]) run3++;
    if (level === 'close') {
      const chosen = r.opts.filter(p => p !== r.played);
      const far = Math.max(...chosen.map(p => diff(p, r.played)));
      if (pats.some(p => p !== r.played && !chosen.includes(p) && diff(p, r.played) < far)) farther++;
    }
    seenAns.add(r.ans); seenPlayed.add(r.played); r.opts.forEach(p => seenOpt.add(p));
    items.push({ played: r.played, ans: r.ans });
  }
  ok(badOpts === 0, `${level}: 5000 of 5000 rounds hold four different known patterns (${badOpts} did not)`);
  ok(noPlayed === 0 && badAns === 0, `${level}: the played pattern is among them under the letter named (${noPlayed} missing, ${badAns} wrong letter)`);
  ok(repeat === 0, `${level}: the played pattern is never the previous round's (${repeat} repeats)`);
  ok(run3 === 0, `${level}: the answer letter is never the same three rounds running (${run3} did)`);
  if (level === 'close') ok(farther === 0, `close: the three others are the three nearest by lqSmDiff (${farther} rounds had a nearer pattern left out)`);
  ok(seenAns.size === 4 && seenPlayed.size === 8 && seenOpt.size === 8, `${level}: every letter (${seenAns.size} of 4) and every pattern (${seenPlayed.size} played, ${seenOpt.size} shown, of 8) turns up`);
}

/* ── The console's round ── */
const written = [];
box.__written = written;
run(`
  lqTBusy = false;
  lqWrite = (patch, replace) => { __written.push({ patch, replace }); return Promise.resolve(true); };
  lqPaintControls = () => {};
  var __seen = null; var __realNext = lqTeacherNext;
  lqTeacherNext = function(){ __seen = lqSmRound && lqSmRound.key; return __realNext.apply(this, arguments); };
`, 'console-stubs');
box.firebase = { firestore: { FieldValue: { serverTimestamp: () => ({ __ts: true }) } } };
{
  run(`lqTSession = { sessionId: 'lq-t1', quizId: 'strum', state: 'lobby', qIndex: -1, totalQ: 10, scores: {}, limitSec: 0 }; lqSmRound = null; lqSmHist = { sessionId: null, items: [] };`, 'lobby');
  await G('lqTeacherOpenStrum()');
  ok(written.length === 1 && written[0].patch.state === 'question' && written[0].patch.qIndex === 0, 'Play a strum writes question 0');
  const patch = written[0].patch;
  const opts = patch.target && patch.target.opts;
  ok(Array.isArray(opts) && opts.length === 4 && opts.every(p => pats.includes(p)), `the written target carries four known patterns (${JSON.stringify(opts)})`);
  ok(G('__seen') === 'lq-t1#0', `the round is in memory before the write (${G('__seen')})`);
  const round = G('JSON.parse(JSON.stringify(lqSmRound))');
  const json = JSON.stringify(patch);
  ok(!('ans' in patch) && !('played' in patch) && patch.correct == null && !('ans' in patch.target) && !('played' in patch.target) && Object.keys(patch.target).join() === 'opts',
    `no answer or played field in the public doc (${Object.keys(patch).join(', ')}; target: ${Object.keys(patch.target).join(', ')})`);
  ok(json.split(round.played).length - 1 === 1 && !json.includes('"' + round.ans + '"') , 'the played pattern appears only once, as one of the four options, and the answer letter nowhere');
  ok(round.opts[ 'abcd'.indexOf(round.ans) ] === round.played && JSON.stringify(round.opts) === JSON.stringify(opts), 'the kept round matches the written options');
  ok(audio.voices.length > 0 && audio.clicks.length > 0, `and the strum plays (${audio.voices.length} notes, ${audio.clicks.length} clicks)`);

  // Reveal scores the in-memory answer.
  written.length = 0;
  box.__answers = [
    { uid: 'u1', sessionId: 'lq-t1', qIndex: 0, choice: round.ans, ms: 900 },
    { uid: 'u2', sessionId: 'lq-t1', qIndex: 0, choice: 'abcd'[('abcd'.indexOf(round.ans) + 1) % 4], ms: 900 }
  ];
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0 }); lqTAnswers = __answers;`, 'to-question');
  await G('lqTeacherRevealStrum()');
  const p = written[0] && written[0].patch;
  ok(p && p.state === 'reveal' && p.correct === round.ans, `Reveal marks the in-memory answer '${round.ans}' (got ${p && p.correct})`);
  ok(p && p.scores.u1.right === 1 && p.scores.u2.right === 0 && p.tally[round.ans] === 1, 'and scores through lqTeacherReveal: the right tap scores, the wrong one does not');

  // A reload: no round in memory.
  written.length = 0;
  run(`lqSmRound = null; lqTSession = Object.assign({}, lqTSession, { state: 'question', qIndex: 0 });`, 'reload');
  await G('lqTeacherRevealStrum()');
  ok(written.length === 0, 'with no round in memory (a reload) Reveal writes nothing');
  const head = G('lqSmQuestionHeadHtml(lqTSession, lqQuiz(lqTSession.quizId), "")');
  ok(/Mark the correct answer/.test(head) && ['a', 'b', 'c', 'd'].every(i => head.includes(`lqTeacherReveal('${i}')`)) && !/lqTeacherRevealStrum|lqTeacherSmReplay/.test(head), 'and the strip falls back to the four mark buttons');

  // Second press while opening, and the last question.
  written.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 0 });`, 'reveal0');
  await Promise.all([G('lqTeacherOpenStrum()'), G('lqTeacherOpenStrum()')]);
  ok(written.length === 1 && written[0].patch.qIndex === 1, `two quick presses open one question (${written.length} writes)`);
  written.length = 0;
  run(`lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 9 });`, 'last');
  await G('lqTeacherOpenStrum()');
  ok(written.length === 0, 'after the last of 10 questions it opens nothing');
  run(`lqWrite = () => Promise.resolve(false); lqTSession = Object.assign({}, lqTSession, { state: 'reveal', qIndex: 2 });`, 'failwrite');
  await G('lqTeacherOpenStrum()');
  ok(G('lqSmRound') === null, 'a write that fails leaves no round behind');
}

/* ── The strip ── */
{
  const quiz = G('lqQuiz("strum")');
  const picker = G('lqSmPickerHtml("")');
  ok(/>Mixed</.test(picker) && />Close</.test(picker) && /lqTeacherOpenStrum\(\)[^>]*>Play a strum</.test(picker), 'lobby: both level chips and Play a strum');
  ok(/class="lq-ctl go" onclick="lqTSmLevel='mixed'/.test(picker) && /class="lq-ctl ghost" onclick="lqTSmLevel='close'/.test(picker), 'Mixed is the selected chip by default');
  run(`lqSmRound = { key: 'lq-t1#0', played: 'DUDUDUDU', ans: 'b', opts: ['D.D.D.D.', 'DUDUDUDU', 'D.DU.UDU', '.U.U.U.U'] }; lqTSession = { sessionId: 'lq-t1', quizId: 'strum', state: 'question', qIndex: 0, totalQ: 10, scores: {} };`, 'open');
  const head = G('lqSmQuestionHeadHtml(lqTSession, lqQuiz("strum"), "")');
  ok(/lqTeacherSmReplay\(\)"[^>]*>Play again</.test(head) && /lqTeacherRevealStrum\(\)"[^>]*>Reveal</.test(head) && !/Mark the correct answer/.test(head), 'an open question: Play again and Reveal');
  const named = [picker, head].some(h => /DUDUDUDU|'b'|\bans\b|played/.test(h));
  ok(!named, 'neither the picker nor the open head names the answer or the pattern');
}

/* ── The sound ── */
{
  const reset = () => { audio.voices.length = 0; audio.clicks.length = 0; };
  reset();
  const started = G("lqSmPlay('D.DU.UDU')");
  const nPlay = 2 * ['D', 'U'].reduce((n, c) => n + 'D.DU.UDU'.split(c).length - 1, 0);   // 2 bars of 6 strums
  ok(started === true && audio.voices.length >= nPlay && audio.clicks.length === 12 && audio.clicks.every(c => c.at >= 10.9) && audio.ctxs === 1,
    `Play schedules sounds on the fake context (${audio.voices.length} notes, at least ${nPlay} strums, ${audio.clicks.length} of 12 clicks, ${audio.ctxs} context)`);
  const first = { v: audio.voices.slice(), c: audio.clicks.slice() };
  G('lqSmStopAudio()');
  ok(first.v.every(v => v.src.stopped === 0) && first.c.every(c => c.stopped === 0) && G('lqSmVoices.length') === 0 && G('lqSmClicks.length') === 0, `Stop cuts all ${first.v.length} notes and ${first.c.length} clicks`);
  reset();
  G("lqSmPlay('D.D.D.D.')");
  const a = { v: audio.voices.slice(), c: audio.clicks.slice() };
  G("lqSmPlay('DUDUDUDU')");
  ok(a.v.every(v => v.src.stopped === 0) && a.c.every(c => c.stopped === 0), `a new Play cuts the old one first (${a.v.length} notes, ${a.c.length} clicks)`);
  ok(G('lqSmVoices.length') > 0 && G('lqSmVoices.length') === audio.voices.length - a.v.length, 'and plays its own');
  ok(G("lqSmPlay('nonsense')") === false, 'a string that is not one of the eight patterns plays nothing');
  G('lqSmStopAudio()');
}

console.log(`live-strum-sim: 2 levels, ${roundsTotal} rounds, 8 patterns; ${cases - fails} of ${cases} cases pass`);
process.exit(fails ? 1 : 0);
