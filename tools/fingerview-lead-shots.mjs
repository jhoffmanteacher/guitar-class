#!/usr/bin/env node
/* fingerview-lead-shots.mjs — the Fretboard Animation's lead technique and close camera in a real browser (solos S3,
   WORK-ORDER-solos.md). Serves a checkout, starts headless Chrome through tools/chrome-wall.mjs (the wall: no request
   leaves 127.0.0.1; the two-run lock), signs in through the dev bypass and opens the view (?fv=…&fvdebug=1). The
   made-up lick (tools/fingerview-lead-fixture.mjs, never in class-activities.js) is put on the page at run time as a
   copy of ca-93 whose Lead is the lick.

     node tools/fingerview-lead-shots.mjs --shots <dir>          the lick at 1366x657: mid-bend, bend held, release,
                                                                vibrato, pull-off, slide, the camera close at high
                                                                frets and wide at the nut, and mid-bend in Spanish;
                                                                each state checked from what the view drew
     node tools/fingerview-lead-shots.mjs --frames <dir> [--root <checkout>]
                                                                the stage's canvas as PNG at five places (still and
                                                                playing) of ca-10, ca-13, ca-25, ca-62, ca-89, ca-93
                                                                and ca-90's Lead, for --compare
     node tools/fingerview-lead-shots.mjs --compare <dirA> <dirB>   pixels that differ, picture by picture (in Chrome)
     node tools/fingerview-lead-shots.mjs --video <file.webm> [--sec 20]
     node tools/fingerview-lead-shots.mjs --video <file.webm> --card ca-93 --part lead --from-bar 17 --record <song.mp3> [--sec 60]
                                                                a real card's part from that bar, with the song's own file
                                                                (a local copy: the stub site serves no private file)
                                                                the lick, stepped 30 pictures a second through the
                                                                view's own fvDraw() (the camera goes from frets 14-17
                                                                down to 3-5), with its own sound: every note through
                                                                playNote() / playNoteShaped() in an OfflineAudioContext;
                                                                ffmpeg makes the .webm and an .mp4 beside it

   Exit 0 all checks pass, 1 one failed, 2 could not run. Not part of checks.mjs (Chrome). */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve, dirname, normalize, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { WALL_FLAGS, wallPlaywright, browserSlot } from './chrome-wall.mjs';
import { FIXTURE_ID, INSTALL_JS } from './fingerview-lead-fixture.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const CARD = opt('--card'), PART = opt('--part'), FROM_BAR = Number(opt('--from-bar') || 1), RECORD = opt('--record');
const SHOTS = opt('--shots'), FRAMES = opt('--frames'), VIDEO = opt('--video'), SEC = Number(opt('--sec') || 20);
const CMP = args.indexOf('--compare') >= 0 ? [args[args.indexOf('--compare') + 1], args[args.indexOf('--compare') + 2]] : null;

let failed = 0;
const say = (ok, m) => { console.log((ok ? '✓ ' : '✗ ') + m); if (!ok) failed++; };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const AUDIO_PAGE = `<!doctype html><meta charset="utf-8"><script>window.t = k => k; window.escHtml = s => String(s); window.escAttr = s => String(s);</script><script src="/app/audio-ui.js"></script>`;
function serve(dir, extra){
  const srv = createServer((req, res) => {
    const p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p === '/__audio.html') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end(AUDIO_PAGE); return; }
    if (extra && p.startsWith('/__cmp/')) { const f = normalize(join(extra, p.slice(7))); if (existsSync(f)) { res.writeHead(200, { 'content-type': 'image/png' }); res.end(readFileSync(f)); return; } }
    const f = normalize(join(dir, p.endsWith('/') ? p + 'index.html' : p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

/* The view's canvas, still (paused) or as while playing (the string shake and pulse), at `bars`. */
const DRAW = ([bars, moving]) => { const s = fvS; s.pos = bars; s.ended = false; s.playing = !!moving; try { fvDraw(bars); } finally { s.playing = false; } return s.drawn; };
const PNG = () => fvS.canvas.toDataURL('image/png').split(',')[1];

async function main(){
  const require = createRequire(import.meta.url);
  let pw; try { pw = require('playwright'); } catch { console.log('✗ playwright not found'); process.exit(2); }
  const srv = await serve(ROOT, CMP ? '/' : null), port = srv.address().port, base = `http://127.0.0.1:${port}`;
  const release = await browserSlot('fingerview-lead-shots');
  const browser = await pw.chromium.launch({ args: [...WALL_FLAGS, '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'], executablePath: process.env.CHROME || undefined });
  const ctxB = await browser.newContext({ viewport: { width: 1366, height: 657 }, deviceScaleFactor: 1 });
  const wall = await wallPlaywright(ctxB, 'fingerview-lead-shots');
  const errs = [];
  const open = async (url, lang) => {
    const page = await ctxB.newPage();
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(l => { try { localStorage.setItem('gc-lang', l); } catch (e) {} }, lang || 'en');
    await page.goto(base + url);
    await page.waitForFunction(`typeof devBypass === 'function' && document.readyState === 'complete'`, null, { timeout: 30000 });
    await page.evaluate('devBypass()');
    await page.waitForFunction(`!!window.__fv && !!__fv.state() && __fv.state().open && __fv.state().neck && __fv.state().neck.ready`, null, { timeout: 30000 });
    return page;
  };
  /* Open card `id` (guitar part gpart) in the view already on the page, ready. */
  const show = async (page, id, gpart) => {
    await page.evaluate(([id, gpart]) => { fvOpen(id, { debug: true, gpart: gpart || undefined }); }, [id, gpart]);
    await page.waitForFunction(`!!window.__fv && !!__fv.state() && __fv.state().id === ${JSON.stringify(id)} && __fv.state().neck && __fv.state().neck.ready`, null, { timeout: 30000 });
  };
  try {
    if (CMP) {
      /* Compare: every PNG in A with its twin in B, decoded by Chrome, pixel by pixel. */
      const page = await ctxB.newPage();
      await page.goto(base + '/__audio.html');
      const names = readdirSync(CMP[0]).filter(f => f.endsWith('.png')).sort();
      const out = [];
      for (const n of names) {
        if (!existsSync(join(CMP[1], n))) { say(false, `${n}: not in ${CMP[1]}`); continue; }
        const d = await page.evaluate(async ([a, b]) => {
          const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
          const [A, B] = await Promise.all([load(a), load(b)]);
          const px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
          const x = px(A), y = px(B);
          if (x.length !== y.length) return -1;
          let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2] || x[i + 3] !== y[i + 3]) n++;
          return n;
        }, ['/__cmp' + resolve(CMP[0], n), '/__cmp' + resolve(CMP[1], n)]);
        out.push([n, d]);
      }
      const groups = {};
      out.forEach(([n, d]) => { const k = n.split('_')[0]; (groups[k] = groups[k] || []).push(d); });
      for (const [k, ds] of Object.entries(groups)) console.log(`  ${k}: ${ds.filter(d => d === 0).length} of ${ds.length} pictures identical; pixels that differ: ${ds.join(' ')}`);
      writeFileSync(join(CMP[1], 'compare.json'), JSON.stringify(out));
    }

    if (FRAMES) {
      mkdirSync(FRAMES, { recursive: true });
      const page = await open('/index.html?fv=ca-62&fvdebug=1');
      const SONGS = [['ca-10'], ['ca-13'], ['ca-25'], ['ca-62'], ['ca-89'], ['ca-93'], ['ca-90', 'lead']];
      for (const [id, gp] of SONGS) {
        await show(page, id, gp);
        const places = await page.evaluate(() => { const T = __fv.timeline(), snd = T.events.filter(e => e.kind !== 'rest'); return [0, 1, 2, 3, 4].map(k => { const e = snd[Math.round(k * (snd.length - 1) / 4)]; return e.at + 0.4 * e.len; }); });
        for (let k = 0; k < places.length; k++) for (const moving of [false, true]) {
          await page.evaluate(DRAW, [places[k], moving]);
          writeFileSync(join(FRAMES, `${id}${gp ? '-' + gp : ''}_${k + 1}_${moving ? 'playing' : 'still'}.png`), Buffer.from(await page.evaluate(PNG), 'base64'));
        }
        console.log(`  ${id}${gp ? ' ' + gp : ''}: 10 pictures at bars ${places.map(b => b.toFixed(2)).join(', ')}`);
      }
      await page.close();
    }

    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      for (const lang of ['en', 'es']) {
        const page = await open('/index.html?fv=ca-62&fvdebug=1', lang);
        await page.evaluate(INSTALL_JS);
        await show(page, FIXTURE_ID, 'lead');
        const T = await page.evaluate(() => { const T = __fv.timeline(); return { bpb: T.bpb, ev: T.events.map(e => ({ i: e.i, at: e.at, len: e.len, kind: e.kind, s: e.places[0] && e.places[0].s, f: e.places[0] && e.places[0].f, tech: e.tech ? { bend: e.tech.bend, release: !!e.tech.release, prebend: !!e.tech.prebend, vibrato: !!e.tech.vibrato, into: e.tech.into || null } : null })) }; });
        const at = (e, beats) => e.at + beats / T.bpb;
        const find = fn => T.ev.find(fn);
        const bend = find(e => e.tech && e.tech.bend === 1 && !e.tech.prebend && !e.tech.release && e.len * T.bpb >= 2);
        const rel = find(e => e.tech && e.tech.prebend && e.tech.release && e.len * T.bpb >= 2);
        const vib = find(e => e.tech && e.tech.vibrato && !e.tech.bend && e.len * T.bpb >= 3);
        const pull = find(e => e.tech && e.tech.into === 'p');
        const slide = find(e => e.tech && e.tech.into === 'slide' && e.f > 10);
        const low = find(e => e.kind === 'note' && e.f > 0 && e.f <= 5 && e.tech && e.tech.into === 'h');
        const STATES = lang === 'en' ? [
          ['mid-bend', at(bend, 0.35), d => d.dot && d.dot.bend && Math.abs(d.dot.bend.steps - 0.5) < 1e-6 && d.dot.bend.px > 3 && d.streak && d.marks.some(m => m.on && m.kinds.includes('bend')), 'half-way up a full bend: the disc pushed across the strings, the white streak, the arrow "full" gold'],
          ['bend-held', at(bend, 1.5), d => d.dot && d.dot.bend && d.dot.bend.steps === 1 && d.marks.some(m => m.on && m.kinds.includes('hold')), 'a full bend held: the disc a whole step across, the dashed line in the lane'],
          ['release', at(rel, 1.4), d => d.dot && d.dot.bend && Math.abs(d.dot.bend.steps - 0.5) < 1e-6 && d.marks.some(m => m.on && m.kinds.includes('release')), 'a re-picked bend coming down: half-way back, the arrow down'],
          ['vibrato', at(vib, 1.5), d => d.dot && d.dot.bend && d.dot.bend.vib && d.marks.some(m => m.on && m.kinds.includes('vibrato')), 'vibrato: the disc wavers, the wavy line gold'],
          ['pull-off', at(pull, 0.05), d => d.dot && !d.dot.lifted && d.dot.k === 1 && d.marks.some(m => m.on && m.kinds.includes('p')) && d.pulled && d.pulled.a > 0.3, 'a pull-off just after it sounds: no lift, the arc with p, the pulled-off disc dark where it left'],
          ['slide', at(slide, 0.12), d => d.dot && !d.dot.lifted && d.dot.bend && d.dot.bend.slide && d.streak && d.marks.some(m => m.on && m.kinds.includes('slide')), 'a slide half-way: the disc on the board between the frets, the slanted line'],
          ['camera-close-high', at(find(e => e.tech && e.tech.vibrato && e.f === 17), 1), null, 'the camera close on frets 14-17'],
          ['camera-wide-nut', at(low, 0.5), null, 'the camera at the nut for frets 3-5'],
        ] : [['es-mid-bend', at(bend, 0.35), d => d.marks.some(m => m.kinds.includes('bend')), 'Spanish: the same bend, its amount "1"']];
        for (const [name, bars, test, what] of STATES) {
          const d = await page.evaluate(DRAW, [bars, true]);
          /* The frets of the neck's middle line that show below the TAB (as tools/fingerview-proof.mjs section 13 reads them). */
          const cam = await page.evaluate(() => { const c = fvS.cam; const v = (f, k) => fvP(c, fvFX(f), 0, 0)[k]; const at = (k, X) => { let lo = 0, hi = 30; if (v(lo, k) >= X) return 0; if (v(hi, k) <= X) return 30; for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (v(m, k) < X) lo = m; else hi = m; } return (lo + hi) / 2; }; return [Math.max(at(0, 0), at(1, FV_LANE.band)), Math.min(at(0, FV_STAGE.W), at(1, FV_STAGE.H))]; });
          await page.screenshot({ path: join(SHOTS, `${name}.png`) });
          const inBand = d.dot ? d.dot.x >= 192 && d.dot.x <= 1088 : null;
          const detail = `dot ${d.dot ? `s${d.dot.s} f${d.dot.f} at x ${d.dot.x.toFixed(0)} (middle 70%: ${inBand})${d.dot.bend ? `, bent ${d.dot.bend.steps.toFixed(2)} steps = ${d.dot.bend.spacings.toFixed(3)} spacings = ${d.dot.bend.px.toFixed(1)} px` : ''}${d.dot.lifted ? ', lifted' : ''}` : 'none'}; streak ${d.streak}; marks ${JSON.stringify(d.marks.filter(m => m.on).map(m => m.kinds))}; view frets ${cam[0].toFixed(1)}-${cam[1].toFixed(1)}`;
          say(!test || test(d), `${name}: ${what} [${detail}]`);
        }
        await page.close();
      }
    }

    if (VIDEO) {
      const dir = mkdtempSync(join(tmpdir(), 'fv-lead-video-'));
      const page = await open('/index.html?fv=ca-62&fvdebug=1');
      await page.evaluate(INSTALL_JS);
      await show(page, CARD || FIXTURE_ID, CARD ? PART : 'lead');
      /* The clock: the song file's seconds (fvTimeAt / snipBarsAt), from half a second before the lick (or bar --from-bar). */
      const plan = await page.evaluate(([sec, from]) => {
        const T = __fv.timeline(), w = fvS.win, t0 = fvTimeAt(from) - 0.5, spb = fvSecPerBar();
        const notes = T.events.filter(e => e.kind === 'note').map(e => {
          const sh = {}; if (e.tech) { ['bend', 'release', 'prebend', 'vibrato', 'into'].forEach(k => { if (e.tech[k] !== undefined) sh[k] = e.tech[k]; }); if (e.tech.from) sh.from = e.tech.from.midi; }
          return { midi: e.midi[0], t: fvTimeAt(e.at) - t0, dur: fvTimeAt(e.at + e.len) - fvTimeAt(e.at), tech: e.tech ? sh : null, beat: spb / T.bpb };
        });
        return { t0, notes, frames: Math.round(sec * 30) };
      }, [SEC, CARD ? FROM_BAR - 1 : 0]);
      const fdir = join(dir, 'f'); mkdirSync(fdir);
      for (let k = 0; k < plan.frames; k++) {
        const jpg = await page.evaluate(([t]) => { const bars = snipBarsAt(fvS.win, t); const s = fvS; s.pos = bars; s.playing = true; try { fvDraw(bars); } finally { s.playing = false; } return fvS.canvas.toDataURL('image/jpeg', 0.92).split(',')[1]; }, [plan.t0 + k / 30]);
        writeFileSync(join(fdir, String(k).padStart(5, '0') + '.jpg'), Buffer.from(jpg, 'base64'));
      }
      console.log(`  ${plan.frames} pictures (1280x720, 30 a second) through fvDraw()`);
      if (!RECORD) {
      /* The sound, in a page holding app/audio-ui.js alone (as tools/lead-sound-proof.mjs renders). */
      const ap = await ctxB.newPage();
      /* Errors while app/audio-ui.js loads alone come from its page wiring with no page around it (as
         lead-sound-proof.mjs reports them), not from the sound: listed, not counted. Errors after the load count. */
      const loadErrs = [];
      let loaded = false;
      ap.on('pageerror', e => (loaded ? errs : loadErrs).push(e.message));
      await ap.goto(base + '/__audio.html');
      loaded = true;
      if (loadErrs.length) console.log(`  (${loadErrs.length} errors while app/audio-ui.js loaded alone, from its page wiring: ${[...new Set(loadErrs)].join('; ')})`);
      const SR = 44100;
      const pcm = await ap.evaluate(async ([notes, len, SR]) => {
        const off = new OfflineAudioContext(1, Math.round(SR * len), SR);
        off.resume = () => Promise.resolve();
        window.getAudioCtx = () => off;
        const files = [...new Set(notes.map(n => guitarNoteFileMidi(n.midi)))];
        for (const f of files) { guitarNotes.delete(f); guitarNoteLoads.delete(f); await loadGuitarNote(f); }
        let prev = null;
        notes.forEach((n, i) => {
          if (n.t > len) return;
          const v = n.tech ? playNoteShaped(n.midi, n.tech, null, n.t, n.dur, 1, n.beat) : playNote(n.midi, null, n.t);
          /* A player lifts the last note as the next sounds (playSeqDamp's 25 ms), the last one rings. */
          if (prev) { try { prev.gain.gain.setTargetAtTime(0, n.t, 0.025); prev.src.stop(n.t + 0.3); } catch (e) {} }
          prev = v;
        });
        const buf = await off.startRendering();
        return Array.from(buf.getChannelData(0));
      }, [plan.notes, SEC, SR]);
      const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1, gain = Math.min(4, 0.89 / peak);
      const raw = Buffer.alloc(pcm.length * 2); pcm.forEach((v, i) => raw.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * gain * 32767))), i * 2));
      writeFileSync(join(dir, 'a.raw'), raw);
      }
      /* The song's own file under the pictures (a real card), or the lick played through playNoteShaped(). */
      const AIN = RECORD ? ['-ss', plan.t0.toFixed(3), '-t', String(SEC), '-i', RECORD] : ['-f', 's16le', '-ar', '44100', '-ac', '1', '-i', join(dir, 'a.raw')];
      const ff = (a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a]); if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr).slice(0, 400)); };
      ff(['-framerate', '30', '-i', join(fdir, '%05d.jpg'), ...AIN, '-c:v', 'libvpx-vp9', '-b:v', '2500k', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '128k', '-shortest', VIDEO]);
      const mp4 = VIDEO.replace(/\.webm$/, '') + '.mp4';
      ff(['-framerate', '30', '-i', join(fdir, '%05d.jpg'), ...AIN, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4]);
      const probe = f => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height', '-of', 'csv=p=0', f]).stdout.toString().trim().replace(/\n/g, ' | ');
      say(existsSync(VIDEO) && existsSync(mp4), `video: ${VIDEO} (${probe(VIDEO)}), ${mp4} (${probe(mp4)}); sound: ${RECORD ? 'the song file from ' + plan.t0.toFixed(2) + ' s; ' : ''}${plan.notes.filter(n => n.t <= SEC).length} notes, ${plan.notes.filter(n => n.t <= SEC && n.tech).length} with a technique through playNoteShaped()`);
      rmSync(dir, { recursive: true, force: true });
    }
    say(!errs.length, `page errors: ${errs.length}${errs.length ? ' (' + [...new Set(errs)].slice(0, 3).join('; ') + ')' : ''}`);
    await wall.finish(0);
    say(!wall.outside || !wall.outside.length, 'the wall held (no request left 127.0.0.1)');
  } finally { await browser.close(); srv.close(); release(); }
  console.log(failed ? `✗ ${failed} failed` : '✓ all passed');
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.log('✗ could not run: ' + (e && e.stack || e)); process.exit(2); });
