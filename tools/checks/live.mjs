/* tools/checks/live.mjs — the live quiz and Live In-Class Games: timers, reveal, no names, the games list, each
   game's sim, the update reload hold.
   Sections: 1cb, 1cw, 1cm, 1dk, 1cu, 1ey, 1ez, 1ga, 1gb, 1fd, 1gc, 1di.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, rulesGate, C, ok, err, head, TALLY } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   1cb. LIVE QUIZ — a repaint keeps the countdown's real time left
   (2026-10-26 audit, MISC-1). The question HTML draws the timer at the FULL
   limit, and the stage is repainted on every answer. Without a resync right
   after the paint the projector flickered back to "20" on each answer, and an
   answer landing after "Time's up" froze it on "20" (2.5 on a fret round)
   until Reveal; the student screen did the same on a language switch, with
   its choice buttons enabled again. EXECUTES the real live-quiz.js in its own
   VM with a minimal fake DOM (the file must not depend on app.js, so none is
   loaded) and repaints every timed question view — stage mc, stage fret,
   student mc, student fret, and (2026-11-10) stage + student "Name the power
   chord" (type 'pcname') — once mid-countdown and once after time-up.
   Pinned at 12 cases so a view that stops rendering cannot drop out silently.
   ════════════════════════════════════════════════════════════════════ */
const LQ_TIMER_CASES = 12;
function checkLiveQuizTimerRepaint() {
  head('1cb. Live quiz: a repaint keeps the countdown\'s real time left');
  let bad = 0, cases = 0;
  const flag = m => { err(`1cb: ${m}`); TALLY.problems++; bad++; };
  const TIME_UP = '<time up>';
  const byId = {};
  const mkEl = id => {
    const cls = new Set();
    const el = { id, textContent: '', buttons: [], kids: [],
      classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) },
      setAttribute() {}, hasAttribute: () => false, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [] };
    let html = '';
    Object.defineProperty(el, 'innerHTML', { get: () => html, set(h) {
      html = String(h);
      for (const k of el.kids) delete byId[k];
      el.kids = []; el.buttons = [];
      for (const m of html.matchAll(/<div class="lq(?:-st)?-timer" id="([^"]+)"[^>]*>([^<]*)<\/div>/g)) {
        const c = mkEl(m[1]); c.textContent = m[2]; byId[m[1]] = c; el.kids.push(m[1]);
      }
      for (const _ of html.matchAll(/class="lq-choice"/g)) el.buttons.push({ disabled: false });
    } });
    return el;
  };
  for (const id of ['lq-stage', 'lq-controls', 'live-quiz-body']) byId[id] = mkEl(id);
  let now = 1e6;
  const box = {
    console: { log() {}, warn() {}, error() {} },
    performance: { now: () => now },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    document: { hidden: false, getElementById: id => byId[id] || null,
      querySelectorAll: sel => (sel === '#live-quiz-body .lq-choice' ? byId['live-quiz-body'].buttons : []),
      addEventListener() {}, body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => mkEl('x'), contains: () => false },
    t: k => (k === 'lq.timeUp' ? TIME_UP : k), tIn: k => k,
    escHtml: s => String(s), escAttr: s => String(s), applyI18n() {}, firebase: {}
  };
  box.window = { addEventListener() {} };
  try {
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
    vm.runInContext('var teacherView = "livequiz";', box);
  } catch (e) { flag(`live-quiz.js would not load in the test VM: ${e.message}`); return; }
  const fretId = vm.runInContext('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "fret") || ""', box);
  const mcId = vm.runInContext('Object.keys(LIVE_QUIZZES).find(k => (LIVE_QUIZZES[k].type || "mc") === "mc") || ""', box);
  const pcNameId = vm.runInContext('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "pcname") || ""', box);
  if (!fretId || !mcId || !pcNameId) { flag(`the bank needs one mc, one fret and one pcname quiz to test (mc: ${mcId || 'none'}, fret: ${fretId || 'none'}, pcname: ${pcNameId || 'none'})`); return; }
  const FRET_T = { string: 'lowE', note: 'G' }, PC_T = { string: 'lowE', fret: 3 };
  const views = [
    { name: 'stage mc', quiz: mcId, limit: 20, stage: true },
    { name: 'stage fret', quiz: fretId, limit: 2.5, stage: true, target: FRET_T },
    { name: 'student mc', quiz: mcId, limit: 20, stage: false },
    { name: 'student fret', quiz: fretId, limit: 2.5, stage: false, target: FRET_T },
    { name: 'stage pcname', quiz: pcNameId, limit: 20, stage: true, target: PC_T },
    { name: 'student pcname', quiz: pcNameId, limit: 2.5, stage: false, target: PC_T }
  ];
  for (const v of views) {
    for (const [when, goneMs, want] of [['mid-countdown', v.limit === 20 ? 7200 : 1000, v.limit === 20 ? '13' : '1.5'], ['after time-up', v.limit * 1000 + 3000, TIME_UP]]) {
      const sess = JSON.stringify({ state: 'question', sessionId: `S-${v.name}-${when}`, qIndex: 0, quizId: v.quiz, limitSec: v.limit, target: v.target || null, scores: {} });
      const timerId = v.stage ? 'lq-st-timer' : 'lq-timer';
      try {
        vm.runInContext(v.stage
          ? `lqTSession = ${sess}; lqTQOpenedAt = ${now - goneMs}; lqTAnswers = [{ sessionId: lqTSession.sessionId, qIndex: 0, uid: 'u1', name: 'A', choice: 'a' }]; lqPaintStage();`
          : `lqSession = ${sess}; lqQOpenedAt = ${now - goneMs}; lqMyAnswer = null; lqRestoring = null; lqRenderStudent();`, box);
      } catch (e) { flag(`${v.name} ${when}: the repaint threw ${e.message}`); continue; }
      cases++;
      const el = byId[timerId];
      if (!el) { flag(`${v.name} ${when}: no #${timerId} on a timed question`); continue; }
      if (el.textContent !== want) flag(`${v.name} ${when}: the repainted timer reads "${el.textContent}", want "${want === TIME_UP ? "Time's up" : want}" — re-sync the tick right after the paint (lqStageSyncTick / lqSyncTick)`);
      if (want === TIME_UP && !el.classList.contains('out')) flag(`${v.name} ${when}: the repainted timer lost its "out" colour`);
      if (want === TIME_UP && (v.name === 'student mc' || v.name === 'student pcname')) {
        const b = byId['live-quiz-body'].buttons;
        if (!b.length || b.some(x => !x.disabled)) flag(`${v.name} after time-up: ${b.filter(x => !x.disabled).length} of ${b.length} choice buttons are enabled again after the repaint`);
      }
    }
  }
  if (cases !== LQ_TIMER_CASES) flag(`ran ${cases} repaint cases, pinned at ${LQ_TIMER_CASES}`);
  if (bad === 0) ok(`${cases} timed live-quiz repaints (stage + student, mc + fret + pcname, mid-countdown + after time-up) keep the real time left`);
}

/* ════════════════════════════════════════════════════════════════════
   1cw. LIVE QUIZ — "Reveal when time runs out" (Jonathan, 2026-11-12)
   The console presses Reveal itself when a timed round's clock runs out, on
   quizzes the app scores (fret, pcname). EXECUTES the real live-quiz.js in a
   VM with a fake clock and timers and pins: the option is ON by default; a
   timed fret and pcname round reveal once the timer fires and not before it
   is due (limit + grace); an mc round never does (no answer key); switched
   off, nothing fires; and the mc start strip shows no checkbox.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveQuizAutoReveal() {
  head('1cw. Live quiz: Reveal when time runs out');
  let bad = 0, cases = 0;
  const flag = m => { err(`1cw: ${m}`); TALLY.problems++; bad++; };
  let now = 1e6, timers = [];
  const store = {};
  const box = {
    console: { log() {}, warn() {}, error() {} },
    performance: { now: () => now },
    setInterval: () => 1, clearInterval() {},
    setTimeout: (f, ms) => { const t = { f, at: now + ms, live: true }; timers.push(t); return t; },
    clearTimeout: t => { if (t) t.live = false; },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    sessionStorage: { getItem: () => null, setItem() {} },
    document: { hidden: false, getElementById: () => null, querySelectorAll: () => [], addEventListener() {},
      body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => ({}), contains: () => false },
    t: k => k, tIn: k => k, escHtml: x => String(x), escAttr: x => String(x), applyI18n() {}, alert() {},
    firebase: { firestore: { FieldValue: function () {} } }
  };
  box.firebase.firestore.FieldValue.serverTimestamp = () => null;
  box.window = { addEventListener() {} };
  try {
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
  } catch (e) { flag(`live-quiz.js would not load in the test VM: ${e.message}`); return; }
  if (vm.runInContext('lqTAutoReveal', box) !== true) flag('the option is not ON by default (lqTAutoReveal)');
  const id = type => vm.runInContext(`Object.keys(LIVE_QUIZZES).find(k => (LIVE_QUIZZES[k].type || "mc") === "${type}") || ""`, box);
  const fretId = id('fret'), pcId = id('pcname'), mcId = id('mc');
  if (!fretId || !pcId || !mcId) { flag('the bank needs one mc, one fret and one pcname quiz to test'); return; }
  if (vm.runInContext(`lqAutoRevealInputHtml(${JSON.stringify(mcId)})`, box) !== '') flag('the mc quiz shows a "Reveal when time runs out" box (it has no answer key)');
  if (!/id="lq-autoreveal"[^>]* checked/.test(vm.runInContext(`lqAutoRevealInputHtml(${JSON.stringify(fretId)})`, box))) flag('the fret quiz\'s box is missing or not ticked by default');
  const runDue = () => { let fired; do { fired = false; for (const t of timers) if (t.live && t.at <= now) { t.live = false; t.f(); fired = true; } } while (fired); };
  const rounds = [
    { name: 'fret', quiz: fretId, target: { string: 'lowE', note: 'G' }, on: true, want: true },
    { name: 'pcname', quiz: pcId, target: { string: 'lowE', fret: 3 }, on: true, want: true },
    { name: 'mc', quiz: mcId, target: null, on: true, want: false },
    { name: 'fret, switched off', quiz: fretId, target: { string: 'lowE', note: 'G' }, on: false, want: false }
  ];
  for (const r of rounds) {
    timers = [];
    const sess = JSON.stringify({ state: 'question', sessionId: 'S-' + r.name, qIndex: 0, quizId: r.quiz, limitSec: 5, target: r.target, scores: {} });
    try {
      vm.runInContext(`lqTPreview = true; lqTAutoReveal = ${r.on}; lqTAnswers = []; lqTSession = ${sess}; lqTQOpenedAt = ${now}; lqTArmAutoReveal();`, box);
      now += 5000; runDue();
      const early = vm.runInContext('lqTSession.state', box);
      if (early !== 'question') flag(`${r.name}: revealed at 0 s, before the grace for late taps`);
      now += 2000; runDue();
    } catch (e) { flag(`${r.name}: threw ${e.message}`); continue; }
    cases++;
    const st = vm.runInContext('lqTSession.state', box);
    if (r.want && st !== 'reveal') flag(`${r.name}: time ran out and the round is still "${st}", want "reveal"`);
    if (!r.want && st !== 'question') flag(`${r.name}: the round went to "${st}" on its own; it must wait for the teacher`);
  }
  vm.runInContext('lqTSetAutoReveal(false)', box);
  if (store['gc-lq-autoreveal'] !== '0') flag('switching it off is not remembered (gc-lq-autoreveal)');
  if (cases !== 4) flag(`ran ${cases} rounds, pinned at 4`);
  if (bad === 0) ok(`${cases} timed rounds: fret and pcname reveal when time runs out (after the grace), mc and switched-off wait; default ON, mc shows no box`);
}

/* ════════════════════════════════════════════════════════════════════
   1cm. LIVE QUIZ — the public session doc holds NO name (Jonathan, 2026-11-05)
   liveQuiz/current is read by every signed-in account, and its `scores` map is
   keyed by uid. A display name there ties every other uid-keyed doc on the site
   (the class rank, the minutes boards, config/class's uid maps, the Top 5) to a
   person; Jonathan's rule is that no per-period minutes may be tied to a name,
   readable by anyone. Names live only in the teacher-only answers/{uid} docs,
   and the projected wall (the teacher's screen) builds its leaderboard from
   them. EXECUTES the real live-quiz.js in a VM and (1) scores a round for rows
   that carry names, on top of an OLDER session doc whose scores still hold one,
   and fails if a name survives in what would be written; (2) draws the student's
   end screen from scores that still hold names and fails if another player's
   name appears (the student's own is fine); (3) draws the wall's end screen and
   roster from the teacher's answer docs and fails if the names are NOT there (the
   wall must keep showing them).
   ════════════════════════════════════════════════════════════════════ */
async function checkLiveQuizNoNames() {
  head('1cm. Live quiz: the student-readable session doc holds no name');
  let bad = 0, cases = 0;
  const flag = m => { err(`1cm: ${m}`); TALLY.problems++; bad++; };
  const box = {
    console: { log() {}, warn() {}, error() {} },
    performance: { now: () => 1e6 },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    document: { hidden: false, getElementById: () => null, querySelectorAll: () => [], addEventListener() {},
      body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => ({}), contains: () => false },
    t: k => k, tIn: k => k, escHtml: x => String(x), escAttr: x => String(x), applyI18n() {}, alert() {},
    firebase: { firestore: { FieldValue: { serverTimestamp: () => '<ts>' } } }
  };
  box.window = { addEventListener() {}, confirm: () => true };
  try {
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-changes.js'), 'utf8'), box, { filename: 'live-changes.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-hilo.js'), 'utf8'), box, { filename: 'live-hilo.js' });
    vm.runInContext('var currentUser = { uid: "me", displayName: "Me Myself" };', box);
  } catch (e) { flag(`live-quiz.js would not load in the test VM: ${e.message}`); return; }
  const run = code => vm.runInContext(code, box);
  const NAMES = ['Alice Zebra', 'Old Leftover', 'Bob Yak', 'Cy Xu', 'Alice Z.'];
  const scan = (where, doc) => {
    const text = JSON.stringify(doc);
    for (const n of NAMES) if (text.includes(n)) flag(`${where}: the doc still holds "${n}": ${text.slice(0, 220)}`);
    if (/"name"|"label"/.test(text)) flag(`${where}: the doc holds a name-like key: ${text.slice(0, 220)}`);
  };
  try {
    // (1) scoring: rows with names, over an older doc whose scores still carry one
    const scored = JSON.parse(run(`JSON.stringify(lqScoreRound(
      { sessionId: 'S1', speedBonus: false, scores: { old1: { name: 'Old Leftover', pts: 500, right: 1, answered: 1 } } },
      [ { uid: 'u1', name: 'Alice Zebra', choice: 'a', ms: 900 }, { uid: 'u2', name: 'Bob Yak', choice: 'b', ms: 1200 }, { uid: 'me', name: 'Me Myself', choice: 'a', ms: 700 } ],
      a => a.choice === 'a', ['a', 'b']))`));
    cases++;
    scan('lqScoreRound', scored.scores);
    if (!(scored.scores.u1 && scored.scores.u1.pts > 0 && scored.scores.old1 && scored.scores.old1.pts === 500)) flag(`scoring no longer carries points forward: ${JSON.stringify(scored.scores)}`);
    // (2) the student's end screen, from scores that (wrongly, older game) still hold names
    const mine = run(`lqStudentEndedHtml({ scores: { me: { name: 'Me Myself', pts: 900 }, u1: { name: 'Alice Zebra', pts: 1000 }, u2: { name: 'Bob Yak', pts: 800 }, old1: { name: 'Old Leftover', pts: 500 } } })`);
    cases++;
    for (const n of NAMES) if (mine.includes(n)) flag(`the student's end screen shows another player's name "${n}"`);
    if (!mine.includes('Me Myself')) flag("the student's end screen no longer shows their own name");
    if (!mine.includes('lq.student')) flag("the student's end screen does not label the other players (lq.student)");
    // (3) the wall: names come from the teacher's answer docs, and are still shown
    run(`lqTSession = { sessionId: 'S1', scores: { u1: { pts: 1000 }, u2: { pts: 800 } } }; lqTAnswers = [ { sessionId: 'S1', uid: 'u1', name: 'Alice Zebra', qIndex: -1 }, { sessionId: 'S1', uid: 'u2', name: 'Bob Yak', qIndex: -1 } ];`);
    const wall = run('lqStageEndedHtml(lqTSession)'), roster = JSON.stringify(run('lqRoster(lqTSession)'));
    cases++;
    for (const n of ['Alice Zebra', 'Bob Yak']) { if (!wall.includes(n)) flag(`the wall's end screen lost the name "${n}" (it must keep showing names, from the teacher-only answers)`); if (!roster.includes(n)) flag(`the lobby roster lost the name "${n}"`); }
    // (4) THE WRITERS, against a fake doc that merges like Firestore (a plain merge is DEEP: it keeps every old key inside `scores`). The doc starts as an OLDER game's, full of names.
    const mcId = run('Object.keys(LIVE_QUIZZES).find(k => (LIVE_QUIZZES[k].type || "mc") === "mc") || ""'), fretId = run('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "fret") || ""');
    if (!mcId || !fretId) { flag('the bank needs one mc and one fret quiz to test'); return; }
    const mcChoice = run(`LIVE_QUIZZES[${JSON.stringify(mcId)}].choices[0].id`);
    const clone = x => JSON.parse(JSON.stringify(x)), isMap = v => v && typeof v === 'object' && !Array.isArray(v);
    const deepMerge = (dst, src) => { for (const k of Object.keys(src)) { if (isMap(src[k]) && isMap(dst[k])) deepMerge(dst[k], src[k]); else dst[k] = clone(src[k]); } };
    let data = {};
    box.__fake = { set: async (patch, opts) => {
      if (!opts) data = clone(patch);
      else if (opts.merge) deepMerge(data, patch);
      else if (opts.mergeFields) { for (const f of opts.mergeFields) data[f] = clone(patch[f]); }
      else throw new Error('unknown set options');
    } };
    run('lqEnsureDb = async () => {}; lqDb = {}; lqDoc = () => __fake; lqPaintControls = () => {};');
    const oldDoc = state => ({ sessionId: 'S0', quizId: mcId, state, qIndex: 0, correct: null, correctIds: null, tally: null, target: null, speedBonus: false, limitSec: 0,
      scores: { u1: { name: 'Alice Zebra', label: 'Alice Z.', pts: 500, right: 1, answered: 1, last: 500, lastRight: true }, u2: { name: 'Bob Yak', pts: 0, right: 0, answered: 1, last: 0, lastRight: false }, u9: { name: 'Old Leftover', pts: 100, right: 1, answered: 1 } } });
    const answers = [{ sessionId: 'S0', qIndex: 0, uid: 'u1', name: 'Alice Zebra', choice: mcChoice, ms: 900 }, { sessionId: 'S0', qIndex: 0, uid: 'u3', name: 'Cy Xu', choice: mcChoice, ms: 800 }];
    const setup = (state, extra, ans) => { data = Object.assign(oldDoc(state), extra || {}); run(`lqTSession = ${JSON.stringify(data)}; lqTAnswers = ${JSON.stringify(ans || answers)}; lqTBusy = false;`); };
    // The power-chord rounds (2026-11-10) go through the same writers: "Find the power chord" is a fret quiz with `power: true`. Its F♯ target on
    // the A string is fret 9 only, so u3's tap there must score and u1's (fret 2, a B) must not.
    const pcFindId = run('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "fret" && LIVE_QUIZZES[k].power) || ""');
    if (!pcFindId) { flag('the bank has no "Find the power chord" quiz (a fret quiz with power: true) to test'); return; }
    const pcAnswers = [{ sessionId: 'S0', qIndex: 0, uid: 'u1', name: 'Alice Zebra', choice: 'A:2', ms: 900 }, { sessionId: 'S0', qIndex: 0, uid: 'u3', name: 'Cy Xu', choice: 'A:9', ms: 800 }];
    // "Name the power chord" (type 'pcname'): the A-string shape at fret 9 is F♯5, so u3's F♯5 scores and u1's B5 does not.
    const pcNameId = run('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "pcname") || ""');
    if (!pcNameId) { flag('the bank has no "Name the power chord" quiz (type pcname) to test'); return; }
    const pcNameAnswers = [{ sessionId: 'S0', qIndex: 0, uid: 'u1', name: 'Alice Zebra', choice: 'B5', ms: 900 }, { sessionId: 'S0', qIndex: 0, uid: 'u3', name: 'Cy Xu', choice: 'F♯5', ms: 800 }];
    // "Hear the chord change" (live-changes.js, 2026-11-23): its own Reveal writer, 3 changes counted; u3 caught 2 of 3 with no extra.
    const ccAnswers = [{ sessionId: 'S0', qIndex: 0, uid: 'u1', name: 'Alice Zebra', choice: 'cc:3/3/0', ms: 0 }, { sessionId: 'S0', qIndex: 0, uid: 'u3', name: 'Cy Xu', choice: 'cc:2/3/0', ms: 0 }];
    for (const [label, state, extra, call, ans] of [
      ['mc Reveal', 'question', {}, `lqTeacherReveal(${JSON.stringify(mcChoice)})`],
      ['fret Reveal', 'question', { quizId: fretId, target: { string: 'lowE', note: 'G' } }, 'lqTeacherRevealFret()'],
      ['Find the power chord Reveal', 'question', { quizId: pcFindId, target: { string: 'A', note: 'F♯' } }, 'lqTeacherRevealFret()', pcAnswers],
      ['Name the power chord Reveal', 'question', { quizId: pcNameId, target: { string: 'A', fret: 9 } }, 'lqTeacherRevealPcName()', pcNameAnswers],
      ['Hear the chord change Reveal', 'question', { quizId: 'changes', target: { song: 'the-cure', si: 0 }, cc: { start: 1, end: 9, changes: [2, 4, 6], t0: 1, cut: null } }, 'lqTeacherRevealChanges()', ccAnswers],
      ['End', 'reveal', {}, 'lqTeacherEnd()'],
      ['Close', 'ended', {}, 'lqTeacherClose()']
    ]) {
      setup(state, extra, ans);
      try { run(`${call}.then(() => {})`); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); } catch (e) { flag(`${label}: the writer threw ${e.message}`); continue; }
      cases++;
      scan(`${label} writer (starting from an older game's doc)`, data.scores);
      if (!data.scores || !data.scores.u1 || data.scores.u1.pts < 500) flag(`${label}: the points were lost: ${JSON.stringify(data.scores)}`);
      if (ans === pcAnswers) {
        if (JSON.stringify(data.correctIds) !== '["A:9"]') flag(`${label}: F♯5 on the A string should be fret 9 only, the writer wrote correctIds ${JSON.stringify(data.correctIds)}`);
        if (!(data.scores.u3 && data.scores.u3.lastRight === true && data.scores.u1.lastRight === false)) flag(`${label}: the round was scored wrong: ${JSON.stringify(data.scores)}`);
      }
      if (ans === ccAnswers) {
        if (!(data.scores.u3 && data.scores.u3.last === 667 && data.scores.u1.last === 1000)) flag(`${label}: the round was scored wrong: ${JSON.stringify(data.scores)}`);
        if (JSON.stringify(data.tally) !== '{"caught":5,"changes":6,"extra":0,"players":2}') flag(`${label}: the tally should be class totals for 2 players: ${JSON.stringify(data.tally)}`);
      }
      if (ans === pcNameAnswers) {
        if (data.correct !== 'F♯5') flag(`${label}: the A-string shape at fret 9 is F♯5, the writer wrote correct ${JSON.stringify(data.correct)}`);
        if (!(data.scores.u3 && data.scores.u3.lastRight === true && data.scores.u1.lastRight === false)) flag(`${label}: the round was scored wrong: ${JSON.stringify(data.scores)}`);
        const tk = Object.keys(data.tally || {});
        if (tk.length !== 8 || data.tally['F♯5'] !== 1 || data.tally.B5 !== 1) flag(`${label}: the tally should hold all eight names with F♯5 1 and B5 1: ${JSON.stringify(data.tally)}`);
      }
    }
    for (const startId of ['', pcFindId, pcNameId]) {
      setup('ended', {});
      const getEl = box.document.getElementById;
      if (startId) box.document.getElementById = id => (id === 'lq-quiz-pick' ? { value: startId } : null);
      try { run('lqTeacherStart().then(() => {})'); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); } finally { box.document.getElementById = getEl; }
      cases++;
      if (JSON.stringify(data.scores) !== '{}') flag(`Start${startId ? ' (' + startId + ')' : ''} did not replace the scores: ${JSON.stringify(data.scores)}`);
      if (startId && data.quizId !== startId) flag(`Start with ${startId} picked wrote quizId ${data.quizId}`);
    }
    // (5) the wall's views: names present; the lobby is NOT in uid order (the answer docs come back in uid order, which would line a name up with every uid in the public scores)
    const quizMc = run(`lqQuiz(${JSON.stringify(mcId)})`);
    run(`lqTSession = { sessionId: 'S1', state: 'lobby', quizId: ${JSON.stringify(mcId)}, scores: {} }; lqTAnswers = [ { sessionId: 'S1', uid: 'a1', name: 'Zed Zane', qIndex: -1 }, { sessionId: 'S1', uid: 'b2', name: 'Amy Ash', qIndex: -1 }, { sessionId: 'S1', uid: 'c3', name: 'Mia Moe', qIndex: -1 } ];`);
    const lobby = run(`lqStageLobbyHtml(lqTSession, lqQuiz(${JSON.stringify(mcId)}))`);
    cases++;
    const at = n => lobby.indexOf(n);
    if (at('Amy Ash') < 0 || at('Mia Moe') < 0 || at('Zed Zane') < 0) flag('the wall lobby lost a name');
    else if (!(at('Amy Ash') < at('Mia Moe') && at('Mia Moe') < at('Zed Zane'))) flag('the wall lobby chips are not sorted by name: in uid order they line every uid in the public scores up with a name');
    run(`lqTSession = { sessionId: 'S1', state: 'reveal', quizId: ${JSON.stringify(mcId)}, qIndex: 0, correct: ${JSON.stringify(mcChoice)}, tally: {}, scores: { a1: { pts: 900 }, b2: { pts: 700 } } }; lqTAnswers = [ { sessionId: 'S1', uid: 'a1', name: 'Zed Zane', qIndex: 0 }, { sessionId: 'S1', uid: 'b2', name: 'Amy Ash', qIndex: 0 } ];`);
    const reveal = run(`lqStageRevealHtml(lqTSession, lqQuiz(${JSON.stringify(mcId)}))`);
    cases++;
    if (!reveal.includes('Zed Zane') || !reveal.includes('Amy Ash')) flag("the wall's mc reveal lost the names");
    run(`lqTSession = { sessionId: 'S1', state: 'reveal', quizId: ${JSON.stringify(fretId)}, qIndex: 0, correct: 'lowE:3', correctIds: ['lowE:3', 'lowE:15'], target: { string: 'lowE', note: 'G' }, tally: {}, scores: { a1: { pts: 900 }, b2: { pts: 700 } } };`);
    const fretReveal = run(`lqStageFretRevealHtml(lqTSession, lqQuiz(${JSON.stringify(fretId)}))`);
    cases++;
    if (!fretReveal.includes('Zed Zane') || !fretReveal.includes('Amy Ash')) flag("the wall's fret reveal lost the names");
    void quizMc;
  } catch (e) { flag(`a live-quiz view or writer threw: ${e.message}`); return; }
  // (6) the rules: the answer docs (which hold the names) stay teacher-only to LIST and a student can only GET their own
  const rulesTxt = readFileSync(join(ROOT, 'firestore.rules'), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');   // CRLF on a Windows checkout (autocrlf) would make the '\n      }\n' end-of-block search miss and run the slice to the end of the file
  const ai = rulesTxt.indexOf('match /answers/{userId} {');
  const ablock = ai >= 0 ? rulesTxt.slice(ai, rulesTxt.indexOf('\n      }\n', ai)) : '';
  cases++;
  if (!ablock) flag('firestore.rules: the answers/{userId} block is missing');
  else {
    if (!/allow read, delete: if isTeacher\(\);/.test(ablock)) flag('firestore.rules answers: `allow read, delete: if isTeacher();` is gone (the answer docs hold every player\'s name; only the teacher may list them)');
    /* The rules' own gate (rulesGate): isSchool() since the school-accounts paste 2 moved into firestore.rules, 2026-11-14. */
    const gate = rulesGate(readFileSync(join(ROOT, 'firestore.rules'), 'utf8'));
    if (!new RegExp('allow get: if ' + gate.replace(/[()]/g, '\\$&') + ' && request\\.auth\\.uid == userId;').test(ablock)) flag(`firestore.rules answers: a student may only \`get\` their own doc (allow get: if ${gate} && request.auth.uid == userId)`);
    const reads = [...ablock.matchAll(/allow\s+([a-z, ]+?):/g)].map(m => m[1].replace(/\s/g, ''));
    if (reads.some(r => /(^|,)(read|list)(,|$)/.test(r) && r !== 'read,delete')) flag(`firestore.rules answers: an extra read/list rule (${reads.join(' | ')})`);
  }
  if (cases !== 17) flag(`ran ${cases} cases, pinned at 17`);
  if (bad === 0) ok(`no name reaches the public session doc: scoring, the mc + fret + Find-the-power-chord + Name-the-power-chord + Hear-the-chord-change Reveal, End and Close writers (against a doc that merges like Firestore, starting from an older game full of names) and Start (the default quiz and both power-chord quizzes); the student's end screen shows no other player's name; the wall keeps its names, the lobby is sorted by name, and the answer docs stay teacher-only to list (${cases} cases)`);
}

/* ════════════════════════════════════════════════════════════════════
   1dk. LIVE IN-CLASS GAMES — the teacher's games list (2026-11-13, Jonathan:
   "delete and re-order and rename games"). config/class.liveGames holds his
   order, names and removed games (teacher-livegames.js); the picker, the
   stage, the student screen and the invite read them through lqPickerIds()
   and lqCustomTitle() (live-quiz.js). EXECUTES both files in a VM with the
   site's real escHtml/escAttr and pins: (1) nothing saved = the bank's own
   order and built-in titles in the picker; (2) an unknown or repeated id in
   the saved order is ignored and every game still shows once; (3) a game new
   to the bank goes to the end; (4) a removed game is not offered, and all
   removed leaves no picker and no Start; (5) a custom name with markup,
   quotes and 200 characters is escaped (and capped) in the picker, the list,
   the rename editor, the stage lobby and the student screen in both
   languages, and goes into the invite as text; (6) Start copies the name into
   the session only when there is one; (7) every move lands the game at the
   asked number and keeps every game exactly once.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveGamesList() {
  head('1dk. Live In-Class Games: the teacher\'s order, names and removed games');
  let bad = 0, cases = 0;
  const flag = m => { err(`1dk: ${m}`); TALLY.problems++; bad++; };
  const app = siteSource('app.js', ROOT);
  const escSrc = ['escAttr', 'escHtml'].map(n => (app.match(new RegExp(`^const ${n} = .*$`, 'm')) || [''])[0]).join('\n');
  if (!/escAttr/.test(escSrc) || !/escHtml/.test(escSrc)) { flag('could not find the site\'s escAttr / escHtml in the app script'); return; }
  const els = {};
  const mk = tag => ({ tag, children: [], attrs: {}, className: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, hasAttribute: () => false, append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); },
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, focus() {}, select() {}, remove() {}, contains: () => false });
  ['lq-controls', 'lq-stage', 'live-quiz-body', 'lq-games'].forEach(id => { els[id] = mk('div'); });
  const box = {
    console: { log() {}, warn() {}, error() {} }, performance: { now: () => 1e6 },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    document: { hidden: false, activeElement: null, getElementById: id => els[id] || null, querySelectorAll: () => [], querySelector: () => null, addEventListener() {},
      body: { classList: { add() {}, remove() {} }, appendChild(c) { box.__invite = c; } }, createElement: mk, contains: () => false },
    t: k => `[${box.__lang}]${k}`, tIn: (k, l) => `[${l}]${k}`, getLang: () => box.__lang, __lang: 'en', applyI18n() {}, alert() {},
    firebase: { firestore: { FieldValue: { serverTimestamp: () => '<ts>' } } }, teacherView: 'livequiz'
  };
  box.window = { addEventListener() {}, confirm: () => true };
  try {
    vm.createContext(box);
    vm.runInContext(escSrc, box);
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
    vm.runInContext(readFileSync(join(ROOT, 'teacher-livegames.js'), 'utf8'), box, { filename: 'teacher-livegames.js' });
    vm.runInContext('var teacherClassConfig = {}; var currentUser = { uid: "me", displayName: "Test Me" };', box);
  } catch (e) { flag(`live-quiz.js + teacher-livegames.js would not load in the test VM: ${e.message}`); return; }
  const run = code => vm.runInContext(code, box);
  const setCfg = g => run(`teacherClassConfig = ${JSON.stringify(g === null ? {} : { liveGames: g })}; lqTSession = null;`);
  const bank = run('Object.keys(LIVE_QUIZZES)');
  if (bank.length < 3) { flag(`the bank has ${bank.length} games; the cases need 3`); return; }
  const builtIn = id => run(`escHtml(tIn(LIVE_QUIZZES[${JSON.stringify(id)}].titleKey, 'en'))`);
  const picker = () => { run(`lqTPickedQuizId = ${JSON.stringify(bank[0])}; lqPaintControls();`); const h = els['lq-controls'].innerHTML;
    const sel = (h.match(/<select id="lq-quiz-pick"[\s\S]*?<\/select>/) || [''])[0];
    return { html: h, opts: [...sel.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map(m => [m[1], m[2]]) }; };
  try {
    // (1) nothing saved
    for (const g of [null, {}, { order: [] }]) {
      setCfg(g); cases++;
      const p = picker();
      const want = JSON.stringify(bank.map(id => [id, builtIn(id)]));
      if (JSON.stringify(p.opts) !== want) flag(`nothing saved (${JSON.stringify(g)}): the picker is ${JSON.stringify(p.opts)}, not the bank's own order and titles ${want}`);
      if (JSON.stringify(run('lqPickerIds()')) !== JSON.stringify(bank)) flag('nothing saved: lqPickerIds() is not the bank order');
    }
    // (2) unknown and repeated ids
    const last = bank[bank.length - 1];
    setCfg({ order: ['no-such-game', last, 7, null, last, '__proto__'] }); cases++;
    const ids2 = run('lqPickerIds()');
    if (JSON.stringify(ids2) !== JSON.stringify([last, ...bank.slice(0, -1)])) flag(`an unknown or repeated id in the saved order was not ignored: ${JSON.stringify(ids2)}`);
    if (picker().html.includes('no-such-game')) flag('an unknown id reached the picker');
    // (3) a game new to the bank (not in a saved order) goes to the end
    setCfg({ order: bank.slice(1).reverse() }); cases++;
    const ids3 = run('lqPickerIds()');
    if (ids3.length !== bank.length || ids3[ids3.length - 1] !== bank[0]) flag(`a game missing from the saved order should be last: ${JSON.stringify(ids3)}`);
    // (4) removed games
    setCfg({ removed: { [bank[1]]: true } }); cases++;
    const p4 = picker();
    if (p4.opts.some(o => o[0] === bank[1]) || p4.opts.length !== bank.length - 1) flag(`a removed game is still offered: ${JSON.stringify(p4.opts)}`);
    const list4 = run('lqgListHtml(teacherClassConfig)');
    const archAt = list4.indexOf('data-lqg-arch');
    if (archAt < 0 || list4.indexOf(`data-id="${bank[1]}"`) < archAt) flag('a removed game is not in the "Removed games" section of the list');
    setCfg({ removed: Object.fromEntries(bank.map(id => [id, true])) }); cases++;
    const p5 = picker();
    if (p5.opts.length || /lq-quiz-pick|lqTeacherStart|lqTeacherPreview/.test(p5.html)) flag('every game removed, yet the strip still has a picker, Start or Preview');
    if (!/Every game is removed/.test(p5.html) || !/Every game is removed/.test(run('lqgListHtml(teacherClassConfig)'))) flag('every game removed: the strip or the list does not say so');
    // (5) a custom name is escaped (and capped) everywhere it shows
    const EVIL = '<img src=x onerror="alert(1)">\'&amp;' + 'é'.repeat(200);
    const capped = EVIL.slice(0, run('LQ_TITLE_MAX'));
    const escd = run(`escHtml(${JSON.stringify(capped)})`);
    const raw = /<img/;
    const id5 = bank[0];
    setCfg({ names: { [id5]: { en: EVIL, es: EVIL + 'ES' } } });
    const looks = {};
    looks.picker = picker().html;
    looks.list = run('lqgListHtml(teacherClassConfig)');
    run(`lqgEditId = ${JSON.stringify(id5)};`); looks.editor = run('lqgListHtml(teacherClassConfig)'); run('lqgEditId = null;');
    const sess = { sessionId: 'S1', quizId: id5, state: 'lobby', qIndex: -1, scores: {}, title: { en: EVIL, es: '' } };
    looks.stage = run(`lqStageLobbyHtml(${JSON.stringify(sess)}, lqQuiz(${JSON.stringify(id5)}))`);
    for (const lang of ['en', 'es']) {
      box.__lang = lang;
      run(`lqSession = ${JSON.stringify(sess)}; lqSessionIsLive = () => true; lqRenderStudent();`);
      looks['student-' + lang] = els['live-quiz-body'].innerHTML;
      box.__invite = null; run('lqInviteDismissed = () => null; lqSyncInvite();');
      const which = box.__invite && box.__invite.children[0].children.find(c => c.className === 'lq-invite-quiz');
      cases++;
      if (!which || which.textContent !== capped || which.attrs['data-i18n']) flag(`the invite (${lang}) does not carry the custom name as plain text: ${JSON.stringify(which && [which.textContent.slice(0, 60), which.attrs])}`);
    }
    box.__lang = 'en';
    for (const [where, h] of Object.entries(looks)) {
      cases++;
      if (raw.test(h)) flag(`${where}: the custom name reached the HTML unescaped`);
      if (where !== 'editor' && !h.includes(escd)) flag(`${where}: the custom name (escaped, capped at LQ_TITLE_MAX) is not shown`);
      if (where === 'editor' && !h.includes(run(`escAttr(${JSON.stringify(capped)})`))) flag('editor: the custom name is not in its box, escaped for the attribute');
    }
    // (6) Start: a title only when there is a custom name
    let wrote = null;
    run('lqWrite = async (patch) => { __wrote(patch); return true; };');
    box.__wrote = p => { wrote = JSON.parse(JSON.stringify(p)); };
    box.document.getElementById = id => (id === 'lq-quiz-pick' ? { value: id5 } : els[id] || null);
    for (const [g, want] of [[null, undefined], [{ names: { [id5]: { en: 'Test Game', es: '' } } }, { en: 'Test Game', es: 'Test Game' }], [{ names: { [id5]: { en: '', es: 'Juego' } } }, { en: '', es: 'Juego' }]]) {
      setCfg(g); wrote = null; run('lqTeacherStart()'); cases++;
      if (!wrote || JSON.stringify(wrote.title) !== JSON.stringify(want)) flag(`Start with ${JSON.stringify(g)} wrote title ${JSON.stringify(wrote && wrote.title)}, expected ${JSON.stringify(want)}`);
    }
    box.document.getElementById = id => els[id] || null;
    // (7) every move lands where asked and keeps every game once (with one removed game holding its slot)
    setCfg({ removed: { [bank[2]]: true } });
    const active = run('lqgView(teacherClassConfig).active');
    let moves = 0;
    for (const id of active) for (let n = 0; n <= active.length + 1; n++) {
      const next = run(`lqgMovedOrder(teacherClassConfig, ${JSON.stringify(id)}, ${n})`);
      const cur = active.indexOf(id) + 1;
      moves++;
      if (n < 1 || n > active.length || n === cur) { if (next !== null) flag(`moving ${id} to ${n} should do nothing, got ${JSON.stringify(next)}`); continue; }
      if (!next || next.length !== bank.length || new Set(next).size !== bank.length) { flag(`moving ${id} to ${n} lost or doubled a game: ${JSON.stringify(next)}`); continue; }
      const nowActive = next.filter(x => x !== bank[2]);
      if (nowActive.indexOf(id) + 1 !== n) flag(`moving ${id} to ${n} put it at ${nowActive.indexOf(id) + 1}`);
    }
    cases++;
    if (moves < 20) flag(`only ${moves} moves tried`);
  } catch (e) { flag(`a list, picker or stage render threw: ${e.message}`); return; }
  if (cases !== 19) flag(`ran ${cases} cases, pinned at 19`);
  if (bad === 0) ok(`${cases} cases over ${bank.length} games: nothing saved = the bank's order and titles; unknown ids ignored; a new game last; removed games not offered (none left = no picker, no Start); a custom name escaped and capped in the picker, list, editor, stage and student screen, plain text in the invite; Start copies it only when set; every move lands where asked`);
}

/* ════════════════════════════════════════════════════════════════════
   1cu. LIVE QUIZ — "Name the power chord" never shows the name before Reveal
   (2026-11-10). The chord box is the question and the room reads the
   projector, so the stage and the control strip must not carry the chord's
   name anywhere — text, an attribute, an aria-label — until Reveal.
   EXECUTES the real guitar-diagrams.js + live-quiz.js in a VM with a fake
   stage and strip, and for EVERY shape in the pool (pinned at 14) renders
   both in three states: lobby (a target left on the doc), question, and
   question with every student answered (the answer docs hold names like
   'G5'). Each render must hold 0 hits of the name, matched as a token so a
   hex colour (#E5…, #3D5…) is not a hit, and the question stage must draw the
   box (an <svg>). Positive control, so the matcher cannot go blind: the
   Reveal stage of every shape MUST show its name. It also runs the real
   Random writer (lqTeacherOpenPcName) 14 times against a fake doc: every
   write's target is { string, fret } with no name, the shape just asked is
   never asked again, and the 14 opens cover all 14 shapes.
   ════════════════════════════════════════════════════════════════════ */
const LQ_PCNAME_SHAPES = 14;
async function checkLiveQuizPcNameNoLeak() {
  head('1cu. Live quiz: "Name the power chord" shows no name before Reveal');
  let bad = 0, renders = 0;
  const flag = m => { err(`1cu: ${m}`); TALLY.problems++; bad++; };
  const mkEl = () => ({ innerHTML: '', querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
  const stage = mkEl(), controls = mkEl();
  const box = {
    console: { log() {}, warn() {}, error() {} },
    performance: { now: () => 1e6 },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    document: { hidden: false, documentElement: {}, getElementById: id => (id === 'lq-stage' ? stage : id === 'lq-controls' ? controls : null), querySelectorAll: () => [], addEventListener() {},
      body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => mkEl(), contains: () => false },
    escHtml: x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), escAttr: x => String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;'),
    applyI18n() {}, alert() {},
    firebase: { firestore: { FieldValue: { serverTimestamp: () => '<ts>' } } }
  };
  box.window = { addEventListener() {}, confirm: () => true };
  try {
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'i18n.js'), 'utf8'), box, { filename: 'i18n.js' });
    if (typeof box.t !== 'function' && box.window.t) { box.t = box.window.t; box.tIn = box.window.tIn; }
    vm.runInContext(readFileSync(join(ROOT, 'guitar-diagrams.js'), 'utf8'), box, { filename: 'guitar-diagrams.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
    vm.runInContext('var teacherView = "livequiz";', box);
  } catch (e) { flag(`i18n.js / guitar-diagrams.js / live-quiz.js would not load in the test VM: ${e.message}`); return; }
  const run = code => vm.runInContext(code, box);
  if (typeof box.t !== 'function' || typeof box.tIn !== 'function') { flag('i18n.js did not define t()/tIn() in the VM'); return; }
  const quizId = run('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "pcname") || ""');
  if (!quizId) { flag('the bank has no "Name the power chord" quiz (type pcname)'); return; }
  const pool = JSON.parse(run(`JSON.stringify(lqPcNamePool(LIVE_QUIZZES[${JSON.stringify(quizId)}].strings))`));
  const names = JSON.parse(run('JSON.stringify(lqPcNames())'));
  if (pool.length !== LQ_PCNAME_SHAPES) flag(`the shape pool has ${pool.length} shapes, pinned at ${LQ_PCNAME_SHAPES}`);
  if (names.length !== 8) flag(`there are ${names.length} name buttons, want 8 (E5 F5 F♯5 G5 A5 B5 C5 D5)`);
  const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A token: not glued to a letter, digit or '#' on either side, so '#E5E5E5' and '3D5' never count, and 'F5' never matches inside 'F♯5'.
  const tokenRe = name => new RegExp(`(?<![#0-9A-Za-z])${reEsc(name)}(?![0-9A-Za-z])`);
  const nameOf = shape => run(`lqPcNameOf(${JSON.stringify(shape)})`);
  const covered = new Set();
  for (const shape of pool) {
    const name = nameOf(shape);
    if (!name || !names.includes(name)) { flag(`shape ${JSON.stringify(shape)} has no name among the eight buttons (${name})`); continue; }
    covered.add(name);
    const re = tokenRe(name);
    const roster = [{ uid: 'u1', name: 'Ana Ruiz' }, { uid: 'u2', name: 'Ben Ode' }, { uid: 'u3', name: 'Cal Poe' }];
    const others = names.filter(n => n !== name);
    for (const [state, answered] of [['lobby', false], ['question', false], ['question', true]]) {
      const sess = { sessionId: 'S1', quizId, state, qIndex: state === 'lobby' ? -1 : 0, correct: null, tally: null, target: shape, limitSec: 20, speedBonus: true, scores: {} };
      const answers = roster.map((r, i) => (answered
        ? { sessionId: 'S1', uid: r.uid, name: r.name, qIndex: 0, choice: i === 0 ? name : others[i], ms: 900 }
        : { sessionId: 'S1', uid: r.uid, name: r.name, qIndex: -1, choice: null, ms: 0 }));
      try { run(`lqTSession = ${JSON.stringify(sess)}; lqTAnswers = ${JSON.stringify(answers)}; lqTBusy = false; lqPaintStage(); lqPaintControls();`); }
      catch (e) { flag(`${name} ${state}${answered ? ' (all answered)' : ''}: a render threw ${e.message}`); continue; }
      const where = `${name} (${shape.string} fret ${shape.fret}) ${state}${answered ? ', every student answered' : ''}`;
      for (const [part, html] of [['stage', stage.innerHTML], ['control strip', controls.innerHTML]]) {
        renders++;
        const m = re.exec(html);
        if (m) flag(`${where}: the ${part} shows the name "${name}" before Reveal: …${html.slice(Math.max(0, m.index - 80), m.index + 40)}…`);
      }
      if (state === 'question' && !/<svg\b/.test(stage.innerHTML)) flag(`${where}: the stage draws no chord box (the box IS the question)`);
      if (answered && !stage.innerHTML.includes('<span class="lq-st-big">3 / 3</span>')) flag(`${where}: the stage does not show 3 / 3 answered`);
      if (/>\s*(?:E|F|F♯|G|A|B|C|D)5\s*</.test(controls.innerHTML)) flag(`${where}: the control strip has a chord-name button`);
      if (!/Random shape/.test(controls.innerHTML) && state === 'lobby') flag(`${where}: the control strip has no Random shape button`);
    }
    // Positive control: the reveal stage MUST name it (a matcher that finds nothing proves nothing).
    try {
      run(`lqTSession = ${JSON.stringify({ sessionId: 'S1', quizId, state: 'reveal', qIndex: 0, correct: name, tally: { [name]: 1 }, target: shape, scores: { u1: { pts: 1000 } } })}; lqPaintStage();`);
      // The answer line itself (the tally lists all eight names on every Reveal, so "the name is somewhere" would always pass).
      const ans = /<div class="lq-st-answer">([^<]*)<\/div>/.exec(stage.innerHTML);
      if (!ans || ans[1] !== name) flag(`${where0(name, shape)}: the Reveal stage's answer line reads ${ans ? JSON.stringify(ans[1]) : 'nothing'}, want "${name}"`);
      if (!re.test(ans ? ans[0] : '')) flag(`${where0(name, shape)}: the name matcher cannot find "${name}" in the Reveal answer line: the matcher is blind`);
      if (!/<svg\b/.test(stage.innerHTML)) flag(`${where0(name, shape)}: the Reveal stage draws no chord box`);
    } catch (e) { flag(`${name} reveal: the render threw ${e.message}`); }
  }
  function where0(name, shape) { return `${name} (${shape.string} fret ${shape.fret})`; }
  if (covered.size !== 8) flag(`the pool asks ${covered.size} of the 8 names (${[...covered].join(' ')})`);
  // The Random writer: target has no name, never the shape just asked, all 14 shapes in 14 opens.
  try {
    let data = {};
    const writes = [];
    box.__fake = { set: async (patch, opts) => { writes.push(JSON.parse(JSON.stringify(patch))); if (opts && opts.merge) Object.assign(data, patch); else data = JSON.parse(JSON.stringify(patch)); } };
    run('lqEnsureDb = async () => {}; lqDb = {}; lqDoc = () => __fake; lqPaintControls = () => {}; lqTPcStrings = "both";');
    data = { sessionId: 'S2', quizId, state: 'lobby', qIndex: -1, target: null, scores: {} };
    const seen = [];
    for (let i = 0; i < LQ_PCNAME_SHAPES; i++) {
      run(`lqTSession = ${JSON.stringify(data)}; lqTBusy = false;`);
      run('lqTeacherOpenPcName().then(() => {})');
      await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
      const w = writes[writes.length - 1];
      if (!w || !w.target) { flag(`Random open ${i + 1}: nothing was written`); break; }
      const tg = w.target, keys = Object.keys(tg).sort().join(',');
      if (keys !== 'fret,string') flag(`Random open ${i + 1}: the target is ${JSON.stringify(tg)}, want exactly { string, fret }`);
      const nm = nameOf(tg);
      if (nm && tokenRe(nm).test(JSON.stringify(w))) flag(`Random open ${i + 1}: the question write names the chord: ${JSON.stringify(w)}`);
      const k = tg.string + ':' + tg.fret;
      if (seen.length && seen[seen.length - 1] === k) flag(`Random open ${i + 1}: the same shape twice running (${k})`);
      seen.push(k);
      data = Object.assign({}, data, { state: 'reveal' });
    }
    const distinct = new Set(seen).size;
    if (distinct !== LQ_PCNAME_SHAPES) flag(`${LQ_PCNAME_SHAPES} Random opens asked ${distinct} distinct shapes, want all ${LQ_PCNAME_SHAPES} before a repeat`);
  } catch (e) { flag(`the Random writer threw ${e.message}`); }
  const want = LQ_PCNAME_SHAPES * 3 * 2;
  if (renders !== want) flag(`ran ${renders} stage/strip renders, pinned at ${want}`);
  if (bad === 0) ok(`"Name the power chord": ${renders} stage + control-strip renders (${pool.length} shapes × lobby / question / every student answered) show no chord name, every question stage draws the box, every Reveal names its chord, and ${LQ_PCNAME_SHAPES} Random opens wrote { string, fret } only and covered all ${LQ_PCNAME_SHAPES} shapes without a repeat`);
}
/* ════════════════════════════════════════════════════════════════════
   1ey. HEAR THE CHORD CHANGE (2026-11-20, live-changes.js): tools/live-changes-sim.mjs runs the REAL game code on
   every section of the four songs (Stand By Me joined 2026-12-07; the chord changes from the cards and beat maps, the 0.1 s / 0.5 s windows, the
   points, the Stop, the overlap in Sweet Child's C D G bars) and one round end to end on made-up clocks (a Chromebook
   37 s off with 40-400 ms delays, its one send, the console's Reveal, no name in the public scores). About 1 s.
   ════════════════════════════════════════════════════════════════════ */
const LIVE_CHANGES_SIM_PIN = 526;   // the sim's cases (2026-12-07: +91, Stand By Me's 7 sections, 13 cases each, was 435; 2026-12-03: 18 console-reload re-score cases added, was 417; earlier: review B2 R2-3: a failed load tried again, each piece repaints the strip; was 415 unpinned, its always-true "paints > 0" dropped)
function checkLiveChanges() {
  head('1ey. Hear the Chord Change: the real game code on every section of its four songs (tools/live-changes-sim.mjs)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'live-changes-sim.mjs')], { encoding: 'utf8', timeout: 60000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^live-changes-sim: (\d+) sections over 4 songs, (\d+) chord changes; .*; (\d+) of (\d+) cases pass$/.exec(last);
  if (r.status !== 0 || !m || m[3] !== m[4]) {
    err('tools/live-changes-sim.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/live-changes-sim.mjs');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /FAIL/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned: 36 sections and 502 changes today (the three power-chord cards' 143 + 94 + 224 sheet chords, less each
     song's first chord; and Stand By Me's ca-77, 7 sections and 44 changes, 4 a lap over 11 laps, 2026-12-07). A song or section that drops out of the game, or a card edit that moves its changes, shows here. */
  if (m[1] !== '36' || m[2] !== '502') { err(`1ey: the game now has ${m[1]} sections and ${m[2]} chord changes (pinned at 36 and 502): if a card's sections or chords changed on purpose, re-pin here`); TALLY.problems++; return; }
  /* The case count is pinned too (review B2 R2-3), so a deleted case fails here, as SONG_FILES_SIM_PIN does for song-files-sim. */
  if (+m[4] !== LIVE_CHANGES_SIM_PIN) { err(`1ey: live-changes-sim ran ${m[4]} cases; pinned at ${LIVE_CHANGES_SIM_PIN}. If you changed the sim on purpose, re-pin LIVE_CHANGES_SIM_PIN (never lower it to hide a deleted case)`); TALLY.problems++; return; }
  ok(last.replace(/^live-changes-sim: /, ''));
}
/* ════════════════════════════════════════════════════════════════════
   1ez. HIGHER OR LOWER? (2026-11-24, live-hilo.js): tools/live-hilo-sim.mjs runs the REAL game code: the bank entry,
   the picker for every level (5,000 rounds each: inside C3 to C6, the sizes of the level, no size repeated, never four
   the same way), the 14 piano files and the bending of each note, playing a pair on a fake AudioContext (nearest
   recording, exact pitch, Stop), the console's round (no note in the public doc, Reveal scores through the real
   lqScoreRound, no name in the scores) and the strip. About 1 s.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveHilo() {
  head('1ez. Higher or lower?: the real game code, the picker and the piano (tools/live-hilo-sim.mjs)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'live-hilo-sim.mjs')], { encoding: 'utf8', timeout: 60000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^live-hilo-sim: 4 levels, (\d+) pairs, 14 piano files, 37 notes; (\d+) of (\d+) cases pass$/.exec(last);
  if (r.status !== 0 || !m || m[2] !== m[3]) {
    err('tools/live-hilo-sim.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/live-hilo-sim.mjs');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /FAIL/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned: 20,000 pairs (4 levels x 5,000) and at least 70 cases. A tool that quietly stops checking shows here. */
  if (m[1] !== '20000' || Number(m[3]) < 70) { err(`1ez: the sim ran ${m[1]} pairs and ${m[3]} cases (pinned: 20000 pairs, at least 70 cases): if the proof changed on purpose, re-pin here`); TALLY.problems++; return; }
  ok(last.replace(/^live-hilo-sim: /, ''));
}
/* ════════════════════════════════════════════════════════════════════
   1ga. WHICH STRUM IS IT? (2026-12-03, live-strum.js): tools/live-strum-sim.mjs runs the REAL game code: the bank entry, the
   8 patterns and where the site teaches each, the picker for both levels (5,000 rounds each: four different patterns,
   the played one under its letter, never the same twice running, Close = the three nearest, no letter three times
   running), the console's round (no played pattern or answer in the public doc, Reveal from memory, the reload
   fallback), the strip and the sound on a fake AudioContext. About 1 s.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveStrum() {
  head('1ga. Which strum is it?: the real game code, the picker and the console round (tools/live-strum-sim.mjs)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'live-strum-sim.mjs')], { encoding: 'utf8', timeout: 60000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^live-strum-sim: 2 levels, (\d+) rounds, 8 patterns; (\d+) of (\d+) cases pass$/.exec(last);
  if (r.status !== 0 || !m || m[2] !== m[3]) {
    err('tools/live-strum-sim.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/live-strum-sim.mjs');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /FAIL/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned: 10,000 rounds (2 levels x 5,000) and at least 40 cases. A tool that quietly stops checking shows here. */
  if (m[1] !== '10000' || Number(m[3]) < 40) { err(`1ga: the sim ran ${m[1]} rounds and ${m[3]} cases (pinned: 10000 rounds, at least 40 cases): if the proof changed on purpose, re-pin here`); TALLY.problems++; return; }
  ok(last.replace(/^live-strum-sim: /, ''));
}
/* ════════════════════════════════════════════════════════════════════
   1gb. SPOT THE MISTAKE (2026-12-03, live-spot.js): tools/live-spot-sim.mjs runs the REAL game code and the drill it reads
   (app/drills-spot.js): the bank entry, every line of LQ_SP_LINES through the drill's model with a tap button per
   position, the line and mistake choosers (2,000 rounds), the console's round (no position in the public doc, Reveal
   scores from memory, Skip scores nobody, the reload fallback), Play again / Hear it / Stop on a fake AudioContext and
   the strip. About 1 s.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveSpot() {
  head('1gb. Spot the mistake: the real game code, the lines and the console round (tools/live-spot-sim.mjs)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'live-spot-sim.mjs')], { encoding: 'utf8', timeout: 60000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^live-spot-sim: (\d+) lines, (\d+) rounds; (\d+) of (\d+) cases pass$/.exec(last);
  if (r.status !== 0 || !m || m[3] !== m[4]) {
    err('tools/live-spot-sim.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/live-spot-sim.mjs');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /FAIL/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned: 11 lines (2026-12-07: +1, Stand By Me's intro in open chords, ca-77), 2,000 rounds and at least 41 cases. A line that drops out of the drill's model, or a tool that
     quietly stops checking, shows here. */
  if (m[1] !== '11' || m[2] !== '2000' || Number(m[4]) < 41) { err(`1gb: the sim ran ${m[1]} lines, ${m[2]} rounds and ${m[4]} cases (pinned: 11 lines, 2000 rounds, at least 41 cases): if the lines or the proof changed on purpose, re-pin here`); TALLY.problems++; return; }
  ok(last.replace(/^live-spot-sim: /, ''));
}
/* ════════════════════════════════════════════════════════════════════
   1fd. SAW CHASE (2026-11-25, live-saw.js): tools/live-saw-sim.mjs runs the REAL files (live-quiz.js, live-changes.js,
   live-saw.js): the class's percent for every game in LIVE_QUIZZES and all five Reveal shapes (with a roster larger
   than the answers), the line (69.9% gains, exactly 70% pulls ahead), the gap (3 to start, 0 to 5, a catch goes back
   to 3, the ukulele stays), once per round (five paints, a reload), the switch off (the stage is byte-for-byte what it
   was), the band on the Reveal only, and nothing written to a doc. About 1 s.
   ════════════════════════════════════════════════════════════════════ */
function checkLiveSaw() {
  head('1fd. Saw chase: the real game code, every game, the line and the gap (tools/live-saw-sim.mjs)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'live-saw-sim.mjs')], { encoding: 'utf8', timeout: 60000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^live-saw-sim: (\d+) games, 5 reveal shapes; (\d+) of (\d+) cases pass$/.exec(last);
  if (r.status !== 0 || !m || m[2] !== m[3]) {
    err('tools/live-saw-sim.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/live-saw-sim.mjs');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /FAIL/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned: at least 10 games (today's count, 2026-12-03) and 120 cases. A tool that quietly stops checking shows here. */
  if (Number(m[1]) < 10 || Number(m[3]) < 130) { err(`1fd: the sim walked ${m[1]} games and ${m[3]} cases (pinned: at least 10 games, 130 cases): if the proof changed on purpose, re-pin here`); TALLY.problems++; return; }
  ok(last.replace(/^live-saw-sim: /, ''));
}
/* ════════════════════════════════════════════════════════════════════
   1gc. THE UPDATE RELOAD'S LIVE HOLDS (2026-12-03, review R2-4 of rf/reload): tools/stop-loop.mjs --live-hold, its
   section 10, boots the REAL site in a Node vm (the student page or the console), sets one Live In-Class Game state,
   fires the new service worker's controllerchange and watches app/start.js busyReason: each must-hold state keeps the
   reload back until it is cleared, then the page reloads; each must-not state reloads at once. Plus lqAnswer's
   sending flag (marked at the tap, cleared once written) and a throw inside busyReason (held, reported once). Run
   here so a broken live hold fails GitHub too; update-reload-loop.mjs (headless Chrome, about 16 minutes) runs only
   in browser.yml. About 1.5 s.
   ════════════════════════════════════════════════════════════════════ */
const STOP_LOOP_LIVE_HOLD_PIN = [30, 15, 13];   // 25 -> 30 (2026-12-21, site review): a no-mic arcade game, the Fretboard Animator and Open Chord Switch hold; the Games list and a still Animator do not. [cases, must hold, must not] 2026-12-03 (review R2-4): first pin
function checkStopLoopLiveHold() {
  head('1gc. The update reload waits for a Live game and only for it (tools/stop-loop.mjs --live-hold)');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'stop-loop.mjs'), '--live-hold'], { encoding: 'utf8', timeout: 120000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = /^stop-loop: live hold (\d+) of (\d+) \((\d+) must hold, (\d+) must not\b/.exec(last);
  if (r.status !== 0 || !m || m[1] !== m[2]) {
    err('1gc: tools/stop-loop.mjs --live-hold failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/stop-loop.mjs --live-hold');
    TALLY.problems++;
    for (const l of [...lines.filter(l => /✗/.test(l)).slice(0, 8), ...(r.stderr || '').trim().split('\n').slice(-4)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  /* Pinned exactly: a case deleted to get green, or a tool that quietly stops checking, shows here. */
  const [n, h, x] = STOP_LOOP_LIVE_HOLD_PIN;
  if (+m[2] !== n || +m[3] !== h || +m[4] !== x) { err(`1gc: stop-loop --live-hold ran ${m[2]} cases (${m[3]} must hold, ${m[4]} must not); pinned at ${n} (${h}, ${x}): if you changed the cases on purpose, re-pin STOP_LOOP_LIVE_HOLD_PIN (never lower it to hide a deleted case)`); TALLY.problems++; return; }
  ok(last.replace(/^stop-loop: /, ''));
}

/* ════════════════════════════════════════════════════════════════════
   1di. LIVE IN-CLASS GAMES — "Hide names on the projector" (Jonathan,
   2026-11-13). A box in the console's control strip, OFF by default. Ticked,
   the stage (the projector) is BUILT with no player name: the lobby keeps
   only its count, the Top 3 at Reveal and the final scores only place and
   points. A teacher's display choice kept on the teacher's device
   (gc-lq-hidenames): it never writes the session doc and never changes a
   student's own screen. EXECUTES the real i18n.js + guitar-diagrams.js +
   live-quiz.js + live-quiz-teacher.js in a VM and paints the stage through
   lqPaintStage() for made-up players ("Test 0" …) in every state: lobby; question (mc, fret, Name, Hear the
   chord change); Reveal (mc, fret, Find the power chord, Name the power chord,
   Hear the chord change, live-changes.js loaded too, 2026-11-23); final. Off,
   every name it should show is there (the matcher is not blind) and the rows
   are today's; on, no name or uid is anywhere in the stage HTML, the rows
   carry the right places and points, and the counts stay. Also: default off on
   a device that never set it; the switch repaints the stage at once and is
   remembered (a fresh VM with the key set starts on); it writes nothing to the
   doc and leaves the session copy unchanged; the strip offers the box in every
   state; a student's end screen is the same either way.
   ════════════════════════════════════════════════════════════════════ */
const LQ_HIDE_NAMES_RENDERS = 23;
function checkLiveQuizHideNames() {
  head('1di. Live In-Class Games: "Hide names on the projector" is off by default and leaves no name on the stage');
  let bad = 0, renders = 0;
  const flag = m => { err(`1di: ${m}`); TALLY.problems++; bad++; };
  const PLAYERS = [['uid-test-0', 'Test 0', 4200], ['uid-test-1', 'Test 1', 3900], ['uid-test-2', 'Test 2', 3900], ['uid-test-3', 'Test 3', 2500], ['uid-test-4', 'Test 4', 1800], ['uid-test-5', 'Test 5', 900], ['uid-test-6', 'Test 6', 0]];
  const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRe = tok => new RegExp(`(?<![0-9A-Za-z-])${reEsc(tok)}(?![0-9A-Za-z])`);
  const load = init => {
    const store = Object.assign({}, init || {});
    const mkEl = () => ({ innerHTML: '', querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
    const stage = mkEl(), controls = mkEl();
    const box = {
      console: { log() {}, warn() {}, error() {} },
      performance: { now: () => 1e6 },
      setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, sessionStorage: { getItem: () => null, setItem() {} },
      document: { hidden: false, documentElement: {}, activeElement: null, getElementById: id => (id === 'lq-stage' ? stage : id === 'lq-controls' ? controls : null), querySelectorAll: () => [], addEventListener() {},
        body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => mkEl(), contains: () => false },
      escHtml: x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), escAttr: x => String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;'),
      applyI18n() {}, alert() {},
      firebase: { firestore: { FieldValue: { serverTimestamp: () => '<ts>' } } }
    };
    box.window = { addEventListener() {}, confirm: () => true };
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'i18n.js'), 'utf8'), box, { filename: 'i18n.js' });
    if (typeof box.t !== 'function' && box.window.t) { box.t = box.window.t; box.tIn = box.window.tIn; }
    vm.runInContext(readFileSync(join(ROOT, 'guitar-diagrams.js'), 'utf8'), box, { filename: 'guitar-diagrams.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz.js'), 'utf8'), box, { filename: 'live-quiz.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-quiz-teacher.js'), 'utf8'), box, { filename: 'live-quiz-teacher.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-changes.js'), 'utf8'), box, { filename: 'live-changes.js' });
    vm.runInContext(readFileSync(join(ROOT, 'live-hilo.js'), 'utf8'), box, { filename: 'live-hilo.js' });
    box.__docCalls = 0;
    vm.runInContext('var teacherView = "livequiz"; var currentUser = { uid: "uid-test-3", displayName: "Test 3" }; lqDb = {}; lqEnsureDb = async () => {}; lqDoc = () => { __docCalls++; return { set: async () => {}, collection: () => ({ onSnapshot() { return () => {}; } }), onSnapshot() { return () => {}; } }; };', box);
    return { box, store, stage, controls, run: code => vm.runInContext(code, box) };
  };
  let W;
  try { W = load(); } catch (e) { flag(`i18n.js / guitar-diagrams.js / live-quiz.js would not load in the test VM: ${e.message}`); return; }
  const { run, stage, controls, store } = W;
  // Default: OFF on a device that never set it.
  if (run('lqTHideNames') !== false) flag('"Hide names on the projector" is not OFF by default (lqTHideNames)');
  if (/id="lq-hidenames" checked\b/.test(run('lqHideNamesInputHtml()'))) flag('the box is drawn ticked on a device that never set it');
  const id = type => run(`Object.keys(LIVE_QUIZZES).find(k => (LIVE_QUIZZES[k].type || "mc") === "${type}" && !LIVE_QUIZZES[k].power) || ""`);
  const mcId = id('mc'), fretId = id('fret'), pcNameId = id('pcname');
  const findId = run('Object.keys(LIVE_QUIZZES).find(k => LIVE_QUIZZES[k].type === "fret" && LIVE_QUIZZES[k].power) || ""');
  if (!mcId || !fretId || !pcNameId || !findId) { flag('the bank needs an mc, a fret, a Find-the-power-chord and a Name-the-power-chord quiz'); return; }
  const mcChoice = run(`LIVE_QUIZZES[${JSON.stringify(mcId)}].choices[0].id`);
  const scores = Object.fromEntries(PLAYERS.map(([u, , pts]) => [u, { pts, right: pts ? 1 : 0, answered: 1, last: 0, lastRight: null }]));
  const answers = PLAYERS.map(([uid, name]) => ({ sessionId: 'S1', uid, name, qIndex: 0, choice: mcChoice, ms: 900 }));
  const base = { sessionId: 'S1', qIndex: 0, limitSec: 0, totalQ: 10, speedBonus: false, scores };
  const STATES = [
    ['lobby', { quizId: mcId, state: 'lobby', qIndex: -1, scores: {} }, 'all'],
    ['mc question', { quizId: mcId, state: 'question' }, 'none'],
    ['fret question', { quizId: fretId, state: 'question', target: { string: 'lowE', note: 'G' } }, 'none'],
    ['Name question', { quizId: pcNameId, state: 'question', target: { string: 'A', fret: 9 } }, 'none'],
    ['mc Reveal', { quizId: mcId, state: 'reveal', correct: mcChoice, tally: { [mcChoice]: 7 } }, 3],
    ['fret Reveal', { quizId: fretId, state: 'reveal', target: { string: 'lowE', note: 'G' }, correct: 'lowE:3', correctIds: ['lowE:3'], tally: { 'lowE:3': 7 } }, 3],
    ['Find Reveal', { quizId: findId, state: 'reveal', target: { string: 'A', note: 'F♯' }, correct: 'A:9', correctIds: ['A:9'], tally: { 'A:9': 7 } }, 3],
    ['Name Reveal', { quizId: pcNameId, state: 'reveal', target: { string: 'A', fret: 9 }, correct: 'F♯5', tally: { 'F♯5': 7 } }, 3],
    ['Hear the chord change question', { quizId: 'changes', state: 'question', target: { song: 'the-cure', si: 0 }, cc: { start: 1, end: 9, changes: [2, 4, 6], t0: 1, cut: null } }, 'none'],
    ['Hear the chord change Reveal', { quizId: 'changes', state: 'reveal', target: { song: 'the-cure', si: 0 }, cc: { start: 1, end: 9, changes: [2, 4, 6], t0: 1, cut: null }, tally: { caught: 15, changes: 21, extra: 2, players: 7 } }, 3],
    ['final scores', { quizId: mcId, state: 'ended' }, 3]
  ];
  // The places and points the board must show, from the players above (ties share the lower place, ties read by name).
  const ranked = PLAYERS.map(([uid, name, pts]) => ({ uid, name, pts })).sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
  ranked.forEach((r, i) => { r.rank = i && ranked[i - 1].pts === r.pts ? ranked[i - 1].rank : i + 1; });
  const paint = (sess, hidden) => {
    run(`lqTSetHideNames(${hidden}); lqTSession = ${JSON.stringify(Object.assign({}, base, sess))}; lqTAnswers = ${JSON.stringify(sess.state === 'lobby' ? answers.map(a => Object.assign({}, a, { qIndex: -1 })) : answers)};`);
    run('lqPaintStage()');
    renders++;
    return stage.innerHTML;
  };
  const rowsOf = html => { const ol = /<ol class="lq-lb lq-lb-stage">([\s\S]*?)<\/ol>/.exec(html); return ol ? [...ol[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(m => m[1].replace(/<[^>]*>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, '')) : null; };
  try {
    for (const [label, sess, want] of STATES) {
      const shown = paint(sess, false), hidden = paint(sess, true);
      // OFF: the names it should show are there, in today's rows (place|name|points).
      if (want === 'all') {
        for (const [, name] of PLAYERS) if (!shown.includes(`<span class="lq-chip">${name}</span>`)) flag(`${label}, names shown: the lobby lost "${name}"`);
      } else if (typeof want === 'number') {
        const exp = ranked.slice(0, want).map(r => `${r.rank}|${r.name}|${r.pts}`);
        if (JSON.stringify(rowsOf(shown)) !== JSON.stringify(exp)) flag(`${label}, names shown: rows ${JSON.stringify(rowsOf(shown))}, want ${JSON.stringify(exp)}`);
      }
      // ON: no name, no uid, anywhere in the stage HTML.
      for (const [uid, name] of PLAYERS) for (const tok of [name, uid]) { const at = hidden.search(tokenRe(tok)); if (at >= 0) flag(`${label}, names hidden: the stage still holds "${tok}": …${hidden.slice(Math.max(0, at - 60), at + 30)}…`); }
      if (want === 'all') {
        if (/class="lq-chip"/.test(hidden)) flag(`${label}, names hidden: the lobby still draws name chips`);
        if (!hidden.includes(`<span class="lq-st-big">${PLAYERS.length}</span>`)) flag(`${label}, names hidden: the lobby lost its count of ${PLAYERS.length} players`);
      } else if (typeof want === 'number') {
        const exp = ranked.slice(0, want).map(r => `${r.rank}|${run(`tIn('lq.points', 'en', { n: ${r.pts} })`)}`);
        if (JSON.stringify(rowsOf(hidden)) !== JSON.stringify(exp)) flag(`${label}, names hidden: rows ${JSON.stringify(rowsOf(hidden))}, want ${JSON.stringify(exp)} (place and points only)`);
      } else if (hidden !== shown) flag(`${label}: the question stage changed with the box ticked (it shows no names either way)`);
    }
    // The switch repaints the stage at once, writes nothing, changes no game state, and is remembered on this device.
    paint(STATES[4][1], false);
    const before = run('JSON.stringify(lqTSession)'), calls = W.box.__docCalls;
    run('lqTSetHideNames(true)');
    if (PLAYERS.some(([, n]) => stage.innerHTML.includes(n))) flag('ticking the box does not repaint the stage at once: a name is still on it');
    if (store['gc-lq-hidenames'] !== '1') flag('ticking the box is not remembered on this device (gc-lq-hidenames)');
    run('lqTSetHideNames(false)');
    if (!stage.innerHTML.includes('Test 0')) flag('unticking the box does not put the names back at once');
    if (store['gc-lq-hidenames'] !== '0') flag('unticking the box is not remembered (gc-lq-hidenames)');
    if (W.box.__docCalls !== calls) flag(`the switch touched the session doc (${W.box.__docCalls - calls} lqDoc() call(s)): it is the teacher's display choice, not game state`);
    if (run('JSON.stringify(lqTSession)') !== before) flag('the switch changed the console\'s copy of the session');
    const W2 = load({ 'gc-lq-hidenames': '1' });
    if (W2.run('lqTHideNames') !== true || !/id="lq-hidenames" checked\b/.test(W2.run('lqHideNamesInputHtml()'))) flag('a console reload forgets that the box was ticked: the names would come back on the projector');
    // The strip offers the box in every state.
    for (const [label, sess] of [['no game', null], ['lobby', STATES[0][1]], ['question', STATES[1][1]], ['reveal', STATES[4][1]], ['last Reveal', Object.assign({}, STATES[4][1], { qIndex: 9 })], ['final scores', STATES[10][1]]]) {
      run(`lqTSession = ${sess ? JSON.stringify(Object.assign({}, base, sess)) : 'null'}; lqTBusy = false; lqPaintControls();`);
      if (!/<input type="checkbox" id="lq-hidenames"/.test(controls.innerHTML)) flag(`the control strip (${label}) has no "Hide names on the projector" box`);
    }
    // A student's own screen does not change.
    const endSess = JSON.stringify(Object.assign({}, base, STATES[10][1]));
    run('lqTSetHideNames(false)'); const stOff = run(`lqStudentEndedHtml(${endSess})`);
    run('lqTSetHideNames(true)'); const stOn = run(`lqStudentEndedHtml(${endSess})`);
    if (stOff !== stOn) flag("the box changed a student's own end screen");
  } catch (e) { flag(`a stage render or the switch threw: ${e.message}`); return; }
  if (renders !== LQ_HIDE_NAMES_RENDERS) flag(`painted the stage ${renders} times, pinned at ${LQ_HIDE_NAMES_RENDERS}`);
  if (bad === 0) ok(`OFF by default; ${STATES.length} stage states painted with names shown and hidden (lobby, 4 questions, 5 Reveals with Hear the chord change, final; ${renders} paints): hidden, 0 of ${PLAYERS.length} made-up names or uids on the stage and the places and points kept; shown, today's rows; repaints at once, remembered on the device, no doc write, a student's screen unchanged`);
}

export { checkLiveQuizTimerRepaint, checkLiveQuizAutoReveal, checkLiveQuizNoNames, checkLiveGamesList,
  checkLiveQuizPcNameNoLeak, checkLiveChanges, checkLiveHilo, checkLiveStrum, checkLiveSpot, checkLiveSaw,
  checkStopLoopLiveHold, checkLiveQuizHideNames };
