---
name: review-and-agents
description: The guitar site's review rules and agent rules - what counts as a review trigger or danger zone, Fast vs Always-Reviewed and the Review trailers, how to delegate reviews and fixes, what every agent brief states, which model and effort each job gets (opusplan), and the Mac load limits. Read BEFORE spawning any agent, labelling or reviewing a change, or running heavy jobs on the Mac.
---

# Review and agents (moved from CLAUDE.md, 2026-12-14, unchanged rules)

## Triggers

Review trigger = 3+ files, 50+ strings, or a danger-zone file:
- the console's config plumbing (`teacherWriteConfig()` and the `config/class` reads in `teacher-config.js`);
- `sw.js` code;
- coach detection in ANY `coach-*.js` part: onset and pitch detectors and grading rules (ratios, gates, windows) —
  mostly `coach-core.js`, `coach-score.js` and `ccLoop()` / `ccResolvePend()` / `ccFinish()` in `coach-chords.js`, but
  each game's own loop and judge too; not a game's screens, wording, tempo controls or count-in;
- the app's save path (`app/save.js`, any other direct write to `progress/{uid}`). Any write to `progress/{uid}` or any
  per-student storage key → `node tools/save-loop.mjs` and `node tools/shared-chromebook-loop.mjs`;
- `firestore.rules`;
- sign-in and access (2026-12-28): `signIn()` / `signOut()` and the access screen in `app/boot.js`, the sign-in handler
  in `app/start.js`, guest sign-in in `app/guest.js`, `teacher-accounts.js`; not their wording or looks.

Not counted: `CHANGELOG.md`, the `sw.js` version lines and `AUDIO_HASHES` block (a new song's audio is not danger-zone),
a file name added to or removed from an `sw.js` list (ships Fast), a Spanish twin, pin-only `checks.mjs` edits. A guard
on a new default, or extending what a check reads: break-it proof only (paste the output). A new KIND of check, or
changed logic/matching: a trigger (`site-reviewer`, high) plus break-it.

## Fast by default

- A trigger no longer asks. After the build and every "Start here" step, ship **Fast**: no reviewer; every Fast commit
  ends with the trailer `Review: Fast` (above any Co-Authored-By). A change a reviewer read before it shipped ends
  `Review: Reviewed (<reviewer>, <N> round(s))`. The Fast report starts "Fast — reviewer skipped; Friday check will
  review it." No trigger → no trailer.
- Label a change as a whole: after the last clean round, `node tools/review-trailer.mjs <range> fast|reviewed
  "<reviewer>, <N> rounds"` (1dw warns on a mixed range or a Fast danger-zone file).
- **Always Reviewed, same day, never Fast:** a danger-zone file; a new kind of check that ships on its own (a ratchet
  or detector; a check guarding the feature it ships with gets break-it proof only); a sub-agent sweep; adding or
  removing a step where the three regimes allow it. Moving an existing section or step is never allowed ("Never"). A
  product change Jonathan asks for (a renderer, a game's flow, a console view) ships Fast unless it touches one of
  those. Jonathan says "review this" / "Reviewed" → review same day.
- Both splits are unproven: a Friday check finds a Fast change that hurt students → move that kind to Always-Reviewed;
  a high review lets a real bug through → move that kind to `site-reviewer-deep`.
- **Friday check:** a scheduled task, Fridays 11:00 PM Pacific, reviews every `Review: Fast` commit since the last run
  (skill `friday-check`), fixes and pushes.

## Delegate site review work to agents by default

Standing permission: when a review is due (an Always-Reviewed change, "review this" / "Reviewed", the Friday check, a
sub-agent sweep), spawn the reviewers at once without asking; this overrides the Agent tool's "when in doubt, don't
spawn". A Fast change gets none.
- **Parallel by area:** one reviewer per independent area, all in one message. `site-reviewer-deep` for a danger-zone
  file, 50+ strings or any sub-agent sweep (failing scenario first); otherwise `site-reviewer`.
- **Re-review every fix round with a fresh agent.** Stop after the first round with no BLOCKER or MAJOR (severity
  words: `.claude/skills/site-sweep/reviewer.md`); fix its MINORs with a break-it proof, no new round. Round 3 still
  finds a BLOCKER or MAJOR → ask Jonathan (ship, revert or keep going).
- **Fixers:** findings in one file family → fix them yourself. Spawn `site-fixer` only for two or more independent file
  families: create its worktree first, then cherry-pick its commits. More than 3 agents → read skill `site-sweep`
  first. **Sweeps (50+ items):** a second agent told to *find problems* audits the FIXES.
- **Smoke and reviews run at the same time**, the smoke in its own detached worktree.
- **Treat agent output as claims** (builders too): read every quoted line yourself; a fixer proves each new guard by
  breaking the code and pasting the red line, and re-derives a suggested fix on the real code. Product choices found
  in a review go to Jonathan (AskUserQuestion).

**Agents for ordinary work too:** spawn agents whenever faster, without asking; who reviews what is unchanged. A few
tool calls or one file family: do it yourself. Read the load and choose cloud, Windows or the Mac first.

**Every brief states:** its size (agents, sub-agents, browser runs); its own worktree only (created first; you
cherry-pick); no push; no `tools/smoke.mjs` or `tools/pm-e2e.mjs`; no Chrome while two browser runs go (`pgrep`, step
3); a final message of 20 lines at most (verdict or tip first, counts with denominators, what needs the lead or
Jonathan), everything else in ONE details file in the session scratchpad, path given. Only a reviewer's one line per
BLOCKER / MAJOR (file:line) may pass the cap.

## Opusplan: choosing model and effort

The chat may run on Fable to plan; agents execute. **Every spawn names its `model` and `effort`.** A spawn with no
`model`, and every `subagent_type: "fork"`, runs on the chat's model: with a Fable chat use a named agent type or
`general-purpose`, never a fork.

| Job | Agent type | Model | Effort |
|---|---|---|---|
| Ordinary build or content change | `site-fixer` / `general-purpose` | opus | medium |
| Most building and fixing | `site-fixer` / `general-purpose` | opus | high |
| Save path, sign-in and access, `firestore.rules`, listening code, unknown cause, a design with real choices | `site-fixer` / `general-purpose` | opus | xhigh |
| Review (ordinary) | `site-reviewer` | opus | high |
| Review: danger zone, 50+ strings, any sweep | `site-reviewer-deep` | opus | xhigh |
| Read-only audit of one area (a sweep's auditor) | `site-auditor` | opus | high |
| Friday check's weekly review | `site-reviewer` (skill `friday-check`) | opus | medium |
| Run a tool or proof and report its numbers, a search, a file copy | `site-runner` | sonnet | low |
| Inventory with counts, moving files, screenshots from a list, a rebase or re-pin, test cases someone else settled, one scripted wording change no student sees | `site-runner` | sonnet | medium |

- **Higher-risk builds run at `high` or above without asking** (Jonathan, 2026-12-28: "Use High from now on for risky
  ones"): the save path, sign-in and access, `firestore.rules`, listening code. In a medium session, give one to a
  builder at `xhigh`.
- Never `max`. Sonnet only for mechanical, fully specified, tool-proved work, through `site-runner`; one that seems to
  need `high` is not a Sonnet job. Opus always for any choice, the save path, `firestore.rules`, listening code, load
  order, `sw.js` code, a renderer a student sees, an unknown cause, every review. Unsure → Opus. Read a Sonnet report's
  proof before its work ships.
- **Fable only when Jonathan names a Fable review** (`model: 'fable'`); recommend one in a report (save path,
  listening, a sweep), never start one unasked.
- The chat's `/model` and effort are Jonathan's. Session effort: `medium` routine, `high` bug fixes / JS / keyed MCs,
  `xhigh` danger-zone and sweeps. A job a tier above the session → ask for `/effort`.


## Keep the Mac's load "just right"

**Mac only** (8 cores); skip in the cloud and on Windows. Read the 1-minute load (`uptime`) BEFORE spawning an agent, a
browser run, a full `checks.mjs`, a proof loop or a golden snapshot:
- **under 4** with work queued → start the next job; don't leave the Mac idle. **4 to 8** → nothing new that is heavy
  (one light Node-only job is fine). **over 8** → start nothing. **over 12 for 5 minutes** → pause the job that can
  best wait; tell Jonathan in one line.
- **Prefer the cloud for agent work** when the lead is on the Mac; cloud agents may use sub-agents freely.
- **Local agents:** the lead, at most 2 agents, at most 2 headless-Chrome runs (the second only under load 8). A 3rd
  agent only under load 4 and Node-only. A local agent's brief says: one job at a time; no sub-agents, except an Opus
  builder may hand simple parts to ONE Sonnet sub-agent at a time; wait while `uptime` shows over 8 (10 minutes at
  most, then go on and say so).
- **Where work goes, decided before the brief:** not needed today and no Mac-only file → "For Windows" at the top of
  `WORKFLOW.md` (headless Chrome included). Repo-only work for today (Node or headless Chrome) → the CLOUD (a routine
  set to run once, skill `schedule`; push its branch first). The Mac keeps student takes, audio and other Mac-only
  files (`Claude outputs/`), and the lead.
- Windows reads `WORKFLOW.md` hourly while awake, adds a "started" line, then a DONE note. No "started" line 2 hours
  after an item was added → treat Windows as asleep and say so.
- On the Mac, a report that ran agents or long jobs ends with one line: load at the start and the highest seen.

