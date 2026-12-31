# Code map: what each part file holds

Moved from CLAUDE.md "Where the code lives" on 2026-11-26 (CLAUDE.md keeps a short list; area rules and the tool to
run after a change are in `.claude/rules/*.md`). Each part's contents, in load order. Find a function with
`grep -n "function name" app/*.js coach-*.js teacher-*.js`. Corrected while moving: private song files are in use
(the 18 practice-card files moved on 2026-11-17, Watchtower's 8 on 2026-12-02); paste 2 (school accounts) was published 2026-11-14 and the
access rules on 2026-11-15, so the conditions that waited on them are gone.

## The app (`app/*.js`, the `site-parts:app.js` script tags in `index.html`)

- `boot.js` Firebase, the lazy loaders, module i18n, auth
- `save.js` Firestore, `swap45*`, games access, the progress writer (`flushSave()`)
- `tab.js` render, chord links, inline TAB, strum patterns
- `songfiles.js` private song files (2026-11-14; the 18 practice-card files since 2026-11-17, Watchtower's 8 since 2026-12-02): the loader for a `private:<id>` track (pieces from Firestore `songFiles`, checked against the tracked list `SONG_FILES`, a copy kept in IndexedDB, the month's download count in `songFilesUsage`: the count guards honest use only, rules cannot count reads); `node tools/song-files-sim.mjs` after any change; the Song Journey pages load it too (2026-12-03, `window.SONG_FILE_HOST`; `node tools/journey-songfiles-loop.mjs` after a change to the Journey player; 1dx)
- `snippets.js` backing-track snippets
- `builtsongs.js` built songs (2026-11-14, Song builder): a Play Along song kept in the database (`builtSongs/{id}`, `builtSongsMeta/list`), its format, the validator `builtSongCheck()` (every page, the console and `tools/built-song-check.mjs`), the expansion into one library card and one one-file track, and the merge after sign-in (`builtSongsSync()`, started in `app/start.js`); with no built song it changes nothing (`node tools/built-songs-sim.mjs` after any change; 1em)
- `quicksongs.js` QUICK SONGS (2026-12-09, stage 1: the reader): a `builtSongs/{id}` doc whose `song` is `{ kind: 'sheet', text, times? }`, a chord sheet typed as text with its recording (or the no-recording mark `QS_NO_REC`); `builtSongCheck()` / `builtSongExpand()` hand it to `quickSongCheck()` / `quickSongExpand()`: one library activity with `view: 'quick'` and no card or track; the view (`qsViewHtml`, the student's card body and the console's preview) and its player (`qsPlay` / `qsStop`: Play, Back 10 s, the place, the four speeds opening on Normal, a chord tap on a timed sheet); with no quick song it changes nothing (`node tools/quick-songs-sim.mjs` after any change, `--old <ref>` for the page before; `node tools/quick-song-shots.mjs`, headless Chrome, after a change to the view or its CSS; 1em)
- `chordlinks.js` (split off `snippets.js` 2026-12-05) chord, string and note names in lesson text as links with the hover pop-up (`wrapChordLinksIn`, `wrapAllChordLinks`), the "show the tab" fold, the module dropdown and trophy (`renderProgressStrip`), the report-a-problem link, `scrollBehavior()`; loads right after `quicksongs.js`
- `shell.js` modals, class picker, resume card, rail set switcher, explore pages
- `lesson.js` render-time hiding, the lesson ladder, focus mode, parts, songs, Daily 5 (off)
- `review.js` Module Review, Record Yourself, checklist, practice panel
- `drills.js` practice log, tempo ladder, Find-the-Note, Shuffle, rep counter, MC shuffle, Card Deck, Ear Spark
- `drills-call.js` Note Call, Call the chord, Name the power chord, "Keep it sharp"
- `drills-spot.js` (2026-11-28) Spot the mistake (`renderSpot`, ca-57): a card's line played with one note or chord wrong, the student taps where; saves nothing
- `tunequiz.js` (2026-12-22) The tuning quiz (`renderTuneQuiz`, ca-92's last step): four questions, then six strings to tune on `tuning-guitar.js` (3D, flat where 3D is slow; source and build in `tools/tuning-guitar/`); saves only the pass, `ca-92:pass`, which opens ca-101 (`needsPass`, `caNeedsPass()` in `activities.js`)
- `cards-rec.js` (2026-11-28) Record and compare (`card.recordCompare`, ca-18 and ca-54): Record mine / Play mine / Play the model; one passage recorded in memory only and played back on the device, gone when the card closes; saves and sends nothing (checks.mjs 1ft)
- `audio-ui.js` skill toggles, check-off gates, `playNote()`, BPM, Coach hooks, floating tools, nav drawer, resource viewer
- `explore.js` navigation, Songs hub, Play Along, search, Keep practicing, Daily Review, My progress, the In-Class Activities page
- `activities.js` activity deep link, Today hero, Focus view, paths, the practice-card body and its switches (versions, bass notes), (`caStepHtml()`)
- `cards.js` the practice-card player (`pc*`, `pcStop()`), chord grid, the card body (`caCardBodyHtml`), THE LEAD
- `cards-sheet.js` (split off 2026-11-18, W24) the lyric sheet (`pcSheet*`)
- `sheet-text.js` (2026-12-07) TEXT SHEETS: a lyric sheet typed in the console (`sheetEdits/{id}`, read once per tab by `sheetEditGet`) made into a pdf in memory (`sheetTextPdf`) that `pcSheetModel` reads in place of the sheet's own (`node tools/sheet-text-test.mjs`, 1fw)
- `activities-2.js` exit checks, the activity board, pins
- `activities-list.js` (split off 2026-11-25) the activity gate, the In-Class Activities list (`renderClassActivities()`), its Unfinished and "Since your last visit" folds
- `guest.js` (2026-12-12) the guest preview link: `?guest=<code>` read and taken out of the address, anonymous sign-in (LOCAL persistence, so Journey tabs share it), the pass `guestPasses/{uid}` written before the first read, the guest bar, the "link not open" screen, Leave guest view; `isGuestUser()` / `isLookOnlyUser()` are in `boot.js`
- `start.js` service worker, the hash router, sign-in

## The arcade (`coach-*.js`, `COACH_JS_PARTS` in `app/boot.js`)

- `coach-core.js` the listening code: tunables, detection loop, onset, pitch
- `coach-score.js` (split off 2026-11-18) the Coach's finish, `coachMicOff()`, the report card and its five scoring criteria (`coachScore*`)
- `coach-recordings.js` (split off 2026-11-18) the consented mic recordings (`micRec*`)
- `coach-hub.js` Note Hunt, the Games hub
- `coach-chords.js` Open Chord Check (once Change Up) and Power Chord Switch (`ccLoop()`); any two chords (`ccPickOwn()`), the charts switch, and the way in from Open Chord Practice (`ccOpenAsked()`; back: `fvnPractice()`, `coach-hub.js`)
- `coach-opencheck.js` (2026-12-18) the whole-strum chord check, every student's since 2026-12-21 (`ccSetup()`): Change Up against the nine open chords (`ocVerdict()`), Power Chord Switch against thirteen power chords (`ocPowerFits()`, `ocPowerOk()`)
- `coach-chordcards.js` (split off 2026-11-16) the chord ranks (`CHORD_RANK`), Chord Blitz, Chord Detective, and the card helpers the later card games use (`cardAnswerKey`, `cbShuffle`)
- `coach-ear.js` Name That Riff, Pentatonic Simon (both), Fret Zap
- `coach-strum.js` Strum Hero, Riff Roulette, Strum Radar
- `coach-runner.js` Riff Runner and its Wait Mode
- `coach-noterunner.js` (split off 2026-11-16) Note Runner (`nrLoop()`, its judge `nrFinalizeEvent()` / `nrGrade()`, the mic offset `nrOffset()`) and `gamesResetForUser()`
- `coach-loopmaker.js` (2026-12-26) Loop Maker: four chords and a beat, looped with drums, bass and guitar (`lmTick()` the scheduler, `LM_BEATS` the patterns); no mic, nothing saved
- `coach-more.js` Finger Gym: The Ladder, Pattern Detective, Build-a-Chord
- `coach-strumcheck.js` the strum-pattern check on ca-52 (2026-11-14): the pattern by slot and the chord on each 1, two full rounds at any score tick the step (onCaStepChange); `node tools/mic-sim/strum-check-loop.mjs` after any change

## The console (`teacher-*.js`, `TEACHER_JS_PARTS` in `app/boot.js`)

- `teacher-core.js` dashboard, class period, keeping progress current, the views, sidebar, trouble spots
- `teacher-activities.js` Class activities: the board, the list and the detail's tabs, and what they share
- `teacher-activities-2.js` (split off 2026-11-16) what changes a card: the one move writer, drag and drop, the rename, the detail pages (`renderTeacherActivityDetail()`), the per-card settings, release dates, archive/delete
- `teacher-today.js` (2026-12-20) the Today page, the console's opening view: current activities with done bars, new written answers (count against this browser's last look), students falling behind; reads and writes nothing of its own
- `teacher-find.js` (2026-12-20) the find box in the console header (students, activities, songs, pages) and the student side panel (draws `renderTeacherStudentDetail(uid, host)`); reads and writes nothing of its own
- `teacher-nav.js` (2026-12-20) the rail's helpers: the Students page's tabs (Students, Practice minutes, Spot checks, Problem reports), the counts on the Written answers and Trouble spots rows, the one-step "← Back to <page>" line; reads and writes nothing of its own
- `teacher-songs.js` Songs view
- `teacher-config.js` gate clears, games access, the `config/class` reader and `teacherWriteConfig()`
- `teacher-manage.js` Manage, Reports
- `teacher-mic.js` Mic recordings and their evaluation
- `teacher-students.js` Students view, Module Review ratings, practice minutes
- `teacher-usage.js` Students → Usage (2026-11-27, read-only): per tool, the students who opened it and the opens in all (`toolOpens`, written by the student's own page: `countToolOpen` / `flushToolOpens` in `app/save.js`), never-opened tools last; and per period, practice minutes beside skills, steps and activities done with Spearman's ρ (the Practice minutes view's read, no new one). `checks.mjs` 1fu and `node tools/console-layout-smoke.mjs` after any change
- `teacher-spotcheck.js` Students → Week-later checks (2026-11-27): a short seeded list (3 / 5 / 8) of (student, playable skill) pairs for one period, each ticked "I've got it" at least 7 days ago, measured from `streak.lastDay` (the last day the student marked any skill; `teacherFetchStudents` keeps it as `lastGotItDay`), marked Held / Not yet / Skip with Undo, and a summary; results kept in this browser only (`TEACHER_SPOT_STORE`, localStorage: no teacher-only store in `firestore.rules` fits), in the backup file, forgotten by Delete in `teacher-remove.js`. `node tools/console-layout-smoke.mjs` after any change
- `teacher-backup.js` "Download a backup" in Manage (read-only; `node tools/backup-proof.mjs` after any change)
- `teacher-errors.js` Behind the scenes → Error log: the anonymous `siteErrors` entries the logger in `app/boot.js` (`SITE_ERRORS`) writes, and "Send a test entry" (`node tools/site-errors-sim.mjs` after any change to either; no name, uid or email may ever be added to an entry)
- `teacher-livegames.js` the Games list in the Live In-Class Games view: order, rename, Remove / Restore, kept in `config/class.liveGames` through `teacherWriteConfig()`; `live-quiz.js` reads it through `lqPickerIds()` / `lqCustomTitle()`, and Start copies a custom name into `liveQuiz/current.title` (`node tools/live-quiz-loop.mjs` after any change)
- `teacher-guestlink.js` Manage → Who gets in (section key `accounts`), the Guest link box at the top (2026-12-12): the guest preview link's switch (on / off / new link / end date; Copy re-reads the doc first); reads and writes only `config/guest` (teacher-only), every write one transaction on a fresh read; the site's side is `app/guest.js`, the rules `isGuest()` in `firestore.rules` (`node tools/guestlink-sim.mjs` after any change)
- `teacher-accounts.js` Manage → "Who gets in" (section key `accounts`): requests to join (`accessRequests`), the allow list `config/access` (teacher-only; every write merges one key), the roster's outside accounts; the student's access screen is `accessRefusedAtBoot` / `showAccessScreen` in `app/boot.js` (`node tools/access-sim.mjs` after any change to either; the rules are `firestore.rules`, one file since 2026-11-14, with the `isSchool()` gate pinned by `checks.mjs` 1dt)
- `teacher-songfiles.js` Behind the scenes → "Song files" (Manage section key `songs`, no tab strip): Upload, List, Verify, Delete; the console's only writer of the `songFiles` store, and Jonathan's click only (`node tools/song-files-console-sim.mjs` after any change; song files are left out of the backup on purpose)
- `teacher-builtsongs.js` Behind the scenes → "Import a song" (Manage section key `built`, no tab strip; was "Built songs", 2026-11-14): the list of built songs with today's verdict, and Import (a song file .json and its .mp3 that Claude prepared with `tools/new-playalong.mjs`; the audio through the Song files writer, then `builtSongs/{id}`, then the list); Song files names a built song's audio and refuses to delete it (`node tools/song-files-console-sim.mjs` after any change)
- `teacher-sb-core.js`, `teacher-sb-beat.js`, `teacher-sb-dsp.js`, `teacher-sb-chart.js`, `teacher-sb-pdf.js` (pdfs of the chords and the tab, 2026-11-16: a chords pdf's text goes into the chart box, a tab pdf or a scan is only shown beside the chart; kept in the tab, never stored) the Song builder view (2026-11-15 and 16, Parts b and c: Upload, Volume, Beat, Chart, Level): drafts in `songDrafts/{id}`, the levelled 192k copy (`vendor/lamejs`, console only) stored through the Song files writer, the beat grid and its beat track, the chart reader, the correction grid and the level (`teacher-sb-chart.js`: every chart it accepts must make a song `builtSongCheck` passes)
- `teacher-sb-publish.js` (Part d, 2026-11-16) Preview (the real card on the levelled copy; no listen is required), Publish (on the Preview step, only when `builtSongCheck` passes on the exact doc and within 10 cents; over 8 pins only warns; ONE transaction writes `builtSongs/{id}`, `builtSongsMeta/list` and the draft `songDrafts/{id}`), Edit (a choice of step; an imported song's draft rebuilt from its doc), Unpublish, Delete… (typed title), Export (.json and its mp3), the health line; `node tools/song-builder-sim.mjs` and `node tools/sb-dsp-test.mjs` after any change to any of these (1en pins both)
- `teacher-sb-sheet.js` (2026-11-18) the Lyrics sheet row on a published song's Song builder page: a chords-over-lyrics pdf with text, checked by `pcSheetAlign` (`app/cards-sheet.js`) against the song's card, refused with a reason and a per-section table when it does not line up; Add stores the pdf through the Song files writer and writes `song.sheet` in one transaction; the card gets a Chords / Lyrics switch (`node tools/song-builder-sim.mjs` and `node tools/song-files-console-sim.mjs` after any change)
- `teacher-quicksong.js` (2026-12-09, quick songs stage 2) the New song page inside the Song builder view ("Quick song" until 2026-12-11; the list's and start screen's one "+ New song", a song request's "Make the song" button; "Build by hand (7 steps)" on the start screen is the only way to the steps for a new song; a quick song in the list opens it, never the seven steps; a practice card made here opens here until it is saved in the steps): title, artist, the chart (pasted, or a pdf's text through `sbPdfTextOf`), an optional mp3 levelled with `sbLevel` and stored through `teacherSfPutFile` as `<song id>-<8 hex>` (over 10 cents refused), a live preview drawn by `caCardBodyBlockHtml` from the exact doc, Publish only when `quickSongCheck` passes (ONE transaction writes `builtSongs/{id}` and `builtSongsMeta/list`; the upload before it, a replaced recording deleted after it when no listed song names it; `QS_NO_REC` never written or deleted), Delete… (typed title; no Unpublish, review 2 R2-11: Hidden in the Songs view is the reversible way); no drafts, except a practice card's (`songDrafts/{id}`, written and deleted in Publish's transaction: `teacher-quicksong-cardui.js`); leaving with unsaved changes asks first; loads right after `teacher-sb-sheet.js` (`node tools/quick-song-console-sim.mjs` and `--breaks` after any change, 1en pins it; `node tools/quick-song-console-shots.mjs --shots <dir>`, headless Chrome, after a change to the page or its CSS)
- `teacher-quicksong-listen.js` (2026-12-10, quick songs stage 3) the quick song page's LISTENING: `song.times` (one
  start per chord name) worked out from the levelled recording, no tapping. Pure maths first (`tqlFeatJob`: a 12-note
  vector every 0.25 s, run in pieces; `tqlPlace`: the chart's chords in order by dynamic programming, and a confidence,
  order x fit, under `TQL_MIN_CONF` no times; `tqlSkips`: a chart that says it leaves chords out, "x2", "Repeat
  chorus", a part with no chord line, gets no times), then the page's side (`tqsListenTimes` keyed by the recording's sha256
  and the exact chord names, so a changed chart or recording never carries old times; the switch "Mark the chords as
  the song plays", `TQS_MARK_DEFAULT` on, 1en pins it; Publish waits for a placement; a recording only stored is read
  back once through `songFileLoadBytes`); loads right after `teacher-quicksong.js` (`node
  tools/quick-song-listen-sim.mjs` and `--breaks` after any change to the maths, 1en pins it; the page's side is in
  `quick-song-console-sim.mjs`; `node tools/quick-song-listen-report.mjs` (ffmpeg, not in checks) measures it on the
  public `audio/` tracks against their cards)
- `teacher-quicksong-card.js` (2026-12-11, the auto practice card, stage A) the ENGINE that makes the Song builder's
  own draft from the quick song page's recording and pasted chart with no taps: `tqcBeat` (the pulse, meter and tempo
  from the onsets' autocorrelation, then `sbAutoGrid`), `tqcBars` (the chart's chord order placed on the followed beats
  by listening, snapped to bars, sections and lyric lines placed), `tqcDraft` (pins where the music is, a draft
  `sbSongWhy` accepts, and `ask`: 'tap', 'meter' or 'chart' when it cannot decide). Pure maths: no DOM, no database;
  the New song page's Practice card switch calls it (`teacher-quicksong-cardui.js`). Loads right after `teacher-quicksong-listen.js` (`node
  tools/quick-song-card-sim.mjs` and `--breaks` after any change, 1en pins it; `node tools/quick-song-card-report.mjs`
  (ffmpeg, not in checks) measures it on the public `audio/` tracks against their cards)
- `teacher-quicksong-cardui.js` (2026-12-11, the auto practice card, stage B) the New song page's "Practice card"
  switch: off by default, shown with a levelled recording and a chord line; on, the engine (`tqcDraft`, through the
  pure `tqcuSolve`) runs in a Worker built from the engine files, the newest run winning; ONE summary line, and only
  these questions: 'tap' (TAP, eight taps, space bar), 'meter' (3 beats / 4 beats / 6/8 in two), 'chart' (publish as a
  sheet, or Fix by hand); one "Check bars N–M by ear" line with Listen there (`tqcuUnsure`: two per-bar onset tests,
  measured on 24 public recordings); the page's preview shows the practice card; Publish writes the card and its draft
  (`songDrafts/{id}` with `auto`); a published card reopens here with its stored beat; Fix by hand writes the draft
  and opens the 7 steps. Loads right after `teacher-quicksong-card.js` (`node tools/quick-song-console-sim.mjs`, block
  18; `node tools/quick-song-console-shots.mjs`)
- `teacher-quicksong-lyrics.js` (2026-12-10, quick songs stage 4) the quick song page's WORDS BY LISTENING: a block
  under the recording (only when there is one): "Write the words by listening", a language choice (Auto, English,
  Spanish; Auto first, 1gd pins it), a status line and two plain lines. The button opens `lyrics.html#console` in a tab
  named `gc-lyrics`, hands it the recording by `postMessage` (the bytes transferred; a recording only stored is read
  back once through `songFileLoadBytes`) and takes the words back: an empty chart box is filled; a box with text gets a
  question that says what would be replaced ("In place of", "Under them", "Nowhere"). The lines' start seconds stay
  in page state (`tqs.wordsAt`), never in the doc. Writes nothing; Cancel, another mp3, the recording removed and
  leaving all tell the tab to stop. Loads right after `teacher-quicksong-cardui.js` (`node
  tools/quick-song-console-sim.mjs` and `--breaks` after any change: block 16, `tools/quick-song-lyrics-cases.mjs`;
  `node tools/quick-song-console-shots.mjs --shots <dir>` walks both pages with a stand-in engine)
- `lyrics.html` with `lyrics/` (2026-12-10, quick songs stage 4) the console-only page that runs Whisper
  (`onnx-community/whisper-large-v3-turbo`, through the vendored `vendor/transformers-4.3.2/`) in the teacher's browser.
  Its own Content-Security-Policy (scripts from this site, WebAssembly, a blob Worker, requests to this site and the
  Hugging Face hosts only; checks.mjs 1gd pins it); in no `sw.js` list, linked from no student file (1gd and the
  precache coverage's `CONSOLE_ONLY_PAGES`). `lyrics/page.js` the page (standalone: pick an mp3; or from the console:
  the recording arrives by `postMessage`, the words go back, and if the console tab is gone they stay here with Copy);
  `lyrics/worker.js` the Worker (made from a blob so it runs under the page's policy; Cancel = terminate);
  `lyrics/engine.js` the ONE adapter to the library (WebGPU only; fp16 encoder + q4 decoder, about 1.6 GB, on a chip
  with shader-f16, q4 + q4, about 0.76 GB, otherwise; Auto picks English or Spanish from the first token's odds in 3
  windows); `lyrics/shape.js` pure: the pieces Whisper hears into lines, its made-up credits, sound tags, lines in
  silence and loops dropped (`node tools/lyrics-shape-sim.mjs` and `--breaks` after any change, 1gd pins it). The
  page, the Worker and the engine RUN in Node: `node tools/lyrics-page-sim.mjs` and `--breaks` (the engine over a
  stand-in library, its option names read against the vendored library's source; 1gd pins it). The
  real library under the policy: `node tools/lyrics-engine-proof.mjs` (headless Chrome, a fake model host; the real
  model never runs there)
- `teacher-sheets.js` (2026-12-07) Manage → Lyric sheets: every sheet a card draws, edited as text; the text is read off the pdf the way a card reads it, checked against every card that uses the sheet (`pcSheetFits`), saved to `sheetEdits/{id}`; "Use the original pdf" deletes it (`node tools/sheet-edit-smoke.mjs`, headless Chrome; rules: `tools/sheet-edits-rules-test.mjs`)
- `teacher-remove.js` Manage → a student's "⋯" (More): "Start this student over…" and "Delete this student's data…" (2026-11-14): one student, typed-name confirmation, a download offered first; the console's only write to `progress/{uid}` is its delete (`teacherRemoveDeleteProgress()`); its markers are `progressStartOver` / `progressDeleted` in `config/class`; a Start over is applied once by the student's own page at its next sign-in (`progressStartOverAtSignIn`, `app/save.js`); a page they already have open saves its old copy again (stated in the dialogs, not engineered away) (`node tools/remove-one-sim.mjs` and `node tools/save-loop.mjs` after any change to either)

## Parts added since the table was written

**Parts the table above does not name yet** (2026-11-25 sweep): app `app/songrequests.js` (song requests), `app/songhelp.js` (2026-11-25: the "song did not load" help pop-up and its "Clear saved songs and reload" button; it never reloads over unsaved work; `checks.mjs` 1fe), `app/cards-views.js` and `app/cards-loop.js` (the practice card's views and its Loop / Build up speed / speed ladder); console `teacher-livemusic.js`, `teacher-manage-layout.js`, `teacher-songrequests.js`.

**Finger View**, now **Fretboard Animation** (one door: the "Fretboard Animation" button in every practice card's song,
`fvCardButtonHtml()` in `app/cards-views.js`; also `?fv=<card id>`, as the "Hear It First" trainer does with its own
adapter):
- `fingerview-site-adapter.js` the one small file every page loads (precached); it does nothing without `?fv=<card id>`,
  and then loads the other three on demand
- `fingerview-core.js` the pure engine: no DOM, loads in Node as `FV_CORE`; it works in bars from the card's window via
  `pcLayout`; notes and chord starts (a chord's fingers only when its shape is exactly `CHORD_DIAGRAMS`', passed in)
- `fingerview-ui.js` the overlay: one 1280x720 canvas, a TAB lane and the neck (`trainerFretboardSvg`); its own transport
  over the site's `snippetSrc`, `pcStopAttrs`, `pcWindow` and `pcLeadShift`; a private song through
  `songFileNeedsLoad` / `songFileWaitThen`; `playNote()` for steps (a chord strummed from the card's own midi); the Song
  and Part pickers; Loop this part and Build up speed (LOOP AND BUILD: `pcLoopHtml()`'s switches, a timeline with the part
  repeated, a second `<audio>` for each lap); the Next chart, bar lines and beats; `FV_DEFAULTS`
- `fingerview.css` its layout, measured at 1366x657
- Tools: `tools/fingerview-proof.mjs` (Node only, about half a second; `checks.mjs` 1ge runs it) and
  `tools/fingerview-e2e.mjs` (headless Chrome through `tools/chrome-wall.mjs`, about two minutes, `--shots <dir>`; not in
  `checks.mjs`, not on GitHub yet)
