/* ── Backing-track snippets (a step's `snippet`) ───────────────────────
   A class-activity step that drills four or eight bars of a song can play
   THOSE BARS of the real backing track, on a loop, right in the step —
   instead of sending the student to the Song Journey page and turning them
   loose on the whole five-minute record. Drilling the verse of "the cure"
   used to mean starting at the top of the song every time and hearing the
   verse once.

   Nothing new is downloaded: this plays a WINDOW of the same mp3s the
   Journey page already uses. sw.js serves byte-Range requests for audio/
   and warms the full file in the background, so seeking into the middle is
   cheap and cached after the first play.

   THE WINDOW IS EXPRESSED IN BARS, NOT SECONDS — `{ track, fromBar, bars }`.
   Seconds would have to be re-measured for every tempo tier and retyped for
   every step; bars mean ONE measured number per song, the track's `anchor`,
   fixes the whole grid:

       barSeconds = beatsPerBar * 60 / feltBpm
       start      = anchor + (fromBar - 1) * barSeconds
       end        = start + bars * barSeconds

   THE SLOW TIER IS DERIVED, NOT MEASURED. The two files are the same Moises
   master, one of them time-stretched — 297.1 s at 144 BPM against 356.5 s at
   120, a ratio of exactly 144/120 — so the slow file's grid is the fast
   file's scaled by trackBpm/trackBpmSlow. That is the same rescale
   journey.js does when its own Slow toggle flips mid-song. Measure `anchor`
   against the FAST file only; never measure a second one. ONE EXCEPTION:
   a track whose four files are not on one timeline
   may carry `fileOffset` — per file, seconds added to its bar lines, taken
   from cross-correlating the files against each other, never a second
   downbeat measurement ("the cure" only; snipFileOffset below).

   FELT tempo, not the file's printed tempo. "the cure" reads 144 BPM but the
   room counts 72, four felt beats to a chord (CLAUDE.md, settled song facts),
   so feltBpm is 72 and beatsPerBar counts FELT beats. Get this wrong and the
   loop is half or double the length the tab is.

   ⚠️ `anchor` IS THE FIRST DOWNBEAT, IN SECONDS, AND IT HAS TO BE MEASURED
   — it is the one number nothing here can compute. Until it is,
   `anchorVerified: false` keeps checks.mjs (1ak) warning on every push.
   Measure it with tools/beat-map.py, which takes the rhythm-down mix and ONE
   Moises export of it with the click on and prints the anchor (and, for a
   live band, the whole barTimes list). That metronome export is a measuring
   input only: it never goes in audio/ (the site makes its own
   click everywhere, and checks.mjs 1bk fails a metronome mix that comes
   back). ?snipcal=1 on the URL still gives a snippet card a live timecode to
   check the number by ear. A wrong anchor puts every snippet on that song
   out by the SAME amount, so there is exactly one number to fix, not one per
   step.

   THE METRONOME IS A CLICK THE SITE MAKES, on a snippet as on a
   practice card and a Song Journey page: one click per counted beat, read
   off the same window the bar dots use (snipScheduleClick), so it follows
   the beat map on a live-band track and needs no file. Metronome and Guitar
   are therefore fully independent on every track. */
/* THE GUITAR TOGGLE and the two OPTIONAL `full*` paths below.
   Every shipped mp3 is a `rhythm-down` mix — the part the student is learning
   is turned down so they supply it. That is deliberate and course-wide, and
   it is also why a student cannot tell a right note from a wrong one: there
   is nothing to check against. So a track may ALSO declare a full mix, and
   the card gets a Guitar toggle that swaps between them mid-loop, on by
   default: hear the record play it, then turn the guitar off and carry it
   yourself. Same file-switching path as the Slow toggle.

   The `full*` paths are OPTIONAL and independent per track. A track without
   them renders no Guitar toggle and plays the rhythm-down mix alone —
   so a song whose full mix has not been exported yet is a card with
   one fewer button, never a broken one. Declare `srcFull` and you must
   declare `srcFullSlow` too (checks.mjs 1ak): a Guitar toggle that silently
   dies the moment Slow is pressed is worse than no toggle.

   There is no metronome mix of either: the click is made by the
   site, so Metronome works the same whether the guitar is in or out. The
   comments on the tracks below still say which numbers were measured off a
   Moises metronome export — those files were measuring inputs and are no
   longer in audio/. */
const SNIPPET_TRACKS = {
  'the-cure': {
    src:              'audio/olivia-rodrigo-the-cure-backing-Am-144bpm-440hz-rhythm-down.mp3',
    srcSlow:          'audio/olivia-rodrigo-the-cure-backing-Am-120bpm-440hz-rhythm-down.mp3',
    /* The full mix — 297.038 s against the rhythm-down twin's 297.064 s, and
       356.441 s against 356.545 s, both inside 1ak's 0.25 s. Note the slow
       twin is a 192k encode where this is 320k; that is inaudible on a
       classroom speaker, but it is why the two files differ in size far more
       than in length. */
    srcFull:     'audio/olivia-rodrigo-the-cure-backing-Am-144bpm-440hz-full.mp3',
    srcFullSlow: 'audio/olivia-rodrigo-the-cure-backing-Am-120bpm-440hz-full.mp3',
    trackBpm: 144, trackBpmSlow: 120,   // what the FILES are, for the slow-tier rescale
    feltBpm: 72,                        // what the ROOM counts — 144 felt in half
    beatsPerBar: 4,                     // felt beats per chord; one chord = one bar
    clickGain: 1.5,                     // in-song click 1.5x louder on this track
    durationSec: 297,                   // the fast file, so 1ak can catch a window past the end
    // Measured 2026-09-18 with ?snipcal=1 -> Find the first click, off the
    // rhythm-down-metronome file's own first click. Since 2026-11-16 it is
    // the first downbeat of the FAST FULL MIX (srcFull), unchanged in value:
    // see fileOffset below. 0.565 until 2026-11-17, when Jonathan set it by ear
    // on ca-30 at Normal with Guitar on (`?snipcal=1&mapshift=`): 0 was early,
    // 10 a little late, 30 late, 5 "sounds good": so + 5 ms.
    anchor: 0.570,
    anchorVerified: true,
    /* PER-FILE OFFSETS (an exception to "one
       measured number per song, never measure a second anchor", for this
       track only). The four files are not on one timeline: measured by
       cross-correlating the files against each other (ffmpeg's decode, which
       Chrome's decode and an <audio> element's currentTime match within
       1.4 ms), the fast rhythm-down file plays exactly 25.06 ms (1105
       samples, one mp3 encoder start delay; 29 of 29 ten-second windows)
       after the fast full mix; the slow full mix plays 26.4 ms before the
       fast full mix scaled by 144/120 (median of 29 windows, middle half
       -28.8 to -24.0 ms); the slow rhythm-down file plays 50 ms after the slow
       full mix (median of 35 windows, middle half 43 to 56 ms). So every
       bar line of a file is moved by that file's number, in seconds of that
       file, after the slow-tier scaling (snipFileOffset / snippetWindow).
       The full mix is the reference (0) because it is the untouched Moises
       export and the default (Guitar on). These numbers only line the files
       up with each other; whether the whole map sits early or late is
       Jonathan's ear (?snipcal=1&mapshift=<ms>). checks.mjs 1ak pins them. */
    fileOffset: { src: 0.0251, srcSlow: 0.0236, srcFullSlow: -0.0264 },
    /* Cards on this track open on the SLOW tier.
       Every "the cure" step tells the student to play at 60 BPM — 29 of them
       say so outright — and this track's slow tier IS 60: feltBpm 72 scaled
       by 120/144. So the fast tier would hand a Module-2 beginner a loop 20%
       above the tempo the card had just asked for, with nothing pointing at
       the turtle. The turtle still renders (pressed), so one press goes to
       full speed, which is what the steps ask for after a clean run.
       Seven Nation Army deliberately does NOT get this: its slow tier is 100
       against a taught 123, so neither tier matches a "play at N" line the
       way this one does. */
    defaultSlow: true,
  },
  /* Seven Nation Army counts at its printed tempo — no halving, unlike "the
     cure": 123 BPM is what the room counts and a bar is four of those beats.
     The riff is two bars, so the windows below are whole numbers of laps.
     The slow tier is the same master stretched (239.2 s at 123 against
     294.2 s at 100, exactly 123/100), same as every other track here. */
  'seven-nation-army': {
    src:              'audio/the-white-stripes-seven-nation-army-backing-Em-123bpm-440hz-rhythm-down.mp3',
    srcSlow:          'audio/the-white-stripes-seven-nation-army-backing-Em-100bpm-440hz-rhythm-down.mp3',
    /* The full mix, and this is the song that needed it most: the rhythm-down
       mix turns the RIFF down (the Journey page says so outright), which is
       the whole of what ca-10 teaches — so until these landed a student had
       nothing to check their riff against. Same Moises project, stems up:
       239.151 s against the rhythm-down twin's 239.151 s, and 294.113 s
       against 294.217 s. 1ak re-checks that on every push. */
    srcFull:     'audio/the-white-stripes-seven-nation-army-backing-Em-123bpm-440hz-full.mp3',
    srcFullSlow: 'audio/the-white-stripes-seven-nation-army-backing-Em-100bpm-440hz-full.mp3',
    trackBpm: 123, trackBpmSlow: 100,
    feltBpm: 123,                       // counted at record speed, not halved
    beatsPerBar: 4,
    durationSec: 239,
    /* BEAT MAP (for ca-25, the whole song). The record is a live
       drummer: a straight 123 grid is fine for the first 8 bars (ca-10) but
       drifts half a beat by bar 20, and the G-A breaks before each chorus run
       long, so by the solo the grid sits two beats off the riff. barTimes
       below is tools/beat-map.py on the rhythm-down pair, downbeat click 0
       (468 clicks, none missed or doubled; bars 1.897-2.099 s). Checked
       against the bass chroma per half-beat: every riff lap lands E on beat
       1 and C on the next bar's beat 1, bars 1-114. Bar 1 is the
       first measured click. Song map on this list: riff 1-24, G-A 25-26,
       riff 27-34, G-A 35-36, riff 37-60, G-A 61-62, riff 63-78, G-A 79-80,
       riff 81-104, G-A 105-106, riff 107-114, final E 115-116. */
    anchor: 1.128,
    anchorVerified: true,
    /* PER-FILE OFFSET: the slow full mix alone sits about 32 ms off its three sisters (tools/
       beat-audit.py: -33.3 ms against the full-speed full mix, 29 windows; -21.2 against the slow rhythm-down mix,
       which is itself -9.5: -30.7 by that route). The slow rhythm-down mix gets its own 9.5 ms too, so Guitar on and
       off agree at slow speed. The two full-speed files agree (0.1 ms) and do not move. */
    fileOffset: { srcSlow: -0.0095, srcFullSlow: -0.032 },
    barTimes: [
      1.128, 3.172, 5.169, 7.169, 9.170, 11.151, 13.089, 15.052, 16.968, 18.909,
      20.831, 22.729, 24.632, 26.529, 28.450, 30.372, 32.268, 34.228, 36.154, 38.092,
      39.991, 41.929, 43.852, 45.790, 47.771, 49.789, 51.810, 53.769, 55.689, 57.669,
      59.630, 61.569, 63.514, 65.490, 67.469, 69.450, 71.493, 73.550, 75.574, 77.611,
      79.650, 81.649, 83.609, 85.569, 87.509, 89.470, 91.413, 93.351, 95.311, 97.251,
      99.202, 101.129, 103.053, 105.013, 106.951, 108.891, 110.809, 112.711, 114.631, 116.550,
      118.494, 120.490, 122.511, 124.470, 126.430, 128.411, 130.414, 132.352, 134.311, 136.292,
      138.231, 140.190, 142.150, 144.113, 146.091, 148.010, 149.970, 151.930, 153.911, 155.911,
      157.970, 160.070, 162.114, 164.170, 166.173, 168.155, 170.093, 172.030, 173.950, 175.890,
      177.834, 179.773, 181.711, 183.652, 185.611, 187.572, 189.510, 191.470, 193.416, 195.331,
      197.253, 199.190, 201.114, 203.032, 204.971, 206.972, 208.953, 210.913, 212.851, 214.812,
      216.773, 218.711, 220.651, 222.611, 224.591, 226.551, 228.532,
    ],
  },
  /* "Luna" is 6/8 and the room counts the two BIG beats per bar (Journey
     Layers 2-3: one pluck per bar, two bars per chord). The file's 128 BPM
     is the EIGHTH note — Moises clicks all six eighths of every bar — so the
     big beat is 128 / 3 = 42.7 and a bar is six clicks, 2.81 s. Measured
     off the rhythm-down-metronome file (clicks isolated by
     subtracting the plain mix, 344 of them): the bass reads F F A A in
     six-click bars all the way through, one chord per two bars.

     The first four bars are an intro at 120 BPM (F F Dm Dm, the passing Dm)
     before the song settles at 127.99 for the rest of the file. The bar
     arithmetic here is one tempo, so `anchor` is NOT the file's first click
     (0.659 s) — it is the first downbeat at the steady tempo, the start of
     the F-Am vamp, and bar 1 below means the first F bar of the vamp. The
     intro is simply never inside a window. Anchor is the fitted grid through
     clicks 24-344 (residual 17 ms rms), not a by-ear reading.

     Audio, 2026-09-23. One Moises export set at both tiers, 128 and 100:
     full, full-metronome and rhythm-down-metronome. The 128 rhythm-down-
     metronome file was REPLACED with this set's export (same name, same
     163.16 s, sample-aligned): the earlier one had a click about half as
     loud, so pressing 🎸 with Metronome on made the click jump in volume.
     The plain rhythm-down at 128 is the original; its music matches this
     set's to within the click. All four 100 BPM files are Moises exports,
     208.80 s each and sample-aligned with one another. */
  'luna': {
    src:              'audio/peso-pluma-junior-h-luna-backing-Am-128bpm-440hz-rhythm-down.mp3',
    srcSlow:          'audio/peso-pluma-junior-h-luna-backing-Am-100bpm-440hz-rhythm-down.mp3',
    srcFull:              'audio/peso-pluma-junior-h-luna-backing-Am-128bpm-440hz-full.mp3',
    srcFullSlow:          'audio/peso-pluma-junior-h-luna-backing-Am-100bpm-440hz-full.mp3',
    trackBpm: 128, trackBpmSlow: 100,
    feltBpm: 128 / 3,                   // big beats: 3 eighth-note clicks each
    beatsPerBar: 2,                     // two big beats per 6/8 bar
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 163,
    anchor: 12.658,
    anchorVerified: true,
    /* PER-FILE OFFSETS: both slow files sit about 35 ms off the
       full-speed grid scaled by 128/100 (tools/beat-audit.py, 19 windows each: -35.3 and -37.1 ms, middle half -39 to
       -33); its other measure, each file's own onsets against the grid, says 23 ms. The offsets are the midpoint (29
       and 31 ms), which leaves about 6 ms by either measure. The full-speed files are the reference and do not move;
       the two mixes agree at each speed (0.3 ms). */
    fileOffset: { srcSlow: -0.029, srcFullSlow: -0.031 },
  },
  /* ── LIVE-BAND TRACKS: a beat map instead of a steady grid ──
     "the cure" and Luna sit on a steady grid, so one
     anchor plus bar arithmetic finds every bar. The next two were recorded
     by a band with no click, and the Moises metronome FOLLOWS the band: a
     straight grid through Sweet Child's clicks is off by up to 0.26 s (half
     a beat) by mid-song, Hendrix's by 0.23 s. So these tracks carry
     `barTimes` — the downbeat of every bar, in seconds on the FAST file,
     measured by tools/beat-map.py from the rhythm-down-metronome file (the
     plain mix subtracted to isolate the click). barTimes[0] is bar 1 and
     equals `anchor`. snippetWindow() reads windows straight off the list;
     the slow tier is still derived — every click in the slow files lands
     within ~10 ms of the fast click times scaled by trackBpm/trackBpmSlow
     (checked on all 733 Sweet Child and 454 Watchtower clicks).
     Which click is beat 1 is not in the file (Moises clicks every beat the
     same); it was chosen from the chord changes (bass chroma per click)
     and checked for a consistent phase through the whole song. */

  /* Sweet Child O' Mine counts at record speed, 4 to the bar; bar 1 is the
     first click, the top of the intro riff over D.
     Full mixes added 2026-09-27 from a newer Moises export: sample-aligned
     with the rhythm-down files (0.0 ms at 125, -0.9 ms at 100; 445.65 s
     against the old 445.57 s at 100). The first cut had a louder click
     than the rhythm-down-metronome files and a quieter old 192k 100 BPM
     rhythm-down, so pressing Guitar with Metronome on jumped in volume.
     Fixed the same day the way Luna's was: rhythm-down-metronome at 125
     and both rhythm-down files at 100 re-exported from this same Moises
     set — sample-aligned with the full mixes, clicks within 15% of each
     other, music at the same level. The 125 plain rhythm-down is the
     original; its music matches this set's. */
  'sweet-child-o-mine': {
    src:              'audio/guns-n-roses-sweet-child-o-mine-backing-G-125bpm-440hz-rhythm-down.mp3',
    srcSlow:          'audio/guns-n-roses-sweet-child-o-mine-backing-G-100bpm-440hz-rhythm-down.mp3',
    srcFull:              'audio/guns-n-roses-sweet-child-o-mine-backing-G-125bpm-440hz-full.mp3',
    srcFullSlow:          'audio/guns-n-roses-sweet-child-o-mine-backing-G-100bpm-440hz-full.mp3',
    trackBpm: 125, trackBpmSlow: 100,
    feltBpm: 125,                       // counted at record speed
    beatsPerBar: 4,
    durationSec: 356,
    anchor: 0.498,
    anchorVerified: true,
    barTimes: [
      0.498, 2.379, 4.263, 6.139, 8.022, 9.919, 11.822, 13.739, 15.622, 17.518,
      19.401, 21.309, 23.201, 25.110, 27.001, 28.928, 30.822, 32.739, 34.643, 36.559,
      38.478, 40.422, 42.339, 44.259, 46.179, 48.099, 50.001, 51.929, 53.801, 55.679,
      57.580, 59.479, 61.380, 63.298, 65.201, 67.098, 69.001, 70.878, 72.760, 74.639,
      76.542, 78.439, 80.340, 82.311, 84.223, 86.140, 88.044, 90.001, 91.920, 93.879,
      95.822, 97.781, 99.709, 101.643, 103.560, 105.499, 107.422, 109.359, 111.279, 113.220,
      115.159, 117.063, 118.961, 120.885, 122.782, 124.719, 126.642, 128.559, 130.463, 132.360,
      134.242, 136.139, 138.043, 139.960, 141.899, 143.863, 145.780, 147.739, 149.642, 151.580,
      153.500, 155.462, 157.402, 159.339, 161.283, 163.241, 165.171, 167.082, 168.991, 170.940,
      172.882, 174.820, 176.739, 178.703, 180.621, 182.544, 184.442, 186.360, 188.281, 190.242,
      192.145, 194.102, 196.033, 197.979, 199.923, 201.862, 203.799, 205.743, 207.682, 209.629,
      211.564, 213.502, 215.420, 217.363, 219.301, 221.219, 223.142, 225.070, 227.000, 228.941,
      230.870, 232.805, 234.720, 236.660, 238.605, 240.522, 242.440, 244.362, 246.260, 248.205,
      250.141, 252.090, 254.026, 255.943, 257.860, 259.804, 261.714, 263.625, 265.521, 267.460,
      269.361, 271.260, 273.182, 275.101, 277.025, 278.922, 280.804, 282.660, 284.522, 286.384,
      288.240, 290.104, 291.964, 293.820, 295.701, 297.585, 299.453, 301.322, 303.186, 305.061,
      306.966, 308.852, 310.723, 312.633, 314.502, 316.400, 318.282, 320.166, 322.041, 323.904,
      325.780, 327.643, 329.504, 331.422, 333.325, 335.211, 337.125, 339.431, 341.742, 344.101,
      346.541, 348.442, 350.361, 352.326,
    ],
  },
  /* All Along the Watchtower — the Jimi Hendrix recording, the same files
     the Journey page plays. 4 to the bar at record speed; the chords run
     A–G | F–G, G on beat 3 in bar 1 and on the "+" after 3 in bar 2 (song-facts
     skill), a two-bar cycle, so
     bar 1 is the first A — the SECOND click (the first is a G pickup). Odd
     bars start on A, even bars on F, all the way through. */
  'all-along-the-watchtower': {
    src:              'private:jimi-hendrix-all-along-the-watchtower-backing-am-115bpm-440hz-rhythm-down',
    srcSlow:          'private:jimi-hendrix-all-along-the-watchtower-backing-am-105bpm-440hz-rhythm-down',
    srcFull:              'private:jimi-hendrix-all-along-the-watchtower-backing-am-115bpm-440hz-full',
    srcFullSlow:          'private:jimi-hendrix-all-along-the-watchtower-backing-am-105bpm-440hz-full',
    trackBpm: 115, trackBpmSlow: 105,
    feltBpm: 115,
    beatsPerBar: 4,
    durationSec: 245,
    anchor: 1.289,
    anchorVerified: true,
    barTimes: [
      1.289, 3.572, 5.812, 8.052, 10.210, 12.351, 14.513, 16.630, 18.794, 20.971,
      23.133, 25.311, 27.453, 29.610, 31.769, 33.913, 36.011, 38.148, 40.292, 42.411,
      44.493, 46.628, 48.728, 50.828, 52.867, 54.932, 56.989, 59.052, 61.113, 63.167,
      65.233, 67.308, 69.389, 71.568, 73.691, 75.812, 77.931, 80.030, 82.131, 84.248,
      86.333, 88.469, 90.569, 92.671, 94.768, 96.869, 98.908, 100.989, 103.010, 105.049,
      107.088, 109.129, 111.190, 113.290, 115.367, 117.431, 119.488, 121.691, 123.828, 125.970,
      128.070, 130.192, 132.307, 134.428, 136.528, 138.609, 140.709, 142.827, 144.910, 147.027,
      149.112, 151.190, 153.266, 155.368, 157.467, 159.531, 161.571, 163.627, 165.649, 167.708,
      169.772, 171.889, 174.030, 176.152, 178.252, 180.388, 182.488, 184.586, 186.710, 188.832,
      190.948, 193.048, 195.166, 197.271, 199.366, 201.466, 203.507, 205.526, 207.531, 209.550,
      211.566, 213.587, 215.590, 217.632, 219.669, 221.727, 223.746, 225.768, 227.770, 229.788,
      231.829, 233.889, 235.911, 237.966,
    ],
  },
  /* All Along the Watchtower — the Neil Young recording (a Neil Young /
     Jimi Hendrix switch on the Watchtower play-along cards, Jimi the
     default; the card swaps to this track and its own timing — caView,
     recordingVersions in class-activities.js). The two rhythm-down files
     of the first Neil export (2026-09-18) are Am at 440 Hz, 115 and 90 BPM.
     The 90 file came with 2.693 s of lead the 115 file does not have, so it
     was trimmed by exactly that (envelope cross-correlation against the 115
     file stretched by 115/90, agreeing to 0.5 ms across thirds of the song),
     which makes it the same performance as the 115 file stretched — the
     slow tier is derived by scaling, as for every track.
     THE FULL MIX (an m4a at 440 Hz of the
     115 BPM record, 380.68 s): trimmed to the rhythm-down file (it started
     9.9406 s earlier, aligned to 0.0 ms in every quarter of the song by
     envelope cross-correlation) and encoded to mp3 320k. NO MOISES EXPORT
     EXISTS FOR ITS SLOW TIER: srcFullSlow is that file time-stretched by
     rubberband, pitch held, by exactly 90/115 (the factor the Moises slow
     rhythm-down file is to its 115 file, which agreed to 0.5 ms across the
     song) and lands within 0.1 ms of the slow rhythm-down in every quarter
     and 0.07 s in length. Swap in a Moises export if one is ever made.
     NOT a click track: a live band, so it carries a beat map, measured with
     tools/beat-map.py on the 115 file against its click-on twin (a
     measuring input, not in the repo). Bar 1 is the A: the click on which
     the bass moves from G to A, the third click (index 2) — the first two
     are a pickup. The map ends at bar 165 (343.8 s): after that the band
     slows to the end and a bar runs 3 s or more, which a steady-tempo
     window cannot follow. The card stops at the end of bar 162 (lap 81):
     in lap 82 (bars 163-164) the band holds the A through the whole lap,
     the start of the ending. THE RECORD'S TWO-BAR
     LOOP (the bass on every eighth, 86 laps in the file, the same in every
     one that holds the pattern): A on 1 + 2 +, G on 3 + 4, F on the "+"
     after 4 through 7, G from the "+" after 7 to the end (the bass walks
     up a half step into the next A on the last eighth, G# in most laps; the
     chord is still G) — chord changes at beats 1, 3, 4.5 and 7.5 of the 8.
     Laps 70-74 (bars 139-148, a solo) were not confirmed: the bass wanders
     there and does not play the loop. */
  'all-along-the-watchtower-neil': {
    src:              'private:neil-young-all-along-the-watchtower-backing-am-115bpm-440hz-rhythm-down',
    srcSlow:          'private:neil-young-all-along-the-watchtower-backing-am-90bpm-440hz-rhythm-down',
    srcFull:          'private:neil-young-all-along-the-watchtower-backing-am-115bpm-440hz-full',
    srcFullSlow:      'private:neil-young-all-along-the-watchtower-backing-am-90bpm-440hz-full',
    trackBpm: 115, trackBpmSlow: 90,
    feltBpm: 115,
    beatsPerBar: 4,
    durationSec: 371,
    anchor: 1.160,
    anchorVerified: true,
    barTimes: [
      1.160, 3.319, 5.462, 7.558, 9.638, 11.749, 13.817, 15.898, 17.978, 20.081,
      22.179, 24.303, 26.419, 28.539, 30.641, 32.758, 34.858, 36.979, 39.102, 41.239,
      43.339, 45.441, 47.521, 49.623, 51.718, 53.818, 55.939, 58.062, 60.159, 62.299,
      64.401, 66.519, 68.640, 70.760, 72.898, 74.978, 77.101, 79.200, 81.258, 83.400,
      85.518, 87.661, 89.799, 91.940, 94.079, 96.220, 98.322, 100.468, 102.580, 104.703,
      106.783, 108.898, 111.019, 113.160, 115.201, 117.281, 119.384, 121.479, 123.600, 125.722,
      127.824, 129.919, 131.999, 134.121, 136.242, 138.344, 140.439, 142.519, 144.619, 146.720,
      148.780, 150.922, 153.039, 155.140, 157.260, 159.384, 161.500, 163.601, 165.679, 167.803,
      169.919, 171.999, 174.101, 176.242, 178.344, 180.439, 182.500, 184.620, 186.720, 188.822,
      190.881, 192.961, 195.040, 197.121, 199.223, 201.302, 203.400, 205.500, 207.579, 209.681,
      211.802, 213.920, 216.020, 218.120, 220.220, 222.301, 224.353, 226.399, 228.479, 230.560,
      232.640, 234.700, 236.760, 238.840, 240.861, 242.942, 244.981, 247.062, 249.099, 251.160,
      253.226, 255.284, 257.279, 259.361, 261.400, 263.464, 265.480, 267.542, 269.580, 271.625,
      273.662, 275.701, 277.740, 279.763, 281.780, 283.840, 285.864, 287.902, 289.901, 292.000,
      294.101, 296.200, 298.260, 300.341, 302.422, 304.501, 306.561, 308.641, 310.700, 312.760,
      314.805, 316.864, 318.901, 320.961, 322.981, 325.023, 327.103, 329.144, 331.146, 333.205,
      335.263, 337.303, 339.306, 341.461, 343.803,
    ],
  },
  /* Las Mañanitas — Ariel Camacho y Los Plebes del Rancho, "Exclusivo 2018".
     This is the RECORD itself, not a Moises export: there is no rhythm-down mix, so `src` IS
     the full mix and the card has no Guitar toggle. The slow tier is the
     same file time-stretched by rubberband with the pitch held (90/108,
     179.04 s -> 214.848 s, exactly 1.2x); every 5th downbeat checked on it
     lands within ~50 ms of the fast time x 1.2. Tuning measured 1-9 cents
     above A=440 — left alone.

     3/4 at about 108 counted beats a minute, one strum per beat; the room
     counts 3. A live sierreño band with no click, so it carries a beat map.
     No metronome export existed to run tools/beat-map.py on; instead:
     librosa beat tracking (107.7 BPM, 320 beats), bars fitted by dynamic
     programming on the bass (the root on beat 1 — A for A, E for E7, D for
     D), then each downbeat snapped to the nearest onset peak (±40 ms). An
     independent check — harmonic change by beat position, in sliding
     windows — agrees on the phase through the whole song. Bar 62 (101.98 s,
     the end of the requinto solo's chorus pass) really is two beats long:
     the phase moves by one beat there and stays moved. Lyric timing came
     from a speech-to-text pass over the record (Whisper), which also
     showed the record plays A, not the chord sheet's Am, in verse 2.
     Song map on this list: intro 1-10, verse 1 11-46 (bar 11 holds the
     pickup "Qué"), chorus 47-54, solo 55-68, verse 2 69-96, chorus 97-104,
     outro 105-107 ("¡Adiós!" at 173.9 s). */
  'las-mananitas': {
    src:     'private:ariel-camacho-las-mananitas-backing-a-108bpm-440hz-full',
    srcSlow: 'private:ariel-camacho-las-mananitas-backing-a-90bpm-440hz-full',
    trackBpm: 108, trackBpmSlow: 90,
    feltBpm: 108,
    beatsPerBar: 3,
    durationSec: 179,
    anchor: 0.566,
    anchorVerified: true,
    defaultSlow: true,
    barTimes: [
      0.566, 2.247, 3.895, 5.509, 7.111, 8.742, 10.614, 12.176, 13.796, 15.340,
      16.919, 18.588, 20.259, 21.975, 23.716, 25.406, 27.130, 28.729, 30.293, 31.983,
      33.689, 35.416, 37.155, 38.830, 40.458, 42.043, 43.648, 45.305, 46.977, 48.628,
      50.292, 52.039, 53.653, 55.336, 56.924, 58.552, 60.172, 61.843, 63.451, 65.199,
      66.911, 68.580, 70.307, 71.944, 73.546, 75.267, 76.960, 78.655, 80.344, 82.022,
      83.740, 85.455, 87.176, 88.892, 90.552, 92.215, 93.852, 95.570, 97.167, 98.853,
      100.389, 102.060, 103.233, 104.977, 106.597, 108.217, 109.819, 111.650, 113.366, 115.043,
      116.735, 118.442, 120.091, 121.719, 123.307, 125.034, 126.726, 128.450, 130.145, 131.817,
      133.407, 135.021, 136.748, 138.446, 140.159, 141.819, 143.511, 145.183, 146.826, 148.480,
      150.195, 151.922, 153.646, 155.339, 157.057, 158.700, 160.441, 162.168, 163.872, 165.547,
      167.256, 168.925, 170.606, 172.391, 173.926, 175.607, 177.337,
      179.000,   // not a downbeat: the end of the file (179.04 s), so bar 107 — the last chord — has an end and the outro snippet can reach it
    ],
  },
  /* Madrecita Querida — Vicente Fernández. Like Las Mañanitas this is the RECORD itself, not a Moises
     export: no rhythm-down mix, so `src` IS the full mix and there is no
     Guitar toggle. TWO keys, for ca-36's Key of G / Key of F switch
     (keyVersions — caView): the record is in F and about 17 cents sharp
     (measured 6-30 cents across the song, 16 on the bass), so the F files
     are shifted down 17 cents to A=440, and the G files up 183 cents (two
     half steps minus the same 17), formants held so the voice stays
     natural. Every file is rubberband with the timing untouched, so the two
     keys share ONE bar map (checked against the source: 0 ms and 6 ms
     onset offset) — 1d fails the push if the two entries' barTimes differ.
     Slow tier: the same file stretched 78/65 = exactly 1.2x, pitch held.

     Counted in 4 at about 78 a minute; the band's chords change every two
     beats at most, so a chord column in ca-36 is 2, 4, 6 or 8 beats. A live
     mariachi with no click, so it carries a beat map: madmom's downbeat
     tracker (RNN + DBN, 2 beats a bar, 293 beats from 5.11 s) — it follows
     the band through the two slow-downs ("a llorar" in each chorus) and the
     slow ending, where librosa's steady tracker ran ahead by up to a beat —
     each beat snapped to the nearest bass onset within 50 ms, every 4th beat
     a downbeat here. Bar 1 is the first downbeat after the opening flourish
     (5.11 s, before "¡Ahí va pues!"); the flourish itself is not in time.
     Song map in these 4-beat bars: intro 1-8, verse 1 9-24, chorus 25-35,
     bridge 36-42 (the intro's chords, with the line about a mother), verse 2
     43-58, chorus 59-67, ending 68-72 (slow), the last chord at 72. The last
     entry, 235.119, is the last beat the tracker found, 0.5 s before the end
     of the file. */
  'madrecita-querida': {
    src:     'private:vicente-fernandez-madrecita-querida-backing-g-78bpm-440hz-full',
    srcSlow: 'private:vicente-fernandez-madrecita-querida-backing-g-65bpm-440hz-full',
    trackBpm: 78, trackBpmSlow: 65,
    feltBpm: 78,
    beatsPerBar: 4,
    durationSec: 235,
    anchor: 5.114,
    anchorVerified: true,
    defaultSlow: true,
    barTimes: [
      5.114, 8.092, 11.128, 14.164, 17.148, 20.120, 23.104, 26.273, 29.414, 32.694,
      35.869, 39.039, 42.173, 45.151, 48.112, 51.183, 54.253, 57.313, 60.320, 63.460,
      66.461, 69.445, 72.528, 75.546, 78.629, 81.647, 84.904, 88.300, 91.860, 95.237,
      98.464, 101.494, 104.629, 107.688, 110.771, 113.818, 116.860, 119.908, 122.950, 125.945,
      128.958, 131.970, 135.123, 138.124, 141.119, 144.173, 147.215, 150.221, 153.223, 156.154,
      159.219, 162.255, 165.314, 168.380, 171.381, 174.364, 177.377, 180.436, 183.496, 186.480,
      189.701, 193.370, 196.586, 199.860, 203.262, 206.350, 209.560, 213.322, 217.120, 220.671,
      224.142, 227.683, 231.310, 235.119,
    ],
  },
  /* The same record in its own key, F (see above) — ca-36's Key of F. Same
     bar map, number for number. */
  'madrecita-querida-f': {
    src:     'private:vicente-fernandez-madrecita-querida-backing-f-78bpm-440hz-full',
    srcSlow: 'private:vicente-fernandez-madrecita-querida-backing-f-65bpm-440hz-full',
    trackBpm: 78, trackBpmSlow: 65,
    feltBpm: 78,
    beatsPerBar: 4,
    durationSec: 235,
    anchor: 5.114,
    anchorVerified: true,
    defaultSlow: true,
    barTimes: [
      5.114, 8.092, 11.128, 14.164, 17.148, 20.120, 23.104, 26.273, 29.414, 32.694,
      35.869, 39.039, 42.173, 45.151, 48.112, 51.183, 54.253, 57.313, 60.320, 63.460,
      66.461, 69.445, 72.528, 75.546, 78.629, 81.647, 84.904, 88.300, 91.860, 95.237,
      98.464, 101.494, 104.629, 107.688, 110.771, 113.818, 116.860, 119.908, 122.950, 125.945,
      128.958, 131.970, 135.123, 138.124, 141.119, 144.173, 147.215, 150.221, 153.223, 156.154,
      159.219, 162.255, 165.314, 168.380, 171.381, 174.364, 177.377, 180.436, 183.496, 186.480,
      189.701, 193.370, 196.586, 199.860, 203.262, 206.350, 209.560, 213.322, 217.120, 220.671,
      224.142, 227.683, 231.310, 235.119,
    ],
  },
  /* Arsenal Efectivo — Lolo Félix. Like Las Mañanitas and Madrecita Querida
     this is the RECORD itself, not a Moises export: no rhythm-down mix, so `src` IS the full
     mix and there is no Guitar toggle. The record is about 14 cents sharp
     (13-16 across the song), so both files are rubberband-shifted down 14
     cents to A=440, formants held, timing untouched (the fast file's grid
     fits at the same phase as the source, 0 ms). Slow tier: the same file
     stretched 119/100 = exactly 1.19x, pitch held (fits 6 ms off the scaled
     grid).

     A STEADY GRID, not a beat map: the record is made to a click. The
     eighth note is 0.25211 s (238.0 a minute) and an onset-strength fit
     holds its phase within 8 ms from 0 to 175 s. The song is 6/8 felt in
     two, like Luna: six eighths a bar, two big beats of three, so the room
     counts 238 / 3 = 79.3 and a bar is 1.513 s. Which eighth is beat 1 came
     from the chords: the verse loop's B, E and A all start on the same
     eighth of the six, and the bass lands on the root there. anchor 1.369 s
     is that first downbeat (bar 1 is the intro's first full bar). Song map
     in these bars: intro 1-19 (the spoken opening at bar 8), verse 1 20-53,
     bridge 54-83 (spoken lines and the band alone from about 113 s), verse
     2 84-117, ending 118-141, the last chord ringing out to 216 s. */
  'arsenal-efectivo': {
    src:     'private:lolo-felix-arsenal-efectivo-backing-a-119bpm-440hz-full',
    srcSlow: 'private:lolo-felix-arsenal-efectivo-backing-a-100bpm-440hz-full',
    trackBpm: 119, trackBpmSlow: 100,   // what the FILES are (quarter notes), for the slow-tier rescale
    feltBpm: 238 / 3,                   // big beats: 3 eighth notes each
    beatsPerBar: 2,                     // two big beats per 6/8 bar
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 216,
    anchor: 1.369,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* Ella — Junior H. Like
     Arsenal Efectivo this is the RECORD itself, not a Moises export: no
     rhythm-down mix, so `src` IS the full mix and there is no Guitar
     toggle. Tuning measured about 5 cents above A=440 — left alone, like
     Las Mañanitas. Both files are the record re-encoded at 192k, timing
     untouched; the slow tier is rubberband, pitch held, 185/155 = 1.194x
     (its grid fits about 15 ms early of the scaled one, steady).

     A STEADY GRID: the record is made to a click. The eighth note is
     185.00 a minute (0.32432 s); an onset-strength fit holds its phase
     within 7 ms from 0 to 255 s. 6/8 felt in two, like Arsenal Efectivo:
     six eighths a bar, two big beats of three, so the room counts
     185 / 3 = 61.7 and a bar is 1.946 s. Which eighth is beat 1 came from
     the chords: across the song the harmony changes most on one eighth of
     the six, and the bass lands on the root there. anchor 0.864 s is that
     first downbeat. Song map in these bars, read off the harmony and the
     centre-panned (voice) energy: requinto intro 1-26 (the chord loop
     starts at 11), singing 27-66 (pickup in 26), requinto solo 67-82,
     singing 83-114 (pickup in 82), ending 115-132, the last Em ringing to
     260 s. */
  'ella': {
    src:     'private:junior-h-ella-backing-em-185bpm-440hz-full',
    srcSlow: 'private:junior-h-ella-backing-em-155bpm-440hz-full',
    trackBpm: 185, trackBpmSlow: 155,   // what the FILES are (eighth notes), for the slow-tier rescale
    feltBpm: 185 / 3,                   // big beats: 3 eighth notes each
    beatsPerBar: 2,                     // two big beats per 6/8 bar
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 260,
    anchor: 0.864,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* Perdón Mamá — Chuy Montana, the Rembeats version. Like Ella this is the RECORD itself: no rhythm-down
     mix, so `src` IS the full mix and there is no Guitar toggle. Tuning
     within 5 cents of A=440 (left alone). Both files are the record
     re-encoded at 320k, 48 kHz, then levelled with tools/loudness.py (+3.50
     dB, no spread). The slow tier is rubberband, pitch held, 115/96 =
     1.198x (its grid fits 4 ms off the scaled one, steady).

     A STEADY GRID: the record is made to a click. An onset-strength fit over
     the whole file gives exactly 115.000 pulses a minute and holds its phase
     within 4 ms from 0 to 180 s. It is 6/8 felt in two, like Arsenal
     Efectivo and Luna (the accents are strong every 6 pulses, the bass cell
     root-root-fifth every 3):
     the pulses are the 6/8's eighth notes in pairs, so the eighth note is
     230 a minute, a bar is 3 pulses (1.565 s) and the room counts
     230 / 3 = 76.7 big beats a minute, two to a bar. The first two pulses
     are a near-silent lead-in; bar 1 is the first loud C#m, pulse 2 of the
     file (0.100 + 2 x 60/115 = 1.143 s). Five signs agree on that pulse: the
     first loud hit, the bass cell starts, every chord change, the strongest
     accent and the final C#m (pulse 338, bar 113). Jonathan to confirm by ear
     with ?snipcal=1. The harmony is ONE 8-bar loop (one chord a bar: C#m C#m
     B B F#m F#m A B), the bass agreeing on 93% of the pulses. Song map in
     these bars, read off the loop and the mid-band (voice) energy: band
     alone 1-16, singing from about 18 to 49, band alone to 65, singing from
     about 66 to 103, band alone to 112, the last C#m at bar 113 ringing to
     the end of the file. */
  'perdon-mama': {
    src:     'private:chuy-montana-perdon-mama-backing-e-115bpm-440hz-full',
    srcSlow: 'private:chuy-montana-perdon-mama-backing-e-96bpm-440hz-full',
    trackBpm: 115, trackBpmSlow: 96,    // what the FILES are (the 6/8's quarter-note pulses), for the slow-tier rescale
    feltBpm: 230 / 3,                   // big beats: 3 eighth notes each
    beatsPerBar: 2,                     // two big beats per 6/8 bar
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 181,
    anchor: 1.143,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* Smells Like Teen Spirit — Nirvana (Jonathan uploaded the record — the
     music-video audio, 278.4 s — 2026-10-25). Unlike the other uploaded
     records this one HAS a Guitar toggle: the guitar-out mix was made here,
     not in Moises — Demucs htdemucs_6s split the record, and the
     `rhythm-down` file is the record minus the guitar stem (sample-aligned
     with the full mix, 0 ms; both scaled by 0.97 for headroom, so the
     toggle does not jump in level). The solo's lead guitar is mostly in the
     guitar stem too, so the rhythm-down solo is drums, bass and a little
     lead. Bars 1-4 are the clean guitar alone on the record, so the
     rhythm-down file is SILENT there — the student plays the intro alone
     and the band comes in at bar 5. Tuning about 5 cents above A=440 —
     left alone, like Ella. 192k, 44.1 kHz. Slow tier: rubberband, pitch
     held, 117/100 = 1.17x (fits 6 ms off the scaled grid, steady).

     Counted in 4 at record speed. The band settles at about 117; the clean
     intro is about 110, so this is a BEAT MAP, not a grid: librosa's beat
     tracker on the full mix, each beat snapped to the nearest drum/guitar
     onset (stems) within 60 ms and smoothed over 5 beats. Which beat is 1
     came from the chords: the bass lands on F and Ab on beats 1 of
     alternate bars all the way through. Bar 1 is the first F of the clean
     intro (1.068 s). Song map in these bars, read off the vocal and guitar
     stems: intro 1-8 (clean 1-4), verse 1 9-28 (singing from 13, "hello"
     from 21), chorus 29-40, interlude 41-44, verse 2 45-64, chorus 65-76,
     interlude 77-80, solo 81-92, verse 3 93-108, chorus 109-120, outro
     121-128, the last F from 129, ringing to about 272 s. The last two
     entries are past the music, so the last chord's window has an end. */
  'smells-like-teen-spirit': {
    src:         'private:nirvana-smells-like-teen-spirit-backing-fm-117bpm-440hz-rhythm-down',
    srcSlow:     'private:nirvana-smells-like-teen-spirit-backing-fm-100bpm-440hz-rhythm-down',
    srcFull:     'private:nirvana-smells-like-teen-spirit-backing-fm-117bpm-440hz-full',
    srcFullSlow: 'private:nirvana-smells-like-teen-spirit-backing-fm-100bpm-440hz-full',
    trackBpm: 117, trackBpmSlow: 100,
    feltBpm: 117,                       // counted at record speed
    beatsPerBar: 4,
    durationSec: 278,
    anchor: 1.068,
    anchorVerified: true,
    defaultSlow: true,
    barTimes: [
      1.068, 3.272, 5.442, 7.603, 9.725, 11.781, 13.803, 15.810, 17.848, 19.918,
      21.992, 24.072, 26.150, 28.223, 30.293, 32.374, 34.453, 36.534, 38.610, 40.688,
      42.767, 44.837, 46.901, 48.967, 51.027, 53.077, 55.118, 57.162, 59.187, 61.226,
      63.281, 65.337, 67.381, 69.420, 71.464, 73.496, 75.528, 77.563, 79.592, 81.620,
      83.672, 85.752, 87.800, 89.853, 91.892, 93.949, 96.024, 98.114, 100.186, 102.249,
      104.319, 106.397, 108.476, 110.573, 112.657, 114.723, 116.800, 118.878, 120.941, 123.011,
      125.067, 127.108, 129.137, 131.166, 133.171, 135.219, 137.272, 139.310, 141.357, 143.404,
      145.438, 147.473, 149.512, 151.531, 153.551, 155.563, 157.603, 159.659, 161.683, 163.722,
      165.751, 167.764, 169.780, 171.806, 173.825, 175.856, 177.890, 179.928, 181.971, 184.019,
      186.079, 188.142, 190.203, 192.265, 194.325, 196.393, 198.454, 200.507, 202.569, 204.630,
      206.695, 208.747, 210.799, 212.842, 214.876, 216.906, 218.929, 220.948, 222.946, 224.986,
      227.018, 229.031, 231.055, 233.088, 235.121, 237.147, 239.156, 241.152, 243.158, 245.175,
      247.183, 249.223, 251.288, 253.336, 255.384, 257.427, 259.459, 261.486, 263.536, 265.548,
      267.550, 269.588,
    ],
  },
  /* Vuelve a la Vida — Efecto Elegante (the record — the
     official-video audio, 215.3 s). Like Ella this is the
     RECORD itself: no rhythm-down mix, so `src` IS the full mix and there is
     no Guitar toggle. Key of Bb (Bb, Gm, Eb, Cm, F), kept as the
     record has it and played on power chords. Tuning about
     6 cents above A=440 — left alone, like Ella. Both files 320k, 48 kHz;
     the slow tier is rubberband, pitch held, 147/120 = 1.225x. Levelled with
     tools/loudness.py --accept-spread (-0.91 dB): the stretched slow file
     lands 1.36 LU under the record, the same spread Ella and Las Mañanitas
     shipped with.

     A STEADY GRID: the record is made to a click. Counted in 3 at 147 a
     minute (quarter notes; the eighths are the 294 pulse), one bar 1.2245 s.
     An onset fit holds the beat's phase within 10 ms from 0 to 195 s; after
     that the ending is sung without a steady beat, so the card stops before
     it. Which beat is 1 came from the bass: it is loudest on one beat of
     the three and changes root there. anchor 0.085 s is that first
     downbeat (bar 1 is a pickup). Chords read off the Demucs stems (guitar
     chroma per beat, bass root on beat 1). Song map in these bars: singing
     2-51 (an 18-bar opening phrase, then the 16-bar loop twice), break
     52-56 (Bb F Bb, then a two-bar band run), solo 57-72, singing 73-136
     (the loop four times), break 137-140, solo 141-156 plus Eb F F in
     157-159, free-time sung ending from bar 160 to the end. The loop is
     Bb 4 bars · Gm 4 · Eb 2 · Cm 2 · F 4. */
  'vuelve-a-la-vida': {
    src:     'private:efecto-elegante-vuelve-a-la-vida-backing-bb-147bpm-440hz-full',
    srcSlow: 'private:efecto-elegante-vuelve-a-la-vida-backing-bb-120bpm-440hz-full',
    trackBpm: 147, trackBpmSlow: 120,
    feltBpm: 147,
    beatsPerBar: 3,
    durationSec: 215,
    anchor: 0.085,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* La Bamba — Ritchie Valens (Play Along card ca-59; on the record since 2026-12-07: Jonathan sent the single, "use
     it to make the la bamba play along better instead of with midi audio"; until then a backing track Claude rendered,
     whose two public files left audio/ the same day). The RECORD, ONE file and no slow tier, like 'stand-by-me' and
     'bad-moon-rising' (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS), so the slow tier's 120 ms early start (the 2026-12-01 slow file) is gone with it.
     PRIVATE (app/songfiles.js); never in audio/. The file: his mp3 (a yt-dlp copy of the single, 2:07), one gain to
     the cure (-0.58 dB, -12.51 LUFS), -1 dBFS ceiling, 192k CBR, 48 kHz, nothing trimmed or stretched (made by
     tools/new-playalong.mjs --built's levelling, then named for the list). Tuning +7.2 cents from A=440
     (tools/playalong-measure.py; left alone, under 10). Mono.

     Counted in 4 at about 150 a minute (this map's average 149.7; the intro's guitar alone near 144, a push to 155
     around bars 38-41). The record DRIFTS (against a straight grid the bar lines wander up to 200 ms), so it carries
     a BEAT MAP, made as Bad Moon Rising's: a dynamic-programming beat tracker on the onset strength of the whole mix
     (317 beats), each beat snapped to the nearest onset peak within 35 ms, then smoothed by a straight-line fit over
     the nine beats around it; every 4th beat from the third (1.051 s) is a downbeat. The two beats before it are the
     guitar's pickup. Which beat is 1 came from the chords: C starts every other bar from there (bass root and chroma
     per beat). tools/beat-audit.py: 68 of 76 bars measured, constant +11 ms with the mid and high bands at +1 ms,
     0 counted lines (one weak line, bar 40, inside the push), so no shift. The 77th entry is bar 77's measured
     downbeat, bar 76's far edge (1bf); the record fades out over bars 76-77 and the card ends at bar 76. */
  'la-bamba': {
    src:     'private:ritchie-valens-la-bamba-backing-c-150bpm-440hz-full',
    trackBpm: 150,
    feltBpm: 150,
    beatsPerBar: 4,
    durationSec: 127.008,
    anchor: 1.051,
    anchorVerified: true,
    barTimes: [
      1.051, 2.722, 4.401, 6.052, 7.670, 9.278, 10.882, 12.483, 14.091, 15.702,
      17.310, 18.911, 20.510, 22.115, 23.716, 25.302, 26.887, 28.476, 30.077, 31.691,
      33.314, 34.914, 36.508, 38.116, 39.737, 41.356, 42.969, 44.568, 46.168, 47.756,
      49.355, 50.936, 52.518, 54.117, 55.727, 57.335, 58.949, 60.555, 62.143, 63.683,
      65.206, 66.768, 68.371, 69.976, 71.573, 73.157, 74.742, 76.328, 77.920, 79.511,
      81.111, 82.714, 84.319, 85.921, 87.526, 89.123, 90.713, 92.311, 93.931, 95.546,
      97.146, 98.761, 100.383, 102.000, 103.604, 105.203, 106.813, 108.425, 110.040, 111.660,
      113.271, 114.887, 116.494, 118.100, 119.692, 121.293, 122.894,
    ],
  },
  /* House of the Rising Sun — Traditional. No rhythm-down mix, so `src` IS the full mix and there is no Guitar
     toggle. A BACKING TRACK CLAUDE MADE, not a record (public-domain songs with a made-up band). Rendered by a
     script from the site's recorded guitar notes (audio/guitar-note-*.mp3) with a bass, drums and an organ; each
     tier rendered at its own tempo (no time-stretch), so the grid is exact: bar 1 is at 0.600 s and every bar is
     the same length. tools/playalong-measure.py reads it as a STEADY grid within 1 ms, tuning within 3
     cents. Public files in audio/: the song and this audio are free to share. 6/8, counted in two big beats a bar
     (54 a minute); the guitar picks one chord a bar: the bass note, then up the chord and back down, six eighths.
     2026-12-07: re-rendered as the whole song from Jonathan's chart (ca-60: 171 bars, intro, six verses, interludes,
     two solos, Am-Dm outro; the guitar alone in the intro, the organ from the first interlude). The slow file's bar 1
     is at 0.720 s, the 54 file's 0.600 s scaled by 54/45, as the site plays a slow file (the 2026-12-01 slow file had
     it at 0.600 s, 120 ms ahead of the clock).
     2026-12-10: THE BAND IS SAMPLED (Jonathan picked it by ear from four samples: "sample 2"): the organ, bass and
     drums are the FluidR3_GM soundfont (Frank Wen, MIT licence; GM programs 18 Rock Organ and 33 Electric Bass
     (finger), and the GM drum kit) played through fluidsynth, in place of the synthesized ones; the same notes,
     the same guitar (same script and seed), the same bar lines and length. The drums and bass start early by their
     samples' attack delay, so they sound on the grid. Scripts, licence and the A/B with the sample: Jonathan's
     project folder band-sounds/rerender/. */
  'house-of-the-rising-sun': {
    src:     'audio/traditional-house-of-the-rising-sun-backing-Am-54bpm-440hz-full.mp3',
    srcSlow: 'audio/traditional-house-of-the-rising-sun-backing-Am-45bpm-440hz-full.mp3',
    trackBpm: 54, trackBpmSlow: 45,
    feltBpm: 54,
    beatsPerBar: 2,
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 385,
    anchor: 0.600,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* De Colores — Traditional. No rhythm-down mix, so `src` IS the full mix and there is no Guitar toggle. A BACKING
     TRACK CLAUDE MADE, not a record (public-domain songs with a made-up band). Rendered by a script from the site's
     recorded guitar notes (audio/guitar-note-*.mp3) with a synthesized bass, drums; each tier rendered at its own
     tempo (no time-stretch), so the grid is exact: bar 1 is at 0.600 s and every bar is the same length.
     tools/playalong-measure.py reads it as a STEADY grid within 1 ms, tuning within 3 cents. Public files in
     audio/: the song and this audio are free to share. A waltz in 3/4: bass on beat 1, two strums on beats 2 and 3.
     2026-12-07: the slow (110) file's bar 1 is at 0.720 s, the 132 file's 0.600 s scaled by 132/110, as the site plays
     a slow file (it was rendered at 0.600 s, 120 ms ahead of the clock on Slowest and Slower; 120 ms of silence added
     at its start, the rest of the file unchanged; tools/beat-audit.py: 0 findings, was 1 "slow constant"). */
  'de-colores': {
    src:     'audio/traditional-de-colores-backing-D-132bpm-440hz-full.mp3',
    srcSlow: 'audio/traditional-de-colores-backing-D-110bpm-440hz-full.mp3',
    trackBpm: 132, trackBpmSlow: 110,
    feltBpm: 132,
    beatsPerBar: 3,
    durationSec: 175,
    anchor: 0.600,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* Cielito Lindo — Traditional (Play Along card ca-76). No rhythm-down mix, so `src` IS the full mix and there is
     no Guitar toggle. A BACKING TRACK CLAUDE MADE, not a record (public-domain songs with a made-up band). Rendered
     by a script from the site's recorded guitar notes (audio/guitar-note-*.mp3) with a synthesized bass, drums; no
     melody, no singing; each tier rendered at its own tempo (no time-stretch), so the grid is exact: bar 1 is at
     0.600 s in the 120 file and at 0.720 s in the 100 file (0.600 * 120/100: the slow clock is the fast one scaled,
     anchor included), and every bar is the same length. tools/playalong-measure.py reads both as a STEADY grid
     within 1 ms, tuning within 2 cents. Public files in audio/: the song and this audio are free to share. A waltz
     in 3/4, key of G, open G, C and D7: bass and the chord's root on beat 1, two strums of the upper strings on
     beats 2 and 3. */
  'cielito-lindo': {
    src:     'audio/traditional-cielito-lindo-backing-G-120bpm-440hz-full.mp3',
    srcSlow: 'audio/traditional-cielito-lindo-backing-G-100bpm-440hz-full.mp3',
    trackBpm: 120, trackBpmSlow: 100,
    feltBpm: 120,
    beatsPerBar: 3,
    durationSec: 156,
    anchor: 0.600,
    anchorVerified: true,
    defaultSlow: true,
  },
  /* Let It Be — The Beatles (Play Along card ca-62). No Guitar toggle (no full mix). The Song Journey page's
     rhythm-down mix (a Moises export; no full mix). A LIVE BAND: bar lengths run 3.10 to 4.26 s, so the bars follow
     the beat map below, measured with tools/beat-map.py from the one metronome export (downbeat click 0, the first
     piano C). The slow tier (59) is rubberband 71/59 of the same file, pitch held. */
  'let-it-be': {
    src:     'audio/the-beatles-let-it-be-backing-C-71bpm-440hz-rhythm-down.mp3',
    srcSlow: 'audio/the-beatles-let-it-be-backing-C-59bpm-440hz-rhythm-down.mp3',
    trackBpm: 71, trackBpmSlow: 59,
    feltBpm: 71,
    beatsPerBar: 4,
    durationSec: 243,
    anchor: 0.631,
    anchorVerified: true,
    defaultSlow: true,
    barTimes: [
      0.631, 3.970, 7.268, 10.528, 13.868, 17.088, 20.188, 23.308, 26.529, 29.728,
      32.869, 36.069, 39.330, 42.648, 45.970, 49.209, 52.509, 55.731, 58.970, 62.232,
      65.530, 68.833, 72.193, 75.570, 78.949, 82.370, 85.708, 89.033, 92.331, 95.668,
      99.029, 102.331, 105.691, 109.129, 112.733, 116.149, 119.630, 123.072, 126.529, 129.930,
      133.389, 136.853, 140.311, 143.733, 147.191, 150.754, 154.309, 157.830, 161.414, 164.891,
      168.371, 171.830, 175.349, 178.831, 182.270, 185.730, 189.151, 192.631, 196.152, 199.630,
      203.052, 206.552, 210.073, 213.531, 216.975, 220.475, 223.953, 227.474, 231.030, 234.670,
      238.931,
    ],
  },
  /* Stand By Me — Ben E. King (Play Along card ca-77, 2026-12-03; Jonathan: "definitely stand by me", and "stand by
     me is on the site already"). The RECORD, ONE file and no slow tier, like a built song (Jonathan, 2026-11-14: "the
     browser slows the one file"): the card's four stops are this file at 0.65 / 0.85 / 0.9 / 1, pitch held (ONE-FILE
     SPEEDS, app/cards.js; checks.mjs 1ak ONE-FILE TRACKS). The file is byte for byte the stored copy of his built song
     sb-standbyme (his Song builder Export of 2026-12-03: levelled to the cure, +5.39 dB, 192k, -0.9 cents), listed
     under an id of its own so that nothing the Song builder does to the built song (Edit, Unpublish, Delete, a new
     Import) can delete or replace the file this card plays, and so the built song stays on the Songs page (an audio id
     on SONG_FILES would take it off: bsKeep, app/builtsongs.js). PRIVATE (app/songfiles.js); never in audio/.
     The anchor and the beat map are his file's, exactly (song.anchor, song.barTimes: 88 downbeats, one per bar of
     the chart, as his Song builder export has them), 4/4 at 120. ONE MORE, the 89th: where bar 88 ends, 176.927 =
     174.921 plus his map's average bar ((174.921 - 0.401) / 87), the very line snippetWindow() extends to past the last
     listed downbeat, so the coded card ends bar 88 where the built song's card does (1bf wants the last bar's far edge
     listed; it is the site's own extension written down, not a new measurement). */
  'stand-by-me': {
    src:     'private:ben-e-king-stand-by-me-backing-g-120bpm-440hz-full',
    trackBpm: 120,
    feltBpm: 120,
    beatsPerBar: 4,
    durationSec: 177.528,
    anchor: 0.401,
    anchorVerified: true,
    barTimes: [
      0.401, 2.421, 4.401, 6.401, 8.401, 10.401, 12.381, 14.361, 16.381, 18.381,
      20.401, 22.401, 24.401, 26.401, 28.421, 30.401, 32.401, 34.381, 36.381, 38.361,
      40.361, 42.361, 44.381, 46.361, 48.401, 50.421, 52.421, 54.421, 56.441, 58.421,
      60.441, 62.441, 64.481, 66.501, 68.481, 70.501, 72.561, 74.521, 76.541, 78.561,
      80.581, 82.601, 84.601, 86.601, 88.601, 90.621, 92.621, 94.641, 96.661, 98.681,
      100.721, 102.721, 104.721, 106.741, 108.741, 110.761, 112.781, 114.781, 116.821, 118.821,
      120.821, 122.821, 124.841, 126.841, 128.861, 130.861, 132.901, 134.901, 136.901, 138.901,
      140.921, 142.941, 144.961, 146.941, 148.941, 150.941, 152.961, 154.961, 156.941, 158.941,
      160.961, 162.941, 164.921, 166.901, 168.921, 170.921, 172.941, 174.921, 176.927,
    ],
  },
  /* Bad Moon Rising — Creedence Clearwater Revival (Play Along card ca-78, 2026-12-03; Jonathan uploaded the record
     and a chord chart for Unit 4, and said "i'd prefer to make as few different tracks as possible in
     addition to original mp3"). The RECORD, ONE file and no slow tier, like 'stand-by-me' above (ONE-FILE SPEEDS, app/cards.js:
     this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js);
     never in audio/. The file: his upload, one gain to the cure (+1.86 dB, -12.51 LUFS), -1 dBFS ceiling, 192k CBR,
     48 kHz, nothing trimmed or stretched (made by tools/new-playalong.mjs --built's levelling, then named for the list).
     Tuning -5.7 cents from A=440 (tools/playalong-measure.py; left alone, under 10). It SOUNDS in D: the chart's
     "tuning down a whole step" is how the band fingered it, so the class's open D, A and G fit the record as it is.

     Counted in 4 at about 179 a minute (the steadiest pulse 179.45; this map's average 179.25), the A and G of each
     verse line two beats each. The record DRIFTS (the pulse's phase moves 48 ms across the song: playalong-measure.py
     says STOP for a grid), so it carries a BEAT MAP: librosa's beat tracker on the whole mix (397 beats), each beat
     snapped to the nearest onset peak within 40 ms, then smoothed by a straight-line fit over the nine beats around
     it; every 4th beat from the first is a downbeat; then the whole map moved 35 ms earlier, where
     tools/beat-audit.py's three bands put the record against it (-31 / -37 / -35 ms before; +4 / -3 / -7 ms after,
     0 counted lines, 97 of 100 bars measured). Which beat is 1 came from the chords: the A of every verse line
     and every chord of the chorus starts on a multiple of four beats from the first (chroma per beat). Bar 1 is the
     first loud D of the intro riff (0.425 s). Song map in these bars, from the chords and the voice-band strip: intro
     1-4, verse 1 5-20, chorus 21-28, verse 2 29-44, chorus 45-52, solo 53-68 (two verse lines, then the chorus),
     verse 3 69-84, chorus 85-92, outro 93-100 (the chorus once more; bar 100 is the last D, struck once and left to
     ring to the end of the file). The 101st entry, 134.321, is not a measured downbeat: bar 100's far edge, the last
     measured downbeat plus the average of the last eight bars (1.343 s), so the last chord has an end (1bf). */
  'bad-moon-rising': {
    src:     'private:creedence-clearwater-revival-bad-moon-rising-backing-d-179bpm-440hz-full',
    trackBpm: 179,
    feltBpm: 179,
    beatsPerBar: 4,
    durationSec: 138.12,
    anchor: 0.425,
    anchorVerified: true,
    barTimes: [
      0.425, 1.798, 3.169, 4.529, 5.876, 7.220, 8.564, 9.893, 11.220, 12.558,
      13.902, 15.239, 16.569, 17.904, 19.247, 20.586, 21.919, 23.253, 24.583, 25.909,
      27.232, 28.563, 29.906, 31.240, 32.575, 33.910, 35.243, 36.573, 37.906, 39.245,
      40.590, 41.931, 43.266, 44.603, 45.942, 47.277, 48.611, 49.950, 51.297, 52.637,
      53.968, 55.306, 56.651, 57.992, 59.331, 60.671, 62.018, 63.353, 64.689, 66.027,
      67.367, 68.697, 70.031, 71.370, 72.716, 74.059, 75.404, 76.752, 78.094, 79.430,
      80.752, 82.075, 83.402, 84.723, 86.053, 87.389, 88.725, 90.058, 91.388, 92.729,
      94.079, 95.418, 96.751, 98.090, 99.432, 100.767, 102.101, 103.443, 104.791, 106.129,
      107.468, 108.816, 110.167, 111.509, 112.844, 114.179, 115.524, 116.862, 118.201, 119.549,
      120.901, 122.235, 123.573, 124.914, 126.260, 127.595, 128.935, 130.282, 131.634, 132.978,
      134.321,
    ],
  },
  /* Highway to Hell — AC/DC (Play Along card ca-79, 2026-12-03; Jonathan uploaded the record and his chord
     chart, and asked: "transpose highway to hell up to A"). Until 2026-12-07 the RECORD, ONE file and no slow tier, like Stand By Me
     (ONE-FILE SPEEDS, app/cards.js: the card's four stops are this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs
     1ak ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/.
     THE PITCH. The band tuned down, so the chart names the shapes (A, D, G, E) while the record sounds lower, but not a
     whole half step: measured on the guitars (the stereo sides; spectral peaks over the whole song, a circular mean)
     the record sits about 50 cents above Ab at A = 440, a quarter tone under A (tools/playalong-measure.py reads -43
     cents from A on the whole mix, where the drums' own pitches pull it toward 0 in the verses). So the shift that
     lands it on A at 440 is +50 cents, not +100: rubberband (ffmpeg's filter, formants held, timing held), the same
     filter tools/new-playalong.mjs shifts with. On the copy: the guitars read +0.1 cents from A = 440, the whole mix
     +0.6 (playalong-measure.py); the onsets sit 1.2 to 1.5 ms from the upload's (the 40 s high-passed waveform check
     cannot be used across a 50-cent shift: it read -24 ms on a copy whose onsets moved under 2 ms); the same 9,937,955
     samples. Then one gain to the cure (-1.76 dB, tools/loudness.py's level and limiter), 192k constant bitrate, 48 kHz.
     The listed bytes (SONG_FILES) are the file as the project folder keeps it: it put a 5,822-byte ID3 tag (a
     provenance note) in front of the same audio frames when the file was saved there, and that is the file uploaded.
     THE BEAT MAP (a 1979 band with no click: about 112 a minute in the guitar-alone intro, 114 to 117 after). Bars 1-4,
     the guitar alone: fitted to the riff's sixteen hits (the pushes on the ands of 3 and 4), 111.8 a minute. From bar 5
     (9.648 s, the drums come in on beat 1): librosa's beat tracker on the whole mix, each beat snapped to the nearest
     onset (35 ms), then a robust straight-line fit over 13 beats; every fourth beat a downbeat. Which beat is 1 came
     from the chords: the riff's G and A, the E before each chorus and every chorus A land on it, each pushed in on the
     and of 4 the beat before. Bar 1 (1.054 s) is the first beat 1: the record opens with three A hits on the and of
     3, 4 and the and of 4 of a bar the file does not hold. The 100th entry, 205.935, is bar 99's far edge (the last A
     rings to 207.0 s). Counted in 4; trackBpm 116 is the average from bar 5 on. */
  /* THE GUITAR SWITCH AND THE SLOW FILES (Jonathan, 2026-12-07: "without rhythm guitar", then "can you do one slowed
     down version for the site without moises?" ... "not the slowest do the second slowest"). No longer one file: four,
     the usual two-tier shape. src = his Moises export of the A file with the rhythm guitar out (no re-pitch needed: its
     spectrum sits 0 cents from the record's, and it lines up with the record to the sample), re-encoded at 192k, 48 kHz
     like the record; srcFull = the record as before (its file and its bytes unchanged). The slow tier is 99 a minute,
     the old one-file stop 0.85 (98.6): the second-slowest stop is now the slow file at 1x (Slowest 79, Slower 99, Slow
     108, Normal 116; it was 75 / 99 / 104 / 116 on the one file). Both slow files made here, rubberband tempo=99/116
     (pitch held) from the 116 files, no Moises; the slow full mix under a -2 dBFS limiter ceiling (a ceiling, not a
     gain: the stretch pushed its peak to -0.8). Bar lines: the 116 grid scaled by 116/99, onsets within 5 ms of it on
     both slow files at six points (no fileOffset). LOUDNESS: one gain, none added (the record is already the song's
     level file at -12.5 LUFS); the rhythm-down mix is 4.4 LU under it (the rhythm guitar is most of the record), the
     slow full mix 1.5 LU under (the stretch), the slow rhythm-down 5.7 LU under: reported by 1bu, never a file gain. */
  'highway-to-hell': {
    src:         'private:ac-dc-highway-to-hell-backing-a-116bpm-440hz-rhythm-down',
    srcSlow:     'private:ac-dc-highway-to-hell-backing-a-99bpm-440hz-rhythm-down',
    srcFull:     'private:ac-dc-highway-to-hell-backing-a-116bpm-440hz-full',
    srcFullSlow: 'private:ac-dc-highway-to-hell-backing-a-99bpm-440hz-full',
    trackBpm: 116, trackBpmSlow: 99,
    feltBpm: 116,
    beatsPerBar: 4,
    durationSec: 207.096,
    anchor: 1.054,
    anchorVerified: true,
    barTimes: [
      1.054, 3.201, 5.349, 7.496, 9.648, 11.762, 13.869, 15.963, 18.054, 20.147,
      22.232, 24.321, 26.403, 28.491, 30.576, 32.655, 34.732, 36.805, 38.878, 40.953,
      43.035, 45.115, 47.193, 49.250, 51.299, 53.350, 55.400, 57.458, 59.507, 61.560,
      63.609, 65.665, 67.748, 69.857, 71.971, 74.064, 76.142, 78.213, 80.292, 82.382,
      84.468, 86.555, 88.631, 90.707, 92.781, 94.852, 96.922, 98.995, 101.064, 103.134,
      105.191, 107.259, 109.321, 111.390, 113.452, 115.513, 117.558, 119.622, 121.697, 123.783,
      125.861, 127.926, 129.975, 132.047, 134.106, 136.167, 138.224, 140.290, 142.349, 144.408,
      146.453, 148.507, 150.556, 152.611, 154.659, 156.714, 158.749, 160.794, 162.834, 164.881,
      166.947, 169.005, 171.053, 173.100, 175.144, 177.182, 179.186, 181.249, 183.279, 185.358,
      187.402, 189.461, 191.505, 193.554, 195.621, 197.682, 199.777, 201.836, 203.896, 205.935,
    ],
  },
  /* I Was Made For Lovin' You — KISS (Play Along card ca-88, 2026-12-08; Jonathan uploaded the record, a 3:58 single
     edit that fades out, and his chord chart). The RECORD, ONE file and no slow tier, like 'stand-by-me' and
     'bad-moon-rising' (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/.
     THE PITCH. tools/playalong-measure.py reads the record -39.6 cents from A = 440: E minor a little under a quarter
     tone flat. The copy is shifted +39.6 cents (rubberband, formants held, timing held: 3.4 ms; the "cents" shift of
     tools/new-playalong.mjs --built) and reads -4.6 cents, so the class's open Em and Am fit it. Then one gain to the
     cure (-0.59 dB, -12.60 LUFS), -1 dBFS ceiling, 192k CBR, 48 kHz, stereo, nothing trimmed or stretched. The listed
     bytes are the file as the project folder keeps it (a provenance tag in front of the same audio frames).
     THE BEAT MAP. Counted in 4 at about 128 a minute (this map's average 128.18). The record DRIFTS (against a straight
     grid the bar lines wander up to 128 ms; playalong-measure.py says STOP for a grid), so it carries a BEAT MAP:
     librosa's beat tracker on the whole mix (503 beats), each beat snapped to the nearest onset peak within 35 ms, then
     smoothed by a robust straight-line fit over the nine beats around it; every 4th beat from the first is a
     downbeat; then the whole map moved 31 ms earlier, where tools/beat-audit.py's three bands put the record against
     it (-24 / -33 / -36 ms before; +7 / -2 / -5 ms after, 0 counted lines, 121 of 125 bars measured, bars 90-93
     cannot tell: the end of the bridge). Bar 1 (1.144 s) is the first sound of the file (1.15 s of silence before it). Which beat is 1 came from
     the chords: every G and Bm of the verses and every C of the bridge starts on a multiple of four beats from it
     (chroma per beat). Song map in these bars: intro 1-18 (Em, then four 4-bar lines), verse 1 19-34, chorus 35-42,
     verse 2 43-58, chorus 59-74, bridge 75-91, interlude 92-99, chorus 100-123, Em 124-125 as the record fades. The
     126th entry is bar 125's far edge (a measured downbeat, 1bf); the file runs on to 238.2 s in the fade. */
  'i-was-made-for-lovin-you': {
    src:     'private:kiss-i-was-made-for-lovin-you-backing-em-128bpm-440hz-full',
    trackBpm: 128,
    feltBpm: 128,
    beatsPerBar: 4,
    durationSec: 238.176,
    anchor: 1.144,
    anchorVerified: true,
    barTimes: [
      1.144, 3.028, 4.905, 6.776, 8.655, 10.534, 12.411, 14.283, 16.161, 18.038,
      19.918, 21.794, 23.669, 25.542, 27.412, 29.278, 31.147, 33.023, 34.905, 36.779,
      38.655, 40.524, 42.402, 44.280, 46.152, 48.027, 49.901, 51.780, 53.652, 55.524,
      57.397, 59.273, 61.147, 63.014, 64.884, 66.766, 68.638, 70.518, 72.396, 74.265,
      76.134, 78.009, 79.891, 81.766, 83.638, 85.511, 87.386, 89.260, 91.136, 93.010,
      94.882, 96.758, 98.631, 100.509, 102.382, 104.251, 106.123, 107.988, 109.851, 111.721,
      113.588, 115.465, 117.339, 119.210, 121.082, 122.955, 124.829, 126.700, 128.577, 130.450,
      132.319, 134.188, 136.062, 137.933, 139.811, 141.679, 143.553, 145.425, 147.296, 149.169,
      151.041, 152.914, 154.784, 156.653, 158.521, 160.392, 162.262, 164.130, 166.001, 167.874,
      169.749, 171.630, 173.512, 175.385, 177.261, 179.134, 181.001, 182.870, 184.744, 186.614,
      188.488, 190.358, 192.224, 194.093, 195.962, 197.833, 199.706, 201.566, 203.417, 205.286,
      207.154, 209.025, 210.895, 212.764, 214.630, 216.499, 218.373, 220.241, 222.104, 223.977,
      225.853, 227.712, 229.573, 231.449, 233.321, 235.195,
    ],
  },
  /* Ain't No Sunshine — Bill Withers (Play Along card ca-89, 2026-12-10; Jonathan uploaded the record, 2:06, and his
     chord chart, for Unit 4). The RECORD, ONE file and no slow tier, like 'i-was-made-for-lovin-you' (ONE-FILE SPEEDS,
     app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak ONE_FILE_CODED_TRACKS). PRIVATE
     (app/songfiles.js); never in audio/.
     THE PITCH. tools/playalong-measure.py reads the record -0.6 cents from A = 440: no shift. One gain to the cure
     (+4.05 dB, -12.55 LUFS), -1 dBFS ceiling, 192k CBR, 48 kHz, stereo, nothing trimmed or stretched (the levelling of
     tools/new-playalong.mjs --built). The listed bytes are the file as the project folder keeps it (a provenance tag
     in front of the same audio frames).
     THE BEAT MAP. Counted in 4 at about 78 a minute. The record DRIFTS (against a straight grid the beat wanders up to
     52 ms; playalong-measure.py says STOP for a grid), so it carries a BEAT MAP: librosa's beat tracker on the whole
     mix (151 beats), each beat snapped to the nearest onset peak within 35 ms, then smoothed by a robust straight-line
     fit over the nine beats around it; every 4th beat from the fourth (3.04 s) is a downbeat; then the whole map moved
     25 ms earlier, where tools/beat-audit.py's bands put the record against it. WHICH BEAT IS 1 came from the BASS
     (Jonathan, 2026-12-10: "the dot is off ... take a listen to the bass"; the first map, from chroma per beat, put
     every bar line and chord one beat late). The bass, read note by note (pyin under 180 Hz, per eighth), plays
     A A E G in each "Am Em G" bar and walks C, D into every Em and G, G# back into Am on beat 4, so it changes root on
     that beat 1. The three beats before bar 1 (0.60, 1.40, 2.21 s on the beat map) are the sung pickup "Ain't no
     sunshine when she's" (the file is silent before 0.55 s): pickupBeats / pickupAt (A SUNG PICKUP, app/cards.js), so a
     start at bar 1 counts in "1, 2, 3, 4, 1" and the record comes in on those words (Jonathan, 2026-12-11: they were
     cut off). The card's bar 1 is "gone". Song map in these bars: verse 1 1-7, verse 2 8-15, bridge 16-23 (the "I know" bars),
     verse 3 24-31, outro 32-38. Bar 38 (116.3 s) is the band's last Am, left to ring; the record's beats end there,
     so its far edge (the 39th entry) carries the last bars' beat on. */
  'aint-no-sunshine': {
    src:     'private:bill-withers-aint-no-sunshine-backing-am-78bpm-440hz-full',
    trackBpm: 78,
    feltBpm: 78,
    beatsPerBar: 4,
    durationSec: 126.456,
    anchor: 3.019,
    anchorVerified: true,
    pickupBeats: 3,
    pickupAt: 0.600,
    barTimes: [
      3.019, 6.202, 9.412, 12.641, 15.799, 18.938, 22.120, 25.322, 28.499, 31.634,
      34.730, 37.810, 40.891, 43.966, 47.056, 50.133, 53.185, 56.197, 59.192, 62.177,
      65.159, 68.128, 71.122, 74.120, 77.139, 80.146, 83.163, 86.174, 89.173, 92.170,
      95.191, 98.210, 101.218, 104.225, 107.237, 110.245, 113.258, 116.275, 119.289,
    ],
  },
  /* Just Like Heaven — The Cure (Play Along card ca-90, 2026-12-12; Jonathan uploaded the record, 3:20, his chord chart
     and two tabs, for Unit 4). The RECORD, ONE file and no slow tier, like 'aint-no-sunshine' (ONE-FILE SPEEDS,
     app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak ONE_FILE_CODED_TRACKS). PRIVATE
     (app/songfiles.js); never in audio/.
     THE PITCH. tools/playalong-measure.py reads the record +3.9 cents from A = 440: no shift. One gain to the cure
     (+1.15 dB, -12.50 LUFS), -1 dBFS ceiling, 192k CBR, 48 kHz, stereo, nothing trimmed or stretched (the levelling of
     tools/new-playalong.mjs --built).
     THE BEAT MAP. Counted in 4 at about 151 a minute. The record drifts (85 ms against a straight grid), so it carries
     a BEAT MAP: librosa's beat tracker on the whole mix (476 beats), every 4th beat a bar line; the first four bar
     lines carried back from the next beats (the drums alone open the record). WHICH BEAT IS 1 came from the BASS (the
     lesson of 'aint-no-sunshine'): the bass changes root on beat 1 of every bar, A, E, B, D, from 0.84 s on. Past
     189.5 s the tracker loses the last chord's ring, so the last bars carry the song's beat (0.398 s) on. Then the
     whole map moved 27 ms earlier, where tools/beat-audit.py's bands put the record against it.
     THE FORM. The record is the single edit: it opens one bar into the album tab and leaves out the interlude's
     climb and last riff lap (album tab bars 58-65). Song map in card bars (checked against the singing with Whisper):
     intro 1-31 (the riff from bar 17), verse 1 32-48 ("Show me" on the D of bar 32), interlude 49-56, verse 2 57-72,
     chorus 73-82, piano solo 83-98, verse 3 99-114, last chorus 115-122 (the last D, "heaven", at bar 121). */
  'just-like-heaven': {
    src:     'private:the-cure-just-like-heaven-backing-a-151bpm-440hz-full',
    trackBpm: 151,
    feltBpm: 151,
    beatsPerBar: 4,
    durationSec: 199.968,
    anchor: 0.814,
    anchorVerified: true,
    barTimes: [
      0.814, 2.376, 3.940, 5.507, 7.080, 8.646, 10.207, 11.762, 13.319, 14.878,
      16.444, 18.014, 19.585, 21.156, 22.722, 24.288, 25.866, 27.445, 29.015, 30.587,
      32.161, 33.734, 35.307, 36.880, 38.448, 40.014, 41.592, 43.163, 44.744, 46.326,
      47.908, 49.496, 51.083, 52.663, 54.242, 55.827, 57.409, 58.989, 60.572, 62.151,
      63.723, 65.301, 66.893, 68.489, 70.083, 71.671, 73.259, 74.844, 76.436, 78.032,
      79.626, 81.221, 82.811, 84.401, 85.990, 87.583, 89.178, 90.769, 92.363, 93.960,
      95.557, 97.151, 98.744, 100.337, 101.931, 103.521, 105.121, 106.715, 108.320, 109.914,
      111.501, 113.086, 114.685, 116.278, 117.875, 119.471, 121.065, 122.656, 124.256, 125.859,
      127.462, 129.072, 130.679, 132.279, 133.880, 135.482, 137.087, 138.692, 140.300, 141.902,
      143.499, 145.096, 146.696, 148.297, 149.902, 151.504, 153.106, 154.708, 156.307, 157.901,
      159.492, 161.090, 162.692, 164.297, 165.905, 167.514, 169.119, 170.718, 172.323, 173.929,
      175.543, 177.153, 178.762, 180.356, 181.949, 183.536, 185.134, 186.731, 188.322, 189.901,
      191.493, 193.084, 194.675,
    ],
  },
  /* MAGGOT BRAIN (ca-93, 2026-12-14). Funkadelic's record from 0:30 (Jonathan's file), AS RECORDED: about 28 cents under A = 440 and NOT
     shifted (the first copy's +28.3 cents rubberband shift sounded bad and "sped up" to Jonathan, 2026-12-14). Cut after the first ~4 minutes (his "maybe the first 3 or 4") with a 3.7 s fade, one private file levelled to the
     cure. 6/4 (his tab: quarter = 135), 6 beats a bar, the 8-bar loop Em Em D D Bm Bm C C all the way. THE BEAT MAP: the
     record drifts (playalong-measure STEADY 198 ms), so every beat was placed by a search that looks for the
     arpeggio's own next note (the pitch his tab gives for that beat) near a librosa beat; 213 of 216 bars of the
     whole record score higher where they are than one beat either way. Bar 1 = the first Em after four pickup beats.
     Song map: intro 1-16 (rhythm guitar alone), solo 1 17-48 (the official tab's Solo 1 starts at bar 17 too),
     solo 2 49-88. Measured 130.8 a minute on average. */
  'maggot-brain': {
    src:     'private:funkadelic-maggot-brain-backing-em-131bpm-433hz-full',
    trackBpm: 131,
    feltBpm: 131,
    beatsPerBar: 6,
    durationSec: 248.064,
    anchor: 1.765,
    anchorVerified: true,
    barTimes: [
      1.765, 4.734, 7.577, 10.399, 13.083, 15.763, 18.490, 21.205, 23.925, 26.633,
      29.312, 31.991, 34.621, 37.336, 40.073, 42.801, 45.483, 48.206, 50.956, 53.780,
      56.457, 59.191, 62.022, 64.832, 67.625, 70.496, 73.316, 76.099, 78.898, 81.719,
      84.508, 87.328, 90.165, 93.014, 95.781, 98.634, 101.490, 104.326, 107.086, 109.857,
      112.584, 115.428, 118.132, 120.867, 123.498, 126.297, 128.994, 131.807, 134.495, 137.262,
      140.028, 142.824, 145.553, 148.336, 150.996, 153.726, 156.427, 159.120, 161.834, 164.590,
      167.368, 170.108, 172.904, 175.664, 178.422, 181.234, 183.997, 186.687, 189.459, 192.202,
      194.880, 197.645, 200.384, 203.170, 205.897, 208.636, 211.357, 214.130, 216.833, 219.613,
      222.303, 225.084, 227.785, 230.563, 233.253, 235.914, 238.662, 241.350, 244.014,
    ],
  },
  /* MIDDLE OF THE ROAD (ca-94, 2026-12-16). The Pretenders' record as Jonathan exported it (4:15, "D major-167bpm-440hz"),
     levelled to the cure (+1.79 dB), ONE private file, no slow tier (ONE-FILE SPEEDS, app/cards.js). playalong-measure:
     +4.8 cents (left), a steady 166.756 a minute (STEADY within 19 ms, no beat map), 4/4. WHICH BEAT IS 1 came from the
     BASS: it plays A on 1 and G on 3 of every "A G" bar (D on 1, C on 3 of every "D C" bar), so the bar starts two
     pulses after the measure tool's pick; the guitar part (his tab) stabs each chord on beats 2 and 4. Bar 1 = the
     first beat 1 (0.987 s); his tab's bar N is the record's bar N - 1. Song map (card bars): intro 1-8 (the band's
     A G E riff in 5-8), main theme 9-17, verse 1 18-32, chorus 33-41, main theme 42-46, verse 2 47-61, chorus 62-70,
     solo 71-103, bridge 104-120 (the counted "One ... Six"), verse 3 121-132, chorus 133-140, outro 141-173. */
  'middle-of-the-road': {
    src:     'private:pretenders-middle-of-the-road-backing-a-167bpm-440hz-full',
    trackBpm: 167,
    feltBpm: 166.7565,
    beatsPerBar: 4,
    durationSec: 255.765,
    anchor: 0.987,
    anchorVerified: true,   // tools/beat-audit.py 2026-12-16: nothing listed; stage 2 185 half bars agree, 3 disagree
  },
  /* Everlong — Foo Fighters (ca-95, 2026-12-17; Jonathan uploaded the record). The RECORD, ONE file and no slow
     tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 188 bar lines, the
     largest gap from a steady grid 80.7 ms; beat 1 from the bass). */
  'everlong': {
    src:     'private:foo-fighters-everlong-backing-b-158bpm-440hz-full',
    trackBpm: 158,
    feltBpm: 158,
    beatsPerBar: 4,
    durationSec: 291.312,
    anchor: 4.005,
    anchorVerified: true,
    barTimes: [
      4.005, 5.510, 7.034, 8.559, 10.076, 11.586, 13.111, 14.620, 16.137, 17.661,
      19.183, 20.703, 22.220, 23.737, 25.261, 26.786, 28.302, 29.816, 31.337, 32.854,
      34.373, 35.890, 37.408, 38.925, 40.442, 41.957, 43.476, 44.998, 46.521, 48.039,
      49.553, 51.076, 52.593, 54.115, 55.636, 57.155, 58.678, 60.196, 61.712, 63.230,
      64.748, 66.268, 67.785, 69.303, 70.823, 72.341, 73.857, 75.378, 76.900, 78.420,
      79.935, 81.454, 82.972, 84.485, 86.005, 87.531, 89.043, 90.559, 92.082, 93.597,
      95.111, 96.633, 98.155, 99.678, 101.197, 102.714, 104.224, 105.744, 107.260, 108.785,
      110.302, 111.828, 113.348, 114.872, 116.381, 117.907, 119.418, 120.935, 122.461, 123.983,
      125.501, 127.020, 128.539, 130.057, 131.575, 133.090, 134.606, 136.123, 137.638, 139.159,
      140.679, 142.200, 143.714, 145.231, 146.751, 148.272, 149.793, 151.314, 152.832, 154.345,
      155.866, 157.387, 158.903, 160.417, 161.941, 163.463, 164.981, 166.497, 168.019, 169.535,
      171.054, 172.577, 174.096, 175.612, 177.133, 178.652, 180.172, 181.681, 183.202, 184.728,
      186.257, 187.753, 189.258, 190.787, 192.326, 193.847, 195.361, 196.877, 198.400, 199.923,
      201.440, 202.952, 204.468, 205.994, 207.515, 209.031, 210.544, 212.057, 213.573, 215.096,
      216.622, 218.144, 219.662, 221.172, 222.683, 224.210, 225.736, 227.251, 228.768, 230.289,
      231.809, 233.326, 234.846, 236.357, 237.878, 239.409, 240.937, 242.453, 243.953, 245.464,
      246.962, 248.443, 249.925, 251.429, 252.945, 254.477, 255.996, 257.511, 259.034, 260.545,
      262.055, 263.578, 265.099, 266.621, 268.136, 269.657, 271.181, 272.699, 274.218, 275.733,
      277.248, 278.772, 280.308, 281.851, 283.379, 284.906, 286.433, 287.961,
    ],
  },
  /* Island in the Sun — Weezer (ca-96, 2026-12-17; Jonathan uploaded the record). The RECORD, ONE file and no
     slow tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 96 bar lines, the largest
     gap from a steady grid 15.3 ms; beat 1 from the bass). */
  'island-in-the-sun': {
    src:     'private:weezer-island-in-the-sun-backing-d-115bpm-440hz-full',
    trackBpm: 115,
    feltBpm: 115,
    beatsPerBar: 4,
    durationSec: 200.232,
    anchor: 1.140,
    anchorVerified: true,
    barTimes: [
      1.140, 3.255, 5.338, 7.424, 9.518, 11.611, 13.706, 15.799, 17.891, 19.987,
      22.083, 24.176, 26.267, 28.362, 30.457, 32.552, 34.647, 36.742, 38.835, 40.929,
      43.023, 45.115, 47.209, 49.305, 51.396, 53.487, 55.576, 57.671, 59.766, 61.862,
      63.957, 66.049, 68.143, 70.237, 72.329, 74.424, 76.523, 78.616, 80.706, 82.801,
      84.896, 86.991, 89.085, 91.178, 93.271, 95.367, 97.463, 99.553, 101.649, 103.742,
      105.833, 107.928, 110.020, 112.110, 114.201, 116.295, 118.388, 120.485, 122.579, 124.673,
      126.766, 128.858, 130.953, 133.049, 135.144, 137.239, 139.333, 141.426, 143.519, 145.611,
      147.705, 149.797, 151.896, 153.995, 156.086, 158.178, 160.273, 162.367, 164.459, 166.553,
      168.637, 170.730, 172.827, 174.922, 177.014, 179.108, 181.203, 183.296, 185.389, 187.486,
      189.578, 191.670, 193.764, 195.855, 197.947, 200.039,
    ],
  },
  /* Francés Limón — Los Enanitos Verdes (ca-97, 2026-12-17; Jonathan uploaded the record). The RECORD, ONE file
     and no slow tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs
     1ak ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 164 bar lines, the
     largest gap from a steady grid 414.7 ms; beat 1 from the bass). */
  'frances-limon': {
    src:     'private:los-enanitos-verdes-frances-limon-backing-b7-126bpm-440hz-full',
    trackBpm: 126,
    feltBpm: 126,
    beatsPerBar: 4,
    durationSec: 317.376,
    anchor: 0.556,
    anchorVerified: true,
    barTimes: [
      0.556, 2.456, 4.359, 6.263, 8.167, 10.070, 11.979, 13.877, 15.778, 17.681,
      19.583, 21.489, 23.394, 25.299, 27.203, 29.110, 31.012, 32.914, 34.816, 36.721,
      38.626, 40.539, 42.445, 44.349, 46.252, 48.154, 50.060, 51.964, 53.869, 55.776,
      57.681, 59.581, 61.481, 63.385, 65.286, 67.196, 69.106, 71.013, 72.913, 74.813,
      76.725, 78.640, 80.541, 82.445, 84.352, 86.256, 88.158, 90.066, 91.969, 93.877,
      95.784, 97.684, 99.585, 101.491, 103.397, 105.296, 107.192, 109.103, 111.021, 112.929,
      114.829, 116.729, 118.631, 120.535, 122.444, 124.349, 126.255, 128.164, 130.067, 131.969,
      133.871, 135.766, 137.667, 139.584, 141.499, 143.401, 145.305, 147.213, 149.116, 151.023,
      152.924, 154.824, 156.732, 158.640, 160.543, 162.443, 164.340, 166.243, 168.150, 170.056,
      171.959, 173.865, 175.775, 177.686, 179.588, 181.492, 183.394, 185.297, 187.199, 189.106,
      191.010, 192.913, 194.812, 196.719, 198.638, 200.551, 202.457, 204.360, 206.267, 208.169,
      210.072, 211.971, 213.878, 215.778, 217.681, 219.577, 221.487, 223.394, 225.302, 227.201,
      229.093, 230.997, 232.913, 234.825, 236.724, 238.622, 240.526, 242.433, 244.344, 246.253,
      248.159, 250.070, 251.971, 253.869, 255.772, 257.680, 259.580, 261.485, 263.393, 265.292,
      267.197, 269.108, 271.014, 272.927, 274.833, 276.724, 278.621, 280.533, 282.445, 284.349,
      286.248, 288.151, 290.013, 291.858, 293.713, 295.613, 297.541, 299.419, 301.238, 303.096,
      304.954, 306.812, 308.670, 310.527,
    ],
  },
  /* Intro — Junior H (ca-98, 2026-12-17; Jonathan uploaded the record). The RECORD, ONE file and no slow tier
     (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 139 bar lines, the
     largest gap from a steady grid 38.2 ms; beat 1 from the bass; 6/8: six tracked eighths a bar, counted as
     two big beats). */
  'intro': {
    src:     'private:junior-h-intro-backing-gm-210bpm-440hz-full',
    trackBpm: 210,
    feltBpm: 210 / 3,
    beatsPerBar: 2,
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 240.504,
    anchor: 0.589,
    anchorVerified: true,
    barTimes: [
      0.589, 2.315, 4.033, 5.744, 7.437, 9.167, 10.882, 12.601, 14.334, 16.044,
      17.738, 19.451, 21.156, 22.878, 24.604, 26.312, 28.018, 29.738, 31.462, 33.170,
      34.870, 36.576, 38.288, 40.002, 41.725, 43.450, 45.155, 46.871, 48.584, 50.308,
      52.018, 53.710, 55.428, 57.153, 58.869, 60.577, 62.294, 64.007, 65.729, 67.429,
      69.157, 70.888, 72.591, 74.287, 76.011, 77.732, 79.450, 81.167, 82.884, 84.599,
      86.314, 88.020, 89.729, 91.439, 93.156, 94.865, 96.574, 98.295, 100.020, 101.728,
      103.438, 105.148, 106.857, 108.567, 110.280, 112.001, 113.725, 115.451, 117.166, 118.888,
      120.598, 122.298, 124.007, 125.731, 127.453, 129.154, 130.870, 132.605, 134.302, 135.999,
      137.704, 139.427, 141.150, 142.868, 144.587, 146.292, 148.015, 149.723, 151.430, 153.156,
      154.864, 156.575, 158.291, 160.028, 161.740, 163.428, 165.152, 166.869, 168.588, 170.291,
      172.004, 173.735, 175.454, 177.162, 178.874, 180.594, 182.315, 183.996, 185.701, 187.443,
      189.169, 190.886, 192.582, 194.293, 196.014, 197.700, 199.409, 201.131, 202.867, 204.579,
      206.304, 208.003, 209.706, 211.419, 213.148, 214.884, 216.595, 218.288, 220.010, 221.719,
      223.438, 225.143, 226.865, 228.580, 230.289, 232.015, 233.740, 235.464, 237.189,
    ],
  },
  /* Let's Go — Stuck in the Sound (ca-99, 2026-12-17; Jonathan uploaded the record). The RECORD, ONE file and
     no slow tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 78 bar lines, the largest
     gap from a steady grid 54.2 ms; beat 1 from the bass). */
  'lets-go': {
    src:     'private:stuck-in-the-sound-lets-go-backing-d-89bpm-440hz-full',
    trackBpm: 89,
    feltBpm: 89,
    beatsPerBar: 4,
    durationSec: 214.872,
    anchor: 0.134,
    anchorVerified: true,
    barTimes: [
      0.134, 2.825, 5.512, 8.194, 10.857, 13.518, 16.187, 18.862, 21.548, 24.244,
      26.954, 29.639, 32.309, 34.989, 37.680, 40.353, 43.034, 45.737, 48.445, 51.128,
      53.790, 56.458, 59.136, 61.825, 64.509, 67.169, 69.833, 72.532, 75.211, 77.888,
      80.565, 83.273, 85.975, 88.651, 91.327, 94.018, 96.694, 99.369, 102.031, 104.711,
      107.410, 110.102, 112.785, 115.467, 118.145, 120.824, 123.512, 126.203, 128.888, 131.559,
      134.226, 136.913, 139.604, 142.292, 144.970, 147.643, 150.327, 153.020, 155.704, 158.383,
      161.064, 163.740, 166.410, 169.097, 171.785, 174.452, 177.110, 179.783, 182.464, 185.147,
      187.874, 190.608, 193.293, 195.957, 198.619, 201.276, 203.946, 206.615,
    ],
  },
  /* Iris — Goo Goo Dolls (ca-100, 2026-12-18; Jonathan uploaded the record). The RECORD, ONE file and no slow
     tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 90 bar lines, the largest
     gap from a steady grid 965.5 ms; beat 1 from the bass; 6/8: six tracked eighths a bar, counted as two big
     beats). */
  'iris': {
    src:     'private:goo-goo-dolls-iris-backing-g-155bpm-440hz-full',
    trackBpm: 155,
    feltBpm: 155 / 3,
    beatsPerBar: 2,
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 215.616,
    anchor: 1.148,
    anchorVerified: true,
    barTimes: [
      1.148, 3.475, 5.801, 8.140, 10.478, 12.817, 15.133, 17.463, 19.809, 22.142,
      24.477, 26.813, 29.159, 31.473, 33.810, 36.134, 38.476, 40.806, 43.147, 45.474,
      47.814, 50.137, 52.509, 54.881, 57.254, 59.612, 61.979, 64.347, 66.721, 69.031,
      71.379, 73.722, 76.066, 78.430, 80.785, 83.141, 85.508, 87.882, 90.262, 92.661,
      95.038, 97.417, 99.796, 102.202, 104.576, 106.947, 109.305, 111.697, 114.046, 116.412,
      118.722, 120.974, 123.240, 125.443, 127.676, 129.928, 132.141, 134.358, 136.579, 138.796,
      141.007, 143.214, 145.408, 147.735, 150.061, 152.387, 154.714, 157.040, 159.367, 161.693,
      164.019, 166.346, 168.672, 170.999, 173.325, 175.652, 177.978, 180.269, 182.564, 184.847,
      187.167, 189.500, 191.817, 194.094, 196.404, 198.705, 201.032, 203.381, 205.695, 208.027,
    ],
  },
  /* Wayfaring Stranger — Return to Normal (ca-102, 2026-12-25; a CC BY-NC 4.0 recording from the Free Music Archive). The RECORD, ONE
     file and no slow tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held;
     checks.mjs 1ak ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by
     tools/new-playalong.mjs (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of
     115 bar lines, the largest gap from a steady grid 22.5 ms; beat 1 from the bass). */
  'wayfaring-stranger': {
    src:     'private:return-to-normal-wayfaring-stranger-backing-am-100bpm-440hz-full',
    trackBpm: 100,
    feltBpm: 100,
    beatsPerBar: 4,
    durationSec: 279.693,
    anchor: 2.221,
    anchorVerified: true,
    pickupBeats: 3,
    pickupAt: 0.421,
    barTimes: [
      2.221, 4.620, 7.024, 9.418, 11.817, 14.215, 16.620, 18.993, 21.418, 23.815,
      26.221, 28.627, 31.027, 33.409, 35.812, 38.206, 40.611, 43.033, 45.431, 47.803,
      50.202, 52.608, 55.019, 57.421, 59.821, 62.221, 64.619, 67.016, 69.429, 71.809,
      74.196, 76.603, 79.012, 81.414, 83.802, 86.195, 88.602, 91.014, 93.412, 95.809,
      98.197, 100.602, 102.993, 105.393, 107.813, 110.219, 112.613, 115.023, 117.420, 119.821,
      122.214, 124.609, 127.013, 129.417, 131.811, 134.212, 136.622, 139.019, 141.411, 143.811,
      146.217, 148.620, 151.027, 153.418, 155.814, 158.224, 160.624, 163.015, 165.433, 167.825,
      170.215, 172.609, 175.018, 177.423, 179.831, 182.208, 184.609, 187.009, 189.421, 191.821,
      194.223, 196.616, 199.012, 201.411, 203.826, 206.222, 208.622, 211.015, 213.401, 215.817,
      218.221, 220.613, 223.018, 225.419, 227.810, 230.212, 232.612, 235.021, 237.428, 239.831,
      242.217, 244.611, 247.008, 249.405, 251.792, 254.202, 256.611, 258.998, 261.397, 263.814,
      266.211, 268.612, 271.009, 273.417, 275.821,
    ],
  },
  /* Las Noches — Junior H (ca-103, 2026-12-25; Jonathan uploaded the record). The RECORD, ONE file and no slow
     tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak
     ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs
     (spec v2). Measured by tools/song-build.mjs (tools/song-analyze.py: a beat map of 147 bar lines, the
     largest gap from a steady grid 91.9 ms; beat 1 from the bass; 6/8: six tracked eighths a bar, counted as
     two big beats). THE PITCH: Jonathan asked for it a whole step down (2026-12-25): his mp3, rubberband -200
     cents, formants held, timing untouched, then measured; his Moises chart (key A) moved down the same step.
     THE CHORDS: one 8-bar loop, Am Bm C Bm, two bars each, bars 1 to 146: the chroma and the bass of each bar
     with the vocals taken out put no change on the bar before its downbeat, so the builder's early changes (a
     bass walk) were laid back on the bar lines. */
  'las-noches': {
    src:     'private:junior-h-las-noches-backing-g-234bpm-440hz-full',
    trackBpm: 234,
    feltBpm: 234 / 3,
    beatsPerBar: 2,
    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX
    durationSec: 226.368,
    anchor: 0.231,
    anchorVerified: true,
    barTimes: [
      0.231, 1.811, 3.345, 4.889, 6.429, 7.934, 9.452, 11.030, 12.577, 14.083,
      15.623, 17.167, 18.697, 20.231, 21.771, 23.305, 24.818, 26.358, 27.909, 29.474,
      31.017, 32.529, 34.055, 35.574, 37.102, 38.648, 40.206, 41.744, 43.273, 44.808,
      46.344, 47.904, 49.466, 51.010, 52.522, 54.037, 55.567, 57.126, 58.688, 60.213,
      61.746, 63.286, 64.847, 66.376, 67.898, 69.433, 70.977, 72.517, 74.058, 75.594,
      77.147, 78.689, 80.243, 81.769, 83.307, 84.834, 86.364, 87.908, 89.443, 90.997,
      92.557, 94.066, 95.585, 97.129, 98.681, 100.229, 101.758, 103.277, 104.807, 106.365,
      107.925, 109.458, 110.997, 112.536, 114.075, 115.603, 117.143, 118.680, 120.187, 121.705,
      123.286, 124.849, 126.368, 127.902, 129.454, 131.020, 132.560, 134.049, 135.583, 137.116,
      138.666, 140.207, 141.745, 143.274, 144.822, 146.366, 147.916, 149.462, 150.993, 152.512,
      154.040, 155.586, 157.135, 158.702, 160.236, 161.754, 163.303, 164.830, 166.361, 167.924,
      169.446, 170.967, 172.520, 174.064, 175.591, 177.139, 178.681, 180.200, 181.722, 183.283,
      184.825, 186.380, 187.918, 189.434, 190.958, 192.532, 194.063, 195.598, 197.137, 198.664,
      200.207, 201.748, 203.289, 204.834, 206.370, 207.902, 209.438, 210.987, 212.527, 214.065,
      215.618, 217.150, 218.680, 220.226, 221.791, 223.356, 224.921,
    ],
  },
};
/* Does this track have a full mix at all? Both tiers or neither — the toggle
   has to survive the Slow button. */
function snippetHasFull(tr){ return !!(tr && tr.srcFull && tr.srcFullSlow); }
/* Where a snippet's window falls in whichever tempo tier is playing.
   Everything downstream (the loop, the bar dots, the tier switch) reads the
   window from here so there is one copy of the bar arithmetic. */
/* Which of a track's four paths plays for this tier and Guitar state: the same
   rule as snippetSrc() (which 1dx pins as it is), so the window is timed on
   the file that plays. */
function snipFileKey(tr, slow, guitar){
  if(guitar && snippetHasFull(tr)) return slow ? 'srcFullSlow' : 'srcFull';
  return slow && tr.srcSlow ? 'srcSlow' : 'src';
}
/* PER-FILE OFFSETS (see fileOffset on "the cure"): seconds of that file added
   to every bar line of it. Absent field or key = 0, which is every track but
   one. */
function snipFileOffset(tr, slow, guitar){
  const o = tr.fileOffset, v = o ? o[snipFileKey(tr, slow, guitar)] : 0;
  return typeof v === 'number' && isFinite(v) ? v : 0;
}
/* ?snipcal=1&mapshift=<ms> (app/boot.js): moves the WHOLE map of the track
   being played, as if `anchor` (and every barTimes entry) were that much
   later, in fast-file ms; the slow files move by it scaled like everything
   else. Absent = 0. The number Jonathan settles on is what gets added to
   anchor. */
function snipMapShift(){ return typeof window.__snipMapShift === 'number' ? window.__snipMapShift : 0; }
/* `guitar`: the Guitar state of the file being timed (as passed to
   snippetSrc) — the window is per FILE, because a track may give its files
   different offsets (snipFileOffset). Every caller passes it. */
function snippetWindow(tr, spec, slow, guitar){
  const scale = (slow && tr.srcSlow) ? (tr.trackBpm / tr.trackBpmSlow) : 1;   // a one-file track (no srcSlow) has one clock
  const off = snipFileOffset(tr, slow, guitar) + snipMapShift() * scale;
  const from = Math.max(1, spec.fromBar), n = Math.max(1, spec.bars);
  /* `edges` holds the n+1 bar lines of the window. A steady-grid track
     spaces them evenly; a live-band track (barTimes) reads each one off its
     beat map, so the bars inside one window can differ in length. Past the
     last measured downbeat it extends at the average bar — 1ak refuses a
     window that gets there, so that is only a guard. */
  let edges;
  if(Array.isArray(tr.barTimes) && tr.barTimes.length > 1){
    const bt = tr.barTimes, last = bt.length - 1;
    const avg = (bt[last] - bt[0]) / last;
    const at = i => (i <= last ? bt[i] : bt[last] + (i - last) * avg) * scale + off;
    edges = Array.from({ length: n + 1 }, (_, k) => at(from - 1 + k));
  } else {
    const bar = (tr.beatsPerBar * 60 / tr.feltBpm) * scale;
    const start = (tr.anchor * scale) + off + (from - 1) * bar;
    edges = Array.from({ length: n + 1 }, (_, k) => start + k * bar);
  }
  const start = edges[0], end = edges[n];
  return { start, end, bar: (end - start) / n, edges };
}
/* Position inside a window in BARS (fractional), and back again. Every
   reader of the window goes through these two, so uneven bars on a
   beat-mapped track light the right dot and survive a tier switch. */
function snipBarsAt(win, t){
  const e = win.edges, n = e.length - 1;
  if(t <= e[0]) return (t - e[0]) / (e[1] - e[0]);
  for(let i = 0; i < n; i++) if(t < e[i + 1]) return i + (t - e[i]) / (e[i + 1] - e[i]);
  return n + (t - e[n]) / (e[n] - e[n - 1]);
}
function snipTimeAtBars(win, b){
  const e = win.edges, n = e.length - 1;
  if(!(b > 0)) return e[0];
  if(b >= n) return e[n];
  const i = Math.floor(b);
  return e[i] + (b - i) * (e[i + 1] - e[i]);
}
/* The Slowest tier, on practice cards (a card with
   `slowest: true`) and on every step snippet: the SLOW file played at
   SLOWEST_RATE with the pitch held, so no extra export and the tuner still
   agrees with the band. Anything that reads the file's own clock
   (currentTime, the bar windows) is unchanged; only real-time amounts —
   output latency, a scheduled click — are scaled by the rate. ca-54 (the speed ladder) plays its own bottom stop at
   0.9 (card.slowestRate, pcSlowestRate in app/cards.js); SLOWEST_RATE stays 0.8 for every other card and snippet. */
const SLOWEST_RATE = 0.8;
function slowestApplyRate(audio, rate){
  audio.preservesPitch = true;
  audio.mozPreservesPitch = true;
  audio.webkitPreservesPitch = true;
  audio.defaultPlaybackRate = rate;    // a load() resets playbackRate to this
  audio.playbackRate = rate;
}
function snipRate(card){ return card && card.dataset.slowest === '1' ? SLOWEST_RATE : 1; }
function snippetSrc(tr, slow, guitar){
  // Guitar on is only ever honoured when the full mix is actually there; a
  // missing export falls back to rhythm-down rather than a 404 on press.
  // Metronome is not a file — the site makes the click (snipScheduleClick).
  // A private path ('private:<id>', SONG FILES in app/songfiles.js) comes back
  // as its device copy's blob: address once loaded; a public path unchanged.
  // The same rule as snipFileKey (which file is timed): keep the two in step.
  if(guitar && snippetHasFull(tr)) return songFileSrc(slow ? tr.srcFullSlow : tr.srcFull);
  return songFileSrc(slow && tr.srcSlow ? tr.srcSlow : tr.src);
}
/* THE TWIN — a Guitar toggle with no wait. The two mixes are different
   FILES, so flipping the toggle would mean src= and load() on a ~14 MB mp3,
   then a seek, and the song would go quiet until the new file had buffered. So a card whose song has a full mix
   keeps a SECOND element on the other mix, muted, playing in step with the
   audible one. The toggle only swaps which of the two is muted — nothing
   loads, nothing seeks.
   The twin is never trusted until it has proved itself: twinReady() wants it
   on the right file, playing, buffered and within TWIN_READY_SEC of the
   audible element. Until then (first seconds of a play, slow Wi-Fi, just after
   a lap seek) the caller takes the old reload path, so the worst case is what
   the cards did before.
   Kept in step by RATE, not by seeking: a seek on an mp3 lands late by a few
   tens of milliseconds, so seeking to "fix" a small gap just makes another
   one. A twin a little behind runs a little fast (at most 5%, it is muted)
   until the gap closes; only a gap over TWIN_SNAP_SEC (the song looped, the
   student scrubbed) seeks, and at most twice a second.
   Whoever owns the state (`st`: snipState or pcState) stops the twin on every
   exit — it is one more element to pause and empty.
   Only the teacher loads it up front — see twinWanted().
   PER-FILE OFFSETS: where a track gives its two mixes different
   offsets (fileOffset, "the cure"), the same musical place is a different
   second in each file, so the twin is kept `st.twinDelta` seconds ahead of
   the audible element (its file's offset minus the playing file's; 0 on
   every other track). The caller rebuilds its window for the new file before
   the swap, so the place in bars, and what is lit, does not move. */
const TWIN_READY_SEC = 0.06, TWIN_SNAP_SEC = 0.25;
/* A speed switch that keeps the file (Slowest <-> Slower, Slow <-> Normal)
   lands on the position it is already at; seek only if it is further off. */
const SAME_FILE_SEEK_SEC = 0.05;
/* WHO LOADS THE TWIN UP FRONT. Parking it on every Play
   pulled BOTH mixes (10-14 MB each) on a song's first play, for every
   Chromebook on one classroom Wi-Fi. So only the teacher — the console, or the
   student app signed in as the teacher — parks it as soon as the song plays.
   Everyone else loads one mix; their first Guitar press on a card takes the
   reload path (a short gap) and marks the card `data-twin`, and from then
   on the twin parks, so later presses are instant. The mark is on the card's
   element, so it lasts through Stop and Play until the card is re-rendered. */
function twinPreloadsAll(){
  return IS_TEACHER_MODE || !!(currentUser && typeof TEACHER_EMAIL !== 'undefined' && currentUser.email === TEACHER_EMAIL);
}
function twinWanted(host){ return twinPreloadsAll() || !!(host && host.dataset.twin === '1'); }
function twinSrcIs(el, src){ return !!el && (el.getAttribute('src') === src || (el.src || '').endsWith(src)); }
/* Point the twin at `src` (the other mix of the tier now playing), creating it
   on first use. Does nothing while it is already there. `onLost(el)` is the
   owner's own load-failure handler (snipAudioError / pcAudioError). */
function twinPark(st, src, onLost, delta){
  if(songFileNeedsLoad(src)) return;   // a private mix not loaded yet: no twin; the toggle takes the reload path (SONG FILES)
  st.twinDelta = delta || 0;           // PER-FILE OFFSETS, above
  let tw = st.twin;
  if(!tw){
    tw = st.twin = new Audio();
    tw.preload = 'auto';
    tw.loop = false;
    tw.muted = true;
    /* A twin that cannot load is just dropped: the toggle falls back to a
       reload. But after a Guitar swap this element is the AUDIBLE one, and a
       failure then has to stop the card and say so, like any other playing
       element — without this the card would sit on Stop over silence. */
    tw.addEventListener('error', () => { if(st.twin === tw) st.twin = null; else if(onLost) onLost(tw); }, { once: true });
  }
  tw.muted = true;
  if(twinSrcIs(tw, src)) return;
  try { tw.pause(); } catch(e) {}
  tw.src = src;
  tw.load();
}
function twinStop(st){
  const tw = st.twin;
  st.twin = null;
  st.twinDelta = 0;
  if(tw){ try { tw.pause(); tw.src = ''; } catch(e) {} }
}
/* Once per frame, from the owner's rAF loop. */
function twinFollow(st, main){
  const tw = st.twin;
  if(!tw || tw.readyState < 3 || tw.seeking) return;
  if(main.paused || main.ended){ if(!tw.paused) tw.pause(); return; }
  const base = main.playbackRate || 1;
  const want = main.currentTime + (st.twinDelta || 0);     // the same musical place in the twin's file
  const gap = want - tw.currentTime;                       // > 0: the twin is behind
  if(Math.abs(gap) > TWIN_SNAP_SEC){
    const now = performance.now();
    if(now - (st.twinSnapAt || 0) > 500){
      st.twinSnapAt = now;
      try { tw.currentTime = Math.max(0, want); } catch(e) {}
    }
    return;
  }
  tw.preservesPitch = tw.mozPreservesPitch = tw.webkitPreservesPitch = true;
  tw.playbackRate = base * (1 + Math.max(-0.05, Math.min(0.05, gap * 0.5)));
  if(tw.paused) tw.play().catch(() => {});
}
function twinReady(st, main, src){
  const tw = st.twin;
  return !!(tw && twinSrcIs(tw, src) && tw.readyState >= 3 && !tw.seeking && !tw.paused
    && !main.paused && Math.abs(tw.currentTime - (main.currentTime + (st.twinDelta || 0))) < TWIN_READY_SEC);
}
/* Make the twin the audible element. Returns the element that was playing, now
   the muted twin; the caller stores both. */
function twinSwap(st, main){
  const tw = st.twin;
  tw.muted = false;
  main.muted = true;
  slowestApplyRate(tw, main.playbackRate || 1);
  st.twin = main;
  st.twinDelta = -(st.twinDelta || 0);  // the old one is now the twin, on the other side
  return tw;
}
/* ONE builder, called by caStepHtml() in app.js AND
   renderTeacherActivityDetail() in teacher.js — the same shape buildTab()
   already has, which is how a step field satisfies the two-renderers rule
   without two copies of it (CLAUDE.md). The preview plays for real: audio
   needs nothing from inside #app, unlike the YouTube panel. */
function buildSnippet(spec, opts){
  if(!spec || !spec.track) return '';
  const tr = SNIPPET_TRACKS[spec.track];
  if(!tr) return '';
  const bars = Math.max(1, spec.bars || 4);
  const title = spec.label ? tf(spec, 'label') : t('ca.snipDefaultTitle');
  const slowFelt = Math.round(tr.feltBpm * tr.trackBpmSlow / tr.trackBpm);
  const data = JSON.stringify({ track: spec.track, fromBar: Math.max(1, spec.fromBar || 1), bars });
  /* Which tempo the card opens on — see defaultSlow in SNIPPET_TRACKS. The
     engine reads data-slow and the turtle reads aria-pressed, so both have to
     be written from the same value or the button lies about what is playing.
     Nothing persists the tier, so this is the state on every render, including
     the teacher console's preview (same builder, both renderers). */
  const startSlow = tr.defaultSlow === true;
  // One dot per bar of the loop, lit as it passes. A loop with no visible
  // position is the thing that makes a student think it's broken — this is
  // the same "the moving thing is the thing making noise" rule the TAB
  // player's beat cursor follows.
  const dots = Array.from({ length: bars }, (_, i) =>
    `<span class="snip-bar"><span class="snip-bar-n">${i + 1}</span></span>`).join('');
  const cal = window.__snipCal
    ? `<div class="snip-cal"><span class="snip-cal-time">0.00 s</span></div>` : '';
  /* The Guitar toggle exists only where the full mix does, and starts ON: the
     point of it is that the student hears the part played correctly before
     they are asked to supply it. data-guitar carries that initial state so
     the engine and the button agree without the engine reading aria- state. */
  const hasFull = snippetHasFull(tr);
  const guitarBtn = hasFull
    ? `<button type="button" class="snip-toggle snip-guitar on" aria-pressed="true" onclick="snipSetTier(this,'guitar')" title="${escAttr(t('ca.snipGuitarTitle'))}">${gcIco('guitar')} <span class="snip-guitar-label">${escHtml(t('ca.snipGuitarOn'))}</span></button>`
    : '';
  return `<div class="snip" data-snip="${escAttr(data)}"${hasFull ? ' data-guitar="1"' : ''}${startSlow ? ' data-slow="1"' : ''}>`
    + `<div class="snip-head"><span class="snip-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M3 12h2l2-6 3 14 3-11 2 5h6"/></svg></span>`
    + `<span class="snip-title">${escHtml(title)}</span><span class="snip-kind">${escHtml(t('ca.snipKind'))}</span></div>`
    + `<div class="snip-body">`
    + `<div class="snip-controls">`
    + `<button type="button" class="snip-play" onclick="snipToggle(this)">${snipPlayBtnHtml(false)}</button>`
    + `<button type="button" class="snip-toggle snip-slowest" aria-pressed="false" onclick="snipSetTier(this,'slowest')">${escHtml(t('ca.snipSlowest', { bpm: Math.round(slowFelt * SLOWEST_RATE) }))}</button>`
    + `<button type="button" class="snip-toggle snip-slow${startSlow ? ' on' : ''}" aria-pressed="${startSlow ? 'true' : 'false'}" onclick="snipSetTier(this,'slow')">${gcIco('turtle')} ${escHtml(t('journey.slow', { bpm: slowFelt }))}</button>`
    + `<button type="button" class="snip-toggle snip-metro" aria-pressed="false" onclick="snipSetTier(this,'metro')">${gcIco('note')} ${escHtml(t('tools.metronome'))}</button>`
    + guitarBtn
    + `</div>`
    + `<div class="snip-bars" aria-hidden="true">${dots}</div>`
    + `<div class="snip-note">${escHtml(t((opts && opts.hasTab) ? 'ca.snipLoopNote' : 'ca.snipLoopNoteNoTab', { n: bars }))}</div>`
    + cal
    + `</div></div>`;
}
/* The Guitar button's label names WHO PLAYS THE PART rather than claiming an
   on/off, because "off" is the rhythm-down mix and that only turns the part
   DOWN. Called from both paths that can change the state — the press itself
   and nothing else — so it cannot go stale. */
function snipGuitarLabel(btn, on){
  if(!btn) return;
  const lab = btn.querySelector('.snip-guitar-label');
  if(lab) lab.textContent = t(on ? 'ca.snipGuitarOn' : 'ca.snipGuitarOff');
}
function snipPlayBtnHtml(playing){
  return (playing ? '&#x25A0; ' : '&#x25B6; ')
    + `<span class="snip-play-label">${escHtml(t(playing ? 'ca.snipStop' : 'ca.snipPlay'))}</span>`;
}
/* One snippet plays at a time, and it shares the site's one-sound-at-a-time
   rule with the TAB player: starting either stops the other (see
   playSequence and stopAllDemoAudio). Two unsynced sources in one step —
   the tab's synthesised notes over the band — is the one way this feature
   gets genuinely confusing, so it is closed off at both ends. */
let snipState = null;
function snipStop(){
  songFileCancelWait();                // a card waiting for its song (SONG FILES, app/songfiles.js) never starts by itself after a stop
  if(!snipState) return;
  const { card, audio, raf } = snipState;
  const gone = snipState;
  snipState = null;                    // first, so the tick's own guard bails
  if(raf) cancelAnimationFrame(raf);
  cancelQueuedClicks(gone);            // a click whose count is still to come — see QUEUED CLICKS
  try { audio.pause(); audio.src = ''; } catch(e) {}
  twinStop(gone);
  if(card && card.isConnected){
    const btn = card.querySelector('.snip-play');
    if(btn){ btn.innerHTML = snipPlayBtnHtml(false); btn.classList.remove('playing'); }
    card.querySelectorAll('.snip-bar').forEach(d => d.classList.remove('bar-now'));
    // Forget the last page the band turned to: a student who stops the band,
    // pages ahead with Next, and restarts would otherwise stay on that page
    // for a whole page of music, because the band's first page "matches".
    const tabEl = card.parentElement && card.parentElement.querySelector('.tab[data-total-notes]');
    if(tabEl) delete tabEl.dataset.snipPage;
  }
}
/* While a private song loads (SONG FILES), the card's button reads Stop and a
   press cancels the wait; it goes back to Play when the wait ends. */
function snipWaitUi(card){
  const btn = card.querySelector('.snip-play');
  const set = on => { if(btn){ btn.innerHTML = snipPlayBtnHtml(on); btn.classList.toggle('playing', on); } };
  return { wait: () => set(true), done: () => set(false) };
}
function snipToggle(btn){
  const card = btn.closest('.snip');
  if(!card) return;
  if(snipState && snipState.card === card){ snipStop(); return; }
  // Stop while the song is still loading (SONG FILES): cancel the wait.
  if(songFileWaitingFor(card)){ songFileCancelWait(); return; }
  /* Same guard playSequence() and strumChord() open with: the Coach's mic
     check renders inside class-activity tab cards (buildTab is called there
     without suppressCoach), and the snippet sits directly under it — so
     without this, pressing Play two inches below a live mic scores the
     speakers instead of the student, and the full mix is playing the exact
     part being graded. */
  if(window.coachMicLive) return;
  snipStop();
  // Everything else the site can play, silenced — including a TAB sequence
  // running in a sibling step.
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();
  let spec; try { spec = JSON.parse(card.dataset.snip); } catch(e) { return; }
  const tr = spec && SNIPPET_TRACKS[spec.track];
  if(!tr) return;
  const slow = card.dataset.slow === '1';
  const guitar = card.dataset.guitar === '1';
  const win = snippetWindow(tr, spec, slow, guitar);
  const src = snippetSrc(tr, slow, guitar);
  // A private song not on this page yet: "Loading the song… 40%", then this press again (SONG FILES).
  if(songFileNeedsLoad(src)){ songFileWaitThen(card, src, () => snipToggle(btn), snipWaitUi(card)); return; }
  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = false;                  // the window is looped by hand, below
  audio.src = src;
  slowestApplyRate(audio, snipRate(card));
  /* The bar dots and the sibling tab are looked up once, not every frame:
     both are built with the card and nothing rewrites them in place — any
     re-render replaces the card too, and the tick stops on !isConnected. */
  snipState = { card, audio, spec, tr, win, raf: 0, lastBeat: -1, cal: card.querySelector('.snip-cal'),
    dots: [...card.querySelectorAll('.snip-bar')], lastBar: -1,
    tab: card.parentElement && card.parentElement.querySelector('.tab[data-total-notes]') };
  btn.innerHTML = snipPlayBtnHtml(true);
  btn.classList.add('playing');
  // preload='none' would leave currentTime unsettable until metadata lands;
  // seek as soon as it does, whichever side of the event we are on.
  /* These files are big (the full mixes are ~14 MB) and are not precached —
     sw.js warms audio/ on first play — so a classroom Wi-Fi stall on a first
     press means loadedmetadata never fires. Without this the card sits on
     "Stop" over silence with no dots and nothing to explain it. */
  const st = snipState;
  audio.addEventListener('error', () => snipAudioError(st, audio), { once: true });
  const begin = () => {
    if(!snipState || snipState.audio !== audio) return;
    try { audio.currentTime = win.start; } catch(e) {}
    audio.play().catch(() => {});
    snipState.raf = requestAnimationFrame(snipTick);
    // The other mix starts loading only once this one is playing, so the two
    // never compete for a slow connection at the moment that matters (and only
    // where twinWanted — snipParkTwin checks).
    audio.addEventListener('playing', () => { if(snipState && snipState.audio === audio) snipParkTwin(snipState); }, { once: true });
  };
  if(audio.readyState >= 1) begin();
  else audio.addEventListener('loadedmetadata', begin, { once: true });
}
/* ── Why the bar dots lag audio.currentTime ────────────────────────────
   currentTime is the DECODER's position, not what has reached the speakers:
   the buffered audio is still on its way out, by tens of milliseconds on
   internal speakers and by a couple of hundred over Bluetooth. A dot that
   lights exactly when currentTime crosses a bar boundary therefore lights
   BEFORE the downbeat is audible, which is what it looks like — the numbers
   running slightly ahead of the music.

   There is no API that reports this for an <audio> element (AudioContext has
   outputLatency, but the snippet player is a plain media element, not routed
   through the context), so it is a constant. 80 ms is about right for a
   laptop's own speakers; Bluetooth wants far more. `?snipcal=1&lat=<ms>`
   overrides it live so the real number can be found by eye rather than
   guessed — if a value other than 80 turns out to be right on the room's
   machines, change the constant.

   This shifts ONLY the dots. The loop's own seek stays on the true decoder
   position: seeking when the decoder reaches the end is what lets the last
   buffered milliseconds play out, so compensating there would clip the loop
   short every lap. */
const SNIP_OUTPUT_LATENCY = 0.08;
function snipLatency(){
  // Captured at load (see snipUrlParam) rather than re-read here, so a hash
  // rewrite mid-session can't drop it. An absent param leaves it undefined,
  // NOT 0 — Number(null) is 0 and passes isFinite, which would switch the
  // compensation off for the very URL used to test it.
  return typeof window.__snipLat === 'number' ? window.__snipLat : SNIP_OUTPUT_LATENCY;
}
/* A step that pairs a paged tab with a snippet of the SAME bars (ca-18
   steps 3-4, 2026-09-25) — the tab has no Play tab button (revealDelay) to drive its own
   page-turning, so the snippet drives it instead while it plays. notesPerBar comes from the tab's own note count
   (data-total-notes — see buildTab) divided by the snippet's own
   spec.bars: both were written over the same window, so nothing here is a
   second measurement of the song, just arithmetic on numbers the content
   already commits to elsewhere. Silently does nothing when the sibling
   isn't a paged tab, or when the counts don't divide the window evenly (no
   current content does that, but a future one could and this just no-ops
   rather than mis-paging).

   The tab and the snippet are always siblings under one step body (never
   nested — caStepHtml/renderTeacherActivityDetail build them as adjacent
   pieces of `parts`), so the sibling search only has to look inside the
   snippet card's own parent (snipToggle finds it once, as snipState.tab). */
function snipSyncTabPage(tabEl, spec, win, heard){
  if(!tabEl) return;
  const total = Number(tabEl.dataset.totalNotes) || 0;
  if(!total || !spec.bars) return;
  const notesPerBar = total / spec.bars;
  if(!Number.isInteger(notesPerBar)) return;   // the no-op the comment above promises
  const barsElapsed = snipBarsAt(win, heard);
  const idx = Math.max(0, Math.min(total - 1, Math.floor(barsElapsed * notesPerBar)));
  const page = tabPageOf(tabEl, idx);
  if(page < 0 || tabEl.dataset.snipPage === String(page)) return;
  tabEl.dataset.snipPage = String(page);
  tabShowPage(tabEl, page);
}
/* The loop itself. rAF rather than `timeupdate`, which fires about four
   times a second — at that granularity the window would overrun by up to a
   quarter of a beat and the seam would swing audibly from lap to lap. At
   frame rate the overshoot is one frame, and the seek back is the only
   artefact left (a short stumble; an mp3 cannot be looped gaplessly by
   seeking). */
/* The snippet's Metronome: the next counted beat of the window, scheduled
   once it is under 100 ms away — the practice card's pcScheduleClick, on the
   snippet's own window. `lastBeat` drops back by itself when the loop comes
   round, so a lap never loses its first click. */
function snipScheduleClick(st, now, back){
  const bpb = st.tr.beatsPerBar * clickSub(st.tr);   // clicks a bar — see CLICK IN SIX
  let nb = Math.ceil(snipBarsAt(st.win, now) * bpb - 1e-6);
  if(back >= 0 && back < nb) nb = back;   // the count a switch just took back, reached since: it still clicks (QUEUED CLICKS)
  if(nb < st.lastBeat) st.lastBeat = nb - 1;
  if(nb <= st.lastBeat || nb < 0 || nb >= st.spec.bars * bpb) return;
  const ahead = (snipTimeAtBars(st.win, nb / bpb) - now) / snipRate(st.card);   // real seconds
  if(ahead > 0.1) return;
  const ctx = getAudioCtx();
  const lat = snipLatency() - (ctx.outputLatency || ctx.baseLatency || 0);
  const at = ctx.currentTime + Math.max(0, ahead + lat);
  queueClick(st, pcClick(at, false, (st.tr.clickGain || 1) * PLAYALONG_CLICK_GAIN), at, ctx.currentTime + Math.max(0, ahead), nb);
  st.lastBeat = nb;
}
/* QUEUED CLICKS (found by tools/playalong-loop.mjs). An
   in-song click is queued up to ~0.18 s before it sounds (0.1 s ahead of its
   count, plus the output latency). A speed change, the Guitar switch or the
   Metronome switch resets lastBeat, so the same count is queued again: the
   old click would sound as well (early, in the silence while a new file
   loads, or a few ms off the new one), and one more would sound after Stop.
   Both players keep each click in st.clicks until its start time has passed
   (queueClick: snipScheduleClick here, pcScheduleClick in app/cards.js);
   cancelQueuedClicks stops the ones whose COUNT is still to come (they are
   queued again), at a switch and at Stop (snipSetTier, snipStop; pcRetrack,
   pcSetMetro, pcStop). A click whose count the song has already reached is
   kept: it is only waiting out the output latency, and nothing queues that
   count again. `at` is when the click sounds, `due` when its count is
   reached, both on the AudioContext clock. The Song Journey pages
   (tabs/journey.js) have their own copy of this rule.
   THE MUSIC CARRIES ON (tools/metro-press-sim.mjs). A
   switch that changes no file (the same file at another rate, or the twin
   swapped in) does not stop the music, so a count taken back less than a
   frame before it was reached had passed by the next frame, which only
   looks at the NEXT count: that click would be lost.
   Each click carries its count (`nb`),
   cancelQueuedClicks returns the latest count it took back (-1: none), and
   those two paths (pcRetrack, snipSetTier) hand it straight back to the
   scheduler, which queues that count by number even when the music has just
   reached it. A file that loads needs none of this: the music comes back
   before the count. */
function queueClick(st, o, at, due, nb){
  o._at = at;
  o._due = due;
  o._nb = nb;
  const now = getAudioCtx().currentTime;
  st.clicks = (st.clicks || []).filter(x => x._at > now);
  st.clicks.push(o);
}
function cancelQueuedClicks(st){
  let back = -1;                       // the latest count taken back — see THE MUSIC CARRIES ON
  if(!st.clicks || !st.clicks.length) return back;
  const now = getAudioCtx().currentTime;
  st.clicks = st.clicks.filter(o => {
    if(!(o._due > now)) return true;
    if(o._nb > back) back = o._nb;
    try { o.stop(0); } catch(e) {}
    try { o.disconnect(); } catch(e) {}
    return false;
  });
  return back;
}
/* The latest count whose click is still kept (-1: none). After a switch the scheduler starts from it, not from -1:
   that count has clicked or is about to, and the twin swapped in a few ms behind reaches it a second time. */
/* Only a click whose count was reached in the last 0.2 s is "kept": the twin is at most TWIN_READY_SEC (60 ms)
   behind. The list is pruned only when a click is queued, so with the Metronome switched off the last click
   stays in it; laps later, with Metronome on, a speed or Guitar press before that same count was queued again
   would set lastBeat to it and the count would be silent. */
function keptClickCount(st){
  const now = getAudioCtx().currentTime;
  return (st.clicks || []).reduce((m, o) => o._due > now - 0.2 && o._nb > m ? o._nb : m, -1);
}
/* One of the snippet's <audio> elements failed. The PLAYING one stops the
   card and says so; the twin is just dropped (the Guitar toggle falls back to
   a reload). The same shape as the practice card's pcAudioError, and both are
   handed to twinPark, because a Guitar swap makes the twin the playing one. */
function snipAudioError(st, el){
  if(snipState !== st) return;
  if(st.audio !== el){ if(st.twin === el) st.twin = null; return; }
  snipStop();
  // What a failed song shows (the toast, or the song help pop-up): app/songhelp.js.
  songLoadFailed();
}
/* The twin is the OTHER mix of the tier now playing — see THE TWIN. A song
   with no full mix has nothing to swap to, so it never gets one. */
function snipParkTwin(st){
  if(!snippetHasFull(st.tr) || !twinWanted(st.card)) return;
  const card = st.card, slow = card.dataset.slow === '1', guitar = card.dataset.guitar === '1';
  twinPark(st, snippetSrc(st.tr, slow, !guitar), el => snipAudioError(st, el),
    snipFileOffset(st.tr, slow, !guitar) - snipFileOffset(st.tr, slow, guitar));
}
function snipTick(){
  if(!snipState) return;
  const { audio, win, card, spec, cal } = snipState;
  if(!card.isConnected){ snipStop(); return; }   // a re-render pulled the card out
  let now = audio.currentTime;
  if(now >= win.end - 0.02 || now < win.start - 0.5){
    try { audio.currentTime = win.start; } catch(e) {}
    now = audio.currentTime;
  }
  if(card.dataset.metro === '1' && !audio.paused && !audio.seeking) snipScheduleClick(snipState, now);   // not mid-seek: see clickTick in tabs/journey.js
  twinFollow(snipState, audio);
  // `heard` is roughly where the music is by the time it reaches the room —
  // see SNIP_OUTPUT_LATENCY. The dots follow the ears, not the decoder.
  const heard = now - snipLatency() * snipRate(card);   // latency is real seconds; this is file time
  const bar = Math.max(0, Math.min(spec.bars - 1, Math.floor(snipBarsAt(win, heard))));
  if(bar !== snipState.lastBar){
    snipState.lastBar = bar;
    snipState.dots.forEach((d, i) => d.classList.toggle('bar-now', i === bar));
  }
  snipSyncTabPage(snipState.tab, spec, win, heard);
  if(cal){ const tEl = cal.querySelector('.snip-cal-time'); if(tEl) tEl.textContent = now.toFixed(2) + ' s'; }
  snipState.raf = requestAnimationFrame(snipTick);
}
/* Slow, Metronome and Guitar are independent, exactly as on the Journey
   page, and any of them can be set before playing or flipped mid-loop.
   Flipping a file (Slow, Guitar) mid-loop keeps the MUSICAL position — how far into the window we are, in bars —
   rather than the second, because the two files run on different clocks. */
function snipSetTier(btn, which){
  const card = btn.closest('.snip');
  if(!card) return;
  const on = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.classList.toggle('on', on);
  // `which` is the dataset key outright — a two-way ternary would silently file
  // 'guitar' under 'metro'.
  card.dataset[which] = on ? '1' : '';
  if(which === 'guitar'){
    snipGuitarLabel(btn, on);
    card.dataset.twin = '1';           // from now on this card keeps the twin — see twinWanted
  }
  /* Slowest is the slow FILE at SLOWEST_RATE, so it sets data-slow too; the
     two buttons are one choice of speed, and pressing either visibly
     releases the other. Slowest off goes back to normal speed. */
  if(which === 'slowest' || which === 'slow'){
    const otherBtn = card.querySelector(which === 'slowest' ? '.snip-slow' : '.snip-slowest');
    if(on && otherBtn){
      otherBtn.setAttribute('aria-pressed', 'false');
      otherBtn.classList.remove('on');
    }
    if(which === 'slowest'){ card.dataset.slow = on ? '1' : ''; }
    else if(on) card.dataset.slowest = '';
  }
  // Metronome is the site's own click — the tick reads data-metro on its
  // next frame, so there is no file to swap and nothing to re-seek. A click
  // already queued is taken back (QUEUED CLICKS).
  if(which === 'metro'){
    if(snipState && snipState.card === card){ cancelQueuedClicks(snipState); snipState.lastBeat = -1; }
    return;
  }
  // A speed or Guitar change while this card's song still loads: wait for the file asked for now (SONG FILES).
  if((!snipState || snipState.card !== card) && songFileRedoWait(card)) return;
  if(!snipState || snipState.card !== card) return;
  const { audio, spec, tr } = snipState;
  const slow = card.dataset.slow === '1';
  const guitar = card.dataset.guitar === '1';
  /* A file switch still waiting for its metadata (src= put currentTime back
     to 0 and paused the element): the place and play state to restore are the
     ones that switch saved, not what the element reads now. Without this a
     second press before the file loads (Guitar twice, Guitar then Slow — a
     student's first Guitar press always reloads, see twinWanted) would send the
     song back to the start of the window. */
  const pend = snipState.pending;
  const barsIn = pend ? pend.bars : snipBarsAt(snipState.win, audio.currentTime);
  const win = snippetWindow(tr, spec, slow, guitar);   // the NEW file's window: a Guitar switch may change the offset
  snipState.win = win;
  const at = snipTimeAtBars(win, isFinite(barsIn) && barsIn > 0 ? barsIn : 0);
  const src = snippetSrc(tr, slow, guitar);
  /* The new tier is a private file not loaded yet (SONG FILES): stop, load it,
     then play the card again from the start of its window, on the new tier. */
  if(songFileNeedsLoad(src)){
    snipStop();
    songFileWaitThen(card, src, () => { const b = card.querySelector('.snip-play'); if(b) snipToggle(b); }, snipWaitUi(card));
    return;
  }
  slowestApplyRate(audio, snipRate(card));   // Slowest <-> Slow is the same file, just the rate
  // The count is queued again on the new clock: take back the one already queued (QUEUED CLICKS).
  const back = cancelQueuedClicks(snipState);
  snipState.lastBeat = keptClickCount(snipState);
  if(audio.getAttribute('src') === src || audio.src.endsWith(src)){
    // Same file: only the rate moved, and `at` is where it already is. A seek
    // there would only make a gap (an mp3 seek lands late — see THE TWIN).
    // A pending switch places it itself, on the window read when it fires.
    if(!pend && Math.abs(audio.currentTime - at) > SAME_FILE_SEEK_SEC){ try { audio.currentTime = at; } catch(e) {} }
    // The music carries on: the count just taken back is queued again now (QUEUED CLICKS).
    if(back >= 0 && !audio.seeking) snipScheduleClick(snipState, audio.currentTime, back);
    return;
  }
  /* Guitar flipped and the twin is already playing the other mix in step:
     swap which one is heard. No load, no seek — see THE TWIN. */
  if(which === 'guitar' && twinReady(snipState, audio, src)){
    snipState.audio = twinSwap(snipState, audio);
    snipParkTwin(snipState);
    // The music carries on: the count just taken back is queued again now (QUEUED CLICKS).
    if(back >= 0 && !snipState.audio.seeking) snipScheduleClick(snipState, snipState.audio.currentTime, back);
    return;
  }
  const st = snipState;
  const p = st.pending = { bars: isFinite(barsIn) && barsIn > 0 ? barsIn : 0, play: pend ? pend.play : !audio.paused };
  // Every queued resume fires on the same loadedmetadata; only the latest
  // switch's acts, and nothing after a Stop.
  const resume = () => {
    if(snipState !== st || st.pending !== p) return;
    st.pending = null;
    try { audio.currentTime = snipTimeAtBars(st.win, p.bars); } catch(e) {}
    if(p.play) audio.play().catch(() => {});
  };
  audio.addEventListener('loadedmetadata', resume, { once: true });
  audio.src = src;
  audio.load();
  // The twin was parked on the other mix of the OLD tier; follow the file.
  audio.addEventListener('playing', () => { if(snipState && snipState.audio === audio) snipParkTwin(snipState); }, { once: true });
}
