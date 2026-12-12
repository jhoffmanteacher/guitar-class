#!/usr/bin/env node
/* The guest link — config/guest, guestPasses/{uid}, isGuest() and every "|| isGuest()" of firestore.rules, tested against
   the REAL Firestore emulator (2026-12-12). Modelled on tools/song-files-rules-test.mjs and
   tools/sheet-edits-rules-test.mjs; not part of checks.mjs (it needs Java and a few npm packages the repo deliberately
   does not carry). GitHub runs it with the other rules tools on every push to main (.github/workflows/rules.yml).

   What the guest link is: a secret link (?guest=<code>) that lets a visitor without an @seq.org account LOOK at the
   student site. The visitor signs in ANONYMOUSLY and writes its own guestPasses/{uid} { code, at }; isGuest() is true
   while the link is open (config/guest.on, until not passed) and the pass holds config/guest.code. A guest passes only:
   config/class read, songFiles and their pieces read, builtSongs get, builtSongsMeta/list read, sheetEdits get.
   And the month's song download counter (songFilesUsage) is READ-only for a guest, for the server's month only: the
   site's song loader reads it and stops at the same limit as for a student (a device date in another month is refused). Nothing else: a guest never creates or raises the counter (a leaked link must
   not be able to fill the month's count and stop every student's song downloads; the loader skips the raise).
   The cases:
     no pass       an anonymous account with no pass reads none of the guest paths (control: the pass holder does).
     pass          the anonymous owner creates and re-writes its own pass (code = config/guest.code, at = server time,
                   exactly two keys); gets its own; not list, delete, read another's, write another's. Refused: a wrong
                   or old code, an uppercase / 31 / 33 character / non-hex / non-string code, an extra key, a missing
                   key, a client time; a verified gmail (google.com) token, a school account's google token, a 'custom'
                   token, the teacher's token, signed out.
     reads         a guest with a pass: gets config/class, a song file head, lists the song files, gets a piece, gets a
                   built song and the built-songs list, gets a sheet edit.
     counter       a guest READS this month's song download counter (the server's month only: last month's, next month's,
                   last year's, a non-month id and the list are refused, so a wrong device date stops the loader like a
                   student's refused count; a school account still reads any month) but can NOT create, raise (by 1, by 50,000,000, the site's merge + increment)
                   or delete it; each refusal has a school-account control that does the same thing and passes; an
                   anonymous account with no pass reads none; the teacher still resets and deletes it.
     refused       a guest linked to a verified @seq.org address (it keeps an 'anonymous' token, so it is still a guest)
                   cannot touch: progress (own, other's), minutes, the Top 5 board, the live quiz, mic takes, song
                   requests, issue reports, the error log, config/access, config/guest, accessRequests of others, other
                   passes; cannot write song files, pieces, built songs, sheet edits or config/class, nor list built
                   songs or sheet edits. Each gate-only case has a school-account CONTROL that does the same thing.
     link state    the link off, until in the past, a new code, config/guest deleted, on as a string, on missing: an old
                   pass reads nothing at once and a pass cannot be (re)written; until in the future, a hand edit with no
                   until, and a new pass with the new code: reads again.
     tokens        a google.com or custom token with a pass doc planted under its uid reads none of the guest paths; a
                   school account still reads them (its own gate); an @seq.org student cannot read or write config/guest.
     config/guest  the teacher writes exactly { on, code, until, changedAt } (until a timestamp or null; changedAt the
                   server's time); not an extra or a missing key, a wrong type, a non-hex or short or long code, a
                   client time; the teacher reads, lists and deletes it; his email unverified, or on an anonymous token,
                   gets nothing.
     uploader      the song uploader uid (isSongUploader(), read from the rules text) with no pass gains nothing: still
                   reads song files and writes them in the teacher's shape, still no config/class, built songs, sheet
                   edits, the counter or config/guest. STATED LIMIT: the same uid holding the code is a guest like any
                   anonymous account (a case pins that, so nobody is surprised).

   --breaks  runs every case against broken copies of the rules, made in memory from the file given; each break
             must turn at least one case red. Exit 1 if any is not caught. Besides the written breaks it makes, for
             EVERY allow statement that does not name isGuest(), one break with "|| isGuest()" added to its whole
             condition and, for a statement with a shape (an "&&"), one per gate token in it (every isSchool(),
             isTeacher() and pmOwner(<uid>): "(isSchool() || isGuest()) && <shape>", the form a slip usually takes: a
             payload that fails the shape cannot catch it, so a guest case with a VALID shape does), and requires
             each to turn red, so a rule added later is covered without a new break. isSignedIn() gates get the
             whole-condition break only ("isSignedIn() || isGuest()" is the same rule).
   --port N  the emulator's port (default 8089, as the other rules tools).

   Run by hand (the file imports nothing from the repo):
     export JAVA_HOME=~/tools/java/jdk-21.0.13+9-jre/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"
     # in an empty scratch folder (NOT inside the repo):
     npm init -y
     npm i --legacy-peer-deps firebase-tools@15.36.0 @firebase/rules-unit-testing@6.0.0 firebase@10.12.2
     cp <repo>/tools/guest-rules-test.mjs <repo>/firestore.rules .
     # firebase.json:  { "firestore": { "rules": "firestore.rules" }, "emulators": { "firestore": { "port": 8089 }, "ui": { "enabled": false } } }
     npx firebase emulators:exec --only firestore --project demo-gc "node guest-rules-test.mjs firestore.rules --port 8089 --breaks"
   The last line of each part is the summary GitHub prints: "✓ firestore.rules: N passed, 0 failed" and
   "✓ K of K breaks caught". Made-up accounts only. */
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { readFileSync } from 'node:fs';

const ARGV = process.argv.slice(2);
const portAt = ARGV.indexOf('--port');
const which = ARGV.find((a, i) => !a.startsWith('--') && i !== portAt + 1) || 'firestore.rules';
const PORT = (portAt >= 0 && +ARGV[portAt + 1]) || 8089;
const RULES = readFileSync(which, 'utf8');
const TEACHER = 'jhoffman@seq.org';
if (!/function isSchool\(\)/.test(RULES)) { console.log(`\n✗ ${which} has no isSchool() (the school-accounts gate, in firestore.rules since 2026-11-14): 0 passed, 1 failed`); process.exit(1); }
if (!/function isGuest\(\)/.test(RULES)) { console.log(`\n✗ ${which} has no isGuest() (the guest link, in firestore.rules since 2026-12-12): 0 passed, 1 failed`); process.exit(1); }
const UP = (/request\.auth\.uid == '([A-Za-z0-9]+)'/.exec(RULES) || [])[1];
if (!UP) { console.log(`\n✗ ${which}: the song uploader's uid is not in the rules text: 0 passed, 1 failed`); process.exit(1); }

const CODE1 = '0123456789abcdef0123456789abcdef';
const CODE2 = 'fedcba9876543210fedcba9876543210';
const ANON = { firebase: { sign_in_provider: 'anonymous' } };
const GOOGLE = { firebase: { sign_in_provider: 'google.com' } };
const MONTH = new Date().toISOString().slice(0, 7);
const NEXT_MONTH = (() => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
const LAST_YEAR = String(new Date().getUTCFullYear() - 1) + MONTH.slice(4);
const OTHER_MONTH = (() => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
const TODAY = new Date().toISOString().slice(0, 10);
const DAY = 86400000;
const rid = () => Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
/* ISO week ('2026-W47') of a moment, by its UTC date (as tools/song-requests-rules-test.mjs). */
function weekOf(ms) {
  const d = new Date(ms); const day = (d.getUTCDay() + 6) % 7;
  const thu = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + (3 - day) * 86400000;
  const y = new Date(thu).getUTCFullYear();
  return y + '-W' + String(Math.floor((thu - Date.UTC(y, 0, 1)) / 86400000 / 7) + 1).padStart(2, '0');
}

async function suite(rulesText, quiet) {
  let pass = 0, fail = 0, sec = ''; const red = [];
  const t = async (name, p, expect) => {
    let ok, why = '';
    try { await (expect ? assertSucceeds(p()) : assertFails(p())); ok = true; }
    catch (e) { ok = false; why = String(e.message || e).slice(0, 160); }
    if (ok) pass++; else { fail++; red.push(sec + ': ' + name); }
    if (!quiet) { if (!ok) console.log('     ', why); console.log(ok ? '  ✓ ' + name : '  ✗ ' + sec + ': ' + name); }
  };
  const say = s => { sec = s.replace(/^== /, '').replace(/ \(.*$/, ''); if (!quiet) console.log(s); };
  const FV = firebase.firestore.FieldValue;
  const blob = () => firebase.firestore.Blob.fromUint8Array(new Uint8Array(5));

  const env = await initializeTestEnvironment({ projectId: 'demo-gc', firestore: { rules: rulesText, host: '127.0.0.1', port: PORT } });
  await env.clearFirestore();
  const ctx = (uid, token) => env.authenticatedContext(uid, token).firestore();
  const seed = fn => env.withSecurityRulesDisabled(async c => fn(c.firestore()));
  const CFG = over => Object.assign({ on: true, code: CODE1, until: null, changedAt: new Date() }, over || {});
  const setCfg = o => seed(db => o === null ? db.collection('config').doc('guest').delete() : db.collection('config').doc('guest').set(o));
  const setPass = (uid, code) => seed(db => db.collection('guestPasses').doc(uid).set({ code, at: new Date() }));
  const A = (db, c, d) => db.collection(c).doc(d);

  const T = ctx('teacher', { email: TEACHER, email_verified: true });
  const T_FAKE = ctx('teacherFake', { email: TEACHER, email_verified: false });
  const T_ANON = ctx('teacherAnon', { email: TEACHER, email_verified: true, ...ANON });
  const SCH = ctx('schoolA', { email: 'schoola@seq.org', email_verified: true, ...GOOGLE });
  const GMAIL = ctx('gmailV', { email: 'visitor@gmail.com', email_verified: true, ...GOOGLE });
  const CUSTOM = ctx('customV', {});
  const N = env.unauthenticatedContext().firestore();
  const G = ctx('guest1', ANON);             // a visitor's anonymous account
  const G2 = ctx('guest2', ANON);            // has a pass from the start
  const GNOPASS = ctx('guestNoPass', ANON);  // anonymous, never wrote a pass
  /* A guest whose anonymous account was linked to a verified @seq.org Google address: the token keeps 'anonymous' and carries
     the email (isTeacher() and isSchool() refuse it). Control: the same payload from a real school account. */
  const GL = ctx('guestL', { email: 'guestl@seq.org', email_verified: true, ...ANON });
  const SCL = ctx('schoolL', { email: 'schooll@seq.org', email_verified: true, ...GOOGLE });
  const GW = ctx('guestW', { email: 'guestw@seq.org', email_verified: true, ...ANON });
  const SCW = ctx('schoolW', { email: 'schoolw@seq.org', email_verified: true, ...GOOGLE });
  const UPL = ctx(UP, ANON);

  await seed(async db => {
    await db.collection('config').doc('class').set({ configVersion: 1, micSampling: { on: true } });
    await db.collection('config').doc('access').set({ allow: {} });
    await db.collection('config').doc('guest').set(CFG());
    await db.collection('songFiles').doc('seeded').set({ file: 'Test Song.mp3', bytes: 1000, sha256: 'a'.repeat(64), pieces: 1, pieceBytes: 900000, durationSec: 60, state: 'ready', uploadedAt: new Date() });
    await db.collection('songFiles').doc('seeded').collection('pieces').doc('0').set({ i: 0, data: blob() });
    await db.collection('builtSongs').doc('sb-testsong1').set({ v: 1, title: 'Test Song', artist: 'Test', audio: {}, song: {}, savedAt: new Date() });
    await db.collection('builtSongsMeta').doc('list').set({ songs: {}, updatedAt: new Date() });
    await db.collection('sheetEdits').doc('test-sheet').set({ v: 1, url: 'sheets/test.pdf', text: 'Test line', editedAt: new Date() });
    for (const u of ['uidA', 'guestL', 'schoolL', 'guest1']) await db.collection('progress').doc(u).set({ made: 'up' });
    await db.collection('liveQuiz').doc('current').set({ state: 'lobby', sessionId: 's1', qIndex: -1 });
    await db.collection('weekBoard').doc('tag1').set({ week: '2026-W01', period: '4', seconds: 60 });
    await db.collection('minutes').doc('guestW').collection('meta').doc('board').set({ id: '0'.repeat(32) });
    await db.collection('minutes').doc('schoolW').collection('meta').doc('board').set({ id: '2'.repeat(32) });
    await db.collection('micTakesMeta').doc('count').set({ n: 1 });
    await db.collection('accessRequests').doc('someoneElse').set({ name: 'X', email: 'x@gmail.com', at: new Date(), status: 'asked' });
    await db.collection('guestPasses').doc('otherGuest').set({ code: CODE1, at: new Date() });
    await db.collection('songRequests').doc('uidA_2026-W01').set({ uid: 'uidA', week: '2026-W01' });
  });
  await setPass('guest2', CODE1);
  await setPass('guestL', CODE1);
  await setPass('guestW', CODE1);

  /* The paths a guest may read, as [label, op(db)]. */
  const READS = [
    ['config/class get', db => A(db, 'config', 'class').get()],
    ['a song file head get', db => A(db, 'songFiles', 'seeded').get()],
    ['the song files list', db => db.collection('songFiles').get()],
    ['a song file piece get', db => A(db, 'songFiles', 'seeded').collection('pieces').doc('0').get()],
    ['a built song get', db => A(db, 'builtSongs', 'sb-testsong1').get()],
    ['the built songs list doc get', db => A(db, 'builtSongsMeta', 'list').get()],
    ['a sheet edit get', db => A(db, 'sheetEdits', 'test-sheet').get()],
  ];

  say('== no pass: an anonymous account that never wrote a pass reads nothing (control: the pass holder does)');
  for (const [label, op] of READS) await t('control: a guest with a pass reads ' + label, () => op(G2), true);
  for (const [label, op] of READS) await t('an anonymous account with no pass cannot read ' + label, () => op(GNOPASS), false);
  await t('an anonymous account with no pass cannot read config/guest', () => A(GNOPASS, 'config', 'guest').get(), false);
  await t('signed out cannot read config/class', () => A(N, 'config', 'class').get(), false);
  await t('signed out cannot read a song file', () => A(N, 'songFiles', 'seeded').get(), false);

  say('== pass: the anonymous owner writes its own pass, only while the link is open with the right code');
  const P = (db, uid, extra) => A(db, 'guestPasses', uid).set(Object.assign({ code: CODE1, at: FV.serverTimestamp() }, extra || {}));
  await t('a guest creates its own pass with the right code', () => P(G, 'guest1'), true);
  await t('…re-writes it (same code)', () => P(G, 'guest1'), true);
  await t('…updates it (update op, same code)', () => A(G, 'guestPasses', 'guest1').update({ code: CODE1, at: FV.serverTimestamp() }), true);
  await t('…gets its own pass', () => A(G, 'guestPasses', 'guest1').get(), true);
  await t('…and now reads config/class', () => A(G, 'config', 'class').get(), true);
  await t('another guest cannot create a pass under this uid', () => P(G2, 'guest1'), false);
  await t('a guest cannot create a pass under another uid', () => P(G, 'guest9'), false);
  await t('a guest cannot get another guest\'s pass', () => A(G, 'guestPasses', 'otherGuest').get(), false);
  await t('a guest cannot list the passes', () => G.collection('guestPasses').get(), false);
  await t('a guest cannot delete its own pass', () => A(G, 'guestPasses', 'guest1').delete(), false);
  await t('a guest cannot delete another\'s pass', () => A(G, 'guestPasses', 'otherGuest').delete(), false);
  const G3 = ctx('guest3', ANON);
  for (const [label, extra] of [
    ['a wrong code', { code: CODE2 }], ['an uppercase code', { code: CODE1.toUpperCase() }],
    ['a 31-character code', { code: CODE1.slice(1) }], ['a 33-character code', { code: CODE1 + 'a' }],
    ['a non-hex code', { code: 'g'.repeat(32) }], ['a code that is a number', { code: 12345 }], ['a code that is a list', { code: [CODE1] }],
    ['an extra key', { extra: 1 }], ['an extra key "uid"', { uid: 'guest3' }], ['a client time', { at: new Date() }], ['at as a string', { at: 'now' }],
  ]) await t('refused: a pass with ' + label, () => P(G3, 'guest3', extra), false);
  for (const k of ['code', 'at']) await t('refused: a pass with no ' + k, () => { const d = { code: CODE1, at: FV.serverTimestamp() }; delete d[k]; return A(G3, 'guestPasses', 'guest3').set(d); }, false);
  await t('control: the same pass from guest3 with the right shape', () => P(G3, 'guest3'), true);
  await t('refused: a pass update with a wrong code', () => A(G3, 'guestPasses', 'guest3').update({ code: CODE2, at: FV.serverTimestamp() }), false);
  await t('refused: a pass update with an extra key', () => A(G3, 'guestPasses', 'guest3').update({ code: CODE1, at: FV.serverTimestamp(), x: 1 }), false);
  await t('a verified gmail (google.com) token cannot create a pass', () => P(GMAIL, 'gmailV'), false);
  await t('a school account\'s google token cannot create a pass', () => P(SCH, 'schoolA'), false);
  await t('a token with the default provider (custom) cannot create a pass', () => P(CUSTOM, 'customV'), false);
  await t('the teacher\'s token cannot create a pass', () => P(T, 'teacher'), false);
  await t('signed out cannot create a pass', () => P(N, 'nobody'), false);
  await t('a gmail token cannot get a pass under its uid', () => A(GMAIL, 'guestPasses', 'gmailV').get(), false);

  say('== reads: a guest with the pass reads exactly the guest paths');
  for (const [label, op] of READS) await t('a guest reads ' + label, () => op(G), true);
  await t('a guest cannot list built songs (get only)', () => G.collection('builtSongs').get(), false);
  await t('a guest cannot list the sheet edits (get only)', () => G.collection('sheetEdits').get(), false);
  await t('control: a school account cannot list built songs either', () => SCH.collection('builtSongs').get(), false);

  say('== counter: a guest READS the month\'s song download count and never raises it (a school account does both: control)');
  const U = (db, m) => A(db, 'songFilesUsage', m);
  const seedCount = n => seed(db => A(db, 'songFilesUsage', MONTH).set({ bytes: n }));
  await seedCount(1000);
  await t('control: a school account reads the counter', () => U(SCL, MONTH).get(), true);
  await t('a guest reads the counter', () => U(G, MONTH).get(), true);
  /* R3-1: only the server's month. A guest's device date in another month is refused, and the loader stops it ('clock')
     like a student whose count write is refused; the school account keeps reading any month (control). */
  await t('a guest cannot read last month\'s counter (a device date in another month: the loader stops it)', () => U(G, OTHER_MONTH).get(), false);
  await t('a guest cannot read next month\'s counter', () => U(G, NEXT_MONTH).get(), false);
  await t('a guest cannot read the same month of last year', () => U(G, LAST_YEAR).get(), false);
  await t('a guest cannot read a counter id that is not a month', () => U(G, 'total').get(), false);
  await t('control: a school account still reads another month\'s counter (the loader\'s first read of a month)', () => U(SCL, OTHER_MONTH).get(), true);
  await t('a guest cannot list the counters', () => G.collection('songFilesUsage').get(), false);
  await t('an anonymous account with no pass cannot read the counter', () => U(GNOPASS, MONTH).get(), false);
  await t('an anonymous account with no pass cannot list the counters', () => GNOPASS.collection('songFilesUsage').get(), false);
  await t('control: a school account raises it by 1', () => U(SCL, MONTH).set({ bytes: 1001 }), true);
  await t('control: a school account raises it by 50,000,000', () => U(SCL, MONTH).set({ bytes: 50001001 }), true);
  await t('control: the site\'s style of write (merge + increment) passes for a school account', () => U(SCL, MONTH).set({ bytes: FV.increment(10) }, { merge: true }), true);
  await seedCount(1000);
  await t('a guest cannot raise it by 1', () => U(G, MONTH).set({ bytes: 1001 }), false);
  await t('a guest cannot raise it by 50,000,000', () => U(G, MONTH).set({ bytes: 50001000 }), false);
  await t('a guest cannot raise it with the site\'s merge + increment', () => U(G, MONTH).set({ bytes: FV.increment(10) }, { merge: true }), false);
  await t('a guest cannot raise it by 0', () => U(G, MONTH).set({ bytes: 1000 }), false);
  await t('a guest cannot raise it with an update()', () => U(G, MONTH).update({ bytes: 1001 }), false);
  await t('a guest cannot delete it', () => U(G, MONTH).delete(), false);
  await t('a guest who is still linked to an @seq.org address cannot raise it either', () => U(GL, MONTH).set({ bytes: 1001 }), false);
  await t('an anonymous account with no pass cannot raise it', () => U(GNOPASS, MONTH).set({ bytes: 1001 }), false);
  await seed(db => A(db, 'songFilesUsage', MONTH).delete());
  await t('control: a school account creates this month at 1', () => U(SCL, MONTH).set({ bytes: 1 }), true);
  await seed(db => A(db, 'songFilesUsage', MONTH).delete());
  await t('a guest cannot create this month at 1', () => U(G, MONTH).set({ bytes: 1 }), false);
  await t('a guest cannot create this month at 50,000,000', () => U(G, MONTH).set({ bytes: 50000000 }), false);
  await t('a guest cannot create it with the site\'s merge + increment', () => U(G, MONTH).set({ bytes: FV.increment(10) }, { merge: true }), false);
  await t('an anonymous account with no pass cannot create it', () => U(GNOPASS, MONTH).set({ bytes: 1 }), false);
  await t('the teacher still resets the counter to 0', () => U(T, MONTH).set({ bytes: 0 }), true);
  await t('the teacher still deletes the counter', () => U(T, MONTH).delete(), true);

  say('== refused: everything else (a guest linked to an @seq.org address; each case has a school-account control)');
  const reqDoc = (uid) => ({ uid, name: 'Test', email: uid.toLowerCase() + '@seq.org', period: '4', week: weekOf(Date.now()), videoId: 'abcdefghijk',
    url: 'https://www.youtube.com/watch?v=abcdefghijk', lyricsOk: true, topicOk: true, why: '', title: 'Test', createdAt: FV.serverTimestamp(), state: 'asked' });
  const GATE_ONLY = [
    ['write its own progress', (db, uid) => A(db, 'progress', uid).set({ made: 'up2' })],
    ['read its own progress', (db, uid) => A(db, 'progress', uid).get()],
    ['write its practice minutes (a day)', (db, uid) => db.collection('minutes').doc(uid).collection('days').doc(TODAY).set({ seconds: 60 })],
    ['read its practice minutes', (db, uid) => db.collection('minutes').doc(uid).collection('meta').doc('board').get()],
    ['create its Top 5 tag', (db, uid) => db.collection('minutes').doc(uid).collection('meta').doc('board').set({ id: '1'.repeat(32) })],
    ['read the Top 5 board', db => A(db, 'weekBoard', 'tag1').get()],
    ['read the live quiz', db => A(db, 'liveQuiz', 'current').get()],
    ['get its live quiz answer', (db, uid) => db.collection('liveQuiz').doc('current').collection('answers').doc(uid).get()],
    ['create a mic take', (db, uid) => A(db, 'micTakes', uid + '-coach').set({ uid })],
    ['read the mic take counter', db => A(db, 'micTakesMeta', 'count').get()],
    ['raise the mic take counter', db => A(db, 'micTakesMeta', 'count').set({ n: FV.increment(1) }, { merge: true })],
    ['file a song request', (db, uid) => A(db, 'songRequests', uid + '_' + weekOf(Date.now())).set(reqDoc(uid))],
    ['file a problem report', (db, uid) => db.collection('issueReports').add({ uid, email: 'x@seq.org', name: 'Test', message: 'Test', location: 'x', moduleNum: 1, setId: null, lang: 'en', userAgent: 'ua', createdAt: new Date() })],
    ['write the error log', db => A(db, 'siteErrors', rid()).set({ kind: 'error', message: 'Test', file: 'x.js', line: 1, col: 1, stack: '', page: 'p', version: 'v', day: TODAY, lang: 'en' })],
  ];
  for (const [label, op] of GATE_ONLY) {
    await t('control: a school account can ' + label, () => op(SCL, 'schoolL'), true);
    await t('a guest cannot ' + label, () => op(GL, 'guestL'), false);
  }
  await t('control: a school account can write to the Top 5 board', () => A(SCW, 'weekBoard', '2'.repeat(32)).set({ week: '2026-W01', period: '4', seconds: 60 }), true);
  await t('a guest cannot write to the Top 5 board (its tag is its own)', () => A(GW, 'weekBoard', '0'.repeat(32)).set({ week: '2026-W01', period: '4', seconds: 60 }), false);
  await t('a guest (no email) cannot write its progress', () => A(G, 'progress', 'guest1').set({ made: 'up2' }), false);
  await t('a guest (no email) cannot read its progress', () => A(G, 'progress', 'guest1').get(), false);
  await t('a guest cannot read another student\'s progress', () => A(GL, 'progress', 'uidA').get(), false);
  await t('a guest cannot write another student\'s progress', () => A(GL, 'progress', 'uidA').set({ made: 'up' }), false);
  await t('a guest cannot read another student\'s practice minutes', () => A(GL, 'minutes', 'uidA').collection('days').doc(TODAY).get(), false);
  await t('a guest cannot read another student\'s song request', () => A(GL, 'songRequests', 'uidA_2026-W01').get(), false);
  await t('a guest cannot read config/access', () => A(GL, 'config', 'access').get(), false);
  await t('a guest cannot write config/access', () => A(GL, 'config', 'access').set({ allow: { guestL: true } }), false);
  await t('a guest cannot read config/guest', () => A(GL, 'config', 'guest').get(), false);
  await t('a guest cannot write config/guest', () => A(GL, 'config', 'guest').set(CFG({ changedAt: FV.serverTimestamp() })), false);
  await t('a guest cannot write config/class', () => A(GL, 'config', 'class').set({ paused: true }), false);
  await t('a guest cannot delete config/class', () => A(GL, 'config', 'class').delete(), false);
  await t('a guest cannot read another account\'s access request', () => A(GL, 'accessRequests', 'someoneElse').get(), false);
  await t('a guest cannot list the access requests', () => GL.collection('accessRequests').get(), false);
  await t('a guest cannot ask to join without a verified address of its own', () => A(G, 'accessRequests', 'guest1').set({ name: '', email: '', at: FV.serverTimestamp(), status: 'asked' }), false);
  await t('a guest cannot read the rankBoard (no rules block)', () => A(GL, 'rankBoard', 'x').get(), false);
  await t('a guest cannot read songDrafts', () => A(GL, 'songDrafts', 'sb-testsong1').get(), false);
  await t('a guest cannot write a song file head', () => A(GL, 'songFiles', 'up-song').set({ file: 'Test.mp3', bytes: 1000, sha256: 'a'.repeat(64), pieces: 1, pieceBytes: 900000, durationSec: 60, state: 'ready', uploadedAt: FV.serverTimestamp() }), false);
  await t('a guest cannot update a song file head', () => A(GL, 'songFiles', 'seeded').update({ state: 'uploading' }), false);
  await t('a guest cannot delete a song file head', () => A(GL, 'songFiles', 'seeded').delete(), false);
  await t('a guest cannot write a piece', () => A(GL, 'songFiles', 'seeded').collection('pieces').doc('1').set({ i: 1, data: blob() }), false);
  await t('a guest cannot delete a piece', () => A(GL, 'songFiles', 'seeded').collection('pieces').doc('0').delete(), false);
  await t('a guest cannot write a built song', () => A(GL, 'builtSongs', 'sb-testsong2').set({ v: 1 }), false);
  await t('a guest cannot write the built songs list', () => A(GL, 'builtSongsMeta', 'list').set({ songs: {}, updatedAt: FV.serverTimestamp() }), false);
  await t('a guest cannot write a draft', () => A(GL, 'songDrafts', 'sb-testsong2').set({ x: 1 }), false);
  await t('a guest cannot write a sheet edit', () => A(GL, 'sheetEdits', 'test-sheet').update({ text: 'Test hacked', editedAt: FV.serverTimestamp() }), false);
  await t('a guest cannot delete a sheet edit', () => A(GL, 'sheetEdits', 'test-sheet').delete(), false);
  await t('a guest cannot read the mic take pile', () => A(GL, 'micTakes', 'uidA-coach').get(), false);
  await t('a guest cannot read the error log', () => GL.collection('siteErrors').get(), false);
  await t('a guest cannot read issue reports', () => GL.collection('issueReports').get(), false);
  await t('a guest cannot list passes (linked guest)', () => GL.collection('guestPasses').get(), false);
  await t('a guest cannot get another pass (linked guest)', () => A(GL, 'guestPasses', 'otherGuest').get(), false);
  /* The writes, deletes and reads the cases above do not try (R1-3 of the 2026-12-12 review: "|| isGuest()" added to any of
     these rules left the whole emulator suite green, only 1dt's text pins saw it). The --breaks run now adds it to EVERY other
     allow statement; these cases are what turns each of those red. Each is refused for a guest whatever its payload. */
  const QA = db => db.collection('liveQuiz').doc('current').collection('answers').doc('guestL');
  await t('a guest cannot delete a student\'s progress', () => A(GL, 'progress', 'uidA').delete(), false);
  await t('a guest cannot delete its own progress', () => A(GL, 'progress', 'guestL').delete(), false);
  await t('a guest cannot allow or decline an access request', () => A(GL, 'accessRequests', 'someoneElse').update({ status: 'allowed' }), false);
  await t('a guest cannot delete an access request', () => A(GL, 'accessRequests', 'someoneElse').delete(), false);
  await t('a guest cannot write the live quiz', () => A(GL, 'liveQuiz', 'current').set({ state: 'open', sessionId: 's2', qIndex: 0 }), false);
  await t('a guest cannot delete the live quiz', () => A(GL, 'liveQuiz', 'current').delete(), false);
  await t('a guest cannot answer the live quiz', () => QA(GL).set({ uid: 'guestL', name: 'Test', sessionId: 's1', qIndex: 0, choice: 1, ms: 100, at: FV.serverTimestamp() }), false);
  /* The gate-level slip "(isSchool() || isGuest()) && <shape>" (R2-3 of the second review): a payload that fails the shape
     catches nothing, so each of these sends a VALID shape from a pass-holding guest, with a control that passes. */
  const answerOf = uid => ({ uid, name: 'Test', sessionId: 's1', qIndex: -1, choice: null, ms: 0, at: FV.serverTimestamp() });
  await t('control: a school account answers the live quiz in the lobby (a valid shape)', () => A(SCL, 'liveQuiz', 'current').collection('answers').doc('schoolL').set(answerOf('schoolL')), true);
  await t('a guest cannot answer the live quiz in the lobby with a valid shape', () => QA(GL).set(answerOf('guestL')), false);
  await t('a guest cannot update its answer either (valid shape)', () => QA(GL).update(answerOf('guestL')), false);
  await seed(db => A(db, 'songRequests', 'guestL_2026-W01').set({ uid: 'guestL', week: '2026-W01', state: 'asked' }));
  await seed(db => A(db, 'songRequests', 'schoolL_2026-W01').set({ uid: 'schoolL', week: '2026-W01', state: 'asked' }));
  await t('control: a school account reads a song request of its own', () => A(SCL, 'songRequests', 'schoolL_2026-W01').get(), true);
  await t('a guest cannot read a song request that carries its own uid', () => A(GL, 'songRequests', 'guestL_2026-W01').get(), false);
  await t('control: the teacher sets a song request to adding', () => A(T, 'songRequests', 'uidA_2026-W01').update({ state: 'adding' }), true);
  await t('a guest cannot set a song request to adding (valid shape)', () => A(GL, 'songRequests', 'guestL_2026-W01').update({ state: 'adding' }), false);
  const BUILT = { v: 1, title: 'Test Song', artist: 'Test Band', savedAt: FV.serverTimestamp(),
    audio: { id: 'sb-test0song1-full', bytes: 5040000, sha256: 'a'.repeat(64), durationSec: 210.5, centsOff: 3.2 },
    song: { bpm: 96, meter: 4, bars: [{ t: 0.512 }, { t: 3.012 }], sections: [{ name: 'Verse', from: 1, to: 2 }], chords: [{ bar: 1, chords: ['G', 'C'] }, { bar: 2, chords: ['D'] }], lyrics: ['Test line one', 'Test line two'] } };
  await t('control: the teacher publishes a built song (this payload)', () => A(T, 'builtSongs', 'sb-guesttest1').set(BUILT), true);
  await t('a guest cannot publish a built song (a full valid payload)', () => A(GL, 'builtSongs', 'sb-guesttest2').set(BUILT), false);
  await t('a guest cannot update a built song (a full valid payload)', () => A(GL, 'builtSongs', 'sb-guesttest1').set(BUILT), false);
  await t('a guest cannot read a live quiz answer', () => QA(GL).get(), false);
  await t('a guest cannot read another student\'s live quiz answer', () => A(GL, 'liveQuiz', 'current').collection('answers').doc('uidA').get(), false);
  await t('a guest cannot delete a live quiz answer', () => A(GL, 'liveQuiz', 'current').collection('answers').doc('uidA').delete(), false);
  await t('a guest cannot write a mic take chunk', () => A(GL, 'micTakes', 'guestL-coach').collection('chunks').doc('0').set({ i: 0, pcm: blob() }), false);
  await t('a guest cannot read a mic take chunk', () => A(GL, 'micTakes', 'uidA-coach').collection('chunks').doc('0').get(), false);
  await t('a guest cannot delete a mic take chunk', () => A(GL, 'micTakes', 'uidA-coach').collection('chunks').doc('0').delete(), false);
  await t('a guest cannot delete a mic take', () => A(GL, 'micTakes', 'uidA-coach').delete(), false);
  await seed(db => A(db, 'micTakesMeta', 'count').delete());
  await t('a guest cannot create the mic take counter', () => A(GL, 'micTakesMeta', 'count').set({ n: 1 }), false);
  await t('control: a school account creates the mic take counter', () => A(SCL, 'micTakesMeta', 'count').set({ n: 1 }), true);
  await t('a guest cannot delete the mic take counter', () => A(GL, 'micTakesMeta', 'count').delete(), false);
  await t('a guest cannot read a student\'s practice minutes day', () => A(GL, 'minutes', 'uidA').collection('days').doc(TODAY).get(), false);
  await t('a guest cannot delete a practice minutes day', () => A(GL, 'minutes', 'uidA').collection('days').doc(TODAY).delete(), false);
  await t('a guest cannot read a practice minutes week', () => A(GL, 'minutes', 'uidA').collection('weeks').doc('2026-W01').get(), false);
  await t('a guest cannot delete a practice minutes week', () => A(GL, 'minutes', 'uidA').collection('weeks').doc('2026-W01').delete(), false);
  await t('a guest cannot write a practice minutes week', () => A(GL, 'minutes', 'guestL').collection('weeks').doc('2026-W01').set({ seconds: 60, goalSeconds: 600, hit: false }), false);
  await t('a guest cannot delete the Top 5 tag doc', () => A(GW, 'minutes', 'guestW').collection('meta').doc('board').delete(), false);
  await t('a guest cannot delete a Top 5 board entry', () => A(GL, 'weekBoard', 'tag1').delete(), false);
  await t('a guest cannot update a song request', () => A(GL, 'songRequests', 'uidA_2026-W01').update({ state: 'done' }), false);
  await t('a guest cannot delete a song request', () => A(GL, 'songRequests', 'uidA_2026-W01').delete(), false);
  await t('a guest cannot delete a built song', () => A(GL, 'builtSongs', 'sb-testsong1').delete(), false);
  await t('a guest cannot delete the built songs list', () => A(GL, 'builtSongsMeta', 'list').delete(), false);
  await t('a guest cannot delete the class settings', () => A(GL, 'config', 'class').delete(), false);
  await t('a guest cannot delete a pass', () => A(GL, 'guestPasses', 'otherGuest').delete(), false);
  await t('a guest cannot delete an error log entry', () => A(GL, 'siteErrors', 'x1').delete(), false);
  await t('a guest cannot delete an issue report', () => A(GL, 'issueReports', 'x1').delete(), false);
  await t('control: a school account still reads config/class', () => A(SCH, 'config', 'class').get(), true);
  await t('control: a school account still gets a song file head', () => A(SCH, 'songFiles', 'seeded').get(), true);
  await t('control: the teacher still reads progress', () => A(T, 'progress', 'uidA').get(), true);

  say('== link state: the link off, ended, a new code, config/guest gone or hand-edited locks an old pass out at once');
  const stateReads = async (label, expectOpen) => {
    for (const [l, op] of [READS[0], READS[1], READS[3], READS[4], READS[5], READS[6]])
      await t(`${label}: a guest with the old pass ${expectOpen ? 'reads' : 'cannot read'} ${l}`, () => op(G2), expectOpen);
    await t(`${label}: a guest with the old pass ${expectOpen ? 'reads' : 'cannot read'} the month's counter`, () => U(G2, MONTH).get(), expectOpen);
    await t(`${label}: its counter write is refused (a guest never has it)`, () => U(G2, MONTH).set({ bytes: 7 }), false);
  };
  await setCfg(CFG({ on: false }));                            await stateReads('the link off', false);
  await setCfg(CFG({ until: new Date(Date.now() - 60000) }));  await stateReads('until a minute ago', false);
  await setCfg(CFG({ until: new Date(Date.now() + DAY) }));    await stateReads('until tomorrow', true);
  await setCfg(CFG({ code: CODE2 }));                          await stateReads('a new code', false);
  await setCfg(null);                                          await stateReads('config/guest deleted', false);
  await setCfg({ on: 'true', code: CODE1, until: null, changedAt: new Date() }); await stateReads('on as a string (a hand edit)', false);
  await setCfg({ code: CODE1, until: null, changedAt: new Date() });             await stateReads('on missing (a hand edit)', false);
  await setCfg(CFG());                                         await stateReads('the link back on', true);
  await setCfg({ on: true, code: CODE1, changedAt: new Date() });                await stateReads('until missing (a hand edit: no end date)', true);
  await setCfg(CFG({ on: false }));
  await t('the link off: a new pass with the right code is refused', () => P(ctx('guest5', ANON), 'guest5'), false);
  await setCfg(CFG({ until: new Date(Date.now() - 60000) }));
  await t('until in the past: a new pass is refused', () => P(ctx('guest5', ANON), 'guest5'), false);
  await t('until in the past: refreshing an existing pass is refused', () => P(G2, 'guest2'), false);
  await setCfg(null);
  await t('no config/guest: a new pass is refused', () => P(ctx('guest5', ANON), 'guest5'), false);
  await setCfg(CFG({ until: new Date(Date.now() + DAY) }));
  await t('until tomorrow: a new pass is written', () => P(ctx('guest5', ANON), 'guest5'), true);
  await setCfg(CFG({ code: CODE2 }));
  await t('a new code: the old code\'s pass write is refused', () => P(G2, 'guest2'), false);
  await t('a new code: the old pass still cannot read config/class', () => A(G2, 'config', 'class').get(), false);
  await t('a new code: a pass with the new code is written', () => P(G2, 'guest2', { code: CODE2 }), true);
  await t('a new code: …and reads config/class', () => A(G2, 'config', 'class').get(), true);
  await t('a new code: guest1 (still on the old code) reads nothing', () => A(G, 'config', 'class').get(), false);
  await setCfg({ on: true, code: 'ABC', until: null, changedAt: new Date() });
  await t('a hand-edited non-hex code in config/guest: a pass with it is refused', () => P(ctx('guest6', ANON), 'guest6', { code: 'ABC' }), false);
  await setCfg(CFG());

  say('== other tokens: a pass doc planted under a google or custom uid, and school accounts');
  await setPass('gmailV', CODE1); await setPass('schoolA', CODE1); await setPass('customV', CODE1);
  for (const [who, db] of [['a verified gmail (google.com) token', GMAIL], ['a custom token', CUSTOM]]) {
    for (const [label, op] of READS) await t(`${who} with a pass planted under its uid cannot read ${label}`, () => op(db), false);
  }
  await t('a verified gmail token cannot get its planted pass', () => A(GMAIL, 'guestPasses', 'gmailV').get(), false);
  await t('control: a school account with a planted pass reads config/class (its own gate)', () => A(SCH, 'config', 'class').get(), true);
  await t('an @seq.org student cannot read config/guest', () => A(SCH, 'config', 'guest').get(), false);
  await t('an @seq.org student cannot write config/guest', () => A(SCH, 'config', 'guest').set(CFG({ changedAt: FV.serverTimestamp() })), false);
  await t('an @seq.org student cannot delete config/guest', () => A(SCH, 'config', 'guest').delete(), false);
  await t('an @seq.org student cannot read a pass', () => A(SCH, 'guestPasses', 'otherGuest').get(), false);
  await t('an @seq.org student cannot list the passes', () => SCH.collection('guestPasses').get(), false);
  await t('an @seq.org student cannot delete a pass', () => A(SCH, 'guestPasses', 'otherGuest').delete(), false);
  await t('signed out cannot read config/guest', () => A(N, 'config', 'guest').get(), false);
  await t('signed out cannot read a pass', () => A(N, 'guestPasses', 'otherGuest').get(), false);
  await t('an anonymous account with the teacher\'s verified email cannot read config/guest', () => A(T_ANON, 'config', 'guest').get(), false);
  await t('an anonymous account with the teacher\'s verified email cannot list the passes', () => T_ANON.collection('guestPasses').get(), false);
  await t('the teacher\'s email unverified cannot read config/guest', () => A(T_FAKE, 'config', 'guest').get(), false);
  await t('the teacher\'s email unverified cannot list the passes', () => T_FAKE.collection('guestPasses').get(), false);
  await t('the teacher\'s email unverified cannot write config/guest', () => A(T_FAKE, 'config', 'guest').set(CFG({ changedAt: FV.serverTimestamp() })), false);

  say('== config/guest: the teacher writes exactly its shape');
  const C = extra => Object.assign({ on: true, code: CODE1, until: null, changedAt: FV.serverTimestamp() }, extra || {});
  await t('the teacher reads config/guest', () => A(T, 'config', 'guest').get(), true);
  await t('the teacher lists the passes', () => T.collection('guestPasses').get(), true);
  await t('the teacher gets a pass', () => A(T, 'guestPasses', 'otherGuest').get(), true);
  await t('the teacher deletes a pass', () => A(T, 'guestPasses', 'otherGuest').delete(), true);
  await t('the teacher cannot write a pass (not anonymous)', () => A(T, 'guestPasses', 'otherGuest').set({ code: CODE1, at: FV.serverTimestamp() }), false);
  await t('the teacher cannot update a pass', () => A(T, 'guestPasses', 'guest2').update({ code: CODE1 }), false);
  await t('the teacher writes config/guest (on, no end date)', () => A(T, 'config', 'guest').set(C()), true);
  await t('…off', () => A(T, 'config', 'guest').set(C({ on: false })), true);
  await t('…with an end date (a timestamp)', () => A(T, 'config', 'guest').set(C({ until: new Date(Date.now() + DAY) })), true);
  await t('…a new code', () => A(T, 'config', 'guest').set(C({ code: CODE2 })), true);
  await t('…an update of two fields (on and changedAt)', () => A(T, 'config', 'guest').update({ on: true, changedAt: FV.serverTimestamp() }), true);
  for (const [label, extra] of [
    ['an extra key', { note: 'x' }], ['on as a string', { on: 'true' }], ['on as a number', { on: 1 }],
    ['an uppercase code', { code: CODE1.toUpperCase() }], ['a 31-character code', { code: CODE1.slice(1) }], ['a 33-character code', { code: CODE1 + '0' }],
    ['a non-hex code', { code: 'z'.repeat(32) }], ['a code that is a number', { code: 1 }], ['until as a string', { until: '2027-01-01' }],
    ['until as a number', { until: 1798761600000 }], ['a client time', { changedAt: new Date() }],
  ]) await t('refused: config/guest with ' + label, () => A(T, 'config', 'guest').set(C(extra)), false);
  for (const k of ['on', 'code', 'until', 'changedAt']) await t('refused: config/guest with no ' + k, () => { const d = C(); delete d[k]; return A(T, 'config', 'guest').set(d); }, false);
  await t('refused: an update that keeps the old changedAt', () => A(T, 'config', 'guest').update({ on: false }), false);
  await t('the teacher deletes config/guest', () => A(T, 'config', 'guest').delete(), true);
  await t('…and writes it again', () => A(T, 'config', 'guest').set(C()), true);

  say('== uploader: the song uploader uid gains nothing from the guest link');
  await t('the uploader still reads a song file head', () => A(UPL, 'songFiles', 'seeded').get(), true);
  await t('the uploader still writes a head in the teacher\'s shape', () => A(UPL, 'songFiles', 'up-song').set({ file: 'Test.mp3', bytes: 1000, sha256: 'a'.repeat(64), pieces: 1, pieceBytes: 900000, durationSec: 60, state: 'ready', uploadedAt: FV.serverTimestamp() }), true);
  for (const [label, op] of [['config/class', db => A(db, 'config', 'class').get()], ['a built song', db => A(db, 'builtSongs', 'sb-testsong1').get()],
    ['the built songs list', db => A(db, 'builtSongsMeta', 'list').get()], ['a sheet edit', db => A(db, 'sheetEdits', 'test-sheet').get()],
    ['the month\'s counter', db => A(db, 'songFilesUsage', MONTH).get()], ['config/guest', db => A(db, 'config', 'guest').get()],
    ['a pass', db => A(db, 'guestPasses', 'guest2').get()], ['the passes list', db => db.collection('guestPasses').get()]])
    await t('the uploader with no pass cannot read ' + label, () => op(UPL), false);
  await t('the uploader with no pass cannot raise the counter', () => U(UPL, MONTH).set({ bytes: 1 }), false);
  await t('the uploader with no pass cannot delete a head', () => A(UPL, 'songFiles', 'seeded').delete(), false);
  await t('the uploader with no pass cannot write config/guest', () => A(UPL, 'config', 'guest').set(C()), false);
  await t('STATED LIMIT: the uploader uid holding the code writes a pass like any anonymous account', () => P(UPL, UP), true);
  await t('…and is then a guest (reads config/class)', () => A(UPL, 'config', 'class').get(), true);
  await t('…but still cannot delete a song file head', () => A(UPL, 'songFiles', 'seeded').delete(), false);
  await t('…and still cannot write a built song', () => A(UPL, 'builtSongs', 'sb-testsong3').set({ v: 1 }), false);
  await env.cleanup();
  return { pass, fail, red };
}

/* Each break: [name, old text, new text, …]. The old text must occur exactly once in the rules file.
   No break drops the exists() of config/guest, the hasAll line of a pass or of config/guest, or "code is string" of a pass: each is a
   mutant the rules cannot tell apart (get() of a missing document, .matches() or == on a missing field, and hasOnly plus the
   by-name checks below them are evaluation errors, which deny either way). */
const GUEST_FN = "          && request.auth.token.firebase.sign_in_provider == 'anonymous'\n          && guestLinkOpen()\n          && exists(/databases/$(database)/documents/guestPasses/$(request.auth.uid))\n          && get(/databases/$(database)/documents/guestPasses/$(request.auth.uid)).data.get('code', '') == guestCfg().get('code', 'none');";
const PASS_RULE = "      allow create, update: if request.auth != null\n            && request.auth.uid == userId\n            && request.auth.token.firebase.sign_in_provider == 'anonymous'\n";
const PASS_GET = "      allow get: if request.auth != null\n            && request.auth.uid == userId\n            && request.auth.token.firebase.sign_in_provider == 'anonymous';";
const CFG_RULE = "      allow create, update: if isTeacher()\n            && request.resource.data.keys().hasOnly(['on', 'code', 'until', 'changedAt'])\n";
const BREAKS = [
  /* isGuest() and the link state */
  ['isGuest() takes any sign-in method', "          && request.auth.token.firebase.sign_in_provider == 'anonymous'\n          && guestLinkOpen()\n          && exists(", "          && guestLinkOpen()\n          && exists("],
  ['isGuest() ignores whether the link is open', "          && guestLinkOpen()\n          && exists(/databases/$(database)/documents/guestPasses/$(request.auth.uid))\n", "          && exists(/databases/$(database)/documents/guestPasses/$(request.auth.uid))\n"],
  ['isGuest() takes any pass code', ".data.get('code', '') == guestCfg().get('code', 'none');", ".data.get('code', '') != '';"],
  ['isGuest() needs no pass at all', GUEST_FN, "          && request.auth.token.firebase.sign_in_provider == 'anonymous'\n          && guestLinkOpen();"],
  ['the link ignores on', "          && guestCfg().get('on', false) == true\n", ''],
  ['the link takes an on that is not exactly true', "guestCfg().get('on', false) == true", "guestCfg().get('on', false) != false"],
  ['the link ignores until', "(guestCfg().get('until', null) == null || request.time < guestCfg().get('until', null))", 'true'],
  ['the link stays open only after until', "request.time < guestCfg().get('until', null))", "request.time > guestCfg().get('until', null))"],
  /* the pass rules */
  ['a pass is written with the link off or ended', "            && request.resource.data.at == request.time\n            && guestLinkOpen()\n", "            && request.resource.data.at == request.time\n"],
  ['a pass is written with any code', "            && guestLinkOpen()\n            && request.resource.data.code == guestCfg().get('code', 'none');", "            && guestLinkOpen();"],
  ['a pass is written by any sign-in method', PASS_RULE, "      allow create, update: if request.auth != null\n            && request.auth.uid == userId\n"],
  ['a pass is written for any uid', PASS_RULE, "      allow create, update: if request.auth != null\n            && request.auth.token.firebase.sign_in_provider == 'anonymous'\n"],
  ['a pass takes an extra key', "hasOnly(['code', 'at'])", "hasOnly(['code', 'at', 'uid'])"],
  ['a pass takes a client time', "            && request.resource.data.at == request.time\n            && guestLinkOpen()", "            && guestLinkOpen()"],
  ['a pass code need not be hex', "            && request.resource.data.code.matches('^[0-9a-f]{32}$')\n            && request.resource.data.at", "            && request.resource.data.at"],
  ['any signed-in account gets any pass', PASS_GET, "      allow get: if request.auth != null;"],
  ['a gmail account gets its pass', PASS_GET, "      allow get: if request.auth != null\n            && request.auth.uid == userId;"],
  ['any signed-in account lists the passes', PASS_GET + "\n      allow read, delete: if isTeacher();", PASS_GET + "\n      allow read: if isSignedIn();\n      allow delete: if isTeacher();"],
  ['a guest deletes its own pass', PASS_GET + "\n      allow read, delete: if isTeacher();", PASS_GET + "\n      allow read: if isTeacher();\n      allow delete: if request.auth != null && request.auth.uid == userId;"],
  ['the teacher may not read the passes (a tightening must show too)', PASS_GET + "\n      allow read, delete: if isTeacher();", PASS_GET + "\n      allow delete: if isTeacher();"],
  /* config/guest */
  ['school accounts read config/guest', "    match /config/guest {\n      allow read, delete: if isTeacher();", "    match /config/guest {\n      allow read: if isSchool();\n      allow delete: if isTeacher();"],
  ['school accounts write config/guest', CFG_RULE, "      allow create, update: if isSchool()\n            && request.resource.data.keys().hasOnly(['on', 'code', 'until', 'changedAt'])\n"],
  ['config/guest takes an extra key', "hasOnly(['on', 'code', 'until', 'changedAt'])", "hasOnly(['on', 'code', 'until', 'changedAt', 'note'])"],
  ['config/guest on may be anything', "            && request.resource.data.on is bool\n", ''],
  ['config/guest code may be anything', "            && request.resource.data.code is string\n            && request.resource.data.code.matches('^[0-9a-f]{32}$')\n            && (request.resource.data.until", "            && request.resource.data.code is string\n            && (request.resource.data.until"],
  ['config/guest until may be anything', "(request.resource.data.until == null || request.resource.data.until is timestamp)", 'true'],
  ['config/guest takes a client time', "request.resource.data.changedAt == request.time;", 'true;'],
  ['the teacher may not write config/guest (a tightening must show too)', CFG_RULE, "      allow create, update: if false\n            && request.resource.data.keys().hasOnly(['on', 'code', 'until', 'changedAt'])\n"],
  /* "|| isGuest()" added where it must never be */
  ['a guest writes its progress', "      allow read, write: if isSchool() && request.auth.uid == userId;", "      allow read, write: if (isSchool() || isGuest()) && request.auth.uid == userId;"],
  ['a guest passes the minutes owner check', "      return isSchool() && request.auth.uid == userId;", "      return (isSchool() || isGuest()) && request.auth.uid == userId;"],
  ['a guest reads the live quiz', "    match /liveQuiz/current {\n      allow read:  if isSchool();", "    match /liveQuiz/current {\n      allow read:  if isSchool() || isGuest();"],
  ['a guest reads the Top 5 board', "    match /weekBoard/{tag} {\n      allow read: if isSchool();", "    match /weekBoard/{tag} {\n      allow read: if isSchool() || isGuest();"],
  ['a guest reads the mic take counter', "    match /micTakesMeta/count {\n      allow read:   if isSchool();", "    match /micTakesMeta/count {\n      allow read:   if isSchool() || isGuest();"],
  ['a guest files a problem report', "      allow create: if isSchool()\n                    && request.resource.data.uid == request.auth.uid", "      allow create: if (isSchool() || isGuest())\n                    && request.resource.data.uid == request.auth.uid"],
  ['a guest writes the error log', "      allow create: if isSchool()\n            && errorId.matches", "      allow create: if (isSchool() || isGuest())\n            && errorId.matches"],
  ['a guest files a song request', "      allow create: if isSchool()\n            && request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'period'", "      allow create: if (isSchool() || isGuest())\n            && request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'period'"],
  ['a guest creates a mic take', "      allow create, update: if isSchool()\n                            && takeId.matches", "      allow create, update: if (isSchool() || isGuest())\n                            && takeId.matches"],
  ['a guest reads config/access', "    match /config/access {\n      allow read: if isTeacher();", "    match /config/access {\n      allow read: if isTeacher() || isGuest();"],
  ['a guest writes song files', "      allow create, update: if (isTeacher() || isSongUploader())\n            && fileId.matches", "      allow create, update: if (isTeacher() || isSongUploader() || isGuest())\n            && fileId.matches"],
  ['a guest deletes a song file', "    match /songFiles/{fileId} {\n      allow read: if isSchool() || isSongUploader() || isGuest();", "    match /songFiles/{fileId} {\n      allow read: if isSchool() || isSongUploader() || isGuest();\n      allow delete: if isGuest();"],
  ['a guest lists built songs', "      allow get: if isSchool() || isGuest();\n      allow read: if isTeacher();", "      allow get: if isSchool() || isGuest();\n      allow read: if isTeacher() || isGuest();"],
  ['a guest lists sheet edits', "      allow read, delete: if isTeacher();\n      allow get: if isSchool() || isGuest();", "      allow read, delete: if isTeacher() || isGuest();\n      allow get: if isSchool() || isGuest();"],
  ['a guest writes the built songs list', "      allow create, update: if isTeacher()\n            && request.resource.data.keys().hasOnly(['songs', 'updatedAt'])", "      allow create, update: if (isTeacher() || isGuest())\n            && request.resource.data.keys().hasOnly(['songs', 'updatedAt'])"],
  ['any signed-in account gets any access request', "      allow get: if isSignedIn() && request.auth.uid == userId;\n      allow create: if isSignedIn()", "      allow get: if isSignedIn();\n      allow create: if isSignedIn()"],
  /* a guest's own paths dropped (a tightening must show too) */
  ['a guest no longer reads config/class (a tightening must show too)', "      allow read:  if isSchool() || isGuest();\n      allow write: if isTeacher();\n    }\n\n    /* ── OUTSIDE", "      allow read:  if isSchool();\n      allow write: if isTeacher();\n    }\n\n    /* ── OUTSIDE"],
  ['a guest no longer gets a built song (a tightening must show too)', "      allow get: if isSchool() || isGuest();\n      allow read: if isTeacher();", "      allow get: if isSchool();\n      allow read: if isTeacher();"],
  /* the song download counter: a guest READS it and gets nothing else of it (tools/song-files-rules-test.mjs holds the school account's shape) */
  ['a guest no longer reads the counter (a tightening must show too)', "    match /songFilesUsage/{month} {\n      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "    match /songFilesUsage/{month} {\n      allow read: if isSchool();"],
  ['a guest reads any month\'s counter (the month test is dropped)', "      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "      allow read: if isSchool() || isGuest();"],
  ['a guest reads the same month of any year (the year test is dropped)', "      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "      allow read: if isSchool() || (isGuest() && month.matches('^[0-9]{4}-[0-9]{2}$') && int(month[5:7]) == songFilesNow().month());"],
  ['a guest reads any id that begins with this year, the month test is only the year', "      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "      allow read: if isSchool() || (isGuest() && int(month[0:4]) == songFilesNow().year());"],
  ['a guest\'s month test is a precedence slip (the guest alternative escapes it)', "      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "      allow read: if isSchool() || isGuest() || songFilesThisMonth(month);"],
  ['a guest reads the counter, the month test left out of the read for a school account too', "      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "      allow read: if (isSchool() || isGuest()) && songFilesThisMonth(month);"],
  ['any signed-in account reads the counter', "    match /songFilesUsage/{month} {\n      allow read: if isSchool() || (isGuest() && songFilesThisMonth(month));", "    match /songFilesUsage/{month} {\n      allow read: if isSignedIn();"],
  ['a guest creates the counter', "      allow create: if isSchool()\n            && songFilesThisMonth(month)", "      allow create: if (isSchool() || isGuest())\n            && songFilesThisMonth(month)"],
  ['a guest raises the counter', "      allow update: if isSchool()\n            && songFilesThisMonth(month)", "      allow update: if (isSchool() || isGuest())\n            && songFilesThisMonth(month)"],
  ['a guest raises the counter (a precedence slip: "&& month || isGuest()")', "      allow update: if isSchool()\n            && songFilesThisMonth(month)\n", "      allow update: if (isSchool()\n            && songFilesThisMonth(month) || isGuest())\n"],
];

console.log(`== guest-rules-test: ${which} on the emulator at 127.0.0.1:${PORT}`);
const real = await suite(RULES, false);
console.log(`\n${real.fail ? '✗' : '✓'} ${which}: ${real.pass} passed, ${real.fail} failed`);
let missed = 0;
/* One break for EVERY allow statement that does not already name isGuest(): its whole condition becomes "(<cond>) || isGuest()".
   The written breaks above pick rules a person thought of; this makes the same mistake everywhere, so a rule added
   later (a delete, a list, a write nobody wrote a guest case for) is covered with no new break. Comments are skipped; a
   statement is "allow <ops>: if <cond>;" (no ";" inside a condition: 1dt reads the rules the same way). */
function everyGuestWidening(text) {
  const spans = []; for (const m of text.matchAll(/\/\*[\s\S]*?\*\//g)) spans.push([m.index, m.index + m[0].length]);
  const inComment = at => spans.some(([a, b]) => at >= a && at < b);
  const matches = [...text.matchAll(/\bmatch\s+(\/\S+)\s*\{/g)].filter(m => !inComment(m.index));
  const out = [];
  for (const m of text.matchAll(/\ballow\s+([a-z, ]+?)\s*:\s*if\s+([^;]*);/g)) {
    if (inComment(m.index) || /\bisGuest\s*\(/.test(m[2])) continue;
    const at = m.index + m[0].indexOf(m[2], m[0].indexOf('if'));
    const path = (matches.filter(x => x.index < m.index).pop() || [0, '?'])[1];
    const line = text.slice(0, m.index).split('\n').length;
    out.push([`"|| isGuest()" on ${path} ${m[1].replace(/\s+/g, ' ')} (line ${line})`, text.slice(0, at) + '(' + m[2] + ') || isGuest()' + text.slice(at + m[2].length)]);
    /* The same slip on the GATE only: "(isSchool() || isGuest()) && <shape>". A guest payload that fails the shape cannot
       catch it (R2-3 of the second review), so the cases carry a pass-holding guest with a VALID shape. isSignedIn() is
       left out: "isSignedIn() || isGuest()" is the same rule. */
    /* EVERY gate token in the condition gets its own break (R3-2 of the third review): isSchool(), isTeacher() and
       pmOwner(<uid>), so a pmOwner-gated write and an inner student gate ("isTeacher() || (isSchool() && …)") are
       mutated too, not only the first token. */
    if (/&&/.test(m[2])) for (const g of m[2].matchAll(/\b(?:isSchool|isTeacher)\(\)|\bpmOwner\([^()]*\)/g)) {
      const gi = at + g.index;
      out.push([`gate "(${g[0]} || isGuest()) && …" on ${path} ${m[1].replace(/\s+/g, ' ')} (line ${line}, token ${g.index})`, text.slice(0, gi) + '(' + g[0] + ' || isGuest())' + text.slice(gi + g[0].length)]);
    }
  }
  return out;
}

if (ARGV.includes('--breaks')) {
  console.log('\n== broken copies of the rules (each must turn at least one case red)');
  const all = BREAKS.map(([name, ...pairs]) => {
    let broken = RULES, bad = '';
    for (let i = 0; i < pairs.length; i += 2) {
      const n = broken.split(pairs[i]).length - 1;
      if (n !== 1) { bad = `the text to break is found ${n} times (must be 1): ${JSON.stringify(pairs[i].slice(0, 60))}`; break; }
      broken = broken.replace(pairs[i], () => pairs[i + 1]);
    }
    return { name, broken, bad };
  });
  const generated = everyGuestWidening(RULES);
  if (generated.length < 40) { console.log(`  ✗ the generator found ${generated.length} allow statements without isGuest() (the rules have 60 or more: its reader is broken)`); missed++; }
  console.log(`  (${all.length} written breaks, then ${generated.length} generated: "|| isGuest()" added to every other allow statement)`);
  for (const [name, broken] of generated) all.push({ name, broken, bad: '' });
  for (const { name, broken, bad } of all) {
    if (bad) { console.log(`  ✗ ${name}: ${bad}`); missed++; continue; }
    let r;
    try { r = await suite(broken, true); } catch (e) { console.log(`  ✗ ${name}: the broken rules did not load (${String(e.message || e).slice(0, 120)})`); missed++; continue; }
    if (r.fail) console.log(`  ✓ caught: ${name} — ${r.fail} red: ${r.red.slice(0, 3).join(' | ')}${r.red.length > 3 ? ' | …' : ''}`);
    else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
  }
  console.log(`\n${missed ? '✗' : '✓'} ${all.length - missed} of ${all.length} breaks caught`);
}
process.exit(real.fail || missed ? 1 : 0);
