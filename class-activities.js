/* ════════════════════════════════════════════════════════════════════
   Guitar Class — In-Class Activities: the data (window.CLASS_ACTIVITIES). An entry lands undated and hidden; the
   console's date, board, pins, hide, archive and delete (config/class) decide what students see.

   READ ONLY WHAT YOU NEED (this file is ~14,000 lines):
     node tools/ca.mjs ca-62            prints one activity (its lines, numbered)
     node tools/ca.mjs --list           id, first line and title of every activity
   Every field (journey, view, paths, chordVersions, optional, forUnit, listenRounds, library, alsoOnSongs,
   teacherOnly, metronome, chordCharts, card, …), the full SCHEMA and EXIT CHECKS: docs/class-activities-schema.md.
   How the page and the two step renderers work: skill in-class-activities.

   FOUR STEPS — A SOFT RULE (Jonathan, 2026-09-25; made soft 2026-10-01):
   aim for four steps or fewer — usually Learn / Practice pairs ending on an
   open-ended Practice rung. It is a default, not a limit: go past four when
   Jonathan asks for it (ca-21 has six). checks.mjs 1bb prints a reminder
   for every card over four and never fails the push on it.

   LONG TABS PAGE TWO LINES AT A TIME, by default (same day). Every
   class-activity tab longer than two rendered rows shows two rows with
   Previous / Next, and Play tab (or a sibling band snippet) turns the page
   as it plays — CA_TAB_LINES_PER_PAGE / buildPagedTabBody in app.js,
   passed by BOTH renderers. Nothing to write in the data: a tab's own
   `linesPerPage` overrides it, and `linesPerPage: 0` opts one tab out.
   `revealDelay: <seconds>` on a tab is separate and per tab: it hides the
   board while the student reads the step, and drops the Play tab button —
   so leave it OFF any tab whose Play tab is the answer key (ca-21) or the
   only demo of how long a note rings (a Learn step with held notes).

   ids are PERMANENT — never renumber or reuse one. Student completion is
   keyed to the id in Firestore (classActivities: { [id]: true }), same rule
   as skill ids in the module files. An id is `ca-<n>` where n is simply the
   next integer never yet used (max existing + 1) — an authoring counter, not
   a display number.

   RETIRED IDS — never hand these to a new activity: `ca-9` ("Happy Birthday
   — Finish the Song") was pulled from this array on 2026-08-25 when `ca-1`
   was widened to cover the whole song; its steps live on inside `ca-1`, and
   the original is in git history. That makes the counter max-EVER-used + 1,
   NOT max-in-file + 1 — the next new activity is named at the end of this
   paragraph (check the file first). Any student who
   had already ticked `ca-9` keeps a harmless orphan key in Firestore.
   `ca-16` ("Happy Birthday — The A-String Way") went the same way on
   2026-09-16: its steps were merged into `ca-17`, after the A-string note
   names. Same orphan-key story for anyone who had ticked it.
   `ca-47` ("Strum Pattern in Chunks") was merged into `ca-46` as its
   "chunks" path on 2026-11-04 (no student had opened either); `ca-48` is
   "Call the Chord" (2026-11-05); `ca-49` is "Name the Power Chord"
   (2026-11-05); `ca-50` is "Call the Chord: "the cure"" (2026-11-05);
   `ca-51` is the "Perdón Mamá" play-along card (2026-11-09);
   `ca-52` is "Strum Pattern check" (2026-11-14); `ca-53` is "Strum
   Pattern — The Chorus" (2026-11-16); `ca-54` is ""Sweet Child" — Speed
   Up and Memorize It" (2026-11-24; renamed 2026-12-01); `ca-55` is "Echo — Power Chord
   Strums" (2026-11-26); `ca-56` was "Sweet Child O' Mine —
   Memory Fade" (2026-11-26; deleted 2026-12-01 before any student saw it, folded into ca-54: never reuse
   the id); `ca-57` is "Spot the
   Mistake" (2026-11-28); `ca-58` is "Watchtower Strum Pattern"
   (2026-11-30); `ca-59` is the "La Bamba" play-along card (2026-12-01);
   `ca-60` is the "House of the Rising Sun" play-along card (2026-12-01);
   `ca-61` is the "De Colores" play-along card (2026-12-01);
   `ca-62` is the "Let It Be" play-along card (2026-12-01);
   `ca-63` to `ca-84` are the Unit 4 (Open Chords) cards, all 2026-12-03:
   chord shapes and switching (`ca-63`, `ca-64`, `ca-66`, `ca-67`, `ca-68`,
   `ca-72` to `ca-75`), strumming (`ca-65`, `ca-69` to `ca-71`), the
   play-along cards "Cielito Lindo" (`ca-76`), "Stand By Me" (`ca-77`),
   "Bad Moon Rising" (`ca-78`) and "Highway to Hell" (`ca-79`), and Chord
   Switching Speed (`ca-80` to `ca-84`); Finger Gyms 7 to 9 for open chords (`ca-85`
   to `ca-87`, 2026-12-07); "I Was Made For Lovin' You" (`ca-88`, 2026-12-08) and
   "Ain't No Sunshine" (`ca-89`, 2026-12-10); "Open Chords — The Easy F" (`ca-91`, 2026-12-12;
   `ca-90` is the "Just Like Heaven" card, built the same day); "Tuning Simulator" (`ca-92`, 2026-12-12);
   the next new activity is `ca-93`.
   `ca-34` ("Las Mañanitas — A, E7 and D", the chord ladder) was merged into
   `ca-35`, the Las Mañanitas Play Along, as its help ladder on 2026-12-07
   (Jonathan: "combine the two las mananitas songs"); never reuse the id. A
   saved link to it opens ca-35 (CA_MERGED_IDS, app/activities.js), and any
   student who finished it keeps a harmless orphan key, as with ca-9.
   `ca-38`, `ca-44` and `ca-45` (the "Lyrics and Chords" cards of Watchtower,
   "the cure" and Sweet Child) were retired on 2026-12-13 (Jonathan: "let's
   eliminate redundancies"): each was its whole-song card (ca-29, ca-30,
   ca-33) shown as his chord sheet, and those cards' Lyrics/Chords view is the
   same sheet on the same sections. The sheets live on as those views (CARD
   VIEWS, near the end of this file). Never reuse the ids. A saved link to one
   opens its whole-song card (CA_MERGED_IDS), which opens on Lyrics/Chords; a
   student's tick on one stays in Firestore as a harmless orphan key.

   ORDER AND MODULE PLACEMENT LIVE ON THE CONSOLE BOARD, NOT IN THIS FILE
   (2026-09-16). config/class.activityBoard — { id -> { module, pos } },
   written by the two-column Class activities board in teacher.js — decides
   which module an activity sits in, what order the cards come in, and the
   "#N - " prefix students read. An activity with no entry there is BUILT:
   pushed to the site, not placed in the course, invisible to everyone.

   `number` is therefore LEGACY and optional on a new entry. It survives as
   one thing only: the tiebreak that seeds the board the first time, for a
   class that has never had one (see caBoardOrder in app.js). Leave the
   existing values alone, don't bother resequencing them, and don't add one
   to a new activity unless you want it to land somewhere specific in that
   one-time seeding. checks.mjs (1d) no longer requires it or checks it for
   a 1..N run; it still enforces id uniqueness, which is the thing students'
   progress is actually keyed to. Renumbering ids is still the one edit that
   would break saved progress; don't.

   A NUMBER BAKED INTO A TITLE IS A SERIES NUMBER, NOT A COURSE POSITION.
   Some activities come in a named series ("Finger Gym 1", "Finger Gym 2",
   …). That digit counts within the series — the first Finger Gym is Finger
   Gym 1 even when the class meets it as activity #3 — so it does NOT track
   the "#N" the board hands out and does NOT move when the board is
   reordered (Jonathan, 2026-08-20). "#3 - Finger Gym 1" is correct and
   intended; the prefix says where we are in the course, the title says which
   Gym it is.

   What a series DOES have to be is 1..N, with no gaps, duplicates or
   backwards jumps — checks.mjs (1l) groups titles by the words before the
   digit, sorts by NUMERIC ID (a series is authored in order, and ids never
   move), and fails the push if the series digits don't read 1, 2, 3, …, in
   EN and ES separately. Inserting a new Gym in the middle therefore does
   mean retyping the digit in every later Gym's `title` AND `title_es`, and
   chasing any "same as Gym 1" / "del Gimnasio 1" cross-reference in another
   activity's step text.

   RENAMES FROM THE CONSOLE — the teacher can rename an activity from the
   Class activities table, which writes config/class.activityTitles as
   { id -> { en, base } } and shows that name to students immediately, in
   BOTH languages (Jonathan doesn't write Spanish, and a stale correct-Spanish
   name would be worse than a fresh English one). `base` is the shipped title
   the rename was typed against, and the override applies only while
   `title` still equals it. So folding a rename in here — set `title` to the
   new name, write a real `title_es` — expires the override automatically;
   there's no Firestore cleanup step and no way for an old console rename to
   shadow a newly translated title. If you see a name in the console that
   isn't in this file, that's a rename waiting to be folded in. See caTitle()
   in app.js and teacherActivityTitle() in teacher.js.

   ORDERING FROM THE CONSOLE is the board, and there is nothing to fold back
   in here afterwards — unlike a rename, the board IS the record. Drag a card
   between modules or within one, or type over its "#N"; both write
   config/class.activityBoard and students see the new order and numbering
   immediately, in both languages. The old activityNumbers overrides are
   retired: nothing writes them any more and only the one-time board seeding
   still reads them. See caBoardOrder()/caNumber() in app.js and
   teacherMoveActivity() in teacher.js.

   Every display string carries an `_es` twin, same convention as module
   files — rendered through tf(obj, field) in app.js (see the "field on a
   Set/skill/song/etc." comment there). Never ship an English-only string;
   add both in the same edit.

   ════════════════════════════════════════════════════════════════════ */
window.CLASS_ACTIVITIES = [
  {
    id:    'ca-1',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 2,
    title:    'Playing Happy Birthday — The Whole Song',
    title_es: 'Tocando Happy Birthday — La canción completa',
    intro:    'Play all four lines on the low E string: the melody goes up to fret 12 and comes back down.',
    intro_es: 'Toca las cuatro líneas en la cuerda Mi grave: la melodía sube hasta el traste 12 y vuelve a bajar.',
    steps: [
      {
        label:    'Lines 1 and 2',
        label_es: 'Líneas 1 y 2',
        text: 'Play Line 1 into Line 2 four times without stopping.',
        text_es: 'Toca de la Línea 1 a la Línea 2, cuatro veces seguidas, sin detenerte.',
        tab: {
          caption: 'First half · Lines 1 and 2',
          caption_es: 'Primera mitad · Líneas 1 y 2',
          phrases: [
            {
              label: 'Line 1 — "Hap-py birth-day to you"',
              label_es: 'Línea 1 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 5, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44, beats: 2 }
              ]
            },
            {
              label: 'Line 2 — "Hap-py birth-day to you" (the ending climbs higher)',
              label_es: 'Línea 2 — "Hap-py birth-day to you" (el final sube más alto)',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 7, note: 'B',  midi: 47 },
                { string: 'E', fret: 5, note: 'A',  midi: 45, beats: 2 }
              ]
            }
          ]
        },
      },
      {
        label:    'Higher landing marks',
        label_es: 'Marcas más altas',
        text: 'Land on fret 12 and fret 9 without searching for them, three times in a row.',
        text_es: 'Cae en el traste 12 y en el 9 sin andarlos buscando, tres veces seguidas.',
        tab: {
          caption: 'Find the dots · open, 12, 9, 5',
          caption_es: 'Encuentra los puntos · al aire, 12, 9, 5',
          notes: [
            { string: 'E', fret: 0,  note: 'E',  midi: 40 },
            { string: 'E', fret: 12, note: 'E',  midi: 52 },
            { string: 'E', fret: 9,  note: 'C#', midi: 49 },
            { string: 'E', fret: 5,  note: 'A',  midi: 45 }
          ]
        },
      },
      {
        label:    'Line 3',
        label_es: 'Línea 3',
        text: 'Play Line 3, the biggest jump in the song, four times without stopping.',
        text_es: 'Toca la Línea 3, el salto más grande de la canción, cuatro veces seguidas, sin detenerte.',
        tab: {
          caption: 'Line 3 · low E string only',
          caption_es: 'Línea 3 · solo la cuerda Mi grave',
          notes: [
            { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
            { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
            { string: 'E', fret: 12, note: 'E',  midi: 52 },
            { string: 'E', fret: 9,  note: 'C#', midi: 49 },
            { string: 'E', fret: 5,  note: 'A',  midi: 45 },
            { string: 'E', fret: 4,  note: 'G#', midi: 44 },
            { string: 'E', fret: 2,  note: 'F#', midi: 42, beats: 2 }
          ]
        },
      },
      {
        label:    'Line 4',
        label_es: 'Línea 4',
        text: 'Play Line 3 into Line 4 four times without stopping.',
        text_es: 'Toca de la Línea 3 a la Línea 4, cuatro veces seguidas, sin detenerte.',
        tab: {
          caption: 'Line 4 · low E string only',
          caption_es: 'Línea 4 · solo la cuerda Mi grave',
          notes: [
            { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
            { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
            { string: 'E', fret: 9,  note: 'C#', midi: 49 },
            { string: 'E', fret: 5,  note: 'A',  midi: 45 },
            { string: 'E', fret: 7,  note: 'B',  midi: 47 },
            { string: 'E', fret: 5,  note: 'A',  midi: 45, beats: 2 }
          ]
        },
      },
      {
        label:    'The whole song',
        label_es: 'La canción completa',
        text: 'Play the whole song without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca la canción completa sin detenerte y sube el BPM 10 puntos tres veces.',
        tab: {
          // Off the site-wide paging default: the directions say "no stopping
          // in between," so a Next click hidden behind a paged-away Line 3/4
          // would contradict the step's own instruction (2026-09-25 audit).
          linesPerPage: 0,
          caption: 'Whole song · Lines 1–4 · low E string only',
          caption_es: 'Canción completa · Líneas 1–4 · solo la cuerda Mi grave',
          phrases: [
            {
              label: 'Line 1 — "Hap-py birth-day to you"',
              label_es: 'Línea 1 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 5, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44, beats: 2 }
              ]
            },
            {
              label: 'Line 2 — "Hap-py birth-day to you" (the ending climbs higher)',
              label_es: 'Línea 2 — "Hap-py birth-day to you" (el final sube más alto)',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 7, note: 'B',  midi: 47 },
                { string: 'E', fret: 5, note: 'A',  midi: 45, beats: 2 }
              ]
            },
            {
              label: 'Line 3 — "Hap-py birth-day dear ______"',
              label_es: 'Línea 3 — "Hap-py birth-day dear ______"',
              notes: [
                { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 12, note: 'E',  midi: 52 },
                { string: 'E', fret: 9,  note: 'C#', midi: 49 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45 },
                { string: 'E', fret: 4,  note: 'G#', midi: 44 },
                { string: 'E', fret: 2,  note: 'F#', midi: 42, beats: 2 }
              ]
            },
            {
              label: 'Line 4 — "Hap-py birth-day to you"',
              label_es: 'Línea 4 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'E', fret: 9,  note: 'C#', midi: 49 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45 },
                { string: 'E', fret: 7,  note: 'B',  midi: 47 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45, beats: 2 }
              ]
            }
          ]
        },
      },
    ],
  },
  {
    id:    'ca-2',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 3,
    title:    'Finger Gym 1',
    title_es: 'Gimnasio de Dedos 1',
    intro:    'Train three events in the first five frets: the Ladder, the Spider and the Reach.',
    intro_es: 'Entrena tres eventos en los primeros cinco trastes: la Escalera, la Araña y el Estiramiento.',
    steps: [
      {
        label:    'The Ladder',
        label_es: 'La Escalera',
        text: 'Play the Ladder at 50 BPM with no buzz, three times in a row.',
        text_es: 'Toca la Escalera a 50 BPM sin zumbido, tres veces seguidas.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'The Ladder · position 1',
          caption_es: 'La Escalera · posición 1',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 }
          ]
        },
      },
      {
        label:    'The Ladder shift',
        label_es: 'El cambio de la Escalera',
        text: 'Play two full climbs back to back with the one-fret shift, thumb behind the neck.',
        text_es: 'Toca dos subidas completas seguidas con el cambio de un traste, pulgar detrás del mástil.',
        tab: {
          caption: 'The Ladder · with the shift',
          caption_es: 'La Escalera · con el cambio',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 3 },
            { string: 'E', fret: 5, note: 'A',  midi: 45, finger: 4 }
          ]
        },
      },
      {
        label:    'The Spider',
        label_es: 'La Araña',
        text: 'Play the Spider once with every note on the right string, at any speed.',
        text_es: 'Toca la Araña una vez con cada nota en la cuerda correcta, a cualquier velocidad.',
        tab: {
          caption: 'The Spider · cross the strings',
          caption_es: 'La Araña · cruza las cuerdas',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'A', fret: 2, note: 'B',  midi: 47, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'A', fret: 4, note: 'C#', midi: 49, finger: 4 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'A', fret: 3, note: 'C',  midi: 48, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 3 },
            { string: 'A', fret: 5, note: 'D',  midi: 50, finger: 4 }
          ]
        },
      },
      {
        label:    'The Reach',
        label_es: 'El Estiramiento',
        text: 'Reach with your pinky four times in a row, finger 1 down; one fret short counts, and stop if it hurts.',
        text_es: 'Estira el meñique cuatro veces seguidas, dedo 1 abajo; un traste menos cuenta; si duele, detente.',
        tab: {
          caption: 'The Reach · finger 1 stays down',
          caption_es: 'El Estiramiento · el dedo 1 no se levanta',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 }
          ]
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text: 'Play two clean sets in a row (each event 4 times), the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas (cada evento 4 veces), la segunda 10 BPM más rápida.',
      },
    ],
  },
  {
    id:    'ca-3',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 5,
    title:    'Finger Gym 2 — Down the Ladder',
    title_es: 'Gimnasio de Dedos 2 — Bajando la Escalera',
    intro:    'Play the Ladder back down, pinky first, then take it onto all six strings.',
    intro_es: 'Toca la Escalera de bajada, primero el meñique, y después llévala a las seis cuerdas.',
    steps: [
      {
        label:    'Down the Ladder',
        label_es: 'Bajando la Escalera',
        text: 'Play the Ladder backwards at 50 BPM with no buzz, three times in a row.',
        text_es: 'Toca la Escalera al revés a 50 BPM sin zumbido, tres veces seguidas.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'Down the Ladder · pinky leads',
          caption_es: 'Bajando la Escalera · el meñique va primero',
          notes: [
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 }
          ]
        },
      },
      {
        label:    'Up and back',
        label_es: 'Subir y bajar',
        text: 'Climb up and straight back down, the top note once, four times without stopping.',
        text_es: 'Sube y baja de inmediato, la nota de arriba una sola vez, cuatro veces seguidas sin detenerte.',
        tab: {
          caption: 'Up and back · one turnaround',
          caption_es: 'Subir y bajar · una vuelta',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 }
          ]
        },
      },
      {
        label:    'New strings',
        label_es: 'Cuerdas nuevas',
        text: 'Play the same climb on the A string, then the D string, with no buzz, three times in a row.',
        text_es: 'Toca la misma subida en la cuerda La y después en la cuerda Re, sin zumbido, tres veces seguidas.',
        tab: {
          caption: 'A string, then D string',
          caption_es: 'Cuerda La, después cuerda Re',
          notes: [
            { string: 'A', fret: 1, note: 'A#', midi: 46, finger: 1 },
            { string: 'A', fret: 2, note: 'B',  midi: 47, finger: 2 },
            { string: 'A', fret: 3, note: 'C',  midi: 48, finger: 3 },
            { string: 'A', fret: 4, note: 'C#', midi: 49, finger: 4 },
            { string: 'D', fret: 1, note: 'D#', midi: 51, finger: 1 },
            { string: 'D', fret: 2, note: 'E',  midi: 52, finger: 2 },
            { string: 'D', fret: 3, note: 'F',  midi: 53, finger: 3 },
            { string: 'D', fret: 4, note: 'F#', midi: 54, finger: 4 }
          ]
        },
      },
      {
        label:    'Thin strings',
        label_es: 'Cuerdas delgadas',
        text: 'Play the climb on the G, B and high e strings without stopping, at any speed.',
        text_es: 'Toca la subida en las cuerdas Sol, Si y mi aguda sin detenerte, a cualquier velocidad.',
        tab: {
          caption: 'G · B · high e — thin strings buzz easier',
          caption_es: 'Sol · Si · mi aguda — las delgadas zumban más fácil',
          notes: [
            { string: 'G', fret: 1, note: 'G#', midi: 56, finger: 1 },
            { string: 'G', fret: 2, note: 'A',  midi: 57, finger: 2 },
            { string: 'G', fret: 3, note: 'A#', midi: 58, finger: 3 },
            { string: 'G', fret: 4, note: 'B',  midi: 59, finger: 4 },
            { string: 'B', fret: 1, note: 'C',  midi: 60, finger: 1 },
            { string: 'B', fret: 2, note: 'C#', midi: 61, finger: 2 },
            { string: 'B', fret: 3, note: 'D',  midi: 62, finger: 3 },
            { string: 'B', fret: 4, note: 'D#', midi: 63, finger: 4 },
            { string: 'e', fret: 1, note: 'F',  midi: 65, finger: 1 },
            { string: 'e', fret: 2, note: 'F#', midi: 66, finger: 2 },
            { string: 'e', fret: 3, note: 'G',  midi: 67, finger: 3 },
            { string: 'e', fret: 4, note: 'G#', midi: 68, finger: 4 }
          ]
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text: 'Play two clean sets in a row on all six strings, the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas en las seis cuerdas, la segunda 10 BPM más rápida.',
      },
    ],
  },
  {
    id:    'ca-4',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 6,
    title:    'Finger Gym 3 — Up the Neck',
    title_es: 'Gimnasio de Dedos 3 — Subiendo el mástil',
    intro:    'Move the Finger Gym up the neck, where the frets get narrower.',
    intro_es: 'Mueve el Gimnasio de Dedos hacia arriba del mástil, donde los trastes se hacen más angostos.',
    steps: [
      {
        label:    '5th position Ladder',
        label_es: 'Escalera en 5.ª posición',
        text: 'Play the Ladder in 5th position at 50 BPM with no buzz, three times in a row.',
        text_es: 'Toca la Escalera en la 5.ª posición a 50 BPM sin zumbido, tres veces seguidas.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: '5th position · index on the dot',
          caption_es: '5.ª posición · el índice sobre el punto',
          notes: [
            { string: 'E', fret: 5, note: 'A',  midi: 45, finger: 1 },
            { string: 'E', fret: 6, note: 'A#', midi: 46, finger: 2 },
            { string: 'E', fret: 7, note: 'B',  midi: 47, finger: 3 },
            { string: 'E', fret: 8, note: 'C',  midi: 48, finger: 4 }
          ]
        },
      },
      {
        label:    'The shift up',
        label_es: 'El cambio hacia arriba',
        text: 'Play two full climbs back to back with a two-fret shift, thumb behind the neck.',
        text_es: 'Toca dos subidas completas seguidas con un cambio de dos trastes, pulgar detrás del mástil.',
        tab: {
          caption: '5th position into 7th',
          caption_es: 'De la 5.ª posición a la 7.ª',
          notes: [
            { string: 'E', fret: 5,  note: 'A',  midi: 45, finger: 1 },
            { string: 'E', fret: 6,  note: 'A#', midi: 46, finger: 2 },
            { string: 'E', fret: 7,  note: 'B',  midi: 47, finger: 3 },
            { string: 'E', fret: 8,  note: 'C',  midi: 48, finger: 4 },
            { string: 'E', fret: 7,  note: 'B',  midi: 47, finger: 1 },
            { string: 'E', fret: 8,  note: 'C',  midi: 48, finger: 2 },
            { string: 'E', fret: 9,  note: 'C#', midi: 49, finger: 3 },
            { string: 'E', fret: 10, note: 'D',  midi: 50, finger: 4 }
          ]
        },
      },
      {
        label:    'The jump',
        label_es: 'El salto',
        text: 'Land all three jump notes with one finger while looking away, three times out of three.',
        text_es: 'Cae en las tres notas del salto con un solo dedo, sin mirar, tres de tres veces.',
        tab: {
          caption: 'Jump · fret 1 to 5 to 9',
          caption_es: 'Salto · del traste 1 al 5 al 9',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A',  midi: 45, finger: 1 },
            { string: 'E', fret: 9, note: 'C#', midi: 49, finger: 1 }
          ]
        },
      },
      {
        label:    '9th position Ladder',
        label_es: 'Escalera en 9.ª posición',
        text: 'Play the Ladder in 9th position on your fingertips with no buzz, three times in a row.',
        text_es: 'Toca la Escalera en la 9.ª posición sobre las puntas, sin zumbido, tres veces seguidas.',
        tab: {
          caption: '9th position · narrowest frets',
          caption_es: '9.ª posición · los trastes más angostos',
          notes: [
            { string: 'E', fret: 9,  note: 'C#', midi: 49, finger: 1 },
            { string: 'E', fret: 10, note: 'D',  midi: 50, finger: 2 },
            { string: 'E', fret: 11, note: 'D#', midi: 51, finger: 3 },
            { string: 'E', fret: 12, note: 'E',  midi: 52, finger: 4 }
          ]
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text: 'Play two clean sets in a row in 1st, 5th and 9th position, the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas en la 1.ª, 5.ª y 9.ª posición, la segunda 10 BPM más rápida.',
      },
    ],
  },
  {
    id:    'ca-5',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 7,
    title:    'Finger Gym 4 — Fingers Down',
    title_es: 'Gimnasio de Dedos 4 — Dedos abajo',
    intro:    'Keep every finger that has played on the string as you climb.',
    intro_es: 'Deja cada dedo que ya tocó apoyado en la cuerda mientras subes.',
    steps: [
      {
        label:    'Plant as you go',
        label_es: 'Planta y sigue',
        text: 'Climb the tab at 50 BPM with each finger staying down, three times in a row.',
        text_es: 'Sube la tablatura a 50 BPM con cada dedo quedándose abajo, tres veces seguidas.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'Plant as you go · nothing lifts',
          caption_es: 'Planta y sigue · nada se levanta',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 }
          ]
        },
      },
      {
        label:    'Pair 1-3',
        label_es: 'Pareja 1-3',
        text: 'Alternate the two notes with fingers 1 and 3: 8 clean alternations in a row.',
        text_es: 'Alterna las dos notas con los dedos 1 y 3: 8 alternancias limpias seguidas.',
        tab: {
          caption: 'Pair 1-3',
          caption_es: 'Pareja 1-3',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 3, note: 'G', midi: 43, finger: 3 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 3, note: 'G', midi: 43, finger: 3 }
          ]
        },
      },
      {
        label:    'Pair 3-4',
        label_es: 'Pareja 3-4',
        text: 'Alternate fingers 3 and 4 with 1 and 2 held down, 8 in a row with no buzz.',
        text_es: 'Alterna los dedos 3 y 4 con el 1 y el 2 abajo, 8 seguidas sin zumbido.',
        tab: {
          caption: 'Pair 3-4 · the hard one',
          caption_es: 'Pareja 3-4 · la difícil',
          notes: [
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 }
          ]
        },
      },
      {
        label:    'Out of order',
        label_es: 'Fuera de orden',
        text: 'Play fingers 1-3-2-4 in that order four times without stopping.',
        text_es: 'Toca los dedos 1-3-2-4 en ese orden cuatro veces seguidas sin detenerte.',
        tab: {
          caption: 'Out of order · 1-3-2-4',
          caption_es: 'Fuera de orden · 1-3-2-4',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 }
          ]
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text: 'Play 1-3-2-4 on the low E, A and D strings: two clean sets in a row, the second 10 BPM faster.',
        text_es: 'Toca 1-3-2-4 en las cuerdas Mi grave, La y Re: dos series limpias seguidas, la segunda 10 BPM más rápida.',
      },
    ],
  },
  {
    id:    'ca-6',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 8,
    title:    'Finger Gym 5 — The Skip',
    title_es: 'Gimnasio de Dedos 5 — El salto',
    intro:    'Learn two new moves: skip over a string without hitting it, and reach one fret farther.',
    intro_es: 'Aprende dos movimientos nuevos: saltar sobre una cuerda sin tocarla y estirar un traste más allá.',
    steps: [
      {
        label:    'The skip',
        label_es: 'El salto',
        text: 'Jump over the A string at 50 BPM: 8 jumps in a row with the A string silent.',
        text_es: 'Salta por encima de la cuerda La a 50 BPM: 8 saltos seguidos con la cuerda La en silencio.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'The skip · over the A string',
          caption_es: 'El salto · por encima de la cuerda La',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'D', fret: 3, note: 'F', midi: 53, finger: 3 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'D', fret: 3, note: 'F', midi: 53, finger: 3 }
          ]
        },
      },
      {
        label:    'Spider with a skip',
        label_es: 'Araña con salto',
        text: 'Play the Spider with a skip once, every note on the right string, at any speed.',
        text_es: 'Toca una vez la Araña con salto, cada nota en la cuerda correcta, a cualquier velocidad.',
        tab: {
          caption: 'Spider · low E to D, skipping A',
          caption_es: 'Araña · de Mi grave a Re, saltando La',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'D', fret: 2, note: 'E',  midi: 52, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'D', fret: 4, note: 'F#', midi: 54, finger: 4 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'D', fret: 3, note: 'F',  midi: 53, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 3 },
            { string: 'D', fret: 5, note: 'G',  midi: 55, finger: 4 }
          ]
        },
      },
      {
        label:    'The wide Reach',
        label_es: 'El Estiramiento ancho',
        text: 'Reach one fret farther four times in a row, finger 1 down; a fret short counts; stop if it hurts.',
        text_es: 'Estira un traste más cuatro veces seguidas, dedo 1 abajo; un traste menos cuenta; si duele, detente.',
        tab: {
          caption: 'Wide Reach · fret 1 to fret 6',
          caption_es: 'Estiramiento ancho · del traste 1 al 6',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 6, note: 'A#', midi: 46, finger: 4 },
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 6, note: 'A#', midi: 46, finger: 4 }
          ]
        },
      },
      {
        label:    'Reach across strings',
        label_es: 'Estiramiento entre cuerdas',
        text: 'Hold the two notes three frets apart so both ring together, four times in a row.',
        text_es: 'Sostén las dos notas a tres trastes de distancia para que suenen juntas, cuatro veces seguidas.',
        tab: {
          caption: 'Across the strings · both notes ringing',
          caption_es: 'Entre cuerdas · las dos notas suenan',
          notes: [
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'A', fret: 5, note: 'D',  midi: 50, finger: 4 }
          ]
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text: 'Play two clean sets in a row (skip Spider, wide Reach, across strings), the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas: Araña con salto, Estiramiento ancho, entre cuerdas; luego sube 10 BPM.',
      },
    ],
  },
  {
    id:    'ca-7',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 9,
    title:    'Finger Gym 6 — The Meet',
    title_es: 'Gimnasio de Dedos 6 — La competencia',
    intro:    'Play the Ladder, the Spider and the Reach back to back at the fastest tempo you can keep clean.',
    intro_es: 'Toca la Escalera, la Araña y el Estiramiento seguidos, al tempo más rápido que puedas mantener limpio.',
    steps: [
      {
        label:    'Warm-up',
        label_es: 'Calentamiento',
        text: 'Warm up the Ladder at 50 BPM: two clean climbs in a row with no buzz.',
        text_es: 'Calienta la Escalera a 50 BPM: dos subidas limpias seguidas, sin zumbido.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'Warm-up · Ladder with the shift',
          caption_es: 'Calentamiento · Escalera con el cambio',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 4 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 3 },
            { string: 'E', fret: 5, note: 'A',  midi: 45, finger: 4 }
          ]
        },
      },
      {
        label:    'Spider, faster each time',
        label_es: 'Araña, más rápido cada vez',
        text: 'Play the Spider at 50 BPM, then once cleanly at 60 BPM.',
        text_es: 'Toca la Araña a 50 BPM y después una pasada limpia a 60 BPM.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption: 'Spider · faster each clean pass',
          caption_es: 'Araña · más rápido con cada pasada limpia',
          notes: [
            { string: 'E', fret: 1, note: 'F',  midi: 41, finger: 1 },
            { string: 'A', fret: 2, note: 'B',  midi: 47, finger: 2 },
            { string: 'E', fret: 3, note: 'G',  midi: 43, finger: 3 },
            { string: 'A', fret: 4, note: 'C#', midi: 49, finger: 4 },
            { string: 'E', fret: 2, note: 'F#', midi: 42, finger: 1 },
            { string: 'A', fret: 3, note: 'C',  midi: 48, finger: 2 },
            { string: 'E', fret: 4, note: 'G#', midi: 44, finger: 3 },
            { string: 'A', fret: 5, note: 'D',  midi: 50, finger: 4 }
          ]
        },
      },
      {
        label:    'Reach endurance',
        label_es: 'Resistencia en el Estiramiento',
        text: 'Reach 8 times without stopping and without lifting finger 1; stop if it hurts.',
        text_es: 'Estira 8 veces sin detenerte y sin levantar el dedo 1; si duele, detente.',
        tab: {
          caption: 'Reach endurance · eight in a row',
          caption_es: 'Resistencia · ocho seguidos',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 },
            { string: 'E', fret: 1, note: 'F', midi: 41, finger: 1 },
            { string: 'E', fret: 5, note: 'A', midi: 45, finger: 4 }
          ]
        },
      },
      {
        label:    'Full circuit, twice',
        label_es: 'Circuito completo, dos veces',
        text: 'Play the whole circuit two times back to back without putting the guitar down.',
        text_es: 'Toca el circuito completo dos veces seguidas, sin bajar la guitarra entre series.',
      },
      {
        label:    'Top speed',
        label_es: 'Velocidad máxima',
        text: 'Play a clean set at least 10 BPM faster than you started, then keep raising it.',
        text_es: 'Toca una serie limpia por lo menos 10 BPM más rápida que donde empezaste, y sigue subiendo.',
      },
    ],
  },
  {
    id:    'ca-8',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 1,
    title:    'Happy Birthday — First Notes',
    title_es: 'Happy Birthday — Primeras notas',
    intro:    'Press one string down: the dots on the neck show you where to land.',
    intro_es: 'Pisa una cuerda: los puntos del mástil te muestran dónde caer.',
    steps: [
      {
        label:    'Land on fret 5',
        label_es: 'Cae en el traste 5',
        text: 'Land on fret 5 of the low E string just behind the fret, ringing clean, three times in a row.',
        text_es: 'Cae en el traste 5 de la cuerda Mi grave justo detrás del traste, limpio, tres veces seguidas.',
        tab: {
          caption: 'Open E → fret 5 · land on the dot',
          caption_es: 'Mi al aire → traste 5 · cae en el punto',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
      },
      {
        label:    'The first four notes',
        label_es: 'Las primeras cuatro notas',
        text: 'Play open, open, fret 2, open, saying “Hap-py birth-day,” three times in a row.',
        text_es: 'Toca al aire, al aire, traste 2, al aire, diciendo “Hap-py birth-day”, tres veces seguidas.',
        tab: {
          caption: '"Hap-py birth-day" — the first four notes',
          caption_es: '"Hap-py birth-day" — las primeras cuatro notas',
          notes: [
            { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
            { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
            { string: 'E', fret: 2, note: 'F#', midi: 42 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 }
          ]
        },
      },
      {
        label:    'The first line',
        label_es: 'La primera línea',
        text: 'Play the first line, six notes, saying the words, three times in a row.',
        text_es: 'Toca la primera línea, seis notas, diciendo las palabras, tres veces seguidas.',
        tab: {
          caption: 'Line 1 · all on the low E string',
          caption_es: 'Línea 1 · todo en la cuerda Mi grave',
          phrases: [
            {
              label: '"Hap-py birth-day to you"',
              label_es: '"Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 5, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44, beats: 2 }
              ]
            }
          ]
        },
      },
      {
        label:    'Keep going',
        label_es: 'Sigue',
        text: 'Play with the Metro tool at 60 BPM and raise it by 10 twice without stopping.',
        text_es: 'Toca con la herramienta Metro a 60 BPM y súbela 10 puntos dos veces sin detenerte.',
      },
    ],
  },
  /* Seven Nation Army riff, the Song Journey's Layer 2 line as a class day.
     REBUILT 2026-09-27 as a PRACTICE CARD (view:'card' — see CARD in the schema doc),
     the second one after ca-18: one screen with the riff's tab, driven note
     by note by one Play song button over the band, two checks (four laps on
     Slower, four on Normal) and a Level up. The loop is the band's first 24
     bars — the intro and verse 1, twelve laps of the 2-bar riff, stopping
     where the first G – A comes in at bar 25 (Jonathan, 2026-10-07: it was
     the 8-bar intro alone, four laps, and came round too soon to practise
     with). The card shows the riff once with a "Lap 1 of 12" badge; its
     uneven rhythm (beats) is followed as written. The checks still ask for
     four laps.
     The first three old steps stay as the help ladder — the two halves and
     the rhythm demo, unchanged; the 80 BPM step and the band step became the
     checks. The help ladder itself was removed 2026-10-07.
     RIFF TIMING (2026-10-13): G, E and D are a quarter-note TRIPLET across
     beats 3 and 4 (2/3 of a beat each), not dotted eighths (0.75 · 0.75 ·
     0.5). Measured off the full mix on the beat map, every riff lap of the
     whole song: with the dotted-eighth reading the highlight lit D about
     110 ms (a quarter of a beat) after the record played it; as a triplet
     G, E and D each land within about 30 ms. The same 2/3 is in ca-10,
     ca-25 and ca-31 — change all three together. */
  {
    id:    'ca-10',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    number: 10,
    title:    'Seven Nation Army — The Riff',
    title_es: 'Seven Nation Army — El riff',
    intro:    'Play the Seven Nation Army riff with the song.',
    intro_es: 'Toca el riff de Seven Nation Army con la canción.',
    card: {
      track: 'seven-nation-army',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest (80) / Slower (100) / Slow (~112) / Normal (123) — Jonathan, 2026-09-29
      caption:    'The riff · A string · 2 bars',
      caption_es: 'El riff · cuerda La · 2 compases',
      directions:    'Play the riff four times with the band without stopping, your notes in time with the drums.',
      directions_es: 'Toca el riff cuatro veces con la banda sin detenerte, tus notas a tiempo con la batería.',
      sections: [
        {
          label: 'The riff', label_es: 'El riff',
          caption: 'The riff — E E G E D C B', caption_es: 'El riff — E E G E D C B',
          fromBar: 1, bars: 2, reps: 12,   // intro + verse 1, up to the first G – A (bar 25) — Jonathan, 2026-10-07
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'The riff, slower', label_es: 'El riff, más lento',
          text:    'Play the riff four times with the song without stopping.',
          text_es: 'Toca el riff cuatro veces con la canción, sin detenerte.' },
        { label: 'The riff on Normal', label_es: 'El riff en Normal',
          text:    'Slide the speed to Normal and play the riff four times with the song without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca el riff cuatro veces con la canción, sin detenerte.' },
        { levelUp: true,
          card: 'ca-25',    // its button opens the whole-song card, not the Song Journey page (Jonathan, 2026-10-06)
          text:    'Play the whole song on the Whole Song card.',
          text_es: 'Toca la canción completa en la tarjeta de La canción completa.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  {
    id:    'ca-11',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 4,
    title:    'Notes on the Low E String',
    title_es: 'Notas en la cuerda Mi grave',
    intro:    'Learn the names of the notes on the low E string, from open E to fret 12.',
    intro_es: 'Aprende los nombres de las notas de la cuerda Mi grave, desde E al aire hasta el traste 12.',
    steps: [
      {
        label:    'The dot notes',
        label_es: 'Las notas de los puntos',
        text: 'Play E, G, A and B at the dots, saying each name out loud, three times through.',
        text_es: 'Toca E, G, A y B en los puntos, diciendo cada nombre en voz alta, tres veces seguidas.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'The dot notes · E G A B',
          caption_es: 'Las notas de los puntos · E G A B',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 7, note: 'B', midi: 47 }
          ]
        },
      },
      {
        label:    'Fill in the row',
        label_es: 'Completa la fila',
        text: 'Play E F G A B C D E and back, saying every name out loud, three times through.',
        text_es: 'Toca E F G A B C D E y de regreso, cada nombre en voz alta, tres veces seguidas.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'E to E · up and back',
          caption_es: 'De E a E · subir y bajar',
          phrases: [
            {
              label: 'Going up',
              label_es: 'Subiendo',
              notes: [
                { string: 'E', fret: 0,  note: 'E', midi: 40 },
                { string: 'E', fret: 1,  note: 'F', midi: 41 },
                { string: 'E', fret: 3,  note: 'G', midi: 43 },
                { string: 'E', fret: 5,  note: 'A', midi: 45 },
                { string: 'E', fret: 7,  note: 'B', midi: 47 },
                { string: 'E', fret: 8,  note: 'C', midi: 48 },
                { string: 'E', fret: 10, note: 'D', midi: 50 },
                { string: 'E', fret: 12, note: 'E', midi: 52 }
              ]
            },
            {
              label: 'Coming down',
              label_es: 'Bajando',
              notes: [
                { string: 'E', fret: 12, note: 'E', midi: 52 },
                { string: 'E', fret: 10, note: 'D', midi: 50 },
                { string: 'E', fret: 8,  note: 'C', midi: 48 },
                { string: 'E', fret: 7,  note: 'B', midi: 47 },
                { string: 'E', fret: 5,  note: 'A', midi: 45 },
                { string: 'E', fret: 3,  note: 'G', midi: 43 },
                { string: 'E', fret: 1,  note: 'F', midi: 41 },
                { string: 'E', fret: 0,  note: 'E', midi: 40 }
              ]
            }
          ]
        },
      },
      {
        label:    'Name the fret',
        label_es: 'Di la nota',
        text:    'Get 7 of 10 on your first pass, then try for 9 of 10.',
        text_es: 'Saca 7 de 10 en tu primera pasada y después intenta sacar 9 de 10.',
        drill: { type: 'shuffle', string: 'lowE', maxFret: 12, rounds: 10, seconds: 8, pile: 'naturals' },
      },
      {
        label:    'Find the note',
        label_es: 'Encuentra la nota',
        text: 'Find five notes in a row on the low E string without looking at a tab.',
        text_es: 'Encuentra cinco notas seguidas en la cuerda Mi grave sin mirar la tablatura.',
        drill: { type: 'deck', deck: 'naturals-lowE' },
      },
      {
        label:    'Keep going',
        label_es: 'Sigue',
        text: 'Play the notes up and back, one per beat, from 20 BPM up to 40, adding 5 each clean pass.',
        text_es: 'Toca las notas subiendo y bajando, una por tiempo, de 20 BPM hasta 40, sumando 5 en cada pasada limpia.',
      },
    ],
  },
  /* The A-string twin of ca-11 (Notes on the Low E String), same ladder —
     dot notes, the full row, name-the-fret quiz, find-the-note deck —
     then Happy Birthday the A-string way as the musical half. That second
     half was its own activity, ca-16 ("Happy Birthday — The A-String Way"),
     until 2026-09-16, when the two were merged into this one card: names
     first, song second. ca-17 kept its id (ca-16 is retired — see RETIRED
     IDS) so a student who had only ticked ca-16 still meets the note names. */
  {
    id:    'ca-17',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 13,
    title:    'Notes on the A String, Then Happy Birthday',
    title_es: 'Notas en la cuerda La, y luego Happy Birthday',
    intro:    'Learn the note names on the A string, then play Happy Birthday a second way.',
    intro_es: 'Aprende los nombres de las notas de la cuerda La y después toca Happy Birthday de una segunda forma.',
    steps: [
      {
        label:    'Learn the notes',
        label_es: 'Aprende las notas',
        text: 'Play the A-string notes, saying each name out loud, three times through.',
        text_es: 'Toca las notas de la cuerda La diciendo cada nombre en voz alta, tres veces completas.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          // Off the site-wide paging default: "three times through" means all
          // three phrases, and there's no Play tab/snippet syncing a page turn
          // — paging would hide "Coming down" behind an unmentioned Next
          // (2026-09-25 audit).
          linesPerPage: 0,
          caption: 'The dot notes, then A to A, up and back',
          caption_es: 'Las notas de los puntos, y después de A a A, subiendo y bajando',
          phrases: [
            {
              label: 'Dot notes — A C D E',
              label_es: 'Notas de los puntos — A C D E',
              notes: [
                { string: 'A', fret: 0, note: 'A', midi: 45 },
                { string: 'A', fret: 3, note: 'C', midi: 48 },
                { string: 'A', fret: 5, note: 'D', midi: 50 },
                { string: 'A', fret: 7, note: 'E', midi: 52 }
              ]
            },
            {
              label: 'Going up',
              label_es: 'Subiendo',
              notes: [
                { string: 'A', fret: 0,  note: 'A', midi: 45 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 12, note: 'A', midi: 57 }
              ]
            },
            {
              label: 'Coming down',
              label_es: 'Bajando',
              notes: [
                { string: 'A', fret: 12, note: 'A', midi: 57 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 0,  note: 'A', midi: 45 }
              ]
            }
          ]
        },
      },
      {
        label:    'Name the fret',
        label_es: 'Di la nota',
        text:    'Get 7 of 10 on your first pass, then try for 9 of 10.',
        text_es: 'Saca 7 de 10 en tu primera pasada y después intenta sacar 9 de 10.',
        drill: { type: 'shuffle', string: 'A', maxFret: 12, rounds: 10, seconds: 8, pile: 'naturals' },
      },
      {
        label:    'Find the note',
        label_es: 'Encuentra la nota',
        text: 'Find five notes in a row on the A string without looking at a tab.',
        text_es: 'Encuentra cinco notas seguidas en la cuerda La sin mirar la tablatura.',
        drill: { type: 'deck', deck: 'naturals-A' },
      },
      {
        label:    'Cross the strings',
        label_es: 'Cruza las cuerdas',
        text: 'Pluck the open low E, then the open A, one string per pluck, three times in a row.',
        text_es: 'Pulsa la cuerda Mi grave y la cuerda La al aire, una cuerda por pulsación, tres veces seguidas.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'String crossing · open strings only',
          caption_es: 'Cruce de cuerdas · solo cuerdas al aire',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'A', fret: 0, note: 'A', midi: 45 }
          ]
        },
      },
      {
        label:    'Lines 3 and 4',
        label_es: 'Líneas 3 y 4',
        text: 'Play Line 3 into Line 4 on the A string three times without stopping.',
        text_es: 'Toca de la Línea 3 a la Línea 4 en la cuerda La, tres veces seguidas, sin detenerte.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'Second half · the A-string way',
          caption_es: 'Segunda mitad · la versión con la cuerda La',
          phrases: [
            {
              label: 'Line 3 — "Hap-py birth-day dear ______"',
              label_es: 'Línea 3 — "Hap-py birth-day dear ______"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'A', fret: 7, note: 'E',  midi: 52 },
                { string: 'A', fret: 4, note: 'C#', midi: 49 },
                { string: 'A', fret: 0, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44 },
                { string: 'E', fret: 2, note: 'F#', midi: 42, beats: 2 }
              ]
            },
            {
              label: 'Line 4 — "Hap-py birth-day to you"',
              label_es: 'Línea 4 — "Hap-py birth-day to you"',
              notes: [
                { string: 'A', fret: 5, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'A', fret: 5, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'A', fret: 4, note: 'C#', midi: 49 },
                { string: 'A', fret: 0, note: 'A',  midi: 45 },
                { string: 'A', fret: 2, note: 'B',  midi: 47 },
                { string: 'A', fret: 0, note: 'A',  midi: 45, beats: 2 }
              ]
            }
          ]
        },
      },
      {
        label:    'The whole song',
        label_es: 'La canción completa',
        text: 'Play the whole song the A-string way from 20 up to 40 BPM, naming each A-string note.',
        text_es: 'Toca la canción en la versión con la cuerda La, de 20 a 40 BPM, nombrando cada nota de la cuerda La.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          // Off the site-wide paging default, same reason as ca-1's whole-song
          // step: "the whole song without stopping" can't have a Next click
          // hidden between Line 2 and Line 3.
          linesPerPage: 0,
          caption: 'Whole song · Lines 1–4 · low E and A strings',
          caption_es: 'Canción completa · Líneas 1–4 · cuerdas Mi grave y La',
          phrases: [
            {
              label: 'Line 1 — "Hap-py birth-day to you"',
              label_es: 'Línea 1 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 5, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44, beats: 2 }
              ]
            },
            {
              label: 'Line 2 — "Hap-py birth-day to you" (the ending climbs higher)',
              label_es: 'Línea 2 — "Hap-py birth-day to you" (el final sube más alto)',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 7, note: 'B',  midi: 47 },
                { string: 'E', fret: 5, note: 'A',  midi: 45, beats: 2 }
              ]
            },
            {
              label: 'Line 3 — "Hap-py birth-day dear ______"',
              label_es: 'Línea 3 — "Hap-py birth-day dear ______"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'A', fret: 7, note: 'E',  midi: 52 },
                { string: 'A', fret: 4, note: 'C#', midi: 49 },
                { string: 'A', fret: 0, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44 },
                { string: 'E', fret: 2, note: 'F#', midi: 42, beats: 2 }
              ]
            },
            {
              label: 'Line 4 — "Hap-py birth-day to you"',
              label_es: 'Línea 4 — "Hap-py birth-day to you"',
              notes: [
                { string: 'A', fret: 5, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'A', fret: 5, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'A', fret: 4, note: 'C#', midi: 49 },
                { string: 'A', fret: 0, note: 'A',  midi: 45 },
                { string: 'A', fret: 2, note: 'B',  midi: 47 },
                { string: 'A', fret: 0, note: 'A',  midi: 45, beats: 2 }
              ]
            }
          ]
        },
      },
    ],
  },
  /* A-string memory practice (Jonathan, 2026-09-27): the follow-up to ca-17,
     which introduces the A-string names. Four steps — a short review with
     the tab player, the natural-note deck, a play-along up and back at 20
     BPM, then a skip-a-note play-along that climbs to 40 BPM. All three
     note activities (ca-11, ca-17, ca-22) start at 20 BPM and their directions
     stop at 40, like ca-23 (Jonathan, 2026-10-19). The sliders go to 80
     (2026-11-02): a student who wants it faster drags it there.
     Technique ladder: one pass in order, recall with no tab, in time with
     the player, out of order in time. ca-17 is untouched. */
  {
    id:    'ca-22',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'A String Notes — Cards and Play-Along',
    title_es: 'Notas de la cuerda La — Cartas y tocar a la par',
    intro:    'Practice the note names on the A string until you know each one without looking.',
    intro_es: 'Practica los nombres de las notas de la cuerda La hasta saber cada uno sin mirar.',
    steps: [
      {
        label:    'Learn — Review the names',
        label_es: 'Aprende — Repasa los nombres',
        text: 'Press Play tab and say each name out loud as it plays.',
        text_es: 'Presiona Tocar el tab y di cada nombre en voz alta mientras suena.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'A to A · going up',
          caption_es: 'De A a A · subiendo',
          notes: [
            { string: 'A', fret: 0,  note: 'A', midi: 45 },
            { string: 'A', fret: 2,  note: 'B', midi: 47 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 7,  note: 'E', midi: 52 },
            { string: 'A', fret: 8,  note: 'F', midi: 53 },
            { string: 'A', fret: 10, note: 'G', midi: 55 },
            { string: 'A', fret: 12, note: 'A', midi: 57 }
          ]
        },
      },
      {
        label:    'Practice — Deal a card',
        label_es: 'Practica — Reparte una carta',
        text: 'Find all 7 notes on the A string on the first deal, with no buzz.',
        text_es: 'Encuentra las 7 notas en la cuerda La en el primer reparto, sin zumbido.',
        drill: { type: 'deck', deck: 'naturals-A' },
      },
      {
        label:    'Practice — Play along',
        label_es: 'Practica — Toca a la par',
        text: 'Play along up and back twice with the player, saying each name, no missed notes.',
        text_es: 'Toca a la par subiendo y bajando dos veces con el reproductor, diciendo cada nombre, sin notas perdidas.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'A to A · up and back',
          caption_es: 'De A a A · subiendo y bajando',
          phrases: [
            {
              label: 'Going up',
              label_es: 'Subiendo',
              notes: [
                { string: 'A', fret: 0,  note: 'A', midi: 45 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 12, note: 'A', midi: 57 }
              ]
            },
            {
              label: 'Coming down',
              label_es: 'Bajando',
              notes: [
                { string: 'A', fret: 12, note: 'A', midi: 57 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 0,  note: 'A', midi: 45 }
              ]
            }
          ]
        },
      },
      {
        label:    'Practice — Skip a note',
        label_es: 'Practica — Salta una nota',
        text: 'Play one clean pass at 20 BPM, saying the next name before each jump, then raise it to 40.',
        text_es: 'Toca una pasada limpia a 20 BPM, diciendo el siguiente nombre antes de cada salto, y súbela hasta 40.',
        tab: {
          bpm: 20, minBpm: 20, maxBpm: 80,   // slider 20–80; the directions stop at 40, past that is the student's choice (Jonathan, 2026-11-02)
          caption: 'Skip a note · A to A, up and back',
          caption_es: 'Salta una nota · de A a A, subiendo y bajando',
          phrases: [
            {
              label: 'Skipping up',
              label_es: 'Saltando hacia arriba',
              notes: [
                { string: 'A', fret: 0,  note: 'A', midi: 45 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 12, note: 'A', midi: 57 }
              ]
            },
            {
              label: 'Skipping down',
              label_es: 'Saltando hacia abajo',
              notes: [
                { string: 'A', fret: 12, note: 'A', midi: 57 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 10, note: 'G', midi: 55 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 8,  note: 'F', midi: 53 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 7,  note: 'E', midi: 52 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 5,  note: 'D', midi: 50 },
                { string: 'A', fret: 2,  note: 'B', midi: 47 },
                { string: 'A', fret: 3,  note: 'C', midi: 48 },
                { string: 'A', fret: 0,  note: 'A', midi: 45 }
              ]
            }
          ]
        },
      },
    ],
  },
  {
    id:    'ca-12',
    view:  'focus',   // one step at a time — see VIEW in the schema doc (added 2026-10-01)
    number: 11,
    title:    'Sub Day Circuit',
    title_es: 'Circuito para el día con suplente',
    intro:    'Do six stops on your own, in order: you have done all of them before.',
    intro_es: 'Haz seis paradas por tu cuenta, en orden: ya has hecho todas antes.',
    steps: [
      {
        label:    'Name the fret',
        label_es: 'Di la nota',
        text:    'Get 7 of 10 on your first pass, then try for 9 of 10.',
        text_es: 'Saca 7 de 10 en tu primera pasada y después intenta sacar 9 de 10.',
        drill: { type: 'shuffle', string: 'lowE', maxFret: 12, rounds: 10, seconds: 8, pile: 'naturals' },
      },
      {
        label:    'Find the note',
        label_es: 'Encuentra la nota',
        text: 'Find five notes in a row on the low E string without looking at a tab.',
        text_es: 'Encuentra cinco notas seguidas en la cuerda Mi grave sin mirar la tablatura.',
        drill: { type: 'deck', deck: 'naturals-lowE' },
      },
      {
        label:    'Tune it back',
        label_es: 'Vuelve a afinar',
        text: 'Loosen the low E string half a turn and tune it back to E in green within 1:00, never tightening past E.',
        text_es: 'Afloja la cuerda Mi grave media vuelta y súbela a E en verde dentro de 1:00, sin apretar de más.',
      },
      {
        label:    'Play it from memory',
        label_es: 'Tócala de memoria',
        text: 'Cover the screen and play all four lines of Happy Birthday from memory without stopping.',
        text_es: 'Tapa la pantalla y toca las cuatro líneas de Happy Birthday de memoria, sin detenerte.',
        tab: {
          caption: 'Whole song · Lines 1–4 · low E string only',
          caption_es: 'Canción completa · Líneas 1–4 · solo la cuerda Mi grave',
          linesPerPage: 0,
          phrases: [
            {
              label: 'Line 1 — "Hap-py birth-day to you"',
              label_es: 'Línea 1 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 5, note: 'A',  midi: 45 },
                { string: 'E', fret: 4, note: 'G#', midi: 44, beats: 2 }
              ]
            },
            {
              label: 'Line 2 — "Hap-py birth-day to you" (the ending climbs higher)',
              label_es: 'Línea 2 — "Hap-py birth-day to you" (el final sube más alto)',
              notes: [
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0, note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 2, note: 'F#', midi: 42 },
                { string: 'E', fret: 0, note: 'E',  midi: 40 },
                { string: 'E', fret: 7, note: 'B',  midi: 47 },
                { string: 'E', fret: 5, note: 'A',  midi: 45, beats: 2 }
              ]
            },
            {
              label: 'Line 3 — "Hap-py birth-day dear ______"',
              label_es: 'Línea 3 — "Hap-py birth-day dear ______"',
              notes: [
                { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 0,  note: 'E',  midi: 40, beats: 0.5 },
                { string: 'E', fret: 12, note: 'E',  midi: 52 },
                { string: 'E', fret: 9,  note: 'C#', midi: 49 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45 },
                { string: 'E', fret: 4,  note: 'G#', midi: 44 },
                { string: 'E', fret: 2,  note: 'F#', midi: 42, beats: 2 }
              ]
            },
            {
              label: 'Line 4 — "Hap-py birth-day to you"',
              label_es: 'Línea 4 — "Hap-py birth-day to you"',
              notes: [
                { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'E', fret: 10, note: 'D',  midi: 50, beats: 0.5 },
                { string: 'E', fret: 9,  note: 'C#', midi: 49 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45 },
                { string: 'E', fret: 7,  note: 'B',  midi: 47 },
                { string: 'E', fret: 5,  note: 'A',  midi: 45, beats: 2 }
              ]
            }
          ]
        },
      },
      {
        label:    'Clean it up',
        label_es: 'Límpiala',
        text: 'Play Happy Birthday from memory once more with no buzz and no extra string.',
        text_es: 'Toca Happy Birthday de memoria una vez más, sin zumbido y sin cuerda de más.',
      },
      {
        label:    'Keep going',
        label_es: 'Sigue',
        text: 'Play Happy Birthday from memory with the Metro tool from 60 BPM, adding 10 BPM each clean pass.',
        text_es: 'Toca Happy Birthday de memoria con la herramienta Metro desde 60 BPM y súbele 10 en cada pasada limpia.',
      },
    ],
  },
  /* "the cure" intro and verse on the low E string alone — A at fret 5, C at
     fret 8, F at fret 1 — the first "the cure" class day. ca-19 then moves
     the verse onto two strings and ca-18 adds the chorus.
     REBUILT 2026-10-01 as a PRACTICE CARD (view:'card' — see CARD in the schema doc),
     the ca-18 model (Jonathan: that format "works much better for
     students"). Was five ladder steps with numbered lists. Same notes and
     the same record bars as the old snippets: intro 1–4, verse 5–12 played
     twice (5–20, shown once with a "Verse 1 of 2" badge). The old intro /
     verse / intro-into-verse steps became the three checks; a help ladder
     (a Learn step for the three spots and the hand-shift drill) followed
     until 2026-10-07, when every help ladder was removed. Completion is
     keyed to the id, so nobody's saved progress moves. */
  {
    id:    'ca-13',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    number: 12,
    title:    '"the cure" — Intro and Verse on the Low E',
    title_es: '"the cure" — Intro y estrofa en la cuerda Mi grave',
    intro:    'Play the intro and verse of "the cure" on the low E string with the band.',
    intro_es: 'Toca la intro y la estrofa de "the cure" en la cuerda Mi grave con la banda.',
    card: {
      track: 'the-cure',
      slowest: true,    // Slowest / Slower / Slow / Normal — like ca-18 and ca-10
      caption:    'Intro and verse · low E string · 4 plucks per note',
      caption_es: 'Intro y estrofa · cuerda Mi grave · 4 pulsaciones por nota',
      directions:    'Play the intro and 2 verses with the band without stopping, each pluck on the beat.',
      directions_es: 'Toca la intro y las 2 estrofas con la banda sin detenerte, cada pulsación en el tiempo.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A C A C', caption_es: 'Intro — A C A C',
          fromBar: 1, bars: 4,
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 }
          ]
        },
        {
          label: '2 Verses', label_es: '2 estrofas',
          caption: '2 Verses — A C A C, F C F C', caption_es: '2 estrofas — A C A C, F C F C',
          fromBar: 5, bars: 8, reps: 2,
          repLabel: 'Verse', repLabel_es: 'Estrofa',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 8, note: 'C', midi: 48 }
          ]
        }
      ],
      checks: [
        { label: 'Intro', label_es: 'Intro',
          text:    'Play the intro with the song without stopping.',
          text_es: 'Toca la intro con la canción, sin detenerte.' },
        { label: '2 verses', label_es: '2 estrofas',
          text:    'Tap 2 Verses and play both verses with the song without stopping.',
          text_es: 'Pulsa «2 estrofas» y toca las 2 estrofas con la canción, sin detenerte.' },
        { label: 'Intro and 2 verses', label_es: 'Intro y 2 estrofas',
          text:    'Play the intro and 2 verses with the song without stopping.',
          text_es: 'Toca la intro y las 2 estrofas con la canción, sin detenerte.' },
        { levelUp: true,
          card: 'ca-24',    // its button opens the whole-song card, not the Song Journey page (Jonathan, 2026-10-06)
          text:    'Play the intro and 2 verses at Normal, then the whole song on the Whole Song card.',
          text_es: 'Toca la intro y las 2 estrofas en «Normal» y luego la tarjeta de La canción completa.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Day 17: "the cure" verse moved from the low E (ca-13's A · C · F on
     frets 5 · 8 · 1) onto two strings, the hand parked in frets 1–5. It
     shares a day with ca-17 (Notes on the A String). ca-18, the next class
     day, re-teaches this and adds the chorus; the overlap is intended
     (Jonathan, 2026-09-16).
     REBUILT 2026-10-01 as a PRACTICE CARD (view:'card' — see CARD in the schema doc),
     the ca-18 model. Was six ladder steps. The card is ca-18's intro and
     verses exactly (the intro is the verse's own A C A C, so nothing new is
     asked); the chorus stays new on ca-18. Its help ladder (the old A·C
     Learn and Practice steps and the F·C Practice step) was removed
     2026-10-07 with every other help ladder. Completion is keyed to the
     id. */
  {
    id:    'ca-19',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    number: 14,
    title:    '"the cure" — The Verse on Two Strings',
    title_es: '"the cure" — La estrofa en dos cuerdas',
    intro:    'Play the verse of "the cure" with C on the A string, fret 3, inside the first five frets.',
    intro_es: 'Toca la estrofa de "the cure" con el C en la cuerda La, traste 3, dentro de los primeros cinco trastes.',
    card: {
      track: 'the-cure',
      slowest: true,    // Slowest / Slower / Slow / Normal — like ca-18 and ca-10
      caption:    'Intro and verse · two strings · 4 plucks per note',
      caption_es: 'Intro y estrofa · dos cuerdas · 4 pulsaciones por nota',
      directions:    'Play the intro and 2 verses with the band without stopping, each pluck on the beat.',
      directions_es: 'Toca la intro y las 2 estrofas con la banda sin detenerte, cada pulsación en el tiempo.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A C A C', caption_es: 'Intro — A C A C',
          fromBar: 1, bars: 4,
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 }
          ]
        },
        {
          label: '2 Verses', label_es: '2 estrofas',
          caption: '2 Verses — A C A C, F C F C', caption_es: '2 estrofas — A C A C, F C F C',
          fromBar: 5, bars: 8, reps: 2,
          repLabel: 'Verse', repLabel_es: 'Estrofa',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 3, note: 'C', midi: 48 }
          ]
        }
      ],
      checks: [
        { label: 'Intro', label_es: 'Intro',
          text:    'Play the intro with the song without stopping.',
          text_es: 'Toca la intro con la canción, sin detenerte.' },
        { label: '2 verses', label_es: '2 estrofas',
          text:    'Tap 2 Verses and play both verses with the song without stopping.',
          text_es: 'Pulsa «2 estrofas» y toca las 2 estrofas con la canción, sin detenerte.' },
        { label: 'Intro and 2 verses', label_es: 'Intro y 2 estrofas',
          text:    'Play the intro and 2 verses with the song without stopping.',
          text_es: 'Toca la intro y las 2 estrofas con la canción, sin detenerte.' },
        { levelUp: true,
          card: 'ca-24',    // its button opens the whole-song card, not the Song Journey page (Jonathan, 2026-10-06)
          text:    'Play the intro and 2 verses at Normal, then the whole song on the Whole Song card.',
          text_es: 'Toca la intro y las 2 estrofas en «Normal» y luego la tarjeta de La canción completa.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Luna" bass roots, the Song Journey's Layer 2 line as a class day: F on
     the low E at fret 1 and the open A string, two bars each, one pluck per
     bar in the 6/8 felt-in-2 pulse (Jonathan's Moises chord chart,
     2026-09-23). The bass reads F F A A all the way through the record.
     REBUILT 2026-10-01 as a PRACTICE CARD (view:'card' — see CARD in the schema doc),
     the ca-18 model; was four Focus-view steps. The loop is written once
     with a "Lap 1 of 4" badge (bars 1–16 of the steady-tempo grid — the
     120 BPM intro sits before bar 1). The card's own Metronome clicks the
     two big beats, which retires the old "click ticks six times" step and
     the separate Metro-tool step. Its help ladder (the F·A Learn step and
     the F-to-A change the old recovery line pointed at) was removed
     2026-10-07 with every other help ladder. */
  {
    id:    'ca-20',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    title:    '"Luna" — The Bassline',
    title_es: '"Luna" — La línea de bajo',
    intro:    'Play the "Luna" loop with the band: F at fret 1 on the low E string, then the open A string.',
    intro_es: 'Toca el bucle de "Luna" con la banda: F en el traste 1 de la cuerda Mi grave y la cuerda La al aire.',
    card: {
      track: 'luna',
      slowest: true,    // Slowest / Slower / Slow / Normal — like ca-18 and ca-10
      caption:    'The loop · F F A A · 1 pluck per bar, let it ring',
      caption_es: 'El bucle · F F A A · 1 pulsación por compás, déjala sonar',
      directions:    'Play four laps with the band without stopping, each note ringing through its bar.',
      directions_es: 'Toca cuatro vueltas con la banda sin detenerte, cada nota sonando todo su compás.',
      sections: [
        {
          label: 'The loop', label_es: 'El bucle',
          caption: 'The loop — F F A A', caption_es: 'El bucle — F F A A',
          fromBar: 1, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Two laps', label_es: 'Dos vueltas',
          text:    'Play two laps of F F A A with the song without stopping.',
          text_es: 'Toca dos vueltas de F F A A con la canción, sin detenerte.' },
        { label: 'Four laps', label_es: 'Cuatro vueltas',
          text:    'Play four laps with the song without stopping.',
          text_es: 'Toca cuatro vueltas con la canción, sin detenerte.' },
        { levelUp: true,
          card: 'ca-27',    // its button opens the whole-song card, not the Song Journey page (Jonathan, 2026-10-06)
          text:    'Play four laps at Normal, then the whole song on the Whole Song card.',
          text_es: 'Toca cuatro vueltas en «Normal» y luego la canción completa en la tarjeta de La canción completa.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "the cure" bass roots across the two-string position, as one class day:
     intro and verse (already learned in ca-13/ca-19), then the chorus, then the
     song in order with the band.
     ca-13 teaches the intro and the verse on the low E string ALONE — A at fret
     5, C at fret 8, F at fret 1. This card plays that line on two strings,
     where nothing sits past fret 5 and the hand never leaves one position, and
     adds the chorus — D on the A string and G on the low E. The two cards are
     consecutive class days, not a replacement (Jonathan, 2026-09-16).
     (ca-19, the two-string verse alone, sits between them — 2026-09-16)
     REBUILT 2026-09-25 as four Focus-view steps, then REBUILT AGAIN
     2026-09-27 as the first PRACTICE CARD (view:'card' — see CARD in the schema doc):
     students were doing what was taught directly and stopping there, so the
     slides now teach the rungs and this card is one screen — the song's tab
     driven by one Play song button, three checks and a Level up. Bars are the
     record's: intro 1–4, verse 5–12 played twice (5–20, shown once with a
     "Verse 1 of 2" badge), chorus 21–28 — the same 28 bars the old step 4
     looped. The 2026-09-25 steps' ticks were day-scoped and completion is
     keyed to the id, so nobody's saved progress moves.
     The steps are now the HELP ladder under "More practice help", trimmed
     (Jonathan's call) to what the card doesn't already cover: the chorus
     notes, and the two drills the old recovery lines pointed at. Removed
     2026-10-07 with every other help ladder. */
  {
    id:    'ca-18',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    number: 15,
    title:    '"the cure" — Intro, Verse and Chorus',
    title_es: '"the cure" — Intro, estrofa y coro',
    intro:    'Add the chorus of "the cure" and play from the intro to the end of the chorus with the band.',
    intro_es: 'Agrega el coro de "the cure" y tócala desde la intro hasta el final del coro con la banda.',
    card: {
      track: 'the-cure',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest (48) / Slower (60) / Slow (66) / Normal (72) — Jonathan, 2026-09-29
      recordCompare: true,   // Record mine / Play mine / Play the model (Jonathan, 2026-11-27): one tapped section, Chorus before a tap
      caption:    'The song in order · 4 plucks per note',
      caption_es: 'La canción en orden · 4 pulsaciones por nota',
      directions:    'Play from the intro to the end of the chorus with the band without stopping, each pluck on the beat.',
      directions_es: 'Toca desde la intro hasta el final del coro con la banda sin detenerte, cada pulsación en el tiempo.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A C A C', caption_es: 'Intro — A C A C',
          fromBar: 1, bars: 4,
          notes: [
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 }
          ]
        },
        {
          label: '2 Verses', label_es: '2 estrofas',
          caption: '2 Verses — A C A C, F C F C', caption_es: '2 estrofas — A C A C, F C F C',
          fromBar: 5, bars: 8, reps: 2,
          repLabel: 'Verse', repLabel_es: 'Estrofa',
          notes: [
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 }
          ]
        },
        {
          label: 'Chorus', label_es: 'Coro',
          caption: 'Chorus — D F C G, D F C G', caption_es: 'Coro — D F C G, D F C G',
          fromBar: 21, bars: 8,
          notes: [
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and 2 verses', label_es: 'Intro y 2 estrofas',
          text:    'Play the intro and 2 verses with the song without stopping.',
          text_es: 'Toca la intro y las 2 estrofas con la canción, sin detenerte.' },
        { label: 'Chorus', label_es: 'Coro',
          text:    'Tap Chorus and play two choruses in a row with the song without stopping.',
          text_es: 'Pulsa «Coro» y toca dos coros seguidos con la canción, sin detenerte.' },
        { label: 'Intro to chorus', label_es: 'De la intro al coro',
          text:    'Play from the intro to the end of the chorus with the song without stopping.',
          text_es: 'Toca de la intro al final del coro con la canción, sin detenerte.' },
        { levelUp: true,
          card: 'ca-24',    // its button opens the whole-song card, not the Song Journey page (Jonathan, 2026-10-06)
          text:    'Play from the intro to the end of the chorus at Normal, then the Whole Song card.',
          text_es: 'Toca de la intro al final del coro en «Normal» y luego la tarjeta de La canción completa.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "the cure" — The Whole Song (2026-09-30). A practice card like ca-18,
     but the whole record, bars 1–88, and ONE numbered check: play it start
     to finish at the speed the student picks (Slowest / Slower / Slow / Normal).
     Normal is the Level up. Same two-string root line as ca-18 (A = low E 5,
     C = A 3, F = low E 1, D = A 5, G = low E 3), four plucks per bar; in
     the refrains and bridge C and G share a bar, two plucks each.
     Section map: Jonathan's chord chart (capo 1 —
     the shapes Asus2 Cmaj7 Fmaj7 Dm F C G/B are this site's no-capo A C F
     D F C G), placed on the click grid (anchor 0.570 s, 3.333 s a bar)
     with bass/chroma readings of the mp3 — see skill `song-facts`. The bridge's
     last four bars (65–68) are the D F C G loop; the final chorus is
     69–80, three laps like the other two. */
  {
    id:    'ca-24',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'the-cure',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 2,
    title:    '"the cure" — The Whole Song',
    title_es: '"the cure" — La canción completa',
    intro:    'Play the whole of "the cure" with the band, start to finish.',
    intro_es: 'Toca "the cure" completa con la banda, de principio a fin.',
    card: {
      track: 'the-cure',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest (48) / Slower (60) / Slow (66) / Normal (72) — the student picks
      wholeSong: true,  // stops at the end of the song instead of looping — Jonathan, 2026-10-02
      caption:    'The whole song in order · 4 plucks per bar (2 per chord where two chords share a bar)',
      caption_es: 'La canción completa en orden · 4 pulsaciones por compás (2 por acorde donde dos acordes comparten un compás)',
      directions:    'Play the whole song with the band without stopping, your notes in time with the drums.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, tus notas a tiempo con la batería.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A C A C', caption_es: 'Intro — A C A C',
          fromBar: 1, bars: 4,
          notes: [
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 }
          ]
        },
        {
          label: '2 Verses', label_es: '2 estrofas',
          caption: '2 Verses — A C A C, F C F C', caption_es: '2 estrofas — A C A C, F C F C',
          fromBar: 5, bars: 8, reps: 2,
          repLabel: 'Verse', repLabel_es: 'Estrofa',
          notes: [
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — D F C G, 3 laps', caption_es: 'Coro 1 — D F C G, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 21, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A C A C, F C F C', caption_es: 'Estrofa 3 — A C A C, F C F C',
          fromBar: 33, bars: 8,
          notes: [
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'E', fret: 5,  note: 'A', midi: 45 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 }
          ]
        },
        {
          label: 'Refrain 1', label_es: 'Estribillo 1',
          caption: 'Refrain 1 — F, C G, F, C G · C and G share a bar', caption_es: 'Estribillo 1 — F, C G, F, C G · C y G comparten un compás',
          fromBar: 41, bars: 4,
          notes: [
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — D F C G, 3 laps', caption_es: 'Coro 2 — D F C G, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 45, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Refrain 2', label_es: 'Estribillo 2',
          caption: 'Refrain 2 — F, C G, F, C G · C and G share a bar', caption_es: 'Estribillo 2 — F, C G, F, C G · C y G comparten un compás',
          fromBar: 57, bars: 4,
          notes: [
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge — F, C G, F, C G, D F C G', caption_es: 'Puente — F, C G, F, C G, D F C G',
          fromBar: 61, bars: 8,
          notes: [
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 — D F C G, 3 laps', caption_es: 'Coro 3 — D F C G, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 69, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — D F C G, 2 laps', caption_es: 'Final — D F C G, 2 vueltas',
          fromBar: 81, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'A', fret: 5,  note: 'D', midi: 50 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'E', fret: 1,  note: 'F', midi: 41 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'A', fret: 3,  note: 'C', midi: 48 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 },
            { string: 'E', fret: 3,  note: 'G', midi: 43 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* An EXIT CHECK, not a step ladder — see the kind:'check' block in the
     schema above. Every note here is lifted verbatim from ca-1's whole-song
     tab (line A `0 0 2 0 5 4`, B `0 0 2 0 7 5`, C `0 0 12 9 5 4 2`,
     D `10 10 9 5 7 5`), so the check can't drift away from the activity that
     taught it. Items 1 and 3 play the SAME four notes and differ only in
     which line they are — flagged on the Summer reset list (the
     summer-reset skill, .claude/skills/summer-reset/SKILL.md);
     `items` is positional and frozen now that students have taken it. */
  {
    id:    'ca-14',
    kind:  'check',
    title:    'Happy Birthday — what comes next?',
    title_es: 'Happy Birthday — ¿qué nota sigue?',
    intro:    'The site plays the start of a line of Happy Birthday and shows the frets. Pick the note that comes next. Five questions, one try — listen as many times as you want before you pick.',
    intro_es: 'El sitio toca el inicio de una línea de Happy Birthday y muestra los trastes. Elige la nota que sigue. Cinco preguntas, un solo intento — escucha todas las veces que quieras antes de elegir.',
    check: {
      type: 'nextNote',
      bpm: 80,
      items: [
        {
          label:    'Line 1 — "Hap-py birth-day to you"',
          label_es: 'Línea 1 — "Hap-py birth-day to you"',
          notes: [
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 2, note: 'F#', midi: 42 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 }
          ],
          answer: { string: 'E', fret: 5, note: 'A', midi: 45 },
          choices: [ { fret: 5, note: 'A' }, { fret: 4, note: 'G#' }, { fret: 7, note: 'B' }, { fret: 2, note: 'F#' } ]
        },
        {
          label:    'Line 1 — "Hap-py birth-day to you"',
          label_es: 'Línea 1 — "Hap-py birth-day to you"',
          notes: [
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 2, note: 'F#', midi: 42 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 5, note: 'A',  midi: 45 }
          ],
          answer: { string: 'E', fret: 4, note: 'G#', midi: 44 },
          choices: [ { fret: 4, note: 'G#' }, { fret: 5, note: 'A' }, { fret: 2, note: 'F#' }, { fret: 7, note: 'B' } ]
        },
        {
          label:    'Line 2 — "Hap-py birth-day to you" (the ending climbs higher)',
          label_es: 'Línea 2 — "Hap-py birth-day to you" (el final sube más)',
          notes: [
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 },
            { string: 'E', fret: 2, note: 'F#', midi: 42 },
            { string: 'E', fret: 0, note: 'E',  midi: 40 }
          ],
          answer: { string: 'E', fret: 7, note: 'B', midi: 47 },
          choices: [ { fret: 7, note: 'B' }, { fret: 5, note: 'A' }, { fret: 4, note: 'G#' }, { fret: 9, note: 'C#' } ]
        },
        {
          label:    'Line 3 — "Hap-py birth-day dear ____"',
          label_es: 'Línea 3 — "Hap-py birth-day dear ____"',
          notes: [
            { string: 'E', fret: 0,  note: 'E', midi: 40 },
            { string: 'E', fret: 0,  note: 'E', midi: 40 },
            { string: 'E', fret: 12, note: 'E', midi: 52 }
          ],
          answer: { string: 'E', fret: 9, note: 'C#', midi: 49 },
          choices: [ { fret: 9, note: 'C#' }, { fret: 10, note: 'D' }, { fret: 7, note: 'B' }, { fret: 5, note: 'A' } ]
        },
        {
          label:    'Line 4 — "Hap-py birth-day to you"',
          label_es: 'Línea 4 — "Hap-py birth-day to you"',
          notes: [
            { string: 'E', fret: 10, note: 'D',  midi: 50 },
            { string: 'E', fret: 10, note: 'D',  midi: 50 },
            { string: 'E', fret: 9,  note: 'C#', midi: 49 }
          ],
          answer: { string: 'E', fret: 5, note: 'A', midi: 45 },
          choices: [ { fret: 5, note: 'A' }, { fret: 7, note: 'B' }, { fret: 4, note: 'G#' }, { fret: 12, note: 'E' } ]
        }
      ]
    }
  },
  /* Sight-reading practice for the Unit 2 assessment's Task 2 ("sight-read
     a short 2-bar bass line from TAB"). Every tab here is hideNames: fret
     numbers only, no note letters, no tap-to-hear row — the student has to
     work each note out from the fret, and ▶ Play tab is the answer key AFTER
     they play. Lines 1–3 are deliberately NOT the two assessment lines,
     which live only on the printed Unit 2 handout (Jonathan, 2026-09-24).
     REBUILT 2026-09-25 to four steps (Jonathan: "apply this to upcoming
     class activities as well" — the ca-18 rebuild): five practice lines
     became three — one string (old Line 1), one string change (old Line 3),
     both strings up to fret 8 (old Line 5, still the last, open-ended rung).
     Old Line 2 (A string alone) and old Line 4 (a string change on every
     note) are gone. No revealDelay here: ▶ Play tab is the answer key.
     2026-10-01 (Jonathan: "add two more lines of practice"): old Lines 2 and
     4 are BACK, in their original places, so it is the original five lines
     again (Learn + 5 = six steps — the four-step rule is soft).
     Every tab carries `controlsBelow: true`, so ▶ Play tab sits UNDER the
     board — read and play first, then check. 2026-10-12: the Learn step got
     a four-note picture of its own (low E and A lines), same flags. */
  {
    id:    'ca-21',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    metronome: 60,    // opening the card starts the Metro tool at 60 BPM — see METRONOME in the schema doc
    title:    'Sight-Reading TAB — Low E and A Strings',
    title_es: 'Lectura a primera vista de TAB — Cuerdas Mi grave y La',
    intro:    'Play each line of TAB the first time you see it, one note on each click.',
    intro_es: 'Toca cada línea de la TAB la primera vez que la ves, una nota en cada clic.',
    steps: [
      {
        label:    'Learn — How to read TAB',
        label_es: 'Aprende — Cómo leer TAB',
        text: 'Read TAB left to right: each line is a string, low E at the bottom, and each number is a fret.',
        text_es: 'Lee la TAB de izquierda a derecha: cada línea es una cuerda, la Mi grave abajo; cada número es un traste.',
        /* The picture for the paragraph above (2026-10-12): the two lines it
           names, with the string letters the board prints at the left — open
           low E, fret 3, open A, fret 2. hideNames + controlsBelow like every
           other tab in this activity; here ▶ Play tab is just "listen". */
        tab: {
          hideNames: true,
          controlsBelow: true,
          caption: 'Bottom line: low E string · the line above it: A string',
          caption_es: 'Línea de abajo: cuerda Mi grave · la línea de arriba de esa: cuerda La',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'A', fret: 2, note: 'B', midi: 47 }
          ]
        },
      },
      {
        label:    'Practice — Line 1',
        label_es: 'Practica — Línea 1',
        text: 'Play Line 1 once without stopping, one note per beat.',
        text_es: 'Toca la Línea 1 completa sin detenerte, una nota por tiempo.',
        tab: {
          hideNames: true,
          controlsBelow: true,   // Play tab is the answer key — under the board
          caption: 'Line 1 · low E string · 2 bars, one note per beat',
          caption_es: 'Línea 1 · cuerda Mi grave · 2 compases, una nota por tiempo',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
      },
      {
        label:    'Practice — Line 2',
        label_es: 'Practica — Línea 2',
        text: 'Play Line 2, all on the A string, once without stopping, one note per beat.',
        text_es: 'Toca la Línea 2, toda en la cuerda La, completa sin detenerte, una nota por tiempo.',
        tab: {
          hideNames: true,
          controlsBelow: true,   // Play tab is the answer key — under the board
          caption: 'Line 2 · A string · 2 bars, one note per beat',
          caption_es: 'Línea 2 · cuerda La · 2 compases, una nota por tiempo',
          notes: [
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'A', fret: 2, note: 'B', midi: 47 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'A', fret: 2, note: 'B', midi: 47 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'A', fret: 5, note: 'D', midi: 50 },
            { string: 'A', fret: 2, note: 'B', midi: 47 }
          ]
        },
      },
      {
        label:    'Practice — Line 3',
        label_es: 'Practica — Línea 3',
        text: 'Play Line 3, low E string then the A string in bar 2, once without stopping.',
        text_es: 'Toca la Línea 3, de la cuerda Mi grave a la cuerda La en el compás 2, completa sin detenerte.',
        tab: {
          hideNames: true,
          controlsBelow: true,   // Play tab is the answer key — under the board
          caption: 'Line 3 · low E and A strings · 2 bars, one note per beat',
          caption_es: 'Línea 3 · cuerdas Mi grave y La · 2 compases, una nota por tiempo',
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 0, note: 'E', midi: 40 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'A', fret: 2, note: 'B', midi: 47 },
            { string: 'A', fret: 0, note: 'A', midi: 45 }
          ]
        },
      },
      {
        label:    'Practice — Line 4',
        label_es: 'Practica — Línea 4',
        text: 'Play Line 4, switching between the A and low E strings, once without stopping.',
        text_es: 'Toca la Línea 4, cambiando entre la cuerda La y la Mi grave, completa sin detenerte.',
        tab: {
          hideNames: true,
          controlsBelow: true,   // Play tab is the answer key — under the board
          caption: 'Line 4 · low E and A strings · 2 bars, one note per beat',
          caption_es: 'Línea 4 · cuerdas Mi grave y La · 2 compases, una nota por tiempo',
          notes: [
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'A', fret: 2, note: 'B', midi: 47 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'A', fret: 3, note: 'C', midi: 48 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'E', fret: 0, note: 'E', midi: 40 }
          ]
        },
      },
      {
        label:    'Practice — Line 5',
        label_es: 'Practica — Línea 5',
        text: 'Play Line 5, up to fret 8, with the click, raising it 10 BPM each clean pass.',
        text_es: 'Toca la Línea 5, hasta el traste 8, con el clic y súbelo 10 BPM en cada pasada limpia.',
        tab: {
          hideNames: true,
          controlsBelow: true,   // Play tab is the answer key — under the board
          caption: 'Line 5 · low E and A strings · frets 5–8 · 2 bars, one note per beat',
          caption_es: 'Línea 5 · cuerdas Mi grave y La · trastes 5–8 · 2 compases, una nota por tiempo',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 7, note: 'B', midi: 47 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'A', fret: 5, note: 'D', midi: 50 },
            { string: 'A', fret: 7, note: 'E', midi: 52 },
            { string: 'A', fret: 5, note: 'D', midi: 50 },
            { string: 'E', fret: 8, note: 'C', midi: 48 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
      },
    ],
  },
  /* The second exit check, and the other item type: one fret lights up with
     its name hidden and the student names it. ca-11 (the activity that
     teaches this) is unchanged — a check never replaces the activity it
     checks. The five frets are all naturals by necessity, not by taste: the
     choice row is A–G, so a sharp fret would have no right button, and
     checks.mjs 1y fails the push on one. */
  {
    id:    'ca-15',
    kind:  'check',
    title:    'Notes on the Low E String',
    title_es: 'Notas en la cuerda Mi grave',
    intro:    'One fret lights up on the low E string. Press "Play the note" to hear it, then tap the name of the note. Five questions, one try — use the dots on the neck to find your place.',
    intro_es: 'Un traste se ilumina en la cuerda Mi grave. Pulsa «Tocar la nota» para escucharlo, y después toca el nombre de la nota. Cinco preguntas, un solo intento — usa los puntos del mástil para ubicarte.',
    check: {
      type: 'noteName',
      string: 'lowE',
      items: [
        { fret: 3,  answer: 'G' },
        { fret: 8,  answer: 'C' },
        { fret: 5,  answer: 'A' },
        { fret: 10, answer: 'D' },
        { fret: 1,  answer: 'F' }
      ]
    }
  },
  /* Note Call on the low E and A strings (Jonathan, 2026-09-27): a note
     name comes up on the beat and the student plays it. One Practice step
     per chunk of the neck — 0–5, 5–8, 8–12, then 0–12. Each step starts in
     Show answer (the play-along: the fret lights up 2 beats after the name,
     it speeds up every 8 notes, Slower backs it off, nothing is scored),
     then the student turns Show answer off for the five scored levels
     (naturals 20 → 30 BPM → half the beats, then the ♯ notes). Listening
     Coach starts off. Technique ladder: one position slow → the same move
     across the neck → the whole neck at tempo. Speeds start at 20–40 BPM
     (Jonathan, 2026-10-19): Level 5 speeds up 5 BPM a pass, and Faster in the
     play-along goes on to 80 (2026-11-02: up to 80, was 40). Engine: renderNoteCall in app.js. Follows ca-11
     / ca-17 / ca-22, which teach the names. */
  {
    id:    'ca-23',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Low E and A Notes in Time',
    title_es: 'Notas de las cuerdas Mi grave y La a tiempo',
    intro:    'Play each note as its name comes up, then turn off Show answer and pass Level 3.',
    intro_es: 'Toca cada nota cuando aparece su nombre y luego apaga «Mostrar la respuesta» y pasa el Nivel 3.',
    steps: [
      {
        label:    'Practice — Frets 0 to 5',
        label_es: 'Practica — Trastes 0 a 5',
        drill: { type: 'notecall', strings: ['lowE', 'A'], minFret: 0, maxFret: 5 },
      },
      {
        label:    'Practice — Frets 5 to 8',
        label_es: 'Practica — Trastes 5 a 8',
        drill: { type: 'notecall', strings: ['lowE', 'A'], minFret: 5, maxFret: 8 },
      },
      {
        label:    'Practice — Frets 8 to 12',
        label_es: 'Practica — Trastes 8 a 12',
        drill: { type: 'notecall', strings: ['lowE', 'A'], minFret: 8, maxFret: 12 },
      },
      {
        label:    'Practice — The whole neck',
        label_es: 'Practica — Todo el mástil',
        drill: { type: 'notecall', strings: ['lowE', 'A'], minFret: 0, maxFret: 12 },
      },
    ],
  },
  /* Seven Nation Army — The Whole Song (2026-10-01). A practice card like
     ca-18: the riff from ca-10 (already learned) plus ONE new part, the G – A
     break between the sections (G = low E fret 3, A = low E fret 5 — Jonathan,
     2026-10-05, was the open A — four plucks each), then the whole record in
     order. Each chorus is the riff then the riff with the C D C B ending
     (laps 2 and 4 on the record: C 1 beat, D and C half a beat each, B 2),
     so a chorus section is that 4-bar pair played twice (same day). Needs the track's beat map
     (SNIPPET_TRACKS['seven-nation-army'].barTimes, added the same day): the
     band drifts off a straight 123 grid and the breaks run long. Section map
     from the bass chroma on that map — riff 1-24, G-A 25-26, riff 27-34,
     G-A 35-36, riff 37-60, G-A 61-62, solo 63-78, G-A 79-80, riff 81-104,
     G-A 105-106, riff 107-114, final E 115-116. Verse 2 and Verse 3 include
     the four-lap interlude in front of each (Jonathan's chord sheet).
     RIFF TIMING (2026-10-13): G, E and D are a quarter-note TRIPLET across
     beats 3 and 4 (2/3 of a beat each), not dotted eighths (0.75 · 0.75 ·
     0.5). Measured off the full mix on the beat map, every riff lap of the
     whole song: with the dotted-eighth reading the highlight lit D about
     110 ms (a quarter of a beat) after the record played it; as a triplet
     G, E and D each land within about 30 ms. The same 2/3 is in ca-10,
     ca-25 and ca-31 — change all three together. */
  {
    id:    'ca-25',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'seven-nation-army',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 2,
    title:    'Seven Nation Army — The Whole Song',
    title_es: 'Seven Nation Army — La canción completa',
    intro:    'Add the G and A between the sections and play the whole song with the band.',
    intro_es: 'Añade el G y el A entre las secciones y toca la canción completa con la banda.',
    card: {
      track: 'seven-nation-army',
      wholeSong: true,  // stops at the end of the song instead of looping — Jonathan, 2026-10-02
      slowest: true,    // Slowest (80) / Slower (100) / Slow (~112) / Normal (123)
      caption:    'The whole song in order · the riff and G – A',
      caption_es: 'La canción completa en orden · el riff y G – A',
      directions:    'Play the whole song with the band without stopping, your notes in time with the drums.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, tus notas a tiempo con la batería.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — the riff, 4 laps', caption_es: 'Intro — el riff, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — the riff, 8 laps', caption_es: 'Estrofa 1 — el riff, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'G – A', label_es: 'G – A',
          caption: 'G – A · 4 plucks each', caption_es: 'G – A · 4 pulsaciones cada una',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 25, bars: 2,
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — 2 times · riff, then the riff ending C D C B', caption_es: 'Coro 1 — 2 veces · riff, luego el riff que termina C D C B',
          fromBar: 27, bars: 4, reps: 2,
          rows: [7, 9],     // one riff lap per tab row
          repLabel: 'Time', repLabel_es: 'Vez',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 1 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 0.5 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 0.5 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'G – A', label_es: 'G – A',
          caption: 'G – A · 4 plucks each', caption_es: 'G – A · 4 pulsaciones cada una',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 35, bars: 2,
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — the riff, 12 laps', caption_es: 'Estrofa 2 — el riff, 12 vueltas',
          fromBar: 37, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'G – A', label_es: 'G – A',
          caption: 'G – A · 4 plucks each', caption_es: 'G – A · 4 pulsaciones cada una',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 61, bars: 2,
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo — the riff, 8 laps', caption_es: 'Solo — el riff, 8 vueltas',
          fromBar: 63, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'G – A', label_es: 'G – A',
          caption: 'G – A · 4 plucks each', caption_es: 'G – A · 4 pulsaciones cada una',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 79, bars: 2,
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — the riff, 12 laps', caption_es: 'Estrofa 3 — el riff, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'G – A', label_es: 'G – A',
          caption: 'G – A · 4 plucks each', caption_es: 'G – A · 4 pulsaciones cada una',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 105, bars: 2,
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — 2 times · riff, then the riff ending C D C B', caption_es: 'Coro 2 — 2 veces · riff, luego el riff que termina C D C B',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 107, bars: 4, reps: 2,
          rows: [7, 9],     // one riff lap per tab row
          repLabel: 'Time', repLabel_es: 'Vez',
          notes: [
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 1.5 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 0.5 },
            { string: 'A', fret: 10, note: 'G', midi: 55, beats: 2/3 },
            { string: 'A', fret: 7,  note: 'E', midi: 52, beats: 2/3 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 2/3 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 1 },
            { string: 'A', fret: 5,  note: 'D', midi: 50, beats: 0.5 },
            { string: 'A', fret: 3,  note: 'C', midi: 48, beats: 0.5 },
            { string: 'A', fret: 2,  note: 'B', midi: 47, beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending — one E, let it ring', caption_es: 'Final — un E, déjalo sonar',
          fromBar: 115, bars: 2,
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 8 }
          ]
        }
      ],
      checks: [
        // Two checks only, like every whole-song card (Jonathan, 2026-10-07).
        // `slot` keeps the tick keys these two had as checks 3 and 4.
        { slot: 2, label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { slot: 3, levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* All Along the Watchtower — The Whole Song (2026-10-01). A whole-song
     card like ca-24: the low-E bass loop students already know (Module 2,
     Journey Layer 2 — A A G G | F F G G, frets 5 3 1 3, two plucks per note)
     played with the Hendrix record from the first bar to the fade. No new
     part. The loop is written the same way in every section, intro
     included (Jonathan, 2026-10-01). Kept at two plucks per note on
     purpose (Jonathan, 2026-10-15): when the rest of the site moved to the
     method book's rhythm, he asked for this single-note card to stay as it
     was; ca-29, its power-chord twin, uses the record's rhythm (measured
     2026-10-26).
     Section map on the track's beat map (SNIPPET_TRACKS barTimes), from
     the vocal stem (Demucs) per bar: intro 1-8, verse 1 9-24, solo 1
     25-32, verse 2 33-50, solo 2 51-80, verse 3 81-104, outro 105-112.
     Every section starts on an odd bar, so each one starts on the A.
     Bars 113-114 are the fade; the last measured bar is 114, so the card
     stops at the end of 112. */
  {
    id:    'ca-26',
    /* Jimi Hendrix / Neil Young switch — see RECORDING VERSIONS beside caView in
       app.js. The data below is Jimi's; the Neil version is built after the
       array (end of this file). */
    recording: 'jimi',
    recordingLabel: 'Jimi Hendrix', recordingLabel_es: 'Jimi Hendrix',
    recordingGroup: 'all-along-the-watchtower',
    recordingStart: 'jimi',
    recordingVersions: {
      neil: { label: 'Neil Young', label_es: 'Neil Young', track: 'all-along-the-watchtower-neil', card: null }
    },
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'all-along-the-watchtower',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 2,
    title:    'All Along the Watchtower — The Whole Song',
    title_es: 'All Along the Watchtower — La canción completa',
    intro:    'Play the Watchtower bass line with the band for the whole song.',
    intro_es: 'Toca la línea de bajo de Watchtower con la banda durante toda la canción.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping — Jonathan, 2026-10-02
      track: 'all-along-the-watchtower',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest (84) / Slower (105) / Slow (110) / Normal (115) — the student picks
      caption:    'The whole song in order · 2 plucks per note',
      caption_es: 'La canción completa en orden · 2 pulsaciones por nota',
      directions:    'Play the whole song with the band without stopping, each pluck on the beat.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, cada pulsación en el tiempo.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A G F G, 4 laps', caption_es: 'Intro — A G F G, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — A G F G, 8 laps', caption_es: 'Estrofa 1 — A G F G, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — A G F G, 4 laps', caption_es: 'Solo 1 — A G F G, 4 vueltas',
          fromBar: 25, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — A G F G, 9 laps', caption_es: 'Estrofa 2 — A G F G, 9 vueltas',
          fromBar: 33, bars: 2, reps: 9,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — A G F G, 15 laps', caption_es: 'Solo 2 — A G F G, 15 vueltas',
          fromBar: 51, bars: 2, reps: 15,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A G F G, 12 laps', caption_es: 'Estrofa 3 — A G F G, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — A G F G, 4 laps', caption_es: 'Final — A G F G, 4 vueltas',
          fromBar: 105, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 5, note: 'A', midi: 45 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 1, note: 'F', midi: 41 },
            { string: 'E', fret: 3, note: 'G', midi: 43 },
            { string: 'E', fret: 3, note: 'G', midi: 43 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Luna" — The Whole Song (2026-10-05). A whole-song card like ca-26:
     the F F A A bass loop from ca-20 (low E fret 1, open A string, one
     pluck per bar) played with the record from the top of the vamp to the
     last chord. No new part.
     Bars are the track's steady grid (SNIPPET_TRACKS 'luna': bar 1 = the
     first F of the vamp at 12.658 s, 2.8125 s a bar). The 120 BPM intro
     before it (F F Dm Dm) is not on the grid, so the card starts at the
     vamp. Section map, measured 2026-10-05 off the full mix: chords per bar
     (chroma) read F F Am Am from bar 1 to the end; the singing (mid/side
     energy in the vocal band — the voice is centred, the guitars are not)
     comes in at bars 9 and 29 and drops out at 25-28 and from 45. So:
     intro 1-8, verse 1 9-24, requinto 25-28, verse 2 29-44, outro 45-52,
     and bar 53 is the last F ringing out (the file ends 1.3 s after it).
     Matches Jonathan's chord chart: F / Am per line, a requinto between
     the two sung parts. */
  {
    id:    'ca-27',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'luna',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 2,
    songLang: 'es',      // sung in Spanish: the Songs page's Core Luna row is a Spanish song (songsLibLangOf, app/explore.js)
    title:    '"Luna" — The Whole Song',
    title_es: '"Luna" — La canción completa',
    intro:    'Play the "Luna" loop, F F A A, with the band for the whole song.',
    intro_es: 'Toca el bucle de "Luna", F F A A, con la banda durante toda la canción.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'luna',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in order · 1 pluck per bar, let it ring',
      caption_es: 'La canción completa en orden · 1 pulsación por compás, déjala sonar',
      directions:    'Play the whole song with the band without stopping, each note ringing through its bar.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, cada nota sonando todo su compás.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — F F A A, 2 laps', caption_es: 'Intro — F F A A, 2 vueltas',
          fromBar: 1, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — F F A A, 4 laps', caption_es: 'Estrofa 1 — F F A A, 4 vueltas',
          fromBar: 9, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 }
          ]
        },
        {
          label: 'Requinto (lead guitar)', label_es: 'Requinto (guitarra líder)',
          caption: 'Requinto — F F A A, no singing', caption_es: 'Requinto — F F A A, sin canto',
          fromBar: 25, bars: 4,
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — F F A A, 4 laps', caption_es: 'Estrofa 2 — F F A A, 4 vueltas',
          fromBar: 29, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — F F A A twice, then the last F', caption_es: 'Final — F F A A dos veces, y el último F',
          fromBar: 45, bars: 9,
          notes: [
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'E', fret: 1, note: 'F', midi: 41, beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Sweet Child O' Mine — The Whole Song (2026-10-05). A whole-song card:
     the root of every chord on the low E and A strings, one pluck per
     chord, from the first bar of the intro riff to the last E. The verse
     roots (D D C C G G D D — A string 5 and 3, low E 3) are Journey Layer
     2; the chorus (A C D D), the two solos and the outro add three notes —
     A (open A string), E (open low E) and B (A string fret 2) — so nothing
     sits past fret 5 and the hand never moves.
     Section map on the track's beat map (SNIPPET_TRACKS barTimes), measured
     2026-10-05 by chord templates per beat on the full mix and checked
     against Jonathan's chord chart: intro 1-24 (D D C C G G D D x3; bars
     1-8 are the riff alone), verse 1 25-40, chorus 1 41-48 (A C D D x2),
     riff 49-56, verse 2 57-72, chorus 2 73-80, riff 81-96 (x2), chorus 3
     97-112 (x4), solo 1 113-129 (Em C B7 Am x4, then one more Am), solo 2
     130-145 (Em G A, then C-C-D-G in one bar, x4), outro 146-173 (the same
     loop x7), ending 174-183 (Em G A, then G and A two beats each in bar 177 —
     "where do we go" — then E from bar 178 through the slow-down; bar 177
     was E until 2026-10-15, corrected from Jonathan's chord chart and a
     per-beat bass reading of both mixes). Bar
     183 is the last whole measured bar, so the card stops there. This
     track is in D at A=440 (a pitch-class count over two minutes reads D
     major) — the original record's half-step-down tuning is not in these
     files. */
  {
    id:    'ca-28',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'sweet-child-o-mine',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 2,
    title:    'Sweet Child O\' Mine — The Whole Song',
    title_es: 'Sweet Child O\' Mine — La canción completa',
    intro:    'Play the root of every chord with the band, start to finish.',
    intro_es: 'Toca la raíz de cada acorde con la banda, de principio a fin.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'sweet-child-o-mine',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest (80) / Slower (100) / Slow (112) / Normal (125) — the student picks
      caption:    'The whole song in order · 1 pluck per bar (3 in the C D G bar of Solo 2 and the Outro, 2 in the G A bar of the Ending), let it ring',
      caption_es: 'La canción completa en orden · 1 pulsación por compás (3 en el compás de C D G del Solo 2 y del Final, 2 en el compás de G A del Cierre), déjala sonar',
      directions:    'Play the whole song with the band without stopping, each root ringing until you pluck the next one.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, cada raíz sonando hasta que toques la siguiente.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — D D C C G G D D, 3 laps', caption_es: 'Intro — D D C C G G D D, 3 vueltas',
          fromBar: 1, bars: 8, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — D D C C G G D D, 2 laps', caption_es: 'Estrofa 1 — D D C C G G D D, 2 vueltas',
          fromBar: 25, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — A C D D, 2 laps', caption_es: 'Coro 1 — A C D D, 2 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 41, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Riff 1', label_es: 'Riff 1',
          caption: 'Riff 1 — D D C C G G D D, no singing', caption_es: 'Riff 1 — D D C C G G D D, sin canto',
          fromBar: 49, bars: 8,
          notes: [
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — D D C C G G D D, 2 laps', caption_es: 'Estrofa 2 — D D C C G G D D, 2 vueltas',
          fromBar: 57, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — A C D D, 2 laps', caption_es: 'Coro 2 — A C D D, 2 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 73, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Riff 2', label_es: 'Riff 2',
          caption: 'Riff 2 — D D C C G G D D, 2 laps, no singing', caption_es: 'Riff 2 — D D C C G G D D, 2 vueltas, sin canto',
          fromBar: 81, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 — A C D D, 4 laps', caption_es: 'Coro 3 — A C D D, 4 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 97, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 4 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — E C B A four times, then one more A', caption_es: 'Solo 1 — E C B A cuatro veces, y un A más',
          fromBar: 113, bars: 17,
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 2, note: 'B', midi: 47, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 2, note: 'B', midi: 47, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 2, note: 'B', midi: 47, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 4 },
            { string: 'A', fret: 2, note: 'B', midi: 47, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — E G A, then C D G in one bar, 4 laps', caption_es: 'Solo 2 — E G A, y C D G en un compás, 4 vueltas',
          fromBar: 130, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 1 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — E G A, then C D G in one bar, 7 laps', caption_es: 'Final — E G A, y C D G en un compás, 7 vueltas',
          fromBar: 146, bars: 4, reps: 7,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'A', fret: 3, note: 'C', midi: 48, beats: 2 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 1 }
          ]
        },
        {
          label: 'Ending', label_es: 'Cierre',
          caption: 'Ending — E G A, then G and A in one bar, then E to the end', caption_es: 'Cierre — E G A, luego G y A en un compás, y E hasta el final',
          fromBar: 174, bars: 10,
          notes: [
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 4 },
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 4 },
            { string: 'E', fret: 3, note: 'G', midi: 43, beats: 2 },  // bar 177: G 2 · A 2, then E from 178 (2026-10-15)
            { string: 'A', fret: 0, note: 'A', midi: 45, beats: 2 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 4 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* All Along the Watchtower — The Whole Song in Power Chords (2026-10-05).
     ca-26's sections and bars, every root turned into the power chord Journey
     Layer 3 teaches, all three rooted on the low E string: A5 at fret 5, G5
     at 3, F5 at 1. Rhythm measured off the record (2026-10-26, Jonathan
     confirmed it by ear), the same in every section. Bar 1: A5 on 1 + 2 +
     (four eighths), then G5 on 3 + 4 + (four eighths). Bar 2: F5 on 1, +, 2,
     a rest on the "+" after 2 and on 3, then G5 on the "+" after 3, on 4 and
     on the "+" after 4. The skipped strums are a real rest (one beat, left empty in
     the grid: `restWord: false`, no "Stop"), 2026-10-28; every strum still lands where the record puts it. */
  {
    id:    'ca-29',
    /* Jimi Hendrix / Neil Young switch — see RECORDING VERSIONS beside caView in
       app.js. The data below is Jimi's; the Neil version is built after the
       array (end of this file). */
    recording: 'jimi',
    recordingLabel: 'Jimi Hendrix', recordingLabel_es: 'Jimi Hendrix',
    recordingGroup: 'all-along-the-watchtower',
    recordingStart: 'jimi',
    recordingVersions: {
      neil: { label: 'Neil Young', label_es: 'Neil Young', track: 'all-along-the-watchtower-neil', card: null }
    },
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'all-along-the-watchtower',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 3,
    title:    'All Along the Watchtower — The Whole Song in Power Chords',
    title_es: 'All Along the Watchtower — Toda con acordes de potencia',
    intro:    'Play the whole song in power chords: the same roots, with two more strings added.',
    intro_es: 'Toca la canción completa con acordes de potencia: las mismas raíces, con dos cuerdas más.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'all-along-the-watchtower',
      chordGrid: true,  // chord grid: cursor on the beats only (2026-10-26) — see CARD in the schema doc
      everyStrum: true, // every strum gets its own chord name (A5 x4, G5 x4, F5 x3, G5 x3), not one per chord (Jonathan, 2026-10-28)
      restWord: false,  // the bar-2 rest is left empty, no "Stop" word (Jonathan, 2026-10-28)
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords',   // the count row is always on: this card is a chord grid (2026-10-26)
      caption_es: 'La canción completa con acordes de potencia',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A5 G5 F5 G5, 4 laps', caption_es: 'Intro — A5 G5 F5 G5, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — A5 G5 F5 G5, 8 laps', caption_es: 'Estrofa 1 — A5 G5 F5 G5, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — A5 G5 F5 G5, 4 laps', caption_es: 'Solo 1 — A5 G5 F5 G5, 4 vueltas',
          fromBar: 25, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — A5 G5 F5 G5, 9 laps', caption_es: 'Estrofa 2 — A5 G5 F5 G5, 9 vueltas',
          fromBar: 33, bars: 2, reps: 9,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — A5 G5 F5 G5, 15 laps', caption_es: 'Solo 2 — A5 G5 F5 G5, 15 vueltas',
          fromBar: 51, bars: 2, reps: 15,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A5 G5 F5 G5, 12 laps', caption_es: 'Estrofa 3 — A5 G5 F5 G5, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — A5 G5 F5 G5, 4 laps', caption_es: 'Final — A5 G5 F5 G5, 4 vueltas',
          fromBar: 105, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "the cure" — The Whole Song in Power Chords (2026-10-05). ca-24's
     sections and bars, every root turned into the power chord Journey Layer 3
     teaches: A5, F5, G5 rooted on the low E string (frets 5, 1, 3), C5 and D5
     on the A string (frets 3, 5). Same rhythm as ca-24 and Layer 3 — one
     strum per beat, four per chord (two where C and G share a bar). */
  {
    id:    'ca-30',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'the-cure',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 3,
    title:    '"the cure" — The Whole Song in Power Chords',
    title_es: '"the cure" — Toda con acordes de potencia',
    intro:    'Play the whole song in power chords: the same roots, with two more strings added.',
    intro_es: 'Toca la canción completa con acordes de potencia: las mismas raíces, con dos cuerdas más.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'the-cure',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords',
      caption_es: 'La canción completa con acordes de potencia',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A5 C5 A5 C5', caption_es: 'Intro — A5 C5 A5 C5',
          fromBar: 1, bars: 4,
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] }
          ]
        },
        {
          label: '2 Verses', label_es: '2 estrofas',
          caption: '2 Verses — A5 C5 A5 C5, F5 C5 F5 C5', caption_es: '2 estrofas — A5 C5 A5 C5, F5 C5 F5 C5',
          fromBar: 5, bars: 8, reps: 2,
          repLabel: 'Verse', repLabel_es: 'Estrofa',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — D5 F5 C5 G5, 3 laps', caption_es: 'Coro 1 — D5 F5 C5 G5, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 21, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A5 C5 A5 C5, F5 C5 F5 C5', caption_es: 'Estrofa 3 — A5 C5 A5 C5, F5 C5 F5 C5',
          fromBar: 33, bars: 8,
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] }
          ]
        },
        {
          label: 'Refrain 1', label_es: 'Estribillo 1',
          caption: 'Refrain 1 — F5, C5 G5, F5, C5 G5 · C5 and G5 share a bar', caption_es: 'Estribillo 1 — F5, C5 G5, F5, C5 G5 · C5 y G5 comparten un compás',
          fromBar: 41, bars: 4,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — D5 F5 C5 G5, 3 laps', caption_es: 'Coro 2 — D5 F5 C5 G5, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 45, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Refrain 2', label_es: 'Estribillo 2',
          caption: 'Refrain 2 — F5, C5 G5, F5, C5 G5 · C5 and G5 share a bar', caption_es: 'Estribillo 2 — F5, C5 G5, F5, C5 G5 · C5 y G5 comparten un compás',
          fromBar: 57, bars: 4,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge — F5, C5 G5, F5, C5 G5, D5 F5 C5 G5', caption_es: 'Puente — F5, C5 G5, F5, C5 G5, D5 F5 C5 G5',
          fromBar: 61, bars: 8,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 — D5 F5 C5 G5, 3 laps', caption_es: 'Coro 3 — D5 F5 C5 G5, 3 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 69, bars: 4, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — D5 F5 C5 G5, 2 laps', caption_es: 'Final — D5 F5 C5 G5, 2 vueltas',
          fromBar: 81, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Seven Nation Army — The Whole Song in Power Chords (2026-10-05).
     ca-25's sections and bars, every riff note turned into the A-string power
     chord Journey Layer 3 teaches (E5 at fret 7, G5 at 10, D5 at 5, C5 at 3,
     B5 at 2 — "one chord per riff note", same beats as ca-25). G5 on low E
     fret 3, A5 on low E fret 5 (the same shape two frets up — 2026-10-05, was
     the open A). The choruses carry ca-25's C D C B ending as C5 D5 C5 B5.
     Layer 3 shows both as their own tabs since the same day.
     RIFF TIMING (2026-10-13): G, E and D are a quarter-note TRIPLET across
     beats 3 and 4 (2/3 of a beat each), not dotted eighths (0.75 · 0.75 ·
     0.5). Measured off the full mix on the beat map, every riff lap of the
     whole song: with the dotted-eighth reading the highlight lit D about
     110 ms (a quarter of a beat) after the record played it; as a triplet
     G, E and D each land within about 30 ms. The same 2/3 is in ca-10,
     ca-25 and ca-31 — change all three together. */
  {
    id:    'ca-31',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'seven-nation-army',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 3,
    title:    'Seven Nation Army — The Whole Song in Power Chords',
    title_es: 'Seven Nation Army — Toda con acordes de potencia',
    intro:    'Play the whole song in power chords: the same roots, with two more strings added.',
    intro_es: 'Toca la canción completa con acordes de potencia: las mismas raíces, con dos cuerdas más.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'seven-nation-army',
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords · the riff and G5 – A5',
      caption_es: 'La canción completa con acordes de potencia · el riff y G5 – A5',
      directions:    'Play the whole song with the band without stopping, your chords in time with the drums.',
      directions_es: 'Toca toda la canción con la banda sin detenerte, tus acordes a tiempo con la batería.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — the riff, 4 laps', caption_es: 'Intro — el riff, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — the riff, 8 laps', caption_es: 'Estrofa 1 — el riff, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'G5 – A5', label_es: 'G5 – A5',
          caption: 'G5 – A5 · 4 strums each', caption_es: 'G5 – A5 · 4 rasgueos cada uno',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 25, bars: 2,
          notes: [
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — 2 times · riff, then the riff ending C5 D5 C5 B5', caption_es: 'Coro 1 — 2 veces · riff, luego el riff que termina C5 D5 C5 B5',
          fromBar: 27, bars: 4, reps: 2,
          rows: [7, 9],     // one riff lap per tab row
          repLabel: 'Time', repLabel_es: 'Vez',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 1 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 0.5 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 0.5 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'G5 – A5', label_es: 'G5 – A5',
          caption: 'G5 – A5 · 4 strums each', caption_es: 'G5 – A5 · 4 rasgueos cada uno',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 35, bars: 2,
          notes: [
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — the riff, 12 laps', caption_es: 'Estrofa 2 — el riff, 12 vueltas',
          fromBar: 37, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'G5 – A5', label_es: 'G5 – A5',
          caption: 'G5 – A5 · 4 strums each', caption_es: 'G5 – A5 · 4 rasgueos cada uno',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 61, bars: 2,
          notes: [
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo — the riff, 8 laps', caption_es: 'Solo — el riff, 8 vueltas',
          fromBar: 63, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'G5 – A5', label_es: 'G5 – A5',
          caption: 'G5 – A5 · 4 strums each', caption_es: 'G5 – A5 · 4 rasgueos cada uno',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 79, bars: 2,
          notes: [
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — the riff, 12 laps', caption_es: 'Estrofa 3 — el riff, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'G5 – A5', label_es: 'G5 – A5',
          caption: 'G5 – A5 · 4 strums each', caption_es: 'G5 – A5 · 4 rasgueos cada uno',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 105, bars: 2,
          notes: [
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — 2 times · riff, then the riff ending C5 D5 C5 B5', caption_es: 'Coro 2 — 2 veces · riff, luego el riff que termina C5 D5 C5 B5',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 107, bars: 4, reps: 2,
          rows: [7, 9],     // one riff lap per tab row
          repLabel: 'Time', repLabel_es: 'Vez',
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1.5 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 0.5 },
            { frets: [['G', 12], ['D', 12], ['A', 10]], note: 'G5', midi: [67, 62, 55], beats: 2/3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2/3 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 2/3 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 1 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 0.5 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 0.5 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending — one E5, let it ring', caption_es: 'Final — un E5, déjalo sonar',
          fromBar: 115, bars: 2,
          notes: [
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Luna" — The Whole Song in Power Chords (2026-10-05). ca-27's
     sections and bars with Journey Layer 3's loop: F5 (low E fret 1) and A5
     (low E fret 5 — the same shape slid four frets), two strums per bar, one
     on each big beat. The last F5 is one strum, left ringing. Layer 3's D5
     belongs to the record's 120 BPM opening, which is before bar 1 and not on
     this card. */
  {
    id:    'ca-32',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'luna',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 3,
    songLang: 'es',      // sung in Spanish: the Songs page's Core Luna row is a Spanish song (songsLibLangOf, app/explore.js)
    title:    '"Luna" — The Whole Song in Power Chords',
    title_es: '"Luna" — Toda con acordes de potencia',
    intro:    'Play the whole song in power chords: the same roots, with two more strings added.',
    intro_es: 'Toca la canción completa con acordes de potencia: las mismas raíces, con dos cuerdas más.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'luna',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords',
      caption_es: 'La canción completa con acordes de potencia',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — F5 F5 A5 A5, 2 laps', caption_es: 'Intro — F5 F5 A5 A5, 2 vueltas',
          fromBar: 1, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — F5 F5 A5 A5, 4 laps', caption_es: 'Estrofa 1 — F5 F5 A5 A5, 4 vueltas',
          fromBar: 9, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Requinto (lead guitar)', label_es: 'Requinto (guitarra líder)',
          caption: 'Requinto — F5 F5 A5 A5, no singing', caption_es: 'Requinto — F5 F5 A5 A5, sin canto',
          fromBar: 25, bars: 4,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — F5 F5 A5 A5, 4 laps', caption_es: 'Estrofa 2 — F5 F5 A5 A5, 4 vueltas',
          fromBar: 29, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — F5 F5 A5 A5 twice, then the last F5', caption_es: 'Final — F5 F5 A5 A5 dos veces, y el último F5',
          fromBar: 45, bars: 9,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Sweet Child O' Mine — The Whole Song in Power Chords (2026-10-05).
     ca-28's sections and bars, every root turned into a power chord on the
     same string and fret: D5, C5 and B5 rooted on the A string, G5 on the low
     E string, A5 and E5 on the open strings — Journey Layer 3's verse and
     chorus shapes. C5 and D5 stay on the A string (frets 3 and 5) in the
     outro too, because the record puts C-D-G inside one bar; Layer 3's
     outro tab was moved to the same shapes the same day (Jonathan,
     2026-10-05 — it used to slide them up the low E string to frets 8 and
     10). Same bars and chord lengths
     as ca-28 and Layer 3. The card shows where the chords change, not the
     strumming pattern (card.chordGrid, 2026-10-26). */
  {
    id:    'ca-33',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    journey: 'sweet-child-o-mine',   // the button renders under the Level up check — see JOURNEY in the schema doc
    journeyLayer: 3,
    title:    'Sweet Child O\' Mine — The Whole Song in Power Chords',
    title_es: 'Sweet Child O\' Mine — Toda con acordes de potencia',
    intro:    'Play the whole song in power chords: the same roots, with two more strings added.',
    intro_es: 'Toca la canción completa con acordes de potencia: las mismas raíces, con dos cuerdas más.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'sweet-child-o-mine',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // four-way speed control (Slow added 2026-10-09): Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords',
      caption_es: 'La canción completa con acordes de potencia',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — D5 D5 C5 C5 G5 G5 D5 D5, 3 laps', caption_es: 'Intro — D5 D5 C5 C5 G5 G5 D5 D5, 3 vueltas',
          fromBar: 1, bars: 8, reps: 3,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — D5 D5 C5 C5 G5 G5 D5 D5, 2 laps', caption_es: 'Estrofa 1 — D5 D5 C5 C5 G5 G5 D5 D5, 2 vueltas',
          fromBar: 25, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — A5 C5 D5 D5, 2 laps', caption_es: 'Coro 1 — A5 C5 D5 D5, 2 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 41, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Riff 1', label_es: 'Riff 1',
          caption: 'Riff 1 — D5 D5 C5 C5 G5 G5 D5 D5, no singing', caption_es: 'Riff 1 — D5 D5 C5 C5 G5 G5 D5 D5, sin canto',
          fromBar: 49, bars: 8,
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — D5 D5 C5 C5 G5 G5 D5 D5, 2 laps', caption_es: 'Estrofa 2 — D5 D5 C5 C5 G5 G5 D5 D5, 2 vueltas',
          fromBar: 57, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — A5 C5 D5 D5, 2 laps', caption_es: 'Coro 2 — A5 C5 D5 D5, 2 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 73, bars: 4, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Riff 2', label_es: 'Riff 2',
          caption: 'Riff 2 — D5 D5 C5 C5 G5 G5 D5 D5, 2 laps, no singing', caption_es: 'Riff 2 — D5 D5 C5 C5 G5 G5 D5 D5, 2 vueltas, sin canto',
          fromBar: 81, bars: 8, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 — A5 C5 D5 D5, 4 laps', caption_es: 'Coro 3 — A5 C5 D5 D5, 4 vueltas',
          lineEnd: true,  // Song Journey whole-song tab: this section ends its line
          fromBar: 97, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50], beats: 4 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — E5 C5 B5 A5 four times, then one more A5', caption_es: 'Solo 1 — E5 C5 B5 A5 cuatro veces, y un A5 más',
          fromBar: 113, bars: 17,
          notes: [
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 4 },
            { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — E5 G5 A5, then C5 D5 G5 in one bar, 4 laps', caption_es: 'Solo 2 — E5 G5 A5, y C5 D5 G5 en un compás, 4 vueltas',
          fromBar: 130, bars: 4, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — E5 G5 A5, then C5 D5 G5 in one bar, 7 laps', caption_es: 'Final — E5 G5 A5, y C5 D5 G5 en un compás, 7 vueltas',
          fromBar: 146, bars: 4, reps: 7,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] }
          ]
        },
        {
          label: 'Ending', label_es: 'Cierre',
          caption: 'Ending — E5 G5 A5, then G5 and A5 in one bar, then E5 to the end', caption_es: 'Cierre — E5 G5 A5, luego G5 y A5 en un compás, y E5 hasta el final',
          fromBar: 174, bars: 10,
          notes: [
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 4 },
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },  // bar 177: G5 2 · A5 2, as ca-28 (2026-10-15)
            { frets: [['G', 2], ['D', 2], ['A', 0]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 },
            { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40], beats: 4 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Las Mañanitas — Play Along (Jonathan, 2026-10-14: "can you add play
     along with the song too?", then the record itself). A whole-song card on
     the RECORD (track 'las-mananitas' in app.js — its comment has how the
     bars were found). Verse 1 to the last chorus, bars 11-104: bar 11 is the
     last intro bar, so the pickup "Qué" is heard; the intro and the outro
     are the requinto's, and the help ladder's last two steps teach those
     with their own snippets.
     ONE COLUMN PER CHORD, not per strum — a column's `beats` is how long the
     band holds that chord (15 = five bars), and the chord grid's directions
     tell the student to strum the way the record does until the next
     chord name. That
     keeps each lyric line on ONE row with its lyric printed over it
     (`rowLabels`, new for this card — pcTabHtml), which is the whole point:
     the student reads the words and sees the change coming. A strum per
     column would have been 100+ columns a verse. The chord on every bar was
     read off the record's bass and harmony (chroma per beat); the "D, then
     E7" bars (23, 42, 78) are one beat of D and two of E7, which is what
     the record plays on "pla-cer a fe-li-ci-", "can-ta-ron los rui-" and
     "mú-si-ca del". Verse 2 is A, not the chord sheet's Am. Built for the
     same individual students as the chord ladder ca-34 (the board's Who
     picker); since 2026-10-20 a library song, on the Songs page for everyone
     (`library`). Since 2026-12-07 the ONE Las Mañanitas card: ca-34's steps
     are its help ladder (`steps`, below) and ca-34 is retired.
     The words and chord places (the help ladder's whole-song step, and the
     rows here) come from Jonathan's chord sheet for the Los Plebes del
     Rancho version ("fila" -> "pila", "solesito" -> "solecito", accents
     added; "le venimos" stays as the record sings it — Jonathan,
     2026-10-26). The sheet's second strum pattern and its fills between
     verse lines are left out on purpose; the 0h2 hammer-on in the intro is
     written as two picked notes, and the outro is the sheet's easier
     version. */
  {
    id:    'ca-35',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-20',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    /* Full chords / Power chords switch (Jonathan, 2026-10-16) — see
       caView in app.js. Module 3's shapes, all in frets 5-9 so the hand
       barely moves: A5 on the low E string, E5 and D5 on the A string. */
    chordStart: 'power',   // opens on Power chords until the student picks (Jonathan, 2026-10-16)
    chordVersions: {
      power: {
        A:  { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        E7: { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
        D:  { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Las Mañanitas" - Ariel Camacho y Los Plebes del Rancho — Play Along',
    title_es: '"Las Mañanitas" - Ariel Camacho y Los Plebes del Rancho — Toca con la canción',
    /* Alternating bass (Jonathan, 2026-10-23; a switch since 2026-10-27:
       "needs alternate bass note option toggle switch") — see BASS NOTES in
       app.js. Strum only / Alternating bass, opening on Alternating bass,
       in BOTH chord versions. Beat 1 of every bar is ONE bass note, the root
       in the first bar of a chord and the 5th in the next, back and forth
       until the chord changes; beats 2 and 3 are the strum. The chord grid
       draws that note on beat 1 of every bar. `bassNotes` is keyed by the
       chord name the card SHOWS (A5 in the power view), each [string, fret]:
         A  = A string / low E      A5 = low E fret 5 / A string fret 7
         E7 = low E / A string 2    E5 = A string 7 / D string 9
         D  = D string / A string   D5 = A string 5 / D string 7
       The power 5ths are the shape's own 2nd note, so the hand never moves.
       `bassDirections` is added to the card's directions line while the
       bass is on (an open card shows no intro). */
    bassStart: 'on',
    bassNotes: {
      A:  { root: ['A', 0], fifth: ['E', 0] },
      E7: { root: ['E', 0], fifth: ['A', 2] },
      D:  { root: ['D', 0], fifth: ['A', 0] },
      A5: { root: ['E', 5], fifth: ['A', 7] },
      E5: { root: ['A', 7], fifth: ['D', 9] },
      D5: { root: ['A', 5], fifth: ['D', 7] },
    },
    bassDirections:    'Pick only the purple, underlined bass note on beat 1, then strum on beats 2 and 3.',
    bassDirections_es: 'Toca solo la nota de bajo morada y subrayada en el tiempo 1 y luego rasguea en los tiempos 2 y 3.',
    intro:    'Play Las Mañanitas with the band, from the first verse to the last chorus.',
    intro_es: 'Toca Las Mañanitas con la banda, de la primera estrofa al último coro.',
    intro_power:    'Play Las Mañanitas in power chords with the band, from the first verse to the last chorus.',
    intro_power_es: 'Toca Las Mañanitas con acordes de potencia y con la banda, de la primera estrofa al último coro.',
    card: {
      /* Not `wholeSong`: a whole-song card is how links to a Core song find
         its play-along, so checks.mjs 1bn wants a `journey` on one (only a
         lyric-sheet or teacher-only card is excused), and 1bq keeps
         `wholeSong` off a library song. Las Mañanitas is a library song
         with no Song Journey page. So it loops — after the last chorus it
         goes back to the section the student started from. */
      track: 'las-mananitas',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — A, E7 and D', caption_es: 'Estrofa 1 — A, E7 y D',
          caption_power: 'Verse 1 — A5, E5 and D5', caption_power_es: 'Estrofa 1 — A5, E5 y D5',
          fromBar: 11, bars: 36,
          rows: [2, 4, 2, 4],
          rowLabels: [
            '[A] Qué linda está la mañana, en que vengo a [E7] saludarte',
            '[E7] Venimos todos con gusto y [D] placer a [E7] felici[A]tarte',
            '[A] El día en que tú naciste nacieron todas las [E7] flores',
            'Y [E7] en la pila del bautizo can[D]taron los [E7] rui[A]señores'
          ],
          rowLabels_es: [
            '[A] Qué linda está la mañana, en que vengo a [E7] saludarte',
            '[E7] Venimos todos con gusto y [D] placer a [E7] felici[A]tarte',
            '[A] El día en que tú naciste nacieron todas las [E7] flores',
            'Y [E7] en la pila del bautizo can[D]taron los [E7] rui[A]señores'
          ],
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 15 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 15 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 15 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 12 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 18 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 9 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 12 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus — E7, D, A', caption_es: 'Coro — E7, D, A',
          caption_power: 'Chorus — E5, D5, A5', caption_power_es: 'Coro — E5, D5, A5',
          fromBar: 47, bars: 8,
          rows: [2, 3],
          rowLabels: [
            '[E7] Ya viene amaneciendo, ya la [D] luz del día nos dio',
            'Le[A]vántate de mañana, mira [E7] que ya amane[A]ció'
          ],
          rowLabels_es: [
            '[E7] Ya viene amaneciendo, ya la [D] luz del día nos dio',
            'Le[A]vántate de mañana, mira [E7] que ya amane[A]ció'
          ],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 3 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          chordGrid: false,  // requinto tab, single notes — keeps the note-by-note highlight
          caption: 'Solo — requinto (lead guitar) tab · rhythm guitar keeps strumming E7, D, A, E7, A',
          caption_es: 'Solo — tablatura del requinto (guitarra líder) · la guitarra rítmica sigue rasgueando E7, D, A, E7, A',
          caption_power:    'Solo — requinto (lead guitar) tab · rhythm guitar keeps strumming E5, D5, A5, E5, A5',
          caption_power_es: 'Solo — tablatura del requinto (guitarra líder) · la guitarra rítmica sigue rasgueando E5, D5, A5, E5, A5',
          fromBar: 55, bars: 14,
          /* The requinto solo from Jonathan's chord sheet (2026-10-14: "add the
             solo part to the play along activity"), one row per bar of the
             record. The sheet gives no rhythm, so each note's `beats` is an
             ESTIMATE: the sheet's notes were synthesised with the site's own
             guitar samples and lined up against the record (dynamic time
             warping on the spectrum, bars 55-68), then rounded to quarter
             beats. Two checks back it: the solo opens with the intro's first
             ten seconds note for note (cross-correlation finds them 89.7 s
             apart, which puts the solo's first note on bar 55), and the
             run up the neck peaks at frets 12/14 in bar 63 in both the
             alignment and the record's pitch. Within a bar the highlight
             can be a fraction of a beat early or late. Notes the sheet marks
             N (tremolo) fill bars 4-11; those rows' labels say so. */
          rows: [9, 7, 8, 4, 6, 5, 6, 4, 6, 5, 5, 8, 10, 6],
          rowLabels: [
            'Bar 1',
            'Bar 2',
            'Bar 3',
            'Bar 4 · tremolo: pick each note fast and steady',
            'Bar 5 · tremolo: pick each note fast and steady',
            'Bar 6 · tremolo: pick each note fast and steady',
            'Bar 7 · tremolo: pick each note fast and steady',
            'Bar 8 · tremolo: pick each note fast and steady',
            'Bar 9 · tremolo: pick each note fast and steady',
            'Bar 10 · tremolo: pick each note fast and steady',
            'Bar 11 · tremolo: pick each note fast and steady',
            'Bar 12',
            'Bar 13',
            'Bar 14'
          ],
          rowLabels_es: [
            'Compás 1',
            'Compás 2',
            'Compás 3',
            'Compás 4 · trémolo: toca cada nota rápido y parejo',
            'Compás 5 · trémolo: toca cada nota rápido y parejo',
            'Compás 6 · trémolo: toca cada nota rápido y parejo',
            'Compás 7 · trémolo: toca cada nota rápido y parejo',
            'Compás 8 · trémolo: toca cada nota rápido y parejo',
            'Compás 9 · trémolo: toca cada nota rápido y parejo',
            'Compás 10 · trémolo: toca cada nota rápido y parejo',
            'Compás 11 · trémolo: toca cada nota rápido y parejo',
            'Compás 12',
            'Compás 13',
            'Compás 14'
          ],
          notes: [
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.25 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.25 },
            { string: 'G', fret: 1, note: 'G#', midi: 56, beats: 0.5 },
            { string: 'G', fret: 1, note: 'G#', midi: 56, beats: 0.25 },
            { string: 'D', fret: 4, note: 'F#', midi: 54, beats: 0.5 },
            { string: 'G', fret: 1, note: 'G#', midi: 56, beats: 0.25 },
            { string: 'G', fret: 1, note: 'G#', midi: 56, beats: 0.25 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.25 },
            { string: 'B', fret: 2, note: 'C#', midi: 61, beats: 0.25 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.25 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.25 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64], beats: 0.25 },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64], beats: 0.5 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.25 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.25 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.75 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 1.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
            { string: 'G', fret: 1, note: 'G#', midi: 56, beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.75 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.75 },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64], beats: 0.5 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.75 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.5 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.75 },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64], beats: 0.75 },
            { frets: [['e', 5], ['B', 7]], note: 'F#/A', midi: [69, 66], beats: 0.75 },
            { frets: [['e', 7], ['B', 9]], note: 'G#/B', midi: [71, 68], beats: 0.5 },
            { frets: [['e', 9], ['B', 10]], note: 'A/C#', midi: [73, 69], beats: 0.5 },
            { frets: [['e', 10], ['B', 12]], note: 'B/D', midi: [74, 71], beats: 0.25 },
            { frets: [['e', 11], ['B', 13]], note: 'C/D#', midi: [75, 72], beats: 0.5 },
            { frets: [['e', 12], ['B', 14]], note: 'C#/E', midi: [76, 73], beats: 0.5 },
            { frets: [['e', 11], ['B', 13]], note: 'C/D#', midi: [75, 72], beats: 0.5 },
            { frets: [['e', 10], ['B', 12]], note: 'B/D', midi: [74, 71], beats: 0.5 },
            { frets: [['e', 9], ['B', 10]], note: 'A/C#', midi: [73, 69], beats: 0.5 },
            { frets: [['e', 7], ['B', 9]], note: 'G#/B', midi: [71, 68], beats: 0.75 },
            { frets: [['e', 5], ['B', 7]], note: 'F#/A', midi: [69, 66], beats: 0.75 },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64], beats: 1 },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62], beats: 0.75 },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61], beats: 0.75 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59], beats: 0.5 },
            { string: 'B', fret: 2, note: 'C#', midi: 61, beats: 0.25 },
            { string: 'B', fret: 2, note: 'C#', midi: 61, beats: 0.25 },
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 0.25 },
            { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.25 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.25 },
            { string: 'G', fret: 0, note: 'G', midi: 55, beats: 0.25 },
            { string: 'D', fret: 4, note: 'F#', midi: 54, beats: 0.5 },
            { string: 'D', fret: 2, note: 'E', midi: 52, beats: 0.5 },
            { string: 'D', fret: 0, note: 'D', midi: 50, beats: 0.5 },
            { frets: [['B', 2], ['G', 2], ['D', 4]], note: 'F#/A/C#', midi: [61, 57, 54], beats: 0.5 },
            { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.25 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.25 },
            { frets: [['B', 2], ['G', 2], ['D', 4]], note: 'F#/A/C#', midi: [61, 57, 54], beats: 0.5 },
            { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.25 },
            { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.25 },
            { string: 'G', fret: 0, note: 'G', midi: 55, beats: 0.25 },
            { string: 'D', fret: 4, note: 'F#', midi: 54, beats: 0.25 },
            { string: 'D', fret: 2, note: 'E', midi: 52, beats: 0.25 },
            { string: 'D', fret: 0, note: 'D', midi: 50, beats: 0.25 },
            { string: 'B', fret: 6, note: 'F', midi: 65, beats: 0.5 },
            { string: 'B', fret: 6, note: 'F', midi: 65, beats: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.25 },
            { string: 'B', fret: 6, note: 'F', midi: 65, beats: 0.5 },
            { string: 'B', fret: 6, note: 'F', midi: 65, beats: 0.25 },
            { string: 'B', fret: 6, note: 'F', midi: 65, beats: 0.25 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.75 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — A, E7 and D', caption_es: 'Estrofa 2 — A, E7 y D',
          caption_power: 'Verse 2 — A5, E5 and D5', caption_power_es: 'Estrofa 2 — A5, E5 y D5',
          fromBar: 69, bars: 28,
          rows: [2, 4, 2, 2],
          rowLabels: [
            '[A] Quisiera ser un San Juan, quisiera ser un San [E7] Pedro',
            '[E7] Para venirte a cantar con la [D] música [E7] del [A] cielo',
            '[A] Quisiera ser solecito para entrar por tu [E7] ventana',
            'Y [E7] darte los buenos días, acostadita en tu [A] cama'
          ],
          rowLabels_es: [
            '[A] Quisiera ser un San Juan, quisiera ser un San [E7] Pedro',
            '[E7] Para venirte a cantar con la [D] música [E7] del [A] cielo',
            '[A] Quisiera ser solecito para entrar por tu [E7] ventana',
            'Y [E7] darte los buenos días, acostadita en tu [A] cama'
          ],
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 9 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 12 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 9 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 12 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 9 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus — E7, D, A', caption_es: 'Coro — E7, D, A',
          caption_power: 'Chorus — E5, D5, A5', caption_power_es: 'Coro — E5, D5, A5',
          fromBar: 97, bars: 8,
          rows: [2, 3],
          rowLabels: [
            '[E7] Con jazmines y flores este [D] día voy a adornar',
            'Hoy por [A] ser tu cumpleaños le [E7] venimos a can[A]tar'
          ],
          rowLabels_es: [
            '[E7] Con jazmines y flores este [D] día voy a adornar',
            'Hoy por [A] ser tu cumpleaños le [E7] venimos a can[A]tar'
          ],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64], beats: 3 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from verse 1 to the end of the last chorus without stopping.',
          text_es: 'Toca con la banda desde la estrofa 1 hasta el final del último coro, sin detenerte.' },
        { label: 'The solo on requinto', label_es: 'El solo en el requinto',
          text:    'Tap Solo and play the requinto solo with the band without stopping.',
          text_es: 'Pulsa «Solo» y toca el solo del requinto con la banda, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band, singing the words.',
          text_es: 'Desliza la velocidad a «Normal» y toca toda la canción con la banda mientras cantas la letra.' }
      ]
    },
    /* THE HELP LADDER ("More practice help", pcHelpHtml in app/cards.js), the one practice card that keeps one
       (Jonathan, 2026-12-07: "combine the two las mananitas songs"). These are the steps of the old chord ladder
       ca-34 ("Las Mañanitas — A, E7 and D", retired: see RETIRED IDS), moved here whole and in order: A, E7 and D
       one at a time, the strum in 3, the whole song with its words, then the requinto intro and outro, each of
       those two with the band (its `snippet`, drawn in the fold since this merge). Read-only folds, no ticks, so
       no saved progress rides on their order. Every other practice card still has `steps: []` (2026-10-07). */
    steps: [
      {
        label:    'Practice — The A chord',
        label_es: 'Practica — El acorde A',
        label_power:    'Practice — The A5 power chord',
        label_power_es: 'Practica — El acorde de potencia A5',
        text_power: 'Pick the A5 power chord one string at a time, then strum it, no buzz, three times in a row.',
        text_power_es: 'Toca el acorde de potencia A5 cuerda por cuerda y luego rasguéalo, sin zumbido, tres veces seguidas.',
        text: 'Pick the A chord one string at a time, A string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde A cuerda por cuerda, de la cuerda La a la mi aguda, sin zumbido, tres veces seguidas.',
        tab: {
          caption: 'A chord · don\'t play the low E string',
          caption_es: 'Acorde A · no toques la cuerda Mi grave',
          caption_power:    'A5 · only the low E, A and D strings',
          caption_power_es: 'A5 · solo las cuerdas Mi grave, La y Re',
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
          ]
        },
      },
      {
        label:    'Practice — The E7 chord',
        label_es: 'Practica — El acorde E7',
        label_power:    'Practice — The E5 power chord',
        label_power_es: 'Practica — El acorde de potencia E5',
        text_power: 'Pick the E5 power chord one string at a time, then strum it, no buzz, three times in a row.',
        text_power_es: 'Toca el acorde de potencia E5 cuerda por cuerda y luego rasguéalo, sin zumbido, tres veces seguidas.',
        text: 'Pick the E7 chord one string at a time, all six ringing, three times in a row.',
        text_es: 'Toca el acorde E7 cuerda por cuerda, las seis sin zumbido, tres veces seguidas.',
        tab: {
          caption: 'E7 chord · all six strings',
          caption_es: 'Acorde E7 · las seis cuerdas',
          caption_power:    'E5 · only the A, D and G strings',
          caption_power_es: 'E5 · solo las cuerdas La, Re y Sol',
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
          ]
        },
      },
      {
        label:    'Practice — The D chord',
        label_es: 'Practica — El acorde D',
        label_power:    'Practice — The D5 power chord',
        label_power_es: 'Practica — El acorde de potencia D5',
        text_power: 'Pick the D5 power chord one string at a time, then strum it, no buzz, three times in a row.',
        text_power_es: 'Toca el acorde de potencia D5 cuerda por cuerda y luego rasguéalo, sin zumbido, tres veces seguidas.',
        text: 'Pick the D chord one string at a time, D string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde D cuerda por cuerda, de la cuerda Re a la mi aguda, sin zumbido, tres veces seguidas.',
        tab: {
          caption: 'D chord · start on the D string',
          caption_es: 'Acorde D · empieza en la cuerda Re',
          caption_power:    'D5 · only the A, D and G strings',
          caption_power_es: 'D5 · solo las cuerdas La, Re y Sol',
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] }
          ]
        },
      },
      {
        label:    'Practice — The strum in 3',
        label_es: 'Practica — El rasgueo en 3',
        text: 'Play the tab four times without stopping, loud on every 1.',
        text_es: 'Toca la tablatura cuatro veces completa sin detenerte, fuerte en cada 1.',
        tab: {
          caption: '3 strums per bar · A · E7 · D · E7, then back to A',
          caption_es: '3 rasgueos por compás · A · E7 · D · E7, y vuelve a A',
          caption_power:    '3 strums per bar · A5 · E5 · D5 · E5, then back to A5',
          caption_power_es: '3 rasgueos por compás · A5 · E5 · D5 · E5, y vuelve a A5',
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
            { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
          ]
        },
      },
      {
        label:    'Practice — The whole song',
        label_es: 'Practica — Toda la canción',
        text: 'Play both verses and both choruses without stopping, 3 strums a bar, loud on 1.',
        text_es: 'Toca las dos estrofas y los dos coros sin detenerte, 3 rasgueos por compás, fuerte en el 1.',
        tab: {
          caption: 'Las Mañanitas · the chord in [ ] starts on the next word',
          caption_es: 'Las Mañanitas · el acorde entre [ ] empieza en la palabra siguiente',
          phrases: [
          { label: 'Verse 1 · [A] Qué linda está la mañana, en que vengo a [E7] saludarte',
            label_es: 'Estrofa 1 · [A] Qué linda está la mañana, en que vengo a [E7] saludarte',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
            ] },
          { label: '[E7] Venimos todos con gusto y [D] placer a [E7] felici[A]tarte',
            label_es: '[E7] Venimos todos con gusto y [D] placer a [E7] felici[A]tarte',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] },
          { label: '[A] El día en que tú naciste nacieron todas las [E7] flores',
            label_es: '[A] El día en que tú naciste nacieron todas las [E7] flores',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
            ] },
          { label: 'Y [E7] en la pila del bautizo can[D]taron los [E7] rui[A]señores',
            label_es: 'Y [E7] en la pila del bautizo can[D]taron los [E7] rui[A]señores',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] },
          { label: 'Chorus · [E7] Ya viene amaneciendo, ya la [D] luz del día nos dio',
            label_es: 'Coro · [E7] Ya viene amaneciendo, ya la [D] luz del día nos dio',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] }
            ] },
          { label: 'Le[A]vántate de mañana, mira [E7] que ya amane[A]ció',
            label_es: 'Le[A]vántate de mañana, mira [E7] que ya amane[A]ció',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] },
          { label: 'Verse 2 · [A] Quisiera ser un San Juan, quisiera ser un San [E7] Pedro',
            label_es: 'Estrofa 2 · [A] Quisiera ser un San Juan, quisiera ser un San [E7] Pedro',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
            ] },
          { label: '[E7] Para venirte a cantar con la [D] música [E7] del [A] cielo',
            label_es: '[E7] Para venirte a cantar con la [D] música [E7] del [A] cielo',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] },
          { label: '[A] Quisiera ser solecito para entrar por tu [E7] ventana',
            label_es: '[A] Quisiera ser solecito para entrar por tu [E7] ventana',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] }
            ] },
          { label: 'Y [E7] darte los buenos días, acostadita en tu [A] cama',
            label_es: 'Y [E7] darte los buenos días, acostadita en tu [A] cama',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] },
          { label: 'Chorus · [E7] Con jazmines y flores este [D] día voy a adornar',
            label_es: 'Coro · [E7] Con jazmines y flores este [D] día voy a adornar',
            notes: [
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] }
            ] },
          { label: 'Hoy por [A] ser tu cumpleaños le [E7] venimos a can[A]tar',
            label_es: 'Hoy por [A] ser tu cumpleaños le [E7] venimos a can[A]tar',
            notes: [
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
              { frets: [['E', 0], ['A', 2], ['D', 0], ['G', 1], ['B', 0], ['e', 0]], note: 'E7', midi: [40, 47, 50, 56, 59, 64] },
              { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] }
            ] }
          ]
        },
      },
      {
        label:    'Practice — The intro on requinto (lead guitar)',
        label_es: 'Practica — La intro en el requinto (guitarra líder)',
        text: 'Play the whole intro without stopping, at any speed, picking both notes of each pair together.',
        text_es: 'Toca toda la intro sin detenerte, a cualquier velocidad, con las dos notas de cada par juntas.',
        tab: {
          caption: 'Intro · requinto',
          caption_es: 'Intro · requinto',
          notes: [
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { string: 'B', fret: 3, note: 'D', midi: 62 },
            { string: 'B', fret: 3, note: 'D', midi: 62 },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { string: 'B', fret: 3, note: 'D', midi: 62 },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { string: 'B', fret: 3, note: 'D', midi: 62 },
            { string: 'e', fret: 0, note: 'E', midi: 64 },
            { string: 'e', fret: 2, note: 'F#', midi: 66 },
            { string: 'e', fret: 0, note: 'E', midi: 64 },
            { string: 'B', fret: 3, note: 'D', midi: 62 },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { string: 'B', fret: 0, note: 'B', midi: 59 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 0]], note: 'B/E', midi: [64, 59] },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 1, note: 'G#', midi: 56 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'D', fret: 2, note: 'E', midi: 52 },
            { string: 'D', fret: 0, note: 'D', midi: 50 },
            { string: 'A', fret: 4, note: 'C#', midi: 49 },
            { string: 'A', fret: 2, note: 'B', midi: 47 },
            { string: 'A', fret: 0, note: 'A', midi: 45 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 4, note: 'B', midi: 59 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'G', fret: 4, note: 'B', midi: 59 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'D', fret: 2, note: 'E', midi: 52 },
            { string: 'D', fret: 0, note: 'D', midi: 50 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'B', fret: 2, note: 'C#', midi: 61 },
            { string: 'G', fret: 4, note: 'B', midi: 59 },
            { string: 'G', fret: 2, note: 'A', midi: 57 },
            { string: 'D', fret: 4, note: 'F#', midi: 54 },
            { string: 'D', fret: 3, note: 'F', midi: 53 },
            { string: 'D', fret: 3, note: 'F', midi: 53 },
            { string: 'D', fret: 2, note: 'E', midi: 52 },
            { string: 'D', fret: 2, note: 'E', midi: 52 },
            { string: 'D', fret: 0, note: 'D', midi: 50 },
            { string: 'B', fret: 6, note: 'F', midi: 65 },
            { string: 'B', fret: 6, note: 'F', midi: 65 },
            { string: 'G', fret: 7, note: 'D', midi: 62 },
            { string: 'B', fret: 6, note: 'F', midi: 65 },
            { string: 'B', fret: 6, note: 'F', midi: 65 },
            { string: 'B', fret: 6, note: 'F', midi: 65 },
            { string: 'G', fret: 7, note: 'D', midi: 62 }
          ]
        },
        snippet: { track: 'las-mananitas', fromBar: 1, bars: 10,
                   label:    'The intro, with the band',
                   label_es: 'La intro, con la banda' },
      },
      {
        label:    'Practice — The outro on requinto (lead guitar)',
        label_es: 'Practica — El final en el requinto (guitarra líder)',
        text: 'Play the outro twice in a row, sliding up the neck without lifting, and let the last chord ring.',
        text_es: 'Toca el final dos veces seguidas, deslizando sin levantar los dedos, y deja sonar el último acorde.',
        tab: {
          caption: 'Outro · requinto · slide up to frets 12 and 14',
          caption_es: 'Final · requinto · desliza a los trastes 12 y 14',
          notes: [
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 0], ['B', 2]], note: 'C#/E', midi: [64, 61] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 2], ['B', 3]], note: 'D/F#', midi: [66, 62] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 4], ['B', 5]], note: 'E/G#', midi: [68, 64] },
            { frets: [['e', 5], ['B', 7]], note: 'F#/A', midi: [69, 66] },
            { frets: [['e', 5], ['B', 7]], note: 'F#/A', midi: [69, 66] },
            { frets: [['e', 5], ['B', 7]], note: 'F#/A', midi: [69, 66] },
            { frets: [['e', 12], ['B', 14]], note: 'C#/E', midi: [76, 73] },
            { frets: [['e', 12], ['B', 14]], note: 'C#/E', midi: [76, 73] },
            { frets: [['e', 9], ['B', 10], ['G', 9]], note: 'E/A/C#', midi: [73, 69, 64] }
          ]
        },
        snippet: { track: 'las-mananitas', fromBar: 105, bars: 3,
                   label:    'The end, with the band',
                   label_es: 'El final, con la banda' },
      },
    ],
  },
  /* Madrecita Querida — Play Along (Jonathan, 2026-10-16: "build a play
     along class activity for this", then the record itself). A practice
     card on the RECORD (tracks 'madrecita-querida' and 'madrecita-querida-f'
     in app.js — their comment has how the bars were found), verse 1 to the
     last chord: 4-beat bars 9-72. Like ca-35, ONE COLUMN PER CHORD with its
     held length in beats, one row per sung line, and it loops (no Song
     Journey page, so not `wholeSong`). No lyrics: the song is not public
     domain, so the rows carry no words.

     TWO KEYS (Jonathan: "Do F and G with a toggle switch. Default to G."):
     the data is written in G — G, C, D7, open chords — and keyVersions.F
     plays the record in its own key with F, Bb, C7 (or F5, Bb5, C5). See
     KEY VERSIONS in app.js (caView).

     THE CHORDS, read off the record in F (then moved up to G): madmom's
     chord recogniser, the guitarrón's note on each beat, and the harmony
     (chroma) on each 2-beat half bar, agreeing on I, IV and V7 only. Where
     the bass walks (F-D-C-A, A-Ab-G), the chord is the one the harmony
     holds: a bar on a C-A walk measured like the bars on a plain C, not like
     F, so it is C7 (D7 here). A bar with a G in the bass under the V chord
     (G-G-C-C) is written as V7 for the whole bar — the band may touch Gm7
     there; none of the readings separate the two, and V7 sounds right
     under it. The two verses are the same 32 half bars, line for line; the
     two choruses differ where the band slows down ("a llorar"): chorus 2
     holds the IV chord (C) under "en tus brazos". The bridge is the intro's
     chords. Built for students picked on the board's Who picker, like
     ca-35; since 2026-10-20 a library song, on the Songs page for everyone. */
  {
    id:    'ca-36',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-20',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    /* Key of G / Key of F switch — see KEY VERSIONS beside caView in app.js.
       The record is in F; the G track is the same record raised two half
       steps, so the chords below are G, C, D7 and F maps them back. */
    key: 'G',
    keyStart: 'G',
    keyVersions: {
      F: {
        track: 'madrecita-querida-f',
        full: {
          G:  { frets: [['E', 1], ['A', 3], ['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [41, 48, 53, 57, 60, 65] },
          C:  { frets: [['A', 1], ['D', 3], ['G', 3], ['B', 3], ['e', 1]], note: 'Bb', midi: [46, 53, 58, 62, 65] },
          D7: { frets: [['A', 3], ['D', 2], ['G', 3], ['B', 1], ['e', 0]], note: 'C7', midi: [48, 52, 58, 60, 64] },
        },
        power: {
          G:  { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
          C:  { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46] },
          D7: { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        },
      },
    },
    /* Full chords / Power chords switch (caView in app.js), Module 3's
       shapes: G5 on the low E string, C5 and D5 on the A string. */
    chordStart: 'power',   // opens on Power chords until the student picks, like ca-34 and ca-35
    chordVersions: {
      power: {
        G:  { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        C:  { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        D7: { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Madrecita Querida" - Vicente Fernández — Play Along',
    title_es: '"Madrecita Querida" - Vicente Fernández — Toca con la canción',
    intro:    'Play Madrecita Querida with the band, from the first verse to the last chord.',
    intro_es: 'Toca Madrecita Querida con la banda, de la primera estrofa al último acorde.',
    card: {
      track: 'madrecita-querida',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1', caption_es: 'Estrofa 1',
          fromBar: 9, bars: 16,
          rows: [4, 4, 2, 3, 4, 4, 2, 3],
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · the band slows down from bar 4', caption_es: 'Coro 1 · la banda va más lento desde el compás 4',
          fromBar: 25, bars: 11,
          rows: [2, 3, 2, 4],
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge', caption_es: 'Puente',
          fromBar: 36, bars: 7,
          rows: [2, 3, 3],
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as verse 1', caption_es: 'Estrofa 2 · los mismos acordes que la estrofa 1',
          fromBar: 43, bars: 16,
          rows: [4, 4, 2, 3, 4, 4, 2, 3],
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · the band slows down from bar 4', caption_es: 'Coro 2 · la banda va más lento desde el compás 4',
          fromBar: 59, bars: 9,
          rows: [2, 4, 2],
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 6 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 6 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · the band slows down', caption_es: 'Final · la banda va más lento',
          fromBar: 68, bars: 5,
          rows: [2, 5],
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Verse 1, slower', label_es: 'Estrofa 1, más lenta',
          text:    'Play verse 1 with the band without stopping.',
          text_es: 'Toca la estrofa 1 con la banda, sin detenerte.' },
        { label: 'Chorus 1, slower', label_es: 'Coro 1, más lento',
          text:    'Tap Chorus 1 and play it with the band without stopping.',
          text_es: 'Pulsa «Coro 1» y tócalo con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from verse 1 to the last chord without stopping.',
          text_es: 'Toca con la banda desde la estrofa 1 hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Arsenal Efectivo — Play Along (Jonathan, 2026-10-16: "make a class
     activity for this" with the record and a chord sheet; "like what we did
     for las mananitas"; power chords; "go ahead without lyrics"). A practice
     card on the RECORD (track 'arsenal-efectivo' in app.js — its comment has
     how the grid was found), verse 1 to the last chord: bars 20-141 of the
     6/8 grid, counted in two big beats a bar like Luna. Like ca-36, ONE
     COLUMN PER CHORD with its held length in big beats, and it loops (no
     Song Journey page, so not `wholeSong`). No lyrics: the song is not
     public domain, so the rows carry no words. One row per time through
     the chords (each row starts on B5), not per sung line: Jonathan's chord
     sheet was machine-made and its lines don't follow the record.

     POWER CHORDS ONLY (Jonathan picked power chords; the full chords are
     Bm and Bb barre chords), so no chordVersions switch. All four shapes
     sit in frets 5-9: B5 and Bb5 on the low E (7/9, 6/8), A5 on the low E
     (5/7, the Watchtower A5), E5 on the A string (7/9).

     THE CHORDS, read off the record: the harmony (chroma) on every eighth,
     matched to the chord sheet's chords, and the bass note under each big
     beat, which lands on B, E and A where the chords change. The verses are
     one 4-bar loop, B5 2 · E5 2 · A5 3 · Bb5 1 big beats; the Bb is the
     bass walking A-Bb-B back to the top, and the sheet's Bbm/Bbaug are that
     same spot. Two laps read off by a beat (verse 1 lap 3, verse 2 lap 5)
     are written as the loop: their eighth-by-eighth reading is the loop
     with a stray label. The sheet's other passing chords (F#m, C#m, F#7,
     the sus chords) last one big beat or less on the record and are folded
     into the chord around them. The bridge (bars 54-83, the spoken lines)
     changes chords at uneven times; it is the least certain part — check it
     by ear. */
  {
    id:    'ca-37',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-20',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    title:    '"Arsenal Efectivo" - Lolo Félix — Play Along',
    title_es: '"Arsenal Efectivo" - Lolo Félix — Toca con la canción',
    intro:    'Play Arsenal Efectivo with the band using B5, E5, A5 and Bb5, all between frets 5 and 9.',
    intro_es: 'Toca Arsenal Efectivo con la banda con B5, E5, A5 y Bb5, todos entre los trastes 5 y 9.',
    card: {
      track: 'arsenal-efectivo',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · one row per time through the chords · Bb5 is B5 one fret lower', caption_es: 'Estrofa 1 · una fila por cada vuelta de los acordes · Bb5 es B5 un traste más abajo',
          fromBar: 20, bars: 34,
          rows: [4, 4, 4, 4, 4, 4, 4, 3],
          notes: [
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 9 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge · the chords change at new times · follow the highlight', caption_es: 'Puente · los acordes cambian en otros momentos · sigue la marca',
          fromBar: 54, bars: 30,
          rows: [3, 3, 3, 3, 3, 3],
          notes: [
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 4 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 6 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 4 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 5 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 4 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 6 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 5 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as verse 1', caption_es: 'Estrofa 2 · los mismos acordes que la estrofa 1',
          fromBar: 84, bars: 34,
          rows: [4, 4, 4, 4, 4, 4, 4, 3],
          notes: [
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 2 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 8 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · the chords slow down', caption_es: 'Final · los acordes van más lento',
          fromBar: 118, bars: 24,
          rows: [4, 3, 3, 3],
          notes: [
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 4 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 3 },
            { frets: [['D', 8], ['A', 8], ['E', 6]], note: 'Bb5', midi: [58, 53, 46], beats: 1 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 3 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 6 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 6 },
            { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47], beats: 3 },
            { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52], beats: 2 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 9 }
          ]
        }
      ],
      checks: [
        { label: 'Verse 1, slower', label_es: 'Estrofa 1, más lenta',
          text:    'Play verse 1 with the band without stopping.',
          text_es: 'Toca la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The bridge, slower', label_es: 'El puente, más lento',
          text:    'Tap Bridge and play the bridge with the band without stopping.',
          text_es: 'Pulsa «Puente» y toca el puente con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from verse 1 to the last chord without stopping.',
          text_es: 'Toca con la banda desde la estrofa 1 hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Ella — Play Along (Jonathan, 2026-10-19: "draft a play along for ella
     by junior h as well", with the record). A practice card on the RECORD
     (track 'ella' in app.js — its comment has how the grid and the song map
     were found), from the intro's first Em (bar 11) to the last chord: bars
     11-132 of the 6/8 grid, counted in two big beats a bar like Arsenal
     Efectivo. ONE COLUMN PER CHORD with its held length in big beats, and it
     loops (no Song Journey page, so not `wholeSong`). No lyrics: the song is
     not public domain, so the rows carry no words. One row per time through
     the chords.

     THE CHORDS, read off the record: the harmony (chroma) on every half bar
     and the bass under it. The whole song is one 8-bar loop, Em 4 bars ·
     Am 3 · D 1 (8 · 6 · 2 big beats); the intro's first lap is Em 4 · Am 4.
     The bass walks D-D#-E back to Em in the D bar, and some laps play the
     D bar as half Am, half D — written as the loop. Bars 1-10 (the requinto
     alone, with a B7 hold) are left off the card. The section names are
     read off the voice, not a lyric sheet: "Verse 1" and "Verse 2" are the
     two stretches of singing and may each hold a chorus — the chords do not
     change between them.

     Full chords / Power chords switch, like ca-35: open Em, Am and D, or
     Module 3's shapes in frets 5-9 (E5 on the A string, A5 on the low E,
     D5 on the A string — ca-35's A5 and D5, ca-37's E5). Opened on Power
     chords until 2026-12-11; now on Full chords (Jonathan: "we should name
     full chords and not power chords"; Ella is planned for Semester 2's first
     days with open Em and Am).
     THE LYRICS VIEW (2026-12-11, Jonathan: "can you make chords/lyrics for
     ella"): his chart (pasted that day), retyped
     with its accents as a PRIVATE sheet like Ain't No Sunshine's:
     'private:junior-h-ella-lyrics-sheet' on SONG_FILES, read loose. Its Em7
     is Em; its D#m7 passing chords (the bass walking up to E, written on
     four lines) are left out; the card's D bar that ends each lap is named on the
     last line of each four. Every name sits on the syllable that Whisper's
     word times (his office PC, 295 of 295 chart words matched) put on that
     bar's downbeat; they agree with his chart's own Em7 / Am placements.
     Em is named on the first two lines of a verse lap (one change, R3), so
     each verse Em is written as two 4-beat notes, one per name: the dot
     moves only at a note's start, and as one 8-beat note the second name
     never lit (2026-12-13 review). The dot steps to the second line at the
     lap's bar 3. He kept every line ("i'm okay with
     those lines as long as there aren't any bad words"). The song is not
     public domain: never a sheet in sheets/, never lyrics in this file. */
  {
    id:    'ca-39',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-20',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Jonathan, 2026-12-11: "we should name full chords") — see CHORD VERSIONS in the schema doc
      power: {
        Em: { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
        Am: { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        D:  { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Ella" - Junior H — Play Along',
    title_es: '"Ella" - Junior H — Toca con la canción',
    intro:    'Play Ella with the band: Em, Am and D in the same order all the way through.',
    intro_es: 'Toca Ella con la banda: Em, Am y D en el mismo orden de principio a fin.',
    intro_power:    'Play Ella with the band: E5, A5 and D5 in the same order all the way through.',
    intro_power_es: 'Toca Ella con la banda: E5, A5 y D5 en el mismo orden de principio a fin.',
    card: {
      track: 'ella',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      otherViews: {
        lyrics: {
          sheet: 'private:junior-h-ella-lyrics-sheet',   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the band starts the loop · Em, then Am, then D', caption_es: 'Intro · la banda empieza la vuelta · Em, después Am, después D',
          caption_power: 'Intro · the band starts the loop · E5, then A5, then D5', caption_power_es: 'Intro · la banda empieza la vuelta · E5, después A5, después D5',
          fromBar: 11, bars: 16,
          rows: [2, 3],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the chords repeat every 8 bars', caption_es: 'Estrofa 1 · los acordes se repiten cada 8 compases',
          fromBar: 27, bars: 40,
          rows: [4, 4, 4, 4, 4],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · the requinto (lead guitar) plays · keep strumming the same chords', caption_es: 'Solo · toca el requinto (guitarra líder) · sigue rasgueando los mismos acordes',
          fromBar: 67, bars: 16,
          rows: [3, 3],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as verse 1', caption_es: 'Estrofa 2 · los mismos acordes que la estrofa 1',
          fromBar: 83, bars: 32,
          rows: [4, 4, 4, 4],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · two more times through · the song ends on Em', caption_es: 'Final · dos vueltas más · la canción termina en Em',
          caption_power: 'Ending · two more times through · the song ends on E5', caption_power_es: 'Final · dos vueltas más · la canción termina en E5',
          fromBar: 115, bars: 18,
          rows: [3, 4],
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 }
          ]
        }

      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* ca-58 — All Along the Watchtower — Strum Pattern (Jonathan, 2026-11-30: "make me a watchtower strumming
     pattern lesson with the A and F each Down down on beats 1 and 2 and the G an U.D.U pattern starting on the
     3 and"; "use ca-40 as a starting spot"). ca-40's card exactly (Jimi's track, the same seven sections, bars and
     laps, the low-E-rooted power chords, the chord grid) with ITS OWN STRUM, the same in both bars of the loop:
     down on 1, down on 2, nothing on the + after 2 or on 3 (the time to move to G5), then up on the + after 3,
     down on 4, up on the + after 4. A5 A5 · · G5 G5 G5 | F5 F5 · · G5 G5 G5. A TEACHING PATTERN, not the record's:
     the record's F bar is close, but its A bar plays G5 right on beat 3 (skill song-facts) — Jonathan's call.
     The rest is `{ rest: true, beats: 1 }` like ca-29's bar 2, drawn empty (restWord: false); no sheet, so
     pcSheetMap's rest-counts-as-a-change trap does not apply. No Neil version: this rhythm is set on Jimi's bars.
     ON THE SONGS PAGE (Jonathan, 2026-11-30: "can you put it in the songs part of the website so students can access
     it whenever"): `library: true`, on the More Play Along songs list for everyone — the ONE Core-song card there, an
     exception to his 2026-10-20 rule (checks.mjs 1bq, CORE_LIBRARY_OK). So it names no journey and is not
     `wholeSong` (caIsSongCard refuses both): the song loops back to the intro until Stop. Its title has no " — ",
     so the list's button reads the whole title. It started teacher-only, like ca-40, the same day. */
  {
    id:    'ca-58',
    view:  'card',    // one screen: Play song + chord grid + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    coreTile: 'all-along-the-watchtower',   // no row of its own on the Songs list: a link in the Watchtower row's Versions column (songsVersionsHtml)
    tileLink: 'Strum pattern',
    tileLink_es: 'Patrón de rasgueo',
    added: '2026-11-30',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    title:    'Watchtower Strum Pattern',
    title_es: 'Patrón de rasgueo de Watchtower',
    intro:    'Strum the Watchtower power chords with the band: down, down on A5 and F5, then up-down-up on G5.',
    intro_es: 'Rasguea los acordes de Watchtower con la banda: abajo-abajo en A5 y F5, arriba-abajo-arriba en G5.',
    card: {
      track: 'all-along-the-watchtower',   // no wholeSong: a library card loops (caIsSongCard refuses wholeSong)
      chordGrid: true,  // chord grid: cursor on the beats — see CARD in the schema doc
      everyStrum: true, // every strum gets its own chord name, like ca-29
      restWord: false,  // the gap before G5 is left empty, no "Stop" word, like ca-29
      slowest: true,    // Slowest / Slower / Slow / Normal — the student picks
      caption:    'Down on 1 and 2 · up on the + after 3, down on 4, up on the + after 4',
      caption_es: 'Abajo en 1 y 2 · arriba en el + después del 3, abajo en 4, arriba en el + después del 4',
      directions:    'Strum down, down on A5 and F5, then up, down, up on G5, with the band and without stopping.',
      directions_es: 'Rasguea abajo, abajo en A5 y F5, y luego arriba, abajo, arriba en G5, con la banda y sin detenerte.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A5 G5 F5 G5, 4 laps', caption_es: 'Intro — A5 G5 F5 G5, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — A5 G5 F5 G5, 8 laps', caption_es: 'Estrofa 1 — A5 G5 F5 G5, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — A5 G5 F5 G5, 4 laps', caption_es: 'Solo 1 — A5 G5 F5 G5, 4 vueltas',
          fromBar: 25, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — A5 G5 F5 G5, 9 laps', caption_es: 'Estrofa 2 — A5 G5 F5 G5, 9 vueltas',
          fromBar: 33, bars: 2, reps: 9,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — A5 G5 F5 G5, 15 laps', caption_es: 'Solo 2 — A5 G5 F5 G5, 15 vueltas',
          fromBar: 51, bars: 2, reps: 15,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A5 G5 F5 G5, 12 laps', caption_es: 'Estrofa 3 — A5 G5 F5 G5, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — A5 G5 F5 G5, 4 laps', caption_es: 'Final — A5 G5 F5 G5, 4 vueltas',
          fromBar: 105, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 1 },
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 0.5 },
            { rest: true, beats: 1 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 0.5 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* All Along the Watchtower — Power Chords, Old Rhythm (Jonathan,
     2026-10-22: "adapt the Watchtower power chord play along to the old
     rhythm … make it look like the single note class activity but with two
     finger power chord tab"). ca-26's card exactly — same sections, bars,
     laps and checks — with each single note turned into its two-finger
     power chord, root on the low E: A5 = 5/7, G5 = 3/5, F5 = 1/3 (since
     2026-10-26 the tab shows the three-finger shape, a pinky added on the
     D string at the ring finger's fret, like every power-chord tab). The OLD
     rhythm: one strum per chord, on the beat it lands (A5 . G5 . | F5 . G5 .),
     the rhythm ca-29 had before the method book's rhythm replaced it on
     2026-10-15. ca-29 now plays the record's rhythm (2026-10-26).
     TEACHER-ONLY (see TEACHER ONLY in the schema doc): no `journey` / `journeyLayer`
     on purpose — it is not its layer's play-along, so no song link picks it
     and the Journey page draws no tab for it (checks.mjs 1bn). */
  {
    id:    'ca-40',
    /* Jimi Hendrix / Neil Young switch — see RECORDING VERSIONS beside caView in
       app.js. The data below is Jimi's; the Neil version is built after the
       array (end of this file). */
    recording: 'jimi',
    recordingLabel: 'Jimi Hendrix', recordingLabel_es: 'Jimi Hendrix',
    recordingGroup: 'all-along-the-watchtower',
    recordingStart: 'jimi',
    recordingVersions: {
      /* Neil's own title and intro (a version-level title / intro, see RECORDING VERSIONS beside caView): this
         card's name says how it is played, and Neil's is a down-up strum on every eighth, not one strum per
         chord. The card itself (sections, caption) is built at the end of this file. */
      neil: {
        label: 'Neil Young', label_es: 'Neil Young', track: 'all-along-the-watchtower-neil',
        title:    'All Along the Watchtower in Power Chords — Down-Up Strum',
        title_es: 'All Along the Watchtower con acordes de potencia — rasgueo abajo-arriba',
        intro:    'Play the Watchtower power chords with Neil Young\'s band, strumming down and up.',
        intro_es: 'Toca los acordes de potencia de Watchtower con la banda de Neil Young, rasgueando abajo y arriba.',
        card: null
      }
    },
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    teacherOnly: true,   // console's "Teacher view songs" tab only, until moved to Class activities — see TEACHER ONLY in the schema doc
    title:    'All Along the Watchtower in Power Chords — 1 Strum per Chord',
    title_es: 'All Along the Watchtower con acordes de potencia — 1 rasgueo por acorde',
    intro:    'Play the Watchtower power chords with the band for the whole song, one strum on each chord.',
    intro_es: 'Toca los acordes de potencia de Watchtower con la banda toda la canción, un rasgueo en cada acorde.',
    card: {
      wholeSong: true,  // stops at the end of the song instead of looping
      track: 'all-along-the-watchtower',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal — the student picks
      caption:    'The whole song in power chords · 2 beats per chord',
      caption_es: 'La canción completa con acordes de potencia · 2 tiempos por acorde',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — A5 G5 F5 G5, 4 laps', caption_es: 'Intro — A5 G5 F5 G5, 4 vueltas',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 — A5 G5 F5 G5, 8 laps', caption_es: 'Estrofa 1 — A5 G5 F5 G5, 8 vueltas',
          fromBar: 9, bars: 2, reps: 8,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 — A5 G5 F5 G5, 4 laps', caption_es: 'Solo 1 — A5 G5 F5 G5, 4 vueltas',
          fromBar: 25, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 — A5 G5 F5 G5, 9 laps', caption_es: 'Estrofa 2 — A5 G5 F5 G5, 9 vueltas',
          fromBar: 33, bars: 2, reps: 9,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 — A5 G5 F5 G5, 15 laps', caption_es: 'Solo 2 — A5 G5 F5 G5, 15 vueltas',
          fromBar: 51, bars: 2, reps: 15,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 — A5 G5 F5 G5, 12 laps', caption_es: 'Estrofa 3 — A5 G5 F5 G5, 12 vueltas',
          fromBar: 81, bars: 2, reps: 12,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — A5 G5 F5 G5, 4 laps', caption_es: 'Final — A5 G5 F5 G5, 4 vueltas',
          fromBar: 105, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 2 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play the whole song with the band, intro to the end, without stopping.',
          text_es: 'Toca la canción completa con la banda, de la intro al final, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band without stopping.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda, sin detenerte.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Smells Like Teen Spirit" — Nirvana — Play Along (Jonathan, 2026-10-25:
     "make me a song play along lesson for smells like teen spirit", with
     the record; power chords). A practice card on the RECORD (track
     'smells-like-teen-spirit' in app.js — its comment has how the beat map,
     the guitar-out mix and the song map were made), bar 1 to the last chord.
     Not a Core song, so no `journey` and not `wholeSong`; like ca-37 and
     ca-39 it loops. `library: false`: it starts on the Class activities
     board, and the console's "Move to Songs" puts it on the Songs page.

     POWER CHORDS (Jonathan's pick) everywhere but the verses, root on the low E or A string:
     F5 = 1/3 and Ab5 = 4/6 on the low E, Bb5 = 1/3 and Db5 = 4/6 on the A
     string. Ab5 and Db5 reach fret 6, one past the usual fret-5 limit —
     Jonathan chose power chords knowing that.

     THE RHYTHM, read off the guitar stem folded onto the beat map: one
     strum per chord where the record changes chord — F5 on 1, Bb5 on the
     "+" after 2, Ab5 on the next 1, Db5 on the "+" after 2 (beats 1.5 · 2.5
     · 1.5 · 2.5). The record strums sixteenths through every chord; the
     card keeps the changes and drops the strumming, so the picking hand
     stays simple. The chord sections are a chord grid (each chord once, its
     count row always on, the "+" faint under Bb5 and Db5); `counts: true` is
     now only for the tab sections (verses, pre-choruses, interludes).

     THE VERSES (Jonathan, 2026-10-25: "add the very brief bit of tab for
     1st fret b and 1st fret e string for the verses … it's easy enough"):
     two single notes, plucked separately — B string fret 1 (C) on 2, high
     e fret 1 (F) on the "+" after 2, ringing through the rest of the lap.
     Read off the guitar stem: both hits land within 0.05 beat of those
     spots in every lap of verses 1 and 2. A rest fills beat 1 so the
     highlight lands on time (the `rest` note, see CARD in the schema doc). Verse 3 on
     the record has no guitar; the card plays the verse part there too
     (Jonathan's call). The pre-choruses (bars 21-28, 57-64, 101-108) play
     the same two notes plucked long (Jonathan, 2026-11-24): C on beat 1, F
     on beat 2, both ringing through the lap.

     THE CHORDS: the whole song is the F-Bb-Ab-Db riff (bass chroma per
     beat, 520 beats) except the two 4-bar interludes after choruses 1 and 2
     (bars 41-44, 77-80). Their bass walks F-Gb | C-Bb-A-Ab; the card plays
     F5 Gb5 | C5 Bb5, two beats each, with an open low E as a passing note
     on the "+" after beat 2, between F5 and Gb5 (Jonathan, 2026-11-24). */
  {
    id:    'ca-41',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-25',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    title:    '"Smells Like Teen Spirit" - Nirvana — Play Along',
    title_es: '"Smells Like Teen Spirit" - Nirvana — Toca con la canción',
    intro:    'Play Smells Like Teen Spirit with the band: F5, Bb5, Ab5 and Db5, and single notes in the verses.',
    intro_es: 'Toca Smells Like Teen Spirit con la banda: F5, Bb5, Ab5 y Db5, y notas sueltas en las estrofas.',
    card: {
      track: 'smells-like-teen-spirit',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      counts: true,     // Counts switch: for the tab sections (verses, pre-choruses, interludes) — the chord-grid sections always show their count row
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from the intro to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda desde la intro hasta el último acorde sin detenerte, cambiando justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro — F5 Bb5 Ab5 Db5, 4 laps · the band comes in on lap 3', caption_es: 'Intro — F5 Bb5 Ab5 Db5, 4 vueltas · la banda entra en la vuelta 3',
          fromBar: 1, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          chordGrid: false,  // single notes (B string, high e), not chords — keeps the note-by-note highlight
          caption: 'Verse 1 — B string fret 1, then high e fret 1, 6 laps · let them ring', caption_es: 'Estrofa 1 — cuerda Si traste 1, después cuerda mi aguda traste 1, 6 vueltas · déjalas sonar',
          fromBar: 9, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { rest: true, beats: 1 },
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 0.5 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 6.5 }
          ]
        },
        {
          label: 'Pre-chorus 1', label_es: 'Pre-coro 1',
          chordGrid: false,  // single notes (B string, high e), plucked long — Jonathan, 2026-11-24
          caption: 'Pre-chorus 1 — B string fret 1 on beat 1, high e fret 1 on beat 2, 4 laps · let them ring', caption_es: 'Pre-coro 1 — cuerda Si traste 1 en el tiempo 1, cuerda mi aguda traste 1 en el tiempo 2, 4 vueltas · déjalas sonar',
          fromBar: 21, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 1 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 7 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 — F5 Bb5 Ab5 Db5, 6 laps', caption_es: 'Coro 1 — F5 Bb5 Ab5 Db5, 6 vueltas',
          fromBar: 29, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Interlude 1', label_es: 'Interludio 1',
          chordGrid: false,  // tab, not a grid: the open low E passing note is a single note (Jonathan, 2026-11-24)
          caption: 'Interlude 1 — new chords: F5, open low E, Gb5 C5 Bb5, 2 laps', caption_es: 'Interludio 1 — acordes nuevos: F5, cuerda Mi grave al aire, Gb5 C5 Bb5, 2 vueltas',
          fromBar: 41, bars: 2, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 0.5 },
            { frets: [['D', 4], ['A', 4], ['E', 2]], note: 'Gb5', midi: [54, 49, 42], beats: 2 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          chordGrid: false,  // single notes (B string, high e), not chords — keeps the note-by-note highlight
          caption: 'Verse 2 — B string fret 1, then high e fret 1, 6 laps · let them ring', caption_es: 'Estrofa 2 — cuerda Si traste 1, después cuerda mi aguda traste 1, 6 vueltas · déjalas sonar',
          fromBar: 45, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { rest: true, beats: 1 },
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 0.5 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 6.5 }
          ]
        },
        {
          label: 'Pre-chorus 2', label_es: 'Pre-coro 2',
          chordGrid: false,  // single notes (B string, high e), plucked long — Jonathan, 2026-11-24
          caption: 'Pre-chorus 2 — B string fret 1 on beat 1, high e fret 1 on beat 2, 4 laps · let them ring', caption_es: 'Pre-coro 2 — cuerda Si traste 1 en el tiempo 1, cuerda mi aguda traste 1 en el tiempo 2, 4 vueltas · déjalas sonar',
          fromBar: 57, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 1 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 7 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 — F5 Bb5 Ab5 Db5, 6 laps', caption_es: 'Coro 2 — F5 Bb5 Ab5 Db5, 6 vueltas',
          fromBar: 65, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Interlude 2', label_es: 'Interludio 2',
          chordGrid: false,  // tab, not a grid: the open low E passing note is a single note (Jonathan, 2026-11-24)
          caption: 'Interlude 2 — F5, open low E, Gb5 C5 Bb5, 2 laps', caption_es: 'Interludio 2 — F5, cuerda Mi grave al aire, Gb5 C5 Bb5, 2 vueltas',
          fromBar: 77, bars: 2, reps: 2,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { string: 'E', fret: 0, note: 'E', midi: 40, beats: 0.5 },
            { frets: [['D', 4], ['A', 4], ['E', 2]], note: 'Gb5', midi: [54, 49, 42], beats: 2 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 2 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo — F5 Bb5 Ab5 Db5, 6 laps · the lead guitar plays · keep strumming the same chords', caption_es: 'Solo — F5 Bb5 Ab5 Db5, 6 vueltas · toca la guitarra líder · sigue rasgueando los mismos acordes',
          fromBar: 81, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          chordGrid: false,  // single notes (B string, high e), not chords — keeps the note-by-note highlight
          caption: 'Verse 3 — B string fret 1, then high e fret 1, 4 laps · let them ring', caption_es: 'Estrofa 3 — cuerda Si traste 1, después cuerda mi aguda traste 1, 4 vueltas · déjalas sonar',
          fromBar: 93, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { rest: true, beats: 1 },
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 0.5 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 6.5 }
          ]
        },
        {
          label: 'Pre-chorus 3', label_es: 'Pre-coro 3',
          chordGrid: false,  // single notes (B string, high e), plucked long — Jonathan, 2026-11-24
          caption: 'Pre-chorus 3 — B string fret 1 on beat 1, high e fret 1 on beat 2, 4 laps · let them ring', caption_es: 'Pre-coro 3 — cuerda Si traste 1 en el tiempo 1, cuerda mi aguda traste 1 en el tiempo 2, 4 vueltas · déjalas sonar',
          fromBar: 101, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { string: 'B', fret: 1, note: 'C', midi: 60, beats: 1 },
            { string: 'e', fret: 1, note: 'F', midi: 65, beats: 7 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 — F5 Bb5 Ab5 Db5, 6 laps', caption_es: 'Coro 3 — F5 Bb5 Ab5 Db5, 6 vueltas',
          fromBar: 109, bars: 2, reps: 6,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro — F5 Bb5 Ab5 Db5, 4 laps', caption_es: 'Final — F5 Bb5 Ab5 Db5, 4 vueltas',
          fromBar: 121, bars: 2, reps: 4,
          repLabel: 'Lap', repLabel_es: 'Vuelta',
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 1.5 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 2.5 },
            { frets: [['D', 6], ['A', 6], ['E', 4]], note: 'Ab5', midi: [56, 51, 44], beats: 1.5 },
            { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'Db5', midi: [61, 56, 49], beats: 2.5 }
          ]
        },
        {
          label: 'Last chord', label_es: 'Último acorde',
          caption: 'Last chord — F5 · strum once and let it ring', caption_es: 'Último acorde — F5 · rasguea una vez y deja que suene',
          fromBar: 129, bars: 2,
          notes: [
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'Chorus 1 and the new chords, slower', label_es: 'Coro 1 y los acordes nuevos, más lentos',
          text:    'Tap Chorus 1 and play chorus 1 and interlude 1 with the band without stopping.',
          text_es: 'Pulsa «Coro 1» y toca el coro 1 y el interludio 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Vuelve a la Vida" — Play Along (Jonathan, 2026-10-26: "make a song
     play along of Vuelve a la Vida - Efecto Elegante", with the record). A
     practice card on the RECORD (track 'vuelve-a-la-vida' in app.js — its
     comment has how the grid and the song map were found), bars 2-159: from
     the first sung bar to the end of the second solo. Bar 1 is a pickup and
     the sung ending (bar 160 on) has no steady beat, so both are left off.
     Counted in 3 like Las Mañanitas, ONE COLUMN PER CHORD with its held
     length in beats, one row per time through the 16-bar loop (Bb 4 · Gm 4
     · Eb 2 · Cm 2 · F 4). No lyrics: the song is not public domain.

     POWER CHORDS ONLY, in the record's key of Bb (Jonathan's pick,
     2026-10-26, over shifting the record to G for open chords): Bb5, G5,
     Eb5, C5, F5 — roots on the low E and A strings in frets 1-6, the same
     Bb5, C5 and F5 shapes as ca-41. The 2-bar band run in Interlude 1 (bars
     55-56, a scale down and back up) is a rest column. Starts on the Songs
     page like Ella (library). */
  {
    id:    'ca-42',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-10-26',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    title:    '"Vuelve a la Vida" - Efecto Elegante — Play Along',
    title_es: '"Vuelve a la Vida" - Efecto Elegante — Toca con la canción',
    intro:    'Play Vuelve a la Vida with the band using five power chords: Bb5, G5, Eb5, C5 and F5.',
    intro_es: 'Toca Vuelve a la Vida con la banda con cinco acordes de potencia: Bb5, G5, Eb5, C5 y F5.',
    card: {
      track: 'vuelve-a-la-vida',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the chords repeat every 16 bars · the first time through has one more Bb5, 2 bars long, after Eb5', caption_es: 'Estrofa 1 · los acordes se repiten cada 16 compases · la primera vez hay un Bb5 más, de 2 compases, después de Eb5',
          fromBar: 2, bars: 50,
          rows: [6, 5, 5],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 }
          ]
        },
        {
          label: 'Interlude 1', label_es: 'Interludio 1',
          caption: 'Interlude 1 · Bb5, F5, Bb5 · then stop for 2 bars while the band plays a fast run', caption_es: 'Interludio 1 · Bb5, F5, Bb5 · después para 2 compases mientras la banda toca una escala rápida',
          fromBar: 52, bars: 5,
          rows: [4],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 3 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 3 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 3 },
            { rest: true, beats: 6 }
          ]
        },
        {
          label: 'Solo 1', label_es: 'Solo 1',
          caption: 'Solo 1 · the requinto (lead guitar) plays · keep strumming the same chords', caption_es: 'Solo 1 · toca el requinto (guitarra líder) · sigue rasgueando los mismos acordes',
          fromBar: 57, bars: 16,
          rows: [5],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords, four times through', caption_es: 'Estrofa 2 · los mismos acordes, cuatro vueltas',
          fromBar: 73, bars: 64,
          rows: [5, 5, 5, 5],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 }
          ]
        },
        {
          label: 'Interlude 2', label_es: 'Interludio 2',
          caption: 'Interlude 2 · Bb5, F5, then Bb5 for 2 bars', caption_es: 'Interludio 2 · Bb5, F5 y después Bb5 por 2 compases',
          fromBar: 137, bars: 4,
          rows: [3],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 3 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 3 },
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 6 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 · the same chords, then Eb5 and F5 · the card stops on F5, and the singer ends the song without a steady beat', caption_es: 'Solo 2 · los mismos acordes, después Eb5 y F5 · la tarjeta termina en F5, y el cantante termina la canción sin un pulso fijo',
          fromBar: 141, bars: 19,
          rows: [5, 2],
          notes: [
            { frets: [['G', 3], ['D', 3], ['A', 1]], note: 'Bb5', midi: [58, 53, 46], beats: 12 },
            { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 6 },
            { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48], beats: 6 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 12 },
            { frets: [['G', 8], ['D', 8], ['A', 6]], note: 'Eb5', midi: [63, 58, 51], beats: 3 },
            { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41], beats: 6 }
          ]
        }
      ],
      checks: [
        { label: 'Verse 1, slower', label_es: 'Estrofa 1, más lenta',
          text:    'Play verse 1 with the band without stopping.',
          text_es: 'Toca la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from verse 1 to the last chord without stopping.',
          text_es: 'Toca con la banda desde la estrofa 1 hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* Power Chords on the Low E and A Strings in Time (Jonathan, 2026-10-30,
     for Monday): ca-23's Note Call, with a power chord called instead of a
     note. "G5 · root on the low E string" comes up on the beat; the student
     plays the chord, and the root fret is the answer (a tap on the root
     fret, or the mic hearing the chord: its root, its octave or the octave
     below, not the 5th — ncPowerTones). Same chunks, levels and speeds as ca-23
     (engine: renderNoteCall, drill.power). Roots on the low E and A strings
     only, so the 5th always has a string above it. */
  {
    id:    'ca-43',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Power Chords on the Low E and A Strings in Time',
    title_es: 'Acordes de potencia en las cuerdas Mi grave y La a tiempo',
    intro:    'Play each power chord as its name comes up, then turn off Show answer and pass Level 3.',
    intro_es: 'Toca cada acorde de potencia cuando aparece; luego apaga «Mostrar la respuesta» y pasa el Nivel 3.',
    steps: [
      {
        label:    'Practice — Frets 0 to 5',
        label_es: 'Practica — Trastes 0 a 5',
        drill: { type: 'notecall', power: true, strings: ['lowE', 'A'], minFret: 0, maxFret: 5 },
      },
      {
        label:    'Practice — Frets 5 to 8',
        label_es: 'Practica — Trastes 5 a 8',
        drill: { type: 'notecall', power: true, strings: ['lowE', 'A'], minFret: 5, maxFret: 8 },
      },
      {
        label:    'Practice — Frets 8 to 12',
        label_es: 'Practica — Trastes 8 a 12',
        drill: { type: 'notecall', power: true, strings: ['lowE', 'A'], minFret: 8, maxFret: 12 },
      },
      {
        label:    'Practice — The whole neck',
        label_es: 'Practica — Todo el mástil',
        drill: { type: 'notecall', power: true, strings: ['lowE', 'A'], minFret: 0, maxFret: 12 },
      },
    ],
  },
  /* ca-46 — the D D U U D U strum (Jonathan, 2026-11-03), ONE activity with
     TWO PATHS since 2026-11-04 ("merge them into one activity where the user
     picks the path they'd like to take with a preview of each"): it absorbed
     ca-47 ("Strum Pattern in Chunks", retired — see RETIRED IDS). The hand
     moves down on every number and up on every "+"; the strums land on
     1, 2, +, +, 4, +. Every board is drawn with `strum` (buildStrum in
     app.js — arrows over the count, chord names over the bars, ▶ Play strum
     sounds it), not a tab (Jonathan, 2026-11-03).

     PATHS (see PATHS atop this file): the student picks on a chooser card
     with a preview of each. `path: 'full'` — muted strings, then D5 ringing:
     the whole pattern from the first strum. `path: 'chunks'` (Jonathan,
     2026-11-03: "teach three strums and then stop, then add one and then
     stop. keep adding on" — "a separate path for students to choose"): 3
     strums, add an up, add a down, the whole pattern. The hand never stops
     on the chunks path: the part of the bar a chunk doesn't play yet is dots
     — the hand swings and misses — not a '-' stop (Jonathan, 2026-11-04,
     after an evaluation: stopping the hand trained the opposite of the
     pattern). Its first step has no got-it line on purpose (Jonathan,
     a52d087). Muted strings or D5 is the student's choice there (Jonathan,
     2026-11-04: "provide choice"); Play strum sounds D5 either way. Both
     paths then meet on the SHARED steps (no `path`): D5 C5 G5 D5, TWO bars
     each like the record's verse (song-facts: "two bars each" — it was one
     bar each until 2026-11-04), then the play-along with The Stellar
     Guitarist's "Sweet Child O' Mine" lesson from 10:20 (oEmbed-verified
     2026-11-03: "Sweet Child O' Mine - Guns & Roses Guitar Lesson Tutorial
     [Beginner Strumming & Easy Chords]"; the 10:20 start is Jonathan's).
     The "+" is said "and" — glossed once, in the caption of each path's
     first board (2026-11-04). No `journey`: it is a strum drill, not a
     Song Journey layer. Ticks are keyed by flat index, so the chunks steps
     are 3..6 whatever the student's route reads. */
  {
    id:    'ca-46',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Strum Pattern — Down, Down-Up, Up-Down-Up',
    title_es: 'Patrón de rasgueo — abajo, abajo-arriba, arriba-abajo-arriba',
    intro:    'Learn one strum pattern, then play it through the chords of "Sweet Child O\' Mine" with a video.',
    intro_es: 'Aprende un patrón de rasgueo y luego tócalo con los acordes de "Sweet Child O\' Mine" con un video.',
    paths: [
      { key: 'full',
        label:    'The whole pattern',
        label_es: 'El patrón completo',
        blurb:    'Play all six strums from the start: muted strings first, then on D5.',
        blurb_es: 'Toca los seis rasgueos desde el principio: primero con las cuerdas apagadas y luego en D5.' },
      { key: 'chunks',
        label:    'In chunks',
        label_es: 'Por partes',
        blurb:    'Start with three strums and add one at a time, until the pattern is there.',
        blurb_es: 'Empieza con tres rasgueos y agrega uno a la vez, hasta tener el patrón.' },
    ],
    steps: [
      /* ── Path "full" ── */
      {
        path: 'full',
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Mute the strings and strum the pattern 8 times in a row without stopping.',
        text_es: 'Apoya la mano de trastear sobre las cuerdas y rasguea el patrón 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.DU.UDU',   // 8 eighth notes: D down, U up, . hand moves but misses
          chords: {
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] }
          },
          bars: ['D5', 'D5'],
        },
      },
      {
        path: 'full',
        label:    'Practice — D5',
        label_es: 'Practica — D5',
        text:    'Hold D5 and strum the pattern 8 times in a row with every strum ringing.',
        text_es: 'Toca D5 y rasguea el patrón 8 veces seguidas con cada rasgueo sonando.',
        strum: {
          caption:    'D5 · the pattern 2 times',
          caption_es: 'D5 · el patrón 2 veces',
          pattern: 'D.DU.UDU',
          chords: {
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] }
          },
          bars: ['D5', 'D5'],
        },
      },
      /* ── Path "chunks" ── */
      {
        path: 'chunks',
        label:    'Practice — 3 strums',
        label_es: 'Practica — 3 rasgueos',
        text:    'Mute the strings or hold D5, strum Down, Down-Up, then swing your hand past the strings until the next 1.',
        text_es: 'Apaga las cuerdas o toca D5, rasguea abajo, abajo-arriba y mueve la mano sin tocarlas hasta el 1.',
        strum: {
          caption:    '3 strums, then swing · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: '3 rasgueos, luego mueve la mano · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.DU....',
          chords: { D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] } },
          bars: ['D5', 'D5'],
        },
      },
      {
        path: 'chunks',
        label:    'Practice — Add an up',
        label_es: 'Practica — Agrega un arriba',
        text:    'Add an up on the + after 3 and play it 4 times in a row, your hand never stopping.',
        text_es: 'Agrega un arriba en el + después del 3 y tócalo 4 veces seguidas sin detener la mano.',
        strum: {
          caption:    '4 strums, then swing',
          caption_es: '4 rasgueos, luego mueve la mano',
          pattern: 'D.DU.U..',
          chords: { D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] } },
          bars: ['D5', 'D5'],
        },
      },
      {
        path: 'chunks',
        label:    'Practice — Add a down',
        label_es: 'Practica — Agrega un abajo',
        text:    'Add a down on 4 and play it 4 times in a row, your hand never stopping.',
        text_es: 'Agrega un abajo en el 4 y tócalo 4 veces seguidas sin detener la mano.',
        strum: {
          caption:    '5 strums, then swing',
          caption_es: '5 rasgueos, luego mueve la mano',
          pattern: 'D.DU.UD.',
          chords: { D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] } },
          bars: ['D5', 'D5'],
        },
      },
      {
        path: 'chunks',
        label:    'Practice — The whole pattern',
        label_es: 'Practica — El patrón completo',
        text:    'Add the last up and play it 8 times in a row without stopping.',
        text_es: 'Agrega el último arriba y tócalo 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'The whole pattern',
          caption_es: 'El patrón completo',
          pattern: 'D.DU.UDU',
          chords: { D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] } },
          bars: ['D5', 'D5'],
        },
      },
      /* ── Shared — both paths end here ── */
      {
        label:    'Practice — D5, C5, G5',
        label_es: 'Practica — D5, C5, G5',
        text:    'Play the eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'D5 · C5 · G5 · D5 · two bars each',
          caption_es: 'D5 · C5 · G5 · D5 · dos compases cada uno',
          pattern: 'D.DU.UDU',   // 8 eighth notes: D down, U up, . hand moves but misses
          chords: {
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] },
            C5: { frets: [['A', 3], ['D', 5], ['G', 5]], midi: [48, 55, 60] },
            G5: { frets: [['E', 3], ['A', 5], ['D', 5]], midi: [43, 50, 55] }
          },
          bars: ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'],
          barsPerRow: 4,   // a row per two chords — eight bars fit the screen
        },
      },
      {
        label:    'Practice — Play along',
        label_es: 'Practica — Toca con el video',
        text:    'Play along from 10:20 with D5, C5 and G5, the pattern going through every change to the end.',
        text_es: 'Toca con el video desde 10:20 con D5, C5 y G5, sin parar el patrón en cada cambio, hasta el final.',
        video: { id: '0ASVeXINKYM', start: 620,
                 label: 'Play-along — starts at 10:20', label_es: 'Toca con el video — empieza en 10:20' },
      },
    ],
  },
  /* Call the chord (work order 2026-11-05, widget A; Day 36, reading a lyric
     sheet). The no-guitar rung under the lyric-sheet play-alongs: the record
     plays one section of a song and the student keeps one beat AHEAD of the
     chord changes — Follow shows the next chord in a big box, Call hides it
     and the student picks it. The drill reads the play-along card's own
     sections (ca-29 Watchtower, ca-33 Sweet Child; the SAME objects their
     Lyrics/Chords views read), so a change to the card's chords or
     bars moves the drill too. Focus view, label + drill on every step, no
     text: the widget carries its own directions and pass line. Engine:
     renderChordCall in app.js. Sweet Child's Call step uses the Intro, not the
     Verse: the verse is only 7 changes in two laps, the intro is the same
     D5 C5 G5 chords in 10, which is what "8 of 10" needs. */
  {
    id:    'ca-48',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Call the Chord',
    title_es: 'Di el acorde',
    steps: [
      {
        label:    'Practice — Watchtower, follow',
        label_es: 'Practica — Watchtower, seguir',
        drill: { type: 'chordcall', card: 'ca-29', section: 'Verse 1', mode: 'follow' },
      },
      {
        label:    'Practice — Watchtower, call',
        label_es: 'Practica — Watchtower, decir',
        drill: { type: 'chordcall', card: 'ca-29', section: 'Verse 1', mode: 'call' },
      },
      {
        label:    'Practice — Sweet Child verse, follow',
        label_es: 'Practica — Sweet Child, estrofa, seguir',
        drill: { type: 'chordcall', card: 'ca-33', section: 'Verse 1', mode: 'follow' },
      },
      {
        label:    'Practice — Sweet Child, call',
        label_es: 'Practica — Sweet Child, decir',
        drill: { type: 'chordcall', card: 'ca-33', section: 'Intro', mode: 'call' },
      },
    ],
  },
  /* Name the Power Chord (work order 2026-11-05, widget C; Day 39, power chord
     names from a chart). A power chord is named after its root, and the root is
     on the low E or A string — so the chord's name is the note's name plus a 5.
     Note Call's board and names (ncPool, sdNoteAt) with chord names, and no
     mic. Step 1 is Note Call on frets 5 to 12 (the frets ca-23's first two
     steps do not reach together; ca-23 itself is untouched, its steps are
     keyed). Steps 2-4 are the new `pcname` drill: fret to name, name to fret,
     both ways. Focus view, label + drill on every step, no
     text: the widget carries its own directions and its pass line (8 of 10
     with Show answer off). Engine: renderPowerName in app.js.

     ALL SIX STRINGS, THE WHOLE SHAPE (Jonathan, 2026-11-11: "roots on E and A
     but the full 3 finger power chord shape with the other strings there so
     it's not confusing. students haven't seen the partial fretboard layout").
     Every step's board draws the six strings; taps still count on the low E
     and A only. Step 1 asks for that with `board: 'all'` (a Note Call option;
     ca-23 does not set it). Steps 2-4 light the root, the 5th and the octave.
     The shape reaches two frets past its root and the board ends at fret 12,
     so the last step stops its roots at fret 10 (it was 0 to 12; his call,
     same day). Step count and order are unchanged: ticks are keyed by index. */
  {
    id:    'ca-49',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Name the Power Chord',
    title_es: 'Nombra el acorde de potencia',
    steps: [
      {
        label:    'Practice — Notes, frets 5 to 12',
        label_es: 'Practica — Notas, trastes 5 a 12',
        drill: { type: 'notecall', strings: ['lowE', 'A'], minFret: 5, maxFret: 12, board: 'all' },
      },
      {
        label:    'Practice — Fret to name, frets 0 to 7',
        label_es: 'Practica — Del traste al nombre, trastes 0 a 7',
        drill: { type: 'pcname', mode: 'name', minFret: 0, maxFret: 7 },
      },
      {
        label:    'Practice — Name to fret, frets 0 to 7',
        label_es: 'Practica — Del nombre al traste, trastes 0 a 7',
        drill: { type: 'pcname', mode: 'fret', minFret: 0, maxFret: 7 },
      },
      {
        label:    'Practice — Both ways, frets 0 to 10',
        label_es: 'Practica — En los dos sentidos, trastes 0 a 10',
        drill: { type: 'pcname', mode: 'both', minFret: 0, maxFret: 10 },
      },
    ],
  },
  /* Call the Chord — "the cure" (2026-11-05; Day 38, which Jonathan turned into a
     practice day: "you propose something"). The same Follow and Call drill as
     ca-48 on the song's own play-along card (ca-30, the same sections its
     Lyrics/Chords view reads): the verses (A5 C5 F5, four beats a chord) and the
     chorus (D5 F5 C5 G5). Data only — no new engine. Luna has two chords and
     Seven Nation Army is a one-bar riff whose changes come closer than a beat,
     so neither makes a fair Call step. Focus view, label + drill on every step,
     no text. Engine: renderChordCall in app.js; checks.mjs 1cn pins all eight
     drills of ca-48 and ca-50. */
  {
    id:    'ca-50',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Call the Chord: "the cure"',
    title_es: 'Di el acorde: "the cure"',
    steps: [
      {
        label:    'Practice — "the cure" verses, follow',
        label_es: 'Practica — Estrofas de "the cure", seguir',
        drill: { type: 'chordcall', card: 'ca-30', section: '2 Verses', mode: 'follow' },
      },
      {
        label:    'Practice — "the cure" verses, call',
        label_es: 'Practica — Estrofas de "the cure", decir',
        drill: { type: 'chordcall', card: 'ca-30', section: '2 Verses', mode: 'call' },
      },
      {
        label:    'Practice — "the cure" chorus, follow',
        label_es: 'Practica — Coro de "the cure", seguir',
        drill: { type: 'chordcall', card: 'ca-30', section: 'Chorus 1', mode: 'follow' },
      },
      {
        label:    'Practice — "the cure" chorus, call',
        label_es: 'Practica — Coro de "the cure", decir',
        drill: { type: 'chordcall', card: 'ca-30', section: 'Chorus 1', mode: 'call' },
      },
    ],
  },
  /* "Perdón Mamá" — Play Along (Jonathan, 2026-11-09: "make a more play along
     song activity for it with power chords and actual chords", with the
     Rembeats record and its Moises chord chart). A practice card on the
     RECORD (track 'perdon-mama' in app.js — its comment has how the grid and
     the song map were found), bars 1-113, the whole song, and it loops (no
     Song Journey page, so not `wholeSong`). No lyrics: the song is not public
     domain, so the rows carry no words. Four-bar rows, as ca-39.

     6/8, COUNTED IN TWO BIG BEATS A BAR like Arsenal Efectivo and Luna
     (Jonathan picked this over 3/4 and 4/4, 2026-11-10, after the review
     measured the record's accents: strong every 6 pulses, the bass cell
     root-root-fifth every 3 pulses). Every `beats` below is a big beat: one
     bar = 2.

     THE CHORDS: Moises' chart for this record (key E major) gives C#m, B,
     F#m and A, with C#m7, F#m7, Amaj7 and one E around them. The record is
     ONE 8-bar loop all the way through, one chord per bar: C#m C#m | B B |
     F#m F#m | A | B (16 big beats). The bass agrees with that on 93% of the
     pulses; an A one pulse before the B, which the first build wrote, is
     C#m with its fifth in the bass (G# 49% of laps, A 16%), so it is gone.
     The sevenths and the E (Amaj7's top) are folded into the plain chord.
     THE BAR GRID: bar 1 is the first loud C#m, pulse 2 of the file (the two
     pulses before it are a near-silent lead-in); the five signs that agree
     are the first loud hit, the bass cell starts, every chord change, the
     strongest accent and the final C#m. Song map in these bars: band alone
     1-16, singing from about bar 18 to 49, band alone to 65, singing from
     about 66 to 103, band alone to 112, the last C#m at bar 113 ringing to
     the end (the section edges sit on laps, so they are within a bar).

     Full chords / Power chords switch, like ca-39. Full chords are the
     record's key as barre chords (C#m and B on the A-string shape, F#m on
     the low-E shape, open A); power chords sit in frets 2-7 (F#5 and A5 on
     the low E, B5 and C#5 on the A string). Opens on Power chords. */
  {
    id:    'ca-51',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-11-09',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordStart: 'power',   // opens on Power chords until the student picks — see CHORD VERSIONS in the schema doc
    chordVersions: {
      power: {
        'C#m': { frets: [['G', 6], ['D', 6], ['A', 4]], note: 'C#5', midi: [61, 56, 49] },
        'B':   { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47] },
        'F#m': { frets: [['D', 4], ['A', 4], ['E', 2]], note: 'F#5', midi: [54, 49, 42] },
        'A':   { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
      },
    },
    title:    '"Perdón Mamá" - Chuy Montana — Play Along',
    title_es: '"Perdón Mamá" - Chuy Montana — Toca con la canción',
    intro:    'Play Perdón Mamá with the band: C#m, B, F#m and A in the same eight-bar loop all the way through.',
    intro_es: 'Toca Perdón Mamá con la banda: C#m, B, F#m y A en la misma vuelta de ocho compases de principio a fin.',
    intro_power:    'Play Perdón Mamá with the band: C#5, B5, F#5 and A5 in the same eight-bar loop all the way through.',
    intro_power_es: 'Toca Perdón Mamá con la banda: C#5, B5, F#5 y A5 en la misma vuelta de ocho compases de principio a fin.',
    card: {
      track: 'perdon-mama',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the band plays alone · the eight-bar loop, two times', caption_es: 'Intro · la banda toca sola · la vuelta de ocho compases, dos veces',
          fromBar: 1, bars: 16,
          notes: [
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the same eight bars, four times', caption_es: 'Estrofa 1 · los mismos ocho compases, cuatro veces',
          fromBar: 17, bars: 32,
          notes: [
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 }
          ]
        },
        {
          label: 'Interlude', label_es: 'Interludio',
          caption: 'Interlude · the singing stops and the band keeps going · two times', caption_es: 'Interludio · se acaba el canto y la banda sigue · dos veces',
          fromBar: 49, bars: 16,
          notes: [
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same eight bars, five times', caption_es: 'Estrofa 2 · los mismos ocho compases, cinco veces',
          fromBar: 65, bars: 40,
          notes: [
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · one more time through · the song ends on C#m', caption_es: 'Final · una vuelta más · la canción termina en C#m',
          caption_power: 'Ending · one more time through · the song ends on C#5', caption_power_es: 'Final · una vuelta más · la canción termina en C#5',
          fromBar: 105, bars: 9,
          notes: [
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 4], ['e', 2]], note: 'B', midi: [47, 54, 59, 63, 66], beats: 2 },
            { frets: [['A', 4], ['D', 6], ['G', 6], ['B', 5], ['e', 4]], note: 'C#m', midi: [49, 56, 61, 64, 68], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* The strum-pattern check as its own activity (Jonathan, 2026-11-14: "make
     the listening coach part a more obvious step that students have to do",
     "Its own activity", done after "2 full rounds"). One step: ca-46's last
     eight bars with the Listening Coach button (coach-strumcheck.js); the step
     ticks itself after two full rounds (LISTEN ROUNDS above). ca-46 keeps its
     steps and no longer carries the button. */
  {
    id:    'ca-52',
    title:    'Strum Pattern check',
    title_es: 'Chequeo del patrón de rasgueo',
    steps: [
      {
        label:    'Play for feedback — D5, C5, G5',
        label_es: 'Toca para recibir comentarios — D5, C5, G5',
        text:    'Play the eight bars, two full rounds, with the button under them.',
        text_es: 'Toca los ocho compases, dos rondas completas, con el botón de abajo.',
        listenRounds: 2,
        strum: {
          caption:    'D5 · C5 · G5 · D5 · two bars each',
          caption_es: 'D5 · C5 · G5 · D5 · dos compases cada uno',
          pattern: 'D.DU.UDU',   // 8 eighth notes: D down, U up, . hand moves but misses
          chords: {
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] },
            C5: { frets: [['A', 3], ['D', 5], ['G', 5]], midi: [48, 55, 60] },
            G5: { frets: [['E', 3], ['A', 5], ['D', 5]], midi: [43, 50, 55] }
          },
          bars: ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'],
          barsPerRow: 4,   // a row per two chords — eight bars fit the screen
          bpm: 85,         // the slider's first tempo (Jonathan, 2026-11-14: "it also seemed to be default 60"; buildStrum's default is 60)
          listen: true,    // the strum-pattern check (coach-strumcheck.js); 1eh pins it to this step alone
        },
      },
    ],
  },
  /* ca-53 — ca-46's lesson carried on into the chorus (Jonathan, 2026-11-16:
     "add on to the sweet child strum lesson class activity to include the
     chorus strums ... a single journey only one ... a new class activity").
     ONE path for everyone (no `paths`, no chooser): it follows ca-46's
     "full" path — muted strings, then the chords (the one-chord A5 step was
     removed 2026-11-17 by Jonathan; ticks are by step number, so an old
     step-2 tick now shows on the chords step: his call).
     THE PATTERN is Jonathan's, typed by him 2026-11-16 from that day's
     slides: D on 1, U on the + of 2, D on 4, U on the + of 4 — the same on
     every chorus bar. The hand still swings down on every number and up on
     every "+"; the dots are the misses. THE CHORDS are the site's (ca-33's
     Chorus sections): A5 C5 D5 D5, one bar each. A5 is the open shape here,
     next to C5 (song-facts: Sweet Child's activities play A5 open next to
     C5). No strum check (the lead's call, 2026-11-16: 1eh pins the button
     to ca-52 alone) and no video (no watch range checked for the chorus).
     No `journey`: a strum drill, like ca-46. */
  {
    id:    'ca-53',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Strum Pattern — The Chorus',
    title_es: 'Patrón de rasgueo — El coro',
    intro:    'Learn the chorus strum pattern of "Sweet Child O\' Mine", then play it through the chorus chords.',
    intro_es: 'Aprende el patrón de rasgueo del coro de "Sweet Child O\' Mine" y luego tócalo con los acordes del coro.',
    steps: [
      {
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Press ▶ to hear the pattern, then mute the strings and strum it 8 times in a row without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón y luego rasguéalo con las cuerdas apagadas 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D..U..DU',   // 8 eighth notes: D on 1, U on + of 2, D on 4, U on + of 4; . hand moves but misses
          chords: {
            A5: { frets: [['A', 0], ['D', 2], ['G', 2]], midi: [45, 52, 57] }
          },
          bars: ['A5', 'A5', 'A5', 'A5'],   // A5 only for ▶ Play strum's sound; hideNames keeps it off the chart
          barsPerRow: 4,   // four bars on one line (Jonathan, 2026-11-17)
          bpm: 85,         // the slider's first tempo (Jonathan, 2026-11-17: "start ca-53 at 85 bpm")
          hideNames: true, // muted: no chord name over the bars (Jonathan, 2026-11-17)
        },
      },
      {
        label:    'Practice — A5, C5, D5',
        label_es: 'Practica — A5, C5, D5',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'Chorus · A5 · C5 · D5 · D5 · one bar each',
          caption_es: 'Coro · A5 · C5 · D5 · D5 · un compás cada uno',
          pattern: 'D..U..DU',
          chords: {
            A5: { frets: [['A', 0], ['D', 2], ['G', 2]], midi: [45, 52, 57] },
            C5: { frets: [['A', 3], ['D', 5], ['G', 5]], midi: [48, 55, 60] },
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] }
          },
          bars: ['A5', 'C5', 'D5', 'D5', 'A5', 'C5', 'D5', 'D5'],
          barsPerRow: 4,   // the chorus on one row, shown twice (Jonathan, 2026-11-17)
          bpm: 85,         // the slider's first tempo (Jonathan, 2026-11-17)
        },
      },
    ],
  },
  /* ca-55 — Echo — Power Chord Strums (Jonathan, 2026-11-26: "create an echo activity … for sweet child of mine",
     then the same day: start on made-up D5 / C5 / G5 phrases, not the song, and work up step by step to its own strum
     patterns — "it kind of tricks students into practicing the verse and chorus patterns"). A new format: the site
     plays a short phrase (Listen), then leaves the same length for the student to play it back (Your turn), then
     "Got it" / "Again" / "Next phrase". Nothing listens (the mic does not work in his room) and nothing is saved but
     the step's own tick. Engine: renderEcho, app/echo.js; checks.mjs 1fi.
     THE TITLE AND DIRECTIONS NEVER NAME THE SONG (his call): the reveal is the drill's last screen, which names the
     sections the band phrases were (from ca-33) and the song.
     THE LADDER, 13 phrases, each one step from the one before:
       1-3   one chord each, D5, C5, G5, four downs a bar (D.D.D.D.), 80 BPM: the shapes and a steady hand;
       4     the first change, D5 to C5, same downs, 85;
       5-6   ups come in, C5 to G5 (D.DU D.DU), then G5 to D5 (D.DU.UD.: ca-46's chunks rung), 90;
       7-9   the verse strum (D.DU.UDU, ca-46's pattern) on D5, then on D5 D5 C5 C5 and G5 G5 D5 D5 — the verse's
             two halves, still the site's sound, 100;
       10    toward the chorus strum, A5 to C5 (D.....DU), 100;
       11    the chorus strum (D..U..DU, ca-53's pattern) on A5 C5 D5 D5 — the chorus chords, 110;
       12-13 the real thing WITH THE RECORD: ca-33's Verse 1 (bars 25-32, its first lap) and Chorus 1 (bars 41-44),
             read by reference (echoModel refuses chords that are not the card's), Listen on the full mix and Your
             turn on the rhythm-down mix.
     Made-up phrases play at 0.8 of their BPM on Slower (the default, as every drill here), so 64 up to 88; the record
     phrases at Slower are the slow file, 100, and 125 at Normal. Chord shapes are ca-46's and ca-53's (A5 open, as
     ca-33 and ca-53 play it next to C5). Like ca-48 (Call the Chord): Focus view, one step, label + drill and no text:
     the widget carries its one direction line (echo.intro). No `journey`: it would name the song. Unplaced: BUILT
     until Jonathan puts it on the console board. */
  {
    id:    'ca-55',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Echo — Power Chord Strums',
    title_es: 'Eco — Rasgueos con acordes de potencia',
    intro:    'Hear a short power-chord strum, then play it back in time.',
    intro_es: 'Escucha un rasgueo corto con acordes de potencia y luego tócalo a tiempo.',
    steps: [
      {
        label:    'Practice — Echo, phrase by phrase',
        label_es: 'Practica — Eco, frase por frase',
        drill: { type: 'echo', card: 'ca-33',
          chords: {
            D5: { frets: [['A', 5], ['D', 7], ['G', 7]], midi: [50, 57, 62] },
            C5: { frets: [['A', 3], ['D', 5], ['G', 5]], midi: [48, 55, 60] },
            G5: { frets: [['E', 3], ['A', 5], ['D', 5]], midi: [43, 50, 55] },
            A5: { frets: [['A', 0], ['D', 2], ['G', 2]], midi: [45, 52, 57] }
          },
          phrases: [
            { pattern: 'D.D.D.D.', bars: ['D5', 'D5'], bpm: 80 },
            { pattern: 'D.D.D.D.', bars: ['C5', 'C5'], bpm: 80 },
            { pattern: 'D.D.D.D.', bars: ['G5', 'G5'], bpm: 80 },
            { pattern: 'D.D.D.D.', bars: ['D5', 'C5'], bpm: 85 },
            { pattern: 'D.DUD.DU', bars: ['C5', 'G5'], bpm: 90 },
            { pattern: 'D.DU.UD.', bars: ['G5', 'D5'], bpm: 90 },
            { pattern: 'D.DU.UDU', bars: ['D5', 'D5'], bpm: 100 },
            { pattern: 'D.DU.UDU', bars: ['D5', 'D5', 'C5', 'C5'], bpm: 100 },
            { pattern: 'D.DU.UDU', bars: ['G5', 'G5', 'D5', 'D5'], bpm: 100 },
            { pattern: 'D.....DU', bars: ['A5', 'C5'], bpm: 100 },
            { pattern: 'D..U..DU', bars: ['A5', 'C5', 'D5', 'D5'], bpm: 110 },
            { pattern: 'D.DU.UDU', bars: ['D5', 'D5', 'C5', 'C5', 'G5', 'G5', 'D5', 'D5'], record: { section: 'Verse 1', fromBar: 25 } },
            { pattern: 'D..U..DU', bars: ['A5', 'C5', 'D5', 'D5'], record: { section: 'Chorus 1', fromBar: 41 } }
          ] },
      },
    ],
  },
  /* ca-54 — Sweet Child O' Mine — Speed Ladder (Jonathan, 2026-11-24; his Semester 1 Calendar, Day 39: "Sweet Child
     speed ladder"; WORK-ORDER-sweet-child-speed-ladder). The Unit 3 assessment's Task 1 is this song at the record's
     tempo, verse and chorus only (2026-10-29): this card climbs there. ca-33's Verse 1 (bars 25-40) and Chorus 1
     (bars 41-48), by reference (joined after the array), in power chords, read from a lyric sheet cut from
     sheets/sweet-child-o-mine.pdf to those two parts (sheets/sweet-child-o-mine-verse-chorus.pdf, one column, 14 chord
     names = 13 chord changes + the verse's second lap, which opens on a D5 still ringing and is named again). It opens
     on the sheet, with the Chords and Tab views of ca-33's switch.
     THE LADDER: four stops, 90 · 100 · 112 · 125 BPM. The bottom stop is the slow file (100) at 0.9 (`slowestRate`),
     not the site's usual 0.8; the card opens on it (`startStop`, the one card that does not open on Normal 1x, release day aside: RELEASE DAY in app/cards.js).
     ONE ROUND (`rounds`, app/cards.js; app/cards-loop.js; Jonathan, 2026-11-24: "it should play once through verse at
     each speed ... remove the separate verse and chorus parts"): the verse and chorus as one lap, Play starts it at 90 and
     climbs 90 -> 100 -> 112 -> 125 (`buildLaps`: 1). After each time through the song STOPS and asks (pcLadderAsk):
     "Got it" plays the next speed, "Practice again" plays the same one; at 125 "Got it" finishes. Two checks (up to 112, then record
     speed, the assessment's target): plain checks, no Level up; no Song Journey button. */
  {
    id:    'ca-54',
    view:  'card',    // one screen: Play song + sheet + checks — see CARD in the schema doc
    title:    '"Sweet Child" — Speed Up and Memorize It',   // Jonathan, 2026-12-01 (was "Sweet Child O' Mine — Speed Ladder")
    title_es: '"Sweet Child" — Acelera y memorízala',
    intro:    'Climb to record speed on the verse and chorus as the chord names fade.',
    intro_es: 'Sube a la velocidad de la grabación en la estrofa y el coro mientras se borran los acordes.',
    card: {
      track: 'sweet-child-o-mine',
      fadeClimb: true,     // FADE AS YOU CLIMB (app/fade.js; Jonathan, 2026-12-01): every name at 90, half at 100, about a quarter at 112, none at 125
      recordCompare: true,   // Record mine / Play mine / Play the model (Jonathan, 2026-11-27): one time through the round at the stop shown
      slowest: true,       // four-way speed control: Slowest / Slower / Slow / Normal
      slowestRate: 0.9,    // this card's bottom stop: the slow file (100) at 0.9 = 90 (the site's usual is 0.8 = 80)
      startStop: 'slowest',   // opens on the bottom stop, 90 (every other card opens on Normal, but on its release day)
      buildLaps: 1,        // a round climbs one stop after ONE time through (Build up speed's usual is two)
      sheet: 'sheets/sweet-child-o-mine-verse-chorus.pdf',
      sheetColumns: 1,     // one column, read line by line
      sheetNamedAgain: ['Verse 1'],   // the second lap opens on the sheet's D5, though it is still ringing (as ca-33's Lyrics view)
      sheetChords: 14,     // chord names on the sheet = 13 chord changes + 1 D5 named again (checks.mjs 1bf2)
      caption:    'Lyrics and chords · verse and chorus',
      caption_es: 'Letra y acordes · estrofa y coro',
      sections: null,      // ca-33's Verse 1 and Chorus 1 — joined after the array, below
      rounds: [
        // ONE round: the verse and chorus as one lap, climbing 90 -> 100 -> 112 -> 125 (no buttons: Play starts it).
        { label: 'Verse + Chorus',  label_es: 'Estrofa + coro',  what: 'Verse + Chorus',  what_es: 'Estrofa + coro', from: 0, to: 1, startStop: 0 }
      ],
      checks: [
        { label: 'Up to 112', label_es: 'Hasta 112',
          text:    'Play the verse and chorus one time through at 90, 100 and 112 BPM.',
          text_es: 'Toca la estrofa y el coro una vez a 90, 100 y 112 BPM.' },
        { label: 'Record speed', label_es: 'La velocidad de la grabación',
          text:    'Play the verse and chorus one time through at record speed, 125 BPM.',
          text_es: 'Toca la estrofa y el coro una vez a la velocidad de la grabación, 125 BPM.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* ca-57 — Spot the Mistake (Jonathan, 2026-11-27, WORK-ORDER-spot-record-wording Part 2; skill in-class-activities
     shapes/15-spot-the-mistake.md, which was proposal P3). A listening drill with a real score and no mic: the site plays
     a line from a practice card with ONE thing wrong and the student taps where. It works with no guitar in hand.
     Step 1 is ca-10's riff (one note moved a fret or two on its own string), step 2 is ca-29's Verse 1 (one chord
     played as another chord of the line). Both read the cards' own sections by reference (spotModel, app/drills-spot.js),
     so a change to those cards moves the drill too; the wrong note or chord is made by a rule in the code, never typed
     here. Ten rounds, 8 to pass, at most two "Play again" a round. Like ca-48 (Call the Chord): Focus view, label +
     drill on every step, no text and no intro: the widget carries its one direction line (spot.introNotes /
     spot.introChords) and its pass line. Nothing is stored. Unplaced and undated: BUILT until Jonathan places and
     dates it on the console board. */
  {
    id:    'ca-57',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Spot the Mistake',
    title_es: 'Encuentra el error',
    steps: [
      {
        label:    'Practice — Seven Nation Army riff',
        label_es: 'Practica — El riff de Seven Nation Army',
        drill: { type: 'spot', card: 'ca-10', section: 'The riff', rounds: 10 },
      },
      {
        label:    'Practice — Watchtower verse chords',
        label_es: 'Practica — Acordes de la estrofa de Watchtower',
        drill: { type: 'spot', card: 'ca-29', section: 'Verse 1', chords: true, rounds: 10 },
      },
    ],
  },
  /* "La Bamba" - Ritchie Valens — Play Along (Jonathan, 2026-12-01; on the RECORD since 2026-12-07, when he sent the
     Ritchie Valens single, "use it to make the la bamba play along better instead of with midi audio"). A practice
     card on the record (track 'la-bamba' in app/snippets.js: ONE private file, his mp3 levelled to the cure, no slow
     file; its comment has how the beat map was measured), bars 1-76, the whole song up to the fade, and it loops (no
     Song Journey page, so not `wholeSong`). No lyrics: a coded card shows none, and the record is not public domain.
     THE CHORDS: C, F, G, F, two beats each, the same two-bar loop the whole way (I IV V IV, the progression "Twist
     and Shout" took from this record). Measured, not from a chart: chroma per half bar over the 68 bars after the
     intro picks C, F, G and then F or C (never G) for the four halves; the 2026-12-01 made-up track's C F | G (G a
     whole bar, the chord list Jonathan approved for the traditional song) does not fit the record's second half of
     the G bar. SECTIONS: the intro is the guitar alone for four bars (nothing under 100 Hz until bar 5), then the
     band; verse 1 9-42, guitar solo 43-58, verse 2 59-72, ending 73-76 (Jonathan, 2026-12-09: "do your best", the
     lead cannot hear the record). The solo is the one stretch with no singing: the 1-4 kHz onset strength per bar
     (consonants) stays at or under the song's median on all 16 bars 43-58 and goes over it on 18 of 34 bars before
     and 11 of 18 after; the voice-band strip (playalong-measure.py) is lowest there too. Where verse 1 turns into
     the "bamba, bamba" lines is not measured, so the verses are not split further. The record fades out over bars
     76-77, so the card ends at bar 76.
     Full chords: frets 1-3; power chords: frets 1-5. */
  {
    id:    'ca-59',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-01',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordStart: 'power',   // opens on Power chords until the student picks — see CHORD VERSIONS in the schema doc
    chordVersions: {
      power: {
        'C': { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        'F': { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
      },
    },
    title:    '"La Bamba" - Ritchie Valens — Play Along',
    title_es: '"La Bamba" - Ritchie Valens — Toca con la canción',
    intro:    'Play La Bamba with the band: C, F, G and F, two beats each, the same two bars all the way through.',
    intro_es: 'Toca La Bamba con la banda: C, F, G y F, dos tiempos cada uno, la misma vuelta de principio a fin.',
    intro_power:    'Play La Bamba with the band: C5, F5, G5 and F5, two beats each, the same two bars all the way through.',
    intro_power_es: 'Toca La Bamba con la banda: C5, F5, G5 y F5, dos tiempos cada uno, la misma vuelta de principio a fin.',
    card: {
      track: 'la-bamba',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the guitar alone, then the band comes in at bar 5 · the two-bar loop, four times', caption_es: 'Intro · la guitarra sola, luego entra la banda en el compás 5 · la vuelta de dos compases, cuatro veces',
          fromBar: 1, bars: 8,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the singing starts · the same two bars, seventeen times', caption_es: 'Estrofa 1 · empieza el canto · los mismos dos compases, diecisiete veces',
          fromBar: 9, bars: 34,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        },
        {
          label: 'Guitar solo', label_es: 'Solo de guitarra',
          caption: 'Guitar solo · the singing stops · the same two bars, eight times', caption_es: 'Solo de guitarra · se acaba el canto · los mismos dos compases, ocho veces',
          fromBar: 43, bars: 16,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the singing comes back · the same two bars, seven times', caption_es: 'Estrofa 2 · vuelve el canto · los mismos dos compases, siete veces',
          fromBar: 59, bars: 14,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · the same two bars, two more times · the record fades out', caption_es: 'Final · los mismos dos compases, dos veces más · la grabación se apaga poco a poco',
          fromBar: 73, bars: 4,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "House of the Rising Sun" — Play Along (Jonathan, 2026-12-01; the whole song from his chart, 2026-12-07). A practice
     card on a made-up backing track (track 'house-of-the-rising-sun' in app/snippets.js — its comment has how the grid
     was found), bars 1-171, the whole song, and it loops (no Song Journey page, so not `wholeSong`). THE CHORDS AND
     THE FORM are Jonathan's chart (2026-12-07, sheets/house-of-the-rising-sun.pdf, his chords over the lyrics; a
     public-domain song): intro, six verses with an interlude after each of the first five, a solo after verse 3, a
     second solo after verse 6 that ends on Dm, and an Am-Dm outro. One chord a bar of 6/8; the E under "Rising Sun"
     is two bars (the chart names it once). A verse starts on its E, the bar of the first sung word. The track has no
     melody and no singing. It OPENS ON THE LYRICS VIEW (Jonathan, 2026-12-07: "lyrics over chords ... default the
     play along to that version"): his chart as is, the dot on the chord being played; the sheet's 164 chord names
     are the card's 164 chord changes (checks.mjs 1er). Opens on Full chords by default (the sheet names them; the class
     setting, CHORD VERSIONS above); the Power switch stays. Full chords: frets 0-3; power chords: frets 5-10. */
  {
    id:    'ca-60',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-01',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default, the names on the lyric sheet — see CHORD VERSIONS in the schema doc
      power: {
        'Am': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'C': { frets: [['D', 10], ['A', 10], ['E', 8]], note: 'C5', midi: [60, 55, 48] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'Dm': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'F': { frets: [['G', 10], ['D', 10], ['A', 8]], note: 'F5', midi: [65, 60, 53] },
        'E': { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
      },
    },
    title:    '"House of the Rising Sun" - Traditional — Play Along',
    title_es: '"House of the Rising Sun" - Tradicional — Toca con la canción',
    intro:    'Play House of the Rising Sun with the band from the lyric sheet: Am, C, D, F, E and Dm.',
    intro_es: 'Toca House of the Rising Sun con la banda desde la hoja de letra: Am, C, D, F, E y Dm.',
    intro_power:    'Play House of the Rising Sun with the band from the lyric sheet: A5, C5, D5, F5 and E5.',
    intro_power_es: 'Toca House of the Rising Sun con la banda desde la hoja de letra: A5, C5, D5, F5 y E5.',
    card: {
      track: 'house-of-the-rising-sun',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      // The card opens on this view (CARD VIEWS, app/cards-views.js); Chords is the chord grid below.
      otherViews: {
        lyrics: {
          caption:    'Lyrics and chords · one chord a bar · the E under "Rising Sun" is two bars',
          caption_es: 'Letra y acordes · un acorde por compás · la E de "Rising Sun" dura dos compases',
          sheet: 'sheets/house-of-the-rising-sun.pdf',
          sheetChords: 164, // chord names on the sheet = chord changes in the notes (checks.mjs 1er)
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · guitar alone · Am, C, D, F, Am, E, Am', caption_es: 'Intro · la guitarra sola · Am, C, D, F, Am, E, Am',
          caption_power: 'Intro · guitar alone · A5, C5, D5, F5, A5, E5, A5', caption_power_es: 'Intro · la guitarra sola · A5, C5, D5, F5, A5, E5, A5',
          fromBar: 1, bars: 7,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · sixteen bars, one chord a bar · E is two bars', caption_es: 'Estrofa 1 · dieciséis compases, un acorde por compás · E dura dos compases',
          caption_power: 'Verse 1 · sixteen bars, one chord a bar · E5 is two bars', caption_power_es: 'Estrofa 1 · dieciséis compases, un acorde por compás · E5 dura dos compases',
          fromBar: 8, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 1', label_es: 'Interludio 1',
          caption: 'Interlude 1 · C, D, F, Am, E, Am', caption_es: 'Interludio 1 · C, D, F, Am, E, Am',
          caption_power: 'Interlude 1 · C5, D5, F5, A5, E5, A5', caption_power_es: 'Interludio 1 · C5, D5, F5, A5, E5, A5',
          fromBar: 24, bars: 6,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · sixteen bars, one chord a bar · E is two bars', caption_es: 'Estrofa 2 · dieciséis compases, un acorde por compás · E dura dos compases',
          caption_power: 'Verse 2 · sixteen bars, one chord a bar · E5 is two bars', caption_power_es: 'Estrofa 2 · dieciséis compases, un acorde por compás · E5 dura dos compases',
          fromBar: 30, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 2', label_es: 'Interludio 2',
          caption: 'Interlude 2 · C, D, F, Am, E, Am', caption_es: 'Interludio 2 · C, D, F, Am, E, Am',
          caption_power: 'Interlude 2 · C5, D5, F5, A5, E5, A5', caption_power_es: 'Interludio 2 · C5, D5, F5, A5, E5, A5',
          fromBar: 46, bars: 6,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 · sixteen bars, one chord a bar · E is two bars', caption_es: 'Estrofa 3 · dieciséis compases, un acorde por compás · E dura dos compases',
          caption_power: 'Verse 3 · sixteen bars, one chord a bar · E5 is two bars', caption_power_es: 'Estrofa 3 · dieciséis compases, un acorde por compás · E5 dura dos compases',
          fromBar: 52, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 3', label_es: 'Interludio 3',
          caption: 'Interlude 3 · C, D, F, Am, E, Am, E', caption_es: 'Interludio 3 · C, D, F, Am, E, Am, E',
          caption_power: 'Interlude 3 · C5, D5, F5, A5, E5, A5, E5', caption_power_es: 'Interludio 3 · C5, D5, F5, A5, E5, A5, E5',
          fromBar: 68, bars: 7,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · the verse chords, no singing · E is two bars', caption_es: 'Solo · los acordes de la estrofa, sin canto · E dura dos compases',
          caption_power: 'Solo · the verse chords, no singing · E5 is two bars', caption_power_es: 'Solo · los acordes de la estrofa, sin canto · E5 dura dos compases',
          fromBar: 75, bars: 14,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 4', label_es: 'Interludio 4',
          caption: 'Interlude 4 · Am, C, D, F, Am, E, Am', caption_es: 'Interludio 4 · Am, C, D, F, Am, E, Am',
          caption_power: 'Interlude 4 · A5, C5, D5, F5, A5, E5, A5', caption_power_es: 'Interludio 4 · A5, C5, D5, F5, A5, E5, A5',
          fromBar: 89, bars: 7,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 4', label_es: 'Estrofa 4',
          caption: 'Verse 4 · sixteen bars, one chord a bar · E is two bars', caption_es: 'Estrofa 4 · dieciséis compases, un acorde por compás · E dura dos compases',
          caption_power: 'Verse 4 · sixteen bars, one chord a bar · E5 is two bars', caption_power_es: 'Estrofa 4 · dieciséis compases, un acorde por compás · E5 dura dos compases',
          fromBar: 96, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 5', label_es: 'Interludio 5',
          caption: 'Interlude 5 · C, D, F, Am, E, Am', caption_es: 'Interludio 5 · C, D, F, Am, E, Am',
          caption_power: 'Interlude 5 · C5, D5, F5, A5, E5, A5', caption_power_es: 'Interludio 5 · C5, D5, F5, A5, E5, A5',
          fromBar: 112, bars: 6,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 5', label_es: 'Estrofa 5',
          caption: 'Verse 5 · sixteen bars, one chord a bar · E is two bars', caption_es: 'Estrofa 5 · dieciséis compases, un acorde por compás · E dura dos compases',
          caption_power: 'Verse 5 · sixteen bars, one chord a bar · E5 is two bars', caption_power_es: 'Estrofa 5 · dieciséis compases, un acorde por compás · E5 dura dos compases',
          fromBar: 118, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude 6', label_es: 'Interludio 6',
          caption: 'Interlude 6 · C, D, F, Am, E, Am', caption_es: 'Interludio 6 · C, D, F, Am, E, Am',
          caption_power: 'Interlude 6 · C5, D5, F5, A5, E5, A5', caption_power_es: 'Interludio 6 · C5, D5, F5, A5, E5, A5',
          fromBar: 134, bars: 6,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 6', label_es: 'Estrofa 6',
          caption: 'Verse 6 · thirteen bars · E is two bars · it ends on F', caption_es: 'Estrofa 6 · trece compases · E dura dos compases · termina en F',
          caption_power: 'Verse 6 · thirteen bars · E5 is two bars · it ends on F5', caption_power_es: 'Estrofa 6 · trece compases · E5 dura dos compases · termina en F5',
          fromBar: 140, bars: 13,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 }
          ]
        },
        {
          label: 'Solo 2', label_es: 'Solo 2',
          caption: 'Solo 2 · Am, E, Am, C, D, F, Am, E, Am, Dm', caption_es: 'Solo 2 · Am, E, Am, C, D, F, Am, E, Am, Dm',
          caption_power: 'Solo 2 · A5, E5, A5, C5, D5, F5, A5, E5, A5, D5', caption_power_es: 'Solo 2 · A5, E5, A5, C5, D5, F5, A5, E5, A5, D5',
          fromBar: 153, bars: 10,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 2 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro · Am and Dm · the song ends on Am', caption_es: 'Final · Am y Dm · la canción termina en Am',
          caption_power: 'Outro · A5 and D5 · the song ends on A5', caption_power_es: 'Final · A5 y D5 · la canción termina en A5',
          fromBar: 163, bars: 9,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "De Colores" — Play Along (Jonathan, 2026-12-01). A practice card on a made-up backing track (track 'de-colores' in
     app/snippets.js — its comment has how the grid was found), bars 1-126, the whole song, and it loops (no
     Song Journey page, so not `wholeSong`). No lyrics: a coded card shows none. THE CHORDS: a
     public-domain song; chords D, A and G (the folk chords, put in D for open chords): verse D-A-D-G, chorus
     G-D-A-D twice (Jonathan approved the chord lists Claude chose, 2026-12-01). The track has no melody and no
     singing, so the sections are laps of the chord chart. Full chords: frets 2-3; power chords: frets 3-7. */
  {
    id:    'ca-61',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-01',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordStart: 'power',   // opens on Power chords until the student picks — see CHORD VERSIONS in the schema doc
    chordVersions: {
      power: {
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'A': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
      },
    },
    title:    '"De Colores" - Traditional — Play Along',
    title_es: '"De Colores" - Tradicional — Toca con la canción',
    intro:    'Play De Colores with the band: D, A and G, three beats a bar, all the way through.',
    intro_es: 'Toca De Colores con la banda: D, A y G, tres tiempos por compás, de principio a fin.',
    intro_power:    'Play De Colores with the band: D5, A5 and G5, three beats a bar, all the way through.',
    intro_power_es: 'Toca De Colores con la banda: D5, A5 y G5, tres tiempos por compás, de principio a fin.',
    card: {
      track: 'de-colores',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · G, D, A, D · one chord a bar', caption_es: 'Intro · G, D, A, D · un acorde por compás',
          caption_power: 'Intro · G5, D5, A5, D5 · one chord a bar', caption_power_es: 'Intro · G5, D5, A5, D5 · un acorde por compás',
          fromBar: 1, bars: 4,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse · D for six bars, A for eight, D for eight, then G for two', caption_es: 'Estrofa · D seis compases, A ocho, D ocho y luego G dos',
          fromBar: 5, bars: 24,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 18 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 24 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus · G, D, A, D, two bars each, two times', caption_es: 'Coro · G, D, A, D, dos compases cada uno, dos veces',
          caption_power: 'Chorus · G5, D5, A5, D5, two bars each, two times', caption_power_es: 'Coro · G5, D5, A5, D5, dos compases cada uno, dos veces',
          fromBar: 29, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse · the same chords as Verse 1', caption_es: 'Estrofa · los mismos acordes de la Estrofa 1',
          fromBar: 45, bars: 24,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 18 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 24 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus · G, D, A, D, two bars each, two times', caption_es: 'Coro · G, D, A, D, dos compases cada uno, dos veces',
          caption_power: 'Chorus · G5, D5, A5, D5, two bars each, two times', caption_power_es: 'Coro · G5, D5, A5, D5, dos compases cada uno, dos veces',
          fromBar: 69, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse · the same chords as Verse 1', caption_es: 'Estrofa · los mismos acordes de la Estrofa 1',
          fromBar: 85, bars: 24,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 18 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 24 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus · G, D, A, D, two bars each, two times', caption_es: 'Coro · G, D, A, D, dos compases cada uno, dos veces',
          caption_power: 'Chorus · G5, D5, A5, D5, two bars each, two times', caption_power_es: 'Coro · G5, D5, A5, D5, dos compases cada uno, dos veces',
          fromBar: 109, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · the song ends on D', caption_es: 'Final · la canción termina en D',
          caption_power: 'Ending · the song ends on D5', caption_power_es: 'Final · la canción termina en D5',
          fromBar: 125, bars: 2,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 6 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Let It Be" — Play Along (Jonathan, 2026-12-01). A practice card on the RECORD (track 'let-it-be' in
     app/snippets.js — its comment has how the grid was found), bars 1-70, the whole song, and it loops (no Song
     Journey page, so not `wholeSong`). No lyrics: the song is not public domain. THE CHORDS: the song-facts
     verse (C G | Am F | C G | F C, two beats a chord, confirmed by the click-stem chroma method) and the rest
     of the song read the same way off the beat map on 2026-12-01 (bass note plus chord tones per beat): chorus
     Am G | F C | C G | F C; the interlude and the ending F C | G F C C, the G and F one beat each. Bb and the
     slash chords of the record's interlude are left out (the class does not know them). Full chords: frets 1-3;
     power chords: frets 1-7.
     THE LYRICS VIEW (Jonathan, 2026-12-07: "let it be full chords should be lyrics/chords by default"): his chart (the
     second one he sent that day, "more accurate"), retyped as real text in the Stand By Me sheet's two-column look,
     PRIVATE like Stand By Me's: 'private:the-beatles-let-it-be-lyrics-sheet' on SONG_FILES, uploaded by him in
     Manage → Song files. Its chords are this card's: his Fmaj7 / F6 are F, his Am/G is the Am held, his walk down
     F C/E Dm7 C is F C, and his Bb F/A G F C turnaround is the card's G F C. Read LOOSE (sheetRead 'loose', THE
     LOOSE READ in app/cards-sheet.js): the C that ends "... let it be" and starts the next line is the one C held
     over the bar line (R3), so it is written as two 2-beat C notes, one per name (the dot moves only at a note's
     start; review 2026-12-07). A card with a lyrics view opens on it (app/cards-views.js). Opens on FULL chords now
     (his ask, same day; it opened on Power since 2026-12-01): the Power chords switch stays one press away. The song
     is not public domain: never a sheet in the public sheets/ folder, never lyrics in this file. */
  {
    id:    'ca-62',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc. A Core song: Jonathan's exception (2026-12-02), checks.mjs 1bq CORE_LIBRARY_OK
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-02',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {   // no chordStart: opens on the class setting, Full chords by default (Jonathan, 2026-12-07) — see CHORD VERSIONS in the schema doc
      power: {
        'C': { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'Am': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'F': { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] },
      },
    },
    title:    '"Let It Be" - The Beatles — Play Along',
    title_es: '"Let It Be" - The Beatles — Toca con la canción',
    intro:    'Play Let It Be with the band: C, G, Am and F, mostly two beats a chord, all the way through.',
    intro_es: 'Toca Let It Be con la banda: C, G, Am y F, casi siempre dos tiempos por acorde, de principio a fin.',
    intro_power:    'Play Let It Be with the band: C5, G5, A5 and F5, mostly two beats a chord, all the way through.',
    intro_power_es: 'Toca Let It Be con la banda: C5, G5, A5 y F5, casi siempre dos tiempos por acorde, de principio a fin.',
    card: {
      track: 'let-it-be',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      otherViews: {
        lyrics: {
          sheet: 'private:the-beatles-let-it-be-lyrics-sheet',   // his chart, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the piano plays the verse chords once', caption_es: 'Intro · el piano toca los acordes de la estrofa una vez',
          fromBar: 1, bars: 4,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the same four bars, two times', caption_es: 'Estrofa 1 · los mismos cuatro compases, dos veces',
          fromBar: 5, bars: 8,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · Am G, F C, then C G, F C', caption_es: 'Coro 1 · Am G, F C, luego C G, F C',
          caption_power: 'Chorus 1 · A5 G5, F5 C5, then C5 G5, F5 C5', caption_power_es: 'Coro 1 · A5 G5, F5 C5, luego C5 G5, F5 C5',
          fromBar: 13, bars: 4,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same four bars, two times', caption_es: 'Estrofa 2 · los mismos cuatro compases, dos veces',
          fromBar: 17, bars: 8,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · the chorus, two times', caption_es: 'Coro 2 · el coro, dos veces',
          fromBar: 25, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Interlude', label_es: 'Interludio',
          caption: 'Interlude · F C, then G and F for one beat each into C · two times', caption_es: 'Interludio · F C, luego G y F un tiempo cada uno hasta C · dos veces',
          caption_power: 'Interlude · F5 C5, then G5 and F5 for one beat each into C5 · two times', caption_power_es: 'Interludio · F5 C5, luego G5 y F5 un tiempo cada uno hasta C5 · dos veces',
          fromBar: 33, bars: 4,
          notes: [
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 1 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 1 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · the verse chords, two times', caption_es: 'Solo · los acordes de la estrofa, dos veces',
          fromBar: 37, bars: 8,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 · the chorus, one time', caption_es: 'Coro 3 · el coro, una vez',
          fromBar: 45, bars: 4,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 · the same four bars, two times', caption_es: 'Estrofa 3 · los mismos cuatro compases, dos veces',
          fromBar: 49, bars: 8,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Chorus 4', label_es: 'Coro 4',
          caption: 'Chorus 4 · the chorus, three times', caption_es: 'Coro 4 · el coro, tres veces',
          fromBar: 57, bars: 12,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · F C, G F C · the song ends on C', caption_es: 'Final · F C, G F C · la canción termina en C',
          caption_power: 'Ending · F5 C5, G5 F5 C5 · the song ends on C5', caption_power_es: 'Final · F5 C5, G5 F5 C5 · la canción termina en C5',
          fromBar: 69, bars: 2,
          notes: [
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 2 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65], beats: 1 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 2 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* ca-63 — Open Chords — Em and Am (2026-12-03). The first chord card of Unit 4, Open Chords (site Module 4), for
     the calendar's first week: "First open chords: Am, Em"; "Reads a chord diagram; identifies X, O, and finger
     numbers"; "Frets Am and Em cleanly". Jonathan, 2026-12-03: "key skills are still strumming and new skill is open
     chords and switching between them using proper fingering"; "make clear titles of the different skill each class
     activity teaches". THE SKILL: fret each shape with the chart's fingers so every string rings. THE LADDER copies
     ca-34's first steps ("Pick the A chord one string at a time…", three times in a row), with a chord chart beside
     each (`chordCharts`, CHORD CHARTS above) and no tab (2026-12-11): the Em step's chartNote says what the dots'
     numbers and the O mean, the Am step's what the X means — the first time a student meets a chart. Then both on a strum
     board, four downs a bar (ca-46 / ca-53's board), four bars each, at 60. FINGERINGS are guitar-diagrams.js's
     CHORD_DIAGRAMS, the site's one source. The lead's design, for Jonathan to review. No `journey`, no video.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-63',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Open Chords — Em and Am',
    title_es: 'Acordes abiertos — Em y Am',
    intro:    'Your power chords used two or three strings; today you fret Em and Am, open chords on up to six.',
    intro_es: 'Tus acordes de potencia usaban dos o tres cuerdas; hoy trasteas Em y Am, acordes abiertos de hasta seis.',
    steps: [
      {
        label:    'Practice — The Em chord',
        label_es: 'Practica — El acorde Em',
        text:    'Pick the Em chord one string at a time, all six ringing, three times in a row.',
        text_es: 'Toca el acorde Em cuerda por cuerda, las seis sin zumbido, tres veces seguidas.',
        chordCharts: ['Em'],
        chartNote:    'The number in each dot is the finger to use. O is a string you play open.',
        chartNote_es: 'El número en cada punto es el dedo que usas. O es una cuerda que tocas al aire.',
      },
      {
        label:    'Practice — The Am chord',
        label_es: 'Practica — El acorde Am',
        text:    'Pick the Am chord one string at a time, A string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde Am cuerda por cuerda, de la cuerda La a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['Am'],
        chartNote:    'X is a string you don\'t play: here, the low E.',
        chartNote_es: 'X es una cuerda que no tocas: aquí, la Mi grave.',
      },
      {
        label:    'Practice — Strum Em and Am',
        label_es: 'Practica — Rasguea Em y Am',
        text:    'Play all eight bars 3 times through, four downs a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 3 veces completos, un rasgueo abajo en cada tiempo, cambiando de acorde en el 1.',
        chordCharts: ['Em', 'Am'],
        strum: {
          caption:    'Four downs a bar · Em · Am · four bars each',
          caption_es: 'Un rasgueo abajo en cada tiempo · Em · Am · cuatro compases cada uno',
          pattern: 'D.D.D.D.',   // a down on every beat; the hand still moves up on every +
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Em', 'Em', 'Em', 'Am', 'Am', 'Am', 'Am'],
          barsPerRow: 4,   // a row per chord
          bpm: 60,         // the slider's first tempo: new shapes, so slow
        },
      },
    ],
  },
  /* ca-64 — Chord Switching — Em to Am (2026-12-03). The first stand-alone switching card (Jonathan, 2026-12-03:
     "can we also make stand alone chord switching activities to build student speed?"). THE SKILL: the change
     itself with the proper fingering — in CHORD_DIAGRAMS (guitar-diagrams.js) Em has finger 2 on the A string and
     finger 3 on the D string, both at fret 2; Am has them on the D and G strings, fret 2, and adds finger 1 on the B
     string, fret 1. So fingers 2 and 3 keep their shape and move together one string toward the floor, then finger 1
     lands (Module 4's "Am ↔ Em Switch" says the same in its Stuck line). THE LADDER is the chord-change ladder: the
     change with no tempo beside the two charts (no tab since 2026-12-11; its chartNote says how the fingers move),
     counted in clean changes; one strum a bar (D.......) at
     60; four downs a bar; then ca-1's no-ceiling rung ("raise the BPM by 10 three times"). Charts for both chords on
     every step. The lead's design, for Jonathan to review. No `journey`, no video. Unplaced: BUILT until Jonathan
     puts it on the console board. */
  {
    id:    'ca-64',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching — Em to Am',
    title_es: 'Cambios de acordes — De Em a Am',
    intro:    'You can fret Em and Am one at a time; now change between them, fingers 2 and 3 moving as one shape.',
    intro_es: 'Ya trasteas Em y Am por separado; ahora cambia entre ellos, con los dedos 2 y 3 como una sola forma.',
    steps: [
      {
        label:    'Practice — The change, no tempo',
        label_es: 'Practica — El cambio, sin tempo',
        text:    'Switch from Em to Am and back 5 times in a row, each chord ringing clean after each change.',
        text_es: 'Cambia de Em a Am y de vuelta 5 veces seguidas, cada acorde limpio tras cada cambio.',
        chordCharts: ['Em', 'Am'],
        chartNote:    'Fingers 2 and 3 move together one string toward the floor, then finger 1 lands on the B string.',
        chartNote_es: 'Los dedos 2 y 3 bajan juntos una cuerda hacia el piso y luego el dedo 1 cae en la cuerda Si.',
      },
      {
        label:    'Practice — One strum a bar',
        label_es: 'Practica — Un rasgueo por compás',
        text:    'Strum once a bar and change on the 1, all eight bars 3 times through without stopping.',
        text_es: 'Rasguea una vez por compás y cambia en el 1, los ocho compases 3 veces completos sin detenerte.',
        chordCharts: ['Em', 'Am'],
        strum: {
          caption:    'One strum a bar · Em · Am · one bar each',
          caption_es: 'Un rasgueo por compás · Em · Am · un compás cada uno',
          pattern: 'D.......',   // one strum on the 1 that rings for the bar: the rest of the bar is the time to change
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Am', 'Em', 'Am', 'Em', 'Am', 'Em', 'Am'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — Four downs a bar',
        label_es: 'Practica — Un rasgueo abajo en cada tiempo',
        text:    'Play all eight bars 3 times through, four downs a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 3 veces completos, un rasgueo abajo en cada tiempo, cambiando de acorde en el 1.',
        chordCharts: ['Em', 'Am'],
        strum: {
          caption:    'Four downs a bar · Em · Am · one bar each',
          caption_es: 'Un rasgueo abajo en cada tiempo · Em · Am · un compás cada uno',
          pattern: 'D.D.D.D.',   // a down on every beat: the change now has to happen between beat 4 and the next 1
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Am', 'Em', 'Am', 'Em', 'Am', 'Em', 'Am'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping, four downs a bar, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, un rasgueo abajo por tiempo, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['Em', 'Am'],
        strum: {
          caption:    'Four downs a bar · Em · Am · one bar each',
          caption_es: 'Un rasgueo abajo en cada tiempo · Em · Am · un compás cada uno',
          pattern: 'D.D.D.D.',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Am', 'Em', 'Am', 'Em', 'Am', 'Em', 'Am'],
          barsPerRow: 4,
          bpm: 60,         // the start of the climb: 70, 80, 90 are the three raises
        },
      },
    ],
  },
  /* ca-65 — the two "Sweet Child" strum patterns on open chords (2026-12-03). Unit 4 is Open Chords (site Module 4);
     Jonathan: "key skills are still strumming and new skill is open chords" and "no strumming is on the calendar but
     we should continue to reinforce the SCOM patterns but also add some new ones". A review card: ca-46's verse
     pattern (D.DU.UDU) and ca-53's chorus pattern (D..U..DU), BOTH Jonathan's own and unchanged here, played on Em
     and Am instead of the power chords. Shape 9 (strum-pattern ladder), copied from ca-53: one path, muted strings
     first, every board drawn with `strum` (never a tab), no video, no `journey` (a strum drill, like ca-46 and
     ca-53). The ladder: the verse pattern muted; on Em and Am two bars each; the chorus pattern on the same eight
     bars; then the verse pattern with a change every bar, the open-ended rung (raise the BPM by 10 three times, as
     ca-1's last step). Em and Am are open shapes, frets low string to high. 80 BPM, a little under ca-53's 85: the
     chord shapes are new. The title was shortened from "... — The "Sweet Child" Verse and Chorus Patterns": it ran
     to three lines on a Today tile at 1366x657 (2026-12-03 screenshots); the step labels stay short for the same
     reason (the tile's "Step 1 of 4" line). Renamed 2026-12-10 from "Strumming Em and Am — The "Sweet Child" Patterns":
     Jonathan read it on the calendar as the Sweet Child solo; the new title says only the strums are borrowed, not the
     song. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-65',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Em and Am — Strums Borrowed from "Sweet Child"',
    title_es: 'Em y Am — Rasgueos tomados de "Sweet Child"',
    intro:    'Play the "Sweet Child" verse and chorus strums again, now on the open chords Em and Am.',
    intro_es: 'Toca otra vez los rasgueos de estrofa y coro de "Sweet Child", ahora con los acordes abiertos Em y Am.',
    steps: [
      {
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Press ▶ to hear the pattern, then mute the strings and strum it 8 times in a row without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón y luego rasguéalo con las cuerdas apagadas 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Verse pattern · muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Patrón de la estrofa · cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.DU.UDU',   // ca-46's verse pattern (Jonathan's): D on 1, D on 2, U on + of 2, U on + of 3, D on 4, U on + of 4
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['Em', 'Em', 'Em', 'Em'],   // Em only for ▶ Play strum's sound; hideNames keeps it off the chart
          barsPerRow: 4,
          bpm: 80,
          hideNames: true, // muted: no chord name over the bars, as ca-53
        },
      },
      {
        label:    'Practice — Verse pattern',
        label_es: 'Practica — Patrón de la estrofa',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'Verse pattern · Em · Am · two bars each',
          caption_es: 'Patrón de la estrofa · Em · Am · dos compases cada uno',
          pattern: 'D.DU.UDU',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Em', 'Am', 'Am'],
          barsPerRow: 4,
          bpm: 80,
        },
      },
      {
        label:    'Practice — Chorus pattern',
        label_es: 'Practica — Patrón del coro',
        text:    'Press ▶ to hear the chorus pattern, then play the eight bars 4 times through without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón del coro y luego toca los ocho compases 4 veces completos sin detenerte.',
        strum: {
          caption:    'Chorus pattern · Em · Am · two bars each',
          caption_es: 'Patrón del coro · Em · Am · dos compases cada uno',
          pattern: 'D..U..DU',   // ca-53's chorus pattern (Jonathan's): D on 1, U on + of 2, D on 4, U on + of 4
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Em', 'Am', 'Am'],
          barsPerRow: 4,
          bpm: 80,
        },
      },
      {
        label:    'Practice — Change every bar',
        label_es: 'Practica — Cambia en cada compás',
        text:    'Play all eight bars without stopping, one chord per bar, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, un acorde por compás, y sube el BPM 10 puntos tres veces.',
        strum: {
          caption:    'Verse pattern · Em · Am · one bar each',
          caption_es: 'Patrón de la estrofa · Em · Am · un compás cada uno',
          pattern: 'D.DU.UDU',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Am', 'Em', 'Am', 'Em', 'Am', 'Em', 'Am'],
          barsPerRow: 4,
          bpm: 80,
        },
      },
    ],
  },
  /* ca-66 — Open Chords — G, C and D (2026-12-03). The three shapes that, with Em, are the chords of "Stand By Me"
     (Jonathan's own chart, 2026-12-03: G G Em Em C D G G). Same ladder as ca-63: one step per shape (chart + pick
     string by string, ca-34's line, which says which strings to play; the chart's X marks the ones to leave out; no
     tab since 2026-12-11), then all three on a strum board, four downs a bar, two bars each, at 60. FINGERINGS are
     CHORD_DIAGRAMS (guitar-diagrams.js). The lead's design, for Jonathan to review. No `journey`, no video.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-66',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Open Chords — G, C and D',
    title_es: 'Acordes abiertos — G, C y D',
    intro:    'You can fret Em and Am; now add G, C and D, which with Em are the chords of "Stand By Me".',
    intro_es: 'Ya trasteas Em y Am; ahora agrega G, C y D, que con Em son los acordes de "Stand By Me".',
    steps: [
      {
        label:    'Practice — The G chord',
        label_es: 'Practica — El acorde G',
        text:    'Pick the G chord one string at a time, all six ringing, three times in a row.',
        text_es: 'Toca el acorde G cuerda por cuerda, las seis sin zumbido, tres veces seguidas.',
        chordCharts: ['G'],
      },
      {
        label:    'Practice — The C chord',
        label_es: 'Practica — El acorde C',
        text:    'Pick the C chord one string at a time, A string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde C cuerda por cuerda, de la cuerda La a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['C'],
      },
      {
        label:    'Practice — The D chord',
        label_es: 'Practica — El acorde D',
        text:    'Pick the D chord one string at a time, D string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde D cuerda por cuerda, de la cuerda Re a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['D'],
      },
      {
        label:    'Practice — Strum G, C and D',
        label_es: 'Practica — Rasguea G, C y D',
        text:    'Play all eight bars 3 times through, four downs a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 3 veces completos, un rasgueo abajo en cada tiempo, cambiando de acorde en el 1.',
        chordCharts: ['G', 'C', 'D'],
        strum: {
          caption:    'Four downs a bar · G · C · D · G · two bars each',
          caption_es: 'Un rasgueo abajo en cada tiempo · G · C · D · G · dos compases cada uno',
          pattern: 'D.D.D.D.',
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
    ],
  },
  /* ca-67 — the four changes of the "Stand By Me" loop, one at a time (2026-12-03). Unit 4 is Open Chords (site
     Module 4); Jonathan: "new skill is open chords and switching between them using proper fingering", then the same
     day: "can we also make stand alone chord switching activities to build student speed?". "Stand By Me" is the
     Unit 4 song ("definitely stand by me"); THE LOOP is his own chart (a Song builder export, 120 BPM, 4/4): G G Em
     Em C D G G, one chord a bar, the whole song. Its four changes, in the loop's order, one step each: G to Em, Em to
     C, C to D, D to G. Each step: the two chord charts (`chordCharts`, the step's picture) beside a strum board, one
     strum a bar ('D.......', the strum rings for the bar) with the two chords alternating, 60 BPM. Under the site's
     fingerings (CHORD_DIAGRAMS) none of the four pairs keeps a finger at the same string and fret (proved by a script
     over CHORD_DIAGRAMS, 4 of 4), so the direction says only that: every finger moves together, on beat 4, to land the
     next chord on the 1. Shape 9's strum board (ca-53), with ca-34's idea of one chord at a time. No video, no `journey`. The lead's
     design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-67',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching — G, Em, C and D, One Change at a Time',
    title_es: 'Cambios de acordes — G, Em, C y D, un cambio a la vez',
    intro:    'You know the shapes of G, Em, C and D; now practice each change of "Stand By Me" on its own.',
    intro_es: 'Ya conoces G, Em, C y D; ahora practica cada cambio de "Stand By Me" por separado.',
    steps: [
      {
        label:    'Practice — G to Em',
        label_es: 'Practica — De G a Em',
        text:    'Play the four bars 4 times through, moving every finger together on beat 4.',
        text_es: 'Toca los cuatro compases 4 veces completos, moviendo todos los dedos a la vez en el tiempo 4.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · G · Em · one strum a bar, let it ring',
          caption_es: 'G · Em · G · Em · un rasgueo por compás, déjalo sonar',
          pattern: 'D.......',   // one strum on 1 that rings for the bar
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'Em', 'G', 'Em'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — Em to C',
        label_es: 'Practica — De Em a C',
        text:    'Play the four bars 4 times through, moving every finger together on beat 4.',
        text_es: 'Toca los cuatro compases 4 veces completos, moviendo todos los dedos a la vez en el tiempo 4.',
        chordCharts: ['Em', 'C'],
        strum: {
          caption:    'Em · C · Em · C · one strum a bar, let it ring',
          caption_es: 'Em · C · Em · C · un rasgueo por compás, déjalo sonar',
          pattern: 'D.......',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] }
          },
          bars: ['Em', 'C', 'Em', 'C'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — C to D',
        label_es: 'Practica — De C a D',
        text:    'Play the four bars 4 times through, moving every finger together on beat 4.',
        text_es: 'Toca los cuatro compases 4 veces completos, moviendo todos los dedos a la vez en el tiempo 4.',
        chordCharts: ['C', 'D'],
        strum: {
          caption:    'C · D · C · D · one strum a bar, let it ring',
          caption_es: 'C · D · C · D · un rasgueo por compás, déjalo sonar',
          pattern: 'D.......',
          chords: {
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['C', 'D', 'C', 'D'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — D to G',
        label_es: 'Practica — De D a G',
        text:    'Play the four bars 4 times through, moving every finger together on beat 4.',
        text_es: 'Toca los cuatro compases 4 veces completos, moviendo todos los dedos a la vez en el tiempo 4.',
        chordCharts: ['D', 'G'],
        strum: {
          caption:    'D · G · D · G · one strum a bar, let it ring',
          caption_es: 'D · G · D · G · un rasgueo por compás, déjalo sonar',
          pattern: 'D.......',
          chords: {
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] }
          },
          bars: ['D', 'G', 'D', 'G'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
    ],
  },
  /* ca-68 — the whole "Stand By Me" loop in time, no strum pattern yet (2026-12-03; Jonathan: "can we also make stand
     alone chord switching activities to build student speed?"). After ca-67's changes one at a time: Jonathan's
     chart, G G Em Em C D G G, one chord a bar (a Song builder export, 120 BPM, 4/4). The ladder: one strum a bar at
     60 BPM; four downs a bar; then the same board, raising the BPM by 10 three times (ca-1's last step), the
     open-ended rung; its direction names 120, the chart's tempo, as where the song is. The four chord charts on the
     first two steps, not the last: on a last step, four charts (two by two) push its Mark complete button under the
     pinned "Got it" row at 1366x657 (2026-12-03 screenshots). Strum boards as ca-53 (shape 9); no video, no `journey`. The lead's design, for Jonathan to review.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-68',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching in Time — The "Stand By Me" Chords',
    title_es: 'Cambios de acordes a tiempo — Los acordes de "Stand By Me"',
    intro:    'You practiced each change on its own; now play the whole "Stand By Me" loop in time.',
    intro_es: 'Ya practicaste cada cambio por separado; ahora toca todo el bucle de "Stand By Me" a tiempo.',
    steps: [
      {
        label:    'Practice — One strum a bar',
        label_es: 'Practica — Un rasgueo por compás',
        text:    'Play the eight bars 4 times through, one strum a bar, each new chord ready on the 1.',
        text_es: 'Toca los ocho compases 4 veces completos, un rasgueo por compás, cada acorde nuevo listo en el 1.',
        chordCharts: ['G', 'Em', 'C', 'D'],
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · one strum a bar, let it ring',
          caption_es: 'G · G · Em · Em · C · D · G · G · un rasgueo por compás, déjalo sonar',
          pattern: 'D.......',   // one strum on 1 that rings for the bar
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],   // Jonathan's chart, one chord a bar
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — Four downs a bar',
        label_es: 'Practica — Un rasgueo abajo en cada tiempo',
        text:    'Strum down on every beat and play the eight bars 4 times through without stopping.',
        text_es: 'Rasguea hacia abajo en cada tiempo y toca los ocho compases 4 veces completos sin detenerte.',
        chordCharts: ['G', 'Em', 'C', 'D'],
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · down on 1, 2, 3, 4',
          caption_es: 'G · G · Em · Em · C · D · G · G · abajo en 1, 2, 3, 4',
          pattern: 'D.D.D.D.',   // a down on every beat
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping and raise the BPM by 10 three times; the song is at 120.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces; la canción va a 120.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · down on 1, 2, 3, 4',
          caption_es: 'G · G · Em · Em · C · D · G · G · abajo en 1, 2, 3, 4',
          pattern: 'D.D.D.D.',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
    ],
  },
  /* ca-69 — the "Sweet Child" verse strum through the "Stand By Me" loop (2026-12-03). The pattern is ca-46's,
     'D.DU.UDU', Jonathan's own; he first taught it by having the class listen to "Stand By Me", and the title names
     it as ca-46's does. THE LOOP is his chart: G G Em Em C D G G, one chord a bar (Song builder export, 120 BPM).
     Shape 9 (strum-pattern ladder), copied from ca-53: the pattern on muted strings; on G and Em two bars each (the
     loop's first change, twice); through the whole loop; then the same board, raising the BPM by 10 four times, from
     80 to the chart's 120 (the open-ended rung of ca-1, ca-65, ca-70, here counted to the song's tempo). Not a copy of
     ca-65 (the same pattern on Em and Am) or ca-70 / ca-71 (new patterns, whose last steps also use this loop): the
     pattern here is the one the class knows, on the song's own chords. Chord charts on steps 2 and 3, not on the last
     step: four charts there push its Mark complete button under the pinned "Got it" row at 1366x657 (2026-12-03
     screenshots). The title names the chords, not the song: "Rasgueo con los acordes de "Stand By Me" — …" ran to four
     lines on a Today tile (the working title was 'Strumming the "Stand By Me" Chords — Down, Down-Up, Up-Down-Up').
     No video, no `journey`. The lead's design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the
     console board. */
  {
    id:    'ca-69',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Strumming G, Em, C and D — Down, Down-Up, Up-Down-Up',
    title_es: 'Rasgueo en G, Em, C y D — abajo, abajo-arriba, arriba-abajo-arriba',
    intro:    'Play the "Sweet Child" verse strum you know, now through the chords of "Stand By Me".',
    intro_es: 'Toca el rasgueo de la estrofa de "Sweet Child" que ya sabes, ahora con los acordes de "Stand By Me".',
    steps: [
      {
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Press ▶ to hear the pattern, then mute the strings and strum it 8 times in a row without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón y luego rasguéalo con las cuerdas apagadas 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.DU.UDU',   // ca-46's verse pattern (Jonathan's): D on 1, D on 2, U on + of 2, U on + of 3, D on 4, U on + of 4
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] }
          },
          bars: ['G', 'G', 'G', 'G'],   // G only for ▶ Play strum's sound; hideNames keeps it off the chart
          barsPerRow: 4,
          bpm: 80,
          hideNames: true, // muted: no chord name over the bars, as ca-53
        },
      },
      {
        label:    'Practice — G and Em',
        label_es: 'Practica — G y Em',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · two bars each',
          caption_es: 'G · Em · dos compases cada uno',
          pattern: 'D.DU.UDU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'G', 'G', 'Em', 'Em'],
          barsPerRow: 4,
          bpm: 80,
        },
      },
      {
        label:    'Practice — G, Em, C, D',
        label_es: 'Practica — G, Em, C, D',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        chordCharts: ['G', 'Em', 'C', 'D'],
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.DU.UDU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],   // Jonathan's chart, one chord a bar
          barsPerRow: 4,
          bpm: 80,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 four times, up to the song\'s 120.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos cuatro veces, hasta los 120 de la canción.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.DU.UDU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 80,
        },
      },
    ],
  },
  /* ca-70 — a NEW strum pattern for Unit 4, Open Chords (2026-12-03; Jonathan: "continue to reinforce the SCOM
     patterns but also add some new ones"). THE PATTERN is the lead's pick, 2026-12-03, for Jonathan to review (a
     standard beginner pattern, not from his slides); change the `pattern` string to change it: D.DUD.DU — down on 1,
     down on 2, up on the + of 2, down on 3, down on 4, up on the + of 4. Both halves of the bar are the same, which
     is what would let a later card land a chord change on beat 3 (no card in this set does). Shape 9 (strum-pattern ladder), copied from ca-53: muted
     strings; Em and Am two bars each; G, Em, C and D on the "Stand By Me" loop (Jonathan picked "Stand By Me" as the
     Unit 4 song, 2026-12-03: G G Em Em C D G G — nothing else is claimed about the record); then the same board,
     raising the BPM by 10 three times (ca-1's last step), the open-ended rung. Open shapes, frets low string to high;
     D is the four-string open D. 70 BPM: a new pattern on new shapes. No video, no `journey`. Unplaced: BUILT until
     Jonathan puts it on the console board. */
  {
    id:    'ca-70',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Strum Pattern — Down, Down-Up, Down, Down-Up',
    title_es: 'Patrón de rasgueo — abajo, abajo-arriba, abajo, abajo-arriba',
    intro:    'Add a new strum pattern to the ones you know, then play it on Em, Am, G, C and D.',
    intro_es: 'Agrega un patrón de rasgueo nuevo a los que ya sabes y luego tócalo con Em, Am, G, C y D.',
    steps: [
      {
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Press ▶ to hear the pattern, then mute the strings and strum it 8 times in a row without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón y luego rasguéalo con las cuerdas apagadas 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.DUD.DU',   // the lead's pick: D on 1, D on 2, U on + of 2, D on 3, D on 4, U on + of 4; . hand moves but misses
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['Em', 'Em', 'Em', 'Em'],   // Em only for ▶ Play strum's sound; hideNames keeps it off the chart
          barsPerRow: 4,
          bpm: 70,
          hideNames: true, // muted: no chord name over the bars, as ca-53
        },
      },
      {
        label:    'Practice — Em and Am',
        label_es: 'Practica — Em y Am',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'Em · Am · two bars each',
          caption_es: 'Em · Am · dos compases cada uno',
          pattern: 'D.DUD.DU',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Em', 'Am', 'Am'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — G, Em, C, D',
        label_es: 'Practica — G, Em, C, D',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.DUD.DU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.DUD.DU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
    ],
  },
  /* ca-71 — a second NEW strum pattern for Unit 4, Open Chords (2026-12-03; Jonathan: "continue to reinforce the
     SCOM patterns but also add some new ones"). THE PATTERN is the lead's pick, 2026-12-03, for Jonathan to review (a
     standard beginner pattern, not from his slides); change the `pattern` string to change it: D.D.DUDU — down on 1,
     down on 2, then down-up-down-up through 3 + 4 +. Same ladder as ca-70, copied from ca-53 (shape 9): muted
     strings; Em and Am two bars each; G, Em, C and D on the "Stand By Me" loop (Jonathan's Unit 4 song, 2026-12-03:
     G G Em Em C D G G — nothing else is claimed about the record); then the same board, raising the BPM by 10 three
     times, the open-ended rung. Open shapes, frets low string to high. 70 BPM. No video, no `journey`. Unplaced:
     BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-71',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Strum Pattern — Down, Down, Down-Up-Down-Up',
    title_es: 'Patrón de rasgueo — abajo, abajo, abajo-arriba-abajo-arriba',
    intro:    'Add a new strum pattern to the ones you know, then play it on Em, Am, G, C and D.',
    intro_es: 'Agrega un patrón de rasgueo nuevo a los que ya sabes y luego tócalo con Em, Am, G, C y D.',
    steps: [
      {
        label:    'Practice — Muted strings',
        label_es: 'Practica — Cuerdas apagadas',
        text:    'Press ▶ to hear the pattern, then mute the strings and strum it 8 times in a row without stopping.',
        text_es: 'Pulsa ▶ para oír el patrón y luego rasguéalo con las cuerdas apagadas 8 veces seguidas sin detenerte.',
        strum: {
          caption:    'Muted strings · count "1 and 2 and 3 and 4 and" (the + is "and")',
          caption_es: 'Cuerdas apagadas · cuenta «1 y 2 y 3 y 4 y» (el + es «y»)',
          pattern: 'D.D.DUDU',   // the lead's pick: D on 1, D on 2, D on 3, U on + of 3, D on 4, U on + of 4; . hand moves but misses
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['Em', 'Em', 'Em', 'Em'],   // Em only for ▶ Play strum's sound; hideNames keeps it off the chart
          barsPerRow: 4,
          bpm: 70,
          hideNames: true, // muted: no chord name over the bars, as ca-53
        },
      },
      {
        label:    'Practice — Em and Am',
        label_es: 'Practica — Em y Am',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'Em · Am · two bars each',
          caption_es: 'Em · Am · dos compases cada uno',
          pattern: 'D.D.DUDU',
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] }
          },
          bars: ['Em', 'Em', 'Am', 'Am', 'Em', 'Em', 'Am', 'Am'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — G, Em, C, D',
        label_es: 'Practica — G, Em, C, D',
        text:    'Play all eight bars 4 times through, changing chord on the 1, the pattern never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cambiando de acorde en el 1, sin detener el patrón.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.D.DUDU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces.',
        strum: {
          caption:    'G · G · Em · Em · C · D · G · G · the "Stand By Me" chords',
          caption_es: 'G · G · Em · Em · C · D · G · G · los acordes de "Stand By Me"',
          pattern: 'D.D.DUDU',
          chords: {
            G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
    ],
  },
  /* ca-72 — Open Chords — A, E and D7 (2026-12-03). A and E are in "Highway to Hell" (played in A: A, D, G, E —
     Jonathan, 2026-12-03), A also in "Bad Moon Rising" (D, A, G), D7 in "Cielito Lindo" (G, D7, C). Same ladder as
     ca-63 and ca-66: one step per shape, chart and directions, no tab since 2026-12-11 (A copies ca-34's A step word
     for word; D7 skips the low E and A strings),
     then the three on a strum board, four downs a bar, two bars each, at 60 — no song's bar order is claimed (those
     charts are still being measured). FINGERINGS are CHORD_DIAGRAMS (guitar-diagrams.js). "D7" is a chord name, not
     a series number: 1l reads only a number that stands alone. The lead's design, for Jonathan to review. No
     `journey`, no video. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-72',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Open Chords — A, E and D7',
    title_es: 'Acordes abiertos — A, E y D7',
    intro:    'You can fret G, C and D; now add A and E, for "Highway to Hell", and D7, for "Cielito Lindo".',
    intro_es: 'Ya trasteas G, C y D; ahora agrega A y E, para "Highway to Hell", y D7, para "Cielito Lindo".',
    steps: [
      {
        label:    'Practice — The A chord',
        label_es: 'Practica — El acorde A',
        text:    'Pick the A chord one string at a time, A string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde A cuerda por cuerda, de la cuerda La a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['A'],
      },
      {
        label:    'Practice — The E chord',
        label_es: 'Practica — El acorde E',
        text:    'Pick the E chord one string at a time, all six ringing, three times in a row.',
        text_es: 'Toca el acorde E cuerda por cuerda, las seis sin zumbido, tres veces seguidas.',
        chordCharts: ['E'],
      },
      {
        label:    'Practice — The D7 chord',
        label_es: 'Practica — El acorde D7',
        text:    'Pick the D7 chord one string at a time, D string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde D7 cuerda por cuerda, de la cuerda Re a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['D7'],
      },
      {
        label:    'Practice — Strum A, E and D7',
        label_es: 'Practica — Rasguea A, E y D7',
        text:    'Play all eight bars 3 times through, four downs a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 3 veces completos, un rasgueo abajo en cada tiempo, cambiando de acorde en el 1.',
        chordCharts: ['A', 'E', 'D7'],
        strum: {
          caption:    'Four downs a bar · A · E · D7 · A · two bars each',
          caption_es: 'Un rasgueo abajo en cada tiempo · A · E · D7 · A · dos compases cada uno',
          pattern: 'D.D.D.D.',
          chords: {
            A:  { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            E:  { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], midi: [40, 47, 52, 56, 59, 64] },
            D7: { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], midi: [50, 57, 60, 66] }
          },
          bars: ['A', 'A', 'E', 'E', 'D7', 'D7', 'A', 'A'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
    ],
  },
  /* ca-73 — chord switching in time on the "Bad Moon Rising" chords, D, A and G (2026-12-03). Unit 4 is Open Chords
     (site Module 4); Jonathan: "new skill is open chords and switching between them using proper fingering" and "can
     we also make stand alone chord switching activities to build student speed?". "Bad Moon Rising" is one of his
     Unit 4 songs (D, A, G); this card gets the changes ready before its play-along card. Shape 9's board (`strum`,
     copied from ca-53 and ca-70), one path, with `chordCharts` beside every board but the last step's (three or four
     charts stack two rows tall and pushed the last step's Mark complete button under the pinned Got it row at
     1366x657; the student has just played the same chords with the charts). THE LADDER: D and A, one strum a bar
     ('D.......'), the caption giving the fingering fact from CHORD_DIAGRAMS (finger 1 stays on the G string at fret
     2, finger 3 slides along the B string from fret 3 to fret 2); G joins on a D A G D loop, still one strum a bar (A
     to G and G to D share no finger: the caption says to land G's three fingers together); the same loop with four
     downs a bar; then the same board, raising the BPM by 10 three times (ca-70's last step), the open-ended rung. THE
     LOOP IS THE LEAD'S PICK, not the song's bar order: the "Bad Moon Rising" chart is still being measured, so the
     captions say only "the chords of "Bad Moon Rising"". Open shapes, frets low string to high; D is the four-string
     open D. 70 BPM. No video, no `journey`. The lead's design, for Jonathan to
     review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-73',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching in Time — The "Bad Moon Rising" Chords',
    title_es: 'Cambios de acordes a tiempo — Los acordes de "Bad Moon Rising"',
    intro:    'Change between D and A in time, then add G and play the chords of "Bad Moon Rising".',
    intro_es: 'Cambia entre D y A a tiempo, luego agrega G y toca los acordes de "Bad Moon Rising".',
    steps: [
      {
        label:    'Practice — D and A',
        label_es: 'Practica — D y A',
        text:    'Play all eight bars 4 times through, one strum a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 4 veces completos, un rasgueo por compás, cambiando de acorde en el 1.',
        chordCharts: ['D', 'A'],
        strum: {
          caption:    'D · A · finger 1 stays on the G string, finger 3 slides along the B string',
          caption_es: 'D · A · el dedo 1 se queda en la cuerda Sol, el dedo 3 se desliza por la cuerda Si',
          pattern: 'D.......',   // one strum on the 1, ringing for the bar: the whole bar to change
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] }
          },
          bars: ['D', 'A', 'D', 'A', 'D', 'A', 'D', 'A'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Add G',
        label_es: 'Practica — Agrega G',
        text:    'Play all eight bars 4 times through, one strum a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 4 veces completos, un rasgueo por compás, cambiando de acorde en el 1.',
        chordCharts: ['D', 'A', 'G'],
        strum: {
          caption:    'D · A · G · D · one bar each · put all three fingers of G down together',
          caption_es: 'D · A · G · D · un compás cada uno · pon los tres dedos de G al mismo tiempo',
          pattern: 'D.......',
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] }
          },
          bars: ['D', 'A', 'G', 'D', 'D', 'A', 'G', 'D'],   // the lead's loop: D to A, A to G, G to D — not the song's order
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Four downs a bar',
        label_es: 'Practica — Un rasgueo abajo en cada tiempo',
        text:    'Play all eight bars 4 times through, four downs a bar, your hand never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cuatro rasgueos abajo por compás, sin detener la mano.',
        chordCharts: ['D', 'A', 'G'],
        strum: {
          caption:    'D, A and G · the chords of "Bad Moon Rising"',
          caption_es: 'D, A y G · los acordes de "Bad Moon Rising"',
          pattern: 'D.D.D.D.',   // a down on every beat
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] }
          },
          bars: ['D', 'A', 'G', 'D', 'D', 'A', 'G', 'D'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces.',
        strum: {
          caption:    'D, A and G · the chords of "Bad Moon Rising"',
          caption_es: 'D, A y G · los acordes de "Bad Moon Rising"',
          pattern: 'D.D.D.D.',
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] }
          },
          bars: ['D', 'A', 'G', 'D', 'D', 'A', 'G', 'D'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
    ],
  },
  /* ca-74 — chord switching in time on the "Highway to Hell" chords, A, D, G and E (2026-12-03). Same request as
     ca-73 (Jonathan: "can we also make stand alone chord switching activities to build student speed?"); "Highway to
     Hell" is one of his Unit 4 songs, played in A (Jonathan: "transpose highway to hell up to A"): A, D, G, E. The
     chart's D/F# and Dsus4 are played as plain D on this card. NOT a copy of ca-73: three chords are the same, so it
     leads with what is new here, the E chord and the change A to E (CHORD_DIAGRAMS: finger 1 is on the G string in
     both, fret 2 in A and fret 1 in E, so it stays on the string and slides back one fret), then A and D (finger 1
     stays on the G string at fret 2, finger 3 slides along the B string), then all four on a loop of the lead's
     choosing with four downs a bar, then the same board raising the BPM by 10 three times, the open-ended rung. Shape
     9's board (`strum`, copied from ca-53 and ca-70) with `chordCharts` beside every board but the last step's (three
     or four charts stack two rows tall and pushed the last step's Mark complete button under the pinned Got it row at
     1366x657; the student has just played the same chords with the charts). THE LOOP IS THE LEAD'S PICK (A A D D G G
     E E: two bars a chord, the first time G and E sit in one loop), not the song's bar order: its chart is still
     being measured, so the captions say only "the chords of "Highway to Hell"". Open shapes, frets low string to
     high. 70 BPM. No video, no `journey`. The lead's design, for Jonathan to review.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-74',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching in Time — The "Highway to Hell" Chords',
    title_es: 'Cambios de acordes a tiempo — Los acordes de "Highway to Hell"',
    intro:    'Change from A to E and from A to D, then play A, D, G and E in time.',
    intro_es: 'Cambia de A a E y de A a D, y luego toca A, D, G y E a tiempo.',
    steps: [
      {
        label:    'Practice — A and E',
        label_es: 'Practica — A y E',
        text:    'Play all eight bars 4 times through, one strum a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 4 veces completos, un rasgueo por compás, cambiando de acorde en el 1.',
        chordCharts: ['A', 'E'],
        strum: {
          caption:    'A · E · finger 1 stays on the G string and slides from fret 2 to fret 1',
          caption_es: 'A · E · el dedo 1 se queda en la cuerda Sol y se desliza del traste 2 al traste 1',
          pattern: 'D.......',   // one strum on the 1, ringing for the bar: the whole bar to change
          chords: {
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            E: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], midi: [40, 47, 52, 56, 59, 64] }
          },
          bars: ['A', 'E', 'A', 'E', 'A', 'E', 'A', 'E'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — A and D',
        label_es: 'Practica — A y D',
        text:    'Play all eight bars 4 times through, one strum a bar, changing chord on the 1.',
        text_es: 'Toca los ocho compases 4 veces completos, un rasgueo por compás, cambiando de acorde en el 1.',
        chordCharts: ['A', 'D'],
        strum: {
          caption:    'A · D · finger 1 stays on the G string, finger 3 slides along the B string',
          caption_es: 'A · D · el dedo 1 se queda en la cuerda Sol, el dedo 3 se desliza por la cuerda Si',
          pattern: 'D.......',
          chords: {
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['A', 'D', 'A', 'D', 'A', 'D', 'A', 'D'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — A, D, G, E',
        label_es: 'Practica — A, D, G, E',
        text:    'Play all eight bars 4 times through, four downs a bar, your hand never stopping.',
        text_es: 'Toca los ocho compases 4 veces completos, cuatro rasgueos abajo por compás, sin detener la mano.',
        chordCharts: ['A', 'D', 'G', 'E'],
        strum: {
          caption:    'A, D, G and E · the chords of "Highway to Hell"',
          caption_es: 'A, D, G y E · los acordes de "Highway to Hell"',
          pattern: 'D.D.D.D.',   // a down on every beat
          chords: {
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            E: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], midi: [40, 47, 52, 56, 59, 64] }
          },
          bars: ['A', 'A', 'D', 'D', 'G', 'G', 'E', 'E'],   // the lead's loop, two bars a chord — not the song's order
          barsPerRow: 4,
          bpm: 70,
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces.',
        strum: {
          caption:    'A, D, G and E · the chords of "Highway to Hell"',
          caption_es: 'A, D, G y E · los acordes de "Highway to Hell"',
          pattern: 'D.D.D.D.',
          chords: {
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            E: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], midi: [40, 47, 52, 56, 59, 64] }
          },
          bars: ['A', 'A', 'D', 'D', 'G', 'G', 'E', 'E'],
          barsPerRow: 4,
          bpm: 70,
        },
      },
    ],
  },
  /* ca-75 — chord switching in three on the "Cielito Lindo" chords, G, D7 and C, three beats a bar (2026-12-03). Same
     request as ca-73 (Jonathan: "can we also make stand alone chord switching activities to build student speed?");
     "Cielito Lindo" is one of his Unit 4 songs, in 3. The strum board is 4/4 only, so this card uses chord tabs in 3
     the way ca-34's "The strum in 3" step does: three chord columns a bar, "loud on every 1", and reuses that step's
     direction and Spanish. THE LADDER: G and D7, three strums a bar (finger 3 slides along the high e string, fret 3 to fret 2); C
     and D7, with the fingering fact from CHORD_DIAGRAMS (finger 1 stays on the B string at fret 1); eight bars G G C
     C D7 D7 G G, which IS the chorus line of ca-76, the site's own "Cielito Lindo" card (Claude's chart on a track
     the site rendered, 2026-12-03), so this one loop is captioned as its chorus chords; then the same tab raising the
     BPM by 10 three times, the open-ended rung. The eight-bar tab is two 12-column phrases, so each tab row is two
     whole bars (a flat 24 would wrap at 8 and split bars); it pages two rows at a time like every long tab; the last
     step shows one row a page and no charts, so its Mark complete button stays above the pinned Got it row at
     1366x657 (2026-12-03 screenshots). Open shapes, frets low string to high. The tab's 60 BPM default. No video, no
     `journey`. The lead's design, for Jonathan to review. Unplaced: BUILT until
     Jonathan puts it on the console board. */
  {
    id:    'ca-75',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching in Three — The "Cielito Lindo" Chords',
    title_es: 'Cambios de acordes en tres tiempos — Los acordes de "Cielito Lindo"',
    intro:    'Change between G, D7 and C, three strums a bar, then play the start of the "Cielito Lindo" chorus.',
    intro_es: 'Cambia entre G, D7 y C, tres rasgueos por compás, y luego toca el inicio del coro de "Cielito Lindo".',
    steps: [
      {
        label:    'Practice — G and D7',
        label_es: 'Practica — G y D7',
        text: 'Play the tab four times without stopping, loud on every 1.',
        text_es: 'Toca la tablatura cuatro veces completa sin detenerte, fuerte en cada 1.',
        chordCharts: ['G', 'D7'],
        tab: {
          caption: '3 strums per bar · G · D7 · G · D7 · finger 3 slides along the high e string',
          caption_es: '3 rasgueos por compás · G · D7 · G · D7 · el dedo 3 se desliza por la cuerda mi aguda',
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] }
          ]
        },
      },
      {
        label:    'Practice — C and D7',
        label_es: 'Practica — C y D7',
        text: 'Play the tab four times without stopping, loud on every 1.',
        text_es: 'Toca la tablatura cuatro veces completa sin detenerte, fuerte en cada 1.',
        chordCharts: ['C', 'D7'],
        tab: {
          caption: '3 strums per bar · C · D7 · C · D7 · finger 1 stays on the B string',
          caption_es: '3 rasgueos por compás · C · D7 · C · D7 · el dedo 1 se queda en la cuerda Si',
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] }
          ]
        },
      },
      {
        label:    'Practice — Start of the chorus',
        label_es: 'Practica — Inicio del coro',
        text:    'Play all eight bars 4 times through, three strums a bar, loud on every 1.',
        text_es: 'Toca los ocho compases 4 veces completos, tres rasgueos por compás, fuerte en cada 1.',
        chordCharts: ['G', 'C', 'D7'],
        tab: {
          caption: '3 strums a bar, the 1 first · G · C · D7 · G, two bars each · the chorus chords of "Cielito Lindo"',
          caption_es: '3 rasgueos por compás, el 1 primero · G · C · D7 · G, dos compases cada uno · los acordes del coro de "Cielito Lindo"',
          phrases: [   // two phrases of four bars, so each tab row is two whole bars (see the comment above)
            { notes: [
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] }
            ] },
            { notes: [
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] }
            ] }
          ]
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play all eight bars without stopping and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte y sube el BPM 10 puntos tres veces.',
        tab: {
          caption: '3 strums a bar, the 1 first · G · C · D7 · G, two bars each · the chorus chords of "Cielito Lindo"',
          caption_es: '3 rasgueos por compás, el 1 primero · G · C · D7 · G, dos compases cada uno · los acordes del coro de "Cielito Lindo"',
          linesPerPage: 1,   // one row (two bars) a page, so Mark complete stays above the pinned Got it row (see above)
          phrases: [
            { notes: [
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
              { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] }
            ] },
            { notes: [
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] },
              { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] }
            ] }
          ]
        },
      },
    ],
  },
  /* "Cielito Lindo" — Play Along (Jonathan, 2026-12-03: one of his Unit 4 Open Chords songs). A practice card on a
     made-up backing track (track 'cielito-lindo' in app/snippets.js — its comment has how the grid was made), bars
     1-102, the whole song, and it loops (no Song Journey page, so not `wholeSong`). No lyrics: a coded card shows
     none. A CLASS ACTIVITY, not a library card (`library: false`): it waits on the board's Built list, invisible
     to students, until Jonathan places and dates it (he can "Move to Songs" later). THE CHORDS: a public-domain
     song in G, open G, C and D7 only, one chord a bar, the common folk harmonisation (Claude's chart of 2026-12-03,
     put to Jonathan for his OK): verse G for six bars, D7 for eight, G for two ("De la Sierra Morena,
     cielito lindo, vienen bajando, / un par de ojitos negros, cielito lindo, de contrabando"); chorus G G C C
     D7 D7 G G, G G D7 D7 D7 D7 G G ("Ay, ay, ay, ay, canta y no llores, / porque cantando se alegran, cielito
     lindo, los corazones"). Simplified: the G7 some charts put in chorus bar 2 is played as G. The track has no
     melody and no singing, so the sections are laps of the chord chart. Opens on Full chords by default (no `chordStart`:
     the unit teaches open chords; the class setting decides, CHORD VERSIONS above); the Power chords switch uses ca-36's shapes. Full chords: frets 0-3; power
     chords: frets 3-7. */
  {
    id:    'ca-76',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'es',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-03',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {   // no chordStart: opens on the class setting, Full chords by default (the open chords) until the student picks — see CHORD VERSIONS in the schema doc
      power: {
        G:  { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        C:  { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        D7: { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Cielito Lindo" - Traditional — Play Along',
    title_es: '"Cielito Lindo" - Tradicional — Toca con la canción',
    intro:    'Play Cielito Lindo with the band: G, C and D7, three beats a bar, all the way through.',
    intro_es: 'Toca Cielito Lindo con la banda: G, C y D7, tres tiempos por compás, de principio a fin.',
    intro_power:    'Play Cielito Lindo with the band: G5, C5 and D5, three beats a bar, all the way through.',
    intro_power_es: 'Toca Cielito Lindo con la banda: G5, C5 y D5, tres tiempos por compás, de principio a fin.',
    card: {
      track: 'cielito-lindo',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // Slowest / Slower / Slow / Normal
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Strum the whole song with the band without stopping, changing chords right when the band does.',
      directions_es: 'Rasguea toda la canción con la banda sin detenerte y cambia de acorde justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · G, C, D7, G · one chord a bar', caption_es: 'Intro · G, C, D7, G · un acorde por compás',
          caption_power: 'Intro · G5, C5, D5, G5 · one chord a bar', caption_power_es: 'Intro · G5, C5, D5, G5 · un acorde por compás',
          fromBar: 1, bars: 4,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse · G for six bars, D7 for eight, then G for two', caption_es: 'Estrofa · G seis compases, D7 ocho y luego G dos',
          caption_power: 'Verse · G5 for six bars, D5 for eight, then G5 for two', caption_power_es: 'Estrofa · G5 seis compases, D5 ocho y luego G5 dos',
          fromBar: 5, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 18 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus · G, C, D7, G, then D7 and G', caption_es: 'Coro · G, C, D7, G y luego D7 y G',
          caption_power: 'Chorus · G5, C5, D5, G5, then D5 and G5', caption_power_es: 'Coro · G5, C5, D5, G5 y luego D5 y G5',
          fromBar: 21, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 12 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 12 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse · the same chords as Verse 1', caption_es: 'Estrofa · los mismos acordes de la Estrofa 1',
          fromBar: 37, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 18 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus · G, C, D7, G, then D7 and G', caption_es: 'Coro · G, C, D7, G y luego D7 y G',
          caption_power: 'Chorus · G5, C5, D5, G5, then D5 and G5', caption_power_es: 'Coro · G5, C5, D5, G5 y luego D5 y G5',
          fromBar: 53, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 12 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 12 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse · the same chords as Verse 1', caption_es: 'Estrofa · los mismos acordes de la Estrofa 1',
          fromBar: 69, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 18 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 24 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus · G, C, D7, G, then D7 and G', caption_es: 'Coro · G, C, D7, G y luego D7 y G',
          caption_power: 'Chorus · G5, C5, D5, G5, then D5 and G5', caption_power_es: 'Coro · G5, C5, D5, G5 y luego D5 y G5',
          fromBar: 85, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 6 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 6 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 12 },
            { frets: [['D', 0], ['G', 2], ['B', 1], ['e', 2]], note: 'D7', midi: [50, 57, 60, 66], beats: 12 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · the song ends on G', caption_es: 'Final · la canción termina en G',
          caption_power: 'Ending · the song ends on G5', caption_power_es: 'Final · la canción termina en G5',
          fromBar: 101, bars: 2,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 6 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Stand By Me" - Ben E. King — Play Along (2026-12-03; Jonathan: "definitely stand by me", and "stand by me is on
     the site already": it is, as his BUILT song sb-standbyme on the Songs page, and a built song can never be a class
     activity, so this is the same song as a coded class card for Unit 4). A practice card on the RECORD (track
     'stand-by-me' in app/snippets.js: ONE private file, byte for byte his built song's stored copy, under an id of its
     own; its comment says why), bars 1-88, the whole song, and it loops (no Song Journey page, so not `wholeSong`; the
     same as ca-41 and the library cards). `library: false`: it arrives on the board's Built list, invisible until he
     assigns and dates it.
     THE CHART IS HIS, exactly: his Song builder export of 2026-12-03 (the Import file sb-standbyme, v1). G, Em, C and D;
     4/4 at 120; every bar the eight-bar loop G G Em Em C D G G; his seven sections (Intro 1-8, Verse 1 9-24, Chorus 1
     25-32, Verse 2 33-48, Chorus 2 49-56, Solo 57-72, Chorus 3 73-88). Same-chord bars in a row are one note of their
     beats added up (the grid draws each chord once anyway). Full chords are his file's shapes (open G, Em, C, D); the
     power chords are his file's `power` shapes (G5 on the low E string, E5, C5 and D5 on the A string).
     OPENS ON FULL CHORDS, on purpose: his file says `start: 'power'` (the built song opens on Power chords), but Unit 4
     teaches open chords, so this class card has no chordStart (CHORD VERSIONS above: without it the card opens on
     the class setting, Full chords by default) and the Power chords switch stays one press away.
     THE LYRICS VIEW (Jonathan, 2026-12-07: "make the typical lyrics over chords play along and default the play along
     to that version"; and "Behind sign-in" for the sheet): his chords-over-lyrics chart (the Song builder's pdf, two
     columns), PRIVATE like the record: 'private:ben-e-king-stand-by-me-lyrics-sheet', on SONG_FILES under an id of its
     own (listing the built song's own sheet id there would take the built song off the Songs page, bsKeep), uploaded
     by him in Manage → Song files. Read LOOSE (sheetRead 'loose', THE LOOSE READ in app/cards-sheet.js), as a built
     song's sheet is: his chart names a chord where the words change, not once per chord change; its 55 chord names
     follow this card's changes. The four-bar G that the chart names twice (at a line's end and alone on the next)
     is written as two 8-beat G notes, one per name (the dot moves only at a note's start; review 2026-12-07). A card
     with a lyrics view opens on it (app/cards-views.js). The song is not public domain: never a sheet in the public
     sheets/ folder, never lyrics in this file. */
  {
    id:    'ca-77',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-03',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Unit 4 teaches open chords; his file starts on power) — see CHORD VERSIONS in the schema doc
      power: {
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'Em': { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
        'C': { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Stand By Me" - Ben E. King — Play Along',
    title_es: '"Stand By Me" - Ben E. King — Toca con la canción',
    intro:    'Play Stand By Me with the band: G, Em, C and D in the same eight-bar loop all the way through.',
    intro_es: 'Toca Stand By Me con la banda: G, Em, C y D en la misma vuelta de ocho compases de principio a fin.',
    intro_power:    'Play Stand By Me with the band: G5, E5, C5 and D5 in the same eight-bar loop all the way through.',
    intro_power_es: 'Toca Stand By Me con la banda: G5, E5, C5 y D5 en la misma vuelta de ocho compases de principio a fin.',
    card: {
      track: 'stand-by-me',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from the intro to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda desde la intro hasta el último acorde sin detenerte, cambiando justo cuando cambia la banda.',
      otherViews: {
        lyrics: {
          sheet: 'private:ben-e-king-stand-by-me-lyrics-sheet',   // his chart, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · G, Em, C, D, G: the eight-bar loop, one time', caption_es: 'Intro · G, Em, C, D, G: la vuelta de ocho compases, una vez',
          caption_power: 'Intro · G5, E5, C5, D5, G5: the eight-bar loop, one time', caption_power_es: 'Intro · G5, E5, C5, D5, G5: la vuelta de ocho compases, una vez',
          fromBar: 1, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the same eight bars, two times', caption_es: 'Estrofa 1 · los mismos ocho compases, dos veces',
          fromBar: 9, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · the same eight bars, one time', caption_es: 'Coro 1 · los mismos ocho compases, una vez',
          fromBar: 25, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same eight bars, two times', caption_es: 'Estrofa 2 · los mismos ocho compases, dos veces',
          fromBar: 33, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · the same eight bars, one time', caption_es: 'Coro 2 · los mismos ocho compases, una vez',
          fromBar: 49, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · the same eight bars, two times', caption_es: 'Solo · los mismos ocho compases, dos veces',
          fromBar: 57, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 · the same eight bars, two times', caption_es: 'Coro 3 · los mismos ocho compases, dos veces',
          fromBar: 73, bars: 16,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Bad Moon Rising" - Creedence Clearwater Revival — Play Along (2026-12-03; Jonathan's Unit 4 songs: he uploaded
     the record and a chord chart). A practice card on the RECORD (track 'bad-moon-rising' in
     app/snippets.js: ONE private file, his upload levelled to the cure, no slow file; its comment has how the beat
     map was measured), bars 1-100, the whole song, and it loops (no Song Journey page, so not `wholeSong`; the same as
     ca-77 and the library cards). `library: false`: it arrives on the board's Built list, invisible until he assigns
     and dates it.
     THE CHART IS THE LEAD'S READING OF HIS CHART, FOR JONATHAN'S OK. His chart gives chord names over the words, no
     bars: D, A and G, key D (its "tuning down a whole step" is how the band fingered it; the record sounds in D, -5.7
     cents, so the open shapes fit it as it is). Laid onto the measured bars: every verse line (and the intro) is
     D | A G | D | D, the A and G two beats each in one bar; the chorus is G | G | D | D | A | G | D | D; the solo is
     two verse lines, then the chorus, as his chart's solo lines have it; the outro is the chorus once more, ending on
     D. The record and his chart agree on every section's length (intro 4 bars, verses 16, choruses 8, solo 16, outro
     8). Same-chord bars in a row are one note of their beats added up (the grid draws each chord once anyway).
     Full chords: open D, A and G; power chords: D5 and A5 on the A and low E strings, G5 on the low E string (ca-61's).
     OPENS ON FULL CHORDS by default: Unit 4 teaches open chords, so no chordStart (CHORD VERSIONS above: the class
     setting decides); the Power chords switch stays one press away. No lyrics and no lyric sheet: the song is not public domain. */
  {
    id:    'ca-78',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-03',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Unit 4 teaches open chords) — see CHORD VERSIONS in the schema doc
      power: {
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'A': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
      },
    },
    title:    '"Bad Moon Rising" - Creedence Clearwater Revival — Play Along',
    title_es: '"Bad Moon Rising" - Creedence — Toca con la canción',
    intro:    'Play Bad Moon Rising with the band: D, A and G, where A and G share one bar in the verse.',
    intro_es: 'Toca Bad Moon Rising con la banda: D, A y G; en la estrofa, A y G comparten un compás.',
    intro_power:    'Play Bad Moon Rising with the band: D5, A5 and G5, where A5 and G5 share one bar in the verse.',
    intro_power_es: 'Toca Bad Moon Rising con la banda: D5, A5 y G5; en la estrofa, A5 y G5 comparten un compás.',
    card: {
      track: 'bad-moon-rising',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from the intro to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda de la intro al último acorde sin parar, cambiando justo cuando cambia la banda.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · D · A and G in one bar · D for two bars', caption_es: 'Intro · D · A y G en un compás · D dos compases',
          caption_power: 'Intro · D5 · A5 and G5 in one bar · D5 for two bars', caption_power_es: 'Intro · D5 · A5 y G5 en un compás · D5 dos compases',
          fromBar: 1, bars: 4,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the four intro bars, four times', caption_es: 'Estrofa 1 · los cuatro compases de la intro, cuatro veces',
          fromBar: 5, bars: 16,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus · G two bars, D two, A one, G one, D two', caption_es: 'Coro · G dos compases, D dos, A uno, G uno, D dos',
          caption_power: 'Chorus · G5 two bars, D5 two, A5 one, G5 one, D5 two', caption_power_es: 'Coro · G5 dos compases, D5 dos, A5 uno, G5 uno, D5 dos',
          fromBar: 21, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as Verse 1', caption_es: 'Estrofa 2 · los mismos acordes de la Estrofa 1',
          fromBar: 29, bars: 16,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus · G two bars, D two, A one, G one, D two', caption_es: 'Coro · G dos compases, D dos, A uno, G uno, D dos',
          caption_power: 'Chorus · G5 two bars, D5 two, A5 one, G5 one, D5 two', caption_power_es: 'Coro · G5 dos compases, D5 dos, A5 uno, G5 uno, D5 dos',
          fromBar: 45, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · the four verse bars two times, then the chorus', caption_es: 'Solo · los cuatro compases de la estrofa dos veces y luego el coro',
          fromBar: 53, bars: 16,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 · the same chords as Verse 1', caption_es: 'Estrofa 3 · los mismos acordes de la Estrofa 1',
          fromBar: 69, bars: 16,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 12 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 2 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus · G two bars, D two, A one, G one, D two', caption_es: 'Coro · G dos compases, D dos, A uno, G uno, D dos',
          caption_power: 'Chorus · G5 two bars, D5 two, A5 one, G5 one, D5 two', caption_power_es: 'Coro · G5 dos compases, D5 dos, A5 uno, G5 uno, D5 dos',
          fromBar: 85, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro · the chorus one more time · the song ends on D', caption_es: 'Final · el coro una vez más · la canción termina en D',
          caption_power: 'Outro · the chorus one more time · the song ends on D5', caption_power_es: 'Final · el coro una vez más · la canción termina en D5',
          fromBar: 93, bars: 8,
          notes: [
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Highway to Hell" - AC/DC — Play Along (2026-12-03; Jonathan uploaded the record and his chord chart for
     Unit 4, Open Chords, and asked: "transpose highway to hell up to A"). A practice card on the RECORD raised a quarter
     tone to A at 440 (track 'highway-to-hell' in app/snippets.js: ONE private file until 2026-12-07, then four with a Guitar switch and a 99 slow tier; its comment has the measured pitch,
     the shift and the beat map), bars 1-99, the whole song, and it loops (no Song Journey page, so not `wholeSong`; the
     same as ca-77). `library: false`: it arrives on the board's Built list, invisible until he assigns and dates it.
     THE CHART is the lead's reading of his chart, for Jonathan's OK. The chord NAMES are his chart's (A, D/F#, G, E, D,
     Dsus4), written as the open chords Unit 4 teaches: D/F# and Dsus4 are plain D here (unless Jonathan objects). The
     BARS are the record's: where the chart and the record disagree on a count, the record wins.
     WHAT A BEGINNER STRUMS. The riff changes chord inside the bar and pushes most changes in an eighth early (on the
     and of a beat); each change is written on the beat it pushes into, one chord per beat at most:
       the riff, four bars: A A A D | G G G D | G D G D | A A A A (bar 1 is the first of them; the record's three A hits
       on the and of 3, 4 and the and of 4 come before it). Intro 1-8 (the guitar alone 1-4, the band from 5), Verse 1 9-23, Verse 2 35-49.
       E for two bars before each chorus (24-25, 50-51), pushed in on the and of 4.
       the chorus: A | D D G D (the D pushed in on the and of 4 of the A bar); Chorus 1 26-34 ends A | D | D D D A,
       Chorus 2 52-59 ends A | D. The Bridge 60-63 is D (his chart's D Dsus4 D Dsus4). The Solo 64-71 and Chorus 3
       72-86 are the chorus bars (Chorus 3 ends on A), the Ending 87-99 D until the and of 2 of bar 94, then A to the
       end.
     Same-chord beats in a row are one note of their beats added up (the grid draws each chord once anyway). Full chords:
     open A, D, G, E; the power chords (A5 E5, D5 A5, G5 E3, E5 A7) are the typer's smallest hand move
     (tools/new-playalong.mjs).
     OPENS ON FULL CHORDS by default: no chordStart (CHORD VERSIONS above: without it the card opens on the class
     setting, Full chords by default); the Power chords switch stays one press away.
     THE LYRICS VIEW (Jonathan, 2026-12-07, the same as ca-77): his chords-over-lyrics chart, PRIVATE like the record:
     'private:ac-dc-highway-to-hell-lyrics-sheet', on SONG_FILES, uploaded by him in Manage → Song files. His pdf was a
     picture (no text, so nothing to follow), so the lead retyped it as a text pdf in the Song builder sheet look
     (the typing source and the script: /mnt/project-files/highway-to-hell/). Read LOOSE (THE LOOSE READ in
     app/cards-sheet.js). His pick (2026-12-07, "Fix them so the dot follows"): the names follow THIS card's changes,
     so the retyped sheet differs from his chart in six places: intro line 1 (one D/F#, then G D/F# added), the last
     line of each verse (no A before the E), chorus 2 line 2 (D added), no Dsus4 over "Ugh!", solo line 2 (G D added)
     and chorus 3 line 1 (its G moved to the solo). 161 names, 157 changes (the D run over the bridge is five names
     over five bars, R3; the bridge D is written one note a bar, one per name, as the dot moves only at a note's
     start: review 2026-12-07). A card with a lyrics view opens on it (app/cards-views.js). The song is not public domain:
     never a sheet in the public sheets/ folder, never lyrics in this file. */
  {
    id:    'ca-79',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-03',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Unit 4 teaches open chords) — see CHORD VERSIONS in the schema doc
      power: {
        'A': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'E': { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
      },
    },
    title:    '"Highway to Hell" - AC/DC — Play Along',
    title_es: '"Highway to Hell" - AC/DC — Toca con la canción',
    intro:    'Play Highway to Hell with the band: the A, D and G riff, then E, then A, D and G in each chorus.',
    intro_es: 'Toca Highway to Hell con la banda: el riff de A, D y G, luego E, luego A, D y G en cada coro.',
    intro_power:    'Play Highway to Hell with the band: the A5, D5 and G5 riff, then E5, then A5, D5 and G5 in each chorus.',
    intro_power_es: 'Toca Highway to Hell con la banda: el riff de A5, D5 y G5, luego E5, luego A5, D5 y G5 en cada coro.',
    card: {
      track: 'highway-to-hell',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // the Slowest stop: the slow file (99) at SLOWEST_RATE; since 2026-12-07 two files and a Guitar switch (app/snippets.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from the intro to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda desde la intro hasta el último acorde sin detenerte, cambiando justo cuando cambia la banda.',
      otherViews: {
        lyrics: {
          sheet: 'private:ac-dc-highway-to-hell-lyrics-sheet',   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the four-bar riff on A, D and G, two times: the guitar alone, then the band', caption_es: 'Intro · el riff de cuatro compases en A, D y G, dos veces: la guitarra sola, luego la banda',
          caption_power: 'Intro · the four-bar riff on A5, D5 and G5, two times: the guitar alone, then the band', caption_power_es: 'Intro · el riff de cuatro compases en A5, D5 y G5, dos veces: la guitarra sola, luego la banda',
          fromBar: 1, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · the same riff under the singing', caption_es: 'Estrofa 1 · el mismo riff debajo del canto',
          fromBar: 9, bars: 15,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 }
          ]
        },
        {
          label: 'Pre-chorus 1', label_es: 'Precoro 1',
          caption: 'Pre-chorus · E for two bars', caption_es: 'Precoro · E durante dos compases',
          caption_power: 'Pre-chorus · E5 for two bars', caption_power_es: 'Precoro · E5 durante dos compases',
          fromBar: 24, bars: 2,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 8 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · A, then D, G, D, three times · then A, D and A', caption_es: 'Coro 1 · A, luego D, G, D, tres veces · luego A, D y A',
          caption_power: 'Chorus 1 · A5, then D5, G5, D5, three times · then A5, D5 and A5', caption_power_es: 'Coro 1 · A5, luego D5, G5, D5, tres veces · luego A5, D5 y A5',
          fromBar: 26, bars: 9,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 7 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 1 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the riff again', caption_es: 'Estrofa 2 · el riff otra vez',
          fromBar: 35, bars: 15,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 3 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 }
          ]
        },
        {
          label: 'Pre-chorus 2', label_es: 'Precoro 2',
          caption: 'Pre-chorus · E for two bars', caption_es: 'Precoro · E durante dos compases',
          caption_power: 'Pre-chorus · E5 for two bars', caption_power_es: 'Precoro · E5 durante dos compases',
          fromBar: 50, bars: 2,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 8 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · A, then D, G, D, three times · then A and D', caption_es: 'Coro 2 · A, luego D, G, D, tres veces · luego A y D',
          caption_power: 'Chorus 2 · A5, then D5, G5, D5, three times · then A5 and D5', caption_power_es: 'Coro 2 · A5, luego D5, G5, D5, tres veces · luego A5 y D5',
          fromBar: 52, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge · D for four bars', caption_es: 'Puente · D durante cuatro compases',
          caption_power: 'Bridge · D5 for four bars', caption_power_es: 'Puente · D5 durante cuatro compases',
          fromBar: 60, bars: 4,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Solo', label_es: 'Solo',
          caption: 'Solo · A, then D, G, D, four times, under the guitar solo', caption_es: 'Solo · A, luego D, G, D, cuatro veces, debajo del solo de guitarra',
          caption_power: 'Solo · A5, then D5, G5, D5, four times, under the guitar solo', caption_power_es: 'Solo · A5, luego D5, G5, D5, cuatro veces, debajo del solo de guitarra',
          fromBar: 64, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 · A, then D, G, D, seven times · then A', caption_es: 'Coro 3 · A, luego D, G, D, siete veces · luego A',
          caption_power: 'Chorus 3 · A5, then D5, G5, D5, seven times · then A5', caption_power_es: 'Coro 3 · A5, luego D5, G5, D5, siete veces · luego A5',
          fromBar: 72, bars: 15,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 }
          ]
        },
        {
          label: 'Ending', label_es: 'Final',
          caption: 'Ending · D for almost eight bars, then A to the end', caption_es: 'Final · D casi ocho compases, luego A hasta el final',
          caption_power: 'Ending · D5 for almost eight bars, then A5 to the end', caption_power_es: 'Final · D5 casi ocho compases, luego A5 hasta el final',
          fromBar: 87, bars: 13,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 30 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 22 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* ca-80 to ca-84 — Chord Switching Speed, one card per chord pair (2026-12-03). Jonathan, the same day: "can we also
     make stand alone chord switching activities to build student speed?" Stand-alone: no song is named anywhere on
     them. One card per pair, so he can give a class (or one student, with the board's Who picker) exactly the change
     that is slow: G-Em (ca-80), C-D (ca-81), G-D (ca-82), D-A (ca-83), G-C (ca-84); Em-Am has its own card (ca-64).
     The five are the SAME ladder with another pair (generated by one script, so their text differs only where the
     pair does). The lead's design, for Jonathan to review.
     THE LADDER: the strum board (shape 9's board, copied from ca-53), the pair alternating one bar each over eight
     bars, ONE strum a bar ('D.......'): the student strums on 1 and changes while it rings, so changes a minute =
     BPM / 4. 60 BPM (15 a minute, where every student can start), 88 (22), 120 (30 clean changes a minute, the usual
     first target), then the open rung: raise the BPM by 10 three times, as ca-1's last step words it. That rung's
     slider goes to 220 (`maxBpm`, which buildStrum reads; the rail Metronome's own top, so Play clicks always
     matches it): a strum board's default top is 125, below 120 + 30. Why the board and not a chords tab (ca-34): a
     tab draws every chord column the same width whatever its `beats`, so a student cannot see how long a chord
     lasts, and it has no Play clicks; the board shows the count under every bar.
     Each step: both chord charts (`chordCharts`) beside the board; one direction with one count; the finish line
     is "each chord ringing clean" (a change counts only when it is clean; not "every string": C, D and A leave strings out). Step 1's caption carries the pair's one
     fingering fact, proved against CHORD_DIAGRAMS: D-A keeps finger 1 on the G string at fret 2 and slides finger 3
     along the B string; the other four pairs share no finger. Labels name the tempo the slider opens on; the
     caption names the rate. No `journey`, no video, no snippet.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-80',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching Speed — G and Em',
    title_es: 'Velocidad en los cambios de acordes — G y Em',
    intro:    'You know G and Em; now switch between them faster, from 15 to 30 clean changes a minute.',
    intro_es: 'Ya sabes G y Em; ahora cambia entre ellos más rápido, de 15 a 30 cambios limpios por minuto.',
    steps: [
      {
        label:    'Practice — 60 BPM',
        label_es: 'Practica — 60 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · 15 changes a minute · no finger stays down: lift them all and land them together',
          caption_es: 'G · Em · 15 cambios por minuto · ningún dedo se queda: levántalos todos y apóyalos juntos',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'Em', 'G', 'Em', 'G', 'Em', 'G', 'Em'],
          barsPerRow: 4,
          bpm: 60,         // 15 changes a minute
        },
      },
      {
        label:    'Practice — 88 BPM',
        label_es: 'Practica — 88 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · 22 changes a minute',
          caption_es: 'G · Em · 22 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'Em', 'G', 'Em', 'G', 'Em', 'G', 'Em'],
          barsPerRow: 4,
          bpm: 88,         // 22 changes a minute
        },
      },
      {
        label:    'Practice — 120 BPM',
        label_es: 'Practica — 120 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · 30 changes a minute',
          caption_es: 'G · Em · 30 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'Em', 'G', 'Em', 'G', 'Em', 'G', 'Em'],
          barsPerRow: 4,
          bpm: 120,         // 30 changes a minute
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping, each chord ringing clean, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, cada acorde limpio, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['G', 'Em'],
        strum: {
          caption:    'G · Em · 30 changes a minute at 120 BPM, 35 at 140',
          caption_es: 'G · Em · 30 cambios por minuto a 120 BPM, 35 a 140',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['G', 'Em', 'G', 'Em', 'G', 'Em', 'G', 'Em'],
          barsPerRow: 4,
          bpm: 120,        // opens where step 3 ended
          maxBpm: 220,     // the open rung: 120 + 10 three times passes the board's default top (125); 220 = the Metronome's top
        },
      },
    ],
  },
  /* ca-81 — Chord Switching Speed, C and D (2026-12-03): ca-80's ladder with another pair (see the note above
     ca-80). The lead's design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-81',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching Speed — C and D',
    title_es: 'Velocidad en los cambios de acordes — C y D',
    intro:    'You know C and D; now switch between them faster, from 15 to 30 clean changes a minute.',
    intro_es: 'Ya sabes C y D; ahora cambia entre ellos más rápido, de 15 a 30 cambios limpios por minuto.',
    steps: [
      {
        label:    'Practice — 60 BPM',
        label_es: 'Practica — 60 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['C', 'D'],
        strum: {
          caption:    'C · D · 15 changes a minute · no finger stays down: lift them all and land them together',
          caption_es: 'C · D · 15 cambios por minuto · ningún dedo se queda: levántalos todos y apóyalos juntos',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['C', 'D', 'C', 'D', 'C', 'D', 'C', 'D'],
          barsPerRow: 4,
          bpm: 60,         // 15 changes a minute
        },
      },
      {
        label:    'Practice — 88 BPM',
        label_es: 'Practica — 88 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['C', 'D'],
        strum: {
          caption:    'C · D · 22 changes a minute',
          caption_es: 'C · D · 22 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['C', 'D', 'C', 'D', 'C', 'D', 'C', 'D'],
          barsPerRow: 4,
          bpm: 88,         // 22 changes a minute
        },
      },
      {
        label:    'Practice — 120 BPM',
        label_es: 'Practica — 120 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['C', 'D'],
        strum: {
          caption:    'C · D · 30 changes a minute',
          caption_es: 'C · D · 30 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['C', 'D', 'C', 'D', 'C', 'D', 'C', 'D'],
          barsPerRow: 4,
          bpm: 120,         // 30 changes a minute
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping, each chord ringing clean, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, cada acorde limpio, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['C', 'D'],
        strum: {
          caption:    'C · D · 30 changes a minute at 120 BPM, 35 at 140',
          caption_es: 'C · D · 30 cambios por minuto a 120 BPM, 35 a 140',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['C', 'D', 'C', 'D', 'C', 'D', 'C', 'D'],
          barsPerRow: 4,
          bpm: 120,        // opens where step 3 ended
          maxBpm: 220,     // the open rung: 120 + 10 three times passes the board's default top (125); 220 = the Metronome's top
        },
      },
    ],
  },
  /* ca-82 — Chord Switching Speed, G and D (2026-12-03): ca-80's ladder with another pair (see the note above
     ca-80). The lead's design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-82',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching Speed — G and D',
    title_es: 'Velocidad en los cambios de acordes — G y D',
    intro:    'You know G and D; now switch between them faster, from 15 to 30 clean changes a minute.',
    intro_es: 'Ya sabes G y D; ahora cambia entre ellos más rápido, de 15 a 30 cambios limpios por minuto.',
    steps: [
      {
        label:    'Practice — 60 BPM',
        label_es: 'Practica — 60 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'D'],
        strum: {
          caption:    'G · D · 15 changes a minute · no finger stays down: lift them all and land them together',
          caption_es: 'G · D · 15 cambios por minuto · ningún dedo se queda: levántalos todos y apóyalos juntos',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'D', 'G', 'D', 'G', 'D', 'G', 'D'],
          barsPerRow: 4,
          bpm: 60,         // 15 changes a minute
        },
      },
      {
        label:    'Practice — 88 BPM',
        label_es: 'Practica — 88 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'D'],
        strum: {
          caption:    'G · D · 22 changes a minute',
          caption_es: 'G · D · 22 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'D', 'G', 'D', 'G', 'D', 'G', 'D'],
          barsPerRow: 4,
          bpm: 88,         // 22 changes a minute
        },
      },
      {
        label:    'Practice — 120 BPM',
        label_es: 'Practica — 120 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'D'],
        strum: {
          caption:    'G · D · 30 changes a minute',
          caption_es: 'G · D · 30 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'D', 'G', 'D', 'G', 'D', 'G', 'D'],
          barsPerRow: 4,
          bpm: 120,         // 30 changes a minute
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping, each chord ringing clean, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, cada acorde limpio, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['G', 'D'],
        strum: {
          caption:    'G · D · 30 changes a minute at 120 BPM, 35 at 140',
          caption_es: 'G · D · 30 cambios por minuto a 120 BPM, 35 a 140',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'D', 'G', 'D', 'G', 'D', 'G', 'D'],
          barsPerRow: 4,
          bpm: 120,        // opens where step 3 ended
          maxBpm: 220,     // the open rung: 120 + 10 three times passes the board's default top (125); 220 = the Metronome's top
        },
      },
    ],
  },
  /* ca-83 — Chord Switching Speed, D and A (2026-12-03): ca-80's ladder with another pair (see the note above
     ca-80). The lead's design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-83',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching Speed — D and A',
    title_es: 'Velocidad en los cambios de acordes — D y A',
    intro:    'You know D and A; now switch between them faster, from 15 to 30 clean changes a minute.',
    intro_es: 'Ya sabes D y A; ahora cambia entre ellos más rápido, de 15 a 30 cambios limpios por minuto.',
    steps: [
      {
        label:    'Practice — 60 BPM',
        label_es: 'Practica — 60 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['D', 'A'],
        strum: {
          caption:    'D · A · 15 changes a minute · finger 1 stays on the G string, finger 3 slides along the B string',
          caption_es: 'D · A · 15 cambios por minuto · el dedo 1 se queda en la cuerda Sol, el dedo 3 se desliza por la cuerda Si',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] }
          },
          bars: ['D', 'A', 'D', 'A', 'D', 'A', 'D', 'A'],
          barsPerRow: 4,
          bpm: 60,         // 15 changes a minute
        },
      },
      {
        label:    'Practice — 88 BPM',
        label_es: 'Practica — 88 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['D', 'A'],
        strum: {
          caption:    'D · A · 22 changes a minute',
          caption_es: 'D · A · 22 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] }
          },
          bars: ['D', 'A', 'D', 'A', 'D', 'A', 'D', 'A'],
          barsPerRow: 4,
          bpm: 88,         // 22 changes a minute
        },
      },
      {
        label:    'Practice — 120 BPM',
        label_es: 'Practica — 120 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['D', 'A'],
        strum: {
          caption:    'D · A · 30 changes a minute',
          caption_es: 'D · A · 30 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] }
          },
          bars: ['D', 'A', 'D', 'A', 'D', 'A', 'D', 'A'],
          barsPerRow: 4,
          bpm: 120,         // 30 changes a minute
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping, each chord ringing clean, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, cada acorde limpio, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['D', 'A'],
        strum: {
          caption:    'D · A · 30 changes a minute at 120 BPM, 35 at 140',
          caption_es: 'D · A · 30 cambios por minuto a 120 BPM, 35 a 140',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] }
          },
          bars: ['D', 'A', 'D', 'A', 'D', 'A', 'D', 'A'],
          barsPerRow: 4,
          bpm: 120,        // opens where step 3 ended
          maxBpm: 220,     // the open rung: 120 + 10 three times passes the board's default top (125); 220 = the Metronome's top
        },
      },
    ],
  },
  /* ca-84 — Chord Switching Speed, G and C (2026-12-03): ca-80's ladder with another pair (see the note above
     ca-80). The lead's design, for Jonathan to review. Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-84',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Chord Switching Speed — G and C',
    title_es: 'Velocidad en los cambios de acordes — G y C',
    intro:    'You know G and C; now switch between them faster, from 15 to 30 clean changes a minute.',
    intro_es: 'Ya sabes G y C; ahora cambia entre ellos más rápido, de 15 a 30 cambios limpios por minuto.',
    steps: [
      {
        label:    'Practice — 60 BPM',
        label_es: 'Practica — 60 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'C'],
        strum: {
          caption:    'G · C · 15 changes a minute · no finger stays down: lift them all and land them together',
          caption_es: 'G · C · 15 cambios por minuto · ningún dedo se queda: levántalos todos y apóyalos juntos',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] }
          },
          bars: ['G', 'C', 'G', 'C', 'G', 'C', 'G', 'C'],
          barsPerRow: 4,
          bpm: 60,         // 15 changes a minute
        },
      },
      {
        label:    'Practice — 88 BPM',
        label_es: 'Practica — 88 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'C'],
        strum: {
          caption:    'G · C · 22 changes a minute',
          caption_es: 'G · C · 22 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] }
          },
          bars: ['G', 'C', 'G', 'C', 'G', 'C', 'G', 'C'],
          barsPerRow: 4,
          bpm: 88,         // 22 changes a minute
        },
      },
      {
        label:    'Practice — 120 BPM',
        label_es: 'Practica — 120 BPM',
        text:    'Play the eight bars 3 times through without stopping, each chord ringing clean after each change.',
        text_es: 'Toca los ocho compases 3 veces completos sin detenerte, cada acorde limpio tras cada cambio.',
        chordCharts: ['G', 'C'],
        strum: {
          caption:    'G · C · 30 changes a minute',
          caption_es: 'G · C · 30 cambios por minuto',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] }
          },
          bars: ['G', 'C', 'G', 'C', 'G', 'C', 'G', 'C'],
          barsPerRow: 4,
          bpm: 120,         // 30 changes a minute
        },
      },
      {
        label:    'Practice — Raise the tempo',
        label_es: 'Practica — Sube el tempo',
        text:    'Play the eight bars without stopping, each chord ringing clean, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, cada acorde limpio, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['G', 'C'],
        strum: {
          caption:    'G · C · 30 changes a minute at 120 BPM, 35 at 140',
          caption_es: 'G · C · 30 cambios por minuto a 120 BPM, 35 a 140',
          pattern: 'D.......',   // one strum on 1; the change happens while it rings
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] }
          },
          bars: ['G', 'C', 'G', 'C', 'G', 'C', 'G', 'C'],
          barsPerRow: 4,
          bpm: 120,        // opens where step 3 ended
          maxBpm: 220,     // the open rung: 120 + 10 three times passes the board's default top (125); 220 = the Metronome's top
        },
      },
    ],
  },
  /* ca-85 — Finger Gym 7 — The Arch (2026-12-07). Jonathan asked for "an optimal finger gym type exercise now that
     they've learned 3 finger power chords and we are moving to open chords". THE SKILL: power chords trained a
     slightly flat finger that keeps the other strings quiet; open chords need the opposite, a fingertip on a bent
     finger, so the open string next to it rings. The Finger Gym 1-6 format (tab, 50 BPM, "three times in a row",
     a circuit last). Every fretted note is one an open chord uses (CHORD_DIAGRAMS fingers: Em 2 and 3 on the A and
     D strings, fret 2; Am 2 and 3 on the D and G strings, fret 2, 1 on the B string, fret 1). Same day, Jonathan:
     "let's make a class activity of it for the open e and a minor chords and G and C" — step 3 runs the arch
     through G and C, and then: "G and C E, A and D string fingers only" — so step 3 frets only G's fingers 2 and 1
     (low E, fret 3; A, fret 2) and C's fingers 3 and 2 (A, fret 3; D, fret 2), and the open strings after them ring;
     no chord charts there, since the full G and C charts show fingers this step leaves off. Step 4 holds Em and
     strums three strings (the E5 sound) then six, so no finger moves and the site's E5 fingering (1 and 2) is not
     contradicted. The lead's design, for Jonathan to review. Unplaced: BUILT until he puts it on the console
     board. */
  {
    id:    'ca-85',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Finger Gym 7 — The Arch',
    title_es: 'Gimnasio de Dedos 7 — El Arco',
    intro:    'Open chords need the strings next to your fingers to ring: press with your fingertips, knuckles bent.',
    intro_es: 'En los acordes abiertos suenan las cuerdas junto a tus dedos: presiona con la punta, nudillos doblados.',
    steps: [
      {
        label:    'The Arch',
        label_es: 'El Arco',
        text:    'Hold each fretted note and pick the open string after it, both ringing, three times in a row at 50 BPM.',
        text_es: 'Deja cada nota trasteada y toca la cuerda al aire siguiente, ambas sonando, tres veces seguidas a 50 BPM.',
        tab: {
          bpm: 50,   // the slider opens on the step's own "at 50 BPM"
          caption:    'The Arch · keep the fretted note down while the open string rings',
          caption_es: 'El Arco · deja abajo la nota trasteada mientras suena la cuerda al aire',
          notes: [
            { string: 'A', fret: 2, note: 'B', midi: 47, finger: 2 },
            { string: 'D', fret: 0, note: 'D', midi: 50 },
            { string: 'D', fret: 2, note: 'E', midi: 52, finger: 2 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'G', fret: 2, note: 'A', midi: 57, finger: 3 },
            { string: 'B', fret: 0, note: 'B', midi: 59 },
            { string: 'B', fret: 1, note: 'C', midi: 60, finger: 1 },
            { string: 'e', fret: 0, note: 'E', midi: 64 }
          ]
        },
      },
      {
        label:    'The Double Arch',
        label_es: 'El Arco doble',
        text:    'Keep fingers 2 and 3 down and pick each note, the open string after them ringing, three times in a row.',
        text_es: 'Deja abajo los dedos 2 y 3 y toca cada nota, la cuerda al aire que sigue sonando, tres veces seguidas.',
        chordCharts: ['Em', 'Am'],
        tab: {
          caption:    'The Double Arch · fingers 2 and 3 side by side on fret 2 · the Em fingers, then the Am fingers',
          caption_es: 'El Arco doble · los dedos 2 y 3 juntos en el traste 2 · los dedos de Em y después los de Am',
          notes: [
            { string: 'A', fret: 2, note: 'B', midi: 47, finger: 2 },
            { string: 'D', fret: 2, note: 'E', midi: 52, finger: 3 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'D', fret: 2, note: 'E', midi: 52, finger: 2 },
            { string: 'G', fret: 2, note: 'A', midi: 57, finger: 3 },
            { string: 'B', fret: 0, note: 'B', midi: 59 }
          ]
        },
      },
      {
        label:    'The Arch in G and C',
        label_es: 'El Arco en G y C',
        text:    'Fret the low fingers of G, then C, and pick each note, the open strings after them ringing, 3 times.',
        text_es: 'Pon los dedos graves de G y después de C y toca cada nota, las cuerdas al aire sonando, 3 veces.',
        tab: {
          caption:    'G: fingers 2 and 1 on the low E and A strings · C: fingers 3 and 2 on the A and D strings · open strings ring',
          caption_es: 'G: dedos 2 y 1 en las cuerdas Mi grave y La · C: dedos 3 y 2 en las cuerdas La y Re · las cuerdas al aire suenan',
          notes: [
            { string: 'E', fret: 3, note: 'G', midi: 43, finger: 2 },
            { string: 'A', fret: 2, note: 'B', midi: 47, finger: 1 },
            { string: 'D', fret: 0, note: 'D', midi: 50 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'A', fret: 3, note: 'C', midi: 48, finger: 3 },
            { string: 'D', fret: 2, note: 'E', midi: 52, finger: 2 },
            { string: 'G', fret: 0, note: 'G', midi: 55 },
            { string: 'B', fret: 0, note: 'B', midi: 59 }
          ]
        },
      },
      {
        label:    'Grow It',
        label_es: 'Hazlo crecer',
        text:    'Hold Em and strum three strings, then all six: eight bars, the top three strings ringing every time.',
        text_es: 'Mantén Em y rasguea tres cuerdas y luego las seis: ocho compases, las tres agudas sonando siempre.',
        chordCharts: ['Em'],
        strum: {
          caption:    'E5 is the low three strings of Em · four downs a bar · E5 · Em',
          caption_es: 'E5 son las tres cuerdas graves de Em · un rasgueo abajo en cada tiempo · E5 · Em',
          pattern: 'D.D.D.D.',
          chords: {
            E5: { frets: [['E', 0], ['A', 2], ['D', 2]], midi: [40, 47, 52] },
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] }
          },
          bars: ['E5', 'Em', 'E5', 'Em', 'E5', 'Em', 'E5', 'Em'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text:    'Play two clean sets in a row (each event 4 times), the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas (cada evento 4 veces), la segunda 10 BPM más rápida.',
      },
    ],
  },
  /* ca-86 — Finger Gym 8 — Hover and Land (2026-12-07). The second open-chord gym, after ca-85 (Jonathan: "the
     arch would be great", then Gyms 8 and 9 as proposed). THE SKILL: a chord shape that arrives all at once, every
     finger together, instead of one finger at a time. Make the shape, lift it just off the strings, land it. G, C
     and D (CHORD_DIAGRAMS fingerings), the "Stand By Me" chords with Em from ca-66. Step 2 strums each chord twice
     (two bars) so the lift and the landing happen on the same chord before it has to change. Step 1 has charts and
     directions only (its chord tab dropped 2026-12-11). The lead's design.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-86',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Finger Gym 8 — Hover and Land',
    title_es: 'Gimnasio de Dedos 8 — Flotar y aterrizar',
    intro:    'Put every finger of a chord down at the same time, instead of one finger at a time.',
    intro_es: 'Pon todos los dedos de un acorde al mismo tiempo, en vez de un dedo a la vez.',
    steps: [
      {
        label:    'Hover and Land',
        label_es: 'Flotar y aterrizar',
        text:    'Make the chord, lift your fingers just off the strings, then land them together: 3 clean landings each.',
        text_es: 'Haz el acorde, levanta los dedos apenas y aterrízalos juntos: 3 aterrizajes limpios por acorde.',
        chordCharts: ['G', 'C', 'D'],
      },
      {
        label:    'Land on the 1',
        label_es: 'Aterriza en el 1',
        text:    'Strum on the 1, lift on beat 4, land every finger together on the next 1, all eight bars twice.',
        text_es: 'Rasguea en el 1, levanta en el 4 y aterriza todos los dedos juntos en el 1, los ocho compases dos veces.',
        chordCharts: ['G', 'C', 'D'],
        strum: {
          caption:    'One strum a bar · lift on 4, land on 1 · G · C · D · G, two bars each',
          caption_es: 'Un rasgueo por compás · levanta en el 4, aterriza en el 1 · G · C · D · G, dos compases cada uno',
          pattern: 'D.......',   // one strum on the 1; beat 4 is the lift
          chords: {
            G: { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], midi: [43, 47, 50, 55, 59, 67] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
      {
        label:    'Eyes up',
        label_es: 'Mirada arriba',
        text:    'Land G, C and D while looking away from your hand, 3 clean chords out of 3 for each one.',
        text_es: 'Aterriza G, C y D sin mirar la mano, 3 acordes limpios de 3 para cada uno.',
        chordCharts: ['G', 'C', 'D'],
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text:    'Play two clean sets in a row (each event 4 times), the second 10 BPM faster.',
        text_es: 'Toca dos series limpias seguidas (cada evento 4 veces), la segunda 10 BPM más rápida.',
      },
    ],
  },
  /* ca-87 — Finger Gym 9 — Guide Fingers (2026-12-07). The third open-chord gym. THE SKILL: a finger that is in the
     same place in both chords stays down and guides the change. From CHORD_DIAGRAMS: Em to E, fingers 2 and 3 stay
     (A and D strings, fret 2) and finger 1 lands on the G string, fret 1; C to Am, fingers 1 and 2 stay (B string,
     fret 1; D string, fret 2) and only finger 3 moves (A string, fret 3, to G string, fret 2); A to D, finger 1 stays
     on the G string, fret 2. E, A and D are the "Highway to Hell" and "Bad Moon Rising" chords. Steps 1 to 3 have
     charts and directions only (their chord tabs dropped 2026-12-11). The lead's design.
     Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-87',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Finger Gym 9 — Guide Fingers',
    title_es: 'Gimnasio de Dedos 9 — Dedos guía',
    intro:    'When a finger is in the same place in both chords, leave it down and let it guide the change.',
    intro_es: 'Cuando un dedo está en el mismo lugar en los dos acordes, déjalo abajo y que guíe el cambio.',
    steps: [
      {
        label:    'Em to E',
        label_es: 'De Em a E',
        text:    'Switch Em to E and back 8 times, fingers 2 and 3 staying down, only finger 1 moving.',
        text_es: 'Cambia de Em a E y de vuelta 8 veces, los dedos 2 y 3 abajo, solo el dedo 1 se mueve.',
        chordCharts: ['Em', 'E'],
      },
      {
        label:    'C to Am',
        label_es: 'De C a Am',
        text:    'Switch C to Am and back 8 times, fingers 1 and 2 staying down, only finger 3 moving.',
        text_es: 'Cambia de C a Am y de vuelta 8 veces, los dedos 1 y 2 abajo, solo el dedo 3 se mueve.',
        chordCharts: ['C', 'Am'],
      },
      {
        label:    'A to D',
        label_es: 'De A a D',
        text:    'Switch A to D and back 8 times, finger 1 never leaving the G string, fret 2.',
        text_es: 'Cambia de A a D y de vuelta 8 veces, sin que el dedo 1 deje la cuerda Sol, traste 2.',
        chordCharts: ['A', 'D'],
      },
      {
        label:    'The circuit',
        label_es: 'El circuito',
        text:    'Play all eight bars twice, one strum a bar, guide fingers down, then raise the BPM by 10.',
        text_es: 'Toca los ocho compases dos veces, un rasgueo por compás, dedos guía abajo, y sube el BPM 10 puntos.',
        strum: {
          caption:    'One strum a bar · Em · E · C · Am · A · D · A · D',
          caption_es: 'Un rasgueo por compás · Em · E · C · Am · A · D · A · D',
          pattern: 'D.......',   // one strum on the 1; the rest of the bar is the time to change
          chords: {
            Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], midi: [40, 47, 52, 55, 59, 64] },
            E: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], midi: [40, 47, 52, 56, 59, 64] },
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], midi: [45, 52, 57, 60, 64] },
            A: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], midi: [45, 52, 57, 61, 64] },
            D: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], midi: [50, 57, 62, 66] }
          },
          bars: ['Em', 'E', 'C', 'Am', 'A', 'D', 'A', 'D'],
          barsPerRow: 4,
          bpm: 60,
        },
      },
    ],
  },
  /* "I Was Made For Lovin' You" - KISS — Play Along (2026-12-08; Jonathan uploaded the record and his chord chart for
     Unit 4, Open Chords, as a famous song on mostly Em and Am for the start of Semester 2). A practice card on the
     RECORD raised 40 cents to A = 440 (track 'i-was-made-for-lovin-you' in app/snippets.js: its comment has the pitch,
     the beat map and how the chords were read), bars 1-125, the whole song to the fade, and it loops (no Song Journey
     page, so not `wholeSong`). ONE file, like ca-77 and ca-78: the four stops are that file at 0.65 / 0.85 / 0.9 / 1.
     THE CHORDS: Jonathan's chart, placed on the record bar by bar (chroma per beat on the shifted copy). Each 4-bar
     line of the intro and choruses is Em two bars, Am, then one of two endings the record keeps apart: "Am Em D" (Em
     on beat 1, D on beats 2-4; the Em is pushed in on beat 4 of the Am bar, written on the beat) or "Am D" (Am to
     beat 3, D on beat 4). The bridge is written bar by bar: C two bars, D, Em; the record's short D after each Em
     and its pushes are left out. Opens on a Lyrics view of his chart retyped (THE LYRICS VIEW above). Full chords:
     open shapes plus Bm (x24432); power chords: frets 3-9. */
  {
    id:    'ca-88',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-08',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Unit 4 teaches open chords) — see CHORD VERSIONS in the schema doc
      power: {
        'Em': { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
        'Am': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'Bm': { frets: [['D', 9], ['A', 9], ['E', 7]], note: 'B5', midi: [59, 54, 47] },
        'A': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'C': { frets: [['G', 5], ['D', 5], ['A', 3]], note: 'C5', midi: [60, 55, 48] },
      },
    },
    title:    '"I Was Made For Lovin\' You" - KISS — Play Along',
    title_es: '"I Was Made For Lovin\' You" - KISS — Toca con la canción',
    intro:    'Play I Was Made For Lovin\' You with the band: mostly Em, Am and D, with G, Bm, A and C.',
    intro_es: 'Toca I Was Made For Lovin\' You con la banda: sobre todo Em, Am y D, con G, Bm, A y C.',
    intro_power:    'Play I Was Made For Lovin\' You with the band: mostly E5, A5 and D5, with G5, B5, A5 and C5.',
    intro_power_es: 'Toca I Was Made For Lovin\' You con la banda: sobre todo E5, A5 y D5, con G5, B5, A5 y C5.',
    card: {
      track: 'i-was-made-for-lovin-you',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from the intro to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda de la intro al último acorde sin parar, cambiando justo cuando cambia la banda.',
      otherViews: {
        lyrics: {
          sheet: 'private:kiss-i-was-made-for-lovin-you-lyrics-sheet',   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · Em, then four lines of Am and D back to Em', caption_es: 'Intro · Em, luego cuatro líneas de Am y D de vuelta a Em',
          caption_power: 'Intro · E5, then four lines of A5 and D5 back to E5', caption_power_es: 'Intro · E5, luego cuatro líneas de A5 y D5 de vuelta a E5',
          fromBar: 1, bars: 18,
          notes: [
            // Em for 4 bars, written as two notes of 2 bars: the lyric sheet names it twice ("Em  Em"), and the dot moves only at a note's start (review 2026-12-13)
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · Em, G, Bm and Em, then G, Bm and A', caption_es: 'Estrofa 1 · Em, G, Bm y Em, luego G, Bm y A',
          caption_power: 'Verse 1 · E5, G5, B5 and E5, then G5, B5 and A5', caption_power_es: 'Estrofa 1 · E5, G5, B5 y E5, luego G5, B5 y A5',
          fromBar: 19, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 16 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 8 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · Em, Am and D, two lines', caption_es: 'Coro 1 · Em, Am y D, dos líneas',
          caption_power: 'Chorus 1 · E5, A5 and D5, two lines', caption_power_es: 'Coro 1 · E5, A5 y D5, dos líneas',
          fromBar: 35, bars: 8,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as Verse 1', caption_es: 'Estrofa 2 · los mismos acordes de la Estrofa 1',
          fromBar: 43, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 8 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 16 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 8 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 8 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · Em, Am and D, four lines', caption_es: 'Coro 2 · Em, Am y D, cuatro líneas',
          caption_power: 'Chorus 2 · E5, A5 and D5, four lines', caption_power_es: 'Coro 2 · E5, A5 y D5, cuatro líneas',
          fromBar: 59, bars: 16,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge · C, D and Em three times, then C, D, Am and Bm', caption_es: 'Puente · C, D y Em tres veces, luego C, D, Am y Bm',
          caption_power: 'Bridge · C5, D5 and E5 three times, then C5, D5, A5 and B5', caption_power_es: 'Puente · C5, D5 y E5 tres veces, luego C5, D5, A5 y B5',
          fromBar: 75, bars: 17,
          notes: [
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64], beats: 8 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 2 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 8 }
          ]
        },
        {
          label: 'Interlude', label_es: 'Interludio',
          caption: 'Interlude · Em, Am and D, two lines', caption_es: 'Interludio · Em, Am y D, dos líneas',
          caption_power: 'Interlude · E5, A5 and D5, two lines', caption_power_es: 'Interludio · E5, A5 y D5, dos líneas',
          fromBar: 92, bars: 8,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 }
          ]
        },
        {
          label: 'Chorus 3', label_es: 'Coro 3',
          caption: 'Chorus 3 · Em, Am and D, six lines, then Em as the song fades', caption_es: 'Coro 3 · Em, Am y D, seis líneas, luego Em mientras la canción se apaga',
          caption_power: 'Chorus 3 · E5, A5 and D5, six lines, then E5 as the song fades', caption_power_es: 'Coro 3 · E5, A5 y D5, seis líneas, luego E5 mientras la canción se apaga',
          fromBar: 100, bars: 26,
          notes: [
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 7 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 1 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 3 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Ain't No Sunshine" - Bill Withers — Play Along (2026-12-10; Jonathan uploaded the record and his chord chart for
     Unit 4, Open Chords). A practice card on the RECORD (track 'aint-no-sunshine' in app/snippets.js: its comment has
     the pitch, the beat map and how the chords were read), bars 1-38, the whole song from "gone", and it loops (no Song Journey
     page, so not `wholeSong`). ONE file, like ca-88: the four stops are that file at 0.65 / 0.85 / 0.9 / 1. THE CHORDS:
     Jonathan's chart (a Chordario sheet), placed on the record by the bass, note by note (2026-12-10: the first build read chroma and ran a beat late); its sevenths (Am7, Em7, G7, Dm7) are
     played as Am, Em, G and Dm. Each sung line is two bars: "Am Am Am G | Am Am Em G" or "Am | Em", and each verse's
     third line is "Dm | Am Am Em G". The sung pickup before bar 1 ("Ain't no sunshine when she's") plays after the
     count-in on a start from the top (pickupBeats / pickupAt on the track, A SUNG PICKUP in app/cards.js). His chart has two more
     "Anytime she goes away" lines than the record: the record plays three after verse 3, then stops on Am at bar 38 and
     lets it ring. Opens on Full chords by default (the class setting); a Lyrics view of his chart retyped so the dot follows
     (private sheet bill-withers-aint-no-sunshine-lyrics-sheet). Full chords: open shapes; power chords: frets 3-9. */
  {
    id:    'ca-89',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-10',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on the class setting, Full chords by default (Unit 4 teaches open chords) — see CHORD VERSIONS in the schema doc
      power: {
        'Em': { frets: [['G', 9], ['D', 9], ['A', 7]], note: 'E5', midi: [64, 59, 52] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
        'Am': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'Dm': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
      },
    },
    title:    '"Ain\'t No Sunshine" - Bill Withers — Play Along',
    title_es: '"Ain\'t No Sunshine" - Bill Withers — Toca con la canción',
    intro:    'Play Ain\'t No Sunshine with the band: mostly Am, with quick changes to Em and G, and a bar of Dm.',
    intro_es: 'Toca Ain\'t No Sunshine con la banda: sobre todo Am, con cambios rápidos a Em y G, y un compás de Dm.',
    intro_power:    'Play Ain\'t No Sunshine with the band: mostly A5, with quick changes to E5 and G5, and a bar of D5.',
    intro_power_es: 'Toca Ain\'t No Sunshine con la banda: sobre todo A5, con cambios rápidos a E5 y G5, y un compás de D5.',
    card: {
      track: 'aint-no-sunshine',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Play with the band from verse 1 to the last chord without stopping, changing right when the band does.',
      directions_es: 'Toca con la banda de la estrofa 1 al último acorde sin parar, cambiando justo cuando cambia la banda.',
      otherViews: {
        lyrics: {
          sheet: 'private:bill-withers-aint-no-sunshine-lyrics-sheet',   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
      },
      sections: [
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · Am, Em and G, then Dm', caption_es: 'Estrofa 1 · Am, Em y G, luego Dm',
          caption_power: 'Verse 1 · A5, E5 and G5, then D5', caption_power_es: 'Estrofa 1 · A5, E5 y G5, luego D5',
          fromBar: 1, bars: 7,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · the same chords as Verse 1', caption_es: 'Estrofa 2 · los mismos acordes de la Estrofa 1',
          fromBar: 8, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 }
          ]
        },
        {
          label: 'Bridge', label_es: 'Puente',
          caption: 'Bridge · Am for seven bars, then Am, Em and G', caption_es: 'Puente · Am por siete compases, luego Am, Em y G',
          caption_power: 'Bridge · A5 for seven bars, then A5, E5 and G5', caption_power_es: 'Puente · A5 por siete compases, luego A5, E5 y G5',
          fromBar: 16, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 30 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 · the same chords as Verse 1', caption_es: 'Estrofa 3 · los mismos acordes de la Estrofa 1',
          fromBar: 24, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 }
          ]
        },
        {
          label: 'Outro', label_es: 'Final',
          caption: 'Outro · Am, G, Am, Em and G three times, then Am', caption_es: 'Final · Am, G, Am, Em y G tres veces, luego Am',
          caption_power: 'Outro · A5, G5, A5, E5 and G5 three times, then A5', caption_power_es: 'Final · A5, G5, A5, E5 y G5 tres veces, luego A5',
          fromBar: 32, bars: 7,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 3 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 2 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64], beats: 1 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 1 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64], beats: 4 }
          ]
        }
      ],
      checks: [
        { label: 'Verses 1 and 2, slower', label_es: 'Estrofas 1 y 2, más lentas',
          text:    'Play verses 1 and 2 with the band without stopping.',
          text_es: 'Toca las estrofas 1 y 2 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from verse 1 to the last chord without stopping.',
          text_es: 'Toca con la banda desde la estrofa 1 hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* "Just Like Heaven" - The Cure — Play Along (2026-12-12; Jonathan uploaded the record, his chord chart and two
     tabs, for Unit 4, Open Chords: "we're going to do a rhythm part and the lead part", "so the activity can have a
     switch to move between the two", "and an advanced rhythm part as well"). A practice card on the RECORD (track
     'just-like-heaven' in app/snippets.js: its comment has the pitch, the beat map and the song map), bars 1-122, the
     whole single edit, and it loops. ONE file, like ca-89: the four stops are that file at 0.65 / 0.85 / 0.9 / 1.
     THREE PARTS (THE PARTS, app/cards-views.js): the card's own view and its Lyrics view are the RHYTHM part, his
     chord chart (A E Bm D a bar each, F#m G in the choruses), placed on the record by the bass; Full chords are the
     open shapes, power chords frets 0-7. otherViews.advanced is the ADVANCED RHYTHM part (his "rhythm advanced" tab:
     two-note shapes on the low E and A strings, a one-bar rhythm per chord, the tie into each next chord written as a
     rest), otherViews.lead the LEAD part (his official tab, guitar 1: the riff from bar 17, chord shapes in the
     verses; the riff's B is written without the open e it rings over, a 5th the site would name E5), both bar for bar on the record's form (the single leaves out album tab bars 1 and 58-65). The two tab
     parts are the same in Full and Power: caView takes them from this card as written (no renaming). The Lyrics view
     is his chart retyped so the dot follows (private sheet the-cure-just-like-heaven-lyrics-sheet). */
  {
    id:    'ca-90',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc
    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-12',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    chordVersions: {    // no chordStart: opens on Full chords (Unit 4 teaches open chords) — see CHORD VERSIONS in the schema doc
      power: {
        'A': { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] },
        'E': { frets: [['D', 2], ['A', 2], ['E', 0]], note: 'E5', midi: [52, 47, 40] },
        'Bm': { frets: [['G', 4], ['D', 4], ['A', 2]], note: 'B5', midi: [59, 54, 47] },
        'D': { frets: [['G', 7], ['D', 7], ['A', 5]], note: 'D5', midi: [62, 57, 50] },
        'F#m': { frets: [['D', 4], ['A', 4], ['E', 2]], note: 'F#5', midi: [54, 49, 42] },
        'G': { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] },
      },
    },
    title:    '"Just Like Heaven" - The Cure — Play Along',
    title_es: '"Just Like Heaven" - The Cure — Toca con la canción',
    intro:    'Play Just Like Heaven with the band: A, E, Bm and D, with F#m and G in the chorus.',
    intro_es: 'Toca Just Like Heaven con la banda: A, E, Bm y D, con F#m y G en el coro.',
    intro_power:    'Play Just Like Heaven with the band: A5, E5, B5 and D5, with F#5 and G5 in the chorus.',
    intro_power_es: 'Toca Just Like Heaven con la banda: A5, E5, B5 y D5, con F#5 y G5 en el coro.',
    card: {
      track: 'just-like-heaven',
      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'The song in order',
      caption_es: 'La canción en orden',
      directions:    'Strum each chord with the band from the intro to the last chord, changing right when the band does.',
      directions_es: 'Rasguea cada acorde con la banda de la intro al último acorde, cambiando justo cuando cambia la banda.',
      otherViews: {
        lyrics: {
          sheet: 'private:the-cure-just-like-heaven-lyrics-sheet',   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)
          sheetRead: 'loose',
          caption:    'Lyrics and chords',
          caption_es: 'Letra y acordes',
          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',
        },
        advanced: {   // THE PARTS (app/cards-views.js): his "rhythm advanced" tab, two notes at a time
          caption:    'Advanced rhythm · two-note shapes on the low strings',
          caption_es: 'Ritmo avanzado · figuras de dos notas en las cuerdas graves',
          directions:    'Play the two-note shapes with the band in the rhythm the tab shows, changing when the band does.',
          directions_es: 'Toca las figuras de dos notas con la banda con el ritmo de la tablatura, cambiando cuando cambia la banda.',
          sections: [
            {
              label: 'Intro', label_es: 'Intro',
              caption: 'Intro · rest for four bars, then the two-note shapes', caption_es: 'Intro · descansa cuatro compases, luego las figuras de dos notas',
              fromBar: 1, bars: 31,
              rows: [1, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6],
              notes: [
                { rest: true, beats: 16 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 }
              ]
            },
            {
              label: 'Verse 1', label_es: 'Estrofa 1',
              caption: 'Verse 1 · the same four bars', caption_es: 'Estrofa 1 · los mismos cuatro compases',
              fromBar: 32, bars: 17,
              rows: [5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5],
              notes: [
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 }
              ]
            },
            {
              label: 'Interlude', label_es: 'Interludio',
              caption: 'Interlude · the same four bars', caption_es: 'Interludio · los mismos cuatro compases',
              fromBar: 49, bars: 8,
              rows: [6, 7, 6, 5, 6, 7, 6, 5],
              notes: [
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 }
              ]
            },
            {
              label: 'Verse 2', label_es: 'Estrofa 2',
              caption: 'Verse 2 · the same four bars', caption_es: 'Estrofa 2 · los mismos cuatro compases',
              fromBar: 57, bars: 16,
              rows: [6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5],
              notes: [
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 }
              ]
            },
            {
              label: 'Chorus 1', label_es: 'Coro 1',
              caption: 'Chorus 1 · F#m and G shapes, then D', caption_es: 'Coro 1 · figuras de F#m y G, luego D',
              fromBar: 73, bars: 10,
              rows: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
              notes: [
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 0.5 },
                { frets: [['A', 5], ['D', 7]], note: 'D5', midi: [50, 57], beats: 1 }
              ]
            },
            {
              label: 'Piano Solo', label_es: 'Solo de piano',
              caption: 'Piano Solo · the same four bars', caption_es: 'Solo de piano · los mismos cuatro compases',
              fromBar: 83, bars: 16,
              rows: [6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5],
              notes: [
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 }
              ]
            },
            {
              label: 'Verse 3', label_es: 'Estrofa 3',
              caption: 'Verse 3 · the same four bars', caption_es: 'Estrofa 3 · los mismos cuatro compases',
              fromBar: 99, bars: 16,
              rows: [6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5],
              notes: [
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 1 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 5], ['A', 4]], note: 'A', midi: [45, 49], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 1 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.5 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 4], ['A', 2]], note: 'E', midi: [44, 47], beats: 0.25 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 1 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 7], ['A', 5]], note: 'Bm', midi: [47, 50], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 0.5 },
                { frets: [['E', 10], ['A', 9]], note: 'D', midi: [50, 54], beats: 1 }
              ]
            },
            {
              label: 'Chorus 2', label_es: 'Coro 2',
              caption: 'Chorus 2 · F#m and G shapes, then a D chord to the end', caption_es: 'Coro 2 · figuras de F#m y G, luego un acorde de D hasta el final',
              fromBar: 115, bars: 8,
              rows: [6, 6, 6, 6, 6, 6, 1, 1],
              notes: [
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 1 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 2], ['A', 4]], note: 'F#5', midi: [42, 49], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 1 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['E', 3], ['A', 5]], note: 'G5', midi: [43, 50], beats: 0.5 },
                { frets: [['A', 5], ['D', 7], ['G', 7], ['B', 7], ['e', 5]], note: 'D', midi: [50, 57, 62, 66, 69], beats: 4 },
                { rest: true, beats: 4 }
              ]
            }
          ],
        },
        lead: {   // THE PARTS (app/cards-views.js): his official tab, guitar 1
          caption:    'Lead · the guitar riff and chord shapes',
          caption_es: 'Punteo · el riff de guitarra y figuras de acordes',
          directions:    'Play the riff and the chord shapes with the band, note by note as the tab shows.',
          directions_es: 'Toca el riff y las figuras de acordes con la banda, nota por nota como muestra la tablatura.',
          sections: [
            {
              label: 'Intro', label_es: 'Intro',
              caption: 'Intro · rest for 16 bars, then the riff', caption_es: 'Intro · descansa 16 compases, luego el riff',
              fromBar: 1, bars: 31,
              rows: [1, 7, 7, 6, 7, 7, 7, 6, 7, 8, 8, 8, 8, 7, 7, 6],
              notes: [
                { rest: true, beats: 64 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 17], ['e', 0]], note: 'E', midi: [76, 64], beats: 0.5 },
                { frets: [['B', 17], ['e', 0]], note: 'E', midi: [76, 64], beats: 0.5 },
                { frets: [['B', 17], ['e', 0]], note: 'E', midi: [76, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 15], ['e', 0]], note: 'D', midi: [74, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 }
              ]
            },
            {
              label: 'Verse 1', label_es: 'Estrofa 1',
              caption: 'Verse 1 · chord shapes on the middle strings', caption_es: 'Estrofa 1 · figuras de acordes en las cuerdas del medio',
              fromBar: 32, bars: 17,
              rows: [6, 2, 6, 6, 5, 6, 4, 6, 5, 6, 4, 6, 8, 2, 4, 6, 7],
              notes: [
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 1 },
                { frets: [['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { frets: [['D', 7], ['G', 6], ['B', 5]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 }
              ]
            },
            {
              label: 'Interlude', label_es: 'Interludio',
              caption: 'Interlude · the riff twice', caption_es: 'Interludio · el riff dos veces',
              fromBar: 49, bars: 8,
              rows: [7, 7, 6, 7, 7, 7, 6, 7],
              notes: [
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 }
              ]
            },
            {
              label: 'Verse 2', label_es: 'Estrofa 2',
              caption: 'Verse 2 · chord shapes, with a D picked one string at a time', caption_es: 'Estrofa 2 · figuras de acordes, con un D tocado cuerda por cuerda',
              fromBar: 57, bars: 16,
              rows: [2, 4, 6, 8, 2, 4, 6, 8, 2, 4, 6, 8, 2, 4, 6, 8],
              notes: [
                { frets: [['D', 2], ['G', 2]], note: 'A', midi: [52, 57], beats: 3.5 },
                { frets: [['D', 2], ['G', 1]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['D', 2], ['G', 1]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['D', 2], ['G', 1]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['D', 2], ['G', 1]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['D', 7], ['G', 6], ['B', 5]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['D', 7], ['G', 6], ['B', 5]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { frets: [['D', 7], ['G', 6], ['B', 5]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'G', fret: 7, note: 'D', midi: 62, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 },
                { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 0.5 },
                { string: 'D', fret: 7, note: 'A', midi: 57, beats: 0.5 }
              ]
            },
            {
              label: 'Chorus 1', label_es: 'Coro 1',
              caption: 'Chorus 1 · F#m and G, then D', caption_es: 'Coro 1 · F#m y G, luego D',
              fromBar: 73, bars: 10,
              rows: [4, 5, 6, 5, 6, 5, 5, 7, 8, 7],
              notes: [
                { frets: [['D', 7], ['G', 6], ['B', 7]], note: 'F#m', midi: [57, 61, 66], beats: 2.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 1 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 9], ['D', 7]], note: 'F#m', midi: [54, 57], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 0.5 },
                { frets: [['A', 10], ['D', 9]], note: 'G', midi: [55, 59], beats: 1 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 1 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 1 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 1 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 1 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 12]], note: 'D5', midi: [50, 57, 62], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14]], note: 'D', midi: [50, 57, 64], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14], ['G', 14]], note: 'D', midi: [50, 57, 64, 69], beats: 0.5 },
                { frets: [['E', 10], ['A', 12], ['D', 14], ['G', 14], ['B', 14]], note: 'D', midi: [50, 57, 64, 69, 73], beats: 1 }
              ]
            },
            {
              label: 'Piano Solo', label_es: 'Solo de piano',
              caption: 'Piano Solo · chord shapes, then the riff', caption_es: 'Solo de piano · figuras de acordes, luego el riff',
              fromBar: 83, bars: 16,
              rows: [5, 6, 6, 6, 5, 6, 6, 6, 3, 6, 6, 6, 7, 7, 6, 7],
              notes: [
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 0.5 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 0.5 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 0.5 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 1 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 0.5 },
                { frets: [['A', 7], ['D', 7], ['G', 6]], note: 'A', midi: [52, 57, 61], beats: 1 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 0.5 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 0.5 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 1 },
                { frets: [['D', 11], ['G', 9], ['B', 10], ['e', 9]], note: 'A', midi: [61, 64, 69, 73], beats: 3 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6], ['G', 4]], note: 'E', midi: [52, 56, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 }
              ]
            },
            {
              label: 'Verse 3', label_es: 'Estrofa 3',
              caption: 'Verse 3 · chord shapes, then the riff', caption_es: 'Estrofa 3 · figuras de acordes, luego el riff',
              fromBar: 99, bars: 16,
              rows: [2, 6, 6, 5, 6, 4, 6, 7, 2, 6, 6, 7, 7, 7, 6, 7],
              notes: [
                { frets: [['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 1 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 7]], note: 'A', midi: [52, 57], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { rest: true, beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['D', 7], ['G', 6], ['B', 5]], note: 'A', midi: [57, 61, 64], beats: 3.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 0.5 },
                { frets: [['E', 4], ['A', 2], ['D', 2]], note: 'E', midi: [44, 47, 52], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { frets: [['A', 7], ['D', 6]], note: 'E', midi: [52, 56], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 4]], note: 'Bm', midi: [50, 54, 59], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 1 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['A', 5], ['D', 4], ['G', 6]], note: 'D', midi: [50, 54, 61], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { frets: [['B', 14], ['e', 0]], note: 'C#', midi: [73, 64], beats: 0.5 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 1 },
                { string: 'B', fret: 12, note: 'B', midi: 71, beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 10], ['e', 0]], note: 'A', midi: [69, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 9], ['e', 0]], note: 'G#', midi: [68, 64], beats: 0.5 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 1 },
                { frets: [['B', 7], ['e', 0]], note: 'F#', midi: [66, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 5], ['e', 0]], note: 'E', midi: [64, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 0.5 },
                { frets: [['B', 2], ['e', 0]], note: 'C#', midi: [61, 64], beats: 0.5 },
                { frets: [['B', 3], ['e', 0]], note: 'D', midi: [62, 64], beats: 1 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { rest: true, beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 4], ['B', 0], ['e', 0]], note: 'B', midi: [59, 59, 64], beats: 0.5 },
                { frets: [['G', 2], ['B', 0], ['e', 0]], note: 'A', midi: [57, 59, 64], beats: 1 },
                { string: 'G', fret: 2, note: 'A', midi: 57, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 },
                { string: 'G', fret: 4, note: 'B', midi: 59, beats: 0.5 }
              ]
            },
            {
              label: 'Chorus 2', label_es: 'Coro 2',
              caption: 'Chorus 2 · F#m and G, then a D chord to the end', caption_es: 'Coro 2 · F#m y G, luego un acorde de D hasta el final',
              fromBar: 115, bars: 8,
              rows: [3, 1, 3, 1, 3, 2, 1, 1],
              notes: [
                { frets: [['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [54, 57, 61, 66], beats: 3 },
                { rest: true, beats: 0.5 },
                { frets: [['D', 5], ['G', 4], ['B', 3], ['e', 3]], note: 'G', midi: [55, 59, 62, 67], beats: 0.5 },
                { rest: true, beats: 4 },
                { frets: [['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [54, 57, 61, 66], beats: 3 },
                { rest: true, beats: 0.5 },
                { frets: [['D', 5], ['G', 4], ['B', 3], ['e', 3]], note: 'G', midi: [55, 59, 62, 67], beats: 0.5 },
                { rest: true, beats: 4 },
                { frets: [['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [54, 57, 61, 66], beats: 3 },
                { rest: true, beats: 0.5 },
                { frets: [['D', 5], ['G', 4], ['B', 3], ['e', 3]], note: 'G', midi: [55, 59, 62, 67], beats: 0.5 },
                { rest: true, beats: 2 },
                { rest: true, beats: 2 },
                { frets: [['D', 12], ['G', 11], ['B', 10], ['e', 10]], note: 'D', midi: [62, 66, 69, 74], beats: 4 },
                { rest: true, beats: 4 }
              ]
            }
          ],
        },
      },
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · A, E, Bm and D, eight times (the last time without D)', caption_es: 'Intro · A, E, Bm y D, ocho veces (la última sin D)',
          caption_power: 'Intro · A5, E5, B5 and D5, eight times (the last time without D5)', caption_power_es: 'Intro · A5, E5, B5 y D5, ocho veces (la última sin D5)',
          fromBar: 1, bars: 31,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Verse 1', label_es: 'Estrofa 1',
          caption: 'Verse 1 · D, then A, E, Bm and D four times', caption_es: 'Estrofa 1 · D, luego A, E, Bm y D cuatro veces',
          caption_power: 'Verse 1 · D5, then A5, E5, B5 and D5 four times', caption_power_es: 'Estrofa 1 · D5, luego A5, E5, B5 y D5 cuatro veces',
          fromBar: 32, bars: 17,
          notes: [
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Interlude', label_es: 'Interludio',
          caption: 'Interlude · A, E, Bm and D twice', caption_es: 'Interludio · A, E, Bm y D dos veces',
          caption_power: 'Interlude · A5, E5, B5 and D5 twice', caption_power_es: 'Interludio · A5, E5, B5 y D5 dos veces',
          fromBar: 49, bars: 8,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Verse 2', label_es: 'Estrofa 2',
          caption: 'Verse 2 · A, E, Bm and D four times', caption_es: 'Estrofa 2 · A, E, Bm y D cuatro veces',
          caption_power: 'Verse 2 · A5, E5, B5 and D5 four times', caption_power_es: 'Estrofa 2 · A5, E5, B5 y D5 cuatro veces',
          fromBar: 57, bars: 16,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Chorus 1', label_es: 'Coro 1',
          caption: 'Chorus 1 · F#m and G three times, then D for four bars', caption_es: 'Coro 1 · F#m y G tres veces, luego D por cuatro compases',
          caption_power: 'Chorus 1 · F#5 and G5 three times, then D5 for four bars', caption_power_es: 'Coro 1 · F#5 y G5 tres veces, luego D5 por cuatro compases',
          fromBar: 73, bars: 10,
          notes: [
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 16 }
          ]
        },
        {
          label: 'Piano Solo', label_es: 'Solo de piano',
          caption: 'Piano Solo · A, E, Bm and D four times', caption_es: 'Solo de piano · A, E, Bm y D cuatro veces',
          caption_power: 'Piano Solo · A5, E5, B5 and D5 four times', caption_power_es: 'Solo de piano · A5, E5, B5 y D5 cuatro veces',
          fromBar: 83, bars: 16,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Verse 3', label_es: 'Estrofa 3',
          caption: 'Verse 3 · A, E, Bm and D four times', caption_es: 'Estrofa 3 · A, E, Bm y D cuatro veces',
          caption_power: 'Verse 3 · A5, E5, B5 and D5 four times', caption_power_es: 'Estrofa 3 · A5, E5, B5 y D5 cuatro veces',
          fromBar: 99, bars: 16,
          notes: [
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 },
            { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64], beats: 4 },
            { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64], beats: 4 },
            { frets: [['A', 2], ['D', 4], ['G', 4], ['B', 3], ['e', 2]], note: 'Bm', midi: [47, 54, 59, 62, 66], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 4 }
          ]
        },
        {
          label: 'Chorus 2', label_es: 'Coro 2',
          caption: 'Chorus 2 · F#m and G three times, then D to the end', caption_es: 'Coro 2 · F#m y G tres veces, luego D hasta el final',
          caption_power: 'Chorus 2 · F#5 and G5 three times, then D5 to the end', caption_power_es: 'Coro 2 · F#5 y G5 tres veces, luego D5 hasta el final',
          fromBar: 115, bars: 8,
          notes: [
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['E', 2], ['A', 4], ['D', 4], ['G', 2], ['B', 2], ['e', 2]], note: 'F#m', midi: [42, 49, 54, 57, 61, 66], beats: 4 },
            { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67], beats: 4 },
            { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66], beats: 8 }
          ]
        }
      ],
      checks: [
        { label: 'Intro and verse 1, slower', label_es: 'Intro y estrofa 1, más lentas',
          text:    'Play the intro and verse 1 with the band without stopping.',
          text_es: 'Toca la intro y la estrofa 1 con la banda, sin detenerte.' },
        { label: 'The whole song, slower', label_es: 'La canción completa, más lenta',
          text:    'Play with the band from the intro to the last chord without stopping.',
          text_es: 'Toca con la banda desde la intro hasta el último acorde, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole song with the band.',
          text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
  /* ca-91 — Open Chords — The Easy F (2026-12-12). Jonathan, 2026-12-12: "move F back because we'll teach the easy F
     shape (3 fingers) right after C", then "make a card for F". The Semester 2 calendar's F day (Day 7, the day after
     C) has one-minute changes C to F and an F check-off; until this card, that day pointed at the small F on the
     Let It Be card (ca-62). THE SHAPE is CHORD_DIAGRAMS 'F' (guitar-diagrams.js), the small F xx3211: finger 3 on the
     D string, fret 3; finger 2 on the G string, fret 2; finger 1 flat across the B and high e strings, fret 1. THE
     CHANGE: against CHORD_DIAGRAMS 'C' (x32010), finger 1 stays on the B string at fret 1 and lies flat over the high
     e, and fingers 2 and 3 each move one string toward the floor (proved by a script over CHORD_DIAGRAMS, 3 of 3
     fingers). THE LADDER is the chord-change ladder of ca-63 + ca-64: the shape picked string by string (chart and
     directions, no tab, 2026-12-11 layout); the change with no tempo; one-minute changes counted (the calendar's
     drill); then C and F in time, four downs a bar, raising the BPM by 10 three times (ca-64's no-ceiling rung).
     ca-90 is left for the "Just Like Heaven" card being built the same day. No `journey`, no video. Unplaced: BUILT
     until Jonathan puts it on the console board. */
  {
    id:    'ca-91',
    forUnit: 4,   // built for Unit 4, Open Chords (FOR UNIT above): the console's Built column groups it
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Open Chords — The Easy F',
    title_es: 'Acordes abiertos — El F fácil',
    intro:    'You can fret C; now learn the easy F, three fingers on four strings, and change between the two.',
    intro_es: 'Ya trasteas C; ahora aprende el F fácil, tres dedos en cuatro cuerdas, y cambia entre los dos.',
    steps: [
      {
        label:    'Practice — The F chord',
        label_es: 'Practica — El acorde F',
        text:    'Pick the F chord one string at a time, D string to high e, all ringing, three times in a row.',
        text_es: 'Toca el acorde F cuerda por cuerda, de la cuerda Re a la mi aguda, sin zumbido, tres veces seguidas.',
        chordCharts: ['F'],
        chartNote:    'Finger 1 lies flat across the B and high e strings, both at fret 1.',
        chartNote_es: 'El dedo 1 va plano sobre las cuerdas Si y mi aguda, las dos en el traste 1.',
      },
      {
        label:    'Practice — C to F, no tempo',
        label_es: 'Practica — De C a F, sin tempo',
        text:    'Switch from C to F and back 5 times in a row, each chord ringing clean after each change.',
        text_es: 'Cambia de C a F y de vuelta 5 veces seguidas, cada acorde limpio tras cada cambio.',
        chordCharts: ['C', 'F'],
        chartNote:    'Finger 1 stays on the B string and lies flat over the high e; fingers 2 and 3 each move one string toward the floor.',
        chartNote_es: 'El dedo 1 se queda en la cuerda Si y se pone plano sobre la mi aguda; los dedos 2 y 3 bajan una cuerda hacia el piso.',
      },
      {
        label:    'Practice — One-minute changes',
        label_es: 'Practica — Cambios en un minuto',
        text:    'Count your clean chords in one minute of C, F, C, F, one strum each, then go again and beat it.',
        text_es: 'Cuenta tus acordes limpios en un minuto de C, F, C, F, un rasgueo cada uno, y repite para superarlo.',
        chordCharts: ['C', 'F'],
      },
      {
        label:    'Practice — C and F in time',
        label_es: 'Practica — C y F a tiempo',
        text:    'Play all eight bars without stopping, four downs a bar, and raise the BPM by 10 three times.',
        text_es: 'Toca los ocho compases sin detenerte, un rasgueo abajo por tiempo, y sube el BPM 10 puntos tres veces.',
        chordCharts: ['C', 'F'],
        strum: {
          caption:    'Four downs a bar · C · F · two bars each',
          caption_es: 'Un rasgueo abajo en cada tiempo · C · F · dos compases cada uno',
          pattern: 'D.D.D.D.',
          chords: {
            C: { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], midi: [48, 52, 55, 60, 64] },
            F: { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], midi: [53, 57, 60, 65] }
          },
          bars: ['C', 'C', 'F', 'F', 'C', 'C', 'F', 'F'],
          barsPerRow: 4,
          bpm: 60,         // the start of the climb: 70, 80, 90 are the three raises
        },
      },
    ],
  },
  /* ca-92 — Tuning Simulator (2026-12-12, Jonathan: "a class activity for using the simulator. i might get new
     students"). Practice the tuner and the peg in the Tuning Simulator (tuning-sim.html, its headstock drawn the way the
     player sees it: Tighten turns the circled peg counterclockwise), then tune a real guitar the same way. Unit 1 work;
     no forUnit (that is the Unit 4 batch's). Unplaced: BUILT until Jonathan puts it on the console board. */
  {
    id:    'ca-92',
    view:  'focus',   // one step at a time — see VIEW in the schema doc
    title:    'Tuning Simulator',
    title_es: 'Simulador de afinación',
    intro:    'Practice the tuner and the peg on the screen, then tune your own guitar the same way.',
    intro_es: 'Practica el afinador y la clavija en la pantalla, y luego afina tu guitarra de la misma forma.',
    steps: [
      {
        label:    'Read the tuner',
        label_es: 'Lee el afinador',
        text:    'Tune three strings in a row with no mistakes in the <a href="tuning-sim.html">Tuning Simulator</a>.',
        text_es: 'Afina tres cuerdas seguidas sin fallar en el <a href="tuning-sim.html">Simulador de afinación</a>.',
      },
      {
        label:    'Use the circle',
        label_es: 'Usa el círculo',
        text:    'Keep going to Level 3, using the circle of notes to choose Too low or Too high.',
        text_es: 'Sigue hasta el Nivel 3, usando el círculo de notas para elegir «Muy baja» o «Muy alta».',
      },
      {
        label:    'Your low E string',
        label_es: 'Tu cuerda Mi grave',
        text:    'Loosen low E half a turn (clockwise, looking at the end of the peg), then tighten it until E is green.',
        text_es: 'Afloja Mi grave media vuelta (en sentido horario, mirando la punta) y apriétalo hasta ver E en verde.',
      },
      {
        label:    'All six strings',
        label_es: 'Las seis cuerdas',
        text:    'Tune all six strings to green, low E to high e, checking the letter before the needle.',
        text_es: 'Afina las seis cuerdas en verde, de Mi grave a mi aguda, revisando la letra antes que la aguja.',
      },
    ],
  },
  {
    id:    'ca-93',
    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc
    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc
    songLang: 'en',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)
    added: '2026-12-14',    // the Songs page's "Date added" — see LIBRARY in the schema doc
    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc
    title:    '"Maggot Brain" - Funkadelic — Play Along',
    title_es: '"Maggot Brain" - Funkadelic — Toca con la canción',
    intro:    'Play Maggot Brain with the record: the arpeggio over Em, D, Bm and C.',
    intro_es: 'Toca Maggot Brain con la grabación: el arpegio sobre Em, D, Bm y C.',
    card: {
      track: 'maggot-brain',
      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)
      caption:    'Rhythm · the arpeggio, one note a beat',
      caption_es: 'Ritmo · el arpegio, una nota por tiempo',
      directions:    'Pick the arpeggio one note a beat with the record, keeping the chord shape down for two bars.',
      directions_es: 'Puntea el arpegio una nota por tiempo con la grabación, dejando la figura del acorde dos compases.',
      sections: [
        {
          label: 'Intro', label_es: 'Intro',
          caption: 'Intro · the arpeggio twice through Em, D, Bm and C', caption_es: 'Intro · el arpegio dos veces por Em, D, Bm y C',
          fromBar: 1, bars: 16,
          rows: [12, 12, 12, 12, 12, 12, 12, 12],   // a row per two bars: one chord
          holdRows: true,   // each row is one chord shape held down for its two bars
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 }
          ]
        },
        {
          label: 'Solo 1, part 1', label_es: 'Solo 1, parte 1',
          caption: 'Solo 1, part 1 · the same arpeggio, twice', caption_es: 'Solo 1, parte 1 · el mismo arpegio, dos veces',
          fromBar: 17, bars: 16,
          rows: [12, 12, 12, 12, 12, 12, 12, 12],   // a row per two bars: one chord
          holdRows: true,   // each row is one chord shape held down for its two bars
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 }
          ]
        },
        {
          label: 'Solo 1, part 2', label_es: 'Solo 1, parte 2',
          caption: 'Solo 1, part 2 · the same arpeggio, twice', caption_es: 'Solo 1, parte 2 · el mismo arpegio, dos veces',
          fromBar: 33, bars: 16,
          rows: [12, 12, 12, 12, 12, 12, 12, 12],   // a row per two bars: one chord
          holdRows: true,   // each row is one chord shape held down for its two bars
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 }
          ]
        },
        {
          label: 'Solo 2, part 1', label_es: 'Solo 2, parte 1',
          caption: 'Solo 2, part 1 · the same arpeggio, twice', caption_es: 'Solo 2, parte 1 · el mismo arpegio, dos veces',
          fromBar: 49, bars: 16,
          rows: [12, 12, 12, 12, 12, 12, 12, 12],   // a row per two bars: one chord
          holdRows: true,   // each row is one chord shape held down for its two bars
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 }
          ]
        },
        {
          label: 'Solo 2, part 2', label_es: 'Solo 2, parte 2',
          caption: 'Solo 2, part 2 · the same arpeggio, three times', caption_es: 'Solo 2, parte 2 · el mismo arpegio, tres veces',
          fromBar: 65, bars: 24,
          rows: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12],   // a row per two bars: one chord
          holdRows: true,   // each row is one chord shape held down for its two bars
          notes: [
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 7, note: 'E', midi: 52, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 2 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 4 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'A', fret: 5, note: 'D', midi: 50, beats: 1, finger: 1 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 3 },
            { string: 'D', fret: 7, note: 'A', midi: 57, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 7, note: 'B', midi: 47, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'B', fret: 7, note: 'F#', midi: 66, beats: 1, finger: 1 },
            { string: 'G', fret: 7, note: 'D', midi: 62, beats: 1, finger: 1 },
            { string: 'D', fret: 9, note: 'B', midi: 59, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'E', fret: 8, note: 'C', midi: 48, beats: 1, finger: 1 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'B', fret: 8, note: 'G', midi: 67, beats: 1, finger: 1 },
            { string: 'G', fret: 9, note: 'E', midi: 64, beats: 1, finger: 2 },
            { string: 'D', fret: 10, note: 'C', midi: 60, beats: 1, finger: 3 }
          ]
        }
      ],
      checks: [
        { label: 'The intro, slower', label_es: 'La intro, más lenta',
          text:    'Play the intro with the record without stopping.',
          text_es: 'Toca la intro con la grabación, sin detenerte.' },
        { label: 'Solo 1, slower', label_es: 'Solo 1, más lento',
          text:    'Play from the intro to the end of Solo 1 with the record without stopping.',
          text_es: 'Toca desde la intro hasta el final del Solo 1 con la grabación, sin detenerte.' },
        { levelUp: true,
          text:    'Slide the speed to Normal and play the whole card with the record.',
          text_es: 'Desliza la velocidad a «Normal» y toca toda la tarjeta con la grabación.' }
      ]
    },
    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).
    steps: [],
  },
];

/* ca-54 (the speed ladder) plays ca-33's Verse 1 and Chorus 1: the same section objects, not copies, so it cannot drift
   from the play-along. Found by label; a missing one leaves the card with no sections, which checks.mjs 1bf2 reports. */
(function(){
  const list = window.CLASS_ACTIVITIES;
  const from = list.find(a => a.id === 'ca-33'), to = list.find(a => a.id === 'ca-54');
  if(from && to) to.card.sections = ['Verse 1', 'Chorus 1'].map(l => from.card.sections.find(sec => sec.label === l)).filter(Boolean);
})();

/* CARD VIEWS (Jonathan, 2026-11-17: "chords/tab switch"; see otherViews in the
   CARD note above and app/cards-views.js). One card shows the song as chords,
   as tab or as the lyric sheet, with a switch. The data is the song's OTHER
   cards' own, by reference (the same arrays, not copies): nothing is written
   here that is not already a card, and those cards stay where they are.
   - Tab, on every card here: the card's OWN power chords written as tab, the
     three-note shapes it plays, note by note at their own beats (renderTabSystem
     draws a chord note as its frets). The view takes no sections: it is the
     card's own, so it cannot drift from the chords (Jonathan, 2026-11-18, W23
     question 3; until then Tab was the roots card's tab, one pluck per bar:
     ca-28, ca-24, ca-27).
   - ca-33 (Sweet Child O' Mine in power chords; its own view is Chords):
     Tab, and Lyrics = his Sweet Child sheet (the view keeps the card's own
     sections, so the chord count 1er holds).
   - ca-30 ("the cure" in power chords; Chords): Tab, and Lyrics = his
     "the cure" sheet, on the card's own sections.
   - ca-32 ("Luna" in power chords; Chords): Tab.
   - ca-29 (All Along the Watchtower in power chords; Chords), on Jimi
     Hendrix's recording: Tab, and Lyrics = his Watchtower sheet, on the card's own
     sections. It also has the Jimi / Neil Young recording switch, so
     each recording has its own views (Jonathan, 2026-11-18, W23 question 1;
     RECORDINGS in app/cards-views.js): Neil's are set where his card is
     built, below (Tab, his own power chords; no lyric sheet follows his
     form). ca-26 and ca-40 have no views.
   Every view lines up section for section (label, fromBar, bars, reps; 1er). */
(function(){
  const list = window.CLASS_ACTIVITIES;
  const find = id => list.find(a => a.id === id);
  // The named fields of another card, the same values (its texts are checked where that card is written).
  const take = (c, fields) => { const o = {}; fields.forEach(f => { if(c[f] !== undefined) o[f] = c[f]; }); return o; };
  /* The Lyrics views: Jonathan's own power-chord sheets. Each was a card of its own until 2026-12-13 (ca-38
     Watchtower, ca-44 "the cure", ca-45 Sweet Child, "Lyrics and Chords"), playing these same cards' sections; Jonathan
     retired them that day ("let's eliminate redundancies"): the view here is the same sheet, the same dot, the same
     song. RETIRED IDS (top of this file) has where their links go.
     - Watchtower: sheets/all-along-the-watchtower.pdf, saved from his Word doc (2026-10-19); its 224 chord names are
       ca-29's 224 chord changes, in reading order (checks.mjs 1er; 1ev reads the pdf). No Neil Young version: the pdf
       follows Jimi's form.
     - "the cure": sheets/the-cure.pdf, from his "the cure (power chords)" Word doc (2026-11-03). The web copy leaves off
       the doc's "CHORDS" legend line, which is not a chord change; his 94 chord names are ca-30's 94 changes as written.
       One column over three pages (sheetColumns 1).
     - Sweet Child: sheets/sweet-child-o-mine.pdf, from his "Sweet Child O' Mine (power chords)" Word doc. His chords came
       from his open-chord draft and did not follow the record; his call (2026-11-03) was to fix the web copy's chord
       NAMES to ca-33, lyrics untouched. His D5s at the start of each intro line, verse half and riff lap stay, though
       that D5 is still ringing ("the D5 is missing from the beginning of each verse"): sheetNamedAgain tells the dot to
       step onto them. 152 names = ca-33's 143 changes + those 9 D5s. Two columns over two pages. */
  const READ_SHEET = { directions: 'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',
    directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.' };   // how to read the sheet (Jonathan, 2026-11-30)
  const LYRICS = {
    'ca-29': { caption: 'Lyrics and chords · bar 1: G on 3 · bar 2: G on the + after 3',
      caption_es: 'Letra y acordes · compás 1: G en el 3 · compás 2: G en el + después del 3',
      sheet: 'sheets/all-along-the-watchtower.pdf', sheetChords: 224, ...READ_SHEET },
    'ca-30': { caption: 'Lyrics and chords · 4 big beats per chord, 2 for C5 and G5 in the refrains and bridge',
      caption_es: 'Letra y acordes · 4 tiempos lentos por acorde, 2 para C5 y G5 en los estribillos y el puente',
      sheet: 'sheets/the-cure.pdf', sheetChords: 94, sheetColumns: 1, ...READ_SHEET },
    'ca-33': { caption: 'Lyrics and chords · each verse chord lasts 2 bars',
      caption_es: 'Letra y acordes · cada acorde de la estrofa dura 2 compases',
      sheet: 'sheets/sweet-child-o-mine.pdf', sheetChords: 152, sheetNamedAgain: ['Intro', 'Verse 1', 'Riff 1', 'Verse 2', 'Riff 2'], ...READ_SHEET }
  };
  ['ca-33', 'ca-30', 'ca-32', 'ca-29'].forEach(h => {
    const host = find(h);
    if(!host) return;
    // Tab: the card's own sections (none given here) drawn note by note, its own caption: its power chords as tab.
    host.card.otherViews = { tab: take(host.card, ['caption', 'caption_es']) };
    if(LYRICS[h]) host.card.otherViews.lyrics = { ...LYRICS[h] };
  });
})();

/* ca-54 ("Sweet Child" — Speed Up and Memorize It): the lyric sheet ONLY (Jonathan, 2026-12-01: "Remove chords and tab
   views and only keep lyrics sheet"; it had Chords and Tab as otherViews since 2026-11-24, which showed every chord name
   the card fades). No view switch. */

/* All Along the Watchtower — the Neil Young version of ca-26, ca-29 and ca-40
   (Jonathan, 2026-10-30: "a toggle switch to switch between the Neil Young
   track and the Jimi Hendrix track. Make Jimi the default. The timing will
   change based on the selection"). Each card carries recordingVersions.neil
   (see RECORDING VERSIONS beside caView in app.js); this fills in its `card`
   fields, which replace the Jimi card's sections and caption when the
   student picks Neil. The Lyrics view (the sheet) has no Neil version: its PDF
   has 224 chord names for Jimi's form, and this recording's form is
   different.

   THE RECORDING, measured on the 115 BPM file (track
   'all-along-the-watchtower-neil' in app.js has how): one two-bar loop, 86
   laps in the file, with the chords changing at beats 1, 3, 4.5 and 7.5 of the eight —
   A for 2 beats, G for 1.5, F for 3, G for 1.5 (per-eighth bass counts over
   every lap: A on slots 1-4 in 69-82 laps of 86, G on 5-7, F from slot 8
   to 13, G on 14-16). The card follows the bars up to 162, 81 laps: lap 82
   holds the A (the start of the ending), and after that the band slows to
   the end and a bar runs 3 s or more. Laps 70-74 (bars 139-148, a solo) were
   not confirmed: the bass wanders there.

   THE STRUMMING (Jonathan, 2026-10-30): the power-chord cards (ca-29 and
   ca-40) show a strum on EVERY eighth, down on each number and up on each "+",
   each with its chord name — the same look as Jimi's ca-29: A5 x4, G5 x3,
   F5 x6, G5 x3 (the chord on each of the 16 eighths is the bass's, counted per
   eighth over the laps above). The record's rhythm guitar itself was checked
   by an onset pass (full mix minus rhythm-down mix, which are aligned to 3
   samples, on the 81 laps): a strum attack above chance on 15 of the 16
   eighths, the numbers strongest; the "+" after beat 1 of bar 1 shows none
   above chance (12% of laps, 10% is chance), so a strum there is Jonathan's
   call, not the record's (checked, not proven: distortion hides re-strikes).
   The single-note card (ca-26) is unchanged: it plucks once per beat the
   chord is held, with its own honest caption.

   NO SONG MAP: this recording's verse and solo boundaries were not marked,
   so the card is eight parts of ten laps (the last one eleven), in bar
   order. Rename them when someone has listened through. Every part starts
   on an odd bar, so it starts on the A. */
(function(){
  const list = window.CLASS_ACTIVITIES;
  // Laps 1-10, 11-20 ... 71-81 of the two-bar loop; each part starts on an odd bar, so on the A.
  const parts = [
    { label: 'Part 1', label_es: 'Parte 1', caption: 'Part 1 — A G F G, 10 laps', caption_es: 'Parte 1 — A G F G, 10 vueltas', fromBar: 1, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 2', label_es: 'Parte 2', caption: 'Part 2 — A G F G, 10 laps', caption_es: 'Parte 2 — A G F G, 10 vueltas', fromBar: 21, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 3', label_es: 'Parte 3', caption: 'Part 3 — A G F G, 10 laps', caption_es: 'Parte 3 — A G F G, 10 vueltas', fromBar: 41, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 4', label_es: 'Parte 4', caption: 'Part 4 — A G F G, 10 laps', caption_es: 'Parte 4 — A G F G, 10 vueltas', fromBar: 61, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 5', label_es: 'Parte 5', caption: 'Part 5 — A G F G, 10 laps', caption_es: 'Parte 5 — A G F G, 10 vueltas', fromBar: 81, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 6', label_es: 'Parte 6', caption: 'Part 6 — A G F G, 10 laps', caption_es: 'Parte 6 — A G F G, 10 vueltas', fromBar: 101, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 7', label_es: 'Parte 7', caption: 'Part 7 — A G F G, 10 laps', caption_es: 'Parte 7 — A G F G, 10 vueltas', fromBar: 121, bars: 2, reps: 10, repLabel: 'Lap', repLabel_es: 'Vuelta' },
    { label: 'Part 8', label_es: 'Parte 8', caption: 'Part 8 — A G F G, 11 laps', caption_es: 'Parte 8 — A G F G, 11 vueltas', fromBar: 141, bars: 2, reps: 11, repLabel: 'Lap', repLabel_es: 'Vuelta' }
  ];
  const A5 = { frets: [['D', 7], ['A', 7], ['E', 5]], note: 'A5', midi: [57, 52, 45] };
  const G5 = { frets: [['D', 5], ['A', 5], ['E', 3]], note: 'G5', midi: [55, 50, 43] };
  const F5 = { frets: [['D', 3], ['A', 3], ['E', 1]], note: 'F5', midi: [53, 48, 41] };
  const copy = n => ({ ...n, frets: n.frets ? n.frets.map(f => f.slice()) : undefined, midi: Array.isArray(n.midi) ? n.midi.slice() : n.midi });
  // [note, string fret, midi, beats]: one pluck on each beat a chord is held, the half beat at the end of each G
  const single = [['A', 5, 45, 1], ['A', 5, 45, 1], ['G', 3, 43, 1], ['G', 3, 43, 0.5], ['F', 1, 41, 1], ['F', 1, 41, 1], ['F', 1, 41, 1], ['G', 3, 43, 1], ['G', 3, 43, 0.5]]
    .map(([note, fret, midi, beats]) => ({ string: 'E', fret, note, midi, beats }));
  // 16 strums of half a beat, no rest: A5 x4 (1 + 2 +), G5 x3, F5 x6 (it starts on the "+" after 4), G5 x3 (it starts on the "+" after 3 in bar 2)
  const power = [[A5, 4], [G5, 3], [F5, 6], [G5, 3]].flatMap(([c, n]) => Array.from({ length: n }, () => ({ ...copy(c), beats: 0.5 })));
  // rows: one tab row for the nine plucks of a lap, so the lap is not split 5 / 4
  // caps: the power-chord cards' own captions, part by part, naming A5 G5 F5 G5 as their strums and Jimi's captions do
  const powerCaps = [
    { caption: 'Part 1 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 1 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 2 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 2 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 3 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 3 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 4 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 4 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 5 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 5 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 6 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 6 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 7 — A5 G5 F5 G5, 10 laps', caption_es: 'Parte 7 — A5 G5 F5 G5, 10 vueltas' },
    { caption: 'Part 8 — A5 G5 F5 G5, 11 laps', caption_es: 'Parte 8 — A5 G5 F5 G5, 11 vueltas' }
  ];
  const sections = (notes, rows, caps) => parts.map((p, i) => ({ ...p, ...(rows ? { rows } : {}), ...(caps ? caps[i] : {}), notes: notes.map(copy) }));
  const neil = (id, card) => {
    const a = list.find(x => x.id === id);
    if(a && a.recordingVersions && a.recordingVersions.neil) a.recordingVersions.neil.card = card;
  };
  neil('ca-26', {
    caption:    'The whole song in order · pluck each note when it lights up · the notes change where Neil Young changes chord',
    caption_es: 'La canción completa en orden · toca cada nota cuando se ilumine · las notas cambian donde Neil Young cambia de acorde',
    directions:    'Play the whole song with the band without stopping, each pluck right when its note lights up.',
    directions_es: 'Toca toda la canción con la banda sin detenerte, cada pulsación justo cuando su nota se ilumine.',
    sections: sections(single, [9])
  });
  const cap29 = {
    caption:    'The whole song in power chords · strum down on each number, up on each + · the chords change where Neil Young changes them',
    caption_es: 'La canción completa con acordes de potencia · rasguea hacia abajo en cada número y hacia arriba en cada + · los acordes cambian donde Neil Young los cambia'
  };
  neil('ca-29', {
    everyStrum: true,   // a strum on every eighth, each with its chord name, like Jimi's (Jonathan, 2026-10-30)
    ...cap29,
    sections: sections(power, null, powerCaps),
    // Its own views (CARD VIEWS, above; RECORDINGS in app/cards-views.js): Tab, these power chords written as tab. No Lyrics: the Watchtower sheet follows Jimi's form.
    otherViews: { tab: { ...cap29 } }
  });
  // ca-40's Neil title and intro are on its recordingVersions.neil entry (version level), above.
  neil('ca-40', {
    everyStrum: true,   // ca-40's own Jimi card has one strum per chord; Neil's is the down-up strum on every eighth
    caption:    'The whole song in power chords · strum down on each number, up on each + · the chords change where Neil Young changes them',
    caption_es: 'La canción completa con acordes de potencia · rasguea hacia abajo en cada número y hacia arriba en cada + · los acordes cambian donde Neil Young los cambia',
    sections: sections(power, null, powerCaps)
  });
})();

/* FULL CHORDS ON THE POWER-CHORD SONG CARDS (Jonathan, 2026-12-11: "we should name full chords and not power chords";
   "can we add a switch to the existing activities for full chords now?" — Semester 2 starts on open chords). Each card
   below is written in power chords and keeps its data; `chordVersions.full` gives it the Full chords / Power chords
   switch the other way round (FULL CHORDS beside caView, app/activities.js). It opens on the class setting (SONGS OPEN
   ON, app/activities.js), Full chords by default; Power chords is the card as it was. Same ids, checks, tick keys, sections and beats in both.
   The full chords are the song's own (song-facts): Watchtower Am G F (F is the small F, xx3211, as on ca-62), "the cure"
   Am C F Dm G, Luna F Am, Sweet Child D C G, A in the chorus, Em in the solos and outro, and E on its last chord (the
   record's last bars, bars 178-183, sound G#, not G: a per-bar chroma read, 2026-12-11), and Seven Nation Army
   Em G D C, A in its G – A part. A power chord on B (Seven Nation Army's riff, Sweet Child's first solo) is B7, the
   open shape the course teaches (Module 4), not a B barre.
   NOT HERE, on purpose: ca-37 (Arsenal Efectivo: its full chords are Bm and Bb barres, and Jonathan chose power chords),
   ca-41 (Smells Like Teen Spirit: F Bb Ab Db, all barres), ca-42 (Vuelve a la Vida: Bb, Eb and Gm barres), ca-40
   (teacher-only, a power-chord teaching card; ca-29 is its song with the switch), and the strum-pattern cards ca-46,
   ca-52, ca-53, ca-55 (Unit 4 has their open-chord versions, ca-65 and ca-69). */
(function(){
  const list = window.CLASS_ACTIVITIES;
  const find = id => list.find(a => a.id === id);
  const S = {   // the open shapes the cards already use (ca-60, ca-62, ca-63 ...), and B7
    Am: { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 1], ['e', 0]], note: 'Am', midi: [45, 52, 57, 60, 64] },
    A:  { frets: [['A', 0], ['D', 2], ['G', 2], ['B', 2], ['e', 0]], note: 'A', midi: [45, 52, 57, 61, 64] },
    B7: { frets: [['A', 2], ['D', 1], ['G', 2], ['B', 0], ['e', 2]], note: 'B7', midi: [47, 51, 57, 59, 66] },
    C:  { frets: [['A', 3], ['D', 2], ['G', 0], ['B', 1], ['e', 0]], note: 'C', midi: [48, 52, 55, 60, 64] },
    D:  { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 2]], note: 'D', midi: [50, 57, 62, 66] },
    Dm: { frets: [['D', 0], ['G', 2], ['B', 3], ['e', 1]], note: 'Dm', midi: [50, 57, 62, 65] },
    E:  { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 1], ['B', 0], ['e', 0]], note: 'E', midi: [40, 47, 52, 56, 59, 64] },
    Em: { frets: [['E', 0], ['A', 2], ['D', 2], ['G', 0], ['B', 0], ['e', 0]], note: 'Em', midi: [40, 47, 52, 55, 59, 64] },
    F:  { frets: [['D', 3], ['G', 2], ['B', 1], ['e', 1]], note: 'F', midi: [53, 57, 60, 65] },
    G:  { frets: [['E', 3], ['A', 2], ['D', 0], ['G', 0], ['B', 0], ['e', 3]], note: 'G', midi: [43, 47, 50, 55, 59, 67] }
  };
  const WATCHTOWER = { A5: S.Am, G5: S.G, F5: S.F };
  const CURE = { A5: S.Am, C5: S.C, F5: S.F, D5: S.Dm, G5: S.G };
  const SEVEN = { E5: S.Em, G5: S.G, D5: S.D, C5: S.C, B5: S.B7, A5: S.A };
  const LUNA = { F5: S.F, A5: S.Am };
  const SWEET = { D5: S.D, C5: S.C, G5: S.G, A5: S.A, E5: S.Em, B5: S.B7 };
  const WHOLE = { caption_full: 'The whole song in full chords', caption_full_es: 'La canción completa con acordes completos' };
  const give = (id, full, fields, card, alt) => {
    const a = find(id);
    if(!a) return;
    a.chordVersions = alt ? { full, fullAlt: alt } : { full };
    Object.assign(a, fields || {});
    if(card) Object.assign(a.card, card);
    return a;
  };
  // The whole-song cards: title, intro and caption say full chords; the Tab view's caption too.
  const whole = (id, full, song, names, names_es, cardExtra, alt) => {
    const a = give(id, full, {
      title_full: song + ' — The Whole Song in Full Chords', title_full_es: song + ' — Toda con acordes completos',
      intro_full: 'Play the whole song in full chords: ' + names + '.', intro_full_es: 'Toca la canción completa con acordes completos: ' + names_es + '.'
    }, { ...WHOLE, ...(cardExtra || {}) }, alt);
    if(a && a.card.otherViews && a.card.otherViews.tab) Object.assign(a.card.otherViews.tab, WHOLE);
    return a;
  };
  whole('ca-29', WATCHTOWER, 'All Along the Watchtower', 'Am, G and F', 'Am, G y F');
  whole('ca-30', CURE, '"the cure"', 'Am, C, F, Dm and G', 'Am, C, F, Dm y G');
  whole('ca-31', SEVEN, 'Seven Nation Army', 'Em, G, D, C, B7 and A', 'Em, G, D, C, B7 y A',
    { caption_full: 'The whole song in full chords · the riff and G – A', caption_full_es: 'La canción completa con acordes completos · el riff y G – A' });
  whole('ca-32', LUNA, '"Luna"', 'F and Am', 'F y Am');
  whole('ca-33', SWEET, 'Sweet Child O\' Mine', 'D, C, G, A, Em, B7 and E', 'D, C, G, A, Em, B7 y E', null, { E: S.E });
  /* Sweet Child's last chord is E, not Em: the notes after the Ending's last A5 (its Lyrics view and ca-54 share these sections). */
  const sc = find('ca-33');
  const end = sc && sc.card.sections.find(s => s.label === 'Ending');
  if(end){
    const lastA = end.notes.map(n => n.note).lastIndexOf('A5');
    end.notes.forEach((n, i) => { if(i > lastA && n.note === 'E5') n.fullAs = 'E'; });
    end.caption_full = 'Ending — Em G A, then G and A in one bar, then E to the end';
    end.caption_full_es = 'Cierre — Em G A, luego G y A en un compás, y E hasta el final';
  }
  // Neil Young's recording of ca-29 (built above): its captions say full chords too; its notes are renamed by the same map.
  const w = find('ca-29'), neil = w && w.recordingVersions && w.recordingVersions.neil && w.recordingVersions.neil.card;
  if(neil){
    const nc = { caption_full: 'The whole song in full chords · strum down on each number, up on each + · the chords change where Neil Young changes them',
      caption_full_es: 'La canción completa con acordes completos · rasguea hacia abajo en cada número y hacia arriba en cada + · los acordes cambian donde Neil Young los cambia' };
    Object.assign(neil, nc);
    if(neil.otherViews && neil.otherViews.tab) Object.assign(neil.otherViews.tab, nc);
  }
  // The speed ladder plays the same sections (shared above), so the same maps.
  give('ca-54', SWEET, null, null, { E: S.E });
  /* The lyric sheets in full chords: the same sheet as words and chord lines, every power chord renamed (Sweet Child's
     last name E), typed as a TEXT sheet and made into a pdf by the site's own sheetTextPdf (app/sheet-text.js), so it is
     one column of Courier, the console's typed-sheet look. Same number of names in the same order as the power sheet, so
     sheetChords and sheetNamedAgain hold in both (checks.mjs 1er, tools/sheet-align-test.mjs). */
  const FULL_SHEET = {
    'sheets/all-along-the-watchtower.pdf': 'sheets/all-along-the-watchtower-full-chords.pdf',
    'sheets/the-cure.pdf': 'sheets/the-cure-full-chords.pdf',
    'sheets/sweet-child-o-mine.pdf': 'sheets/sweet-child-o-mine-full-chords.pdf',
    'sheets/sweet-child-o-mine-verse-chorus.pdf': 'sheets/sweet-child-o-mine-verse-chorus-full-chords.pdf'
  };
  const fullSheet = c => { if(c && FULL_SHEET[c.sheet]){ c.sheet_full = FULL_SHEET[c.sheet]; if(c.sheetColumns !== 1) c.sheetColumns_full = 1; } };
  ['ca-54'].forEach(id => { const a = find(id); if(a) fullSheet(a.card); });
  ['ca-29', 'ca-30', 'ca-33'].forEach(id => { const a = find(id); if(a && a.card.otherViews) fullSheet(a.card.otherViews.lyrics); });
  give('ca-58', WATCHTOWER, {
    intro_full: 'Strum the Watchtower chords with the band: down, down on Am and F, then up-down-up on G.',
    intro_full_es: 'Rasguea los acordes de Watchtower con la banda: abajo-abajo en Am y F, arriba-abajo-arriba en G.'
  });
})();
