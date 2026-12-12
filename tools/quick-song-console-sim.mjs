/* quick-song-console-sim.mjs — the console's quick song page (teacher-quicksong.js, quick songs stage 2, 2026-12-09;
   and its listening, teacher-quicksong-listen.js, stage 3, 2026-12-10) run against a stub Firestore, with every write
   checked.

     node tools/quick-song-console-sim.mjs            the cases; the last line is "quick-song-console-sim: N cases, M failed"
     node tools/quick-song-console-sim.mjs --breaks   also broken copies of the parts (each must turn a case red)
     ... --breaks --only <text>                        only the broken copies whose name holds <text> (about 15 s each)
     ... --breaks --shard <i>/<n>                      every n-th broken copy from the i-th (0-based): n runs side by side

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
     the song (every button it draws, and the old "tqs-unpublish" route, which is gone: review 2, R2-11); two songs in a row ("+ Another
     song"); a song request's title. A refused doc (no chord line, a hidden character, an empty title) writes nothing
     and names its field; a record more than 10 cents off is refused in the builder's words; a failed upload writes no
     song; a transaction that loses a race keeps the other tab's list entry; another tab's change to the published
     song refuses (nothing written) and the page says so. Leaving with changes not published asks (OK and Cancel,
     setTeacherView too); a page never published, left, deletes the copy it uploaded; a published page left keeps the
     song's recording. Escaping.
   STAGE 3, the chords placed in time (block 15; made-up chord recordings from tools/quick-song-listen-sim.mjs's synth,
     handed out by the stub decoder for records A and B): worked out after levelling (8 of 8 within 0.5 s, quickSongCheck
     passes); the live preview is the student's view, timed, marking the chord being played; words changed keep the
     times, chord names changed drop them at once and place them again by themselves once typing stops (no decode
     again); Publish carries them, and waits for a placement due; the switch (off: no times written; on again: the same
     times); a poor match (another song's chart): no times, the switch greyed, one line; a chart that says it skips chords
     ("Repeat chorus"; review 3, R3-1): no times and nothing placed, the line names the line, Publish writes a still
     sheet, the chords written out are placed again; a new recording: the switch back
     on, its own times; a published song whose recording is only stored keeps its times while the chord names are the
     same, reads the stored copy back ONCE when they change (songFileLoadBytes, stubbed), and says why when it cannot
     (block 4: signed out; block 15: offline, tried again by the switch); Publish's wait has ways out (review 3, R3-3:
     the switch off publishes at once without times; the time limit publishes without them and says so, and they can
     be added once placed; an mp3 or a pdf started during the wait stops it with a line; the stored copy's read is
     bounded); a published song with a recording and no
     times opens with the switch off; leaving stops a placement due, and (review 3, R3-4) a features job before its
     next piece, a stored copy's read at once (what it brings back is not decoded), and Publish's wait (nothing written,
     nothing new placed; coming back places it); the switch's line escaped. The reserved
     no-recording id is never written or deleted (a direct tqsDeleteRec('no-recording') too), and no write ever leaves
     builtSongs/, builtSongsMeta/list, songFiles/ (and its pieces) and songFilesUsage/ (and, block 18, songDrafts/: the
     practice card's draft).
   BLOCK 18, the Practice card switch (auto practice card stage B, 2026-12-11): tools/quick-song-card-cases.mjs says what
     each case proves. */
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import vm from 'node:vm';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { makeConsole, makeDb, fileOf, SRC, SRC_SEC, LEVELLED, sha, TS, putCopy, mp3Of, DUR } from './sb-world.mjs';
import { synth } from './quick-song-listen-sim.mjs';
import { lyricsCases, LYRICS_BREAKS } from './quick-song-lyrics-cases.mjs';
import { dropGuessCases, DROP_GUESS_BREAKS } from './quick-song-drop-guess-cases.mjs';
import { cardCases, CARD_BREAKS } from './quick-song-card-cases.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const J = JSON.stringify;
const PART = 'teacher-quicksong.js', LISTEN = 'teacher-quicksong-listen.js';
const ALLOWED = p => /^builtSongs\/sb-[a-z0-9]{8,24}$/.test(p) || /^songDrafts\/sb-[a-z0-9]{8,24}$/.test(p) || p === 'builtSongsMeta/list' || /^songFiles\/[a-z0-9][a-z0-9-]{0,79}(\/pieces\/\d+)?$/.test(p) || /^songFilesUsage\/[^/]+$/.test(p);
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
async function publish(W){ click(W, 'tqs-publish'); await settle(W.C); await listened(W); }
/* Stage 3: every placement due or in flight run to its end (tqsListenSettle: the page's own, as Publish uses it), and
   a Publish that waited for one finished. */
async function listened(W){
  for(let i = 0; i < 200; i++){
    await W.run('tqsListenSettle()'); await settle(W.C);
    if(!W.run('tqs') || (!W.run('tqs.pubWait') && !W.run('tqsListenPending()') && !W.run('sbBusy'))) return;
    await new Promise(r => setTimeout(r, 5));
  }
}
/* The switch "Mark the chords as the song plays" pressed (sbChange routes it). */
const markbox = (W, on) => { W.C.box.__ev = { target: { matches: s => s === '[data-tqs-markbox]', checked: on } }; W.run('sbChange(__ev)'); };
/* Made-up chord recordings for stage 3 (tools/quick-song-listen-sim.mjs's synth): the stub decoder hands them out for
   records A and B (the source and its levelled copy), each exactly as long as the stub's tone for it, so the stub
   sbLevel still knows the record. A: G C D Em twice, 1.5 s each; B: the same a second later, 1.375 s each. */
const PROG = ['G', 'C', 'D', 'Em', 'G', 'C', 'D', 'Em'];
const MUSIC = { A: { chords: PROG.map(n => [n, 1.5]), lead: 0 }, B: { chords: PROG.map(n => [n, 1.375]), lead: 1 } };
const TRUTH = k => { let at = MUSIC[k].lead; return MUSIC[k].chords.map(c => { const t = at; at += c[1]; return t; }); };
const MUSIC_CHART = '[Verse]\nG      C      D      Em\nMade up words for a made up song\nG      C      D      Em\nMore made up words';
const near = (times, truth) => (times || []).filter((t, i) => i < truth.length && Math.abs(t - truth[i]) <= 0.5).length;
function music(W){
  const dec0 = W.C.box.__decode, cnt = { n: 0 }, memo = new Map();
  const of = { [sha(SRC.A)]: 'A', [sha(LEVELLED.A)]: 'A', [sha(SRC.B)]: 'B', [sha(LEVELLED.B)]: 'B' };
  W.C.box.__decode = (bytes, fs) => {
    const h = sha(bytes), k = of[h];
    if(!k) return dec0(bytes, fs);
    cnt.n++;
    if(!memo.has(k + fs)){
      const s = synth(MUSIC[k].chords, { fs, lead: MUSIC[k].lead, tail: 0, seed: 5 }), x = new Float32Array(Math.round(DUR.get(h) * fs));
      x.set(s.chans[0].subarray(0, x.length)); memo.set(k + fs, x);
    }
    return [memo.get(k + fs)];
  };
  return cnt;
}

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
    ok(/^sb-[a-z0-9]{12}$/.test(id) && W.run('sbSel') === id && !W.run('sbPublished.has(sbSel)'), `"+ New song" opens the New song page on a fresh song with a fresh 'sb-' id not on the list (${id})`);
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
    ok(/^Published "Made Up Song"/.test(W.run('tqs.done')) && /\+ Another song/.test(W.run('tqsPageHtml()')) && !W.run('tqsDirty()') && W.run('window.__syncs') === 1 && /New song · Published as a chord sheet/.test(W.run('tqsPageHtml()')),
      'after Publish: "on the Songs page", "+ Another song", nothing unsaved, the Songs view synced');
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

  /* 2. A recording on a new song; "+ Another song"; the recording refused; a request's title; escaping */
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
      'two songs in a row: "+ Another song" gives a new id; both on the list, the first untouched');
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
    ok(W.run('teacherView') === 'songbuilder' && W.run('tqs') !== null && /^Leave this song\? It is not published/.test(W.C.box.confirms.at(-1)), 'leaving the view with a page not published: asked, and Cancel stays');
    click(W, 'new'); await settle(W.C);
    ok(W.run('sbSel') !== 'new' && W.run('tqs') !== null, '"+ New song" with a page not published: Cancel stays');
    W.C.box.confirmAnswer = true;
    click(W, 'new'); await settle(W.C);
    ok(W.run('sbSel') === 'new' && W.run('tqs') === null, '"+ New song": OK lets the page go');
    /* a song request's title */
    W.run("teacherView = 'songrequests'");
    W.run("tqsStartFromRequest('  A Made Up Request  ')"); await settle(W.C);
    ok(W.run('teacherView') === 'songbuilder' && W.run('tqs.title') === 'A Made Up Request' && W.run('tqs.artist') === '' && W.run('sbSel') === W.run('tqs.id'), 'a song request\'s "Make the song": the Song builder\'s New song page with the title filled in');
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
    ok(W.run("tqs && tqs.id") === id && J(W.run('tqsDocOf()').song.times) === J(timed.song.times) && !W.run('tqsDirty()') && W.run('tqs.rec.stored') && W.run('tqsListenNow().state') === 'kept' && W.run('tqs.markOn') === true,
      'a published quick song with times opens on its page: the times kept while the recording and the chord names are the same (the switch on, "kept")');
    type(W, 'title', 'Timed Made Up Again');
    type(W, 'text', 'G   C\nother words\nD   G\nmore words');
    ok(J(W.run('tqsDocOf()').song.times) === J(timed.song.times) && W.run('tqsListenNow().state') === 'kept' && !W.run('tqs.lisTimer'), 'the title and the words changed, the chord names not: the times kept, nothing to place');
    /* Stage 3: the chord names changed on a recording that is only stored. The sim is signed out, so the stored copy
       cannot be read back: no times, and the page says so in one line (stage 2's "timing was removed" line is gone). */
    type(W, 'text', timed.song.text + '\nEm\nan added line');
    const due = W.run('tqsListenNow().state'), dueTimes = 'times' in W.run('tqsDocOf()').song, timer = !!W.run('tqs.lisTimer');
    await listened(W);
    const failed = W.run('tqsPageHtml()');
    ok(due === 'due' && !dueTimes && timer && !('times' in W.run('tqsDocOf()').song) && W.run('tqsListenNow().state') === 'fail'
      && /data-state="fail" role="status">The chords could not be placed in time \(the stored recording could not be read with this sign-in\), so students get the sheet with its recording and no chord marked\.</.test(failed) && !/timing was removed/.test(failed),
      `the chord names changed on a recording only stored: no times at once (placing due), the stored copy unreadable (signed out): no times, and one line says so`);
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
      'moises      ': [words([[60, [[50, 'MADE'], [86, 'UP'], [104, 'SONG']]], [75, [[50, 'Key:'], [80, 'G'], [90, 'major']]], [100, [[50, 'G'], [74, 'C']]], [115, [[50, 'VERSE']]],
        [130, [[50, 'G'], [110, 'D']]], [145, [[50, 'Made'], [80, 'up'], [100, 'words'], [140, 'here']]], [160, [[50, 'CHORUS']]], [175, [[50, 'C']]], [190, [[50, 'More'], [80, 'made'], [110, 'up']]],
        [230, [[150, 'Chords'], [190, 'generated'], [250, 'with'], [280, 'Moises.ai']]]])],
      'parts       ': [words([[60, [[50, 'Made'], [80, 'up'], [104, 'Title']]], [80, [[50, 'Coro'], [80, '2:']]], [95, [[50, 'G'], [110, 'D']]], [110, [[50, 'Made'], [80, 'up'], [100, 'words'], [140, 'here']]]])],
      'moiseslow   ': [words([[60, [[50, 'MADE'], [86, 'UP'], [104, 'SONG']]], [72, [[50, 'Made'], [80, 'Up'], [104, 'Band']]], [84, [[50, 'Tempo:'], [90, '92']]], [96, [[50, 'Key:'], [80, 'G'], [90, 'major']]],
        [110, [[50, 'G'], [74, 'C']]], [125, [[50, 'More'], [80, 'made'], [110, 'up']]], [230, [[150, 'Chords'], [190, 'generated'], [250, 'with'], [280, 'Moises.ai']]]])],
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
    W.run('tqs.text = ""'); pick(W, 'pdf', pdfFile('moises.pdf', 'moises')); await settle(W.C);
    { const t = W.run('tqs.text'), note = W.run('tqs.textNote');
      ok(/^G\s+C\n\[Verse\]\nG\s+D\nMade up words\s+here\n\[Chorus\]\nC\nMore made up$/.test(t) && !/Key:|MADE UP SONG|Moises/.test(t) && / \(part names put in \[ \], Moises's title, key and footer lines left out\)\./.test(note),
        `a Moises pdf: VERSE and CHORUS become [Verse] and [Chorus]; its title, "Key:" and footer lines are left out, and the line says so (${J(t)} | ${J(note)})`); }
    W.run('tqs.text = ""'); pick(W, 'pdf', pdfFile('parts.pdf', 'parts')); await settle(W.C);
    { const t = W.run('tqs.text'), note = W.run('tqs.textNote');
      ok(/^Made up\s+Title\n\[Coro 2\]\nG\s+D\nMade up words\s+here$/.test(t) && / \(part names put in \[ \]\)\./.test(note),
        `another pdf: "Coro 2:" becomes [Coro 2], its first line (a title) is kept, nothing else changes (${J(t)} | ${J(note)})`); }
    /* Friday check R1-8: a Moises pdf whose "Key:" line is past its first three lines keeps its title and key lines, and
       the line says only that the footer was left out */
    W.run('tqs.text = ""'); pick(W, 'pdf', pdfFile('moiseslow.pdf', 'moiseslow')); await settle(W.C);
    { const t = W.run('tqs.text'), note = W.run('tqs.textNote');
      ok(/^MADE\s+UP\s+SONG\n/.test(t) && /Key:/.test(t) && !/Moises/.test(t) && / \(Moises's footer line left out\)\./.test(note) && !/title, key/.test(note) && !/part names/.test(note),
        `a Moises pdf with its title and key lines kept: the line says only the footer was left out (${J(t)} | ${J(note)})`); }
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
    /* 2026-12-11: its one delete of its own is the practice card's draft (tx.delete(dref), songDrafts/{id}) when a card is
       published again as a chord sheet: never the song */
    ok(!/\btx\.delete\((?!dref\))|\.doc\([^)]*\)\.delete\(|\brunTransaction\b[\s\S]*?\.delete\(\s*sref/.test(src) && (src.match(/\btx\.delete\(dref\)/g) || []).length === 1
      && /const [^;]*\bdref = db\.collection\('songDrafts'\)\.doc\(id\)/.test(src) && (src.match(/\bsbDeleteSong\(/g) || []).length === 1 && !/function tqsUnpublish|tqs-unpublish/.test(src),
      `R2-11: ${PART} deletes no song of its own (Delete… calls the builder's sbDeleteSong once; no Unpublish left; its one delete is the card's draft, songDrafts/{id})`);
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
    ok(up && J(W.since(m)) === J(delCopy(idA, LEVELLED.A)) && W.run('tqs') === null && /^Leave this song\? It is not published/.test(W.C.box.confirms.at(-1)),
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
    const stayed = W.C.box.confirms.length === n0 + 1 && /^Leave this song\? It is not published/.test(W.C.box.confirms.at(-1)) && W.run('__outs') === 0 && W.run('__reloads') === 0 && !W.run('_signOutBusy') && W.run('tqs') !== null;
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
    const heldPick = W.run('sbSel') === id && W.run('tqs && tqs.id') === id && W.C.box.alerts.length === a0 + 1 && /^Wait a moment: the song is being saved\./.test(W.C.box.alerts.at(-1));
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
    const d = W.run('tqsDocOf()'), dk = W.run('tqsListenNow().key') || '';
    let m = W.mark(); await publish(W);
    const sd = doc(W, id).song, nk = W.run('tqsListenNow()');
    ok(W.run('tqs.rec.audio.id') !== aid && J(d.song.times) !== J(timed.song.times) && dk.includes(sha(LEVELLED.B)) && J(sd.times) !== J(timed.song.times) && J(sd.times || null) === J(nk.times || null) && nk.state !== 'kept' && W.since(m).includes('set builtSongs/' + id),
      `M8: a new recording on a timed song: the old times never carried (the doc and the store); what is written is the new recording's own placement or none (${nk.state})`);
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

  /* 15. Stage 3 (2026-12-10): the chords placed in time by listening (teacher-quicksong-listen.js), on made-up chord
     recordings: worked out after levelling; the preview and the student's view marked; words changed keep them; chord
     names changed place them again once typing stops; Publish carries them (and waits for one in flight); the switch;
     a poor match; a new recording; a recording only stored, read back once; a failed read; leaving. */
  {
    const W = await world(root);
    const dec = music(W), MIN = W.run('TQL_MIN_CONF'), WAIT = W.run('TQS_LISTEN_WAIT');
    const id = await newSong(W, 'Placed Song', '', MUSIC_CHART);
    ok(W.run('tqs.markOn') === true && /class="tqs-mark" data-tqs-mark hidden/.test(W.run('tqsPageHtml()')) && !('times' in W.run('tqsDocOf()').song),
      'a new quick song: the switch on (TQS_MARK_DEFAULT); without a recording its row is not drawn and there are no times');
    pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await settle(W.C); await listened(W);
    const tA = W.run('tqsListenNow()'), dA = W.run('tqsDocOf()'), hA = W.run('tqsPageHtml()'), nA = near(dA.song.times, TRUTH('A'));
    ok(tA.state === 'ok' && tA.conf >= MIN && nA === 8 && dA.song.times.length === 8 && W.run('quickSongCheck(tqs.id, tqsDocOf()).length') === 0
      && /<input type="checkbox" data-tqs-markbox checked> Mark the chords as the song plays/.test(hA) && /data-state="ok" role="status">Placed by listening to the recording\. The right line is marked only if the chart writes out every part the recording plays, repeats included\.</.test(hA),
      `times worked out after levelling: ${nA} of 8 chords within 0.5 s of where they are played (confidence ${tA.conf}, at least ${MIN}); quickSongCheck passes; the switch on and its line`);
    const pv = W.run('tqsPvBuild()'), view = W.run('qsViewHtml')(pv.act), at = W.run('qsIndexAt');
    const marked = TRUTH('A').filter((t, k) => at(pv.act.quick.times, t + 0.75) === k).length;
    ok(J(pv.act.quick.times) === J(dA.song.times) && /data-timed="1"/.test(view) && (view.match(/class="qs-ch qs-seek/g) || []).length === 8 && marked === 8,
      `the live preview is the student's view, timed: 8 chords to mark, and half way through each chord it is the one marked (${marked} of 8)`);
    /* words changed, chord names not: nothing placed again */
    const gen0 = W.run('tqs.lisGen'), dec0 = dec.n;
    type(W, 'text', MUSIC_CHART.replace('Made up words', 'Other made up words'));
    ok(W.run('tqsListenNow().state') === 'ok' && J(W.run('tqsDocOf()').song.times) === J(dA.song.times) && !W.run('tqs.lisTimer') && W.run('tqs.lisGen') === gen0,
      'the words changed, the chord names not: the same times at once, nothing placed again');
    /* chord names changed: no times until placed again, by itself once typing stops */
    type(W, 'text', MUSIC_CHART + '\nG\nan added line');
    const s1 = W.run('tqsListenNow().state'), t1 = 'times' in W.run('tqsDocOf()').song, timer1 = !!W.run('tqs.lisTimer');
    await new Promise(r => setTimeout(r, WAIT + 200)); await settle(W.C);
    const fired = W.run('tqs.lisGen') === gen0 + 1;
    await listened(W);
    const t2 = W.run('tqsListenNow()');
    ok(s1 === 'due' && !t1 && timer1 && fired && t2.state === 'ok' && t2.times.length === 9 && J(W.run('tqsDocOf()').song.times) === J(t2.times) && dec.n === dec0,
      `the chord names changed: no times at once (never the old ones); placed again by itself ${WAIT} ms after typing stops (${t2.times ? t2.times.length : 0} times for 9 chord names), the recording not decoded again`);
    /* Publish carries the times */
    type(W, 'text', MUSIC_CHART); await listened(W);
    let m = W.mark(); await publish(W);
    const st = doc(W, id), s0 = Object.assign({}, st); delete s0.savedAt;
    const ex = W.run('quickSongExpand')(id, st);
    ok(sameSet(W.since(m).filter(p => !/^set songFiles/.test(p)), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && J(st.song.times) === J(dA.song.times) && W.run('quickSongCheck')(id, s0).length === 0
      && J(ex.activity.quick.times) === J(st.song.times) && /data-timed="1"/.test(W.run('qsViewHtml')(ex.activity)),
      'Publish carries the times: the stored song has them, passes quickSongCheck, and the student\'s view of it is timed');
    ok(W.run('tqsListenNow().state') === 'kept' && !W.run('tqsDirty()'), 'after Publish: the published times, kept; nothing unsaved');
    /* the switch */
    markbox(W, false); await settle(W.C);
    const hOff = W.run('tqsPageHtml()');
    ok(!('times' in W.run('tqsDocOf()').song) && W.run('tqsDirty()') && /data-state="off" role="status">Off: students get the sheet with its recording and no chord marked\./.test(hOff) && /data-tqs-markbox>/.test(hOff),
      'the switch off: no times in the doc, the page changed, and the line says what students get');
    m = W.mark(); await publish(W);
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && !('times' in doc(W, id).song), 'Publish with the switch off writes the song with no times');
    markbox(W, true); await settle(W.C); await listened(W);
    ok(J(W.run('tqsDocOf()').song.times) === J(dA.song.times) && W.run('tqsListenNow().state') === 'ok' && dec.n === dec0, 'the switch on again: the same times, from the features this tab made (nothing decoded again)');
    /* Publish pressed while a placement is due: it waits, then writes the times for the chart it publishes */
    const TW = MUSIC_CHART + '\nEm\nthe last line';
    type(W, 'text', TW);
    m = W.mark(); click(W, 'tqs-publish');
    const waiting = W.run('tqs.pubWait') === true && /Wait: the chords are being placed in time; then it publishes\./.test(W.run('tqsPageHtml()'));
    await settle(W.C); await listened(W);
    const tw = W.run('tqsListenNow()'), sw = doc(W, id).song;
    ok(waiting && sw.text === TW && tw.state === 'kept' && Array.isArray(sw.times) && sw.times.length === 9 && J(sw.times) === J(W.run('tqsDocOf()').song.times) && sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']),
      `Publish pressed before the new chord names were placed: it waits ("Wait: …"), then writes the times placed for the chart it publishes (${sw.times ? sw.times.length : 0} of 9)`);
    /* a poor match: another song's chart on this recording */
    type(W, 'text', '[Verse]\nBb     Eb     F      Dm\nMade up words\nBb     Eb     F      Dm\nMore made up words');
    await listened(W);
    const low = W.run('tqsListenNow()'), hLow = W.run('tqsPageHtml()');
    ok(low.state === 'low' && low.conf < MIN && !('times' in W.run('tqsDocOf()').song) && /data-tqs-markbox disabled>/.test(hLow)
      && /data-state="low" role="status">The recording and the chart do not line up well enough to mark the chords, so students get the sheet with its recording and no chord marked\.</.test(hLow),
      `another song's chart (Bb Eb F Dm) on this recording: confidence ${low.conf}, under ${MIN}: no times, the switch greyed, one line says so`);
    m = W.mark(); await publish(W);
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && !('times' in doc(W, id).song) && doc(W, id).audio.sha256 === sha(LEVELLED.A),
      'Publish with a poor match: the song with its recording and no times');
    /* a chart that says it leaves chords out (review 3, R3-1): no times and nothing placed, the switch greyed, one
       line naming the line; Publish still writes the song with its recording; the chords written out: placed again */
    const SK = MUSIC_CHART + '\nRepeat chorus', gs = W.run('tqs.lisGen'), ds = dec.n;
    type(W, 'text', SK); await new Promise(r => setTimeout(r, WAIT + 100)); await settle(W.C);
    const sk = W.run('tqsListenNow()'), hS = W.run('tqsPageHtml()');
    ok(sk.state === 'skips' && sk.skip.line === 6 && !('times' in W.run('tqsDocOf()').song) && !W.run('tqsListenPending()') && W.run('tqs.lisGen') === gs && !W.run('tqs.lisTimer')
      && /<input type="checkbox" data-tqs-markbox disabled> Mark the chords/.test(hS)
      && /data-state="skips" role="status">The chart skips chords: line 6 says "Repeat chorus"\. Write every chord out to mark the chords; as it is, students get the sheet with its recording and no chord marked\.</.test(hS),
      `a chart that says "Repeat chorus": no times and nothing placed (${sk.state}, line ${sk.skip && sk.skip.line}), the switch greyed, one line names the line and what to do`);
    m = W.mark(); await publish(W);
    ok(sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && doc(W, id).song.text === SK && !('times' in doc(W, id).song) && doc(W, id).audio.sha256 === sha(LEVELLED.A) && /^Published the changes/.test(W.run('tqs.done')),
      'Publish with a chart that skips chords: the song with its recording and no times (a still sheet)');
    const sayP = W.run('tqsMarkLine')({ state: 'skips', skip: { line: 9, why: 'part', what: '[Chorus]', to: 9 } }), sayW = W.run('tqsMarkLine')({ state: 'skips', skip: { line: 12, why: 'words', what: '', to: 15 } });
    ok(sayP === 'The chart skips chords: the part "[Chorus]" on line 9 has no chord line. Write every chord out to mark the chords; as it is, students get the sheet with its recording and no chord marked.'
      && /^The chart skips chords: the words on lines 12 to 15 have no chord line\. Write every chord out/.test(sayW), `the line for a part with no chord line and for words with none: "${sayP.slice(0, 70)}…"`);
    /* the lead, review 7: a line of chord names the sheet draws as words (an intro as bars, "| G | C | D | Em |") never
       refuses the times: placed, the switch on, and one note after the line names it; none with the switch off, nor
       beside a finding */
    const NOTE = ' Line 2 is drawn as words on the students\' sheet, so its chords are not marked: write them as a plain line of chord names to mark them.';
    const DR = '[Intro]\n| G | C | D | Em |\n\n' + MUSIC_CHART;
    type(W, 'text', DR); await listened(W);
    const dr = W.run('tqsListenNow()'), hD = W.run('tqsPageHtml()');
    ok(dr.state === 'ok' && near(dr.times, TRUTH('A')) === 8 && J(W.run('tqsDocOf()').song.times) === J(dr.times) && /<input type="checkbox" data-tqs-markbox checked> Mark the chords/.test(hD)
      && hD.includes('data-state="ok" role="status">Placed by listening to the recording. The right line is marked only if the chart writes out every part the recording plays, repeats included.' + NOTE + '<'),
      `an intro written as bars ("| G | C | D | Em |", drawn as words): placed (${dr.state}, ${near(dr.times, TRUTH('A'))} of 8 within 0.5 s), the switch on, and one note names line 2`);
    markbox(W, false); await settle(W.C);
    const hDOff = W.run('tqsPageHtml()');
    markbox(W, true); await listened(W);
    type(W, 'text', DR + '\nRepeat chorus'); await new Promise(r => setTimeout(r, WAIT + 100)); await settle(W.C);
    const hSk = W.run('tqsPageHtml()');
    const sayK = W.run('tqsMarkLine')({ state: 'kept', times: [0], drawn: { line: 4, what: 'Intro: G D Em C' } });
    ok(/data-state="off" role="status">Off: students get the sheet with its recording and no chord marked\. On, the page places the chords by listening to the recording\.</.test(hDOff)
      && /data-state="skips" role="status">The chart skips chords: line 9 says "Repeat chorus"\. Write every chord out to mark the chords; as it is, students get the sheet with its recording and no chord marked\.</.test(hSk)
      && sayK === 'The published timing is kept: the recording and the chord names are the same. Line 4 is drawn as words on the students\' sheet, so its chords are not marked: write them as a plain line of chord names to mark them.',
      `the note only beside times: none with the switch off, none beside "Repeat chorus" (no times), after the kept-timing line: "${sayK.slice(-90)}"`);
    type(W, 'text', MUSIC_CHART); await listened(W);
    ok(W.run('tqsListenNow().state') === 'ok' && near(W.run('tqsDocOf()').song.times, TRUTH('A')) === 8 && dec.n === ds, 'the chords written out (the "Repeat chorus" line taken out): placed again by listening, from the features this tab made');
    /* a new recording: the switch back on, its own times */
    type(W, 'text', MUSIC_CHART); await listened(W);
    markbox(W, false); await settle(W.C);
    pick(W, 'mp3', fileOf('b.mp3', SRC.B, SRC_SEC.B)); await settle(W.C);
    const kB = W.run('tqsListenNow().key') || '', onB = W.run('tqs.markOn');
    await listened(W);
    const tB = W.run('tqsListenNow()'), nB = near(tB.times, TRUTH('B')), idB = id + '-' + sha(LEVELLED.B).slice(0, 8);
    ok(onB === true && kB.includes(sha(LEVELLED.B)) && tB.state === 'ok' && nB === 8 && tB.times[0] >= 0.75 && J(tB.times) !== J(dA.song.times),
      `a new recording (the switch was off): the switch back on, and the new recording's own times (${nB} of 8 within 0.5 s; first chord at ${tB.times && tB.times[0]} s, not the old recording's)`);
    m = W.mark(); await publish(W);
    ok(doc(W, id).audio.id === idB && J(doc(W, id).song.times) === J(tB.times) && !W.F.S.has('songFiles/' + id + '-' + sha(LEVELLED.A).slice(0, 8)), 'Publish: the new recording and its times; the old copy deleted after');
    /* opened again: the recording only stored. Words changed: kept, nothing read. Chord names changed: the stored copy
       read back ONCE (the preview's own loader), then every later change placed from it. */
    const stored = { [idB]: LEVELLED.B };
    W.C.box.__stored = fid => { if(!stored[fid]) throw { code: 'notready' }; return stored[fid].slice(); };
    W.run('window.__loads = 0; window.__sflb = songFileLoadBytes; songFileLoadBytes = async fid => { __loads++; return __stored(fid); };');
    W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    type(W, 'text', MUSIC_CHART.replace('More made up words', 'More words, made up'));
    const keptS = W.run('tqs.rec.stored') && !W.run('tqs.rec.bytes') && W.run('tqsListenNow().state') === 'kept' && !W.run('tqs.lisTimer');
    type(W, 'text', MUSIC_CHART + '\nG\nan added line'); await listened(W);
    const r1 = W.run('tqsListenNow()'), l1 = W.run('__loads');
    type(W, 'text', MUSIC_CHART + '\nEm\nthe last line'); await listened(W);
    const r2 = W.run('tqsListenNow()'), l2 = W.run('__loads');
    ok(keptS && r1.state === 'ok' && r1.times.length === 9 && l1 === 1 && r2.state === 'ok' && r2.times.length === 9 && l2 === 1,
      `a published song opened again (its recording only stored): words changed keep the times, nothing read (${keptS}); chord names changed: the stored copy read back once (${l2} read for 2 changes), placed (${r1.state}, ${r2.state})`);
    /* a failed read: no times, the one line names why; the switch turned off and on tries again */
    W.C.box.__stored = () => { throw { code: 'offline' }; };
    W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    type(W, 'text', MUSIC_CHART + '\nC\nanother line'); await listened(W);
    const f1 = W.run('tqsListenNow()'), hF = W.run('tqsPageHtml()'), lf = W.run('__loads');
    markbox(W, false); markbox(W, true); await listened(W);
    ok(f1.state === 'fail' && !('times' in W.run('tqsDocOf()').song) && /data-state="fail" role="status">The chords could not be placed in time \(this computer is offline\), so students get the sheet with its recording and no chord marked\.</.test(hF) && W.run('__loads') === lf + 1,
      `the stored copy could not be read: no times, the line says why; the switch off and on tries again (${W.run('__loads') - lf} more read)`);
    W.C.box.__stored = () => { throw { why: '<b>made up</b> & "x"' }; };
    W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C);
    type(W, 'text', MUSIC_CHART + '\nD\nyet another line'); await listened(W);
    const hE = W.run('tqsPageHtml()');
    ok(!/<b>made up/.test(hE) && hE.includes('(&lt;b&gt;made up&lt;/b&gt; &amp; "x")'), 'the switch\'s line escaped where it is drawn (a reason with markup in it)');
    /* Publish's wait has ways out (review 3, R3-3), on a stored copy that does not come back (held until rel()) */
    {
      let rel = null;
      W.C.box.__stored = () => new Promise(r => { rel = () => r(LEVELLED.B.slice()); });
      const tick = ms => new Promise(r => setTimeout(r, ms)), reopen = async () => { W.run(`tqsDrop(); sbSel = null; sbOpen(${J(id)})`); await settle(W.C); };
      const waits = v => W.run(`typeof TQS_WAITS === 'object' && Object.assign(TQS_WAITS, ${J(v)})`);
      /* 1. the switch turned off during the wait: it publishes at once, without times */
      await reopen();
      const T1 = MUSIC_CHART + '\nG\nwait one';
      type(W, 'text', T1);
      m = W.mark(); click(W, 'tqs-publish'); await tick(60); await settle(W.C);
      const w1 = W.run('tqs.pubWait') === true && W.run('tqsListenNow().state') === 'run' && /Turn off "Mark the chords as the song plays" to publish now without them\./.test(W.run('tqsPageHtml()'));
      markbox(W, false); await tick(60); await settle(W.C);
      ok(w1 && !W.run('tqs.pubWait') && sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && doc(W, id).song.text === T1 && !('times' in doc(W, id).song) && /^Published the changes/.test(W.run('tqs.done')),
        `Publish waiting for a stored copy that does not come back (waiting, the line says how out: ${w1}): the switch turned off releases it, and the song publishes without times`);
      if(rel) rel(); await settle(W.C);
      /* 2. the time limit: it publishes what the page shows, without times, and says so; once placed, they can be added */
      waits({ publish: 1000 });
      await reopen(); markbox(W, true);
      const T2 = MUSIC_CHART + '\nG\nwait two';
      type(W, 'text', T2);
      m = W.mark(); click(W, 'tqs-publish'); await tick(60);
      const w2 = W.run('tqs.pubWait') === true;
      await tick(1100); await settle(W.C);
      const d2 = doc(W, id), done2 = W.run('tqs.done');
      ok(w2 && !W.run('tqs.pubWait') && sameSet(W.since(m), ['set builtSongs/' + id, 'set builtSongsMeta/list']) && d2.song.text === T2 && !('times' in d2.song)
        && / The chords were not placed within 1 second, so it was published without them: once the line above says they are placed, publish the changes to add them\.$/.test(done2),
        `Publish waits at most TQS_WAITS.publish (1 s here; 30 s on the page): then the song without times, and the line says so ("…${done2.slice(-60)}")`);
      if(rel) rel(); await listened(W);
      ok(W.run('tqsListenNow().state') === 'ok' && W.run('tqsDirty()') && W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))') === '', 'the stored copy then read and the chords placed: Publish the changes adds them (the page has changes, Publish on)');
      /* Friday check R1-3: the same, but the chords are placed WHILE the transaction runs: the clean mark is what was
         written (no times), so the page still has the times to publish */
      {
        let rel2 = null;
        W.C.box.__stored = () => new Promise(r => { rel2 = () => r(LEVELLED.B.slice()); });
        await reopen(); markbox(W, true);
        type(W, 'text', MUSIC_CHART + '\nG\nwait two b');
        const tx0 = W.F.db.runTransaction;
        let held = false;
        W.F.db.runTransaction = async fn => { if(!held){ held = true; if(rel2) rel2(); for(let i = 0; i < 400 && W.run('tqsListenNow().state') !== 'ok'; i++) await tick(5); } return tx0(fn); };
        m = W.mark(); click(W, 'tqs-publish'); await tick(1100); await settle(W.C);
        W.F.db.runTransaction = tx0;
        const d2b = doc(W, id);
        ok(held && !('times' in d2b.song) && W.run('tqsListenNow().state') === 'ok' && !!W.run('tqsDocOf()').song.times && W.run('tqsDirty()') && W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))') === '',
          `the chords placed while Publish's writes run: published without them, and the page then has changes with Publish on (dirty ${W.run('tqsDirty()')}, Publish off says ${J(W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))'))})`);
      }
      waits({ publish: 30000 });
      /* 3 and 4. an mp3 levelled or a pdf read started during the wait: nothing written, and a line says why */
      await reopen(); markbox(W, true);
      type(W, 'text', MUSIC_CHART + '\nG\nwait three');
      m = W.mark(); click(W, 'tqs-publish'); await tick(60);
      const w3 = W.run('tqs.pubWait') === true;
      pick(W, 'mp3', fileOf('a.mp3', SRC.A, SRC_SEC.A)); await tick(20);
      const n3 = W.run('sbNote');
      await settle(W.C);
      ok(w3 && !W.run('tqs.pubWait') && W.since(m).length === 0 && n3 === 'Not published: a new mp3 started being levelled while Publish waited for the chords. Press Publish again when it is done.',
        `a new mp3 picked while Publish waited: nothing written, and the line says why ("${String(n3).slice(0, 60)}…")`);
      if(rel) rel(); await settle(W.C);
      let pdfRel = null;
      W.C.box.__pdfjs = { getDocument: () => ({ promise: new Promise(r => { pdfRel = () => r({ numPages: 1, getPage: async () => ({ items: [] }), destroy(){} }); }) }) };
      W.run('pcSheetLoadPdfjs = async () => __pdfjs; sbPdfPageItems = async page => page.items;');
      await reopen(); markbox(W, true);
      type(W, 'text', MUSIC_CHART + '\nG\nwait four');
      m = W.mark(); click(W, 'tqs-publish'); await tick(60);
      const w4 = W.run('tqs.pubWait') === true;
      pick(W, 'pdf', pdfFile('made-up.pdf', 'chordsheet')); await tick(20);
      const n4 = W.run('sbNote');
      if(pdfRel) pdfRel(); await settle(W.C);
      ok(w4 && !W.run('tqs.pubWait') && W.since(m).length === 0 && n4 === 'Not published: a pdf started being read while Publish waited for the chords. Press Publish again when it is done.',
        `a pdf read while Publish waited: nothing written, and the line says why ("${String(n4).slice(0, 60)}…")`);
      if(rel) rel(); await settle(W.C);
      /* 5. the stored copy's read is bounded: past TQS_WAITS.read the placement fails and says so */
      waits({ read: 1000 });
      await reopen(); markbox(W, true);
      type(W, 'text', MUSIC_CHART + '\nG\nwait five');
      await tick(WAIT + 1300); await settle(W.C);
      const f5 = W.run('tqsListenNow()'), h5 = W.run('tqsPageHtml()');
      ok(f5.state === 'fail' && /data-state="fail" role="status">The chords could not be placed in time \(the stored recording took more than 1 second to read\), so students get the sheet with its recording and no chord marked\.</.test(h5),
        `a stored copy that does not come back within TQS_WAITS.read (1 s here; 90 s on the page): the placement ends and the line says so (${f5.state})`);
      waits({ read: 90000 });
      if(rel) rel(); await settle(W.C);
    }
    /* a published song with a recording and no times (switched off, a poor match, or published before stage 3): it
       opens with the switch off and reads nothing; on, it reads the stored copy once and places the chords */
    const nid = 'sb-notimesong001', naid = nid + '-' + sha(LEVELLED.A).slice(0, 8);
    putCopy(W.F, naid, LEVELLED.A, SRC_SEC.A); stored[naid] = LEVELLED.A;
    W.C.box.__stored = fid => { if(!stored[fid]) throw { code: 'notready' }; return stored[fid].slice(); };
    W.F.S.set('builtSongs/' + nid, { v: 1, title: 'No Times Yet', artist: '', audio: { id: naid, bytes: LEVELLED.A.length, sha256: sha(LEVELLED.A), durationSec: SRC_SEC.A, centsOff: 0 }, song: { kind: 'sheet', text: MUSIC_CHART }, savedAt: TS });
    W.F.S.set('builtSongsMeta/list', { songs: Object.assign({}, list(W), { [nid]: 9 }), updatedAt: TS });
    W.run(`tqsDrop(); sbSel = null; sbReadAt = 0`); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run(`sbOpen(${J(nid)})`); await settle(W.C); await listened(W);
    const l3 = W.run('__loads'), offStart = W.run('tqs.markOn') === false && W.run('tqsListenNow().state') === 'off' && !W.run('tqsDirty()');
    markbox(W, true); await settle(W.C); await listened(W);
    const tn = W.run('tqsListenNow()');
    m = W.mark(); await publish(W);
    ok(offStart && l3 === W.run('__loads') - 1 && tn.state === 'ok' && near(tn.times, TRUTH('A')) === 8 && J(doc(W, nid).song.times) === J(tn.times) && sameSet(W.since(m), ['set builtSongs/' + nid, 'set builtSongsMeta/list']),
      `a published song with a recording and no times opens with the switch off (${offStart}), reading nothing; on: the stored copy read once, the chords placed (${near(tn.times, TRUTH('A'))} of 8), and Publish writes them`);
    /* leaving with a placement due: the timer stopped with the page */
    type(W, 'text', MUSIC_CHART + '\nG\nan added line');
    W.run('window.__old = tqs; window.__oldLis = tqs.lis');
    const due0 = !!W.run('__old.lisTimer'), l4 = W.run('__loads');
    W.C.box.confirmAnswer = true; W.run("setTeacherView('songs')"); await settle(W.C);
    const cleared = W.run('tqs') === null && !W.run('__old.lisTimer');
    await new Promise(r => setTimeout(r, WAIT + 100)); await settle(W.C);
    ok(due0 && cleared && W.run('__old.lis === __oldLis') && W.run('__loads') === l4, `leaving the page with a placement due: its timer stopped with it (${cleared}), nothing read or placed after`);
    /* Leaving stops the work in flight (review 3, R3-4): a features job runs no further piece, a stored copy still
       being read is let go at once (what it brings back later is not decoded), and nothing is written to the page
       after. The features job is slowed here (2 ms a unit, counted in __runs) so there is one to leave. */
    {
      const tick = ms => new Promise(r => setTimeout(r, ms));
      const back = async () => { W.run("teacherView = 'songbuilder'; tqsDrop(); sbSel = null; sbReadAt = 0"); await W.run('teacherSbLoad()'); await settle(W.C); W.run(`sbOpen(${J(id)})`); await settle(W.C); markbox(W, true); };
      const running = async () => { for(let i = 0; i < 400 && !W.run('__runs'); i++) await tick(2); return W.run('__runs'); };
      W.run('window.__fj = tqlFeatJob; window.__runs = 0; tqlFeatJob = (c, fs) => { const j = __fj(c, fs); return { run(u){ __runs++; const t = Date.now(); while(Date.now() - t < 2); return j.run(u); }, progress: () => j.progress(), result: () => j.result() }; };');
      W.C.box.__stored = fid => { if(!stored[fid]) throw { code: 'notready' }; return stored[fid].slice(); };
      /* a. another view while the features are being worked out */
      await back();
      type(W, 'text', MUSIC_CHART + '\nG\nleave a'); W.run('__runs = 0; tqsListenGo()');
      const ra = await running();
      W.run('window.__old = tqs'); W.C.box.confirmAnswer = true; W.run("setTeacherView('songs')");
      const ra1 = W.run('__runs');
      await tick(300); await settle(W.C);
      ok(ra > 0 && W.run('__runs') === ra1 && W.run('__old.featJob') === null && W.run('__old.lis') === null && !W.run('__old.rec.feat'),
        `another view opened while the features were worked out (${ra} units done): no further piece runs after (${W.run('__runs') - ra1} more units), nothing placed or kept on the page let go`);
      /* b. another view while the stored copy is still being read */
      await back();
      let rel = null;
      W.C.box.__stored = () => new Promise(r => { rel = () => r(LEVELLED.B.slice()); });
      const lb = W.run('__loads'), db = dec.n;
      type(W, 'text', MUSIC_CHART + '\nG\nleave b'); W.run('__runs = 0; tqsListenGo()'); await tick(30);
      const readingB = W.run('__loads') === lb + 1 && W.run('tqsListenNow().state') === 'run' && !!W.run('tqs.featJob');
      W.run('window.__old = tqs'); W.run("setTeacherView('songs')"); await tick(30);
      const endedB = W.run('__old.featJob') === null && W.run('__old.lis') === null;
      if(rel) rel(); await tick(100); await settle(W.C);
      ok(readingB && endedB && dec.n === db && W.run('__runs') === 0 && !W.run('__old.rec.feat') && W.run('__old.lis') === null,
        `another view opened while the stored copy was being read: the job ended at once (${endedB}), and the copy that came back later was not decoded (${dec.n - db} decodes) nor placed`);
      W.C.box.__stored = fid => { if(!stored[fid]) throw { code: 'notready' }; return stored[fid].slice(); };
      /* c. the view left (teacherSbLeave) with the page kept and Publish waiting: the job stops, the wait ends, nothing
         is written and nothing new is placed; coming back places it again */
      await back();
      const TC = MUSIC_CHART + '\nG\nleave c';
      type(W, 'text', TC); W.run('__runs = 0');
      m = W.mark(); click(W, 'tqs-publish');
      const rc = await running(), waitC = W.run('tqs.pubWait') === true;
      W.run('teacherSbLeave()');
      const rc1 = W.run('__runs'), gc = W.run('tqs.lisGen');
      await tick(300); await settle(W.C);
      ok(rc > 0 && waitC && W.run('__runs') === rc1 && W.run('tqs.lisGen') === gc && W.run('tqs.lis') === null && !W.run('tqs.pubWait') && W.since(m).length === 0 && W.run('tqsListenNow().state') === 'due',
        `the view left (teacherSbLeave) while Publish waited on a features job (${rc} units done): no further piece (${W.run('__runs') - rc1} more), nothing placed after (${W.run('tqs.lisGen') - gc} new placements), nothing written (${W.since(m).length})`);
      W.run('teacherSbPaint()'); await settle(W.C); await listened(W);
      ok(W.run('tqsListenNow().state') === 'ok' && W.run('tqsListenNow().times.length') === 9, 'coming back to the view: the chords placed again');
      W.run('tqlFeatJob = window.__fj');
      /* the page's times (review 3, N1): a recording whose stated length (durationSec) ends before its sound does: every
         time inside it, strictly increasing, and quickSongCheck passes; a length with no room for the chords: no
         times, and the line says the two do not line up */
      await back();
      W.run('tqs.rec.audio = Object.assign({}, tqs.rec.audio, { durationSec: 9 })');
      type(W, 'text', MUSIC_CHART + '\nG\nshort one'); await listened(W);
      const n1 = W.run('tqsListenNow()'), raw1 = W.run('tqs.lis.res.times') || [], d1 = W.run('tqsDocOf()');
      ok(n1.state === 'ok' && raw1.filter(t => t > 9).length >= 2 && n1.times.every((t, i) => t <= 9 && (!i || t > n1.times[i - 1])) && J(d1.song.times) === J(n1.times) && W.run('quickSongCheck')(id, d1).length === 0,
        `a recording stated as 9 s whose sound runs longer: ${raw1.filter(t => t > 9).length} chords heard after 9 s pulled inside it (${J(n1.times.slice(-3))}), strictly increasing; quickSongCheck passes`);
      W.run('tqs.rec.audio = Object.assign({}, tqs.rec.audio, { durationSec: 0.05 })');
      type(W, 'text', MUSIC_CHART + '\nC\nshort two'); await listened(W);
      const n2 = W.run('tqsListenNow()');
      ok(n2.state === 'low' && !('times' in W.run('tqsDocOf()').song) && /data-state="low" role="status">The recording and the chart do not line up well enough to mark the chords, so students get the sheet with its recording and no chord marked\.</.test(W.run('tqsPageHtml()')),
        `a recording stated as 0.05 s (no room for 9 chords a hundredth apart): no times (${n2.state}), and the line says the two do not line up`);
    }
    W.run("teacherView = 'songbuilder'; songFileLoadBytes = window.__sflb;");
    /* stage 2's line about removed timing is gone from both parts */
    const srcs = [PART, LISTEN].map(f => readFileSync(join(root, f), 'utf8')).join('\n');
    ok(!/timing was removed|TQS_TIMES_TEXT|function tqsTimes\b/.test(srcs), 'stage 2\'s "the chord timing was removed" line and tqsTimes are gone');
    done(W);
  }

  /* 16. Stage 4 (2026-12-10): the words by listening (teacher-quicksong-lyrics.js), with a made-up words tab: the cases
     and what they prove are in tools/quick-song-lyrics-cases.mjs. */
  await lyricsCases({ root, world, settle, click, type, pick, ok, done, fileOf, SRC, SRC_SEC, LEVELLED, sha, TS, putCopy });

  /* 17. Jonathan's asks of 2026-12-10: files dropped on the page, cuss words masked in the words heard, and the chords
     guessed by listening with no chart (tools/quick-song-drop-guess-cases.mjs says what each case proves). */
  await dropGuessCases({ root, world, settle, click, type, pick, ok, done, fileOf, SRC, SRC_SEC, LEVELLED, sha, music, MUSIC_TRUTH: TRUTH('A'), near, listened, publish, fakePdfjs, pdfFile, words });

  /* 18. Auto practice card stage B (2026-12-11): the Practice card switch (tools/quick-song-card-cases.mjs says what
     each case proves; its songDrafts/{id} writes are the builder's draft the card is made from). */
  await cardCases({ root, world, settle, click, type, pick, ok, done, fileOf, sha, upload, publish, listened });

  /* Over every write of every case: only the allowed paths, never the reserved id. */
  const bad = allWrites.filter(w => !ALLOWED(w.path)).map(w => w.path), rsv = allWrites.filter(w => /no-recording/.test(w.path));
  ok(!bad.length && allWrites.length > 0, `every write (${allWrites.length}) is on builtSongs/, builtSongsMeta/list, songDrafts/ (the practice card's draft), songFiles/ or songFilesUsage/${bad.length ? ': ✗ ' + bad.slice(0, 3).join(', ') : ''}`);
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
      ['the stored song not compared in the transaction', 'if(me.listed ? !(onList && now && sbCanon(now) === me.base) : (onList || now))', 'if(false)'],
      ['line ends kept as typed', ".replace(/\\r\\n?/g, '\\n')", ''],
      ['leaving without asking', 'if(!confirm(msg)) return false;', ''],
      ['Publish past a refused doc', "if(why.length){ sbNote = 'Not published: ' + why[0];", "if(false){ sbNote = 'Not published: ' + why[0];"],
      ['a replaced recording left in the store', '    if(prev) drop.add(prev);\n', ''],
      ['a record off pitch levelled anyway', 'if(pitch.cents != null && Math.abs(pitch.cents) > SB_MAX_CENTS) throw { pitch: pitch.cents };', ''],
      ['the recording uploaded after the song', "    /* 2. The song and the list, together. */", "    await new Promise(r => setTimeout(r, 0));\n    /* 2. The song and the list, together. */"],
      ['the title drawn unescaped', '<span data-tqs-head>${escHtml(doc.title || \'New quick song\')}</span>', '<span data-tqs-head>${doc.title || \'New quick song\'}</span>'],
      ['the list without a new edit number', '      songs[id] = ver;\n', ''],
      /* stage 3 (the page's side of the listening, and its calls in the page) */
      ['Publish without waiting for the placement', '  if(tqsListenPending()){\n    me.pubWait = true;', '  if(false){\n    me.pubWait = true;'],
      ['a new recording keeps the switch off', 'me.markOn = TQS_MARK_DEFAULT; me.lis = null;', 'me.lis = null;'],
      ['a chart change not placed again unless the page is drawn', "  if(!tqs) return;\n  /* A chart or recording changed: its chords placed again once typing stops (whether or not the page is drawn). */\n  tqsListenSoon();\n", "  if(!tqs) return;\n"],
      ['the published times kept over changed chord names', "\n    && tqsListenKey(b.audio, tqsListenTokens(b.song.text)) === key) return", ") return", LISTEN],
      ['the switch ignored', "  if(!tqs.markOn) return { times: null, state: 'off', key };\n", '', LISTEN],
      ['a poor match kept', 'l.res.ok && l.times ?', 'l.times ?', LISTEN],
      ['a line of chord names drawn as words refuses the times (the lead, review 7)', "if(drawn && seen && !seen.drawn) seen.drawn = { line: i + 1, what: cut(l.s) };", "if(drawn) take({ line: i + 1, why: 'words', what: cut(l.s), to: i + 1 });", LISTEN],
      ['the drawn-as-words note never shown (review 7)', '  return m.drawn ? `${say} Line', '  return false ? `${say} Line', LISTEN],
      ['the drawn-as-words note beside the switch off (review 7)', "if(m.times || m.state === 'due' || m.state === 'run') m.drawn", 'm.drawn', LISTEN],
      ['the timer left running when the page is let go', '  clearTimeout(s.lisTimer); s.lisTimer = 0;\n  s.lisGen++;', '  s.lisGen++;', LISTEN],
      ['the features made again for every chart change', '  if(rec && rec.feat && rec.feat.sha === audio.sha256) return Promise.resolve(rec.feat);\n', '', LISTEN],
      ['the switch line drawn unescaped', '${escHtml(tqsMarkLine(m))}', '${tqsMarkLine(m)}', LISTEN],
      ['a published song without times opens with the switch on', 'function tqsListenMarkOf(doc){ return qsIsNoRec(doc.audio) || !!(doc.song && Array.isArray(doc.song.times)); }', 'function tqsListenMarkOf(doc){ return true; }', LISTEN],
      ['a failed read not tried again when the switch is turned on', "  if(on && tqs.lis && tqs.lis.state === 'fail') tqs.lis = null;\n", '', LISTEN],
      ['the stored copy read back for every chart change', '    if(me.rec === rec && rec) rec.feat = feat;\n', '', LISTEN],
      ['a chart that says it skips chords placed anyway (review 3, R3-1)', "  if(skip) return { times: null, state: 'skips', skip };\n", '', LISTEN],
      /* stage 4: the words by listening (tools/quick-song-lyrics-cases.mjs) */
      ...LYRICS_BREAKS,
      /* 2026-12-10: the drop, cuss words, the free guess (tools/quick-song-drop-guess-cases.mjs) */
      ...DROP_GUESS_BREAKS,
      /* 2026-12-11: the Practice card switch (tools/quick-song-card-cases.mjs) */
      ...CARD_BREAKS,
    ];
    const only = args.includes('--only') ? args[args.indexOf('--only') + 1] || '' : null;
    const sh = args.includes('--shard') ? /^(\d+)\/(\d+)$/.exec(args[args.indexOf('--shard') + 1] || '') : null;
    const chosen = BREAKS.filter((b, i) => (only == null || b[0].includes(only)) && (!sh || i % +sh[2] === +sh[1]));
    console.log('\n== broken copies of ' + PART + ' and ' + LISTEN + ' (each must turn at least one case red)' + (chosen.length === BREAKS.length ? '' : ` (${chosen.length} of ${BREAKS.length}${only == null ? '' : `, only "${only}"`}${sh ? `, shard ${sh[1]}/${sh[2]}` : ''})`));
    for(const [name, from, to, file = PART] of chosen){
      /* the watchdog counts one run at a time: 43 broken copies of about 12 s each pass 5 minutes in all (stage 4) */
      watchdog.refresh();
      const src = readFileSync(join(ROOT, file), 'utf8');
      const n = src.split(from).length - 1;
      if(n !== 1){ console.log(`  ✗ ${name}: its text is in ${file} ${n} times (must be once)`); missed++; continue; }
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
      const dir = brokenRoot(file, from, to);
      let red = null;
      try { red = (await runCases(dir)).find(r => !r.ok); } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
      rmSync(dir, { recursive: true, force: true });
      if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 90)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
    }
    console.log(`${missed ? '✗' : '✓'} ${chosen.length - missed} of ${chosen.length} breaks caught`);
  }
  return fails || missed ? 1 : 0;
}
/* Exit when main is done (review 6, R6-7): a world a case or a broken copy leaves mid-job keeps its re-arming timers
   alive, which would hold the process open until the watchdog said HUNG. The exit waits for stdout to flush (a pipe on
   macOS writes asynchronously: checks.mjs reads the last line). */
const code = await main();
process.stdout.write('', () => process.exit(code));
