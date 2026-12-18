#!/usr/bin/env node
/* fv-clip.mjs — one command makes a Fretboard Animator video of any chord change, ready for a slide (2026-12-17,
   WORK-ORDER-chord-clip-maker.md). A developer tool: nothing a student loads changes.

     node tools/fv-clip.mjs --chords "Em Am Em" --bars 2 --strum quarters --bpm 70 --out <folder>
     node tools/fv-clip.mjs --list               the chord names it can use (and why the others are refused)
     node tools/fv-clip.mjs selftest             the plan, the chord table, the patches, the refusals (no Chrome)
     node tools/fv-clip.mjs selftest --browser   also one real 4-bar clip, end to end

   The picture is the live view at ?fv= recorded by its own teacher Save video (fvVideoSave(), 1280x720); the sound is
   strums built from the site's recorded notes (audio/guitar-note-*.mp3). The tool's own server serves this checkout
   with two files changed IN MEMORY (class-activities.js + one made-up card 'ca-fvclip', app/snippets.js + one
   made-up track 'fv-clip') and answers the made-up audio's path; no file under the checkout is written. Flags,
   chords, timing and limits: tools/fv-clip/README.md. Exit 0 only when the MP4 passed the file checks
   (tools/fv-clip/verify.mjs); 1 when a check or the run failed; 2 when a request is refused or it cannot run. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from './fv-clip/plan.mjs';
import { ROOT, makeClip } from './fv-clip/make.mjs';

const args = process.argv.slice(2);
const has = (n) => args.includes('--' + n);
const opt = (n, d) => { const a = args.find((x) => x.startsWith('--' + n + '=')); if (a) return a.slice(n.length + 3); const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] != null && !args[i + 1].startsWith('--') ? args[i + 1] : d; };

function listChords() {
  const table = P.chordTable(P.chordLibrary(ROOT), P.sampleFiles(ROOT), ROOT);
  const lib = table.filter((c) => !c.power), pw = table.filter((c) => c.power);
  const ok = table.filter((c) => c.usable);
  console.log(`Usable: ${ok.length} of ${table.length} (${lib.filter((c) => c.usable).length} of ${lib.length} library shapes, ${pw.filter((c) => c.usable).length} of ${pw.length} power chords)`);
  console.log('  ' + ok.map((c) => c.name).join(' '));   /* one line of names: deck.py's usable_clip_chords() reads it */
  console.log('Power chords alone (string + root fret; a clip places its power chords together, as the play-along builder does):');
  console.log('  ' + pw.filter((c) => c.usable).map((c) => `${c.name} ${c.where}`).join(', '));
  const no = table.filter((x) => !x.usable);
  console.log(no.length ? 'Refused:' : 'Refused: none');
  for (const c of table.filter((x) => !x.usable)) console.log(`  ${c.name.padEnd(5)} ${c.why}`);
}

export function optionsFromArgs() {
  return {
    chords: opt('chords', ''), bars: +opt('bars', '2'), strum: opt('strum', 'quarters'), bpm: +opt('bpm', String(P.BPM_DEFAULT)),
    loops: +opt('loops', '2'), countIn: opt('count-in', null) == null ? null : +opt('count-in'), click: !has('no-click'),
    title: opt('title', ''), titleEs: opt('title-es', ''), lang: opt('lang', 'en') === 'es' ? 'es' : 'en', out: opt('out', ''),
    still: has('still'), gif: has('gif'), chrome: opt('chrome', ''), keepTemp: has('keep-temp'), framesDir: opt('frames', ''),
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    if (args[0] === 'selftest') { const { selftest } = await import('./fv-clip/selftest.mjs'); process.exitCode = await selftest({ browser: has('browser'), chrome: opt('chrome', '') }); }
    else if (has('list')) listChords();
    else if (has('help') || !args.length) console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n\/\* ?/, ''));
    else {
      const o = optionsFromArgs();
      if (!o.out) throw new P.Refusal('fv-clip: --out <folder> is needed (outside the checkout)');
      if (!Number.isInteger(o.bars) || o.bars < 1) throw new P.Refusal('fv-clip: --bars must be a whole number, 1 or more');
      const r = await makeClip(o);
      process.exitCode = r.ok ? 0 : 1;
    }
  } catch (e) {
    console.error(e instanceof P.Refusal ? e.message : `fv-clip: ✗ ${e && e.stack || e}`);
    process.exitCode = e instanceof P.Refusal ? 2 : 1;
  }
}
