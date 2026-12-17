# chart-import — a web chord page becomes the builder's chart.txt

The cloud cannot open Ultimate Guitar or Songsterr; the thread's browser tool can. So: paste an extractor file into
the browser tool on the page (it keeps chords, sections, repeat marks and bar counts, and **drops every word of the
lyrics inside the page**), save what comes back, run `node tools/chart-import.mjs` on it. Never type a web chart by
hand; never copy its lyrics. Working folder: `/tmp/chart-import/<slug>/` (the tool refuses a folder in the repo).

## The run

1. **Find the chart.** Open `https://www.ultimate-guitar.com/search.php?search_type=title&value=<song artist>`, then
   call the browser JavaScript tool with the whole text of `tools/chart-import/ug-extract.js`. It returns up to 8
   rows, best first (Chords before Official, then votes): `Chords v2 votes 1783 /tab/<artist>/<song>-chords-<id>`.
2. **Read it.** Open `https://tabs.ultimate-guitar.com` + the top row's path; call the tool again with the whole of
   `ug-extract.js`. It returns piece 0: first line `P <pieces> <length> <checksum>`. For each further piece, one call:
   ```
   window.__chartImport.piece(1)
   ```
   (then `piece(2)`, …). An answer starting `ERR` says what is wrong; nothing is guessed.
3. **Save** the pieces in order, each on its own lines, exactly as returned, to `/tmp/chart-import/<slug>/ug.txt`.
4. **Convert:** `node tools/chart-import.mjs ug /tmp/chart-import/<slug>/ug.txt --out /tmp/chart-import/<slug>/ug`.
   Exit 0 done; 1 written but fix by hand (`IMPORT.md` lists an unreadable chord, marked `# unreadable chord:` in
   `chart.txt`; read the right name off the page); 2 refused (a piece missing or out of order: save it again).
   **`verdict: try-next`** → go back to step 2 with the next row, and convert that one.
5. **Songsterr (the parts and their bar counts).** Open the song on `www.songsterr.com` (address ending `-s<id>`, or
   any Songsterr page after setting the id), then call the tool with the whole of
   `tools/chart-import/songsterr-extract.js`; on a page whose address has no id, call first:
   ```
   window.__chartImportSongId = 10124
   ```
   Save its pieces the same way to `/tmp/chart-import/<slug>/ss.txt`, then
   `node tools/chart-import.mjs songsterr /tmp/chart-import/<slug>/ss.txt --out /tmp/chart-import/<slug>/ss`.
   Exit 1: some notes name no chord (`IMPORT.md` lists the bars; the chart holds the chord before): check them.
6. **Merge:** `node tools/chart-import.mjs merge --ug /tmp/chart-import/<slug>/ug --songsterr
   /tmp/chart-import/<slug>/ss --out /tmp/chart-import/<slug>/merged`. Read the **Missing parts** list at the top of
   `merged/IMPORT.md` (parts the Ultimate Guitar chart leaves out, or plays fewer times); `merged/chart.txt` has them.
7. **Build:** `node tools/song-build.mjs prepare <record.mp3> /tmp/chart-import/<slug>/merged/chart.txt --song "<title>"
   --artist "<artist>" --lang en|es --out /tmp/song-build/<slug>` (or `ug/chart.txt` when there is no Songsterr tab).
   Tempo and meter in `import.json` are hints: never pass them to prepare; the record decides.

Every `chart.txt` passes `node tools/song-chart.mjs validate` (the tool runs it). Each folder also has `IMPORT.md` (one
short report) and `import.json` (facts: score, capo, layout). Title and artist: the chart's `# "<song>" - <artist>`.

## What the tools decide

- **Sections:** a name seen twice is numbered (`Verse 1`, `Verse 2`); the page's own numbers stay; `Coro`, `Puente`
  pass through. Chords before the first head: `@Intro`. No heads at all: one `@Song`.
- **Names:** must pass the site's sheet reader or be `N.C.`. Respelled (listed): `H`→`B`, `Hm`→`Bm`, lower-case root,
  trailing `*`, `Emin`→`Em`, `Emaj`→`E`, `CM7`→`Cmaj7`, `E-`→`Em`, `G(add9)`→`Gadd9`. Never invented.
- **Repeats** (`x2`, `(x2)`, `2x`, `x 2`, `×2`) are written out: a line's mark repeats the line, a head's the part, a
  mark alone the line before it. **Capo:** names stay the page's shapes (IMPORT.md says what they sound as);
  `--sounding` writes sounding names.
- **Score:** `try-next` when the page has no section heads, fewer than 3 sections, or over 8 chord names a chord line
  on average (the riff-level Official view). Fixtures: `ug-noheads`, `ug-riff` against `ug-plain` (7 sections, 2.8).
- **Songsterr chords:** each half bar's pitch classes (lowest first) name major, minor, power, 7, m7, maj7, sus4,
  sus2, dim, add9, madd9, 7sus4, or a slash chord when the bass track plays the lowest note. Single-note (riff) bars
  take the bass note as a power chord when the next or previous riff bar has the same bass note, else `N.C.` (listed).
  A rest bar on every guitar track is `N.C.`. One chord line per 4 bars: the chord in force, then each change.
- **Assumptions to check on a real page:** a note's pitch is `tuning[note.string] + fret` (the code never assumes
  which end `string` 0 is; on 2026-12-17 it was the HIGH string, `tuning[0] = 64`); with a capo on the track the frets
  are read as relative to the capo (pitch + capo). The capo was not seen on a real page: no capo field gives
  `# capo not read`. Bars are counted from 1.
- **Merge:** tab parts match chart sections by name (k-th Verse to k-th Verse), then by their chord roots' repeating
  unit, in order (so `Refrain` finds `Interlude`). The chart's name wins when the roots agree (`Em7` over `Em`); else
  the tab's, listed (`bar 24: tab plays D, chart says A`). Missing: a tab part with no section, or whose section has
  fewer chord changes.

Tests: `node tools/chart-import.mjs selftest` (made-up songs in `fixtures/`; both extractors run in Node `vm` against
made-up pages and fetch answers; a planted `ZZLYRICZZ` must reach no piece; a throwing `newLyrics` must never be read).

## Next (out of scope: it edits the builder)

Give `merged/import.json`'s `layout` to prepare as a starting layout, which would end most `chart-lacks-bars` rounds:
- `tools/song-build.mjs` prepare: a `--layout <import.json>` option passed through to the analyze call
  (`run('analyze', PY, [... 'tools/song-analyze.py' ...])`) and recorded in `prep.json`.
- `tools/song-analyze.py` main(): read the layout, map each chart chord group to its bar span, and set the
  `mins` it passes to `viterbi()` (now `mins = [min_beats(g) for g in groups]`) from those bar counts (a little under,
  for a pickup), and an `entry` cost for a group that starts far from its layout bar; the layout's part starts also
  answer the `chart-lacks-bars` test before it is raised.
- Proof: a `tools/song-build/closed-loop/cases/` case like `intro-missing.json` whose chart lacks a part, run with a
  layout that has it: section starts within a bar and no `chart-lacks-bars` question; every other case unchanged.
