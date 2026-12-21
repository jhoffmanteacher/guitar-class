/* REJECTED on the real takes, 2026-11-11 (WORKFLOW.md, Where things stand: ring lost 55 of 150 real strums; half removed no false hears). Kept so
   the result can be re-run and the next idea has a place to go; do not ship these two as they are.
   Candidate grading rules for Power Chord Switch (2026-11-11), NOT in coach.js. Each is the site's coach.js with a few lines rewritten in memory,
   so a candidate can be played by the virtual student (closed-loop.mjs --rule=) and replayed on real takes (replay-takes.mjs) before anything
   ships. Change Up is not touched by any of them (every new line asks ccIsPower()).

     base    coach.js as it is (Power Chord Switch: the whole-span rule since 2026-11-14)
     ring    a strum must RING: the quietest frame from 100 ms after it starts to 240 ms (or 0.45 beat, if shorter) must still be at least a quarter of
             its peak and 1.3 x the level just before it. A sound that does not ring (a tap, a click, a bump, muted strings) is dropped and the change
             stays open. With it: a louder strum (1.5 x the peak) may take a change whose check is still open, so a neighbour's quiet strum just before
             the student's own does not use the change up.
     half    the chord check: when there is at least ONE pitch reading, half of the readings must be notes of the new chord (today: 3 readings before
             the chord is checked at all, and more than 15% of them)
     half3   the same, but still only from 3 readings (fewer = right on timing alone, as today)
     both    ring + half          both3   ring + half3

   Each rewrite must find its line exactly once, or this throws: a coach.js that has moved on is reported, not silently run without the rule.
   These four were written against the FIRST-strum ccLoop (before 2026-11-13) and are not ported: on today's site they stop with a message;
   run them on a checkout from before the nearest-strum change (closed-loop.mjs --root=<that checkout>). */
/* WINDOW / PICK candidates (2026-11-13; tools/mic-sim/change-window.mjs reports them). Which strum decides a change. The window is half a
   beat each side (+-2 s at 15 BPM, +-0.5 s at 60). Since 2026-11-13 (`base`, the site) the onset NEAREST the change decides it; before,
   the FIRST onset inside the window did (`first`), and ccResolvePend judged the chord from that onset's 340 ms of readings. Each name below
   is coach.js rewritten:
     same        the candidate machinery with nothing changed (cap none, pick near): must give `base`'s verdict on every change (the harness proof)
     first       the rule every take saved before 2026-11-13 was graded with: the first onset in the window decides, and its verdict shows as soon
                 as its check ends. replay-takes.mjs replays a take with no changePick stamp under it for the "reproduced" line.
     w250 .. w700  first, with the window never more than +-N ms (and never more than the site's: half the spacing between changes, half a
                 beat, 220 ms floor)
     near        inside the window, the onset CLOSEST to the change decides: a later, closer onset finishes an open check early and takes its
                 place, and replaces a finished one; the verdict waits until no closer onset can come (the change time + |its offset|). The
                 site's rule since 2026-11-13 (so `near` = `same` = `base`). Measured on 2026-11-13 with the open check thrown away instead of
                 finished early: the same verdicts on the 33 summaries (the closer check always replaced it).
     last        the LAST onset before the window closes decides; the verdict waits for the window to close
     best        every onset in the window gets its own check (an open one is cut short by the next onset); right as soon as ANY passes the
                 chord-tone vote, wrong only when the window closes with none passing
     w350near    (and every other cap with near / last / best): both
     ...g0       (suffix, Power Chord Switch only) the beat grid does not adapt at all: gridOffset stays 0 (today every onset within half a
                 beat moves it by a quarter of its offset, at most CC_GRID_STEP_CAP_MS = 60 ms, so room noise makes it wander)
     ...gd       (suffix, Power Chord Switch only) the grid adapts only to the onset that ends up DECIDING a change, by the same step, when
                 that change's verdict is final
   Both games (Power Chord Switch and Change Up) take the window and the pick: the code is shared. On a site with the whole-span rule
   (coach-chords.js ccSpanRule, Power Chord Switch from 2026-11-14) every window rule first turns that rule off (unSpan below), so they
   rewrite the nearest-strum ccLoop exactly as before.
   PICK candidates for Power Chord Switch (2026-11-14):
     nearest     the nearest-strum rule the site used for Power Chord Switch from 2026-11-13 to 2026-11-14 (ccSpanRule off: the site's
                 Change Up rule); on a site from before the whole-span rule it is the site as it is
     spanLate    the whole-span rule with no early allowance: a change's span starts AT the change (the measured `slotA` of
                 Claude outputs/t02-known-good-2026-11-14.md; the site's rule, with the allowance of `win` before it, is that file's `slotB`)
     spanFarReads (V1 of the 2026-11-14 review) the whole-span rule, but a strum more than half a beat from its change counts only with a
                 readable chord (3+ pitch readings that fit the new chord); nearer, under 3 readings still passes on timing alone
     spanReads   (V2) the whole-span rule, but every strum needs a readable chord (3+ readings that fit) to make a change right
     In both, a strum that does not pass is a "wrong chord" for the changes it was heard in, as any strum that does not read right.
   THE CHORD CHECK BEFORE RULE A (2026-11-18). Since then the site's chord check (`base`) never passes a strum with no pitch reading, passes
   1 or 2 readings only when half are the new chord's notes (coach-core.js coachToneCredit, coach-chords.js ccToneOk), and Power Chord
   Switch reads a window its two power gates find nothing in again at 0.55. Every rule above was written and measured with the chord check
   before it (under 3 readings passes on timing alone, the two power gates only), so each one (every window and pick rule) first puts that
   check back (unTone below) and measures what it did before; only `base` is rule A.
     spanTiming  the whole-span rule with the chord check before rule A: the site from 2026-11-14 to 2026-11-18. replay-takes.mjs replays a
                 take stamped changePick 'span' with no toneRule under it for the "reproduced" line (ownRule).
   On a site from before rule A, unTone leaves the source as it is.
   THE VOTE (2026-12-21). Since then Power Chord Switch's chord check compares the whole strum with every power chord (coach-opencheck.js
   ocPowerOk); before, the vote over the pitch readings (ccToneOk, rule A included) decided every strum. Every rule in this file was written
   and measured with the vote, so each one first puts it back (unFit below); only `base` is the site's check.
     vote        the site with the vote: Power Chord Switch from 2026-11-18 to 2026-12-21. replay-takes.mjs replays a take stamped
                 changePick 'span' and toneRule 'pitch' with no chordCheck under it for the "reproduced" line (ownRule). */
/* WHOLE-CHORD candidates (2026-12-14, work order "CQT bake-off"; tools/mic-sim/cqt-judge.mjs is the judge, its header the method). Written
   against the site of that day: rule A, the vote and the whole-span rule stay on, the strum rule and the readings are unchanged, and only
   Power Chord Switch's chord decision for one strum (in ccSpanResolve) changes. The judge reads the strum's own audio, 70 to 340 ms after its
   onset, from a 1.5 s history the play loop fills with each analyser frame's fresh samples (ccCqtCapture); it says true (the new chord),
   false (the old chord, another chord, one note, or nothing pitched) or null (cannot tell: under 60 ms of audio, or silence).
     cqt         3 or more readings: the judge decides instead of the pitch-class vote; where it says null, the vote decides. Under 3
                 readings rule A decides, as today.
     cqtAnd      a strum must pass today's check (rule A, then the vote) AND the judge: the judge can only turn a pass into a fail, and
                 only when it can tell (null leaves today's verdict).
     cqtAll      (a third, from the design: the judge needs no pitch readings) the judge decides every strum it can hear, whatever the number
                 of readings, so a strum rule A refuses (no pitch reading) can pass and one it passes on 1-2 readings can fail; rule A and
                 the vote decide only where it says null. Rule A is Jonathan's binding rule (WORKFLOW.md): this one is measured, not proposed.
   AUDIO ONLY: a take summary holds no audio, so from summaries the judge hears silence and every one of these is `base`. closed-loop.mjs
   (REAL TAKES) says so ("THE REAL TAKES CANNOT JUDGE THIS SITE") and refuses --against on it; replay-takes.mjs refuses them without an
   audio folder (takes-in.mjs --keep-anon keeps one). Each judge call is logged in the vm as __cqtStats (cqt-judge.mjs --bench reads it). */
import { JUDGE_SRC } from './cqt-judge.mjs';
export const CAPS = [250, 350, 500, 700], PICKS = ['near', 'last', 'best'];
export const WINDOW_RULES = ['same', 'first', ...CAPS.map(c => 'w' + c), ...PICKS, ...CAPS.flatMap(c => PICKS.map(p => 'w' + c + p)),
  ...['', ...CAPS.map(c => 'w' + c)].flatMap(w => ['g0', 'gd'].map(g => w + 'near' + g))];
export const PICK_RULES = ['nearest', 'spanLate', 'spanFarReads', 'spanReads', 'spanTiming'];
/* The whole-chord rules (above): they need the take's AUDIO (AUDIO_RULES), never a summary. */
export const CQT_RULES = ['cqt', 'cqtAnd', 'cqtAll'];
export const AUDIO_RULES = CQT_RULES;
export const RULES = ['base', 'ring', 'half', 'half3', 'both', 'both3', ...WINDOW_RULES, ...PICK_RULES, ...CQT_RULES, 'vote'];
/* The rules replay-takes.mjs runs when no --rules is given (the window rules are many: change-window.mjs runs them). */
export const DEFAULT_RULES = ['base', 'first'];
function windowRule(rule){
  if (rule === 'same') return { cap: Infinity, pick: 'near', grid: 'all' };
  if (rule === 'first') return { cap: Infinity, pick: 'first', grid: 'all' };
  const m = /^(?:w(\d+))?(near|last|best)?(g0|gd)?$/.exec(rule);
  if (!m || (!m[1] && !m[2])) return null;
  return { cap: m[1] ? Number(m[1]) : Infinity, pick: m[2] || 'first', grid: m[3] || 'all' };
}

export function applyRule(src, rule, ratio){
  if (!RULES.includes(rule)) throw new Error('candidates: no rule "' + rule + '" (' + RULES.join(', ') + ')');
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates: expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  const ring = rule === 'ring' || rule === 'both' || rule === 'both3';
  const share = rule === 'half' || rule === 'both' || rule === 'half3' || rule === 'both3';
  const min = rule === 'half' || rule === 'both' ? 1 : 3;
  /* The strum ratios a take was graded with (1.4 / 1.7, 1.8 / 2.19, 2.2 / 2.67): [full, hf]. */
  if (ratio){
    const one = (name, v) => { const re = new RegExp('^const ' + name + '\\s*=\\s*[\\d.]+;', 'm'); if (!re.test(src)) throw new Error('candidates: no ' + name + ' in coach.js'); src = src.replace(re, `const ${name} = ${v};`); };
    one('CC_POWER_ONSET_RATIO', ratio[0]); one('CC_POWER_HF_RATIO', ratio[1]);
  }
  if (rule === 'base') return src;
  src = unFit(src);
  if (rule === 'vote') return src;
  if (CQT_RULES.includes(rule)) return applyCqt(src, rule);
  src = unTone(src);
  if (rule === 'spanTiming') return src;
  if (rule === 'nearest') return unSpan(src);
  if (rule === 'spanFarReads' || rule === 'spanReads'){
    if (src.indexOf('function ccSpanRule(') < 0) throw new Error('candidates: "' + rule + '" needs a site with the whole-span rule (coach-chords.js ccSpanRule, from 2026-11-14)');
    rep('  const won = group.find(g => g.c.result === null && reads(g.c));',
      `  const won = group.find(g => { if (g.c.result !== null) return false; const v = ccToneOk(g.c, readings); return ${rule === 'spanReads' ? 'v === true' : 'Math.abs(g.dev) > cc.beatMs * 0.5 ? v === true : v !== false'}; });`);
    return src;
  }
  if (rule === 'spanLate'){
    if (src.indexOf('function ccSpanRule(') < 0) throw new Error('candidates: "spanLate" needs a site with the whole-span rule (coach-chords.js ccSpanRule, from 2026-11-14)');
    rep('    if (c.result !== null || rel < c.beat * cc.beatMs - win || rel >= ccSpanHi(c)) return;', '    if (c.result !== null || rel < c.beat * cc.beatMs || rel >= ccSpanHi(c)) return;');
    return src;
  }
  /* A site from before the nearest-strum change (closed-loop.mjs --root=<an older checkout>) IS the first-strum rule: `first` leaves it as it
     is, so the "reproduced" line (replay-takes.mjs ownRule) still runs there. Any other window rule needs today's ccLoop. */
  if (rule === 'first' && src.indexOf('function ccHoldFinal(') < 0) return src;
  const W = windowRule(rule);
  if (W) return applyWindow(unSpan(src), W);
  if (src.indexOf('function ccHoldFinal(') >= 0) throw new Error(`candidates: "${rule}" was written for the first-strum ccLoop (before 2026-11-13) and is not ported to the nearest-strum one; run it with closed-loop.mjs --root=<a checkout from before that change>`);
  rep('const COACH_ONSET_REFRACT = 140;', `const CC_RING_ON = ${ring};
const CC_RING_FROM_MS = 100, CC_RING_TO_MS = 240, CC_RING_TO_BEAT = 0.45, CC_RING_PEAK_MS = 100;
const CC_RING_PEAK_FRAC = 0.25, CC_RING_BASE_RATIO = 1.3, CC_LOUDER_RATIO = 1.5;
const CC_POWER_TONE_SHARE = ${share ? 0.5 : 0}, CC_POWER_TONE_MIN = ${min};
const COACH_ONSET_REFRACT = 140;`);
  rep(`      const ch = cc.changes.find(c => c.result === null && !c.pend &&
        Math.abs(c.beat * cc.beatMs - rel) <= win);
      if (ch) ch.pend = { t: at, readings: [] };`,
  `      const ch = cc.changes.find(c => c.result === null && (!c.pend || CC_RING_ON && ccIsPower() && rms > c.pend.peak * CC_LOUDER_RATIO) &&
        Math.abs(c.beat * cc.beatMs - rel) <= win);
      if (ch) ch.pend = { t: at, readings: [], base: cc.smoothRms, peak: rms, late: Infinity, lateN: 0 };`);
  rep(`    const open = cc.changes.find(c => c.pend);
    if (open){
`, `    const open = cc.changes.find(c => c.pend);
    if (open){
      const age = now - open.pend.t;
      if (age <= CC_RING_PEAK_MS && rms > open.pend.peak) open.pend.peak = rms;
      if (age >= CC_RING_FROM_MS && age <= Math.min(CC_RING_TO_MS, cc.beatMs * CC_RING_TO_BEAT)){ if (rms < open.pend.late) open.pend.late = rms; open.pend.lateN++; }
`);
  rep(`function ccResolvePend(ch){
  const p = ch.pend;
  ch.pend = null;
`, `function ccRang(p){
  if (!p.lateN) return true;
  return p.late >= p.peak * CC_RING_PEAK_FRAC && p.late >= p.base * CC_RING_BASE_RATIO;
}
function ccResolvePend(ch){
  const p = ch.pend;
  ch.pend = null;
  if (CC_RING_ON && ccIsPower() && !ccRang(p)) return;
`);
  rep('  if (p.readings.length >= 3){\n    const want = cc.classes[ch.to];', '  if (p.readings.length >= (ccIsPower() ? CC_POWER_TONE_MIN : 3)){\n    const want = cc.classes[ch.to];');
  rep('    toneOk = anyNew > 0.15 && !(oldHits > newHits && oldHits / n > 0.15);', '    toneOk = (ccIsPower() && CC_POWER_TONE_SHARE ? anyNew >= CC_POWER_TONE_SHARE : anyNew > 0.15) && !(oldHits > newHits && oldHits / n > 0.15);');
  return src;
}

/* The whole-chord rules (CQT_RULES; header above): today's site, with the judge's text (cqt-judge.mjs JUDGE_SRC) and this glue put in front of
   ccSpanRule, the play loop's frame copied into a history after coachReadFrame, and ccSpanResolve asking ccCqtOk instead of ccToneOk. */
function applyCqt(src, rule){
  if (src.indexOf('function ccSpanRule(') < 0 || src.indexOf('function coachToneCredit(') < 0) throw new Error('candidates: "' + rule + '" needs a site with the whole-span rule and rule A (2026-11-18 or later)');
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates(${rule}): expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  rep('function ccSpanRule(){ return ccIsPower(); }', `${JUDGE_SRC}
const CC_CQT_MODE = '${rule}';
let ccCqtRing = null, ccCqtSr = 0, ccCqtEnd = -1, ccCqtMapT = 0, ccCqtCut = null, ccCqtMemo = null;
/* Every play frame (Power Chord Switch): the analyser's fresh samples into a 1.5 s history, by audio-clock sample. A gap longer than the
   analyser's buffer is silence; a clock that went back (a new game) starts the history again. */
function ccCqtCapture(){
  if (!ccIsPower() || !coachCtx || !coachFrameBuf) return;
  const sr = coachCtx.sampleRate, L = coachFrameBuf.length, R = Math.ceil(sr * 1.5), end = Math.round(coachCtx.currentTime * sr), at = s => ((s % R) + R) % R;
  if (!ccCqtRing || ccCqtSr !== sr || ccCqtEnd < 0 || end < ccCqtEnd || end - ccCqtEnd > R){ ccCqtRing = new Float32Array(R); ccCqtSr = sr; ccCqtEnd = end - L; ccCqtMemo = null; }
  for (let s = ccCqtEnd; s < end - L; s++) ccCqtRing[at(s)] = 0;
  for (let s = Math.max(ccCqtEnd, end - L); s < end; s++) ccCqtRing[at(s)] = coachFrameBuf[L - (end - s)];
  ccCqtEnd = end; ccCqtMapT = performance.now();
}
/* The strum's audio: 70 to 340 ms after its onset t (performance.now() time), never past what has arrived, and 10 ms short of the next onset
   when that onset is what finishes the check (ccSpanOnset sets ccCqtCut). */
function ccCqtSegment(t){
  if (!ccCqtRing) return null;
  const P = cqtParams(), sr = ccCqtSr, R = ccCqtRing.length, idx = ms => ccCqtEnd - Math.round((ccCqtMapT - ms) / 1000 * sr);
  const a = Math.max(idx(t + P.skipMs), ccCqtEnd - R + 1);
  let b = Math.min(idx(t + P.tailMs), ccCqtEnd);
  if (ccCqtCut != null) b = Math.min(b, idx(ccCqtCut - P.cutMs));
  const x = new Float32Array(Math.max(0, b - a));
  for (let s = a; s < b; s++) x[s - a] = ccCqtRing[((s % R) + R) % R];
  return { x, sr };
}
function ccCqtRoot(name){ const m = chordMidis(pwBaseName(name, cc.shapes)); return m.length ? Math.min.apply(null, m) % 12 : null; }
/* One strum's spectrum (once per strum, whatever the number of changes it is checked for), then the verdict for this change. */
function ccCqtJudge(c, t){
  const S = globalThis.__cqtStats || (globalThis.__cqtStats = { strums: 0, calls: [] });
  let first = false;
  if (!ccCqtMemo || ccCqtMemo.t !== t){
    const h0 = typeof __hrNow === 'function' ? __hrNow() : null, seg = ccCqtSegment(t), F = seg ? cqtFeatures(seg.x, seg.sr) : null;
    ccCqtMemo = { t, F, ms: h0 == null ? null : __hrNow() - h0, len: seg ? seg.x.length / seg.sr * 1000 : 0 };
    S.strums++; first = true;
  }
  const nw = ccCqtRoot(c.to), od = ccCqtRoot(c.from);
  const j = nw == null ? { v: null, why: 'shape' } : cqtVerdict(ccCqtMemo.F, nw, od == null ? -1 : od);
  return Object.assign({ ms: first ? ccCqtMemo.ms : null, len: ccCqtMemo.len }, j);
}
/* The chord check of one strum for one change under the rule (header of candidates.mjs). The judge runs for every strum (its stats need it);
   the vote is today's ccToneOk, rule A included. */
function ccCqtOk(c, readings, t){
  const v = ccToneOk(c, readings);
  if (!ccIsPower()) return v;
  const j = ccCqtJudge(c, t), few = readings.length < COACH_TONE_FEW;
  let out = v;
  if (j.v !== null){
    if (CC_CQT_MODE === 'cqt') out = few ? v : j.v;
    else if (CC_CQT_MODE === 'cqtAnd') out = v !== false && j.v ? v : false;
    else out = j.v;
  }
  globalThis.__cqtStats.calls.push({ n: readings.length, vote: v, v: j.v, why: j.why, ms: j.ms, len: Math.round(j.len), out });
  return out;
}
function ccSpanRule(){ return ccIsPower(); }`);
  rep(`  if (cc.phase === 'play'){
    const rms = coachReadFrame();
    if (cc.openCheck === true) ocCapture();`, `  if (cc.phase === 'play'){
    const rms = coachReadFrame();
    ccCqtCapture();
    if (cc.openCheck === true) ocCapture();`);
  rep(`  cc.changes.forEach(c => { if (c.pend) ccSpanResolve(c.pend.readings, at); });
  let readings = null;`, `  ccCqtCut = at;
  cc.changes.forEach(c => { if (c.pend) ccSpanResolve(c.pend.readings, at); });
  ccCqtCut = null;
  let readings = null;`);
  rep('  const won = group.find(g => g.c.result === null && reads(g.c));',
    '  const won = group.find(g => g.c.result === null && ccCqtOk(g.c, readings, g.t) !== false);');
  return src;
}

/* A site with Power Chord Switch's whole-strum check (coach-opencheck.js ocPowerOk, 2026-12-21) given back the vote: ccSetup leaves the check
   off for that game (ccSpanResolve then asks ccToneOk), and a take it saves carries no chordCheck. Change Up keeps its nine-chord check. A
   site without the check is returned as it is. */
export function unFit(src){
  if (src.indexOf('function ocPowerOk(') < 0) return src;
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates(unFit): expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  rep('\n  cc.openCheck = true;', '\n  if (!power) cc.openCheck = true;');
  rep("...(ccIsPower() && cc.openCheck === true ? { chordCheck: 'fit' } : {}),", '');
  return src;
}

/* A site with rule A (coach-core.js coachToneCredit, 2026-11-18) given back the chord check it had before: ccToneOk under 3 readings returns
   null again (passes on timing alone), Power Chord Switch reads with its two power gates only, and a take it saves carries no toneRule.
   Power Chord Switch and Change Up only (the Listening Coach and Note Runner are not candidates here). A site without rule A is returned
   as it is. */
export function unTone(src){
  if (src.indexOf('function coachToneCredit(') < 0) return src;
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates(unTone): expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  rep(`  const few = coachToneCredit(readings.map(pcOf), cc.classes[ch.to]);
  if (few !== null) return few;
`, '');
  rep('ccIsPower() ? RNW_POWER_CLARITY.concat([0.55]) : 0.55', 'ccIsPower() ? RNW_POWER_CLARITY : 0.55');
  rep("toneRule: 'pitch' },", 'toneRule: undefined },');
  return src;
}

/* A site with the whole-span rule (coach-chords.js ccSpanRule, 2026-11-14) turned back into the nearest-strum ccLoop Power Chord Switch had
   before: the rule is switched off, and ccLoop's pick and sweep lines are put back as they were, so applyWindow's lines below find their
   text. A site without the rule is returned as it is. */
function unSpan(src){
  if (src.indexOf('function ccSpanRule(') < 0) return src;
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates(unSpan): expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  rep('function ccSpanRule(){ return ccIsPower(); }', 'function ccSpanRule(){ return false; }');
  rep('      const ch = ccSpanRule() ? ccSpanOnset(at, rel, win) : cc.changes.find(c => {', '      const ch = cc.changes.find(c => {');
  rep(`    if (ccSpanRule()) ccSpanSweep(relNow);   // Power Chord Switch: a change ends with its span (ccSpanRule)
    else {
      if (cc.openCheck === true) ocLookAgain();   // a soft strum under a voice: a wrong verdict that is not sure looks again before it shows (coach-opencheck.js)
      cc.changes.forEach(c => {
        if (c.result === null && !c.pend && c.hold && !c.hold.look && relNow > c.beat * cc.beatMs + Math.min(c.win, Math.abs(c.hold.dev))) ccHoldFinal(c);
      });
      cc.changes.forEach((c, i) => {
        if (c.result === null && !c.pend && !c.hold && relNow > (c.beat + 0.85) * cc.beatMs){
          c.result = 'miss';
          ccChipRefresh(i);
        }
      });
    }
`, `    if (cc.openCheck === true) ocLookAgain();   // a soft strum under a voice: a wrong verdict that is not sure looks again before it shows (coach-opencheck.js)
    cc.changes.forEach(c => {
      if (c.result === null && !c.pend && c.hold && !c.hold.look && relNow > c.beat * cc.beatMs + Math.min(c.win, Math.abs(c.hold.dev))) ccHoldFinal(c);
    });
    cc.changes.forEach((c, i) => {
      if (c.result === null && !c.pend && !c.hold && relNow > (c.beat + 0.85) * cc.beatMs){
        c.result = 'miss';
        ccChipRefresh(i);
      }
    });
`);
  return src;
}

/* The window / pick rewrite (WINDOW_RULES above), on the nearest-strum ccLoop (2026-11-13). Every line is found by exact text, once (rep
   throws otherwise). Also records, for change-window.mjs only (no verdict reads them): every onset's offset on the site's grid (cc.__ons)
   and the offset of the onset that decided each change (decDev). */
function applyWindow(src, W){
  const rep = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`candidates: expected this line once in coach.js, found it ${n} times: ${a.slice(0, 90)}`); src = src.replace(a, () => b); };
  rep('const COACH_ONSET_REFRACT = 140;', `const CC_WIN_CAP = ${W.cap === Infinity ? 'Infinity' : W.cap}, CC_PICK = '${W.pick}', CC_GRID = '${W.grid}';
function ccWinTake(c, dev){
  if (CC_PICK === 'first') return !c.pend && !c.hold;
  if (CC_PICK === 'near') return (!c.pend || Math.abs(dev) < Math.abs(c.pend.dev)) && (!c.hold || Math.abs(dev) < Math.abs(c.hold.dev));
  return true;
}
function ccHoldUntil(c){ return CC_PICK === 'near' ? Math.min(c.win, Math.abs(c.hold.dev)) : c.win; }
function ccGridAll(){ return CC_GRID === 'all' || !ccIsPower(); }
function ccGridDecided(dev){
  if (CC_GRID === 'gd' && ccIsPower() && dev != null && Math.abs(dev) < cc.beatMs * 0.5) cc.gridOffset += Math.max(-CC_GRID_STEP_CAP_MS, Math.min(CC_GRID_STEP_CAP_MS, dev * 0.25));
}
const COACH_ONSET_REFRACT = 140;`);
  rep('      const beatIdx = Math.round(rel / cc.beatMs);', '      (cc.__ons || (cc.__ons = [])).push(rel);\n      const beatIdx = Math.round(rel / cc.beatMs);');
  rep('      if (Math.abs(dev) < cc.beatMs * 0.5) cc.gridOffset += Math.max(-CC_GRID_STEP_CAP_MS, Math.min(CC_GRID_STEP_CAP_MS, dev * 0.25));',
    '      if (ccGridAll() && Math.abs(dev) < cc.beatMs * 0.5) cc.gridOffset += Math.max(-CC_GRID_STEP_CAP_MS, Math.min(CC_GRID_STEP_CAP_MS, dev * 0.25));');
  rep('      const win = Math.min(cc.beatMs * cc.bpc * 0.5, Math.max(220, cc.beatMs * 0.5));', '      const win = Math.min(cc.beatMs * cc.bpc * 0.5, Math.max(220, cc.beatMs * 0.5), CC_WIN_CAP);');
  rep(`      const ch = cc.changes.find(c => {
        const d = Math.abs(rel - c.beat * cc.beatMs);
        return c.result === null && d <= win && (!c.pend || d < Math.abs(c.pend.dev)) && (!c.hold || d < Math.abs(c.hold.dev));
      });
      if (ch){
        if (ch.pend) ccResolvePend(ch);
        ch.win = win;
        ch.pend = { t: at, readings: [], dev: rel - ch.beat * cc.beatMs };`, `      const ch = cc.changes.find(c => c.result === null && ccWinTake(c, rel - c.beat * cc.beatMs) &&
        Math.abs(c.beat * cc.beatMs - rel) <= win);
      if (ch){
        if (ch.pend) ccResolvePend(ch);
        if (ch.result === null){ ch.win = win; ch.pend = { t: at, readings: [], dev: rel - ch.beat * cc.beatMs }; }`);
  rep(`  const h = { v: toneOk === false ? 'off' : 'ok', readings: ch.readings, dev: p.dev };
  if (cc.openCheck === true) h.oc = oc || { heard: null, fit: null, vote: true };   // vote: the new check had no sound to judge, so today's vote decided
  if (!ch.hold || Math.abs(h.dev) < Math.abs(ch.hold.dev)) ch.hold = h;
}`, `  const v = toneOk === false ? 'off' : 'ok';
  if (CC_PICK === 'first' || CC_PICK === 'best' && v === 'ok'){ ch.hold = null; ch.decDev = p.dev; ch.result = v; ccGridDecided(p.dev); ccChipRefresh(cc.changes.indexOf(ch)); return; }
  const h = { v, readings: ch.readings, dev: p.dev };
  if (cc.openCheck === true) h.oc = oc || { heard: null, fit: null, vote: true };
  if (CC_PICK === 'best'){ if (!ch.hold) ch.hold = h; return; }
  if (CC_PICK === 'near'){ if (!ch.hold || Math.abs(h.dev) < Math.abs(ch.hold.dev)) ch.hold = h; return; }
  ch.hold = h;
}`);
  rep(`  c.result = h.v;
  c.readings = h.readings;
`, `  c.result = h.v;
  c.readings = h.readings;
  c.decDev = h.dev;
  ccGridDecided(h.dev);
`);
  rep('      if (c.result === null && !c.pend && c.hold && !c.hold.look && relNow > c.beat * cc.beatMs + Math.min(c.win, Math.abs(c.hold.dev))) ccHoldFinal(c);',
    '      if (c.result === null && !c.pend && c.hold && !c.hold.look && relNow > c.beat * cc.beatMs + ccHoldUntil(c)) ccHoldFinal(c);');
  return src;
}
