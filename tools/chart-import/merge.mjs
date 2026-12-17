/* chart-import/merge.mjs — Songsterr's parts and bar counts with Ultimate Guitar's chord names, and the list of parts
   the Ultimate Guitar chart leaves out (the useful output: each one cost a first-pass round on 2026-12-17).

   Matching a tab part to a chart section: first by name (the k-th "Verse" of the tab to the k-th "Verse" of the chart,
   numbers ignored), then, for the parts left, by chord sequence: the roots of the part's changes, cut to their shortest
   repeating unit, equal to a chart section's (so "Refrain" E-A-E-A finds "Interlude" E-A), taking only chart sections
   that sit between the neighbouring matched ones, in order. Names: where a tab change and the chart's next chord share
   a root, the chart's name (Em7 over Em); where not, the tab's, listed as a disagreement. Names follow the chart's
   convention: with a capo and no --sounding there, the tab's names are moved down to shapes.
   First the tab is named again from its capture (kept in the songsterr import.json) with the candidates restricted
   to the chart's distinct chords at the sounding pitch: the robust path, since a strummed tab's notes fit several
   chords and the chart says which ones the song uses. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseChart, validateChart } from '../song-chart.mjs';
import { NC, Refusal, baseName, parseName, transpose, spelling } from './common.mjs';
import { chartFromLayout, convertSongsterr, vocabOf } from './songsterr.mjs';

const changes = names => names.filter((n, i) => n !== NC && n !== names[i - 1]);
const rootsOf = (names, shift) => changes(names).map(n => { const p = parseName(n); return p ? (p.root + shift + 12) % 12 : -1; });
function period(a) {
  for (let p = 1; p <= a.length; p++) if (a.every((x, i) => x === a[i % p])) return a.slice(0, p).join(',');
  return '';
}

export function mergeImports({ ugChart, ugJson, ssJson, date }) {
  if (ugJson.source !== 'ultimate-guitar' || ssJson.source !== 'songsterr') throw new Refusal('merge needs an Ultimate Guitar folder (--ug) and a Songsterr folder (--songsterr)');
  const shift = ugJson.capo && !ugJson.sounding ? ugJson.capo : 0;
  const table = spelling(ugJson.key);
  const vocab = vocabOf(ugChart, shift, ugJson.key);
  let renamed = null;
  if (ssJson.capture && vocab.length) { renamed = convertSongsterr(ssJson.capture, { date, vocab }).json; ssJson = { ...ssJson, layout: renamed.layout }; }
  const ug = parseChart(ugChart).sections.map((s, i) => {
    const names = s.rows.flatMap(r => r.chords.map(c => c.name));
    return { i, name: s.name, base: baseName(s.name), names, roots: rootsOf(names, shift) };
  });
  const ss = ssJson.layout.map(p => ({ ...p, base: baseName(p.section), names: p.chords.map(c => c.name) }));
  ss.forEach(p => { p.roots = rootsOf(p.names, 0); });
  /* Pass 1: by name, k-th to k-th. */
  const used = new Set(), seen = {};
  for (const p of ss) {
    seen[p.base] = (seen[p.base] || 0) + 1;
    const same = ug.filter(u => u.base === p.base);
    const u = same[seen[p.base] - 1];
    if (u && !used.has(u.i)) { p.ug = u; used.add(u.i); }
  }
  /* Pass 2: by chord sequence, in order between the neighbouring matches. */
  ss.forEach((p, k) => {
    if (p.ug || !p.roots.length) return;
    const lo = Math.max(-1, ...ss.slice(0, k).filter(q => q.ug).map(q => q.ug.i));
    const nextM = ss.slice(k + 1).find(q => q.ug), hi = nextM ? nextM.ug.i : ug.length;
    const u = ug.find(x => !used.has(x.i) && x.i > lo && x.i < hi && x.roots.length && period(x.roots) === period(p.roots));
    if (u) { p.ug = u; p.bySeq = true; used.add(u.i); }
  });
  const missing = [], fewer = [], disagree = [], matches = [];
  const span = p => `bars ${p.fromBar}-${p.fromBar + p.bars - 1}, ${p.bars} bars`;
  const names = new Set();
  const layout = ss.map(p => {
    let section = p.ug ? p.ug.name : p.section;
    if (names.has(section)) section += ' (tab)';
    names.add(section);
    if (!p.ug) {
      missing.push(`${p.section}, ${span(p)}: not in the Ultimate Guitar chart`);
      return { section, fromBar: p.fromBar, bars: p.bars, chords: p.chords.map(c => ({ ...c, name: shift ? transpose(c.name, -shift, table) : c.name })) };
    }
    matches.push({ tab: p.section, chart: p.ug.name, by: p.bySeq ? 'chords' : 'name' });
    if (p.ug.roots.length < p.roots.length) fewer.push(`${p.section} (chart: ${p.ug.name}), ${span(p)}: the chart has ${p.ug.roots.length} chord changes, the tab ${p.roots.length}`);
    const seq = changes(p.ug.names);
    let j = 0;
    const chords = p.chords.map(c => {
      if (c.name === NC || !seq.length) return { ...c, name: c.name === NC ? NC : transpose(c.name, -shift, table) };
      const u = seq[j % seq.length], pu = parseName(u), pc = parseName(c.name);
      j++;
      if (pu && pc && (pu.root + shift) % 12 === pc.root) return { ...c, name: u };
      const own = shift ? transpose(c.name, -shift, table) : c.name;
      disagree.push(`bar ${c.bar}: tab plays ${own}, chart says ${u}`);
      return { ...c, name: own };
    });
    return { section, fromBar: p.fromBar, bars: p.bars, chords };
  });
  const chartOnly = ug.filter(u => !used.has(u.i)).map(u => u.name);
  const top = [`# Merged: parts and bars from Songsterr (song ${ssJson.songId}), chord names from Ultimate Guitar (${ugJson.type} version ${ugJson.version}), ${date}. Chords and sections only.`,
    `# "${ugJson.song}" - ${ugJson.artist}`];
  if (ugJson.capo) top.push(`# Capo ${ugJson.capo}: names ${shift ? 'are the shapes, as on the Ultimate Guitar page' : 'are the sounding pitch (--sounding)'}`);
  top.push(`# Hints only (the record decides): ${ssJson.bpm || '?'} BPM, ${ssJson.meter || '?'}, ${ssJson.barsTotal} bars`);
  const chart = chartFromLayout(layout, top);
  const v = validateChart(chart);
  const md = ['# Chart import: merged', '', `Parts and bar counts from Songsterr; chord names from Ultimate Guitar where the two agree on the root. ${date}.`, '',
    renamed ? `The tab's half bars were named from the chart's chords only (${vocab.join(' ')}, sounding pitch): ${renamed.counts.unsure} of ${renamed.counts.namedHalves} unsure (${renamed.counts.unsurePct}%).`
      : 'The tab\'s names are the songsterr run\'s own (its import.json has no capture: run songsterr again to name from the chart\'s chords).', '',
    '## Missing parts (the Ultimate Guitar chart leaves these out, or plays them fewer times)', '',
    ...(missing.length || fewer.length ? [...missing, ...fewer].map(x => `- ${x}`) : ['- none']), '',
    '| Tab part | Chart section | Matched by | First bar | Bars |', '|---|---|---|---|---|',
    ...ss.map(p => `| ${p.section} | ${p.ug ? p.ug.name : '—'} | ${p.ug ? (p.bySeq ? 'chords' : 'name') : '—'} | ${p.fromBar} | ${p.bars} |`)];
  if (chartOnly.length) md.push('', `In the chart but not in the tab: ${chartOnly.join(', ')}`);
  if (disagree.length) md.push('', '## Tab and chart disagree on the root (the tab\'s name kept)', ...disagree.map(x => `- ${x}`));
  if (v.errors.length) md.push('', '## validate errors', ...v.errors.map(e => `- ${e}`));
  const json = { source: 'merge', date, song: ugJson.song, artist: ugJson.artist, capo: ugJson.capo || 0, shapes: !!shift,
    bpm: ssJson.bpm, meter: ssJson.meter, barsTotal: ssJson.barsTotal, renamed: !!renamed, vocab,
    unsure: renamed ? renamed.counts.unsure : null, namedHalves: renamed ? renamed.counts.namedHalves : null, tabUnsure: renamed ? renamed.unsure : null, missing, fewer, chartOnly, disagree, matches, layout,
    validate: { errors: v.errors, warnings: v.warnings.length } };
  return { chart, md: md.join('\n') + '\n', json, exit: v.errors.length ? 1 : 0, missing, fewer, errors: v.errors };
}

export function mergeDirs(ugDir, ssDir, date) {
  const rd = (d, f) => { try { return readFileSync(join(d, f), 'utf8'); } catch { throw new Refusal(`${join(d, f)} is missing (run ug / songsterr into that folder first)`); } };
  return mergeImports({ ugChart: rd(ugDir, 'chart.txt'), ugJson: JSON.parse(rd(ugDir, 'import.json')), ssJson: JSON.parse(rd(ssDir, 'import.json')), date });
}
