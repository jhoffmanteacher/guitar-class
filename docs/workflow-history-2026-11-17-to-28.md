# WORKFLOW history, 2026-11-17 to 2026-11-28

Moved out of WORKFLOW.md unchanged on 2026-12-14 (to keep the file a session opens short).

## Where things stand: the Done notes of 2026-11-17 to 2026-11-27

**Done 2026-11-27: the accessibility scan's ratchet is ON** (`A11Y_RATCHET = true`, `tools/smoke.mjs`; Jonathan's
call of 2026-11-24, run by the scheduled cloud routine). Read: 35 more GitHub a11y runs (0 new signatures; W26 has the
counts), 102 since 2026-11-19. Proof: a planted unlabeled `<button>` in a scratch copy → `smoke.mjs --en-only --only
a11y` exit 1, "new button-name: button.gc-planted-fault"; the real tree exit 0. Review: `site-reviewer` (Opus, high);
round 1 found one latent MAJOR (a missing or unreadable `tools/a11y-baseline.json` passed silently; now an error,
proved by deleting it: exit 1) and stale wording; round 2 (fresh reviewer): no BLOCKER or MAJOR, 3 MINORs fixed (a baseline with no screens list crashed the run; the error now says to restore the file from git, not rewrite it; comments list the new failure). Not done: a checks.mjs pin of `A11Y_RATCHET = true` (R2-4, a suggestion). From now on a finding whose
signature the baseline lacks turns GitHub's a11y job red: fix the markup, never widen the baseline to get green.
Rollback: `A11Y_RATCHET = false`. **Coverage (2026-12-05, Jonathan picked it):** the a11y job scans English AND Spanish (44 screens: games
mid-play, the tuner, pop-ups, Module Review and an exit check added). Still open: the live
game's question screen is scanned after its 20 s countdown ends, so its 6 disabled answer buttons are never
contrast-checked (`limitSec: 0` in the made-up session, then a both-language scan). Details:
the round-1 review notes (session scratchpad, not kept).

**Done 2026-11-25: the whole-site sweep** (Jonathan: "it's time for you to do a full review of the website for code
and content"). What shipped is in CHANGELOG 2026-11-25 and in git; only what a later session needs is kept here.
- **Listening Coach, "the notes decide"** (`coach-score.js`, report card only; guard `checks.mjs` 1fg). Roll back
  alone: revert the commits from "Listening Coach: the notes decide" through the 1fg ones. Accepted cost: in a very
  loud room most right players see "not sure" and use "Mark it anyway". Wanted when Jonathan has them: 20+ melody
  takes from a loud period, 10+ chord takes, one slow-tempo take (`node tools/mic-sim/takes-in.mjs`).
- **Typed answers are off in all modules** (`TYPED_RESPONSES_ENABLED`, 1ff). One step keeps its box:
  `response.keepTyped` on Module 9 Set 3's Challenge 2 (Jonathan: "keep").
- **The console recovers by itself after a failed load** (`tools/console-load-loop.mjs`, on GitHub). Console reads
  that are treated as fact ask the server (`get({source:'server'})`): offline, a plain collection `get()` resolves
  EMPTY.
- **New tools:** `stop-loop`, `built-song-loop`, `sb-draft-loop`, `console-load-loop`, `focus-tap-diff`, `stay-proof`.
  A Chrome tool run where `HTTPS_PROXY` is set needs `--no-proxy-server` beside `--host-resolver-rules`.
- **New parts:** `app/songhelp.js`, `app/activities-list.js` (holds `flushOnHide`), `live-quiz-teacher.js`.
- **Still open, worth doing:** after a Delete, a second Chromebook can bring back a little old data (a stopped
  consent "yes", unsent practice seconds, old ticks): a per-Chromebook reset marker, save path, Always Reviewed; a
  doc re-created after a Delete lacks `migrations.swap45` (app and `tabs/journey.js`); a class settings change
  redraws under an open card; `tools/speed-ladder-loop.mjs` is not run on GitHub.
- Jonathan, 2026-11-26: offline-only faults and other trivia are not tracked here.

**Done 2026-11-23: W15, the design-values tidy (Reviewed, `site-reviewer` on Opus, 2 rounds).** Text sizes (`--fs-*`,
13), layers (`--z-*`, 9) and spacings (`--sp-*`, 11) have names equal to today's values; students see nothing (no
CHANGELOG entry). Golden, origin/main against the tip: 1,600 of 1,603 files identical (the 3 others are the stylesheets
themselves); hand pairs on the 6 Journey pages at 1366×657, 1920×1080 and 2560×1300. Near-twin folds that moved pixels
were put back (0.8437rem, 0.9rem, and the Journey pages' 0.9063rem / 0.7813rem); folding them is summer work.
`checks.mjs` 1fb now refuses a new one-off text size or layer number, reads `font:` shorthand and any case, refuses
`var(--z-*)` on the Journey pages and pins the four `--t-*` title names. Its header lists the known limits (R1-4 to
R1-6, R2-2).

**Done 2026-11-23: Friday finding "below" (work order `friday-findings`, Part 2, Fast).** 7 two-column steps lost the
direction word (EN 7 "below", ES 7 "abajo"): module-3 power-chord step and Challenge 6, module-4's two Mystery Chart
steps, module-5 Pattern 1 as C major, module-9 partial shape, module-10 relative vs. parallel. Kept: "the question
below" x2 (+ ES twins; the MC renders full width under both columns), "hacia abajo" (= downward), and the "the cure"
step's "pre-loaded below" (a switched-off Take It to a Song section; 1do refuses any edit there, never shown).

**Done 2026-11-23: Friday finding "Date added" (work order `friday-findings`, Part 3, Fast).** All 46 coded songs (120
entries) carry `added`, the day each first entered the module data (git, 2026-05-15 .. 2026-08-07); the 8 cards with
`library` too, and the More Play Along songs row follows "Date added" (newest first; A-Z otherwise). A built song's
day is its doc's `savedAt` (last Import or Publish), so an Edit + Publish moves it to that day: keeping the first day
needs a format change (a reader first, then the writer). `checks.mjs` 1fa pins the dates.

**Done 2026-11-23: Friday finding "ca-53" (work order `friday-findings`, Part 1, Fast).** Step 2 reads "Play all eight
bars 4 times through …" (4 tap dots, EN + ES); step 1 reads "Press ▶ to hear the pattern, then mute the strings and
strum it 8 times in a row …" (no dots: 8 is over the dots' cap of 5, as before). One line each at 1366×657, both languages.

**Live since 2026-11-17 (all on main, deploy confirmed):**
- Look 1 redesign, Parts 1-5 and both review rounds (`39f1442`..`823516d`).
- The Chords / Tab / Lyrics switch on the song cards (W23, `c83bcf7`) and Jonathan's answers to its five questions:
  Watchtower has both switches, a power-chord card's Tab shows its power chords, a view switch mid-song scrolls back
  to the card's top (`b458ad3`..`3654a33`, `e712baf`).
- Private chord sheets P1-P4: a built song's lyrics sheet is a pdf in the private store (`a1faa4a`..`e9a1db9`).
- The 7 record-derived songs play from the private store (`bf0e0ff`; to undo, revert it).
- Whole titles on In class's Today tiles (`60f805d`); a Today column in the console's Practice minutes (`8247468`).
- Rule A (`1be6d04`..`ae11813`): a strum with no pitch never counts as the chord in Power Chord Switch, Change Up,
  the Listening Coach (chords) and Note Runner. Decision and numbers: "Power Chord Switch: where we stopped" below.
- Three part splits, each moved whole and unchanged: `app/cards.js` → `app/cards-sheet.js` (W24), `coach-core.js`
  → `coach-recordings.js` (`8ecb1de`) and `coach-score.js` (`f4233e8`, `e0dd0cd`). No part is over 2,000 lines.
  `f4233e8` and `e0dd0cd` were reviewed (`site-reviewer-deep` on Opus, 1 round, 0 BLOCKER / 0 MAJOR, both MINORs
  fixed) but carry no Review trailer by mistake: read them as Reviewed.


## Recently shipped, 2026-11-19 to 2026-11-28

- **2026-11-28 — Record and compare on `ca-18` and `ca-54`** (work order `WORK-ORDER-spot-record-wording.md`, Part 3).
  New `app/cards-rec.js`: Record mine / Play mine / Play the model under the card's controls (`card.recordCompare`); one passage through
  the card's own player (ca-18 the tapped section, Chorus before a tap; ca-54 one time through at the stop shown), stops itself, cap 75 s;
  the take lives in memory only, dropped on close / leave / hidden tab; mic tracks stop at once. Privacy sentence (1ec re-pin). Pinned by 1ft
  (158; break-it red: ca-10 opted in, a localStorage write); `stop-loop --start=rec,model`; `recordCompareWalk` in smoke. Review: Fast.

- **2026-11-28 — Spot the mistake: a new drill and `ca-57`** (work order `WORK-ORDER-spot-record-wording.md`, Part 2; proposal P3, now shape 15).
  New `app/drills-spot.js` (`step.drill` type `'spot'`): one lap of a card's section at its Slower tempo with one note (1-2 frets, same string) or one
  chord (another chord of the line) wrong; tap the column; 10 rounds, 8 to pass, 2 replays; saves nothing. `ca-57`: ca-10 "The riff", ca-29 "Verse 1".
  Pinned by 1fs (break-it red: replays, pass line, same-position rule, rounds); 1cs 46 / 144; `spotWalk` in smoke; `stop-loop --start=spot`.
  Review: Fast.

- **2026-11-28 — Card direction lines name the finish line; release day starts slow** (work order `WORK-ORDER-spot-record-wording.md`, Part 1).
  `card.directions` / `directions_es` on the 20 class cards (1cs reads them, `CARD_DIRECTIONS` 40; fallback keys unchanged); on a class card's
  release date (`caDate` = `caTodayStr`) a card with the Build up speed switch opens with Loop + Build on at its bottom stop (`pcReleaseDay`,
  `app/cards.js`; 18 cards; pinned by 1fj, break-it 54 red; `releaseDayWalk` in smoke). Reverses "every other card opens on Normal" for that day only.
  Review: Fast.

- **2026-11-25 — Saw chase, Part 1: the silent chase on every Live game's Reveal** (Jonathan 2026-11-24; work order `WORK-ORDER-saw-chase.md`).
  New `live-saw.js` (console only; a switch in the strip, goal % beside Questions; state in sessionStorage, nothing in any doc); band under
  `lqStageRevealHtml()`; `tools/live-saw-sim.mjs` 106 of 106 pinned by `checks.mjs` 1fd (break-it: exactly 70% as a miss = 2 red); a fret Reveal (the tallest) draws the band under its board, so the stage keeps its height (measured 515/515 on and off at 1366x657). Part 2 (the saw's sound) was skipped on Jonathan's word, 2026-11-25; not built, nothing to roll back (`live-saw.js` only has an unused `lqSawOnMove` call site, behind `typeof`).
  Review: Fast.
- **2026-11-24 — Streak flame colored by the streak, not this week** (Jonathan: "brown looks like it applies to the streak not
  the week"; work order `WORK-ORDER-streak-flame-color.md`). Both flames (`stripInner()`, `progressHtml()`) get `pm-on` when `st.streak > 0`:
  orange with a streak, `--pm-grey` (3.1 : 1 on the surface) with none; `--streak-dim` deleted. Reverses the 2026-11-01 rule "orange only
  once THIS week's goal is reached" (styles.css block, `tools/pm-e2e.mjs`). `pm-e2e.mjs` 133 of 133; break-it (strip back to `w.hit`) 3 red.
  Review: Fast.

- **2026-11-24 — Sweet Child speed ladder, ONE round that stops and asks (Jonathan: "it should play once through verse at each
  speed ... a notification ... 'got it' ... 'practice again' ... remove the separate verse and chorus parts").** ca-54 has one
  round (verse + chorus, 24 bars), no round or section buttons and no Loop / Build / Stay switch: Play starts it at 90. After
  ONE time through `pcFrame` calls `pcLadderAsk` (`app/cards-loop.js`): the song stops and a box under the player (`.pc-ask`)
  names the tempo; Got it plays the next stop (90, 100, 112, 125), Practice again the same one, at 125 Got it finishes; Play
  always starts over at 90; a hand-picked speed turns Build off (plain loop, never asks). Two checks (up to 112, record speed;
  the 2-6 rule). Other cards unchanged. checks.mjs 1fc, 1eb and 1er re-pinned; `tools/smoke.mjs` and
  `tools/speed-ladder-loop.mjs` rewritten for it.

- **2026-11-24 — Sweet Child speed ladder, ca-54 (`03807845`, `f886ef02`; work order `WORK-ORDER-sweet-child-speed-ladder`).**
  ca-33's Verse 1 and Chorus 1 on a cut lyric sheet (14 names), three round buttons, bottom stop 90 (`slowestRate` 0.9),
  opens there (`startStop`), one lap a stop (`buildLaps` 1), Round 3 from 100, no Level up. The settings sit on ca-54
  alone (checks.mjs 1fc, 53 assertions, 13 of 13 break-its red). Played for real, muted: `tools/speed-ladder-loop.mjs`.
  `tools/smoke.mjs`'s server now answers byte ranges. `Review: Fast`.

- **2026-11-19 — The practice copy: why it would not publish, and the fixes (`a5aba48`, `0899b65`).** Its rules now
  go out through the Admin SDK (the CLI's Service Usage pre-check was refused 403; the IAM roles had landed on the class
  project's row and were removed again). From 12:38 the pages failed too: HTTP 429, the free plan's Hosting storage
  was full (about 290 MB a version, many runs that day). Jonathan set "releases to keep" to 3. Never add IAM roles
  without checking the project name at the top. `Review: Fast`.
- **2026-11-19 — W29: a site update waits for a private song still downloading (`5a46d4b`; Jonathan: "build it").**
  `busyReason()` (`app/start.js`) also waits while a card shows "Loading the song…" (`sfWait`) or any private file is in
  flight (`sfInflight`), 5 minutes at most. update-reload-loop 29 of 29 cases, 361 of 361 checks; break-it: each half
  removed turns its own line red. Not changed: the redraw's `progressLoadRetryBusy()` (`app/save.js`). `Review: Fast`.
- **2026-11-19 — WORKFLOW.md cut from 2,076 lines to 400 (Jonathan: "shorter and more concise").** The old text moved
  unchanged to `docs/workflow-history-to-2026-11-18.md` (all 1,855 old non-blank lines are in one of the two files).
  "For Windows" is now the top section (Jonathan: "put it at the top of workflow and also shift work to windows"):
  no more idle commits, W25 to W29. GitHub's browser jobs try Chrome's install twice. `Review: Fast`.
