/* chart-import/selftest.mjs — `node tools/chart-import.mjs selftest`. Made-up songs only (invented titles, invented
   chord orders). Each fixture capture has its expected chart (fixtures/<case>.chart.txt) or its expected refusal; the
   extractors run in Node vm against made-up pages, and a planted lyric sentinel must appear in no piece. */
import { readFileSync, readdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { validateChart } from '../song-chart.mjs';
import { unpack, pack, PIECE, Refusal } from './common.mjs';
import { convertUg } from './ug.mjs';
import { convertSongsterr, vocabOf } from './songsterr.mjs';
import { mergeImports } from './merge.mjs';
import { harbor, cluster, lantern, fakeFetch } from './fixtures/songsterr-pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), FX = join(HERE, 'fixtures');
const SENT = 'ZZLYRICZZ', DATE = '2026-12-17';
const fx = n => readFileSync(join(FX, n), 'utf8');
let pass = 0, fail = 0;
const ok = (cond, what) => { if (cond) pass++; else fail++; console.log(`  ${cond ? '✓' : '✗'} ${what}`); };
const refusal = (f) => { try { f(); return null; } catch (e) { if (e instanceof Refusal) return e.message; throw e; } };

/* ── Ultimate Guitar captures ── */
const UG = [
  { c: 'plain', exit: 0, verdict: 'use', check: r => r.json.sectionNames.join(',') === 'Intro,Verse 1,Chorus 1,Verse 2,Chorus 2,Bridge,Outro' },
  { c: 'repeats', exit: 0, verdict: 'use', check: r => r.json.expanded.length === 4 },
  { c: 'noheads', exit: 0, verdict: 'try-next', check: r => !r.score.hasHeads && r.chart.includes('@Song') },
  { c: 'capo', exit: 0, verdict: 'use', check: r => r.json.capo === 2 && r.md.includes('Em sounds as F#m') },
  { c: 'capo', opts: { sounding: true }, expect: 'capo-sounding', exit: 0, verdict: 'use', check: r => r.chart.includes('!A E/G#') },
  { c: 'german', exit: 0, verdict: 'use', check: r => r.json.respelled['Hm → Bm'] === 2 && r.json.respelled['Emin → Em'] === 1 },
  { c: 'unreadable', exit: 1, verdict: 'use', check: r => r.score.unreadable === 2 && r.chart.includes('# unreadable chord: Xq9') },
  { c: 'riff', exit: 0, verdict: 'try-next', check: r => r.score.chordsPerLine > 8 },
  { c: 'intro', exit: 0, verdict: 'use', check: r => r.json.sectionNames[0] === 'Intro' && r.json.emptyParts.includes('Verse 3') },
  { c: 'long', exit: 0, verdict: 'use', check: r => r.score.sections === 70 },
  { c: 'missing-piece', refuse: /capture is short: 768 of 1529/ },
  { c: 'badline', refuse: /capture line 5 is not one of the four line kinds/ },
];
export function ugCases() {
  console.log('Ultimate Guitar captures:');
  for (const k of UG) {
    const name = k.expect || k.c, text = fx(`ug-${k.c}.capture.txt`);
    if (k.refuse) {
      const msg = refusal(() => convertUg(text, { date: DATE }));
      ok(msg && k.refuse.test(msg) && !msg.includes(SENT), `${name}: refused (${msg})`);
      continue;
    }
    const r = convertUg(text, { date: DATE, ...(k.opts || {}) });
    const want = existsSync(join(FX, `ug-${name}.chart.txt`)) ? fx(`ug-${name}.chart.txt`) : null;
    const diff = want == null ? 'no expected chart' : firstDiff(want, r.chart);
    ok(!diff, `${name}: chart.txt as expected${diff ? ' — ' + diff : ''}`);
    ok(r.exit === k.exit && r.score.verdict === k.verdict && k.check(r), `${name}: exit ${r.exit}, verdict ${r.score.verdict}, case facts`);
  }
}
export function firstDiff(want, got) {
  const a = want.split('\n'), b = got.split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return `line ${i + 1}: expected "${a[i] ?? '(end)'}", got "${b[i] ?? '(end)'}"`;
  return null;
}

/* ── ug-extract.js in vm against made-up pages ── */
const UG_CONTENT = [
  `Strum lightly ${SENT}`,
  '[Intro]',
  '[ch]Em[/ch]  [ch]Am[/ch] | [ch]D[/ch]  [ch]G[/ch]  x2',
  '',
  '[Verse 1]',
  `[tab][ch]Em[/ch]       [ch]Am[/ch]\n${SENT} walks the made up mile[/tab]`,
  `[tab]  [ch]D[/ch]${SENT}  [ch]G[/ch] (x2)\n${SENT} again and again[/tab]`,
  `${SENT} a line with no chord`,
  `${SENT} another line with no chord`,
  '[Chorus] 2x',
  '[ch]C[/ch]  [ch]G[/ch]  [ch]D[/ch]   x 2',
  'N.C.',
  '[Bridge] [ch]Hm[/ch] [ch]C*[/ch]',
  `[ch]Am7[/ch] ${SENT} ×3`,
  `${SENT} (sings x2 softly)`,
].join('\n');
const UG_LINES = ['H Made Up Song | The Inventions | Chords v3 | votes 451 | key Em | tuning E A D G B E | capo 3',
  '~', '[Intro]', '!Em Am | D G {x2}', '[Verse 1]', '!Em Am', '~', '!D G {x2}', '~', '[Chorus] {x2}', '!C G D {x2}',
  '!N.C.', '[Bridge]', '!Hm C*', '!Am7 {x3}', '!{x2}'];
const tabData = (content) => ({ tab: { song_name: 'Made Up Song', artist_name: 'The Inventions', type: 'Chords', version: 3, votes: 451 },
  tab_view: { wiki_tab: { content }, meta: { tonality: 'Em', capo: 3, tuning: { name: 'Standard', value: 'E A D G B E' } } } });
function runPage({ UGAPP, store, src = 'ug-extract.js', extra = {} }) {
  const ctx = { document: { querySelector: s => (s === '.js-store' && store ? { getAttribute: () => JSON.stringify(store) } : null) }, ...extra };
  if (UGAPP) ctx.UGAPP = UGAPP;
  ctx.window = ctx;
  vm.createContext(ctx);
  return { out: vm.runInContext(readFileSync(join(HERE, src), 'utf8'), ctx), ctx };
}
const piecesOf = (ctx) => { const n = ctx.__chartImport.pieces, P = []; for (let k = 0; k < n; k++) P.push(ctx.__chartImport.piece(k)); return P; };
export function ugExtract() {
  console.log('ug-extract.js in vm:');
  const size = readFileSync(join(HERE, 'ug-extract.js'), 'utf8').length;
  ok(size < 2500, `ug-extract.js is ${size} characters (under 2,500)`);
  const want = UG_LINES;
  const a = runPage({ UGAPP: { store: { page: { data: tabData(UG_CONTENT) } } } });
  const got = a.ctx.__chartImport.text.split('\n');
  const d = firstDiff(want.join('\n'), got.join('\n'));
  ok(!d, `UGAPP tab page: the capture lines as expected (every repeat spelling, N.C., |, head marks)${d ? ' — ' + d : ''}`);
  const b = runPage({ store: { store: { page: { data: tabData(UG_CONTENT) } } } });
  ok(b.out === a.out, 'a .js-store page gives the same capture');
  const P = piecesOf(a.ctx);
  ok(P.every(p => !p.includes(SENT)) && !a.ctx.__chartImport.text.includes(SENT), `the lyric sentinel is in none of the ${P.length} piece(s)`);
  const r = convertUg(P.join('\n'), { date: DATE });
  ok(r.exit === 0 && r.errors.length === 0 && r.chart.includes('!Bm C'), 'its pieces convert and validate');
  const long = Array.from({ length: 90 }, (_, i) => `[Part ${i}]\n[ch]G[/ch] ${SENT} [ch]D[/ch]\n${SENT}`).join('\n');
  const L = runPage({ UGAPP: { store: { page: { data: tabData(long) } } } });
  const LP = piecesOf(L.ctx);
  const cost = Math.max(...LP.map(p => p.length + p.split('\n').length - 1));
  ok(LP.length > 2 && cost <= PIECE + 30 && unpack(LP.join('\n')).join('\n') === L.ctx.__chartImport.text,
    `a long page: ${LP.length} pieces, each at most ${cost} characters counting a newline as 2, joined back exactly`);
  ok(LP.every(p => !p.includes(SENT)), 'the sentinel is in none of the long page\'s pieces');
  ok(L.ctx.__chartImport.piece(LP.length).startsWith('ERR'), 'a piece past the end says ERR');
  const results = [['Tab', 1, 9000], ['Chords', 1, 50], ['Official', 1, 4000], ['Chords', 2, 700], ['Chords', 3, 120], ['Pro', 1, 3],
    ['Chords', 4, 5], ['Bass', 1, 70], ['Ukulele', 1, 80], ['Chords', 5, 1]].map(([type, version, votes], i) =>
    ({ type, version, votes, tab_url: `https://tabs.ultimate-guitar.com/tab/the-inventions/made-up-song-${type.toLowerCase()}-${i}` }));
  const s = runPage({ UGAPP: { store: { page: { data: { results } } } } }).out.split('\n');
  ok(s.length === 8 && s[0] === 'Chords v2 votes 700 /tab/the-inventions/made-up-song-chords-3' && s[5] === 'Official v1 votes 4000 /tab/the-inventions/made-up-song-official-2',
    `a search page: 8 rows, Chords by votes, then Official, then the rest (${s[0]})`);
  ok(runPage({}).out === 'ERR no chart data on this page', 'a page with no data: ERR, nothing scraped');
}

/* ── Guards ── */
export function guards() {
  console.log('Guards:');
  const tool = [join(HERE, '..', 'chart-import.mjs'), ...readdirSync(HERE).filter(f => f.endsWith('.mjs') && f !== 'selftest.mjs').map(f => join(HERE, f))];
  const net = tool.filter(f => /\bfetch\s*\(|node:https?|from 'https?'|XMLHttpRequest/.test(readFileSync(f, 'utf8')));
  ok(!net.length, `no network call in the ${tool.length} Node files${net.length ? ': ' + net.join(', ') : ''}`);
  const charts = readdirSync(FX).filter(f => f.endsWith('.chart.txt'));
  const bad = charts.filter(f => validateChart(fx(f)).errors.length);
  ok(!bad.length && charts.length >= 8, `${charts.length - bad.length} of ${charts.length} expected charts pass validate${bad.length ? ' (' + bad.join(', ') + ')' : ''}`);
  const all = readdirSync(FX).filter(f => f.endsWith('.txt') && fx(f).includes(SENT) && f !== 'ug-badline.capture.txt');
  ok(!all.length, `the sentinel is in no fixture but the refused one${all.length ? ': ' + all.join(', ') : ''}`);
  const quoted = fx('ss-harbor.capture.txt').trimEnd().split(/\n(?=K |B 1 )/).map(p => JSON.stringify(p)).join('\n\n');
  ok(unpack(quoted).join('\n') === unpack(fx('ss-harbor.capture.txt')).join('\n'), 'pieces saved with their JSON quotes and blank lines between still unpack exactly');
  const tmp = mkdtempSync(join(tmpdir(), 'chart-import-'));
  const cli = spawnSync(process.execPath, [join(HERE, '..', 'chart-import.mjs'), 'ug', join(FX, 'ug-plain.capture.txt'), '--out', tmp, '--date', DATE], { encoding: 'utf8' });
  ok(cli.status === 0 && readFileSync(join(tmp, 'chart.txt'), 'utf8') === fx('ug-plain.chart.txt'), 'the command line writes the same chart (exit 0)');
  const inRepo = spawnSync(process.execPath, [join(HERE, '..', 'chart-import.mjs'), 'ug', join(FX, 'ug-plain.capture.txt'), '--out', join(HERE, 'x')], { encoding: 'utf8' });
  ok(inRepo.status === 2 && /inside the checkout/.test(inRepo.stdout), 'an --out inside the checkout is refused');
  rmSync(tmp, { recursive: true, force: true });
}

/* ── Songsterr: the extractor in vm against made-up fetch answers, then songsterr and merge ── */
export async function runSongsterr(song, pathname) {
  const log = [], ctx = { fetch: fakeFetch(song, log), location: { pathname } };
  ctx.window = ctx;
  vm.createContext(ctx);
  const out = await vm.runInContext(`(async () => (\n${readFileSync(join(HERE, 'songsterr-extract.js'), 'utf8')}\n))()`, ctx);
  return { out, ctx, log, pieces: ctx.__chartImport ? piecesOf(ctx) : [] };
}
/* The same capture without its weights, read as v1 (a bare set a half, the bass's first note): shows what weights buy. */
function asV1(text) {
  let bass = false;
  return pack(unpack(text).map(l => {
    if (l.startsWith('H ')) return l.replace(/ \| v 2$/, '');
    if (l.startsWith('K ')) { bass = / \| bass$/.test(l); return l; }
    const m = l.match(/^(B \S+) (.+)$/);
    if (!m || m[2][0] === '=') return l;
    return m[1] + ' ' + m[2].split(' ').map(t => {
      if (t === '-' || bass) return t[0];
      const mo = t[0] === 'm', x = t.replace(/^m/, ''), ps = [];
      for (let i = 1; i < x.length; i += 2) ps.push(x[i]);
      return (mo ? 'm' : '') + x[0] + [...new Set(ps)].filter(c => c !== x[0]).sort().join('');
    }).join(' ');
  })).join('\n');
}
const chordLines = chart => chart.split('\n').filter(l => l.startsWith('!')).join(' | ');
export async function songsterrCases() {
  console.log('Songsterr:');
  const size = readFileSync(join(HERE, 'songsterr-extract.js'), 'utf8').length;
  ok(size < 6000, `songsterr-extract.js is ${size} characters (under 6,000), one file, no import`);
  ok(!/^\s*import\b|\brequire\(/m.test(readFileSync(join(HERE, 'songsterr-extract.js'), 'utf8')), 'songsterr-extract.js imports nothing');
  const H = harbor(), path = `/a/wsa/the-made-up-tide-harbor-lights-parade-tab-s${H.id}t2`;
  const a = await runSongsterr(H, path);
  const cap = a.pieces.join('\n') + '\n';
  ok(a.out.startsWith('P ') && cap === fx('ss-harbor.capture.txt') && /\| v 2$/m.test(cap), `the extractor's capture (v2) of a made-up song is as expected (${a.pieces.length} pieces, ${a.ctx.__chartImport.text.length} characters)`);
  ok(a.log.length === 4 && !a.log.some(u => /\/(0|4|5)\.json$/.test(u)), 'it fetched the meta, two guitar tracks and the bass (no drums, vocals or empty track)');
  ok(!cap.includes(SENT), 'the lyric sentinel (in a newLyrics getter that throws when read) is in no piece: newLyrics never read');
  const b = await runSongsterr(H, '/a/wsa/no-id-here');
  ok(b.out.startsWith('ERR no song id'), 'no id in the address: ERR');
  const c = await runSongsterr({ ...H, data: { 1: H.data[1] } }, path);
  ok(c.out.startsWith('ERR 404'), 'a track that will not load: ERR, nothing guessed');
  const many = a.ctx.__chartImport;
  const arr = vm.runInContext('[0, 1, 2].map(k => __chartImport.piece(k))', vm.createContext({ __chartImport: many }));
  ok(Array.isArray(arr) && arr[0] === a.pieces[0] && arr[1] === a.pieces[1] && arr[2].startsWith('ERR no piece'), 'one call "[0, 1, 2].map(k => __chartImport.piece(k))" returns the pieces as an array (past the end: ERR)');
  const r = convertSongsterr(fx('ss-harbor.capture.txt'), { date: DATE });
  const d = firstDiff(fx('ss-harbor.chart.txt'), r.chart);
  ok(!d, `harbor (v2): chart.txt as expected${d ? ' — ' + d : ''}`);
  const names = new Set(r.json.distinct);
  const q = ['Em', 'C', 'E5', 'B7', 'Am7', 'Cmaj7', 'Dsus4', 'Dsus2', 'Bdim', 'G/B'];
  ok(q.every(n => names.has(n)), `every chord quality named: ${q.join(' ')} (major, minor, power, 7, m7, maj7, sus4, sus2, dim, slash)`);
  const L = r.json.layout.map(p => `${p.section}:${p.fromBar}+${p.bars}`).join(' ');
  ok(L === 'Intro:1+4 Verse 1:5+8 Chorus 1:13+4 Refrain:17+4 Verse 2:21+8 Chorus 2:29+8 Bridge:37+4 Outro:41+2', `parts and bar counts: ${L}`);
  ok(r.json.riffPower.join() === '1,2' && r.json.riffBars.join() === '3,4', 'riff bars: 1-2 agree on the bass (E5), 3 and 4 do not (N.C.)');
  ok(r.exit === 0 && r.json.counts.unsure === 0 && r.json.counts.namedBars === 39 && r.json.bpm === 112 && r.json.tempoChanges[0].bar === 37 && r.json.meterChanges[0].sig === '2/4', 'exit 0, 0 unsure, 39 of 42 bars named, tempo and meter hints');
  ok(r.chart.includes('@Outro\n!Em') && r.json.layout[1].chords.find(x => x.bar === 10 && x.beat === 3).name === 'B7', 'the second guitar fills the first one\'s rests; a half-bar change sits on beat 3');
  const r1 = convertSongsterr(fx('ss-harbor-v1.capture.txt'), { date: DATE });
  const d1 = firstDiff(fx('ss-harbor-v1.chart.txt'), r1.chart);
  ok(!d1 && r1.json.captureVersion === 1 && r1.json.layout.map(p => `${p.section}:${p.fromBar}+${p.bars}`).join(' ') === L, `the old capture (v1, sets) still reads: same parts and bars, chart as expected${d1 ? ' — ' + d1 : ''}`);
  ok(r1.json.unsure.some(u => u.bar === 16 && u.name === 'Dsus2' && u.runner.name === 'Asus4') && !r1.json.distinct.includes('B7'), 'v1 (no weights): a 7th is never offered; Dsus2 against Asus4 (same notes, bass not on the downbeat) is listed unsure with its runner-up');
  /* The real problem, imitated. */
  const LD = lantern(), la = await runSongsterr(LD, `/a/wsa/x-s${LD.id}`), lcap = la.pieces.join('\n') + '\n';
  ok(lcap === fx('ss-lantern.capture.txt'), `lantern: the extractor's capture is as expected (${la.ctx.__chartImport.text.length} characters)`);
  const lines = unpack(lcap), bassAt = lines.indexOf(lines.find(l => / \| bass$/.test(l)));
  ok(lines[bassAt + 1] === 'B 1 4 9', 'lantern: the bass half reads its DOWNBEAT note (E, then A) though a lower passing note sounds in each half');
  const dHalf = lines.find(l => l.startsWith('B 2 ')).split(' ')[2];
  ok((dHalf.length - 1) / 2 === 6 && dHalf.startsWith('224'), `lantern: the D half sounds 6 pitch classes, D heaviest (${dHalf}): a superset, weighted`);
  ok(lines.includes('B 3-6 =2'), 'lantern: a two-bar pattern is written once ("B 3-6 =2")');
  const lr = convertSongsterr(lcap, { date: DATE }), ld = firstDiff(fx('ss-lantern.chart.txt'), lr.chart);
  ok(!ld && lr.exit === 0 && lr.json.counts.unsure === 0, `lantern (open-string strums, passing bass, two guitars): Em Am | D G and C Am, 0 unsure, exit 0${ld ? ' — ' + ld : ''}`);
  ok(lr.json.halfNames[6].join() === 'Em,Am', 'lantern bar 7: the Am struck an eighth early names the second half, the first stays Em');
  ok(lr.json.halfNames[3].join() === 'D,G' && lr.json.halfNames[8].join() === 'C,Am', 'lantern: the clean guitar\'s single-note fill (bar 4) is left out; its chorus triads sum with the strums');
  const lv1 = convertSongsterr(asV1(lcap), { date: DATE });
  ok(lv1.json.counts.unsure >= 8 && lv1.exit === 1, `the same notes without weights (v1): ${lv1.json.counts.unsure} of ${lv1.json.counts.namedHalves} half bars unsure, exit 1 (weights: 0)`);
  const vocab = ['Em', 'Am', 'D', 'G', 'C'], lw = convertSongsterr(lcap, { date: DATE, vocab });
  ok(chordLines(lw.chart) === chordLines(lr.chart) && lw.json.counts.unsure === 0 && lw.json.vocab.join() === vocab.join(), 'lantern with --vocab Em Am D G C: the same chords');
  const lwv1 = convertSongsterr(asV1(lcap), { date: DATE, vocab });
  ok(chordLines(lwv1.chart) === chordLines(lr.chart), `without weights but with the chart's vocabulary: the right chords (${lwv1.json.counts.unsure} of ${lwv1.json.counts.namedHalves} still listed unsure)`);
  ok(vocabOf('@A\n!Em C G/B\n!N.C.\n', 2, 'Em').join() === 'F#m,D,A/C#', 'the vocabulary of a capo 2 chart is moved up to the sounding pitch; N.C. is not a candidate');
  const cl = convertSongsterr(fx('ss-cluster.capture.txt'), { date: DATE });
  ok(cl.exit === 1 && cl.json.unsure.length === 2 && cl.json.unsure[0].bar === 2 && cl.json.unsure[0].runner && cl.chart === fx('ss-cluster.chart.txt'),
    `notes that fit no chord well: the best name written, listed unsure with its runner-up (${cl.json.unsure[0].name} or ${cl.json.unsure[0].runner.name}), 2 of 6 halves = exit 1; no markers → @Song`);
  ok(cl.json.capo === null && cl.chart.includes('# capo not read'), 'no capo on the tab: "# capo not read"');
  const cc = await runSongsterr(cluster(), `/a/wsa/x-s${cluster().id}`);
  ok(cc.pieces.join('\n') + '\n' === fx('ss-cluster.capture.txt'), 'the cluster capture is the extractor\'s');
  const bad = (t) => refusal(() => convertSongsterr(pack(t.split('\n')).join('\n'), { date: DATE }));
  const hd = 'H X | Y | rev 1 | bpm 90 | sig 4/4 | bars 4 | id 1 | v 2\nK 0 G | tuning 64 | capo ?';
  ok(/line 4 is not one/.test(bad(hd + '\nB 1-2 =2') || ''), 'a "=2" repeat with nothing two bars before it: refused');
  ok(/line 4 is not one/.test(bad(hd + '\nB 1 4ab') || ''), 'a v2 guitar half without weights: refused');
  ok(/newer than this reader/.test(bad(hd.replace('v 2', 'v 3')) || ''), 'capture v3: refused (newer than this reader)');
  console.log('merge:');
  const ug = convertUg(fx('ug-harbor.capture.txt'), { date: DATE });
  const m = mergeImports({ ugChart: ug.chart, ugJson: ug.json, ssJson: r.json, date: DATE });
  const md = firstDiff(fx('merge-harbor.chart.txt'), m.chart);
  ok(!md, `merged chart as expected${md ? ' — ' + md : ''}`);
  ok(m.json.renamed && m.json.vocab.length === 15, `merge names the tab again from its capture with the chart's ${m.json.vocab.length} chords`);
  ok(m.missing.length === 1 && /^Bridge, bars 37-40, 4 bars: not in the Ultimate Guitar chart$/.test(m.missing[0]), `a part missing in the middle: "${m.missing[0]}"`);
  ok(m.fewer.length === 1 && /^Chorus 2 .*the chart has 4 chord changes, the tab 8$/.test(m.fewer[0]), `a repeat count that differs: "${m.fewer[0]}"`);
  ok(m.json.matches.some(x => x.tab === 'Refrain' && x.chart === 'Interlude' && x.by === 'chords'), 'different names for the same part: Refrain matched to Interlude by its chords');
  ok(m.json.disagree.join() === 'bar 24: tab plays D, chart says A' && m.chart.includes('!Em7 Am B7'), 'the chart\'s fuller name wins (Em7); a root disagreement keeps the tab\'s chord and is listed');
  const rv = convertSongsterr(fx('ss-harbor.capture.txt'), { date: DATE, vocab: m.json.vocab });
  ok(rv.json.outside.some(o => o.bar === 37 && o.name === 'Bdim') && m.chart.includes('!Bdim E7'), 'a chord the chart never names (the missing Bridge\'s Bdim, E7) that fits by 0.3 more keeps its own name, listed');
  const { capture, ...old } = r.json;
  const mo = mergeImports({ ugChart: ug.chart, ugJson: ug.json, ssJson: old, date: DATE });
  ok(!mo.json.renamed && capture && mo.md.includes('has no capture'), 'an older songsterr import.json (no capture): merge keeps its names and says to run songsterr again');
  const capoUg = { ...ug.json, capo: 2, sounding: false };
  const ssUp = JSON.parse(JSON.stringify(old).replace(/"name":"([A-G][#b]?)([^"]*)"/g, (x, root, rest) => `"name":"${({ E: 'F#', C: 'D', G: 'A', D: 'E', A: 'B', B: 'C#' })[root] || root}${rest.replace('/B', '/C#')}"`));
  const mc = mergeImports({ ugChart: ug.chart, ugJson: capoUg, ssJson: ssUp, date: DATE });
  ok(mc.json.disagree.length === 1 && mc.chart.includes('!Em7 Am B7') && mc.chart.includes('@Bridge'), 'with a capo 2 chart and a sounding tab, roots are compared at the sounding pitch and names stay shapes');
}

export async function run() {
  ugCases(); ugExtract(); await songsterrCases(); guards();
  console.log(`chart-import selftest: ${pass} of ${pass + fail}`);
  return fail ? 1 : 0;
}
export { ok, fx, runPage, piecesOf, SENT, DATE, FX, HERE };
