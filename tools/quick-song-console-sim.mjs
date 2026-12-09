/* quick-song-console-sim.mjs — the console's quick song page (teacher-quicksong.js, quick songs stage 2, 2026-12-09)
   run against a stub Firestore, with every write checked.

     node tools/quick-song-console-sim.mjs            the cases; the last line is "quick-song-console-sim: N cases, M failed"
     node tools/quick-song-console-sim.mjs --breaks   also broken copies of the page's code (each must turn a case red)

   The console is tools/sb-world.mjs's: every teacher-*.js part (siteParts('teacher.js'), so this part with the Song
   builder it lives in), app/songfiles.js, app/builtsongs.js, app/quicksongs.js and i18n.js in a Node vm, the page inert
   (painting runs into one element), no clock of its own. Its stub Firestore checks each write against
   firestore.rules' "BUILT SONGS" and "SONG FILES" shapes (rulesCheck) and keeps the list of writes. sbDecode and sbLevel
   are stubbed as there (a made-up 440 Hz tone of the file's length; made-up levelled bytes chosen by the length);
   sbEncode, sbCents, sbMp3Info, the Song files writer (teacherSfPutFile) and sbDeleteAudio are the site's own. pdf.js
   is stubbed (made-up pages, laid out word by word, read by the real sbPdfTextOf). builtSongsSync is counted, not run.
   Made-up titles and charts only.

   WHAT IS PROVED, each with the exact set of documents written (paths, set or delete) and nothing else:
     a new song with no recording (the list and the song only; its audio is QS_NO_REC itself; the text normalised:
     CRLF, CR, tabs, the spaces at line ends; quickSongCheck passes on the stored doc); an edit (a later edit number);
     a recording added (the levelled copy uploaded BEFORE the transaction, id <song id>-<8 hex>; nothing written while
     it levels); the recording replaced (the old copy deleted after); removed (deleted after, the song back on the
     no-recording mark); Delete… (the typed title; a wrong title deletes nothing), and no other path on the page deletes
     the song (every button it draws, and the old "tqs-unpublish" route, which is gone: review 2, R2-11); two songs in a row ("+ Another quick
     song"); a song request's title. A refused doc (no chord line, a hidden character, an empty title) writes nothing
     and names its field; a record more than 10 cents off is refused in the builder's words; a failed upload writes no
     song; a transaction that loses a race keeps the other tab's list entry; another tab's change to the published
     song refuses (nothing written) and the page says so. Leaving with changes not published asks (OK and Cancel,
     setTeacherView too); a page never published, left, deletes the copy it uploaded; a published page left keeps the
     song's recording. A published song's chord times are kept only
     while its text and recording are the same, and the page says why when they go. Escaping. The reserved
     no-recording id is never written or deleted (a direct tqsDeleteRec('no-recording') too), and no write ever leaves
     builtSongs/, builtSongsMeta/list, songFiles/ (and its pieces) and songFilesUsage/. */
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import vm from 'node:vm';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { makeConsole, makeDb, fileOf, SRC, SRC_SEC, LEVELLED, sha, TS, putCopy, mp3Of } from './sb-world.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const J = JSON.stringify;
const PART = 'teacher-quicksong.js';
const ALLOWED = p => /^builtSongs\/sb-[a-z0-9]{8,24}$/.test(p) || p === 'builtSongsMeta/list' || /^songFiles\/[a-z0-9][a-z0-9-]{0,79}(\/pieces\/\d+)?$/.test(p) || /^songFilesUsage\/[^/]+$/.test(p);
const CHART = '[Verse 1]\r\nG\t\tD   \r\nMade up words for a made up song  \rEm      C\nThe second line of words\n\n\n';
const CHART_NORM = '[Verse 1]\nG        D\nMade up words for a made up song\nEm      C\nThe second line of words';

/* ── one console and its store ── */
async function world(root){
  const F = makeDb();
  const C = makeConsole(root, { db: F.db });
  const run = C.run;
  run('window.__syncs = 0; builtSongsSync = () => { window.__syncs++; return Promise.resolve(); };');
  C.box.confirms = []; C.box.prompts = []; C.box.alerts = [];
  C.box.confirmAnswer = true; C.box.promptAnswer = null;
  C.box.confirm = m => { C.box.confirms.push(String(m)); return C.box.confirmAnswer; };
  C.box.prompt = m => { C.box.prompts.push(String(m)); return C.box.promptAnswer; };
  C.box.alert = m => { C.box.alerts.push(String(m)); };
  await run('teacherSbLoad()'); await settle(C);
  const mark = () => F.st.writes.length;
  const since = m => F.st.writes.slice(m).map(w => (w.op === 'delete' ? 'del ' : 'set ') + w.path);
  return { F, C, run, mark, since };
}
async function settle(C){
  for(let i = 0; i < 400; i++){
    await C.quiesce();
    if(!C.run('sbBusy') && !C.run('tqs && tqs.pdfReading')){ await C.quiesce(); return; }
    await new Promise(r => setTimeout(r, 5));
  }
}
/* The page's own routes: a click on a data-sb-act button, a field typed in, a file picked. */
const click = (W, act) => { W.C.box.__ev = { target: { closest: s => s === '[data-sb-act]' ? { dataset: { sbAct: act }, disabled: false } : null } }; W.run('sbClick(__ev)'); };
const type = (W, field, value) => { W.C.box.__ev = { target: { matches: s => s === '[data-tqs-field]', dataset: { tqsField: field }, value } }; W.run('sbInput(__ev)'); };
const pick = (W, kind, file) => { W.C.box.__ev = { target: { matches: s => s === (kind === 'mp3' ? '[data-tqs-mp3]' : '[data-tqs-pdf]'), files: [file] } }; W.run('sbChange(__ev)'); };
const doc = (W, id) => W.F.S.get('builtSongs/' + id);
const list = W => (W.F.S.get('builtSongsMeta/list') || {}).songs || {};
const sameSet = (a, b) => J([...a].sort()) === J([...b].sort());
const pieces = (id, bytes) => Array.from({ length: Math.ceil(bytes.length / 900000) }, (_, i) => `songFiles/${id}/pieces/${i}`);
/* What the Song files writer writes for one copy: the head (uploading, then ready) and each piece. */
const upload = (id, bytes) => ['set songFiles/' + id, ...pieces(id, bytes).map(p => 'set ' + p), 'set songFiles/' + id];
const delCopy = (id, bytes) => [...pieces(id, bytes).map(p => 'del ' + p), 'del songFiles/' + id];

async function newSong(W, title, artist, text){
  click(W, 'quick-new'); await settle(W.C);
  type(W, 'title', title); type(W, 'artist', artist); type(W, 'text', text);
  return W.run('tqs.id');
}
async function publish(W){ click(W, 'tqs-publish'); await settle(W.C); }

/* pdf.js, made up: a file's bytes name its pages; each page is items laid out word by word. */
function fakePdfjs(pages){
  return { getDocument: ({ data }) => { const key = String.fromCharCode(...data.subarray(0, 12)); const pg = pages[key];
    return { promise: pg ? Promise.resolve({ numPages: pg.length, getPage: async n => ({ items: pg[n - 1] }), destroy(){} }) : Promise.reject(new Error('no such made-up pdf')) }; } };
}
const pdfFile = (name, key) => { const b = new TextEncoder().encode(key.padEnd(12, ' ') + '\n%PDF-1.4 made up'); return { name, size: b.length, type: 'application/pdf', arrayBuffer: async () => b.slice().buffer }; };
const words = (lines) => lines.flatMap(([y, parts]) => parts.map(([x, s]) => ({ s, x, y, w: s.length * 6, h: 10 })));

/* A function's text from a site file: from `head` to its matching close brace ('' when not found). */
function cutFn(src, head){
  const i = src.indexOf(head);
  let j = i < 0 ? -1 : src.indexOf('{', i + head.length - 1), depth = 0;
  for(; j >= 0 && j < src.length; j++){ if(src[j] === '{') depth++; else if(src[j] === '}'){ depth--; if(!depth) break; } }
  return i >= 0 && j > i && j < src.length ? src.slice(head.startsWith('const ') ? i + head.length : i, j + 1) : '';
}

async function runCases(root){
  const out = [];
  const ok = (cond, name) => out.push({ ok: !!cond, name });
  const allWrites = [];
  const done = W => { allWrites.push(...W.F.st.writes); ok(W.F.st.violations.length === 0, `the rules' shapes: every write passes (${W.F.st.violations.slice(0, 2).join('; ') || 'no violation'})`); };

  /* 1. A new song, no recording; an edit; a recording added, replaced, removed; Delete… */
  {
    const W = await world(root);
    const id = await newSong(W, '  Made Up Song  ', ' Nobody Real ', 'Just some words with no chords at all');
    const html0 = W.run('tqsPageHtml()');
    ok(/^sb-[a-z0-9]{12}$/.test(id) && W.run('sbSel') === id && !W.run('sbPublished.has(sbSel)'), `"+ Quick song" opens a new quick song with a fresh 'sb-' id not on the list (${id})`);
    ok(/data-tqs-why="text" role="status">No chord line yet: a chord line is a line with only chord names, like G  D  Em  C</.test(html0) && /data-tqs-pub disabled/.test(html0),
      'a chart with no chord line: the reason in plain words beside the chart, Publish off');
    let m = W.mark();
    await W.run('tqsPublish()'); await settle(W.C);
    ok(W.since(m).length === 0 && /^Not published: No chord line yet/.test(W.run('sbNote')), `a refused doc writes nothing and says why (${W.run('sbNote').slice(0, 60)})`);
    type(W, 'text', CHART);
    const d0 = W.run('tqsDocOf()');
    ok(d0.song.text === CHART_NORM && d0.title === 'Made Up Song' && d0.artist === 'Nobody Real', 'the text saved: CRLF and CR made LF, tabs four spaces, line-end spaces and the empty end lines gone; title and artist trimmed');
    ok(J(d0.audio) === J(W.run('QS_NO_REC')) && !('times' in d0.song) && W.run('quickSongCheck(tqs.id, tqsDocOf()).length') === 0 && !/data-tqs-pub disabled/.test(W.run('tqsPageHtml()')),
      'no recording: the doc carries QS_NO_REC exactly, no times; quickSongCheck returns [] on it and Publish is on');
    m = W.mark(); click(W, 'tqs-publish'); await settle(W.C);
    const v1 = list(W)[id];
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && v1 > 0, `Publish (new, no recording) writes exactly the song and the list: ${J(W.since(m))}`);
    const s1 = Object.assign({}, doc(W, id)); delete s1.savedAt;
    ok(doc(W, id).savedAt === TS && J(W.run('sbCanon')(s1)) === J(W.run('sbCanon')(d0)) && W.run('builtSongCheck')(id, s1).length === 0, 'the stored song is the exact doc the page showed, savedAt the server time, and it passes builtSongCheck');
    ok(/^Published "Made Up Song"/.test(W.run('tqs.done')) && /\+ Another quick song/.test(W.run('tqsPageHtml()')) && !W.run('tqsDirty()') && W.run('window.__syncs') === 1 && /Quick song · Published/.test(W.run('tqsPageHtml()')),
      'after Publish: "on the Songs page", "+ Another quick song", nothing unsaved, the Songs view synced');
    ok(/data-tqs-pub disabled/.test(W.run('tqsPageHtml()')) && /Nothing has changed since the published song/.test(W.run('tqsPageHtml()')), 'nothing changed: Publish is off and says so');
    /* edit */
    type(W, 'text', CHART_NORM + '\nC  G\nOne more made up line');
    ok(W.run('tqsDirty()'), 'an edit marks the page as changed');
    m = W.mark(); await publish(W);
    const v2 = list(W)[id];
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && v2 > v1 && W.C.box.confirms.some(c => /^Publish your changes to "Made Up Song"/.test(c)), `an edit: asks once, writes the song and the list, a later edit number (${v1} -> ${v2})`);
    /* a recording added: nothing written while it levels */
    m = W.mark(); pick(W, 'mp3', fileOf('made-up-a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const recA = W.run('tqs.rec && tqs.rec.audio'), idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    ok(W.since(m).length === 0 && recA && recA.id === idA && recA.sha256 === sha(LEVELLED.A) && recA.sourceSha256 === sha(SRC.A) && recA.bytes === LEVELLED.A.length && /^Levelled: /.test(W.run('tqs.recNote')),
      `an mp3 picked: levelled as the Volume step does, id <song id>-<8 hex> (${recA && recA.id}), kept in this tab, nothing written`);
    m = W.mark(); await publish(W);
    const w3 = W.since(m), up = upload(idA, LEVELLED.A);
    ok(J(w3.slice(0, up.length)) === J(up) && sameSet(w3.slice(up.length), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && doc(W, id).audio.id === idA,
      `a recording added: uploaded BEFORE the transaction (${up.length} writes), then the song and the list, nothing else (${w3.length} writes)`);
    /* replaced */
    m = W.mark(); pick(W, 'mp3', fileOf('made-up-b.mp3', SRC.B, SRC_SEC.B)); await settle(W.C);
    const idB = id + '-' + sha(LEVELLED.B).slice(0, 8);
    await publish(W);
    const w4 = W.since(m), upB = upload(idB, LEVELLED.B), dA = delCopy(idA, LEVELLED.A);
    ok(J(w4) === J([...upB, ...w4.slice(upB.length, upB.length + 2), ...dA]) && sameSet(w4.slice(upB.length, upB.length + 2), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && !W.F.S.has('songFiles/' + idA) && W.F.S.has('songFiles/' + idB),
      `the recording replaced: the new copy uploaded, the song and the list, THEN the old copy deleted (${w4.length} writes)`);
    ok(/Students who have the song open now keep the old version, or lose its sound, until they reload\.$/.test(W.C.box.confirms.at(-1)) && /open now keep the old version until they reload\.$/.test(W.C.box.confirms.at(-2)),
      'R2-2: the question says students with the song open lose its sound when the recording is replaced (a recording added: they keep the old version)');
    /* removed */
    click(W, 'tqs-rec-remove'); await settle(W.C);
    m = W.mark(); await publish(W);
    const w5 = W.since(m);
    ok(J(w5.slice(2)) === J(delCopy(idB, LEVELLED.B)) && sameSet(w5.slice(0, 2), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && J(doc(W, id).audio) === J(W.run('QS_NO_REC')),
      'the recording removed: the song back on the no-recording mark, its copy deleted after the transaction');
    ok(/open now keep the old version, or lose its sound, until they reload\.$/.test(W.C.box.confirms.at(-1)), 'R2-2: the recording removed: the question says students with the song open lose its sound');
    /* Delete…: a wrong title deletes nothing; the typed title deletes the song */
    W.C.box.promptAnswer = 'Not the title';
    m = W.mark(); click(W, 'tqs-delete'); await settle(W.C);
    ok(W.since(m).length === 0 && /Nothing was deleted/.test(W.run('sbNote')) && W.run('tqs') !== null, 'Delete… with a wrong title deletes nothing');
    W.C.box.promptAnswer = 'Made Up Song';
    m = W.mark(); click(W, 'tqs-delete'); await settle(W.C);
    ok(sameSet(W.since(m), ['set builtSongsMeta/list', 'del builtSongs/' + id]) && W.run('tqs') === null && W.run('sbSel') === null && !(id in list(W)), 'Delete… with the typed title: the builder\'s own Delete (one transaction); the page let go');
    done(W);
  }

  /* 2. A recording on a new song; "+ Another quick song"; the recording refused; a request's title; escaping */
  {
    const W = await world(root);
    const id1 = await newSong(W, 'First Made Up', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    let m = W.mark(); await publish(W);
    const idA = id1 + '-' + sha(LEVELLED.A).slice(0, 8), up = upload(idA, LEVELLED.A), w = W.since(m);
    ok(J(w.slice(0, up.length)) === J(up) && sameSet(w.slice(up.length), ['set builtSongs/' + id1, 'set builtSongsMeta/list']) && !W.C.box.confirms.length,
      'a new song with a recording: the copy, then the song and the list; a first Publish asks nothing');
    click(W, 'tqs-another'); await settle(W.C);
    const id2 = W.run('tqs.id');
    type(W, 'title', 'Second Made Up'); type(W, 'text', 'Am  F\nwords');
    m = W.mark(); await publish(W);
    ok(id2 !== id1 && sameSet(W.since(m), ['set builtSongs/' + id2, 'set builtSongsMeta/list']) && id1 in list(W) && id2 in list(W) && doc(W, id1).audio.id === idA,
      'two songs in a row: "+ Another quick song" gives a new id; both on the list, the first untouched');
    /* the record refused: more than 10 cents off */
    click(W, 'quick-new'); await settle(W.C);
    W.run('window.__cents0 = sbCents; sbCents = () => ({ cents: 23.4, n: 9 });');
    m = W.mark(); pick(W, 'mp3', fileOf('c.mp3', SRC.C, SRC_SEC.C)); await settle(W.C);
    W.run('sbCents = window.__cents0;');
    ok(W.run('tqs.rec') === null && W.run('tqs.recNote') === 'This record is 23.4 cents above A = 440. A song more than 10 cents off cannot be published. Send the mp3 to Claude, who shifts it to A = 440 and sends it back.' && W.since(m).length === 0,
      'a record 23.4 cents off: refused in the builder\'s own words, no recording kept, nothing written');
    m = W.mark(); pick(W, 'mp3', { name: 'notes.txt', size: 9, type: 'text/plain', arrayBuffer: async () => new ArrayBuffer(9) }); await settle(W.C);
    ok(W.run('tqs.recNote') === 'That is not an mp3. Pick an .mp3 file.' && W.since(m).length === 0, 'a file that is not an mp3: the builder\'s words');
    /* a hidden character, a long dash, an empty title: by their fields */
    type(W, 'title', 'Made‮Up'); type(W, 'artist', 'A — B'); type(W, 'text', 'G C\nwords‏ here');
    const wy = W.run('tqsWhy(tqsDocOf())');
    ok(/hidden character/.test(wy.title[0]) && /long dash/.test(wy.artist[0]) && /^Line 2 of the chart has a hidden character \(U\+200F\)/.test(wy.text[0]) && !wy.general.length,
      `each reason by its own field: title (${wy.title.length}), artist (${wy.artist.length}), chart (${wy.text[0].slice(0, 46)}…)`);
    type(W, 'title', ''); type(W, 'artist', ''); type(W, 'text', 'G C\nwords');
    ok(W.run('tqsWhy(tqsDocOf())').title[0] === 'Type the song\'s title.', 'an empty title: "Type the song\'s title."');
    type(W, 'title', '\u200b\u200b');
    ok(/^The title has a hidden character/.test(W.run('tqsWhy(tqsDocOf())').title[0] || '') && /data-tqs-pub disabled/.test(W.run('tqsPageHtml()')), 'R2-9: a title of only zero-width spaces: the hidden-character reason by the title, Publish off');
    type(W, 'title', '');
    m = W.mark(); await publish(W);
    ok(W.since(m).length === 0, 'a refused doc (no title) writes nothing');
    /* escaping */
    type(W, 'title', '<b>Bold</b> & "made" up'); type(W, 'artist', '<img src=x onerror=alert(1)>'); type(W, 'text', '[<i>Verse</i>]\nG C\n<script>x</script>');
    const h = W.run('tqsPageHtml()');
    ok(!/<b>Bold|<img src=x|<script>x|<i>Verse/.test(h) && h.includes('&lt;b&gt;Bold&lt;/b&gt; &amp; &quot;made&quot; up') && h.includes('&lt;script&gt;x&lt;/script&gt;'), 'every typed value escaped where it is drawn (title, artist, chart)');
    /* leaving: Cancel keeps the page; OK lets it go */
    W.C.box.confirmAnswer = false;
    W.run("setTeacherView('songs')");
    ok(W.run('teacherView') === 'songbuilder' && W.run('tqs') !== null && /^Leave this quick song\? It is not published/.test(W.C.box.confirms.at(-1)), 'leaving the view with a page not published: asked, and Cancel stays');
    click(W, 'new'); await settle(W.C);
    ok(W.run('sbSel') !== 'new' && W.run('tqs') !== null, '"+ New song" with a page not published: Cancel stays');
    W.C.box.confirmAnswer = true;
    click(W, 'new'); await settle(W.C);
    ok(W.run('sbSel') === 'new' && W.run('tqs') === null, '"+ New song": OK lets the page go');
    /* a song request's title */
    W.run("teacherView = 'songrequests'");
    W.run("tqsStartFromRequest('  A Made Up Request  ')"); await settle(W.C);
    ok(W.run('teacherView') === 'songbuilder' && W.run('tqs.title') === 'A Made Up Request' && W.run('tqs.artist') === '' && W.run('sbSel') === W.run('tqs.id'), 'a song request\'s "Quick song": the Song builder on a new quick song with the title filled in');
    {
      const n0 = W.C.box.confirms.length;
      W.run("setTeacherView('songs')");
      const quiet = W.run('teacherView') === 'songs' && W.C.box.confirms.length === n0 && W.run('tqs') === null;
      W.run("teacherView = 'songrequests'"); W.run("tqsStartFromRequest('Another Made Up Request')"); await settle(W.C);
      type(W, 'artist', 'Somebody'); W.C.box.confirmAnswer = false;
      W.run("setTeacherView('songs')");
      const asked = W.run('teacherView') === 'songbuilder' && W.C.box.confirms.length === n0 + 1 && W.run('tqs') !== null;
      W.C.box.confirmAnswer = true;
      ok(quiet && asked, `R2-4: a page opened from a song request is left without a question when nothing was typed (${quiet}), and asks once something is (${asked})`);
    }
    done(W);
  }

  /* 3. Faults: a failed upload, a transaction that loses a race, another tab's change, an id already on the list */
  {
    const W = await world(root);
    const id = await newSong(W, 'Fault Song', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    W.F.st.failWrite = p => p.startsWith('songFiles/') && p.includes('/pieces/');
    let m = W.mark(); await publish(W);
    W.F.st.failWrite = null;
    ok(!W.since(m).some(p => /builtSongs/.test(p)) && !W.F.S.has('builtSongs/' + id) && /^Not published: .*did NOT finish uploading/.test(W.run('sbNote')) && W.run('tqs.rec.stored') === false,
      `a failed upload: no song and no list written, the line says so (${W.run('sbNote').slice(0, 70)})`);
    /* the race: another tab lists a song between the first try and Firestore's retry */
    const tx0 = W.F.db.runTransaction;
    W.F.db.runTransaction = async fn => {
      W.F.db.runTransaction = tx0;
      await fn({ get: r => r.get(), set(){}, update(){}, delete(){} });   // the first try, thrown away
      W.F.S.set('builtSongsMeta/list', { songs: Object.assign({}, list(W), { 'sb-othertab0001': 123 }), updatedAt: TS });
      return tx0(fn);
    };
    m = W.mark(); await publish(W);
    const idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    ok(list(W)['sb-othertab0001'] === 123 && id in list(W) && doc(W, id).audio.id === idA && /^set songFiles\//.test(W.since(m)[0]),
      'a transaction that loses a race: run again on the new list, the other tab\'s song kept, this one added (the copy, whose upload failed, sent again first)');
    /* another tab changes the published song: Publish refuses, writes nothing, the page says so */
    W.F.S.set('builtSongs/' + id, Object.assign({}, doc(W, id), { title: 'Changed Elsewhere' }));
    type(W, 'text', CHART_NORM + '\nD\nmore');
    m = W.mark(); await publish(W);
    ok(W.since(m).length === 0 && W.run('tqs.moved') && /changed, published, unpublished or deleted in another tab/.test(W.run('sbNote')) && /Load what is saved now/.test(W.run('tqsPageHtml()')),
      'another tab changed the published song: nothing written, the page says so and offers what is saved now');
    click(W, 'tqs-reload'); await settle(W.C);
    W.run(`sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    ok(W.run('tqs && tqs.title') === 'Changed Elsewhere' && !W.run('tqsDirty()'), 'Load what is saved now: the page made again from the store');
    /* a new song whose id another tab listed meanwhile */
    const id2 = await newSong(W, 'Clash', '', 'G\nw');
    W.F.S.set('builtSongsMeta/list', { songs: Object.assign({}, list(W), { [id2]: 5 }), updatedAt: TS });
    m = W.mark(); await publish(W);
    ok(W.since(m).length === 0 && /another tab/.test(W.run('sbNote')), 'a new song whose id is on the list already: nothing written');
    done(W);
  }

  /* 4. A published song with chord times (made up); a changed page left; the reserved id */
  {
    const W = await world(root);
    const id = 'sb-timedsong0001', aid = id + '-' + sha(LEVELLED.A).slice(0, 8);
    putCopy(W.F, aid, LEVELLED.A, SRC_SEC.A);
    const timed = { v: 1, title: 'Timed Made Up', artist: 'Nobody', audio: { id: aid, bytes: LEVELLED.A.length, sha256: sha(LEVELLED.A), durationSec: SRC_SEC.A, centsOff: 0 },
      song: { kind: 'sheet', text: 'G   C\nwords\nD   G\nmore words', times: [0.5, 2, 4, 6] } };
    W.F.S.set('builtSongs/' + id, Object.assign({ savedAt: TS }, timed));
    W.F.S.set('builtSongsMeta/list', { songs: { [id]: 77 }, updatedAt: TS });
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run(`sbOpen(${J(id)})`); await settle(W.C);
    ok(W.run("tqs && tqs.id") === id && J(W.run('tqsDocOf()').song.times) === J(timed.song.times) && !W.run('tqsDirty()') && W.run('tqs.rec.stored'),
      'a published quick song with times opens on its page: the times kept while the text and the recording are the same');
    type(W, 'title', 'Timed Made Up Again');
    ok(J(W.run('tqsDocOf()').song.times) === J(timed.song.times), 'the title changed: the times kept');
    type(W, 'text', timed.song.text + '\nEm\nan added line');
    ok(!('times' in W.run('tqsDocOf()').song) && W.run('tqsTimes(tqsDocOf().song.text).gone') === "This song's chord timing was removed because the chart changed." && /This song&#39;s chord timing was removed because the chart changed\.|This song's chord timing was removed because the chart changed\./.test(W.run('tqsPageHtml()')),
      'the text edited: the times dropped and the one line says why');
    let m = W.mark(); await publish(W);
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && !('times' in doc(W, id).song) && list(W)[id] > 77, 'published without the times, a later edit number than the list\'s');
    type(W, 'text', timed.song.text);
    click(W, 'tqs-rec-remove'); await settle(W.C);
    ok(!('times' in W.run('tqsDocOf()').song) && W.run('tqsDocOf()').audio.id === 'no-recording', 'the recording removed: the doc on the no-recording mark');
    /* left with the recording removed and not published: asked; the published song's recording stays (it is not the page's) */
    W.C.box.confirmAnswer = true;
    m = W.mark(); W.run("setTeacherView('songs')"); await settle(W.C); await new Promise(r => setTimeout(r, 30)); await settle(W.C);
    ok(W.since(m).length === 0 && W.F.S.has('songFiles/' + aid) && W.run('tqs') === null && /^Leave "Timed Made Up Again"\? Your changes are not published/.test(W.C.box.confirms.at(-1)),
      'a published page left with its recording removed and not published (asked first): nothing written, the published song keeps its recording');
    W.run("teacherView = 'songbuilder'");
    /* A tripwire: a made-up head under the reserved id (none exists in the real store), so a delete of it would land. */
    W.F.S.set('songFiles/no-recording', { tripwire: true });
    m = W.mark(); await W.run("tqsDeleteRec('no-recording')"); await W.run("tqsDeleteRec(QS_NO_REC.id)"); await settle(W.C);
    ok(W.since(m).length === 0 && W.F.S.has('songFiles/no-recording'), 'tqsDeleteRec(\'no-recording\') deletes nothing (the reserved id is never a file)');
    W.F.S.delete('songFiles/no-recording');
    done(W);
  }

  /* 5. Read a pdf: its text into the box; a picture said plainly; a page left with nothing typed asks nothing */
  {
    const W = await world(root);
    W.C.box.__pdfjs = fakePdfjs({
      'chordsheet  ': [words([[100, [[50, 'G'], [110, 'D']]], [115, [[50, 'Made'], [80, 'up'], [100, 'words'], [140, 'here']]]])],
      'scanned     ': [[]],
    });
    W.run('pcSheetLoadPdfjs = async () => __pdfjs; sbPdfPageItems = async page => page.items;');
    click(W, 'quick-new'); await settle(W.C);
    ok(W.run('tqsLeaveOk()') && W.C.box.confirms.length === 0, 'an empty page asks nothing when it is left');
    click(W, 'quick-new'); await settle(W.C);
    let m = W.mark(); pick(W, 'pdf', pdfFile('made-up.pdf', 'chordsheet')); await settle(W.C);
    const text = W.run('tqs.text');
    ok(/G\s+D/.test(text) && /Made up words\s+here/.test(text) && /^\d+ lines? read from made-up\.pdf/.test(W.run('tqs.textNote')) && W.since(m).length === 0 && W.run('quickSongCheck(tqs.id, Object.assign(tqsDocOf(), { title: "T" })).length') === 0,
      `a pdf with text: read into the box (${J(text)}), a chord line found, nothing written`);
    pick(W, 'pdf', pdfFile('scan.pdf', 'scanned')); await settle(W.C);
    ok(/^scan\.pdf has no text to read: it is a picture/.test(W.run('tqs.textNote')) && W.run('tqs.text') === text, 'a pdf that is a picture: said plainly, the box kept');
    pick(W, 'pdf', { name: 'x.pdf', size: 5, type: 'application/pdf', arrayBuffer: async () => new TextEncoder().encode('hello').buffer }); await settle(W.C);
    ok(/^x\.pdf was not read: it is not a pdf\./.test(W.run('tqs.textNote')), 'a file that is not a pdf: said');
    done(W);
  }

  /* 6. Review 2, R2-1: the stored copy deleted (another tab's Manage → Song files) between the upload and the
     transaction: refused, nothing written; the next Publish uploads the tab's levelled copy again and publishes. */
  {
    const W = await world(root);
    const id = await newSong(W, 'Gone Copy', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    const tx0 = W.F.db.runTransaction;
    W.F.db.runTransaction = async fn => {
      W.F.db.runTransaction = tx0;
      for(const p of [...W.F.S.keys()]) if(p === 'songFiles/' + idA || p.startsWith('songFiles/' + idA + '/')) W.F.S.delete(p);
      return tx0(fn);
    };
    let m = W.mark(); await publish(W);
    ok(!W.F.S.has('builtSongs/' + id) && !W.since(m).some(p => /builtSongs/.test(p)) && /missing or unfinished\. Nothing was written\. Press Publish again/.test(W.run('sbNote')),
      `R2-1: the copy deleted before the transaction: no song written, the line says to press Publish again (${W.run('sbNote').slice(0, 80)})`);
    m = W.mark(); await publish(W);
    const up = upload(idA, LEVELLED.A), w = W.since(m);
    ok(J(w.slice(0, up.length)) === J(up) && sameSet(w.slice(up.length), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && doc(W, id).audio.id === idA && W.F.S.has('songFiles/' + idA),
      `R2-1: the next Publish uploads the tab's copy again, then the song and the list (${w.length} writes)`);
    done(W);
  }

  /* 7. Review 2, R2-3 (and M10): a reason for no field (the id is a song in the site's code) is drawn ABOVE the Publish
     button, whose words say "marked above"; Publish writes nothing. */
  {
    const W = await world(root);
    const id = await newSong(W, 'General Reason', '', CHART);
    W.run(`window.__acts0 = window.CLASS_ACTIVITIES; window.CLASS_ACTIVITIES = [{ id: ${J(id)} }];`);
    const h = W.run('tqsPageHtml()'), g = h.indexOf('data-tqs-why="general"'), b = h.indexOf('data-tqs-pub'), w = W.run('tqsWhy(tqsDocOf())');
    ok(/is already a song in the site's code/.test(w.general[0] || '') && g > 0 && b > g && /data-tqs-pub disabled/.test(h) && /Fix the line marked above first\./.test(h),
      `R2-3: a general reason (${(w.general[0] || 'none').slice(0, 50)}) sits above the Publish button that says "marked above" (reason at ${g}, button at ${b})`);
    const m = W.mark(); await W.run('tqsPublish()'); await settle(W.C);
    ok(W.since(m).length === 0 && /^Not published: The id .* is already a song in the site's code/.test(W.run('sbNote')), 'M10: an id that is a song in the site\'s code: Publish writes nothing');
    W.run('window.CLASS_ACTIVITIES = window.__acts0;');
    done(W);
  }

  /* 8. Review 2, R2-10: a clean published page that owns a stored copy (a Publish that failed after its upload, then
     Remove recording) follows another tab's change, and lets that copy go: no recording orphaned. */
  {
    const W = await world(root);
    const id = await newSong(W, 'Orphan Check', '', CHART);
    await publish(W);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    W.F.st.failWrite = p => p.startsWith('builtSongs/');
    await publish(W);
    W.F.st.failWrite = null;
    click(W, 'tqs-rec-remove'); await settle(W.C);
    const setUp = W.F.S.has('songFiles/' + idA) && !W.run('tqsDirty()') && W.run('tqs.mine.has(' + J(idA) + ')');
    W.F.S.set('builtSongs/' + id, Object.assign({}, doc(W, id), { title: 'Changed In Another Tab' }));
    const m = W.mark();
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C); W.run('teacherSbPaint()'); await settle(W.C);
    await new Promise(r => setTimeout(r, 30)); await settle(W.C);
    ok(setUp && W.run('tqs && tqs.title') === 'Changed In Another Tab' && J(W.since(m)) === J(delCopy(idA, LEVELLED.A)) && !W.F.S.has('songFiles/' + idA),
      `R2-10: a clean page replaced by another tab's change lets its own stored copy go (set up ${setUp}; writes ${J(W.since(m))})`);
    done(W);
  }

  /* 9. Review 2, R2-11: no Unpublish. No path on the page deletes builtSongs/{id} but Delete… with the typed title: every
     button the published page draws pressed (the right title typed into any prompt), the old route too; then Delete…
     cancelled, then typed. In the source: no delete of its own (Delete… is the builder's sbDeleteSong, called once). */
  {
    const W = await world(root);
    const id = await newSong(W, 'Kept Song', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    await publish(W);
    const h = W.run('tqsPageHtml()'), acts = new Set([...h.matchAll(/data-sb-act="([^"]+)"/g)].map(x => x[1]));
    ok(!/Unpublish/.test(h) && acts.has('tqs-delete') && /To take it off students' Songs page for now, press Hidden on its row in the Songs view\. Delete… removes it for good\./.test(h),
      `R2-11: the published page has no Unpublish, has Delete…, and names the reversible way (Hidden in the Songs view); its buttons: ${[...acts].join(', ')}`);
    acts.add('tqs-unpublish'); acts.delete('tqs-delete');
    W.C.box.promptAnswer = 'Kept Song'; W.C.box.confirmAnswer = true;
    let m = W.mark();
    for(const a of acts){ W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C); click(W, a); await settle(W.C); await new Promise(r => setTimeout(r, 10)); await settle(W.C); }
    const dels = W.since(m).filter(p => /^del builtSongs\//.test(p));
    ok(!dels.length && id in list(W) && W.F.S.has('builtSongs/' + id), `R2-11: ${acts.size} other paths pressed (${[...acts].join(', ')}): the song is never deleted (${dels.length} deletes)`);
    W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    W.C.box.promptAnswer = null;
    m = W.mark(); click(W, 'tqs-delete'); await settle(W.C);
    const kept = W.since(m).length === 0 && W.F.S.has('builtSongs/' + id);
    W.C.box.promptAnswer = 'Kept Song';
    m = W.mark(); click(W, 'tqs-delete'); await settle(W.C); await new Promise(r => setTimeout(r, 10)); await settle(W.C);
    const idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    ok(kept && sameSet(W.since(m), ['set builtSongsMeta/list', 'del builtSongs/' + id, ...delCopy(idA, LEVELLED.A)]) && !W.F.S.has('builtSongs/' + id),
      'R2-11: Delete… cancelled deletes nothing; with the typed title it deletes the song, its list entry and its recording');
    const src = readFileSync(join(root, PART), 'utf8');
    ok(!/\btx\.delete\(|\.doc\([^)]*\)\.delete\(|\brunTransaction\b[\s\S]*?\.delete\(\s*sref/.test(src) && (src.match(/\bsbDeleteSong\(/g) || []).length === 1 && !/function tqsUnpublish|tqs-unpublish/.test(src),
      `R2-11: ${PART} deletes no document of its own (Delete… calls the builder's sbDeleteSong once; no Unpublish left)`);
    done(W);
  }

  /* 10. A page never published that uploaded a copy (its Publish failed after the upload): left (asked), the copy goes. */
  {
    const W = await world(root);
    const id = await newSong(W, 'Never Published', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const idA = id + '-' + sha(LEVELLED.A).slice(0, 8);
    W.F.st.failWrite = p => p.startsWith('builtSongs/');
    await publish(W);
    W.F.st.failWrite = null;
    const up = W.F.S.has('songFiles/' + idA) && !W.F.S.has('builtSongs/' + id);
    W.C.box.confirmAnswer = true;
    const m = W.mark(); W.run("setTeacherView('songs')"); await settle(W.C); await new Promise(r => setTimeout(r, 30)); await settle(W.C);
    ok(up && J(W.since(m)) === J(delCopy(idA, LEVELLED.A)) && W.run('tqs') === null && /^Leave this quick song\? It is not published/.test(W.C.box.confirms.at(-1)),
      'a page never published, left (asked first): the copy its failed Publish uploaded is deleted, nothing else written');
    W.run("teacherView = 'songbuilder'");
    done(W);
  }

  /* 11. Review 2, R2-8: a published song's STORED recording in the preview, when this tab's merge no longer lists the
     song (another tab took it off, then this tab synced): one line says so, rather than only "not ready". */
  {
    const W = await world(root);
    const id = 'sb-storedrec0001', aid = id + '-' + sha(LEVELLED.A).slice(0, 8);
    putCopy(W.F, aid, LEVELLED.A, SRC_SEC.A);
    const d = { v: 1, title: 'Stored Rec', artist: '', audio: { id: aid, bytes: LEVELLED.A.length, sha256: sha(LEVELLED.A), durationSec: SRC_SEC.A, centsOff: 0 }, song: { kind: 'sheet', text: 'G  C\nwords' } };
    W.F.S.set('builtSongs/' + id, Object.assign({ savedAt: TS }, d));
    W.F.S.set('builtSongsMeta/list', { songs: { [id]: 3 }, updatedAt: TS });
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run(`sbOpen(${J(id)})`); await settle(W.C);
    const pv = () => W.run('tqsPvHtml(tqsPvBuild().act)');
    W.run('songFilesSetBuilt({})');
    const off = pv();
    W.run(`songFilesSetBuilt({ ${J(aid)}: { file: ${J(aid + '.mp3')}, bytes: ${LEVELLED.A.length}, sha256: ${J(sha(LEVELLED.A))}, durationSec: ${SRC_SEC.A} } })`);
    const on = pv();
    ok(W.run('tqs && tqs.id') === id && /data-tqs-pvnorec/.test(off) && /Pick the mp3 again to hear it here\./.test(off) && !/data-tqs-pvnorec/.test(on),
      'R2-8: the stored recording not on this tab\'s list: the preview says so in one line; listed: no line');
    done(W);
  }

  /* 12. Review 2, R2-5: app/boot.js's signOut, cut out and run on this console: with changes not published it asks
     BEFORE anything is signed out, and "stay" signs nothing out and keeps the page. On a student's page
     (IS_TEACHER_MODE false) it never asks; without the console part (no tqsLeaveOk) it never asks. */
  {
    const boot = readFileSync(join(root, 'app', 'boot.js'), 'utf8'), fn = cutFn(boot, 'async function signOut(anyway){');
    const stubs = (teacher) => `var IS_TEACHER_MODE = ${teacher}; var _signOutBusy = false, _signOutReloading = false, _authUserSwapped = false, currentUser = { uid: 'made-up' };
      var __outs = 0, __reloads = 0; var auth = { signOut: async () => { __outs++; } }; async function flushBeforeLeaving(){ return true; } function showUnsavedNotice(){}
      location.reload = () => { __reloads++; }; var __signOut = ${fn ? fn.replace(/^async function signOut/, 'async function') : 'null'};`;
    const W = await world(root);
    W.run(stubs(true));
    await newSong(W, 'Sign Out Song', '', CHART);
    W.C.box.confirmAnswer = false;
    const n0 = W.C.box.confirms.length;
    await W.run('__signOut()');
    const stayed = W.C.box.confirms.length === n0 + 1 && /^Leave this quick song\? It is not published/.test(W.C.box.confirms.at(-1)) && W.run('__outs') === 0 && W.run('__reloads') === 0 && !W.run('_signOutBusy') && W.run('tqs') !== null;
    W.C.box.confirmAnswer = true;
    await W.run('__signOut()');
    const left = W.C.box.confirms.length === n0 + 2 && W.run('__outs') === 1 && W.run('__reloads') === 1 && W.run('tqs') === null;
    ok(!!fn && stayed && left, `R2-5: Sign out with a quick song not published asks first: "stay" signs nothing out and keeps the page (${stayed}); OK signs out once (${left})`);
    const S = await world(root);
    S.run(stubs(false));
    await newSong(S, 'Student Page', '', CHART);
    const s0 = S.C.box.confirms.length;
    await S.run('__signOut()');
    const B = vm.createContext({ sessionStorage: { clear(){} }, location: {} });
    vm.runInContext(stubs(true).replace(/location\.reload = /, 'location.reload = '), B);
    await vm.runInContext('__signOut()', B);
    ok(S.C.box.confirms.length === s0 && S.run('__outs') === 1 && S.run('__reloads') === 1 && vm.runInContext('__outs + __reloads', B) === 2,
      'R2-5: IS_TEACHER_MODE false: Sign out never asks (signed out at once); no console part loaded (no tqsLeaveOk): signed out at once');
    done(W); done(S);
  }

  /* 13. Review 2, R2-6: app/start.js's busyReason, cut out and run on this console: the update reload waits while the
     quick song page has changes not published, or while its Publish writes; not on a clean page. */
  {
    const start = readFileSync(join(root, 'app', 'start.js'), 'utf8'), body = cutFn(start, 'const busyReason = () => ');
    const W = await world(root);
    W.run(`var recState = {}, shuffleDrills = {}, deckDrills = {}, earDrills = {}, powerNames = {}, ecRuns = {}, ncLive = false, chcLive = false, pcState = null; function cardGamesBusy(){ return null; }
      var anyValue = (obj, fn) => Object.keys(obj || {}).some(k => obj[k] && fn(obj[k]));
      var __busy = ${body ? '() => ' + body : '() => "not found"'};`);
    const B = () => { try { return W.run('__busy()'); } catch(e) { return 'threw: ' + e.message; } };
    const seen = [['no page', B(), null]];
    click(W, 'quick-new'); await settle(W.C); seen.push(['an empty page', B(), null]);
    type(W, 'title', 'Reload Song'); type(W, 'text', CHART); seen.push(['typed, not published', B(), 'quicksong']);
    let rel = null; const tx0 = W.F.db.runTransaction;
    W.F.db.runTransaction = fn => new Promise(res => { rel = () => { W.F.db.runTransaction = tx0; res(tx0(fn)); }; });
    click(W, 'tqs-publish'); await W.C.quiesce();
    seen.push(['Publish writing', W.run('sbBusy') === 'publish' ? B() : 'not writing', 'quicksong']);
    rel(); await settle(W.C);
    seen.push(['published', W.run('tqs.listed') ? B() : 'not published', null]);
    type(W, 'text', CHART_NORM + '\nC\nmore'); seen.push(['an edit not published', B(), 'quicksong']);
    const good = seen.filter(([, got, want]) => got === want);
    ok(!!body && good.length === seen.length, `R2-6: the update reload waits for the quick song page only while it has changes or writes (${good.length} of ${seen.length}): ${seen.map(([l, g]) => l + ' → ' + J(g)).join(', ')}`);
    done(W);
  }

  /* 14. Review 2, R2-7: guards on data that no case above turned red when broken (the reviewer's mutation numbers). */
  {
    const W = await world(root);
    /* M5: the page's beforeunload listener asks while it has changes or writes, not when it is clean. */
    const ls = {};
    W.C.box.addEventListener = (t, f) => { (ls[t] = ls[t] || []).push(f); };
    const unloadAsks = () => { const e = { returnValue: undefined, p: false, preventDefault(){ this.p = true; } }; (ls.beforeunload || []).forEach(f => f(e)); return e.p; };
    const id = await newSong(W, 'Guard Song', '', CHART);
    W.run("tqsMounted({ querySelector: s => s === '[data-tqs]' ? {} : null }, null)");   // the page mounted (this world paints into an inert box)
    const dirtyAsks = unloadAsks();
    /* M2: while Publish writes, the page cannot be left by another console view, even when OK would be pressed (a song
       picked in the list is refused earlier, by sbOpen's own sbBusy test). */
    let rel = null; const tx0 = W.F.db.runTransaction;
    W.F.db.runTransaction = fn => new Promise(res => { rel = () => { W.F.db.runTransaction = tx0; res(tx0(fn)); }; });
    click(W, 'tqs-publish'); await W.C.quiesce();
    W.C.box.confirmAnswer = true;
    const a0 = W.C.box.alerts.length, writing = W.run('sbBusy') === 'publish';
    W.run("setTeacherView('songs')");
    const heldView = W.run('teacherView') === 'songbuilder' && W.run('tqs && tqs.id') === id;
    const heldPick = W.run('sbSel') === id && W.run('tqs && tqs.id') === id && W.C.box.alerts.length === a0 + 1 && /^Wait a moment: the quick song is being saved\./.test(W.C.box.alerts.at(-1));
    const writeAsks = unloadAsks();
    rel(); await settle(W.C);
    ok(writing && heldView && heldPick && W.run('tqs && tqs.listed') && id in list(W), `M2: leaving for another view while Publish writes is refused and says why (${heldView}, ${heldPick}); the Publish then lands`);
    ok(dirtyAsks && writeAsks && !unloadAsks(), `M5: the browser's own question (beforeunload): asks with changes (${dirtyAsks}) and while writing (${writeAsks}); not on the published page (${!unloadAsks()})`);
    /* M18: picking another song in the list with changes not published asks; Cancel stays on the page. */
    /* A broken copy that let the page go above would leave nothing to test here: back on the song's page. */
    W.run("teacherView = 'songbuilder'"); if(W.run('tqs && tqs.id') !== id){ W.run(`sbSel = null; sbOpen(${J(id)})`); await settle(W.C); }
    const other = W.run('tqs && tqs.id');
    type(W, 'text', CHART_NORM + '\nAm\nanother made up line');
    W.C.box.confirmAnswer = false;
    const c0 = W.C.box.confirms.length;
    W.F.S.set('builtSongs/sb-pickother00001', { v: 1, title: 'Other', artist: '', audio: W.run('Object.assign({}, QS_NO_REC)'), song: { kind: 'sheet', text: 'G\nw' }, savedAt: TS });
    W.F.S.set('builtSongsMeta/list', { songs: Object.assign({}, list(W), { 'sb-pickother00001': 9 }), updatedAt: TS });
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run('sbOpen("sb-pickother00001")');
    const stay = W.run('sbSel') === other && W.run('tqs && tqs.id') === other && W.run('tqsDirty()') && W.C.box.confirms.length === c0 + 1 && /^Leave "Guard Song"\? Your changes are not published/.test(W.C.box.confirms.at(-1));
    W.C.box.confirmAnswer = true;
    W.run('sbOpen("sb-pickother00001")');
    ok(stay && W.run('sbSel') === 'sb-pickother00001' && W.run('tqs && tqs.id') === 'sb-pickother00001', `M18: picking another song with changes not published asks; Cancel stays with the changes (${stay}), OK opens the other song`);
    /* M30: the list filled by another tab (the page's own read not refreshed): the transaction refuses, nothing written. */
    W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    type(W, 'title', 'Guard Song Edited');
    const full = {}; for(let k = 0; k < W.run('BS_MAX_SONGS'); k++) full['sb-fill' + String(k).padStart(8, '0')] = 1;
    const keep = W.F.S.get('builtSongsMeta/list');
    W.F.S.set('builtSongsMeta/list', { songs: Object.assign(full, { [id]: list(W)[id] }), updatedAt: TS });
    W.F.S.set('builtSongsMeta/list', { songs: Object.fromEntries(Object.entries(W.F.S.get('builtSongsMeta/list').songs).slice(-W.run('BS_MAX_SONGS'))), updatedAt: TS });
    let m = W.mark();
    const nid = await newSong(W, 'One Too Many', '', CHART);
    await publish(W);
    ok(W.since(m).length === 0 && !W.F.S.has('builtSongs/' + nid) && /the Songs page list already holds 200 built songs/.test(W.run('sbNote')), `M30: a full list (another tab): the transaction refuses a new song, nothing written (${W.run('sbNote').slice(0, 70)})`);
    W.F.S.set('builtSongsMeta/list', keep);
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    done(W);
  }
  {
    /* M8: a published song's chord times are dropped when its recording changes (a new mp3 picked), and the page says why. */
    const W = await world(root);
    const id = 'sb-timedrec00001', aid = id + '-' + sha(LEVELLED.A).slice(0, 8);
    putCopy(W.F, aid, LEVELLED.A, SRC_SEC.A);
    const timed = { v: 1, title: 'Timed Rec', artist: '', audio: { id: aid, bytes: LEVELLED.A.length, sha256: sha(LEVELLED.A), durationSec: SRC_SEC.A, centsOff: 0 },
      song: { kind: 'sheet', text: 'G   C\nwords\nD   G\nmore words', times: [0.5, 2, 4, 6] } };
    W.F.S.set('builtSongs/' + id, Object.assign({ savedAt: TS }, timed));
    W.F.S.set('builtSongsMeta/list', { songs: { [id]: 5 }, updatedAt: TS });
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run(`sbOpen(${J(id)})`); await settle(W.C);
    pick(W, 'mp3', fileOf('b.mp3', SRC.B, SRC_SEC.B)); await settle(W.C);
    const d = W.run('tqsDocOf()');
    let m = W.mark(); await publish(W);
    ok(W.run('tqs.rec.audio.id') !== aid && !('times' in d.song) && W.run('tqsTimes(tqsDocOf().song.text).gone') === '' && !('times' in doc(W, id).song) && W.since(m).includes('set builtSongs/' + id),
      'M8: a new recording on a timed song: its chord times dropped (the doc and the store), so old times never play over the new recording');
    /* M35 and M37: the published recording is never handed to delete after an edit, and sbDeleteAudio leaves a copy a listed song plays. */
    W.run('window.__delAsked = []; window.__sda = sbDeleteAudio; sbDeleteAudio = async (a, g) => { __delAsked.push(a); return __sda(a, g); };');
    const cur = W.run('tqs.rec.audio.id');
    type(W, 'title', 'Timed Rec Renamed');
    m = W.mark(); await publish(W);
    ok(!W.run('__delAsked').includes(cur) && W.F.S.has('songFiles/' + cur) && sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']), `M35: an edit keeps the published recording out of the deletes (asked to delete: ${J(W.run('__delAsked'))})`);
    W.run('sbDeleteAudio = window.__sda;');
    m = W.mark(); await W.run(`sbDeleteAudio(${J(cur)}, null)`); await settle(W.C);
    ok(W.since(m).length === 0 && W.F.S.has('songFiles/' + cur), 'M37: sbDeleteAudio on a copy a listed song plays deletes nothing');
    /* M28: a recording id another listed song has with OTHER bytes is refused by the field; Publish writes nothing. */
    const nid = await newSong(W, 'Id Clash', '', CHART);
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const mine = W.run('tqs.rec.audio.id');
    W.run(`sbPublished.set('sb-clashother001', { title: 'x', artist: '', ver: 1, audioId: ${J(mine)}, doc: { v: 1, title: 'x', artist: '', audio: { id: ${J(mine)}, bytes: 5, sha256: ${J('e'.repeat(64))}, durationSec: 5, centsOff: 0 }, song: {} } })`);
    m = W.mark(); await W.run('tqsPublish()'); await settle(W.C);
    ok(/is already sb-clashother001's, with other bytes/.test(W.run('tqsWhy(tqsDocOf())').rec[0] || '') && W.since(m).length === 0 && !W.F.S.has('builtSongs/' + nid), 'M28: another listed song\'s recording id with other bytes: refused by the recording field, nothing written');
    W.run(`sbPublished.delete('sb-clashother001')`);
    /* M13: a recording over 6:00 is refused in the builder's words, nothing kept. */
    click(W, 'quick-new'); await settle(W.C);
    const long = mp3Of(500000, 77);
    pick(W, 'mp3', fileOf('long.mp3', long, 361)); await settle(W.C);
    ok(W.run('tqs.rec') === null && /^This song is 6:01 long; the builder takes songs up to 6:00\. Send it to Claude\.$/.test(W.run('tqs.recNote')), `M13: a recording of 6:01 refused in the builder's words (${W.run('tqs.recNote').slice(0, 60)})`);
    done(W);
  }
  {
    /* M25: a pdf read over a chart in the box asks first; Cancel keeps the chart. */
    const W = await world(root);
    W.C.box.__pdfjs = fakePdfjs({ 'chordsheet  ': [words([[100, [[50, 'G'], [110, 'D']]], [115, [[50, 'Made'], [80, 'up'], [100, 'words'], [140, 'here']]]])] });
    W.run('pcSheetLoadPdfjs = async () => __pdfjs; sbPdfPageItems = async page => page.items;');
    await newSong(W, 'Pdf Over', '', CHART);
    W.C.box.confirmAnswer = false;
    const c0 = W.C.box.confirms.length;
    pick(W, 'pdf', pdfFile('made-up.pdf', 'chordsheet')); await settle(W.C);
    ok(W.run('tqs.text') === CHART && W.C.box.confirms.length === c0 + 1 && /^Put the text of made-up\.pdf in the box, in place of the chart there now\?/.test(W.C.box.confirms.at(-1)), 'M25: a pdf over a chart asks first; Cancel keeps the chart as it was');
    W.C.box.confirmAnswer = true;
    done(W);
  }

  /* Over every write of every case: only the allowed paths, never the reserved id. */
  const bad = allWrites.filter(w => !ALLOWED(w.path)).map(w => w.path), rsv = allWrites.filter(w => /no-recording/.test(w.path));
  ok(!bad.length && allWrites.length > 0, `every write (${allWrites.length}) is on builtSongs/, builtSongsMeta/list, songFiles/ or songFilesUsage/${bad.length ? ': ✗ ' + bad.slice(0, 3).join(', ') : ''}`);
  ok(!rsv.length, `the reserved no-recording id: never written or deleted (${rsv.length} writes name it)`);
  return out;
}

/* A copy of the site whose one file is changed (every other entry a link to the real one). */
function brokenRoot(file, from, to){
  const dir = mkdtempSync(join(tmpdir(), 'qs-console-break-'));
  for(const e of readdirSync(ROOT)) if(e !== '.git' && e !== file) symlinkSync(join(ROOT, e), join(dir, e));
  const src = readFileSync(join(ROOT, file), 'utf8');
  writeFileSync(join(dir, file), src.replace(from, () => to));
  return dir;
}

async function main(){
  const watchdog = setTimeout(() => { console.log('quick-song-console-sim: ✗ HUNG (5 minutes)'); process.exit(3); }, 300000);
  watchdog.unref();
  let res;
  try { res = await runCases(ROOT); }
  catch(e){ console.log('quick-song-console-sim: the code would not run: ' + (e && e.stack || e)); return 1; }
  for(const r of res) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}`);
  const fails = res.filter(r => !r.ok).length;
  console.log(`quick-song-console-sim: ${res.length} cases, ${fails} failed`);
  let missed = 0;
  if(args.includes('--breaks')){
    const BREAKS = [
      ['the reserved id deleted like a file', 'if(typeof id !== \'string\' || !id || id === QS_NO_REC.id) return;', 'if(typeof id !== \'string\' || !id) return;'],
      ['the times kept over an edited chart', 'if(text === bs.text && sameRec) return', 'if(sameRec) return'],
      ['the stored song not compared in the transaction', 'if(me.listed ? !(onList && now && sbCanon(now) === me.base) : (onList || now))', 'if(false)'],
      ['line ends kept as typed', ".replace(/\\r\\n?/g, '\\n')", ''],
      ['leaving without asking', 'if(!confirm(msg)) return false;', ''],
      ['Publish past a refused doc', "if(why.length){ sbNote = 'Not published: ' + why[0];", "if(false){ sbNote = 'Not published: ' + why[0];"],
      ['a replaced recording left in the store', '    if(prev) drop.add(prev);\n', ''],
      ['a record off pitch levelled anyway', 'if(pitch.cents != null && Math.abs(pitch.cents) > SB_MAX_CENTS) throw { pitch: pitch.cents };', ''],
      ['the recording uploaded after the song', "    /* 2. The song and the list, together. */", "    await new Promise(r => setTimeout(r, 0));\n    /* 2. The song and the list, together. */"],
      ['the title drawn unescaped', '<span data-tqs-head>${escHtml(doc.title || \'New quick song\')}</span>', '<span data-tqs-head>${doc.title || \'New quick song\'}</span>'],
      ['the list without a new edit number', '      songs[id] = ver;\n', ''],
    ];
    const src = readFileSync(join(ROOT, PART), 'utf8');
    console.log('\n== broken copies of ' + PART + ' (each must turn at least one case red)');
    for(const [name, from, to] of BREAKS){
      const n = src.split(from).length - 1;
      if(n !== 1){ console.log(`  ✗ ${name}: its text is in ${PART} ${n} times (must be once)`); missed++; continue; }
      if(name === 'the recording uploaded after the song'){
        /* this one moves the upload: the block that uploads goes after the transaction */
        const a = src.indexOf('    /* 1. The recording, before the song names it.'), b = src.indexOf(from), c = src.indexOf("    step = 'done';");
        const broken = src.slice(0, a) + "    step = 'check';\n" + src.slice(b, c).replace("    step = 'check';\n", '') + src.slice(a, b) + src.slice(c);
        const dir = brokenRoot(PART, src, broken);
        let red = null;
        try { red = (await runCases(dir)).find(r => !r.ok); } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
        rmSync(dir, { recursive: true, force: true });
        if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 90)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
        continue;
      }
      const dir = brokenRoot(PART, from, to);
      let red = null;
      try { red = (await runCases(dir)).find(r => !r.ok); } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
      rmSync(dir, { recursive: true, force: true });
      if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 90)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
    }
    console.log(`${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
  }
  return fails || missed ? 1 : 0;
}
process.exitCode = await main();
