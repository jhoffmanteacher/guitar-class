# song-build — a play-along song from the record and the chart

`tools/song-build.mjs` runs the play-along builder's tools in order and carries their numbers between them (work order
"play-along builder", Part 4, 2026-12-17). The code measures, proposes and shows its evidence. It decides no judgment
call: every call is a flag, which the Opus first pass answers (Part 5) or passes to Jonathan.

```
node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt|chart image> --song "<title>" --artist "<artist>"
     --lang en|es [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <site copy>] [--words <words.json>]
     [--rebuild ca-N] [--meter 3/4|4/4|6/4] [--place-by-record|--place-by-words] [--layout <merged>/import.json]
     [--lead <part.txt>] [--advanced <part.txt>]
# the first pass reads REPORT.md and FLAGS-OPEN.json and writes decisions.json
node tools/song-build.mjs apply <dir> [--trial] [--dry-run] [--root <site copy>] [--skip-links] [--keep-going]
     [--replace <id>[,<id>]]
# ONE landing: apply wrote the card AND both SONG_FILES entries; commit them together with sw.js, push, then:
node tools/song-build.mjs upload <dir> [--no-wait] [--wait-secs N] [--poll-secs N] [--zip-to <dir>]
# (list: only for a song whose card must wait: the two entries alone, ahead of the card, on a fresh checkout of
#  origin/main: node tools/song-build.mjs list <dir> [--root <checkout>])
# No command here pushes. Skill build-song has the whole run.
```

## prepare

Changes no repo file. It compares `git status` before and after, in this checkout and in `--root`. In order:

1. Copies the inputs to `<dir>/in/`. The default `<dir>` is `/tmp/song-build/<song as kebab>/`. A folder inside the
   checkout is refused.
2. Reads the chart. A text pdf goes through `tools/song-chart.mjs from-pdf`. **A pdf with no text layer, or a chart
   that is an image (png, jpg, …), stops here with exit 3** and prints *this chart is a picture: the first pass reads
   it*. FLAGS.json then holds one `chart-picture` flag, `prep.json` says `"status": "chart-picture"` (apply refuses
   it), and `PICTURE.json` stays in the folder. The first pass types `chart.txt` (format: the header of
   `tools/song-chart.mjs`) and prepare runs again with it **into the same folder**. The chart must pass `validate`.
   **Read from a picture: no question** (Jonathan, 2026-12-17: "No, just go"). While `PICTURE.json` is there, or
   with `--shapes` (a tab the first pass read), prepare asks nothing about the read: it writes the chords (order of
   first use) and each shape in ONE line of REPORT.md ("Read from your chart picture … (spot-check)") and in
   `prep.json`'s `"pictureRead"`, and the build-song report gives Jonathan that line to spot-check. The song goes live
   like any other. A chart chord his tab has no shape for is still his question (`no-shape`).
3. Measures the record with `playalong-measure.py` into `work/measure.txt`, the first pass's evidence. The result is
   cached by the record's hash.
4. Runs the song check (`song-check.py`, Whisper) and keeps the words in `<dir>/words.json`. **The words are cached:**
   a later run reuses them, so the same inputs give the same bytes. `--words` seeds the cache from an earlier run.
5. **Places the chords, both ways when it matters** (`tools/song-build/place.mjs`, 2026-12-21). The first run pulls the
   chords toward the sung words. If it shows trouble (`line-not-sung`, `word-vs-change`, `chord-vs-bass` or
   `chart-lacks-bars`), a second run places them by the record alone, and the two are compared on evidence both have:
   bars whose bass is not the chart's chord, and chords that change on their own sung word (never the number of flags:
   the record's way cannot raise some kinds). The record wins only when at least 3 bars and 5% of the song more fit the
   bass and no fewer chords sit on their word. Then a third run looks for each sung line only near where the record put
   it (`song-analyze.py --near`), which says where bar 1 is after a drum count-in. A switch raises one first-pass flag,
   `placed-by` (it names any question for Jonathan only the dropped run asked), and the words' run stays in
   `work/analysis-words/`. For a song whose choruses share their words (Everlong, Island in the Sun, 2026-12-17).
   `--place-by-words` / `--place-by-record` force one way. Up to about 30 s more on a song with trouble.
   Analyzes the record (`song-analyze.py`) into `work/analysis/`; `prep.json` records `analysis.json`'s sha256 and
   apply refuses a folder whose analysis changed since (run prepare again; never `song-analyze.py --out` inside the
   folder). **`--layout <import.json>`** (2026-12-18): chart-import's merged `import.json`, given with the merged
   `chart.txt` of the same run (tools/chart-import/README.md "Into the builder"). prepare copies it to
   `in/layout.json`, records its sha256 in `prep.json` `"layout"` (apply refuses a folder whose layout changed, as for
   the analysis), passes it to `song-analyze.py --layout`, and REPORT.md says in one line that a web layout was used,
   from where (merged, or a Songsterr revision) and how much of it held. It is a PRIOR, never an order: the chart's
   sections must be the layout's parts one to one by order and name (else the analyzer refuses, naming both lists; a
   layout part with no chart section is never guessed). Each chart chord group the tab places (the part's changes, the
   chord in force at a 4-bar line start included, as the merged chart writes it) gets the tab's length less half a
   bar as its fewest beats, in place of the written-twice rule below, so a chord written again at a line start is not
   read as two whole bars and a repeated part lands on its own bars; a chord written again is timed at its tab place.
   The record measures first with the looser of the two minimums; a part it measures more than 2 bars from the tab's
   length (the first part may run up to 4 bars longer: a count-in or vamp the tab lacks, the one constant offset), a
   tab meter other than the one counted, the whole song more than 4 bars or 10% off once those parts are counted, or
   more than half the parts off, keeps the search without the layout there (the whole song, for the last three) and
   raises ONE `layout-disagrees` flag. A chord group whose measured length is within a bar of the tab's is not asked
   about by the stretch test of `chart-lacks-bars` (the tab accounts for its bars). The tab's tempo and meter are
   never passed as `--meter` and never move the beat tracker. Without `--layout` every file is what it was, byte for
   byte (closed loop). `--meter 3/4|4/4|6/4|6/8` (the meter by its name; a bare count is refused) carries Jonathan's answer to a
   `meter` flag, and only the thread runs it. The analysis counts 3, 4 or 6 beats a bar; `6/4` stays
   `beatsPerBar: 6`. The meter flag is raised AGAIN with `proposed` = the forced meter and `evidence.forced: true`
   (owner jonathan), so apply still needs his answer (`"by": "jonathan"`, `askedOn`, `askedProposal`, `askedQuestion`),
   carried by the thread into the
   new decisions.json. A record the analysis counts 6 a bar, or where 6 fits as well as the count it took, raises a
   Jonathan `meter` flag "6/4 or 6/8?" (or "3/4 or 6/8?"), proposing the count.
   **6/8 is built** (fix round 5, 2026-12-17; Jonathan: "Keep fixing 6/8 first") as the site's 6/8: `beatsPerBar: 2`
   + `countSix: true`, `trackBpm` = the eighths a minute, `feltBpm: "<eighths> / 3"` (as ella, luna). The analysis
   tracks the EIGHTH note and counts 6 a bar; a chord's length in eighths is written as exact thirds of a big beat
   (`beats: 2 / 3`, card-v2.mjs), so every chord, rest or note starts on an eighth column and 1bv passes; spec-v2
   refuses a start between two eighths. WHICH pulse is the eighth is never guessed from a tempo window: every meter
   question that names 6/8 (the forced flag, "6/4 or 6/8?", the analyzer's own) gives the readings in its text and
   `evidence.sixEight` (the tracked beat as the eighth, as a pair of eighths, as a sixteenth: big beats a minute,
   eighths a minute, a bar in seconds, and `fitsSite`, inside the site's 6/8s 42.7 to 79.3 big beats give or take
   10%); two readings that fit lower the flag's confidence and the question asks which the room counts. A bare
   `"6/8"` (fix round 6, R4-1) stands for the reading the question NAMED (the forced flag: the level prepare built;
   "6/4 or 6/8?" and the analyzer's flag: the eighth, or on a 3-count the pair of eighths) only when that reading is
   the ONE that fits: apply then says to run prepare with `--meter 6/8 --felt-bpm <that reading>` (it says so in its
   sentence), so prepare tracks the level he was shown, never whatever the tracker counted. Two readings that fit, or
   a named one outside the site's 6/8s, refuse a bare `"6/8"`, on the forced flag too (a carried answer): his answer
   names the big beat, `{ "meter": "6/8", "feltBpm": N }`, and every question that names 6/8 says which form it
   takes. `{ "meter": "6/8", "feltBpm": N }` is another level: the thread runs prepare
   with `--meter 6/8 --felt-bpm N`, song-analyze.py tracks the eighth at 3 x N (`--beat-bpm`), and prepare stops if
   the tracker did not follow (more than 4% off).
6. Works on the chart: masking (the console's own list), chords over the sung word (`song-words.mjs`), and the sheet
   (`song-sheet.py`) drawn from the chart with every proposal applied.
7. Drafts `spec.json` (spec v2, `tools/new-playalong.mjs`), every flag at its proposal. The level comes from a rule.
   If every chord is open and taught (`CHORD_DIAGRAMS` position 0 and `CHORD_NAMES`, the chords Module 4 "Open
   Chords" teaches), the card gets Full chords only. Otherwise it gets both, always opening on Full (Jonathan,
   2026-12-17: "everything should default to full chord version").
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
The copy is "main without the card": its card, track, `SONG_FILES` entries, `TEACHER_SF_SONGS` line and
`tools/private-sheets.json` entry out, and every pin the card moved put back, `SONG_FILES_PIN` included (minus one per
entry taken out; the Part 6 run tripped on it, 2026-12-17). Commit the copy (apply needs a clean tree). Checks that name
the shipped card by hand stay red on a rebuild and no copy can clear them: for ca-89, 1ge's `bar1: 3.019` (the
hand-typed anchor; the measured one is 3.020) and the alsoOnSongs order (the rebuilt card goes last). So a rebuild
runs apply with `--keep-going`; `list` and `upload` refuse that build, and a rebuild proof stands in for the list by
committing the two entries apply measured (and the pin) to the copy, then runs apply again (the listed-copy path).

## The flags

**Settled by the code** (`tools/song-build/settle.mjs`, 2026-12-21). A first-pass flag whose proposal is a standing
rule, or that two separate measurements agree on, carries `"settled": "<why>"`. It needs no answer in decisions.json
(an answer still wins). FLAGS-OPEN.json lists only the others, with FLAGS.json's sha256; REPORT.md lists the settled
ones at the end. Never settled: a flag of Jonathan's, bar 1, `genre`, `songs-level`, `chord-vs-bass`, `word-vs-change`,
and every section start while a meter, missing-bars, tempo or layout question is open. Test: `node
tools/song-build/settle-test.mjs`. Ain't No Sunshine: 12 of 21 settled; Just Like Heaven: 16 of 58.

FLAGS.json is `{ tool, version, flags: [FLAG] }`. Each FLAG is
`{ id, kind, question, proposed, evidence, confidence, owner, source }`. The id is `<kind>-<n>`, numbered after the
merge. `evidence` holds numbers, a bar and a time, and at most one sung word, never a lyric line. `source` names the
tool that raised the flag (song-build, song-analyze, song-chart, song-words).

The code sets `owner`. The first pass may move a flag UP to Jonathan, never down from him.

| Kind | Owner |
|---|---|
| `placed-by` (step 5: accept `"record"`; `"words"` is a prepare input, `--place-by-words`), `layout-disagrees` (`--layout`: the record measures a part off the web tab; the measurement is kept: accept `"measured"` unless the evidence backs the tab, then move it up), `section-start`, `chord-word-unclear`, `chord-word-missing`, `chord-word-blocked`, `word-vs-change`, `seventh-folded`, `chord-folded`, `line-not-sung`, `chart-not-sung`, `sung-not-in-chart`, `record-longer` (which repeat count the record plays), `beat-map` (steady grid or beat map), `beat-level`, `audit-shift` (anchor shift from the audit), `cuss-masked` (information), `title-artist`, `language`, `chord-level`, `genre`, `songs-level`, `tuning-shift`, `chord-count`, `chord-times-order`, `chart-picture` | first pass |
| `chord-vs-bass` (a chart chord the bass contradicts), `chart-tab-disagree` | the first pass proposes; Jonathan if it cannot settle it from the evidence |
| `lead-audit` (the part's notes `tools/lead-audit.py` could not find on the record) | the first pass at 90% found or more; Jonathan under 90% (with a Save video) |
| `lead-bend` (a bend whose target pitch the record does not play) | Jonathan (with a Save video) |
| `no-shape` (a chord with no shape in his chart, his tab or the site's library), `tuning-distorted` (over 10 cents on a distorted record), `meter` (3/4, 4/4, 6/4 or 6/8: answered by name; a 6/8 at another beat level: `{ "meter": "6/8", "feltBpm": N }`), `meter-sections` (his chart marks a section in another meter), `loudness-spread`, `audit-cannot-tell` (beat-audit cannot tell on over 75% of the bars), `tempo-change`, `chart-lacks-bars` (the record plays bars the chart has no line for), `maybe-cuss` (no `picture-read`: a picture read goes live, listed for his spot-check; Jonathan, 2026-12-17, "No, just go") | Jonathan |

**Where the code raises Jonathan's kinds itself:**
- `maybe-cuss`: a word on `MAYBE_CUSS` (`tools/song-chart.mjs`: hell, bloody, crap and others in English and Spanish)
  on a lyric line or a section name that the console's list does not mask; one flag per word, proposing `mask`.
- `tempo-change`: with a beat map, any 8 bars in a row whose median bar is more than 8% off the song's median bar
  (Ain't No Sunshine, the loosest record so far, peaks at 5.5%), one flag at the worst window, proposing `as-mapped`.
  A sharp change the beat tracker smooths over is NOT caught (a 15% splice measured 3.6%): the first pass adds it.
- `meter`: a record counted 6 beats a bar, or where 6 fits within the analyzer's tie (10% of the best chord-change
  lift), with no `--meter` and no analyzer meter flag: "6/4 or 6/8?" (or "3/4 or 6/8?"), proposing the count.
- `meter-sections` (2026-12-18): his chart marks a section in another meter (`@Riff [4/4]`, `@Verse [6/8]`; a mark
  holds until the next marked head; song-chart.mjs). Proposes every chart section's meter in order (null: the song's).
  His "accept" (the proposal) builds them: the card counts each section in its own meter and the track gets
  `meterChanges` (METER CHANGES, app/cards.js); "no" builds one meter throughout. Asked because the builder assumes
  the SAME PULSE (a 4/4 quarter = a 6/8 big beat = the beat the record keeps: tools/song-build/meters.mjs re-counts
  the marked bars on it); a song whose beat itself changes is his to hear. apply refuses a section whose beats are
  not whole bars of its meter, or whose chords sit between its meter's eighths.
- `chart-lacks-bars` (song-analyze.py, fix round 6, R4-2): the search has no prior on how long a chord lasts, so a
  chart that lacks a part the record plays (an intro, a break, an extra verse) is stretched over it with no other
  sign (Ella's chart has no line for its 10-bar requinto: every section landed 8 bars early and one Verse 2 Em line
  took 12 bars). Raised when more than 2 loud bars come before the chart's first chord, or when a chord group lasts
  2x the median of the same line's other repeats (the same chord group, sung or not, between the same chord groups:
  Ella's Em-Em between D and Am, 8 others) and 2+ bars longer, unless the singing runs through it (its lyric lines
  were found and end within 2 bars of its end: Ain't No Sunshine's Bridge Am under "I know"), or (fix round 7, R5-3)
  when, with no other such question open, a section whose singing was found stands more than 1.5 bars from it: from the
  section's first chord to its first sung line, the chart's lines before that line take what their repeats usually
  take, give or take 1.5 bars (R6-m5: a correct chart measures up to a bar off from a sung pickup or a first word found
  early, -1.0 on Just Like Heaven's Chorus 2, 0.75 at most on Ain't No Sunshine; a missing part is 2 bars at least;
  Just Like Heaven with a 4-bar line for its 8-bar Interlude: Verse 2 3.3 bars ahead of its
  singing). For a stretch, a stand-in group of exactly the extra bars is tried before each section's first chord and
  right after the stretched line (the search run again), and every place that ends the stretch is ranked: fewest sung
  sections off their singing, then the chart's repeats most regular, then the best chord fit. The first place's length
  is then set by the singing (the length up to 2x that puts the sections nearest their sung lines) or, with no
  singing, by where the record's sound (its timbre, MFCC) changes most up to 2x; the span goes on over bars whose bass
  is no chart chord's root. Up to 3 places go in the question, each with its bars, times, loudness, bass roots and
  evidence (sung sections off, repeats off, the sound change at both ends); the first place, the place the sound picks
  and the place the repeats pick are always among them (R6-m4), in rank order, and the confidence drops to 0.3 when the sound or the repeats pick another place. With no singing found (a
  backing track) the question says the place could not be checked against the sung lines. `proposed` = `{ "section"
  (a name the chart does not use: "Instrumental", "Instrumental 2", …; null for a place inside a section), "line",
  "bars", "where", "beforeChordIndex", "beforeSection", "places": [ … ] }` (the line names the chart chord on each
  bass root heard, the root itself for one no chart chord has, one name a change; a bar with no root heard keeps the
  name before it, never "?"; bars before the chart's first chord are said in words, never bar 0 or below). His
  answer: `"no"` (the chart is complete: build it as laid out), the proposal, his own line (`"! Em Am Em B7"`), or
  `{ "line", "section"?, "before"?: "@<Section>" }`. Anything but `"no"`, from HIS answer (`"by": "jonathan"` with
  `askedOn`), is a prepare input: apply writes the chart with the line added (two answers fold into one chart; a place
  inside a section takes the line alone, splitting a chord line with no words at the chord) to `<dir>/chart-next.txt`,
  his answer to `chart-next.json`, and refuses; the thread runs prepare again into the same folder with
  `chart-next.txt` as the chart, and prepare carries the record of his answer (prep.json `chartAnswers`, REPORT.md,
  apply.json). A trial builds the chart as given and writes neither. Ella: the flag names bars 1-10 (bass E E E A A E
  E B B B); with the proposal added the sections land at 1 (the new line) / 11 / 27 / 67 / 83 / 115 and Verse 2 at
  main's Em 83, Em 85, Am 87, D 90. Ella without its Solo: the first place is before @Verse 2, bars 67-82 (main's
  Solo). Not raised on Ain't No Sunshine, Just Like Heaven or Maggot Brain. song-analyze.py keeps one section per
  @Section heading: a name used twice is two sections.
- `loudness-spread`, `audit-cannot-tell`: apply, into `apply-flags.json` (below).
- `genre` (first pass): the proposal `rock` is a placeholder; 1es allows no "other", so the first pass always checks it.

**The kinds stay open.** A kind in neither table keeps the owner its maker gave it, and nothing refuses an unknown
kind. The solos work can add its own kinds without changing this file. Apply accepts any answer that equals the
proposal; for any other answer it needs a handler (below).

With `--shapes` (his tab's shapes, `{ "A": { "frets": "x x 7 6 5 x", "fingers": "- - 3 2 1 -" } }`), each chart chord
the tab does not show is a `no-shape` flag for Jonathan, and each tab shape the chart never names is a
`chart-tab-disagree` flag. `--tab` (the picture) is copied in for the first pass, which reads it into `shapes.json`.
A guitar part (a lead, a solo, an advanced rhythm) comes in only through `--lead` / `--advanced`: "Guitar parts" below.

## decisions.json

```json
{ "flags": "<sha256 of FLAGS.json>",
  "answers": { "<flag id>": { "answer": "accept", "by": "first-pass", "why": "bar 8, 25.32 s, bass A" },
               "no-shape-1": { "answer": "ask-jonathan", "recommend": "E5", "by": "first-pass", "why": "…" } },
  "added": [ { "kind": "maybe-cuss", "word": "<one word>", "question": "…", "options": ["mask", "keep"],
               "recommend": "mask", "why": "chart line 14" } ],
  "after": { "loudness-spread": { "answer": "yes", "by": "jonathan", "askedOn": "2026-12-18", "why": "his words" } } }
```

`answer` takes one of three forms:

- `"accept"`: take the proposal.
- A value of the proposal's shape.
- `"ask-jonathan"`: move the flag up to him, with `"recommend"`: the first pass's answer, which `--trial` builds.

**His answers.** The thread writes `"by": "jonathan"`, `"askedOn": "YYYY-MM-DD"` (the day he answered on a card),
`"why"` (his words), `"askedProposal"` and `"askedQuestion"` (the flag's `proposed` and `question` as they stood on
his card) after his answer; the first pass never does. A `"by": "jonathan"` with no `askedOn`, or with no
`askedProposal` / `askedQuestion`, is refused, in a trial too. His answer counts only while the flag still proposes
and asks exactly what he saw (deep equal, key order aside; R6-1): after a re-prepare a flag id can hold another
question (a new `chart-lacks-bars-1`, a `no-shape` id on another chord), and apply refuses an answer carried to it
with "this question changed since Jonathan answered it: ask him again". So carry by the question, never by the id.
The forced meter flag (`evidence.forced`) is the one exception: prepare raised it from his own meter answer, and
apply holds that answer to the meter and level it built; even there an `"accept"` counts only when he was asked this
very question (R7-1). Never carry a `chart-lacks-bars` answer: his line is already in the chart, and apply refuses
the same answer a second time.

**`added`**: a question for Jonathan that no flag raised (the first pass may move a call UP, never down). `kind`
`maybe-cuss` (with `word`: one word of letters as the chart spells it, as the site's masking reads it, so `hell` for
"hell's"; a word with an apostrophe or one not on the chart is refused, his "keep" too, so the trial catches it;
`mask` | `keep`), `tempo-change` (`as-mapped`) or `other` (his answer is `"go"` when he picks building it as it is;
any other pick is a change to `chart.txt` / `shapes.json` and prepare runs again). Apply waits until each has his
answer.

**`after`**: his `"yes"` to a stop only apply meets (`apply-flags.json`): `loudness-spread` (level outside the loudness
test: `new-playalong.mjs --accept-spread`) or `audit-cannot-tell` (ship the map as measured).

**Apply refuses** with one sentence per reason, and builds nothing, when:

- a flag the code did not settle has no answer;
- an answer is `ask-jonathan`, or an added question has no answer of his;
- a Jonathan flag's answer lacks `"by": "jonathan"`, or a `"by": "jonathan"` lacks `askedOn`, `askedProposal` or
  `askedQuestion`, or its flag's `proposed` / `question` changed since (not the forced meter flag);
- an id is unknown;
- the hash is not FLAGS.json's (prepare ran again);
- an answer differs from the proposal where apply has no handler. Such a change is made in the inputs, then prepare
  runs again. `meter` says so in its own sentence (the thread runs prepare with `--meter <his answer>`, e.g.
  `--meter 3/4`; the meter flag stays, proposing it, for his answer to settle). His meter answer is read with its
  spaces taken out (`"3 / 4"` is `"3/4"`);
- a 6/8 answer at another big beat than prepare built (`feltBpm` more than 4% off, the tolerance prepare allows the
  tracker): the thread runs prepare with
  `--meter 6/8 --felt-bpm N`;
- a bare `"6/8"` where the reading its question named is not the one reading that fits (two fit, or it is outside
  the site's 6/8s), even when it equals the forced flag's proposal: ask him for `{ "meter": "6/8", "feltBpm": N }`;
- `chart-lacks-bars` is answered by him with anything but `"no"`: it writes `chart-next.txt` (the chart with his line
  added) and `chart-next.json` (his answer), and the thread runs prepare again with it (a trial writes neither and
  builds the chart as given);
- two of his `maybe-cuss` answers on one word disagree (`"keep"` on the flag, `"mask"` on an added question);
- `work/analysis/analysis.json` is not the bytes prepare recorded (`prep.json` `analysisSha256`).

**`--trial`**: every answer still waiting for Jonathan (an `ask-jonathan`, a Jonathan flag the first pass answered,
an added question) is built from the first pass's `recommend`, for checking only. A loudness or audit stop is noted in
`apply-flags.json` and built on. The folder gets `TRIAL.json` and `apply.json` says `"trial": true`; `list` and
`upload` refuse it. `TRIAL.json` goes only when a later apply without `--trial` finishes.

**`--dry-run`**: the decisions, the spec, the sheet and the sheet check against the dry-run card, then stop. No repo
file is written, a dirty tree is fine, `TRIAL.json` and `apply.json` are left alone.

**Handlers** (an answer other than the proposal that apply can make):

- section starts;
- `record-longer` `{ lastBar }`;
- `beat-map` `map|grid`;
- `chord-level`;
- `genre` and `songs-level`;
- folds;
- `chord-vs-bass` with the bass's chord: the bar and the chart's name both change;
- `tuning-shift` `{ cents }`: the record's own offset, the way level.mjs reads it (`+26` brings a record 26 cents sharp
  down to A = 440);
- `tuning-distorted`: `leave` keeps the record's own Hz in the file name and levels it at its own pitch (level.mjs `asRecorded`: the
  10-cent checks are off, the copy must read the record's tuning within 3 cents), `{ cents }` shifts;
- `beat-level` another number (half or double time): a prepare input, so apply refuses it and names the re-run,
  `prepare … --beat-bpm N` (any meter but 6/8, whose level is `--felt-bpm`);
- `chord-word-unclear` and `chord-word-blocked` `{ line, col }` or `keep`;
- `title-artist`;
- `language`;
- `audit-shift`;
- `no-shape` (Jonathan's): a chord name the site plays (`"E"`, `"E5"`; a power chord on a card with a Full view gets
  the site's own power-chord shape as a custom shape), or a shape `{ "frets": "x x 9 9 9 x", "fingers"? }`, which
  becomes a custom shape under the chord's card name. A chord name on another root than the chart's chord ("G#m" for
  Dm) is refused: a different chord is a change to `chart.txt`;
- `maybe-cuss` (Jonathan's; also an added one): `mask` masks the word as `***` on the sheet (apply logs the places
  masked, and refuses if his word masked none), `keep` leaves it. Words match as the console's list matches them
  (`tqsCussKey`: capitals and accents folded, ñ kept, so "ano" never masks "año");
- `meter`: no handler; a meter other than the proposal is a prepare input (`--meter`, above);
- `tempo-change` (Jonathan's; also an added one): `as-mapped` only (it needs `beat-map` `map`).

## apply

Apply needs a clean `--root`. It stops at the first failure and names the step. `--keep-going` carries on past failing
checks or a failing loop, for proofs: `apply.json` records `checksExit` / `loopExit`, and `list` and `upload` refuse
a build where either is not 0. `apply-flags.json` is cleared when a build starts and holds every question for him the
build met (a trial can meet both the loudness test and "cannot tell").

1. Checks decisions.json (above), then builds the spec and the chart from the answers.
2. Draws the sheet pdf from the decided chart. The sheet check runs against the dry-run card before anything is
   written.
3. Runs `tools/new-playalong.mjs` (spec v2) with `--from` and `--sheet`, with `GC_SONG_FILES_DIR=<dir>/private/`.
   **When both files are already on this checkout's SONG_FILES** (`list` landed them), it runs without `--from`:
   the card is built from `<dir>/private/`'s copies, which must be the listed bytes, and the sheet drawn now must be
   the listed one (else it stops: the answers changed since the list landed). No new level, entry or pin move.
   - It levels the ONE file: one gain to the cure's loudness, -1 dBFS, 192k CBR, `tools/loudness.py`'s own meter and
     tests, through `tools/song-build/level.mjs`. The pitch is shifted first when an answer says so.
   - It writes the card, the track with its beat map, every pin, both SONG_FILES entries, the `TEACHER_SF_SONGS` line
     and `tools/private-sheets.json`.
   - A levelled file outside the loudness test stops the run with a `loudness-spread` flag for Jonathan in
     `apply-flags.json`, unless decisions.json's `"after"` has his yes (`--accept-spread`).
4. Runs `beat-audit.py --only <track> --stage 1`.
   - If it reports a constant offset (45 ms or more, its own CONST_MIN) and `audit-shift` is `apply-once`, every file
     is put back. The anchor, every bar line and the pickup move by the offset once, the card is written again (the
     clock pin moves with it), and the audit runs once more.
   - Over 75% of the bars "cannot tell" stops the run with an `audit-cannot-tell` flag for Jonathan, unless
     `"after"` has his yes.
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
     `tools/playalong-loop.mjs`, `tools/sheet-align-test.mjs`, `tools/built-songs-sim.mjs`,
     `tools/fingerview-proof.mjs` (`REAL_LEADS`, a part with a technique mark: "Guitar parts");
   - `sw.js` (checks.mjs's).
   It then writes `apply.json`: the private files' ids and hashes, the `TEACHER_SF_SONGS` line it added, and
   `"trial"`. A run that stops leaves no `apply.json` (the last one goes when a build starts).

Apply uploads nothing and pushes nothing.

## One landing, and `--replace`

**One landing a song** (Jonathan, 2026-12-18; it was two: list first, then the card). `apply` on a fresh `origin/main`
writes the card AND both `SONG_FILES` entries, the `TEACHER_SF_SONGS` line and the pin, then runs the full checks and the
loop. Commit all of it with `sw.js`, push once, run `upload` right after (it waits for main's list). The entry is on main
before any upload, as the uploader needs; students may see the card's "not ready" line (`sf.notReady`) for the minutes in
between. 1ev and the list pins see card and entries in one commit.

**`apply --replace <id>[,<id>]`**: this song's own audio id and sheet id only (both files already listed under the file
name this build makes; any other id is a refusal). For a rebuild whose song is already on main with OTHER bytes for the
same id (a new chord sheet, a re-level). `replaceSongFile` in `tools/song-files.mjs` (also
`node tools/song-files.mjs --replace <file> --id <id>`) swaps that entry's SHA-256, bytes and length in place and puts the
new file in the private copy; the id and file name stay, `SONG_FILES_PIN` does not move, a dated note on the pin says what
changed, and it counts that none of the list's entries went and no other moved ("0 dropped, 0 others moved"). It refuses
an id not on the list, an awaiting-switch entry, a file named for another entry and bytes another entry has. A replaced
sheet is swapped before the card is written (so `tools/private-sheets.json` reads the new pdf); a replaced audio after the
level, and it must keep its length (the card's track length comes from the list). `upload` then overwrites the stored
copy (song-upload.mjs writes whenever the stored head does not match). Without `--replace` a listed id with other bytes is
a refusal. `apply.json` `"replaced"` lists the swaps. **A replaced sheet with a console edit** (`sheetEdits/{id}`): tell
Jonathan to press "Use the original pdf" on it. The closed loop's `replace` case runs the swap on a scratch copy of the
real list.

## list

**Off the main path** (2026-12-18: one landing a song, below): `list` lands the list ahead of the card, onto a clean checkout that is exactly `origin/main` (`--root`; it refuses
anything else, a trial, an apply that did not finish, and one whose checks or loop failed). It checks every file
(present, the bytes apply measured, not listed for other bytes) before it lists the first, so a refusal leaves the
checkout as it was. It writes only: the two `SONG_FILES` entries (through
`tools/song-files.mjs`, which moves `SONG_FILES_PIN` once per new entry), a dated note on the pin, and the
`TEACHER_SF_SONGS` line at its sorted place. Every entry already on main stays: it counts them before and after. It
does not write `tools/private-sheets.json` (1ev fails an entry no card uses; it lands with the card) or `sw.js` (the
full `checks.mjs` rewrites `CACHE_VERSION`; commit it with the list). A push that main has moved past is redone, never
rebased: fetch, a fresh branch from origin/main, `list` again.

## upload

`upload <dir> [--no-wait] [--wait-secs N] [--poll-secs N] [--zip-to <dir>]` runs only when both files' hashes are on
`origin/main`'s `app/songfiles.js` (the push is not there at all: it stops at once), and refuses a trial (`TRIAL.json`,
or an `apply.json` without `"trial": false`), a build whose checks or loop failed, and a file changed since apply. In
order:

1. **No token** (`GC_SONG_UPLOADER_TOKEN` or `GC_SONG_UPLOADER_API_KEY` missing): it writes ONE zip of `<dir>/private/`
   (bytes unchanged; its own stored-zip writer, `tools/song-build/zip.mjs`, no package) to
   `/mnt/project-files/<slug>/<slug>-files.zip` (`--zip-to <dir>` for another folder, `<dir>/` when neither exists),
   prints the two-line ask for Jonathan (unzip; Manage → Song files → Upload each file, then Verify) and **exits 3**
   ("needs Jonathan"). `upload.json` says `needsJonathan`.
2. **It waits** (default; `--no-wait` skips): it polls THE list `song-upload.mjs` reads (`loadList`, live main from
   raw.githubusercontent.com, which can lag a push by minutes; the same fetch, never a second source) until every file
   is on it by SHA-256 and size: one line a poll (`--poll-secs`, 60), up to `--wait-secs` (600). A timeout is exit 1 and
   a plain sentence; nothing was written. An upload started seconds after a push succeeds without a retry by hand.
3. `tools/song-upload.mjs --dry-run`, then the real upload with its read-back, from `<dir>/private/` (a `/tmp` copy:
   `/mnt/project-files/` tags an mp3 and changes its hash). `song-upload.mjs` skips a copy that reads back good and
   writes again one that does not, so **a re-run after a part-way failure finishes the job**.
4. `<dir>/upload.json`: the main commit, the time, `ok`, and per file its id, SHA-256 and `uploaded` or
   `already there, verified`.

**`tools/song-build/upload-loop.mjs`** (about 5 s, offline, not in checks.mjs): runs `upload` end to end against a small
stub of the REST calls `song-upload.mjs` makes (127.0.0.1, through its own `--emulator`, `--project`, `--list-file`
flags, which `upload` hands on; the origin/main check is skipped there). Cases: fresh upload (write order head
`uploading`, pieces, head `ready`); re-run skips; a half-written upload finished; a failure part-way, then a re-run; a
file not on the list refused with nothing written; the list-wait times out; the list-wait succeeds when the entries land
late; no token, a zip and exit 3. Every child gets decoy values in the real token variables, and the stub counts any
request that carries one. Run it after a change to `tools/song-upload.mjs` or `upload`.

## The folder

| Path | What |
|---|---|
| `in/` | the inputs, copied |
| `words.json` | Whisper's words (the cache) |
| `work/measure.txt`, `work/analysis/`, `work/masked.txt`, `work/placed.txt`, `work/final-chart.txt`, `work/sheet/` | each step's output |
| `spec.json`, `dry-run.txt`, `FLAGS.json`, `REPORT.md`, `prep.json`, `prepare.log` | prepare's results |
| `PICTURE.json` | the chart was a picture (left by the run that stopped with exit 3; later runs list the read for his spot-check) |
| `decisions.json` | the first pass's answers, then his |
| `private/`, `shots/`, `apply.json`, `apply.log`, `apply-flags.json`, `work/checks.txt`, `work/audit*.json`, `work/playalong-loop.txt` | apply's results |
| `TRIAL.json` | a trial build is in the folder: nothing lands or uploads |

Lyrics stay in the folder and the pdf: never in the repo, a commit, a log line or a flag beyond one word.

## Guitar parts (solos S5, 2026-12-17)

A lead, a solo or an advanced rhythm goes through the same run. The part is a text file in `tools/lead-part.mjs`'s
format (its header), typed by the first pass from his TAB (`.claude/agents/song-first-pass.md`, 2b), never a note
invented:

```
caption Lead · the solo | Punteo · el solo
directions Play the solo with the record as the tab shows. | Toca el solo con la grabación como muestra la tablatura.
@Solo 1 | Solo 1 · bends at the 15th fret | Solo 1 · bends en el traste 15
bpb 6
17 B15b1:3 B15pb1~:3
18 =r:3 r:1 B15b1:1 r:1
```

The bars are the CARD's bar numbers (REPORT.md's Sections table); bars before the first and after the last are
rests. `caption` and `directions` are the part's words (EN | ES); an `@<section label> | caption | caption_es` line is
needed for each section the part plays in (a section where it only rests gets "<label> · rest for N bars" /
"<label_es> · descansa N compases", or its own `@` line).

- **prepare** `--lead <file>` / `--advanced <file>` copies it to `in/part-<name>.txt`; `spec.json` gets
  `"parts": { "lead": "in/part-lead.txt" }` (relative to the spec's own folder; apply's `work/apply-spec.json` names
  `../in/part-lead.txt`). The dry run checks it (below). Then `tools/lead-audit.py` runs on it against the record
  (`work/lead/`: the part as card notes, the drafted beat map, the audit's rows; the record's own tuning from the
  analysis) and its misses become flags: `lead-audit` (one per part: every miss in `evidence.misses`, bar, beat, the
  note and why) and `lead-bend` (every bend whose TARGET is not heard). Under 90% found (`LEAD_FOUND_MIN`,
  `tools/song-build/parts.mjs`), or any `lead-bend`, is Jonathan's; the flag's `evidence.video` is the
  `tools/fingerview-lead-shots.mjs --video … --card <id> --part <name> --from-bar <first bar> --record <the levelled
  copy> --root <checkout>` command: the card is not on the site before apply, so the THREAD films it after
  `apply --trial` (prepare starts no browser) and shows it with the question. Otherwise the first pass answers: a
  misread note is fixed in the part file and prepare runs again; a note the tab writes as the part has it is
  `"build"`. A part with no miss raises no flag. Both propose `"build"`; any other answer is refused by apply with
  "change the part file and run prepare again" (no handler: the part is built only as its file writes it). REPORT.md
  has one line per part: "lead: N of N notes found, B of B bends' targets heard …" (the build-song report's "solo
  built, N of N notes found"); with no part, "solo not built".
- **The spec** (`tools/song-build/spec-v2.mjs`, the "parts" branch): `"parts"` is `{ "lead"?, "advanced"? }`, a file
  path each. A spec with `"otherViews"` is refused (a part never comes in as card data; the Lyrics view comes from
  `"lyricsSheet"`). The writer reads each file (`tools/song-build/parts.mjs` `partView`) and refuses, one sentence
  each: a bar that does not add up or a note that breaks `tools/lead-tech.mjs`'s rules (`tools/lead-part.mjs`), a
  `bpb` other than the card's, bars outside the card, a note sounding across a section line (a part has the card's
  sections, section for section: 1er), a technique rule broken inside one section (a hammer-on cannot open one), a
  missing `caption` / `directions` / section caption, an `@` line naming no section, more than 12 notes in one beat,
  a part with no note.
- **The card** (`card-v2.mjs`): `otherViews.<name>` with the card's sections; each section's `rows` as Maggot Brain's
  lead (S4): two bars a row, split at the bar, the half bar, the beat when a row holds more than 12 notes (1bf), a row
  with no note starting in it left out. Beats are written in full (a 6-digit rounding made a section 95.999995 and 1bf
  refused it). The pins: 1er's `EXPECT` entry gets `parts: true` and the view list (parts first, then lyrics, then the
  card's own view, CA_CARD_VIEW_NAMES' order), `REAL_LEADS` in `tools/fingerview-proof.mjs` gets `<id>:<name>` when the
  part carries a technique mark, and FV_PROOF_PIN's `lead.realNone`, `lead.realLeads` and `lead.realTechEvents` move
  up (never down). A throwaway build in a scratch copy (Maggot Brain's lead on a new id, 2026-12-17) passed the full
  `node tools/checks.mjs` with exactly these pins.
- **The proof**: `node tools/song-build/parts-proof.mjs` (checks.mjs 1gj pins its case count): ca-93's shipped Lead
  rebuilt from its part file (`parts-cases/maggot-brain-lead.txt`), every refusal, the flags' owners, the writer's
  dry run with a part.
- **Two-note shapes** (a double stop, ca-90's B14 with the open e): the part file writes both notes joined by `+`
  (`e0+B14:0.5`, tools/lead-part.mjs's header), no question needed; three or more strings the same way.

## The closed loop (after any change to the builder)

`node tools/song-build/closed-loop.mjs` renders a synthetic record from each KNOWN chart in
`tools/song-build/closed-loop/cases/` (`closed-loop/synth.py`: a sine bass on the root, triad comping, drums; made-up
chords and words), runs `prepare` on it, and checks what came back against the truth: the meter, every bar line
within 40 ms, every chart chord on the right beat, the section starts, the pickup, EXACTLY the questions for Jonathan
the case expects (none for a clean record), and for a tuning case the level step with the proposed answer. A case
with a `"layout"` key runs twice, the second time (`<case>+layout`) with chart-import's `import.json` and the
chords-only chart merge writes, both built from the record's own parts (the header of `closed-loop.mjs`): `layout-intro`
(a web chart that lacks the intro: asked; with the merged chart and the layout: no question, every section and chord on
its bar), `layout-squash` (a chord written again at a line start read as two whole bars squashes a repeating 8-bar
pattern, 9 of 41 chords off, and a held last chord raises a false `chart-lacks-bars`: with the layout, 41 of 41 and no
question), `layout-wrong` (a tab with one part 4 bars too long: the same result as without it and one
`layout-disagrees`), `layout-countin` (a 2-bar vamp the tab lacks: the one offset, no flag, the same result). About
15 minutes for 27 cases and the replace case; `repeat-misheard` is three choruses with the same words, the first misheard
(placed by the words, 16 of 54 bars miss the bass); exit 0 when all pass. `--only a,b` runs some; each case file's `expect.note` says why it is
there. Run it after any change to `tools/song-analyze.py`, `tools/song-build/` or `tools/song-build.mjs` (it needs the
song-check venv and ffmpeg, so it is not in `checks.mjs`), one at a time: two analyzer runs at once can corrupt
librosa's numba cache (prepare's error then says how to clear it).

It proves the rules and the plumbing, not the accuracy on a real mix: keep the real-song regressions too (Ain't No
Sunshine, Just Like Heaven, Maggot Brain at 433 and 440 Hz: `song-analyze.py` on the record, analysis.json compared
with the last run), and when a threshold is tuned, real records outrank synthetic ones. A new rule gets a case.

On main before the review fixes (2026-12-17) 8 of the first 16 failed: the shift sign (sharp44), a distorted record left as
recorded (distorted44), a section that starts on the last one's chord (boundary44), a 3/4 read as 6 (waltz,
waltz-em), N.C. (nc44, nc-same) and a 7-beat sung pickup (pickup7).

## Known limits (version 1)

- **An abrupt tempo jump** (closed loop tempo-step): the bar line right at the jump reads about 75 ms early; the
  tempo-change question still asks. Real records drift more than they jump.
- **A chords-only chart (the merged one) on a record that opens with drums alone**: with no words to anchor it, the
  first chord can start on the count-in (no bass ties every chord at one score, above playing none). Seen in the
  closed loop (2026-12-18: every layout case a bar early with a 1-bar drum count-in, with or without `--layout`); the
  layout cases start with no count-in. Not fixed: check bar 1 in REPORT.md on such a song.
- **A meter change** (`@Verse [6/8]`, 2026-12-18) is built only on the same pulse, back to back, with no rhythm,
  arpeggio, held rows, sung pickup or guitar part (each counts one meter); a steady grid becomes a beat map. Not
  re-measured: the analysis counts the song's one meter and meters.mjs re-counts the marked sections by straight
  division inside the measured bars. No Song Journey page or snippet step on such a track (checks 1ak). Proof:
  `node tools/song-build/meters-test.mjs` (19 cases) and the closed-loop cases mixed-six8 and mixed-waltz-bridge.
- **N.C.** is a rest on the card and is left off the printed sheet (the site's sheet reader takes a line as chords only
  when every word is a chord name).

- **6/8: the beat level is his answer.** The tracker cannot tell the eighth from the sixteenth or the quarter pulse
  by itself (Luna's record tracks at 256 a minute: as eighths 85 big beats, the truth 42.7), so the meter question
  names the readings and his answer (or `--felt-bpm`) settles it; no tempo range refuses or accepts a level. A sung
  pickup that is not whole big beats is refused (ask the lead).
