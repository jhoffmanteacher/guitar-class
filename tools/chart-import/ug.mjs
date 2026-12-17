/* chart-import/ug.mjs — an Ultimate Guitar capture (ug-extract.js) → chart.txt, IMPORT.md, import.json.
   The capture has four line kinds after its H line: "[Name]" (optional " {xN}"), "!tokens" (optional " {xN}"), "~".
   Any other line is refused by number, never printed (it could be words). */
import { validateChart } from '../song-chart.mjs';
import { NC, Refusal, unpack, houseNames, cleanHead, respell, transpose, spelling } from './common.mjs';

/* The score's thresholds (README "Score"): fewer than MIN_SECTIONS heads, or more than MAX_PER_LINE chord names a
   chord line on average (one chord a beat: the riff-level Official view), says "try the next version". */
export const MIN_SECTIONS = 3, MAX_PER_LINE = 8;

export function parseUgCapture(file) {
  const lines = unpack(file);
  const H = (lines[0] || '').match(/^H (.*)$/);
  if (!H) throw new Refusal('the capture has no H line after its P line');
  const f = H[1].split(' | '), get = p => (f.find(x => x.startsWith(p + ' ')) || '').slice(p.length + 1).trim();
  const tv = (f[2] || '').match(/^(.*) v(\S*)$/) || [];
  const head = { song: f[0] || '', artist: f[1] || '', type: tv[1] || '', version: tv[2] || '', votes: +get('votes') || 0,
    key: get('key'), tuning: get('tuning'), capo: +get('capo') || 0 };
  const body = lines.slice(1).map((t, k) => {
    let m = t.match(/^\[([^\]]+)\](?: \{x(\d+)\})?$/);
    if (m) return { kind: 'head', name: cleanHead(m[1]), rep: +m[2] || 1 };
    m = t.match(/^!(.*?)(?: ?\{x(\d+)\})?$/);
    if (m && m[1].split(' ').every(w => w.length <= 15)) return { kind: 'chords', tokens: m[1].split(' ').filter(w => w && w !== '|'), rep: +m[2] || 1 };
    if (t === '~') return { kind: 'spacer' };
    throw new Refusal(`capture line ${k + 3} is not one of the four line kinds (a section head, a chord line, "~"): refused, nothing written`);
  });
  return { head, body };
}

export function convertUg(file, { date, sounding = false } = {}) {
  const { head, body } = parseUgCapture(file);
  const notes = { respelled: {}, expanded: [], unreadable: [], empty: [] };
  const secs = [];
  let cur = null, spacers = 0;
  const hasHeads = body.some(b => b.kind === 'head');
  for (const b of body) {
    if (b.kind === 'spacer') { spacers++; continue; }
    if (b.kind === 'head') { cur = { raw: b.name, rep: b.rep, lines: [] }; secs.push(cur); continue; }
    if (!cur) { cur = { raw: hasHeads ? 'Intro' : 'Song', rep: 1, lines: [], pre: true }; secs.push(cur); }
    if (!b.tokens.length) {
      const last = cur.lines[cur.lines.length - 1];
      if (last) last.rep *= b.rep;
      continue;
    }
    cur.lines.push({ tokens: b.tokens, rep: b.rep });
  }
  /* Chords before the first head join an "[Intro]" head that comes first. */
  if (secs[0] && secs[0].pre && secs[1] && /^intro$/i.test(secs[1].raw)) { secs[1].lines.unshift(...secs[0].lines); secs.shift(); }
  const names = houseNames(secs.map(s => s.raw));
  const capo = head.capo, table = spelling(head.key, capo);
  const nameOf = (tok) => {
    if (/^n\.?c\.?$/i.test(tok)) return NC;
    const r = respell(tok);
    if (!r) return null;
    if (r.how.length) notes.respelled[`${tok} → ${r.name}`] = (notes.respelled[`${tok} → ${r.name}`] || 0) + 1;
    return capo && sounding ? transpose(r.name, capo, table) : r.name;
  };
  const out = [`# From Ultimate Guitar: ${head.type} version ${head.version}, ${head.votes} votes, read ${date}. Chords and sections only.`,
    `# "${head.song}" - ${head.artist}`];
  if (head.key) out.push(`# Key on the page: ${head.key}`);
  if (head.tuning) out.push(`# Tuning: ${head.tuning}`);
  const sample = secs.flatMap(s => s.lines.flatMap(l => l.tokens)).map(t => respell(t)).find(r => r && r.name !== NC);
  const capoLine = !capo ? '' : sounding
    ? `Capo ${capo}: the names are transposed up ${capo} to what the record sounds (--sounding).`
    : `Capo ${capo}: the names are the shapes as written; they sound ${capo} semitone${capo > 1 ? 's' : ''} higher${sample ? ` (${sample.name} sounds as ${transpose(sample.name, capo, table)})` : ''}.`;
  if (capo) out.push('# ' + capoLine);
  let chordLines = 0, nChords = 0;
  const distinct = new Set();
  secs.forEach((s, i) => {
    out.push('', '@' + names[i]);
    if (!s.lines.length) { out.push('# no chords on the page for this part'); notes.empty.push(names[i]); return; }
    const one = [];
    for (const l of s.lines) {
      const got = [], bad = [];
      for (const t of l.tokens) { const n = nameOf(t); if (n) got.push(n); else bad.push(t.replace(/[^\w#+/()*°ø.?-]/g, '')); }
      bad.forEach(b => { notes.unreadable.push(`${b} (${names[i]})`); });
      const text = got.length ? '!' + got.join(' ') : null;
      for (let r = 0; r < l.rep; r++) { bad.forEach(b => one.push(`# unreadable chord: ${b}`)); if (text) one.push(text); }
      if (l.rep > 1) notes.expanded.push(`${names[i]}: the line "${got.join(' ')}" written ${l.rep} times`);
    }
    for (let r = 0; r < s.rep; r++) out.push(...one);
    if (s.rep > 1) notes.expanded.push(`${names[i]}: the whole part written ${s.rep} times`);
  });
  const chart = out.join('\n') + '\n';
  for (const t of chart.split('\n')) if (t.startsWith('!')) { chordLines++; for (const n of t.slice(1).split(' ')) { nChords++; if (n !== NC) distinct.add(n); } }
  const perLine = chordLines ? Math.round((nChords / chordLines) * 10) / 10 : 0;
  const why = [];
  if (!hasHeads) why.push('the page has no section heads');
  if (secs.length < MIN_SECTIONS) why.push(`${secs.length} section${secs.length === 1 ? '' : 's'} (fewer than ${MIN_SECTIONS})`);
  if (perLine > MAX_PER_LINE) why.push(`${perLine} chords a line (over ${MAX_PER_LINE}: a riff-level view)`);
  const score = { sections: secs.length, chordLines, distinct: distinct.size, unreadable: notes.unreadable.length, hasHeads,
    chordsPerLine: perLine, lyricLinesSkipped: spacers, verdict: why.length ? 'try-next' : 'use', why };
  const v = validateChart(chart);
  const exit = v.errors.length || notes.unreadable.length ? 1 : 0;
  const md = ['# Chart import: Ultimate Guitar', '',
    `"${head.song}" - ${head.artist}: ${head.type} version ${head.version}, ${head.votes} votes, read ${date}. Chords and sections only (no words).`, '',
    `**Verdict: ${score.verdict}**${why.length ? ` (${why.join('; ')}: open the next version)` : ''}. ${score.sections} sections, ${chordLines} chord lines, ${distinct.size} distinct chords (${[...distinct].join(' ')}), ${perLine} chords a line, ${score.unreadable} unreadable.`];
  if (capo) md.push('', capoLine);
  if (head.tuning && !/^E A D G B E$/i.test(head.tuning)) md.push('', `Tuning on the page: ${head.tuning} (not standard).`);
  const list = (t, a) => { if (a.length) md.push('', `## ${t}`, ...a.map(x => `- ${x}`)); };
  list('Unreadable chords (fix by hand in chart.txt; the tool never invents one)', notes.unreadable);
  list('Names respelled', Object.entries(notes.respelled).map(([k, n]) => `${k}${n > 1 ? ` (${n} times)` : ''}`));
  list('Repeats written out', notes.expanded);
  list('Parts with no chords on the page (probably "same as before": check)', notes.empty);
  list('validate errors', v.errors);
  const json = { source: 'ultimate-guitar', date, song: head.song, artist: head.artist, type: head.type, version: head.version,
    votes: head.votes, key: head.key, tuning: head.tuning, capo, sounding: !!(capo && sounding), score,
    sectionNames: names, respelled: notes.respelled, expanded: notes.expanded, unreadable: notes.unreadable,
    emptyParts: notes.empty, validate: { errors: v.errors, warnings: v.warnings.length } };
  return { chart, md: md.join('\n') + '\n', json, exit, score, errors: v.errors };
}
