/* tools/checks/drills.mjs — the in-class drills: Note Call power chords, Call the chord, Echo, Spot the mistake, Name
   the power chord.
   Sections: 1cd, 1cn, 1fi, 1fs, 1gp, 1co.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, C, ok, err, head, TALLY, stripJsComments, jsFunctionBody } from './lib.mjs';
import { loadI18nTable } from './i18n.mjs';

/* 1cd. NOTE CALL POWER CHORDS (ca-43, Jonathan 2026-10-30). The student
   STRUMS a power chord and the card is answered by its root fret. The mic used
   to wait for the exact root alone, which a strummed A5 almost never gives
   (YIN reads a strum as the root, the 5th, the octave, the note an octave
   below, or nothing), so a right strum counted 0 times in 40 on a normal
   guitar (tools/mic-sim/power-notecall.mjs). Power mode now takes the root,
   the octave and the octave BELOW the root (YIN reads a strum's root and 5th as
   that pitch from about B2 up, which is most of the neck), at
   RNW_POWER_CLARITY; single-note Note Call (ca-23) is untouched. NOT the 5th
   (Jonathan, 2026-10-31): Riff Runner's Wait Mode takes it (coachPowerTargets),
   but here a chord rooted a 5th above the card shares the card's 5th, and with
   it accepted that wrong chord counted right 7.7% / 28.9% / 100% of the time in
   the sim (0 of 1040 without it, the right-strum rows unchanged).
   Checked by EXECUTING the real app.js in the 0b context, not by finding the
   calls. The context has NO coach.js, like a student in tap mode (coach.js is
   lazy-loaded, only the mic path loads it): dealing a power card must work
   without it (the first version threw there and Start did nothing), so nothing
   from coach.js is lent to the context except, for the listening calls below,
   stubs of coachSettlePitch and friends:
   - ca-43: four steps, each drill.power on the low E and A strings, frets
     0-5 / 5-8 / 8-12 / 0-12; no other power drill; ncProgKey keeps ca-23's
     key and gives power its own ("+5");
   - the accept rule on every card of every step, naturals and all: ncTargets
     is the octave below, root and octave of each root (no 5th), ncAnswerAt agrees with an
     oracle written here for every pitch 28-80 (the exact root first, so fret 0
     and fret 12 of one note stay apart), and for single-note cards both are
     exactly what they were (p.midis, indexOf);
   - what may follow what (ncClash, ncDeal): a root a card before could still be
     ringing as is not dealt next (exact roots, power chords and single notes
     alike, as it always was; the order of chords stays unpredictable and never
     repeats a chord); an oracle over every card triple, and the real ncDeal for
     a few thousand seeded deals, with no coach.js loaded;
   - ncListen: what it hands coachSettlePitch (the targets, the clarity tiers
     only for power) and which fret an answer resolves, on the main path and
     the mic-grace path, power and single-note;
   - every ncp.* string: the real setup screens (4 toggle states x every
     level), prompt, answer reveal, hit / wrong / miss feedback and the done
     screen are rendered under a spy on ncK; each key they ask for must exist
     in English and Spanish, none may be the English, and none defined may go
     unshown;
   - the nc.* strings asked for DIRECTLY, t('nc.stop'), which a power-chord
     student reads in the single-note wording (2026-11-16): a spy on t() over
     the same screens plus the play screen, the count-in, a locked level and
     the passed-round done screens. Each key seen must be on a list of lines
     that were read for power chords (NC_DIRECT_ON_POWER), and every quoted
     'nc.…' string in the code of app/drills-call.js (comments blanked) is on
     it or on NC_DIRECT_NOT_RENDERED, so a new direct line fails until someone
     reads it. A string of another family asked for on those screens is held
     the same way (NC_OTHER_ON_POWER), and no listed line may say "note" /
     "nota", so a reword is read again.
   Pinned: 4 power steps, 15 ncp.* keys (18 until 2026-11-10, when the drill's second paragraph of directions went: descAnswer, howCoachAnswer, howCoach, howTap; introCoach came in, the mic-on line). */
function checkNoteCallPower(ctx) {
  head('1cd. Note Call power chords (ca-43): the mic takes a strum, every string it can show');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1cd cannot run — the 0b render context is unavailable'); return; }
  const EXPECT = { power: 4, ranges: [[0, 5], [5, 8], [8, 12], [0, 12]], keys: 15 };
  /* The nc.* strings the Note Call code asks for directly (not through ncK), so a power-chord student reads the same line as a single-note one.
     ON_POWER: seen on the power screens this check renders. NOT_RENDERED: in the source, on a screen the render cannot reach. Each line was read
     for power chords on 2026-11-16 (none says "note"; nc.heard names the pitch the mic heard). A new one fails until it is read and added. */
  const NC_DIRECT_ON_POWER = ['nc.again', 'nc.answer', 'nc.clean', 'nc.faster', 'nc.getReady', 'nc.head', 'nc.levelN', 'nc.levels', 'nc.listening', 'nc.locked', 'nc.metaAnswer', 'nc.metaLevel',
    'nc.metaPlayAlong', 'nc.off', 'nc.on', 'nc.passLine', 'nc.playAt', 'nc.playGuitar', 'nc.score', 'nc.slower', 'nc.start', 'nc.startPlain', 'nc.stop', 'nc.verdictFaster', 'nc.verdictTop', 'nc.verdictUnlocked'];
  const NC_DIRECT_NOT_RENDERED = ['nc.heard', 'nc.micDenied', 'nc.micLost', 'nc.startingMic'];
  /* Strings of other families the same power screens ask for (the fretboard's labels). Exact, like the two lists above. */
  const NC_OTHER_ON_POWER = ['fret.fretN', 'fret.stringA', 'fret.stringB', 'fret.stringD', 'fret.stringG', 'fret.stringHighE', 'fret.stringLowE'];
  const J = JSON.stringify;
  const run = x => vm.runInContext(x, ctx);
  let csrc = '';
  try { csrc = siteSource('coach.js', ROOT); } catch { flag('coach.js could not be read — 1cd cannot check the mic rule'); return; }
  const stats = { cards: 0, answers: 0, listens: 0, keys: 0, micHits: 0, fbRenders: 0 };

  // The data.
  const acts = run('window.CLASS_ACTIVITIES || []');
  const drills = [];
  for (const a of acts) for (const st of (a.steps || [])) if (st && st.drill && st.drill.type === 'notecall') drills.push({ id: a.id, d: st.drill });
  const c43 = acts.find(a => a.id === 'ca-43');
  if (!c43) flag('ca-43 is gone — 1cd checks its four drills');
  else {
    const steps = c43.steps || [];
    if (steps.length !== EXPECT.ranges.length) flag('ca-43 has ' + steps.length + ' steps, expected ' + EXPECT.ranges.length + ' (frets 0-5, 5-8, 8-12, 0-12)');
    EXPECT.ranges.forEach(([lo, hi], i) => {
      const d = steps[i] && steps[i].drill;
      if (!d || d.type !== 'notecall' || d.power !== true || J(d.strings) !== J(['lowE', 'A']) || d.minFret !== lo || d.maxFret !== hi)
        flag('ca-43 step ' + (i + 1) + ': expected a power Note Call drill on the low E and A strings, frets ' + lo + '-' + hi + ', got ' + J(d));
    });
  }
  const powerDrills = drills.filter(x => x.d.power);
  if (powerDrills.length !== EXPECT.power || powerDrills.some(x => x.id !== 'ca-43')) flag('1cd sees ' + powerDrills.length + ' power Note Call drills (' + [...new Set(powerDrills.map(x => x.id))].join(', ') + '), expected ' + EXPECT.power + ', all in ca-43 — another one needs the same mic rule and pins');
  const singles = drills.filter(x => !x.d.power);
  if (!singles.length) flag('1cd sees no single-note Note Call drill — the "single-note is unchanged" proof below would be empty');

  // Progress keys: ca-23's saved key is unchanged; power has its own.
  const pk = pw => run('ncProgKey(' + J({ strings: ['lowE', 'A'], power: pw, minFret: 0, maxFret: 5 }) + ')');
  if (pk(false) !== 'lowE+A:0-5') flag('ncProgKey of a single-note drill is \'' + pk(false) + '\', expected \'lowE+A:0-5\' — every student\'s saved ca-23 progress would be orphaned');
  if (pk(true) !== 'lowE+A+5:0-5') flag('ncProgKey of a power drill is \'' + pk(true) + '\', expected \'lowE+A+5:0-5\' — power progress would share the single-note key');

  // The helper (coach.js is not in the context) and the real value of the clarity tiers.
  const clarM = /^const RNW_POWER_CLARITY\s*=\s*(\[[^\]]*\]);/m.exec(csrc);
  if (run('typeof coachReadFrame') !== 'undefined' || run('typeof coachPowerTargets') !== 'function') flag('1cd needs the render context to have app.js but NOT coach.js (typeof coachReadFrame is ' + run('typeof coachReadFrame') + ', coachPowerTargets ' + run('typeof coachPowerTargets') + ') \u2014 a student in tap mode has no coach.js, and Note Call must deal its cards without it');
  if (/function\s+coachPowerTargets\s*\(/.test(csrc)) flag('coach.js defines coachPowerTargets \u2014 it lives in app.js (Note Call needs it before coach.js loads), and two definitions would drift');
  if (!clarM) flag('coach.js: RNW_POWER_CLARITY not found — 1cd cannot check the clarity Note Call reads at');
  const rnwB = jsFunctionBody(csrc, 'rnwTargets');
  if (rnwB === null || !/coachPowerTargets\(/.test(stripJsComments(rnwB))) flag('coach.js: rnwTargets() must use coachPowerTargets() — Riff Runner and Note Call would drift apart (the third copy of [root, root+7, root+12])');
  const saved = [];
  const setG = (name, val) => { saved.push([name, Object.prototype.hasOwnProperty.call(ctx, name), ctx[name]]); ctx[name] = val; };
  const undo = () => { for (const [n, had, v] of saved.reverse()) { if (had) ctx[n] = v; else delete ctx[n]; } saved.length = 0; };
  try {
    if (clarM) {
      const RNW = run(clarM[1]);

      // The accept rule, on every card Note Call can deal.
      const oracle = (midis, m, power) => {
        const exact = midis.indexOf(m);
        if (exact >= 0 || !power) return exact;
        return midis.findIndex(r => [r - 12, r, r + 12].includes(m));
      };
      const MS = Array.from({ length: 53 }, (_, i) => 28 + i);
      const judge = (cfgObj, pile, label) => {
        const out = run('(function(){ const o = []; ncPool(' + J(cfgObj) + ',' + J(pile) + ').forEach(p => o.push({ p: { str: p.str, note: p.note, power: p.power, frets: p.frets, midis: p.midis }, t: ncTargets(p), a: ' + J(MS) + '.map(m => ncAnswerAt(p, m)) })); return J(o); function J(x){ return JSON.stringify(x); } })()');
        for (const c of JSON.parse(out)) {
          stats.cards++;
          const want = c.p.power ? c.p.midis.flatMap(r => [r - 12, r, r + 12]) : c.p.midis;
          if (J(c.t) !== J(want)) flag(label + ' ' + c.p.note + ' on ' + c.p.str + ': ncTargets is ' + J(c.t) + ', expected ' + J(want));
          MS.forEach((m, i) => {
            stats.answers++;
            const w = oracle(c.p.midis, m, c.p.power);
            if (c.a[i] !== w) flag(label + ' ' + c.p.note + ' on ' + c.p.str + ' (roots ' + J(c.p.midis) + '): ncAnswerAt(' + m + ') is ' + c.a[i] + ', expected ' + w + (c.p.power ? ' (a power card answers its root, octave or octave below, never its 5th, the exact root first)' : ' (a single note answers only its exact pitch)'));
          });
        }
      };
      for (const [lo, hi] of EXPECT.ranges) for (const pile of ['naturals', 'all']) judge({ strings: ['lowE', 'A'], power: true, minFret: lo, maxFret: hi }, pile, 'power ' + lo + '-' + hi + ' ' + pile + ':');
      for (const { id, d } of singles) for (const pile of ['naturals', 'all']) judge({ strings: d.strings, power: false, minFret: d.minFret != null ? d.minFret : 0, maxFret: d.maxFret != null ? d.maxFret : 5 }, pile, id + ' single-note ' + pile + ':');

      // What may follow what: a root a card before could still be ringing as is not dealt next (exact roots: a ringing strum answers only the
      // same chord, measured). An oracle written here, over every card triple, and the real ncDeal run for a few thousand seeded deals, with
      // no coach.js loaded (the first version of this change threw in ncDeal there).
      let dealOut = null;
      try { dealOut = JSON.parse(run(`(function(){
        const overlap = (p, q) => p.midis.some(a => q.midis.includes(a));
        const oracle = (p, last) => { const q1 = last[last.length - 1]; if (q1 && q1.str === p.str && q1.note === p.note) return true; return last.some(q => overlap(p, q)); };
        const cfgs = [];
        ${J(EXPECT.ranges)}.forEach(r => ['naturals', 'all'].forEach(pile => cfgs.push({ pile, cfg: { strings: ['lowE', 'A'], power: true, minFret: r[0], maxFret: r[1] } })));
        ${J(singles.map(x => ({ strings: x.d.strings, minFret: x.d.minFret != null ? x.d.minFret : 0, maxFret: x.d.maxFret != null ? x.d.maxFret : 5 })))}.forEach(c => ['naturals', 'all'].forEach(pile => cfgs.push({ pile, cfg: { strings: c.strings, power: false, minFret: c.minFret, maxFret: c.maxFret } })));
        const R = { clashCalls: 0, clashBad: [], deals: 0, forced: 0, viol: [], powerDeals: 0, powerForced: 0, dealsSingleDiff: 0 };
        let seed = 20261030; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
        const origRandom = Math.random; Math.random = rnd;
        try {
          for (const { pile, cfg } of cfgs) {
            const pool = ncPool(cfg, pile);
            for (const p of pool) for (const q1 of pool) {
              for (const last of [[], [q1]]) { R.clashCalls++; if (ncClash(p, last) !== oracle(p, last)) R.clashBad.push([cfg.power, p.note, p.str, q1.note, q1.str]); }
              for (const q2 of pool) { R.clashCalls++; if (ncClash(p, [q1, q2]) !== oracle(p, [q1, q2])) R.clashBad.push([cfg.power, p.note, p.str, q1.note + q2.note]); }
            }
            for (let round = 0; round < 300; round++) {
              const st = { mode: 'levels', seq: [], requeue: [], bag: [], cfg, L: { pile } };
              for (let i = 0; i < 10; i++) {
                if (rnd() < 0.25) st.requeue.push({ p: pool[Math.floor(rnd() * pool.length)], due: st.seq.length });
                ncDeal(st);
                const d = st.seq[st.seq.length - 1], prev = st.seq.slice(-3, -1);
                const clashes = oracle(d, prev);
                R.deals++; if (cfg.power) R.powerDeals++;
                const q1 = st.seq[st.seq.length - 2]; if (q1 && q1.str === d.str && q1.note === d.note) R.viol.push([cfg.power, d.note, d.str, 'twice in a row']);
                if (clashes) { R.forced++; if (cfg.power) R.powerForced++; if (pool.some(c => !oracle(c, prev))) R.viol.push([cfg.power, d.note, d.str, prev.map(x => x.note + x.str).join(',')]); }
              }
            }
          }
        } finally { Math.random = origRandom; }
        return JSON.stringify(R);
      })()`)); } catch (e) { flag('ncDeal / ncClash threw with no coach.js loaded: ' + e.message + ' \u2014 in tap mode coach.js never loads, so Start would do nothing'); }
      if (dealOut) {
      stats.clashCalls = dealOut.clashCalls; stats.deals = dealOut.deals; stats.forced = dealOut.forced; stats.powerDeals = dealOut.powerDeals; stats.powerForced = dealOut.powerForced;
      for (const b of dealOut.clashBad.slice(0, 3)) flag('ncClash disagrees with the oracle (' + J(b) + ') \u2014 a card could follow one whose strum is still ringing as an answer to it (or a single-note rule changed)');
      if (dealOut.clashBad.length > 3) flag('... and ' + (dealOut.clashBad.length - 3) + ' more ncClash disagreements');
      for (const v of dealOut.viol.slice(0, 3)) flag('ncDeal dealt ' + J(v) + ' though a card that does not clash was available');
      if (dealOut.viol.length > 3) flag('... and ' + (dealOut.viol.length - 3) + ' more ncDeal deals of a clashing card');
      }

      // ncListen: what it asks coachSettlePitch for, and which fret an answer resolves.
      const seen = [], resolved = [], micFlags = [];
      let reply = null;
      setG('COACH_PITCH_GATE', 0.01); setG('coachOnsetAt', 0); setG('coachMicLatencyMs', () => 0); setG('RNW_POWER_CLARITY', RNW);
      setG('coachReadFrame', () => 1);
      setG('coachSettlePitch', (st, targets, rms, floorT, clarity) => { seen.push({ targets: Array.from(targets), clarity: clarity === undefined ? 'undefined' : J(Array.from(clarity)) }); return reply; });
      setG('ncResolve', (st, i, res, info) => { resolved.push({ i, res, fret: info && info.fret }); if (res === 'hit') micFlags.push(!!(info && info.mic)); });
      const ncListen = run('ncListen');
      const cardOf = (cfgObj, note, str) => JSON.parse(run('(function(){ return JSON.stringify(ncPool(' + J(cfgObj) + ', "all").find(p => p.note === ' + J(note) + ' && p.str === ' + J(str) + ')); })()'));
      const E5 = cardOf({ strings: ['lowE', 'A'], power: true, minFret: 0, maxFret: 12 }, 'E5', 'lowE');       // roots 40 (fret 0) and 52 (fret 12)
      const A5 = cardOf({ strings: ['lowE', 'A'], power: true, minFret: 0, maxFret: 12 }, 'A5', 'A');         // roots 45 and 57
      const B5 = cardOf({ strings: ['lowE', 'A'], power: true, minFret: 0, maxFret: 12 }, 'B5', 'lowE');     // one root, 47 (fret 7): the octave below is a pitch YIN can read
      const E1 = cardOf({ strings: ['lowE', 'A'], power: false, minFret: 0, maxFret: 12 }, 'E', 'lowE');      // the same note as a single-note card
      if (!E5 || !A5 || !B5 || !E1 || J(B5.midis) !== J([47]) || J(E5.midis) !== J([40, 52]) || J(E5.frets) !== J([0, 12])) flag('1cd could not build its test cards (E5 on the low E string should have roots 40 and 52 at frets 0 and 12) — ncPool changed');
      else {
        const listen = (cfgPower, seq, idx, grace, answer) => {
          seen.length = 0; resolved.length = 0; reply = answer;
          const st = { key: 'chk', cfg: { power: cfgPower }, seq: seq.map(c => Object.assign({}, c, { res: null })), idx, graceIdx: grace, graceFrom: 1e9, readings: [], attackT: 0, heard: null };
          ncListen(st, 0);
          stats.listens++;
          return { seen: seen.slice(), resolved: resolved.slice(), st };
        };
        const tones = c => c.midis.flatMap(r => [r - 12, r, r + 12]);
        // What it asks for.
        let r1 = listen(true, [E5], 0, null, null);
        if (J(r1.seen[0] && r1.seen[0].targets) !== J(tones(E5))) flag('ncListen (power) asks coachSettlePitch for ' + J(r1.seen[0] && r1.seen[0].targets) + ', expected the octave below, root and octave of each root (no 5th) ' + J(tones(E5)));
        if (!r1.seen[0] || r1.seen[0].clarity !== J(Array.from(RNW))) flag('ncListen (power) reads at clarity ' + (r1.seen[0] && r1.seen[0].clarity) + ', expected RNW_POWER_CLARITY ' + J(Array.from(RNW)) + ' — at the single-note gate YIN finds no pitch in most strums');
        r1 = listen(false, [E1], 0, null, null);
        if (J(r1.seen[0] && r1.seen[0].targets) !== J(E1.midis) || r1.seen[0].clarity !== 'undefined') flag('ncListen (single note) asks for ' + J(r1.seen[0]) + ', expected exactly its note ' + J(E1.midis) + ' at the default clarity — ca-23 must not change');
        // The card in mic grace is listened for too.
        r1 = listen(true, [A5, E5], 1, 0, null);
        if (J(r1.seen[0] && r1.seen[0].targets) !== J(tones(E5).concat(tones(A5)))) flag('ncListen (power, mic grace) asks for ' + J(r1.seen[0] && r1.seen[0].targets) + ', expected this card\'s tones then the grace card\'s ' + J(tones(E5).concat(tones(A5))));
        // Which fret an answer resolves (the exact root first; the octave and the octave below answer the root they belong to; the 5th answers nothing).
        const hit = (pw, card, m) => { const r = listen(pw, [card], 0, null, m); return r.resolved.length ? r.resolved.map(x => x.res + '@' + x.fret).join(',') : 'none'; };
        for (const [m, want] of [[40, 'hit@0'], [28, 'hit@0'], [47, 'none'], [52, 'hit@12'], [59, 'none'], [64, 'hit@12'], [41, 'none'], [45, 'none'], [38, 'none'], [53, 'none']]) {
          const got = hit(true, E5, m);
          if (got !== want) flag('ncListen (power E5, roots at frets 0 and 12): a heard ' + m + ' resolves \'' + got + '\', expected \'' + want + '\'');
        }
        for (const [m, want] of [[40, 'hit@0'], [52, 'hit@12'], [47, 'none'], [59, 'none'], [64, 'none']]) {
          const got = hit(false, E1, m);
          if (got !== want) flag('ncListen (single-note E): a heard ' + m + ' resolves \'' + got + '\', expected \'' + want + '\' — single-note Note Call answers only its exact pitch');
        }
        // One root: the octave below it answers (the pitch a strum of its root and 5th is read as), its 5th (54) and a neighbouring pitch do not.
        for (const [m, want] of [[47, 'hit@7'], [35, 'hit@7'], [54, 'none'], [59, 'hit@7'], [34, 'none'], [36, 'none'], [46, 'none'], [48, 'none']]) {
          const got = hit(true, B5, m);
          if (got !== want) flag('ncListen (power B5, one root at fret 7): a heard ' + m + ' resolves \'' + got + '\', expected \'' + want + '\'');
        }
        // The grace path answers the OLD card with the same rule.
        for (const [pw, card, m, want] of [[true, E5, 28, 'hit@0'], [true, E5, 64, 'hit@12'], [true, E5, 47, 'none'], [true, E5, 41, 'none'], [false, E1, 47, 'none'], [false, E1, 40, 'hit@0']]) {
          const r = listen(pw, [card, pw ? A5 : cardOf({ strings: ['lowE', 'A'], power: false, minFret: 0, maxFret: 12 }, 'A', 'A')], 1, 0, m);
          const got = r.resolved.length ? r.resolved.map(x => x.i + ':' + x.res + '@' + x.fret).join(',') : 'none';
          if (got !== (want === 'none' ? 'none' : '0:' + want)) flag('ncListen (' + (pw ? 'power' : 'single note') + ', mic grace): a heard ' + m + ' for the old card resolves \'' + got + '\', expected \'' + (want === 'none' ? 'none' : '0:' + want) + '\'');
        }
        // Every hit that came from the MIC says so (the main path and the grace path), so ncResolve can name both frets of a two-fret card.
        stats.micHits = micFlags.length;
        if (!micFlags.length || micFlags.includes(false)) flag('ncListen resolved ' + micFlags.filter(x => !x).length + ' of ' + micFlags.length + ' mic hits without { mic: true } \u2014 ncResolve could not tell a heard strum from a tap, and would name one fret for a chord the mic cannot place');
      }
    }
  } finally { undo(); }

  // Every ncp.* string, rendered.
  {
    const I18N = loadI18nTable();
    const keys = new Set(), asked = new Set();
    const origNcK = ctx.ncK, origT = ctx.t;
    ctx.ncK = (pw, nm) => { const k = origNcK(pw, nm); keys.add(k); return k; };
    /* A spy on t() as well (Friday check 2026-11-16): the Note Call code also asks for about 30 nc.* strings DIRECTLY, t('nc.stop'), without
       ncK, so the spy above never saw them: a new direct line on a power-chord screen would show the single-note wording and stay green.
       It records EVERY key, whatever its family. */
    ctx.t = function (k) { if (typeof k === 'string') asked.add(k); return origT.apply(this, arguments); };
    const hadFlash = Object.prototype.hasOwnProperty.call(ctx, 'flashClass');   // fab-tools.js, not in the context: the board marks flash and nothing here looks at them
    if (!hadFlash) ctx.flashClass = () => {};
    try {
      run(`(function(){
        renderNoteCall({ type: 'notecall', power: true, strings: ['lowE', 'A'], minFret: 0, maxFret: 12 }, 'chk1', 'w');
        const st = noteCalls['chk1'];
        for (const answer of [true, false]) for (const coach of [true, false]) for (let lv = 0; lv < NC_LEVELS.length; lv++) {
          st.answer = answer; st.coach = coach; st.level = lv; st.prog.lv = NC_LEVELS.length; ncSetupHtml('chk1');
        }
        const p = Object.assign({}, ncPool(st.cfg, 'all')[0], { res: null });
        ncPromptHtml(p);
        st.key = 'chk1'; st.seq = [p]; st.idx = 0; st.requeue = [];
        ncResolve(st, 0, 'hit', { fret: p.frets[0] });
        p.res = null; ncResolve(st, 0, 'miss', { tap: { k: 'A', f: 7 } });
        p.res = null; ncResolve(st, 0, 'miss', null);
        p.res = null; ncReveal(st);
        st.lvIdx = 0; st.L = ncLevel(st, 0); st.idx = -1; st.seq = [Object.assign({}, p, { res: 'miss' })];
        ncFinish('chk1');
      })()`);
    } catch (e) { flag('rendering Note Call in power mode threw ' + e.message); }
    /* More power screens, for the t() spy only (they hold no ncp.* string): the play screen in both modes with the mic on and off, the count-in
       card, the setup with every level but the first locked, and the done screen after a passed round (the next level unlocked; the last level made faster; the last level at its top speed).
       ncSaveProg is stubbed so a passed round here leaves no saved level behind for the checks below. */
    try {
      run(`(function(){
        const st = noteCalls['chk1'], keepSave = ncSaveProg;
        ncSaveProg = () => {};
        try {
          const p = Object.assign({}, ncPool(st.cfg, 'all')[0], { res: null });
          st.key = 'chk1'; st.requeue = [];
          for (const mode of ['levels', 'answer']) for (const micOn of [true, false]) { st.mode = mode; st.micOn = micOn; st.lvIdx = 0; st.L = ncLevel(st, 0); st.seq = [p]; st.idx = 0; ncPlayHtml('chk1'); }
          st.mode = 'levels'; st.idx = -1; ncPaint(st);
          const lv = st.prog.lv; st.prog.lv = 1; st.level = 0; ncSetupHtml('chk1'); st.prog.lv = lv;   // a locked level's button
          for (const [lvIdx, bpm] of [[0, null], [NC_LEVELS.length - 1, NC_MAX_BPM - NC_FASTER], [NC_LEVELS.length - 1, NC_MAX_BPM]]) {
            if (bpm != null) st.prog.bpm = bpm;
            st.lvIdx = lvIdx; st.L = ncLevel(st, lvIdx); st.idx = -1; st.seq = Array.from({ length: NC_ROUND }, () => Object.assign({}, p, { res: 'hit' }));
            ncFinish('chk1');
          }
        } finally { ncSaveProg = keepSave; }
      })()`);
    } catch (e) { flag('rendering the Note Call power play and passed-round screens threw ' + e.message + ': the direct nc.* strings on them are NOT checked'); }
    finally { ctx.ncK = origNcK; ctx.t = origT; if (!hadFlash) delete ctx.flashClass; try { run('delete noteCalls["chk1"]'); } catch { /* best effort */ } }
    /* The direct nc.* strings. Seen on a power screen: each must be in NC_DIRECT_ON_POWER, a list of lines someone has read as a power-chord
       student would (no "note" where the student plays a chord), so a new direct line fails until it is read and added, or moved to ncK with an
       ncp.* twin. The screens this render cannot reach (the mic starting, refused, lost, and "Heard X") are held by the source: every quoted
       'nc.…' string in the code of app/drills-call.js is in that list or in NC_DIRECT_NOT_RENDERED. Both lists are exact, so neither can go
       stale or blind. */
    {
      /* Asked for directly: every key t() was given on these screens that did not come out of ncK (an ncp.* key is the power wording already). */
      const direct = [...asked].filter(k => !keys.has(k) && !k.startsWith('ncp.')).sort();
      const directNc = direct.filter(k => k.startsWith('nc.')), directOther = direct.filter(k => !k.startsWith('nc.'));
      for (const k of directNc) if (!NC_DIRECT_ON_POWER.includes(k)) flag('a Note Call power-chord screen asks for \'' + k + '\' directly (t(\'' + k + '\'), not through ncK), so it shows the single-note wording: read it as a power-chord student would, then add it to NC_DIRECT_ON_POWER, or give it an ncp.* twin through ncK');
      for (const k of NC_DIRECT_ON_POWER) if (!directNc.includes(k)) flag('\'' + k + '\' is in NC_DIRECT_ON_POWER, but no power screen 1cd renders asks for it directly any more (moved to ncK, deleted, or the render lost a screen): fix the render or take it off the list on purpose');
      /* The same for a string of any OTHER family (review 2026-11-16: the spy read only nc.*, so a new t('fret.playNote') on a power screen was green). */
      for (const k of directOther) if (!NC_OTHER_ON_POWER.includes(k)) flag('a Note Call power-chord screen asks for \'' + k + '\', a string from outside Note Call: read it as a power-chord student would, then add it to NC_OTHER_ON_POWER');
      for (const k of NC_OTHER_ON_POWER) if (!directOther.includes(k)) flag('\'' + k + '\' is in NC_OTHER_ON_POWER, but no power screen 1cd renders asks for it any more: fix the render or take it off the list on purpose');
      /* The source net: every QUOTED 'nc.…' string in the code of app/drills-call.js, comments blanked first (a key kept in a variable,
         const k = 'nc.intro'; t(k), is read too, and a key named in a comment is not). */
      let ncSrc = '';
      try { ncSrc = stripJsComments(readFileSync(join(ROOT, 'app/drills-call.js'), 'utf8')); } catch { flag('app/drills-call.js is missing: the direct nc.* strings NOT checked'); }
      const quoted = [...new Set([...ncSrc.matchAll(/(['"`])(nc\.[A-Za-z][\w.]*)\1/g)].map(m => m[2]))].sort();
      for (const k of quoted) if (!NC_DIRECT_ON_POWER.includes(k) && !NC_DIRECT_NOT_RENDERED.includes(k) && !directNc.includes(k)) flag('app/drills-call.js names \'' + k + '\' in its code and no screen 1cd renders asks for it: render that screen in power mode here, or read the line as a power-chord student would and add it to NC_DIRECT_NOT_RENDERED');
      for (const k of NC_DIRECT_NOT_RENDERED) if (!quoted.includes(k) || directNc.includes(k)) flag('\'' + k + '\' is in NC_DIRECT_NOT_RENDERED but ' + (directNc.includes(k) ? 'a rendered power screen now asks for it: move it to NC_DIRECT_ON_POWER' : 'the code of app/drills-call.js no longer names it: take it off the list'));
      /* The lists hold key NAMES, so the words are read here too: a listed line that says "note" / "nota" (its {placeholders} aside) is the
         single-note wording on a power-chord screen, whenever it was reworded. */
      stats.directRead = 0;
      for (const k of [...NC_DIRECT_ON_POWER, ...NC_DIRECT_NOT_RENDERED, ...NC_OTHER_ON_POWER]) {
        if (!I18N[k] || !I18N[k].en || !I18N[k].es) { flag('i18n ' + k + ' (on a 1cd list of lines a power-chord student reads) is missing its English or Spanish: its wording NOT read'); continue; }
        stats.directRead++;
        for (const lang of ['en', 'es']) if (/\bnot[ea]s?\b/i.test(I18N[k][lang].replace(/\{\w+\}/g, ' '))) flag('i18n ' + k + ' (' + lang + '): "' + I18N[k][lang] + '" says "note" / "nota" and a power-chord student reads it (they play a chord): reword it, or give it an ncp.* twin through ncK');
      }
      stats.direct = directNc.length; stats.directSrc = quoted.length; stats.other = directOther.length;
    }
    const defined = Object.keys(I18N).filter(k => k.startsWith('ncp.'));
    stats.keys = keys.size;
    for (const k of keys) {
      if (!k.startsWith('ncp.')) flag('power mode asked for \'' + k + '\' — ncK lost the power flag, the student would read the single-note wording');
      else if (!I18N[k] || !I18N[k].en || !I18N[k].es) flag('i18n ' + k + ' is missing its English or Spanish');
      else if (I18N[k].es === I18N[k].en) flag('i18n ' + k + ': the Spanish is just the English');
    }
    for (const k of defined) if (!keys.has(k)) flag('i18n ' + k + ' is defined but no Note Call power screen shows it (dead, or a screen 1cd does not reach)');
    if (defined.length !== EXPECT.keys) flag('1cd sees ' + defined.length + ' ncp.* keys, pinned at ' + EXPECT.keys + ' — a new power-mode string needs its Spanish and a screen that shows it (update the pin on purpose)');
  }
  /* What a HIT says about the fret (Friday check R1-1, Jonathan 2026-10-31;
     tightened after the review, R3-3). On a card with two frets (E5 on the low E
     string: 0 and 12) the mic cannot reliably tell the octaves apart and credited
     fret 0 when the student played fret 12, so a MIC hit now names every fret
     ("fret 0 / 12", "traste 0 / 12") and flashes both markers green on the board;
     a tap names and flashes only the fret tapped, and a card with one fret, or
     any single-note card, names and flashes its one fret. The real ncResolve (mic
     hits) and the real ncTap (taps, scored and play-along) are run on a two-fret
     power card, a one-fret power card and a two-fret single-note card, in English
     and Spanish. The text is read back AND every flashClass call is recorded, so
     the check sees which marker flashed, on which string, in which colour. */
  {
    const origGet = ctx.document.getElementById, recs = {};
    ctx.__flashes = [];
    ctx.document.getElementById = id => recs[id] || (recs[id] = Object.assign(origGet(id), { id }));
    const hadFlash2 = Object.prototype.hasOwnProperty.call(ctx, 'flashClass'), origFlash = ctx.flashClass;
    ctx.flashClass = (el, cls) => { ctx.__flashes.push((el && el.id) + '|' + cls); };
    try {
      for (const lang of ['en', 'es']) {
        run('setLang(' + J(lang) + ')');
        const o = JSON.parse(run(`(function(){
          const o = {};
          const mk = (sid, power) => { renderNoteCall({ type: 'notecall', power, strings: ['lowE', 'A'], minFret: 0, maxFret: 12 }, sid, 'w'); const st = noteCalls[sid]; st.key = sid; return st; };
          const reset = (st, card, mode) => { __flashes.length = 0; st.seq = [Object.assign({}, card, { res: null })]; st.idx = 0; st.requeue = []; st.phase = 'play'; st.mode = mode; st.locked = false; };
          const read = st => ({ t: document.getElementById('nc-fb-' + st.key).textContent, f: __flashes.slice() });
          const mic = (st, card, fret) => { reset(st, card, 'levels'); ncResolve(st, 0, 'hit', { fret, mic: true }); return read(st); };
          const tap = (st, card, fret, mode) => { reset(st, card, mode); ncTap(st.key, card.str, fret); return read(st); };
          const pw = mk('chk-fb1', true), sn = mk('chk-fb2', false);
          const two = ncPool(pw.cfg, 'all').find(c => c.frets.length === 2), one = ncPool(pw.cfg, 'all').find(c => c.frets.length === 1), sTwo = ncPool(sn.cfg, 'all').find(c => c.frets.length === 2);
          o.two = two && two.frets; o.twoStr = two && two.str; o.one = one && one.frets; o.oneStr = one && one.str; o.sTwo = sTwo && sTwo.frets; o.sTwoStr = sTwo && sTwo.str;
          if (two && one && sTwo) {
            o.micTwo = mic(pw, two, two.frets[1]);
            o.micTwo0 = mic(pw, two, two.frets[0]);
            o.tapTwo = tap(pw, two, two.frets[1], 'levels');
            o.tapTwoAnswer = tap(pw, two, two.frets[1], 'answer');
            o.micOne = mic(pw, one, one.frets[0]);
            o.micSingle = mic(sn, sTwo, sTwo.frets[1]);
          }
          delete noteCalls['chk-fb1']; delete noteCalls['chk-fb2'];
          return JSON.stringify(o);
        })()`));
        const W = lang === 'en' ? 'fret' : 'traste';
        if (!o.two || !o.one || !o.sTwo) { flag(lang + ': 1cd could not build a two-fret power card, a one-fret power card and a two-fret single-note card for the hit feedback (' + J(o) + ') — ncPool changed'); continue; }
        const both = W + ' ' + o.two.join(' / ');
        const want = (sid, str, frets) => new Set(frets.map(f => 'fgm-' + sid + '-' + str + '-' + f + '|fg-good'));
        const flashesAre = (r, set) => { const got = new Set(r.f); return got.size === set.size && [...set].every(x => got.has(x)) && r.f.every(x => set.has(x)); };
        const show = r => J(r.f);
        if (!o.micTwo.t.includes(both)) flag(lang + ': a mic hit on a two-fret power card says \'' + o.micTwo.t + '\', expected it to name both frets (\'' + both + '\')');
        if (!flashesAre(o.micTwo, want('chk-fb1', o.twoStr, o.two))) flag(lang + ': a mic hit on a two-fret power card flashes ' + show(o.micTwo) + ', expected both frets ' + J(o.two) + ' on the ' + o.twoStr + ' string, green');
        if (!o.micTwo0.t.includes(both)) flag(lang + ': a mic hit credited to fret ' + o.two[0] + ' says \'' + o.micTwo0.t + '\', expected both frets (\'' + both + '\')');
        if (!flashesAre(o.micTwo0, want('chk-fb1', o.twoStr, o.two))) flag(lang + ': a mic hit credited to fret ' + o.two[0] + ' flashes ' + show(o.micTwo0) + ', expected both frets green');
        for (const [name, r] of [['TAP (scored)', o.tapTwo], ['TAP (play-along)', o.tapTwoAnswer]]) {
          if (!r.t.includes(W + ' ' + o.two[1]) || r.t.includes(' / ')) flag(lang + ': a ' + name + ' on fret ' + o.two[1] + ' of a two-fret power card says \'' + r.t + '\', expected just that fret');
          if (!flashesAre(r, want('chk-fb1', o.twoStr, [o.two[1]]))) flag(lang + ': a ' + name + ' on fret ' + o.two[1] + ' flashes ' + show(r) + ', expected only that fret, green');
        }
        if (!o.micOne.t.includes(W + ' ' + o.one[0]) || o.micOne.t.includes(' / ')) flag(lang + ': a mic hit on a one-fret power card says \'' + o.micOne.t + '\', expected just fret ' + o.one[0]);
        if (!flashesAre(o.micOne, want('chk-fb1', o.oneStr, o.one))) flag(lang + ': a mic hit on a one-fret power card flashes ' + show(o.micOne) + ', expected only fret ' + o.one[0] + ' on the ' + o.oneStr + ' string, green');
        if (!o.micSingle.t.includes(W + ' ' + o.sTwo[1]) || o.micSingle.t.includes(' / ')) flag(lang + ': a mic hit on a single-note card says \'' + o.micSingle.t + '\', expected just fret ' + o.sTwo[1] + ' (a single note is exact)');
        if (!flashesAre(o.micSingle, want('chk-fb2', o.sTwoStr, [o.sTwo[1]]))) flag(lang + ': a mic hit on a single-note card flashes ' + show(o.micSingle) + ', expected only fret ' + o.sTwo[1] + ' on the ' + o.sTwoStr + ' string, green');
        stats.fbRenders += 6;
      }
    } catch (e) { flag('rendering the Note Call hit feedback threw ' + e.message); }
    finally { ctx.document.getElementById = origGet; delete ctx.__flashes; if (hadFlash2) ctx.flashClass = origFlash; else delete ctx.flashClass; try { run('setLang("en")'); } catch { /* best effort */ } }
  }
  if (bad === 0) ok(EXPECT.power + ' power drills on ca-43 (frets ' + EXPECT.ranges.map(r => r.join('-')).join(' / ') + '); ' + stats.cards + ' cards x 53 pitches = ' + stats.answers + ' answers match the oracle (single-note cards exactly as before); ' + stats.clashCalls + ' ncClash calls match an oracle and ' + stats.deals + ' seeded ncDeal deals (no coach.js loaded) never dealt a clashing card while a clean one existed (' + stats.powerForced + ' of ' + stats.powerDeals + ' power deals had to, every card left clashing; ' + (stats.forced - stats.powerForced) + ' of ' + (stats.deals - stats.powerDeals) + ' single-note); ' + stats.listens + ' ncListen calls (targets, clarity, main and grace fret); ' + stats.micHits + ' mic hits all flagged as the mic; ' + stats.fbRenders + ' hit-feedback renders (a mic hit on a two-fret power card names and flashes both frets; a tap, scored or play-along, a one-fret card and a single note name and flash one); ' + stats.keys + ' of ' + EXPECT.keys + ' ncp.* strings rendered, EN + ES; ' + stats.direct + ' nc.* strings asked for directly on the power screens are the ' + NC_DIRECT_ON_POWER.length + ' on the read list, and the other ' + (stats.directSrc - stats.direct) + ' of ' + stats.directSrc + ' in app/drills-call.js are the ' + NC_DIRECT_NOT_RENDERED.length + ' listed as not rendered; ' + stats.other + ' strings of other families on those screens are the ' + NC_OTHER_ON_POWER.length + ' listed; none of the ' + stats.directRead + ' listed lines says "note" / "nota" (EN + ES)');
}

/* 1cn. CALL THE CHORD (step.drill 'chordcall', ca-48, work order 2026-11-05).
   The record plays one section of a play-along card and the student taps (or
   picks) the next chord in the last beat before the band reaches it. Nothing a
   source check can see decides whether that works, so this EXECUTES the real
   app.js in the 0b context:
   - the data: ca-48 has four chordcall drills (Watchtower and Sweet Child, each
     Follow and Call) and ca-50 four more ("the cure": its verses and its chorus,
     each Follow and Call), each naming a card and a section that exist, with the
     number of changes, the pass line and the chord buttons pinned; no other
     activity uses the type;
   - every change in every section, at both speeds (the slow file and the fast
     one): the changes strictly increase and sit inside the played window; each
     has a window that opens before it and a window of at least one beat, or the
     window is reported as cut (a change closer than a beat to the one before);
     the changes are exactly the lyric sheet's own (pcSheetMap) on the same
     card — the drill reads the data the sheet reads;
   - the taps, on a fake clock through the real chcAct / chcFrame / chcPaint /
     chcFinish: in Follow a tap in the beat before the window is an early miss
     (2026-11-09) and one before that beat does nothing; tapping every 250 ms
     passes no Follow round (every drill, both speeds, 10 starting offsets), and
     a player who taps 30 ms before each change and again 150 ms later (just
     after it) passes every one; in
     Call an early pick does nothing; a tap in the window is a
     hit (a wrong pick in Call a miss), one after the change is late, none is a
     miss when the next window opens; in Call the box says "?" until the change
     has come (sampled across every change, 20 ms apart) and names it after;
   - the space-bar listeners: keydown and keyup both come off on Stop, a held
     key and a key typed in a field do nothing, a real space bar taps and is
     cancelled (so the page does not scroll);
   - every chc.* string the setup, play and done screens show exists in English
     and Spanish and none defined is unused.
   Pinned: 8 drills, the change counts below, 40 chc.* keys. */
function checkChordCall(ctx) {
  head('1cn. Call the chord (ca-48, ca-50): windows, taps, the hidden chord, the space bar');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1cn cannot run — the 0b render context is unavailable'); return; }
  const J = JSON.stringify;
  const run = x => vm.runInContext(x, ctx);
  const EXPECT = {
    keys: 40,
    drills: [
      { id: 'ca-48', card: 'ca-29', section: 'Verse 1', mode: 'follow', n: 32, passAt: 32, chords: ['A5', 'G5', 'F5'] },
      { id: 'ca-48', card: 'ca-29', section: 'Verse 1', mode: 'call',   n: 10, passAt: 8,  chords: ['A5', 'G5', 'F5'] },
      { id: 'ca-48', card: 'ca-33', section: 'Verse 1', mode: 'follow', n: 7,  passAt: 7,  chords: ['D5', 'C5', 'G5'] },
      { id: 'ca-48', card: 'ca-33', section: 'Intro',   mode: 'call',   n: 10, passAt: 8,  chords: ['D5', 'C5', 'G5'] },
      // ca-50 (Day 38, a practice day): "the cure" — its verses are A5 C5 F5, its chorus D5 F5 C5 G5, four beats a chord. Luna (two chords) and Seven Nation Army (a riff, changes under a beat apart) do not fit a Call step.
      { id: 'ca-50', card: 'ca-30', section: '2 Verses', mode: 'follow', n: 16, passAt: 16, chords: ['A5', 'C5', 'F5'] },
      { id: 'ca-50', card: 'ca-30', section: '2 Verses', mode: 'call',   n: 10, passAt: 8,  chords: ['A5', 'C5', 'F5'] },
      { id: 'ca-50', card: 'ca-30', section: 'Chorus 1', mode: 'follow', n: 12, passAt: 12, chords: ['D5', 'F5', 'C5', 'G5'] },
      { id: 'ca-50', card: 'ca-30', section: 'Chorus 1', mode: 'call',   n: 10, passAt: 8,  chords: ['D5', 'F5', 'C5', 'G5'] },
    ],
  };
  const stats = { drills: 0, changes: 0, windows: 0, cut: 0, sheet: 0, taps: 0, samples: 0, screens: 0, keys: 0 };

  // The data.
  const acts = run('window.CLASS_ACTIVITIES || []');
  const all = [];
  for (const a of acts) (a.steps || []).forEach((st, i) => { if (st && st.drill && st.drill.type === 'chordcall') all.push({ id: a.id, i, d: st.drill }); });
  for (const id of ['ca-48', 'ca-50']) {
    const c = acts.find(a => a.id === id);
    if (!c) { flag(id + ' is gone — 1cn checks its four drills'); return; }
    if ((c.steps || []).some(s => s.text) || c.view !== 'focus' || (c.steps || []).length !== 4) flag(id + ' must be a Focus-view activity of four steps with no text on any step (the widget carries its own directions)');
  }
  if (all.some(x => x.id !== 'ca-48' && x.id !== 'ca-50')) flag('chordcall drills outside ca-48 and ca-50 (' + [...new Set(all.map(x => x.id))].join(', ') + ') — 1cn pins those two; give the new one its pin on purpose');
  if (all.length !== EXPECT.drills.length) flag('1cn sees ' + all.length + ' chordcall drills, pinned at ' + EXPECT.drills.length);
  EXPECT.drills.forEach((e, i) => {
    const d = all[i] && all[i].d;
    if (!d || all[i].id !== e.id || d.card !== e.card || d.section !== e.section || d.mode !== e.mode) flag(e.id + ' drill ' + (i + 1) + ': expected ' + J({ id: e.id, card: e.card, section: e.section, mode: e.mode }) + ', got ' + J(d && { id: all[i].id, card: d.card, section: d.section, mode: d.mode }));
  });

  // Every change, both speeds.
  const walk = JSON.parse(run(`(function(){
    const out = [];
    ${J(all)}.forEach(({ id, i, d }) => {
      const M = chcModel(d);
      if(!M){ out.push({ id, i, d, missing: true }); return; }
      const sheet = pcSheetMap(M.L).start.filter(x => x.si === M.si).map(x => x.name);
      const row = { id, i, d, n: M.n, passAt: M.passAt, chords: M.chords, names: M.targets.map(x => x.name), sheet, tiers: [] };
      [true, false].forEach(slow => {
        const win = snippetWindow(M.L.tr, { fromBar: M.S.fromBar, bars: M.S.bars * M.S.reps }, slow);
        const w = chcWindows(win, M.targets, M.bpb);
        row.tiers.push({ slow, start: win.start, end: win.end, w: w.map(x => [x.at, x.open, x.beatSec]), grace: CHC_GRACE });
      });
      out.push(row);
    });
    return JSON.stringify(out);
  })()`));
  walk.forEach((r, ri) => {
    const e = EXPECT.drills[ri] || {};
    const tag = r.id + ' step ' + (r.i + 1) + ' (' + (r.d.card + ' ' + r.d.section + ' ' + r.d.mode) + ')';
    if (r.missing) { flag(tag + ': chcModel returned null — the card or the section is not there'); return; }
    stats.drills++;
    if (r.n !== e.n) flag(tag + ': ' + r.n + ' changes, pinned at ' + e.n);
    if (r.passAt !== e.passAt) flag(tag + ': pass line ' + r.passAt + ', pinned at ' + e.passAt + (r.d.mode === 'call' ? ' (8 of 10)' : ' (every change)'));
    if (J(r.chords) !== J(e.chords)) flag(tag + ': chord buttons ' + J(r.chords) + ', expected ' + J(e.chords));
    // The drill reads the sheet's data: its changes are the sheet's for this section (a first chord that carries over from the section before is the drill's, not the sheet's).
    const nm = r.d.mode === 'follow' ? r.names : run('chcModel(' + J(Object.assign({}, r.d, { mode: 'follow' })) + ').targets.map(x => x.name)');
    const same = J(nm) === J(r.sheet) || J(nm.slice(1)) === J(r.sheet);
    if (!same) flag(tag + ': its changes ' + J(nm) + ' are not the lyric sheet\'s own ' + J(r.sheet));
    else stats.sheet++;
    for (const tr of r.tiers) {
      let prevAt = -Infinity;
      tr.w.forEach(([at, open, beatSec], k) => {
        stats.changes++; stats.windows++;
        const lenBeats = (at - open) / beatSec;
        const lab = tag + ' change ' + (k + 1) + ' (' + (tr.slow ? 'slower' : 'normal') + ')';
        if (!(at > prevAt)) flag(lab + ': does not come after the change before it');
        if (at < tr.start - 1e-6 || at > tr.end + 1e-6) flag(lab + ': at ' + at.toFixed(2) + ' s, outside the played window ' + tr.start.toFixed(2) + '-' + tr.end.toFixed(2));
        if (!(open < at)) flag(lab + ': its window does not open before the change');
        if (k > 0 && open < prevAt + tr.grace - 1e-9) flag(lab + ': its window opens before the change before it has been given its grace');
        if (lenBeats < 1 - 1e-6) { stats.cut++; if (lenBeats < 0.5) flag(lab + ': window of ' + lenBeats.toFixed(2) + ' beats — shorter than half a beat is not a fair window'); }
        prevAt = at;
      });
    }
  });

  // The taps, on a fake clock, through the real functions.
  const recs = {};
  const origGet = ctx.document.getElementById, origAdd = ctx.document.addEventListener, origRem = ctx.document.removeEventListener, origAct = ctx.document.activeElement;
  const mkEl = id => ({ id, textContent: '', innerHTML: '', className: '', children: [], isConnected: true, log: [], classList: { toggle(c, on) { this.owner.log.push(c + ':' + !!on); }, add(){}, remove(){}, contains(){ return false; } } });
  ctx.document.getElementById = id => recs[id] || (recs[id] = (e => { e.classList.owner = e; return e; })(mkEl(id)));
  try {
    const t = JSON.parse(run(`(function(){
      const R = { bad: [], taps: 0, samples: 0 };
      const lat = snipLatency();
      const mk = (mode, card, section) => {
        const drill = { type: 'chordcall', card, section, mode };
        const M = chcModel(drill);
        const win = snippetWindow(M.L.tr, { fromBar: M.S.fromBar, bars: M.S.bars * M.S.reps }, true);
        const st = { key: 'chk', drill, M, phase: 'play', slow: true, streak: 0, counting: false, win, wins: chcWindows(win, M.targets, M.bpb), k: 0, n: M.n, res: [],
                     timers: [], clicks: [], shown: '', audio: { currentTime: 0, ended: false, pause(){}, play(){ return Promise.resolve(); } } };
        chordCalls.chk = st; chcLive = 'chk';
        return st;
      };
      const setH = (st, h) => { st.audio.currentTime = h + lat; };
      const fb = () => document.getElementById('chc-fb-chk').textContent;
      const bad = m => R.bad.push(m);
      // Follow: early / hit / late / none.
      let st = mk('follow', 'ca-29', 'Verse 1');
      setH(st, chcEarlyFrom(st.wins, 0) - 0.05); chcAct('chk', null); R.taps++;
      if(st.k !== 0 || st.res.length) bad('Follow: a tap before the early beat was taken (k=' + st.k + ')');
      setH(st, st.wins[0].open + 0.01); chcAct('chk', null); R.taps++;
      if(st.res[0] !== 'hit' || st.k !== 1) bad('Follow: a tap just inside the window is ' + st.res[0]);
      // The early beat (2026-11-09): a tap in the beat before change 2's window is a miss that uses up the change.
      if(!(chcEarlyFrom(st.wins, 1) < st.wins[1].open - 0.02)) bad('Follow: change 2 of ca-29 Verse 1 has no early beat');
      setH(st, st.wins[1].open - 0.02); chcAct('chk', null); R.taps++;
      if(st.res[1] !== 'early' || st.k !== 2 || document.getElementById('chc-fb-chk').textContent !== t('chc.fbEarlyMiss', { chord: st.M.targets[1].name, pick: '' })) bad('Follow: a tap in the beat before the window is ' + st.res[1] + ' (k=' + st.k + '), expected an early miss');
      st.k = 1; st.res = st.res.slice(0, 1);
      setH(st, st.wins[1].at + CHC_GRACE + 0.01); chcAct('chk', null); R.taps++;
      if(st.res[1] !== 'late' || st.k !== 2) bad('Follow: a tap after the change is ' + st.res[1] + ', expected late');
      setH(st, st.wins[2].at); chcAct('chk', null); R.taps++;
      if(st.res[2] !== 'hit') bad('Follow: a tap exactly on the change is ' + st.res[2]);
      setH(st, st.wins[3].at + CHC_GRACE - 0.001); chcAct('chk', null); R.taps++;
      if(st.res[3] !== 'hit') bad('Follow: a tap inside the grace after the change is ' + st.res[3]);
      setH(st, st.wins[4].open + 0.001); chcFrame();
      if(st.res.length !== 4 || st.k !== 4) bad('Follow: a frame inside the next window should not resolve the change before it (k=' + st.k + ')');
      setH(st, st.wins[5].open + 0.001); chcFrame();
      if(st.res[4] !== 'none' || st.k !== 5) bad('Follow: no tap by the next window should be a miss, got ' + st.res[4] + ' k=' + st.k);
      // The last change: a miss once a beat has passed.
      st.k = st.n - 1;
      setH(st, st.wins[st.n - 1].at + st.wins[st.n - 1].beatSec + 0.01); chcFrame();
      if(st.res[st.n - 1] !== 'none') bad('Follow: the last change with no tap should be a miss, got ' + st.res[st.n - 1]);
      // Mashing passes nothing; a real player with a double tap passes everything (2026-11-09). Every Follow drill, both speeds.
      R.mash = { rounds: 0, passed: 0, earlies: 0 }; R.dbl = { rounds: 0, passed: 0 };
      const follows = (window.CLASS_ACTIVITIES || []).flatMap(a => (a.steps || []).map(s => s.drill)).filter(d => d && d.type === 'chordcall' && d.mode === 'follow');
      const mkAt = (d, slow) => { const s2 = mk('follow', d.card, d.section); s2.slow = slow;
        s2.win = snippetWindow(s2.M.L.tr, { fromBar: s2.M.S.fromBar, bars: s2.M.S.bars * s2.M.S.reps }, slow); s2.wins = chcWindows(s2.win, s2.M.targets, s2.M.bpb); return s2; };
      for(const d of follows) for(const slow of [true, false]){
        for(let off = 0; off < 10; off++){
          st = mkAt(d, slow);
          for(let h = st.win.start + off * 0.025; h < st.win.end + 1 && st.phase === 'play'; h += 0.25){ setH(st, h); chcFrame(); if(st.phase === 'play'){ chcAct('chk', null); R.taps++; } }
          R.mash.rounds++; if(st.res.length === st.n && st.res.every(r => r === 'hit')) R.mash.passed++; R.mash.earlies += st.res.filter(r => r === 'early').length;
          chcStop('chk');
        }
        st = mkAt(d, slow);
        for(let k = 0; k < st.n; k++){
          const w = st.wins[k], tap = w.at - 0.03;
          setH(st, tap); chcFrame(); chcAct('chk', null); setH(st, tap + 0.15); chcAct('chk', null); R.taps += 2;
        }
        R.dbl.rounds++; if(st.res.length === st.n && st.res.every(r => r === 'hit')) R.dbl.passed++; else bad('Follow ' + d.card + ' ' + d.section + (slow ? ' slower' : ' normal') + ': a player tapping 30 ms before each change and again 150 ms later got ' + JSON.stringify(st.res));
        chcStop('chk');
      }
      if(R.mash.rounds !== 80 || R.mash.passed !== 0) bad('Follow: tapping every 250 ms passed ' + R.mash.passed + ' of ' + R.mash.rounds + ' rounds (4 drills x 2 speeds x 10 offsets; expected 0 of 80)');
      if(R.dbl.rounds !== 8) bad('Follow: the double-tap player ran ' + R.dbl.rounds + ' rounds, expected 8');
      // Finish: every change resolved; a perfect round counts towards the streak, a miss resets it.
      chcStop('chk');
      st = mk('follow', 'ca-33', 'Verse 1'); st.res = st.M.targets.map(() => 'hit'); st.k = st.n; chcFinish('chk');
      if(st.phase !== 'done' || st.streak !== 1) bad('Follow: a perfect round should be done with a streak of 1, got ' + st.phase + '/' + st.streak);
      st = mk('follow', 'ca-33', 'Verse 1'); st.streak = 1; st.res = st.M.targets.map((x, i) => i === 2 ? 'late' : 'hit'); st.k = st.n; chcFinish('chk');
      if(st.streak !== 0) bad('Follow: a round with a miss should reset the streak, got ' + st.streak);
      // Call: wrong pick, right pick, hidden until the change.
      st = mk('call', 'ca-29', 'Verse 1');
      const wrong = st.M.chords.find(c => c !== st.M.targets[0].name);
      setH(st, st.wins[0].open + 0.01); chcAct('chk', wrong); R.taps++;
      if(st.res[0] !== 'wrong') bad('Call: a wrong pick in the window is ' + st.res[0]);
      setH(st, st.wins[1].open + 0.01); chcAct('chk', st.M.targets[1].name); R.taps++;
      if(st.res[1] !== 'hit') bad('Call: the right pick in the window is ' + st.res[1]);
      setH(st, st.wins[2].open - 0.05); chcAct('chk', st.M.targets[2].name); R.taps++;
      if(st.k !== 2) bad('Call: a pick before the window opened was taken');
      // A tap on the "?" box names no chord: in a Call round it is not an answer, in time or not (Friday check 2026-11-06).
      st.k = 3; st.res = st.res.slice(0, 3);
      setH(st, st.wins[3].open + 0.01); chcAct('chk', null); R.taps++;
      if(st.k !== 3 || st.res[3] === 'hit') bad('Call: a tap with no chord picked inside the window passed it (k=' + st.k + ', ' + st.res[3] + ')');
      chcStop('chk');
      // The box says "?" until the change has come. Every change, sampled 20 ms apart from a beat before it to a beat after.
      for(const [card, section] of [['ca-29', 'Verse 1'], ['ca-33', 'Intro']]){
        st = mk('call', card, section);
        for(let k = 0; k < st.n; k++){
          st.k = k; st.res = st.res.slice(0, k);
          const at = st.wins[k].at, pre = st.M.targets[k].name;
          for(let h = at - 2 * st.wins[k].beatSec; h < at + 0.4; h += 0.02){
            if(k > 0 && h < st.wins[k - 1].at + 0.05) continue;
            setH(st, h); st.shown = ''; chcPaint(st, h); R.samples++;
            const txt = document.getElementById('chc-nextname-chk').textContent;
            if(h < at && txt !== '?') bad(card + ' ' + section + ' change ' + (k + 1) + ': the box shows ' + JSON.stringify(txt) + ' ' + (at - h).toFixed(3) + ' s before the change');
            if(h >= at && txt !== pre) bad(card + ' ' + section + ' change ' + (k + 1) + ': the box shows ' + JSON.stringify(txt) + ' after the change, expected ' + pre);
          }
        }
        chcStop('chk');
      }
      // The play screen of a Call drill offers every chord and names none in the box.
      st = mk('call', 'ca-29', 'Verse 1'); st.phase = 'play';
      const html = chcPlayHtml('chk');
      if(!/id="chc-nextname-chk">\\?</.test(html)) bad('Call: the first play screen does not open with a "?" in the box');
      if(st.M.chords.some(c => html.indexOf('data-chc-pick="' + c + '"') < 0)) bad('Call: a chord button is missing from the play screen');
      delete chordCalls.chk; chcLive = null;
      return JSON.stringify({ bad: R.bad, taps: R.taps, samples: R.samples, mash: R.mash, dbl: R.dbl });
    })()`));
    for (const m of t.bad.slice(0, 8)) flag(m);
    if (t.bad.length > 8) flag('... and ' + (t.bad.length - 8) + ' more');
    stats.taps = t.taps; stats.samples = t.samples; stats.mash = t.mash; stats.dbl = t.dbl;

    // The defaults (tools/smoke.mjs clicks the speed switch and reloads): a drill opens on its setup screen, Slower pressed, no streak.
    const def = JSON.parse(run(`(function(){ const o = {}; ['follow', 'call'].forEach(m => { renderChordCall({ type: 'chordcall', card: 'ca-29', section: 'Verse 1', mode: m }, 'chk3'); const s = chordCalls.chk3; const h = chcSetupHtml('chk3');
      o[m] = { slow: s.slow, phase: s.phase, streak: s.streak, slowerPressed: /aria-pressed="true" data-chc-slow="1"/.test(h), normalPressed: /aria-pressed="true" data-chc-slow="0"/.test(h) }; delete chordCalls.chk3; }); return JSON.stringify(o); })()`));
    for (const m of ['follow', 'call']) {
      const d = def[m];
      if (d.slow !== true || !d.slowerPressed || d.normalPressed) flag('a new ' + m + ' drill does not open with Slower pressed (slow=' + d.slow + ') — the default is pinned at Slower, the file the room counts to');
      if (d.phase !== 'setup' || d.streak !== 0) flag('a new ' + m + ' drill opens on ' + d.phase + ' with a streak of ' + d.streak + ', expected the setup screen and 0');
    }

    // The space bar.
    const added = [], removed = [];
    ctx.document.addEventListener = (type, fn) => added.push([type, fn]);
    ctx.document.removeEventListener = (type, fn) => removed.push([type, fn]);
    const keyOut = JSON.parse(run(`(function(){
      const o = { bad: [] };
      const st = { key: 'chk', M: chcModel({ type: 'chordcall', card: 'ca-29', section: 'Verse 1', mode: 'follow' }), phase: 'play', counting: false, k: 0, n: 3, res: [], wins: [], timers: [], clicks: [], audio: null };
      chordCalls.chk = st; chcLive = 'chk';
      const acts = []; const realAct = chcAct; window.chcAct = (k, p) => { acts.push([k, p]); };
      chcKeyOn();
      o.keyOnFns = [typeof chcKeyFn, typeof chcKeyUpFn];
      const ev = (o2) => Object.assign({ code: 'Space', key: ' ', repeat: false, prevented: 0, preventDefault(){ this.prevented++; } }, o2 || {});
      const e1 = ev(); chcKeyFn(e1);
      if(acts.length !== 1 || !e1.prevented) o.bad.push('a space bar press did not tap and cancel the page scroll');
      const e2 = ev({ repeat: true }); chcKeyFn(e2);
      if(acts.length !== 1 || e2.prevented) o.bad.push('a held space bar (repeat) tapped again or was cancelled');
      const e3 = ev({ code: 'KeyA', key: 'a' }); chcKeyFn(e3);
      if(acts.length !== 1 || e3.prevented) o.bad.push('another key tapped');
      document.activeElement = { tagName: 'INPUT' }; const e4 = ev(); chcKeyFn(e4);
      if(acts.length !== 1 || e4.prevented) o.bad.push('a space typed in a field tapped or was cancelled');
      document.activeElement = { tagName: 'TEXTAREA' }; const e5 = ev(); chcKeyFn(e5);
      document.activeElement = { tagName: 'SELECT' }; const e6 = ev(); chcKeyFn(e6);
      if(acts.length !== 1 || e5.prevented || e6.prevented) o.bad.push('a space in a textarea or select tapped or was cancelled');
      document.activeElement = null;
      const e7 = ev(); chcKeyUpFn(e7);
      if(!e7.prevented) o.bad.push('the space bar key-up was not cancelled (a focused button would click a second time)');
      chcStop('chk');
      o.after = [chcKeyFn, chcKeyUpFn];
      window.chcAct = realAct; delete chordCalls.chk; chcLive = null;
      return JSON.stringify(o);
    })()`));
    for (const m of keyOut.bad) flag('space bar: ' + m);
    const types = a => a.map(x => x[0]).sort().join(',');
    if (types(added) !== 'keydown,keyup') flag('the space-bar listeners added were ' + types(added) + ', expected keydown,keyup');
    if (types(removed) !== 'keydown,keyup' || added.some(([ty, fn]) => !removed.some(([ty2, fn2]) => ty === ty2 && fn === fn2))) flag('Stop removed ' + types(removed) + ' — every listener the round added must come off, the same function');
    if (keyOut.after.some(x => x !== null)) flag('chcKeyFn / chcKeyUpFn are not cleared after Stop');
    stats.keys = added.length;

    // Every chc.* string, rendered in both languages.
    const I18N = loadI18nTable();
    const used = new Set();
    const origT = ctx.t;
    ctx.t = (k, p) => { used.add(k); return origT(k, p); };
    try {
      for (const lang of ['en', 'es']) {
        run('setLang(' + J(lang) + ')');
        run(`(function(){
          for (const [card, section, mode] of [['ca-29', 'Verse 1', 'follow'], ['ca-29', 'Verse 1', 'call']]) {
            const drill = { type: 'chordcall', card, section, mode };
            renderChordCall(drill, 'chk2');
            const st = chordCalls.chk2;
            st.streak = 1; chcSetupHtml('chk2'); st.msg = 'x'; chcSetupHtml('chk2'); st.msg = '';
            st.slow = false; chcSetupHtml('chk2'); st.slow = true;
            Object.assign(st, { phase: 'play', counting: true, goAt: Infinity, win: snippetWindow(st.M.L.tr, { fromBar: st.M.S.fromBar, bars: st.M.S.bars * st.M.S.reps }, true), k: 0, n: st.M.n, res: [], shown: '', timers: [], clicks: [], audio: { currentTime: 0, ended: false, pause(){} } });
            st.wins = chcWindows(st.win, st.M.targets, st.M.bpb);
            chcPlayHtml('chk2'); chcPaint(st);
            ['hit', 'late', 'wrong', 'none', 'early'].forEach((r, i) => { st.k = i; st.counting = false; st.audio.currentTime = 0; chcResolve(st, r, 'F5'); });
            chcAct('chk2', null);
            st.k = st.n;
            // done: pass, fail, a streak of 1 and 2, more misses than the list shows
            const done = (res, streak) => { st.res = res; st.hits = res.filter(x => x === 'hit').length; st.streak = streak; chcDoneHtml('chk2'); };
            const n = st.M.n;
            done(Array(n).fill('hit'), 1); done(Array(n).fill('hit'), 2);
            done(['late', 'wrong', 'none', 'early', 'none', 'wrong'].concat(Array(Math.max(0, n - 6)).fill('hit')), 0);
            done(Array(n).fill('none'), 0);
            chcStop('chk2'); delete chordCalls.chk2; chcLive = null;
          }
        })()`);
        stats.screens += 2;
      }
    } catch (e) { flag('rendering the Call the chord screens threw ' + e.message); }
    finally { ctx.t = origT; try { run('setLang("en")'); } catch { /* best effort */ } }
    const defined = Object.keys(I18N).filter(k => k.startsWith('chc.'));
    const SAME_OK = new Set(['chc.head', 'chc.normal', 'chc.fbHit']);   // identical in both languages on purpose: a placeholder line, a loanword, a check mark
    for (const k of used) {
      if (!k.startsWith('chc.')) continue;
      if (!I18N[k] || !I18N[k].en || !I18N[k].es) flag('i18n ' + k + ' is missing its English or Spanish');
      else if (I18N[k].es === I18N[k].en && !SAME_OK.has(k)) flag('i18n ' + k + ': the Spanish is just the English');
    }
    for (const k of defined) if (!used.has(k)) flag('i18n ' + k + ' is defined but no Call the chord screen shows it (dead, or a screen 1cn does not reach)');
    if (defined.length !== EXPECT.keys) flag('1cn sees ' + defined.length + ' chc.* keys, pinned at ' + EXPECT.keys + ' — a new string needs its Spanish and a screen that shows it (update the pin on purpose)');
  } catch (e) {
    flag('1cn threw: ' + (e && e.message));
  } finally {
    ctx.document.getElementById = origGet; ctx.document.addEventListener = origAdd; ctx.document.removeEventListener = origRem; ctx.document.activeElement = origAct;
    if (origAct === undefined) delete ctx.document.activeElement;
  }
  if (bad === 0) ok(stats.drills + ' drills; ' + stats.changes + ' of ' + stats.changes + ' changes walked at both speeds (' + (stats.windows - stats.cut) + ' windows of a full beat or more, ' + stats.cut + ' cut by a change closer than a beat); ' + stats.sheet + ' of ' + stats.drills + ' drills\' changes are the lyric sheet\'s own; ' + stats.taps + ' taps (early, in time, late, wrong, none; tapping every 250 ms passed ' + stats.mash.passed + ' of ' + stats.mash.rounds + ' Follow rounds with ' + stats.mash.earlies + ' early misses, a double-tapping player passed ' + stats.dbl.passed + ' of ' + stats.dbl.rounds + ') and ' + stats.samples + ' hidden-chord samples; ' + stats.keys + ' space-bar listeners added and all removed; ' + stats.screens + ' screen sets rendered, EN + ES, ' + EXPECT.keys + ' chc.* strings');
}

/* 1fi. ECHO (step.drill 'echo', ca-55; Jonathan, 2026-11-26). The site plays a short phrase (Listen), then leaves
   the same length for the student to play it back (Your turn); nothing listens or grades. A made-up ladder of
   power-chord strums climbs to the song's own verse and chorus strums, and the last two phrases are the record
   (ca-33's Verse 1 and Chorus 1). EXECUTES the real app/echo.js in the 0b context:
   - the data: exactly one echo drill, ca-55's only step (Focus view, no step text), 13 phrases: 11 made-up, then
     the two record phrases pinned below; the title and intro never name the song, EN or ES (his call: the reveal
     is the last screen); every phrase passes echoModel (a record phrase's chords are the card's own bars);
   - echoModel REFUSES (the guard runs, not just the data): a record phrase whose chords are not the card's, one
     outside its section, a pattern that is not eight slots, a chord the drill has no notes for, a bpm of 0;
   - the default speed is Slower (pinned), and the tempo shown: phrase 1 at 64 / 80 BPM, the record phrases at the
     slow file's 100 and the record's 125;
   - every screen (setup, playing, the prompt, the last screen) for the first phrase and each record phrase, EN + ES:
     no raw echo.* key, the strum board drawn with one lit cell per strum; the prompt's dots in its speed row; the cue shows Count in, Listen and Your
     turn; the last screen names the record phrases' sections and the song;
   - stopCardAudio() takes a playing phrase back to its setup screen and clears echoLive;
   - the Friday check 2026-11-30 fixes, through echoDown: a grey dot on the score retries that phrase and comes back to
     the score; with the Coach's mic live Got it marks the phrase and shows the next setup, and off the prompt marks
     nothing; Stop then Start while the notes load schedules one phrase; the score dots keep their 24x24 hit areas;
   - a record phrase on a private song not loaded yet waits for it on its setup screen, then plays (songFileWaitThen);
   - every echo.* string a screen shows exists in English and Spanish and none defined is unused (pinned count). */
function checkEcho(ctx) {
  head('1fi. Echo (ca-55): the ladder, the record phrases, every screen, the stop');
  let bad = 0;
  const flag = m => { err('1fi: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const J = JSON.stringify;
  const run = x => vm.runInContext(x, ctx);
  const EXPECT = { keys: 24, phrases: 13, made: 11,
    record: [{ section: 'Verse 1', fromBar: 25, bars: 8 }, { section: 'Chorus 1', fromBar: 41, bars: 4 }],
    bpm: { first: [64, 80], record: [100, 125] } };
  const stats = { screens: 0, refused: 0, phrases: 0 };
  const acts = run('window.CLASS_ACTIVITIES || []');
  const all = [];
  for (const a of acts) (a.steps || []).forEach((st, i) => { if (st && st.drill && st.drill.type === 'echo') all.push({ id: a.id, i, d: st.drill }); });
  if (all.length !== 1 || all[0].id !== 'ca-55' || all[0].i !== 0) { flag('echo drills: ' + J(all.map(x => x.id + ' step ' + (x.i + 1))) + ', pinned at one, ca-55 step 1 — give a new one its pin on purpose'); if (!all.length) return; }
  const c55 = acts.find(a => a.id === 'ca-55');
  if (!c55 || c55.view !== 'focus' || (c55.steps || []).length !== 1 || c55.steps[0].text) flag('ca-55 must be a Focus-view activity of one step with no step text (the widget carries its one direction line)');
  for (const f of ['title', 'title_es', 'intro', 'intro_es']) if (c55 && /sweet child/i.test(c55[f] || '')) flag(`ca-55.${f} names the song ("${c55[f]}") — the song is named only on the drill's last screen (Jonathan, 2026-11-26)`);
  const D = all[0].d;
  const sum = JSON.parse(run(`(function(){ const M = echoModel(${J(D)}); if(!M) return 'null';
    return JSON.stringify({ n: M.n, made: M.phrases.filter(P => !P.record).length,
      record: M.phrases.filter(P => P.record).map(P => ({ section: P.S.s.label, fromBar: P.fromBar, bars: P.bars })) }); })()`) || 'null');
  if (!sum) flag('echoModel returns null for ca-55 — a phrase, the card or the section is off');
  else {
    stats.phrases = sum.n;
    if (sum.n !== EXPECT.phrases || sum.made !== EXPECT.made) flag(`ca-55 has ${sum.n} phrases (${sum.made} made-up), pinned ${EXPECT.phrases} (${EXPECT.made})`);
    if (J(sum.record) !== J(EXPECT.record)) flag('ca-55 record phrases ' + J(sum.record) + ', pinned ' + J(EXPECT.record));
  }
  // The guard runs: each of these must be refused.
  const recIdx = D.phrases.findIndex(p => p.record);
  const bads = [
    ['a record phrase with a chord the card does not play there', d => { const p = d.phrases[recIdx]; p.bars = p.bars.slice(); p.bars[0] = 'C5'; }],
    ['a record phrase outside its section', d => { d.phrases[recIdx].record = Object.assign({}, d.phrases[recIdx].record, { fromBar: 24 }); }],
    ['a pattern of seven slots', d => { d.phrases[0].pattern = 'D.D.D.D'; }],
    ['a chord with no notes', d => { d.phrases[0].bars = ['E5', 'E5']; }],
    ['a bpm of 0', d => { d.phrases[0].bpm = 0; }],
  ];
  for (const [what, mut] of bads) {
    const d = JSON.parse(J(D));
    mut(d);
    if (run(`echoModel(${J(d)}) === null`)) stats.refused++; else flag('echoModel accepts ' + what);
  }
  const used = new Set();
  const origT = ctx.t;
  const origGet = ctx.document.getElementById;
  const recs = {};
  const mkEl = id => { const e = { id, textContent: '', innerHTML: '', className: '', children: [], isConnected: true, parentNode: null, querySelectorAll: () => [] };
    e.classList = { toggle(){}, add(){}, remove(){}, contains(){ return false; } }; return e; };
  try {
    ctx.t = (k, p) => { used.add(k); return origT(k, p); };
    ctx.document.getElementById = id => recs[id] || (recs[id] = mkEl(id));
    for (const lang of ['en', 'es']) {
      run(`setLang(${J(lang)})`);
      const r = JSON.parse(run(`(function(){
        const R = { bad: [], screens: 0 };
        const key = 'chk-echo';
        if(!renderEcho(${J(D)}, key)){ R.bad.push('renderEcho drew nothing'); return JSON.stringify(R); }
        const st = echoes[key];
        R.slow = st.slow;
        const meta = () => { const m = /<span class="sdr-meta">([^<]*)<\\/span>/.exec(echoScreenHtml(key)); return m ? m[1] : ''; };
        const bpmAt = (i, slow) => { st.idx = i; st.phase = 'setup'; st.slow = slow; const m = /(\\d+) BPM/.exec(meta()); return m ? Number(m[1]) : null; };
        const rec = st.M.phrases.findIndex(P => P.record);
        R.bpm = { first: [bpmAt(0, true), bpmAt(0, false)], record: [bpmAt(rec, true), bpmAt(rec, false)] };
        st.slow = true;
        const idxs = [0].concat(st.M.phrases.map((P, i) => P.record ? i : -1).filter(i => i >= 0));
        idxs.forEach(i => ['setup', 'play', 'ask'].forEach(ph => {
          st.idx = i; st.phase = ph;
          const h = echoScreenHtml(key);
          R.screens++;
          if(/>\\s*echo\\.[A-Za-z]+/.test(h)) R.bad.push('phrase ' + (i + 1) + ' ' + ph + ': a raw echo.* key on screen');
          const want = strumSequence(st.M.phrases[i].strum).length, got = (h.match(/data-seq="/g) || []).length;
          if(!/tab--strum/.test(h) || got !== want) R.bad.push('phrase ' + (i + 1) + ' ' + ph + ': the strum board shows ' + got + ' strums, the phrase has ' + want);
          /* The prompt's dots ride in the speed row (echoAskHtml): on a row of their own, under the prompt and an eight-bar
             board, they sat under the pinned Got it bar at 1366x657 (Fable review 2026-11-30; measured 582-592 px against
             the bar's 584). */
          if(ph === 'ask'){
            const at = h.indexOf('<div class="echo-row">');
            let depth = 0, end = -1;
            const re = /<div\\b|<\\/div>/g; re.lastIndex = at;
            for(let m; at >= 0 && (m = re.exec(h));){ depth += m[0] === '</div>' ? -1 : 1; if(depth === 0){ end = re.lastIndex; break; } }
            if(end < 0 || !/class="fret-dots echo-dots"/.test(h.slice(at, end)) || !/echo-speed/.test(h.slice(at, end))) R.bad.push('phrase ' + (i + 1) + ' ask: the phrase dots are not in the speed row (echo-row): on a row of their own they sit under the pinned Got it bar at 1366x657');
          }
        }));
        st.idx = 0; st.phase = 'play'; st.P = st.M.phrases[0]; st.hits = strumSequence(st.P.strum); st.lit = -2;
        ['count', 'listen', 'turn'].forEach(p => { st.part = p; st.shown = ''; echoPaint(st, -1); });
        R.cues = ['count', 'listen', 'turn'].map(p => t(p === 'listen' ? 'echo.listen' : p === 'turn' ? 'echo.yourTurn' : 'echo.countIn'));
        st.phase = 'done'; st.got = st.got.map((g, i) => i % 2 === 0);
        R.done = echoScreenHtml(key); R.screens++;
        st.got = st.got.map(() => true); R.doneAll = echoScreenHtml(key); R.screens++;
        R.labels = st.M.phrases.filter(P => P.record).map(P => tf(P.S.s, 'label'));
        R.song = st.M.song;
        // The stop: a playing phrase, then stopCardAudio().
        st.phase = 'play'; echoLive = key;
        stopCardAudio();
        R.stopped = st.phase === 'setup' && echoLive === null;
        /* The Friday check 2026-11-30 fixes (4a1eb93, 14ca48c), through the drill's own click handler (echoDown). */
        const press = (attr, val) => echoDown({ currentTarget: { id: 'echor-' + key },
          target: { closest: () => ({ disabled: false, hasAttribute: a => a === attr, getAttribute: a => a === attr ? String(val) : null }) } });
        // A grey dot on the score retries that one phrase: its setup offers Finish, and Finish (or its Got it) is the score again.
        st.got = st.got.map((g, i) => i !== 4); st.phase = 'done'; st.retry = false;
        press('data-echo-go', 4);
        R.retry = st.phase === 'setup' && st.idx === 4 && st.retry === true && echoScreenHtml(key).includes(escHtml(t('echo.finish')));
        press('data-echo-next', 1);
        R.retry = R.retry && st.phase === 'done' && st.retry === false && st.got[4] === false;
        press('data-echo-go', 4); st.phase = 'ask';
        press('data-echo-got', 1);
        R.retry = R.retry && st.phase === 'done' && st.got[4] === true && echoLive === null;
        // The Coach's mic live: Got it marks the phrase and shows the next one's setup (nothing plays); Got it off the prompt marks nothing.
        window.coachMicLive = true;
        try {
          st.got = st.got.map(() => false); st.idx = 2; st.phase = 'ask'; st.retry = false;
          press('data-echo-got', 1);
          R.micGot = st.got[2] === true && st.idx === 3 && st.phase === 'setup' && echoLive === null;
          press('data-echo-got', 1);
          R.micGot = R.micGot && st.got[3] === false && st.idx === 3 && st.phase === 'setup';
        } finally { window.coachMicLive = false; }
        /* One phrase a press (14ca48c): Stop, then Start, while the guitar notes still load: the first start's load arriving
           late schedules nothing. The real echoStart, with the note loader, the scheduler and the audio clock stubbed. */
        {
          const realReady = guitarNotesReadyFor, realLoad = loadGuitarNotesFor, realSched = echoSchedule, realCtx = getAudioCtx;
          const realRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : undefined;
          const loads = []; let sched = 0;
          guitarNotesReadyFor = () => false;
          loadGuitarNotesFor = () => ({ then(f){ loads.push(f); } });
          echoSchedule = () => { sched++; };
          getAudioCtx = () => ({ currentTime: 0, resume(){} });
          requestAnimationFrame = () => 0;
          try {
            st.idx = 0; st.phase = 'setup';
            press('data-echo-start', 1);
            press('data-echo-stop', 1);
            press('data-echo-start', 1);
            loads.forEach(f => f());
            R.onePhrase = loads.length === 2 && sched === 1;
            R.phrases = sched;
          } finally {
            guitarNotesReadyFor = realReady; loadGuitarNotesFor = realLoad; echoSchedule = realSched; getAudioCtx = realCtx;
            if(realRaf) requestAnimationFrame = realRaf;
            echoStop(key);
          }
        }
        /* A record phrase on a private song not loaded yet (2026-12-03): Start waits for it (songFileWaitThen, the drill's
           box as the host), shows that phrase's setup (never the old prompt), plays nothing, and its restart is this press
           again. The song-file helpers stubbed: the first file is "not loaded". */
        {
          const real = { songFileNeedsLoad, songFileWaitThen, echoStartRecord };
          let waited = null, played = 0;
          songFileNeedsLoad = src => /private:/.test(String(src)) || window.__echoNeed === src;
          songFileWaitThen = (host, src, restart) => { waited = { host, src, restart }; };
          echoStartRecord = () => { played++; };
          try {
            const rec = st.M.phrases.findIndex(P => P.record);
            window.__echoNeed = snippetSrc(st.M.L.tr, true, snippetHasFull(st.M.L.tr));
            st.idx = rec - 1; st.phase = 'ask'; st.slow = true; st.retry = false; st.got = st.got.map(() => false);
            press('data-echo-got', 1);
            R.songWait = !!waited && waited.host === echoBox(key) && waited.src === window.__echoNeed && st.idx === rec && st.phase === 'setup' && echoLive === null && played === 0;
            window.__echoNeed = null;
            if(waited) waited.restart();
            R.songWait = R.songWait && st.phase === 'play' && played === 1 && echoLive === key;
          } finally {
            songFileNeedsLoad = real.songFileNeedsLoad; songFileWaitThen = real.songFileWaitThen; echoStartRecord = real.echoStartRecord;
            delete window.__echoNeed; echoStop(key); st.phase = 'setup';
          }
        }
        delete echoes[key];
        return JSON.stringify(R);
      })()`));
      r.bad.forEach(m => flag(lang + ': ' + m));
      stats.screens += r.screens;
      if (r.slow !== true) flag(lang + ': the drill does not open on Slower (pinned default)');
      if (J(r.bpm) !== J(EXPECT.bpm)) flag(lang + ': tempos shown ' + J(r.bpm) + ', expected ' + J(EXPECT.bpm));
      if (new Set(r.cues).size !== 3) flag(lang + ': the cue does not change between Count in, Listen and Your turn');
      const plain = String(r.done).replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      if (!r.song || !plain.includes(r.song) || r.labels.some(l => !plain.includes(l))) flag(lang + ': the last screen does not name ' + J(r.labels) + ' of "' + r.song + '"');
      if (!/sdr-verdict mid/.test(r.done) || !/sdr-verdict good/.test(r.doneAll)) flag(lang + ': the last screen does not tell some phrases from all of them');
      if (!r.stopped) flag(lang + ': stopCardAudio() left the phrase playing (echoStopAll not reached)');
      if (!r.retry) flag(lang + ': a grey dot on the score must retry only that phrase, its setup offering Finish, and Finish or Got it must bring the score back (Friday check 2026-11-30)');
      if (!r.micGot) flag(lang + ': with the Coach\'s mic live, Got it must mark the phrase and show the next one\'s setup (nothing plays), and Got it off the prompt must mark nothing (Friday check 2026-11-30)');
      if (!r.songWait) flag(lang + ': a record phrase on a private song not loaded yet must wait for it (songFileWaitThen on the drill\'s box) on that phrase\'s setup screen, play nothing, and play once it is here');
      if (!r.onePhrase) flag(lang + `: Stop then Start while the notes load scheduled the phrase ${r.phrases} time(s), want 1 (a stale load must do nothing: st.tok)`);
    }
    /* The score's dots are buttons with a 24x24 hit area that meets its neighbour's without overlapping (Friday check
       2026-11-30, 4a1eb93): a 10px dot + an 8px ::after inset a side, and a 14px gap. */
    const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
    const dotAfter = /\.echo-dot::after\{([^}]*)\}/.exec(css), dotsGap = /\.echo-dots\{([^}]*)\}/.exec(css);
    if (!dotAfter || !/position:absolute/.test(dotAfter[1]) || !/inset:-8px/.test(dotAfter[1]) || !dotsGap || !/gap:14px/.test(dotsGap[1]))
      flag('styles.css: the score dots\' 24x24 hit areas are gone (.echo-dot::after{position:absolute;inset:-8px} and .echo-dots{gap:14px}): ' + J([dotAfter && dotAfter[1], dotsGap && dotsGap[1]]));
  } catch (e) { flag('threw: ' + (e && e.message)); }
  finally { ctx.t = origT; ctx.document.getElementById = origGet; try { run('setLang("en")'); } catch { /* best effort */ } }
  const I18N = loadI18nTable();
  const defined = Object.keys(I18N).filter(k => k.startsWith('echo.'));
  const SAME_OK = new Set(['echo.bpm', 'echo.normal']);   // a number and a loanword: the same in both languages on purpose
  for (const k of used) {
    if (!k.startsWith('echo.')) continue;
    if (!I18N[k] || !I18N[k].en || !I18N[k].es) flag('i18n ' + k + ' is missing its English or Spanish');
    else if (I18N[k].es === I18N[k].en && !SAME_OK.has(k)) flag('i18n ' + k + ': the Spanish is just the English');
  }
  for (const k of defined) if (!used.has(k)) flag('i18n ' + k + ' is defined but no Echo screen shows it');
  if (defined.length !== EXPECT.keys) flag(defined.length + ' echo.* keys, pinned at ' + EXPECT.keys);
  if (bad === 0) ok(`1fi: ca-55's ${stats.phrases} phrases pass echoModel (${EXPECT.made} made-up, ${EXPECT.record.length} on the record, chords = the card's); ${stats.refused} of ${bads.length} bad phrases refused; ${stats.screens} screens rendered EN + ES with every strum on the board; the cue, the reveal and the stop hold; the score's retry, Got it with a live mic, one phrase a press, the dots' hit areas and the private-song wait hold; ${EXPECT.keys} echo.* strings`);
}

/* 1fs. SPOT THE MISTAKE (step.drill 'spot', ca-57; Jonathan, 2026-11-27, WORK-ORDER-spot-record-wording Part 2). The site
   plays one lap of a practice card's section with ONE note or chord wrong and the student taps where; nothing listens,
   nothing is saved. EXECUTES the real app/drills-spot.js in the 0b context:
   - the data: exactly two spot drills, ca-57's two steps, pinned field for field (ca-10's riff, notes; ca-29's Verse 1,
     chords), Focus view, no intro, no step text; spotModel draws both (7 notes, 4 chords; the Slower tempo, 100 / 105);
   - spotModel REFUSES (the guard runs): a notes drill on a chord section, a chords drill on a single-note section, a
     section the card does not have, 0 rounds;
   - the pass line is 8 of 10 (SPOT_PASS_SHARE of 10, shown under Start and in the direction line) and a round allows
     exactly 2 "Play again" (SPOT_REPLAYS: the third press plays nothing and the button is disabled);
   - spotPick, 300 seeded rounds a step: exactly one position changes, never the one the round before changed; a note
     moves 1 or 2 frets on its own string, never to its own pitch; a chord becomes another chord of the line;
   - a tap before the line's first note is not an answer; a right tap and a wrong tap draw .spot-hit / .spot-miss +
     .spot-ans and their feedback; the last round's Next ends on the score (pass and not);
   - every screen EN + ES (setup, count-in, listening, the question, right, wrong, the score): no raw spot.* key; the
     setup screen has the tab and no tap targets, a waiting round one tap target a position;
   - stopCardAudio() stops a playing line (spotStopAll reached);
   - the Friday check 2026-11-30 fixes: with the Coach's mic live, Start, Play again and Next play nothing, start no
     round, spend no replay and say why (spot.micOn), and the last See your score still goes on; Stop then Start while
     the notes load plays one line; a rebuild keeps the round, the dots and the streak; spot.replay ES agrees with n;
   - every spot.* string a screen shows exists in English and Spanish and none defined is unused (pinned count). */
function checkSpot(ctx) {
  head('1fs. Spot the mistake (ca-57): the two drills, the rule for the mistake, 8 of 10, two replays, every screen');
  let bad = 0;
  const flag = m => { err('1fs: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const J = JSON.stringify;
  const run = x => vm.runInContext(x, ctx);
  const EXPECT = { keys: 27, pass: 8, rounds: 10, replays: 2,
    drills: [{ type: 'spot', card: 'ca-10', section: 'The riff', rounds: 10 }, { type: 'spot', card: 'ca-29', section: 'Verse 1', chords: true, rounds: 10 }],
    items: [7, 4], bpm: [100, 105] };
  const stats = { screens: 0, refused: 0, picks: 0, asserts: 0 };
  const acts = run('window.CLASS_ACTIVITIES || []');
  const all = [];
  for (const a of acts) (a.steps || []).forEach((st, i) => { if (st && st.drill && st.drill.type === 'spot') all.push({ id: a.id, i, d: st.drill }); });
  if (J(all.map(x => x.id + ':' + x.i)) !== J(['ca-57:0', 'ca-57:1'])) flag('spot drills on ' + J(all.map(x => x.id + ' step ' + (x.i + 1))) + ', pinned at ca-57 steps 1 and 2 — give a new one its pin on purpose');
  if (!all.length) return;
  all.forEach((x, k) => { if (J(x.d) !== J(EXPECT.drills[k])) flag(`ca-57 step ${k + 1} drill is ${J(x.d)}, pinned ${J(EXPECT.drills[k])}`); });
  const c57 = acts.find(a => a.id === 'ca-57');
  if (!c57 || c57.view !== 'focus' || c57.intro || c57.intro_es || (c57.steps || []).some(st => st.text || st.text_es)) flag('ca-57 must be a Focus-view activity with no intro and no step text (the widget carries its one direction line)');
  const C = JSON.parse(run('JSON.stringify({ share: SPOT_PASS_SHARE, replays: SPOT_REPLAYS, rounds: SPOT_ROUNDS })'));
  const used = new Set();
  const origT = ctx.t, origGet = ctx.document.getElementById;
  const recs = {};
  const mkEl = id => ({ id, textContent: '', innerHTML: '', className: '', isConnected: true });
  try {
    ctx.t = (k, p) => { used.add(k); return origT(k, p); };
    ctx.document.getElementById = id => recs[id] || (recs[id] = mkEl(id));
    run('window.__spotPlays = 0; window.__spotClock = 0');
    // The guard runs: each of these must be refused.
    const bads = [['a notes drill on a chord section', { type: 'spot', card: 'ca-29', section: 'Verse 1', rounds: 10 }],
      ['a chords drill on a single-note section', { type: 'spot', card: 'ca-10', section: 'The riff', chords: true, rounds: 10 }],
      ['a section the card does not have', { type: 'spot', card: 'ca-10', section: 'The Riff', rounds: 10 }],
      ['0 rounds', { type: 'spot', card: 'ca-10', section: 'The riff', rounds: 0 }]];
    for (const [what, d] of bads) { if (run(`spotModel(${J(d)}) === null`)) stats.refused++; else flag('spotModel accepts ' + what); }
    for (const lang of ['en', 'es']) {
      run(`setLang(${J(lang)})`);
      all.forEach((x, k) => {
        const r = JSON.parse(run(`(function(){
          const R = { bad: [], screens: 0 };
          const key = 'chk-spot-${k}';
          /* No sound in Node: spotPlay counts the plays, spotReveal does nothing, and the audio clock is a number the
             early-tap case sets. All three are put back before the stop is tested. */
          const realPlay = spotPlay, realReveal = spotReveal, realCtx = getAudioCtx;
          spotPlay = s => { window.__spotPlays++; s.playing = false; s.part = ''; };
          spotReveal = () => {};
          getAudioCtx = () => ({ currentTime: window.__spotClock, resume(){} });
          try {
          const html0 = renderSpot(${J(x.d)}, key);
          if(!html0){ R.bad.push('renderSpot drew nothing'); return JSON.stringify(R); }
          const st = spots[key], M = st.M;
          R.items = M.items.length; R.bpm = M.bpm; R.passAt = M.passAt; R.rounds = M.rounds;
          const scr = (what, h) => { R.screens++; if(/>[^<]*\\bspot\\.[A-Za-z]+/.test(h)) R.bad.push(what + ': a raw spot.* key on screen'); return h; };
          const taps = h => (h.match(/data-spot-pick="/g) || []).length;
          const setup = scr('setup', spotScreenHtml(key));
          R.intro = (/<div class="sdr-intro">([^<]*)<\\/div>/.exec(setup) || [])[1] || '';
          R.passLine = (/<div class="sdr-best">([^<]*)<\\/div>/.exec(setup) || [])[1] || '';
          if(!/tab-grid/.test(setup) || taps(setup) !== 0 || !/data-spot-start/.test(setup)) R.bad.push('the setup screen must show the tab, Start and no tap target');
          // Start: round 1 plays once; Play again plays twice more, then nothing.
          window.__spotPlays = 0;
          spotBegin(key);
          for(let i = 0; i < 5; i++) spotReplay(key);
          R.plays = window.__spotPlays; R.left = st.left;
          const wait = scr('question', spotScreenHtml(key));
          if(taps(wait) !== M.items.length) R.bad.push('a waiting round shows ' + taps(wait) + ' tap targets for ' + M.items.length + ' positions');
          if(!/data-spot-replay="1" disabled/.test(wait)) R.bad.push('Play again is not disabled after ' + R.plays + ' plays');
          st.playing = true; st.part = 'count'; scr('count-in', spotScreenHtml(key)); st.part = 'listen'; scr('listening', spotScreenHtml(key));
          // A tap before the line's first note is not an answer.
          st.lineAt = 5; window.__spotClock = 1;
          spotTap(key, 0);
          R.early = st.answer === null;
          st.playing = false; st.part = '';
          // A wrong tap, then (next round) a right one.
          const wrongI = (st.wrong.pos + 1) % M.items.length;
          spotTap(key, wrongI);
          const miss = scr('wrong', spotScreenHtml(key));
          R.miss = st.res[0] === 'miss' && /spot-col spot-miss/.test(miss) && /spot-col spot-ans/.test(miss) && /sdr-fb nc-fb spot-fb miss/.test(miss) && taps(miss) === 0;
          spotNext(key);
          if(st.idx !== 1 || st.answer !== null || st.left !== ${EXPECT.replays}) R.bad.push('Next did not start round 2 with ' + ${EXPECT.replays} + ' replays: ' + JSON.stringify({ idx: st.idx, left: st.left }));
          spotTap(key, st.wrong.pos);
          const hit = scr('right', spotScreenHtml(key));
          R.hit = st.res[1] === 'hit' && /spot-col spot-hit/.test(hit) && /sdr-fb nc-fb spot-fb hit/.test(hit) && st.streak === 1;
          // To the last round, every answer right: the last Next is "See your score", then the score.
          while(st.idx < M.rounds - 1){ spotNext(key); spotTap(key, st.wrong.pos); }
          scr('last', spotScreenHtml(key));
          spotNext(key);
          const done = scr('score', spotScreenHtml(key));
          R.donePass = st.phase === 'done' && /sdr-verdict good/.test(done);
          st.res = st.res.map((x, i) => i < M.passAt - 1 ? 'hit' : 'miss');
          R.doneAgain = /sdr-verdict mid/.test(scr('score, not passed', spotScreenHtml(key)));
          // The rule for the mistake, 300 seeded rounds.
          let seed = 7 + ${k}; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
          const base = spotLine(M, null);
          let prev = -1; R.picks = 0;
          for(let r = 0; r < 300; r++){
            const w = spotPick(M, prev, rnd), line = spotLine(M, w), it = M.items[w.pos];
            const changed = M.items.map((x, i) => { for(let q = x.from; q <= x.to; q++) if(JSON.stringify(line[q].midi) !== JSON.stringify(base[q].midi)) return i; return -1; }).filter(i => i >= 0);
            if(changed.length !== 1 || changed[0] !== w.pos) { R.bad.push('round ' + r + ' changed ' + JSON.stringify(changed)); break; }
            if(w.pos === prev) { R.bad.push('round ' + r + ' changed the same position as the round before'); break; }
            if(spotSameNotes(w.midi, it.midi)) { R.bad.push('round ' + r + ' played the written pitch'); break; }
            if(M.chords){ if(w.name === it.name || !M.choices.some(c => c.name === w.name && spotSameNotes(c.midi, w.midi))) { R.bad.push('round ' + r + ' played a chord that is not another chord of the line: ' + w.name); break; } }
            else { const d = w.fret - it.fret; if(!(Math.abs(d) >= 1 && Math.abs(d) <= 2) || w.midi.length !== 1 || w.midi[0] !== it.midi[0] + d || w.fret < 0) { R.bad.push('round ' + r + ' moved note ' + (w.pos + 1) + ' from fret ' + it.fret + ' to ' + w.fret + ' (midi ' + w.midi + ')'); break; } }
            prev = w.pos; R.picks++;
          }
          /* The Coach's mic live on another card (Friday check 2026-11-30, 14ca48c / 4a1eb93; the note 2026-12-03): Start,
             Next and Play again play nothing, draw no round nobody heard, spend no replay, and say why (spot.micOn); the
             last round's "See your score" plays nothing, so it goes on; with the mic off the note is gone. */
          const micLine = escHtml(t('spot.micOn'));
          window.coachMicLive = true;
          try {
            Object.assign(st, { phase: 'setup', idx: 0, res: [], streak: 0, best: 0, prevPos: -1, wrong: null, answer: null, mic: false, left: ${EXPECT.replays} });
            window.__spotPlays = 0;
            spotBegin(key);
            R.micStart = st.phase === 'setup' && window.__spotPlays === 0 && scr('Start, mic live', spotScreenHtml(key)).includes(micLine);
            window.coachMicLive = false; st.mic = false; spotBegin(key); window.coachMicLive = true;
            const plays0 = window.__spotPlays, left0 = st.left;
            R.micQuiet = !spotScreenHtml(key).includes(micLine);
            spotReplay(key);
            R.micReplay = window.__spotPlays === plays0 && st.left === left0 && scr('Play again, mic live', spotScreenHtml(key)).includes(micLine);
            spotTap(key, st.wrong.pos);
            const idx0 = st.idx;
            spotNext(key);
            R.micNext = st.idx === idx0 && st.answer !== null && st.phase === 'round' && window.__spotPlays === plays0 && scr('Next, mic live', spotScreenHtml(key)).includes(micLine);
            st.idx = M.rounds - 1;
            spotNext(key);
            R.micFinish = st.phase === 'done';
            spotBegin(key);
            R.micAgain = st.phase === 'done' && window.__spotPlays === plays0 && scr('Go again, mic live', spotScreenHtml(key)).includes(micLine);
            window.coachMicLive = false;
            R.micGone = !spotScreenHtml(key).includes(micLine);
          } finally { window.coachMicLive = false; }
          spotPlay = realPlay; spotReveal = realReveal; getAudioCtx = realCtx;
          /* One line a press (Friday check 2026-11-30, 14ca48c): Stop, then Start, while the guitar notes still load: the
             first press's load arriving late schedules nothing, so the line plays once, not twice. The real spotPlay, with
             the note loader and the scheduler stubbed (the loader's callbacks run when this says). */
          {
            const realReady = guitarNotesReadyFor, realLoad = loadGuitarNotesFor, realSched = spotSchedule;
            const loads = []; let sched = 0;
            guitarNotesReadyFor = () => false;
            loadGuitarNotesFor = () => ({ then(f){ loads.push(f); } });
            spotSchedule = () => { sched++; };
            getAudioCtx = () => ({ currentTime: 0, resume(){} });
            try {
              Object.assign(st, { phase: 'setup', mic: false });
              spotBegin(key);
              spotQuit(key);
              spotBegin(key);
              loads.forEach(f => f());
              R.oneLine = loads.length === 2 && sched === 1;
              R.lines = sched;
            } finally { guitarNotesReadyFor = realReady; loadGuitarNotesFor = realLoad; spotSchedule = realSched; getAudioCtx = realCtx; spotStop(key); }
          }
          // The stop: a playing line, then stopCardAudio().
          st.phase = 'round'; st.answer = null; st.playing = true;
          stopCardAudio();
          R.stopped = st.playing === false;
          /* A rebuild of the step (a language switch mid-drill; Friday check 2026-11-30, 4a1eb93) keeps the round, the dots
             and the streak; a line it cut short gives its replay back and waits for a tap. */
          Object.assign(st, { phase: 'round', idx: 3, res: ['hit', 'miss', 'hit'], streak: 1, best: 2, answer: null, left: 1, playing: true });
          renderSpot(${J(x.d)}, key);
          const s2 = spots[key];
          R.rebuild = s2 !== st && s2.phase === 'round' && s2.idx === 3 && JSON.stringify(s2.res) === '["hit","miss","hit"]' && s2.streak === 1 && s2.best === 2 && s2.left === 2 && !s2.playing && s2.wrong === st.wrong;
          delete spots[key];
          return JSON.stringify(R);
          } finally { spotPlay = realPlay; spotReveal = realReveal; getAudioCtx = realCtx; }
        })()`));
        const w = `${lang} step ${k + 1}`;
        r.bad.forEach(m => flag(w + ': ' + m));
        stats.screens += r.screens; stats.picks += r.picks || 0; stats.asserts += 12;
        if (r.items !== EXPECT.items[k]) flag(`${w}: ${r.items} positions, pinned ${EXPECT.items[k]}`);
        if (r.bpm !== EXPECT.bpm[k]) flag(`${w}: plays at ${r.bpm} BPM, pinned the card's Slower tempo ${EXPECT.bpm[k]}`);
        if (r.passAt !== EXPECT.pass || r.rounds !== EXPECT.rounds) flag(`${w}: the pass line is ${r.passAt} of ${r.rounds}, pinned ${EXPECT.pass} of ${EXPECT.rounds}`);
        const wantIntro = run(`t(${J(k ? 'spot.introChords' : 'spot.introNotes')}, { pass: ${EXPECT.pass}, total: ${EXPECT.rounds} })`);
        if (String(r.intro).replace(/&#39;/g, "'") !== wantIntro || !/\b8\b/.test(r.intro) || !/\b10\b/.test(r.intro)) flag(`${w}: the line before Start reads "${r.intro}", want "${wantIntro}" (8 of 10)`);
        if (!/^8 \S+ 10 /.test(r.passLine)) flag(`${w}: the pass line under Start reads "${r.passLine}", want 8 of 10`);
        if (r.plays !== 1 + EXPECT.replays || r.left !== 0) flag(`${w}: Start and five Play again presses played the line ${r.plays} times (left ${r.left}), want ${1 + EXPECT.replays}: replays are capped at ${EXPECT.replays}`);
        if (!r.early) flag(`${w}: a tap before the line's first note was taken as an answer`);
        if (!r.miss) flag(`${w}: a wrong tap does not draw the red column, the right one outlined and the miss line`);
        if (!r.hit) flag(`${w}: a right tap does not draw the green column, the hit line and a streak of 1`);
        if (!r.donePass || !r.doneAgain) flag(`${w}: the score screen does not tell a pass (${EXPECT.pass}+) from a miss`);
        if (!r.stopped) flag(`${w}: stopCardAudio() left the line playing (spotStopAll not reached)`);
        if (!r.micStart || !r.micReplay || !r.micNext || !r.micAgain) flag(`${w}: with the Coach's mic live, Start / Play again / Next / Go again must play nothing, start no round, spend no replay and show spot.micOn: ${J({ start: r.micStart, replay: r.micReplay, next: r.micNext, again: r.micAgain })}`);
        if (!r.micFinish) flag(`${w}: with the Coach's mic live, the last round's "See your score" must still show the score (it plays nothing)`);
        if (!r.micQuiet || !r.micGone) flag(`${w}: the spot.micOn note shows when no press was refused or when the mic is off: ${J({ beforePress: r.micQuiet, afterMicOff: r.micGone })}`);
        if (!r.oneLine) flag(`${w}: Stop then Start while the notes load scheduled the line ${r.lines} time(s), want 1 (a stale load must do nothing: st.tok)`);
        if (!r.rebuild) flag(`${w}: a rebuild of the step mid-drill does not keep the round, the dots and the streak, or does not give a cut line's replay back`);
        stats.asserts += 8;
      });
    }
    if (C.share * EXPECT.rounds !== EXPECT.pass || C.replays !== EXPECT.replays || C.rounds !== EXPECT.rounds) flag(`SPOT_PASS_SHARE ${C.share}, SPOT_REPLAYS ${C.replays}, SPOT_ROUNDS ${C.rounds}: pinned 8 of 10 and 2 replays (Jonathan, 2026-11-27)`);
  } catch (e) { flag('threw: ' + (e && e.message)); }
  finally { ctx.t = origT; ctx.document.getElementById = origGet; try { run('setLang("en"); delete window.__spotPlays; delete window.__spotClock'); } catch { /* best effort */ } }
  const I18N = loadI18nTable();
  const defined = Object.keys(I18N).filter(k => k.startsWith('spot.'));
  const SAME_OK = new Set(['spot.head']);   // two names and a dot: the same in both languages on purpose
  for (const k of used) {
    if (!k.startsWith('spot.')) continue;
    if (!I18N[k] || !I18N[k].en || !I18N[k].es) flag('i18n ' + k + ' is missing its English or Spanish');
    else if (I18N[k].es === I18N[k].en && !SAME_OK.has(k)) flag('i18n ' + k + ': the Spanish is just the English');
  }
  for (const k of defined) if (!used.has(k)) flag('i18n ' + k + ' is defined but no Spot the mistake screen shows it');
  /* The replay count agrees with its number in Spanish (Friday check 2026-11-30, 8d4f378: "quedan 1" at 1). */
  try {
    run('setLang("es")');
    const one = String(run('t("spot.replay", { n: 1 })')), two = String(run('t("spot.replay", { n: 2 })')), none = String(run('t("spot.replay", { n: 0 })'));
    if (/\bquedan 1\b|\b1 quedan\b|\bqueda [02]\b|\b[02] queda\b/.test(one + ' | ' + two + ' | ' + none)) flag(`spot.replay ES: the count does not agree with its number: "${one}", "${two}", "${none}"`);
  } finally { run('setLang("en")'); }
  if (defined.length !== EXPECT.keys) flag(defined.length + ' spot.* keys, pinned at ' + EXPECT.keys);
  if (bad === 0) ok(`1fs: ca-57's two spot drills as pinned (${EXPECT.items.join(' and ')} positions at ${EXPECT.bpm.join(' / ')} BPM); ${stats.refused} of 4 bad drills refused; pass line ${EXPECT.pass} of ${EXPECT.rounds}, ${EXPECT.replays} replays a round; ${stats.picks} seeded rounds change exactly one position by the rule; ${stats.screens} screens rendered EN + ES; the early tap, the right and wrong taps, the score and the stop hold; with a live mic nothing plays and the note says why; one line a press; a rebuild keeps the place; ${EXPECT.keys} spot.* strings`);
}

/* 1gp. THE TUNING QUIZ AND THE CARD IT OPENS (step.drill 'tunequiz', ca-92; needsPass, ca-101; Jonathan, 2026-12-22). A new
   student passes the quiz before being given a real guitar, so a wrong key teaches a string-breaking habit and a lock that
   leaks hands out guitars early. EXECUTES the real app/tunequiz.js and the lock in app/activities.js in the 0b context:
   - the data: one tunequiz drill, the last step of ca-92; every needsPass names an activity that has one, and only ca-101 has it;
   - 4,000 seeded questions, each answered again here from the picture alone (letter, needle, string): tighten when low,
     loosen when high, stop and ask when the letter is far; plain letters only, and next door / far agree with the 12-note
     count of the simulator and Module 1 (1 or 2 notes / 3 or more);
   - 500 seeded guitars: six strings out of tune, none broken, three under and three over half a note off;
   - a played quiz with a stand-in guitar: a miss adds a question of its own kind, four right opens the guitar, Check
     refuses while any string is off, a string turned past TQ_SNAP breaks, six in tune pass and file the pass, the step's
     tick and the card; the console preview's key files nothing;
   - the lock: shut without the pass (an old ca-92 completion does not open it), open with it, for a teacher, after a
     failed progress read, and for a finished card; no Mark complete or Got it on ca-92 before the pass;
   - every screen EN + ES with no raw key, every tq.* string used; tuning-guitar.js is built from its current source. */
function checkTuneQuiz(ctx) {
  head('1gp. The tuning quiz (ca-92) and the card it opens (ca-101): the answers, the pass, the lock, every screen');
  let bad = 0;
  const flag = m => { err('1gp: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  const EXPECT = { questions: 4000, guitars: 500 };
  const mark = createHash('sha256');
  for (const f of ['guitar.src.js', 'pose.json', 'right.glb']) mark.update(readFileSync(join(ROOT, 'tools/tuning-guitar', f)));
  if (!readFileSync(join(ROOT, 'tuning-guitar.js'), 'utf8').slice(0, 3000).includes('Source: ' + mark.digest('hex').slice(0, 16))) flag('tuning-guitar.js is not built from the current tools/tuning-guitar source — cd tools/tuning-guitar && npm i && npm run build');
  const acts = run('window.CLASS_ACTIVITIES || []');
  const at = [];
  for (const a of acts) (a.steps || []).forEach((st, i) => { if (st && st.drill && st.drill.type === 'tunequiz') at.push(a.id + ':' + i + '/' + a.steps.length); });
  if (at.join() !== 'ca-92:3/4') flag('tunequiz drills at ' + (at.join(', ') || 'none') + ', pinned at ca-92 step 4 of 4 (the last)');
  const locked = acts.filter(a => a.needsPass).map(a => a.id + '<' + a.needsPass);
  if (locked.join() !== 'ca-101<ca-92') flag('needsPass on ' + (locked.join(', ') || 'none') + ', pinned as ca-101 opened by ca-92');
  if (at.join() !== 'ca-92:3/4' || !locked.length) return;
  /* The guitar the quiz draws, as Jonathan's class guitars are (2026-12-22): low E and high e nearest the neck, D and G at the
     tip, low E's side on top, and tightening counterclockwise on every peg, in 3D and flat. */
  const gsrc = readFileSync(join(ROOT, 'tools/tuning-guitar/guitar.src.js'), 'utf8');
  const px = (gsrc.match(/const POST_X = \[([\d, ]+)\]/) || ['', ''])[1].split(',').map(Number), fx = (gsrc.match(/const X = \[([\d, ]+)\], top = i => i < 3,/) || ['', ''])[1].split(',').map(Number);
  if (!(px.length === 6 && px[0] < px[1] && px[1] < px[2] && px[5] < px[4] && px[4] < px[3] && px[0] === px[5])) flag('the 3D pegs sit at ' + px + ' cm (low E, A, D, G, B, high e; the neck is the low end): low E and high e must be nearest the neck');
  if (!(fx.length === 6 && fx[0] > fx[1] && fx[1] > fx[2] && fx[5] > fx[4] && fx[4] > fx[3])) flag('the flat pegs sit at x = ' + fx + ' (the neck is on the right): low E and high e must be nearest the neck');
  const TURN = [['const TAPER = .04;', 'the strings spread to the edges of the neck (Jonathan, 2026-12-28)'], ['const up = i < 3 ? 1 : -1, x = px - 49', 'low E, A and D on top in 3D'], ['by = i => top(i) ? 36 : 184', 'low E, A and D on top in the flat drawing'], ['t.button.rotation.z = -a;', 'counterclockwise to tighten in 3D'],
    ['`rotate(${-state.turn[i]})`', 'counterclockwise to tighten in the flat drawing'], ['arrow.scale.set(1, turnDir, 1)', 'the arrow turning with the button'], ['turnDir = d > 0 ? 1 : -1;', 'the arrow turning with the button'], ['state.turn[i] += by * DEG_PER_CENT', 'tighter = a positive turn'],
    ['tune: [[54.8, 5.5, -36], [56.4, -.1, -2.4], [0, 1, 0]', "the view from behind, the player's side"],
    ['rig.scale.set(1, 1, -1);', 'the hand on a tuner being the left one (the right one plays)'], ['multiply(turned.setFromAxisAngle(V(0, 0, 1), -angle * RAD))', 'the hand going round with the button'], ['if (n === 3) { hand.was = null;', 'the picture stopping when a slow computer loses the hand']];
  for (const [line, what] of TURN) if (!gsrc.includes(line)) flag('tools/tuning-guitar/guitar.src.js lost its line for ' + what + ': ' + line);
  /* A locked card is never first or "next", and a card opened by its title gets its guitar back. tools/visible-loop.mjs plays the first card. */
  const list = readFileSync(join(ROOT, 'app/activities-list.js'), 'utf8'), acts2 = readFileSync(join(ROOT, 'app/activities-2.js'), 'utf8');
  for (const [src, line, what] of [[list, 'const rankOf = a => caNeedsPass(a) ? 2 : ', 'the locked card below the rest'], [list, '!s1Ids.has(a.id) && !caNeedsPass(a));', 'the locked card never next'],
    [list, 'clears[a.id] !== true && !caNeedsPass(a),', 'the locked card out of Since your last visit'], [acts2, "else if(typeof tuneQuizResumeIn === 'function') tuneQuizResumeIn(details);", 'the guitar back when a card is opened by its title']]) if (!src.includes(line)) flag('lost the line for ' + what + ': ' + line);
  const defined = Object.keys(loadI18nTable() || {}).filter(k => /^tq\./.test(k));
  const used = new Set(), origT = ctx.t, origGet = ctx.document.getElementById;
  let R = null;
  try {
    ctx.t = (k, p) => { used.add(k); return origT(k, p); };
    ctx.document.getElementById = id => /^tqz-ca-/.test(id) ? null : origGet.call(ctx.document, id);
    R = JSON.parse(run(`(function(){
      const R = { bad: [], q: 0, g: 0, screens: 0 };
      const no = m => { if(R.bad.length < 12) R.bad.push(m); };
      let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const UP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'], OPEN = ['E','A','D','G','B','E'];
      for(let i = 0; i < ${EXPECT.questions}; i++){
        const kind = TQ_KINDS[i % TQ_KINDS.length], q = tqQuestion(kind, rnd);
        let d = (UP.indexOf(q.shows) - UP.indexOf(OPEN[q.s]) + 12) % 12; if(d > 6) d -= 12;   // the shorter way round, in notes
        const far = Math.min((q.shows.charCodeAt(0) - OPEN[q.s].charCodeAt(0) + 7) % 7, (OPEN[q.s].charCodeAt(0) - q.shows.charCodeAt(0) + 7) % 7);
        if(!/^[A-G]$/.test(q.shows) || far === 2) no(kind + ': ' + q.shows + ' on the ' + OPEN[q.s] + ' string is a sharp, or neither next door nor far');
        const want = Math.abs(d) >= 3 ? 3 : d < 0 ? 0 : d > 0 ? 1 : q.pos < 45 ? 0 : q.pos > 55 ? 1 : 2;
        if(UP.indexOf(q.shows) < 0 || want !== q.answer) no(kind + ': ' + JSON.stringify(q) + ', the picture says answer ' + want);
        R.q++;
      }
      if(TQ_CIRCLE.join('') !== 'ABCDEFG') no('the circle is ' + TQ_CIRCLE.join(' ') + ', pinned A to G from the top');
      for(let i = 0; i < ${EXPECT.guitars}; i++){
        const g = tqGuitar(rnd), off = g.c.map(Math.abs);
        if(tqOff(g).length !== 6 || Math.max(...off) >= TQ_SNAP || off.filter(x => x < 50).length !== 3 || off.some(x => Math.round(x / 100) > 1)) no('a guitar starts at ' + g.c.join(' '));
        R.g++;
      }
      /* What the words say, against the picture: the reason, the needle's side, the order of the answers and the names. */
      const SAY = { en: { tight: /Tighten/, loose: /Loosen/, turn: '-1Loosen / lower|1Tighten / higher', low: /too low/, high: /too high/, left: /left of center/, right: /right of center/, stop: /Stop/, names: 'low E|A|D|G|B|high e' },
        es: { tight: /Apri|Apretar/, loose: /Afl/, turn: '-1Aflojar / más baja|1Apretar / más alta', low: /muy baja/, high: /muy alta/, left: /a la izquierda/, right: /a la derecha/, stop: /No gires|Parar/, names: 'Mi grave (E)|La (A)|Re (D)|Sol (G)|Si (B)|mi aguda (e)' } };
      for(const lang of ['en', 'es']){
        setLang(lang); const W = SAY[lang];
        if([0, 1, 2, 3, 4, 5].map(tqName).join('|') !== W.names) no(lang + ': the strings are named ' + [0, 1, 2, 3, 4, 5].map(tqName).join(', '));
        for(const kind of TQ_KINDS) for(const roll of [0, .2, .4, .6, .8, .99]){
          const q = tqQuestion(kind, () => roll), why = tqWhy(q), low = q.answer === 0, h = tqScreenHtml({ phase: 'ask', q: [q], i: 0, right: 0, pick: null });
          if(kind === 'far' ? !W.stop.test(why) : !((low ? W.tight : W.loose).test(why) && (low ? W.low : W.high).test(why)) || (low ? W.loose : W.tight).test(why) || (low ? W.high : W.low).test(why)) no(lang + ' ' + kind + ': the reason for answer ' + q.answer + ' is "' + why + '"');
          if(kind !== 'needle' && !(why.includes(q.shows) && why.search(new RegExp('\\\\b' + q.shows + '\\\\b')) < why.lastIndexOf(TQ_STRINGS[q.s] + (kind === 'far' ? ' ' : lang === 'en' ? ',' : ':')))) no(lang + ' ' + kind + ': "' + why + '" does not name ' + q.shows + ' first, then the string ' + TQ_STRINGS[q.s]);
          if(kind === 'needle' && (!(low ? W.left : W.right).test(why) || !h.includes('left:' + (low ? 22 : 78) + '%') || !(low ? W.left : W.right).test(h.match(/tqz-meter" role="img" aria-label="([^"]*)"/)[1]))) no(lang + ' needle: the needle and the words for answer ' + q.answer + ' are on different sides');
          const opts = [...h.matchAll(/data-n="(\\d)"[^>]*>([^<]*)</g)].map(m => m[1] + m[2]);
          if(opts.length !== 4 || !W.tight.test(opts[0]) || !W.loose.test(opts[1]) || !W.stop.test(opts[3]) || opts.map(o => o[0]).join('') !== '0123') no(lang + ': the answers are ' + opts.join(' | '));
        }
        const bench = tqScreenHtml({ phase: 'tune', key: 'x', g: tqGuitar(rnd) }), turn = [...bench.matchAll(/data-tq="turn" data-n="(-?1)"[^>]*>([^<]*)</g)].map(m => m[1] + m[2]);
        if(turn.join('|') !== W.turn || bench.includes('strum')) no(lang + ': the turning buttons are ' + turn.join(' | ') + ', expected ' + W.turn + ' and no strum button (Jonathan, 2026-12-22)');
      }
      setLang('en');
      const ring = [...tqRingHtml().matchAll(/<g( class="is-string")?><circle cx="([\\d.]+)" cy="([\\d.]+)"[^>]*><text[^>]*>([A-G])</g)].map(m => ({ s: !!m[1], x: +m[2], y: +m[3], n: m[4] }));
      if(ring.length !== 7 || ring[0].n !== 'A' || ring[0].x !== 112 || ring[0].y > 60 || ring[1].n !== 'B' || !(ring[1].x > 150) || ring.filter(r => r.s).map(r => r.n).join('') !== 'ABDEG') no('the circle is drawn as ' + JSON.stringify(ring));
      const read = c => { const r = tqRead({ c: [c, 0, 0, 0, 0, 0], s: 0 }); return r.note + r.cents; };
      if([0, 4, -30, 100, -110, 190].map(read).join() !== 'E0,E4,E-30,F0,D#-10,F#-10') no('tqRead on low E reads ' + [0, 4, -30, 100, -110, 190].map(read).join());

      const keep = { step: onCaStepChange, act: onClassActivityChange, done: caStepDone, acts: classActivities, load: loadScriptOnce,
        prev: isGatePreviewer, vis: caIsVisible, fail: progressLoadFailed, render: renderClassActivities };
      const filed = [];
      const A = CLASS_ACTIVITIES.find(a => a.id === 'ca-92'), B = CLASS_ACTIVITIES.find(a => a.id === 'ca-101');
      const scr = (st, what) => { const h = tqScreenHtml(st); R.screens++; if(/[>"][^<"]*\\\\btq\\\\.[A-Za-z]/.test(h)) no(what + ': a raw tq.* key on screen'); return h; };
      const tap = (key, what, n) => tqClick({ detail: 1, target: { closest: () => ({ dataset: { tq: what, n: String(n) }, closest: () => ({ id: 'tqz-' + key }) }) } });
      try {
        caStepDone = {}; classActivities = {}; progressLoadFailed = false;
        isGatePreviewer = () => false; caIsVisible = () => true; renderClassActivities = () => {}; loadScriptOnce = () => new Promise(() => {});
        onCaStepChange = (k, v) => { filed.push(k); caStepDone[k] = v; }; onClassActivityChange = (k, v) => { filed.push(k); classActivities[k] = v; };
        const shut = () => caNeedsPass(B) && /ca-needs-pass/.test(caLockedBodyHtml(B));
        if(!shut()) no('ca-101 is open before the quiz is passed');
        classActivities['ca-92'] = true; if(!shut()) no('an old ca-92 completion opens ca-101'); classActivities = {};
        progressLoadFailed = true; if(caNeedsPass(B)) no('a failed progress read locks ca-101'); progressLoadFailed = false;
        isGatePreviewer = () => true; if(caNeedsPass(B)) no('the teacher is locked out of ca-101'); isGatePreviewer = () => false;
        classActivities['ca-101'] = true; if(caNeedsPass(B)) no('a finished ca-101 locks again'); classActivities = {};
        if(caMarkRowHtml(A, false, 'Mark complete') !== '') no('ca-92 shows Mark complete before the pass');
        caToggleComplete('ca-92'); caToggleComplete('ca-101'); caFocusGotItAt = -1e9; caFocusGotIt('ca-92', 3); caFocusGotItAt = -1e9;
        if(filed.length) no('a button finished ' + filed.join(', ') + ' before the pass');
        for(const lang of ['en', 'es']){
          setLang(lang);
          for(const key of ['ca-92-s3', 'ca-preview-ca-92-s3']){
            filed.length = 0; caStepDone = {}; classActivities = {}; delete tuneQuizzes[key];
            renderTuneQuiz(A.steps[3].drill, key);
            const st = tuneQuizzes[key];
            scr(st, 'setup'); tap(key, 'start');
            const miss = st.q[0];
            scr(st, 'question'); tap(key, 'pick', (miss.answer + 1) % 4);
            if(st.q.length !== 5 || st.q[4].kind !== miss.kind || st.right !== 0) no('a miss did not add a question of its kind');
            scr(st, 'missed'); tap(key, 'next');
            for(let i = 0; i < 4; i++){ tap(key, 'pick', st.q[st.i].answer); scr(st, 'right'); if(st.phase !== 'ask') no('the guitar opened early'); tap(key, 'next'); }
            if(st.phase !== 'tune' || !st.g){ no('four right did not open the guitar'); continue; }
            let strums = 0;
            st.guitar = { selected: 0, pluck(){}, turned(){}, hush(){}, setText(){}, destroy(){}, select(){}, strum(){ strums++; return 0; } };
            scr(st, 'tune');
            st.g.c = [0, 0, 0, 0, 0, TQ_OK + 1]; tap(key, 'check');
            if(filed.length || strums || st.g.msg.join() !== '5') no('Check passed a guitar with high e ' + (TQ_OK + 1) + ' cents off');
            scr(st, 'not yet');
            st.g.msg = null; st.g.broke = true; scr(st, 'broken'); tap(key, 'fresh');
            if(st.g.broke || tqOff(st.g).length !== 6) no('a new guitar is not a new guitar');
            st.failed = true; scr(st, 'no load'); st.failed = false;
            st.g.c = [TQ_OK, -TQ_OK, 0, 1, -1, 0];
            tap(key, 'check'); clearTimeout(st.ending);
            const want = key === 'ca-92-s3' ? 'ca-92:pass,ca-92:3,ca-92' : '';
            if(filed.join() !== want) no(key + ': the pass filed "' + filed.join() + '", expected "' + want + '"');
            if(want && (caNeedsPass(B) || caMustPass(A))) no('the pass did not open ca-101');
            if(!want && !caNeedsPass(B)) no('the console preview opened ca-101');
            tqDrop(st); st.phase = 'won'; st.g = null; scr(st, 'passed');
            delete tuneQuizzes[key];
          }
        }
        // Past the snap line the string breaks (a turn needs the quiz on the page, so tqBox answers here).
        const box = { querySelector: () => null, innerHTML: '' }, realBox = tqBox, realPark = tqPark;
        tqBox = () => box; tqPark = () => ({ append(){} });
        try {
          const st = tqNew('ca-92-s3', {}); tuneQuizzes['ca-92-s3'] = st; st.phase = 'tune'; st.g = tqGuitar(rnd);
          st.guitar = { selected: 0, pluck(){}, turned(){}, hush(){}, setText(){}, destroy(){}, select(){} };
          st.g.c[0] = TQ_SNAP - TQ_STEP; tqTurn(st, 1); const held = !st.g.broke; tqTurn(st, 1);
          if(!held || !st.g.broke) no('the string does not break just past ' + TQ_SNAP + ' cents');
          st.g.broke = false; st.g.c[0] = 0; tqTurn(st, 1); const upC = st.g.c[0]; tqTurn(st, -1); tqTurn(st, -1);
          if(!(upC > 0 && st.g.c[0] < 0)) no('Tighten and Loosen move the string the wrong way (' + upC + ', then ' + st.g.c[0] + ' cents)');
          st.g.c[0] = TQ_LOW; tqTurn(st, -1); if(st.g.c[0] !== TQ_LOW) no('a string loosens past the end');
          clearTimeout(st.quiet); clearInterval(st.hold);
        } finally { tqBox = realBox; tqPark = realPark; delete tuneQuizzes['ca-92-s3']; }
        // The needle of the tuner over the guitar, and a locked card's place on the page.
        setLang('en');
        { const mk = () => ({ dataset: {}, style: {}, textContent: '', a: {}, setAttribute(k, v){ this.a[k] = v; } }), lcd = mk(), parts = { '.tqz-letter': mk(), '.tqz-meter i': mk(), '.tqz-meter': mk() }, line = mk(), was = tqBox;
          lcd.querySelector = s => parts[s]; tqBox = () => ({ querySelector: s => s === '.tqz-hint' ? line : lcd });
          try { for(const [c, left, mode, w] of [[-30, '20%', 'flat', /left/], [30, '80%', 'sharp', /right/], [0, '50%', 'in', /in the center/]]){
            tqPaint({ key: 'x', g: { c: [c, 0, 0, 0, 0, 0], s: 0, on: true, msg: null } });
            if(parts['.tqz-meter i'].style.left !== left || lcd.dataset.mode !== mode || !w.test(parts['.tqz-meter'].a['aria-label'])) no('a string ' + c + ' cents off draws the needle at ' + parts['.tqz-meter i'].style.left + ', ' + lcd.dataset.mode + ', "' + parts['.tqz-meter'].a['aria-label'] + '"');
          } } finally { tqBox = was; } }
        caStepDone = {}; classActivities = {};
        if(caRequiredFirst([B, A], a => caNeedsPass(a) ? 2 : 1).map(a => a.id).join() !== 'ca-92,ca-101') no('the locked card is not below the card that opens it');
        if(!/^Pass the quiz/.test(caWhereLine(B)) || /ca-hero-cta/.test(caHeroCardHtml(B))) no('the closed locked card does not say it is locked, or has a Start');
        caStepDone = { 'ca-92:3': true }; if(caStepIsDone(A, 3) || !caStepIsDone({ id: 'ca-92', steps: [{}, {}, {}, {}] }, 3)) no('an old ca-92 tick reads as a passed quiz');
        caStepDone = {};
      } finally {
        onCaStepChange = keep.step; onClassActivityChange = keep.act; caStepDone = keep.done; classActivities = keep.acts; loadScriptOnce = keep.load;
        isGatePreviewer = keep.prev; caIsVisible = keep.vis; progressLoadFailed = keep.fail; renderClassActivities = keep.render; setLang('en');
      }
      return JSON.stringify(R);
    })()`));
    run('tqGuitarText().peg("x")');
  } catch (e) { flag('the run threw: ' + e.message + ' ' + String(e.stack).split('\n')[1]); }
  finally { ctx.t = origT; ctx.document.getElementById = origGet; }
  if (!R) return;
  for (const b of R.bad) flag(b);
  for (const k of defined) if (!used.has(k)) flag('i18n ' + k + ' is defined but no quiz screen shows it');
  for (const k of used) if (/^tq\./.test(k) && !defined.includes(k)) flag('a screen asks for ' + k + ', which i18n.js does not have');
  if (bad === 0) ok(`1gp: ${R.q} questions answered again from the picture, ${R.g} guitars start out of tune, ${R.screens} screens rendered EN + ES with all ${defined.length} tq.* strings; the pass, the break, the lock and the console preview hold; tuning-guitar.js matches its source`);
}

/* 1co. NAME THE POWER CHORD (step.drill 'pcname', ca-49, work order 2026-11-05).
   A power chord is named after its root, the root is on the low E or A string,
   so a chord's name is the note's name plus a 5. The drill shows a root on the
   board and the student picks the name, or shows a name and the student taps the
   root. A wrong key here does not look broken: it marks a student who was right
   as wrong (the 1y and 1bi lesson). So the answers are NOT read from the drill:
   they are recomputed here from the open strings, and the real code is EXECUTED
   in the 0b context against them:
   - the data: ca-49 has four steps — Note Call on frets 5-12 (low E and A, on
     the six-string board: board 'all'), then pcname Fret to name 0-7, Name to
     fret 0-7, Both ways 0-10; no other activity uses pcname or board 'all';
     ca-23's four Note Call steps are as they were;
   - the shape (Jonathan, 2026-11-11: all six strings, the whole three-finger
     shape): for every root of every range, pwnShape is the 5th (root + 7
     semitones) and the octave (root + 12) on the next two strings, both on the
     board (fret 12 at most — so no step's roots pass fret 10), recomputed here
     from all six open strings; the board draws six strings and takes taps on
     the low E and A only; a name card lights three dots and only the root
     carries a label;
   - the twelve buttons are the chord names in FRET order from the open low E
     string, sharps with the ♯ sign as Note Call writes them, never flats;
   - every (string, chord) card of every range the drills use: its name and its
     frets match an oracle written here from the open strings (E and A, 40 and 45),
     every fret of the range on both strings is on exactly one card, and each
     chord's spots are every place it can be played in the range (B5 is the low E
     string's fret 7 and the A string's fret 2: either one is a right answer);
   - the answers, exhaustively: a name card taking each of the 12 names is a hit
     only for its own, and a fret card taking every fret on both strings is a hit
     exactly when the oracle says that fret's note + 5 is the chord, scored,
     Show answer on and off, with the first answer deciding;
   - the deal: 3000 seeded rounds, 10 cards each, never the same chord twice in
     a row, every card on a legal fret, Both ways really mixes both card kinds;
   - the pass line: 8 of 10 is done, 7 is not; a miss waits for Next, a hit moves
     on by itself; Stop (pwnStopAll) clears the pending move on; a hidden tab
     keeps the round (2026-11-09, tools/smoke.mjs);
   - the default: Show answer is ON for a new drill (tools/smoke.mjs clicks it
     and reloads);
   - every pwn.* string the setup, play and done screens show exists in English
     and Spanish, and none defined is unused.
   Pinned: 4 steps, 32 pwn.* keys (34 until 2026-11-10, when howAnswer and howScored went: one line of directions before Start). */
function checkPowerName(ctx) {
  head('1co. Name the power chord (ca-49): every answer recomputed, every card, the deal');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1co cannot run — the 0b render context is unavailable'); return; }
  const J = JSON.stringify;
  const run = x => vm.runInContext(x, ctx);
  const EXPECT = { keys: 32, steps: [
    { type: 'notecall', strings: ['lowE', 'A'], minFret: 5, maxFret: 12, board: 'all' },
    { type: 'pcname', mode: 'name', minFret: 0, maxFret: 7 },
    { type: 'pcname', mode: 'fret', minFret: 0, maxFret: 7 },
    { type: 'pcname', mode: 'both', minFret: 0, maxFret: 10 },
  ] };
  const stats = { steps: 0, cards: 0, answers: 0, deals: 0, rounds: 0, screens: 0, hits: 0, shapes: 0 };
  // The oracle: the twelve names from the open strings, written here and not read from app.js.
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const OPEN = { lowE: 40, A: 45 };
  const chordAt = (k, f) => NAMES[(OPEN[k] + f) % 12] + '5';

  // The data.
  const acts = run('window.CLASS_ACTIVITIES || []');
  const c49 = acts.find(a => a.id === 'ca-49');
  if (!c49) { flag('ca-49 is gone — 1co checks its four steps'); return; }
  const uses = [];
  for (const a of acts) (a.steps || []).forEach(st => { if (st && st.drill && st.drill.type === 'pcname') uses.push(a.id); });
  const allBoards = [];
  for (const a of acts) (a.steps || []).forEach(st => { if (st && st.drill && st.drill.board != null) allBoards.push(a.id + ':' + st.drill.type + ':' + st.drill.board); });
  if (J(allBoards) !== J(['ca-49:notecall:all'])) flag('drill.board is set on ' + J(allBoards) + ' — pinned at ca-49 step 1 only (a Note Call on the six-string board); give a new one its pin on purpose');
  if (uses.some(id => id !== 'ca-49')) flag('pcname drills outside ca-49 (' + [...new Set(uses)].join(', ') + ') — 1co pins ca-49 only; give the new one its pin on purpose');
  if (c49.view !== 'focus' || (c49.steps || []).length !== EXPECT.steps.length || c49.steps.some(s => s.text)) flag('ca-49 must be a Focus-view activity of exactly ' + EXPECT.steps.length + ' steps with no text on any step');
  EXPECT.steps.forEach((e, i) => {
    const d = c49.steps[i] && c49.steps[i].drill;
    if (!d || J(d) !== J(e)) flag('ca-49 step ' + (i + 1) + ': expected ' + J(e) + ', got ' + J(d));
    else stats.steps++;
  });
  const c23 = acts.find(a => a.id === 'ca-23');
  const R23 = [[0, 5], [5, 8], [8, 12], [0, 12]];
  if (!c23 || (c23.steps || []).length !== 4 || R23.some(([lo, hi], i) => { const d = c23.steps[i].drill; return !d || d.type !== 'notecall' || d.power || J(d.strings) !== J(['lowE', 'A']) || d.minFret !== lo || d.maxFret !== hi; })) flag('ca-23 is not as it was (four single-note Note Call steps, frets 0-5 / 5-8 / 8-12 / 0-12) — its steps are keyed and a student may have ticked them');

  // The buttons.
  const names = run('PWN_NAMES');
  const wantNames = Array.from({ length: 12 }, (_, f) => chordAt('lowE', f));
  if (J(names) !== J(wantNames)) flag('the twelve chord buttons are ' + J(names) + ', expected the names in fret order from the open low E string ' + J(wantNames));
  if (names.some(n => /b|#/.test(n.slice(1, 2)))) flag('a chord button is spelled with a flat or a # — Note Call writes sharps with the ♯ sign');

  // Every card of every range, and every spot.
  const ranges = [...new Set(EXPECT.steps.filter(s => s.type === 'pcname').map(s => s.minFret + '-' + s.maxFret))].map(r => r.split('-').map(Number));
  for (const [lo, hi] of ranges) {
    const pool = JSON.parse(run('JSON.stringify(pwnPool(' + lo + ',' + hi + '))'));
    const seen = {};
    pool.forEach(p => {
      stats.cards++;
      if (!OPEN[p.str]) flag(lo + '-' + hi + ': a card on the ' + p.str + ' string');
      p.frets.forEach(f => {
        const key = p.str + ':' + f;
        if (seen[key]) flag(lo + '-' + hi + ': ' + p.str + ' fret ' + f + ' is on two cards');
        seen[key] = 1;
        if (f < lo || f > hi) flag(lo + '-' + hi + ': ' + p.str + ' fret ' + f + ' is outside the range');
        if (chordAt(p.str, f) !== p.note) flag(lo + '-' + hi + ': ' + p.str + ' fret ' + f + ' is ' + chordAt(p.str, f) + ' but its card says ' + p.note);
        if (OPEN[p.str] + f !== p.midis[p.frets.indexOf(f)]) flag(lo + '-' + hi + ': ' + p.str + ' fret ' + f + ' has the wrong pitch on its card');
      });
    });
    for (const k of ['lowE', 'A']) for (let f = lo; f <= hi; f++) if (!seen[k + ':' + f]) flag(lo + '-' + hi + ': ' + k + ' fret ' + f + ' is on no card');
    const spots = JSON.parse(run('JSON.stringify(pwnSpots(pwnPool(' + lo + ',' + hi + ')))'));
    for (const n of Object.keys(spots)) {
      const want = [];
      for (const k of ['lowE', 'A']) for (let f = lo; f <= hi; f++) if (chordAt(k, f) === n) want.push(k + ':' + f);
      const got = spots[n].map(s => s.k + ':' + s.f).sort();
      if (J(got) !== J(want.sort())) flag(lo + '-' + hi + ': ' + n + ' is played at ' + J(got) + ', the open strings say ' + J(want));
    }
    if (Object.keys(spots).length !== new Set(pool.map(p => p.note)).size) flag(lo + '-' + hi + ': the spots do not cover every chord of the cards');
    if (lo === 0 && hi === 7) {
      const b5 = (spots.B5 || []).map(s => s.k + ':' + s.f).sort();
      if (J(b5) !== J(['A:2', 'lowE:7'])) flag('B5 in frets 0-7 should be the low E string fret 7 and the A string fret 2, got ' + J(b5));
    }
  }

  // The shape: the 5th and the octave of every root, from all six open strings, and all of it on the board.
  const OPEN6 = { lowE: 40, A: 45, D: 50, G: 55, B: 59, highE: 64 };
  const BOARD_MAX = 12;
  for (const [lo, hi] of ranges) {
    if (hi > BOARD_MAX - 2) flag(lo + '-' + hi + ': a root at fret ' + hi + ' puts its shape past fret ' + BOARD_MAX + ', off the board — a pcname step stops at fret ' + (BOARD_MAX - 2));
    for (const k of ['lowE', 'A']) for (let f = lo; f <= hi; f++) {
      const sh = JSON.parse(run('JSON.stringify(pwnShape(' + J(k) + ',' + f + '))'));
      stats.shapes++;
      const root = OPEN6[k] + f;
      const got = sh.map(d => (OPEN6[d.k] == null ? 'x' : OPEN6[d.k] + d.f - root)).join(',');
      if (got !== '7,12') flag(k + ' fret ' + f + ': the shape is ' + J(sh) + ' (' + got + ' semitones above the root), expected the 5th and the octave (7,12)');
      if (sh.some(d => d.f > BOARD_MAX || d.f < 0)) flag(k + ' fret ' + f + ': the shape ' + J(sh) + ' leaves the board');
      if (sh.some(d => d.k === 'lowE')) flag(k + ' fret ' + f + ': a shape dot on the low E string');
    }
  }
  // The board: six strings drawn, taps on the low E and A only; a name card lights three dots, one label.
  {
    const b = JSON.parse(run(`(function(){
      renderPowerName({ type: 'pcname', mode: 'fret', minFret: 0, maxFret: 7 }, 'chkb');
      const st = powerNames.chkb;
      const fretHtml = pwnBoardHtml(st, { mode: 'fret', str: 'lowE', note: 'G5', frets: [3] });
      const nameHtml = pwnBoardHtml(st, { mode: 'name', str: 'lowE', note: 'G5', frets: [3] });
      delete powerNames.chkb;
      const hitStr = {}; (fretHtml.match(/pwnTap\\('chkb','[A-Za-z]+',\\d+\\)/g) || []).forEach(h => { hitStr[/,'([A-Za-z]+)',/.exec(h)[1]] = 1; });
      const lab = (html, k, f) => { const m = new RegExp('id="fgm-chkb-' + k + '-' + f + '">.*?<text[^>]*>([^<]*)</text>').exec(html); return m ? m[1] : null; };
      return JSON.stringify({ rows: ['highE', 'B', 'G', 'D', 'A', 'lowE'].filter(k => fretHtml.indexOf('id="fgm-chkb-' + k + '-0"') >= 0).length,
        nameRows: ['highE', 'B', 'G', 'D', 'A', 'lowE'].filter(k => nameHtml.indexOf('id="fgm-chkb-' + k + '-0"') >= 0).length,
        hitStr: Object.keys(hitStr).sort(), nameHits: (nameHtml.match(/pwnTap\\(/g) || []).length,
        rootLab: lab(fretHtml, 'lowE', 3), fifthLab: lab(fretHtml, 'D', 5), nameLab: lab(nameHtml, 'lowE', 3) });
    })()`));
    if (b.rows !== 6 || b.nameRows !== 6) flag('the pcname board draws ' + b.rows + ' strings on a fret card and ' + b.nameRows + ' on a name card, expected all six (Jonathan, 2026-11-11)');
    if (J(b.hitStr) !== J(['A', 'lowE'])) flag('the pcname board takes taps on ' + J(b.hitStr) + ', expected the low E and A strings only');
    if (b.nameHits !== 0) flag('a name card\'s board takes taps (' + b.nameHits + ' hit zones): its answer is a button');
    if (b.rootLab !== 'G5' || b.fifthLab !== '' || b.nameLab !== '') flag('board labels: a fret card\'s low E fret 3 reads ' + J(b.rootLab) + ' (expected "G5"), its D string fret 5 reads ' + J(b.fifthLab) + ' and a name card\'s root reads ' + J(b.nameLab) + ' (both expected empty: only a root string names a chord, and a name card names nothing)');
  }
  // Step 1's Note Call draws six strings and takes taps on its own two; ca-23's does not.
  {
    const n = JSON.parse(run(`(function(){
      const one = d => { renderNoteCall(d, 'chkn'); const st = noteCalls.chkn; st.mode = 'answer'; st.L = st.L || { bpm: 60 }; st.lvIdx = 0; let html = '';
        try { html = ncPlayHtml('chkn'); } catch (e) { html = 'ERR ' + e.message; }
        delete noteCalls.chkn;
        const hs = {}; (html.match(/ncTap\\('chkn','[A-Za-z]+',\\d+\\)/g) || []).forEach(h => { hs[/,'([A-Za-z]+)',/.exec(h)[1]] = 1; });
        return { err: html.indexOf('ERR ') === 0 ? html : '', rows: ['highE', 'B', 'G', 'D', 'A', 'lowE'].filter(k => html.indexOf('id="fgm-chkn-' + k + '-0"') >= 0).length, hits: Object.keys(hs).sort() }; };
      return JSON.stringify({ all: one({ type: 'notecall', strings: ['lowE', 'A'], minFret: 5, maxFret: 12, board: 'all' }), two: one({ type: 'notecall', strings: ['lowE', 'A'], minFret: 5, maxFret: 12 }) });
    })()`));
    if (n.all.err || n.two.err) flag('the Note Call play screen threw in 1co: ' + (n.all.err || n.two.err));
    else {
      if (n.all.rows !== 6 || J(n.all.hits) !== J(['A', 'lowE'])) flag('a Note Call with board \'all\' draws ' + n.all.rows + ' strings and takes taps on ' + J(n.all.hits) + ', expected six strings and taps on the low E and A');
      if (n.two.rows !== 2 || J(n.two.hits) !== J(['A', 'lowE'])) flag('a Note Call without board \'all\' draws ' + n.two.rows + ' strings (expected its own two, as ca-23 always has)');
    }
  }

  // The deal.
  const dealOut = JSON.parse(run(`(function(){
    let seed = 20261105; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const R = { rounds: 0, cards: 0, repeats: 0, badFret: 0, modes: { name: 0, fret: 0 }, both: { name: 0, fret: 0 }, noRound: 0 };
    for (const [mode, lo, hi, len] of [['name', 0, 7, 10], ['fret', 0, 7, 10], ['both', 0, 10, 10], ['both', 0, 7, 10], ['name', 0, 1, 10], ['fret', 5, 6, 10], ['name', 0, 7, 40], ['both', 0, 10, 40]]) {
      for (let r = 0; r < 750; r++) {
        const cards = pwnDeal({ mode, minFret: lo, maxFret: hi }, len, rnd);
        R.rounds++; if (cards.length !== len) R.noRound++;
        cards.forEach((c, i) => {
          R.cards++;
          if (i && cards[i - 1].note === c.note) R.repeats++;
          if (c.frets.some(f => f < lo || f > hi)) R.badFret++;
          if (mode === 'both') R.both[c.mode]++; else R.modes[c.mode]++;
          if (mode !== 'both' && c.mode !== mode) R.modes.wrong = (R.modes.wrong || 0) + 1;
        });
      }
    }
    return JSON.stringify(R);
  })()`));
  stats.deals = dealOut.cards; stats.rounds = dealOut.rounds;
  if (dealOut.noRound) flag(dealOut.noRound + ' deals did not hold the cards asked for');
  if (dealOut.repeats) flag('the same chord came up twice in a row ' + dealOut.repeats + ' times in ' + dealOut.cards + ' cards');
  if (dealOut.badFret) flag(dealOut.badFret + ' cards sit on a fret outside the step\'s range');
  if (dealOut.modes.wrong) flag(dealOut.modes.wrong + ' cards were not of the step\'s mode');
  if (!dealOut.both.name || !dealOut.both.fret) flag('Both ways dealt only one kind of card: ' + J(dealOut.both));

  // The answers, through the real state machine.
  const recs = {};
  const origGet = ctx.document.getElementById;
  const mkEl = id => { const cl = new Set(); const e = { id, textContent: '', innerHTML: '', className: '', hidden: false, isConnected: true, classes: cl,
    classList: { add(c) { cl.add(c); }, remove(c) { cl.delete(c); }, contains(c) { return cl.has(c); }, toggle(c, on) { on ? cl.add(c) : cl.delete(c); } },
    querySelector(sel) { const k = 'q:' + id + ':' + sel; return recs[k] || (recs[k] = mkEl(k)); }, querySelectorAll() { return []; } }; return e; };
  ctx.document.getElementById = id => recs[id] || (recs[id] = mkEl(id));
  const hadFlash = Object.prototype.hasOwnProperty.call(ctx, 'flashClass');
  if (!hadFlash) ctx.flashClass = () => {};   // fab-tools.js, not in the context
  try {
    const NAMESJ = J(NAMES), OPENJ = J(OPEN);
    const out = JSON.parse(run(`(function(){
      const NAMES = ${NAMESJ}, OPEN = ${OPENJ};
      const chordAt = (k, f) => NAMES[(OPEN[k] + f) % 12] + '5';
      const R = { bad: [], answers: 0, hits: 0 };
      const bad = m => { if(R.bad.length < 12) R.bad.push(m); };
      const mk = (mode, lo, hi, answer) => {
        renderPowerName({ type: 'pcname', mode, minFret: lo, maxFret: hi }, 'chk');
        const st = powerNames.chk; st.answer = answer; st.phase = 'play'; st.res = []; st.locked = false; st.timer = 0;
        return st;
      };
      for (const answer of [false, true]) for (const [lo, hi] of [[0, 7], [0, 10]]) {
        const pool = pwnPool(lo, hi);
        for (const p of pool) {
          // name card: every one of the 12 names
          for (const pick of PWN_NAMES) {
            const st = mk('name', lo, hi, answer);
            st.cards = [{ mode: 'name', str: p.str, note: p.note, frets: p.frets.slice() }, { mode: 'name', str: p.str, note: p.note, frets: p.frets.slice() }]; st.idx = 0;
            pwnPick('chk', pick); R.answers++;
            const right = pick === p.note;
            if(answer){ if(right !== (st.res[0] === 'hit')) bad('name card ' + p.note + ' on ' + p.str + ', Show answer on, pick ' + pick + ' resolved ' + st.res[0]); if(!right && st.locked) bad('a wrong pick with Show answer on locked the card'); }
            else { if((st.res[0] === 'hit') !== right) bad('name card ' + p.note + ' on ' + p.str + ', pick ' + pick + ' scored ' + st.res[0]); if(!st.locked) bad('the first answer did not lock the card'); }
            if(st.timer) clearTimeout(st.timer);
            if(right) R.hits++;
          }
          // fret card: every fret on both strings
          for (const k of ['lowE', 'A']) for (let f = 0; f <= 12; f++) {
            if(f < lo || f > hi) continue;
            const st = mk('fret', lo, hi, answer);
            st.cards = [{ mode: 'fret', str: p.str, note: p.note, frets: p.frets.slice() }, { mode: 'fret', str: p.str, note: p.note, frets: p.frets.slice() }]; st.idx = 0;
            pwnTap('chk', k, f); R.answers++;
            const right = chordAt(k, f) === p.note;
            if(answer){ if(right !== (st.res[0] === 'hit')) bad('fret card ' + p.note + ', Show answer on, tap ' + k + ' ' + f + ' resolved ' + st.res[0]); }
            else if((st.res[0] === 'hit') !== right) bad('fret card ' + p.note + ', tap ' + k + ' fret ' + f + ' (' + chordAt(k, f) + ') scored ' + st.res[0]);
            // a second tap after the first never changes it (scored)
            if(!answer){ const before = st.res[0]; pwnTap('chk', k === 'lowE' ? 'A' : 'lowE', f); if(st.res[0] !== before) bad('a second tap changed the first answer'); }
            if(st.timer) clearTimeout(st.timer);
            if(right) R.hits++;
          }
        }
      }
      return JSON.stringify(R);
    })()`));
    for (const m of out.bad) flag(m);
    stats.answers = out.answers; stats.hits = out.hits;

    // The round: 8 of 10 passes, 7 does not; a hit moves on by itself, a miss waits; Stop clears the move on.
    const rd = JSON.parse(run(`(function(){
      const o = { bad: [] };
      const mkRound = hits => {
        renderPowerName({ type: 'pcname', mode: 'name', minFret: 0, maxFret: 7 }, 'chk');
        const st = powerNames.chk; st.answer = false; pwnStart('chk');
        for (let i = 0; i < PWN_ROUND; i++) { st.idx = i; st.locked = false; const c = st.cards[i]; pwnPick('chk', i < hits ? c.note : PWN_NAMES.find(n => n !== c.note)); if(st.timer){ clearTimeout(st.timer); st.timer = 0; } }
        pwnFinish('chk');
        return { st, html: pwnDoneHtml('chk') };
      };
      for (const [hits, pass] of [[10, true], [8, true], [7, false], [0, false]]) {
        const { st, html } = mkRound(hits);
        if(st.hits !== hits) o.bad.push(hits + ' right answers counted as ' + st.hits);
        const want = t(pass ? 'pwn.verdictPass' : 'pwn.verdictAgain', { pass: PWN_PASS, total: PWN_ROUND });
        if(html.indexOf(want) < 0) o.bad.push(hits + ' of 10 should read ' + JSON.stringify(want));
        if(st.phase !== 'done') o.bad.push('a finished round is ' + st.phase);
      }
      // A hit moves on by itself; a miss shows Next and waits.
      renderPowerName({ type: 'pcname', mode: 'name', minFret: 0, maxFret: 7 }, 'chk');
      let st = powerNames.chk; st.answer = false; pwnStart('chk');
      document.getElementById('pwn-next-chk').hidden = true;   // the play screen's HTML starts it hidden; the stub has no HTML
      pwnPick('chk', st.cards[0].note);
      if(!st.timer) o.bad.push('a right answer set no move-on');
      if(document.getElementById('pwn-next-chk').hidden === false) o.bad.push('Next showed after a right answer');
      pwnStopAll();
      if(st.timer || st.phase !== 'setup') o.bad.push('pwnStopAll left the move-on or the round running (' + st.phase + ', timer ' + st.timer + ')');
      renderPowerName({ type: 'pcname', mode: 'name', minFret: 0, maxFret: 7 }, 'chk');
      st = powerNames.chk; st.answer = false; pwnStart('chk');
      document.getElementById('pwn-next-chk').hidden = true;
      pwnPick('chk', PWN_NAMES.find(n => n !== st.cards[0].note));
      if(st.timer) o.bad.push('a wrong answer moved on by itself');
      if(document.getElementById('pwn-next-chk').hidden !== false) o.bad.push('Next did not show after a wrong answer');
      pwnNext('chk');
      if(st.idx !== 1) o.bad.push('Next did not move to the next card');
      // The play-along never runs out.
      renderPowerName({ type: 'pcname', mode: 'fret', minFret: 0, maxFret: 7 }, 'chk');
      st = powerNames.chk; st.answer = true; pwnStart('chk');
      for (let i = 0; i < 35; i++) { const c = st.cards[st.idx]; const sp = pwnSpotsOf(st, c)[0]; st.locked = false; pwnTap('chk', sp.k, sp.f); if(st.timer){ clearTimeout(st.timer); st.timer = 0; } pwnNext('chk'); }
      if(st.phase !== 'play') o.bad.push('the play-along ended after 35 cards (' + st.phase + ')');
      pwnStopAll(); delete powerNames.chk;
      return JSON.stringify(o);
    })()`));
    for (const m of rd.bad) flag(m);

    // The default: a new drill opens with Show answer on, on its setup screen.
    const def = JSON.parse(run(`(function(){ const o = {}; ['name', 'fret', 'both'].forEach(m => { renderPowerName({ type: 'pcname', mode: m, minFret: 0, maxFret: 7 }, 'chk3'); const s = powerNames.chk3; const h = pwnSetupHtml('chk3');
      o[m] = { answer: s.answer, phase: s.phase, onPressed: /aria-pressed="true" data-pwn-answer="1"/.test(h), offPressed: /aria-pressed="true" data-pwn-answer="0"/.test(h) }; delete powerNames.chk3; }); return JSON.stringify(o); })()`));
    for (const m of ['name', 'fret', 'both']) {
      const d = def[m];
      if (d.answer !== true || !d.onPressed || d.offPressed || d.phase !== 'setup') flag('a new ' + m + ' drill does not open on its setup screen with Show answer on (' + J(d) + ') — Show answer ON is the pinned default');
    }

    // Every pwn.* string, rendered in both languages.
    const I18N = loadI18nTable();
    const used = new Set();
    const origT = ctx.t;
    ctx.t = (k, p) => { used.add(k); return origT(k, p); };
    try {
      for (const lang of ['en', 'es']) {
        run('setLang(' + J(lang) + ')');
        run(`(function(){
          for (const mode of ['name', 'fret', 'both']) for (const answer of [true, false]) {
            renderPowerName({ type: 'pcname', mode, minFret: 0, maxFret: 10 }, 'chk2');
            const st = powerNames.chk2; st.answer = answer; pwnSetupHtml('chk2');
            pwnStart('chk2');
            // every card kind on the play screen, then each answer message
            for (const kind of ['name', 'fret']) {
              st.cards = [{ mode: kind, str: 'lowE', note: 'B5', frets: [7] }, { mode: kind, str: 'lowE', note: 'B5', frets: [7] }]; st.idx = 0; st.res = []; st.locked = false;
              pwnRepaint('chk2', pwnPlayHtml('chk2')); pwnShowCard(st);
              if(kind === 'name'){ pwnPick('chk2', 'A5'); st.locked = false; pwnPick('chk2', 'B5'); }
              else { pwnTap('chk2', 'lowE', 5); st.locked = false; pwnTap('chk2', 'A', 2); }
              if(st.timer){ clearTimeout(st.timer); st.timer = 0; }
              st.res = []; st.locked = false; st.answer = false;
              if(kind === 'name') pwnPick('chk2', 'A5'); else pwnTap('chk2', 'lowE', 5);
              if(st.timer){ clearTimeout(st.timer); st.timer = 0; }
              st.answer = answer;
            }
            // done: a pass, and a round with more misses than the list shows
            st.cards = Array.from({ length: PWN_ROUND }, (_, i) => ({ mode: 'name', str: 'lowE', note: PWN_NAMES[i], frets: [i] }));
            st.res = st.cards.map(() => 'hit'); st.hits = 10; pwnDoneHtml('chk2');
            st.res = st.cards.map(() => 'miss'); st.hits = 0; pwnDoneHtml('chk2');
            pwnStopAll(); delete powerNames.chk2;
          }
        })()`);
        stats.screens += 6;
      }
    } catch (e) { flag('rendering the Name the power chord screens threw ' + e.message); }
    finally { ctx.t = origT; try { run('setLang("en")'); } catch { /* best effort */ } }
    const defined = Object.keys(I18N).filter(k => k.startsWith('pwn.'));
    const SAME_OK = new Set(['pwn.fbHitAnswer', 'pwn.fbHit']);   // a check mark and a chord name: identical in both languages on purpose
    for (const k of used) {
      if (!k.startsWith('pwn.')) continue;
      if (!I18N[k] || !I18N[k].en || !I18N[k].es) flag('i18n ' + k + ' is missing its English or Spanish');
      else if (I18N[k].es === I18N[k].en && !SAME_OK.has(k)) flag('i18n ' + k + ': the Spanish is just the English');
    }
    for (const k of defined) if (!used.has(k)) flag('i18n ' + k + ' is defined but no Name the power chord screen shows it (dead, or a screen 1co does not reach)');
    if (defined.length !== EXPECT.keys) flag('1co sees ' + defined.length + ' pwn.* keys, pinned at ' + EXPECT.keys + ' — a new string needs its Spanish and a screen that shows it (update the pin on purpose)');
  } catch (e) {
    flag('1co threw: ' + (e && e.message));
  } finally {
    ctx.document.getElementById = origGet;
    if (!hadFlash) delete ctx.flashClass;
    try { run('Object.keys(powerNames).forEach(k => { delete powerNames[k]; })'); } catch { /* best effort */ }
  }
  if (bad === 0) ok(stats.steps + ' steps (Note Call 5-12 on six strings + 3 pcname) and ca-23 untouched; ' + stats.shapes + ' shapes are the 5th and the octave, all on the board; ' + stats.cards + ' cards over ' + ranges.map(r => r.join('-')).join(' / ') + ' match the open strings and cover every fret of both strings once; ' + stats.answers + ' answers (every name on every name card, every fret on every fret card, Show answer on and off, ' + stats.hits + ' right) match the oracle; ' + stats.deals + ' cards in ' + stats.rounds + ' seeded rounds never repeat a chord and stay in range; 8 of 10 passes, 7 does not; the move on, Next and Stop behave; Show answer on by default; ' + stats.screens + ' screen sets rendered, EN + ES, ' + EXPECT.keys + ' pwn.* strings');
}

export { checkNoteCallPower, checkChordCall, checkEcho, checkSpot, checkTuneQuiz, checkPowerName };
