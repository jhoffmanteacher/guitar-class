#!/usr/bin/env node
/* tools/new-activity.mjs — one command writes a new (non-song) class activity and moves every pin it touches.

   node tools/new-activity.mjs <spec.json> [--dry-run] [--root <site checkout>] [--date YYYY-MM-DD] [--id ca-N]

   Two kinds (work order "token savers", Part D, 2026-12-17):
     "ladder"  a plain step ladder (view 'focus'): steps of one line each, with a tab or a strum board (ca-70).
     "chords"  chord-shape steps: a chord chart beside the directions, an optional chartNote, an optional strum
               board (ca-63, ca-91; memory open-chord-step-layout: no tab that only repeats the chart).
   Songs stay with tools/new-playalong.mjs; exit checks are out of scope.

   It takes the next free id, writes the entry at the end of class-activities.js in the file's own style (comment
   header with the date, "Unplaced: BUILT…"), and moves every pin the experiment found (tools/activity-build/pins.mjs).
   A validator refuses a bad spec before anything is written (tools/activity-build/validate.mjs). --dry-run prints the
   entry and each pin change and writes nothing. It never writes sw.js, CHANGELOG.md or a release date: a new card
   lands undated and invisible until Jonathan dates it in the console. Spec format: tools/activity-build/README.md.

   --id is for proofs only (regenerating a shipped card in a scratch copy with that card taken out). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteReader } from './activity-build/site.mjs';
import { validateSpec } from './activity-build/validate.mjs';
import { buildActivity, activityJs } from './activity-build/entry.mjs';
import { pinEditor, movePins, PinError } from './activity-build/pins.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const dry = args.includes('--dry-run'); if (dry) args.splice(args.indexOf('--dry-run'), 1);
const quiet = args.includes('--quiet'); if (quiet) args.splice(args.indexOf('--quiet'), 1);
const root = path.resolve(flag('--root') || path.join(HERE, '..'));
const dateArg = flag('--date');
const idArg = flag('--id');
const specPath = args[0];
const die = (msg, code = 1) => { console.error(`new-activity: ${msg}`); process.exit(code); };

if (!specPath || args.length !== 1) die('usage: node tools/new-activity.mjs <spec.json> [--dry-run] [--root <dir>] [--date YYYY-MM-DD]', 2);
let spec;
try { spec = JSON.parse(fs.readFileSync(specPath, 'utf8')); } catch (e) { die(`could not read the spec ${specPath}: ${e.message}`, 2); }
if (!fs.existsSync(path.join(root, 'class-activities.js'))) die(`${root} has no class-activities.js: --root must be a site checkout.`, 2);

const reader = siteReader(root);
const refusals = validateSpec(spec, reader);
if (refusals.length) {
  console.error(`new-activity: the spec is refused, nothing was written (${refusals.length} problem${refusals.length === 1 ? '' : 's'}):`);
  for (const r of refusals) console.error(`  ✗ ${r}`);
  process.exit(1);
}

const d = new Date();
const date = dateArg || spec.date || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const next = reader.nextId();
let id = next.id;
if (idArg) {
  if (!/^ca-\d+$/.test(idArg)) die('--id must look like ca-N.', 2);
  if (reader.activities().some((x) => x.id === idArg)) die(`${idArg} is already in class-activities.js: --id is for regenerating a card that a scratch copy has taken out.`, 2);
  id = idArg;
}
const a = buildActivity(spec, id, reader);
const js = activityJs(a, spec, { date, unitName: spec.forUnit != null ? reader.unitName(spec.forUnit) : null });

const ed = pinEditor(reader);
try { movePins(ed, { a, id, js, date, spec, reader }); }
catch (e) { if (e instanceof PinError) die(`${e.message}\nNothing was written.`); throw e; }

/* The written text must run and give back exactly the activity built from the spec. */
const after = reader.activities(ed.textOf('class-activities.js'));
const got = after.find((x) => x.id === id);
if (!got || JSON.stringify(got) !== JSON.stringify(a)) die('the entry as written does not read back as the activity built from the spec (a tool bug). Nothing was written.');
if (after.length !== reader.activities().length + 1) die('the edit changed the number of activities by something other than one (a tool bug). Nothing was written.');

if (dry) {
  console.log(`── ${id} (dry run: nothing written; root ${root}) ──`);
  console.log(js);
  console.log('\n── pin changes ──');
  console.log(ed.describe());
} else {
  for (const [file, f] of ed.files) {
    if (reader.rd(file) !== f.before) die(`${file} changed while the tool ran; nothing more was written. Run it again.`);
  }
  for (const [file, f] of ed.files) fs.writeFileSync(reader.abs(file), f.text);
  if (!quiet) {
    console.log(`new-activity: wrote ${id} "${a.title}" and moved ${[...ed.files.values()].reduce((n, f) => n + f.changes.length, 0)} pins in ${ed.files.size} files:`);
    for (const [file, f] of ed.files) console.log(`  ${file}: ${f.changes.map((c) => c.what).join('; ')}`);
  }
}
if (!quiet) {
  console.log(`
Next:
  1. node tools/checks.mjs --check --skip-links      (while working), then the full node tools/checks.mjs before a push
     (it rewrites sw.js's CACHE_VERSION; this tool never touches sw.js).
  2. Screenshot the card at 1366×657, EN and ES, and the console's Preview tab (CLAUDE.md "Start here" step 4).
  3. If a student will see it: a dated top CHANGELOG.md entry from the student's view, e.g.
     "${date} — New class activity: ${a.title}." (this tool never writes CHANGELOG.md).
  4. ${id} lands undated and invisible: Jonathan places it on the console's Class activities board${a.forUnit ? ` (Built column, "Built for Unit ${a.forUnit}")` : ''} and sets its release date there.`);
}
