/* Jonathan's own takes: from LOCAL RECORDING MODE (2026-11-14; coach-recordings.js micRecLocal: the site served from his own computer,
   the dev-bypass button, each round saved as take-<game>-<YYYYMMDD-HHMMSS>.wav + .json) and from the TEST TAKES page (2026-12-14;
   #test-takes on the live site, his own sign-in, coach-recordings.js micRecTestDoc: take-cu-<kind>-<loop>-<YYYYMMDD-HHMMSS>.wav + .json,
   each JSON carrying its answer key). These are the teacher's own playing, never a student's: the files carry no name, uid or email
   (the site leaves them out), and this tool checks that before it copies anything. Not the student path: student recordings come in
   only through takes-in.mjs.

     node tools/mic-sim/local-takes-in.mjs <folder> [--note="<what you played>"]   [--out=<folder>]

   It copies every complete pair in <folder> into the take set, `Claude outputs/takes-anon/` in the main checkout (or --out), as
   J01.wav / J01.json, J02..., the next free numbers (J = Jonathan's own; the student takes are T01...; the console's evaluator and
   takes-in.mjs read T files only). Each JSON gains teacherOwn: true, answerNote and source (the original file name).
     A test take (its JSON has an `answerKey`: right, soft, allSix, ahead, behind) needs no --note: its answer note is the line the page
     showed for its kind. A take without an answer key needs --note (the answer note a later replay reads: "played right", "D5 instead
     of G5 in bar 5", ...); with no --note such a take is left out and counted, and the test takes are still copied.
   A pair already copied (same .wav bytes) is skipped. It prints counts only (per game, and for test takes per kind and loop), never a
   file name or a file's contents.
   Exit 2: no folder, a file that is not one of these takes (no localTake mark), a JSON holding a uid / name / email, a test take with an
   answer key the page does not have, or nothing left to copy because every take lacks an answer key and no --note was given. */
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

/* The page's kinds and the line it shows for each (coach-recordings.js TT_KINDS): the answer note of a test take. */
const TEST_KINDS = {
  right: 'Play the chord shown.',
  soft: 'Play the chord shown, softly, with your thumb.',
  allSix: 'Play the chord shown, strumming all six strings.',
  ahead: 'At each change, play the chord after the one shown.',
  behind: 'At each change, keep the chord you just had: play each chord one change late.'
};
/* take-<game>-<date>-<time> (local recording mode) or take-cu-<kind>-<loop>-<date>-<time> (the test takes page); -2, -3 for two in a second. */
const TAKE_FILE = /^take-[A-Za-z0-9]+(?:-[A-Za-z0-9]+-[A-Za-z0-9]+)?-\d{8}-\d{6}(-\d+)?\.json$/;

const args = process.argv.slice(2);
const bad = m => { console.error('local-takes-in: ' + m); process.exit(2); };
const folder = args.find(a => !a.startsWith('--'));
const opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
for (const a of args) if (a.startsWith('--') && !/^--(note|out)=/.test(a)) bad('unknown option ' + a);
if (!folder) bad('name the folder that holds the take-*.wav / take-*.json pairs');
const noteArg = opt('note');
if (noteArg != null && !noteArg.trim()) bad('--note= is empty: say what you played, or leave --note out for test takes');
const note = noteArg == null ? null : noteArg.trim();
let out = opt('out');
if (!out) {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  out = join(dirname(common), 'Claude outputs', 'takes-anon');
}
const dir = resolve(folder);
if (!existsSync(dir)) bad('no such folder');
mkdirSync(out, { recursive: true });
const pairs = readdirSync(dir).filter(f => TAKE_FILE.test(f)).filter(f => existsSync(join(dir, f.replace(/\.json$/, '.wav'))));
const have = new Set(readdirSync(out).filter(f => /^J\d+\.wav$/.test(f)).map(f => createHash('sha1').update(readFileSync(join(out, f))).digest('hex')));
let next = 1 + Math.max(0, ...readdirSync(out).map(f => (/^J(\d+)\.wav$/.exec(f) || [])[1]).filter(Boolean).map(Number));
let copied = 0, skipped = 0, unlabelled = 0;
const games = {}, kinds = {}, todo = [];
// Every pair is checked before any is copied: one bad file copies nothing.
for (const f of pairs) {
  const wav = readFileSync(join(dir, f.replace(/\.json$/, '.wav')));
  const h = createHash('sha1').update(wav).digest('hex');
  if (have.has(h)) { skipped++; continue; }
  let d;
  try { d = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { bad('a JSON that does not read: one of the take files; nothing copied'); }
  if (!d || typeof d !== 'object' || d.localTake !== true) bad('a JSON without the local-take mark: only files from local recording mode or the test takes page are taken; nothing copied');
  if ('uid' in d || 'name' in d || 'email' in d) bad('a JSON holding a uid, name or email; nothing copied');
  if (d.answerKey != null && !Object.prototype.hasOwnProperty.call(TEST_KINDS, d.answerKey)) bad('a test take with an answer key the page does not have; nothing copied');
  if (d.answerKey == null && note == null) { unlabelled++; continue; }   // no answer key and no --note: left out, counted
  have.add(h); todo.push({ f, wav, d });
}
if (!todo.length && unlabelled) bad(`${unlabelled} take(s) without an answer key and no --note="<what you played>": nothing copied`);
for (const { f, wav, d } of todo) {
  const id = 'J' + String(next++).padStart(2, '0');
  Object.assign(d, { teacherOwn: true, answerNote: d.answerKey != null ? TEST_KINDS[d.answerKey] : note, source: f });
  writeFileSync(join(out, id + '.wav'), wav);
  writeFileSync(join(out, id + '.json'), JSON.stringify(d, null, 2));
  copied++;
  const g = String(d.game || d.mode || '?'); games[g] = (games[g] || 0) + 1;
  if (d.answerKey != null) { const k = d.answerKey + ' ' + String(d.loopChords || d.loop || '?'); kinds[k] = (kinds[k] || 0) + 1; }
}
console.log(`local-takes-in: ${pairs.length} complete pair(s) in the folder; copied ${copied} (${Object.entries(games).map(([g, n]) => g + ' ' + n).join(', ') || 'none'}), skipped ${skipped} already there` +
  (unlabelled ? `, left out ${unlabelled} without an answer key (give --note="<what you played>" to copy them)` : '') + `; take set: ${out}`);
if (Object.keys(kinds).length) console.log('  test takes by kind and loop: ' + Object.entries(kinds).sort().map(([k, n]) => k + ' ' + n).join(', '));
