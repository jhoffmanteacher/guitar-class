/* ════════════════════════════════════════════════════════════════════
   NOTE HUNT — fretboard trainer game (lives in the 🎮 Games panel).

   Opening the game from the hub starts the mic; leaving it (back, close,
   tuner, a Coach check) stops it. The game names a note ("Find G on the
   A string"), the student plays it, and the shared Coach detection
   verifies the EXACT pitch (string+fret → one midi). Wrong answers get a
   fret-distance hint ("I heard A — go 2 frets down"); octave slips get
   their own hint. A round is 10 prompts; the score counts first-try
   finds. Naturals only, frets 0–10 — the Module 9/10 fretboard-map
   territory.
   ════════════════════════════════════════════════════════════════════ */

const FRET_NATURALS = [0, 2, 4, 5, 7, 9, 11];          // C D E F G A B
// labelKey = the button's text, resolved at render time in fretRender(), never
// here (this table is built once at load). The string pairs are string NAMES,
// so Spanish shows them in solfège like every other string name (no letters on
// the Spanish buttons).
const FRET_GAME_LEVELS = [
  { labelKey: 'games.fret.level.open', strings: [6,5,4,3,2,1], maxFret: 0 },
  { labelKey: 'games.fret.level.ea', strings: [6,5],         maxFret: 10 },
  { labelKey: 'games.fret.level.dg', strings: [4,3],         maxFret: 10 },
  { labelKey: 'games.fret.level.be', strings: [2,1],         maxFret: 10 },
  { labelKey: 'games.fret.level.all6', strings: [6,5,4,3,2,1], maxFret: 10 }
];
// String names as translation-key suffixes (games.fret.string.*) — resolved
// via fretStringName() at render time; keys stay plain data here.
const FRET_STRING_NAMES = { 6:'lowE', 5:'A', 4:'D', 3:'G', 2:'B', 1:'highE' };
function fretStringName(s){ return t('games.fret.string.' + FRET_STRING_NAMES[s]); }
const FRET_ROUND = 10;

let fretRunning = false, fretGame = null, fretRaf = null;
/* A consented take's timeline (micRecNoteStart, coach-recordings.js). Its own object, not fretGame: a take runs on through a level
   change (fretSetLevel starts a new fretGame mid-take). */
let fretRec = null;

/* levelIdx is optional: the restart paths pass the level they want so a
   browser with sessionStorage blocked doesn't silently drop back to level 1. */
async function fretStart(levelIdx){
  if (fretRunning) return;
  coachClose();                                        // one mic owner at a time
  ccStop();
  coachEvictTuner();
  const body = document.getElementById('fret-body');
  if (!body) return;
  /* Collection is on and this device hasn't answered yet: ask first; the answer starts the game (micRecConsent). */
  if (micRecShouldAsk()){ body.innerHTML = micRecAskHtml('fret'); return; }
  body.innerHTML = `<div class="coach-tip">${t('games.fret.startingMic')}</div>`;
  if (!coachStream && !(await coachAcquireMic({ el: body, records: true }))){
    /* A newer start already owns the mic start (and the screen). A start of
       ours that was given up ('cancelled', coachMicAsk; or handed an older
       start's question that was) gets a Start button back, not an empty note;
       so does "Try again and choose Allow" (coachMicRetry: the
       browser's box was closed), which needs a button to try with. */
    if (coachAcquirePending) return;
    const b2 = document.getElementById('fret-body');
    const again = `<button type="button" class="coach-start" onclick="fretStart(${Number.isInteger(levelIdx) ? levelIdx : ''})">&#x25B6; ${t('games.common.start')}</button>`;
    if (b2) b2.innerHTML = coachMicFailName === 'cancelled'
      ? again
      : `<div class="coach-note">${coachMicFailMsg()}</div>` + (coachMicRetry ? again : '');
    return;
  }
  await coachEnsureRunning();
  if (!document.getElementById('fret-body')){ coachReleaseMicIfIdle(); return; }   // panel closed during the prompt
  if (document.hidden){ coachMicOff(); gamesShow('hub'); return; }   // backgrounded during the prompt
  stopAllDemoAudio();
  fretRunning = true;
  window.coachMicLive = true;   // stream may already be open from a prior owner
  let lvl = levelIdx;
  if (lvl == null){ try { lvl = parseInt(sessionStorage.getItem('fretLevel'), 10); } catch(e){} }
  if (!(lvl >= 0 && lvl < FRET_GAME_LEVELS.length)) lvl = 1;
  /* A consented take runs from here, before the first prompt, to the round's end or the 30 s cap (micRecNoteStart). */
  fretRec = {};
  micRecNoteStart(fretRec, 'fret', fretRecFields);
  fretNewRound(lvl);
  if (fretRaf) cancelAnimationFrame(fretRaf);
  fretLoop();
}

function fretStop(){
  if (fretRaf){ cancelAnimationFrame(fretRaf); fretRaf = null; }
  if (fretRunning){ fretRunning = false; coachMicOff(); }
  fretGame = null;
}

/* Also the "play again" path off the done screen. A finished round has
   released the mic (see fretFinish), so starting the next one has to go back
   through fretStart to re-acquire it — otherwise the prompt renders over a
   dead analyser and the game sits there saying "Listening…" forever. */
function fretSetLevel(i){
  try { sessionStorage.setItem('fretLevel', String(i)); } catch(e){}
  if (fretRunning){ micRecNoteLog(fretRec, { kind: 'level', level: i }); fretNewRound(i); }
  else fretStart(i);
}
/* A saved take's own settings (micRecNoteEnd): the level as it stands, what it draws from, and the round so far. */
function fretRecFields(){
  const g = fretGame || {}, L = FRET_GAME_LEVELS[g.level] || {};
  return { level: g.level == null ? null : g.level, levelStrings: L.strings || null, maxFret: L.maxFret == null ? null : L.maxFret,
           roundLen: FRET_ROUND, results: (g.results || []).slice() };
}

function fretNewRound(levelIdx){
  fretGame = { level: levelIdx, tries: 0, results: [], phase: 'play',
               prompt: null, readings: [], cooldownUntil: 0, needSilence: false,
               hint: '', flash: null, lastPitchT: 0, advancing: false };
  fretNextPrompt();
}

function fretNextPrompt(){
  const g = fretGame, L = FRET_GAME_LEVELS[g.level];
  let p = null, guard = 0;
  do {
    const s = L.strings[Math.floor(Math.random() * L.strings.length)];
    const cand = [];
    for (let f = 0; f <= L.maxFret; f++){
      const m = STRING_OPEN_MIDI[s] + f;
      if (FRET_NATURALS.indexOf(((m % 12) + 12) % 12) >= 0) cand.push({ s, f, m });
    }
    p = cand[Math.floor(Math.random() * cand.length)];
  } while (g.prompt && p.m === g.prompt.m && p.s === g.prompt.s && ++guard < 20);
  p.note = coachNoteName(p.m);
  g.prompt = p;
  g.tries = 0; g.hint = ''; g.flash = null; g.readings = []; g.attackT = 0;
  g.advancing = false;
  micRecNoteLog(fretRec, { kind: 'prompt', targets: [p.m], midi: p.m, string: p.s, fret: p.f, level: g.level,
    floorT: g.cooldownUntil || null, needSilence: !!g.needSilence });
  fretRender();
}

function fretLoop(){
  if (!fretRunning) return;
  // Analyser gone (another feature took the mic) or panel closed under us:
  // stop cleanly instead of leaving a deaf "Listening…" UI running.
  if (!coachAnalyser || !document.getElementById('fret-body')){ fretStop(); return; }
  const g = fretGame;
  const now = performance.now();
  if (g && g.phase === 'play' && g.prompt){
    const rms = coachReadFrame();

    /* One pluck = one answer: after judging, wait for the note to decay
       below the gate (or 1.8s, whichever first) before listening again. */
    /* A right answer's (or a Skip's) reveal is counting down to the next
       prompt: judge nothing until it is up. The 700 ms cooldown ends inside
       the 900 ms reveal, so a re-pluck there was judged against the prompt
       just answered — a phantom miss and a second next-prompt timer. A note
       still ringing when the prompt changes must die or be re-plucked
       first. The onset detector below still LOGS a pluck during the reveal
       (without ending the wait): left deaf, it saw a re-pluck from just
       before the change as a new pluck on the first frame after it, since
       the smoothed level is still catching up. */
    if (g.advancing) g.needSilence = true;
    else if (g.needSilence && (rms < COACH_PITCH_GATE * 0.7 || now > g.cooldownUntil + 1800)){
      g.needSilence = false;
    }
    /* Readings are spaced by wall clock, not frame parity: the analyser
       window is ~43ms, so readings closer together than that all see the
       SAME window (and can sit inside the pick attack). >=40ms apart makes
       the 3-reading consensus span more than one window at any refresh
       rate — same spacing nrLoop uses. */
    if (!g.needSilence && now >= g.cooldownUntil && rms > COACH_PITCH_GATE){
      /* The shared onset detector runs in this loop too: coachSettlePitch
         (coachOnsetTick) moves attackT to a new pluck it hears, and
         coachIdleTick (below) does while waiting for silence. When neither
         has, the first frame over the gate after silence stands in for the
         pluck. Readings wait out COACH_ATTACK_SKIP from attackT, the guard the
         Coach and Note Runner use. */
      if (!g.attackT) g.attackT = Math.max(coachOnsetAt, g.cooldownUntil);
      const m = coachSettlePitch(g, [g.prompt.m], rms, g.cooldownUntil);
      if (m != null) fretJudge(m);
    } else {
      if (rms < COACH_PITCH_GATE * 0.5){
        g.readings = [];
        g.attackT = 0;    // note died — next gate crossing is a new pluck
      }
      if (g.advancing) coachOnsetTick(g, rms, g.cooldownUntil, now >= g.cooldownUntil);   // log it, end nothing (see above)
      else coachIdleTick(g, rms, g.cooldownUntil);   // a new pluck ends the wait for silence
    }
  }
  // Re-arm only while the round is live: fretJudge/fretSkip can end it
  // mid-frame (fretFinish), and re-arming unconditionally would overwrite the
  // fretRaf that fretFinish just cleared with a live handle to a loop that's
  // already over.
  if (fretRunning) fretRaf = requestAnimationFrame(fretLoop);
}

/* Round over → cross-session best to the student's progress doc. Skipped in
   dev bypass (Firestore rejects that uid). Best = first-try hits out of 10;
   ties keep the earlier entry (level recorded for context, not compared). */
function fretSaveRound(g){
  if (typeof saveGames !== 'function' || !currentUser || isLookOnlyUser()) return;
  const score = g.results.filter(Boolean).length;
  const old = (games.fret && games.fret.best) || 0;
  const isNewBest = score > old;
  if (isNewBest) games.fret = { best: score, level: g.level, at: new Date().toISOString().slice(0, 10) };
  if (score > 0) awardArcadeXp(isNewBest);   // ten Skips in a row is not a round played
}

/* Round over → save, release the mic, render the done screen. The mic-off is
   the whole point: fretLoop re-arms every frame as long as fretRunning is
   true and #fret-body exists — and the done screen renders INTO #fret-body —
   so without this the mic stays live after the last prompt, window.coachMicLive
   stays true, and that silently blocks demo audio (app.js) and mutes the
   metronome (fab-tools.js) site-wide until the panel is closed. Every other
   mic game releases at finish (ccFinish, srFinish, rnFinish, nrFinish).
   Unlike fretStop this KEEPS fretGame — the done screen renders from it. */
function fretFinish(g){
  g.phase = 'done';
  fretSaveRound(g);
  if (fretRaf){ cancelAnimationFrame(fretRaf); fretRaf = null; }
  fretRunning = false;   // clear before coachMicOff so coachReleaseMicIfIdle agrees
  micRecNoteEnd(fretRec, 'end');   // a consented take still running: saved, before coachMicOff drops it
  coachMicOff();
  fretRender();
}

function fretJudge(midi){
  const g = fretGame, p = g.prompt;
  const recHeard = micRecNoteHeard(g);   // for a recorded take, before the lines below clear it
  g.readings = [];
  g.attackT = 0;
  g.needSilence = true;
  g.cooldownUntil = performance.now() + 700;
  g.tries++;
  if (midi === p.m){
    const first = g.tries === 1;
    g.results.push(first);
    micRecNoteLog(fretRec, { kind: 'ok', midi, first, floorT: g.cooldownUntil }, recHeard);
    g.hint = '';
    g.flash = { text: '&#x2713; ' + t(first ? 'games.fret.firstTry' : 'games.fret.gotThere', { note: escHtml(p.note) }) };
    if (g.results.length >= FRET_ROUND){ fretFinish(g); return; }
    g.advancing = true;   // blocks a Skip press during this reveal, same guard as fretSkip's own
    fretRender();
    setTimeout(() => { if (fretGame === g && g.phase === 'play') fretNextPrompt(); }, 900);
    return;
  }
  micRecNoteLog(fretRec, { kind: 'wrong', midi, floorT: g.cooldownUntil }, recHeard);
  const heard = coachNoteName(midi);
  const d = p.m - midi;
  if (d % 12 === 0){
    g.hint = t('games.fret.hintOctave', {
      heard, string: fretStringName(p.s),
      dir: t(midi > p.m ? 'games.fret.higher' : 'games.fret.lower')
    });
  } else if (Math.abs(d) <= 9){
    const dir = t(d > 0 ? 'games.fret.up' : 'games.fret.down');
    g.hint = t(Math.abs(d) > 1 ? 'games.fret.hintNearPlural' : 'games.fret.hintNearSingular', { heard, n: Math.abs(d), dir });
  } else {
    g.hint = t('games.fret.hintFar', { heard, note: p.note });
  }
  fretRender();
}

function fretSkip(){
  const g = fretGame;
  // advancing: a correct-answer flash or an earlier Skip is already
  // counting down to the next prompt — a second press here would push a
  // phantom miss for an already-answered prompt and schedule a duplicate
  // fretNextPrompt.
  if (!g || g.phase !== 'play' || !g.prompt || g.advancing) return;
  const p = g.prompt;
  g.results.push(false);
  g.hint = t('games.fret.skipReveal', { fret: p.f, note: p.note, string: fretStringName(p.s) });
  g.cooldownUntil = performance.now() + 1600;
  g.attackT = 0;
  g.advancing = true;
  micRecNoteLog(fretRec, { kind: 'skip', midi: p.m, floorT: g.cooldownUntil });
  if (g.results.length >= FRET_ROUND){ fretFinish(g); return; }
  fretRender();
  setTimeout(() => { if (fretGame === g && g.phase === 'play') fretNextPrompt(); }, 1600);
}

function fretRender(){
  const body = document.getElementById('fret-body');
  if (!body || !fretGame) return;
  const g = fretGame;
  const pills = '<div class="fret-levels">' + FRET_GAME_LEVELS.map((L, i) =>
    `<button type="button" class="ts-btn${i === g.level ? ' active' : ''}" onclick="fretSetLevel(${i})">${L.labelKey ? t(L.labelKey) : L.label}</button>`
  ).join('') + '</div>';
  const dots = '<div class="fret-dots">' + Array.from({ length: FRET_ROUND }, (_, i) => {
    let cls = 'fret-dot';
    if (i < g.results.length) cls += g.results[i] ? ' hit' : ' miss';
    else if (i === g.results.length && g.phase === 'play') cls += ' cur';
    return `<span class="${cls}"></span>`;
  }).join('') + '</div>';
  const foot = coachFootHtml(true);   // this game records consented takes: the footer says so for a student who said yes

  if (g.phase === 'done'){
    const score = g.results.filter(Boolean).length;
    const msg = score >= 9 ? t('games.fret.done.great')
              : score >= 6 ? t('games.fret.done.good')
              : t('games.fret.done.keep');
    body.innerHTML = pills + dots +
      `<div class="fret-score">${gcIco('target')} ${t('games.fret.scoreLine', { score, total: FRET_ROUND })}</div>
       <div class="coach-tip">${msg}</div>
       <button type="button" class="coach-start" onclick="fretSetLevel(${g.level})">&#x21BB; ${t('games.common.playAgain')}</button>` + foot;
    return;
  }
  const p = g.prompt;
  const promptHtml = FRET_GAME_LEVELS[g.level].maxFret === 0
    ? t('games.fret.promptOpen', { string: '<strong>' + fretStringName(p.s) + '</strong>' })
    : t('games.fret.promptFind', { note: '<strong>' + escHtml(p.note) + '</strong>', string: '<strong>' + fretStringName(p.s) + '</strong>' });
  const statusHtml = g.flash
    ? `<div class="fret-flash">${g.flash.text}</div>`
    : g.hint
      ? `<div class="coach-note">${escHtml(g.hint)}</div>`
      : `<div class="fret-listen"><span class="coach-live-dot"></span>${t('games.fret.listening')}</div>`;
  /* The red label while a consented take runs: this screen is drawn again for every prompt and hint. */
  body.innerHTML = micRecNoteBadge('fret') + pills + dots +
    `<div class="fret-prompt">${promptHtml}</div>` + statusHtml +
    `<button type="button" class="tp-btn fret-skip" onclick="fretSkip()">${t('games.fret.skip')} &#x2192;</button>` + foot;
}

/* ════════════════════════════════════════════════════════════════════
   🎮 GAMES PANEL — the games' home (button beside ⚡ Daily 5, full-width
   panel like the Daily 5 one — deliberately NOT in the floating tools
   corner: that's for tools, this is for play).

   Hub view lists the games as cards; a game view renders the game with a
   "← All games" link. Any exit path (back, ✕, tuner opening, a Coach
   check starting) goes through gamesStopMic() so the mic never lingers.
   ════════════════════════════════════════════════════════════════════ */

/* The games live on their own page: #games in the URL, the browser Back button exits. The hub loads into the
   main column like Songs and My progress, and a running game fills that same column: the header and the rail stay on
   screen the whole time (Jonathan, 2026-12-30). See gamesSyncTopbar(). One of the EXPLORE_PAGES in app/shell.js. */
/* toggleGames() — the header button's handler — is defined in app.js, next
   to coachOpenLazy: the button is on the page before this file has loaded. */
function openGamesScreen(){
  const screen = document.getElementById('games-screen');
  if (!screen || !screen.hasAttribute('hidden')) return;
  /* Teacher-controlled access: if games are turned off for this student, don't
     open — even via a bookmarked #games hash (the button is already hidden). */
  if (typeof gamesAccessOn !== 'undefined' && !gamesAccessOn){
    if (location.hash === '#games') exitExploreHash(true);   // replace: Back must not reopen a page that is off
    return;
  }
  /* A Coach check or the tuner may still hold the mic (coachMicLive mutes
     site audio and its analyser would grade our game sounds) — evict both
     before anything under this overlay can make noise. */
  coachClose();
  coachEvictTuner();
  if (typeof closeTopPanels === 'function') closeTopPanels('games');
  screen.removeAttribute('hidden');
  if (typeof syncExploreNav === 'function') syncExploreNav();
  gamesMoreOpen = false;   // "More games" opens closed on every visit (GAMES_GROUPS)
  gamesShow('hub');
  /* Keyboard/screen-reader users: focus follows into the page (the Games region, which is named by its aria-label).
     gamesClosePanel hands focus back to the Games button. */
  screen.focus({ preventScroll: true });
}
/* `toPrevious`: Escape goes back to the page Games was opened from (exitOverlayHash, app.js; the "Main site"
   button is gone since 2026-12-20, the rail is the way out). Without it — closeTopPanels on the way to a set — it
   leaves for the lesson, as before. */
function closeGamesScreen(toPrevious){
  if (location.hash === '#games'){ toPrevious ? exitOverlayHash() : exitExploreHash(); return; }  // the router finishes the job
  gamesClosePanel();
}
function gamesClosePanel(){
  // Any hash change away from '#games' (e.g. tapping "Keep practicing" or "My
  // progress" while a standalone Coach check is running) fires this via the
  // hash router in app.js, whether or not the games screen was ever open.
  // Only tear down the mic when there's actually a games panel to close —
  // otherwise this silently kills an unrelated in-progress Coach check.
  const screen = document.getElementById('games-screen');
  if (!screen || screen.hasAttribute('hidden')) return;
  gamesStopMic(true);
  screen.setAttribute('hidden', '');
  const p = document.getElementById('games-panel');
  if (p) p.innerHTML = '';
  const btn = document.getElementById('games-btn');
  if (btn) btn.focus();   // return focus to where the page was opened
  gamesSyncTopbar(false);   // a hidden screen must not keep the running-game look (after Back from a running game)
}
/* No hashchange listener here — routeExploreHash() in app.js drives all four
   explore pages from one place. */

/* Stops every running game (mic or not — Chord Blitz has no mic but its
   clock must die too). Called by app.js when the tuner opens, and by
   coachStartCheck when a Coach check starts. A stopped game view is a
   dead UI (it says "listening" but the mic is gone), so the panel falls
   back to the hub. `keepPanel`: the caller (gamesShow, gamesClosePanel)
   replaces the panel itself right after, so the hub isn't drawn only to be
   thrown away. `keepGame`: the tuner opened from the rail beside a game (togglePopup, fab-tools.js): the game stops,
   and its own first screen comes back instead of the list, so "tune first" does not lose the student's place. Note
   Hunt has no such screen (it opens the mic at once): back to the list. The Tuning Simulator just stays. */
function gamesStopMic(keepPanel, keepGame){
  /* A "Turn on the microphone" panel still waiting (coach.js coachMicAsk)
     belongs to the start being left: give it up, and free the mic start for
     the next one. The games' own *Stop() reach coachMicOff() only once the
     mic is live. */
  coachMicAskCancel();
  /* Note Call (a class-activity drill, app.js) isn't a game, but it shares
     the mic and the same "someone else needs it / tab went to the
     background" exits, so it stops here too. */
  if (typeof ncStopAll === 'function') ncStopAll();
  /* The arcade script is several files that load one after another (the list is in app/boot.js). Every stop
     below is defined once coach-more.js (bcStop lives there) has run: it loads after every game part it calls
     (coach-chordcards.js and coach-noterunner.js hold cbStop, cdStop and nrStop).
     Until then no game can be running, so there is nothing more to stop; without this line the Tuner or Record
     pressed in that gap called ccStop() before its file had arrived. */
  if (typeof bcStop !== 'function') return;
  /* Open Chord Check's own screen comes back with the charts switch and the picked order as the student left them. */
  const ccKept = keepGame && gamesNow === 'cc' && cc && cc.mode === 'open' ? { own: cc.own, hideCharts: cc.hideCharts } : null;
  fretStop();
  ccStop();
  cbStop();
  shStop();
  rrStop();
  srStop();
  fzStop();
  rnStop();
  nrStop();
  cdStop();
  ntrStop();
  psStop();
  psgStop();
  pdStop();
  bcStop();
  if (typeof lmStop === 'function') lmStop();   // Loop Maker (coach-loopmaker.js)
  /* Backstop: every *Stop() above only releases the mic through its own
     micOn flag, so a state-tracking bug in any one of them (or a future
     game that forgets the pattern) could still leave window.coachMicLive
     stuck true — silently muting the metronome/demo audio for the rest of
     the session (see fab-tools.js metroClickAt()/startMetro()). This umbrella
     is called from every "leaving games/coach" path (tuner open, a Coach
     check starting, the games panel closing, tab backgrounded with the mic
     live — see gamesHideStop), so it's
     the single hard-to-miss place to force the flag straight if anything
     above missed it. coachMicOff() is itself idempotent/safe to call with
     nothing running. */
  if (window.coachMicLive) coachMicOff();
  const screen = document.getElementById('games-screen');
  const p = document.getElementById('games-panel');
  if (!keepPanel && screen && !screen.hasAttribute('hidden') && p &&
      GAMES_META.some(g => g.body && document.getElementById(g.body))){
    const g = keepGame && GAMES_META.find(x => x.key === gamesNow);
    if (g && g.setup && g.key !== 'fret'){
      gamesDraw(g, p);
      if (ccKept && cc && cc.mode === 'open'){ Object.assign(cc, ccKept); ccRenderSetup(); }
    }
    else gamesRenderHub(p);
  }
}

/* The Games screen has two looks, both beside the rail and under the header (Jonathan, 2026-12-20: "Games opens inside
   the site, header and rail stay"; 2026-12-30: "the games not opening in a totally new page so they are still within
   the site"):
   · the hub (the list of games) is an in-column page like Songs and My progress: .games-in-column, role="region",
     nothing to exit (the rail is the way out, Escape still goes back);
   · a game that is RUNNING fills the whole main column: .games-playing (styles.css), with one row on top, "All games"
     (back to the hub) and the game's name. It is a page, not a dialog: no aria-modal and no focus trap, because the
     rail and the header beside it stay usable. Until 2026-12-30 it covered the whole viewport.
   Every path that draws the hub or a game calls this (gamesRenderHub, gamesShow), so the language switch, a mic that
   went away and every back-to-the-hub path land on the right look. Shows or hides "All games" and the game's name,
   switches the two classes, and has the page's explore state (syncExploreNav, app/shell.js) follow. */
function gamesSyncTopbar(inGame){
  const b = document.getElementById('games-all-btn');
  if (b) b.hidden = !inGame;
  const screen = document.getElementById('games-screen');
  if (screen){
    screen.classList.toggle('games-playing', !!inGame);
    screen.classList.toggle('games-in-column', !inGame);
    if (!inGame) screen.classList.remove('games-framed');
  }
  if (!inGame){
    gamesNow = null;
    const name = document.getElementById('games-now');
    if (name) name.innerHTML = '';
  }
  if (typeof syncExploreNav === 'function') syncExploreNav();
}
/* What's Next? (GAMES_META 'fvnext'): its two modes, each a tip and a Start button that opens the Fretboard Animator
   in that mode: chord switching ('drill': two chords picked, or random ones) first, then the song quiz ('next'). */
function fvnSetup(){
  const body = document.getElementById('fvn-body');
  if (!body) return;
  const mode = (m, head, tip) => `<div class="cc-group"><div class="cc-group-title">${t(head)}</div><div class="coach-tip">${t(tip)}</div>
     <button type="button" class="coach-start" data-fvn="${m}">&#x25B6; ${t('games.fvn.start')}</button></div>`;
  body.innerHTML = mode('drill', 'games.fvn.drillHead', 'games.fvn.drillTip') + mode('next', 'games.fvn.songsHead', 'games.fvn.tip');   // chord switching first (Jonathan, 2026-12-18)
  body.querySelectorAll('[data-fvn]').forEach(b => b.addEventListener('click', () => { if (typeof fvLaunchGame === 'function') fvLaunchGame(b.dataset.fvn); }));
}
/* THE BUTTON FROM CHANGE UP (Jonathan, 2026-12-30: "a button each way"): its done screen's "Practice Am → Em with the fretboard" (coach-chords.js
   ccRenderDone) opens the drill on that switch, over the done screen, so Close comes back to it. Counted as an open of the practice game, as its
   card is. checks.mjs 1ge holds the view's doors to fvnSetup() and this one. */
const FVN_KEY = 'fvnext';
function fvnPractice(from, to){
  if (typeof countToolOpen === 'function') countToolOpen('game-' + FVN_KEY);
  if (typeof fvLaunchGame === 'function') fvLaunchGame('drill', [from, to]);
}
function gamesHeadHtml(title){
  return `<div class="games-game-head"><span class="games-game-title" role="heading" aria-level="3">${title}</span></div>`;
}

/* Single source of truth for the hub cards, each card's guitar / no-guitar
   mark AND each game's screen: `body` is the id its own code renders into (gamesShow
   builds it; gamesStopMic looks for it to know a game is on screen),
   `setup` starts it, `foot` adds the privacy footer under it, and `records`
   says that footer is on a screen that can record (micRecStart). Finger Gym
   shares Note Runner's #nr-body and engine but does not record. A game
   added here gets its screen and its stop path from this row alone.
   `guitar:true` = you need a real guitar in hand (mic-graded, or self-judged
   like Riff Roulette, or a play-along like Open Chord Practice); `guitar:false` = eyes + keyboard/tap only; `mic:true` =
   the mic grades it, so it needs a quiet room (always with guitar:true). Each
   card says which: "Needs a quiet room", "Grab your guitar" or "No guitar
   needed" (gamesNeedHtml(), checks.mjs 1ei). Which heading a game sits under,
   and its place there, is GAMES_GROUPS below. titleKey/descKey are resolved at
   render time in gamesRenderHub()'s card() — never here (this table is
   built once at load, so t() here would freeze one language in). */
/* One stroke icon per game, in the site's line-icon style — used BOTH on the
   hub card and in that game's heading, so the two can't drift apart. The cards
   size them at 2.25rem via .games-card-ico; the heading picks up the title's
   size. Emoji would render differently on every
   Chromebook and phone. */
const gIco = paths =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' +
  'style="width:1em;height:1em;vertical-align:-0.15em">' + paths + '</svg>';

const GAME_ICO = {
  // Note Hunt — a target: find the named note on the fretboard.
  fret:       gIco('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>'),
  // Change Up — repeat arrows: switch between two chords, over and over.
  cc:         gIco('<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
  // Power Chord Switch — the three dots of the power-chord shape, with a
  // slide arrow under the fretboard: the same shape, moved.
  power:      gIco('<path d="M4 4h16"/><circle cx="7" cy="9" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="1.7" fill="currentColor" stroke="none"/><circle cx="17" cy="13" r="1.7" fill="currentColor" stroke="none"/><path d="M3 20h18M6 17.5 3 20l3 2.5M18 17.5l3 2.5-3 2.5"/>'),
  // Strum Radar — signal waves picking up your strum.
  radar:      gIco('<circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><path d="M5 12a9.5 9.5 0 0 1 14 0"/>'),
  // Riff Roulette — a spinning wheel.
  roulette:   gIco('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M3 12h6.5M14.5 12H21"/>'),
  // Note Runner — a note travelling, speed lines behind it.
  noterunner: gIco('<circle cx="9" cy="17" r="3"/><path d="M12 17V4l7 2.5"/><path d="M2 9h3.5M2 13h2.5"/>'),
  // Note Runner: Fretboard — a neck with one note lit.
  fretrunner: gIco('<path d="M2 7h20M2 12h20M2 17h20"/><path d="M7 5v14M13 5v14M19 5v14"/><circle cx="10" cy="12" r="2.4" fill="currentColor" stroke="none"/>'),
  // Riff Runner — a running figure.
  runner:     gIco('<circle cx="15.5" cy="4.5" r="2"/><path d="M14 8.5 10.5 10.5l1.5 4-3 6"/><path d="M12 14.5l4 1 1.5 5"/><path d="M14 8.5 17.5 10l3 2.5"/><path d="M10.5 10.5 6.5 12"/>'),
  // Finger Gym: The Ladder — four steps climbing, one per finger.
  fingergym:  gIco('<path d="M3 20h4v-4h4v-4h4V8h4V4"/><circle cx="5" cy="17.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="13.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="13" cy="9.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="17" cy="5.5" r="1.2" fill="currentColor" stroke="none"/>'),
  // Chord Blitz — a lightning bolt (speed round).
  blitz:      gIco('<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>'),
  // Fret Zap — a fretboard with one fret lit up: name that note, fast.
  fretzap:    gIco('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>'),
  // Strum Hero — down-strum and up-strum arrows, as they're written in music.
  strum:      gIco('<path d="M8 4v14M8 18l-3-3M8 18l3-3"/><path d="M16 20V6M16 6l-3 3M16 6l3 3"/>'),
  // Chord Detective — headphones: identify the chord by ear, no diagram shown.
  detective:  gIco('<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/>'),
  // Name That Riff — an audio waveform: hear the riff, name the song.
  riffid:     gIco('<path d="M4 14v-4M8 17v-10M12 19v-14M16 17v-10M20 14v-4"/>'),
  // Pentatonic Simon — a 4-pad call-and-response grid.
  simon:      gIco('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
  // Pentatonic Simon Guitar Hero — the same pad grid, but the fourth pad is
  // a waveform: this one answers back through the mic.
  simonguitar: gIco('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M13 17.5v3M16 14.5v9M19 16.5v5M21.8 18.5v1"/>'),
  // Pattern Detective — a magnifying glass over a down-strum arrow: inspect
  // the written bar, judge whether what you heard matches it.
  patterndet: gIco('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 21 21"/><path d="M10.5 7v7M10.5 14l-2.2-2.2M10.5 14l2.2-2.2"/>'),
  // What's Next? — a neck with a dot about to land.
  fvnext:     gIco('<path d="M3 15l9-5 9 5"/><path d="M3 15v3M21 15v3M7.5 12.5v3M12 10v3M16.5 12.5v3"/><circle cx="12" cy="5" r="2" fill="currentColor" stroke="none"/>'),
  // Loop Maker — a loop with a play mark in it.
  loopmaker:  gIco('<path d="M20 8a9 9 0 1 0 1 5"/><path d="M21 3v5h-5"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'),
  // Tuning Simulator — a tuner's tick marks with its needle at the centre.
  tuningsim:  gIco('<path d="M3 18a9 9 0 0 1 18 0"/><path d="M12 18l4-7"/><path d="M12 6V4M5.5 8.5 4 7M18.5 8.5 20 7"/><circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none"/>'),
  // Build-a-Chord — a fretboard grid with finger dots being placed.
  buildchord: gIco('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 12h18"/><circle cx="6" cy="8" r="1.8" fill="currentColor" stroke="none"/><circle cx="18" cy="16" r="1.8" fill="currentColor" stroke="none"/>'),
};

/* The order here is NOT the order on the Games page: GAMES_GROUPS (after this
   table) sets that. Open Chord Practice ('fvnext', once Open Chord Switch) is first on the page, its test Open Chord Check
   ('cc', called Change Up in these files' comments) beside it, then Power Chord Switch (Jonathan, 2026-12-30). */
const GAMES_META = [
  /* Power Chord Switch runs Change Up's engine (ccSetup('power')) and shares
     its #cc-body, as Finger Gym shares Note Runner's #nr-body. */
  { key:'power',    cls:'gc-power',    ico:GAME_ICO.power,      titleKey:'games.pw.title',    guitar:true, mic:true,  descKey:'games.pw.desc',
    body:'cc-body', setup:() => ccSetup('power') },
  { key:'fret',     cls:'gc-hunt',     ico:GAME_ICO.fret,       titleKey:'games.fret.title',  guitar:true, mic:true,  descKey:'games.fret.desc',
    body:'fret-body', setup:() => fretStart() },
  { key:'cc',       cls:'gc-change',   ico:GAME_ICO.cc,         titleKey:'games.cc.title',    guitar:true, mic:true,  descKey:'games.cc.desc',
    body:'cc-body', setup:() => ccSetup() },
  { key:'radar',   cls:'gc-radar',    ico:GAME_ICO.radar,      titleKey:'games.radar.title', guitar:true, mic:true,  descKey:'games.radar.desc',
    body:'sr-body', setup:() => srSetup() },
  { key:'roulette', cls:'gc-roulette', ico:GAME_ICO.roulette,   titleKey:'games.rr.title',    guitar:true,  descKey:'games.rr.desc',
    body:'rr-body', setup:() => rrSetup() },
  { key:'noterunner', cls:'gc-noterun', ico:GAME_ICO.noterunner, titleKey:'games.nr.title',   guitar:true, mic:true,  descKey:'games.nr.desc',
    body:'nr-body', setup:() => nrSetup(), foot:true, records:true },
  { key:'fingergym', cls:'gc-fingergym', ico:GAME_ICO.fingergym, titleKey:'games.fg.title',    guitar:true, mic:true,  descKey:'games.fg.desc',
    body:'nr-body', setup:() => fgSetup(), foot:true },
  /* Note Runner: Fretboard (coach-fretrunner.js) shares Note Runner's #nr-body too. */
  { key:'fretrunner', cls:'gc-fretrun', ico:GAME_ICO.fretrunner, titleKey:'games.fb.title', guitar:true, mic:true,  descKey:'games.fb.desc',
    body:'nr-body', setup:() => fbSetup(), foot:true },
  { key:'simonguitar', cls:'gc-simonguitar', ico:GAME_ICO.simonguitar, titleKey:'games.psg.title', guitar:true, mic:true, descKey:'games.psg.desc',
    body:'psg-body', setup:() => psgSetup() },
  /* What's Next? opens the Fretboard Animator's game file (loaded on demand when Start is pressed):
     first a chord-switching drill that gets faster each round, then a class song that stops before
     each chord change. Its screen here is only a tip and the Start button (fvnSetup): the game itself
     is the animator, which fills the same column. guitar:true (Jonathan, 2026-12-30): the drill is played on a guitar; no mic listens. */
  { key:'fvnext', cls:'gc-fvnext', ico:GAME_ICO.fvnext, titleKey:'games.fvn.title', guitar:true, descKey:'games.fvn.desc',
    body:'fvn-body', setup:() => fvnSetup() },
  /* Tuning Simulator is a page of its own (tuning-sim.html), shown here in a frame (simFrameHtml, app/shell.js), so it
     has no body or setup. A link to it in a step's text opens the same frame over the step (simOpen). */
  { key:'tuningsim', cls:'gc-tuningsim', ico:GAME_ICO.tuningsim, titleKey:'games.ts.title',  guitar:false, descKey:'games.ts.desc',
    href:'tuning-sim.html' },
  { key:'runner',   cls:'gc-runner',   ico:GAME_ICO.runner,     titleKey:'games.riff.title',  guitar:false, descKey:'games.riff.desc',
    body:'rn-body', setup:() => rnSetup() },
  { key:'blitz',    cls:'gc-blitz',    ico:GAME_ICO.blitz,      titleKey:'games.cb.title',    guitar:false, descKey:'games.cb.desc',
    body:'cb-body', setup:() => cbSetup() },
  { key:'fretzap',  cls:'gc-fretzap',  ico:GAME_ICO.fretzap,    titleKey:'games.fz.title',    guitar:false, descKey:'games.fz.desc',
    body:'fz-body', setup:() => fzSetup() },
  { key:'strum',    cls:'gc-strum',    ico:GAME_ICO.strum,      titleKey:'games.sh.title',    guitar:false, descKey:'games.sh.desc',
    body:'sh-body', setup:() => shSetup() },
  { key:'detective', cls:'gc-detective', ico:GAME_ICO.detective, titleKey:'games.cd.title',   guitar:false, descKey:'games.cd.desc',
    body:'cd-body', setup:() => cdSetup() },
  { key:'riffid',   cls:'gc-riffid',   ico:GAME_ICO.riffid,     titleKey:'games.ntr.title',   guitar:false, descKey:'games.ntr.desc',
    body:'ntr-body', setup:() => ntrSetup() },
  { key:'simon',    cls:'gc-simon',    ico:GAME_ICO.simon,      titleKey:'games.ps.title',    guitar:false, descKey:'games.ps.desc',
    body:'ps-body', setup:() => psSetup() },
  { key:'patterndet', cls:'gc-patterndet', ico:GAME_ICO.patterndet, titleKey:'games.pd.title', guitar:false, descKey:'games.pd.desc',
    body:'pd-body', setup:() => pdSetup() },
  { key:'buildchord', cls:'gc-buildchord', ico:GAME_ICO.buildchord, titleKey:'games.bc.title', guitar:false, descKey:'games.bc.desc',
    body:'bc-body', setup:() => bcSetup() },
  /* Loop Maker: four chords and a beat to play along with. No mic and no score. */
  { key:'loopmaker', cls:'gc-loopmaker', ico:GAME_ICO.loopmaker, titleKey:'games.lm.title', guitar:true, descKey:'games.lm.desc',
    body:'lm-body', setup:() => lmSetup() },
];

/* The Games page, grouped by what each game teaches (chord switching, rhythm
   and tempo, finger strength, the notes on the low E and A strings). Display
   only: a game's key, saves and screen do not depend on where it sits. Each
   GAMES_META key is in exactly one group, in the order shown; a new game
   goes in one of these lists (checks.mjs 1ei fails until it does). The
   `fold` group is "More games": a <details> that opens closed on every visit
   to the Games page (openGamesScreen resets gamesMoreOpen) and stores
   nothing. Within one visit it stays as the student left it, so "All games"
   from a game in it comes back to it open. Opening a game never needs the
   fold: gamesShow(key) works from anywhere. */
const GAMES_GROUPS = [
  { key:'chords',  headKey:'games.hub.groupChords',  games:['fvnext', 'cc', 'power', 'loopmaker'] },
  { key:'rhythm',  headKey:'games.hub.groupRhythm',  games:['radar', 'strum', 'patterndet'] },
  { key:'fingers', headKey:'games.hub.groupFingers', games:['fingergym'] },
  { key:'notes',   headKey:'games.hub.groupNotes',   games:['noterunner', 'fretrunner', 'fret', 'fretzap'] },
  { key:'more',    headKey:'games.hub.groupMore',    fold:true,
    games:['roulette', 'simonguitar', 'simon', 'tuningsim', 'runner', 'blitz', 'detective', 'riffid', 'buildchord'] },
];
let gamesMoreOpen = false;
function gamesOnMoreToggle(details){ gamesMoreOpen = details.open; }
/* The hub's headings and card grids, from GAMES_GROUPS. `card` draws one
   GAMES_META row. One heading markup for every group: the fold's heading sits
   INSIDE its <summary> (as the Completed fold's module name does, check 1da),
   because a heading role ON the summary would hide the control. */
function gamesHubGroupsHtml(card){
  const head = label => `<span class="games-section-head" role="heading" aria-level="3">${label}</span>`;
  return GAMES_GROUPS.map(gr => {
    const list = gr.games.map(k => GAMES_META.find(g => g.key === k)).filter(Boolean);
    const grid = `<div class="games-grid">${list.map(card).join('')}</div>`;
    if (gr.fold){
      return `<details class="games-more" data-group="${gr.key}" ${gamesMoreOpen ? 'open' : ''} ontoggle="gamesOnMoreToggle(this)">
       <summary class="games-more-summary">${head(t(gr.headKey, { n: list.length }))}</summary>
       ${grid}
     </details>`;
    }
    return `<div class="games-group" data-group="${gr.key}">${head(t(gr.headKey))}${grid}</div>`;
  }).join('');
}

/* Card chip for a game's best score. Prefers the all-time best persisted in
   the student's progress doc ("best") over this browser session's high
   ("best today") — a returning student should see their real record, not a
   blank slate. Session can still win in dev bypass / signed-out, where
   nothing persists. */
function gamesBestChip(allTime, today, unit){
  const v = Math.max(allTime || 0, today || 0);
  if (!v) return '';
  const label = (allTime || 0) >= v ? t('games.common.best') : t('games.common.bestToday');
  return `<span class="games-card-best">${gcIco('trophy')} ${label}: ${v}${unit || ''}</span>`;
}

/* Arcade meta-layer: XP + a daily goal + a streak of its own — separate from
   any one game's own record (Riff Roulette keeps its bespoke games.rr streak
   untouched) and from the site-wide practice streak in app.js. Lives in
   games.meta, inside the games save category (already in
   LOAD_DEPENDENT_SAVE_KEYS, so no new Firestore plumbing). Uses app.js's
   dayStr() — the student's local calendar day, same as the site-wide streak
   — not the UTC date the per-game "at" fields use, since a streak has to
   agree with the day the student actually experienced. Weekends never
   break it (arcadeStreakContinues below).
   Call once per finished round, win or not: flat base XP for playing, plus
   a small bonus for a new personal best. Skipped in dev bypass, same as
   every other games.* write (Firestore rejects that uid) and
   bumpPracticeStreak. */
/* The arcade's way to the day-streak rule (dayStreakContinues / dayStreakAlive, app/boot.js). The arcade parts load
   on first use, after the page: a tab still running the page from before the weekend-streak change (2026-11-13) can
   load these parts from the new cache while it waits to reload, and that page has no such helpers. Then this falls
   back to the old rule, "the last day was yesterday", exactly as before the change, until the reload, instead of
   throwing (a throw in awardArcadeXp came before saveGames and lost the round's XP). The ONE "yesterday" copy
   checks.mjs 1dj allows. */
function arcadeStreakContinues(lastDay, today){
  if (typeof dayStreakContinues === 'function') return dayStreakContinues(lastDay, today);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return lastDay === dayStr(y);
}
function arcadeStreakAlive(lastDay, today){
  if (typeof dayStreakAlive === 'function') return dayStreakAlive(lastDay, today);
  return lastDay === today || arcadeStreakContinues(lastDay, today);
}
const ARCADE_XP_BASE = 10, ARCADE_XP_BEST_BONUS = 5, ARCADE_DAILY_XP_GOAL = 30;
function awardArcadeXp(gotNewBest){
  if (!currentUser || isLookOnlyUser()) return;
  const today = dayStr(new Date());
  const m = games.meta || (games.meta = { xp: 0, xpToday: 0, xpDay: null, streak: { count: 0, lastDay: null } });
  if (m.xpDay !== today){ m.xpToday = 0; m.xpDay = today; }
  const gained = ARCADE_XP_BASE + (gotNewBest ? ARCADE_XP_BEST_BONUS : 0);
  m.xp = (m.xp || 0) + gained;
  m.xpToday += gained;
  if (m.streak.lastDay !== today){
    m.streak.count = arcadeStreakContinues(m.streak.lastDay, today) ? (m.streak.count || 0) + 1 : 1;
    m.streak.lastDay = today;
  }
  saveGames();
}

/* Meta bar shown above the hub sections: today's XP toward the daily goal,
   plus the arcade streak once it's alive (today or still winnable — same
   "alive" rule as rrStreakAlive). */
function gamesMetaBarHtml(){
  const m = (typeof games !== 'undefined' && games && games.meta) || null;
  const today = dayStr(new Date());
  const xpToday = (m && m.xpDay === today) ? (m.xpToday || 0) : 0;
  const pct = Math.min(100, Math.round(100 * xpToday / ARCADE_DAILY_XP_GOAL));
  const goalMet = xpToday >= ARCADE_DAILY_XP_GOAL;
  let streakChip = '';
  if (m && m.streak && m.streak.count > 1 && m.streak.lastDay){
    const alive = arcadeStreakAlive(m.streak.lastDay, today);
    if (alive) streakChip = `<span class="games-meta-streak">${gcIco('flame')} ${t('games.meta.streak', { n: m.streak.count })}</span>`;
  }
  return `
    <div class="games-meta-bar">
      <div class="games-meta-goal">
        <span class="games-meta-label">${goalMet ? t('games.meta.goalMet') : t('games.meta.xpToday', { xp: xpToday, goal: ARCADE_DAILY_XP_GOAL })}</span>
        <div class="games-meta-bar-track"><div class="games-meta-bar-fill" style="width:${pct}%"></div></div>
      </div>
      ${streakChip}
    </div>`;
}

/* A card's "what you need" tag: a mic game says it needs a quiet room (the mic
   hears the room too, and the classroom is loud), a guitar game with no mic
   (Riff Roulette, Open Chord Practice, Loop Maker) says grab your guitar, the rest need no guitar. */
function gamesNeedHtml(g){
  if (g.mic) return `<span class="games-card-need games-card-need--guitar">${gcIco('mic')} ${t('games.hub.needsQuiet')}</span>`;
  if (g.guitar) return `<span class="games-card-need games-card-need--guitar">${gcIco('guitar')} ${t('games.hub.sectionGuitar')}</span>`;
  return `<span class="games-card-need">${t('games.hub.sectionNoGuitar')}</span>`;
}

function gamesRenderHub(p){
  gamesSyncTopbar(false);
  const saved = (typeof games !== 'undefined' && games) || {};
  let ccBest = 0;
  try {
    for (const pr of CC_PROGRESSIONS){
      for (let ri = 0; ri < CC_RATES.length; ri++){
        ccBest = Math.max(ccBest, parseInt(sessionStorage.getItem(ccBestKey(pr, ri)), 10) || 0);
      }
    }
  } catch(e){}
  const ccChip = gamesBestChip(saved.cc && saved.cc.bestBpm, ccBest, ' BPM');
  let pwBest = 0;
  try {
    for (const pr of CC_POWER_PROGRESSIONS){
      for (let ri = 0; ri < CC_RATES.length; ri++){
        pwBest = Math.max(pwBest, parseInt(sessionStorage.getItem(ccBestKey(pr, ri)), 10) || 0);
      }
    }
  } catch(e){}
  const pwChip = gamesBestChip(saved.pw && saved.pw.bestBpm, pwBest, ' BPM');
  let cbBest = 0;
  try {
    for (const d of CB_DECKS){
      cbBest = Math.max(cbBest,
        parseInt(sessionStorage.getItem(cbBestKey(d.id, 'name')), 10) || 0,
        parseInt(sessionStorage.getItem(cbBestKey(d.id, 'spot')), 10) || 0);
    }
  } catch(e){}
  const cbChip = gamesBestChip(cbSavedBest(saved), cbBest);
  let fzBest = 0;
  try {
    for (const d of FZ_DECKS){
      fzBest = Math.max(fzBest, parseInt(sessionStorage.getItem(fzBestKey(d.id)), 10) || 0);
    }
  } catch(e){}
  const fzChip = gamesBestChip(saved.fz && saved.fz.best, fzBest);
  let shBest = 0, shAllTime = 0;
  for (const pat of SH_PATTERNS){
    const b = shBestRead(pat.id);
    if (b) shBest = Math.max(shBest, b.score);
    // games.sh is keyed by pattern id (shFinish saves games.sh[pat.id].best),
    // not a single top-level .best — read the same shape it's written in.
    const sb = saved.sh && saved.sh[pat.id] && saved.sh[pat.id].best;
    if (sb) shAllTime = Math.max(shAllTime, sb);
  }
  const shChip = gamesBestChip(shAllTime, shBest);
  let srBest = 0, srAllTime = 0;
  for (const pat of SH_PATTERNS){
    const b = srBestRead(pat.id);
    if (b) srBest = Math.max(srBest, b.acc);
    const sb = saved.sr && saved.sr[pat.id] && saved.sr[pat.id].best;
    if (sb) srAllTime = Math.max(srAllTime, sb);
  }
  const srChip = gamesBestChip(srAllTime, srBest, '%');
  const fretChip = saved.fret && saved.fret.best
    ? `<span class="games-card-best">${gcIco('trophy')} ${t('games.fret.bestChip', { best: saved.fret.best, total: FRET_ROUND })}</span>` : '';
  let rrChip = '';
  const rrG = (typeof games !== 'undefined' && games && games.rr) || null;
  if (rrStreakAlive(rrG)){
    rrChip = `<span class="games-card-best">${gcIco('flame')} ${t('games.rr.streakChip', { n: rrG.streak })}</span>`;
  } else {
    let rrPts = 0, rrDay = '';
    try {
      rrPts = parseInt(sessionStorage.getItem('rrPts'), 10) || 0;
      rrDay = sessionStorage.getItem('rrDay') || '';
    } catch(e){}
    if (rrPts > 0 && rrDay === rrDayStr(new Date())) rrChip = `<span class="games-card-best">${gcIco('star')} ${t('games.rr.pointsToday', { n: rrPts })}</span>`;
  }
  let rnBest = 0;
  for (const sg of RN_SONGS){
    const b = rnBestSession(sg.id);
    if (b) rnBest = Math.max(rnBest, b.acc);
  }
  let rnAllTime = 0;
  if (saved.rn && saved.rn.songs){
    for (const id in saved.rn.songs) rnAllTime = Math.max(rnAllTime, saved.rn.songs[id].acc || 0);
  }
  const rnChip = gamesBestChip(rnAllTime, rnBest, '%');
  let nrSess = 0;
  for (let i = 0; i < NR_LEVELS.length; i++) nrSess = Math.max(nrSess, nrBestSession(i));
  let nrAllTime = 0;
  if (saved.nr && saved.nr.levels){
    for (const k in saved.nr.levels) nrAllTime = Math.max(nrAllTime, saved.nr.levels[k] || 0);
  }
  const nrChip = gamesBestChip(nrAllTime, nrSess, '%');
  const fgChip = gamesBestChip(fgTopBpm(true), fgTopBpm(false), ' BPM');
  let cdBest = 0;
  try {
    for (const d of CD_DECKS){
      cdBest = Math.max(cdBest, parseInt(sessionStorage.getItem(cdBestKey(d.id)), 10) || 0);
    }
  } catch(e){}
  const cdChip = gamesBestChip(cdSavedBest(saved), cdBest);
  let ntrBest = 0;
  try { ntrBest = parseInt(sessionStorage.getItem('ntrBest'), 10) || 0; } catch(e){}
  const ntrChip = gamesBestChip(saved.ntr && saved.ntr.best, ntrBest);
  let psBest = 0;
  try { psBest = parseInt(sessionStorage.getItem('psBest'), 10) || 0; } catch(e){}
  const psChip = gamesBestChip(saved.ps && saved.ps.best, psBest);
  let psgBest = 0;
  try { psgBest = parseInt(sessionStorage.getItem('psgBest'), 10) || 0; } catch(e){}
  const psgChip = gamesBestChip(saved.psg && saved.psg.best, psgBest);
  let pdBest = 0;
  try { pdBest = parseInt(sessionStorage.getItem('pdBest'), 10) || 0; } catch(e){}
  const pdChip = gamesBestChip(saved.pd && saved.pd.best, pdBest);
  let bcBest = 0;
  try {
    for (const d of BC_DECKS){
      bcBest = Math.max(bcBest, parseInt(sessionStorage.getItem(bcBestKey(d.id)), 10) || 0);
    }
  } catch(e){}
  const bcChip = gamesBestChip(saved.bc && saved.bc.best, bcBest);
  /* Per-game best chips, keyed by game. */
  const chips = { fret:fretChip, cc:ccChip, power:pwChip, blitz:cbChip, fretzap:fzChip, strum:shChip, radar:srChip, roulette:rrChip, runner:rnChip, noterunner:nrChip, fingergym:fgChip, detective:cdChip, riffid:ntrChip, simon:psChip, simonguitar:psgChip, patterndet:pdChip, buildchord:bcChip };
  const card = g => `
       <button type="button" class="games-card ${g.cls}" onclick="gamesOpenGame('${g.key}')">
         <span class="games-card-ico">${g.ico}</span>
         <span class="games-card-title">${t(g.titleKey)}</span>
         <span class="games-card-desc">${t(g.descKey)}</span>
         <span class="games-card-foot">${gamesNeedHtml(g)}${chips[g.key] || ''}</span>
       </button>`;
  p.innerHTML =
    `<div class="games-tagline">${t('games.hub.tagline')}</div>
     ${gamesMetaBarHtml()}
     ${gamesHubGroupsHtml(card)}
     ${coachFootHtml()}`;
}

/* The key of the game on screen, null on the list (gamesDraw, gamesSyncTopbar). */
let gamesNow = null;
/* One game's first screen: its name in the row beside "All games", its own panel under it. A page that still runs the
   index.html from before that row (a tab waiting for its update reload) has no #games-now: the name goes in the panel,
   where it used to be. */
function gamesDraw(g, p){
  gamesSyncTopbar(true);
  gamesNow = g.key;
  const screen = document.getElementById('games-screen');
  if (screen) screen.classList.toggle('games-framed', !!g.href);
  const name = document.getElementById('games-now'), head = gamesHeadHtml(g.ico + ' ' + t(g.titleKey));
  if (name) name.innerHTML = head;
  if (g.href){
    p.innerHTML = (name ? '' : head) + simFrameHtml(g.href);
    simFrameWire(p, () => closeGamesScreen(true));
    return;
  }
  p.innerHTML = (name ? '' : head) + `<div id="${g.body}"></div>` + (g.foot ? coachFootHtml(g.records) : '');
  g.setup();
}
function gamesShow(view){
  gamesStopMic(true);
  const p = document.getElementById('games-panel');
  if (!p) return;
  if (view === 'hub'){
    gamesRenderHub(p);
    return;
  }
  const g = GAMES_META.find(x => x.key === view);
  if (!g) return;
  /* A page from before the frame (app/shell.js without simFrameHtml, waiting for its update reload): the old way. */
  if (g.href && typeof simFrameHtml !== 'function'){ location.href = g.href; return; }
  gamesDraw(g, p);
}
/* A game opened by the student (a hub card): one usage count (app/save.js countToolOpen), then the game. Kept apart
   from gamesShow, which the hub, the language switch and a mic that went away also call. */
function gamesOpenGame(key){
  if (typeof countToolOpen === 'function' && GAMES_META.some(x => x.key === key)) countToolOpen('game-' + key);
  gamesShow(key);
}

/* Language switch while the games screen is open: everything here is built
   at render time through t(), so re-render. Mid-game state can't survive an
   innerHTML rebuild, so any open game returns to the hub (which also stops
   the mic via gamesShow → gamesStopMic) — switching language mid-round is
   rare, and a report card stuck in the old language would be worse. */
window.addEventListener('gc-langchange', function(){
  const screen = document.getElementById('games-screen');
  if (screen && !screen.hasAttribute('hidden')) gamesShow('hub');
});

