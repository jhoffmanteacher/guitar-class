# activity-build — one command writes a new class activity and moves every pin

`tools/new-activity.mjs` writes a NON-song class activity into `class-activities.js` and moves every pin a new
activity moves (work order "token savers", Part D, 2026-12-17). Claude writes the words in a spec; the code does the
rest. Songs stay with `tools/new-playalong.mjs`; exit checks are out of scope.

```
node tools/new-activity.mjs <spec.json> [--dry-run] [--root <site checkout>] [--date YYYY-MM-DD]
```

- `--dry-run` prints the entry and each pin change and writes nothing.
- `--root` works on another checkout (a scratch copy). Default: this checkout.
- `--id ca-N` is for proofs only: it regenerates a shipped card in a scratch copy that has taken that card out.
- It never writes `sw.js`, `CHANGELOG.md` or a release date. The card lands undated and invisible; it ends by
  printing the next steps (checks, screenshots, the CHANGELOG line, the console step where Jonathan dates it).

## The spec

```json
{
  "kind": "chords",                      // "chords": chord-shape steps (ca-63, ca-91); "ladder": a plain step ladder (ca-70)
  "title": "Open Chords — The Easy F", "title_es": "Acordes abiertos — El F fácil",
  "intro": "One sentence.", "intro_es": "Una oración.",          // optional
  "forUnit": 4,                          // optional: the console's Built column groups it under Unit 4
  "journey": "the-cure", "journeyLayer": 2,                       // optional: the Song Journey button (last step only)
  "note": "Why the card exists, Jonathan's words and date.",      // goes in the comment header, not on screen
  "stepsOverFour": "Jonathan asked for six, 2026-12-20",          // only when there are more than four steps
  "steps": [
    { "label": "Practice — The F chord", "label_es": "Practica — El acorde F",
      "text": "Pick the F chord one string at a time, all ringing", "text_es": "Toca el acorde F cuerda por cuerda, sin zumbido",
      "gotIt": "three times in a row.", "gotIt_es": "tres veces seguidas.",   // optional: joined to text with ", "
      "chordCharts": ["F"],                                       // keys of CHORD_DIAGRAMS (guitar-diagrams.js), 1 to 4
      "chartNote": "One line under the chart.", "chartNote_es": "…",
      "strum": { "caption": "…", "caption_es": "…", "pattern": "D.D.D.D.",
                 "bars": ["C", "C", "F", "F"], "barsPerRow": 4, "bpm": 60, "hideNames": false,
                 "chords": { "A5": { "frets": [["A", 0], ["D", 2]] } } },   // chords: only for a shape not in CHORD_DIAGRAMS
      "tab": { "caption": "…", "caption_es": "…", "hideNames": true, "controlsBelow": true,
               "notes": ["E0", "E3", { "string": "A", "fret": 2, "beats": 2 }] } }
  ]
}
```

(JSON has no comments: the `//` notes above are for this page only.)

What the tool works out: the next free id (max-ever-used + 1 over `class-activities.js` and `tools/checks.mjs`, never
below the RETIRED IDS note), every strum chord's frets and midi from `CHORD_DIAGRAMS` (open position), every tab
note's name and midi, `view: 'focus'`, the comment header with the date, and the file's layout (aligned pairs,
single quotes). A step is ONE line: there is no "You've got it when:" label in an activity (1cs); `gotIt` is the
finish line as a clause, joined to the direction.

## What it refuses (before anything is written)

A string with English and no Spanish (or the other way); "!" or praise words; "Station B/C"; a "You've got it when:"
label; the Song Journey page named before the last step; a chord with no diagram in `guitar-diagrams.js`; more than
four steps without `stepsOverFour`; a direction over 105 characters or with a line break or list; a title digit that
reads as a day number (a number in a title is a series number: "Finger Gym 10" passes after nine Gyms; "Day 7",
"Dm 7" do not). Each refusal is one plain sentence.

## The pins (found by experiment, 2026-12-17)

A throwaway activity of each kind in a scratch copy, then `node tools/checks.mjs --check --skip-links` until clean.
The ✗ lines only the new cards caused, and what `pins.mjs` moves:

| Check | Pin | File | Moves by |
|---|---|---|---|
| 1d | `FOR_UNIT_PIN` (lowest id, highest id, count per unit) | `tools/checks/activities.mjs` | +1 and the highest id, when the spec has `forUnit` |
| 1cs | `ONE_LINE_2A` | `tools/checks.mjs` | 2 × (intro + step texts) |
| 1bg | `REP_COUNT_LINES` | `tools/checks/songs.mjs` | the number of steps with text |
| — | the RETIRED IDS note's "the next new activity is `ca-N`" | `class-activities.js` | the card joins its list, N + 1 |

"shell cache stale" also shows until the full `node tools/checks.mjs` rewrites `sw.js`'s `CACHE_VERSION`: expected,
and not the tool's to write. Each pin gets a dated line at the front of its comment, as the hand edits have written
them.

**Pattern edits, loud on failure.** Every edit is a regular expression that must match exactly once
(`pinEditor()` in `pins.mjs`). No match, two matches, or an edit that changes nothing stops the run with one
sentence naming the file and the pin, before any file is written. So a checkout where other threads have added cards
and pins works, and a file that changed shape fails instead of being skipped. The helper is its own copy, not shared
with `tools/song-build/card-v2.mjs` (the lead's call, 2026-12-17, so `card-v2.mjs`'s output cannot change); folding
the two together is a later change.

If a new check starts pinning something a new activity moves, the throwaway run finds it: add one `ed.edit(...)` to
`movePins()` with its check id.

## Files

- `tools/new-activity.mjs` — the command.
- `site.mjs` — reads the checkout: the activities (vm), `CHORD_DIAGRAMS`, unit names, the next id.
- `validate.mjs` — the refusals.
- `entry.mjs` — the spec as data and as the file's text (the tool checks the text reads back as the same data).
- `pins.mjs` — the pin-edit helper and the pin list.
