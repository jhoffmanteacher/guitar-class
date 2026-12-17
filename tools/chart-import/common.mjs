/* chart-import/common.mjs — what the Ultimate Guitar and Songsterr halves share: the capture's pieces and checksum,
   section names in the house style, chord names (respelling, transposing). No network, no lyric text. */
import { CHORD_RE, NC, ROOT } from '../song-chart.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, sep, join } from 'node:path';

export { CHORD_RE, NC, ROOT };
export class Refusal extends Error {}

/* ── The capture: lines, cut into pieces of at most 900 characters counting each newline as 2 (a browser tool may
   show "\n" escaped). Piece 0 starts with "P <pieces> <length> <fnv1a hex>". The extractors carry their own copy. */
export const PIECE = 900;
export function fnv(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16);
}
export function pack(lines) {
  const text = lines.join('\n'), P = [];
  let cur = [], n = 30;
  for (const l of lines) {
    if (cur.length && n + l.length + 2 > PIECE) { P.push(cur.join('\n')); cur = []; n = 0; }
    cur.push(l); n += l.length + 2;
  }
  P.push(cur.join('\n'));
  P[0] = `P ${P.length} ${text.length} ${fnv(text)}\n` + P[0];
  return P;
}
/* A saved capture (the pieces in order, each on its own lines) → its lines, or a Refusal. Blank lines and trailing
   spaces are dropped; a line saved with its JSON quotes is unquoted. */
export function unpack(file) {
  let lines = String(file).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, ''));
  lines = lines.map(l => (/^".*"$/.test(l) ? JSON.parse(l) : l)).flatMap(l => l.split('\n')).filter(l => l !== '');
  if (lines.length && lines[0].startsWith('ERR')) throw new Refusal(`the extractor said: ${lines[0].slice(0, 80)}`);
  const m = (lines[0] || '').match(/^P (\d+) (\d+) ([0-9a-f]+)$/);
  if (!m) throw new Refusal('the capture does not start with its "P <pieces> <length> <checksum>" line (piece 0 first)');
  const body = lines.slice(1), text = body.join('\n');
  if (text.length !== +m[2]) throw new Refusal(`the capture is ${text.length < +m[2] ? 'short' : 'long'}: ${text.length} of ${m[2]} characters in ${m[1]} pieces (a piece is missing, doubled or cut: save every piece, in order)`);
  if (fnv(text) !== m[3]) throw new Refusal(`the capture's checksum is ${fnv(text)}, not ${m[3]} (a piece was changed or saved out of order)`);
  return body;
}

/* ── Section names: "[Verse]" twice → "Verse 1", "Verse 2"; a number the page gave is kept; a name seen once stays
   as it is. Numbering counts every section with the same name, numbered or not. */
export const baseName = n => n.replace(/\s*\d+$/, '').trim().toLowerCase();
export function cleanHead(n) { return String(n).replace(/[:\s]+$/, '').replace(/\s+/g, ' ').replace(/^\s+/, '') || 'Part'; }
export function houseNames(raw) {
  const count = {}, seen = {};
  raw.forEach(n => { count[baseName(n)] = (count[baseName(n)] || 0) + 1; });
  return raw.map(n => {
    const b = baseName(n); seen[b] = (seen[b] || 0) + 1;
    return /\d$/.test(n) || count[b] < 2 ? n : `${n} ${seen[b]}`;
  });
}

/* ── Chord names ── */
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/* No key known: the usual spellings. */
export const PLAIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function parseName(name) {
  const m = String(name).match(/^([A-G])(#|b)?(.*?)(?:\/([A-G])(#|b)?)?$/);
  if (!m) return null;
  const pc = (l, a) => (PC[l] + (a === '#' ? 1 : a === 'b' ? 11 : 0)) % 12;
  return { root: pc(m[1], m[2]), rest: m[3], bass: m[4] ? pc(m[4], m[5]) : null };
}
/* The spelling table for a key ("Em", "Bb"; "" → PLAIN), moved up `shift` semitones (a capo). */
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1]), FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]);
export function spelling(key, shift = 0) {
  const p = parseName(String(key || '').trim());
  if (!p) return PLAIN;
  const pc = (p.root + shift) % 12;
  return (/^m(?!aj)/.test(p.rest) ? FLAT_MINOR : FLAT_MAJOR).has(pc) ? FLAT : SHARP;
}
export function transpose(name, semis, table) {
  if (name === NC) return name;
  const p = parseName(name);
  if (!p) return name;
  const s = x => table[(x + semis + 120) % 12];
  return s(p.root) + p.rest + (p.bass == null ? '' : '/' + s(p.bass));
}
export const spellPc = (pc, table = PLAIN) => table[((pc % 12) + 12) % 12];

/* A page's chord name → { name, how } after the known respellings ("Emin" passes the sheet reader but is written
   "Em" here), or null when the sheet reader still refuses it (never invented). */
const STEPS = [
  ['lower-case root', s => s.replace(/^([a-h])/, c => c.toUpperCase())],
  ['German H is B', s => s.replace(/^H/, 'B').replace(/\/H$/, '/B')],
  ['trailing * dropped', s => s.replace(/\*+$/, '')],
  ['min is m', s => s.replace(/^([A-G][#b]?)min(?!or)/, '$1m')],
  ['maj alone is major', s => s.replace(/^([A-G][#b]?)maj$/, '$1')],
  ['M7 is maj7', s => s.replace(/^([A-G][#b]?)M(?=\d)/, '$1maj')],
  ['- is m', s => s.replace(/^([A-G][#b]?)-/, '$1m')],
];
export function respell(name) {
  if (name === NC) return { name, how: [] };
  let s = name; const how = [];
  const tryParens = () => {
    if (!/\(.*\)/.test(s)) return false;
    const open = s.replace(/[()]/g, '');
    if (CHORD_RE.test(open)) { s = open; how.push('brackets opened'); return true; }
    s = s.replace(/\(.*\)/, ''); how.push('bracketed part dropped');
    return CHORD_RE.test(s);
  };
  for (const [what, f] of STEPS) {
    const t = f(s);
    if (t !== s) { s = t; how.push(what); }
  }
  return CHORD_RE.test(s) || tryParens() ? { name: s, how } : null;
}

/* ── Writing the output folder (never inside the checkout: chords of a real song are working files). ── */
export function outDir(dir) {
  const d = resolve(dir);
  if (d === ROOT || d.startsWith(ROOT + sep)) throw new Refusal(`--out ${dir} is inside the checkout: use /tmp/chart-import/<slug>/`);
  return d;
}
export function writeOut(dir, files) {
  const d = outDir(dir);
  mkdirSync(d, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(d, name), text);
  return d;
}
export const today = () => new Date().toISOString().slice(0, 10);
