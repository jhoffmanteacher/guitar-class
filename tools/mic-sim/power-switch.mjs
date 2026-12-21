/* Power Chord Switch (Change Up's engine on the three-finger power chords),
   2026-10-30. Drives the REAL coachReadFrame / coachDetectPitch /
   coachPitchReadings / coachSmooth / ccResolvePend through a copy of ccLoop's
   onset-and-readings logic, against one synthetic change in a quiet room:
   the old power chord strummed a beat earlier and still ringing, then
     change  the NEW chord strummed on the beat (a real change),
     held    the OLD chord strummed again (the student never moved: should NOT pass),
     sharp   the new chord one fret high (close but wrong: should NOT pass).
   Every ordered pair of adjacent chords in CC_POWER_PROGRESSIONS is tried.

   usage: node power-switch.mjs <coach.js> [trials=12] [--harm=std|mid|weak]
          [--clarity=<json>]    (compare only this gate; default compares 0.55 with the live power list, RNW_POWER_CLARITY then 0.55)
   THE VOTE ONLY (ccToneOk): since 2026-12-21 the game compares the whole strum instead (coach-opencheck.js ocPowerOk, measured by
   closed-loop.mjs) and asks the vote when it had no sound. Verdicts of the vote: ok·tone = 3+ readings and they fit the
   new chord; ok·timing = 1 or 2 readings, at least half the new chord's
   notes (rule A, coachToneCredit, 2026-11-18; the label is older: before
   rule A every strum under 3 readings passed on timing alone); off = "on time but sounded messy"; miss = no
   strum detected on the beat. Synthetic audio only — NOT a guitar through a
   Chromebook mic; check against the console's Mic recordings before tuning. */
import fs from 'fs';
import { extract } from './extract.mjs'; import { readScriptArg } from '../site-src.mjs';

const SR = 48000, LAT = 50, GAIN = 3;
const args = process.argv.slice(2);
const file = args[0];
const TRIALS = +(args.find(a => /^\d+$/.test(a)) || 12);
const opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const HARMS = { std: [1, 0.5, 0.25], mid: [0.6, 1, 0.5], weak: [0.3, 1, 0.5] };
const HARM = HARMS[opt('harm') || 'std'];
if (!file || !HARM){ console.error('usage: node power-switch.mjs <coach.js> [trials] [--harm=std|mid|weak] [--clarity=json]'); process.exit(2); }

const src = readScriptArg(file);
const constLine = n => { const m = src.match(new RegExp('^const ' + n + '\\s*=\\s*([^;]+);', 'm')); return m ? `const ${n} = ${m[1]};` : ''; };
const consts = ['COACH_LVL_WIN', 'COACH_LVL_HOP', 'COACH_CATCHUP_MAX_MS', 'COACH_ATTACK_SKIP', 'COACH_ONSET_REFRACT', 'COACH_EVENT_TAIL',
  'CHK_ONSET_FLOOR', 'CHK_ONSET_RATIO', 'CHK_HF_FLOOR', 'CHK_HF_RATIO', 'COACH_STANDOUT', 'COACH_PITCH_GATE',
  'COACH_STANDOUT_TARGET', 'RNW_POWER_CLARITY', 'CC_POWER_ONSET_RATIO', 'CC_POWER_HF_RATIO', 'COACH_TONE_FEW'].map(constLine).join('\n');
/* ccToneOk: the chord check ccResolvePend calls since 2026-11-14 (older coach.js files have it inline). This tool measures one strum per change, so
   the whole-span rule is off here (ccSpanRule false): the chord check is what it measures. */
/* coachToneCredit: rule A's few-readings check ccToneOk calls since 2026-11-18 (older files have none). */
const fns = ['coachReadFrame', 'coachDetectPitch', 'coachPitchReadings', 'coachSmooth', 'ccResolvePend', 'ccToneOk', 'coachToneCredit'].filter(n => (n !== 'ccToneOk' && n !== 'coachToneCredit') || new RegExp('\\nfunction ' + n + '\\(').test(src)).map(n => extract(src, n)).join('\n') +
  '\nfunction ccSpanRule(){ return false; }';
const POWER_GATE = opt('clarity') ? JSON.parse(opt('clarity')) : null;
const loopsJson = src.match(/const CC_POWER_PROGRESSIONS = (\[[\s\S]*?\n\]);/);
if (!loopsJson) { console.error('no CC_POWER_PROGRESSIONS in ' + file); process.exit(2); }
const LOOPS = new Function(constLine('PW_A5_OPEN') + '\nreturn ' + loopsJson[1])();   // the song loops name the open-A5 shape (added with the Songs column)

const body = `let micRec=null,coachHfRms=0,coachBgRms=0,coachBgPrev=0,coachOnsetAt=0,coachReadCtx=null,coachReadCtxT=0,coachYinD=null,coachSmoothA=0.18;
const tunerMedian=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)];};
${consts}
const POW_RATIO = typeof CC_POWER_ONSET_RATIO !== 'undefined' ? CC_POWER_ONSET_RATIO : CHK_ONSET_RATIO;
const POW_HFRATIO = typeof CC_POWER_HF_RATIO !== 'undefined' ? CC_POWER_HF_RATIO : CHK_HF_RATIO;
const cc = { classes: {}, changes: [] };
function ccChipRefresh(){}
${fns}
return { read: coachReadFrame, smooth: coachSmooth, readings: coachPitchReadings, resolve: ccResolvePend, cc, hf: () => coachHfRms, onsetAt: () => coachOnsetAt,
  K: { TAIL: COACH_EVENT_TAIL, SKIP: COACH_ATTACK_SKIP, REFRACT: COACH_ONSET_REFRACT, FLOOR: CHK_ONSET_FLOOR, RATIO: CHK_ONSET_RATIO, HFFLOOR: CHK_HF_FLOOR, HFRATIO: CHK_HF_RATIO, PRATIO: POW_RATIO, PHFRATIO: POW_HFRATIO, GATE: COACH_PITCH_GATE, POWER: RNW_POWER_CLARITY } };`;
const factory = new Function('coachAnalyser', 'coachCtx', 'coachFrameBuf', 'coachUpdateMicLevel', 'performance', body);

function rnd(seed){ return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; }
function addNote(buf, startS, midi, amp, harm, tau){
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const k = Math.exp(-1 / (tau * SR));
  harm.forEach((a, h) => {
    const w = 2 * Math.PI * f * (h + 1) / SR; let e = amp * a;
    for (let i = startS; i < buf.length; i++){ buf[i] += e * Math.sin(w * (i - startS) + h); e *= k; }
  });
}
// Root midi of each three-finger shape (low E = 40, A string = 45); the shape is root, +7, +12.
const ROOT = { F5: 41, G5: 43, A5: 45, B5: 47, C5: 48, D5: 50 };
const pcs = n => [ROOT[n], ROOT[n] + 7, ROOT[n] + 12].map(m => m % 12);
const strum = (buf, startS, root, harm) => [0, 7, 12].forEach((off, i) => addNote(buf, startS + Math.floor(i * 0.035 * SR), root + off, 0.16 * GAIN, harm, 0.8));

function trial(from, to, scenario, seed, gate, isPower){
  const r = rnd(seed);
  let vnow = 800;
  const wave = new Float32Array(Math.floor(3.4 * SR));
  strum(wave, 0, ROOT[from], HARM);                                   // the beat before: the old chord, still ringing
  const second = scenario === 'held' ? ROOT[from] : scenario === 'sharp' ? ROOT[to] + 1 : ROOT[to];
  strum(wave, Math.floor(1.0 * SR), second, HARM);                    // the graded beat, one second later (60 BPM)
  for (const t0 of [0, 1.0]) for (let i = 0; i < 288; i++) wave[Math.floor(t0 * SR) + i] += (r() - 0.5) * 3 * 0.16 * GAIN * (1 - i / 288);   // pick scrape
  const s0 = Math.floor(1.0 * SR);                                    // wave sample 0 is heard at vnow = 1000 ms
  const ctx = { sampleRate: SR, get currentTime(){ return vnow / 1000; } };
  const an = { getFloatTimeDomainData(b){
    const endS = Math.floor((vnow - LAT) / 1000 * SR), st = endS - b.length;
    for (let i = 0; i < b.length; i++){ const s = st + i; b[i] = (r() - 0.5) * 0.004 * GAIN + (s >= s0 && s - s0 < wave.length ? wave[s - s0] : 0); }
  } };
  const F = factory(an, ctx, new Float32Array(4096), () => {}, { now: () => vnow });
  const K = F.K, cc = F.cc;
  cc.classes[from] = pcs(from); cc.classes[to] = pcs(to);
  cc.smoothRms = 0; cc.smoothHf = 0;
  const ch = { from, to, result: null, pend: null };
  cc.changes = [ch];
  let lastOnsetT = -1e9, lastPitchT = 0, nReadings = null;
  const clar = gate;
  while (vnow < 4200){
    vnow += 50 * (0.7 + r() * 0.6);
    const rms = F.read(), now = vnow, hf = F.hf(), at = F.onsetAt();
    const onsetRatio = isPower ? K.PRATIO : K.RATIO, hfRatio = isPower ? K.PHFRATIO : K.HFRATIO;   // ccLoop: Power Chord Switch has its own
    if ((rms > K.FLOOR && rms > cc.smoothRms * onsetRatio || hf > K.HFFLOOR && hf > cc.smoothHf * hfRatio) && at - lastOnsetT > K.REFRACT){
      lastOnsetT = at;
      if (at - LAT > 1900 && !ch.pend && ch.result === null) ch.pend = { t: at, readings: [] };   // only the graded beat counts
    }
    F.smooth(cc, rms, hf);
    if (ch.pend){
      if (rms > K.GATE * 0.5){
        const p = ch.pend;
        F.readings(lastPitchT, p.t + K.SKIP, clar).forEach(x => { lastPitchT = x.t; if (x.midi != null && x.t - p.t <= K.TAIL) p.readings.push(x.midi); });
      }
      if (now - ch.pend.t > K.TAIL){ nReadings = ch.pend.readings.length; F.resolve(ch); break; }
    }
  }
  // since the nearest-strum rule (2026-11-13) ccResolvePend HOLDS its verdict (ccHoldFinal shows it later): this one change's verdict is the held one
  if (ch.result === null && ch.hold) ch.result = ch.hold.v;
  if (ch.result === null) return 'miss';
  return ch.result === 'off' ? 'off' : (nReadings >= 3 ? 'ok·tone' : 'ok·timing');
}

// Pairs only: a song entry (group "song", 2026-11-02) is a 22- or 12-chord walk with shapes this simulator has no roots for (E5, the open A5).
const PAIRS = [...new Set(LOOPS.filter(l => l.group !== "song").flatMap(l => l.chords.map((c, i) => c + '>' + l.chords[(i + 1) % l.chords.length])))].map(s => s.split('>'));
const POWER_RAW = new Function('return ' + (constLine('RNW_POWER_CLARITY').replace(/^const \w+ = |;$/g, '') || '0.55'))();
// [name, gate, isPower]: Change Up grades with the shared strum ratios, Power Chord Switch with CC_POWER_* (when coach.js has them)
// the live game reads Power Chord Switch with RNW_POWER_CLARITY and then 0.55 (coach-chords.js ccLoop, RNW_POWER_CLARITY.concat([0.55]))
const POWER_LIVE = Array.isArray(POWER_RAW) ? POWER_RAW.concat([0.55]) : POWER_RAW;
const GATES = POWER_GATE ? [['custom ' + JSON.stringify(POWER_GATE), POWER_GATE, true]] : [['0.55 (Change Up)', 0.55, false], ['Power Chord Switch ' + JSON.stringify(POWER_LIVE), POWER_LIVE, true]];
console.log(`${file} · ${PAIRS.length} adjacent chord pairs · harmonics ${opt('harm') || 'std'} · ${TRIALS} trials each`);
const WANT = { change: 'should pass', held: 'should FAIL (never moved)', sharp: 'should FAIL (one fret off)' };
for (const [gname, gate, isPower] of GATES){
  console.log(`\n── gate ${gname}`);
  for (const scenario of ['change', 'held', 'sharp']){
    const tally = { 'ok·tone': 0, 'ok·timing': 0, off: 0, miss: 0 };
    /* Per pair, the verdict that is WRONG for this scenario: a false "messy"
       on a real change, a false pass on a held or sharp chord. */
    const pairOff = {};
    for (const [a, b] of PAIRS) for (let s = 1; s <= TRIALS; s++){
      const v = trial(a, b, scenario, s * 7919 + a.charCodeAt(0) * 31 + b.charCodeAt(0), gate, isPower);
      tally[v]++;
      if (scenario === 'change' ? v === 'off' : (v === 'ok·tone' || v === 'ok·timing')) pairOff[a + '→' + b] = (pairOff[a + '→' + b] || 0) + 1;
    }
    const n = PAIRS.length * TRIALS, pct = k => String(Math.round(100 * tally[k] / n)).padStart(3) + '%';
    const passed = tally['ok·tone'] + tally['ok·timing'];
    console.log(`${scenario.padEnd(7)} ${WANT[scenario].padEnd(26)} credited ${String(Math.round(100 * passed / n)).padStart(3)}%  = tone ${pct('ok·tone')} + timing-only ${pct('ok·timing')}   |  off ${pct('off')}  miss ${pct('miss')}`);
    const worst = Object.entries(pairOff).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(100 * v / TRIALS)}%`).join(', ');
    if (worst) console.log(`        worst pairs, ${scenario === 'change' ? 'false "messy"' : 'false pass'}: ${worst}`);
  }
}
