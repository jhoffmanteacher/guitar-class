/* tools/checks/console.mjs — the teacher console: config/class writes, the roster, song popularity, server reads,
   usage counts.
   Sections: 1ai, 1cf, 1ch, 1fv, 1fu, 1gl, 1gm, 1gn, 1go.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync } from 'node:fs';
import { siteParts, siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, MODULE_FILES, stripJsComments, maskComments, jsFunctionBody } from './lib.mjs';

/* ═════════════════════════════════════════════════════════════════
   1ai. NO CONFIG WRITE SKIPS THE STALE-WRITE GUARD — teacher.js reads
   config/class once per view and computes every merge patch from that
   in-memory copy. Nothing listens to the doc, so a second console (another
   tab, the other machine) makes that copy stale, and a stale merge used to
   win silently: Firestore accepted it, the other session's change vanished,
   and neither screen said anything. teacherWriteConfig() is the fix — a
   transaction that compares config/class's `configVersion` with the one this
   tab read, and either rejects the write loudly or, for a caller that named
   the cells it depends on, lets an unrelated concurrent edit through.

   It only holds while EVERY writer goes through it. A `.set()` written
   straight onto the doc looks exactly like the fifteen that came before it
   and is invisible in review, so the detector is a flat ban: in teacher.js
   the only things allowed to touch config/class are the one `.get()` in
   loadTeacherClassConfig and the one document ref inside teacherWriteConfig
   itself. The writer count is pinned for the same reason 1ad pins its title
   counts — a sixteenth writer is fine, but it should be typed here
   deliberately, after a look at whether it can pass a `base` or needs the
   strict default.
   ═════════════════════════════════════════════════════════════════ */
const CONFIG_WRITERS = 33;   // teacherWriteConfig() call sites in teacher.js — 33rd: teacherSetChordDefault (teacher-songs.js, the Songs view's "Songs open on" Full chords / Power chords switch, config/class.chordDefault; cell-checked on its one cell, as the Games switch), 2026-12-12; 32nd: teacherSetActivityKeepToday (teacher-activities-2.js, the "Keep in Today's activities" box beside the release date; cell-checked on its one keepTodayActivities cell, as Play Along), 2026-11-16; 29th-31st (teacher-remove.js, 2026-11-14): the Delete dialog's "console settings for this student" step (cell-checked on exactly the student's cells it removes) and the two markers, progressDeleted and progressStartOver (each cell-checked on its one uid cell); 28th: lqgWrite (teacher-livegames.js, the Live In-Class Games list; cell-checked on the one liveGames cell each change was worked out from: the order array, one name, one removed flag), 2026-11-13; 27th: teacherSetPmWeekGoal (cell-checked on its pmWeekGoals week cell, one cell, the Practice minutes "This week's goal" box), 2026-11-09; 26th: teacherSetModuleHidden (cell-checked on each hiddenActivities row it writes), 2026-10-22; 25th: teacherSetClassSong (cell-checked on its classSongs row), 2026-10-22; 22nd/23rd: teacherSetActivityStudent (cell-checked on one student's tick) and teacherSetActivityWholeClass (strict), 2026-10-13; 24th: teacherSetSongPlace (cell-checked on its songLibrary row), 2026-10-20
function checkConfigWriteGuard() {
  head('1ai. Every config/class write goes through the stale-write guard');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let src;
  try { src = siteSource('teacher.js', ROOT).replace(/\r\n/g, '\n'); }
  catch { flag('teacher.js unreadable — 1ai cannot check this'); return; }

  /* The guard itself, before anything is measured against it. Each piece is
     load-bearing: without the transaction the check-then-write races, and
     without configVersion there is nothing to check. */
  const guard = (src.match(/async function teacherWriteConfig\([\s\S]*?\n}\n/) || [])[0];
  if (!guard) { flag('teacher.js: teacherWriteConfig() not found — the stale-write guard is gone'); return; }
  for (const [needle, why] of [
    ['runTransaction', 'the version check and the write must be one atomic step, or two tabs can both pass it'],
    ['configVersion', 'there is no version to compare'],
    ['teacherStaleConfigError', 'a rejected write must throw something teacherConfigSaveFailed can recognise'],
  ]) if (!guard.includes(needle)) flag(`teacher.js teacherWriteConfig(): no ${needle} — ${why}`);
  if (!/teacherConfigVersion = Number\(cfg\.configVersion\)/.test(src))
    flag('teacher.js loadTeacherClassConfig(): does not record cfg.configVersion — the guard would compare against a version this tab never read');

  /* Every mention of the doc, and the two that are allowed to be there. Any
     quote style, and the path form db.doc('config/class'): matching only
     doc('class') let a doc("class").set(…) through (review 2026-11-08).
     Each mention on a line is judged on its own, so a read beside a write
     doesn't excuse the write. */
  const DOC_CLASS = /\bdoc\(\s*(['"`])(?:config\/)?class\1\s*\)/g;
  src.split('\n').forEach((line, li) => {
    const hits = [...line.matchAll(DOC_CLASS)];
    if (!hits.length) return;
    // A read is fine; a write through the snapshot it returns (s.ref.set(…)) is a write.
    const okGet = hits.every(m => /^\.get\(\)/.test(line.slice(m.index + m[0].length))) && !/\.ref\s*\.\s*(set|update|delete)\s*\(/.test(line);
    const okRef = hits.length === 1 && /const ref = dbh\.collection\('config'\)\.doc\('class'\);/.test(line) && guard.includes(line.trim());
    if (!okGet && !okRef)
      flag(`teacher.js:${li + 1}: config/class touched outside teacherWriteConfig() — a write here skips the version check and would silently overwrite another console's change. "${line.trim().slice(0, 80)}"`);
  });

  const writers = (src.match(/await teacherWriteConfig\(/g) || []).length;
  if (writers !== CONFIG_WRITERS)
    flag(`teacher.js: ${writers} teacherWriteConfig() call sites, expected ${CONFIG_WRITERS} — if that is a new writer, decide whether it can name the cells it depends on (a \`base\`) or needs the strict default, then bump CONFIG_WRITERS here`);
  /* Every writer reports through the shared handler, which is the only
     thing that tells a stale rejection apart from a dropped connection.
     +1 for the function's own declaration. */
  const reporters = (src.match(/teacherConfigSaveFailed\(e,/g) || []).length;
  if (reporters !== CONFIG_WRITERS + 1)
    flag(`teacher.js: ${reporters - 1} catch blocks call teacherConfigSaveFailed(e, …), expected ${CONFIG_WRITERS} — a writer left on a bare alert() reports a stale write as a connection problem`);

  if (bad === 0) ok(`${CONFIG_WRITERS} config/class writers, all behind teacherWriteConfig() and reporting through teacherConfigSaveFailed()`);
}

/* teacherTame() (teacher-core.js), which teacherFetchStudents calls: lifted with it. '' when it is gone, and the roster runs below then throw. */
function tameSrc(tsrc) {
  const at = tsrc.indexOf('function teacherTame('), body = at < 0 ? null : jsFunctionBody(tsrc, 'teacherTame');
  return body ? tsrc.slice(at, tsrc.indexOf('{', at)) + body + '\n' : '';
}
/* 1cf. THE CLASS ROSTER SKIPS THE TEACHER'S OWN HEAR IT FIRST STUB (Friday
   check R2-1, Jonathan 2026-10-31; widened after the review, R3-1/R3-2).
   Hear It First saves the signed-in account's trainer profile into
   progress/{uid} with mergeFields, which creates the document when it is
   missing, so it follows Jonathan between machines. On the teacher's own account
   that document holds nothing a student has, and teacherFetchStudents drew it as
   a nameless row under Unassigned. It does not stay `{trainer}`: Hear It First
   runs in student mode, every student-mode page load runs swap45Commit, and that
   writes `migrations.swap45` into an unmarked document, so from the second visit
   the stub is `{trainer, migrations}`. The test is therefore "the row would be
   empty" (no name, no email, no period, no skills / responses / games / class
   activities / exit checks), not "only these keys".
   Checked by RUNNING the real teacherFetchStudents (lifted out of teacher.js)
   against a stand-in database, once for each account that could be signed in.
   The documents: two stubs (`{trainer}` and `{trainer, migrations}`), two
   students, another account's stub, and three accounts that hold something (a
   name, responses, a period). Expected, for each sign-in: the signed-in
   account's own document is skipped when it is a stub and listed when it holds
   anything; every other document is always listed; signed out, nothing is
   skipped. Pinned: 8 documents x 6 sign-ins. */
function checkRosterSkipsTrainerStub() {
  head('1cf. The class roster skips the teacher\'s own Hear It First stub');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let tsrc = '';
  try { tsrc = siteSource('teacher.js', ROOT); } catch { flag('teacher.js could not be read \u2014 1cf cannot check the roster'); return; }
  const at = tsrc.indexOf('async function teacherFetchStudents(');
  const body = at < 0 ? null : jsFunctionBody(tsrc, 'teacherFetchStudents');
  if (at < 0 || body === null) { flag('teacher.js: teacherFetchStudents() not found \u2014 1cf cannot run the roster (renamed? update this check with it)'); return; }
  const fnSrc = tameSrc(tsrc) + tsrc.slice(at, tsrc.indexOf('{', at)) + body;
  const DOCS = [
    ['teacher-0', { trainer: { v: 1 } }],                                           // a stub straight after the first Hear It First save
    ['teacher-1', { trainer: { v: 1 }, migrations: { swap45: true } }],             // the same stub after the next student-mode page load (swap45Commit)
    ['stu-a', { name: 'Ana', email: 'ana@x.test', skills: { s1: 'gotit' } }],
    ['stu-b', { name: 'Ben', email: 'ben@x.test' }],
    ['other-stub', { trainer: { v: 1 }, migrations: { swap45: true } }],            // another account's stub: not the signed-in one, so listed
    ['teacher-2', { trainer: { v: 1 }, name: 'Test Student', email: 'test@x.test' }],
    ['teacher-3', { trainer: { v: 1 }, responses: { r1: 'x' } }],
    ['teacher-4', { trainer: { v: 1 }, migrations: { swap45: true }, period: '4' }],
  ];
  const STUBS = new Set(['teacher-0', 'teacher-1']);
  const roster = async (uid) => {
    const ctx = vm.createContext({ ensureDb: async () => {}, swap45Marked: () => true, swap45Remap: d => d, String, Object, Array, Promise,
      currentUser: uid ? { uid } : null,
      db: { collection: () => ({ get: async () => ({ forEach: fn => DOCS.forEach(([id, data]) => fn({ id, data: () => data })) }) }) } });
    const got = await vm.runInContext(fnSrc + '\nteacherFetchStudents()', ctx);
    return got.map(x => x.uid);
  };
  return (async () => {
    const SIGN_INS = ['teacher-0', 'teacher-1', 'teacher-2', 'teacher-3', 'teacher-4', null];
    for (const uid of SIGN_INS) {
      const ids = await roster(uid);
      const want = DOCS.map(d => d[0]).filter(id => !(uid && id === uid && STUBS.has(id)));
      if (JSON.stringify(ids) !== JSON.stringify(want)) flag('signed in as ' + (uid || 'nobody') + ', the roster lists ' + JSON.stringify(ids) + ', expected ' + JSON.stringify(want) + (uid && STUBS.has(uid) ? ' (the signed-in account\'s own stub skipped, every other document listed)' : ' (nothing skipped: this account\'s own document holds data, or nobody is signed in)'));
    }
    /* A crafted record (Friday check, 2026-12-25): a map with its own toString / valueOf, which makes String() throw, in every place a view
       prints. The student stays listed, every other value is kept, and nothing left in the row throws. */
    {
      const T = { toString: 'x', valueOf: 'y' };
      const crafted = { name: 'Eve', responses: { r1: T, r2: [{ value: T }, { value: '80' }], r3: 'kept' }, exitChecks: { 'ca-14': { score: 3, at: T, picks: [T, 'b'] } },
        games: { coachSkill: { s: { at: T, level: 2 } }, drillSkill: { s: { best: T } } }, songOpens: { 'ca-1': T, 'ca-2': 3 } };
      const ctx = vm.createContext({ ensureDb: async () => {}, swap45Marked: () => true, swap45Remap: d => d, currentUser: null, console: { warn() {} },
        db: { collection: () => ({ get: async () => ({ forEach: fn => fn({ id: 'eve', data: () => crafted }) }) }) } });
      const rows = await vm.runInContext(fnSrc + '\nteacherFetchStudents()', ctx);
      const throwers = [];
      const walk = (v, p) => { if (v && typeof v === 'object') { if (!Array.isArray(v)) { try { String(v); } catch { throwers.push(p); } } Object.keys(v).forEach(k => walk(v[k], p + '.' + k)); } };
      if (rows[0]) walk(rows[0], 'row');
      const r = rows[0] || {};
      if (rows.length !== 1 || throwers.length || !r.responses || r.responses.r3 !== 'kept' || r.responses.r2[1].value !== '80' || r.exitChecks['ca-14'].score !== 3 || r.exitChecks['ca-14'].picks[1] !== 'b' || r.songOpens['ca-2'] !== 3)
        flag('one crafted progress record: ' + rows.length + ' row(s), values that throw when printed: ' + (throwers.join(', ') || 'none') + ' (want 1 row, none, and its other values kept): teacherTame() in teacher-core.js');
      const stamp = new (class Timestamp { constructor() { this.seconds = 5; } toDate() { return new Date(5000); } })();
      ctx.__stamp = stamp;
      if (vm.runInContext('typeof teacherTame === "function" && teacherTame({ a: __stamp }).a === __stamp', ctx) !== true) flag('teacherTame() must pass a Firestore Timestamp through as it is');
      const mic = readFileSync(join(ROOT, 'teacher-mic.js'), 'utf8');
      if (!/takes = snap\.docs\.map\(d => Object\.assign\(\{\}, teacherTame\(d\.data\(\)\), \{ id: d\.id \}\)\);/.test(mic)) flag('teacher-mic.js: a take must be read through teacherTame(), or one crafted take leaves Recordings on "Loading"');
    }
    if (bad === 0) ok('teacherFetchStudents run for real: ' + DOCS.length + ' documents x ' + SIGN_INS.length + ' sign-ins \u2014 the signed-in teacher\'s own stub is skipped in both shapes (before and after swap45Commit), the same uid holding a name, responses or a period is listed, other accounts\' stubs are listed, and nothing is skipped when signed out; a crafted record that throws when printed is listed and harmless');
  })();
}

/* 1ch. SONG POPULARITY (Jonathan, 2026-11-01: a counter on the teacher dashboard
   for the extra play-along songs; "students + total opens"). A click on a
   "More Play Along songs" row adds 1 to songOpens[id] in the student's own
   progress doc (songsLibraryOpen, app.js); the console's Songs view counts
   students and opens (teacherFetchStudents + renderTeacherSongs, teacher.js).
   Run for real, not found in the source:
   - the library rows are RENDERED (songsLibraryHtml in the 0b context) and
     every song's one button (two per row until Look 1, Part 3) is clicked through its own onclick: each one
     writes { songOpens: { <id>: increment(1) } } with { merge: true } to the
     signed-in student's progress doc and still opens the card;
   - the teacher account, the dev bypass and a signed-out visitor write nothing
     (and still open the card); a Core song row's Play Along counts too (Jonathan, 2026-12-19: "Console song should
     start counting"; it wrote nothing before);
   - teacherFetchStudents keeps only whole counts 1..1000 per song from a
     student-written map (strings, negatives, NaN, huge numbers, a non-object).
   - the song list (2026-12-02; every song on the site since 2026-12-13): one row per song and one Play Along per
     song with a card, every library card opened by exactly one button (a row's Play Along, a link in the Versions
     column: ca-58 on the Watchtower row), the defaults (Song A-Z, All songs, All languages, an empty Find), each of
     the four sorts drawn in its order, the language and Show buttons' counts, the Find box on six queries, and a
     two-letter songLang on every card with `library`; a Core row's Play Along (a card that is not a library card)
     counts once (since 2026-12-19).
   Pinned: every library card (1 button each), 3 non-counted sign-ins, 8 doctored values. */
const FAV_CASES = 30;   // 2026-12-13: the Songs page's favorites and progress (FAVORITES AND PROGRESS below); 28 after review R1, 30 after R2
async function checkSongPopularity(ctx) {
  head('1ch. Song popularity: a Songs-page click counts once, for students only; the console reads it safely');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1ch cannot run \u2014 the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  let rows;
  try {
    rows = run(`(() => {
      const keep = { u: currentUser, d: db, h: songsHubOpenCard, f: window.firebase, gp: isGatePreviewer };
      const lentEmail = typeof TEACHER_EMAIL === 'undefined';   // firebase-config.js is not in the 0b context
      if (lentEmail) globalThis.TEACHER_EMAIL = 'jhoffman@seq.org';
      const log = [], opened = [];
      const inc = n => ({ __inc: n });
      window.firebase = { firestore: Object.assign(() => fakeDb, { FieldValue: { increment: inc } }) };
      var fakeDb = { collection: c => ({ doc: id => ({ set: (data, opt) => { log.push({ c, id, data: JSON.parse(JSON.stringify(data)), merge: !!(opt && opt.merge) }); return Promise.resolve(); } }) }) };
      db = fakeDb;
      songsHubOpenCard = id => { opened.push(id); };
      const out = { rows: [], who: {} };
      try {
        isGatePreviewer = () => false;
        currentUser = { uid: 'stu-1', email: 'stu@x.test', displayName: 'Stu' };
        /* No HTML parser here: take each row's onclick attributes out of the
           markup and un-escape them the way the browser does before running. */
        const unAttr = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        /* THE SONG LIST since 2026-12-13 (one A-Z list of every song): the module data's songs are on it too
           (songsTakeModuleSongs, as the page does). Every handler that opens a library card: a row's Play Along
           button, a second card of the same song or a card on the same track (ca-58 on the Watchtower row) as a
           link in the Versions column. Each one is clicked through its own onclick; together they must open every
           library card exactly once. */
        out.defaults = { sort: songsLibSort, lang: songsLibLang, show: songsLibShow, find: songsFind, genre: songsLibGenre };
        out.genreOrder = SONG_GENRE_ORDER.slice();
        songsTakeModuleSongs();
        const lib = (window.CLASS_ACTIVITIES || []).filter(caIsLibrarySong);
        const markup = songsLibraryHtml();
        const ROW_RE = /<tr class="sh-lib-song[ "]/g;
        out.cards = (markup.match(ROW_RE) || []).length;
        out.mains = (markup.match(/class="sh-lib-play/g) || []).length;
        out.songs = songsAllSongs().length;
        out.withMain = songsAllSongs().filter(x => x.main).length;
        // Library cards' buttons only: a Core row's power-chord card counts too since 2026-12-19, checked below.
        const libIds = new Set(lib.map(a => a.id));
        [...markup.matchAll(/onclick="([^"]*songsLibraryOpen[^"]*)"/g)].filter(m => libIds.has((/\\("([^"]+)"\\)/.exec(unAttr(m[1])) || [])[1])).forEach(m => {
          const h = unAttr(m[1]);
          log.length = 0; opened.length = 0; new Function(h)();
          out.rows.push({ n: 1, res: [{ log: log.slice(), opened: opened.slice() }] });
        });
        /* The sort and language buttons, run for real: each order is checked on the songs it drew. */
        const order = () => songsAllSongs();
        out.sorts = {};
        for (const k of SONGS_LIB_SORTS) {
          songsLibSort = k;
          const html = songsLibraryHtml(), all = order();
          const drawn = [...html.matchAll(/<span class="sh-lib-title">([^<]*)/g)].map(m => m[1].trim());
          out.sorts[k] = drawn.map(n => all.find(x => escHtml(x.title) === n)).map(x => x && { t: x.title, a: x.artist, d: x.added, c: x.chords.length, g: x.genre, l: x.level });
          out.sorts[k + ':pressed'] = (html.match(/aria-pressed="true" title="[^"]*" onclick="songsLibSetSort\\(&quot;([a-z]+)&quot;\\)/) || [])[1] || '';
        }
        songsLibSort = 'title';
        out.langs = {};
        for (const k of ['all', 'es', 'en']) { songsLibLang = k; out.langs[k] = (songsLibraryHtml().match(ROW_RE) || []).length; }
        songsLibLang = 'all';
        /* Show (All songs, Core songs, Play Along) and the Find box, run for real. */
        out.shows = {};
        for (const k of SONGS_LIB_SHOWS) { songsLibShow = k; out.shows[k] = (songsLibraryHtml().match(ROW_RE) || []).length; }
        songsLibShow = 'all';
        out.coreN = songsAllSongs().filter(x => x.core).length;
        out.finds = {};
        for (const q of ['sweet', 'SWEET child', 'mañanitas', 'mananitas', 'guns roses', 'zzqq']) { songsFind = q; const h = songsLibraryHtml(); out.finds[q] = [...h.matchAll(/<span class="sh-lib-title">([^<]*)/g)].map(m => m[1]); out.finds[q + ':none'] = h.includes('class="sh-lib-none"'); }
        songsFind = '';
        out.langOf = Object.fromEntries(order().map(x => [x.title, x.lang]));
        out.noLang = (window.CLASS_ACTIVITIES || []).filter(a => (a.library === true || a.library === false) && !(typeof a.songLang === 'string' && /^[a-z]{2}$/.test(a.songLang))).map(a => a.id);
        for (const [k, user, prev] of [['teacher', { uid: 't', email: TEACHER_EMAIL }, null], ['bypass', { uid: 'd', email: 'dev@x' }, true], ['signed out', null, false]]) {
          currentUser = user; isGatePreviewer = prev === null ? keep.gp : () => prev;
          log.length = 0; opened.length = 0;
          if (lib[0]) songsLibraryOpen(lib[0].id);
          out.who[k] = { writes: log.length, opened: opened.slice() };
        }
        out.lib = lib.map(a => a.id);
        /* BOTH PLACES (2026-12-08): the cards with alsoOnSongs are on the list AND still class activities (never a
           library card, so the board, dates and Mark complete stay theirs); opened from the list before release they
           play as a Play Along; Hidden takes one off the list; the field on a Core song's card lists nothing. */
        const also = (window.CLASS_ACTIVITIES || []).filter(a => a.alsoOnSongs === true);
        out.also = also.map(a => ({ id: a.id, listed: out.lib.includes(a.id), lib: caIsLibraryCard(a), playOnly: caIsVisible(a) || caIsPlayAlongOnly(a), mark: caMarkRowHtml(a, false, 'Mark') !== '' }));
        const keepHidden = Object.assign({}, hiddenActivityIds);
        try {
          if (also[0]) { hiddenActivityIds[also[0].id] = true; out.alsoHidden = caIsLibrarySong(also[0]); }
          const core = (window.CLASS_ACTIVITIES || []).find(a => a.journey && a.card && a.card.wholeSong);
          out.alsoCore = core ? caIsLibrarySong(Object.assign({}, core, { alsoOnSongs: true })) : null;
        } finally { for (const k of Object.keys(hiddenActivityIds)) delete hiddenActivityIds[k]; Object.assign(hiddenActivityIds, keepHidden); }
      } finally { currentUser = keep.u; db = keep.d; songsHubOpenCard = keep.h; if (keep.f === undefined) delete window.firebase; else window.firebase = keep.f; isGatePreviewer = keep.gp; if (lentEmail) delete globalThis.TEACHER_EMAIL; }
      return JSON.stringify(out);
    })()`);
    rows = JSON.parse(rows);
  } catch (e) { flag('1ch could not run songsLibraryHtml/songsLibraryOpen: ' + e.message); return; }
  if (!rows.lib.length) flag('no library song to test (every card with library: true hidden or retired?)');
  const ALSO_ON_SONGS = ['ca-41', 'ca-76', 'ca-77', 'ca-78', 'ca-79', 'ca-88', 'ca-89', 'ca-90'];   // 2026-12-12: + ca-90 (Just Like Heaven, built like ca-89). 2026-12-10: + ca-89 (Ain't No Sunshine, built like ca-88). 2026-12-08, Jonathan: "Both places" (the play-alongs that were class activities only)
  if (JSON.stringify(rows.also.map(x => x.id)) !== JSON.stringify(ALSO_ON_SONGS)) flag(`the cards with alsoOnSongs are ${JSON.stringify(rows.also.map(x => x.id))}, pinned ${JSON.stringify(ALSO_ON_SONGS)} (BOTH PLACES: change the pin on purpose)`);
  for (const x of rows.also) {
    if (!x.listed) flag(`${x.id} has alsoOnSongs but is not on More Play Along songs`);
    if (x.lib) flag(`${x.id} has alsoOnSongs but reads as a library card: it would leave the Class activities board`);
    if (!x.playOnly) flag(`${x.id} has alsoOnSongs but cannot open from the Songs page before it is released (caIsPlayAlongOnly)`);
    if (!x.mark) flag(`${x.id} has alsoOnSongs but draws no Mark complete: it is still a class activity`);
  }
  if (rows.alsoHidden !== false) flag(`a Hidden card with alsoOnSongs is still on More Play Along songs (got ${rows.alsoHidden})`);
  if (rows.alsoCore !== false) flag(`alsoOnSongs on a Core song's whole-song card puts it on More Play Along songs (got ${rows.alsoCore})`);
  if (rows.rows.length !== rows.lib.length) flag(`the Songs page has ${rows.rows.length} buttons that open a library card for ${rows.lib.length} library cards (want one each)`);
  if (rows.cards !== rows.songs || rows.mains !== rows.withMain) flag(`songsLibraryHtml drew ${rows.cards} song rows with ${rows.mains} Play Along buttons for ${rows.songs} songs, ${rows.withMain} with a card (want one row per song and one button per song with a card)`);
  if (rows.defaults.sort !== 'title' || rows.defaults.lang !== 'all' || rows.defaults.show !== 'all' || rows.defaults.find !== '' || rows.defaults.genre !== 'all') flag(`the song list opens on sort "${rows.defaults.sort}", language "${rows.defaults.lang}", show "${rows.defaults.show}", find "${rows.defaults.find}", genre "${rows.defaults.genre}" (want "title", "all", "all", "" and "all")`);
  if (rows.shows.all !== rows.songs || rows.shows.core !== 6 || rows.coreN !== 6 || 'play' in rows.shows || rows.withMain !== rows.songs) flag(`Show drew ${JSON.stringify(rows.shows)} rows (want all ${rows.songs}, core 6 of ${rows.coreN}, no Play Along button; rows with a card ${rows.withMain} of ${rows.songs})`);
  const FIND_WANT = { 'sweet': ["Sweet Child O' Mine"], 'SWEET child': ["Sweet Child O' Mine"], 'mañanitas': ['Las Mañanitas'], 'mananitas': ['Las Mañanitas'], 'guns roses': ["Sweet Child O' Mine"], 'zzqq': [] };
  for (const [q, want] of Object.entries(FIND_WANT)) {
    const got = (rows.finds[q] || []).map(x => x.replace(/&#39;/g, "'"));
    if (JSON.stringify(got) !== JSON.stringify(want) || rows.finds[q + ':none'] !== !want.length) flag(`Find "${q}" drew ${JSON.stringify(got)} (want ${JSON.stringify(want)}, the no-match line ${want.length ? 'off' : 'on'})`);
  }
  if (rows.noLang.length) flag(`cards with \`library\` and no two-letter songLang: ${rows.noLang.join(', ')} (class-activities.js, LIBRARY)`);
  const cmpB = (x, y) => x.localeCompare(y, undefined, { sensitivity: 'base' });
  const inOrder = (k, ok2) => { const l = rows.sorts[k]; if (l.some(x => !x) || l.length !== rows.songs) { flag(`sort ${k}: drew ${l.length} rows, some not matched to a song`); return; } for (let i = 1; i < l.length; i++) if (!ok2(l[i - 1], l[i])) { flag(`sort ${k}: "${l[i - 1].t}" before "${l[i].t}" is out of order`); return; } };
  inOrder('title', (a, b) => cmpB(a.t, b.t) <= 0);
  inOrder('artist', (a, b) => (!a.a - !b.a) < 0 || ((!a.a === !b.a) && (cmpB(a.a, b.a) < 0 || (cmpB(a.a, b.a) === 0 && cmpB(a.t, b.t) <= 0))));
  const gi = g => rows.genreOrder.indexOf(g);
  inOrder('genre', (a, b) => gi(a.g) < gi(b.g) || (a.g === b.g && cmpB(a.t, b.t) <= 0));
  const li = l => { const i = ['easy', 'medium', 'hard'].indexOf(l); return i < 0 ? 3 : i; };
  inOrder('level', (a, b) => li(a.l) < li(b.l) || (a.l === b.l && cmpB(a.t, b.t) <= 0));
  inOrder('added', (a, b) => a.d > b.d || (a.d === b.d && cmpB(a.t, b.t) <= 0));
  inOrder('chords', (a, b) => (!a.c - !b.c) < 0 || ((!a.c === !b.c) && (a.c < b.c || (a.c === b.c && cmpB(a.t, b.t) <= 0))));
  for (const k of ['title', 'artist', 'genre', 'level', 'added', 'chords']) if (rows.sorts[k + ':pressed'] !== k) flag(`sort ${k}: the pressed button is "${rows.sorts[k + ':pressed']}"`);
  const nLang = l => Object.values(rows.langOf).filter(x => x === l).length;
  if (rows.langs.all !== rows.songs || rows.langs.es !== nLang('es') || rows.langs.en !== nLang('en')) flag(`language buttons drew ${JSON.stringify(rows.langs)} rows for ${JSON.stringify(rows.langOf)}`);
  rows.rows.forEach((r, i) => {
    if (r.n !== 1) flag(`library button ${i + 1} has ${r.n} handlers`);
    r.res.forEach((x, j) => {
      const w = x.log[0];
      const okWrite = x.log.length === 1 && w.c === 'progress' && w.id === 'stu-1' && w.merge && w.data && w.data.songOpens && Object.keys(w.data.songOpens).length === 1 && w.data.songOpens[x.opened[0]] && w.data.songOpens[x.opened[0]].__inc === 1 && Object.keys(w.data).sort().join() === 'email,name,songOpens' && w.data.email === 'stu@x.test';
      if (!okWrite) flag(`library row ${i + 1}, button ${j + 1}: wrote ${JSON.stringify(x.log)} (want exactly one { name, email, songOpens: { <id>: increment(1) } } merge-write to progress/stu-1)`);
      if (x.opened.length !== 1) flag(`library row ${i + 1}, button ${j + 1}: opened ${JSON.stringify(x.opened)} (want the card once)`);
    });
  });
  const opensIds = rows.rows.map(r => r.res[0] && r.res[0].opened[0]).sort();
  if (JSON.stringify(opensIds) !== JSON.stringify([...rows.lib].sort())) flag(`the rows open ${JSON.stringify(opensIds)}, the library holds ${JSON.stringify(rows.lib)}`);
  for (const [k, v] of Object.entries(rows.who)) {
    if (v.writes !== 0) flag(`${k}: a Songs-page click wrote ${v.writes} time(s) \u2014 only students count`);
    if (v.opened.length !== 1) flag(`${k}: the card did not open (${JSON.stringify(v.opened)})`);
  }
  /* A Core song's Play Along (a Core row whose card is not a library card) counts like any other row since 2026-12-19
     (Jonathan): draw the list and click every Core row's Play Along button; each one writes one count and opens its card. */
  const core = JSON.parse(run(`(() => {
    const keepDb = db, keepH = songsHubOpenCard, keepU = currentUser, keepGp = isGatePreviewer, keepFb = window.firebase; let writes = 0, coreWrites = 0, coreClicks = []; const clicks = [], sets = [], who = {};
    db = { collection: c => ({ doc: d => ({ set: (data, opt) => { writes++; sets.push({ c, d, data: JSON.parse(JSON.stringify(data)), merge: !!(opt && opt.merge) }); return Promise.resolve(); } }) }) };
    window.firebase = { firestore: Object.assign(() => db, { FieldValue: { increment: n => ({ __inc: n }) } }) };
    songsHubOpenCard = id => { clicks.push(id); }; currentUser = { uid: 'stu-1', email: 'stu@x.test' }; isGatePreviewer = () => false;
    const unAttr = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    try {
      songsTakeModuleSongs();
      const html = songsLibraryHtml();
      [...html.matchAll(/<tr class="sh-lib-song sh-core-song">(.*?)<\\/tr>/g)].forEach(r => {
        const m = /class="sh-lib-play[^"]*"[^>]*onclick="(songs(?:HubOpenCard|LibraryOpen)[^"]*)"/.exec(r[1]);
        if (m) new Function(unAttr(m[1]))();
      });
      coreClicks = clicks.slice(); coreWrites = writes;
      /* The teacher, the dev bypass and a signed-out visitor: a Core row's click opens the card and counts nothing. */
      const first = [...html.matchAll(/<tr class="sh-lib-song sh-core-song">(.*?)<\\/tr>/g)].map(r => /class="sh-lib-play[^"]*"[^>]*onclick="(songs(?:HubOpenCard|LibraryOpen)[^"]*)"/.exec(r[1])).find(Boolean);
      const lentEmail = typeof TEACHER_EMAIL === 'undefined';
      if (lentEmail) globalThis.TEACHER_EMAIL = 'jhoffman@seq.org';
      try {
        for (const [k, user, prev] of [['teacher', { uid: 't', email: TEACHER_EMAIL }, null], ['bypass', { uid: 'd', email: 'dev@x' }, true], ['signed out', null, false]]) {
          currentUser = user; isGatePreviewer = prev === null ? keepGp : () => prev;
          const w0 = writes, c0 = clicks.length;
          if (first) new Function(unAttr(first[1]))();
          who[k] = { writes: writes - w0, opened: clicks.length - c0 };
        }
      } finally { if (lentEmail) delete globalThis.TEACHER_EMAIL; }
    } finally { db = keepDb; songsHubOpenCard = keepH; currentUser = keepU; isGatePreviewer = keepGp; if (keepFb === undefined) delete window.firebase; else window.firebase = keepFb; }
    return JSON.stringify({ writes: coreWrites, clicks: coreClicks, sets: sets.slice(0, coreWrites), who });
  })()`));
  if (core.clicks.length !== 6) flag(`${core.clicks.length} Core rows' Play Along buttons clicked (${JSON.stringify(core.clicks)}); pinned 6 (the five power-chord cards and Let It Be's library card ca-62)`);
  if (core.writes !== core.clicks.length) flag(`clicking ${core.clicks.length} Core song Play Along button(s) wrote ${core.writes} count(s) \u2014 each one should count once`);
  core.sets.forEach((w, i) => {
    const keys = Object.keys((w.data && w.data.songOpens) || {});
    if (w.c !== 'progress' || w.d !== 'stu-1' || !w.merge || keys.length !== 1 || keys[0] !== core.clicks[i] || !w.data.songOpens[keys[0]] || w.data.songOpens[keys[0]].__inc !== 1)
      flag(`Core row ${core.clicks[i]}'s click wrote ${JSON.stringify(w)} \u2014 want progress/stu-1, merge, songOpens { ${core.clicks[i]}: increment(1) }`);
  });
  for (const k of ['teacher', 'bypass', 'signed out']) {
    const r = core.who[k];
    if (!r || r.writes !== 0 || r.opened !== 1) flag(`a Core row's click as ${k}: ${JSON.stringify(r)} \u2014 want no write and the card opened`);
  }
  // teacherFetchStudents keeps only sane counts.
  let tsrc = '';
  try { tsrc = siteSource('teacher.js', ROOT); } catch { flag('teacher.js unreadable'); return; }
  const at = tsrc.indexOf('async function teacherFetchStudents(');
  const body = at < 0 ? null : jsFunctionBody(tsrc, 'teacherFetchStudents');
  if (body === null) { flag('teacherFetchStudents() not found'); return; }
  const fnSrc = tameSrc(tsrc) + tsrc.slice(at, tsrc.indexOf('{', at)) + body;
  /* songFavs (2026-12-13, the Songs page's stars): only keys of the song-key shape with the value true, at most 200. */
  const FAV_MANY = Object.fromEntries(Array.from({ length: 250 }, (_, i) => ['song ' + i, true]));
  const DOCS = [
    ['a', { name: 'A', songOpens: { 'ca-36': 3, 'ca-42': '5', 'ca-35': -2, 'ca-37': 'x', 'ca-39': 2.9, 'ca-34': 1e9, 'ca-99': NaN, 'ca-98': 0 },
      songFavs: { 'sweet child o mine': true, 'la bamba': 'yes', 'luna': 1, 'Bad Key': true, 'x.y': true, '': true, 'two  spaces': true, ' lead': true, '12 bar blues in e': true, ['a'.repeat(81)]: true, 'ella': false, 'zz <b>': true } }],
    ['b', { name: 'B', songOpens: 'lots', songFavs: 'lots' }],
    ['c', { name: 'C', songFavs: ['la bamba'] }],
    ['d', { name: 'D', songFavs: FAV_MANY }],
  ];
  const vctx = vm.createContext({ ensureDb: async () => {}, swap45Marked: () => true, swap45Remap: d => d, String, Object, Array, Promise, Number, Math, currentUser: null,
    db: { collection: () => ({ get: async () => ({ forEach: fn => DOCS.forEach(([id, data]) => fn({ id, data: () => data })) }) }) } });
  const got = await vm.runInContext(fnSrc + '\nteacherFetchStudents()', vctx);
  const so = Object.fromEntries(got.map(x => [x.uid, x.songOpens]));
  const want = { a: { 'ca-36': 3, 'ca-42': 5, 'ca-39': 2, 'ca-34': 1000 }, b: {}, c: {}, d: {} };
  if (JSON.stringify(so) !== JSON.stringify(want)) flag(`teacherFetchStudents songOpens = ${JSON.stringify(so)}, want ${JSON.stringify(want)} (whole counts 1..1000 only)`);
  const sf = Object.fromEntries(got.map(x => [x.uid, x.songFavs]));
  const favA = JSON.stringify(sf.a), favD = sf.d ? Object.keys(sf.d) : [];
  const favOk = favA === JSON.stringify({ 'sweet child o mine': true, '12 bar blues in e': true }) && JSON.stringify(sf.b) === '{}' && JSON.stringify(sf.c) === '{}'
    && favD.length === 200 && favD.every((k, i) => k === 'song ' + i);
  if (!favOk) flag(`teacherFetchStudents songFavs = a ${favA}, b ${JSON.stringify(sf.b)}, c ${JSON.stringify(sf.c)}, d ${favD.length} keys (want a's 2 song keys of 12 doctored entries, nothing from a string or an array, the first 200 of 250)`);

  let songsSortN = 0, sfSortN = 0;
  /* The console's Songs view itself (renderTeacherSongs) with fake rows: students
     who opened, total opens, an archived student left out, 1 vs many wording. */
  {
    const pick = name => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(tsrc); return m ? tsrc.slice(m.index, tsrc.indexOf('{', m.index)) + jsFunctionBody(tsrc, name) : ''; };
    const SONGS_FNS = ['renderTeacherSongs', 'teacherSongsToolsHtml', 'teacherSongsGenreName', 'teacherSongsRows', 'teacherSongsListHtml', 'teacherSongsIsMe', 'teacherSongsRowHtml', 'teacherSongsListPaint', 'teacherSongsSetGenre', 'teacherSongsDay', 'teacherSongsFold', 'teacherSongsSetSort', 'teacherSongsFindInput', 'teacherSongsChordHtml', 'teacherSongsVideoOnlyRows', 'teacherSongsVideoOnlyBtnHtml', 'teacherSongsVideoOnlyBodyHtml', 'teacherSongsVideoOnlyPageHtml', 'teacherActivityTitle', 'teacherActivityRenamed', 'teacherActivityRetired', 'teacherActivityDeleted', 'teacherActivityArchived'];
    const fns = SONGS_FNS.map(pick).join('\n');
    const sortsLine = (/^const TEACHER_SONGS_SORTS = .*;$/m.exec(tsrc) || [''])[0];
    const keyLine = (/^const TEACHER_SONGS_SORT_KEY = .*;$/m.exec(tsrc) || [''])[0];
    const startLine = (/^let teacherSongsSort = .*;$/m.exec(tsrc) || [''])[0];
    for (const [n, l] of [['TEACHER_SONGS_SORTS', sortsLine], ['TEACHER_SONGS_SORT_KEY', keyLine], ['let teacherSongsSort', startLine]]) if (!l) flag(`${n} line not found in teacher-songs.js`);
    for (const n of SONGS_FNS) if (!pick(n)) flag(`${n}() not found`);
    const SONGS_STATE = `${sortsLine}\n${keyLine}\nlet teacherSongsFind = '', teacherSongsDrawn = null, teacherSongsGenre = 'all', teacherSongsModulesAsked = true, teacherSongsVideoOnly = false;\nconst SONG_ADDED_DEFAULT = '2026-11-20';\nconst songAddedOf = x => (x && typeof x.added === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(x.added)) ? x.added : '';\nconst isBuiltSongId = id => /^sb-/.test(id);\nconst teacherRosterMissing = () => false;`;
    const html = run(`(() => { ${fns}
      ${SONGS_STATE}
      const localStorage = { getItem: () => null, setItem: () => {} };
      ${startLine}
      const box = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
      const document = { getElementById: () => box };
      let teacherView = 'songs', activityEditId = null;
      // La Bamba's card renamed by the teacher (review R1-4): the console's row title changes, the star key does not.
      const bambaRaw = (window.CLASS_ACTIVITIES || []).find(a => a.id === 'ca-59');
      const cfg = { archived: { 'u-arch': true }, activityTitles: { 'ca-59': { en: bambaRaw.title.replace(/^"([^"]+)"/, '"$1 (riff)"'), base: bambaRaw.title } },
        hiddenActivities: { 'ca-60': true, 'ca-9943': true, 'ca-9945': true } };
      const loadTeacherClassConfig = () => ({ then: f => f(cfg) });
      // A read that reached Firestore (teacher-config.js): on a failed one the view refuses to draw (TEACHER-A-4, 2026-11-25).
      const teacherClassConfigReadOk = true;
      // The sidebar's units tree repaints from renderTeacherSongs; the tree is not what this check is about.
      const teacherPaintSideTree = () => {};
      const allStudentsRaw = [
        { uid: 'u-a', songOpens: { 'ca-36': 5, 'ca-42': 1 }, classActivities: {}, songFavs: { 'sweet child o mine': true, 'smoke on the water': true, 'all along the watchtower': true, 'la bamba': true, 'arsenal efectivo': true, 'luna': true, 'sb luna0001': true, 'creep tlc': true, 'ain t no sunshine': true, 'sb zork0001': true, 'house of the rising sun': true, 'zork': true, 'sb zza00001': true, 'quux': true, 'quux beta': true } },
        { uid: 'u-b', songOpens: { 'ca-36': 3 }, classActivities: {}, songFavs: { 'sweet child o mine': true, 'all along the watchtower': true, 'la bamba riff': true, 'arsenal efectivo': true, 'sb luna0001': true, 'creep': true, 'creep tlc': true, 'ain t no sunshine': true, 'sb zork0001': true, 'zork': true, 'quux beta': true } },
        { uid: 'u-arch', songOpens: { 'ca-36': 100, 'ca-42': 9 }, classActivities: {}, songFavs: { 'sweet child o mine': true, 'smoke on the water': true, 'all along the watchtower': true, 'luna': true } },
        { uid: 'u-none', songOpens: {}, classActivities: {}, songFavs: { 'la bamba riff': true, 'zork song': true } } ];
      /* Review R2-1: a built song (made up, taken off again) titled like Arsenal Efectivo (ca-37). The Songs page shows
         it as part of that one song, under its key; the console's own row for it counts that key's stars. */
      const acts = window.CLASS_ACTIVITIES, arsenalRaw = acts.find(a => a.id === 'ca-37');
      acts.push({ id: 'sb-dupe0001', view: 'card', library: true, optional: true, title: arsenalRaw.title, title_es: arsenalRaw.title_es || arsenalRaw.title, card: { track: 'sb-dupe0001', sections: [] }, steps: [] });
      /* Review R1-5: rows merge by title AND artist, as on the Songs page (made up, taken off again). A built "Luna" by
         another band is a row of its own that counts its id's stars, never the Core Luna row (ca-32, Luna's stars);
         two coded "Creep"s by two artists, with SONG_FAV_KEEPS's line 'creep': 'radiohead' planted, count "creep" and
         "creep tlc", the keys the Songs page stars them under. A built song of the title and artist of Ain't No Sunshine
         (ca-89, a class card also on Songs, met after the Songs-list cards here) is a link on ca-89's row there: its row
         here counts the song's key, never its own id's.
         Review R3-2 / R3-5: a Hidden card is not on the Songs page, so it never shapes a song here. A coded "Zork Song"
         Hidden (ca-9943) and a built one of the same title and artist (sb-zork0001): the page opens the built one, so
         both rows count "sb zork0001", never "zork song". ca-60 ("House of the Rising Sun" - Traditional) Hidden and a
         built one with no artist (sb-house001): on the page the module song (The Animals) joins the built one, so its
         row counts "house of the rising sun", never its id; Traditional (Hidden) never keeps them apart.
         Review R4-2: the walk is the site's order, class cards on Songs among the Songs-list cards. A class card on
         Songs "Zork" - Beta (ca-9944), then a built "Zork" - Alpha and a built "Zork" with no artist: on the page the
         no-artist one is a link on Beta's row, the first it meets, so its row here (Beta's gives it the row) counts
         "zork", never "sb zza00001" (as it would with the class cards walked last).
         Review R4-5: coded "Quux" - Alpha (the keeper, SONG_FAV_KEEPS 'quux': 'alpha') Hidden, "Quux" and "Quux" - Beta:
         on the page the no-artist card opens the row Beta's card is a link on, keyed "quux beta" (the row's artist), so
         both rows here count "quux beta", never the keeper's "quux". */
      const mkSong = (id, title) => ({ id, view: 'card', library: true, optional: true, title, title_es: title, card: { track: id, sections: [] }, steps: [] });
      const sunRaw = acts.find(a => a.id === 'ca-89');
      acts.push(mkSong('sb-luna0001', '"Luna" - Zo\u00e9 \u2014 Play Along'), mkSong('ca-9941', '"Creep" - Radiohead \u2014 Play Along'), mkSong('ca-9942', '"Creep" - TLC \u2014 Play Along'), mkSong('sb-dupe0002', sunRaw.title),
        mkSong('ca-9943', '"Zork Song" - Gigi \u2014 Play Along'), mkSong('sb-zork0001', '"Zork Song" - Gigi \u2014 Play Along'), mkSong('sb-house001', '"House of the Rising Sun" \u2014 Play Along'),
        Object.assign(mkSong('ca-9944', '"Zork" - Beta \u2014 Play Along'), { library: false, alsoOnSongs: true }), mkSong('sb-zza00001', '"Zork" - Alpha \u2014 Play Along'), mkSong('sb-zzb00001', '"Zork" \u2014 Play Along'),
        mkSong('ca-9945', '"Quux" - Alpha \u2014 Play Along'), mkSong('ca-9946', '"Quux" \u2014 Play Along'), mkSong('ca-9947', '"Quux" - Beta \u2014 Play Along'));
      SONG_FAV_KEEPS.creep = 'radiohead'; SONG_FAV_KEEPS.quux = 'alpha';
      try {
        renderTeacherSongs();
        /* VIDEO-ONLY SONGS (2026-12-14): the rows with no card leave the table for their own page. The button's count,
           the page's rows (the songs, by key), and the page drawn in place of the list (its way back, no list). */
        const listHtml = box.innerHTML;
        teacherSongsVideoOnly = true; renderTeacherSongs();
        globalThis.__vo = { btn: (/data-tsongs-videoonly="open"[^>]*>([^<]*)</.exec(listHtml) || [])[1] || null, rows: teacherSongsVideoOnlyRows().map(r => songsSongKey(r.title)).sort(),
          page: { back: box.innerHTML.includes('data-tsongs-videoonly="close"'), list: box.innerHTML.includes('data-tsongs-list'), slot: box.innerHTML.includes('data-tsongs-vo-slot') } };
        teacherSongsVideoOnly = false; renderTeacherSongs();
        const pageRow = songsAllSongs().find(r => r.main && (r.main.id === 'sb-dupe0001' || r.extras.some(x => x.a.id === 'sb-dupe0001')));
        globalThis.__dupePageKey = pageRow ? pageRow.favKey : null;
        const pageRows = songsAllSongs();
        globalThis.__r15 = { rows: teacherSongsRows(cfg, acts.filter(a => caIsLibraryCard(a, cfg.songLibrary || {}))).filter(r => r.title === 'Luna' || r.title === 'Creep').map(r => (r.a ? r.a.id : 'song:' + r.key) + (r.core ? ' Core' : '')).sort(),
          page: Object.fromEntries(['ca-32', 'sb-luna0001', 'ca-9941', 'ca-9942', 'sb-dupe0002', 'ca-9944', 'sb-zza00001', 'sb-zzb00001'].map(id => [id, (pageRows.find(r => r.main && (r.main.id === id || r.extras.some(x => x.a.id === id))) || {}).favKey || null])) };
        const keepHid = hiddenActivityIds;
        try {
          hiddenActivityIds = cfg.hiddenActivities;
          const hidRows = songsAllSongs();
          globalThis.__r15.hid = Object.fromEntries(['sb-zork0001', 'sb-house001', 'ca-9946', 'ca-9947'].map(id => [id, (hidRows.find(r => r.main && (r.main.id === id || r.extras.some(x => x.a.id === id))) || {}).favKey || null]));
        } finally { hiddenActivityIds = keepHid; }
        /* Review R4-3: a Hidden card whose song is a module song (ca-41, a class card on Songs; ca-62, Let It Be's
           Songs-list card) keeps its own row, the module song joined: its opens, Done and Preview, its Core tag; the
           song never drawn twice (a card row and a videos-only row). */
        const keepCfgHid = cfg.hiddenActivities;
        try {
          cfg.hiddenActivities = Object.assign({}, keepCfgHid, { 'ca-41': true, 'ca-62': true });
          renderTeacherSongs();
          const h = box.innerHTML, rowOf = rid => { const i = h.indexOf('data-tsongs-row="' + rid + '"'); return i < 0 ? null : h.slice(i, h.indexOf('</tr>', i)); };
          const r41 = rowOf('ca-41'), r62 = rowOf('ca-62');
          globalThis.__r43 = { ca41: !!r41 && r41.includes('class="t-songs-pop"') && r41.includes('data-open-activity data-id="ca-41"') && r41.includes('Class activity too'),
            song41: !!rowOf('song:smells like teen spirit'), ca62: !!r62 && r62.includes('<span class="t-songs-tag">Core</span>') && r62.includes('data-open-activity data-id="ca-62"'),
            letItBe: h.split('<span class="t-songs-name">Let It Be</span>').length - 1 };
        } finally { cfg.hiddenActivities = keepCfgHid; renderTeacherSongs(); }
      } finally {
        for (const id of ['sb-dupe0001', 'sb-luna0001', 'ca-9941', 'ca-9942', 'sb-dupe0002', 'ca-9943', 'sb-zork0001', 'sb-house001', 'ca-9944', 'sb-zza00001', 'sb-zzb00001', 'ca-9945', 'ca-9946', 'ca-9947']) { const i = acts.findIndex(a => a.id === id); if (i >= 0) acts.splice(i, 1); }
        delete SONG_FAV_KEEPS.creep; delete SONG_FAV_KEEPS.quux;
      }
      return box.innerHTML;
    })()`);
    const dupePageKey = run('globalThis.__dupePageKey'), r15 = JSON.parse(run('JSON.stringify(globalThis.__r15 || null)')), r43 = JSON.parse(run('JSON.stringify(globalThis.__r43 || null)'));
    if (!r43 || !r43.ca41 || r43.song41 || !r43.ca62 || r43.letItBe !== 1)
      flag(`review R4-3: with ca-41 and ca-62 Hidden, each keeps its own console row with its module song (opens, Preview; Let It Be's Core tag), the song on one row: got ${JSON.stringify(r43)} (want ca-41's row with its counts and Preview, no "song:smells like teen spirit" row, ca-62's row Core with Preview, Let It Be once)`);
    const popOf = id => { const m = new RegExp('data-id="' + id + '"[\\s\\S]*?$').exec(''); const i = html.indexOf('data-tsongs-row="' + id + '"'); const j = html.indexOf('t-songs-pop', i); return i < 0 || j < 0 ? null : html.slice(html.indexOf('>', j) + 1, html.indexOf('</span>', j)); };
    const want = { 'ca-36': '2 opened, 8 times', 'ca-42': '1 opened, 1 time', 'ca-37': '0 opened, 0 times' };
    for (const [id, w] of Object.entries(want)) { const got = popOf(id); if (got !== w) flag(`console Songs view, ${id}: "${got}" (want "${w}")`); }
    /* Favorites (2026-12-13): the students who starred the song, the archived one left out; a Core row (its card's id)
       and a videos-only row ("song:<key>") alike; 0 on a song nobody starred. Review R1-4: the Watchtower Strum
       Pattern card (ca-58, coreTile: no star of its own) counts Watchtower's stars; La Bamba's card renamed by the
       teacher counts the stars of the song's key ('la bamba'), never of its new title ('la bamba riff'), as the
       module song's own row (now apart: its title no longer matches) does. Review R2-1: a built song titled like
       Arsenal Efectivo (sb-dupe0001) counts Arsenal Efectivo's stars, the key the Songs page shows it under. */
    const favOf = rid => { const i = html.indexOf('data-tsongs-row="' + rid + '"'); const j = html.indexOf('class="t-songs-fav', i); const e = html.indexOf('</tr>', i); return i < 0 || j < 0 || j > e ? null : (/^(\d+) favorites?$/.exec(html.slice(html.indexOf('>', j) + 1, html.indexOf('</span>', j))) || [])[1] || null; };
    const FAV_WANT = { 'ca-33': '2', 'ca-29': '2', 'ca-58': '2', 'ca-59': '1', 'ca-36': '0', 'ca-37': '2', 'sb-dupe0001': '2',
      'ca-32': '1', 'sb-luna0001': '2', 'ca-9941': '1', 'ca-9942': '2', 'sb-dupe0002': '2', 'ca-9943': '2', 'sb-zork0001': '2', 'sb-house001': '1', 'ca-60': '1',
      'sb-zza00001': '1', 'sb-zzb00001': '2', 'ca-9946': '2', 'ca-9947': '2' };
    for (const [rid, w] of Object.entries(FAV_WANT)) { const got = favOf(rid); if (got !== w) flag(`console Songs view, Favorites on ${rid}: ${JSON.stringify(got)} (want ${w}: the roster's stars, the archived student left out)`); }
    const R15_ROWS = ['ca-32 Core', 'ca-9941', 'ca-9942', 'sb-luna0001'], R15_PAGE = { 'ca-32': 'luna', 'sb-luna0001': 'sb luna0001', 'ca-9941': 'creep', 'ca-9942': 'creep tlc', 'sb-dupe0002': 'ain t no sunshine',
      'ca-9944': 'zork', 'sb-zza00001': 'sb zza00001', 'sb-zzb00001': 'zork' };
    if (!r15 || JSON.stringify(r15.rows) !== JSON.stringify(R15_ROWS) || JSON.stringify(r15.page) !== JSON.stringify(R15_PAGE))
      flag(`review R1-5: the console's Songs rows must merge by title and artist as the Songs page does: Luna and Creep rows ${JSON.stringify(r15 && r15.rows)} (want ${JSON.stringify(R15_ROWS)}: the Core Luna row is ca-32, the built Luna by Zo\u00e9 its own row), the Songs page's star keys ${JSON.stringify(r15 && r15.page)} (want ${JSON.stringify(R15_PAGE)}, the keys the console counts above)`);
    const R3_PAGE = { 'sb-zork0001': 'sb zork0001', 'sb-house001': 'house of the rising sun', 'ca-9946': 'quux beta', 'ca-9947': 'quux beta' };
    if (!r15 || JSON.stringify(r15.hid) !== JSON.stringify(R3_PAGE))
      flag(`review R3-2 / R3-5 / R4-5: with ca-9943, ca-60 and ca-9945 Hidden, the Songs page's star keys ${JSON.stringify(r15 && r15.hid)} (want ${JSON.stringify(R3_PAGE)}, the keys the console counts above for sb-zork0001, ca-9943, sb-house001, ca-60, ca-9946 and ca-9947)`);
    if (dupePageKey !== 'arsenal efectivo') flag(`review R2-1: the Songs page should show the built song titled like Arsenal Efectivo under the song's key "arsenal efectivo" (the key the console counts for its row), got ${JSON.stringify(dupePageKey)}`);
    if (!/<th>Students<\/th><th><span class="sr-only">Open<\/span><\/th>/.test(html) || !/<td class="t-songs-c-stu">(?:(?!<\/td>).)*class="t-songs-fav[^"]*"[^>]*>2 favorites<\/span><\/td>/.test(html))
      flag('console Songs view: the favorites must be the Students cell\'s last line ("2 favorites"), no column of their own');
    /* ONE LIST (2026-12-13): the module data's songs are rows too (their videos only), and no song name shows quotes
       or a card id. */
    const songRows = (html.match(/data-tsongs-row="song:/g) || []).length;
    const quoted = [...html.matchAll(/<span class="t-songs-name">([^<]*)</g)].map(m => m[1]).filter(n => /^(&quot;|["“])|\bca-\d+\b/.test(n));
    if (quoted.length) flag(`console Songs view: ${quoted.length} names with quotes or an id ${JSON.stringify(quoted.slice(0, 3))}`);
    /* VIDEO-ONLY SONGS (2026-12-14; re-pinned from "30+ module-data rows in the table"): no row without a card in the
       table; those songs are on the Video-only songs page, the button says how many, and the page replaces the list.
       In this run (cards planted, ca-59 renamed, ca-60 Hidden) the page holds the 35 of the students' check plus La
       Bamba's module song (its card renamed to "La Bamba (riff)", so the song is apart from it): 36; Smoke on the Water
       and La Bamba among them, with their stars counted nowhere (FAV_WANT has no row for them now). */
    const VO = JSON.parse(run('JSON.stringify(globalThis.__vo || null)'));
    const VO_N = 36;
    if (songRows !== 0 || !VO || VO.rows.length !== VO_N || VO.btn !== `Video-only songs (hidden from students): ${VO_N}` || !VO.rows.includes('smoke on the water') || !VO.rows.includes('la bamba')
      || !VO.page.back || VO.page.list || !VO.page.slot)
      flag(`console Songs view, video-only songs: ${songRows} rows with no card in the table (want 0); the page ${JSON.stringify(VO)} (want ${VO_N} rows with smoke on the water and la bamba, the button "Video-only songs (hidden from students): ${VO_N}", the page with its way back and no list)`);
    if (VO) for (const k of VO.rows) if (html.includes(`data-tsongs-row="song:${k}"`)) flag(`console Songs view: "${k}" is both on the Video-only songs page and in the table`);

  /* The Songs view's sort and "Find a song" (2026-12-10): made-up songs, every sort's order, the default (no stored
     choice, and a stored value that is not a sort, both open on Song title), a click stores the choice, and the find
     keeps only songs holding every word (accents and capitals ignored) with a count line. */
  {
    const ACTS = [
      { id: 'ca-901', title: '"Zebra Song" - Abba — Play Along', added: '2026-12-01' },
      { id: 'ca-902', title: '"Apple Tree" - Zappa — Play Along' },
      { id: 'sb-quick00001', view: 'quick', title: '"Mañana" - Lolo — Chords and lyrics', added: '2026-12-09' },
      { id: 'ca-903', title: 'Banjo Tune — Play Along', added: '2026-11-25' },
    ];
    const res = JSON.parse(run(`(() => { ${fns}
      ${SONGS_STATE}
      const out = {};
      const caIsLibraryCard = () => true, teacherPaintSideTree = () => {};
      const songsTakeModuleSongs = undefined, caIsAlsoOnSongs = undefined;   // the made-up library cards alone
      const loadTeacherClassConfig = () => ({ then: f => f(cfg) });
      const teacherClassConfigReadOk = true;
      let teacherView = 'songs', activityEditId = null;
      const cfg = { hiddenActivities: { 'ca-903': true } };
      /* A built song's stars are under its id ('sb quick00001'), never its title ('manana'; review R1-3). */
      const allStudentsRaw = [ { uid: 'a', songOpens: { 'ca-902': 2, 'sb-quick00001': 9 }, songFavs: { 'banjo tune': true, 'zebra song': true, 'sb quick00001': true, 'manana': true } }, { uid: 'b', songOpens: { 'ca-902': 1 }, songFavs: { 'banjo tune': true, 'sb quick00001': true } } ];
      /* The teacher's own account (2026-12-20, "can we not count opens by my account"): its 50 opens of Zebra Song never
         count, matched by address in any case; were they counted, "opened" would put ca-901 first. */
      const TEACHER_EMAIL = 'teacher@example.org';
      allStudentsRaw.push({ uid: 't', email: ' Teacher@Example.org ', songOpens: { 'ca-901': 50 }, songFavs: {} });
      const store = {};
      const order = h => [...h.matchAll(/data-tsongs-row="([^"]+)"/g)].map(m => m[1]).join(',');
      /* Genres (2026-12-13): a made-up order and map in place of SONG_GENRE_ORDER / songGenreFor (app/explore.js). */
      const SONG_GENRE_ORDER = ['rock', 'pop', 'other'];
      const songGenreFor = t => ({ 'Zebra Song': 'pop', 'Apple Tree': 'rock', 'Mañana': 'rock' })[t] || 'other';
      const songLevelFor = t => ({ 'Zebra Song': 'easy', 'Banjo Tune': 'hard', 'Apple Tree': 'medium' })[t] || '';
      for (const stored of [null, 'bogus']) {
        const localStorage = { getItem: () => stored, setItem: () => {} };
        ${startLine.replace(/^let /, 'const ')}
        out['start:' + stored] = teacherSongsSort;
      }
      const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
      ${startLine}
      let listHtml = '';
      const list = { set innerHTML(v) { listHtml = v; }, get innerHTML() { return listHtml; } };
      const btns = [];
      const box = { innerHTML: '', querySelector: sel => sel === '[data-tsongs-list]' ? list : null, querySelectorAll: () => btns };
      const document = { getElementById: () => box, querySelector: sel => /data-tsongs-list/.test(sel) ? list : null };
      const window = { CLASS_ACTIVITIES: ${JSON.stringify(ACTS)} };
      renderTeacherSongs();
      out.drawn = order(box.innerHTML);
      // The sort buttons and the one pressed among them (the Songs open on switch above them has its own pressed button).
      out.tools = (box.innerHTML.match(/data-tsongs-sort="[a-z]+"/g) || []).length + ':' + (box.innerHTML.match(/data-tsongs-sort="[a-z]+" aria-pressed="true"/g) || []).length;
      out.chords = (box.innerHTML.match(/data-tsongs-chords/g) || []).length + ':' + (box.innerHTML.match(/data-set-chord-default data-state="full" aria-pressed="true"/g) || []).length;
      for (const k of ['title', 'artist', 'genre', 'level', 'newest', 'opened', 'fav', 'hidden']) {
        teacherSongsSetSort(k); out[k] = order(listHtml);
        if (k === 'fav') out.favCounts = [...listHtml.matchAll(/class="t-songs-fav[^"]*"[^>]*>(\\d+) favorites?</g)].map(m => m[1]).join(',');
      }
      out.genreOpts = (box.innerHTML.match(/<option value="/g) || []).length;
      out.stored = store[TEACHER_SONGS_SORT_KEY];
      teacherSongsSetSort('nope'); out.afterBad = teacherSongsSort;
      teacherSongsSetSort('title');
      teacherSongsSetGenre('rock'); out.genreRock = order(listHtml) + '|' + (/(\\d+) of (\\d+) songs match/.exec(listHtml) || [''])[0];
      teacherSongsSetGenre('bogus'); out.genreBad = order(listHtml);
      teacherSongsFindInput({ value: 'MANANA' }); out.find1 = order(listHtml) + '|' + (/(\\d+) of (\\d+) songs match/.exec(listHtml) || [''])[0];
      teacherSongsFindInput({ value: 'apple ZAPPA' }); out.find2 = order(listHtml);
      teacherSongsFindInput({ value: 'chord sheet' }); out.find3 = order(listHtml);
      teacherSongsFindInput({ value: 'nothing here' }); out.find4 = order(listHtml) + '|' + (/(\\d+) of (\\d+) songs match/.exec(listHtml) || [''])[0];
      teacherSongsFindInput({ value: '' }); out.find5 = order(listHtml) + '|' + /songs match/.test(listHtml);
      return JSON.stringify(out);
    })()`));
    const want = {
      'start:null': 'title', 'start:bogus': 'title',
      drawn: 'ca-902,ca-903,sb-quick00001,ca-901', tools: '14:1', genreOpts: 4,   // the bar's 8 (one pressed) + 6 sortable column heads (2026-12-20)
      chords: '1:1',                                          // Songs open on, above the sort: Full pressed (no chordDefault)
      title: 'ca-902,ca-903,sb-quick00001,ca-901',            // Apple Tree, Banjo Tune, Mañana, Zebra Song
      artist: 'ca-901,sb-quick00001,ca-902,ca-903',           // Abba, Lolo, Zappa; no artist last
      genre: 'ca-902,sb-quick00001,ca-901,ca-903',            // rock (Apple Tree, Mañana), pop, other
      level: 'ca-901,ca-902,ca-903,sb-quick00001',            // Easy (Zebra), Medium (Apple), Hard (Banjo), none last
      newest: 'sb-quick00001,ca-901,ca-903,ca-902',           // Dec 9, Dec 1, Nov 25, none (Nov 20)
      opened: 'sb-quick00001,ca-902,ca-903,ca-901',           // by opens (Jonathan 2026-12-20): 9 opens, 3 opens, then 0s by title
      fav: 'ca-903,sb-quick00001,ca-901,ca-902',              // Banjo Tune 2 stars, Mañana 2 (by its id), Zebra Song 1, Apple Tree 0 (2026-12-13)
      favCounts: '2,2,1,0',
      hidden: 'ca-903,ca-902,sb-quick00001,ca-901',           // Hidden first, then by title
      stored: 'hidden', afterBad: 'hidden',
      genreRock: 'ca-902,sb-quick00001|2 of 4 songs match', genreBad: 'ca-902,ca-903,sb-quick00001,ca-901',
      find1: 'sb-quick00001|1 of 4 songs match', find2: 'ca-902', find3: 'sb-quick00001',
      find4: '|0 of 4 songs match', find5: 'ca-902,ca-903,sb-quick00001,ca-901|false',
    };
    for (const [k, w] of Object.entries(want)) { songsSortN++; if (res[k] !== w) flag(`console Songs view sort/find, ${k}: ${JSON.stringify(res[k])} (want ${JSON.stringify(w)})`); }
  }
  /* Manage → Song files' sort default (teacher-songfiles.js, 2026-12-10; pinned 2026-12-12): with no stored choice,
     a stored value that is not a sort, or storage blocked, it opens on Artist; a stored sort is kept. */
  {
    const sfLines = ['const TEACHER_SF_SORTS = ', 'const TEACHER_SF_SORT_KEY = ', 'let teacherSfSort = '].map(p => { const i = tsrc.indexOf('\n' + p); return i < 0 ? '' : tsrc.slice(i + 1, tsrc.indexOf('\n', i + 1)); });
    if (sfLines.some(l => !l)) flag('Song files sort lines (TEACHER_SF_SORTS, TEACHER_SF_SORT_KEY, let teacherSfSort) not found in teacher-songfiles.js');
    else {
      const sfRes = JSON.parse(run(`(() => { const out = {};
        for (const stored of [null, 'bogus', 'title', 'throw']) {
          const localStorage = { getItem: () => { if (stored === 'throw') throw new Error('blocked'); return stored; } };
          ${sfLines.join('\n').replace(/^let /m, 'const ')}
          out['start:' + stored] = teacherSfSort;
        }
        return JSON.stringify(out); })()`));
      const sfWant = { 'start:null': 'artist', 'start:bogus': 'artist', 'start:title': 'title', 'start:throw': 'artist' };
      for (const [k, w] of Object.entries(sfWant)) { sfSortN++; if (sfRes[k] !== w) flag(`console Song files sort, ${k}: ${JSON.stringify(sfRes[k])} (want ${JSON.stringify(w)})`); }
    }
  }
  }

  /* The card opens whatever the write does (db not ready, Firestore not loaded,
     a write that throws, a write the rules refuse — it must carry a .catch). */
  {
    const r = JSON.parse(run(`(() => {
      const keep = { u: currentUser, d: db, h: songsHubOpenCard, f: window.firebase, gp: isGatePreviewer };
      const out = {};
      const lib = (window.CLASS_ACTIVITIES || []).filter(caIsLibrarySong);
      const inc = n => ({ __inc: n });
      try {
        isGatePreviewer = () => false; currentUser = { uid: 'stu-1', email: 'stu@x.test' };
        for (const mode of ['db null', 'no firebase', 'set throws', 'set rejects']) {
          let opened = 0, caught = false, threw = null;
          songsHubOpenCard = () => { opened++; };
          window.firebase = mode === 'no firebase' ? undefined : { firestore: Object.assign(() => db, { FieldValue: { increment: inc } }) };
          db = mode === 'db null' ? null : { collection: () => ({ doc: () => ({ set: () => {
            if (mode === 'set throws') throw new Error('sync');
            if (mode === 'set rejects') return { then() { return this; }, catch(fn) { caught = typeof fn === 'function'; return this; } };
            return { then() { return this; }, catch() { return this; } };
          } }) }) };
          try { songsLibraryOpen(lib[0].id); } catch (e) { threw = e.message; }
          out[mode] = { opened, caught, threw };
        }
      } finally { currentUser = keep.u; db = keep.d; songsHubOpenCard = keep.h; if (keep.f === undefined) delete window.firebase; else window.firebase = keep.f; isGatePreviewer = keep.gp; }
      return JSON.stringify(out);
    })()`));
    for (const [mode, v] of Object.entries(r)) {
      if (v.opened !== 1 || v.threw) flag(`${mode}: the card opened ${v.opened} time(s)${v.threw ? ', threw ' + v.threw : ''} (want once, nothing thrown)`);
      if (mode === 'set rejects' && !v.caught) flag('set rejects: the write promise has no .catch — a refused write raises the global error banner');
    }
  }
  /* FAVORITES AND PROGRESS (Jonathan, 2026-12-13: "a favorites button for students to build a favorites menu of their
     own"; progress trackers, "Both"; "remove core songs from the strip"). Run for real in the 0b context, every star
     clicked through its own onclick, against a fake Firestore that logs every write:
     - the defaults: Show All songs, one star per row and none drawn pressed for a new student, "No favorites yet";
     - every row's star names its own song key, once (no two rows share one);
     - a star: ONE merge-write of { name, email, songFavs: { <key>: true } } to the student's own doc (migrations.swap45
       riding along once swap45Done), drawn pressed at once, "1 favorite"; taking it off: the same write with
       FieldValue.delete(); My favorites keeps exactly the starred rows, and with none its own line (EN and ES);
     - look-only (the teacher on the student page, the dev bypass, a guest) and a signed-out page: the star flips on
       the page and NOTHING is written; Firebase on another student (before the tap, and during the SDK load): nothing;
     - a refused write puts the star back; a refused write that a newer tap has overtaken does not;
     - the strip counts only the songs that are not Core whose Play Along card is a class activity with Mark complete
       (2026-12-13, "songs should only get marked complete if they are in the class activity"): M is worked out from
       the data through the card's own Mark complete row (caMarkRowHtml), a done Core card and a done library card
       count nothing, and a card the console moves to the Songs list leaves M; each row's "X of Y cards" is, among its
       own card and every card its Versions column links (worked out from the markup), the ones with Mark complete, X
       the done ones; a row with none draws nothing (0, 1 and many, in English and Spanish);
     - review R1 (2026-12-13): a Hidden card is not counted; a teacher's rename keeps the star; the strip counts songs,
       not rows; My favorites in Spanish; a Find that matches nothing under My favorites; a failed sign-in read says
       the stars have not loaded; with stars on the page (review R2-3) My favorites shows them with the line that the
       others have not loaded under them, and the strip says "1 favorite, others not loaded". */
  let favCases = 0, favM = '?';
  {
    let F = null;
    try {
      F = JSON.parse(await run(`(async () => {
        const keep = { u: currentUser, d: db, f: window.firebase, gp: isGatePreviewer, a: auth, sw: swap45Done, ca: classActivities, sf: songFavs, sm: songFavsMine, ss: songFavsSaved, show: songsLibShow, ed: ensureDb, at: activityTitles, hid: hiddenActivityIds, find: songsFind, plf: progressLoadFailed, dates: activityDates, sl: songLibraryIds };
        const lentEmail = typeof TEACHER_EMAIL === 'undefined';
        if (lentEmail) globalThis.TEACHER_EMAIL = 'jhoffman@seq.org';
        const out = {};
        const log = [], DEL = { __del: true };
        let plan = [];   // per write: 'ok' | 'reject' | a deferred { p }
        window.firebase = { firestore: Object.assign(() => fakeDb, { FieldValue: { increment: n => ({ __inc: n }), delete: () => DEL } }) };
        var fakeDb = { collection: c => ({ doc: id => ({ set: (data, opt) => { log.push({ c, id, data: JSON.parse(JSON.stringify(data)), merge: !!(opt && opt.merge) });
          const how = plan.shift() || 'ok'; if (how === 'ok') return Promise.resolve(); if (how === 'reject') return Promise.reject(Object.assign(new Error('refused'), { code: 'permission-denied' })); return how.p; } }) }) };
        const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
        const unAttr = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        const ROW_RE = /<tr class="sh-lib-song[ "]/g;
        const stars = h => [...h.matchAll(/<button type="button" class="sh-fav-btn" aria-pressed="(true|false)"[^>]*onclick="([^"]*)"/g)].map(m => ({ on: m[1] === 'true', h: unAttr(m[2]) }));
        const click = (h, key) => { const st = stars(h).find(x => x.h === 'songsFavToggle(' + JSON.stringify(key) + ')'); if (!st) return false; new Function(st.h)(); return true; };
        const titles = h => [...h.matchAll(/<span class="sh-lib-title">([^<]*)/g)].map(m => unAttr(m[1]));
        const stripTxt = () => songsProgHtml(songsAllSongs()).replace(/<[^>]+>/g, '|').replace(/\\|+/g, '|').replace(/^\\||\\|$/g, '');
        try {
          songsTakeModuleSongs();
          db = fakeDb; swap45Done = false; songFavs = {}; songFavsMine = {}; songFavsSaved = {}; classActivities = {};
          const stu = { uid: 'stu-1', email: 'stu@x.test', displayName: 'Stu' };
          currentUser = stu; auth = { currentUser: { uid: 'stu-1' } }; isGatePreviewer = () => false;
          /* The defaults: a new student. */
          let h = songsLibraryHtml();
          const rowsN = (h.match(ROW_RE) || []).length;
          out.def = { show: songsLibShow, rows: rowsN, stars: stars(h).length, pressed: stars(h).filter(x => x.on).length, strip: stripTxt() };
          const keys = stars(h).map(x => (/^songsFavToggle\\("([a-z0-9 ]+)"\\)$/.exec(x.h) || [])[1] || null);
          out.keysOk = keys.every(Boolean) && new Set(keys).size === keys.length;
          /* A star, then a second with the Module 4/5 marker known. */
          click(h, 'sweet child o mine'); await flush();
          h = songsLibraryHtml();
          out.star1 = { log: log.slice(), mem: JSON.stringify(songFavs), pressed: stars(h).filter(x => x.on).map(x => x.h), strip: stripTxt() };
          log.length = 0; swap45Done = true;
          click(h, 'la bamba'); await flush();
          out.star2 = { log: log.slice() };
          log.length = 0; swap45Done = false;
          /* My favorites: the two starred rows; then each taken off. */
          songsLibShow = 'fav';
          h = songsLibraryHtml();
          out.fav2 = { titles: titles(h), count: (/class="sh-lib-count" role="status">([^<]*)</.exec(h) || [])[1] };
          click(h, 'sweet child o mine'); await flush();
          out.unstar = { log: log.slice(), mem: JSON.stringify(songFavs) };
          log.length = 0;
          h = songsLibraryHtml(); out.fav1 = titles(h);
          click(h, 'la bamba'); await flush(); log.length = 0;
          h = songsLibraryHtml();
          out.fav0 = { rows: (h.match(ROW_RE) || []).length, none: (/<p class="sh-lib-none">([^<]*)</.exec(h) || [])[1] || null, strip: stripTxt() };
          setLang('es'); out.fav0es = (/<p class="sh-lib-none">([^<]*)</.exec(songsLibraryHtml()) || [])[1] || null; out.stripEs = stripTxt(); setLang('en');
          songsLibShow = 'all';
          /* A refused write puts the star back; one a newer tap overtook does not. */
          plan = ['reject'];
          h = songsLibraryHtml(); click(h, 'luna'); const midOn = songFavs['luna'] === true; await flush();
          out.refused = { mid: midOn, after: songFavs['luna'] === true, writes: log.length };
          log.length = 0;
          let failLater; const deferred = { p: new Promise((_, rej) => { failLater = () => rej(new Error('refused late')); }) };
          deferred.p.catch(() => {});
          plan = [deferred, 'ok', 'ok'];
          songsFavToggle('luna'); songsFavToggle('luna'); songsFavToggle('luna');   // star (fails late), off, star again
          await flush(); failLater(); await flush();
          out.overtaken = { on: songFavs['luna'] === true, writes: log.length };
          log.length = 0; plan = [];
          /* Nothing written: look-only users, a signed-out page, Firebase on another student. */
          out.none = {};
          const who = [['teacher', { uid: 't-1', email: TEACHER_EMAIL, displayName: 'T' }, { uid: 't-1' }],
            ['dev bypass', { uid: 'dev-user', email: 'dev@test.local', displayName: 'Dev User' }, { uid: 'dev-user' }],   // even with Firebase agreeing: look-only alone must stop it
            ['guest', { uid: 'g-1', isAnonymous: true, email: null, displayName: '' }, { uid: 'g-1' }],
            ['signed out', null, null],
            ['Firebase on another student', stu, { uid: 'stu-2' }]];
          for (const [k, u, au] of who) {
            currentUser = u; auth = au ? { currentUser: au } : { currentUser: null }; isGatePreviewer = keep.gp; songFavs = {}; songFavsMine = {}; songFavsSaved = {};
            songsFavToggle('la bamba'); await flush();
            out.none[k] = { writes: log.length, flipped: songFavs['la bamba'] === true };
            log.length = 0;
          }
          /* Firebase moves on while the Firestore SDK loads: nothing is written. */
          currentUser = stu; auth = { currentUser: { uid: 'stu-1' } }; isGatePreviewer = () => false; songFavs = {}; songFavsMine = {}; songFavsSaved = {};
          ensureDb = async () => { auth = { currentUser: { uid: 'stu-2' } }; return db; };
          songsFavToggle('la bamba'); await flush();
          out.none['moved on during the SDK load'] = { writes: log.length, flipped: true };
          ensureDb = keep.ed; log.length = 0;
          /* The SDK never loads (no db, no SDK to load): the star goes back. */
          auth = { currentUser: { uid: 'stu-1' } }; db = null; songFavs = {}; songFavsMine = {}; songFavsSaved = {};
          const fr = typeof firebaseReady === 'undefined' ? undefined : firebaseReady;
          songsFavToggle('la bamba'); await flush();
          out.noSdk = { on: songFavs['la bamba'] === true, writes: log.length, firebaseReady: fr };
          db = fakeDb; songFavs = {}; songFavsMine = {}; songFavsSaved = {};
          /* PROGRESS: a card has Mark complete when its own mark row draws one (caMarkRowHtml; a quick song has no mark
             row). One class song done, one Core card done and one library card done: the strip counts the first only. */
          const markable = a => !!a && a.view !== 'quick' && caMarkRowHtml(a, true, 'Completed') !== '';
          const byId = id => window.CLASS_ACTIVITIES.find(a => a.id === id);
          const all = songsAllSongs();
          const play = all.filter(r => r.main && !r.core && markable(r.main)), core = all.filter(r => r.core && r.main);
          const libPlay = all.filter(r => r.main && !r.core && !markable(r.main));
          out.M = play.length; out.libN = libPlay.length; out.coreN = core.length;
          classActivities = { [play[0].main.id]: true, [core[0].main.id]: true, [libPlay[0].main.id]: true };
          out.strip1 = stripTxt();
          /* The console moves a class song to the Songs list (config/class.songLibrary): it is a library card now. */
          songLibraryIds = { [play[0].main.id]: true };
          out.moved = stripTxt();
          songLibraryIds = keep.sl;
          classActivities = {};
          play.filter(r => r.favKey !== 'all along the watchtower').slice(0, 2).forEach(r => { classActivities[r.main.id] = true; });
          libPlay.forEach(r => { classActivities[r.main.id] = true; });   // an old mark on a library card counts nothing
          /* Watchtower: its Layer 1 card (ca-26) released, so the row has two cards with Mark complete (ca-29, ca-26),
             one done, and the Strum pattern card (ca-58, a library card, a link in its Versions column) done too. */
          activityDates = { 'ca-26': '2026-01-01' };
          classActivities['ca-26'] = true; classActivities['ca-58'] = true;
          /* Each row's "X of Y cards" against its own markup: its card + every card its Versions column opens, the ones
             with Mark complete. */
          const doneNow = Object.assign({}, classActivities);
          const rowsOut = [];
          const rowsHtml = songsLibraryHtml().split('<tr class="sh-lib-song').slice(1);
          for (const rh of rowsHtml) {
            const main = (/class="sh-lib-play[^"]*"[^>]*onclick="(?:songsLibraryOpen|songsHubOpenCard)\\(&quot;([^&]+)&quot;\\)"/.exec(rh) || [])[1] || null;
            const vers = (/<td class="sh-lib-c-vers">([\\s\\S]*?)<\\/td>/.exec(rh) || [])[1] || '';
            const linked = [...vers.matchAll(/onclick="(?:songsLibraryOpen|songsHubOpenCard)\\(&quot;([^&]+)&quot;\\)"/g)].map(m => m[1]);
            const opens = main ? [...new Set([main, ...linked])] : [];
            const ids = opens.filter(id => markable(byId(id)));
            const txt = ((/<td class="sh-lib-c-prog">([\\s\\S]*?)<\\/td>/.exec(rh) || [])[1] || '').replace(/<[^>]+>/g, '');
            const n = ids.filter(id => doneNow[id] === true).length;
            /* The Play Along button is drawn done only for a card with Mark complete that is marked (never a library card). */
            const playDone = /class="sh-lib-play done"/.test(rh), wantPlay = !!main && markable(byId(main)) && doneNow[main] === true;
            rowsOut.push({ title: (/<span class="sh-lib-title">([^<]*)/.exec(rh) || [])[1], opens: opens.length, ids, txt, want: !ids.length ? '' : n + ' of ' + ids.length + (ids.length === 1 ? ' card' : ' cards'), playDone, wantPlay });
          }
          out.rowProg = rowsOut;
          setLang('es');
          const wes = songsAllSongs().find(r => r.favKey === 'all along the watchtower');
          out.rowEs = songsRowProgHtml(wes).replace(/<[^>]+>/g, '');
          setLang('en');
          activityDates = keep.dates;
          /* Review R1 (2026-12-13), each on its own fault:
             - a hidden card is no card a student can open: the Watchtower row counts 2 cards (ca-26 released), 1 with
               ca-26 Hidden, and links it no more;
             - a teacher's rename keeps the star: Arsenal Efectivo (ca-37, no module song) renamed keeps its key, its
               stored star still drawn pressed; La Bamba's card (ca-59) renamed splits the song into two rows with one
               key (a made-up second La Bamba card holds the song's row since 2026-12-14), and the strip still says
               "1 favorite" (songs, not rows);
             - My favorites in Spanish keeps the row whose title is Spanish (a made-up "Canción de Zorba" since
               2026-12-14: "Blues de 12 compases en E" has no card and left the list), keyed by its English title like
               every row since review R3-1;
             - My favorites with a star but a Find that matches nothing: "No song matches", not "no favorites yet";
             - a failed sign-in read: My favorites and the strip say the stars have not loaded (EN and ES). */
          classActivities = {}; songFavs = {}; songsLibShow = 'all';
          const watch = () => songsAllSongs().find(r => r.favKey === 'all along the watchtower');
          activityDates = { 'ca-26': '2026-01-01' };
          hiddenActivityIds = {}; const hidOff = songsRowProgHtml(watch()).replace(/<[^>]+>/g, '');
          hiddenActivityIds = { 'ca-26': true }; const w2 = watch();
          out.hidden = { off: hidOff, on: songsRowProgHtml(w2).replace(/<[^>]+>/g, ''), link: songsVersionsHtml(w2).includes('ca-26') };
          hiddenActivityIds = keep.hid; activityDates = keep.dates;
          const arsenal = window.CLASS_ACTIVITIES.find(a => a.id === 'ca-37'), bamba = window.CLASS_ACTIVITIES.find(a => a.id === 'ca-59');
          const keyOf37 = () => (songsAllSongs().find(r => r.main && r.main.id === 'ca-37') || {}).favKey;
          const k37 = keyOf37();
          activityTitles = { 'ca-37': { en: '"Arsenal (live)" - Grupo X \u2014 Play Along', base: arsenal.title } };
          songFavs = { [k37]: true };
          const h37 = songsLibraryHtml();
          out.rename = { before: k37, after: keyOf37(), pressed: stars(h37).filter(x => x.on).map(x => x.h), title: titles(h37).includes('Arsenal (live)') };
          /* Since 2026-12-14 a row with no card is off the list (VIDEO-ONLY SONGS), so La Bamba's module song no longer
             stays on as a second row of its own: a made-up second card of La Bamba's title (taken off again) holds the
             song's row, and ca-59 renamed is the other row, with the same key. */
          const vacts = window.CLASS_ACTIVITIES;
          vacts.push({ id: 'ca-9951', view: 'card', library: true, optional: true, songLang: 'es', title: bamba.title, title_es: bamba.title_es || bamba.title, card: { track: 'ca-9951', sections: [] }, steps: [] });
          try {
            activityTitles = { 'ca-59': { en: bamba.title.replace(/^"([^"]+)"/, '"$1 (riff)"'), base: bamba.title } };
            songFavs = { 'la bamba': true };
            out.split = { rows: songsAllSongs().filter(r => r.favKey === 'la bamba').length, strip: stripTxt().split('|').pop() };
          } finally { const i = vacts.findIndex(a => a.id === 'ca-9951'); if (i >= 0) vacts.splice(i, 1); activityTitles = keep.at; }
          /* The one row whose Spanish title is not its key ("Blues de 12 compases en E") has no card and left the list
             (2026-12-14): a made-up card with a Spanish title of its own (taken off again) stands in for it. */
          vacts.push({ id: 'ca-9952', view: 'card', library: true, optional: true, songLang: 'en', title: '"Zorba Song" - Gigi \u2014 Play Along', title_es: '"Canci\u00f3n de Zorba" - Gigi \u2014 Toca con la canci\u00f3n', card: { track: 'ca-9952', sections: [] }, steps: [] });
          try {
            setLang('es');
            const esRow = songsAllSongs().find(r => songsSongKey(r.title) !== r.favKey);
            songFavs = esRow ? { [esRow.favKey]: true } : {};
            songsLibShow = 'fav';
            out.favEsRow = { want: esRow ? esRow.title : null, got: titles(songsLibraryHtml()) };
          } finally { const i = vacts.findIndex(a => a.id === 'ca-9952'); if (i >= 0) vacts.splice(i, 1); setLang('en'); }
          songFavs = { 'la bamba': true }; songsFind = 'zzzq';
          out.favFind = (/<p class="sh-lib-none">([^<]*)</.exec(songsLibraryHtml()) || [])[1] || null;
          songsFind = ''; songFavs = {}; progressLoadFailed = true;
          out.notLoaded = { none: (/<p class="sh-lib-none">([^<]*)</.exec(songsLibraryHtml()) || [])[1] || null, strip: stripTxt().split('|').pop() };
          setLang('es');
          out.notLoadedEs = { none: (/<p class="sh-lib-none">([^<]*)</.exec(songsLibraryHtml()) || [])[1] || null, strip: stripTxt().split('|').pop() };
          setLang('en');
          /* Review R2-3: the same failed read with this session's stars on the page (one, then two). */
          songsLibShow = 'fav'; songFavs = { 'la bamba': true };
          const hNL = songsLibraryHtml(), noteOf = h => (/<\\/table><\\/div><p class="sh-lib-fav-note">([^<]*)</.exec(h) || [])[1] || null;
          out.someNotLoaded = { rows: (hNL.match(ROW_RE) || []).length, note: noteOf(hNL), strip: stripTxt().split('|').pop() };
          songFavs = { 'la bamba': true, 'luna': true }; out.someNotLoaded.strip2 = stripTxt().split('|').pop();
          setLang('es'); songFavs = { 'la bamba': true };
          out.someNotLoadedEs = { note: noteOf(songsLibraryHtml()), strip: stripTxt().split('|').pop() };
          setLang('en'); progressLoadFailed = false;
          out.someNotLoaded.after = { note: noteOf(songsLibraryHtml()), strip: stripTxt().split('|').pop() };
          progressLoadFailed = keep.plf; songsLibShow = 'all';
        } finally {
          currentUser = keep.u; db = keep.d; if (keep.f === undefined) delete window.firebase; else window.firebase = keep.f; isGatePreviewer = keep.gp; auth = keep.a; swap45Done = keep.sw;
          classActivities = keep.ca; songFavs = keep.sf; songFavsMine = keep.sm; songFavsSaved = keep.ss; songsLibShow = keep.show; ensureDb = keep.ed; activityTitles = keep.at; hiddenActivityIds = keep.hid; songsFind = keep.find; progressLoadFailed = keep.plf; activityDates = keep.dates; songLibraryIds = keep.sl; setLang('en'); if (lentEmail) delete globalThis.TEACHER_EMAIL;
        }
        return JSON.stringify(out);
      })()`));
    } catch (e) { flag('1ch favorites could not run: ' + e.message); }
    if (F) {
      favM = F.M;
      const W = (name, cond, got) => { favCases++; if (!cond) flag(`1ch favorites, ${name}: got ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
      const oneWrite = (lg, key, val, marker) => lg.length === 1 && lg[0].c === 'progress' && lg[0].id === 'stu-1' && lg[0].merge === true
        && Object.keys(lg[0].data).sort().join() === (marker ? 'email,migrations,name,songFavs' : 'email,name,songFavs') && lg[0].data.name === 'Stu' && lg[0].data.email === 'stu@x.test'
        && JSON.stringify(lg[0].data.songFavs) === JSON.stringify({ [key]: val }) && (!marker || JSON.stringify(lg[0].data.migrations) === '{"swap45":true}');
      W('the defaults (Show All songs; one star per row; none pressed for a new student; "No favorites yet")', F.def.show === 'all' && F.def.rows === rows.songs && F.def.stars === F.def.rows && F.def.pressed === 0 && /\|No favorites yet$/.test(F.def.strip), F.def);
      W('every star names its own song key, once', F.keysOk, F.keysOk);
      W('a star is ONE merge-write of { name, email, songFavs: { key: true } } to the student\'s own doc', oneWrite(F.star1.log, 'sweet child o mine', true, false), F.star1.log);
      W('a star is drawn pressed at once, and the strip says "1 favorite"', F.star1.mem === '{"sweet child o mine":true}' && F.star1.pressed.length === 1 && F.star1.pressed[0] === 'songsFavToggle("sweet child o mine")' && /\|1 favorite$/.test(F.star1.strip), F.star1);
      W('with the Module 4/5 marker known, the write carries migrations.swap45', oneWrite(F.star2.log, 'la bamba', true, true), F.star2.log);
      W('My favorites keeps exactly the starred songs', JSON.stringify(F.fav2.titles) === JSON.stringify(['La Bamba', "Sweet Child O' Mine"]) && F.fav2.count === '2 of ' + rows.songs + ' songs', F.fav2);
      W('taking a star off is the same write with FieldValue.delete()', oneWrite(F.unstar.log, 'sweet child o mine', { __del: true }, false) && F.unstar.mem === '{"la bamba":true}', F.unstar);
      W('taken off, the row leaves My favorites', JSON.stringify(F.fav1) === JSON.stringify(['La Bamba']), F.fav1);
      W('My favorites with none: no row, the line that says how (EN and ES), "No favorites yet"', F.fav0.rows === 0 && F.fav0.none === 'You have no favorites yet. Press All songs, then the star next to a song.' && F.fav0es === 'Todavía no tienes favoritas. Toca Todas las canciones y luego la estrella junto a una canción.' && /\|No favorites yet$/.test(F.fav0.strip) && /\|Todavía no tienes favoritas$/.test(F.stripEs), [F.fav0, F.fav0es, F.stripEs]);
      W('a refused write puts the star back', F.refused.mid === true && F.refused.after === false && F.refused.writes === 1, F.refused);
      W('a refused write a newer tap overtook does not undo it', F.overtaken.on === true && F.overtaken.writes === 3, F.overtaken);
      for (const [k, v] of Object.entries(F.none)) W(`${k}: the star flips on the page and nothing is written`, v.writes === 0 && v.flipped === true, v);
      W('the Firestore SDK never loads: the star goes back, nothing written', F.noSdk.on === false && F.noSdk.writes === 0, F.noSdk);
      W('the strip counts the class songs only (M = the songs that are not Core whose Play Along card has Mark complete, from the data; a done Core card and a done library card count nothing)',
        F.M > 0 && F.libN > 0 && F.coreN === 6 && F.strip1.startsWith(`1 of ${F.M} class songs done|`), [F.M, F.libN, F.coreN, F.strip1]);
      W('a class song the console moves to the Songs list (a library card now, no Mark complete) leaves the strip', F.moved.startsWith(`0 of ${F.M - 1} class songs done|`), F.moved);
      const badRows = F.rowProg.filter(r => r.txt !== r.want || r.playDone !== r.wantPlay);
      const multi = F.rowProg.filter(r => r.ids.length > 1), empty = F.rowProg.filter(r => !r.ids.length), libOnly = F.rowProg.filter(r => r.opens && !r.ids.length);
      W(`every row's "X of Y cards" is, among its card and the cards its Versions column links, the ones with Mark complete, the done ones counted, and its Play Along button is drawn done only for such a card marked complete (${F.rowProg.length} rows, ${F.rowProg.filter(r => r.wantPlay).length} drawn done)`,
        !badRows.length && F.rowProg.length === rows.songs && F.rowProg.some(r => r.wantPlay), badRows.slice(0, 3));
      W('0, 1 and many: a row with no card with Mark complete draws nothing, even a done library card\'s (La Bamba), "0 of 1 card", "1 of 2 cards" (Watchtower: its card and Layer 1, not the Strum pattern library card)',
        empty.length > 0 && libOnly.length > 0 && F.rowProg.some(r => r.title === 'La Bamba' && r.opens && r.txt === '') && F.rowProg.some(r => r.txt === '0 of 1 card') && F.rowProg.some(r => r.title === 'All Along the Watchtower' && r.txt === '1 of 2 cards'),
        { empty: empty.length, libOnly: libOnly.length, multi: multi.map(r => r.title + ':' + r.txt) });
      W('Spanish: "1 de 2 tarjetas"', F.rowEs === '1 de 2 tarjetas', F.rowEs);
      W('a Hidden card is not counted or linked (Watchtower: 2 cards, 1 with its Layer 1 card Hidden)', F.hidden.off === '0 of 2 cards' && F.hidden.on === '0 of 1 card' && F.hidden.link === false, F.hidden);
      W('a teacher\'s rename keeps the star (Arsenal Efectivo renamed: same key, its star still pressed)', F.rename.before === 'arsenal efectivo' && F.rename.after === F.rename.before && F.rename.title && JSON.stringify(F.rename.pressed) === JSON.stringify(['songsFavToggle("arsenal efectivo")']), F.rename);
      W('the strip counts songs, not rows (La Bamba renamed into two rows with one key, one star: "1 favorite")', F.split.rows === 2 && F.split.strip === '1 favorite', F.split);
      W('My favorites in Spanish keeps the starred row whose title is Spanish', !!F.favEsRow.want && JSON.stringify(F.favEsRow.got) === JSON.stringify([F.favEsRow.want]), F.favEsRow);
      W('My favorites with a star and a Find that matches nothing: "No song matches"', F.favFind === 'No song matches. Try fewer letters, or press All songs.', F.favFind);
      W('a failed sign-in read: My favorites and the strip say the stars have not loaded (EN and ES)', F.notLoaded.none === 'Your favorites have not loaded. Check the internet connection.' && F.notLoaded.strip === 'Favorites not loaded'
        && F.notLoadedEs.none === 'Tus favoritas no se cargaron. Revisa la conexión a internet.' && F.notLoadedEs.strip === 'Favoritas sin cargar', [F.notLoaded, F.notLoadedEs]);
      const NL = F.someNotLoaded, NLes = F.someNotLoadedEs;
      W('a failed sign-in read with stars on the page: My favorites shows them with the line that the others have not loaded, the strip "1 favorite, others not loaded" (EN and ES); gone once the read is in (review R2-3)',
        NL.rows === 1 && NL.note === 'Your other favorites have not loaded. Check the internet connection.' && NL.strip === '1 favorite, others not loaded' && NL.strip2 === '2 favorites, others not loaded'
        && NLes.note === 'Tus otras favoritas no se cargaron. Revisa la conexión a internet.' && NLes.strip === '1 favorita, las demás sin cargar' && NL.after.note === null && NL.after.strip === '1 favorite', [NL, NLes]);
    }
  }
  if (bad === 0) ok(`${rows.lib.length} library cards as ${rows.songs} song rows (${rows.langs.es} Spanish, ${rows.langs.en} English), opening on Title, All and All genres; 6 sorts drawn in order; ${rows.rows.length} buttons clicked (one per library card, Core tile links included) \u2014 each writes one songOpens increment(1) merge to the student's own progress doc and opens its card; the teacher, the dev bypass and a signed-out visitor write nothing; ${core.clicks} Core Play Along clicks write nothing; the console keeps 4 of 8 doctored counts (3, "5"\u21925, 2.9\u21922, 1e9\u21921000); the console Songs view draws 3 exact count lines (an archived student left out), and its sort, Genre and Find a song hold ${songsSortN} cases (opens on Song title; 7 orders; one genre kept; the choice stored; the find ignores accents and capitals); Manage → Song files' sort holds ${sfSortN} start cases (opens on Artist; a stored sort kept); the card opens in 4 failure modes; favorites and progress hold ${favCases} of ${FAV_CASES} cases (a star is one merge-write of its English key, off is a delete, look-only and another student write nothing, a refused write is put back, My favorites keeps the starred rows, the strip counts the ${favM} class songs with Mark complete (not the 6 Core songs, not a library card), every row's X of Y cards read off its own markup, its cards with Mark complete only); the console keeps 2 of 12 doctored stars and 200 of 250, and counts Favorites per song (archived left out) with a Most favorited sort; its rows merge by title and artist as the Songs page's do (a built Luna by another band is its own row, never the Core Luna row; two Creeps by two artists count their own keys, review R1-5)`);
  if (favCases !== FAV_CASES) flag(`1ch favorites ran ${favCases} cases, pinned ${FAV_CASES}`);
}
/* 1fv. EVERY CONSOLE LIST READ ASKS THE SERVER (2026-12-03, rf-console; the sweep ratchet after 17 plain list reads
   were converted). Offline, a plain collection or query get() RESOLVES EMPTY from the tab's cache (teacherFetchStudents'
   comment, review R5-1): the roster showed real students as "not in the roster", Reports said "No issue reports yet",
   badges painted 0, a student's Delete finished a step having deleted nothing. Rule: every collection / query read in a
   teacher-*.js part, and in the live-*.js files the console loads, passes {source:'server'}; a single .doc(...).get() is
   not one (offline it answers from the cache or throws, never an empty list).
   How it finds them, on the code only (maskComments blanks comments, then string and template text is blanked too, so a
   ( or ) in a string or a comment before .get( cannot hide a read; the length stays, so lines are exact):
     - every `.get(` / `?.get(` (spaces or a comment allowed around `get`), and the chain written right before it
       (identifiers, dots, `?.`, whole (...) groups):
       a chain with .collection( / .collectionGroup( / .where( / .orderBy( / .limit( / .limitToLast( / .startAt( /
       .startAfter( / .endAt( / .endBefore( that does not END in .doc(...) is a list read;
     - `name.get(` where the NEAREST assignment to `name` above it (= … up to its ;, over lines) is such a chain (a
       query kept in a variable). Nearest-above stands in for scope: a name reassigned only in a branch, or in a later
       function that runs first, can be read wrong.
   The first argument must be {source:'server'} (read from the real text). Still blind, on purpose: a query passed in
   as a parameter or built in another file (teacher-backup.js's teacherBackupGet(…, q => q.get({source:'server'})) reads
   that way), a get() reached through a bracket or a renamed method, a property (`o.q.get(`), a regex literal right
   after `}` (read as division, as maskComments does) and an assignment of more than 600 characters. No allowlist. Pinned: at least
   CONSOLE_LIST_READS_MIN list reads seen, so a parser that stops finding them fails; a NEW read in a blind form still
   passes. */
const CONSOLE_LIST_READS_MIN = 24;   // 2026-12-03: the first parser saw 23 (on 72dc0d5: 6 already server, 17 plain; all converted); review R1-2 widened it to 24 (teacher-backup.js's query kept in a variable, already server)
function blankJsStrings(code) {
  /* code has its comments blanked already (maskComments). Quote, template and regex-literal TEXT becomes spaces; ${…}
     stays code. A regex literal is told from division as maskComments does (what comes before the /), so a quote or a
     backtick inside one (teacher-mic.js /^(.*?)['’]s\s+/i) does not start a string (review R2-2). */
  const out = code.split(''), stack = [];
  const top = () => stack[stack.length - 1];
  let prev = '';
  const isRegexPos = () => { const p = prev.trimEnd(); return !p || /[({[,;:!&|?+\-*/%~^=<>]$|\b(return|typeof|instanceof|in|of|new|delete|void|case|do|else|yield|await)$/.test(p); };
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (top() !== 'tmpl' && c === '/' && isRegexPos()) {
      let j = i + 1, cls = false, closed = false;
      while (j < code.length) {
        const d = code[j];
        if (d === '\\') { j += 2; continue; }
        if (d === '\n') break;
        if (cls) { if (d === ']') cls = false; }
        else if (d === '[') cls = true;
        else if (d === '/') { closed = true; break; }
        j++;
      }
      if (closed && j > i + 1) {
        for (let k = i + 1; k < j; k++) out[k] = ' ';
        i = j; while (/[a-z]/.test(code[i + 1] || '')) i++;
        prev = 'x'; continue;
      }
    }
    if (top() !== 'tmpl' && c !== "'" && c !== '"' && c !== '`') prev = (/\s/.test(c) ? (prev.endsWith(' ') ? prev : prev + ' ') : prev + c).slice(-12);
    if (top() === 'tmpl') {
      if (c === '\\') { out[i] = ' '; if (out[i + 1] !== '\n') out[i + 1] = ' '; i++; continue; }
      if (c === '`') { stack.pop(); prev = 'x'; continue; }
      if (c === '$' && code[i + 1] === '{') { stack.push(0); i++; prev = '{'; continue; }
      if (c !== '\n') out[i] = ' ';
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < code.length && code[j] !== c && code[j] !== '\n') { if (code[j] === '\\') { out[j] = ' '; j++; } out[j] = ' '; j++; }
      i = j; prev = 'x'; continue;
    }
    if (c === '`') { stack.push('tmpl'); prev = 'x'; continue; }
    if (typeof top() === 'number') {
      if (c === '{') stack[stack.length - 1]++;
      else if (c === '}') { if (top() === 0) stack.pop(); else stack[stack.length - 1]--; }
    }
  }
  return out.join('');
}
function consoleListReads(files, readFile) {
  const LIST = /\.(collection|collectionGroup|where|orderBy|limit|limitToLast|startAt|startAfter|endAt|endBefore)\(/;
  const DOC_END = /\.doc\(\)$/;
  const chainBefore = (src, i) => {
    let j = i;
    while (j > 0) {
      const c = src[j - 1];
      if (/[\w$.\s?]/.test(c)) { j--; continue; }
      if (c === ')') { let d = 0, k = j - 1; for (; k >= 0; k--) { if (src[k] === ')') d++; else if (src[k] === '(') { d--; if (!d) break; } } j = k; continue; }
      break;
    }
    /* whole (...) groups collapse to () so the tests below read the method names only */
    let ch = src.slice(j, i).replace(/\s+/g, '').replace(/\?\./g, '.');
    for (let prev = ''; prev !== ch;) { prev = ch; ch = ch.replace(/\([^()]*\)/g, '\u0000'); }
    ch = ch.replace(/\u0000/g, '()');
    return { start: j, chain: ch.replace(/^(await|return|typeof|void|yield)(?=[\w$])/, '') };
  };
  const out = [];
  for (const f of files) {
    const raw = readFile(f), code = blankJsStrings(maskComments(raw));
    const lineAt = i => raw.slice(0, i).split('\n').length;
    /* every assignment `name = …` up to its ; (over lines: `= db\n  .collection(…)\n  .where(…);`), and whether it is a
       list chain (not ending in .doc(...)). A bare `name.get(` takes the NEAREST assignment to that name before it, so a
       `ref` that is a doc in one function is not taken for another function's list `ref` above it (review R2-3). */
    const assigns = [];
    for (const m of code.matchAll(/(?:^|[^\w$.])([A-Za-z_$][\w$]*)\s*=(?![=>])\s*([^;]{1,600})/g)) {
      const rhs = m[2].replace(/\s+/g, '').replace(/\?\./g, '.').replace(/^await/, '');
      let ch = rhs; for (let prev = ''; prev !== ch;) { prev = ch; ch = ch.replace(/\([^()]*\)/g, '\u0000'); }
      ch = ch.replace(/\u0000/g, '()');
      assigns.push({ name: m[1], at: m.index, list: LIST.test(ch) && !DOC_END.test(ch) && !/\.get\(\)/.test(ch) });
    }
    const varIsList = (name, at) => { let last = null; for (const a of assigns) { if (a.at >= at) break; if (a.name === name) last = a; } return !!(last && last.list); };
    for (const m of code.matchAll(/\??\.\s*get\s*\(/g)) {
      const { chain } = chainBefore(code, m.index);
      const list = (LIST.test(chain) && !DOC_END.test(chain)) || (/^[A-Za-z_$][\w$]*$/.test(chain) && varIsList(chain, m.index));
      if (!list) continue;
      const argAt = m.index + m[0].length;
      out.push({ file: f, line: lineAt(m.index), server: /^\s*\{\s*source\s*:\s*['"]server['"]\s*\}/.test(raw.slice(argAt, argAt + 80)), chain: chain.slice(-60) });
    }
  }
  return out;
}
function checkConsoleListReads() {
  head("1fv. Every console list read (a collection or query get() in a teacher-*.js part or a live-*.js file) asks the server: {source:'server'}");
  let reads;
  try {
    const live = readdirSync(ROOT).filter(f => /^live-[\w-]+\.js$/.test(f)).sort();
    reads = consoleListReads([...siteParts('teacher.js', ROOT), ...live], f => readFileSync(join(ROOT, f), 'utf8'));
  } catch (e) { err('1fv: the console parts could not be read: ' + e.message); TALLY.problems++; return; }
  const plain = reads.filter(r => !r.server);
  for (const r of plain) { err(`1fv: ${r.file}:${r.line} reads a list without {source:'server'} (…${r.chain}.get(…)): offline it answers EMPTY from the cache; pass {source:'server'} as teacherFetchStudents does`); TALLY.problems++; }
  if (reads.length < CONSOLE_LIST_READS_MIN) { err(`1fv: only ${reads.length} console list reads found (pinned at least ${CONSOLE_LIST_READS_MIN}): the parser went blind, or reads were removed on purpose (then lower the pin)`); TALLY.problems++; return; }
  if (!plain.length) ok(`1fv: ${reads.length} of ${reads.length} console list reads in ${new Set(reads.map(r => r.file)).size} files ask the server (pinned at least ${CONSOLE_LIST_READS_MIN})`);
}
/* 1fu. USAGE COUNTS (Jonathan, 2026-11-27, "build this part"). A deliberate
   open of a tool adds 1 to toolOpens[<id>] in the student's OWN progress doc
   (app/save.js "Usage counts": countToolOpen, flushToolOpens, openJourneyTab,
   countJourneyLinkClick); the console's Usage view (teacher-usage.js) shows
   the counts per tool. RUNS the real code (that save.js section and
   isGatePreviewer in a fresh context with a fake clock and a fake Firestore;
   caCountCardOpen on every class activity; gamesOpenGame; teacherFetchStudents
   and the whole of teacher-usage.js on made-up rows) and fails when:
     - a count is made for the console (IS_TEACHER_MODE), the teacher's
       account, the dev bypass, a signed-out visitor, a tap inside a locked
       set's preview (.week-panel.set-peek) or a locked Module Review
       (.week-panel.mr-locked), or for a malformed id;
     - a student's opens do not go as exactly ONE merge-write of { name, email,
       toolOpens: { <id>: increment(n) } } to progress/<uid> when the
       TOOL_OPENS_FLUSH_MS timer fires or flushToolOpens runs, a second flush
       writes again, or a write that throws escapes; with migrations: {
       swap45: true } added exactly when the page knows the doc is marked
       (swap45Done; review R1-6);
     - counts made under one student reach another's doc (a switch drops them;
       a flush after Firebase switched writes nothing);
     - a Journey open counts anything but one journey-<slug>, a link with its
       own onclick counts as well (it is counted by openJourneyTab), or the
       page fails to open in a new tab;
     - a practice card counts other than card-song (a whole song) or
       card-practice once, a non-card activity counts, or a game other than
       game-<key> once (the Tuning Simulator's counts sent before it leaves,
       and the page left once Firestore answers, at most 2 s later, at once
       offline, and only once for taps meanwhile: review R1-3), a floating
       tool's close counts or its open does not count once (togglePopup, run),
       or Sign out stops sending the pending counts (flushBeforeLeaving, run;
       review R1-5);
     - the ids the site counts and the console's list drift apart: the string
       literals in the countToolOpen(...) calls of the app parts, the Arcade
       parts and fab-tools.js (9, pinned) are each a TEACHER_USAGE_FIXED id or
       one of the families 'game-' / 'journey-', every fixed id is counted
       somewhere, TEACHER_USAGE_GAMES holds exactly GAMES_META's keys, every
       SONG_JOURNEYS page and every Journey link in the module text has a row,
       every listed id passes TOOL_OPEN_ID_RE, and no label names an activity
       or set id (review R1-4);
     - teacherFetchStudents keeps anything but whole counts 1..1000 in
       toolOpens, or miscounts stepsDone (completed values === true only);
     - the view's sums, ranks (ties share the average) or Spearman rho differ
       from hand-worked answers, or the drawn view counts the teacher's own
       account, loses the "0 students" group at the bottom, or lets an
       unescaped student-written name or period through.
   The view's layout in a real browser: tools/console-layout-smoke.mjs. */
async function checkUsageCounts(ctx) {
  head('1fu. Usage counts: one count per deliberate open, students only, one merge-write per batch; the Usage view lists every counted tool and its numbers are right');
  let bad = 0, cases = 0;
  const flag = m => { err('1fu: ' + m); TALLY.problems++; bad++; };
  const is = (cond, m) => { cases++; if (!cond) flag(m); };
  if (!ctx) { flag('cannot run \u2014 the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  const pick = (src, name) => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(src); const b = m && jsFunctionBody(src, name); return b ? src.slice(m.index, src.indexOf('{', m.index)) + b : null; };
  let saveSrc, shellSrc, usageSrc, teacherSrc, appSrc, coachSrc, fabSrc;
  try {
    saveSrc = readFileSync(join(ROOT, 'app', 'save.js'), 'utf8'); shellSrc = readFileSync(join(ROOT, 'app', 'shell.js'), 'utf8');
    usageSrc = readFileSync(join(ROOT, 'teacher-usage.js'), 'utf8'); fabSrc = readFileSync(join(ROOT, 'fab-tools.js'), 'utf8');
    teacherSrc = siteSource('teacher.js', ROOT); appSrc = siteSource('app.js', ROOT); coachSrc = siteSource('coach.js', ROOT);
  } catch (e) { flag('a source file is unreadable: ' + e.message); return; }

  /* 1. The writer: app/save.js's section and isGatePreviewer, in a fresh context per case. */
  const a0 = saveSrc.indexOf('const TOOL_OPENS_FLUSH_MS'), a1 = saveSrc.indexOf('function countToolOpen(');
  const fns = ['countToolOpen', 'flushToolOpens', 'openJourneyTab', 'countJourneyLinkClick'].map(n => pick(saveSrc, n));
  const gp = pick(shellSrc, 'isGatePreviewer');
  if (a0 < 0 || a1 < a0 || fns.includes(null) || !gp) { flag('app/save.js "Usage counts" (TOOL_OPENS_FLUSH_MS, countToolOpen, flushToolOpens, openJourneyTab, countJourneyLinkClick) or app/shell.js isGatePreviewer not found (renamed? update 1fu with it)'); return; }
  const section = saveSrc.slice(a0, a1) + '\n' + fns.join('\n') + '\n' + gp;
  const STU = { uid: 'stu-1', email: 'stu@x.test', displayName: 'Stu' };
  const mk = (o = {}) => {
    const w = { log: [], timers: [], opened: [] };
    const user = 'user' in o ? o.user : STU;
    const c = vm.createContext({
      IS_TEACHER_MODE: !!o.console, TEACHER_EMAIL: 'teach@x.test', isDevBypassUser: () => !!o.bypass, isLookOnlyUser: () => !!o.bypass, isGuestUser: () => false,
      currentUser: user, auth: { currentUser: user }, swap45Done: !!o.marked,
      db: { collection: col => ({ doc: id => ({ set: (data, opt) => { if (o.throws) throw new Error('sync'); w.log.push({ col, id, data: JSON.parse(JSON.stringify(data)), merge: !!(opt && opt.merge) }); return Promise.resolve(); } }) }) },
      firebase: { firestore: { FieldValue: { increment: n => ({ __inc: n }) } } },
      setTimeout: (fn, ms) => { w.timers.push({ fn, ms, live: true }); return w.timers.length; },
      clearTimeout: h => { if (w.timers[h - 1]) w.timers[h - 1].live = false; },
      window: { open: (...a) => { w.opened.push(a); } },
    });
    vm.runInContext(section, c);
    w.c = c;
    w.run = x => vm.runInContext(x, c);
    w.fire = () => { for (const t of w.timers.slice()) if (t.live) { t.live = false; t.fn(); } };
    w.live = () => w.timers.filter(t => t.live).length;
    return w;
  };
  const incs = w => JSON.stringify(w.log.map(x => x.data.toolOpens));
  let FLUSH_MS = 0, ID_RE = null;
  try {
    {
      const w = mk(), none = { closest: () => null };
      FLUSH_MS = w.run('TOOL_OPENS_FLUSH_MS'); ID_RE = new RegExp(w.run('TOOL_OPEN_ID_RE.source'));
      w.c.countToolOpen('tuner'); w.c.countToolOpen('tuner', none); w.c.countToolOpen('game-cc');
      is(w.log.length === 0 && w.live() === 1 && w.timers[0].ms === FLUSH_MS && FLUSH_MS >= 10000 && FLUSH_MS <= 120000,
        `three opens: ${w.log.length} write(s) before the timer, ${w.live()} timer(s) of ${w.timers[0] && w.timers[0].ms} ms (want no write yet and one timer of TOOL_OPENS_FLUSH_MS, 10 to 120 s)`);
      w.fire();
      const x = w.log[0];
      is(w.log.length === 1 && x.col === 'progress' && x.id === 'stu-1' && x.merge && Object.keys(x.data).sort().join() === 'email,name,toolOpens' && x.data.email === 'stu@x.test' && x.data.name === 'Stu'
        && JSON.stringify(x.data.toolOpens) === '{"tuner":{"__inc":2},"game-cc":{"__inc":1}}',
        `the batch timer wrote ${JSON.stringify(w.log)} (want ONE { name, email, toolOpens: { tuner: increment(2), game-cc: increment(1) } } merge-write to progress/stu-1)`);
      w.c.flushToolOpens(); w.fire();
      is(w.log.length === 1, `a flush with nothing pending wrote again (${w.log.length} writes)`);
      w.c.countToolOpen('timer'); w.c.flushToolOpens(); w.fire();
      is(w.log.length === 2 && JSON.stringify(w.log[1].data.toolOpens) === '{"timer":{"__inc":1}}' && w.log[1].merge && w.live() === 0,
        `flushToolOpens (the hide and sign-out flush) after one more open: ${JSON.stringify(w.log.slice(1))}, ${w.live()} timer(s) left (want one merge-write of timer: increment(1), its timer cleared)`);
    }
    const inPanel = cls => ({ closest: sel => String(sel).split(',').map(s => s.trim()).includes('.week-panel.' + cls) ? {} : null });
    for (const [what, o, id, el] of [
      ['the console (IS_TEACHER_MODE)', { console: true }, 'tuner'],
      ["the teacher's account", { user: { uid: 't-1', email: 'teach@x.test' } }, 'tuner'],
      ['the dev bypass', { bypass: true }, 'tuner'],
      ['a signed-out visitor', { user: null }, 'tuner'],
      ["a tap inside a locked set's read-only preview", {}, 'coach', inPanel('set-peek')],
      ['a tap inside a locked Module Review', {}, 'mr-record', inPanel('mr-locked')],
      ...['', 'Tuner', 'a'.repeat(41), '-x', 'x y', 'journey-../x', 42, undefined, null, {}].map(v => [`the malformed id ${JSON.stringify(v)}`, {}, v]),
    ]) {
      const w = mk(o);
      let threw = null;
      try { w.c.countToolOpen(id, el); w.c.flushToolOpens(); w.fire(); } catch (e) { threw = e.message; }
      is(!threw && w.log.length === 0 && w.timers.length === 0, `${what}: ${threw ? 'threw ' + threw : `${w.log.length} write(s), ${w.timers.length} timer(s)`} (want nothing counted)`);
    }
    {
      const w = mk(); w.c.countToolOpen('a'.repeat(40)); w.c.flushToolOpens();
      is(w.log.length === 1, 'a 40-character id is not counted (TOOL_OPEN_ID_RE allows 40)');
    }
    {
      /* Module 4/5 (review R1-6; save-loop S31): once the page knows the stored doc is marked (swap45Done), the write
         carries the marker, since after a Delete it re-creates the doc; before that (a new student) it never does
         (the unmarked case above: name, email and toolOpens only). */
      const w = mk({ marked: true }); w.c.countToolOpen('tuner'); w.c.flushToolOpens();
      const x = w.log[0];
      is(w.log.length === 1 && x.merge && Object.keys(x.data).sort().join() === 'email,migrations,name,toolOpens' && JSON.stringify(x.data.migrations) === '{"swap45":true}',
        `a page that read the doc marked wrote ${JSON.stringify(w.log)} (want one merge-write that also carries migrations: { swap45: true })`);
    }
    {
      const B = { uid: 'stu-2', email: 'b@x.test', displayName: 'B' };
      const w = mk();
      w.c.countToolOpen('tuner'); w.c.countToolOpen('coach');
      w.c.currentUser = B; w.c.auth.currentUser = B;
      w.c.countToolOpen('timer'); w.fire(); w.c.flushToolOpens();
      is(w.log.length === 1 && w.log[0].id === 'stu-2' && w.log[0].data.email === 'b@x.test' && incs(w) === '[{"timer":{"__inc":1}}]',
        `another student signs in on the same page: ${JSON.stringify(w.log)} (want only B's open, in B's doc; A's pending counts dropped)`);
    }
    {
      const w = mk();
      w.c.countToolOpen('tuner');
      w.c.auth.currentUser = { uid: 'stu-2', email: 'b@x.test' };
      w.fire(); w.c.flushToolOpens();
      is(w.log.length === 0, `a flush after Firebase signed another student in (the page not told yet): ${w.log.length} write(s) (want none)`);
    }
    {
      const w = mk({ throws: true });
      let threw = null;
      try { w.c.countToolOpen('tuner'); w.fire(); w.c.countToolOpen('tuner'); w.c.flushToolOpens(); } catch (e) { threw = e.message; }
      is(!threw, `a write that throws escaped: ${threw}`);
    }
    {
      const w = mk();
      const ev = (href, o = {}) => {
        const a = { getAttribute: k => k === 'href' ? href : null, hasAttribute: k => k === 'onclick' && !!o.onclick, closest: sel => o.peek && String(sel).includes('.week-panel.set-peek') ? {} : null };
        return { target: { closest: s => s === 'a[href]' ? a : null } };
      };
      w.c.openJourneyTab('tabs/the-cure.html?layer=2&from=songs');
      w.c.openJourneyTab('https://example.test/x.html');
      w.c.countJourneyLinkClick(ev('tabs/luna.html#layer-6'));
      w.c.countJourneyLinkClick(ev('tabs/seven-nation-army.html'));
      w.c.countJourneyLinkClick(ev('tabs/luna.html', { onclick: true }));
      w.c.countJourneyLinkClick(ev('tabs/luna.html', { peek: true }));
      w.c.countJourneyLinkClick(ev('https://www.youtube.com/watch?v=x'));
      w.c.countJourneyLinkClick(ev('../tabs/luna.html'));
      w.c.countJourneyLinkClick({ target: { closest: () => null } });
      w.c.countJourneyLinkClick({ target: {} });
      w.c.countJourneyLinkClick(null);
      w.fire();
      is(w.opened.length === 2 && JSON.stringify(w.opened[0]) === '["tabs/the-cure.html?layer=2&from=songs","_blank","noopener"]' && w.opened[1][0] === 'https://example.test/x.html',
        `openJourneyTab opened ${JSON.stringify(w.opened)} (want each page in a new tab, noopener, counted or not)`);
      is(incs(w) === '[{"journey-the-cure":{"__inc":1},"journey-luna":{"__inc":1},"journey-seven-nation-army":{"__inc":1}}]',
        `Journey opens wrote ${incs(w)} (want one write: the-cure, luna and seven-nation-army once each; nothing for a link with its own onclick, a link in a locked preview, an outside link or a click on no link)`);
    }
  } catch (e) { flag('the usage-count writer could not run: ' + e.message); }

  /* 2. The callers: every class activity through caCountCardOpen (the 0b context), and gamesOpenGame. */
  let cardTally = null, gameLits = [];
  try {
    const r = JSON.parse(run(`(() => {
      const keep = countToolOpen, got = [], out = { song: 0, practice: 0, none: 0, bad: [] };
      countToolOpen = (...a) => { got.push(a); };
      try {
        for (const a of (window.CLASS_ACTIVITIES || [])) {
          got.length = 0; caCountCardOpen(a);
          const want = a.view === 'card' && a.card ? (a.card.wholeSong ? 'card-song' : 'card-practice') : null;
          if (want === 'card-song') out.song++; else if (want) out.practice++; else out.none++;
          if (JSON.stringify(got) !== JSON.stringify(want ? [[want]] : [])) out.bad.push(a.id + ' counted ' + JSON.stringify(got));
        }
        got.length = 0; caCountCardOpen(undefined); caCountCardOpen(null);
        if (got.length) out.bad.push('no activity counted ' + JSON.stringify(got));
      } finally { countToolOpen = keep; }
      return JSON.stringify(out);
    })()`));
    is(!r.bad.length && r.song > 0 && r.practice > 0 && r.none > 0, `caCountCardOpen: ${r.bad.slice(0, 4).join('; ') || 'a kind of activity went missing'} (${r.song} whole-song cards, ${r.practice} other cards, ${r.none} not cards: each card counts once, by its kind; the rest never)`);
    cardTally = r;
  } catch (e) { flag('caCountCardOpen could not run: ' + e.message); }
  {
    const fn = pick(coachSrc, 'gamesOpenGame'), restored = pick(coachSrc, 'gamesLeaveRestored');
    if (!fn || !restored) flag('coach-hub.js gamesOpenGame() / gamesLeaveRestored() not found (renamed? update 1fu with it)');
    else {
      /* With its top-level consts and lets (GAMES_LEAVE_WAIT_MS, gamesLeaving): the Tuning Simulator waits for its
         write's answer, at most that long and not at all offline, before it leaves the page (review R1-3). */
      const decls = [...coachSrc.matchAll(/^(?:const|let) ([A-Za-z_$][\w$]*)\s*=[^\n]*;[^\n]*$/gm)].filter(m => m[1] !== 'GAMES_META' && new RegExp('\\b' + m[1] + '\\b').test(fn)).map(m => m[0]);
      const mkG = (sent, onLine = true) => {
        const log = [], timers = [];
        const g = vm.createContext({ GAMES_META: [{ key: 'cc' }, { key: 'tuningsim', href: 'tuning-sim.html' }], countToolOpen: id => log.push('count ' + id),
          flushToolOpens: () => { log.push('flush'); return sent; }, gamesShow: k => log.push('show ' + k), navigator: { onLine },
          setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; } });
        vm.runInContext(decls.join('\n') + '\n' + fn + '\n' + restored, g);
        return { log, timers, open: k => vm.runInContext(`gamesOpenGame(${JSON.stringify(k)})`, g), pageshow: persisted => vm.runInContext(`gamesLeaveRestored({ persisted: ${!!persisted} })`, g) };
      };
      const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
      {
        const w = mkG(null);
        for (const k of ['cc', 'tuningsim', 'hub', 'nope']) w.open(k);
        is(w.log.join() === 'count game-cc,show cc,count game-tuningsim,flush,show tuningsim,show hub,show nope',
          `gamesOpenGame did ${JSON.stringify(w.log)} (want a game counted once then shown, the Tuning Simulator's counts sent before it leaves the page, nothing counted for a key that is no game)`);
      }
      {
        let answer; const w = mkG(new Promise(r => { answer = r; }));
        w.open('tuningsim'); w.open('tuningsim'); w.open('cc');
        const before = w.log.join(), cap = w.timers.length === 1 ? w.timers[0].ms : null;
        answer(); await settle(); const answered = w.log.join();
        for (const t of w.timers) t.f();
        is(before === 'count game-tuningsim,flush' && cap > 0 && cap <= 2000 && answered === before + ',show tuningsim' && w.log.join() === answered,
          `the Tuning Simulator with its write on the wire: before the answer ${JSON.stringify(before)}, a cap timer of ${cap} ms; after it ${JSON.stringify(answered)}; after the timer ${JSON.stringify(w.log.join())} (want the page to stay until Firestore answers, at most 2 s, then leave ONCE; taps meanwhile do nothing)`);
        /* The wait is over and the page did not leave (here gamesShow navigates nowhere), or it came back from the
           back-forward cache: a card tap opens its game (review R2-1: a wait that never cleared gamesLeaving passed). */
        const left = w.log.join(); w.open('cc'); w.pageshow(true); w.open('cc');
        is(w.log.join() === left + ',count game-cc,show cc,count game-cc,show cc',
          `after the Tuning Simulator's wait ended, two taps on a game card did ${JSON.stringify(w.log.join().slice(left.length + 1))} (want each to count and open the game: the wait left gamesLeaving set, every card dead until a reload)`);
      }
      {
        /* Back to this page from the back-forward cache while the wait was still on (it left another way): the wait
           ends, a tap opens its game, and the late answer or timer does not take the student away. A plain pageshow
           (not from the cache) changes nothing. */
        let answer; const w = mkG(new Promise(r => { answer = r; }));
        w.open('tuningsim'); w.pageshow(false); w.open('cc');
        const held = w.log.join();
        w.pageshow(true); w.open('cc'); answer(); await settle(); for (const t of w.timers) t.f();
        is(held === 'count game-tuningsim,flush' && w.log.join() === held + ',count game-cc,show cc' && /window\.addEventListener\(\s*'pageshow',\s*gamesLeaveRestored\s*\)/.test(stripJsComments(coachSrc)),
          `restored from the back-forward cache mid-wait: ${JSON.stringify(w.log)} (want a plain pageshow to keep the wait, then after the restore one tap counted and shown and no "show tuningsim" from the late answer or timer; and coach-hub.js to register window 'pageshow' → gamesLeaveRestored)`);
      }
      {
        const w = mkG(new Promise(() => {}));
        w.open('tuningsim'); await settle(); const before = w.log.join();
        for (const t of w.timers) t.f();
        const off = mkG(new Promise(() => {}), false);
        off.open('tuningsim');
        is(before === 'count game-tuningsim,flush' && w.log.join() === before + ',show tuningsim' && off.log.join() === 'count game-tuningsim,flush,show tuningsim' && !off.timers.length,
          `a write never answered: ${JSON.stringify(w.log)} (want the page to leave when the cap timer fires); offline: ${JSON.stringify(off.log)}, ${off.timers.length} timer(s) (want it to leave at once)`);
      }
    }
  }
  /* A Tuning Simulator link in a step's text (simLinkClick, app/save.js; Module 1's tuner section, ca-92): counted as
     'game-tuningsim' like the Games card, and the page waits for the count's write (at most 2 s, not offline) before it
     leaves; another link, a Ctrl/Cmd click and a second click during the wait are left alone or ignored (2026-12-18). */
  {
    const fn = pick(appSrc, 'simLinkClick'), restored = pick(appSrc, 'simLinkRestored');
    if (!fn || !restored) flag('app/save.js simLinkClick() / simLinkRestored() not found (renamed? update 1fu with it)');
    else {
      const decls = [...appSrc.matchAll(/^(?:const|let) ([A-Za-z_$][\w$]*)\s*=[^\n]*;[^\n]*$/gm)].filter(m => new RegExp('\\b' + m[1] + '\\b').test(fn)).map(m => m[0]);
      const mkS = (sent, onLine = true) => {
        const log = [], timers = [];
        const g = vm.createContext({ countToolOpen: (id, el) => log.push('count ' + id + (el && el.isLink ? '' : ' (no element)')), flushToolOpens: () => { log.push('flush'); return sent; },
          navigator: { onLine }, location: { set href(h) { log.push('go ' + h); } },
          setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; } });
        vm.runInContext(decls.join('\n') + '\n' + fn + '\n' + restored, g);
        const click = (href, mods = {}) => {
          const a = { isLink: true, href: 'https://x/' + href, target: mods.linkTarget || '', hasAttribute: n => n === 'onclick' && !!mods.onclick, getAttribute: () => href };
          const e = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods, target: { closest: () => a }, prevented: false, preventDefault() { this.prevented = true; } };
          g.__e = e; vm.runInContext('simLinkClick(__e)', g); return e.prevented;
        };
        return { log, timers, click, pageshow: p => vm.runInContext(`simLinkRestored({ persisted: ${!!p} })`, g) };
      };
      const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
      {
        const w = mkS(null);
        const p1 = w.click('tabs/luna.html'), p2 = w.click('tuning-sim.html'), p3 = w.click('tuning-sim.html', { ctrlKey: true }), p4 = w.click('tuning-sim.html', { onclick: true });
        is(!p1 && !p2 && !p3 && !p4 && w.log.join() === 'count game-tuningsim,flush,count game-tuningsim',
          `simLinkClick, nothing to wait for: ${JSON.stringify(w.log)}, held back ${[p1, p2, p3, p4]} (want another link and a link with its own onclick left alone, the simulator link counted as game-tuningsim WITH its element (a locked preview counts nothing) and sent, a Ctrl click counted only, no link held back)`);
      }
      {
        /* Every way a click opens another tab is counted and never held, even with a write on the wire: this page stays. */
        const w = mkS(new Promise(() => {}));
        const held = [{ shiftKey: true }, { metaKey: true }, { altKey: true }, { ctrlKey: true }, { linkTarget: '_blank' }].map(m => w.click('tuning-sim.html', m));
        is(!held.some(Boolean) && w.log.join() === Array(4).fill('count game-tuningsim').join() && !w.timers.length,
          `simLinkClick with Shift / Cmd / Alt / Ctrl / target=_blank: held back ${held}, did ${JSON.stringify(w.log)}, ${w.timers.length} timer(s) (want the four that open a tab or window counted once each, Alt + click (a download) not counted, and the browser left alone: no flush, no hold, no page load here)`);
      }
      {
        let answer; const w = mkS(new Promise(r => { answer = r; }));
        const p1 = w.click('tuning-sim.html'), p2 = w.click('tuning-sim.html');
        const before = w.log.join(), cap = w.timers.length === 1 ? w.timers[0].ms : null;
        answer(); await settle(); const answered = w.log.join();
        for (const t of w.timers) t.f();
        is(p1 && p2 && before === 'count game-tuningsim,flush' && cap > 0 && cap <= 2000 && answered === before + ',go https://x/tuning-sim.html' && w.log.join() === answered,
          `simLinkClick with the write on the wire: held back ${[p1, p2]}, before the answer ${JSON.stringify(before)}, cap ${cap} ms, after ${JSON.stringify(answered)}, after the timer ${JSON.stringify(w.log.join())} (want the link held until Firestore answers, at most 2 s, then ONE page load; a second click ignored)`);
      }
      {
        const w = mkS(new Promise(() => {}));
        w.click('tuning-sim.html'); w.pageshow(false); const held = w.click('tuning-sim.html');
        w.pageshow(true); for (const t of w.timers) t.f(); const after = w.log.join();
        /* Restored mid-wait, then a new click: the FIRST wait's timer must not send the page away early (review R1-2). */
        const z = mkS(new Promise(() => {}));
        z.click('tuning-sim.html'); z.pageshow(true); z.click('tuning-sim.html'); z.timers[0].f(); const early = z.log.join(); z.timers[1].f();
        is(early === 'count game-tuningsim,flush,count game-tuningsim,flush' && z.log.join() === early + ',go https://x/tuning-sim.html',
          `simLinkClick: restored, clicked again, then the first wait's timer: ${JSON.stringify(early)}; after the second's: ${JSON.stringify(z.log.join())} (want only the second wait to send the page, once)`);
        const off = mkS(new Promise(() => {}), false); const offHeld = off.click('tuning-sim.html');
        is(held && after === 'count game-tuningsim,flush' && !offHeld && !off.timers.length && /document\.addEventListener\(\s*'click',\s*simLinkClick\s*,\s*\{\s*capture:\s*true\s*\}\s*\)/.test(stripJsComments(appSrc)) && /window\.addEventListener\(\s*'pageshow',\s*simLinkRestored\s*\)/.test(stripJsComments(appSrc)),
          `simLinkClick restored from the back-forward cache mid-wait: ${JSON.stringify(after)}; offline held back ${offHeld} with ${off.timers.length} timer(s) (want a plain pageshow to keep the wait, a restore to end it with no late page load, offline never held; and app/start.js to register document 'click' → simLinkClick with capture, window 'pageshow' → simLinkRestored)`);
      }
    }
    /* The games the caught-up card offers (CA_FREEPLAY_GAMES, app/activities.js; it opens one with caFreePlayGame(key) →
       gamesOpenGame(key)), by key: there is no literal gamesOpenGame('x') call any more. */
    const fpArr = /const CA_FREEPLAY_GAMES = \[([\s\S]*?)\n\];/.exec(stripJsComments(appSrc));
    gameLits = fpArr ? [...fpArr[1].matchAll(/key:\s*'([a-z0-9]+)'/g)].map(m => m[1]) : [];
  }
  /* The floating tools (fab-tools.js togglePopup, run): an OPEN counts its tool once, a close counts nothing (review
     R1-5a: a close counted as an open passed every guard). */
  {
    const fns = ['fabOpeners', 'setFabExpanded', 'togglePopup'].map(n => pick(fabSrc, n));
    if (fns.includes(null)) flag('fab-tools.js togglePopup / fabOpeners / setFabExpanded not found (renamed? update 1fu with it)');
    else {
      const got = [], els = {};
      const el = id => els[id] = els[id] || (() => { const on = new Set(); return { classList: { toggle: c => (on.has(c) ? (on.delete(c), false) : (on.add(c), true)), contains: c => on.has(c), add: c => on.add(c), remove: c => on.delete(c) }, contains: () => false, focus() {} }; })();
      const t = vm.createContext({ document: { getElementById: el, querySelectorAll: () => [], querySelector: () => null, activeElement: null },
        countToolOpen: (...a) => got.push(a), closePopup: w => el(w + '-popup').classList.remove('open'),
        startTuner() {}, stopTuner() {}, stopMetro() {}, syncMetroMutedNote() {}, metroRunning: false, recState: {} });
      try {
        vm.runInContext(fns.join('\n'), t);
        const seq = ['tuner', 'tuner', 'metro', 'metro', 'timer', 'metro', 'timer'].map(w => { got.length = 0; vm.runInContext(`togglePopup(${JSON.stringify(w)})`, t); return got.map(a => a.join('/')).join('+') || '-'; });
        is(seq.join() === 'tuner,-,metronome,-,timer,metronome,timer',
          `togglePopup over open tuner, close it, open and close the metronome, open the timer, the metronome over it, the timer again: counted ${JSON.stringify(seq)} (want tuner,-,metronome,-,timer,metronome,timer: each open once, never a close)`);
      } catch (e) { flag('togglePopup could not run: ' + e.message); }
    }
  }
  /* Sign out and the error banner's Refresh (app/boot.js flushBeforeLeaving, run): the pending counts are sent, once,
     before the page reloads (review R1-5b: deleting that call passed every guard). */
  {
    const fbl = pick(appSrc, 'flushBeforeLeaving');
    if (!fbl) flag('app/boot.js flushBeforeLeaving() not found (renamed? update 1fu with it)');
    else {
      let sent = 0, saved = 0;
      const b = vm.createContext({ clearTimeout() {}, saveTimer: null, _flushP: null, withTimeout: p => p, flushSave: async () => { saved++; }, hasUnsavedWrites: () => false, flushToolOpens: () => { sent++; return null; } });
      try {
        vm.runInContext((/^async\s/.test(fbl) ? '' : 'async ') + fbl, b);
        const r = await vm.runInContext('flushBeforeLeaving(4000)', b);
        is(sent === 1 && saved === 1 && r === true, `flushBeforeLeaving (Sign out) sent the usage counts ${sent} time(s) and the work ${saved} time(s), and said ${r} (want the counts sent once beside the save, so they leave under this student before the reload)`);
      } catch (e) { flag('flushBeforeLeaving could not run: ' + e.message); }
    }
  }

  /* 3. The console's list and the site's ids. */
  const uctx = vm.createContext({ teacherView: 'usage', teacherPmLoading: false, teacherPmError: '', teacherPmData: null, allStudents: [] });
  try {
    Object.assign(uctx, { escHtml: run('escHtml'), escAttr: run('escAttr'), SONG_JOURNEYS: run('SONG_JOURNEYS') });
    uctx.window = uctx;
    vm.runInContext(usageSrc, uctx);
  } catch (e) { flag('teacher-usage.js could not load: ' + e.message); return; }
  const U = x => vm.runInContext(x, uctx);
  const FIXED = JSON.parse(U('JSON.stringify(TEACHER_USAGE_FIXED.map(t => t.id))'));
  const TOOLS = JSON.parse(U('JSON.stringify(teacherUsageTools())'));
  const FAMILIES = ['game-', 'journey-'];
  const callArgs = src => {
    const out = [], re = /\bcountToolOpen\s*\(/g;
    let m;
    while ((m = re.exec(src))) {
      if (/function\s+$/.test(src.slice(Math.max(0, m.index - 12), m.index))) continue;
      let i = m.index + m[0].length, depth = 1, q = null;
      const s0 = i;
      for (; i < src.length && depth; i++) {
        const ch = src[i];
        if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
        if (ch === "'" || ch === '"' || ch === '`') q = ch; else if (ch === '(') depth++; else if (ch === ')') depth--;
      }
      out.push(src.slice(s0, i - 1));
    }
    return out;
  };
  const calls = [];
  for (const [where, s] of [['the app parts', appSrc], ['the Arcade parts', coachSrc], ['fab-tools.js', fabSrc]])
    for (const a of callArgs(stripJsComments(s))) calls.push({ where, a: a.replace(/\s+/g, ' '), lits: [...a.matchAll(/'([^'\\]*)'|"([^"\\]*)"/g)].map(x => x[1] ?? x[2]) });
  is(calls.length === 9, `${calls.length} countToolOpen(...) calls in the site (pinned 9 on 2026-12-18: fab-tools.js togglePopup, coach-core.js coachOpen twice, coach-hub.js gamesOpenGame, app/activities-2.js caCountCardOpen, app/review.js startRec, app/save.js openJourneyTab, countJourneyLinkClick and simLinkClick); a new one needs its id in TEACHER_USAGE_FIXED (teacher-usage.js) and this pin moved`);
  const counted = new Set(calls.flatMap(c => c.lits));
  const blind = calls.filter(c => !c.lits.length), unlisted = calls.flatMap(c => c.lits.filter(l => !FIXED.includes(l) && !FAMILIES.includes(l)).map(l => `${c.where}: countToolOpen(${c.a}) counts '${l}'`));
  is(!blind.length, `${blind.map(c => `${c.where}: countToolOpen(${c.a})`).join('; ')} names no id this check can read: write the id (or its 'game-' / 'journey-' family) as a string in the call`);
  is(!unlisted.length, `${unlisted.join('; ')}, which the console's Usage view does not list (add it to TEACHER_USAGE_FIXED in teacher-usage.js)`);
  const uncounted = [...FIXED, ...FAMILIES].filter(id => !counted.has(id));
  is(!uncounted.length, `the console lists ${JSON.stringify(uncounted)} but nothing in the site counts it`);
  const g0 = stripJsComments(coachSrc).indexOf('const GAMES_META = ['), g1 = g0 < 0 ? -1 : stripJsComments(coachSrc).indexOf('\n];', g0);
  const metaKeys = g1 < 0 ? [] : [...stripJsComments(coachSrc).slice(g0, g1).matchAll(/\{\s*key\s*:\s*'([a-z0-9]+)'/g)].map(x => x[1]);
  const usageGames = TOOLS.filter(t => t.id.startsWith('game-')).map(t => t.id.slice(5));
  is(metaKeys.length >= 18 && JSON.stringify([...metaKeys].sort()) === JSON.stringify([...usageGames].sort()) && new Set(usageGames).size === usageGames.length,
    `TEACHER_USAGE_GAMES (teacher-usage.js) holds ${JSON.stringify(usageGames)}, GAMES_META (coach-hub.js) ${JSON.stringify(metaKeys)}: want one row per game, the same keys`);
  is(gameLits.length === 3 && gameLits.every(k => metaKeys.includes(k)), `CA_FREEPLAY_GAMES ${JSON.stringify(gameLits)} (app/activities.js, the caught-up card): want exactly 3 games, each a GAMES_META game`);
  const sj = run('JSON.stringify(SONG_JOURNEYS.map(s => s.url))');
  const slugs = JSON.parse(sj).map(u => (/tabs\/([a-z0-9-]+)\.html/.exec(u) || [])[1]);
  const rowsJ = TOOLS.filter(t => t.id.startsWith('journey-')).map(t => t.id.slice(8));
  is(slugs.length >= 6 && !slugs.includes(undefined) && JSON.stringify(rowsJ) === JSON.stringify(slugs), `Song Journey rows ${JSON.stringify(rowsJ)}, SONG_JOURNEYS pages ${JSON.stringify(slugs)}: want one row per page`);
  const textSlugs = new Set();
  for (const f of MODULE_FILES.concat(['class-activities.js'])) {
    let s = ''; try { s = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    for (const x of s.matchAll(/href=\\?"tabs\/([a-z0-9-]+)\.html/g)) textSlugs.add(x[1]);
  }
  is(textSlugs.size > 0 && [...textSlugs].every(x => rowsJ.includes(x)), `the Journey links in the module text open ${JSON.stringify([...textSlugs])}: each needs its Song Journey row (${JSON.stringify(rowsJ)})`);
  is(TOOLS.every(t => ID_RE && ID_RE.test(t.id)) && new Set(TOOLS.map(t => t.id)).size === TOOLS.length, `a listed tool id is a duplicate or fails TOOL_OPEN_ID_RE (never counted): ${JSON.stringify(TOOLS.map(t => t.id).filter(id => !(ID_RE && ID_RE.test(id))))}`);
  /* A label that names an activity or set id (review R1-4: the strum check's said ca-46, the check is ca-52): the
     console shows titles, so an id there sends the teacher to the wrong card the day it goes stale. */
  const idLabels = TOOLS.filter(t => /\b(?:ca|mr)-?\d|\bm\d+w\d/i.test(String(t.label)));
  is(TOOLS.length > 0 && !idLabels.length, `the Usage view's labels name an activity or set id: ${JSON.stringify(idLabels.map(t => t.label))} (name the tool as the teacher sees it, never by id)`);

  /* 4. The console's read (teacherFetchStudents keeps sane counts) and the view's numbers. */
  {
    const at = teacherSrc.indexOf('async function teacherFetchStudents(');
    const body = at < 0 ? null : jsFunctionBody(teacherSrc, 'teacherFetchStudents');
    if (body === null) flag('teacherFetchStudents() not found');
    else {
      const DOCS = [
        ['a', { name: 'A', toolOpens: { tuner: 3, coach: '5', timer: -2, metronome: 'x', 'game-cc': 2.9, 'card-song': 1e9, 'mr-record': NaN, 'journey-luna': 0 },
          completed: { 'm1w1-b-sec0-0': true, 'm1w1-b-sec0-1': false, 'm1w1-b-sec0-2': true, 'm1w1-b-sec0-3': 'yes', 'm1w1-b-sec0-4': 1 } }],
        ['b', { name: 'B', toolOpens: 'lots', completed: 'all' }],
        ['c', { name: 'C' }],
      ];
      const vctx = vm.createContext({ ensureDb: async () => {}, swap45Marked: () => true, swap45Remap: d => d, currentUser: null,
        db: { collection: () => ({ get: async () => ({ forEach: fn => DOCS.forEach(([id, data]) => fn({ id, data: () => data })) }) }) } });
      try {
        const got = await vm.runInContext(tameSrc(teacherSrc) + teacherSrc.slice(at, teacherSrc.indexOf('{', at)) + body + '\nteacherFetchStudents()', vctx);
        const seen = JSON.stringify(got.map(x => [x.uid, x.toolOpens, x.stepsDone]));
        is(seen === JSON.stringify([['a', { tuner: 3, coach: 5, 'game-cc': 2, 'card-song': 1000 }, 2], ['b', {}, 0], ['c', {}, 0]]),
          `teacherFetchStudents [uid, toolOpens, stepsDone] = ${seen} (want whole counts 1..1000 only, and the completed values that are true)`);
      } catch (e) { flag('teacherFetchStudents could not run: ' + e.message); }
    }
  }
  try {
    const P = JSON.parse(U(`JSON.stringify({
      ranks: teacherUsageRanks([3, 5, 5, 9]),
      up: teacherUsageSpearman([1, 2, 3, 4], [10, 20, 30, 40]), down: teacherUsageSpearman([1, 2, 3, 4], [40, 30, 20, 10]),
      swap: teacherUsageSpearman([1, 2, 3, 4, 5], [2, 1, 4, 3, 5]), tie: teacherUsageSpearman([1, 1, 2, 3], [1, 2, 3, 4]),
      flat: teacherUsageSpearman([1, 2, 3], [5, 5, 5]), two: teacherUsageSpearman([1, 2], [1, 2]),
      words: [teacherUsageRhoWords({ n: 20, rho: 0.1 }), teacherUsageRhoWords({ n: 9, rho: -0.55 }), teacherUsageRhoWords({ n: 2, rho: null, flat: false })],
      rows: teacherUsageRows([{ toolOpens: { a: 2, b: 1 } }, { toolOpens: { a: 1, c: 0 } }, { toolOpens: { b: 5 } }, {}, { toolOpens: { a: -3 } }],
        [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }, { id: 'd', label: 'D' }]).map(r => [r.id, r.students, r.opens])
    })`));
    const near = (x, v) => x && typeof x.rho === 'number' && Math.abs(x.rho - v) < 1e-9;
    is(JSON.stringify(P.ranks) === '[1,2.5,2.5,4]', `teacherUsageRanks([3,5,5,9]) = ${JSON.stringify(P.ranks)} (want [1,2.5,2.5,4]: ties share the average place)`);
    is(near(P.up, 1) && near(P.down, -1) && near(P.swap, 0.8) && near(P.tie, 4.5 / Math.sqrt(22.5)) && P.up.n === 4 && P.swap.n === 5,
      `Spearman: in step ${JSON.stringify(P.up)}, reversed ${JSON.stringify(P.down)}, two pairs swapped ${JSON.stringify(P.swap)}, a tie ${JSON.stringify(P.tie)} (want 1, -1, 0.8 and 0.9487, with n)`);
    is(P.flat.rho === null && P.flat.flat === true && P.two.rho === null && P.two.flat === false && P.two.n === 2, `Spearman with every value the same ${JSON.stringify(P.flat)}, with 2 students ${JSON.stringify(P.two)} (want no rho, and which reason)`);
    is(P.words[0] === '\u03c1 = 0.10, n = 20: little or no link' && P.words[1] === '\u03c1 = -0.55, n = 9: a moderate link, more minutes with LESS progress' && P.words[2] === 'too few students (n = 2)',
      `rho in words: ${JSON.stringify(P.words)}`);
    is(JSON.stringify(P.rows) === '[["b",2,6],["a",2,3],["c",0,0],["d",0,0]]', `teacherUsageRows = ${JSON.stringify(P.rows)} (want students who opened, then opens, most first; a 0 or a negative count is not an open)`);
  } catch (e) { flag('the Usage view\'s numbers could not run: ' + e.message); }
  try {
    const box = { innerHTML: '', addEventListener() {} };
    Object.assign(uctx, {
      document: { getElementById: id => id === 't-grid-container' ? box : null },
      PM: { calc() {} },
      teacherPmIsTeacher: s => s.email === 'teach@x.test',
      teacherSkillUniverse: () => null, teacherStudentTally: s => ({ got: s.got }), teacherStudentPeriod: s => s.period,
      teacherPmData: { at: Date.UTC(2026, 10, 27, 20), weeks: { 'u-a': { w1: 600, w2: 1200 }, 'u-b': { w1: 300 }, 'u-d': { w1: 900 }, 'u-c': {} } },
      allStudents: [
        { uid: 'u-a', name: 'Ana <b>x</b>', email: 'a@x.test', period: '4', got: 5, stepsDone: 10, classActivities: { x: true, y: true }, toolOpens: { tuner: 3, 'game-cc': 1 } },
        { uid: 'u-b', name: 'Ben', email: 'b@x.test', period: '4', got: 2, stepsDone: 4, classActivities: { x: true, y: false }, toolOpens: { tuner: 1 } },
        { uid: 'u-d', name: 'Dee', email: 'd@x.test', period: '4', got: 1, stepsDone: 7, classActivities: {}, toolOpens: {} },
        { uid: 'u-c', name: 'Cy', email: 'c@x.test', period: '<i>7', got: 0, stepsDone: 0, classActivities: {}, toolOpens: {} },
        { uid: 'u-t', name: 'Teacher', email: 'teach@x.test', period: '', got: 0, stepsDone: 0, classActivities: {}, toolOpens: { tuner: 50, timer: 9 } },
      ],
    });
    U('renderTeacherUsage()');
    const h = box.innerHTML;
    const tools = h.slice(0, h.indexOf('Do minutes track progress?'));
    const zeros = (tools.match(/>0 students</g) || []).length;
    const rowOf = label => { const i = tools.indexOf('>' + label + '</td>'); return i < 0 ? '' : tools.slice(i, tools.indexOf('</tr>', i)); };
    is(/data-tview="usage"/.test(h) && rowOf('Tuner').includes('2 students <span class="us-t-of">of 4</span>') && rowOf('Tuner').includes('4 opens')
      && rowOf('Change Up').includes('1 student <span') && rowOf('Change Up').includes('1 open<') && rowOf('Timer').includes('>0 students<'),
      `the tools table: Tuner "${rowOf('Tuner').replace(/<[^>]+>/g, ' ')}", Change Up "${rowOf('Change Up').replace(/<[^>]+>/g, ' ')}", Timer "${rowOf('Timer').replace(/<[^>]+>/g, ' ')}" (want 2 of 4 students and 4 opens, 1 student and 1 open, 0 students: the teacher's own 50 left out)`);
    is(zeros === TOOLS.length - 2 && tools.indexOf('Not opened by anyone yet') > tools.indexOf('>Change Up<') && tools.lastIndexOf('>Change Up<') < tools.indexOf('>0 students<'),
      `the tools table: ${zeros} "0 students" rows (want ${TOOLS.length - 2}), and the "Not opened by anyone yet" group must come after every opened tool`);
    const rho = (h.match(/<li data-usage-rho="4">[\s\S]*?<\/li>/) || [''])[0].replace(/<[^>]+>/g, '');
    is(rho.includes('(3 students)') && rho.includes('skills got \u03c1 = 0.50, n = 3: a moderate link, more minutes with more progress') && rho.includes('steps done \u03c1 = 1.00, n = 3: a strong link') && rho.includes('activities done \u03c1 = 0.50, n = 3'),
      `Period 4's line: "${rho}" (want minutes 30, 5, 15 against skills 5, 2, 1 -> 0.50, steps 10, 4, 7 -> 1.00, activities 2, 1, 0 -> 0.50, n = 3)`);
    const order = ['Ana', 'Dee', 'Ben'].map(n => h.indexOf('<td class="tg-name" title="' + (n === 'Ana' ? 'Ana &lt;b&gt;x&lt;/b&gt;' : n) + '"'));
    is(order.every(i => i > 0) && order[0] < order[1] && order[1] < order[2] && h.includes('>30 min<') && h.includes('>15 min<') && h.includes('>5 min<') && h.includes('>0 min<'),
      `the minutes table must list Period 4 by minutes, most first (Ana 30, Dee 15, Ben 5), and Cy at 0 min: positions ${JSON.stringify(order)}`);
    is(!h.includes('<b>x</b>') && !h.includes('<i>7') && h.includes('Ana &lt;b&gt;x&lt;/b&gt;') && h.includes('Period &lt;i&gt;7') && !/data-usage-rho="[^"]*</.test(h) && !h.includes('>Teacher<'),
      'a student-written name or period reached the view unescaped, or the teacher\'s own row is drawn');
  } catch (e) { flag('renderTeacherUsage could not run: ' + e.message); }
  if (cases !== 61) flag(`ran ${cases} cases, pinned 61`);
  if (!bad) ok(`1fu: the writer run for real in ${cases} cases: three opens make no write until the ${FLUSH_MS / 1000} s timer, then ONE { name, email, toolOpens: increment()s } merge-write to the student's own doc; nothing for the console, the teacher, the dev bypass, a signed-out visitor, a locked preview or Module Review, or 10 malformed ids; a switch of student drops the pending counts; Journey opens counted once each by slug; a floating tool counted on its open, never its close; Sign out sends what is pending; the Tuning Simulator leaves once its write is answered (a cap, at once offline), the cards answer after its wait and after a restore from the back-forward cache; ${cardTally ? `${cardTally.song + cardTally.practice} practice cards (${cardTally.song} whole songs) counted once by kind, ${cardTally.none} other activities never` : ''}; ${calls.length} countToolOpen calls, every id on the console's list of ${TOOLS.length} (${usageGames.length} games = GAMES_META, ${rowsJ.length} Journey pages); the console keeps 4 of 8 doctored counts and the true steps; ranks, Spearman and the drawn view (the teacher left out, "0 students" last, names escaped) right`);
}

/* ═════════════════════════════════════════════════════════════════
   1gl. THE TODAY PAGE AND WHICH TAB AN ACTIVITY OPENS ON (2026-12-20) — the console opens on Today (teacher-today.js,
   first rail row under In class), and a CURRENT activity (placed, not Hidden, not archived or deleted, and dated today,
   ticked Keep in Today, or on the Keep practicing row) opens on its Students tab while every other one keeps opening on
   Settings (Jonathan 2026-12-18, "yes, except for current activities" 2026-12-19). The rule is run here on 11 cases; the page's
   wiring (default view, rail row, part list, no sw.js entry, the one dispatch) and its escaping are pinned from source.
   ═════════════════════════════════════════════════════════════════ */
function checkTodayPage() {
  head('1gl. The Today page is the console\'s opening view; a current activity opens on Students, any other on Settings');
  let bad = 0, cases = 0;
  const flag = m => { err('1gl: ' + m); TALLY.problems++; bad++; };
  const is = (cond, m) => { cases++; if (!cond) flag(m); };
  let core, acts, today, boot, sw;
  try {
    core = readFileSync(join(ROOT, 'teacher-core.js'), 'utf8'); acts = readFileSync(join(ROOT, 'teacher-activities.js'), 'utf8');
    today = readFileSync(join(ROOT, 'teacher-today.js'), 'utf8'); boot = readFileSync(join(ROOT, 'app/boot.js'), 'utf8'); sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  } catch (e) { flag('a source file is unreadable: ' + e.message); return; }
  /* Wiring, from source. */
  is(/\nlet teacherView='today';/.test(core), `teacher-core.js: the console must open on Today ("let teacherView='today';")`);
  const navM = /\nconst TEACHER_NAV=\[([\s\S]*?)\n\];/.exec(core);
  is(!!navM && /group:'In class', items:\[\['today','Today'\],\['activities','Class activities'\]/.test(navM[1]), `TEACHER_NAV's In class group must start ['today','Today'], then ['activities','Class activities']`);
  is(/TEACHER_AUTO_REFRESH_VIEWS=\['today',/.test(core), 'TEACHER_AUTO_REFRESH_VIEWS must list today');
  is(/else if\(teacherView==='today'\) renderTeacherToday\(\{read:true\}\);/.test(core), `renderTeacherBody must draw Today and read the class settings again (else if(teacherView==='today') renderTeacherToday({read:true});)`);
  is(/const want = \(teacherView==='activities' \|\| teacherView==='today' \|\|/.test(core), 'teacherSyncAutoRefresh must refresh Today on its own too');
  is(/TEACHER_TODAY_REFRESH_MS=5\*60000;/.test(core) && /teacherView==='today' \? TEACHER_TODAY_REFRESH_MS : TEACHER_REFRESH_MS/.test(core), 'Today refreshes every 5 minutes, not every minute: left in front all day, a minute timer spends half the free plan\'s 50,000 reads');
  is(/r\.kept && r\.date && r\.date<=today && /.test(today), 'teacherTodayRows: a kept card counts only once its date has arrived');
  is(/const dated=live\.filter\(r=>r\.date===today && !r\.s1\)/.test(today), 'teacherTodayRows: a Semester 1 card dated today is never in a student\'s Today, so not in "Dated today"');
  is(/else if\(teacherView==='responses'\)\{ renderTeacherResponses\(\); teacherWrittenMarkSeen\(\); \}/.test(core), 'renderTeacherBody must mark Written answers seen when it draws them');
  is(/const TEACHER_JS_PARTS = \[[^\]]*'teacher-activities-2\.js', 'teacher-today\.js', 'teacher-find\.js', 'teacher-nav\.js', 'teacher-songs\.js'/.test(boot), `app/boot.js TEACHER_JS_PARTS must load teacher-today.js, teacher-find.js, then teacher-nav.js right after teacher-activities-2.js`);
  is(!/teacher-today\.js/.test(sw), 'sw.js lists teacher-today.js (a console part is never in sw.js)');
  is(/<div class="t-title"[^>]*>Today<\/div>/.test(readFileSync(join(ROOT, 'index.html'), 'utf8')), 'index.html: the static page title must read Today');
  is(!/\bwindow\.open\b|\.set\(|teacherWriteConfig|firebase\.firestore\(\)|\.collection\(/.test(today), 'teacher-today.js must read nothing of its own and write nothing');
  const interp = [...today.matchAll(/\$\{([^}]*)\}/g)].map(m => m[1]);
  const raw = interp.filter(x => /\b(stu\.(name|email|uid)|r\.title|dateLine)\b/.test(x) && !/escHtml|escAttr|slice\(0, ?8\)|teacherPeriodPillHtml/.test(x));
  is(raw.length === 0, 'teacher-today.js puts a student or activity text into markup without escHtml/escAttr: ' + raw.join(' | '));
  /* The rule, run. */
  const pick = name => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(acts); const b = m && jsFunctionBody(acts, name); return b ? acts.slice(m.index, acts.indexOf('{', m.index)) + b : null; };
  const src = [pick('teacherActivityIsCurrent'), pick('teacherActivityOpenTab')];
  if (src.includes(null)) { flag('teacherActivityIsCurrent / teacherActivityOpenTab not found in teacher-activities.js'); return; }
  const TODAY = '2026-12-21';
  const mk = cfgOver => {
    const cfg = Object.assign({ activityDates: {}, keepTodayActivities: {}, activityPins: [], hiddenActivities: {}, archivedActivities: {}, deletedActivities: {}, activityBoard: {}, activityBoardSeeded: true }, cfgOver);
    const c = vm.createContext({ teacherClassConfigLoaded: true, teacherClassConfig: cfg, dayStr: () => TODAY,
      teacherActivityRetired: (id, k) => (k.archivedActivities || {})[id] === true || (k.deletedActivities || {})[id] === true,
      teacherBoardView: k => ({ assigned: { a: true, b: true, c: true, d: true, e: true, f: true, g: true, h: true, s1: true } }),
      caIsSemester1Id: (b, on, id) => id === 's1', teacherActivityPins: k => k.activityPins || [] });
    vm.runInContext(src.join('\n'), c);
    return id => vm.runInContext(`teacherActivityOpenTab(${JSON.stringify(id)})`, c);
  };
  const base = { activityDates: { a: TODAY, b: '2026-12-20', c: '2026-12-22', e: TODAY, f: TODAY, g: TODAY, s1: TODAY }, keepTodayActivities: { d: true, s1: true }, activityPins: ['h'],
    hiddenActivities: { e: true }, archivedActivities: { f: true }, deletedActivities: { g: true } };
  const tab = mk(base);
  is(tab('a') === 'students', `dated today opens on ${tab('a')}, want students`);
  is(tab('b') === 'settings', `dated yesterday opens on ${tab('b')}, want settings`);
  is(tab('c') === 'settings', `dated tomorrow opens on ${tab('c')}, want settings`);
  is(tab('d') === 'students', `kept in Today opens on ${tab('d')}, want students`);
  is(tab('h') === 'students', `on Keep practicing opens on ${tab('h')}, want students`);
  is(tab('e') === 'settings', `Hidden, dated today opens on ${tab('e')}, want settings`);
  is(tab('f') === 'settings' && tab('g') === 'settings', `archived / deleted, dated today open on ${tab('f')} / ${tab('g')}, want settings`);
  is(tab('s1') === 'settings', `a Semester 1 card dated today and kept in Today opens on ${tab('s1')}, want settings (it is never in a student's Today)`);
  is(tab('zz') === 'settings', `a card not on the board opens on ${tab('zz')}, want settings`);
  const tab2 = mk({}); is(tab2('a') === 'settings', 'with nothing dated, kept or pinned every card opens on settings');
  /* The three places that open an activity use the rule, none a bare 'settings'. */
  const bare = [['teacher-activities.js', acts], ['teacher-activities-2.js', readFileSync(join(ROOT, 'teacher-activities-2.js'), 'utf8')], ['teacher-core.js', core]]
    .filter(([, t]) => /if\(id!==activityDetailId\) activityDetailTab='settings'|else if\(id!==activityDetailId\) activityDetailTab='settings'/.test(t)).map(x => x[0]);
  is(!bare.length, `a bare activityDetailTab='settings' on opening another activity is left in ${bare.join(', ')}: use teacherActivityOpenTab(id)`);
  /* The written-answers record, run on the real teacher-today.js: Written answers marks seen only what it DREW (the set picked, the
     students the period shows); an answer in another set or period stays new, an archived student cannot hide a new one, and "Read
     written answers" opens the set with the most new ones. A made-up roster: sets A and B, one answer slot each. */
  try {
    const store = {};
    const wc = vm.createContext({ localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { if (wc.__quota && String(v).length > wc.__quota) throw new Error('quota'); store[k] = String(v); } }, Number, Math, String, Array, Object, Set, JSON,
      SETS: [{ id: 'A' }, { id: 'B' }, { id: 'C', locked: true }], teacherSetId: 'A', teacherStudentsAt: 1, teacherClassConfig: { archived: {} }, allStudentsRaw: [], allStudents: [], viewSet: [],
      setShortResponses: w => [{ key: w.id + '-b-0' }], teacherResponseItemHtml: (stu, sl) => (stu.ans[sl.key] ? '<x>' : ''), setTeacherView: v => { wc.wentTo = v; },
      renderTeacherSetTabs: () => { wc.tabsDrawn.push(wc.teacherSetId); }, tabsDrawn: [] });
    vm.runInContext(today + ';globalThis.__w={teacherWrittenNew,teacherWrittenMarkSeen,teacherTodayGo};', wc);
    const W = wc.__w, st = (uid, ...ks) => ({ uid, ans: Object.fromEntries(ks.map(k => [k, 'x'])) });
    const roster = (arr, at) => { wc.allStudentsRaw = arr; wc.allStudents = arr; wc.teacherStudentsAt = at; };
    const nw = () => { const r = W.teacherWrittenNew(); return `${r.total}/${r.fresh}/${r.first ? 'first' : 'seen'}`; };
    is(nw() === '0/0/first' && !('gc-teacher-written-seen' in store), `before the roster is read: ${nw()} with a record ${'gc-teacher-written-seen' in store ? 'written' : 'not written'}, want 0/0/first and no record (an empty roster must seed nothing)`);
    roster([st('a', 'A-b-0'), st('b', 'A-b-0'), st('c')], 1);
    is(nw() === '2/0/seen' && Array.isArray(JSON.parse(store['gc-teacher-written-seen'])), `the first read of the roster seeds every answer there is as seen: ${nw()}, want 2/0/seen and a list record`);
    W.teacherWrittenMarkSeen(); is(nw() === '2/0/seen', `after Written answers drew set A: ${nw()}, want 2/0/seen`);
    roster([st('a', 'A-b-0'), st('b', 'A-b-0', 'B-b-0'), st('c', 'B-b-0')], 2);
    is(nw() === '4/2/seen', `two new answers in set B: ${nw()}, want 4/2/seen`);
    W.teacherWrittenMarkSeen(); is(nw() === '4/2/seen', `Written answers drew set A again and marked the 2 set-B answers seen: ${nw()}, want 4/2/seen`);
    wc.allStudents = [st('b', 'A-b-0', 'B-b-0')]; wc.teacherSetId = 'B'; W.teacherWrittenMarkSeen();
    is(nw() === '4/1/seen', `a period showing only student b drew set B: ${nw()}, want 4/1/seen (the other period's answer stays new)`);
    wc.allStudents = wc.allStudentsRaw; wc.teacherSetId = 'A'; W.teacherTodayGo('written');
    is(wc.teacherSetId === 'B' && wc.wentTo === 'responses', `"Read written answers" opened set ${wc.teacherSetId} (${wc.wentTo}), want B (the set with the new answer) and the responses view`);
    W.teacherWrittenMarkSeen(); is(nw() === '4/0/seen', `set B drawn for everyone: ${nw()}, want 4/0/seen`);
    wc.teacherClassConfig = { archived: { a: true } }; roster([st('a', 'A-b-0'), st('b', 'A-b-0', 'B-b-0'), st('c', 'B-b-0', 'A-b-0')], 3);
    is(nw() === '4/1/seen', `a student archived (-1 answer) while a new answer arrived (+1): ${nw()}, want 4/1/seen (a plain count says 0 new)`);
    wc.teacherClassConfig = { archived: {} }; store['gc-teacher-written-seen'] = '3'; roster([st('a', 'A-b-0')], 4);
    is(nw() === '1/0/seen' && Array.isArray(JSON.parse(store['gc-teacher-written-seen'])), `an old one-number record is replaced by every answer there is: ${nw()}, want 1/0/seen and a list record`);
    /* The first open after a deploy opens ONE set: the answers in the other sets were read under the old count and must not turn new. */
    delete store['gc-teacher-written-seen']; wc.teacherSetId = 'A'; roster([st('a', 'A-b-0', 'B-b-0'), st('b', 'B-b-0')], 5);
    W.teacherWrittenMarkSeen();
    is(nw() === '3/0/seen', `no record, Written answers opened on set A alone: ${nw()}, want 3/0/seen (set B must not flood as new)`);
    /* Bounded: a student gone from the roster is dropped from the record, the list never passes the cap, a refused write is tried again with only what exists now. */
    store['gc-teacher-written-seen'] = JSON.stringify(['gone|A-b-0', 'a|A-b-0']); W.teacherWrittenMarkSeen();
    is(!/gone\|/.test(store['gc-teacher-written-seen']) && /a\|A-b-0/.test(store['gc-teacher-written-seen']), `the record kept a student who left the roster: ${store['gc-teacher-written-seen']}`);
    store['gc-teacher-written-seen'] = JSON.stringify(Array.from({ length: 30500 }, (_, i) => 'a|old-' + i)); W.teacherWrittenMarkSeen();
    const capped = JSON.parse(store['gc-teacher-written-seen']).length;
    is(capped <= 30000 && capped > 29000, `a record of 30500 answers was kept at ${capped}, want at most 30000`);
    const capList = JSON.parse(store['gc-teacher-written-seen']);
    is(capList.includes('a|A-b-0') && !capList.includes('a|old-0'), `the cap kept the oldest keys and dropped the answer just drawn (has a|A-b-0 ${capList.includes('a|A-b-0')}, has the oldest ${capList.includes('a|old-0')}): want the newest kept, the oldest dropped`);
    /* An empty roster in hand must not prune the record (the roster.size guard in teacherWrittenSave). */
    store['gc-teacher-written-seen'] = JSON.stringify(['gone|A-b-0', 'a|A-b-0']); const keepRoster = [wc.allStudentsRaw, wc.allStudents]; wc.allStudentsRaw = []; wc.allStudents = []; W.teacherWrittenMarkSeen(); [wc.allStudentsRaw, wc.allStudents] = keepRoster;
    is(store['gc-teacher-written-seen'] === JSON.stringify(['gone|A-b-0', 'a|A-b-0']), `an empty roster rewrote the record: ${store['gc-teacher-written-seen']}, want it unchanged`);
    wc.teacherClassConfig = { archived: { s2: true, s3: true, s4: true, s5: true } };
    roster([st('s0', 'A-b-0'), st('s1', 'A-b-0'), st('s2', 'A-b-0'), st('s3', 'A-b-0'), st('s4', 'A-b-0'), st('s5', 'A-b-0')], 6);
    store['gc-teacher-written-seen'] = JSON.stringify(['s0|A-b-0', 's1|A-b-0', 's2|A-b-0', 's3|A-b-0', 's4|A-b-0', 's5|A-b-0']);
    wc.__quota = 40; W.teacherWrittenMarkSeen(); wc.__quota = 0;
    is(JSON.parse(store['gc-teacher-written-seen']).length === 2 && nw() === '2/0/seen', `a full store: the record kept ${JSON.parse(store['gc-teacher-written-seen']).length} entries (want 2, the live answers) and counts ${nw()} (want 2/0/seen)`);
    /* The cache stamp follows the archived count alone (the roster read and the sets unchanged). */
    wc.teacherClassConfig = { archived: {} }; roster([st('s0', 'A-b-0'), st('s1', 'A-b-0')], 7); const before = nw();
    wc.teacherClassConfig = { archived: { s1: true } };
    is(before === '2/0/seen' && nw() === '1/0/seen', `archiving one student with nothing else changed: ${before} then ${nw()}, want 2/0/seen then 1/0/seen`);
    /* "Read written answers" repaints the set tabs and the module picker with the set it opened. */
    wc.teacherClassConfig = { archived: {} }; wc.teacherSetId = 'A'; roster([st('s0', 'A-b-0', 'B-b-0')], 8); W.teacherWrittenMarkSeen();
    roster([st('s0', 'A-b-0', 'B-b-0'), st('s9', 'B-b-0')], 9); wc.tabsDrawn.length = 0; W.teacherTodayGo('written');
    is(wc.teacherSetId === 'B' && wc.tabsDrawn.join() === 'B', `"Read written answers" opened set ${wc.teacherSetId} and drew the set tabs for ${wc.tabsDrawn.join() || 'nobody'}, want B and B`);
    wc.tabsDrawn.length = 0; W.teacherWrittenMarkSeen(); W.teacherTodayGo('written');
    is(wc.tabsDrawn.length === 0, 'with nothing new the set tabs are not redrawn');
    /* A roster read while nobody has written anything still seeds (an empty list): the first answers after it are new, and the note is not the "first" one. */
    delete store['gc-teacher-written-seen']; wc.teacherSetId = 'A'; roster([st('p'), st('q')], 10);
    is(nw() === '0/0/seen' && store['gc-teacher-written-seen'] === '[]', `a roster read with no answers: ${nw()} and record ${store['gc-teacher-written-seen']}, want 0/0/seen and []`);
    roster([st('p', 'A-b-0'), st('q', 'B-b-0')], 11);
    is(nw() === '2/2/seen', `two answers arriving after that seed: ${nw()}, want 2/2/seen (both new)`);
  } catch (e) { flag('the written-answers record could not run: ' + e.message); }
  is(cases === 46, `ran ${cases} cases, pinned 46`);
  if (!bad) ok(`1gl: the console opens on Today (first In class row, auto-refreshed, drawn by renderTeacherBody, loaded after teacher-activities-2.js and in no sw.js list, no write, student text escaped); ${cases} cases run: a current activity (dated today, kept in Today, on Keep practicing) opens on Students, and Hidden, archived, deleted, yesterday, tomorrow, Semester 1 kept, unplaced and nothing-current open on Settings; Written answers marks seen only the set and period it drew (new answers in another set or period stay new, an archived student cannot hide one, "Read written answers" opens the set with the most new)`);
}

/* ═════════════════════════════════════════════════════════════════
   1gm. THE FIND BOX AND THE STUDENT SIDE PANEL (2026-12-20, teacher-find.js) — one box in the console's header finds students,
   activities (#26, a title word, ca-46), songs and console pages, and jumps there; a student's name anywhere but the Students
   roster slides the student's page in as a panel, drawn by the SAME renderer as the full page (renderTeacherStudentDetail(uid,
   host)), not a copy. teacherFindRun runs here on a made-up roster, board and song list (caps, ordering, who is left out, markup
   names, where each result goes); the wiring is pinned from source.
   ═════════════════════════════════════════════════════════════════ */
function checkFindAndPanel() {
  head('1gm. The find box finds students, activities, songs and pages; a name opens the side panel through the full page\'s own renderer');
  let bad = 0, cases = 0;
  const flag = m => { err('1gm: ' + m); TALLY.problems++; bad++; };
  const is = (cond, m) => { cases++; if (!cond) flag(m); };
  const rd = f => readFileSync(join(ROOT, f), 'utf8');
  let find, core, stu, acts, boot, sw, act2, manage;
  try { find = rd('teacher-find.js'); core = rd('teacher-core.js'); stu = rd('teacher-students.js'); acts = rd('teacher-activities.js'); boot = rd('app/boot.js'); sw = rd('sw.js'); act2 = rd('teacher-activities-2.js'); manage = rd('teacher-manage.js'); }
  catch (e) { flag('a source file is unreadable: ' + e.message); return; }
  /* Wiring, from source. */
  is(/'teacher-today\.js', 'teacher-find\.js', 'teacher-nav\.js', 'teacher-songs\.js'/.test(boot), 'app/boot.js TEACHER_JS_PARTS must load teacher-find.js right after teacher-today.js (then teacher-nav.js)');
  is(!/teacher-find\.js/.test(sw), 'sw.js lists teacher-find.js (a console part is never in sw.js)');
  is(/function teacherBuildChrome\(\)\{\n[^\n]*\n  if\(typeof teacherFindBuild==='function'\) teacherFindBuild\(\);/.test(core), 'teacherBuildChrome must build the find box (teacherFindBuild)');
  is(/function renderTeacherStudentDetail\(uid, host\)\{\n  const box=host\|\|document\.getElementById\('t-grid-container'\);/.test(stu) && /const back=host \? '' :/.test(stu) && /if\(!host\) window\.scrollTo\(\{top:0\}\);/.test(stu),
    'renderTeacherStudentDetail(uid, host) must draw into the host, with no way back and no window scroll');
  is(/renderTeacherStudentDetail\(teacherPanelUid, body\)/.test(find) && !/stu-detail-name|stu-section-head/.test(find), "teacher-find.js's panel must call renderTeacherStudentDetail, not copy its markup");
  is(/if\(teacherStudentPanelWanted\(\)\) teacherOpenStudentPanel\(open\.dataset\.uid, open\); else openStudentDetail\(open\.dataset\.uid\);/.test(core), 'a data-open-student click must open the panel unless teacherStudentPanelWanted() says the roster');
  for (const fnName of ['setTeacherView', 'openStudentDetail', 'openActivityDetail']) is(new RegExp(`function ${fnName}\\([^)]*\\)\\{\\n(?:  teacherPanelClose\\(true\\);|[^\\n]*\\n  teacherPanelClose\\(true\\);)`).test(core), `${fnName} must close the side panel first`);
  is((act2.match(/teacherNameLinkHtml\(s\)/g) || []).length === 3 && /teacherNameLinkHtml\(stu, name\)/.test(manage) && /teacherNameLinkHtml\(stu, displayName\)/.test(core),
    'the names on an activity\'s Students tab (its one list, exit-check rows 2; the table went 2026-12-21), Written answers and the Skills grid must be teacherNameLinkHtml links (6 sites)');
  is(!/\.set\(|teacherWriteConfig|\.collection\(|innerHTML\s*=\s*[^;]*\$\{(?![^}]*esc)/.test(find.replace(/innerHTML=html;|list\.innerHTML=''/g, '')), 'teacher-find.js must write nothing and read nothing of its own');
  /* teacherFindRun, run on made-up data. */
  const pick = (src, name) => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(src); const b = m && jsFunctionBody(src, name); return b ? src.slice(m.index, src.indexOf('{', m.index)) + b : null; };
  const matches = pick(acts, 'teacherActivityMatches');
  if (!matches) { flag('teacherActivityMatches not found in teacher-activities.js'); return; }
  const a0 = find.indexOf('const TEACHER_FIND_MAX'), a1 = find.indexOf('const TEACHER_FIND_HEADS');
  const pickFns = ['teacherFindFold', 'teacherFindPages', 'teacherFindGoPage', 'teacherFindStudents', 'teacherFindActivities', 'teacherFindSongs', 'teacherFindPagesFor'];
  const finds = pickFns.map(n => pick(find, n));
  if (a0 < 0 || a1 < a0 || finds.includes(null) || !pick(find, 'teacherFindRun') || !pick(find, 'teacherStudentPanelWanted')) { flag('teacher-find.js: the find functions were not found (renamed? this check went blind)'); return; }
  const calls = [];
  const rows = {};
  const addRow = (id, num, title, o = {}) => { rows[id] = Object.assign({ id, num, title, a: { id }, assigned: true, unit: 4, archived: false, deleted: false, isCheck: false }, o); };
  addRow('ca-46', 26, 'Strum Pattern'); addRow('ca-2', 2, 'Open Chords Intro'); addRow('ca-26', 18, 'Chord Change Drill'); addRow('ca-90', null, 'Old Warmup', { archived: true, assigned: false, unit: null }); addRow('ca-91', 5, 'Gone', { deleted: true });
  for (let i = 0; i < 9; i++) addRow('ca-3' + i, 30 + i, 'Strumming ' + i);
  const ctx = vm.createContext({
    TEACHER_NAV: [{ group: 'In class', items: [['today', 'Today'], ['activities', 'Class activities']] }, { group: 'Manage', items: [['manage', 'Backup', 'backup'], ['games', 'Games on/off']] }],
    allStudentsRaw: [
      { uid: 'u1', name: 'Ana Lopez', email: 'ana@x.test' }, { uid: 'u2', name: 'Banana <b>x</b>', email: 'b@x.test' }, { uid: 'u3', name: 'Ana Arch', email: 'aa@x.test' }, { uid: 'u4', name: 'Teacher Ana', email: 'teach@x.test' },
      ...Array.from({ length: 9 }, (_, i) => ({ uid: 'n' + i, name: 'Nan ' + i, email: 'n' + i + '@x.test' })) ],
    teacherClassConfig: { archived: { u3: true }, songLibrary: {} }, teacherClassConfigLoaded: true,
    teacherPmIsTeacher: s => s.email === 'teach@x.test', teacherStudentPeriod: s => s.uid === 'u1' ? '4' : '',
    teacherActivityListModel: () => ({ rows }), teacherUnitName: n => 'Unit ' + n,
    window: {}, CLASS_ACTIVITIES: [{ id: 's1', title: '"La Bamba" - Ritchie' }, { id: 's2', title: '"La Bamba" - Ritchie' }, { id: 's3', title: '"Wonderwall" - Oasis' }, { id: 't1', title: 'Teacher Tune', teacherOnly: true }, { id: 'c1', title: 'Not a song' }],
    caIsLibraryCard: a => /^s/.test(a.id), teacherActivityTitle: a => a.title,
    openStudentDetail: id => calls.push(['student', id]), openActivityDetail: id => calls.push(['activity', id]), setTeacherView: v => calls.push(['view', v]), teacherManageOpen: k => calls.push(['manage', k]),
    teacherSongsFind: '', teacherViewSongId: null, teacherView: 'today', studentDetailUid: null,
  });
  vm.runInContext('window.CLASS_ACTIVITIES = CLASS_ACTIVITIES;', ctx);
  vm.runInContext([matches, find.slice(a0, a1), ...finds, pick(find, 'teacherFindRun'), pick(find, 'teacherStudentPanelWanted')].join('\n'), ctx);
  const run = q => vm.runInContext(`teacherFindRun(${JSON.stringify(q)})`, ctx);
  const labels = (q, k) => run(q).filter(i => i.kind === k).map(i => i.label);
  is(labels('ana', 'student').join('|') === 'Ana Lopez|Banana <b>x</b>', 'student "ana": ' + JSON.stringify(labels('ana', 'student')) + ' (want Ana Lopez, then Banana; the archived Ana Arch and the teacher left out)');
  is(labels('nan', 'student').length === 6, `student "nan" lists ${labels('nan', 'student').length}, the cap is 6 of 9`);
  is(run('ana').find(i => i.kind === 'student').sub === 'Period 4', 'a student result says its period');
  is(JSON.stringify(labels('#26', 'activity')[0]) === JSON.stringify('#26 · Strum Pattern'), `"#26": ${JSON.stringify(labels('#26', 'activity'))}, want #26 first`);
  is(labels('ca-46', 'activity').length === 1, `"ca-46" gives ${labels('ca-46', 'activity').length} activities, want 1`);
  is(labels('ca-3', 'activity').length === 6, `"ca-3" (a prefix of 10 ids) gives ${labels('ca-3', 'activity').length}, the cap is 6`);
  is(labels('pattern', 'activity').includes('#26 · Strum Pattern') && !labels('gone', 'activity').length, 'a title word finds the activity; a deleted one is never found');
  is(labels('old warmup', 'activity').length === 1 && run('old warmup')[0].sub.includes('Not assigned') && run('old warmup')[0].sub.includes('archived'), 'an archived, unplaced activity is found and says so');
  is(labels('bamba', 'song').length === 1 && labels('tune', 'song').length === 1 && run('tune')[0].sub === 'Teacher-only songs' && !labels('not a', 'song').length, `songs: "bamba" ${labels('bamba', 'song').length} (two cards, one song), "tune" ${labels('tune', 'song').length}, a class card never`);
  is(labels('backup', 'page').join() === 'Backup' && labels('practice min', 'page').join() === 'Practice minutes' && labels('manage', 'page').join() === 'Backup,Games on/off', `pages: backup ${labels('backup', 'page')}, practice min ${labels('practice min', 'page')}, group name "manage" ${labels('manage', 'page')}`);
  is(run('').length === 0 && run('   ').length === 0 && run('zzqxj').length === 0, 'an empty or unmatched box lists nothing');
  is(['#', '# ', ' #  ', '-', '.'].every(q => run(q).length === 0) && run('# 26').length > 0, `a lone "#" (or "-", ".") must list nothing, "# 26" still finds #26: ${['#', '# ', '-', '.'].map(q => run(q).length)}`);
  run('ana')[0].go(); run('ca-46').find(i => i.kind === 'activity').go(); run('backup').find(i => i.kind === 'page').go(); run('minutes').find(i => i.kind === 'page').go(); run('bamba')[0].go(); run('tune')[0].go();
  is(JSON.stringify(calls) === JSON.stringify([['student', 'u1'], ['activity', 'ca-46'], ['manage', 'backup'], ['view', 'minutes'], ['view', 'songs'], ['view', 'tsongs']]), 'where each result goes: ' + JSON.stringify(calls));
  is(vm.runInContext('teacherSongsFind', ctx) === 'La Bamba', `a song jump fills the Songs box with the title only: ${JSON.stringify(vm.runInContext('teacherSongsFind', ctx))}`);
  const wanted = (v, u) => { vm.runInContext(`teacherView=${JSON.stringify(v)}; studentDetailUid=${JSON.stringify(u)};`, ctx); return vm.runInContext('teacherStudentPanelWanted()', ctx); };
  is(wanted('students', null) === false && wanted('students', 'u1') === true && wanted('skills', null) === true && wanted('today', null) === true && wanted('activities', null) === true && wanted('responses', null) === true,
    'the panel opens from every page but the Students roster (the roster opens the full page)');
  /* Every ${...} in the box's markup is escaped or one of five known-safe forms (the box's own list is built into html+=, which the line above does not see). */
  const interpF = [...find.matchAll(/\$\{([^}]*)\}/g)].map(m => m[1]);
  const unsafeF = interpF.filter(x => !/^(escHtml|escAttr)\(/.test(x) && !['TEACHER_FIND_HEADS[it.kind]', "i===teacherFindSel?' on':''", 'i===teacherFindSel', 'i'].includes(x));
  is(unsafeF.length === 0 && interpF.length === 8, `teacher-find.js puts text into markup without escHtml/escAttr: ${unsafeF.join(' | ') || `none, but ${interpF.length} interpolations were seen (pinned 8: the scan went blind or the markup grew)`}`);
  is(/else \{ e\.stopPropagation\(\); e\.target\.blur\(\); \}/.test(find), 'teacher-find.js: Esc in an EMPTY find box must stop there (e.stopPropagation()), or the same key closes the student panel too');
  is(/<aside class="t-stupanel" id="t-stupanel" role="complementary"/.test(find) && !/role="dialog"/.test(find), 'teacher-find.js: the student panel is not modal (it has no focus trap), so it is a complementary landmark, never role="dialog"');
  /* The panel's focus, RUN on a made-up page: a repaint puts focus back on the control that IS the same (its data attributes), never on whatever now
     sits at the same place; a Clear that removes its own row leaves the focus on the panel, not on the next row's Clear; closing returns to the name BUTTON
     (a Skills-grid cell is a td that cannot take focus), else the page's heading. */
  const focusSrc = [find.slice(find.indexOf('function teacherPanelEl()'), find.indexOf('function teacherPanelEl()') + 'function teacherPanelEl(){ return document.getElementById(\'t-stupanel\'); }'.length), pick(find, 'teacherPanelPaint'), find.slice(find.indexOf('const TEACHER_PANEL_FOCUS_KEYS'), find.indexOf('\n', find.indexOf('const TEACHER_PANEL_FOCUS_KEYS'))), pick(find, 'teacherPanelFocusKey'), pick(find, 'teacherPanelFocusFind'), pick(find, 'teacherPanelClose')];
  if (focusSrc.includes(null) || !/const TEACHER_PANEL_FOCUS_KEYS/.test(focusSrc[2])) flag('teacher-find.js: the panel focus functions were not found (renamed? this check went blind)');
  else {
    let active = null;
    const mk = (tag, attrs, text) => { const e = { tagName: tag, attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })), textContent: text || '', tabIndex: 0, focus() { active = e; }, hasAttribute: () => false, setAttribute() {} }; return e; };
    const clear = (id, state) => mk('BUTTON', { 'data-set-activity-clear': '', 'data-uid': 'u1', 'data-id': id, 'data-state': state || 'clear' }, 'Clear');
    const body = { dataset: { uid: 'u1' }, scrollTop: 0, rows: [], contains: x => body.rows.includes(x), querySelectorAll: () => [...body.rows] };
    const panel = { focus() { active = panel; }, classList: { remove() {} } };
    const names = { td: mk('TD', {}, ''), btn: mk('BUTTON', { 'data-open-student': '', 'data-uid': 'u1' }, 'Ana'), h2: Object.assign(mk('H2', {}, "Today's activities"), { tabIndex: -1, setAttribute() { this.tab = true; } }), title: mk('DIV', {}, 'Today') };
    let hasBtn = true, hasHead = true, nextRows = [];
    const fctx = vm.createContext({ teacherPanelUid: 'u1', teacherPanelOpener: null, teacherPanelKeyOn: false, window: { CSS: { escape: x => x } }, CSS: { escape: x => x }, setTimeout: () => 0, teacherFindOpen: () => false, teacherPanelKey: () => {},
      renderTeacherStudentDetail: (uid, host) => { host.rows = nextRows; },
      document: { getElementById: id => id === 't-stupanel' ? panel : id === 't-stupanel-body' ? body : null, get activeElement() { return active; }, contains: x => x === names.btn, removeEventListener() {},
        querySelector: sel => sel.startsWith('button[data-open-student]') ? (hasBtn ? names.btn : null) : sel.startsWith('[data-open-student]') ? names.td : sel.startsWith('#t-grid-container') ? (hasHead ? names.h2 : null) : sel === '.t-title' ? names.title : null } });
    vm.runInContext(focusSrc.join('\n') + ';globalThis.__p={teacherPanelPaint,teacherPanelClose};', fctx);
    const repaint = (focusRow, next) => { body.rows = [clear('a1'), clear('a2'), mk('BUTTON', { 'data-clear-all-blockers': '', 'data-uid': 'u1' }, 'Clear all'), mk('BUTTON', { 'data-ta-goto': 'today' }, 'Today'), mk('SUMMARY', {}, 'Details')]; active = focusRow(body.rows); nextRows = next; fctx.__p.teacherPanelPaint(); return active; };
    const fresh = (...ids) => [...ids.map(i => clear(i)), mk('BUTTON', { 'data-clear-all-blockers': '', 'data-uid': 'u1' }, 'Clear all'), mk('BUTTON', { 'data-ta-goto': 'today' }, 'Today'), mk('SUMMARY', {}, 'Details')];
    let n = fresh('a2'), r = repaint(rows => rows[0], n);
    is(r === panel, `a Clear removed its own row: focus went to ${r === panel ? 'the panel' : (r.attributes.map(a => a.name + '=' + a.value).join(' ') || r.textContent)}, want the panel (never the next row's Clear)`);
    n = fresh('a1', 'a2'); r = repaint(rows => rows[1], n);
    is(r === n[1], 'a repaint with every row still there must keep the focus on the same Clear (a2)');
    n = fresh('a1', 'a2').slice(0, 2); r = repaint(rows => rows[2], n);
    is(r === panel, `the "Clear all" the focus was on is gone: focus went to ${r === panel ? 'the panel' : (r.textContent || 'a control')}, want the panel`);
    n = fresh('a1', 'a2'); r = repaint(rows => rows[4], n);
    is(r === n[4], 'a control with no data attributes (a summary) is found again by its tag and words');
    n = fresh('a1', 'a2'); r = repaint(() => names.btn, n);
    is(r === names.btn, 'focus outside the panel is left alone by a repaint');
    n = fresh('a1', 'a2'); n[0].attributes = n[0].attributes.map(a => a.name === 'data-state' ? { name: a.name, value: 'other' } : a); r = repaint(rows => rows[0], n);
    is(r === n[0], 'a control whose only change is its data-state keeps the focus');
    const closeOn = (o) => { active = null; hasBtn = o.btn; hasHead = o.head; names.h2.tab = false; fctx.teacherPanelUid = 'u1'; fctx.teacherPanelOpener = null; fctx.document.getElementById('t-stupanel'); fctx.__p.teacherPanelClose(); return active; };
    is(closeOn({ btn: true, head: true }) === names.btn, 'closing with the opener gone must focus the same student\'s name BUTTON (not the td of a Skills-grid cell)');
    is(closeOn({ btn: false, head: true }) === names.h2 && names.h2.tab === true, 'closing when the student left the list (a Clear took them off Today\'s "Students falling behind") must focus the page heading');
    is(closeOn({ btn: false, head: false }) === names.title, 'closing with no heading on the page falls back to the page title in the header');
  }
  is(cases === 38, `ran ${cases} cases, pinned 38`);
  if (!bad) ok(`1gm: teacher-find.js is the part after teacher-today.js (in no sw.js list, writes nothing); the panel draws through renderTeacherStudentDetail(uid, host) and every view change closes it; ${cases} cases run: students (name order, period, archived and the teacher left out, cap 6), activities (#26, ca-46 and a prefix, a title word, cap 6, deleted never, archived says so), songs (one per title, teacher-only named), pages (sidebar, Manage section, a page not in the sidebar, group name), empty and unmatched, where each of 6 results goes, the Songs box gets the title alone, the panel opens from every page but the roster`);
}

/* 1gn. The console's left rail fits 1366x657: Students is a folding group of four rows, Practice minutes / Spot checks / Problem reports are
   tabs on the Students page (still views of their own), the units tree shows on Class activities alone, the Written answers row carries a count
   and Trouble spots none (2026-12-21), and a jump from page to page leaves a one-step "Back to <page>" (2026-12-20, A3; teacher-nav.js). The real
   teacherRailView, teacherPageTitle, teacherTroubleSkillRows (still the Trouble spots page's) and teacherNavNoteJump are RUN on made-up data; the smoke measures the rail. */
function checkRailNav() {
  head('1gn. The rail: Students folds with four rows, three views are tabs on it, a count on Written answers only, a one-step Back link');
  let bad = 0, cases = 0;
  const flag = m => { err('1gn: ' + m); TALLY.problems++; bad++; };
  const is = (cond, m) => { cases++; if (!cond) flag(m); };
  const rd = f => readFileSync(join(ROOT, f), 'utf8');
  let core, nav, boot, sw, css;
  try { core = rd('teacher-core.js'); nav = rd('teacher-nav.js'); boot = rd('app/boot.js'); sw = rd('sw.js'); css = rd('styles.css'); }
  catch (e) { flag('a source file is unreadable: ' + e.message); return; }
  /* Wiring, from source. */
  is(/'teacher-find\.js', 'teacher-nav\.js', 'teacher-songs\.js'/.test(boot), 'app/boot.js TEACHER_JS_PARTS must load teacher-nav.js right after teacher-find.js');
  is(!/teacher-nav\.js/.test(sw), 'sw.js lists teacher-nav.js (a console part is never in sw.js)');
  const navM = /\nconst TEACHER_NAV=\[([\s\S]*?)\n\];/.exec(core);
  is(!!navM && /\n  \{group:'Students', fold:'students', items:\[\['students','Students'\],\['skills','Skills grid'\],\['trouble','Trouble spots'\],\['responses','Written answers'\]\]\},/.test(navM[1]),
    `TEACHER_NAV's Students group must be a fold of exactly Students, Skills grid, Trouble spots, Written answers`);
  is(!!navM && !/'minutes'|'spotcheck'|'reports'/.test(navM[1]), 'Practice minutes, Spot checks and Problem reports are tabs, not TEACHER_NAV rows');
  const tabsM = /\nconst TEACHER_STUDENT_TABS=(\[[^\n]*\]);/.exec(core);
  is(!!tabsM && tabsM[1] === `[['students','Students'],['minutes','Practice minutes'],['spotcheck','Spot checks'],['reports','Problem reports']]`, 'TEACHER_STUDENT_TABS must be Students, Practice minutes, Spot checks, Problem reports, in that order');
  is(/let teacherSideStudentsOpen=true;\ntry\{ teacherSideStudentsOpen=localStorage\.getItem\('gc-teacher-side-students'\)!=='0'; \}catch\(e\)\{\}/.test(core) && /students:'gc-teacher-side-students'/.test(core), `the Students fold must start open and be remembered under 'gc-teacher-side-students'`);
  is(/teacherPaintSideTreeShown\(v==='activities'\);/.test(core) && /fb\.hidden=!onActivities/.test(core) && /tree\.hidden=!\(onActivities && teacherSideTreeOpen\)/.test(core), 'applyTeacherViewChrome must show the units tree and its arrow on Class activities alone');
  is(/\.t-side-fold\[hidden\]\{display:none\}/.test(css), 'styles.css: .t-side-fold[hidden] must win over its display:flex');
  is(/b\.dataset\.view===teacherRailView\(v\)/.test(core), 'the rail must light the Students row on a tab view (teacherRailView)');
  is(/\.concat\(TEACHER_STUDENT_TABS\.map/.test(core), 'teacherResumeApply must still accept the tab views');
  const rb = jsFunctionBodyOf(core, 'teacherPaintReportsBadge');
  is(!!rb && /teacherSetNeedsYou\('reports'/.test(rb) && !/querySelector\('#t-side/.test(rb) && /teacherPaintStuTabs/.test(rb), 'teacherPaintReportsBadge must feed the "Needs you" line and the tab, not a rail row that no longer exists');
  is(/teacherNavClickNote\(e\);/.test(core) && /\[data-nav-back\]/.test(core) && /\[data-stu-tab\]/.test(core), 'teacherShellClick must note a rail or tab click before it jumps, and route the back link and the tabs');
  is(/teacherNavRepaint\(\);/.test(core) && (core.match(/teacherNavRepaint\(\);/g) || []).length === 2, 'renderTeacherBody must repaint the tabs, counts and back link on both of its ways out');
  is(/function setTeacherView\(v\)\{\n  teacherPanelClose\(true\);[^\n]*\n  teacherNavNoteJump\(v\);/.test(core) && /function openStudentDetail\(uid\)\{\n  teacherPanelClose\(true\);\n  teacherNavNoteJump\('students'\);/.test(core) && /teacherNavNoteJump\('activities'\);/.test(core), 'setTeacherView, openStudentDetail and openActivityDetail must each note the jump');
  is(!/\.set\(|teacherWriteConfig|\.collection\(|localStorage\.setItem/.test(nav), 'teacher-nav.js must write nothing and read nothing of its own');
  is(/\$\{escHtml\(label\)\}/.test(nav) && /\$\{escHtml\(teacherNavBack\.label\)\}/.test(nav) && /aria-label="\$\{escAttr\(label\)\}/.test(nav), 'teacher-nav.js: the tab labels and the back link\'s page name must go through escHtml/escAttr');
  /* The functions, run. */
  const pick = (src, name) => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(src); const b = m && jsFunctionBody(src, name); return b ? src.slice(m.index, src.indexOf('{', m.index)) + b : null; };
  const fns = [pick(core, 'teacherRailView'), pick(core, 'teacherPageTitle'), pick(core, 'teacherTroubleSkillRows'), pick(nav, 'teacherNavNoteJump')];
  if (fns.includes(null) || !navM || !tabsM) { flag('the rail functions were not found (renamed? this check went blind)'); return; }
  const mkSets = [{ moduleNum: 1, label: 'A', skills: [{ id: 's1', text: 'one' }, { id: 's2', text: 'two' }, { id: 's3', text: 'three' }, { id: 's4', text: 'four' }] }, { moduleNum: 1, label: 'B', skills: [{ id: 's5', text: 'five' }] }];
  const stu = skills => ({ skills });
  const ctx = vm.createContext({ SETS: mkSets, MODULE_MANIFEST: [{ num: 1, name: 'One' }], allStudents: [], teacherView: 'today', studentDetailUid: null, teacherBodyDrawn: true, teacherNavSuppress: false, teacherNavBack: null,
    teacherResumeSnapshot: () => ({ view: ctx.teacherView, uid: ctx.studentDetailUid, y: 40 }) });
  vm.runInContext(`const TEACHER_NAV=[${navM[1]}\n];\nconst TEACHER_STUDENT_TABS=${tabsM[1]};\n` + fns.join('\n'), ctx);
  const rv = v => vm.runInContext(`teacherRailView(${JSON.stringify(v)})`, ctx);
  is(['minutes', 'spotcheck', 'reports', 'students'].every(v => rv(v) === 'students') && ['today', 'skills', 'usage', 'manage', 'trouble'].every(v => rv(v) === v), 'teacherRailView: the three tab views light Students, every other view lights itself');
  const title = v => vm.runInContext(`teacherPageTitle(${JSON.stringify(v)})`, ctx);
  is(title('minutes') === 'Practice minutes' && title('spotcheck') === 'Spot checks' && title('reports') === 'Problem reports' && title('students') === 'Students' && title('responses') === 'Written answers', 'the page title of a tab view is its tab label');
  // 10 students: s1 got by 2 (20%), s2 by 3 (30%), s3 by 4 (40%), s4 nobody started (left out), s5 by 1 (10%).
  const mkStu = (i) => { const k = {}; if (i < 2) k.s1 = 'gotit'; if (i < 3) k.s2 = 'gotit'; if (i < 4) k.s3 = 'gotit'; if (i === 9) k.s5 = 'working'; if (i === 8) k.s5 = 'gotit'; return stu(k); };
  ctx.allStudents = Array.from({ length: 10 }, (_, i) => mkStu(i));
  const rows = vm.runInContext('teacherTroubleSkillRows()', ctx);
  is(rows.map(r => r.pct).join() === '10,20,30,40' && rows.filter(r => r.pct < 40).length === 3, `teacherTroubleSkillRows: percents ${rows.map(r => r.pct)} (want 10,20,30,40; a skill no one started left out), ${rows.filter(r => r.pct < 40).length} under 40% (want 3)`);
  ctx.allStudents = [];
  is(vm.runInContext('teacherTroubleSkillRows()', ctx).length === 0, 'teacherTroubleSkillRows on an empty roster must be empty');
  const jump = (from, uid, to, o = {}) => { ctx.teacherView = from; ctx.studentDetailUid = uid; ctx.teacherNavBack = null; ctx.teacherNavSuppress = !!o.suppress; ctx.teacherBodyDrawn = o.drawn !== false; vm.runInContext(`teacherNavNoteJump(${JSON.stringify(to)})`, ctx); return vm.runInContext('teacherNavBack', ctx); };
  let nb = jump('today', null, 'responses');
  is(!!nb && nb.label === 'Today' && nb.to === 'responses' && nb.snap.y === 40, 'a jump from Today to Written answers must record "Today", the page it led to and the scroll');
  nb = jump('students', 'u1', 'activities'); is(!!nb && nb.label === 'student page', 'a jump away from a student\'s own page is labelled "student page"');
  is(jump('today', null, 'today') === null, 'a "jump" inside one page records nothing (that page has its own Back)');
  is(jump('today', null, 'responses', { suppress: true }) === null, 'a rail or tab click records nothing');
  is(jump('today', null, 'responses', { drawn: false }) === null, 'the first paint of the console records nothing');
  /* A page's own Back button makes no back link; the rail's counts follow a folded group and every repaint of Class activities; a Clear repaints the page behind the panel. */
  const quietSrc = [pick(nav, 'teacherNavBackClear'), pick(nav, 'teacherNavQuiet')];
  if (quietSrc.includes(null)) { flag('teacherNavQuiet / teacherNavBackClear not found in teacher-nav.js'); return; }
  vm.runInContext(quietSrc.join('\n'), ctx);
  ctx.teacherView = 'activities'; ctx.teacherNavBack = { to: 'x' };
  vm.runInContext(`teacherNavQuiet(() => teacherNavNoteJump('students'))`, ctx);
  is(vm.runInContext('teacherNavBack', ctx) === null && vm.runInContext('teacherNavSuppress', ctx) === false, 'teacherNavQuiet must make no back link for the jump it runs, and switch the suppression off after');
  const back = jsFunctionBodyOf(core, 'backToActivitiesList');
  is(!!back && /teacherNavQuiet\(\(\)=>setTeacherView\('songs'\)\)/.test(back) && /teacherNavQuiet\(\(\)=>openStudentDetail\(uid\)\)/.test(back), "backToActivitiesList must run both of its jumps (Songs, a student's page) through teacherNavQuiet");
  const pc = jsFunctionBodyOf(nav, 'teacherPaintRailCounts'), ps = jsFunctionBodyOf(core, 'teacherPaintSideGroup'), rs = jsFunctionBodyOf(core, 'teacherRefreshStudents');
  is(!!pc && !!ps && /teacherPaintRailCounts\(\)/.test(ps), 'the counts must follow each fold or unfold of a group (teacherPaintSideGroup repaints them)');
  /* The counts, RUN on a made-up rail: the heading shows the SUM while folded, says it in words (aria-label) and hides the badge from a reader; at 0 or
     open it gets its plain title and name back (a stale "Show Students: 3 written answers" must not outlive the count). */
  const fc = [pick(nav, 'teacherPaintRailCount'), pick(nav, 'teacherPaintRailCounts'), pick(nav, 'teacherPaintFoldCount')];
  if (fc.includes(null) || !/const TEACHER_RAIL_COUNT_MAX=99;/.test(nav)) flag('the rail count functions were not found in teacher-nav.js (renamed? this check went blind)');
  else {
    const node = (attrs, cls) => { const n = { attrs: Object.assign({}, attrs), kids: [], title: '', textContent: '', className: cls || '', parent: null,
      getAttribute: k => (k in n.attrs ? n.attrs[k] : null), setAttribute: (k, v) => { n.attrs[k] = String(v); }, removeAttribute: k => { delete n.attrs[k]; },
      querySelector: sel => sel === '.t-reports-badge' ? (n.kids.find(x => x.className.includes('t-reports-badge')) || null) : sel === '.t-side-head-name' ? n.nameEl || null : null,
      appendChild: x => { x.parent = n; n.kids.push(x); }, remove: () => { if (n.parent) n.parent.kids = n.parent.kids.filter(x => x !== n); } }; return n; };
    const head = node({ 'aria-expanded': 'false' }); head.nameEl = node({}); head.nameEl.textContent = 'Students';
    const rowR = node({}), rowT = node({}); let written = 3, troublePcts = [10, 20, 50]; rowT.attrs.title = 'old'; rowT.attrs['aria-label'] = 'old'; rowT.appendChild(node({}, 't-reports-badge'));
    const nctx = vm.createContext({ TEACHER_RAIL_COUNT_MAX: 99, document: { querySelector: sel => /side-group-fold="students"/.test(sel) ? head : /data-view="responses"/.test(sel) ? rowR : /data-view="trouble"/.test(sel) ? rowT : null, createElement: () => node({}) },
      teacherWrittenNew: () => ({ fresh: written }), teacherTroubleSkillRows: () => troublePcts.map(pct => ({ pct })) });
    vm.runInContext(fc.join('\n').replace('const TEACHER_RAIL_COUNT_MAX=99;', '') + ';globalThis.__c=teacherPaintRailCounts;', nctx);
    const badgeOf = h => h.kids.find(x => x.className.includes('t-reports-badge'));
    nctx.__c();
    is(!!badgeOf(head) && badgeOf(head).textContent === '3' && badgeOf(head).attrs['aria-hidden'] === 'true' && /3 written answers/.test(head.attrs['aria-label'] || '') && !/skills/.test(head.attrs['aria-label'] || '') && /^Show Students/.test(head.title) && !badgeOf(rowT) && !('aria-label' in rowT.attrs) && !('title' in rowT.attrs),
      `a folded Students heading with 3 written + 3 trouble skills: badge ${badgeOf(head) && badgeOf(head).textContent} (want 3, Written answers only, aria-hidden), Trouble spots row badge ${!!badgeOf(rowT)} (want none; a leftover is cleared), name "${head.attrs['aria-label']}" (want the counts in words), title "${head.title}"`);
    written = 0; troublePcts = [50]; nctx.__c();
    is(!badgeOf(head) && !('aria-label' in head.attrs) && head.title === 'Show Students', `a folded heading with nothing to count: badge ${!!badgeOf(head)}, name ${head.attrs['aria-label']}, title "${head.title}", want no badge, no aria-label and the title "Show Students"`);
    written = 4; troublePcts = [10]; head.attrs['aria-expanded'] = 'true'; nctx.__c();
    is(!badgeOf(head) && !('aria-label' in head.attrs) && head.title === 'Fold Students' && !!badgeOf(rowR) && !badgeOf(rowT), `an open Students group: heading badge ${!!badgeOf(head)}, title "${head.title}", want none and "Fold Students"; Written answers keeps its badge, Trouble spots has none`);
  }
  is(!!rs && /teacherPaintRailCounts\(\);[^\n]*\n  teacherPanelRepaint\(\);/.test(rs), 'teacherRefreshStudents must repaint the rail counts after its render block (Class activities repaints in pieces)');
  const rbc = jsFunctionBodyOf(core, 'teacherRepaintBehindClear'), cfgSrc = rd('teacher-config.js');
  is(!!rbc && /teacherRepaintActivityStudents/.test(rbc) && /renderTeacherToday\(\)/.test(rbc) && (cfgSrc.match(/teacherRepaintBehindClear\(\);/g) || []).length === 2, 'both Clear writers (one, all) must repaint the page behind the student panel: an activity\'s Students part, a student page, Today');
  is(cases === 33, `ran ${cases} cases, pinned 33`);
  if (!bad) ok(`1gn: the Students group is a fold of four rows (open by default, remembered); Practice minutes, Spot checks and Problem reports are TEACHER_STUDENT_TABS on the Students page (rail row stays lit, titles, resume); the units tree shows on Class activities alone; the "Needs you" count no longer needs a rail row; the Back link records one step (${cases} cases run; teacher-nav.js writes nothing)`);
}
const jsFunctionBodyOf = (src, name) => jsFunctionBody(src, name);

/* 1go. Class activities, the 2026-12-21 UI review's Batch C (#6, #8, #9). The Who picker's "Tick all P4": the real teacherWhoBoxesHtml draws one
   button per period, "Untick all" only once everyone under it is ticked, and the real teacherSetActivityStudents is RUN: one write for the whole
   period, every student's cell in both the patch and the base (a cell left out of the base is a tick another console could lose), the copy put back
   when the write fails, one tick still one cell. The Settings tab's three groups and the board's lighter cards are pinned from source; the
   smoke (console-layout-smoke.mjs) clicks them. */
async function checkWhoPeriodAndCards() {
  head('1go. Class activities: a whole period ticked in one checked write, Settings in three groups, a Built card\'s extras behind its menu');
  let bad = 0, cases = 0;
  const flag = m => { err('1go: ' + m); TALLY.problems++; bad++; };
  const is = (cond, m) => { cases++; if (!cond) flag(m); };
  const rd = f => readFileSync(join(ROOT, f), 'utf8');
  let acts, act2, cfgSrc, core, css;
  try { acts = rd('teacher-activities.js'); act2 = rd('teacher-activities-2.js'); cfgSrc = rd('teacher-config.js'); core = rd('teacher-core.js'); css = rd('styles.css'); }
  catch (e) { flag('a source file is unreadable: ' + e.message); return; }
  const one = jsFunctionBodyOf(act2, 'teacherSetActivityStudent'), many = jsFunctionBodyOf(act2, 'teacherSetActivityStudents'), period = jsFunctionBodyOf(act2, 'teacherWhoTickPeriod');
  const boxes = jsFunctionBodyOf(cfgSrc, 'teacherWhoBoxesHtml'), picked = jsFunctionBodyOf(cfgSrc, 'teacherActivityStudents');
  const start = jsFunctionBodyOf(act2, 'teacherWhoSendStart'), put = jsFunctionBodyOf(act2, 'teacherWhoPut'), wholeFn = jsFunctionBodyOf(act2, 'teacherSetActivityWholeClass'), atFn = jsFunctionBodyOf(cfgSrc, 'teacherConfigAt');
  if (!one || !many || !period || !boxes || !picked || !start || !put || !wholeFn || !atFn) { flag('cannot find teacherSetActivityStudent(s), teacherSetActivityWholeClass, teacherWhoSendStart, teacherWhoPut, teacherWhoTickPeriod, teacherWhoBoxesHtml, teacherActivityStudents or teacherConfigAt'); return; }
  const DEL = { del: true }, calls = [], fails = [], held = [];
  const roster = [['a', '4'], ['b', '4'], ['c', '7'], ['d', 'CAS'], ['e', ''], ['z<', '7']].map(([uid, period]) => ({ uid, name: 'Student ' + uid, period }));
  const w = { teacherClassConfig: {}, teacherView: 'other', renderTeacherActivities() {}, ensureDb: async () => {}, firebase: { firestore: { FieldValue: { delete: () => DEL } } }, allStudentsRaw: roster,
    teacherStudentPeriod: s => s.period, escHtml: x => String(x).replace(/</g, '&lt;'), escAttr: x => String(x).replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    teacherWriteConfig: async (patch, base, also) => { calls.push({ patch, base, also }); if (w.__hold) await new Promise(r => held.push(r)); if (w.__fail) throw new Error('offline'); }, teacherConfigSaveFailed: e => { fails.push(String(e && e.message)); } };
  try {
    vm.createContext(w);
    vm.runInContext(`let teacherWhoSends = {};\nfunction teacherWhoSendStart(id, uids)${start}\nfunction teacherWhoPut(id, u, v)${put}\nfunction teacherConfigAt(obj, path)${atFn}\nasync function teacherSetActivityWholeClass(id)${wholeFn}\nfunction teacherSetActivityStudent(id, uid, on)${one}\nasync function teacherSetActivityStudents(id, uids, on)${many}\nfunction teacherWhoTickPeriod(btn)${period}\nfunction teacherActivityStudents(id, cfg)${picked}\nfunction teacherWhoBoxesHtml(a, cfg)${boxes}`, w, { timeout: 2000 });
  } catch (e) { flag('the Who writer or its list does not compile: ' + e.message); return; }
  const who = () => JSON.stringify((w.teacherClassConfig.activityStudents || {})['ca-9'] || null);
  try {
    w.teacherClassConfig = { activityStudents: { 'ca-9': { a: true, c: true } } };
    await w.teacherSetActivityStudents('ca-9', ['a', 'b', 'b', ''], true);
    const c1 = calls[0] || {};
    is(calls.length === 1 && JSON.stringify(c1.patch) === '{"activityStudents":{"ca-9":{"a":true,"b":true}}}', `Tick all: ${calls.length} write(s), patch ${JSON.stringify(c1.patch)}, want one write of a and b`);
    is(c1.base && Object.keys(c1.base).sort().join() === 'activityStudents.ca-9.a,activityStudents.ca-9.b' && c1.base['activityStudents.ca-9.a'] === true && c1.base['activityStudents.ca-9.b'] === undefined,
      `Tick all: the base names ${JSON.stringify(c1.base && Object.keys(c1.base))}, want both students' cells as they were (a ticked, b absent)`);
    is(who() === '{"a":true,"c":true,"b":true}', `Tick all: the console's copy is ${who()}`);
    await w.teacherSetActivityStudents('ca-9', ['a', 'b'], false);
    const c2 = calls[1] || {};
    is(c2.patch && c2.patch.activityStudents['ca-9'].a === DEL && c2.patch.activityStudents['ca-9'].b === DEL && c2.base['activityStudents.ca-9.a'] === true && c2.base['activityStudents.ca-9.b'] === true && who() === '{"c":true}',
      `Untick all: patch ${JSON.stringify(c2.patch)}, copy ${who()}, want a and b deleted, each checked on its true, c left`);
    await w.teacherSetActivityStudent('ca-9', 'd', true);
    is(JSON.stringify((calls[2] || {}).patch) === '{"activityStudents":{"ca-9":{"d":true}}}' && Object.keys(calls[2].base).join() === 'activityStudents.ca-9.d', 'one tick is no longer one checked cell');
    w.__fail = true;
    await w.teacherSetActivityStudents('ca-9', ['c', 'a'], false);
    is(who() === '{"c":true,"d":true}' || who() === '{"d":true,"c":true}', `a failed Untick all left the copy at ${who()}, want c and d ticked as before and a still absent`);
    await w.teacherSetActivityStudents('ca-9', ['a', 'c'], true);
    is(/^\{("c":true,"d":true|"d":true,"c":true)\}$/.test(who()) && fails.length === 2, `a failed Tick all left the copy at ${who()} with ${fails.length} report(s), want c and d only, and one report for each failure`);
    w.__fail = false; const n0 = calls.length;
    await w.teacherSetActivityStudents('ca-9', [], true);
    is(calls.length === n0, 'an empty period still wrote');
    // Quick clicks: a write that shares a student with an unfinished one is sent only when that one has finished; any other goes at once.
    const turn = () => new Promise(r => setTimeout(r, 0)), sent = () => calls.slice(n0).map(c => JSON.stringify(c.patch.activityStudents['ca-9'])).join(' ');
    w.teacherClassConfig = { optionalActivities: { 'ca-9': false } }; w.__hold = true;
    const all = [w.teacherSetActivityStudents('ca-9', ['a', 'b'], true)]; await turn();
    all.push(w.teacherSetActivityStudent('ca-9', 'a', false), w.teacherSetActivityStudent('ca-9', 'c', true)); await turn();
    is(sent() === '{"a":true,"b":true} {"c":true}' && who() === '{"b":true,"c":true}', `Tick all, then at once untick a and tick c: sent ${sent()}, the screen's copy ${who()}; the untick must wait for Tick all, c must not, and both boxes change at once`);
    held.shift()(); await turn(); await turn();
    const u = calls[n0 + 2] || {};
    is(calls.length === n0 + 3 && u.patch.activityStudents['ca-9'].a === DEL && u.base['activityStudents.ca-9.a'] === true && !!u.also, `once Tick all has saved, the untick is sent, checked on what Tick all left (true) and compared whatever the version: ${JSON.stringify(u)}`);
    all.push(w.teacherSetActivityWholeClass('ca-9')); await turn();
    is(calls.length === n0 + 3 && who() === 'null', 'Back to whole class right after an untick on the card must wait for it');
    while (held.length) { held.shift()(); await turn(); await turn(); }
    await Promise.all(all); const wc = calls[n0 + 3] || {};
    is(calls.length === n0 + 4 && wc.patch.activityStudents['ca-9'] === DEL && JSON.stringify(wc.base) === '{"activityStudents.ca-9":{"b":true,"c":true},"optionalActivities.ca-9":false}' && who() === 'null', `Back to whole class is checked on the card's whole list and its Optional flag: ${JSON.stringify(wc)}`);
    // The first click fails while the second waits: the second is checked on what the server still holds, and its box keeps its own value.
    w.teacherClassConfig = {}; w.__fail = true;
    const two = [w.teacherSetActivityStudents('ca-9', ['a', 'b'], true), w.teacherSetActivityStudent('ca-9', 'a', false)]; await turn();
    held.shift()(); await turn(); await turn(); w.__fail = false; const l2 = calls[calls.length - 1];
    is(l2.patch.activityStudents['ca-9'].a === DEL && l2.base['activityStudents.ca-9.a'] === undefined && who() === '{}', `Tick all fails, then the waiting untick: base ${JSON.stringify(l2.base)}, the screen's copy ${who()}`);
    held.shift()(); await Promise.all(two); w.__hold = false;
    // A paint that throws must not leave the click in the line: the next click on that student would wait for good.
    w.teacherClassConfig = {}; w.teacherView = 'activities'; let boom = true; w.renderTeacherActivities = () => { if (boom) { boom = false; throw new Error('paint'); } };
    await w.teacherSetActivityStudent('ca-9', 'a', true); const n1 = calls.length; w.teacherSetActivityStudent('ca-9', 'a', true); await turn();
    is(calls.length === n1 + 1, 'after a repaint that threw, the next click on that student is never sent');
    boom = true; w.teacherClassConfig = { activityStudents: { 'ca-9': { b: true } } };
    await w.teacherSetActivityWholeClass('ca-9'); const n2 = calls.length; w.teacherSetActivityStudent('ca-9', 'b', true); await turn();
    is(calls.length === n2 + 1, 'after Back to whole class met a repaint that threw, the next click on the card is never sent');
    w.teacherView = 'other'; await turn();
    // The settings are read again while Back to whole class waits, with another console's Optional flag: that flag must not count as this screen's own.
    w.teacherClassConfig = {}; w.__hold = true;
    const w3 = [w.teacherSetActivityStudent('ca-9', 'a', true), w.teacherSetActivityWholeClass('ca-9')]; await turn();
    w.teacherClassConfig = { activityStudents: { 'ca-9': { a: true } }, optionalActivities: { 'ca-9': false } };
    held.shift()(); await turn(); await turn(); const l3 = calls[calls.length - 1];
    is('optionalActivities.ca-9' in (l3.base || {}) && l3.base['optionalActivities.ca-9'] === undefined && JSON.stringify(l3.also['optionalActivities.ca-9']) === '[]', `Back to whole class after a read while it waited: base ${JSON.stringify(l3.base)}, also ${JSON.stringify(l3.also)}; another console's Optional flag passes as this screen's own`);
    held.shift()(); await Promise.all(w3); w.__hold = false;
  } catch (e) { flag('the Who writer threw: ' + e.message); }
  try {
    const btns = cfg => [...w.teacherWhoBoxesHtml({ id: 'ca-9' }, cfg).matchAll(/data-who-period data-id="ca-9" data-state="(on|off)">([^<]*)</g)].map(m => m[1] + ':' + m[2]).join('|');
    is(btns({}) === 'on:Tick all P4|on:Tick all P7|on:Tick all CAS|on:Tick all with no period', `nobody ticked: the period buttons are ${btns({})}`);
    const some = btns({ activityStudents: { 'ca-9': { a: true, b: true, c: true } } });
    is(some === 'off:Untick all P4|on:Tick all P7|on:Tick all CAS|on:Tick all with no period', `P4 all ticked, P7 one of two: the period buttons are ${some}`);
    is((w.teacherWhoBoxesHtml({ id: 'ca-9' }, {}).match(/data-who-group/g) || []).length === 4, 'a period group lost its data-who-group (Tick all reads its students from there)');
    let sent = null; w.teacherSetActivityStudents = (id, uids, on) => { sent = [id, uids.join(), on]; };
    w.teacherWhoTickPeriod({ dataset: { id: 'ca-9', state: 'on' }, closest: s => s === '[data-who-group]' ? { querySelectorAll: () => [{ dataset: { uid: 'a' } }, { dataset: { uid: 'b' } }] } : null });
    is(JSON.stringify(sent) === '["ca-9","a,b",true]', `the button sends ${JSON.stringify(sent)}, want the students drawn under its heading`);
    const back = p => /title="Nobody else is ticked[^"]*whole class[^"]*" data-who-period/.test(w.teacherWhoBoxesHtml({ id: 'ca-9' }, { activityStudents: { 'ca-9': p } }));
    is(back({ a: true, b: true }) && !back({ a: true, b: true, c: true }) && !back({ a: true }), 'Untick all on the only ticked period must say it gives the card back to the whole class, and no other button may');
  } catch (e) { flag('the Who list threw: ' + e.message); }
  is(/closest\('\[data-who-period\]'\);\s*if\(whoPeriod\)\{ teacherWhoTickPeriod\(whoPeriod\); return; \}/.test(core), 'the console\'s click listener no longer sends a period button to teacherWhoTickPeriod');
  is(!/(\.t-who-body|\.t-who-group|\[data-who-boxes\])[^{}]*\{[^}]*(max-height|overflow)/.test(css), 'the Who list scrolls inside itself again (max-height / overflow on .t-who-body, [data-who-boxes] or .t-who-group)');
  const settings = acts.slice(acts.indexOf('function teacherActivitySettingsHtml('), acts.indexOf('function teacherSettingsHelpHtml('));
  is(/group\('Release',[\s\S]*group\('Who and where',[\s\S]*\+nameAndRetire\s*\+teacherSettingsHelpHtml\(\)/.test(settings), 'the Settings tab is no longer Release, Who and where, Name and retire, then the one help fold');
  is(/return html\+nameAndRetire\+\(retired\?'':teacherSettingsHelpHtml\(\)\);/.test(settings), 'an unassigned card\'s Settings lost the help fold');
  // The Built card itself, drawn from the real function and the kit's real Rename button: what shows, and what is behind the menu.
  const cardFn = jsFunctionBodyOf(acts, 'teacherBoardBuiltCardHtml'), renameSrc = (/const renameBtn=(a=>.*);\n/.exec(acts) || [])[1];
  const c = { boardEditOpen: {}, activityEditId: null, escHtml: w.escHtml, escAttr: w.escAttr, cfg: {}, teacherActivityTitle: a => a.title, caIsSongCard: a => a.song === true,
    teacherActivityRetired: id => id !== 'live' && id !== 'song', teacherActivityDeleted: id => id === 'gone' };
  try {
    vm.createContext(c);
    vm.runInContext(`function teacherBoardBuiltCardHtml(a, cfg, kit)${cardFn}\nconst renameBtn=${renameSrc};\nfunction draw(a){ return teacherBoardBuiltCardHtml(a, {}, {hidden:{}, optional:{}, pins:[], dates:{}, titleBlock:()=>'', renameBtn, linkBtn:()=>'<i data-copy-activity-link></i>', songBtn:x=>x.song?'<i data-set-song-place></i>':'', moveSelect:()=>'<i data-move-activity></i>'}); }`, c, { timeout: 2000 });
    const sides = (id, extra) => { const [out, inside = ''] = c.draw({ id, title: 'Card', ...extra }).split('data-board-fold-body'); const acts = h => (h.match(/data-(?:rename-activity|copy-activity-link|set-song-place|move-activity|open-activity|board-edit|delete-activity|state="\w+")/g) || []).map(x => x.slice(5)).join(' ');
      return `${acts(out)} | ${/^ hidden/.test(inside) ? 'shut' : 'open'} ${acts(inside)}`; };
    const want = { live: 'move-activity open-activity board-edit | shut rename-activity copy-activity-link state="archive" delete-activity', old: 'state="restore" open-activity board-edit | shut rename-activity copy-activity-link delete-activity', gone: 'state="restore" open-activity board-edit | shut rename-activity copy-activity-link' };
    Object.keys(want).forEach(id => is(sides(id) === want[id], `a Built card (${id}) draws "${sides(id)}", want "${want[id]}"`));
    is(/title="Rename, Copy link, Move to Songs, Archive, Delete"/.test(c.draw({ id: 'song', title: 'Card', song: true })) && / set-song-place /.test(sides('song', { song: true }).split('| shut')[1] || ''), 'a movable song\'s Built card: Move to Songs is not behind the menu, or the menu\'s tooltip does not name it');
    c.activityEditId = 'live'; c.boardEditOpen['built|live'] = true;
    is(sides('live') === 'move-activity open-activity board-edit | open copy-activity-link state="archive" delete-activity', `with its rename box open a Built card draws "${sides('live')}": a second Rename button would wipe what was typed`);
    is(sides('old') === want.old, 'a rename box open on one card hides Rename on another');
  } catch (e) { flag('the Built card could not be drawn: ' + e.message); }
  is(/row\('Sign-in gate', kit\.optSeg\(a\), curModule>=1 && caIsSemester1Id\([^?]*\? 'A Semester 1 card never opens first at sign-in, Required or not\.' : ''\)/.test(settings), 'the Sign-in gate row no longer says that a Semester 1 card never opens first');
  const built = acts.slice(acts.indexOf('function teacherBoardBuiltCardHtml('), acts.indexOf('function teacherBoardForUnitGroups('));
  const fold = built.indexOf('data-board-fold-body${moreOpen?\'\':\' hidden\'}'), first = built.slice(built.indexOf('return `<div class="t-board-card'), fold);
  is(fold > 0 && !/deleteBtn|renameBtn|linkBtn|data-state="archive"/.test(first) && ['renameBtn(a)', 'linkBtn(a)', 'songBtn(a)', 'data-state="archive"', 'deleteBtn('].every(x => built.slice(fold).includes(x)),
    'a Built card shows Rename, Copy link, Archive or Delete outside its "\u22EF" fold, or the fold lost one of them (or is no longer shut by default)');
  is(/if \(diverged \|\| also\) \{/.test(cfgSrc), 'teacherWriteConfig no longer compares the cells of a write that waited (`also`) when the version matches');
  is(cases === 34, `ran ${cases} cases, pinned 34`);
  if (!bad) ok('1go: a whole period is one write, checked on every student\'s cell and put back when it fails; a quick second click on the same student waits for the first; one button per period, Untick only when all are ticked; Settings in three groups with one help fold; a Built card\'s Rename, Copy link, Archive and Delete behind its menu, shut by default, and no Rename while its rename box is open (34 cases)');
}

export { checkConfigWriteGuard, checkRosterSkipsTrainerStub, checkSongPopularity, checkConsoleListReads,
  checkUsageCounts, checkTodayPage, checkFindAndPanel, checkRailNav, checkWhoPeriodAndCards };
