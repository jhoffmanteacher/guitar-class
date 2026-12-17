#!/usr/bin/env node
/* chart-import.mjs — a chord chart from an Ultimate Guitar or Songsterr page, by code (work order "chart importer",
   2026-12-17). The cloud cannot reach either site, so this is two halves: a script the thread pastes into its browser
   tool on the page (tools/chart-import/ug-extract.js, songsterr-extract.js) and this command, which turns the saved
   capture into the house chart.txt (tools/song-chart.mjs) plus IMPORT.md and import.json. It never fetches.

     node tools/chart-import.mjs ug <capture.txt> --out <dir> [--sounding] [--date YYYY-MM-DD]
     node tools/chart-import.mjs selftest

   No lyric ever reaches a capture, an output or a log: the extractors drop words inside the page, and this side
   refuses a capture line that is not one of its line kinds (by number, never printing it). Working folders are
   /tmp/chart-import/<slug>/, never the checkout. The whole run: tools/chart-import/README.md.
   Exit: 0 done; 1 written but needs a hand fix (an unreadable chord, a validate error); 2 usage or refused. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Refusal, writeOut, today } from './chart-import/common.mjs';
import { convertUg } from './chart-import/ug.mjs';

function write(dir, r) {
  const d = writeOut(dir, { 'chart.txt': r.chart, 'IMPORT.md': r.md, 'import.json': JSON.stringify(r.json, null, 2) + '\n' });
  return d;
}

export async function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
  const date = opt('--date') || today();
  try {
    if (cmd === 'selftest') return (await import('./chart-import/selftest.mjs')).run();
    if (cmd === 'ug') {
      if (!rest[0] || !opt('--out')) throw new Refusal('usage: ug <capture.txt> --out <dir>');
      const r = convertUg(readFileSync(rest[0], 'utf8'), { date, sounding: rest.includes('--sounding') });
      const d = write(opt('--out'), r), s = r.score;
      console.log(`chart-import ug: ${s.sections} sections, ${s.chordLines} chord lines, ${s.distinct} distinct chords, ${s.chordsPerLine} a line, ${s.unreadable} unreadable`);
      console.log(`  verdict: ${s.verdict}${s.why.length ? ' (' + s.why.join('; ') + ')' : ''}`);
      r.errors.forEach(e => console.log('  ✗ validate: ' + e));
      console.log(`  wrote ${d}/chart.txt, IMPORT.md, import.json${r.exit ? ' — fix by hand (IMPORT.md lists what)' : ''}`);
      return r.exit;
    }
    throw new Refusal('usage: node tools/chart-import.mjs ug|selftest … (see the header)');
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    console.log('chart-import: ✗ ' + e.message);
    return 2;
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await main(process.argv.slice(2));
