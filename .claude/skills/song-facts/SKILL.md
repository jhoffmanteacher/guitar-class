---
name: song-facts
description: Settled facts about the guitar course's six Core songs and Choice songs (chords, keys, timing, section bar numbers on the backing tracks, rulings not to re-flag). Read before any song audit, before writing or checking chords/tab/timing for a song, or placing a snippet window by section.
---

## Settled song facts — do not re-flag in audits

**Don't verify tempo/BPM claims in song audits** (Jonathan, 2026-07-31) —
check chords, keys, and capo claims only. BPM databases disagree with each
other and the site's tempo numbers are close enough for teaching.

**Chord timing measured against the local backing tracks (2026-09-24)** — the
click-stem method (`metronome − clean` → beat grid → per-beat chroma), not by
ear. This is chord *timing*, not BPM:
- **Let It Be** (71 BPM track) — **two beats per chord, confirmed.** The verse
  runs `C C G G Am Am F F | C C G G F F C C`, so the second line of each
  verse is C–G–F–C, not the four-chord loop again.
- **Luna** (128 BPM track, clicks are eighth notes, ~43 big beats) — **F for
  two bars of 6/8, then Am for two bars, confirmed.** The chord is Am, not A.
- **All Along the Watchtower** (Hendrix track, 115 BPM, slow tier 105) —
  **THE RHYTHM IS THE RECORD'S (measured and confirmed by Jonathan's ear,
  2026-10-26) — supersedes the method book's rhythm below.** The rhythm
  guitar (full mix minus rhythm-down mix, on the `barTimes` beat map, all
  three verses: 26 A-bars, 26 F-bars) plays two different bars, in every
  section of every spot:
  - **Bar 1 (A bar): `A A A A G G G G`** — four eighths of the first chord on
    1 + 2 +, then four eighths of G on 3 + 4 +. **G lands ON beat 3. No rest.**
  - **Bar 2 (F bar): `F F F · · G G G`** — F on 1, +, 2; rest on the "+" after
    2 and on 3; G on the "+" after 3, on 4 and on the "+" after 4.
  - Strums: down on numbers, up on "+". Bar 1 is straight eighths; bar 2 is
    down up down · (miss up) (miss down) · up down up.
  - Data encoding: bar 1 `.5 ×8`; bar 2 `.5 .5 1.5 .5 .5 .5` — the third F is
    HELD through the rest, never `{ rest: true }` (a rest counts as two chord
    changes in `pcSheetMap` and breaks ca-29's `sheetChords: 224`). 4 chord
    changes per lap. The intro could not be measured (the lead guitar is in
    the way), so intro, solos and outro keep the same two bars.
  Power chords are ALL rooted on the low E: A5 = 5/7, G5 = 3/5, F5 = 1/3 —
  the open-A-string A5 is retired for this song. Every Watchtower spot follows
  it: Modules 2, 3, 4, 5 (the real-rhythm card teaches "G on 3 in bar 1, on
  the + after 3 in bar 2" by ear), 6, 7, the Journey page Layers 2–5, Riff
  Runner (14 targets a lap), ca-29, ca-38's caption. **Exceptions, on
  purpose:** **ca-26, the single-note whole-song card, keeps two plucks per
  note (`A A G G F F G G`, Jonathan 2026-10-15)**; **ca-40, the teacher-only
  power-chord card, plays one 2-beat strum per chord (`A5 G5 F5 G5`, each
  `beats: 2`) — it is ca-26's loop in power chords. Don't "fix" either to
  this rhythm.** **ca-58, "Watchtower Strum Pattern" on the Songs page (Jonathan, 2026-11-30), plays his
  teaching strum in BOTH bars: down on 1 and 2, then up-down-up on G5 from the "+" after 3
  (`A5 A5 · · G5 G5 G5 | F5 F5 · · G5 G5 G5`); don't "fix" it either.** The ca-29 verse exception of 2026-10-18 (verses had G5 on
  beat 3, everything else the book rhythm) is retired — one rhythm now.
  **The Neil Young track is BACK as the second recording (2026-10-30)** on
  ca-26, ca-29 and ca-40 (`recordingVersions`, Jimi the default). Measured off
  its 115 BPM file (beat map = `SNIPPET_TRACKS['all-along-the-watchtower-neil']`,
  bar 1 = the first A, 162 bars = 81 laps followed; lap 82 holds the A and the band slows to the end after that; laps 70-74 are a solo where the bass wanders, loop unconfirmed):
  one two-bar loop, **A 2 beats · G 1.5 · F 3 · G 1.5** — changes at beats 1,
  3, 4.5 and 7.5 of the eight (per-eighth bass counts over the 86 laps in the file). The power-chord cards (ca-29, ca-40) show a **down-up
  strum on every eighth, each strum named** (Jonathan, 2026-10-30 — like Jimi's ca-29):
  A5 x4, G5 x3, F5 x6, G5 x3, 16 strums of half a beat. An onset pass over the rhythm guitar
  (full mix minus rhythm-down, 81 laps) found strum attacks above chance on 15 of the 16
  eighths; the "+" after beat 1 of bar 1 showed none (12% of laps, 10% is chance), so a strum
  there is Jonathan's call, not proven by the record. Its full mix (Jonathan's 440 Hz m4a, 2026-10-30) was trimmed to the rhythm-down file; its 90 BPM full mix is the 115 one rubberband-stretched by 90/115 (no Moises export). No song map: eight "Part N" sections (10 laps, the last 11). ca-38 (the PDF sheet) is
  Jimi-only. The older "Am 2 · G 2 · F 3 · G 1" reading is superseded by this.
  **Method book's rhythm (2026-10-15 to 2026-10-26), kept for history:**
  `1 + 2 (rest on 3) + 4` in BOTH bars — `A A A · G G | F F F · G G`, beats
  `.5 .5 1.5 .5 1` per bar. Close for the F bar (it lacks the G on the "+" after 4), wrong for the A bar.
  Older reading, kept for history: **two beats per chord: `A A G G F F G G`** (2026-09-27). The
  play-along is now Jimi Hendrix's recording, moved down to Am in Moises; the
  Neil Young track and its "Am 2 · G 2 · F 3 · G 1" reading are retired.
  Measured off the click stem, loop by loop: bar 1 is A on 1–2, G on 3–4
  everywhere. The bar-2 G is on **beat 4 in the intro** (the first ~18 s)
  and **about beat 3 once the singing starts** — Jonathan heard the same.
  Later in the song it is loose (anywhere from 3 to 4½, some laps with no
  clear G). (Until 2026-10-15 the site taught G on beat 3 and Module 5
  taught an intro/verse difference; the 2026-10-26 measurement settles it:
  G on beat 3 in the A bar, on the "+" after 3 in the F bar.) The track's tempo drifts
  (≈110 in the intro, ≈115 through the verses, ≈120 at the end), so a
  steady grid would slide by up to a second — which is why its
  `SNIPPET_TRACKS` entry carries a beat map (`barTimes`, 2026-09-27)
  rather than one anchor. **With the beat map it IS a snippet and
  practice-card track**: ca-26 (the whole song, 2026-10-01) plays the low-E
  bass loop over it, seven sections on the record's bars. (This line said
  "NOT a SNIPPET_TRACKS candidate" until 2026-10-01 — true of a steady
  grid, stale the day the beat map landed.) One loop everywhere on the
  card, the intro included, so for the first ~18 s the card's G sits a
  beat ahead of the record's — the settled reading above, not a bug. Its
  full mixes ship for the Guitar toggle, on the card and on the Song
  Journey page (1be).
- **Seven Nation Army** (123 BPM track) — the riff is NOT one note per beat:
  bar 1 is E (long) · E (short), then **G · E · D as a quarter-note triplet
  across beats 3 and 4** (2/3 of a beat each — measured off the full mix on
  the beat map, 2026-10-13; this replaces the old "G and E dotted eighths,
  D a pickup on the 'and' of 4", which lit D a quarter-beat late on every
  practice card); bar 2 is **C for two beats, B for two beats** — what ca-10
  teaches. The
  Journey page's Layer 4 singalong loop (`Em Em G Em | D C C –`) is a
  teaching loop that does not line up with the record; the page says so.

- **All Along the Watchtower** — `Am–G–F–G` loop (power chords `A5–G5–F5–G5`).
  **Timing (the record's, 2026-10-26): bar 1 A A A A G G G G, bar 2
  F F F · · G G G — G on beat 3 in bar 1, on the "+" after 3 in bar 2; power
  chords all rooted on the low E.** Before that, the method book's `1 + 2
  (rest) + 4` in both bars (2026-10-15), and before that:
  two beats per chord, `A A G G F F G G` — see "Chord timing
  measured" above (2026-09-27, replaces the 2026-09-24 "F 3 · G 1" reading
  and the 2026-08-06 verse/chorus one). The map's "Am–G–F" is shorthand.
  **The `jimi-hendrix-…` audio slug is CORRECT** — the play-along is
  Hendrix's recording transposed to Am, which the Journey page's history
  paragraph states outright. The slug names the source recording, not the
  song's credited writer (Dylan). Don't "fix" it.
- **Sweet Child O' Mine** — verse `D–C–G`, **two bars each**, ~123–125 BPM. (Corrected
  2026-09-12 — content across module-2/3/4/7 and the Journey page is
  consistently "two bars each"; the old "full bar each" here was the outlier.)
  **The ending (bars 174-183 of the backing track):** `Em | G | A | G A`
  (two beats each, "where do we go") `| E` to the end — E starts on bar
  178, not 177 (Jonathan's chord chart, confirmed by a per-beat bass
  reading of both mixes, 2026-10-15). ca-28 and ca-33 carry it.
  Power Chord Switch has one activity per distinct switch in ca-33 (10 of them,
  2026-11-03; the 2026-11-02 whole-song walk was too hard), checked against the
  card by checks.mjs (1ck). Sweet Child's activities play A5 at low-E fret 5 next
  to G5 and open (A5o) next to C5, B5 and E5 (Jonathan's call), while ca-33 plays
  it open throughout. Don't "fix" the activities to match ca-33.
- **Let It Be** — verse `C–G–Am–F`, **two beats per chord**, ~71–76 BPM.
- **"the cure"** — **FOUR felt beats per chord, one full bar** (track reads
  144 BPM but feels ~72). This line said "two felt beats per chord" until
  2026-09-18; every tab on the Journey page, every class activity and the
  snippet arithmetic all say four, and the snippet loops were confirmed
  against the record by ear, so this was the outlier. At two beats a chord
  would be 1.67 s and every snippet window would be half the length it is.
  Tell students "big slow beats, about 72."
  Power Chord Switch has one activity per distinct switch in ca-30 (6 of them,
  2026-11-03), checked against the card by checks.mjs (1ck); "the cure" uses
  only the game's normal shapes there.
  **The verse and the chorus are EIGHT bars each** (Jonathan, 2026-09-18) —
  verse `Am · C · Am · C`, then `F · C · F · C`; chorus `Dm · F · C · G`,
  played twice. **The chorus IS the four-chord loop played through
  twice** — corrected 2026-09-22 from Jonathan's two Moises chord charts
  (key Bb minor as recorded; the site's no-capo arrangement stays), which
  read Dm F C G straight through, twice. The 2026-09-18 reading here —
  `Dm · F · Dm · F`, then `C · G/B · C · G/B`, each pair playing twice
  before the next — was wrong. The last chord is a plain G; G/B survives
  only as a Module 4 Level up (the record's bass walks B under that
  chord), never the main line. Layers 3, 5 (Open Chords — Layer 4 since
  2026-10-12) and 6 of the Journey page showed the four-bar shorthand
  until 2026-09-18, while Layer 2 and
  ca-13 / ca-18 / ca-19 had it right — a student following the backing-track
  loop would have heard the disagreement. **Modules 3, 5 and 8 still carried
  the four-bar verse in playable data until 2026-09-18** (module-3's
  power-chord tab, module-5's `playSeq`, module-8's fingerstyle tab, plus
  three prose lines) and were rewritten to eight; Jonathan's call was to
  match the record rather than relabel the loop.
  **SECTION ORDER ON THE BACKING TRACK, measured off the mp3 2026-09-18:**
  intro bars **1-4**, verse bars **5-12**, the verse **AGAIN** bars
  **13-20**, chorus bars **21-28**. The verse plays twice before the first
  chorus — so a snippet window meaning "the chorus" starts at bar 21, and
  bar 13 is the second verse, not the chorus. (ca-18 step 4 sat at 13 for a
  day: the band played `Am-C-F-C` under a student reading `D-F-C-G`.) The
  Journey page's own song map reads "Verse → Chorus → …" and omits that
  repeat; it is a section list, not a bar grid. Anything placing a window by
  section has to be measured, not inferred — checks.mjs 1ak deliberately
  does not guess at `fromBar` (see its comment).
  **The rest of the record, bars 29-88** (2026-09-30, for ca-24 —
  Jonathan's chord chart placed on the click grid with bass/chroma
  readings of the mp3): the chorus is **12** bars, `Dm F C G` three laps
  (21-32; the third lap is the "It'll never be the cure" tag); verse 3,
  33-40; refrain `F | C G | F | C G`, 41-44 (C and G share a bar);
  chorus 2, 45-56; refrain 2, 57-60; bridge `F | C G | F | C G | Dm F C G`,
  61-68; chorus 3, 69-80; outro `Dm F C G` x2, quieter, 81-88. The file
  ends early in bar 89, so bar 88 is the last whole bar. The chart writes
  G/B throughout; the site plays plain G. The Journey page and ca-18 teach
  the chorus as eight bars, twice through the loop, on purpose (Jonathan,
  2026-10-06); the page's third play-along note tells students the record
  plays it three times. Don't rewrite the page's "twice — eight bars" lines
  to twelve.
  No capo, by design. **Module 12's fingerpicking-as-native-style framing stays**
  (Jonathan's call, 2026-07-31): the record's guitar is rapidly strummed, but
  the fingerstyle arrangement and its ◐-comes-off lesson are a deliberate
  teaching arrangement — don't flag it against the record. Same for the single
  Am–C–Dm–F+G/B loop (a composite of the record's verse and chorus).
- **Luna** — F–Am vamp; Dm is a passing chord, no C; 6/8 felt in 2; no capo
  (simplified F `xx3211` until Module 7); solos use D minor pentatonic Pattern 1
  at fret 10; ◐ in Module 3. Its Module 5 `backingUrl` stays the generic YouTube
  Dm jam loop by design — the local mp3 is the Journey-page track.
- **Core songs are exactly six**: Seven Nation Army, Watchtower, Sweet Child,
  Luna, Let It Be, "the cure". The six `tabs/` Journey pages cover them
  completely — don't flag others as missing. Oye Mi Amor and "Está Dañada"
  (Iván Cornejo) are Choice songs.
- **"Tu Boda" was removed site-wide 2026-08-07** — its lyrics describe violence
  against the bride at her wedding and drew femicide-advocacy criticism in
  Mexico. Don't reintroduce it. **"Está Dañada" (Iván Cornejo) took its slot**
  in Modules 6, 7, 8, 12 and now anchors m12w3-s2's requinto challenge (E major
  / C#m, no capo; the intro is a fingerpicked single-note line that slides on
  the thin strings).
- **A Choice song may anchor a graded skill** — `core: false` is not a bar.
  m12w3-s2 ("Está Dañada") and m12w1-s6 ("House of the Rising Sun") both do.
  "Core" means *threaded through the course with a `tabs/` Journey page*, not
  *the only songs a skill may name*. Don't flag it as a defect.
- **Step `skills: [n]` resolves to the id SUFFIX, not the array position**
  (`stepSkillIds` in `app/audio-ui.js`), and skill progress is keyed by `skill.id`. So
  removing a skill and leaving a numbering gap is SAFE; renumbering the
  survivors would silently reassign students' stored check-offs. Removing a
  *section* is the destructive one — `${setId}-${station}-sec${gi}-${i}` is
  positional, so every later section in that station shifts.
- **Solo work uses YouTube jam tracks, not the course mp3s** — the mp3s are
  rhythm-stripped so the student plays the rhythm part. Local mp3s stay the
  play-along tracks on Journey pages.
- **Module 8's "6/8 = six beats to a bar" is correct as taught** (Jonathan's
  call, 2026-07-31). It coexists with Module 12's "six eighth notes grouped
  into two big beats" and Luna's "felt in 2" — count-in-six and feel-in-two are
  the same meter at different zoom levels, not a contradiction. Don't flag.
- **Module 4's assessment intentionally skips E/B7** (Jonathan's call,
  2026-07-31). Group 3 is covered by the mr4-s5 review check; the assessment
  piece stays on Let It Be / Luna / "the cure". Don't flag.
