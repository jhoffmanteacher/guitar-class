#!/usr/bin/env node
/* Song files — the songFiles and songFilesUsage blocks of firestore.rules, tested against the REAL Firestore emulator
   (2026-11-14). Modelled on tools/song-requests-rules-test.mjs; not part of checks.mjs (it needs Java and a few npm
   packages the repo deliberately does not carry). GitHub runs it with the other rules tools on every push to main
   (.github/workflows/rules.yml).

   Song recordings behind the sign-in: songFiles/{id} (what the file is) and songFiles/{id}/pieces/{i} (its bytes, at
   most 900,000 a piece), written only by the teacher's console (teacher-songfiles.js) and read by the site
   (app/songfiles.js); songFilesUsage/{YYYY-MM}, the month's count of song downloads, which a signed-in account may only
   create for this month and raise. The cases:
     files       a signed-in account reads a file and its pieces; signed out cannot; a student cannot write, update or
                 delete either; the teacher writes the exact shape the console writes (uploading, then ready), and not:
                 an id with a capital, a space, a slash-free dot or 81 characters; an extra or a missing field; bytes 0,
                 a float, over 36,000,000; a SHA-256 in capitals or 63 long; pieceBytes other than 900,000; pieces one
                 off either way; a length of 0 or over 1,800 s; a state the site does not know; a client time; an
                 account with the teacher's email but email_verified false. The teacher deletes.
     pieces      the teacher writes a piece of 1 and of 900,000 bytes; not 0, not 900,001, not a string; an id that is
                 not its index, an index of 40, an id "abc"; an extra field. A student cannot write or delete one.
     counter     a student creates this month's at 1 and at 50,000,000; not 0, not 50,000,001, not a float, not
                 another month, not a malformed id, not with an extra field; raises it by 1 and by 50,000,000, not by
                 0, not down, not by 50,000,001; cannot delete it; the console's own write (set with merge and
                 FieldValue.increment) passes; the teacher sets it to 0 (Reset), to any month, and deletes it.
     clock       the same rules with request.time replaced by a fixed moment (songFilesNow()), at the edges of a month
                 and of a year (UTC): 2026-11-30 23:59 (2026-11 allowed, 2026-12 refused), 2026-12-01 00:00 (the
                 reverse), 2026-12-31 23:59 and 2027-01-01 00:00 (the year rolls).

     uploader    the song uploader account (isSongUploader(): one ANONYMOUS account pinned by uid, read from the rules text,
                 and by sign_in_provider 'anonymous'; its test token has no email claim): reads a head, lists the files,
                 reads a piece; creates a head in the console's exact shape (uploading, then ready) and a piece of 1 and
                 of 900,000 bytes. Refused: delete a head or a piece; a head with an extra field, pieces off by one or a
                 client time; a piece of 900,001 bytes; any write to songFilesUsage; a read of the counter.
                 Impostors cannot create a head or write a piece the real uploader can (a control proves the payload):
                 the same uid with a password (and an email), as custom, as google.com (verified made-up gmail), with no
                 firebase claim at all (the test decodes the token to prove the claim is absent), another uid that IS
                 anonymous, signed out. Another anonymous uid cannot read a head, read a piece, write a piece or list.
                 "Refused by the gate alone": for builtSongs (create, update, get, list), builtSongsMeta/list (write, read),
                 songDrafts, sheetEdits, minutes/<uid>/days, songRequests, issueReports, micTakes, siteErrors, config/class,
                 config/access, liveQuiz/current and progress/<uid>, the uploader's write uses a payload copied from the
                 repo's own tests, and a control (the teacher, or a school account with the uploader's uid) writes the same
                 payload and succeeds, so only the gate refuses it. The older plain "refused: the uploader writes X" cases
                 stay as a second net (some of their payloads would fail on shape alone). Breaks: `|| isSongUploader()`
                 added to each of those gates must turn a case red.
                 The teacher's head and piece SHAPE refusals run for the uploader too (round 4).
     anonymous   anonymous tokens are never the teacher or a school account (isTeacher()/isSchool() refuse
                 sign_in_provider 'anonymous'): the uploader with a verified @seq.org email, and other anonymous
                 tokens with a school or the teacher's address, are refused; Google tokens with the same addresses
                 are the controls.

   One rules text since 2026-11-14 (paste-2 day): firestore.rules, where only isSchool() accounts read and count; a
   text without isSchool() fails at once (0 passed, 1 failed). The section "who may read" checks a school account, an
   outside account the teacher allowed, an outside account not allowed and an unverified @seq.org address; the last
   two are refused (3 cases; until 2026-11-14 they also ran as "today: allowed" on the older published text).

   --breaks  runs every case against broken copies of the rules, made in memory from the file given; each break
             must turn at least one case red. Exit 1 if any is not caught.
   --port N  the emulator's port (default 8089, as the other rules tools).

   Run by hand (the file imports nothing from the repo):
     export JAVA_HOME=~/tools/java/jdk-21.0.13+9-jre/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"
     # in an empty scratch folder (NOT inside the repo):
     npm init -y
     npm i --legacy-peer-deps firebase-tools@15.36.0 @firebase/rules-unit-testing@6.0.0 firebase@10.12.2
     cp <repo>/tools/song-files-rules-test.mjs <repo>/firestore.rules .
     # firebase.json:  { "firestore": { "rules": "firestore.rules" }, "emulators": { "firestore": { "port": 8089 }, "ui": { "enabled": false } } }
     npx firebase emulators:exec --only firestore --project demo-gc "node song-files-rules-test.mjs firestore.rules --port 8089 --breaks"
   The last line of each part is the summary GitHub prints: "✓ firestore.rules: N passed, 0 failed" and
   "✓ K of K breaks caught". Made-up accounts only. */
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { createMockUserToken } from '@firebase/util';
import { readFileSync } from 'node:fs';

const ARGV = process.argv.slice(2);
const portAt = ARGV.indexOf('--port');
const which = ARGV.find((a, i) => !a.startsWith('--') && i !== portAt + 1) || 'firestore.rules';
const PORT = (portAt >= 0 && +ARGV[portAt + 1]) || 8089;
const RULES = readFileSync(which, 'utf8');
const TEACHER = 'jhoffman@seq.org';
/* One rules text since 2026-11-14: firestore.rules, with isSchool() as the student gate (G). A text without it is refused. */
if (!/function isSchool\(\)/.test(RULES)) { console.log(`\n✗ ${which} has no isSchool() (the school-accounts gate, in firestore.rules since 2026-11-14): 0 passed, 1 failed`); process.exit(1); }
const G = 'isSchool()';
/* The uploader's uid, read from the isSongUploader() body of the file given (never hard-coded; a placeholder today). */
const UP = (RULES.match(/function isSongUploader\(\)\s*\{[\s\S]*?request\.auth\.uid == '([^']+)'/) || [])[1];
if (!UP) { console.log(`\n✗ ${which} has no isSongUploader() with a uid check: 0 passed, 1 failed`); process.exit(1); }
const NOW_FN = 'function songFilesNow() { return request.time; }';
const PIECE = 900000;

/* The month id app/songfiles.js uses: the UTC year and month, 'YYYY-MM'. */
const monthOf = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
const atClock = (rules, iso) => {
  const d = new Date(iso);
  const pin = `function songFilesNow() { return timestamp.date(${d.getUTCFullYear()}, ${d.getUTCMonth() + 1}, ${d.getUTCDate()}) + duration.value(${d.getUTCHours() * 60 + d.getUTCMinutes()}, 'm'); }`;
  return rules.split(NOW_FN).length === 2 ? rules.replace(NOW_FN, () => pin) : null;
};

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
  const Blob = firebase.firestore.Blob;
  const bytes = n => Blob.fromUint8Array(new Uint8Array(n).fill(7));
  /* The shape teacher-songfiles.js writes. */
  const head = (extra) => Object.assign({ file: 'made-up-song-full-120.mp3', bytes: 2 * PIECE + 5, sha256: 'a'.repeat(64),
    pieces: 3, pieceBytes: PIECE, durationSec: 181.5, state: 'ready', uploadedAt: FV.serverTimestamp() }, extra || {});

  {
    const env = await initializeTestEnvironment({ projectId: 'demo-gc', firestore: { rules: rulesText, host: '127.0.0.1', port: PORT } });
    await env.clearFirestore();
    const ctx = (uid, token) => env.authenticatedContext(uid, token).firestore();
    const A = ctx('uidA', { email: 'uida@seq.org', email_verified: true });
    const T = ctx('teacher', { email: TEACHER, email_verified: true });
    const FAKE = ctx('fake', { email: TEACHER, email_verified: false });
    const OUT_OK = ctx('outOk', { email: 'someone@gmail.com', email_verified: true });
    const OUT_NO = ctx('outNo', { email: 'stranger@gmail.com', email_verified: true });
    const UNVER = ctx('unver', { email: 'unver@seq.org', email_verified: false });
    const N = env.unauthenticatedContext().firestore();
    const F = (db, id) => db.collection('songFiles').doc(id);
    const P = (db, id, i) => db.collection('songFiles').doc(id).collection('pieces').doc(String(i));
    const U = (db, m) => db.collection('songFilesUsage').doc(m);
    const S_ = (db, id) => db.collection('builtSongs').doc(id);
    const L_ = db => db.collection('builtSongsMeta').doc('list');
    const M = monthOf(Date.now()), Mprev = monthOf(Date.now() - 40 * 86400000), Mnext = monthOf(Date.now() + 40 * 86400000);
    await env.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      await db.collection('config').doc('access').set({ allow: { outOk: true } });
      await db.collection('songFiles').doc('seeded').set(head({ uploadedAt: new Date() }));
      await db.collection('songFiles').doc('seeded').collection('pieces').doc('0').set({ i: 0, data: bytes(10) });
      await db.collection('songFilesUsage').doc(M).set({ bytes: 1000 });
      await db.collection('progress').doc('otherStudent').set({ made: 'up' });
    });

    say('== files: who may read');
    await t('a school account reads a file', () => F(A, 'seeded').get(), true);
    await t('a school account reads a piece', () => P(A, 'seeded', 0).get(), true);
    await t('a school account lists the files', () => A.collection('songFiles').get(), true);
    await t('a school account reads this month\'s counter', () => U(A, M).get(), true);
    await t('a school account lists the counter collection (the console and the site read one doc; listing is allowed too)', () => A.collection('songFilesUsage').get(), true);
    await t('signed out cannot list the counter collection', () => N.collection('songFilesUsage').get(), false);
    await t('signed out cannot read a file', () => F(N, 'seeded').get(), false);
    await t('signed out cannot read a piece', () => P(N, 'seeded', 0).get(), false);
    await t('signed out cannot read the counter', () => U(N, M).get(), false);
    await t('an outside account the teacher allowed reads a piece', () => P(OUT_OK, 'seeded', 0).get(), true);
    await t('an outside account not allowed cannot read a piece', () => P(OUT_NO, 'seeded', 0).get(), false);
    await t('an unverified @seq.org address cannot read a file', () => F(UNVER, 'seeded').get(), false);
    await t('an outside account not allowed cannot raise the counter', () => U(OUT_NO, M).set({ bytes: FV.increment(5) }, { merge: true }), false);

    say('== files: the teacher writes, nobody else');
    await t('the teacher writes a file as uploading', () => F(T, 'made-up-song-full-120').set(head({ state: 'uploading' })), true);
    await t('…then as ready', () => F(T, 'made-up-song-full-120').set(head()), true);
    await t('a one-piece file (5 bytes)', () => F(T, 'tiny').set(head({ bytes: 5, pieces: 1 })), true);
    await t('a file of exactly 40 pieces (36,000,000 bytes)', () => F(T, 'big').set(head({ bytes: 36000000, pieces: 40 })), true);
    /* A chord sheet (2026-11-18, a built song's song.sheet): a pdf in the same store, its length written as 1 s (the
       rules want a length above 0; a pdf has none). Today's rules take it: no paste. */
    await t('the teacher writes a chord sheet pdf\'s head (sheet-…, a .pdf, 1 s)', () => F(T, 'sheet-made-up-0a1b2c3d').set(head({ file: 'sheet-made-up-0a1b2c3d.pdf', bytes: 250000, pieces: 1, durationSec: 1 })), true);
    await t('…and its one piece', () => P(T, 'sheet-made-up-0a1b2c3d', 0).set({ i: 0, data: bytes(250000) }), true);
    await t('a school account reads the sheet\'s head', () => F(A, 'sheet-made-up-0a1b2c3d').get(), true);
    await t('a student cannot write a file', () => F(A, 'made-up-student').set(head()), false);
    await t('a student cannot update a file', () => F(A, 'seeded').update({ state: 'uploading', uploadedAt: FV.serverTimestamp() }), false);
    await t('a student cannot delete a file', () => F(A, 'seeded').delete(), false);
    await t('the teacher\'s email with email_verified false cannot write a file', () => F(FAKE, 'fake-file').set(head()), false);
    /* The head and piece SHAPE refusals run for BOTH writers, the teacher here and the song uploader in "== uploader"
       (round 4, R4-1: a weaker uploader branch of the rule passed every case before, since these ran as the teacher only). */
    const BAD_IDS = [['an id with a capital', 'Made-up'], ['an id with a space', 'made up'], ['an id with a dot', 'made.up'], ['an id starting with a dash', '-made'], ['an id of 81 characters', 'a'.repeat(81)]];
    const BAD_HEADS = [
      ['an extra field', { grade: 'A' }],
      ['bytes 0', { bytes: 0, pieces: 0 }], ['bytes as a float', { bytes: 1800000.5, pieces: 3 }],
      ['bytes over 36,000,000 (41 pieces)', { bytes: 36000001, pieces: 41 }],
      ['a SHA-256 in capitals', { sha256: 'A'.repeat(64) }], ['a SHA-256 of 63', { sha256: 'a'.repeat(63) }], ['a SHA-256 that is not hex', { sha256: 'g'.repeat(64) }],
      ['pieceBytes 1,000,000', { pieceBytes: 1000000 }],
      ['pieces one too few', { pieces: 2 }], ['pieces one too many', { pieces: 4 }],
      ['a length of 0 s', { durationSec: 0 }], ['a length of 1,801 s', { durationSec: 1801 }], ['a length as a string', { durationSec: '180' }],
      ['a state the site does not know', { state: 'done' }],
      ['a client time', { uploadedAt: new Date() }],
      ['an empty file name', { file: '' }], ['a file name of 201', { file: 'f'.repeat(201) }],
    ];
    const HEAD_KEYS = ['file', 'bytes', 'sha256', 'pieces', 'pieceBytes', 'durationSec', 'state', 'uploadedAt'];
    const BAD_PIECES = [
      ['a piece of 900,001 bytes', 1, () => ({ i: 1, data: bytes(PIECE + 1) })],
      ['an empty piece', 1, () => ({ i: 1, data: bytes(0) })],
      ['data as a string', 1, () => ({ i: 1, data: 'abc' })],
      ['an index that is not the id', 1, () => ({ i: 2, data: bytes(5) })],
      ['index 40', 40, () => ({ i: 40, data: bytes(5) })],
      ['an id "abc"', 'abc', () => ({ i: 0, data: bytes(5) })],
      ['an id "01"', '01', () => ({ i: 1, data: bytes(5) })],
      ['an extra field', 1, () => ({ i: 1, data: bytes(5), note: 'x' })],
      ['no index', 1, () => ({ data: bytes(5) })],
    ];
    const headShapeCases = async (who, W) => {
      for (const [label, id] of BAD_IDS) await t('refused: ' + who + label, () => F(W, id).set(head()), false);
      for (const [label, extra] of BAD_HEADS) await t('refused: ' + who + label, () => F(W, 'shape-test').set(head(extra)), false);
      for (const k of HEAD_KEYS) await t('refused: ' + who + 'no ' + k, () => { const d = head(); delete d[k]; return F(W, 'shape-test').set(d); }, false);
    };
    const pieceShapeCases = async (who, W, fileId) => {
      for (const [label, id, data] of BAD_PIECES) await t('refused: ' + who + label, () => P(W, fileId, id).set(data()), false);
    };
    await headShapeCases('', T);
    await t('an id of 80 characters', () => F(T, 'a'.repeat(80)).set(head()), true);

    say('== pieces');
    await t('the teacher writes piece 0 of 900,000 bytes', () => P(T, 'made-up-song-full-120', 0).set({ i: 0, data: bytes(PIECE) }), true);
    await t('the teacher writes piece 39 of 1 byte', () => P(T, 'made-up-song-full-120', 39).set({ i: 39, data: bytes(1) }), true);
    await pieceShapeCases('', T, 'made-up-song-full-120');
    await t('a student cannot write a piece', () => P(A, 'seeded', 1).set({ i: 1, data: bytes(5) }), false);
    await t('a student cannot overwrite a piece', () => P(A, 'seeded', 0).set({ i: 0, data: bytes(5) }), false);
    await t('a student cannot delete a piece', () => P(A, 'seeded', 0).delete(), false);
    await t('the teacher deletes a piece', () => P(T, 'made-up-song-full-120', 39).delete(), true);
    await t('the teacher deletes a file', () => F(T, 'tiny').delete(), true);

    say('== counter: a student');
    const B = ctx('uidB', { email: 'uidb@seq.org', email_verified: true });
    await t('refused: create the next month', () => U(B, Mnext).set({ bytes: 5 }), false);
    await t('refused: create last month', () => U(B, Mprev).set({ bytes: 5 }), false);
    await t('refused: a malformed month id', () => U(B, M.replace('-', '')).set({ bytes: 5 }), false);
    await env.withSecurityRulesDisabled(async c => { await c.firestore().collection('songFilesUsage').doc(M).delete(); });
    await t('refused: create this month at 0', () => U(B, M).set({ bytes: 0 }), false);
    await t('refused: create this month at 50,000,001', () => U(B, M).set({ bytes: 50000001 }), false);
    await t('refused: create this month as a float', () => U(B, M).set({ bytes: 1.5 }), false);
    await t('refused: create with an extra field', () => U(B, M).set({ bytes: 5, who: 'uidB' }), false);
    await t('create this month at 50,000,000', () => U(B, M).set({ bytes: 50000000 }), true);
    await env.withSecurityRulesDisabled(async c => { await c.firestore().collection('songFilesUsage').doc(M).delete(); });
    await t('the site\'s own first count (merge + increment) creates it', () => U(B, M).set({ bytes: FV.increment(1234) }, { merge: true }), true);
    await t('…and the next raises it', () => U(A, M).set({ bytes: FV.increment(50000000) }, { merge: true }), true);
    await t('raise by 1', () => U(A, M).update({ bytes: FV.increment(1) }), true);
    await t('refused: raise by 0', () => U(A, M).update({ bytes: FV.increment(0) }), false);
    await t('refused: lower it', () => U(A, M).update({ bytes: FV.increment(-1) }), false);
    await t('refused: set it to 1', () => U(A, M).set({ bytes: 1 }), false);
    await t('refused: raise by 50,000,001', () => U(A, M).update({ bytes: FV.increment(50000001) }), false);
    await t('refused: raise with an extra field', () => U(A, M).set({ bytes: FV.increment(5), x: 1 }, { merge: true }), false);
    await t('refused: a student deletes it', () => U(A, M).delete(), false);
    await t('refused: signed out raises it', () => U(N, M).set({ bytes: FV.increment(5) }, { merge: true }), false);

    say('== counter: the teacher');
    await t('the teacher resets it to 0', () => U(T, M).set({ bytes: 0 }), true);
    await t('the teacher sets last month\'s', () => U(T, Mprev).set({ bytes: 7 }), true);
    await t('refused: a student raises last month\'s (it exists)', () => U(A, Mprev).update({ bytes: FV.increment(5) }), false);
    await t('refused: the teacher sets it below 0', () => U(T, M).set({ bytes: -1 }), false);
    await t('refused: the teacher adds a field', () => U(T, M).set({ bytes: 0, note: 'x' }), false);
    await t('the teacher deletes it', () => U(T, M).delete(), true);
    await t('refused: the unverified teacher email resets it', () => U(FAKE, Mprev).set({ bytes: 0 }), false);

    say('== uploader');
    /* The uploader is an ANONYMOUS account pinned by uid: no email claim, sign_in_provider 'anonymous'. */
    const UPTOK = { firebase: { sign_in_provider: 'anonymous' } };
    const UPL = ctx(UP, UPTOK);
    const upHead = extra => head(extra);
    await t('the uploader reads a head', () => F(UPL, 'seeded').get(), true);
    await t('the uploader lists the files', () => UPL.collection('songFiles').get(), true);
    await t('the uploader reads a piece', () => P(UPL, 'seeded', 0).get(), true);
    await t('the uploader creates a head as uploading', () => F(UPL, 'up-song').set(upHead({ state: 'uploading' })), true);
    await t('…and updates it to ready', () => F(UPL, 'up-song').set(upHead()), true);
    await t('the uploader writes a piece of 1 byte', () => P(UPL, 'up-song', 0).set({ i: 0, data: bytes(1) }), true);
    await t('the uploader writes a piece of 900,000 bytes', () => P(UPL, 'up-song', 1).set({ i: 1, data: bytes(PIECE) }), true);
    await t('refused: the uploader deletes a head', () => F(UPL, 'up-song').delete(), false);
    await t('refused: the uploader deletes a piece', () => P(UPL, 'up-song', 0).delete(), false);
    await t('refused: the uploader\'s head with an extra field', () => F(UPL, 'up-extra').set(upHead({ grade: 'A' })), false);
    await t('refused: the uploader\'s head with pieces one too few', () => F(UPL, 'up-extra').set(upHead({ pieces: 2 })), false);
    await t('refused: the uploader\'s head with pieces one too many', () => F(UPL, 'up-extra').set(upHead({ pieces: 4 })), false);
    await t('refused: the uploader\'s piece of 900,001 bytes', () => P(UPL, 'up-song', 2).set({ i: 2, data: bytes(PIECE + 1) }), false);
    await t('refused: the uploader\'s head with a client time', () => F(UPL, 'up-extra').set(upHead({ uploadedAt: new Date() })), false);
    await headShapeCases('the uploader: ', UPL);
    await pieceShapeCases('the uploader: ', UPL, 'up-song');
    await t('refused: the uploader creates this month\'s counter', () => U(UPL, M).set({ bytes: 5 }), false);
    await env.withSecurityRulesDisabled(async c => { await c.firestore().collection('songFilesUsage').doc(M).set({ bytes: 1000 }); });
    await t('refused: the uploader raises this month\'s counter', () => U(UPL, M).set({ bytes: FV.increment(5) }, { merge: true }), false);
    await t('refused: the uploader updates this month\'s counter', () => U(UPL, M).update({ bytes: FV.increment(5) }), false);
    for (const [label, ref, data] of [
      ['builtSongs/sb-abcdefgh12', db => db.collection('builtSongs').doc('sb-abcdefgh12'), { title: 'made up' }],
      ['builtSongsMeta/list', db => db.collection('builtSongsMeta').doc('list'), { ids: [] }],
      ['songDrafts/x', db => db.collection('songDrafts').doc('x'), { title: 'made up' }],
      ['sheetEdits/x', db => db.collection('sheetEdits').doc('x'), { title: 'made up' }],
      ['config/class', db => db.collection('config').doc('class'), { made: 'up' }],
      ['config/access', db => db.collection('config').doc('access'), { allow: { x: true } }],
      ['progress/otherStudent', db => db.collection('progress').doc('otherStudent'), { made: 'up' }],
      ['progress/<its own uid>', db => db.collection('progress').doc(UP), { made: 'up' }],
      ['minutes/<its own uid>/days/x', db => db.collection('minutes').doc(UP).collection('days').doc('x'), { made: 'up' }],
      ['liveQuiz/current', db => db.collection('liveQuiz').doc('current'), { made: 'up' }],
      ['songRequests/x', db => db.collection('songRequests').doc('x'), { made: 'up' }],
      ['issueReports/x', db => db.collection('issueReports').doc('x'), { made: 'up' }],
      ['micTakes/x', db => db.collection('micTakes').doc('x'), { made: 'up' }],
      ['siteErrors/x', db => db.collection('siteErrors').doc('x'), { made: 'up' }],
    ]) await t('refused: the uploader writes ' + label, () => ref(UPL).set(data), false);
    await t('refused: the uploader reads another uid\'s progress', () => UPL.collection('progress').doc('otherStudent').get(), false);
    await t('refused: the uploader reads config/access', () => UPL.collection('config').doc('access').get(), false);
    await t('refused: the uploader reads config/class', () => UPL.collection('config').doc('class').get(), false);
    await t('refused: the uploader reads builtSongsMeta/list', () => UPL.collection('builtSongsMeta').doc('list').get(), false);
    await t('refused: the uploader reads the counter', () => U(UPL, M).get(), false);
    /* Impostors: each must FAIL to create a head the real uploader can create (upHead() is exactly that payload). */
    const IMP = [
      ['the same uid with a password', UP, { email: 'songs@example.com', email_verified: true, firebase: { sign_in_provider: 'password' } }],
      ['the same uid as custom', UP, { firebase: { sign_in_provider: 'custom' } }],
      ['the same uid as google.com', UP, { email: 'made.up.teacher@gmail.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }],
      /* createMockUserToken (what authenticatedContext uses) defaults firebase.sign_in_provider to 'custom'; a key that is
         present but undefined overrides the default and JSON.stringify drops it, so the token has NO firebase claim. */
      ['the same uid with no firebase claim', UP, { firebase: undefined }],
      ['another uid that is anonymous', UP + '-other', UPTOK],
    ];
    /* Prove the "no firebase claim" token really lacks it, by decoding the token the SDK builds from the same options. */
    const claims = (uid, tok) => JSON.parse(Buffer.from(createMockUserToken({ ...tok, sub: uid, user_id: uid }, 'demo-gc').split('.')[1], 'base64url'));
    await t('the "no firebase claim" token, decoded, has no firebase claim (and the anonymous one has sign_in_provider anonymous)', async () => {
      const bare = claims(UP, { firebase: undefined }), anon = claims(UP, UPTOK), dflt = claims(UP, {});
      if ('firebase' in bare || bare.sub !== UP || anon.firebase.sign_in_provider !== 'anonymous' || 'email' in anon || dflt.firebase.sign_in_provider !== 'custom') throw new Error('token claims are not as the impostor cases assume: ' + JSON.stringify({ bare, anon, dflt }));
    }, true);
    await t('control: the real uploader creates the same head the impostors try', () => F(UPL, 'imp-control').set(upHead()), true);
    for (const [label, uid, tok] of IMP) {
      await t('impostor refused: ' + label + ' cannot create a head', () => F(ctx(uid, tok), 'imp-' + label.replace(/\W+/g, '-').toLowerCase()).set(upHead()), false);
      await t('impostor refused: ' + label + ' cannot write a piece', () => P(ctx(uid, tok), 'up-song', 3).set({ i: 3, data: bytes(5) }), false);
    }
    await t('impostor refused: signed out cannot create a head', () => F(N, 'imp-signed-out').set(upHead()), false);
    await t('impostor refused: signed out cannot write a piece', () => P(N, 'up-song', 3).set({ i: 3, data: bytes(5) }), false);

    /* The uid check carried by more than one case: another anonymous uid is nobody. */
    const ANON2 = ctx(UP + '-other', UPTOK);
    await t('control: a school account reads the head the other anonymous uid is refused', () => F(A, 'seeded').get(), true);
    await t('another anonymous uid cannot read a head', () => F(ANON2, 'seeded').get(), false);
    await t('another anonymous uid cannot read a piece', () => P(ANON2, 'seeded', 0).get(), false);
    await t('another anonymous uid cannot write a piece', () => P(ANON2, 'up-song', 4).set({ i: 4, data: bytes(5) }), false);
    await t('another anonymous uid cannot list the files', () => ANON2.collection('songFiles').get(), false);

    say('== anonymous tokens are never the teacher or a school account (review round 2: an anonymous account can be given an email and have it verified, or be linked to Google)');
    const ANON_SCH = ctx('anonSchool', { email: 'anon-student@seq.org', email_verified: true, firebase: { sign_in_provider: 'anonymous' } });
    const ANON_T = ctx('anonTeacher', { email: TEACHER, email_verified: true, firebase: { sign_in_provider: 'anonymous' } });
    const UP_LINKED = ctx(UP, { email: 'linked-student@seq.org', email_verified: true, firebase: { sign_in_provider: 'anonymous' } });
    const GOOG_SCH = ctx('googSchool', { email: 'goog-student@seq.org', email_verified: true, firebase: { sign_in_provider: 'google.com' } });
    const GOOG_T = ctx('googTeacher', { email: TEACHER, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
    await env.withSecurityRulesDisabled(async c => { await c.firestore().collection('config').doc('class').set({ micSampling: { on: true } }); });
    await t('control: a Google @seq.org account reads a head', () => F(GOOG_SCH, 'seeded').get(), true);
    await t('control: a Google @seq.org account reads config/class', () => GOOG_SCH.collection('config').doc('class').get(), true);
    await t('an anonymous token with a verified @seq.org email cannot read a head', () => F(ANON_SCH, 'seeded').get(), false);
    await t('an anonymous token with a verified @seq.org email cannot read config/class', () => ANON_SCH.collection('config').doc('class').get(), false);
    await t('an anonymous token with a verified @seq.org email cannot write its own progress', () => ANON_SCH.collection('progress').doc('anonSchool').set({ made: 'up' }), false);
    await t('control: the teacher signed in with Google deletes a head', () => F(GOOG_T, 'to-delete-g').delete(), true);
    await t('control: the teacher signed in with Google reads config/access', () => GOOG_T.collection('config').doc('access').get(), true);
    await t('an anonymous token with the teacher\'s verified email cannot delete a head', () => F(ANON_T, 'seeded').delete(), false);
    await t('an anonymous token with the teacher\'s verified email cannot read config/access', () => ANON_T.collection('config').doc('access').get(), false);
    await t('an anonymous token with the teacher\'s verified email cannot read another student\'s progress', () => ANON_T.collection('progress').doc('otherStudent').get(), false);
    await t('the uploader linked to a @seq.org Google address still writes a head (it is the uploader)', () => F(UP_LINKED, 'up-linked').set(head({ state: 'uploading' })), true);
    await t('the uploader linked to a @seq.org Google address cannot read config/class', () => UP_LINKED.collection('config').doc('class').get(), false);
    await t('the uploader linked to a @seq.org Google address cannot write its own progress', () => UP_LINKED.collection('progress').doc(UP).set({ made: 'up' }), false);

    say('== uploader: refused by the gate alone (payload proven valid by a control with the account that is allowed)');
    const audio = () => ({ id: 'sb-test0song1-full', bytes: 5040000, sha256: 'a'.repeat(64), durationSec: 210.5, centsOff: 3.2, gainDb: -1.5, sourceSha256: 'b'.repeat(64) });
    const song = () => ({ bpm: 96, meter: 4, bars: [{ t: 0.512 }, { t: 3.012 }], sections: [{ name: 'Verse', from: 1, to: 2 }],
      chords: [{ bar: 1, chords: ['G', 'C'] }, { bar: 2, chords: ['D'] }], lyrics: ['Test line one', 'Test line two'] });
    const bsDoc = extra => Object.assign({ v: 1, title: 'Test Song 0', artist: 'Test Band', audio: audio(), song: song(), savedAt: FV.serverTimestamp() }, extra || {});
    const metaOf = n => { const songs = {}; for (let i = 0; i < n; i++) songs['sb-test' + String(i).padStart(5, '0')] = { title: 'Test Song ' + i, artist: '' }; return songs; };
    const weekOf = ms => { const d = new Date(ms); const day = (d.getUTCDay() + 6) % 7;
      const thu = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + (3 - day) * 86400000; const y = new Date(thu).getUTCFullYear();
      return y + '-W' + String(Math.floor((thu - Date.UTC(y, 0, 1)) / 86400000 / 7) + 1).padStart(2, '0'); };
    const utcDay0 = new Date().toISOString().slice(0, 10);
    const SCH_UP = ctx(UP, { email: 'upl-school@seq.org', email_verified: true });   /* a school account with the uploader's uid: same path, same uid, allowed by isSchool() */
    await env.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      await db.collection('builtSongs').doc('sb-seeded0001').set(bsDoc({ savedAt: new Date() }));
      await db.collection('builtSongsMeta').doc('list').set({ songs: metaOf(1), updatedAt: new Date() });
      await db.collection('config').doc('class').set({ micSampling: { on: true } });
    });
    const W0 = weekOf(Date.now());
    const sr = { uid: UP, name: 'Test Student', email: 'upl-school@seq.org', period: '4', week: W0, videoId: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      lyricsOk: true, topicOk: true, why: '', title: 'Made-up Song', createdAt: FV.serverTimestamp(), state: 'asked' };
    const ir = { uid: UP, email: 'upl-school@seq.org', name: 'Test Student', message: 'The tab does not scroll.', location: 'Module 4', moduleNum: 4, setId: 'm4w2', lang: 'en', userAgent: 'Mozilla/5.0', createdAt: FV.serverTimestamp() };
    const take = { uid: UP, name: 'Fake Student', period: '3', mode: 'pw', game: 'pw', complete: true, durationSec: 29.5, chunks: 1, bytes: 1000, expected: [{ i: 0, t: 1000.5, from: 'G5', to: 'C5', stage: 0, bpm: 60, verdict: 'ok', readings: [] }], events: [{ t: 990.2, stage: 0 }] };
    const se = { kind: 'error', message: 'Uncaught TypeError: made up', file: '/app/lesson.js', line: 412, col: 17, stack: 'at caStepHtml (/app/activities.js:120:9)', page: '#class-activities/ca-23', version: '2026-11-13-f60507df73', day: utcDay0, lang: 'en' };
    const sheet = { v: 1, url: 'sheets/test-song-one.pdf', text: 'Test line one\nTest line two', editedAt: FV.serverTimestamp() };
    const day = { seconds: 600 };
    const BSID = 'sb-upl0song01';
    /* builtSongs */
    await t('refused: the uploader creates a builtSongs doc (a payload the teacher can write)', () => S_(UPL, BSID).set(bsDoc()), false);
    await t('control: the teacher creates that same builtSongs doc', () => S_(T, BSID).set(bsDoc()), true);
    await t('refused: the uploader updates a builtSongs doc (the same doc, a payload the teacher can write)', () => S_(UPL, BSID).set(bsDoc({ v: 2 })), false);
    await t('control: the teacher updates it with that payload', () => S_(T, BSID).set(bsDoc({ v: 2 })), true);
    await t('refused: the uploader GETs a builtSongs doc', () => S_(UPL, 'sb-seeded0001').get(), false);
    await t('control: a school account GETs that builtSongs doc', () => S_(A, 'sb-seeded0001').get(), true);
    await t('refused: the uploader lists builtSongs', () => UPL.collection('builtSongs').get(), false);
    /* builtSongsMeta/list */
    await t('refused: the uploader writes builtSongsMeta/list (a payload the teacher can write)', () => L_(UPL).set({ songs: metaOf(1), updatedAt: FV.serverTimestamp() }), false);
    await t('control: the teacher writes builtSongsMeta/list with that payload', () => L_(T).set({ songs: metaOf(1), updatedAt: FV.serverTimestamp() }), true);
    await t('refused: the uploader reads builtSongsMeta/list (it exists)', () => L_(UPL).get(), false);
    await t('control: a school account reads builtSongsMeta/list', () => L_(A).get(), true);
    /* songDrafts (the id must match ^sb-[a-z0-9]{8,24}$; the old 'x' failed on the id alone) */
    await t('refused: the uploader writes songDrafts/sb-upl0draft1 (an id the teacher can write)', () => UPL.collection('songDrafts').doc('sb-upl0draft1').set({ title: 'made up' }), false);
    await t('control: the teacher writes songDrafts/sb-upl0draft1', () => T.collection('songDrafts').doc('sb-upl0draft1').set({ title: 'made up' }), true);
    /* sheetEdits */
    await t('refused: the uploader writes sheetEdits/test-song-one (a payload the teacher can write)', () => UPL.collection('sheetEdits').doc('test-song-one').set(sheet), false);
    await t('control: the teacher writes sheetEdits/test-song-one with that payload', () => T.collection('sheetEdits').doc('test-song-one').set(sheet), true);
    /* minutes days */
    await t('refused: the uploader writes minutes/<its own uid>/days/2026-11-16 (a payload the owner can write)', () => UPL.doc(`minutes/${UP}/days/2026-11-16`).set(day), false);
    await t('control: a school account with that uid writes that day', () => SCH_UP.doc(`minutes/${UP}/days/2026-11-16`).set(day), true);
    /* songRequests: the id is uid_week; the payload's email is the school control's token email (the uploader has no email claim at all) */
    await t('refused: the uploader creates songRequests/<uid>_<week> (a payload a school account can write)', () => UPL.collection('songRequests').doc(UP + '_' + W0).set(sr), false);
    await t('control: a school account with that uid creates that songRequest', () => SCH_UP.collection('songRequests').doc(UP + '_' + W0).set(sr), true);
    /* issueReports */
    await t('refused: the uploader files an issue report (a payload a school account can write)', () => UPL.collection('issueReports').add(ir), false);
    await t('control: a school account with that uid files that report', () => SCH_UP.collection('issueReports').add(ir), true);
    /* micTakes (collection switched on above: config/class.micSampling.on) */
    await t('refused: the uploader saves micTakes/<uid>-pw (a take a school account can save)', () => UPL.doc(`micTakes/${UP}-pw`).set(take), false);
    await t('control: a school account with that uid saves that take', () => SCH_UP.doc(`micTakes/${UP}-pw`).set(take), true);
    /* siteErrors */
    await t('refused: the uploader logs a site error (a payload a school account can write)', () => UPL.collection('siteErrors').add(se), false);
    await t('control: a school account logs that site error', () => A.collection('siteErrors').add(se), true);
    /* the rest of the kept list, each with the payload its allowed account writes */
    await t('refused: the uploader writes config/class (a payload the teacher can write)', () => UPL.collection('config').doc('class').set({ micSampling: { on: false } }), false);
    await t('control: the teacher writes config/class with that payload', () => T.collection('config').doc('class').set({ micSampling: { on: false } }), true);
    await t('refused: the uploader writes config/access (a payload the teacher can write)', () => UPL.collection('config').doc('access').set({ allow: { someUid: true } }), false);
    await t('control: the teacher writes config/access with that payload', () => T.collection('config').doc('access').set({ allow: { someUid: true } }), true);
    await t('refused: the uploader writes liveQuiz/current (a payload the teacher can write)', () => UPL.doc('liveQuiz/current').set({ made: 'up' }), false);
    await t('control: the teacher writes liveQuiz/current with that payload', () => T.doc('liveQuiz/current').set({ made: 'up' }), true);
    await t('refused: the uploader writes progress/<its own uid> (a payload the owner can write)', () => UPL.doc(`progress/${UP}`).set({ made: 'up' }), false);
    await t('control: a school account with that uid writes progress/<uid>', () => SCH_UP.doc(`progress/${UP}`).set({ made: 'up' }), true);
    await env.cleanup();
  }

  /* ── the month at its edges, with request.time pinned ── */
  const clockCases = [
    ['2026-11-30T23:59:00Z', 'the last minute of November 2026 (UTC)', [['2026-11', true], ['2026-12', false]]],
    ['2026-12-01T00:00:00Z', 'the first minute of December 2026', [['2026-11', false], ['2026-12', true]]],
    ['2026-12-31T23:59:00Z', 'the last minute of 2026', [['2026-12', true], ['2027-01', false]]],
    ['2027-01-01T00:00:00Z', 'the first minute of 2027', [['2026-12', false], ['2027-01', true], ['2026-01', false]]],
  ];
  for (const [iso, label, months] of clockCases) {
    say(`== clock: ${label}`);
    const rt = atClock(rulesText, iso);
    if (!rt) { await t('songFilesNow() is in the rules once, so the clock can be pinned', () => Promise.reject(new Error('not found')), true); continue; }
    let env;
    try { env = await initializeTestEnvironment({ projectId: 'demo-gc', firestore: { rules: rt, host: '127.0.0.1', port: PORT } }); }
    catch (e) { await t(`the pinned-clock rules load (${iso})`, () => Promise.reject(e), true); continue; }
    await env.clearFirestore();
    const db = env.authenticatedContext('uidZ', { email: 'uidz@seq.org', email_verified: true }).firestore();
    for (const [m, allowed] of months) {
      await t(`${iso}: ${m} ${allowed ? 'allowed' : 'refused'}`, () => db.collection('songFilesUsage').doc(m).set({ bytes: 5 }), allowed);
    }
    await env.cleanup();
  }
  return { pass, fail, red };
}

/* Each break: [name, old text, new text, …]. The old text must occur exactly once in the rules file. */
const BREAKS = [
  ['every account reads the files (gate dropped)', `    match /songFiles/{fileId} {\n      allow read: if ${G} || isSongUploader() || isGuest();`, '    match /songFiles/{fileId} {\n      allow read: if true;'],
  ['every account reads the pieces (gate dropped)', `        allow read: if ${G} || isSongUploader() || isGuest();\n        allow create, update: if (isTeacher() || isSongUploader())\n              && pieceId`, '        allow read: if true;\n        allow create, update: if (isTeacher() || isSongUploader())\n              && pieceId'],
  ['a student writes a file', "      allow create, update: if (isTeacher() || isSongUploader())\n            && fileId.matches", `      allow create, update: if (${G} || isSongUploader())\n            && fileId.matches`],
  ['a student writes a piece', "        allow create, update: if (isTeacher() || isSongUploader())\n              && pieceId.matches", `        allow create, update: if (${G} || isSongUploader())\n              && pieceId.matches`],
  ['a student deletes a file', "            && request.resource.data.uploadedAt == request.time;\n      allow delete: if isTeacher();", `            && request.resource.data.uploadedAt == request.time;\n      allow delete: if ${G} || isSongUploader();`],
  ['a student deletes a piece', "              && request.resource.data.data.size() <= 900000;\n        allow delete: if isTeacher();", `              && request.resource.data.data.size() <= 900000;\n        allow delete: if ${G} || isSongUploader();`],
  ['the id shape loosened', "fileId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "fileId.matches('^.{1,200}$')"],
  ['hasOnly dropped on the file', "            && request.resource.data.keys().hasOnly(['file', 'bytes', 'sha256', 'pieces', 'pieceBytes', 'durationSec', 'state', 'uploadedAt'])\n", ''],
  /* No break drops the file's hasAll: every one of its eight fields is also checked by name below it, so a missing
     field is refused either way (that mutant changes nothing; the 'no <field>' cases above hold the behaviour). */
  ['the size cap raised', 'request.resource.data.bytes <= 36000000', 'request.resource.data.bytes <= 360000000'],
  ['the SHA-256 shape loosened', "request.resource.data.sha256.matches('^[0-9a-f]{64}$')", "request.resource.data.sha256.matches('^[0-9a-fA-F]{63,64}$')"],
  ['pieces not tied to the bytes', "            && request.resource.data.pieces == math.ceil(request.resource.data.bytes / 900000.0)\n", ''],
  ['the piece size not pinned', "            && request.resource.data.pieceBytes == 900000\n", ''],
  ['any state', "request.resource.data.state in ['uploading', 'ready']", 'request.resource.data.state is string'],
  ['a client time accepted', "            && request.resource.data.uploadedAt == request.time;", ';'],
  ['the length cap dropped', "            && request.resource.data.durationSec <= 1800\n", ''],
  ['a piece over 900,000 bytes', 'request.resource.data.data.size() <= 900000;', 'request.resource.data.data.size() <= 1000000;'],
  ['an empty piece', "              && request.resource.data.data.size() >= 1\n", ''],
  ['a piece not tied to its id', "              && string(request.resource.data.i) == pieceId\n", ''],
  ['a piece index past 39', "              && request.resource.data.i < 40\n", ''],
  ['hasOnly dropped on a piece', "              && request.resource.data.keys().hasOnly(['i', 'data'])\n", ''],
  ['any month counted (this month not required on create)', "      allow create: if " + G + "\n            && songFilesThisMonth(month)\n", "      allow create: if " + G + "\n"],
  ['any month raised (this month not required on update)', "      allow update: if " + G + "\n            && songFilesThisMonth(month)\n", "      allow update: if " + G + "\n"],
  ['the month maths reads the year only', "          && int(month[5:7]) == songFilesNow().month();", ';'],
  ['a student creates the counter at 0', "            && request.resource.data.bytes >= 1\n            && request.resource.data.bytes <= 50000000;", "            && request.resource.data.bytes >= 0\n            && request.resource.data.bytes <= 50000000;"],
  ['a student may lower the counter', 'request.resource.data.bytes > resource.data.bytes\n', 'request.resource.data.bytes >= 0\n'],
  ['a student may raise it without end', 'request.resource.data.bytes <= resource.data.bytes + 50000000;', 'request.resource.data.bytes >= 0;'],
  ['a student may add a field to the counter', "            && songFilesThisMonth(month)\n            && request.resource.data.keys().hasOnly(['bytes'])\n            && request.resource.data.bytes is int\n            && request.resource.data.bytes > resource", "            && songFilesThisMonth(month)\n            && request.resource.data.bytes is int\n            && request.resource.data.bytes > resource"],
  ['a student deletes the counter', "            && request.resource.data.bytes >= 0;\n      allow delete: if isTeacher();", `            && request.resource.data.bytes >= 0;\n      allow delete: if ${G};`],
  ['the counter collection cannot be listed (get only; a tightening must show too)', `    match /songFilesUsage/{month} {\n      allow read: if ${G} || (isGuest() && songFilesThisMonth(month));`, `    match /songFilesUsage/{month} {\n      allow get: if ${G} || (isGuest() && songFilesThisMonth(month));`],
  ['the counter readable signed out', `    match /songFilesUsage/{month} {\n      allow read: if ${G} || (isGuest() && songFilesThisMonth(month));`, '    match /songFilesUsage/{month} {\n      allow read: if true;'],
  ['the teacher may not reset (a tightening must show too)', "      allow create, update: if isTeacher()\n            && request.resource.data.keys().hasOnly(['bytes'])\n            && request.resource.data.bytes is int\n            && request.resource.data.bytes >= 0;", "      allow create, update: if false;"],
  ['the teacher may not write a file (a tightening must show too)', "      allow create, update: if (isTeacher() || isSongUploader())\n            && fileId.matches", "      allow create, update: if false\n            && fileId.matches"],
  ['isTeacher() takes an anonymous token', "\n          && request.auth.token.email_verified == true\n          && request.auth.token.firebase.sign_in_provider != 'anonymous';", "\n          && request.auth.token.email_verified == true;"],
  ['isSchool() takes an anonymous token with a school email', "\n               && request.auth.token.firebase.sign_in_provider != 'anonymous')", ')'],
  ['the uploader\'s sign-in method not checked', "\n          && request.auth.token.firebase.sign_in_provider == 'anonymous';", ';'],
  ['the uploader\'s uid not checked', `request.auth.uid == '${UP}'`, 'true'],
  ['the uploader deletes a piece', "              && request.resource.data.data.size() <= 900000;\n        allow delete: if isTeacher();", "              && request.resource.data.data.size() <= 900000;\n        allow delete: if isTeacher() || isSongUploader();"],
  ['the uploader creates the counter', "            && request.resource.data.bytes >= 1\n            && request.resource.data.bytes <= 50000000;", "            && request.resource.data.bytes >= 1\n            && request.resource.data.bytes <= 50000000\n            || isSongUploader();"],
  ['anyone reads the heads (isSongUploader() replaced by true)', "      allow read: if isSchool() || isSongUploader() || isGuest();\n      allow create, update: if (isTeacher() || isSongUploader())\n            && fileId", "      allow read: if isSchool() || true || isGuest();\n      allow create, update: if (isTeacher() || isSongUploader())\n            && fileId"],
  /* The gates the uploader must NOT pass: each break adds `|| isSongUploader()` to the gate (parenthesised, so the rest of the
     condition still applies; songRequests, whose payload needs an email the uploader's token does not have, takes it at the
     end of the whole condition instead). Each must turn at least one "refused: the uploader …" case red. */
  ['builtSongs create/update admits the uploader', "      allow create, update: if isTeacher()\n            && songId.matches", "      allow create, update: if (isTeacher() || isSongUploader())\n            && songId.matches"],
  ['builtSongs get admits the uploader', "    match /builtSongs/{songId} {\n      allow get: if isSchool() || isGuest();", "    match /builtSongs/{songId} {\n      allow get: if isSchool() || isGuest() || isSongUploader();"],
  ['builtSongs list admits the uploader', "      allow get: if isSchool() || isGuest();\n      allow read: if isTeacher();\n      allow create, update: if isTeacher()\n            && songId.matches", "      allow get: if isSchool() || isGuest();\n      allow read: if isTeacher() || isSongUploader();\n      allow create, update: if isTeacher()\n            && songId.matches"],
  ['builtSongsMeta write admits the uploader', "    match /builtSongsMeta/list {\n      allow read: if isSchool() || isGuest();\n      allow create, update: if isTeacher()", "    match /builtSongsMeta/list {\n      allow read: if isSchool() || isGuest();\n      allow create, update: if (isTeacher() || isSongUploader())"],
  ['builtSongsMeta read admits the uploader', "    match /builtSongsMeta/list {\n      allow read: if isSchool() || isGuest();", "    match /builtSongsMeta/list {\n      allow read: if isSchool() || isSongUploader();"],
  ['songDrafts write admits the uploader', "      allow create, update: if isTeacher()\n            && draftId.matches", "      allow create, update: if (isTeacher() || isSongUploader())\n            && draftId.matches"],
  ['sheetEdits write admits the uploader', "      allow create, update: if isTeacher()\n            && sheetId.matches", "      allow create, update: if (isTeacher() || isSongUploader())\n            && sheetId.matches"],
  ['minutes days write admits the uploader', "      allow create, update: if pmOwner(userId)\n            && day.matches", "      allow create, update: if (pmOwner(userId) || isSongUploader())\n            && day.matches"],
  ['songRequests create admits the uploader (appended to the whole condition)', "            && request.resource.data.createdAt == request.time\n            && request.resource.data.state == 'asked';", "            && request.resource.data.createdAt == request.time\n            && request.resource.data.state == 'asked'\n            || isSongUploader();"],
  ['issueReports create admits the uploader', "    match /issueReports/{reportId} {\n      allow create: if isSchool()", "    match /issueReports/{reportId} {\n      allow create: if (isSchool() || isSongUploader())"],
  ['micTakes create admits the uploader', "      allow create, update: if isSchool()\n                            && takeId.matches", "      allow create, update: if (isSchool() || isSongUploader())\n                            && takeId.matches"],
  ['siteErrors create admits the uploader', "      allow create: if isSchool()\n            && errorId.matches", "      allow create: if (isSchool() || isSongUploader())\n            && errorId.matches"],
  ['config/class write admits the uploader', "      allow read:  if isSchool() || isGuest();\n      allow write: if isTeacher();\n    }\n\n    /* ── OUTSIDE ACCOUNTS", "      allow read:  if isSchool() || isGuest();\n      allow write: if isTeacher() || isSongUploader();\n    }\n\n    /* ── OUTSIDE ACCOUNTS"],
  ['progress write admits the uploader', "allow read, write: if isSchool() && request.auth.uid == userId;", "allow read, write: if (isSchool() || isSongUploader()) && request.auth.uid == userId;"],
];

/* isSongUploader() may appear only in its own definition and in the songFiles block (review round 2: the cases above
   cannot see every read the uploader might be given elsewhere). A text check, before the emulator: the songFiles block
   runs from "match /songFiles/{fileId} {" to "match /songFilesUsage/". */
{
  const def = RULES.indexOf('function isSongUploader()');
  const from = RULES.indexOf('match /songFiles/{fileId} {'), to = RULES.indexOf('match /songFilesUsage/');
  const uses = [...RULES.matchAll(/isSongUploader\(\)/g)].map(m => m.index).filter(i => i !== def + 'function '.length);
  /* Only lines of rule code count (an allow, a condition, a return); a comment that names the function does not. */
  const code = i => { const a = RULES.lastIndexOf('\n', i) + 1, line = RULES.slice(a, RULES.indexOf('\n', i)); return /^\s*(allow\b|&&|\|\||return\b)/.test(line); };
  const stray = uses.filter(code).filter(i => i < from || i > to);
  if (def < 0 || from < 0 || to < from || stray.length) {
    console.log(`\n✗ ${which}: isSongUploader() is used outside the songFiles block (${stray.length} place${stray.length === 1 ? '' : 's'}) or a block is missing: 0 passed, 1 failed`);
    process.exit(1);
  }
  console.log(`✓ isSongUploader() is used only in the songFiles block (${uses.filter(code).length} uses there)`);
}
console.log(`== song-files-rules-test: ${which} (student gate ${G}) on the emulator at 127.0.0.1:${PORT}`);
const real = await suite(RULES, false);
console.log(`\n${real.fail ? '✗' : '✓'} ${which}: ${real.pass} passed, ${real.fail} failed`);
let missed = 0;
if (ARGV.includes('--breaks')) {
  console.log('\n== broken copies of the rules (each must turn at least one case red)');
  for (const [name, ...pairs] of BREAKS) {
    let broken = RULES, bad = '';
    for (let i = 0; i < pairs.length; i += 2) {
      const n = broken.split(pairs[i]).length - 1;
      if (n !== 1) { bad = `the text to break is found ${n} times (must be 1): ${JSON.stringify(pairs[i].slice(0, 60))}`; break; }
      broken = broken.replace(pairs[i], () => pairs[i + 1]);
    }
    if (bad) { console.log(`  ✗ ${name}: ${bad}`); missed++; continue; }
    let r;
    try { r = await suite(broken, true); } catch (e) { console.log(`  ✗ ${name}: the broken rules did not load (${String(e.message || e).slice(0, 120)})`); missed++; continue; }
    if (r.fail) console.log(`  ✓ caught: ${name} — ${r.fail} red: ${r.red.slice(0, 3).join(' | ')}${r.red.length > 3 ? ' | …' : ''}`);
    else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
  }
  console.log(`\n${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
}
process.exit(real.fail || missed ? 1 : 0);
