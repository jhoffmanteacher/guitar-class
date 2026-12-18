# fv-clip — a Fretboard Animator video of any chord change, from one command

```
node tools/fv-clip.mjs --chords "Em Am Em" --bars 2 --strum quarters --bpm 70 --out <folder>
```

Makes `<folder>/<title> - Fretboard Animator.mp4` (1280×720, H.264 yuv420p + AAC, `+faststart`) and
`<folder>/<title>.json` (chords, bars, strum, bpm, length, the commit the site was at, whether the checks passed,
where each power chord sat, and the GIF's file, size and frame count). With `--gif`, also
`<folder>/<title> - Fretboard Animator.gif` for a slide (below).
The default title names the chords as given: `Em Am Em` → **Em to Am and Back**, `G D` → **G to D**,
`Em Am Dm` → **Em to Am to Dm**. The Day deck builder adds the `N. ` in front; this tool does not.

The picture is the live view (`index.html?fv=…`) recorded by its own teacher **Save video** (`fvVideoSave()`,
`fingerview-video.js`): its title card (2 s), one bar of lead-in (the count-in), the bars, the last picture held (1 s).
The tool draws nothing. The sound is strums built from the site's recorded notes (`audio/guitar-note-<midi>-*.mp3`):
no record, no band.

## Flags

| Flag | Default | |
|---|---|---|
| `--chords "Em Am Em"` | (needed) | spaces, commas or `>`; per-chord bars as `Em:2,Am:4` |
| `--bars N` | 2 | bars per chord (when a chord has no `:N`) |
| `--loops N` | 2 | the whole list N times |
| `--strum whole\|halves\|quarters\|eighths` | quarters | down strums on the beats; `eighths` adds quieter ups on the top 3-4 strings |
| `--bpm N` | 70 | 40 to 160 |
| `--no-click` | | no count-in clicks (the lead-in bar is silent) |
| `--count-in N` | | only the view's own lead-in (`FV_DEFAULTS.leadInBars`, 1 bar) can be made; any other number is refused |
| `--title "…"`, `--title-es "…"` | from the chords | what the title card shows (file name uses `--title`) |
| `--lang es` | en | the Spanish view (title card, labels); the file name stays the English title |
| `--out <folder>` | (needed) | refused inside the checkout |
| `--still` | | also `<title> - <chord>.png`, a frame from the middle of each chord's first bar |
| `--gif` | | also `<title> - Fretboard Animator.gif` (below); the Day deck builder always passes it |
| `--chrome <path>` | `CHROME` | headless Chrome (in a cloud container: `CHROME=~/chrome-ns.sh`) |
| `--keep-temp`, `--frames <dir>` | | keep the temp folder (the browser's own file); copy the checked frames to `<dir>` |
| `--list` | | the usable chord names and why the others are refused |
| `selftest [--browser]` | | the plan, the chord table, the patches, the refusals (no Chrome); `--browser`: one real 4-bar clip and its GIF |

## Chords

`--list`: **45 of 45** (28 library shapes, 17 power chords).
- **Library shapes** (`CHORD_DIAGRAMS`, `guitar-diagrams.js`, any position) with a finger on every fretted string:
  `E Em A Am D Dm G C F Cmaj7 Fmaj7 Dm7 A7 C7 D7 E7 G7 Am7 Em7 Cadd9 Asus2 Asus4 Dsus2 Dsus4 Bm B7 F#m C#m`. The card
  carries the library's own frets, so the view's `libraryFingers()` (an exact library shape) numbers every dot. Bm is
  the library's four-string shape (D4 G4 B3 e2, fingers 4 3 2 1: finger 1 on the high e only); F#m and C#m are
  partial barres (finger 1 on three strings): the view draws a numbered dot on each string, no bar.
- **Power chords** `X5` for every root (`C5 C#5 Db5 … Bb5 B5`): the play-along builder's shape and position picker
  (`tools/song-build/shapes.mjs` `powerShape()` / `choosePositions()`): root on the low E or the A string, the two
  notes above at root + 2, top fret 10 or under, never open, and the clip's power chords placed together so the hand
  moves least (`E5 G5 A5` → E5 on A7, G5 on E3, A5 on E5; `A5 D5` → E5 and A5: the same spots as ca-89's power
  version). Fingers 1 on the root, 3 and 4 above (the library's G5 / A5 rows), written on the card note as `fingers`
  (the card writer's field, `tools/song-build/card-v2.mjs`), which the view uses before the library's. The library's
  own `E5` (open) row is not used.
- Every sounding pitch needs a sample (`audio/guitar-note-*.mp3`, MIDI 40-74); a chord with a missing one is refused
  by name. The camera is the view's own: it moves to the frets in use.

## The GIF (`--gif`)

Made only after the MP4 passed its checks: no title card and no count-in (it starts on bar 1, so its first frame,
the one a printout or a thumbnail shows, has the first chord's dots), 10 fps, 640 px wide, one 64-colour palette
(ffmpeg `palettegen` / `paletteuse`), loops forever. Over 4 MB it is made again at 8 fps, then at 560 px, and the run
says so. Checked: ffprobe reads a gif, more than 20 frames, loop count 0. A 34 s clip (8 bars at 70 BPM) is about
300 frames and 2 to 4 MB. Why a GIF: an animated GIF placed in a PPTX plays and loops on a Google
Slides slide by itself; an MP4 needs the browser's Insert > Video.

## How long

It records in real time: title (2 s) + lead-in bar + the bars + 1 s, plus about 12 s to start Chrome and make the MP4.
An 8-bar clip at 70 BPM (34 s of video) takes about 45 s.

## How it works (no file changes)

The tool's own server serves this checkout and changes two files **in memory**: `class-activities.js` gets one
made-up card (`ca-fvclip`, `view: 'card'`, one chord note a bar, frets and MIDI from the library rows) and
`app/snippets.js` one made-up track (`fv-clip`: `bpm`, 4 beats a bar, bar 1 one lead-in bar into the file). It
answers `audio/fv-clip-made-up.wav` with the strums (a WAV: no encoder delay). A file whose shape changed fails the
patch loudly. `git status --porcelain` is the same before and after (the run fails otherwise). Chrome runs through
`tools/chrome-wall.mjs`: no request leaves 127.0.0.1, no Firebase app starts, the dev bypass account only.

## Checks before it says yes (exit 0)

One video and one audio stream; length within 1 s of the plan; the first chord's strum within 80 ms of the plan
(measured: +50 to +65 ms, the browser starting the sound after the title card); a frame from the middle of each
chord block not blank and different from the chord before it; every chord in the view's own timeline with a finger
number on every fretted dot; with `--gif`, the GIF's checks. Exit 1 when a check or the run fails, 2 when the request is refused.

## The two-run rule

At most TWO headless-browser runs at a time on the machine, other sessions' included (`browserSlot()` waits for a
slot). Check first: `pgrep -f 'tools/smoke.mjs|tools/pm-e2e.mjs|fv-clip|fingerview-e2e'`.

## What it will not do

Full barre chords (the E- and A-shape barres); a power chord at a spot of your choosing; a song's chords (use the
song's own Fretboard Animator **Save video**); a strum-hand picture or strum arrows; uploading to Drive (the Day deck builder's `deck.py clips` runs this tool and
`deck.py build` puts the GIF on the slide).
