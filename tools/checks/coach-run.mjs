/* tools/checks/coach-run.mjs — the arcade run in 1ca's sandbox: the notes decide, done screens, count-in, mic start,
   chord ranks, tone test, take saving.
   Sections: 1cx, 1ag, 1fg, 1ep, 1ck, 1cy, 1ex, 1gh.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, args, C, ok, err, head, TALLY, decodeHtmlEntities, loadConstObject, stripJsComments, jsFunctionBody } from './lib.mjs';
import { COACH_SANDBOX } from './coach-verdicts.mjs';
/* ════════════════════════════════════════════════════════════════════
   1cx. THE PITCH DETECTORS AGAINST MADE-UP TONES (2026-11-13). tools/tone-test.mjs cuts the REAL coachDetectPitch
   (coach-core.js) and the tuner's detectPitchYIN (tuner.js) out of the site, feeds them seeded tones (every note from
   the low E to the high e's 12th fret and four above, as a sine, a 6-harmonic pluck and a pluck with a weak
   fundamental, at three levels and at the YIN gate's edge, plus silence and white noise), the ways the site calls
   them (48 / 44.1 / 96 kHz; the single-note, chord and power-chord gates; a catch-up window through `end`; the
   tuner's high-e silence bar) and compares with what they read on 2026-11-13.
   An accidental edit to the pitch code fails here at the next commit, not in class. Not a spec: a deliberate change
   re-pins in the tool (--measure) with its reason. The deep listening tests stay in tools/mic-sim/.
   Source pin (Dec 7 review item 6): coachSettlePitch's target vote over the room ("overRoom", the student's own last
   note left out of the room level) still refuses a target in the same pitch class as the student's own last right
   note(s): `!sameAsOwn`. Without it a note still ringing from the last answer, an octave from the next target, passes
   as the next answer. No tool plays that case, so the line is pinned as written, with the one write that feeds it
   (`st.ownMidis = targets.slice();`, the only write to ownMidis in the arcade parts: a reset on each pluck would empty
   it; 2026-12-13 review R4-4), and the case is RUN in 1ca's loaded scripts (COACH_SANDBOX): the real coachSettlePitch,
   its onset and pitch reads stubbed, hears a right note (52), then 750 ms later a new pluck too quiet to stand out
   over the room but over the room less the student's own note; read an octave up for a target an octave up (64) it
   is refused, read as 55 for a target 55 (control) it is taken.
   ════════════════════════════════════════════════════════════════════ */
function checkSameAsOwnPin() {
  const src = stripJsComments(siteSource('coach.js', ROOT));
  const body = jsFunctionBody(src, 'coachSettlePitch') || '';
  const own = /const sameAsOwn = st\.ownMidis && st\.ownMidis\.some\(o => \(targets\[j\] - o\) % 12 === 0\);/.test(body);
  const used = /if \(\(targetStandsOut \|\| \(overRoom && !sameAsOwn\)\) &&/.test(body);
  const fed = /st\.ownMidis = targets\.slice\(\);/.test(body);
  const writes = (src.match(/\bownMidis\s*(?:[-+*\/%&|^?]{0,3}=(?!=)|:(?!:))|\bdelete\b[^;\n]*\bownMidis\b/g) || []).length;
  let ran = '';
  if (!COACH_SANDBOX) ran = "1ca's sandbox did not load, so the case was NOT run";
  else {
    try {
      ran = COACH_SANDBOX.run(`(() => {
        const keep = { on: coachOnsetTick, pr: coachPitchReadings, bg: coachBgPrev };
        try {
          let plk = null, reads = [];
          coachOnsetTick = s => { if (plk == null) return false; s.onsetT = plk; plk = null; return true; };
          coachPitchReadings = () => { const out = reads; reads = []; return out; };
          const pluck = (st, t0, lvl, bg, target, heard) => { plk = t0; coachBgPrev = bg; reads = [0, 1, 2].map(i => ({ t: t0 + 100 + 30 * i, midi: heard }));
            return coachSettlePitch(st, [target], lvl, 0, 1); };
          const bg2 = 0.5, lvl2 = COACH_STANDOUT_TARGET * bg2 * (1 + COACH_OWN_FLOOR) / 2, out = [];
          for (const next of [64, 55]) { const st = {}; out.push(pluck(st, 1000, 1, 0.01, 52, 52) + '>' + pluck(st, 1750, lvl2, bg2, next, next)); }
          return out.join(' ');
        } finally { coachOnsetTick = keep.on; coachPitchReadings = keep.pr; coachBgPrev = keep.bg; }
      })()`);
    } catch (e) { ran = 'the case threw: ' + e.message; }
  }
  const caseOk = ran === '52>null 52>55';
  if (own && used && fed && writes === 1 && caseOk) return true;
  if (!(own && used)) err("1cx: coach-core.js coachSettlePitch no longer refuses a target in the pitch class of the student's own last note on the room vote (want `const sameAsOwn = st.ownMidis && st.ownMidis.some(o => (targets[j] - o) % 12 === 0);` and `if ((targetStandsOut || (overRoom && !sameAsOwn)) &&`; Dec 7 review item 6). A deliberate change re-pins here with its reason");
  if (!fed || writes !== 1) err(`1cx: coachSettlePitch must remember the student's right note as \`st.ownMidis = targets.slice();\` and nothing else in the arcade parts may write ownMidis (found the write: ${fed}; writes to ownMidis: ${writes}, want 1). Without it, or with a reset on each pluck, !sameAsOwn refuses nothing (2026-12-13 review R4-4)`);
  if (!caseOk) err(`1cx: the real coachSettlePitch, a right note 52 then a new pluck 750 ms later that stands out only over the room less the student's own note: ${JSON.stringify(ran)}, want "52>null 52>55" (read an octave up for a target an octave up it is refused; 55 for a target 55 it is taken). The !sameAsOwn guard does not work`);
  TALLY.problems++;
  return false;
}
function checkToneTest() {
  head('1cx. The pitch detectors read made-up tones as they did (tools/tone-test.mjs)');
  const pinned = checkSameAsOwnPin();
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'tone-test.mjs')], { encoding: 'utf8', timeout: 120000 });
  const lines = (r.stdout || '').trim().split('\n');
  const last = lines[lines.length - 1] || '';
  if (r.status !== 0 || !last.startsWith('tone-test: ✓')) {
    err('tools/tone-test.mjs failed' + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/tone-test.mjs --verbose');
    TALLY.problems++;
    /* A crash prints its message on the first stderr line naming an Error; the stack's tail alone hides it. */
    const errLines = (r.stderr || '').trim().split('\n');
    const named = errLines.find(l => /^\s*(?:Uncaught )?\w*Error(?: \[\w+\])?: /.test(l)) || errLines.find(l => /\b\w*Error\b/.test(l));
    for (const l of [...lines.slice(-8), ...(named ? [named] : []), ...errLines.slice(-4).filter(l => l !== named)]) if (l) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  if (pinned) ok(last.replace(/^tone-test: ✓ — /, '') + '; coachSettlePitch keeps !sameAsOwn on the room vote (pinned, with its one ownMidis write; run: a pluck an octave from the last right note refused, 1 control taken)');
}

/* ════════════════════════════════════════════════════════════════════
   1ag. CHORD RANKS COVER BOTH GAMES' DECKS — Chord Blitz (shapes, by eye)
   and Chord Detective (the same chords, by ear) both climb: a round starts
   with only the easiest chords in the deck in play and unlocks the next
   level every N right answers. Which level a chord belongs to comes from
   ONE table, CHORD_RANK, and every deck in both games derives its levels
   from it (chordDeckLevels). So a chord added to a deck without a rank
   does not look broken — chordRankOf() falls back to 1 and it quietly
   turns up on card one, which for a partial barre is the whole point of
   the climb undone. A rank left behind for a chord no longer in any deck
   is the mirror image: dead data that reads as intentional.

   Same shape as 1x (unused DECKS/EAR_POOLS ids): both directions, exact.
   Also pins that every deck can actually reach its top level inside a
   round — raising a promote-every or shortening a round would otherwise
   strand the hardest chords where no student ever meets them.
   ════════════════════════════════════════════════════════════════════ */
function checkChordBlitzRanks() {
  head("1ag. Chord difficulty ranks cover both games' decks");
  const src = siteSource('coach.js', ROOT);
  const GAMES = [
    { decks: 'CB_DECKS', cards: 'CB_CARDS', every: 'CB_PROMOTE_EVERY', label: 'Chord Blitz' },
    { decks: 'CD_DECKS', cards: 'CD_CARDS', every: 'CD_PROMOTE_EVERY', label: 'Chord Detective' },
  ];
  let rank;
  try {
    rank = loadConstObject(src, 'CHORD_RANK');
  } catch (e) {
    err(`coach.js: ${e.message}`);
    TALLY.problems++;
    return;
  }
  let bad = 0;
  const inADeck = new Set();
  const summary = [];
  for (const g of GAMES) {
    let decks;
    try {
      /* Each is an array literal, so loadConstObject (which hunts for the
         first `{`) would read only its first deck — slice the array. */
      const m = src.match(new RegExp('const ' + g.decks + ' = (\\[[\\s\\S]*?\\n\\]);'));
      if (!m) throw new Error(`could not find "const ${g.decks} = [...]" in coach.js`);
      decks = vm.runInNewContext(`(${m[1]})`, vm.createContext({}));
    } catch (e) {
      err(`coach.js: ${e.message}`);
      TALLY.problems++; bad++;
      continue;
    }
    for (const d of decks) {
      if (!Array.isArray(d.chords)) { err(`coach.js ${g.decks}['${d.id}'] has no chords array`); TALLY.problems++; bad++; continue; }
      for (const n of d.chords) {
        inADeck.add(n);
        if (!Object.prototype.hasOwnProperty.call(rank, n)) {
          err(`coach.js CHORD_RANK has no entry for '${n}' (${g.label} deck '${d.id}') — it would silently play at level 1`);
          TALLY.problems++; bad++;
        }
      }
    }
    const CARDS = Number((src.match(new RegExp('const ' + g.cards + ' = (\\d+)')) || [])[1]);
    const EVERY = Number((src.match(new RegExp('const ' + g.every + ' = (\\d+)')) || [])[1]);
    if (!CARDS || !EVERY) { err(`coach.js: ${g.cards} / ${g.every} not found`); TALLY.problems++; bad++; continue; }
    for (const d of decks) {
      const levels = new Set((d.chords || []).map(n => rank[n]).filter(r => r != null)).size;
      if (!levels) continue;
      const needed = (levels - 1) * EVERY;
      if (needed >= CARDS) {
        err(`coach.js ${g.label} deck '${d.id}' has ${levels} levels — ${needed} right answers to top out, but a round is only ${CARDS} cards`);
        TALLY.problems++; bad++;
      }
    }
    summary.push(`${g.label} ${decks.map(d => `${d.id}:${new Set(d.chords.map(n => rank[n])).size}`).join(' ')}`);
  }
  for (const n of Object.keys(rank)) {
    if (!inADeck.has(n)) {
      err(`coach.js CHORD_RANK['${n}'] is in no Chord Blitz or Chord Detective deck — dead rank`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`${Object.keys(rank).length} chords ranked, every deck tops out inside its round (${summary.join(' | ')})`);
}

/* ════════════════════════════════════════════════════════════════════
   1fg. THE NOTES DECIDE (2026-11-25; coach-score.js coachRenderReport; the numbers: tools/mic-sim/README.md). In a classroom a
   sound lands near every beat whether or not the student played, so "On the beat" and "Played it through" came out Great for a round of
   desk taps or room noise, and two Greats made Good: the check-off gate opened with "Right notes" at Not yet. RUN, not read, in 1ca's
   loaded scripts (COACH_SANDBOX): the real coachScorePitch, coachRenderReport and the gate's own test (toggleSkill: coachSkillBest(sid)
   < COACH_GATE_MIN_LEVEL) on a real Coach-gated skill, for a signed-in made-up student (Test 0) whose saveGames is only counted. Every
   round of 4, 8 and 12 melody beats and of 8 and 16 chord beats made of right / wrong / unclear / silent beats (every count of each;
   in blocks and spread out; on the beat and 600 ms off it; a chord's unclear strums with no pitch and in the vote's grey zone), one
   sound per heard beat for the tempo, EN:
     A. "Right notes" at Not yet never opens the gate: the report is a "couldn't hear" screen or the Not yet headline, never Good or
        Great, and the skill's saved level stays under the gate's;
     B. a round with no beat read as a note (only unclear and silent beats) never gets Good or Great; when its unclear beats outnumber
        its silent ones (a sound on most beats, none readable: desk taps, room noise) it gets the "could not read" screen. Melody, and
        chord strums with no pitch; chord strums in the vote's grey zone keep level 2 by design (rule A, 2026-11-18) and are left out;
     C. a melody round with at most one right note never opens the gate (one right note among unclear ones is not "You're getting it":
        a voice or a neighbour's guitar gives a short drill its one "right" note);
     D. a "couldn't hear" screen gives no level and saves nothing: saveGames is not called and the whole games object is the same
        after the round as before it (compared as JSON); a graded round saves once, this drill's record and this skill's best and last
        say this round, and no other record moves. Every round is run twice: for a student with no history, and for one with history
        (this drill tried 3 times, this skill's saved best already Good (2), another drill, skill and game): there a couldn't-hear
        round leaves it all as it was, and a graded one never lowers the best (best = the higher of 2 and this round, last = this
        round, attempts 4); every couldn't-hear screen resets the clean-tries streak to 0 (set to 5 before each round), as before;
     the quietMost pitch line (melody, nothing wrong, over half unclear or silent) names the right-note count: All at 0, One at 1,
        Many from 2;
     E. the "could not read" screen names "Mark it anyway" exactly when the skill still waits on the Coach (gated, under the gate's
        level, not ticked, not in a locked set's read-only preview): not with no skill, not once the skill passed, not once it is
        ticked, not in a preview (toggleSkill refuses "I've got it!" there, so no gate opens); and never on the mic screen (too few
        sounds at all: the mic hint), in any round. EN and ES (the Spanish screen never shows the English tip). The card stub answers
        closest() as the page would (one .week-panel, .set-peek in a preview; class and :not(.class) selectors, anything else throws);
     F. a graded report draws one row per criterion that has a level (none for a level-0 criterion such as "no chord changes in this
        drill"), lowest level first, "Right notes" first on a tie, each with its own level (read from the HTML);
     H. a graded round in a locked set's read-only preview (Good and Great, with no history and with a saved best) still shows its
        report but saves nothing: saveGames is not called and the whole games object is unchanged (a saved level there opened the
        gate before the set unlocked);
     G. a graded round with no right note never shows a "{good} of {total}" pitch line with 0 in it (the chord one has its own
        line, needsQuietChordsNone: "sounded right on 0 of 8 beats" is no sentence; melody's needsMelodyNone: not "I only caught 0
        of 8");
   and controls, so this cannot go blind: every all-right round opens the gate, with the Great headline on the beat and Good 600 ms off
   it (the timing criteria coach, they do not fail a take). Every total is pinned. */
const NOTES_DECIDE_PIN = { rounds: 11692, pitchOne: 8408, nothingRead: 212, unread: 2932, oneRight: 1100, opened: 2990, allRight: 28, tips: 4, eCases: 12, rows: 38608, zeroRight: 1180, micScreens: 496, keptSame: 3428, bestKept: 8264, previewGraded: 4, quietMost: 408, streakReset: 6856 };
function checkCoachNotesDecide() {
  head('1fg. Listening Coach: the notes decide; "Right notes" at Not yet never opens the check-off gate, nothing read gets no level (run)');
  let bad = 0;
  const fail = m => { err('1fg: ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the Coach's report and gate were NOT run"); return; }
  const { run } = COACH_SANDBOX;
  let res;
  try {
    res = JSON.parse(run(`(function(){
      const keep = { coach, currentUser, games, saveGames, progress, lang: getLang() };
      const n = { rounds: 0, pitchOne: 0, nothingRead: 0, unread: 0, oneRight: 0, opened: 0, allRight: 0, tips: 0, eCases: 0, rows: 0, zeroRight: 0, micScreens: 0, keptSame: 0, bestKept: 0, previewGraded: 0, quietMost: 0, streakReset: 0 }, bad = [];
      try {
        setLang('en');
        const sid = SETS.flatMap(w => w.skills || []).map(s => s.id).find(id => skillIsCoachGated(id));
        if (!sid) return JSON.stringify({ err: 'no Coach-gated skill in SETS (skillIsCoachGated found none)' });
        let saves = 0;
        saveGames = () => { saves++; };
        currentUser = { uid: 'test-student-0', displayName: 'Test 0' };
        progress = {};
        const said = (html, k) => html.indexOf(t(k)) >= 0;
        const screen = html => said(html, 'coach.report.unreadMelody') || said(html, 'coach.report.unreadChords') ? 'unread'
          : said(html, 'coach.report.couldntHearMelody') || said(html, 'coach.report.couldntHearChords') ? 'couldntHear'
          : said(html, 'coach.overall.great') || said(html, 'coach.overall.greatHeard') ? 3 : said(html, 'coach.overall.good') ? 2
          : said(html, 'coach.overall.practice') ? 1 : null;
        const GREY = [0, 1, 2, 3, 5, 6], MARK_LINE = t('coach.report.markAnyway');
        /* G: every "right on {good} of {total}" line, written out with 0 right */
        const RIGHT_KEYS = ['closeQuietChords', 'closeQuietMelody', 'needsQuietChords', 'needsQuietMelody', 'quietMostMany', 'greatQuietMelody',
          'greatQuietMelodyOne', 'greatChords', 'close', 'correctPerfect', 'wrongNote', 'needsMelody'].map(k => 'coach.crit.pitch.' + k);
        const zeroLines = total => RIGHT_KEYS.map(k => t(k, { good: 0, total, rest: total, ordinal: '1st', heard: 'B', expected: 'A' }));
        /* The card as the page has it: inside one .week-panel, which has .set-peek in a locked set's read-only preview. closest()
           reads class selectors and :not(.class) as the browser does (so an inverted or changed test answers as the page would);
           any other selector throws, so the stub can never answer one it does not understand */
        const panelOf = peek => ({ classList: { contains: c => c === 'week-panel' || (!!peek && c === 'set-peek') } });
        const matches = (node, sel) => String(sel).split(',').some(one => {
          const m = one.trim();
          if (!/^(?:\\.[\\w-]+|:not\\(\\.[\\w-]+\\))+$/.test(m)) throw new Error('the 1fg card stub cannot read the selector "' + one + '"');
          return [...m.matchAll(/:not\\(\\.([\\w-]+)\\)|\\.([\\w-]+)/g)].every(x => x[1] ? !node.classList.contains(x[1]) : node.classList.contains(x[2]));
        });
        const round = (mode, states, dev, dimCls, skillIds, before, peek) => {
          const total = states.length;
          const card = { isConnected: false, closest: sel => { const panel = panelOf(peek); return matches(panel, sel) ? panel : null; } };
          coach = { mode, bpm: 60, beatMs: 1000, streakKey: 'k1fg', drillId: 'drill-1fg', skillIds, timeouts: [], card,
            slots: states.map((st, i) => ({ label: 'A', midi: 57, classes: [0, 4, 7],
              chordName: mode === 'chords' ? (i < total / 2 ? 'C' : 'G') : undefined,
              isChange: mode === 'chords' && i === total / 2,
              state: st, hit: st === 'miss' ? null : { devMs: dev, midi: st === 'wrong' ? 59 : 57, t: i * 1000 + dev,
                classes: st === 'dim' ? dimCls : st === 'wrong' ? [1, 2, 3] : [0, 4, 7] } })) };
          coach.events = coach.slots.map((s, i) => s.hit ? { t: i * 1000 + dev, slot: i } : null).filter(Boolean);
          /* before > 0: a student with history: this drill's record, this skill's best and last, another drill, skill and game */
          games = before
            ? { coach: { 'drill-1fg': { level: before, attempts: 3, at: '2026-11-01' }, 'drill-other': { level: 3, attempts: 1, at: '2026-11-02' } },
                coachSkill: { [sid]: { level: before, last: before, at: '2026-11-01' }, 'other-skill': { level: 1, last: 1, at: '2026-11-02' } },
                sd: { 'lowE:naturals': 9 } }
            : { coach: {}, coachSkill: {} };
          const pre = JSON.stringify(games);
          saves = 0;
          sessionStorage.setItem('k1fg', '5');
          const pitchCrit = coachScorePitch(), pitch = pitchCrit.level;
          coachRenderReport();
          const html = coachBody().innerHTML;
          /* F: the rows as drawn (the criterion's level class, in order) against the criteria's own levels */
          const drawn = [...html.matchAll(new RegExp('class="coach-crit-name">([^<]*)</span>[^<]*<span class="coach-lvl lvl([0-9])"', 'g'))].map(m => ({ name: m[1], level: +m[2] }));
          const want = [coachScorePitch(), coachScoreTiming(), coachScoreTempo(), coachScoreChanges(), coachScoreCompletion()]
            .map((c, i) => ({ name: c.icon + ' ' + c.name, level: c.level, i })).filter(c => c.level > 0)
            .sort((a, b) => a.level - b.level || a.i - b.i).map(c => ({ name: c.name, level: c.level }));
          /* everything but this drill's record and this skill's: no other record may move */
          const others = g => JSON.stringify(Object.assign({}, g, { coach: Object.assign({}, g.coach, { 'drill-1fg': 0 }), coachSkill: Object.assign({}, g.coachSkill, { [sid]: 0 }) }));
          return { pitch, pitchLine: pitchCrit.sentence, shown: screen(html), html, drawn, want, saves, saved: games.coachSkill[sid] ? games.coachSkill[sid].level : 0,
            last: games.coachSkill[sid] ? games.coachSkill[sid].last : null, attempts: games.coach['drill-1fg'] ? games.coach['drill-1fg'].attempts : 0,
            same: JSON.stringify(games) === pre, after: JSON.stringify(games), streak: sessionStorage.getItem('k1fg'), othersSame: others(games) === others(JSON.parse(pre)),
            gateHolds: coachSkillBest(sid) < COACH_GATE_MIN_LEVEL };
        };
        const orders = (c) => {
          const blocks = [].concat(...Object.entries(c).map(([k, m]) => Array(m).fill(k)));
          const pools = Object.entries(c).map(([k, m]) => Array(m).fill(k)), spread = [];
          while (pools.some(p => p.length)) pools.forEach(p => { if (p.length) spread.push(p.pop()); });
          return [blocks, spread];
        };
        for (const [mode, sizes] of [['melody', [4, 8, 12]], ['chords', [8, 16]]]) for (const size of sizes)
          for (let ok = 0; ok <= size; ok++) for (let wrong = 0; wrong <= size - ok; wrong++) for (let dim = 0; dim <= size - ok - wrong; dim++) {
            const miss = size - ok - wrong - dim;
            for (const states of orders({ ok, wrong, dim, miss })) for (const dev of [0, 600]) for (const dimCls of (mode === 'chords' ? [[], GREY] : [[]])) {
              const r = round(mode, states, dev, dimCls, [sid], 0);
              const what = mode + ' ' + size + ' beats [' + states.join(',') + '] ' + dev + ' ms' + (mode === 'chords' ? ' unclear ' + JSON.stringify(dimCls) : '');
              n.rounds++;
              const screenNoLevel = r.shown === 'unread' || r.shown === 'couldntHear';
              if (r.shown === null) bad.push(what + ': the report shows no headline and no "couldn\\'t hear" line');
              if (r.pitch === 1){
                n.pitchOne++;
                if (r.shown === 2 || r.shown === 3 || !r.gateHolds) bad.push('A: ' + what + ': "Right notes" is Not yet but the report says ' + r.shown + ' and the gate ' + (r.gateHolds ? 'holds' : 'OPENED'));
              }
              /* B: melody, and chord strums with no pitch (rule A: never credited). A chord round of unclear strums in the vote's grey
                 zone (3+ readings, 10-20% chord tones) keeps level 2 by design until chord takes say otherwise (rule A, 2026-11-18;
                 tools/mic-sim/README.md), so it is not held to B. */
              if (ok === 0 && wrong === 0 && (mode === 'melody' || dimCls.length === 0)){
                n.nothingRead++;
                if (r.shown === 2 || r.shown === 3 || !r.gateHolds) bad.push('B: ' + what + ': no beat was read as a note, but the report says ' + r.shown + ' and the gate ' + (r.gateHolds ? 'holds' : 'OPENED'));
                if (dim > miss && !screenNoLevel) bad.push('B: ' + what + ': sounds on most beats and none readable, but the report says ' + r.shown + ', not "couldn\\'t hear"');
              }
              if (mode === 'melody' && ok <= 1){
                n.oneRight++;
                if (!r.gateHolds) bad.push('C: ' + what + ': ' + ok + ' right note(s) opened the gate (report ' + r.shown + ')');
              }
              /* the quietMost line names the right-note count: All at 0, One at 1, Many from 2 */
              const qm = ['quietMostAll', 'quietMostOne', 'quietMostMany'].map(k => t('coach.crit.pitch.' + k, { good: ok, total: size }));
              const qi = qm.indexOf(r.pitchLine);
              if (qi >= 0){
                n.quietMost++;
                if (qi !== Math.min(ok, 2)) bad.push('quietMost: ' + what + ': ' + ok + ' right note(s), but the line is ' + ['quietMostAll', 'quietMostOne', 'quietMostMany'][qi] + ': "' + r.pitchLine + '"');
              }
              if (screenNoLevel){
                if (r.shown === 'unread') n.unread++;
                n.streakReset++;
                if (r.streak !== '0') bad.push('D: ' + what + ': a "couldn\\'t hear" screen left the clean-tries streak at ' + r.streak + ', not 0 (as before)');
                if (r.saves || !r.same) bad.push('D: ' + what + ': a "couldn\\'t hear" screen changed what is saved (saveGames ' + r.saves + ' time(s); games now ' + r.after + ')');
              } else if (r.saves !== 1 || r.saved !== r.shown || r.last !== r.shown || r.attempts !== 1 || !r.othersSame) bad.push('D: ' + what + ': a graded round (' + r.shown + ') saved ' + r.saves + ' time(s), skill best ' + r.saved + ', last ' + r.last + ', attempts ' + r.attempts + (r.othersSame ? '' : ', and another record moved'));
              if (r.shown === 'couldntHear'){
                n.micScreens++;
                if (r.html.indexOf(MARK_LINE) >= 0) bad.push('E: ' + what + ': the mic screen (too few sounds at all) names "Mark it anyway"');
              }
              /* D again, for a student with history whose saved best is already Good */
              const h = round(mode, states, dev, dimCls, [sid], 2);
              if (h.shown !== r.shown) bad.push('D: ' + what + ': with a saved best of Good the report says ' + h.shown + ', without it ' + r.shown);
              if (h.shown === 'unread' || h.shown === 'couldntHear'){
                n.keptSame++;
                n.streakReset++;
                if (h.streak !== '0') bad.push('D: ' + what + ', saved best Good: a "couldn\\'t hear" screen left the clean-tries streak at ' + h.streak + ', not 0');
                if (h.saves || !h.same) bad.push('D: ' + what + ', saved best Good: a "couldn\\'t hear" screen changed what is saved (saveGames ' + h.saves + ' time(s); games now ' + h.after + ')');
              } else {
                n.bestKept++;
                const wantBest = Math.max(2, h.shown);
                if (h.saves !== 1 || h.saved !== wantBest || h.last !== h.shown || h.attempts !== 4 || !h.othersSame) bad.push('D: ' + what + ', saved best Good: a graded round (' + h.shown + ') saved ' + h.saves + ' time(s), best ' + h.saved + ' (want ' + wantBest + '), last ' + h.last + ', attempts ' + h.attempts + ' (want 4)' + (h.othersSame ? '' : ', and another record moved'));
              }
              if (!screenNoLevel && ok === 0){
                n.zeroRight++;
                if (zeroLines(size).includes(r.pitchLine)) bad.push('G: ' + what + ': no right note, but the "Right notes" row says "' + r.pitchLine + '"');
              }
              if (!screenNoLevel){
                n.rows += r.drawn.length;
                if (JSON.stringify(r.drawn) !== JSON.stringify(r.want) || r.html.indexOf('coach-lvl lvl0') >= 0) bad.push('F: ' + what + ': the rows read ' + r.drawn.map(x => x.name + ' ' + x.level).join(', ') + '; want ' + r.want.map(x => x.name + ' ' + x.level).join(', ') + ' (one row per criterion with a level, lowest first, Right notes first on a tie)');
              }
              if (!r.gateHolds) n.opened++;
              if (ok === size){
                n.allRight++;
                if (r.gateHolds || r.shown !== (dev ? 2 : 3)) bad.push('control: ' + what + ': every beat right, but the report says ' + r.shown + ' (want ' + (dev ? 'Good: off the beat' : 'Great') + ') and the gate ' + (r.gateHolds ? 'holds' : 'opened'));
              }
            }
          }
        /* E: the "Mark it anyway" line, on a melody round of 8 unclear beats (the could-not-read screen), EN and ES: the tip in the
           page's language, never the English one on the Spanish page */
        const unclear = Array(8).fill('dim'), MARK_EN = MARK_LINE;
        for (const lang of ['en', 'es']) for (const [why, skills, before, ticked, want, peek] of [['the skill waits on the Coach', [sid], 0, false, true], ['no skill', [], 0, false, false],
          ['the skill already passed (Good)', [sid], 2, false, false], ['the skill is ticked', [sid], 0, true, false], ['the skill tried before (Not yet)', [sid], 1, false, true],
          ['the skill waits, but in a locked set\\'s read-only preview (toggleSkill refuses "I\\'ve got it!" there)', [sid], 0, false, false, true]]) {
          setLang(lang);
          const MARK = t('coach.report.markAnyway');
          progress = ticked ? { [sid]: 'gotit' } : {};
          n.eCases++;
          const r = round('melody', unclear, 0, [], skills, before, peek);
          if (r.shown !== 'unread') bad.push('E (' + lang + '): 8 unclear beats (' + why + '): the report says ' + r.shown + ', not the could-not-read screen');
          else if ((r.html.indexOf(MARK) >= 0) !== want) bad.push('E (' + lang + '): the could-not-read screen ' + (want ? 'does not name' : 'names') + ' "Mark it anyway" when ' + why);
          else if (lang === 'es' && r.html.indexOf(MARK_EN) >= 0) bad.push('E (es): the Spanish could-not-read screen shows the English tip when ' + why);
          else if (want) n.tips++;
          progress = {};
        }
        setLang('en');
        /* H: a graded round in a preview: the report shows, nothing is saved */
        for (const [dev, wantShown] of [[600, 2], [0, 3]]) for (const before of [0, 2]) {
          const r = round('melody', Array(8).fill('ok'), dev, [], [sid], before, true);
          n.previewGraded++;
          const what = 'H: an all-right round ' + dev + ' ms off in a locked set\\'s preview' + (before ? ', saved best Good' : '');
          if (r.shown !== wantShown) bad.push(what + ': the report says ' + r.shown + ', want ' + wantShown);
          if (r.saves || !r.same) bad.push(what + ': it saved (saveGames ' + r.saves + ' time(s); games now ' + r.after + ')');
        }
      } finally {
        coach = keep.coach; currentUser = keep.currentUser; games = keep.games; saveGames = keep.saveGames; progress = keep.progress; setLang(keep.lang);
        try { sessionStorage.removeItem('k1fg'); } catch(e){}
      }
      return JSON.stringify({ n, bad: bad.slice(0, 8), badCount: bad.length });
    })()`));
  } catch (e) { fail(`running the report threw (${e.message}): a coach-score.js / app/audio-ui.js function was renamed or now needs more of the page`); return; }
  if (res.err) { fail(res.err); return; }
  for (const b of res.bad) fail(b);
  if (res.badCount > res.bad.length) fail(`… and ${res.badCount - res.bad.length} more`);
  for (const [k, v] of Object.entries(NOTES_DECIDE_PIN)) if (res.n[k] !== v) fail(`${res.n[k]} ${k}, pinned ${v}: the check went partly blind (or the rounds changed: re-pin NOTES_DECIDE_PIN on purpose)`);
  if (!bad) ok(`${res.n.rounds} Coach rounds through the real report and gate: ${res.n.pitchOne} with "Right notes" at Not yet never open the gate; ${res.n.nothingRead} with no beat read as a note never get Good (sounds on most beats: "couldn't hear"); ${res.n.oneRight} melody rounds with at most one right note never open it; ${res.n.unread} "could not read" screens and every "couldn't hear" leave the saved games exactly as they were, every graded round saves once (and ${res.n.keptSame} couldn't-hear and ${res.n.bestKept} graded rounds again for a student whose best is already Good: nothing moved, the best never lowered), and the ${res.n.streakReset} couldn't-hear screens reset the clean-tries streak to 0; ${res.n.quietMost} quietMost pitch lines name the right-note count (All at 0, One at 1, Many from 2); ${res.n.rows} report rows drawn lowest first, none without a level; ${res.n.zeroRight} graded rounds with no right note never say "right on 0 of"; "Mark it anyway" named only while the skill waits (in ${res.n.tips} of ${res.n.eCases} cases, as wanted in all ${res.n.eCases}), never on the ${res.n.micScreens} mic screens; ${res.n.previewGraded} graded rounds in a read-only preview show their report and save nothing; controls: ${res.n.allRight} all-right rounds open it, Great on the beat and Good off it (${res.n.opened} rounds open it in all)`);
}

/* ════════════════════════════════════════════════════════════════════
   1ep, A CLAMPED STEP NAMED AS 10 (2026-11-16: the sweep ratchet after three copies of one fault, Change Up in 8498f24 and Strum Hero
   and Strum Radar in b21fc07). Their done screens said "+10 BPM", "try it 10 BPM faster" or "−10 BPM" one 5 BPM step from the end of
   the tempo range, where the game's Again function clamps and moves 5, and showed a step button that did nothing at the end itself.
   RUN, not read, in 1ca's loaded scripts (COACH_SANDBOX; Change Up and Power Chord Switch through 1ck's own done-screen helper). For
   every arcade game whose done screen offers a step (Change Up; Power Chord Switch as a pair and as a song switch; Strum Hero and Strum
   Radar on each pattern; Riff Runner's speed levels on each song, at every unlock state), every tempo the game can reach (found by
   pressing the setup's own tempo buttons, slider or speed levels, and every tempo an Again button lands on) is taken to its done screen
   in each outcome that changes the advice, and exactly at each score line where the advice steps, EN and ES. Each Again button's
   onclick is run as the page runs it (the attribute entity-decoded), through the game's REAL start, and the tempo read is the one the
   game then plays: cc.stageBpms[0] after ccStart (Change Up, Power Chord Switch), 60 / spb after shStart / rnStart, 60000 / beatMs after
   srStart. The mic is the only thing stubbed: coachStream is a stub stream, coachAcquireMic / coachEnsureRunning resolve at once,
   coachClose, micRecShouldAsk, ccBeginStage, coachCountIn and srLoop do nothing, so a start runs up to its count-in. The game state, the
   stubs, the mic flag and the session are put back after each call. Then:
     - a label with a sign (+N / −N, with or without "BPM") names the change the call makes; a label with a bare number ("Again at N")
       names the tempo it plays; a label with no number, arrow or sign ("Play again") keeps the tempo; a step button changes the
       tempo, the way its arrow (⬆ / ⬇) or its sign says; it changes nothing else of the game (pattern, chords, switch speed, song,
       mode: every plain field of the game's setup state). A button's aria-label and title are read by the same rules;
     - Power Chord Switch's done row: its readout (#cc-done-bpm) and its Again (#cc-done-again) are on the screen and name the tempo
       Again plays; each −5 / +5 press (ccDoneNudge) moves the row by its label, clamped to the setup's own range, and after it the
       readout and the Again label name the tempo Again then plays;
     - an Again call shown on any other screen of the same game, that would change the tempo here, has its button here;
     - every advice line is a known key (ADVICE: up, down, top, bottom, same; a line that matches none fails, "add its key");
       exactly one button is lit; a step line lights a button that goes that way and each "N BPM" in it is exactly that step; in any
       other line "N BPM" is the tempo played and the lit button keeps it; a step line is shown only where the game can step that way;
       a top (bottom) line only where nothing goes up (down); and the outcome that steps up (or down) when it can says so whenever this
       screen can;
     - every other "N BPM" on the screen (text, aria-label, title, aria-valuetext) is the tempo played, a tempo a button plays, a
       round's or a speed level's own tempo; the "new speed level unlocked" line names the tempo ⬆ plays;
     - no {placeholder} is left on the screen.
   The source scan (siteSource 'coach.js' and 'app.js'): every onclick="...Again(" belongs to a game swept here or to NOT_STEPPED, and
   every <button> whose label starts with an arrow (⬆ ⬇) or a sign (+N, −N), or uses a step label (STEP_KEYS), calls a swept Again,
   the done-row stepper or a setup tempo control. A step drawn any other way (no arrow, no sign, no step label, not named ...Again) is
   not seen by the scan.
   Limits: a word that gives the direction inside a sentence (a Spanish "sube" for "baja") is not read: lines are matched by key. The
   screens are drawn with no earlier best, so a best-today line naming an older tempo is not drawn. Song switches are drawn with the same
   score in every round, so 10 of 21 (the highest score under 50%, reachable only with rounds that differ) is not drawn: 9 of 21 is.
   What a step does to anything but the game's state (a saved best, a localStorage setting) is not read, nor which chords a random
   loop draws for the next game.
   1ck keeps its named cases (Change Up at 140, 135, 130, 50, 45 and 40; Power Chord Switch at its top and one step below, with live
   slow-downs, Next-round presses, the firmer hint and Stops); this is the sweep over every reachable tempo of every game. Totals pinned. */
async function checkClampedSteps() {
  head('1ep. Arcade done screens: every step button and advice line names the step the game really takes, at every tempo (run)');
  let bad = 0;
  const fail = m => { err('1ep: ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX || !COACH_SANDBOX.ccDoneScreen) { fail("1ca / 1ck's sandbox did not load, so the done-screen steps were NOT checked"); return; }
  const { run, els, ccDoneScreen } = COACH_SANDBOX;
  const dec = s => decodeHtmlEntities(String(s).replace(/&minus;/g, '−').replace(/&apos;/g, "'"));
  const plain = s => dec(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const sgn = n => (n > 0 ? '+' : '') + n;
  /* A label is read by its sign: "+5", "−10 BPM" are steps; a bare number ("Again at 60", "Again from 30 BPM") is a tempo. A dash that
     is not a minus (– — ‒ before a number) is reported, not guessed. */
  const readLabel = s => { const d = /([‐-―])\s*(\d+)/.exec(s); if (d) return { badSign: d[1], n: +d[2] };
    const m = /([+−-])\s*(\d+)/.exec(s); if (m) return { step: (m[1] === '+' ? 1 : -1) * +m[2] };
    const a = /(\d+)/.exec(s); return a ? { tempo: +a[1] } : {}; };
  const said = r => r.step != null ? `read as a step of ${sgn(r.step)}` : r.tempo != null ? `read as the tempo ${r.tempo}` : 'no number';
  const attrs = tag => [...tag.matchAll(/\b(aria-label|title|aria-valuetext)="([^"]*)"/g)].map(m => [m[1], dec(m[2])]);
  /* Every advice line the five games show, by key. up / down: the step lines ("Level up", "Drop N BPM"). top / bottom: a line that says
     the tempo cannot go higher / lower (no line says "lower" today: at the lowest tempo the games say games.cc.advice.tryAgainSteady,
     games.radar.advice.zeroFloor or games.riff.advice.zeroHearIt, true at any tempo; the outcome rule holds them to the lowest tempo).
     same: every other line, which keeps the tempo. A line that matches none of them fails. Each value is matched whole, its
     placeholders as .+? */
  const ADVICE = {
    up: ['games.cc.advice.great', 'games.pw.advice.great', 'games.sh.advice.three', 'games.radar.advice.three', 'games.riff.advice.threeMore'],
    down: ['games.cc.advice.low', 'games.pw.advice.low', 'games.sh.advice.zero', 'games.radar.advice.zero', 'games.riff.advice.zeroSlower'],
    top: ['games.pw.advice.top', 'games.radar.advice.threeTop', 'games.riff.advice.threeMax'],
    bottom: [],
    same: ['games.cc.advice.stoppedEarly', 'games.cc.advice.stopped', 'games.pw.advice.firmer', 'games.pw.advice.practiceWorst', 'games.cc.advice.practiceWorst',
      'games.cc.advice.tryAgainSteady', 'games.sh.advice.two', 'games.sh.advice.one', 'games.radar.advice.two', 'games.radar.advice.one',
      'games.radar.advice.zeroFloor', 'games.riff.advice.two', 'games.riff.advice.one', 'games.riff.advice.zeroHearIt'] };
  const classRes = {};
  const classOf = (lang, adv) => {
    if (!classRes[lang]) {
      const tpl = JSON.parse(run(`(function(){ const P = ${JSON.stringify(ADVICE)}, o = {}; for (const d of Object.keys(P)) o[d] = P[d].map(k => [k, t(k)]); return JSON.stringify(o); })()`));
      classRes[lang] = Object.entries(tpl).flatMap(([d, list]) => list.map(([k, s]) => {
        if (s === k) fail(`ADVICE.${d} names ${k}, which i18n.js does not define`);
        const src = s.replace(/\s+/g, ' ').trim().split(/\{\w+\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?');
        return [d, new RegExp('^' + src + '$')];
      }));
    }
    const hit = classRes[lang].find(([, re]) => re.test(adv));
    return hit ? hit[0] : 'unknown';
  };
  /* Each game: its done-screen body; its Again function (onclick prefix); its start; the tempo the start plays (bpm); the state; the tempo
     it was played at (base); the value the setup moves (val); the setup's tempo controls; the done row's own stepper (Power Chord
     Switch); the round / level tempos the screen may name. */
  const CC = { body: 'cc-body', again: /^ccAgain\(/, start: 'ccStart', bpm: 'cc.stageBpms[0]', state: 'cc', val: 'cc.bpm', setupCtl: /^cc(NudgeBpm|SetBpm)\(/, tempos: '(cc.stageLog || []).map(s => s.bpm)' };
  const G = {
    cu: { ...CC, name: 'Change Up', base: 'cc.bpm' },
    pwPair: { ...CC, name: 'Power Chord Switch (a pair)', base: 'ccDonePlayedBpm()', stepper: /^ccDoneNudge\(/ },
    pwSong: { ...CC, name: 'Power Chord Switch (a song switch)', base: 'ccDonePlayedBpm()', stepper: /^ccDoneNudge\(/ },
    sh: { name: 'Strum Hero', body: 'sh-body', again: /^shAgain\(/, start: 'shStart', bpm: 'Math.round(60 / sh.spb)', state: 'sh', base: 'sh.bpm', val: 'sh.bpm', setupCtl: /^shNudgeBpm\(/, tempos: '[]' },
    sr: { name: 'Strum Radar', body: 'sr-body', again: /^srAgain\(/, start: 'srStart', bpm: 'Math.round(60000 / sr.beatMs)', state: 'sr', base: 'sr.bpm', val: 'sr.bpm', setupCtl: /^srNudgeBpm\(/, tempos: '[]' },
    rn: { name: 'Riff Runner', body: 'rn-body', again: /^rnAgain\(/, start: 'rnStart', bpm: 'Math.round(60 / rn.spb)', state: 'rn', base: 'rnTierBpm(RN_SONGS[rn.songIdx], rn.tier)', val: 'rn.tier', setupCtl: /^rnPickTier\(/, tempos: '[0, 1, 2].map(k => rnTierBpm(RN_SONGS[rn.songIdx], k))' },
  };
  /* Done-screen replay buttons in the arcade and the drills that are NOT tempo steps (checked by reading each one, 2026-11-16). Finger
     Gym (fgPick), Note Runner (nrPick / nrPlayAdaptive) and Note Hunt (fretSetLevel) pick a level by its number and have no ...Again(
     button, so the scan below does not meet them. */
  const NOT_STEPPED = {
    rnw: "Riff Runner's Wait Mode: rnwAgain() plays the same riff again, untimed: no tempo, no step",
    nc: 'Note Call (app/drills-call.js): ncAgain(key, lv) restarts the same level it names; nothing is stepped or clamped' };
  /* Buttons that look like steps (an arrow or a sign) but are not on a done screen, each read 2026-11-16: the scan accepts these
     handlers, and fails when one is no longer found (stale). */
  const OTHER_STEPPERS = {
    coachNudgeBpm: "the Listening Coach's setup tempo (−5 / +5): a setup stepper, not a done-screen step",
    ccLiveBpm: "Power Chord Switch's play screen: the live tempo −5 / +5 (1ca runs it: it holds 30..140 and keeps the beat)",
    ccNudgeNext: "a song switch's play screen: the Next round −5 / +5 (1ca runs it)",
    downloadRec: 'Record Yourself: ⬇ is the download icon, not a step' };
  const STEP_KEYS = ['games.common.bpmUp10', 'games.common.bpmDown10', 'games.riff.fasterButton', 'games.riff.slowerButton'];
  const prefixOf = re => /\^(\w+)Again/.exec(re.source)[1];
  const swept = new Set(Object.values(G).map(g => prefixOf(g.again)));
  const stepHandlers = [...Object.values(G).flatMap(g => [g.again, g.setupCtl, g.stepper].filter(Boolean))];
  const tot = {};
  for (const k of Object.keys(G)) tot[k] = { tempos: 0, screens: 0, buttons: 0, adviceNums: 0, probes: 0, setupCtls: 0, fields: 0, stepperPresses: 0, otherNums: 0, attrNums: 0 };
  const scan = { prefixes: 0, stepButtons: 0 };
  /* 1. The scan: every ...Again( onclick, and every <button> element whose label starts with an arrow or a sign or uses a step label. The
     opening tag ends at the first ">" outside a ${...}, so a tag or a label may run over several lines. */
  try {
    const found = new Map(), otherSeen = new Set();
    for (const name of ['coach.js', 'app.js']) {
      const src = siteSource(name, ROOT);
      for (const m of src.matchAll(/onclick="(\w+?)Again\(/g)) found.set(m[1], name);
      for (let i = src.indexOf('<button'); i >= 0; i = src.indexOf('<button', i + 7)) {
        let j = i, depth = 0;
        for (; j < src.length; j++) {
          if (src[j] === '$' && src[j + 1] === '{') { depth++; j++; continue; }
          if (src[j] === '}' && depth > 0) { depth--; continue; }
          if (src[j] === '>' && depth === 0) break;
        }
        const end = src.indexOf('</button>', j);
        if (end < 0) continue;
        const tag = src.slice(i, j + 1), label = src.slice(j + 1, end).trim();
        const head = dec(label.replace(/^\$\{[^}]*\?\s*['`]/, '')).trim();
        const keys = STEP_KEYS.filter(k => label.includes(`'${k}'`));
        if (!(keys.length || /^[⬆⬇]/.test(head) || /^[+−-]\s*(\d|\$\{)/.test(head))) continue;
        scan.stepButtons++;
        const oc = (/\bonclick="([^"]*)"/.exec(tag) || [])[1] || '';
        const fn = (/^(\w+)\(/.exec(oc) || [])[1];
        if (fn in OTHER_STEPPERS) { otherSeen.add(fn); continue; }
        if (!stepHandlers.some(re => re.test(oc)))
          fail(`${name}: the step-looking button "${label.replace(/\s+/g, ' ').slice(0, 90)}"${keys.length ? ` (${keys.join(', ')})` : ''} calls ${oc ? `"${oc.slice(0, 60)}"` : 'nothing (no onclick)'}, which is not the Again of a game 1ep sweeps, the done-row stepper or a setup tempo control: add the game to 1ep's G, or draw it another way`);
      }
    }
    for (const [p, name] of found) if (!swept.has(p) && !(p in NOT_STEPPED))
      fail(`${name}: onclick="${p}Again(" is a done-screen Again 1ep does not sweep. Add the game to 1ep's G (its done screen, range and outcomes), or to NOT_STEPPED with the reason it has no step`);
    for (const p of [...swept, ...Object.keys(NOT_STEPPED)]) if (!found.has(p)) fail(`${p}Again( is listed in 1ep (${swept.has(p) ? 'G' : 'NOT_STEPPED'}) but no onclick in the arcade or the drills calls it: the list is stale`);
    for (const f of Object.keys(OTHER_STEPPERS)) if (!otherSeen.has(f)) fail(`OTHER_STEPPERS lists ${f}, but no step-looking button calls it any more: the list is stale`);
    scan.prefixes = found.size;
  } catch (e) { fail(`the source scan threw (${e.message})`); }
  /* Runs one onclick as the page would, awaits the game's start (the real one, mic stubbed; stub: true for the setup walk), and returns
     [tempo played, val, the plain fields read right after the click (before the start's own awaits), extra]. With preset, the plain
     fields are first set back to what the setup picked (1ck's helper runs ccAgain while it draws). Everything is put back after. */
  const LATE = Symbol('late');
  const call = async (g, code, fields, extra = 'null', preset = null, stub = false) => {
    run(`globalThis.__epc = { ref: ${g.state}, ss: JSON.stringify(sessionStorage._d), st: ${g.start}, p: null, live: window.coachMicLive,
        cs: coachStream, am: coachAcquireMic, ce: coachEnsureRunning, cl: coachClose, ask: micRecShouldAsk, bs: ccBeginStage, ci: coachCountIn, sl: srLoop };
      __epc.keep = Object.assign({}, __epc.ref);
      ${stub ? `${g.start} = () => {};` : `${g.start} = (...a) => (__epc.p = __epc.st(...a));`}
      coachStream = { getTracks: () => [], getAudioTracks: () => [] }; coachAcquireMic = async () => true; coachEnsureRunning = async () => {};
      coachClose = () => {}; micRecShouldAsk = () => false; ccBeginStage = () => {}; coachCountIn = () => {}; srLoop = () => {};`);
    try {
      try { run(`${preset ? `${JSON.stringify(fields)}.forEach((f, i) => { ${g.state}[f] = ${JSON.stringify(preset)}[i]; });` : ''} ${code};
        __epc.f = ${JSON.stringify(fields)}.map(f => ${g.state}[f]);`);
        /* a start that waits on something the stubs never resolve is reported, not waited on for ever */
        let tm; const late = new Promise(r => { tm = setTimeout(() => r(LATE), 2000); });
        const v = await Promise.race([run('__epc.p'), late]); clearTimeout(tm);
        if (v === LATE) return [NaN, NaN, null, null, "the game's start did not finish within 2 s (it waits on something 1ep's mic stubs do not resolve)"];
      } catch (e) { return [NaN, NaN, null, null, String(e && e.message || e)]; }
      return run(`[${g.bpm}, ${g.val}, __epc.f, ${extra}]`);
    } finally {
      run(`${g.start} = __epc.st; coachStream = __epc.cs; coachAcquireMic = __epc.am; coachEnsureRunning = __epc.ce; coachClose = __epc.cl;
        micRecShouldAsk = __epc.ask; ccBeginStage = __epc.bs; coachCountIn = __epc.ci; srLoop = __epc.sl; window.coachMicLive = __epc.live;
        ${g.state} = __epc.ref; for (const k of Object.keys(__epc.ref)) if (!(k in __epc.keep)) delete __epc.ref[k]; Object.assign(__epc.ref, __epc.keep);
        sessionStorage._d = JSON.parse(__epc.ss);`);
    }
  };
  const onclicksOf = (html, re) => [...html.matchAll(/\bon(?:click|input)="([^"]*)"/g)].map(m => dec(m[1])).filter(c => re.test(c));
  /* Every value the setup's own controls reach from where it opens, and the game's plain setup fields (what a step must not change).
     setupFields: the values the student picked on the setup (pattern, chords, switch speed, song...), read right after it, before any
     done screen is drawn (1ck's helper itself runs ccAgain while drawing, so the done state is not a clean reference). */
  const fieldsOf = {}, range = {};
  let setupFields = [];
  const reach = async (k, g, setupCode) => {
    run(setupCode);
    const html = els[g.body].innerHTML;
    const valKey = g.val.split('.')[1];
    fieldsOf[k] = fieldsOf[k] || JSON.parse(run(`JSON.stringify(Object.keys(${g.state}).filter(f => f !== 'phase' && f !== ${JSON.stringify(valKey)} && (${g.state}[f] === null || typeof ${g.state}[f] !== 'object')))`));
    setupFields = JSON.parse(run(`JSON.stringify(${JSON.stringify(fieldsOf[k])}.map(f => ${g.state}[f]))`));
    tot[k].fields = fieldsOf[k].length;
    const ctls = [...new Set(onclicksOf(html, g.setupCtl))];
    const slider = /<input type="range"[^>]*\bmin="(\d+)"[^>]*\bmax="(\d+)"[^>]*\bstep="(\d+)"[^>]*\boninput="([^"]*this\.value[^"]*)"/.exec(html);
    const moves = ctls.filter(c => !/this\.value/.test(c));
    tot[k].setupCtls = Math.max(tot[k].setupCtls, moves.length + (slider ? 1 : 0));
    if (slider) for (let v = +slider[1]; v <= +slider[2]; v += +slider[3]) moves.push(dec(slider[4]).replace(/this\.value/g, JSON.stringify(String(v))));
    const start = +run(g.val), seen = new Set([start]), q = [start];
    const gs = { ...g, bpm: g.val };
    while (q.length) {
      const v = q.shift();
      for (const m of moves) {
        const w = +(await call(gs, `${g.val} = ${v}; ${m}`, [], 'null', null, true))[1];
        if (!seen.has(w)) { seen.add(w); q.push(w); }
      }
    }
    const vals = [...seen].sort((a, b) => a - b);
    if (k !== 'rn') range[k] = [vals[0], vals[vals.length - 1]];
    return vals;
  };
  /* One done screen, already drawn: the checks that need only this screen. The rest (missing buttons, top / bottom, step lines and
     outcomes, which need every call the game has) run in part 3. Advice lines no ADVICE key matches are reported once each, at the end. */
  const steps = {}, unknownAdvice = new Map();
  const screen = async (k, g, what, lang) => {
    tot[k].screens++;
    const html = els[g.body].innerHTML, txt = plain(html);
    const base = +run(g.base);
    const before = setupFields;
    const tagged = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
      .map(m => ({ onclick: dec((/\bonclick="([^"]*)"/.exec(m[1]) || [])[1] || ''), lit: /\bclass="[^"]*\bcoach-start\b/.test(m[1]), label: plain(m[2]), attrs: attrs(m[1]) }));
    const btns = tagged.filter(b => g.again.test(b.onclick));
    const res = { base, deltas: [], lit: null, cls: 'same', adv: '' };
    if (!btns.length) { fail(`${g.name}, ${what} (${lang}): the done screen has no Again button`); return res; }
    const landings = new Set([base]);
    const where = `${g.name}, ${what} (${lang})`;
    for (const b of btns) {
      tot[k].buttons++;
      const [landed, val, after, , thrown] = await call(g, b.onclick, fieldsOf[k], 'null', setupFields), delta = landed - base;
      Object.assign(b, { landed, delta, val });
      if (thrown) { fail(`${where}: "${b.label}" (${b.onclick}) throws when the game starts: ${thrown}`); continue; }
      landings.add(landed);
      if (!Number.isFinite(landed)) { fail(`${where}: after "${b.label}" (${b.onclick}) the game plays no tempo (${landed})`); continue; }
      const changed = fieldsOf[k].filter((f, i) => after[i] !== before[i]);
      if (changed.length) fail(`${where}: "${b.label}" (${b.onclick}) also changes ${changed.map(f => `${f} ${JSON.stringify(before[fieldsOf[k].indexOf(f)])} → ${JSON.stringify(after[fieldsOf[k].indexOf(f)])}`).join(', ')}`);
      const r = readLabel(b.label);
      if (r.badSign) fail(`${where}: the button "${b.label}" (${b.onclick}) puts "${r.badSign}" (U+${r.badSign.codePointAt(0).toString(16).toUpperCase()}) before ${r.n}: 1ep reads only + − - as a sign, so it cannot tell a step from a tempo (write − or -)`);
      if (r.step != null && r.step !== delta) fail(`${where}: the button "${b.label}" (${b.onclick}; ${said(r)}) moves the tempo by ${sgn(delta)} (${base} → ${landed})`);
      if (r.tempo != null && r.tempo !== landed) fail(`${where}: the button "${b.label}" (${b.onclick}; ${said(r)}) plays at ${landed} BPM`);
      for (const [an, av] of b.attrs) {
        const ra = readLabel(av);
        if (ra.step != null || ra.tempo != null) tot[k].attrNums++;
        if (ra.step != null && ra.step !== delta) fail(`${where}: the ${an} "${av}" of "${b.label}" (${b.onclick}; ${said(ra)}) but it moves the tempo by ${sgn(delta)}`);
        if (ra.tempo != null && ra.tempo !== landed) fail(`${where}: the ${an} "${av}" of "${b.label}" (${b.onclick}; ${said(ra)}) but it plays at ${landed} BPM`);
      }
      const arrow = b.label.includes('⬆') ? 1 : b.label.includes('⬇') ? -1 : 0, sign = r.step != null ? Math.sign(r.step) : 0;
      if (r.tempo == null && !arrow && !sign && !r.badSign) {
        /* no number, arrow or sign ("Play again"): a button that keeps the tempo */
        if (delta !== 0) fail(`${where}: the button "${b.label}" (${b.onclick}) names no step but moves the tempo by ${sgn(delta)} (${base} → ${landed})`);
      } else if (r.tempo == null && !r.badSign) {
        steps[k].add(b.onclick);
        if (delta === 0) fail(`${where}: the step button "${b.label}" (${b.onclick}) is shown but leaves the tempo at ${base}`);
        if (arrow && sign && arrow !== sign) fail(`${where}: the button "${b.label}" points ${arrow > 0 ? 'up' : 'down'} but its sign says ${sign > 0 ? '+' : '−'}`);
        else if (delta !== 0 && Math.sign(delta) !== (arrow || sign)) fail(`${where}: the button "${b.label}" says ${(arrow || sign) > 0 ? 'up' : 'down'} and moves the tempo by ${sgn(delta)}`);
      }
      res.deltas.push(delta);
    }
    const lits = btns.filter(b => b.lit);
    if (lits.length !== 1) fail(`${where}: ${lits.length} Again buttons are lit (${lits.map(b => b.label).join(' / ')}), want 1`);
    const lit = res.lit = lits[0] || null;
    /* Power Chord Switch's done row: the readout and the Again it updates are on the screen and name the tempo Again plays; then each
       −5 / +5 press, the readout and the Again label after it, and the tempo Again then plays. */
    if (g.stepper && lit) {
      for (const id of ['cc-done-bpm', 'cc-done-again']) if (!html.includes(`id="${id}"`)) fail(`${where}: the done row has no #${id}, which ccDoneNudge updates: a press would not change what the student sees`);
      const ro0 = /id="cc-done-bpm">(\d+) BPM</.exec(html);
      if (!ro0 || +ro0[1] !== lit.landed) fail(`${where}: the done row shows ${ro0 ? ro0[1] + ' BPM' : 'no tempo'}, but "${lit.label}" plays ${lit.landed}`);
      for (const sb of tagged.filter(b => g.stepper.test(b.onclick))) {
        tot[k].stepperPresses++;
        const r = readLabel(sb.label), [lo, hi] = range[k];
        const [landed, , , out, thrown] = await call(g, `globalThis.__ep = [cc.nextBpm]; ${sb.onclick}; __ep.push(cc.nextBpm, document.getElementById('cc-done-bpm').textContent, document.getElementById('cc-done-again').innerHTML); ${lit.onclick}`, [], '__ep');
        if (thrown) { fail(`${where}: the done row's "${sb.label}" (${sb.onclick}) then Again throws: ${thrown}`); continue; }
        const [from, to, ro, againHtml] = out, want2 = r.step == null ? NaN : Math.min(hi, Math.max(lo, from + r.step));
        if (to !== want2) fail(`${where}: the done row's "${sb.label}" (${sb.onclick}; ${said(r)}) moves the row ${from} → ${to}, want ${want2} (the setup's range is ${lo}..${hi})`);
        const roN = (/(\d+)/.exec(ro || '') || [])[1], agN = (readLabel(plain(againHtml || '')).tempo);
        if (+roN !== landed) fail(`${where}: after "${sb.label}" the done row shows "${ro}" but Again then plays ${landed}`);
        if (agN !== landed) fail(`${where}: after "${sb.label}" the Again button says "${plain(againHtml || '')}" but plays ${landed}`);
        res.deltas.push(landed - base);
        landings.add(landed);
      }
    }
    /* the advice line */
    const adv = res.adv = plain((/class="coach-crit-note">([\s\S]*?)<\/div>/.exec(html) || [])[1] || '');
    if (!adv) fail(`${where}: no advice line`);
    const nums = [...adv.matchAll(/(\d+)\s*BPM/g)].map(m => +m[1]);
    tot[k].adviceNums += nums.length;
    const cls = res.cls = classOf(lang, adv);
    if (cls === 'unknown') {
      const u = `${g.name} (${lang}): "${adv.replace(/\d+/g, 'N')}"`;   // one report per sentence, whatever number it holds
      unknownAdvice.set(u, unknownAdvice.get(u) || { n: 0, what });
      unknownAdvice.get(u).n++;
    } else if (lit) {
      const step = cls === 'up' || cls === 'down';
      for (const n of nums) if (step ? Math.abs(lit.delta) !== n : n !== base)
        fail(`${where}: the advice "${adv}" names ${n} BPM; ${step ? `the step it lights, "${lit.label}", moves the tempo by ${sgn(lit.delta)}` : `it is not a step line, and the tempo played is ${base}`}`);
      if (cls === 'up' ? !(lit.delta > 0) : cls === 'down' ? !(lit.delta < 0) : lit.delta !== 0)
        fail(`${where}: the advice "${adv}" (${step ? 'a step ' + cls : 'keeps the tempo'}) lights "${lit.label}", which moves the tempo by ${sgn(lit.delta)}`);
    }
    /* every other "N BPM" on the screen: the text outside the buttons and the advice line, and the aria-label / title / aria-valuetext of
       every element that is not an Again button (theirs were read with the button) */
    const okTempos = new Set([...landings, ...JSON.parse(run(`JSON.stringify(${g.tempos})`))]);
    const badTempo = (n, how) => fail(`${where}: ${how} names ${n} BPM, which is neither the tempo played (${base}), a tempo a button plays (${[...landings].join(', ')}) nor a round's or level's own tempo`);
    const rest = html.replace(/<button\b[\s\S]*?<\/button>/g, ' ').replace(/class="coach-crit-note">[\s\S]*?<\/div>/, '>');
    for (const m of plain(rest).matchAll(/(\d+)\s*BPM/g)) { tot[k].otherNums++; if (!okTempos.has(+m[1])) badTempo(m[1], 'the screen'); }
    for (const m of html.matchAll(/<(\w+)\b([^>]*)>/g)) {
      if (m[1] === 'button' && g.again.test(dec((/\bonclick="([^"]*)"/.exec(m[2]) || [])[1] || ''))) continue;
      for (const [an, av] of attrs(m[2])) for (const x of av.matchAll(/(\d+)\s*BPM/g)) { tot[k].attrNums++; if (!okTempos.has(+x[1])) badTempo(x[1], `the ${an} "${av}" of a <${m[1]}>`); }
    }
    const unlock = /id="rn-unlock">([\s\S]*?)<\/div>/.exec(html), upB = btns.find(b => b.delta > 0);
    if (unlock && /\d+\s*BPM/.test(plain(unlock[1]))) {
      const n = +/(\d+)\s*BPM/.exec(plain(unlock[1]))[1];
      if (!upB || upB.landed !== n) fail(`${where}: "${plain(unlock[1])}" names ${n} BPM for the new level, but ${upB ? `"${upB.label}" plays ${upB.landed}` : 'no button goes up to it'}`);
    }
    const ph = /\{\w+\}/.exec(txt);
    if (ph) fail(`${where}: the done screen shows an unfilled placeholder "${ph[0]}"`);
    res.btns = btns;
    return res;
  };
  /* 2. The sweep: [game, setup code, outcomes [name, data, the way the advice steps when it can], draw, sub, open?]. */
  const cases = [];
  const keepSs = run('JSON.stringify(sessionStorage._d)'), keepRn = run('JSON.stringify(games.rn === undefined ? null : games.rn)'), keepLang = run('getLang()');
  try {
    const ladderIdx = +run(`(ccSetup('power'), ccProgs().findIndex(p => p.ladder))`);
    if (!(ladderIdx >= 0)) fail('no Power Chord Switch song switch (ccProgs().findIndex(p => p.ladder)) — its done screens were NOT swept');
    /* Change Up / Power Chord Switch: 85% and over steps up, under 50% steps down. 13 of 15 is the lowest score over the 85% line, 7 of
       15 the highest under 50%. A song switch (drawn with the same score each round): 6 of 7 a round (18 of 21) is the lowest over 85%;
       3 of 7 a round (9 of 21) is under 50% (10 of 21, the highest, needs rounds that differ: a stated limit above). */
    const CCO = [['all right', 15, 'up'], ['13 of 15 right', 13, 'up'], ['10 of 15 right', 10, null], ['7 of 15 right', 7, 'down'], ['3 of 15 right', 3, 'down']];
    const ccDraw = (mode, ladder) => (v, [, ok], lang) => { run('globalThis.__epRs = ccRenderSetup; ccRenderSetup = () => {}'); try { ccDoneScreen(lang, mode, ladder, v, ok, 'off'); } finally { run('ccRenderSetup = __epRs'); } run(`cc.phase = 'done'`); };
    const sweeps = [
      ['cu', `ccSetup('open'); ccPickRate(2); ccPickProg(1);`, CCO, ccDraw('open', false)],
      ['pwPair', `ccSetup('power'); ccPickRate(2); ccPickProg(1);`, CCO, ccDraw('power', false)],
      ['pwSong', `ccSetup('power'); ccPickRate(2); ccPickProg(${ladderIdx});`, [['7 of 7 right each round', 7, 'up'], ['6 of 7', 6, 'up'], ['5 of 7', 5, null], ['3 of 7', 3, 'down']], ccDraw('power', true)],
    ];
    const nPat = +run('SH_PATTERNS.length'), nSongs = +run('RN_SONGS.length');
    /* Strum Hero and Riff Runner: stars at 90 / 70 / 50% of 10 notes; Strum Radar at 85 / 65 / 40%. The lines where the advice steps are
       drawn exactly: 90% (and 85%) is the lowest score that steps up (Riff Runner: and clears the level), 50% (40%) the lowest that does
       not step down; the 70% (65%) line only changes between two lines that keep the tempo. */
    const STARS10 = [['3 stars', 10, 'up'], ['exactly 90%', 9, 'up'], ['2 stars', 8, null], ['1 star', 6, null], ['exactly 50%', 5, null], ['0 stars', 2, 'down']];
    for (let p = 0; p < nPat; p++) {
      sweeps.push(['sh', `shSetup(); shPickPat(${p});`, STARS10,
        (v, [, hits], lang) => run(`setLang(${JSON.stringify(lang)}); sh = { phase: 'done', patIdx: ${p}, bpm: ${v}, notes: Array.from({ length: 10 }, (_, i) => ({ result: i < ${hits} ? 'perfect' : 'miss' })),
          score: 0, errs: [], extras: 0, maxCombo: 0, prevBest: 0, timeouts: [] }; shRenderDone();`), `pattern ${p}`]);
      sweeps.push(['sr', `srSetup(); srPickPat(${p});`, [['3 stars', 100, 'up'], ['exactly 85%', 85, 'up'], ['2 stars', 75, null], ['exactly 40%', 40, null], ['0 stars', 10, 'down']],
        (v, [, acc], lang) => run(`setLang(${JSON.stringify(lang)}); sr = { phase: 'done', patIdx: ${p}, bpm: ${v}, notes: Array.from({ length: 20 }, (_, i) => ({ result: i < ${acc / 5} ? 'ok' : 'miss' })),
          acc: ${acc}, errs: [], extras: 0, prevBest: null, micOn: false, timeouts: [] }; srRenderDone();`), `pattern ${p}`]);
    }
    /* Riff Runner: the speed levels the ready screen offers once every level is open, then each level at every saved best that opens it
       (none, or a level cleared), finished through the real rnFinish (which saves the session best the done screen reads). */
    const rnBest = (i, b) => `RN_SONGS.forEach((s, j) => { if (j !== ${i}) sessionStorage.setItem(rnBestKey(s.id), JSON.stringify({ acc: 95, tier: 2 })); });
      ${b < 0 ? `sessionStorage.removeItem(rnBestKey(RN_SONGS[${i}].id));` : `sessionStorage.setItem(rnBestKey(RN_SONGS[${i}].id), JSON.stringify({ acc: 50, tier: ${b} }));`} games.rn = undefined;`;
    for (let i = 0; i < nSongs; i++)
      for (const b of [-1, 0, 1, 2])
        sweeps.push(['rn', `${rnBest(i, 2)} rnSetup(); rnPick(${i});`, STARS10,
          (v, [, hits], lang) => run(`setLang(${JSON.stringify(lang)}); ${rnBest(i, b)}
            rn = { phase: 'play', songIdx: ${i}, tier: ${v}, notes: Array.from({ length: 10 }, (_, j) => ({ result: j < ${hits} ? 'perfect' : 'miss' })),
              errs: [], score: 0, extras: 0, maxCombo: 0, timeouts: [], guitar: false, micOn: false, pv: null }; rnFinish(true);`),
          `song ${i}, best ${b < 0 ? 'none' : 'level ' + b + ' cleared'}`, v => run(`(function(){ ${rnBest(i, b)} return rnTierUnlocked(RN_SONGS[${i}].id, ${v}); })()`)]);
    const tempoSeen = {};
    for (const [k, setupCode, outcomes, draw, sub, open] of sweeps) {
      const g = G[k];
      steps[k] = steps[k] || new Set();
      tempoSeen[k] = tempoSeen[k] || new Set();
      const q = await reach(k, g, setupCode), done = new Set();
      while (q.length) {
        const v = q.shift();
        if (done.has(v)) continue;
        done.add(v);
        if (open && !open(v)) continue;
        tempoSeen[k].add((sub || '').split(',')[0] + '|' + v);   // Riff Runner: a song's speed level once, whatever best opened it
        for (const lang of ['en', 'es'])
          for (const oc of outcomes) {
            const what = `${sub ? sub + ', ' : ''}${k === 'rn' ? 'speed level ' + v : v + ' BPM'}, ${oc[0]}`;
            draw(v, oc, lang);
            const res = await screen(k, g, what, lang);
            cases.push({ k, g, what, lang, want: oc[2], res, redraw: () => draw(v, oc, lang), shown: (res.btns || []).map(b => b.onclick) });
            /* where each Again lands joins the sweep (a tempo only an Again reaches is still a tempo the game plays) */
            for (const b of res.btns || []) if (Number.isFinite(b.val) && !done.has(b.val) && !q.includes(b.val)) q.push(b.val);
          }
      }
    }
    for (const k of Object.keys(G)) tot[k].tempos = (tempoSeen[k] || new Set()).size;
    /* 3. Every call the game has, on every screen: a hidden one that would move the tempo is a missing button; then top / bottom, the
       step lines and the outcome that steps when it can, against everything this screen can do. */
    for (const c of cases) {
      const absent = [...steps[c.k]].filter(s => !c.shown.includes(s));
      const deltas = [...c.res.deltas];
      if (absent.length) {
        c.redraw();
        const base = +run(c.g.base);
        for (const s of absent) {
          tot[c.k].probes++;
          const [landed, , , , thrown] = await call(c.g, s, []);
          if (thrown) { fail(`${c.g.name}, ${c.what} (${c.lang}): ${s}, which this screen hides, throws when the game starts: ${thrown}`); continue; }
          if (landed !== base) fail(`${c.g.name}, ${c.what} (${c.lang}): no button for ${s}, which would move the tempo by ${sgn(landed - base)} (${base} → ${landed})`);
          deltas.push(landed - base);
        }
      }
      const upBy = Math.max(0, ...deltas), downBy = Math.min(0, ...deltas), { cls, adv } = c.res;
      if (cls === 'unknown') continue;
      const where = `${c.g.name}, ${c.what} (${c.lang})`;
      if (cls === 'top' && upBy > 0) fail(`${where}: the advice "${adv}" says the tempo cannot go higher, but this screen can move it up by ${upBy}`);
      if (cls === 'bottom' && downBy < 0) fail(`${where}: the advice "${adv}" says the tempo cannot go lower, but this screen can move it down by ${-downBy}`);
      if (cls === 'up' && !(upBy > 0)) fail(`${where}: the advice "${adv}" promises a step up, but nothing on this screen goes up`);
      if (cls === 'down' && !(downBy < 0)) fail(`${where}: the advice "${adv}" promises a step down, but nothing on this screen goes down`);
      if (c.want === 'up' && upBy > 0 && cls !== 'up') fail(`${where}: the game can go up by ${upBy} here and this outcome steps up when it can, but the advice is "${adv}"`);
      if (c.want === 'down' && downBy < 0 && cls !== 'down') fail(`${where}: the game can go down by ${-downBy} here and this outcome steps down when it can, but the advice is "${adv}"`);
    }
    for (const [u, { n, what }] of unknownAdvice) fail(`${u} is no advice line 1ep knows (${n} screen${n > 1 ? 's' : ''}, e.g. ${what}): add its key to ADVICE.up / down / top / bottom / same in 1ep, so the line is held to what it promises`);
  } catch (e) { fail(`a done screen threw (${e.message}) — a game function was renamed or now needs more of the page; NOT fully checked`); }
  finally {
    run(`setLang(${JSON.stringify(keepLang)}); sessionStorage._d = JSON.parse(${JSON.stringify(keepSs)}); games.rn = ${keepRn} === null ? undefined : ${keepRn}; cc = null; sh = null; sr = null; rn = null;`);
  }
  /* The pins: what the sweep must reach, so it cannot go blind (a setup control renamed, a tempo range cut, a button lost).
     tempos: Change Up 40..140, a pair 10..140, a song switch 10..130, Strum Hero 50..120 on 4 patterns, Strum Radar 50..100 on 4, Riff
     Runner 3 speed levels on 4 songs (steps of 5). screens = tempos x outcomes x 2 languages (Riff Runner: each level at each saved best
     that opens it). adviceNums / otherNums / attrNums: every "N BPM" read in the advice line / elsewhere in the text / in an attribute;
     probes: hidden calls run; fields: the setup fields a step must not change; stepperPresses: Power Chord Switch's done-row presses. */
  const PIN = {
    cu: { tempos: 21, screens: 210, buttons: 610, adviceNums: 160, probes: 20, setupCtls: 2, fields: 7, stepperPresses: 0, otherNums: 0, attrNums: 0 },   // fields 7 since 2026-12-30: own (the pair picked in the lists) and hideCharts (the charts switch); 5 since 2026-12-21: openCheck (the nine-chord check, ccSetup)
    pwPair: { tempos: 27, screens: 270, buttons: 270, adviceNums: 208, probes: 0, setupCtls: 3, fields: 6, stepperPresses: 540, otherNums: 270, attrNums: 0 },   // fields 6 and 5 since 2026-12-21: openCheck here too
    pwSong: { tempos: 25, screens: 200, buttons: 200, adviceNums: 144, probes: 0, setupCtls: 3, fields: 5, stepperPresses: 400, otherNums: 800, attrNums: 0 },
    sh: { tempos: 60, screens: 720, buttons: 2064, adviceNums: 336, probes: 96, setupCtls: 2, fields: 1, stepperPresses: 0, otherNums: 0, attrNums: 0 },
    sr: { tempos: 44, screens: 440, buttons: 1240, adviceNums: 240, probes: 80, setupCtls: 2, fields: 2, stepperPresses: 0, otherNums: 0, attrNums: 0 },
    rn: { tempos: 12, screens: 432, buttons: 944, adviceNums: 0, probes: 352, setupCtls: 3, fields: 4, stepperPresses: 0, otherNums: 32, attrNums: 0 } };
  for (const [k, pin] of Object.entries(PIN)) {
    const off = Object.entries(pin).filter(([n, v]) => tot[k][n] !== v);
    if (off.length) fail(`${G[k].name}: a count changed (${off.map(([n, v]) => `${n} ${v} → ${tot[k][n]}`).join(', ')}): find out why before re-pinning (a new tempo, outcome or button is fine; a lost one, or growth from a bug, is not)`);
  }
  /* stepButtons: 8 done-screen steps, 10 setup / play-screen tempo buttons, the 2 done-row presses, 4 OTHER_STEPPERS handlers (5 buttons) */
  const SCAN_PIN = { prefixes: 6, stepButtons: 25 };
  for (const [n, v] of Object.entries(SCAN_PIN)) if (scan[n] !== v) fail(`the arcade / drills scan found ${scan[n]} ${n}, pinned ${v}: find out why before re-pinning`);
  const sum = n => Object.values(tot).reduce((a, x) => a + x[n], 0);
  if (bad === 0) ok(`5 games (${Object.values(G).map(g => g.name).join(', ')}): ${sum('tempos')} reachable tempos (${Object.entries(tot).map(([k, x]) => `${G[k].name} ${x.tempos}`).join(', ')}), ${sum('screens')} done screens in every outcome that changes the advice and exactly on each score line where it steps, EN + ES; ${sum('buttons')} Again buttons run as the page runs them, through the real start (mic stubbed), to the tempo the game then plays: each +N / −N names the change it makes, each "Again at N" the tempo it plays, each "Play again" keeps it, each step moves the way its arrow or sign says, never does nothing and changes none of the setup's fields (${sum('fields')} over the games); ${sum('stepperPresses')} done-row presses move by their label within the setup's range and the readout and Again follow; ${sum('probes')} hidden calls run: none would have moved the tempo; every advice line is a known key; ${sum('adviceNums')} "N BPM" in the advice, ${sum('otherNums')} elsewhere and ${sum('attrNums')} in aria-label / title name a true step or tempo; every step line lights and has a step that way, every "cannot go higher" line has none, and each outcome steps when it can; no {placeholder}; ${scan.prefixes} ...Again( handlers and ${scan.stepButtons} step-looking buttons in the arcade and the drills all belong to a swept game, a setup control, the done-row stepper or NOT_STEPPED (${Object.keys(NOT_STEPPED).join(', ')})`);
}

/* ════════════════════════════════════════════════════════════════════
   1ck, THE COUNT-IN (2026-11-09). Jonathan: the count-in before Power Chord
   Switch and Change Up (coach.js ccBeginStage) is 2 clicks below 60 BPM and 4
   at 60 and above; the Listening Coach, Strum Radar and Note Runner keep 4.
   RUN, not read: the REAL coachCountIn (1ck's game tests stub it), in 1ca's
   loaded scripts, on a fake clock (setTimeout, performance.now) and a fake
   AudioContext that records every beep's pitch and time, through both of its
   branches (Web Audio running, with the 0.1 s lead and a recording's 0.4 s;
   a context that will not start: the timer path through app.js beep()).
   Each game is started its own way: ccPrepare + ccBeginStage (a pair in each
   game at tempos either side of 60), coachStartCheck, srStart and nrStart
   (the microphone stubbed), below 60 BPM and above. Per count-in: the number
   of beeps (the rule is written out here, not read from coach.js), only the
   last one high (990 Hz), one beat apart at the round's tempo, the digits
   ("3", "4" for two; "1".."4" for four), and play (listenStart, the callback,
   the first change's due time) exactly that many beats after the first beep
   plus the lead. A song switch is run through its three rounds at 50 / 55 / 60
   (2, 2, 4), 55 / 60 / 65 (2, 4, 4) and 55 / 60 / 65 with "Next round −5"
   pressed in round 1 (55 / 55 / 60: 2, 2, 4). The saved take (ccRecMeta,
   and the document the real micRecSaveNow writes) lists each round's clicks:
   what was scheduled, one per stageBpms entry, also for rounds a Stop never
   reached (their planned count). The setup tip names the clicks and the
   −5 / +5 and the slider redraw it (EN + ES). Totals pinned (COUNTIN_PIN).
   ════════════════════════════════════════════════════════════════════ */
const COUNTIN_PIN = { runs: 44, beeps: 140, rounds: 9, takes: 6, tips: 28 };   // tips 16 -> 28 (2026-11-09 review R1-1: a song switch from 50, crossing 60)

async function checkCountIn() {
  head('1ck. The count-in: 2 clicks below 60 BPM in Power Chord Switch and Change Up, 4 from 60 and in every other game (the real coachCountIn, run)');
  let bad = 0;
  const fail = m => { err('1ck (count-in): ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the real count-in was NOT run"); return; }
  const { run } = COACH_SANDBOX;
  const tot = { runs: 0, beeps: 0, rounds: 0, takes: 0, tips: 0 };
  const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;
  run(`globalThis.__ciKeep = { st: setTimeout, ct: clearTimeout, pn: performance.now, ga: getAudioCtx, ci: coachCountIn, loop: ccLoop, cl: coachLoop, sl: srLoop, nl: nrLoop, rs: micRecStart, ask: micRecShouldAsk,
      er: coachEnsureRunning, am: coachAcquireMic, cs: coachStream, mr: micRec, sg: saveGames };
    globalThis.__ci = { now: 1000, q: [], beeps: [], digits: [], seq: 0, calls: [], goAt: null, t0: 1000 };
    setTimeout = (fn, ms) => { const id = ++__ci.seq; __ci.q.push({ id, fn, at: __ci.now + Math.max(0, +ms || 0) }); return id; };
    clearTimeout = id => { __ci.q = __ci.q.filter(x => x.id !== id); };
    performance.now = () => __ci.now;
    __ci.ac = { state: 'running', currentTime: 100, destination: {}, resume(){},
      createOscillator(){ const o = { frequency: { value: 0 }, connect(){}, start(at){ __ci.beeps.push({ f: o.frequency.value, at: at === undefined ? null : at, now: __ci.now }); }, stop(){} }; return o; },
      createGain(){ return { connect(){}, gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} } }; } };
    getAudioCtx = () => __ci.ac;
    coachCountIn = function(st, id, cb){ __ci.calls.push({ id, n: arguments.length }); __ci.t0 = __ci.now; const go = function(){ __ci.goAt = __ci.now; return cb.apply(this, arguments); };
      return __ciKeep.ci.apply(this, [st, id, go].concat([].slice.call(arguments, 3))); };
    globalThis.__ciStream = () => ({ getAudioTracks: () => [], getTracks: () => [] });
    coachStream = __ciStream(); coachAcquireMic = async () => { coachStream = __ciStream(); return true; }; coachEnsureRunning = async () => {};
    // the games' detection loops need a real microphone: the count-in does not
    ccLoop = () => {}; coachLoop = () => {}; srLoop = () => {}; nrLoop = () => {}; micRecStart = () => false; micRecShouldAsk = () => false; micRec = null; saveGames = () => {};
    ['cc-count', 'coach-count', 'sr-count', 'nr-count'].forEach(id => { const el = document.getElementById(id); let v = '';
      Object.defineProperty(el, 'textContent', { configurable: true, get(){ return v; }, set(x){ v = x; if (/^\\d$/.test(String(x))) __ci.digits.push(String(x)); } }); });
    globalThis.__ciReset = web => { __ci.q = []; __ci.beeps = []; __ci.digits = []; __ci.calls = []; __ci.goAt = null; __ci.now = 1000; __ci.ac.currentTime = 100; __ci.ac.state = web ? 'running' : 'suspended'; };
    globalThis.__ciRun = until => { let g = 0; for (;;){ __ci.q.sort((a, b) => a.at - b.at || a.id - b.id); if (!__ci.q.length || __ci.q[0].at > until || g++ > 500) break; const x = __ci.q.shift(); __ci.now = x.at; x.fn(); } };
    globalThis.__ciRead = st => { const ls = st.listenStart, t0 = __ci.t0; __ciRun(ls + 1);
      return { ls: ls - t0, beatMs: st.beatMs, beeps: __ci.beeps.map(b => ({ f: b.f, at: b.at, now: b.now - t0 })), digits: __ci.digits.slice(), go: __ci.goAt == null ? null : __ci.goAt - t0, calls: __ci.calls.slice() }; };`);
  /* One count-in against the rule: `want` clicks at `beatMs`, with `lead` seconds before the first (Web Audio) or none (the timer path). */
  const judge = (what, r, want, web, lead) => {
    tot.runs++;
    const lag = web ? lead * 1000 : 0, problemsHere = [];
    if (r.beeps.length !== want) problemsHere.push(`${r.beeps.length} clicks, want ${want}`);
    const tones = r.beeps.map(b => b.f).join(','), wantTones = Array.from({ length: want }, (_, i) => (i === want - 1 ? 990 : 660)).join(',');
    if (tones !== wantTones) problemsHere.push(`pitches ${tones}, want ${wantTones} (only the last one high)`);
    r.beeps.forEach((b, i) => {
      tot.beeps++;
      const at = web ? (b.at - 100) * 1000 : b.now, wantAt = lag + i * r.beatMs;
      if (!near(at, wantAt, web ? 1e-6 : 1)) problemsHere.push(`click ${i + 1} at ${Math.round(at * 10) / 10} ms, want ${Math.round(wantAt * 10) / 10}`);
    });
    const wantDigits = want === 2 ? '3,4' : '1,2,3,4';
    if (r.digits.join(',') !== wantDigits) problemsHere.push(`the counter shows ${r.digits.join(',') || 'nothing'}, want ${wantDigits}`);
    const playAt = lag + want * r.beatMs;
    if (!near(r.ls, playAt, web ? 1e-6 : 1)) problemsHere.push(`play starts (listenStart) ${Math.round(r.ls)} ms after the first click's call, want ${Math.round(playAt)} (${want} beats${web ? ' + the ' + lead + ' s lead' : ''})`);
    if (!near(r.go, r.ls, 1)) problemsHere.push(`the count-in's callback ran at ${r.go} ms, not at the play start ${Math.round(r.ls)}`);
    if (problemsHere.length) fail(`${what}: ${problemsHere.join('; ')}`);
  };
  const branches = [['Web Audio', true, 0.1, false], ['Web Audio, recording', true, 0.4, true], ['the timer path', false, 0, false]];
  try {
    /* (a) (b) (d) A pair in each game, both sides of 60. */
    for (const [game, tempos] of [['power', [10, 30, 55, 60, 140]], ['open', [40, 55, 60, 90]]]) {
      for (const bpm of tempos) {
        for (const [bn, web, lead, rec] of branches) {
          if (rec && game !== 'power') continue;   // Change Up never records
          const want = bpm < 60 ? 2 : 4, what = `${game === 'power' ? 'Power Chord Switch' : 'Change Up'} at ${bpm} BPM (${bn})`;
          const r = JSON.parse(run(`(() => { __ciReset(${web}); setLang('en'); ccSetup(${JSON.stringify(game)}); ccPickRate(2); ccPickProg(${game === 'power' ? 1 : 0}); cc.bpm = ${bpm}; ccPrepare(false);
            micRec = ${rec ? "{ live: true, mode: 'pw' }" : 'null'}; ccBeginStage(); micRec = null;
            const due = cc.changes[0].t - cc.listenStart - cc.changes[0].beat * cc.beatMs, out = __ciRead(cc); out.due = due; out.phase = cc.phase; out.countIns = cc.countIns.slice(); return JSON.stringify(out); })()`));
          judge(what, r, want, web, lead);
          if (!near(r.due, 0, 1e-6) || r.phase !== 'play' || JSON.stringify(r.countIns) !== `[${want}]`) fail(`${what}: the first change is due ${r.due} ms off its beat after the count-in, phase "${r.phase}", cc.countIns ${JSON.stringify(r.countIns)} (want [${want}])`);
        }
      }
    }
    /* (c) The Listening Coach, Strum Radar and Note Runner count 4 at every tempo, below 60 too. */
    const others = [
      ['the Listening Coach at 30 BPM', `coach = { mode: 'melody', bpm: 30, beatMs: 2000, events: [], streakKey: 'k', drillId: null, skillIds: [], timeouts: [], phase: 'ready', card: { isConnected: true, remove(){} }, slots: [{ label: 'A', midi: 57 }, { label: 'B', midi: 59 }] }; await coachStartCheck();`, 'coach', 2000],
      ['the Listening Coach at 90 BPM', `coach = { mode: 'chords', bpm: 90, beatMs: 60000 / 90, events: [], streakKey: 'k', drillId: null, skillIds: [], timeouts: [], phase: 'ready', card: { isConnected: true, remove(){} }, slots: [{ label: 'C', chordName: 'C', midi: 48 }, { label: 'G', chordName: 'G', midi: 43 }] }; await coachStartCheck();`, 'coach', 60000 / 90],
      ['Strum Radar at 50 BPM', `srSetup(); sr.bpm = 50; await srStart();`, 'sr', 1200],
      ['Strum Radar at 90 BPM', `srSetup(); sr.bpm = 90; await srStart();`, 'sr', 60000 / 90],
      ['Note Runner at 30 BPM', `nrSetup(); nr.level = 0; nr.lv = Object.assign({}, NR_LEVELS[0], { bpm: 30 }); nr.phase = 'ready'; await nrStart();`, 'nr', 2000],
      ['Note Runner at its first level', `nrSetup(); nr.level = 0; nr.phase = 'ready'; await nrStart();`, 'nr', 60000 / 72]
    ];
    for (const [what, start, st, beatMs] of others) {
      for (const [bn, web, lead, rec] of branches) {
        if (rec) continue;
        await run(`(async () => { __ciReset(${web}); setLang('en'); micRec = null; coachStopAll(); cc = null; coach = null; sr = null; nr = null; ${start} })()`);
        const r = JSON.parse(run(`JSON.stringify(__ciRead(${st}))`));
        if (!near(r.beatMs, beatMs, 1e-6) || r.calls.length !== 1) { fail(`${what} (${bn}): ${r.calls.length} count-ins at ${r.beatMs} ms a beat, want one at ${beatMs} (the start path changed: this run no longer tests it)`); continue; }
        judge(`${what} (${bn})`, r, 4, web, lead);
      }
    }
    /* (e) (f) A song switch, every round's count-in at the round's own tempo, and the saved take lists them. */
    const SW = +run('CC_POWER_PROGRESSIONS.findIndex(p => p.ladder)');
    for (const [base, nudge, wantBpms, wantClicks] of [[50, false, [50, 55, 60], [2, 2, 4]], [55, false, [55, 60, 65], [2, 4, 4]], [55, true, [55, 55, 60], [2, 2, 4]]]) {
      const what = `a song switch from ${base} BPM${nudge ? ' with "Next round −5" pressed in round 1' : ''}`;
      run(`__ciReset(true); setLang('en'); ccSetup('power'); ccPickRate(2); ccPickProg(${SW}); cc.bpm = ${base}; ccPrepare(false); ccBeginStage();`);
      const seen = [];
      for (let k = 0; k < 3; k++) {
        const r = JSON.parse(run(`JSON.stringify(Object.assign(__ciRead(cc), { stage: cc.stage, bpm: cc.stageBpms[cc.stage], phase: cc.phase }))`));
        tot.rounds++;
        judge(`${what}, round ${k + 1}`, r, wantClicks[k], true, 0.1);
        seen.push(r.beeps.length);
        if (r.stage !== k || r.bpm !== wantBpms[k] || r.phase !== 'play') fail(`${what}: round ${k + 1} is stage ${r.stage} at ${r.bpm} BPM, phase "${r.phase}" (want ${wantBpms[k]}, play)`);
        if (k === 0 && nudge) run('ccNudgeNext(-5);');
        if (k < 2) run(`cc.changes.forEach(c => { c.result = 'ok'; }); __ci.beeps = []; __ci.digits = []; __ci.calls = []; __ci.goAt = null; ccStageEnd();`);
      }
      const meta = JSON.parse(run('JSON.stringify(ccRecMeta(true).fields)'));
      tot.takes++;
      if (JSON.stringify(meta.countInBeats) !== JSON.stringify(seen) || JSON.stringify(seen) !== JSON.stringify(wantClicks) || !Array.isArray(meta.stageBpms) || meta.countInBeats.length !== meta.stageBpms.length)
        fail(`${what}: scheduled ${JSON.stringify(seen)} clicks (want ${JSON.stringify(wantClicks)}); the saved take says countInBeats ${JSON.stringify(meta.countInBeats)} for stageBpms ${JSON.stringify(meta.stageBpms)}`);
    }
    /* (f) Rounds a Stop never reached carry their planned count; a pair has one entry; the document micRecSaveNow writes carries the field. */
    {
      const r = JSON.parse(run(`(() => { __ciReset(true); ccSetup('power'); ccPickRate(2); ccPickProg(${SW}); cc.bpm = 50; ccPrepare(false); ccBeginStage(); __ciRead(cc); return JSON.stringify(ccRecMeta(false).fields); })()`));
      tot.takes++;
      if (JSON.stringify(r.countInBeats) !== '[2,2,4]' || JSON.stringify(r.stageBpms) !== '[50,55,60]') fail(`a song switch from 50 Stopped in round 1 saves countInBeats ${JSON.stringify(r.countInBeats)} for ${JSON.stringify(r.stageBpms)}; want [2,2,4] (the rounds not reached at their planned tempos)`);
      for (const [bpm, want] of [[30, '[2]'], [60, '[4]']]) {
        const doc = JSON.parse(run(`(() => { const keep = { p: micRecPcm16, n: micRecMicName, ci: console.info, cu: currentUser, host: location.hostname }; currentUser = { uid: 'dev-user', displayName: 'x' }; micRecPcm16 = () => new Int16Array(4); micRecMicName = () => 'mic';
          location.hostname = 'site.example';   // not this computer: the dev-bypass log path
          let seen = null; console.info = (a, d) => { seen = d; };
          try { __ciReset(true); ccSetup('power'); ccPickRate(2); ccPickProg(1); cc.bpm = ${bpm}; ccPrepare(false); ccBeginStage(); __ciRead(cc);
            micRecSaveNow({ n: 48000, srcRate: 48000, perf0: 900, ctx0: 0, firstPlay: 0, mode: 'pw', frames: 0, frameSum: 0, frameMax: 0, track: null }, ccRecMeta(true)); }
          finally { micRecPcm16 = keep.p; micRecMicName = keep.n; console.info = keep.ci; currentUser = keep.cu; location.hostname = keep.host; }
          return JSON.stringify({ got: seen !== null, cib: seen && seen.countInBeats, sched: __ci.beeps.length }); })()`));
        tot.takes++;
        if (!doc.got || JSON.stringify(doc.cib) !== want || `[${doc.sched}]` !== want) fail(`a pair at ${bpm} BPM: the document micRecSaveNow writes has countInBeats ${JSON.stringify(doc.cib)} (${doc.got ? 'written' : 'NOT written'}), ${doc.sched} clicks were scheduled; want ${want}`);
      }
    }
    /* The setup tip names the clicks for the setup tempo, and −5 / +5 and the slider redraw it (the screen itself is not redrawn: ccSetBpm). A song
       switch counts every round: from 50 (50 / 55 / 60) or 55 (55 / 60 / 65) its rounds cross 60, and the tip says 2 with 4 before a round at 60 or faster.
       The texts are written out here, not read from i18n.js. */
    const TIP = { en: { two: '2 count-in clicks,', four: '4 count-in clicks,', mixed: '2 count-in clicks (4 before a round at 60 BPM or faster),' },
      es: { two: '2 clics de cuenta,', four: '4 clics de cuenta,', mixed: '2 clics de cuenta (4 antes de una ronda a 60 BPM o más),' } };
    const kindOf = (ladder, bpm) => { const r = (ladder ? [0, 5, 10].map(d => Math.min(bpm, 130) + d) : [bpm]).map(b => (b < 60 ? 'two' : 'four')); return r.every(k => k === r[0]) ? r[0] : 'mixed'; };
    for (const lang of ['en', 'es']) {
      for (const [game, prog, ladder, start, steps] of [['power', 1, false, 55, [['ccNudgeBpm(5)', 60], ['ccNudgeBpm(-5)', 55], ['ccSetBpm(140)', 140], ['ccSetBpm(10)', 10]]],
        ['open', 0, false, 60, [['ccNudgeBpm(-5)', 55], ['ccNudgeBpm(5)', 60]]],
        ['power', SW, true, 50, [['ccNudgeBpm(5)', 55], ['ccNudgeBpm(5)', 60], ['ccSetBpm(30)', 30], ['ccSetBpm(45)', 45], ['ccSetBpm(130)', 130]]]]) {
        const label = `${game}${ladder ? ' song switch' : ''}`;
        run(`setLang(${JSON.stringify(lang)}); ccSetup(${JSON.stringify(game)}); ccPickRate(2); ccPickProg(${prog}); ccSetBpm(${start}); ccRenderSetup();`);
        const first = run(`(document.getElementById('cc-body').innerHTML.match(/id="cc-tip">([\\s\\S]*?)<\\/div>/) || [])[1] || ''`);
        const states = [[`${label} setup at ${start}`, first, start]];
        for (const [call, bpm] of steps) { run(call); states.push([`${label} after ${call}`, run(`document.getElementById('cc-tip').innerHTML`), bpm]); }
        for (const [what, html, bpm] of states) {
          tot.tips++;
          const kind = kindOf(ladder, bpm), want = TIP[lang][kind], others = Object.keys(TIP[lang]).filter(k => k !== kind).map(k => TIP[lang][k]);
          if (!html.includes(want) || others.some(o => html.includes(o)) || /\{(clicks|n)\}/.test(html)) fail(`(${lang}) the tip on the ${what} reads "${html.replace(/<[^>]+>/g, '').slice(0, 110)}…"; want "${want}"`);
        }
      }
    }
  } catch (e) { fail(`the count-in run threw (${e.message})`); }
  finally {
    run(`setTimeout = __ciKeep.st; clearTimeout = __ciKeep.ct; performance.now = __ciKeep.pn; getAudioCtx = __ciKeep.ga; coachCountIn = __ciKeep.ci; ccLoop = __ciKeep.loop; coachLoop = __ciKeep.cl; srLoop = __ciKeep.sl; nrLoop = __ciKeep.nl; micRecStart = __ciKeep.rs;
      micRecShouldAsk = __ciKeep.ask; coachEnsureRunning = __ciKeep.er; coachAcquireMic = __ciKeep.am; coachStream = __ciKeep.cs; micRec = __ciKeep.mr; saveGames = __ciKeep.sg; setLang('en'); cc = null; coach = null; sr = null; nr = null;`);
  }
  for (const [k, n] of Object.entries(COUNTIN_PIN)) if (tot[k] !== n) fail(`${tot[k]} ${k}, pinned ${n} — the check went partly blind (or grew: re-pin COUNTIN_PIN on purpose)`);
  if (bad === 0) ok(`${tot.runs} real count-ins (${tot.beeps} clicks, each at its beat): Power Chord Switch at 10 / 30 / 55 / 60 / 140 and Change Up at 40 / 55 / 60 / 90 BPM count 2 below 60 and 4 from 60, the Listening Coach (30, 90), Strum Radar (50, 90) and Note Runner (30, 72) always 4, through Web Audio (0.1 s and a recording's 0.4 s lead) and the timer path; only the last click high, the counter 3-4 or 1-4, play exactly that many beats after the first click; ${tot.rounds} song-switch rounds count at their own tempo (2/2/4, 2/4/4, and 2/2/4 after "Next round −5"); ${tot.takes} saved takes list each round's clicks as scheduled (rounds a Stop never reached at their planned tempo, and in the document micRecSaveNow writes); ${tot.tips} setup tips name the clicks after −5 / +5 and the slider (EN + ES), a song switch whose rounds cross 60 BPM saying 2 with 4 before a round at 60 or faster`);
}

/* ════════════════════════════════════════════════════════════════════
   1cy. THE MIC START (2026-11-13, wave 1 s-mic; review round 1 the same day).
   coach.js coachAcquireMic asks the Permissions API first, and only `prompt`
   changes anything: the "Turn on the microphone" panel, getUserMedia only on
   its click. Every other answer (granted, denied, no API, a throw, no answer)
   goes straight to getUserMedia, the only judge of a refusal (a policy can
   allow the mic while the API says denied). Once getUserMedia has given the
   mic, gc-mic-ok ('1', device-level) skips the panel for good; a refusal
   removes it; storage that throws reads as no flag. A question that never
   answers is asked once per page. A refusal says the tuner's lock-icon steps
   (tools.micDenied), or micpre.again when the question is still open (the box
   closed with X). The panel's line on a screen that can record is the one
   always-true micpre.lineRec, elsewhere micpre.line, whatever micRecWanted()
   says. coachMicOff(), gamesStopMic() and ncStopAll() each give up a waiting
   panel and free the mic start. A recorded take (micRecStart -> micRecStop ->
   micRecSaveNow) carries micSettings (only MICREC_SETTING_KEYS, pinned, as
   true/false or numbers). Every mic set-up screen carries the one set-up line
   (micpre.setup). mic-check.html asks with exactly the site's constraints,
   saves or sends nothing (no fetch, beacon, socket, image or script load,
   storage) and carries its exact CSP meta (default-src and connect-src 'none').
   Round 2 (review R2, the same day): a missing mic never sets or removes
   gc-mic-ok; the trainer never asks the API; both lines say "sound"; a
   given-up Note Hunt / Pentatonic Simon start goes back to Start and never
   draws over a newer start; "Try again and choose Allow" comes with a Start
   button; Note Call keeps its tap line after a closed box and silences site
   audio once the mic answers; mic-check.html is run (one stream for a
   double-click, none left open in a hidden tab).
   Run in 1ca's loaded scripts (COACH_SANDBOX); every total is pinned.
   ════════════════════════════════════════════════════════════════════ */
async function checkMicStart() {
  head('1cy. The mic start: the panel before the browser asks, one blocked-mic message, the take\'s mic settings, the set-up line (run)');
  const PIN = { states: 7, flag: 6, noAsk: 1, lines: 12, wording: 4, exits: 4, tuner: 1, givenUp: 3, retryButton: 2, noteCall: 3, never: 1, callersWithAsk: 9, trainerCalls: 2, failMsgs: 8, settings: 4, keys: 1, takeDoc: 1, setupScreens: 8, micCheck: 8 };
  const tot = { states: 0, flag: 0, noAsk: 0, lines: 0, wording: 0, exits: 0, tuner: 0, givenUp: 0, retryButton: 0, noteCall: 0, never: 0, callersWithAsk: 0, trainerCalls: 0, failMsgs: 0, settings: 0, keys: 0, takeDoc: 0, setupScreens: 0, micCheck: 0 };
  let bad = 0;
  const fail = m => { err('1cy: ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail('1ca did not load the site scripts — the mic start is NOT checked'); return; }
  const { run, els } = COACH_SANDBOX;
  const tick = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)); };
  run(`globalThis.__mpKeep = { ac: AudioContext, perm: navigator.permissions, md: navigator.mediaDevices, ask: micRecShouldAsk, stop: stopAllDemoAudio };
    globalThis.__mp = { gum: 0, args: [], q: 0, log: [] };
    AudioContext = class { constructor(){ const n = () => ({ connect(){}, disconnect(){}, gain: { value: 1 }, frequency: { value: 0 }, Q: { value: 0 } });
      return { state: 'running', sampleRate: 48000, currentTime: 0, resume(){ return Promise.resolve(); }, close(){ return Promise.resolve(); }, destination: {},
        createMediaStreamSource: n, createGain: n, createBiquadFilter: n, createScriptProcessor: n, createAnalyser(){ return Object.assign(n(), { getFloatTimeDomainData(){} }); } }; } };
    globalThis.__mpTrack = { label: '', stop(){}, getSettings(){ return { echoCancellation: false, noiseSuppression: false, autoGainControl: true, sampleRate: 48000, channelCount: 1, latency: 0.01, voiceIsolation: undefined, deviceId: 'dev-1', groupId: 'grp-1' }; } };
    globalThis.__mpSet = (perm, gum) => {
      __mp.gum = 0; __mp.args = []; __mp.q = 0; __mp.log = []; coachMicOff(); coachStream = null; coachMicPermSlow = false; localStorage.removeItem('gc-mic-ok');
      navigator.mediaDevices = { getUserMedia(c){ __mp.gum++; __mp.args.push(JSON.stringify(c));
        return gum === 'ok' ? Promise.resolve({ getAudioTracks(){ return [__mpTrack]; }, getTracks(){ return [__mpTrack]; } }) : Promise.reject(Object.assign(new Error(gum), { name: gum })); } };
      if (perm === 'missing') delete navigator.permissions;
      else navigator.permissions = { query(){ __mp.q++; if (perm === 'throws') throw new TypeError('no'); if (perm === 'hangs') return new Promise(() => {}); return Promise.resolve({ state: __mp.state || perm }); } };
      __mp.state = '';
    };
    micRecShouldAsk = () => false; stopAllDemoAudio = () => {};`);
  try {
    const CONSTRAINTS = '{"audio":{"echoCancellation":false,"noiseSuppression":false,"autoGainControl":false,"voiceIsolation":false},"video":false}';
    const panelUp = id => /onclick="coachMicAskGo\(\)"/.test((els[id] || {}).innerHTML || '');
    const start = (id, extra) => run(`document.getElementById(${JSON.stringify(id)}).innerHTML = ''; globalThis.__mpRes = undefined;
        coachAcquireMic({ el: document.getElementById(${JSON.stringify(id)})${extra || ''} }).then(v => { __mpRes = v; });`);
    // [state, getUserMedia result, panel?, getUserMedia calls before the click, ok, fail name, the question still open after a refusal]
    // denied goes on to getUserMedia: the API is not the judge (review R1-1); 'prompt' after a NotAllowedError = the box closed with X
    for (const [perm, gum, panel, before, okWant, nameWant, retryWant] of [['granted', 'ok', false, 1, true, '', false], ['prompt', 'ok', true, 0, true, '', false],
        ['prompt', 'NotAllowedError', true, 0, false, 'NotAllowedError', true], ['denied', 'ok', false, 1, true, '', false], ['denied', 'NotAllowedError', false, 1, false, 'NotAllowedError', false],
        ['missing', 'ok', false, 1, true, '', false], ['throws', 'ok', false, 1, true, '', false]]) {
      tot.states++;
      run(`__mpSet(${JSON.stringify(perm)}, ${JSON.stringify(gum)})`); start('mp-host');
      await tick();
      const shown = panelUp('mp-host'), g0 = run('__mp.gum');
      if (shown) { run('coachMicAskGo()'); await tick(); }
      const res = run('__mpRes'), name = res ? '' : run('coachMicFailName'), args = run('__mp.args.join("|")'), retry = run('coachMicRetry');
      if (shown !== panel || g0 !== before || res !== okWant || name !== nameWant || retry !== retryWant || (args && args.split('|').some(a => a !== CONSTRAINTS)))
        fail(`permission "${perm}", getUserMedia ${gum}: panel ${shown} (want ${panel}), getUserMedia ${g0} before the click (want ${before}), result ${res} (want ${okWant}), fail name "${name}" (want "${nameWant}"), question still open ${retry} (want ${retryWant}), asked with ${args || 'nothing'}`);
    }
    // gc-mic-ok: set by a success, removed by a refusal, skips the panel (and the question) whatever the API says; storage that throws = no flag
    {
      tot.flag++;
      run(`__mpSet('prompt', 'ok'); localStorage.setItem('gc-mic-ok', '1');`); start('mp-host'); await tick();
      if (panelUp('mp-host') || run('__mp.q') !== 0 || run('__mp.gum') !== 1 || run('__mpRes') !== true) fail(`"prompt" with gc-mic-ok set: panel ${panelUp('mp-host')}, ${run('__mp.q')} permission queries, getUserMedia ${run('__mp.gum')}, result ${run('__mpRes')} (want no panel, 0 queries, 1 getUserMedia, true)`);
      tot.flag++;
      run(`__mpSet('prompt', 'ok')`); start('mp-host'); await tick(); run('coachMicAskGo()'); await tick();
      if (run(`localStorage.getItem('gc-mic-ok')`) !== '1') fail(`after "Turn on the microphone" and Allow, gc-mic-ok is ${run(`localStorage.getItem('gc-mic-ok')`)} (want '1')`);
      tot.flag++;
      run(`__mpSet('granted', 'NotAllowedError'); localStorage.setItem('gc-mic-ok', '1');`); start('mp-host'); await tick();
      if (run(`localStorage.getItem('gc-mic-ok')`) !== null) fail(`after a NotAllowedError, gc-mic-ok is still ${run(`localStorage.getItem('gc-mic-ok')`)} (want removed)`);
      for (const [had, want] of [[false, null], [true, '1']]) {
        tot.flag++;
        run(`__mpSet('granted', 'NotFoundError'); ${had ? `localStorage.setItem('gc-mic-ok', '1');` : ''}`); start('mp-host'); await tick();
        if (run(`localStorage.getItem('gc-mic-ok')`) !== want) fail(`no mic (NotFoundError), gc-mic-ok ${had ? 'set' : 'not set'} before: it is now ${run(`localStorage.getItem('gc-mic-ok')`)} (want ${want}: only a success sets it, only a refusal removes it)`);
      }
      tot.flag++;
      run(`__mpSet('prompt', 'ok'); globalThis.__mpLs = { g: localStorage.getItem, s: localStorage.setItem, r: localStorage.removeItem };
        localStorage.getItem = localStorage.setItem = localStorage.removeItem = () => { throw new Error('storage blocked'); };`);
      try {
        start('mp-host'); await tick(); const p = panelUp('mp-host'); run('coachMicAskGo()'); await tick();
        if (!p || run('__mpRes') !== true) fail(`storage that throws: panel ${p}, result ${run('__mpRes')} (want the panel, as with no flag, then true)`);
      } finally { run(`localStorage.getItem = __mpLs.g; localStorage.setItem = __mpLs.s; localStorage.removeItem = __mpLs.r;`); }
    }
    // a caller with no place for the panel (the trainer) never asks the Permissions API: getUserMedia at once, as before the batch
    {
      tot.noAsk++;
      run(`__mpSet('prompt', 'ok'); globalThis.__mpRes = undefined; coachAcquireMic().then(v => { __mpRes = v; });`); await tick();
      if (run('JSON.stringify([__mpRes, __mp.q, __mp.gum])') !== '[true,0,1]') fail(`coachAcquireMic() with no place: [result, permission queries, getUserMedia] = ${run('JSON.stringify([__mpRes, __mp.q, __mp.gum])')} (want [true,0,1])`);
    }
    // the lines say "sound": scores and practice minutes are saved for everyone (review R2-5); EN and ES carry the same claim
    for (const [lang, key, want] of [['en', 'micpre.lineRec', 'No sound is saved unless you said yes'], ['es', 'micpre.lineRec', 'No se guarda ningún sonido, a menos que hayas dicho que sí'],
        ['en', 'micpre.line', 'No sound is recorded or sent anywhere'], ['es', 'micpre.line', 'No se graba ni se envía ningún sonido']]) {
      tot.wording++;
      const got = run(`setLang(${JSON.stringify(lang)}); t(${JSON.stringify(key)})`);
      if (!got.includes(want)) fail(`(${lang}) ${key} reads "${got}": it must say "${want}" (what is saved is sound, not "nothing")`);
    }
    run(`setLang('en')`);
    // the panel's line: one always-true line where a take can be recorded (records), "no sound is recorded" elsewhere, whatever micRecWanted() says
    for (const lang of ['en', 'es']) for (const [records, wanted] of [[true, false], [true, true], [false, true]]) {
      tot.lines++;
      run(`setLang(${JSON.stringify(lang)}); __mpSet('prompt', 'ok'); globalThis.__mpW = micRecWanted; micRecWanted = () => ${wanted};`);
      try { start('mp-host', `, records: ${records}`); await tick(); } finally { run('micRecWanted = __mpW;'); }
      const want = run(`escHtml(t(${JSON.stringify(records ? 'micpre.lineRec' : 'micpre.line')}))`), h = (els['mp-host'] || {}).innerHTML || '';
      if (!h.includes(want)) fail(`(${lang}) the panel with records ${records}, student said yes ${wanted}: want "${want}", drew ${h.replace(/\s+/g, ' ').slice(0, 200)}`);
      run('coachMicAskCancel()'); await tick();
    }
    // ... and through the real callers: the Listening Coach and Power Chord Switch (they record; the student said no) and Change Up (never records; said yes)
    for (const lang of ['en', 'es']) for (const [what, code, id, key, wanted] of [
        ['Listening Coach', `coach = { mode: 'melody', bpm: 60, beatMs: 1000, events: [], streakKey: 'k', desc: 'x', timeouts: [], card: { isConnected: true }, phase: 'ready', slots: [{ label: 'A', midi: 57, state: 'pending' }] }; coachRenderReady(); coachStartCheck();`, 'coach-body', 'micpre.lineRec', false],
        ['Power Chord Switch', `ccSetup('power'); ccStart();`, 'cc-body', 'micpre.lineRec', false], ['Change Up', `ccSetup(); ccStart();`, 'cc-body', 'micpre.line', true]]) {
      tot.lines++;
      run(`setLang(${JSON.stringify(lang)}); __mpSet('prompt', 'ok'); globalThis.__mpW = micRecWanted; micRecWanted = () => ${wanted};`);
      try { run(code); await tick(); } finally { run('micRecWanted = __mpW;'); }
      const want = run(`escHtml(t(${JSON.stringify(key)}))`), h = (els[id] || {}).innerHTML || '';
      if (!panelUp(id) || !h.includes(want)) fail(`(${lang}) ${what}'s own Start: panel ${panelUp(id)}, want the line "${want}", drew ${h.replace(/\s+/g, ' ').slice(0, 200)}`);
      run('coachMicAskCancel(); coach = null; ccStop();'); await tick();
    }
    run(`setLang('en')`);
    // every way out gives up a waiting panel and frees the mic start
    for (const [what, code] of [['coachMicOff()', 'coachMicOff()'], ['gamesStopMic()', 'gamesStopMic()'], ['ncStopAll() with a Note Call starting', `noteCalls.__mp = { starting: true }; try { ncStopAll(); } finally { delete noteCalls.__mp; }`]]) {
      tot.exits++;
      run(`__mpSet('prompt', 'ok')`); start('mp-host'); await tick();
      const p = panelUp('mp-host'); run(code); await tick();
      const st = run(`JSON.stringify([__mpRes, coachMicFailName, coachMicAsk === null, coachAcquirePending === null, __mp.gum])`);
      if (!p || st !== '[false,"cancelled",true,true,0]') fail(`${what} with the panel up: panel ${p}; [result, fail name, wait over, mic start free, getUserMedia] = ${st} (want [false,"cancelled",true,true,0])`);
    }
    {
      tot.exits++;
      run(`__mpSet('prompt', 'ok'); document.getElementById('mp-gone').isConnected = false;`); start('mp-gone'); await tick();
      const st = run(`JSON.stringify([__mpRes, coachMicFailName, coachMicAsk === null, coachAcquirePending === null, __mp.gum])`);
      if (panelUp('mp-gone') || st !== '[false,"cancelled",true,true,0]') fail(`a place that left the page before the panel: panel ${panelUp('mp-gone')}; [result, fail name, wait over, mic start free, getUserMedia] = ${st} (want [false,"cancelled",true,true,0])`);
    }
    // the tuner opened while the panel waited: the click closes it before getUserMedia (one mic owner)
    {
      tot.tuner++;
      run(`__mpSet('prompt', 'ok'); globalThis.__mpTu = { r: tunerRunning, c: closePopup, seen: '' };
        tunerRunning = true; closePopup = x => { __mpTu.seen += x + '@' + __mp.gum; tunerRunning = false; };`);
      try { start('mp-host'); await tick(); run('coachMicAskGo()'); await tick(); } finally { run('closePopup = __mpTu.c; tunerRunning = __mpTu.r;'); }
      if (run('__mpTu.seen') !== 'tuner@0' || run('__mp.gum') !== 1) fail(`the tuner opened while the panel waited: closed "${run('__mpTu.seen')}" (want "tuner@0": closed before getUserMedia), getUserMedia ${run('__mp.gum')}`);
    }
    // Note Call's own refusal: the lock-icon steps and its tap line, as its Start goes on by tapping
    {
      tot.noteCall++;
      run(`__mpSet('denied', 'NotAllowedError'); globalThis.__mpE = ensureCoachJs; ensureCoachJs = () => Promise.resolve();
        renderNoteCall({ type: 'notecall', strings: ['lowE', 'A'] }, 'mpk', 'mpw'); noteCalls.mpk.coach = true; ncStart('mpk');`);
      let msg = '';
      try { await tick(); msg = run('noteCalls.mpk.msg'); } finally { run('ensureCoachJs = __mpE; delete noteCalls.mpk;'); }
      if (msg !== run(`t('tools.micDenied') + ' ' + t('micpre.tapFrets')`)) fail(`Note Call refused the mic: its line is "${msg}" (want the lock-icon steps and "${run(`t('micpre.tapFrets')`)}")`);
    }
    {
      tot.noteCall++;
      run(`__mpSet('prompt', 'NotAllowedError'); globalThis.__mpE = ensureCoachJs; ensureCoachJs = () => Promise.resolve();
        renderNoteCall({ type: 'notecall', strings: ['lowE', 'A'] }, 'mpk', 'mpw'); noteCalls.mpk.coach = true; ncStart('mpk');`);
      let msg = '', retry = false;
      try { await tick(); msg = run('noteCalls.mpk.msg'); retry = run('coachMicRetry'); } finally { run('ensureCoachJs = __mpE; delete noteCalls.mpk;'); }
      if (!retry || msg !== run(`t('tools.micDenied') + ' ' + t('micpre.tapFrets')`)) fail(`Note Call, the browser's box closed (question still open ${retry}): its line is "${msg}" (want the lock-icon steps and the tap line: its Start goes on by tapping, so never "${run(`t('micpre.again')`)}")`);
    }
    {
      tot.noteCall++;
      run(`__mpSet('granted', 'ok'); globalThis.__mpE = ensureCoachJs; ensureCoachJs = () => Promise.resolve(); stopAllDemoAudio = () => { __mp.log.push(__mp.gum); };
        renderNoteCall({ type: 'notecall', strings: ['lowE', 'A'] }, 'mpk', 'mpw'); noteCalls.mpk.coach = true; ncStart('mpk');`);
      let got = '';
      try { await tick(); got = run('JSON.stringify([noteCalls.mpk.micOn, __mp.log])'); }
      finally { run('ensureCoachJs = __mpE; stopAllDemoAudio = __mpKeep.stop; ncStopAll(); delete noteCalls.mpk; coachMicOff();'); }
      if (!/^\[true,\[[^\]]*\b1\b/.test(got)) fail(`Note Call with the mic on: [listening, getUserMedia calls at each stopAllDemoAudio] = ${got} (want listening, and site audio silenced once getUserMedia has answered: a 1 in the list)`);
    }
    // a given-up start (Note Hunt, Pentatonic Simon) goes back to Start, and an old start never draws over a newer one (review R1-7)
    for (const [what, open, id, want] of [['Note Hunt', `fretStart()`, 'fret-body', /onclick="fretStart\(\)"/], ['Pentatonic Simon', `psgSetup(); psgStart();`, 'psg-body', /class="psg-legend"[\s\S]*onclick="psgStart\(\)"/]]) {
      tot.givenUp++;
      run(`__mpSet('prompt', 'ok'); ${open}`); await tick();
      const p = panelUp(id); run('coachMicAskCancel()'); await tick();
      const h = (els[id] || {}).innerHTML || '';
      if (!p || !want.test(h) || /coach-note/.test(h)) fail(`${what}: its panel given up, the screen shows ${h.replace(/\s+/g, ' ').slice(0, 160)} (want ${what === 'Note Hunt' ? 'a Start button' : 'its set-up screen'}, no empty note)`);
      run('fretStop(); psgStop();');
    }
    {
      tot.givenUp++;
      run(`__mpSet('prompt', 'ok'); fretStart();`); await tick();
      run(`navigator.permissions.query = () => new Promise(r => { __mp.ans = r; }); fretStart();`); await tick();
      const h = (els['fret-body'] || {}).innerHTML || '', starting = run(`t('games.fret.startingMic')`);
      if (!h.includes(starting) || /fretStart\(|coach-note/.test(h)) fail(`Note Hunt started again while its first start waited: the old start drew over the new one (${h.replace(/\s+/g, ' ').slice(0, 160)}; want the new start's "${starting}")`);
      run(`__mp.ans({ state: 'prompt' })`); await tick(); run('coachMicAskCancel(); fretStop();'); await tick();
    }
    // the browser's box closed with X: "Try again and choose Allow" comes with a button to try with (review R2-1)
    for (const [what, open, id, btn] of [['Note Hunt', `fretStart()`, 'fret-body', /onclick="fretStart\(\)"/], ['Pentatonic Simon', `psgSetup(); psgStart();`, 'psg-body', /onclick="psgStart\(\)"/]]) {
      tot.retryButton++;
      run(`__mpSet('prompt', 'NotAllowedError'); ${open}`); await tick(); run('coachMicAskGo()'); await tick();
      const h = (els[id] || {}).innerHTML || '', again = run(`t('micpre.again')`);
      if (!h.includes(again) || !btn.test(h)) fail(`${what}, the browser's box closed: the screen shows ${h.replace(/\s+/g, ' ').slice(0, 160)} (want "${again}" and a Start button)`);
      run('fretStop(); psgStop();');
    }
    // a permission question that never answers: the first start waits COACH_MIC_PERM_WAIT_MS (here at once), the next does not ask
    {
      tot.never++;
      run(`__mpSet('hangs', 'ok'); globalThis.__mpST = setTimeout; setTimeout = (f, ms) => { if (ms === COACH_MIC_PERM_WAIT_MS) Promise.resolve().then(f); return 0; };`);
      let got = '';
      try {
        start('mp-host'); await tick(); const a = run('JSON.stringify([__mpRes, __mp.q, __mp.gum])');
        run(`coachMicOff(); coachStream = null; localStorage.removeItem('gc-mic-ok');`); start('mp-host'); await tick(); got = a + ' ' + run('JSON.stringify([__mpRes, __mp.q, __mp.gum])');
      } finally { run('setTimeout = __mpST;'); }
      if (got !== '[true,1,1] [true,1,2]' || panelUp('mp-host')) fail(`a permission question that never answers: [result, queries, getUserMedia] after start 1 and 2 = ${got} (want [true,1,1] [true,1,2]: start 2 does not ask again)`);
      run('coachMicPermSlow = false;');
    }
    // a panel given up by a second start: the first returns false ('cancelled'), the second asks in its own place
    run(`__mpSet('prompt', 'ok'); globalThis.__mpA = undefined; globalThis.__mpB = undefined;
      coachAcquireMic({ el: document.getElementById('mp-a') }).then(v => { __mpA = [v, coachMicFailName]; });`);
    await tick();
    run(`coachAcquireMic({ el: document.getElementById('mp-b') }).then(v => { __mpB = v; });`);
    await tick();
    const panelB = /coachMicAskGo/.test((els['mp-b'] || {}).innerHTML || '');
    run('coachMicAskGo()'); await tick();
    if (JSON.stringify(run('__mpA')) !== '[false,"cancelled"]' || !panelB || run('__mpB') !== true || run('__mp.gum') !== 1) fail(`a second start while a panel waits: first ${JSON.stringify(run('__mpA'))} (want [false,"cancelled"]), second drew its panel ${panelB}, second ${run('__mpB')}, getUserMedia ${run('__mp.gum')} (want 1)`);
    // one blocked-mic wording: the tuner's, in both languages; Note Call adds its tap line; the box closed with X says "Start again" (not to Note
    // Call, whose Start goes on by tapping); a given-up start says nothing
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      for (const [name, retry, extra, want] of [['NotAllowedError', false, '', `t('tools.micDenied')`], ['NotAllowedError', false, 'micpre.tapFrets', `t('tools.micDenied') + ' ' + t('micpre.tapFrets')`],
          ['NotAllowedError', true, '', `t('micpre.again')`], ['cancelled', false, '', `''`]]) {
        tot.failMsgs++;
        const got = run(`coachMicFailName = ${JSON.stringify(name)}; coachMicRetry = ${retry}; coachMicFailMsg(${extra ? JSON.stringify(extra) : ''})`), want2 = run(want);
        if (got !== want2 || (name !== 'cancelled' && !/(lock icon|candado|Allow|Permitir)/.test(got))) fail(`(${lang}) coachMicFailMsg for ${name}${retry ? ' (question still open)' : ''}${extra ? ' + ' + extra : ''} reads "${got}", want "${want2}"`);
      }
    }
    run(`setLang('en'); coachMicFailName = ''; coachMicRetry = false;`);
    // every caller passes its place for the panel; the hidden trainer (no panel) is the only one that does not
    const callSrc = stripJsComments(siteSource('coach.js', ROOT)) + stripJsComments(siteSource('app.js', ROOT));
    tot.callersWithAsk = (callSrc.match(/coachAcquireMic\(\{ el: /g) || []).length;
    const bare = (callSrc.match(/coachAcquireMic\(\)/g) || []).length;
    tot.trainerCalls = (stripJsComments(readFileSync(join(ROOT, 'trainer-site-adapter.js'), 'utf8')).match(/coachAcquireMic\(\)/g) || []).length;
    if (bare) fail(`${bare} coachAcquireMic() call(s) in the site scripts pass no { el } — that start would never show the "Turn on the microphone" panel`);
    // the take's mic settings: only the seven keys, only true/false or numbers, never an id
    for (const [what, gs, want] of [['all reported', `() => __mpTrack.getSettings()`, '{"echoCancellation":false,"noiseSuppression":false,"autoGainControl":true,"sampleRate":48000,"channelCount":1,"latency":0.01}'],
        ['odd values', `() => ({ echoCancellation: 'no', sampleRate: NaN, channelCount: Infinity, autoGainControl: false, groupId: 'g' })`, '{"autoGainControl":false}'],
        ['none reported', `() => ({ deviceId: 'x' })`, 'null'], ['getSettings throws', `() => { throw new Error('x'); }`, 'null']]) {
      tot.settings++;
      const got = run(`JSON.stringify(micRecTrackSettings({ getAudioTracks(){ return [{ getSettings: ${gs} }]; } }), (k, v) => v === undefined ? 'UNDEFINED' : v)`);
      if (got !== want) fail(`micRecTrackSettings, ${what}: ${got}, want ${want}`);
    }
    // the seven names, never deviceId / groupId
    tot.keys++;
    if (run('MICREC_SETTING_KEYS.join()') !== 'echoCancellation,noiseSuppression,autoGainControl,voiceIsolation,sampleRate,channelCount,latency') fail(`MICREC_SETTING_KEYS is ${run('MICREC_SETTING_KEYS.join()')} (want the seven: echoCancellation,noiseSuppression,autoGainControl,voiceIsolation,sampleRate,channelCount,latency)`);
    // the recording path itself: micRecStart -> micRecStop -> micRecSaveNow (run up to the dev-bypass log, which prints the document it would write)
    {
      tot.takeDoc++;
      const doc = run(`(() => { const keep = { p: micRecPcm16, n: micRecMicName, ci: console.info, cu: currentUser, w: micRecWanted, cx: coachCtx, cs: coachStream };
        let seen = null, started = false;
        try {
          currentUser = { uid: 'dev-user', displayName: 'x' }; micRecPcm16 = () => new Int16Array(4); micRecMicName = () => 'mic'; console.info = (a, d) => { seen = d; }; micRecWanted = () => true;
          keep.host = location.hostname; location.hostname = 'site.example';   // not this computer: the dev-bypass log path (local recording mode is 1eh's)
          const node = () => ({ connect(){}, disconnect(){}, gain: { value: 1 } });
          coachCtx = { sampleRate: 48000, currentTime: 0, destination: {}, createMediaStreamSource: node, createScriptProcessor: node, createGain: node };
          coachStream = { getAudioTracks(){ return [__mpTrack]; }, getTracks(){ return [__mpTrack]; } };
          started = micRecStart('coach'); if (micRec) micRec.n = 48000;
          micRecSaveNow(micRecStop(), { fields: {}, expected: [], events: [] });
        } finally { micRecPcm16 = keep.p; micRecMicName = keep.n; console.info = keep.ci; currentUser = keep.cu; micRecWanted = keep.w; coachCtx = keep.cx; coachStream = keep.cs; if (keep.host) location.hostname = keep.host; }
        return JSON.stringify({ started, ms: seen ? seen.micSettings || null : 'NO DOCUMENT' }); })()`);
      if (doc !== '{"started":true,"ms":{"echoCancellation":false,"noiseSuppression":false,"autoGainControl":true,"sampleRate":48000,"channelCount":1,"latency":0.01}}') fail(`a take recorded through micRecStart/micRecStop/micRecSaveNow: ${doc} (want started and micSettings with the six reported keys)`);
    }
    // the set-up line on every mic set-up screen (EN and ES)
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const line = run(`t('micpre.setup')`);
      for (const [what, code, id] of [
        ['Listening Coach', `coach = { mode: 'melody', bpm: 60, beatMs: 1000, events: [], streakKey: 'k', desc: 'x', timeouts: [], card: { isConnected: false }, phase: 'ready', slots: [{ label: 'A', midi: 57, state: 'pending' }] }; coachRenderReady();`, 'coach-body'],
        ['Change Up', `ccSetup()`, 'cc-body'], ['Power Chord Switch', `ccSetup('power')`, 'cc-body'], ['Strum Radar', `srSetup()`, 'sr-body'],
        ['Note Runner', `nrSetup(); nr.phase = 'ready'; nrRenderReady();`, 'nr-body'], ['Finger Gym', `fgSetup(); nr.phase = 'ready'; nrRenderReady();`, 'nr-body'],
        ['Riff Runner, Wait Mode', `rnSetup(); rn.guitar = true; rn.phase = 'ready'; rnRenderReady();`, 'rn-body'], ['Pentatonic Simon (guitar)', `psgSetup()`, 'psg-body']]) {
        if (lang === 'en') tot.setupScreens++;
        run(`document.getElementById(${JSON.stringify(id)}).innerHTML = ''; ${code}`);
        const h = (els[id] || {}).innerHTML || '';
        if (h.split(line).length !== 2) fail(`(${lang}) the ${what} set-up screen carries the set-up line ${h.split(line).length - 1} times, want once`);
      }
    }
    run(`setLang('en'); coach = null; ccStop(); srStop(); nrStop(); rnStop(); psgStop();`);
    // mic-check.html: the site's constraints exactly, nothing saved or sent, no site script, linked from nowhere
    let mc = '';
    try { mc = readFileSync(join(ROOT, 'mic-check.html'), 'utf8'); } catch { fail('mic-check.html is missing'); }
    if (mc) {
      const code = (mc.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';
      const site = (siteSource('coach.js', ROOT).match(/coachStream = await navigator\.mediaDevices\.getUserMedia\((\{[\s\S]*?\})\);/) || [])[1];
      const page = (code.match(/const CONSTRAINTS = (\{[\s\S]*?\});/) || [])[1];
      tot.micCheck++;
      let same = false; try { same = !!site && !!page && JSON.stringify(vm.runInNewContext('(' + site + ')')) === JSON.stringify(vm.runInNewContext('(' + page + ')')); } catch {}
      if (!same) fail(`mic-check.html CONSTRAINTS is not the request coach.js coachAcquireMicInner makes (page: ${page ? page.replace(/\s+/g, ' ') : 'not found'}; site: ${site ? site.replace(/\s+/g, ' ') : 'not found'})`);
      tot.micCheck++;
      const sends = stripJsComments(code).match(/\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|firebase|WebSocket|EventSource|\bImage\(|\.src\s*=|\bimport\(|importScripts|\bwindow\.open\(|\blocation\s*=/g);
      if (sends) fail(`mic-check.html must save and send nothing; it uses ${[...new Set(sends)].join(', ')}`);
      tot.micCheck++;
      const csp = (mc.slice(0, mc.indexOf('<script>')).match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/i) || [])[1] || '';
      const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";
      if (csp !== CSP) fail(`mic-check.html needs exactly this CSP meta before its script (so "nothing is sent" is enforced): ${CSP}; it has ${csp || 'none'}`);
      // the page itself, run: a double-click opens one stream; a hidden tab (and a hide while the browser asks) leaves none open
      for (const what of ['double-click', 'hidden', 'hidden while asking']) {
        tot.micCheck++;
        const els2 = {}, docL = {}, spy = { gum: 0, live: 0, pend: [] };
        const el = id => els2[id] || (els2[id] = { _l: {}, addEventListener(t, f){ this._l[t] = f; }, style: {}, textContent: '', hidden: false, disabled: false, className: '', innerHTML: '', appendChild(){}, tBodies: [{ innerHTML: '', appendChild(){} }], getContext: () => null });
        const track = () => { spy.live++; let on = true; return { label: '', getSettings: () => ({}), getCapabilities: () => ({}), stop(){ if (on){ on = false; spy.live--; } } }; };
        const node = () => ({ connect(){}, disconnect(){}, gain: {} });
        const pctx = { document: { getElementById: el, documentElement: {}, createElement: () => el('x' + Math.random()), body: el('body'), hidden: false, addEventListener(t, f){ docL[t] = f; } },
          navigator: { mediaDevices: { getUserMedia(){ spy.gum++; return new Promise(res => spy.pend.push(() => { const t = track(); res({ getAudioTracks: () => [t], getTracks: () => [t] }); })); } } },
          AudioContext: class { constructor(){ Object.assign(this, { state: 'running', sampleRate: 48000, destination: {}, createMediaStreamSource: node, createScriptProcessor: node, createGain: node }); } close(){} resume(){ return Promise.resolve(); } },
          performance, Math, setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){}, requestAnimationFrame: () => 1, cancelAnimationFrame(){}, getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener(){} };
        pctx.window = pctx;
        let got = '';
        try {
          vm.createContext(pctx); vm.runInContext(code, pctx);
          const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)); };
          const hide = () => { pctx.document.hidden = true; if (docL.visibilitychange) docL.visibilitychange(); };
          el('btn-start')._l.click();
          if (what === 'double-click') el('btn-start')._l.click();
          if (what === 'hidden while asking') hide();
          spy.pend.splice(0).forEach(f => f()); await flush();
          if (what === 'hidden') { hide(); await flush(); }
          got = `getUserMedia ${spy.gum}, streams open ${spy.live}`;
        } catch (e) { got = 'threw ' + e.message; }
        const want = what === 'double-click' ? 'getUserMedia 1, streams open 1' : 'getUserMedia 1, streams open 0';
        if (got !== want) fail(`mic-check.html, ${what}: ${got} (want ${want})`);
      }
      tot.micCheck++;
      if (/<script\b[^>]*\bsrc=/i.test(mc)) fail('mic-check.html loads a script file — it is standalone');
      tot.micCheck++;
      const linkers = ['index.html', 'app.js', 'coach.js', 'teacher.js'].filter(f => { try { return /mic-check\.html/.test(f.endsWith('.html') ? readFileSync(join(ROOT, f), 'utf8') : stripJsComments(siteSource(f, ROOT))); } catch { return false; } });
      if (linkers.length) fail(`mic-check.html is hidden (teacher-only, direct address): ${linkers.join(', ')} links to it`);
    }
  } catch (e) { fail(`the mic-start run threw (${e.message})`); }
  finally {
    run(`coachMicAskCancel(); coachMicOff(); coachStream = null; coachMicFailName = ''; AudioContext = __mpKeep.ac; navigator.mediaDevices = __mpKeep.md;
      if (__mpKeep.perm) navigator.permissions = __mpKeep.perm; else delete navigator.permissions; micRecShouldAsk = __mpKeep.ask; stopAllDemoAudio = __mpKeep.stop; setLang('en');`);
  }
  for (const [k, n] of Object.entries(PIN)) if (tot[k] !== n) fail(`${tot[k]} ${k}, pinned ${n} — the check went partly blind (or grew: re-pin on purpose)`);
  if (bad === 0) ok(`${tot.states} permission states run through the real coachAcquireMic (granted: no panel; prompt: getUserMedia only on "Turn on the microphone", then Allow or the box closed (question still open); denied: getUserMedia still judges, allowed or refused; no API or a throw: as before), always with the site's constraints; ${tot.flag} gc-mic-ok cases (skips the panel and the question, set by a success, removed by a refusal, storage that throws = no flag); ${tot.lines} panel lines (EN + ES, direct and through the Listening Coach, Power Chord Switch and Change Up starts: the always-true line where a take can be recorded, whatever micRecWanted() says; "no sound is recorded" elsewhere); ${tot.exits} ways out (coachMicOff, gamesStopMic, ncStopAll, the place gone) give up the panel and free the mic start; the tuner opened while it waited is closed before getUserMedia; Note Call's refusal keeps its tap line; a question that never answers is asked once; a waiting panel gives way to a second start; ${tot.failMsgs} blocked-mic lines (the tuner's lock-icon steps, Note Call's tap line, "Try again" when the box was closed; EN + ES); ${tot.callersWithAsk} callers pass their panel place and only the trainer's ${tot.trainerCalls} calls do not; ${tot.settings} micSettings cases keep only the seven keys (pinned) as true/false or numbers, and a take recorded through micRecStart/micRecStop/micRecSaveNow carries them; the set-up line appears once on each of ${tot.setupScreens} mic set-up screens (EN + ES); mic-check.html: ${tot.micCheck} pins (same constraints, sends nothing, its exact CSP, no script file, linked from nowhere, and the page run: a double-click opens one stream, a hidden tab leaves none); round 2: ${tot.flag} flag cases include a missing mic (never sets it, never removes it), the trainer (${tot.noAsk}) never asks the API, ${tot.wording} lines say "sound" (EN + ES), ${tot.givenUp} given-up starts go back to Start and never draw over a newer one, ${tot.retryButton} "Try again" lines come with a Start button, ${tot.noteCall} Note Call cases (lock-icon + tap line, also after the box was closed; site audio silenced once the mic answers)`);
}

/* 1ex. The ways out of a recorded Listening Coach take (2026-11-18, review of the coach-core.js split, R1-1): coachClose() calls
   coachMicOff() behind a typeof guard since coachMicOff moved to coach-score.js, and a typo or a rename in that guard would leave the mic
   and the recording running when the card closes, with no other check turning red. tools/mic-sim/coach-take-save.mjs runs the real
   coachClose / coachInterrupt / gamesHideStop / coachMicOff / micRec* in mic-sim's vm site (about 6 s). */
const COACH_TAKE_SAVE_PIN = 9;
function checkCoachTakeSave() {
  head('1ex. Listening Coach: every way out of a recorded take stops the mic and saves or keeps the right take (coach-take-save.mjs, run)');
  const fail = m => { err(m); TALLY.problems++; };
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'mic-sim', 'coach-take-save.mjs'), '--root=' + ROOT], { encoding: 'utf8', timeout: 120000 });
  const m = /coach-take-save: (\d+) of (\d+) cases pass/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('1ex: tools/mic-sim/coach-take-save.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /^FAIL|✗|Error|not defined/.test(l)).slice(0, 6)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== COACH_TAKE_SAVE_PIN || +m[2] !== COACH_TAKE_SAVE_PIN) fail(`1ex: coach-take-save passed ${m[1]} of ${m[2]} cases; pinned at ${COACH_TAKE_SAVE_PIN} — re-pin only for a case added or removed on purpose`);
  else ok(`coach-take-save: ${m[1]} of ${COACH_TAKE_SAVE_PIN} ways out of a recorded take (finish, I'm done, close, hidden tab, …) stop the mic and save or keep the right take`);
}

/* ════════════════════════════════════════════════════════════════════
   1gh. NOTE RUNNER: FRETBOARD (coach-fretrunner.js; 2026-12-13 site review: no committed test read the game). Run in
   1ca's loaded scripts (COACH_SANDBOX), nothing in a browser:
   - FB_LEVELS: the 4 scale levels, then one level a Riff Runner song (RN_SONGS), in that order, every one marked fb.
   - The steps each level has (fbSteps) are pinned: beats 1 and 3, every beat, every note, with a step left out when
     it keeps the same notes as the next one. Each step's notes (fbGen) are the whole round's (fbGenAll) that its
     rule keeps.
   - fbPick(i) opens the level on its FIRST step, the game is nr.fb, and an unknown step falls back to the first.
   - The level screen draws one step button a step (none for a one-step level), exactly one pressed, the chosen one.
   - The mixed-note walk (fbGenAll on em-mix / am-mix): 3000 rounds each, every note in the level's scale, never the
     same place three times running.
   - The fall columns (fbNeck): the first line is ON the nut (trainerFretboardSvg's own nut, its rect's centre),
     one line a fret wire after it, fret width apart.
   - The results screen: a pass with a next step offers "Next: <step>" for this level; a pass on the last step and a
     fail offer no next step.
   ════════════════════════════════════════════════════════════════════ */
function checkFretRunner() {
  head('1gh. Note Runner: Fretboard: its levels, the steps of each, the default step, the mixed-note walk, the fall columns (run)');
  let bad = 0;
  const fail = m => { err('1gh (Note Runner: Fretboard): ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the game was NOT run"); return; }
  const { run } = COACH_SANDBOX;
  const STEPS_PIN = { 'em-run': 'strong all', 'em-mix': 'strong all', 'am-run': 'strong all', 'am-mix': 'strong all',
    'song-sna': 'strong all', 'song-watchtower': 'strong beat all', 'song-luna': 'strong all', 'song-sweetchild': 'all' };
  let r;
  try {
    r = JSON.parse(run(`(() => {
      const out = { levels: [], songs: RN_SONGS.map(s => 'song-' + s.id), picks: [], walks: {}, cols: null, done: [] };
      const keep = typeof nr === 'undefined' ? null : nr;
      try {
        FB_LEVELS.forEach((lv, i) => {
          const steps = fbSteps(lv).map(st => st.id);
          const all = fbGenAll(lv).filter(n => !n.rest);
          const sub = [];   /* each step's notes are the whole round's its rule keeps (the scale runs and songs are fixed, so read the same round) */
          if (!/-mix$/.test(lv.id)) for (const id of steps) {
            const got = fbGen({ ...lv, step: id }).filter(n => !n.rest).map(n => n.beat + ':' + n.midi).join(' ');
            const want = all.filter(n => FB_STEPS.find(x => x.id === id).keep(n.beat)).map(n => n.beat + ':' + n.midi).join(' ');
            sub.push(got === want ? 'ok' : id + ' differs');
          }
          out.levels.push({ id: lv.id, fb: lv.fb === true, steps: steps.join(' '), sub: sub.filter(x => x !== 'ok') });
          fbSetup(); fbPick(i);
          const html = document.getElementById('nr-body').innerHTML || '';
          const btns = (html.match(/class="tp-btn fb-step[^"]*"/g) || []).length;
          const pressed = (html.match(/aria-pressed="true"/g) || []).length;
          const onFirst = nr.lv.step;
          const pressedIsFirst = steps.length < 2 || new RegExp('aria-pressed="true" onclick="fbPick\\\\(' + i + ', &quot;' + steps[0] + '&quot;\\\\)"').test(html);
          fbPick(i, 'all'); const all2 = nr.lv.step;
          fbPick(i, 'nonsense'); const junk = nr.lv.step;
          out.picks.push({ id: lv.id, game: nr.fb === true && nr.level === i, onFirst, all2, junk, btns, pressed, pressedIsFirst });
        });
        for (const id of ['em-mix', 'am-mix']) {
          const lv = FB_LEVELS.find(l => l.id === id), places = new Set(lv.scale.map(p => p[0] + ':' + p[1]));
          let triples = 0, outside = 0, notes = 0;
          for (let k = 0; k < 3000; k++) {
            const ns = fbGenAll(lv).filter(n => !n.rest);
            ns.forEach((n, j) => { notes++; if (!places.has(n.string + ':' + n.fret)) outside++;
              if (j >= 2 && n.midi === ns[j - 1].midi && n.midi === ns[j - 2].midi) triples++; });
          }
          out.walks[id] = { triples, outside, notes };
        }
        fbSetup(); fbPick(0);
        const s = { notes: fbGen(nr.lv), playable: fbGen(nr.lv).filter(n => !n.rest) };
        const svg = fbNeck(s).svg;
        const nut = svg.match(/<rect x="([\\d.]+)" y="[\\d.-]+" width="5"/);
        const xs = [...svg.matchAll(/<line x1="([\\d.]+)" y1="[\\d.-]+" x2="[\\d.]+" y2="[\\d.-]+" class="fb-col"/g)].map(m => +m[1]);
        out.cols = { nut: nut ? +nut[1] + 2.5 : null, xs };
        const runDone = (step, passed) => { fbSetup(); fbPick(5, step); Object.assign(nr, { errs: [], acc: passed ? 90 : 50, passed,
          playable: fbGen(nr.lv).filter(n => !n.rest).map(n => ({ ...n, result: 'perfect' })) });
          fbRenderDone(1, 0, 0, 1); const h = document.getElementById('nr-body').innerHTML || '';
          return [step, passed, (h.match(/fbPick\\(5, &quot;(\\w+)&quot;\\)">Next: /) || [])[1] || '-', /fbPick\\(6\\)/.test(h)].join(' '); };
        out.done = [runDone('strong', true), runDone('beat', true), runDone('all', true), runDone('strong', false)];
      } finally { nr = keep; }
      return JSON.stringify(out);
    })()`));
  } catch (e) { fail('the game threw: ' + e.message); return; }
  const ids = r.levels.map(l => l.id).join(' ');
  const wantIds = ['em-run', 'em-mix', 'am-run', 'am-mix', ...r.songs].join(' ');
  if (ids !== wantIds) fail(`FB_LEVELS is ${ids}, want ${wantIds} (the scales, then one level a Riff Runner song)`);
  for (const l of r.levels) {
    if (!l.fb) fail(`level ${l.id} is not marked fb`);
    if (!(l.id in STEPS_PIN)) fail(`level ${l.id} has no pinned steps: add it to STEPS_PIN with the steps it should have`);
    else if (l.steps !== STEPS_PIN[l.id]) fail(`level ${l.id} has the steps "${l.steps}", pinned "${STEPS_PIN[l.id]}"`);
    if (l.sub.length) fail(`level ${l.id}: a step's notes are not the whole round's its rule keeps (${l.sub.join(', ')})`);
  }
  for (const p of r.picks) {
    const first = (STEPS_PIN[p.id] || '').split(' ')[0], n = (STEPS_PIN[p.id] || '').split(' ').length;
    if (!p.game) fail(`fbPick(${p.id}) did not open the level in the fretboard game`);
    if (p.onFirst !== first) fail(`fbPick(${p.id}) opens on step ${p.onFirst}, want its first step ${first}`);
    if (p.all2 !== 'all') fail(`fbPick(${p.id}, 'all') opens on ${p.all2}`);
    if (p.junk !== first) fail(`fbPick(${p.id}, an unknown step) opens on ${p.junk}, want the first step ${first}`);
    const wantBtns = n < 2 ? 0 : n;
    if (p.btns !== wantBtns || p.pressed !== (wantBtns ? 1 : 0) || !p.pressedIsFirst) fail(`level screen of ${p.id}: ${p.btns} step buttons, ${p.pressed} pressed${p.pressedIsFirst ? '' : ', not the first step'} (want ${wantBtns}, ${wantBtns ? 1 : 0} pressed, the first)`);
  }
  for (const [id, w] of Object.entries(r.walks)) {
    if (w.triples) fail(`${id}: the same note three times running ${w.triples} times in 3000 rounds (${w.notes} notes)`);
    if (w.outside) fail(`${id}: ${w.outside} notes outside the scale`);
  }
  const xs = r.cols.xs, gap = xs.length > 2 ? xs[2] - xs[1] : 0;
  if (r.cols.nut == null || !xs.length || Math.abs(xs[0] - r.cols.nut) > 0.01) fail(`the first fall column line is at x=${xs[0]}, the nut at ${r.cols.nut}: want it on the nut`);
  if (xs.length !== 13 || xs.some((x, i) => i && Math.abs(x - xs[i - 1] - gap) > 0.01)) fail(`${xs.length} column lines (want 13 for frets 0-12), not one fret apart: ${xs.join(', ')}`);
  const wantDone = ['strong true beat false', 'beat true all false', 'all true - true', 'strong false - true'];
  if (r.done.join(' | ') !== wantDone.join(' | ')) fail(`the results screen offers ${r.done.join(' | ')}; want ${wantDone.join(' | ')} (step, passed, next step offered, Next level offered)`);
  if (!bad) ok(`1gh: ${r.levels.length} levels (4 scales + ${r.songs.length} songs), steps as pinned, each step's notes the ones its rule keeps; ${r.picks.length} level screens open on the first step with one pressed button (an unknown step too); 6000 mixed rounds (${r.walks['em-mix'].notes + r.walks['am-mix'].notes} notes) never repeat a note three times or leave the scale; 13 fall columns from the nut, a fret apart; 4 results screens offer the right next step`);
}

export { checkToneTest, checkChordBlitzRanks, checkCoachNotesDecide, checkClampedSteps, checkCountIn, checkMicStart,
  checkCoachTakeSave, checkFretRunner };
