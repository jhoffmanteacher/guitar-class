# Rationale behind the CLAUDE.md rules

Moved out of WORKFLOW.md unchanged on 2026-12-14. Read only the part for the rule you are asking about
(`grep -n "<words of the rule>" docs/claude-md-rationale.md`).


The rules live in `CLAUDE.md`, `.claude/rules/` and the skills. This section
keeps only the reasons a future session needs so it does not "fix" a rule, and
a few rules stated nowhere else.

### Fast by default, with a Friday check (Jonathan, 2026-10-31)

Content and display changes break visibly and revert cleanly, so a weekly
review is a fair trade; changes that can wipe progress or strand Chromebooks on
an old cache stay always-Reviewed, because a Friday check would find them after
the damage. Unproven: if a Friday check finds a Fast change that hurt students
during the week, move that kind of change to always-Reviewed.

### Review triggers and the two reviewers (Jonathan, 2026-10-26)

Mechanical files (`CHANGELOG.md`, the `sw.js` version lines, the Spanish twin)
don't count toward "3+ files" because nearly every content push touches them,
so the trigger fired on one-line fixes. `site-reviewer` runs at high and
`site-reviewer-deep` at extra high because a review passed 36 minutes. Not yet
proved: every 2026-10-25 regression was found at extra high; if a high review
lets a real bug through, move that kind of change to the deep reviewer.

### Why the guidance is commands, not judgement (2026-10-25)

A medium-effort run does the obvious next step and trusts the tools; it does
not grep siblings or distrust a green run on its own. So the guidance is a
"Start here" checklist at the top of CLAUDE.md, gates that run something
(`checks.mjs`, `rule-zero-proof.mjs`, `smoke.mjs`), threshold triggers, and
rules files that load only with the files they govern. `smoke.mjs` exists
because `checks.mjs` reads source text and cannot click: 15 ▶ buttons were dead
for weeks with every check green. **`.gitignore` ignores everything under
`.claude/` except named folders: a new `.claude/<folder>` must be un-ignored
there, or it is never committed.**

### In-Class Activity directions are one line (Jonathan, 2026-11-10)
After looking at a launcher-style layout he likes: every direction inside an
activity is one short line — "students don't read them anyway". The decisions
(his, settled): In-Class Activities only (modules get their own work order
later); one line per step, no "You've got it when:" line, no fix-it line, no
list; keep the tap dots, built from the count in the one line; the default
view does not scale things up. **Reverses for activities:** "Multi-step
directions are lists" and "You've got it when: … after `</ol>`" (below, and
CLAUDE.md; still true for modules); "Preserve the author's words; never
rewrite the voice" (2026-07-25: he asked for this rewrite); "define each music
term at first use" (1w: a one-line direction uses the plain word); the
Learn / Practice rule's "exactly one You've got it when: line with one
recovery move" (2026-09-23); and a part card's Level up naming the card "once
it is posted" (2026-10-12). Asked after the first review (2026-11-10): the
practice cards' own directions line (`ca.card*Directions`, `ca.sheetDirections`,
shell strings the work order had kept out) is one line too; with Bass on, ca-35's
bass sentence follows it as a second sentence. Guards: 1cs (caps), 1bg (EN = ES counts, the
`wholeLine` opt-in executed). Every string before and after went to him as
`Claude outputs/one-line-directions-before-after.md` with the session report
(not committed).

### Multi-step directions get lists (Jonathan, 2026-07-25)

*"anything that has multiple steps should have bullet points."* Don't skip a
card because the actions "flow naturally": re-stitch it. The opposite failure
is real too: a two-item list whose second item is a technique reminder, or a
card that reads like assembly instructions, has gone too far. Preserve the
author's words; never rewrite the voice. "You've got it when" is not a bullet
because Jonathan chose a different visual treatment (2026-07-26, option B2:
thin green rule, italic) so it reads as a promise, not a step. Cards left in
prose on purpose: a single action, pure explanation, a bare "Watch: video"
line, a wrap-up reflection question.

### Challenge cards (Jonathan, 2026-07-26)

The first sweep's agents invented verbs the author never wrote, promoted
trailing tips into required steps, split concurrent actions into a sequential
`<ol>`, and grew existing lists; an adversarial pass caught 12. Budget one on
any comparable sweep.

### Paper drills get a digital deck (Jonathan, 2026-07-26)

Decks live in `DECKS` in `app.js` (not module data) so the Spanish comes from
`i18n.js`; ear pools in `EAR_POOLS` play through `playNote()`. Storage:
`games.dk['<deckId>']` plus a `games.dk.at` day stamp. Jonathan's design calls:

- **Self-report, not auto-grading**: the app cannot see whether the chord was
  played, and a 4-choice version turns recall into recognition (Fret Zap owns
  multiple choice).
- **Two-sided decks hide the back until tapped**, so "answer out loud before you
  check" survives.
- **"Put it back" re-deals the card 3 later**; only first-try hits score.
- **The ear sequence is never shown before the reveal**; replay is unlimited and
  unscored (an optional bonus).
- **No paper fallback line** on a card that gets a deck.

Slips in `levelUp` extensions and genuinely written tasks (TAB from memory,
spacing numbers on a staff) stayed on paper on purpose.

### Quiz answers are shuffled at render time (Jonathan, 2026-07-26)

Before the shuffle the keyed answer was never last 98% of the time. Why
`mcOrder()` is built as it is:

- **Deterministic, not `Math.random()`**: the list re-renders on tab switch,
  language toggle and after answering; a fresh order would move options under a
  student's finger.
- **Seeded on the ENGLISH prompt and choices**, so both languages show one order.
- **Same order for everyone**, so "look at the third one" works on the projector.
- **`MC_PINNED` is narrow on purpose**: catch-alls (`all/none/both/neither
  of…`, bare `None`) only. "All 6 strings" and "Both on E string" are real
  answers; pinning them would recreate the bug.

Because the order is render-time, `answer: 0` is fine on every new question.

### YouTube IDs and video choice

Modules 6–8 drafted from recall in May 2026 had ~60 dead URLs. oEmbed returns
JSON for a valid video and 404 otherwise; batch the checks. In cloud sessions
`WebFetch` reaches oEmbed where `curl` is blocked; `upload.wikimedia.org` and
`i.ytimg.com` refuse connections. Pre-existing URLs in Modules 1–5 are presumed
valid.

- **Watch-half pairs** (`stations.b`): video #2 from a *different* instructor
  than #1, same skill, unless the alternative is worse.
- **Prefer diverse creators** (audit 2026-07-10): before settling on Marty
  Music / JustinGuitar / Andy Guitar, spend one extra search on a comparable
  lesson from a woman, a creator of colour, or a Spanish-language channel.
  Already verified: Lauren Bateman, Nikhil D'Souza, guitarraviva, David Casas.
  Lesson quality still wins.

### Audio is fingerprinted but not precached

`CACHE_VERSION` covers every file in `audio/`, so a track re-exported under the
same name is cache-busted. Audio is deliberately **not** in `sw.js`'s `ASSETS`
precache list: that would download every jam track at install. A=440 and the
metronome-twin files: skill `audio-and-snippets`.

### Cloud handoff

Skill `session-handoff` (web pushes; Cowork ships a patch pair as one zip).

### Cloud-session working notes

- Clone read-only: `git clone --depth 1 https://github.com/jhoffmanteacher/guitar-class.git`.
  A stop-hook "unpushed commits" warning is expected in Cowork; on the web it
  means what it says.
- Playwright: `/home/claude/.npm-global/lib/node_modules/playwright`
  (CommonJS), browsers at `/opt/pw-browsers`. Serve with `python3 -m http.server`,
  then `devBypass()` → `onModuleChange(N)` → `switchTabById('<setId>','station-c')`.
  Station panels are `display:none` until `switchTabById` runs; element
  screenshots silently time out otherwise.
- Firebase can't load in the sandbox; the dev-bypass user can't write to
  Firestore, so `saveGames`/`saveProgress` are skipped under it.
- `MODULE_MANIFEST` has **13** entries; there is no flat songs hub; screens use
  `*-screen` ids, not `*-panel`.

### Rules that were stated only in the old "Moved from CLAUDE.md" text

The full text: `docs/workflow-history-to-2026-11-18.md`, section 4.
- **Quiz giveaway allowlists** (Modules 1–6) are carried on purpose: sweeping a module, delete its entries first and
  let the check say what is left. 1av misses a card that prints a whole lookup table: read those by eye.
- **A ratchet** lists allowed words, not banned ones, when a banned word has an innocent twin (1w2). Site terms like
  "two homes" and "top of the ladder" are teaching devices, not idioms; 1w catches only retired phrases.
- **To raise `FROZEN_MC_THROUGH_MODULE`,** ask Jonathan which module the class is in.
- **`moduleOpenThrough` is per module number:** a student set to 4 before the 2026-10-12 swap now has Open Chords
  open; set them to 5 if Pentatonic should be open.
- **Until a `firestore.rules` change is pasted,** the writes it allows are refused and the feature looks broken with
  no error a student sees.
- **The Daily 5:** `DAILY5_ENABLED = false` is the whole switch; `WARMUP_BANK` stays though nothing reads it.
- **`merge=union`** was tried for the two log files and rejected (it misorders entries and keeps both versions of a
  line two sessions edited). No other file joins the keep-both rule.
- **The smoke in a cloud container running as root:** point `--chrome` at a two-line wrapper
  (`exec <chrome> --no-sandbox "$@"`), never change the tool.
- **Pushing to `main` is not a pause point** (2026-08-28): never offer "push the branch instead" as a coin flip.
- **A sweep's brief opens with the calibration line** ("convert EVERY card; do NOT skip one because the actions flow
  naturally — re-stitch it"), or the agents go timid.
- **Live preview:** VS Code Live Server; the sign-in wall's dev bypass loads a mock user whose progress never saves.


### Reasons and dates moved out of CLAUDE.md (2026-11-26 rewrite)

CLAUDE.md was cut to what every session needs; area rules moved to `.claude/rules/*.md` (they load with the files they
govern). The dated reasons it carried, one line each:
- **Change smoke in English, `--only` by area** (Jonathan, 2026-11-09: "it's taking forever").
- **End-of-day smoke on request, no nightly task** (Jonathan, 2026-11-09).
- **At most two headless-browser runs at a time** (Jonathan, 2026-11-23: "make two the default").
- **The Mac's load bands** (Jonathan, 2026-11-16): at load 10 a quick check took 7 minutes instead of 2 (measured
  2026-11-16). Load only matters on the Mac (2026-11-18: "machine load only matters on the mac"). Shift work to
  Windows (2026-11-19: "shift work to windows"); Windows commits no idle lines since 2026-11-19.
- **Don't repeat verification that already passed** (Jonathan, 2026-11-12: "things that are overkill don't need to run
  again if checks have already passed"; "apply this to the future too").
- **Browser checks in Chrome for Testing by default** (Jonathan, 2026-11-12).
- **The teacher console is not enlarged** (Jonathan, 2026-11-16); the big-screen fill shipped 2026-11-13.
- **A Fast change never stops to split a part** (Jonathan, 2026-11-11: "I frequently need fast changes"). The parts
  come from the 2026-11-11 cut of `app.js`, `coach.js` and `teacher.js`.
- **Student data never goes to Claude** (Jonathan, 2026-11-13: "I am allowed to store data in google/firestore but not
  in claude").
- **Module progress never resets** (Jonathan, 2026-11-13: "modules do not reset for students unless i do it").
- **Real student takes outrank the synthetic rooms** (Jonathan, 2026-11-12: "we'll have to rely on recorded student
  takes").
- **Short agent reports** (Jonathan, 2026-11-13: "accurate and efficient").
- **Reviewers spawned without asking** (Jonathan, 2026-11-08); a fresh reviewer each round because on 2026-11-08 every
  `coach.js` round found a real major bug in the previous round's fixes.
- **Agents for ordinary work too** (Jonathan, 2026-11-11: "agents and subagents are fine for normal changes too to
  speed things up").
- **A product change he asks for ships Fast** (Jonathan, 2026-11-09, about the 2-click count-in and Today's
  activities by date: "these should have been fast changes").
- **An `sw.js` list-only change ships Fast** (Jonathan, 2026-11-18: "list-only ships Fast").
- **Opusplan** (Jonathan, 2026-11-20: "use opusplan at medium to xhigh even if we are chatting using fable"; "if we are
  planning and chatting in fable, opusplan agents and subagents should be used to execute the plans"). The reviewer
  agent files pin Opus since 2026-11-20, replacing the 2026-11-09 Fable-at-medium choice. A Fable review only when he
  names one ("i will specify fable review if i want it, and you can recommend it too").
- **The Friday check reviews at medium; higher-risk changes get their own review when built** (Jonathan, 2026-12-28: "set
  it up at medium with the changes we discussed of running our own reviews on some higher risk things"), replacing
  `xhigh` for the Friday check only. Sign-in joined the danger zone the same day; the rest was already on the list.
- **Higher-risk builds at high or above without asking** (Jonathan, 2026-12-28, on a decision card: "Use High from now
  on for risky ones"; the card named saved work, sign-in, database rules and mic listening). It says nothing about
  other builds.
- **Sonnet for the simple parts** (Jonathan, 2026-11-17: "for opus agents to use sonnet when they can if appropriate";
  "it can also define effort level"); `site-runner` rather than `general-purpose` (2026-11-18, after `/usage` showed
  general-purpose agents at 25%).
- **Give the blurb for another session the first time** (Jonathan, 2026-11-11: "just give me the blurb the first
  time").
- **Cloud agents when the lead is on the Mac** (Jonathan, 2026-11-26: "cloud agents/sub agents encouraged when using
  mac to keep load down"). Local agents on the Mac keep their caps and sub-agent limit.
- **Three contradictions settled in the rewrite (lead, 2026-11-26):** sub-agents (cloud agents freely; a local Mac
  agent none, except an Opus builder's one Sonnet sub-agent); moving an existing section or step is never allowed,
  while adding or removing a step where a regime allows it is Always Reviewed; GitHub's `browser.yml` walk is the
  Fast change's smoke.
- **Preserve the author's words in module text** (Jonathan, 2026-07-25); the per-set Songs tab was removed 2026-08-27;
  the rail's slim default is Look 1, Part 5 (2026-11-17).
