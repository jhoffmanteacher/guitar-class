/* fv-clip/gif.mjs — `--gif`: an animated GIF beside the checked MP4, for a slide (Google Slides plays and loops an
   animated GIF placed in a PPTX by itself; a video needs the browser insert). No title card and no count-in: it
   starts on bar 1 (plan.firstStrumInVideo), so its first frame shows the first chord. 10 fps, 640 px wide, one
   64-colour palette for the whole clip (ffmpeg palettegen / paletteuse), looping forever. Over GIF_MAX_BYTES it is
   made again at 8 fps, then also at 560 px, and says so. Checked: ffprobe reads a gif, more than GIF_MIN_FRAMES
   frames, the loop count is 0 (forever). */
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync, renameSync, rmSync } from 'node:fs';

export const GIF_MAX_BYTES = 4 * 1024 * 1024, GIF_MIN_FRAMES = 20, GIF_COLOURS = 64;
export const GIF_TRIES = [{ fps: 10, width: 640 }, { fps: 8, width: 640 }, { fps: 8, width: 560 }];

/* The loop count of the NETSCAPE2.0 block (0 = forever), or null when the GIF has none (plays once). */
export function gifLoopCount(buf) {
  const i = buf.indexOf('NETSCAPE2.0');
  if (i < 0 || buf[i + 11] !== 3 || buf[i + 12] !== 1) return null;
  return buf.readUInt16LE(i + 13);
}

export function gifFrames(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,nb_read_frames,width', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) return { codec: null, frames: 0, width: 0 };
  const s = (JSON.parse(r.stdout).streams || [])[0] || {};
  return { codec: s.codec_name || null, frames: +s.nb_read_frames || 0, width: +s.width || 0 };
}

function encode(mp4, gif, startSec, { fps, width }) {
  const f = `fps=${fps},scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${GIF_COLOURS}:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', startSec.toFixed(3), '-i', mp4, '-an', '-filter_complex', f, '-loop', '0', gif], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('fv-clip: ffmpeg could not make the GIF: ' + String(r.stderr).trim().split('\n').slice(-2).join(' '));
}

/* Makes `gif` from `mp4` starting at startSec. Returns { ok, file, bytes, frames, fps, width, tries, lines }. */
export function makeGif(mp4, gif, startSec) {
  const lines = [];
  let got = null;
  for (const t of GIF_TRIES) {
    const tmp = gif + '.part.gif';
    encode(mp4, tmp, startSec, t);
    const bytes = statSync(tmp).size;
    got = { ...t, bytes, tmp };
    if (bytes <= GIF_MAX_BYTES) break;
    lines.push(`GIF at ${t.fps} fps ${t.width} px is ${(bytes / 1048576).toFixed(1)} MB (over ${GIF_MAX_BYTES / 1048576} MB): trying smaller`);
  }
  renameSync(got.tmp, gif);
  const p = gifFrames(gif), loop = gifLoopCount(readFileSync(gif));
  const res = { file: gif, bytes: got.bytes, frames: p.frames, fps: got.fps, width: p.width, loop, lines, ok: true };
  const fail = (s) => { res.ok = false; lines.push('✗ ' + s); };
  if (got.bytes > GIF_MAX_BYTES) lines.push(`GIF is still ${(got.bytes / 1048576).toFixed(1)} MB at ${got.fps} fps ${got.width} px (over the ${GIF_MAX_BYTES / 1048576} MB target): kept`);
  if (got.fps !== GIF_TRIES[0].fps || got.width !== GIF_TRIES[0].width) lines.push(`GIF dropped to ${got.fps} fps, ${got.width} px to stay under ${GIF_MAX_BYTES / 1048576} MB`);
  if (p.codec !== 'gif') fail(`GIF: ffprobe reads ${p.codec || 'nothing'}, not gif`);
  if (!(p.frames > GIF_MIN_FRAMES)) fail(`GIF: ${p.frames} frames (want more than ${GIF_MIN_FRAMES})`);
  if (loop !== 0) fail(`GIF: loop count ${loop == null ? 'missing (plays once)' : loop} (want 0, forever)`);
  if (res.ok) lines.push(`✓ GIF: gif, ${p.frames} frames at ${got.fps} fps, ${p.width} px wide, loops forever (loop 0), ${(got.bytes / 1048576).toFixed(2)} MB`);
  if (!res.ok) rmSync(gif, { force: true });
  return res;
}
