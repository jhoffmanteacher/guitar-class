#!/usr/bin/env node
/* song-words.mjs — CHORD OVER WORD: each chord name of a chart moved over the word that is being sung when the band
   changes chord (the play-along builder, Part 3, 2026-12-17; written once from the hand script
   /mnt/project-files/aint-no-sunshine/chord-vs-words.mjs, which moved 10 of Ain't No Sunshine's 65 names on
   2026-12-12).

     node tools/song-words.mjs place --chart chart.txt --times T.json --words words.json --out new-chart.txt
          [--flags flags.json] [--report report.txt]
     node tools/song-words.mjs card-times --card ca-89 --out T.json      a SHIPPED card's chord times (for proofs)

   INPUTS
     chart.txt   the chart (format: header of tools/song-chart.mjs). Chord n of the chart is chord time n.
     T.json      the chord times: Part 2's analysis.json (its "chordTimes") or a bare list, one per chart chord in
                 chart order: [{ "i": 0, "chord": "Am", "bar": 1, "beat": 1, "t": 3.019 }, ...]. `card-times` writes
                 the same list from a coded card and its track's barTimes (the site's own pcLayout / pcSheetChanges in
                 tools/sim-app-page.mjs), so a shipped song is a test case.
     words.json  the sung words: tools/song-check.py's <slug>.words.json ({ segments: [{ words: [{ word, start,
                 end }] }] }) or a bare list of { word, start, end }.

   THE RULE (stated here; the numbers are the constants below)
     1. The chart's words and the sung words are lined up in order (an edit-distance alignment over normalised words:
        same word, or close enough, ALIGN_SIMILAR). A chart word with no sung partner has no time.
     2. A chord changing at time t belongs over the chart word whose SUNG START is nearest t, searched among the chart
        words of its own line, the line before and the line after (a change at a line's edge may belong to either).
     3. It is moved there only when that is CLEAR: the nearest start is within NEAR_S of t, AND the next nearest
        candidate's start is at least MARGIN_S farther from t than it. A chord already over that word stays (it is
        "kept", not "moved").
     4. Otherwise it stays where the chart has it, and a flag ("chord-word-unclear") carries the two candidates (their
        line, column and time offset; at most one word). A chord over no sung word at all (an intro or a solo line,
        nothing sung within NEAR_S) stays and is not flagged: the band plays alone there.
     5. A chord never crosses another chord: names keep their chart order. A move that would put two names on one
        word, or reverse two names, is not made and is flagged instead.
     Sung lines the chart lacks (a run of ORPHAN_RUN+ sung words with no chart partner) and chart lines never sung
     (a lyric line none of whose words was lined up) are flags ("sung-not-in-chart", "chart-not-sung").
     The chart's own spacing is kept: a moved name goes to its word's first column; a name that would touch the one
     before it moves right (chordLine in tools/song-chart.mjs).

   FLAGS (FLAG shape, /tmp/song-build/INTERFACE.md): owner "first-pass"; evidence has line numbers, times and at most
   one word. The report lists every chord: kept / moved / unclear, with times, never a lyric line.

   WORDS: chart and sung words stay in the working folder. Nothing here prints a lyric line. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseChart, wordsOf, chordLine, ROOT } from './song-chart.mjs';

export const NEAR_S = 0.45;        // a sung start this close to the change can take the chord
export const MARGIN_S = 0.15;      // ... and only if the runner-up is at least this much farther away
export const ALIGN_SIMILAR = 0.6;  // two words this alike (1 - edit distance / length) line up as the same word
export const ORPHAN_RUN = 4;       // this many sung words in a row with no chart word: a sung line the chart lacks
const J = JSON.stringify;

export const norm = w => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]/g, '');
function sim(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

/* Chart words and sung words lined up: for each chart word, the index of its sung word or -1. */
export function alignWords(chartW, sungW) {
  const A = chartW.map(w => norm(w)), B = sungW.map(w => norm(w));
  const m = A.length, n = B.length, GAP = -0.6;
  const S = Array.from({ length: m + 1 }, () => new Float64Array(n + 1)), T = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
  for (let i = 1; i <= m; i++) { S[i][0] = i * GAP; T[i][0] = 1; }
  for (let j = 1; j <= n; j++) { S[0][j] = j * GAP; T[0][j] = 2; }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const s = sim(A[i - 1], B[j - 1]);
    const diag = S[i - 1][j - 1] + (s >= ALIGN_SIMILAR ? 1 + s : -1);
    const up = S[i - 1][j] + GAP, left = S[i][j - 1] + GAP;
    if (diag >= up && diag >= left) { S[i][j] = diag; T[i][j] = 0; } else if (up >= left) { S[i][j] = up; T[i][j] = 1; } else { S[i][j] = left; T[i][j] = 2; }
  }
  const map = new Array(m).fill(-1);
  let i = m, j = n;
  while (i > 0 || j > 0) {
    const t = i > 0 && j > 0 ? T[i][j] : i > 0 ? 1 : 2;
    if (t === 0) { if (sim(A[i - 1], B[j - 1]) >= ALIGN_SIMILAR) map[i - 1] = j - 1; i--; j--; } else if (t === 1) i--; else j--;
  }
  return map;
}

export function sungWordsOf(json) {
  const list = Array.isArray(json) ? json : (json.segments || []).flatMap(s => s.words || []);
  return list.filter(w => w && typeof w.start === 'number' && norm(w.word)).map(w => ({ word: String(w.word).trim(), start: w.start, end: w.end }));
}
export function chordTimesOf(json) {
  const list = Array.isArray(json) ? json : json.chordTimes;
  if (!Array.isArray(list)) throw new Error('song-words: no chordTimes list in the times file');
  return list;
}

/* The whole step: { text, report: [rows], flags, counts }. */
export function placeChords(chartText, times, sung) {
  const P = parseChart(chartText);
  const flags = [], report = [];
  const flag = (kind, question, proposed, evidence, confidence) => flags.push({ id: `${kind}-${flags.filter(f => f.kind === kind).length + 1}`, kind, question, proposed, evidence, confidence, owner: 'first-pass' });
  // Every chart word: { row, wi, s, e, w, sung }
  const CW = [];
  P.rows.forEach((r, ri) => wordsOf(r.lyric).forEach((w, wi) => CW.push({ row: ri, wi, ...w })));
  const map = alignWords(CW.map(w => w.w), sung.map(w => w.word));
  CW.forEach((w, k) => { w.sung = map[k]; w.t = map[k] >= 0 ? sung[map[k]].start : null; });
  const usedSung = new Set(map.filter(j => j >= 0));
  const rowWords = P.rows.map(() => []);
  CW.forEach(w => rowWords[w.row].push(w));
  const counts = { chords: P.chords.length, times: times.length, kept: 0, moved: 0, unclear: 0, band: 0, blocked: 0 };
  if (times.length !== P.chords.length) {
    flag('chord-count', `The chart has ${P.chords.length} chord names and the record ${times.length} chord changes: the names cannot be matched to times, so none was moved.`, null, { chart: P.chords.length, record: times.length }, 1);
    return { text: chartText, report, flags, counts };
  }
  // The times must be the chart's own chords in order: a name that is not the same chord (root and minor or not)
  // means the two lists are out of step, and nothing is moved.
  const fold = n => { const m = String(n || '').match(/^([A-G][#b]?)(m(?!aj))?/); return m ? m[1] + (m[2] || '') : ''; };
  const off = P.chords.findIndex((c, k) => times[k].chord != null && fold(times[k].chord) !== fold(c.name) && fold(times[k].chord).replace(/m$/, '') !== fold(c.name).replace(/m$/, ''));
  if (off >= 0) {
    flag('chord-times-order', `Chart chord ${off + 1} is ${P.chords[off].name} (line ${P.chords[off].line}) but chord time ${off + 1} is ${times[off].chord}: the lists are out of step, so no name was moved.`, null, { index: off + 1, chart: P.chords[off].name, times: times[off].chord, line: P.chords[off].line }, 1);
    return { text: chartText, report, flags, counts };
  }
  // Where each chord is now: its row (the chord line's) and the chart word under it.
  const wordUnder = (ri, col) => rowWords[ri].find(w => col >= w.s && col < w.e) || null;
  const plan = P.chords.map((c, k) => {
    const t = times[k].t, r = P.rows[c.row];
    const cur = r.lyric != null ? wordUnder(c.row, c.col) : null;
    // Candidates: the words of this chord line's row and the lyric rows just before and after it.
    const near = [];
    for (let d = -1; d <= 1; d++) { const ri = c.row + d; if (ri >= 0 && ri < P.rows.length && P.rows[ri].section === r.section) near.push(...rowWords[ri].filter(w => w.t != null)); }
    const by = near.map(w => ({ w, d: Math.abs(w.t - t) })).sort((a, b) => a.d - b.d);
    const best = by[0], second = by.find(x => x.w.t !== (best && best.w.t));
    const row = { k, name: c.name, line: c.line, t, cur, best, second };
    // A sung word with no chart partner that starts nearer the change than any chart word: the chart lacks the word
    // the change falls on (Ain't No Sunshine's "And", 2026-12-12). Flagged; the chord is placed by the rule anyway.
    const lone = sung.map((w, j) => ({ w, j, d: Math.abs(w.start - t) })).filter(x => !usedSung.has(x.j) && x.d <= NEAR_S && (!best || x.d < best.d - MARGIN_S)).sort((a, b) => a.d - b.d)[0];
    if (lone) row.lone = lone;
    if (!best || best.d > NEAR_S) { row.what = 'band'; return row; }
    if (cur && best.w === cur) { row.what = 'kept'; return row; }
    if (second && second.d - best.d < MARGIN_S) { row.what = 'unclear'; return row; }
    row.what = 'move'; row.to = best.w;
    return row;
  });
  // Rule 5: order kept. Each chord's place as (row, column); a move must sit after the chord before and before the next.
  const place = P.chords.map(c => ({ row: c.row, col: c.col }));
  const key = p => p.row * 100000 + p.col;
  plan.forEach((x, k) => {
    /* chord-word-unclear proposes only a word the chord can move to with the order kept (Island in the Sun,
       2026-12-17: the proposal passed the chord beside it, and prepare stopped with "a bug in song-build"); when
       neither candidate keeps the order, it proposes "keep" (where the chart has it). */
    if (x.what === 'unclear') {
      const prev = k > 0 ? place[k - 1] : null, next = k + 1 < place.length ? place[k + 1] : null;
      const ok = (w) => { const to = { row: w.row, col: w.s }; return P.rows[to.row].kind === 'cl' && !((prev && key(prev) >= key(to)) || (next && key(next) <= key(to))); };
      x.pick = [x.best, x.second].find(c => c && ok(c.w)) || null;
      return;
    }
    if (x.what !== 'move') return;
    const to = { row: x.to.row, col: x.to.s };
    if (P.rows[to.row].kind !== 'cl') { x.what = 'blocked'; x.why = 'the word has no chord line above it'; return; }
    const prev = k > 0 ? place[k - 1] : null, next = k + 1 < place.length ? place[k + 1] : null;
    if ((prev && key(prev) >= key(to)) || (next && key(next) <= key(to))) { x.what = 'blocked'; x.why = 'it would pass or land on the chord beside it'; return; }
    place[k] = to;
  });
  // Rewrite the chord lines.
  const lines = P.lines.slice();
  const byRow = new Map();
  P.chords.forEach((c, k) => { const p = place[k]; (byRow.get(p.row) || byRow.set(p.row, []).get(p.row)).push({ col: p.col, name: c.name }); });
  P.rows.forEach((r, ri) => { if (r.kind === 'cl') lines[r.line - 1] = byRow.has(ri) ? chordLine(byRow.get(ri)) : '!'; });
  // Empty chord lines (every name moved off) are dropped, unless they lead a lyric line (kept as "!" would be invalid).
  const out = [];
  lines.forEach((t, k) => { if (t === '!') return; out.push(t); });
  plan.forEach(x => {
    const off = w => w ? +(w.t - x.t).toFixed(2) : null;
    if (x.lone) flag('chord-word-missing', `Chord ${x.k + 1} (${x.name}, chart line ${x.line}) changes at ${x.t.toFixed(2)} s, on a sung word the chart does not have. Add the word to the chart and put the chord over it?`,
      { word: x.lone.w.word }, { chord: x.name, t: +x.t.toFixed(2), sungS: +x.lone.w.start.toFixed(2), word: x.lone.w.word }, 0.6);
    if (x.what === 'kept') counts.kept++;
    else if (x.what === 'move') counts.moved++;
    else if (x.what === 'band') counts.band++;
    else if (x.what === 'unclear') {
      counts.unclear++;
      flag('chord-word-unclear', `Chord ${x.k + 1} (${x.name}, chart line ${x.line}) changes at ${x.t.toFixed(2)} s; two sung words start about as near. Which one does it go over?`,
        x.pick ? { line: P.rows[x.pick.w.row].lyricLine, col: x.pick.w.s } : 'keep',
        { chord: x.name, t: +x.t.toFixed(2), ...(x.pick && x.cur === x.pick.w ? { chartHas: true } : {}), a: { line: P.rows[x.best.w.row].lyricLine, col: x.best.w.s, offS: off(x.best.w), word: x.best.w.w }, b: { line: P.rows[x.second.w.row].lyricLine, col: x.second.w.s, offS: off(x.second.w) } },
        0.5);
    } else if (x.what === 'blocked') {
      counts.blocked++;
      flag('chord-word-blocked', `Chord ${x.k + 1} (${x.name}, chart line ${x.line}) is sung over another word, but moving it there ${x.why}. Left where the chart has it.`,
        null, { chord: x.name, t: +x.t.toFixed(2), to: { line: P.rows[x.to.row].lyricLine, col: x.to.s, offS: off(x.to), word: x.to.w } }, 0.6);
    }
    report.push(`${String(x.k + 1).padStart(3)} ${x.name.padEnd(5)} ${x.t.toFixed(2).padStart(7)} s  line ${String(x.line).padStart(3)}  ${x.what.padEnd(7)}` +
      (x.best ? `  nearest start ${(x.best.w.t - x.t >= 0 ? '+' : '') + (x.best.w.t - x.t).toFixed(2)} s (line ${P.rows[x.best.w.row].lyricLine}, col ${x.best.w.s})` : '') +
      (x.second ? `, next ${(x.second.w.t - x.t >= 0 ? '+' : '') + (x.second.w.t - x.t).toFixed(2)} s` : '') +
      (x.cur ? `; under it now: col ${x.cur.s}${x.cur.t != null ? ' sung ' + (x.cur.t - x.t >= 0 ? '+' : '') + (x.cur.t - x.t).toFixed(2) + ' s' : ', not sung'}` : ''));
  });
  // Sung words the chart lacks, chart lines never sung.
  for (let j = 0; j < sung.length;) {
    if (usedSung.has(j)) { j++; continue; }
    let e = j; while (e < sung.length && !usedSung.has(e)) e++;
    if (e - j >= ORPHAN_RUN) flag('sung-not-in-chart', `${e - j} words sung from ${sung[j].start.toFixed(1)} s to ${sung[e - 1].end.toFixed(1)} s are not in the chart. A line the chart lacks, or words heard wrong?`, null, { fromS: +sung[j].start.toFixed(2), toS: +sung[e - 1].end.toFixed(2), words: e - j, word: sung[j].word }, 0.5);
    j = e;
  }
  P.rows.forEach((r, ri) => {
    const ws = rowWords[ri];
    if (ws.length && ws.every(w => w.sung < 0)) flag('chart-not-sung', `Chart line ${r.lyricLine} (${ws.length} words) was not found on the record. A line the record does not sing, or not heard?`, null, { line: r.lyricLine, words: ws.length, word: ws[0].w }, 0.5);
  });
  return { text: out.join('\n') + (chartText.endsWith('\n') ? '\n' : ''), report, flags, counts, place, plan };
}

/* A coded card's chord changes with their times: the site's own layout and change list, the track's beat map. */
export async function cardTimes(id) {
  const { appPage } = await import('./sim-app-page.mjs');
  const page = appPage(ROOT);
  page.ctx.__id = id;
  return page.run(`(() => {
    const raw = CLASS_ACTIVITIES.find(x => x.id === __id);
    if(raw.card.otherViews && raw.card.otherViews.lyrics && !raw.card.sheet) caCardViewModes[raw.id] = 'lyrics';
    caChordModes[raw.id] = 'full';
    const a = caView(raw), L = pcLayout(a), tr = SNIPPET_TRACKS[a.card.track];
    const { ch, laps, bpb } = pcSheetChanges(L);
    const at = bar => {
      if(Array.isArray(tr.barTimes) && tr.barTimes.length){ const b = Math.floor(bar), f = bar - b, T = tr.barTimes; const t0 = T[b - 1], t1 = T[b] != null ? T[b] : t0 + (t0 - T[b - 2]); return t0 + (t1 - t0) * f; }
      return tr.anchor + (bar - 1) * bpb * 60 / tr.feltBpm;
    };
    return ch.map((c, i) => {
      const lap = laps.find(l => l.si === c.si && l.rep === c.rep), S = L.sections[c.si];
      const off = (c.beat - lap.beat) / bpb, bar = S.fromBar + c.rep * S.bars + off;
      return { i, chord: c.name, bar: Math.floor(bar + 1e-9), beat: Math.round((bar - Math.floor(bar + 1e-9)) * bpb) + 1, t: +at(bar).toFixed(3) };
    });
  })()`);
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = n => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : null; };
  if (cmd === 'card-times') {
    const r = await cardTimes(opt('--card'));
    writeFileSync(opt('--out'), J(r, null, 0).replace(/\},\{/g, '},\n{') + '\n');
    console.log(`song-words: ${opt('--card')}: ${r.length} chord changes → ${opt('--out')}`);
    return;
  }
  if (cmd === 'place') {
    const times = chordTimesOf(JSON.parse(readFileSync(opt('--times'), 'utf8')));
    const sung = sungWordsOf(JSON.parse(readFileSync(opt('--words'), 'utf8')));
    const r = placeChords(readFileSync(opt('--chart'), 'utf8'), times, sung);
    writeFileSync(opt('--out'), r.text);
    if (opt('--flags')) writeFileSync(opt('--flags'), J(r.flags, null, 1) + '\n');
    if (opt('--report')) writeFileSync(opt('--report'), r.report.join('\n') + '\n');
    const c = r.counts;
    console.log(`song-words: ${c.chords} chord names, ${c.times} chord times: ${c.kept} kept over their word, ${c.moved} moved, ${c.unclear} unclear (flagged), ${c.blocked} blocked (flagged), ${c.band} where nothing is sung; ${r.flags.length} flags`);
    return;
  }
  console.log('usage: node tools/song-words.mjs place|card-times … (see the header)');
  process.exit(2);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
