/* tools/checks/coach-strum.mjs — the strum-pattern check and the Power Chord Switch take evaluator.
   Sections: 1eh, 1gi, 1cl.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteSource, siteText } from '../site-src.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { ROOT, C, ok, err, head, TALLY, jsFunctionBody, stripJsComments } from './lib.mjs';
import { COACH_SANDBOX } from './coach-verdicts.mjs';
/* 1eh. The strum-pattern check (coach-strumcheck.js, 2026-11-14; Jonathan: judge "both on chords and strumming pattern", "listens to
   pattern in the right slot", "strum in rest counts against", "medium strict", "check chord on the first down strum only"). Pinned and
   RUN in 1ca's sandbox (the real site scripts):
     - the data: exactly one strum spec carries `listen`, it is `true`, on ca-52's one step (its own activity since 2026-11-14:
       Jonathan, "Its own activity", "2 full rounds"; ca-46 no longer carries it), pattern D.DU.UDU, bars
       D5 D5 C5 C5 G5 G5 D5 D5 (rests on slots 1 and 4);
     - the button: buildStrum draws exactly one data-strumcheck button for it (inside the BPM group, carrying the pattern, the bars and
       every chord's notes) and none for any other strum step, none without a keyPrefix, none in the teacher console (strumCheckBtnHtml
       run with IS_TEACHER_MODE true);
     - the window: SC_WIN_FRAC is 0.45 (Jonathan, 2026-11-14, after a real guitar: "slightly more permissive to start"; it was 0.35,
       "medium"); scOnset, run, takes a strum 0.44 of an eighth off its slot and not one 0.46 off, in
       both directions; a strum near a slot where the hand misses is a fault (an extra), and a bar with one says so. That pin hands
       scOnset the slot directly. Through the grid search (scHearStrum, scAnchor, scAnchorSearch): before rule AD the search excused
       about half the strums on a rest on the bench (51 of 120 caught, review round 4, R4-1); with AD (2026-11-16) 114 of 120. The
       pin "ONE EXTRA STRUM ON A REST" runs 71 such rounds (bar 2's two rests, bar 1's second) and wants each extra called; an extra on
       bar 1's first rest is not pinned (AD does not fix it), but bar 2 must stay right after one (review R5-1); the lock's cases and a
       floor for players whose beat moves (R5-3); SC_ANCHOR_LOCK / SC_ANCHOR_LOCK_MIN pinned;
     - the chord: only a strum on slot 0 opens a chord reading; the reading's verdict is SC_CHORD_RULE's (rule 'c', pinned) and all
       three rules give their pinned answers on scripted readings (G5 after C5: G alone, a D, a C, the held C5's C and G);
     - saves nothing: the part never names saveGames, games, progress, caSteps, flushSave or storage, and a whole finish (scFinish and
       its report) run with a counting saveGames leaves games untouched and saveGames uncalled;
     - the end line at 1 bar and at many, in both languages;
     - the tempo (Jonathan, 2026-11-14: "Start 85, no limit", one tempo, then "the tempo scroll at the top is sufficient"): the button
       is never disabled; ca-52's slider is drawn at 85 when nothing is stored; scOpen, run, takes the step slider's tempo and the
       slider moved between rounds reaches the open check; the strip draws no tempo control; during a round the slider, Play clicks
       and the Metronome's Start/Stop and tempo are disabled and moving the slider changes nothing; Stop, an interrupt and close give
       them back;
     - the screen (Jonathan, 2026-11-14: no box, one button under the board, no written list of faults): the button in a row under the
       board, not in the BPM group; the part draws no block element (a <div) anywhere, so the row stays one line; no per-bar sentence
       after a round (their strings are gone); the frame around the board pulses once a beat and marks each bar's 1, only with the
       Metronome on, cleared on every exit;
     - the check's own strum ratios (SC_ONSET_RATIO / SC_HF_RATIO), run through its own scHearStrum (coach-strumcheck.js, since
       2026-11-14): a 1.3x jump is a strum for the check and not for Strum Radar's srHearStrum; the shared CHK_ONSET_RATIO /
       CHK_HF_RATIO stay 1.4 / 1.7;
     - what was built and not guarded (review round 4, R4-3: thirteen planted faults had left this check green; all thirteen now turn
       it red): the round's life on a made-up clock, through the real start, loop, Stop, interrupt and close with a stub stream (the
       mic off, no timer or frame left and the capture let go after a full round, a Stop, a start in a hidden tab, a close and an
       interrupt; a recorded round saves its take, `complete` only when it was played to the end; a round Stopped before bar 1 ended
       saves none, R4-4); "could not hear any strums" only when no sound was heard inside the bars; the chord readings' level gate,
       their clarity and their end, through the real scReadChord; rule b's 0.15 share from both sides; a strum slot already called
       keeps its verdict; a slot is called SC_MISS_GRACE after its window; SC_MISS_GRACE, SC_CHORD_CLARITY and SC_REC_MAX_SEC pinned. */
/* The made-up student every take-save test above signs in as (W18, review of 3792deb: a student with no email let a planted
   `owner: currentUser.email` pass). Each value below, and the email's local part, must appear NOWHERE in a saved take. */
const TAKE_USER = { uid: 'test-student-0', displayName: 'Test 0', email: 'test-0-student@example.com', photoURL: 'https://example.com/photos/test-0-student.png' };
const TAKE_ID_VALS_JS = JSON.stringify([TAKE_USER.displayName, TAKE_USER.email, TAKE_USER.email.split('@')[0], TAKE_USER.photoURL]);
async function checkStrumCheck() {
  head('1eh. The strum-pattern check on ca-52: the step, the button, the window, the chord on the 1, two full rounds tick the step (run)');
  let bad = 0;
  const fail = m => { err('1eh (strum-pattern check): ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the strum-pattern check was NOT run"); return; }
  const { run } = COACH_SANDBOX;
  const n = { pins: 0, onsets: 0, chords: 0, lines: 0, strumSteps: 0, sweeps: 0, tempos: 0, saves: 0, again: 0, reads: 0, nothing: 0, life: 0, restExtras: 0, bar1Extras: 0, lockCases: 0, lateTraps: 0, gameTakes: 0, idScans: 0, noteStarts: 0 };
  const PIN = { pattern: 'D.DU.UDU', bars: 'D5 D5 C5 C5 G5 G5 D5 D5', rests: '1,4', win: 0.45, rule: 'oc', ratio: 1.15, hfRatio: 1.3, startBpm: 85, octTol: 0.6, missGrace: 60, clarity: 0.55, recMax: 60,
    anchor: { range: 1, step: 5, span: 8, rest: -1.5, wide: 4, wideMin: 6, wideSlack: 1.5, wideAccept: 1, wideTight: 0.15, lock: 0.25, lockMin: 4 }, gate: { level: 0.012, pct: 0.2, floor: 0.003, skip: 300, pre: 20, post: 150 }, octOk: 1, octWrong: 2 };
  try {
    const found = JSON.parse(run(`JSON.stringify(CLASS_ACTIVITIES.flatMap(a => (a.steps || []).map((s, si) => ({ id: a.id, si, path: s.path || null, strum: s.strum || null }))).filter(x => x.strum).map(x => ({ id: x.id, si: x.si, path: x.path, listen: 'listen' in x.strum ? x.strum.listen : '(none)', pattern: x.strum.pattern, bars: x.strum.bars.join(' ') })))`));
    n.strumSteps = found.length;
    const listening = found.filter(x => x.listen !== '(none)');
    if (listening.length !== 1) fail(`${listening.length} strum steps carry "listen" (${listening.map(x => x.id + ' step ' + (x.si + 1)).join(', ') || 'none'}); want exactly one, ca-52's eight bars`);
    const L = listening[0];
    if (L){
      n.pins++;
      if (L.listen !== true) fail(`${L.id} step ${L.si + 1}: listen is ${JSON.stringify(L.listen)}, want true`);
      if (L.id !== 'ca-52' || L.path !== null || L.si !== 0) fail(`the listening step is ${L.id} step ${L.si + 1} (path ${L.path}); want ca-52's one step`);
      if (L.pattern !== PIN.pattern) fail(`its pattern is "${L.pattern}", want "${PIN.pattern}"`);
      if (L.bars !== PIN.bars) fail(`its bars are "${L.bars}", want "${PIN.bars}"`);
      const rests = run(`scPatternSlots(${JSON.stringify(L.pattern)}).map((x, k) => x.strum ? -1 : k).filter(k => k >= 0).join(',')`);
      if (rests !== PIN.rests) fail(`scPatternSlots reads the slots where the hand misses as [${rests}], want [${PIN.rests}]`);
      /* the button, from the site's own builder */
      const html = run(`buildStrum(CLASS_ACTIVITIES.find(a => a.id === 'ca-52').steps[${L.si}].strum, { keyPrefix: 'bpm:ca:ca-52:${L.si}:strum' })`);
      const btns = html.match(/data-strumcheck="/g) || [];
      if (btns.length !== 1) fail(`buildStrum drew ${btns.length} strum-check buttons on the listening step, want 1`);
      /* the button UNDER the board (Jonathan, 2026-11-14: "it should be underneath"), in the row .sc-row, and not with the tempo */
      const grp = /<span class="bpm-control-group">([\s\S]*?)<\/span><\/div>/.exec(html);
      if (!grp || /data-strumcheck=/.test(grp[1]) || !/class="bpm-slider"/.test(grp[1])) fail('the strum-check button is in the step\'s BPM group (it belongs in the row under the board), or the group has no slider');
      const iBoard = html.indexOf('class="strum-board"'), iRow = html.indexOf('<div class="sc-row">'), iBtn = html.indexOf('data-strumcheck=');
      if (!(iBoard >= 0 && iRow > iBoard && iBtn > iRow)) fail(`the strum-check button is not in a row under the board (board at ${iBoard}, row at ${iRow}, button at ${iBtn})`);
      if (!/class="sc-play-label" data-i18n="sc\.play"/.test(html)) fail('the button does not carry its one wording key, sc.play');
      /* the step's first tempo is 85 (Jonathan, 2026-11-14: "it also seemed to be default 60"): the slider drawn with nothing stored */
      n.pins++;
      run(`try { localStorage.removeItem('bpm:ca:ca-52:${L.si}:strum'); } catch(e){}`);
      const html85 = run(`buildStrum(CLASS_ACTIVITIES.find(a => a.id === 'ca-52').steps[${L.si}].strum, { keyPrefix: 'bpm:ca:ca-52:${L.si}:strum' })`);
      const v85 = (/class="bpm-slider"[^>]*value="(\d+)"/.exec(html85) || /value="(\d+)"[^>]*class="bpm-slider"/.exec(html85) || [])[1];
      if (v85 !== String(PIN.startBpm)) fail(`ca-52's tempo slider is drawn at ${v85} with nothing stored, want ${PIN.startBpm}`);
      if (!/onclick="coachOpenLazy\(this\)"/.test(html)) fail('the strum-check button does not open through coachOpenLazy');
      const m = /data-strumcheck="([^"]*)"/.exec(html);
      if (m){
        const d = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
        const want = JSON.parse(run(`JSON.stringify(CLASS_ACTIVITIES.find(a => a.id === 'ca-52').steps[${L.si}].strum)`));
        if (d.pattern !== want.pattern || d.bars.join(' ') !== want.bars.join(' ')) fail('the button carries another pattern or other bars than the step');
        Object.keys(want.chords).forEach(c => { if (!d.chords[c] || d.chords[c].midi.join() !== want.chords[c].midi.join()) fail(`the button carries other notes for ${c} than the step`); });
      }
      if (/data-strumcheck=/.test(run(`buildStrum(CLASS_ACTIVITIES.find(a => a.id === 'ca-52').steps[${L.si}].strum, {})`))) fail('a board with no keyPrefix (the paths chooser\'s silent preview) drew the strum-check button');
      const others = run(`CLASS_ACTIVITIES.flatMap(a => (a.steps || []).map((s, si) => ({ a, s, si }))).filter(x => x.s.strum && !('listen' in x.s.strum)).filter(x => /data-strumcheck=/.test(buildStrum(x.s.strum, { keyPrefix: 'k' }))).map(x => x.a.id + ' step ' + (x.si + 1)).join(', ')`);
      if (others) fail('buildStrum drew the strum-check button on a step without listen: ' + others);
    }
    /* the teacher console never gets it: strumCheckBtnHtml run in its own context with IS_TEACHER_MODE true, and false as the control */
    const src = siteSource('app.js', ROOT), fm = /\nfunction strumCheckBtnHtml\([\s\S]*?\n}\n/.exec(src);
    if (!fm) fail('app/tab.js no longer has strumCheckBtnHtml');
    else for (const teacher of [true, false]){
      const c = { escAttr: x => String(x), escHtml: x => String(x), t: k => k, IS_TEACHER_MODE: teacher, out: '' };
      vm.createContext(c);
      vm.runInContext(fm[0] + `\nout = strumCheckBtnHtml({ listen: true, pattern: 'D.DU.UDU', bars: ['D5'], chords: { D5: { midi: [50, 57, 62] } } }, 'k');`, c);
      if (teacher && c.out) fail('strumCheckBtnHtml draws the button in the teacher console (IS_TEACHER_MODE): the console must never open the mic');
      if (!teacher && !/data-strumcheck=/.test(c.out)) fail('strumCheckBtnHtml draws nothing for a student (control)');
      if (!teacher && /<button[^>]*\sdisabled[\s>]/.test(c.out)) fail('the strum check button is drawn disabled: there is no tempo limit (Jonathan, 2026-11-14: "Start 85, no limit")');
      n.pins++;
    }
    /* The tempo: no limit ("Start 85, no limit"), one tempo with the step's slider, locked during a round (below). */
    if (L) {
      const stepHtml = run(`buildStrum(CLASS_ACTIVITIES.find(a => a.id === 'ca-52').steps[${L.si}].strum, { keyPrefix: 'bpm:ca:ca-52:${L.si}:strum' })`);
      const range = /class="bpm-slider"[^>]*min="(\d+)"[^>]*max="(\d+)"/.exec(stepHtml);
      if (/sc-limit|\sdisabled[\s>]/.test(stepHtml)) fail('the listening step still draws a tempo-limit line or a disabled button');
      if (!range) fail('the listening step has no tempo slider to read its range from');
      else {
        const hi = Number(range[2]);
        /* One tempo, the step's slider (Jonathan, 2026-11-14: "even when i set the metronome to 85 prior it started at 60"; "the tempo
           scroll at the top is sufficient to set the tempo"): the check takes the tempo on the step's slider (drawn from its saved value,
           85 when never set); the slider moved between rounds changes the open check; the strip has no tempo control of its own. Run
           through the real scOpen / scSliderMoved with a stub slider and Play clicks; scStart (which scOpen calls) held for the run. */
        const tempo = (stored, moveTo) => JSON.parse(run(`(() => {
          const mk = v => ({ value: String(v), max: '${hi}', dataset: { key: 'sc-test-key' }, parentNode: null, disabled: false, setAttribute(){}, removeAttribute(){} });
          const slider = mk(${stored} != null ? ${stored} : ${PIN.startBpm}), clicks = { disabled: false, setAttribute(){}, removeAttribute(){} };
          const group = { querySelector(q){ return q === '.bpm-slider' ? slider : q === '.strum-clicks-btn' ? clicks : null; }, insertAdjacentElement(){}, closest(){ return null; } };
          const body = { querySelector(q){ return q === '.bpm-control-group' ? group : null; }, querySelectorAll(){ return []; } };
          const btn = { dataset: { strumcheck: ${JSON.stringify(JSON.stringify({ pattern: PIN.pattern, bars: PIN.bars.split(' '), chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } } }))}, scWhere: 'sc-test-key' }, parentElement: null, closest(q){ return q === '.tab-body' ? body : null; }, insertAdjacentElement(){}, querySelector(){ return null; }, classList: { add(){}, remove(){} } };
          const keepStart = scStart; scStart = () => {};
          try { localStorage.removeItem('sc-test-key'); if (${stored} != null) localStorage.setItem('sc-test-key', String(${stored}));
            scOpen(btn); if (!sc) return JSON.stringify(null);
            const start = sc.bpm, shown = slider.value, tempoCtl = /tp-btn|BPM/.test(document.getElementById('coach-body').innerHTML);
            let moved = null; if (${moveTo} != null){ slider.value = String(${moveTo}); onBpmSliderChange(slider); moved = sc.bpm; }
            /* a round: everything locked, the slider cannot change the tempo; every way out gives the controls back */
            const m = document.getElementById('metro-btn'), b = document.getElementById('bpm-slider'); m.disabled = false; b.disabled = false;
            /* the Metronome tool's -5 / -1 / +1 / +5 (review R1-1), served to scLock's query */
            const nudges = [0, 1, 2, 3].map(() => ({ disabled: false, setAttribute(){}, removeAttribute(){} })), keepQSA = document.querySelectorAll;
            document.querySelectorAll = q => q === '#metro-popup .tp-ctrl .tp-btn' ? nudges : keepQSA.call(document, q);
            const ctl = () => [slider.disabled, clicks.disabled, m.disabled, b.disabled, ...nudges.map(x => x.disabled)].map(Number).join('');
            const exits = {};
            for (const way of ['finish', 'interrupt', 'close']) {
              if (!sc) scOpen(btn);
              sc.phase = 'listening'; sc.timeouts = []; scLock(true); const during = ctl(); const before = sc.bpm;
              slider.value = String(before >= ${hi} ? before - 10 : before + 10); onBpmSliderChange(slider); const held = sc.bpm === before;
              if (way === 'finish'){ sc.slots = []; sc.caps = []; sc.events = []; sc.lines = []; sc.barsDone = 0; micRec = null; scFinish(false); }
              else if (way === 'interrupt') scInterrupt('x'); else scClose();
              exits[way] = { during, held, after: ctl() };
            }
            document.querySelectorAll = keepQSA;
            return JSON.stringify({ start, shown, moved, tempoCtl, exits }); }
          finally { scClose(); scStart = keepStart; localStorage.removeItem('sc-test-key'); } })()`));
        for (const [stored, moveTo, want] of [[null, null, PIN.startBpm], [85, null, 85], [100, null, 100], [null, 95, PIN.startBpm]]) {
          const r = tempo(stored, moveTo);
          n.tempos++;
          const what = stored == null ? 'never set' : `last set to ${stored}`;
          if (!r) { fail('scOpen opened no check'); continue; }
          if (r.start !== want || r.shown !== String(want)) fail(`with the step's tempo ${what} the check opens at ${r.start} BPM and the slider shows ${r.shown}, want ${want} on both`);
          if (moveTo != null && r.moved !== moveTo) fail(`the step's slider moved to ${moveTo} while the check waited: the check's tempo is ${r.moved}, want ${moveTo}`);
          if (r.tempoCtl) fail('the check draws its own tempo control: the step\'s slider is the only one');
          for (const [way, x] of Object.entries(r.exits)) {
            if (x.during !== '11111111') fail(`during a round (then ${way}) the step's slider, Play clicks, the Metronome's Start/Stop, its tempo slider and its -5 / -1 / +1 / +5 are disabled ${x.during} (want 11111111: none may change the tempo under the grid)`);
            if (!x.held) fail(`during a round (then ${way}) moving the step's slider changed the check's tempo`);
            if (x.after !== '00000000') fail(`after ${way === 'finish' ? 'Stop' : way} the controls are disabled ${x.after}, want 00000000 (every way out gives them back)`);
          }
        }
        if (!/stopAllDemoAudio\(\);\s*scLock\(true\);/.test(siteText('coach-strumcheck.js', ROOT))) fail('scStart no longer locks the tempo controls when the round starts (scLock(true) after stopAllDemoAudio)');
        if (!/onBpmSliderChange[\s\S]{0,600}scSliderMoved\(slider\)/.test(src)) fail('onBpmSliderChange no longer tells an open check that the step\'s slider moved');
      }
    }
    if (/STRUM_CHECK_MAX_BPM|strumCheckSync|sc\.slowTo/.test(src + siteText('coach-strumcheck.js', ROOT))) fail('the removed tempo limit is still named (STRUM_CHECK_MAX_BPM / strumCheckSync / sc.slowTo)');
    /* this check's own strum ratios, through its own detector scHearStrum: a level jump a little over SC_ONSET_RATIO is a strum for the
       check, and the same jump is not one for Strum Radar's srHearStrum (the shared 1.4 / 1.7, unchanged) */
    if (Number(run('SC_ONSET_RATIO')) !== PIN.ratio || Number(run('SC_HF_RATIO')) !== PIN.hfRatio) fail(`the check's ratios are ${run('SC_ONSET_RATIO')} / ${run('SC_HF_RATIO')}, want ${PIN.ratio} / ${PIN.hfRatio}`);
    if (Number(run('CHK_ONSET_RATIO')) !== 1.4 || Number(run('CHK_HF_RATIO')) !== 1.7) fail('the shared CHK_ONSET_RATIO / CHK_HF_RATIO moved: every other game reads them');
    const jump = Math.round((PIN.ratio + 0.03) * 1000) / 1000;
    const hear = fn => run(`(() => { const s = { smoothRms: 0.01, smoothHf: 0.001, lastOnsetT: -1e9, listenStart: 0, gridOffset: 0, lat: 0, slotMs: 500, win: 225, slotsOf: scPatternSlots('${PIN.pattern}'), onsets: [], onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO };
      if ('${fn}' === 'srHearStrum'){ delete s.onsetRatio; delete s.hfRatio; }   /* Strum Radar's own state: the shared ratios */
      const keep = coachOnsetAt; coachOnsetAt = 1000; const r = ${fn}(s, ${0.01 * jump}, 0.0010); coachOnsetAt = keep; return r == null ? 'none' : 'strum'; })()`);
    if (hear('scHearStrum') !== 'strum' || hear('srHearStrum') !== 'none') fail(`a ${jump}x level jump: the check hears "${hear('scHearStrum')}" (want strum), Strum Radar "${hear('srHearStrum')}" (want none)`);
    if (!/s\.onsetRatio = SC_ONSET_RATIO; s\.hfRatio = SC_HF_RATIO;/.test(siteText('coach-strumcheck.js', ROOT))) fail('scStart no longer hands the check\'s own ratios to its detector');
    if (!/const rel = scHearStrum\(s, rms, hf\);/.test(siteText('coach-strumcheck.js', ROOT))) fail('scLoop no longer listens through the check\'s own scHearStrum');
    n.pins++;
    /* THE GRID (the pattern's shape), run through the real scHearStrum: a player whose whole pattern sits most of an eighth late keeps
       his own slots (the grid follows to his pattern: no slot is judged "extra"), with or without the Metronome's click in his ears;
       the constants. */
    {
      const A = PIN.anchor;
      for (const [k, v] of [['SC_ANCHOR_RANGE', A.range], ['SC_ANCHOR_STEP', A.step], ['SC_ANCHOR_SPAN', A.span], ['SC_ANCHOR_REST', A.rest], ['SC_ANCHOR_WIDE_RANGE', A.wide], ['SC_ANCHOR_WIDE_MIN', A.wideMin], ['SC_ANCHOR_WIDE_SLACK', A.wideSlack], ['SC_ANCHOR_WIDE_ACCEPT', A.wideAccept], ['SC_ANCHOR_WIDE_TIGHT', A.wideTight], ['SC_ANCHOR_LOCK', A.lock], ['SC_ANCHOR_LOCK_MIN', A.lockMin], ['SC_OCT_OK_MARGIN', PIN.octOk], ['SC_OCT_WRONG_MARGIN', PIN.octWrong]])
        if (Number(run(k)) !== v) fail(`${k} is ${run(k)}, want ${v}`);
      const late = (click, lateBy = 0.8, bars = 3) => JSON.parse(run(`(() => { const slotMs = 353, s = { smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, listenStart: 0, gridOffset: 0, lat: 0, slotMs, win: SC_WIN_FRAC * slotMs,
          slotsOf: scPatternSlots('${PIN.pattern}'), onsets: [], onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO, metro: ${click}, hp: ${click} };
        const keep = coachOnsetAt, ks = []; let extras = 0;
        let off = 0;
        let offLast = 0;
        for (let b = 0; b < ${bars}; b++) for (const k of [0, 2, 3, 5, 6, 7]){ const at = (b * 8 + k) * slotMs + ${lateBy} * slotMs; coachOnsetAt = at; s.smoothRms = 0; const rel = scHearStrum(s, 0.1, 0.01);
          const kk = Math.round(rel / slotMs); ks.push(kk); if (kk !== b * 8 + k) off++; if (b === ${bars} - 1 && kk !== b * 8 + k) offLast++; if (b === ${bars} - 1 && !s.slotsOf[((kk % 8) + 8) % 8].strum) extras++; }
        coachOnsetAt = keep; return JSON.stringify({ g: Math.round(s.gridOffset), extras, off, offLast }); })()`));
      const free = late(false), click = late(true);
      if (free.extras !== 0 || free.off !== 0) fail(`a player 0.8 of an eighth late, no click: ${free.off} of 18 strums judged in another slot, ${free.extras} of bar 3's in rests (grid ${free.g} ms; want 0 and 0: the grid follows his pattern)`);
      if (click.extras !== 0 || click.g !== free.g) fail(`the same player with the Metronome's click in his ears: grid ${click.g} ms, ${click.extras} in rests (want the same as without it: ${free.g} ms, 0)`);
      /* FOLLOW THE PLAYER'S OWN BEAT (review R1-1): a steady player who comes in a whole beat (two eighths) late is followed once a
         bar of his strums shows it: his last bar (of four) judged on his own slots, no strum in a rest */
      /* the half-bar limit and the regularity rule, on the search itself: a full bar of a player one beat late fits a grid +2
         eighths and one -6 (a whole bar early: every chord in the wrong bar); from a grid at -3, -6 is in reach and must not be
         picked. And a bar that
         fits the pattern only with every strum 0.4 of an eighth off its window's middle (irregular, like talking) moves nothing. */
      const limits = JSON.parse(run(`(() => { const slotMs = 353, mk = g => ({ listenStart: 0, gridOffset: g, lat: 0, slotMs, win: SC_WIN_FRAC * slotMs, slotsOf: scPatternSlots('${PIN.pattern}'), onsets: [] });
        const bar = [0, 2, 3, 5, 6, 7].map(k => (8 + k + 2) * slotMs);
        const a = mk(-3 * slotMs), wide = scAnchorSearch(a, bar, SC_ANCHOR_WIDE_RANGE, true);
        const b = mk(0), sloppy = [0, 2, 3, 5, 6, 7].map((k, i) => (8 + k + 4 + (i % 2 ? -0.3 : 0.3)) * slotMs);   /* narrow fit 3.5 of 6: the wide search runs and finds 6 of 6 at +2.31, 0.20 of an eighth off-centre on average */
        b.onsets = sloppy.slice(0, 5); scAnchor(b, sloppy[5]);
        return JSON.stringify({ wide: Math.round(wide.best / slotMs * 100) / 100, sloppy: Math.round(b.gridOffset / slotMs * 100) / 100 }); })()`));
      if (!(Math.abs(limits.wide) <= A.wide + 0.01)) fail(`a full bar one beat late, the grid at -3 eighths: the wide search picked ${limits.wide} eighths, want within ${A.wide} of the click grid (-6 fits too, and would put every chord a bar off)`);
      if (Math.abs(limits.sloppy) > A.range + 0.01) fail(`an irregular bar (its strums 0.3 of an eighth off-centre) moved the grid ${limits.sloppy} eighths, want within ${A.range} (the wide search keeps only a regular fit)`);
      const beatLate = late(false, 2, 4);
      if (beatLate.offLast !== 0 || beatLate.extras !== 0) fail(`a steady player one beat late: ${beatLate.offLast} of his 6 last-bar strums judged in another slot, ${beatLate.extras} in rests (grid ${beatLate.g} ms; want 0 and 0: the wide search follows his beat)`);
      n.pins++;
    }
    /* ONE EXTRA STRUM ON A REST, through the grid search (review round 4, R4-1; rule AD, coach-strumcheck.js): two bars played right
       and ONE more strum on a rest: bar 2's slot 1 or slot 4 (rule D's narrow search: four or more strums before it, all on the grid)
       or bar 1's slot 4 (three strums before it: rule A alone). Every sound goes through the real scHearStrum (the grid search runs at
       each one) and then scOnset, with scSweep before and after it as scLoop runs it (a frame 15 ms after the sound arrives). The
       extra must be filed "extra" on its own rest, it is its bar's one fault, and the other bar has no wrong slot. 71 rounds:
         - with a little timing spread (at most 15 ms, the same twelve offsets every time), 60 / 85 / 100 BPM: bar 2's two rests at 0,
           5, 10 and 40 ms either side of the rest's place, bar 1's slot 4 at 0, 5 and 10 ms (57);
         - every strum exactly in its place: bar 2's two rests 40 ms either side at 85 and 100 BPM (without rule D the grid slides to
           make the extra a strum or "again"), bar 1's slot 4 5 ms either side at 60 / 85 / 100 (without rule A, or with a smaller
           cost outside the windows, it falls between windows) (14).
       Left out, because rule AD does not fix it: an extra on bar 1's FIRST rest (slot 1) has one strum before it and the grid still
       slides an eighth to fit both (measured, with and without AD: filed "again" on slot 0 at every offset, bar 1 then shows an extra
       on slot 4 and misses on 6 and 7); and bar 1's slot 4 at 40 ms, which AD catches only with some timings (measured, 15 ms spread:
       2 to 7 of 10 at 85 / 100 BPM; with no spread 0 of 1 there). Before AD this pin failed 38 of the 71 (24 with the spread, 14 without). */
    {
      const r = JSON.parse(run(`(() => {
        const J = [11, -14, 6, -8, 15, -3, -12, 9, 2, -15, 13, -5], STR = [0, 2, 3, 5, 6, 7], out = [], pat = scPatternSlots('${PIN.pattern}'), keep = coachOnsetAt;
        const cases = [];
        for (const bpm of [60, 85, 100]) for (const [bar, rest] of [[1, 1], [1, 4], [0, 4]]) for (const off of [0, 5, -5, 10, -10, 40, -40].slice(0, bar ? 7 : 5)) cases.push([true, bpm, bar, rest, off]);
        for (const bpm of [85, 100]) for (const rest of [1, 4]) for (const off of [40, -40]) cases.push([false, bpm, 1, rest, off]);
        for (const bpm of [60, 85, 100]) for (const off of [5, -5]) cases.push([false, bpm, 0, 4, off]);
        try {
          for (const [spread, bpm, bar, rest, off] of cases){
            const slotMs = 30000 / bpm, s = { bars: ['D5', 'D5'], chords: {}, slotsOf: pat, cells: [], bpm, beatMs: 2 * slotMs, slotMs, win: SC_WIN_FRAC * slotMs, lat: 0,
              onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO, smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, gridOffset: 0, lastPitchT: 0, onsets: [], cur: -1, sweep: 0, cap: null,
              events: [], barsDone: 0, tooLoud: false, slots: [], listenStart: 100000 };
            s.bars.forEach((c, b) => pat.forEach((sl, k) => s.slots.push({ k: b * 8 + k, bar: b, slot: k, strum: sl.strum, dir: sl.dir, state: 'pending', devMs: null, gridMs: null })));
            s.caps = s.bars.map((c, b) => ({ bar: b, chord: c, prev: b ? s.bars[b - 1] : null, at: null, rt: [], rm: [], done: false }));
            s.total = s.slots.length;
            const on = []; let j = 0;
            for (let b = 0; b < 2; b++) for (const k of STR) on.push((b * 8 + k) * slotMs + (spread ? J[j++] : 0));
            const extraAt = (bar * 8 + rest) * slotMs + off;
            on.push(extraAt); on.sort((p, q) => p - q);
            for (const t of on){
              scSweep(s, t + 15 - 17 - s.gridOffset);
              coachOnsetAt = s.listenStart + t; s.smoothRms = 0; s.smoothHf = 0;
              const rel = scHearStrum(s, 0.1, 0.01);
              if (rel != null) scOnset(s, rel, coachOnsetAt);
              scSweep(s, t + 15 - s.gridOffset);
            }
            scSweep(s, 1e9);
            const ev = s.events.find(e => Math.abs(e.t - (s.listenStart + extraAt)) < 0.5);
            out.push({ spread, bpm, bar, rest, off, kind: ev ? ev.kind : 'not heard', k: ev ? ev.k : null, state: s.slots[bar * 8 + rest].state,
              faults: scBarFaults(s.slots.slice(bar * 8, bar * 8 + 8).map(x => x.state), pat).map(x => x.kind + ' on ' + x.slot).join(', '),
              other: s.slots.filter(x => x.bar !== bar && (x.strum ? x.state !== 'ok' : x.state !== 'quiet')).length });
          }
        } finally { coachOnsetAt = keep; }
        return JSON.stringify(out); })()`));
      const missed = r.filter(x => x.kind !== 'extra' || x.k !== x.bar * 8 + x.rest || x.state !== 'extra' || x.faults !== 'extra on ' + x.rest || x.other);
      n.restExtras = r.length;
      if (missed.length) fail(`one extra strum on a rest of a right bar (through the real scHearStrum and scOnset): ${missed.length} of ${r.length} not called an extra on that rest, e.g. ${missed.slice(0, 4).map(x => `${x.spread ? '' : 'no spread, '}${x.bpm} BPM, bar ${x.bar + 1} rest ${x.rest}, ${x.off > 0 ? '+' : ''}${x.off} ms: filed "${x.kind}" at eighth ${x.k}, the rest "${x.state}", the bar's faults [${x.faults}], the other bar's wrong slots ${x.other}`).join('; ')} (want "extra" on the rest and it the bar's only fault: the grid search must not slide the grid to excuse it)`);
      n.pins++;
    }
    /* AN EXTRA ON BAR 1'S FIRST REST DOES NOT FAIL BAR 2 (review round 5, R5-1): two bars played right (the twelve offsets above) and one
       more strum on bar 1's slot 1, at 20 to 60 ms from its place. Rule A first made bar 1 score badly with it, the wide search ran, fitted
       D.DU.UDU three eighths on, and bar 2, played right, failed; scAnchor now tests the fit without rule A. Bar 2 must be all right
       (and nothing else in it called) in the 24 rounds where it was before AD: at 60 BPM -60 / -50 / -40 ms; 85 BPM -60 to -30 and +50,
       +60; 100 BPM -60 to -20 and +50, +60; 125 BPM -60 to -20 and +40 to +60. Left out: the nearer extras (the grid slides to fit them
       and bar 2 fails, before AD as now). Rule A in the wide-search test (AD as first built, 1338af63) fails 14 of the 24. */
    {
      const CASES = [[60, -60], [60, -50], [60, -40], [85, -60], [85, -50], [85, -40], [85, -30], [85, 50], [85, 60], [100, -60], [100, -50], [100, -40], [100, -30], [100, -20], [100, 50], [100, 60],
        [125, -60], [125, -50], [125, -40], [125, -30], [125, -20], [125, 40], [125, 50], [125, 60]];
      const r = JSON.parse(run(`(() => {
        const J = [11, -14, 6, -8, 15, -3, -12, 9, 2, -15, 13, -5], STR = [0, 2, 3, 5, 6, 7], out = [], pat = scPatternSlots('${PIN.pattern}'), keep = coachOnsetAt;
        try {
          for (const [bpm, off] of ${JSON.stringify(CASES)}){
            const slotMs = 30000 / bpm, s = { bars: ['D5', 'D5'], chords: {}, slotsOf: pat, cells: [], bpm, beatMs: 2 * slotMs, slotMs, win: SC_WIN_FRAC * slotMs, lat: 0,
              onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO, smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, gridOffset: 0, lastPitchT: 0, onsets: [], cur: -1, sweep: 0, cap: null,
              events: [], barsDone: 0, tooLoud: false, slots: [], listenStart: 100000 };
            s.bars.forEach((c, b) => pat.forEach((sl, k) => s.slots.push({ k: b * 8 + k, bar: b, slot: k, strum: sl.strum, dir: sl.dir, state: 'pending', devMs: null, gridMs: null })));
            s.caps = s.bars.map((c, b) => ({ bar: b, chord: c, prev: b ? s.bars[b - 1] : null, at: null, rt: [], rm: [], done: false }));
            s.total = s.slots.length;
            const on = []; let j = 0;
            for (let b = 0; b < 2; b++) for (const k of STR) on.push((b * 8 + k) * slotMs + J[j++]);
            on.push(slotMs + off); on.sort((p, q) => p - q);
            for (const t of on){
              scSweep(s, t + 15 - 17 - s.gridOffset);
              coachOnsetAt = s.listenStart + t; s.smoothRms = 0; s.smoothHf = 0;
              const rel = scHearStrum(s, 0.1, 0.01);
              if (rel != null) scOnset(s, rel, coachOnsetAt);
              scSweep(s, t + 15 - s.gridOffset);
            }
            scSweep(s, 1e9);
            out.push({ bpm, off, bar2: s.slots.slice(8).filter(x => x.strum ? x.state !== 'ok' : x.state !== 'quiet').map(x => 'slot ' + x.slot + ' ' + x.state).join(', ') });
          }
        } finally { coachOnsetAt = keep; }
        return JSON.stringify(out); })()`));
      const red = r.filter(x => x.bar2);
      n.bar1Extras = r.length;
      if (red.length) fail(`one extra strum on bar 1's first rest failed bar 2, played right, in ${red.length} of ${r.length} rounds, e.g. ${red.slice(0, 3).map(x => `${x.bpm} BPM, ${x.off > 0 ? '+' : ''}${x.off} ms: bar 2 ${x.bar2}`).join('; ')} (scAnchor's wide-search test must score the fit without rule A: review R5-1)`);
      n.pins++;
    }
    /* THE LOCK IS NOT TOO STRONG (review round 5, R5-3: the pins above cannot see a lock that holds too long). Two parts.
       1. Exactly when it locks, read from scAnchor's own search calls (the range it passes for the onsets of the last bar):
          a. 4 onsets before this one, all on strum places of the grid it has: the narrow search, SC_ANCHOR_LOCK (catches "> 4", a
             frozen lock of range 0, any other SC_ANCHOR_LOCK);
          b. 3 before, all on strum places: SC_ANCHOR_RANGE (SC_ANCHOR_LOCK_MIN 3 would lock);
          c. 5 before, one of them on a rest: SC_ANCHOR_RANGE; d. 5 before, one outside every window: SC_ANCHOR_RANGE (a lock taken
             when only most of them fit);
          e. locked, and this onset on a rest so the bar fits badly: the wide search still runs (SC_ANCHOR_WIDE_RANGE); and
          f. rule A's cost: one onset on a strum place and one outside every window score 1 + SC_ANCHOR_REST (-0.5), and 1 with outCost 0;
          g. a player 0.6 of an eighth late, not locked: the wide-search TEST is scored at the grid the narrow search found (review
             R6-2: scored at the grid it had, a plant stayed green), and that grid is not the one it had.
       2. A floor for right players whose beat moves (made up, 20 ms spread, 60 / 85 / 100 / 125 BPM, 5 seeds each): one who drags 4%
          (each eighth 4% longer than the click's) and one whose eighths get 5% longer from bar 3. Bars all right, of 320: measured
          2026-11-16 (rule AD with the R5-1 fix, and again with the R6-1 fix) 162; the floor is 158 (154 until review R6-2: the lock
          judged on every onset of the round, not the last bar's, landed exactly on 154). Measured on the plants (10 seeds, 640 bars):
          the lock frozen (range 0) 202 against 314, the wide search skipped while locked 268. */
    {
      const DRAG_STEP_FLOOR = 158;
      const r = JSON.parse(run(`(() => {
        const pat = scPatternSlots('${PIN.pattern}'), out = {}, keepS = scAnchorSearch;
        const mk = bpm => { const slotMs = 30000 / bpm; return { slotMs, win: SC_WIN_FRAC * slotMs, lat: 0, gridOffset: 0, listenStart: 100000, slotsOf: pat, onsets: [] }; };
        const ranges = (eighths, last) => {
          const s = mk(85), calls = [];
          s.onsets = eighths.map(e => s.listenStart + e * s.slotMs);
          scAnchorSearch = function(st, recent, range, centred, outCost){ const res = keepS(st, recent, range, centred, outCost); calls.push({ n: recent.length, range, g: st.gridOffset, out: outCost, best: res.best }); return res; };
          try { scAnchor(s, s.listenStart + last * s.slotMs); } finally { scAnchorSearch = keepS; }
          return calls;
        };
        const pick = (calls, n) => (calls.find(c => c.n === n) || {}).range;
        out.a = pick(ranges([0, 2, 3, 5], 6), 5);
        out.b = pick(ranges([0, 2, 3], 5), 4);
        out.c = pick(ranges([0, 1, 2, 3, 5], 6), 6);
        out.d = pick(ranges([0, 2, 2.5, 3, 5], 6), 6);
        out.e = ranges([0, 2, 3, 5, 6, 7], 9).map(c => c.range);
        const g = ranges([0.6, 2.6, 3.6, 5.6, 6.6], 7.6), narrow = g.find(c => c.n === 6 && c.range === SC_ANCHOR_RANGE), test = g.find(c => c.range === 0 && c.out === 0);
        out.g = { best: narrow ? narrow.best : null, tested: test ? test.g : null };
        const s = mk(85);
        out.f = [scAnchorSearch(s, [s.listenStart, s.listenStart + 2.5 * s.slotMs], 0, false).score, scAnchorSearch(s, [s.listenStart, s.listenStart + 2.5 * s.slotMs], 0, false, 0).score];
        out.consts = { lock: SC_ANCHOR_LOCK, range: SC_ANCHOR_RANGE, wide: SC_ANCHOR_WIDE_RANGE };
        /* the floor */
        const STR = [0, 2, 3, 5, 6, 7], keep = coachOnsetAt;
        const rngOf = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
        out.floor = { 'drag 4%': 0, 'tempo +5% from bar 3': 0 };
        try {
          for (const kind of Object.keys(out.floor)) for (const bpm of [60, 85, 100, 125]) for (let seed = 1; seed <= 5; seed++){
            const r = rngOf(seed * 7919 + bpm), g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
            const slotMs = 30000 / bpm, bars = ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'];
            const st = { bars, chords: {}, slotsOf: pat, cells: [], bpm, beatMs: 2 * slotMs, slotMs, win: SC_WIN_FRAC * slotMs, lat: 0,
              onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO, smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, gridOffset: 0, lastPitchT: 0, onsets: [], cur: -1, sweep: 0, cap: null,
              events: [], barsDone: 0, tooLoud: false, slots: [], listenStart: 100000 };
            bars.forEach((c, b) => pat.forEach((sl, k) => st.slots.push({ k: b * 8 + k, bar: b, slot: k, strum: sl.strum, dir: sl.dir, state: 'pending', devMs: null, gridMs: null })));
            st.caps = bars.map((c, b) => ({ bar: b, chord: c, prev: b ? bars[b - 1] : null, at: null, rt: [], rm: [], done: false }));
            st.total = st.slots.length;
            const on = [];
            for (let b = 0; b < 8; b++) for (const k of STR){ const e = b * 8 + k; on.push((kind === 'drag 4%' ? e * 1.04 : b >= 2 ? 16 + (e - 16) * 1.05 : e) * slotMs + g() * 20); }
            on.sort((p, q) => p - q);
            for (const t of on.filter(t => t > -0.45 * slotMs)){
              scSweep(st, t + 15 - 17 - st.gridOffset);
              coachOnsetAt = st.listenStart + t; st.smoothRms = 0; st.smoothHf = 0;
              const rel = scHearStrum(st, 0.1, 0.01);
              if (rel != null) scOnset(st, rel, coachOnsetAt);
              scSweep(st, t + 15 - st.gridOffset);
            }
            scSweep(st, 1e9);
            out.floor[kind] += [0, 1, 2, 3, 4, 5, 6, 7].filter(b => st.slots.slice(b * 8, b * 8 + 8).every(x => x.strum ? x.state === 'ok' : x.state === 'quiet')).length;
          }
        } finally { coachOnsetAt = keep; }
        return JSON.stringify(out); })()`));
      const C = r.consts, want = { a: C.lock, b: C.range, c: C.range, d: C.range };
      const wrong = Object.keys(want).filter(k => r[k] !== want[k]).map(k => `case ${k}: searched +-${r[k]} eighths, want ${want[k]}`);
      if (C.lock !== 0.25 || C.range !== 1) wrong.push(`SC_ANCHOR_LOCK ${C.lock} / SC_ANCHOR_RANGE ${C.range} (want 0.25 / 1)`);
      if (!r.e.includes(C.lock) || !r.e.includes(C.wide)) wrong.push(`case e (locked, the bar fitting badly): searches ${JSON.stringify(r.e)}, want the narrow one (${C.lock}) and then the wide one (${C.wide})`);
      if (r.g.best == null || r.g.best === 0 || r.g.tested !== r.g.best) wrong.push(`case g (the wide-search test): the narrow search found ${r.g.best} ms, the test scored the grid at ${r.g.tested} ms (want the narrow search's, not 0)`);
      if (r.f[0] !== -0.5 || r.f[1] !== 1) wrong.push(`case f (rule A's cost): one strum and one sound outside every window score ${r.f[0]} (want -0.5) and ${r.f[1]} with outCost 0 (want 1)`);
      if (wrong.length) fail(`the lock (rule D) is taken in the wrong cases: ${wrong.join('; ')}`);
      const tot = r.floor['drag 4%'] + r.floor['tempo +5% from bar 3'];
      if (tot < DRAG_STEP_FLOOR) fail(`right players whose beat moves passed ${tot} of 320 bars (drag 4% ${r.floor['drag 4%']}, tempo +5% from bar 3 ${r.floor['tempo +5% from bar 3']}), want at least ${DRAG_STEP_FLOOR} (today's 162 less 4): a lock or grid that holds too long`);
      n.lockCases = 7 + Object.keys(r.floor).length;
      n.pins++;
    }
    /* A LATE STARTER IS NOT TRAPPED A BAR OFF (review round 6, R6-1; live on main since the pattern-shape grid of 2026-11-14): a right
       player who starts late, every strum exactly in its place, and ONE strum of bar 1 heard twice. SC_ANCHOR_WIDE_MIN counts every
       sound, so his first five strums and the second sound make six onsets; the wide search ran, the five also fit a grid five eighths
       away and the second sound landed on a strum place there, so that grid won; searched only around the grid it had, the wide
       search could never reach his own grid again, and every bar was red. Now it searches around the click grid. Each round must keep
       at least 6 of 8 bars (bar 1 is lost to the late start): the reviewer's example (60 BPM, 1.5 eighths late, strums at 750, 1750,
       2250, 3250, 3750, 4250 ms and on, his first strum also heard at 900 ms) and five more (85 BPM 2.5 eighths late, the first
       strum again 180 ms on; 100 BPM 2 eighths late, the third again 150 ms on; 85 BPM 3 eighths late, the fourth again 150 ms on; and
       60 BPM 3.5 and 4 eighths late, the first again 150 ms on: review R7-3, so a wide search centred off the click grid or held
       under SC_ANCHOR_WIDE_RANGE eighths from it is red).
       Measured before the change: 0 of 8 bars in each of the first four, before AD, as AD was first built and with the R5-1 fix alike. */
    {
      const CASES = [[60, 1.5, 0, 150], [85, 2.5, 0, 180], [100, 2, 2, 150], [85, 3, 3, 150], [60, 3.5, 0, 150], [60, 4, 0, 150]];
      const r = JSON.parse(run(`(() => {
        const STR = [0, 2, 3, 5, 6, 7], out = [], pat = scPatternSlots('${PIN.pattern}'), keep = coachOnsetAt;
        try {
          for (const [bpm, late, j, d] of ${JSON.stringify(CASES)}){
            const slotMs = 30000 / bpm, bars = ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'];
            const s = { bars, chords: {}, slotsOf: pat, cells: [], bpm, beatMs: 2 * slotMs, slotMs, win: SC_WIN_FRAC * slotMs, lat: 0,
              onsetRatio: SC_ONSET_RATIO, hfRatio: SC_HF_RATIO, smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, gridOffset: 0, lastPitchT: 0, onsets: [], cur: -1, sweep: 0, cap: null,
              events: [], barsDone: 0, tooLoud: false, slots: [], listenStart: 100000 };
            bars.forEach((c, b) => pat.forEach((sl, k) => s.slots.push({ k: b * 8 + k, bar: b, slot: k, strum: sl.strum, dir: sl.dir, state: 'pending', devMs: null, gridMs: null })));
            s.caps = bars.map((c, b) => ({ bar: b, chord: c, prev: b ? bars[b - 1] : null, at: null, rt: [], rm: [], done: false }));
            s.total = s.slots.length;
            const on = [];
            for (let b = 0; b < 8; b++) for (const k of STR) on.push((b * 8 + k + late) * slotMs);
            on.push(on[j] + d); on.sort((p, q) => p - q);
            for (const t of on){
              scSweep(s, t + 15 - 17 - s.gridOffset);
              coachOnsetAt = s.listenStart + t; s.smoothRms = 0; s.smoothHf = 0;
              const rel = scHearStrum(s, 0.1, 0.01);
              if (rel != null) scOnset(s, rel, coachOnsetAt);
              scSweep(s, t + 15 - s.gridOffset);
            }
            scSweep(s, 1e9);
            const ok = [0, 1, 2, 3, 4, 5, 6, 7].filter(b => s.slots.slice(b * 8, b * 8 + 8).every(x => x.strum ? x.state === 'ok' : x.state === 'quiet')).length;
            out.push({ bpm, late, j, d, ok, bar3: s.slots.slice(16, 24).map(x => x.state).join(' ') });
          }
        } finally { coachOnsetAt = keep; }
        return JSON.stringify(out); })()`));
      const red = r.filter(x => x.ok < 6);
      n.lateTraps = r.length;
      if (red.length) fail(`a late starter with one strum heard twice kept under 6 of 8 bars in ${red.length} of ${r.length} rounds, e.g. ${red.slice(0, 2).map(x => `${x.bpm} BPM, ${x.late} eighths late, strum ${x.j + 1} heard again ${x.d} ms on: ${x.ok} of 8 bars, bar 3 [${x.bar3}]`).join('; ')} (the wide search must search around the click grid: review R6-1)`);
      n.pins++;
    }
    /* one start at a time (review round 1): a second click while the first start waits for the mic runs nothing */
    {
      const r = JSON.parse(await run(`(async () => { const keep = scStartRun; let n = 0, release = null; scStartRun = () => { n++; return new Promise(res => { release = res; }); };
        try { sc = { phase: 'ready' }; scStart(); scStart(); const twice = n; if (release) release();
          for (let i = 0; i < 5; i++) await null;
          /* review round 2 (R2-5): the guard must be let go once the first start is over, or round 2 can never start */
          scStart(); const later = n; if (release) release(); for (let i = 0; i < 5; i++) await null;
          /* review round 3 (R3-3): a start that throws lets the guard go too (released in a finally, not only on success) */
          let m = 0; scStartRun = async () => { m++; throw new Error('planted'); }; sc = { phase: 'ready' };
          scStart().catch(() => {}); for (let i = 0; i < 5; i++) await null;
          scStart().catch(() => {}); for (let i = 0; i < 5; i++) await null;
          return JSON.stringify({ n: twice, later, afterThrow: m }); } finally { scStartRun = keep; sc = null; } })()`));
      if (r.n !== 1) fail(`two clicks on the button while the first start waits: the round started ${r.n} times, want 1`);
      if (r.later !== 2) fail(`after the first start was over, a new click started ${r.later - 1} rounds, want 1 (the start guard was never let go: round 2 could never start)`);
      if (r.afterThrow !== 2) fail(`after a start that threw, a new click started ${r.afterThrow - 1} rounds, want 1 (the start guard is let go only on success: one error leaves the button dead)`);
      n.pins++;
    }
    /* review round 2 (R2-6), round 3 (R3-2): round 2 keeps the beat, through the REAL scStartRun, scFinish, scButton and scInterrupt:
       the Metronome on at Start (the start stops the tool, as stopAllDemoAudio does), round 1 ended three ways (played to the end,
       Stop during the count-in, a hidden tab), the tool still off: the check still wants the beat, draws the headphones switch, and
       round 2 starts with the beat. The mic, the count-in and the loop are stubbed; everything the round's start and end do on the
       check is real. */
    {
      const r = JSON.parse(await run(`(async () => {
        const keep = { acq: coachAcquireMic, ens: coachEnsureRunning, ask: micRecShouldAsk, tun: coachEvictTuner, gsm: gamesStopMic, sda: stopAllDemoAudio, cci: coachCountIn, loop: scLoop, rec: micRecStart, stop: micRecStop, str: coachStream, mr: metroRunning, kv: scKeepInView, off: coachMicOff };
        try {
          coachAcquireMic = async () => true; coachEnsureRunning = async () => {}; micRecShouldAsk = () => false; coachEvictTuner = () => {}; gamesStopMic = () => {};
          stopAllDemoAudio = () => { metroRunning = false; }; coachCountIn = () => {}; scLoop = () => {}; micRecStart = () => false; micRecStop = () => null; scKeepInView = () => {}; coachMicOff = () => {};
          coachStream = { getAudioTracks: () => [{ label: '' }] };
          sc = { phase: 'ready', card: { isConnected: true, remove(){} }, btn: null, cells: [], board: null, bars: ['D5','D5','C5','C5','G5','G5','D5','D5'], chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } },
            pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'), timeouts: [], locked: [], bpm: 85, where: '' };
          const base = sc, out = {};
          for (const end of ['complete', 'stop', 'interrupt']) {
            sc = Object.assign({}, base, { btn: document.createElement('button'), timeouts: [], locked: [] });
            metroRunning = true;
            await scStartRun();
            const round1 = { metro: sc.metro, phase: sc.phase };
            if (end === 'complete'){ sc.barsDone = 0; scFinish(true); }
            else if (end === 'stop') scButton(sc.btn);
            else scInterrupt('x');
            metroRunning = false;
            const wanted = scMetroWanted(), sw = /id="sc-hp"/.test(document.getElementById('coach-body').innerHTML), phase = sc.phase;
            await scStartRun();
            out[end] = { round1, phase, wanted, sw, round2: sc.metro };
          }
          return JSON.stringify(out);
        } finally { coachAcquireMic = keep.acq; coachEnsureRunning = keep.ens; micRecShouldAsk = keep.ask; coachEvictTuner = keep.tun; gamesStopMic = keep.gsm; stopAllDemoAudio = keep.sda; coachCountIn = keep.cci; scLoop = keep.loop;
          micRecStart = keep.rec; micRecStop = keep.stop; coachStream = keep.str; metroRunning = keep.mr; scKeepInView = keep.kv; coachMicOff = keep.off; if (sc) sc.card = { isConnected: false, remove(){} }; sc = null; } })()`));
      const how = { complete: 'a full round', stop: 'a round stopped during the count-in', interrupt: 'a round cut short by a hidden tab' };
      for (const end of Object.keys(how)) {
        const e = r[end];
        if (!e.round1.metro || e.round1.phase !== 'countin') fail(`the real start with the Metronome on did not start a round with the beat (${end}): ${JSON.stringify(e.round1)} (the test proves nothing)`);
        if (e.phase !== (end === 'interrupt' ? 'ready' : 'report')) fail(`${how[end]} ended in phase ${e.phase} (the test proves nothing)`);
        if (!e.wanted || !e.sw || !e.round2) fail(`after ${how[end]} with the Metronome on (the tool stopped by the start): the check wants the beat ${e.wanted}, draws the headphones switch ${e.sw}, round 2 starts with the beat ${e.round2} (want all three: every later round keeps the beat)`);
      }
      n.pins++;
    }
    /* TOO NOISY FOR FEEDBACK, through the real scGateFrame / scGateDecide: the constants; a quiet count-in (level 0.002) with its four loud
       clicks is not too noisy (the clicks are left out); a noisy one is; frames before SC_GATE_SKIP are left out; a too-noisy round
       colours nothing (no sc-ok, no sc-bad, no chord mark), still says one line, and still counts toward the step's rounds. */
    {
      const G = PIN.gate;
      for (const [k, v] of [['SC_GATE_LEVEL', G.level], ['SC_GATE_PCT', G.pct], ['SC_GATE_FLOOR', G.floor], ['SC_GATE_SKIP', G.skip], ['SC_GATE_CLICK_PRE', G.pre], ['SC_GATE_CLICK_POST', G.post]])
        if (Number(run(k)) !== v) fail(`${k} is ${run(k)}, want ${v}`);
      const gate = (room, clickLevel, earlyLoud, strumFrom) => JSON.parse(run(`(() => { const beatMs = 706, s = { listenStart: 10000, beatMs, win: 159, gateLevels: [], gateLevel: null, tooLoud: false, phase: 'countin' };
        const a0 = s.listenStart - 4 * beatMs;
        for (let t = a0 - 100; t < s.listenStart - s.win; t += 17){ let lv = ${room};
          if (${strumFrom == null ? 'false' : 't >= a0 + ' + strumFrom + ' * beatMs'}) lv = 0.3;   /* the student strums along from that count on, and it rings */
          for (let k = 0; k < 4; k++){ const c = a0 + k * beatMs; if (t >= c + 40 && t <= c + 120) lv = ${clickLevel}; }
          if (${earlyLoud} && t < a0 + 250) lv = 0.5;
          scGateFrame(s, lv, t); }
        scGateDecide(s); return JSON.stringify({ tooLoud: s.tooLoud, level: s.gateLevel, n: s.gateLevels.length }); })()`));
      const quiet = gate(0.002, 0.4, false), noisy = gate(0.05, 0.4, false), warm = gate(0.002, 0.002, true), justUnder = gate(Math.round(G.level * 0.9 * 1e5) / 1e5, 0.4, false);
      /* review R1-3: the room, not the guitar: a quiet room where the student strums (and lets ring) from count 3 on is not too noisy */
      const strummed = gate(0.002, 0.4, false, 2);
      if (strummed.tooLoud) fail(`a quiet room with the student strumming from count 3 of the count-in: too noisy (level ${strummed.level}); want not: the room must also be loud in the count-in's quiet part (its ${G.pct * 100}th percentile at ${G.floor} or more), the guitar is not the room`);
      /* which frames the gate keeps: inside a count-in click's window (its own sound) and in the first SC_GATE_SKIP ms: left out; between clicks: kept */
      const keeps = JSON.parse(run(`(() => { const beatMs = 706, mk = () => ({ listenStart: 10000, beatMs, win: 159, gateLevels: [] }), a0 = 10000 - 4 * beatMs, r = {};
        for (const [name, at] of [['onClick', a0 + beatMs + 60], ['firstMs', a0 + 200], ['between', a0 + beatMs + 400]]){ const s = mk(); scGateFrame(s, 0.3, at); r[name] = s.gateLevels.length; }
        return JSON.stringify(r); })()`));
      if (keeps.onClick !== 0 || keeps.firstMs !== 0 || keeps.between !== 1) fail(`the gate's frames: one 60 ms after a count-in click kept ${keeps.onClick} (want 0), one 200 ms in (past the first click's window, inside SC_GATE_SKIP) kept ${keeps.firstMs} (want 0), one between clicks kept ${keeps.between} (want 1)`);
      if (quiet.tooLoud || !noisy.tooLoud || warm.tooLoud || justUnder.tooLoud) fail(`the gate: quiet count-in with loud clicks ${quiet.tooLoud} (want false, level ${quiet.level}), noisy ${noisy.tooLoud} (want true), a loud first 250 ms ${warm.tooLoud} (want false: skipped), just under the line ${justUnder.tooLoud} (want false)`);
      const r = JSON.parse(run(`(() => { const a = CLASS_ACTIVITIES.find(x => x.id === 'ca-52'), keepW = onCaStepChange, keepDone = caStepDone, writes = [];
        try { caStepDone = {}; onCaStepChange = (k, v) => { writes.push(k); if (v) caStepDone[k] = true; };
          const cls = () => { const set = new Set(); return { set, classList: { add: c => set.add(c), remove: c => set.delete(c), contains: c => set.has(c) }, querySelector: () => ({ insertAdjacentHTML(){ set.add('mark'); } }), querySelectorAll: () => [] }; };
          micRec = null;
          sc = { phase: 'listening', card: { isConnected: false, remove(){} }, timeouts: [], bars: ['D5','D5','C5','C5','G5','G5','D5','D5'], chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } },
            pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'), slots: [], caps: [], events: [], barsDone: 0, sweep: 0, total: 64, cur: -1, cap: null, bpm: 85, beatMs: 706, slotMs: 353, win: 159, lat: 50, listenStart: 0, gridOffset: 0,
            where: 'bpm:ca:ca-52:0:strum', locked: [], tooLoud: true, gateLevel: 0.05, gateLevels: [] };
          sc.cells = Array.from({ length: 64 }, cls);
          for (let k = 0; k < 64; k++){ const sl = sc.slotsOf[k % 8]; sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: sl.strum, dir: sl.dir, state: 'pending' }); }
          sc.caps = sc.bars.map((c, b) => ({ bar: b, chord: c, prev: b ? sc.bars[b - 1] : null, at: null, rt: [], rm: [], verdict: null, done: false }));
          scOnset(sc, 0, 50); scOnset(sc, 353 * 4 + 20, 1500);
          sc.caps[0].rm = [50, 57, 62]; sc.caps[0].rt = [100, 140, 180]; scCloseChord(sc, sc.caps[0]);
          scSweep(sc, 1e9); const colours = sc.cells.filter(c => c.set.size).length;
          sc.complete = true; scFinish(true); const body = document.getElementById('coach-body').innerHTML;
          const bodyDone = body; sc = null;
          /* the same round Stopped in bar 3: not counted, so the line must not say it counted (review R1-4) */
          sc = { phase: 'listening', card: { isConnected: false, remove(){} }, timeouts: [], bars: ['D5','D5','C5','C5','G5','G5','D5','D5'], chords: {}, pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'),
            slots: [], caps: [], events: [{ kind: 'strum' }], barsDone: 3, cur: -1, cap: null, bpm: 85, beatMs: 706, slotMs: 353, win: 159, lat: 50, listenStart: 0, gridOffset: 0, where: 'bpm:ca:ca-52:0:strum', locked: [], tooLoud: true, cells: [] };
          for (let k = 0; k < 64; k++){ const sl = sc.slotsOf[k % 8]; sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: sl.strum, dir: sl.dir, state: k < 24 ? (sl.strum ? 'ok' : 'quiet') : 'pending' }); }
          sc.caps = sc.bars.map((c, b) => ({ bar: b, chord: c, prev: null, at: null, rt: [], rm: [], verdict: 'ok', done: true }));
          scFinish(false); const bodyStopped = document.getElementById('coach-body').innerHTML;
          return JSON.stringify({ colours, body: bodyDone, bodyStopped, line: t('sc.tooLoudCounted'), stopped: t('sc.tooLoudStopped'), writes });
        } finally { onCaStepChange = keepW; caStepDone = keepDone; if (sc) { sc.card = { isConnected: false, remove(){} }; } sc = null; } })()`));
      if (r.colours) fail(`a too-noisy round coloured ${r.colours} of 64 cells (want none: no green, no red, no chord mark)`);
      if (!r.body.includes(r.line) || /sc-summary[^>]*>Pattern/.test(r.body)) fail('a too-noisy full round does not end on its line ("' + r.line + '"): ' + r.body.replace(/<[^>]+>/g, ' ').slice(0, 120));
      if (!r.bodyStopped.includes(r.stopped) || r.bodyStopped.includes(r.line)) fail('a too-noisy round Stopped in bar 3 does not say only "' + r.stopped + '" (it does not count): ' + r.bodyStopped.replace(/<[^>]+>/g, ' ').slice(0, 120));
      if (!r.writes.includes('ca-52:0:r1')) fail(`a too-noisy full round did not count toward the step's two rounds (writes: ${r.writes.join(', ') || 'none'})`);
      n.pins++;
    }
    /* the window and the slots where the hand misses, through the real scOnset */
    if (Number(run('SC_WIN_FRAC')) !== PIN.win) fail(`SC_WIN_FRAC is ${run('SC_WIN_FRAC')}, want ${PIN.win} (Jonathan 2026-11-14: "medium strict", then "slightly more permissive to start")`);
    if (run('SC_CHORD_RULE') !== PIN.rule) fail(`SC_CHORD_RULE is "${run('SC_CHORD_RULE')}", want "${PIN.rule}" (re-pin only with Jonathan's choice)`);
    /* three more of the check's numbers (review round 4, R4-3: each could move and leave this check green): the wait after a slot's
       window before the slot is called, the pitch gate of the chord readings, the longest take */
    for (const [k, v] of [['SC_MISS_GRACE', PIN.missGrace], ['SC_CHORD_CLARITY', PIN.clarity], ['SC_REC_MAX_SEC', PIN.recMax]]) if (Number(run(k)) !== v) fail(`${k} is ${run(k)}, want ${v}`);
    run(`globalThis.__sch = (frac, slot) => { const slotMs = 500, s = { slotMs, win: SC_WIN_FRAC * slotMs, total: 16, slots: [], events: [], cells: [], listenStart: 0, gridOffset: 0, lat: 0, cap: null, chords: { D5: { midi: [50, 57, 62] } }, bars: ['D5', 'D5'],
        caps: [0, 1].map(b => ({ bar: b, chord: 'D5', prev: b ? 'D5' : null, at: null, rt: [], rm: [], done: false })) };
      const pat = scPatternSlots('${PIN.pattern}');
      for (let k = 0; k < 16; k++) s.slots.push({ k, bar: k >> 3, slot: k % 8, strum: pat[k % 8].strum, dir: pat[k % 8].dir, state: 'pending' });
      const rel = (slot + frac) * slotMs; scOnset(s, rel, rel);
      return JSON.stringify({ state: s.slots[slot].state, kind: s.events[0].kind, cap: !!s.cap, capEnd: s.cap ? s.cap.end : null, faults: scBarFaults(s.slots.slice(0, 8).map(x => x.state === 'pending' ? (x.strum ? 'ok' : 'quiet') : x.state), pat) }); };`);
    const on = (frac, slot) => { n.onsets++; return JSON.parse(run(`__sch(${frac}, ${slot})`)); };
    for (const f of [0.44, -0.44]) { const r = on(f, 3); if (r.state !== 'ok') fail(`a strum ${f} of an eighth off slot 3 was "${r.state}", want ok (inside the medium window)`); }
    for (const f of [0.46, -0.46]) { const r = on(f, 3); if (r.state !== 'pending' || r.kind !== 'between') fail(`a strum ${f} of an eighth off slot 3 was "${r.state}" / ${r.kind}, want not taken ("between")`); }
    for (const k of [1, 4]) {
      const r = on(0.2, k);
      if (r.state !== 'extra') fail(`a strum on slot ${k} (where the hand misses) was "${r.state}", want extra`);
      if (!r.faults.some(x => x.kind === 'extra' && x.slot === k)) fail(`a bar with a strum on slot ${k} has no "extra" fault`);
      const q = on(0.47, k);
      if (q.state === 'extra') fail(`a strum 0.47 of an eighth from slot ${k} counted as an extra (outside the window)`);
    }
    for (const k of [2, 3, 5, 6, 7]) { const r = on(0, k); if (r.cap) fail(`a strum on slot ${k} opened a chord reading: the chord is read on the 1 only`); }
    { const r = on(0, 0); if (!r.cap) fail('a strum on slot 0 opened no chord reading'); else if (!(r.capEnd >= 340 && r.capEnd <= 2 * 500 - 60 + 1e-6)) fail(`the chord reading on the 1 ends ${r.capEnd} ms after it, want from 340 to 60 ms before slot 2`); }
    /* A strum slot already called keeps its verdict (scOnset's "again", review round 4): a strum dated inside the window of a slot the
       sweep has called a miss (slot 3; slot 0, whose chord reading is closed) or that already has its strum (slot 2, 5 ms off) changes
       nothing on the slot, opens no chord reading, and is filed as "again". Strum slots only: what a strum on a rest does is not
       pinned here. */
    {
      const r = JSON.parse(run(`(() => { const slotMs = 500, pat = scPatternSlots('${PIN.pattern}'), out = [];
        for (const [slot, was] of [[3, 'miss'], [0, 'miss'], [2, 'ok']]){
          const s = { slotMs, win: SC_WIN_FRAC * slotMs, total: 8, slots: [], events: [], cells: [], listenStart: 0, gridOffset: 0, lat: 0, cap: null, chords: { D5: { midi: [50, 57, 62] } }, bars: ['D5'],
            caps: [{ bar: 0, chord: 'D5', prev: null, at: null, rt: [], rm: [], done: true }] };
          for (let k = 0; k < 8; k++) s.slots.push({ k, bar: 0, slot: k, strum: pat[k].strum, dir: pat[k].dir, state: k === slot ? was : 'pending', devMs: k === slot && was === 'ok' ? 5 : null, gridMs: null });
          const rel = slot * slotMs + 30; scOnset(s, rel, rel);
          out.push({ slot, was, state: s.slots[slot].state, kind: s.events[0].kind, devMs: s.slots[slot].devMs, cap: !!s.cap }); }
        return JSON.stringify(out); })()`));
      for (const x of r) { n.again++;
        if (x.state !== x.was || x.kind !== 'again' || x.cap || x.devMs !== (x.was === 'ok' ? 5 : null)) fail(`a strum heard in slot ${x.slot}'s window after the slot was called "${x.was}": the slot is now "${x.state}" (its timing ${x.devMs} ms), the sound is filed as "${x.kind}", a chord reading is open: ${x.cap} (want the verdict and its timing kept, "again", no reading)`); }
    }
    /* SC_MISS_GRACE through the real scSweep: slot 2's window shuts 0.45 of an eighth after the slot is due; 1 ms before the grace is
       over the slot is still open, 1 ms after it is called a miss, and the next slot is not touched. */
    {
      const r = JSON.parse(run(`(() => { const slotMs = 500, pat = scPatternSlots('${PIN.pattern}'), mk = () => { const s = { slotMs, win: SC_WIN_FRAC * slotMs, total: 8, sweep: 2, slots: [], cells: [], caps: [{ bar: 0, done: true }], slotsOf: pat };
          for (let k = 0; k < 8; k++) s.slots.push({ k, bar: 0, slot: k, strum: pat[k].strum, dir: pat[k].dir, state: k < 2 ? 'quiet' : 'pending' }); return s; };
        const shut = 2 * slotMs + SC_WIN_FRAC * slotMs, a = mk(), b = mk(); scSweep(a, shut + ${PIN.missGrace} - 1); scSweep(b, shut + ${PIN.missGrace} + 1);
        return JSON.stringify({ before: a.slots[2].state, after: b.slots[2].state, next: b.slots[3].state }); })()`));
      n.pins++;
      if (r.before !== 'pending' || r.after !== 'miss' || r.next !== 'pending') fail(`the sweep around a strum slot's window: ${PIN.missGrace - 1} ms after it shut the slot is "${r.before}" (want pending), ${PIN.missGrace + 1} ms after "${r.after}" (want miss), the next slot "${r.next}" (want pending): a slot is called SC_MISS_GRACE after its window`);
    }
    /* The chord readings, through the real scReadChord with a scripted coachPitchReadings (review round 4): asked for at this check's
       gate (SC_CHORD_CLARITY) from COACH_ATTACK_SKIP after the strum; taken only while the frame's level is over half COACH_PITCH_GATE;
       a reading with no pitch, or one after the capture's end, is left out (one AT the end is kept); the capture closes on the first
       frame after its end. */
    {
      const r = JSON.parse(run(`(() => { const keep = coachPitchReadings, calls = [];
        try {
          coachPitchReadings = (since, minEnd, clarity) => { calls.push({ since, minEnd, clarity }); return [{ t: 1100, midi: 50 }, { t: 1300, midi: null }, { t: 1500, midi: 57 }, { t: 1600, midi: 62 }, { t: 1700, midi: 50 }]; };
          const mk = () => { const s = { cells: [], chords: { D5: { midi: [50, 57, 62] } }, lastPitchT: 1000, tooLoud: false };
            s.cap = { bar: 0, chord: 'D5', prev: null, at: 1000, endA: 1340, end: 1600, rt: [], rm: [], done: false }; return s; };
          const loud = mk(), capL = loud.cap; scReadChord(loud, COACH_PITCH_GATE * 0.6, 1550);
          const first = calls[0] || {}, asked = calls.length;
          const quiet = mk(), capQ = quiet.cap; scReadChord(quiet, COACH_PITCH_GATE * 0.4, 1550);
          const late = mk(), capE = late.cap; scReadChord(late, 0, 1601);
          return JSON.stringify({ rm: capL.rm.join(), rt: capL.rt.join(), open: !capL.done && loud.cap === capL, clarity: first.clarity, from: first.minEnd - 1000, skip: COACH_ATTACK_SKIP, asked,
            quietAsked: calls.length - asked, quietRm: capQ.rm.length, closed: capE.done && late.cap === null, verdict: capE.verdict });
        } finally { coachPitchReadings = keep; } })()`));
      n.reads += 3;
      if (r.rm !== '50,57,62' || r.rt !== '100,500,600' || !r.open) fail(`five readings (one with no pitch, one at the capture's end, one 100 ms after it) at a level over the gate: kept notes [${r.rm}] at [${r.rt}] ms, the capture still open ${r.open} (want [50,57,62] at [100,500,600], open: no reading after the end, none without a pitch)`);
      if (r.asked !== 1 || r.clarity !== PIN.clarity || r.from !== r.skip) fail(`the chord readings were asked for ${r.asked} time(s) at clarity ${r.clarity} from ${r.from} ms after the strum (want once, at ${PIN.clarity}, from COACH_ATTACK_SKIP = ${r.skip})`);
      if (r.quietAsked !== 0 || r.quietRm !== 0) fail(`a frame at 0.4 of COACH_PITCH_GATE: readings asked for ${r.quietAsked} time(s), ${r.quietRm} kept (want 0 and 0: no pitch is read under half the gate)`);
      if (!r.closed || r.verdict !== 'unheard') fail(`a frame 1 ms after the capture's end: closed ${r.closed}, verdict "${r.verdict}" (want closed, "unheard" with no reading)`);
    }
    /* the chord rules on scripted readings: [bar chord, previous, readings, rule a, rule b, rule c, the octave vote, the verdict shown
       ('oc': the vote when it decides, else c)]. The last two are Jonathan's real takes (2026-11-14): take 1 bar 4, G5 played where
       C5 is due, as read live (7 readings: C5 1, G5 6) and as the replay reads it (6 readings: C5 2, G5 6): caught both ways;
       take 2 bar 5, G5 read only as its root 43, which C5's G an octave down also is (a tie: rule c); take 2 bar 1, a right D5
       the vote once called G5 (9 to 8): another chord one vote ahead is not enough for "wrong" (the lead: ok by 1, wrong by 2). */
    const CH = { D5: [50, 57, 62], C5: [48, 55, 60], G5: [43, 50, 55] };
    const CASES = [
      ['G5', 'C5', [43, 55, 43, 55], 'ok', 'unheard', 'ok', 'unheard', 'ok'],
      ['G5', 'C5', [43, 50, 55, 50], 'ok', 'ok', 'ok', 'ok', 'ok'],
      ['G5', 'C5', [48, 48, 60, 48], 'wrong', 'wrong', 'wrong', 'wrong', 'wrong'],
      ['G5', 'C5', [48, 55, 48, 55], 'ok', 'wrong', 'wrong', 'wrong', 'wrong'],
      ['D5', 'G5', [50, 62, 50], 'ok', 'unheard', 'ok', 'ok', 'ok'],
      ['D5', 'G5', [50, 57, 57, 62], 'ok', 'ok', 'ok', 'ok', 'ok'],
      ['C5', 'D5', [50, 57, 50], 'wrong', 'wrong', 'wrong', 'wrong', 'wrong'],
      ['C5', 'D5', [48, 55], 'ok', 'unheard', 'ok', 'unheard', 'ok'],
      ['D5', 'D5', [50, 57, 62], 'ok', 'ok', 'ok', 'ok', 'ok'],
      ['C5', 'C5', [54.17, 54.79, 38.02, 38.05, 50.33, 50.41, 50.26], 'unheard', 'unheard', 'unheard', 'wrong', 'wrong'],
      ['C5', 'C5', [54.8, 54.7, 38, 50.4, 50.3, 50.4], 'ok', 'ok', 'ok', 'wrong', 'wrong'],
      ['D5', null, [53.3, 38.5, 50.3, 53.1, 54.6, 38.1, 38.1, 38.1, 38.1, 38.1, 38.1], 'ok', 'ok', 'ok', 'unheard', 'ok'],
      ['G5', 'C5', [43.05, 43.24, 43.18, 43.18, 43.16], 'ok', 'unheard', 'ok', 'unheard', 'ok'],
      /* rule b's share (review round 4): G5 after C5, the one note C5 lacks (a D) is 1 reading of 5 (0.20, over 0.15: b says ok) and
         1 of 7 (0.14, under it: b cannot say) */
      ['G5', 'C5', [43, 43, 55, 43, 50], 'ok', 'ok', 'ok', 'ok', 'ok'],
      ['G5', 'C5', [43, 43, 55, 43, 43, 55, 50], 'ok', 'unheard', 'ok', 'ok', 'ok']
    ];
    for (const [c, p, rd, wa, wb, wc, wo, wv] of CASES) {
      n.chords++;
      const r = JSON.parse(run(`(() => { const s = { cells: [], chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } }, cap: null };
        const cap = { bar: 0, chord: ${JSON.stringify(c)}, prev: ${JSON.stringify(p)}, at: 0, rt: ${JSON.stringify(rd.map((_, i) => 100 + i * 40))}, rm: ${JSON.stringify(rd)}, done: false };
        scCloseChord(s, cap); return JSON.stringify({ a: cap.a, b: cap.b, c: cap.c, o: cap.o, v: cap.verdict }); })()`));
      if (r.a !== wa || r.b !== wb || r.c !== wc || r.o !== wo) fail(`${p} -> ${c} with readings [${rd}]: rules a / b / c / octave ${r.a} / ${r.b} / ${r.c} / ${r.o}, want ${wa} / ${wb} / ${wc} / ${wo}`);
      if (r.v !== wv) fail(`${p} -> ${c}: the verdict shown is "${r.v}", want "${wv}" (rule ${PIN.rule}: the octave vote when it decides, else rule c)`);
    }
    /* saves nothing to progress: the part's text, and a whole finish run with a counting saveGames */
    const part = siteText('coach-strumcheck.js', ROOT).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    /* no browser storage at all: "I'm wearing headphones" lives for the open page only (the lead, 2026-11-14) */
    const partNoHp = part;
    /* a name in code, not inside a string ('games.radar.barOfTotal' is an i18n key): not after a letter, a dot or a quote */
    for (const w of ['saveGames', 'games.', 'games[', 'progress', 'caSteps', 'flushSave', 'localStorage', 'sessionStorage', 'markStep', 'toggleSkill']) if (new RegExp('(?<![\\w.\'"`])' + w.replace(/[.[\]]/g, '\\$&')).test(partNoHp)) fail(`coach-strumcheck.js names "${w}": the check must save nothing to progress`);
    const fin = JSON.parse(run(`(() => { const keepSave = saveGames, keepGames = games; let calls = 0; saveGames = () => { calls++; }; games = {}; micRec = null;
      try {
        sc = { phase: 'listening', card: { isConnected: true, remove(){} }, timeouts: [], cells: [], bars: ['D5', 'D5'], chords: { D5: { midi: [50, 57, 62] } }, pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'),
          slots: [], caps: [], events: [{ kind: 'strum' }], lines: ['x', 'y'], barsDone: 2, cur: -1, cap: null, bpm: 60, beatMs: 1000, slotMs: 500, win: 175, lat: 50, listenStart: 0, gridOffset: 0, where: '' };
        for (let k = 0; k < 16; k++) sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: sc.slotsOf[k % 8].strum, dir: sc.slotsOf[k % 8].dir, state: sc.slotsOf[k % 8].strum ? 'ok' : 'quiet' });
        sc.caps = [0, 1].map(b => ({ bar: b, chord: 'D5', prev: null, at: 0, rt: [], rm: [], verdict: 'ok', a: 'ok', b: 'ok', done: true }));
        scFinish(true);
        return JSON.stringify({ calls, keys: Object.keys(games).length, phase: sc ? sc.phase : 'none', body: document.getElementById('coach-body').innerHTML });
      } finally { saveGames = keepSave; games = keepGames; if (sc) sc.card = { isConnected: false, remove(){} }; scClose(); } })()`));
    if (fin.calls || fin.keys) fail(`a finished check called saveGames ${fin.calls} times and wrote ${fin.keys} games keys: it must save nothing`);
    if (fin.phase !== 'report') fail(`scFinish left the check in "${fin.phase}", want report (the control: the finish really ran)`);
    { const want = [run(`t('sc.summary', { p: 2, n: 2, c: 2 })`), run(`t('sc.allGood')`)];
      for (const w of want) if (!fin.body.includes(w)) fail(`the end screen of a round with every bar right does not say "${w}"`); }
    /* The sweep, the bars' lines and the end screen on real slot states (review R1-1): bar 1 leaves out the up strum on "2 and" (its slot
       still pending) and strums on "3" (where the hand misses), its chord right; bar 2 strums right and its chord is wrong. The real
       scSweep calls the slots, scBarOver writes each bar's line, scFinish draws the end screen. Both languages. */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const sw = JSON.parse(run(`(() => { micRec = null;
        try {
          sc = { phase: 'listening', card: { isConnected: true, remove(){} }, timeouts: [], cells: [], bars: ['D5', 'D5'], chords: { D5: { midi: [50, 57, 62] } }, pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'),
            slots: [], caps: [], events: [{ kind: 'strum' }], lines: [], barsDone: 0, sweep: 0, total: 16, cur: -1, cap: null, bpm: 60, beatMs: 1000, slotMs: 500, win: 175, lat: 50, listenStart: 0, gridOffset: 0, where: '' };
          for (let k = 0; k < 16; k++){ const sl = sc.slotsOf[k % 8]; sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: sl.strum, dir: sl.dir, state: sl.strum ? (k === 3 ? 'pending' : 'ok') : (k === 4 ? 'extra' : 'pending') }); }
          sc.caps = [0, 1].map(b => ({ bar: b, chord: 'D5', prev: b ? 'D5' : null, at: 0, rt: [], rm: [], verdict: b ? 'wrong' : 'ok', a: null, b: null, c: null, done: true }));
          scSweep(sc, 1e9);
          const states = sc.slots.map(x => x.state).join(','), barsDone = sc.barsDone;
          scFinish(true);
          return JSON.stringify({ states, barsDone, body: document.getElementById('coach-body').innerHTML, head: t('sc.summary', { p: 1, n: 2, c: 1 }) });
        } finally { if (sc) sc.card = { isConnected: false, remove(){} }; scClose(); } })()`));
      n.sweeps++;
      const wantStates = 'ok,quiet,ok,miss,extra,ok,ok,ok,ok,quiet,ok,ok,quiet,ok,ok,ok';
      if (sw.states !== wantStates) fail(`${lang}: the sweep left the slots ${sw.states}, want ${wantStates} (a strum not heard is missed, a quiet miss is quiet)`);
      if (sw.barsDone !== 2) fail(`${lang}: the sweep finished ${sw.barsDone} bars, want 2`);
      /* no written list of faults (Jonathan, 2026-11-14: "i don't think they should get that. they won't read it"): one summary line */
      if (/sc-line|<div/.test(sw.body) || (lang === 'en' ? /\bBar \d/ : /Compás \d/).test(sw.body)) fail(`${lang}: the end screen writes a line per bar (or a block) after the round: ${sw.body.replace(/<[^>]+>/g, ' ').slice(0, 160)}`);
      if (!sw.body.includes(sw.head)) fail(`${lang}: the end screen does not say "${sw.head}" (one bar of two with no pattern fault, one chord of two right)`);
    }
    run(`setLang('en')`);
    /* The take's document, through the REAL micRecSaveNow into a STRICT stub Firestore (Jonathan's first real take did not arrive,
       2026-11-14): its set() refuses what the SDK refuses (undefined, a function, a non-finite number, a non-plain object, an array
       directly inside an array; the SDK's Blob and server-timestamp sentinel pass). Three rounds: every bar right, nothing played,
       Stopped after 3 bars. Each must save its document with nothing refused, and scRecMeta's own belt (scFirestoreFix) must not have
       had to null anything (a value it nulls is a bug at the source). */
    for (const kase of ['right', 'nothing', 'stopped', 'counterFails']) {
      const r = JSON.parse(await run(`(async () => {
        const Blob_ = function(){}, Sent_ = function(){};
        const keep = { cu: currentUser, ed: ensureDb, db, fb: globalThis.firebase, warn: console.warn, rep: SITE_ERRORS.report, cnt: micTakesCount, pcm: micRecPcm16 };
        const out = { sets: [], refused: [], warned: [], belt: [], idVals: [] };
        const probs = (v, p, o) => { if (v instanceof Blob_ || v instanceof Sent_) return o;
          if (v === undefined) o.push(p + ' undefined'); else if (typeof v === 'function') o.push(p + ' function'); else if (typeof v === 'number' && !isFinite(v)) o.push(p + ' ' + v);
          else if (Array.isArray(v)) v.forEach((x, i) => { if (Array.isArray(x)) o.push(p + '[' + i + '] array in array'); probs(x, p + '[' + i + ']', o); });
          else if (v && typeof v === 'object'){ const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) o.push(p + ' not plain'); Object.keys(v).forEach(k => probs(v[k], p ? p + '.' + k : k, o)); }
          return o; };
        const strict = (path, v) => { const b = probs(v, '', []); if (b.length){ out.refused.push(path + ': ' + b.slice(0, 3).join(', ')); throw new Error('Unsupported field value: ' + b[0]); } out.sets.push(path); out.idVals.push(...${TAKE_ID_VALS_JS}.filter(x => JSON.stringify(v).includes(x)).map(x => path + ' holds ' + JSON.stringify(x))); if (/-coach$/.test(path)){ out.win = { frac: v.winFrac, ms: v.winMs, slotMs: v.slotMs }; out.ended = v.barsDone + ' bars, complete ' + v.complete; out.ids = Object.keys(v).filter(k => /name|uid|email|user|student|displayName|photo/i.test(k) && !/^(uid|userAgent)$/.test(k)); out.idScanned = true; out.fields = ['metroOn','headphones', 'clicks', 'tooLoud', 'gateLevel', 'gateThreshold', 'anchorRange', 'anchorLock', 'anchorLockMin', 'octTol'].map(k => k + '=' + (k in v ? typeof v[k] : 'missing')).join(','); } };
        const ref = path => ({ set: async v => strict(path, v), collection: c => ({ doc: id => ref(path + '/' + c + '/' + id) }) });
        try {
          currentUser = ${JSON.stringify(TAKE_USER)}; micRecPcm16 = () => new Int16Array(4);
          db = { collection: c => ({ doc: id => ref(c + '/' + id) }), runTransaction: ${JSON.stringify(kase)} === 'counterFails' ? async () => { throw Object.assign(new Error('counter down'), { code: 'unavailable' }); }
            : async fn => fn({ get: async () => ({ exists: false }), update: (x, v) => strict('count', v), set: (x, v) => strict('count', v) }) };
          try { localStorage.removeItem('micRecSaved'); } catch (e) {}
          ensureDb = async () => db;
          globalThis.firebase = { firestore: { Blob: { fromUint8Array: () => new Blob_() }, FieldValue: { serverTimestamp: () => new Sent_() } } };
          console.warn = (a, e) => { out.warned.push(String(a) + ' ' + String(e && e.message || '')); };
          SITE_ERRORS.report = (k, ev) => { out.belt.push(String(ev && ev.message || '')); };
          const kase = ${JSON.stringify(kase)} === 'counterFails' ? 'right' : ${JSON.stringify(kase)}, pat = scPatternSlots('${PIN.pattern}'), bars = ${JSON.stringify(PIN.bars.split(' '))};
          sc = { phase: 'report', card: { isConnected: false, remove(){} }, timeouts: [], cells: [], bars, chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } },
            pattern: '${PIN.pattern}', slotsOf: pat, slots: [], caps: [], events: [], lines: [], barsDone: kase === 'stopped' ? 3 : 8, complete: kase !== 'stopped', cur: -1, cap: null, bpm: 85,
            beatMs: 60000 / 85, slotMs: 30000 / 85, win: SC_WIN_FRAC * 30000 / 85, lat: 50, listenStart: 4000, gridOffset: 12.5, where: 'bpm:ca:ca-52:0:strum', recCapSec: 28, roundSec: 26.5 };
          for (let k = 0; k < 64; k++){ const sl = pat[k % 8], b = k >> 3, reached = kase !== 'stopped' || b < 3;
            sc.slots.push({ k, bar: b, slot: k % 8, strum: sl.strum, dir: sl.dir, devMs: kase === 'right' && sl.strum ? 12 : null, gridMs: kase === 'right' && sl.strum ? 10 : null,
              state: !reached ? 'pending' : kase === 'nothing' ? (sl.strum ? 'miss' : 'quiet') : (sl.strum ? 'ok' : 'quiet') });
            if (kase !== 'nothing' && reached && sl.strum) sc.events.push({ t: 4000 + k * sc.slotMs, k, dev: 12, grid: 10, kind: 'strum' }); }
          sc.caps = bars.map((name, b) => { const heard = kase !== 'nothing' && (kase !== 'stopped' || b < 3);
            return { bar: b, chord: name, prev: b ? bars[b - 1] : null, at: heard ? 4000 + b * 8 * sc.slotMs + 50 : null, end: heard ? 4000 + b * 8 * sc.slotMs + 600 : undefined,
              rt: heard ? [80, 120, 160] : [], rm: heard ? [50.1, 57, 62] : [], verdict: heard ? 'ok' : (kase === 'stopped' && b >= 3 ? null : 'unheard'), a: heard ? 'ok' : null, b: heard ? 'ok' : null, c: heard ? 'ok' : null, done: kase !== 'stopped' || b < 3 }; });
          const meta = scRecMeta();
          await micRecSaveNow({ mode: 'coach', n: 48000, srcRate: 48000, bufs: [], ctx0: 0, perf0: 0, firstPlay: 0.1, frames: 10, frameSum: 170, frameMax: 20, track: '', settings: null }, meta);
          return JSON.stringify(out);
        } finally { currentUser = keep.cu; ensureDb = keep.ed; db = keep.db; globalThis.firebase = keep.fb; console.warn = keep.warn; SITE_ERRORS.report = keep.rep; micTakesCount = keep.cnt; micRecPcm16 = keep.pcm; sc = null; }
      })()`));
      n.saves++;
      /* R1-2 (review of 753790a): a take that arrived and a counter that failed must not read as a lost take in the error log */
      if (kase === 'counterFails') {
        if (!r.sets.includes('micTakes/test-student-0-coach') || !r.belt.some(x => x.startsWith('[micRec] take saved, counter failed: coach')) || r.belt.some(x => x.startsWith('[micRec] save failed'))) fail(`a take saved with its counter failing logged ${JSON.stringify(r.belt)} (want one "[micRec] take saved, counter failed: coach ..." and no "save failed")`);
        continue;
      }
      if (!r.sets.includes('micTakes/test-student-0-coach') || r.refused.length || r.warned.length) fail(`the take of a round with ${kase === 'right' ? 'every bar right' : kase === 'nothing' ? 'nothing played' : 'a Stop after 3 bars'} did not save through micRecSaveNow into a strict Firestore stub: ${JSON.stringify({ refused: r.refused, warned: r.warned })}`);
      if (!r.win || r.win.frac !== PIN.win || Math.abs(r.win.ms - Math.round(PIN.win * r.win.slotMs * 10) / 10) > 0.11) fail(`the saved take says window ${JSON.stringify(r.win)}, want winFrac ${PIN.win} and winMs ${PIN.win} of its slotMs (a replay must know the width that graded it)`);
      if (r.belt.length) fail(`scRecMeta's belt had to null values in the take of a round with ${kase}: ${r.belt.join(' | ')} (fix them at the source)`);
      /* how the round ended, as the take says it (review round 4): complete only for a round played to the end */
      const wantEnded = kase === 'stopped' ? '3 bars, complete false' : '8 bars, complete true';
      if (r.ended !== wantEnded) fail(`the take of a round with ${kase === 'right' ? 'every bar right' : kase === 'nothing' ? 'nothing played' : 'a Stop after 3 bars'} says "${r.ended}", want "${wantEnded}"`);
      /* what the student had for a beat and whether the room was too noisy (2026-11-14): on every take */
      const wantF = 'metroOn=boolean,headphones=boolean,clicks=boolean,tooLoud=boolean,gateLevel=object,gateThreshold=number,anchorRange=number,anchorLock=number,anchorLockMin=number,octTol=number';
      if (r.fields !== wantF) fail(`the take's beat / gate fields are ${r.fields}, want ${wantF} (gateLevel null when the round never reached bar 1)`);
      /* No name on a take (Jonathan, 2026-11-16): the uid is the only thing tying it to the student; the console names it from its roster (teacherMicWho). */
      if (!r.ids || r.ids.length || !r.idScanned || r.idVals.length) fail(`the saved take carries the student's identity beyond uid: keys ${JSON.stringify(r.ids)}, values ${r.idScanned ? JSON.stringify(r.idVals) : 'not checked'} (micRecSaveNow must store no name, email or photo)`);
      n.idScans++;
    }
    /* Every game's take, not only this check's (review of 3792deb, W18): Power Chord Switch (ccRecMeta), the Listening Coach (coachRecMeta)
       and Note Runner (its meta is written inside nrFinish, so nrFinish is run with micRecStop handing it a capture and micRecSave caught,
       which stops it before it touches games or the weak map) go through the REAL micRecSaveNow for the made-up student (TAKE_USER: a
       name, an email and a photo); no saved document may carry an identity key beyond uid, or the name, the email, its local part or the
       photo's address as a VALUE anywhere. The site's micRecSave( calls are counted, so a new game that saves takes must join this list.
       The one-note games (2026-12-07: Note Hunt 'fret', Riff Runner's Wait Mode 'rnw', Pentatonic Simon Guitar Hero 'psg') save through ONE
       call, micRecNoteEnd's: each is played here through its real code (the start's micRecNoteStart, prompts, a wrong note, a right one, a
       skip, Simon's playback, and the game's own end: fretFinish, rnwFinish(true), psgFinish) with a stand-in capture, and its saved take
       must carry its mode, ended 'end', its prompts with their targets and its verdicts in order (ONE_NOTE_SHAPE). */
    {
      const coachSrc = siteSource('coach.js', ROOT);
      const callers = (coachSrc.match(/\bmicRecSave\(/g) || []).length - (coachSrc.match(/function micRecSave\(/g) || []).length;
      if (callers !== 5) fail(`the site calls micRecSave( ${callers} times, pinned 5 (Power Chord Switch, the Listening Coach, Note Runner, this check, the one-note games' micRecNoteEnd): a game that saves takes must have its take run through the no-identity test below`);
      /* a capture stand-in for the one-note games, and their restore */
      const NOTE_REC = `const keepN = { rs: micRecStart, stp: micRecStop, sv: micRecSave, rec: micRec, st: setTimeout, fg: fretGame, fr: fretRec, frun: fretRunning, psg, prun: psgRunning, rn, ax: awardArcadeXp, gm: JSON.stringify(games) };
             const q = []; setTimeout = fn => { q.push(fn); return q.length; };
             const flush = () => { while (q.length) q.shift()(); };
             micRecStart = mode => { micRec = { live: true, mode, n: 48000, srcRate: 48000, startMin: 0, frames: 0, frameSum: 0, frameMax: 0, lastFrameT: 0 }; return true; };
             awardArcadeXp = () => {};
             let meta = null; const stop = new Error('w18 meta caught');
             micRecStop = () => { const r = micRec; micRec = null; return r; }; micRecSave = (rec, m) => { meta = m; throw stop; };`;
      const NOTE_END = `} catch (e) { if (e !== stop) throw e; } finally { micRecStart = keepN.rs; micRecStop = keepN.stp; micRecSave = keepN.sv; micRec = keepN.rec; setTimeout = keepN.st; fretGame = keepN.fg; fretRec = keepN.fr; fretRunning = keepN.frun;
               psg = keepN.psg; psgRunning = keepN.prun; rn = keepN.rn; awardArcadeXp = keepN.ax; games = JSON.parse(keepN.gm); }
             return meta;`;
      const GAMES = {
        pw: `cc = { mode: 'power', progIdx: 0, chords: ['D5', 'C5'], ladder: false, bpc: 4, bpm: 60, stageBpms: [60], startBpms: [60], countIns: [4], retimedStages: [], tempoLog: [],
               changes: [{ t: 3000, from: 'D5', to: 'C5', stage: 0, bpm: 60, result: 'ok', readings: [48.02, 55.1] }, { t: 7000, from: 'C5', to: 'D5', stage: 0, bpm: 60, result: 'miss', readings: null }],
               evLog: [{ t: 3010, kind: 'strum', midi: [48, 55] }] };
             return ccRecMeta(true);`,
        coach: `coach = { mode: 'melody', bpm: 70, beatMs: 60000 / 70, gridOffset: 5, listenStart: 2000,
               slots: [{ midi: 64, label: 'E', state: 'ok', hit: { devMs: 12.345 } }, { midi: null, midis: [55, 59, 62], chordName: 'G', label: 'G', state: 'miss', loose: true }],
               events: [{ t: 2010, midi: 64, slot: 0, readings: [64.01, 63.98], look: [64.2] }] };
             return coachRecMeta();`,
        nr: `nr = { phase: 'play', timeouts: [], pendings: [], looks: [], micOn: false, gym: false, level: 0, chordMode: false, beatMs: 600, goodMs: 120, perfectMs: 60, score: 300,
               playable: [{ t: 2000, midi: 40, string: 6, fret: 0, result: 'perfect' }, { t: 2600, midi: 45, string: 5, fret: 0, chord: true, name: 'A5', result: 'pitch', unclear: true }, { t: 3200, midi: 47, string: 5, fret: 2 }],
               evLog: [{ t: 2005, midi: 40, kind: 'note' }] };
             let meta = null; const stop = new Error('w18 meta caught');
             micRecStop = () => ({ n: 1 }); micRecSave = (rec, m) => { meta = m; throw stop; };
             try { nrFinish(true); } catch (e) { if (e !== stop) throw e; }
             return meta;`,
        /* Note Hunt: level 1, a wrong note then the right one, nine more results and a Skip end the round (fretFinish) */
        fret: `${NOTE_REC} try {
               fretRec = {}; micRecNoteStart(fretRec, 'fret', fretRecFields); fretRunning = true; fretNewRound(1);
               const p = fretGame.prompt; fretGame.attackT = 1000; fretGame.readings = [p.m + 1.02, p.m + 0.98, p.m + 1, p.m + 1.01];
               fretJudge(p.m + 1); fretGame.attackT = 2000; fretGame.readings = [p.m, p.m + 0.01, p.m - 0.02]; fretJudge(p.m); flush();
               fretGame.results = fretGame.results.concat([true, true, true, true, true, true, true, true]); fretSkip();
             ${NOTE_END}`,
        /* Riff Runner's Wait Mode, Seven Nation Army: a note a fret low, the right one, a Skip, then the rest right to the riff's end */
        rnw: `${NOTE_REC} try {
               rn = { songIdx: 0, phase: 'wait', guitar: true, timeouts: [], micOn: false };
               const song = RN_SONGS[0];
               rn.wait = { notes: song.notes.map(nt => ({ string: nt[0], fret: nt[1], label: nt[3] || '', midi: STRING_OPEN_MIDI[nt[0]] + nt[1], beat: nt[2], result: null })),
                 cur: 0, tries: 0, firstTry: 0, readings: [], needSilence: false, cooldownUntil: 0, lastPitchT: 0, advTimer: null, hint: '', heard: '' };
               if (micRecNoteStart(rn.wait, 'rnw', rnwRecFields)) rnwRecPrompt(rn.wait);
               const w = rn.wait; w.attackT = 500; w.readings = [w.notes[0].midi - 1, w.notes[0].midi - 1, w.notes[0].midi - 0.98];
               rnwJudge(w.notes[0].midi - 1); rnwJudge(w.notes[0].midi); flush(); rnwSkip();
               while (rn.phase === 'wait'){ rnwJudge(w.notes[w.cur].midi); flush(); }
             ${NOTE_END}`,
        /* Pentatonic Simon Guitar Hero: its playback (show, demo notes, turn), round 1 right, then a wrong note ends the run (psgFinish) */
        psg: `${NOTE_REC} try {
               psg = { phase: 'play', timeouts: [], seq: [], round: 0, inputIdx: 0, showing: true, readings: [], attackT: 0, lastPitchT: 0, needSilence: true, armAt: 0,
                 heard: '', missPad: -1, heardOctaveOff: '', prevBest: 0 };
               psgRunning = true; micRecNoteStart(psg, 'psg', psgRecFields); psgGrow(); flush();
               const want = PS_NOTES[psg.seq[0]]; psg.attackT = 800; psg.readings = [want, want, want + 0.02]; psgJudge(want); flush();
               const w2 = PS_NOTES[psg.seq[0]], bad = PS_NOTES.find(m => m !== w2 && m !== w2 + 12); psgJudge(bad);
             ${NOTE_END}`
      };
      /* what each one-note game's saved take must hold: kinds in order (prompts as prompt:<targets of the right length>), from the scripts above */
      const ONE_NOTE_SHAPE = { fret: /^game=fret ended=end expected=prompt:1,prompt:1 events=wrong,ok,skip$/,
        rnw: /^game=rnw ended=end expected=(prompt:1,){6}prompt:1 events=wrong,ok,skip,ok,ok,ok,ok,ok$/,
        psg: /^game=psg ended=end expected=prompt:[12],prompt:[12] events=show,demo,turn,ok,show,show,demo,demo,turn,wrong$/ };
      for (const [mode, metaJs] of Object.entries(GAMES)) {
        const r = JSON.parse(await run(`(async () => {
          const keep = { cu: currentUser, ed: ensureDb, db, fb: globalThis.firebase, warn: console.warn, rep: SITE_ERRORS.report, cnt: micTakesCount, pcm: micRecPcm16,
            cc, coach, nr, nrRaf, stop: micRecStop, save: micRecSave };
          const out = { sets: [], warned: [], ids: null, idVals: [], meta: false };
          const Blob_ = function(){}, Sent_ = function(){};
          const put = (path, v) => { out.sets.push(path); out.idVals.push(...${TAKE_ID_VALS_JS}.filter(x => JSON.stringify(v).includes(x)).map(x => path + ' holds ' + JSON.stringify(x)));
            if (/^micTakes\\/[^/]+$/.test(path)) out.ids = Object.keys(v).filter(k => /name|uid|email|user|student|displayName|photo/i.test(k) && !/^(uid|userAgent)$/.test(k)); };
          const ref = path => ({ set: async v => put(path, v), collection: c => ({ doc: id => ref(path + '/' + c + '/' + id) }) });
          try {
            currentUser = ${JSON.stringify(TAKE_USER)};   // signed in while the round is played, as on the site
            const meta = (() => { ${metaJs} })();
            micRecStop = keep.stop; micRecSave = keep.save;
            out.meta = !!(meta && meta.fields && meta.fields.game);
            if (meta) out.shape = 'game=' + meta.fields.game + ' ended=' + meta.fields.ended + ' expected=' + (meta.expected || []).map(e => e.kind + ':' + (e.targets || []).length).join(',') +
              ' events=' + (meta.events || []).map(e => e.kind).join(',') + (meta.events || []).filter(e => e.kind === 'ok' || e.kind === 'wrong').map(e => typeof e.midi === 'number' && 'attackT' in e && Array.isArray(e.readings) && typeof e.floorT === 'number' ? '' : ' (a verdict lacks midi, attackT, readings or floorT)').join('') +
              (meta.fields.listener && meta.fields.listener.ownMs === COACH_OWN_MS && meta.fields.listener.ownFloor === COACH_OWN_FLOOR ? '' : ' (the listener stamp lacks ownMs / ownFloor: COACH_OWN_MS, COACH_OWN_FLOOR)');
            micRecPcm16 = () => new Int16Array(4);
            db = { collection: c => ({ doc: id => ref(c + '/' + id) }), runTransaction: async fn => fn({ get: async () => ({ exists: false }), update: (x, v) => put('count', v), set: (x, v) => put('count', v) }) };
            try { localStorage.removeItem('micRecSaved'); } catch (e) {}
            ensureDb = async () => db;
            globalThis.firebase = { firestore: { Blob: { fromUint8Array: () => new Blob_() }, FieldValue: { serverTimestamp: () => new Sent_() } } };
            console.warn = (a, e) => { out.warned.push(String(a) + ' ' + String(e && e.message || '')); };
            SITE_ERRORS.report = () => {};
            if (meta) await micRecSaveNow({ mode: ${JSON.stringify(mode)}, n: 48000, srcRate: 48000, bufs: [], ctx0: 0, perf0: 0, firstPlay: 0.1, frames: 10, frameSum: 170, frameMax: 20, track: 'USB mic', settings: null }, meta);
            return JSON.stringify(out);
          } finally { currentUser = keep.cu; ensureDb = keep.ed; db = keep.db; globalThis.firebase = keep.fb; console.warn = keep.warn; SITE_ERRORS.report = keep.rep; micTakesCount = keep.cnt; micRecPcm16 = keep.pcm;
            cc = keep.cc; coach = keep.coach; nr = keep.nr; nrRaf = keep.nrRaf; micRecStop = keep.stop; micRecSave = keep.save; try { localStorage.removeItem('micRecSaved'); } catch (e) {} }
        })()`));
        n.gameTakes++;
        if (!r.meta || !r.sets.includes(`micTakes/test-student-0-${mode}`) || r.warned.length) { fail(`${mode}: the game's take did not save through micRecSaveNow (meta built: ${r.meta}; written: ${JSON.stringify(r.sets)}; warned: ${JSON.stringify(r.warned)}), so its identity was not checked`); continue; }
        if (!r.ids || r.ids.length || r.idVals.length) fail(`${mode}: the saved take carries the student's identity beyond uid: keys ${JSON.stringify(r.ids)}, values ${JSON.stringify(r.idVals)} (a take stores no name, email or photo)`);
        if (ONE_NOTE_SHAPE[mode] && !ONE_NOTE_SHAPE[mode].test(r.shape || '')) fail(`${mode}: the one-note game's saved take is "${r.shape}", want ${ONE_NOTE_SHAPE[mode]} (its mode, its own end, every prompt with its targets, every verdict with midi, attackT, readings and floorT, the listener stamp with ownMs and ownFloor)`);
        n.idScans++;
      }
      /* GAMES-5 (2026-12-13 review): a Note Runner: Fretboard round (nr.fb, coach-fretrunner.js) runs nrStart too, and its take
         would go to the same micTakes/<uid>-nr doc and overwrite the student's Note Runner take. Read from the source so it holds
         while that game changes: every micRecStart('nr') in the arcade parts sits in an if whose condition, up to the call, has
         `!<x>.fb` (and `!<x>.gym`, a Finger Gym round: the same doc), and coach-fretrunner.js never starts an 'nr' take. Only one
         shape passes (2026-12-13 review R4-5): `if (` terms joined by `&&` alone, then the call as the last term or as the first
         thing in the if's body; a term is a name, `!name` or a call with flat arguments. So `!s.gym && !s.fb || micRecStart(…)`,
         a ternary, an `else`, or a statement between the if and the call (`;` or a new line) is red. */
      {
        const parts = (/const COACH_JS_PARTS = \[([^\]]*)\]/.exec(readFileSync(join(ROOT, 'app/boot.js'), 'utf8')) || [, ''])[1].match(/[\w.-]+\.js/g) || [];
        let calls = 0;
        for (const f of parts) {
          const src = stripJsComments(readFileSync(join(ROOT, f), 'utf8'));
          for (const m of src.matchAll(/micRecStart\(\s*['"]nr['"]/g)) {
            calls++;
            const before = src.slice(Math.max(0, src.lastIndexOf('\n', m.index - 1) - 400), m.index);
            const cond = before.slice(before.search(/\bif\s*\((?![\s\S]*\bif\s*\()/));
            const shape = /^if\s*\(([\s\S]*?)(?:&&|\)\s*\{?)\s*$/.exec(cond);
            const terms = shape ? shape[1].split('&&').map(x => x.trim()) : [];
            const guarded = !!shape && terms.every(x => /^!?\s*[\w$]+(?:\.[\w$]+)*(?:\([^()]*\))?$/.test(x)) &&
              terms.some(x => /^!\s*[\w$.]+\.fb$/.test(x)) && terms.some(x => /^!\s*[\w$.]+\.gym$/.test(x));
            if (f === 'coach-fretrunner.js') fail(`${f} starts an 'nr' take: a Fretboard round would overwrite the student's Note Runner take (micTakes/<uid>-nr)`);
            else if (!guarded) fail(`${f}: micRecStart('nr') is not inside an if that skips a Fretboard round (!<x>.fb) and a Finger Gym round (!<x>.gym), written as terms joined by && alone, the call last or first in the if's body: either round would overwrite the student's Note Runner take (micTakes/<uid>-nr). Condition read: ${JSON.stringify(cond.slice(-120))}`);
          }
        }
        if (!calls) fail(`no micRecStart('nr') in the arcade parts (${parts.length} read): Note Runner no longer records, or it moved; re-read GAMES-5 before re-pinning`);
      }
      /* The one-note games' STARTS (2026-12-07), through their real start functions with the mic stubbed (acquire and resume succeed, no
         stream): with the one-time question due, the start draws the question for ITS game and records nothing; micRecConsent(true, <game>)
         starts that game again; with the answer given, the start runs micRecStart with the game's own mode, draws the red label and, for
         Note Hunt and Simon, the footer that can say takes are saved (data-rec); leaving (the game's own stop) drops the capture. */
      const START = { fret: { go: 'fretStart()', body: 'fret-body', stop: 'fretStop()', foot: true },
        rnw: { go: `(rn = { songIdx: 0, tier: 0, guitar: true, phase: 'ready', timeouts: [] }, rnStart())`, body: 'rn-body', stop: 'rnStop()', foot: false },
        psg: { go: `(psgSetup(), psgStart())`, body: 'psg-body', stop: 'psgStop()', foot: true } };
      for (const [mode, g] of Object.entries(START)) {
        const r = JSON.parse(await run(`(async () => {
          const keep = { acq: coachAcquireMic, ens: coachEnsureRunning, ask: micRecShouldAsk, want: micRecWanted, rs: micRecStart, ab: micRecAbort, rec: micRec, st: setTimeout,
            raf: requestAnimationFrame, f: fretStart, rs2: rnStart, p: psgStart, fg: fretGame, fr: fretRec, frun: fretRunning, psg, prun: psgRunning, rn, cs: coachStream };
          const out = { started: [], asked: '', consent: '', badge: false, foot: false, dropped: false };
          try {
            setTimeout = () => 0; requestAnimationFrame = () => 0;
            coachAcquireMic = async () => true; coachEnsureRunning = async () => {}; coachStream = null;
            micRecStart = (m, cap) => { out.started.push(m); micRec = { live: true, mode: m, n: 0, srcRate: 48000, bufs: [], proc: {}, src: {}, mute: {} }; return true; };
            const body = () => document.getElementById(${JSON.stringify(g.body)});
            body().innerHTML = '';
            micRecShouldAsk = () => true;
            await ${g.go};
            out.asked = body().innerHTML.includes("micRecConsent(true,'${mode}')") && !out.started.length;
            micRecShouldAsk = () => false; micRecWanted = () => true;
            const calls = []; fretStart = () => calls.push('fret'); rnStart = () => calls.push('rnw'); psgStart = () => calls.push('psg');
            micRecConsent(true, ${JSON.stringify(mode)});
            out.consent = calls.join(',');
            fretStart = keep.f; rnStart = keep.rs2; psgStart = keep.p;
            if (${JSON.stringify(mode)} === 'rnw') rn.phase = 'ready';
            body().innerHTML = '';
            await ${g.go};
            out.badge = body().innerHTML.includes('id="micrec-on"');
            out.foot = body().innerHTML.includes('class="coach-foot-txt" data-rec="1"');
            ${g.stop};
            out.dropped = micRec === null;
            return JSON.stringify(out);
          } finally { coachAcquireMic = keep.acq; coachEnsureRunning = keep.ens; micRecShouldAsk = keep.ask; micRecWanted = keep.want; micRecStart = keep.rs; micRec = keep.rec;
            setTimeout = keep.st; requestAnimationFrame = keep.raf; fretStart = keep.f; rnStart = keep.rs2; psgStart = keep.p; fretGame = keep.fg; fretRec = keep.fr;
            fretRunning = keep.frun; psg = keep.psg; psgRunning = keep.prun; rn = keep.rn; coachStream = keep.cs; window.coachMicLive = false; }
        })()`));
        n.noteStarts++;
        const want = { started: mode, asked: true, consent: mode, badge: true, foot: g.foot, dropped: true };
        const got = { started: r.started.join(','), asked: r.asked, consent: r.consent, badge: r.badge, foot: r.foot, dropped: r.dropped };
        if (JSON.stringify(got) !== JSON.stringify(want)) fail(`${mode}: its start ${JSON.stringify(got)}, want ${JSON.stringify(want)} (asks first for its own game; the answer starts it; records under '${mode}' with the red label${g.foot ? ' and the data-rec footer' : ''}; leaving drops the capture)`);
      }
      /* The done screens of Note Hunt and Simon Guitar Hero carry the footer that can say takes are saved (data-rec; review R1-1). */
      {
        const r = JSON.parse(run(`(() => { const keep = { psg, fg: fretGame, w: micRecWanted }; try { micRecWanted = () => true;
            psg = { phase: 'done', round: 1, prevBest: 0, heard: '', timeouts: [] }; psgRenderDone(); const a = document.getElementById('psg-body').innerHTML;
            fretGame = { level: 1, phase: 'done', results: [true, false], tries: 0 }; fretRender(); const b = document.getElementById('fret-body').innerHTML;
            return JSON.stringify([a, b].map(h => h.includes('class="coach-foot-txt" data-rec="1"') && h.includes(t('coach.footRec'))));
          } finally { psg = keep.psg; fretGame = keep.fg; micRecWanted = keep.w; } })()`));
        if (JSON.stringify(r) !== '[true,true]') fail(`the done screens (Simon Guitar Hero, Note Hunt) say takes are saved to a student who said yes: ${JSON.stringify(r)}, want [true,true]`);
      }
      /* The 30 s cap saves a one-note take then and there (micRecCapEnd -> onCap, ended 'cap'), and the game's own end after it saves nothing more. */
      {
        const r = JSON.parse(run(`(() => { ${NOTE_REC} const saves = []; micRecSave = (rec, m) => { saves.push(m.fields.ended); };
          try { fretRec = {}; micRecNoteStart(fretRec, 'fret', fretRecFields); fretRunning = true; fretNewRound(1);
            Object.assign(micRec, { proc: {}, src: {}, mute: {}, timer: 0 }); micRecCapEnd(micRec);
            fretGame.results = [true, true, true, true, true, true, true, true, true]; fretSkip();
          ${NOTE_END.replace('return meta;', 'return JSON.stringify(saves);')} })()`));
        n.noteStarts++;
        if (JSON.stringify(r) !== '["cap"]') fail(`a Note Hunt take that reached the 30 s cap saved ${JSON.stringify(r)}, want ["cap"] (saved at the cap, nothing more at the round's end)`);
      }
      /* Riff Runner's Stop saves a take only after MICREC_MIN_STOPPED_SEC of audio: 5 s stopped saves nothing, 12 s saves ended 'stop'. */
      {
        const r = JSON.parse(run(`(() => { ${NOTE_REC} const saves = [];
          micRecSave = (rec, m) => { saves.push(m.fields.ended); };
          try { for (const sec of [5, 12]){ rn = { songIdx: 0, phase: 'wait', guitar: true, timeouts: [], micOn: false };
              rn.wait = { notes: [{ string: 5, fret: 7, midi: 52, label: '', beat: 0, result: null }], cur: 0, tries: 0, firstTry: 0, readings: [] };
              micRecNoteStart(rn.wait, 'rnw', () => ({}));
              Object.assign(micRec, { proc: {}, src: {}, mute: {}, timer: 0, n: sec * micRec.srcRate }); rnwFinish(); }
          ${NOTE_END.replace('return meta;', 'return JSON.stringify(saves);')} })()`));
        n.noteStarts++;
        if (JSON.stringify(r) !== '["stop"]') fail(`Riff Runner's Stop after 5 s and after 12 s of audio saved ${JSON.stringify(r)}, want ["stop"] (nothing under MICREC_MIN_STOPPED_SEC, the 12 s take saved)`);
      }
      /* A one-note game that ends on its own after a short run (Simon's first note wrong) keeps a longer take this device saved
         (micRecKeepsLonger, 2026-12-07 review item 3): psgFinish hands keepLonger; the REAL micRecSaveNow stops before the database
         for a 2 s take when a 30 s one was saved, and goes on for a 2 s take with no saved take, a 12 s take, and a Stop or cap. */
      {
        const r = JSON.parse(await run(`(async () => { ${NOTE_REC} const keepU = currentUser, keepDb = ensureDb, keepDbObj = db, keepLs = localStorage.getItem('micRecSavedSec');
          const out = { ended: null, keep: null, reached: [] };
          try { micRecSave = (rec, m) => { out.ended = m.fields.ended; out.keep = m.keepLonger; };
            psg = { phase: 'play', round: 0, timeouts: [], heard: '' }; psgRunning = true; micRecNoteStart(psg, 'psg', () => ({}));
            Object.assign(micRec, { proc: {}, src: {}, mute: {}, timer: 0, n: 2 * micRec.srcRate }); psgFinish();
            currentUser = { uid: 'stu-keep-test' };
            db = null;   // micRecSaveNow returns at "if (!db)" once it has called ensureDb: nothing is written
            for (const [saved, sec, keep] of [[30, 2, true], [null, 2, true], [5, 2, true], [30, 12, true], [30, 2, false]]){
              localStorage.setItem('micRecSavedSec', JSON.stringify(saved == null ? {} : { 'stu-keep-test-psg': saved }));
              const rec = { mode: 'psg', n: sec * 48000, srcRate: 48000, bufs: [new Float32Array(sec * 48000)], startMin: 0, frames: 0, frameSum: 0, frameMax: 0 };
              let reached = false;
              ensureDb = async () => { reached = true; };
              await micRecSaveNow(rec, { keepLonger: keep, fields: {} });
              out.reached.push(reached);
            }
          ${NOTE_END.replace('return meta;', '').replace('} finally {', '} finally { currentUser = keepU; ensureDb = keepDb; db = keepDbObj; if (keepLs == null) localStorage.removeItem(\'micRecSavedSec\'); else localStorage.setItem(\'micRecSavedSec\', keepLs);')}
          return JSON.stringify(out); })()`));
        n.noteStarts++;
        const want = { ended: 'end', keep: true, reached: [false, true, true, true, true] };
        if (JSON.stringify(r) !== JSON.stringify(want)) fail(`a short Simon run after a longer saved take: ${JSON.stringify(r)}, want ${JSON.stringify(want)} (psgFinish asks to keep a longer take; a 2 s take is not saved over a 30 s one, and is saved with no take, over a 5 s one, at 12 s, or from a Stop / cap)`);
      }
      /* Storage full (Dec 7 review item 5): getItem works, setItem throws. The real micRecConsent keeps "Yes" for the page, so the
         next Start records instead of asking again (the question looped and the game could not be played); the real micRecRevoke
         over an older stored "yes" still stops recording. A "no" wins wherever it is (2026-12-13 review R4-1 to R4-3): a "No thanks"
         another tab writes later stops a "yes" kept here (otherNo); once a write works the kept answer is dropped, so a Stop that
         was written and then removed by a teacher's Delete asks again instead of bringing the old "yes" back (stopThenDelete); a
         Stop that does not fit over a stored "yes" removes it and is written in its room, so every tab reads it (stopRoom); a
         "no" that cannot be written is sent on the BroadcastChannel, a page that keeps an answer listens, a "no" heard stops it and
         a "yes" heard is never taken (bc: a stand-in channel). */
      {
        const r = JSON.parse(run(`(() => { const ls = localStorage, keep = { set: ls.setItem, u: currentUser, ms: micSampling, mc: micTakesCount, ab: micRecAbort, fs: micRecFootSync, nr: nrStart, pv: typeof isGatePreviewer === 'function' ? isGatePreviewer : null, loc: micRecLocal, bc: typeof BroadcastChannel === 'undefined' ? undefined : BroadcastChannel };
          const out = {}; let k = '';
          try {
            currentUser = { uid: 'stu-full-storage' }; micSampling = { on: true, max: 40 }; micTakesCount = 0; micRecLocal = () => false;
            if (keep.pv) isGatePreviewer = () => false;
            micRecAbort = () => {}; micRecFootSync = () => {}; nrStart = () => {};
            k = micRecAskKey(); ls.removeItem(k);
            ls.setItem = () => { throw new Error('QuotaExceededError'); };
            out.before = micRecShouldAsk();
            micRecConsent(true, 'nr');
            out.afterYes = [micRecShouldAsk(), micRecWanted()];
            ls.setItem = keep.set; ls.setItem(k, 'yes'); ls.setItem = () => { throw new Error('QuotaExceededError'); };
            micRecRevoke();
            out.afterStop = micRecWanted();
            const fresh = () => { ls.setItem = keep.set; ls.removeItem(k); Object.keys(micRecAnswerMem).forEach(x => delete micRecAnswerMem[x]); ls.setItem = () => { throw new Error('QuotaExceededError'); }; };
            const now = () => [micRecShouldAsk(), micRecWanted()];
            fresh(); micRecConsent(true, 'nr'); ls.setItem = keep.set; ls.setItem(k, 'no');
            out.otherNo = now();
            fresh(); micRecConsent(true, 'nr'); ls.setItem = keep.set; micRecRevoke(); ls.removeItem(k);
            out.stopThenDelete = now();
            fresh(); ls.setItem = keep.set; ls.setItem(k, 'yes'); ls.setItem = (key, v) => { if (ls.getItem(key) !== null) throw new Error('QuotaExceededError'); keep.set.call(ls, key, v); };
            micRecRevoke();
            out.stopRoom = [ls.getItem(k), micRecAnswerMem[k] || ''].join(',');
            const chans = [], posted = [];
            BroadcastChannel = class { constructor(name){ this.name = name; this.onmessage = null; chans.push(this); } postMessage(d){ posted.push(JSON.parse(JSON.stringify(d))); } close(){} };
            if (typeof micRecAnswerChan !== 'undefined') micRecAnswerChan = null;
            fresh(); micRecShouldAsk(); const readListens = chans.length; micRecConsent(true, 'nr');
            const heard = d => chans.forEach(c => { if (typeof c.onmessage === 'function') c.onmessage({ data: d }); });
            out.bc = { listens: chans.length === 1 && chans[0].name === 'micRecAnswer' && typeof chans[0].onmessage === 'function', yesSent: posted.length };
            heard({ k, answer: 'no' });
            out.bc.heardNo = now();
            fresh(); heard({ k, answer: 'yes' });
            out.bc.heardYes = now();
            fresh(); micRecConsent(false, 'nr');
            out.bc.sent = posted.map(d => (d.k === k ? 'k' : 'other') + ':' + d.answer).join(',');
            /* One channel a page, open from its first READ of the answer (review 2026-12-13 Q2-2): [after one read, at the end]. */
            out.bc.chans = [readListens, chans.length];
          } finally { ls.setItem = keep.set; if (k) ls.removeItem(k); currentUser = keep.u; micSampling = keep.ms; micTakesCount = keep.mc; micRecAbort = keep.ab; micRecFootSync = keep.fs; nrStart = keep.nr; if (keep.pv) isGatePreviewer = keep.pv; micRecLocal = keep.loc; if (typeof micRecAnswerMem === 'object') Object.keys(micRecAnswerMem).forEach(x => delete micRecAnswerMem[x]);
            if (keep.bc === undefined) delete globalThis.BroadcastChannel; else BroadcastChannel = keep.bc; if (typeof micRecAnswerChan !== 'undefined') micRecAnswerChan = null; }
          return JSON.stringify(out); })()`));
        n.noteStarts++;
        const want = { before: true, afterYes: [false, true], afterStop: false, otherNo: [false, false], stopThenDelete: [true, false], stopRoom: 'no,',
          bc: { listens: true, yesSent: 0, heardNo: [false, false], heardYes: [true, false], sent: 'k:no', chans: [1, 1] } };
        if (JSON.stringify(r) !== JSON.stringify(want)) fail(`the one-time question with the Chromebook's storage full (setItem throws): ${JSON.stringify(r)}, want ${JSON.stringify(want)} (a "Yes" is kept for the page, so Start records instead of asking again; "Stop recording" stops even over an older stored yes; a "no" another tab wrote stops a kept "yes"; a written Stop drops the kept "yes", so a Delete after it asks again; a Stop that does not fit over a stored yes takes its room (stored "no", nothing kept); an unwritten "no" is sent and heard, a "yes" never)`);
      }
    }
    /* Two full rounds tick ca-52's step (Jonathan, 2026-11-14: "2 full rounds"), through the real caStepHtml, scFinish and scCountRound:
       no Mark done button, the count line; a full round writes <id>:0:r1, the second the step's own tick <id>:0, a third nothing; a
       Stopped round and a round short of its last bar nothing; a full round on a step with no listenRounds nothing. onCaStepChange (the
       writer every step tick uses) is counted, not run. */
    {
      const r = JSON.parse(run(`(() => { const a = CLASS_ACTIVITIES.find(x => x.id === 'ca-52'), keepW = onCaStepChange, keepDone = caStepDone, writes = [];
        try {
          caStepDone = {}; onCaStepChange = (k, v) => { writes.push(k + '=' + v); if (v) caStepDone[k] = true; else delete caStepDone[k]; };
          const html0 = caStepHtml(a, a.steps[0], 0, true, false, {});
          const round = (where, complete, bars) => { micRec = null;
            sc = { phase: 'listening', card: { isConnected: false, remove(){} }, timeouts: [], cells: [], bars: ['D5','D5','C5','C5','G5','G5','D5','D5'], chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } },
              pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'), slots: [], caps: [], events: [], lines: [], barsDone: bars, cur: -1, cap: null, bpm: 85, beatMs: 706, slotMs: 353, win: 159, lat: 50, listenStart: 0, gridOffset: 0, where, locked: [] };
            for (let k = 0; k < 64; k++) sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: sc.slotsOf[k % 8].strum, dir: sc.slotsOf[k % 8].dir, state: 'quiet' });
            sc.caps = sc.bars.map((c, b) => ({ bar: b, chord: c, prev: null, at: null, rt: [], rm: [], verdict: 'unheard', a: null, b: null, c: null, done: true }));
            scFinish(complete); const w = writes.splice(0); scClose(); return w.join(','); };
          const W = 'bpm:ca:ca-52:0:strum';
          const out = { noBtn: !/ca-step-donebtn/.test(html0), line0: /class="sc-rounds[^"]*"[^>]*>([^<]*)/.exec(html0), focus: !!a.view,
            stopped: round(W, false, 3), short: round(W, true, 7), r1: round(W, true, 8), r2: round(W, true, 8), r3: round(W, true, 8),
            other: round('bpm:ca:ca-46:6:strum', true, 8), done: caListenRoundsDone('ca-52', 0, 2) };
          out.line0 = out.line0 ? out.line0[1] : null;
          out.line2 = (/class="sc-rounds[^"]*"[^>]*>([^<]*)/.exec(caStepHtml(a, a.steps[0], 0, true, true, {})) || [])[1] || null;
          return JSON.stringify(out);
        } finally { onCaStepChange = keepW; caStepDone = keepDone; sc = null; } })()`));
      const want0 = run(`t('sc.rounds', { n: 0, total: 2 })`), want2 = run(`t('sc.rounds', { n: 2, total: 2 })`);
      n.pins++;
      if (r.focus) fail('ca-52 is a Focus-view activity: its "Got it — next step" would tick the step by hand');
      if (!r.noBtn) fail('ca-52\'s step draws a Mark done button: a student could tick it by hand before two rounds');
      if (r.line0 !== want0) fail(`ca-52's step shows "${r.line0}" before any round, want "${want0}"`);
      if (!r.line2 || !r.line2.startsWith(want2)) fail(`ca-52's step shows "${r.line2}" after two rounds, want "${want2} ✓"`);
      if (r.stopped || r.short) fail(`a Stopped round wrote "${r.stopped}" and a round short of its last bar "${r.short}": neither is a full round`);
      if (r.r1 !== 'ca-52:0:r1=true' || r.r2 !== 'ca-52:0=true' || r.r3 !== '') fail(`three full rounds wrote "${r.r1}" / "${r.r2}" / "${r.r3}", want ca-52:0:r1=true / ca-52:0=true / nothing`);
      if (r.other) fail(`a full round on a step with no listenRounds wrote "${r.other}"`);
      if (r.done !== 2) fail(`after two rounds caListenRoundsDone says ${r.done}, want 2`);
    }
    /* The Metronome during a round (Jonathan, 2026-11-14: "can a headphone option be given if not it just flashes and can the flashing
       dot be made larger?"): clicks only with the Metronome on AND "I'm wearing headphones"; the switch only on a start screen with the
       Metronome on; scScheduleClicks queues one click per beat, every one cleared by Stop; the big dot flashes on each beat only with the
       Metronome on. Run with counting timers and a fake audio context. */
    {
      const r = JSON.parse(run(`(() => { const keep = { st: setTimeout, ct: clearTimeout, ga: getAudioCtx, mr: metroRunning, pn: performance.now }, ids = new Set(); let seq = 0, beeps = 0;
        try {
          setTimeout = () => { const id = ++seq; ids.add(id); return id; }; clearTimeout = id => { ids.delete(id); };
          performance.now = () => 1000;
          getAudioCtx = () => ({ state: 'running', currentTime: 10, destination: {}, createOscillator(){ return { frequency: { value: 0 }, connect(){}, start(){ beeps++; }, stop(){} }; }, createGain(){ return { connect(){}, gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} } }; } });
          const table = [[true, true], [true, false], [false, true], [false, false]].map(([m, h]) => scClicksWanted(m, h)).map(Number).join('');
          const mk = metro => ({ phase: 'listening', card: { isConnected: false, remove(){} }, timeouts: [], cells: [], bars: ['D5','D5','C5','C5','G5','G5','D5','D5'], chords: { D5: { midi: [50, 57, 62] } },
            pattern: '${PIN.pattern}', slotsOf: scPatternSlots('${PIN.pattern}'), slots: [], caps: [], events: [], lines: [], barsDone: 0, total: 64, cur: -1, cap: null, bpm: 85, beatMs: 60000 / 85, slotMs: 30000 / 85,
            win: 159, lat: 50, listenStart: 1000 + 4 * 60000 / 85 + 100, gridOffset: 0, where: '', locked: [], metro });
          sc = mk(true);
          const queued = scScheduleClicks(sc), pending = ids.size;
          micRec = null; scFinish(false);
          const leftAfterStop = ids.size;
          /* the beat (scBeat, once per beat on the click grid): the dot and the frame around the board, counted by class */
          const dot = document.getElementById('sc-beat'); let flashes = 0; const keepAdd = dot.classList.add; dot.classList.add = c => { if (c === 'flash') flashes++; };
          const frame = () => { const cls = new Set(), n = { pulse: 0, one: 0 }; return { n, cls, classList: { add(...c){ c.forEach(x => { cls.add(x); if (x === 'sc-pulse') n.pulse++; if (x === 'sc-pulse-1') n.one++; }); }, remove(...c){ c.forEach(x => cls.delete(x)); }, contains(x){ return cls.has(x); } } }; };
          const on = mk(true), off = mk(false); on.board = frame(); off.board = frame(); let fOn = 0, fOff = 0;
          for (let j = 0; j < 32; j++){ if (scBeat(on, j)) fOn++; if (scBeat(off, j)) fOff++; }
          const flashed = flashes;
          dot.classList.add = keepAdd;
          /* every exit takes the frame off: Stop / the end, an interrupt, close */
          const cleared = {};
          for (const way of ['finish', 'interrupt', 'close']) {
            sc = mk(true); sc.board = frame(); sc.board.classList.add('sc-frame'); scBeat(sc, 0);
            const had = ['sc-frame', 'sc-pulse', 'sc-pulse-1'].filter(c => sc.board.cls.has(c)).length, b = sc.board;
            if (way === 'finish'){ micRec = null; scFinish(false); } else if (way === 'interrupt') scInterrupt('x'); else scClose();
            cleared[way] = had + '>' + ['sc-frame', 'sc-pulse', 'sc-pulse-1'].filter(c => b.cls.has(c)).length;
            if (sc){ sc.card = { isConnected: false, remove(){} }; scClose(); }
          }
          sc = mk(true); sc.phase = 'ready';
          metroRunning = true; scRenderReady(); const withSwitch = /id="sc-hp"/.test(document.getElementById('coach-body').innerHTML);
          metroRunning = false; scRenderReady(); const noSwitch = !/id="sc-hp"/.test(document.getElementById('coach-body').innerHTML);
          /* review R1-2: round 1 stopped the Metronome tool (stopAllDemoAudio); the open check keeps the choice for round 2 */
          sc.metroSticky = true; scRenderReady(); const stickySwitch = /id="sc-hp"/.test(document.getElementById('coach-body').innerHTML) && scMetroWanted(); sc.metroSticky = false;
          sc.metro = true; scRenderListening(); const dotOn = /id="sc-beat"/.test(document.getElementById('coach-body').innerHTML);
          sc.metro = false; scRenderListening(); const dotOff = !/id="sc-beat"/.test(document.getElementById('coach-body').innerHTML);
          return JSON.stringify({ stickySwitch, table, queued, pending, beepsNow: beeps, leftAfterStop, fOn, fOff, flashed, pulses: on.board.n.pulse, ones: on.board.n.one, offPulses: off.board.n.pulse, cleared, withSwitch, noSwitch, dotOn, dotOff });
        } finally { setTimeout = keep.st; clearTimeout = keep.ct; getAudioCtx = keep.ga; metroRunning = keep.mr; performance.now = keep.pn; sc = null; } })()`));
      n.pins++;
      if (r.table !== '1000') fail(`clicks wanted (Metronome on/off x headphones on/off) = ${r.table}, want 1000: no click through a laptop speaker`);
      if (r.queued !== 32 || r.pending !== 32 || r.beepsNow !== 0) fail(`with headphones the round queued ${r.queued} clicks (${r.pending} waiting, ${r.beepsNow} sounded at once), want 32 waiting: one per beat of 8 bars`);
      if (r.leftAfterStop !== 0) fail(`Stop left ${r.leftAfterStop} clicks queued, want 0`);
      if (r.fOn !== 32 || r.fOff !== 0 || r.flashed !== 32) fail(`the beat (dot and frame) ran ${r.fOn} times in 8 bars with the Metronome on (want 32; the dot flashed ${r.flashed}) and ${r.fOff} with it off (want 0)`);
      if (r.pulses !== 32 || r.ones !== 0 || r.offPulses !== 0) fail(`the frame around the board pulsed ${r.pulses} times and marked the 1 ${r.ones} times in 8 bars with the Metronome on (want 32 and 0: every beat the same since 2026-11-25), ${r.offPulses} with it off (want 0)`);
      for (const [way, x] of Object.entries(r.cleared)) if (x !== '2>0') fail(`after ${way === 'finish' ? 'Stop' : way} the frame keeps its beat classes (${x}: classes before > after, want 2>0)`);
      if (!r.withSwitch || !r.noSwitch) fail(`the headphones switch: with the Metronome on ${r.withSwitch} (want shown), off ${!r.noSwitch} (want not shown)`);
      if (!r.stickySwitch) fail('after a round with the Metronome on (the tool now stopped), the open check lost the beat: no headphones switch / scMetroWanted false (review R1-2: round 2 must keep it)');
      if (!/sc\.metro = scMetroWanted\(\);\s*sc\.metroSticky = sc\.metro;/.test(siteText('coach-strumcheck.js', ROOT))) fail('scStart no longer takes the round\'s beat from scMetroWanted() and keeps it on the open check');
      if (!r.dotOn || !r.dotOff) fail(`the beat dot on the listening screen: Metronome on ${r.dotOn} (want drawn), off ${!r.dotOff} (want none)`);
      const src2 = siteText('coach-strumcheck.js', ROOT);
      if (!/if \(scClicksWanted\(s\.metro, s\.hp\)\) scScheduleClicks\(s\);/.test(src2) || !/sc\.hp = scHeadphonesGet\(\);/.test(src2)) fail('scStart no longer decides the round\'s clicks from the Metronome and the headphones switch');
      /* one clock for the beat: the click's time and the loop's beat both from scBeatAt, never the eased grid */
      if (!/const dueMs = scBeatAt\(s, j\) - perf0/.test(src2) || !/Math\.floor\(\(now - scBeatAt\(s, 0\)\) \/ s\.beatMs\)/.test(src2) || /function scBeatAt[^\n]*gridOffset/.test(src2)) fail('the click and the visible beat are no longer both on scBeatAt (the click grid): they could drift apart');
      /* THE SCREEN: the part draws no block element anywhere (the row under the board stays one line: no box), and the per-bar
         sentences are gone with their strings (Jonathan, 2026-11-14) */
      n.pins++;
      if (/<div/.test(src2)) fail('coach-strumcheck.js draws a <div>: the check\'s row under the board must stay one line (no box)');
      const gone = ['sc.barN', 'sc.patternOk', 'sc.missedDown', 'sc.missedUp', 'sc.extra', 'sc.countAnd', 'sc.chordOk', 'sc.chordWrong', 'sc.chordUnheard', 'sc.target', 'sc.tipDir', 'sc.tipCount', 'sc.listening'].filter(k => run(`t(${JSON.stringify(k)})`) !== k);
      if (gone.length || /function scBarLine|s\.lines\b/.test(src2)) fail(`the per-bar sentences or the old panel's strings are back: ${gone.join(', ') || 'scBarLine / s.lines'}`);
    }
    /* LOCAL RECORDING MODE (Jonathan, 2026-11-14: "can it build a mock site for me to record onto?"): only on this computer's host AND
       the dev-bypass user. Run through the real micRecWanted / micRecSaveNow with a counting Firestore stub and a stub Blob / URL:
       localhost + dev bypass -> recording wanted, the take offered as two files named take-<game>-<date>-<time>, its JSON without uid
       and name, nothing sent to Firestore; another host + dev bypass -> not wanted, no file (the dev-bypass log, as before); localhost +
       a real account -> no file, the upload path unchanged (Firestore written). */
    {
      const r = JSON.parse(await run(`(async () => {
        const keep = { host: location.hostname, cu: currentUser, ed: ensureDb, db, fb: globalThis.firebase, info: console.info, warn: console.warn, rep: SITE_ERRORS.report, cnt: micTakesCount, Bl: globalThis.Blob, cou: URL.createObjectURL, rou: URL.revokeObjectURL, takes: micRecLocalTakes };
        const out = {}, blobs = [];
        try {
          globalThis.Blob = function(parts, o){ this.parts = parts; this.type = o && o.type; blobs.push(this); };
          URL.createObjectURL = b => 'blob:test-' + blobs.indexOf(b); URL.revokeObjectURL = () => {};
          console.info = () => { out.devLog = (out.devLog || 0) + 1; }; console.warn = () => {}; SITE_ERRORS.report = () => {};
          globalThis.firebase = { firestore: { Blob: { fromUint8Array: () => ({}) }, FieldValue: { serverTimestamp: () => ({}) } } };
          const meta = { fields: { game: 'strumcheck', bpm: 85 }, expected: [], events: [] };
          const rec = () => ({ mode: 'coach', n: 48000, srcRate: 48000, bufs: [new Float32Array(48000)], ctx0: 0, perf0: 0, firstPlay: 0.1, frames: 1, frameSum: 17, frameMax: 17, track: '', settings: null });
          for (const [name, host, uid] of [['local', '127.0.0.1', 'dev-user'], ['otherHost', 'guitar.example.org', 'dev-user'], ['realUser', 'localhost', 'test-student-0']]) {
            location.hostname = host; currentUser = { uid, displayName: 'Test 0' }; micRecLocalTakes = []; out.devLog = 0;
            let fsWrites = 0;
            db = { collection: () => ({ doc: () => ({ set: async () => { fsWrites++; }, collection: () => ({ doc: () => ({ set: async () => { fsWrites++; } }) }) }) }), runTransaction: async () => { fsWrites++; } };
            ensureDb = async () => db;
            const wanted = micRecWanted();
            blobs.length = 0;
            await micRecSaveNow(rec(), meta);
            const json = blobs.find(b => b.type === 'application/json'), wav = blobs.find(b => b.type === 'audio/wav');
            const doc = json ? JSON.parse(json.parts[0]) : null;
            out[name] = { wanted, local: micRecLocal(), takes: micRecLocalTakes.length, base: micRecLocalTakes[0] ? micRecLocalTakes[0].base : null, fsWrites, devLog: out.devLog,
              jsonHasUid: doc ? ('uid' in doc || 'name' in doc) : null, wavName: doc ? doc.wav : null, wavBytes: wav ? wav.parts[1].length + 44 : null,
              links: (document.getElementById('micrec-local') && micRecLocalTakes.length) ? (document.getElementById('micrec-local').innerHTML.match(/download="/g) || []).length : 0 };
          }
          return JSON.stringify(out);
        } finally { location.hostname = keep.host; currentUser = keep.cu; ensureDb = keep.ed; db = keep.db; globalThis.firebase = keep.fb; console.info = keep.info; console.warn = keep.warn; SITE_ERRORS.report = keep.rep; micTakesCount = keep.cnt; globalThis.Blob = keep.Bl; URL.createObjectURL = keep.cou; URL.revokeObjectURL = keep.rou; micRecLocalTakes = keep.takes; }
      })()`));
      n.pins++;
      const L = r.local, O = r.otherHost, U = r.realUser;
      if (!L.wanted || !L.local || L.takes !== 1 || !/^take-strumcheck-\d{8}-\d{6}$/.test(L.base || '') || L.fsWrites !== 0 || L.jsonHasUid !== false || L.wavName !== L.base + '.wav' || L.wavBytes !== 44 + 24000 * 2 || L.links !== 2)
        fail(`local recording mode (127.0.0.1 + dev bypass): ${JSON.stringify(L)} (want recording wanted, one take take-strumcheck-<date>-<time> with two links, a .wav of 1 s at 24 kHz, a .json without uid or name, no Firestore write)`);
      if (O.wanted || O.local || O.takes || O.fsWrites || O.devLog !== 1) fail(`another host + dev bypass: ${JSON.stringify(O)} (want no recording, no file, no Firestore, the dev-bypass log as before)`);
      if (U.wanted || U.local || U.takes || U.fsWrites < 2) fail(`localhost + a real account: ${JSON.stringify(U)} (want no local mode and no file; the take goes up to Firestore as before)`);
    }
    /* "I could not hear any strums" (sc.nothing), through the real scRenderReport, both languages (review round 4): it is the end line
       when no sound was heard inside the bars (none at all, or only one filed "outside" them), and not when one was (then the summary
       line); a round stopped before bar 1 ended says so instead, heard or not. */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const r = JSON.parse(run(`(() => { const pat = scPatternSlots('${PIN.pattern}'), body = () => document.getElementById('coach-body').innerHTML;
        const end = (events, barsDone) => { sc = { phase: 'report', card: { isConnected: false, remove(){} }, timeouts: [], cells: [], bars: ['D5', 'D5'], chords: { D5: { midi: [50, 57, 62] } }, pattern: '${PIN.pattern}', slotsOf: pat,
            slots: [], caps: [0, 1].map(b => ({ bar: b, chord: 'D5', prev: null, verdict: 'unheard' })), events, barsDone, complete: false, tooLoud: false, where: '' };
          for (let k = 0; k < 16; k++) sc.slots.push({ k, bar: k >> 3, slot: k % 8, strum: pat[k % 8].strum, dir: pat[k % 8].dir, state: pat[k % 8].strum ? 'miss' : 'quiet' });
          scRenderReport(); return body(); };
        try { return JSON.stringify({ silent: end([], 2), outside: end([{ kind: 'outside' }], 2), heard: end([{ kind: 'between' }], 2), noBars: end([], 0),
          line: escHtml(t('sc.nothing')), sum: escHtml(t('sc.summary', { p: 0, n: 2, c: 0 })), stop: escHtml(t('sc.noBars')) }); } finally { sc = null; } })()`));
      n.nothing += 4;
      if (!r.line || r.line === 'sc.nothing' || r.line === r.sum) fail(`${lang}: sc.nothing has no wording of its own ("${r.line}")`);
      if (!r.silent.includes(r.line) || r.silent.includes(r.sum)) fail(`${lang}: two bars with no sound heard do not end on "${r.line}": ${r.silent.replace(/<[^>]+>/g, ' ').slice(0, 140)}`);
      if (!r.outside.includes(r.line)) fail(`${lang}: two bars whose only sound was outside the bars do not end on "${r.line}": ${r.outside.replace(/<[^>]+>/g, ' ').slice(0, 140)}`);
      if (r.heard.includes(r.line) || !r.heard.includes(r.sum)) fail(`${lang}: two bars with one sound heard inside them end on "${r.heard.replace(/<[^>]+>/g, ' ').slice(0, 140)}", want the summary "${r.sum}" and not "${r.line}"`);
      if (!r.noBars.includes(r.stop) || r.noBars.includes(r.line)) fail(`${lang}: a round stopped before bar 1 ended says "${r.noBars.replace(/<[^>]+>/g, ' ').slice(0, 140)}", want "${r.stop}"`);
    }
    run(`setLang('en')`);
    /* THE ROUND'S LIFE (review round 4, R4-3: thirteen planted faults left this check green), through the REAL scOpen, scStart /
       scStartRun, scLoop, scButton, scFinish, scInterrupt, scClose, coachCountIn, coachMicOff and micRecStart / micRecStop / micRecSave
       / micRecSaveNow, on a made-up clock. Stubbed: the mic (a stream and a context that count their stops), the recording's three
       nodes (counted), timers and frames (run by hand, 60 a second), each frame's level (a student who strums every written strum on
       the click, or silence), the pitch readings (the bar's own chord), Firestore (it lists what reaches the take document). Six ways
       through a round:
         A  recorded, played to the end: mic on and controls locked during it; then the mic off (its one track stopped once, its
            context closed once), the capture stopped and let go, no timer or frame left, the take saved "8 bars, complete", the end
            line the 8-of-8 summary (so not "could not hear"), the take's cap at least the round's length;
         B  the button again, Stopped 40 frames into the count-in: mic off, the capture stopped and let go, and NO take written (R4-4:
            it used to write an empty take over round A's);
         C  silent, Stopped after 2 bars: mic off, the take saved "2 bars, not complete", the end line "could not hear any strums";
         D  a start in a hidden tab: no round (no click, no timer, no frame, no capture), the mic that was opened is off, the reason shown;
         E  closed 30 frames into the count-in at the slowest tempo, Metronome and headphones on (over 30 timers waiting): none left,
            mic off, the capture dropped, nothing saved; the take's cap covers the whole round at that tempo too;
         F  cut short after bar 1 (scInterrupt: a hidden tab, the tuner): mic off, no timer or frame left, the capture dropped. */
    {
      const r = JSON.parse(await run(`(async () => {
        const keep = { st: setTimeout, ct: clearTimeout, pn: performance.now, raf: requestAnimationFrame, caf: cancelAnimationFrame, ga: getAudioCtx, acq: coachAcquireMic, ask: micRecShouldAsk, want: micRecWanted, gsm: gamesStopMic,
          sda: stopAllDemoAudio, crf: coachReadFrame, cpr: coachPitchReadings, rs: micRecStart, pcm: micRecPcm16, start: scStart, cu: currentUser, ed: ensureDb, db, fb: globalThis.firebase, warn: console.warn, rep: SITE_ERRORS.report,
          cnt: micTakesCount, hid: document.hidden, mr: metroRunning, str: coachStream, ctx: coachCtx, an: coachAnalyser, hf: coachHfRms, oa: coachOnsetAt, sa: coachSmoothA };
        const W = { now: 1000, q: [], seq: 0, raf: null, beeps: 0, steps: 0, tracks: [], ctxs: [], nodes: [], rec: null, caps: [], play: false, prev: 0, i: 0, clar: [], sets: [], warned: [], slider: null };
        const out = {}, last = a => a[a.length - 1], flush = async () => { for (let i = 0; i < 12; i++) await null; };
        try {
          setTimeout = (fn, ms) => { const id = ++W.seq; W.q.push({ id, fn, at: W.now + Math.max(0, +ms || 0) }); return id; };
          clearTimeout = id => { W.q = W.q.filter(x => x.id !== id); };
          performance.now = () => W.now;
          requestAnimationFrame = fn => { W.raf = fn; return ++W.seq; }; cancelAnimationFrame = () => { W.raf = null; };
          getAudioCtx = () => ({ state: 'running', get currentTime(){ return W.now / 1000; }, destination: {}, resume(){}, createOscillator(){ return { frequency: { value: 0 }, connect(){}, start(){ W.beeps++; }, stop(){} }; },
            createGain(){ return { connect(){}, gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} } }; } });
          const node = kind => () => { const x = { kind, off: 0, connect(){}, disconnect(){ x.off++; }, gain: { value: 1 }, onaudioprocess: null }; W.nodes.push(x); return x; };
          coachAcquireMic = async () => { const tr = { label: '', stops: 0, stop(){ tr.stops++; } };
            const cx = { state: 'running', sampleRate: 48000, get currentTime(){ return W.now / 1000; }, destination: {}, closes: 0, close(){ cx.closes++; }, resume(){ return Promise.resolve(); },
              createMediaStreamSource: node('src'), createScriptProcessor: node('proc'), createGain: node('gain') };
            W.tracks.push(tr); W.ctxs.push(cx); coachStream = { getAudioTracks: () => [tr], getTracks: () => [tr] }; coachCtx = cx; coachAnalyser = {}; return true; };
          micRecShouldAsk = () => false; micRecWanted = () => true; gamesStopMic = () => {}; stopAllDemoAudio = () => { metroRunning = false; }; micRecPcm16 = () => new Int16Array(4);
          micRecStart = (mode, cap) => { W.caps.push(cap); W.nodes = []; const ok = keep.rs(mode, cap); W.rec = micRec; return ok; };
          /* the frame's level: 0.001 (the room) until the student's first strum, then 0.05 (strings ringing), 0.3 on the frame a written strum is due */
          coachReadFrame = () => { const s = sc; let lv = 0.001;
            if (W.play && s && s.listenStart != null){ const at = x => Math.floor((x - s.listenStart - s.lat) / s.slotMs), k = at(W.now);
              if (k >= 0) lv = k > at(W.prev) && k < s.total && s.slotsOf[k % SC_SLOTS].strum ? 0.3 : 0.05; }
            W.prev = W.now; coachSmoothA = 0.18; coachHfRms = lv / 10; coachOnsetAt = W.now; return lv; };
          coachPitchReadings = (since, minEnd, clarity) => { W.clar.push(clarity); const s = sc, notes = s && s.cap ? scChordMidis(s, s.cap.chord) : [];
            return W.now < minEnd || W.now - (since || 0) < 40 || !notes.length ? [] : [{ t: W.now, midi: notes[W.i++ % notes.length] }]; };
          const ref = path => ({ set: async v => { if (/-coach$/.test(path)) W.sets.push(v.barsDone + ' bars, complete ' + v.complete); }, collection: c => ({ doc: id => ref(path + '/' + c + '/' + id) }) });
          currentUser = { uid: 'test-student-0', displayName: 'Test 0' };
          db = { collection: c => ({ doc: id => ref(c + '/' + id) }), runTransaction: async fn => fn({ get: async () => ({ exists: false }), update(){}, set(){} }) };
          try { localStorage.removeItem('micRecSaved'); } catch (e) {}
          ensureDb = async () => db;
          globalThis.firebase = { firestore: { Blob: { fromUint8Array: () => ({}) }, FieldValue: { serverTimestamp: () => ({}) } } };
          console.warn = (a, e) => { W.warned.push(String(a) + ' ' + String(e && e.message || '')); }; SITE_ERRORS.report = () => {};
          /* one frame: the clock, the timers that are due, a block of audio for a live capture every fifth frame, then the frame the loop asked for */
          const step = () => { W.now += 1000 / 60; W.steps++;
            for (let g = 0; g < 500; g++){ W.q.sort((a, b) => a.at - b.at || a.id - b.id); if (!W.q.length || W.q[0].at > W.now) break; W.q.shift().fn(); }
            if (W.steps % 5 === 0 && micRec && micRec.live && micRec.proc.onaudioprocess) micRec.proc.onaudioprocess({ playbackTime: W.now / 1000, inputBuffer: { getChannelData: () => new Float32Array(4096) } });
            const f = W.raf; if (f){ W.raf = null; f(); } };
          const until = pred => { for (let g = 0; g < 6000 && !pred(); g++) step(); return !!pred(); };
          const open = bpm => { const slider = W.slider = { value: String(bpm), max: '125', dataset: {}, parentNode: null, disabled: false, setAttribute(){}, removeAttribute(){} }, clicks = { disabled: false, setAttribute(){}, removeAttribute(){} };
            const group = { querySelector(q){ return q === '.bpm-slider' ? slider : q === '.strum-clicks-btn' ? clicks : null; }, insertAdjacentElement(){}, closest(){ return null; } };
            const body = { querySelector(q){ return q === '.bpm-control-group' ? group : null; }, querySelectorAll(){ return []; } };
            const btn = { dataset: { strumcheck: ${JSON.stringify(JSON.stringify({ pattern: PIN.pattern, bars: PIN.bars.split(' '), chords: { D5: { midi: [50, 57, 62] }, C5: { midi: [48, 55, 60] }, G5: { midi: [43, 50, 55] } } }))}, scWhere: 'sc-life-key' }, parentElement: null,
              closest(q){ return q === '.tab-body' ? body : null; }, insertAdjacentElement(){}, querySelector(){ return null; }, classList: { add(){}, remove(){} } };
            scStart = () => {}; try { scOpen(btn); } finally { scStart = keep.start; }
            return btn; };
          const mic = () => ({ on: !!(coachStream || coachCtx || coachAnalyser), stops: W.tracks.length ? last(W.tracks).stops : -1, closes: W.ctxs.length ? last(W.ctxs).closes : -1 });
          const cap = () => { const c = W.rec; return c ? { held: micRec !== null, live: !!c.live, handler: c.proc.onaudioprocess !== null, off: W.nodes.map(x => x.kind + x.off).join(' '), timer: W.q.some(x => x.id === c.timer) } : null; };
          const text = () => document.getElementById('coach-body').innerHTML.replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim();
          const takes = async () => { await micRecSaving; await flush(); return W.sets.join(' | '); };
          const left = () => ({ timers: W.q.length, frame: !!W.raf });
          document.hidden = false; metroRunning = false; scHeadphonesSet(false);
          /* A */
          let btn = open(125); W.play = true;
          await scStart();
          out.A0 = { phase: sc ? sc.phase : 'none', mic: mic().on, rec: !!(micRec && micRec.live), locked: W.slider.disabled, cap: last(W.caps), round: sc ? sc.roundSec : null };
          until(() => !sc || sc.phase === 'report');
          out.A = { phase: sc.phase, complete: sc.complete, bars: sc.barsDone, mic: mic(), cap: cap(), left: left(), text: text(), want: t('sc.summary', { p: 8, n: 8, c: 8 }) + ' ' + t('sc.allGood'), locked: W.slider.disabled, clar: [...new Set(W.clar)].join(), takes: await takes() };
          /* B */
          W.play = false; scButton(btn); await flush();
          for (let i = 0; i < 40; i++) step();
          out.B0 = { phase: sc.phase, bars: sc.barsDone, mic: mic().on, held: micRec ? micRec.n : 0 };
          scButton(btn);
          out.B = { phase: sc.phase, mic: mic(), cap: cap(), left: left(), text: text(), want: t('sc.noBars'), takes: await takes() };
          /* C */
          scButton(btn); await flush(); until(() => !sc || sc.phase === 'report' || sc.barsDone >= 2);
          out.C0 = { phase: sc.phase, mic: mic().on };
          scButton(btn);
          out.C = { phase: sc.phase, complete: sc.complete, bars: sc.barsDone, mic: mic(), cap: cap(), left: left(), text: text(), want: t('sc.nothing'), takes: await takes() };
          scClose();
          /* D */
          btn = open(125); document.hidden = true; W.rec = null;
          { const opened = W.tracks.length, beeps = W.beeps; await scStart();
            out.D = { phase: sc ? sc.phase : 'none', mic: mic(), opened: W.tracks.length - opened, beeps: W.beeps - beeps, left: left(), rec: micRec !== null || W.rec !== null, locked: W.slider.disabled, text: text(), want: t('coach.paused.backgrounded') }; }
          document.hidden = false; scClose();
          /* E */
          btn = open(SC_BPM_MIN); metroRunning = true; scHeadphonesSet(true);
          await scStart(); for (let i = 0; i < 30; i++) step();
          out.E0 = { phase: sc ? sc.phase : 'none', bpm: sc ? sc.bpm : null, min: SC_BPM_MIN, timers: W.q.length, mic: mic().on, rec: !!(micRec && micRec.live), cap: last(W.caps), round: sc ? sc.roundSec : null };
          scClose();
          out.E = { open: !!sc, mic: mic(), cap: cap(), left: left(), takes: await takes() };
          scHeadphonesSet(false); metroRunning = false;
          /* F */
          btn = open(125); await scStart(); until(() => !sc || sc.phase === 'report' || sc.barsDone >= 1);
          out.F0 = { phase: sc.phase, mic: mic().on, rec: !!(micRec && micRec.live) };
          scInterrupt('x');
          out.F = { phase: sc.phase, mic: mic(), cap: cap(), left: left(), locked: W.slider.disabled, takes: await takes() };
          out.warned = W.warned; out.mics = W.tracks.length;
          return JSON.stringify(out);
        } finally {
          try { if (sc) scClose(); } catch (e) {}
          setTimeout = keep.st; clearTimeout = keep.ct; performance.now = keep.pn; requestAnimationFrame = keep.raf; cancelAnimationFrame = keep.caf; getAudioCtx = keep.ga; coachAcquireMic = keep.acq; micRecShouldAsk = keep.ask;
          micRecWanted = keep.want; gamesStopMic = keep.gsm; stopAllDemoAudio = keep.sda; coachReadFrame = keep.crf; coachPitchReadings = keep.cpr; micRecStart = keep.rs; micRecPcm16 = keep.pcm; scStart = keep.start;
          currentUser = keep.cu; ensureDb = keep.ed; db = keep.db; globalThis.firebase = keep.fb; console.warn = keep.warn; SITE_ERRORS.report = keep.rep; micTakesCount = keep.cnt; document.hidden = keep.hid; metroRunning = keep.mr;
          micRec = null; coachStream = keep.str; coachCtx = keep.ctx; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.oa; coachSmoothA = keep.sa; scHeadphonesSet(false);
          try { localStorage.removeItem('micRecSaved'); } catch (e) {}
        } })()`));
      const OFF = '{"on":false,"stops":1,"closes":1}', GONE = '{"held":false,"live":false,"handler":false,"off":"src1 proc1 gain1","timer":false}', NONE = '{"timers":0,"frame":false}';
      const j = x => JSON.stringify(x);
      const A0 = r.A0, A = r.A, B = r.B, C = r.C, D = r.D, E = r.E, F = r.F;
      n.life++;
      if (A0.phase !== 'countin' || !A0.mic || !A0.rec || !A0.locked) fail(`the real start did not start a recorded round (${j(A0)}; want the count-in, the mic on, a capture running, the tempo locked): the lifecycle cases prove nothing`);
      if (!(A0.cap >= A0.round)) fail(`at 125 BPM the take's cap handed to micRecStart is ${A0.cap} s for a round of ${A0.round} s: the take must hold the whole round`);
      if (A.phase !== 'report' || A.complete !== true || A.bars !== 8) fail(`a round played to the end finished as ${j({ phase: A.phase, complete: A.complete, bars: A.bars })} (want report, complete, 8 bars)`);
      if (!A.text.includes(A.want)) fail(`a student who strums every written strum on the click, the bar's own chord read: the end line is "${A.text.slice(0, 140)}", want "${A.want}" (the made-up round no longer plays: the lifecycle cases prove less)`);
      if (j(A.mic) !== OFF) fail(`after a round played to the end the mic is ${j(A.mic)}, want ${OFF} (off: its track stopped once, its context closed once)`);
      if (j(A.cap) !== GONE || j(A.left) !== NONE || A.locked) fail(`after a round played to the end: the capture ${j(A.cap)} (want ${GONE}), timers and frame left ${j(A.left)} (want ${NONE}), the tempo still locked ${A.locked}`);
      if (A.takes !== '8 bars, complete true') fail(`a recorded round played to the end wrote to the take document: "${A.takes || 'nothing'}", want "8 bars, complete true"`);
      if (A.clar !== String(PIN.clarity)) fail(`the round's chord readings were asked for at clarity [${A.clar}], want ${PIN.clarity} only`);
      n.life++;
      if (r.B0.phase !== 'countin' || r.B0.bars !== 0 || !r.B0.mic || !(r.B0.held > 0)) fail(`round 2 was not in its count-in with audio captured before Stop (${j(r.B0)}): the count-in Stop proves nothing`);
      if (B.phase !== 'report' || !B.text.includes(B.want)) fail(`Stop in the count-in ended in "${B.phase}" saying "${B.text.slice(0, 120)}", want report and "${B.want}"`);
      if (j(B.mic) !== OFF) fail(`after Stop in the count-in the mic is ${j(B.mic)}, want ${OFF}`);
      if (j(B.cap) !== GONE || j(B.left) !== NONE) fail(`after Stop in the count-in: the capture ${j(B.cap)} (want ${GONE}: stopped and let go though it is not saved), timers and frame left ${j(B.left)} (want ${NONE})`);
      if (B.takes !== '8 bars, complete true') fail(`after a full round, a round Stopped in the count-in: the take document was written "${B.takes || 'nothing'}", want only "8 bars, complete true" (R4-4: a round with no finished bar must not replace the last take)`);
      n.life++;
      if (r.C0.phase !== 'listening' || !r.C0.mic) fail(`round 3 was not listening before Stop (${j(r.C0)}): the Stop after 2 bars proves nothing`);
      if (C.phase !== 'report' || C.complete !== false || C.bars !== 2) fail(`Stop after 2 bars finished as ${j({ phase: C.phase, complete: C.complete, bars: C.bars })} (want report, not complete, 2 bars)`);
      if (j(C.mic) !== OFF || j(C.cap) !== GONE || j(C.left) !== NONE) fail(`after Stop in bar 3: the mic ${j(C.mic)} (want ${OFF}), the capture ${j(C.cap)} (want ${GONE}), timers and frame left ${j(C.left)} (want ${NONE})`);
      if (!C.text.includes(C.want)) fail(`two silent bars, then Stop: the end line is "${C.text.slice(0, 140)}", want "${C.want}"`);
      if (C.takes !== '8 bars, complete true | 2 bars, complete false') fail(`after Stop in bar 3 the take document was written "${C.takes}", want "8 bars, complete true | 2 bars, complete false" (a round with a finished bar is saved, and says it was not complete)`);
      n.life++;
      if (D.opened !== 1) fail(`a start in a hidden tab opened ${D.opened} mics (want 1: the case must reach the hidden-tab test with a mic open, or it proves nothing)`);
      if (D.phase !== 'ready' || j(D.mic) !== OFF || D.beeps || j(D.left) !== NONE || D.rec || D.locked || !D.text.includes(D.want)) fail(`a start in a hidden tab: ${j(D)} (want phase ready, the mic ${OFF}, no click, ${NONE}, no capture, nothing locked, the line "${D.want}")`);
      n.life++;
      if (r.E0.phase !== 'countin' || r.E0.bpm !== r.E0.min || !r.E0.mic || !r.E0.rec || !(r.E0.timers > 30)) fail(`the round at the slowest tempo with the click was not in its count-in with over 30 timers waiting (${j(r.E0)}): the close proves nothing`);
      if (!(r.E0.cap >= r.E0.round) || r.E0.cap > PIN.recMax) fail(`at ${r.E0.min} BPM (the slowest) the take's cap is ${r.E0.cap} s for a round of ${r.E0.round} s (want the whole round, at most ${PIN.recMax} s)`);
      if (E.open || j(E.mic) !== OFF || j(E.cap) !== GONE || j(E.left) !== NONE) fail(`after a close in the count-in: the check still open ${E.open}, the mic ${j(E.mic)} (want ${OFF}), the capture ${j(E.cap)} (want ${GONE}), timers and frame left ${j(E.left)} (want ${NONE}: scClose clears every timer it started)`);
      n.life++;
      if (r.F0.phase !== 'listening' || !r.F0.mic || !r.F0.rec) fail(`the round to cut short was not listening with a capture running (${j(r.F0)}): the interrupt proves nothing`);
      if (F.phase !== 'ready' || j(F.mic) !== OFF || j(F.cap) !== GONE || j(F.left) !== NONE || F.locked) fail(`after a round cut short in bar 2: ${j(F)} (want phase ready, the mic ${OFF}, the capture ${GONE}, ${NONE}, nothing locked)`);
      if (E.takes !== C.takes || F.takes !== C.takes) fail(`a closed round or one cut short wrote to the take document ("${E.takes}" / "${F.takes}", want still "${C.takes}")`);
      if (r.warned.length) fail(`a take save in the lifecycle run warned: ${r.warned.join(' | ').slice(0, 200)}`);
      if (r.mics !== 6) fail(`the lifecycle run opened ${r.mics} mics, want 6 (one per round: every round before it had let its mic go)`);
    }
    /* the end line: 0, 1 and many bars, both languages */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const one = run('scSummaryLine(1, 1, 0)'), oneAll = run('scSummaryLine(1, 1, 1)'), many = run('scSummaryLine(8, 6, 7)'), all = run('scSummaryLine(8, 8, 8)'), none = run('scSummaryLine(0, 0, 0)');
      n.lines += 5;
      for (const x of [one, oneAll]) {
        if (lang === 'en' && (!/of 1 bar\./.test(x) || /bars/.test(x))) fail(`en: the end line at 1 bar reads "${x}"`);
        if (lang === 'es' && (!/de 1 compás\./.test(x) || /compases/.test(x))) fail(`es: the end line at 1 bar reads "${x}"`);
      }
      if (!/6/.test(many) || !/7/.test(many) || !/8/.test(many)) fail(`${lang}: the end line at 8 bars does not carry 6 and 7 of 8: "${many}"`);
      const allGood = run(`t('sc.allGood')`);
      if (!all.includes(allGood) || many.includes(allGood) || one.includes(allGood)) fail(`${lang}: "${allGood}" shows when not every bar was right, or not when every bar was`);
      if (none !== run(`t('sc.noBars')`)) fail(`${lang}: a check stopped before bar 1 ended says "${none}"`);
    }
    run(`setLang('en')`);
  } catch (e) { fail('stopped on an error: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  /* pinned totals, so a renamed function cannot turn this into a check of nothing */
  if (n.noteStarts !== 7) fail(`ran ${n.noteStarts} one-note game starts, caps, stops and short ends (want 7: Note Hunt, Riff Runner's Wait Mode, Pentatonic Simon Guitar Hero, a cap, a Stop, a short Simon run after a longer take, the question with the storage full)`);
  if (n.gameTakes !== 6 || n.idScans !== 9) fail(`ran ${n.gameTakes} other games' takes (want 6: pw, coach, nr, fret, rnw, psg) and ${n.idScans} no-identity scans of a saved take (want 9: this check's 3 rounds and those 6 games)`);
  if (n.saves !== 4 || n.tempos !== 4 || n.sweeps !== 2 || n.onsets !== 14 || n.chords !== 15 || n.lines !== 10 || n.pins !== 18 || n.again !== 3 || n.reads !== 3 || n.nothing !== 8 || n.life !== 6 || n.restExtras !== 71 || n.bar1Extras !== 24 || n.lockCases !== 9 || n.lateTraps !== 6) fail(`ran ${n.saves} take saves (want 4), ${n.tempos} tempo opens (want 4), ${n.sweeps} sweep-and-report rounds (want 2), ${n.onsets} onsets (want 14), ${n.chords} chord cases (15), ${n.lines} end lines (10), ${n.pins} pins (18), ${n.again} strums on a called slot (3), ${n.reads} chord-reading frames (3), ${n.nothing} "could not hear" end screens (8), ${n.life} lifecycle cases (6), ${n.restExtras} extra strums on a rest (71), ${n.bar1Extras} extras on bar 1's first rest (24), ${n.lockCases} lock cases and floors (9), ${n.lateTraps} late starters with a strum heard twice (6)`);
  if (!bad) ok(`1eh: one listening step (ca-52, ${PIN.pattern}, rests on slots ${PIN.rests}) of ${n.strumSteps} strum steps; one button, in a row under the board, none in the console, never disabled; the step's slider drawn at ${PIN.startBpm}, the only tempo control, one tempo with the check; no block element and no per-bar sentence (their strings gone); the tempo controls locked during a round and given back on every exit; its own ratios ${PIN.ratio} / ${PIN.hfRatio} through its own scHearStrum (Strum Radar's still 1.4 / 1.7, run); the pattern-shape grid (a player 0.8 of an eighth late kept on his own 18 slots, with or without the click; one extra strum on a rest called an extra through the grid search, ${n.restExtras} cases, rule AD; one on bar 1's first rest leaves bar 2 right, ${n.bar1Extras} cases; the lock taken in the right cases and right players whose beat moves keep their bars; a late starter with a strum heard twice not trapped a bar off, ${n.lateTraps} rounds); the too-noisy gate at count-in level ${PIN.gate.level} (a quiet count-in with loud clicks not gated, a noisy one gated, the first ${PIN.gate.skip} ms left out; a gated round colours nothing, says one line and still counts); the take's beat and gate fields; window ${PIN.win} of an eighth (${n.onsets} onsets run); chord read on the 1 only, rule ${PIN.rule}: the octave vote, then c (${n.chords} scripted cases, two from real takes); the Metronome's click only with headphones (32 a round, all cleared by Stop), its beat dot and the frame around the board on the same click-grid clock (32 beats, 8 bars' 1s, none with it off, cleared on every exit); local recording mode only on this computer's host with the dev bypass (files, no Firestore; another host or a real account unchanged); two full rounds tick ca-52's step (round 1 <id>:0:r1, round 2 the step; Stopped, short and other steps write nothing; no Mark done button); a whole finish saved nothing else; its take saved through micRecSaveNow into a strict Firestore stub (3 rounds); the one-note games (Note Hunt, Riff Runner's Wait Mode, Pentatonic Simon Guitar Hero: 3 starts that ask first, record under their own mode with the red label and drop the capture on leaving; their takes saved with prompts and verdicts, at the 30 s cap or the game's own end); the real sweep and its one-line end screen on a missed strum and an extra (EN + ES); end lines at 0, 1 and many bars in both languages; the round's life on a made-up clock (${n.life} ways through a real round: the mic off, no timer left and the capture let go after each; a take saved only with a finished bar, complete only when played to the end); "could not hear any strums" only when nothing was heard inside the bars (${n.nothing} end screens, EN + ES); the chord readings' gate, clarity and end (${n.reads} frames); a called slot keeps its verdict (${n.again}); grace ${PIN.missGrace} ms, clarity ${PIN.clarity}, longest take ${PIN.recMax} s`);
}

/* ════════════════════════════════════════════════════════════════════
   1gi. THE TEACHER'S TEST TAKES PAGE (#test-takes, 2026-12-14; work order "quiet-room feedback": coach-recordings.js TEST TAKES,
   coach-chords.js ccTestStart, app/shell.js testTakesAllowed and routeExploreHash). Jonathan records labelled Change Up takes on the
   live site, as files on his own computer. Pinned here, RUN in 1ca's loaded scripts (COACH_SANDBOX) unless said:
     WHO   testTakesAllowed() over 14 sign-ins and hosts: true only for the teacher's email (firebase-config.js TEACHER_EMAIL) on
           the student site, and for the dev bypass on this computer's own host (the smoke); a student, a guest (even one carrying his
           email), the dev bypass on any other host (even with his email), an email that only starts like his, and signed out: false.
           The router: a student's #test-takes opens nothing and loads nothing (ensureCoachJs and openTestTakesScreen not called) and
           closes a page left open; his loads the arcade. The guard sits before the gate and the dedup (read). A student's forced
           state (a test round set up by hand) still records nothing: micRecTestOn and micRecWanted false, no take kept, no file.
     NOTHING LEAVES   a whole take through the real testTakesRoundEnd and testTakesSave with a counting Firestore, storage and
           network stub: 0 Firestore writes, 0 localStorage / sessionStorage writes, 0 fetches; two downloads, the .wav and the .json
           of one name take-cu-<kind>-<loop>-<date>-<time>; the JSON has no uid, name, email or period and no value of the signed-in
           account, and carries answerKey, testTake and localTake. Read: no Firestore, storage, network, consent or micTakes
           name anywhere in the page's code, ccTestStart or ccFinish's test-take branch, and only ccTestStart makes a test round. */
async function checkTestTakes() {
  head("1gi. The teacher's test takes page (#test-takes): only his sign-in opens it or records, nothing on it writes to Firestore or uploads (run)");
  let bad = 0;
  const fail = m => { err('1gi (test takes page): ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the test takes page was NOT checked"); return; }
  const { run } = COACH_SANDBOX;
  const teacher = (/const TEACHER_EMAIL\s*=\s*'([^']+)'/.exec(readFileSync(join(ROOT, 'firebase-config.js'), 'utf8')) || [])[1];
  if (!teacher) { fail('firebase-config.js no longer declares TEACHER_EMAIL as a quoted string: the page\'s one door is not pinned'); return; }
  const n = { cases: 0, scans: 0 };
  /* WHO */
  const CASES = [
    ['the teacher on the live site', 'jhoffmanteacher.github.io', { uid: 'teacher-test-uid', displayName: 'Teacher', email: teacher }, true],
    ['the teacher on this computer', 'localhost', { uid: 'teacher-test-uid', displayName: 'Teacher', email: teacher }, true],
    ['the dev bypass on this computer (localhost)', 'localhost', { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local' }, true],
    ['the dev bypass on this computer (127.0.0.1)', '127.0.0.1', { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local' }, true],
    ['a student on the live site', 'jhoffmanteacher.github.io', TAKE_USER, false],
    ['a student on this computer', 'localhost', TAKE_USER, false],
    ['a guest', 'jhoffmanteacher.github.io', { uid: 'guest-test-1', isAnonymous: true, email: null }, false],
    ["a guest carrying the teacher's email", 'jhoffmanteacher.github.io', { uid: 'guest-test-2', isAnonymous: true, email: teacher }, false],
    ['the dev bypass on the live site', 'jhoffmanteacher.github.io', { uid: 'dev-user', displayName: 'Dev User', email: 'dev@test.local' }, false],
    ["the dev bypass with the teacher's email on the live site", 'jhoffmanteacher.github.io', { uid: 'dev-user', email: teacher }, false],
    ['the dev bypass on another host', 'guitar.example.org', { uid: 'dev-user', email: 'dev@test.local' }, false],
    ["an email that only starts like the teacher's", 'jhoffmanteacher.github.io', { uid: 'x-test', email: teacher + '.example.org' }, false],
    ['no email', 'jhoffmanteacher.github.io', { uid: 'x-test-2' }, false],
    ['signed out', 'jhoffmanteacher.github.io', null, false]
  ];
  let r;
  try {
    r = JSON.parse(await run(`(async () => {
      const keep = { host: location.hostname, hash: location.hash, cu: currentUser, ed: ensureDb, db, fb: globalThis.firebase, Bl: globalThis.Blob, cou: URL.createObjectURL, rou: URL.revokeObjectURL,
        ecj: ensureCoachJs, otts: openTestTakesScreen, ttcp: testTakesClosePanel, ce: document.createElement, lrh: lastRoutedHash, cc, ttRun, ttTakes, ttNote,
        lsSet: localStorage.setItem, lsRem: localStorage.removeItem, ssSet: sessionStorage.setItem, ssRem: sessionStorage.removeItem, fetch: globalThis.fetch, hadTE: typeof TEACHER_EMAIL !== 'undefined' };
      const out = { cases: {}, route: {}, forced: {}, take: {} };
      let fsWrites = 0, stores = 0, nets = 0;
      try {
        if (!keep.hadTE) globalThis.TEACHER_EMAIL = ${JSON.stringify(teacher)};
        db = { collection: () => ({ doc: () => ({ set: async () => { fsWrites++; }, update: async () => { fsWrites++; }, collection: () => ({ doc: () => ({ set: async () => { fsWrites++; } }), add: async () => { fsWrites++; } }) }), add: async () => { fsWrites++; } }), runTransaction: async () => { fsWrites++; }, batch: () => ({ set(){ fsWrites++; }, commit: async () => {} }) };
        ensureDb = async () => { fsWrites++; return db; };
        globalThis.firebase = { firestore: { Blob: { fromUint8Array: () => ({}) }, FieldValue: { serverTimestamp: () => ({}), increment: () => ({}) } }, storage: () => { nets++; return {}; } };
        localStorage.setItem = function(){ stores++; }; localStorage.removeItem = function(){ stores++; };
        sessionStorage.setItem = function(){ stores++; }; sessionStorage.removeItem = function(){ stores++; };
        globalThis.fetch = () => { nets++; return Promise.reject(new Error('no network')); };
        const blobs = [];
        globalThis.Blob = function(parts, o){ this.parts = parts; this.type = o && o.type; blobs.push(this); };
        URL.createObjectURL = b => 'blob:test-' + blobs.indexOf(b); URL.revokeObjectURL = () => {};
        for (const [name, host, user] of ${JSON.stringify(CASES.map(c => c.slice(0, 3)))}) {
          location.hostname = host; currentUser = user;
          out.cases[name] = testTakesAllowed();
        }
        /* the router: a student, then the teacher, both on the live site */
        let loads = 0, opens = 0, closes = [];
        ensureCoachJs = () => { loads++; return Promise.resolve(); };
        openTestTakesScreen = () => { opens++; };
        testTakesClosePanel = drop => { closes.push(drop === true); };
        location.hostname = 'jhoffmanteacher.github.io'; location.hash = '#test-takes';
        for (const [who, user] of [['student', ${JSON.stringify(TAKE_USER)}], ['guest', { uid: 'guest-test-1', isAnonymous: true, email: null }], ['teacher', { uid: 'teacher-test-uid', email: TEACHER_EMAIL }]]) {
          currentUser = user; loads = 0; opens = 0; closes = []; lastRoutedHash = '#games';
          let threw = null;
          try { routeExploreHash(); await new Promise(res => res()); await null; } catch(e){ threw = String(e && e.message || e).slice(0, 120); }
          out.route[who] = { loads, opens, closedWithDrop: closes.filter(Boolean).length, threw };
        }
        ensureCoachJs = keep.ecj; openTestTakesScreen = keep.otts; testTakesClosePanel = keep.ttcp;
        /* a student's forced state: a test round set up by hand */
        location.hostname = 'jhoffmanteacher.github.io'; location.hash = '#test-takes';
        const fake = () => ({ mode: 'cu', n: 24000, srcRate: 48000, bufs: [new Float32Array(24000)], ctx0: 0, perf0: 0, startMin: 0, firstPlay: 0.1, frames: 1, frameSum: 17, frameMax: 17, track: '', settings: null, looks: [[10, 0.5, 0.0123456], [26.6, 0.51, 0.02]] });
        const meta = { fields: { game: 'cu', bpm: 60, bpc: 2, progression: 'G-D-Em-C', uid: 'planted-uid', name: 'Planted Name', email: 'planted@example.com', period: 'P9' },
          expected: [{ t: 4400, from: 'G', to: 'D', verdict: 'ok' }, { t: 6400, from: 'D', to: 'Em', verdict: 'off' }], events: [{ t: 4410, kind: 'onset' }] };
        {
          currentUser = ${JSON.stringify(TAKE_USER)};
          const tt = { row: 0, kind: 'right', loop: 'loop1', chords: ['G', 'D', 'Em', 'C'] };
          ttTakes = {}; ttRun = { row: 0, tt }; cc = { testTake: tt, timeouts: [] };
          out.forced.testOn = micRecTestOn(); out.forced.wanted = micRecWanted();
          blobs.length = 0;
          testTakesRoundEnd(tt, fake(), meta);
          out.forced.kept = Object.keys(ttTakes).length; out.forced.blobs = blobs.length;
          ttTakes = { 0: { base: 'take-cu-right-loop1-20261214-120000', wav: 'blob:x', json: 'blob:y', sec: 1, heard: { ok: 0, off: 0, miss: 0 }, saved: false } };
          let clicks = 0;
          document.createElement = () => ({ click(){ clicks++; }, remove(){}, set href(v){}, set download(v){} });
          testTakesSave(0);
          out.forced.downloads = clicks; out.forced.marked = ttTakes[0].saved;
          document.createElement = keep.ce;
        }
        /* the teacher's whole take */
        {
          currentUser = { uid: 'teacher-test-uid', displayName: 'Teacher Name', email: TEACHER_EMAIL, photoURL: 'https://example.com/teacher.png' };
          const tt = { row: 3, kind: 'ahead', loop: 'loop2', chords: ['Am', 'Dm', 'C', 'F'] };
          ttTakes = {}; ttRun = { row: 3, tt }; cc = { testTake: tt, timeouts: [] };
          out.take.testOn = micRecTestOn(); out.take.wanted = micRecWanted();
          location.hash = '#games'; out.take.testOnOtherPage = micRecTestOn(); location.hash = '#test-takes';
          blobs.length = 0;
          testTakesRoundEnd(tt, fake(), meta);
          const x = ttTakes[3];
          const json = blobs.find(b => b.type === 'application/json'), wav = blobs.find(b => b.type === 'audio/wav');
          const text = json ? String(json.parts[0]) : '';
          const doc = text ? JSON.parse(text) : {};
          const names = [];
          out.take.busyBefore = testTakesBusy();
          document.createElement = () => { const a = { click(){ names.push(a.download); }, remove(){} }; return a; };
          testTakesSave(3);
          out.take.busyAfter = testTakesBusy();
          if (ttTakes[3]) ttTakes[3].savedAt -= TT_SAVE_HOLD_MS + 1000;
          out.take.busyLater = testTakesBusy();
          document.createElement = keep.ce;
          const vals = [currentUser.uid, currentUser.displayName, currentUser.email, currentUser.email.split('@')[0], currentUser.photoURL, 'planted', 'Planted', 'P9'];
          Object.assign(out.take, { kept: !!x, base: x ? x.base : null, names, saved: !!(x && x.saved), wavBytes: wav ? wav.parts[1].length + 44 : null,
            idKeys: ['uid', 'name', 'email', 'period'].filter(k => k in doc), idVals: vals.filter(v => text.includes(v)).length,
            answerKey: doc.answerKey, loop: doc.loop, loopChords: doc.loopChords, testTake: doc.testTake, localTake: doc.localTake, game: doc.game, wav: doc.wav,
            expected: (doc.expected || []).length, heard: x ? x.heard : null, looks: JSON.stringify(doc.looks) });
        }
        /* every look saved for the test take, none for a student's recording: the recorder itself, on a made-up mic */
        {
          const k = { ctx: coachCtx, st: coachStream, mr: micRec, w: micRecWanted, rt: coachReadCtxT, hf: coachHfRms, sT: globalThis.setTimeout };
          try {
            const node = () => ({ connect(){}, disconnect(){}, gain: { value: 1 } });
            coachCtx = { sampleRate: 48000, currentTime: 2, destination: {}, createMediaStreamSource: node, createScriptProcessor: node, createGain: node };
            coachStream = { getAudioTracks: () => [] }; micRecWanted = () => true; globalThis.setTimeout = () => 0;
            out.looks = {};
            for (const mode of ['cu', 'pw', 'coach', 'nr']){
              micRec = null;
              const started = micRecStart(mode);
              coachReadCtxT = 2.5; coachHfRms = 0.25;
              if (started){ micRecFrame(100); micRecFrame(116.6); }
              out.looks[mode] = started ? JSON.stringify(micRec.looks) : 'did not start';
            }
          } finally { coachCtx = k.ctx; coachStream = k.st; micRec = k.mr; micRecWanted = k.w; coachReadCtxT = k.rt; coachHfRms = k.hf; globalThis.setTimeout = k.sT; }
        }
        out.fsWrites = fsWrites; out.stores = stores; out.nets = nets;
        return JSON.stringify(out);
      } finally {
        location.hostname = keep.host; location.hash = keep.hash; currentUser = keep.cu; ensureDb = keep.ed; db = keep.db; globalThis.firebase = keep.fb; globalThis.Blob = keep.Bl;
        URL.createObjectURL = keep.cou; URL.revokeObjectURL = keep.rou; ensureCoachJs = keep.ecj; openTestTakesScreen = keep.otts; testTakesClosePanel = keep.ttcp;
        document.createElement = keep.ce; lastRoutedHash = keep.lrh; cc = keep.cc; ttRun = keep.ttRun; ttTakes = keep.ttTakes; ttNote = keep.ttNote;
        localStorage.setItem = keep.lsSet; localStorage.removeItem = keep.lsRem; sessionStorage.setItem = keep.ssSet; sessionStorage.removeItem = keep.ssRem; globalThis.fetch = keep.fetch;
        if (!keep.hadTE) delete globalThis.TEACHER_EMAIL;
      }
    })()`));
  } catch (e) { fail(`the run threw (${e.message}): the page was NOT checked`); return; }
  for (const [name, , , want] of CASES) {
    n.cases++;
    if (r.cases[name] !== want) fail(`testTakesAllowed() for ${name}: ${r.cases[name]} (want ${want}${want ? '' : ': only the teacher\'s own sign-in, or the dev bypass on this computer, may open the page'})`);
  }
  const S = r.route.student, G = r.route.guest, T = r.route.teacher;
  for (const [who, x] of [['a student', S], ['a guest', G]])
    if (x.loads || x.opens || x.closedWithDrop !== 1 || x.threw) fail(`the router, ${who} at #test-takes: ${JSON.stringify(x)} (want nothing loaded or opened, a page left open closed with its takes dropped, no error)`);
  if (T.loads !== 1 || T.closedWithDrop) fail(`the router, the teacher at #test-takes: ${JSON.stringify(T)} (want the arcade loaded once, to open the page, and nothing dropped)`);
  const F = r.forced;
  if (F.testOn || F.wanted || F.kept || F.blobs || F.downloads || F.marked) fail(`a student with a test round set up by hand: ${JSON.stringify(F)} (want no recording wanted, no take kept, no file made, no download)`);
  const K = r.take;
  const want = /^take-cu-ahead-loop2-\d{8}-\d{6}$/;
  if (!K.testOn || !K.wanted || K.testOnOtherPage || !K.kept || !want.test(K.base || '') || K.names.join(' ') !== `${K.base}.wav ${K.base}.json` || !K.saved || K.wavBytes !== 44 + 24000 * 2 ||
      K.wav !== K.base + '.wav' || K.idKeys.length || K.idVals || K.answerKey !== 'ahead' || K.loop !== 'loop2' || K.loopChords !== 'Am-Dm-C-F' || K.testTake !== true || K.localTake !== true || K.game !== 'cu' || K.expected !== 2 ||
      !K.heard || K.heard.ok !== 1 || K.heard.off !== 1)
    fail(`the teacher's take: ${JSON.stringify(K)} (want recording wanted on #test-takes only, one take take-cu-ahead-loop2-<date>-<time>, Save giving its .wav (half a second at the mic's own 48 kHz) and .json, the JSON with answerKey ahead, loop2 Am-Dm-C-F, testTake and localTake, game cu, 2 changes, and no uid, name, email, period or value of the account)`);
  if (K.looks !== '{"t":[10,26.6],"ctx":[24000,24480],"hf":[0.012346,0.02]}')
    fail(`the teacher's take must save every look the game took at the sound (time, mic clock, level), which tools/mic-sim/cu-takes.mjs replays it on: got ${K.looks}`);
  if (r.looks.cu !== '[[100,2.5,0.25],[116.6,2.5,0.25]]' || ['pw', 'coach', 'nr'].some(m => r.looks[m] !== 'null'))
    fail(`the recorder's looks: ${JSON.stringify(r.looks)} (want one entry a look in a test take, mode cu, and null in every game a student records)`);
  if (K.busyBefore !== true || K.busyAfter !== true || K.busyLater !== false || !/if \(typeof testTakesBusy === 'function' && testTakesBusy\(\)\) return 'takes';/.test(siteText('app/start.js', ROOT)))
    fail(`a take not yet saved, or saved under a minute ago, must hold the site update's reload (testTakesBusy ${K.busyBefore} before Save, ${K.busyAfter} just after, ${K.busyLater} a minute later; want true, true, false; and app/start.js busyReason must ask it)`);
  if (r.fsWrites || r.stores || r.nets) fail(`the page wrote: ${r.fsWrites} Firestore call(s), ${r.stores} localStorage / sessionStorage write(s), ${r.nets} network call(s) (want 0, 0, 0: nothing leaves the device)`);
  /* READ: no Firestore, storage, network, consent or count name in the page's code (comments left out) */
  const rec = siteText('coach-recordings.js', ROOT), chords = siteText('coach-chords.js', ROOT), shell = siteText('app/shell.js', ROOT);
  const at = rec.indexOf('/* ══════════ TEST TAKES');
  const finish = jsFunctionBody(chords, 'ccFinish') || '', branch = (/\n  if \(cc\.testTake\)\{[\s\S]*?\n    return;\n  \}/.exec(finish) || [''])[0];
  const parts = [['the page (coach-recordings.js TEST TAKES)', at >= 0 ? rec.slice(at) : ''], ['ccTestStart', jsFunctionBody(chords, 'ccTestStart') || ''],
    ["ccFinish's test-take branch", branch], ['ccTestBadge', jsFunctionBody(chords, 'ccTestBadge') || ''], ['testTakesAllowed', jsFunctionBody(shell, 'testTakesAllowed') || '']];
  const BANNED = [/\bdb\b/, /ensureDb/, /firebase/i, /\.collection\(/, /saveGames/, /awardArcadeXp/, /localStorage/, /sessionStorage/, /\bfetch\s*\(/, /sendBeacon/, /XMLHttpRequest/, /WebSocket/,
    /micRecSave/, /micTakes/, /micRecRevoke/, /micRecBadgeHtml/, /micRecConsent/, /micRecAsk/, /\.storage\(/, /importScripts/, /beforeunload/];
  for (const [name, src] of parts) {
    n.scans++;
    if (!src || src.length < 40) { fail(`${name}: not found, so it was not read`); continue; }
    const code = stripJsComments(src);
    const hit = BANNED.filter(re => re.test(code));
    if (hit.length) fail(`${name} names ${hit.map(String).join(', ')}: the test takes page must never write to Firestore, store anything, upload, ask the consent question, touch a student's take count or ask before the page unloads (a Sign out the teacher cancels would leave his page under the next student's sign-in)`);
  }
  /* Nothing on the student site may ask before the page unloads (the console's own quick song page may): a Sign out or an
     account-swap reload the teacher cancels would leave his page under the next student's sign-in (review round 2). */
  for (const [lname, lsrc] of [['app.js', siteSource('app.js', ROOT)], ['coach.js', siteSource('coach.js', ROOT)]])
    if (/beforeunload/.test(stripJsComments(lsrc))) fail(`${lname} names beforeunload: nothing on the student site may ask before the page unloads (a Sign out the teacher cancels would leave his test takes page under the next student's sign-in)`);
  /* A test take is kept only when its round was played to the end: nothing before the branch may make a Stopped round complete,
     past the one natural-done rule (every change played or graded). */
  const preBranch = stripJsComments(finish.slice(0, Math.max(0, finish.indexOf('if (cc.testTake){'))));
  if ((preBranch.match(/\bcomplete\s*=(?!=)/g) || []).length !== 1)
    fail(`ccFinish sets complete ${(preBranch.match(/\bcomplete\s*=(?!=)/g) || []).length} time(s) before its test-take branch (want once, the natural-done rule): a Stopped test take could be kept as complete`);
  if (!/const tt = cc\.testTake, keep = !!rec && !!complete;/.test(stripJsComments(branch))) fail("ccFinish's test-take branch must keep a take only when the round was played to the end (keep = !!rec && !!complete): a Stopped take's unplayed changes would be scored as no strum");
  if (!/\n  if \(cc\.testTake\)\{/.test(finish) || finish.indexOf('if (cc.testTake){') > finish.indexOf('awardArcadeXp')) fail("ccFinish's test-take branch is gone or no longer comes before the XP and the save: a test round could earn XP or save games");
  const coach = siteSource('coach.js', ROOT);
  if ((coach.match(/\btestTake\s*:\s*tt\b/g) || []).length !== 1 || /\.testTake\s*=[^=]/.test(stripJsComments(coach))) fail('a test round is made somewhere other than ccTestStart (cc.testTake set elsewhere): a student\'s round could become a test take');
  /* THE NINE-CHORD CHECK (coach-opencheck.js, 2026-12-18; every student's Change Up since 2026-12-21, Jonathan's pick): exactly two switches,
     ccSetup (both games: Power Chord Switch has the power-chord twin, below) and ccTestStart from the page's pick, which opens on the new
     check; the play loop, ccResolvePend (Change Up) and ccSpanResolve (Power Chord Switch) ask it only when it is on. */
  {
    const code = stripJsComments(coach), sets = code.match(/\bopenCheck\s*(?:=(?!=)|:)/g) || [], start = stripJsComments(jsFunctionBody(chords, 'ccTestStart') || ''), setup = stripJsComments(jsFunctionBody(chords, 'ccSetup') || '');
    if (sets.length !== 2 || (code.match(/\bopenCheck\b/g) || []).length !== 10 || !/if \(tt\.check === 'nine'\) cc\.openCheck = true;/.test(start) || !/const power = mode === 'power';[\s\S]*\n  cc = \{[^\n]*\};\n  cc\.openCheck = true;/.test(setup)) fail(`the nine-chord check is turned on in ${sets.length} place(s), and named ${(code.match(/\bopenCheck\b/g) || []).length} time(s) in the arcade (want 10: the two switches, ccLoop twice, ccResolvePend twice, ccSpanResolve, ccRecMeta three times; one switch in ccSetup right after its cc, for both games, and one in ccTestStart when the page's pick is 'nine')`);
    if (!/const oc = cc\.openCheck === true \? ocJudge\(ch, p\.t\) : null;/.test(jsFunctionBody(chords, 'ccResolvePend') || '') || (code.match(/\bocJudge\(/g) || []).length !== 2 || !/const rms = coachReadFrame\(\);\s*if \(cc\.openCheck === true\) ocCapture\(\);/.test(code) || (code.match(/\bocCapture\(/g) || []).length !== 2)
      fail('the nine-chord check is asked somewhere other than behind cc.openCheck === true in ccLoop and ccResolvePend');
    /* the second look for soft strums (2026-12-21): asked once, right before the ✗ would show, and the ✗ waits for it */
    if (!/if \(cc\.openCheck === true\) ocLookAgain\(\);\s*cc\.changes\.forEach\(c => \{\s*if \(c\.result === null && !c\.pend && c\.hold && !c\.hold\.look && relNow >/.test(stripJsComments(jsFunctionBody(chords, 'ccLoop') || '')))
      fail('ccLoop no longer gives a wrong verdict of the nine-chord check its second look (ocLookAgain) before the ✗ shows');
    if (!/const OC_SURE_FIT = 0\.60, OC_SURE_BY = 0\.20;/.test(coach) || !/const OC_AGAIN_STEP = 45, OC_AGAIN_LOOKS = 4, OC_AGAIN_FIT = 0\.60, OC_AGAIN_PAST = 45;/.test(coach)) fail('the second look\'s numbers (surely wrong 0.60 by 0.20; every 45 ms, 4 in a row at 0.60, up to 45 ms past the window: more hears the next beat at a fast tempo) moved: measure again (closed-loop.mjs --game=changeup --rooms=room7,room4 with soft and wrong players) and re-pin here');
    if (/\bopenCheck\b/.test(stripJsComments(siteSource('app.js', ROOT)))) fail('an app/*.js part names openCheck: only ccSetup and ccTestStart may turn the nine-chord check on');
    if (!/const OC_MIN_FIT = 0\.40, OC_TIE = 0\.02,/.test(coach)) fail('the nine-chord check\'s two numbers (least fit 0.40, tie 0.02) moved: measure again (tools/mic-sim/cu-chord-checks.mjs) and re-pin here');
    if (!/\nlet ttCheck = 'nine';/.test(rec) || !/ttNote = ''; ttCheck = 'nine';/.test(jsFunctionBody(rec, 'testTakesDrop') || '')) fail("the test page's chord check no longer opens on the new check, the one students have");
    const AGAIN = {
      soft: { o: {}, want: 'ok G true true false' },                                        // a soft G after the voice: right on the second look, the ✗ held back
      wrong: { o: { due: 'D' }, want: 'off null false true false' },                        // the same strum for a D: wrong, and the ✗ shows once the looks are over
      right: { o: { first: 'G' }, want: 'ok G false false false' },                         // a clear G: right at once, the ✓ never waits
      unsure: { o: { first: 'A', due: 'Am', then: 'Am' }, want: 'ok Am true true false' },  // an A, then Am: too close to be sure, so it gets the second look
      sure: { o: { first: 'D' }, want: 'off D false false false' },                         // a clear D, then G: surely wrong, no second look
      near: { o: { then: 'A', due: 'Am' }, want: 'off null false true false' },             // A for Am: fits, but not best
      late: { o: { win: 200, s0: 850 }, want: 'off null false true false' },                // the strum starts past the window (a beat late at a fast tempo)
      broken: { o: { off: [960, 1040], win: 450, voice: 0.15 }, want: 'off null false true false' },   // heard, lost under the voice, heard: never four looks in a row
      next: { o: { gap: 500 }, want: 'off null false true false' },                         // the next change is due: no look into its time
      pend: { o: { pend: true }, want: 'off null false false false' }                       // a strum nearer the change is being checked: it waits
    };
    /* run: a made-up strum of each open chord reads as itself, another chord's does not, silence says nothing */
    const o = JSON.parse(await run(`(() => {
      const sr = 48000, n = Math.round(0.27 * sr), say = {}, wrong = [];
      const strum = name => { const x = new Float32Array(n); chordMidis(name).forEach((m, s) => { for (let h = 1; h <= 8; h++){ const w = 2 * Math.PI * 440 * Math.pow(2, (m - 69) / 12) * h / sr; if (w < 0.4) for (let i = 0; i < n; i++) x[i] += 0.02 / h * Math.sin(w * i + s + h); } }); return x; };
      for (const c of OC_CHORDS){ const x = strum(c); const v = ocVerdict(x, sr, c); say[c] = v && v.ok ? v.heard : null; OC_CHORDS.forEach(d => { if (d !== c && ocVerdict(x, sr, d).ok) wrong.push(c + ' as ' + d); }); }
      /* the live path: a strum at 500 ms whose judged part (570 to 840 ms) is G, with D sounding before and after it,
         fed frame by frame into the ring on a clock that steps with the sound; judged for a change to G and one to D */
      const k = { cc, coachCtx, coachFrameBuf, coachReadCtxT, now: performance.now }, live = {};
      try {
        const L = 4096, hop = 800, g = strum('G'), d = strum('D'), all = new Float32Array(sr), g0 = Math.round(0.57 * sr); for (let i = 0; i < all.length; i++) all[i] = i >= g0 && i < g0 + n ? g[i - g0] : d[i % n];
        coachCtx = { sampleRate: sr, currentTime: 99 }; coachFrameBuf = new Float32Array(L); cc = { chords: ['G', 'D', 'Em', 'C'], openCheck: true, classes: { G: [7, 11, 2], D: [2, 6, 9] } };
        let end = L; for (; end <= sr * 0.95; end += hop){ coachFrameBuf.set(all.subarray(end - L, end)); coachReadCtxT = 5 + end / sr; performance.now = () => 70000 + end / sr * 1000; ocCapture(); }
        const t = 70500;
        const go = (from, to, at) => { const ch = { from, to, pend: { t: at, readings: [], dev: 0 } }; ccResolvePend(ch); return [ch.hold.v, ch.hold.oc.heard, !!ch.hold.oc.vote]; };
        live.G = go('C', 'G', t); live.D = go('G', 'D', t); live.none = go('C', 'G', t + 9000);
        const heardFit = ocVerdict(ocSound(t), sr, 'G').fit, pure = ocVerdict(g, sr, 'G').fit; live.cut = Math.abs(heardFit - pure) <= 0.02 ? 'clean' : heardFit + ' against ' + pure;
        /* the second look: a low voice at 500 ms starts the check (due at 500 ms too) and the chord comes at s0. Each case returns the verdict,
           the chord heard, whether a second look passed it, whether the ✗ waited, and whether it is still waiting at the end (never). */
        const again = o => {
          o = Object.assign({ then: 'G', due: 'G', gap: 2000, win: 500, s0: 810, voice: 0.05 }, o);
          const a = new Float32Array(sr * 1.8 | 0), at = ms => Math.round(ms / 1000 * sr), v0 = at(500), G2 = strum(o.then), F = o.first && strum(o.first), voice = i => o.voice * (Math.sin(2 * Math.PI * 233 * i / sr) + 0.6 * Math.sin(2 * Math.PI * 466 * i / sr));
          for (let i = v0; i < a.length; i++){
            const on = i >= at(o.s0) && !(o.off && i >= at(o.off[0]) && i < at(o.off[1]));
            a[i] = F && i < at(850) ? F[(i - v0) % n] : (on ? G2[(i - at(o.s0)) % n] : voice(i));
          }
          ocRing = null; ocEnd = -1; ocSr = 0;
          const c = { from: 'C', to: o.due, beat: 2, win: o.win, result: null, pend: { t: 70500, readings: [], dev: 0 } };
          cc = { chords: ['G', 'D', 'Em', 'C'], openCheck: true, classes: { G: [7, 11, 2], D: [2, 6, 9], A: [9, 1, 4], Am: [9, 0, 4] }, changes: [c], bpc: 2, beatMs: o.gap / 2, gridOffset: 400, listenStart: 70100 - coachMicLatencyMs() - o.gap };
          let asked = false, waited = false;
          for (let e = L; e <= a.length; e += hop){
            coachFrameBuf.set(a.subarray(e - L, e)); coachReadCtxT = 5 + e / sr; performance.now = () => 70000 + e / sr * 1000; ocCapture();
            if (!asked && e / sr >= 0.85){ asked = true; ccResolvePend(c); if (o.pend) c.pend = { t: 1, readings: [], dev: 0 }; }
            if (asked){ ocLookAgain(); if (c.hold.look) waited = true; }
          }
          return [c.hold.v, String(c.hold.oc.heard), !!c.hold.oc.again, waited, !!c.hold.look].join(' ');
        };
        live.again = Object.fromEntries(Object.entries(${JSON.stringify(AGAIN)}).map(([k, v]) => [k, again(v.o)]));
        cc = { chords: ['G', 'D', 'Em', 'C'], classes: { G: [7, 11, 2], D: [2, 6, 9] } };
        cc.openCheck = undefined; const ch = { from: 'C', to: 'G', pend: { t, readings: [], dev: 0 } }; ccResolvePend(ch); live.off = JSON.stringify(ch.hold);
      } finally { cc = k.cc; coachCtx = k.coachCtx; coachFrameBuf = k.coachFrameBuf; coachReadCtxT = k.coachReadCtxT; performance.now = k.now; ocRing = null; ocEnd = -1; ocSr = 0; ocEndT = 0; }
      return JSON.stringify({ live, say, wrong, silent: ocVerdict(new Float32Array(n), sr, 'G'), none: ocVerdict(null, sr, 'G') });
    })()`));
    const again = o.live.again || {}; delete o.live.again;
    for (const [k, v] of Object.entries(AGAIN)) if (again[k] !== v.want) fail(`the second look for soft strums (ocLookAgain), case "${k}": ${again[k]} (want ${v.want}: verdict, chord heard, passed on a second look, the ✗ waited, still waiting at the end)`);
    if (JSON.stringify(o.live) !== '{"G":["ok","G",false],"D":["off","G",false],"none":["off",null,true],"cut":"clean","off":"{\\"v\\":\\"off\\",\\"readings\\":[],\\"dev\\":0}"}')
      fail(`the nine-chord check through the live path (ocCapture, ocJudge, ccResolvePend): ${JSON.stringify(o.live)} (want a strum of G right for G, wrong for D and heard as G, no sound left to the vote and marked so, only the sound 70 to 340 ms after the strum judged, and a round without the check untouched)`);
    const off = Object.keys(o.say).filter(c => o.say[c] !== c);
    if (Object.keys(o.say).length !== 9 || off.length || o.wrong.length || o.silent !== null || o.none !== null) fail(`the nine-chord check on made-up strums: not read as themselves ${off.join(', ') || 'none'}; passed as another chord ${o.wrong.join(', ') || 'none'}; silence ${JSON.stringify(o.silent)} (want nine read right, 0 of 72 wrong ones passed, null)`);
  }
  /* POWER CHORD SWITCH'S CHECK (coach-opencheck.js ocPowerFits / ocPowerOk, 2026-12-21, Jonathan's pick): asked in ccSpanResolve only, once
     per strum, only for a strum with a pitch reading (rule A), cut at the next strum when that ended the check; no sound leaves the vote. */
  {
    const code = stripJsComments(siteSource('coach.js', ROOT)), spanRes = stripJsComments(jsFunctionBody(chords, 'ccSpanResolve') || ''), spanOn = stripJsComments(jsFunctionBody(chords, 'ccSpanOnset') || '');
    if (!/const fits = cc\.openCheck === true && readings\.length && group\.length \? ocPowerFits\(group\[0\]\.t, cutAt\) : null;/.test(spanRes) || !/const ok = fits \? ocPowerOk\(fits, c\) : null; return ok === null \? ccToneOk\(c, readings\) !== false : ok;/.test(spanRes)
      || !/ccSpanResolve\(c\.pend\.readings, at\)/.test(spanOn) || (code.match(/\bocPowerFits\(/g) || []).length !== 2 || (code.match(/\bocPowerOk\(/g) || []).length !== 2)
      fail("Power Chord Switch's whole-strum check is not asked the one way it was measured (ccSpanResolve: only with a pitch reading, the vote when there is no sound; ccSpanOnset passes the next strum's time)");
    if (!/const OC_PW_LO = 40, OC_PW_HI = 52, OC_PW_OCTAVE = 0\.08;/.test(code) || !/ocTemplateOf\(\[root, root \+ 7, root \+ 12\]\)/.test(code)) fail("the power chords Power Chord Switch's check compares with (roots MIDI 40 to 52, each root, fifth and octave; E5's own octave 0.08 lower) moved: measure again and re-pin here");
    const o = JSON.parse(await run(`(() => {
      const sr = 48000, k = { cc, coachCtx, coachFrameBuf, coachReadCtxT, now: performance.now }, out = { shapes: 0, outside: [], wrong: [], missed: [], live: {} };
      const strum = (midis, len) => { const x = new Float32Array(Math.round(len * sr)); midis.forEach((m, s) => { for (let h = 1; h <= 8; h++){ const w = 2 * Math.PI * 440 * Math.pow(2, (m - 69) / 12) * h / sr; if (w < 0.4) for (let i = 0; i < x.length; i++) x[i] += 0.02 / h * Math.sin(w * i + s + h); } }); return x; };
      /* sound fed into the ring the way the play loop feeds it, on a clock that steps with it; the strum starts at 500 ms (70500) */
      const L = 4096, hop = 800, t = 70500, feed = (parts, till) => {
        const all = new Float32Array(sr); parts.forEach(([ms, midis]) => { const a = Math.round(ms / 1000 * sr); all.fill(0, a); all.set(strum(midis, 1).subarray(0, sr - a), a); });
        ocRing = null; ocEnd = -1; coachCtx = { sampleRate: sr, currentTime: 99 }; coachFrameBuf = new Float32Array(L);
        for (let end = L; end <= sr * (till || 0.95); end += hop){ coachFrameBuf.set(all.subarray(end - L, end)); coachReadCtxT = 5 + end / sr; performance.now = () => 70000 + end / sr * 1000; ocCapture(); }
      };
      try {
        const names = ['E5', 'F5', 'G5', 'A5', 'B5', 'C5', 'D5'], root = {};
        CC_POWER_PROGRESSIONS.forEach(p => (p.chords || []).forEach(n => { const m = chordMidis(pwBaseName(n, p.shapes)), r = Math.min.apply(null, m); out.shapes++; if (r < OC_PW_LO || r > OC_PW_HI || m.join() !== [r, r + 7, r + 12].join()) out.outside.push(n + ' ' + m); }));
        cc = { mode: 'power', openCheck: true, shapes: undefined, changes: [], classes: {} };
        names.forEach(n => { root[n] = Math.min.apply(null, chordMidis(n)); cc.classes[n] = [root[n] % 12, (root[n] + 7) % 12]; });
        const pw = r => [r, r + 7, r + 12];
        /* every power chord, and every fret between: right for its own name only */
        for (let r = OC_PW_LO; r <= OC_PW_HI; r++){ feed([[500, pw(r)]]); const f = ocPowerFits(t); names.forEach(n => { const ok = ocPowerOk(f, { to: n }), same = root[n] === r; if (same ? ok !== true : ok !== false) (same ? out.missed : out.wrong).push(r + ' as ' + n); }); }
        feed([[500, [40].concat(pw(47))]]); out.b5OpenLow = ocPowerOk(ocPowerFits(t), { to: 'B5' });
        /* the two rules of ocPowerOk made-up strums do not reach, on given fits: E5 (40) never beats B5 but its octave (52) does, and does beat
           any other chord; a chord that fits best but under 0.40 is not right */
        const given = (o, to) => { const f = {}; for (let r = OC_PW_LO; r <= OC_PW_HI; r++) f[r] = o[r] || 0.1; return ocPowerOk(f, { to }); };
        out.rules = [given({ 40: 0.8, 47: 0.7 }, 'B5'), given({ 52: 0.8, 47: 0.7 }, 'B5'), given({ 40: 0.8, 45: 0.7 }, 'A5'), given({ 47: 0.8, 40: 0.7 }, 'E5'), given({ 40: 0.7, 52: 0.79 }, 'E5'), given({ 40: 0.7, 52: 0.82 }, 'E5'), given({ 43: 0.79, 45: 0.8 }, 'G5'), given({ 43: 0.75, 45: 0.8 }, 'G5'), given({ 43: 0.39 }, 'G5'), given({ 43: 0.41 }, 'G5')].join();
        /* the live path: ccSpanResolve, with the readings a strum left */
        const go = (to, readings, cutAt, at) => { const c = { from: 'G5', to, result: null, pend: { t: at || t, readings, dev: 0 } }; cc.changes = [c]; if (typeof cutAt === 'number') ccSpanResolve(readings, cutAt); else ccSpanResolve(readings); return c.result || c.hold.v; };
        feed([[500, pw(48)]]);
        out.live.right = go('C5', [48]); out.live.other = go('F5', [48, 48, 48]); out.live.noPitch = go('C5', []); out.live.offReading = go('C5', [50]);
        out.live.voteRight = go('F5', [48, 48, 48], null, t + 9000);          // no sound there: the vote, which C5's note C passes for F5
        cc.openCheck = undefined; out.live.off = go('F5', [48, 48, 48]); cc.openCheck = true;
        /* a strum no other strum cuts short, finished the way the play loop finishes it (ccResolvePend), and a song's open A5, which has its
           own shape: the vote would pass both wrong ones */
        const loop = (to, readings) => { const c = { from: 'G5', to, result: null, pend: { t, readings, dev: 0 } }; cc.changes = [c]; ccResolvePend(c); return c.result || c.hold.v; };
        out.live.loop = loop('C5', [48]) + ' ' + loop('F5', [48, 48, 48]);
        cc.shapes = PW_A5_OPEN; cc.classes.A5o = [9, 4]; feed([[500, chordMidis(pwBaseName('A5o', PW_A5_OPEN))]]); out.live.openA = go('A5o', [45]);
        feed([[500, pw(50)]]); out.live.openAwrong = go('A5o', [57, 57, 57]); cc.shapes = undefined; feed([[500, pw(48)]]);
        /* the next strum (D5, at 650 ms) ends the check of C5: only the sound before it is judged; under 60 ms of it leaves the vote */
        feed([[500, pw(48)], [650, pw(50)]]); out.live.cut = go('C5', [48], t + 150); out.live.cutNext = go('D5', [50, 50, 50], t + 150); out.live.short = go('F5', [48, 48, 48], t + 100);
      } finally { cc = k.cc; coachCtx = k.coachCtx; coachFrameBuf = k.coachFrameBuf; coachReadCtxT = k.coachReadCtxT; performance.now = k.now; ocRing = null; ocEnd = -1; ocSr = 0; ocEndT = 0; }
      return JSON.stringify(out);
    })()`));
    if (!o.shapes || o.outside.length || o.missed.length || o.wrong.length || o.b5OpenLow !== true) fail(`Power Chord Switch's check on made-up strums: ${o.shapes} chords of the game, outside roots 40 to 52 or not a power chord: ${o.outside.join('; ') || 'none'}; not read as themselves ${o.missed.join(', ') || 'none'}; passed as another chord ${o.wrong.join(', ') || 'none'} (want seven right, 0 of 84 wrong); B5 with the open low E ringing ${o.b5OpenLow} (want true)`);
    if (o.rules !== 'true,false,false,false,true,false,true,false,false,true') fail(`Power Chord Switch's check on given fits: ${o.rules}, want true,false,false,false,true,false,true,false,false,true (E5 fitting better never turns B5 down, its octave does, E5 turns A5 down, B5 turns E5 down, E5's own octave only when it fits over 0.10 better; a rival 0.01 better is a tie, 0.05 better is not; a best fit of 0.39 is not right, 0.41 is)`);
    const want = { right: 'ok', other: 'off', noPitch: 'off', offReading: 'ok', voteRight: 'ok', off: 'ok', loop: 'ok off', openA: 'ok', openAwrong: 'off', cut: 'ok', cutNext: 'off', short: 'ok' };
    if (JSON.stringify(o.live) !== JSON.stringify(want)) fail(`Power Chord Switch's check through ccSpanResolve: ${JSON.stringify(o.live)}, want ${JSON.stringify(want)} (another chord wrong even when its notes pass the vote; no pitch reading never right; no sound, or under 60 ms before the next strum, left to the vote; the next strum's sound never judged)`);
  }
  const route = jsFunctionBody(shell, 'routeExploreHash') || '';
  const g = route.indexOf("if(h === '#test-takes' && !testTakesAllowed())");
  if (g < 0 || g > route.indexOf("ca-gated") || g > route.indexOf('lastRoutedHash = full')) fail("routeExploreHash: the #test-takes guard is gone or no longer comes before the gate and the dedup");
  if (!bad) ok(`1gi: the test takes page opens for the teacher's email (${n.cases} sign-ins and hosts: his on the student site and the dev bypass on this computer only; never a student, a guest, the dev bypass elsewhere or signed out); a student's or guest's #test-takes loads and opens nothing and drops a page left open; a student's hand-made test round records nothing and offers no file; the teacher's take kept as take-cu-<kind>-<loop>-<date>-<time>, Save gives its .wav and .json, no uid, name, email or period, and the site update's reload waits until it is saved; 0 Firestore, storage or network calls (run); ${n.scans} parts read: no Firestore, storage, upload, consent or take-count name; only ccTestStart makes a test round, and its end returns before XP and the save`);
}

/* ════════════════════════════════════════════════════════════════════
   1cl. POWER CHORD SWITCH TAKES ARE MEASURED (2026-11-04) — teacher.js
   micEvalTakePw, what the console's "Evaluate all recordings" does with a
   saved Power Chord Switch take (coach.js ccRecMeta): per change, is there a
   strum where the SITE listened (its own window, replayed from the strums it
   logged: ccLoop's gridOffset and match), against its verdict; per round,
   its own count-in for the mic delay.
   RUN, not read. tools/mic-sim/fake-pw-take.mjs builds 26 takes (the what-if's two are described below) whose site
   verdicts come from ccLoop's rule run on the strums the site hears (not
   planted): loud and clipping; quiet; 50 and 250 ms mic delay (overtones on
   the beep pitch); cut by the 30 s cap with one window ending 100 ms past the
   end and a different lag each round; a one-round pair with a neighbour's
   guitar; every 2 beats and Stopped; no beeps (setting right, and setting
   wrong); 110-140 BPM every beat (the bpc cap binds) and 140 BPM every bar
   (the 220 ms floor binds), with strums 25 ms inside and outside the window's
   edges and one 3 ms from it; a site that hears nothing (judged on the
   beeps); the review's three cases (wrong setting both ways, late strums only
   on the changes); a pair whose strums drift to 300 ms late (the site's
   gridOffset grows far: N2/N7 of the second review), with site-heard noise
   between the raw and the shifted window edge; a strum 0.2 beat past a
   window's edge (the off-window reach); and one saved verdict flipped (the
   replay must count it); and the count-in (2026-11-09): a pair at 30 BPM
   (2 clicks: beeps 1 and 2 give the lag), a song switch at 50 / 55 / 60 (2, 2,
   4 clicks, every round its lag) and the same deaf (every round on its own
   beeps), a muted pair at 40 (no beeps: the setting alone), a pair in a room
   humming at 660 Hz (beep 1 drowned: beep 2, at 990 Hz, heard alone, no lag),
   an E5 and a B5 at the beep pitches 100 ms out of line (heard, no lag), a pair
   in a loud room (each beep heard only at its own pitch: 660, then 990 Hz), and a
   pair at 30 saved before countInBeats (4 clicks: the evaluator must read 4);
   then the song switch with its countInBeats cut short, with a string entry,
   with a 3 and as a string (those rounds guessed from the tempo, no lag, the
   others unchanged). Each goes through micEvalRow, lifted out of teacher.js
   with what it calls, and:
     · every change's category (agree / detector-missed / false-hit /
       off-window / silent-miss, or dropped past the audio's end) and every
       site verdict count must be the truth's; the row's counts must be the
       per-change ones; the replayed gridOffset of every change is the site's
       (± 2 ms; the drift take puts it past 100 ms); replaying the site's rule gives its saved verdicts
       except where the truth flipped one (replayMismatch, and the sentence
       saying so in the console and the terminal);
     · every round: tempo, changes judged and dropped, where its windows were
       put (site / beeps / setting); its count-in clicks and how many of the
       beeps measured (1-2, or 2-4) were heard, and beep 2 alone (the take's
       countInBeats is what was planted; none on the legacy take); beeps found at the planted lag ± 10 ms,
       ideal and skew ± 10 ms (none, and no skew, where they cannot be
       measured); the take's ideal and skew the same way; onsets off the
       student's grid counted exactly;
     · totals pinned (PW_EVAL_PIN): a fixture or a category that goes missing
       fails here.
   Then the console summary (teacherMicEvalHtml) is rendered on all of them,
   on three alone (1-vs-many wording: was/were, strum is/strums are) and next
   to a Coach row whose note counts must not take in the changes, and every
   round's hover (its "should be" and how its windows were placed) is read;
   micEvalText's per-round table is parsed column by column and its legend
   read; teacherMicEvaluate itself is RUN on two takes with a stubbed page;
   tools/mic-sim/eval-takes.mjs is run on one take written to a temp folder
   and must list exactly its changes that do not agree; four crafted takes (a
   change at t = 1e300, a round at 1e9 BPM, a pair and a round of three retimed while playing — student-written, the rules do
   not check them) run in a child process with 128 MB and must finish fast and
   say what was left out; and the limits micEvalTakePw keeps (tempo, rounds,
   beats per chord) must equal coach.js's.
   THE STRUM WHAT-IF (2026-11-04; teacher.js micEvalStrumRule / Frames / Hits,
   micEvalTakePw `whatIf`, the table under Evaluate-all, "Download results"):
   the site's own strum rule replayed over the audio at its ratios and stricter
   ones. Two more takes, with answers MEASURED on the audio (fake-pw-take.mjs
   PW_WHATIF): room noise and no strums (low bursts 1.6 / 2.0 / 2.38 / 3.0 x
   the room, all graded by the site: 11 false hits; the stricter ratios must
   remove 3 / 5 / 8 of them) and soft real strums over a loud room (15 agree
   changes; the stricter ratios must lose 0 / 5 / 10). Every candidate's counts
   (false hits, removed, agree, lost, reproduced) must be the truth's; the
   rule's numbers come from coach.js (CHK_*, COACH_LVL_*, ccLoop's own condition
   is compiled and run, coachSmooth is run as it is), the candidate list starts
   at coach.js's own ratios; on every take the what-if's false hits and agree
   changes equal the row's; the summary the console table, the terminal and the
   download share is summed again independently; the table and the terminal
   text are parsed; the download carries it and no names. A copy of coach.js
   whose strum rule has changed shape makes the what-if null, which fails here.
   micEvalTake's dropped notes (a note whose window runs past the end of the
   audio is not judged, as for a change) are run on a Coach and a Note Runner
   take cut short.
   micEvalTake (Coach / Note Runner) is otherwise not run here: its rows were proved
   byte-identical by a differential when micEvalSignal was split out of it.
   ════════════════════════════════════════════════════════════════════ */
/* Re-pinned 2026-11-09 for the count-in takes (pw-slow-*), and again after that day's review (R1-2, R1-3, R1-5): a 2-click round's beeps 1 AND 2 give
   the lag (6 such rounds measured: shortLagRounds, one in a loud room where only the right pitch for each beep passes); a muted one goes on the setting alone; a 660 Hz hum drowns beep 1, beep 2 is heard alone and gives
   none (oneBeepRounds); an E5 and a B5 at the beep pitches 100 ms out of line give none; a 2 / 2 / 4 song switch heard and deaf; a legacy take (4 clicks,
   no countInBeats) at 30 BPM; 7 rounds of a take whose countInBeats entry is missing or odd, guessed from the tempo with no lag (guessedRounds); one
   more off-grid onset (a pluck before round 2 of the slow song switch).
   Re-pinned 2026-11-13 for pw-nearest (one take, one round, 9 changes: a take saved since the nearest-strum change, changePick 'nearest', where a
   neighbour's wrong chord 850 ms early pulls the grid before the student's on-time strum; the console must replay the match nearest-first, or
   four of its gridOffsets miss by about 60 ms).
   Re-pinned 2026-11-14 for pw-span (one take, one round, 9 changes: a take saved since the whole-span rule, changePick 'span': a right chord
   1200 ms late, outside half a beat but inside its span, must agree, not be a false hit; 7 more agree (8 of its 9), 3 off-grid onsets; review R1-4: the take
   is Stopped 1.3 s into its last change's span, so that span runs past the audio and the change is dropped, where half a beat would not be). */
const PW_EVAL_PIN = { nearestTakes: 1, spanTakes: 1, ownRules: 7, toneRuleRows: 7, takes: 30, rounds: 53, changes: 421, judged: 397, dropped: 24, agree: 267, 'detector-missed': 58, 'false-hit': 25, 'off-window': 15, 'silent-miss': 32,
  mismatch: 1, gridOffsets: 397, farGridOffsets: 57, clickRounds: 42, noClickRounds: 11, siteCentred: 45, beepCentred: 6, extra: 41, htmlChecks: 6, hovers: 53, textRounds: 53, evaluateRun: 2, evalTakesLines: 4, crafted: 4, uncappedTakes: 1,
  whatIfTakes: 30, whatIfCandidates: 120, whatIfTruth: 8, whatIfRows: 67, dropNotes: 2, pitchTakes: 8, pitchNone: 22, pitchRight: 86, pitchTimingOnly: 55, pitchRows: 26, ratioRows: 17, legacyCountIn: 1, shortRounds: 11, oneBeepRounds: 1, shortLagRounds: 8, guessedRounds: 7 };
async function checkPwTakeEvaluator() {
  head('1cl. Power Chord Switch takes: the evaluator is run on takes whose site verdicts come from ccLoop\'s own rule');
  let bad = 0;
  const fail = m => { err('1cl: ' + m); TALLY.problems++; bad++; };
  let fx, extract;
  try {
    fx = await import(pathToFileURL(join(ROOT, 'tools', 'mic-sim', 'fake-pw-take.mjs')).href);
    ({ extract } = await import(pathToFileURL(join(ROOT, 'tools', 'mic-sim', 'extract.mjs')).href));
  } catch (e) { fail(`could not load tools/mic-sim/fake-pw-take.mjs or extract.mjs (${e.message})`); return; }
  const tSrc = siteSource('teacher.js', ROOT), aSrc = siteSource('app.js', ROOT), cSrc = siteSource('coach.js', ROOT);
  const constOf = n => { const m = cSrc.match(new RegExp('^const ' + n + '\\s*=\\s*([^;]+);', 'm')); if (!m) throw new Error('no ' + n + ' in coach.js'); return `const ${n} = ${m[1].trim()};`; };
  // a number from a (possibly several-per-line) `const A = 1, B = 2;` of coach.js
  const numOf = n => { const m = cSrc.match(new RegExp('^const [^\\n]*?\\b' + n + '\\s*=\\s*([\\d.]+)', 'm')); if (!m) throw new Error('no ' + n + ' in coach.js'); return Number(m[1]); };
  const STRUM_NUMS = { FLOOR: 'CHK_ONSET_FLOOR', RATIO: 'CHK_ONSET_RATIO', HF_FLOOR: 'CHK_HF_FLOOR', HF_RATIO: 'CHK_HF_RATIO', REFRACT: 'COACH_ONSET_REFRACT', WIN: 'COACH_LVL_WIN', HOP: 'COACH_LVL_HOP', CATCHUP: 'COACH_CATCHUP_MAX_MS' };
  const strumDeps = (src = cSrc) => ({ consts: Object.fromEntries(Object.entries(STRUM_NUMS).map(([k, n]) => [k, numOf(n)])),
    ccLoopSrc: extract(src, 'ccLoop'), readFrameSrc: extract(src, 'coachReadFrame'), smoothSrc: extract(src, 'coachSmooth') });
  const lift = names => names.map(n => (tSrc.includes('async function ' + n + '(') ? 'async ' : '') + extract(tSrc, n)).join('\n');
  const EVAL_FNS = ['micEvalSignal', 'micEvalTake', 'micEvalTakePw', 'micEvalStrumRule', 'micEvalStrumFrames', 'micEvalStrumHits', 'micEvalMicName', 'micEvalDevice', 'micEvalRow'];
  let core;
  try {
    const esc = ['escAttr', 'escHtml'].map(n => { const m = aSrc.match(new RegExp('^const ' + n + ' = .*;$', 'm')); if (!m) throw new Error('no ' + n + ' in app.js'); return m[0]; }).join('\n');
    const consts = ['COACH_PITCH_GATE', 'COACH_MIC_GAIN', 'COACH_ATTACK_SKIP', 'COACH_EVENT_TAIL', 'COACH_ONSET_REFRACT', 'COACH_MATCH_FRAC', 'COACH_MATCH_MIN_MS', 'COACH_VOTE_TOL'].map(constOf).join('\n') + '\n' +
      ['CHK_ONSET_FLOOR', 'CHK_ONSET_RATIO', 'CHK_HF_FLOOR', 'CHK_HF_RATIO', 'COACH_LVL_WIN', 'COACH_LVL_HOP', 'COACH_CATCHUP_MAX_MS'].map(n => `const ${n} = ${numOf(n)};`).join('\n') +
      // teacherMicEvaluate reads String(ccLoop / coachReadFrame / coachSmooth): the real coach.js functions, never called here
      '\n' + ['ccLoop', 'coachReadFrame', 'coachSmooth'].map(n => extract(cSrc, n)).join('\n');
    const fns = lift(EVAL_FNS.concat(['micEvalWhatIfSummary', 'micEvalWhatIfText', 'micEvalPitchSummary', 'micEvalPitchText', 'micEvalText', 'micEvalBeepsText', 'micEvalNoDelayText', 'teacherMicEvalHtml', 'teacherMicWhatIfHtml', 'teacherMicPitchHtml', 'teacherMicOffText', 'teacherMicLabel', 'teacherMicWho', 'teacherMicEvaluate']));
    /* teacherMicEvaluate's page: ctx gives the takes, their audio and the result box. */
    core = new Function('ctx', `${esc}\n${consts}\nconst coachDetectPitch = () => -1;\n` +
      'let teacherMicEvalRows = [], teacherMicEvalNames = [], teacherView = "mic", teacherMicTakes = ctx.takes || [], allStudentsRaw = ctx.roster || [];\n' +
      'const document = ctx.document, ensureCoachJs = async () => {}, teacherMicChunks = ctx.chunks, micTakeDate = () => null, setTimeout = f => f();\n' +
      `${fns}\nreturn { micEvalRow, micEvalText, micEvalWhatIfSummary, micEvalPitchSummary, rows: () => teacherMicEvalRows, evaluate: teacherMicEvaluate, html: (rows, names) => { teacherMicEvalRows = rows; teacherMicEvalNames = names; return teacherMicEvalHtml(); } };`);
    core({});
  } catch (e) { fail(`could not lift the evaluator out of teacher.js (${e.message})`); return; }
  const ev = core({});
  const deps = new Function(constOf('COACH_PITCH_GATE') + constOf('COACH_MIC_GAIN') + 'return { GATE: COACH_PITCH_GATE, GAIN: COACH_MIC_GAIN, detectPitch: () => -1 };')();
  deps.strum = strumDeps();
  const CATS = ['agree', 'detector-missed', 'false-hit', 'off-window', 'silent-miss'];
  const KEY = { agree: 'agree', 'detector-missed': 'detectorMissed', 'false-hit': 'falseHit', 'off-window': 'offWindow', 'silent-miss': 'silentMiss' };
  const tot = Object.fromEntries(Object.keys(PW_EVAL_PIN).map(k => [k, 0]));
  const rows = [], names = [], takes = [];
  const near = (a, b) => a != null && b != null && Math.abs(a - b) <= 10;
  const medHi = a => { const b = a.slice().sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };

  // 1. every take against its truth
  for (const f of fx.PW_FIXTURES) {
    let take, row;
    try { take = fx.makePwTake(f); row = ev.micEvalRow('T' + String(rows.length + 1).padStart(2, '0'), take.meta, take.pcm, deps); }
    catch (e) { fail(`${f.name}: ${e.message}`); continue; }
    tot.takes++; rows.push(row); names.push(f.name); takes.push(take);
    // A take saved by the 2026-11-07 coach.js carries gridStepCapMs; only the older-take fixture ("uncapped") does not. If that flag is lost the fixture stops testing the old-take path.
    if (('gridStepCapMs' in take.meta) === !!f.uncapped) fail(`${f.name}: ${f.uncapped ? 'an older (uncapped) take carries gridStepCapMs' : 'the take does not carry gridStepCapMs'}`);
    if (f.uncapped) tot.uncappedTakes++;
    // A take saved by the 2026-11-09 coach.js lists each round's count-in clicks (countInBeats), the ones planted; only the legacy fixture does not (4 every round)
    if (('countInBeats' in take.meta) === !!f.legacyCountIn) fail(`${f.name}: ${f.legacyCountIn ? 'a take saved before 2026-11-09 carries countInBeats' : 'the take does not carry countInBeats'}`);
    else if (!f.legacyCountIn && JSON.stringify(take.meta.countInBeats.slice(0, take.truth.rounds.length)) !== JSON.stringify(take.truth.rounds.map(t => t.beeps))) fail(`${f.name}: the take says countInBeats ${JSON.stringify(take.meta.countInBeats)}, ${JSON.stringify(take.truth.rounds.map(t => t.beeps))} were planted`);
    if (f.legacyCountIn) tot.legacyCountIn++;
    // A take saved since 2026-11-13 says which strum decided each change (changePick 'nearest'; coach-chords.js ccRecMeta); only the nearest fixture does, and the
    // evaluator must replay its matching that way (its gridOffsets below differ by up to 60 ms from a first-strum replay)
    if ((take.meta.changePick === 'nearest') !== !!f.nearest) fail(`${f.name}: ${f.nearest ? 'a take graded by the nearest strum does not say changePick "nearest"' : 'a first-strum take says changePick ' + JSON.stringify(take.meta.changePick)}`);
    if (f.nearest) tot.nearestTakes++;
    // A take saved since 2026-11-14 says changePick 'span' (coach-chords.js ccSpanRule): the evaluator must judge each change by its whole span and say so
    if ((take.meta.changePick === 'span') !== !!f.span) fail(`${f.name}: ${f.span ? 'a take graded by the whole span does not say changePick "span"' : 'a take not graded by the span says changePick ' + JSON.stringify(take.meta.changePick)}`);
    if (row.changePick !== (f.span ? 'span' : f.nearest ? 'nearest' : 'first')) fail(`${f.name}: the evaluator says it judged by "${row.changePick}", the take was graded by "${f.span ? 'span' : f.nearest ? 'nearest' : 'first'}"`);
    if (f.span) tot.spanTakes++;
    if (row.kind !== 'pw' || row.game !== 'Switch ' + take.meta.progression) { fail(`${f.name}: micEvalRow did not measure it as a Power Chord Switch take (kind ${row.kind}, game "${row.game}")`); continue; }
    const got = new Map(row.perNote.map(n => [n.i, n.why && n.why.cat]));
    for (const c of take.truth.changes) {
      tot.changes++;
      const g = got.has(c.i) ? got.get(c.i) : 'dropped';
      if (g === 'dropped') tot.dropped++; else if (CATS.includes(g)) tot[g]++;
      if (g !== c.cat) fail(`${f.name}: change ${c.i} (round ${c.stage + 1}${c.kind ? ', ' + c.kind + ', site ' + c.verdict : ''}) came out "${g}", truth "${c.cat}"`);
      // the site's gridOffset for this change, replayed from its events (ccLoop: a quarter of the way to each strum's beat, the matched strum's own)
      const pn = row.perNote.find(n => n.i === c.i);
      if (pn && c.goff != null){ if (Math.abs(pn.gridOffsetMs - c.goff) <= 2){ tot.gridOffsets++; if (Math.abs(c.goff) > 100) tot.farGridOffsets++; } else fail(`${f.name}: change ${c.i}'s replayed gridOffset is ${pn.gridOffsetMs} ms, the site's was ${Math.round(c.goff * 10) / 10}`); }
    }
    tot.judged += row.notes.n;
    const judged = take.truth.changes.filter(c => c.cat !== 'dropped');
    if (row.notes.n !== judged.length || row.perNote.length !== judged.length || row.notes.dropped !== take.truth.changes.length - judged.length) fail(`${f.name}: ${row.notes.n} changes judged and ${row.notes.dropped} dropped, truth ${judged.length} and ${take.truth.changes.length - judged.length}`);
    for (const cat of CATS) if (row.notes[KEY[cat]] !== row.perNote.filter(n => n.why.cat === cat).length || (row.notes.why[cat] || 0) !== row.notes[KEY[cat]]) fail(`${f.name}: the row's ${KEY[cat]} (${row.notes[KEY[cat]]}) is not its per-change count`);
    const vs = { siteRight: 'ok', siteWrong: 'off', siteMiss: 'miss' };
    for (const [k, v] of Object.entries(vs)) { const want = judged.filter(c => c.verdict === v).length; if (row.notes[k] !== want) fail(`${f.name}: ${k} ${row.notes[k]}, the site's verdicts give ${want}`); }
    if (row.notes.replayMismatch !== take.truth.mismatch || row.notes.ignored !== 0) fail(`${f.name}: replaying ccLoop's rule disagrees with ${row.notes.replayMismatch} saved verdicts (truth ${take.truth.mismatch}), ${row.notes.ignored} changes ignored`);
    tot.mismatch += row.notes.replayMismatch;
    // the strum what-if: the shared ratios (older takes) first, then the stricter ones; counts agree with the row, and with the measured truth where there is one
    {
      const wi = row.whatIf, wc = fx.pwWhatIfCandidates(), st = deps.strum.consts;
      if (fx.PW_WHATIF.fullBase !== st.RATIO || fx.PW_WHATIF.hfBase !== st.HF_RATIO) fail(`${f.name}: fake-pw-take.mjs PW_WHATIF starts at ${fx.PW_WHATIF.fullBase} / ${fx.PW_WHATIF.hfBase}, coach.js's strum ratios are ${st.RATIO} / ${st.HF_RATIO}`);
      if (!wi || !Array.isArray(wi.candidates) || wi.candidates.length !== wc.length) fail(`${f.name}: the row has no strum what-if (null when coach.js's strum rule is not the shape micEvalStrumRule reads)`);
      else {
        tot.whatIfTakes++;
        wi.candidates.forEach((c, k) => {
          tot.whatIfCandidates++;
          if (c.ratio !== wc[k].ratio || c.hfRatio !== wc[k].hfRatio) fail(`${f.name}: what-if candidate ${k + 1} is ${c.ratio} / ${c.hfRatio}, want ${wc[k].ratio} / ${wc[k].hfRatio}`);
          if (c.judged !== row.notes.n || c.falseHits !== row.notes.falseHit || c.agree !== row.notes.agree || c.falseHitsRemoved > c.falseHits || c.realLost > c.agree || c.reproduced > c.judged || c.falseHitsRemoved < 0 || c.realLost < 0)
            fail(`${f.name}: what-if candidate ${c.ratio} says ${c.judged} judged / ${c.falseHits} false hits (${c.falseHitsRemoved} removed) / ${c.agree} agree (${c.realLost} lost); the row has ${row.notes.n} / ${row.notes.falseHit} / ${row.notes.agree}`);
          const tw = take.truth.whatIf && take.truth.whatIf.candidates[k];
          if (tw) {
            tot.whatIfTruth++;
            for (const key of ['judged', 'reproduced', 'falseHits', 'falseHitsRemoved', 'agree', 'realLost']) if (c[key] !== tw[key]) fail(`${f.name}: what-if at ${c.ratio} / ${c.hfRatio}: ${key} ${c[key]}, the audio's measured truth ${tw[key]}`);
            /* Strums heard in the rounds' play phase: every planted event once (a refractory of 140 ms), and at most 2 more per take: a slow rumble can
               rise again after the refractory and fire a second time (the site's rule does the same). Without the refractory it is dozens. */
            if (c.strums < tw.strums || c.strums > tw.strums + 2) fail(`${f.name}: what-if at ${c.ratio} / ${c.hfRatio} heard ${c.strums} strums; the audio has ${tw.strums} events that fire (at most 2 more are allowed)`);
          }
        });
        if (wi.candidates[0].ratio !== st.RATIO || wi.candidates[0].hfRatio !== st.HF_RATIO) fail(`${f.name}: the first what-if candidate is not the shared ratios (${st.RATIO} / ${st.HF_RATIO})`);
      }
    }
    // the pitch rule's column ("no readable pitch, no tick"): the row against the generator's own arithmetic from the planted reading counts;
    // a take that saved no readings (an older take) has none, and is never read as "no readings = timing alone"
    {
      const tp = take.truth.pitch, rp = row.pitch;
      if (tp == null) { if (rp !== null) fail(`${f.name}: a take with no saved readings has a pitch column ${JSON.stringify(rp)}`); else tot.pitchNone++; }
      else if (!rp) fail(`${f.name}: no pitch column on a take that saved its readings`);
      else {
        const diff = Object.keys(tp).filter(k => rp[k] !== tp[k]);
        if (diff.length || Object.keys(rp).length !== Object.keys(tp).length) fail(`${f.name}: pitch column ${JSON.stringify(rp)}, the planted readings give ${JSON.stringify(tp)}`);
        else if (rp.right !== rp.withPitch + rp.timingOnly + rp.unknown || rp.falseHitsRemoved + rp.realLost > rp.timingOnly || rp.falseHitsRemoved > rp.falseHits || rp.realLost > rp.agree) fail(`${f.name}: the pitch column does not add up (${JSON.stringify(rp)})`);
        else { tot.pitchTakes++; tot.pitchRight += rp.right; tot.pitchTimingOnly += rp.timingOnly; }
      }
    }
    if (row.room.extra !== take.truth.extra) { fail(`${f.name}: ${row.room.extra} onsets off the student's grid, truth ${take.truth.extra}`); } else tot.extra += row.room.extra;
    if (row.rounds.length !== take.truth.rounds.length) { fail(`${f.name}: ${row.rounds.length} rounds, truth ${take.truth.rounds.length}`); continue; }
    take.truth.rounds.forEach((t, k) => {
      const r = row.rounds[k];
      tot.rounds++;
      if (r.centre === 'site') tot.siteCentred++; else if (r.centre === 'beeps') tot.beepCentred++;
      // the count-in's clicks and how many of beeps 2..N were heard (a 2-click round: its one beep, which gives no lag)
      // beeps 1-2 of a 2-click count-in are measured, 2-4 of a 4-click one; oneBeep: beep 2 (990 Hz) heard alone, its beep 1 drowned by a 660 Hz hum
      const usedT = t.beeps === 2 ? 2 : t.beeps - 1;
      if (r.clickBeeps !== t.beeps || r.clickUsed !== usedT || r.clickHeard !== t.heard || r.clickOneBeep !== t.oneBeep || r.clickGuessed !== false) fail(`${f.name} round ${k + 1}: a ${r.clickBeeps}-click count-in with ${r.clickHeard} of ${r.clickUsed} beeps heard${r.clickOneBeep ? ' (beep 2 alone)' : ''}${r.clickGuessed ? ' (guessed)' : ''}; truth ${t.beeps} clicks, ${t.heard} of ${usedT}${t.oneBeep ? ' (beep 2 alone)' : ''}`);
      if (t.beeps === 2) tot.shortRounds++;
      if (t.beeps === 2 && t.clicks && r.clickFound) tot.shortLagRounds++;
      if (t.oneBeep && !r.clickFound) tot.oneBeepRounds++;
      if (r.stage !== t.stage || r.bpm !== t.bpm || r.n !== t.n || r.dropped !== t.dropped || r.centre !== t.centre) fail(`${f.name} round ${k + 1}: ${r.n} judged / ${r.dropped} dropped at ${r.bpm} BPM, windows by ${r.centre}; truth ${t.n} / ${t.dropped} at ${t.bpm}, by ${t.centre}`);
      if (t.clicks) {
        if (r.clickFound) tot.clickRounds++;
        const measurable = take.truth.mapKnown;
        if (!r.clickFound || !near(r.clickLagMs, t.lagMs) || (measurable ? !near(r.idealMs, t.idealMs) || !near(r.skewMs, t.skewMs) : r.idealMs != null || r.skewMs != null))
          fail(`${f.name} round ${k + 1}: beeps ${r.clickFound ? 'at ' + r.clickLagMs + ' ms, ideal ' + r.idealMs + ', skew ' + r.skewMs : 'not found'}; truth ${t.lagMs} ms, ideal ${measurable ? t.idealMs : 'unmeasurable'}, skew ${measurable ? t.skewMs : 'unmeasurable'}`);
      } else {
        if (!r.clickFound) tot.noClickRounds++;
        if (r.clickFound || r.idealMs != null || r.skewMs != null) fail(`${f.name} round ${k + 1}: found the beeps' lag (${r.clickLagMs} ms) where none can be measured (${t.beeps === 2 ? 'a 2-click count-in: one beep' : 'no beeps in the audio'})`);
      }
    });
    const tc = take.truth.rounds.filter(t => t.clicks);
    const wantLag = tc.length ? medHi(tc.map(t => t.lagMs)) : null, mapKnown = take.truth.mapKnown;
    const wantIdeal = wantLag != null && mapKnown ? wantLag + f.map : null, wantSkew = wantIdeal != null ? wantIdeal - f.lat : null;
    if (wantIdeal == null ? row.latency.idealMs != null || row.latency.skewMs != null : !near(row.latency.idealMs, wantIdeal) || !near(row.latency.skewMs, wantSkew))
      fail(`${f.name}: the take's mic delay should be ${wantIdeal == null ? 'unmeasured' : wantIdeal + ' ms (skew ' + wantSkew + ')'}, got ${row.latency.idealMs} (skew ${row.latency.skewMs})`);
  }
  // The older-take fixture must really be graded on another grid than its capped twin (same take otherwise): else it cannot tell a console that ignores the saved cap from one that follows it
  { const a = takes[names.indexOf('pw-drift')], b = takes[names.indexOf('pw-drift-old')];
    const moved = a && b ? a.truth.changes.filter((c, k) => b.truth.changes[k] && c.goff != null && Math.abs(c.goff - b.truth.changes[k].goff) > 2).length : 0;
    if (moved < 3) fail(`pw-drift-old: only ${moved} change(s) have a site gridOffset more than 2 ms from pw-drift's; the capped and uncapped grids must differ in at least 3`); }
  if (!rows.length) { fail('no take was measured'); return; }
  const byName = nm => rows[names.indexOf(nm)];

  // 1b. a take that HAS countInBeats but whose entry for a round is missing or odd (the browser wrote it; nothing checks it): that round's clicks are
  // guessed from its tempo and it gives no lag (2026-11-09 review R1-2: the field cut to [2] made round 2 of a 2 / 2 / 4 take "lag 120" from a pluck).
  // The other rounds are measured exactly as without the edit. A take with no field at all is the legacy case (4 every round), proved above.
  {
    const li = names.indexOf('pw-slow-ladder'), base = takes[li], baseRow = rows[li];
    for (const [what, field, guessed] of [['cut to [2]', [2], [1, 2]], ['a string entry', ['2', 2, 4], [0]], ['a 3', [2, 3, 4], [1]], ['a string field', '2,2,4', [0, 1, 2]]]) {
      const r = ev.micEvalRow('G01', Object.assign({}, base.meta, { countInBeats: field }), base.pcm, deps);
      const h = ev.html([r], ['x']);   // the per-round hover is the delay cell's title attribute
      r.rounds.forEach((g, k) => {
        const want = guessed.includes(k), b0 = baseRow.rounds[k];
        if (want) {
          tot.guessedRounds++;
          if (!g.clickGuessed || g.clickFound || g.clickLagMs != null || g.idealMs != null || g.clickBeeps !== (g.bpm < 60 ? 2 : 4) || !h.includes(`Round ${k + 1}, ${g.clickBeeps} clicks guessed from the tempo`))
            fail(`pw-slow-ladder with countInBeats ${what}: round ${k + 1} is ${g.clickGuessed ? 'guessed' : 'not guessed'}, ${g.clickBeeps} clicks, lag ${g.clickLagMs} (want guessed from its ${g.bpm} BPM, no lag, said in the hover)`);
        } else if (g.clickGuessed || g.clickBeeps !== b0.clickBeeps || g.clickLagMs !== b0.clickLagMs || g.clickHeard !== b0.clickHeard) fail(`pw-slow-ladder with countInBeats ${what}: round ${k + 1} changed (${g.clickBeeps} clicks, lag ${g.clickLagMs}; untouched ${b0.clickBeeps}, ${b0.clickLagMs})`);
      });
    }
  }

  // 2. the console summary: all of them, three alone, and next to a Coach row
  const sum = (rs, k) => rs.reduce((a, r) => a + r.notes[k], 0);
  const flat = h => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const pwLine = rs => {
    const n = sum(rs, 'n'), ag = sum(rs, 'agree'), dm = sum(rs, 'detectorMissed'), fh = sum(rs, 'falseHit'), ow = sum(rs, 'offWindow'), sm = sum(rs, 'silentMiss'), dr = sum(rs, 'dropped');
    return [`Power Chord Switch: ${n} chord ${n === 1 ? 'change' : 'changes'} in ${rs.length} ${rs.length === 1 ? 'recording' : 'recordings'}${dr ? ` (${dr} more came after the recording stopped, at 30 seconds or at Stop, and ${dr === 1 ? 'was' : 'were'} not checked)` : ''}.`,
      `agree on ${ag + sm} of ${n} (${ag} strummed where the site listened, ${sm} not played)`,
      `${ow} ${ow === 1 ? 'was' : 'were'} strummed just outside the site's window`,
      `${dm} ${dm === 1 ? 'strum is' : 'strums are'} where the site listened, but the site heard no strum there`,
      `On ${fh} ${fh === 1 ? 'change' : 'changes'} the site heard a strum that is not in the recording`]
      .concat(sum(rs, 'replayMismatch') ? [`On ${sum(rs, 'replayMismatch')} ${sum(rs, 'replayMismatch') === 1 ? 'change' : 'changes'} the site's own rule, run again on the strums it heard, does not give the verdict it saved.`] : []);
  };
  const coachRow = { take: 'C1', period: '3', game: 'Coach melody', device: { os: 'Windows', chromebook: false, micLabel: 'Mic' }, frame: {},
    level: { loudDb: -20, floorDb: -60, clipPct: 0 }, latency: { settingMs: 50, clickFound: false },
    notes: { n: 16, siteRight: 13, replayPresent: 14, detectorMissed: 1, silentMiss: 1, why: { counted: 13, wrong: 1, 'no-onset': 2 }, offPitch: {}, lowH1H2Db: null, secondLook: 0 } };
  const PLACED = { site: "the site's own beat", beeps: 'the beeps', setting: 'the delay setting alone' };
  // The Evaluate-all row's name (W18, review of 3792deb): the console's own name for a take, made up with a quote and markup, comes out
  // escaped in the cell's title (escAttr) and in its text (escHtml); a raw name breaks the attribute and this match
  {
    const nm = 'Test "0" <b>', h = ev.html([rows[0]], [nm]);
    const m = /<tr><td class="nc" title="([^"]*)">([^<]*)<\/td>/.exec(h);
    if (!m || m[1] !== 'Test &quot;0&quot; &lt;b&gt;' || m[2] !== rows[0].take + ' · Test "0" &lt;b&gt;') fail(`the Evaluate-all row for a take named ${JSON.stringify(nm)} is ${JSON.stringify((h.match(/<tr><td class="nc"[^]*?<\/td>/) || [''])[0])}; want title="Test &quot;0&quot; &lt;b&gt;" and the text escaped (escAttr / escHtml)`);
  }
  // two takes below 60 BPM in every round (2-click count-ins): the mic-delay line says why they could not measure it
  const slowOnly = ['pw-slow-hum'];
  const renders = [['all', rows, names, []]].concat(['pw-pair', 'pw-fast-bar', 'pw-every2-stop'].map(nm => [nm + ' alone', [byName(nm)], [nm], []]),
    [['the 2-click takes alone', slowOnly.map(byName), slowOnly, ['Mic delay: no recording could measure it', 'or in a Power Chord Switch recording below 60 BPM only the second of the 2 count-in beeps was heard, and one beep is too few to measure the delay']]],
    [['next to a Coach row', [coachRow].concat(rows), ['coach'].concat(names), ['The site counted 13 of 16 notes right', 'for 14 of 16', 'Why 2 notes were not counted']]]);
  for (const [what, rs, nm, extra] of renders) {
    const h = ev.html(rs, nm), text = flat(h), pw = rs.filter(r => r.kind === 'pw');
    tot.htmlChecks++;
    for (const want of pwLine(pw).concat(extra)) if (!text.includes(want)) fail(`the console summary (${what}) does not say "${want}"`);
    if (!sum(pw, 'replayMismatch') && /does not give the verdict it saved/.test(text)) fail(`the console summary (${what}) says the replayed rule disagrees with the saved verdicts`);
    if (rs.length === pw.length && /notes right|notes were not counted/.test(text)) fail(`the console summary (${what}) counts chord changes as notes`);
    const trs = (h.match(/<tr><td class="nc"/g) || []).length;
    const heardNot = (h.match(/ heard, not there/g) || []).length, wantHeardNot = pw.filter(r => r.notes.falseHit).length;
    const offBeat = (h.match(/ off the beat</g) || []).length, wantOffBeat = pw.filter(r => r.notes.offWindow).length;
    if (trs !== rs.length || heardNot !== wantHeardNot || offBeat !== wantOffBeat) fail(`the console table (${what}) has ${trs} rows (want ${rs.length}), ${heardNot} "heard, not there" (want ${wantHeardNot}), ${offBeat} "off the beat" (want ${wantOffBeat})`);
    // a take graded by the whole-span rule says so in its row and in the lines above the table (and no other take does)
    { const spanRows = pw.filter(r => r.changePick === 'span'), marked = (h.match(/ · whole span<\/td>/g) || []).length;
      if (marked !== spanRows.length || (spanRows.length > 0) !== / graded by the whole-span rule /.test(h)) fail(`the console table (${what}) marks ${marked} rows "whole span" (want ${spanRows.length}), or its lines ${spanRows.length ? 'do not say' : 'say'} the whole-span rule judged them`); }
    if (what !== 'all') continue;
    // every round's hover: its own "should be" (not the lag) and how its windows were placed
    pw.forEach(r => {
      const shown = !r.latency.clickFound ? '?' : r.latency.idealMs == null ? '—' : String(r.latency.idealMs);
      // the take's own table row: two takes can share a delay cell ("100 → —")
      const own = h.split('<tr>').find(x => x.includes('>' + r.take + ' · ')) || '';
      const cell = (own.match(new RegExp(`<td title="([^"]*)">${r.latency.settingMs} → ${shown === '?' ? '\\?' : shown}</td>`)) || [])[1];
      if (!cell) { fail(`the console table lacks ${r.take}'s delay cell "${r.latency.settingMs} → ${shown}" with a per-round hover`); return; }
      const title = flat(cell);
      const tr = takes[rows.indexOf(r)].truth.rounds;
      r.rounds.forEach((g, k) => {
        const t = tr[k], usedT = t.beeps === 2 ? 2 : t.beeps - 1, beeps = `${t.beeps} clicks (beeps ${t.beeps === 2 ? '1-2' : '2-' + t.beeps} heard: ${t.heard} of ${usedT})`;
        const want = `Round ${g.stage + 1}, ${beeps}: ` + (g.idealMs != null ? `should be ${g.idealMs} ms` : g.clickFound ? 'beeps found, delay not measured'
          : t.oneBeep ? 'beep 1 not heard: one beep is too few to measure the delay' : t.heard && t.heard === usedT ? 'the beeps do not line up in time, delay not measured'
          : 'no beeps found (speaker muted, headphones, or strums over the count-in)') + `; windows placed by ${PLACED[g.centre]}`;
        if (title.includes(want)) tot.hovers++; else fail(`${r.take}'s delay hover does not say "${want}" ("${title}")`);
      });
    });
  }

  // 2b. the what-if summary the table, the terminal and the download share: summed again here, no names
  {
    const ws = ev.micEvalWhatIfSummary(rows), pwRows = rows.filter(r => r.kind === 'pw'), nC = pwRows[0].whatIf.candidates.length;
    if (!ws || ws.takes.length !== pwRows.length || ws.candidates.length !== nC) fail(`micEvalWhatIfSummary has ${ws ? ws.takes.length : 'no'} takes of ${pwRows.length}`);
    else {
      for (let k = 0; k < nC; k++) {
        const want = { falseHitsRemoved: 0, realLost: 0, reproduced: 0 };
        pwRows.forEach(r => { for (const key of Object.keys(want)) want[key] += r.whatIf.candidates[k][key]; });
        const got = ws.totals.perCandidate[k];
        if (Object.keys(want).some(key => got[key] !== want[key])) fail(`the what-if totals at candidate ${k + 1} are ${JSON.stringify(got)}, summed again ${JSON.stringify(want)}`); else tot.whatIfRows++;
      }
      if (ws.totals.falseHits !== sum(pwRows, 'falseHit') || ws.totals.agree !== sum(pwRows, 'agree') || ws.totals.judged !== sum(pwRows, 'n')) fail(`the what-if totals (${ws.totals.falseHits} false hits, ${ws.totals.agree} agree, ${ws.totals.judged} judged) are not the rows' (${sum(pwRows, 'falseHit')}, ${sum(pwRows, 'agree')}, ${sum(pwRows, 'n')})`); else tot.whatIfRows++;
      if (/Fake Student|"fake"|uid|name/i.test(JSON.stringify(ws).replace(/"take":"T\d\d"|"game":"[^"]*"/g, ''))) fail('the what-if summary (it goes in the download) carries a name or a uid');
      // the console table: one row per take, then the totals row; every cell is "−removed · lost N"
      const html = ev.html(rows, names).split('Pitch-rule what-if')[0], cells = [...html.matchAll(new RegExp('<tr><td class="nc wf">(T\\d\\d|<b>All \\d+</b>)</td><td>(?:<b>)?(\\d+)(?:</b>)?</td><td>(?:<b>)?(\\d+)(?:</b>)?</td>((?:<td>(?:<b>)?−\\d+ · lost \\d+(?:</b>)?</td>){' + nC + '})</tr>', 'g'))];
      if (cells.length !== pwRows.length + 1) fail(`the what-if table has ${cells.length} rows, want ${pwRows.length + 1} (one per take and the totals)`);
      cells.forEach(m => {
        const t = m[1].startsWith('<b>') ? null : ws.takes.find(x => x.take === m[1]), per = t ? t.perCandidate : ws.totals.perCandidate;
        const want = per.map(c => `−${c.falseHitsRemoved} · lost ${c.realLost}`), got = [...m[4].matchAll(/−\d+ · lost \d+/g)].map(x => x[0]);
        if (+m[2] !== (t ? t.falseHits : ws.totals.falseHits) || +m[3] !== (t ? t.agree : ws.totals.agree) || want.join('|') !== got.join('|')) fail(`the what-if table row ${m[1]} reads ${m[2]} / ${m[3]} / ${got.join(' ')}; the summary has ${want.join(' ')}`); else tot.whatIfRows++;
      });
      // the terminal text: the same numbers
      const tline = (ev.micEvalText(rows).split('Strum what-if')[1] || '').split('Pitch-rule what-if')[0];
      const trows = tline.split('\n').filter(l => /^(T\d\d|all) /.test(l));
      if (trows.length !== pwRows.length + 1) fail(`the terminal what-if has ${trows.length} lines, want ${pwRows.length + 1}`);
      trows.forEach(l => {
        const c = l.trim().split(/\s+/), lab = c[0], t = lab === 'all' ? null : ws.takes.find(x => x.take === lab), per = t ? t.perCandidate : ws.totals.perCandidate;
        const got = [...l.matchAll(/-(\d+) \/ lost (\d+)/g)].map(x => `${x[1]}/${x[2]}`), want = per.map(x => `${x.falseHitsRemoved}/${x.realLost}`);
        if (got.join(' ') !== want.join(' ') || +c[1] !== (t ? t.falseHits : ws.totals.falseHits) || +c[2] !== (t ? t.agree : ws.totals.agree)) fail(`the terminal what-if line "${l.trim()}" does not match the summary (${want.join(' ')})`); else tot.whatIfRows++;
      });
      if (!/shared ratios \(first column\)/.test(ev.micEvalText(rows)) || !/first column is the shared ratios these takes were graded with/.test(ev.micEvalText(rows))) fail("the terminal what-if lost its note saying the first column is the shared ratios the takes were graded with");
    }
    // "Download results" carries it (and the rows, which have no names)
    // 2026-11-13: the results text moved to teacherMicEvalJson(); "Download results" and the zip of "Download everything" must both save that same text.
    if (!/function teacherMicEvalDownload\(\)\{[^}]*teacherMicEvalJson\(\)/.test(tSrc)) fail('teacherMicEvalDownload does not save teacherMicEvalJson()');
    if (!/async function teacherMicDownloadEverything\(\)\{[\s\S]*?mic-eval-\$\{day\}\.json[^\n]*teacherMicEvalJson\(\)/.test(tSrc)) fail('teacherMicDownloadEverything does not put teacherMicEvalJson() in its zip');
    if (!/function teacherMicEvalJson\(\)\{[\s\S]*?strumWhatIf: micEvalWhatIfSummary\(teacherMicEvalRows\)[\s\S]*?rows: teacherMicEvalRows/.test(tSrc)) fail('teacherMicEvalDownload does not put the what-if summary in the file');
    if (!/function teacherMicEvalJson\(\)\{[\s\S]*?pitchRule: micEvalPitchSummary\(teacherMicEvalRows\)[\s\S]*?rows: teacherMicEvalRows/.test(tSrc)) fail('teacherMicEvalDownload does not put the pitch-rule summary in the file');
    if (!/pitchRule: core\.micEvalPitchSummary\(rows\)/.test(readFileSync(join(ROOT, 'tools', 'mic-sim', 'eval-takes.mjs'), 'utf8'))) fail('eval-takes.mjs --json does not put the pitch-rule summary in the file');
    // the strum what-if summary is null once every take is graded with other ratios, so the count of takes it left out travels beside it
    if (!/function teacherMicEvalJson\(\)\{[\s\S]*?strumWhatIfSkipped: teacherMicEvalRows\.filter\(r => r\.kind === 'pw' && r\.whatIfSkipped\)\.length[\s\S]*?rows: teacherMicEvalRows/.test(tSrc)) fail('teacherMicEvalDownload does not carry how many takes the strum what-if left out');
    if (!/strumWhatIfSkipped: rows\.filter\(r => r\.kind === 'pw' && r\.whatIfSkipped\)\.length/.test(readFileSync(join(ROOT, 'tools', 'mic-sim', 'eval-takes.mjs'), 'utf8'))) fail('eval-takes.mjs --json does not carry how many takes the strum what-if left out');

    // 2c. the pitch rule, summed: the takes that saved readings, the older ones counted as left out, the same numbers in the console table, the terminal and the file
    const ps = ev.micEvalPitchSummary(rows), withP = pwRows.filter(r => r.pitch), F = ['right', 'withPitch', 'timingOnly', 'unknown', 'falseHits', 'agree', 'falseHitsRemoved', 'realLost'];
    if (!ps || ps.takes.length !== withP.length || ps.without !== pwRows.length - withP.length) fail(`micEvalPitchSummary has ${ps ? ps.takes.length : 'no'} takes and ${ps && ps.without} left out; want ${withP.length} and ${pwRows.length - withP.length}`);
    else {
      F.forEach(k => { const want = withP.reduce((a, r) => a + r.pitch[k], 0); if (ps.totals[k] !== want) fail(`the pitch-rule total ${k} is ${ps.totals[k]}, summed again ${want}`); else tot.pitchRows++; });
      if (/Fake Student|"fake"|uid|name/i.test(JSON.stringify(ps).replace(/"take":"T\d\d"|"game":"[^"]*"/g, ''))) fail('the pitch-rule summary (it goes in the download) carries a name or a uid');
      // the console table: one row per take that saved readings, then the totals; seven cells, the last "−removed · lost N"
      const pHtml = ev.html(rows, names).split('Pitch-rule what-if')[1] || '';
      const pCells = [...pHtml.matchAll(/<tr><td class="nc wf">(T\d\d|<b>All \d+<\/b>)<\/td>((?:<td>(?:<b>)?\d+(?:<\/b>)?<\/td>){5})<td>(?:<b>)?−(\d+) · lost (\d+)(?:<\/b>)?<\/td><\/tr>/g)];
      if (pCells.length !== withP.length + 1) fail(`the pitch-rule table has ${pCells.length} rows, want ${withP.length + 1} (one per take that saved readings, and the totals)`);
      pCells.forEach(m => {
        const t = m[1].startsWith('<b>') ? ps.totals : ps.takes.find(x => x.take === m[1]);
        const nums = [...m[2].matchAll(/(\d+)/g)].map(x => +x[1]).join(' '), want = [t.right, t.withPitch, t.timingOnly, t.falseHits, t.agree].join(' ');
        if (!t || nums !== want || +m[3] !== t.falseHitsRemoved || +m[4] !== t.realLost) fail(`the pitch-rule table row ${m[1]} reads ${nums} / −${m[3]} · lost ${m[4]}; the summary has ${want} / −${t && t.falseHitsRemoved} · lost ${t && t.realLost}`); else tot.pitchRows++;
      });
      if (!new RegExp(`${ps.without} Power Chord Switch ${ps.without === 1 ? 'take has' : 'takes have'} no readings`).test(flat(pHtml))) fail('the pitch-rule table does not say how many takes have no readings and are left out');
      // the terminal text: the same numbers
      const pText = ev.micEvalText(rows).split('Pitch-rule what-if')[1] || '';
      const pLines = pText.split('\n').filter(l => /^(T\d\d|all) /.test(l));
      if (pLines.length !== withP.length + 1) fail(`the terminal pitch-rule table has ${pLines.length} lines, want ${withP.length + 1}`);
      pLines.forEach(l => {
        const c = l.trim().split(/\s+/), t = c[0] === 'all' ? ps.totals : ps.takes.find(x => x.take === c[0]);
        const want = [t.right, t.withPitch, t.timingOnly, t.falseHits, t.agree].join(' '), got = c.slice(1, 6).join(' '), rule = (l.match(/-(\d+) \/ lost (\d+)/) || []);
        if (got !== want || +rule[1] !== t.falseHitsRemoved || +rule[2] !== t.realLost) fail(`the terminal pitch-rule line "${l.trim()}" does not match the summary (${want} / -${t.falseHitsRemoved} / lost ${t.realLost})`); else tot.pitchRows++;
      });
      if (!new RegExp(`${ps.without} Power Chord Switch ${ps.without === 1 ? 'take has' : 'takes have'} none \\(saved before 2026-11-05\\)`).test(pText)) fail('the terminal pitch-rule text does not say how many takes have no readings and are left out');
    }
    /* 2c'. a take graded with rule A (toneRule 'pitch', coach-chords.js ccRecMeta, 2026-11-18): its rights with under 3 readings had notes
       that fit, so "timing alone" does not exist there. The same take with the stamp has no pitch column, says toneRule 'pitch', and the
       summary, the console table and the terminal count it apart ("graded with rule A already"), never as a take with no readings. */
    {
      const fi = rows.findIndex(r => r.kind === 'pw' && r.pitch);
      if (fi < 0) fail('no fixture take with readings to stamp toneRule on');
      else {
        const rowA = ev.micEvalRow(rows[fi].take, Object.assign({}, takes[fi].meta, { toneRule: 'pitch' }), takes[fi].pcm, deps);
        if (rowA.toneRule !== 'pitch' || rowA.pitch !== null) fail(`a take stamped toneRule "pitch" came out toneRule ${JSON.stringify(rowA.toneRule)} with a pitch column ${JSON.stringify(rowA.pitch)}; want "pitch" and none`); else tot.toneRuleRows++;
        if (rows.filter(r => r.kind === 'pw').some(r => r.toneRule !== 'timing')) fail('a take with no toneRule did not come out toneRule "timing"'); else tot.toneRuleRows++;
        const mixed = rows.slice(); mixed[fi] = rowA;
        const pa = ev.micEvalPitchSummary(mixed);
        if (!pa || pa.graded !== 1 || pa.without !== ps.without || pa.takes.length !== ps.takes.length - 1) fail(`with one take stamped toneRule "pitch" the pitch-rule summary has ${pa && pa.takes.length} takes, ${pa && pa.without} without readings and ${pa && pa.graded} graded by rule A; want ${ps.takes.length - 1}, ${ps.without} and 1`); else tot.toneRuleRows++;
        const sayA = /1 Power Chord Switch take was graded with rule A already/;
        if (!sayA.test(flat(ev.micEvalText(mixed).split('Pitch-rule what-if')[1] || ''))) fail('the terminal pitch-rule text does not say a take was graded with rule A and left out'); else tot.toneRuleRows++;
        if (!sayA.test(flat(ev.html(mixed, names).split('Pitch-rule what-if')[1] || ''))) fail('the console pitch-rule table does not say a take was graded with rule A and left out'); else tot.toneRuleRows++;
        if (sayA.test(flat(ev.micEvalText(rows))) || /graded with rule A already/.test(flat(ev.html(rows, names)))) fail('with no take stamped, the pitch-rule text still says a take was graded with rule A'); else tot.toneRuleRows++;
        /* every take with readings stamped (review 2026-11-18, R1-2): the table goes, but a line still says why, in the console and the terminal */
        const allA = rows.map((r, i) => r.kind === 'pw' && r.pitch ? ev.micEvalRow(r.take, Object.assign({}, takes[i].meta, { toneRule: 'pitch' }), takes[i].pcm, deps) : r);
        const nA = allA.filter(r => r.kind === 'pw' && r.toneRule === 'pitch').length, sayAll = new RegExp('every Power Chord Switch take with readings \\(' + nA + '\\) was graded with rule A already');
        const pz = ev.micEvalPitchSummary(allA);
        if (!pz || pz.takes.length !== 0 || pz.graded !== nA || !nA || !sayAll.test(flat(ev.micEvalText(allA))) || !sayAll.test(flat(ev.html(allA, names)))) fail(`with all ${nA} takes with readings stamped, the pitch-rule summary is ${pz ? pz.takes.length + ' takes / ' + pz.graded + ' graded' : 'gone'}, or the console or the terminal does not say every take was graded with rule A`); else tot.toneRuleRows++;
      }
    }
    // takes that all lack readings: no pitch-rule table, no summary (an older take is never read as "no readings")
    const oldRows = pwRows.filter(r => !r.pitch);
    if (ev.micEvalPitchSummary(oldRows) !== null || /Pitch-rule/.test(ev.micEvalText(oldRows)) || /Pitch-rule/.test(ev.html(oldRows, names.slice(0, oldRows.length)))) fail('takes saved before the readings existed still get a pitch-rule table');
  }

  // 2d. strum ratios (2026-11-05): a take records the ratios it was graded with; one graded with Power Chord Switch's own (1.8 / 2.19) is not replayed
  // as if it had been graded with the shared ones (1.4 / 1.7): no strum what-if for it, and the table says how many it left out. Older takes are unchanged.
  {
    const i0 = names.indexOf('pw-pair'), base = takes[i0], baseRow = rows[i0], sc = deps.strum.consts;
    const graded = (full, hf) => ev.micEvalRow('N01', Object.assign({}, base.meta, { onsetRatio: full, hfRatio: hf }), base.pcm, deps);
    const strict = graded(1.8, 2.19);
    if (!baseRow.strumRatio || baseRow.strumRatio.saved !== false || baseRow.strumRatio.full !== sc.RATIO || baseRow.strumRatio.hf !== sc.HF_RATIO || baseRow.whatIfSkipped !== false || !baseRow.whatIf) fail(`an older take (no saved ratios) reads strumRatio ${JSON.stringify(baseRow.strumRatio)}, whatIfSkipped ${baseRow.whatIfSkipped}; want the shared ${sc.RATIO} / ${sc.HF_RATIO}, not saved, and a what-if`);
    else if (!strict.strumRatio || strict.strumRatio.saved !== true || strict.strumRatio.full !== 1.8 || strict.strumRatio.hf !== 2.19 || strict.whatIfSkipped !== true || strict.whatIf !== null) fail(`a take saved with ratios 1.8 / 2.19 reads strumRatio ${JSON.stringify(strict.strumRatio)}, whatIfSkipped ${strict.whatIfSkipped}, whatIf ${strict.whatIf && 'present'}; want them saved, skipped and no what-if`);
    else {
      tot.ratioRows++;
      // the same audio and verdicts, so the measurement itself is unchanged: only the what-if is left out
      if (JSON.stringify(strict.notes) !== JSON.stringify(baseRow.notes) || JSON.stringify(strict.perNote) !== JSON.stringify(baseRow.perNote) || JSON.stringify(strict.pitch) !== JSON.stringify(baseRow.pitch)) fail('a take saved with the stricter ratios is measured differently from the same take without them (only its strum what-if should differ)');
      else tot.ratioRows++;
      // a saved ratio equal to the shared ones is a take like any older one
      const same = graded(sc.RATIO, sc.HF_RATIO);
      if (same.whatIfSkipped !== false || !same.whatIf) fail('a take saved with the shared ratios (1.4 / 1.7) lost its strum what-if'); else tot.ratioRows++;
      // a ratio that differs on one channel only is still another ratio (the attack channel alone, the full band alone)
      for (const [what, f, h] of [['the attack channel only', sc.RATIO, 2.19], ['the full band only', 1.8, sc.HF_RATIO]]) {
        const r = graded(f, h);
        if (r.whatIfSkipped !== true || r.whatIf !== null || !r.strumRatio.saved) fail(`a take graded with other ratios on ${what} (${f} / ${h}) is not left out of the strum what-if (whatIfSkipped ${r.whatIfSkipped})`); else tot.ratioRows++;
      }
      // crafted values (outside 1..10, or one of the two missing) are never trusted: the shared ratios stand
      for (const [what, d] of [['1e300', { onsetRatio: 1e300, hfRatio: 2.19 }], ['0.5', { onsetRatio: 0.5, hfRatio: 0.5 }], ['only one', { onsetRatio: 1.8 }]]) {
        const r = ev.micEvalRow('N02', Object.assign({}, base.meta, d), base.pcm, deps);
        if (r.whatIfSkipped !== false || r.strumRatio.saved !== false || !r.whatIf) fail(`a crafted ratio (${what}) was trusted: whatIfSkipped ${r.whatIfSkipped}, strumRatio ${JSON.stringify(r.strumRatio)}`); else tot.ratioRows++;
      }
      // the summary, the console and the terminal: the take is left out and counted, the numbers of the others do not move
      const w0 = ev.micEvalWhatIfSummary(rows), w1 = ev.micEvalWhatIfSummary(rows.concat([strict]));
      if (!w1 || w1.skipped !== 1 || JSON.stringify(w1.totals) !== JSON.stringify(w0.totals) || w1.takes.length !== w0.takes.length || w0.skipped !== 0) fail(`the what-if summary with one take graded at 1.8 / 2.19: skipped ${w1 && w1.skipped} (want 1), totals ${w1 && JSON.stringify(w1.totals) === JSON.stringify(w0.totals) ? 'unchanged' : 'MOVED'}`);
      else tot.ratioRows++;
      if (ev.micEvalWhatIfSummary([strict]) !== null) fail('a what-if summary of only a take graded at 1.8 / 2.19 is not null'); else tot.ratioRows++;
      const say = /1 Power Chord Switch take was graded with strum ratios 1\.8 \/ 2\.19, not the shared ones the strum what-if starts from/;
      const lone = ev.micEvalText([strict]), loneHtml = ev.html([strict], ['x']), mixed = ev.micEvalText(rows.concat([strict])), mixedHtml = ev.html(rows.concat([strict]), names.concat(['x']));
      if (!say.test(lone) || !say.test(flat(loneHtml)) || !say.test(mixed) || !say.test(flat(mixedHtml))) fail('the console or the terminal does not say that a take graded with the stricter ratios is left out of the strum what-if');
      else tot.ratioRows++;
      if (say.test(ev.micEvalText(rows)) || say.test(flat(ev.html(rows, names)))) fail('the strum what-if says a take was left out when none was'); else tot.ratioRows++;
      // the ratios Power Chord Switch graded with from 2026-11-05 (14 real takes carry them): still left out, and a mixed summary counts both kinds once each and names both
      const old22 = graded(2.2, 2.67);
      if (old22.whatIfSkipped !== true || old22.whatIf !== null || !old22.strumRatio.saved) fail(`a take graded with 2.2 / 2.67 is not left out of the strum what-if (whatIfSkipped ${old22.whatIfSkipped})`); else tot.ratioRows++;
      const wBoth = ev.micEvalWhatIfSummary(rows.concat([strict, old22])), sayBoth = /2 Power Chord Switch takes were graded with strum ratios 1\.8 \/ 2\.19 and 2\.2 \/ 2\.67, not the shared ones/;
      if (!wBoth || wBoth.skipped !== 2 || JSON.stringify(wBoth.totals) !== JSON.stringify(w0.totals)) fail(`the what-if summary with a 1.8 / 2.19 take and a 2.2 / 2.67 take: skipped ${wBoth && wBoth.skipped} (want 2), totals ${wBoth && JSON.stringify(wBoth.totals) === JSON.stringify(w0.totals) ? 'unchanged' : 'moved'}`); else tot.ratioRows++;
      if (!sayBoth.test(ev.micEvalText(rows.concat([strict, old22]))) || !sayBoth.test(flat(ev.html(rows.concat([strict, old22]), names.concat(['x', 'y']))))) fail('the console or the terminal does not name both sets of ratios when two kinds of takes are left out'); else tot.ratioRows++;
    }
  }

  /* The mic-sim tools replay a take under the rule it was graded with (tools/mic-sim/replay-takes.mjs ownRule, read by closed-loop.mjs's REAL TAKES
     "reproduced" line and change-window.mjs): changePick 'span' with toneRule 'pitch' (rule A, 2026-11-18) = candidates.mjs `vote`, or the site's rule
     (base) when it also says chordCheck 'fit' (the whole-strum check, 2026-12-21), 'span' alone =
     candidates.mjs `spanTiming` (the chord check before rule A), 'nearest' = `nearest`, none = `first`; any other rule is replayed as it is. */
  try {
    const { ownRule } = await import(pathToFileURL(join(ROOT, 'tools', 'mic-sim', 'replay-takes.mjs')).href);
    for (const [rule, pick, tone, want, fit] of [['base', 'span', 'pitch', 'base', 'fit'], ['base', 'span', 'pitch', 'vote'], ['base', 'span', undefined, 'spanTiming'], ['base', 'nearest', undefined, 'nearest'], ['base', undefined, undefined, 'first'],
      ['spanLate', 'nearest', undefined, 'spanLate'], ['spanReads', 'span', 'pitch', 'spanReads']]) {
      const got = ownRule(rule, { d: Object.assign(pick ? { changePick: pick } : {}, tone ? { toneRule: tone } : {}, fit ? { chordCheck: fit } : {}) });
      if (got === want) tot.ownRules++; else fail(`replay-takes.mjs ownRule("${rule}") for a take with changePick ${JSON.stringify(pick)}, toneRule ${JSON.stringify(tone)} and chordCheck ${JSON.stringify(fit)} gives "${got}", want "${want}" (a take must be replayed under the rule it was graded with)`);
    }
  } catch (e) { fail(`could not load tools/mic-sim/replay-takes.mjs ownRule (${e.message})`); }
  // 3. the terminal table: every round, column by column, and its legend
  const txt = ev.micEvalText(rows), part = txt.split('Power Chord Switch, one line per round')[1] || '';
  const COLS = ['take', 'Switch', 'prog', 'pick', 'round', 'bpm', 'cin', 'chg', 'agree', 'detMiss', 'false', 'offWin', 'silent', 'drop', 'centre', 'click', 'lag', 'ideal', 'skew', 'map'];
  part.split('\n').filter(l => /^T\d\d +Switch /.test(l)).forEach(l => {
    const c = Object.fromEntries(l.trim().split(/\s+/).map((v, k) => [COLS[k], v]));
    const r = rows.find(x => x.take === c.take), take = r && takes[rows.indexOf(r)], t = take && take.truth.rounds[+c.round - 1];
    if (!t) { fail(`micEvalText's round line "${l.trim()}" names no round of ${c.take}`); return; }
    const ch = take.truth.changes.filter(x => x.stage === t.stage), cn = cat => String(ch.filter(x => x.cat === cat).length);
    const num = v => v === '-' ? null : +v;
    const ok = c.pick === r.changePick && c.bpm === String(t.bpm) && c.cin === String(t.beeps) && c.chg === String(t.n) && c.drop === String(t.dropped) && c.centre === t.centre &&
      c.agree === cn('agree') && c.detMiss === cn('detector-missed') && c.false === cn('false-hit') && c.offWin === cn('off-window') && c.silent === cn('silent-miss') &&
      (t.clicks ? near(num(c.lag), t.lagMs) : t.oneBeep ? c.click === '1beep' && c.lag === '-' : c.click === 'none') && (t.clicks && take.truth.mapKnown ? near(num(c.ideal), t.idealMs) && near(num(c.skew), t.skewMs) : c.ideal === '-' && c.skew === '-');
    if (ok) tot.textRounds++; else fail(`micEvalText's line for ${c.take} round ${c.round} reads "${l.trim()}"; truth: ${t.bpm} BPM, ${t.n} judged, ${['agree', 'detector-missed', 'false-hit', 'off-window', 'silent-miss'].map(cn).join('/')}, ${t.dropped} dropped, ${t.centre}, lag ${t.clicks ? t.lagMs : 'none'}, ideal ${t.idealMs}, skew ${t.skewMs}`);
  });
  rows.filter(r => r.notes.replayMismatch).forEach(r => { const want = `${r.take}: ${r.notes.replayMismatch} ${r.notes.replayMismatch === 1 ? 'change' : 'changes'} where the site's rule, run again on its own strums, does not give its saved verdict`; if (!part.split(String.fromCharCode(10)).includes(want)) fail(`micEvalText does not say "${want}"`); });
  for (const k of ['cin', 'chg', 'agree', 'detMiss', 'false', 'offWin', 'silent', 'drop', 'centre']) if (!new RegExp('^' + k + ' +\\S', 'm').test(part)) fail(`micEvalText's Power Chord Switch legend lost its "${k}" line`);

  // 4. Evaluate-all, run: two takes, their audio in two chunks each, a stubbed result box
  try {
    const box = { innerHTML: '' }, pick = ['pw-pair', 'pw-every2-stop'].map(nm => takes[names.indexOf(nm)]);
    /* whose take (teacherMicWho, 2026-11-16): the 1st has no stored name and its uid on the roster, the 2nd an older take's stored name and no roster entry */
    const page = core({ roster: [{ uid: 'stub-uid-00', name: 'Test 0' }], takes: pick.map((t, k) => Object.assign({ id: 'fake-' + k }, t.meta, k ? { uid: 'stub-uid-01', name: 'Test 1' } : { uid: 'stub-uid-00' })), document: { getElementById: id => id === 't-mic-eval' ? box : null },
      chunks: async d => { const t = pick[+d.id.slice(5)], b = new Uint8Array(t.pcm.buffer.slice(0)), h = (b.length >> 2) << 1; return [b.subarray(0, h), b.subarray(h)]; } });
    await page.evaluate();
    const text = flat(box.innerHTML), want = pwLine(pick.map(t => rows[takes.indexOf(t)]));
    tot.evaluateRun = (box.innerHTML.match(/<tr><td class="nc"/g) || []).length;
    if (tot.evaluateRun !== 2 || /Could not measure|not measured/.test(text) || want.some(w => !text.includes(w))) fail(`"Evaluate all recordings" run on 2 Power Chord Switch takes measured ${tot.evaluateRun} (${text.slice(0, 160)}…)`);
    { const who = [...box.innerHTML.matchAll(/<tr><td class="nc" title="([^"]*)">/g)].map(m => m[1]).join(' | ');
      if (who !== 'Test 0 | Test 1') fail(`"Evaluate all recordings" names the takes "${who}", want "Test 0 | Test 1" (the roster's name for a take with none stored, an older take's stored name)`); }
    /* The ratios the console itself replays from are its own settings (teacherMicEvaluate's `strum.consts`), which the checks above build from coach.js
       themselves: read them off the rows the real Evaluate-all produced. They must be the shared ratios older takes were graded with. */
    for (const r of page.rows()) {
      const base = r.whatIf && r.whatIf.candidates && r.whatIf.candidates[0];
      if (!r.strumRatio || r.strumRatio.saved !== false || r.strumRatio.full !== numOf('CHK_ONSET_RATIO') || r.strumRatio.hf !== numOf('CHK_HF_RATIO') || !base || base.ratio !== numOf('CHK_ONSET_RATIO') || base.hfRatio !== numOf('CHK_HF_RATIO'))
        fail(`"Evaluate all recordings" replays an older take from ratios ${r.strumRatio && r.strumRatio.full} / ${r.strumRatio && r.strumRatio.hf} (first candidate ${base && base.ratio} / ${base && base.hfRatio}); coach.js's shared ones are ${numOf('CHK_ONSET_RATIO')} / ${numOf('CHK_HF_RATIO')}`);
      else tot.ratioRows++;
    }
  } catch (e) { fail(`"Evaluate all recordings" threw (${e.message})`); }

  // 5. tools/mic-sim/eval-takes.mjs on one take, on disk: the pair, and exactly its changes that do not agree
  const tmp = mkdtempSync(join(tmpdir(), 'gc-1cl-'));
  try {
    const t = takes[names.indexOf('pw-pair')], one = byName('pw-pair');
    writeFileSync(join(tmp, 'pw-pair.wav'), fx.wavBytes(t.pcm));
    writeFileSync(join(tmp, 'pw-pair.json'), JSON.stringify(t.meta));
    const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'mic-sim', 'eval-takes.mjs'), tmp], { encoding: 'utf8', timeout: 120000 });
    const lineRe = new RegExp(`^T01 .*Switch ${t.meta.progression} .* ${one.notes.siteRight}/${one.notes.n} +${one.notes.replayPresent}/${one.notes.n} `, 'm');
    const listed = (r.stdout.match(new RegExp(`^T01 +Switch ${t.meta.progression} +\\d+ +(right|wrong|miss) `, 'gm')) || []).length;
    const wantListed = one.perNote.filter(n => n.why.cat !== 'agree').length;
    tot.evalTakesLines = listed;
    if (r.status !== 0 || !/Power Chord Switch, one line per round/.test(r.stdout) || !lineRe.test(r.stdout) || listed !== wantListed)
      fail(`tools/mic-sim/eval-takes.mjs on a Power Chord Switch take (exit ${r.status}): ${listed} changes listed, want the ${wantListed} that do not agree — ${(r.stderr || '').trim().split('\n').slice(-2).join(' / ')}`);
    // the terminal prints the pitch rule for it (the take saved readings): its "all" line is the row's own numbers
    const pStd = r.stdout.split('Pitch-rule what-if')[1] || '';
    const pAll = (pStd.match(/^all +(\d+) +(\d+) +(\d+) +(\d+) +(\d+) +-(\d+) \/ lost (\d+)/m) || []).slice(1).map(Number).join(' ');
    const pWant = one.pitch ? [one.pitch.right, one.pitch.withPitch, one.pitch.timingOnly, one.pitch.falseHits, one.pitch.agree, one.pitch.falseHitsRemoved, one.pitch.realLost].join(' ') : '';
    if (!one.pitch || pAll !== pWant) fail(`tools/mic-sim/eval-takes.mjs prints the pitch rule "${pAll}" for pw-pair; the row has "${pWant}"`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }

  // 6. crafted takes cannot hang the console: a child process with 128 MB and a time limit
  const pair = takes[names.indexOf('pw-pair')].meta, loud = takes[names.indexOf('pw-loud')].meta;
  const crafted = [['a change at t = 1e300', d => { d.expected[3].t = 1e300; }, 1], ['a round at 1e9 BPM', d => { d.expected.forEach(e => { e.bpm = 1e9; }); d.stageBpms = [1e9]; d.bpm = 1e9; }, pair.expected.length],
    /* A round whose tempo the student changed while playing (coach.js ccLiveBpm, 2026-11-05) has no single beat grid: its changes are skipped and
       counted as `retimed` (not as bad data). Only THAT round: a three-round take with round 1 retimed still judges rounds 2 and 3. */
    ['a pair whose tempo was changed while playing', d => { d.expected.forEach(e => { e.retimed = true; }); d.tempoChanges = [{ t: 5000, stage: 0, from: 60, to: 90 }]; }, 0, pair.expected.length],
    ['round 1 of 3 retimed', d => { d.expected.forEach(e => { if ((e.stage || 0) === 0) e.retimed = true; }); d.tempoChanges = [{ t: 5000, stage: 0, from: 90, to: 100 }]; }, 0, loud.expected.filter(e => (e.stage || 0) === 0).length, loud]];
  for (const [what, edit, wantIgnored, wantRetimed = 0, baseMeta = pair] of crafted) {
    const d = JSON.parse(JSON.stringify(baseMeta)); edit(d);
    const code = `${lift(EVAL_FNS)}\nconst d = ${JSON.stringify(d).replace(/null/g, 'null')};\n` +
      'let s = 7; const pcm = new Int16Array(24000 * 20); for (let i = 0; i < pcm.length; i++){ s = (s * 1664525 + 1013904223) >>> 0; pcm[i] = (s >>> 20) - 2048; }\n' +
      `const t0 = Date.now(); const row = micEvalRow('X', d, pcm, { GATE: 0.004, GAIN: 3, detectPitch: () => -1 });\n` +
      'console.log(JSON.stringify({ ms: Date.now() - t0, ignored: row.notes.ignored, retimed: row.notes.retimed, n: row.notes.n }));';
    const r = spawnSync(process.execPath, ['--max-old-space-size=128', '-'], { input: code, encoding: 'utf8', timeout: 20000 });
    let out = null; try { out = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch {}
    if (r.status === 0 && out && out.ms < 3000 && out.ignored === wantIgnored && out.retimed === wantRetimed && (wantRetimed === 0 || wantIgnored === 0 && (baseMeta === pair ? out.n === 0 : out.n > 0))) tot.crafted++;
    else fail(`a crafted take (${what}) ${r.error && r.error.code === 'ETIMEDOUT' ? 'ran past 20 s' : r.status !== 0 ? 'crashed (' + ((r.stderr || '').match(/(heap out of memory|RangeError[^\n]*|Error[^\n]*)/) || ['exit ' + r.status])[0] + ')' : 'took ' + (out && out.ms) + ' ms / ignored ' + (out && out.ignored) + ', retimed ' + (out && out.retimed) + ' (judged ' + (out && out.n) + '), want under 3000 ms, ' + wantIgnored + ' ignored and ' + wantRetimed + ' retimed'}`);
  }

  // 7. the limits micEvalTakePw keeps are coach.js's
  const lim = (jsFunctionBody(tSrc, 'micEvalTakePw') || '').match(/const BPM_MIN = (\d+), BPM_MAX = (\d+), ROUNDS = (\d+), BPCS = \[([\d, ]+)\];/);
  const cc = { min: +(cSrc.match(/^const CC_POWER_BPM_MIN = (\d+);/m) || [])[1], max: +(cSrc.match(/^const CC_BPM_MIN = (\d+), CC_BPM_MAX = (\d+);/m) || [])[2],
    rounds: +(cSrc.match(/^const CC_LADDER_ROUNDS = (\d+)/m) || [])[1], bpcs: ((cSrc.match(/^const CC_RATES = \[([\s\S]*?)\n\];/m) || [])[1] || '').match(/bpc: \d+/g) };
  const bpcs = cc.bpcs ? cc.bpcs.map(s => +s.slice(5)).sort((a, b) => a - b).join(', ') : '?';
  if (!lim || +lim[1] !== cc.min || +lim[2] !== cc.max || +lim[3] !== cc.rounds || lim[4] !== bpcs) fail(`micEvalTakePw's limits (${lim ? lim.slice(1).join(' / ') : 'not found'}) are not coach.js's CC_POWER_BPM_MIN / CC_BPM_MAX / CC_LADDER_ROUNDS / CC_RATES bpc (${cc.min} / ${cc.max} / ${cc.rounds} / ${bpcs})`);

  // 8. micEvalTake (Coach / Note Runner): a note whose window runs past the end of the audio is dropped, not judged (the rule for a change)
  {
    const tmp2 = mkdtempSync(join(tmpdir(), 'gc-1cl-note-'));
    try {
      for (const mode of ['coach', 'nr']) {
        const base = join(tmp2, mode), LAG = 140;
        const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'mic-sim', 'fake-take.mjs'), base, String(LAG), '25', mode], { encoding: 'utf8', timeout: 60000 });
        if (r.status !== 0) { fail(`fake-take.mjs (${mode}) exit ${r.status}: ${(r.stderr || '').trim().slice(-120)}`); continue; }
        const wav = readFileSync(base + '.wav'), meta = JSON.parse(readFileSync(base + '.json', 'utf8'));
        const all = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length)), CUT = 8900;
        const cut = all.slice(0, Math.round(CUT / 1000 * meta.sampleRate)), half = Math.min(meta.beatMs * 0.5, 400);
        const late = e => e.t + LAG + half > CUT;
        // no note may sit within 40 ms of the cut: the lag is measured, not planted
        if (meta.expected.some(e => Math.abs(e.t + LAG + half - CUT) < 40)) { fail(`fake-take (${mode}): a note's window ends within 40 ms of the cut (too close to call)`); continue; }
        const wantDrop = meta.expected.filter(late).length, wantN = meta.expected.length - wantDrop;
        const whole = ev.micEvalRow('N0', meta, all, deps), part = ev.micEvalRow('N1', meta, cut, deps);
        const lastI = Math.max(...part.perNote.map(n => n.i));
        if (whole.notes.dropped !== 0 || whole.notes.n !== meta.expected.length) fail(`${mode}: the whole take dropped ${whole.notes.dropped} notes and judged ${whole.notes.n} of ${meta.expected.length}`);
        else if (part.notes.dropped !== wantDrop || part.notes.n !== wantN || part.perNote.length !== wantN || meta.expected[lastI] && late(meta.expected[lastI])) fail(`${mode}: cut at ${CUT} ms: ${part.notes.dropped} dropped and ${part.notes.n} judged; want ${wantDrop} and ${wantN} (the last judged note is ${lastI})`);
        else if (!(part.notes.medianSnrDb > -60)) fail(`${mode}: the cut take's median level is ${part.notes.medianSnrDb} dB: notes past the end were measured as silence`);
        else tot.dropNotes++;
      }
    } finally { rmSync(tmp2, { recursive: true, force: true }); }
  }
  const noteHtml = /\$\{sum\(r => r\.notes\.dropped\)\} more \$\{sum\(r => r\.notes\.dropped\) === 1 \? 'note' : 'notes'\} came after the recording stopped/.test(tSrc);
  if (!noteHtml) fail('the console summary no longer says how many Coach / Note Runner notes came after the recording stopped');

  for (const [k, n] of Object.entries(PW_EVAL_PIN)) if (tot[k] !== n) fail(`${tot[k]} ${k}, pinned ${n} — the check went partly blind (or the fixtures changed: re-pin PW_EVAL_PIN on purpose)`);
  if (bad === 0) ok(`${tot.takes} synthetic takes, ${tot.rounds} rounds, ${tot.changes} changes: all ${tot.judged} judged ones match the truth (${tot.agree} agree, ${tot['detector-missed']} detector-missed, ${tot['false-hit']} false-hit, ${tot['off-window']} off-window, ${tot['silent-miss']} silent-miss) and ${tot.dropped} past the end are dropped; windows on the site's own beat in ${tot.siteCentred} rounds, on the beeps in ${tot.beepCentred}; beeps found in ${tot.clickRounds} of ${tot.clickRounds} rounds that have them (lag, ideal and skew within 10 ms), no lag in the ${tot.noClickRounds} without (2-click count-ins below 60 BPM: ${tot.shortRounds} rounds, ${tot.shortLagRounds} measured from beeps 1 and 2, ${tot.oneBeepRounds} with beep 2 heard alone and no lag, an E5 / B5 out of line rejected; ${tot.legacyCountIn} take saved before countInBeats read as 4 clicks; ${tot.guessedRounds} rounds with a missing or odd countInBeats entry guessed from the tempo, no lag); ${tot.extra} off-grid onsets counted exactly; ${tot.htmlChecks} console renders, ${tot.hovers} round hovers and ${tot.textRounds} terminal round lines read; Evaluate-all run measures ${tot.evaluateRun} of 2 takes; eval-takes.mjs lists the pair's ${tot.evalTakesLines} changes that do not agree; ${tot.gridOffsets} replayed gridOffsets within 2 ms of the site's (${tot.farGridOffsets} over 100 ms); ${tot.mismatch} flipped saved verdict caught by the replay; ${tot.crafted} crafted takes finish fast in 128 MB; the limits match coach.js; strum what-if: ${tot.whatIfTakes} takes x 4 candidates (${tot.whatIfCandidates}) with counts equal to the rows', ${tot.whatIfTruth} candidates of the 2 measured room-noise / soft-strum takes equal the audio's truth, ${tot.whatIfRows} summary / table / terminal numbers re-summed; pitch rule: ${tot.pitchTakes} takes with saved readings match the planted counts (${tot.pitchRight} graded right, ${tot.pitchTimingOnly} on timing alone), ${tot.pitchNone} older takes get no column, ${tot.pitchRows} summary / table / terminal numbers re-summed; strum ratios: a take graded with Power Chord Switch's own ratios (1.8 / 2.19, and 2.2 / 2.67 from 2026-11-05) is told from the older ones, measured the same, left out of the strum what-if and counted in the console and the terminal (${tot.ratioRows} cases, crafted values refused); ${tot.dropNotes} of 2 Coach / Note Runner takes cut short drop the notes past the end`);
}

export { checkStrumCheck, checkTestTakes, checkPwTakeEvaluator };
