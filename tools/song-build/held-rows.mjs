#!/usr/bin/env node
/* held-rows.mjs — 1bv's CHORD_GRID_HELD_LABELS, counted card by card (play-along builder Part 5, fix round 2,
   2026-12-17). A chord-grid row that opens while a chord is still ringing from the row before draws that chord as
   "(Chord)" at column 0; tools/checks/card-views.mjs counts those rows over every card.chordGrid card in its Full view
   and, on a card with chordVersions, its Power view too, and pins the total. A new song whose rows start mid-chord
   moves that total, so tools/song-build/card-v2.mjs runs this after writing the card and moves the pin by exactly
   the new card's count (the other cards' counts are not its business: a drift there stays red).

     node tools/song-build/held-rows.mjs [--root <checkout>] [--id ca-N]
     node tools/song-build/held-rows.mjs [--root <checkout>] --id ca-N --move-pin --note "<date>: +N, ca-N (<song>)"

   Prints one line: HELD_ROWS {"total":N,"byCard":{"ca-29":n,…}} (with --id, byCard holds that card only; total is
   still every card). --move-pin (the card writers, right after the card is written): CHORD_GRID_HELD_LABELS in
   <root>'s tools/checks/card-views.mjs goes up by ca-N's count, with the note (its "+N" filled in) put first in the
   pin's comment; 0 rows leaves it. It moves by that card only, never to the total: if the other cards no longer add
   up to the old pin it says so (1bv stays red on that drift, which is not the new song's). It loads the site exactly as 1bv does: the 0b render context of <root>'s own
   tools/checks/core.mjs (renderCheck), each card in its OWN view (card-views.mjs inOwnViews, copied here, as checks.mjs runs 1bv), then <root>'s pcLayout / pcGridRows / pcChordGrid, chord mode set through
   caChordModes, the card drawn (caCardBodyHtml) and its view read back through caView. The count is 1bv's own rule (no event starts at the row's first beat,
   and a chord, not a rest, rings through it); 1bv also checks that the label is DRAWN, which this does not. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import vm from 'node:vm';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(fileURLToPath(import.meta.url), '..', '..', '..'));
const ONLY = opt('--id');

const { renderCheck } = await import(pathToFileURL(join(ROOT, 'tools/checks/core.mjs')).href);
/* card-views.mjs's inOwnViews, copied (importing card-views.mjs would import checks.mjs, which runs every check):
   a card with a lyrics view opens on it, so each such card has its own view picked, then let go. */
function inOwnViews(ctx, f) {
  vm.runInContext('(window.CLASS_ACTIVITIES || []).forEach(a => { if (a && caCardViewList(a).length) caCardViewModes[a.id] = caCardViewOwn(caCardViewHost(a)); })', ctx);
  try { return f(); } finally { vm.runInContext('Object.keys(caCardViewModes).forEach(k => delete caCardViewModes[k])', ctx); }
}
const log = console.log;
let r;
console.log = () => {};   // renderCheck prints 0b's lines; this prints only its own
try { r = renderCheck(); } finally { console.log = log; }
if (!r || !r.ctx) { console.error('held-rows: the 0b render context did not load (run node tools/checks.mjs --check and read 0b)'); process.exit(1); }
const ctx = r.ctx;
const fn = (name) => vm.runInContext(`typeof ${name} === "function" ? ${name} : null`, ctx);
const [pcChordGrid, pcGridRows, pcLayout, caCardBodyHtml] = ['pcChordGrid', 'pcGridRows', 'pcLayout', 'caCardBodyHtml'].map(fn);
if (![pcChordGrid, pcGridRows, pcLayout, caCardBodyHtml].every(Boolean)) { console.error('held-rows: pcChordGrid / pcGridRows / pcLayout / caCardBodyHtml is gone'); process.exit(1); }
const acts = vm.runInContext('window.CLASS_ACTIVITIES || []', ctx).filter(a => a && a.card && a.card.chordGrid);
if (ONLY && !acts.some(a => a.id === ONLY)) { console.error(`held-rows: ${ONLY} is not a card.chordGrid card`); process.exit(1); }
const byCard = {};
let total = 0;
inOwnViews(ctx, () => { for (const a of acts) {
  let n = 0;
  for (const mode of ['full', 'power']) {
    if (mode === 'power' && !a.chordVersions) continue;
    let L;
    try {
      vm.runInContext(`caChordModes[${JSON.stringify(a.id)}] = ${JSON.stringify(mode)}`, ctx);
      caCardBodyHtml(a);   // as 1bv: the card is drawn first, then its view's layout is read
      L = pcLayout(vm.runInContext(`caView(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(a.id)}))`, ctx));
    } finally { try { vm.runInContext(`delete caChordModes[${JSON.stringify(a.id)}]`, ctx); } catch { /* as 1bv */ } }
    const bpb = L.tr.beatsPerBar;
    for (const S of L.sections) {
      if (!S || !S.grid) continue;
      const evs = pcChordGrid(S.notes, bpb);
      for (const row of pcGridRows(S, bpb)) {
        if (evs.some(e => Math.abs(e.start - row.b0) < 1e-6)) continue;
        const ring = evs.find(e => e.start < row.b0 - 1e-6 && e.start + e.beats > row.b0 + 1e-6);
        if (ring && !ring.rest) n++;
      }
    }
  }
  total += n;
  if (!ONLY || a.id === ONLY) byCard[a.id] = n;
} });
console.log('HELD_ROWS ' + JSON.stringify({ total, byCard }));
if (args.includes('--move-pin')) {
  if (!ONLY) { console.error('held-rows: --move-pin needs --id'); process.exit(2); }
  const mine = byCard[ONLY], f = join(ROOT, 'tools/checks/card-views.mjs'), t = readFileSync(f, 'utf8');
  const pm = /const CHORD_GRID_HELD_LABELS = (\d+);   \/\/ /.exec(t);
  if (!pm) { console.error('held-rows: tools/checks/card-views.mjs has no CHORD_GRID_HELD_LABELS line'); process.exit(1); }
  const was = Number(pm[1]);
  if (total - mine !== was) console.log(`  ! 1bv CHORD_GRID_HELD_LABELS: the other cards draw ${total - mine} held rows, pinned at ${was} (not ${ONLY}'s change: read 1bv)`);
  if (mine > 0) {
    const note = String(opt('--note') || `+N, ${ONLY}`).replace('+N', `+${mine}`);
    /* a replacer function, so a "$&" or "$'" in the song's title is written as typed */
    writeFileSync(f, t.replace(pm[0], () => `const CHORD_GRID_HELD_LABELS = ${was + mine};   // ${note}, whose rows open on a held chord ${mine} time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). `));
    console.log(`  wrote tools/checks/card-views.mjs: 1bv CHORD_GRID_HELD_LABELS ${was} -> ${was + mine} (${ONLY}: ${mine} row(s) open on a held "(Chord)")`);
  } else console.log(`  1bv CHORD_GRID_HELD_LABELS stays ${was} (${ONLY}: no row opens on a held chord)`);
}
