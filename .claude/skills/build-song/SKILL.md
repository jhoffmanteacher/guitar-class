---
name: build-song
description: The whole run for a new Play Along song from Jonathan's two files, the record mp3 and his chart (PDF, photo or text; sometimes a tab picture). Use for "build this song", "play-along from this mp3", "Build the play-along for these two files", a dropped mp3 plus a chart in the project chat. tools/song-build.mjs prepare, the song-first-pass agent, apply, one push (card and SONG_FILES entries together), upload right after (it waits for main's list), a short report; apply --replace for a listed file whose bytes change.
---

# Build a play-along song from two files

```
Build the play-along for these two files with skill build-song.
```

That line (from Jonathan or the project chat) starts this. The code measures and proposes (`tools/song-build.mjs`,
`tools/song-build/README.md`); the Opus first pass answers the judgment calls; only real decisions reach Jonathan
(work order "play-along builder", 2026-12-17). What this skill leaves out (`--built`, a song he built in the console,
an old two-file song): skill `new-playalong`. A song that comes with a solo: "A song with a solo" below.

**After changing the builder** (`tools/song-analyze.py`, `tools/song-build/`, `tools/song-build.mjs`): run
`node tools/song-build/closed-loop.mjs` (about 15 minutes, one analyzer at a time) and `node tools/song-build/settle-test.mjs`,
and say their counts in the report.

**Working folder rule.** Working files never go in the repo or in his upload folder: `/tmp/song-build/<slug>/` in
the cloud, `Downloads\claude-work\<song>\` on his computer. Files for him to keep go in `/mnt/project-files/<song>/`.
Lyrics stay in the folder and the sheet pdf: never in a commit, a log line, a flag or a message beyond one word.

## 1. Inputs

Project uploads arrive in `/mnt/project-files/uploads/hearth/` named by id with no extension. Take only the files
named in the message; `file <path>` tells mp3, pdf and image apart. Copy them to `/tmp/song-build/<slug>/src/` with
real extensions (`record.mp3`, `chart.pdf`, `tab.png`); the run's folder is `/tmp/song-build/<slug>/`. Upload and
level from `/tmp` copies only: `/mnt/project-files/` adds an ID3 tag to an mp3 saved there, so its hash changes.
Read the title and artist from the chart (`"<song>" - <artist>`); ask only if they are missing. Language: the words.

**A web chart** (an Ultimate Guitar or Songsterr link, or "grab the chart from Ultimate Guitar"): run chart-import
first (`tools/chart-import/README.md`: paste the extractor into the browser tool, save the pieces, `node
tools/chart-import.mjs ug`, `songsterr`, `merge`) and give prepare the merged `chart.txt` WITH `--layout
<merged>/import.json` (the tab's bar counts, a prior; both from the same merge run, or prepare refuses); read the
Missing parts list in `IMPORT.md` before prepare. Never type a web chart by hand; never copy its lyrics (the words come
from Whisper).

## 2. Prepare (changes no repo file)

```
node tools/song-build.mjs prepare /tmp/song-build/<slug>/src/record.mp3 /tmp/song-build/<slug>/src/chart.pdf \
  --song "<title>" --artist "<artist>" --lang en|es [--tab /tmp/song-build/<slug>/src/tab.png] --out /tmp/song-build/<slug> \
  [--layout <merged>/import.json]
```

prepare tries the chords by the sung words and, when that shows trouble, by the record alone, and keeps the better one
(a `placed-by` flag says it switched; README step 5). `--place-by-words` / `--place-by-record` force one.

`--layout` (a web chart only): the record still decides; where it measures a part more than 2 bars off the tab, that
part is built as without the layout and one `layout-disagrees` flag (first pass) says so.

Exit 0 done; 1 a step failed (it names it; a 6/8 sheet check that fails with `--felt-bpm` says the big beat may be
the wrong one: ask Jonathan which reading the room counts, never pick); 2 usage or refused; **3 the chart is a picture** (a pdf with no text
layer, or a photo): the first pass types `chart.txt`, then prepare runs again **into the same `--out` folder** with
that file in place of the chart (and `--shapes /tmp/song-build/<slug>/shapes.json` once a tab was read). The folder
keeps `PICTURE.json`. **No read-back question** (Jonathan, 2026-12-17: "No, just go"): a chart or tab read from a
picture goes live like any other song; prepare writes the chords and shapes read in one line of REPORT.md (and
`prep.json` `"pictureRead"`), and the report to him (5) carries that line for his spot-check. A chord his tab has no
shape for is still his question (`no-shape`). The first run in a container sets up the Python venv and fetches the
Whisper model (about 2 minutes); the words are cached in the folder, so a re-run is quick and byte-identical. The id
is picked by the tool (max-ever-used + 1); never edit the RETIRED IDS note. `--meter 3/4|4/4|6/4|6/8` (by name)
only carries Jonathan's answer to a `meter` flag, and only the thread runs it (apply says when; the meter flag is
raised again proposing it, and his answer settles it). `6/4` is six quarter beats. **6/8 is built** (fix round 5,
2026-12-17; README step 5): a record counted 6 a bar, or where 6 fits, asks him "6/4 or 6/8?", and every question
naming 6/8 gives the big beats a minute and the bar length of each reading. His `"6/8"` takes the reading proposed:
the thread runs prepare with `--meter 6/8`; another big beat is `{ "meter": "6/8", "feltBpm": N }`, carried as
`--meter 6/8 --felt-bpm N`. Two readings that both fit: ask him which the room counts (never pick by tempo).
`work/measure.txt` may say "STOP: it needs a beat map (skill
new-playalong)": that line is the old recipe's (playalong-measure.py's text is left alone because song-check.py
saves the same report); song-build measures the beat map, so it is not a stop.

**A song with a solo** (solos S5, 2026-12-17). When his files include a lead or solo TAB (a pdf or a picture; say
which guitar if the tab has several), the first pass also reads it into `<dir>/part-lead.txt` (format: the header
of `tools/lead-part.mjs`; the card's bar numbers from REPORT.md's Sections table, every note and technique mark as
written, a bar it cannot read left as a rest with a question for him, never a note invented), and prepare runs again
into the same folder with `--lead <dir>/part-lead.txt` (a second rhythm part: `--advanced`). Prepare checks it the
way the card writer will (bars add up, the technique rules, a note may not cross a section line, its words EN and
ES) and runs `tools/lead-audit.py` on it against the record: a part under 90% found, or any bend whose target is not
heard, is a question for Jonathan (`lead-audit` / `lead-bend`, owner jonathan) that goes with a Save video of the
part, which the thread films after the trial build with the command in the flag's `evidence.video`; otherwise the
first pass re-reads the tab at each miss. Apply writes `otherViews.lead` and its pins (1er's EXPECT with the Part
switch, `REAL_LEADS` in `tools/fingerview-proof.mjs`, FV_PROOF_PIN's lead counts). The report's line is "solo built,
N of N notes found" (REPORT.md's Part line) or the question it raised; "solo not built" only when no part came.

## 3. The first pass

Spawn agent `song-first-pass` with the folder's path: `subagent_type: song-first-pass`, or, in a session started
before that file existed, `general-purpose` with `model: opus`, `effort: medium` and `.claude/agents/song-first-pass.md`
as its brief. **No agent tool in this session** (a sub-agent or a container without one; Part 6 run,
2026-12-17): the thread follows that brief itself, as written, and writes the same two files; say so in the report. It
writes `decisions.json` and `FOR-JONATHAN.md` in the folder and touches nothing else. It may move a
flag up to Jonathan, or ADD a question for him (`"added"` in decisions.json: a word that may be a cuss word, a tempo
change the code missed), never move one down. Read `FOR-JONATHAN.md` yourself; do not re-answer its flags.
`node tools/song-build.mjs apply <dir> --dry-run` checks the answers carry (decisions, spec, sheet check) without
writing a repo file.

## 4a. Nothing for Jonathan: ship

1. Cloud container as root: Chrome needs `--no-sandbox`. Point `CHROME` at a two-line wrapper of your own
   (`#!/bin/sh` / `exec <chrome> --no-sandbox "$@"`, chmod +x), never a change to a loop.
2. **Build.** `git fetch && git checkout -B <slug>-build origin/main`, then
   `node tools/song-build.mjs apply /tmp/song-build/<slug>`. It levels into `<dir>/private/`, writes the card AND both
   `SONG_FILES` entries (with the `TEACHER_SF_SONGS` line and the pin), audits, runs the full checks (they rewrite
   `sw.js`) and `playalong-loop.mjs --shots`; it stops at the first failure and names the step. A `loudness-spread` or
   `audit-cannot-tell` stop is a question for Jonathan (4b, `"after"`). Look at every PNG in `shots/`. Read the
   CHANGELOG draft and put it in the student's words.
3. **One landing.** `test ! -f /tmp/song-build/<slug>/TRIAL.json` (a trial never lands). Commit the card, the list
   entries and `sw.js` together (`Review: Fast`; 1ev and the list pins pass because card and entries are one commit).
   Tell the coordinator (when one is running), then push to main. Behind main: CLAUDE.md "Start here" step 8 (a
   `CACHE_VERSION`-only `sw.js` hunk is mechanical; any other conflict → run step 2 again on a fresh branch from
   origin/main). For a few minutes between the push and the upload the card shows its "not ready" line
   (`sf.notReady`): the entry is on main before any upload, which is what the uploader needs. (`node tools/song-build.mjs
   list <dir>` still lists the two files alone, ahead of a card that must wait; it is off the main path.)
4. **Upload right after the push:** `node tools/song-build.mjs upload /tmp/song-build/<slug>`. It checks origin/main
   lists both hashes, then WAITS (up to 10 minutes, a line a minute) until main's list on raw.githubusercontent.com has
   them, then dry-runs, uploads from `<dir>/private/`, reads each file back and writes `<dir>/upload.json`. A part-way
   failure: run it again, it finishes. Needs `GC_SONG_UPLOADER_TOKEN` and `GC_SONG_UPLOADER_API_KEY`. **Standing OK
   (Jonathan, 2026-12-18): upload any listed file, new or replacing, without asking; tell him after.** **No token:** it
   writes the zip itself (`/mnt/project-files/<slug>/<slug>-files.zip`, bytes unchanged: a bare mp3 there is re-tagged
   and its hash changes), prints the two-line ask and exits 3: give Jonathan that ask (unzip; Manage → Song files →
   Upload each file, then Verify) and wait for his "done".
5. After the upload: `node tools/checks.mjs --live`, `node tools/live-files.mjs` (every public file at the pushed
   commit), and read GitHub's Browser tests (the English smoke and the whole `playalong-loop.mjs`: `class-activities.js`
   changed): report the result; a failure is fixed in the next push, same session.
6. **A listed file whose bytes change** (a new chord sheet, a re-level; the song is on main with other bytes for the same
   id): on a fresh branch from origin/main (card out for a rebuild, as the README's `--rebuild` says), `apply <dir>
   --replace <id>[,<id>]` with this song's own ids only. It swaps that entry's sha256, bytes and length in place
   (`SONG_FILES_PIN` does not move; the pin note says what changed; it prints old → new and "0 of main's entries
   dropped"), then one landing as above; `upload` overwrites the stored copy. Between the push and the upload students
   get "not ready" on that song (the stored copy no longer matches the list), so run `upload` at once; with no token,
   send Jonathan the zip right after the push. A replaced audio must keep its length.
   Without `--replace`, apply refuses a listed id with other bytes. **A replaced SHEET that has a console edit** (Manage →
   lyric sheet edits, memory `lyric-sheet-edits.md`): tell Jonathan to press "Use the original pdf" on it, or his old
   edit keeps showing over the new pdf.

**Landing on the website.** Full checks pass → fast-forward `main` (push, or a PR merged without asking). Never
force-push.

## 4b. Something for Jonathan: build, land nothing, ask

1. Run `node tools/song-build.mjs apply /tmp/song-build/<slug> --trial` on a branch (4a steps 1 and 2) with the first
   pass's `decisions.json` as written: its `"recommend"` values stand in for his answers (an added question's too; a
   loudness or audit stop is noted in `apply-flags.json` and built on), so the song is fully built and checked. The
   folder gets `TRIAL.json`, `apply.json` says `"trial": true`, and `list` and `upload` refuse it. Commit nothing,
   push nothing, upload nothing.
2. Throw the trial's repo changes away (`git checkout -- . && git clean -fd` on that branch only).
3. Ask him each question in `FOR-JONATHAN.md` (plus any `apply-flags.json` question) on cards (AskUserQuestion: 2 to
   4 options, the recommendation first).
4. Write his answers into `decisions.json`, each with `"by": "jonathan"`, `"askedOn": "<the day he answered>"`,
   `"why"`: his words, and the question he saw: `"askedProposal"` (the flag's `"proposed"`) and `"askedQuestion"`
   (its `"question"`), copied from FLAGS.json as they stood on his card. Only the thread writes these, only after his
   card answer; apply refuses a `"by": "jonathan"` with no `askedOn`, or with no `askedProposal` / `askedQuestion`,
   or whose flag now proposes or asks something else ("this question changed since Jonathan answered it: ask him
   again"). After any re-prepare, carry an answer by its QUESTION, never by its id: only where the new flag's
   `proposed` and `question` equal the ones he answered (a flag id can come back holding another question). Where
   each kind goes:
   - a flag: its `"answer"` (no-shape: a chord name like `"E5"`, or a shape `{ "frets": "x x 9 9 9 x" }`; maybe-cuss
     `"mask"` / `"keep"`; tempo-change `"as-mapped"`);
   - an added question: its `"answer"` in its `"added"` entry (a `maybe-cuss` one `"mask"` / `"keep"`; an `other`
     one `"go"` when he picks building it as it is: any other pick is a change to `chart.txt` / `shapes.json`, and
     prepare runs again into the same folder);
   - `chart-lacks-bars` (the record plays bars the chart has no line for): `"no"` (the chart is complete), or the
     line he names (the proposal, `"! Em Am Em B7"`, or `{ "line": …, "section"?: …, "before"?: "@Verse 2" }`, where
     `"before"` picks another of the places the question lists): apply writes the chart with it added to
     `<dir>/chart-next.txt` and his answer (flag id, `askedOn`) to `chart-next.json`, and refuses; run prepare again
     into the same folder with `chart-next.txt` as the chart (the `--meter` / `--felt-bpm` his meter answer gives, if
     any; else the same), carry only his answers whose question comes back unchanged (never a chart-lacks-bars one
     that comes back: after a re-prepare it asks about another part, a new question for him; apply refuses it), then
     the first pass answers the new flags. prepare
     carries the record of his answer (prep.json `chartAnswers`, REPORT.md). Only his answer writes `chart-next.txt`:
     a trial (step 4b) builds the chart as given. Ask him with the places, bars, times and bass roots the question
     gives (up to 3 places, ranked by the singing, the chart's repeats and where the sound changes; say when the record
     has no singing to check the place against). After a re-prepare the analyzer checks every sung section against
     its singing and asks again if one is more than 1.5 bars off;
   - a loudness or audit stop: `"after": { "loudness-spread": { "answer": "yes", … } }` (or `"audit-cannot-tell"`);
   - `meter-sections` (his chart marks `@Verse [6/8]`-style meters): always his. Ask: "Your chart has <sections> in
     <meter>. Build them that way, each counted on the same beat as the rest?" with "Yes" (the proposal) and "One
     meter throughout" ("no"). A song whose beat itself changes is not built mixed (README Known limits);
   - `meter`: his pick by name (`"3/4"`, `"4/4"`, `"6/4"`, `"6/8"`; a 6/8 at another big beat
     `{ "meter": "6/8", "feltBpm": N }`). Other than the proposal: apply says to run
     prepare again into the same folder with `--meter <his pick>` (and `--felt-bpm N`; the thread does, never the first pass); the meter
     flag comes back proposing it, so carry his answer AS HE GAVE IT (same `by`, `askedOn`, `why`, `askedProposal`,
     `askedQuestion`; an object keeps its `feltBpm`) to it in the new decisions.json (the one carry by id: the forced
     meter flag restates his own answer, and apply holds it to the meter and level prepare built). A bare `"6/8"` builds only when the reading his question named is
     the one that fits (apply turns it into `--felt-bpm <that reading>` and says so); otherwise apply refuses it and
     you ask him again for `{ "meter": "6/8", "feltBpm": N }` (never pick the level yourself),
     then the first pass answers the new flags. A correction he sends to a chart or tab read from a picture (after his
     spot-check) is the same: fix `chart.txt` / `shapes.json`, prepare again into the same folder, apply again.
   Check with `apply --dry-run`, then ship from 4a step 2 (a fresh branch from origin/main, apply WITHOUT `--trial`,
   look at every PNG): `TRIAL.json` goes only when that build finishes.

## 5. The report to Jonathan (every time, under 150 words, plain English)

Where the song is (Songs → More Play Along songs, live for everyone; or "built, waiting for your answers"), the
chords and the bars of each section, tempo and meter, each answer that changed a proposal (one line each; the
accepted ones are not listed), and what to listen for with `?snipcal=1`: the first dot on the first loud chord, the
chord names changing with the record, the count-in feeling like the song. A solo: "solo built, N of N notes found"
(REPORT.md's Part line), or the question it raised with its Save video; "solo not built" when the song has one and no
part came.
**A chart or tab read from a picture:** one line with the chords (and shapes) read, REPORT.md's "Read from your …
(spot-check)" line, so he can spot-check it (Jonathan, 2026-12-17: "No, just go": no question before it goes live).

**Song builder tags** (the Songs page's tags): Genre and Difficulty (`SONG_GENRES` / `SONG_LEVELS` in
`app/explore.js`) come from the `genre` and `songs-level` flags; apply writes them when the song is not there yet.
The genre proposal is a placeholder ("rock": the code cannot tell, and 1es allows no "other"), so the first pass
always checks it. The Versions tag (Full / Power chords) follows `chord-level`. A wrong tag is fixed by its flag
answer, never by hand.
