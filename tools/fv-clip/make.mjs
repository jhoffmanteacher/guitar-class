/* fv-clip/make.mjs — one clip, start to finish: plan, sound, record (record.mjs), MP4, checks (verify.mjs).
   tools/fv-clip.mjs is the command line; the selftest calls makeClip() too. */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync, statSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from './plan.mjs';
import { buildAudio, wavBytes } from './audio.mjs';
import { verifyClip } from './verify.mjs';
import { makeGif } from './gif.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function git(...a) { const r = spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; }
const titleEs = (t) => t.replace(/ to /g, ' a ').replace(/ and Back$/, ' y de vuelta');

/* The whole run: plan, sound, record, MP4, checks. Returns { ok, mp4, json, plan, verify, ... }. */
export async function makeClip(o) {
  const say = o.log || ((s) => console.log(s));
  const t0 = Date.now();
  const lib = P.chordLibrary(ROOT), samples = P.sampleFiles(ROOT), table0 = P.chordTable(lib, samples, ROOT);
  const leadIn = P.viewLeadInBars(ROOT);
  if (o.countIn != null && o.countIn !== leadIn) throw new P.Refusal(`fv-clip: the count-in is the view's own lead-in, ${leadIn} bar${leadIn === 1 ? '' : 's'} (FV_DEFAULTS.leadInBars); --count-in ${o.countIn} cannot be made without changing the view`);
  const chords = P.parseChords(o.chords, o.bars, table0);
  const table = P.tableFor(ROOT, table0, chords.map((c) => c.name), samples);
  const plan = P.makePlan({ chords, loops: o.loops, bpm: o.bpm, strum: o.strum, leadIn, click: o.click, title: o.title });
  plan.titleEs = o.titleEs || titleEs(plan.title);
  if (/[\\/:*?"<>|]/.test(plan.title)) throw new P.Refusal(`fv-clip: the title "${plan.title}" has a character a file name cannot hold`);
  const out = resolve(o.out);
  if (out === ROOT || out.startsWith(ROOT + sep)) throw new P.Refusal(`fv-clip: --out ${out} is inside the checkout: pick a folder outside it`);
  const chrome = (await import('./record.mjs')).findChrome(o.chrome);
  if (!chrome) throw new P.Refusal('fv-clip: no Chrome found: set CHROME=<path> or pass --chrome <path>');
  if (!existsSync(chrome)) throw new P.Refusal(`fv-clip: no Chrome at ${chrome}: set CHROME=<path> or pass --chrome <path>`);
  if (spawnSync('ffmpeg', ['-version']).status !== 0 || spawnSync('ffprobe', ['-version']).status !== 0) throw new P.Refusal('fv-clip: ffmpeg and ffprobe are needed (install ffmpeg)');
  const before = git('status', '--porcelain'), commit = git('rev-parse', 'HEAD');
  mkdirSync(out, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'fv-clip-'));
  try {
    say(`fv-clip: "${plan.title}" — ${plan.chords.join(' ')} × ${plan.loops}, ${plan.totalBars} bars, ${plan.strum}, ${plan.bpm} BPM (${plan.videoSec.toFixed(1)} s)`);
    const wav = wavBytes(buildAudio(plan, table, samples, ROOT));
    const card = P.makeCard(plan, table), track = P.makeTrack(plan);
    const patched = {
      'class-activities.js': Buffer.from(P.patchActivities(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), card)),
      'app/snippets.js': Buffer.from(P.patchSnippets(readFileSync(join(ROOT, 'app/snippets.js'), 'utf8'), track)),
      [P.AUDIO_PATH]: wav,
    };
    const { record } = await import('./record.mjs');
    const rec = await record({ root: ROOT, patched, chrome, lang: o.lang, expectSec: plan.videoSec, log: (s) => say('fv-clip: ' + s) });
    if (rec.errors.length) say(`fv-clip: page errors (${rec.errors.length}): ${rec.errors.slice(0, 3).join(' | ')}`);
    const k = rec.constants || {};
    if (k.titleSec !== P.TITLE_SEC || k.holdSec !== P.HOLD_SEC || k.w !== 1280 || k.h !== 720) throw new Error(`fv-clip: FV_VIDEO changed (titleSec ${k.titleSec}, holdSec ${k.holdSec}, ${k.w}x${k.h}): update tools/fv-clip/plan.mjs`);
    const fingersOk = rec.timeline.chords > 0 && rec.timeline.withFingers === rec.timeline.chords;
    const raw = join(tmp, 'saved.' + (/mp4/.test(rec.mime) ? 'mp4' : 'webm'));
    writeFileSync(raw, rec.bytes);
    const base = `${plan.title} - Fretboard Animator`;
    const mp4 = join(out, base + '.mp4'), tmpMp4 = join(tmp, 'clip.mp4');
    /* WebM (VP9/VP8 + Opus, Chrome's usual) -> H.264 yuv420p (TV range: the recorder tags its frames full range) + AAC.
       An MP4 the browser made is copied as is. */
    const enc = /mp4/.test(rec.mime)
      ? ['-c', 'copy']
      : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '160k'];
    const ff = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, ...enc, '-movflags', '+faststart', tmpMp4], { encoding: 'utf8' });
    if (ff.status !== 0) throw new Error('fv-clip: ffmpeg could not make the MP4: ' + String(ff.stderr).trim().split('\n').slice(-2).join(' '));
    const firstOf = new Map();
    plan.blocks.forEach((b, i) => { if (!firstOf.has(b.name)) firstOf.set(b.name, i); });
    const stills = [];
    const v = verifyClip(tmpMp4, plan, { pngFor: (b, i) => { const f = join(o.still && firstOf.get(b.name) === i ? out : tmp, o.still && firstOf.get(b.name) === i ? `${plan.title} - ${b.name}.png` : `frame-${i + 1}-${b.name}.png`); if (o.still && firstOf.get(b.name) === i) stills.push(f); return f; } });
    if (!fingersOk) { v.ok = false; v.lines.push(`✗ finger numbers: ${rec.timeline.withFingers} of ${rec.timeline.chords} chord events show a finger number on every fretted dot (an exact library shape, or the card's own fingers for a power chord)`); }
    else v.lines.push(`✓ finger numbers: ${rec.timeline.withFingers} of ${rec.timeline.chords} chord events show a finger number on every fretted dot (an exact library shape, or the card's own fingers for a power chord) (${[...new Set(rec.timeline.names)].join(', ')})`);
    copyFileSync(tmpMp4, mp4);
    if (o.framesDir) { mkdirSync(o.framesDir, { recursive: true }); v.frames.forEach((f) => { if (f.png && existsSync(f.png)) copyFileSync(f.png, join(o.framesDir, f.png.split(sep).pop())); }); }
    /* --gif: only after the MP4 passed its checks; no title card and no count-in: it starts on bar 1, so its first frame
       (what a printout or a slide thumbnail shows) already has the first chord's dots. */
    let gif = null;
    if (o.gif && v.ok) {
      const g = makeGif(mp4, join(out, base + '.gif'), plan.firstStrumInVideo);
      gif = { file: base + '.gif', bytes: g.bytes, frames: g.frames, fps: g.fps, width: g.width, loop: g.loop };
      v.lines.push(...g.lines);
      if (!g.ok) { v.ok = false; gif = null; }
    } else if (o.gif) v.lines.push('✗ GIF not made: the MP4 failed its checks');
    const after = git('status', '--porcelain');
    if (before != null && after !== before) { v.ok = false; v.lines.push(`✗ git status changed during the run:\n${after}`); }
    const json = join(out, plan.title + '.json');
    const meta = { title: plan.title, chords: plan.chords, sequence: plan.blocks.map((b) => b.name), bars: o.bars, loops: plan.loops, strum: plan.strum, bpm: plan.bpm,
      lang: o.lang, click: o.click, seconds: +v.duration.toFixed(2), commit, made: new Date().toISOString(), checks: v.ok ? 'passed' : 'failed', file: base + '.mp4', stills: stills.map((f) => f.split(sep).pop()),
      power: Object.fromEntries(table.filter((c) => c.power && plan.blocks.some((b) => b.name === c.name)).map((c) => [c.name, c.where])), gif };
    writeFileSync(json, JSON.stringify(meta, null, 2) + '\n');
    for (const l of v.lines) say('  ' + l);
    const mb = statSync(mp4).size / 1048576;
    say(`${v.ok ? '✓' : '✗'} ${mp4}  ${v.duration.toFixed(1)} s  ${mb.toFixed(1)} MB  (made in ${Math.round((Date.now() - t0) / 1000)} s)`);
    if (gif) say(`✓ ${join(out, gif.file)}  ${gif.frames} frames  ${(gif.bytes / 1048576).toFixed(2)} MB`);
    return { ok: v.ok, mp4, json, gif: gif && join(out, gif.file), plan, verify: v, rec: { mime: rec.mime, recordSec: rec.recordSec, errors: rec.errors }, seconds: (Date.now() - t0) / 1000, stills };
  } finally {
    if (o.keepTemp) say('fv-clip: temp files kept in ' + tmp); else rmSync(tmp, { recursive: true, force: true });
  }
}

