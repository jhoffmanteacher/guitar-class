---
paths:
  - "live-quiz.js"
  - "live-quiz-teacher.js"
  - "live-changes.js"
  - "live-hilo.js"
  - "live-saw.js"
  - "live-strum.js"
  - "live-spot.js"
  - "i18n.js"
---

## Live quiz — the whole-class game

`live-quiz.js` holds the quiz bank and the student overlay; the teacher's
projected stage (`?teacher=true` → **Live quiz**), its control strip and Preview are in `live-quiz-teacher.js`
(split off it on 2026-11-25, loaded right after it wherever it loads). One game runs at a time, in
`liveQuiz/current` (+ an `answers/{uid}` subcollection).

- **The teacher is the only judge — for `mc` quizzes.** The bank has no answer
  key for those; Jonathan marks the correct choice at reveal. Deliberate: the
  stage is on the classroom projector.
- **The app scores every `type:'fret'` quiz itself**, because the answer is a
  fact of the fretboard: the three Fretboard tap quizzes and "Find the power
  chord" (2026-11-10, Jonathan). Only `mc` quizzes are judged by the teacher.
  The teacher picks a target from the strip; the app scores the round when
  Reveal is pressed, from `LQ_NATURALS` (a note quiz) or `lqPcRootAt()` (a
  `power:true` quiz).
  - "Find the power chord" (`pc-find`, `power:true`): the target is a chord's
    root (`target.note`, ♯ spelling, e.g. `'F♯'`), the strip offers
    E5 F5 F♯5 G5 A5 B5 C5 D5 on the low E and A strings (`rootStrings`; the
    BOARD is `strings`, all six, high E on top and low E at the bottom,
    Jonathan 2026-11-13, so a tap on another string is just a wrong answer), and every fret in
    `LQ_PC_FIND_FRETS` (0–12, an unconfirmed default) that is the root
    counts. F♯ is NOT in `LQ_NATURALS`: adding it there would put an F♯
    button into the three note quizzes. The stage reveal also draws the
    chord's chart box (`lqPcShape()`), after Reveal only.
  - "Name the power chord" (`pc-name`, `type:'pcname'`, 2026-11-11) is the
    app's too: the question is a chord box (`lqPcShape()`), the student taps
    one of eight fixed names E5 … D5 (`lqPcNames()`), the answer id is the
    name, scored at Reveal from `lqPcNameOf(target)`. The pool is 14 shapes,
    roots on frets `LQ_PC_NAME_FRETS` (1–10, an unconfirmed default) on low E
    and A. `target` is `{string, fret}` and NEVER the name: the doc first holds
    the name at Reveal (`correct`). The strip has Low E / A / Both chips and
    one Random shape button, never a name or shape button.
  - **The stage shows the chord box as the prompt on a Name question.** It is
    the one diagram on the stage before Reveal, and it is safe only because
    it carries no name: no `label` to `chordDiagramSVG`, and
    `gdChordAriaLabel` names strings and frets only. `checks.mjs` 1cu renders
    the stage and strip for all 14 shapes (lobby, question, every student
    answered) and fails on the name as a token. Don't add a caption, title or
    aria-label with the chord in it.
  - A new question type needs a sibling in every `lqType()` branch: student
    question + reveal, stage question + reveal, `lqTallyRows`,
    `lqPaintControls` (lobby / question / reveal), its Reveal writer,
    `lqTeacherEnd`'s wording, and checks 1f, 1cb and 1cm (re-pin both).
  - The stage never shows the board with a marker (stage rule below); the
    strip shows one Reveal button, never the fret.
  - Answer ids are `'<string>:<fret>'`; octaves both count (`correctIds`).
  - The board is the app's `fgBoardSvg(sid, kind, opts)` (`app/drills.js`) behind a `typeof`
    guard. The fret UI only ever renders on `index.html`, never on a Journey
    page.
- **"Hear the chord change"** (`changes`, `type:'changes'`, Jonathan 2026-11-20; its own file, `live-changes.js`,
  loaded after `live-quiz.js` on index.html only, every call into it behind a `typeof` guard). The CONSOLE plays a
  section of Sweet Child, "the cure" or Watchtower (the sections and chord changes of the power-chord cards ca-33 /
  ca-30 / ca-29, the fast full mix) or Stand By Me (the open-chord card ca-77, its one file) on the room speakers
  (his call); each student presses the space bar at each chord change; a press
  counts from 0 to 0.5 s after the change (his call), plus `LQ_CC_EARLY` 0.1 s for timing error. The console puts
  the song on the database's clock (`cc.clk` pings, `cc.t0`); each Chromebook times its own presses against that
  and writes ONE `choice` "cc:caught/changes/extra" when the section is over (fits the answer rule; NO rules change);
  Reveal fires itself 2.5 s after the song stops (`lqTeacherRevealChanges`, points `1000 x (caught - extra) /
  changes`, capped at the console's own count). The console's song stops on every way out (Reveal, End, Clear,
  Exit preview, a new round, leaving the view in `setTeacherView`). After any change to it, its branches here, or
  the four cards' sections / chords / beat maps: `node tools/live-changes-sim.mjs` (checks.mjs 1ey runs it and pins
  36 sections, 502 changes).
  - **Only students who joined count** (2026-11-23): a page sends its result only when the game screen was open on it
    at some moment of the game (`lqCcJoinedId`) or the student pressed this round; one who dismissed the invite and
    never opened it sends nothing, so adds nothing to `players` or "% caught". A student who joined and pressed
    nothing still sends 0 caught.
  - **The clock survives a reload** (2026-11-23): the best clock gap is kept in sessionStorage (`lq-cc-clock`, per
    game, on the wall clock); the console writes no `cc.clk` after `t0`, so without it a page reloaded mid-song read
    its clock off by the age of the last stamp. Cleared on sign-out (`lqCcReset`). A NEW tab mid-song still has only
    the stale stamp. checks 1di and 1cm paint this game's stage and run its Reveal writer.
  - **A console reload mid-song is re-scored** (Jonathan, 2026-12-03: "re-score"): pagehide keeps where the song had
    got to (`lq-cc-heard`, sessionStorage, `left: true`); the reloaded console writes `cut` there, as Stop the song
    does, so each Chromebook scores only the changes heard, and it reveals by itself `LQ_CC_SEND_MS + LQ_CC_GRACE_MS`
    later. No place kept (a new tab): Stop the song cuts at the wall clock's guess (now - t0) and reveals as above.
- **"Higher or lower?"** (`hilo`, a `hilo:true` flag on a plain two-choice quiz, Jonathan 2026-11-24; its own file,
  `live-hilo.js`, loaded after `live-changes.js` on index.html only, every call into it behind a `typeof` guard). The
  CONSOLE plays two piano notes on the room speakers (real Salamander Grand recordings in `vendor/salamander-piano/`,
  CC BY 3.0, console only); students tap Higher or Lower for the second one. It is the one `mc` quiz the app scores:
  at Reveal (`lqTeacherRevealHilo` -> `lqTeacherReveal`).
  - **The pair is NEVER in `liveQuiz/current`** (`target` stays null; the doc is public). The console keeps it in memory
    (`lqHlRound`, keyed by session and question) and in no storage key. A console reload mid-round forgets it: the
    strip then shows the plain "Mark the correct answer" buttons for that round and Reveal does nothing by itself.
  - Variety: each round is a new pair; the size (1 to 12 semitones) does not repeat within the last two rounds, the
    direction never runs four the same way, both notes stay C3 to C6; the strip's Mixed / Close / Medium / Wide chips
    pick the sizes. The first note sounds `LQ_HL_LEAD` after the question opens so the games' music (`quiet:true`) has
    faded.
  - The strip is on the projector: it never names a note or a size. `speedBonus:false` stays (the sound comes after
    the question opens). After any change to it, its `hilo` branches here, the piano files or the `lq.*.hilo` strings:
    `node tools/live-hilo-sim.mjs` (checks.mjs 1ez runs it and pins 20,000 pairs).
- **"Which strum is it?"** (`strum`, a `strum:true` flag on a four-choice mc quiz, Jonathan 2026-12-03; its own file,
  `live-strum.js`, loaded after `live-saw.js`, every call behind a `typeof` guard). The CONSOLE plays two bars of one
  strum pattern on an A5 power chord at 80 BPM with a click; the four patterns sit on every screen as A to D strips
  (`target.opts`, the round's four, written to the doc: they are the question, not the answer). Scored at Reveal like
  `hilo` (`lqTeacherRevealStrum` -> `lqTeacherReveal`). Mixed / Close chips; Close picks the three patterns nearest the
  played one (`lqSmDiff`).
  - **Which of the four played is NEVER in `liveQuiz/current`**: the console keeps it in memory (`lqSmRound`, keyed by
    session and question); a reload falls back to the mark buttons, as `hilo` does.
  - The pool (`LQ_SM_PATTERNS`, 8) comes from the site's own strum patterns; the played one never repeats the last
    round, the answer letter never runs three the same. `node tools/live-strum-sim.mjs` (checks.mjs 1ga).
- **"Spot the mistake"** (`spot`, its own `lqType()`, Jonathan 2026-12-03; `live-spot.js`, loaded after
  `live-strum.js`). The CONSOLE plays a line from a practice card's Spot the Mistake drill with one wrong note or
  chord; students see the line's tab (the drill's own `spotLineHtml`) and tap where it went wrong (`answer` = `p<pos>`).
  The lines are `LQ_SP_LINES` (id, card, section), drawn by the drill's `spotModel`, so a line follows its card.
  - **The wrong position is NEVER in the doc before Reveal**: the doc carries `target: {line}` only; the console keeps
    the position in memory (`lqSpRound`). Reveal (`lqTeacherRevealSpot`) writes `correct: 'p<pos>'`, `target.played`,
    a tally and scores; a reload offers "Skip this round" (`lqTeacherSkipSpot`: `correct: null`, nobody scores, the Saw
    chase does not move). "Hear it: wrong, then right" at Reveal plays both versions.
  - Lines never repeat twice running; the wrong position never repeats on the same line. `node
    tools/live-spot-sim.mjs` (checks.mjs 1gb).
- Both are `countOnly`, `quiet`, `speedBonus:false`, no time limit, and no mic (the room is loud). Every game's audio
  stops through `lqStopGameAudio()` (live-quiz-teacher.js) on End, Close, leaving preview and leaving the view; a new
  game with console audio adds its stopper there.
- **"Saw chase"** (Jonathan 2026-11-24, 2026-11-25; its own file, `live-saw.js`, loaded after `live-hilo.js` on index.html
  only, every call into it behind a `typeof` guard). A band under each Reveal on the PROJECTOR (the console's stage
  only): a musical saw floats after a running guitarist; a class at or above the goal lets him pull ahead, below it
  the saw gains, a catch is a gag (the saw snaps the guitar's neck, bends its blade, the chase restarts at 12)
  and the game goes on. Every Live game, switch in the strip's every-state row (off the first time, `gc-lq-sawchase`),
  goal % beside Questions (default 70, `gc-lq-sawgoal`).
  - **Nothing about it is ever written to `liveQuiz/current`** or any doc: no `lqWrite` / `lqPreviewWrite` in the file
    (the sim spies on both). The percent is worked out on the console at Reveal: mc / fret / pcname `lqRightCount(s).n`
    over `lqRoster(s).length`; EVERYONE in the game counts, a student who did not answer is wrong. Changes:
    `tally.caught` over `tally.changes`, the Reveal's own denominator, so a student who closed the invite counts in
    neither number (Jonathan, 2026-11-30). Compared unrounded, as whole numbers (exactly the goal counts as making it);
    the caption floors the percent so it never shows the goal while below it.
  - **A new question type needs a rule in `lqSawPercent()`**, next to the `lqType()` branch list above; without one the
    chase draws but does not move, and `tools/live-saw-sim.mjs` fails (it walks every quiz in `LIVE_QUIZZES`).
  - Gap 0 to 20 (0 to 5 until 2026-12-05: Jonathan wants it to hold its spot and move "very slowly"); the first game
    on a device starts at 12, every later game where the last one ended (Jonathan, 2026-12-01; an old 0-5 save reads
    as four times its gap); hit +1 (max 20), miss -1, 0 = catch then back to 12. The first catch of a game snaps the
    guitar's neck (a ukulele until 2026-12-05) for the rest of that game; each new game starts with a whole guitar
    (Jonathan, 2026-12-05).
    A round applies ONCE (state in localStorage `gc-lq-sawchase-state`, per `sessionId`; a reload neither replays nor
    re-applies). The stage repaints on every snapshot, so the animation is played from memory (`lqSawAnim`): a repaint
    inside its length continues it with a negative delay, after it the end position, a reload the end position.
    A round with nobody in the game, or revealed while the switch was off, moves nothing.
  - The band shows on the Reveal stage only (lobby, question, final scores unchanged) and with the switch off the stage
    HTML is byte-for-byte what it was. After any change: `node tools/live-saw-sim.mjs` (checks.mjs runs and pins it).
- **The two power chord quizzes differ from the rest in two ways** (Jonathan,
  2026-11-13; `checks.mjs` 1f pins both flags to `pc-find` and `pc-name`):
  - `changeAnswer:true`: a student may tap another answer while the question
    is open and their own time has not run out. The last tap that reaches the
    teacher before Reveal is the one scored, with its own `ms`. The eight Name
    buttons stay under the pick, all alike: never mark the picked one in a way
    that could also mark the right one. Every other quiz: first tap wins.
  - `countOnly:true` (pc-find, pc-name, strum, spot; Jonathan 2026-11-13 and 2026-12-03): the Reveal shows "n of m correct" (`lqRightCount`, from
    the tally) and the scores, never the spread of picks: no tally bars on the
    stage or a student's screen, no tap counts on the stage board.
- **The teacher sets how many questions a game has, before Start** (the
  Questions box, default 10, blank or 0 = no set number; `totalQ` on the doc;
  kept on the device as `gc-lq-total`). Labels read "Question 3 of 10". After
  the last question's Reveal the strip offers "Final scores" only; the game
  does not end by itself.
- **"Hide names on the projector"** (Jonathan, 2026-11-13): a box in the control strip, in every state, OFF
  by default. Ticked, the stage is BUILT with no player name (never hidden with CSS): the lobby keeps only its
  count, a Top 3 / final row (Top 3 everywhere since 2026-11-19; since 2026-11-25 everyone tied with the 3rd row stays on at the
  same place, up to 4 rows, and a longer tie is 3 rows and one "+N tied" row: `lqStageTopHtml`, `LQ_STAGE_TOP_ROWS`) is its place and "N points" (`lqStageLbRowHtml`). It is the teacher's display
  choice, kept on the console's device (`gc-lq-hidenames`, so a console reload does not bring the names back):
  never in `liveQuiz/current`, and no student's screen changes. A new list of names on the stage must go
  through it. `checks.mjs` 1di paints every stage state both ways; the loop's `hide-names-*` cases click it in
  every state.
- **The public session doc carries NO player name** (2026-11-05, Jonathan: no
  per-period minutes tied to a name, readable by anyone).
  `liveQuiz/current.scores` is `{uid: {pts, right, answered, last, lastRight}}`,
  read by every signed-in account.
  - Names live only in the teacher-only `answers/{uid}` docs. The wall builds
    its leaderboard from them (`lqNames()` / `lqRankedNamed()`). A student's own
    end screen shows other players as "Student".
  - Never copy `a.name` into `scores`. `scores` entries are a WHITELIST copy
    (`lqPublicScore`).
  - The writers use `lqWrite(patch, 'fields')` (`mergeFields`: each named field
    is replaced whole; a plain merge is deep and keeps old keys inside
    `scores`).
  - The wall's lobby chips are sorted by name, never in answer-doc (uid) order.
  - `checks.mjs` 1cm runs the real writers (Reveal mc + fret, End, Close,
    Start) against a doc that merges like Firestore, starting from an older
    game full of names, and fails the push if a name gets back in.
  - Open: names with points on the wall can be lined up in the room with the
    public uid -> points.
- **A `firestore.rules` change for the quiz ships with a console paste.** Until
  Jonathan pastes it, the answer writes are rejected and the game looks broken,
  with no error a student sees.
- **Nothing on the stage may reveal the answer before the reveal.** During a
  question the projector shows the prompt and an answered-count, nothing else.
- **New quiz = a new entry in `LIVE_QUIZZES`**, with its student-facing text
  as `i18n.js` KEYS (`titleKey` / `promptKey` / `choices[].key`), not strings.
  `checks.mjs` 1f fails the push on a key that doesn't exist.
- **Students are invited, not teleported.** `lqSyncInvite()` puts up a modal
  with a Join button and is re-checked on `visibilitychange`. Any new "get
  their attention" path needs that same visibility re-check.
- **`speedBonus` stays off** for any quiz where the teacher makes the sound
  after the question opens.
- **The teacher sets the time to answer**: a "Time to answer … sec" box in the
  control strip, before Start and between questions (half-second steps,
  blank/0 = no limit).
  - Each question writes the box's value into `limitSec`.
  - Remembered per quiz in `localStorage` (`gc-lq-limits`): a device
    convenience, not game state.
  - Under 10 s the countdown shows tenths and ticks every 100 ms. `lqSecsLeft`
    returns exact seconds, not a ceiling.
- **`live-quiz.js` (and `live-quiz-teacher.js` after it) also ships on the six `tabs/*.html` Journey pages**, where
  it shows the "a game is running" banner and nothing else (`lqCanPlayHere()`
  gates the rest). Those pages do not load the app script (`app/*.js`), so nothing in that file may
  come to depend on one: Firestore through `lqEnsureDb()`, the uid through
  `lqUid()`, and an app-only helper only behind a guard or a fallback.
  The banner's CSS is mirrored in `tabs/journey-theme.css` (those pages don't
  load `styles.css`) — restyle both or neither.
- **A reload keeps the round's clock** (2026-11-12): `lqRoundOpenedAt()` keeps the moment the tab first saw a
  question in sessionStorage (`lq-q-opened`), so the countdown and the speed points carry on after a reload.
  Not closed, on Jonathan's list: a NEW tab or another device starts a fresh clock, and two tabs open at once
  can each answer (the last tap wins). After any change to `live-quiz.js` or `live-quiz-teacher.js`: `node tools/live-quiz-loop.mjs`
  (about 20-35 s, Node only; exit 0 required). It counts, and does not fail on, a Reveal that comes before a slow or
  late student's own time is up (accepted by Jonathan, 2026-11-12).

## The tool to run after a change (moved from CLAUDE.md, 2026-11-26)

- `live-quiz.js`, `live-quiz-teacher.js`, its `lq.*` strings or the answers rule: `node tools/live-quiz-loop.mjs` (exit
  1 = a rule broke; replay with `--case=<name> --verbose`).
- `live-changes.js` ("Hear the chord change"): `node tools/live-changes-sim.mjs` (about 1 s).
- `live-hilo.js` ("Higher or lower?"), its `hilo` branches or its piano files: `node tools/live-hilo-sim.mjs` (about
  1 s; the pair is never written to the doc).
- `live-saw.js` (the "Saw chase") or its `lqSawBandHtml` / `lqSawSwitchHtml` calls in `live-quiz.js`: `node
  tools/live-saw-sim.mjs` (about 1 s; nothing about the chase is ever written to the doc).
- `live-strum.js` ("Which strum is it?") or its `strum` branches: `node tools/live-strum-sim.mjs` (about 1 s).
- `live-spot.js` ("Spot the mistake"), its `spot` branches or a drill line it borrows: `node tools/live-spot-sim.mjs`
  (about 1 s).
