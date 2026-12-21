/* CHANGE UP: STRONGER CHORD CHECKS, COMPARED OFF THE SITE (2026-12-18). Jonathan's thirteen quiet-room takes (cu-takes.mjs) showed
   today's check (coach-chords.js ccToneOk) lets most wrong chords through. MEASUREMENT ONLY: nothing on the site uses this file.

     node tools/mic-sim/cu-chord-checks.mjs [folder] [--json=<file>]
     node tools/mic-sim/cu-chord-checks.mjs <folder> --fixed     three lines for take-report.mjs: today's check and the nine-chord one, nothing tuned

   HOW. Each take is replayed through the real ccLoop (cu-takes.mjs replay), which picks the strum that decides each change. Which strum
   that is does not depend on any chord verdict (nearest wins), so every check below judges the same strums, on the same processed sound
   the site reads, 70 to 340 ms after the strum (the time today's check has).

   THE SOUND'S PICTURE (picture()): cqt-judge.mjs's spectral peaks pooled into semitones, MIDI 36 to 88. A chord's TEMPLATE is every
   note of its shape (CHORD_DIAGRAMS) with its first 8 harmonics; the FIT is the cosine between the two. The checks:
     today     coach-chords.js ccToneOk as it is: a vote over 3 to 7 single-pitch readings
     loop      expected notes (Ramy's idea): the new chord must fit at least as well as every other chord of the loop, less a margin
     open      the same, against all nine open chords the game knows (CC_RANDOM_POOL), not only the loop's
     steady    `loop`, but on three overlapping parts of the strum: the new chord must win at least two of the three
     loop+today, open+today    both must say right
   THE MARGIN is the only number tuned. It is never scored on the take it was set on: for each take it is the strictest margin that keeps
   at least 90% of the right chords of the OTHER takes ("leave one take out").

   THE SECOND TEST, chords outside the loop: the takes hold only wrong chords of the same loop, which flatters a check that compares only
   those. So each strum of a right take is also asked "is this chord Y?" for every other open chord Y: the same real sound, a wrong answer
   known for certain. No old chord is kept in that test.

   MARGIN 0 (`loop, plain` and `open, plain`) has no tuned number at all: the new chord must simply fit best.

   HARDER SOUND: the same strums changed before the check hears them (the strum itself is still the one the game picked): the guitar out
   of tune, every string alike, by 20 to 40 cents; nothing under 200 Hz (a thin mic); steady hiss 20 or 10 dB under the strum; another
   take's guitar at half its level underneath. NO CHORD AT ALL: hiss alone (voices and
   taps are not tested here). */
import { writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadTakes, replay, midisOf, answerFor } from './cu-takes.mjs';
import { cqtParams, cqtFeatures } from './cqt-judge.mjs';
import { biquad } from './student.mjs';

const args = process.argv.slice(2), opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
let folder = args.find(a => !a.startsWith('--'));
if (!folder) folder = join(dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()), 'Claude outputs', 'takes-anon');
if (!existsSync(folder)){ console.error('cu-chord-checks: no such folder'); process.exit(2); }

const POOL = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F'], P = cqtParams(), NB = P.hi - P.lo + 1;
const tplMemo = {};
function template(name){
  if (tplMemo[name]) return tplMemo[name];
  const T = new Float64Array(NB);
  for (const m of midisOf(name)) P.harm.forEach((w, h) => {
    const p = m + 12 * Math.log2(h + 1), b = Math.round(p) - P.lo;
    if (b < 0 || b >= NB) return;
    const v = w * (440 * Math.pow(2, (p - 69) / 12) < P.lowHz ? P.lowW : 1);
    if (v > T[b]) T[b] = v;
  });
  return (tplMemo[name] = { T, norm: Math.hypot(...T) });
}
const cut = (c, a, b) => c.proc.subarray(Math.max(0, c.sample + Math.round(a / 1000 * c.rate)), Math.max(0, c.sample + Math.round(b / 1000 * c.rate)));
function fits(x, rate){
  const F = cqtFeatures(x, rate), out = {};
  for (const n of POOL){ const t = template(n); let d = 0; if (F && F.norm > 0) for (let i = 0; i < NB; i++) d += F.bins[i] * t.T[i]; out[n] = F && F.norm > 0 ? d / (F.norm * t.norm) : 0; }
  return out;
}
/* how far the chord `to` is ahead of the best of the others (below 0: something else fits better) */
const lead = (f, to, others) => f[to] - Math.max(...others.filter(n => n !== to).map(n => f[n]));

const takes = loadTakes(resolve(folder)), strums = [];
for (const tk of takes){
  const last = new Map();
  const got = replay(tk, 0, false, c => { const h = last.get(c.e); if (!h || Math.abs(c.dev) < Math.abs(h.dev)) last.set(c.e, c); }, false);   // false: today's check, also on a take the new one judged
  const site = args.includes('--fixed') ? replay(tk, 0, false, null, true) : null;   // the game's own coach-opencheck.js on the same take
  tk.d.expected.forEach((e, i) => {
    const c = last.get(e);
    const ans = answerFor(tk.d.answerKey, tk.loop, e.from, e.to);
    const row = { take: tk.id, kind: tk.d.answerKey, loop: tk.loop, from: e.from, to: e.to, played: ans.played, right: ans.truth === 'right', cls: ans.cls || null, live: e.verdict === 'ok', today: !!got[i] && got[i].verdict === 'ok', dev: c ? c.dev : null, site: !!site && !!site[i] && site[i].verdict === 'ok' };
    if (c) row.c = { proc: c.proc, sample: c.sample, rate: c.rate };
    if (c){ row.f = fits(cut(c, 70, 340), c.rate); row.parts = [[70, 210], [135, 275], [200, 340]].map(([a, b]) => fits(cut(c, a, b), c.rate)); }
    strums.push(row);
  });
}
const heard = strums.filter(s => s.f);
const SCORE = {
  loop: (s, to, loop) => lead(s.f, to, loop),
  open: (s, to) => lead(s.f, to, POOL),
  steady: (s, to, loop) => s.parts.map(f => lead(f, to, loop)).sort((a, b) => a - b)[1]
};
if (args.includes('--fixed')){
  const R = heard.filter(s => s.right), W = heard.filter(s => !s.right);
  const say = (name, ok) => console.log(`  ${name}: right chords said right ${R.filter(ok).length} of ${R.length}, wrong chords caught ${W.filter(s => !ok(s)).length} of ${W.length}`);
  console.log('Chord checks on the same strums:');
  say('the old vote (replayed; students had it until 2026-12-21)', s => s.today); say('the new nine-chord check (coach-opencheck.js, replayed)', s => s.site);
  process.exit(0);
}
const KEEP = 0.9;
function marginFor(rows, score){
  const a = rows.filter(s => s.right).map(s => score(s, s.to, s.loop)).sort((x, y) => x - y);
  return a[Math.floor(a.length * (1 - KEEP))];
}
const pct = (a, n) => `${String(a).padStart(3)} of ${String(n).padStart(3)} (${n ? Math.round(100 * a / n) : '-'}%)`;
const report = {};
function line(name, ok){
  const R = strums.filter(s => s.right), W = strums.filter(s => !s.right), N = W.filter(s => s.cls !== 'design');
  const r = { right: R.filter(ok).length, rightN: R.length, caught: W.filter(s => !ok(s)).length, wrongN: W.length, caughtNoDesign: N.filter(s => !ok(s)).length, noDesignN: N.length };
  report[name] = r;
  console.log(`   ${name.padEnd(12)} right chords said right ${pct(r.right, r.rightN)}   wrong chords caught ${pct(r.caught, r.wrongN)}   without the by-design ones ${pct(r.caughtNoDesign, r.noDesignN)}`);
}
console.log(`cu-chord-checks: ${takes.length} takes, ${strums.length} changes, ${heard.length} with a strum to judge`);
{ const nine = takes.filter(t => t.d.chordCheck === 'nine').length; if (nine && nine < takes.length) console.log(`MIXED: ${nine} take(s) judged live by the new check: the live game row adds both kinds.`); }
console.log('\n== ONE STRUM, EVERY CHECK (margins set on the other takes, keeping 90% of their right chords)');
line('live game', s => s.live);
line('today', s => s.today);
const ok = {};
for (const k of Object.keys(SCORE)){
  const m = {}; takes.forEach(t => { m[t.id] = marginFor(heard.filter(s => s.take !== t.id), SCORE[k]); });
  ok[k] = s => !!s.f && SCORE[k](s, s.to, s.loop) >= m[s.take];
  line(k, ok[k]);
  report[k].margins = Object.values(m);
}
ok.loop0 = s => !!s.f && SCORE.loop(s, s.to, s.loop) >= 0; ok.open0 = s => !!s.f && SCORE.open(s, s.to) >= 0;
line('loop, plain', ok.loop0);
line('open, plain', ok.open0);
/* plus a floor: the new chord must really be there (cqt-judge.mjs's own 0.40, set on 2026-12-14), so hiss is not "the best of nine" */
ok.loopF = s => ok.loop0(s) && s.f[s.to] >= P.fitTrue; ok.openF = s => ok.open0(s) && s.f[s.to] >= P.fitTrue;
line('loop, floor', ok.loopF);
line('open, floor', ok.openF);
line('loop+today', s => ok.loop(s) && s.today);
line('open+today', s => ok.open(s) && s.today);
console.log('   margins: ' + Object.keys(SCORE).map(k => `${k} ${Math.min(...report[k].margins).toFixed(3)} to ${Math.max(...report[k].margins).toFixed(3)}`).join(', '));
console.log('\n== CATCH RATE AT OTHER BARS (all takes together, so a little kind): right chords kept -> wrong chords caught');
for (const k of Object.keys(SCORE)){
  const a = heard.filter(s => s.right).map(s => SCORE[k](s, s.to, s.loop)).sort((x, y) => x - y), W = heard.filter(s => !s.right);
  console.log(`   ${k.padEnd(8)}` + [0.98, 0.95, 0.9, 0.85, 0.8].map(q => { const m = a[Math.floor(a.length * (1 - q))]; return ` ${Math.round(q * 100)}% -> ${Math.round(100 * W.filter(s => SCORE[k](s, s.to, s.loop) < m).length / W.length)}%`; }).join('  '));
}
console.log('\n== WHICH CHORD FITS BEST (the loop\'s four): does the sound agree with what the row asked him to play?');
for (const kind of ['right', 'soft', 'allSix', 'ahead', 'behind']){
  const a = heard.filter(s => s.kind === kind), best = s => s.loop.slice().sort((x, y) => s.f[y] - s.f[x])[0];
  console.log(`   ${kind.padEnd(7)} the asked chord ${pct(a.filter(s => best(s) === s.played).length, a.length)}` + (kind === 'ahead' || kind === 'behind' ? `   the chord due instead ${a.filter(s => best(s) === s.to).length}` : ''));
}
console.log('\n== OUTSIDE THE LOOP: strums of the right takes, asked whether they are another open chord');
for (const k of ['loop', 'open']){
  const m = marginFor(heard, SCORE[k]); let n = 0, c = 0;
  for (const s of heard.filter(x => x.right)) for (const y of POOL.filter(q => q !== s.to)){
    /* the loop the game would have had with Y due: Y in the place of the chord played */
    const loop = s.loop.filter(q => q !== s.to).concat(y); n++;
    if (SCORE[k](s, y, [...new Set(loop)]) < m) c++;
  }
  let c0 = 0; for (const s of heard.filter(x => x.right)) for (const y of POOL.filter(q => q !== s.to)) if (SCORE[k](s, y, [...new Set(s.loop.filter(q => q !== s.to).concat(y))]) < 0) c0++;
  console.log(`   ${k.padEnd(8)} caught ${pct(c, n)}, plain ${pct(c0, n)}`);
  report[k].outside = [c, n];
}
console.log('\n== WRONG CHORDS, PER MISTAKE: caught by the live game / loop / open');
const by = {};
strums.filter(s => !s.right).forEach(s => { const k = `${s.from}>${s.to} playing ${s.played}`; (by[k] = by[k] || []).push(s); });
Object.entries(by).sort((a, b) => a[1].filter(s => !s.live).length / a[1].length - b[1].filter(s => !s.live).length / b[1].length)
  .forEach(([k, a]) => console.log(`   ${k.padEnd(22)} ${a[0].cls.padEnd(7)} of ${a.length}:  ${a.filter(s => !s.live).length}  ${a.filter(s => !ok.loop(s)).length}  ${a.filter(s => !ok.open(s)).length}`));
console.log('\n== RIGHT CHORDS CALLED WRONG, PER CHANGE: live / loop / open');
const rt = {};
strums.filter(s => s.right).forEach(s => { const k = `${s.from}>${s.to}`; (rt[k] = rt[k] || []).push(s); });
Object.entries(rt).forEach(([k, a]) => console.log(`   ${k.padEnd(8)} of ${String(a.length).padStart(2)}:  ${a.filter(s => !s.live).length}  ${a.filter(s => !ok.loop(s)).length}  ${a.filter(s => !ok.open(s)).length}`));
console.log('\n== HARDER SOUND (plain checks): right chords said right / wrong chords caught');
let seed = 5; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const rms = x => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const detune = cents => s => { const k = Math.pow(2, cents / 1200), o = s.c, n = Math.floor(0.27 * o.rate), a = o.sample + 0.07 * o.rate, y = new Float32Array(n); for (let i = 0; i < n; i++){ const q = a + i * k, j = Math.floor(q); y[i] = o.proc[j] + (o.proc[j + 1] - o.proc[j]) * (q - j); } return y; };
const clean = s => Float32Array.from(cut(s.c, 70, 340));
const hiss = db => s => { const x = clean(s), g = rms(x) * Math.pow(10, -db / 20) * Math.sqrt(3); return x.map(v => v + rnd() * g); };
const thin = s => { const o = s.c, hp = biquad('highpass', 200, 0.7, o.rate), a = o.sample - Math.round(0.1 * o.rate), x = o.proc.subarray(Math.max(0, a), o.sample + Math.round(0.34 * o.rate)).map(v => hp(v)); return x.slice(Math.round(0.17 * o.rate)); };
const under = s => { const x = clean(s), t = heard[(heard.indexOf(s) + 29) % heard.length], y = clean(t), g = 0.5 * rms(x) / rms(y); return x.map((v, i) => v + g * (y[i] || 0)); };
for (const [name, f] of [['as recorded', clean], ['20 cents sharp', detune(20)], ['20 cents flat', detune(-20)], ['30 cents sharp', detune(30)], ['30 cents flat', detune(-30)], ['40 cents sharp', detune(40)], ['40 cents flat', detune(-40)], ['nothing under 200 Hz', thin], ['hiss 20 dB under', hiss(20)], ['hiss 10 dB under', hiss(10)], ['another guitar at half', under]]){
  const z = heard.map(s => ({ s, f: fits(f(s), s.c.rate) })), R = z.filter(q => q.s.right), W = z.filter(q => !q.s.right), g = (a, v, pool) => a.filter(q => (lead(q.f, q.s.to, pool || q.s.loop) >= 0) === v).length;
  console.log(`   ${name.padEnd(24)} loop ${pct(g(R, true), R.length)} / ${pct(g(W, false), W.length)}    open ${pct(g(R, true, POOL), R.length)} / ${pct(g(W, false, POOL), W.length)}`);
}
{ const n = 900, hit = { loop: 0, open: 0, fit: [] }; for (let k = 0; k < n; k++){ const x = new Float32Array(Math.floor(0.27 * 48000)).map(() => rnd() * 0.05), f = fits(x, 48000), to = ['G', 'D', 'Em', 'C'][k % 4]; if (lead(f, to, ['G', 'D', 'Em', 'C']) >= 0) hit.loop++; if (lead(f, to, POOL) >= 0) hit.open++; if (lead(f, to, POOL) >= 0 && f[to] >= P.fitTrue) hit.floor = (hit.floor || 0) + 1; hit.fit.push(Math.max(...POOL.map(q => f[q]))); }
  hit.fit.sort((a, b) => a - b); const own = heard.map(s => s.f[s.played]).sort((a, b) => a - b);
  console.log(`   hiss alone called the right chord: loop ${pct(hit.loop, n)}, open ${pct(hit.open, n)}, open with the floor ${pct(hit.floor || 0, n)}; its best fit (middle, highest) ${hit.fit[n >> 1].toFixed(2)}, ${hit.fit[n - 1].toFixed(2)}; a real strum's fit to its own chord (lowest, middle) ${own[0].toFixed(2)}, ${own[own.length >> 1].toFixed(2)}`); }
console.log('\n== WHAT THE PLAIN CHECKS STILL GET WRONG');
heard.filter(s => ok.loop0(s) !== s.right || ok.open0(s) !== s.right).forEach(s => console.log(`   ${s.take} ${s.kind} ${s.from}>${s.to} played ${s.played}, strum ${Math.round(s.dev)} ms off: loop ${ok.loop0(s) === s.right ? 'ok' : 'WRONG'}, open ${ok.open0(s) === s.right ? 'ok' : 'WRONG'}; fits ${POOL.slice().sort((a, b) => s.f[b] - s.f[a]).slice(0, 3).map(n => n + ' ' + s.f[n].toFixed(2)).join(', ')}`));
if (opt('json')) writeFileSync(opt('json'), JSON.stringify({ report, strums: strums.map(s => Object.assign({}, s, { c: undefined })) }, null, 1));
