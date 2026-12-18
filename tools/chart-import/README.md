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
   The browser tool returns an ARRAY of strings, each cut at 1,000 characters, so fetch every further piece in ONE
   call (piece 0 says how many there are; a piece past the end answers `ERR no piece`):
   ```
   [1, 2, 3, 4].map(k => __chartImport.piece(k))
   ```
   Save the pieces in order the same way to `/tmp/chart-import/<slug>/ss.txt`, then
   `node tools/chart-import.mjs songsterr /tmp/chart-import/<slug>/ss.txt --out /tmp/chart-import/<slug>/ss --vocab
   /tmp/chart-import/<slug>/ug` (`--vocab` takes the Ultimate Guitar folder or any `chart.txt`; leave it out when
   there is no chart). Exit 1: 15% or more of the half bars are unsure (`IMPORT.md` lists each with its runner-up).
6. **Merge:** `node tools/chart-import.mjs merge --ug /tmp/chart-import/<slug>/ug --songsterr
   /tmp/chart-import/<slug>/ss --out /tmp/chart-import/<slug>/merged`. Read the **Missing parts** list at the top of
   `merged/IMPORT.md` (parts the Ultimate Guitar chart leaves out, or plays fewer times); `merged/chart.txt` has them.
   Merge names the tab again from its capture (kept in `ss/import.json`) with the chart's chords only, whether or not
   step 5 had `--vocab`.
7. **Build:** `node tools/song-build.mjs prepare <record.mp3> /tmp/chart-import/<slug>/merged/chart.txt --song "<title>"
   --artist "<artist>" --lang en|es --out /tmp/song-build/<slug> --layout /tmp/chart-import/<slug>/merged/import.json`
   (the tab's bar counts as a prior: "Into the builder" below; or `ug/chart.txt` with no `--layout` when there is no
   Songsterr tab). Tempo and meter in `import.json` are hints: never pass them to prepare; the record decides.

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
- **Songsterr capture v2** (`v 2` at the end of the H line; the reader still takes v1, a bare set a half). Per half
  bar, guitars: `[m]<low><pc><w>…`, the lowest pitch class sounding at the half's first moment (a note held over from
  before counts, so an anticipation an eighth early names the half it rings into), then each pitch class by sounded
  time, heaviest first, with a weight 1-9 (tenths of the half's note-time; under 5% dropped); `m` = single notes only.
  Bass: `<downbeat pc>[<longest-held pc>]`. A note sounding across the half line is split between the halves.
  `B a-b =2` (or `=4`): each bar repeats the bar 2 (4) before it. Tuplets are read as `tuplet: n` on the beat (n
  in the time of the power of 2 below it): not yet seen on a real page.
- **Songsterr chords: best template match, never an exact set.** Strummed parts ring open strings and the
  neighbouring chords' notes, and a bass's lowest note is often a passing note, so each half bar sums the guitars'
  weights (each guitar normalised, so each votes once; a single-note line beside a chord part is a lead and left
  out) and scores every candidate: weight on its tones minus weight off them, minus 0.25 for a missing root and 0.1
  for another missing core tone, minus 0.3 for a 7th or 9th weighing under half the core tones' mean, minus a small
  cost (0 triads, 0.02 power, 0.08 sus and dim, 0.1 sevenths and add9, 0.15 7sus4); plus 0.15 when the bass's
  downbeat note is the root (0.05 more when it is also the longest-held; v1: 0.05 for the lowest note as root, 0.04
  when it is a chord tone) and up to 0.05 for the guitars' low note. Within 0.05 on the same root the simplest wins
  (`Em` over `Em7` unless the 7th carries real weight). Candidates: every root × major, minor, 5, 7, m7, maj7, sus4,
  sus2, dim, add9, madd9, 7sus4 (v1, which has no weights: no 7ths or 9ths); a slash name only in v2, when the bass's
  downbeat and longest note agree on a chord tone that is not the root. **With `--vocab`** (and always in merge):
  only the chart's distinct chords at the sounding pitch (a capo chart's shapes moved up), except that a half where
  a chord outside them scores 0.3 more keeps that name and is listed under "Outside the chart's chords" (a part the
  chart leaves out can use chords it never names). **Unsure:** best score under 0.35, or a chord on another ROOT
  within 0.1: the best name is written, the half listed under "Unsure" with its runner-up (and a `# bar N: unsure X
  or Y` line in `chart.txt`). Exit 1 when 15% or more of the named half bars are unsure. Only a half bar with no
  pitched note on any guitar is `N.C.`. Riff bars (every guitar single notes) take the bass note as a power chord
  (with a vocabulary: the chart's first chord on that root) when the next or previous riff bar has the same bass
  note, else `N.C.` (listed). One chord line per 4 bars: the chord in force, then each change.
- **Seen on the first real tab (v1, 2026-12-17, 94 bars):** with the chart's chords, 68 of the 78 bars that play the
  two-chord pattern came out right; 91 of 188 half bars stayed unsure, because without weights a strum of D E G B
  fits Em and G equally. Re-capture in v2 before trusting a Songsterr name without a chart.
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
`ss-lantern` imitates the real problem (open-string strums, a bass whose lowest note is a passing note, an
anticipation, two guitars); `ss-harbor-v1` keeps the old capture format readable. Break-it: make the extractor's bass
take its lowest note instead of the downbeat note and 7 lantern checks go red.

## Into the builder

The merged chart and its bar counts go to prepare together (2026-12-18):

```
node tools/song-build.mjs prepare <record.mp3> <merged>/chart.txt --song "<title>" --artist "<artist>" --lang en|es \
     --out /tmp/song-build/<slug> --layout <merged>/import.json
```

song-analyze.py reads `layout` as a PRIOR on how long each chart chord lasts (tools/song-build/README.md, prepare step
5): the record still decides, and a part it measures more than 2 bars off the tab keeps its measurement with one
`layout-disagrees` flag. The chart's sections and the layout's parts must match one to one by order and name, so give
both files of ONE merge run: merge writes every tab part as a chart section, a part the Ultimate Guitar chart lacks
included (Island in the Sun's `Fade Out`, bars 91-94, is `@Fade Out` in the merged chart.txt and is placed like any
part). A layout part with no chart section (a hand-edited chart, or the Ultimate Guitar chart.txt given with the merged
import.json) is refused, never guessed. The tab's tempo and meter stay hints: never `--meter`; a tab meter other than
the one the record counts drops the prior with a `layout-disagrees` flag.
