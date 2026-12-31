# class-activities.js: field reference and schema

Moved out of the top of `class-activities.js` on 2026-12-14 (unchanged text) so a session opening that file does not
read ~10k tokens of notes first. The rules for ids, retired ids, steps, order and renames stay at the top of the file.
Find a field: `grep -n "^[A-Z][A-Z /]* —" docs/class-activities-schema.md`, then read only that part.

```text
Guitar Class — In-Class Activities (teacher-curated, day-specific work
pushed out alongside the self-paced modules)

An activity's entry lands on main UNDATED and invisible to students — this
file carries no release date at all. The teacher sets (or edits, or clears)
the release date from the Class activities view in teacher.js, which
writes it to config/class.activityDates ({ id -> 'YYYY-MM-DD' } in
Firestore). app.js's caIsVisible() gates the student-facing list (and the
"unfinished activities" reminder popup) on that date having arrived
(local calendar day); an activity with no entry in activityDates — which
is every activity the moment it's authored — simply never shows. No
draft/staging state needed: pushing early to get checks/review out of the
way is fine and expected, since the console date is what actually turns it
on. The teacher's Class activities view lists every activity regardless of
date, with a note distinguishing "no date — hidden from students" from a
future-scheduled one, and always has full access to the separate manual
"hide" toggle (config/class.hiddenActivities, read by loadClassConfig() in
app.js) for pulling something back temporarily after it's gone live — that
toggle and the date gate are independent, either one hides.

Retiring one for good is the console's Archive / Delete pair
(config/class.archivedActivities / .deletedActivities, same read path):
Archive keeps its date, rename and its place on the board so Restore puts
it back unchanged, Delete clears all of that — and takes it off the board
— so a restored one comes back blank, in Built.
Both hide it from students and stop it gating the site; neither removes
the entry from THIS file — a card only really leaves the course by being
deleted here and pushed. Otherwise activities never retire: this file is
a permanent archive, rendered in the console board's order (app.js sorts,
this file doesn't need to be kept in any order).


PINS — nothing to write here either. A card Jonathan reuses on many days
(the song play-along cards, ca-23) can be PINNED from the console board:
config/class.activityPins, an ordered array of up to 4 ids (Jonathan,
2026-10-10). Students get a "Keep practicing" row (ES «Sigue
practicando») above Today's activity — one button per pin, in pin order,
opening the card exactly as a tap on it would. A pin stands in for the
release date for THAT ROW ONLY: the card stays off the dated list, never
counts as one of Today's activities, never blocks and writes no completion data
(caPinReachable / caIsPinOnly / caPinRowHtml in app.js). It must still be
assigned on the board, not Hidden, not archived/deleted, and not an exit
check. A pinned card that is also one of today's cards stays in the row
that day (Jonathan, 2026-10-13 — see caPinRowHtml). Delete unpins;
Archive keeps the pin but hides it.

JOURNEY — `journey: '<slug>'` (optional; one of the six SONG_JOURNEYS ids
in app.js: seven-nation-army, all-along-the-watchtower, sweet-child-o-mine,
luna, let-it-be, the-cure; optional `journeyLayer: <n>` to land on a
specific layer). Set it on an activity whose steps send the student to
that Song Journey page. Two things happen: the card renders an "Open the
Song Journey page" button in its LAST step, and only there (both
renderers), and that one
Journey page stays OPEN behind the activity gate while this activity is
pending — journey.js exempts a page any pending activity names, since the
page is part of the work. Every other Journey page stays gated as usual.
checks.mjs 1d validates the slug (and the layer against JOURNEY_LAYERS).
A whole-song card (`card.wholeSong`) never renders the Journey button — it IS
the play-along; its `journey` + `journeyLayer` are how links to that song and
layer find it (the Songs page row, "Take it to a song", "About this set"). On
any other activity the button renders only while the song has no whole-song
card students can open.
Write the steps to match: only the LAST step may name the Song Journey
page (EN "Song Journey", ES "Recorrido de la canción") — an earlier step
that says "open the Song Journey page" points at a button it doesn't
have. checks.mjs 1ba fails the push on one (Jonathan, 2026-09-25).

VIEW — `view: 'focus'` (optional; the only value). Shows the steps one at
a time instead of as the accordion: numbered step buttons across the top
of the card (done ones green with a check, later ones locked until the
step before is marked done), only the current step on screen, and a
"Got it — next step" button under it where Mark done used to be. Pure
presentation (caIsFocus in app.js) — the same steps, ticks and Mark
complete, which shows only on the last step until the card is complete
(2026-09-27) — so it can be added to or taken off any activity at any time
without touching saved progress. Leave it off and the card is the usual
accordion. The console preview still lists every step, with a note.
checks.mjs 1d rejects any value but 'focus' and 'card'. (Jonathan,
2026-09-25: ca-20, ca-21; ca-10 and ca-18 were Focus view until they
became practice cards, below. 2026-10-01: every remaining step ladder —
ca-1 to ca-8, ca-11, ca-12, ca-17 — got Focus view too.)

PATHS — `paths: [{ key, label, label_es, blurb, blurb_es }, …]` plus
`path: '<key>'` on the steps that belong to each path (Jonathan,
2026-11-04; ca-46). Focus view only. ONE flat `steps` array, as always:
a tagged step is on its path, an untagged step is SHARED and comes after
whichever path the student took. The student picks on a chooser card —
one card per path with its label, blurb, the path's first `strum` board
as a silent preview, its step names (the shared ones in grey) and a
Start button — then walks that path's steps and the shared ones, one at
a time; "Change path" over the steps brings the chooser back. Ticks,
BPM and drill state hang off a step's FLAT index as before, so a step
keeps its tick however it is reached and switching paths loses nothing.
The pick itself is saved with the ticks (`<id>:path:<key>` in caSteps).
`key` is lower-case letters/digits/hyphens, unique in the activity;
every path needs at least one step and every `path` tag must name a
listed path (checks.mjs 1d). 1bb counts the longest route (one path +
the shared steps), not the flat array. caRoute / caPathChooserHtml in
app.js; the console preview groups the steps by path.

CHORD VERSIONS — `chordVersions: { power: { <chord>: { frets, note,
midi } } }` (optional; Jonathan, 2026-10-16: ca-34, ca-35). The card gets
a Full chords / Power chords switch. In power mode every chord note whose
`note` the map names becomes the mapped shape (its `beats` kept), every
"[A]"-style mark in a string becomes "[A5]", and any field with a
`_power` twin (`text_power`, `label_power`, `caption_power`,
`intro_power`, each with its `_power_es`) is shown instead of the base
field. Same steps, checks, ticks and beats either way — caView in app.js.
`chordStart: 'power'` opens the card on Power chords until the student
picks; without it the card opens on the class setting (SONGS OPEN ON
beside caView, app/activities.js: the console's Songs view, Full chords
unless it says Power). Leave it off: since 2026-12-17 every song opens on
Full chords (Jonathan: "everything should default to full chord version"),
and no class card names one.
checks.mjs 1d checks the shapes and the `_power` / `_power_es` pairs.

OPTIONAL — `optional: true` (optional; the only value). The card starts
out Optional — shown, tagged Optional, never sent to first at sign-in —
until the teacher switches it to Required on the console board, which
stores an explicit false in config/class.optionalActivities. A card given
to individual students (the board's "Who" picker) is Optional by default
too, with or without this field. (Jonathan, 2026-10-14: ca-34.)
caIsOptional (app.js), teacherActivityOptional (teacher.js) and
journeyOptional (tabs/journey.js) read it.

FOR UNIT — `forUnit: <n>` (optional; a whole number that is a unit's
`num` in MODULE_MANIFEST, config-main.js; Unit N = Module N). Says which
unit the card was BUILT for, so the teacher can place a batch at once:
the console board's Built column groups such cards under "Built for
Unit N · <name> (count)" with one "Assign all N to Unit N" button, which
puts them at the end of that unit in id order through the board's own
mover (teacherAssignAllForUnit / teacherMoveActivity, teacher-activities*.js).
An author's hint for the CONSOLE ONLY: no student code reads it (checks.mjs
1d fails the push if a student-side file names it: the app, arcade, live
and trainer parts, index.html, tuner.js, i18n.js, anything under tabs/), so the card still arrives in Built, unplaced and invisible to
students, exactly like a card without it; it changes nothing about order,
#N, the date gate or the activity gate, and once the card is on the board
the field means nothing. Not on a `library: true` card or a `teacherOnly`
card (neither is on the board when it ships; 1d). (Jonathan, 2026-12-03:
new Unit 4 activities should "go in unit 4 in the management dashboard
for me to take a look at later".)

LISTEN ROUNDS — `listenRounds: <n>` on a step whose `strum` has
`listen: true` (Jonathan, 2026-11-14: ca-52, "2 full rounds"). The step has
no Mark done button: it ticks itself once the student has finished n FULL
rounds with the strum-pattern check (every bar reached; a Stopped round
does not count; any score). Round 1 is kept as the caSteps tick
`<id>:<si>:r1`, the step's own tick `<id>:<si>` is the last round, both
through onCaStepChange (coach-strumcheck.js scCountRound). checks.mjs 1eh.

LIBRARY — `library: true` or `library: false` (optional; any card but an
exit check; Jonathan, 2026-10-20). Marks the card as a SONG the console
can move between Class activities and the Songs page ("Move to Songs" /
"Move to Class activities", stored in config/class.songLibrary, which
wins over this field). The value is only where it starts: true starts on
the Songs page, false starts as a class activity. On the Songs page it is
on the "More Play Along
songs" list for the WHOLE class as soon as it ships — no board slot,
release date or "Play Along now" needed, and no #N. A song one student
asked for goes here too: nobody is assigned anything (Jonathan,
2026-10-20). A library card is NOT a class activity: it never appears on
the Class activities board or on In-Class Activities. The teacher
console's Songs view manages it (Visible / Hidden, Preview, Copy link).
NEVER on a Core song's card (Jonathan: "those have class activities") —
caIsLibraryCard (app.js) ignores the field on any card with `journey`,
`card.wholeSong` or `card.sheet`, and checks.mjs 1bq fails the push if a
Core song's card is marked, by journey, track or title.
A card with `library` also has `added: 'YYYY-MM-DD'` (2026-11-23): the
day it reached the Songs page (`library: false`: the day the card was
added). The Songs page's "Date added" sorts its More Play Along songs by
it, newest first (app/explore.js); tools/new-playalong.mjs writes today's
date; checks.mjs 1fa fails the push without one.
It also has `songLang: 'es' | 'en'` (2026-12-02; another code shows under
All only): the Songs page's song cards filter by it (songsLibLangOf,
app/explore.js; checks.mjs 1ch fails the push without one). A built song
has none: its language is read from its title, artist and lyrics. A Core
song's whole-song cards carry it where the words can't tell (Luna: ca-27,
ca-32; checks.mjs 1es).
`coreTile: '<journey slug>'` with `tileLink` / `tileLink_es` (2026-12-02,
only ca-58): a library card that is not a song of its own. It is no row of
its own on the Songs list; it shows as a link with those words in the
Versions column of that Core song's row (songsVersionsHtml, app/explore.js).

ALSO ON SONGS — `alsoOnSongs: true` (optional; the only value; Jonathan,
2026-12-08: "Both places"). On a song card that is a class activity
(`library: false`, or moved to Class activities in the console): the card
is ALSO a row on the Songs page's More Play Along songs for everyone,
from the push, and stays a class activity on the board (placed, dated,
Who, Mark complete as usual). One card, one completion key: a student who
finishes it in either place sees it done in both. Opened from the Songs
page before it is released, it plays as a Play Along (caIsPlayAlongOnly).
Hidden, Archive and Delete take it off both. caIsAlsoOnSongs in
app/activities-2.js; checks.mjs 1ch pins the cards that carry it.

TEACHER ONLY — `teacherOnly: true` (optional; the only value; Jonathan,
2026-10-22: "make it only visible to me … a teacher console page"). The
card is for the teacher to put up on the projector: it is listed only on
the console's "Teacher view songs" tab, where it plays in full. Students
never see it — caBoardOrder (app.js) skips it, so it can never be placed
on the Class activities board, dated, numbered or pinned, and it blocks
nothing. That tab's "Move to Class activities" button (config/class.
classSongs, id -> true) puts it on the Class activities board as an
ordinary card — assigned, dated, Hidden and Who all as usual;
"Teacher only" (or the board's "Move to Teacher view songs") takes it
back off. While it is teacher-only, that button is the whole switch. A whole-song teacher-only card carries no
`journey` / `journeyLayer` (checks.mjs 1bn), so it never stands in for
its song's real play-along. First one: ca-40.

METRONOME — `metronome: <bpm>` (optional; whole number, 40–220). Tapping
the card open starts the Metro tool at that tempo, so every step is
played to a click. The student can stop it or change the tempo like any
other time; Play tab still silences it while the answer plays. (Jonathan,
2026-10-02: ca-21.) checks.mjs 1d checks the range.

CHORD CHARTS — `chordCharts: ['Em', 'Am']` on a step (optional; 1 to 4
chord names, each a key of CHORD_DIAGRAMS in guitar-diagrams.js, no name
twice; 2026-12-03, for Unit 4's open chords). The step draws a chord box
for each, finger numbers in the dots, X and O over the strings, the name
under it, from guitar-diagrams.js (the site's one source for chord
images), in both renderers (caChordChartsHtml). In a Focus step on a
wide screen the charts sit beside the step's tab or strum board; a step
with charts and nothing else puts its directions beside them, the charts
left (Jonathan, 2026-12-11: no tab box on a chord-shape step, "put
directions and chord chart side by side"). A chord-shape step carries NO
tab that only repeats its chart. `chartNote` / `chartNote_es` (optional,
a step with chordCharts only): one short line on reading the chart or
moving the fingers, drawn under the directions (ca-63, ca-64). The names
are not translated. This
is the ONE drawn picture a step may carry: activities still carry no
`figure` (see the step schema below), because a note-map picture with a
sentence under it did not help in class, while reading a chord chart is
the first skill of the open-chords unit and the chart comes from the same
source as every other chord box on the site. checks.mjs 1d checks the
names; 1v runs both renderers over a step with charts.

CARD — `view: 'card'` plus a `card` object: the PRACTICE CARD (Jonathan,
2026-09-27; ca-18 and ca-10). THE DEFAULT FOR EVERY SONG ACTIVITY with a
backing track (Jonathan, 2026-10-01: ca-18's format "works much better
for students") — ca-13, ca-19 and ca-20 were rebuilt to it that day.
ca-18 is the model to match. One screen instead of a ladder: the song's
tab, one "Play song" button that plays the real backing track and moves
the tab note by note, a speed control (with `slowest: true`, which every
card has, a four-stop slider — Slowest / Slower / Slow / Normal — whose
only visible words are "Slower" at the left end and "Normal" at the
right; without it, a Slower / Normal switch; every card opens on Normal
since 2026-11-20, PC_START_NORMAL in app/cards.js, but ca-54's ladder,
which opens on its bottom stop, and a card on its release day, which
opens on its bottom stop with Build up speed on: RELEASE DAY in
app/cards.js), the Metronome (a click on every counted beat, made by the
site), a Guitar switch where the track has a full mix, and a Mark
complete button (no checklist since 2026-11-10 — Jonathan: "get rid of the
checklists on the activities"; an extra song, `library`, has no Mark
complete either). The slides teach the rungs; the card is what students
practise with. No practice card has a help ladder any more (Jonathan,
2026-10-07): `steps: []`, which checks.mjs 1d allows only on a
`view: 'card'` activity, so "More practice help" never renders. One
exception since 2026-12-07: ca-35, Las Mañanitas, keeps the steps of the
chord ladder it was merged with (ca-34) as its help ladder.
Complete = the student pressed Mark complete (until 2026-11-10: every
numbered check ticked). Shape
(caCardBodyHtml / pcLayout in app.js; checks.mjs 1bf):
  card: {
    track: 'the-cure',                  // a SNIPPET_TRACKS key
    caption, caption_es,                // the tab's heading
    directions, directions_es,          // optional (Jonathan, 2026-11-27): the
                                        // card's own direction line (.pc-dir):
                                        // its finish line, the main numbered
                                        // check in its own count and words,
                                        // then how it should sound ("each
                                        // pluck on the beat"). One sentence,
                                        // verb first, one rendered line at
                                        // 1366x657 (1cs). Left out = the
                                        // generic line (ca.cardDirections and
                                        // its chord / strum / sheet twins).
                                        // Every class card has one but ca-54
                                        // (its rounds line); no library card does.
    recordCompare: true,                // optional (Jonathan, 2026-11-27; ca-18 and ca-54
                                        // ONLY, checks.mjs 1ft): a row of three
                                        // buttons under the player, Record mine /
                                        // Play mine / Play the model. One passage
                                        // (the section tapped last, the last
                                        // section before a tap; a rounds card's
                                        // round), recorded from the band's first
                                        // bar to the passage's end, 75 s at most,
                                        // kept in memory only and gone when the
                                        // card closes. Nothing saved or sent.
                                        // RECORD AND COMPARE in app/cards-rec.js.
    slowest: true,                     // optional: a Slowest option beside
                                        // Slower / Slow / Normal — the slow file at
                                        // 0.8x, pitch held (ca-18, ca-10)
    wholeSong: true,                    // optional: stop at the end of the
                                        // song instead of looping — for a
                                        // card that IS the whole record
                                        // (ca-24 to ca-33)
    counts: true,                       // optional (ca-29, 2026-10-21): a
                                        // Counts switch in the TAB head, off
                                        // by default, that shows the count
                                        // each note starts on ("1 + 2 + 3 + 4 +")
                                        // under the TAB. Worked out from the
                                        // notes' beats — nothing to type. Only
                                        // for the sections that are NOT a chord
                                        // grid (below): a grid always shows its
                                        // count, and a card made only of grid
                                        // sections shows no switch (ca-41 keeps
                                        // it for its single-note verses).
    chordGrid: true,                    // optional (2026-10-26, Jonathan): draw
                                        // the card's CHORD sections as a chord
                                        // grid. The record's strumming is not
                                        // consistent through a song and the
                                        // strum patterns are taught on the
                                        // slides, so the TAB stops drawing
                                        // every strum: each chord appears ONCE,
                                        // at the beat or "+" where it really
                                        // starts (consecutive same-name notes
                                        // fold into one), four bars to a row
                                        // whatever the meter, a bar line
                                        // between bars, and the cursor moves on
                                        // the BEATS only (data-beat), never on
                                        // a "+". Display only: no `notes`
                                        // array changes, so audio, beat totals
                                        // and the Journey whole-song tabs stay.
                                        // Explicit, never inferred: a riff
                                        // played as chords (ca-31) is not one.
                                        // A section holds only chords and rests
                                        // and every chord starts on an eighth
                                        // (checks.mjs 1bv). Single-note cards
                                        // never set it. `rows` without
                                        // rowLabels are ignored (four-bar rows);
                                        // a lyric line (rowLabels) keeps its row
                                        // where it starts on a bar line.
                                        // Chord cards say "change chords where
                                        // each chord name starts" — each name is
                                        // drawn once (ca.cardChordDirections).
    everyStrum: true,                   // optional (ca-29 and its Neil Young
                                        // version, 2026-10-28 / 10-30): keep
                                        // consecutive same-name notes as
                                        // separate events, so every strum
                                        // shows its chord name. Such a card
                                        // says "every strum shows its chord
                                        // name" (ca.cardStrumDirections), never
                                        // the each-name-once line.
    sheet: 'sheets/<song>.pdf',         // optional (2026-10-19; ca-54): show
                                        // this chord sheet PDF instead of the
                                        // tab, drawn as is (lyrics included),
                                        // with a dot on the chord being played.
                                        // The sheet's chord names, in reading
                                        // order, must be one per chord CHANGE
                                        // in the notes. sheetChords: <n> says
                                        // how many the sheet has; checks.mjs
                                        // 1bf2 holds the notes to it, and the
                                        // console preview checks the PDF. A
                                        // sheet card has no `journey` — it is
                                        // not its layer's play-along (1bn).
                                        // Every page of the PDF is read and
                                        // stacked (2026-11-03).
    sheetColumns: 1,                    // optional (2026-11-03): the
                                        // sheet is ONE column of chords over
                                        // lyrics — read line by line, no
                                        // gutter. Left out = two columns,
                                        // each page left column first.
    sheetNamedAgain: ['Verse 1'],       // optional (2026-11-03): sections
                                        // where the sheet names the first
                                        // chord of every lap, even while it
                                        // is still ringing; the dot steps onto it.
                                        // Counts in sheetChords (1bf2).
    otherViews: { tab: {...}, lyrics: {...} },  // optional (2026-11-17, Jonathan:
                                        // "chords/tab switch"): the card's OTHER
                                        // views of the same song, and a Chords /
                                        // Tab / Lyrics switch on the card to
                                        // change between them while the song
                                        // plays (app/cards-views.js). A view's
                                        // name is tab (note by note), chords
                                        // (the chord grid) or lyrics (a sheet);
                                        // the card's own view (sheet -> lyrics,
                                        // chordGrid -> chords, else tab) is not
                                        // listed. A card with a lyrics view opens on it, any other on its own. Each view
                                        // holds what that view needs: caption +
                                        // _es, sections (left out = the card's
                                        // own), and for chords everyStrum /
                                        // restWord, for tab counts, for lyrics
                                        // sheet / sheetChords / sheetColumns /
                                        // sheetNamedAgain. Its sections must be
                                        // the card's own, section for section
                                        // (label, fromBar, bars, reps), so the
                                        // place in the song maps exactly.
                                        // Filled by reference at the END of this
                                        // file from the song's other cards: no
                                        // new music. checks.mjs 1er.
    sections: [{                       // back to back, in song order
      label, label_es,                  // the tap-to-start button ("Chorus")
      caption, caption_es,              // the heading over its tab page
      chordGrid: false,                 // optional: leave THIS section as a
                                        // note-by-note tab on a chordGrid card
                                        // (ca-41's verses, ca-35's solo)
      lineEnd: true, // optional: on the Song Journey page's whole-song tab the next section starts a new line
      fromBar: 21, bars: 8,             // bars of the RECORD, felt pulse,
                                        // like a snippet window
      rows: [7, 9],                     // optional: notes per tab row, to
                                        // end a row where the phrase ends
                                        // (must add up to notes.length)
      holdRows: true,                   // optional, with rows: each row is an
                                        // arpeggio picked from ONE chord shape
                                        // held down; the Fretboard Animation
                                        // shows the whole shape, the picked
                                        // note bright (ca-93; fingerview-core.js
                                        // HELD SHAPES)
      rowLabels, rowLabels_es,          // optional, with rows: one line printed
                                        // over each row — the lyric (ca-35)
      reps: 2, repLabel, repLabel_es,   // optional: the band plays these
                                        // notes `reps` times; the tab shows
                                        // them once, with "Verse 1 of 2"
      notes: [ { string, fret, note, midi, beats? } ],  // one pass;
                                        // a power chord is { frets:
                                        // [['D', 2], ['A', 0]], note: 'A5',
                                        // midi: [52, 45], beats? } (ca-29..33);
                                        // beats must add up to bars x the
                                        // section's beatsPerBar (the track's,
                                        // or a meterChanges entry's: METER
                                        // CHANGES below); a REST is
                                        // { rest: true, beats } — an empty
                                        // column the highlight still stops
                                        // on, so the next note lights on
                                        // time (ca-41's verses, 2026-10-25).
                                        // A chord grid draws a rest as the
                                        // word "Stop"; restWord: false on the
                                        // card leaves the gap empty (ca-29)
                                        // LEAD TECHNIQUE (2026-12-17, solos;
                                        // app/cards-lead.js draws it, rules in
                                        // tools/lead-tech.mjs, checks.mjs 1bf)
                                        // optional fields on a SINGLE
                                        // note only. midi / fret stay the
                                        // FRETTED place.
                                        //   bend: 0.5 | 1 | 1.5 | 2  whole steps
                                        //     (1 = "full", 2 frets higher)
                                        //   release: true  the bend comes back
                                        //     down inside this note
                                        //   prebend: true  bent before it is
                                        //     picked (a held bend re-picked)
                                        //   vibrato: true
                                        //   into: 'h' | 'p' | 'slide'  on the
                                        //     note ARRIVED at; the note before
                                        //     it is a single note on the same
                                        //     string, no rest between (h: higher
                                        //     fret, p: lower, slide: another)
                                        //   mute: true  a muted note: X on the
                                        //     TAB where the fret number goes;
                                        //     no other technique with it, and
                                        //     no `into` on the note after it
                                        // e.g. { string: 'G', fret: 14, note:
                                        // 'A', midi: 69, beats: 2, bend: 1,
                                        // vibrato: true }. beats may be a
                                        // fraction (0.5, 0.25, 1/3) for runs.
    }],
    checks: [                           // NOT SHOWN since 2026-11-10 (Jonathan:
                                        // "get rid of the checklists on the
                                        // activities"): the card ends in Mark
                                        // complete; only the Level up's card /
                                        // Journey link still renders. Kept as data.
      { label, label_es, text, text_es },            // numbered checks
      { levelUp: true, text, text_es },               // last, exactly one (a card with `rounds`, ca-54, has NONE:
                                                      // record speed is its target; checks.mjs 1bf, 1fc);
      // slot: n (optional) keeps the tick key `<id>:c<n>` a check had
      // before earlier checks were removed (ca-25)
      // card: 'ca-N' (optional, Level up only) — a button that opens that
      // practice card. It renders only once the target is posted or set
      // to Play Along now (caCardLinkHtml). The text is one line that
      // names the card ("Play the whole song on the Whole Song card.");
      // the old "once it is posted" / "cuando esté publicada" went with
      // the one-line rule (2026-11-10)
    ],                                  // the only place the Song Journey
  }                                     // page may be named (its button
                                        // renders there)


SCHEMA
{
  id:      'ca-17',           // permanent — next unused 'ca-<n>' counter
  number:  3,                 // OPTIONAL, legacy — see above. The "#N"
                               // a student sees comes from the console
                               // board now; this only seeds a board that
                               // has never been written. Never bake a
                               // "#N - " prefix into title itself.
  title:    'Power Chord Relay',
  title_es: 'Relevo de acordes de potencia',
  intro:    'ONE short line, verb first: what the student plays today.',
              // (Jonathan, 2026-11-10: every direction in an activity is
              // one line — "students don't read them anyway". checks.mjs
              // 1cs caps the length; see "ONE LINE" below.)
  intro_es: '…',
  // OPTIONAL — a rough minutes estimate, rendered by caChunkMetaHtml()
  // (app.js) as "· about {n} min" on the collapsed card, alongside the
  // step count. No default and no formula: leave it unset unless you
  // actually know how long the activity runs (practice-chunks work
  // order, 2026-09-19 — don't invent a value for an existing activity).
  minutes:  15,
  steps: [
    {
      // OPTIONAL step head. Without it the head reads "Step 4"; with it,
      // "Step 4: Tune it back". Plain escaped text, a few words, no
      // markup and no "Step N" prefix of its own — the renderer adds
      // that. Worth having on a long ladder a student navigates by
      // jumping around (a circuit); pointless on a short one they just
      // walk top to bottom. Rendered by caStepHeadText() in app.js AND
      // renderTeacherActivityDetail() in teacher.js — two renderers,
      // patch both (see CLAUDE.md).
      label:    'Tune it back',
      label_es: 'Vuelve a afinar',
      // text renders as TRUSTED HTML (same trust level as module step
      // content — first-party authored files, not escaped).
      // ONE LINE (Jonathan, 2026-11-10: "students don't read them
      // anyway"). Every step text, intro, check text and bassDirections in
      // this file is ONE sentence, verb first, with what to play and the
      // finish line together: "Play Line 1 into Line 2 four times without
      // stopping." It is one rendered line at 1366x657 in English and
      // Spanish (checks.mjs 1cs caps the length). No <ol>/<ul>, no
      // "You've got it when:" / "Lo tienes cuando:" label, no fix-it line,
      // no definition (use the plain word). KEEP THE COUNT: the tap dots
      // are read from the whole line (caStepHtml passes wholeLine to
      // wrapGotItWhen; repCountFromGotIt reads a digit or two–five /
      // dos–cinco before "times / in a row / back to back / veces /
      // seguidas"), and 1bg holds English and Spanish to the same count.
      // A step whose drill widget already says what to do AND when it is
      // done carries no text (ca-23: its pass line is under Start). The
      // "Name the fret" shuffle steps keep one line, the finish line the
      // drill does not show: "Get 7 of 10 on your first pass, then try for
      // 9 of 10." Modules keep the
      // list and got-it rules (CLAUDE.md). The Learn / Practice labels
      // (2026-09-23: "Learn — " / "Aprende — ", "Practice — " /
      // "Practica — ") still name the steps of the newer ladders.
      text:    'One line: what to play and when it counts as done.',
      text_es: '…',
      // Optional — a step can carry video and/or tab together:
      video:  { id: 'YOUTUBE_ID', start: 45,       // oEmbed-verified at
                label: 'Fingerstyle guitar',         // authoring time, NEVER
                label_es: 'Guitarra fingerstyle' },  // from memory (see
                                                      // CLAUDE.md "Videos").
                                                      // label/label_es are
                                                      // optional — falls
                                                      // back to the
                                                      // generic "Watch"
                                                      // button text.
      // Optional — a page of the site's own the step sends the student to, as
      // a main button under the line (ca-92, 2026-12-30). label_es required.
      link:  { href: 'tuning-sim.html', label: '…', label_es: '…' },
      // Activities carry no figures (Jonathan, 2026-09-23). No "map" /
      // orientation step of any kind — a step is a Learn step (look,
      // listen, say) or a Practice step (one thing, one standard). The
      // tab is the picture. checks.mjs 1d errors on any `figure` key.
      // The one exception: chord charts drawn by guitar-diagrams.js
      // (`chordCharts: ['Em', 'Am']`, 2026-12-03; CHORD CHARTS above).
      tab: {                                      // optional — same spec
        caption: '…', caption_es: '…',             // shape as module step
        // either notes: [...] directly, or phrases: [{ label, label_es,
        // notes: [...] }, …]; each note is { string, fret, note, midi }
        // (string one of e/B/G/D/A/E). Renders via the existing
        // buildTab() — Play-tab, BPM control, beat cursor, Listening
        // Coach button all come for free, no new audio code.
        // Optional `finger: 1-4` on a note swaps the note-name button
        // under that column for the fretting finger in a light-purple
        // circle — the Finger Gym convention (fret on the line, circled
        // finger below, NO note name; Jonathan 2026-08-26, matching the
        // Finger Gym teacher deck). Keep `note` anyway — the Coach card
        // and the button tooltip still use it. Fingering rule: finger =
        // fret within the hand position, a shift restarts at finger 1,
        // the Spiders repeat 1-2-3-4 every round. checks.mjs (1c) fails
        // the push on a finger outside 1-4.
        notes: [ { string: 'E', fret: 0, note: 'E', midi: 40 } ],
      },
      // Optional — a drawn strum pattern instead of a tab (ca-46,
      // Jonathan 2026-11-03): arrows over the count, the chord name over
      // each bar, ▶ Play strum sounds it with the tab's cursor. Built by
      // buildStrum() in app.js for both step renderers; checks.mjs 1d
      // recomputes every chord's midi from its frets.
      strum: {
        caption: '…', caption_es: '…',
        pattern: 'D.DU.UDU',   // 8 eighth notes (1 + 2 + 3 + 4 +): D down, U up,
                               // . the hand moves but misses, - a stop (the hand
                               // waits for the next 1); starts on D or U
        chords: { D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] } },
        bars: ['D5', 'D5'],    // one chord name per bar, each one in `chords`
        barsPerRow: 4,         // optional: 1, 2 or 4 bars to a row (default 2)
      },
      // Optional — the real backing track, looping the exact bars this
      // step drills, so a student practising eight bars of the verse
      // hears those eight bars over and over instead of being turned
      // loose on the whole five-minute record.
      //
      // The window is in BARS of the song, counted from bar 1, using the
      // FELT pulse the course teaches ("the cure" reads 144 BPM and the
      // room counts 72, one chord per bar). Put it on the step whose tab
      // it matches and make the two agree: an eight-bar tab wants an
      // eight-bar window, or the loop comes round while the student is
      // mid-phrase and they will assume they are the ones who are wrong.
      //
      // `track` is a key of SNIPPET_TRACKS in app.js, which holds the
      // mp3 paths (fast and slow rhythm-down mixes, plus an optional
      // fast/slow full-mix pair for the Guitar toggle), the tempo
      // arithmetic, and the one measured number — the track's `anchor`,
      // its first downbeat — that places every window on every step of
      // that song. There are no metronome mp3s (deleted 2026-10-01): the
      // site makes the click itself. The card renders Slowest, Slow
      // (turtle), Metronome and, where a full mix exists, Guitar toggles
      // off the same files the Song Journey page uses, and the student
      // can only ever hear one thing at a time: starting the band stops
      // the tab player, and starting the tab stops the band.
      //
      // Built by buildSnippet() in app.js, called from caStepHtml()
      // there AND from renderTeacherActivityDetail() in teacher.js —
      // one builder, so a step field cannot go invisible in the
      // teacher's preview (CLAUDE.md, two renderers). Validated by
      // checks.mjs 1ak: unknown track, a non-positive fromBar/bars, or
      // a window running off the end of the file fails the push.
      snippet: { track: 'the-cure', fromBar: 5, bars: 8,
                 label:    'The verse, with the band',
                 label_es: 'La estrofa, con la banda' },
    },
    // …
  ],
}

── EXIT CHECKS (kind: 'check') ──
A check is an activity with `kind: 'check'`, no `number`, no `steps`, and
a `check` object. It is dated/hidden/renamed from the console like any
other activity. It never takes a #N slot — the student sees
"Exit check · <title>" (i18n `check.prefix`), so don't bake that prefix
into `title` any more than you'd bake in "#N - ". Result lands on
progress/{uid}.exitChecks[id] = { score, total, picks, at, attempts } and
also sets classActivities[id] = true, so the console's existing Done
count keeps working. One try unless `retake: true`.

The body is the quiz — a check has no step ladder, no print button and no
"Mark complete" button, because submitting IS the completion. Engine is
the ec* functions in app.js; the student card and the teacher console's
preview share caCheckBodyHtml() on purpose (see CLAUDE.md — this is one
card, not a new step field, so there is nothing to fork). checks.mjs (1y)
recomputes every answer key from the fretboard, so a typo in an `answer`
fails the push rather than marking a right answer wrong in class.

{
  id:    'ca-14',
  kind:  'check',
  title: '…', title_es: '…',
  intro: '…', intro_es: '…',
  check: {
    type: 'nextNote',            // 'nextNote' | 'noteName'
    bpm: 80,                     // nextNote only; playback tempo
    retake: false,               // optional — unlimited retries, latest kept
    // nextNote items — the site plays `notes` and shows their frets, the
    // student picks the note that comes next. Each note is the same
    // { string, fret, note, midi } shape a step `tab` uses, and midi must
    // equal OPEN[string] + fret (1y checks it).
    items: [
      { label: '…', label_es: '…',
        notes:  [ { string:'E', fret:0, note:'E', midi:40 }, … ],   // played + shown
        answer: { string:'E', fret:5, note:'A', midi:45 },           // the next note
        choices: [ { fret:5, note:'A' }, { fret:4, note:'G#' }, … ] // >=3, distinct
                                 // frets, exactly one matching `answer`,
                                 // shuffled at render by mcOrder
      }
    ]
    // noteName items — one fret lights up on the string diagram with its
    // name hidden, the student names it. Choices are always the seven
    // naturals A–G in alphabetical order, NOT shuffled (same tap-the-name
    // row as the shuffle drill), so items carry no `choices`.
    //   string: 'lowE'  (diagram kind — lowE|A|D|G|B|highE — at check level)
    //   items: [ { fret: 3, answer: 'G' }, … ]
  }
}

```

METER CHANGES (2026-12-18, Jonathan: Iris is 6/8 and 4/4) — a SNIPPET_TRACKS
entry may carry `meterChanges: [{ bar, beatsPerBar, countSix?, feltBpm? }]`:
from song bar `bar` on, bars count in that meter until the next change; the
track's own beatsPerBar / countSix / feltBpm are the meter from bar 1. Only
the site's four meters (4/4, 3/4, 6/4; 6/8 = beatsPerBar 2 + countSix), and
the track needs barTimes. A card section is ONE meter: its notes' beats are
that meter's beats (a 6/8 section's are big beats, thirds for the eighths),
and a section that crosses a change fails 1bf. The chord grid, counts, cursor,
click, count-in, Lyrics view ("This bar") and Fretboard Animator all count
each section in its own meter (trackMeterAt / pcSecBpb, app/cards.js). A
lesson snippet or a Song Journey page on such a track fails 1ak (they count
one meter). Proof: tools/meter-change-proof.mjs (in 1bf).
