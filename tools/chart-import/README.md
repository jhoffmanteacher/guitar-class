# chart-import — a web chord page becomes the builder's chart.txt

The cloud cannot open Ultimate Guitar, so a thread does it in two halves: it pastes `ug-extract.js` into its browser
tool on the page (the script reads the page's own data and keeps chords, section heads and repeat marks; **no word of
the lyrics ever leaves the page**), saves what comes back to a file, and runs `node tools/chart-import.mjs ug` on it.
Working folder: `/tmp/chart-import/<slug>/` (never the repo). Never type a web chart by hand; never copy its lyrics.

## The run

1. **Search** (optional): open `https://www.ultimate-guitar.com/search.php?search_type=title&value=<song artist>` and
   paste `tools/chart-import/ug-extract.js` whole into the browser JavaScript tool. It returns up to 8 rows,
   best first (type Chords before Official, then votes): `Chords v2 votes 1783 /tab/<artist>/<song>-chords-<id>`.
2. **Read the top version**: open `https://tabs.ultimate-guitar.com` + that path, paste `ug-extract.js` again. It
   returns piece 0, which starts `P <pieces> <length> <checksum>`. If `<pieces>` is more than 1, call
   `window.__chartImport.piece(1)` (then 2, …) in later calls.
3. **Save** every piece, in order, each on its own lines, to `/tmp/chart-import/<slug>/capture.txt` (exactly as
   returned; blank lines between pieces are fine).
4. **Convert**: `node tools/chart-import.mjs ug /tmp/chart-import/<slug>/capture.txt --out /tmp/chart-import/<slug>`.
   It checks the length and checksum (a missing or cut piece is refused, exit 2), writes `chart.txt`, `IMPORT.md`,
   `import.json`, and runs `validate` on the chart. Exit 1: an unreadable chord name (a `# unreadable chord:` line
   marks its place; fix it by hand from the page) or a validate error.
5. **Verdict** (printed, and in `import.json` `score`): `try-next` means open the next row from step 1 and go again.

## The capture (what the extractor returns)

`H <song> | <artist> | <type> v<n> | votes <n> | key <k> | tuning <t> | capo <n>`, then one line per chart line:
`[Section]` (optional ` {xN}`: repeat the part), `!Em Am | D G` (chords in order, with `N.C.` and bar lines; optional
` {xN}`), `!{xN}` (a repeat mark alone: repeats the chord line before it), `~` (a line of words, as a spacer; runs
fold to one). Repeat spellings read: `x2`, `(x2)`, `2x`, `x 2`, `×2`. Pieces are at most 900 characters counting each
newline as 2 (a tool may show it escaped). The Node side refuses any other line kind, by line number only.

## What `ug` does

- Sections: a name seen twice is numbered (`[Verse]` ×2 → `@Verse 1`, `@Verse 2`); a page's own number is kept; other
  names (`Pre-Chorus`, `Coro`, `Puente`, …) pass through. Chords before the first head go under `@Intro`; a page with
  no heads at all becomes one `@Song`.
- Names: each must pass the site's sheet reader (`CHORD_RE`) or be `N.C.`. Respelled and listed in IMPORT.md:
  `H`→`B` (German), lower-case root, trailing `*` dropped, `min`→`m`, `Emaj`→`E`, `CM7`→`Cmaj7`, `E-`→`Em`,
  `G(add9)`→`Gadd9` (else the bracket is dropped). Anything else is unreadable: never invented.
- Repeats are written out, one chord line per repeat, and listed.
- Capo: a `#` comment and `import.json` `capo`. Names stay the shapes as written; IMPORT.md says what they sound as.
  `--sounding` writes the sounding names (sharps or flats from the page's key moved up by the capo).
- `chart.txt` starts `# From Ultimate Guitar: <type> version <n>, <votes> votes, read <date>. Chords and sections
  only.`, then the song line `# "<song>" - <artist>`.

## Score

`sections`, `chordLines`, `distinct`, `unreadable`, `hasHeads`, `chordsPerLine`, `verdict`. **`try-next`** when the
page has no section heads, or fewer than 3 sections, or more than 8 chord names a chord line on average (one chord a
beat: the riff-level Official view). Proved by the fixtures `ug-noheads` (no heads, 1 section), `ug-riff` (12 a
line) against `ug-plain` (7 sections, 2.8 a line).

## Tests

`node tools/chart-import.mjs selftest`: the fixture captures in `fixtures/` (made-up songs) against their expected
`*.chart.txt` or refusal; the extractor run in Node `vm` against made-up pages (a `UGAPP` page, a `.js-store` page, a
search page, a long page cut into pieces, a page with no data), with the sentinel `ZZLYRICZZ` planted on lyric lines,
inside `[tab]` pairs and beside chords: it must appear in no piece.
