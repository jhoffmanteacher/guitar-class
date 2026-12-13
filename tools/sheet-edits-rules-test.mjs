#!/usr/bin/env node
/* Lyric sheet edits — the sheetEdits block of firestore.rules ("LYRIC SHEET EDITS"), tested against the REAL Firestore
   emulator (2026-12-07). Modelled on tools/built-songs-rules-test.mjs; not part of checks.mjs (it needs Java and a few
   npm packages the repo deliberately does not carry). GitHub runs it with the other rules tools on every push to main
   (.github/workflows/rules.yml).

   sheetEdits/{sheetId}: a play-along's lyric sheet as the teacher typed it in the console: { v: 1, url, text, editedAt }.
   The id is the sheet's file name in sheets/ without .pdf ('p--' and the rest for a name starting 'p-'), or 'p-' and
   its private song-file id (sheetEditId, app/sheet-text.js). The cases:
     read        a school account, an outside account the teacher allowed, an outside account not allowed, an
                 unverified @seq.org address, the teacher's email unverified, and signed out: each gets one sheet or
                 is refused (the last four are). Nobody lists the collection but the teacher.
     students    a school account (and an allowed outside account) cannot create, update or delete.
     teacher     writes the exact shape (create, re-save; the edges: an id of 1 and of 80, text of 1 and of 40,000,
                 a url of 200) and not: an id with a capital, a dot, an underscore, a leading '-', or of 81; a missing
                 key (each of the four), an extra key; v 0, 2, 1.5 or '1'; a url that is not a string or of 201; text
                 empty, of 40,001 or not a string; a client time; the teacher's email unverified. The teacher deletes.

   One rules text: firestore.rules, where only isSchool() accounts get; a text without isSchool() fails at once.

   --breaks  runs every case against broken copies of the rules, made in memory from the file given; each break
             must turn at least one case red. Exit 1 if any is not caught.
   --port N  the emulator's port (default 8089, as the other rules tools).

   Run by hand (the file imports nothing from the repo):
     export JAVA_HOME=~/tools/java/jdk-21.0.13+9-jre/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"
     # in an empty scratch folder (NOT inside the repo):
     npm init -y
     npm i --legacy-peer-deps firebase-tools@15.36.0 @firebase/rules-unit-testing@6.0.0 firebase@10.12.2
     cp <repo>/tools/sheet-edits-rules-test.mjs <repo>/firestore.rules .
     # firebase.json:  { "firestore": { "rules": "firestore.rules" }, "emulators": { "firestore": { "port": 8089 }, "ui": { "enabled": false } } }
     npx firebase emulators:exec --only firestore --project demo-gc "node sheet-edits-rules-test.mjs firestore.rules --port 8089 --breaks"
   The last line of each part is the summary GitHub prints: "✓ firestore.rules: N passed, 0 failed" and
   "✓ K of K breaks caught". Made-up accounts and sheets only. */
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
const G = 'isSchool()';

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
  /* The shape the console writes: a made-up sheet. */
  const doc = (extra) => Object.assign({ v: 1, url: 'sheets/test-song-one.pdf', text: 'Test line one\nTest line two', editedAt: FV.serverTimestamp() }, extra || {});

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
  const S = (db, id) => db.collection('sheetEdits').doc(id);
  const SEED = 'test-song-one';
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await db.collection('config').doc('access').set({ allow: { outOk: true } });
    await db.collection('sheetEdits').doc(SEED).set(doc({ editedAt: new Date() }));
  });

  say('== read: who may read');
  await t('a school account gets a sheet', () => S(A, SEED).get(), true);
  await t('an outside account the teacher allowed gets a sheet', () => S(OUT_OK, SEED).get(), true);
  await t('an outside account not allowed cannot get a sheet', () => S(OUT_NO, SEED).get(), false);
  await t('an unverified @seq.org address cannot get a sheet', () => S(UNVER, SEED).get(), false);
  await t('the teacher\'s email unverified cannot get a sheet', () => S(FAKE, SEED).get(), false);
  await t('signed out cannot get a sheet', () => S(N, SEED).get(), false);
  await t('a school account gets an id that has no sheet (an empty answer)', () => S(A, 'test-nosuch').get(), true);
  await t('a school account cannot list the sheets (get only)', () => A.collection('sheetEdits').get(), false);
  await t('an allowed outside account cannot list the sheets', () => OUT_OK.collection('sheetEdits').get(), false);
  await t('an outside account not allowed cannot list the sheets', () => OUT_NO.collection('sheetEdits').get(), false);
  await t('the teacher\'s email unverified cannot list the sheets', () => FAKE.collection('sheetEdits').get(), false);
  await t('signed out cannot list the sheets', () => N.collection('sheetEdits').get(), false);
  await t('the teacher gets a sheet', () => S(T, SEED).get(), true);
  await t('the teacher lists the sheets', () => T.collection('sheetEdits').get(), true);

  say('== students: nobody but the teacher writes');
  for (const [who, db] of [['a school account', A], ['an allowed outside account', OUT_OK]]) {
    await t(`${who} cannot create a sheet`, () => S(db, 'test-student-1').set(doc()), false);
    await t(`${who} cannot update a sheet`, () => S(db, SEED).update({ text: 'Test hacked', editedAt: FV.serverTimestamp() }), false);
    await t(`${who} cannot delete a sheet`, () => S(db, SEED).delete(), false);
  }
  await t('signed out cannot create a sheet', () => S(N, 'test-signedout').set(doc()), false);
  await t('signed out cannot delete a sheet', () => S(N, SEED).delete(), false);

  say('== teacher: writes the console\'s shape');
  await t('the teacher creates a sheet', () => S(T, 'house-of-the-rising-sun').set(doc({ url: 'sheets/house-of-the-rising-sun.pdf' })), true);
  await t('…and re-saves it (update, new editedAt)', () => S(T, 'house-of-the-rising-sun').update({ text: 'Test line three', editedAt: FV.serverTimestamp() }), true);
  await t('…and sets it again whole', () => S(T, 'house-of-the-rising-sun').set(doc()), true);
  await t('a private sheet id (p- and a song-file id)', () => S(T, 'p-ben-e-king-stand-by-me-lyrics-sheet').set(doc({ url: 'songfile:p-ben-e-king-stand-by-me-lyrics-sheet' })), true);
  for (const [label, id, extra] of [
    ['an id of 1 character', 'a', {}], ['an id of 80 characters', 'a'.repeat(80), {}], ['an id starting with a digit', '1-test', {}],
    ['text of 1 character', 'edge-text-1', { text: 'x' }], ['text of 40,000 characters', 'edge-text-max', { text: 'x'.repeat(40000) }],
    ['a url of 200 characters', 'edge-url-max', { url: 'u'.repeat(200) }], ['an empty url', 'edge-url-empty', { url: '' }],
  ]) await t(label, () => S(T, id).set(doc(extra)), true);
  for (const [label, id] of [['an id with a capital', 'Test-song'], ['an id with a dot', 'test.song'], ['an id with an underscore', 'test_song'],
    ['an id starting with -', '-test-song'], ['an id of 81 characters', 'a'.repeat(81)], ['an id with a space', 'test song']]) {
    await t('refused: ' + label, () => S(T, id).set(doc()), false);
  }
  for (const [label, extra] of [
    ['an extra key', { grade: 'A' }],
    ['v 0', { v: 0 }], ['v 2', { v: 2 }], ['v 1.5', { v: 1.5 }], ['v as a string', { v: '1' }],
    ['a url that is a number', { url: 12345 }], ['a url that is a list', { url: ['sheets/x.pdf'] }], ['a url of 201 characters', { url: 'u'.repeat(201) }],
    ['text of 0', { text: '' }], ['text of 40,001 characters', { text: 'x'.repeat(40001) }], ['text as a number', { text: 12345 }], ['text as a list', { text: ['Test'] }],
    ['a client time', { editedAt: new Date() }],
  ]) await t('refused: ' + label, () => S(T, 'test-shape-1').set(doc(extra)), false);
  for (const k of ['v', 'url', 'text', 'editedAt']) {
    await t('refused: no ' + k, () => { const d = doc(); delete d[k]; return S(T, 'test-shape-1').set(d); }, false);
  }
  await t('refused: a re-save with a client time', () => S(T, 'house-of-the-rising-sun').update({ text: 'Test x', editedAt: new Date() }), false);
  await t('refused: a re-save that keeps the old editedAt', () => S(T, 'house-of-the-rising-sun').update({ text: 'Test y' }), false);
  await t('refused: the teacher\'s email unverified creates a sheet', () => S(FAKE, 'test-fake-1').set(doc()), false);
  await t('refused: the teacher\'s email unverified updates a sheet', () => S(FAKE, SEED).update({ text: 'Test z', editedAt: FV.serverTimestamp() }), false);
  await t('refused: the teacher\'s email unverified deletes a sheet', () => S(FAKE, SEED).delete(), false);
  await t('the teacher deletes a sheet', () => S(T, 'house-of-the-rising-sun').delete(), true);
  await env.cleanup();
  return { pass, fail, red };
}

/* Each break: [name, old text, new text, …]. The old text must occur exactly once in the rules file.
   No break drops the hasAll line, "url is string" or "text is string": each is a mutant the rules cannot tell apart
   (hasOnly plus the by-name reads below it refuse a missing key, and .size() on a non-string is an error either way). */
const P = '            && request.resource.data.';
const M = '    match /sheetEdits/{sheetId} {\n';
const BREAKS = [
  ['every account gets a sheet (gate dropped)', `${M}      allow read, delete: if isTeacher();\n      allow get: if ${G} || isGuest();`, `${M}      allow read, delete: if isTeacher();\n      allow get: if true;`],
  ['any signed-in account gets a sheet', `${M}      allow read, delete: if isTeacher();\n      allow get: if ${G} || isGuest();`, `${M}      allow read, delete: if isTeacher();\n      allow get: if isSignedIn();`],
  ['a school account lists the sheets (get widened to read)', `${M}      allow read, delete: if isTeacher();\n      allow get: if ${G} || isGuest();`, `${M}      allow read, delete: if isTeacher();\n      allow read: if ${G};`],
  ['every account lists the sheets', `${M}      allow read, delete: if isTeacher();`, `${M}      allow delete: if isTeacher();\n      allow read: if isSignedIn();`],
  ['a student writes a sheet', "      allow create, update: if isTeacher()\n            && sheetId.matches", `      allow create, update: if ${G}\n            && sheetId.matches`],
  ['a student deletes a sheet', `${M}      allow read, delete: if isTeacher();`, `${M}      allow read, delete: if ${G};`],
  ['anyone deletes a sheet', `${M}      allow read, delete: if isTeacher();`, `${M}      allow read: if isTeacher();\n      allow delete: if true;`],
  ['the sheet id check dropped', "\n            && sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", ''],
  ['the sheet id takes capitals', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-zA-Z0-9][a-zA-Z0-9-]{0,79}$')"],
  ['the sheet id takes a dot', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-z0-9][a-z0-9.-]{0,79}$')"],
  ['the sheet id takes an underscore', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-z0-9][a-z0-9_-]{0,79}$')"],
  ['the sheet id takes a leading -', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-z0-9-][a-z0-9-]{0,79}$')"],
  ['the sheet id takes 81', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-z0-9][a-z0-9-]{0,80}$')"],
  ['the sheet id needs 2', "sheetId.matches('^[a-z0-9][a-z0-9-]{0,79}$')", "sheetId.matches('^[a-z0-9][a-z0-9-]{1,79}$')"],
  ['hasOnly dropped', `${P}keys().hasOnly(['v', 'url', 'text', 'editedAt'])\n`, ''],
  ['hasOnly takes an extra key', "hasOnly(['v', 'url', 'text', 'editedAt'])", "hasOnly(['v', 'url', 'text', 'editedAt', 'grade'])"],
  ['v unchecked', `${P}v == 1\n`, ''],
  ['v takes 2', 'request.resource.data.v == 1', 'request.resource.data.v in [1, 2]'],
  ['v takes 1.5', 'request.resource.data.v == 1', 'request.resource.data.v is number'],
  ['the url cap dropped', `${P}url.size() <= 200\n`, ''],
  ['the url cap 201', 'request.resource.data.url.size() <= 200', 'request.resource.data.url.size() <= 201'],
  ['the url not a string', `${P}url is string\n`, ''],
  ['an empty text', `${P}text.size() >= 1\n`, ''],
  ['the text cap dropped', `${P}text.size() <= 40000\n`, ''],
  ['the text cap 40,001', 'request.resource.data.text.size() <= 40000', 'request.resource.data.text.size() <= 40001'],
  ['a client time on a sheet', "\n            && request.resource.data.editedAt == request.time;", ';'],
  ['the teacher may not list the sheets (a tightening must show too)', `${M}      allow read, delete: if isTeacher();\n      allow get: if ${G} || isGuest();`, `${M}      allow delete: if isTeacher();\n      allow get: if ${G} || isGuest();`],
  ['the teacher may not write a sheet (a tightening must show too)', "      allow create, update: if isTeacher()\n            && sheetId.matches", "      allow create, update: if false\n            && sheetId.matches"],
  ['the teacher may not delete a sheet (a tightening must show too)', `${M}      allow read, delete: if isTeacher();`, `${M}      allow read: if isTeacher();`],
];

console.log(`== sheet-edits-rules-test: ${which} (student gate ${G}) on the emulator at 127.0.0.1:${PORT}`);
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
