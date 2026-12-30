/* tools/checks/activities-page.mjs — the In-Class Activities page: one-line directions, Today's activities, Keep in
   Today, Since your last visit.
   Sections: 1cs, 1cq, 1eo, 1ds.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { DRILL_SCREENS, ONE_LINE_2A, ONE_LINE_2C } from '../checks.mjs';
import { ROOT, C, ok, err, head, TALLY, cssRuleMap, stripJsComments, jsFunctionBody } from './lib.mjs';
import { unescapeJs } from './wording.mjs';
/* 1cs. ONE SHORT LINE PER DIRECTION IN AN IN-CLASS ACTIVITY (Jonathan,
   2026-11-10: "students don't read them anyway"). Every step text, intro,
   practice-card check, bass direction and recording-version intro (2A), and
   every drill's direction line before Start and each practice card's own
   directions line (2C, i18n.js), is ONE rendered
   line at 1366x657 in the folded view, in English and Spanish. That was
   measured in a real browser when the rule shipped; this keeps it: each is at
   most CAP_2A / CAP_2C characters (the longest string that measured one line,
   rounded down to a multiple of 5), carries no list, no line break and no
   "You've got it when:" / "Lo tienes cuando:" label, and the drills' second
   paragraphs (nc/ncp descAnswer, howCoach, howTap, howCoachAnswer; pwn
   howAnswer, howScored) stay gone. Exit checks (kind: 'check', ca-14, ca-15)
   are frozen and not read. Modules keep their lists (CLAUDE.md). Pinned
   counts, so a field that stops being read fails. */
const CAP_2A = 105, CAP_2C = 110;
/* A practice card's own direction line, card.directions / directions_es (Jonathan, 2026-11-27: the finish line and how it
   should sound), is the .pc-dir line, so it takes the card lines' cap (CAP_2C) and is one sentence. CARD_DIRECTIONS pins
   how many are read: 2026-11-27, 40, the 20 class cards (EN + ES). */
const CARD_DIRECTIONS = 70;   // 2026-12-16: +2, ca-94's directions (EN + ES). 2026-12-14: +2, ca-93's directions (EN + ES). 2026-12-13: -6, ca-38, ca-44 and ca-45 retired (their directions live on as ca-29, ca-30 and ca-33's Lyrics view directions, EN + ES). 2026-12-12: +2, ca-90's directions (EN + ES). 2026-12-10: +2, ca-89's directions (EN + ES). 2026-12-08: +2, ca-88's directions (EN + ES). 2026-12-03: +2, ca-79's directions (EN + ES). 2026-12-03: +2, ca-78's directions (EN + ES). 2026-12-03: +2, ca-77's directions (EN + ES). 2026-12-03: +2, ca-76's directions (EN + ES). 2026-11-30: +2, ca-58's directions (EN + ES)
// Each drill's line before Start, and a practice card's own directions line (.pc-dir; Jonathan, 2026-11-10: shorten those too).
const DRILL_DIRECTION_KEYS = ['drill.intro', 'deck.introOne', 'deck.introTwo', 'nc.intro', 'nc.introCoach', 'nc.introAnswer', 'ncp.intro', 'ncp.introCoach',
  'ncp.introAnswer', 'chc.introFollow', 'chc.introCall', 'pwn.introName', 'pwn.introFret', 'pwn.introBoth', 'echo.intro', 'spot.introNotes', 'spot.introChords',
  'ca.cardDirections', 'ca.cardChordDirections', 'ca.cardStrumDirections', 'ca.cardChordMixedDirections', 'ca.sheetDirections', 'ca.fadeDirections'];
const DRILL_DIRECTIONS_GONE = ['nc.descAnswer', 'nc.howCoachAnswer', 'nc.howCoach', 'nc.howTap', 'ncp.descAnswer', 'ncp.howCoachAnswer',
  'ncp.howCoach', 'ncp.howTap', 'pwn.howAnswer', 'pwn.howScored'];
function checkOneLineDirections(ctx, i18nTable) {
  head('1cs. In-Class Activity directions are one short line (EN + ES)');
  let bad = 0, n2a = 0, n2c = 0, nDir = 0, longest = 0;
  const flag = m => { err('1cs: ' + m); TALLY.problems++; bad++; };
  if (!ctx || !i18nTable) { flag('cannot run — the 0b render context or the i18n table is unavailable'); return; }
  const gotItRe = vm.runInContext('typeof GOT_IT_RE !== "undefined" ? GOT_IT_RE : null', ctx);
  if (!gotItRe) { flag('GOT_IT_RE not found in app.js'); return; }
  const one = (where, v, cap) => {
    if (typeof v !== 'string') return;
    if (v.length > cap) flag(`${where} is ${v.length} characters, over the ${cap} that still fits one line at 1366x657 — say it in one short sentence: "${v}"`);
    if (/<\/?(?:ol|ul|li|br|p|div)\b/i.test(v) || /\n/.test(v)) flag(`${where} has a list or a line break — one line only`);
    if (gotItRe.test(v)) flag(`${where} has a "You've got it when:" / "Lo tienes cuando:" label — the finish line goes in the one sentence`);
    longest = Math.max(longest, v.length);
  };
  const acts = vm.runInContext('typeof CLASS_ACTIVITIES !== "undefined" ? CLASS_ACTIVITIES : []', ctx) || [];
  for (const a of acts) {
    if (!a || a.kind === 'check') continue;
    const both = (where, o, f) => { for (const k of [f, f + '_es']) if (typeof o[k] === 'string') { n2a++; one(`${a.id}${where}.${k}`, o[k], CAP_2A); } };
    for (const f of ['intro', 'intro_power', 'bassDirections']) both('', a, f);
    (a.steps || []).forEach((st, si) => { both(`.steps[${si}]`, st, 'text'); both(`.steps[${si}]`, st, 'text_power'); });
    ((a.card || {}).checks || []).forEach((c, ci) => { both(`.card.checks[${ci}]`, c, 'text'); both(`.card.checks[${ci}]`, c, 'text_power'); });
    for (const k of ['directions', 'directions_es']) {
      const v = (a.card || {})[k];
      if (typeof v !== 'string') continue;
      nDir++;
      one(`${a.id}.card.${k}`, v, CAP_2C);
      if (/[.!?;:]\s+\S/.test(v) || !/^[A-ZÁÉÍÓÚ][a-záéíóúñ]+ /.test(v) || !/\.$/.test(v)) flag(`${a.id}.card.${k} must be ONE sentence, verb first, ending in a period: "${v}"`);
    }
    for (const [k, rv] of Object.entries(a.recordingVersions || {})) {
      both(`.recordingVersions.${k}`, rv, 'intro'); both(`.recordingVersions.${k}`, rv, 'intro_power');
      ((rv.card || {}).checks || []).forEach((c, ci) => both(`.recordingVersions.${k}.card.checks[${ci}]`, c, 'text'));
    }
    // A paths activity's chooser (ca-46): each path's one-line blurb.
    (a.paths || []).forEach((pa, pi) => both(`.paths[${pi}]`, pa, 'blurb'));
  }
  for (const key of DRILL_DIRECTION_KEYS) {
    const e = i18nTable[key];
    if (!e) { flag(`i18n.js has no ${key} — a drill's direction line (update DRILL_DIRECTION_KEYS with a rename)`); continue; }
    for (const lang of ['en', 'es']) { n2c++; one(`i18n.js ${key}.${lang}`, e[lang], CAP_2C); }
  }
  for (const key of DRILL_DIRECTIONS_GONE) if (i18nTable[key]) flag(`i18n.js has ${key} again — a drill shows one line of directions before Start, not a second paragraph`);
  const app = siteSource('app.js', ROOT);
  for (const key of DRILL_DIRECTIONS_GONE) {
    const short = key.split('.')[1];
    if (new RegExp(`['"]${key.replace('.', '\\.')}['"]|ncK\\([^)]*['"]${short}['"]`).test(app)) flag(`app.js reads ${key} again`);
  }
  /* The drill screens before Start, rendered for real: every drill in the activities (EN + ES), and Note Call in every
     state (Show answer on/off x mic on/off) and Name the power chord with Show answer on/off. Each shows exactly ONE
     direction line (.sdr-intro), no second paragraph (.nc-how) and no raw i18n key. */
  let screens = 0;
  const saveLang2 = vm.runInContext('getLang()', ctx);
  try {
    const dispatch = vm.runInContext('typeof renderShuffleDrill === "function" ? renderShuffleDrill : null', ctx);
    const ncSetup = vm.runInContext('typeof ncSetupHtml === "function" ? ncSetupHtml : null', ctx);
    const pwnSetup = vm.runInContext('typeof pwnSetupHtml === "function" ? pwnSetupHtml : null', ctx);
    if (!dispatch || !ncSetup || !pwnSetup) flag('renderShuffleDrill / ncSetupHtml / pwnSetupHtml not found in app.js — update 1cs with a rename');
    else for (const lang of ['en', 'es']) {
      vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
      const screen = (where, html, want) => {
        screens++;
        html = String(html);
        const intros = (html.match(/class="sdr-intro"/g) || []).length;
        if (intros !== 1) flag(`${where} (${lang}): the screen before Start shows ${intros} direction lines (.sdr-intro), want exactly 1`);
        if (/nc-how/.test(html)) flag(`${where} (${lang}): a second paragraph of directions (.nc-how) is back`);
        // The line itself: one short line (cap, no tags), and the one this state calls for.
        const intro = (/<div class="sdr-intro">([\s\S]*?)<\/div>/.exec(html) || [])[1];
        if (intro !== undefined) {
          one(`${where} (${lang}) .sdr-intro`, unescapeJs(intro.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')), CAP_2C);
          if (want !== undefined && intro.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&') !== want) flag(`${where} (${lang}): the line before Start reads "${intro}", want "${want}"`);
        }
        /* Any OTHER sentence before Start is a second paragraph, whatever its class: take out the buttons, the
           direction line, the pass line (.sdr-best), the level line (.nc-desc), a message (.nc-msg) and the head,
           and no sentence may be left. */
        const rest = html.replace(/<button\b[\s\S]*?<\/button>/g, ' ')
          .replace(/<div class="(?:sdr-intro|sdr-best|nc-desc|sdr-head)[^"]*"[^>]*>[\s\S]*?<\/div>/g, ' ')
          .replace(/<div class="coach-note nc-msg">[\s\S]*?<\/div>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (/[A-Za-zÁÉÍÓÚáéíóúñ]{2,}[^.]{8,}\.(\s|$)/.test(rest)) flag(`${where} (${lang}): a second sentence of directions before Start: "${rest.slice(0, 120)}"`);
        const raw = /<div class="sdr-intro">((?:nc|ncp|pwn|chc|deck|drill|ear|echo|spot)\.[A-Za-z]+)<\/div>/.exec(html);
        if (raw) flag(`${where} (${lang}): the direction line shows the raw key ${raw[1]}`);
      };
      for (const a of acts) {
        if (!a || a.kind === 'check') continue;
        (a.steps || []).forEach((st, si) => {
          if (!st.drill) return;
          const key = `1cs-${a.id}-${si}`;
          screen(`${a.id} step ${si + 1} (${st.drill.type})`, dispatch(st.drill, key, null));
          if (st.drill.type === 'notecall') {
            const nc = vm.runInContext('noteCalls', ctx)[key];
            const tt = vm.runInContext('t', ctx), pfx = nc.cfg.power ? 'ncp.' : 'nc.';
            for (const answer of [true, false]) for (const coach of [true, false]) {
              nc.answer = answer; nc.coach = coach;
              // Show answer on: the play-along line; off: the tap line, or with the mic on the mic line (no tap asked for).
              screen(`${a.id} step ${si + 1} (notecall, Show answer ${answer ? 'on' : 'off'}, mic ${coach ? 'on' : 'off'})`, ncSetup(key),
                tt(pfx + (answer ? 'introAnswer' : coach ? 'introCoach' : 'intro')));
            }
            if (tt(pfx + 'intro') === tt(pfx + 'introCoach')) flag(`${pfx}intro and ${pfx}introCoach say the same thing (${lang}) — the mic-on line must not ask for a tap`);
            vm.runInContext(`delete noteCalls[${JSON.stringify(key)}]`, ctx);
          }
          if (st.drill.type === 'pcname') {
            const pw = vm.runInContext('powerNames', ctx)[key];
            for (const answer of [true, false]) { pw.answer = answer; screen(`${a.id} step ${si + 1} (pcname, Show answer ${answer ? 'on' : 'off'})`, pwnSetup(key)); }
            vm.runInContext(`delete powerNames[${JSON.stringify(key)}]`, ctx);
          }
        });
      }
    }
  } catch (e) { flag('rendering the drill screens threw: ' + e.message); }
  finally { vm.runInContext(`setLang(${JSON.stringify(saveLang2)})`, ctx); }
  if (screens !== DRILL_SCREENS) flag(`rendered ${screens} drill screens before Start (EN + ES), pinned ${DRILL_SCREENS} — a drill was added or removed, or a branch stopped rendering; update the pin on purpose`);
  if (n2a !== ONE_LINE_2A) flag(`read ${n2a} activity direction strings (EN + ES), pinned ${ONE_LINE_2A} — a field stopped being read or a string was added; update the pin on purpose`);
  if (n2c !== ONE_LINE_2C) flag(`read ${n2c} drill direction strings (EN + ES), pinned ${ONE_LINE_2C}`);
  if (nDir !== CARD_DIRECTIONS) flag(`read ${nDir} card.directions strings (EN + ES), pinned ${CARD_DIRECTIONS} — a card gained or lost its own direction line; update the pin on purpose`);
  if (!bad) ok(`1cs: ${n2a} activity direction strings (cap ${CAP_2A}), ${nDir} card.directions lines and ${n2c} drill and card direction lines (cap ${CAP_2C}), EN + ES: one short line each, no list, no got-it label; ${screens} drill screens rendered before Start show one direction line each, no second paragraph`);
}

/* 1cq. TODAY'S ACTIVITIES = TODAY'S AND YESTERDAY'S CARDS (Jonathan,
   2026-11-09, evening: "everything with a date either for the current day or
   dated the day before; everything else is unfinished work"; "the day
   before" is the CALENDAR day, so on a Monday Friday's cards are
   Unfinished). renderClassActivities() puts in Today EVERY visible card
   released today or yesterday (caTodayWindow), no cap: the PENDING ones
   first (required before optional and cleared, 2026-11-14; then today
   before yesterday; today's lowest board position first, older days' highest
   first, 2026-11-17), then the FINISHED ones as the Completed
   fold's ✓ row (today before yesterday, same order), not
   repeated in Completed or counted. The heading is dated today; a card from
   yesterday wears its own .ca-chip. No card of either day → no heading.
   The hero (caStartHereId) is the newest required pending card anywhere,
   else the newest optional one, never a card cleared for the student, null
   when nothing but cleared cards is pending (2026-11-12): it
   decides the "next up" toast and the resume card. Only visible cards count
   (a future date, Hidden, or another student's card never draws). The folds
   keep their old board order, except that within each module the required
   cards come above the optional ones, and the FIRST pending card on the page
   is always the hero: when an optional card would sit above it, the hero is
   drawn first in Today with its date chip (Jonathan, 2026-11-14: "fix it so
   the optional cards are below"). A deep link to a finished Today card does not
   open the Completed fold. caTodayWindow is run across a month end, a year
   end and the March daylight-saving change.
   Run through the REAL renderClassActivities() / caToggleComplete() /
   caFocusActivity() / renderResumeCard() in the 0b render context, with
   stubbed board / dates / completions / today (caTodayStr), EN and ES. Every
   scenario restores the context's state afterwards. Pinned: 20 page renders
   per language. */
function checkTodayByDate(ctx) {
  head('1cq. Today\'s activities: every card dated today or yesterday (pending first, then finished), everything else in the folds by board order');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1cq cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  const J = JSON.stringify;
  const EXPECT_RENDERS = 32;
  let renders = 0, asserts = 0;
  const STATE = ['activityDates', 'classActivities', 'activityBoard', 'activityBoardOn', 'optionalActivityIds', 'hiddenActivityIds', 'keepTodayActivityIds',
    'retiredActivityIds', 'activityForMe', 'activityPins', 'activityClears', 'caSinceRead', 'caOpenId', 'caSwap', 'studentPeriod', 'periodOverride', 'currentUser',
    'songLibraryIds', 'classSongIds', 'caTodoOpen', 'caFinishedOpen', '_resumeCardClosed', 'caTodayStr',
    // Functions stubbed for the toast, resume-card and deep-link runs (no saving, no scrolling, no sticky bar: the 0b DOM stub has none).
    'onClassActivityChange', 'stopCardAudio', 'scrollPaneTop', 'gateToast', 'caScrollToActivity', 'caSyncTopbar'];
  let saved;
  try { saved = run('[' + STATE.join(',') + ']'); } catch (e) { flag('1cq cannot read the In-Class Activities state it stubs: ' + e.message); return; }
  const origGet = ctx.document.getElementById;
  // The page body and the resume card: stub elements (the 0b stub's own shape), kept across renders.
  const body = origGet('class-activities-body');
  const resume = origGet('resume-card');
  /* The real ids, so the cards are real cards: ordinary activities (no
     check, library song, teacher-only song or data-optional card), and one
     exit check. */
  const pool = run(`(window.CLASS_ACTIVITIES || []).filter(a => a && a.kind !== 'check' && a.optional !== true && !a.teacherOnly && !caIsLibraryCard(a, {})).map(a => a.id)`);
  const chk = run(`((window.CLASS_ACTIVITIES || []).find(a => a && a.kind === 'check') || {}).id || null`);
  if (pool.length < 7 || !chk) { flag(`1cq needs 7 ordinary activities and an exit check to stub a board, found ${pool.length} and ${chk ? 1 : 0}`); return; }
  const mods = run('MODULE_MANIFEST.map(m => m.num)');
  const MA = mods[3], MB = mods[4];   // two real modules; MB is the newer one
  // TODAY is a Monday: yesterday (d8) is the Sunday, d7 the Friday before.
  const D = { d9: '2025-11-10', d8: '2025-11-09', d7: '2025-11-07', d5: '2025-11-06', d2: '2025-11-03', d29: '2025-10-30', future: '2099-01-05' };
  const TODAY = D.d9;
  const LABEL = { en: { [D.d9]: 'Mon, 11/10', [D.d8]: 'Sun, 11/9' },
                  es: { [D.d9]: 'lun, 10/11', [D.d8]: 'dom, 9/11' } };
  const toasts = [];
  /* Set the page up. `cards`: [id, module, date, done, optional, extra] in
     board order (pos = index); extra: 'hidden' (Hidden in the console),
     'other' (given to other students only), 'keep' (the console's "Keep in
     Today's activities" tick, 2026-11-16), or two of them joined by '+'. */
  const setUp = (cards, lang) => {
    const board = {}, dates = {}, done = {}, opt = {}, hidden = {}, forMe = {}, keep = {};
    cards.forEach(([id, mod, date, isDone, isOpt, extra], pos) => {
      const ex = String(extra || '').split('+');
      board[id] = { module: mod, pos };
      if (date) dates[id] = date;
      if (isDone) done[id] = true;
      if (isOpt) opt[id] = true;
      if (ex.includes('hidden')) hidden[id] = true;
      if (ex.includes('other')) forMe[id] = false;
      if (ex.includes('keep')) keep[id] = true;
    });
    ctx.__s = { board, dates, done, opt, hidden, forMe, keep, toasts, today: TODAY };
    run(`activityBoard = __s.board; activityBoardOn = true; activityDates = __s.dates; classActivities = __s.done; optionalActivityIds = __s.opt;
      hiddenActivityIds = __s.hidden; keepTodayActivityIds = __s.keep; retiredActivityIds = {}; activityForMe = __s.forMe; activityPins = []; activityClears = {}; caOpenId = null; caSwap = null;
      studentPeriod = '4'; periodOverride = ''; currentUser = null; songLibraryIds = {}; classSongIds = {}; caTodoOpen = true; caFinishedOpen = false;
      _resumeCardClosed = false; caTodayStr = () => __s.today;
      onClassActivityChange = (id, d) => { if (d) classActivities[id] = true; else delete classActivities[id]; };
      stopCardAudio = () => {}; scrollPaneTop = () => {}; caScrollToActivity = () => {}; caSyncTopbar = () => {};
      gateToast = m => { __s.toasts.push(m); };
      setLang(${J(lang)});`);
  };
  // Run `code` (a renderClassActivities() caller) and split the page into its three groups.
  const page = code => {
    body.innerHTML = ''; resume.innerHTML = ''; resume.hidden = 'unset';
    ctx.document.getElementById = id => id === 'class-activities-body' ? body : id === 'resume-card' ? resume : origGet(id);
    try { run(code); }
    finally { ctx.document.getElementById = origGet; }
    const html = String(body.innerHTML);
    const todoAt = html.indexOf('<details class="ca-todo-group"'), finAt = html.indexOf('<details class="ca-finished-group"');
    const headAt = html.indexOf('<div class="ca-today-head');
    const cut = (from, ...ends) => { if (from < 0) return ''; const e = ends.filter(x => x > from); return html.slice(from, e.length ? Math.min(...e) : html.length); };
    const today = cut(headAt, todoAt, finAt);
    const todo = cut(todoAt, finAt), fin = cut(finAt);
    const ids = seg => [...seg.matchAll(/<details class="ca-card[^"]*"[^>]*data-id="([^"]+)"/g)].map(m => m[1]);
    // Each card's <summary>: its chip, its ✓, its dots.
    const summaries = seg => Object.fromEntries([...seg.matchAll(/<details class="(ca-card[^"]*)"[^>]*data-id="([^"]+)"[^>]*>([\s\S]*?)<\/summary>/g)]
      .map(m => [m[2], { cls: m[1], chip: (/<span class="ca-chip">([^<]*)<\/span>/.exec(m[3]) || [])[1] || null,
        tick: /class="ca-done-mark"/.test(m[3]), dots: /class="ca-hero-dots"/.test(m[3]), hero: /ca-card--hero/.test(m[1]) }]));
    const headM = /<div class="ca-today-head" role="heading" aria-level="3"><span class="ca-today-label" data-i18n="([^"]+)">[^<]*<\/span>(?:<span class="ca-today-date">([^<]*)<\/span>)?<\/div>/.exec(today);
    const count = seg => { const m = /<summary class="ca-(?:todo|finished)-summary">[^<]*?\((\d+)\)/.exec(seg); return m ? Number(m[1]) : null; };
    return { html, today: ids(today), todo: ids(todo), fin: ids(fin), all: ids(html), sum: summaries(today), head: headM ? { key: headM[1], date: headM[2] || null } : null,
      headCount: (html.match(/<div class="ca-today-head/g) || []).length,
      todoN: count(todo), finN: count(fin), hero: run('caStartHereId'), todayIds: run('caTodayIds.slice()'), freePlay: /ca-freeplay-hero/.test(html),
      resumeShown: resume.hidden === false, resumeHtml: String(resume.innerHTML), finOpen: run('caFinishedOpen') };
  };
  const render = (cards, lang) => { setUp(cards, lang); renders++; return page('renderClassActivities()'); };
  /* The folds' old order, rebuilt here from scratch (not from app.js): newest
     module first, highest board position first, and the current day (the
     first card's date in that order) lowest position first. */
  const oldOrder = cards => {
    const byMod = new Map();
    cards.forEach(([id, mod, date], pos) => { if (!byMod.has(mod)) byMod.set(mod, []); byMod.get(mod).push({ id, date, pos }); });
    const secs = [...byMod.keys()].sort((x, y) => mods.indexOf(y) - mods.indexOf(x)).map(m => byMod.get(m).slice().sort((x, y) => y.pos - x.pos));
    const cur = secs.length ? secs[0][0].date : null;
    if (cur) secs.forEach(s => { const t = s.filter(c => c.date === cur).reverse(); if (t.length > 1) s.forEach((c, i) => { if (c.date === cur) s[i] = t.shift(); }); });
    return secs.flat().map(c => c.id);
  };
  const want = (cond, msg) => { asserts++; if (!cond) flag('1cq: ' + msg); };
  // A finished card drawn as the Completed row: ✓, not a hero card, no dots, and the chip asked for (null = none).
  const done = (r, id, chip = null) => r.sum[id] && r.sum[id].tick && !r.sum[id].hero && r.sum[id].chip === chip && !r.sum[id].dots;
  const [A, B, C, Dd, E, F, G] = pool;
  try {
    /* 0. The window itself: yesterday is the calendar day before, across a month end, a year end, a Monday and the
       2026 US daylight-saving change (March 8). No render. */
    for (const [d, y] of [['2025-11-10', '2025-11-09'], ['2026-03-01', '2026-02-28'], ['2027-01-01', '2026-12-31'], ['2026-03-09', '2026-03-08'], ['2026-03-08', '2026-03-07'], ['2026-11-02', '2026-11-01']]) {
      ctx.__s = { today: d };
      const w = run('caTodayStr = () => __s.today; caTodayWindow()');
      want(J(w) === J([d, y]), `caTodayWindow on ${d} gives ${J(w)}, expected ${J([d, y])}`);
    }
    for (const lang of ['en', 'es']) {
      const L = LABEL[lang];
      const T = k => run(`t(${J(k)})`);
      /* 1. A Monday: two cards today, one yesterday (Sunday), one Friday, one older, all pending.
         Today and yesterday are in Today (today first, lowest number first); Friday's and the older one are Unfinished. */
      const mon = [[A, MA, D.d29], [B, MA, D.d7], [C, MA, D.d9], [Dd, MA, D.d8], [E, MA, D.d9]];
      let r = render(mon, lang);
      want(J(r.today) === J([C, E, Dd]), `${lang} Monday: Today holds ${J(r.today)}, expected ${J([C, E, Dd])} (today's two, lowest number first, then yesterday's)`);
      want(r.hero === C && J(r.todayIds) === J([C, E, Dd]), `${lang} Monday: hero ${r.hero}, caTodayIds ${J(r.todayIds)}; expected ${C}, ${J([C, E, Dd])}`);
      want(r.head && r.head.key === 'ca.startHere' && r.head.date === L[D.d9] && r.headCount === 1, `${lang} Monday: heading ${J(r.head)} (${r.headCount}), expected one ca.startHere dated ${L[D.d9]}`);
      want(r.sum[C] && r.sum[C].chip === null && r.sum[E] && r.sum[E].chip === null, `${lang} Monday: today's cards wear chips ${J([r.sum[C] && r.sum[C].chip, r.sum[E] && r.sum[E].chip])}`);
      want(r.sum[Dd] && r.sum[Dd].chip === L[D.d8], `${lang} Monday: ${Dd} chip is ${J(r.sum[Dd] && r.sum[Dd].chip)}, expected ${L[D.d8]}`);
      want([C, E, Dd].every(id => r.sum[id] && r.sum[id].hero && !r.sum[id].tick), `${lang} Monday: every pending Today card is a hero card with no ✓`);
      const monRest = oldOrder(mon).filter(id => ![C, E, Dd].includes(id));
      want(J(r.todo) === J(monRest) && r.todoN === 2, `${lang} Monday: the Unfinished fold holds ${J(r.todo)} (${r.todoN}), expected ${J(monRest)} (2: Friday's is not "the day before")`);
      /* The "Next up" strip (2026-12-20) never repeats a card that is in Today's group just below it (Jonathan, 2026-12-30):
         the hero is there, so the strip has no activity cell and no button to it. */
      want(!r.resumeHtml.includes('caFocusActivity(') && !r.resumeHtml.includes(T('resume.kindActivity')) && (r.resumeHtml.match(/class="resume-row"/g) || []).length <= 3,
        `${lang} Monday: the "Next up" strip is ${J(r.resumeHtml.slice(0, 300))}; expected no activity cell (the hero ${C} is in Today, right below it) and at most three cells`);
      want(r.resumeShown === false && !r.resumeHtml, `${lang} Monday: with work left and no other cell the "Next up" strip must stay hidden, got ${J(r.resumeHtml.slice(0, 300))}`);
      /* 2. No cap: five pending cards today all show, lowest number first; an older card goes to the fold. */
      r = render([[A, MA, D.d9], [B, MA, D.d9], [C, MA, D.d9], [Dd, MA, D.d9], [E, MA, D.d9], [F, MA, D.d5]], lang);
      want(J(r.today) === J([A, B, C, Dd, E]) && r.hero === A, `${lang} no cap: Today ${J(r.today)}, hero ${r.hero}; expected ${J([A, B, C, Dd, E])}, hero ${A}`);
      want(J(r.todo) === J([F]) && r.todoN === 1, `${lang} no cap: the Unfinished fold holds ${J(r.todo)} (${r.todoN}), expected ${J([F])} (1)`);
      /* 3. Finished cards of both days go below the pending ones (today's first), drawn as Completed rows, yesterday's with
         its chip; an older finished card stays in Completed and an older pending one in Unfinished. */
      r = render([[A, MA, D.d8, true], [B, MA, D.d9, true], [C, MA, D.d9], [Dd, MA, D.d8], [E, MA, D.d7, true], [F, MA, D.d5]], lang);
      want(J(r.today) === J([C, Dd, B, A]) && r.hero === C, `${lang} finished: Today ${J(r.today)}, hero ${r.hero}; expected ${J([C, Dd, B, A])}, hero ${C} (pending first, then today's finished, then yesterday's)`);
      want(done(r, B) && done(r, A, L[D.d8]), `${lang} finished: drawn ${J([r.sum[B], r.sum[A]])}, expected two Completed rows, ${L[D.d8]} on ${A} only`);
      want(J(r.fin) === J([E]) && r.finN === 1 && J(r.todo) === J([F]) && r.todoN === 1, `${lang} finished: Completed ${J(r.fin)} (${r.finN}), Unfinished ${J(r.todo)} (${r.todoN}); expected ${J([E])} (1), ${J([F])} (1)`);
      /* 4. Nothing dated today or yesterday: no Today heading, every pending card in the Unfinished fold (open), and the
         newest pending card is still the hero (something is left to do: no resume card). */
      r = render([[A, MA, D.d5], [B, MA, D.d7]], lang);
      want(r.headCount === 0 && r.today.length === 0 && r.todayIds.length === 0, `${lang} nothing today: heading ${r.headCount}, Today ${J(r.todayIds)}; expected no heading and no Today cards`);
      want(J(r.todo) === J([B, A]) && r.todoN === 2 && /<details class="ca-todo-group" open/.test(r.html), `${lang} nothing today: the Unfinished fold holds ${J(r.todo)} (${r.todoN}); expected ${J([B, A])} (2), open`);
      want(r.hero === B && r.resumeShown === true && r.resumeHtml.includes(`caFocusActivity(&quot;${B}&quot;)`) && !r.freePlay, `${lang} nothing today: hero ${r.hero}, "Next up" strip ${r.resumeShown} (${r.resumeHtml.includes(`caFocusActivity(&quot;${B}&quot;)`)}), caught-up box ${r.freePlay}; expected ${B}, shown with the hero's Open button, no caught-up box`);
      want(!r.resumeHtml.includes("goExploreHash('songs')"), `${lang} nothing today: "Pick a song" is in "Next up" beside unfinished work; expected it only when caught up`);
      /* …and that cell says it is unfinished work, never "Today's activity" (Jonathan, 2026-12-30). */
      want(r.resumeHtml.split(`caFocusActivity(&quot;${B}&quot;)`).length === 2 && r.resumeHtml.includes(`<span class="resume-kind">${T('resume.kindActivity')}</span>`) && !r.resumeHtml.includes(T('ca.startHere')),
        `${lang} nothing today: the "Next up" cell for ${B} reads ${J(r.resumeHtml.slice(0, 500))}; expected it once, labeled ${J(T('resume.kindActivity'))}`);
      /* 4b. Look 1, Part 2 (2026-11-17): the Unfinished rows sit in a two-column .ca-todo-grid (one per module fold), each
         row with its kind picture first in its summary, the same order; the Completed fold draws no picture. */
      {
        const tAt = r.html.indexOf('<details class="ca-todo-group"'), fAt = r.html.indexOf('<details class="ca-finished-group"');
        const seg = tAt < 0 ? '' : r.html.slice(tAt, fAt > tAt ? fAt : r.html.length);
        const grids = (seg.match(/<div class="ca-todo-grid"><details class="ca-card/g) || []).length, folds = (seg.match(/<details class="ca-mod-fold"/g) || []).length;
        const rows = [...seg.matchAll(/<details class="ca-card[^"]*"[^>]*data-id="([^"]+)"[^>]*>\s*<summary class="ca-card-summary"[^>]*><span class="ca-kind ca-kind--(song|strum|other)" aria-hidden="true"><svg/g)].map(m => m[1]);
        want(grids >= 1 && grids === Math.max(folds, 1) && J(rows) === J(r.todo), `${lang} Unfinished grid: ${grids} .ca-todo-grid for ${folds} module folds, rows with a kind picture ${J(rows)}; expected one grid per fold and every row ${J(r.todo)} with its picture, in order`);
      }
      r = render([[A, MA, D.d5, true], [B, MA, D.d7]], lang);
      want(r.fin.includes(A) && !/class="ca-kind/.test(r.html.slice(r.html.indexOf('<details class="ca-finished-group"'))), `${lang} the Completed fold must draw no kind picture`);
      /* 5. Optional: within one date the required card comes first; an optional card today is not the hero while a
         required card of yesterday is pending. */
      r = render([[A, MA, D.d9, false, true], [B, MA, D.d9], [C, MA, D.d8], [Dd, MA, D.d8, false, true], [E, MA, D.d8]], lang);
      want(J(r.today) === J([B, E, C, A, Dd]) && r.hero === B, `${lang} optional: Today ${J(r.today)}, hero ${r.hero}; expected ${J([B, E, C, A, Dd])}, hero ${B} (required before optional, then today before yesterday, yesterday's highest number first)`);
      r = render([[A, MA, D.d9, false, true], [B, MA, D.d8], [C, MA, D.d2]], lang);
      want(J(r.today) === J([B, A]) && r.hero === B && J(r.todo) === J([C]), `${lang} optional today, required yesterday: Today ${J(r.today)}, hero ${r.hero}, fold ${J(r.todo)}; expected ${J([B, A])} (required first), hero ${B}, ${J([C])}`);
      /* 5b. Optional cards below the next required card (2026-11-14). The FIRST pending card on the page is the hero.
         (i) Only an optional card today, a required one older: the hero is drawn first in Today, with its date chip,
         and leaves the fold. (ii) One module, nothing today, an optional card above a required one on the board: the
         fold puts the required one first; no lift. (iii) The newest module holds only an optional card, the required
         one is in an older module: the hero is drawn first in Today, the optional card stays in the fold. */
      r = render([[A, MA, D.d2], [B, MA, D.d9, false, true], [C, MA, D.d29]], lang);
      want(r.hero === A && J(r.today) === J([A, B]) && r.sum[A] && r.sum[A].hero && r.sum[A].chip !== null && r.sum[B] && r.sum[B].chip === null && J(r.todo) === J([C]),
        `${lang} optional today, required older: Today ${J(r.today)}, hero ${r.hero}, ${A}'s chip ${J(r.sum[A] && r.sum[A].chip)}, fold ${J(r.todo)}; expected ${J([A, B])} (the hero first, chipped), hero ${A}, fold ${J([C])}`);
      r = render([[A, MA, D.d2], [B, MA, D.d5, false, true], [C, MA, D.d29, false, true]], lang);
      want(r.hero === A && r.headCount === 0 && J(r.todo) === J([A, C, B]), `${lang} one module, optional above required: fold ${J(r.todo)}, hero ${r.hero}, heading ${r.headCount}; expected ${J([A, C, B])} (required first, then the optional ones in board reading order), hero ${A}, no heading`);
      r = render([[A, MA, D.d2], [B, MB, D.d5, false, true]], lang);
      want(r.hero === A && J(r.today) === J([A]) && J(r.todo) === J([B]), `${lang} newest module optional only: Today ${J(r.today)}, fold ${J(r.todo)}, hero ${r.hero}; expected ${J([A])}, ${J([B])}, hero ${A}`);
      /* 6. Everything finished, today's card included: the caught-up box, then the finished card in Today; the resume card shows. */
      r = render([[A, MA, D.d2, true], [B, MA, D.d9, true]], lang);
      want(r.freePlay && r.hero === null && J(r.today) === J([B]) && done(r, B), `${lang} all done: free play ${r.freePlay}, hero ${r.hero}, Today ${J(r.today)}; expected the caught-up box, no hero, ${J([B])} marked done`);
      want(J(r.fin) === J([A]), `${lang} all done: the Completed fold holds ${J(r.fin)}, expected ${J([A])}`);
      want(r.resumeShown === true && !r.resumeHtml.includes('caFocusActivity('), `${lang} all done: the "Next up" strip is ${r.resumeShown ? 'shown' : 'hidden'} (nothing pending: shown, and no activity cell; a finished Today card must not hide it)`);
      /* A set in the strip carries its module ("Module 4 - Set 1", Jonathan, 2026-12-30: every module has a Set 1): the
         lesson cell's name and the review cell's small line, with made-up picks. */
      run(`__s.saved = [resumeModuleTarget, resumeReviewPick, completed]; completed = { 'made-up': true };
        resumeModuleTarget = () => ({ w: { id: 'm4w1', moduleNum: 4, label: 'Set 1' }, lesson: true, tab: LESSON_TAB, done: 0, total: 8 });
        resumeReviewPick = () => ({ sid: 'made-up', s: { text: 'Made-up skill', text_es: 'Destreza' }, w: { id: 'm2w3', moduleNum: 2, label: 'Set 3' } });`);
      try {
        const named = page('renderClassActivities()').resumeHtml, [lesson, skill] = lang === 'es' ? ['Módulo 4 - Unidad 1', 'Módulo 2 - Unidad 3'] : ['Module 4 - Set 1', 'Module 2 - Set 3'];
        const nm = (/<strong title="([^"]*)">\1<\/strong><span class="resume-meta"[^>]*>[^<]*8/.exec(named) || [])[1], sm = (/<span class="resume-meta"[^>]*>([^<]*3)<\/span>/.exec(named) || [])[1];
        want(nm === lesson && sm === skill, `${lang} "Next up" names the lesson ${J(nm)} and the review skill's set ${J(sm)}; expected ${J(lesson)} and ${J(skill)}`);
      } finally { run('[resumeModuleTarget, resumeReviewPick, completed] = __s.saved'); }
      /* The caught-up card: one button to the Games page that names no game, and no song (Jonathan, 2026-12-30); the sentence
         follows it (games off → no "Pick a game."). The strip's song cell says "Pick a song", names no song and opens the
         Songs page. */
      {
        const card = html => { const at = html.indexOf('<div class="ca-card ca-card--hero ca-freeplay-hero">'), end = html.indexOf('<div class="ca-today-head', at); return at < 0 ? '' : html.slice(at, end < 0 ? html.length : end); };
        const fp = card(r.html), nGames = (fp.match(/goExploreHash\('games'\)/g) || []).length, nBtns = (fp.match(/<button/g) || []).length;
        want(nGames === 1 && nBtns === 1 && fp.includes(T('ca.freePlayGamesPage')) && fp.includes(T('ca.freePlayTextGames')),
          `${lang} all done: the caught-up card has ${nBtns} buttons, ${nGames} to the Games page (want 1 and 1: no named game, no song), and the sentence ${J(T('ca.freePlayTextGames'))}`);
        const songCell = r.resumeHtml.slice(r.resumeHtml.indexOf(`<span class="resume-kind">${T('resume.kindSong')}</span>`));
        want(r.resumeHtml.split("goExploreHash('songs')").length === 2 && songCell.includes(`>${T('resume.pickSong')}</strong></div>`) && songCell.includes("goExploreHash('songs')") && !/tabs\/|openJourneyTab/.test(r.resumeHtml),
          `${lang} all done: the "Next up" song cell is ${J(songCell.slice(0, 300))}; expected ${J(T('resume.pickSong'))} once, opening the Songs page`);
        run('gamesAccessOn = false');
        try {
          const fp2 = card(render([[A, MA, D.d2, true], [B, MA, D.d9, true]], lang).html);
          want(fp2 && !/<button/.test(fp2) && fp2.includes(`>${T('ca.freePlayTextNone')}</p>`),
            `${lang} all done, games off: the caught-up card must show no button and only the sentence ${J(T('ca.freePlayTextNone'))}`);
        } finally { run('gamesAccessOn = true'); }
      }
      /* 7. Two modules, seven cards: Today crosses modules; the fold keeps the old order (modules newest first, highest
         number first, the current day lowest first) minus the Today cards. */
      const two = [[A, MA, D.d29], [B, MA, D.d8], [C, MA, D.d2], [Dd, MB, D.d29], [E, MB, D.d9], [F, MB, D.d2], [G, MB, D.d8]];
      r = render(two, lang);
      const restWant = oldOrder(two).filter(id => ![E, B, G].includes(id));
      want(J(r.today) === J([E, G, B]), `${lang} two modules: Today holds ${J(r.today)}, expected ${J([E, G, B])} (today's, then yesterday's highest number first, 2026-11-17)`);
      want(J(r.todo) === J(restWant) && r.todoN === restWant.length, `${lang} two modules: the fold holds ${J(r.todo)} (${r.todoN}), expected the old order ${J(restWant)}`);
      /* 7b. Jonathan, 2026-11-17 ("highest number first"): #21 and #22 yesterday, #23 today, one module → 23 | 22, then 21. */
      r = render([[A, MA, D.d8], [B, MA, D.d8], [C, MA, D.d9]], lang);
      want(J(r.today) === J([C, B, A]) && r.hero === C, `${lang} highest number first: Today ${J(r.today)}, hero ${r.hero}; expected ${J([C, B, A])}, hero ${C}`);
      /* 8. An exit check dated yesterday: its hero card wears the chip too. */
      r = render([[A, MA, D.d9], [chk, MA, D.d8]], lang);
      want(J(r.today) === J([A, chk]) && r.sum[chk] && r.sum[chk].chip === L[D.d8] && r.sum[A] && r.sum[A].chip === null, `${lang} exit check: Today ${J(r.today)}, chips ${J([r.sum[A] && r.sum[A].chip, r.sum[chk] && r.sum[chk].chip])}; expected ${J([A, chk])} with ${L[D.d8]} on the check only`);
      /* 9. Only visible cards count: a card dated in the future, a Hidden card dated today and another student's
         finished card dated today never take a slot or draw. */
      r = render([[A, MA, D.d9], [B, MA, D.future], [C, MA, D.d9, false, false, 'hidden'], [Dd, MA, D.d9, true, false, 'other'], [E, MA, D.d8]], lang);
      want(J(r.all) === J([A, E]) && J(r.today) === J([A, E]), `${lang} not visible: the page draws ${J(r.all)}, Today ${J(r.today)}; expected only ${J([A, E])}`);
      want(r.head && r.head.date === L[D.d9] && r.sum[A] && r.sum[A].chip === null && r.sum[E] && r.sum[E].chip === L[D.d8], `${lang} not visible: heading ${J(r.head)}, chips ${J([r.sum[A] && r.sum[A].chip, r.sum[E] && r.sum[E].chip])}; expected ${L[D.d9]}, none on ${A}, ${L[D.d8]} on ${E}`);
      /* 10. Nothing dated (no card visible): the empty page, no hero. */
      r = render([[A, MA, null]], lang);
      want(r.hero === null && r.today.length === 0 && r.headCount === 0, `${lang} undated: hero ${r.hero}, Today ${J(r.today)}, heading ${r.headCount}; expected nothing`);
      /* 11. The toast after Mark complete reads caStartHereId: finishing the last pending card says "All activities are
         done" and leaves it in Today, done; finishing one of two Today cards says the next one is at the top, and it is;
         finishing the last Today card while an older one is Unfinished still says "next", not "all done". */
      setUp([[A, MA, D.d2, true], [B, MA, D.d9]], lang); toasts.length = 0; renders++;
      r = page(`caToggleComplete(${J(B)})`);
      want(J(toasts) === J([T('ca.doneAllToast')]) && J(r.today) === J([B]) && done(r, B), `${lang} toast, last card: ${J(toasts)}, Today ${J(r.today)}; expected ${J([T('ca.doneAllToast')])} with ${B} done in Today`);
      setUp([[A, MA, D.d8], [B, MA, D.d9]], lang); toasts.length = 0; renders++;
      r = page(`caToggleComplete(${J(B)})`);
      want(J(toasts) === J([T('ca.doneNextToast')]) && r.today[0] === A && r.hero === A, `${lang} toast, next card: ${J(toasts)}, Today ${J(r.today)}, hero ${r.hero}; expected ${J([T('ca.doneNextToast')])} with ${A} at the top`);
      setUp([[A, MA, D.d5], [B, MA, D.d9]], lang); toasts.length = 0; renders++;
      r = page(`caToggleComplete(${J(B)})`);
      want(J(toasts) === J([T('ca.doneNextToast')]) && r.hero === A && J(r.today) === J([B]) && J(r.todo) === J([A]), `${lang} toast, older card left: ${J(toasts)}, hero ${r.hero}, Today ${J(r.today)}, fold ${J(r.todo)}; expected ${J([T('ca.doneNextToast')])}, hero ${A} in the fold, ${B} done in Today`);
      /* The Friday-check case (2026-11-14): finishing today's required card while an optional card dated today and an
         older required card are left: "next is at the top", and the top card IS the older required one. */
      setUp([[A, MA, D.d2], [B, MA, D.d9, false, true], [C, MA, D.d9]], lang); toasts.length = 0; renders++;
      r = page(`caToggleComplete(${J(C)})`);
      want(J(toasts) === J([T('ca.doneNextToast')]) && r.hero === A && J(r.today) === J([A, B, C]) && r.todo.length === 0 && done(r, C),
        `${lang} toast, optional today and an older required card left: ${J(toasts)}, hero ${r.hero}, Today ${J(r.today)}, fold ${J(r.todo)}; expected ${J([T('ca.doneNextToast')])}, hero ${A} at the top, Today ${J([A, B, C])} (${C} done), empty fold`);
      /* 12. A deep link to a finished card in Today leaves the Completed fold shut; one to a finished card in that fold opens it. */
      setUp([[A, MA, D.d2, true], [B, MA, D.d9, true], [C, MA, D.d8]], lang);
      renders++; r = page(`caFocusActivity(${J(B)})`);
      want(r.finOpen === false && r.today.includes(B), `${lang} deep link to a finished Today card: caFinishedOpen ${r.finOpen}, Today ${J(r.today)}; expected false, ${B} in Today`);
      renders++; r = page(`caOpenId = null; caFocusActivity(${J(A)})`);
      want(r.finOpen === true && r.fin.includes(A), `${lang} deep link to a finished older card: caFinishedOpen ${r.finOpen}, Completed ${J(r.fin)}; expected true, ${A} in it`);
      /* 13. KEEP IN TODAY'S ACTIVITIES (the console's tick beside the release date, Jonathan 2026-11-16;
         keepTodayActivities -> keepTodayActivityIds, caKeptInToday). A kept card that is visible stays in Today on
         every later day, pending ones after today's and yesterday's (by date), a finished one as a ✓ row, each
         with its date chip; a kept card dated in the future, an undated one, a Hidden one or another student's
         never draws; an unkept older card is in the folds as before. */
      const keepCards = [[A, MA, D.d2, false, false, 'keep'], [B, MA, D.d9], [C, MA, D.d5], [Dd, MA, D.d29, true, false, 'keep'],
        [E, MA, D.future, false, false, 'keep'], [F, MA, null, false, false, 'keep'], [G, MA, D.d7, false, false, 'keep+hidden']];
      r = render(keepCards, lang);
      want(J(r.today) === J([B, A, Dd]) && r.hero === B && J(r.todayIds) === J([B, A, Dd]),
        `${lang} kept: Today ${J(r.today)}, caTodayIds ${J(r.todayIds)}, hero ${r.hero}; expected ${J([B, A, Dd])} (today's card, then the kept pending one, then the kept finished one), hero ${B}`);
      want(r.sum[A] && r.sum[A].hero && r.sum[A].chip !== null && r.sum[A].chip !== L[D.d8] && done(r, Dd, r.sum[Dd] && r.sum[Dd].chip) && r.sum[Dd].chip !== null && r.sum[B] && r.sum[B].chip === null,
        `${lang} kept: drawn ${J([r.sum[A], r.sum[Dd], r.sum[B]])}; expected ${A} a hero card with its own date chip, ${Dd} a ✓ row with its date chip, ${B} no chip`);
      want(J(r.todo) === J([C]) && r.todoN === 1 && r.fin.length === 0 && J(r.all) === J([B, A, Dd, C]),
        `${lang} kept: Unfinished ${J(r.todo)} (${r.todoN}), Completed ${J(r.fin)}, page ${J(r.all)}; expected ${J([C])} (1), none, and no future, undated or Hidden kept card on the page`);
      /* 13b. The same page with every tick off: the old rule (the older cards back in the folds). */
      r = render(keepCards.map(c => c.slice(0, 5).concat([String(c[5] || '').split('+').filter(x => x !== 'keep').join('+')])), lang);
      want(J(r.today) === J([B]) && J(r.todo) === J([C, A]) && J(r.fin) === J([Dd]),
        `${lang} unticked: Today ${J(r.today)}, Unfinished ${J(r.todo)}, Completed ${J(r.fin)}; expected ${J([B])}, ${J([C, A])} (the old board order), ${J([Dd])} in Completed`);
      /* 13c. Only a kept card is in the Today window's place: the heading still shows (dated today), and the newest
         required card, older than nothing in Today, is the hero and is drawn first (the 2026-11-14 rule, unchanged). */
      r = render([[A, MA, D.d2, false, false, 'keep'], [C, MA, D.d5]], lang);
      want(r.headCount === 1 && r.head && r.head.key === 'ca.startHere' && r.head.date === L[D.d9] && J(r.today) === J([C, A]) && r.hero === C && r.todo.length === 0,
        `${lang} kept card alone: heading ${J(r.head)} (${r.headCount}), Today ${J(r.today)}, hero ${r.hero}, fold ${J(r.todo)}; expected one ca.startHere dated ${L[D.d9]}, ${J([C, A])}, hero ${C}, empty fold`);
      /* 13d. Optional kept cards stay below the required ones (caRequiredFirst), newest first among them. */
      r = render([[A, MA, D.d2, false, true, 'keep'], [B, MA, D.d2, false, false, 'keep'], [C, MA, D.d9, false, true]], lang);
      want(J(r.today) === J([B, C, A]) && r.hero === B, `${lang} kept optional: Today ${J(r.today)}, hero ${r.hero}; expected ${J([B, C, A])} (the required kept card first), hero ${B}`);
      /* 13e. A kept card given to other students only never draws for this one. */
      r = render([[A, MA, D.d2, false, false, 'keep+other'], [B, MA, D.d9]], lang);
      want(J(r.all) === J([B]) && J(r.todayIds) === J([B]), `${lang} kept for others: page ${J(r.all)}, caTodayIds ${J(r.todayIds)}; expected ${J([B])} only`);
      /* 13f. A kept card HOLDS ITS SLOT when the student finishes it (Jonathan, 2026-12-09: "items i've checked as
         today's activities ... should stay at the top even if a student marks them as done"). Two kept cards (A
         older, C newer, both required) and nothing dated today or yesterday: Today reads C, A. Mark C complete
         through the real caToggleComplete: C stays first, as a ✓ row with its date chip, and A is the hero. */
      setUp([[A, MA, D.d2, false, false, 'keep'], [C, MA, D.d5, false, false, 'keep']], lang); toasts.length = 0; renders++;
      r = page('renderClassActivities()');
      want(J(r.today) === J([C, A]) && r.hero === C, `${lang} two kept cards: Today ${J(r.today)}, hero ${r.hero}; expected ${J([C, A])}, hero ${C}`);
      renders++; r = page(`caToggleComplete(${J(C)})`);
      want(J(r.today) === J([C, A]) && done(r, C, r.sum[C] && r.sum[C].chip) && r.sum[C].chip !== null && r.hero === A && r.sum[A] && r.sum[A].hero && r.fin.length === 0
        && J(toasts) === J([T('ca.doneNextToast')]),
        `${lang} kept card finished: Today ${J(r.today)}, hero ${r.hero}, Completed ${J(r.fin)}, toasts ${J(toasts)}; expected ${J([C, A])} (${C} still first, a ✓ row with its chip), hero ${A}, nothing in Completed, the "next" toast`);
      /* 13g. The hero lifted into Today goes in AFTER a finished kept card at the front, never above it: kept C done,
         kept A optional, and B (Friday's, required, unkept) the hero from the fold. An unkept finished card still
         drops below the pending ones (Dd, dated today). */
      r = render([[A, MA, D.d2, false, true, 'keep'], [B, MA, D.d7], [C, MA, D.d8, true, false, 'keep'], [Dd, MA, D.d9, true]], lang);
      want(J(r.today) === J([C, B, A, Dd]) && r.hero === B && r.todo.length === 0 && done(r, C, r.sum[C] && r.sum[C].chip) && done(r, Dd),
        `${lang} kept finished card and a lifted hero: Today ${J(r.today)}, hero ${r.hero}, fold ${J(r.todo)}; expected ${J([C, B, A, Dd])} (${C} done and kept first, hero ${B} next, optional ${A}, unkept done ${Dd} last), empty fold`);
      /* 14. The lifted hero is drawn ONCE (Friday check, 2026-12-12). A (required, today) is cleared by the teacher for
         this student and B (optional, today) is the only pending card left, so B is the hero. A sorts first, so B is
         lifted above it; it must leave its own slot, not show twice (Today was [B, A, B]). caSinceRead is a finished
         read with no last visit, so the signed-in render starts no Firestore read. */
      setUp([[A, MA, D.d9], [B, MA, D.d9, false, true]], lang); renders++;
      run(`currentUser = { uid: 'test-0', email: 'test0@example.com' }; activityClears = { 'test-0': { ${J(A)}: true } };
        caSinceRead = { key: 'test-0|' + __s.today, state: 'ok', at: 0, last: null };`);
      r = page('renderClassActivities()');
      want(J(r.today) === J([B, A]) && r.hero === B && J(r.todayIds) === J([B, A]) && r.todo.length === 0,
        `${lang} cleared required card and an optional hero: Today ${J(r.today)}, caTodayIds ${J(r.todayIds)}, hero ${r.hero}, fold ${J(r.todo)}; expected ${J([B, A])} (the hero once, first), hero ${B}, empty fold`);
    }
  } catch (e) {
    flag('1cq: the page threw — ' + e.message);
  } finally {
    ctx.document.getElementById = origGet;
    ctx.__r = saved;
    try { run(STATE.map((k, i) => `${k} = __r[${i}]`).join('; ') + '; setLang("en");'); } catch (e) { flag('1cq could not restore the state it stubbed: ' + e.message); }
    delete ctx.__r; delete ctx.__s;
  }
  if (renders !== EXPECT_RENDERS * 2) flag(`1cq ran ${renders} page renders, pinned ${EXPECT_RENDERS * 2} (${EXPECT_RENDERS} x EN + ES)`);
  {
    // The Unfinished rows' two columns (Look 1, Part 2), read from styles.css: a grid of 400px-floor columns, so two at 1366x657.
    const g = cssRuleMap(readFileSync(join(ROOT, 'styles.css'), 'utf8')).get('.ca-todo-grid'), d = g && g.get('');
    asserts++;
    if (!d || d.get('display') !== 'grid' || !/^repeat\(auto-fill,\s*minmax\(min\(100%,\s*400px\),\s*1fr\)\)$/.test(d.get('grid-template-columns') || ''))
      flag(`1cq: .ca-todo-grid must be display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr)) (two columns at 1366x657), found ${J(d ? Object.fromEntries(d) : null)}`);
  }
  if (!bad) ok(`${renders} runs of the real renderClassActivities (${EXPECT_RENDERS} x EN + ES, 7 through caToggleComplete / caFocusActivity) and 6 of caTodayWindow, ${asserts} assertions: every card dated today or yesterday in Today with no cap, pending first (required before optional, today before yesterday, lowest number first) then finished as ✓ rows, the first pending card on the page is always the hero (an optional card never above it: lifted into Today, or required first in each module), Friday's cards Unfinished on a Monday, no heading when neither day has a card, a date chip exactly on yesterday's cards, future / Hidden / other students' cards never counted, a card ticked "Keep in Today's activities" stays in Today after its date (pending after today's and yesterday's, done as a ✓ row that holds its slot, its date chip on; never before its date, Hidden or for other students; unticked = the old rule), the folds keep the old board order with each module's required cards first, the toast and the resume card follow caStartHereId, a deep link to a finished Today card leaves Completed shut, yesterday right across month, year and daylight-saving edges`);
}

/* 1eo. "KEEP IN TODAY'S ACTIVITIES" (Jonathan, 2026-11-16: "for the teacher
   dashboard, add an option next to the release date that has a checkbox for
   'keep in today's activities'"). config/class.keepTodayActivities, id ->
   true; students: keepTodayActivityIds / caKeptInToday (which cards are in
   Today is 1cq's, which it renders; tools/visible-loop.mjs R16 runs it across
   reads, caches and tab returns). This pins the rest, by running it:
   * OFF BY DEFAULT: the student page boots with keepTodayActivityIds = {}
     (the 0b context, before anything is loaded, run); the console draws the
     box UNticked for a card the map does not name (run). That
     loadClassConfig() reads a missing field as {} is only a SOURCE pin here:
     a reader that drops or mangles the field is caught by
     tools/visible-loop.mjs (the `keep` value and R16), not by this check.
   * "BEHIND THE CLASS": the real teacherBehindFor (teacher-students.js), with
     its blocker list stubbed to three required, unfinished cards dated ten
     days back: behind when none is kept, not behind when one of them is kept
     (TEACHER_BEHIND_MIN read from the console).
   * THE BOX: the console's real publishBlock (teacherActivityCtlKit, run in a
     small context) draws exactly one data-set-activity-keep-today checkbox in
     each of its three states (undated, scheduled, live), inside the same
     .t-board-pubctl span as the release-date input, checked only when the
     map holds true for that card. Both callers draw publishBlock: the board's
     assigned card and the detail's Settings "Release" row.
   * THE WRITE: the real teacherSetActivityKeepToday, with teacherWriteConfig
     stubbed: tick = {keepTodayActivities:{id:true}} cell-checked on that one
     cell (base undefined), untick = FieldValue.delete() with base true, a
     failed write puts the copy back and reports through
     teacherConfigSaveFailed. The change listener sends the box's `checked`
     to it. Delete (teacherDeleteActivity's MAPS) clears the flag. */
function checkKeepToday(ctx) {
  head('1eo. Keep in Today\'s activities: off by default, the box beside the release date (board and Settings), its one cell-checked write');
  let bad = 0, asserts = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const want = (cond, msg) => { asserts++; if (!cond) flag('1eo: ' + msg); };
  /* Student side: the default, in the 0b render context (nothing loaded into it). */
  if (!ctx) flag('1eo cannot run — the 0b render context is unavailable');
  else {
    let v;
    try { v = vm.runInContext('JSON.stringify(keepTodayActivityIds)', ctx); } catch (e) { v = 'threw ' + e.message; }
    want(v === '{}', `the student page boots with keepTodayActivityIds = ${v}, expected {} (off by default)`);
  }
  let app = '', tch = '';
  try { app = stripJsComments(siteSource('app.js', ROOT)); tch = siteSource('teacher.js', ROOT); } catch (e) { flag('1eo cannot read the app or the console: ' + e.message); return; }
  const tchCode = stripJsComments(tch);
  want(/keepTodayActivityIds = d\.keepTodayActivities \|\| \{\};/.test(app), 'loadClassConfig() no longer reads keepTodayActivityIds as `d.keepTodayActivities || {}` (a missing field must read as off)');
  /* Console side: the real publishBlock, three states x ticked / not. */
  const kitBody = jsFunctionBody(tch, 'teacherActivityCtlKit');
  const pinsBody = jsFunctionBody(tch, 'teacherActivityPins');
  if (!kitBody || !pinsBody) { flag('1eo cannot find teacherActivityCtlKit() or teacherActivityPins() in the console'); return; }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const sb = { escAttr: esc, escHtml: esc, dayStr: () => '2026-11-16', MODULE_MANIFEST: [], allStudentsRaw: [], teacherShowArchived: false,
    teacherBoardView: () => ({ number: {}, assigned: {}, sections: [] }), teacherActivityTitle: a => a.id, caIsSemester1Id: () => false, boardDoneOpen: {}, boardWhoOpen: {}, TEACHER_PINS_MAX: 4 };
  let publishBlock;
  try {
    vm.createContext(sb);
    vm.runInContext(`function teacherActivityPins(cfg)${pinsBody}\nfunction teacherActivityCtlKit(cfg, activities)${kitBody}`, sb, { timeout: 2000 });
    publishBlock = cfg => vm.runInContext('(c => teacherActivityCtlKit(c, [{ id: "ca-1" }]).publishBlock({ id: "ca-1" }))', sb)(cfg);
  } catch (e) { flag('1eo: the console kit does not run: ' + e.message); return; }
  let renders = 0;
  for (const [state, date] of [['undated', null], ['scheduled', '2026-12-01'], ['live', '2026-11-02']]) {
    for (const on of [false, true]) {
      const cfg = { activityDates: date ? { 'ca-1': date } : {}, hiddenActivities: {}, keepTodayActivities: on ? { 'ca-1': true } : { 'ca-2': true } };
      let html = '';
      try { html = publishBlock(cfg); renders++; } catch (e) { flag(`1eo: publishBlock threw (${state}, ${on ? 'ticked' : 'off'}): ${e.message}`); continue; }
      const boxes = [...html.matchAll(/<input type="checkbox" data-set-activity-keep-today data-id="([^"]*)"( checked)?>/g)];
      want(boxes.length === 1 && boxes[0][1] === 'ca-1', `${state}, ${on ? 'ticked' : 'off'}: ${boxes.length} Keep in Today boxes for ca-1, expected 1`);
      want(boxes.length === 1 && !!boxes[0][2] === on, `${state}: the box is ${boxes[0] && boxes[0][2] ? 'ticked' : 'not ticked'} when the map ${on ? 'holds true for this card' : 'does not name it'}`);
      const ctl = (/<span class="t-board-pubctl">([\s\S]*)<\/span><\/div>$/.exec(html) || [])[1] || '';
      want(/data-set-activity-date/.test(ctl) && ctl.indexOf('data-set-activity-keep-today') > ctl.indexOf('data-set-activity-date'),
        `${state}: the box is not beside the release date (inside .t-board-pubctl, after the date input)`);
      want(/>\s*Keep in Today's activities<\/label>/.test(html), `${state}: the box's label "Keep in Today's activities" is gone`);
    }
  }
  want(renders === 6, `publishBlock ran ${renders} times, expected 6`);
  /* Both places that draw the controls draw publishBlock. */
  /* Cut from the declaration to the next top-level one (jsFunctionBody stops early inside the board's template literals). */
  const fnText = name => { const i = tch.indexOf('function ' + name + '('); if (i < 0) return ''; const j = tch.indexOf('\nfunction ', i + 1); return tch.slice(i, j < 0 ? tch.length : j); };
  const settings = stripJsComments(fnText('teacherActivitySettingsHtml'));
  // The board's assigned card was split out of renderTeacherActivities() (2026-12-03, todo.md 2d).
  const board = stripJsComments(fnText('teacherBoardAssignedCardHtml'));
  want(/row\('Release date', kit\.publishBlock\(a\)/.test(settings), 'the Settings tab no longer draws publishBlock in its Release date row');
  want(/publishBlock\(a\)\+`<div class="t-board-ctl">/.test(board), 'the board\'s assigned card no longer draws publishBlock');
  want(/closest\('\[data-set-activity-keep-today\]'\);\s*if\(keepBox\)\{ teacherSetActivityKeepToday\(keepBox\.dataset\.id, keepBox\.checked\); return; \}/.test(tchCode),
    'the console\'s change listener no longer sends the box (its checked) to teacherSetActivityKeepToday');
  const delBody = jsFunctionBody(tch, 'teacherDeleteActivity') || '';
  want(/const MAPS=\[[^\]]*'keepTodayActivities'/.test(delBody), 'Delete (teacherDeleteActivity MAPS) no longer clears keepTodayActivities');
  /* The writer, run: tick, untick, a failed write. */
  const wBody = jsFunctionBody(tch, 'teacherSetActivityKeepToday');
  if (!wBody) { flag('1eo cannot find teacherSetActivityKeepToday() in the console'); return; }
  const DEL = { del: true };
  const calls = [], fails = [];
  const w = { teacherClassConfig: {}, teacherView: 'other', renderTeacherActivities() {}, ensureDb: async () => {}, firebase: { firestore: { FieldValue: { delete: () => DEL } } },
    teacherWriteConfig: async (patch, base) => { calls.push({ patch, base }); if (w.__fail) throw new Error('offline'); }, teacherConfigSaveFailed: e => { fails.push(String(e && e.message)); } };
  try {
    vm.createContext(w);
    vm.runInContext(`async function teacherSetActivityKeepToday(id, on)${wBody}`, w, { timeout: 2000 });
  } catch (e) { flag('1eo: teacherSetActivityKeepToday does not compile: ' + e.message); return; }
  return (async () => {
    try {
      await w.teacherSetActivityKeepToday('ca-9', true);
      const c1 = calls[0] || {};
      want(c1.patch && c1.patch.keepTodayActivities && c1.patch.keepTodayActivities['ca-9'] === true && Object.keys(c1.patch).length === 1
        && c1.base && Object.keys(c1.base).join() === 'keepTodayActivities.ca-9' && c1.base['keepTodayActivities.ca-9'] === undefined,
        `tick: wrote ${JSON.stringify(c1)}, expected {keepTodayActivities:{"ca-9":true}} cell-checked on keepTodayActivities.ca-9 (was absent)`);
      want(w.teacherClassConfig.keepTodayActivities['ca-9'] === true, 'tick: the console\'s copy does not hold the tick');
      await w.teacherSetActivityKeepToday('ca-9', false);
      const c2 = calls[1] || {};
      want(c2.patch && c2.patch.keepTodayActivities && c2.patch.keepTodayActivities['ca-9'] === DEL && c2.base && c2.base['keepTodayActivities.ca-9'] === true,
        `untick: wrote ${JSON.stringify(c2)}, expected a FieldValue.delete() cell-checked on the true it replaces`);
      want(!('ca-9' in w.teacherClassConfig.keepTodayActivities), 'untick: the console\'s copy still holds the card');
      w.__fail = true;
      await w.teacherSetActivityKeepToday('ca-9', true);
      want(!('ca-9' in w.teacherClassConfig.keepTodayActivities) && fails.length === 1, `a failed tick: copy ${JSON.stringify(w.teacherClassConfig.keepTodayActivities)}, ${fails.length} reports; expected the copy put back and one teacherConfigSaveFailed`);
    } catch (e) { flag('1eo: the writer threw: ' + e.message); }
    /* "Behind the class": the real teacherBehindFor, kept cards left out. */
    const bBody = jsFunctionBody(tch, 'teacherBehindFor'), aBody = jsFunctionBody(tch, 'teacherDayAdd');
    const minM = /const TEACHER_BEHIND_MIN=(\d+);/.exec(tch);
    let behindRuns = 0;
    if (!bBody || !aBody || !minM) flag('1eo cannot find teacherBehindFor(), teacherDayAdd() or TEACHER_BEHIND_MIN in the console');
    else {
      const N = Number(minM[1]);
      const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const ids = Array.from({ length: N }, (_, i) => 'ca-' + (900 + i));
      const bx = { dayStr: ymd, TEACHER_BEHIND_MIN: N, teacherBlockersFor: () => ids.map(id => ({ id })) };
      try {
        vm.createContext(bx);
        vm.runInContext(`function teacherDayAdd(ymd, n)${aBody}\nfunction teacherBehindFor(stu, cfg, today)${bBody}`, bx, { timeout: 2000 });
        const old = vm.runInContext('teacherDayAdd("2026-11-16", -10)', bx);
        const dates = Object.fromEntries(ids.map(id => [id, old]));
        const plain = bx.teacherBehindFor({ uid: 'test-uid' }, { activityDates: dates }, '2026-11-16'); behindRuns++;
        const kept = bx.teacherBehindFor({ uid: 'test-uid' }, { activityDates: dates, keepTodayActivities: { [ids[0]]: true } }, '2026-11-16'); behindRuns++;
        want(plain && plain.n === N, `Behind the class: ${N} required unfinished cards dated ${old}, none kept: ${JSON.stringify(plain)}, expected behind by ${N}`);
        want(kept === null, `Behind the class: the same ${N} cards with one kept in Today's activities: ${JSON.stringify(kept)}, expected not behind (a kept card is still Today's work)`);
      } catch (e) { flag('1eo: teacherBehindFor does not run: ' + e.message); }
    }
    if (!bad) ok(`off by default (the student page boots with {}, run; the reader's "|| {}" is a source pin, visible-loop R16 runs it), the real teacherBehindFor run ${behindRuns} times (a kept card is not "behind"), the real publishBlock run ${renders} times (undated, scheduled, live x ticked / off): one box beside the release date, ticked exactly when the map says so; drawn by the board card and the Settings Release row; the real writer run 3 times (tick, untick, a failed tick put back): one cell-checked cell each; Delete clears it; ${asserts} assertions`);
  })();
}

/* 1ds. "SINCE YOUR LAST VISIT" (Jonathan, 2026-11-13; the end of
   app/activities-list.js). A student back after TWO or more class days with no
   saved work (class day = a release date of a card they can see; saved work =
   a practice-minutes day record; the last visit = the newest one before
   today) gets a group under Today's activity: the required, not-done cards
   released on those days that are not already in Today, newest first, within
   a date highest board position first (2026-11-17). Run here:
     A. the pure caSinceMissed / caSinceGap over a table of made-up histories
        (no gap; a 1-day gap; a 2-day gap; across a weekend; a weekday with no
        board date; an optional card; everything done; a card in Today; the
        order) — pinned SINCE_CASES;
     B. the real read (caSinceQuery) against a fake Firestore: one query over
        the last 14 days, no descending order (the server refuses a descending
        key scan), today's own record never counts; and the answer is
        keyed by student and day (a second student on the same Chromebook
        starts from nothing);
     C. the real renderClassActivities() (EN + ES): the group's heading, date,
        line and order, the top card's Start, no card twice (the Unfinished
        fold loses them), Today's section byte-identical to the page without
        the group, a page with nothing missed byte-identical, a card released
        in the gap for another student only, a failed progress load, after one
        card is done (caToggleComplete) and after all are done; and the read
        itself (the real caSinceLoad over a fake Firestore) landing while a
        card is open (caOpenId): nothing is repainted under the open card,
        then "All activities" (the real caCloseOpen) shows the group; with no
        card open it paints at once. Pinned
        SINCE_RENDERS page renders and SINCE_ASSERTS assertions. */
const SINCE_CASES = 13, SINCE_RENDERS = 40, SINCE_ASSERTS = 73;
function checkSinceLastVisit(ctx) {
  head('1ds. "Since your last visit": two or more class days with no saved work → the missed required cards under Today, newest first');
  let bad = 0, asserts = 0, renders = 0, cases = 0;
  const flag = m => { err('1ds: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  const J = JSON.stringify;
  const want = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  for (const fn of ['caSinceGap', 'caSinceMissed', 'caSinceQuery', 'caSinceLastVisit', 'caSinceGroup', 'caSinceHtml', 'renderClassActivities'])
    if (run(`typeof ${fn}`) !== 'function') { flag(`${fn}() not found in app.js (renamed? update 1ds)`); return; }
  /* A. The rule over made-up histories. Today Fri 2025-11-14; one card per weekday; Sat/Sun carry no date. */
  const missed = run('caSinceMissed');
  const D = { fri: '2025-11-14', thu: '2025-11-13', wed: '2025-11-12', tue: '2025-11-11', mon: '2025-11-10', lfri: '2025-11-07', lthu: '2025-11-06' };
  const card = (id, date, o = {}) => ({ id, date, required: o.opt ? false : true, done: !!o.done, inToday: date === D.fri || date === D.thu, pos: o.pos ?? 0 });
  const week = o => [card('A', D.lthu, o), card('B', D.lfri, o), card('C', D.mon, o), card('D', D.tue, o), card('E', D.wed, o), card('F', D.thu, o)];
  const TABLE = [
    ['no gap: worked yesterday', { today: D.fri, last: D.thu, cards: week() }, null],
    ['1-day gap: worked Wednesday, missed Thursday only', { today: D.fri, last: D.wed, cards: week() }, null],
    ['2-day gap: worked Tuesday, missed Wed + Thu (Thursday\'s card is in Today)', { today: D.fri, last: D.tue, cards: week() }, ['E']],
    ['3-day gap: newest first', { today: D.fri, last: D.mon, cards: week() }, ['E', 'D']],
    ['across a weekend: worked Thu 11/6, back Tue (Mon = yesterday, in Today)', { today: D.tue, last: D.lthu, cards: week().filter(c => c.date <= D.tue).map(c => Object.assign(c, { inToday: c.date === D.tue || c.date === D.mon })) }, ['B']],
    ['a weekday with no board date is no class day: worked Mon, no card Tue, back Thu', { today: D.thu, last: D.mon, cards: [card('C', D.mon), card('E', D.wed)].map(c => Object.assign(c, { inToday: c.date === D.wed })) }, null],
    ['across a weekend and a day with no board date: worked Thu 11/6, no card Tue', { today: D.fri, last: D.lthu, cards: week().filter(c => c.date !== D.tue) }, ['E', 'C', 'B']],
    ['an optional card is a class day but never listed', { today: D.fri, last: D.mon, cards: week().map(c => c.id === 'E' ? Object.assign(c, { required: false }) : c) }, ['D']],
    ['everything already done', { today: D.fri, last: D.lthu, cards: week({ done: true }) }, null],
    ['one date, two cards: highest board position first (2026-11-17)', { today: D.fri, last: D.mon, cards: [...week(), Object.assign(card('E2', D.wed), { pos: -1 })] }, ['E', 'E2', 'D']],
    ['1-day gap NOT yesterday: worked Thu 11/6, missed Fri 11/7 only, back Mon (Sunday is yesterday)', { today: D.mon, last: D.lthu, cards: [card('A', D.lthu), card('B', D.lfri), Object.assign(card('C', D.mon), { inToday: true })] }, null],
    ['no saved work found (no last visit)', { today: D.fri, last: null, cards: week() }, null],
    ['a last visit of today itself (never passed in) lists nothing', { today: D.fri, last: D.fri, cards: week() }, null],
  ];
  for (const [name, input, exp] of TABLE) {
    cases++;
    let got;
    try { got = missed(JSON.parse(J(input))); } catch (e) { flag(`A "${name}" threw: ${e.message}`); continue; }
    want(J(got ? got.ids : null) === J(exp), `A "${name}": got ${J(got ? got.ids : null)}, expected ${J(exp)}`);
  }
  const gap = run('caSinceGap');
  want(J(gap([D.wed, D.mon, D.wed, D.tue], D.mon, D.fri)) === J([D.tue, D.wed]), `A caSinceGap counts each class day once, oldest first: got ${J(gap([D.wed, D.mon, D.wed, D.tue], D.mon, D.fri))}`);
  /* B. The read. */
  const STATE = ['activityDates', 'classActivities', 'activityBoard', 'activityBoardOn', 'optionalActivityIds', 'hiddenActivityIds',
    'retiredActivityIds', 'activityForMe', 'activityPins', 'activityClears', 'caOpenId', 'caSwap', 'studentPeriod', 'periodOverride', 'currentUser',
    'songLibraryIds', 'classSongIds', 'caTodoOpen', 'caFinishedOpen', '_resumeCardClosed', 'caTodayStr', 'caSinceRead', 'progressLoadFailed',
    'onClassActivityChange', 'stopCardAudio', 'scrollPaneTop', 'gateToast', 'caScrollToActivity', 'caSyncTopbar', 'caSinceLoad', 'ensureDb'];
  let saved;
  try { saved = run('[' + STATE.join(',') + ']'); } catch (e) { flag('cannot read the state it stubs: ' + e.message); return; }
  const keepFb = run('typeof window.firebase === "undefined" ? undefined : window.firebase');
  const origGet = ctx.document.getElementById;
  try {
    const calls = [];
    const docs = [{ id: D.fri }, { id: D.wed }, { id: 'junk' }];
    ctx.__q = { calls, docs };
    run(`window.firebase = { firestore: { FieldPath: { documentId: () => '__id__' } } };
      window.__fakeDb = { collection: c => { __q.calls.push('collection:' + c); return { doc: u => { __q.calls.push('doc:' + u); return { collection: s => { __q.calls.push('collection:' + s); const q = {
        where: (f, op, v) => { __q.calls.push('where:' + f + op + v); return q; }, orderBy: (f, dir) => { __q.calls.push('orderBy:' + f + ':' + dir); return q; },
        limit: n => { __q.calls.push('limit:' + n); return q; }, get: o => { __q.calls.push('get:' + J(o)); return Promise.resolve({ forEach: f => __q.docs.forEach(d => f({ id: d.id, data: () => ({ seconds: 60 }) })) }); } }; return q; } }; } }; } };
      var J = JSON.stringify;`);
    // The fake hands back today's record (and junk) as if the query let them through: the code must still drop them.
    const p = run(`caSinceQuery(__fakeDb, 'test-0', caSinceFrom(${J(D.fri)}), ${J(D.fri)})`);
    return Promise.resolve(p).then(last => {
      const from = run(`caSinceFrom(${J(D.fri)})`);
      want(from === '2025-10-31', `B the read looks back 14 days: from ${from}, expected 2025-10-31`);
      want(last === D.wed, `B the newest record BEFORE today is the last visit: got ${J(last)}, expected ${D.wed} (today's own record and a malformed id never count)`);
      const shape = J(calls);
      const expShape = J(['collection:minutes', 'doc:test-0', 'collection:days', `where:__id__>=${from}`, `where:__id__<${D.fri}`, 'get:{"source":"server"}']);
      want(shape === expShape, `B the read must be ONE query from the server: minutes/{uid}/days, id >= from, id < today, no descending order (the server refuses a descending key scan) — got ${shape}`);
      /* The cache: student A's answer never serves student B (a shared Chromebook), and a new day reads again. */
      const loads = [];
      ctx.__l = loads;
      run(`progressLoadFailed = false; caSinceLoad = (k) => { __l.push(k); caSinceRead = { key: k, state: 'loading', at: 0, last: null }; };
        currentUser = { uid: 'test-0', email: 'test0@example.com' }; caSinceRead = { key: 'test-0|${D.fri}', state: 'ok', at: 0, last: ${J(D.tue)} };`);
      want(run(`caSinceLastVisit(${J(D.fri)})`) === D.tue && loads.length === 0, `B student test-0 reads its own cached answer with no new read: got ${run(`caSinceLastVisit(${J(D.fri)})`)}, loads ${J(loads)}`);
      run(`currentUser = { uid: 'test-1', email: 'test1@example.com' };`);
      want(run(`caSinceLastVisit(${J(D.fri)})`) === null && J(loads) === J([`test-1|${D.fri}`]), `B the next student (test-1) must not get test-0's last visit and must start its own read: got ${J(loads)}`);
      run(`currentUser = { uid: 'test-0', email: 'test0@example.com' }; caSinceRead = { key: 'test-0|${D.thu}', state: 'ok', at: 0, last: ${J(D.tue)} };`);
      want(run(`caSinceLastVisit(${J(D.fri)})`) === null && loads.length === 2, `B yesterday's answer must not serve today: loads ${J(loads)}`);
      run(`progressLoadFailed = true; caSinceRead = { key: 'test-0|${D.fri}', state: 'ok', at: 0, last: ${J(D.tue)} };`);
      want(run(`caSinceLastVisit(${J(D.fri)})`) === null, 'B a failed progress load must show no group (what is done is not known)');
      run('progressLoadFailed = false;');
      return renderPart();
    }).catch(e => { flag('the read part threw — ' + e.message); restore(); });
  } catch (e) {
    flag('the read part threw — ' + e.message);
    restore();
  }
  function restore() {
    ctx.document.getElementById = origGet;
    ctx.__r = saved;
    try { run(STATE.map((k, i) => `${k} = __r[${i}]`).join('; ') + '; setLang("en");'); } catch (e) { flag('could not restore the state it stubbed: ' + e.message); }
    try { if (keepFb === undefined) run('delete window.firebase'); else { ctx.__fb = keepFb; run('window.firebase = __fb; delete window.__fb'); } run('delete window.__fakeDb'); } catch (e) { /* nothing to put back */ }
    delete ctx.__r; delete ctx.__s; delete ctx.__q; delete ctx.__l;
  }
  async function renderPart() {
    const realLoad = saved[STATE.indexOf('caSinceLoad')];
    try {
      const body = origGet('class-activities-body');
      const resume = origGet('resume-card');
      const pool = run(`(window.CLASS_ACTIVITIES || []).filter(a => a && a.kind !== 'check' && a.optional !== true && !a.teacherOnly && !caIsLibraryCard(a, {})).map(a => a.id)`);
      if (pool.length < 8) { flag(`needs 8 ordinary activities, found ${pool.length}`); return; }
      const MA = run('MODULE_MANIFEST.map(m => m.num)')[3];
      const [A, B, C, Dd, E, F, G, H] = pool;
      const TODAY = D.fri;
      const LBL = { en: { [D.mon]: 'Mon, 11/10', [D.tue]: 'Tue, 11/11', [D.wed]: 'Wed, 11/12', [D.lfri]: 'Fri, 11/7' }, es: { [D.mon]: 'lun, 10/11', [D.tue]: 'mar, 11/11', [D.wed]: 'mié, 12/11', [D.lfri]: 'vie, 7/11' } };
      // [id, date, done, optional, extra] in board order (pos = index). extra 'other' = given to other students only.
      const setUp = (cards, lang, last, today = TODAY) => {
        const board = {}, dates = {}, done = {}, opt = {}, forMe = {};
        cards.forEach(([id, date, isDone, isOpt, extra], pos) => {
          board[id] = { module: MA, pos }; if (date) dates[id] = date; if (isDone) done[id] = true; if (isOpt) opt[id] = true; if (extra === 'other') forMe[id] = false;
        });
        ctx.__s = { board, dates, done, opt, forMe, today, read: last === undefined ? null : { key: 'test-0|' + today, state: 'ok', at: 0, last } };
        run(`activityBoard = __s.board; activityBoardOn = true; activityDates = __s.dates; classActivities = __s.done; optionalActivityIds = __s.opt;
          hiddenActivityIds = {}; retiredActivityIds = {}; activityForMe = __s.forMe; activityPins = []; activityClears = {}; caOpenId = null; caSwap = null;
          studentPeriod = '4'; periodOverride = ''; currentUser = { uid: 'test-0', email: 'test0@example.com' }; songLibraryIds = {}; classSongIds = {};
          caTodoOpen = true; caFinishedOpen = false; _resumeCardClosed = false; caTodayStr = () => __s.today; caSinceRead = __s.read; progressLoadFailed = false;
          caSinceLoad = () => {}; ensureDb = () => null;
          onClassActivityChange = (id, d) => { if (d) classActivities[id] = true; else delete classActivities[id]; };
          stopCardAudio = () => {}; scrollPaneTop = () => {}; caScrollToActivity = () => {}; caSyncTopbar = () => {}; gateToast = () => {};
          setLang(${J(lang)});`);
      };
      const page = code => {
        body.innerHTML = ''; resume.innerHTML = '';
        ctx.document.getElementById = id => id === 'class-activities-body' ? body : id === 'resume-card' ? resume : origGet(id);
        try { run(code); } finally { ctx.document.getElementById = origGet; }
        renders++;
        const html = String(body.innerHTML);
        const at = s => html.indexOf(s);
        const sinceAt = at('<section class="ca-since"'), todoAt = at('<details class="ca-todo-group"'), finAt = at('<details class="ca-finished-group"'), todayAt = at('<div class="ca-today-head" role="heading" aria-level="3"><span class="ca-today-label" data-i18n="ca.startHere"');
        const cut = (from, ...ends) => { if (from < 0) return ''; const e = ends.filter(x => x > from); return html.slice(from, e.length ? Math.min(...e) : html.length); };
        const since = cut(sinceAt, todoAt, finAt);
        const ids = seg => [...seg.matchAll(/<details class="ca-card[^"]*"[^>]*data-id="([^"]+)"/g)].map(m => m[1]);
        const sinceHead = /<span class="ca-today-label" id="ca-since-lbl" data-i18n="ca.sinceTitle">([^<]*)<\/span>(?:<span class="ca-today-date">([^<]*)<\/span>)?/.exec(since);
        const note = /<p class="ca-since-note"[^>]*>([^<]*)<\/p>/.exec(since);
        const heroes = [...since.matchAll(/<details class="ca-card[^"]*ca-card--hero[^"]*"[^>]*data-id="([^"]+)"/g)].map(m => m[1]);
        const chips = Object.fromEntries([...since.matchAll(/<details class="ca-card[^"]*"[^>]*data-id="([^"]+)"[^>]*>([\s\S]*?)<\/summary>/g)].map(m => [m[1], (/<span class="ca-chip">([^<]*)<\/span>/.exec(m[2]) || [])[1] || null]));
        return { html, since: ids(since), todo: ids(cut(todoAt, finAt)), fin: ids(cut(finAt)), today: ids(cut(todayAt, sinceAt, todoAt, finAt)), all: ids(html),
          todayHtml: cut(todayAt, sinceAt, todoAt, finAt), sinceAt, todayAt, todoAt, head: sinceHead ? { text: sinceHead[1], date: sinceHead[2] || null } : null,
          note: note ? note[1] : null, heroes, chips, hero: run('caStartHereId'), sinceN: (html.match(/<section class="ca-since"/g) || []).length };
      };
      // A week: one card per weekday, two on Wednesday, today's card pending.
      const WEEK = [[A, D.lfri], [B, D.mon], [C, D.tue], [Dd, D.wed], [E, D.wed], [F, D.thu], [G, D.fri]];
      for (const lang of ['en', 'es']) {
        const T = (k, p) => run(`t(${J(k)}${p ? ', ' + J(p) : ''})`);
        // 1. Worked Monday, missed Tue/Wed/Thu: Tue + Wed cards (Thursday's is in Today), Wed first (#highest first, 2026-11-17), Start on the top one.
        setUp(WEEK, lang, D.mon); let r = page('renderClassActivities()');
        setUp(WEEK, lang); const plain = page('renderClassActivities()');
        want(J(r.since) === J([E, Dd, C]), `${lang} 3 missed: the group holds ${J(r.since)}, expected ${J([E, Dd, C])} (Wednesday's two, highest number first, then Tuesday's)`);
        want(r.head && r.head.text === T('ca.sinceTitle') && r.head.date === LBL[lang][D.mon], `${lang} 3 missed: heading ${J(r.head)}, expected ${T('ca.sinceTitle')} · ${LBL[lang][D.mon]} (the last day with saved work)`);
        want(r.note === T('ca.sinceNote', { n: 3 }).replace(/'/g, '&#39;') || r.note === T('ca.sinceNote', { n: 3 }), `${lang} 3 missed: the line reads ${J(r.note)}, expected ${J(T('ca.sinceNote', { n: 3 }))}`);
        want(J(r.heroes) === J([E]) && r.chips[Dd] === LBL[lang][D.wed] && r.chips[C] === LBL[lang][D.tue], `${lang} 3 missed: Start on the top card only (${J(r.heroes)}), each card with its own date (${J(r.chips)})`);
        want(r.todayAt >= 0 && r.todayAt < r.sinceAt && (r.todoAt < 0 || r.sinceAt < r.todoAt), `${lang} 3 missed: Today first, then the group, then the Unfinished fold (at ${r.todayAt} / ${r.sinceAt} / ${r.todoAt})`);
        want(r.todayHtml === plain.todayHtml && J(r.today) === J([G, F]), `${lang} 3 missed: Today's section must be byte-identical to the page without the group (Today ${J(r.today)}, plain ${J(plain.today)})`);
        want(!r.todo.some(id => r.since.includes(id)) && J(r.todo) === J(plain.todo.filter(id => !r.since.includes(id))), `${lang} 3 missed: a group card also shows in the Unfinished fold (fold ${J(r.todo)})`);
        want(r.all.length === new Set(r.all).size, `${lang} 3 missed: a card is drawn twice: ${J(r.all)}`);
        want(r.hero === plain.hero, `${lang} 3 missed: the hero (caStartHereId) moved from ${plain.hero} to ${r.hero} — the group is display only`);
        // 2. Nothing missed (worked Thursday): the page is byte-identical to the page with no answer at all.
        setUp(WEEK, lang, D.thu); r = page('renderClassActivities()');
        want(r.html === plain.html && r.sinceN === 0, `${lang} nothing missed: the page differs from today's page (group ${r.sinceN})`);
        // 3. A 1-day gap (worked Wednesday): no group, page identical.
        setUp(WEEK, lang, D.wed); r = page('renderClassActivities()');
        want(r.html === plain.html, `${lang} 1-day gap: the page differs from today's page`);
        // 4. Tuesday's only card was for other students: Tuesday is no class day for this student -> worked Mon, missed Wed + Thu = 2.
        const other = WEEK.map(c => c[0] === C ? [C, D.tue, false, false, 'other'] : c);
        setUp(other, lang, D.mon); r = page('renderClassActivities()');
        want(J(r.since) === J([E, Dd]) && !r.all.includes(C), `${lang} a card for other students: group ${J(r.since)}, page ${J(r.all)}; expected ${J([E, Dd])} and ${C} nowhere`);
        setUp(other.map(c => c[0] === Dd || c[0] === E ? [c[0], D.tue, false, false, 'other'] : c), lang, D.mon); r = page('renderClassActivities()');
        want(r.sinceN === 0, `${lang} only Thursday left as a class day for this student: a 1-day gap must show no group (got ${J(r.since)})`);
        // 5. An optional card in the gap stays in the fold; one card left -> the singular line.
        setUp(WEEK.map(c => c[0] === Dd || c[0] === E ? [c[0], c[1], false, true] : c), lang, D.mon); r = page('renderClassActivities()');
        want(J(r.since) === J([C]) && r.todo.includes(Dd) && r.todo.includes(E) && r.note === T('ca.sinceNote1'), `${lang} optional: group ${J(r.since)}, fold ${J(r.todo)}, line ${J(r.note)}; expected ${J([C])}, both optional cards in the fold, ${J(T('ca.sinceNote1'))}`);
        // 6. Mark the top card complete: it leaves the group for Completed; the next one gets Start.
        setUp(WEEK, lang, D.mon); r = page(`caToggleComplete(${J(Dd)})`);
        want(J(r.since) === J([E, C]) && r.fin.includes(Dd) && J(r.heroes) === J([E]) && r.note === T('ca.sinceNote', { n: 2 }), `${lang} after one is done: group ${J(r.since)}, Completed ${J(r.fin)}, Start on ${J(r.heroes)}, line ${J(r.note)}`);
        // 7. All three done: the group goes.
        setUp(WEEK.map(c => [Dd, E, C].includes(c[0]) ? [c[0], c[1], true] : c), lang, D.mon); r = page('renderClassActivities()');
        want(r.sinceN === 0 && [Dd, E, C].every(id => r.fin.includes(id)), `${lang} all done: group ${r.sinceN}, Completed ${J(r.fin)}`);
        // 8. No answer yet / a failed progress load: no group.
        setUp(WEEK, lang, null); r = page('renderClassActivities()');
        want(r.html === plain.html, `${lang} no saved work found: the page differs from today's page`);
        setUp(WEEK, lang, D.mon); run('progressLoadFailed = true'); r = page('renderClassActivities()');
        want(r.sinceN === 0, `${lang} failed progress load: a group was drawn`);
        // 9. A CAS student: every card optional, no group.
        setUp(WEEK, lang, D.mon); run(`studentPeriod = 'CAS'`); r = page('renderClassActivities()');
        want(r.sinceN === 0, `${lang} CAS: a group was drawn (every card is optional for CAS)`);
        // 10. A card cleared by the teacher for this student is not listed.
        setUp(WEEK, lang, D.mon); run(`activityClears = { 'test-0': { ${J(C)}: true } }`); r = page('renderClassActivities()');
        want(J(r.since) === J([E, Dd]), `${lang} cleared: group ${J(r.since)}, expected ${J([E, Dd])}`);
        // 11. Worked Thursday 11/6 and nothing since: across the weekend, the Friday 11/7 card is listed too, oldest last.
        setUp([[H, D.lthu], ...WEEK], lang, D.lthu); r = page('renderClassActivities()');
        want(J(r.since) === J([E, Dd, C, B, A]) && r.head && r.head.date !== null, `${lang} across a weekend: group ${J(r.since)}, expected ${J([E, Dd, C, B, A])}`);
        // 12. Away on Friday only, back on Monday: one class day missed (and not yesterday: Sunday is) -> no group, the page as today.
        const MON = [[H, D.lthu], [A, D.lfri], [B, D.mon]];
        setUp(MON, lang, D.lthu, D.mon); r = page('renderClassActivities()');
        setUp(MON, lang, undefined, D.mon); const plainMon = page('renderClassActivities()');
        want(r.html === plainMon.html && r.sinceN === 0 && r.todo.includes(A), `${lang} 1 missed day, not yesterday: group ${J(r.since)} — one missed class day must show no group, Friday's card stays in the Unfinished fold (fold ${J(r.todo)})`);
        want(plainMon.today.length === 1 && plainMon.today[0] === B, `${lang} the Monday page: Today ${J(plainMon.today)}, expected ${J([B])}`);
        /* 13. The read lands while a card is open (a deep link opened it first). The real caSinceLoad runs against the fake
           Firestore (one record: Monday). Nothing may repaint under the open card; "All activities" (the real caCloseOpen)
           then repaints, with the group. 14. The same answer with no card open paints at once. */
        const keepCss = ctx.CSS;
        if (!ctx.CSS) ctx.CSS = { escape: x => String(x) };
        ctx.__q.docs = [{ id: D.mon }];
        ctx.__realLoad = realLoad;
        const live = async fn => { ctx.document.getElementById = id => id === 'class-activities-body' ? body : id === 'resume-card' ? resume : origGet(id);
          try { return await fn(); } finally { ctx.document.getElementById = origGet; } };
        const settle = () => new Promise(res => setTimeout(res, 0));
        try {
          setUp(WEEK, lang); run(`caSinceLoad = __realLoad; ensureDb = () => window.__fakeDb;`);
          page('renderClassActivities()');
          run(`caOpenId = ${J(Dd)}`);
          body.innerHTML = 'UNDER-THE-OPEN-CARD';
          await live(async () => { run(`caSinceLastVisit(${J(TODAY)})`); await settle(); await settle(); });
          const st = run('({ state: caSinceRead && caSinceRead.state, last: caSinceRead && caSinceRead.last, wait: caSinceRepaint })');
          want(String(body.innerHTML) === 'UNDER-THE-OPEN-CARD' && st.state === 'ok' && st.last === D.mon && st.wait === true,
            `${lang} the read landing with a card open: ${J(st)}, page ${String(body.innerHTML) === 'UNDER-THE-OPEN-CARD' ? 'untouched' : 'REPAINTED under the open card'}; expected ok, ${D.mon}, a repaint waiting, the page untouched`);
          r = page('caCloseOpen()');
          want(J(r.since) === J([E, Dd, C]) && run('caSinceRepaint') === false && run('caOpenId') === null, `${lang} "All activities" after the read landed: group ${J(r.since)}, waiting ${run('caSinceRepaint')}; expected ${J([E, Dd, C])} and no repaint left waiting`);
          setUp(WEEK, lang); run(`caSinceLoad = __realLoad; ensureDb = () => window.__fakeDb;`);
          page('renderClassActivities()');
          body.innerHTML = '';
          await live(async () => { run(`caSinceLastVisit(${J(TODAY)})`); await settle(); await settle(); });
          renders++;
          const now = String(body.innerHTML);
          want(/<section class="ca-since"/.test(now) && run('caSinceRepaint') === false, `${lang} the read landing with no card open must paint the group at once (group ${/ca-since/.test(now)}, waiting ${run('caSinceRepaint')})`);
        } finally { ctx.CSS = keepCss; delete ctx.__realLoad; }
      }
    } catch (e) {
      flag('the page threw — ' + e.message);
    } finally {
      restore();
    }
    if (cases !== SINCE_CASES) flag(`ran ${cases} history cases, pinned ${SINCE_CASES}`);
    if (renders !== SINCE_RENDERS) flag(`ran ${renders} page renders, pinned ${SINCE_RENDERS} (EN + ES)`);
    if (asserts !== SINCE_ASSERTS) flag(`ran ${asserts} assertions, pinned ${SINCE_ASSERTS} — a branch stopped running (or update the pin with the change)`);
    if (!bad) ok(`1ds: ${cases} made-up histories through caSinceMissed, the real read against a fake Firestore (one query, 14 days, today never counts, keyed by student and day), and ${renders} runs of the real renderClassActivities (EN + ES): group under Today, newest first, Start on the top card, no card twice, Today byte-identical, nothing missed = the page byte-identical, other students' / optional / cleared / CAS / done / failed load handled (${asserts} assertions)`);
  }
}

export { checkOneLineDirections, checkTodayByDate, checkKeepToday, checkSinceLastVisit };
