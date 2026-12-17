#!/usr/bin/env node
/* lead-sound-proof.mjs — a lead note's technique SOUNDS (LEAD SOUNDS in app/audio-ui.js; WORK-ORDER-solos.md S2).
   Loads app/audio-ui.js alone in headless Chrome, points getAudioCtx() at an OfflineAudioContext, plays each case
   through playNoteShaped() with the site's recorded guitar notes, and measures the pitch of the rendered audio every
   5 ms (autocorrelation). Each case (one at half speed) is held to the curve leadPitchPlan() promises: start pitch, end pitch and the time
   the target is reached, within 10 cents and 30 ms. A hammer-on's attack is compared with a picked note's.

     node tools/lead-sound-proof.mjs                checks (about 15 s)
     node tools/lead-sound-proof.mjs --mp3 <file>   also one mp3 of every case in order (needs ffmpeg)

   Exit 0 all pass, 1 a check failed, 2 could not run. The wall: no request leaves 127.0.0.1. Not in checks.mjs. */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, resolve, dirname, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { WALL_FLAGS, wallPlaywright, browserSlot } from './chrome-wall.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const MP3 = opt('--mp3');
const SR = 44100, LEN = 3.0, AT = 0.1;

/* G string fret 12 = 67, fret 14 = 69. dur = the note's length in seconds (a TAB tap's 1.2 s: 2.4 beats at 0.5 s a beat,
   LEAD SOUNDS in app/audio-ui.js; at half speed the same note lasts 2.4 s). want = [time after the note starts, cents from
   the fretted pitch]: checked within 10 cents. `reach` = when the target is first within 10 cents: since S3 (the curve in
   BEATS, shared with the Fretboard Animation) it is read from the plan itself, the end of its last ramp, not typed here;
   `mid: 'held'` = half-way between the bend's arrival and its release. */
const CASES = [
  { name: 'full bend (G14)', midi: 69, shape: { bend: 1 }, dur: 1.2, start: 0, end: 200, reach: 'plan' },
  { name: '1½ bend (G14)', midi: 69, shape: { bend: 1.5 }, dur: 1.2, start: 0, end: 300, reach: 'plan' },
  { name: 'bend and release (G14)', midi: 69, shape: { bend: 1, release: true }, dur: 1.2, start: 0, end: 0, mid: 'held', reach: 'plan' },
  { name: 'vibrato (G14)', midi: 69, shape: { vibrato: true }, dur: 1.2, start: 0, end: 0, vib: true },
  { name: 'hammer-on (G12 to G14)', midi: 69, shape: { into: 'h', from: 67 }, dur: 1.2, start: 0, end: 0, legato: true },
  { name: 'pull-off (G14 to G12)', midi: 67, shape: { into: 'p', from: 69 }, dur: 1.2, start: 0, end: 0, legato: true },
  { name: 'full bend at half speed (G14)', midi: 69, shape: { bend: 1, rate: 0.5 }, dur: 2.4, start: 0, end: 200, reach: 'plan' },
  { name: 'slide (G12 to G14)', midi: 69, shape: { into: 'slide', from: 67 }, dur: 1.2, start: -200, end: 0, reach: 'plan', legato: true },
];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg' };
function serve(){
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/__proof.html') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end(PAGE); return; }
    const f = normalize(join(ROOT, p));
    if (!f.startsWith(ROOT) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
const PAGE = `<!doctype html><meta charset="utf-8"><script>
window.t = k => k; window.escHtml = s => String(s); window.escAttr = s => String(s);
</script><script src="/app/audio-ui.js"></script>`;

/* Pitch every 5 ms by normalized autocorrelation around the expected frequency (one octave either way). */
function pitchTrack(x, midiRef, from, to){
  const f0 = 440 * Math.pow(2, (midiRef - 69) / 12);
  const lagMin = Math.floor(SR / (f0 * 1.9)), lagMax = Math.ceil(SR / (f0 / 1.4)), W = 1024, out = [];
  for (let t = from; t < to; t += 0.005) {
    const i0 = Math.round(t * SR);
    if (i0 + W + lagMax >= x.length) break;
    let best = -1, bl = 0; const r = [];
    for (let L = lagMin; L <= lagMax; L++) {
      let s = 0, a = 0, b = 0;
      for (let i = 0; i < W; i++) { const u = x[i0 + i], v = x[i0 + i + L]; s += u * v; a += u * u; b += v * v; }
      r[L] = s / Math.sqrt(a * b + 1e-12);
      if (r[L] > best) { best = r[L]; bl = L; }
    }
    /* The first strong peak, not a multiple of the period: the smallest lag within 0.9 of the best. */
    for (let L = lagMin + 1; L < lagMax; L++) if (r[L] > 0.9 * best && r[L] >= r[L - 1] && r[L] >= r[L + 1]) { bl = L; break; }
    const a = r[bl - 1] ?? r[bl], b = r[bl], c = r[bl + 1] ?? r[bl], den = a - 2 * b + c;
    const lag = bl + (den ? 0.5 * (a - c) / den : 0);
    out.push([t, 1200 * Math.log2(SR / lag / f0) + 0, best]);
  }
  return out;
}

let failed = 0;
const say = (ok, m) => { console.log((ok ? '✓ ' : '✗ ') + m); if (!ok) failed++; };

async function main(){
  const require = createRequire(import.meta.url);
  let pw; try { pw = require('playwright'); } catch { console.log('✗ playwright not found'); process.exit(2); }
  const srv = await serve(), port = srv.address().port;
  const release = await browserSlot('lead-sound-proof');
  const browser = await pw.chromium.launch({ args: [...WALL_FLAGS, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'], executablePath: process.env.CHROME || undefined });
  const ctxB = await browser.newContext();
  const wall = await wallPlaywright(ctxB, 'lead-sound-proof');
  const page = await ctxB.newPage();
  const errs = [], loadErrs = []; let loaded = false; page.on('pageerror', e => (loaded ? errs : loadErrs).push(e.message));
  const renders = [];
  try {
    await page.goto(`http://127.0.0.1:${port}/__proof.html`);
    loaded = true;
    if (loadErrs.length) console.log(`  (${loadErrs.length} errors while app/audio-ui.js loaded alone, from its page wiring with no page around it, not from the lead code: ${[...new Set(loadErrs)].join('; ')})`);
    say(await page.evaluate(() => typeof playNoteShaped === 'function' && typeof leadPitchPlan === 'function'), 'app/audio-ui.js loads alone; playNoteShaped and leadPitchPlan are there');
    const render = async (midi, shape, dur, picked) => page.evaluate(async ([midi, shape, dur, picked, SR, LEN, AT]) => {
      const off = new OfflineAudioContext(1, Math.round(SR * LEN), SR);
      off.resume = () => Promise.resolve();   /* playNote resumes a suspended live context; an offline one starts itself */
      window.getAudioCtx = () => off;
      const fm = guitarNoteFileMidi(midi);
      guitarNotes.delete(fm); guitarNoteLoads.delete(fm);
      const ok = await loadGuitarNote(fm);
      if (picked) playNote(midi, null, AT); else playNoteShaped(midi, shape, null, AT, dur, shape.rate);
      const buf = await off.startRendering();
      return { ok, x: Array.from(buf.getChannelData(0)) };
    }, [midi, shape, dur, picked, SR, LEN, AT]);
    for (const c of CASES) {
      const r = await render(c.midi, c.shape, c.dur, false);
      renders.push(r.x);
      if (!r.ok) { say(false, `${c.name}: the recorded note did not load`); continue; }
      const lines0 = [];
      const tr = pitchTrack(r.x, c.midi, AT + 0.04, AT + c.dur - 0.05).filter(p => p[2] > 0.6);
      const near = (t) => tr.reduce((b, p) => Math.abs(p[0] - (AT + t)) < Math.abs(b[0] - (AT + t)) ? p : b, tr[0]);
      /* What the plan says at a frame's centre (the window is 1024 samples, ~23 ms). */
      const plan = await page.evaluate(([m, sh, d]) => leadPitchPlan(Object.assign({}, sh, { midi: m }), d, sh.rate), [c.midi, c.shape, c.dur]);
      const planAt = t => { let v = 0; plan.pts.forEach(([pt, cents, k], i) => { if (t >= pt) { v = cents; const nx = plan.pts[i + 1]; if (nx && nx[2] === 'ramp' && t < nx[0]) v = cents + (nx[1] - cents) * (t - pt) / (nx[0] - pt); } }); return v; };
      const mid = 1024 / 2 / SR;
      /* The times this case is held to, from the plan: the end of its last ramp; half-way through a held bend. */
      const ramps = plan.pts.filter(p => p[2] === 'ramp');
      if (c.reach === 'plan') c.reach = ramps[ramps.length - 1][0];
      if (c.mid === 'held') c.mid = [(ramps[0][0] + plan.pts.find((p, i) => i > 0 && p[2] === 'set' && p[1] === 200 && p[0] > ramps[0][0] - 1e-9)[0]) / 2, 200];
      const st = tr[0], en = near(c.dur - 0.1);
      c.start = Math.round(planAt(st[0] - AT + mid));
      let worst = 0; tr.forEach(p => { if (!c.vib) worst = Math.max(worst, Math.abs(p[1] - planAt(p[0] - AT + mid))); });
      if (!c.vib) lines0.push(`largest gap from the plan over ${tr.length} frames ${worst.toFixed(0)} cents`);
      const lines = lines0.splice(0);
      let ok = tr.length > 50;
      if (c.vib) {
        const seg = tr.filter(p => p[0] > AT + 0.3 && p[0] < AT + 1.0).map(p => p[1]);
        const pp = Math.max(...seg) - Math.min(...seg), mean = seg.reduce((a, b) => a + b, 0) / seg.length;
        let cross = 0; for (let i = 1; i < seg.length; i++) if ((seg[i - 1] - mean) * (seg[i] - mean) < 0) cross++;
        const hz = cross / 2 / 0.7;
        ok = ok && pp > 30 && pp < 60 && Math.abs(hz - 5.5) < 1 && Math.abs(mean) < 10;
        lines.push(`wobble ${pp.toFixed(0)} cents peak to peak (want 44), ${hz.toFixed(1)} Hz (want 5.5), centre ${mean.toFixed(0)} cents`);
      } else {
        const sOk = Math.abs(st[1] - c.start) <= 10, eOk = Math.abs(en[1] - c.end) <= 10;
        ok = ok && sOk && eOk;
        lines.push(`start ${st[1].toFixed(0)} cents at ${(st[0] - AT).toFixed(3)} s (want ${c.start}), end ${en[1].toFixed(0)} (want ${c.end})`);
        if (c.mid) { const m = near(c.mid[0]); const mOk = Math.abs(m[1] - c.mid[1]) <= 10; ok = ok && mOk; lines.push(`at ${c.mid[0]} s ${m[1].toFixed(0)} (want ${c.mid[1]})`); }
        if (c.reach != null) {
          const target = c.end, after = c.mid ? tr.filter(p => p[0] > AT + c.mid[0]) : tr;
          const hit = after.find(p => Math.abs(p[1] - target) <= 10);
          /* Like for like: the plan's own first moment within 10 cents of the target (a slow ramp gets there before its
             end), against the analysis window's centre at the first tracked frame within 10 cents. */
          let want = c.reach;
          for (let t = c.mid ? c.mid[0] : 0; t <= c.reach + 1e-9; t += 0.001) if (Math.abs(planAt(t) - target) <= 10) { want = t; break; }
          const tReach = hit ? hit[0] - AT + mid : NaN, rOk = hit && Math.abs(tReach - want) <= 0.03;
          ok = ok && !!rOk;
          lines.push(`reaches ${target} cents at ${Number.isFinite(tReach) ? tReach.toFixed(3) : 'never'} s (the plan: within 10 cents at ${want.toFixed(3)} s, the ramp ends at ${c.reach.toFixed(3)} s; want ± 0.030)`);
        }
      }
      say(ok, `${c.name}: ${lines.join('; ')}`);
    }
    /* Attack: the first 30 ms of a hammered G14 against a picked G14. */
    const picked = await render(69, {}, 1.2, true);
    const rms = (x, a, b) => { let s = 0, n = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) { s += x[i] * x[i]; n++; } return Math.sqrt(s / n); };
    const peak = (x, a, b) => { let m = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) m = Math.max(m, Math.abs(x[i])); return m; };
    const pk = peak(picked.x, AT, AT + 0.03), hk = peak(renders[4], AT, AT + 0.03);
    const pr = rms(picked.x, AT, AT + 0.03), hr = rms(renders[4], AT, AT + 0.03);
    const body = rms(picked.x, AT + 0.3, AT + 0.5), hbody = rms(renders[4], AT + 0.3, AT + 0.5);
    say(hk < pk * 0.8 && hr < pr, `hammer-on attack: peak ${hk.toFixed(3)} vs picked ${pk.toFixed(3)} (${Math.round(100 * hk / pk)}%), first-30-ms RMS ${hr.toFixed(3)} vs ${pr.toFixed(3)}; the ringing body ${hbody.toFixed(3)} vs ${body.toFixed(3)}`);
    say(!errs.length, `errors while sounding: ${errs.length}${errs.length ? ' (' + errs[0] + ')' : ''}`);
    const w = await wall.finish(0); void w;
    say(!wall.outside || !wall.outside.length, 'the wall held (no request left 127.0.0.1)');
  } finally { await browser.close(); srv.close(); release(); }
  if (MP3 && renders.length) {
    const dir = mkdtempSync(join(tmpdir(), 'lead-sound-'));
    const all = []; renders.forEach(x => { all.push(...x.slice(0, Math.round(SR * 1.6))); for (let i = 0; i < SR * 0.4; i++) all.push(0); });
    const pcm = Buffer.alloc(all.length * 2); all.forEach((v, i) => pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767))), i * 2));
    writeFileSync(join(dir, 'a.raw'), pcm);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', join(dir, 'a.raw'), '-b:a', '160k', MP3]);
    console.log(`  mp3: ${MP3} (${CASES.map(c => c.name).join(', ')}; 2 s each)`);
  }
  console.log(failed ? `✗ ${failed} failed` : '✓ all passed');
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.log('✗ could not run: ' + (e && e.stack || e)); process.exit(2); });
