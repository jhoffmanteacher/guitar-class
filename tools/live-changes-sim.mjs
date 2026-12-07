#!/usr/bin/env node
/* tools/live-changes-sim.mjs — "Hear the Chord Change" (live-changes.js), proved in Node on the REAL files.
   Run after any change to live-changes.js, its branches in live-quiz.js, LQ_CC_SONGS, or the sections / chords /
   beat maps of the four songs' cards (ca-33, ca-30, ca-29, ca-77; SNIPPET_TRACKS). About 1 s. Exit 1 = a case failed.

   It loads class-activities.js, app/snippets.js, live-quiz.js and live-changes.js into one VM (DOM stubbed) and
   checks, for EVERY section of the four songs:
     - the plan exists, has at least one change, every change lies inside the section, in order;
     - one press catches one change, also where two changes are closer than their windows (Sweet Child's C D G bars);
     - a student who presses 0.25 s after every change scores 1000 and is sent as a choice the rules accept;
     - a student who presses every 0.1 s (a spammer) scores 0; one who never presses scores 0;
     - a press 0.05 s before a change counts (LQ_CC_EARLY), 0.15 s before does not, 0.5 s after does, 0.55 s does not;
     - a Stop part-way (cut) counts only the changes before it.
   And the round end to end, with a fake clock and a fake database: a Chromebook whose clock is 37 s off and whose
   copies of the doc arrive 40-400 ms late presses 0.2 s after each change, sends once, and the console's Reveal
   (lqTeacherRevealChanges through the real lqScoreRound) gives it 1000 with no name in the public scores.
   Who counts (2026-11-23): dismissed and no press -> nothing sent; joined and no press -> one result, 0 caught; joined
   earlier this game -> still counts; a new game does not inherit the join. A reload mid-song: the clock error after it
   (printed, in ms) stays at the wire's (the smallest delivery delay), not the age of the last cc.clk stamp.
   The console's song (2026-12-03): with the REAL app/songfiles.js (only its network load faked), every src the console
   puts in an <audio> is a public path or a loaded blob:, never 'private:<id>'; picking a private song starts its load;
   a round opened while it loads opens, and its song starts once the file is here, only if the round is still current;
   a failed load is the strip's line.
   A console reload mid-song (2026-12-03, "re-score"): the reloaded console cuts the round where the room stopped hearing
   it (kept on pagehide), once, and reveals by itself; a duplicated tab, another round's place, a song that never
   started or a Preview cut nothing; Stop the song with no place kept cuts once at the wall clock's guess.
   Prints one line per song and a summary with denominators. */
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
let perfNow = 0;
const box = {
  console, Math, JSON, Date, Promise, Set, Map, Number, String, Array, Object, isFinite, URLSearchParams,
  setTimeout: noop, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
  addEventListener: noop, removeEventListener: noop,
  localStorage: { getItem: () => null, setItem: noop }, sessionStorage: { getItem: () => null, setItem: noop },
  location: { search: '', hash: '', href: 'http://x/index.html' },
  performance: { timeOrigin: 0, now: () => perfNow },
  document: { addEventListener: noop, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, currentScript: null, body: el(), documentElement: el() },
};
box.window = box;
vm.createContext(box);
const run = (src, name) => vm.runInContext(src, box, { filename: name });
run(read('class-activities.js'), 'class-activities.js');
run(read('app/snippets.js').replace(/^const SNIPPET_TRACKS\b/m, 'var SNIPPET_TRACKS'), 'app/snippets.js');
run(read('i18n.js'), 'i18n.js');
run('var escHtml = s => String(s); var escAttr = s => String(s);', 'stubs');
/* The REAL app/songfiles.js (a private path stays 'private:<id>' until it is loaded on this page), signed in through
   SONG_FILE_HOST; only its network load is replaced, below, by one this tool settles by hand. */
box.SONG_FILE_HOST = { user: () => ({ uid: 'teacher-test' }), db: () => null };
run(read('app/songfiles.js'), 'app/songfiles.js');
run(read('live-quiz.js'), 'live-quiz.js');
run(read('live-quiz-teacher.js'), 'live-quiz-teacher.js');
run(read('live-changes.js'), 'live-changes.js');
const G = (expr) => vm.runInContext(expr, box);

const EARLY = G('LQ_CC_EARLY'), LATE = G('LQ_CC_LATE');
ok(EARLY === 0.1 && LATE === 0.5, `windows are EARLY 0.1 / LATE 0.5 (got ${EARLY} / ${LATE})`);
ok(G("lqType(lqQuiz('changes'))") === 'changes', "LIVE_QUIZZES['changes'] reads as type 'changes'");

const songs = G('LQ_CC_SONGS.map(x => x.id)');
let sections = 0, changesTotal = 0, minGap = Infinity;
for (const song of songs) {
  const n = G(`lqCcCard(${JSON.stringify(song)}).sections.length`);
  let songChanges = 0;
  for (let si = 0; si < n; si++) {
    sections++;
    const plan = G(`lqCcPlan(${JSON.stringify(song)}, ${si})`);
    const where = `${song} section ${si}`;
    if (!plan) { ok(false, `${where}: no plan`); continue; }
    const ch = plan.changes;
    songChanges += ch.length; changesTotal += ch.length;
    ok(ch.length > 0, `${where}: has chord changes`);
    ok(ch.every((t, i) => t >= plan.start - 0.011 && t < plan.end && (i === 0 || t > ch[i - 1])), `${where}: changes inside the section, in order`);
    for (let i = 1; i < ch.length; i++) minGap = Math.min(minGap, ch[i] - ch[i - 1]);
    ok(plan.from <= plan.start && plan.from >= 0, `${where}: the song starts at or before the section`);
    const cc = { start: plan.start, end: plan.end, changes: ch, cut: null };
    const score = presses => {
      const r = G(`lqCcMatch(lqCcCounted(${JSON.stringify(cc)}), ${JSON.stringify(presses)}, ${plan.start}, lqCcEnd(${JSON.stringify(cc)}))`);
      return { r, pts: G(`lqCcPoints(${JSON.stringify(r)}, ${ch.length})`), choice: G(`lqCcChoice(${JSON.stringify(r)})`) };
    };
    const good = score(ch.map(t => t + 0.25));
    ok(good.pts === 1000 && good.r.caught === ch.length && good.r.extra === 0, `${where}: pressing 0.25 s after every change scores 1000 (got ${good.pts}, ${JSON.stringify(good.r)})`);
    ok(good.choice.length <= 64 && JSON.stringify(G(`lqCcParse(${JSON.stringify(good.choice)})`)) === JSON.stringify(good.r), `${where}: the choice "${good.choice}" fits the rule and reads back`);
    const spam = []; for (let p = plan.from; p < plan.end + 1; p += 0.1) spam.push(p);
    ok(score(spam).pts === 0, `${where}: a press every 0.1 s scores 0 (got ${score(spam).pts})`);
    ok(score([]).pts === 0, `${where}: no press scores 0`);
    const c0 = ch[0];
    ok(score([c0 - 0.05]).r.caught === 1, `${where}: 0.05 s early counts`);
    ok(score([c0 - 0.15]).r.caught === 0, `${where}: 0.15 s early does not count`);
    ok(score([c0 + 0.5]).r.caught === 1, `${where}: 0.5 s after counts`);
    ok(score([c0 + 0.55]).r.caught === 0, `${where}: 0.55 s after does not count`);
    const twice = score([c0 + 0.1, c0 + 0.3]).r;
    ok(twice.caught === 1 && twice.extra === 1, `${where}: two presses on one change are one catch and one extra (${JSON.stringify(twice)})`);
    if (ch.length >= 2) {
      const cut = (ch[0] + ch[1]) / 2;
      ok(G(`lqCcCounted(${JSON.stringify(Object.assign({}, cc, { cut }))}).length`) === 1, `${where}: a Stop between the first two changes counts one`);
    }
  }
  console.log(`${song}: ${n} sections, ${songChanges} chord changes`);
}
/* The closest changes (Sweet Child's C D G bars, one beat each, about 0.47 s) have overlapping windows: one press
   must still catch one change only, and a press for each change, however late in its window, catches both. */
{
  let best = null;
  for (const song of songs) {
    const all = G(`lqCcChanges(${JSON.stringify(song)})`);
    for (let i = 1; i < all.length; i++) if (!best || all[i].t - all[i - 1].t < best.gap) best = { song, a: all[i - 1].t, b: all[i].t, gap: all[i].t - all[i - 1].t };
  }
  const m = presses => G(`lqCcMatch(${JSON.stringify([best.a, best.b])}, ${JSON.stringify(presses)}, ${best.a - 1}, ${best.b + 1})`);
  ok(best.gap > 0.4, `the closest two changes (${best.song}) are ${best.gap.toFixed(3)} s apart, more than 0.4 s`);
  ok(m([best.a + 0.45, best.b + 0.45]).caught === 2, 'two late presses on the closest pair catch both');
  ok(m([best.a + 0.05, best.b - 0.05]).caught === 2, 'an on-time press and a slightly early one on the closest pair catch both');
  const one = m([(best.a + best.b) / 2]);
  ok(one.caught === 1 && one.extra === 0, `one press between the closest pair catches one (${JSON.stringify(one)})`);
  ok(m([best.b + 0.2]).caught === 1, 'a press only for the second of the pair catches one');
}

/* End to end: one round, fake clocks. Database time = the console's clock + 0 (the console measured it); the
   Chromebook's own clock is 37 000 ms ahead of the database. */
{
  const plan = G(`lqCcPlan('all-along-the-watchtower', 1)`);
  const SKEW = 37000, T0 = 1_700_000_000_000;   // database ms of the file's 0:00
  const answers = [];
  run(`
    lqUid = () => 'uid-A'; lqName = () => 'Test 0'; lqCanPlayHere = () => true;
    lqWriteAnswer = (s, q, choice, ms) => { __answers.push({ uid: 'uid-A', name: 'Test 0', sessionId: s.sessionId, qIndex: q, choice, ms }); return Promise.resolve(); };
    lqRenderStudent = () => {};
  `, 'e2e-stubs');
  box.__answers = answers;
  const stamp = ms => ({ toMillis: () => ms });
  const base = { sessionId: 'lq-test', quizId: 'changes', state: 'question', qIndex: 0, startedAt: null, target: { song: 'all-along-the-watchtower', si: 1 }, limitSec: 0, scores: { 'uid-B': { pts: 500, right: 1, answered: 1, last: 500, lastRight: true, name: 'leak' } } };
  // Snapshots: each clk arrives late by a different delay (the smallest is 40 ms).
  const deliveries = [[T0 - 6000, 400], [T0 - 5500, 40], [T0 - 5000, 220], [T0 - 4000, 90]];
  let cc = { start: plan.start, end: plan.end, changes: plan.changes, t0: null, cut: null };
  for (const [clk, late] of deliveries) {
    perfNow = clk + late + SKEW;
    box.__doc = Object.assign({}, base, { cc: Object.assign({}, cc, { clk: stamp(clk) }) });
    run('lqSession = __doc; lqCcOnSession(__doc, __doc);', 'snap');
  }
  cc = Object.assign({}, cc, { t0: T0 });
  perfNow = T0 - 3000 + 120 + SKEW;
  box.__doc = Object.assign({}, base, { cc: Object.assign({}, cc, { clk: stamp(T0 - 3000) }) });
  run('lqSession = __doc; lqCcOnSession(__doc, __doc);', 'snap-t0');
  // Presses: 0.2 s after each change, on the Chromebook's clock (the event's own timeStamp).
  for (const c of plan.changes) run(`lqCcPress({ timeStamp: ${T0 + (c + 0.2) * 1000 + SKEW} });`, 'press');
  perfNow = T0 + plan.end * 1000 + 100 + SKEW;   // before the send moment: nothing yet
  run('lqCcTick();', 'tick1');
  ok(answers.length === 0, 'nothing is sent before the section ends');
  perfNow = T0 + plan.end * 1000 + 800 + SKEW;
  run('lqCcTick(); lqCcTick();', 'tick2');
  ok(answers.length === 1, `the result is sent once (got ${answers.length})`);
  const sent = answers[0] && G(`lqCcParse(${JSON.stringify(answers[0].choice)})`);
  // The 40 ms delivery delay makes each press read 40 ms early: 0.16 s after the change, still caught.
  ok(sent && sent.caught === plan.changes.length && sent.extra === 0, `a 37 s clock difference and 40-400 ms delays: caught ${sent && sent.caught} of ${plan.changes.length}, ${sent && sent.extra} extra`);
  // Reveal on the console.
  box.__answers2 = answers.slice();
  let written = null;
  run(`lqTAnswers = __answers2; lqTSession = Object.assign({}, __doc); lqWrite = (patch) => { __written(patch); return Promise.resolve(true); };`, 'console');
  box.__written = p => { written = p; };
  await G('lqTeacherRevealChanges()');
  const me = written && written.scores && written.scores['uid-A'];
  ok(!!me && me.pts === 1000 && me.last === 1000 && me.lastRight === true, `Reveal gives 1000 (got ${JSON.stringify(me)})`);
  ok(written && JSON.stringify(written.scores).indexOf('Test 0') < 0 && JSON.stringify(written.scores).indexOf('leak') < 0 && JSON.stringify(written.scores).indexOf('name') < 0, 'no name in the public scores');
  ok(written && written.tally && written.tally.caught === plan.changes.length && written.tally.players === 1, `the tally is class totals (${JSON.stringify(written && written.tally)})`);
  ok(written && written.scores['uid-B'] && written.scores['uid-B'].pts === 500 && written.scores['uid-B'].last === 0, 'a player who sent nothing keeps their points, +0 this round');
  // A student who over-reports caught is capped at the console's count.
  box.__answers2 = [{ uid: 'uid-C', name: 'Test 1', sessionId: 'lq-test', qIndex: 0, choice: 'cc:999/999/0', ms: 0 }];
  run('lqTAnswers = __answers2;', 'cap');
  await G('lqTeacherRevealChanges()');
  ok(written.scores['uid-C'].pts === 1000, `an over-reported caught is capped at 1000 (got ${written.scores['uid-C'].pts})`);
}

/* Who counts (Work order 2026-11-23, Part 5): a student who never opened the game screen this game (dismissed the
   invite) and pressed nothing sends NOTHING, so they add nothing to `players` or "% caught"; a student who joined and
   pressed nothing still sends one result with 0 caught. And a reload mid-song: the clock must come back as good as the
   wire allowed before the reload, not off by the age of the last cc.clk stamp (the console writes none after t0). */
let clockErrMs = NaN;
{
  const plan = G(`lqCcPlan('all-along-the-watchtower', 1)`);
  const SKEW = 37000, T0 = 1_800_000_000_000;
  const stamp = ms => ({ toMillis: () => ms });
  const store = new Map();
  box.sessionStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  // The Chromebook's wall clock (Date.now) is SKEW ahead of the database; its page clock (timeOrigin + now) can lag the
  // wall clock (a page that went through a sleep): `lag` ms on the first page, 0 after the reload.
  let wall = 0, lag = 500;
  box.Date = Object.assign(function (...a) { return new Date(...a); }, { now: () => Math.round(wall) });
  const setWall = w => { wall = w; perfNow = w - lag; };
  let screenOpen = false;
  const screenEl = { get hidden() { return !screenOpen; }, hasAttribute: n => n === 'hidden' && !screenOpen };
  box.document.getElementById = id => (id === 'live-quiz-screen' ? screenEl : null);
  const sent = [];
  box.__answers3 = sent;
  run(`lqWriteAnswer = (s, q, choice, ms) => { __answers3.push({ sessionId: s.sessionId, qIndex: q, choice }); return Promise.resolve(); };`, 'join-stubs');
  const base = { sessionId: 'lq-join', quizId: 'changes', state: 'question', target: { song: 'all-along-the-watchtower', si: 1 }, limitSec: 0, scores: {} };
  const cc0 = { start: plan.start, end: plan.end, changes: plan.changes, cut: null };
  const snap = (qIndex, cc, clk, arriveDb) => {
    setWall(arriveDb + SKEW);
    box.__doc = Object.assign({}, base, { qIndex, cc: Object.assign({}, cc, { clk: stamp(clk) }) });
    run('lqSession = __doc; lqCcOnSession(__doc, __doc);', 'snap');
  };
  const openRound = qIndex => {
    for (const [clk, late] of [[T0 - 6000, 300], [T0 - 5500, 40], [T0 - 5000, 150]]) snap(qIndex, Object.assign({}, cc0, { t0: null }), clk + qIndex * 1e6, clk + qIndex * 1e6 + late);
  };
  const endRound = qIndex => { setWall(T0 + qIndex * 1e6 + plan.end * 1000 + 900 + SKEW); run('lqCcTick(); lqCcTick();', 'tick'); };
  const roundCc = qIndex => Object.assign({}, cc0, { t0: T0 + qIndex * 1e6 });
  run('lqCcReset(); lqMyAnswer = null; lqInviteAnsweredId = null;', 'reset');
  // Round 0: the invite was dismissed ("Not now"), the screen never opened, no press.
  run(`lqSession = ${JSON.stringify(Object.assign({}, base, { qIndex: 0, state: 'lobby' }))}; lqMarkInviteAnswered('lq-join');`, 'dismiss');
  openRound(0); snap(0, roundCc(0), T0 - 4000, T0 - 3900);
  endRound(0);
  ok(sent.length === 0, `dismissed, no press: 0 results sent (got ${sent.length})`);
  // Round 2: the student joins (opens the game screen) and presses nothing: one result, 0 caught.
  openRound(2); screenOpen = true; snap(2, roundCc(2), T0 + 2e6 - 4000, T0 + 2e6 - 3900);
  endRound(2);
  const r2 = sent.length === 1 ? G(`lqCcParse(${JSON.stringify(sent[0].choice)})`) : null;
  ok(sent.length === 1 && r2 && r2.caught === 0 && r2.extra === 0 && r2.changes === plan.changes.length, `joined, no press: 1 result with 0 caught (got ${JSON.stringify(sent)})`);
  // Round 3: joined earlier this game, has since left the game screen, presses nothing: still a player (0 caught).
  screenOpen = false;
  openRound(3); snap(3, roundCc(3), T0 + 3e6 - 4000, T0 + 3e6 - 3900);
  endRound(3);
  ok(sent.length === 2 && /^cc:0\//.test(sent[1].choice), `joined earlier this game, off the screen now, no press: still sends 0 caught (got ${JSON.stringify(sent.slice(1))})`);
  // A new game: joining the last one does not carry over.
  base.sessionId = 'lq-join-2';
  openRound(0); snap(0, roundCc(0), T0 - 4000, T0 - 3900); endRound(0);
  ok(sent.length === 2, `a new game, never joined, no press: nothing sent (got ${sent.length - 2} more)`);

  // Reload mid-song. Page 1 sees the round open (pings delivered 40-300 ms late) and t0; then the page reloads
  // 30 s into the song: memory is gone, sessionStorage stays, the first snapshot carries the t0 write's stamp, 30 s old.
  base.sessionId = 'lq-reload';
  screenOpen = true;
  run('lqCcReset(); lqMyAnswer = null;', 'reset2');
  lag = 500;
  openRound(0);
  const tW = T0 + 1200;            // the t0 write's server stamp (the song started about 1 s earlier)
  snap(0, roundCc(0), tW, tW + 60);
  const truePage1 = SKEW - lag;
  const before = G('lqCcSkew.min') - truePage1;
  // The reload: a new page clock (no lag), memory wiped.
  lag = 0;
  run('lqCcSkew = { sessionId: null, min: Infinity, seen: new Set() }; lqCcRound = { key: null, presses: [], sent: false, sending: false, result: null }; lqCcJoinedId = null; lqMyAnswer = null;', 'reload');
  snap(0, roundCc(0), tW, tW + 30000);
  clockErrMs = G('lqCcSkew.min') - SKEW;
  ok(Math.abs(before - 40) < 1, `page 1 reads its clock 40 ms early, the smallest delivery delay (got ${before.toFixed(0)} ms)`);
  ok(clockErrMs >= 0 && clockErrMs <= 100, `reload mid-song: clock error ${clockErrMs.toFixed(0)} ms after the reload (the stale stamp alone would make it about 30 000 ms)`);
  // The changes after the reload, pressed 0.2 s after each, are all caught.
  const later = plan.changes.filter(c => (T0 + c * 1000) > tW + 30000);
  for (const c of later) run(`lqCcPress({ timeStamp: ${T0 + (c + 0.2) * 1000 + SKEW} });`, 'press');
  const n0 = sent.length;
  endRound(0);
  const rr = sent.length === n0 + 1 ? G(`lqCcParse(${JSON.stringify(sent[n0].choice)})`) : null;
  ok(later.length > 0 && rr && rr.caught === later.length && rr.extra === 0, `after the reload, ${rr && rr.caught} of ${later.length} later changes caught, ${rr && rr.extra} extra`);
  // Sign-out leaves nothing behind for the next student on this tab.
  run('lqCcReset();', 'signout');
  ok(G('lqCcJoinedId') === null && box.sessionStorage.getItem('lq-cc-clock') === null, 'sign-out clears the joined mark and the saved clock');
  box.document.getElementById = () => null;
}

/* The console's song (2026-12-03, review B R1-1: Watchtower's recordings are private song files). Every src the
   console puts in an <audio> is a public path or a loaded blob: address, never 'private:<id>' (Chrome cannot load that:
   the round would fail). Picking a private song starts its load; a round opened while it loads still opens (the
   students' screens are not held back) and its song starts once the file is here, only if the round is still the
   same one; a failure is the strip's line. */
let songCases = 0;
{
  const realConsole = box.console;
  box.console = Object.assign({}, console, { warn: () => {} });   // the failed-load case logs a warning, as it should
  const srcs = [], loads = [];
  class FakeAudio {
    constructor(u) { this._src = ''; this.readyState = 0; this.paused = true; this.currentTime = 0; this.preload = ''; if (u !== undefined) this.src = u; }
    get src() { return this._src; }
    set src(v) { this._src = String(v); srcs.push(this._src); }
    setAttribute(n, v) { if (n === 'src') this.src = v; }
    removeAttribute(n) { if (n === 'src') this._src = ''; }
    load() {} pause() { this.paused = true; } play() { this.paused = false; return Promise.resolve(); }
    addEventListener() {} removeEventListener() {}
  }
  box.Audio = FakeAudio;
  box.firebase = { firestore: { FieldValue: { serverTimestamp: () => ({ stamp: true }) } } };
  box.__loads = loads;
  let paints = 0;
  box.__paint = () => { paints++; };
  run(`
    songFileLoad = (id, onProgress) => {
      let ok, bad;
      const p = new Promise((a, b) => { ok = a; bad = b; });
      __loads.push({ id, progress: f => { if (onProgress) onProgress(f); }, arrive: () => { sfUrls.set(id, 'blob:sim/' + id); if (onProgress) onProgress(0.5); ok('blob:sim/' + id); }, fail: code => bad(Object.assign(new Error(code), { code })) });
      p.release = () => {};
      return p;
    };
    lqPaintControls = () => __paint(); lqPaintStage = () => {};
    lqTPreview = true; lqTBusy = false;
    /* The strip's song button (an older live-changes.js only set lqTCcSong: this tool then shows what that misses). */
    var __pick = id => { if(typeof lqCcPickSong === 'function') lqCcPickSong(id); else lqTCcSong = id; };
    lqTeacherNext = (target, extra) => { lqTSession = Object.assign({}, lqTSession, extra, { state: 'question', target, qIndex: (lqTSession.qIndex || 0) + 1 }); return Promise.resolve(true); };
  `, 'song-stubs');
  // The newest load arrives (or fails); none started is the finding the case reports, not a crash here.
  const settle = (how, code) => { const l = loads[loads.length - 1]; if (l) l[how](code); };
  const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
  const openGame = () => run(`lqCcStopAudio(); lqTSession = { sessionId: 'lq-song', quizId: 'changes', state: 'reveal', qIndex: 0 };`, 'game');
  const st = () => G('lqTCc');
  const chk = (cond, msg) => { songCases++; ok(cond, msg); };
  const noPrivate = () => srcs.every(u => !/^private:/.test(u));
  const hFull = G(`SNIPPET_TRACKS['all-along-the-watchtower'].srcFull`);
  chk(/^private:/.test(hFull), `Watchtower's full mix is a private song file (${hFull})`);
  // A public song: its src at once, no load.
  openGame();
  await G(`__pick('sweet-child-o-mine'), lqTeacherOpenChanges(0)`); await flush();
  chk(loads.length === 0 && st() && /^audio\//.test(st().audio.src), `a public song plays its public file at once, no load (src ${st() && st().audio.src}, ${loads.length} loads)`);
  // Watchtower picked: its load starts at the pick; the strip says so.
  openGame(); srcs.length = 0;
  run(`__pick('all-along-the-watchtower');`, 'pick');
  chk(loads.length === 1 && 'private:' + loads[0].id === hFull, `picking Watchtower starts loading its full mix (${loads.length} load(s): ${loads.map(l => l.id).join(', ')})`);
  chk(/Loading the song/.test(G(`lqCcPickerHtml('')`)), 'the strip shows "Loading the song… N%" under the picker');
  // A section pressed while it loads: the round opens, the element has no src, one load only.
  await G(`lqTeacherOpenChanges(1)`); await flush();
  chk(G(`lqTSession.state`) === 'question' && st() && st().audio.src === '', `the round opens while the file loads, with no src yet (state ${G('lqTSession.state')}, src "${st() && st().audio.src}")`);
  chk(loads.length === 1, `the round shares the pick's load (${loads.length} load(s))`);
  chk(/Loading the song/.test(G(`lqCcStatusHtml()`)), 'the strip shows "Loading the song… N%" beside Stop the song');
  // A piece arrives: the strip is painted again for it, with its percent (review B2 R2-3: counted across this one call).
  const p0 = paints;
  loads[0].progress(0.37);
  chk(paints === p0 + 1 && /Loading the song… 37%/.test(G(`lqCcStatusHtml()`)), `each piece repaints the strip once, with its percent (${paints - p0} paint(s): "${String(G('lqCcStatusHtml()')).replace(/<[^>]+>/g, '')}")`);
  settle('arrive'); await flush();
  chk(st() && loads.length && st().audio.src === 'blob:sim/' + loads[0].id, `once it is here, the round's song is the loaded blob: (${st() && st().audio.src})`);
  chk(G(`lqCcStatusHtml()`) === '', 'the loading line goes once the song is in');
  // Loaded already: the next round's plan names the blob: itself, no new load.
  await G(`lqTeacherOpenChanges(2)`); await flush();
  chk(loads.length === 1 && st() && /^blob:sim\//.test(st().audio.src), `a loaded file plays at once, no new load (src ${st() && st().audio.src})`);
  // Stop pressed while it loads: the song never starts, even when the file arrives.
  run(`sfUrls.clear();`, 'unload');
  openGame(); srcs.length = 0;
  await G(`__pick('all-along-the-watchtower'), lqTeacherOpenChanges(1)`); await flush();
  const stopped = st();
  await G(`lqTeacherCcStop()`); await flush();
  settle('arrive'); await flush();
  chk(stopped && stopped.audio.src === '' && stopped.audio.paused, `Stop the song while it loads: the file arrives later and nothing starts (src "${stopped && stopped.audio.src}")`);
  // Another round opened while the first one's file loads: the first never gets the song.
  run(`sfUrls.clear();`, 'unload2');
  openGame();
  await G(`__pick('all-along-the-watchtower'), lqTeacherOpenChanges(1)`); await flush();
  const first = st();
  run(`lqCcStopAudio(); lqTSession = Object.assign({}, lqTSession, { state: 'reveal' });`, 'next-round');
  await G(`__pick('sweet-child-o-mine'), lqTeacherOpenChanges(0)`); await flush();
  settle('arrive'); await flush();
  chk(first && first.audio.src === '' && st() !== first, `a round left behind while its file loads never gets it (src "${first && first.audio.src}")`);
  // A failed load: the round's line says why; nothing played.
  run(`sfUrls.clear(); lqTCcLoad = null;`, 'unload3');
  openGame();
  await G(`__pick('all-along-the-watchtower'), lqTeacherOpenChanges(1)`); await flush();
  settle('fail', 'notready'); await flush();
  chk(st() && st().audio.src === '' && /not uploaded yet/.test(G(`lqCcStatusHtml()`)), `a file not uploaded: "${String(G('lqCcStatusHtml()')).replace(/<[^>]+>/g, '')}"`);
  // A load that failed (offline) is tried again by the next section pressed, and that round plays (review B2 R2-3).
  run(`sfUrls.clear(); lqTCcLoad = null;`, 'unload4');
  openGame();
  await G(`__pick('all-along-the-watchtower'), lqTeacherOpenChanges(1)`); await flush();
  settle('fail', 'offline'); await flush();
  const nFail = loads.length;
  openGame();
  await G(`lqTeacherOpenChanges(2)`); await flush();
  chk(loads.length === nFail + 1, `a failed load is tried again when the next section is pressed (${loads.length - nFail} new load(s))`);
  settle('arrive'); await flush();
  chk(st() && /^blob:sim\//.test(st().audio.src), `…and that round plays the loaded file (src ${st() && st().audio.src})`);
  chk(noPrivate(), `no 'private:' path ever reached an <audio> (${srcs.length} srcs set: ${[...new Set(srcs.map(u => u.split('/')[0]))].join(', ')})`);
  box.console = realConsole;
}

/* A console reload mid-song (Jonathan, 2026-12-03: "re-score"). The reloaded console cuts the round where the room
   stopped hearing it (kept on pagehide), once, and reveals by itself after the Chromebooks have sent; a duplicated tab,
   another round's place or a song that never started cuts nothing; Stop the song with no place kept cuts at the wall
   clock's guess, once. */
let reloadCases = 0;
{
  const rc = (cond, msg) => { reloadCases++; ok(cond, msg); };
  const has = G(`typeof lqCcResumeAfterReload === 'function' && typeof lqCcKeepHeard === 'function'`);
  rc(has, 'live-changes.js has lqCcKeepHeard (pagehide) and lqCcResumeAfterReload (the reloaded console)');
  rc(/addEventListener\('pagehide', lqCcKeepHeard\)/.test(read('live-changes.js')) && /lqCcResumeAfterReload\(\)/.test(read('live-quiz-teacher.js')), 'pagehide keeps the place, and the console\'s session listener calls lqCcResumeAfterReload');
  if (has) {
    const plan = G(`lqCcPlan('the-cure', 0)`);
    const store = new Map();
    box.sessionStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
    const timers = [];
    box.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    const fire = () => { const t = timers.splice(0); t.forEach(x => x.fn()); return t; };
    const sets = [], writes = [];
    box.__sets = sets; box.__writes = writes;
    box.firebase = { firestore: { FieldValue: { serverTimestamp: () => ({ stamp: true }) } } };
    let wall = 0;
    box.Date = Object.assign(function (...a) { return new Date(...a); }, { now: () => wall });
    run(`lqTPreview = false; lqTBusy = false; lqTAnswers = [];
      lqEnsureDb = () => Promise.resolve(); lqDoc = () => ({ set: (p) => { __sets.push(p); return Promise.resolve(); } });
      lqWrite = (patch) => { __writes.push(patch); return Promise.resolve(true); };`, 'reload-stubs');
    const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
    const T0 = 1_800_000_000_000, mid = Math.round(((plan.start + plan.end) / 2) * 1000) / 1000;
    const before = plan.changes.filter(t => t < mid).length;
    const doc = (extra) => Object.assign({ sessionId: 'lq-r', quizId: 'changes', state: 'question', qIndex: 1, scores: {},
      cc: { start: plan.start, end: plan.end, changes: plan.changes, t0: T0, cut: null, ping: 3 } }, extra || {});
    const fresh = () => { sets.length = 0; writes.length = 0; timers.length = 0; store.clear(); run(`lqCcResumedKey = null; lqTCc = null;`, 'fresh'); };
    // The old page: the song is at `mid` when the teacher reloads.
    fresh();
    box.__d = doc();
    run(`lqTSession = __d; lqTCc = { key: 'lq-r#1', heard: ${mid}, stopped: false, audio: {}, cc: __d.cc }; lqCcKeepHeard();`, 'old-page');
    const kept = JSON.parse(store.get('lq-cc-heard') || 'null');
    rc(kept && kept.key === 'lq-r#1' && kept.pos === mid && kept.left === true, `pagehide keeps where the song was (${JSON.stringify(kept)})`);
    // The reloaded page: no song, the same round still open.
    run(`lqTCc = null; lqTSession = __d; lqCcResumeAfterReload();`, 'reloaded'); await flush();
    const cut = sets[0] && sets[0].cc && sets[0].cc.cut;
    rc(sets.length === 1 && cut === mid, `the reloaded console cuts the round where the room stopped hearing it (${sets.length} write(s), cut ${cut}, wanted ${mid})`);
    rc(sets[0] && sets[0].cc.t0 === T0 && sets[0].cc.changes.length === plan.changes.length && sets[0].cc.start === plan.start, 'the cut keeps t0, the start and the changes');
    rc(!store.has('lq-cc-heard'), 'the kept place is used once and removed');
    rc(G(`lqCcCounted(${JSON.stringify(Object.assign({}, doc().cc, { cut: mid }))}).length`) === before && before < plan.changes.length, `the round now counts the ${before} changes before the cut, not all ${plan.changes.length}`);
    run(`lqTSession = Object.assign({}, __d, { cc: Object.assign({}, __d.cc, { cut: ${mid} }) }); lqCcResumeAfterReload();`, 'again'); await flush();
    rc(sets.length === 1, `a second snapshot writes nothing more (${sets.length} write(s))`);
    const due = timers.map(t => t.ms);
    rc(due.length === 1 && due[0] === G('LQ_CC_SEND_MS + LQ_CC_GRACE_MS'), `one Reveal is set for after the Chromebooks send (${JSON.stringify(due)})`);
    box.__a = [{ uid: 'uid-R', name: 'Test R', sessionId: 'lq-r', qIndex: 1, choice: `cc:${before}/${before}/0`, ms: 0 }];
    run(`lqTAnswers = __a;`, 'answers');
    fire(); await flush();
    const rv = writes.find(w => w.state === 'reveal');
    rc(!!rv && rv.tally && rv.tally.changes === before && rv.scores['uid-R'] && rv.scores['uid-R'].pts === 1000, `the Reveal comes by itself, scored against the ${before} changes heard (${JSON.stringify(rv && rv.tally)}, pts ${rv && rv.scores['uid-R'] && rv.scores['uid-R'].pts})`);
    // A duplicated tab: the place is copied, but its tab never left.
    fresh();
    store.set('lq-cc-heard', JSON.stringify({ key: 'lq-r#1', pos: mid }));
    run(`lqTSession = __d; lqCcResumeAfterReload();`, 'dup'); await flush();
    rc(sets.length === 0 && timers.length === 0, `a duplicated tab (no "left") cuts nothing (${sets.length} write(s), ${timers.length} timer(s))`);
    // Another round's place.
    fresh();
    store.set('lq-cc-heard', JSON.stringify({ key: 'lq-r#0', pos: mid, left: true }));
    run(`lqTSession = __d; lqCcResumeAfterReload();`, 'other'); await flush();
    rc(sets.length === 0 && timers.length === 0, `an earlier round's place cuts nothing (${sets.length} write(s))`);
    // The song had played past the end: no cut, but the Reveal still comes by itself.
    fresh();
    store.set('lq-cc-heard', JSON.stringify({ key: 'lq-r#1', pos: plan.end + 0.4, left: true }));
    run(`lqTSession = __d; lqCcResumeAfterReload();`, 'past-end'); await flush();
    rc(sets.length === 0 && timers.length === 1, `a reload after the section ended writes no cut and still reveals (${sets.length} write(s), ${timers.length} timer(s))`);
    // The song never started (no t0): nothing to cut, nobody counting.
    fresh();
    box.__d0 = doc({ cc: Object.assign({}, doc().cc, { t0: null }) });
    store.set('lq-cc-heard', JSON.stringify({ key: 'lq-r#1', pos: mid, left: true }));
    run(`lqTSession = __d0; lqCcResumeAfterReload();`, 'no-t0'); await flush();
    rc(sets.length === 0 && timers.length === 0, `a song that never started cuts nothing (${sets.length} write(s))`);
    // A preview never picks up a real round's place.
    fresh();
    store.set('lq-cc-heard', JSON.stringify({ key: 'lq-r#1', pos: mid, left: true }));
    run(`lqTPreview = true; lqTSession = __d; lqCcResumeAfterReload(); lqTPreview = false;`, 'preview'); await flush();
    rc(sets.length === 0, 'a Preview on the console cuts nothing');
    // Stop the song on a console with no place kept (a new tab): it cuts at the wall clock's guess, once, then reveals later.
    fresh();
    wall = T0 + mid * 1000;
    run(`lqTSession = __d;`, 'stop-setup');
    await G('lqTeacherCcStop()'); await flush();
    await G('lqTeacherCcStop()'); await flush();
    rc(sets.length === 1 && sets[0].cc.cut === mid && writes.length === 0, `Stop with no song here cuts once at the guess and does not reveal at once (${sets.length} write(s), cut ${sets[0] && sets[0].cc.cut}, ${writes.length} reveal(s) now)`);
    rc(timers.length === 1, `…and its Reveal waits for the Chromebooks (${timers.length} timer(s))`);
    // Stop with no song when it never started: reveals at once, as before.
    fresh();
    run(`lqTSession = __d0;`, 'stop-no-t0');
    await G('lqTeacherCcStop()'); await flush();
    rc(sets.length === 0 && writes.some(w => w.state === 'reveal'), `Stop when the song never started reveals at once (${writes.length} write(s))`);
    box.setTimeout = noop;
  }
}

console.log(`live-changes-sim: the console's song: ${songCases} cases (a private song file loads before it plays)`);
console.log(`live-changes-sim: a console reload mid-song: ${reloadCases} cases (cut where the room stopped, once; Reveal by itself)`);
console.log(`live-changes-sim: who counts and reload: clock error after a reload mid-song ${Number.isFinite(clockErrMs) ? clockErrMs.toFixed(0) : '?'} ms`);
console.log(`live-changes-sim: ${sections} sections over ${songs.length} songs, ${changesTotal} chord changes; closest two ${minGap.toFixed(3)} s apart; ${cases - fails} of ${cases} cases pass`);
process.exit(fails ? 1 : 0);
