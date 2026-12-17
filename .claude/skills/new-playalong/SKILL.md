---
name: new-playalong
description: Play Along songs outside the build-song run - a BUILT song for the console's Import (new-playalong.mjs --built), a song Jonathan built in the console's Song builder, a change to an older two-file card (spec version 1), and the stop rules that still stand. For a NEW song from an mp3 and a chart ("make a play-along from this mp3", "new play-along", "play along for <song>") use skill build-song. Read BEFORE adding a song track or a play-along card by hand.
---

# Play Along songs: what build-song does not cover

**A new song from the record and his chart: skill `build-song`** (`tools/song-build.mjs` prepare → the
`song-first-pass` agent → apply → land the list → upload → land the card; work order "play-along builder",
2026-12-17). It writes a SPEC VERSION 2 card (header of `tools/new-playalong.mjs`): ONE private file played at 0.65 /
0.85 / 0.9 / 1 (no slow file), a beat map (`barTimes`) measured by `tools/song-analyze.py`, and a Lyrics/Chords view
on a PRIVATE lyric sheet pdf on the `SONG_FILES` list. The rules live in skills `audio-and-snippets`,
`in-class-activities` and `song-facts`.

**Reversed 2026-12-17** (the play-along builder; old songs keep what they shipped with):
- "No lyrics: the song is not public domain." Still true: the words never go in the repo or in `audio/`. No longer
  true: a new song has a Lyrics/Chords view from a private sheet pdf on `SONG_FILES`.
- Two mp3s (`bpm`, `slowBpm`, a rubberband slow file). A new song is ONE file; `slowBpm` is a version-1 field.
- `barTimes` read only by `--built`. A version-2 card writes its beat map too (ca-89, ca-90, ca-93 carry one).
- "The record drifts: STOP" (a Moises export for `tools/beat-map.py`; librosa not installed). The tool measures a
  beat map itself in its own venv; a drifting record no longer stops the build.
- "Ask once for the level." The level is a flag (`chord-level`) the first pass answers from the chart; only a chord
  with no shape goes to Jonathan.

**Reversed: 6/8 is built by `build-song` too** (fix round 5, 2026-12-17; Jonathan: "Keep fixing 6/8 first"; round 4
had kept it here). The builder asks "3/4 or 6/8?" / "6/4 or 6/8?", names each reading's big beats a minute, and
writes the site's 6/8 (`beatsPerBar: 2`, `countSix`, chord lengths in exact thirds) when he answers "6/8". This
skill still builds a 6/8 by hand when the lead asks (as Perdón Mamá).

**Where the audio lives:** every new song is PRIVATE, behind the sign-in (Jonathan, 2026-11-13; design in the header
of `app/songfiles.js`): files in the private song folder (`~/Documents/guitar-class-song-files/`, or
`GC_SONG_FILES_DIR`), never `audio/`; each on the `SONG_FILES` list (`tools/song-files.mjs`: name, size, SHA-256,
length) with checks.mjs 1dz's `SONG_FILES_PIN` moved with it. The list entries are live on `main` BEFORE any upload;
`node tools/song-upload.mjs <file>...` (the song uploader account, 2026-12-10; it refuses a file not on main's list,
uploads and verifies; needs `GC_SONG_UPLOADER_TOKEN` and `GC_SONG_UPLOADER_API_KEY`, else Jonathan uploads in the
console, Manage → Song files, then Verify). Upload from a `/tmp` copy: `/mnt/project-files/` tags an mp3 and changes
its hash. `node tools/song-files.mjs` prints the list and whether the folder's copies match. Backing and jam tracks
stay public in `audio/`.

**A BUILT song instead of a coded card** (2026-11-14, Song builder Part a2; `app/builtsongs.js`): measure the record (below),
then `node tools/new-playalong.mjs <spec.json> --built --from <upload.mp3>` writes TWO files to the private song folder
and edits no repo file: the Import file `<id>.json` (`sb-` id, the chart in the built format) and ONE stored copy
`<audio.id>.mp3` (one measured gain to the cure, -1 dBFS limiter, **192k constant bitrate**, no slow file: the card plays
that one file at 0.65 / 0.85 / 0.9 / 1). Jonathan imports both in the console (Manage → Built songs → pick the .json and
the .mp3 → Import); it is live for every student from that moment, with **no push** (this reverses "live on push" and
"push only after Verify" for built songs). A built song's **lyric lines always show** when the spec has them (Jonathan:
"lyrics always show if they are available"; they sit behind the sign-in); a coded card shows them only on its PRIVATE
Lyrics/Chords sheet, never as text in the repo. Over 10 cents: put `"cents": <n>` in the spec (rubberband, formants held); the file records what is left (`audio.centsOff`, at most 10, or the
tool and the site refuse it). `node tools/built-song-check.mjs <id>.json --audio <mp3>` checks a file the way every page
does. The card steps do not apply (no card in `class-activities.js`, no `SNIPPET_TRACKS` entry, no pins, no push).

**Who makes the song (2026-11-16, Song builder Part d).** Jonathan builds a song himself in the console's **Song
builder** (Upload, Volume, Beat, Chart, Level, Preview, Publish; `teacher-sb-*.js`) when the record is steady: within 10
cents of A = 440 and needing at most 8 pins (`SB_PINS_MAX`). Publish puts it on the Songs page with no push and no Claude.
**Claude prepares the files (this skill, `--built`, then his Import)** when the builder sends a record here: over 10
cents (the builder blocks it: shift it with `cents` and the file carries what is left), or "This song does not fit the
builder" (over 8 pins: a tempo that moves, or a beat the builder's tracker cannot hold; the line only warns, it does
not block, but the song needs a beat map Claude measures), or a meter, length (over 6:00) or file the builder refuses,
or when he asks. A song he built can come here too: **Export** (on its page, or at Publish) saves its Import file and
its levelled mp3, a pair named alike; check it with `node tools/built-song-check.mjs <file>.json --audio <file>.mp3`.
An imported song shows in the Song builder as a published song with no draft yet: its Edit or Unpublish first rebuilds a
draft from it (sections, bars, lyrics, its own chord shapes, its beat and bar times kept exactly; not its chart's text,
taps or original mp3), so he can change a file Claude made in the builder; importing a new file (same `id`) still
replaces it.

## Measuring a record by hand (a built song, a check on an old card)
- `python3 tools/playalong-measure.py <upload.mp3> [--pulses-per-bar N --meter M] [--beat1 K]`: TUNING, STEADY,
  METER EVIDENCE, beat 1 and the ANCHOR (the first LOUD beat 1, never the first onset: Perdón Mamá), the
  SNIPPET_TRACKS numbers. A pulse within 0.01 of a whole number is written as one (`"230 / 3"`).
- **The song check** (Jonathan's name, 2026-12-12): `python3 tools/song-check.py <upload.mp3> --slug <slug> --lang
  en|es [--chart chart.txt] [--track <slug> | --grid ANCHOR,BPM,BEATS]` into `/tmp/song-check/<slug>/` (measure.txt,
  words.json, lines.txt, gaps.txt, chart.txt). Timing, not words: Whisper mishears on a band mix. Fix the chart's
  timing yourself; don't ask him (2026-12-10). Chord changes come from the BASS, never the word times alone (ca-89).
  `build-song`'s prepare runs both for a new song.

## Stop and ask Jonathan when (these still stand; build-song raises each as a flag for him)
- **3/4 and 6/8 both fit** (he picked 6/8 for Perdón Mamá after the first build counted it in 4, 2026-11-10). A 6/8
  and its big beat (which pulse is the eighth) are his answers; build-song asks both.
- **A chord with no shape** in his chart, his tab or the site's library (`CHORD_NAMES` in `app/chordlinks.js`,
  `CHORD_DIAGRAMS` in `guitar-diagrams.js`, `MODULE_MANIFEST` for what each level teaches). Never invent one.
- **Over 10 cents on a heavily distorted record**: never shift it with rubberband (Maggot Brain, 2026-12-14).
- **A tempo change, or a pickup the bar model cannot hold** (a bar of 2 in a 4/4 song, an intro at another tempo).
- **`beat-audit.py` cannot tell on more than 75% of the card's bars** (the five records of 2026-11-13 read 13% to
  73%): he listens with `?snipcal=1` before it ships.
- **A levelled file outside the loudness spread** (`loudness.py --accept-spread` is his call).
- **A word that may be a cuss word but is not on the list** (masking: `teacher-quicksong-lyrics.js`; "damn", "god
  damn" and "goddamn" stay, 2026-12-10).

## An older card (spec version 1, two files)
`node tools/new-playalong.mjs <spec.json> --dry-run`, then `--from <upload.mp3> --private` (header of the tool;
`perdon-mama.example.json` beside this file). Only to remake a card that already ships two files; a new song is
`build-song`. Then `loudness.py <fileSlug>`, `beat-audit.py --only <slug>`, the full checks,
`playalong-loop.mjs --only <id> --shots <dir>` and look at every PNG, and ship Fast as CLAUDE.md step 8 says.
