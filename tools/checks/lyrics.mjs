/* tools/checks/lyrics.mjs — the console's words page (lyrics.html, quick songs stage 4, 2026-12-10).
   Sections: 1gd.
   Part of tools/checks.mjs: tools/checks.mjs imports this and runs it in its main(), in its fixed order. Shared helpers
   and the run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import vm from 'node:vm';
import { siteParts } from '../site-src.mjs';
import { ROOT, C, ok, err, head, TALLY, SHELL_FILES, LYRICS_PAGE_FILES, stripJsComments } from './lib.mjs';

/* ═════════════════════════════════════════════════════════════════
   1gd. THE WORDS BY LISTENING (lyrics.html). Whisper runs in the teacher's browser on a page of its own, with its own
   Content-Security-Policy, so the signed-in console never runs the library and the library can reach nothing but this
   site and the Hugging Face hosts the model comes from. What the policy and the page promise is pinned here:
     - tools/lyrics-shape-sim.mjs (the words shaped from what Whisper hears, and its junk filter) runs, case count pinned;
     - tools/lyrics-page-sim.mjs (the words tab's own code, RUN in Node: lyrics/engine.js over a stand-in library, the
       option names and settings it gives the library read against the vendored library's own source; lyrics/worker.js;
       lyrics/page.js's hand-off with the console: the origin and window of each message, the origin it answers to)
       runs, case count pinned;
     - lyrics.html's policy is exactly LYRICS_CSP, before any script or style, and the page loads only its own two scripts;
     - the model's host (LY_HOST in lyrics/engine.js, written once: tools/lyrics-engine-proof.mjs swaps it) is in the
       policy's connect-src, and the model, its commit (LY_REVISION), its dtypes and the library folder are the ones
       pinned;
     - no file a student loads names the page, its folder or the library; sw.js lists none of them;
     - the page and its folder name no Firebase, Firestore or Google script;
     - lyrics/ holds exactly LYRICS_PAGE_FILES (each fingerprinted into CACHE_VERSION, never precached);
     - the vendored library's files are exactly the README's table, each with its sha256 and size; the folder stays
       under 40 MB;
     - both language choices start on Auto (the console's TQS_WORDS_LANG_DEFAULT, the page's first option).
   The browser side (no request before the press, the policy refusing another origin, the two real tabs together)
   is walked by tools/quick-song-console-shots.mjs with a stand-in engine; the real library under this policy by
   tools/lyrics-engine-proof.mjs. Neither runs here (they need Chrome). */
const LYRICS_SHAPE_SIM_PIN = 49;   // 48 -> 49 (2026-12-10, none removed): each line's end goes back with its start (the Quick song page guesses the chords over the words with it). 46 -> 48 (2026-12-10, review 6 R6-8, none removed): a verse sung 25 dB under the loud part is not silence (LY_SILENT_DB), a line 60% into a silent stretch is kept (the 80% rule). 43 -> 46 (2026-12-10, review 6 R6-2, none removed): a lone "Thank you" first or last dropped only where the music is not (its case became 4: half in silence or as the music ends dropped, over the music kept, no frames no drop, only a "Thank you" after the music), a chorus at a singing pace kept and a fast loop dropped, a line cut short listed. 42 -> 43 (2026-12-10, review 6 R6-3, none removed): pieces timed past the recording's end are silence. 42: 2026-12-10, stage 4, first count
const LYRICS_PAGE_SIM_PIN = 38;    // 37 -> 38 (2026-12-10, review 6 R6-9): the "other" line with and without words to send. 36 -> 37 (2026-12-10, review 6 R6-5): the download counted over this dtype's files only. 31 -> 36 (2026-12-10, review 6 R6-6, none removed): the model at one commit and the cache looked up there, every HTTP error the library words sorted (404/401 missing, 403 download, the rest host), the browser's own failures (memory too, R6-8), the missing line said plainly to page and console. 28 -> 31 (2026-12-10, review 6 R6-10): 'ready' marks the page load, 'alive' while the console's job runs and none after. 27 -> 28 (2026-12-10, review 6 R6-2): the left-out lines go back with the words. 27: 2026-12-10, review 6 (R6-1), first count: the engine over a stand-in library (its settings and every option name read against the vendored library's source), the Worker's messages, the page's hand-off (origin, source, target origin, text not HTML)
const LYRICS_CSP = "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'none'; frame-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://huggingface.co https://*.hf.co https://*.huggingface.co";
const LYRICS_HOST = 'https://huggingface.co/';
const LYRICS_MODEL = 'onnx-community/whisper-large-v3-turbo';
const LYRICS_REVISION = '360ebcde2559d60bb474678be3c1de9ef347d01a';   // 2026-12-10, review 6 R6-6: the model's commit, read from its file tree on huggingface.co ("Transformers.js - Enable external data format in Node.js", the latest that day); a new one is re-pinned here with its reason
const LYRICS_DTYPES = '{"f16":{"encoder_model":"fp16","decoder_model_merged":"q4"},"f32":{"encoder_model":"q4","decoder_model_merged":"q4"}}';   // 2026-12-10, stage 4: fp16 encoder + q4 decoder (about 1.6 GB) on a chip with shader-f16, q4 + q4 (about 0.76 GB) otherwise; transformers.js issue 1590: if whole lines go missing on real songs, the encoder goes to fp32 (re-pin here with the reason)
const LYRICS_LIB = 'vendor/transformers-4.3.2';
const LYRICS_LIB_MAX = 40e6;       // bytes: the brief's limit for the vendored folder
const LYRICS_LANG_DEFAULT = 'auto';

function checkLyricsPage() {
  head('1gd. The words by listening (lyrics.html): its policy, its files, the library pinned, linked from no student file');
  let bad = 0;
  const fail = m => { err('1gd: ' + m); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { fail(`${f} is missing`); return ''; } };

  /* The shaping and the junk filter, and the words tab's own code (page, Worker, engine over a stand-in library), run. */
  const runSim = (file, name, pin, pinName) => {
    const r = spawnSync(process.execPath, [join(ROOT, 'tools', file)], { encoding: 'utf8', timeout: 120000 });
    const m = new RegExp(name + ': (\\d+) cases, (\\d+) failed').exec(r.stdout || '');
    if (r.status !== 0 || !m) {
      fail(`tools/${file} failed (exit ${r.status})` + (r.error ? ': ' + r.error.message : ''));
      for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|threw|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
      return 0;
    }
    if (+m[1] !== pin || +m[2] !== 0) { fail(`${file} ran ${m[1]} cases (${m[2]} failed); pinned at ${pin} — if you changed it on purpose, re-pin ${pinName} (never lower it to hide a deleted case)`); return 0; }
    return +m[1];
  };
  const cases = runSim('lyrics-shape-sim.mjs', 'lyrics-shape-sim', LYRICS_SHAPE_SIM_PIN, 'LYRICS_SHAPE_SIM_PIN');
  const pageCases = runSim('lyrics-page-sim.mjs', 'lyrics-page-sim', LYRICS_PAGE_SIM_PIN, 'LYRICS_PAGE_SIM_PIN');

  /* The page: its policy first, then its own two scripts and nothing else. */
  const html = read('lyrics.html');
  const code = html.replace(/<!--[\s\S]*?-->/g, '');
  const metas = [...code.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*>/gi)];
  if (metas.length !== 1) fail(`lyrics.html needs exactly one Content-Security-Policy meta (found ${metas.length})`);
  else {
    if (metas[0][1] !== LYRICS_CSP) fail(`lyrics.html's policy is not the pinned one.\n      want: ${LYRICS_CSP}\n      have: ${metas[0][1]}`);
    const first = code.search(/<script\b|<link\b|<style\b/i);
    if (first >= 0 && first < metas[0].index) fail('lyrics.html loads a script or style before its Content-Security-Policy meta: the policy must come first');
  }
  const scripts = [...code.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  const srcs = scripts.map(s => (/\ssrc="([^"]*)"/.exec(s[1]) || [])[1] || '(inline)');
  if (srcs.join(' ') !== 'lyrics/shape.js lyrics/page.js') fail(`lyrics.html loads ${srcs.join(', ') || 'no script'}; it loads lyrics/shape.js then lyrics/page.js, nothing else (no inline script, no other site script: the console's code stays out of this page)`);
  const opts = [...code.matchAll(/<select\b[^>]*data-ly-lang[^>]*>([\s\S]*?)<\/select>/gi)].map(s => [...s[1].matchAll(/<option\s+value="(\w+)"/g)].map(o => o[1]));
  if (opts.length !== 1 || opts[0].join() !== 'auto,en,es' || /<option[^>]*selected/i.test(code)) fail(`lyrics.html's language choice must be Auto, English, Spanish, Auto first and nothing marked selected (found ${JSON.stringify(opts)})`);

  /* The engine: one host, in the policy; the model, its dtypes and the library pinned. */
  const engine = read('lyrics/engine.js');
  const engineCode = stripJsComments(engine);
  const hostLines = engineCode.split('\n').filter(l => /huggingface\.co|hf\.co/.test(l));
  if (hostLines.length !== 1 || hostLines[0].trim() !== `const LY_HOST = '${LYRICS_HOST}';`) fail(`lyrics/engine.js names the model's host once, as \`const LY_HOST = '${LYRICS_HOST}';\` (tools/lyrics-engine-proof.mjs swaps that line for its test server); found ${hostLines.length} line(s): ${hostLines.map(l => l.trim()).join(' | ').slice(0, 200)}`);
  const host = new URL(LYRICS_HOST).host;
  const connect = ((/connect-src ([^;]*)/.exec(LYRICS_CSP) || [])[1] || '').split(/\s+/);
  if (!connect.includes('https://' + host)) fail(`the model's host ${host} is not in lyrics.html's connect-src: the download would be refused`);
  let eng = {};
  try {
    const box = {};
    vm.createContext(box);
    vm.runInContext(engine, box, { filename: 'lyrics/engine.js' });
    eng = { lib: vm.runInContext('LY_LIB', box), model: vm.runInContext('LY_MODEL', box), revision: vm.runInContext('LY_REVISION', box), dtypes: vm.runInContext('JSON.stringify(LY_DTYPES)', box) };
  } catch (e) { fail(`lyrics/engine.js would not run on its own: ${e && e.message}`); }
  if (eng.model !== undefined && eng.model !== LYRICS_MODEL) fail(`lyrics/engine.js LY_MODEL is ${JSON.stringify(eng.model)}; pinned ${LYRICS_MODEL}`);
  if (eng.revision !== undefined && eng.revision !== LYRICS_REVISION) fail(`lyrics/engine.js LY_REVISION is ${JSON.stringify(eng.revision)}; pinned ${LYRICS_REVISION} (the model's files at one commit: a new one is re-pinned with its reason)`);
  if (eng.dtypes !== undefined && eng.dtypes !== LYRICS_DTYPES) fail(`lyrics/engine.js LY_DTYPES is ${eng.dtypes}; pinned ${LYRICS_DTYPES} (the download size the teacher was told depends on it: re-pin with the reason)`);
  if (eng.lib !== undefined && eng.lib !== LYRICS_LIB + '/') fail(`lyrics/engine.js LY_LIB is ${JSON.stringify(eng.lib)}; the vendored library is ${LYRICS_LIB}/`);

  /* No Firebase, Firestore or Google script on the page or in its folder (comments, which say so, masked first). */
  for (const f of LYRICS_PAGE_FILES) {
    const raw = read(f);
    const t = f.endsWith('.html') ? raw.replace(/<!--[\s\S]*?-->/g, '') : f.endsWith('.css') ? raw.replace(/\/\*[\s\S]*?\*\//g, '') : stripJsComments(raw);
    const hit = /firebase|firestore|gstatic|googleapis|google\.com|apis\.google/i.exec(t);
    if (hit) fail(`${f} names "${hit[0]}": the words page has no Firebase, no sign-in and no Google script (its policy would refuse them anyway)`);
  }

  /* lyrics/ holds exactly the listed files: each one fingerprinted, none forgotten. */
  let inFolder = [];
  try { inFolder = readdirSync(join(ROOT, 'lyrics')).sort().map(f => 'lyrics/' + f); } catch { fail('lyrics/ is missing'); }
  const listed = LYRICS_PAGE_FILES.filter(f => f.startsWith('lyrics/')).sort();
  if (inFolder.join() !== listed.join()) fail(`lyrics/ holds ${inFolder.join(', ')}; LYRICS_PAGE_FILES (tools/checks/lib.mjs) lists ${listed.join(', ')}: a file the list lacks is not fingerprinted, so an edit to it would not reach the teacher`);

  /* No file a student loads names the page, its folder or the library; sw.js lists none of them. */
  const consoleFiles = new Set([...siteParts('teacher.js', ROOT), ...LYRICS_PAGE_FILES]);
  const NAMES = /\blyrics\.html\b|\blyrics\/(?:shape|page|worker|engine)\.js\b|\blyrics\/lyrics\.css\b|vendor\/transformers/;
  let studentFiles = 0;
  for (const f of [...SHELL_FILES.filter(x => !consoleFiles.has(x)), 'sw.js']) {
    let t;
    try { t = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    if (f !== 'sw.js') studentFiles++;
    const hit = NAMES.exec(t);
    if (hit) fail(`${f} names "${hit[0]}": the words page is console-only (no student file links it, no sw.js list holds it)`);
  }

  /* The vendored library: exactly the README's table, each file's size and sha256; the folder under the limit. */
  const readme = read(LYRICS_LIB + '/README.md');
  const rows = [...readme.matchAll(/^\| `([^`]+)` \| [^|]* \| (\d+) \| `([0-9a-f]{64})` \|$/gm)].map(x => ({ file: x[1], bytes: +x[2], sha: x[3] }));
  let files = [], total = 0;
  try { files = readdirSync(join(ROOT, LYRICS_LIB)).filter(f => f !== 'README.md').sort(); } catch { fail(`${LYRICS_LIB}/ is missing`); }
  if (files.join() !== rows.map(x => x.file).sort().join()) fail(`${LYRICS_LIB}/ holds ${files.join(', ')}; its README's table lists ${rows.map(x => x.file).join(', ')}: every vendored file is in the table with its hash, and nothing else is in the folder`);
  for (const f of [...files, 'README.md']) { try { total += statSync(join(ROOT, LYRICS_LIB, f)).size; } catch { /* reported above */ } }
  for (const row of rows) {
    let buf;
    try { buf = readFileSync(join(ROOT, LYRICS_LIB, row.file)); } catch { fail(`${LYRICS_LIB}/${row.file} (in the README's table) is missing`); continue; }
    const sha = createHash('sha256').update(buf).digest('hex');
    if (sha !== row.sha || buf.length !== row.bytes) fail(`${LYRICS_LIB}/${row.file} is not the vendored file: ${buf.length} bytes, sha256 ${sha}; the README says ${row.bytes} bytes, ${row.sha}. Vendored files are copied unchanged; a new version goes in a new folder with a new table`);
  }
  if (total > LYRICS_LIB_MAX) fail(`${LYRICS_LIB}/ is ${(total / 1e6).toFixed(1)} MB; the limit is ${LYRICS_LIB_MAX / 1e6} MB`);

  /* Both language choices start on Auto. */
  let lang;
  try {
    const box = {};
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'teacher-quicksong-lyrics.js'), 'utf8'), box, { filename: 'teacher-quicksong-lyrics.js' });
    lang = vm.runInContext('TQS_WORDS_LANG_DEFAULT', box);
  } catch (e) { lang = 'the part would not run: ' + (e && e.message); }
  if (lang !== LYRICS_LANG_DEFAULT) fail(`the Quick song page's language choice starts on ${JSON.stringify(lang)} (TQS_WORDS_LANG_DEFAULT in teacher-quicksong-lyrics.js); pinned ${JSON.stringify(LYRICS_LANG_DEFAULT)} (Auto: English or Spanish, heard)`);

  if (!bad) ok(`lyrics-shape-sim: ${cases} cases pass (pinned ${LYRICS_SHAPE_SIM_PIN}); lyrics-page-sim: ${pageCases} cases pass (pinned ${LYRICS_PAGE_SIM_PIN}); lyrics.html's policy exactly as pinned, first, with its own 2 scripts only; the model's host written once (${host}) and in connect-src; ${LYRICS_MODEL} at ${LYRICS_REVISION.slice(0, 7)} with the pinned dtypes; no Firebase or Google name in its ${LYRICS_PAGE_FILES.length} files; lyrics/ = the ${listed.length} listed files; ${studentFiles} student files and sw.js name none of it; ${rows.length} vendored files match the README's sha256s (${(total / 1e6).toFixed(1)} MB, limit ${LYRICS_LIB_MAX / 1e6} MB); both language choices start on Auto`);
}

export { checkLyricsPage };
