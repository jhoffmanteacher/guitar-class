/* tools/song-build/level.mjs — the one levelled copy of a record (moved unchanged from tools/new-playalong.mjs's
   --built mode, 2026-12-17, so the spec-v2 card mode makes its ONE file the same way). */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/* The audio: Python, so the meter, the limiter, the gain iteration, the ceiling search and the checks are
   tools/loudness.py's own (imported, with its encode swapped for the 192k one) and the tuning is
   tools/playalong-measure.py's TUNING. Prints one JSON line on stdout; progress on stderr. */
export const LEVEL_PY = String.raw`
import json, math, os, sys, importlib.util
from pathlib import Path
TOOLS, A = sys.argv[1], json.loads(sys.argv[2])
sys.path.insert(0, TOOLS)
import loudness as L

def done(**kw):
    print(json.dumps(kw))
    sys.exit(0 if kw.get('ok') else 1)

shift = float(A.get('cents') or 0)
# the file name's tuning, in cents from A = 440: 0, or a record left AS RECORDED (a heavily distorted one is never
# rubberbanded: song-build's tuning-distorted "leave", Maggot Brain's 433). The 10-cent checks are against it, so a
# record kept at its own pitch is levelled and proven unchanged instead of refused (closed loop, 2026-12-17).
hz = float(A.get('hz') or 440)
home = 1200 * math.log2(hz / 440.0)
PITCH = 'rubberband=pitch=%.6f:formant=preserved' % (2 ** (-shift / 1200))   # the card mode's shift
RATES = (32000, 44100, 48000)   # MPEG-1 Layer III, where 192k exists

def cmd(src, dst, gain, limit, sr, ch):
    return ['ffmpeg', '-hide_banner', '-v', 'error', '-y', '-i', src, '-map', '0:a:0',
            '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0',
            '-af', gain + ',' + limit, '-c:a', 'libmp3lame', '-b:a', '192k',
            '-ar', sr, '-ac', ch, dst]

def shift_cmd(src, dst, sr, ch):
    return ['ffmpeg', '-hide_banner', '-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-af', PITCH,
            '-c:a', 'pcm_f32le', '-ar', sr, '-ac', ch, dst]

def hp_decode(path, seconds):
    # the shift's timing: loudness.py's alignment on the part above 2 kHz (clicks, picks, cymbals). A pitch
    # shift moves every tone, so on held notes the full-band correlation peaks a period or two off (measured
    # -17 ms on made-up tones that the high-passed one reads at +0.2, 2026-11-14).
    import numpy as np, subprocess
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-t', str(seconds), '-af',
                        'highpass=f=2000:poles=2,highpass=f=2000:poles=2', '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)

def probe(p):
    j = json.loads(L.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
                          'stream=sample_rate,channels,bit_rate:format=duration', '-of', 'json', str(p)]).stdout)
    st = j['streams'][0]
    return int(st['sample_rate']), int(st['channels']), float(j['format']['duration']), st

try:
    if A.get('plan'):
        sr, ch = '<the source rate>', '<the source channels>'
        if A.get('src'):
            sr, ch = (str(x) for x in probe(A['src'])[:2])
        lv = A.get('src') or '<upload.mp3>'
        sh = shift_cmd(lv, '<shifted>.wav', sr, ch) if shift else None
        done(ok=True, shift=sh, cmd=cmd('<shifted>.wav' if shift else lv, '<staged copy>.mp3', 'volume=<gain>dB',
                                        L.LIMITER.replace('{limit:.6f}', '<ceiling>'), sr, ch))
    _s = importlib.util.spec_from_file_location('playalong_measure', os.path.join(TOOLS, 'playalong-measure.py'))
    PM = importlib.util.module_from_spec(_s)
    _s.loader.exec_module(PM)
    src, out = Path(A['src']), Path(A['out'])
    sr, ch, dur_src, _ = probe(src)
    if sr not in RATES:
        done(ok=False, why='the upload is %d Hz: a 192k mp3 exists at 32000, 44100 and 48000 Hz only, and the copy keeps the source rate (no resample)' % sr)
    c_src, n_src = PM.tuning_cents(PM.BA.decode(str(src)))
    if c_src is None:
        done(ok=False, why='the tuning could not be read (playalong-measure.py TUNING)')
    if shift and abs(home) > 0.5:
        done(ok=False, why='a shifted copy is tuned to A = 440, so its name says 440 Hz, not %g' % hz)
    if abs(c_src - shift - home) > 10:
        done(ok=False, centsSrc=c_src, why='the record is %+.1f cents from A = %g%s: more than 10 cents off is not published. Put "cents": %.1f in the spec (the shift, as the card mode does)%s' % (c_src, hz, ' (%+.1f after the spec\'s %+g shift)' % (c_src - shift, shift) if shift else '', c_src, '' if home else ', or "hz" for a heavily distorted record left as recorded'))
    params = {'sr': sr, 'channels': ch}
    lv, slag = src, None          # what is levelled: the upload, or (with a shift) the shifted copy
    if shift:
        lv = out.with_name('shifted.wav')
        L.run(shift_cmd(str(src), str(lv), str(sr), str(ch)))
        keep = L.decode_mono
        L.decode_mono = hp_decode
        try:
            slag = L.alignment(src, lv, sr)[0]
        finally:
            L.decode_mono = keep
        if abs(slag) >= L.LAG_PASS_MS:
            done(ok=False, why='the %+g-cent shift moved the audio %+.1f ms (high-passed, first 40 s)' % (shift, slag))
    target = L.loudness_only(L.reference_file())
    before = L.measure(lv)

    def encode(src_, dst, gain_db, ceiling_db, params_, vbr_q=None):
        L.run(cmd(str(src_), str(dst), 'volume=%.3fdB' % gain_db, L.LIMITER.format(limit=10 ** (ceiling_db / 20)),
                  str(params_['sr']), str(params_['channels'])))
    L.encode = encode                       # encode_verified's ceiling search, on the 192k encode

    gain = first = target - before['I']
    for _ in range(8):                      # loudness.py's iteration: ONE gain, until the copy lands on the target
        used = gain
        after, ceil = L.encode_verified(lv, out, gain, params, None)
        miss = target - after['I']
        print('  at %+.2f dB: %.2f LUFS, ceiling %.2f' % (gain, after['I'], ceil), file=sys.stderr, flush=True)
        if abs(miss) <= L.LEVEL_AIM:
            break
        gain += miss
    lag, fit, resid = L.alignment(lv, out, sr)   # loudness.py's check: the copy against what was levelled
    sr_o, ch_o, dur_out, st_o = probe(out)
    mp = L.mp3_params(out)
    c_out, n_out = PM.tuning_cents(PM.BA.decode(str(out)))
    why = []
    d = after['I'] - target
    spread = None
    if abs(d) > L.LEVEL_PASS:
        if A.get('acceptSpread'):   # --accept-spread: Jonathan said level it anyway (song-build decisions.json "after")
            spread = round(d, 2)
            print('  %+.2f LU from the cure: outside the loudness test, accepted (--accept-spread)' % d, file=sys.stderr, flush=True)
        else:
            why.append('%+.2f LU from the cure (more than %.1f)' % (d, L.LEVEL_PASS))
    if after['sp'] > L.PEAK_MAX or after['tp'] > L.PEAK_MAX:
        why.append('peak %.2f dBFS (sample %.2f, true %.2f; over %.0f)' % (max(after['sp'], after['tp']), after['sp'], after['tp'], L.PEAK_MAX))
    if abs(after['len'] - before['len']) > L.LENGTH_PASS or abs(dur_out - dur_src) > L.LENGTH_PASS:
        why.append('length %+.3f s decoded, %+.3f s ffprobe' % (after['len'] - before['len'], dur_out - dur_src))
    if abs(lag) >= L.LAG_PASS_MS:
        why.append('lag %+.1f ms' % lag)
    if not mp['cbr'] or mp['kbps'] != 192 or str(st_o.get('bit_rate')) != '192000':
        why.append('not 192k constant bitrate (frames: %s, ffprobe stream bit_rate %s)' % ('CBR %sk' % mp['kbps'] if mp['cbr'] else 'VBR avg %.0fk' % mp['avg_kbps'], st_o.get('bit_rate')))
    if mp['sr'] != sr or sr_o != sr or mp['channels'] != ch or ch_o != ch:
        why.append('rate or channels changed: %d Hz %d ch -> %d Hz %d ch' % (sr, ch, sr_o, ch_o))
    if c_out is None or abs(c_out - home) > 10:
        why.append('the copy reads %s cents from A = %g (more than 10)' % ('no' if c_out is None else '%+.1f' % (c_out - home), hz))
    done(ok=not why, why='; '.join(why), target=target, beforeI=before['I'], afterI=after['I'], sp=after['sp'], tp=after['tp'],
         ceiling=ceil, gainDb=used, firstGain=first, lagMs=lag, lenDiff=after['len'] - before['len'], durSrc=dur_src,
         durOut=dur_out, centsSrc=c_src, centsOut=c_out, shift=shift, shiftLagMs=slag, sr=sr_o, channels=ch_o,
         frames='CBR %sk' % mp['kbps'] if mp['cbr'] else 'VBR', bitRate=st_o.get('bit_rate'), spreadAccepted=spread)
except RuntimeError as e:
    done(ok=False, why=str(e))
`;
/* Runs LEVEL_PY with tools/ of `root`; the JSON line it printed, or null (its stdout's tail on stderr). */
export function runLevelPy(root, a) {
  const r = spawnSync('python3', ['-c', LEVEL_PY, join(root, 'tools'), JSON.stringify(a)], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 24 });
  const line = (r.stdout || '').trim().split('\n').pop();
  try { return JSON.parse(line); } catch { console.error(`new-playalong: python3 exit ${r.status}: ${(r.stdout || '').slice(-400)}`); return null; }
}
