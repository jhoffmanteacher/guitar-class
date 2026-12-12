---
name: new-playalong
description: The recipe for a new Play Along song made from an mp3 Jonathan uploads (a student asked for a song, a supplementary play-along, "make a play-along from this mp3", "new play-along", "play along for <song>"). Measure the record, write the card with tools/new-playalong.mjs, level, audit, check, ship. Read BEFORE adding a song track or a play-along card.
---

# A new Play Along song from an mp3

The rules live in skills `audio-and-snippets` (tracks, levelling, `beat-audit.py`, `playalong-loop.mjs`),
`in-class-activities` (practice cards, the Songs page library, one-line directions) and `song-facts`. This file is
the order of work and the commands. History it is built on: ca-37, ca-39, ca-41, ca-42, ca-51 and their fixes.

**Where the audio lives:** every new song is PRIVATE, behind the sign-in (Jonathan, 2026-11-13: "every new song
from now on"; design in the header of `app/songfiles.js`). Build with `--private` (step 4): the two re-encoded copies
(record speed and slow) go to the private song folder on his Mac (`~/Documents/guitar-class-song-files/`, or
`GC_SONG_FILES_DIR`), never into `audio/`; the track's paths are `private:<slug>-<bpm>`; both files go on the
`SONG_FILES` list in `app/songfiles.js` (name, size, SHA-256, length) through `tools/song-files.mjs`, and checks.mjs
1dz's `SONG_FILES_PIN` goes up by 2. `loudness.py` and `beat-audit.py` read the private folder by themselves; on
GitHub and in a worktree without the folder, `checks.mjs` works from the list. Before the push (step 6): the two
files are uploaded and read back, and the push waits until both match (until then a student's card says the song
can't load). Upload them yourself: first the `SONG_FILES` entries go live on main, then `node tools/song-upload.mjs
<file> <file>` (the song uploader account, 2026-12-10; it refuses a file not on main's list, uploads and verifies).
It needs `GC_SONG_UPLOADER_TOKEN` and `GC_SONG_UPLOADER_API_KEY` in the environment; without them, Jonathan uploads in
the console (Manage → Song files: Upload, then **Verify**). `node tools/song-files.mjs` prints the list and
whether the folder's copies match. The backing and jam tracks stay public in `audio/` (no `--private`).

**A BUILT song instead of a coded card** (2026-11-14, Song builder Part a2; `app/builtsongs.js`): the same steps 1 to 3,
then `node tools/new-playalong.mjs <spec.json> --built --from <upload.mp3>` writes TWO files to the private song folder
and edits no repo file: the Import file `<id>.json` (`sb-` id, the chart in the built format) and ONE stored copy
`<audio.id>.mp3` (one measured gain to the cure, -1 dBFS limiter, **192k constant bitrate**, no slow file: the card plays
that one file at 0.65 / 0.85 / 0.9 / 1). Jonathan imports both in the console (Manage → Built songs → pick the .json and
the .mp3 → Import); it is live for every student from that moment, with **no push** (this reverses "live on push" and
"push only after Verify" for built songs). A built song's **lyric lines always show** when the spec has them (Jonathan:
"lyrics always show if they are available"; they sit behind the sign-in); the "No lyrics" rule below stays for coded
cards. Over 10 cents: the `cents` shift as below; the file records what is left (`audio.centsOff`, at most 10, or the
tool and the site refuse it). `node tools/built-song-check.mjs <id>.json --audio <mp3>` checks a file the way every page
does. Steps 5 to 6 do not apply (no card in `class-activities.js`, no `SNIPPET_TRACKS` entry, no pins, no push).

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

## 1. Inputs: ask once, in one message, only for what is missing
- The mp3's path, the song and the artist (as the title should read: `"<song>" - <artist>`; ca-37 was renamed twice
  because the song and the band were swapped, so read them back to him).
- The chords: a chart as text, a photo or a PDF (read a PDF with the `pdf` skill, a photo with Read). If they came
  from a picture or from memory, send the chord list back as one short list and wait for "yes" before building:
  never invent a chord. A Moises chart's sevenths (C#m7, Amaj7) fold into the plain chord; say so in the list.
- The level: power chords (Module 3) or open chords (Module 4). It picks `versions` in the spec (step 4).
- A capo or a key change, if any. Which part of the song: whole song (the default) or named sections.

## 2. Measure the record (about 1 minute)
`python3 tools/playalong-measure.py <upload.mp3>` (ffmpeg and numpy; scipy is not needed). Read, in order:
- **TUNING** over 10 cents: put `"cents": <n>` in the spec (both files are shifted; Arsenal Efectivo, 14 cents).
- **STEADY**: a steady grid goes on. A free-time ending: end the last section before it. Drifting mid-song: STOP
  (below).
- **METER EVIDENCE**: the bar is the grouping whose `chg` spread is the largest (the chords change on one pulse of
  it), checked against the low hits. Then the meter: 4/4, 3/4, or 6/8 (`--pulses-per-bar 6` on an eighth-note
  pulse, `3` on a pulse of two eighths). **If both 3/4 and 6/8 fit, ask Jonathan** (he picked 6/8 for Perdón Mamá
  after the first build counted it in 4: review MAJOR, 2026-11-10).
- Run again: `python3 tools/playalong-measure.py <upload.mp3> --pulses-per-bar N --meter M`. It prints beat 1, the
  ANCHOR (the first LOUD beat 1, never the first onset: Perdón Mamá's first build anchored on a near-silent lead-in),
  the SNIPPET_TRACKS numbers and a voice-band strip per bar. "CLOSE" on beat 1: the loop's first chord should start
  on it; `--beat1 K` takes another pulse. A pulse within 0.01 of a whole number is written as one (`"230 / 3"`).
- **Sections** are your call, on laps of the loop: band alone vs singing from the strip, named Intro, Verse N,
  Interlude, Solo, Ending. A one-beat chord the chart does not have is a bass walk, not a chord (ca-51's "A").

### The song check (do it on every record before shipping; cloud threads too)
"Song check" is Jonathan's name (2026-12-12) for the whole audio analysis: the tempo, beats and bars above PLUS where
the singing falls, checked against his chart. One command does both, in a cloud thread, with none of his computers:
`python3 tools/song-check.py <upload.mp3> --slug <slug> --lang en|es [--chart chart.txt] [--track <slug> | --grid
ANCHOR,BPM,BEATS]`. Files go to `/tmp/song-check/<slug>/`: `measure.txt` (this step's report), `words.json`,
`lines.txt` (each sung line with bar.beat once a grid is known), `gaps.txt` (band-alone stretches, held words "?"),
`chart.txt` (each chart line found on the record, each chord over the word it sits on and when, lines not sung,
sung lines not on the chart). First run in a container: about 30 s to set up and 1 minute to fetch the Whisper model
(Hugging Face, allowed in the Default cloud environment since 2026-12-12); then about 0.6 x the song's length.
- Timing, not words: Whisper mishears on a band mix. Lines marked "?? too fast to be sung" and anything after the
  song ends are invented: ignore them.
- Fix the chart's timing yourself from what it finds; don't ask him (Jonathan, 2026-12-10). Place chord changes from
  the BASS (measure.txt, beat-audit), never from the word times alone: the overall sound reads a beat late (ca-89).
- Re-run only the chart step after editing the chart: `--words /tmp/song-check/<slug>/<slug>.words.json --no-measure`.

## 3. Stop and ask Jonathan when
- **The record drifts mid-song** (STEADY past 30 ms before the ending). It needs a beat map (`barTimes`): the
  repo's `tools/beat-map.py` needs a Moises export with the click on, and librosa (used for Teen Spirit) is not
  installed. Ask for that export, or for a Moises export of the record at a steady tempo.
- **A chord the level has not taught.** What each level teaches: Module 3 power chords, Module 4 open chords,
  Module 7 barre chords (`MODULE_MANIFEST` in `config-main.js`); the site's chord pop-ups are `CHORD_NAMES` in
  `app/snippets.js` and `CHORD_DIAGRAMS` in `guitar-diagrams.js`. A barre chord at the open-chord level is the
  normal case: build `"versions": "both"` opening on power chords (ca-39, ca-51). Stop only for a chord with no power
  chord (a diminished, a sus that matters) or a key that needs a capo the card cannot show.
- **A tempo change, or a pickup the bar model cannot hold** (a bar of 2 in a 4/4 song, an intro at another tempo):
  the steady grid cannot hold it. Start the card after it (`fromBar` past it, as Vuelve a la Vida skips its
  free-time ending), or ask for a Moises click export to build a beat map.
- **`beat-audit.py` cannot tell on more than 75% of the card's bars**, or counts any line it cannot settle with one
  anchor shift. History (record-speed file, 2026-11-13): the five uploaded records on the site read 13% "cannot
  tell" (Vuelve a la Vida, 23 of 175 bars) to 73% (Arsenal Efectivo, 103 of 142, a requinto record), all with no
  counted line. Past 75%, ask Jonathan to listen with `?snipcal=1` before it ships.

## 4. Write the spec, then let the tool type it (about 5 minutes)
A JSON file in the scratchpad; `perdon-mama.example.json` beside this file is a filled-in one (its header in
`tools/new-playalong.mjs` lists every field). `versions`: power-chord level → `"power"`; open-chord level →
`"both"`, `chordStart: "power"` unless every full chord is an open chord the class knows.
1. `node tools/new-playalong.mjs <spec.json> --dry-run`: read the chord positions it picked (smallest hand move;
   override in `shapes` / `powerShapes`), the card and the track.
2. `node tools/new-playalong.mjs <spec.json> --from <upload.mp3> --private`: makes the two mp3s (192k whatever the upload is: Jonathan, 2026-11-15; tags and cover art
   dropped; the slow file is `rubberband` tempo slow/record, pitch held) in the private folder, puts them on the
   `SONG_FILES` list, and writes the track, the card
   (`library: true`: on the Songs page's "More Play Along songs" for EVERY student from the push; no board slot or
   date), the next id, the pins in `tools/checks.mjs` and `tools/playalong-loop.mjs`, and a CHANGELOG draft.
   A class activity instead (`"library": false`) arrives on the board's Built list, invisible until he assigns and
   dates it; a number in its title is a series number.

## 5. Level, audit, check (about 15 minutes, mostly waiting: loudness.py 7, checks.mjs 3 to 7)
1. `python3 tools/loudness.py <fileSlug>` (the file prefix before `-backing-`, not the track key). One gain for both
   files; a slow file outside ±1 LU needs `--accept-spread`, which is Jonathan's call: ask (Vuelve a la Vida, Ella
   and Las Mañanitas shipped with it). A private song is levelled in the private folder and its two list entries are
   rewritten (the bytes change), so level BEFORE Jonathan uploads; a re-level after an upload means uploading again.
2. `python3 tools/beat-audit.py --only <slug> --cache <scratch>/bacache` (a Choice song gets the light pass: report
   the counted lines; leave WEAK lines and "cannot tell" bars). A counted CONSTANT or BEAT 1 line: move `anchor` by
   what it says, then put the new pin in `CLOCK_PINS` (`node tools/playalong-loop.mjs --pins`, the song's line)
   and run the audit once more. A STAGE 2 section a bar off: move the section edges or `loopFrom`.
3. `node tools/checks.mjs` (it writes the audio hashes and the cache version into `sw.js`; never by hand). A pin it
   names that only the new card moved (for example `CHORD_GRID_HELD_LABELS`) is updated with the reason; anything
   else is a real failure.
4. `node tools/playalong-loop.mjs --only <id> --shots <scratch>/shots` (Chrome for Testing through `CHROME`; one
   browser run at a time on the Mac) and look at every PNG: the card at 1366×657 in each chord view.
5. Read the CHANGELOG draft and put it in the student's words (what they can now do, where it is).

## 6. Ship (Fast) and report
A private song first: both files uploaded and verified against the list (`node tools/song-upload.mjs` once the `SONG_FILES`
entries are live on main, as the private-song paragraph at the top says; or Jonathan in the console's Manage → Song
files); push the card only after both match. A new song is not a danger-zone change: commit with the `Review: Fast` trailer, then CLAUDE.md "Start here" step 8
(fetch, rebase, full checks on the tip, push, `node tools/checks.mjs --live`, then `node tools/live-files.mjs` for every file). GitHub's Browser tests then run the
English smoke and the whole `playalong-loop.mjs` (class-activities.js changed): read the result and report it.

Tell Jonathan, in plain words: the card id and where it is (Songs → More Play Along songs, live for everyone now;
the console's Songs view hides it), the chords and the bars of each section, the measured tempo and meter, and what
to listen for with `?snipcal=1`: the first dot on the first loud chord, the chord names changing with the record at
each lap, the count-in feeling like the song. The clock pin was set from the measurement and the audit, not from
his ear; if it sounds off, the anchor moves and the pin with it.
