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
import { unpack, PIECE, Refusal } from './common.mjs';
import { convertUg } from './ug.mjs';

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
  const all = readdirSync(FX).filter(f => fx(f).includes(SENT) && f !== 'ug-badline.capture.txt');
  ok(!all.length, `the sentinel is in no fixture but the refused one${all.length ? ': ' + all.join(', ') : ''}`);
  const tmp = mkdtempSync(join(tmpdir(), 'chart-import-'));
  const cli = spawnSync(process.execPath, [join(HERE, '..', 'chart-import.mjs'), 'ug', join(FX, 'ug-plain.capture.txt'), '--out', tmp, '--date', DATE], { encoding: 'utf8' });
  ok(cli.status === 0 && readFileSync(join(tmp, 'chart.txt'), 'utf8') === fx('ug-plain.chart.txt'), 'the command line writes the same chart (exit 0)');
  const inRepo = spawnSync(process.execPath, [join(HERE, '..', 'chart-import.mjs'), 'ug', join(FX, 'ug-plain.capture.txt'), '--out', join(HERE, 'x')], { encoding: 'utf8' });
  ok(inRepo.status === 2 && /inside the checkout/.test(inRepo.stdout), 'an --out inside the checkout is refused');
  rmSync(tmp, { recursive: true, force: true });
}

export function run() {
  ugCases(); ugExtract(); guards();
  console.log(`chart-import selftest: ${pass} of ${pass + fail}`);
  return fail ? 1 : 0;
}
export { ok, fx, runPage, piecesOf, SENT, DATE, FX, HERE };
