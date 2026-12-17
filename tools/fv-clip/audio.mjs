/* fv-clip/audio.mjs — the clip's sound: strums built from the site's own recorded notes
   (audio/guitar-note-<midi>-<name>.mp3), mixed in Node, written as one WAV (exact timing: no encoder delay).

   A down strum plays the chord's sounding strings low to high, STRUM_GAP_SEC apart; an up strum (eighths only) the
   top 3-4 strings high to low, UP_GAIN as loud. Each strum's notes ring until the next strum starts, then fade out
   over CHOKE_SEC (a strummed guitar's own damping). The count-in clicks are short sine ticks. Bar 1 beat 1 of the
   plan is the first down strum's lowest string, at exactly plan.anchor seconds into the file. */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const RATE = 44100;
export const STRUM_GAP_SEC = 0.012, UP_GAIN = 0.7, CHOKE_SEC = 0.04, CLICK_GAIN = 0.35, PEAK = 0.89;   // PEAK: -1 dBFS

/* One sample file as mono float32 at RATE (ffmpeg). */
export function decode(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`fv-clip: ffmpeg could not decode ${file}: ${String(r.stderr).trim()}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4).slice();
}

/* The voices of one strum: [{ midi, at }] (seconds). */
export function strumVoices(strum, chord) {
  const midis = chord.strings.map((x) => x.midi);   // low E first
  if (strum.dir === 'down') return midis.map((m, i) => ({ midi: m, at: strum.t + i * STRUM_GAP_SEC, gain: 1 }));
  const top = midis.slice(midis.length >= 5 ? -4 : -3).reverse();
  return top.map((m, i) => ({ midi: m, at: strum.t + i * STRUM_GAP_SEC, gain: UP_GAIN }));
}

export function buildAudio(plan, table, samples, root) {
  const byName = new Map(table.map((c) => [c.name, c]));
  const n = Math.ceil(plan.audioSec * RATE);
  const out = new Float32Array(n);
  const cache = new Map();
  const pcm = (midi) => {
    if (!samples[midi]) throw new Error(`fv-clip: no sample file for MIDI ${midi}`);
    if (!cache.has(midi)) cache.set(midi, decode(join(root, samples[midi])));
    return cache.get(midi);
  };
  plan.strums.forEach((st, k) => {
    const next = plan.strums[k + 1];
    const stopAt = next ? next.t : plan.audioSec;
    for (const v of strumVoices(st, byName.get(st.name))) {
      const src = pcm(v.midi), a = Math.round(v.at * RATE);
      const end = Math.min(n, a + src.length, Math.round((stopAt + CHOKE_SEC) * RATE));
      const fadeFrom = Math.round(stopAt * RATE), fadeLen = CHOKE_SEC * RATE;
      for (let i = a; i < end; i++) {
        const g = i < fadeFrom ? 1 : Math.max(0, 1 - (i - fadeFrom) / fadeLen);
        out[i] += src[i - a] * v.gain * g;
      }
    }
  });
  /* Normalise the strums to PEAK, then add the clicks at a fixed level under it. */
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < n; i++) out[i] *= PEAK / peak;
  for (const c of plan.clicks) {
    const a = Math.round(c.t * RATE), len = Math.round(0.03 * RATE), f = c.accent ? 1500 : 1000;
    for (let i = 0; i < len && a + i < n; i++) out[a + i] += CLICK_GAIN * Math.sin(2 * Math.PI * f * i / RATE) * (1 - i / len);
  }
  return out;
}

/* 16-bit PCM mono WAV. */
export function wavBytes(f32) {
  const data = Buffer.alloc(f32.length * 2);
  for (let i = 0; i < f32.length; i++) data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(f32[i] * 32767))), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
export function writeWav(file, f32) { writeFileSync(file, wavBytes(f32)); }
