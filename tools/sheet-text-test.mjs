#!/usr/bin/env node
/* sheet-text-test.mjs — TEXT SHEETS (app/sheet-text.js, 2026-12-07): a lyric sheet the teacher typed in the console,
   made into a pdf in memory and read by the card's own reader. RUN in Node (under a few seconds): the whole app
   (tools/sim-app-page.mjs) and the vendored pdf.js. checks.mjs 1fw runs it and pins the case count.

     node tools/sheet-text-test.mjs            the cases
     node tools/sheet-text-test.mjs --breaks   also broken copies of app/sheet-text.js, each must turn a case red

   The cases:
     ids       sheetEditId: a sheet in sheets/ is its name, a private sheet 'p-' + its id; anything else none;
               sheets/p-x.pdf is 'p--x', never private:x's 'p-x'
     lines     sheetTextLines: a title, a header, a chord line, words, a gap; tabs and CRLF; a BOM, zero-width marks,
               Word's line break, U+2028 and Unicode spaces (sheetTextClean)
     pdf       the bytes are ASCII; every object and the xref sit at the offsets the xref and startxref name
     read      pcSheetRead (the card's reader, one column) on the pdf: the chord names, in order, are the text's
               chord lines' words (teacherSheetTextToks' rule, written out here); [Header] and "(Repeat to end)" come
               back as the loose read's marks; Windows-1252 letters (’ “ ” – é ñ) come back as typed; an unbalanced ( and a \ survive
     columns   a chord over a word: its x is the word's letter column (Courier)
     pages     a long sheet makes pages; a chord line is never the last line of a page when words follow it
     wide      a line too wide for the page makes the type smaller, never wraps it; one too wide at 6 pt widens the
               page, and every chord on it is read back
     model     pcSheetModel with an edit draws the edit (its key is the edit's); with none, the pdf; sheetEditGet reads
               sheetEdits/<id> only when signed in
     cap       sheetEditOf refuses an empty text, a text over SHEET_EDIT_MAX and a non-string
     seed      (2026-12-13) the console's teacherSheetSeed (teacher-sheets.js, the editor's starting text) on a made-up
               two-page sheet titled "Hello": a page 2 that starts "Hello, it's me", "Hello, hello" or "Hello (hello)"
               keeps that line; a page 2 that starts with the bare title drops it (a running head); House of the Rising Sun's running head
               ("<title> · Traditional") is dropped. `--sheets FILE` runs a changed copy of teacher-sheets.js. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { appPage } from './sim-app-page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(ROOT, 'app/sheet-text.js'), 'utf8');
const sheetsArg = process.argv.indexOf('--sheets');
const TS_SRC = readFileSync(sheetsArg > 0 ? process.argv[sheetsArg + 1] : join(ROOT, 'teacher-sheets.js'), 'utf8');
const J = JSON.stringify;
const require = createRequire(import.meta.url);
const lib = require(join(ROOT, 'vendor/pdfjs/pdf.min.js'));
lib.GlobalWorkerOptions.workerSrc = join(ROOT, 'vendor/pdfjs/pdf.worker.min.js');

function makePage(src){
  const page = appPage(ROOT, { without: ['app/sheet-text.js'] });
  page.ctx.__made = {};   // made-up pdfs by name (the seed cases)
  page.ctx.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: s0 => { const s = (s0 && typeof s0 === 'object' && typeof s0.url === 'string') ? s0.url : s0; return lib.getDocument(typeof s === 'string' ? { data: page.ctx.__made[s] || new Uint8Array(readFileSync(join(ROOT, s))), isEvalSupported: false, verbosity: 0 } : Object.assign({ isEvalSupported: false, verbosity: 0 }, s)); } };
  page.ctx.loadScriptOnce = () => Promise.resolve();
  page.run(src);   // the real app/sheet-text.js, or a broken copy, in its place in the page
  page.run(TS_SRC);   // the console's teacher-sheets.js, for teacherSheetSeed (the seed cases)
  return page;
}

const TEXT = [
  '# Test Song Title',
  'Test Band',
  '',
  '[Intro]',
  'G   Em  C   D',
  '',
  '[Verse 1]',
  '     G              Em',
  'Test words go here and there',
  '      C             D7',
  'Don’t say “café” – niño :) (yes \\ no',
  '',
  '[Outro]',
  'Am  D/F#',
  '(Repeat to end)',
].join('\n');

async function suite(page, quiet){
  let pass = 0, fail = 0; const red = [];
  const t = (name, c, info) => { if (c) pass++; else { fail++; red.push(name); } if (!quiet) console.log((c ? '  ✓ ' : '  ✗ ') + name + (info ? ' — ' + info : '')); };
  const run = e => page.run(e);
  page.ctx.__text = TEXT;
  // ids
  const ids = run(`[sheetEditId('sheets/the-cure.pdf'), sheetEditId('private:ben-e-king-stand-by-me-lyrics-sheet'), sheetEditId('sheets/The-Cure.pdf'), sheetEditId('https://x.test/a.pdf'), sheetEditId('sheets/../x.pdf'), sheetEditId('sheets/a/b.pdf'), sheetEditId('private:' + 'a'.repeat(80)), sheetEditId(null), sheetEditId('sheets/p-x.pdf'), sheetEditId('private:x'), sheetEditId('private:-x')]`);
  t('ids: sheets/the-cure.pdf → the-cure, a private sheet → p-<id>, sheets/p-x.pdf → p--x (not private:x\'s), anything else none', J(ids) === J(['the-cure', 'p-ben-e-king-stand-by-me-lyrics-sheet', null, null, null, null, null, null, 'p--x', 'p-x', null]), J(ids));
  // lines
  const kinds = run(`sheetTextLines(__text).map(l => l.kind).join(' ')`);
  t('lines: title, words, gap, head, chords, gap, head, chords, words, chords, words, gap, head, chords, words', kinds === 'title words gap head chords gap head chords words chords words gap head chords words', kinds);
  const crlf = run(`sheetTextLines('G\\tC\\r\\nla\\rla').map(l => l.kind + ':' + l.s).join('|')`);
  t('lines: a tab is spaces, CRLF and CR end lines', crlf === 'chords:G    C|words:la|words:la', crlf);
  const uni = run(`(() => { const L = sheetTextLines('\\ufeff# T\\n\\u200bG   Em\\u2028When the\\u00a0night\\u000bG\\u1680C'); const P = sheetTextLayout('\\u200bG   Em\\nla')[0]; return { k: L.map(l => l.kind + ':' + l.s).join('|'), x: P[0].x }; })()`);
  t('lines: a BOM and zero-width marks are dropped, Word\'s and Unicode line breaks end lines, Unicode spaces are spaces', uni.k === 'title:T|chords:G   Em|words:When the night|chords:G C' && uni.x === 48, J(uni));
  // pdf
  const pdf = run(`(() => { const b = sheetTextPdf(__text); let s = ''; for (const x of b) s += String.fromCharCode(x); return s; })()`);
  const ascii = [...pdf].every(c => c.charCodeAt(0) < 128);
  const sx = Number((/startxref\n(\d+)\n%%EOF\n$/.exec(pdf) || [])[1]);
  const offs = [...(pdf.slice(sx).match(/^\d{10} 00000 n $/gm) || [])].map(l => Number(l.slice(0, 10)));
  const offsOk = offs.length > 4 && offs.every((o, i) => pdf.startsWith(`${i + 1} 0 obj\n`, o));
  t('pdf: ASCII only; startxref names the xref; every object sits at its xref offset', ascii && pdf.startsWith('xref\n', sx) && offsOk, `${offs.length} objects`);
  const lens = [...pdf.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)];
  t('pdf: every stream is the length it says', lens.length > 0 && lens.every(m => Number(m[1]) === m[2].length), `${lens.length} streams`);
  // read
  const r = await run(`(async () => {
    const m = await pcSheetRead(async () => ({ data: sheetTextPdf(__text) }), true);
    const want = []; sheetTextLines(__text).forEach((l, i) => { if (l.kind === 'chords') l.s.trim().split(/\\s+/).forEach(n => want.push(n)); });
    const words = []; for (const P of m.pages){ const tc = await P.page.getTextContent(); tc.items.forEach(it => words.push(it.str)); }
    return { names: m.toks.map(x => x.name).join(' '), want: want.join(' '), lines: m.toks.map(x => x.line).join(','), marks: m.marks.map(x => x.kind + '@' + x.at).join(' '), words: words.join('|') };
  })()`);
  t('read: the chord names, in order, are the text\'s chord lines\' words', r.names === r.want && r.names === 'G Em C D G Em C D7 Am D/F#', r.names);
  t('read: one line per chord line (0,0,0,0,1,1,2,2,3,3)', r.lines === '0,0,0,0,1,1,2,2,3,3', r.lines);
  t('read: [Header] and (Repeat to end) are the loose read\'s marks', r.marks === 'head@0 head@4 head@8 repeat@10', r.marks);
  t('read: Windows-1252 letters and ( ) \\ come back as typed', r.words.replace(/\|/g, '').indexOf('Don’t say “café” – niño :) (yes \\ no') >= 0, J(r.words.split('|').filter(w => /Don|niño/.test(w))));
  t('read: the title is drawn without its "# "', r.words.indexOf('Test Song Title') >= 0 && r.words.indexOf('# Test') < 0);
  // columns
  const col = run(`(() => { const p = sheetTextLayout('    Em\\nTest words here')[0]; return { cx: p[0].x, wx: p[1].x, size: p[0].size, font: p[0].font, wfont: p[1].font }; })()`);
  t('columns: a chord 4 letters in sits 4 Courier letters right of its words', Math.abs(col.cx - (col.wx + 4 * 0.6 * col.size)) < 1e-6 && col.font === 'F2' && col.wfont === 'F1', J(col));
  // pages
  const pg = run(`(() => { const lines = []; for (let i = 0; i < 60; i++){ lines.push('[Verse ' + i + ']', 'G       C', 'words for line ' + i, ''); } const L = sheetTextLayout(lines.join('\\n')); return { n: L.length, lastChords: L.slice(0, -1).filter(p => /^G\\s+C$/.test(p[p.length - 1].s)).length, lastHead: L.slice(0, -1).filter(p => /^\\[Verse/.test(p[p.length - 1].s)).length, inside: L.every(p => p.every(r => r.y >= 40 && r.y <= 792)) }; })()`);
  t('pages: 60 verses make pages; no page ends on a chord line or a header with words under it; every line on its page', pg.n >= 3 && pg.lastChords === 0 && pg.lastHead === 0 && pg.inside, J(pg));
  // wide
  const wide = run(`(() => { const L = sheetTextLayout('x'.repeat(130) + '\\nG'); const r = L[0][0]; return { size: r.size, right: r.x + r.s.length * 0.6 * r.size, lines: L[0].length, w: L.w }; })()`);
  t('wide: a 130-letter line makes the type smaller and fits the page, not wrapped', wide.size < 10.5 && wide.size >= 6 && wide.right <= 612 - 48 + 1e-6 && wide.lines === 2 && wide.w === 612, J(wide));
  /* Dec 7 review item 9: a 180-letter chord line at 6 pt ran past the letter page, and pdf.js read no chord out there. */
  const far = await run(`(async () => { const t = ['# T', '[Verse]', 'G' + ' '.repeat(178) + 'C', 'la '.repeat(60), 'D   Em'].join('\\n'); const L = sheetTextLayout(t); const m = await pcSheetRead(async () => ({ data: sheetTextPdf(t) }), true); const r = L[0][2]; return { names: m.toks.map(x => x.name).join(' '), size: r.size, w: L.w, right: r.x + r.s.length * 0.6 * r.size }; })()`);
  t('wide: a 180-letter chord line widens the page at 6 pt and every chord on it is read', far.names === 'G C D Em' && far.size === 6 && far.right <= far.w - 48 + 1e-6, J(far));
  // model
  const mo = await run(`(async () => {
    const real = sheetEditGet;
    try {
      sheetEditGet = async u => u === 'sheets/the-cure.pdf' ? { text: __text, hash: sheetTextHash(__text) } : null;
      const m = await pcSheetModel('sheets/the-cure.pdf', 1);
      const key = Object.keys(pcSheetModels).find(k => k.indexOf('sheets/the-cure.pdf#edit:') === 0);
      sheetEditGet = async () => null;
      const m2 = await pcSheetModel('sheets/the-cure.pdf', 1);
      return { edit: m.toks.map(x => x.name).join(' '), key: !!key, pdf: m2.toks.length };
    } finally { sheetEditGet = real; }
  })()`);
  t('model: with an edit the card reads the edit (its own key); with none, the pdf', mo.key && mo.edit === 'G Em C D G Em C D7 Am D/F#' && mo.pdf > 20, J(mo));
  const who = await run(`(async () => {
    const W = typeof window !== 'undefined' ? window : globalThis, was = W.SONG_FILE_HOST;
    const db = { collection: c => ({ doc: id => ({ get: async () => ({ exists: c === 'sheetEdits' && id === 'the-cure', data: () => ({ v: 1, text: __text }) }) }) }) };
    try {
      W.SONG_FILE_HOST = { user: () => null, db: async () => db };
      sheetEditForget('sheets/the-cure.pdf');
      const out = await sheetEditGet('sheets/the-cure.pdf');
      W.SONG_FILE_HOST = { user: () => ({ uid: 'test-uid' }), db: async () => db };   // ensureDb() on the site: a promise
      const inn = await sheetEditGet('sheets/the-cure.pdf');
      const other = await sheetEditGet('sheets/sweet-child-o-mine.pdf');
      return { out: out === null, inn: !!inn && inn.text === __text, other: other === null };
    } finally { W.SONG_FILE_HOST = was; sheetEditForget('sheets/the-cure.pdf'); sheetEditForget('sheets/sweet-child-o-mine.pdf'); }
  })()`);
  t('model: signed out, no edit is read (the pdf); signed in, sheetEdits/<id> is; a sheet with no doc has none', who.out && who.inn && who.other, J(who));
  // cap
  const cap = run(`[sheetEditOf({ text: '' }), sheetEditOf({ text: 'x'.repeat(SHEET_EDIT_MAX + 1) }), sheetEditOf({ text: 5 }), sheetEditOf(null), !!sheetEditOf({ text: 'G\\nla' })]`);
  t('cap: an empty, too long or not-text edit is no edit; a real one is', J(cap) === J([null, null, null, null, true]), J(cap));
  // seed: a later page's first line that starts with the title (Friday check 2026-12-12)
  const seed = await run(`(async () => {
    const base = ['# Hello', '', 'G       C', 'words to start'];
    for (let i = 0; i < 140; i++) base.push('words for line ' + i);
    const out = {};
    for (const [name, first] of [['later', "Hello, it's me I was wondering"], ['head', 'Hello'], ['twice', 'Hello, hello'], ['echo', 'Hello (hello)']]){
      let L, P2 = '';
      for (let k = 4; k < base.length && P2 !== first; k++){ L = base.slice(); L.splice(k, 0, first); const lay = sheetTextLayout(L.join('\\n')); P2 = lay[1] && lay[1][0] ? lay[1][0].s : ''; }
      __made['made/' + name + '.pdf'] = sheetTextPdf(L.join('\\n'));
      const text = await teacherSheetSeed('made/' + name + '.pdf');
      out[name] = { p2: P2, kept: text.split('\\n').filter(l => l.trim() === first).length, lines: text.split('\\n').filter(l => /^words for line/.test(l)).length };
    }
    const house = await teacherSheetSeed('sheets/house-of-the-rising-sun.pdf');
    out.house = { first: house.split('\\n')[0], heads: house.split('\\n').filter(l => /^House of the Rising Sun/i.test(l.trim())).length };
    return out;
  })()`);
  t('seed: a later page that starts "Hello, it\'s me" (the title is "Hello") keeps that line, and every other line', seed.later.p2 === "Hello, it's me I was wondering" && seed.later.kept === 1 && seed.later.lines === 140, J(seed.later));
  t('seed: a later page that starts with the bare title drops it (a running head)', seed.head.p2 === 'Hello' && seed.head.kept === 0 && seed.head.lines === 140, J(seed.head));
  t('seed: a later page that starts with the title said twice ("Hello, hello") keeps that line (review 2026-12-13 R3-1)', seed.twice.p2 === 'Hello, hello' && seed.twice.kept === 1 && seed.twice.lines === 140, J(seed.twice));
  t('seed: a later page that starts with the title and its echo ("Hello (hello)") keeps that line (review 2026-12-13 R3-1)', seed.echo.p2 === 'Hello (hello)' && seed.echo.kept === 1 && seed.echo.lines === 140, J(seed.echo));
  t('seed: House of the Rising Sun\'s running head ("… · Traditional") is dropped; its title is the first line', seed.house.first === '# House of the Rising Sun' && seed.house.heads === 0, J(seed.house));
  return { pass, fail, red };
}

const BREAKS = [
  ['a private sheet keeps its plain id', "id = 'p-' + url.slice(8);", 'id = url.slice(8);'],
  ['sheets/p-x.pdf shares private:x\'s id (Dec 7 review item 11)', "m[1].indexOf('p-') === 0 ? 'p--' + m[1].slice(2) : m[1]", 'm[1]'],
  ['the page never widens (Dec 7 review item 9)', "/MediaBox [0 0 ${pages.w} ", "/MediaBox [0 0 ${SHEET_PDF.W} "],
  ['a chord line drawn in the words font', "font: l.kind === 'words' ? 'F1' : 'F2'", "font: 'F1'"],
  ['a chord line parted from its words at a page end', "next && (next.kind === 'words' || next.kind === 'chords') ? 2 : 1", '1'],
  ['brackets not escaped', "if(b === 40 || b === 41 || b === 92)", 'if(b === 92)'],
  ['curly quotes drawn as ?', '0x2019: 0x92,', ''],
  ['the xref one byte off', "at.push(out.length);", 'at.push(out.length + 1);'],
  ['the leading spaces dropped from a chord line', "x: P.L + n * cw", 'x: P.L'],
  ['the title keeps its #', "s: s.replace(/^#\\s+/, '')", 's: s'],
  ['the type never shrinks', "Math.min(P.FS, Math.floor((P.W - 2 * P.L) / (0.6 * longest) * 2) / 2)", 'P.FS'],
  ['an empty edit used', "if(!d || typeof d.text !== 'string' || !d.text.trim() || d.text.length > SHEET_EDIT_MAX) return null;", "if(!d || typeof d.text !== 'string') return null;"],
  ['the db not awaited (ensureDb() is a promise on the site; review R1-1)', "Promise.resolve().then(() => host.db())\n    .then(db =>", "Promise.resolve().then(() => [host.db()])\n    .then(([db]) =>"],
  ['zero-width marks kept', ".replace(/[\\u200b-\\u200d\\u2060\\ufeff]/g, '')", ''],
  ['signed out still reads an edit', "if(!host.user) return Promise.resolve(null);", ''],
];

const real = await suite(makePage(SRC), false);
console.log(`\nsheet-text-test: ${real.pass + real.fail} cases, ${real.fail} failed`);
let missed = 0;
if (process.argv.includes('--breaks')) {
  console.log('\n== broken copies of app/sheet-text.js (each must turn at least one case red)');
  for (const [name, from, to] of BREAKS) {
    const n = SRC.split(from).length - 1;
    if (n !== 1) { console.log(`  ✗ ${name}: the text to break is found ${n} times (must be 1)`); missed++; continue; }
    let r;
    try { r = await suite(makePage(SRC.replace(from, () => to)), true); } catch (e) { r = { fail: 1, red: ['threw: ' + String(e.message || e).slice(0, 100)] }; }
    if (r.fail) console.log(`  ✓ caught: ${name} — ${r.red.slice(0, 2).join(' | ')}`);
    else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
  }
  console.log(`\n${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
}
process.exit(real.fail || missed ? 1 : 0);
