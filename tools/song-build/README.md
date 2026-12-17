# song-build — a play-along song from the record and the chart

`tools/song-build.mjs` runs the play-along builder's tools in order and carries their numbers between them (work order
"play-along builder", Part 4, 2026-12-17). The code measures, proposes and shows its evidence. It decides no judgment
call: every call is a flag, which the Opus first pass answers (Part 5) or passes to Jonathan.

```
node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt> --song "<title>" --artist "<artist>" --lang en|es
     [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <site copy>] [--words <words.json>] [--rebuild ca-N]
# the first pass reads REPORT.md and FLAGS.json and writes decisions.json
node tools/song-build.mjs apply <dir> [--root <site copy>] [--skip-links] [--keep-going]
# the thread lands the SONG_FILES entries and the TEACHER_SF_SONGS line on main, then:
node tools/song-build.mjs upload <dir>
# then the thread lands the card. No command here pushes.
```

## prepare

Changes no repo file. It compares `git status` before and after, in this checkout and in `--root`. In order:

1. Copies the inputs to `<dir>/in/`. The default `<dir>` is `/tmp/song-build/<song as kebab>/`. A folder inside the
   checkout is refused.
2. Reads the chart. A text pdf goes through `tools/song-chart.mjs from-pdf`. **A pdf with no text layer stops here
   with exit 3** and prints *this chart is a picture: the first pass reads it*. FLAGS.json then holds one
   `chart-picture` flag and `prep.json` says `"status": "chart-picture"`, which `apply` refuses. The first pass types
   `chart.txt` (format: the header of `tools/song-chart.mjs`) and prepare runs again with it. The chart must pass
   `validate`.
3. Measures the record with `playalong-measure.py` into `work/measure.txt`, the first pass's evidence. The result is
   cached by the record's hash.
4. Runs the song check (`song-check.py`, Whisper) and keeps the words in `<dir>/words.json`. **The words are cached:**
   a later run reuses them, so the same inputs give the same bytes. `--words` seeds the cache from an earlier run.
5. Analyzes the record (`song-analyze.py`) into `work/analysis/`.
6. Works on the chart: masking (the console's own list), chords over the sung word (`song-words.mjs`), and the sheet
   (`song-sheet.py`) drawn from the chart with every proposal applied.
7. Drafts `spec.json` (spec v2, `tools/new-playalong.mjs`), every flag at its proposal. The level comes from a rule.
   If every chord is open and taught (`CHORD_DIAGRAMS` position 0 and `CHORD_NAMES`, the chords Module 4 "Open
   Chords" teaches), the card gets Full chords only. Otherwise it gets both, opening on Full, unless a chord has no
   open shape the class knows: then it opens on Power.
8. Runs the card writer's `--dry-run` (`dry-run.txt`), then the sheet check. The sheet check reads the pdf with the
   site's own code against the dry-run card, in each view. A sheet that does not follow is an error, never a flag.
9. Counts Fretboard Animation readiness: "N of N full chords have finger numbers". A chord counts when it has its
   own `fingers` or an exact `CHORD_DIAGRAMS` match (`libraryFingers()`).
10. Writes `FLAGS.json`, `REPORT.md` (in plain English, plus tempo, meter, key, sections and chords) and `prep.json`
    (what apply needs).

**Byte-identical re-runs.** The same inputs give the same `FLAGS.json` and `spec.json`. Neither file holds a date, a
path or a clock. The card's date (`added`) is the day apply runs.

**The id.** The RETIRED IDS note in `class-activities.js` names the next id. It can lag behind: on 2026-12-17 it
named ca-93, a card that already existed, and Part 1's writer refuses then. So song-build works out the id itself:
max-ever-used + 1 over every `ca-N` named anywhere in `class-activities.js` (the cards, the RETIRED IDS paragraph,
the comments) and in `tools/checks.mjs`. A pin there can name an id reserved for a card still to land: Middle of the
Road's ca-94 is on SONG_FILES before its card. The id goes into the spec, so the RETIRED IDS note is left alone.
REPORT.md says so.

**`--rebuild ca-N`** rebuilds a shipped card for proofs and the Part 6 run. The card's id, track key and place on the
site (`library`, `alsoOnSongs`, `forUnit`) come from this checkout. The music still comes from the record and the
chart. `--root` must be a copy with that card and its track taken out.

## The flags

FLAGS.json is `{ tool, version, flags: [FLAG] }`. Each FLAG is
`{ id, kind, question, proposed, evidence, confidence, owner, source }`. The id is `<kind>-<n>`, numbered after the
merge. `evidence` holds numbers, a bar and a time, and at most one sung word, never a lyric line. `source` names the
tool that raised the flag (song-build, song-analyze, song-chart, song-words).

The code sets `owner`. The first pass may move a flag UP to Jonathan, never down from him.

| Kind | Owner |
|---|---|
| `section-start`, `chord-word-unclear`, `chord-word-missing`, `chord-word-blocked`, `word-vs-change`, `seventh-folded`, `chord-folded`, `line-not-sung`, `chart-not-sung`, `sung-not-in-chart`, `record-longer` (which repeat count the record plays), `beat-map` (steady grid or beat map), `beat-level`, `audit-shift` (anchor shift from the audit), `cuss-masked` (information), `title-artist`, `language`, `chord-level`, `genre`, `songs-level`, `tuning-shift`, `chord-count`, `chord-times-order`, `chart-picture` | first pass |
| `chord-vs-bass` (a chart chord the bass contradicts), `chart-tab-disagree` | the first pass proposes; Jonathan if it cannot settle it from the evidence |
| `no-shape` (a chord with no shape in his chart, his tab or the site's library), `tuning-distorted` (over 10 cents on a distorted record), `meter` (3/4 and 6/8 both fit), `loudness-spread`, `audit-cannot-tell` (beat-audit cannot tell on over 75% of the bars), `tempo-change`, `maybe-cuss` | Jonathan |

**The kinds stay open.** A kind in neither table keeps the owner its maker gave it, and nothing refuses an unknown
kind. The solos work can add its own kinds without changing this file. Apply accepts any answer that equals the
proposal; for any other answer it needs a handler (below).

With `--shapes` (his tab's shapes, `{ "A": { "frets": "x x 7 6 5 x", "fingers": "- - 3 2 1 -" } }`), each chart chord
the tab does not show is a `no-shape` flag for Jonathan, and each tab shape the chart never names is a
`chart-tab-disagree` flag. `--tab` (the picture) is copied in for the first pass, which reads it into `shapes.json`.
No lead or solo part is written.

## decisions.json

```json
{ "flags": "<sha256 of FLAGS.json>",
  "answers": { "<flag id>": { "answer": "accept", "by": "first-pass", "why": "bar 8, 25.32 s, bass A" } } }
```

`answer` takes one of three forms:

- `"accept"`: take the proposal.
- A value of the proposal's shape.
- `"ask-jonathan"`: move the flag up to him.

**Apply refuses** with one sentence per reason, and builds nothing, when:

- a flag has no answer;
- an answer is `ask-jonathan`;
- a Jonathan flag's answer lacks `"by": "jonathan"`;
- an id is unknown;
- the hash is not FLAGS.json's (prepare ran again);
- an answer differs from the proposal where apply has no handler. Such a change is made in the inputs, then prepare
  runs again.

**Handlers** (an answer other than the proposal that apply can make):

- section starts;
- `record-longer` `{ lastBar }`;
- `beat-map` `map|grid`;
- `chord-level`;
- `genre` and `songs-level`;
- folds;
- `chord-vs-bass` with the bass's chord: the bar and the chart's name both change;
- `tuning-shift` `{ cents }`;
- `tuning-distorted`: `leave` keeps the record's own Hz in the file name, `{ cents }` shifts;
- `chord-word-unclear` and `chord-word-blocked` `{ line, col }` or `keep`;
- `title-artist`;
- `language`;
- `audit-shift`.

## apply

Apply needs a clean `--root`. It stops at the first failure and names the step. `--keep-going` carries on past failing
checks or a failing loop, for proofs.

1. Checks decisions.json (above), then builds the spec and the chart from the answers.
2. Draws the sheet pdf from the decided chart. The sheet check runs against the dry-run card before anything is
   written.
3. Runs `tools/new-playalong.mjs` (spec v2) with `--from` and `--sheet`, with `GC_SONG_FILES_DIR=<dir>/private/`.
   - It levels the ONE file: one gain to the cure's loudness, -1 dBFS, 192k CBR, `tools/loudness.py`'s own meter and
     tests, through `tools/song-build/level.mjs`. The pitch is shifted first when an answer says so.
   - It writes the card, the track with its beat map, every pin, both SONG_FILES entries, the `TEACHER_SF_SONGS` line
     and `tools/private-sheets.json`.
   - A levelled file outside the loudness test stops the run with a `loudness-spread` flag for Jonathan in
     `apply-flags.json`.
4. Runs `beat-audit.py --only <track> --stage 1`.
   - If it reports a constant offset (45 ms or more, its own CONST_MIN) and `audit-shift` is `apply-once`, every file
     is put back. The anchor, every bar line and the pickup move by the offset once, the card is written again (the
     clock pin moves with it), and the audit runs once more.
   - Over 75% of the bars "cannot tell" stops the run with an `audit-cannot-tell` flag for Jonathan.
5. Runs the full `node tools/checks.mjs`, which writes `sw.js`.
6. Runs `node tools/playalong-loop.mjs --only <id> --shots <dir>/shots`, PNGs at 1366×657. song-build starts no
   browser itself. In a cloud container running as root, Chrome needs `--no-sandbox`: before apply, the thread points
   the browser variable at its own two-line wrapper (`exec <chrome> --no-sandbox "$@"`; docs/claude-md-rationale.md),
   never at a change to the loop.
7. Checks what it wrote. `git status` must list only these files (`ALLOWED` in the tool):
   - `app/snippets.js`, `class-activities.js`, `CHANGELOG.md` (the draft);
   - `app/songfiles.js`, `teacher-songfiles.js`, `app/explore.js`;
   - `tools/private-sheets.json`;
   - the pin files: `tools/checks.mjs`, `tools/checks/{activities-page,audio,card-views,cards,fingerview}.mjs`,
     `tools/playalong-loop.mjs`, `tools/sheet-align-test.mjs`, `tools/built-songs-sim.mjs`;
   - `sw.js` (checks.mjs's).
   It then writes `apply.json`, with the private files' hashes.

Apply uploads nothing and pushes nothing.

## upload

`upload` runs only when both files' hashes are on `origin/main`'s `app/songfiles.js`. It runs
`tools/song-upload.mjs --dry-run` and then the real upload with its read-back, from `<dir>/private/` (a `/tmp` copy:
`/mnt/project-files/` tags an mp3 and changes its hash). The token comes from the environment, as `song-upload.mjs`
says.

## The folder

| Path | What |
|---|---|
| `in/` | the inputs, copied |
| `words.json` | Whisper's words (the cache) |
| `work/measure.txt`, `work/analysis/`, `work/masked.txt`, `work/placed.txt`, `work/final-chart.txt`, `work/sheet/` | each step's output |
| `spec.json`, `dry-run.txt`, `FLAGS.json`, `REPORT.md`, `prep.json`, `prepare.log` | prepare's results |
| `decisions.json` | the first pass's answers |
| `private/`, `shots/`, `apply.json`, `apply.log`, `work/checks.txt`, `work/audit*.json`, `work/playalong-loop.txt` | apply's results |

Lyrics stay in the folder and the pdf: never in the repo, a commit, a log line or a flag beyond one word.
