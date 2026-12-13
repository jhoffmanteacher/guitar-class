/* tools/checks/content.mjs — activity and module content rules: size, budgets, Daily 5, watch steps, strum lines,
   beats, the cure's chorus, Journey buttons, paging, the Guitar toggle.
   Sections: 1am, 1aq, 1ar, 1ar2, 1as, 1an, 1aw, 1ax, 1ay, 1az, 1ba, 1bb, 1be.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, warn, err, head, TALLY, MODULE_FILES, TAB_PAGES, htmlTagAttrs } from './lib.mjs';
import { caLongestRoute } from './activities.mjs';
import { audioInfo, newTally, privateNote } from './audio.mjs';

/* ════════════════════════════════════════════════════════════════════
   1am. ACTIVITY SIZE — practice-chunks work order, 2026-09-19, Phase 4.
   Warns (does not fail the push) when a non-check class activity has more
   than 7 steps or more than 600 words of English step text — the same
   ceiling item 3o trimmed ca-17 to (976 words / 9 steps down to 597 words
   / 7 steps). A warning, not a hard fail: a future activity might
   legitimately need more room once; the point is the same nudge 3o
   answered, not a hard wall nobody can cross.
   ════════════════════════════════════════════════════════════════════ */
function checkActivitySize() {
  head('1am. Activity size — steps and word count');
  let src;
  try { src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); }
  catch { return; }  // reported by 1d
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { filename: 'class-activities.js' }); }
  catch { return; }  // reported by 1d
  const activities = sandbox.CLASS_ACTIVITIES || [];
  let flagged = 0;
  for (const a of activities) {
    if (!a || a.kind === 'check' || !Array.isArray(a.steps)) continue;
    // A paths activity (ca-46) is as long as its LONGEST route: one path's steps plus the shared ones.
    const stepCount = caLongestRoute(a).length;
    const words = caLongestRoute(a).reduce((n, s) => {
      const stripped = ((s && s.text) || '').replace(/<[^>]+>/g, ' ').trim();
      return n + (stripped ? stripped.split(/\s+/).length : 0);
    }, 0);
    if (stepCount > 7 || words > 600) {
      warn(`${a.id} ("${a.title}"): ${stepCount} steps, ${words} EN words of step text — over the 7-step/600-word guideline (item 3o's own trim target)`);
      TALLY.warnings++; flagged++;
    }
  }
  if (flagged === 0) ok('every non-check class activity is within the 7-step/600-word guideline (ca-17 confirmed trimmed)');
}

/* ════════════════════════════════════════════════════════════════════
   1aq. A RHYTHM TAB THAT CLAIMS EVEN NOTES — Happy Birthday is a 3/4
   tune with a two-note pickup, and until 2026-09-20 every one of its 20
   tab phrases carried no `beats` at all, so buildTab()'s player and the
   step text's "one note per beat" together taught it as six equal
   notes. Fails the push when a step whose tab is a Happy Birthday
   phrase has no note carrying `beats`, or when such a step's own text
   still claims one note per beat.
   `kind:'check'` activities are exempt on purpose: an exit check's
   `items` are frozen (stored picks are positional), and ca-14's
   nextNote stimuli are Happy Birthday fragments.
   ════════════════════════════════════════════════════════════════════ */
function checkHappyBirthdayRhythm() {
  head('1aq. Happy Birthday tabs carry their rhythm');
  let src;
  try { src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); }
  catch { return; }                       // reported by 1d
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { filename: 'class-activities.js' }); }
  catch { return; }                       // reported by 1d
  const activities = sandbox.CLASS_ACTIVITIES || [];
  /* Identify a phrase by the NOTES, not by the words around it: two of
     ca-1's tabs are captioned "Phrase C · low E string only" and never
     say the song's name, while two others inside the same activities
     ("Find the dots", "land on the dot") are fretboard drills that a
     title-based match would sweep in. A signature is exact. */
  /* 3/4 with a two-note pickup: "Hap-py" is two half-beats, "birth",
     "day" and "to" are a beat each, and the note the line lands on is
     held. A missing `beats` reads as 1. */
  const HB_RHYTHM = new Map([
    ['E0 E0 E2 E0 E5 E4',     [0.5, 0.5, 1, 1, 1, 2]],     // Phrase A
    ['E0 E0 E2 E0 E7 E5',     [0.5, 0.5, 1, 1, 1, 2]],     // Phrase B
    ['E0 E0 E12 E9 E5 E4 E2', [0.5, 0.5, 1, 1, 1, 1, 2]],  // Phrase C, low E
    ['E0 E0 A7 A4 A0 E4 E2',  [0.5, 0.5, 1, 1, 1, 1, 2]],  // Phrase C, crossing to the A string
    ['E10 E10 E9 E5 E7 E5',   [0.5, 0.5, 1, 1, 1, 2]],     // Phrase D, low E
    ['A5 A5 A4 A0 A2 A0',     [0.5, 0.5, 1, 1, 1, 2]],     // Phrase D, A string
    ['E0 E0 E2 E0',           [0.5, 0.5, 1, 1]],           // "Hap-py birth-day" — the first four notes
  ]);
  const HB_PHRASES = 20;            // pinned: every Happy Birthday tab phrase outside an exit check
  const HB = /hap-?py\s*birth-?day/i;
  const EVEN = /one note per beat|una nota por (?:pulso|tiempo)/i;
  let phrases = 0, withBeats = 0, bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  for (const a of activities) {
    if (!a || a.kind === 'check' || !Array.isArray(a.steps)) continue;
    a.steps.forEach((st, si) => {
      const t = st && st.tab;
      const tabs = Array.isArray(st && st.tabs) ? st.tabs : (t ? [t] : []);
      for (const tab of tabs) {
        const groups = Array.isArray(tab.phrases)
          ? tab.phrases.map(ph => ({ label: ph.label || '', notes: ph.notes || [] }))
          : [{ label: tab.caption || '', notes: tab.notes || [] }];
        for (const g of groups) {
          if (!g.notes.length) continue;
          const sig = g.notes.map(n => `${n.string}${n.fret}`).join(' ');
          const want = HB_RHYTHM.get(sig);
          if (!want) continue;
          phrases++;
          const have = g.notes.map(n => (n && n.beats !== undefined) ? n.beats : 1);
          if (have.join(' ') === want.join(' ')) withBeats++;
          else flag(`${a.id} step ${si + 1}: the Happy Birthday phrase "${(g.label || tab.caption || '').slice(0, 46)}" is timed ${have.join(' ')} — it should be ${want.join(' ')}. Without that the player spaces the notes evenly, which is not how the tune goes.`);
        }
      }
      // …and the step's own prose must not still promise even notes.
      const prose = `${(st && st.text) || ''} ${(st && st.text_es) || ''}`;
      if (HB.test(`${prose} ${(st && st.label) || ''}`) && EVEN.test(prose))
        flag(`${a.id} step ${si + 1}: text still says "one note per beat" about Happy Birthday — name the long notes instead`);
    });
  }
  if (phrases !== HB_PHRASES)
    flag(`found ${phrases} Happy Birthday tab phrases, expected ${HB_PHRASES} — if a phrase was added or removed, update HB_PHRASES (and HB_RHYTHM if the notes are new) on purpose`);
  if (bad === 0) ok(`${phrases} Happy Birthday tab phrases, all ${withBeats} carrying their rhythm; no step still claims even notes`);
}

/* ════════════════════════════════════════════════════════════════════
   1ar. SHORT-RESPONSE BUDGET — "less typing, more playing" (Jonathan,
   2026-09-19). Modules 3-6 went from 82 typed answers to 8 on
   2026-09-20: 41 of the 82 sat in sections that no longer render, and
   33 of the 41 a student could actually see became a playing task with
   a countable success line. The 8 that remain are the ones where
   writing IS the task — two Listen steps, the mood clips, the
   four-phrase plan, compose-in-scale-degrees, map your chords, revisit
   your goal, reggae vs. rock.
   The budget only fails UPWARD. Removing one more is always fine;
   adding one back is the thing that needs a decision, so raise the
   number here on purpose when you mean to.
   2026-10-12: the pentatonic module (Module 5 since the 4↔5 swap) had
   carried one slot of slack — budget 3, real count 2 — so its budget is
   now its real 2 and the total 7.
   ════════════════════════════════════════════════════════════════════ */
const SHORT_RESPONSE_BUDGET = { 3: 0, 4: 4, 5: 2, 6: 1 };
function checkShortResponseBudget() {
  head('1ar. Short-response budget (Modules 3-6)');
  const configSrc = readFileSync(join(ROOT, 'config-main.js'), 'utf8');
  const counts = {};
  let seenAny = false;
  for (const file of MODULE_FILES) {
    const sandbox = { console };
    vm.createContext(sandbox);
    let sets;
    try {
      vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
      vm.runInContext(readFileSync(join(ROOT, file), 'utf8'), sandbox, { filename: file });
      sets = vm.runInContext('SETS', sandbox) || [];
    } catch { continue; }                 // reported by 1
    for (const s of sets) {
      const m = Number(s && s.moduleNum);
      if (!(m in SHORT_RESPONSE_BUDGET)) continue;
      seenAny = true;
      counts[m] = counts[m] || 0;
      for (const stId of Object.keys((s && s.stations) || {})) {
        const stn = s.stations[stId];
        const secs = stn.sections || (stn.steps ? [{ steps: stn.steps }] : []);
        for (const sec of secs)
          for (const step of (sec.steps || []))
            if (step && step.response && step.response.type === 'short') counts[m]++;
      }
    }
  }
  if (!seenAny) { err('1ar found no Modules 3-6 at all — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  let bad = 0;
  for (const m of Object.keys(SHORT_RESPONSE_BUDGET).map(Number).sort((a, b) => a - b)) {
    const have = counts[m] || 0, cap = SHORT_RESPONSE_BUDGET[m];
    if (have > cap) {
      err(`Module ${m}: ${have} short responses, budget is ${cap} — a typed answer was added back. If that is deliberate (writing IS the task there: goal-setting, composing, describing what you heard), raise SHORT_RESPONSE_BUDGET in checks.mjs in the same edit.`);
      TALLY.problems++; bad++;
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!bad) ok(`${total} short responses across Modules 3-6, all within budget (${Object.entries(SHORT_RESPONSE_BUDGET).map(([m, c]) => `M${m}≤${c}`).join(' ')})`);
}

/* ════════════════════════════════════════════════════════════════════
   1ar2. CHALLENGE CARDS SAY WHEN YOU'VE GOT IT (2026-10-12). A Challenge
   card (a step whose label starts "Challenge") is where a set names its
   standard, and the house pattern since Module 2 is a countable
   "You've got it when: …" line after the list. The 2026-10-12 review
   found 17 Challenge cards in Modules 9-11 with none — the student was
   told what to do and never when it was done — and fixed all 17 (EN+ES).
   The five left are in Modules 3, 4, 6, 7 and 8, carried as-is.
   Same shape as 1ar: a per-module budget that only fails UPWARD. A card
   counts as missing when EITHER language lacks the line. Taking one more
   away is always fine (then lower the number here); adding a Challenge
   card without a got-it line is the thing that needs a decision.
   ════════════════════════════════════════════════════════════════════ */
const CHALLENGE_NO_GOTIT_BUDGET = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 0, 6: 1, 7: 1, 8: 1, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0 };
function checkChallengeGotItBudget() {
  head('1ar2. Challenge cards without a "You\'ve got it when" line (budget)');
  const configSrc = readFileSync(join(ROOT, 'config-main.js'), 'utf8');
  const EN = /You(?:'|&#39;|’)ve got it when:/;   // the same three spellings as app.js GOT_IT_RE
  const ES = /Lo tienes cuando:/;
  const counts = {}, missing = {};
  let cards = 0;
  for (const file of MODULE_FILES) {
    const sandbox = { console };
    vm.createContext(sandbox);
    let sets;
    try {
      vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
      vm.runInContext(readFileSync(join(ROOT, file), 'utf8'), sandbox, { filename: file });
      sets = vm.runInContext('SETS', sandbox) || [];
    } catch { continue; }                 // reported by 1
    for (const s of sets) {
      const m = Number(s && s.moduleNum);
      counts[m] = counts[m] || 0;
      for (const stId of Object.keys((s && s.stations) || {})) {
        const stn = s.stations[stId];
        const secs = stn.sections || (stn.steps ? [{ steps: stn.steps }] : []);
        secs.forEach((sec, si) => (sec.steps || []).forEach((step, i) => {
          if (!step || !/^Challenge\b/.test(step.label || '')) return;
          cards++;
          if (EN.test(step.text || '') && ES.test(step.text_es || '')) return;
          counts[m]++;
          /* Same address as 1av's card key and 1bg's path: 0-based indexes
             into the RAW sections/steps arrays (hidden ones included), not
             the 1-based numbers the student sees. */
          (missing[m] = missing[m] || []).push(`${s.id}·${stId}·sec${si}·step${i} "${step.label}"`);
        }));
      }
    }
  }
  if (!cards) { err('1ar2 found no Challenge cards at all — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const m of Object.keys(CHALLENGE_NO_GOTIT_BUDGET).map(Number))
    if (!(m in counts)) flag(`1ar2: Module ${m} has a budget but no sets were read for it — the check has gone blind there`);
  const lower = [];
  for (const m of Object.keys(counts).map(Number).sort((a, b) => a - b)) {
    const have = counts[m], cap = CHALLENGE_NO_GOTIT_BUDGET[m];
    if (cap === undefined) { flag(`1ar2: Module ${m} has no entry in CHALLENGE_NO_GOTIT_BUDGET — add one (0 unless a card genuinely has no countable finish)`); continue; }
    if (have > cap) flag(`Module ${m}: ${have} Challenge card${have === 1 ? '' : 's'} without a "You've got it when:" / "Lo tienes cuando:" line, budget is ${cap} — add a countable got-it line after the list, in both languages (sec/step counted from 0 over the raw arrays, as in 1av and 1bg): ${missing[m].join('; ')}`);
    else if (have < cap) lower.push(`M${m} ${cap}→${have}`);
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!bad) ok(`${cards} Challenge cards, ${total} without a got-it line — all within budget${lower.length ? ` (now below budget, lower it: ${lower.join(', ')})` : ''}`);
}

/* ════════════════════════════════════════════════════════════════════
   1as. THE DAILY 5 SWITCH — the "Tune and warm up first" banner was
   retired on 2026-09-19 by setting DAILY5_ENABLED = false rather than
   deleting buildDaily5() / openDaily5Here(), so flipping the constant
   brings it back. That only holds while the constant is a real boolean
   literal AND the render path it gates is still there; if someone
   deletes the banner's render branch, flipping it back to true would
   silently do nothing, which is the worst of both worlds.
   ════════════════════════════════════════════════════════════════════ */
function checkDaily5Switch() {
  head('1as. Daily 5 is switched off, not broken');
  let src;
  try { src = siteSource('app.js', ROOT); }
  catch { err('app.js unreadable — 1as cannot check this'); TALLY.problems++; return; }
  const m = src.match(/\bconst\s+DAILY5_ENABLED\s*=\s*([^;]+);/);
  if (!m) { err('DAILY5_ENABLED is gone from app.js — the Daily 5 is meant to be switched off, not deleted'); TALLY.problems++; return; }
  const value = m[1].trim();
  if (value !== 'true' && value !== 'false') {
    err(`DAILY5_ENABLED is \`${value}\`, not a boolean literal — a switch you cannot read at a glance is not a switch`);
    TALLY.problems++; return;
  }
  // The branch it gates has to still exist, in either state.
  const gated = /DAILY5_ENABLED\s*&&/.test(src);
  const banner = /daily5-inline/.test(src) && /daily5\.tuneWarmupHtml/.test(src) && /openDaily5Here\(\)/.test(src);
  if (!gated) { err('nothing in app.js reads DAILY5_ENABLED — the constant no longer switches anything'); TALLY.problems++; return; }
  if (!banner) {
    err('the banner render path is gone (.daily5-inline / daily5.tuneWarmupHtml / openDaily5Here) — flipping DAILY5_ENABLED back to true would do nothing');
    TALLY.problems++; return;
  }
  ok(`DAILY5_ENABLED = ${value}; the banner it gates is still wired, so the switch still works both ways`);
}

/* ════════════════════════════════════════════════════════════════════
   1an. BARE WATCH STEP — practice-chunks work order, 2026-09-19, Phase 4.
   Fails the push when a lesson step's text, stripped of tags and the
   link's own visible label, is under ~6 words while its hint is
   non-empty and it links a YouTube video — item 3b's exact "bare Watch:"
   shape (all the real content living in the hint, `text` just the link),
   now guarded against a relapse.
   ════════════════════════════════════════════════════════════════════ */
function checkBareWatchSteps() {
  head('1an. Bare watch steps (video link, near-empty text)');
  const configSrc = readFileSync(join(ROOT, 'config-main.js'), 'utf8');
  let bad = 0;
  for (const file of MODULE_FILES) {
    const sandbox = { console };
    vm.createContext(sandbox);
    let sets;
    try {
      vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
      vm.runInContext(readFileSync(join(ROOT, file), 'utf8'), sandbox, { filename: file });
      sets = vm.runInContext('SETS', sandbox) || [];
    } catch { continue; }  // reported by 1 (validateModules)
    for (const s of sets) {
      if (!s || typeof s.stations !== 'object') continue;
      for (const stKey of Object.keys(s.stations)) {
        // A station is { title, sections: [...] }, not a bare array — see
        // storageSections() in app.js for the same shape.
        const sections = (s.stations[stKey] && s.stations[stKey].sections) || [];
        if (!Array.isArray(sections) || !sections.length) continue;
        sections.forEach((sec, si) => {
          (sec && sec.steps || []).forEach((step, ii) => {
            const text = (step && step.text) || '';
            if (!/(?:youtube\.com|youtu\.be)/i.test(text)) return;   // no video link at all
            if (!step.hint) return;   // 3b's shape needs the real content living in hint
            const stripped = text
              .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')   // drop the link AND its visible label
              .replace(/<[^>]+>/g, ' ')
              .trim();
            const wc = stripped ? stripped.split(/\s+/).length : 0;
            if (wc < 6) {
              err(`${file} · set "${s.id}" · ${stKey} · section ${si} · step ${ii}: text is only ${wc} word${wc === 1 ? '' : 's'} once the video link is stripped, but hint carries real content — this is the bare-Watch-step shape item 3b fixed. Add an imperative "while you watch" sentence and a countable success line to text.`);
              TALLY.problems++; bad++;
            }
          });
        });
      }
    }
  }
  if (bad === 0) ok('no bare watch steps (video link with near-empty text and a non-empty hint)');
}

/* ════════════════════════════════════════════════════════════════════
   1aw. UNBALANCED <p>/</p> IN STUDENT-FACING FIELDS — a second-pass
   sweep (2026-09-20) found six `</p>` closing tags with no opening
   `<p>` anywhere in the same field, left over from an earlier edit that
   dropped the opener but not the closer. The stray tag renders
   harmlessly (browsers just close whatever paragraph context already
   exists) so nothing about it LOOKS broken, which is exactly why it
   survived — this is a mechanical class, not a wording one, so it gets
   a permanent detector rather than a one-time fix.
   ════════════════════════════════════════════════════════════════════ */
function checkUnbalancedInlineP() {
  head('1aw. Unbalanced <p>/</p> in student-facing fields');
  const FIELD_RE = new RegExp(
    '\\b(?:text|hint|stuck|levelUp|explain)(?:_es)?:\\s*\'((?:\\\\.|[^\'\\\\])*)\'', 'g');
  let checked = 0, bad = 0;
  for (const file of [...MODULE_FILES, 'class-activities.js']) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      for (const f of line.matchAll(FIELD_RE)) {
        checked++;
        const val = f[1];
        const opens = (val.match(/<p(?:\s[^>]*)?>/gi) || []).length;
        const closes = (val.match(/<\/p>/gi) || []).length;
        if (opens !== closes) {
          err(`${file}:${li + 1}: ${opens} <p> vs ${closes} </p> in the same field — a stray tag with no match`);
          TALLY.problems++; bad++;
        }
      }
    });
  }
  if (bad === 0) ok(`no unbalanced <p>/</p> across ${checked} student-facing fields`);
}

/* ════════════════════════════════════════════════════════════════════
   1ax. STRUM-LINE GAP COUNT ↔ ITS OWN TEXT — a `.strum-line` renders a
   `&middot;`/`·` token for a beat the hand swings through but doesn't
   strike. Module 6's D-DU-UDU stepping stones (2026-09-20 work order)
   shipped with the wrong number of those tokens twice over: a step
   claiming "ONE strum left out" actually drew two gaps, and a step
   meant to isolate a single hard gap drew three. Neither the strum-line
   markup nor the prose is authoritative on its own, so this cross-checks
   them against each other.

   It also checks column alignment, but NOT by comparing token counts —
   "Soft Feel" (module-6.js) legitimately renders only 4 tokens
   ("D" on each numbered beat, nothing on the "+") against an 8-token
   .su-count row, spaced twice as wide so the D's still land on 1 2 3 4.
   The real invariant is CSS's: `.strum-line{white-space:pre}` renders
   both rows in the same monospace grid, so every token — dense or
   sparse — must start at a column index that is a multiple of the
   su-count row's own cell width (`&middot;` is decoded to one glyph
   first, since it is 8 raw characters for 1 rendered one). */
function checkStrumLineGaps() {
  head('1ax. Strum-line gap count and column alignment match their own text');
  const FIELD_RE = new RegExp(
    '\\b(?:text|hint|stuck|levelUp)(?:_es)?:\\s*\'((?:\\\\.|[^\'\\\\])*)\'', 'g');
  const STRUM_RE = /<div class="strum-line">([^<]*)<span class="su-count">([^<]*)<\/span><\/div>/g;
  const decode = s => s.replace(/&middot;/g, '·');
  const GAP = s => s === '·';
  // Each entry is checked against every strum-line row IN THE SAME FIELD —
  // fine while a field never mixes two different gap-count claims, which
  // is true of every field today (checked by hand, 2026-09-20).
  const CLAIMS = [
    { re: /\bONE\b(?:\s+\S+){0,4}\s+left out\b/i, n: 1 },       // "ONE strum left out"
    { re: /\bUN\b(?:\s+\S+){0,3}\s+de menos\b/i, n: 1 },         // "UN rasgueo de menos"
    { re: /\bone gap\b/i, n: 1 },
    { re: /\bun hueco\b/i, n: 1 },
    { re: /\b(?:both|two) gaps\b/i, n: 2 },
    { re: /\b(?:los )?dos huecos\b/i, n: 2 },
  ];
  const EXPECTED_STRUM_LINES = 24;   // pinned — update on purpose if one is added or removed
  let strumLines = 0, bad = 0;
  for (const file of [...MODULE_FILES, 'class-activities.js']) {
    let lines;
    try { lines = readFileSync(join(ROOT, file), 'utf8').split('\n'); } catch { continue; }
    lines.forEach((line, li) => {
      for (const f of line.matchAll(FIELD_RE)) {
        const val = f[1];
        const rows = [...val.matchAll(STRUM_RE)];
        if (!rows.length) continue;
        const claimsHere = CLAIMS.filter(c => c.re.test(val));
        for (const row of rows) {
          strumLines++;
          const strumStr = decode(row[1]);
          const countStr = decode(row[2]);
          const countTokens = [...countStr.matchAll(/\S+/g)];
          const cellWidth = countTokens.length > 1 ? countTokens[1].index - countTokens[0].index : 4;
          const tokens = [...strumStr.matchAll(/\S+/g)];
          const misaligned = tokens.some(t => (t.index - countTokens[0].index) % cellWidth !== 0);
          if (!cellWidth || misaligned || tokens.length > countTokens.length) {
            err(`${file}:${li + 1}: strum-line tokens don't land on the su-count row's own beat columns`);
            TALLY.problems++; bad++;
          }
          const gaps = tokens.filter(t => GAP(t[0])).length;
          for (const c of claimsHere) {
            if (gaps !== c.n) {
              err(`${file}:${li + 1}: text claims ${c.n} gap(s) ("${c.re}") but this strum-line has ${gaps}`);
              TALLY.problems++; bad++;
            }
          }
        }
      }
    });
  }
  if (strumLines !== EXPECTED_STRUM_LINES) {
    err(`found ${strumLines} .strum-line rows, expected ${EXPECTED_STRUM_LINES} — update EXPECTED_STRUM_LINES on purpose if one was added or removed`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`${strumLines} strum-line rows checked, gap counts and column alignment agree with their own text`);
}

/* ════════════════════════════════════════════════════════════════════
   1ay. "N BEATS EACH" CLAIMED BUT NO NOTE CARRIES IT — a tab note with
   no `beats` defaults to one click (playSequence()/buildTab() in app.js),
   so a step whose text or tab caption promises "N beats each" / "N beats
   per note" is lying to the player unless the tab actually holds each
   note for that long. "the cure" root-line tabs (ca-13/18/19) shipped
   this way on 2026-09-20 — the band snippet ran four-beat bars while the
   tab gave every note one click. Only class activities carry this claim
   today; module tabs that hold a note do so without ever putting a
   number in the prose.

   A tab can spell "N beats" two ways — one note with `beats: N`, or N
   separate same-pitch note entries in a row (ca-13/ca-18's own step 5,
   "the in-order tabs," strike each note four times rather than holding
   it) — so this merges a run of identical, beats-less notes into one
   logical note before comparing, instead of demanding the `beats` field
   literally be present.
   ════════════════════════════════════════════════════════════════════ */
function checkBeatsClaimMatchesTab() {
  head('1ay. "N beats each" claim matches the tab\'s own durations');
  let src;
  try { src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); }
  catch { return; }                       // reported by 1d
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { filename: 'class-activities.js' }); }
  catch { return; }                       // reported by 1d
  const activities = sandbox.CLASS_ACTIVITIES || [];
  const CLAIM_RE = /\b(\d+)\s+beats?\s+(?:each|per note)\b|\b(\d+)\s+tiempos?\s+(?:cada (?:una|uno)|por nota)\b/i;
  const pitchKey = n => n.frets ? JSON.stringify(n.frets) : `${n.string}${n.fret}`;
  // Merge a run of same-pitch, beats-less notes into one logical duration —
  // the "strike it N times" way of spelling out N beats.
  const logicalDurations = notes => {
    const out = [];
    for (const n of notes) {
      const explicit = n && n.beats !== undefined;
      const prev = out[out.length - 1];
      if (!explicit && prev && !prev.explicit && prev.key === pitchKey(n)) prev.beats++;
      else out.push({ key: pitchKey(n), beats: explicit ? n.beats : 1, explicit });
    }
    return out.map(o => o.beats);
  };
  let checked = 0, bad = 0;
  for (const a of activities) {
    if (!a || !Array.isArray(a.steps)) continue;
    a.steps.forEach((st, si) => {
      const tabs = Array.isArray(st.tabs) ? st.tabs : (st.tab ? [st.tab] : []);
      const prose = [st.text, st.text_es, ...tabs.map(t => t.caption), ...tabs.map(t => t.caption_es)]
        .filter(Boolean).join(' ');
      const m = CLAIM_RE.exec(prose);
      if (!m || !tabs.length) return;
      const n = Number(m[1] || m[2]);
      checked++;
      const groups = tabs.flatMap(t => Array.isArray(t.phrases) ? t.phrases.map(ph => ph.notes || []) : [t.notes || []]);
      const allMatch = groups.length > 0 && groups.every(notes => notes.length > 0 && logicalDurations(notes).every(d => d === n));
      if (!allMatch) {
        err(`${a.id} step ${si + 1}: text/caption claims "${n} beats each/per note" but not every note in its tab carries beats: ${n}`);
        TALLY.problems++; bad++;
      }
    });
  }
  if (bad === 0) ok(`${checked} step(s) claiming a per-note beat count all have matching tab durations`);
}

/* ════════════════════════════════════════════════════════════════════
   1az. "THE CURE" CHORUS STAYS D · F · C · G, TWICE — corrected
   2026-09-22 from an initial (wrong) 2026-09-18 reading of
   `Dm · F · Dm · F, then C · G/B · C · G/B`. The chorus is the same
   four-chord loop played through twice, not two different two-chord
   pairs each repeated — see CLAUDE.md's settled-song-facts entry. Every
   place that plays or prints the chorus's root order has to agree:
   ca-19's `snippet.fromBar === 21` chorus tab in class-activities.js,
   module-4.js's "the cure" play-along `playSeq`, and the Journey page's
   Layer 2 (root line) and Layer 3 (power chords) chorus ASCII tabs.
   The playSeq is read from module-4.js BY FILE NAME, so a module
   renumber can move it out from under the check — the 2026-10-12
   Modules 4/5 swap did exactly that — and the other places would stay
   green on their own. CURE_CHORUS_PLACES pins how many places it
   reads: the practice-card chorus sections (ca-18, ca-24, ca-30; ca-44,
   the lyric-sheet card that played ca-30's sections, was a seventh until it
   was retired into ca-30's Lyrics view, 2026-12-13), the module play-along,
   and the Journey page's two tabs. Bump it only when a
   place is deliberately added or removed.
   ════════════════════════════════════════════════════════════════════ */
const CURE_CHORUS_PLACES = 6;
function checkCureChorusOrder() {
  head('1az. "the cure" chorus stays in root order D F C G, twice');
  let checked = 0, bad = 0;
  const EXPECTED = ['D', 'F', 'C', 'G', 'D', 'F', 'C', 'G'];

  // 1) class-activities.js — the fromBar:21 chorus tab (ca-19's "The chorus" step)
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    const activities = sandbox.CLASS_ACTIVITIES || [];
    for (const a of activities) {
      if (!a || !Array.isArray(a.steps)) continue;
      a.steps.forEach((st, si) => {
        if (!st || !st.snippet || st.snippet.track !== 'the-cure' || st.snippet.fromBar !== 21) return;
        const notes = st.tab && Array.isArray(st.tab.notes) ? st.tab.notes : null;
        if (!notes) return;
        checked++;
        const roots = notes.map(n => n.note);
        if (JSON.stringify(roots) !== JSON.stringify(EXPECTED)) {
          err(`${a.id} step ${si + 1}: chorus tab roots are ${roots.join(' ')}, expected ${EXPECTED.join(' ')}`);
          TALLY.problems++; bad++;
        }
      });
    }
    // …and a practice card's chorus section (bar 21 of "the cure"), whose
    // tab is one pluck per beat — so compare the roots with repeats folded.
    // A section that writes ONE lap of the loop and sets `reps` (ca-24,
    // 2026-09-30: the record plays the loop three times from bar 21) is
    // checked as that loop: D F C G, whole laps, same order.
    for (const a of activities) {
      const c = a && a.view === 'card' && a.card;
      if (!c || c.track !== 'the-cure') continue;
      (c.sections || []).forEach((sec, si) => {
        if (!sec || sec.fromBar !== 21 || !Array.isArray(sec.notes)) return;
        checked++;
        // A power chord (ca-30) names its root and a 5: "D5" is root D.
        const roots = sec.notes.map(n => Array.isArray(n.frets) ? String(n.note).replace(/5$/, '') : n.note).filter((n, i, arr) => i % 4 === 0);
        const loop = sec.reps > 1 && roots.length > 0 && roots.length % 4 === 0
          && roots.every((r, i) => r === EXPECTED[i % 4]);
        if (!loop && JSON.stringify(roots) !== JSON.stringify(EXPECTED)) {
          err(`${a.id} card section ${si + 1}: chorus roots are ${roots.join(' ')}, expected ${EXPECTED.join(' ')}`);
          TALLY.problems++; bad++;
        }
      });
    }
  } catch { /* reported by 1 */ }

  // 2) module-4.js — the "the cure" play-along playSeq (last 8 of 16 entries)
  try {
    const configSrc = readFileSync(join(ROOT, 'config-main.js'), 'utf8');
    const sandbox = { console };
    vm.createContext(sandbox);
    vm.runInContext(configSrc, sandbox, { filename: 'config-main.js' });
    vm.runInContext(readFileSync(join(ROOT, 'module-4.js'), 'utf8'), sandbox, { filename: 'module-4.js' });
    const sets = vm.runInContext('typeof SETS !== "undefined" ? SETS : []', sandbox) || [];
    const CHORD_SIG = {
      D: JSON.stringify([50, 57, 62, 65]),
      F: JSON.stringify([53, 57, 60, 65]),
      C: JSON.stringify([48, 52, 55, 60, 64]),
      G: JSON.stringify([43, 47, 50, 55, 59, 67]),
    };
    const walk = node => {
      if (!node || typeof node !== 'object') return;
      if (node.playSeq && Array.isArray(node.playSeq.notes) && /the cure/i.test(node.label || '')) {
        checked++;
        const chorus = node.playSeq.notes.slice(-8);
        const got = chorus.map(n => {
          const key = JSON.stringify(n.midi);
          return Object.keys(CHORD_SIG).find(k => CHORD_SIG[k] === key) || `?(${key})`;
        });
        if (JSON.stringify(got) !== JSON.stringify(EXPECTED)) {
          err(`module-4.js "the cure" playSeq: chorus half is ${got.join(' ')}, expected ${EXPECTED.join(' ')}`);
          TALLY.problems++; bad++;
        }
      }
      for (const k of Object.keys(node)) walk(node[k]);
    };
    walk(sets);
  } catch { /* reported by 1 */ }

  // 3) tabs/the-cure.html — Journey Layer 2 (root line) and Layer 3 (power chords)
  try {
    const html = readFileSync(join(ROOT, 'tabs/the-cure.html'), 'utf8');
    const grabPre = title => {
      const idx = html.indexOf(title);
      if (idx === -1) return null;
      const preOpen = '<pre class="tab-ascii">';
      const preStart = html.indexOf(preOpen, idx);
      const preEnd = html.indexOf('</pre>', preStart);
      if (preStart === -1 || preEnd === -1) return null;
      return html.slice(preStart + preOpen.length, preEnd);
    };
    const headerRows = block => block.split('\n')
      .filter(line => !line.includes('|') && line.trim())
      .map(line => line.match(/\b[A-G]m?5?\b/g) || []);

    const layer2 = grabPre('Chorus root line');
    if (layer2 != null) {
      checked++;
      const rows = headerRows(layer2).flat();
      if (JSON.stringify(rows) !== JSON.stringify(EXPECTED)) {
        err(`tabs/the-cure.html Layer 2 "Chorus root line" tab reads ${rows.join(' ')}, expected ${EXPECTED.join(' ')}`);
        TALLY.problems++; bad++;
      }
    } else { err('tabs/the-cure.html: could not find the Layer 2 "Chorus root line" tab'); TALLY.problems++; bad++; }

    const layer3 = grabPre('Verse and chorus power chords');
    if (layer3 != null) {
      checked++;
      const chorusRows = headerRows(layer3).filter(tokens => tokens.includes('D5'));
      const got = chorusRows.flat();
      const expected5 = EXPECTED.map(r => r + '5');
      if (JSON.stringify(got) !== JSON.stringify(expected5)) {
        err(`tabs/the-cure.html Layer 3 power-chord chorus reads ${got.join(' ')}, expected ${expected5.join(' ')}`);
        TALLY.problems++; bad++;
      }
    } else { err('tabs/the-cure.html: could not find the Layer 3 power-chord tab'); TALLY.problems++; bad++; }
  } catch { /* reported by 1 */ }

  if (checked === 0) { err('1az found none of "the cure" chorus tabs/playSeq — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (checked !== CURE_CHORUS_PLACES) {
    err(`1az checked ${checked} place(s), expected ${CURE_CHORUS_PLACES} — one it guards has moved or gone (a renumbered module file, a removed card section or Journey tab). Repoint the check to it; change CURE_CHORUS_PLACES only when a place is deliberately added or removed`);
    TALLY.problems++; return;
  }
  if (bad === 0) ok(`${checked} "the cure" chorus tab(s)/playSeq checked — all read D F C G, twice`);
}

/* ════════════════════════════════════════════════════════════════════
   1ba. THE SONG JOURNEY BUTTON IS IN THE LAST STEP, SO ONLY THE LAST STEP
   MAY NAME THE PAGE (Jonathan, 2026-09-25: "only at the end … for all
   class activities, even moving forward"). caStepHtml() in app.js puts an
   activity's Journey button in its last step and nowhere else, so an
   earlier step that says "open the Song Journey page (button below)"
   points at a button it doesn't have — ca-20 step 1 did exactly that
   until the same day. Scans every class activity, EN and ES, text and
   label. Also fails a step naming the page on an activity with no
   `journey:` (no button anywhere), and pins the renderer's last-step rule
   so the check can't pass against a renderer that moved the button.
   ════════════════════════════════════════════════════════════════════ */
function checkJourneyButtonLastStep() {
  head('1ba. Song Journey button only in the last step of a class activity');
  let bad = 0, withJourney = 0;
  const NAMES = /song journey|recorrido de la canci[oó]n/i;
  const strip = h => String(h || '').replace(/<[^>]+>/g, ' ');
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  for (const a of activities) {
    if (!a || !Array.isArray(a.steps)) continue;
    if (a.journey) withJourney++;
    const last = a.steps.length - 1;
    /* A practice card (view:'card') puts its Journey button on its LAST
       check, the Level up — so that check is the only place the page may be
       named, and none of its help steps may. */
    const isCard = a.view === 'card' && a.card;
    if (isCard) {
      const checks = Array.isArray(a.card.checks) ? a.card.checks : [];
      checks.forEach((c, ci) => {
        if (!c) return;
        const named = ['text', 'text_es', 'label', 'label_es'].some(f => NAMES.test(strip(c[f])));
        if (!named) return;
        if (!a.journey) { err(`${a.id} check ${ci + 1}: names the Song Journey page, but the activity has no journey: — no button renders anywhere`); TALLY.problems++; bad++; }
        else if (ci !== checks.length - 1 || !c.levelUp) { err(`${a.id} check ${ci + 1}: names the Song Journey page, but a card's button renders only on its last check, the Level up`); TALLY.problems++; bad++; }
      });
    }
    a.steps.forEach((st, si) => {
      if (!st) return;
      const named = ['text', 'text_es', 'label', 'label_es'].some(f => NAMES.test(strip(st[f])));
      if (!named) return;
      if (isCard) {
        err(`${a.id} help step ${si + 1}: names the Song Journey page — on a practice card the button is on the Level up check, not in the help steps`);
        TALLY.problems++; bad++;
        return;
      }
      if (!a.journey) {
        err(`${a.id} step ${si + 1}: names the Song Journey page, but the activity has no journey: — no button renders anywhere`);
        TALLY.problems++; bad++;
      } else if (si !== last) {
        err(`${a.id} step ${si + 1} of ${last + 1}: names the Song Journey page, but its button renders only in the LAST step — move the mention to the last step (CLAUDE.md)`);
        TALLY.problems++; bad++;
      }
    });
  }
  // The renderer half: the button's one call site must be gated on the last step.
  let app = '';
  try { app = siteSource('app.js', ROOT).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); } catch {}
  /* Two call sites, each gated: caStepHtml's last step, and a practice
     card's last check when it is the Level up (pcChecksHtml). */
  const calls = app.match(/(?<!function )caJourneyLinkHtml\(a\)/g) || [];
  const stepGate = /if\(\s*si\s*===\s*\(a\.steps\s*\|\|\s*\[\]\)\.length\s*-\s*1\s*\)\s*parts\.push\(caJourneyLinkHtml\(a\)\)/.test(app);
  const cardGate = /if\(\s*ci\s*===\s*checks\.length\s*-\s*1\s*&&\s*c\.levelUp\s*&&\s*!preview\s*\)\s*jl\s*=\s*caJourneyLinkHtml\(a\)/.test(app);
  if (calls.length !== 2 || !stepGate || !cardGate) {
    err(`app.js: caJourneyLinkHtml(a) must be called exactly twice — in caStepHtml gated on the last step, and in pcChecksHtml gated on a card's last (Level up) check (found ${calls.length} call(s)) — the Journey button renders only at the end of an activity`);
    TALLY.problems++; bad++;
  }
  if (withJourney === 0) { err('1ba found no class activity with journey: — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (bad === 0) ok(`${withJourney} Journey-linked activit${withJourney === 1 ? 'y' : 'ies'} — the page is named only in the last step, and the button renders only there`);
}

/* ════════════════════════════════════════════════════════════════════
   1bb. FOUR STEPS, TWO LINES A PAGE — Jonathan, 2026-09-25 ("cut down to
   4 steps to teach the song", then "apply this to upcoming class
   activities as well"). Two halves:
   (a) Four steps is a SOFT rule (Jonathan, 2026-10-01: "the 4 step rule
       is a soft rule"). Every non-check class activity over four steps is
       named on one reminder line — a nudge to keep new cards short — and
       never fails the push. FOUR_STEP_LEGACY (the hard-rule pin list) is
       retired with it.
   (b) Both step renderers pass the class-activity paging default
       (CA_TAB_LINES_PER_PAGE, buildPagedTabBody in app.js) to buildTab —
       caStepHtml for students, renderTeacherActivityDetail for the
       console preview. Comments stripped, so a mention can't pass for a
       call (the 1ak lesson).
   ════════════════════════════════════════════════════════════════════ */
function checkFourStepsAndPaging() {
  head('1bb. Class activities: long tabs two lines a page (four steps: soft)');
  let bad = 0, checked = 0;
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  const over = [];
  for (const a of activities) {
    if (!a || a.kind === 'check' || !Array.isArray(a.steps)) continue;
    checked++;
    // A practice card's steps are its help ladder — counted the same way.
    const routeLen = caLongestRoute(a).length;   // a paths activity: its longest route, not the flat array
    if (routeLen > 4) over.push(`${a.id} (${routeLen})`);
  }
  if (over.length) warn(`1bb (soft rule): ${over.length} class activit${over.length === 1 ? 'y has' : 'ies have'} more than four steps — ${over.join(', ')}. Fine when Jonathan asked for it; keep new cards to four where you can.`);
  const strip = f => { try { return siteText(f, ROOT).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); } catch { return ''; } };
  const app = strip('app.js'), teacher = strip('teacher.js');
  if (!/const\s+CA_TAB_LINES_PER_PAGE\s*=\s*[1-9]/.test(app)) { err('app.js: CA_TAB_LINES_PER_PAGE is missing or not a positive number'); TALLY.problems++; bad++; }
  if (!/buildTab\(\s*step\.tab\s*,\s*\{[^\n]*defaultLinesPerPage\s*:\s*CA_TAB_LINES_PER_PAGE/.test(app)) { err('app.js: caStepHtml no longer passes defaultLinesPerPage: CA_TAB_LINES_PER_PAGE to buildTab — long class-activity tabs would stop paging for students'); TALLY.problems++; bad++; }
  if (!/buildTab\(\s*s\.tab\s*,\s*\{[^\n]*defaultLinesPerPage\s*:\s*CA_TAB_LINES_PER_PAGE/.test(teacher)) { err('teacher.js: renderTeacherActivityDetail no longer passes defaultLinesPerPage: CA_TAB_LINES_PER_PAGE to buildTab — the console preview would stop matching the student card'); TALLY.problems++; bad++; }
  if (!/function buildPagedTabBody\(spec,\s*opts\)/.test(app) || !/buildPagedTabBody\(spec,\s*opts\)/.test(app.replace(/function buildPagedTabBody\(spec,\s*opts\)/, ''))) { err('app.js: buildTab must hand its opts to buildPagedTabBody(spec, opts), or the default never reaches it'); TALLY.problems++; bad++; }
  if (checked === 0) { err('1bb found no class activities — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (bad === 0) ok(`${checked} class activities — ${checked - over.length} at four steps or fewer; both renderers page long tabs two lines at a time`);
}
// A Song Journey page's play-along box: its start tag (outside HTML comments), or null.
function playalongBoxTag(src) {
  for (const m of String(src).replace(/<!--[\s\S]*?-->/g, '').matchAll(/<div\b[^>]*>/gi)) if (htmlTagAttrs(m[0]).id === 'playalong-frame') return m[0];
  return null;
}
/* ════════════════════════════════════════════════════════════════════
   1be. SONG JOURNEY GUITAR TOGGLE — the play-along box on a tabs/*.html
   page grows a "Record plays it / You play it" toggle when it declares
   the FULL twin of every rhythm-down file it has (tabs/journey.js
   ensurePlayer): data-audio-full, plus -slow-full when it has -slow.
   (The -metronome twins are still checked below for a page that declares
   them, but none does since 2026-10-01 — see 1bk.) journey.js renders NO toggle for a
   half-declared set, so a typo there is silent — the button just never
   appears. That is what this catches, plus a declared file that is not
   in audio/, plus a full twin whose length differs from its rhythm-down
   file (the toggle keeps currentTime, so a re-trimmed twin jumps the
   song). Pinned: the number of pages with the toggle, so one cannot drop
   off without this saying so.
   ════════════════════════════════════════════════════════════════════ */
const JOURNEY_GUITAR_PAGES = 5;   // seven-nation-army, the-cure, luna, all-along-the-watchtower, sweet-child-o-mine
function checkJourneyGuitarToggle() {
  head('1be. Song Journey Guitar toggle');
  let bad = 0, withToggle = 0;
  const tally = newTally();
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const TWINS = [['audioFull', 'audio'], ['audioFullMetronome', 'audioMetronome'],
                 ['audioSlowFull', 'audioSlow'], ['audioSlowFullMetronome', 'audioSlowMetronome']];
  const attr = k => 'data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  for (const page of TAB_PAGES.filter(p => p.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, page), 'utf8'); } catch { continue; }
    const box = playalongBoxTag(src);
    if (!box) continue;
    const d = {};
    for (const [k, v] of Object.entries(htmlTagAttrs(box))) if (/^data-audio[a-z-]*$/.test(k))
      d[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    const declared = TWINS.filter(([full]) => d[full] !== undefined);
    if (!declared.length) continue;
    withToggle++;
    for (const [full, plain] of TWINS) {
      if (d[plain] !== undefined && d[full] === undefined)
        flag(`${page}: declares ${attr(full).replace('-full', '')}… but not ${attr(full)} — journey.js renders no Guitar toggle for a half-declared set`);
      if (d[full] !== undefined && d[plain] === undefined)
        flag(`${page}: declares ${attr(full)} with no ${attr(plain)} to be its rhythm-down twin`);
    }
    for (const [full, plain] of declared) {
      const fi = audioInfo(d[full], 'tabs', tally);
      if (!fi.exists) { flag(`${page}: ${attr(full)} → ${fi.err || `${d[full]} does not exist`}`); continue; }
      const pi = d[plain] === undefined ? null : audioInfo(d[plain], 'tabs', tally);
      if (!pi || !pi.exists) continue;
      const a = fi.sec, b = pi.sec;
      if (a === null || b === null) { flag(`${page}: could not read the length of ${a === null ? d[full] : d[plain]}`); continue; }
      if (Math.abs(a - b) > 0.25)
        flag(`${page}: ${attr(full)} is ${a.toFixed(2)}s but ${attr(plain)} is ${b.toFixed(2)}s — the two mixes must be one take, or the Guitar toggle jumps the song`);
    }
  }
  if (withToggle !== JOURNEY_GUITAR_PAGES)
    flag(`${withToggle} Song Journey page(s) declare a full mix, expected ${JOURNEY_GUITAR_PAGES} — if that change is on purpose, update JOURNEY_GUITAR_PAGES`);
  if (bad === 0) ok(`${withToggle} Song Journey pages carry a complete full-mix set for the Guitar toggle, every twin the same length as its rhythm-down file${privateNote(tally)}`);
}

export { checkActivitySize, checkHappyBirthdayRhythm, checkShortResponseBudget, checkChallengeGotItBudget,
  checkDaily5Switch, checkBareWatchSteps, checkUnbalancedInlineP, checkStrumLineGaps, checkBeatsClaimMatchesTab,
  checkCureChorusOrder, checkJourneyButtonLastStep, checkFourStepsAndPaging, playalongBoxTag,
  checkJourneyGuitarToggle };
