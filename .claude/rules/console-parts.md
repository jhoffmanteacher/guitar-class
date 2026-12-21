---
paths:
  - "teacher-today.js"
  - "teacher-find.js"
  - "teacher-nav.js"
  - "teacher-usage.js"
  - "teacher-spotcheck.js"
  - "teacher-backup.js"
  - "teacher-errors.js"
  - "teacher-livegames.js"
  - "teacher-accounts.js"
  - "teacher-guestlink.js"
  - "teacher-songfiles.js"
  - "teacher-builtsongs.js"
  - "teacher-sb-*.js"
  - "teacher-quicksong*.js"
  - "teacher-sheets.js"
  - "teacher-remove.js"
---

## Console parts: what binds each one and the tool to run after a change

Split out of `teacher-console.md` on 2026-12-14 (unchanged text) so it loads only with these parts. The shared-config
rules and `teacherWriteConfig()` stay in `teacher-console.md`.

- `teacher-today.js` (the Today page, 2026-12-20; the console's opening view, `teacherView` default; read-only: it reads nothing of its own and
  writes nothing, no `config/class`, no `progress/{uid}`; its one stored value is this browser's `gc-teacher-written-seen`, a JSON list of "uid|answer slot" for the
  answers Written answers DREW: only its set and period, so an answer elsewhere stays new): checks.mjs 1gl (the wiring, the open-on-Students rule and the
  seen record run on 30 cases, no write, escaping) and `node tools/console-layout-smoke.mjs` (its Today section: the rows, done counts and bars worked out from the stub, the new
  written answers, the falling-behind list and its See all, one screen at 1366x657). A CURRENT activity (dated today, Kept in Today, on Keep practicing)
  opens on its Students tab, any other on Settings (`teacherActivityOpenTab`, teacher-activities.js).
- `teacher-find.js` (the find box in the header and the student side panel, 2026-12-20; read-only: writes nothing, reads only what the
  console already holds): checks.mjs 1gm (the find functions run on made-up data, the panel's renderer shared with the full page, every view change
  closes the panel) and `node tools/console-layout-smoke.mjs` (its find and panel section at 1366x657: each kind of result and where it jumps, Esc, "/",
  the panel from the Skills grid, an activity's Students tab and Written answers, scroll kept, focus back, Open full page, the roster rows still the full page).
  A student's name in any list is `teacherNameLinkHtml` (teacher-core.js), a `data-open-student` button.
- `teacher-nav.js` (the rail's helpers, 2026-12-20; writes nothing, reads only what the console holds): the Students page's tab strip (`#t-stutabs`; Practice minutes,
  Spot checks and Problem reports are TABS, `TEACHER_STUDENT_TABS` in teacher-core.js, not rail rows; each is still its own view and the rail's Students row stays lit),
  the counts on the Written answers and Trouble spots rows (`teacherPaintRailCounts`), and the one-step "← Back to <page>" line (`teacherNavNoteJump`, `teacherNavGoBack`):
  checks.mjs 1gn (wiring, and the real `teacherRailView`, `teacherPageTitle`, `teacherTroubleSkillRows`, `teacherNavNoteJump` run on made-up data) and
  `node tools/console-layout-smoke.mjs` (its rail section: no rail scroll at 1366x657 on every page, the units tree on Class activities alone, the Students fold and its reload,
  the tabs, the counts worked out from the stub, the back link with scroll kept). The Problem reports count now lives on its tab (`teacherPaintReportsBadge` feeds the tab and "Needs you").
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
