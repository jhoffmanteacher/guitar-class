# WORKFLOW.md — Guitar Class

What is open, what was decided, and why. Windows starts with "For Windows", right below; everyone else with
"Where things stand". How the file is kept short and where its history went: "About this file", at the end.

## For Windows (read this first, every time you check)

How Windows works (Jonathan, 2026-11-19: "shift work to windows"):
- `git pull` first. Take the first open W item whose date has come, one at a time, in your own worktree.
- **Commit no "idle" or "checked" line** (each push to main reruns every GitHub workflow and redeploys the site and
  the practice copy, and it collides with other sessions' edits here). Push to main only two short edits per item:
  a line under it when you START ("Windows: started HH:MM"; the Mac reads that as Windows being awake), and the DONE
  note when it is ready to merge. Rebase before each push (CLAUDE.md step 8).
- Push the work itself as a `win/wNN` branch; the Mac or Jonathan merges it. Agents on Opus this week ("This week
  only", below). Reports as CLAUDE.md says: short, counts with denominators, details in one file.
- **Dated items go to the cloud when they can** (Jonathan, 2026-11-19: "put it into the windows section of workflow for
  it to schedule those things"). An item marked "Windows: SCHEDULE" below is not done by Windows: as soon as you read
  it, create a one-time cloud routine for it (skill `schedule`, environment `guitar-class`, `run_once_at` = the time
  the item names, converted to UTC). The routine body ALWAYS carries `"clear_mcp_connections": true` (otherwise the
  server attaches Gmail, Drive and Jonathan's other connectors; check the response shows `"mcp_connections":[]`).
  The routine's prompt is the item's own text, made self-contained, plus: "work on a branch of origin/main; the
  result goes under this item in WORKFLOW.md, pushed to main after `git fetch` + rebase (CLAUDE.md step 8)". Then
  push ONE line under the item, "Windows: scheduled <routine link> for <local time>" (it counts as the item's
  "started" line), and go on to the next item. A routine cannot be deleted from Claude: Jonathan does that at
  https://claude.ai/code/routines.
- **Song requests are the Mac's** (Jonathan, 2026-11-20: "song requests are being handled by mac"): the request page, its
  YouTube links and any play-along made from them. Windows does not pick them up, even when asked in passing.

- [ ] **W25 — the activities smoke on GitHub: a page where some app parts never ran (not urgent).** The Note Call
  walk (`noteCallWalk`, `tools/smoke.mjs`) reloads (`Page.navigate`, 3.5 s, `pageLoaded()`: `readyState` complete)
  and in 3 of the last 42 activities walks on main (`11ff03f`, `f9bc655`, `9cb56dd`; also `a0f4047`) found a
  different set of parts never ran (`snipStop`, `isBuiltSongId`, `pcStop`, `NC_LEVELS` … not defined). The Mac's
  runs are clean; its 2026-11-02 flake (`chordDiagramSVG` not defined after a reload) looks the same. Each run's page
  shows the error list without signing in, e.g. https://github.com/jhoffmanteacher/guitar-class/actions/runs/44483184053.
  First decide: can the SITE end a load with parts missing (a part's fetch failing, maybe through the service worker,
  which a slow Chromebook would meet too), or only the harness? Ideas: log every failed request and the service
  worker's answers in that walk (the smoke's `NOISE` filter hides `net::ERR`), slow the CPU
  (`Emulation.setCPUThrottlingRate`), repeat the walk 50+ times, a `ci-try/w25-<x>` branch for GitHub. A fix in the
  load path (`sw.js` code, load order, `app/boot.js`, `app/start.js`) is Always Reviewed with `slow-load.mjs` and
  `update-reload-loop.mjs`; a harness-only fix ships Fast with its break-it proof. Report the cause and N of M walks
  failing before and after.
  Windows: started 09:23 (2026-11-19).
  Windows DONE (2026-11-20), ready to merge: `win/w25-fix` (a1020de, 3b19117, 1de76ab; Fast, harness only, `tools/smoke.mjs`).
  Cause: on GitHub's runners Chrome itself cancels a reload's in-flight defer scripts (`net::ERR_ABORTED`, ~100-150 ms
  after the commit); the worker, its cache and the server held the full files, no page code navigated or stopped, the
  worker stayed running. 28 of ~600 reloads after a cold boot failed, 0 of ~700 in every other pattern, 0 on Windows
  (bfcache on/off A/B inconclusive). Fix: `pageLoaded()` checks each app part's first top-level name; a reload with
  parts missing is noted and reloaded once; still missing = a ✗ line naming them (the site's bug). Break-it: a planted
  throw in `app/cards-loop.js` -> 15 of 15 reloads caught, retried once, "15 still did not", exit 1. GitHub on
  `ci-try/w25-fix`: 5 of 5 smoke areas pass. Before: 4 of ~46 main activities walks failed. `win/w25` holds only the
  diagnostic notes (do not merge); `ci-try/w25-diag` and `ci-try/w25-fix` can be deleted.
  **2026-11-24 (Claude on Windows, Jonathan: "look at W25"): NOT merged, parked.** `win/w25-fix` was never merged (it
  still is one file, `tools/smoke.mjs`, +43 -3, and merges into main with no conflict). Of the 21 failed "Browser
  tests" runs on main since 2026-11-18, 5 are the "<name> not defined" symptom (all 2026-11-18 .. 11-20, the days the
  app was cut into parts; the last 2026-11-20 18:14 UTC, run 44790829056) and none since; the other 16 are other
  causes already fixed or unrelated (ResizeObserver 1, Chrome install outage 1, song tiles / card keys 7, play-along
  view switch 3, a Spanish card title 2, the practice-minutes strip 1; table in that session's scratchpad). Merge the
  branch (rebase, `node tools/checks.mjs`, Fast) if the symptom comes back; until then leave it.
- [x] **W26 — on or after 2026-11-26: is the accessibility scan ready for its ratchet?** DONE 2026-11-27: the ratchet
  is ON (see "Where things stand"); the lines below are the evidence as it was written before the switch. Read GitHub's "a11y scan"
  job on every push to main from 2026-11-19 on: its annotation "a11y: against the baseline: N new signatures, M gone"
  is on each run's page without signing in (the public API allows 60 reads an hour; the run pages are not limited).
  Write under this item: runs read, runs with a new signature, and what each one is. Do NOT switch it on:
  `A11Y_RATCHET` in `tools/smoke.mjs` is Jonathan's call (planned 2026-11-27), then one `site-reviewer` round.
  **Windows: SCHEDULE** for 2026-11-26 at 7:00 AM Pacific, model `claude-sonnet-5-5` (reading and counting only;
  the public pages need no sign-in and no browser).
  Windows: scheduled https://claude.ai/code/routines/trig_011u2gbkdE7fC3GsUzfnLyYh for 2026-11-26 7:00 AM Pacific.
  Result (cloud routine, 2026-11-26): 79 of 81 pushes to main since 2026-11-19 had an a11y job that finished and
  printed its annotation (2 were cancelled, 2026-11-23 17:31 and 17:51 UTC: not run). Runs with a new signature: 0 of 79
  (every one reads "0 new signatures, 0 gone"), so no rule, element or first commit to list. All 79 print the same scan
  line: "0 rules with findings, 0 elements, on 0 of 12 screens scanned (axe-core 4.14.0, English only)"; the ratchet is
  still off. Not switched on.
  **Read early on 2026-11-24 (Claude on Windows, with `gh`; Jonathan asked for it): 73 runs of "Browser tests" on main
  since 2026-11-19 (first push 11ef3268, last 982194ea).** The "a11y scan" job ran in 68 of them: all 68 say "0 rules
  with findings, 0 elements, on 0 of 12 screens" and "0 new signatures, 0 gone". The other 5 did not run it: 2 were
  cancelled by a newer push (445a320b, 7efe39bc, 2026-11-23) and 3 were manual or scheduled runs that skipped it
  (2026-11-21). Runs with a new signature: 0. The baseline file holds 0 findings (22 screens, both languages), so with
  the ratchet on ANY finding axe makes fails the run. The routine above still reads again on 11-26 (adds 11-24 .. 11-26).
  **Both languages, 2026-11-24 (Windows, `node tools/smoke.mjs --only a11y`, exit 0): 0 rules with findings, 0
  elements, on 0 of 22 screens; 0 new signatures, 0 gone.** Axe could not decide (listed, never counted):
  color-contrast 155, label-content-name-mismatch 17, skip-link 1. Not scanned at all: games mid-play, the tuner, the
  mic panel, tool popups and other modals, the narrow-window drawer, Module Review, exit checks, 5 of 6 Song Journey
  pages, keyboard order and focus: the ratchet does not cover those.
  **Switch-on scheduled (Jonathan, 2026-11-24: "schedule the other things to run in the cloud on 11/27"):** cloud
  routine https://claude.ai/code/routines/trig_01GQnmbEwRvA9vNbiy7ju77i, once, 2026-11-27 7:00 AM Pacific, Opus. It
  extends the run count, stops (and writes the finding here) if any run has a new signature or a scan lists a
  finding, otherwise sets `A11Y_RATCHET = true`, runs one fresh `site-reviewer` round (Opus, high), pushes, reads
  GitHub's result and reverts the switch itself if the ratchet turns the run red. The Friday check runs that night as usual.
  **Result (that routine, 2026-11-27): switched on.** 35 "Browser tests" runs on main from 2026-11-24 00:00 UTC to
  4d798297 (2026-11-27 00:20 UTC) read through the public API; the a11y job ran in all 35 (5 runs were cancelled by a
  newer push after it finished) and every one printed "0 new signatures, 0 gone" (34 of 35 new since the 2026-11-24
  read; 982194ea is in both). Runs with a new signature: 0 of 35. One a11y job was red (1bac1557, 2026-11-26): a
  setup error, "the screen is not the sign-in screen", fixed by the next push 4d798297; not a finding. With the earlier
  68, 0 new signatures in 102 runs since 2026-11-19; the both-language scan above lists 0 findings.
- [x] **W27 — on or after 2026-12-01: remove the split bridges.** The spec is `todo.md` → "Remove the 2026-11-16
  and 2026-11-18 split bridges" (`grep -n "DELIBERATE BRIDGE" coach-*.js` finds 6; keep the two `typeof` guards it
  names). One commit. It touches load order: Always Reviewed (`site-reviewer`, Opus at high this week), with a golden
  snapshot before and after (`--compare` identical), `node tools/slow-load.mjs`,
  `node tools/mic-sim/coach-take-save.mjs` and the full checks. Delete the todo.md item in the same push.
  **Windows: SCHEDULE** (the cloud CAN run headless Chrome: the Look A run of 2026-11-19 used
  `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` through a wrapper that adds `--no-sandbox`, and ran
  `tools/console-layout-smoke.mjs` there; put both facts in the brief): a routine for 2026-12-01 at 7:00 AM Pacific, model `claude-opus-5-5`, pushing its work as `ci-try/w27` and
  never to main (the Always-Reviewed review and the merge stay with the Mac). If it cannot, or nobody has written
  down the answer by 2026-12-01: Windows does it as before.
  Windows: scheduled https://claude.ai/code/routines/trig_01QaU4ym5Rto8GuhJG8MZacF for 2026-12-01 7:00 AM Pacific (Opus, pushes `ci-try/w27` only).
  Cloud: built on ci-try/w27 (51f795eb); golden identical (1661 of 1661 files), slow-load 20 of 20 loads 0 errors, coach-take-save 9 of 9, checks pass.
  DONE 2026-12-01 (cloud, Jonathan approved the merge from the cloud): `ef2643ad` on main, Review: Reviewed (site-reviewer, 1 round; 0 BLOCKER, 0 MAJOR); `DELIBERATE BRIDGE` now finds 0 of the 6.
- [ ] **W28 — when nothing else is open: the most misleading old-name comments.** `todo.md` → "Small things" →
  "Comments that still say `app.js` / `coach.js` / `teacher.js`": in `index.html`, `tuner.js`, `guitar-diagrams.js`,
  `config-main.js`, `tabs/journey.js`, `live-quiz.js` and `fab-tools.js`, make each comment name the part
  (`app/<x>.js`, `coach-<x>.js`, `teacher-<x>.js`). Leave `sw.js` alone (its comments wait for its next real change).
  Comments only, so the full checks prove no code moved; Fast, no reviewer. Shrink the todo.md item in the same push.
  DONE (2026-11-24, `wo/w28-comments`, Fast): 66 comment lines in the 7 files now name the part; 66 of 66 changed lines proved comment-only.

---

## Where things stand (updated 2026-11-27)

Update this block whenever an item opens or closes.

**Shipped 2026-12-18: one-command landing** (`node tools/land.mjs`, CLAUDE.md step 8). Rebases a site branch onto
origin/main, settles only the sw.js version/audio-hash and both-added CHANGELOG/WORKFLOW clashes, runs checks.mjs
(skipped for Markdown no check reads; links only when a link was added) plus the Node proofs which-loop.md names
for the changed files, fast-forwards main, prints `LANDED main <hash>`. Its file → proof table (`LOOPS`) copies
`docs/which-loop.md`: change both together.

**Shipped 2026-12-17: play-along builder** (work order `playalong-builder/WORK-ORDER-playalong-builder.md` in the
Claude project files). Start line: "Build the play-along for these two files with skill build-song." (record mp3 +
his chart). Code does the build (`node tools/song-build.mjs prepare|apply|list|upload`, README in `tools/song-build/`;
`tools/song-analyze.py`, `tools/song-chart.mjs`, `tools/song-words.mjs`, `tools/song-sheet.py`, spec v2 in
`tools/new-playalong.mjs`); agent `song-first-pass` (Opus, medium) answers the flags; only Jonathan's flags reach him;
live once nothing is open. 6/8 songs build; photo charts go live without a read-back. Part 6 timed run (Ain't No
Sunshine, scratch copy): about 16 min, about 10 without trips, 1282 of 1371 fields equal to ca-89 (differences:
captions, Full-only chord level, anchor 1 ms). Out of scope: solos and lead parts (`WORK-ORDER-solos.md`, own thread);
`upload` not yet exercised end to end. An xhigh review of the whole builder is next (Jonathan, 2026-12-17).

**Open 2026-12-12: Finger View** (hidden prototype; work order `fingering-view/WORK-ORDER-fingering-view.md` in the
Claude project files, not in this repo). Part 1 shipped: `fingerview-site-adapter.js` (on every page, does nothing
without `?fv=<card id>`; returns in the console), `fingerview-core.js` / `fingerview-ui.js` / `fingerview.css` (loaded
on demand). Open it signed in on the student site: `/?fv=ca-10`. Sound only through the card's song and `playNote()`;
`stopCardAudio()` stops it. Proofs: `node tools/fingerview-proof.mjs` (inside checks 1ge) and
`node tools/fingerview-e2e.mjs --shots <dir>` (headless Chrome). Part 2 shipped the same day: every practice card
opens (`/?fv=ca-62`, `/?fv=ca-89`), chord dots with the library's finger numbers only for an exact `CHORD_DIAGRAMS`
shape (22 of 28 chord cards; plain dots on ca-35, 37, 41, 42, 51, 88), O and X at the nut, "Next: G" and rings in the
last beat, Song and Part pickers (`&part=<n>`). A gliding dot is drawn lifted with a streak (Jonathan, 2026-12-12).
Waiting on Jonathan: the defaults in `FV_DEFAULTS` (Normal speed, record plays the guitar, dot travels, 1 bar lead-in,
8 beats of TAB on screen, Whole song, rings 1 beat ahead) and finger numbers for riffs (no card note has one).
**2026-12-31** (Jonathan's pick of four, from six ideas): Loop this part and Build up speed in the view (`fvLoopTimeline()`,
two `<audio>` elements as on the card), the view opening as the card stands (`fvCardState()`), the Next chart
(`fvDrawNext()`, in place of the words "Next: G" at the bottom), bar lines and beat numbers (`fvDrawBeats()`), dark discs
behind the rings and X's at the nut. Not picked, so not built: finger numbers for the chords and riffs that have none, and a
"Practice this change" button to Open Chord Practice.

**Open 2026-12-09: quick songs** (Jonathan: a song typed as a chord sheet, with its recording; design, decisions and
stages: `song-quick-build/design.md` in the Claude project, not in this repo). **Stage 1, the reader**, is the new part
`app/quicksongs.js` (a `builtSongs/{id}` doc whose `song.kind` is `'sheet'`; the view and its player; the console's
lists and preview read it). Proof in a browser: `node tools/quick-song-shots.mjs --shots <dir>`; the smoke's
`quickSongWalk` clicks the controls and reloads. **Stage 2, the console page** (built 2026-12-09, branch
`quick-song-stage2`, waiting for its review): `teacher-quicksong.js`, Song builder → "+ Quick song" (also a "Quick song"
button on a song request): title, artist, the chart pasted or read from a pdf, an optional mp3 levelled like the
Volume step, a live preview drawn by the student renderer from the exact doc, Publish in ONE transaction; Delete…
as the builder's (no Unpublish: with no drafts it lost the chart when the tab closed; Hidden in the Songs view is the
reversible way); no drafts. Proof: `node tools/quick-song-console-sim.mjs` (and `--breaks`; 1en) and
`node tools/quick-song-console-shots.mjs --shots <dir>` (headless Chrome). Stage 2 writes no `times`. Open for
Jonathan: equal chord times (R1-7). **Stage 3, the chords placed by listening** (built 2026-12-10, branch
`quick-song-stage3`, waiting for its review): `teacher-quicksong-listen.js` works out `song.times` from the levelled
recording (after levelling, and once typing stops when the chord names change); a switch "Mark the chords as the song
plays", on by default; a poor match (confidence under 0.33) publishes the still sheet with its recording and says so in
one line. Measured on the eight public tracks: within 3 points of the research on 8 of 8 (83% of the band songs'
time placed right); right charts 0.419 to 0.931, other songs' charts at most 0.262. Review 3: a chart that leaves a
part out without saying so (intro, a repeat, the last fifth) keeps its times, 24 of 24, with the chord marked on the
right LINE 1% to 100% of the time (under 60% on 5); a chart that says so ("x2", "Repeat chorus", a part with no chord
line) publishes without times and the page names the line; the placed line says to write every part out. Proof: `node
tools/quick-song-listen-sim.mjs` (and `--breaks`; 1en), `node tools/quick-song-console-sim.mjs --breaks`, `node
tools/quick-song-listen-report.mjs` (ffmpeg), `node tools/quick-song-console-shots.mjs --shots <dir>`.
**Stage 4, the words by listening** (built 2026-12-10, branch `quick-song-lyrics`, waiting for its review): a
button on the Quick song page opens `lyrics.html` (console-only, its own policy, in no `sw.js` list), hands it the
recording and takes the words back; Whisper large-v3-turbo runs in the teacher's browser on WebGPU (the model, about
1.6 GB, downloads from Hugging Face once). The real model has never run here (no GPU, Hugging Face blocked): the first
real test is the teacher's (`stage4b-details.md` in the Claude project has the three steps and every line that never
ran for real). Proof: `node tools/lyrics-shape-sim.mjs` and `node tools/lyrics-page-sim.mjs` (each with `--breaks`; 1gd), `node tools/quick-song-console-sim.mjs
--breaks` (block 16), `node tools/quick-song-console-shots.mjs --shots <dir>`, `node tools/lyrics-engine-proof.mjs`.

**Moved 2026-12-14:** the Done notes of 2026-11-17 to 2026-11-27 are in `docs/workflow-history-2026-11-17-to-28.md`.
Two "Still open" leftovers are inside them: the live-quiz line under "the whole-site sweep" and its "Still open, worth
doing" (a second Chromebook after a Delete).

**Done 2026-11-20: three new Play Along songs, all BUILT songs, imported by Jonathan** (not the coded cards the
handoff asked for: he chose built songs once Import was shown to work; the coded-card commits are kept on the local
branch `local/coded-songs` of the Mac, never pushed). "Sailor Song" - Gigi Perez (`sb-sailorsong`, 4/4, 95 bpm,
bar 1 at 9.023 s; the bass notes moved beat 1 from the tool's pick, 9.971 s), "유성 (Falling Star)" - Madmans Esprit
(`sb-fallingstar`, 4/4, 120 bpm, bar 1 at 4.000 s: beat-audit found the first guess 253 ms late; the chords come from
the record's bass line, not from the thin web chart, and are UNCHECKED BY EAR) and "Recuérdame (Arrullo)"
(`sb-recuerdamearrullo`, 4/4, a beat map of 22 bar times from the Moises pair, bar 1 at 1.893 s = the first loud
beat; the first build was 3/4 from 1.133 s, which was a fade-in). Things to know:
- `new-playalong.mjs --built` refuses a `cents` shift that delays the audio 10 ms or more; rubberband's 18-cent shift
  delays it 23.2 ms. Sailor Song was built from a pre-shifted, delay-corrected wav (`adelay` 1114 samples at 48 kHz,
  measured 0.01 ms against the upload) with no `cents` in the spec. The tool itself still refuses such a shift.
- A record's tuning can move through the song (Sailor Song: +22 cents early, +10 late), so the whole-file TUNING
  reading of a shifted copy is not "original minus the shift" (it read +8.7 after an 18-cent shift).
- Slow files outside +-1 LU were levelled with `--accept-spread` on the coded route (Jonathan said levels matter
  mainly for whole-class songs); the built route has one file and no slow copy.
- An imported song's Beat step in the Song builder has no meter buttons: to change the meter use "Clear this step"
  (the imported bars are gone), or rebuild the Import file with `new-playalong.mjs --built` (same id replaces).
- `scipy` is not installed on the Mac; `tools/beat-map.py` ran from a scratch venv (numpy and scipy).
- Still Jonathan's: delete the temporary branches `transfer/recuerdame-moises` and `transfer/recuerdame-import`
  (the repo is public; they hold the audio); check each song by ear as a student; Falling Star's chords above all.
- **Sailor Song: capo 4, rebuild on the Mac** (Jonathan, 2026-11-20: "check if there's a capo... there are more parts
  of it too. check out the youtube tutorial"; he picked "Capo 4 + easy shapes"). Built songs now take `song.capo` 1-9
  (`app/builtsongs.js`; `new-playalong.mjs` spec field `capo`): chords written as played (C Em G, not E G#m B), the
  line reads "Capo on fret 4.", a tapped chord sounds 4 higher. Open: rebuild `sb-sailorsong` with `"capo": 4` and its
  other parts after watching the tutorial (`rpoyXduMZZw`, cut at 551 s; the cloud session could not open YouTube or
  any chord site), then Jonathan imports it. Import only once this code is on main: an older page drops a doc with
  `song.capo`. Then a CHANGELOG entry.

**Waiting on Jonathan (none urgent).** His list is `todo.md` → "For Jonathan". Also:
- Which of this week's changes get a Fable review (the list under "Opus reviews" below). The Friday check routine
  (`trig_016m5HTbmhxb2oEqDaefQurB`) is ENABLED again (Jonathan, 2026-11-23); its next run is Friday 2026-11-27, 11 PM
  Pacific, and covers everything since `last-run.txt`. The one-time routine `trig_016pjBWVDN5ychbioZJqmVEf` (set to
  re-enable it on 2026-11-27) is no longer needed; Jonathan can delete it at https://claude.ai/code/routines.
- The three Friday-check product calls are settled (Jonathan, 2026-11-19): the Games heading now says "Notes on the
  fretboard"; the practice-minutes keepalive's dead-link loss (up to about 60 s, `practice-minutes.js` ~1082) is
  ACCEPTED; no "goal reached" toast on a Journey page is LEFT as it is. Do not raise the last two again.
- The old-page tool (W22) stays parked on `origin/win/w22` (round 4 found a MAJOR) until a part split needs it.
- The visual re-design look STARTED 2026-11-19 (Jonathan: "start redesign"): pictures only, two looks on three screens,
  in `Claude outputs/redesign-2026-11/`. He picked Look A, "Tidy plum" (2026-11-19). A cloud routine BUILT it on `ci-try/look-a` (tip 09357bf, 2026-11-19:
  full checks 0, 1s 807 pairs ≥ 4.5:1, 52 rules folded in, `--text3` a touch darker to pass 1s, a new dark
  `--rail-active`); GitHub's browser tests, practice copy (7-day preview) and rules runs on it all passed. LIVE
  2026-11-19 (Jonathan looked at the preview: "Ship it to students"): aa4b672 + 67acfa3 (sw.js) on main, pushed by a
  one-time cloud routine; GitHub's English smoke (5 areas), slow-load, update-reload-loop and the a11y scan passed on
  67acfa3. W15 follows. `look-a-spec`, `ci-try/look-a` and `ship/look-a` are his to delete.

**Dated** (queue written 2026-11-23, Jonathan's list a-f; any session can pick these up):
- a. 2026-11-26: W26, the accessibility scan's counts (a cloud routine is already scheduled for it,
  `trig_011u2gbkdE7fC3GsUzfnLyYh`; spec under "For Windows").
- b. DONE 2026-11-27 (see the top of "Where things stand"): switch on the accessibility scan's ratchet after a week of 0 new
  signatures (W26 counts them), then one `site-reviewer` round. The Friday check also runs that night, 11 PM Pacific
  (`trig_016m5HTbmhxb2oEqDaefQurB`).
- c. DONE 2026-12-01: removed the split bridges (W27).
- d. Whenever Jonathan decides: a Fable review (he names it; CLAUDE.md "Opusplan") of this week's Fast changes. Suggested
  targets: the live "Hear the chord change" game (friday-findings Part 5, `live-changes.js`, `6be9381a`) and the
  full-screen exit in the shared nav (Part 4, `syncExploreNav()` in `app/shell.js`, `18950838` + `f009eeb8`).
- e. Summer (add to skill `summer-reset` when touched): fold the two near-twin text sizes (0.8437rem, 0.9rem) into
  named sizes, a change that moves pixels; the switched-off "pre-loaded below" step in module-4 (1do refuses any edit
  there); the out-of-scope "below" / "abajo" at `tabs/sweet-child-o-mine.html:206` and a Spanish "de arriba" in a
  Module 4 Challenge step's "Stuck?" tip; keeping a built song's first "Date added" needs a two-step format change
  (a reader first, then the writer).
- f. Jonathan's own: the Chromebook strum-check takes; delete the cloud routine "WO friday findings Part 5:
  chord-change game joins" (`trig_01YJq53MxkeHHF4Mg5xpL7Ug`) at claude.ai/code/routines (Claude cannot delete routines).
- Left out of friday-findings Part 5: a NEW tab opened mid-song still has the stale clock stamp (needs a console
  write); the console's round lifecycle is not in `tools/live-changes-sim.mjs`.
- golden.mjs now has a made-up "Hear the chord change" round (`86258a07`): the next golden compare shows the
  chord-change pictures as new files, not as changes.
- About mid-December: Power Chord Switch leaves the class; aim listening work at the Listening Coach and the other
  mic features. Its takes and timing rules stay, as the base for a chord switch game ("Power Chord Switch: where we
  stopped").

**Watch:**
- The first classes on rule A. On the recorded takes, Power Chord Switch "right" fell from 322 to 296 of 416 changes.
  Takes recorded from 2026-11-19 are the real test (`node tools/mic-sim/takes-in.mjs`, then the closed loop).
- The 7 private songs: each Chromebook downloads a song once; the month's count is in Manage → Song files (6 GiB).
- GitHub's browser tests: Chrome's install gets a second try since 2026-11-19 (`browser.yml` header); the
  activities smoke's other red is W25.

**Opus reviews, for his Fable pick** (Jonathan, 2026-11-16: "heavy fable use this morning ran up my total. we can
run opusplan stuff"; made the standing rule 2026-11-20: every spawn is Opus, reviewers included, and a Fable review
runs only when he names one; CLAUDE.md "Opusplan", the agent files pin Opus). These were reviewed on Opus; he may
name any of them for a Fable review:
- Reviewed on Opus instead of Fable: no name on a mic take (`3792deb`, `e25f0d5`; a cloud review); Play Along
  highlight timing (W16); Look 1 Parts 4-5; W24 (the `app/cards.js` split); both `coach-core.js` splits; rule A.
- Already reviewed on Fable: the sign-in load fix (round 1); the Chords / Tab switch (W23, both rounds, by mistake);
  Look 1 Parts 1-3 (rounds 1 and 2).

---

## Working conventions

- **Two Claude sessions at once → each in its own git worktree** (`git worktree add ../guitar-class-<tag> -b work-<tag>`).
  One index shared by two sessions swept unrelated work into `6dcf68c` (2026-07-12). On the Mac a SessionStart hook
  (`~/.claude/hooks/cc-session-lock.sh`, in `~/.claude/settings.json`) reminds Claude; it does not move the session.
  Windows: by hand. CLAUDE.md → "Parallel sessions share one `origin`".
- **Cowork can't push; Claude Code on the web can** (2026-07-23; narrowed to Cowork 2026-09-04, when a web session
  pushed `d0e3dfa` to `main`). The web session cannot reach the live site (proxy 403: no `--live`, link check = warnings
  only). Patch-pair handoff: skill `session-handoff`.
- **Single-flow modules (2026-07-23):** a set with only `stations.b` renders one learn tab straight into the checklist:
  `tabTitle`/`tabSub` (+`_es`) on `stations.b`, `checklistSub` (+`_es`) on the set. Module 13 (`module-13.js`) is the
  first; its 4 checklist skills are the graded in-class assessment rubric.

---

## Open work

Only what is still open. The Friday check writes its open findings here (skill `friday-check`). The items closed
before 2026-11-19, with the decisions that bind (the stopped-game headline, the grid step cap, the count-in, the
top-tempo advice, the smoke watchdog, school accounts), are in `docs/workflow-history-to-2026-11-18.md`, section 2.

- [ ] **Student mic recordings back on after the break** (Jonathan, 2026-12-19): new student takes replace the old
  ones. The 19 out-of-date Power Chord Switch summaries moved to `tools/mic-sim/takes-retired/` (24 current ones stay);
  he deletes the old recordings himself. When new takes come in: `node tools/mic-sim/takes-in.mjs`.
- [ ] **Friday check 2026-12-26: findings left open** (27 Fast commits reviewed, 3 areas, Opus xhigh; the fixes shipped the same
  night with `Review: Friday check`). Nothing waits for Jonathan:
  - Tuning Simulator: the answer row reads [Too low — tighten] [Too high — loosen], and since 74a76fa8 the pegs under it read
    [Loosen] [Tighten], so the left answer goes with the right peg (`tuning-sim.html` ~885). The answers match the needle (low
    = left). DECIDED, leave it (Jonathan, 2026-12-26: the peg being turned can be any of the 6). Don't re-flag.
  - DECIDED 2026-12-26 and shipped: the caught-up card says "Your new work is all marked complete."; "Wayfaring Stranger" is
    Medium (the builder still proposes Hard for 7+ chords, `tools/song-build/draft.mjs` songsLevelRule).
  - ON HOLD (Jonathan, 2026-12-26: "Not until we change other rules too"): `issueReports` in `firestore.rules` takes any
    `createdAt`. Add `createdAt == request.time` (as songRequests has) the NEXT time the rules change for another reason, so he
    pastes once. The console copes without it. Don't ask again before then.
  Not fixed, small and older: Clear on an activity's Students tab drops keyboard focus (`teacherRepaintActivityStudents`); two built
  songs whose titles have no a-z or 0-9 share one Songs row; no test names the missing Today tick on Semester 1 cards.
- [x] **Friday check 2026-12-19** (129 Fast commits reviewed, 3 areas, Opus xhigh; 11 fixes shipped that night with
  `Review: Friday check`). His calls the next morning: Semester 1 cards no longer count as "next" and no longer send a student to In-Class
  Activities at sign-in (caBlockers, teacherBlockersFor, journeyBlockers; the "everything is done" wording stays); a Core song's
  Songs-page Play Along counts in the console; a Core row following a Hidden top card is moot (he doesn't hide them;
  the play-along opens on Full chords with a Power switch). Not fixed, small: What's Next? drill, Pause then Start
  restarts at the count-in and the first speed (fingerview-game.js ~304); a deep link to a finished Module 1-3 card
  opens Completed, not Semester 1 (app/activities.js ~39); keyboard focus is dropped after the Songs Genre pick
  (explore.js ~392), the console's Video-only / Back buttons (teacher-songs.js ~395, also flashes "Loading…"), "Show
  account ids" (teacher-accounts.js ~271) and What's Next?'s round-end paint (fingerview-game.js ~204); "1 songs"
  (teacher-songs.js ~302); "Written answers" vs "Written responses" (teacher-students.js 815/841); 'games.fb.readyHow'
  says "on the beat" where some notes land off it; the in-class-activities skill's songs-links.md still describes
  the removed Core tiles. Also (Jonathan, 2026-12-19): a Semester 1 card is never in Today's activity and has no Today tick.

- [ ] **Friday check 2026-12-12: findings left open** (72 Fast commits reviewed, 4 areas, Opus xhigh; the 18 fixes
  shipped the same night with `Review: Friday check`). Waiting for Jonathan:
  - ca-29 (Watchtower) now has three switches; the Full / Power pair sits unlabelled on the Recording row and the
    switches take two rows (1er's one-row rule was switched off for these cards in e5be2a31). How to label it: his call.
  Not fixed, small: a power-chord-only chart gets a Full/Power switch that changes nothing (teacher-quicksong-card.js
  ~610); sheets.js ~279 drops a later page's first lyric line if it starts with the title (no sheet hits it today);
  the "check bars by ear" line caught 19 of 20 synthetic slowing endings. Process: bf60c383 changed `app/save.js`
  (one line, navigation only, safe) under `Review: Fast`; a danger-zone file is never Fast.
- [ ] **Review findings left after the 2026-12-03 clear-out** (the Monday 2026-11-30 Fable review, the Friday checks of
  2026-11-23 and 2026-11-30; the rest were fixed 2026-12-03, see "Recently shipped"). Jonathan, 2026-12-03: a console
  reload mid-song is re-scored (shipped); NO D-string power-chord spot for capo songs; Luna's "Fmaj7" and Module 8's
  "con el maestro" stay as they are. Still open:
  - A late sign-in load (`progressLoadRetryBusy`) no longer waits for a kept Record mine take: the redraw strands it
    (Play mine goes off). Saved reps were judged to outrank a take that is never saved.
  - The Saw chase band (`7f719aad`) adds about 60 px under every Reveal on the stage; no 1366×657 shot with the switch
    on has been looked at.
  Small, for whoever next touches the file: `module-4.js` ~711 "Shapes are pre-loaded below" (Part 2 of the 2026-11-23
  work order, left for the Module 4 thread); `pcRetrack` (`app/cards.js` ~1314) drops `keepBuild` on a private-song
  restart; Echo's Start with the mic live gives no message; release day (`PC_RELEASE_DAY_SLOW`) notes stand if it is
  ever turned back on (3 of 4 restarts fall back to the Intro-only lap; 9 comments and 2 skill files).
- [ ] **Friday check 2026-12-05: findings left open** (54 Fast commits reviewed; the fixes shipped are in the
  "Friday check 2026-12-05" commit). Jonathan, 2026-12-05, fixed the same day: Module 5's plan lines, Riff Runner's
  description, ca-54's Show it and pop-up, and the Saw chase now moves in 20 small steps and keeps its spot.
  Still his call:
  - Saw chase: if a game still starts back at the beginning (the code carries the distance since 2026-12-01), the
    console's browser may be clearing site data, and the Saw chase switch would then turn itself off too. (Decided
    2026-12-05: a catch snaps the guitar's neck, no ukulele, and every new game starts with a whole guitar.)
  - Practice cards fold while playing: the directions line is now hidden in place (Stop stays under the pointer), so
    it no longer frees its 20 px. If he wants that space back, Play needs another way to stay put.
  For whoever next touches the file (each a small fix, not urgent):
  - Hear the chord change (`live-changes.js`): the kept place is removed (~675) before the cut write, and a failed
    write is not tried again, so a later Stop scores the whole section; `lqCcCutThenReveal` (~704) compares the
    console's clock with database time, so a console clock 2 s fast can Reveal before the Chromebooks send; leaving
    the Live games view mid-song (`teacher-core.js` ~1482) keeps no place either. Judge path: review deep.
  - Songs page list: (the ca-34 / ca-35 case is gone: ca-34 became ca-35's help ladder, 2026-12-07); 1ch counts rows in English only, so a Spanish-only title typo that
    splits a song into two rows stays green; the smoke clicks the sort and language buttons but never reloads.
- [x] **Watchtower's 8 recordings are private song files (2026-12-02).** Jonathan uploaded and verified them; the
  Journey page plays a private file (`tabs/journey.js` loads `../app/songfiles.js`; `tools/journey-songfiles-loop.mjs`),
  Call the Chord and Echo wait for a private file, and the console's Chord Changes loads it when the song is picked
  (Jonathan, 2026-12-02). The old git history still holds the public copies (Jonathan, 2026-12-02: leave it).
  1dx now checks every `snippetSrc(` caller and that each Journey page's data-audio* matches `SNIPPET_TRACKS`.
  Open, Jonathan's call: after a month-limit or not-uploaded failure, the console's Chord Changes section buttons stay
  enabled, so a round can open that cannot play (review B2 R2-4, 2026-12-02).
- [~] **`tools/smoke.mjs` finds functions not defined after a page reload** (2026-11-02 on the Mac; 4 times on
  GitHub since 2026-11-14): W25, under "For Windows".
- [ ] **ca-43 Note Call through a real guitar and a Chromebook mic:** not recorded as done (2026-10-31).
- [ ] **Speed-up activities (Jonathan, 2026-11-29):** song cards open at Normal on release day too
  (`PC_RELEASE_DAY_SLOW` false); speed-up practice gets its own activities, like ca-54 (the Sweet Child Speed Ladder).
  Which songs and sections next: his call.

**Deferred, not rejected** (only when Jonathan asks):
- Fretboard Tap (2026-09-12): a chord-builder type, a per-student tap breakdown, sharp and flat targets.
- Exit checks (2026-09-09): a console toggle for `retake`, a `chordName` item, a per-class average, the
  `kind:'check'` schema in the `guitar-class-activity` skill.
- Site audit (2026-09-05): caching `config/class` in the console, per-key save dirtiness, Note Hunt's colour-only
  round dots.
- Song Journey Metronome (2026-11-16): taking back every unsounded click on `seeking` removed the last doubled
  clicks (2+2 → 0+0 in one 80-seek run); it changes the QUEUED CLICKS rule, so it was not shipped.
- The Listening Coach's grid (`coachMatchEvent`) is uncapped (up to 270 ms at 30 BPM); the chord games cap it at
  60 ms (2026-11-07).

---

## Recently shipped

Newest first, 5 lines at most each ("About this file"). Older entries: `docs/workflow-history-to-2026-11-18.md`,
section 3; what is live since 2026-11-17: "Where things stand".

- **2026-12-26 — Loop Maker** (`coach-loopmaker.js`, Games page, "Chord switching"; Jonathan: "Do something … you think
  students might like"). Four chords and a beat, looped with drums, bass and guitar. No mic, no score, no XP. The loop is
  not saved (Claude's call: a saved loop is a per-student write, Always Reviewed). The games smoke clicks it.
- **2026-12-22 — 3D guitar in the Tuning Simulator, and a hand on the pegs** (Jonathan: "Yes, quiz and simulator"; "Add an
  animated hand to the tuning pegs"). `load3d()` in `tuning-sim.html` adds `tuning-guitar.js` after load (`still: true`: no
  sound, no picking); the flat drawing stays until 3D is ready and comes back if it gives out. The hand (`holdTuner()`) is
  the strumming hand mirrored, a LEFT hand, and re-grips every quarter turn. `?view=3d` / `?view=flat` for a look.
  Buttons "Loosen / lower", "Tighten / higher" (his words); the quiz's Strum all six button and the strum
  after a pass are gone (his ask).
  Simulator: Loosen / Left key on the left, Tighten / Right key on the right, to match the quiz (coordinator's call, not his).
- **2026-12-22 — Self-guided tuning lesson for individual new students** (Jonathan). ca-92 ends in a quiz to pass
  (`app/tunequiz.js`, 1gp); ca-101 (`needsPass`) stays locked until `ca-92:pass`. 3D guitar with tuners: `tuning-guitar.js`,
  built from `tools/tuning-guitar/`, flat where 3D is slow or refused; not tested on a real Chromebook (he has none until
  about Jan 5). His picks: Loosen left of Tighten, red needle, slotted headstock seen from the player's side.
- **2026-12-22 — The note circle is A to G, A at the top, no sharps, in the quiz, the simulator and Module 1** (Jonathan's
  card "Yes, all three match"; reverses his 2026-12-18 twelve-note pick). A sharp is a dot between two letters. Simulator
  levels: needle / next letter / touching sharp / both + 1 in 4 far (2-3 letters). "More than 1 letter away: stop and ask"
  is Claude's wording of the limit, pinned the same everywhere by 1cp.
- **2026-12-22 — Tuning Simulator review for a student working alone** (Opus). Peg order was reversed (low E at the tip):
  now E/e nearest the neck, D/G at the tip (1cp + smoke pin it). Sound was 3-13 cents sharp (ksBuffer period is L - 0.5):
  now within 1 cent, 12 of 12 measured in the proof tool. Far rounds wait for "Next string"; Start over clears S.note.
  Settled (Jonathan): counterclockwise tightens all six. The picture is the BACK, from the player's seat (tip left, low E
  on top): not a mirror. Next: the 3D guitar may replace it.
- **2026-12-18 — Tuning Simulator: the lesson's 12-note circle** (Jonathan's card pick; reverses the 2026-11-09
  seven-letter circle). WHEEL = E…D#, counts in notes; LEVELS 0 / 1 / 2 / 1-2 + far 3-5 (answer 'stop', NEAR_MAX 2);
  round.way vs round.answer; endRound(). Proof tool, 1cp, smoke tsim (stop-and-ask round) rewritten.
- **2026-12-18 — Tuning Simulator review (Opus) fixes.** Step-text links to `tuning-sim.html` (Module 1, ca-92) count
  `game-tuningsim` and wait ≤1 s for the write (`simLinkClick`, app/save.js; 1fu). (2026-12-30: no wait now, the link opens a frame over the step: `simOpen`, app/shell.js.) Live regions written only on change;
  circle aria-label; keys line. Review + circle work order: project files `tuning-sim-review/`. Open for Jonathan: the
  7-letter circle vs the lesson's 12-note circle and "3+ notes? stop and ask" (his card).
- **2026-12-18 — A song may change meter partway** (Jonathan: Iris is 6/8 and 4/4). Track `meterChanges: [{ bar,
  beatsPerBar, countSix? }]`; each card section counts, clicks, counts in and draws in its own meter (cards, sheet,
  strip, Animator, drills); 1ak/1bf refuse a section across a change; `tools/meter-change-proof.mjs` (45, in 1bf).
  Builder: chart mark `@Verse [6/8]` → Jonathan flag `meter-sections` → re-count on the same pulse (meters.mjs).
  Reviewed (site-reviewer, 1 round) for the site; builder Fast; closed loop 31/31. No mixed song is live yet.

- **2026-12-18 — Song builder upload step: one landing a song** (Jonathan's cards: one push, upload right after;
  Claude uploads new and replaced listed files without asking, tells him after). `song-build apply` → commit card +
  SONG_FILES + sw.js in one push → `song-build upload <dir>` (waits up to 10 min for the list on raw main, zips to
  /mnt/project-files/<slug>/ and exits 3 with no token, writes upload.json). `apply --replace <id>` swaps a listed
  file's bytes in place (replaceSongFile; pin unchanged). Offline proof `tools/song-build/upload-loop.mjs` (8 cases);
  closed-loop case `replace`. One site-reviewer round: 0 blocker/major, 6 minor fixed or listed.
- **2026-12-18 — Solos through the play-along builder (solos S5)** (Jonathan: "let's make solos happen too").
  `song-build.mjs prepare --lead|--advanced <part.txt>` (tools/lead-part.mjs format, double stops `e0+B14:0.5`)
  writes otherViews.<part> and its pins; tools/lead-audit.py raises `lead-audit` (his under 90% found) and `lead-bend`
  (always his) flags. Proof 1gj (`tools/song-build/parts-proof.mjs`, 53 cases). Reviewed, 2 rounds. Open for him:
  ca-90 Lead lacks two open-e notes and two slide marks the tab shows (decision card).
- **2026-12-18 — Follow-ups to the importer and clip maker** (Jonathan: "Let's make those changes and support those
  chords too"). `song-build.mjs prepare --layout <merged>/import.json` uses the web tab's bar counts as a prior; a tab
  the record contradicts raises `layout-disagrees` and the measurement wins (closed loop 27 of 27; no-layout output
  byte-identical, 57 of 57 files). `fv-clip` does Bm, F#m, C#m and every X5 power chord with finger numbers (45 of 45)
  and writes a looping GIF; the Day deck builder places that GIF on the slide (his card: "Looping picture + video link"). Review: Fast.

- **2026-12-17 — Two more tools: a web chart importer and a chord-change clip maker** (work orders
  `/mnt/project-files/chart-importer/WORK-ORDER-chart-importer.md`, `/mnt/project-files/fretboard-clips/WORK-ORDER-chord-clip-maker.md`).
  `node tools/chart-import.mjs ug|songsterr|merge` turns an Ultimate Guitar or Songsterr page (read in the browser by a paste-in script; chords and
  sections only, never lyrics) into the builder's `chart.txt` and lists the parts the web chart skips: `tools/chart-import/README.md`; selftest 80 of 80;
  Island in the Sun: 94 of 94 bars named. `node tools/fv-clip.mjs --chords "Em Am Em"` records the live Fretboard Animator as an MP4: `tools/fv-clip/README.md`. Review: Fast.

- **2026-12-17 — One command writes a new class activity** (work order "token savers", Part D:
  `/mnt/project-files/token-savers/WORK-ORDER-token-savers.md`). `node tools/new-activity.mjs <spec.json> [--dry-run]`
  writes a step-ladder or chord-shape activity and moves its pins (1d `FOR_UNIT_PIN`, 1cs `ONE_LINE_2A`, 1bg
  `REP_COUNT_LINES`, the next-id note); details `tools/activity-build/README.md`. Review: Fast. Proof: ca-70 and ca-91
  regenerated as data, 249 of 249 and 74 of 74 fields equal; two throwaway cards pass the checks with no hand edit.

- **2026-12-21 — Power Chord Switch gets the whole-strum check too** (Jonathan picked "Switch students to it"). What it is, the
  numbers and the way back: "Power Chord Switch: where we stopped". Older rules and takes are still measured with the vote
  (`candidates.mjs` `unFit`, `replay-takes.mjs` `ownRule`); 1gi runs the check. Next: a Chromebook take with known chords.

- **2026-12-21 — Change Up's nine-chord check looks again for a soft strum** (Jonathan: "do 1-3", item 1). Why soft strums were missed: in the
  rooms with people talking (room7, room4) a voice louder than the strum starts the check up to 0.5 s early, so the voice is judged and the strum
  never is; in the `quiet` and `class` rooms soft strums were already 100%. Now a wrong first look that is not SURE of another chord looks
  again every 45 ms inside the change's window (`ocLookAgain`, `coach-opencheck.js`; pins and ten run cases in 1gi).
  **His five takes at a quarter of their level with the rooms' voices mixed in, 16 seeds:** right chords said right room7 193 -> 277 of 352, room4
  108 -> 160 of 352 (the old vote, 4 seeds: 58 and 53 of 88); wrong chords passed room7 41 -> 44 of 528, room4 59 -> 65 of 528 (the vote 55 and 63
  of 132). **The cost:** virtual wrong chords passed, room7 and room4 together, 150 -> 174 of 2,024; nothing played in the talking rooms, marked
  right 250 -> 287 of 2,530. Quiet room: wrong chords passed 0 -> 0 of 1,056, right chords unchanged.
  The looks stop 45 ms past the window (`OC_AGAIN_PAST`): 135 let a chord one BEAT late pass at 120 BPM and up (the review's find; now 1 of 1,012
  in the quiet room). An unsure wrong strum put right
  quickly can now count: inside the window, and at 120 BPM and up about 1 in 20 of those fixed 0.3 s late, just past it. Tried and left:
  keeping only the notes that last through the strum (2 to 3 points more, not worth a second picture). Not fixed: soft strums in a LOUD room (room4)
  still trail the old vote; the quiet spots are the answer there. No soft or thumb take of his own was in this container.

- **2026-12-21 — The nine-chord check grades every student's Change Up** (Jonathan: "we are letting the noisy room stuff go and
  i'll move students to quieter spots to do the mic activities"; he picked "switch students to it"). REVERSES the 2026-12-18 plan
  below (Chromebook and student takes before any student is graded). `ccSetup` turns `cc.openCheck` on for Change Up (Power
  Chord Switch the same day, above); #test-takes now opens on "New check" and keeps the old vote to compare (1gi re-pinned). Evidence: his rows 1, 4, 5
  (right, ahead, behind; G-D-Em-C) on 12-21: right 11 of 11, wrong caught 22 of 22 (the vote 9 of 11, 13 of 22); replay 33 of 33.
  Next: students' own Change Up results once they play it in quiet spots.

- **2026-12-18 — A stronger chord check for Change Up, on trial on the teacher's test page only** (Jonathan: "design it only for a
  quiet room"). `coach-opencheck.js` fits the whole strum against all nine open chords. Only his own round on #test-takes with "New
  check" picked uses it (`cc.openCheck`; checks 1gi); students' grading did not change (96 of 96 games identical). His thirteen
  takes: right chords 74 of 77, wrong chords caught 64 of 66 (ties within 0.02 go to the student, set on these same takes). Next: he
  plays it, then Chromebook and student takes, before any student is graded by it. Review: Reviewed (site-reviewer-deep, 2 rounds).

- **2026-12-18 — Change Up on his thirteen quiet-room takes: the chord check passes wrong chords** (work order "quiet-room
  feedback", Part 2, done). Live verdicts: right chords said right 69 of 77, wrong chords caught 28 of 66; worst Em>C (12 of 12
  wrong chords marked right). Mostly the chord check, not the timing. `#test-takes` saves every look the game takes at the sound,
  and the replay reproduces 33 of 33 on the three takes that have them. No grading changed. Compared offline the same day
  (`tools/mic-sim/cu-chord-checks.mjs`): an expected-notes match catches 64 of 66 and keeps 71 of 77 right chords. Not on the
  site. Owed: the wrong filter Q in the shared test bench (`tools/mic-sim/README.md`). Report:
  `Claude outputs/QUIET-ROOM-TAKES-REPORT.md`. Review: Fast.

- **2026-12-15 — A teacher-only page records labelled Change Up takes** (work order "quiet-room feedback", Part 1).
  https://jhoffmanteacher.github.io/guitar-class/#test-takes opens for his sign-in only (and the dev bypass on localhost): ten rows
  (5 kinds × G-D-Em-C and Am-Dm-C-F), one round each, Save = two downloads, nothing uploaded or stored. Intake `local-takes-in.mjs`,
  scorer `cu-takes.mjs` (made-up takes: 108 of 110 reproduced). Pin 1gi; `tools/test-takes-shots.mjs`; a smoke walk. No verdict
  moved (Change Up 0 of 3168; Power Chord Switch 576 of 576 identical). Part 2 waits on his takes. Review: Reviewed (site-reviewer-deep, 3 rounds).

- **2026-12-14 — A whole-chord judge measured against Power Chord Switch's chord check: not chosen** (work order "CQT
  bake-off", Part 2). `tools/mic-sim/cqt-judge.mjs` and rules `cqt` / `cqtAnd` / `cqtAll` in `candidates.mjs`, test bench
  only. Far fewer rights with nothing played (no guitar 491 -> 166 / 95 / 98 of 4,320; real empty windows 26 -> 14 of 44),
  but real strums marked right 160 -> 103 / 93 / 93 of 205 and a clean right chord in room 4 48% -> 31%. 1.1 ms a strum.
  Report: `Claude outputs/CQT-BAKEOFF-REPORT.md`. Tools only. Review: Fast.

- **2026-12-14 — The recordings intake can keep the anonymized audio** (work order "CQT bake-off", Part 1). `node
  tools/mic-sim/takes-in.mjs --keep-anon=<folder>` copies what `anon-takes.mjs` wrote (`T01.wav` + `T01.json`, ...) out of
  the repo, so a detector or spectral judge can be re-tested from audio (`replay-takes.mjs <folder>`) without a new
  download. Refuses (exit 2, before anything is read) a folder in any git checkout, a non-empty one, a private or
  student-data path. Without it: byte-identical output and summaries (made-up takes). Tools only. Review: Fast.

- **2026-12-12 — Finger View, Part 1** (work order `fingering-view/WORK-ORDER-fingering-view.md`). Hidden view
  `?fv=<card id>`: TAB lane over a neck, a dot on each note in time with the record (Seven Nation Army riff ca-10);
  Speed and Guitar as the card's, Back/Next note, Esc and every silencer close or stop it. Check 1ge (no link to it, no
  storage or mic, sound only through `playNote()`, `FV_DEFAULTS` pinned, proof counts). Review: Fast.

- **2026-12-03 — Review findings cleared** (website ideas list, item 10). Update reload: holds for Live game rounds, a live
  answer still being sent, Name the power chord's round of ten, the console's open question and auto-Reveal; a throw
  in `busyReason` holds to the cap and reaches SITE_ERRORS once; stop-loop `--live-hold` (checks 1gc). Late load waits
  only for what its redraw cuts off. Console list reads ask the server (checks 1fv); hilo piano race; Song builder capo
  and power row; Echo dots, Spot's mic line, folds stop their games; 1ff English pattern. Reviewed / Fast as labelled.
- **2026-12-03 — Two Live games: "Which strum is it?" and "Spot the mistake"** (website ideas list, item 5). New `live-strum.js`
  (`strum:true` mc, A5 at 80 BPM, 8 patterns, Mixed / Close) and `live-spot.js` (type `spot`, 10 drill lines via `spotModel`,
  answer `p<pos>`, Skip after a reload). Both count-only (Jonathan), no mic, answer kept in console memory only; one
  `lqStopGameAudio()` for every game's audio. Sims 1ga / 1gb; live-saw-sim 5 reveal shapes. Review: Fast.


---

## Power Chord Switch: where we stopped

The game is in `coach-chords.js`; its listening is in `coach-core.js` and `coach-score.js` (older notes say
`coach.js`). It leaves the class about mid-December 2026. The full record (every decision with its measurements and
tables, 2026-11-03 to 2026-11-18): `docs/workflow-history-to-2026-11-18.md`, section 5.

**After it leaves: the base for a chord switch game** (Jonathan, 2026-11-20: "power chord switch will eventually be used
to develop a chord switch game"). Keep its takes (`tools/mic-sim/takes/`) and its timing rules (onset, rule A, the
whole-span rule, `ccLoop()`): the new game starts from them and is tested on those takes from day one. Measure again on
the new game's own takes: the strum ratio (1.8 / 2.19 is Power Chord Switch's only) and how a chord is named (open
chords ring six strings and share notes). Takes needed now (Jonathan, 2026-12-17: quiet
room only for now): only his own `#test-takes` rows in a quiet room (thirteen in hand, 2026-12-18; none needed now). No classroom,
student or noisy-room takes until the quiet-room check works.

**Live, and binding:**
- **Rule A (2026-11-18; Jonathan: "A: no pitch never counts", "Shared fix for all four").** One helper,
  `coachToneCredit` (`coach-core.js`, `COACH_TONE_FEW = 3`), in Power Chord Switch, Change Up, the Listening Coach
  (chords) and Note Runner: a strum with no pitch reading is never the chord; 1 or 2 readings count only when at
  least half are the target's notes; 3 or more go to each game's own vote. (Since 2026-12-21 Power Chord Switch and Change
  Up compare the whole strum first: the next bullets.) Takes since are stamped
  `toneRule: 'pitch'`. Recorded takes, Power Chord Switch, right / wrong / no strum: 322 / 49 / 45 → 296 / 77 / 43
  of 416 changes. Nothing played: 1,902 → 491 of 4,320 changes marked right (class talking is still 86% at 30 BPM:
  voices have a pitch). To roll back: `COACH_TONE_FEW = 0` (not proved: run the closed loop and 1ew first). It
  replaced the 2026-11-07 rejection of "no readable pitch, no tick", which never credited a strum under 3 readings.
- **The whole span (2026-11-14, Power Chord Switch only; Jonathan: "power chord switching is measuring the right
  chord not correct on time").** Any strum of the new chord from the early allowance before the change (half a beat, at
  most half the gap between changes) up to the next change makes it right (`ccSpanRule`); one strum is credited to one change at most. Change Up keeps the nearest strum (its
  score is about changing in time). Takes say `changePick: 'span'`. To roll back: `ccSpanRule` returns false.
- **The whole-strum check (2026-12-21, Power Chord Switch; Jonathan: "Switch students to it").** `coach-opencheck.js`
  `ocPowerOk`, asked in `ccSpanResolve`: the strum's sound against thirteen power chords (roots MIDI 40 to 52); the chord due
  must fit 0.40 and be within 0.02 of the best. Of rule A, "no pitch reading, never right" stands; its second half (1 or 2
  readings: half must fit) now holds only in the old vote, which decides when there is no sound to compare. E5 never beats
  B5 (B5 with the open low E ringing is nearly an E5), and the E5 an octave up beats E5 only by 0.08 more than
  another chord needs (review, 2026-12-21; no real E5 has been tested yet). Takes say `chordCheck: 'fit'`; the old check is
  `--vote` / rule `vote` in `tools/mic-sim`. His 61 real strums, right 320 -> 324 of 324, wrong caught 1363 -> 1750 of 1750;
  three quiet class takes 37 -> 36 of 39 marked right, all 41 (mostly loud) 240 -> 168 of 326: quiet spots only. Not tested:
  a Chromebook mic with known chords, buzzing strings. To roll back: `if (!power)` before `cc.openCheck = true` in `ccSetup`.
- **Strum ratio 1.8 / 2.19, Power Chord Switch only** (`CC_POWER_ONSET_RATIO`, `CC_POWER_HF_RATIO`; 2.2 / 2.67 from
  2026-11-05, lowered 2026-11-07); every other loop keeps 1.4 / 1.7. The condition stays on its four lines with no
  comments: the console reads it as text. To roll back: the two constants and 1ck's `R.pw` pin.
- **Grid step cap 60 ms** in both chord games (Jonathan, 2026-11-09; class feedback can reopen it).
- **Count-in** 2 clicks below 60 BPM, 4 at 60 and above (2026-11-09). Tempo 10 to 140, opening at 30, in steps of 5
  only (1ca fails if a ±1 button comes back).
- **"Strum a little firmer"** when under 85% are right and the unheard plus no-clear-notes changes are 2 or more and
  outnumber the other wrong chords (`firmer` in `ccRenderDone`).
- **The stopped-game screens** (2026-11-07 and 08): section 2 of the history file, "Stopped-game headline".

**Rejected on measurement; do not rebuild:** a higher absolute onset floor (2026-11-04: 48 of 52 false hits and 55 of
132 real strums sit under 15 dB above the room); `ring` and `half` (2026-11-11, on the real takes).

**Settled by Jonathan (2026-11-04), not to be raised again:** the 30 s take cap; the three wordings for "on time but
the chord sounded wrong" stay different; the real-guitar mic check passed; no real mic check for Note Runner.

**Measured, not chosen; keep testing:** the whole-chord judge (2026-12-14, `cqt-judge.mjs`): on the real takes it marks
half as many empty windows right (26 -> 14 of 44) but a third fewer real strums (160 -> 103 of 205). The whole-strum check
above was picked instead (2026-12-21).

**Open, not decided:** a pair started at 30 BPM, sped up to 90 and played well offers "Again at 35" while the setup
reopens on 90 (`ccRoundBpm` is the one place to change if the student's own tempo should count).

---

## About this file

**Keep this file short** (Jonathan, 2026-11-19: "can we make workflow.md shorter and more concise?"):
- When an item closes, delete it here; do not tick it. Its record is the commit and the history files below.
- A "Recently shipped" entry is 5 lines at most: what changed, the commits, the review label, the numbers that
  matter. Proofs, tables and logs go in the commit message or a DETAILS file.
- When this file passes 400 lines, move the "Recently shipped" entries older than two weeks, unchanged, to a dated
  `docs/workflow-history-*.md` file.

**History, moved out unchanged.** Search it before re-deriving a fact or re-proposing a stopped idea. A pointer
anywhere in the repo to a WORKFLOW.md heading that is not in this file resolves there
(`grep -n "<heading>" docs/workflow-history-*.md`).
- `docs/workflow-history-2026-11-17-to-28.md`: the Done notes of 2026-11-17 to 27 and Recently shipped of 2026-11-19
  to 28 (moved 2026-12-14). `docs/claude-md-rationale.md`: the "Rationale behind the CLAUDE.md rules" section.
- `docs/workflow-history-to-2026-11-18.md`: every "Recently shipped" entry to 2026-11-18, the closed Open work items
  and their binding decisions, the old "Moved from CLAUDE.md" text, the full Power Chord Switch record.
- `docs/workflow-history-2026-11-11-to-17.md`: that week's "Where things stand" (Windows jobs W1 to W23, the Song
  builder parts, the rules pastes, the private audio steps, the beat maps).
- Older: `git show c751db8:archive/<file>` (`WORKFLOW-2026-buildout.md`, `WORKFLOW-2026-july-fixits.md`,
  `WORKFLOW-2026-research-upgrades-era.md`, `REVIEW-PLAN.md`, `PLAN-COMPACT-CHECKLIST.md`, `PLAN-COMPACT-JOURNEY.md`).

Status: [ ] open · [~] in progress. Dates are Pacific (`CACHE_VERSION` and commit times may show the UTC date).
