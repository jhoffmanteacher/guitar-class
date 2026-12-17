/* fv-clip/verify.mjs — the file checks before the tool says yes (the ideas of tools/fingerview-e2e.mjs --video,
   with ffprobe / ffmpeg): one video and one audio stream; the length within LEN_TOL_SEC of the plan; the first
   chord's strum within ONSET_TOL_SEC of the plan; a frame from the middle of each chord's first bar is not blank and
   differs from the frame of the chord before it when the chords differ. */
import { spawnSync } from 'node:child_process';

export const LEN_TOL_SEC = 1, ONSET_TOL_SEC = 0.08;
export const FW = 320, FH = 180;            // the compared frames' size
const BLANK_MIN = 0.02, DIFF_MIN = 0.003;   // share of pixels: off the background colour / changed between two chords

function run(cmd, args, max = 1 << 28) {
  const r = spawnSync(cmd, args, { maxBuffer: max });
  if (r.error) throw new Error(`fv-clip: ${cmd} could not run (${r.error.code || r.error.message}): install ffmpeg`);
  if (r.status !== 0) throw new Error(`fv-clip: ${cmd} failed: ${String(r.stderr).trim().split('\n').slice(-2).join(' ')}`);
  return r.stdout;
}

export function probe(file) {
  const j = JSON.parse(String(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,pix_fmt:format=duration', '-of', 'json', file])));
  const streams = j.streams || [];
  return { video: streams.filter((s) => s.codec_type === 'video'), audio: streams.filter((s) => s.codec_type === 'audio'), duration: +j.format.duration };
}

/* The first loud onset at or after `fromSec`: the first 1 ms whose peak passes ONSET_SHARE of the loudest peak after it. */
export function onsetAfter(file, fromSec) {
  const sr = 48000, b = run('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-']);
  const a = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const from = Math.max(0, Math.round(fromSec * sr));
  let max = 0;
  for (let i = from; i < a.length; i++) max = Math.max(max, Math.abs(a[i]));
  if (!(max > 0.01)) return { at: null, max };
  const thr = 0.25 * max;
  for (let i = from; i < a.length; i++) if (Math.abs(a[i]) >= thr) return { at: i / sr, max };
  return { at: null, max };
}

/* One frame at `t` seconds: small raw RGB for comparing, and (when pngPath) a full-size PNG. */
export function frameAt(file, t, pngPath) {
  const raw = run('ffmpeg', ['-v', 'error', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-vf', `scale=${FW}:${FH}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  if (pngPath) run('ffmpeg', ['-v', 'error', '-y', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', pngPath]);
  if (raw.length !== FW * FH * 3) throw new Error(`fv-clip: no frame at ${t.toFixed(2)} s`);
  return raw;
}
/* Share of pixels off the most common colour (a blank or one-colour frame is near 0). */
export function offBackground(raw) {
  const count = new Map();
  for (let i = 0; i < raw.length; i += 3) { const k = (raw[i] >> 3) << 10 | (raw[i + 1] >> 3) << 5 | (raw[i + 2] >> 3); count.set(k, (count.get(k) || 0) + 1); }
  let best = 0, key = 0;
  for (const [k, n] of count) if (n > best) { best = n; key = k; }
  const br = (key >> 10) << 3, bg = ((key >> 5) & 31) << 3, bb = (key & 31) << 3;
  let off = 0;
  for (let i = 0; i < raw.length; i += 3) if (Math.max(Math.abs(raw[i] - br), Math.abs(raw[i + 1] - bg), Math.abs(raw[i + 2] - bb)) > 24) off++;
  return off / (raw.length / 3);
}
export function changed(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 40) n++;
  return n / (a.length / 3);
}

/* All the checks on one MP4. stills: { name -> png path } wanted for each chord's first block. */
export function verifyClip(file, plan, { pngFor } = {}) {
  const res = { ok: true, lines: [], frames: [] };
  const fail = (s) => { res.ok = false; res.lines.push('✗ ' + s); };
  const pass = (s) => res.lines.push('✓ ' + s);
  const p = probe(file);
  res.duration = p.duration;
  if (p.video.length === 1 && p.audio.length === 1) pass(`one video (${p.video[0].codec_name} ${p.video[0].width}x${p.video[0].height} ${p.video[0].pix_fmt}) and one audio stream (${p.audio[0].codec_name})`);
  else fail(`streams: ${p.video.length} video, ${p.audio.length} audio (want 1 and 1)`);
  const dl = p.duration - plan.videoSec;
  (Math.abs(dl) <= LEN_TOL_SEC ? pass : fail)(`length ${p.duration.toFixed(2)} s, plan ${plan.videoSec.toFixed(2)} s (${dl >= 0 ? '+' : ''}${dl.toFixed(2)} s; within ${LEN_TOL_SEC} s)`);
  /* Search from half a beat before the first strum: the last count-in click is a whole beat before it. */
  const o = onsetAfter(file, plan.firstStrumInVideo - plan.beat / 2);
  res.onsetErr = o.at == null ? null : o.at - plan.firstStrumInVideo;
  if (o.at == null) fail('no strum found in the sound after the title card');
  else (Math.abs(res.onsetErr) <= ONSET_TOL_SEC ? pass : fail)(`first strum at ${o.at.toFixed(3)} s, plan ${plan.firstStrumInVideo.toFixed(3)} s (${res.onsetErr >= 0 ? '+' : ''}${Math.round(res.onsetErr * 1000)} ms; within ${ONSET_TOL_SEC * 1000} ms)`);
  let prev = null;
  plan.blocks.forEach((b, i) => {
    const t = plan.firstStrumInVideo + (b.fromBar + 0.5) * plan.bar;
    const png = pngFor ? pngFor(b, i) : null;
    const raw = frameAt(file, t, png);
    const off = offBackground(raw);
    const fr = { i, name: b.name, t, off, png };
    if (off < BLANK_MIN) fail(`block ${i + 1} (${b.name}) at ${t.toFixed(2)} s looks blank (${(off * 100).toFixed(1)}% off the background)`);
    if (prev && prev.name !== b.name) {
      fr.diff = changed(prev.raw, raw);
      if (fr.diff < DIFF_MIN) fail(`block ${i + 1} (${b.name}) at ${t.toFixed(2)} s is the same picture as ${prev.name} (${(fr.diff * 100).toFixed(2)}% changed)`);
    }
    res.frames.push(fr);
    prev = { name: b.name, raw };
  });
  if (res.frames.every((f) => f.off >= BLANK_MIN) && res.frames.every((f) => f.diff == null || f.diff >= DIFF_MIN)) {
    const diffs = res.frames.filter((f) => f.diff != null).map((f) => (f.diff * 100).toFixed(1) + '%');
    pass(`${res.frames.length} of ${res.frames.length} chord frames not blank (min ${(Math.min(...res.frames.map((f) => f.off)) * 100).toFixed(0)}% off the background); ${diffs.length} changes each differ (${diffs.join(', ') || 'none'})`);
  }
  return res;
}
