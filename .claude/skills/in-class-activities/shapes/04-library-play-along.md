## 4. Library play-along (Songs page)

**For:** a song a student asked for, on the Songs page's "More Play Along songs" for the whole class from the push,
with no board slot or date. Never a Core song (**1bq**). Six of the seven are `library: true`; `ca-41` is
`library: false`, the same card starting as a class activity (the file's LIBRARY note).

**Skeleton** (from `ca-51`; **typed by `tools/new-playalong.mjs`, not by hand** — skill `build-song`):
```js
{
  id: 'ca-55', view: 'card',
  library: true,                       // false: starts on the board's Built list instead
  added: '2026-11-26',                 // the Songs page's "Date added" (1fa)
  optional: true,
                                       // no chordStart: every card opens on Full chords (the class setting; Jonathan 2026-12-17)
  chordVersions: { power: { 'C#m': { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'C#5', midi: [61, 56, 49] }, … } },  // per song
  title: '"Perdón Mamá" - Chuy Montana — Play Along', title_es: '"Perdón Mamá" - Chuy Montana — Toca con la canción',
  intro: '…', intro_es: '…', intro_power: '…', intro_power_es: '…',
  card: {
    track: 'perdon-mama', chordGrid: true, slowest: true,    // per song: track
    caption: 'The song in order', caption_es: '…',
    sections: [ { label: 'Intro', …, fromBar: 1, bars: 16, notes: [ … ] }, … ],   // per song, from the measured record
    checks: [ …, { levelUp: true, text: 'Slide the speed to Normal and play the whole song with the band.', text_es } ]
  },
  steps: [],
}
```

**Direction lines:**
- `ca-51`: "Play Perdón Mamá with the band: C#m, B, F#m and A in the same eight-bar loop all the way through." / "Toca
  Perdón Mamá con la banda: C#m, B, F#m y A en la misma vuelta de ocho compases de principio a fin." (and its
  `intro_power`: "… C#5, B5, F#5 and A5 …")
- `ca-42`: "Play Vuelve a la Vida with the band using five power chords: Bb5, G5, Eb5, C5 and F5." / "Toca Vuelve a la
  Vida con la banda con cinco acordes de potencia: Bb5, G5, Eb5, C5 y F5."
- `ca-37`: "Play Arsenal Efectivo with the band using B5, E5, A5 and Bb5, all between frets 5 and 9." / "Toca Arsenal
  Efectivo con la banda con B5, E5, A5 y Bb5, todos entre los trastes 5 y 9."

No `card.directions` on a library card (2026-11-27: the finish-line line went on the 20 class cards only; a library
card keeps the generic line). `ca-41` (`library: false`, a class card) has one: "Play with the band from the intro to
the last chord without stopping, changing right when the band does." If a library card moves to Class activities for
good, give it one the same way (`guide/directions.md`).

Pattern: "Play <song> with the band: <the chords>". A `chordVersions` card has an `intro_power` twin naming the
power chords (CHORD VERSIONS in docs/class-activities-schema.md). No tap dots.

**Build it with skill `build-song`** (2026-12-17): `tools/song-build.mjs` measures and proposes, the
`song-first-pass` agent answers the judgment calls, and only real decisions reach Jonathan (a chord with no shape,
3/4 vs 6/8, a distorted record over 10 cents, a tempo change, an audit that cannot tell). The level is a flag, not a
question; never invent a chord.

**Traps:** every new song is PRIVATE: its `SONG_FILES` entries land on main and the file is uploaded before the card;
ONE file (no slow file) with a beat map; a Lyrics/Chords view from a PRIVATE sheet pdf (the words never go in the
repo or `audio/`); level to the cure. A BUILT song (`--built`, skill `new-playalong`) needs no card here at all. A
library card is "NOT a class activity" (the file's LIBRARY note): it never appears on the board.

**Tools:** `node tools/song-build.mjs prepare|apply|upload` (`tools/song-build/README.md`); apply runs
`loudness.py`'s levelling, `beat-audit.py`, the full checks and `playalong-loop.mjs --shots`.
