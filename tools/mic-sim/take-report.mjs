/* NEW CHANGE UP TEST TAKES, ONE COMMAND, ONE SHORT REPORT (Jonathan, 2026-12-18: fewer tokens each round).

     node tools/mic-sim/take-report.mjs <files or folders ...> [--keep] [--no-checks]

   Give it the .json and .wav files of Jonathan's own takes from #test-takes, under ANY names: a file fetched from the project's library
   loses its name, so each JSON is paired with its WAV by name when the names match, else by the sound (the WAV whose levels fit the looks the
   take saved: cu-takes.mjs alignLooks). It then prints, in about 20 lines:
     - one line a take: what the game said, right / wrong chord / no strum, and whether the replay gives the same verdicts;
     - every change the game got wrong, as "Em>C playing G 3 of 3";
     - the totals for these takes, and the STOP line when the replay reproduces under 90% (then trust no replay number);
     - today's check and the nine-chord expected-notes check on the same takes (cu-chord-checks.mjs; --no-checks leaves it out).
   --keep also files the takes in `Claude outputs/takes-anon` (local-takes-in.mjs, which skips what is already there).

   Only a JSON the test takes page made is read (localTake and testTake true, game cu, no uid, name or email): anything else stops the run
   with exit 2 and nothing kept, so a student's recording never gets in. Never prints a file name. Exit 0 = reported, 1 = reported, but the replay is under 90%, 2 = could not run. */
import { readFileSync, readdirSync, statSync, existsSync, mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { KINDS, loadTakes, score, answerFor, fitOf } from './cu-takes.mjs';
import { readWav } from './replay-takes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const stop = m => { console.error('take-report: ' + m); process.exit(2); };
const flags = args.filter(a => a.startsWith('--')), paths = args.filter(a => !a.startsWith('--'));
flags.forEach(f => { if (!['--keep', '--no-checks'].includes(f)) stop('unknown option ' + f); });
if (!paths.length) stop('give it the take files, or a folder of them');

const files = [];
for (const p of paths.map(x => resolve(x))){
  if (!existsSync(p)) stop('one of the paths does not exist');
  if (statSync(p).isDirectory()) readdirSync(p).forEach(f => files.push(join(p, f))); else files.push(p);
}
const jsons = [...new Set(files.filter(f => /\.json$/i.test(f)))], wavs = [...new Set(files.filter(f => /\.wav$/i.test(f)))];
if (!jsons.length || !wavs.length) stop(`${jsons.length} JSON and ${wavs.length} WAV file(s): a take is one of each`);
const docs = jsons.map(file => {
  let d; try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { stop('a JSON that does not read'); }
  if (!d || d.localTake !== true || d.testTake !== true || d.game !== 'cu' || !KINDS.includes(d.answerKey)) stop('a JSON that is not a Change Up take from the test takes page; nothing read further');
  if ('uid' in d || 'name' in d || 'email' in d) stop('a JSON holding a uid, name or email; nothing read further');
  return { file, d };
});

/* pair: by name, else by the sound */
const free = new Set(wavs), pairs = [], byName = f => basename(f).replace(/\.(json|wav)$/i, '');
for (const x of docs){ const w = [...free].find(f => byName(f) === byName(x.file) || basename(f) === x.d.wav); if (w){ free.delete(w); x.wav = w; x.how = 'name'; } }
for (const x of docs.filter(q => !q.wav)){
  if (!x.d.looks) stop('a take whose files have lost their names and that saved no looks (made before 2026-12-18): give the two files one name');
  const c = [...free].map(w => { const s = readWav(w); return { w, gap: Math.abs(s.x.length / s.sr - x.d.durationSec), s }; }).filter(q => q.gap < 0.05).map(q => ({ w: q.w, fit: fitOf(x.d, q.s) })).sort((a, b) => b.fit.exact - a.fit.exact);
  if (!c.length || c[0].fit.exact < 0.5 || (c[1] && c[1].fit.exact > c[0].fit.exact / 2)) stop('a take whose WAV cannot be told from the others by its sound: give the two files one name');
  free.delete(c[0].w); x.wav = c[0].w; x.how = 'sound'; pairs.push(x);
}
const dir = mkdtempSync(join(tmpdir(), 'gc-take-report-'));
let code = 0;
try {
  docs.sort((a, b) => String(a.d.savedAtLocal).localeCompare(String(b.d.savedAtLocal)));
  docs.forEach(x => { const base = String(x.d.wav || '').replace(/\.wav$/, ''); if (!/^take-cu-[A-Za-z]+-loop\d-\d{8}-\d{6}$/.test(base)) stop('a take without the page\'s own file name inside its JSON'); x.base = base;
    copyFileSync(x.wav, join(dir, base + '.wav')); writeFileSync(join(dir, base + '.json'), JSON.stringify(x.d)); });
  const takes = loadTakes(dir), res = score(takes, 0), order = docs.map(x => takes.findIndex(t => t.d.wav === x.d.wav));
  const word = { right: 'right', wrong: 'wrong chord', miss: 'no strum' }, n = { right: 0, rightN: 0, caught: 0, wrongN: 0 }, bad = {};
  console.log(`Change Up test takes: ${takes.length}${pairs.length ? ` (${pairs.length} paired by their sound)` : ''}${free.size ? `; ${free.size} WAV without a JSON left out` : ''}`);
  for (const i of order){
    const t = takes[i], r = res.takes[i], should = ['ahead', 'behind'].includes(t.d.answerKey) ? 'wrong' : 'right', c = k => r.saved.filter(v => v === k).length;
    t.d.expected.forEach((e, k) => {
      const ans = answerFor(t.d.answerKey, t.loop, e.from, e.to), v = r.saved[k];
      if (should === 'right'){ n.rightN++; if (v === 'right') n.right++; } else { n.wrongN++; if (v !== 'right') n.caught++; }
      const key = `${e.from}>${e.to} playing ${ans.played}${should === 'right' ? ` (${t.d.answerKey})` : ''}`, b = bad[key] || (bad[key] = { n: 0, miss: 0, should, said: {} });
      b.n++; if (should === 'right' ? v !== 'right' : v === 'right'){ b.miss++; b.said[v] = (b.said[v] || 0) + 1; }
    });
    console.log(`  ${t.d.answerKey.padEnd(7)} ${t.loop.join('-').padEnd(11)} should say ${should.padEnd(5)}: said right ${c('right')}, wrong chord ${c('wrong')}, no strum ${c('miss')} of ${r.changes}   replay ${r.reproduced} of ${r.changes}${t.d.chordCheck === 'nine' ? ` (NEW CHECK${t.d.expected.some(e => e.byVote) ? `; ${t.d.expected.filter(e => e.byVote).length} changes it could not judge went to today's` : ''})` : ''}${!t.d.looks ? ' (no looks)' : r.looks && r.looks.used ? '' : ' (LOOKS DO NOT FIT)'}`);
  }
  const nine = takes.filter(t => t.d.chordCheck === 'nine').length;
  if (nine) console.log(nine === takes.length ? 'All judged live by the new nine-chord check.' : `MIXED: ${nine} judged live by the new check, ${takes.length - nine} by the old vote: the totals below add both. Run each kind on its own.`);
  const list = should => Object.entries(bad).filter(([, b]) => b.should === should && b.miss).sort((a, b) => b[1].miss / b[1].n - a[1].miss / a[1].n || b[1].n - a[1].n);
  const pc = (a, b) => `${a} of ${b}${b ? ` (${Math.round(100 * a / b)}%)` : ''}`;
  console.log(`Right chords said right: ${pc(n.right, n.rightN)}`);
  list('right').forEach(([k, b]) => console.log(`  ${k}: ${Object.entries(b.said).map(([v, q]) => `${word[v]} ${q}`).join(', ')} of ${b.n}`));
  console.log(`Wrong chords caught: ${pc(n.caught, n.wrongN)}${n.wrongN ? '; marked right:' : ''}`);
  list('wrong').forEach(([k, b]) => console.log(`  ${k}: ${b.miss} of ${b.n}`));
  const [same, all] = res.reproduced, good = same / all >= 0.9;
  console.log(`Replay gives the game's verdict on ${pc(same, all)}${good ? '' : ': UNDER 90%, so STOP: trust the counts above (they are the live game\'s), not a replay of these takes'}`);
  if (!good) code = 1;
  if (!flags.includes('--no-checks')){
    const r = spawnSync(process.execPath, [join(HERE, 'cu-chord-checks.mjs'), dir, '--fixed'], { encoding: 'utf8' });
    if (r.status !== 0) console.log('Chord checks: did not run'); else process.stdout.write(r.stdout);
  }
  if (flags.includes('--keep')){
    const r = spawnSync(process.execPath, [join(HERE, 'local-takes-in.mjs'), dir], { encoding: 'utf8' });
    console.log(r.status === 0 ? r.stdout.split('\n')[0].replace(/; take set:.*/, '') : 'NOT filed: ' + (r.stderr || '').trim().split('\n')[0]);
    if (r.status !== 0) code = 2;
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exitCode = code;
