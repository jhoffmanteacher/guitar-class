#!/usr/bin/env node
/* song-chart.mjs — Jonathan's chart as text: the format written down, a chart checked, cuss words masked, a TEXT pdf
   turned into a chart, and the lyric sheet pdf checked against its card (the play-along builder, Part 3, 2026-12-17).

     node tools/song-chart.mjs validate <chart.txt>                       errors and warnings; exit 1 on an error
     node tools/song-chart.mjs mask <chart.txt> <out.txt> [--flags F]    cuss words → ***; F: one FLAG per masked word
     node tools/song-chart.mjs from-pdf <chart.pdf> <out.txt>             a text pdf → chart.txt (exit 2: a picture)
     node tools/song-chart.mjs check-sheet <sheet.pdf> --card ca-89      the pdf's chord names follow the card?
          [--activity a.json] [--track t.json]                            ... a card not on the site yet (Part 4)
     node tools/song-chart.mjs mask-cases                                 the masking cases on a made-up chart

   THE CHART FORMAT (chart.txt, UTF-8; the song threads have kept charts this way since 2026-12-10):
     # text        a comment, the whole line. Never drawn. Notes on where the chart came from and what was changed.
     @Name         a section ("@Verse 1", "@Chorus"). The first line that is not a comment or blank must be one.
                   Drawn as a small capital head; the card's sections need not match it.
     @Name [6/8]   a section in ANOTHER METER than the song's (meter changes, 2026-12-18): one of 4/4, 3/4, 6/4,
                   6/8 at the end of the head. It holds for the sections after it until the next marked head
                   (mark the first section back with the song's meter). Never printed, never part of the name.
                   The builder re-counts those bars on the same pulse (tools/song-build/meters.mjs).
     !  Am   G     a CHORD LINE: column k of the text after "!" sits over column k of the lyric line right below it
                   (spaces only, never tabs). Each name must be one the site's sheet reader takes as a chord
                   (PC_SHEET_CHORD_RE in app/cards-sheet.js: "Am", "D/F#", "Dsus4", "Cmaj7", "A5"), or "N.C."
                   (no chord: a stop or a break; the card rests there and the printed sheet leaves it out).
                   A chord line with no lyric line below (another "!", "@", "~", a blank line, the end) is a
                   chord-only line (an intro, a solo): its columns are drawn at a fixed width each.
     ~             half a line of space inside a section (Ella, Just Like Heaven).
     (blank)       not drawn: sections carry their own space.
     any other     a lyric line, drawn as it is.
   Characters: what the sheet font draws (Windows-1252: Spanish accents, ñ, ¿ ¡, curly quotes). No tabs.
   Chord n on the sheet, in reading order, is the card's n-th chord CHANGE (app/cards-sheet.js); with
   card.sheetRead 'loose' a name may also repeat a held chord at a line start (THE LOOSE READ).

   MASKING uses the console's own list: TQS_WORDS_CUSS and tqsCussMask(), loaded from teacher-quicksong-lyrics.js
   with vm (never copied; English and Spanish, whole words, accents folded; "damn", "goddamn" and "god damn" stay).
   A masked word becomes "***"; the chord names after it on its line move left with the words so each stays over its
   word. Every masked word is written to the flags file (kind "cuss-masked", owner "first-pass") with its line. Words
   the list lacks are not this tool's call.

   A TEXT PDF TO A CHART (vendor/pdfjs): every glyph placed from the page's operator list (exact x; the text layer
   merges "Em G" into one item and loses the gap), lines by baseline, column 2 where 3+ lines start past 40% of the
   page; a line whose every word is a chord name is a chord line, put over the lyric line one line-pitch under it at
   the column whose x is nearest (a name the sheet renderer pushed right of the one before, exactly 5 pt past it, goes
   one space after it); a smaller-type line, or "[Verse]", is a section ("VERSE 1" back to "Verse 1"); a line and a
   half of space is "~"; lines above the first section are the sheet's header, kept as comments. A pdf with no text
   layer is refused: "this chart is a picture: the first pass reads it" (the play-along builder's Part 5). Proof
   (2026-12-17): 9 charts rendered by tools/song-sheet.py and read back, 723 of 757 lines equal (every other one a
   pushed name's spacing or a head's capitals), and 7 of the 9 render back byte-identical (2 within 0.004 pt).

   THE SHEET CHECK: the pdf read by the site's own pcSheetRead in the whole app (tools/sim-app-page.mjs, Node, no
   browser), against the card's Lyrics view in Full (and Power when the card has one) by pcSheetFits, the test the
   app itself runs before it draws the dot; a loose sheet must also light every name (no name pcSheetAlign leaves
   unlit). Not following is an ERROR (exit 1), never a flag.

   WORDS: lyric text stays in the working folder (/tmp/song-build/<slug>/) and the pdf. This tool prints counts,
   chord names and line numbers; a flag carries at most one word. */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = JSON.stringify;

/* The site's own chord-name test (app/cards-sheet.js), read from its source so the two never drift. */
export const CHORD_RE = (() => {
  const src = readFileSync(join(ROOT, 'app/cards-sheet.js'), 'utf8');
  const m = src.match(/^const PC_SHEET_CHORD_RE = (\/.+\/);/m);
  if (!m) throw new Error('song-chart: PC_SHEET_CHORD_RE not found in app/cards-sheet.js');
  return vm.runInNewContext(m[1]);
})();

/* ── Parse ── */
/* text → { lines, sections, rows, chords }. rows: one per chord line or lyric line, paired as the sheet renderer
   pairs them (tools/song-sheet.py: '#' lines dropped first). line numbers are 1-based in the file.
   chord: { i, name, row, col, line } ; row: { kind:'cl'|'ly', section, line, lyricLine, chords:[{col,name}], lyric } */
/* "@Verse [6/8]": the meter mark at the end of a head (see the format above). Any "[N/M]" at the end is read as one, so
   validateChart can refuse a meter the site does not count ("[12/8]", "[2/4]"). */
export const METER_MARK = /\s*\[\s*(\d+\s*\/\s*\d+)\s*\]\s*$/;
export const CHART_METERS = ['4/4', '3/4', '6/4', '6/8'];
/* Each chart section's meter, a mark holding until the next marked head: [{ name, meter }] (meter null: the song's). */
export function sectionMeters(text) {
  let cur = null;
  return parseChart(text).sections.map(s => { if (s.meter) cur = s.meter; return { name: s.name, meter: cur }; });
}
export function parseChart(text) {
  const all = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (all.length && all[all.length - 1] === '') all.pop();
  const kept = [];
  all.forEach((t, k) => { if (!t.startsWith('#')) kept.push({ t, n: k + 1 }); });
  const sections = [], rows = [], chords = [];
  let sec = null;
  for (let i = 0; i < kept.length; i++) {
    const { t, n } = kept[i];
    if (t.startsWith('@')) { const mk = METER_MARK.exec(t.slice(1)); sec = { name: mk ? t.slice(1, mk.index + 1) : t.slice(1), meter: mk ? mk[1].replace(/\s+/g, '') : null, line: n, rows: [] }; sections.push(sec); continue; }
    if (!t.trim() || t === '~') continue;
    if (t.startsWith('!')) {
      const nx = kept[i + 1];
      const lyr = nx && nx.t.trim() && !'!@'.includes(nx.t[0]) && nx.t !== '~' ? nx : null;
      const row = { kind: 'cl', section: sec ? sec.name : null, line: n, lyricLine: lyr ? lyr.n : null, lyric: lyr ? lyr.t : null, chords: [] };
      for (const m of t.slice(1).matchAll(/\S+/g)) {
        row.chords.push({ col: m.index, name: m[0] });
        chords.push({ i: chords.length, name: m[0], row: rows.length, col: m.index, line: n });
      }
      rows.push(row); if (sec) sec.rows.push(row);
      if (lyr) i++;
      continue;
    }
    const row = { kind: 'ly', section: sec ? sec.name : null, line: n, lyricLine: n, lyric: t, chords: [] };
    rows.push(row); if (sec) sec.rows.push(row);
  }
  return { lines: all, sections, rows, chords };
}

/* "N.C." (no chord: a stop, a break; review M5, 2026-12-17). The card rests there. The printed sheet leaves it out:
   the site's sheet reader takes a line as chords only when every word on it is a chord name (pcSheetRead isChords,
   app/cards-sheet.js), so an "N.C." would turn its whole chord line into words; and a rest is no chord change, so
   no name belongs there. sheetChart() is the chart song-sheet.py prints. */
export const NC = 'N.C.';
export function sheetChart(text) {
  return String(text).split('\n').map(t => t.startsWith('@') ? t.replace(METER_MARK, '') : t).flatMap((t) => {
    if (!t.startsWith('!') || !/(^|\s)N\.C\.(?=\s|$)/.test(t.slice(1))) return [t];
    const kept = [...t.slice(1).matchAll(/\S+/g)].filter(m => m[0] !== NC).map(m => ({ col: m.index, name: m[0] }));
    return kept.length ? [chordLine(kept)] : ['!'];
  }).filter((t, k, all) => t !== '!').join('\n');
}

/* The words of a lyric line: { s, e, w } (start column, end column, text). */
export function wordsOf(lyric) {
  return lyric ? [...lyric.matchAll(/\S+/g)].map(m => ({ s: m.index, e: m.index + m[0].length, w: m[0] })) : [];
}

/* A chord line written back from { col, name } names (a name that would touch the one before moves right). */
export function chordLine(list) {
  let s = '';
  for (const c of [...list].sort((a, b) => a.col - b.col)) {
    const at = Math.max(c.col, s.length ? s.length + 1 : 0);
    s = s.padEnd(at, ' ') + c.name;
  }
  return '!' + s;
}

/* ── Validate ── */
const CP1252_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const drawable = ch => { const c = ch.codePointAt(0); return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || CP1252_EXTRA.includes(ch); };
export function validateChart(text) {
  const P = parseChart(text), errors = [], warnings = [];
  let firstReal = null;
  P.lines.forEach((t, k) => {
    const n = k + 1;
    if (t.includes('\t')) errors.push(`line ${n}: a tab (spaces only: a tab moves every chord after it)`);
    if (t.startsWith('#')) return;
    if (firstReal === null && t.trim()) firstReal = { t, n };
    const bad = [...t].filter(ch => !drawable(ch) && ch !== '\t');
    if (bad.length) errors.push(`line ${n}: ${bad.length} character${bad.length > 1 ? 's' : ''} the sheet font cannot draw (U+${bad[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`);
    if (t !== t.trimEnd()) warnings.push(`line ${n}: spaces at the end`);
    if (t.startsWith('@') && !t.slice(1).replace(METER_MARK, '').trim()) errors.push(`line ${n}: a section with no name`);
    if (t.startsWith('@') && METER_MARK.test(t.slice(1)) && !CHART_METERS.includes(METER_MARK.exec(t.slice(1))[1].replace(/\s+/g, ''))) errors.push(`line ${n}: "[${METER_MARK.exec(t.slice(1))[1]}]" is not a meter the site counts (${CHART_METERS.join(', ')}; a 12/8 bar is two 6/8 bars)`);
    if (t.startsWith('!') && !t.slice(1).trim()) errors.push(`line ${n}: a chord line with no chord`);
  });
  if (!firstReal) errors.push('the chart is empty');
  else if (!firstReal.t.startsWith('@')) errors.push(`line ${firstReal.n}: the chart must start with an @Section line`);
  P.chords.forEach(c => { if (!CHORD_RE.test(c.name) && c.name !== NC) errors.push(`line ${c.line}: "${c.name}" is not a chord name the sheet reader takes${/^n\.?c\.?$/i.test(c.name) ? ' (a stop is written "N.C.")' : ''}`); });
  P.rows.forEach(r => {
    if (r.kind !== 'cl' || r.lyric == null) return;
    const last = r.chords[r.chords.length - 1];
    if (last && last.col > r.lyric.length + 12) warnings.push(`line ${r.line}: ${last.name} sits ${last.col - r.lyric.length} columns past the end of its words`);
  });
  // A '#' line between a chord line and its words: the sheet drops it and pairs them; song-check.py does not.
  P.lines.forEach((t, k) => { if (t.startsWith('!') && (P.lines[k + 1] || '').startsWith('#')) warnings.push(`line ${k + 1}: a comment right under a chord line (the sheet pairs it with the line after the comment)`); });
  P.sections.forEach(s => { if (!s.rows.length) warnings.push(`line ${s.line}: section "${s.name}" has nothing in it`); });
  return { errors, warnings, sections: P.sections.length, chordLines: P.rows.filter(r => r.kind === 'cl').length,
    lyricLines: P.rows.filter(r => r.lyric != null).length, chords: P.chords.length, names: P.chords.map(c => c.name) };
}

/* ── Masking: the console's own list ── */
let cuss = null;
export function cussApi() {
  if (cuss) return cuss;
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'teacher-quicksong-lyrics.js'), 'utf8') +
    '\n;globalThis.__cuss = { list: TQS_WORDS_CUSS, mask: tqsCussMask, MASK: TQS_WORDS_MASK };', ctx, { filename: 'teacher-quicksong-lyrics.js' });
  return (cuss = ctx.__cuss);
}
/* MAYBE A CUSS WORD (play-along builder fix round, 2026-12-17): words the console's list lacks that a class may still
   hear as one. prepare raises ONE "maybe-cuss" flag (Jonathan's) per distinct word found on a lyric line or a section
   name (whole word, capitals and accents folded), proposing "mask"; his "mask" masks it as *** in the sheet, his "keep"
   leaves it. Never the console's list (that is teacher-quicksong-lyrics.js's, and "damn", "god damn" and "goddamn"
   stay off both). Hell and bloody: masked on Middle of the Road (2026-12-16) by hand, which this list now asks. */
export const MAYBE_CUSS = ['hell', 'bloody', 'crap', 'crappy', 'dick', 'dicks', 'cock', 'cocks', 'prick', 'pricks', 'tits',
  'boobs', 'douche', 'douchebag', 'skank', 'perra', 'perras', 'zorra', 'zorras', 'pedo', 'huevon', 'nalgas', 'chichis',
  'ojete', 'mamon', 'mamona'];
/* A word as the console's list keys it (teacher-quicksong-lyrics.js tqsCussKey, the same steps): lower case, accents
   off, ñ KEPT (U+0303 stays), so "año" is never "ano" (fix round 4, R3-5). */
export const foldWord = (w) => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC');
/* The MAYBE_CUSS words on a chart's lyric lines and section names that the console's list does not mask:
   [{ word (folded), lines: [n] }] in order of first use. */
export function maybeCuss(text) {
  const api = cussApi(), seen = new Map();
  String(text).replace(/\r\n?/g, '\n').split('\n').forEach((t, k) => {
    if (t.startsWith('!') || t.startsWith('#') || t === '~' || !t.trim()) return;
    for (const m of t.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
      const w = foldWord(m[0]);
      if (!MAYBE_CUSS.includes(w) || api.mask(m[0]).words.length) continue;
      if (!seen.has(w)) seen.set(w, []);
      if (!seen.get(w).includes(k + 1)) seen.get(w).push(k + 1);
    }
  });
  return [...seen].map(([word, lines]) => ({ word, lines }));
}
/* One lyric line masked, and where each old column went: { text, words, colMap(oldCol) → newCol }. extra: more words
   to mask (folded, e.g. a maybe-cuss word Jonathan said to mask). */
export function maskLine(line, extra = null) {
  const api = cussApi(), segs = [];   // [{ s, e, ns, ne }] for each masked word
  let out = '', last = 0;
  const re = /[\p{L}\p{M}\p{N}]+/gu;
  let m;
  const words = [];
  while ((m = re.exec(line))) {
    let r = api.mask(m[0]);
    if (!r.words.length && extra && extra.has(foldWord(m[0]))) r = { text: api.MASK, words: [m[0]] };
    if (!r.words.length) continue;
    out += line.slice(last, m.index);
    const ns = out.length;
    out += r.text;
    segs.push({ s: m.index, e: m.index + m[0].length, ns, ne: out.length });
    words.push(...r.words);
    last = m.index + m[0].length;
  }
  out += line.slice(last);
  const colMap = c => {
    let shift = 0;
    for (const g of segs) {
      if (c >= g.e) { shift = g.ne - g.e; continue; }
      if (c >= g.s) return g.ns + Math.min(c - g.s, g.ne - g.ns - 1);
      break;
    }
    return c + shift;
  };
  return { text: out, words, colMap };
}
/* A whole chart: lyric lines and section names masked, each chord line's names moved with its words. Comments too
   (a note quoting a line), so the masked file holds no listed word anywhere. */
export function maskChart(text, extra = null) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const masked = [];
  const out = lines.slice();
  for (let k = 0; k < lines.length; k++) {
    const t = lines[k];
    if (t.startsWith('!') || t === '~' || !t.trim()) continue;
    const head = t.startsWith('@') || t.startsWith('#') ? 1 : 0;
    const r = maskLine(t.slice(head), extra);
    if (!r.words.length) continue;
    out[k] = t.slice(0, head) + r.text;
    r.words.forEach(w => masked.push({ line: k + 1, word: w, kind: head ? (t[0] === '@' ? 'section' : 'comment') : 'lyric' }));
    // The chord line right above this lyric line (comments skipped, as the sheet pairs them).
    if (head) continue;
    let up = k - 1;
    while (up >= 0 && lines[up].startsWith('#')) up--;
    if (up >= 0 && lines[up].startsWith('!')) {
      const names = [...lines[up].slice(1).matchAll(/\S+/g)].map(x => ({ col: r.colMap(x.index), name: x[0] }));
      out[up] = chordLine(names);
    }
  }
  return { text: out.join('\n'), masked };
}
export function maskFlags(masked) {
  return masked.map((x, n) => ({ id: `cuss-masked-${n + 1}`, kind: 'cuss-masked',
    question: `A word on chart line ${x.line} is on the console's cuss-word list and was masked as ***. Keep it masked?`,
    proposed: 'masked', evidence: { line: x.line, where: x.kind, word: x.word }, confidence: 1, owner: 'first-pass' }));
}

/* ── A text pdf → chart.txt ── */

export function pdfjs() {
  const require = createRequire(import.meta.url);
  const lib = require(join(ROOT, 'vendor/pdfjs/pdf.min.js'));
  lib.GlobalWorkerOptions.workerSrc = join(ROOT, 'vendor/pdfjs/pdf.worker.min.js');
  return lib;
}
export const PICTURE = 'this chart is a picture: the first pass reads it';

/* Every glyph a page draws, placed from its operator list (exact: the text layer's merged items lose the gap
   between two names on one line): { ch, x0, x1, y, size, run }. run: one per show-text, so a lyric line drawn in one
   go keeps its own spaces. */
export async function pageGlyphs(pg, lib) {
  const O = lib.OPS, ol = await pg.getOperatorList();
  const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
  const I = [1, 0, 0, 1, 0, 0];
  let ctm = I.slice(), stack = [], tm = I.slice(), tlm = I.slice(), size = 10, lead = 0, cs = 0, ws = 0, hs = 1, run = 0;
  const out = [];
  const show = arr => {
    run++;
    for (const g of arr) {
      if (typeof g === 'number') { tm = mul([1, 0, 0, 1, -g / 1000 * size * hs, 0], tm); continue; }
      if (!g) continue;
      const adv = ((g.width || 0) / 1000 * size + cs + (g.isSpace || g.unicode === ' ' ? ws : 0)) * hs;
      const a = mul(tm, ctm), b = mul(mul([1, 0, 0, 1, adv, 0], tm), ctm);
      out.push({ ch: g.unicode || '', x0: a[4], x1: b[4], y: a[5], size: Math.hypot(a[0], a[1]) * size, run });
      tm = mul([1, 0, 0, 1, adv, 0], tm);
    }
  };
  for (let i = 0; i < ol.fnArray.length; i++) {
    const f = ol.fnArray[i], A = ol.argsArray[i];
    if (f === O.save) stack.push(ctm.slice());
    else if (f === O.restore) ctm = stack.pop() || I.slice();
    else if (f === O.transform) ctm = mul(A, ctm);
    else if (f === O.beginText) { tm = I.slice(); tlm = I.slice(); }
    else if (f === O.setFont) size = A[1];
    else if (f === O.setLeading) lead = A[0];
    else if (f === O.setCharSpacing) cs = A[0];
    else if (f === O.setWordSpacing) ws = A[0];
    else if (f === O.setHScale) hs = A[0] / 100;
    else if (f === O.setTextMatrix) { tm = A.slice(); tlm = A.slice(); }
    else if (f === O.moveText) { tlm = mul([1, 0, 0, 1, A[0], A[1]], tlm); tm = tlm.slice(); }
    else if (f === O.setLeadingMoveText) { lead = -A[1]; tlm = mul([1, 0, 0, 1, A[0], A[1]], tlm); tm = tlm.slice(); }
    else if (f === O.nextLine) { tlm = mul([1, 0, 0, 1, 0, -lead], tlm); tm = tlm.slice(); }
    else if (f === O.showText || f === O.showSpacedText) show(A[0]);
    else if (f === O.nextLineShowText) { tlm = mul([1, 0, 0, 1, 0, -lead], tlm); tm = tlm.slice(); show(A[0]); }
    else if (f === O.nextLineSetSpacingShowText) { ws = A[0]; cs = A[1]; tlm = mul([1, 0, 0, 1, 0, -lead], tlm); tm = tlm.slice(); show(A[2]); }
  }
  return out.filter(g => g.ch);
}

export async function pdfToChart(bytes) {
  const lib = pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 });
    pages.push({ p, width: vp.width, glyphs: (await pageGlyphs(pg, lib)).filter(g => g.ch.trim() || g.ch === ' ') });
  }
  if (!pages.some(P => P.glyphs.some(g => g.ch.trim()))) return { refused: PICTURE, pages: pages.length };
  const body = (() => {   // the body type size: the commonest
    const n = new Map();
    pages.forEach(P => P.glyphs.forEach(g => { const k = Math.round(g.size * 10) / 10; n.set(k, (n.get(k) || 0) + 1); }));
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
  })();
  const out = [], meta = { pages: pages.length, body, heads: 0, chordLines: 0, lyricLines: 0, gaps: 0, header: 0 };
  let started = false;
  for (const P of pages) {
    // Words: runs of glyphs on one baseline with no space and no gap between them.
    const words = [];
    const gl = P.glyphs.slice().sort((a, b) => b.y - a.y || a.x0 - b.x0);
    for (const g of gl) {
      const w = words[words.length - 1];
      if (g.ch === ' ' || !g.ch.trim()) { if (w) w.closed = true; continue; }
      if (w && !w.closed && Math.abs(w.y - g.y) < 0.5 && Math.abs(g.x0 - w.x1) < g.size * 0.15) { w.s += g.ch; w.x1 = g.x1; w.xs.push(g.x0); continue; }
      words.push({ s: g.ch, x0: g.x0, x1: g.x1, y: g.y, size: g.size, xs: [g.x0] });
    }
    const isChordW = w => CHORD_RE.test(w.s);
    // Lines by baseline; column 2's left edge = a line start past 40% of the page shared by 3+ lines that are not
    // chord lines (a chord line's names start anywhere).
    const byY = new Map();
    words.forEach(w => { const k = Math.round(w.y * 2) / 2; (byY.get(k) || byY.set(k, []).get(k)).push(w); });
    byY.forEach(ws => ws.sort((a, b) => a.x0 - b.x0));
    const starts = new Map();
    byY.forEach(ws => {
      const segs = [[ws[0]]];
      for (let i = 1; i < ws.length; i++) { if (ws[i].x0 - ws[i - 1].x1 > P.width * 0.08 && ws[i].x0 > P.width * 0.4) segs.push([]); segs[segs.length - 1].push(ws[i]); }
      segs.forEach(sg => { if (sg.every(isChordW) || sg[0].size < body * 0.7 || sg[0].size > body * 1.2) return; const k = Math.round(sg[0].x0); starts.set(k, (starts.get(k) || 0) + 1); });
    });
    const st = [...starts.entries()].filter(([, n]) => n >= 2);
    const col2 = st.filter(([x, n]) => n >= 3 && x > P.width * 0.4).sort((a, b) => b[1] - a[1])[0];
    const col2X = col2 ? col2[0] : Infinity;
    const leftX = Math.min(...st.filter(([x]) => x < col2X - 2).map(([x]) => x), Infinity);
    const lines = [];
    byY.forEach((ws, y) => [ws.filter(w => w.x0 < col2X - 2), ws.filter(w => w.x0 >= col2X - 2)].forEach((sg, col) => {
      if (sg.length) lines.push({ y, col, ws: sg, x0: col ? col2X : (isFinite(leftX) ? leftX : sg[0].x0), size: Math.max(...sg.map(w => w.size)) });
    }));
    lines.sort((a, b) => a.col - b.col || b.y - a.y);
    // A line's text, each character's x kept: one space per gap at least, more for a wide gap.
    const textOf = L => {
      let s = '', xs = [], end = null;
      // Leading spaces: a line that starts right of its column's left edge (an indented line).
      const lead = Math.max(0, Math.round((L.ws[0].x0 - L.x0) / (0.278 * L.ws[0].size)));
      for (let k = 0; k < lead; k++) { xs.push(L.x0 + (L.ws[0].x0 - L.x0) * k / lead); s += ' '; }
      for (const w of L.ws) {
        if (end != null) { const sp = 0.278 * w.size, n = Math.max(1, Math.round((w.x0 - end) / sp)); for (let k = 0; k < n; k++) { xs.push(end + (w.x0 - end) * k / n); s += ' '; } }
        s += w.s; xs.push(...w.xs); end = w.x1;
      }
      return { s, xs, end };
    };
    const kinds = lines.map(L => {
      if (L.size > body * 1.5) return 'title';
      const t = L.ws.map(w => w.s).join(' ');
      if (/^\[[^\[\]]{1,40}\]$/.test(t)) return 'head';
      if (L.ws.every(isChordW)) return 'cl';
      if (L.size < body * 0.9) return 'head';
      return 'ly';
    });
    P.hasHead = started || kinds.includes('head');
    const steps = new Map();
    for (let i = 1; i < lines.length; i++) if (lines[i].col === lines[i - 1].col) { const d = Math.round((lines[i - 1].y - lines[i].y) * 10) / 10; steps.set(d, (steps.get(d) || 0) + 1); }
    const pitch = [...steps.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || body * 1.25;
    for (let i = 0; i < lines.length; i++) {
      const L = lines[i], k = kinds[i], T = textOf(L);
      // Above the first section head everything is the sheet's header (title, artist): kept as comments. A sheet
      // with no heads at all gets one "@Song" so the chart is valid.
      if (k === 'title' || (!started && (P.hasHead ? k !== 'head' : k === 'ly'))) { out.push('# ' + T.s.trim()); meta.header++; continue; }
      if (!started && k !== 'head') { out.push('', '@Song'); meta.heads++; }
      if (k === 'head') {
        started = true;
        let h = T.s.trim().replace(/^\[|\]$/g, '');
        // The sheet draws heads in capitals: "VERSE 1" back to "Verse 1" (a head with small letters stays as it is).
        if (h === h.toUpperCase()) h = h.toLowerCase().replace(/(^|[\s(])(\p{L})/gu, (m, a, c) => a + c.toUpperCase());
        out.push('', '@' + h); meta.heads++; continue;
      }
      started = true;
      const prev = i > 0 && lines[i - 1].col === L.col ? lines[i - 1] : null;
      if (prev && kinds[i - 1] !== 'head') {
        const n = Math.round(((prev.y - L.y) / pitch - 1) / 0.5);
        for (let g = 0; g < n && g < 4; g++) { out.push('~'); meta.gaps++; }
      }
      if (k === 'ly') { out.push(T.s); meta.lyricLines++; continue; }
      // A chord line: over the lyric line right under it (one pitch down, same column), else chord-only.
      meta.chordLines++;
      const nx = lines[i + 1], under = nx && nx.col === L.col && kinds[i + 1] === 'ly' && Math.abs((L.y - nx.y) - pitch) < pitch * 0.25 ? nx : null;
      let cols;
      if (under) {
        const U = textOf(under), base = under.x0, sp = 0.278 * under.size;
        const xAt = c => (c < U.s.length ? U.xs[c] : U.end + (c - U.s.length) * sp) - base;
        let lastEnd = -Infinity;
        cols = L.ws.map((nm, j) => {
          const rel = nm.x0 - base, pv = L.ws[j - 1];
          let best = 0, bd = Infinity;
          for (let c = 0; c <= U.s.length + 80; c++) { const d = Math.abs(xAt(c) - rel); if (d < bd - 1e-9) { bd = d; best = c; } }
          // A name the renderer pushed right of the one before (exactly 5 pt past its end, tools/song-sheet.py): its
          // own column is not in the pdf; the nearest one a chart can have is one space after the name before.
          if (bd > 0.006 && pv && Math.abs(nm.x0 - (pv.x1 + 5)) < 0.006) { let c = Math.max(0, lastEnd); while (c < best && xAt(c) > rel + 0.006) c++; best = c; }
          best = Math.max(best, lastEnd);
          lastEnd = best + nm.s.length + 1;
          return { col: best, name: nm.s };
        });
      } else {
        const adv = L.size * 0.552;   // the renderer's chord-only column: Courier's width x 0.92
        let lastEnd = -Infinity;
        cols = L.ws.map((nm, j) => {
          const pv = L.ws[j - 1];
          let c = Math.max(0, Math.round((nm.x0 - L.x0) / adv));
          if (Math.abs(c * adv - (nm.x0 - L.x0)) > 0.006 && pv && Math.abs(nm.x0 - (pv.x1 + 5)) < 0.006) c = Math.max(0, lastEnd);   // pushed, as above
          c = Math.max(c, lastEnd);
          lastEnd = c + nm.s.length + 1;
          return { col: c, name: nm.s };
        });
      }
      out.push(chordLine(cols));
    }
  }
  while (out.length && out[0] === '') out.shift();
  const fix = [];
  for (let i = 0; i < out.length; i++) { if (out[i] === '' && i > 0 && out[i - 1].startsWith('#')) continue; fix.push(out[i]); }
  return { text: fix.join('\n') + '\n', meta };
}

/* ── The sheet check ── */
export async function checkSheet(pdfBytes, opts) {
  const { appPage } = await import('./sim-app-page.mjs');
  const lib = pdfjs();
  const page = appPage(ROOT);
  page.ctx.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: src => lib.getDocument(Object.assign({ verbosity: 0 }, src)) };
  page.ctx.loadScriptOnce = () => Promise.resolve();
  page.ctx.__pdf = new Uint8Array(pdfBytes);
  page.ctx.__id = opts.card;
  page.ctx.__act = opts.activity ? J(opts.activity) : '';
  page.ctx.__track = opts.track ? J(opts.track) : '';
  return page.run(`(async () => {
    if(__track){ const t = JSON.parse(__track); SNIPPET_TRACKS[t.key] = t.track; }
    if(__act){ const a = JSON.parse(__act); const i = CLASS_ACTIVITIES.findIndex(x => x.id === a.id); if(i >= 0) CLASS_ACTIVITIES.splice(i, 1, a); else CLASS_ACTIVITIES.push(a); }
    const raw = CLASS_ACTIVITIES.find(x => x.id === __id);
    if(!raw) return { error: 'no card ' + __id };
    if(!raw.card || !(raw.card.sheet || (raw.card.otherViews && raw.card.otherViews.lyrics))) return { error: __id + ' has no lyric sheet' };
    const view = (a, mode) => { if(!a.card.sheet) caCardViewModes[a.id] = 'lyrics'; caChordModes[a.id] = mode; try { return caView(a); } finally { delete caChordModes[a.id]; } };
    const modes = ['full'].concat(raw.chordVersions && raw.chordVersions.power ? ['power'] : []);
    const out = [];
    for(const mode of modes){
      const v = view(raw, mode), L = pcLayout(v);
      const model = await pcSheetRead(async () => ({ data: __pdf.slice() }), v.card.sheetColumns === 1);
      const fit = pcSheetFits(v.card, L, model);
      const al = fit.loose ? fit.map : pcSheetAlign(L, model);
      const changes = pcSheetChanges(L).ch.length;
      out.push({ mode, loose: fit.loose, ok: fit.ok && (!fit.loose || !al.unlit.length), fits: fit.ok, why: fit.loose ? al.why : (fit.ok ? '' : 'the sheet has ' + model.toks.length + ' chord names, the card ' + changes + ' changes (one name per change), or a name is not its chord'),
        names: model.toks.length, changes, unlit: fit.loose ? al.unlit.length : 0, folded: al.folded || 0, cycled: al.cycled || 0 });
    }
    return { modes: out };
  })()`);
}

/* ── Masking cases on a made-up chart (no real lyrics) ── */
export function maskCases() {
  const chart = [
    '# made-up chart for the masking cases',
    '@Verse',
    '!G        C          D',
    'Walk the shit road, the class goes home',
    '!Em           C',
    'Damn the rain, goddamn the wind',
    '!G     D',
    'God damn it all, cono de pino',
    '@Coro',
    '!Am          E',
    'Qué pendejo, coño, la puta calle',
    '!C      G',
    'Pass the fucking ball, assume the bitch is late',
  ].join('\n');
  const r = maskChart(chart);
  const kept = ['Damn', 'goddamn', 'God', 'damn', 'class', 'cono', 'assume'];
  const outWords = r.text.split(/[^\p{L}\p{M}]+/u);
  const rows = [];
  const want = ['shit', 'pendejo', 'coño', 'puta', 'fucking', 'bitch'];
  rows.push({ ok: J(r.masked.map(x => x.word)) === J(want), line: `masked ${r.masked.length}: ${r.masked.map(x => x.word.length + ' letters, line ' + x.line).join('; ')} (want ${want.length})` });
  const keptHits = kept.map(w => outWords.includes(w));
  rows.push({ ok: keptHits.every(Boolean), line: `kept ${keptHits.filter(Boolean).length} of ${kept.length} that must stay (damn, goddamn, god damn, the look-alikes class, cono, assume)` });
  // Each chord still sits over the same word after the masking.
  const before = parseChart(chart), after = parseChart(r.text);
  const wordAt = (row, col) => { const w = wordsOf(row.lyric).find(x => col >= x.s && col < x.e); return w ? w.w : null; };
  let same = 0;
  before.chords.forEach((c, k) => {
    const a = after.chords[k], wb = wordAt(before.rows[c.row], c.col), wa = wordAt(after.rows[a.row], a.col);
    if (a.name === c.name && (wb === wa || (wa === '***' || wa === '***,') && cussApi().mask(wb.replace(/[^\p{L}]/gu, '')).words.length)) same++;
  });
  rows.push({ ok: same === before.chords.length, line: `${same} of ${before.chords.length} chord names over the same word after masking` });
  const flags = maskFlags(r.masked);
  rows.push({ ok: flags.length === want.length && flags.every(f => f.owner === 'first-pass' && f.evidence.line > 0), line: `${flags.length} cuss-masked flags, each with its line` });
  return rows;
}

/* ── CLI ── */
async function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = name => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : null; };
  if (cmd === 'validate') {
    const r = validateChart(readFileSync(rest[0], 'utf8'));
    console.log(`song-chart: ${r.sections} sections, ${r.chordLines} chord lines, ${r.lyricLines} lyric lines, ${r.chords} chord names`);
    r.errors.forEach(e => console.log('  ✗ ' + e));
    r.warnings.forEach(w => console.log('  ⚠ ' + w));
    process.exit(r.errors.length ? 1 : 0);
  }
  if (cmd === 'mask') {
    const r = maskChart(readFileSync(rest[0], 'utf8'));
    writeFileSync(rest[1], r.text);
    if (opt('--flags')) writeFileSync(opt('--flags'), J(maskFlags(r.masked), null, 1) + '\n');
    console.log(`song-chart: ${r.masked.length} word${r.masked.length === 1 ? '' : 's'} masked${r.masked.length ? ' (lines ' + [...new Set(r.masked.map(x => x.line))].join(', ') + ')' : ''} → ${rest[1]}`);
    return;
  }
  if (cmd === 'from-pdf') {
    const r = await pdfToChart(readFileSync(rest[0]));
    if (r.refused) { console.log(`song-chart: ${rest[0]}: ${r.refused} (${r.pages} page${r.pages === 1 ? '' : 's'}, no text)`); process.exit(2); }
    writeFileSync(rest[1], r.text);
    const m = r.meta;
    console.log(`song-chart: ${rest[0]} → ${rest[1]}: ${m.pages} page${m.pages === 1 ? '' : 's'}, ${m.heads} sections, ${m.chordLines} chord lines, ${m.lyricLines} lyric lines, ${m.gaps} gaps, ${m.header} header lines as comments`);
    const v = validateChart(r.text);
    v.errors.forEach(e => console.log('  ✗ ' + e));
    process.exit(v.errors.length ? 1 : 0);
  }
  if (cmd === 'check-sheet') {
    const act = opt('--activity') ? JSON.parse(readFileSync(opt('--activity'), 'utf8')) : null;
    const track = opt('--track') ? JSON.parse(readFileSync(opt('--track'), 'utf8')) : null;
    const card = opt('--card') || (act && act.id);
    const r = await checkSheet(readFileSync(rest[0]), { card, activity: act, track });
    if (r.error) { console.log('song-chart: ✗ ' + r.error); process.exit(1); }
    let bad = 0;
    for (const m of r.modes) {
      if (!m.ok) bad++;
      console.log(`  ${m.ok ? '✓' : '✗'} ${card} ${m.mode}: ${m.names} chord names, ${m.changes} changes, ${m.loose ? 'loose read' : 'one name per change'} ${m.fits ? 'follows' : 'does NOT follow: ' + m.why}${m.loose ? `, ${m.unlit} never lit, folded ${m.folded}, cycled ${m.cycled}` : ''}`);
    }
    console.log(`song-chart: the sheet ${bad ? 'does NOT follow' : 'follows'} ${card}`);
    process.exit(bad ? 1 : 0);
  }
  if (cmd === 'mask-cases') {
    const rows = maskCases();
    rows.forEach(r => console.log(`  ${r.ok ? '✓' : '✗'} ${r.line}`));
    const f = rows.filter(r => !r.ok).length;
    console.log(`song-chart mask-cases: ${rows.length} cases, ${f} failed`);
    process.exit(f ? 1 : 0);
  }
  console.log('usage: node tools/song-chart.mjs validate|mask|from-pdf|check-sheet|mask-cases … (see the header)');
  process.exit(2);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
