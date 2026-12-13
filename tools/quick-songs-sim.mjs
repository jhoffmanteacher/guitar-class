#!/usr/bin/env node
/* quick-songs-sim.mjs — QUICK SONGS (app/quicksongs.js, 2026-12-09, stage 1: the reader), RUN in Node: the REAL whole
   app script (tools/built-songs-sim.mjs's pages: every app/*.js part in index.html order, a fake Firestore and
   IndexedDB, a spy on the error log), the console parts on a console page, a small DOM (tools/sim-dom.mjs) and, for
   the player, a virtual clock (tools/sb-world.mjs VClock) and a made-up <audio>. checks.mjs 1em runs it and pins the
   case count (QUICK_SONGS_SIM_PIN).

     node tools/quick-songs-sim.mjs                 every case (a few seconds)
     node tools/quick-songs-sim.mjs --verbose       every case's line, not only the failures
     node tools/quick-songs-sim.mjs --breaks        the cases against broken copies of the site (each must turn red)
     node tools/quick-songs-sim.mjs --old <ref>     also: the page before quick songs (below) is byte for byte the
                                                    site files at <ref> (git show); run at the commit that added
                                                    them, against the commit before (21184cb)

   THE PAGE BEFORE QUICK SONGS ("old"): these files with every quick-song edit taken out again (STRIP: each edit's
   new text, found exactly once, put back to its old text) and app/quicksongs.js left out. --old proves that is the
   site as it was; then:
     equal     with no quick song (no built song; the list refused; the 11 made-up built songs of
               tools/built-songs-fixtures.mjs), the new page and the old page give the same CLASS_ACTIVITIES,
               SNIPPET_TRACKS and song-file entries, the same Songs list and the same card for every activity in
               English and Spanish, the same reads, writes, repaints and error-log lines; nothing has view 'quick'
     merge     three made-up quick songs (no recording; a recording; a recording with `times`), one with the title of a
               built song, one with markup in its title and words, merge beside the built songs (which stay exactly
               as they merge alone): one activity each, view 'quick', library + optional, no card, no track, an audio
               entry only with a recording and never the no-recording mark; on the Songs list (its own row, or a
               "Chords and lyrics" link on the built song's row, both languages), its chords column, never on In-Class
               Activities or the board, no Mark complete; Hidden takes it off; the device copy keeps it offline;
               taken off the list it leaves the page; sign-out (also while a read is on its way) clears it
     view      each opens through caActivityCardHtml in English and Spanish: the sheet line for line (every line's
               text exactly as typed, so the chords stay over their words), its kinds, every chord name in order (a
               pop-up only for a CHORD_DIAGRAMS name; a tap target per chord only with `times`), the bar only with a
               recording (Play, Back 10 s, the place, the four speeds opening on Normal, the loading line), markup
               shown as text, every inline handler compiles
     refused   one made-up bad doc per reason of quickSongCheck (and the no-recording mark on a played song), each
               reason seen; the audio reasons are builtSongCheck's own, word for word; a 40,000-character sheet
               passes and draws; all the bad docs in one list are left out, alone
     old       the old page meets the quick docs: its builtSongCheck refuses each (no throw) and its merge is the
               merge without them; a new page missing app/quicksongs.js refuses them the same way and still stops
     lines     qsLines gives app/sheet-text.js's sheetTextLines, line for line, on a corpus; the copied rules are
               the originals (QS_CHORD_RE, QS_HEAD_RE, QS_MAX_TEXT)
     player    on the virtual clock: Play at Normal (pitch held), Slowest, the slider (held while dragged), Back 10 s,
               Pause keeps the place, the chord heard is marked (THE LEAD's rule, at two speeds), a chord tap plays
               from that chord, one sound at a time (a second song, stopCardAudio, stopAllDemoAudio, playSequence,
               caStepRoundsIn, the hidden tab), the backstops (the view taken out, the song gone after sign-out), the
               mic-live guard, a private file still loading (the loading line; Pause or a stop: nothing starts
               later; a failure), the file's error and end, a hand scroll holds the follow, no listener left behind;
               on a console page the hidden tab leaves it playing
     console   on a console page (every teacher-*.js part): the kind label, the activity preview, Song builder's list
               and the song's own page (Delete only), its verdicts (no-recording marks never clash), Built songs'
               rows and file owners, the Songs view's tag, Edit / Unpublish / Export refused, Delete deletes no file
               for the no-recording mark
   Made-up data only; nothing leaves the process. */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { siteParts } from './site-src.mjs';
import { siteFiles, makeFirestore, makeIdb, makePage, goodSongs, publish, settle, hex } from './built-songs-sim.mjs';
import { MDocument } from './sim-dom.mjs';
import { VClock, vDateOf, turns } from './sb-world.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const VERBOSE = args.includes('--verbose'), BREAKS = args.includes('--breaks');
const OLD_REF = (() => { const i = args.indexOf('--old'); return i >= 0 ? args[i + 1] : null; })();
const J = JSON.stringify;
const ch = n => String.fromCharCode(n);

/* Every quick-song edit to a file the old page shares: [file, the text now, the text before]. A change to one of these
   lines changes its entry here (the run says which one no longer matches). */
const STRIP = [
  ["app/activities-2.js", "  if(typeof qsStopIn === 'function') qsStopIn(card);   // a quick song's recording (app/quicksongs.js)\n", ""],
  ["app/activities-2.js", "  const tools = caBarFabsHtml() + (a.kind === 'check' || a.view === 'quick' ? '' : caPrintBtnHtml(a)) + caFullBtnHtml();   // a quick song prints nothing yet (not in scope)\n", "  const tools = caBarFabsHtml() + (a.kind === 'check' ? '' : caPrintBtnHtml(a)) + caFullBtnHtml();\n"],
  ["app/activities-list.js", "     all. A quick song (app/quicksongs.js, 2026-12-09) is a whole recording\n     with no window: in the console it keeps playing the same way (no chord\n     is marked and the sheet does not follow while the tab is hidden). */\n", "     all. */\n"],
  ["app/activities-list.js", "    if(IS_TEACHER_MODE) songFileStopWaitKeepLoading(h => { const a = h.classList && h.classList.contains('pc') ? pcActivity(h) : null; return !!(a && a.card && a.card.wholeSong) || !!(h.classList && h.classList.contains('qs')); });   // .qs: a quick song (app/quicksongs.js) is a whole song too\n", "    if(IS_TEACHER_MODE) songFileStopWaitKeepLoading(h => { const a = h.classList && h.classList.contains('pc') ? pcActivity(h) : null; return !!(a && a.card && a.card.wholeSong); });\n"],
  ["app/activities-list.js", "    if(typeof qsStop === 'function' && !(IS_TEACHER_MODE && qsState)) qsStop();   // a quick song's recording (app/quicksongs.js): the console's keeps playing for the room, as a whole-song card does\n", ""],
  ["app/activities-list.js", "  if(typeof qsStop === 'function') qsStop();   // a quick song's recording (app/quicksongs.js; qsFrame has the same backstop)\n", ""],
  ["app/activities.js", "  /* A quick song (view:'quick', app/quicksongs.js): its directions line and its sheet, nothing else (no steps, no\n     mark row: a library song is never marked done). */\n  if(a.view === 'quick') return `<div class=\"ca-card-body\">${caIntroHtml(a, false, 0)}${qsViewHtml(a)}</div>`;\n", ""],
  ["app/audio-ui.js", "  if(typeof qsStop === 'function') qsStop();     // \u2026and a quick song's recording (view:'quick', app/quicksongs.js; guarded: a page holding this part without that one still stops the rest)\n", ""],
  ["app/audio-ui.js", "  if(typeof qsStop === 'function') qsStop();   // \u2026and a quick song's recording (app/quicksongs.js)\n", ""],
  ["app/builtsongs.js", "  /* A QUICK SONG (song.kind 'sheet', app/quicksongs.js) is checked there, whole. */\n  if(bsIsObj(doc) && bsIsObj(doc.song) && doc.song.kind === 'sheet') return typeof quickSongCheck === 'function' ? quickSongCheck(id, doc) : ['this page cannot read a quick song (app/quicksongs.js is missing)'];\n", ""],
  ["app/builtsongs.js", "    else if(a.id === 'no-recording') no(\"audio.id 'no-recording' is the quick songs' no-recording mark (QS_NO_REC, app/quicksongs.js): a played song names a real file\");\n", ""],
  ["app/builtsongs.js", "  if(bsIsObj(doc.song) && doc.song.kind === 'sheet') return quickSongExpand(id, doc);   // a QUICK SONG: { activity, track: null, audio (null with no recording), sheet: null }\n", ""],
  ["app/builtsongs.js", "    /* Its song files: the audio, and the chord sheet when it has one. Each is checked as the audio always was. A quick\n       song with no recording (qsDocNoRec, app/quicksongs.js) has none: its mark is no file. */\n    const noRec = !why.length && typeof qsDocNoRec === 'function' && qsDocNoRec(e.doc);\n    const files = why.length || noRec ? [] : [['audio', e.doc.audio.id, e.doc.audio.sha256]].concat(bsIsObj(e.doc.song.sheet) ? [['sheet', e.doc.song.sheet.id, e.doc.song.sheet.sha256]] : []);\n", "    /* Its song files: the audio, and the chord sheet when it has one. Each is checked as the audio always was. */\n    const files = why.length ? [] : [['audio', e.doc.audio.id, e.doc.audio.sha256]].concat(bsIsObj(e.doc.song.sheet) ? [['sheet', e.doc.song.sheet.id, e.doc.song.sheet.sha256]] : []);\n"],
  ["app/builtsongs.js", "    kept.forEach(k => { if(k.ex.track) SNIPPET_TRACKS[k.id] = k.ex.track; });   // a quick song has no track\n", "    kept.forEach(k => { SNIPPET_TRACKS[k.id] = k.ex.track; });\n"],
  ["app/builtsongs.js", "  kept.forEach(k => { if(k.ex.audio) audio[k.doc.audio.id] = k.ex.audio; if(k.ex.sheet) audio[k.doc.song.sheet.id] = k.ex.sheet; });   // no audio: a quick song with no recording\n", "  kept.forEach(k => { audio[k.doc.audio.id] = k.ex.audio; if(k.ex.sheet) audio[k.doc.song.sheet.id] = k.ex.sheet; });\n"],
  ["app/chordlinks.js", "   scrollBehavior(). It loads right after app/quicksongs.js, which follows\n   app/builtsongs.js (which must follow app/snippets.js directly): nothing in\n   those three names anything here at load (app/quicksongs.js uses the chord\n   pop-up and scrollBehavior() only when a student acts), and every later\n   part still loads after it.\n", "   scrollBehavior(). It loads right after app/builtsongs.js (which must\n   follow app/snippets.js directly): nothing in snippets.js or builtsongs.js\n   names anything here, and every later part still loads after it.\n"],
  ["app/explore.js", "  /* A quick song (app/quicksongs.js) names its chords on its sheet's chord lines. */\n  if(a && a.view === 'quick' && a.quick) return qsChordNames(a.quick.text).filter(nm => SONGS_LIB_CHORD_RE.test(nm));\n", ""],
  ["app/explore.js", "  /* A quick song's lyrics are its sheet's words lines (app/quicksongs.js). */\n  const lyrics = a.view === 'quick' && a.quick ? [{ rowLabels: qsWordsLines(a.quick.text) }] : ((a.card && a.card.sections) || []);\n  lyrics.forEach(s => (s.rowLabels || []).forEach(l => String(l || '').toLowerCase().split(/[^a-z\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1']+/).forEach(w => {\n", "  ((a.card && a.card.sections) || []).forEach(s => (s.rowLabels || []).forEach(l => String(l || '').toLowerCase().split(/[^a-z\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1']+/).forEach(w => {\n"],
  ["app/explore.js", "      extras: list.filter(x => x !== main).map(x => ({ a: x.a, label: x.a.card || x.a.view === 'quick' ? (x.part || title) : t('hub.libChordPractice') })),   // a quick song: \"Chords and lyrics\"\n", "      extras: list.filter(x => x !== main).map(x => ({ a: x.a, label: x.a.card ? (x.part || title) : t('hub.libChordPractice') })),\n"],
  ["app/start.js", "        // A quick song's recording playing (app/quicksongs.js, an earlier part: qsState from qsPlay until qsStop), the\n        // same reason.\n        if (typeof qsState !== 'undefined' && qsState) return 'playing';\n", ""],
  ["app/start.js", "    if(typeof qsStop === 'function') qsStop();   // …and a quick song's recording stops now, not at its frame's backstop (app/quicksongs.js)\n", ""],
  ["i18n.js", "    // QUICK SONGS (app/quicksongs.js, 2026-12-09): a chord sheet typed as text, with its recording when it has one.\n    // qs.intro / qs.introNoRec are the song's one directions line: at most 105 characters (BS_CAP; quickSongCheck\n    // refuses a longer one). Plain words: no praise, nothing about the site listening.\n    'qs.titleEnd':             { en: 'Chords and lyrics', es: 'Acordes y letra' },\n    'qs.intro':                { en: 'Play the song with the recording, changing chords on the word under each chord name.',\n                                 es: 'Toca la canci\\u00f3n con la grabaci\\u00f3n y cambia de acorde en la palabra que est\\u00e1 debajo de cada acorde.' },\n    'qs.introNoRec':           { en: 'Play the song from the sheet, changing chords on the word under each chord name.',\n                                 es: 'Toca la canci\\u00f3n leyendo la hoja y cambia de acorde en la palabra que est\\u00e1 debajo de cada acorde.' },\n    'qs.pause':                { en: 'Pause', es: 'Pausa' },\n    'qs.back':                 { en: 'Back 10 s', es: 'Atr\\u00e1s 10 s' },\n    'qs.backAria':             { en: 'Back 10 seconds', es: 'Atr\\u00e1s 10 segundos' },\n    'qs.posAria':              { en: 'Place in the song', es: 'Lugar en la canci\\u00f3n' },\n    'qs.timeOf':               { en: '{at} of {dur}', es: '{at} de {dur}' },\n    'qs.tapToPlay':            { en: 'Tap to play from here', es: 'Toca para empezar desde aqu\\u00ed' },\n", ""],
]

function oldFiles(files){
  const bad = [];
  const out = files.filter(([f]) => f !== 'app/quicksongs.js').map(([f, s]) => {
    for (const [sf, from, to] of STRIP) {
      if (sf !== f) continue;
      const n = s.split(from).length - 1;
      if (n !== 1) bad.push(`${f}: a quick-song edit is there ${n} times (must be once): ${J(from.slice(0, 70))}`);
      else s = s.replace(from, () => to);
    }
    return [f, s];
  });
  for (const [sf] of STRIP) if (!files.some(([f]) => f === sf)) bad.push(`${sf} is not a site file any more`);
  return { files: out, bad };
}

/* ── the made-up quick songs ── */
const TEXT = [
  '# Made-Up Road',
  '[Verse 1]',
  'G           C          D',
  'Walking down a made-up road',
  'Em          C      D/F#   G',
  'Singing words that are not real',
  '',
  '[Chorus]',
  'C     D     G     Em',
  'Hey hey hey, here we go',
  'Am7   D     Gsus2/B   Cmaj7',
  'Every chord a little test',
].join('\n');
const KINDS = ['title', 'head', 'chords', 'words', 'chords', 'words', 'gap', 'head', 'chords', 'words', 'chords', 'words'];
const TOKENS = ['G', 'C', 'D', 'Em', 'C', 'D/F#', 'G', 'C', 'D', 'G', 'Em', 'Am7', 'D', 'Gsus2/B', 'Cmaj7'];
const TIMES = TOKENS.map((_, i) => 2 + 4 * i);               // 2 .. 58 s
const NOREC = { id: 'no-recording', bytes: 1, sha256: '0'.repeat(64), durationSec: 1, centsOff: 0 };
const recAudio = (n, sec) => ({ id: `quick-test-${n}-${hex(500 + n).slice(0, 10)}`, bytes: 40000 + n, sha256: hex(500 + n), durationSec: sec, centsOff: 0 });
const quickDoc = (title, audio, song, artist) => ({ v: 1, title, artist: artist === undefined ? 'The Test Band' : artist, audio: JSON.parse(J(audio)), song: Object.assign({ kind: 'sheet', text: TEXT }, song || {}) });
const ESC_WORDS = '<script>alert("x")</script> & <img src=x onerror=alert(1)> \'one\'';
const QUICK = [
  { key: 'noRec', id: 'sb-quicknorec01', doc: quickDoc('Made-Up Road', NOREC) },
  { key: 'rec', id: 'sb-quickrec0001', doc: quickDoc('Another Made-Up Song', recAudio(1, 60)) },
  { key: 'timed', id: 'sb-quicktimed01', doc: quickDoc('A Third Made-Up Song', recAudio(2, 75), { times: TIMES }) },
];
const ESC = { key: 'markup', id: 'sb-quickesc0001', doc: quickDoc('<b>Bold</b> & "Co"', NOREC, { text: TEXT + '\n' + ESC_WORDS + '\nG  C' }, '<i>Band</i>') };

async function pageWith(files, songs, opts = {}){
  const shared = { fs: opts.fs || makeFirestore(), idb: opts.idb || makeIdb(new Map()), search: opts.search };
  if (songs) publish(shared.fs, songs);
  if (opts.setup) opts.setup(shared.fs);
  const p = makePage(files, shared);
  if (!opts.signedOut) p.signIn();
  await p.run('builtSongsSync()'); await settle();
  return { p, shared };
}
const STATE = 'JSON.stringify({ acts: CLASS_ACTIVITIES, tracks: SNIPPET_TRACKS, built: sfBuilt })';
const VIEWS = `(() => { const out = {}; for (const lang of ['en', 'es']) { setLang(lang); out[lang + '|songs'] = songsLibraryHtml();
  for (const a of CLASS_ACTIVITIES) { try { out[lang + '|' + a.id] = caActivityCardHtml(a); } catch (e) { out[lang + '|' + a.id] = 'THREW ' + e.message; } } }
  setLang('en'); return out; })()`;

/* A parsed view: the elements a student's browser would make of it. */
function parse(html){
  const d = new MDocument();
  d.body.innerHTML = html;
  return d;
}
/* Every inline handler in the parsed tree compiles (as checks.mjs 1bs does for the sets). */
function handlers(d){
  let n = 0; const bad = [];
  const walk = el => { for (const c of el.children) { for (const { name, value } of c.attributes) if (/^on/.test(name)) { n++; try { new Function('event', value); } catch (e) { bad.push(name + '=' + value.slice(0, 40)); } } walk(c); } };
  walk(d.body);
  return { n, bad };
}

/* ── the cases ── */
/* `files`: the site (a break changes one part); `pristine`: the site as it is, whose quick-song edits the old page
   takes out (a break in one of those lines must not count as caught there). */
async function runCases(files, pristine = files){
  let cases = 0, fails = 0; const lines = [];
  const ok = (cond, line) => { cases++; if (!cond) fails++; if (!cond || VERBOSE) lines.push((cond ? '  ✓ ' : '  ✗ ') + line); return !!cond; };
  const OLD = oldFiles(pristine);
  ok(!OLD.bad.length, `the page before quick songs: ${STRIP.length} quick-song edits taken out of ${new Set(STRIP.map(x => x[0])).size} files, each found once, and app/quicksongs.js left out${OLD.bad.length ? ': ' + OLD.bad.join('; ') : ''}`);
  const base = makePage(files);
  const GOOD = goodSongs(base);
  const PAIR = { key: 'pair', id: 'sb-quickpair001', doc: quickDoc(GOOD[0].doc.title, NOREC, null, GOOD[0].doc.artist) };
  const ALLQ = [...QUICK, PAIR, ESC];

  /* ── equal ── */
  for (const [name, songs, setup] of [['no built song', null], ['the list refused', null, F => { F.st.denyAll = true; }], [`only built songs (${GOOD.length} made-up)`, GOOD]]) {
    const a = await pageWith(files, songs, { setup }), b = await pageWith(OLD.files, songs, { setup });
    const va = a.p.run(VIEWS), vb = b.p.run(VIEWS);
    const keys = Object.keys(vb), diff = keys.filter(k => va[k] !== vb[k]);
    const sameState = a.p.run(STATE) === b.p.run(STATE);
    const io = p => J([p.shared.fs.st.reads, p.shared.fs.st.writes, p.p.run('__repaints'), p.p.run('__logs')]);
    ok(sameState && !diff.length && Object.keys(va).length === keys.length && io(a) === io(b),
      `equal (${name}): CLASS_ACTIVITIES (${a.p.run('CLASS_ACTIVITIES.length')}), SNIPPET_TRACKS, the song-file entries, the Songs list and ${keys.length - 2} card renders (2 languages) are the page's before quick songs, byte for byte; the same reads, writes, repaints and log lines${diff.length ? '; differ: ' + diff.slice(0, 4).join(', ') : ''}${sameState ? '' : '; the state differs'}`);
    ok(!a.p.run(`CLASS_ACTIVITIES.some(x => x.view === 'quick')`) && !Object.values(va).some(h => /class="qs[ "]/.test(h)) && a.p.run('qsState') === null,
      `equal (${name}): nothing has view 'quick', and no view draws a quick sheet`);
  }

  /* ── merge ── */
  const alone = await pageWith(files, GOOD);
  const M = await pageWith(files, [...GOOD, ...ALLQ]);
  const p = M.p;
  const builtOnly = p2 => p2.run(`JSON.stringify([CLASS_ACTIVITIES.filter(a => /^sb-/.test(a.id) && a.view !== 'quick'), SNIPPET_TRACKS])`);
  const recIds = ALLQ.filter(q => q.doc.audio.id !== 'no-recording').map(q => q.doc.audio.id);
  ok(builtOnly(p) === builtOnly(alone.p) && p.run(`JSON.stringify(Object.keys(sfBuilt).sort())`) === J([...Object.keys(alone.p.run('sfBuilt')), ...recIds].sort()) && p.run('__logs.length') === 0,
    `merge: the ${GOOD.length} built songs merge exactly as they do alone; the song-file entries are theirs plus the ${recIds.length} quick recordings; no log line`);
  ok(!p.run(`Object.prototype.hasOwnProperty.call(sfBuilt, 'no-recording')`) && p.run(`songFileEntry('no-recording')`) === null && p.run(`CLASS_ACTIVITIES.filter(a => a.view === 'quick' && !a.quick.audio).length`) === 3,
    'merge: the no-recording mark is no song file (no entry), and the 3 songs that carry it have no recording to play');
  const libEn = p.run('songsLibraryHtml()');
  p.run(`setLang('es')`); const libEs = p.run('songsLibraryHtml()'); p.run(`setLang('en')`);
  for (const q of ALLQ) {
    const rec = q.doc.audio.id !== 'no-recording', timed = Array.isArray(q.doc.song.times);
    const r = p.run(`(() => { const id = ${J(q.id)}; const all = CLASS_ACTIVITIES.filter(a => a.id === id); const a = all[0];
      return { n: all.length, view: a && a.view, shape: a && J([a.library, a.optional, !!a.card, a.steps.length, !!a.journey, !!a.teacherOnly, a.kind || '']),
        audio: a && a.quick.audio, dur: a && a.quick.durationSec, times: a && a.quick.times, track: Object.prototype.hasOwnProperty.call(SNIPPET_TRACKS, id),
        entry: ${rec ? `songFileEntry(${J(q.doc.audio.id)})` : 'null'}, lib: a && caIsLibrarySong(a), vis: a && caIsVisible(a), only: a && caIsPlayAlongOnly(a),
        board: !!caBoardOrder(CLASS_ACTIVITIES, {}, {}).number[id] || !!caBoardOrder(CLASS_ACTIVITIES, { [id]: { module: 4, pos: 1 } }, { seeded: true }).assigned[id],
        mark: a ? caMarkRowHtml(a, false, 'x') : 'none', card: a && caIsCard(a), title: a && a.title, title_es: a && a.title_es, intro: a && a.intro, intro_es: a && a.intro_es,
        chords: a && songsLibChords(a) }; function J(x){ return JSON.stringify(x); } })()`);
    ok(r.n === 1 && r.view === 'quick' && r.shape === J([true, true, false, 0, false, false, '']) && !r.card && !r.track,
      `merge ${q.key}: one activity, view 'quick', library + optional only, no card, no steps, no track`);
    ok(rec ? (r.audio === 'private:' + q.doc.audio.id && r.dur === q.doc.audio.durationSec && r.entry && r.entry.bytes === q.doc.audio.bytes && r.entry.sha256 === q.doc.audio.sha256)
           : (r.audio === null && r.dur === 0), `merge ${q.key}: ${rec ? 'its recording is a private song file with the doc\'s bytes' : 'no recording, no file'}; times ${timed ? 'kept' : 'none'}`
      + (J(r.times) === J(timed ? TIMES : null) ? '' : ' ✗ times ' + J(r.times)));
    ok(r.lib && r.only && !r.vis && !r.board && r.mark === '', `merge ${q.key}: on the Songs list, opens there (never on In-Class Activities, never on the board), no Mark complete`);
    const tail = q.doc.artist ? ' - ' + q.doc.artist : '';
    ok(r.title === `"${q.doc.title}"${tail} — Chords and lyrics` && r.title_es === `"${q.doc.title}"${tail} — Acordes y letra`
      && r.intro === p.run(`tIn(${J(rec ? 'qs.intro' : 'qs.introNoRec')}, 'en')`) && r.intro_es === p.run(`tIn(${J(rec ? 'qs.intro' : 'qs.introNoRec')}, 'es')`),
      `merge ${q.key}: title and directions in both languages (${rec ? 'with' : 'no'} recording)`);
    if (q === PAIR) {
      const row = (lib, label) => { const i = lib.indexOf(`songsLibraryOpen(&quot;${GOOD[0].id}&quot;)`); const end = lib.indexOf('</tr>', i); return i >= 0 && lib.slice(i, end).includes(`songsLibraryOpen(&quot;${q.id}&quot;)">${label}</button>`); };
      ok(row(libEn, 'Chords and lyrics') && row(libEs, 'Acordes y letra') && !libEn.includes(`sh-lib-play" aria-label="Play Along: ${GOOD[0].doc.title}" title="Play Along" onclick="songsLibraryOpen(&quot;${q.id}`),
        `merge pair: a quick song with a built song's title is a "Chords and lyrics" link on that song's row (EN and ES), not a row of its own`);
    } else {
      const want = TOKENS.concat(q === ESC ? ['G', 'C'] : []).filter((x, i, a) => a.indexOf(x) === i).filter(n => p.run(`SONGS_LIB_CHORD_RE.test(${J(n)})`));
      const esc = p.run(`escHtml(${J(q.doc.title)})`);
      ok(libEn.includes(`songsLibraryOpen(&quot;${q.id}&quot;)`) && libEn.includes(`<span class="sh-lib-title">${esc}</span>`) && J(r.chords) === J(want)
        && libEn.includes(`<span class="sh-lib-chords">${want.map(c => `<span>${c}</span>`).join('')}</span>`),
        `merge ${q.key}: a row of its own on Songs → More Play Along songs, the chords column ${want.join(' ')}`);
    }
  }
  ok(!libEn.includes('<b>Bold') && !libEn.includes('<i>Band') && libEn.includes('&lt;b&gt;Bold&lt;/b&gt; &amp; '), 'merge markup: the title and artist are text on the Songs list');
  {
    const lang = q => p.run(`songsLibLangOf(quickSongExpand('sb-langtest01', ${J(q)}).activity, 'Plain Title', '')`);
    const es = quickDoc('Plain Title', NOREC, { text: 'G   C\nque la vida es un amor\nD   G\ncuando yo te quiero mi corazon' }, '');
    ok(lang(QUICK[0].doc) === 'en' && lang(es) === 'es', `merge: the Songs page's language reads a quick song's words lines (English sheet: ${lang(QUICK[0].doc)}, Spanish sheet: ${lang(es)})`);
  }
  p.run(`hiddenActivityIds[${J(QUICK[1].id)}] = true`);
  ok(!p.run(`caIsLibrarySong(CLASS_ACTIVITIES.find(a => a.id === ${J(QUICK[1].id)}))`) && !p.run('songsLibraryHtml()').includes(QUICK[1].id), 'merge: Hidden takes a quick song off the Songs list');
  p.run(`delete hiddenActivityIds[${J(QUICK[1].id)}]`);
  {
    /* the mark is never in the clash tests: even a tracked song file named 'no-recording' clashes with nothing */
    const X = makePage(files, { fs: M.shared.fs, idb: makeIdb(new Map()) });
    X.run(`SONG_FILES['no-recording'] = { file: 'no-recording.mp3', bytes: 9, sha256: '${'1'.repeat(64)}', durationSec: 9 }`);
    X.signIn(); await X.run('builtSongsSync()'); await settle();
    ok(ALLQ.filter(q => q.doc.audio.id === 'no-recording').every(q => X.run(`CLASS_ACTIVITIES.some(a => a.id === ${J(q.id)})`)) && X.run('__logs.length') === 0, 'merge: the no-recording mark is in no clash test (a tracked file of that name clashes with nothing)');
  }
  {
    M.shared.fs.st.offline = true;
    const off = await pageWith(files, null, { fs: M.shared.fs, idb: M.shared.idb });
    ok(ALLQ.every(q => off.p.run(`CLASS_ACTIVITIES.filter(a => a.id === ${J(q.id)} && a.view === 'quick').length`) === 1), 'merge: offline, the device copy brings the quick songs back');
    M.shared.fs.st.offline = false;
  }
  {
    /* taken off the list; then sign-out; then sign-out while a read is on its way */
    M.shared.fs.docs.set('builtSongsMeta/list', { songs: Object.fromEntries(GOOD.map(s => [s.id, 1])) });
    const rp = p.run('__repaints');
    await p.run('builtSongsSync()'); await settle();
    ok(!p.run(`CLASS_ACTIVITIES.some(a => a.view === 'quick')`) && recIds.every(id => p.run(`songFileEntry(${J(id)})`) === null) && p.run(STATE) === alone.p.run(STATE) && p.run('__repaints') === rp + 1,
      'merge: taken off the list, every quick song leaves the page (with its file entry): the page is the built songs\' alone, with one repaint');
    publish(M.shared.fs, [...GOOD, ...ALLQ]);
    await p.run('builtSongsSync()'); await settle();
    p.run('builtSongsClear()');
    ok(p.run(STATE) === base.run(STATE), 'merge: sign-out clears the quick songs: the page is one with no built song');
    const s2 = await pageWith(files, ALLQ, { signedOut: true });
    s2.p.signIn(); const pend = s2.p.run('builtSongsSync()'); s2.p.run('builtSongsClear()'); await pend; await settle();
    ok(!s2.p.run(`CLASS_ACTIVITIES.some(a => /^sb-/.test(a.id))`) && s2.p.run('Object.keys(sfBuilt).length') === 0, 'merge: sign-out while the read is on its way: nothing merges after it');
  }

  /* ── view ── */
  const V = await pageWith(files, [...GOOD, ...ALLQ]);
  const diag = n => V.p.run(`qsHasDiagram(${J(n)})`);
  ok(TOKENS.some(diag) && TOKENS.some(n => !diag(n)) && !diag('constructor') && !diag('__proto__'), `view: the made-up sheet has chord names with a diagram (${TOKENS.filter(diag).length}) and without (${TOKENS.filter(n => !diag(n)).join(', ')}); Object.prototype names have none`);
  for (const q of [...QUICK, ESC]) {
    const rec = q.doc.audio.id !== 'no-recording', timed = Array.isArray(q.doc.song.times);
    const want = V.p.run(`qsLines(${J(q.doc.song.text)})`);
    const toks = TOKENS.concat(q === ESC ? ['G', 'C'] : []);
    for (const lang of ['en', 'es']) {
      V.p.run(`setLang(${J(lang)})`);
      const html = V.p.run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === ${J(q.id)}))`);
      const d = parse(html);
      const L = d.querySelectorAll('.qs-line');
      const kinds = L.map(e => e.className.replace('qs-line qs-', ''));
      const textsOk = L.length === want.length && L.every((e, i) => e.textContent === (want[i].kind === 'gap' ? ' ' : want[i].s));
      const chs = d.querySelectorAll('.qs-ch');
      const seeks = d.querySelectorAll('.qs-seek');
      const withDiag = d.querySelectorAll('[data-chord]');
      ok(d.querySelectorAll('.qs').length === 1 && !d.querySelector('.pc') && !d.querySelector('.ca-steps') && !d.querySelector('.ca-mark-row') && J(kinds) === J(want.map(l => l.kind))
        && (q !== ESC ? J(kinds) === J(KINDS) : true) && textsOk,
        `view ${q.key} [${lang}]: the sheet, ${L.length} lines, each line's text exactly as typed (the chords stay over their words), kinds ${[...new Set(kinds)].join('/')}; no practice card, steps or Mark complete`);
      ok(J(chs.map(e => e.textContent)) === J(toks) && withDiag.length === toks.filter(diag).length && withDiag.every(e => diag(e.getAttribute('data-chord')) && e.localName === 'button')
        && chs.filter(e => !e.hasAttribute('data-chord')).every(e => timed ? e.localName === 'button' : e.localName === 'b')
        && (timed ? J(seeks.map(e => Number(e.getAttribute('data-i')))) === J(toks.map((_, i) => i)) : seeks.length === 0),
        `view ${q.key} [${lang}]: ${chs.length} chord names in reading order, ${withDiag.length} with the chord pop-up${timed ? `, each a tap target 0..${toks.length - 1}` : ', no tap targets'}`);
      const bar = d.querySelector('.qs-bar');
      if (rec) {
        const sp = d.querySelectorAll('.qs-speed');
        const lab = k => V.p.run(`t(${J(k)})`);
        ok(bar && bar.querySelector('.qs-play') && bar.querySelector('.qs-back').textContent.includes(lab('qs.back')) && bar.querySelector('.qs-pos').getAttribute('max') === String(q.doc.audio.durationSec)
          && J(sp.map(e => e.getAttribute('data-rate'))) === J(['0.65', '0.85', '0.9', '1']) && J(sp.map(e => e.textContent)) === J(['ca.cardSlowest', 'ca.cardSlower', 'ca.cardSlow', 'ca.cardNormal'].map(lab))
          && J(sp.map(e => e.getAttribute('aria-pressed'))) === J(['false', 'false', 'false', 'true']) && d.querySelector('.qs').getAttribute('data-rate') === '1'
          && bar.querySelector('.sf-line').getAttribute('role') === 'status' && bar.querySelector('.qs-time').textContent === `0:00 / ${V.p.run(`qsClock(${q.doc.audio.durationSec})`)}`,
          `view ${q.key} [${lang}]: the bar: Play, ${lab('qs.back')}, the place (0 to ${q.doc.audio.durationSec} s), the four speeds 0.65 / 0.85 / 0.9 / 1 opening on Normal, the loading line`);
      } else ok(!bar && !d.querySelector('.qs-play'), `view ${q.key} [${lang}]: no recording, no bar`);
      const hd = handlers(d);
      ok(hd.n > 0 && !hd.bad.length && !d.selectorProblems.length, `view ${q.key} [${lang}]: ${hd.n} inline handlers compile${hd.bad.length ? '; failing: ' + hd.bad.join(', ') : ''}`);
      if (q === ESC) ok(!d.querySelector('script') && !d.querySelector('img') && !d.querySelector('.qs b:not(.qs-ch)') && L.some(e => e.textContent === ESC_WORDS)
        && !html.includes('<b>Bold') && !html.includes('<i>Band'), `view markup [${lang}]: the title, the artist and a words line of markup are text (no script, img or b element)`);
    }
    V.p.run(`setLang('en')`);
  }

  /* ── refused ── */
  {
    const P = V.p;
    const g = () => JSON.parse(J(QUICK[1].doc)), gn = () => JSON.parse(J(QUICK[0].doc)), gt = () => JSON.parse(J(QUICK[2].doc));
    const set = (d, f) => { f(d); return d; };
    const textWith = c => TEXT.replace('Singing words', 'Singing' + c + ' words');
    /* [name, doc, expected reason]; `call: 'q'` asks quickSongCheck itself (a doc builtSongCheck would not hand it),
       `id` another id, `audio` a recording's rule also asked of a built song (the same words expected). */
    const BAD = [
      { nm: 'the id', doc: g(), id: 'SB-NotAnId', re: /is not 'sb-' and 8 to 24/, call: 'q' },
      { nm: 'not an object', doc: null, re: /the song is not an object/, call: 'q' },
      { nm: 'an unknown field', doc: set(g(), d => { d.extra = 1; }), re: /unknown field\(s\): extra/ },
      { nm: 'an own __proto__ field', doc: JSON.parse('{"__proto__": {"x": 1}, ' + J(g()).slice(1)), re: /unknown field\(s\): __proto__/ },
      { nm: 'the format version', doc: set(g(), d => { d.v = 2; }), re: /format version 2/ },
      { nm: 'an empty title', doc: set(g(), d => { d.title = '  '; }), re: /the title is not 1 to 120/ },
      { nm: 'a long title', doc: set(g(), d => { d.title = 'x'.repeat(121); }), re: /the title is not 1 to 120/ },
      { nm: 'a title with a control character', doc: set(g(), d => { d.title = 'Bell' + ch(7); }), re: /the title is not 1 to 120/ },
      { nm: 'a title with " — "', doc: set(g(), d => { d.title = 'One — Two'; }), re: /the title contains " — "/ },
      { nm: 'a title with a right-to-left override (review R1-5)', doc: set(g(), d => { d.title = 'Bidi ' + ch(0x202e) + 'evil'; }), re: /the title is not 1 to 120/ },
      { nm: 'a title with a right-to-left mark (review R1-5)', doc: set(g(), d => { d.title = 'Mark' + ch(0x200f); }), re: /the title is not 1 to 120/ },
      { nm: 'an artist with a left-to-right isolate (review R1-5)', doc: set(g(), d => { d.artist = 'Band ' + ch(0x2066); }), re: /the artist is not 0 to 120/ },
      { nm: 'a title of only a zero-width space (review 2, R2-9)', doc: set(g(), d => { d.title = ch(0x200b); }), re: /the title is not 1 to 120/ },
      { nm: 'a title of only a byte-order mark, a zero-width joiner and spaces (review 2, R2-9)', doc: set(g(), d => { d.title = ' ' + ch(0xfeff) + ch(0x200d) + ' '; }), re: /the title is not 1 to 120/ },
      { nm: 'a title of only soft hyphens and a word joiner (review 2, R2-9)', doc: set(g(), d => { d.title = ch(0xad) + ch(0x2060) + ch(0xad); }), re: /the title is not 1 to 120/ },
      { nm: 'a long artist', doc: set(g(), d => { d.artist = 'x'.repeat(121); }), re: /the artist is not 0 to 120/ },
      { nm: 'an artist that is not text', doc: set(g(), d => { d.artist = 5; }), re: /the artist is not 0 to 120/ },
      { nm: 'an artist with " — "', doc: set(g(), d => { d.artist = 'A — B'; }), re: /the artist contains " — "/ },
      { nm: 'no audio', doc: set(g(), d => { delete d.audio; }), re: /audio is missing/ },
      { nm: 'audio that is text', doc: set(g(), d => { d.audio = 'no-recording'; }), re: /audio is missing/ },
      { nm: 'the mark with bytes 2', doc: set(gn(), d => { d.audio.bytes = 2; }), re: /not exactly \{ id: 'no-recording'/ },
      { nm: 'the mark with a gain', doc: set(gn(), d => { d.audio.gainDb = 0; }), re: /not exactly \{ id: 'no-recording'/ },
      { nm: 'the mark without centsOff', doc: set(gn(), d => { delete d.audio.centsOff; }), re: /not exactly \{ id: 'no-recording'/ },
      { nm: 'the mark with another sha256', doc: set(gn(), d => { d.audio.sha256 = 'a'.repeat(64); }), re: /not exactly \{ id: 'no-recording'/ },
      { nm: 'no song', doc: set(g(), d => { delete d.song; }), re: /song \(the chord sheet\) is missing/, call: 'q' },
      { nm: 'a song field it does not know', doc: set(g(), d => { d.song.bars = ['G']; }), re: /the quick song has unknown field\(s\): bars/ },
      { nm: 'a song field named constructor', doc: set(g(), d => { d.song.constructor = 1; }), re: /the quick song has unknown field\(s\): constructor/ },
      { nm: 'another kind', doc: set(g(), d => { d.song.kind = 'lyrics'; }), re: /song\.kind is "lyrics", not 'sheet'/, call: 'q' },
      { nm: 'text that is not text', doc: set(g(), d => { d.song.text = 5; }), re: /song\.text is not 1 to 40,000/ },
      { nm: 'empty text', doc: set(g(), d => { d.song.text = ''; }), re: /song\.text is not 1 to 40,000/ },
      { nm: 'text over 40,000 characters', doc: set(g(), d => { d.song.text = (TEXT + '\n').repeat(400).slice(0, 40001); }), re: /song\.text is not 1 to 40,000/ },
      ...[[13, 'a carriage return'], [0, 'a NUL'], [11, 'a vertical tab'], [12, 'a form feed'], [27, 'an escape'], [127, 'a DEL'], [0x85, 'a C1 new line'],
        [0x2028, 'a line separator'], [0x2029, 'a paragraph separator'], [0x202e, 'a right-to-left override'], [0x200f, 'a right-to-left mark'], [0x61c, 'an Arabic letter mark'], [0x2066, 'a left-to-right isolate']]
        .map(([c, nm]) => ({ nm: `text with ${nm}`, doc: set(g(), d => { d.song.text = textWith(ch(c)); }), re: new RegExp(`control character \\(U\\+${c.toString(16).toUpperCase().padStart(4, '0')}\\) on line 6`) })),
      { nm: 'no chord line', doc: set(g(), d => { d.song.text = 'Only words here\nand more words'; }), re: /song\.text has no chord line/ },
      { nm: 'times with no recording', doc: set(gn(), d => { d.song.times = TIMES; }), re: /song\.times is only for a song with a recording/ },
      { nm: 'times that are not a list', doc: set(gt(), d => { d.song.times = { 0: 2 }; }), re: /song\.times is not a list of seconds/ },
      { nm: 'one time too few', doc: set(gt(), d => { d.song.times = TIMES.slice(1); }), re: /song\.times has 14 times, but the text has 15 chord names/ },
      { nm: 'one time too many', doc: set(gt(), d => { d.song.times = TIMES.concat([70]); }), re: /song\.times has 16 times, but the text has 15 chord names/ },
      { nm: 'a time below 0', doc: set(gt(), d => { d.song.times[0] = -0.5; }), re: /song\.times\[0\] is not a second from 0 to the recording's length/ },
      { nm: 'a time past the end', doc: set(gt(), d => { d.song.times[14] = 75.5; }), re: /song\.times\[14\] is not a second/ },
      { nm: 'a time that is text', doc: set(gt(), d => { d.song.times[3] = '14'; }), re: /song\.times\[3\] is not a second/ },
      { nm: 'a time that is null', doc: set(gt(), d => { d.song.times[3] = null; }), re: /song\.times\[3\] is not a second/ },
      { nm: 'a time going back', doc: set(gt(), d => { d.song.times[6] = 5; }), re: /song\.times\[6\] is earlier than the one before it/ },
      { nm: 'a played song with the no-recording mark', doc: set(JSON.parse(J(GOOD[0].doc)), d => { d.audio = Object.assign({}, NOREC, { bytes: 4000, sha256: hex(77), durationSec: d.audio.durationSec }); }), re: /audio\.id 'no-recording' is the quick songs' no-recording mark/ },
    ];
    /* a real recording's every rule: the reasons are builtSongCheck's own, word for word */
    for (const [nm, f] of [['an unknown field', a => { a.extra = 1; }], ['an id with capitals', a => { a.id = 'Not-An-Id'; }], ['bytes 0', a => { a.bytes = 0; }], ['a sha256 of capitals', a => { a.sha256 = 'A'.repeat(64); }],
      ['no length', a => { a.durationSec = 0; }], ['11 cents off', a => { a.centsOff = 11; }], ['a gain of 41 dB', a => { a.gainDb = 41; }], ['a short source sha', a => { a.sourceSha256 = 'abc'; }]])
      BAD.push({ nm: `a recording with ${nm}`, doc: set(g(), d => f(d.audio)), re: /^audio/, audio: f });
    const mergeable = [];
    let i = 0;
    for (const b of BAD) {
      const id = b.id || 'sb-quickbad' + String(++i).padStart(3, '0');
      let why;
      try { why = P.run(`${b.call === 'q' ? 'quickSongCheck' : 'builtSongCheck'}(${J(id)}, JSON.parse(${J(J(b.doc))}))`); }   /* as a store hands it over: an own __proto__ key stays a key */
      catch (e) { why = ['THREW ' + e.message]; }
      let same = true;
      if (b.audio) {
        const built = set(JSON.parse(J(GOOD[0].doc)), d => b.audio(d.audio));
        const bw = P.run(`builtSongCheck(${J(GOOD[0].id)}, ${J(built)})`).filter(x => /^audio/.test(x));
        same = J(why.filter(x => /^audio/.test(x))) === J(bw) && bw.length > 0;
      }
      ok(Array.isArray(why) && why.some(x => b.re.test(x)) && same, `refused: ${b.nm}: ${J(why[0] || '(passed)').slice(0, 110)}${b.audio ? (same ? ' (builtSongCheck\'s words)' : ' ✗ not builtSongCheck\'s words') : ''}`);
      if (b.call !== 'q') mergeable.push({ id, doc: b.doc });
    }
    /* what passes */
    const GOOD_Q = [
      ['times at 0 and at the very end, two the same', set(gt(), d => { d.song.times = TIMES.map((x, k) => k === 0 ? 0 : k === 14 ? 75 : k === 2 ? TIMES[1] : x); })],
      ['an empty artist', set(gn(), d => { d.artist = ''; })],
      ['a tab in the text', set(gn(), d => { d.song.text = TEXT.replace('G           C          D', 'G\tC\tD'); })],
      ['a recording with its gain and source', set(g(), d => { d.audio.gainDb = -1.5; d.audio.sourceSha256 = hex(9); })],
      ['savedAt beside the fields', set(g(), d => { d.savedAt = 1; })],
      ['a sheet of 40,000 characters', set(gn(), d => { d.song.text = (TEXT + '\n').repeat(400).slice(0, 40000); })],
      /* Real titles (review 2, R2-9: only the invisible-only title is refused) */
      ...['¿Quién Será?', '¡Ay Caramba!', 'Sinéad O’Connor', "Guns N' Roses", 'Mañana', 'Bad Bunny 🐰', 'Family ' + String.fromCodePoint(0x1f468) + ch(0x200d) + String.fromCodePoint(0x1f469) + ch(0x200d) + String.fromCodePoint(0x1f467) + ' Song',
        String.fromCodePoint(0x1f468) + ch(0x200d) + String.fromCodePoint(0x1f469) + ch(0x200d) + String.fromCodePoint(0x1f467), ch(0x2764) + ch(0xfe0f) + ' Love', 'שלום', 'سلام', 'Zero' + ch(0x200b) + 'Width']
        .map(t => [`the title ${J(t)}`, set(gn(), d => { d.title = t; })]),
    ];
    for (const [nm, doc] of GOOD_Q) { const why = P.run(`builtSongCheck('sb-quickgood01', ${J(doc)})`); ok(J(why) === '[]', `passes: ${nm}${why.length ? ': ' + why[0] : ''}`); }
    {
      const big = GOOD_Q[5][1];
      const t0 = Date.now();
      const h = P.run(`qsViewHtml(quickSongExpand('sb-quickbig001', ${J(big)}).activity)`);
      const ms = Date.now() - t0, d = parse(h);
      ok(d.querySelectorAll('.qs-line').length === big.song.text.split('\n').length && ms < 2000, `passes: the 40,000-character sheet draws (${d.querySelectorAll('.qs-line').length} lines, ${ms} ms)`);
    }
    {
      const tab = P.run(`qsViewHtml(quickSongExpand('sb-quicktab001', ${J(GOOD_Q[2][1])}).activity)`);
      ok(parse(tab).querySelectorAll('.qs-chords')[0].textContent === 'G    C    D', 'passes: a tab in the text draws as four spaces (as app/sheet-text.js counts it)');
    }
    /* every bad doc that reaches a merge, in one list beside the good ones: each left out, alone */
    /* An own __proto__ key is refused above, as the store would hand it over; it is not put on the list: the page's
       read copies a doc with Object.assign (app/builtsongs.js bsSyncOnce, as for every built song), which makes such a
       key the copy's prototype, not a field. firestore.rules lets no builtSongs doc have that field. */
    const bads = mergeable.filter(b => !Object.prototype.hasOwnProperty.call(b.doc, '__proto__'));
    const R = await pageWith(files, [...GOOD, ...QUICK, ...bads]);
    ok(bads.every(b => !R.p.run(`CLASS_ACTIVITIES.some(a => a.id === ${J(b.id)})`)) && QUICK.every(q => R.p.run(`CLASS_ACTIVITIES.some(a => a.id === ${J(q.id)})`)) && builtOnly(R.p) === builtOnly(alone.p) && R.p.run('__logs.length') <= 1,
      `refused: ${bads.length} bad docs on one list are each left out; the ${QUICK.length} good quick songs and ${GOOD.length} built songs merge; ${R.p.run('__logs.length')} log line`);
  }

  /* ── old ── */
  {
    const O = await pageWith(OLD.files, [...GOOD, ...ALLQ]), O0 = await pageWith(OLD.files, GOOD);
    let threw = 0, refused = 0;
    for (const q of ALLQ) { try { const w = O.p.run(`builtSongCheck(${J(q.id)}, ${J(q.doc)})`); if (Array.isArray(w) && w.length) refused++; } catch (e) { threw++; } }
    ok(refused === ALLQ.length && !threw, `old: the page before quick songs refuses each quick doc (${refused} of ${ALLQ.length}; ${threw} threw), e.g. ${J(O.p.run(`builtSongCheck(${J(QUICK[0].id)}, ${J(QUICK[0].doc)})`)[0]).slice(0, 80)}`);
    ok(O.p.run(STATE) === O0.p.run(STATE) && O.p.run('__logs.length') <= 1 && O.shared.fs.st.writes === 0, `old: its merge with the quick songs on the list is its merge without them (${O.p.run('__logs.length')} log line)`);
    const noQs = files.filter(([f]) => f !== 'app/quicksongs.js');
    const N = await pageWith(noQs, [...GOOD, ...ALLQ]);
    const w = N.p.run(`builtSongCheck(${J(QUICK[0].id)}, ${J(QUICK[0].doc)})`);
    let stops = 'ok';
    try { N.p.run('stopCardAudio(); stopAllDemoAudio(); caStopRoundsIn({ querySelectorAll: () => [], contains: () => false });'); N.ctx = N.p.ctx; N.p.ctx.document.hidden = true; (N.p.docListeners.visibilitychange || []).forEach(f => f()); N.p.ctx.document.hidden = false; } catch (e) { stops = e.message; }
    ok(J(w) === J(['this page cannot read a quick song (app/quicksongs.js is missing)']) && builtOnly(N.p) === builtOnly(alone.p) && !N.p.run(`CLASS_ACTIVITIES.some(a => a.view === 'quick')`) && stops === 'ok',
      `old: a new page missing app/quicksongs.js leaves the quick songs out (${J(w[0]).slice(0, 60)}), merges the built songs, and its stops still run (${stops})`);
  }

  /* ── lines ── */
  {
    const P = V.p;
    const corpus = [TEXT, ESC.doc.song.text, '  G  \n[Intro]\n [Verse] \n#Title\n# \n#  Spaced title\nG C D x\nN.C.\nA/C#  E\nGmaj7 Cadd9\nE5 A5 B5\nBb  F/A\nH7\nG\tC\n',
      'G' + ch(0xa0) + 'C\nD' + ch(0x200b) + 'G\nEm' + ch(0x2003) + 'Am\n' + ch(0xfeff) + '[Bridge]\n\n\n   \nC7  Fmaj7\nwords and G\n[a [b] c]\n[' + 'x'.repeat(41) + ']'];
    let same = 0, lines = 0;
    for (const t of corpus) { const a = P.run(`JSON.stringify(qsLines(${J(t)}))`), b = P.run(`JSON.stringify(sheetTextLines(${J(t)}))`); lines += JSON.parse(b).length; if (a === b) same++; }
    ok(same === corpus.length, `lines: qsLines gives sheetTextLines' kinds and text on ${same} of ${corpus.length} texts (${lines} lines)`);
    ok(P.run('QS_CHORD_RE.source === PC_SHEET_CHORD_RE.source && QS_CHORD_RE.flags === PC_SHEET_CHORD_RE.flags && QS_HEAD_RE.source === PC_SHEET_HEAD_RE.source && QS_HEAD_RE.flags === PC_SHEET_HEAD_RE.flags && QS_MAX_TEXT === SHEET_EDIT_MAX'),
      'lines: QS_CHORD_RE, QS_HEAD_RE and QS_MAX_TEXT are app/cards-sheet.js\'s and app/sheet-text.js\'s');
    ok(P.run('QS_START_RATE') === 1 && P.run('JSON.stringify(qsRates())') === J([0.65, 0.85, 0.9, 1]) && P.run('JSON.stringify(qsRates())') === P.run('JSON.stringify(PC_ONE_FILE_RATES)'),
      'lines: a quick song opens on Normal (QS_START_RATE 1) and its speeds are the one-file stops');
  }

  /* ── player ── */
  await playerCases(files, ok, GOOD, ALLQ);
  /* ── console ── */
  await consoleCases(files, ok, GOOD, ALLQ);
  return { cases, fails, lines };
}

/* ── the player, on a virtual clock ── */
async function playerCases(files, ok, GOOD, ALLQ){
  const W = await pageWith(files, [...GOOD, ...ALLQ]);
  const T = await pageWith(files, [...GOOD, ...ALLQ], { search: '?teacher' });
  for (const pg of [W, T]) virtualize(pg);
  const P = W.p, run = P.run, ctx = P.ctx, clock = W.clock, AUD = W.audios;
  const rec = ALLQ[1], timed = ALLQ[2];
  const adv = ms => clock.advance(ms, () => turns(3));
  const el = (name, x) => { ctx[name] = x; return x; };
  /* the cards drawn open, as a student who opened them sees them */
  const draw = (...qs) => { W.doc.body.innerHTML = qs.map(q => run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === ${J(q.id)}))`)).join(''); W.doc.querySelectorAll('details').forEach(d => d.setAttribute('open', '')); return qs.map(q => W.doc.querySelector(`.qs[data-id="${q.id}"]`)); };
  const st = () => run('qsState');
  const playing = a => !!a && !a.paused && a.src !== '';
  const press = (root, sel, fn) => { el('__b', root.querySelector(sel)); run(`${fn}(__b)`); };
  const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;

  /* Play at Normal */
  let [R] = draw(rec);
  press(R, '.qs-play', 'qsToggle');
  let A = AUD[AUD.length - 1];
  ok(AUD.length === 1 && A.src === 'blob:sim-' + rec.doc.audio.id && A.playbackRate === 1 && A.preservesPitch === true && playing(A) && R.dataset.playing === '1'
    && R.querySelector('.qs-play').textContent.includes(run(`t('qs.pause')`)) && st() && st().root === R, 'player: Play starts the recording (the page\'s loaded copy) at Normal, pitch held; the button says Pause');
  await adv(2160);   /* the place is drawn every 6th frame (240 ms): at 2.16 s */
  ok(near(A.currentTime, 2.16, 0.01) && R.querySelector('.qs-time').textContent === '0:02 / 1:00' && near(Number(R.querySelector('.qs-pos').value), 2.16, 0.01), `player: 2 s later the place shows 0:02 / 1:00 (${A.currentTime.toFixed(2)} s)`);
  /* Slowest */
  press(R, '.qs-speed[data-rate="0.65"]', 'qsSetRate');
  const t0 = A.currentTime; await adv(2000);
  const sp = R.querySelectorAll('.qs-speed');
  ok(A.playbackRate === 0.65 && A.defaultPlaybackRate === 0.65 && R.dataset.rate === '0.65' && near(A.currentTime - t0, 1.3, 0.05)
    && J(sp.map(e => e.getAttribute('aria-pressed'))) === J(['true', 'false', 'false', 'false']) && sp[0].classList.contains('on') && !sp[3].classList.contains('on'),
    `player: Slowest plays at 0.65 (2 s of clock = ${(A.currentTime - t0).toFixed(2)} s of song), its button pressed alone`);
  /* the slider, held while dragged; Back 10 s */
  const pos = el('__pos', R.querySelector('.qs-pos'));
  pos.value = '30'; run('qsSeek(__pos)');
  await adv(1000);
  const held = pos.value;
  run('qsSeekDone(__pos)');
  ok(near(A.currentTime, 30.65, 0.05) && held === '30' && !pos.dataset.drag && near(Number(pos.value), 30.65, 0.1), `player: the slider moves the song to 30 s; while it is held the knob stays where the student put it (${held}); let go, it follows the song`);
  press(R, '.qs-back', 'qsBack');
  ok(near(A.currentTime, 20.65, 0.05) && playing(A), `player: Back 10 s (${A.currentTime.toFixed(2)} s), still playing`);
  /* Pause keeps the place */
  press(R, '.qs-play', 'qsToggle');
  ok(st() === null && A.paused && A.src === '' && near(Number(R.dataset.at), 20.65, 0.02) && !R.dataset.playing && R.querySelector('.qs-play').textContent.includes(run(`t('ca.cardPlay')`)),
    `player: Pause stops and lets the file go, keeping the place (${R.dataset.at} s); the button says Play`);
  press(R, '.qs-play', 'qsToggle');
  A = AUD[AUD.length - 1];
  ok(AUD.length === 2 && near(A.currentTime, 20.65, 0.02) && A.playbackRate === 0.65 && playing(A), 'player: Play again goes on from that place, at the speed chosen');
  run('qsStop()');

  /* the chord heard is marked (THE LEAD: the decoder's place less the speakers' delay, times the speed) */
  [R] = draw(timed);
  const lead = run(`typeof pcLead === 'function' ? pcLead() : 0`), lat = run('snipLatency()');
  const idxAt = (sec) => { let k = -1; TIMES.forEach((t, j) => { if (t <= sec) k = j; }); return k; };
  const markOk = rate => { const a = AUD[AUD.length - 1]; const heard = a.currentTime + (lead - lat) * rate; const want = idxAt(heard); const now = W.doc.querySelectorAll('.qs-now');
    return { ok: want < 0 ? now.length === 0 : now.length === 1 && Number(now[0].getAttribute('data-i')) === want && now[0].textContent === TOKENS[want], want, got: now.map(e => e.getAttribute('data-i')).join(',') }; };
  press(R, '.qs-play', 'qsToggle');
  const marks = [];
  /* at 2.04 s and 10.04 s the decoder is past a chord the speakers have not played yet: the mark waits for it */
  for (const step of [520, 1520, 80, 4000, 3920, 80, 9000, 20000]) { await adv(step); const m = markOk(1); m.raw = idxAt(AUD[AUD.length - 1].currentTime); marks.push(m); }
  ok(marks.every(m => m.ok) && marks.some(m => m.want < 0) && marks.some(m => m.raw !== m.want) && new Set(marks.map(m => m.want)).size >= 5,
    `player: at Normal the chord heard is marked, one at a time (${marks.map(m => m.want).join(', ')}; lead ${lead}, delay ${lat}: ${marks.filter(m => m.raw !== m.want).length} moments where the decoder is already on the next chord)`);
  press(R, '.qs-speed[data-rate="0.65"]', 'qsSetRate');
  const marks2 = [];
  for (const step of [3000, 5000, 7000]) { await adv(step); marks2.push(markOk(0.65)); }
  ok(marks2.every(m => m.ok), `player: at Slowest too (${marks2.map(m => m.want).join(', ')})`);
  /* a chord tap: playing, then stopped */
  el('__c', R.querySelector('.qs-seek[data-i="9"]')); run('qsChordTap(null, __c)');
  await adv(40);
  A = AUD[AUD.length - 1];
  ok(near(A.currentTime, TIMES[9] + 0.04 * 0.65, 0.03) && W.doc.querySelector('.qs-now') && W.doc.querySelector('.qs-now').getAttribute('data-i') === '9', `player: a tap on a chord while playing goes to it (${A.currentTime.toFixed(2)} s) and marks it at once`);
  run('qsStop()');
  el('__c', R.querySelector('.qs-seek[data-i="5"]')); run('qsChordTap(null, __c)');
  A = AUD[AUD.length - 1];
  const startAt = A.currentTime;
  await adv(40);
  ok(near(startAt, TIMES[5], 0.001) && playing(A) && W.doc.querySelector('.qs-now').getAttribute('data-i') === '5', `player: a tap on a chord while stopped plays from it (${startAt} s), marked at once`);
  run('qsStop()');
  ok(W.doc.querySelectorAll('.qs-now').length === 1 && R.dataset.at !== '0', 'player: stopped, the chord where it stopped stays marked');
  /* the follow: a hand scroll holds it for QS_HAND_MS; no listener is left behind */
  {
    const scrolls = []; W.doc.documentElement.scrollBy = o => scrolls.push(o);
    press(R, '.qs-speed[data-rate="1"]', 'qsSetRate');   /* at Normal: a chord every 4 s */
    el('__c', R.querySelector('.qs-seek[data-i="0"]')); run('qsChordTap(null, __c)');
    for (let k = 0; k < 4; k++) await adv(4000);
    const free = scrolls.length;
    ok(free >= 3, `player: the sheet follows the marked chord (${free} follow scrolls in 16 s)`);
    (W.listeners.wheel || []).slice().forEach(f => f());
    const n0 = scrolls.length; await adv(3500);
    const heldN = scrolls.length - n0;
    await adv(4500);
    ok(heldN === 0 && scrolls.length > n0, `player: a wheel scroll by hand holds the follow (${heldN} scrolls in the next 3.5 s), then it follows again`);
    run('qsStop()');
    const left = ['wheel', 'touchmove', 'scroll'].reduce((n, k) => n + (W.listeners[k] || []).length, 0);
    ok(left === 0, `player: stopped, no wheel, touch or scroll listener is left (${left})`);
  }

  /* one sound at a time: every stop */
  const [R1, R2] = draw(rec, timed);
  const stopBy = async (name, f) => {
    press(R1, '.qs-play', 'qsToggle'); const a = AUD[AUD.length - 1];
    const was = playing(a);
    await f(); await adv(80);
    ok(was && !playing(a) && st() === null && (!R1.isConnected || !R1.dataset.playing), `player: ${name} stops it`);
  };
  {
    press(R1, '.qs-play', 'qsToggle'); const a1 = AUD[AUD.length - 1];
    press(R2, '.qs-play', 'qsToggle'); const a2 = AUD[AUD.length - 1];
    ok(!playing(a1) && playing(a2) && !R1.dataset.playing && R2.dataset.playing === '1' && AUD.filter(playing).length === 1 && st().root === R2, 'player: Play on a second song stops the first (one sound)');
    run('qsStop()');
  }
  await stopBy('stopCardAudio()', () => run('stopCardAudio()'));
  await stopBy('stopAllDemoAudio()', () => run('stopAllDemoAudio()'));
  await stopBy('playSequence (a step\'s Play)', () => run('playSequence([60], 100, null)'));
  await stopBy('its card closing (caStopRoundsIn)', () => { el('__card', R1.parentElement); run('caStopRoundsIn(__card)'); });
  {
    press(R1, '.qs-play', 'qsToggle'); const a = AUD[AUD.length - 1];
    el('__other', R2.parentElement); run('qsStopIn(__other)');
    ok(playing(a) && st() && st().root === R1, 'player: another card closing leaves it playing');
    run('qsStop()');
  }
  await stopBy('the tab hidden (a student\'s page)', () => { W.doc.hidden = true; (P.docListeners.visibilitychange || []).forEach(f => f()); W.doc.hidden = false; });
  await stopBy('the view taken out of the page (the frame\'s backstop)', () => { W.doc.body.innerHTML = ''; });
  draw(rec, timed);
  const [Rb] = [W.doc.querySelector(`.qs[data-id="${rec.id}"]`)];
  {
    el('__b', Rb.querySelector('.qs-play')); run('qsToggle(__b)'); const a = AUD[AUD.length - 1];
    run(`(() => { const i = CLASS_ACTIVITIES.findIndex(x => x.id === ${J(rec.id)}); window.__gone = CLASS_ACTIVITIES.splice(i, 1)[0]; })()`);
    await adv(1300);
    ok(!playing(a) && st() === null, 'player: the song gone from the list (a merge, sign-out) stops it within 30 frames (the backstop)');
    run('CLASS_ACTIVITIES.push(__gone)');
  }
  {
    ctx.coachMicLive = true; const n = AUD.length;
    el('__b', Rb.querySelector('.qs-play')); run('qsToggle(__b)');
    ok(AUD.length === n && st() === null && !Rb.dataset.playing, 'player: never plays into a live mic (window.coachMicLive)');
    ctx.coachMicLive = false;
  }
  /* a private file still loading */
  {
    run(`window.__loads = []; window.__failed = []; songFileLoad = (id, onP, w) => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); p.release = () => { p.released = true; }; __loads.push({ id, res, rej, p, onP }); return p; }; songLoadFailed = code => __failed.push(code);`);
    const id = rec.doc.audio.id;
    run(`sfUrls.delete(${J(id)})`);
    const n = AUD.length;
    el('__b', Rb.querySelector('.qs-play')); run('qsToggle(__b)');
    run('__loads[0].onP(0.4)');
    const line = Rb.querySelector('.sf-line').textContent;
    ok(AUD.length === n && Rb.dataset.playing === '1' && line === run(`t('sf.loading', { pct: 40 })`), `player: a private file not on this page yet: "${line}" in the bar, nothing plays yet`);
    run('qsToggle(__b)');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[0].res('blob:sim-' + ${J(id)})`); await adv(100);
    ok(AUD.length === n && st() === null && Rb.querySelector('.sf-line').textContent === '' && !Rb.dataset.playing && run('__loads[0].p.released') === true, 'player: Pause while it loads: nothing starts when the file comes, the line is cleared, the load let go');
    run(`sfUrls.delete(${J(id)})`);
    run('qsToggle(__b)'); run('stopCardAudio()');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[1].res('blob:sim-' + ${J(id)})`); await adv(100);
    ok(AUD.length === n && st() === null, 'player: a stop anywhere while it loads (stopCardAudio): nothing starts later');
    run(`sfUrls.delete(${J(id)})`);
    run('qsToggle(__b)'); run('qsStop()');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[2].res('blob:sim-' + ${J(id)})`); await adv(100);
    ok(AUD.length === n && st() === null && !Rb.dataset.playing, 'player: qsStop() itself ends a wait: nothing starts later');
    run(`sfUrls.delete(${J(id)})`);
    Rb.dataset.at = '12';
    run('qsToggle(__b)');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[3].res('blob:sim-' + ${J(id)})`); await adv(100);
    const a = AUD[AUD.length - 1];
    ok(AUD.length === n + 1 && playing(a) && near(a.currentTime, 12.1, 0.05) && Rb.querySelector('.sf-line').textContent === '', 'player: the file comes: it plays from the place, the line cleared');
    run('qsStop()');
    run(`sfUrls.delete(${J(id)})`);
    run('qsToggle(__b)'); run(`__loads[4].rej({ code: 'failed' })`); await adv(100);
    ok(AUD.length === n + 1 && st() === null && run('__failed.length') === 1 && Rb.querySelector('.sf-line').textContent !== '', `player: the file fails: the line says so ("${Rb.querySelector('.sf-line').textContent}") and the song help is asked (songLoadFailed)`);
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)})`);
    /* the file's own error and end */
    run('qsToggle(__b)'); let b = AUD[AUD.length - 1]; b.fire('error');
    ok(st() === null && !playing(b) && run('__failed.length') === 2, 'player: the recording errors: stopped, the song help asked');
    run('qsToggle(__b)'); b = AUD[AUD.length - 1]; b.fire('ended');
    ok(st() === null && Rb.dataset.at === '0' && !Rb.dataset.playing, 'player: the recording ends: stopped, the next Play starts from the top');
  }
  /* a console page: the hidden tab leaves it playing for the room */
  {
    const tp = T.p; T.doc.body.innerHTML = tp.run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === ${J(rec.id)}))`);
    tp.ctx.__b = T.doc.querySelector('.qs-play'); tp.run('qsToggle(__b)'); const a = T.audios[T.audios.length - 1];
    T.doc.hidden = true; (tp.docListeners.visibilitychange || []).forEach(f => f()); T.doc.hidden = false;
    ok(playing(a) && tp.run('qsState') !== null, 'player: on a console page the hidden tab (the projector on the slides) leaves it playing, as a whole-song card');
    tp.run('qsStop()');
  }
  await reviewCases(files, ok, W, GOOD, ALLQ);
}
/* ── stage 1 review, round 1 (R1-1, R1-2, R1-3, R1-6): each case turns red without its fix ── */
async function reviewCases(files, ok, W, GOOD, ALLQ){
  const P = W.p, run = P.run, ctx = P.ctx, clock = W.clock, AUD = W.audios;
  const rec = ALLQ[1], timed = ALLQ[2];
  const adv = ms => clock.advance(ms, () => turns(3));
  const el = (name, x) => { ctx[name] = x; return x; };
  const st = () => run('qsState');
  const playing = a => !!a && !a.paused && a.src !== '';
  const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
  const draw = (...qs) => { W.doc.body.innerHTML = qs.map(q => run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === ${J(q.id)}))`)).join(''); W.doc.querySelectorAll('details').forEach(d => d.setAttribute('open', '')); return qs.map(q => W.doc.querySelector(`.qs[data-id="${q.id}"]`)); };
  const id = rec.doc.audio.id;
  /* R1-1: a seek made while the song loads is where it starts */
  {
    run(`window.__loads = []; songFileLoad = (id, onP, w) => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); p.release = () => {}; __loads.push({ id, res, rej, p, onP }); return p; };`);
    let [R] = draw(rec);
    run(`sfUrls.delete(${J(id)})`);
    el('__b', R.querySelector('.qs-play')); run('qsToggle(__b)');
    const pos = el('__pos', R.querySelector('.qs-pos'));
    pos.value = '40'; run('qsSeek(__pos)'); run('qsSeekDone(__pos)');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[0].res('blob:sim-' + ${J(id)})`); await adv(300);
    let a = AUD[AUD.length - 1];
    ok(playing(a) && near(a.currentTime, 40.3, 0.05) && near(Number(R.querySelector('.qs-pos').value), 40.24, 0.1), `review R1-1: the slider moved to 40 s while "Loading the song…": it starts there (${a.currentTime.toFixed(2)} s, the knob at ${R.querySelector('.qs-pos').value})`);
    run('qsStop()');
    [R] = draw(rec);
    R.dataset.at = '25';
    run(`sfUrls.delete(${J(id)})`);
    el('__b', R.querySelector('.qs-play')); run('qsToggle(__b)');
    el('__bk', R.querySelector('.qs-back')); run('qsBack(__bk)');
    run(`sfUrls.set(${J(id)}, 'blob:sim-' + ${J(id)}); __loads[1].res('blob:sim-' + ${J(id)})`); await adv(100);
    a = AUD[AUD.length - 1];
    ok(playing(a) && near(a.currentTime, 15.1, 0.05), `review R1-1: Back 10 s pressed while it loads (from 25 s): it starts at 15 s (${a.currentTime.toFixed(2)} s)`);
    run('qsStop()');
  }
  /* R1-2: a chord timed at the recording's very end */
  {
    const endDoc = JSON.parse(J(timed.doc)); endDoc.song.times = TIMES.map((t, k) => k >= 13 ? 75 : t);
    run(`CLASS_ACTIVITIES.push(quickSongExpand('sb-quickend001', ${J(endDoc)}).activity)`);
    W.doc.body.innerHTML = run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === 'sb-quickend001'))`);
    const R = W.doc.querySelector('.qs[data-id="sb-quickend001"]');
    el('__c', R.querySelector('.qs-seek[data-i="14"]')); run('qsChordTap(null, __c)');
    const a = AUD[AUD.length - 1], at0 = a.currentTime;
    await adv(40);
    const now = W.doc.querySelector('.qs-now');
    ok(playing(a) && at0 > 74 && at0 < 75 && now && now.getAttribute('data-i') === '14', `review R1-2: stopped, a tap on a chord timed at the recording's end (75 s) plays from ${at0.toFixed(2)} s with that chord marked, never from 0:00`);
    run('qsStop()');
    run(`CLASS_ACTIVITIES.splice(CLASS_ACTIVITIES.findIndex(a => a.id === 'sb-quickend001'), 1)`);
  }
  /* R1-3: the doc changes in a sync while the song is open */
  {
    const swap = () => run(`(() => { const i = CLASS_ACTIVITIES.findIndex(a => a.id === ${J(timed.id)}); window.__was = CLASS_ACTIVITIES[i];
      const d = JSON.parse(${J(J(timed.doc))}); d.song.text = 'G C\\nnew words'; d.song.times = [1, 2]; CLASS_ACTIVITIES[i] = quickSongExpand(${J(timed.id)}, d).activity; })()`);
    const back = () => run(`CLASS_ACTIVITIES[CLASS_ACTIVITIES.findIndex(a => a.id === ${J(timed.id)})] = __was`);
    let [R] = draw(timed);
    swap();
    el('__c', R.querySelector('.qs-seek[data-i="12"]'));
    const n = AUD.length; let threw = '';
    try { run('qsChordTap(null, __c)'); } catch (e) { threw = e.message; }
    let V = W.doc.querySelector(`.qs[data-id="${timed.id}"]`);
    ok(!threw && AUD.length === n && st() === null && V && V !== R && V.querySelectorAll('.qs-seek').length === 2 && V.textContent.includes('new words'),
      `review R1-3: stopped, the doc changed in a sync: a tap on the old sheet's chord 13 plays nothing and draws the view again from the new doc (${V ? V.querySelectorAll('.qs-seek').length : 0} chords)${threw ? '; THREW ' + threw : ''}`);
    back();
    [R] = draw(timed);
    el('__b', R.querySelector('.qs-play')); run('qsToggle(__b)'); const a = AUD[AUD.length - 1];
    await adv(2600);
    swap();
    const marks = [];
    for (let k = 0; k < 8; k++) { await adv(160); const m = W.doc.querySelector('.qs-now'); if (m && m.closest('.qs') === R) marks.push(m.getAttribute('data-i')); }
    V = W.doc.querySelector(`.qs[data-id="${timed.id}"]`);
    ok(!playing(a) && st() === null && V !== R && !R.isConnected && V.querySelectorAll('.qs-seek').length === 2 && V.querySelectorAll('.qs-now').length === 0,
      `review R1-3: playing, the doc changed in a sync: within 30 frames the song stops and the view is drawn again from the new doc (2 chords, nothing marked); until then the old sheet keeps the old times (marks ${marks.join(',') || 'none'})`);
    back();
  }
  /* R1-6: Play stops every other sound (stopAllDemoAudio, not only another quick song) */
  {
    run('var metroRunning = true; window.__metroStops = 0; var stopMetro = function(){ metroRunning = false; __metroStops++; };');
    const [R] = draw(rec);
    el('__b', R.querySelector('.qs-play')); run('qsToggle(__b)');
    ok(run('metroRunning') === false && run('__metroStops') === 1 && playing(AUD[AUD.length - 1]), 'review R1-6: Play on a quick song stops the metronome first (stopAllDemoAudio)');
    run('qsStop(); metroRunning = false;');
  }
  /* R1-6: the follow's own scroll is not a hand scroll (selfUntil) */
  {
    const scrolls = [];
    W.doc.documentElement.scrollBy = o => { scrolls.push(o); clock.setTimeout(() => (W.listeners.scroll || []).slice().forEach(f => f({ type: 'scroll' })), 300); };
    const [R] = draw(timed);
    el('__c', R.querySelector('.qs-seek[data-i="0"]')); run('qsChordTap(null, __c)');
    let user = 0;
    for (let k = 0; k < 4; k++) { await adv(4000); user = Math.max(user, run('qsState ? qsState.userAt : 0')); }
    ok(scrolls.length >= 3 && user === 0, `review R1-6: the sheet's own follow scrolls (${scrolls.length}, each firing scroll events 300 ms later) never count as a hand scroll (userAt ${user})`);
    run('qsStop()');
    W.doc.documentElement.scrollBy = () => {};
  }
  /* R1-6: the seek clamp */
  {
    const [R] = draw(rec);
    R.dataset.at = '3';
    el('__bk', R.querySelector('.qs-back')); run('qsBack(__bk)');
    const low = R.dataset.at;
    el('__R', R); run('qsSeekTo(__R, 999)');
    ok(low === '0' && R.dataset.at === String(rec.doc.audio.durationSec), `review R1-6: a seek is held inside the song: Back 10 s from 3 s goes to ${low}, a seek to 999 s to ${R.dataset.at} (its length ${rec.doc.audio.durationSec})`);
  }
  /* R1-6: busyReason (app/start.js), cut out and run on this page: a quick song playing holds the update reload */
  {
    const start = files.find(([f]) => f === 'app/start.js')[1], head = 'const busyReason = () => ';
    const i = start.indexOf(head);
    let j = i < 0 ? -1 : start.indexOf('{', i + head.length), depth = 0;
    for (; j >= 0 && j < start.length; j++) { if (start[j] === '{') depth++; else if (start[j] === '}') { depth--; if (!depth) break; } }
    run(`var __busy = ${i >= 0 ? '(() => { const anyValue = (obj, fn) => Object.keys(obj || {}).some(k => obj[k] && fn(obj[k])); return () => ' + start.slice(i + head.length, j + 1) + '; })()' : '() => "not found"'};`);
    const B = () => { try { return run('__busy()'); } catch (e) { return 'threw: ' + e.message; } };
    const [R] = draw(rec);
    const idle = B();
    el('__b', R.querySelector('.qs-play')); run('qsToggle(__b)');
    const busy = B();
    run('qsStop()');
    const after = B();
    ok(i >= 0 && idle !== 'playing' && !/threw/.test(String(idle)) && busy === 'playing' && after === idle, `review R1-6: app/start.js busyReason, run here: idle ${J(idle)}, a quick song playing ${J(busy)}, stopped ${J(after)}`);
  }
  /* R1-6: sign-out (app/start.js's real auth callback, signed-out branch) stops a playing quick song at once */
  {
    const withAuth = files.map(([f, s]) => [f, f === 'app/start.js' ? 'auth = { onAuthStateChanged(f){ window.__authCb = f; } };\n' + s : s]);
    const S = await pageWith(withAuth, [...GOOD, ...ALLQ]);
    virtualize(S);
    for (const idv of ['auth-wall', 'app', 'teacher-app', 'teacher-denied', 'fab-group', 'search-btn', 'user-area']) { const d = S.doc.createElement('div'); d.id = idv; S.doc.body.appendChild(d); }
    const host = S.doc.createElement('div'); S.doc.body.appendChild(host);
    host.innerHTML = S.p.run(`caActivityCardHtml(CLASS_ACTIVITIES.find(a => a.id === ${J(rec.id)}))`);
    S.p.ctx.__b = host.querySelector('.qs-play'); S.p.run('qsToggle(__b)');
    const a = S.audios[S.audios.length - 1], was = playing(a);
    let threw = '';
    try { S.p.run('currentUser = null'); await S.p.run('__authCb(null)'); } catch (e) { threw = e.message; }
    ok(was && !threw && !playing(a) && S.p.run('qsState') === null && !S.p.run(`CLASS_ACTIVITIES.some(a => a.view === 'quick')`), `review R1-6: sign-out (the real auth callback) stops a playing quick song at once, not at its frame's backstop${threw ? '; THREW ' + threw : ''}`);
  }
}
/* The page's clock, document and <audio> made virtual (after the merge, which ran on Node's own timers). */
function virtualize(pg){
  const ctx = pg.p.ctx, clock = new VClock(), doc = new MDocument(), audios = [], listeners = {};
  doc.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
  doc.removeEventListener = (t, f) => { const l = listeners[t] || []; const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); };
  ctx.document = doc;
  ctx.setTimeout = (f, ms, ...a) => clock.setTimeout(f, ms, ...a); ctx.clearTimeout = id => clock.clearTimeout(id);
  ctx.requestAnimationFrame = f => clock.setTimeout(() => f(clock.now), 40); ctx.cancelAnimationFrame = id => clock.clearTimeout(id);
  ctx.performance = { now: () => clock.now }; ctx.Date = vDateOf(clock);
  ctx.Audio = class {
    constructor(){ this.src = ''; this._t = 0; this._t0 = 0; this._w0 = 0; this._r = 1; this.paused = true; this.readyState = 4; this.L = {}; audios.push(this); }
    get currentTime(){ return this.paused ? this._t : this._t0 + (clock.now - this._w0) / 1000 * this._r; }
    get playbackRate(){ return this._r; }
    set playbackRate(v){ const c = this.currentTime; this._r = v; this._t = c; this._t0 = c; this._w0 = clock.now; }   // a new speed goes on from where the song is
    set currentTime(v){ this._t = v; this._t0 = v; this._w0 = clock.now; }
    play(){ if (this.paused) { this._t0 = this._t; this._w0 = clock.now; this.paused = false; } return Promise.resolve(); }
    pause(){ if (!this.paused) { this._t = this.currentTime; this.paused = true; } }
    addEventListener(t, f){ (this.L[t] = this.L[t] || []).push(f); } removeEventListener(){} load(){}
    removeAttribute(n){ if (n === 'src') this.src = ''; }
    fire(t){ (this.L[t] || []).slice().forEach(f => f({ type: t })); }
  };
  /* the recordings are on the page already (sfUrls: a signed-in student's loaded copies) */
  pg.p.run(`CLASS_ACTIVITIES.filter(a => a.view === 'quick' && a.quick.audio).forEach(a => { const id = a.quick.audio.slice(8); sfUrls.set(id, 'blob:sim-' + id); })`);
  Object.assign(pg, { clock, doc, audios, listeners });
}

/* ── the console ── */
async function consoleCases(files, ok, GOOD, ALLQ){
  const tfiles = siteParts('teacher.js', ROOT).map(f => [f, readFileSync(join(ROOT, f), 'utf8')]);
  const C = await pageWith(files.concat(tfiles), [...GOOD, ...ALLQ], { search: '?teacher' });
  const run = C.p.run, ctx = C.p.ctx;
  const [noRec, rec, timed] = ALLQ, esc = ALLQ[4];
  const doc = new MDocument(); ctx.document = doc;
  doc.body.innerHTML = '<div id="t-grid-container"></div>';
  ok(ALLQ.every(q => run(`teacherActivityKindLabel(CLASS_ACTIVITIES.find(a => a.id === ${J(q.id)}))`) === 'Chord sheet (chords and lyrics)'), 'console: the activity list calls each a "Chord sheet (chords and lyrics)"');
  {
    let err = '';
    try { run(`teacherView = 'songs'; activityDetailFrom = 'songs'; renderTeacherActivityDetail(${J(timed.id)})`); } catch (e) { err = e.message; }
    const box = doc.getElementById('t-grid-container');
    ok(!err && box.querySelector('.qs[data-id="' + timed.id + '"]') && box.querySelectorAll('.qs-seek').length === TOKENS.length && box.textContent.includes('Chord sheet: students see this sheet and play the recording beside it') && !box.querySelector('.ca-steps'),
      `console: the activity's preview is the student's view (the sheet, the bar, ${box.querySelectorAll('.qs-seek').length} chord taps)${err ? ': THREW ' + err : ''}`);
  }
  {
    run(`loadTeacherClassConfig = async () => ({}); teacherClassConfigReadOk = true; teacherPaintSideTree = () => {}; allStudentsRaw = []; teacherView = 'songs';`);
    let err = '';
    try { run('renderTeacherSongs()'); await settle(); } catch (e) { err = e.message; }
    const html = doc.getElementById('t-grid-container').innerHTML;
    const tags = (html.match(/>Chord sheet<\/span>/g) || []).length;
    ok(!err && tags === ALLQ.length && (html.match(/>Practice card<\/span>/g) || []).length === GOOD.length, `console: the Songs view tags ${tags} quick songs "Chord sheet" and ${GOOD.length} built songs "Practice card"${err ? ': THREW ' + err : ''}`);
  }
  /* the Song builder and Built songs, on the store as read */
  const pub = q => ({ title: q.doc.title, artist: q.doc.artist, ver: 1, audioId: q.doc.audio.id, doc: q.doc, at: 0 });
  ctx.__pub = new Map([...GOOD, ...ALLQ].map(q => [q.id, pub(q)]));
  run('sbPublished = __pub; sbDrafts = new Map(); teacherBsSongs = new Map([...__pub].map(([id, p]) => [id, { doc: p.doc, ver: 1 }]));');
  {
    const list = run('sbListHtml()');
    const rowOf = q => { const i = list.indexOf(run(`escHtml(${J(q.doc.title)})`)); return i < 0 ? '' : list.slice(Math.max(0, list.lastIndexOf('<', list.lastIndexOf('data-sb-', i)) - 400), i + 600); };
    ok(ALLQ.every(q => /ta-tag-off">Chord sheet</.test(rowOf(q))) && (list.match(/ta-tag-off">Chord sheet</g) || []).length === ALLQ.length && (list.match(/ta-tag-off">Imported</g) || []).length === GOOD.length,
      `console: the Song builder's list tags the quick songs "Chord sheet" (${(list.match(/ta-tag-off">Chord sheet</g) || []).length}), the imported ones "Imported"`);
    const verd = ALLQ.map(q => run(`sbPubVerdict(${J(q.id)}, sbPublished.get(${J(q.id)}))`)), tv = ALLQ.map(q => run(`teacherBsVerdict(${J(q.id)}, teacherBsSongs.get(${J(q.id)}))`));
    ok(verd.every(v => v.ok) && tv.every(v => v.ok), `console: every quick song passes today's checks in the Song builder and in Built songs (three share the no-recording mark, never a clash): ${verd.filter(v => v.ok).length} + ${tv.filter(v => v.ok).length} of ${ALLQ.length * 2}`);
    ok(run(`teacherBsAudioOwner('no-recording')`) === null && run(`teacherBsAudioOwner(${J(rec.doc.audio.id)}).title`) === rec.doc.title, 'console: Song files: the no-recording mark is no file of any song; a quick recording is its song\'s');
    const row = run(`teacherBsRowHtml(${J(noRec.id)})`);
    ok(/<span title="A chord sheet with no recording">—<\/span>/.test(row) && /✓ passes today/.test(row), 'console: Built songs: a quick song with no recording has no length, and passes');
  }
  {
    const pages = ALLQ.map(q => { run(`sbSel = ${J(q.id)}; sbEditing.clear()`); return run('sbDetailHtml()'); });
    /* Stage 2: the quick song's own page (teacher-quicksong.js), never the builder's song page or its steps. */
    ok(pages.every(h => /data-tqs\b/.test(h) && /data-sb-act="tqs-delete"/.test(h) && /data-tqs-hidehint/.test(h) && !/data-sb-act="(edit|unpublish|tqs-unpublish|export|delete-song)"/.test(h) && !/sb-steps|data-sb-step/.test(h) && /New song · Published as a chord sheet/.test(h)) && pages[4].includes(run(`escHtml(${J(esc.doc.title)})`)) && !pages[4].includes('<b>Bold'),
      'console: a quick song opens on its own page in the Song builder (teacher-quicksong.js): Delete… of its own and the line naming Hidden in the Songs view, no Unpublish (review 2, R2-11), Edit, Export, steps or builder Delete, its title as text');
    run(`sbSel = ${J(noRec.id)}; sbNote = ''; teacherSbPaint = () => {};`);
    let errs = [];
    for (const call of [`sbEnsureDraft(${J(noRec.id)})`, 'sbUnpublish()', `sbExport('pub')`]) { try { const r = await run(call); if (r) errs.push(call + ' returned a draft'); } catch (e) { errs.push(call + ': ' + e.message); } }
    ok(!errs.length && C.shared.fs.st.writes === 0 && /chord sheet made on the New song page/.test(run('sbNote')), `console: Edit, Unpublish and Export on a quick song do nothing and say why (${J(run('sbNote')).slice(0, 70)})${errs.length ? '; ' + errs.join('; ') : ''}`);
    let threw = '';
    try { run(`sbDraftFromDoc(${J(noRec.id)}, sbPublished.get(${J(noRec.id)}))`); } catch (e) { threw = e.message; }
    ok(/no Song builder draft/.test(threw), 'console: no draft is ever made from a quick song (sbDraftFromDoc refuses)');
  }
  {
    /* Delete: no file for the no-recording mark; a quick recording is deleted with its song */
    ctx.__deleted = [];
    run(`db = __fdb; sbDeleteAudio = async (id) => { __deleted.push(id); }; sbStopSounds = () => {}; builtSongsSync = () => Promise.resolve();`);
    for (const q of [noRec, rec]) { ctx.prompt = () => q.doc.title; run(`sbSel = ${J(q.id)}; sbBusy = ''`); await run('sbDeleteSong()'); await settle(); }
    ok(J(ctx.__deleted) === J([rec.doc.audio.id]), `console: Delete on a quick song deletes no file for the no-recording mark, and a recording's own file (${J(ctx.__deleted)})`);
  }
  {
    run(`window.__refused = ''; teacherBsRefuse = m => { window.__refused = m; }; teacherBsBusy = ''; teacherBsDenied = false;`);
    const text = J(Object.assign({ id: 'sb-quickimport1' }, rec.doc));
    ctx.__file = { size: text.length, text: async () => text };
    const w0 = C.shared.fs.st.writes;
    await run('teacherBsImport(__file, null, null)'); await settle();
    ok(/^this is a chord sheet/.test(run('__refused')) && C.shared.fs.st.writes === w0, `console: Built songs' Import refuses a quick song file and writes nothing (${J(run('__refused')).slice(0, 60)})`);
  }
}

async function main(){
  let watchdog = null;
  const arm = () => { clearTimeout(watchdog); watchdog = setTimeout(() => { console.log('quick-songs-sim: ✗ HUNG (5 minutes in one run of the cases)'); process.exit(3); }, 300000); watchdog.unref(); };
  arm();
  const files = siteFiles(ROOT);
  let res;
  try { res = await runCases(files); }
  catch (e) { console.log('quick-songs-sim: the code would not run: ' + (e && e.stack || e)); return 1; }
  for (const l of res.lines) console.log(l);
  console.log(`quick-songs-sim: ${res.cases} cases, ${res.fails} failed`);
  let bad = res.fails ? 1 : 0;
  if (OLD_REF) {
    const O = oldFiles(files);
    const diff = [];
    for (const [f, s] of O.files) { let was = null; try { was = execFileSync('git', ['show', `${OLD_REF}:${f}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) {} if (was !== s) diff.push(f); }
    let listOld = '';
    try { listOld = execFileSync('git', ['show', `${OLD_REF}:index.html`], { cwd: ROOT, encoding: 'utf8' }); } catch (e) {}
    const noPart = !/app\/quicksongs\.js/.test(listOld);
    console.log(`${!diff.length && noPart ? '✓' : '✗'} --old ${OLD_REF}: the page before quick songs is ${O.files.length - diff.length} of ${O.files.length} site files byte for byte as at ${OLD_REF}${noPart ? ', which loads no app/quicksongs.js' : ', ✗ which loads app/quicksongs.js'}${diff.length ? '; differ: ' + diff.join(', ') : ''}`);
    if (diff.length || !noPart) bad = 1;
  }
  if (BREAKS) {
    const MUT = [
      ['app/builtsongs.js', 'the quick doc not handed to quickSongCheck', "if(bsIsObj(doc) && bsIsObj(doc.song) && doc.song.kind === 'sheet') return typeof quickSongCheck", "if(false) return typeof quickSongCheck"],
      ['app/builtsongs.js', 'the no-recording mark allowed on a played song', "    else if(a.id === 'no-recording') no(", "    else if(false) no("],
      ['app/builtsongs.js', 'the no-recording mark handed to the song-file loader', "const files = why.length || noRec ? [] :", "const files = why.length ? [] :"],
      ['app/builtsongs.js', 'a quick song given an empty track', "kept.forEach(k => { if(k.ex.track) SNIPPET_TRACKS[k.id] = k.ex.track; });", "kept.forEach(k => { SNIPPET_TRACKS[k.id] = k.ex.track; });"],
      ['app/quicksongs.js', 'the control characters not refused', "  const bad = QS_CTRL_RE.exec(s.text);", "  const bad = null;"],
      ['app/quicksongs.js', 'the line separators let through', "\\u2028\\u2029", ""],
      ['app/quicksongs.js', 'times with no recording allowed', "    if(!rec) no('song.times is only for a song with a recording');", "    if(false) no('song.times is only for a song with a recording');"],
      ['app/quicksongs.js', 'times going back allowed', "if(i && tm[i] < tm[i - 1])", "if(false)"],
      ['app/quicksongs.js', 'the no-recording mark read loosely', "Object.keys(a).length === 5 && ", ""],
      ['app/quicksongs.js', 'the spaces of a chord line dropped', "/^\\s+$/.test(p) ? escHtml(p) :", "/^\\s+$/.test(p) ? '' :"],
      ['app/quicksongs.js', 'a words line not escaped', "return `<div class=\"qs-line qs-${l.kind}\">${escHtml(l.s)}</div>`;", "return `<div class=\"qs-line qs-${l.kind}\">${l.s}</div>`;"],
      ['app/quicksongs.js', 'a chord name with no diagram given the pop-up', "const diag = qsHasDiagram(name);", "const diag = true;"],
      ['app/quicksongs.js', 'opens on Slowest', "const QS_START_RATE = 1;", "const QS_START_RATE = 0.65;"],
      ['app/quicksongs.js', 'the pitch not held', "slowestApplyRate(audio, qsRate(root));", "audio.playbackRate = qsRate(root);"],
      ['app/quicksongs.js', 'plays into a live mic', "if(!root || window.coachMicLive) return;", "if(!root) return;"],
      ['app/quicksongs.js', 'no stop of the other sounds first', "  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();", ""],
      ['app/quicksongs.js', 'a stop does not cancel a wait', "  songFileCancelWait();                // a quick song", "  ;                // a quick song"],
      ['app/quicksongs.js', 'the place not kept on Pause', "root.dataset.at = String(Math.round(at * 100) / 100);", "root.dataset.at = '0';"],
      ['app/quicksongs.js', 'the lead not applied to the mark', "const heard = ct + ((typeof pcLead === 'function' ? pcLead() : 0) - snipLatency()) * qsRate(st.root);", "const heard = ct;"],
      ['app/quicksongs.js', 'no backstop for a view taken out', "if(!st.root.isConnected || ", "if("],
      ['app/quicksongs.js', 'no backstop for a song gone from the list', " || (++st.n % 30 === 0 && !qsActivityById(st.id))", " || (++st.n % 30 === 0 && false)"],
      ['app/quicksongs.js', 'the follow listeners left behind', "  if(st.off) st.off();\n", "\n"],
      ['app/quicksongs.js', 'the hand scroll not holding the follow', "if(Date.now() - st.userAt < QS_HAND_MS) return;", ""],
      ['app/quicksongs.js', 'the slider moved under the hand', "if(pos && !pos.dataset.drag){", "if(pos){"],
      ['app/quicksongs.js', 'Back 10 s goes forward', "qsSeekTo(root, now - QS_BACK_SEC);", "qsSeekTo(root, now + QS_BACK_SEC);"],
      ['app/quicksongs.js', 'a chord tap not marked at once', "floor: typeof mark === 'number' ? mark : -1,", "floor: -1,"],
      ['app/quicksongs.js', 'Pause while loading starts it later', "if(songFileWaitingFor(root)){ songFileCancelWait(); return; }", ""],
      ['app/quicksongs.js', 'a private file played without loading', "  if(songFileNeedsLoad(q.audio)){", "  if(false){"],
      ['app/quicksongs.js', 'the end keeps the place', "at = st.ended ? 0 : (st.audio.currentTime || 0);", "at = st.audio.currentTime || 0;"],
      ['app/audio-ui.js', 'stopCardAudio leaves a quick song playing', "  if(typeof qsStop === 'function') qsStop();     // …and a quick song's", "  ;     // …and a quick song's"],
      ['app/activities-2.js', 'a closing card leaves its quick song playing', "  if(typeof qsStopIn === 'function') qsStopIn(card);", ""],
      ['app/activities-list.js', 'the hidden tab leaves a student\'s quick song playing', "if(typeof qsStop === 'function' && !(IS_TEACHER_MODE && qsState)) qsStop();", ""],
      ['app/activities-list.js', 'the hidden tab stops the console\'s quick song', "if(typeof qsStop === 'function' && !(IS_TEACHER_MODE && qsState)) qsStop();", "if(typeof qsStop === 'function') qsStop();"],
      ['app/activities.js', 'a quick song drawn as a step list', "  if(a.view === 'quick') return `<div class=\"ca-card-body\">", "  if(false) return `<div class=\"ca-card-body\">"],
      ['app/explore.js', 'a quick song beside a built song shown as chord practice', "x.a.card || x.a.view === 'quick' ? (x.part || title)", "x.a.card ? (x.part || title)"],
      ['app/explore.js', 'no chords column for a quick song', "if(a && a.view === 'quick' && a.quick) return qsChordNames", "if(false) return qsChordNames"],
    ];
    let caught = 0;
    for (const [file, name, from, to] of MUT) {
      const i = files.findIndex(([f]) => f === file);
      const n = i < 0 ? 0 : files[i][1].split(from).length - 1;
      if (n !== 1) { console.log(`  ✗ break "${name}": its text is in ${file} ${n} times (must be once)`); continue; }
      const copy = files.map(([f, s], j) => [f, j === i ? s.replace(from, () => to) : s]);
      let r;
      arm();
      try { r = await runCases(copy, files); } catch (e) { r = { fails: 1 }; }
      if (r.fails > 0) { caught++; console.log(`  ✓ break caught: ${name} (${r.fails} red)`); }
      else console.log(`  ✗ break NOT caught: ${name}`);
    }
    console.log(`${caught === MUT.length ? '✓' : '✗'} ${caught} of ${MUT.length} breaks caught`);
    if (caught !== MUT.length) bad = 1;
  }
  return bad;
}
process.exit(await main());
