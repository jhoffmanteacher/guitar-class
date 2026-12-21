# Handoff: open work threads (written 2026-12-19)

Jonathan may move this course to a new Claude project. Threads can't move between projects, so this file holds what a
new thread needs to pick up each open piece of work cold, with no access to the old threads, project files or memory.
Read `CLAUDE.md` first, as always. Two threads are open. (The one-note mic games decision is done and not listed.)

---

## 1. Guitar site Friday check: follow-ups from the 2026-12-19 run

**Status: PAUSED at Jonathan's request.** Start only when he asks ("pick up the Friday check"). Do not start it on your
own.

### What it is about
The weekly Friday check reviews every commit that shipped with a `Review: Fast` trailer since the last run (skill
`.claude/skills/friday-check/SKILL.md`). The 2026-12-19 run reviewed 129 Fast commits and pushed 11 fixes to main
(`9778b614`; the full-walk timeout was raised in `361d3db2`; `.claude/skills/friday-check/last-run.txt` set in `9dbba2aa`, so
the next run starts after `361d3db2`). GitHub's two-language full walk was green on `361d3db2`.

The run left four questions for Jonathan. Their follow-up code is unfinished on a branch.

### Where it stands
- **Branch `friday-check/2026-12-19-followups`** (pushed), one commit **`3aa29d57`** on top of main `9dbba2aa`.
  **NOT on main.** Its commit message is a WIP placeholder: when you land it, replace it with a real message and the
  trailer `Review: Reviewed (site-reviewer-deep, N rounds)`. It touches the save path, so it is Always-Reviewed.
- Green on that tree before review: full `node tools/checks.mjs`, `save-loop.mjs` (200 of 200),
  `shared-chromebook-loop.mjs`.
- Review round 1 (site-reviewer-deep, Opus) was **not clean: 4 MAJOR + 3 MINOR**, listed below. None fixed yet.

### What is in `3aa29d57`
- `app/activities-list.js`: `s1Ids`. The hero card (`caStartHereId`) skips Semester 1 (Modules 1-3) cards;
  `firstPending` skips Semester 1 groups. When no non-Semester-1 card is pending, the page shows the caught-up hero and
  unfinished Semester 1 cards go to the Semester 1 fold (`s1Todo`).
- `app/explore.js`: every Songs row's Play Along calls `songsLibraryOpen`, which counts `songOpens`, Core rows included.
- `tools/checks/console.mjs` check 1ch: Core rows' Play Along now counts (pin 6: five power-chord cards plus ca-62);
  the library-button count filters to library ids.
- `tools/mic-sim/takes/`: the 19 summaries with detector `5b7058502b19` moved to `tools/mic-sim/takes-retired/` (with
  a README). `replay-takes.mjs --rules=base` now prints "Takes are current" (24 summaries).
- `WORKFLOW.md` Open work: the Friday item marked done with his calls; a student-recordings item added.
  `CHANGELOG.md` entry (2026-12-19, "Semester 1 cards are not next…").

### Decisions Jonathan has already made (do not re-ask)
From the run's four questions (2026-12-19 morning):
1. Semester 1 (Modules 1-3) cards no longer count as "next".
2. The console's Songs view counts Core song opens.
3. Dropped. He never hides the Core power-chord card. Its play-along opens on Full chords with a Power switch, which is
   already true (`caChordMode`, class setting Full). No change.
4. Student mic recordings are back on after the winter break; new takes replace the old ones (he deletes the old
   recordings himself). Retire the 19 out-of-date Power Chord Switch summaries (done in `3aa29d57`).

**His two answers to the review's questions (2026-12-19 18:32 UTC, "1. no, 2. yes"):**
1. **R1-3: NO new wording.** Keep "Everything is marked complete." and the toast "Marked complete. All activities are
   done." exactly as they are, even though Semester 1 cards may still be unfinished.
2. **R1-4: YES.** Semester 1 cards stop sending a student to In-Class Activities on arrival (`app/boot.js` ~line 1765).
   Also change `teacherBlockersFor` (`teacher-config.js`) and `journeyBlockers` (`tabs/journey.js`), which mirror `caBlockers` (check 1ah), and update the R13
   model in `tools/visible-loop.mjs` with them.

### Review round 1 findings: the exact next steps
- **R1-1 MAJOR**: `tools/visible-loop.mjs:646`. The R14 model still lets a Semester 1 card be first, so the loop fails
  (25 contradictions, seed 1). `land.mjs` and `checks.yml` run this loop. Fix: add `&& !s1(a)` to `cands` (a board
  entry in modules 1-3) and update the R14 header.
- **R1-2 MAJOR**: `app/activities-list.js` ~453. "Since your last visit" (`caSinceGroup`) can hold Semester 1 cards;
  in the caught-up branch `since` is never drawn, so those cards vanish (36 of 1500 random boards). Fix: after
  placeRest's `caSinceGroup` add
  `if(since){ since.ids = since.ids.filter(id => !s1Ids.has(id)); if(!since.ids.length) since = null; }`.
  `s1Ids` is declared after placeRest is first defined: check the order.
- **R1-3 MAJOR (wording): settled, no change** (his answer 1 above). The reviewer also asked whether a Semester 1 card
  dated today/yesterday or kept in Today should leave Today for the fold; his "no" means no wording change; leave Today
  as is unless he says otherwise.
- **R1-4 MAJOR (landing gate): do it** (his answer 2 above): `app/boot.js:1765`, `teacherBlockersFor`,
  `journeyBlockers`, and visible-loop's R13 model.
- **R1-5 MINOR**: `teacher-songs.js:227`. The console's Core row doesn't skip Hidden cards, but the student's
  `songsCoreBestCard` does; if a card is hidden, counts go to a different id (moot today: all 6 match).
- **R1-6 MINOR**: check 1ch counts writes only. Assert the `set()` args (`progress/stu-1`, merge, key = clicked id),
  and run the 3 no-count sign-ins on a Core click too.
- **R1-7 MINOR**: `app/songrequests.js:355` still opens a Core song without counting (its comment says "the same click
  the Songs page row makes"): call `songsLibraryOpen`. The console tooltip "(since Nov 1, 2026)" at
  `teacher-songs.js:353` is untrue for Core rows (they count from 2026-12-19): fix the wording (EN and ES).

Then, in order:
1. `git fetch origin friday-check/2026-12-19-followups` and work from it (rebase onto current main first).
2. Fix R1-1, R1-2, R1-4, and the three MINORs.
3. Run `node tools/visible-loop.mjs`, full `node tools/checks.mjs`, `node tools/save-loop.mjs`,
   `node tools/shared-chromebook-loop.mjs`.
4. A fresh site-reviewer-deep round (Opus) on the new commit; fix and re-review until clean.
5. Land with `node tools/land.mjs` (rebases on main, runs the loops, prints `LANDED main <hash>`). GitHub's
   `browser.yml` walk after the push is the change smoke: read it and report.
6. Report to Jonathan in plain English with the LANDED line.

The reviewer's scratch proofs (s1.mjs, rand.mjs for 1500 random boards, ch.mjs, core.mjs, and the Semester-1 hero
test t3.mjs + ctx.mjs) lived only in the old project's files. If they are gone, rebuild the random-board test from
R1-2's description.

### The weekly scheduled task (deleted 2026-12-19)
Jonathan deleted all the project's scheduled tasks on 2026-12-19 (they may have hidden a button in the project).
Rebuild the Friday check task **only when he asks**. It was: name "Guitar site Friday check", cron
`CRON_TZ=America/Los_Angeles 0 23 * * 5` (Fridays 11 PM Pacific), push notification on, a fresh project thread per run
(so it gets the repo). Its prompt, in short:
- Work on main, up to date. First confirm write access with `git push --dry-run origin origin/main:refs/heads/main`; if
  refused, stop, report the error, leave `last-run.txt` alone.
- Read `CLAUDE.md`, then follow `.claude/skills/friday-check/SKILL.md` exactly (range, site-reviewer agents, what
  goes straight to main vs a `friday-check/<date>` branch vs Open work, re-check, `last-run.txt`, report).
- It runs unattended: he has approved pushing fixes to main. If a push to main is refused, push to the thread's branch,
  open a PR and merge it with `gh api` (fast-forward or squash; never a merge commit without asking). Don't ask him
  questions. Never touch student data. Never force-push or delete refs.
- If the skill file is missing, only report that.
- End with the skill's short plain-language report, then resolve the thread unless something waits on him.

Practical tips from past runs:
- GitHub's scheduled Friday full walk has not fired lately. Start it yourself instead of a 1-2 hour cloud walk:
  `gh api -X POST repos/jhoffmanteacher/guitar-class/actions/workflows/browser.yml/dispatches -f ref=main -F 'inputs[full]=true' -F 'inputs[slow]=false'`
  (about 35-65 min, both languages). Same for the re-check after fixes are pushed.
- Auto mode blocks `git reset --hard origin/main`: use `git checkout -B main origin/main`.
- A fresh cloud clone is shallow: `git fetch --depth=3000 origin main --tags` before finding the range.
- In the cloud, a smoke walk with `--baseline` blows the default timeout; run without it and with `--timeout 3400`.
  `checks.mjs --live` can't reach the site from the cloud; GitHub's "Live site files" run confirms the deploy.
- Auto mode blocks `tools/song-upload.mjs` in an unattended run: report needed uploads instead.

---

## 2. Record open-chord takes in Change Up (the nine-chord "New check")

**Status: waiting on Jonathan to record three takes.** Quiet room only. This thread ran on his Mac.

### What it is about
Change Up (`coach-chords.js`) listens to students switch open chords. On Jonathan's own quiet-room takes, today's
chord check let most wrong chords pass. A stronger check, `coach-opencheck.js`, fits each whole strum against all nine
open chords (an "expected notes" match, from his DSP friend Ramy's advice). It is **on main since `6e95be30`
(2026-12-18)** as a teacher-only option: on https://jhoffmanteacher.github.io/guitar-class/#test-takes (opens for his
sign-in only), a **"New check"** button next to "Chord check" switches his own round to it (`cc.openCheck`; pin 1gi).
**Since 2026-12-21 it grades every student's Change Up** (Jonathan picked "switch students to it"). See WORKFLOW.md, the
2026-12-18 and 2026-12-21 entries.

### Numbers so far (his 13 quiet-room takes)
| Test | Today's check | New check |
|---|---|---|
| Right chords said right | 69 of 77 | 74 of 77 |
| Wrong chords caught | 28 of 66 | 64 of 66 |
| One person talking, no guitar: marked right | 294 of 759 | 78 of 759 |
| Desk taps: marked right | 11 of 759 | 1 of 759 |

Near ties (within 0.02) go to the student; that rule was set on these same takes, so his next rounds are the fairer
test. Talking can still fool it about 1 time in 10. The 13 takes are his first ten (loop1/loop2 × right, soft,
allSix, ahead, behind, uploaded 2026-12-18) plus three re-recorded ones; the worst case under today's check was Em to C
(12 of 12 wrong chords marked right).

### Decisions Jonathan has already made (do not re-ask)
- **Quiet room only** (2026-12-21: "we are letting the noisy room stuff go"); he moves students to quieter spots for mic
  activities.
- **Student re-recordings are back on** after the break: new student takes replace the old ones; he deletes old
  recordings himself; the 19 stale Power Chord Switch summaries are retired (thread 1 above moves them).
- REVERSED 2026-12-21: "no student is graded by the new check until Chromebook and student takes". He switched students
  to it now; do not undo it.

### Exact next steps
1. **Him:** in a quiet room, open #test-takes signed in, reload once, click **New check**, and record **rows 1, 4 and
   5**, about 30 seconds each. Row 1 should come back right; rows 4 and 5 are wrong chords on purpose and should come
   back wrong. He saves the takes and uploads the .json + .wav files. (He asked on 2026-12-18 for "a few days"; a
   reminder was set for Mon 2026-12-21 and has since been deleted. Remind him once if it seems useful.)
2. **Claude:** run `node tools/mic-sim/take-report.mjs <files or folder>` on them (pairs each JSON with its WAV even
   if names were lost; refuses anything that isn't his own test take; `--keep` files them in `Claude outputs/takes-anon`).
   Report in plain English: right / caught counts for both checks, and any change it got wrong.
3. If the new check holds: next are Chromebook-mic takes, then real student takes (through
   `node tools/mic-sim/takes-in.mjs` only; never open a student recordings zip), before any proposal to grade students
   with it. A grading change is coach detection: Always-Reviewed (site-reviewer-deep), and run
   `node tools/mic-sim/closed-loop.mjs --rooms=room7,room4` and again with `--no-guitar` first.
4. **Open side job:** the shared mic-sim test bench (`closed-loop.mjs`, `listen-site.mjs`, `replay-takes.mjs`) uses
   the wrong filter Q: Web Audio's lowpass/highpass Q is in decibels, so the site's 0.7 is a plain Q of 1.084, but
   `biquad()` treats 0.7 as plain, so HF levels read about 20% low. Fixed only in `cu-takes.mjs`. A separate job, after
   his takes; details in `tools/mic-sim/README.md` (~line 318).

Never open, list or print a student recording; the student-data rules in `CLAUDE.md` apply.
