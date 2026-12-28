# Guitar Class Website — Claude Instructions

Rules every session needs. Area rules load from `.claude/rules/*.md` with their files; skills hold the rest (table at
the end). Why: `docs/claude-md-rationale.md`. Open now: `WORKFLOW.md` → "Where things stand". History:
`docs/workflow-history-*.md`. **Read only what you need:** grep, `Read` with offset/limit, `node tools/ca.mjs ca-N`
for one class activity; never page a whole data file.

## Start here — before you say "done" on a code change

Which loop after which change: `docs/which-loop.md`.

1. **Checks.** While working: `node tools/checks.mjs --check --skip-links` (the Stop hook runs it after every turn that
   changed code; if it blocks your stop, fix the cause). Before a push: the full `node tools/checks.mjs`. Under Claude
   it prints only problems (`--verbose` for all). Never hand-edit the version lines in `sw.js`.
2. **Touched a `module-N.js`?** Paste the checks' 1dl line (`rule-zero-proof.mjs`) into your report.
3. **Touched a renderer, escaping, or 3+ files** ("Triggers")? Run the **change smoke**: `node tools/smoke.mjs
   --en-only --only <areas> --baseline <ref> > file 2>&1` (areas `sets`, `games`, `activities`, `practice-minutes`,
   `tuning-sim`, files per area: header of `tools/smoke.mjs`; unsure, or `app/*.js` / `styles.css` broadly → no
   `--only`; `<ref>` = the commit before your first change).
   - **Fast:** push once the full checks pass; GitHub's `browser.yml` walk after the push is the change smoke: read and
     report it; a failure is fixed in the next push, same session.
   - **Always-Reviewed:** run the smoke before the push and wait for it.
   - **Risky or wide** (load order, a shared renderer, the save path, a many-file refactor): also a golden snapshot
     before and after (`node tools/golden.mjs --out <dir> --shots`, `--root <folder>` for another checkout, then
     `--compare <dirA> <dirB>`; ~30 min each). "Identical" says nothing about code a run never reached: read its
     coverage counts and the header's "not covered" list.
   - **The full walk** (both languages, every area): GitHub on Fridays; on request, **"the end-of-day smoke"**: `node
     tools/smoke.mjs --baseline $(git rev-list -1 --before='today 00:00' origin/main)` on `origin/main`; for each new
     error find the commit (`--only <area>`), fix, push, report.
   - Run a smoke with `run_in_background` from a detached worktree (`git worktree add --detach <dir> <hash>`). `smoke: ✗
     HUNG … Stuck at "<walk>: <step>"` (exit 3) is a finding: report the step. A run killed from outside can leave
     Chrome behind: `pkill -f gc-smoke-chrome`.
   - **At most TWO headless-browser runs at a time**, other sessions' included (smoke, `pm-e2e.mjs`, `slow-load.mjs`,
     golden, any Chrome loop). Check: macOS `pgrep -f 'tools/smoke.mjs|tools/pm-e2e.mjs'`; Windows Git Bash `ps -W |
     grep -E 'smoke|pm-e2e'`.
4. **Changed what a student SEES** (a renderer, a colour, a new control, directions that describe the music)?
   - Screenshot every state at 1366×657 (before, during, after any highlight or toggle) and look at each. A change to
     the big-screen fill (`site-fill.js`, a `/ var(--site-fill,1)` unit): also at 2560×1300.
   - A sentence stating a pattern across the data → prove it with a script over all of it; report the count ("76 of 76").
   - A new control or default → pin the default in `checks.mjs`; make `tools/smoke.mjs` click it and reload.
5. **New student-facing text** → its Spanish twin, same edit (`.claude/rules/i18n.md`). A new step field → both step
   renderers.
6. **A student can see the change** → a dated top `CHANGELOG.md` entry from the student's view, same push.
7. **Review trigger hit?** Always-Reviewed → spawn fresh reviewers now (skill `review-and-agents`), label `Review: Reviewed (…)`.
   Anything else ships **Fast** with a `Review: Fast` trailer.
8. **Landing on main: `node tools/land.mjs`** (from the branch, tree clean; `--dry-run` pushes nothing). It does
   this whole step as code: fetch, rebase, settle the two allowed conflicts below, the checks and Node proofs for the
   files the branch changed, commit the `sw.js` they rewrite, fast-forward `main`, wait for `--live`, print `LANDED
   main <hash>`. Exit 2 = a conflict for Jonathan (it aborts and names the files). Use it instead of a hand rebase;
   paste its LANDED line. By hand only when it can't run. The rules it follows:
   `git fetch`, `git log HEAD..origin/main`. Commits listed → `git rebase origin/main`
   yourself (not a fork); say what you rebased onto.
   - Conflict only in the `CACHE_VERSION` line or inside `sw.js`'s `AUDIO_HASHES` block: edit that hunk (delete the
     markers, keep either side; never `git checkout --ours/--theirs sw.js`), `git rebase --continue`.
   - Conflict in `CHANGELOG.md` or `WORKFLOW.md` where each side only ADDED lines at the same spot: keep both whole,
     yours on top, blank line between, delete the markers, `git add`, continue. A side that changed or removed an
     existing line is an "other conflict".
   - Handle each such case in the same rebase. Any other conflict (another `sw.js` hunk, a `module-N.js`, a danger-zone
     file, any other file): `git rebase --abort` and ask Jonathan.
   - Never force-push; no merge commit without asking. After the rebase: full checks on the rebased tip (plus the
     smoke when those commits touch your files), commit the `sw.js` it rewrote, push only with `git status` clean.
     After pushing: `node tools/checks.mjs --live`.

## Never, whatever the task says

Each is a check that fails the push and GitHub (`tools/never-blocks.mjs`). Never fix a refusal by loosening the check;
a frozen-module fix goes to skill `summer-reset`.
- Move or renumber a section or step (progress keys; 1dl).
- Reword a keyed MC's choices or English prompt in Modules 1–`FROZEN_THROUGH` or the next module (1ap, 1dl).
- Create or edit `progress/{uid}` from console code (1dm); the one console write is the delete in
  `teacherRemoveDeleteProgress()` (`teacher-remove.js`).
- Write `config/class` except through `teacherWriteConfig()` (1ai, 1dm).
- Change `firestore.rules` without telling Jonathan it needs a console paste (1dn: add the line it prints to
  `RULES-PASTE.md`).
- Re-level "the cure" (1do). Delete what is switched off (Daily 5, Take It to a Song sections; 1do). Resurrect the
  deleted student tour (1do).

## Student data never goes to Claude

Whatever a tool reads, lists, prints or screenshots goes to Anthropic. Jonathan's own name is fine.
- Never open, unzip, list, grep or print from: a raw recordings download (`mic-recordings-<date>.zip`, its unzipped
  folder, per-take `mic-<game>-<Name>-…` files), a console backup (`guitar-class-backup-<date>.json`), or anything in
  `~/Documents/guitar-class-private/`.
- Recordings come in only through `node tools/mic-sim/takes-in.mjs` (removes names, prints counts); work on the
  anonymized `T01…` copies.
- Never open the real teacher console, the Firebase console, Gmail, Drive or Classroom with the Chrome extension or a
  Google connector. Site checks use headless Chrome for Testing with the stub Firestore.
- Never print a student's name, email or uid from a transcript or log: count, don't quote. Test data is made up.
- `.claude/hooks/no-student-data.mjs` blocks those reads (1dc); this rule binds regardless. A Bash heredoc that merely
  NAMES one of those paths is blocked too: write that code with Edit / Write.

## Project

Write to Jonathan in plain English. Claude handles all git. Static HTML/JS/CSS, no build; Firebase + Firestore; GitHub
deploy. Shell: Windows *and* macOS.
- **Stations B and C are merged in DISPLAY ONLY.** `stations.b` / `.c` and every progress key (`${w.id}-b-sec{gi}-{i}` /
  `-c-sec{gi}-{i}`) stay; never "simplify" the data. `gi` = position after excluding only tuning-warmup sections
  (`storageSections()`); render-time hiding never renumbers it (1af). Student text says **Checkpoint / Punto de
  control** and **Wrap-Up / Cierre**, never "Station B/C" (1n). Only `m4w2` shows Part 1/2 (1ao).
- Sections are addressed by `data-ns`, never DOM position. `LESSON_TAB` stays `'station-b'` (old deep links).
- A set is complete when the SET is: the sets gate, checklist, Module Review, search and `resumeLessonCounts()` never
  see a part. A set is exactly two panels: lesson ladder and checklist.
- **No in-panel tab bar**: the rail is the only switcher (`.claude/rules/rail-layout.md`).
- **Target screen: Chromebook 1366×657**: design and measure every layout there. A bigger screen enlarges it
  (`site-fill.js`; a new `vh`/`vw` is written `/ var(--site-fill,1)`, 1df), except the teacher console (factor 1)
  outside Live In-Class Games. Phone width: no work or breakpoints unless asked; keep the phone CSS and 1o.

## Where the code lives

No `app.js`, `coach.js` or `teacher.js` file exists: each is cut into parts, loaded in the order below. Tools and
check messages still use those as LOGICAL names (`siteSource('app.js')` in `tools/site-src.mjs`); never recreate them.
Find a function: `grep -n "function name" app/*.js coach-*.js teacher-*.js`. Each part: `docs/code-map.md`. One class
activity: `node tools/ca.mjs ca-62` (`--list` for all; field notes `docs/class-activities-schema.md`).

- **App** (`site-parts:app.js` tags in `index.html`): `boot.js` Firebase, loaders, auth · `save.js` progress writer ·
  `tab.js` TAB, chord links · `songfiles.js` private song files · `songhelp.js` · `snippets.js` · `builtsongs.js` ·
  `chordlinks.js` chord/string/note links, module trophy · `shell.js` modals, rail set switcher · `lesson.js` lesson
  ladder, render-time hiding · `review.js` Module Review, checklist · `drills.js`, `drills-call.js` · `audio-ui.js`
  check-off gates, `playNote()`, floating tools · `explore.js` navigation, Songs hub, search · `songrequests.js` ·
  `activities.js` (`caStepHtml()`) · `cards.js` the practice-card player, THE LEAD · `cards-sheet.js`,
  `cards-loop.js`, `cards-views.js` · `activities-2.js` exit checks, board · `activities-list.js` activity gate and
  list · `start.js` service worker, router, sign-in.
- **Arcade** (`COACH_JS_PARTS` in `app/boot.js`): `coach-core.js` listening · `coach-score.js` scoring ·
  `coach-recordings.js` · `coach-hub.js` · `coach-chords.js` Change Up, Power Chord Switch · `coach-opencheck.js` · `coach-chordcards.js` ·
  `coach-ear.js` · `coach-strum.js` · `coach-runner.js` · `coach-noterunner.js` · `coach-loopmaker.js` · `coach-more.js` ·
  `coach-strumcheck.js`.
- **Console** (`TEACHER_JS_PARTS` in `app/boot.js`): `teacher-core.js` · `teacher-activities.js`, `-2.js`
  (`renderTeacherActivityDetail()`) · `teacher-config.js` (`teacherWriteConfig()`) · Manage, students, songs, mic,
  backup, errors, live games, accounts, song files, built songs, remove (`teacher-<name>.js`) · `teacher-sb-*.js` Song
  builder. Each part's tool: `.claude/rules/teacher-console.md` and `console-parts.md`.
- **Load order matters.** A top-level statement that RUNS at load may use only what the same or an earlier part
  defines. Anything that starts things (a listener whose handler uses later parts, sign-in) is registered in
  `app/start.js`. Load order, loaders, script tags, `sw.js` lists: `.claude/rules/sw-and-loading.md`.
- **Keep parts small.** A new feature (game, drill, console view, card type) gets its OWN part; other code goes in the
  part whose banner covers it; a shared helper in the EARLIEST part that uses it. 1cv warns over 2,000 lines, fails the
  push over 2,600; never raise those without Jonathan.
- **A Fast change never stops to split a part**: over 2,000 → one line in the report, ship. A split (one banner
  section, whole, into a new part loaded right after it; then `node tools/slow-load.mjs`) is its own change at a quiet
  moment. Warn Jonathan before a part nears 2,600. `coach-core.js` is split only with him.
- **A new part file**: in `index.html`'s `site-parts:app.js` block or `COACH_JS_PARTS` / `TEACHER_JS_PARTS`
  (`app/boot.js`); an app or arcade part also in the `sw.js` lists, a console part never (`checks.mjs` enforces both).
  Name it `app/<x>.js`, `coach-<x>.js` or `teacher-<x>.js`. Never edit `tools/split-plan.json` (record only, with
  `tools/split-site.mjs`).

## Pushing and checks

- "Push to GitHub" / "Save progress with a note: [msg]" → checks, fix flags, commit, push, confirm.
- **Cowork can't push**: patch + `APPLY-<name>.md` as ONE zip (skill `session-handoff`).
- Touching `index.html`, `styles.css`, an `app/*.js` or `teacher-*.js` part, `tuner.js`, `config-main.js` or a
  `module-N.js`: `node tools/checks.mjs` must exit 0 (syntax, data, ~240 links, the `CACHE_VERSION` bump, 1bt). Flags:
  `--skip-links`, `--check` (changes nothing), `--live`, `--verbose`.
- Sections live in `tools/checks/<area>.mjs` (map at the top of `checks.mjs`, which keeps run order and the pins other
  tools rewrite); find one: `grep -l 'head(.1bf\.' tools/checks/*.mjs`.
- After editing a cached file, "shell cache stale" is expected (exit 1; the pre-commit hook refuses the commit) until
  the full `node tools/checks.mjs` rewrites `sw.js`. Any other ✗, including "audio hash map in sw.js is stale", is real.
- **GitHub on every push to main:** `checks.yml` (`--check --skip-links` plus `save-loop`, `visible-loop`,
  `live-quiz-loop`, `shared-chromebook-loop` and the proofs its header lists; red = look at the last push; it does not
  replace running a tool yourself) and `browser.yml` (English smoke by area plus the loops its header lists; its
  `full` job is the two-language walk: Fridays, or Actions → Browser tests → Run workflow → `full`). A
  `ci-try/<name>` branch is walked the same way; Jonathan, not Claude, deletes remote trial branches.
- **Hooks:** the Stop hook (`GC_STOP_CHECKS=0` turns it off), `.githooks/*` (`git config core.hooksPath .githooks`).
  "node not found — skipping checks" means nothing was checked: run `node tools/checks.mjs` by hand.

## Three regimes (module progress)

`FROZEN_THROUGH` = 4, `OPEN_THROUGH` = 6. Raise `FROZEN_THROUGH` (= `FROZEN_MC_THROUGH_MODULE`) when the class ENTERS a
module; never lower either (1dl): module progress never resets unless Jonathan does it. Regimes, the 4/5 swap, keyed
MCs: `.claude/rules/modules.md`.

## Other standing rules

- **Practice copy** (`guitar-class-practice`, made-up data only): never add a second project to `.firebaserc`; never
  deploy to the class project from this repo (`.claude/rules/firestore.md`).
- **A bad day** (a push broke the site, students stuck on a broken cached copy, work lost): `BREAK-GLASS.md`. Google
  sign-in or saving down: `docs/when-google-is-down.md`.
- **Lint** (`node tools/lint.mjs`) before deleting or renaming a shared function. Add a name to `OUTSIDE_GLOBALS` in
  `eslint.config.mjs` only if it exists at run time.
- **Sweep ratchet:** 3+ instances of a mechanically detectable error class → a permanent `checks.mjs` detector, same
  session; it must render/execute, match UNESCAPED strings (`unescapeJs()`), and be seen failing in a scratch copy.
- **Accessibility scan** (`node tools/smoke.mjs --only a11y`): ratchet ON since 2026-11-27: a finding whose signature
  `tools/a11y-baseline.json` lacks fails the run and GitHub's a11y job. Fix the markup; never widen the baseline.
- **Plant a fault** (weekly, report-only): `node tools/plant-a-fault.mjs --replay <id>`. Harmless → a one-line reason in
  `tools/plant-a-fault-known.json`; a real gap → a test in the tool that should catch it. 1ea warns of a renamed
  function in its table: update it.
- **Activity order and placement** live on the console board (`caBoardOrder()`, `teacherMoveActivity()`); a digit in a
  title is a SERIES number (1d, 1l). **Play-along first** and the **TWO step renderers**: `.claude/rules/activities.md`.

## Habits that catch the expensive bugs

- Grep before you edit: the same bug lives in sibling copies and in comments describing the old behaviour. Fix together.
- Unsure if a change is allowed? Run the proof tool; don't reason it out.
- A check fails → fix the cause. Never loosen the check or add an allowlist entry to get green.
- Report what you verified with the denominator ("306 handlers compiled"), not "looks fine"; a script that finds 0 in
  both trees proves nothing. Report real numbers, not the premise; name the prior decision a request reverses.
- Product calls and contradicting rules go to Jonathan (AskUserQuestion); don't pick silently.
- **Don't repeat verification that passed on the same code** (after an agent pasted it, spot-check one number at
  most). A fixer re-runs only the cases its change affects, plus ONE final run. A low-stakes tool (an ungraded game's
  test, a small test fix) ships on its fixer's proof; reviewers are for the save path, load order, listening and
  anything a student's work or screen depends on. Push rules still apply.
- **Browser checks run in Chrome for Testing**, headless via `CHROME` and a small script (like
  `tools/console-layout-smoke.mjs`, whose stub Firestore reaches the console); the Chrome extension only for a
  person-style click-through. Every Chrome tool goes through `tools/chrome-wall.mjs`: the wall (no request may leave
  127.0.0.1, no Firebase app may start, or the run fails) and the two-run lock (`GC_BROWSER_SLOTS`, skipped on GitHub;
  1fh). Never weaken a loop or the wall to pass. 1fh follows `WALL_FLAGS` only when spread in the launch call or
  through one direct const: spread `...WALL_FLAGS` in the launch call itself.

## How to work with Jonathan

- **AskUserQuestion, not free text** (2–4 options), one question per turn unless truly independent.
- **Don't ask "should I proceed?"**: do the obvious, reversible work ("can you… / how do I… / should this be…" about
  code = do it). In doubt: pick a default, proceed, say why. Pause only for a real fork or an irreversible or
  outward-facing action.
- **Pushing to `main` is not a pause point:** checks pass and a fast-forward is what you'd recommend → push, say what
  landed, `checks.mjs --live`. Ask for a merge commit, a conflict you can't resolve mechanically (step 8), failing
  checks, or unready work.
- **Work for another session → give the blurb the first time:** end your message with the text to paste to it, in a
  code block, complete enough to act on alone; a new one when the facts change.
- New unrelated topic → AskUserQuestion once: fresh chat or continue?
- **"Next steps for Power Chord Switch"** → read `WORKFLOW.md` "Power Chord Switch: where we stopped" first.

## Review and agents (details: skill `review-and-agents`)

Read that skill BEFORE spawning any agent, labelling or reviewing a change, or a heavy job on the Mac. Other files
cite its sections as CLAUDE.md "Triggers", "Fast by default", "Delegate site review work", "Opusplan" and "Keep the
Mac's load just right". The core:
- **Review trigger** = 3+ files, 50+ strings, or a danger-zone file: `teacherWriteConfig()` / the `config/class` reads
  in `teacher-config.js`; `sw.js` code; coach detection in any `coach-*.js` (detectors, grading rules); the save path
  (`app/save.js`, any write to `progress/{uid}` or a per-student storage key → `save-loop.mjs` and
  `shared-chromebook-loop.mjs`); `firestore.rules`; sign-in and access code.
- **Fast by default:** no reviewer, trailer `Review: Fast`. **Always Reviewed, same day:** a danger-zone file, a new
  kind of check shipping on its own, a sub-agent sweep, adding or removing a step. Then spawn the reviewers at once
  without asking and label `Review: Reviewed (<reviewer>, <N> rounds)`.
- **Every spawn names `model` and `effort`.** Opus for any choice, save path, rules, listening, load order, `sw.js`,
  a renderer a student sees, every review; Sonnet only through `site-runner` for mechanical, tool-proved work. Never
  `max`. Save-path, sign-in, `firestore.rules` and listening builds run at `high` or above without asking (2026-12-28).
  Fable only when Jonathan names a Fable review.

## Lazy-loaded guidance

Rule files (`.claude/rules/`) load with the files they name; read a skill or header first. Their ⚠️ rules bind.

| Area | Read | Most critical rule |
|---|---|---|
| Module data: **Three regimes**, 4/5 swap, keyed MCs, Module 13 | `modules.md` | Never move or rename a step in Modules 1–3 |
| Content, wording, **Videos** | `content.md` | Simplest direct wording; never invent a YouTube ID |
| i18n | `i18n.md` | Every new student string in EN and ES, same edit |
| In-Class Activities, **TWO step renderers**, **Play-along first** | `activities.md`; skill `in-class-activities` | A step-field change edits both renderers |
| Tracks, snippets, card audio, `playNote`, `audio/`, song files, built songs | `songs-and-audio.md`; skill `audio-and-snippets` | Never re-level the cure |
| A new Play Along song (mp3 + chart); `--built`, older cards | skill `build-song`; skill `new-playalong` | Chords from Jonathan's chart and tab only; land `SONG_FILES` before the upload |
| Core/Choice song facts | skill `song-facts` | Don't re-flag settled facts; don't verify BPM |
| Progress save, sign-in, per-student storage, practice minutes | `save-and-sign-in.md` | Save change: `node tools/save-loop.mjs`, Always Reviewed |
| `sw.js`, load order, kill switch | `sw-and-loading.md` | Load-order change: `node tools/slow-load.mjs` |
| `firestore.rules`, the practice copy | `firestore.md` | Tell Jonathan to paste; re-pin 1dt same commit |
| How a game LISTENS, pitch detectors | `listening.md`; `tools/mic-sim/README.md` | Before proposing a listening rule: `node tools/mic-sim/closed-loop.mjs --rooms=room7,room4`, then with `--no-guitar`; real student takes outrank synthetic rooms |
| Teacher console, each part's tool | `teacher-console.md`, `console-parts.md` | `config/class` only via `teacherWriteConfig()` |
| Live quiz and its games | `live-quiz.md` | Nothing on the stage reveals the answer early |
| Set band, left rail, nav grid | `rail-layout.md` | The two-column nav grid is permanent |
| Journey tab cards | `journey-pages.md` | Restyle `.tab` in both stylesheets or neither |
| Writing any JS | `code-hygiene.md` | `jsonAttrArg(x)` in inline handlers; no mid-line `//`; escape student values |
| Frozen-module fixes (**Summer reset list**) | skill `summer-reset` | Add a blocked fix the same day |
| Cloud pushes, Cowork handoff, hooks | skill `session-handoff` | Cowork can't push; the web can |
| The Friday check | skill `friday-check` | Ends by committing `last-run.txt`; never move a tag |
| Audits, many-file refactors, 50+ strings | skill `site-sweep` | Pre-create worktrees; cherry-pick; review the fixes |
| "Hear It First" trainer (`trainer-*.js`) | header of `trainer-core.js` | Hidden; after a `trainer-core.js` change `node tools/trainer-sim.mjs` (not in checks); only the adapter touches site globals; never change `coach-*.js` / `tuner.js` for it |
