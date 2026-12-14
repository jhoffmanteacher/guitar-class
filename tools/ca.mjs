#!/usr/bin/env node
/* tools/ca.mjs — print ONE class activity from class-activities.js, so a session reads ~3k tokens instead of paging a
   14,000-line file (2026-12-14). Read-only.
     node tools/ca.mjs ca-62          that entry's lines, numbered as in the file (for Read offset / Edit)
     node tools/ca.mjs ca-62 ca-89    several
     node tools/ca.mjs --list         one line per activity: id, first line, last line, title
   An entry is a top-level `  {` … `  },` block of window.CLASS_ACTIVITIES (2-space indent). */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const lines = readFileSync(join(ROOT, 'class-activities.js'), 'utf8').split('\n');

function entries() {
  const start = lines.findIndex(l => /^window\.CLASS_ACTIVITIES\s*=\s*\[/.test(l));
  if (start < 0) throw new Error('window.CLASS_ACTIVITIES = [ not found');
  const out = [];
  let open = -1;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^\];?\s*$/.test(l)) break;
    if (open < 0 && /^  \{\s*(\/\/.*)?$/.test(l)) open = i;
    else if (open >= 0 && /^  \},?\s*(\/\/.*)?$/.test(l)) {
      const body = lines.slice(open, i + 1);
      const id = body.map(b => /^    id:\s*'(ca-\d+)'/.exec(b)).find(Boolean)?.[1] || '?';
      const title = body.map(b => /^    title:\s*'((?:[^'\\]|\\.)*)'/.exec(b)).find(Boolean)?.[1] || '';
      out.push({ id, from: open + 1, to: i + 1, title });
      open = -1;
    }
  }
  return out;
}

const args = process.argv.slice(2);
const all = entries();
if (!args.length) { console.log('usage: node tools/ca.mjs ca-62 [ca-89 …] | --list'); process.exit(1); }
if (args.includes('--list')) {
  for (const e of all) console.log(`${e.id.padEnd(6)} ${String(e.from).padStart(6)}-${String(e.to).padEnd(6)} ${e.title}`);
  console.log(`${all.length} activities`);
  process.exit(0);
}
let missing = 0;
for (const id of args) {
  const e = all.find(x => x.id === id);
  if (!e) { console.log(`${id}: not found (node tools/ca.mjs --list)`); missing++; continue; }
  console.log(`── ${e.id} (class-activities.js lines ${e.from}-${e.to}) ──`);
  for (let i = e.from; i <= e.to; i++) console.log(`${String(i).padStart(6)}\t${lines[i - 1]}`);
}
process.exit(missing ? 1 : 0);
