/* ONE COMMAND to bring new classroom takes into the closed-loop tests (2026-11-11).

     node tools/mic-sim/takes-in.mjs [what]

   `what` is the recordings as they come from the teacher console (Mic recordings: Download WAV + Download data): a folder of them, or a .zip of
   them. Left out, it takes the newest mic-recordings*.zip in ~/Downloads, then ~/Documents. An already anonymized folder (T01.wav ...) works too.

   What it does, in order, with nothing else to run:
     1. unzips into a temporary folder (a .zip only);
     2. anonymizes into a second temporary folder (tools/mic-sim/anon-takes.mjs: names, ids and labels are removed, and it stops if one is left);
     3. evaluates every take (tools/mic-sim/eval-takes.mjs, the console's own evaluator) for the truth;
     4. writes one SUMMARY per take into tools/mic-sim/takes/<fingerprint>.json: loudness and attack energy 94 times a second, the pitch the
        site's detector reads at each of those points, the game's own numbers and the evaluator's truth. No audio, no name, no id, no device
        label, no time of day (the day and the class period are kept). The fingerprint is a hash of the audio, so a take brought in twice is
        one file. Power Chord Switch: replay-takes.mjs summarize (pitch at RNW_POWER_CLARITY and 0.55), unchanged. Listening Coach and Note
        Runner (since 2026-11-12): replay-listen.mjs summarizeListen, with `kind` (coach-melody / coach-chords / nr), pitch at the plain 0.22
        gate the melody listeners use and at 0.55 (chords), the expected notes with the site's saved verdicts, its events with their pitch
        readings, the evaluator's truth per note (an attack there, the note clearly in the recording, its reason), the detector stamp and the
        measuring constants (`measured`). Note Hunt, Riff Runner's Wait Mode and Pentatonic Simon Guitar Hero (since 2026-12-07, kind fret / rnw /
        psg): onenote-summary.mjs summarizeOneNote, with the game's prompts and verdicts, the site's coachReadFrame levels per block (rms, hf,
        the room level) and coachDetectPitch at 0.22 and RNW_POWER_CLARITY: what a replay of the one-note listeners needs (its header says
        what that is). The evaluator has no truth for these games yet;
     5. checks itself: replays the old vote (Power Chord Switch; rule `vote`) and the real Coach / Note Runner loops from the audio and from the new
        summaries and prints how often they agree (no replay of the one-note games yet: their summaries are only counted);
     6. deletes both temporary folders (the audio never enters the repo);
     7. commits the summaries, and only them (git commit -- tools/mic-sim/takes). It does not push: `git push` after it, or tell Claude.
   --no-commit skips step 7. --games=pw,coach,nr,fret,rnw,psg (default all six) writes only those games' summaries: --games=coach,nr brings in the
   Coach and Note Runner takes without rewriting the Power Chord Switch summaries already in the repo; --games=fret,rnw,psg only the one-note
   games'. --out=<folder> writes the summaries there instead of tools/mic-sim/takes/ (a trial run, or made-up takes: fake-onenote-take.mjs)
   and commits nothing.
   --keep-anon=<folder> (2026-12-14, work order CQT bake-off) also KEEPS the anonymized audio: right after step 2, every file anon-takes.mjs
   wrote (T01.wav + T01.json, ...: no name, no console file name) is copied into <folder>, so a change a summary cannot judge (the pitch
   detector, the mic chain, the window sizes, a judge that needs the spectrum) can be replayed later without a new download:
   node tools/mic-sim/replay-takes.mjs <folder>. A leading ~ is read as the home folder. Before anything else is read, it refuses (exit 2,
   nothing unzipped, nothing copied) a folder inside a git checkout (this repo or any other: audio is never committed), a folder that exists
   and is not empty (the console numbers takes newest first, so two downloads in one folder would mix their T-numbers), and any path with
   a folder named guitar-class-private or student-data in it (~/Documents/guitar-class-private/ holds the raw downloads with names). With
   --keep-anon the first line also counts the recordings zips in Downloads and Documents (a count, never a file name). Without it, nothing
   about the run or its output changes.

   It prints counts and fingerprints only: never a name, a file name from the console, or a path inside the recordings. */
import { readdirSync, statSync, mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync, copyFileSync, realpathSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve, sep, relative, isAbsolute } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadAudio, loadSummaries, summarize, replayAll, todayRatios, askReasons, baseSite, TAKES_DIR } from './replay-takes.mjs';
import { summarizeListen, loadListenSummaries, replayAllListen } from './replay-listen.mjs';
import { summarizeOneNote, loadOneNoteSummaries, oneNoteLine, ONE_NOTE_KINDS } from './onenote-summary.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fail = m => { console.error('takes-in: ' + m); process.exit(1); };
/* --keep-anon=<folder> (header): the folder to keep the anonymized audio in, or null when the option is absent. Every refusal exits 2 before
   anything is read or copied. */
function keepAnonFolder(given){
  if (!given.length) return null;
  const refuse = m => { console.error('takes-in: --keep-anon refused, nothing copied: ' + m); process.exit(2); };
  if (given.length > 1) refuse('give it once');
  let p = given[0].slice('--keep-anon='.length);
  if (!p) refuse('it needs a folder');
  if (p === '~' || p.startsWith('~/')) p = join(homedir(), p.slice(1));
  const abs = resolve(p);
  /* The nearest folder that exists, symlinks resolved: where the new folder would really land. */
  let have = abs;
  while (!existsSync(have) && dirname(have) !== have) have = dirname(have);
  const real = join(realpathSync(have), relative(have, abs));
  const parts = [abs, real].flatMap(x => x.split(sep));
  if (parts.some(s => /^(guitar-class-private|student-data)$/i.test(s))) refuse('that path is in a guitar-class-private or student-data folder, which is for the raw downloads with names');
  const inside = (root, x) => { const r = relative(root, x); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
  const repo = realpathSync(join(HERE, '..', '..'));
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: existsSync(real) && statSync(real).isDirectory() ? real : realpathSync(have), encoding: 'utf8' });
  if (inside(repo, real) || (top.status === 0 && top.stdout.trim())) refuse('that folder is inside a git checkout' + (inside(repo, real) ? ' (this repo)' : '') + ': anonymized audio is kept outside every repo, so it can never be committed');
  if (existsSync(abs)){
    if (!statSync(abs).isDirectory()) refuse('that path is a file, not a folder');
    if (readdirSync(abs).length) refuse('that folder is not empty: give a new or empty folder');
  }
  return abs;
}
const args = process.argv.slice(2);
const GAMES = ['pw', 'coach', 'nr', ...ONE_NOTE_KINDS];
const gamesArg = (args.find(a => a.startsWith('--games=')) || '--games=' + GAMES.join(',')).slice(8).split(',');
for (const a of args.filter(x => x.startsWith('--'))) if (a !== '--no-commit' && !a.startsWith('--games=') && !a.startsWith('--out=') && !a.startsWith('--keep-anon=')) fail('unknown option ' + a);
if (gamesArg.some(g => !GAMES.includes(g))) fail('--games takes ' + GAMES.join(', '));
const outArg = args.find(a => a.startsWith('--out='));
const OUT = outArg ? resolve(outArg.slice(6)) : TAKES_DIR;
if (outArg && !outArg.slice(6)) fail('--out= needs a folder');
const KEEP = keepAnonFolder(args.filter(a => a.startsWith('--keep-anon=')));
if (KEEP){
  /* Counts only: how many recordings zips the no-path search below can see, so a run that keeps audio says which download it could mean. */
  const zips = dir => { try { return readdirSync(dir).filter(f => /^mic-recordings.*\.zip$/i.test(f)).length; } catch (e){ return 0; } };
  console.log(`--keep-anon: ${zips(join(homedir(), 'Downloads'))} recordings zip(s) in ~/Downloads, ${zips(join(homedir(), 'Documents'))} in ~/Documents`);
}
let what = args.find(a => !a.startsWith('--'));
if (!what){
  const found = [];
  for (const dir of [join(homedir(), 'Downloads'), join(homedir(), 'Documents')]){
    let names = [];
    try { names = readdirSync(dir); } catch (e){ continue; }
    names.filter(f => /^mic-recordings.*\.zip$/i.test(f)).forEach(f => found.push({ p: join(dir, f), t: statSync(join(dir, f)).mtimeMs }));
    if (found.length) break;
  }
  if (!found.length) fail('no mic-recordings*.zip in Downloads or Documents. Download the recordings from the console (Mic recordings), or give the folder or zip: node tools/mic-sim/takes-in.mjs <folder or zip>');
  what = found.sort((a, b) => b.t - a.t)[0].p;
  console.log('using the newest recordings zip in ' + dirname(what).replace(homedir(), '~'));
}
what = resolve(what);
if (!existsSync(what)) fail('that folder or zip does not exist');

const temps = [];
const temp = tag => { const d = mkdtempSync(join(tmpdir(), 'takes-in-' + tag + '-')); temps.push(d); return d; };
const cleanup = () => temps.forEach(d => { try { rmSync(d, { recursive: true, force: true }); } catch (e){} });
process.on('exit', cleanup);

try {
  let raw = what;
  if (/\.zip$/i.test(what)){
    raw = temp('raw');
    const z = spawnSync('unzip', ['-q', '-o', '-j', what, '-d', raw], { encoding: 'utf8' });
    if (z.status !== 0) fail('could not unzip it (is `unzip` installed?)');
  } else if (!statSync(what).isDirectory()) fail('give a folder or a .zip');
  const anon = join(temp('anon'), 'a');
  const an = spawnSync(process.execPath, [join(HERE, 'anon-takes.mjs'), raw, anon], { encoding: 'utf8' });
  if (an.status !== 0) fail('the anonymizer stopped, so nothing was written: ' + (an.stderr || '').trim());
  console.log('anonymized: ' + (an.stdout || '').trim().split('\n')[0]);
  if (KEEP){
    /* Only what anon-takes.mjs wrote (T01.wav, T01.json, ...), checked again for emptiness now that the run is this far. */
    const files = readdirSync(anon).filter(f => /^T\d+\.(wav|json)$/i.test(f));
    mkdirSync(KEEP, { recursive: true });
    if (readdirSync(KEEP).length){ console.error('takes-in: --keep-anon refused, nothing copied: that folder is not empty any more'); process.exit(2); }
    files.forEach(f => copyFileSync(join(anon, f), join(KEEP, f)));
    console.log(`kept the anonymized audio: ${files.length} files (${files.filter(f => /\.wav$/i.test(f)).length} .wav) in ${KEEP.replace(homedir(), '~')}`);
  }

  const loaded = loadAudio(anon, true), total = loaded.total;
  const takes = gamesArg.includes('pw') ? loaded.takes : [];
  /* A strum-pattern check take (coach-strumcheck.js, 2026-11-14) is saved under the Coach's id with game 'strumcheck': no summary or
     replay reads it yet (replay-takes.mjs loadAudio would take it for a melody take), so it is counted and left out. */
  const strumChecks = loaded.listen.filter(t => t.d && t.d.game === 'strumcheck').length;
  if (strumChecks) console.log(`${strumChecks} strum-pattern check take(s): not summarized (no replay reads them yet); keep their audio`);
  const listen = loaded.listen.filter(t => !(t.d && t.d.game === 'strumcheck') && gamesArg.includes(t.kind === 'nr' ? 'nr' : 'coach'));
  const oneNote = (loaded.oneNote || []).filter(t => gamesArg.includes(t.kind)), oneOf = k => (loaded.oneNote || []).filter(t => t.kind === k).length;
  console.log(`${total} takes in all: ${loaded.takes.length} Power Chord Switch, ${loaded.listen.filter(t => t.kind !== 'nr' && !(t.d && t.d.game === 'strumcheck')).length} Listening Coach, ${strumChecks} strum-pattern check, ${loaded.listen.filter(t => t.kind === 'nr').length} Note Runner, ${oneOf('fret')} Note Hunt, ${oneOf('rnw')} Riff Runner Wait Mode, ${oneOf('psg')} Simon Guitar Hero; writing ${gamesArg.join(', ')}`);
  if (!takes.length && !listen.length && !oneNote.length) fail('no takes of those games in there: nothing to add');
  /* Which summary is which row of the console's table (2026-11-13: "T02 is the one"). The console numbers its table newest first
     (T01 = newest) and anon-takes.mjs numbers the same way, so a T-label here is the "Take" column of the download this run read.
     A label is a row number, never a name; anything that is not T + digits is not printed. */
  const labelled = listen.concat(takes, oneNote).filter(t => /^T\d+$/.test(String(t.take))).sort((a, b) => String(a.take).localeCompare(String(b.take), 'en', { numeric: true }));
  if (labelled.length) console.log('labels (the Take column of this download → summary): ' + labelled.map(t => t.take + ' ' + t.id + ' ' + (t.kind || 'pw')).join(' · '));

  mkdirSync(OUT, { recursive: true });
  const before = new Set(loadSummaries(OUT).map(t => t.id).concat(loadListenSummaries(OUT).map(t => t.id), loadOneNoteSummaries(OUT).map(t => t.id)));
  let added = 0, same = 0;
  const oneLines = [];
  for (const tk of oneNote){
    const s = summarizeOneNote(tk);
    writeFileSync(join(OUT, tk.id + '.json'), JSON.stringify(s));
    oneLines.push(oneNoteLine(s));
    if (before.has(tk.id)) same++; else added++;
    process.stderr.write('.');
  }
  for (const tk of listen){
    writeFileSync(join(OUT, tk.id + '.json'), JSON.stringify(summarizeListen(tk)));
    if (before.has(tk.id)) same++; else added++;
    process.stderr.write('.');
  }
  for (const tk of takes){
    const s = summarize(tk);
    writeFileSync(join(OUT, tk.id + '.json'), JSON.stringify(s));
    if (before.has(tk.id)) same++; else added++;
    process.stderr.write('.');
  }
  process.stderr.write('\n');
  /* the one-note summaries, one line each (counts only): there is no replay of these games to check them against yet */
  oneLines.forEach(l => console.log('one-note summary ' + l));

  // the self-check: the vote (candidates.mjs `vote`), from the audio and from the summaries just written: a summary holds no audio, so the site's
  // own whole-strum check (coach-opencheck.js, 2026-12-21) cannot be replayed from it
  const NOW = todayRatios(), ids = new Set(takes.map(t => t.id));
  const fromSum = loadSummaries(OUT).filter(t => ids.has(t.id));
  if (takes.length){ replayAll(takes, ['vote'], NOW); replayAll(fromSum, ['vote'], NOW); }
  let n = 0, eq = 0, eqHeard = 0;
  const heard = v => v.verdict !== 'miss';
  for (const a of takes){
    const b = fromSum.find(t => t.id === a.id);
    for (const key of ['vote@own', 'vote@now']) for (const i of Object.keys(a.res[key])){
      const x = a.res[key][i], y = b.res[key][i];
      n++; if (y && x.verdict === y.verdict) eq++; if (y && heard(x) === heard(y)) eqHeard++;
    }
  }
  if (takes.length) console.log(`self-check (with the old vote: a summary has no audio for the whole-strum check): the replay from the summaries gives the same verdict as the replay from the audio on ${eq} of ${n} changes (heard / not heard: ${eqHeard} of ${n})`);
  if (listen.length){
    const lids = new Set(listen.map(t => t.id)), lsum = loadListenSummaries(OUT).filter(t => lids.has(t.id));
    await replayAllListen(listen, null, [0], false); await replayAllListen(lsum, null, [0], false);
    let ln = 0, leq = 0;
    for (const a of listen){
      const b = lsum.find(t => t.id === a.id), x = a.res[0], y = b && b.res[0];
      if (!x || x.error || !y || y.error) continue;
      x.notes.forEach((v, i) => { ln++; if (y.notes[i] && y.notes[i].v === v.v) leq++; });
    }
    console.log(`self-check (Listening Coach, Note Runner): the real loops replayed from the summaries give the same verdict as from the audio on ${leq} of ${ln} notes`);
  }
  const all = loadSummaries(OUT), allListen = loadListenSummaries(OUT), allOne = loadOneNoteSummaries(OUT);
  console.log(`summaries: ${added} new, ${same} already there (rewritten) · ${all.length} Power Chord Switch, ${allListen.length} Listening Coach / Note Runner and ${allOne.length} one-note (Note Hunt, Riff Runner Wait Mode, Simon Guitar Hero) in ${outArg ? 'the --out folder' : 'tools/mic-sim/takes/'} now`);

  cleanup();
  if (outArg) console.log('git: --out given, nothing committed');
  else if (!args.includes('--no-commit')){
    const git = a => spawnSync('git', a, { cwd: HERE, encoding: 'utf8' });
    git(['add', '--', TAKES_DIR]);
    if (git(['diff', '--cached', '--quiet', '--', TAKES_DIR]).status === 0) console.log('git: nothing new to commit');
    else {
      const c = git(['commit', '-m', `Take summaries: ${added} new takes (${all.length} Power Chord Switch, ${allListen.length} Listening Coach / Note Runner, ${allOne.length} one-note in all)\n\nMade by tools/mic-sim/takes-in.mjs. No audio and no names: loudness, attack energy and detector pitch per 512 samples,\nthe game's numbers and the evaluator's truth.`, '--', TAKES_DIR]);
      console.log(c.status === 0 ? 'git: committed the summaries (not pushed: run `git push`, or tell Claude)' : 'git: the commit did not go through; the files are written, commit them by hand:\n' + (c.stderr || c.stdout || '').trim().split('\n').slice(-3).join('\n'));
    }
  }
  const why = all.length ? askReasons(all, baseSite()) : [];
  console.log(why.length ? 'still worth more takes later:\n' + why.map(w => '  - ' + w).join('\n') : 'the takes are current.');
  console.log('next: node tools/mic-sim/replay-takes.mjs   (any session can run it now)');
} finally { cleanup(); }
