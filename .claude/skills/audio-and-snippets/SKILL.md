---
name: audio-and-snippets
description: Rules for the guitar site's audio: backing-track snippets (SNIPPET_TRACKS, anchors, barTimes beat maps, buildSnippet, Guitar/Metronome toggles, Slowest), practice-card audio, Song Journey page clicks (data-click-bars), stopCardAudio vs stopAllDemoAudio, recorded guitar notes (playNote), and audio/ file naming and exports. Read BEFORE touching any of these, adding a song or track, or wiring a snippet.
---

### ⚠️ A backing-track snippet is bars, never seconds
A step that drills four or eight bars can loop THOSE bars of the real
backing track: `snippet: { track:'the-cure', fromBar:5, bars:8, label,
label_es }` on the step, beside its `tab`. It is content, not code: a window
of the same mp3s the Journey page uses (sw.js serves byte-Range requests for
`audio/`), so no new files and no export.

Count the window in **bars of the song, from bar 1, at the FELT pulse the
course teaches** ("the cure" reads 144 BPM, the room counts 72, one chord per
bar). Bar maps and measured section starts are in skill `song-facts` (the cure:
chorus from bar 21; bar 13 is the second verse). Place any other window by
measuring the mp3, never by a Journey page's song map (a section list, not a bar
grid). Make the window agree with the step's own
tab: an eight-bar tab wants an eight-bar window, or the loop comes round
mid-phrase and the student concludes they're the one who's wrong.

`SNIPPET_TRACKS` in `app/snippets.js` holds the mp3 paths, the tempo arithmetic and
**one measured number per song: `anchor`, the track's first downbeat**.
Everything else is derived. The slow tier is the same master time-stretched,
so its grid is the fast file's scaled by `trackBpm/trackBpmSlow`. **Never
measure a second anchor.**

**One exception, "the cure" only: `fileOffset`** (Jonathan's choice,
2026-11-16; it reverses "never a second anchor" for this track). Its four files
are not on one timeline (cross-correlating the files against each other: the
fast rhythm-down plays 25.06 ms after the fast full mix, exactly one mp3 encoder
start delay; the slow full mix 26.4 ms before the fast full mix scaled; the slow
rhythm-down 50 ms after the slow full mix). So the entry carries
`fileOffset: { src, srcSlow, srcFullSlow }` (seconds of that file, added to its
bar lines after the scaling; absent = 0; `anchor` is now the fast FULL mix's
first downbeat; 0.570 since 2026-11-17, Jonathan by ear, + 5 ms). `snipFileOffset()` reads it,
`snippetWindow(tr, spec, slow, guitar)` is per FILE (every call of it, and of
the practice card's wrapper `pcWindow(L, slow, guitar)`, passes the Guitar
state; 1ak counts their arguments and fails a call without it), the Guitar twin is kept
`st.twinDelta` ahead so a swap keeps the musical place, and the Journey page
copies the numbers as `data-click-offsets` (1bk compares them). 1ak allows
only the four path keys, each under 0.1 s, and pins the cure's numbers.
These offsets only line the files up with each other; whether the whole map
sits early or late is Jonathan's ear (`&mapshift=`, below). Another track gets
one only from cross-correlating its own files, never from a second downbeat
measurement.

**A BUILT song has ONE file and no slow tier** (Jonathan, 2026-11-14: "the
browser slows the one file"; `app/builtsongs.js` merges it into
`SNIPPET_TRACKS` after sign-in, with no `srcSlow`). Its card's four stops are
that file at 0.65 / 0.85 / 0.9 / 1, pitch held, opening on 0.85 (ONE-FILE
SPEEDS, `pcOneFile` / `PC_ONE_FILE_RATES` in `app/cards.js`; `data-slow` stays
empty at every stop, so the bars never move); Build up speed works on those
rates. Pinned by checks.mjs 1em. A clean slow file for one built song is a
code push on Jonathan's request (work order, LATER); its track then has
`srcSlow` and today's two-file stops.

**Live-band tracks carry a beat map — `barTimes`.** The straight grid only
holds for a track made to a click ("the cure", Luna); Sweet Child, the Hendrix
Watchtower and Seven Nation Army drift up to half a beat by mid-song.
- Let It Be has no `SNIPPET_TRACKS` entry (no slow tier, full mix or beat
  map), so it cannot carry a snippet or a practice card. Jonathan, 2026-10-01:
  leave it, he may not use the song.
- The band entries list every bar's downbeat (fast file, seconds) in
  `barTimes`, with `barTimes[0]` = `anchor`. `snippetWindow()` reads windows
  off the list; the slow tier is the fast times scaled by the tempo ratio.
- Measure with
  `python3 tools/beat-map.py <rhythm-down.mp3> <rhythm-down-metronome.mp3> <bpm> <downbeat-click>`
  (needs ffmpeg, numpy, scipy). Moises clicks every beat alike, so WHICH click
  is beat 1 is a musical call: pick it from the song's chord changes, never
  assume the first click.
- 1ak checks the list against `anchor`, the nominal bar and `durationSec`,
  and refuses a window past the last measured bar.
- The same tool prints a steady track's `anchor`. Paste it in and flip
  `anchorVerified`; checks.mjs 1ak warns on every push until it's true.
- **The metronome file it reads is a measuring input, not a site file**: one
  Moises export of the fast rhythm-down mix with the click on, kept in Drive
  or a scratch folder, never committed. checks.mjs 1bk fails any metronome mix
  in `audio/` but Let It Be's.
- `?snipcal=1` on the URL gives a snippet card a live timecode for checking a
  number by ear.
- `?snipcal=1&mapshift=<ms>` (2026-11-16) moves the WHOLE beat map of whatever
  track plays, every file together, as if `anchor` (and every `barTimes`
  entry) were that many ms later (negative: earlier); the slow files move by it
  scaled, exactly as an anchor change would. Absent = no shift; limited to
  ±500. The number Jonathan settles on by ear is what gets added to `anchor`
  (and `barTimes`, and the Journey page's copy). Beside `&lat=` and `&lead=`.
  Practice cards, step snippets and Call the chord read it; the Song Journey
  pages do not (they do not load the app script).

**The param is matched anywhere in `location.href`** by a delimiter-anchored
regex, not parsed out of `location.search` (it may sit in the fragment or
after a second `?`), and captured once at load. **The panel is NOT
localhost-gated**, unlike the dev bypass and `__forceGate`: it only shows a
number, and the anchor has to be measurable on the deployed site.

**The bar dots run ~80 ms behind `audio.currentTime`** (`SNIP_OUTPUT_LATENCY`,
a constant: currentTime is the decoder's position, not the speakers');
`?snipcal=1&lat=<ms>` overrides it live. It shifts the DOTS only; the loop's
seek stays on the true decoder position, or every lap would clip its last
buffered milliseconds.

**The rule for every highlight: ON the heard beat, not ahead of it**
(Jonathan, 2026-11-17: "exactly on the beat and not ahead of it for everything
... it's confusing otherwise"; the same on every card, song and speed. On
2026-11-13 he had asked for "only very slightly before the actual beat", and
picked 60 ms on 2026-11-16: both are reversed).
- **Practice / Play Along cards** follow it exactly since 2026-11-16: one
  constant, `PC_LEAD` (THE LEAD in `app/cards.js`; 0 = ON the heard beat since 2026-11-17 ("exactly on the beat and not ahead of it for everything"), after one day at 60 ms, Jonathan's choice of
  2026-11-16; the step snippets' bar dots stay on the heard beat, his choice too), is how long before the heard beat (the decoder's
  position plus `snipLatency()`) a tab note, a chord-grid beat, a new tab row,
  and a lyric sheet's dot and "This bar" cell light. `?snipcal=1&lead=<ms>`
  overrides it live. It replaced `PC_TAB_LEAD` 0, `PC_ROW_LEAD` 0.15 and
  `PC_SHEET_LEAD` 0.175 (about 80, 230 and 255 ms before the heard beat,
  measured). The sheet dot stays filled at least the lead plus 0.1 s, so it is
  filled when the beat sounds. `node tools/playalong-loop.mjs --leads <file>`
  measures it.
- **The step snippets' bar dots** light ON the heard beat (0 ms by the
  latency estimate) and were judged "slightly early, but in an accurate way"
  (Jonathan, 2026-09-18), so the real latency on his machine may be longer
  than 80 ms. Whether they move to `PC_LEAD` too is still his question;
  until then don't "fix" them. Watch whether the lead is CONSTANT across the
  four dots: a growing one is a wrong `win.bar` for that song, not latency.
- The Song Journey pages have no cursor (static tabs); only their click is
  timed, and it lands on the heard beat.

One builder, `buildSnippet()`, is called by `caStepHtml()` (`app/activities.js`) and
`renderTeacherActivityDetail()` (`teacher-activities-2.js`), the same shape as `buildTab()`:
that is how a step field satisfies the two-renderers rule without two copies.
1ak pins both calls **inside the function body and with comments stripped**
(a comment naming the function must not count).

Only one thing plays at a time: starting the band calls `stopAllDemoAudio()`,
and `playSequence()` calls `snipStop()`.

**Two silencers, and picking the wrong one takes the student's metronome
with it.**
- `stopCardAudio()` stops what the SITE is playing at a card's request: tab
  player, backing-track loop, chord strums, ear drill, Finger View's song (one guarded line in `stopCardAudio()`:
  `if(typeof fvStop === 'function') fvStop();`). Finger View has no sound code of its own: the song's own Audio
  element (`snippetSrc` at the card's speed stop) and `playNote()` for a stepped note.
- `stopAllDemoAudio()` is that plus `stopMetro()`. The FAB metronome is a
  tool the student started themselves, with its own Start/Stop, that no card
  owns.

The full sweep is only for the two cases that earn it:
- **the mic is about to open** (every `coach-*.js` site; fab-tools.js when the
  tuner opens);
- **the site is about to play something that has to be heard clean** (a tab
  sequence, a snippet, an exit-check stimulus).

A plain "mark this done" is neither, and **nor is leaving a screen**:
`caMarkStepDone()`, `caToggleComplete()` and `caClosePanel()` use
`stopCardAudio()`, and the lesson-step path (`onCompleteChange()`) never
takes the metronome either. `fab-tools.js` draws the same
line for dismissing a popup, so nothing in the `app/*.js` parts should be stricter. The
full sweep has exactly six callers in the `app/*.js` parts (`snipToggle()`, `erPlay()`,
`ncStart()`, `pcStart()`, `ecPick()`, `chcStart()`, all "about to play"), plus the mic-opening ones in `coach-*.js` and `fab-tools.js`.
New "silence it" call site → default to `stopCardAudio()`.

**Which tempo a card OPENS on is per track — `defaultSlow` in
`SNIPPET_TRACKS`.**
- `"the cure"` sets it (Jonathan, 2026-09-19): 29 of its steps say play at 60
  BPM, and its slow tier IS 60 (feltBpm 72 scaled by 120/144).
- Seven Nation Army deliberately does NOT set it: its slow tier (100) matches
  no "play at N" line (taught 123).
- `buildSnippet()` writes `data-slow` (what the engine reads) AND the
  turtle's `aria-pressed`/`.on` (what the student sees) from the one value.
  Write only one and the button lies about what is playing.
- Nothing persists the tier: this is the state on every render, preview
  included.
- checks.mjs 1ak requires a boolean and refuses `true` on a track with no
  `srcSlow`.

**The Guitar toggle** (Jonathan: students should hear the part and check
themselves). A track may declare `srcFull`/`srcFullSlow` beside its
rhythm-down paths; the card then grows a third toggle, **on by default**: the
record plays the part; turn it off and carry it yourself.
- **Its label names who is playing, and flips with the button**: "Record plays
  it" / "You play it", not "Guitar". The off state is the rhythm-down mix,
  which turns the part DOWN rather than removing it, so "Guitar" would promise
  a mute it cannot deliver (on "the cure" the press sounds like nothing
  happened). `snipGuitarLabel()` is the one relabeller.
- Optional per track, both tiers or neither: a song with no full mix is a card
  with one fewer button, never a broken one. checks.mjs 1ak fails a
  half-declared pair, and a declared path whose file isn't there.

**The Guitar toggle never reloads a file while the twin is ready** (Jonathan,
2026-10-26: "a delay when I toggle the guitar"): a reload of the other ~14 MB
mix goes quiet until it buffers.
- THE TWIN (`twinPark` / `twinFollow` / `twinReady` / `twinSwap`, beside
  `snippetSrc()` in `app/snippets.js`) keeps a second, muted element on the OTHER mix
  of the tier now playing, in step with the audible one. The toggle swaps
  which is muted.
- Both engines use it: `snipState` (snippet cards) and `pcState` (practice /
  Play Along cards; `pcRetrack` tries the swap before the reload).
- The twin loads only once the main element is `playing`, and **up front
  only for the teacher** (`twinWanted()`; Jonathan 2026-10-26: both mixes on
  every first play is too much for one classroom Wi-Fi). A student's first
  Guitar press takes the reload path (a short gap) and marks the card
  `data-twin`; later presses are instant.
- A failed swapped-in twin stops the card (`twinPark`'s `onLost`).
- It follows by playback RATE (a seek on an mp3 lands late), and is never
  trusted until `twinReady()` (right file, playing, buffered, within 60 ms);
  otherwise the reload path runs. A speed switch (Slow/Slower) still reloads;
  the twin is re-parked on the new tier.
- **Whoever owns the state must stop the twin on every exit** (`twinStop`;
  `snipStop` and `pcStop` do).
- The Song Journey player (`ensurePlayer` in `tabs/journey.js`) still
  reloads; it does not load the app script (`app/*.js`), so it needs its own port.

**Metronome and Guitar are independent on every track, because the
Metronome is not a file.**
- All four metronome fields are gone from `SNIPPET_TRACKS`
  (`srcFullMetronome`/`srcFullSlowMetronome` among them); 1ak fails one that
  comes back.
- `snipScheduleClick()` clicks the counted beats of the snippet's own window,
  as a practice card's `pcScheduleClick()` does, so it follows the beat map on
  a live-band track.
- `snippetSrc(track, slow, guitar)` has no `metro` argument. checks.mjs 1bk
  fails a caller still passing four, which would shift `guitar` out and play
  the rhythm-down mix with the Guitar button lit.

**Every Song Journey page but Let It Be makes its own click.**
`ensurePlayer()` in `tabs/journey.js` schedules the click on an AudioContext.
Two ways to declare it on `#playalong-frame`:

- **A steady track** ("the cure"): `data-click-anchor="0.570"` (the snippet
  `anchor`) with the COUNTED tempos in `data-bpm="72" data-bpm-slow="60"`,
  and (the cure only) `data-click-offsets` = its `fileOffset` in the order
  data-audio, data-audio-slow, data-audio-full, data-audio-slow-full; a
  Slow or Guitar switch there keeps the musical place.
- **A band that drifts, or a track with an intro at another tempo**:
  `data-click-bars` — every bar's downbeat on the fast file, the same numbers
  as `SNIPPET_TRACKS[<slug>].barTimes` — plus `data-click-beats` (clicks per
  bar, every click the same since 2026-11-25). The slow tier is the list scaled by
  `data-bpm / data-bpm-slow`. Nothing clicks before the first listed downbeat
  or after the last. Luna is a steady track that uses this form anyway: four
  intro bars at 120 BPM, then the vamp from `anchor`, six clicks a bar.

The page lists are hand-kept copies (those pages do not load the app script, `app/*.js`).
checks.mjs **1bk** compares them to `SNIPPET_TRACKS` number for number, pins
the count of pages making their own click, refuses a page that does both,
and fails any metronome mix in `audio/` except the one on
`METRONOME_MIXES_ALLOWED`. **Re-measure a track's beat map and you must
re-copy its page's `data-click-bars` in the same edit.** The page click is
evenly spaced inside each measured bar: about 6–14 ms average from the old
baked-in click on the fast files, 53 ms at worst (2026-10-01).

**Let It Be is the one page still swapping to a metronome FILE**
(`data-audio-metronome`, one mp3); it has no beat map. If it stays in the
course: measure it, give it `data-click-bars`, delete the file and empty
`METRONOME_MIXES_ALLOWED`.

**All five snippet tracks have their full mix.** A new snippet song needs
two `full` files, one per tempo, and a `srcFull`/`srcFullSlow` pair in its
`SNIPPET_TRACKS` entry; 1ak warns the count of tracks without one.

**Export it from the same Moises project with the stems up**: same tempo, no
count-in, no re-trim, no transposition. 1ak fails a full mix more than 0.25 s
off its rhythm-down twin: two mixes of one take have to be one length, and a
re-trim is the one failure nobody can hear (each file plays fine; the toggle
just jumps the loop). Correct pitch by SHIFTING, never resampling (see
below).

## Guitar notes — every Play button is a recording
Every pluck the site makes (TAB Play buttons, chord strums, the ear and shuffle
drills, game rewards, Riff Runner's "Hear it") goes through `playNote()` in
`app/audio-ui.js` (Jonathan, 2026-10-01: the synth "doesn't sound like a guitar").
`playNote()` plays a RECORDED steel-string acoustic note:
`audio/guitar-note-<midi>-<note>.mp3`, one per semitone from 40 (low E) to 74
(D5), listed in `GUITAR_NOTE_FILES`. Outside that range it re-pitches the
nearest file (only Module 9's top E5 today). Steel acoustic on purpose: it's
what the class set (ADM starters) sounds like.

- **Source:** University of Iowa Electronic Music Studios samples (free to
  use) via tonejs-instruments (MIT): mono 96 kbps, trimmed to the pick,
  -21 LUFS over the first 0.8 s, ≤ 3 s with a fade, within ±5 cents of A=440.
  **Re-cut any replacement the same way**, or it jumps out of every line.
- **Karplus-Strong (`ksPluckBuffer`) is the fallback, not dead code.** A
  note whose file hasn't downloaded plays the synth. The first tap anywhere
  starts all 35 downloads (`warmGuitarNotes()`). `playSequence()` waits up
  to `GUITAR_NOTE_WAIT_MS` (1.5 s) for its own line's notes, else plays the
  whole line on the synth; it never switches voice mid-line. A failed
  download isn't retried for 30 s.
- **`playNote()` is the only door.** Riff Runner (`rnPluckAt` in `coach-runner.js`)
  calls it too. checks.mjs **1bj** fails a second `ksPluckCached(` call in
  the app script (`app/*.js`) or any in the coach script (`coach-*.js`).
- **`playSequence()` damps the previous note** when the next one sounds
  (25 ms time constant), or three-second notes turn a line into a wash. A held
  `{ midi, beats }` note still rings its full length, the last note rings out,
  and a Stop press damps everything.
- They are in `audio/`, cached like any track (see "The audio cache"): adding
  one changes the `AUDIO_HASHES` block in `sw.js` (`node tools/checks.mjs`
  writes it) and evicts nothing; re-exporting one evicts just that file.

### The audio cache (`sw.js`)
All backing tracks and notes live in ONE cache, `AUDIO_CACHE`, that never
changes name. `tools/checks.mjs` writes a hash per file in `audio/` into
`sw.js` (`AUDIO_HASHES`); a record per stored file (`AUDIO_HASH_CACHE`) says
which hash it was stored under; at activate the worker evicts a file whose
record differs or whose file is gone. A stored track is served as it is and
never refetched.
- **Never add audio to `sw.js`'s `ASSETS` precache list.** That would download
  every jam track at install. Tracks are cached when first played.
- **Never rename `AUDIO_CACHE` or `AUDIO_HASH_CACHE`.** Both names are pinned in
  `tools/sw-audio-map.mjs`; renaming either purges every student's tracks.
- **`AUDIO_MIGRATION_FP`** adopts the tracks students already hold, once, and is
  only true of the audio tree in `AUDIO_CACHE`'s name (`ff9e913a6d`). The first
  push that changes `audio/` must set it to `''` — **never to audio/'s new
  fingerprint** (check 1ce and `syncAudioHashes` fail that). The "already
  adopted" marker lives in `AUDIO_CACHE`, not next to the records.
- **Rolling `sw.js` back past this scheme is not free.** The worker it replaced
  deletes every cache it does not know when it activates, so it deletes the
  records and keeps the tracks. If `audio/` changed in between, it then serves
  tracks the server no longer has, with no network request, until a later
  deploy changes that file's hash. After any rollback, edit the OLD worker's
  `AUDIO_CACHE_VERSION` by hand (a new name) before it deploys.
- **Tools:** `node tools/sw-audio-proof.mjs` runs the real `sw.js` against a
  stand-in cache and breaks it on purpose, one way at a time (the count is
  pinned: `SW_AUDIO_PROOF_PIN`); check 1ce pins its totals.
- Adding a track while editing code in the same turn: the Stop hook blocks on
  "audio hash map in sw.js is stale" until the full `node tools/checks.mjs` has
  written the block. That is intended; run it.

## Backing tracks

`<artist-slug>-<song-slug>-backing-<key>-<bpm>bpm-<tuning>hz-<mix>.mp3`, lowercase
kebab-case; the artist stays out of the app's display metadata.

**What ships is `rhythm-down` and `full`, at each tempo a song has — and
no metronome mix.** That is 22 files: four each for Seven Nation Army, "the
cure", Luna, Watchtower and Sweet Child (`rhythm-down` and `full`, at two
tempos), and two for Let It Be (`rhythm-down` at 71, and its one leftover
`rhythm-down-metronome`).
- The naming doesn't apply to the 35 one-shot `guitar-note-*` files.
- Every slow tier is the same master time-stretched, so its grid is the fast
  one's scaled by the tempo ratio.
- `no-gtr`, `drums-only` and `slow-<bpm>` have never existed in `audio/`.
  List the folder before citing a mix as available.

**A song that changes meter** (2026-12-18): the track's `meterChanges` list (METER CHANGES in
`docs/class-activities-schema.md` and `app/cards.js`): practice cards and the Fretboard Animator only, never a lesson
snippet or a Song Journey page (1ak); each card section one meter (1bf); proof `tools/meter-change-proof.mjs`.

**A NEW Play Along song from a record** (play-along builder, 2026-12-17): skill
`build-song`. ONE file, the record as he exported it, levelled once; the beat map is
measured from the record (`tools/song-build.mjs`); no click export, no slow file. The
paragraph below is for an older jam / backing-track song only.

**For a NEW jam or backing-track song Jonathan exports four files**: `rhythm-down` and `full`,
each at the record tempo and at the slow tempo, same Moises project, no
count-in, no re-trim. The site needs nothing else. **One exception, never on
the site:** to place the bars, Claude needs ONE extra export, the record-tempo
`rhythm-down` with the click on, as the measuring input for
`tools/beat-map.py`. Ask for it when wiring up a new song, measure, and leave
it out of the commit. Don't ask for other metronome variants, and don't tell
him a song is "missing" its metronome files.

**Every backing track plays at the loudness of "the cure"** (Jonathan's
standing rule, 2026-10-25; CLAUDE.md states it). **A new song is levelled with
`python3 tools/loudness.py <song-slug>` before it ships.** The slug is the
file name up to `-backing-`; `--dry-run` writes nothing. The reference
(the cure's 144 BPM full mix, about -12.5 LUFS) is measured fresh each run.
Nothing moves into `audio/` unless every file passes: loudness, both peaks ≤ -1 dBFS on the
DECODED mp3, length within 0.05 s, first 40 s cross-correlated under 10 ms,
so `anchor`, `barTimes` and `data-click-bars` still hold. What it encodes:

- **One gain per SONG**, from its record-tempo full mix (else its
  rhythm-down mix), on every file (both tempos, mixes and keys), so the Guitar
  toggle keeps its balance; a rhythm-down mix is quieter on purpose. A file
  outside ±1 LU is reported (`--accept-spread` writes it anyway), never given
  its own gain. Ask Jonathan.
- **Never re-level "the cure"**: it is the target; the tool refuses it.
- **Gain and a -1 dBFS limiter, nothing else**: no resample, no pitch
  change, no trim, same bitrate and sample rate. (A BUILT song's stored copy,
  `app/builtsongs.js`, is the one exception to "same bitrate": it is
  re-encoded once, to 192k constant bitrate, with the same one gain and
  limiter; Jonathan, 2026-11-14.) A clipped record may need a
  lower ceiling for its TRUE peak; the tool finds it. A song already
  re-encoded once is levelled from the earlier bytes (`--source-ref <commit>`).
- ⚠️ **ffmpeg's `alimiter` has `level` ON by default**: it normalises the
  output back up toward full scale and silently undoes the gain. It also
  delays the audio by its 5 ms lookahead unless `latency` is on. Always
  `level=disabled:latency=1`, and trust the measured output, never the
  filter chain.

checks.mjs **1bu** warns (never fails) when a song's record-tempo full mix
is more than 1 LU from the cure's (files from
`loudness.py --list-reference-files`, cache in the gitignored
`tools/.loudness-cache.json`; skips without ffmpeg or Python).

**Deleted audio stays in git history** (`.git` about 580 MB); GitHub Pages'
1 GB limit counts only the published site (`audio/` about 230 MB). Don't
rewrite history and force-push `main` to shrink it unless Jonathan asks for
that specifically.

**The Song Journey play-along has the Guitar toggle too.**
- A `tabs/*.html` page's `#playalong-frame` may declare the full twin of
  every file it has: `data-audio-full`, plus `data-audio-slow-full` when it
  has `data-audio-slow`.
- `ensurePlayer()` in `tabs/journey.js` then grows a third toggle beside Slow
  and Metronome: same 🎸 button, same `ca.snipGuitarOn`/`ca.snipGuitarOff`/
  `ca.snipGuitarTitle` keys as the snippet card, **on by default**, label
  flips with the press.
- Switching keeps `currentTime` (one take; only Slow rescales).
- A half-declared set renders NO toggle, silently. checks.mjs **1be** fails
  that, a missing file, a full twin whose length differs from its
  rhythm-down file by more than 0.25 s, and a change in the pinned count of
  pages with the toggle (`JOURNEY_GUITAR_PAGES`).
- Journey and snippet are independent: a page can have the toggle without
  the song being a `SNIPPET_TRACKS` entry, and vice versa.

**`rhythm-down` means the part the student is learning is turned down**, so
they supply it — deliberate and course-wide. The `full` pair and the Guitar
toggle give them something to check against (on Seven Nation Army the riff IS
the turned-down part).

**Moises names its exports by the pitch it DETECTS**, so the Drive sources
read 441/442/443 Hz; `audio/` holds the 440 export. **Don't infer the pitch
from file size**: CBR size is duration times bitrate, whatever the pitch.

The rule that does matter: **never pitch-correct one file on its own.** A
uniform library costs students a few cents against the tuner; one mix
corrected and its twin not is audible every time the Guitar toggle is
pressed. Correct by SHIFTING, never resampling: a resample changes the
length, so the two mixes drift apart as the loop runs and 1ak fails the push.

**Every track ships at A=440**: `tuner.js` is hardcoded to A4=440Hz. Export
at 440 from Moises; ffmpeg/rubberband only as fallback.

**And as mp3, at 192k constant bitrate, for every NEW file** (Jonathan,
2026-11-15: "any file that i upload that is not 192k should be converted
moving forward"; it was 320k until then). That covers `audio/`, coded
private songs (`tools/new-playalong.mjs` encodes at 192k) and a BUILT
song's one stored copy (his Song builder decision, 2026-11-14). Never
below 192k. Moises will hand you `.m4a`. `sw.js`'s `AUDIO_RE` and the
audio fingerprint accept it, but keep one format, and ONE bitrate across
the files of a song, so the Guitar toggle and the speed stops never step
between qualities. The files already in `audio/` stay as they are
(measured 2026-11-15: 26 song files at 320k, 17 at 192k, 1 at 172k);
re-encoding those is parked until storage gets tight (WORKFLOW.md,
"Where things stand").

## Checking a beat map against the record: `tools/beat-audit.py`
After changing a `SNIPPET_TRACKS` timing field (`anchor`, `barTimes`, `trackBpm`, `trackBpmSlow`, `feltBpm`,
`beatsPerBar`), adding or re-exporting a backing track, or changing a practice card's sections: run
`python3 tools/beat-audit.py --only <slug>` (add `--cache <scratch dir>` to rerun fast; Python with numpy, and ffmpeg).
- It LISTS where the map disagrees with the sound. It never edits a map, an anchor, a chart or a file, and never
  prints a number to paste: every line is settled by Jonathan's ear (`?snipcal=1`).
- Counted lines (exit 1): THE LIST, FAR OFF, BEAT 1, STAGE 2 LIST. WEAK and "BASS DIFFERS" are not counted.
- **Exit 0 does not mean the map is clean.** Bars it calls "cannot tell" (printed per file, with how many sit inside
  card sections) need listening: in the 2026-11-12 tests it caught 7 of 12 big planted faults there. A card section
  under 4 bars is never judged a bar off, and the two-file tracks (Madrecita, Las Mañanitas) can miss 100 ms.
- **Core songs get the full pass; additional (Choice) songs a light one** (Jonathan, 2026-11-12: "i don't need it to
  do as good a job on the additional songs"). Core: settle every counted line by ear and listen to the "cannot tell"
  bars inside card sections. Additional: run it, report the counted lines, and leave the weak lines and the
  "cannot tell" bars alone.
- First run (2026-11-12): "the cure" rhythm-down files play about 25 ms (144) and about 50 ms (120) AFTER their full
  mixes (a file offset, not a map fault; settled 2026-11-16 with `fileOffset`, which the tool reads, so its MIX lines
  now list only what is left); the record pushes Luna bar 10 about 64 ms early (a steady grid: no number to edit).

## Checking the practice-card player: `tools/playalong-loop.mjs`
After touching a card's chart, `SNIPPET_TRACKS`, the lead (`PC_LEAD`) or the
practice-card player (`app/cards.js`, `app/cards-sheet.js`, `app/snippets.js`): `node tools/playalong-loop.mjs` (`--only <id>` for one card;
headless Chrome for Testing, about 6½ minutes for all 26 cards, one browser run at a time). It walks every setting on
a fake clock and checks the cursor, the drawing, the count-in and the Metronome against an answer worked out from the
chart and the beat map. It has no ears: `tools/beat-audit.py` is the tool that listens.
- **A queued click must be taken back when the clock changes** (QUEUED CLICKS in `app/snippets.js`, fixed 2026-11-12:
  `queueClick()` keeps each click until it has sounded and `cancelQueuedClicks()` takes back those whose count is still
  to come, in both app players: practice cards at a speed change, the Guitar switch, the Metronome switch and Stop;
  step snippets in `snipSetTier` and `snipStop`). The Song Journey pages keep their own copy in `tabs/journey.js`
  (`clickQ` / `clickTakeBack()` on a seek, a pause, a Slow or Guitar switch and the Metronome switch). A click whose
  count the music has already reached is kept: it is only waiting out the output latency.
- **Where the music carries on through a switch, the count taken back is queued again at once** (THE MUSIC CARRIES ON
  in `app/snippets.js`, fixed 2026-11-16): the same file at another rate, or the twin swapped in. `cancelQueuedClicks()`
  returns the count it took back and `pcRetrack` / `snipSetTier` hand it to the scheduler, which queues it by number.
  Before, a press less than a frame before a count lost that click. And after a switch the scheduler starts from the
  latest count whose click was kept (`keptClickCount()`), not from -1: the twin swapped in a few ms behind reached a
  count that had just clicked and clicked it twice. After touching the click scheduling or a
  take-back: `node tools/metro-press-sim.mjs` (Node only, about 35 s, exit 0; not in `checks.mjs`).
- The count-in clicks at the tempo of the bar the song comes in on (`pcCountIn`, fixed 2026-11-12; it used the
  window's average bar, 16.9% too fast at Madrecita Querida's Ending).
- Its KNOWN list is empty since 2026-11-17. The lyric sheet's two "This bar" faults (`sheetPastEnd`, a step one past
  the end; `sheetLapBoundary`, a one-frame blank at a lap, section start or, with `PC_LEAD` 0, a bar line) had one
  cause: `pcSheetStrip` rounded the bar 1e-6 of a BAR past the read point and the beat 1e-6 of a beat. It now takes
  the beat as `pcLocate` does and the bar from it. The Las Mañanitas Solo highlight stepping back at line starts
  went with `PC_ROW_LEAD` (2026-11-16).
