#!/usr/bin/env python3
"""song-analyze.py: THE RECORD, MEASURED BY CODE (play-along builder Part 2, 2026-12-17). One command reads Jonathan's
record and his chart and writes what a play-along card needs from the audio, each number with its evidence, plus a
FLAG for every place the record and the chart disagree. It decides no judgment call: it proposes, and the first pass
(or Jonathan) answers. The chart is the truth; the record only shows where it disagrees.

  python3 tools/song-analyze.py <record.mp3> --chart chart.txt --out DIR [--words words.json | --no-whisper]
         [--lang en|es] [--slug S] [--setup] [--track <SNIPPET_TRACKS key>]
  python3 tools/song-analyze.py --self-test       no record, no venv: the chord reader, the search, the beat settler
--track compares the bar times with a shipped track (how the Part 2 proof was run; printed only).

WHAT IT WRITES (into --out; never beside the record, never in the repo)
  analysis.json   the numbers (shape: the play-along builder's INTERFACE: record, tuning, distortion, meter, tempo,
                  beats, beatMap, bars, chordTimes, sections, flags). Same record + same chart + same words = the same
                  file, byte for byte (pinned libraries, no randomness; Whisper, when it runs here, is seeded).
  analysis.txt    the same, to read.
  words.json      only when it ran Whisper itself (song-check.py's shape; --words reuses one).
HOW (each step is the one a song thread did by hand, written once):
 1. Decode with ffmpeg (beat-audit.py's decoder), tuning (playalong-measure.py's tuning_cents), the pulse and how
    steady it is (playalong-measure.py's find_pulse / phase_track).
 2. THE COUNTED BEAT. The pulse is the fastest a room could count; the counted beat is half of it when the kick and
    the backbeat sit two pulses apart (kick on 1 and 3, snare on 2 and 4 of a beat that is two pulses: Ain't No
    Sunshine's pulse is 160, its beat 78). Evidence kept; a close call is a flag.
 3. BEATS (the model: aint-no-sunshine/beats.py): librosa's beat tracker started at the counted tempo, each beat
    snapped to an onset peak within 35 ms, then a robust straight-line fit over the nine beats around it; the first
    and last beats that wander dropped, and the beat carried on at the edge tempo over them and to both ends of the
    file (an intro of drums alone, a last chord left to ring). Two grids are tracked: on librosa's default onset
    envelope (drums) and on a note-onset one (constant-Q, median over the notes); the second is kept only when the
    chart's chord changes land on one beat of the bar over 1.1 x as regularly on it (step 6's lift). Maggot Brain,
    an arpeggio with no drums: 4.3 against 2.6; the default grid put its beats on the off-beats.
 4. PER BEAT: the bass note (the model: bass2.py: low-passed under 180 Hz, pyin 38-180 Hz) as a pitch-class share,
    and a chroma (librosa chroma_cqt, median over the beat).
 5. THE CHART ON THE BEATS: the chart's chords, in order, laid on the beats by a left-to-right Viterbi: each beat
    scores how well its BASS note and its chroma fit each chord (the bass first: ca-89 shipped a beat late when the
    overall sound placed the chords), and a chord over a sung word is pulled toward the beat that word is sung on
    (Whisper's word times). Consecutive equal chords are one chord to the search; each keeps its own time.
 6. THE METER AND BEAT 1: from the chord changes the search found: for 3, 4 and 6 beats a bar, how many times more
    often than chance they land on one beat of the bar (the lift, each change weighted by how long its chord lasts).
    Within 10 % of the best (a change every bar of 3 fits 3 and 6 alike), the bass hits decide (one strong low hit a
    bar), and a close call is a flag for Jonathan. Then the search runs again with bar lines known: a change costs
    0.25 x ln(how much rarer the first search found changes on that beat than on beat 1), at most 1; beat 1 = where
    the changes land most, searched again until it stops moving. Bar 1 = the bar line nearest the start of the
    chart's first chord; sung words before it are pickup beats. The last bar: the last whose beat 1 still sounds at a
    quarter of the song's median loudness, and at least the bar of the chart's last chord.
 7. ONE OFFSET: beat-audit.py's own measure of the map against the record (its median bar-line offset, less its
    ONSET_BIAS) moves the whole map, as Ain't No Sunshine (25 ms) and Just Like Heaven (27 ms) were moved by hand.
 8. GRID OR MAP: a straight line through the bar times; within 15 ms everywhere = a steady grid (anchor only),
    else the beat map (barTimes). The largest gap is kept either way.
 9. SECTIONS from the chart's @Section lines: the bar of each section's first chord, with where its singing starts.
10. DISTORTION: the crest factor (peak over RMS) of the 300-3000 Hz band in 200 ms windows, the 25th percentile
    of the loud windows (the most saturated quarter of the record). A heavily saturated guitar is nearly square: its
    crest falls. Calibrated 2026-12-17 on 12 records: both Maggot Brain files 2.80 (as recorded) and 2.90 (shifted);
    Ain't No Sunshine, Just Like Heaven and 8 backing tracks in audio/ 3.10 to 3.63 (the lowest: the cure 3.10,
    House of the Rising Sun 3.10). DISTORTED_BELOW = 3.0, half way. The margin is thin and two of the 12 are the
    same record: it marks a saturated, sustained guitar like Maggot Brain's, not every distorted guitar (Seven Nation
    Army reads 3.60). Spectral flatness was tried and does not separate Maggot Brain (it reads like Ain't No
    Sunshine). Over 10 cents AND distorted = a flag for Jonathan, never a shift.
ONE SET OF SETTINGS for every song (the constants below): nothing here is tuned per song.
SET-UP: librosa in the venv tools/song_common.py makes (shared with song-check.py, pinned versions); a cloud thread
makes it itself, elsewhere pass --setup. Nothing in checks.mjs needs it. Needs ffmpeg.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_sc = importlib.util.spec_from_file_location('song_common', os.path.join(HERE, 'song_common.py'))
SC = importlib.util.module_from_spec(_sc)
_sc.loader.exec_module(SC)

# ---------- the one set of settings ----------
SR = 22050
HOP = 256              # librosa beat tracking (beats.py)
CQT_LIFT = 1.10       # the note-onset (CQT) beats replace the default only when the chart's changes land on beat 1
                       # this much more regularly on them (a record with no drums: Maggot Brain)
SNAP_S = 0.035         # a beat moves to an onset peak this close
SETTLE_N, SETTLE_TOL = 8, 0.05
SMOOTH_HALF = 4        # the robust line through 2*4+1 beats
BASS_SR, BASS_HOP, BASS_CUT = 11025, 128, 180.0
W_BASS, W_CHROMA = 1.0, 1.0
FEAT_SPAN = 0.5        # the bass note and the chroma of a beat are read over its first half: a push on the "and"
                       # (Just Like Heaven's bass plays the next root on the last eighth) belongs to the next beat
QUIET = 0.25           # a beat under this share of the median loudness is quiet
PREPOST = 0.5          # what playing no chord costs on a loud beat
W_WORD = 0.15          # a chord one beat from its word costs this; two beats 0.6, then 0.6 a beat more
METRIC_W = 0.25        # pass 2: a change on beat p costs METRIC_W * ln(share of beat 1 / share of beat p), the
                       # shares being where the first pass put the changes (a song that changes on beat 1 almost
                       # always makes a mid-bar change dear; Ain't No Sunshine's beat-3 and beat-4 changes stay cheap)
METRIC_CAP = 1.0
KICK_STRONG, SNARE_MIN = 1.3, 1.05
METER_TIE = 0.10
STEADY_MS = 15.0
DISTORT_LO, DISTORT_HI = 300.0, 3000.0
DISTORTED_BELOW = 3.0
DISTORT_PCT = 25       # the most saturated quarter of the record's loud 200 ms windows
SHIFT_CENTS = 10.0
FOUND = 0.55           # a chart line matching the record this well counts as sung (song-check.py's FOUND)
NAMES = 'C C# D D# E F F# G G# A A# B'.split()
PCN = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def parse_chord(name):
    """'F#m7' -> (root pc, bass pc, template pcs). Sevenths and extensions fold into the triad (Em7 = Em)."""
    m = re.match(r'^([A-G])([#b]?)([^/]*)(?:/([A-G][#b]?))?$', name)
    if not m:
        return None
    root = (PCN[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)) % 12
    q = m.group(3)
    if q.startswith('5'):
        iv = [0, 7]
    elif q.startswith('dim'):
        iv = [0, 3, 6]
    elif q.startswith('aug') or q.startswith('+'):
        iv = [0, 4, 8]
    elif 'sus2' in q:
        iv = [0, 2, 7]
    elif 'sus' in q:
        iv = [0, 5, 7]
    elif q.startswith('m') and not q.startswith('maj'):
        iv = [0, 3, 7]
    else:
        iv = [0, 4, 7]
    bass = root
    if m.group(4):
        b = m.group(4)
        bass = (PCN[b[0]] + (1 if b[1:] == '#' else -1 if b[1:] == 'b' else 0)) % 12
    return root, bass, sorted({(root + i) % 12 for i in iv})


def r3(x):
    return None if x is None else round(float(x), 3)


def load_tools():
    sys.path.insert(0, HERE)   # beat-audit.py imports song_files by name
    sp = importlib.util.spec_from_file_location('playalong_measure', os.path.join(HERE, 'playalong-measure.py'))
    pm = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(pm)
    return pm, pm.BA


# ---------- the beats ----------
def onset_env(np, librosa, y, mode):
    if mode == 'mel':
        return librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
    C = librosa.amplitude_to_db(np.abs(librosa.cqt(y, sr=SR, hop_length=HOP, n_bins=84,
                                                    fmin=librosa.note_to_hz('C2'))), ref=np.max)
    cq = librosa.onset.onset_strength(S=C, sr=SR, hop_length=HOP, aggregate=np.median)
    return cq


def track_beats(np, librosa, y, felt, mode):
    oenv = onset_env(np, librosa, y, mode)
    _, bf = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=HOP, start_bpm=felt, tightness=200)
    bt = librosa.frames_to_time(bf, sr=SR, hop_length=HOP)
    pk = librosa.util.peak_pick(oenv, pre_max=3, post_max=3, pre_avg=5, post_avg=5, delta=0.3, wait=3)
    pt = librosa.frames_to_time(pk, sr=SR, hop_length=HOP)
    sn = bt.copy()
    for i, t in enumerate(bt):
        j = int(np.argmin(np.abs(pt - t))) if len(pt) else 0
        if len(pt) and abs(pt[j] - t) < SNAP_S:
            sn[i] = pt[j]
    sm = sn.copy()
    for i in range(len(sm)):
        a, b = max(0, i - SMOOTH_HALF), min(len(sm), i + SMOOTH_HALF + 1)
        xx = np.arange(a, b)
        yy = sn[a:b]
        p = np.polyfit(xx, yy, 1)
        r = yy - np.polyval(p, xx)
        keep = np.abs(r) < max(0.02, 2 * np.median(np.abs(r)))
        if keep.sum() >= 4:
            p = np.polyfit(xx[keep], yy[keep], 1)
        sm[i] = np.polyval(p, i)
    return bt, sm


def settle(np, sm):
    """The tracker's first and last few beats wander (a drum intro, a last chord left to ring). Beats before the
    first SETTLED beat (the next SETTLE_N intervals all within SETTLE_TOL of their median) and after the last one
    are dropped; extend_beats() carries the beat over them (Just Like Heaven's first bar lines, by hand, 2026-12-12)."""
    d = np.diff(sm)
    ok = [i for i in range(len(d) - SETTLE_N + 1)
          if np.all(np.abs(d[i:i + SETTLE_N] / np.median(d[i:i + SETTLE_N]) - 1) <= SETTLE_TOL)]
    if not ok:
        return sm, 0, 0
    a, b = ok[0], ok[-1] + SETTLE_N
    return sm[a:b + 1], a, len(sm) - 1 - b


def extend_beats(np, sm, dur):
    """Carry the beat on past where the tracker stopped, at the edge's own tempo, to both ends of the file."""
    p0 = float(np.median(np.diff(sm[:9])))
    p1 = float(np.median(np.diff(sm[-9:])))
    pre = []
    t = sm[0] - p0
    while t > 0.02:
        pre.append(t)
        t -= p0
    post = []
    t = sm[-1] + p1
    while t < dur - 0.02:
        post.append(t)
        t += p1
    return np.concatenate([np.array(pre[::-1]), sm, np.array(post)]), len(pre), len(post)


# ---------- per-beat features ----------
def bass_frames(np, librosa, x22):
    import scipy.signal as ss
    y = ss.resample_poly(np.asarray(x22, dtype=np.float64), BASS_SR, SR)
    b, a = ss.butter(4, BASS_CUT / (BASS_SR / 2))
    yl = ss.filtfilt(b, a, y)
    f0, vf, vp = librosa.pyin(yl, fmin=38, fmax=180, sr=BASS_SR, frame_length=2048, hop_length=BASS_HOP)
    t = librosa.times_like(f0, sr=BASS_SR, hop_length=BASS_HOP)
    pc = np.where(vf, np.round(librosa.hz_to_midi(np.where(vf, f0, 100.0))).astype(int) % 12, -1)
    return t, pc, vf


def beat_bass(np, frames, beats, dur):
    t, pc, vf = frames
    edges = np.concatenate([beats, [min(dur, beats[-1] + (beats[-1] - beats[-2]))]])
    H = np.zeros((len(beats), 12))
    for i in range(len(beats)):
        m = (t >= edges[i]) & (t < edges[i] + FEAT_SPAN * (edges[i + 1] - edges[i]))
        tot = m.sum()
        if tot == 0:
            continue
        for k in pc[m & vf]:
            H[i, k] += 1.0
        # a share of the voiced frames; a beat with little voiced bass counts less
        H[i] /= max((m & vf).sum(), 0.25 * tot)
    return H


def chroma_frames(np, librosa, y):
    C = librosa.feature.chroma_cqt(y=y, sr=SR, hop_length=512)
    return C, librosa.frames_to_time(np.arange(C.shape[1]), sr=SR, hop_length=512)


def beat_chroma(np, frames, beats, dur):
    C, ft = frames
    edges = np.concatenate([beats, [min(dur, beats[-1] + (beats[-1] - beats[-2]))]])
    out = np.zeros((len(beats), 12))
    for i in range(len(beats)):
        m = (ft >= edges[i]) & (ft < edges[i] + FEAT_SPAN * (edges[i + 1] - edges[i]))
        if m.sum():
            v = np.median(C[:, m], axis=1)
            out[i] = v / (np.linalg.norm(v) + 1e-9)
    return out


def beat_loud(np, x, beats, dur):
    edges = np.concatenate([beats, [min(dur, beats[-1] + (beats[-1] - beats[-2]))]])
    r = np.zeros(len(beats))
    for i in range(len(beats)):
        s = x[int(edges[i] * SR):max(int(edges[i] * SR) + 1, int(edges[i + 1] * SR))]
        r[i] = float(np.sqrt(np.mean(s * s))) if len(s) else 0.0
    return r


def env_at(np, env, fps, times, w=0.03):
    return np.array([env[max(0, int((t - w) * fps)):max(1, int((t + w) * fps) + 1)].max() if int((t - w) * fps) < len(env)
                     else 0.0 for t in times])


# ---------- the counted beat ----------
def beat_level(np, E, fps, ph, P, dur):
    n = int((dur - ph) / P)
    pt = ph + np.arange(n) * P
    idx = np.arange(n)

    def prof(v):
        p = np.array([v[idx % 4 == j].mean() for j in range(4)])
        return p / (p.mean() + 1e-12)
    low = prof(env_at(np, E['low'], fps, pt))
    hi = prof(env_at(np, E['mid'], fps, pt) + env_at(np, E['high'], fps, pt))
    kick = int(np.argmax(low))
    others = [j for j in range(4) if j != kick]
    snare = max(others, key=lambda j: hi[j])
    halve = bool(low[kick] >= KICK_STRONG and (snare - kick) % 4 == 2 and hi[snare] >= SNARE_MIN)
    close = bool(abs(low[kick] - KICK_STRONG) < 0.1 or ((snare - kick) % 4 == 2 and abs(hi[snare] - SNARE_MIN) < 0.03))
    return halve, close, {'lowEvery4': [round(float(v), 2) for v in low], 'highEvery4': [round(float(v), 2) for v in hi],
                          'kickPulse': kick, 'backbeatPulse': snare,
                          'rule': 'beat = 2 pulses when the strongest low hit (>= %.1f x mean) has the strongest '
                                  'high hit (>= %.2f) two pulses after it' % (KICK_STRONG, SNARE_MIN)}


# ---------- the chart ----------
def chart_tokens(rows, W):
    """Every chart chord in order, with the time of the word it sits over when that word was heard."""
    rec = [w for s in (W or {}).get('segments', []) for w in s['words']]
    rn = [SC.norm(w['word']) for w in rec]
    toks, lines, pos = [], [], 0
    for ri, row in enumerate(rows):
        cmap, hit, sc = {}, None, None
        if row['words'] and rec:
            cw = [SC.norm(w) for _, _, w in row['words']]
            sc, hit = SC.match_line(cw, rn, pos)
            if sc >= FOUND and hit is not None:
                st, ln = hit
                pos = st + ln
                cmap = SC.word_map(cw, rn, st, ln)
            else:
                hit = None
        lines.append({'row': ri, 'section': row['section'], 'sung': bool(row['words']), 'score': r3(sc),
                      't': r3(rec[hit[0]]['start']) if hit else None,
                      'end': r3(rec[hit[0] + hit[1] - 1]['end']) if hit else None})
        for col, ch in row['chords']:
            wi = SC.chord_word(row, col) if row['words'] else None
            wt = rec[cmap[wi]]['start'] if (wi is not None and wi in cmap) else None
            we = rec[cmap[wi]]['end'] if (wi is not None and wi in cmap) else None
            toks.append({'chord': ch, 'row': ri, 'section': row['section'], 'wordT': wt, 'wordEnd': we,
                         'word': row['words'][wi][2] if wi is not None else None, 'lyricless': not row['words']})
    return toks, lines, rec


def word_pen(np, d):
    d = np.abs(d)
    return np.where(d <= 2, W_WORD * d * d, 4 * W_WORD + 4 * W_WORD * (d - 2))


def viterbi(np, em, pre, entry, mins=None):
    """em: beats x M (chord groups), pre: beats (the score of no chord), entry: beats x M (cost of a group starting
    on that beat), mins: the fewest beats each group may last (default 1). States: before, each group (a chain of
    mins[j] steps, so it cannot end sooner), after. Returns the start beat of each group, and the beat the 'after'
    state starts (len(beats) if never)."""
    B, M = em.shape
    mins = [1] * M if mins is None else [max(1, int(m)) for m in mins]
    col = [0]                      # the emission column of each state (0 = no chord)
    first, lastst = [], []
    for j in range(M):
        first.append(len(col))
        col += [j + 1] * mins[j]
        lastst.append(len(col) - 1)
    col.append(0)
    S = len(col)
    col = np.array(col)
    NEG = -1e18
    Ecol = np.concatenate([pre[:, None], em], 1)
    E = Ecol[:, col]
    ent = np.zeros((B, S))
    for j in range(M):
        ent[:, first[j]] = entry[:, j]
    can_stay = np.zeros(S, dtype=bool)
    can_stay[0] = can_stay[S - 1] = True
    can_stay[lastst] = True
    dp = np.full(S, NEG)
    dp[0] = E[0, 0]
    dp[1] = E[0, 1] - ent[0, 1]
    back = np.zeros((B, S), dtype=np.int8)   # 0 stay, 1 advance
    for b in range(1, B):
        stay = np.where(can_stay, dp, NEG)
        adv = np.full(S, NEG)
        adv[1:] = dp[:-1] - ent[b, 1:]
        choose = adv > stay
        back[b] = choose
        dp = np.where(choose, adv, stay) + E[b]
    s = S - 1 if dp[S - 1] >= dp[lastst[-1]] else lastst[-1]
    starts = [None] * S
    for b in range(B - 1, 0, -1):
        if back[b, s]:
            starts[s] = b
            s -= 1
    if s > 0:
        starts[s] = 0
    gst = [starts[f] if starts[f] is not None else 0 for f in first]
    after = starts[S - 1] if starts[S - 1] is not None else B
    return gst, after


def self_test():
    """No record and no venv (numpy only): the chord reader, the search and the beat settler on made-up numbers."""
    import numpy as np
    bad = []
    for name, want in (('Am', (9, 9, [0, 4, 9])), ('F#m7', (6, 6, [1, 6, 9])), ('C/G', (0, 7, [0, 4, 7])),
                       ('A5', (9, 9, [4, 9])), ('Bb', (10, 10, [2, 5, 10])), ('Dsus4', (2, 2, [2, 7, 9]))):
        got = parse_chord(name)
        if got != want:
            bad.append('parse_chord(%s) = %r, want %r' % (name, got, want))
    # three chords of 4, 2 and 6 beats after 3 beats of nothing and before 2: the search must find 3, 7, 9 and 15
    truth = [None] * 3 + [0] * 4 + [1] * 2 + [2] * 6 + [None] * 2
    em = np.array([[0.0 if t == j else -1.0 for j in range(3)] for t in truth])
    pre = np.array([0.0 if t is None else -1.0 for t in truth])
    st, after = viterbi(np, em, pre, np.zeros_like(em))
    if list(st) != [3, 7, 9] or after != 15:
        bad.append('viterbi starts %r after %r, want [3, 7, 9] 15' % (st, after))
    st, after = viterbi(np, em, pre, np.zeros_like(em), [4, 4, 1])   # the second chord may not be shorter than 4
    if st[2] - st[1] < 4:
        bad.append('viterbi with mins let a chord last %d beats' % (st[2] - st[1]))
    sm = np.concatenate([[0.0, 0.5], 0.9 + 0.4 * np.arange(20)])
    kept, a, b = settle(np, sm)
    if a != 1 or abs(kept[0] - 0.5) > 1e-9:
        bad.append('settle dropped %d (kept from %.2f), want 1 (from 0.50)' % (a, kept[0]))
    print('song-analyze self-test: ' + ('ok (chords, search, beat settling)' if not bad else 'FAIL\n  ' + '\n  '.join(bad)))
    return 1 if bad else 0


def main():
    argv = sys.argv[1:]
    if argv == ['--self-test']:
        sys.exit(self_test())
    ap = argparse.ArgumentParser(description='Measure a record against a chart: beats, bars from the bass, chords, sections.')
    ap.add_argument('record')
    ap.add_argument('--chart', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--words', help='a words.json from song-check.py (or an earlier run); else Whisper runs here')
    ap.add_argument('--no-whisper', action='store_true', help='no word times (the chords are placed by the record alone)')
    ap.add_argument('--lang', default=None)
    ap.add_argument('--slug')
    ap.add_argument('--setup', action='store_true', help='allow making the venv outside a cloud thread')
    ap.add_argument('--track', help='a SNIPPET_TRACKS key: print how far the bar times are from that shipped track '
                                    '(stdout only; analysis.json does not change)')
    a = ap.parse_args(argv)
    rec_path = os.path.abspath(a.record)
    if not os.path.exists(rec_path):
        sys.exit('song-analyze: no such file ' + rec_path)
    out = os.path.abspath(a.out)
    if os.path.dirname(rec_path) == out:
        sys.exit('song-analyze: --out must not be the folder the record is in')
    whisper = not (a.words or a.no_whisper)
    mods, pins = ['librosa', 'scipy'], list(SC.ANALYZE_PINS)
    if whisper:
        os.environ.setdefault('HF_HUB_DISABLE_XET', '1')
        mods.append('faster_whisper')
        pins.append(SC.FW_PIN)
    SC.bootstrap(__file__, argv, a.setup, mods, pins,
                 'song-analyze: librosa is not installed. In a cloud thread it sets itself up; elsewhere pass --setup '
                 'to make ' + SC.VENV,
                 'song-analyze: making or completing ' + SC.VENV + ' (about a minute, once)')
    import numpy as np
    import librosa
    import scipy.signal as ss
    np.random.seed(0)
    os.makedirs(out, exist_ok=True)
    PM, BA = load_tools()
    slug = a.slug or re.sub(r'[^a-z0-9]+', '-', os.path.splitext(os.path.basename(rec_path))[0].lower()).strip('-')
    flags = []

    def flag(kind, question, proposed, evidence, confidence, owner='first-pass'):
        n = sum(1 for f in flags if f['kind'] == kind) + 1
        flags.append({'id': '%s-%d' % (kind, n), 'kind': kind, 'question': question, 'proposed': proposed,
                      'evidence': evidence, 'confidence': round(float(confidence), 2), 'owner': owner})

    # 1. the file, tuning, pulse
    sha = hashlib.sha256(open(rec_path, 'rb').read()).hexdigest()
    x = BA.decode(rec_path)
    dur = len(x) / SR
    cents, npk = PM.tuning_cents(x)
    cents = float(cents or 0.0)
    E = BA.onset_envelopes(x)
    tick, tph, R, pbpm, ph, d = PM.find_pulse(E['all'], E['low'])
    P = 60.0 / pbpm
    tr = PM.phase_track(E['all'], tick, tph)
    worst = max((abs(v) for _, v in tr if v is not None), default=0.0)

    # distortion
    b, aa = ss.butter(4, [DISTORT_LO / (SR / 2), DISTORT_HI / (SR / 2)], 'band')
    yb = ss.filtfilt(b, aa, x)
    nw = int(0.2 * SR)
    seg = yb[:len(yb) // nw * nw].reshape(-1, nw)
    rr = np.sqrt((seg ** 2).mean(1))
    ok = rr > QUIET * np.median(rr)
    crest = float(np.percentile(np.abs(seg[ok]).max(1) / (rr[ok] + 1e-12), DISTORT_PCT))
    distorted = crest < DISTORTED_BELOW

    # 2. the counted beat
    halve, close, lvl_ev = beat_level(np, E, BA.FPS, ph, P, dur)
    felt = pbpm / 2 if halve else pbpm
    lvl_ev.update({'pulseBpm': round(pbpm, 3), 'tickBpm': round(tick, 3), 'countedBpm': round(felt, 3), 'halved': halve})
    if close:
        flag('beat-level', 'Is the counted beat %.0f a minute (the tool\'s reading) or %.0f?' % (felt, felt * 2 if halve else felt / 2),
             round(felt, 1), lvl_ev, 0.5)

    y = x.astype(np.float32)
    # 5. the chart
    rows = SC.parse_chart(a.chart)
    W = None
    if a.words:
        W = json.load(open(a.words))
    elif whisper:
        try:
            import ctranslate2
            ctranslate2.set_random_seed(0)
        except Exception:
            pass
        sp = importlib.util.spec_from_file_location('song_check', os.path.join(HERE, 'song-check.py'))
        SCK = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(SCK)
        W = SCK.transcribe(rec_path, a.lang)
        json.dump(W, open(os.path.join(out, 'words.json'), 'w'), indent=1, ensure_ascii=False)
    toks, lines, recw = chart_tokens(rows, W)
    if not toks:
        sys.exit('song-analyze: the chart has no chords (! lines)')
    for t in toks:
        pc = parse_chord(t['chord'])
        if pc is None:
            sys.exit('song-analyze: cannot read the chord %r in the chart' % t['chord'])
    names = sorted({t['chord'] for t in toks}, key=lambda c: [tk['chord'] for tk in toks].index(c))
    info = {c: parse_chord(c) for c in names}
    tmpl = {}
    for c in names:
        v = np.zeros(12)
        v[info[c][2]] = 1.0
        tmpl[c] = v / np.linalg.norm(v)
    groups = []
    for i, t in enumerate(toks):
        if groups and groups[-1]['chord'] == t['chord']:
            groups[-1]['toks'].append(i)
        else:
            groups.append({'chord': t['chord'], 'toks': [i]})
    M = len(groups)
    # 4. per-beat features: frame data once, read per beat grid
    BF = bass_frames(np, librosa, y)
    CF = chroma_frames(np, librosa, y)

    def on_grid(mode):
        """3-6 on one beat grid: the beats, the features, the first search and the meter."""
        raw, sm = track_beats(np, librosa, y, felt, mode)
        sm, drop0, drop1 = settle(np, sm)
        beats, npre, npost = extend_beats(np, sm, dur)
        B = len(beats)
        bl = float(np.median(np.diff(sm)))
        H = beat_bass(np, BF, beats, dur)
        CH = beat_chroma(np, CF, beats, dur)
        loud = beat_loud(np, x, beats, dur)
        q = np.clip(1.0 - loud / (QUIET * np.median(loud) + 1e-12), 0.0, 1.0)
        lowhit = env_at(np, E['low'], BA.FPS, beats)
        bass_s = {c: H[:, info[c][1]] for c in names}
        chr_s = {c: CH @ tmpl[c] for c in names}
        allb = np.stack([bass_s[c] for c in names], 1)
        allc = np.stack([chr_s[c] for c in names], 1)
        rel = {c: W_BASS * (bass_s[c] - allb.max(1)) + W_CHROMA * (chr_s[c] - allc.max(1)) for c in names}
        em = np.stack([rel[g['chord']] - PREPOST * q for g in groups], 1)
        pre = -PREPOST * (1.0 - q)
        wpen = np.zeros((B, M))
        for j, g in enumerate(groups):
            wt, we = toks[g['toks'][0]]['wordT'], toks[g['toks'][0]]['wordEnd']
            if wt is not None:
                # anywhere from the word's start to half a beat before its end costs nothing: Whisper stretches the
                # first word after a pause back across the pause (song-check.py), so a long word's start is not its beat
                hi = max(wt, we - 0.5 * bl)
                dd = np.where(beats < wt, wt - beats, np.where(beats > hi, beats - hi, 0.0))
                wpen[:, j] = word_pen(np, dd / bl)

        # pass 1: no bar lines yet
        st1, after1 = viterbi(np, em, pre, wpen)

        # 6. meter and beat 1
        ends1 = list(st1[1:]) + [after1]
        dur1 = np.array([max(1, e - s) for s, e in zip(st1, ends1)])
        meter_ev = {}
        for k in (3, 4, 6):
            wv = np.minimum(dur1, 2 * k).astype(float)
            ph_w = np.array([wv[(np.array(st1) % k) == p].sum() for p in range(k)])
            s_chg = float(ph_w.max() / (ph_w.sum() + 1e-12))
            use = q < 0.5
            lp = np.array([lowhit[use & (np.arange(B) % k == p)].mean() for p in range(k)])
            top = int(np.argmax(lp))
            s_low = float((lp[top] - np.delete(lp, top).mean()) / (lp.mean() + 1e-12))
            meter_ev[k] = {'chordChangeShare': round(s_chg, 3), 'changePhase': int(np.argmax(ph_w)),
                           'lowAccent': round(s_low, 3), 'lowPhase': top,
                           'lowProfile': [round(float(v / (lp.mean() + 1e-12)), 2) for v in lp]}
        # a bar of k beats: the chord changes land on one beat of the k far more often than chance (lift = share x k:
        # 1 = chance). Within METER_TIE of the best lift (a change every 12 beats fits 3, 4 and 6; a change every bar
        # of 3 fits 3 and 6), the bass decides: one strong low hit a bar.
        for k in (3, 4, 6):
            meter_ev[k]['lift'] = round(meter_ev[k]['chordChangeShare'] * k, 3)
        best = max(meter_ev[k]['lift'] for k in (3, 4, 6))
        tied = [k for k in (3, 4, 6) if meter_ev[k]['lift'] >= (1 - METER_TIE) * best]
        bpb = max(tied, key=lambda k: meter_ev[k]['lowAccent'])
        how = ('the chord changes (they land on one beat of %d %.1f times as often as chance)' % (bpb, meter_ev[bpb]['lift'])
               if len(tied) == 1 else 'the bass hits (the chord changes fit %s beats a bar alike)'
               % ' and '.join('%d' % k for k in tied))
        phase = meter_ev[bpb]['changePhase']
        meter_close = False
        if len(tied) > 1:
            la = sorted((meter_ev[k]['lowAccent'] for k in tied), reverse=True)
            meter_close = la[0] - la[1] < 0.2 * max(la[0], 1e-9)
        return dict(raw=raw, sm=sm, drop0=drop0, drop1=drop1, beats=beats, npre=npre, npost=npost, B=B, bl=bl, H=H,
                    CH=CH, loud=loud, q=q, lowhit=lowhit, chr_s=chr_s, em=em, pre=pre, wpen=wpen, st1=st1,
                    after1=after1, dur1=dur1, meter_ev=meter_ev, tied=tied, bpb=bpb, how=how, phase=phase,
                    meter_close=meter_close, lift=meter_ev[bpb]['lift'], mode=mode)

    grids = {m: on_grid(m) for m in ('mel', 'cqt')}
    pick = 'cqt' if grids['cqt']['lift'] > CQT_LIFT * grids['mel']['lift'] else 'mel'
    G = grids[pick]
    (raw, sm, drop0, drop1, beats, npre, npost, B, bl, H, CH, loud, q, lowhit, chr_s, em, pre, wpen, st1, after1, dur1,
     meter_ev, tied, bpb, how, phase) = (G[k] for k in (
        'raw', 'sm', 'drop0', 'drop1', 'beats', 'npre', 'npost', 'B', 'bl', 'H', 'CH', 'loud', 'q', 'lowhit', 'chr_s',
        'em', 'pre', 'wpen', 'st1', 'after1', 'dur1', 'meter_ev', 'tied', 'bpb', 'how', 'phase'))
    grid_ev = {m: {'beats': len(g['raw']), 'beatsPerBar': g['bpb'], 'lift': g['lift']} for m, g in grids.items()}
    grid_ev['chosen'] = pick
    grid_ev['rule'] = ('librosa beats on the default (mel) onset envelope, unless the note-onset (CQT, median) '
                       'envelope makes the chart\'s chord changes land on beat 1 over %.2f x as regularly' % CQT_LIFT)
    if G['meter_close']:
        flag('meter', 'The chord changes fit %s beats a bar alike and the bass hits barely choose: which meter?'
             % ' or '.join(str(k) for k in tied), '%d/4' % bpb, {str(k): meter_ev[k] for k in tied}, 0.4, 'jonathan')

    # pass 2: with bar lines. Beat 1 = the beat the changes land on most; the search runs again until that beat
    # stops moving (the first pass, with no bar lines, can split its changes between two beats of the bar).
    st_prev, after_prev = st1, after1
    phases = [phase]
    # a chord on a line with no words (an intro, a solo: one chord name a bar, as the chart writes them) lasts at
    # least half a bar per name; a chord over sung words can be as short as a beat
    mins = [max(1, (sum(1 for i in g['toks'] if toks[i]['lyricless']) * bpb) // 2) for g in groups]
    for _ in range(4):
        dprev = np.array([max(1, e - s_) for s_, e in zip(st_prev, list(st_prev[1:]) + [after_prev])])
        wv = np.minimum(dprev, 2 * bpb).astype(float)
        pp = (np.array(st_prev) - phase) % bpb
        pp = np.where((pp == bpb - 1) & (dprev >= 2), 0, pp)    # a push: see anticipations() below
        share = np.array([wv[pp == p].sum() for p in range(bpb)]) + 0.5
        share /= share.sum()
        mcost = np.minimum(METRIC_CAP, np.maximum(0.0, METRIC_W * np.log(share[0] / share)))
        pos = (np.arange(B) - phase) % bpb
        st2, after2 = viterbi(np, em, pre, wpen + mcost[pos][:, None], mins)
        d2 = np.array([max(1, e - s_) for s_, e in zip(st2, list(st2[1:]) + [after2])])
        w2 = np.minimum(d2, 2 * bpb).astype(float)
        p2 = np.array(st2) % bpb
        p2 = np.where((((p2 - phase) % bpb) == bpb - 1) & (d2 >= 2), (p2 + 1) % bpb, p2)
        ph2 = np.array([w2[p2 == p].sum() for p in range(bpb)])
        new_phase = int(np.argmax(ph2))
        if new_phase == phase:
            break
        phase = new_phase
        phases.append(phase)
        st_prev, after_prev = st2, after2
    meter_ev['metricCost'] = [round(float(v), 3) for v in mcost]
    meter_ev['phases'] = phases
    # A PUSH: a chord the band starts on the last beat of a bar and holds across the bar line is written on the
    # bar line (Just Like Heaven's bass plays the next root on beat 4; the card, like every chart, says beat 1).
    # A one-beat chord on that beat (Ain't No Sunshine's G before Am) stays where it is.
    ends2 = list(st2[1:]) + [after2]
    pushed = 0
    for j in range(len(st2)):
        if (st2[j] - phase) % bpb == bpb - 1 and ends2[j] - st2[j] >= 2 and (j == 0 or st2[j] + 1 > st2[j - 1] + 1):
            st2[j] += 1
            pushed += 1
    meter_ev['pushed'] = pushed

    # bars: bar 1 holds the chart's first chord
    # bar 1 = the bar line nearest the start of the chart's first chord: a chart starts on a bar line, and a first
    # chord the search starts a beat or two early sits over the band alone (a drum intro)
    s0 = st2[0]
    off = int((s0 - phase) % bpb)
    anchor_i = s0 - off if off <= bpb // 2 else s0 + bpb - off
    while anchor_i < 0:
        anchor_i += bpb
    early = anchor_i - st2[0]
    if early > 0:
        st2[0] = anchor_i
    # the last bar: the last whose beat 1 is not quiet (the last chord's own bar, and the next while it still
    # sounds at a quarter of the song's median loudness: Just Like Heaven's held D, not Ain't No Sunshine's ring)
    last_i = anchor_i
    k = anchor_i
    while k < min(after2, B) or (k < B and k <= st2[-1] + bpb):
        if k < B and loud[k] >= QUIET * np.median(loud):
            last_i = k
        k += bpb
    last_i = max(last_i, st2[-1])
    nbars = (last_i - anchor_i) // bpb + 1

    def beat_time(i):
        if i < B:
            return float(beats[i])
        return float(beats[-1] + (i - B + 1) * bl)
    bar_i = [anchor_i + k * bpb for k in range(nbars + 1)]
    barTimes = np.array([beat_time(i) for i in bar_i])

    # 7. one offset, by beat-audit's own measure
    shift, aud = 0.0, {}
    try:
        mm = BA.measure_map(E, barTimes.copy(), bpb)
        jf = BA.judge_file(mm, (barTimes[1] - barTimes[0]) / bpb)
        if jf['measured_lines'] >= 8 and jf['C'] == jf['C']:
            shift = float(jf['C'] - BA.ONSET_BIAS)
        aud = {'medianOffsetMs': round(1000 * float(jf['C']), 1), 'onsetBiasMs': round(1000 * BA.ONSET_BIAS, 1),
               'measuredBarLines': int(jf['measured_lines']), 'of': len(barTimes)}
    except Exception as e:   # noqa: BLE001
        aud = {'error': str(e)[:200]}
    beats_out = beats + shift
    barTimes = barTimes + shift

    # 8. grid or map
    kk = np.arange(len(barTimes))
    pf = np.polyfit(kk, barTimes, 1)
    gap = float(np.max(np.abs(barTimes - np.polyval(pf, kk))))
    chosen = 'grid' if gap * 1000 <= STEADY_MS else 'map'
    pickup, pickup_at = 0, None
    if recw:
        fw = recw[0]['start']
        if fw < barTimes[0] - 0.25 * bl:
            j = int(np.argmin(np.abs(beats_out - fw)))
            if 0 < anchor_i - j <= 2 * bpb:
                pickup, pickup_at = anchor_i - j, float(beats_out[j])

    def bar_beat(i):
        k = i - anchor_i
        return k // bpb + 1, k % bpb + 1

    # chordTimes: each chart chord with its time (a group's first chord from the search; a repeat from its word,
    # else the group's bars shared out evenly)
    group_end = list(st2[1:]) + [after2]
    ct = [None] * len(toks)
    for j, g in enumerate(groups):
        s, e = st2[j], max(st2[j] + 1, group_end[j])
        ct[g['toks'][0]] = (s, 'search')
        rest = g['toks'][1:]
        for r_, ti in enumerate(rest):
            wt = toks[ti]['wordT']
            if wt is not None and beats[s] <= wt < beat_time(e):
                ct[ti] = (int(np.argmin(np.abs(beats - wt))), 'word')
            else:
                nb = (e - s) / (len(g['toks']))
                ib = s + int(round(nb * (r_ + 1)))
                ib = anchor_i + int(round((ib - anchor_i) / bpb)) * bpb if nb >= bpb else ib
                ct[ti] = (ib, 'shared')
    chordTimes = []
    for i, (t, (ib, src)) in enumerate(zip(toks, ct)):
        bn, be = bar_beat(ib)
        chordTimes.append({'i': i, 'chord': t['chord'], 'bar': bn, 'beat': be, 't': r3(beat_time(ib) + shift),
                           'source': src, 'wordT': r3(t['wordT']), 'section': t['section']})

    # bars
    chord_at = np.full(B + 1, -1)
    for j in range(M):
        chord_at[st2[j]:max(st2[j] + 1, group_end[j])] = j
    bars, disagree = [], []
    for k in range(nbars):
        i0, i1 = bar_i[k], min(bar_i[k + 1], B)
        idx = list(range(i0, i1))
        roots = []
        for i in idx:
            roots.append(NAMES[int(np.argmax(H[i]))] if H[i].sum() >= 0.3 else None)
        hsum = H[i0:i1].sum(0)
        broot = NAMES[int(np.argmax(hsum))] if hsum.sum() >= 0.3 * max(1, len(idx)) else None
        fit = {c: round(float(np.mean(chr_s[c][i0:i1])), 2) if i1 > i0 else 0.0 for c in names}
        cl = []
        for i in idx:
            c = groups[chord_at[i]]['chord'] if chord_at[i] >= 0 else None
            if cl and cl[-1][0] == c:
                cl[-1][1] += 1
            else:
                cl.append([c, 1])
        chart = cl[0][0] if cl else None
        b1 = roots[0] if roots else None
        if chart and b1:
            agree = NAMES[info[chart][1]] == b1
        elif chart:
            agree = max(fit, key=fit.get) == chart
        else:
            agree = True
        bars.append({'bar': k + 1, 't': r3(barTimes[k]), 'bassRoot': b1, 'bassBar': broot, 'bassBeats': roots,
                     'fit': fit, 'chart': chart, 'chords': cl, 'agree': bool(agree)})
        if not agree and chart and b1:
            other = [c for c in names if NAMES[info[c][1]] == b1 and c != chart]
            if other and broot == b1:
                disagree.append((k + 1, chart, b1, other[0], float(barTimes[k])))
    for bn, chart, b1, oth, t in disagree:
        flag('chord-vs-bass', 'Bar %d: the chart has %s but the bass plays %s all bar (%s fits). Keep the chart?' % (bn, chart, b1, oth),
             chart, {'bar': bn, 't': r3(t), 'chart': chart, 'bassRoot': b1, 'fits': oth}, 0.6)

    # word vs change, lines not sung
    for c, t in zip(chordTimes, toks):
        if t['wordT'] is not None and c['source'] == 'search':
            jw = int(np.argmin(np.abs(beats_out - t['wordT'])))
            ib = ct[c['i']][0]
            if abs(ib - jw) >= 2:
                flag('word-vs-change', 'Chart chord %d (%s) sits over "%s", sung at %.2f s, but the record changes to it '
                     '%d beats %s (bar %d beat %d). Which?' % (c['i'], c['chord'], t['word'], t['wordT'], abs(ib - jw),
                                                               'later' if ib > jw else 'earlier', c['bar'], c['beat']),
                     {'bar': c['bar'], 'beat': c['beat']},
                     {'i': c['i'], 'chord': c['chord'], 'word': t['word'], 'wordT': r3(t['wordT']), 'changeT': c['t'],
                      'beatsApart': int(ib - jw)}, 0.6)
    if W:
        for ln in lines:
            if ln['sung'] and ln['t'] is None:
                flag('line-not-sung', 'Chart line %d (%s) was not found in the singing. Cut it, or is Whisper wrong?'
                     % (ln['row'] + 1, ln['section'] or 'no section'), 'keep', {'row': ln['row'] + 1,
                     'section': ln['section'], 'bestScore': ln['score']}, 0.5)

    # 9. sections
    sections, seen = [], []
    for ri, row in enumerate(rows):
        if row['section'] in seen:
            continue
        seen.append(row['section'])
        first = next((c for c, t in zip(chordTimes, toks) if t['section'] == row['section']), None)
        sung = next((ln for ln in lines if ln['section'] == row['section'] and ln['t'] is not None), None)
        ev = []
        if first:
            ev.append('first chord %s at %.2f s (bar %d beat %d)' % (first['chord'], first['t'], first['bar'], first['beat']))
            fb = first['bar']
        elif sung:
            fb = bar_beat(int(np.argmin(np.abs(beats_out - sung['t']))))[0]
        else:
            fb = None
        if sung:
            sb = bar_beat(int(np.argmin(np.abs(beats_out - sung['t']))))
            ev.append('singing from %.2f s (bar %d beat %d)' % (sung['t'], sb[0], sb[1]))
        elif any(ln['section'] == row['section'] and ln['sung'] for ln in lines):
            ev.append('its lines were not found in the singing')
        else:
            ev.append('no words: the band alone')
        sections.append({'name': row['section'] or '(no section)', 'fromBar': fb, 'evidence': '; '.join(ev)})
    for i, s in enumerate(sections):
        nxt = sections[i + 1]['fromBar'] if i + 1 < len(sections) else nbars + 1
        s['bars'] = (nxt - s['fromBar']) if (s['fromBar'] and nxt) else None

    # the record goes on after the chart's last chord
    tail = [i for i in range(after2, B) if loud[i] >= QUIET * np.median(loud)]
    if len(tail) >= bpb:
        flag('record-longer', 'The record plays on for about %d bar%s after the chart\'s last chord (from %.1f s). End the '
             'card at bar %d, or does the chart lack a part?' % (len(tail) // bpb, '' if len(tail) // bpb == 1 else 's',
                                                                   beat_time(after2) + shift, nbars),
             {'lastBar': int(nbars)}, {'from': r3(beat_time(after2) + shift), 'loudBeatsAfter': len(tail)}, 0.6)

    # tuning and distortion flags
    if abs(cents) > SHIFT_CENTS:
        if distorted:
            flag('tuning-distorted', 'The record is %+.1f cents from A = 440 and heavily distorted (crest %.2f under %.1f): '
                 'leave it as recorded (never rubberband a distorted record), or shift it?' % (cents, crest, DISTORTED_BELOW),
                 'leave', {'cents': round(cents, 1), 'crest': round(crest, 2), 'threshold': DISTORTED_BELOW}, 0.7, 'jonathan')
        else:
            flag('tuning-shift', 'The record is %+.1f cents from A = 440: shift it to 440 before levelling?' % cents,
                 {'cents': round(-cents, 1)}, {'cents': round(cents, 1), 'crest': round(crest, 2)}, 0.9)

    result = {
        'tool': 'song-analyze', 'version': 1,
        'record': {'file': os.path.basename(rec_path), 'sha256': sha, 'durationSec': r3(dur)},
        'chart': {'file': os.path.basename(a.chart), 'chords': len(toks), 'groups': M,
                  'words': ('whisper' if whisper else os.path.basename(a.words)) if W else None},
        'tuning': {'cents': round(cents, 1), 'refHz': round(440.0 * 2 ** (cents / 1200.0), 2), 'peaks': int(npk)},
        'distortion': {'value': round(crest, 3), 'threshold': DISTORTED_BELOW, 'distorted': bool(distorted),
                       'how': 'crest factor (peak / RMS) of the %d-%d Hz band in 200 ms windows, the %dth percentile of the '
                              'loud windows; under the threshold = heavily distorted' % (DISTORT_LO, DISTORT_HI, DISTORT_PCT)},
        'meter': {'beatsPerBar': int(bpb), 'how': how,
                  'evidence': {'beatLevel': lvl_ev, 'perBeatsPerBar': {str(k): v for k, v in meter_ev.items()
                                                                         if k not in ('metricCost', 'phases', 'pushed')},
                               'changeCostPerBeat': meter_ev['metricCost'],
                               'beat1Search': meter_ev['phases'],
                               'pushesMovedToTheBarLine': meter_ev['pushed']}},
        'tempo': {'bpm': round(60.0 / bl, 2), 'steady': bool(worst <= 0.030), 'pulsePhaseWorstMs': round(worst * 1000, 1)},
        'beats': [r3(t) for t in beats_out],
        'beatMap': {'chosen': chosen, 'maxGapMs': round(gap * 1000, 1), 'anchor': r3(barTimes[0]),
                    'barTimes': [r3(t) for t in barTimes], 'pickupBeats': int(pickup), 'pickupAt': r3(pickup_at),
                    'gridBpm': round(60.0 * bpb / pf[0], 3), 'shiftMs': round(shift * 1000, 1), 'audit': aud,
                    'trackedBeats': int(len(raw)), 'beatGrids': grid_ev, 'carriedBefore': int(npre), 'carriedAfter': int(npost),
                    'unsettledDropped': [int(drop0), int(drop1)],
                    'note': 'barTimes has one entry per bar plus the far edge of the last bar'},
        'bars': bars,
        'chordTimes': chordTimes,
        'sections': sections,
        'flags': flags,
    }
    with open(os.path.join(out, 'analysis.json'), 'w') as fh:
        json.dump(result, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    write_txt(result, os.path.join(out, 'analysis.txt'), slug)
    if a.track:
        compare_track(np, a.track, result)
    print('song-analyze: %s: %d/4, %.1f a minute, %d bars (%s, largest gap %.0f ms), %d chart chords, %d flags -> %s'
          % (slug, bpb, 60.0 / bl, nbars, chosen, gap * 1000, len(toks), len(flags), out))


def compare_track(np, slug, r):
    sp = importlib.util.spec_from_file_location('song_check', os.path.join(HERE, 'song-check.py'))
    SCK = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(SCK)
    tr = SCK.grid_from_track(slug)
    mine = np.array(r['beatMap']['barTimes'])
    if tr.get('barTimes'):
        ship = np.array(tr['barTimes'])
    else:
        ship = tr['anchor'] + np.arange(len(mine)) * tr['beatsPerBar'] * 60.0 / tr['feltBpm']
    n = min(len(ship), len(mine))
    d = np.abs(mine[:n] - ship[:n]) * 1000
    print('song-analyze: against track %r: %d bar times here, %d there; anchor %.3f vs %.3f; beats a bar %d vs %d; '
          'bar by bar: largest %.0f ms, median %.0f ms, %d of %d within 40 ms'
          % (slug, len(mine), len(ship), mine[0], ship[0], r['meter']['beatsPerBar'], tr['beatsPerBar'],
             d.max(), np.median(d), int((d <= 40).sum()), n))


def write_txt(r, path, slug):
    L = ['# %s: the record measured against the chart (tools/song-analyze.py). Numbers: analysis.json.' % slug,
         'FILE      %s, %.2f s' % (r['record']['file'], r['record']['durationSec']),
         'TUNING    %+.1f cents from A = 440' % r['tuning']['cents'],
         'DISTORTED %s (crest %.2f; under %.1f = distorted)' % ('yes' if r['distortion']['distorted'] else 'no',
                                                                 r['distortion']['value'], r['distortion']['threshold']),
         'METER     %d beats a bar, from %s' % (r['meter']['beatsPerBar'], r['meter']['how']),
         'TEMPO     %.1f a minute, %s' % (r['tempo']['bpm'], 'steady' if r['tempo']['steady'] else 'drifting'),
         'BEAT MAP  %s (largest gap from a straight grid %.0f ms), anchor %.3f s, %d bars, pickup %d beats, moved %.1f ms earlier '
         '(beat-audit)' % (r['beatMap']['chosen'], r['beatMap']['maxGapMs'], r['beatMap']['anchor'],
                          len(r['beatMap']['barTimes']) - 1, r['beatMap']['pickupBeats'], -r['beatMap']['shiftMs']),
         '', 'SECTIONS']
    for s in r['sections']:
        L.append('  bar %-4s %-14s %s' % (s['fromBar'], s['name'], s['evidence']))
    L += ['', 'BARS (bar, time, chart chords with beats, bass root per beat, agree)']
    for b in r['bars']:
        L.append('  %4d %8.3f  %-24s %-24s %s' % (b['bar'], b['t'], ' '.join('%s:%d' % (c or '-', n) for c, n in b['chords']),
                                                 ' '.join(x or '.' for x in b['bassBeats']), '' if b['agree'] else 'DIFFERS'))
    L += ['', 'FLAGS (%d)' % len(r['flags'])]
    for f in r['flags']:
        L.append('  %s [%s, %.2f] %s' % (f['id'], f['owner'], f['confidence'], f['question']))
    open(path, 'w').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    main()
