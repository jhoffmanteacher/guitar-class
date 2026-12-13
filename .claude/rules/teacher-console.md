---
paths:
  - "teacher-*.js"
---

## Teacher console — shared-config rules

The write rule (strict vs cell-checked, `configVersion`, check 1ai) is the last
section of this file. Each bullet below closed a real two-console failure.

- **Reads.** `loadTeacherClassConfig()` is a thin wrapper that records the
  newest read in `teacherClassConfigLatest`.
  - A read that overlapped one of this tab's writes is read again after the
    writes settle.
  - A read that loses to a newer one **returns the newest read's promise, never
    `null`**: a `null` leaves "Loading…" on screen for good (Manage, Games,
    Songs, Mic have no auto-refresh).
- **Versions.** `teacherConfigVersion` moves only through version numbers this
  tab's *own* writes returned. A diverged write (another console wrote in the
  gap) must **not** mark this tab's copy current, or a strict board move
  re-packs `pos` from a stale board.
- **Repaint.** A toggle repaints at once from the changed copy
  (`renderTeacherActivities({cached:true})`), not after the write's read:
  reads that overlap a write are discarded. (Rename keeps its editor open on a
  failed save; Clear is not on the board.)
- **Comparing cells.** Map-valued cells are compared with sorted keys, not
  `JSON.stringify` order.
- **Visibility must match the students'.** Use `teacherBoardView(cfg).assigned`
  (computed once per student), never the raw `activityBoard[id]`: a card moved
  to Songs or Teacher view songs keeps its board slot. `tabs/journey.js` carries
  a copy of `caIsLibraryCard`/`caIsTeacherSong` that must match the app's (`app/activities-2.js`); check
  1ah pins the guard in all three places.
- **Escape every student-written value** at the interpolation point (period,
  name, email, response and report text, mic-take metadata).
- **Known limits — don't "fix" without a design.**
  - One console: about 7% of random schedules still show a false "Nothing was
    saved" alert. Measured 2026-11-12 by `tools/two-consoles-loop.mjs`: 8 of 105
    (seed 1) and 12 of 105 (seed 2); the tool's latency is a guess.
  - Two consoles: writes that used to corrupt now refuse (more alerts, no
    corrupt boards). Measured 2026-11-12 by `tools/two-consoles-loop.mjs`: no
    race-made corrupt board in 2,000 schedules; 536 of 536 board moves refused
    when the other console wrote in the gap; 36 of 1,790 two-console schedules
    show a false alert.
  - Serializing this tab's writes corrupts two-console boards. Measured
    2026-11-12 by `tools/two-consoles-loop.mjs`: confirmed. With a queue around
    `teacherWriteConfig`, 31 of 500 schedules had a strict board move land over
    the other console's move or delete, and 1 had a duplicate position.
  - Counting queued writes as open deadlocks about half of two-console runs.
    (Not measured by the tool.)
  - Found by the tool 2026-11-12, on Jonathan's list, NOT fixed: this console's
    own quick clicks can land out of order (a retry), and the older click then
    undoes the newer one while the screen still shows the newer: pins,
    Optional / Required, Archive's unpin, Hide all / Show all. Archive does not
    unpin a card the other console pinned meanwhile. Today's code fails about
    10 to 25 of 1,000 schedules on these; that is the baseline, not a regression.
- **How to change this plumbing safely.** Before touching
  `loadTeacherClassConfig`/`teacherWriteConfig`:
  1. Write a randomized two-console simulation: fake Firestore with transactions
     and latency, a virtual clock, the real console code (the whole script: `siteSource('teacher.js')` from `tools/site-src.mjs`), ≥ 1000 schedules, view
     switches at many times.
  2. Compare old vs new on: views left on "Loading…", boards with duplicate
     `pos`, false "Nothing was saved" counts, repaints during a burst.

  The harness is `node tools/two-consoles-loop.mjs` (2026-11-12): it does the
  two steps above. `--seed S --schedule K --verbose` replays one schedule;
  `--console FILE` runs a changed copy of the console script for a before and
  after. Run it before and after any change here and report both tables.

## Every write to `config/class` goes through `teacherWriteConfig()`

The console reads `config/class` once per view and computes every merge patch
from that in-memory copy (`teacherClassConfig`). Nothing listens to the doc, so
a second console makes that copy stale. On the board a stale merge corrupts,
since a move re-packs `pos` 1..N for a whole module.

`config/class` carries **`configVersion`**, a counter every write bumps inside a
transaction, checked against the version this tab read. Two modes; the caller
picks:

- **Strict** (`teacherWriteConfig(patch)`, no `base`) — any concurrent write
  at all refuses. For anything derived from more of the doc than its patch
  names: the three board writers, Delete (it re-packs), Clear all.
- **Cell-checked** (`teacherWriteConfig(patch, base)`, `base` = the values
  the write was worked out from, `undefined` for "was absent") — an
  unrelated concurrent edit goes through; a cell that moved underneath us
  refuses. For the single-cell toggles (a date, Hidden, a period, a clear).

Cell-checked exists because blanket-strict raises a false alarm whenever two
tabs are open. Strict is still the **safe default**: a writer that omits `base`
gets strict, not an unchecked write.

- Failures report through `teacherConfigSaveFailed(e, msg)`, which tells a
  stale rejection ("nothing was saved, reloading") apart from a dropped
  connection.
- checks.mjs **1ai** bans a bare `.set()` on the doc, pins the writer count
  (`CONFIG_WRITERS`), and requires the transaction. Add a writer and it fails
  until you bump `CONFIG_WRITERS` on purpose.
- `firestore.rules` deliberately does NOT enforce the counter: it would lock the
  Firebase console out of the one doc you'd repair by hand.

## Each console part: what binds it and the tool to run after a change

Moved from CLAUDE.md "Where the code lives" (2026-11-26).

- **Which activities a student sees or lands on** (`caIsVisible` / `caBlockers` / `caBoardOrder` / the first-card
  pick, `showApp`'s landing, the console's or the Journey pages' copies, `classConfigSignature`): `node
  tools/visible-loop.mjs` (about 16 s).
- **`teacherWriteConfig()`, `loadTeacherClassConfig()` or any `config/class` writer** (danger zone): run `node
  tools/two-consoles-loop.mjs` before and after and report both tables (today's code fails about 10 to 25 of 1,000
  schedules on the listed faults).
- **The console is not enlarged** on a big screen (factor 1 at every size); only Live In-Class Games fills
  (`siteFillStage()`, called by `renderTeacherBody`).
- `teacher-usage.js` (Students → Usage, 2026-11-27, read-only; it writes nothing and reads nothing of its own: the counts
  come with each progress doc through `teacherFetchStudents()`, the minutes from the Practice minutes view's read,
  `teacherLoadMinutes()`, run from its button): checks.mjs 1fu (the student-side counting, the console's list against
  the ids the site counts, `TEACHER_USAGE_GAMES` = `GAMES_META`, the numbers) and `node tools/console-layout-smoke.mjs`
  (both tables against its stub's made-up roster). The counts' writer is the student's own page (`app/save.js`
  `flushToolOpens`, a save-path change: `node tools/save-loop.mjs`, directed check L9u). `TEACHER_USAGE_SINCE` is the
  day counting shipped.
- `teacher-spotcheck.js` (Students → Week-later checks, 2026-11-27; writes nothing to Firestore): a week is counted
  from `streak.lastDay` (the last day the student marked ANY skill "I've got it"; ticks carry no time), read by
  `teacherFetchStudents()` as `lastGotItDay`. Results live in this browser only, behind `TEACHER_SPOT_STORE` (the
  adapter; no rules block fits today: never `config/class`, which students read). The backup file carries them
  (`thisComputer`) and Delete forgets them (`teacherSpotForget`). After a change: `node tools/console-layout-smoke.mjs`
  (its Week-later section); a change to the backup or remove hooks also `node tools/backup-proof.mjs` /
  `node tools/remove-one-sim.mjs`.
- `teacher-backup.js` ("Download a backup", read-only): `node tools/backup-proof.mjs`. Never open a downloaded backup
  (CLAUDE.md "Student data").
- `teacher-errors.js` (Tools → Error log, and "Send a test entry"): `node tools/site-errors-sim.mjs`. No name, uid or
  email may ever be added to a `siteErrors` entry.
- `teacher-livegames.js` (the Games list: order, rename, Remove / Restore, kept in `config/class.liveGames` through
  `teacherWriteConfig()`; `live-quiz.js` reads it through `lqPickerIds()` / `lqCustomTitle()`, and Start copies a
  custom name into `liveQuiz/current.title`): `node tools/live-quiz-loop.mjs`.
- `teacher-accounts.js` (requests to join, `accessRequests`; the allow list `config/access`, teacher-only, every write
  merges one key; the roster's outside accounts): `node tools/access-sim.mjs`. The rules are `firestore.rules`, with
  the `isSchool()` gate pinned by 1dt.
- `teacher-guestlink.js` (Manage → Who gets in, section key `accounts`, the Guest link box at the top, 2026-12-12): the guest preview link's switch. Reads
  and writes only `config/guest` (teacher-only, NOT `config/class`): the whole doc each time, exactly `on`, `code` (32 hex),
  `until` (Timestamp, end of the chosen day in this browser's zone, or null), `changedAt` (server time). No inline handlers.
  Every write is one transaction that reads the doc fresh (a stale tab must not bring back a revoked code).
  `node tools/guestlink-sim.mjs` (Node: two consoles, read-back failures, the date limits) and `node
  tools/console-guestlink-shots.mjs --shots <dir>` (headless Chrome).
- `teacher-songfiles.js` (Song files: Upload, List, Verify, Download, Delete): the console's only writer of the `songFiles`
  store, and Jonathan's click only. Song files are left out of the backup on purpose. `node
  tools/song-files-console-sim.mjs`.
- `teacher-builtsongs.js` (Import a song, under Behind the scenes; was Built songs: the list with today's verdict, and Import of a .json, its .mp3 and any sheet .pdf (one drop or pick takes them all) prepared with
  `tools/new-playalong.mjs`: the audio through the Song files writer, then `builtSongs/{id}`, then the list). Song
  files names a built song's audio and refuses to delete it. `node tools/song-files-console-sim.mjs`.
- `teacher-sb-*.js` (the Song builder: drafts in `songDrafts/{id}`, the levelled 192k copy (`vendor/lamejs`, console
  only) stored through the Song files writer): after any change to any of them, `node tools/song-builder-sim.mjs` and
  `node tools/sb-dsp-test.mjs` (1en pins both).
  - `teacher-sb-chart.js`: every chart it accepts must make a song `builtSongCheck` passes.
  - `teacher-sb-pdf.js`: a chords pdf's text goes into the chart box; a tab pdf or a scan is only shown beside the
    chart; kept in the tab, never stored.
  - `teacher-sb-publish.js`: Publish only on the Preview step, only when `builtSongCheck` passes on the exact doc and
    within 10 cents (over 8 pins only warns); ONE transaction writes `builtSongs/{id}`, `builtSongsMeta/list` and the
    draft `songDrafts/{id}`.
  - `teacher-sb-sheet.js` (the Lyrics sheet row): a chords-over-lyrics pdf checked by `pcSheetAlign`
    (`app/cards-sheet.js`) against the song's card, refused with a reason when it does not line up; Add stores the pdf
    through the Song files writer and writes `song.sheet` in one transaction. Also `node
    tools/song-files-console-sim.mjs`.
  - `teacher-quicksong.js` (the New song page, 2026-12-09; "Quick song" until 2026-12-11): writes only `builtSongs/{id}`,
    `builtSongsMeta/list`, `songFiles/{id}` (and its pieces), `songFilesUsage/{month}` and, for a practice card only,
    the builder's draft `songDrafts/{id}` (written in the same transaction; deleted in it when the song goes back to a
    sheet); Publish only when `quickSongCheck` returns [] on the
    exact doc, ONE transaction; the reserved `QS_NO_REC` id is never uploaded or deleted. A pdf or an mp3 dropped anywhere
    on the page (2026-12-10) is taken by window listeners in the CAPTURE phase, once, and never opened by the browser
    (`tqsDropFiles`; block 17). After any change `node tools/quick-song-console-sim.mjs` and `--breaks` (1en pins it;
    `--breaks --only <text>` runs only the broken copies named so); a change to the page or its CSS also `node
    tools/quick-song-console-shots.mjs --shots <dir>` (headless Chrome).
  - `teacher-quicksong-listen.js` (the page's listening, 2026-12-10: `song.times` worked out from the recording): writes
    nothing of its own (the times ride in the page's Publish). Times only for the exact recording and chord names they
    were placed for, never stale; under `TQL_MIN_CONF` none, and the page says so in one line; none either for a chart
    that says it skips chords (`tqlSkips`: "x2", "Repeat chorus", a part with no chord line), the line names where. After a change to the
    maths `node tools/quick-song-listen-sim.mjs` and `--breaks` (1en pins it and the switch's default) and `node
    tools/quick-song-listen-report.mjs` (the public tracks, ffmpeg; each song within 3 points of the research and the
    confidence table); after a change to its page side `node tools/quick-song-console-sim.mjs --breaks`. The FREE guess
    (2026-12-10, `tqlGuess`: the chords by listening with no chart, "Guess the chords by listening" and the chords put over
    the words heard) writes nothing either and never replaces text in the box without the words' question; after a change
    to it `node tools/quick-song-listen-report.mjs --guess` (2026-12-10: 80% of the public tracks' steps, 78% of their
    bars; the change cost `TQL_GUESS_PEN` pinned in 1en).
  - `teacher-quicksong-card.js` (the auto practice card's engine, stage A, 2026-12-11: the builder's draft from a
    recording and a chart, no taps): pure maths, writes nothing. After any change `node
    tools/quick-song-card-sim.mjs` and `--breaks` (1en pins it) and `node tools/quick-song-card-report.mjs` (the public
    tracks, ffmpeg: tempo, meter, bar 1, the grid, the chords per bar, and whether `ask` caught each miss).
  - `teacher-quicksong-cardui.js` (the New song page's "Practice card" switch, stage B, 2026-12-11): runs the engine in a
    Worker (the engine files `importScripts`-ed with page stubs; in the page when a Worker cannot start), asks only
    'tap' / 'meter' / 'chart', one "Check bars N–M by ear" line where the grid is not backed by the recording
    (`tqcuUnsure`); Publish writes the card through the page's own transaction (with `songDrafts/{id}` carrying `auto`
    { text, at, conf }); Fix by hand writes that draft (the recording uploaded first on a new song) and opens the 7
    steps; a save in the steps drops `auto` (the builder's `sbDraftDoc` keeps no `auto`), so the song opens in the
    steps from then on. Never `progress/{uid}` or `config/class`. After any change `node
    tools/quick-song-console-sim.mjs` (block 18, `tools/quick-song-card-cases.mjs`) and `--breaks --only` the card
    breaks; a change to the page `node tools/quick-song-console-shots.mjs --shots <dir>` (headless Chrome).
  - `teacher-quicksong-lyrics.js` (the page's words by listening, 2026-12-10): writes none of the class's data (reading a stored recording back counts one download in `songFilesUsage`, as any play does). It opens `lyrics.html`
    (a console-only page with its own policy, in no `sw.js` list, named by no student file: 1gd) and fills the chart
    box only when it is empty; text in the box is never replaced without the question naming what goes. Cuss words and
    slurs in English and Spanish (`TQS_WORDS_CUSS`, one list, whole words only) are masked before the words go in, and
    listed with their times for Jonathan to check (2026-12-10). After any
    change `node tools/quick-song-console-sim.mjs --breaks` (block 16) and `node tools/quick-song-console-shots.mjs
    --shots <dir>`. A change to `lyrics/shape.js`: `node tools/lyrics-shape-sim.mjs --breaks` (1gd pins it); to
    `lyrics/page.js`, `lyrics/engine.js` or `lyrics/worker.js`: `node tools/lyrics-page-sim.mjs --breaks` (Node; the
    engine's option names read against the vendored library's source; 1gd pins it); to `lyrics/engine.js`,
    `lyrics/worker.js` or the vendored library also `node tools/lyrics-engine-proof.mjs` (headless Chrome). The model's host, the model, its commit, its dtypes and the vendored files' sha256s are pinned in 1gd: a change there
    is re-pinned with its reason.
- `teacher-sheets.js` (Manage → Lyric sheets, 2026-12-07: a play-along's lyric sheet edited as text, `sheetEdits/{id}`;
  the card draws it through `app/sheet-text.js`): `node tools/sheet-edit-smoke.mjs` (headless Chrome) and `node
  tools/sheet-text-test.mjs`; a rules change also `tools/sheet-edits-rules-test.mjs --breaks` on the emulator.
- `teacher-remove.js` (a student's "⋯": "Start this student over…" and "Delete this student's data…"; one student,
  typed-name confirmation, a download offered first): the console's only write to `progress/{uid}` is its delete,
  `teacherRemoveDeleteProgress()`. A page the student already has open saves its old copy again (stated in the
  dialogs, not engineered away). After a change: `node tools/remove-one-sim.mjs` and `node tools/save-loop.mjs`.
- `teacherResume*` in `teacher-core.js`: also `node tools/update-reload-loop.mjs` (`sw-and-loading.md`).
- The `teacherFetchStudents()` remap in `teacher-core.js` is one half of the Modules 4/5 swap (`modules.md`).
