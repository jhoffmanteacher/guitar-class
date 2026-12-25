/* ══ SONG FILES — song recordings behind the sign-in ═══════════
   The record-derived song files, and every new song, are not in the public
   audio/ folder. They are in the free Firestore
   database, in pieces, and only a signed-in account (a school account, with
   the school-accounts paste 2) may read them. The backing and jam tracks stay
   public.

   HOW A TRACK SAYS IT IS PRIVATE. A path in SNIPPET_TRACKS (app/snippets.js)
   is 'private:<id>' instead of
   'audio/<file>.mp3', and <id> is a key of SONG_FILES below: the file's name,
   its size in bytes, its SHA-256 and its length. The site trusts the store
   only as far as this list, or as far as a BUILT SONG's
   doc (app/builtsongs.js): a song the teacher adds in the console names its
   file's size and SHA-256 in its `audio` entry, the doc is teacher-written,
   rules-checked and checked again on every page (builtSongCheck), and the
   merge hands those entries to songFilesSetBuilt(). An id on both is the
   list's (the tracked list wins; the built song is left out). Either way a
   download whose size or SHA-256 differs is thrown away.

   THE STORE (firestore.rules, "SONG FILES"; written only by the console's
   Manage → Song files, teacher-songfiles.js):
     songFiles/{id}             { file, bytes, sha256, pieces, pieceBytes,
                                  durationSec, state:'ready'|'uploading',
                                  uploadedAt }
     songFiles/{id}/pieces/{i}  { i, data }  SONG_FILE_PIECE bytes each, the
                                  last one shorter
     songFilesUsage/{YYYY-MM}   { bytes }   this month's count (below)

   ONE DOWNLOAD PER CHROMEBOOK. A song the device has downloaded is kept in
   IndexedDB (database 'gc-song-files', store 'files', one record per id:
   { id, sha256, bytes, blob, savedAt }). IndexedDB, not the Cache API: sw.js
   deletes caches it does not know when a new version activates, and the
   kill switch (tools/kill-switch) clears every cache; neither touches
   IndexedDB, so a copy survives every cache-version bump. The copy is
   kept after sign-out (far fewer downloads), but playing it still needs
   someone signed in. A copy whose SHA-256 is not the list's (the song was
   re-exported) is downloaded again and replaced.

   THE MONTHLY LIMIT. The free plan allows 10 GiB
   downloaded a month from the database, and the class's saving uses the same
   database, so song downloads stop well before that: SONG_FILES_MONTH_LIMIT,
   6 GiB. How it is counted: before a Chromebook downloads a song it reads
   songFilesUsage/<this month> and, if the month's count plus this song's cost
   is still within the limit, adds the cost first and then downloads. The cost
   is the file's size times 4/3, because the pieces travel as base64 text; a
   download that fails after it was counted stays counted (the count can only
   run high, never low). A song already on the device costs nothing. The
   month is the UTC calendar month (the rules check it with the server's
   clock). The console's Verify counts what it reads too, and shows the
   month's count; its Reset sets it to 0. A GUEST (the preview link) READS it
   and stops at the limit like a student, but never raises it (sfIsGuest): the
   rules do not let it, so a leaked link cannot fill the counter. The rules let a
   guest read only the server's month, so a guest whose device date is in another
   month has its read refused and stops with 'clock', as a student does. A guest's
   downloads are therefore not counted (the HONEST LIMITS in firestore.rules).
   WHEN IT TRIPS: a song that is not on the device yet shows one line, "This
   song can't load until next month…" (sf.limit). Songs already on a device
   still play. Saving, the games, the public tracks, everything else, work as
   before: nothing else reads this counter.

   THE PLAYERS (app/snippets.js, app/cards.js; also Call
   the chord, app/drills-call.js, and Echo's record phrases, app/echo.js;
   checks.mjs 1dx reads every snippetSrc() call) call three
   things: snippetSrc() maps a private path through songFileSrc() (the
   device copy's blob: address once it is loaded in this page, else the path
   itself); songFileNeedsLoad(src) says the file is not loaded yet; and
   songFileWaitThen(host, src, restart) shows "Loading the song… 40%" in the
   card, loads it, and presses Play again for the student when it is ready.
   Every stop path (snipStop, pcStop, so stopCardAudio and stopAllDemoAudio)
   calls songFileCancelWait() first, so a song that finishes loading after
   the student moved on never starts by itself. A public path goes through
   none of this: snippetSrc() returns it unchanged. The console's Hear the
   chord change (live-changes.js) loads its round's file with songFileLoad()
   when the teacher picks the song, and plays it from the blob: address.

   A CHORD SHEET (the Lyrics view for private songs) is a file in the same store: a pdf whose
   listed name ends in .pdf (a built song's `song.sheet`, app/builtsongs.js). A lyric-sheet card names it
   'private:<id>' in card.sheet, and app/cards-sheet.js reads it with songFileLoadBytes() (below): the same checks,
   count and device copy as a song, the Blob typed application/pdf.

   THE SONG JOURNEY PAGES: every tabs/*.html page loads this file
   after ../i18n.js and before journey.js, and hands it the page's own
   sign-in and database as window.SONG_FILE_HOST (songFileHost, below). Its
   player (tabs/journey.js ensurePlayer, "PRIVATE SONG FILES") uses the same
   three calls, with the play-along box (or a bubble beside the floating
   pill) as the host, and cancels on every stop. checks.mjs 1dx allows a
   'private:<id>' on a page only in data-audio, data-audio-slow,
   data-audio-full and data-audio-slow-full, only for a switched id, and only
   on a page that loads this file before journey.js; tools/journey-songfiles-loop.mjs
   runs that player in headless Chrome. The song help pop-up
   (app/songhelp.js, songLoadFailed) is not on those pages: the line alone.
   tools/song-files-sim.mjs runs this file in Node. */

/* SONG_FILES:BEGIN — strict JSON between the markers (tools/song-files.mjs and the Python tools read it).
   { "<id>": { "file": "<name>.mp3", "bytes": N, "sha256": "<64 hex>", "durationSec": S } }
   An entry may also carry "awaitingSwitch": true (2026-11-17): the site still plays that file from audio/, and it
   is listed only so that Manage → Song files can upload and verify it before the switch. No track names it as
   'private:<id>' (checks.mjs 1dz), so nothing here ever loads it; the field changes nothing in this file's code. */
const SONG_FILES = {
  "ac-dc-highway-to-hell-backing-a-116bpm-440hz-full": {"file":"ac-dc-highway-to-hell-backing-A-116bpm-440hz-full.mp3","bytes":4976126,"sha256":"e442b902714aedae6e20c670d8a5e7f3705816e6adcb8c1c83983ae7d62d1548","durationSec":207.096},
  "ac-dc-highway-to-hell-backing-a-116bpm-440hz-rhythm-down": {"file":"ac-dc-highway-to-hell-backing-A-116bpm-440hz-rhythm-down.mp3","bytes":4976727,"sha256":"1d8c92a15b301bc50955dd52959984b8160b94399c85506d0ddbad2f6e803384","durationSec":207.12},
  "ac-dc-highway-to-hell-backing-a-99bpm-440hz-full": {"file":"ac-dc-highway-to-hell-backing-A-99bpm-440hz-full.mp3","bytes":5829783,"sha256":"79c20dfe9ea652e383f9837a5c1e9f3ad60b5b820c4d8ba4348cdc5f661a404f","durationSec":242.664},
  "ac-dc-highway-to-hell-backing-a-99bpm-440hz-rhythm-down": {"file":"ac-dc-highway-to-hell-backing-A-99bpm-440hz-rhythm-down.mp3","bytes":5829783,"sha256":"8380ba812088813f8c04116106e504a1960c322e850c3565e2c2b5f58386701b","durationSec":242.664},
  "ac-dc-highway-to-hell-lyrics-sheet": {"file":"ac-dc-highway-to-hell-lyrics-sheet.pdf","bytes":4463,"sha256":"afe82f26f5874afa28e04ece9ee66c3e6736450fb594d33cd51247d0e5d4f1e8","durationSec":1},
  "ariel-camacho-las-mananitas-backing-a-108bpm-440hz-full": {"file":"ariel-camacho-las-mananitas-backing-A-108bpm-440hz-full.mp3","bytes":3859100,"sha256":"341305c6983591f4ea28739884af78cc95bc7383822543e698fcbe3662443ca0","durationSec":179.064},
  "ariel-camacho-las-mananitas-backing-a-90bpm-440hz-full": {"file":"ariel-camacho-las-mananitas-backing-A-90bpm-440hz-full.mp3","bytes":5156972,"sha256":"7c32d86cb6f7ad61bccc2ab804e68453228a0e128422f480700e6a352c69e849","durationSec":214.872},
  "ben-e-king-stand-by-me-backing-g-120bpm-440hz-full": {"file":"ben-e-king-stand-by-me-backing-G-120bpm-440hz-full.mp3","bytes":4260672,"sha256":"4b4a6989c2677ec687121cb2db28aa9ed3b7410fc2043249a0a763ed8210e593","durationSec":177.528},
  "ben-e-king-stand-by-me-lyrics-sheet": {"file":"ben-e-king-stand-by-me-lyrics-sheet.pdf","bytes":5752,"sha256":"5cf57e7a2066552a636c212c033fcbe7ec42510c4d5dde5bd776c01788e025da","durationSec":1},
  "bill-withers-aint-no-sunshine-backing-am-78bpm-440hz-full": {"file":"bill-withers-aint-no-sunshine-backing-Am-78bpm-440hz-full.mp3","bytes":3040766,"sha256":"e3c2bdbdc46444097dfa09913629019c2879dd3bef77987601a52ca790aeb331","durationSec":126.456},
  "bill-withers-aint-no-sunshine-lyrics-sheet": {"file":"bill-withers-aint-no-sunshine-lyrics-sheet.pdf","bytes":2618,"sha256":"2d01240eb1e4370ca9e685af4270b4bd8523b0b861155d69fcfcd863b3025d01","durationSec":1},
  "chuy-montana-perdon-mama-backing-e-115bpm-440hz-full": {"file":"chuy-montana-perdon-mama-backing-E-115bpm-440hz-full.mp3","bytes":7236524,"sha256":"b7a139c9b69aff45860a3e2206a555af4a677c0a0100b87be13e2d8f142fd5e2","durationSec":180.912},
  "chuy-montana-perdon-mama-backing-e-96bpm-440hz-full": {"file":"chuy-montana-perdon-mama-backing-E-96bpm-440hz-full.mp3","bytes":8667884,"sha256":"d4164a4e91b5d7d54735e254659f5e4735818ec71559c7d9f186ce74638bd92d","durationSec":216.696},
  "creedence-clearwater-revival-bad-moon-rising-backing-d-179bpm-440hz-full": {"file":"creedence-clearwater-revival-bad-moon-rising-backing-D-179bpm-440hz-full.mp3","bytes":3320702,"sha256":"3983d3515e8229014b04d503bd4a3b911d5891e34aff22dcb37016fc57a1d987","durationSec":138.12},
  "creedence-clearwater-revival-bad-moon-rising-lyrics-sheet": {"file":"creedence-clearwater-revival-bad-moon-rising-lyrics-sheet.pdf","bytes":3014,"sha256":"956df4abbdfec3da2d2697eca526742f5e5b502e03a5af697a2fcbeafd7fb9ef","durationSec":1},
  "efecto-elegante-vuelve-a-la-vida-backing-bb-120bpm-440hz-full": {"file":"efecto-elegante-vuelve-a-la-vida-backing-Bb-120bpm-440hz-full.mp3","bytes":10552365,"sha256":"449b57aed09dbdd9ddf75ba64660dd074db29456d343c5a955c093a69b4b4547","durationSec":263.808},
  "efecto-elegante-vuelve-a-la-vida-backing-bb-147bpm-440hz-full": {"file":"efecto-elegante-vuelve-a-la-vida-backing-Bb-147bpm-440hz-full.mp3","bytes":8615085,"sha256":"15a64a24e54e2f40308a80bff17b3bd327d3a3eff427982d2a2a5baf320eeb97","durationSec":215.376},
  "foo-fighters-everlong-backing-b-158bpm-440hz-full": {"file":"foo-fighters-everlong-backing-B-158bpm-440hz-full.mp3","bytes":6991488,"sha256":"5587f2b72f7a1e0696b03903186faa7b3c73548779a75b2c72ecedc774e6a527","durationSec":291.312},
  "foo-fighters-everlong-lyrics-sheet": {"file":"foo-fighters-everlong-lyrics-sheet.pdf","bytes":2679,"sha256":"1d183fef7ef5c5fa0b706d66b379534b22a6cb14df71671e79dd8d85f3d31481","durationSec":1},
  "funkadelic-maggot-brain-backing-em-131bpm-433hz-full": {"file":"funkadelic-maggot-brain-backing-Em-131bpm-433hz-full.mp3","bytes":5953581,"sha256":"6048c472ee10c85544d6b397457a04e3e03754a99b0a502184b488f380882951","durationSec":248.064},
  "goo-goo-dolls-iris-backing-g-155bpm-440hz-full": {"file":"goo-goo-dolls-iris-backing-G-155bpm-440hz-full.mp3","bytes":5174784,"sha256":"49579c96a6ce00abe94f24980e4860b414b21f5f62ff47979e87bc38877fc127","durationSec":215.616},
  "goo-goo-dolls-iris-lyrics-sheet": {"file":"goo-goo-dolls-iris-lyrics-sheet.pdf","bytes":2387,"sha256":"bf0c8507c9c0ab7a662f0497ef44b373c336268a017dbe1c4705743f55d61d88","durationSec":1},
  "jimi-hendrix-all-along-the-watchtower-backing-am-105bpm-440hz-full": {"file":"jimi-hendrix-all-along-the-watchtower-backing-Am-105bpm-440hz-full.mp3","bytes":10721840,"sha256":"f90b259c29803984137d8389789d6f07f4d0c3d1d46ce380034a03f915d66532","durationSec":268.042},
  "jimi-hendrix-all-along-the-watchtower-backing-am-105bpm-440hz-rhythm-down": {"file":"jimi-hendrix-all-along-the-watchtower-backing-Am-105bpm-440hz-rhythm-down.mp3","bytes":10721840,"sha256":"6304314c0f8e4d783ca9ca286fb10a02862916d87d0d65671eb12d1b8b6802eb","durationSec":268.042},
  "jimi-hendrix-all-along-the-watchtower-backing-am-115bpm-440hz-full": {"file":"jimi-hendrix-all-along-the-watchtower-backing-Am-115bpm-440hz-full.mp3","bytes":9789791,"sha256":"093abf655be6496546c4477c77c3aff6fb4a02381e34fc80fddc29fabac4eb15","durationSec":244.741},
  "jimi-hendrix-all-along-the-watchtower-backing-am-115bpm-440hz-rhythm-down": {"file":"jimi-hendrix-all-along-the-watchtower-backing-Am-115bpm-440hz-rhythm-down.mp3","bytes":9789791,"sha256":"872360881d817fcb87418b7d0d5f930e480ec014421b8c2e973aee5a4959e744","durationSec":244.741},
  "junior-h-ella-backing-em-155bpm-440hz-full": {"file":"junior-h-ella-backing-Em-155bpm-440hz-full.mp3","bytes":7454345,"sha256":"946774aad7344c2c68565e5e5a33143c06a6ffe7adc331e83220791fbd771cad","durationSec":310.596},
  "junior-h-ella-backing-em-185bpm-440hz-full": {"file":"junior-h-ella-backing-Em-185bpm-440hz-full.mp3","bytes":6245607,"sha256":"104e9fb071fd17bab8e232a7ab9ff0ef12f87f60467088adbcdcd77ae9700dea","durationSec":260.232},
  "junior-h-ella-lyrics-sheet": {"file":"junior-h-ella-lyrics-sheet.pdf","bytes":3555,"sha256":"f8b6a5a9336086213affaa7176c1d122270688950d92ca7010bdc37677b7bb06","durationSec":1},
  "junior-h-intro-backing-gm-210bpm-440hz-full": {"file":"junior-h-intro-backing-Gm-210bpm-440hz-full.mp3","bytes":5772096,"sha256":"f14bcb3a767144016bdde37968b6921a1c4b69817a172aaf437e676e7d787a16","durationSec":240.504},
  "junior-h-intro-lyrics-sheet": {"file":"junior-h-intro-lyrics-sheet.pdf","bytes":2376,"sha256":"29aac5a7e78b8d50187e885521f0e243f0360ee8de01f6bbb9a0ed9881ed7772","durationSec":1},
  "junior-h-las-noches-backing-g-234bpm-440hz-full": {"file":"junior-h-las-noches-backing-G-234bpm-440hz-full.mp3","bytes":5432832,"sha256":"60fe5aed91d79850f05ddb6be40a5b3bb879ab1e4d3f3e2c1c6b8cc739edacc6","durationSec":226.368},
  "junior-h-las-noches-lyrics-sheet": {"file":"junior-h-las-noches-lyrics-sheet.pdf","bytes":3052,"sha256":"079733ff7e72a8791b8c8031a2bfa2dca6e035fda6cbd9086dcf81659eeeed8a","durationSec":1},
  "kiss-i-was-made-for-lovin-you-backing-em-128bpm-440hz-full": {"file":"kiss-i-was-made-for-lovin-you-backing-Em-128bpm-440hz-full.mp3","bytes":5722622,"sha256":"56dd7aea7c6993810d3dfddf971d6892195a4df906a92ecf4a7f39699e7419e8","durationSec":238.2},
  "kiss-i-was-made-for-lovin-you-lyrics-sheet": {"file":"kiss-i-was-made-for-lovin-you-lyrics-sheet.pdf","bytes":3872,"sha256":"e9b36e8020b32b99531746a23aa01b2ee8426ba2416247d379374d1a8449e4e1","durationSec":1},
  "lolo-felix-arsenal-efectivo-backing-a-100bpm-440hz-full": {"file":"lolo-felix-arsenal-efectivo-backing-A-100bpm-440hz-full.mp3","bytes":6188555,"sha256":"65da847206498538205e7997483a3a1e7fd17a584d16156d60be1d9d2ffad503","durationSec":257.855},
  "lolo-felix-arsenal-efectivo-backing-a-119bpm-440hz-full": {"file":"lolo-felix-arsenal-efectivo-backing-A-119bpm-440hz-full.mp3","bytes":5201127,"sha256":"c4d678ff7d507c2ed69636e26ed3de34a633c71f98306ec28bd5923405d7b42e","durationSec":216.712},
  "los-enanitos-verdes-frances-limon-backing-b7-126bpm-440hz-full": {"file":"los-enanitos-verdes-frances-limon-backing-B7-126bpm-440hz-full.mp3","bytes":7617024,"sha256":"f5168a9e5f8a56248280b12447684f6ac99533202a8cefe8145c43c4e2a90928","durationSec":317.376},
  "los-enanitos-verdes-frances-limon-lyrics-sheet": {"file":"los-enanitos-verdes-frances-limon-lyrics-sheet.pdf","bytes":2598,"sha256":"8ab9693a88024bc3f9a55ac4791acaee70dbd58c99569b35640a37a9372c55b8","durationSec":1},
  "neil-young-all-along-the-watchtower-backing-am-115bpm-440hz-full": {"file":"neil-young-all-along-the-watchtower-backing-Am-115bpm-440hz-full.mp3","bytes":14832468,"sha256":"58a48571d67d381b6030ff5fc5e02666d9b2ef915c1bb4b9536bc678c20e0870","durationSec":370.808},
  "neil-young-all-along-the-watchtower-backing-am-115bpm-440hz-rhythm-down": {"file":"neil-young-all-along-the-watchtower-backing-Am-115bpm-440hz-rhythm-down.mp3","bytes":14833513,"sha256":"a3e52a5790656199eff043cd397e75ac1fc9271358709951e7ff1e2a055e2d4a","durationSec":370.834},
  "neil-young-all-along-the-watchtower-backing-am-90bpm-440hz-full": {"file":"neil-young-all-along-the-watchtower-backing-Am-90bpm-440hz-full.mp3","bytes":11370930,"sha256":"263dc3a778556c76919cb4c2bc2a8022f29cc7c34c410f577f88ca299f73b4ee","durationSec":473.783},
  "neil-young-all-along-the-watchtower-backing-am-90bpm-440hz-rhythm-down": {"file":"neil-young-all-along-the-watchtower-backing-Am-90bpm-440hz-rhythm-down.mp3","bytes":11369676,"sha256":"f10671f87ea83ebbb954b42c40b9d366add9630a0c8f64f242f0224352569501","durationSec":473.731},
  "nirvana-smells-like-teen-spirit-backing-fm-100bpm-440hz-full": {"file":"nirvana-smells-like-teen-spirit-backing-Fm-100bpm-440hz-full.mp3","bytes":7817969,"sha256":"bd68646932ca0921af34b13b3bf782c1e86cd96e669dc5e112a3b49b14c70db9","durationSec":325.747},
  "nirvana-smells-like-teen-spirit-backing-fm-100bpm-440hz-rhythm-down": {"file":"nirvana-smells-like-teen-spirit-backing-Fm-100bpm-440hz-rhythm-down.mp3","bytes":7817969,"sha256":"6655e54d9699dd7a416c0b82dfcdfe04e868b076796f6ac370d0476a4a0e9367","durationSec":325.747},
  "nirvana-smells-like-teen-spirit-backing-fm-117bpm-440hz-full": {"file":"nirvana-smells-like-teen-spirit-backing-Fm-117bpm-440hz-full.mp3","bytes":6681956,"sha256":"1a81b2bc11163cbfdf9fe40cc7c14ca6adfd0466fbe774775e52f141c10f00fa","durationSec":278.413},
  "nirvana-smells-like-teen-spirit-backing-fm-117bpm-440hz-rhythm-down": {"file":"nirvana-smells-like-teen-spirit-backing-Fm-117bpm-440hz-rhythm-down.mp3","bytes":6681956,"sha256":"f1264128882b2c82d31e357c2ad08d860ccde46f1419c00b8993501bc97154b8","durationSec":278.413},
  "pretenders-middle-of-the-road-backing-a-167bpm-440hz-full": {"file":"pretenders-middle-of-the-road-backing-A-167bpm-440hz-full.mp3","bytes":6138401,"sha256":"5ac365d45ebf424f9dcb7cb0042d09ca849bcd03a3443d6944adf62391eb7984","durationSec":255.765},
  "pretenders-middle-of-the-road-lyrics-sheet": {"file":"pretenders-middle-of-the-road-lyrics-sheet.pdf","bytes":5727,"sha256":"4ae1d13e6cabe9a6c777741c16eb3cb28feb06784ca154765a81ac9337536ccf","durationSec":1},
  "queen-dont-stop-me-now-full": {"file":"queen-dont-stop-me-now-full.mp3","bytes":6967436,"sha256":"09b3b2cbceab09d5d4a16e51a19f682d53a25c6bf3cbd2a2407b2f737ab3fb85","durationSec":214.632},
  "return-to-normal-wayfaring-stranger-backing-am-100bpm-440hz-full": {"file":"return-to-normal-wayfaring-stranger-backing-Am-100bpm-440hz-full.mp3","bytes":6712632,"sha256":"ca7dac1cdef3958b324ff582c1c728f4f30bb44c4cf93b66f378d212b329a423","durationSec":279.693},
  "return-to-normal-wayfaring-stranger-lyrics-sheet": {"file":"return-to-normal-wayfaring-stranger-lyrics-sheet.pdf","bytes":2443,"sha256":"6724c4835fcd7fead293b3576544c2e111ce1259c23f274f264afcc148eb20b2","durationSec":1},
  "ritchie-valens-la-bamba-backing-c-150bpm-440hz-full": {"file":"ritchie-valens-la-bamba-backing-C-150bpm-440hz-full.mp3","bytes":3054014,"sha256":"24357c78a214e9c4103e2f1c06c8f932a54d0a072fa443c6424a08d044ba8371","durationSec":127.008},
  "stuck-in-the-sound-lets-go-backing-d-89bpm-440hz-full": {"file":"stuck-in-the-sound-lets-go-backing-D-89bpm-440hz-full.mp3","bytes":5156928,"sha256":"148cf5668a1222ee82d5379c5b0736618732a2a18cc3b018af8baa4e9e210a25","durationSec":214.872},
  "stuck-in-the-sound-lets-go-lyrics-sheet": {"file":"stuck-in-the-sound-lets-go-lyrics-sheet.pdf","bytes":2505,"sha256":"bc2c42f54847df25b81189dbc165e2ec3a44baf4ec539e7f6348edce19c4e600","durationSec":1},
  "the-beatles-let-it-be-lyrics-sheet": {"file":"the-beatles-let-it-be-lyrics-sheet.pdf","bytes":3498,"sha256":"092841aa1f0cb93a5d4b99d27a2cc9ca528ce000587f90b3d9fbc25eb22a7b7c","durationSec":1},
  "the-cure-just-like-heaven-backing-a-151bpm-440hz-full": {"file":"the-cure-just-like-heaven-backing-A-151bpm-440hz-full.mp3","bytes":4799232,"sha256":"77663741c315370b0ebdaf5fd9299c37774eb8fed593722b6d79498bbcc0dfff","durationSec":199.968},
  "the-cure-just-like-heaven-lyrics-sheet": {"file":"the-cure-just-like-heaven-lyrics-sheet.pdf","bytes":3632,"sha256":"3811233145efbb79e48410dddfe335ad8438a1508f546349d6208c46b3f9aa11","durationSec":1},
  "the-white-stripes-seven-nation-army-lyrics-sheet": {"file":"the-white-stripes-seven-nation-army-lyrics-sheet.pdf","bytes":4349,"sha256":"d97df3c121b822a88a5381700dc3acc37fc6ecd5d648fe53254f30ca7c01985b","durationSec":1},
  "vicente-fernandez-madrecita-querida-backing-f-65bpm-440hz-full": {"file":"vicente-fernandez-madrecita-querida-backing-F-65bpm-440hz-full.mp3","bytes":6785401,"sha256":"294aa950f798fdabee9a11e2bc383aaa819b0c5e0f0071e5a11429515b7ac60d","durationSec":282.723},
  "vicente-fernandez-madrecita-querida-backing-f-78bpm-440hz-full": {"file":"vicente-fernandez-madrecita-querida-backing-F-78bpm-440hz-full.mp3","bytes":5654403,"sha256":"567cbd23b0702e7c6326cb0a3a333c30a7f441b28cae3aad6dd00f93474badd0","durationSec":235.598},
  "vicente-fernandez-madrecita-querida-backing-g-65bpm-440hz-full": {"file":"vicente-fernandez-madrecita-querida-backing-G-65bpm-440hz-full.mp3","bytes":6785401,"sha256":"77101063c2067429bc27428b50ff1ad4e649451b919281d7b66cf2ff4e363baf","durationSec":282.723},
  "vicente-fernandez-madrecita-querida-backing-g-78bpm-440hz-full": {"file":"vicente-fernandez-madrecita-querida-backing-G-78bpm-440hz-full.mp3","bytes":5654403,"sha256":"64a298012bf55aee36fef57cb2e51d2603d34be2aaca59aed31d0bdbcf243999","durationSec":235.598},
  "weezer-island-in-the-sun-backing-d-115bpm-440hz-full": {"file":"weezer-island-in-the-sun-backing-D-115bpm-440hz-full.mp3","bytes":4805568,"sha256":"f0bbf80761880288056fe52ee1487413d6a4d1b696978e7476890571703a16b2","durationSec":200.232},
  "weezer-island-in-the-sun-lyrics-sheet": {"file":"weezer-island-in-the-sun-lyrics-sheet.pdf","bytes":2913,"sha256":"90afc5ce8e5a06ffeb89dd24867c7e04a9a166fadea4f5c772f1b8a2146ed56d","durationSec":1}
};
/* SONG_FILES:END */
const SONG_FILE_PREFIX = 'private:';
const SONG_FILE_PIECE = 900000;                    // bytes per piece (firestore.rules pins pieceBytes == 900000)
const SONG_FILES_MONTH_LIMIT = 6 * 1024 * 1024 * 1024;   // 6 GiB a month of song downloads
const SONG_FILES_PARALLEL = 4;                     // pieces read at once
const SONG_FILES_IDB = 'gc-song-files';
const SONG_FILES_IDB_WAIT_MS = 5000;               // an IndexedDB that never answers: go on without the device copy
const SONG_FILES_LOCK_WAIT_MS = 60000;             // a tab that holds a song's lock this long (hung): go on without it

/* The built songs' audio entries (id -> { file, bytes, sha256, durationSec }),
   filled ONLY by the merge in app/builtsongs.js, replaced as a whole each
   time. An id on SONG_FILES is never taken from here. A built entry whose
   bytes changed under the same id drops this page's loaded copy of it. */
let sfBuilt = {};
function songFilesSetBuilt(map){
  const next = {};
  Object.keys(map || {}).forEach(id => { if(!Object.prototype.hasOwnProperty.call(SONG_FILES, id)) next[id] = map[id]; });
  Object.keys(sfBuilt).forEach(id => {
    const was = sfBuilt[id], now = next[id];
    if(sfUrls.has(id) && (!now || now.sha256 !== was.sha256 || now.bytes !== was.bytes)){
      try { URL.revokeObjectURL(sfUrls.get(id)); } catch(e) {}
      sfUrls.delete(id);
      sfBlobs.delete(id);
    }
  });
  sfBuilt = next;
}
/* The entry a download is checked against: the list's, else a built song's. */
function songFileEntry(id){
  if(Object.prototype.hasOwnProperty.call(SONG_FILES, id)) return SONG_FILES[id];
  return Object.prototype.hasOwnProperty.call(sfBuilt, id) ? sfBuilt[id] : null;
}
/* What a stored file is, from its listed name's extension: a chord sheet is a pdf (the lyric sheets of
   private songs: app/cards-sheet.js reads its bytes, songFileLoadBytes), every other file a song (mp3). The type
   goes on the Blob, so the device copy keeps it too. */
function songFileType(entry){ return /\.pdf$/i.test((entry && entry.file) || '') ? 'application/pdf' : 'audio/mpeg'; }
function songFileId(src){
  return (typeof src === 'string' && src.indexOf(SONG_FILE_PREFIX) === 0) ? src.slice(SONG_FILE_PREFIX.length) : null;
}
/* What a download is counted as: the base64 text the pieces travel as. */
function songFileCost(bytes){ return Math.ceil(bytes * 4 / 3); }
function songFileMonth(ms){
  const d = new Date(ms == null ? Date.now() : ms);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}
function songFileErr(code, detail){ const e = new Error(code + (detail ? ': ' + detail : '')); e.code = code; return e; }

/* Who is signed in, and the database: currentUser and ensureDb() (app/boot.js). A page without app/boot.js (a Song
   Journey page, tabs/journey.js) hands its own as window.SONG_FILE_HOST: { user() (the signed-in user or null),
   db() (a ready Firestore handle, or a promise of one) }, the same way it hands practice minutes PM_HOST. A page
   with neither gets no database: the load fails with the 'failed' line (no database), never a ReferenceError. */
function songFileHost(){
  const h = typeof window !== 'undefined' && window.SONG_FILE_HOST;
  if(h) return { user: h.user() || null, db: () => h.db() };
  return { user: typeof currentUser !== 'undefined' ? currentUser : null, db: () => (typeof ensureDb === 'function' ? ensureDb() : null) };
}

/* A guest: an anonymous sign-in on the preview link. The class site asks isGuestUser() (app/boot.js: not on the console);
   a Song Journey page has no boot.js, so its own host's user decides (an anonymous account there is a guest: the rules
   would refuse it the count anyway). The dev bypass has no isAnonymous flag, so it is not a guest here. */
function sfIsGuest(user){
  if(typeof isGuestUser === 'function') return isGuestUser();
  return !!(user && user.isAnonymous === true);
}

/* ── The device copy (IndexedDB) ── */
let sfDbOpen = null;
function sfIdb(){
  if(sfDbOpen) return sfDbOpen;
  sfDbOpen = new Promise(resolve => {
    let req, done = false;
    /* A connection that opens after the answer was already "none" (below) is
       closed at once: this page will not use it, and an open one blocks the
       next version upgrade (the same as bsIdb, app/builtsongs.js). */
    const end = conn => { if(!done){ done = true; resolve(conn); } else if(conn){ try { conn.close(); } catch(e) {} } };
    /* An open that never answers (seen when another tab holds an upgrade, or
       storage is wedged) must not leave "Loading the song… 0%" up for good:
       after SONG_FILES_IDB_WAIT_MS the page goes on with no device copy. */
    setTimeout(() => end(null), SONG_FILES_IDB_WAIT_MS);
    try { req = indexedDB.open(SONG_FILES_IDB, 1); } catch(e) { end(null); return; }
    req.onupgradeneeded = () => { try { req.result.createObjectStore('files', { keyPath: 'id' }); } catch(e) {} };
    req.onsuccess = () => end(req.result);
    req.onerror = () => end(null);       // private window, blocked storage: no copy, the song still plays this time
    req.onblocked = () => end(null);
  });
  return sfDbOpen;
}
function sfIdbDo(mode, fn){
  return sfIdb().then(db => new Promise((resolve, reject) => {
    if(!db){ resolve(null); return; }
    let tx, r;
    try { tx = db.transaction('files', mode); r = fn(tx.objectStore('files')); }
    catch(e){ reject(e); return; }
    tx.oncomplete = () => resolve(r && 'result' in r ? r.result : null);
    tx.onerror = () => reject(tx.error || (r && r.error) || new Error('IndexedDB'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB abort'));
  }));
}
function sfCopyGet(id){
  return Promise.race([sfIdbDo('readonly', s => s.get(id)).catch(() => null), new Promise(r => setTimeout(() => r(null), SONG_FILES_IDB_WAIT_MS))]);
}
function sfCopyPut(rec){ return sfIdbDo('readwrite', s => s.put(rec)); }
function sfCopyOk(rec, entry){
  return !!(rec && entry && rec.sha256 === entry.sha256 && rec.bytes === entry.bytes && rec.blob && rec.blob.size === entry.bytes);
}

/* ── This page's loaded files ── */
const sfUrls = new Map();       // id -> blob: address of the checked copy
const sfBlobs = new Map();      // id -> that checked copy (a Blob), for songFileLoadBytes; dropped with its address
const sfInflight = new Map();   // id -> { promise, listeners:Set }
let sfPersistAsked = false;
/* This Chromebook said it is full (a QuotaExceededError saving a song's device copy, or loading one) at least once in
   this page. The song still plays from memory that time; a later song that does not load then opens the song help
   pop-up as "This Chromebook is full." (app/songhelp.js). */
let sfQuotaHit = false;
/* ONE COUNT, ONE REFUSAL PER SONG PER PAGE. A song is
   counted against the month at most once in a page session (key: id and
   SHA-256): a retry after a dropped connection downloads again without
   counting again. A stored file found broken after it was counted (a piece
   missing, a wrong length, a wrong SHA-256) is remembered for the page and
   refused at once on the next press, with no read and no count: the student
   sees "not ready", and a reload (after the teacher uploads it again) tries
   afresh. Not counting a retry gives a page nothing it could not already take:
   the rules cannot count reads at all (firestore.rules, SONG FILES: honest
   limits), so the counter only ever measures honest traffic.
   KNOWN: so retries after dropped downloads are free, and
   honest traffic on bad Wi-Fi can run over the count: each retry downloads
   again (or part of the song) without adding to the month. */
const sfCounted = new Set();    // id + ':' + sha256 counted in this page
const sfBroken = new Map();     // id + ':' + sha256 -> 'notready'
let sfHashedCopy = new Set();   // id + ':' + sha256 of device copies re-hashed in this page

/* A copy loaded in this page plays only while someone is signed in: after a
   sign-out the same tab asks again, and songFileLoad says "sign in". */
function songFileSrc(src){
  const id = songFileId(src);
  return (id && sfUrls.has(id) && songFileHost().user) ? sfUrls.get(id) : src;
}
function songFileNeedsLoad(src){
  const id = songFileId(src);
  return !!id && !(sfUrls.has(id) && songFileHost().user);
}

function sfHex(buf){
  const b = new Uint8Array(buf); let s = '';
  for(let i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
  return s;
}
/* The pieces of a stored file, checked and put back together: each piece's
   index and length must be the ones its place in the file implies, every
   piece must be there, and the whole must have the expected size and
   SHA-256. Read SONG_FILES_PARALLEL at a time, in any order; each lands at
   its own offset. Also used by the console's Verify (teacher-songfiles.js). */
async function songFileReadPieces(db, id, expect, onProgress, stop){
  const n = Math.ceil(expect.bytes / SONG_FILE_PIECE);
  const out = new Uint8Array(expect.bytes);
  const ref = db.collection('songFiles').doc(id).collection('pieces');
  /* failed: one reader has given up (a missing or bad piece, a failed read), so the file is lost and the
     others stop at their next piece instead of reading the rest into a buffer nobody uses (APP-CORE-5). */
  let next = 0, got = 0, failed = false;
  const one = async () => {
    try {
      while(next < n && !failed){
        if(stop && stop()) throw songFileErr('cancelled');   // nobody waits for it any more: read no more pieces
        const k = next++;
        const snap = await ref.doc(String(k)).get();
        if(failed) return;   // another reader gave up while this piece was on its way: no late progress either
        if(!snap.exists) throw songFileErr('missing', 'piece ' + k + ' of ' + n);
        const d = snap.data() || {};
        const bytes = d.data && typeof d.data.toUint8Array === 'function' ? d.data.toUint8Array() : null;
        const want = k < n - 1 ? SONG_FILE_PIECE : expect.bytes - SONG_FILE_PIECE * (n - 1);
        if(d.i !== k || !bytes || bytes.length !== want) throw songFileErr('bad', 'piece ' + k + ' is not the right size');
        out.set(bytes, k * SONG_FILE_PIECE);
        got += bytes.length;
        if(onProgress) onProgress(got / expect.bytes);
      }
    } catch(e){ failed = true; throw e; }
  };
  await Promise.all(Array.from({ length: Math.min(SONG_FILES_PARALLEL, n) }, one));
  const sha = sfHex(await crypto.subtle.digest('SHA-256', out));
  if(sha !== expect.sha256) throw songFileErr('bad', 'the SHA-256 is not the list\'s');
  return out;
}
/* Add a download's cost to this month's count, unless that passes the limit.
   Returns the month's count before it, or throws 'limit'. A guest (below) gets null: its download was not counted. */
async function songFileCount(db, cost){
  const ref = db.collection('songFilesUsage').doc(songFileMonth());
  let snap;
  /* A guest's read is allowed only for the server's month (the rules' songFilesThisMonth), so a refused read of the
     count means this device's date is wrong: stop it like a student whose count is refused, not as a free download. */
  try { snap = await ref.get(); }
  catch(e){ if(e && e.code === 'permission-denied' && sfIsGuest(songFileHost().user)) throw songFileErr('clock'); throw e; }
  const used = snap.exists ? Number((snap.data() || {}).bytes) || 0 : 0;
  if(used + cost > SONG_FILES_MONTH_LIMIT) throw songFileErr('limit');
  /* A guest (the preview link, app/guest.js) READS the count and stops at the limit like a student, but never raises it:
     the rules let it only look (a leaked link must not be able to fill the counter and stop every student's downloads). */
  if(sfIsGuest(songFileHost().user)) return null;
  /* The read passed, so the account may count; a refused count then means the
     month in the id is not the server's month: this device's date is wrong.
     The race: two Chromebooks that both read the count before
     either adds can pass the limit by up to (N - 1) x one song's cost; the
     limit sits 4 GiB under the free plan's 10 for that reason. */
  try { await ref.set({ bytes: firebase.firestore.FieldValue.increment(cost) }, { merge: true }); }
  catch(e){ if(e && e.code === 'permission-denied') throw songFileErr('clock'); throw e; }
  return used;
}
/* 'server': Firestore answered with an error code of its own (a quota, a timeout, an internal error, or any other of
   its codes), so the cause is not this Chromebook. The card says sf.server ("press play again later, tell your teacher
   if it keeps happening") and the song help pop-up stays shut: emptying Downloads cannot fix it. These are the SDK's
   codes (FirestoreErrorCode, firebase 10.12.2: 16 in all) that have no line of their own: permission-denied and
   unauthenticated are 'denied', unavailable is 'offline', and cancelled keeps its own code (no pop-up). Only an error
   with no Firestore code (a device-side failure: a TypeError, an IndexedDB DOMException, whose code is a number) stays
   'failed', the one code that opens the pop-up. */
const SF_SERVER_CODES = ['resource-exhausted', 'deadline-exceeded', 'internal', 'unknown', 'invalid-argument', 'not-found', 'already-exists', 'failed-precondition', 'aborted', 'out-of-range', 'unimplemented', 'data-loss'];
function sfFirestoreCode(e){
  const c = e && e.code;
  if(c === 'permission-denied' || c === 'unauthenticated') return 'denied';
  if(c === 'unavailable') return 'offline';
  if(SF_SERVER_CODES.includes(c)) return 'server';
  if(c === 'missing' || c === 'bad' || c === 'notready') return 'notready';
  if(c === 'limit' || c === 'offline' || c === 'denied' || c === 'signin' || c === 'clock' || c === 'cancelled') return c;
  return 'failed';
}
/* With one lock per song across this browser's tabs (Web Locks), so two tabs
   asking for the same song download it once: the second finds the first's
   copy when the lock comes free. */
function sfWithLock(id, fn){
  try {
    if(typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request){
      /* A tab that hung holding the lock must not leave this one on
         "Loading… 0%": after SONG_FILES_LOCK_WAIT_MS it goes on without the lock
         (at worst a second download of the song). KNOWN: a
         download slower than 60 s in another tab is treated the same way, so
         this tab downloads and counts it again; and a hung tab costs the
         others 60 s of "Loading… 0%" first. */
      const opts = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? { signal: AbortSignal.timeout(SONG_FILES_LOCK_WAIT_MS) } : {};
      return navigator.locks.request('gc-song-file:' + id, opts, fn).catch(e => {
        if(e && (e.name === 'AbortError' || e.name === 'TimeoutError')) return fn();
        throw e;
      });
    }
  } catch(e) {}
  return fn();
}
/* wanted(): someone still waits for this song. A load nobody waits for any
   more (the card asked for another tempo or mix, or stopped) ends before it
   counts, and reads no more pieces. */
async function sfLoadOnce(id, entry, progress, wanted){
  const gone = () => !!wanted && !wanted();
  const key = id + ':' + entry.sha256;
  /* A device copy is trusted by its label and size, and re-hashed the first
     time a page plays it (about 20 ms for 15 MB on a Mac; a slow Chromebook
     stays well under a second). A copy that does
     not hash to the list's SHA-256 is downloaded again and replaced. */
  const fromCopy = async () => {
    const rec = await sfCopyGet(id);
    if(!sfCopyOk(rec, entry)) return null;
    if(!sfHashedCopy.has(key)){
      let sha = '';
      try { sha = sfHex(await crypto.subtle.digest('SHA-256', await rec.blob.arrayBuffer())); } catch(e) { return null; }
      if(sha !== entry.sha256) return null;
      sfHashedCopy.add(key);
    }
    return rec.blob;
  };
  let blob = await fromCopy();
  if(blob) return blob;
  /* Checked after the device copy: a good copy on the
     device plays even if this page once found the stored file broken. */
  if(sfBroken.has(key)) throw songFileErr('notready', 'broken earlier in this page');
  return sfWithLock(id, async () => {
    const again = await fromCopy();           // another tab finished while this one waited
    if(again) return again;
    if(gone()) throw songFileErr('cancelled');
    if(typeof navigator !== 'undefined' && navigator.onLine === false) throw songFileErr('offline');
    const host = songFileHost();
    const db = await host.db();
    if(!db) throw songFileErr('failed', 'no database');
    const head = await db.collection('songFiles').doc(id).get();
    const h = head.exists ? head.data() || {} : null;
    if(!h || h.state !== 'ready' || h.bytes !== entry.bytes || h.sha256 !== entry.sha256 || h.pieces !== Math.ceil(entry.bytes / SONG_FILE_PIECE))
      throw songFileErr('missing', h ? 'the stored file is not the one on the list' : 'not uploaded');
    if(gone()) throw songFileErr('cancelled');
    if(!sfCounted.has(key)){
      /* A guest's download is not counted (null): do not remember it as counted, or a student who signs in on the same
         page and loads the song would not be counted either. */
      if((await songFileCount(db, songFileCost(entry.bytes))) !== null) sfCounted.add(key);
    }
    let bytes;
    try { bytes = await songFileReadPieces(db, id, entry, progress, gone); }
    catch(e){
      if(e && (e.code === 'missing' || e.code === 'bad')) sfBroken.set(key, 'notready');
      throw e;
    }
    const b = new Blob([bytes], { type: songFileType(entry) });
    /* A full device (QuotaExceededError) or blocked storage: play it from
       memory this time; the next page load downloads it again. A full device
       is remembered for the song help pop-up (sfQuotaHit). */
    try {
      await sfCopyPut({ id, sha256: entry.sha256, bytes: entry.bytes, blob: b, savedAt: Date.now() });
      if(!sfPersistAsked && typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist){
        sfPersistAsked = true;
        navigator.storage.persist().catch(() => {});
      }
    } catch(e) { if(e && e.name === 'QuotaExceededError') sfQuotaHit = true; }
    return b;
  });
}
/* Load one song for this page: resolves to its blob: address, or rejects
   with an Error whose .code is the line to show: signin, denied, limit,
   offline, notready, clock, cancelled, server or failed. One load per song at a time in a page;
   every caller gets the same promise, and each caller's onProgress (0..1)
   is told as pieces arrive. */
/* `waiter` (from songFileWaitThen): a card that may give up. The load goes on
   while any caller still wants it; a plain call (no waiter) always does. The
   returned promise carries release(), which the waiter calls when it gives up. */
function songFileLoad(id, onProgress, waiter){
  if(!songFileHost().user) return Promise.reject(songFileErr('signin'));
  if(sfUrls.has(id)) return Promise.resolve(sfUrls.get(id));
  const entry = songFileEntry(id);
  if(!entry) return Promise.reject(songFileErr('notready', 'not on the list'));
  let job = sfInflight.get(id);
  if(!job){
    const listeners = new Set();
    const j = { listeners, waiters: 0, direct: 0 };
    j.promise = sfLoadOnce(id, entry, f => listeners.forEach(fn => { try { fn(f); } catch(e) {} }), () => j.direct > 0 || j.waiters > 0)
      .then(blob => {
        const url = URL.createObjectURL(blob);
        sfUrls.set(id, url);
        sfBlobs.set(id, blob);
        return url;
      }, e => { if(e && e.name === 'QuotaExceededError') sfQuotaHit = true; throw songFileErr(sfFirestoreCode(e), e && e.message); })
      .finally(() => { if(sfInflight.get(id) === j) sfInflight.delete(id); });
    job = j;
    sfInflight.set(id, job);
  }
  if(onProgress) job.listeners.add(onProgress);
  const p = job.promise.then(u => u);
  if(waiter){
    job.waiters++;
    let held = true;
    p.release = () => { if(held){ held = false; job.waiters--; if(onProgress) job.listeners.delete(onProgress); } };
  } else { job.direct++; p.release = () => {}; }
  return p;
}

/* A file's BYTES for this page (the lyric sheets of private songs). pdf.js cannot read a blob: address
   here: index.html's CSP has no blob: in connect-src, so it is handed the bytes (getDocument({ data }), as the
   console's pdfs are, teacher-sb-pdf.js). The same load as songFileLoad: the same sign-in rule, the same in-flight
   job (a sheet asked for twice at once downloads once), the same checks, the device copy and the monthly count.
   Each call gives a fresh copy: pdf.js takes over the buffer it is handed. Rejects with songFileLoad's codes. */
async function songFileLoadBytes(id){
  await songFileLoad(id);
  const b = sfBlobs.get(id);
  if(!b) throw songFileErr('failed', 'the loaded copy was let go');
  return new Uint8Array(await b.arrayBuffer());
}

/* Empty this Chromebook's saved song copies (the song help pop-up's "Clear saved songs and reload", app/songhelp.js).
   Only the 'files' store of 'gc-song-files': saved progress, sign-in and settings are elsewhere. Resolves true once the
   store is empty, false when IndexedDB is not there or did not answer; never rejects. This page's loaded songs
   (sfUrls) stay playable: the pop-up reloads the page next. */
function songFilesClearDevice(){
  return sfIdb().then(db => db ? sfIdbDo('readwrite', s => s.clear()).then(() => true) : false).catch(() => false);
}

/* ── The line a card shows while it waits, or instead of playing ── */
/* notready (not uploaded, an unfinished upload, a broken stored file, no
   loader on the page) asks for nothing: another press would not help. Only
   failed (a dropped connection, an error with no Firestore code) and server
   (any other Firestore error code, sfFirestoreCode) say to press again: failed
   "in a minute", server "later" (a daily quota lasts longer than a minute);
   only failed opens the song help pop-up. */
const SONG_FILE_LINE_KEYS = { loading: 'sf.loading', signin: 'sf.signIn', denied: 'sf.notAllowed', limit: 'sf.limit', offline: 'sf.offline', notready: 'sf.notReady', clock: 'sf.clock', failed: 'sf.failed', server: 'sf.server' };
/* Where the line goes: a practice card's own status line (.pc-status); in a
   snippet card, a .sf-line made the first time a
   private song is pressed (a public card never gets one). */
function songFileLineEl(host, make){
  if(!host) return null;
  const pc = host.querySelector('.pc-status');
  if(pc) return pc;
  let el = host.querySelector('.sf-line');
  if(!el && make){
    el = document.createElement('div');
    el.className = 'sf-line';
    el.setAttribute('role', 'status');
    const after = host.querySelector('.snip-controls');
    if(after && after.parentNode) after.parentNode.insertBefore(el, after.nextSibling);
    else host.appendChild(el);
  }
  return el;
}
/* A Song Journey page (window.SONG_FILE_HOST) has no sign-in button: its sign-in line points to the class site.
   'reload' is that page's own line when its Firebase scripts never loaded (tabs/journey.js): nothing there loads
   them again, so the line says to reload the page, not to press again. */
const SONG_FILE_JOURNEY_KEYS = { signin: 'journey.sfSignIn', reload: 'journey.sfReload' };
function songFileShow(host, code, frac){
  const journey = typeof window !== 'undefined' && !!window.SONG_FILE_HOST && SONG_FILE_JOURNEY_KEYS[code];
  const key = code ? (journey || SONG_FILE_LINE_KEYS[code] || 'sf.failed') : '';
  const el = songFileLineEl(host, !!key);
  if(!el) return;
  if(!key){ el.innerHTML = ''; return; }
  const params = code === 'loading' ? { pct: Math.max(0, Math.min(99, Math.floor((frac || 0) * 100))) } : null;
  const span = document.createElement('span');
  span.className = 'sf-msg sf-' + code;
  span.setAttribute('data-i18n', key);
  if(params) span.setAttribute('data-i18n-params', JSON.stringify(params));
  span.textContent = t(key, params || undefined);
  el.innerHTML = '';
  el.appendChild(span);
}
let sfWait = null;              // { host, token, ui, restart, load } — the one card waiting for its song
function songFileCancelWait(){
  if(!sfWait) return;
  const w = sfWait;
  sfWait = null;
  if(w.load && w.load.release) w.load.release();   // nobody else waiting: the load ends before it counts or reads more
  songFileShow(w.host, '');
  if(w.ui && w.ui.done) try { w.ui.done(); } catch(e) {}
}
/* A fold, a step or a card is closing (app/activities-2.js, beside each
   snipStop / pcStop it already makes): cancel a song still loading in it. */
function songFileCancelWaitIn(el){
  if(sfWait && el && typeof el.contains === 'function' && el.contains(sfWait.host)) songFileCancelWait();
}
function songFileWaitingFor(host){ return !!(sfWait && sfWait.host === host); }
/* The wait ends as on any stop (nothing starts by itself), but its file goes on loading, so the next press plays at
   once: the console's whole-song card when the projector's tab goes to the slides (app/activities-list.js).
   keep(host) says which waits. A direct hold on the same download, so the wait's release no longer ends it. */
function songFileStopWaitKeepLoading(keep){
  const w = sfWait;
  if(!w || !keep(w.host)) return;
  songFileLoad(w.id).catch(() => {});
  songFileCancelWait();
}
/* The card changed its tempo or mix while its song loads:
   press it again now, so it waits for the file it wants NOW. The old wait is
   cancelled by that press (a stop), and its load, if nobody else wants it,
   ends before it counts or reads more pieces. */
function songFileRedoWait(host){
  if(!sfWait || sfWait.host !== host) return false;
  const r = sfWait.restart;
  songFileCancelWait();
  r();
  return true;
}
/* The card is still where the student can see it: on the page, laid out, not
   inside a closed <details>, [hidden] or [inert]. A song never starts by
   itself anywhere else. */
function songFileHostShown(host){
  if(!host || !host.isConnected) return false;
  if(typeof host.closest === 'function' && host.closest('details:not([open]), [hidden], [inert]')) return false;
  if(typeof host.getClientRects === 'function' && !host.getClientRects().length) return false;
  return true;
}
/* The card `host` asked for `src` (a private path not loaded yet). Show the
   loading line, load it, and call restart() — the same press again — once it
   is here, if this is still the card waiting and it is still on the page.
   Any stop (songFileCancelWait) or another card's wait cancels the restart. */
/* `ui` (optional): { wait(), done() } — the player's own button while it
   waits (Stop shows; a press cancels), put back when the wait ends by a
   cancel, a failure or the restart. */
function songFileWaitThen(host, src, restart, ui){
  const id = songFileId(src);
  songFileCancelWait();
  const token = {};
  const w = sfWait = { host, id, token, ui, restart, load: null };
  const mine = () => sfWait && sfWait.token === token;
  songFileShow(host, 'loading', 0);
  if(ui && ui.wait) try { ui.wait(); } catch(e) {}
  const end = () => { sfWait = null; if(ui && ui.done) try { ui.done(); } catch(e) {} };
  w.load = songFileLoad(id, f => { if(mine()) songFileShow(host, 'loading', f); }, true);
  w.load.then(() => {
    if(!mine()) return;
    end();
    songFileShow(host, '');
    if(songFileHostShown(host)) restart();
  }, e => {
    if(!mine()) return;
    end();
    const code = (e && e.code) || 'failed';
    songFileShow(host, code);
    /* The song help pop-up (app/songhelp.js) for a failure the card's line cannot explain; it decides by the code
       (only 'failed' opens it; 'server', any Firestore error code, is not this Chromebook's: the line alone). */
    if(typeof songLoadFailed === 'function') songLoadFailed(code);
  });
}
