#!/usr/bin/env node
/* ════════════════════════════════════════════════════════════════════
   RULE ZERO PROOF — quiz-giveaways work order, 2026-09-19

   Loads every module-N.js twice — once from a git ref (the base commit)
   and once from the working tree — and proves that this edit was
   TEXT-ONLY:

     A. STRUCTURE is identical. Same sets, same stations, same sections
        in the same order (ordinary titles may be reworded; a kind-tagged
        or tuning warm-up title may not), same step count, same
        step labels in the same order, same skills in the same order.
        Nothing added, removed or moved, so no positional progress key
        (`${setId}-${station}-sec${gi}-${i}`) can have shifted.

     B. KEYED MCs in Modules 1..FROZEN_THROUGH, and in the next module (the one
        the class is about to enter, 2026-11-13), are BYTE-IDENTICAL —
        `choices`, `choices_es` and `answer`. The keyed path persists the
        chosen choice's TEXT, so a reworded choice orphans every stored
        pick. Students are in Module 2 (Jonathan, 2026-09-19). The English
        `prompt` too (2026-11-13): it seeds the choice shuffle.

   tools/checks.mjs 1dl runs this file against the push's base whenever a
   module file changed, so A, B and D fail the commit, the push and
   GitHub's run on their own.

     C. KEYED MCs in Modules above that MAY differ — every difference is
        printed in full, before and after, so it can be read rather than
        trusted.

     D. PRACTICE MCs (on a skill) keep their choice COUNT and their
        `answer` INDEX everywhere. The practice panel persists the index,
        so wording may change but the order may not.

     E. Every other student-facing text field that changed is printed.

   Usage:  node tools/rule-zero-proof.mjs [base-ref]      (default: origin/main)
   Exit code is non-zero if A, B or D fails.
   ════════════════════════════════════════════════════════════════════ */

import { readFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv.slice(2).find(a => !a.startsWith('--')) || 'origin/main';
/* --frozen-through=N / --open-through=N can only RAISE the numbers below:
   checks.mjs 1dl passes the base's numbers, so a push that lowers them here is
   still judged by the numbers students already rely on (review R2-1). */
const flagNum = name => { const a = process.argv.find(x => x.startsWith(`--${name}=`)); const n = a ? Number(a.split('=')[1]) : NaN; return Number.isFinite(n) ? n : -1; };
const FROZEN_THROUGH_PINNED = 4;   // students are in Modules 1..4 (raised 3→4 on 2026-12-17 as the class moved to Module 4; 2→3 on 2026-10-01); never lowered: module progress is never wiped (Jonathan, 2026-11-13)
const FROZEN_THROUGH = Math.max(FROZEN_THROUGH_PINNED, flagNum('frozen-through'));

const C = { red:'\x1b[31m', green:'\x1b[32m', yellow:'\x1b[33m', dim:'\x1b[2m', bold:'\x1b[1m', reset:'\x1b[0m' };
const ok   = m => console.log(`${C.green}✓${C.reset} ${m}`);
const err  = m => console.log(`${C.red}✗${C.reset} ${m}`);
const head = m => console.log(`\n${C.bold}${m}${C.reset}`);
let problems = 0;
const fail = m => { err(m); problems++; };

const MODULE_FILES = readdirSync(ROOT)
  .filter(f => /^module-\d+\.js$/.test(f))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

function gitShow(ref, path) {
  /* A module file the base does not have yet (a new module-14.js) is all new:
     no sets at the base, so nothing it holds can have moved. */
  if (/^module-\d+\.js$/.test(path) && spawnSync('git', ['cat-file', '-e', `${ref}:${path}`], { cwd: ROOT }).status !== 0) return '';
  const r = spawnSync('git', ['show', `${ref}:${path}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git show ${ref}:${path} failed: ${r.stderr.trim()}`);
  return r.stdout;
}

/* Load one module file's Sets exactly the way checks.mjs (and the browser) does. */
function loadSets(configSrc, moduleSrc, filename) {
  const sandbox = { console: { log(){}, warn(){}, error(){} } };
  vm.createContext(sandbox);
  vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
  vm.runInContext(moduleSrc, sandbox, { filename });
  return vm.runInContext('SETS', sandbox) || [];
}

function loadAll(read) {
  const configSrc = read('config-main.js');
  const sets = [];
  for (const f of MODULE_FILES) sets.push(...loadSets(configSrc, read(f), f));
  return sets;
}

const baseSets = loadAll(p => gitShow(BASE, p));
const headSets = loadAll(p => readFileSync(join(ROOT, p), 'utf8'));

/* ── shared walkers ───────────────────────────────────────────────── */
const sectionsOf = st => st.sections || (st.steps ? [{ title: '', steps: st.steps }] : []);

/* Every MC in a set, with a STABLE identity that does not depend on the
   wording we are about to change: where it lives, not what it says. */
function mcsOf(set) {
  const out = new Map();
  for (const stId of Object.keys(set.stations || {})) {
    sectionsOf(set.stations[stId]).forEach((sec, si) => {
      (sec.steps || []).forEach((step, i) => {
        const r = step.response;
        if (r && r.type === 'mc')
          out.set(`${set.id}·${stId}·sec${si}·step${i}`, { kind: 'graded', mc: r, label: step.label, moduleNum: Number(set.moduleNum) });
      });
    });
  }
  (Array.isArray(set.skills) ? set.skills : []).forEach(sk => {
    if (sk && sk.practice && sk.practice.type === 'mc')
      out.set(`skill ${sk.id}`, { kind: 'practice', mc: sk.practice, label: sk.text, moduleNum: Number(set.moduleNum) });
  });
  return out;
}

/* A structural skeleton that ignores every text field a reword touches. */
function skeleton(sets) {
  return sets.map(s => ({
    id: s.id, moduleNum: s.moduleNum, label: s.label,
    stations: Object.keys(s.stations || {}).sort().map(stId => ({
      stId,
      sections: sectionsOf(s.stations[stId]).map(sec => ({
        title: sec.title, kind: sec.kind || null,
        steps: (sec.steps || []).map(st => ({
          label: st.label,
          hidden: st.hidden === true,
          responseType: st.response ? st.response.type : null,
          choiceCount: st.response && Array.isArray(st.response.choices) ? st.response.choices.length : null,
        })),
      })),
    })),
    skills: (Array.isArray(s.skills) ? s.skills : []).map(sk => ({
      id: sk.id, practiceType: sk.practice ? sk.practice.type : null,
      choiceCount: sk.practice && Array.isArray(sk.practice.choices) ? sk.practice.choices.length : null,
    })),
  }));
}

/* ── A. structure ─────────────────────────────────────────────────── */
/* Three regimes, because what a student can LOSE differs by module
   (Chromebook + review-fixes work order, push 2, 2026-09-20).

   The thing being protected is always the same: a step's progress key is
   `${setId}-${station}-sec${gi}-${i}`, so a step that changes INDEX takes
   a student's tick with it, and a section that changes index takes every
   step after it.

     Modules 1..FROZEN_THROUGH  students are in here. Step labels must
                                match BY INDEX; new steps only at the tail
                                of a section. No renames — a rename here
                                would hide an insertion from this check.
     FROZEN_THROUGH+1..OPEN_THROUGH   (Modules 4..6 since 2026-10-01, when
                                the class reached Module 3 and
                                FROZEN_THROUGH went 2 -> 3.) Nobody has
                                reached these, so a step may be INSERTED
                                anywhere inside an existing section. Old
                                labels must still appear in the same
                                relative order; every added step prints.
     Everything above           count and order identical; a rename is
                                allowed and printed.

   In every regime the SECTIONS themselves are fixed — same count, same
   order, same kind — because that is what `gi` is built from. A section
   TITLE may be reworded (it moves no key); the rename is printed.

   That now holds in the frozen regime too (Jonathan, 2026-10-16: Module
   3's headings had stopped matching their cards). Until then a frozen
   module failed on ANY retitle, which is how Module 2's "4-bar melody"
   heading sat on a 2-bar TAB all autumn. No saved key reads a title
   (app.js builds every key from set id, station, gi and index). Two
   kinds of title still fail in a frozen module, because code reads them:
   any section with a `kind` (checks.mjs 1r and 1ad tie each kind to its
   exact title), and the tuning warm-up title, which app.js keeps as a
   backstop for `storageSections()`. Step LABELS stay frozen by index —
   they are how this check sees an insertion. */
const LOAD_BEARING_TITLE = 'Warm-up — tuning check (Module 1)';
const OPEN_THROUGH = Math.max(6, flagNum('open-through'));   // never lowered either
function lcs(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const keptA = new Set(), keptB = new Set();
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { keptA.add(i); keptB.add(j); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return { keptA, keptB };
}
head(`A. Structure vs ${BASE}`);
{
  const notes = [];
  const idx = sets => new Map(sets.map(s => [s.id, s]));
  const baseById = idx(baseSets), headById = idx(headSets);
  let sets = 0, secs = 0, steps = 0, added = 0, renamed = 0;

  /* A set id is a progress key prefix: one the base had must still be there.
     A NEW set moves no key (keys are by id, not by position), so it prints. */
  const baseIds = [...baseById.keys()], headIds = [...headById.keys()];
  const goneSets = baseIds.filter(id => !headById.has(id));
  if (goneSets.length) fail(`set${goneSets.length === 1 ? '' : 's'} ${goneSets.join(', ')} removed or renamed — a set id is the prefix of every progress key in it`);
  headIds.filter(id => !baseById.has(id)).forEach(id => notes.push(`   ${C.bold}${id}${C.reset} NEW set (Module ${headById.get(id).moduleNum}) — no saved key yet`));

  for (const [id, hs] of headById) {
    const bs = baseById.get(id);
    if (!bs) continue;
    sets++;
    const mod = Number(hs.moduleNum);
    const regime = mod <= FROZEN_THROUGH ? 'frozen' : mod <= OPEN_THROUGH ? 'open' : 'stable';
    const stIds = [...new Set([...Object.keys(bs.stations || {}), ...Object.keys(hs.stations || {})])].sort();
    for (const stId of stIds) {
      const bSecs = sectionsOf((bs.stations || {})[stId] || {});
      const hSecs = sectionsOf((hs.stations || {})[stId] || {});
      if (bSecs.length !== hSecs.length) {
        fail(`${id}·${stId}: section COUNT changed ${bSecs.length} → ${hSecs.length} — every gi after the change moves`);
        continue;
      }
      bSecs.forEach((bSec, si) => {
        const hSec = hSecs[si];
        secs++;
        if ((bSec.kind || null) !== (hSec.kind || null))
          fail(`${id}·${stId}·sec${si}: section kind changed ${bSec.kind || 'none'} → ${hSec.kind || 'none'}`);
        if (bSec.title !== hSec.title) {
          const loadBearing = bSec.kind || hSec.kind || bSec.title === LOAD_BEARING_TITLE || hSec.title === LOAD_BEARING_TITLE;
          if (regime === 'frozen' && loadBearing) fail(`${id}·${stId}·sec${si}: ${bSec.kind || hSec.kind ? `kind:'${bSec.kind || hSec.kind}'` : 'tuning warm-up'} section retitled in a module students are in — code reads this title`);
          else { renamed++; notes.push(`   ${C.bold}${id}·${stId}·sec${si}${C.reset} section retitled\n     ${C.red}-${C.reset} ${JSON.stringify(bSec.title)}\n     ${C.green}+${C.reset} ${JSON.stringify(hSec.title)}`); }
        }
        const bl = (bSec.steps || []).map(x => x.label ?? '');
        const hl = (hSec.steps || []).map(x => x.label ?? '');
        steps += hl.length;
        if (regime === 'frozen') {
          // by index, appends only
          for (let i = 0; i < bl.length; i++) {
            if (hl[i] !== bl[i])
              fail(`${id}·${stId}·sec${si}·step${i}: step at this index changed in a module students are in — ${JSON.stringify(bl[i])} → ${JSON.stringify(hl[i] ?? '(gone)')}`);
          }
          for (let i = bl.length; i < hl.length; i++) {
            added++;
            notes.push(`   ${C.bold}${id}·${stId}·sec${si}${C.reset} step APPENDED at index ${i}: ${C.green}${JSON.stringify(hl[i])}${C.reset}`);
          }
        } else {
          const { keptA, keptB } = lcs(bl, hl);
          const lostAll = bl.filter((_, i) => !keptA.has(i));
          const gainedAll = hl.map((l, i) => [l, i]).filter(([, i]) => !keptB.has(i));
          /* LCS reports a swapped pair as one label lost + one gained, which
             used to print as a harmless "step relabelled" and pass whenever
             the count held (2026-10-11 review). A label LCS dropped that is
             still in the head list (as many times as in the base) was not
             renamed — it MOVED, and its index is its progress key. Same for
             a gained label the base already had. Counting copies keeps a
             duplicate label that was genuinely added or removed out of it;
             the count checks below catch those. A true rename (label gone
             from the other side) still only prints. */
          const tally = a => a.reduce((t, l) => t.set(l, (t.get(l) || 0) + 1), new Map());
          const bc = tally(bl), hc = tally(hl);
          const moved = [...new Set([
            ...lostAll.filter(l => (hc.get(l) || 0) >= bc.get(l)),
            ...gainedAll.map(([l]) => l).filter(l => (bc.get(l) || 0) >= hc.get(l)),
          ])];
          if (moved.length)
            fail(`${id}·${stId}·sec${si}: step(s) MOVED ${JSON.stringify(moved)} — progress keys follow index`);
          const lost = lostAll.filter(l => !moved.includes(l));
          const gained = gainedAll.filter(([l]) => !moved.includes(l));
          if (regime === 'stable' && (lost.length || gained.length || bl.length !== hl.length)) {
            if (bl.length !== hl.length)
              fail(`${id}·${stId}·sec${si}: step COUNT changed ${bl.length} → ${hl.length} above Module ${OPEN_THROUGH} — every later key in this section moves`);
            lost.forEach((l, k) => { renamed++; notes.push(`   ${C.bold}${id}·${stId}·sec${si}${C.reset} step relabelled\n     ${C.red}-${C.reset} ${JSON.stringify(l)}\n     ${C.green}+${C.reset} ${JSON.stringify((gained[k] || [''])[0])}`); });
          } else if (regime === 'open') {
            if (hl.length < bl.length)
              fail(`${id}·${stId}·sec${si}: step COUNT dropped ${bl.length} → ${hl.length} — steps may be added inside a section here, never removed`);
            lost.forEach((l, k) => { renamed++; notes.push(`   ${C.bold}${id}·${stId}·sec${si}${C.reset} step relabelled\n     ${C.red}-${C.reset} ${JSON.stringify(l)}\n     ${C.green}+${C.reset} ${JSON.stringify((gained[k] || [''])[0])}`); });
            gained.slice(lost.length).forEach(([l, i]) => {
              added++;
              notes.push(`   ${C.bold}${id}·${stId}·sec${si}${C.reset} step INSERTED at index ${i}: ${C.green}${JSON.stringify(l)}${C.reset}`);
            });
          }
        }
      });
    }
    // skills: ids and count are progress keys of their own
    const bSk = (Array.isArray(bs.skills) ? bs.skills : []).map(k => k.id).join('|');
    const hSk = (Array.isArray(hs.skills) ? hs.skills : []).map(k => k.id).join('|');
    if (bSk !== hSk) fail(`${id}: the skill id list changed — skill progress is keyed by skill.id`);
  }
  if (!problems) {
    ok(`${sets} sets · ${secs} sections · ${steps} steps · every section in place, every old step still present and in order — no progress key moved`);
    if (added)   ok(`${added} step${added === 1 ? '' : 's'} added (Modules ${FROZEN_THROUGH + 1}–${OPEN_THROUGH} may gain steps inside a section; Modules 1–${FROZEN_THROUGH} only at the tail)`);
    if (renamed) ok(`${renamed} title/label reworded — listed below, none of them moves a key`);
  }
  if (notes.length) { console.log(''); notes.forEach(n => console.log(n)); }
}

/* ── B/C/D. the MCs ───────────────────────────────────────────────── */
const baseMc = new Map(), headMc = new Map();
for (const s of baseSets) for (const [k, v] of mcsOf(s)) baseMc.set(k, v);
for (const s of headSets) for (const [k, v] of mcsOf(s)) headMc.set(k, v);

const fp = mc => JSON.stringify({ choices: mc.choices, choices_es: mc.choices_es, answer: mc.answer });
const q = s => JSON.stringify(s);
const changedGraded = [], changedPractice = [];
/* A frozen keyed MC may be reworded when `renamedChoices` (read by the
   renderer in app.js) maps every old English choice to a new one: same count,
   no two old picks landing on one new choice, and the keyed one still keyed. */
/* renamedChoices is read ONE hop, at render time (app/lesson.js, the step's
   respHtml: `if(ren && hasOwnProperty(ren, stored)) stored = ren[stored]`):
   a saved text that is a key shows as its value, and nothing follows that
   value further. So the map must be FLAT (review round 4, 2026-11-14: a
   second reword orphaned the picks made under the first):
   - every value is one of today's English choices (no chain A → B → C, no
     rename to a text that is not a choice);
   - no key is one of today's choices (a pick of that choice would show as
     another one; a cycle needs this);
   - against the base: every text the base's map named is still a key, and
     every text students could have saved (the base's keys and the base's
     choices) still shows as the choice it showed as before, carried through
     this reword. Keys are only ever added. */
function renameProblems(bm, hm) {
  const out = [];
  const ren = hm.renamedChoices, bren = bm && bm.renamedChoices;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const hc = Array.isArray(hm.choices) ? hm.choices : [];
  if (ren !== undefined && (!ren || typeof ren !== 'object' || Array.isArray(ren))) return ['renamedChoices is not an { old text: new choice } object'];
  const map = ren || {};
  for (const [k, v] of Object.entries(map)) {
    if (typeof v !== 'string' || !hc.includes(v)) out.push(`${q(k)} → ${q(v)}, which is not one of today's choices${typeof v === 'string' && own(map, v) ? ` (a chain: ${q(v)} → ${q(map[v])}; the app reads one step, so write ${q(k)} → today's choice)` : ''}`);
    if (hc.includes(k)) out.push(`${q(k)} is one of today's choices and also a key, so a pick of it would show as ${q(v)}`);
  }
  if (!bm || !Array.isArray(bm.choices)) return out;
  const show = (m, cs, t) => cs.includes(t) ? t : (m && own(m, t) ? m[t] : undefined);   // what a saved text shows as
  const carry = t => hc.includes(t) ? t : (own(map, t) ? map[t] : undefined);          // a base choice, through this reword
  const saved = [...new Set([...Object.keys(bren && typeof bren === 'object' ? bren : {}), ...bm.choices])];
  for (const t of saved) {
    const was = show(bren, bm.choices, t);
    if (was === undefined) continue;                                                    // showed nothing before either
    const want = carry(was), now = show(map, hc, t);
    if (bren && own(bren, t) && !own(map, t) && !hc.includes(t)) out.push(`${q(t)} was a key of the base's renamedChoices and is gone from it: picks saved under it show nothing`);
    else if (now !== want) out.push(`a pick saved as ${q(t)} showed as ${q(was)} and now shows as ${now === undefined ? 'nothing' : q(now)}${want === undefined ? '' : `, not ${q(want)}`}`);
  }
  return out;
}
const FLAT_HOW = 'Write it flat: every text students may have saved, from EVERY earlier wording (the old map\'s keys too), as a key straight to today\'s choice, e.g. { "first text": "today", "second text": "today" }.';
function renameMapped(bm, hm) {
  const ren = hm.renamedChoices || {};
  const to = c => Object.prototype.hasOwnProperty.call(ren, c) ? ren[c] : c;
  if (!Array.isArray(bm.choices) || !Array.isArray(hm.choices) || bm.choices.length !== hm.choices.length) return false;
  const mapped = bm.choices.map(to);
  if (new Set(mapped).size !== mapped.length || !mapped.every(c => hm.choices.includes(c))) return false;
  return mapped[bm.answer] === hm.choices[hm.answer];
}

/* B covers the frozen modules AND the next one: FROZEN_THROUGH is raised when
   the class ENTERS a module, and the keyed quizzes of the module after it are
   frozen automatically (CLAUDE.md "Three regimes"; checks.mjs 1dl). That module
   is in the open regime, where a step may be inserted anywhere in a section, so
   its quizzes are matched by their step's LABEL within the section (section A
   proves old labels keep their relative order), not by index (review R2-2). */
const FREEZE_AHEAD = 1;
const NEXT = FROZEN_THROUGH + FREEZE_AHEAD;
const secOf = k => k.replace(/·step\d+$/, '');
const pairNext = (() => {
  // base key → head key for the graded MCs of Module NEXT, by section + label + occurrence
  const group = (m) => { const g = new Map(); for (const [k, v] of m) { if (v.kind !== 'graded' || v.moduleNum !== NEXT) continue; const gk = `${secOf(k)}\u0001${v.label}`; if (!g.has(gk)) g.set(gk, []); g.get(gk).push(k); } return g; };
  const bg = group(baseMc), hg = group(headMc), pairs = new Map();
  for (const [gk, bl] of bg) { const hl = hg.get(gk) || []; bl.forEach((bk, i) => { if (hl[i]) pairs.set(bk, hl[i]); }); }
  return pairs;
})();
const headToBase = new Map([...pairNext].map(([b, h]) => [h, b]));
const whereMod = m => m === NEXT ? `in Module ${NEXT}, the module the class is about to enter (CLAUDE.md, Three regimes)` : 'in a module students are in';
head(`B. Keyed MC choices and English prompts frozen in Modules 1–${FROZEN_THROUGH} and Module ${NEXT} (about to be entered)`);
const pairedRen = new Set();
{
  let frozen = 0, broken = 0;
  for (const [k, h] of headMc) {
    if (h.kind !== 'graded' || h.moduleNum > NEXT) continue;
    const b = h.moduleNum === NEXT ? baseMc.get(headToBase.get(k)) : baseMc.get(k);
    /* A new keyed MC on a step that was already there orphans no saved
       answer (section A has proved every step kept its place), so it prints
       instead of failing (Jonathan, 2026-10-19). */
    if (!b) { ok(`${k} — "${h.label}": keyed MC ADDED ${h.moduleNum === NEXT ? `in Module ${NEXT}` : 'in a frozen module'} — no saved answer to orphan`); console.log(`   + ${q(h.mc.choices)}`); continue; }
    frozen++;
    /* The ENGLISH prompt is frozen too (CLAUDE.md "Never": "reword a keyed MC's
       choices — or its English prompt — in a frozen module"): it is half of the
       shuffle's seed (mcSeed() in app/drills.js, read by mcOrder() in app/lesson.js), so a
       reworded prompt deals every student a new choice order on a card they have
       already answered. renamedChoices does not cover it. prompt_es may change
       (it seeds nothing). Added 2026-11-13 with checks.mjs 1dl. */
    if (q(b.mc.prompt) !== q(h.mc.prompt)) {
      fail(`${k} — "${h.label}": keyed MC's English prompt changed ${whereMod(h.moduleNum)}. The prompt seeds the choice shuffle, so every student would see this card's choices in a new order. Keep the old prompt; a reword needs a one-time move of saved answers (skill summer-reset).`);
      broken++;
      console.log(`   - ${q(b.mc.prompt)}\n   + ${q(h.mc.prompt)}`);
    }
    const renBad = renameProblems(b.mc, h.mc);
    pairedRen.add(h);
    if (renBad.length) {
      fail(`${k} — "${h.label}": keyed MC's renamedChoices would leave saved picks showing the wrong choice or none ${whereMod(h.moduleNum)}: ${renBad.join('; ')}. ${FLAT_HOW}`);
      broken++;
      console.log(`   - renamedChoices ${q(b.mc.renamedChoices)}
   + renamedChoices ${q(h.mc.renamedChoices)}
   + choices ${q(h.mc.choices)}`);
    } else if (fp(b.mc) !== fp(h.mc) && renameMapped(b.mc, h.mc)) {
      frozen--; ok(`${k} — "${h.label}": keyed MC reworded with renamedChoices — every old pick maps to a new choice, the keyed one to the keyed one`);
      console.log(`   - ${q(b.mc.choices)}\n   + ${q(h.mc.choices)}`);
    } else if (fp(b.mc) !== fp(h.mc)) {
      fail(`${k} — "${h.label}": keyed MC changed ${whereMod(h.moduleNum)}. Students store their pick as TEXT, so this orphans every answer already given. Reword only with an old→new map (response.renamedChoices).`);
      broken++;
      console.log(`   - ${q(b.mc.choices)}\n   + ${q(h.mc.choices)}`);
      console.log(`   - ${q(b.mc.choices_es)}\n   + ${q(h.mc.choices_es)}`);
      console.log(`   - answer ${b.mc.answer}  + answer ${h.mc.answer}`);
    }
  }
  /* The loop above only walks the HEAD's MCs, so a frozen keyed MC that
     was removed (or turned into another response type) passed here — only
     checks.mjs 1ap caught it (2026-10-11 review). Walk the base too. */
  for (const [k, b] of baseMc) {
    if (b.kind !== 'graded' || b.moduleNum > NEXT) continue;
    if (b.moduleNum === NEXT ? pairNext.has(k) : headMc.has(k)) continue;
    fail(`${k} — "${b.label}": keyed MC is GONE ${whereMod(b.moduleNum)} (no keyed MC on a step labelled ${q(b.label)} in that section any more). Its stored picks are orphaned.`);
    broken++;
  }
  if (!broken) ok(`${frozen} keyed MCs in Modules 1–${NEXT} are byte-identical (choices, choices_es, answer, English prompt)`);
}
/* Every other keyed MC with a renamedChoices map (a new one in a frozen module, or any module above): the map
   must be flat too, or the one-hop read in app/lesson.js shows a wrong choice or none. */
{
  let maps = pairedRen.size ? [...pairedRen].filter(h => h.mc.renamedChoices).length : 0, bad = 0;
  for (const [k, h] of headMc) {
    if (h.kind !== 'graded' || pairedRen.has(h) || h.mc.renamedChoices === undefined) continue;
    maps++;
    const p = renameProblems(null, h.mc);
    if (p.length) { fail(`${k} — "${h.label}": renamedChoices is not flat: ${p.join('; ')}. ${FLAT_HOW}`); bad++; }
  }
  if (!bad) ok(`${maps} renamedChoices map${maps === 1 ? '' : 's'}, every one flat (each key a text no longer offered, each value one of today's choices; app/lesson.js reads one step)`);
}

head(`C. Keyed MC changes above Module ${NEXT} (expected — nobody has reached them)`);
for (const [k, h] of headMc) {
  if (h.kind !== 'graded' || h.moduleNum <= NEXT) continue;
  const b = baseMc.get(k);
  if (!b) { console.log(`   ${k}: NEW keyed MC`); continue; }
  const fields = ['prompt', 'prompt_es', 'answer', 'explain', 'explain_es'];
  const diffs = [];
  if (fp(b.mc) !== fp(h.mc)) diffs.push('choices');
  for (const f of fields) if (q(b.mc[f]) !== q(h.mc[f])) diffs.push(f);
  if (!diffs.length) continue;
  changedGraded.push(k);
  console.log(`\n${C.bold}   ${k} — ${h.label}${C.reset}   ${C.dim}(${[...new Set(diffs)].join(', ')})${C.reset}`);
  for (const f of ['prompt', 'prompt_es', 'choices', 'choices_es', 'answer', 'explain', 'explain_es']) {
    if (q(b.mc[f]) === q(h.mc[f])) continue;
    console.log(`     ${f}\n       ${C.red}-${C.reset} ${q(b.mc[f])}\n       ${C.green}+${C.reset} ${q(h.mc[f])}`);
  }
}
if (!changedGraded.length) console.log('   (none)');
else console.log(`\n   ${changedGraded.length} keyed MC${changedGraded.length === 1 ? '' : 's'} changed: ${changedGraded.join(', ')}`);

head('D. Practice MCs keep their choice order (answer index + count unchanged)');
{
  let checked = 0, broken = 0;
  for (const [k, h] of headMc) {
    if (h.kind !== 'practice') continue;
    const b = baseMc.get(k);
    if (!b) {
      // On a skill that is new too (a new set or module) nothing is stored yet; on an old skill a stored index would now mean a different choice.
      if (!baseSets.some(s => (s.skills || []).some(sk => sk && `skill ${sk.id}` === k))) { ok(`${k}: practice MC on a NEW skill — nothing stored yet`); continue; }
      fail(`${k}: practice MC is NEW — a stored index would now mean a different choice`); broken++; continue;
    }
    checked++;
    if (b.mc.answer !== h.mc.answer) { fail(`${k}: practice MC answer index moved ${b.mc.answer} → ${h.mc.answer} — stored picks are INDEXES`); broken++; }
    if ((b.mc.choices || []).length !== (h.mc.choices || []).length) { fail(`${k}: practice MC choice count changed ${(b.mc.choices||[]).length} → ${(h.mc.choices||[]).length}`); broken++; }
    const fields = ['prompt', 'prompt_es', 'explain', 'explain_es'];
    const diffs = [];
    if (fp(b.mc) !== fp(h.mc)) diffs.push('choices');
    for (const f of fields) if (q(b.mc[f]) !== q(h.mc[f])) diffs.push(f);
    if (diffs.length) changedPractice.push([k, h, b, [...new Set(diffs)]]);
  }
  if (!broken) ok(`${checked} practice MCs all keep their choice count and keyed index`);
}
if (changedPractice.length) {
  head('D2. Practice MC wording changes (order held, index held)');
  for (const [k, h, b, diffs] of changedPractice) {
    console.log(`\n${C.bold}   ${k} — ${h.label}${C.reset}   ${C.dim}(${diffs.join(', ')}; answer stays index ${h.mc.answer})${C.reset}`);
    for (const f of ['prompt', 'prompt_es', 'choices', 'choices_es', 'explain', 'explain_es']) {
      if (q(b.mc[f]) === q(h.mc[f])) continue;
      console.log(`     ${f}\n       ${C.red}-${C.reset} ${q(b.mc[f])}\n       ${C.green}+${C.reset} ${q(h.mc[f])}`);
    }
  }
}

/* ── E. any other student-facing step text that changed ───────────── */
head('E. Other student-facing step text changed');
{
  const textOf = sets => {
    const m = new Map();
    for (const s of sets) for (const stId of Object.keys(s.stations || {}))
      sectionsOf(s.stations[stId]).forEach((sec, si) => (sec.steps || []).forEach((st, i) => {
        for (const f of ['label', 'label_es', 'text', 'text_es', 'hint', 'hint_es', 'stuck', 'stuck_es', 'levelUp', 'levelUp_es'])
          if (st[f] !== undefined) m.set(`${s.id}·${stId}·sec${si}·step${i}|${f}`, st[f]);
      }));
    return m;
  };
  const a = textOf(baseSets), b = textOf(headSets);
  let n = 0;
  for (const [k, v] of b) if (a.has(k) && a.get(k) !== v) {
    n++;
    console.log(`\n   ${C.bold}${k}${C.reset}\n     ${C.red}-${C.reset} ${q(a.get(k))}\n     ${C.green}+${C.reset} ${q(v)}`);
  }
  if (!n) console.log('   (none)');
  else console.log(`\n   ${n} step text field${n === 1 ? '' : 's'} changed`);
}

console.log('');
if (problems) { err(`${problems} Rule Zero violation${problems === 1 ? '' : 's'}`); process.exit(1); }
ok('Rule Zero holds: text-only, structure untouched, frozen modules byte-identical');
