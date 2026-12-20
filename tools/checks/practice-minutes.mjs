/* tools/checks/practice-minutes.mjs — practice minutes and day streaks.
   Sections: 1dj, 1cg.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteParts, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, rulesGate, C, ok, err, head, TALLY, jsFunctionBody } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   1cg. PRACTICE MINUTES (2026-11-01) — practice-minutes.js + its config + the
   rules blocks it writes under.
   The engine is RUN, not read: tools/pm-sim.mjs loads the real config and engine
   into a sandbox with a fake clock, fake <audio>, fake network and fake Firestore
   and plays sessions (what counts, the cap, offline and unload, a refusal by the
   rules, no heartbeat, the week/streak maths against an independent ISO-week
   algorithm). The count of assertions is pinned so deleting one to get green
   fails here. The rest are source pins for things a run cannot see: the rules'
   daily cap must equal the config's (a mismatch is silent — every write over the
   rule's number is refused), the heartbeat writer and the "N playing" count query
   (removed 2026-11-04) must not come back in the engine or the config (the
   heartbeats rules block and index were deleted 2026-11-05 and must stay gone), the minutes blocks must stay owner-only for writes with
   no delete (the teacher READS minutes/{uid}/weeks since 2026-11-06, WEEKS_SHIPPED, and minutes/{uid}/days since 2026-11-13, one read line; nothing else), the teacher console's
   Practice minutes view stays a weeks-only server read with no write or timer (its maths is run in pm-sim section 17), every script tag is in place in order, every pm.* string the engine
   asks for exists in English AND Spanish (and every one is used), and the three
   hooks into app.js / index.html / journey.js are still there (the strip is ONE hidden <button id="pm-header"> in the main top bar,
   shown by PM.syncHeader() on every #user-area paint path, and caSyncTopbar() must not draw it a second time).
   Since 2026-11-13 the student's page has no class rank: it names no rankBoard and My progress draws the own-weeks line instead.
   The browser half (strip, recap, toast, My progress, 1366×657, both languages,
   a real <audio>) is tools/pm-e2e.mjs — it needs Chrome, so it is run by hand.
   ════════════════════════════════════════════════════════════════════ */
/* 390 → 381 on 2026-11-13, on purpose: the class rank left the student's page (Jonathan: compare a student with their own weeks), and its
   30 cases (the rankBoard writer, its 3-hour read, the tile; pm-sim sections 13, 15, 16 and 17c) went with it. Section 13 now runs the
   own-weeks line (25 cases: rankBoard never touched while the Top 5 works, the pm:b: clean-up, calc.ownWeeks on every edge case, the
   wording keys, what My progress draws) and sections 16 and 17c check that no page touches rankBoard. */
/* 381 → 404 on 2026-11-15: no daily limit (Jonathan: "it should be actual minutes"). Section 4's cap cases became the sound window (a song left
   looping counts 10 minutes after the last input; no input ever counts nothing; clicks alone keep 2 minutes), section 12's metronome and mic
   cases follow it, section 18 pins the strip's TRUE total ("140/60", "140/140", the ring full at the goal), section 22 the console's
   "385 / 40 min", and a new section 23 runs the gap before the rules paste (nothing lost; since the paste, 2026-11-15, the keepalive sends a day past 1200 s at once). */
const PM_SIM_PIN = 409;

/* ════════════════════════════════════════════════════════════════════
   1dj. WEEKENDS NEVER BREAK A DAY STREAK (Jonathan, 2026-11-13: a streak only
        needs school days, Monday to Friday).
   The three day streaks (the site-wide practice streak, the arcade streak,
   Riff Roulette's) each used to carry their own "last day was yesterday, or
   reset to 1" copy, so every weekend broke them. Now one pair of helpers in
   app/boot.js decides: dayStreakContinues(lastDay, today) and
   dayStreakAlive(lastDay, today). This check:
   1. finds each helper defined exactly once, in app/boot.js;
   2. RUNS the real helpers (their source, cut out of app/boot.js) in four time
      zones (Los Angeles, UTC, London, Auckland) over a table: every weekday as
      the last day x gaps of 0 to 10 days, starting at nine Mondays chosen so
      the gaps cross a month end, a year end, 29 February 2028 and both
      daylight-saving weekends of each of the three zones that have them; the
      expected answer is worked out here in UTC arithmetic from the rule's
      words, not from the site's code. Plus named cases (Fri -> Mon continues,
      Fri -> Tue and Thu -> Mon do not, a wrong clock, malformed days) and
      streak counts over a run of days (Fri, Sat, Mon = 3);
   3. pins the callers to the helpers, and each caller's `today` to today's
      day string. The arcade parts reach the helpers through
      arcadeStreakContinues / arcadeStreakAlive (coach-hub.js): a tab on the
      page from before the change can load the NEW arcade parts (they load on
      first use), and there the guard falls back to the old "yesterday" rule
      instead of throwing (review R1-4, 2026-11-13);
   4. RUNS the arcade callers in a vm, with and without the helpers: without
      them (an old page) nothing throws, saveGames is reached and the old rule
      applies; with them the weekend rule applies. And Riff Roulette's chip:
      "streak started today" only on the day the streak started (R1-3);
   5. fails on any "yesterday or reset" copy left anywhere in the site's
      scripts: a lastDay compared with anything but today's day string (or
      null / undefined / ''), a "yesterday" built with setDate(getDate() - 1),
      or a day's worth of milliseconds (864e5, 86400000), near a streak or a
      lastDay. The one copy allowed is the fallback inside
      arcadeStreakContinues in coach-hub.js (R1-1, R1-4).
   School holidays are not skipped (only Saturdays and Sundays): on purpose.
   ════════════════════════════════════════════════════════════════════ */
const WEEKEND_STREAK_CALLERS = [
  ['bumpPracticeStreak', 'dayStreakContinues'], ['buildDaily5', 'dayStreakAlive'],
  ['arcadeStreakContinues', 'dayStreakContinues'], ['arcadeStreakAlive', 'dayStreakAlive'],
  ['awardArcadeXp', 'arcadeStreakContinues'], ['gamesMetaBarHtml', 'arcadeStreakAlive'],
  ['rrStreakAlive', 'arcadeStreakAlive'], ['rrSetDone', 'arcadeStreakContinues'], ['rrStreakChipText', 'rrStreakAlive'],
];
/* Where each caller's `today` must come from (a "today" that is really yesterday would bring the old rule back). */
const WEEKEND_STREAK_TODAY = [
  ['bumpPracticeStreak', /const today = dayStr\(new Date\(\)\);/], ['awardArcadeXp', /const today = dayStr\(new Date\(\)\);/],
  ['gamesMetaBarHtml', /const today = dayStr\(new Date\(\)\);/], ['rrSetDone', /const today = rrDayStr\(new Date\(\)\);/],
  ['rrStreakChipText', /today = today \|\| rrDayStr\(new Date\(\)\);/], ['rrStreakAlive', /today \|\| rrDayStr\(new Date\(\)\)/],
  ['buildDaily5', /dayStreakAlive\(streak\.lastDay, dayStr\(new Date\(\)\)\)/],
];
/* The arcade guard, statement for statement: the helper when it exists, else exactly the old rule. */
const ARCADE_GUARD_SHAPE = {
  arcadeStreakContinues: /^\{\s*if \(typeof dayStreakContinues === 'function'\) return dayStreakContinues\(lastDay, today\);\s*const y = new Date\(\);\s*y\.setDate\(y\.getDate\(\) - 1\);\s*return lastDay === dayStr\(y\);\s*\}$/,
  arcadeStreakAlive: /^\{\s*if \(typeof dayStreakAlive === 'function'\) return dayStreakAlive\(lastDay, today\);\s*return lastDay === today \|\| arcadeStreakContinues\(lastDay, today\);\s*\}$/,
};
function checkWeekendStreaks() {
  head('1dj. Weekends never break a day streak (the helpers are run over a date table)');
  let bad = 0;
  const fail = m => { err('1dj: ' + m); TALLY.problems++; bad++; };
  const HELPERS = ['streakDayDate', 'dayStreakContinues', 'dayStreakAlive'];
  const files = [];
  try {
    for (const n of ['app.js', 'coach.js', 'teacher.js']) for (const p of siteParts(n, ROOT)) files.push([p, readFileSync(join(ROOT, p), 'utf8')]);
    for (const p of ['practice-minutes.js', 'practice-minutes-config.js', 'live-quiz.js', 'live-quiz-teacher.js', 'live-changes.js', 'live-hilo.js', 'live-saw.js', 'live-strum.js', 'live-spot.js', 'fab-tools.js', 'tuner.js', 'tabs/journey.js', 'trainer-core.js', 'trainer-ui.js', 'trainer-site-adapter.js', 'fingerview-site-adapter.js', 'fingerview-core.js', 'fingerview-ui.js', 'fingerview-video.js', 'fingerview-game.js'])
      if (existsSync(join(ROOT, p))) files.push([p, readFileSync(join(ROOT, p), 'utf8')]);
  } catch (e) { fail('could not read the site scripts: ' + e.message); return; }
  // comments out, line breaks kept: a reported line number is the file's own
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, '')).replace(/^\s*\/\/.*$/gm, '');
  // 1. each helper defined once, in app/boot.js
  for (const h of HELPERS) {
    const where = files.filter(([, t]) => new RegExp('function\\s+' + h + '\\s*\\(').test(strip(t))).map(([p]) => p);
    if (where.length !== 1 || where[0] !== 'app/boot.js') fail(`${h} must be defined once, in app/boot.js (found in: ${where.join(', ') || 'nowhere'})`);
  }
  if (bad) return;
  const boot = files.find(([p]) => p === 'app/boot.js')[1];
  const fnSrc = name => { const body = jsFunctionBody(boot, name); const i = boot.search(new RegExp('function\\s+' + name + '\\s*\\(')); return body ? boot.slice(i, boot.indexOf(body, i) + body.length) : null; };
  const helperSrc = HELPERS.map(fnSrc);
  if (helperSrc.some(s => !s)) { fail('could not cut the helpers out of app/boot.js'); return; }

  // 2. the date table, the named cases and the streak runs
  const u = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof s === 'string' ? s : ''); if (!m) return NaN; const x = Date.UTC(+m[1], +m[2] - 1, +m[3]); const d = new Date(x); return (d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]) ? x : NaN; };
  const fmt = x => new Date(x).toISOString().slice(0, 10);
  const DAYMS = 86400000;
  const expContinues = (a, b) => { const x = u(a), y = u(b); if (!(x < y)) return false; for (let z = x + DAYMS; z < y; z += DAYMS) { const w = new Date(z).getUTCDay(); if (w !== 0 && w !== 6) return false; } return true; };
  const expAlive = (a, b) => (!isNaN(u(b)) && a === b) || expContinues(a, b);
  const pairs = [];
  /* Mondays: month end; year end; 29 Feb 2028; Los Angeles DST (Sun 2026-11-01, Sun 2027-03-14); London (Sun 2026-10-25,
     Sun 2027-03-28); Auckland (Sun 2026-09-27, Sun 2027-04-04). Each gives 7 last days x gaps 0..10. */
  const MONDAYS = ['2026-01-26', '2026-12-28', '2028-02-21', '2026-10-26', '2027-03-08', '2026-10-19', '2027-03-22', '2026-09-21', '2027-03-29'];
  for (const mon of MONDAYS) {
    if (new Date(u(mon)).getUTCDay() !== 1) { fail(`table anchor ${mon} is not a Monday`); return; }
    for (let k = 0; k < 7; k++) for (let g = 0; g <= 10; g++) pairs.push([fmt(u(mon) + k * DAYMS), fmt(u(mon) + (k + g) * DAYMS)]);
  }
  /* Named cases, with the answer written by hand: [last, today, continues, alive]. 2026-11-13 is a Friday. */
  const NAMED = [
    ['2026-11-13', '2026-11-16', true, true],   ['2026-11-13', '2026-11-17', false, false], ['2026-11-12', '2026-11-16', false, false],
    ['2026-11-13', '2026-11-14', true, true],   ['2026-11-13', '2026-11-15', true, true],   ['2026-11-14', '2026-11-16', true, true],
    ['2026-11-15', '2026-11-16', true, true],   ['2026-11-14', '2026-11-15', true, true],   ['2026-11-16', '2026-11-17', true, true],
    ['2026-11-16', '2026-11-18', false, false], ['2026-11-13', '2026-11-20', false, false], ['2026-11-13', '2026-11-13', false, true],
    ['2026-11-17', '2026-11-16', false, false], ['2027-01-04', '2026-11-16', false, false], ['2026-12-31', '2027-01-01', true, true],
    ['2027-01-01', '2027-01-04', true, true],   ['2027-01-01', '2027-01-05', false, false], ['2028-02-25', '2028-02-28', true, true],
    ['2028-02-28', '2028-03-01', false, false], ['2026-10-30', '2026-11-02', true, true],   ['2027-03-12', '2027-03-15', true, true],
    [null, '2026-11-16', false, false],         ['2026-11-13 ', '2026-11-16', false, false], ['', '2026-11-16', false, false],
    ['2026-11-13T12:00', '2026-11-16', false, false], ['2026-13-01', '2026-11-16', false, false], ['2026-02-30', '2026-03-02', false, false],
    [20261113, '2026-11-16', false, false],     ['2026-11-13', null, false, false],          [null, null, false, false],
    ['2026-11-13', '', false, false],           ['', '', false, false],
  ];
  /* Runs of days played, and the streak count after the last: [days, count]. */
  const RUNS = [
    [['2026-11-13', '2026-11-14', '2026-11-16'], 3], [['2026-11-13', '2026-11-15'], 2], [['2026-11-13', '2026-11-17'], 1],
    [['2026-11-12', '2026-11-16'], 1], [['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-16'], 6],
    [['2026-11-13', '2026-11-13', '2026-11-16'], 2], [['2026-11-13', '2026-11-16', '2026-11-23', '2026-11-24'], 2],
  ];
  const named = NAMED.map(([a, b]) => [a, b]);
  const runner = helperSrc.join('\n') + `
const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = { pairs: input.pairs.map(([a, b]) => [dayStreakContinues(a, b), dayStreakAlive(a, b)]), runs: input.runs.map(days => {
  let s = { count: 0, lastDay: null };
  for (const d of days) { if (s.lastDay === d) continue; s.count = dayStreakContinues(s.lastDay, d) ? s.count + 1 : 1; s.lastDay = d; }
  return s.count; }) };
process.stdout.write(JSON.stringify(out));`;
  const input = JSON.stringify({ pairs: pairs.concat(named), runs: RUNS.map(r => r[0]) });
  const ZONES = ['America/Los_Angeles', 'UTC', 'Europe/London', 'Pacific/Auckland'];
  let cases = 0, passed = 0;
  for (const tz of ZONES) {
    const r = spawnSync(process.execPath, ['-e', runner], { input, encoding: 'utf8', timeout: 60000, env: { ...process.env, TZ: tz } });
    let out = null;
    try { out = JSON.parse(r.stdout); } catch { fail(`the helpers did not run in ${tz}: ${(r.stderr || '').trim().split('\n').slice(0, 3).join(' | ') || 'no output'}`); continue; }
    const shown = [];
    out.pairs.forEach(([c, al], i) => {
      const [a, b] = i < pairs.length ? pairs[i] : named[i - pairs.length];
      const ec = i < pairs.length ? expContinues(a, b) : NAMED[i - pairs.length][2];
      const ea = i < pairs.length ? expAlive(a, b) : NAMED[i - pairs.length][3];
      cases += 2;
      if (c === ec) passed++; else if (shown.length < 4) shown.push(`dayStreakContinues(${JSON.stringify(a)}, ${JSON.stringify(b)}) is ${c}, expected ${ec}`);
      if (al === ea) passed++; else if (shown.length < 4) shown.push(`dayStreakAlive(${JSON.stringify(a)}, ${JSON.stringify(b)}) is ${al}, expected ${ea}`);
    });
    out.runs.forEach((n, i) => { cases++; if (n === RUNS[i][1]) passed++; else if (shown.length < 4) shown.push(`a streak played on ${RUNS[i][0].join(', ')} counts ${n}, expected ${RUNS[i][1]}`); });
    for (const s of shown) fail(`${tz}: ${s}`);
  }
  if (passed !== cases) fail(`${cases - passed} of ${cases} date cases are wrong (first ones above)`);
  /* The table must stay this size: 9 Mondays x 77 pairs + 32 named, 2 answers each, + 7 runs, in 4 zones. */
  const PINNED = 4 * (2 * (9 * 77 + 32) + 7);
  if (cases !== PINNED) fail(`the date table ran ${cases} cases; it is pinned at ${PINNED} (never shrink it to get green)`);

  // 3. the callers use the helpers; their `today` is today; the arcade guard has its exact shape, in coach-hub.js only
  const all = files.map(([, t]) => t).join('\n');
  for (const [fn, helper] of WEEKEND_STREAK_CALLERS) {
    const b = jsFunctionBody(all, fn);
    if (!b) fail(`${fn} not found (a day-streak caller)`);
    else if (!new RegExp('\\b' + helper + '\\(').test(strip(b))) fail(`${fn} no longer decides its streak with ${helper}(): weekends would break it again`);
  }
  for (const [fn, re] of WEEKEND_STREAK_TODAY) { const b = jsFunctionBody(all, fn); if (b && !re.test(b)) fail(`${fn}: its "today" is no longer today's day string (expected ${re.source})`); }
  for (const [g, re] of Object.entries(ARCADE_GUARD_SHAPE)) {
    const where = files.filter(([, t]) => new RegExp('function\\s+' + g + '\\s*\\(').test(strip(t))).map(([p]) => p);
    if (where.length !== 1 || where[0] !== 'coach-hub.js') fail(`${g} must be defined once, in coach-hub.js (found in: ${where.join(', ') || 'nowhere'})`);
    const b = jsFunctionBody(all, g);
    if (b && !re.test(strip(b).replace(/[ \t]*\/\/.*$/gm, '').trim())) fail(`${g} no longer has its exact shape (the helper when it exists, else the old "yesterday" rule and nothing more)`);
  }

  // 4. the arcade callers run, with and without the helpers (an old page that loaded the new arcade parts), and Riff Roulette's chip
  let vmCases = 0;
  {
    const cut = (src, name) => { const body = jsFunctionBody(src, name); const i = src.search(new RegExp('function\\s+' + name + '\\s*\\(')); return body ? src.slice(i, src.indexOf(body, i) + body.length) : null; };
    const fnNames = ['dayStr', 'rrDayStr', 'arcadeStreakContinues', 'arcadeStreakAlive', 'awardArcadeXp', 'gamesMetaBarHtml', 'rrStreakAlive', 'rrSetDone', 'rrStreakChipText'];
    const srcs = fnNames.map(n => cut(all, n));
    const consts = /const ARCADE_XP_BASE = [^;]+;/.exec(all);
    if (srcs.some(x => !x) || !consts) fail('could not cut the arcade streak code out of the site (' + fnNames.filter((n, i) => !srcs[i]).join(', ') + (consts ? '' : ' ARCADE_XP_BASE') + ')');
    else {
      const run = (withHelpers, now, setup, expr) => {
        const NOW = now.getTime();
        const sb = { saved: 0, Math, JSON, String, Number, Promise };
        sb.Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
        vm.createContext(sb);
        const pre = `var currentUser = { uid: 'test-0' }; function isDevBypassUser(){ return false; } function isLookOnlyUser(){ return false; } function isGuestUser(){ return false; } function saveGames(){ saved++; }
          function t(k, p){ return k + (p && p.n != null ? ':' + p.n : ''); } function gcIco(){ return '<svg></svg>'; } var games = {};`;
        vm.runInContext(pre + '\n' + (withHelpers ? helperSrc.join('\n') : '') + '\n' + consts[0] + '\n' + srcs.join('\n') + '\n' + setup + '\nglobalThis.__out = (' + expr + ');', sb);
        return { out: sb.__out, saved: sb.saved };
      };
      const MON = new Date(2026, 10, 16, 10), FRI = '2026-11-13', SUN = '2026-11-15';
      const VM_CASES = [
        // [what, helpers?, now, setup, expression, expected]
        ['arcade XP after a Friday, old page', false, MON, `games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 5, lastDay: '${FRI}' } }; awardArcadeXp(false);`, '[games.meta.streak.count, saved]', [1, 1]],
        ['arcade XP after a Sunday, old page', false, MON, `games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 5, lastDay: '${SUN}' } }; awardArcadeXp(false);`, '[games.meta.streak.count, saved]', [6, 1]],
        ['arcade XP after a Friday', true, MON, `games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 5, lastDay: '${FRI}' } }; awardArcadeXp(false);`, '[games.meta.streak.count, saved]', [6, 1]],
        ['arcade bar after a Friday, old page', false, MON, `games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 5, lastDay: '${FRI}' } };`, "/games\\.meta\\.streak:5/.test(gamesMetaBarHtml())", false],
        ['arcade bar after a Friday', true, MON, `games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 5, lastDay: '${FRI}' } };`, "/games\\.meta\\.streak:5/.test(gamesMetaBarHtml())", true],
        ['Riff Roulette set after a Friday, old page', false, MON, `games.rr = { streak: 4, days: 9, lastDay: '${FRI}', best: 3 }; rrSetDone(2);`, '[games.rr.streak, saved]', [1, 1]],
        ['Riff Roulette set after a Friday', true, MON, `games.rr = { streak: 4, days: 9, lastDay: '${FRI}', best: 3 }; rrSetDone(2);`, '[games.rr.streak, saved]', [5, 1]],
        ['RR chip, first set today (Friday)', true, new Date(2026, 10, 13, 10), `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', 'games.rr.streakStartedToday'],
        ['RR chip, first set Friday, opened Saturday', true, new Date(2026, 10, 14, 10), `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', ''],
        ['RR chip, first set Friday, opened Sunday', true, new Date(2026, 10, 15, 10), `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', ''],
        ['RR chip, first set Friday, opened Monday', true, MON, `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', ''],
        ['RR chip, first set Friday, opened Tuesday', true, new Date(2026, 10, 17, 10), `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', ''],
        ['RR chip, 3 days to Friday, opened Monday', true, MON, `var g = { streak: 3, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', 'games.rr.streakDays:3'],
        ['RR chip, 1 day, old page, opened the next day', false, new Date(2026, 10, 13, 10), `var g = { streak: 1, lastDay: '2026-11-12' };`, 'rrStreakChipText(g)', ''],
        ['RR chip, 1 day, old page, today', false, new Date(2026, 10, 13, 10), `var g = { streak: 1, lastDay: '${FRI}' };`, 'rrStreakChipText(g)', 'games.rr.streakStartedToday'],
      ];
      for (const [what, h, now, setup, expr, want] of VM_CASES) {
        vmCases++;
        let got;
        try { got = run(h, now, setup, expr).out; } catch (e) { fail(`${what}: threw ${e.message}`); continue; }
        if (JSON.stringify(got) !== JSON.stringify(want)) fail(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
      }
    }
  }

  // 5. no "yesterday or reset" copy left (the arcade guard's fallback is the one allowed)
  const TODAY_FORM = /^(?:today\b|(?:rr)?dayStr\(\s*new Date\(\)\s*\)|null\b|undefined\b|''|"")/;
  const DAY_MS = /\b864e5\b|\b86_?400_?000\b|24\s*\*\s*60\s*\*\s*60\s*\*\s*1000|1000\s*\*\s*60\s*\*\s*60\s*\*\s*24/;
  for (const [p, t] of files) {
    const code = strip(t);
    const lines = code.split('\n');
    let allowFrom = -1, allowTo = -1;
    if (p === 'coach-hub.js') {
      const i = code.search(/function\s+arcadeStreakContinues\s*\(/), body = jsFunctionBody(code, 'arcadeStreakContinues');
      if (i >= 0 && body) { allowFrom = code.slice(0, i).split('\n').length - 1; allowTo = allowFrom + code.slice(i, code.indexOf(body, i) + body.length).split('\n').length - 1; }
    }
    lines.forEach((l, i) => {
      if (i >= allowFrom && i <= allowTo) return;
      const near = () => /lastDay|streak/i.test(lines.slice(Math.max(0, i - 6), i + 7).join('\n'));
      let m;
      const cmp = /\blastDay\s*[!=]==?\s*/g;
      while ((m = cmp.exec(l))) {
        if (!TODAY_FORM.test(l.slice(m.index + m[0].length))) { fail(`${p}:${i + 1}: a lastDay compared with something other than today's day string ("yesterday or reset"); use dayStreakContinues / dayStreakAlive (app/boot.js): ${l.trim().slice(0, 140)}`); break; }
      }
      const rev = /([\w.$]+(?:\([^()]*(?:\([^()]*\))?[^()]*\))?)\s*[!=]==?\s*[\w.$]*\blastDay\b/g;
      while ((m = rev.exec(l))) {
        if (!TODAY_FORM.test(m[1]) && !/lastDay$/.test(m[1])) { fail(`${p}:${i + 1}: a lastDay compared with something other than today's day string ("yesterday or reset"); use dayStreakContinues / dayStreakAlive (app/boot.js): ${l.trim().slice(0, 140)}`); break; }
      }
      if (/\.setDate\(\s*[\w.]+\.getDate\(\)\s*-\s*1\s*\)/.test(l) && near()) fail(`${p}:${i + 1}: a "yesterday" built next to a streak; use dayStreakContinues / dayStreakAlive (app/boot.js): ${l.trim().slice(0, 140)}`);
      if (DAY_MS.test(l) && near()) fail(`${p}:${i + 1}: a day's worth of milliseconds next to a streak or lastDay (a "yesterday" spelled another way); use dayStreakContinues / dayStreakAlive (app/boot.js): ${l.trim().slice(0, 140)}`);
    });
  }
  if (!bad) ok(`3 helpers defined once, in app/boot.js; ${passed} of ${cases} date cases hold in ${ZONES.length} time zones (9 Mondays x 7 last days x gaps 0-10, 32 named cases, 7 runs); ${WEEKEND_STREAK_CALLERS.length} of ${WEEKEND_STREAK_CALLERS.length} callers use the helpers, ${WEEKEND_STREAK_TODAY.length} of ${WEEKEND_STREAK_TODAY.length} with today's day; the arcade guard in its exact shape; ${vmCases} of ${vmCases} arcade runs with and without the helpers; 0 "yesterday or reset" copies in ${files.length} scripts (1 allowed: the guard's fallback)`);
}

function checkPracticeMinutes(i18nTable) {
  head('1cg. Practice minutes: the engine is run; the rules cap, no heartbeat, wiring and strings are pinned');
  let bad = 0;
  const fail = m => { err(m); TALLY.problems++; bad++; };
  const read = f => { try { return siteText(f, ROOT); } catch { return null; } };
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  // 1. run the engine
  /* The time limit is only a guard against a hung run: the check itself is pm-sim's own exit code (its 390 cases).
     It was 3 minutes. On 2026-11-13 the Mac was running many agents at once (load average about 30 on 8 cores),
     pm-sim took 3:40 and three pushes in a row were refused by the limit alone, with every case passing when the
     tool was run by itself. 10 minutes still stops a hang; nothing about what is checked changed. */
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'pm-sim.mjs'), '--quiet'], { encoding: 'utf8', timeout: 600000 });
  const lines = (r.stdout || '').trim().split('\n');
  const m = /pm-sim: (\d+) passed, (\d+) failed/.exec(lines[lines.length - 1] || '') || /pm-sim: (\d+) passed, (\d+) failed/.exec((r.stdout || ''));
  if (r.status !== 0 || !m) {
    fail('tools/pm-sim.mjs failed' + (r.error ? ': ' + r.error.message : ''));
    for (const l of lines.slice(-6)) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  if (+m[1] !== PM_SIM_PIN || +m[2] !== 0) fail(`pm-sim ran ${m[1]} assertions (${m[2]} failed); pinned at ${PM_SIM_PIN} — if you changed the simulation on purpose, re-pin PM_SIM_PIN (never lower it to hide a deleted scenario)`);

  // 2. config shape + the rules' cap
  const cfgSrc = read('practice-minutes-config.js'), rules = read('firestore.rules');
  let cfg = null;
  try { const sb = {}; vm.createContext(sb); vm.runInContext(cfgSrc + '\n;globalThis.__C = PRACTICE_MINUTES_CONFIG;', sb); cfg = sb.__C; } catch (e) { fail('practice-minutes-config.js does not run: ' + e.message); }
  if (cfg) {
    const num = (k, lo, hi) => { if (typeof cfg[k] !== 'number' || !isFinite(cfg[k]) || cfg[k] < lo || cfg[k] > hi) fail(`config.${k} must be a number from ${lo} to ${hi} (is ${JSON.stringify(cfg[k])})`); };
    if (typeof cfg.uiOn !== 'boolean') fail('config.uiOn must be true or false');
    /* 2026-11-15 (Jonathan: "remove the 20 minute a day limit. it should be actual minutes"): no daily limit. The goal's top is the
       console box's (600, the engine's MAX_WEEK_GOAL_MINUTES); a sound playing alone counts for soundAloneMinutes after the last input,
       longer than a song (a student plays along with a 3 to 6 minute track without touching the Chromebook); the day ceiling is 24 hours. */
    num('weeklyGoalMinutes', 1, 600); num('soundAloneMinutes', 7, 30);
    if (cfg.dayCeilingMinutes !== 1440) fail(`config.dayCeilingMinutes must be 1440 (24 hours: the rules' dayCeilingSeconds() guard, not a limit on practice); it is ${JSON.stringify(cfg.dayCeilingMinutes)}`);
    if ('dailyCapMinutes' in cfg) fail("practice-minutes-config.js has 'dailyCapMinutes': the 20-minute daily limit was removed 2026-11-15 (Jonathan: \"it should be actual minutes\")");
    if (/\bdailyCapMinutes\b/.test(strip(read('practice-minutes.js') || '').replace(/([;,{}()\]])[ \t]+\/\/.*$/gm, '$1'))) fail("practice-minutes.js reads 'dailyCapMinutes' again: there is no daily limit since 2026-11-15");
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    const monday = d => dateRe.test(d) && new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), 12).getDay() === 1;
    if (!Array.isArray(cfg.skipWeeks)) fail('config.skipWeeks must be a list of Monday dates');
    else {
      cfg.skipWeeks.forEach(d => { if (!monday(d)) fail(`config.skipWeeks entry ${JSON.stringify(d)} must be a Monday, 'YYYY-MM-DD'`); });
      if (new Set(cfg.skipWeeks).size !== cfg.skipWeeks.length) fail('config.skipWeeks has a repeated date');
    }
    /* Top 5 (2026-11-04): the minimum is a number of minutes from 0 to the weekly goal (a minimum above the goal would rank fewer students than the goal moment rewards). */
    if (typeof cfg.top5MinMinutes !== 'number' || !isFinite(cfg.top5MinMinutes) || cfg.top5MinMinutes < 0 || cfg.top5MinMinutes > cfg.weeklyGoalMinutes) fail(`config.top5MinMinutes must be a number from 0 to weeklyGoalMinutes (is ${JSON.stringify(cfg.top5MinMinutes)})`);
    if (cfg.semester2Start !== '' && !monday(cfg.semester2Start)) fail("config.semester2Start must be '' or a Monday, 'YYYY-MM-DD'");
    if (cfg.streakStartWeek && !/^\d{4}-W\d{2}$/.test(cfg.streakStartWeek)) fail("config.streakStartWeek must be '' or an ISO week like '2026-W48'");
    /* The goal is flat: these settings were removed on purpose and must not creep back into the config or the engine. */
    for (const k of ['meetingDays', 'defaultMeetingDays', 'noSchool', 'shortWeeks', 'semesters']) {
      if (k in cfg) fail(`practice-minutes-config.js has '${k}': the goal is flat, there are no meeting days, no-school dates or proration (work order 2026-11-01)`);
      if (new RegExp('\\b' + k + '\\b').test(strip(read('practice-minutes.js') || ''))) fail(`practice-minutes.js still reads '${k}'`);
    }
    if (/\b(calc\.meetings|normalMeetings|calc\.days)\b/.test(strip(read('practice-minutes.js') || ''))) fail('practice-minutes.js still has meeting-day maths (calc.meetings / normalMeetings / calc.days)');
    /* The heartbeat behind "N playing" was removed 2026-11-04 (nothing read it), with its pm:p:<uid> period cache. The engine
       reads PM_HOST.period() again since the Top 5 (2026-11-04, ranked by class period), so 'period' itself is no longer a
       heartbeat sign and left this list; the heartbeat words and the pm:p: cache stay banned. Comments are stripped, end-of-line
       ones too, so history notes may name it; the https:// URLs survive. */
    if ('liveMinCount' in cfg) fail("practice-minutes-config.js has 'liveMinCount': \"N playing\" and its heartbeat were removed 2026-11-04");
    const engCode = strip(read('practice-minutes.js') || '').replace(/([;,{}()\]])[ \t]+\/\/.*$/gm, '$1');
    const hbHit = /\b(?:heartbeats?|runAggregationQuery|pollLive|liveMinCount|pmSid|HEARTBEAT_MS)\b|pm:p:/i.exec(engCode);
    if (hbHit) fail(`practice-minutes.js has '${hbHit[0]}': the heartbeat writer and the "N playing" count query were removed 2026-11-04 and must not come back`);
    /* 2026-11-15: the rules' day ceiling (dayCeilingSeconds(), was dailyCapSeconds() = 1200) and the config's dayCeilingMinutes move together. */
    const cap = rules && /function dayCeilingSeconds\(\)\s*\{\s*return\s+(\d+);\s*\}/.exec(rules);
    if (!cap) fail('firestore.rules: dayCeilingSeconds() not found — the ceiling check cannot run (renamed? update this check with it)');
    else if (+cap[1] !== cfg.dayCeilingMinutes * 60) fail(`firestore.rules dayCeilingSeconds() is ${cap[1]} but practice-minutes-config.js dayCeilingMinutes × 60 is ${cfg.dayCeilingMinutes * 60}: the page trims to one and the database refuses above the other. Change both, and re-publish the rules`);
  }

  // 3. the rules blocks
  if (rules) {
    // The block's own brace is the last one on its match line (the path has {params} before it).
    /* The scan is over the rules with COMMENTS STRIPPED: a commented-out copy of a shipped block must not stand in for a loosened real one (2026-11-05 review). */
    const block = name => { const live = strip(rules); const i = live.indexOf(`match /${name}`); if (i < 0) return null; let d = 0, j = live.lastIndexOf('{', live.indexOf('\n', i)); for (let k = j; k < live.length; k++) { if (live[k] === '{') d++; else if (live[k] === '}') { d--; if (!d) return live.slice(i, k + 1); } } return null; };
    /* The heartbeats block and index were deleted from the repo 2026-11-05 (step 2 of the removal). Nothing writes or reads
       heartbeats, so both must stay GONE: a rule on a collection nothing uses would go unseen. */
    const hbMatches = (strip(rules).match(/match\s+\/heartbeats\b/g) || []).length;
    if (hbMatches) fail('firestore.rules: a heartbeats block is back — it was deleted 2026-11-05 (step 2 of the heartbeat removal) and nothing writes or reads heartbeats');
    /* Exactly one wrapper: a full-path match (`match /databases/{database}/documents/heartbeats/{id}`, or a `/{c}/{d}` catch-all) written
       directly in the service would slip past the two `match /…` patterns here and the wildcard pin below (2026-11-05 review). */
    const wrappers = strip(rules).match(/match\s+\/databases(?:\/(?:\{[^}]*\}|[^\s\/{]+))*/g) || [];
    if (wrappers.length !== 1 || wrappers[0].replace(/\s+/g, ' ').trim() !== 'match /databases/{database}/documents') fail('firestore.rules: there must be exactly one `match /databases/{database}/documents` wrapper (a full-path match skips the heartbeats and catch-all pins)');
    /* The index file is parsed, not grepped: a unicode escape, a broken file or a missing one must not pass. */
    try {
      const ix = JSON.parse(read('firestore.indexes.json') || '');
      if (!Array.isArray(ix.indexes) || !Array.isArray(ix.fieldOverrides)) fail('firestore.indexes.json must keep `indexes` and `fieldOverrides` as arrays');
      else if ([...ix.indexes, ...ix.fieldOverrides].some(x => x && x.collectionGroup === 'heartbeats')) fail('firestore.indexes.json: the heartbeats index is back — it was deleted 2026-11-05');
    } catch (e) { fail(`firestore.indexes.json is missing or not valid JSON: ${e.message}`); }
    /* No shipped page or script may name the collection: once the rules are published, a surviving writer or reader is refused with no
       error shown. Comments are stripped; the pattern wants a quote or slash right before the word, so the singular prose "heartbeat" in
       module-11.js / mood-chart.html does not match. practice-minutes.js has its own, wider ban above. */
    {
      const shipped = [...new Set([...readdirSync(ROOT).filter(f => /\.(js|html)$/.test(f)), ...(existsSync(join(ROOT, 'tabs')) ? readdirSync(join(ROOT, 'tabs')).filter(f => /\.(js|html)$/.test(f)).map(f => `tabs/${f}`) : []), ...siteParts('app.js', ROOT), ...siteParts('coach.js', ROOT), ...siteParts('teacher.js', ROOT)])];
      for (const f of shipped) {
        // A walk over shipped FILES: each is read as it is (after the cut, coach.js is one part, not the whole script).
        const code = ((() => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return null; } })() || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
        if (/['"`\/]heartbeats\b/.test(code)) fail(`${f} names a heartbeats collection: it was deleted from the rules 2026-11-05, so a read or write there is refused with no error shown`);
      }
    }
    const mins = block('minutes/{userId}/{document=**}'), days = block('minutes/{userId}/days/{day}'), weeks = block('minutes/{userId}/weeks/{week}');
    if (!mins || !days || !weeks) fail('firestore.rules: the three minutes/{userId} blocks (tree read, days, weeks) must all be present');
    else {
      /* The teacher reads minutes/{uid}/weeks/* (2026-11-06: the console's Practice minutes view) and, since 2026-11-13,
         minutes/{uid}/days/* (the Students view's "Back from an absence": which days a student saved work), and NOTHING ELSE
         under minutes/: the tree block keeps no isTeacher at all (it would reach the tag, the only link between a person and
         the boards). Each of the two keeps exactly two teacher lines, `allow read: if isTeacher();` and, since 2026-11-14
         (Jonathan: the console's "Delete this student's data…", teacher-remove.js), `allow delete: if isTeacher();` — never a
         teacher write, create or update, never a wider grant. The weeks block is pinned WHOLE (WEEKS_SHIPPED); the days block's
         teacher lines are pinned here. The tree block has no delete for anyone. */
      for (const [n, b] of [['tree', mins], ['days', days], ['weeks', weeks]]) {
        if (n === 'tree' && /isTeacher/.test(b)) fail(`minutes ${n} rule lets the teacher in — only minutes/{uid}/weeks and minutes/{uid}/days are teacher-readable (2026-11-06, 2026-11-13)`);
        if (n === 'days') {
          const tl = (b.match(/allow[^;]*isTeacher[^;]*;/g) || []).map(x => x.replace(/\s+/g, ' ').trim());
          if (tl.length !== 2 || tl[0] !== 'allow read: if isTeacher();' || tl[1] !== 'allow delete: if isTeacher();') fail(`minutes days rule: the teacher's TWO lines must be exactly "allow read: if isTeacher();" (2026-11-13) then "allow delete: if isTeacher();" (2026-11-14) — found ${JSON.stringify(tl)}`);
        }
        if (!/pmOwner\(userId\)/.test(b)) fail(`minutes ${n} rule is not owner-only (pmOwner(userId))`);
        /* The one delete allowed: the teacher's, in days and weeks (2026-11-14). Taken out, nothing may mention delete or write. */
        const bNoDel = n === 'tree' ? b : b.replace(/allow delete: if isTeacher\(\);/, '');
        if ((n !== 'tree' && bNoDel === b) || /\bdelete\b|allow\s+write/.test(bNoDel)) fail(`minutes ${n} rule allows a delete other than the teacher's one "allow delete: if isTeacher();", or a blanket write${n !== 'tree' && bNoDel === b ? ' (the teacher\'s delete line is missing: the console\'s Delete this student\'s data stops at practice minutes)' : ''}`);
      }
      if (!/hasOnly\(\['seconds'\]\)/.test(days) || !/<= dayCeilingSeconds\(\)/.test(days)) fail("minutes days rule must be { seconds } only and capped at dayCeilingSeconds()");
      if (!/hasOnly\(\['seconds', 'goalSeconds', 'hit'\]\)/.test(weeks) || !/hit is bool/.test(weeks)) fail("minutes weeks rule must be { seconds, goalSeconds, hit } only, hit a bool");
      const WEEKS_SHIPPED = "match /minutes/{userId}/weeks/{week} { allow read: if isTeacher(); allow delete: if isTeacher(); allow create, update: if pmOwner(userId) && week.matches('^[0-9]{4}-W[0-9]{2}$') && request.resource.data.keys().hasOnly(['seconds', 'goalSeconds', 'hit']) && request.resource.data.keys().hasAll(['seconds', 'goalSeconds', 'hit']) && request.resource.data.seconds is number && request.resource.data.seconds >= 0 && request.resource.data.seconds <= 7 * dayCeilingSeconds() && request.resource.data.goalSeconds is number && request.resource.data.goalSeconds >= 0 && request.resource.data.goalSeconds <= 86400 && request.resource.data.hit is bool; }";
      if (weeks.replace(/\s+/g, ' ').trim() !== WEEKS_SHIPPED) fail('firestore.rules: the minutes/{userId}/weeks block differs from the one shipped (teacher READ, 2026-11-06, and DELETE, 2026-11-14). If this is on purpose, change WEEKS_SHIPPED here with it and tell Jonathan to paste the rules again');
    }
    /* The class rank (2026-11-05): ONE number per student keyed by the private Top 5 tag, never the uid. The uid-keyed minutesBoard (2026-11-04) is GONE:
       its all-time seconds were nearly equal to this week's, so joining it to the tag board by value linked tags to uids (and the live quiz links
       uids to names). It must keep NO rules block at all (default deny), and since 2026-11-17 neither may rankBoard (below).
       Since 2026-11-13 no student sees a class rank (Jonathan: a student is compared with their own weeks instead) and the student's page neither
       writes nor reads rankBoard (pinned below, and run in pm-sim section 13). Since 2026-11-17 (Paste F) rankBoard has NO rules block either:
       like minutesBoard, it must keep none (default deny for every account, the teacher too; the old docs are unused). */
    const mbMatches = (strip(rules).match(/match\s+\/minutesBoard\b/g) || []).length;
    if (mbMatches !== 0) fail(`firestore.rules has ${mbMatches} match block(s) for /minutesBoard: it must have none (a uid-keyed board next to the tag boards can be joined to them by value; Jonathan's rule, 2026-11-05)`);
    if (/['"`.]minutesBoard\b|collection\('minutesBoard'\)/.test(strip(read('practice-minutes.js') || ''))) fail("practice-minutes.js still reads or writes 'minutesBoard' (the class rank moved to rankBoard/{tag})");
    /* The student's page names rankBoard nowhere (2026-11-13), and My progress has no rank tile or rank string: the tile, its four pm.tileRank*
       strings and its .pm-rank style left together. Comments are stripped, so the header may tell the history. */
    {
      const engNoComments = strip(read('practice-minutes.js') || '').replace(/([;,{}()\]])[ \t]+\/\/.*$/gm, '$1');
      if (/['"`.\/]rankBoard\b/.test(engNoComments)) fail("practice-minutes.js names 'rankBoard' again: since 2026-11-13 no student sees a class rank and the page neither writes nor reads that board (Jonathan: compare a student with their own weeks)");
      if (/pm\.tileRank|pm-rank\b|rankInfo|rankTile/.test(engNoComments)) fail('practice-minutes.js draws a class rank on My progress again (pm.tileRank / .pm-rank / rankTile): removed 2026-11-13, the own-weeks line (pm.ownWeeks) took its place');
      if (!/function ownWeeksHtml\(/.test(engNoComments) || !/\+ ownWeeksHtml\(w\.id\)/.test(engNoComments)) fail("practice-minutes.js: My progress must draw the own-weeks line (ownWeeksHtml(w.id) after the tiles) — this week against the student's own last and best week (2026-11-13)");
    }
    /* read and create/update: the rules' gate (rulesGate: isSchool() since the school-accounts paste 2 moved into firestore.rules, 2026-11-14). */
    const GATE = rulesGate(rules);
    const rbMatches = (strip(rules).match(/match\s+\/rankBoard\b/g) || []).length;
    if (rbMatches !== 0) fail(`firestore.rules has ${rbMatches} match block(s) for /rankBoard: it must have none (the class rank, unused since 2026-11-13, closed 2026-11-17 with Paste F; a block back is a rules change Jonathan must paste)`);
    /* The Top 5 board (2026-11-04, redesigned the same day: Jonathan wants NO per-period minutes tied to a name, readable by anyone): two blocks,
       pinned WHOLE like minutesBoard. The board's docs are keyed by a private random tag, never a uid; the tag lives only in the student's own
       owner-only doc minutes/{uid}/meta/board, and a write to the board must be to the doc whose id is the writer's own tag. A change to either
       block is a change Jonathan must re-paste. */
    const TAG_SHIPPED = "match /minutes/{userId}/meta/board { allow delete: if isTeacher(); allow create: if pmOwner(userId) && request.resource.data.keys().hasOnly(['id']) && request.resource.data.id is string && request.resource.data.id.matches('^[0-9a-f]{32}$'); }";
    /* read and create/update: the rules' gate (GATE above). */
    const WB_SHIPPED = "match /weekBoard/{tag} { allow read: if isSchool(); allow create, update: if isSchool() && tag == get(/databases/$(database)/documents/minutes/$(request.auth.uid)/meta/board).data.id && request.resource.data.keys().hasOnly(['week', 'period', 'seconds']) && request.resource.data.keys().hasAll(['week', 'period', 'seconds']) && request.resource.data.week is string && request.resource.data.week.matches('^[0-9]{4}-W[0-9]{2}$') && request.resource.data.period in ['4', '7', 'CAS'] && request.resource.data.seconds is number && request.resource.data.seconds >= 0 && request.resource.data.seconds <= 7 * dayCeilingSeconds(); }";
    /* The rest of the minutes tree is pinned too (2026-11-04 review): a tree block of `allow read, update: if pmOwner(userId)` would let a
       student change their own tag and skip the day cap; a second `match /minutes/{u}/meta/{doc}` or a catch-all `match /{path=**}/meta/{doc}`
       would overlap the tag block. Exactly four `match /minutes/` blocks (tree read, days, weeks, the tag), the tree block whole, and no match
       that starts with a wildcard (the rules header already says "do not add a catch-all"). */
    const TREE_SHIPPED = "match /minutes/{userId}/{document=**} { allow read: if pmOwner(userId); }";
    const treeBlock = block('minutes/{userId}/{document=**}');
    if (!treeBlock || treeBlock.replace(/\s+/g, ' ').trim() !== TREE_SHIPPED) fail('firestore.rules: the minutes/{userId}/{document=**} block must be exactly `allow read: if pmOwner(userId);` (read only, owner only) — a wider one lets a student change their tag or skip the day cap');
    const minutesMatches = (strip(rules).match(/match\s+\/minutes\//g) || []).length;
    if (minutesMatches !== 4) fail(`firestore.rules has ${minutesMatches} match blocks under /minutes/ (exactly 4: the tree read, days, weeks and the Top 5 tag); update this count and TAG_SHIPPED with any new one`);
    const wildcardFirst = (strip(rules).match(/match\s+\/\{[^}]*\}/g) || []);
    if (wildcardFirst.length) fail(`firestore.rules has a match that starts with a wildcard (${wildcardFirst[0]}): a catch-all overlaps every block above it`);
    const tagMatches = (strip(rules).match(/match\s+\/minutes\/\{userId\}\/meta\b/g) || []).length;
    const tagBlock = block('minutes/{userId}/meta/board');
    if (tagMatches !== 1 || !tagBlock) fail(`firestore.rules has ${tagMatches} match blocks for minutes/{userId}/meta (exactly one is allowed: the Top 5 name tag, create-only)`);
    else if (tagBlock.replace(/\s+/g, ' ').trim() !== TAG_SHIPPED) fail('firestore.rules: the minutes/{userId}/meta/board block differs from the one shipped. If this is on purpose, change TAG_SHIPPED here with it and tell Jonathan to paste the rules again');
    const wbMatches = (strip(rules).match(/match\s+\/weekBoard\b/g) || []).length;
    const wboard = block('weekBoard/{tag}');
    if (wbMatches !== 1 || !wboard) fail(`firestore.rules has ${wbMatches} match blocks for /weekBoard (exactly one is allowed; practice-minutes.js reads and writes it for the Top 5)`);
    else if (wboard.replace(/\s+/g, ' ').trim() !== WB_SHIPPED.split('isSchool()').join(GATE)) fail('firestore.rules: the weekBoard block differs from the one shipped. If this is on purpose, change WB_SHIPPED here with it and tell Jonathan to paste the rules again');
    /* Only for the change that INTRODUCES the blocks: while HEAD's rules do not
       have them yet, everything above them must be byte-for-byte HEAD's (the
       order was "new match blocks only"). Once they are committed this stands
       down, so later edits to older rules are judged on their own. */
    const git = spawnSync('git', ['show', 'HEAD:firestore.rules'], { cwd: ROOT, encoding: 'utf8' });
    if (git.status === 0 && git.stdout && !git.stdout.includes('PRACTICE MINUTES')) {
      const base = git.stdout.slice(0, git.stdout.lastIndexOf('  }\n}'));
      if (!rules.startsWith(base.trimEnd())) fail('firestore.rules: text above the practice-minutes blocks differs from HEAD — the order was NEW match blocks only (if an older rule was changed on purpose, that is a different change: say so)');
    }
  }

  // 4. wiring
  const idx = read('index.html') || '';
  /* "app.js" here is the whole app script, one file or its parts (tools/site-src.mjs): the LAST of its script
     tags must come before the practice-minutes pair. A page that loads none of the app's files fails too. */
  const appTags = siteParts('app.js', ROOT).map(f => idx.indexOf(`<script defer src="${f}">`));
  const a = appTags.every(i => i >= 0) ? Math.max(...appTags) : -1, b = idx.indexOf('<script defer src="practice-minutes-config.js">'), c = idx.indexOf('<script defer src="practice-minutes.js">');
  if (!(a >= 0 && b > a && c > b)) fail('index.html must load app.js (every part of it), then practice-minutes-config.js, then practice-minutes.js (the engine picks up window.PM_HOST from app.js and the config at load)');
  if (!/id="pm-progress"/.test(idx)) fail('index.html lost <div id="pm-progress"> (My progress panel host)');
  let tabs = 0;
  for (const f of readdirSync(join(ROOT, 'tabs')).filter(x => x.endsWith('.html'))) {
    const t = read('tabs/' + f), j = t.indexOf('<script src="journey.js">'), k = t.indexOf('<script src="../practice-minutes-config.js">'), e = t.indexOf('<script src="../practice-minutes.js">');
    tabs++;
    if (!(j >= 0 && k > j && e > k)) fail(`tabs/${f} must load journey.js, then ../practice-minutes-config.js, then ../practice-minutes.js (Song Journey playback is counted)`);
  }
  /* CRLF to LF first: a Windows checkout (core.autocrlf) writes app.js with CRLF, and the function-body patterns below end on a bare newline. */
  const app = strip((read('app.js') || '').replace(/\r\n/g, '\n')), jr = strip((read('tabs/journey.js') || '').replace(/\r\n/g, '\n')), eng = read('practice-minutes.js') || '';
  if (!/window\.PM_HOST\s*=\s*\{[\s\S]{0,400}?ui:\s*true/.test(app)) fail('app.js: window.PM_HOST (ui:true) is missing');
  if (!/window\.PM_HOST\s*=\s*\{[\s\S]{0,200}?ui:\s*false/.test(jr)) fail('tabs/journey.js: window.PM_HOST (ui:false) is missing — Song Journey playback would not count');
  /* The strip lives in the MAIN top bar (2026-11-03): a hidden <button> in index.html's header, filled by
     PM.syncHeader() wherever app.js paints #user-area. Since Look 1 (Jonathan, 2026-11-17: "show them in the
     activity's top bar") an open card's bar carries a copy too: the header, #pm-header with it, folds away whenever
     a card is open (body.ca-fold, 1cr), so the two never show together. The bar draws it exactly once, through
     PM.stripHtml() ('' when the display is off or nobody is signed in), first in .ca-bar-tools, and never calls
     PM.onCardOpen; refreshStrip() keeps it current. */
  const sync = /function caSyncTopbar\(\)\{[\s\S]*?\n\}\n/.exec(app);
  if (!sync) fail('app.js: caSyncTopbar() not found');
  else if ((sync[0].match(/stripHtml\(/g) || []).length !== 1 || /onCardOpen/.test(sync[0]) || !/<span class="ca-bar-tools">\$\{pmStrip\}\$\{tools\}<\/span>/.test(sync[0]))
    fail('app.js caSyncTopbar(): the open card\'s bar must draw the practice-minutes strip exactly once, through PM.stripHtml(), first in .ca-bar-tools ("<span class=\\"ca-bar-tools\\">${pmStrip}${tools}</span>"), and never call PM.onCardOpen');
  const hdrM = /<header class="header">[\s\S]*?<\/header>/.exec(idx);
  const hdrBtn = hdrM && /<button\b[^>]*\bid="pm-header"[^>]*>/.exec(hdrM[0]);
  if (!hdrBtn) fail('index.html: <button id="pm-header"> is missing from <header class="header"> (the practice-minutes strip)');
  else {
    if (!/\bclass="(?:[^"]*\s)?pm-strip(?:\s[^"]*)?"/.test(hdrBtn[0])) fail('index.html #pm-header must carry class pm-strip (refreshStrip() rewrites every .pm-strip)');
    if (!/\bhidden\b/.test(hdrBtn[0].replace(/"[^"]*"/g, '""'))) fail('index.html #pm-header must be hidden by default (PM.syncHeader() shows it for a signed-in student only)');
    if (!/\bonclick="toggleMyProgress\(\)"/.test(hdrBtn[0])) fail('index.html #pm-header must open My progress with onclick="toggleMyProgress()"');
    if (!/data-i18n-attr="title:pm\.openProgress"/.test(hdrBtn[0])) fail('index.html #pm-header needs its tooltip: data-i18n-attr="title:pm.openProgress"');
  }
  if (!/function toggleMyProgress\(\)\{/.test(app)) fail('app.js: toggleMyProgress() is missing (the header strip calls it)');
  /* Every place that paints #user-area must tell the strip. showApp (the signed-in app) shows it; the sign-in wall, signed out and the paused
     screen hide it (the teacher console goes through the first of them, and PM_HOST.user() is null there). */
  const paints = [...app.matchAll(/getElementById\('user-area'\)\.innerHTML\s*=[^\n]*\n([^\n]*\n)?/g)];
  if (paints.length !== 4) fail(`app.js paints #user-area in ${paints.length} places; 1cg expects 4 (sign-in, signed out, paused, showApp) — each must call PM.syncHeader(), then update this count`);
  const shows = paints.filter(m => /PM\.syncHeader\(true\)/.test(m[0])).length, hides = paints.filter(m => /PM\.syncHeader\(false\)/.test(m[0])).length;
  if (shows !== 1 || hides !== 3) fail(`app.js: after each #user-area paint PM.syncHeader() must follow — showApp true (1), the other three false (3); found ${shows} true, ${hides} false`);
  if (!/function showApp\(user\)\{[\s\S]*?PM\.syncHeader\(true\)/.test(app)) fail('app.js showApp(): PM.syncHeader(true) is missing');
  const tpaints = [...strip((read('teacher.js') || '').replace(/\r\n/g, '\n')).matchAll(/getElementById\('user-area'\)\.innerHTML\s*=[^\n]*\n([^\n]*\n)?/g)];
  if (tpaints.length !== 2 || tpaints.some(m => !/PM\.syncHeader\(false\)/.test(m[0]))) fail(`teacher.js paints #user-area in ${tpaints.length} places (expected 2); each must be followed by PM.syncHeader(false) — the console must never show the strip`);
  if (!/var HOST_STRIPS = \['pm-header', 'pm-games'\]/.test(eng) || !/function anchorStrip\(\)\{[\s\S]*?hostStrips\(\)[\s\S]*?elementFromPoint[\s\S]*?h\.contains\(hit\)\) return h;/.test(eng) || /page-topbar|ca-screen/.test(strip(eng))) fail('practice-minutes.js: the toast and recap must anchor to #pm-header or #pm-games, whichever is shown and not covered (not a practice card\'s bar)');
  if (/pm-live|pm-dot|pm\.playing/.test(strip(eng))) fail('practice-minutes.js: "N playing" (.pm-live / pm.playing) was dropped 2026-11-04 and must not come back in the strip');
  const gamesM = /<div class="games-screen(?: games-in-column)?" id="games-screen"[\s\S]*?<div class="games-stage">/.exec(idx);
  const gBtn = gamesM && /<button\b[^>]*\bid="pm-games"[^>]*>/.exec(gamesM[0]);
  if (!gBtn) fail('index.html: <button id="pm-games"> is missing from the Games screen\'s bar (the header strip is covered there)');
  else {
    if (!/\bclass="(?:[^"]*\s)?pm-strip(?:\s[^"]*)?"/.test(gBtn[0])) fail('index.html #pm-games must carry class pm-strip');
    if (!/\bhidden\b/.test(gBtn[0].replace(/"[^"]*"/g, '""'))) fail('index.html #pm-games must be hidden by default');
    if (!/\bonclick="toggleMyProgress\(\)"/.test(gBtn[0]) || !/data-i18n-attr="title:pm\.openProgress"/.test(gBtn[0])) fail('index.html #pm-games must open My progress (toggleMyProgress) and carry the tooltip title:pm.openProgress');
  }
  if (!/syncHeader:\s*syncHeader/.test(eng) || /onCardOpen/.test(strip(eng))) fail('practice-minutes.js: PM.syncHeader must be public and PM.onCardOpen gone');
  const mp = /function renderMyProgress\(\)\{[\s\S]*?\n\}\n/.exec(app);
  if (!mp || !/PM\.renderProgress\(document\.getElementById\('pm-progress'\)\)/.test(mp[0])) fail('app.js renderMyProgress(): PM.renderProgress(#pm-progress) is missing');
  /* Since 2026-11-03 all site work counts (no backing-track filter); the 2-minute window is pinned by pm-sim section 12. */
  if (!/HTMLMediaElement\.prototype\.play\s*=/.test(eng)) fail('practice-minutes.js: the play() observer is missing');
  if (/\.pause\(|\.play\(\)\.|\.loop\s*=|\.src\s*=|currentTime\s*=/.test(strip(eng).replace(/origPlay\.apply\(this, arguments\)/g, ''))) fail('practice-minutes.js must only WATCH playback (found a pause/play/loop/src/currentTime write)');

  // 5. strings
  if (!i18nTable) fail('i18n table did not load — pm.* strings not checked');
  else {
    const K = new Set(Object.keys(i18nTable).filter(k => k.startsWith('pm.')));
    const used = new Set(); let litCount = 0;
    for (const mm of strip(eng).matchAll(/'(pm\.[A-Za-z0-9.]+)'/g)) { litCount++; used.add(mm[1]); }
    /* A key the engine never names but index.html wires by data-i18n-attr (the header strip's tooltip) is used too. */
    for (const mm of idx.matchAll(/data-i18n-attr="([^"]*)"/g)) for (const pair of mm[1].split(';')) { const key = (pair.split(':')[1] || '').trim(); if (key.startsWith('pm.')) { litCount++; used.add(key); } }
    for (const u of used) if (!(K.has(u) || (K.has(u + '.one') && K.has(u + '.many')))) fail(`practice-minutes.js asks for i18n key '${u}' that i18n.js does not have (or has only one of .one/.many)`);
    for (const k of K) { const base = k.replace(/\.(one|many)$/, ''); if (!used.has(k) && !used.has(base)) fail(`i18n.js has '${k}' that practice-minutes.js never uses (dead string)`); }
    for (const k of K) { const e = i18nTable[k]; if (!e || !e.en || !e.es) fail(`i18n key '${k}' needs both en and es`); }
    if (!bad) console.log(`${C.dim}      ${K.size} pm.* strings, ${litCount} references, ${tabs} Journey pages${C.reset}`);
  }
  // 6. the teacher console's Practice minutes view (2026-11-06; teacher.js). Its maths is run in pm-sim section 17.
  /* Pinned defaults: the item sits right after Students in the console sidebar, the view opens sorted by This week, and it is wired into
     renderTeacherBody. Its read path is pinned too: it lists minutes/{uid}/weeks from the SERVER and touches nothing else but today's day record per student (teacherAbsDaysGet(s.uid, day, day), 2026-11-18) — no other days, no
     meta/board (the tag), no rankBoard/weekBoard, no collectionGroup (1cg forbids the wildcard-first rule it would need), and no write of
     any kind. firestore.rules lets the teacher read the weeks docs only (WEEKS_SHIPPED above). */
  {
    const tsrc = strip((read('teacher.js') || '').replace(/\r\n/g, '\n'));
    /* Since 2026-12-20 Practice minutes is no longer a sidebar row (the rail had to fit 1366x657): it is the second TAB of the Students page
       (TEACHER_STUDENT_TABS, teacher-core.js: Students, Practice minutes, Spot checks, Problem reports), and the Students rail row stays lit on it.
       The view itself, its name and its dispatch are unchanged. */
    const navM = /\nconst TEACHER_NAV=\[([\s\S]*?)\n\];/.exec(tsrc);
    const nav = navM ? navM[1] : '';
    const tabsM = /\nconst TEACHER_STUDENT_TABS=\[([^\n]*)\];/.exec(tsrc);
    const tabs = tabsM ? tabsM[1] : '';
    if (!tabsM || !/^\['students','Students'\],\['minutes','Practice minutes'\]/.test(tabs)) fail("teacher.js: the \"Practice minutes\" tab (TEACHER_STUDENT_TABS ['minutes','Practice minutes'], right after ['students','Students']) is missing");
    if (!navM || /\['minutes',/.test(nav)) fail('teacher.js: "Practice minutes" is a tab on the Students page, no longer a TEACHER_NAV sidebar row');
    if (!/\nlet teacherPmSort='week';/.test(tsrc)) fail("teacher.js: the Practice minutes view must open sorted by This week (let teacherPmSort='week';)");
    const bodyFn = /\nfunction renderTeacherBody\(\)\{[\s\S]*?\n\}\n/.exec(tsrc);
    if (!bodyFn || !/else if\(teacherView==='minutes'\) renderTeacherMinutes\(\);/.test(bodyFn[0])) fail('teacher.js renderTeacherBody(): the minutes view is not dispatched to renderTeacherMinutes()');
    /* The units tree under Class activities (2026-11-09). Its rows come from the Class activities list's own groups, so the two cannot
       disagree: "Built, not assigned" FIRST (Jonathan's call, it is the row he comes for), then every other group in the list's
       order with the count the list's heading shows, and no Built row when nothing is unassigned. The real function runs here on a
       fake model; the browser walk (tools/console-layout-smoke.mjs) checks the rest against the stub's board. It starts open. */
    {
      const rowsM = /\nfunction teacherSideTreeRows\(model\)\{[\s\S]*?\n\}\n/.exec(tsrc);
      if (!rowsM) fail('teacher.js: teacherSideTreeRows(model) is missing (the units tree under Class activities)');
      else {
        let rows = null;
        try { rows = vm.runInNewContext(rowsM[0] + '\nteacherSideTreeRows', {}, { timeout: 1000 }); } catch (e) { fail('teacher.js teacherSideTreeRows() does not run: ' + e.message); }
        if (typeof rows === 'function') {
          const grp = (key, label, n) => ({ key, label, ids: Array.from({ length: n }, (_, i) => key + i) });
          const flat = r => r.map(x => x.key + ':' + x.n).join(',');
          const full = rows({ groups: [grp('4', 'Unit 4 — Open Chords', 2), grp('3', 'Unit 3 — Power Chords', 1), grp('0', 'Unsorted', 1), grp('built', 'Built — not assigned yet', 3)] });
          if (flat(full) !== 'built:3,4:2,3:1,0:1') fail('teacher.js teacherSideTreeRows(): the rows must be Built first, then the list\'s groups in order, each with the list\'s count; got ' + flat(full));
          else if (full[0].label !== 'Built, not assigned' || full[1].label !== 'Unit 4 · Open Chords' || full[3].label !== 'Unsorted') fail('teacherSideTreeRows(): labels are ' + JSON.stringify(full.map(x => x.label)));
          const none = rows({ groups: [grp('4', 'Unit 4 — Open Chords', 2)] });
          if (flat(none) !== '4:2') fail('teacher.js teacherSideTreeRows(): with nothing unassigned there must be no Built row; got ' + flat(none));
        }
      }
      if (!/\nlet teacherSideTreeOpen=true;\ntry\{ teacherSideTreeOpen=localStorage\.getItem\('teacherSideTree'\)!=='0'; \}catch\(e\)\{\}/.test(tsrc)) fail('teacher.js: the units tree must start open: let teacherSideTreeOpen=true; then try{ … localStorage.getItem(\'teacherSideTree\')!==\'0\' }');
    }
    /* The WHOLE of teacher.js, not just the block (N3: a helper defined elsewhere could read days): exactly two collection('minutes')
       — the weeks read here and, since 2026-11-13, teacherAbsDaysGet's days read (the Students view's "Back from an absence") —
       no minutes/… path string, and no collection/doc call naming meta, rankBoard or weekBoard; 'days' only in that one read,
       which is pinned whole: a server read of the last days by document id, nothing written.
       2026-11-14 (teacher-remove.js, "Delete this student's data…"): ONE more, pinned whole and taken out before the counts:
       teacherRemoveDeleteBoardTag(), the delete of one student's private tag (minutes/{uid}/meta/board) by path. The teacher's
       account may delete it and still never read it (firestore.rules). The days and weeks that dialog deletes are found
       through the two reads above (their snapshots' refs), so nothing else names minutes/. */
    {
      const TAG_DELETE = "\nfunction teacherRemoveDeleteBoardTag(uid){\n  return db.collection('minutes').doc(uid).collection('meta').doc('board').delete();\n}\n";
      const tagN = tsrc.split(TAG_DELETE).length - 1;
      const tsrcM = tsrc.split(TAG_DELETE).join('\n');
      if (tagN !== 1 || /function teacherRemoveDeleteBoardTag\(/.test(tsrcM)) fail(`teacher.js: teacherRemoveDeleteBoardTag() (teacher-remove.js) must be exactly the pinned delete of minutes/{uid}/meta/board, once — found ${tagN} pinned cop${tagN === 1 ? 'y' : 'ies'}${/function teacherRemoveDeleteBoardTag\(/.test(tsrcM) ? ' and a changed one' : ''}`);
      const nMin = (tsrcM.match(/collection\(\s*['"`]minutes['"`]\s*\)/g) || []).length;
      const pathStr = tsrcM.match(/['"`]\/?minutes\//g) || [];
      const DAYS_READ = "\nfunction teacherAbsDaysGet(uid, from, today){\n  const id=firebase.firestore.FieldPath.documentId();\n  return db.collection('minutes').doc(uid).collection('days').where(id,'>=',from).where(id,'<=',today).get({source:'server'});\n}\n";
      const daysCalls = (tsrcM.match(/(?:collection|doc|collectionGroup)\(\s*['"`][^'"`]*\bdays\b/g) || []).length;
      if (!tsrc.includes(DAYS_READ) || daysCalls !== 1) fail(`teacher.js: the console's one read of minutes/{uid}/days must be teacherAbsDaysGet() exactly as pinned in 1cg (a server read by document id, never a write) — found ${daysCalls} days call(s)${tsrc.includes(DAYS_READ) ? '' : ', and teacherAbsDaysGet() differs from the pin'}`);
      const sub = tsrcM.match(/(?:collection|doc|collectionGroup)\(\s*['"`][^'"`]*\b(?:meta|rankBoard|weekBoard)\b/g) || [];
      /* collectionGroup anywhere in teacher.js (it would need a wildcard-first rule; the rules refuse it, so it would fail quietly),
         and a space before a collection/doc call's parenthesis (a spelling the patterns above would not see): both 0 (round-3 review). */
      if (/collectionGroup/.test(tsrc)) fail('teacher.js uses collectionGroup: the rules have no wildcard-first match (1cg) — read minutes/{uid}/weeks per student');
      if (/\.(?:collection|doc|collectionGroup)\s+\(/.test(tsrc)) fail('teacher.js writes a collection/doc call with a space before "(": write it as .collection(…) so 1cg can read the path');
      if (nMin !== 2 || pathStr.length || sub.length) fail(`teacher.js reads practice minutes outside minutes/{uid}/weeks and the days read: collection('minutes') ${nMin} time(s) (2 allowed)${pathStr.length ? ', a minutes/ path string' : ''}${sub.length ? ', ' + sub.join(' ; ') : ''}`);
    }
    const blk = /\nconst TEACHER_PM_CONCURRENCY=[\s\S]*?\nfunction teacherSetMinutesSort\(/.exec(tsrc);
    if (!blk) fail('teacher.js: the Practice minutes block (TEACHER_PM_CONCURRENCY … teacherSetMinutesSort) was not found');
    else {
      const b = blk[0];
      const reads = [...b.matchAll(/db\.collection\('([^']+)'\)((?:\.(?:doc|collection)\([^)]*\))*)\.get\(([^)]*)\)/g)];
      if (reads.length !== 1 || reads[0][1] !== 'minutes' || !/^\.doc\(s\.uid\)\.collection\('weeks'\)$/.test(reads[0][2]) || !/source\s*:\s*'server'/.test(reads[0][3])) fail(`teacher.js Practice minutes: it must make exactly one kind of read, db.collection('minutes').doc(s.uid).collection('weeks').get({source:'server'}) (found ${reads.length}: ${reads.map(x => x[0]).join(' ; ') || 'none'})`);
      /* A path written as a string or template literal (db.doc(`minutes/${uid}/days/…`), collection('…/meta')) counts too: one .get( in
         the whole block and no db.doc( (2026-11-06 review R1-4). */
      const named = (b.match(/['"`\/](?:days|meta|board|rankBoard|weekBoard|progress|config)\b/g) || []);
      if (named.length) fail(`teacher.js Practice minutes names ${named.join(', ')}: it reads minutes/{uid}/weeks only (never the tag or the boards)`);
      const gets = (b.match(/\.get\(/g) || []).length;
      /* Today (2026-11-18): the block's ONE other read is today's day record per student, through the pinned teacherAbsDaysGet with
         from = to = the read's date, exactly once. Any other days read from here (a range, another student, a second call) fails. */
      const todayReads = b.match(/teacherAbsDaysGet\([^)]*\)/g) || [];
      if (todayReads.length !== 1 || todayReads[0] !== 'teacherAbsDaysGet(s.uid, day, day)') fail(`teacher.js Practice minutes: its one days read must be teacherAbsDaysGet(s.uid, day, day), once — today's record only (found ${JSON.stringify(todayReads)})`);
      if (gets !== 1 || /\bdb\.doc\(/.test(b)) fail(`teacher.js Practice minutes: exactly one read call (.get( found ${gets} time(s)${/\bdb\.doc\(/.test(b) ? ', and a db.doc( path read' : ''}) — the weeks list per student`);
      /* Ranks and Top 5 count the WHOLE roster, never the rows the period filter shows (R1-5, N4): the compute call takes roster.filter(…),
         `roster` is teacherPmRoster() in both the reader and the view, and allStudentsRaw appears only inside teacherPmRoster(). */
      if (!/teacherPmCompute\(roster\.filter\(/.test(b)) fail('teacher.js renderTeacherMinutes(): teacherPmCompute must be given the whole roster (roster.filter(...)), not the filtered rows');
      const rosterDefs = (b.match(/\bconst roster=([^;]*);/g) || []);
      if (rosterDefs.length !== 2 || rosterDefs.some(d => d !== 'const roster=teacherPmRoster();')) fail(`teacher.js Practice minutes: teacherLoadMinutes() and renderTeacherMinutes() must each take const roster=teacherPmRoster(); (found ${JSON.stringify(rosterDefs)})`);
      if ((b.match(/\ballStudentsRaw\b/g) || []).length !== 1) fail('teacher.js Practice minutes: allStudentsRaw may be read only inside teacherPmRoster() (which leaves the teacher out)');
      /* The teacher's own account is never read or ranked (R1-5): run teacherPmRoster() with a teacher doc found by email and one by uid. */
      try {
        const fn = /\nfunction teacherPmIsTeacher\(s\)\{[\s\S]*?\n\}\n/.exec(b), rf = /\nfunction teacherPmRoster\(\)\{[^\n]*\n/.exec(b);
        if (!fn || !rf) throw new Error('teacherPmIsTeacher / teacherPmRoster not found');
        const sb = { allStudentsRaw: [{ uid: 'stu1', email: 's1@example.test' }, { uid: 'tByEmail', email: 'teacher@example.test' }, { uid: 'me', email: 'other@example.test' }, null, { uid: '' }], currentUser: { uid: 'me' }, TEACHER_EMAIL: 'teacher@example.test' };
        vm.createContext(sb);
        vm.runInContext(fn[0] + rf[0] + '\n;globalThis.__R = teacherPmRoster().map(s => s.uid);', sb);
        if (JSON.stringify(sb.__R) !== '["stu1"]') fail(`teacher.js teacherPmRoster() must leave out the teacher (by TEACHER_EMAIL and by the signed-in uid) and empty rows: got ${JSON.stringify(sb.__R)}`);
        /* The Top 5 period is the student page's (hostPeriod): exactly '4', '7' or 'CAS' as a string, else none (N4). */
        const pp = /\nconst TEACHER_PM_PERIODS=[^\n]*\n/.exec(b), pf = /\nfunction teacherPmPeriod\(s\)\{[^\n]*\n/.exec(b);
        if (!pp || !pf) throw new Error('TEACHER_PM_PERIODS / teacherPmPeriod not found');
        const sp = { teacherStudentPeriod: s => s.period };
        vm.createContext(sp);
        vm.runInContext(pp[0] + pf[0] + "\n;globalThis.__P = ['4', 4, '7', 'CAS', '', null, '04', ' 4', 'cas', 'constructor', 'toString', '__proto__', 'hasOwnProperty'].map(p => teacherPmPeriod({ period: p }));", sp);
        if (JSON.stringify(sp.__P) !== JSON.stringify(['4', '4', '7', 'CAS', '', '', '', '', '', '', '', '', ''])) fail(`teacher.js teacherPmPeriod() must give '4' / '7' / 'CAS' or '' like the student page's hostPeriod(): got ${JSON.stringify(sp.__P)}`);
      } catch (e) { fail('teacher.js teacherPmRoster() / teacherPmPeriod() did not run: ' + e.message); }
      if (/collectionGroup|\.set\(|\.update\(|\.delete\(|\.add\(|runTransaction|\.batch\(|onSnapshot|teacherWriteConfig/.test(b)) fail('teacher.js Practice minutes: read only — no set/update/delete/add/transaction/batch/listener/config write');
      if (/setInterval|setTimeout/.test(b)) fail('teacher.js Practice minutes: no timer — it reads when the view opens and on Refresh only');
    }
    /* THIS WEEK'S GOAL (2026-11-09; Jonathan: "the edit would be for the week only, then the next week would reset back to 60").
       The "This week's goal (minutes)" box is this view's ONE write, kept OUTSIDE the read-only block above so that block's pin stays
       absolute. What it writes (every value a whole number from 0 to 7 x the cap), what the box shows by default (blank = the flat
       goal, its number as the placeholder), the rollback, the week guard and the console-equals-student maths are RUN in pm-sim
       section 20 against the real functions (PM_SIM_PIN keeps that section from going quiet). Pinned here because a run cannot
       see them: where the writer sits, that it is the only code that names the field as a key, the wiring on both sides. */
    {
      const wfn = /\nasync function teacherSetPmWeekGoal\([\s\S]*?\n}\n/.exec(tsrc);
      if (!wfn) fail("teacher.js: teacherSetPmWeekGoal() is missing — the \"This week's goal\" box has no writer");
      else {
        const w = wfn[0], at = tsrc.indexOf(w), bEnd = blk ? tsrc.indexOf(blk[0]) + blk[0].length : -1;
        if (!blk || at < bEnd) fail("teacher.js: teacherSetPmWeekGoal() must sit AFTER the read-only Practice minutes block: it is the one write, and the block's 'read only' pin stays absolute");
        if ((w.match(/teacherWriteConfig\(/g) || []).length !== 1 || !/await teacherWriteConfig\(patch, \{\['pmWeekGoals\.'\+weekId\]: had\?prev:undefined\}\);/.test(w))
          fail("teacher.js teacherSetPmWeekGoal(): exactly one teacherWriteConfig(patch, {['pmWeekGoals.'+weekId]: had?prev:undefined}) — cell-checked on the one cell it writes (never strict, never a whole map, never a bare .set())");
        const patches = w.match(/\{pmWeekGoals:\{\[weekId\]:[^}]*\}\}/g) || [];
        if (patches.length !== 2 || !patches.some(p => /:fv\.delete\(\)\}\}$/.test(p)) || !patches.some(p => /:n\}\}$/.test(p)))
          fail('teacher.js teacherSetPmWeekGoal(): the patch must be { pmWeekGoals: { [weekId]: n } } or the same with fv.delete() — one key, one cell, nothing else (found ' + JSON.stringify(patches) + ')');
        if (/\.set\(|\.update\(|runTransaction|\.batch\(|collectionGroup/.test(w)) fail('teacher.js teacherSetPmWeekGoal(): writes only through teacherWriteConfig()');
        if (/pmWeekGoals\s*:/.test(tsrc.replace(w, ''))) fail('teacher.js: pmWeekGoals is named as a key outside teacherSetPmWeekGoal() — that function is the only writer of the field');
      }
      const hooks = [
        [/const pmGoal=e\.target\.closest\('\[data-pm-goal\]'\);\s*if\(pmGoal\)\{ if\(pmGoal\.isConnected\) teacherSetPmWeekGoal\(pmGoal\.dataset\.week, pmGoal\.value\); return; \}/, "the shell's 'change' handler must save the goal box, and only a box still on screen: if(pmGoal.isConnected) teacherSetPmWeekGoal(pmGoal.dataset.week, pmGoal.value)"],
        [/else if\(e\.key==='Escape'\)\{ e\.preventDefault\(\); pmGoalBox\.value=pmGoalBox\.defaultValue; pmGoalBox\.blur\(\); \}/, "the shell's 'keydown' handler must put the saved value back on Escape (pmGoalBox.value=pmGoalBox.defaultValue) before it blurs, so no change is saved"],
        [/function renderTeacherMinutes\(force\)\{[\s\S]*?if\(!force && typing && typeof typing\.matches==='function' && typing\.matches\('\[data-pm-goal\]'\) && typing\.value!==typing\.defaultValue\) return;/, 'renderTeacherMinutes(force): an unforced repaint must not paint away a half-typed goal (the focused box with unsaved text); only the goal box\'s own writer paints with force'],
        [/const pmGoalBox=e\.target\.closest\('\[data-pm-goal\]'\);\s*if\(pmGoalBox\)\{\s*if\(e\.key==='Enter'\)\{ e\.preventDefault\(\); pmGoalBox\.blur\(\); \}/, "the shell's 'keydown' handler must blur the goal box on Enter (that is what fires the save)"],
        [/\bflat=Math\.round\(c\.weeklyGoalMinutes\), own=calc\.weekGoalOf\(c, weekId\);/, 'teacherPmGoalBoxHtml(): the box\'s default number must come from the settings (flat = Math.round(c.weeklyGoalMinutes)), and the override from the engine (calc.weekGoalOf)'],
        [/placeholder="\$\{flat\}" value="\$\{own===null\?'':own\}" data-pm-goal data-week=/, 'teacherPmGoalBoxHtml(): blank = the normal goal — placeholder is the flat goal and the value is empty unless this week has an override'],
        [/const settingsRead=loadTeacherClassConfig\(\);[\s\S]*?try\{ await withTimeout\(settingsRead, TEACHER_PM_READ_MS\); \}catch\(e\)\{ err=err\|\|e; \}/, 'teacherLoadMinutes(): the class settings must be read with the weeks (once per open / Refresh) and awaited, with the weeks read\'s time limit, before the view draws'],
        [/const tc=teacherPmCfg\(\), nowWeek=PM\.calc\.weekIdOf\(nowYmd\);/, 'renderTeacherMinutes(): the box is for the current week, worked out with the engine\'s weekIdOf on the local date'],
        [/teacherPmCompute\(roster\.filter\([^\n]*\), teacherPmData\.weeks, tc, PM\.calc\.ymd\(atD\), PM\.calc\)/, 'renderTeacherMinutes(): the table must be worked out with tc (the settings plus this week\'s goals), through the engine, so the console and a student page share one set of numbers'],
        [/\nfunction teacherPmCfg\(\)\{\s*const base=PM\.cfg\(\);\s*return Object\.assign\(\{\}, base, \{weekGoals: PM\.calc\.cleanWeekGoals\(teacherClassConfig\.pmWeekGoals, base\)\}\);/, 'teacherPmCfg(): the goals must pass through PM.calc.cleanWeekGoals (the engine\'s own validation)'],
      ];
      for (const [re, msg] of hooks) if (!re.test(tsrc)) fail('teacher.js ' + msg);
      /* The student side: the main page hands the map over from its one read of the class settings, a Journey page makes its own single read, the engine offers the hand-in. */
      if ((app.match(/PM\.setWeekGoals\(/g) || []).length !== 1 || !/const d = doc\.data\(\)\|\|\{\};\s*try\{ if\(window\.PM && PM\.setWeekGoals\) PM\.setWeekGoals\(d\.pmWeekGoals\); \}catch\(e\)\{/.test(app))
        fail('app.js loadClassConfig(): right after const d = doc.data()||{}; it must hand the map to the engine, once, inside its own try/catch (a decoration must never abort the class config load, which also drives the activity gate): try{ if(window.PM && PM.setWeekGoals) PM.setWeekGoals(d.pmWeekGoals); }catch(e){ … }');
      if (!/function pmLoadWeekGoals\(db\)\{[\s\S]*?db\.collection\('config'\)\.doc\('class'\)\.get\(\)\.then\(function\(snap\)\{\s*if\(snap && snap\.exists && window\.PM && typeof PM\.setWeekGoals === 'function'\) PM\.setWeekGoals\(\(snap\.data\(\) \|\| \{\}\)\.pmWeekGoals\);/.test(jr) || (jr.match(/pmLoadWeekGoals\(fbDb\);/g) || []).length !== 1)
        fail("tabs/journey.js: pmLoadWeekGoals(db) must read config/class once and hand pmWeekGoals to PM.setWeekGoals, and be called once, with fbDb, when Firebase lands (one read per page load)");
      if (!/window\.PM = \{[\s\S]*?setWeekGoals: setWeekGoals,/.test(eng) || !/o\.weekGoals = liveWeekGoals;/.test(eng)) fail('practice-minutes.js: PM.setWeekGoals must be offered, and cfg() must carry only the handed-in map (o.weekGoals = liveWeekGoals), never one from the settings file');
    }
  }
  if (!bad) ok(`engine run: ${m[1]} simulation assertions pass (pinned; incl. the teacher console's Practice minutes maths and the This week's goal box); console view pinned (button after Students, This week default, weeks read plus today's day record per student, the view's block read-only, its one write — the goal box — a single cell-checked pmWeekGoals patch, blank = the flat goal); rules day ceiling = config day ceiling (${cfg ? cfg.dayCeilingMinutes * 60 : '?'} s), no daily limit; no heartbeat or "N playing" query in the engine or config, the heartbeats rules block and index gone; minutes rules owner-only, no delete; older rules untouched; hooks, script order and strings in place`);
}

export { checkWeekendStreaks, checkPracticeMinutes };
