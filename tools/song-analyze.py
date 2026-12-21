#!/usr/bin/env python3
"""song-analyze.py: THE RECORD, MEASURED BY CODE (play-along builder Part 2, 2026-12-17). One command reads Jonathan's
record and his chart and writes what a play-along card needs from the audio, each number with its evidence, plus a
FLAG for every place the record and the chart disagree. It decides no judgment call: it proposes, and the first pass
(or Jonathan) answers. The chart is the truth; the record only shows where it disagrees.

  python3 tools/song-analyze.py <record.mp3> --chart chart.txt --out DIR [--words words.json | --no-whisper]
         [--lang en|es] [--slug S] [--setup] [--track <SNIPPET_TRACKS key>] [--meter 3|4|6] [--beat-bpm N]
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
    Sunshine's pulse is 160, its beat 78). Evidence kept; a close call is a flag. --beat-bpm (Jonathan's answer, carried
    by song-build prepare: on a 6/8 the eighth note) replaces the reading; the reading stays in the evidence.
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
    CHART-LACKS-BARS (fix round 6): loud bars before the chart's first chord, or a chord group stretched to 2x its
    repeats, is a flag for Jonathan naming the bars the chart seems to lack and the bass heard in them (below).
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
NC = 'N.C.'            # "no chord" in a chart (a stop, a break): a rest on the card
NC_FREE = 0.5          # what an N.C. beat earns with no chart root in the bass (a chord's own beat scores 0)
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
    elif q.startswith('dim7') or q.startswith('\u00b07'):
        iv = [0, 3, 6, 9]      # a diminished seventh: four equal tones, any of them can be in the bass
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


def apply_slip(np, sm, edit):
    """Lay the tracked beats from t0 to t1 again, evenly, with `drop` fewer (a negative drop: more). slip_edit()."""
    t0, t1, drop = edit
    i0, i1 = int(np.argmin(np.abs(sm - t0))), int(np.argmin(np.abs(sm - t1)))
    n = i1 - i0 - drop
    if i1 <= i0 or n < 1:
        return sm
    return np.concatenate([sm[:i0], sm[i0] + (sm[i1] - sm[i0]) * np.arange(n) / n, sm[i1:]])


def slip_edit(np, st, after, beats, phase, bpb):
    """A bar-line slip (Iris, 2026-12-18): the tracker ran fast through a quiet instrumental and the band's changes
    land on another beat of the bar from there to the end. The changes are weighed by their length (up to two bars):
    at least SLIP_MIN changes before the slip sit SLIP_PRE+ on beat 1, and at least SLIP_MIN from the slip to the end
    sit SLIP_TAIL+ on one other beat, 2+ beats from 1 (a one-beat push is an anticipation, not a slip), SLIP_LEAD
    more than on beat 1 (the search's bar-line pull keeps some changes on beat 1 even after a slip). Returns
    (t0, t1, drop): the stretch from the last change on beat 1 before the slip to the first change on the slipped beat,
    to be laid again with `drop` fewer beats, or None."""
    M = len(st)
    if M < 2 * SLIP_MIN:
        return None
    ends = list(st[1:]) + [after]
    w = np.array([min(max(1, e - s_), 2 * bpb) for s_, e in zip(st, ends)], dtype=float)
    r = np.array([(s_ - phase) % bpb for s_ in st])
    sg = np.where(r > bpb // 2, r - bpb, r)
    best = None
    for k in range(SLIP_MIN, M - SLIP_MIN + 1):
        pre_share = w[:k][sg[:k] == 0].sum() / w[:k].sum()
        if pre_share < SLIP_PRE:
            continue
        tail = {}
        for v, ww in zip(sg[k:], w[k:]):
            tail[int(v)] = tail.get(int(v), 0.0) + ww
        m_, mw = max(tail.items(), key=lambda kv: kv[1])
        share, on1 = mw / w[k:].sum(), tail.get(0, 0.0) / w[k:].sum()
        if abs(m_) < 2 or share < SLIP_TAIL or share - on1 < SLIP_LEAD or (st[-1] - st[k]) < SLIP_MIN * bpb:
            continue
        if best is None or share - on1 > best[0]:
            best = (share - on1, k, m_)
    if best is None:
        return None
    _, k, m_ = best
    # spread the beats over the whole drifting stretch, from the last change on beat 1 that ends a steady stretch (its
    # SLIP_MIN changes up to it SLIP_PRE+ on beat 1: Iris's Chorus 2 before its instrumental), not into one long bar
    steady = [j for j in range(SLIP_MIN - 1, k) if sg[j] == 0 and
              w[j - SLIP_MIN + 1:j + 1][sg[j - SLIP_MIN + 1:j + 1] == 0].sum() / w[j - SLIP_MIN + 1:j + 1].sum() >= SLIP_PRE]
    j0 = steady[-1] if steady else max(j for j in range(k) if sg[j] == 0)
    j1 = min(j for j in range(k, M) if sg[j] == m_)
    return (float(beats[st[j0]]), float(beats[st[j1]]), int(m_))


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
def bass_frames(np, librosa, x22, cents=0.0):
    """cents: the record's tuning when it is over SHIFT_CENTS off, so a bass note is named against the record's own A
    (a record 28 cents flat read its C as B: Maggot Brain at 433 Hz, the closed loop's distorted44; 2026-12-17)"""
    import scipy.signal as ss
    y = ss.resample_poly(np.asarray(x22, dtype=np.float64), BASS_SR, SR)
    b, a = ss.butter(4, BASS_CUT / (BASS_SR / 2))
    yl = ss.filtfilt(b, a, y)
    f0, vf, vp = librosa.pyin(yl, fmin=38, fmax=180, sr=BASS_SR, frame_length=2048, hop_length=BASS_HOP)
    t = librosa.times_like(f0, sr=BASS_SR, hop_length=BASS_HOP)
    pc = np.where(vf, np.round(librosa.hz_to_midi(np.where(vf, f0, 100.0)) - cents / 100.0).astype(int) % 12, -1)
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
def chart_tokens(rows, W, win=None):
    """Every chart chord in order, with the time of the word it sits over when that word was heard."""
    rec = [w for s in (W or {}).get('segments', []) for w in s['words']]
    rn = [SC.norm(w['word']) for w in rec]
    toks, lines, pos = [], [], 0
    for ri, row in enumerate(rows):
        cmap, hit, sc = {}, None, None
        if row['words'] and rec:
            cw = [SC.norm(w) for _, _, w in row['words']]
            if win:
                lo = next((k for k, w in enumerate(rec) if k >= pos and w['start'] >= win[ri][0]), len(rec))
                sc, hit = SC.match_line(cw, rn[:next((k for k, w in enumerate(rec) if w['start'] > win[ri][1]), len(rec))], lo)
            else:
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


NEAR_BARS = 1.5        # --near: a repeat is whole lines away (2 bars and more); a count-in read as bar 1 is one bar


def near_windows(rows, near):
    """--near (2026-12-21): the sung-line match can find a misheard chorus in a later repeat, and every chord after it is
    pulled along. `near` is the same chart placed by the record alone: each chart line is looked for only among the
    words sung around its own chords there, give or take NEAR_BARS (a line with no chords: between the chords around
    it). The lines found still say where bar 1 is, which the record alone cannot tell after a drum count-in.
    Returns { row: (from, to) } in seconds."""
    ct = near['chordTimes']
    of = [ri for ri, row in enumerate(rows) for _ in row['chords']]
    if len(ct) != len(of):
        sys.exit("song-analyze: --near is another chart's analysis (%d chords, this chart %d)" % (len(ct), len(of)))
    slack = NEAR_BARS * near['meter']['beatsPerBar'] * 60.0 / near['tempo']['bpm']
    win = {}
    for ri in range(len(rows)):
        own = [c['t'] for c, r in zip(ct, of) if r == ri] or [c['t'] for c, r in zip(ct, of) if r < ri][-1:]
        nxt = [c['t'] for c, r in zip(ct, of) if r > ri][:1]
        win[ri] = ((min(own) - slack) if own else -1e9, (nxt[0] + slack) if nxt else 1e9)
    return win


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


# ---------- --layout: the web tab's bar counts, a PRIOR (chart-import's import.json; 2026-12-18) ----------
SLIP_MIN, SLIP_PRE, SLIP_TAIL, SLIP_LEAD = 8, 0.55, 0.5, 0.2   # a bar-line slip: see slip_edit()
LAY_SLACK_BARS = 2     # a part measured more than this from the tab's length disagrees with the layout
LAY_LEAD_BARS = 4      # the first part may run up to this much longer: a count-in or vamp the tab lacks (one offset)
LAY_TOTAL_BARS = 4     # the whole song: more than max(this, 10%) off once the disagreeing parts are counted


def layout_norm(s):
    return re.sub(r'\s+', ' ', str(s or '').strip()).casefold()


def layout_map(L, rows, toks):
    """chart-import's import.json (`layout: [{ section, fromBar, bars, chords: [{ bar, beat, name }] }]`, `meter`)
    against the chart: its parts are the chart's @Section blocks one to one, by order and name (merge writes both from
    one run; a part the chart has no section for, or the other way, is a ValueError: never guessed). Then, part by
    part, the chart's chord names (equal neighbours as one) against the part's changes, the chord in force at its first
    bar included (as chartFromLayout writes it): where they agree, each chart chord gets its place in the tab, in the
    tab's beats from the first part's first bar (tokPos), and where its run of equal chords ends (tokEnd); a part whose
    names do not agree gets none (no prior there)."""
    parts = L.get('layout') if isinstance(L, dict) else None
    if (not isinstance(parts, list) or not parts or
            any(not isinstance(p, dict) or not isinstance(p.get('fromBar'), int) or not isinstance(p.get('bars'), int)
                or p['bars'] < 1 or not isinstance(p.get('chords'), list) for p in parts)):
        raise ValueError('it has no "layout": [{ section, fromBar, bars, chords }] (a chart-import import.json)')
    blocks = []
    for r in rows:
        if not blocks or blocks[-1][0] != r['block']:
            blocks.append((r['block'], r['section']))
    cn, ln = [layout_norm(s) for _, s in blocks], [layout_norm(p.get('section')) for p in parts]
    if cn != ln:
        raise ValueError('the chart\'s sections and the layout\'s parts do not match by order and name (chart: %s; layout: %s). '
                         'Give prepare the chart.txt and the import.json of ONE chart-import merge run: the merged chart '
                         'has a section for every tab part.' % (', '.join(s for _, s in blocks) or 'none',
                                                                 ', '.join(str(p.get('section')) for p in parts)))
    m = re.match(r'^\s*(\d+)\s*/\s*(\d+)', str(L.get('meter') or ''))
    num = int(m.group(1)) if m else None
    base = parts[0]['fromBar']
    tok_pos, tok_end = [None] * len(toks), [None] * len(toks)
    sec_tok0, mapped, cur = [], 0, None
    for k, p in enumerate(parts):
        tix = [i for i, t in enumerate(toks) if rows[t['row']]['block'] == blocks[k][0]]
        sec_tok0.append(tix[0] if tix else None)
        if num is None:
            continue
        at = lambda bar, beat: (bar - base) * num + (float(beat) - 1.0)
        ps, pe = at(p['fromBar'], 1), at(p['fromBar'] + p['bars'], 1)
        ch = sorted((c for c in p['chords'] if isinstance(c, dict) and isinstance(c.get('bar'), (int, float))),
                    key=lambda c: (c['bar'], c.get('beat') or 1))
        runs = []
        if cur is not None and not (ch and at(ch[0]['bar'], ch[0].get('beat') or 1) <= ps):
            runs.append([cur, ps])
        for c in ch:
            if not runs or runs[-1][0] != c.get('name'):
                runs.append([c.get('name'), max(ps, at(c['bar'], c.get('beat') or 1))])
            cur = c.get('name')
        mine = []
        for i in tix:
            if mine and toks[mine[-1][-1]]['chord'] == toks[i]['chord']:
                mine[-1].append(i)
            else:
                mine.append([i])
        if [toks[r_[0]]['chord'] for r_ in mine] != [r_[0] for r_ in runs]:
            continue
        mapped += 1
        lines_ = [ps + q * 4 * num for q in range(1, (p['bars'] + 3) // 4)]   # a merged chart repeats the chord in force at each 4-bar line
        for q, r_ in enumerate(mine):
            s_, e_ = runs[q][1], runs[q + 1][1] if q + 1 < len(runs) else pe
            again = [x for x in lines_ if s_ < x < e_]
            tok_pos[r_[0]], tok_end[r_[0]] = s_, e_
            for n_, i in enumerate(r_[1:]):
                tok_pos[i] = again[n_] if len(again) == len(r_) - 1 else None
                tok_end[i] = e_
    return {'num': num, 'meter': L.get('meter'), 'base': base, 'tokPos': tok_pos, 'tokEnd': tok_end, 'secTok0': sec_tok0,
            'mapped': mapped, 'parts': [{'section': p['section'], 'fromBar': p['fromBar'] - base + 1, 'bars': p['bars']} for p in parts],
            'source': L.get('source'), 'songId': L.get('songId'), 'revisionId': L.get('revisionId')}


def self_test():
    """No record and no venv (numpy only): the chord reader, the search and the beat settler on made-up numbers."""
    import numpy as np
    bad = []
    for name, want in (('Am', (9, 9, [0, 4, 9])), ('F#m7', (6, 6, [1, 6, 9])), ('C/G', (0, 7, [0, 4, 7])),
                       ('A5', (9, 9, [4, 9])), ('Edim7', (4, 4, [1, 4, 7, 10])), ('Bb', (10, 10, [2, 5, 10])), ('Dsus4', (2, 2, [2, 7, 9]))):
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
    # --layout: two parts as merge writes them (Am held across the second part's line start is written again there)
    rows = [{'block': 1, 'section': 'Intro'}, {'block': 2, 'section': 'Verse'}, {'block': 2, 'section': 'Verse'}]
    toks = [{'chord': c, 'row': r} for c, r in (('Am', 0), ('G', 0), ('Am', 1), ('F', 1), ('F', 2), ('E', 2))]
    lay = layout_map({'meter': '4/4', 'layout': [
        {'section': 'Intro', 'fromBar': 3, 'bars': 2, 'chords': [{'bar': 3, 'beat': 1, 'name': 'Am'}, {'bar': 4, 'beat': 1, 'name': 'G'}]},
        {'section': 'Verse', 'fromBar': 5, 'bars': 8, 'chords': [{'bar': 5, 'beat': 1, 'name': 'Am'}, {'bar': 6, 'beat': 3, 'name': 'F'},
                                                                 {'bar': 11, 'beat': 1, 'name': 'E'}]}]}, rows, toks)
    if lay['tokPos'] != [0, 4, 8, 14, 24, 32] or lay['tokEnd'] != [4, 8, 14, 32, 32, 40] or lay['mapped'] != 2:
        bad.append('layout_map %r %r' % (lay['tokPos'], lay['tokEnd']))
    try:
        layout_map({'meter': '4/4', 'layout': [{'section': 'Verse', 'fromBar': 1, 'bars': 2, 'chords': []}]}, rows, toks)
        bad.append('layout_map took a layout whose parts are not the chart\'s sections')
    except ValueError:
        pass
    sm = np.concatenate([[0.0, 0.5], 0.9 + 0.4 * np.arange(20)])
    kept, a, b = settle(np, sm)
    if a != 1 or abs(kept[0] - 0.5) > 1e-9:
        bad.append('settle dropped %d (kept from %.2f), want 1 (from 0.50)' % (a, kept[0]))
    print('song-analyze self-test: ' + ('ok (chords, search, beat settling, layout)' if not bad else 'FAIL\n  ' + '\n  '.join(bad)))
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
    ap.add_argument('--meter', type=int, choices=(3, 4, 6),
                    help='beats a bar, from Jonathan\'s answer to a meter flag (song-build prepare --meter, which raises the flag again for his answer)')
    ap.add_argument('--beat-bpm', type=float,
                    help='the beat to track, a minute, from Jonathan\'s answer (song-build prepare --meter 6/8: the eighth note, '
                         '3 x the big beats he counts); replaces the counted beat of step 2, whose reading stays in the evidence')
    ap.add_argument('--six-eight', action='store_true',
                    help='the meter is 6/8 (song-build prepare --meter 6/8): the summary and analysis.txt say so, in eighths '
                         'and big beats (analysis.json is the same as without it)')
    ap.add_argument('--near', metavar='ANALYSIS', help='an analysis.json of the same record and chart made with --no-whisper: each sung line '
                    'is looked for only near where that placed it (tools/song-build/place.mjs)')
    ap.add_argument('--no-whisper', action='store_true', help='no word times (the chords are placed by the record alone)')
    ap.add_argument('--layout', help='chart-import\'s import.json (song-build prepare --layout): the web tab\'s parts and bar '
                                     'counts as a prior on how long each chart chord lasts; the record still decides')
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
    if a.beat_bpm:   # his answer sets the level (song-build prepare --meter 6/8 --felt-bpm): no beat-level question
        lvl_ev['forcedBpm'] = round(float(a.beat_bpm), 3)
        felt = float(a.beat_bpm)
    elif close:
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
    toks, lines, recw = chart_tokens(rows, W, near_windows(rows, json.load(open(a.near, encoding='utf-8'))) if a.near else None)
    if not toks:
        sys.exit('song-analyze: the chart has no chords (! lines)')
    for t in toks:
        if t['chord'] == NC:
            continue
        pc = parse_chord(t['chord'])
        if pc is None:
            sys.exit('song-analyze: cannot read the chord %r in the chart' % t['chord'])
    # N.C. (a stop, a break; review M5, 2026-12-17): a group of its own that the search lays on beats with no bass;
    # never a chord name (names, info, the templates), so nothing else reads a root or a shape for it
    names = sorted({t['chord'] for t in toks if t['chord'] != NC}, key=lambda c: [tk['chord'] for tk in toks].index(c))
    if not names:
        sys.exit('song-analyze: the chart has no chords but N.C.')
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
    LAY = None
    if a.layout:
        try:
            LAY = layout_map(json.load(open(a.layout, encoding='utf-8')), rows, toks)
        except (OSError, ValueError) as e:
            sys.exit('song-analyze: --layout %s: %s' % (a.layout, e))
    # 4. per-beat features: frame data once, read per beat grid
    BF = bass_frames(np, librosa, y, cents if abs(cents) > SHIFT_CENTS else 0.0)
    CF = chroma_frames(np, librosa, y)

    def on_grid(mode, slip=None):
        """3-6 on one beat grid: the beats, the features, the first search and the meter."""
        raw, sm = track_beats(np, librosa, y, felt, mode)
        sm, drop0, drop1 = settle(np, sm)
        if slip is not None:
            sm = apply_slip(np, sm, slip)
        beats, npre, npost = extend_beats(np, sm, dur)
        B = len(beats)
        bl = float(np.median(np.diff(sm)))
        H = beat_bass(np, BF, beats, dur)
        CH = beat_chroma(np, CF, beats, dur)
        loud = beat_loud(np, x, beats, dur)
        q = np.clip(1.0 - loud / (QUIET * np.median(loud) + 1e-12), 0.0, 1.0)
        lowhit = env_at(np, E['low'], BA.FPS, beats)
        # a dim7 with no slash bass is symmetric: each of its four tones is a root the bass may play (Edim7 over C#
        # or A#: Frances Limon, 2026-12-17)
        bass_s = {c: (H[:, info[c][2]].max(1) if len(info[c][2]) == 4 and info[c][0] == info[c][1] else H[:, info[c][1]])
                  for c in names}
        chr_s = {c: CH @ tmpl[c] for c in names}
        allb = np.stack([bass_s[c] for c in names], 1)
        allc = np.stack([chr_s[c] for c in names], 1)
        rel = {c: W_BASS * (bass_s[c] - allb.max(1)) + W_CHROMA * (chr_s[c] - allc.max(1)) for c in names}
        # N.C.: free where no chart chord's root sounds in the bass, a bass-beat's cost where one does (a stop can be
        # quiet: no PREPOST there)
        rel[NC] = W_BASS * (NC_FREE - allb.max(1))
        em = np.stack([rel[g['chord']] - (0.0 if g['chord'] == NC else PREPOST * q) for g in groups], 1)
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
        # chords held two bars of 3 change every 6 beats, so 6 wins the lift outright; a 6 is then a 3 when the bass
        # says so (a stronger low accent on 3: waltz at 132, 3 = 2.71, 6 = 2.20; Maggot Brain's 6/4 keeps 6, 1.94
        # over 0.92). Review M4, 2026-12-17.
        six_as_3 = (tied == [6] and meter_ev[3]['lift'] >= 0.4 * best
                    and meter_ev[3]['lowAccent'] > meter_ev[6]['lowAccent'])
        if six_as_3:
            tied = [3, 6]
        bpb = max(tied, key=lambda k: meter_ev[k]['lowAccent'])
        how = ('the chord changes (they land on one beat of %d %.1f times as often as chance)' % (bpb, meter_ev[bpb]['lift'])
               if len(tied) == 1 else
               'the bass hits (the chord changes land on one beat of 6, but the low accent comes every 3: chords held '
               'two bars)' if six_as_3 else
               'the bass hits (the chord changes fit %s beats a bar alike)' % ' and '.join('%d' % k for k in tied))
        if a.meter:   # song-build prepare --meter: this count; song-build raises the meter flag again for his answer
            bpb, tied, how = a.meter, [a.meter], 'set by --meter (song-build asks Jonathan to confirm it: a meter flag)'
        phase = meter_ev[bpb]['changePhase']
        meter_close = False
        if len(tied) > 1:
            la = sorted((meter_ev[k]['lowAccent'] for k in tied), reverse=True)
            meter_close = la[0] - la[1] < 0.2 * max(la[0], 1e-9)
        return dict(raw=raw, sm=sm, drop0=drop0, drop1=drop1, beats=beats, npre=npre, npost=npost, B=B, bl=bl, H=H,
                    CH=CH, loud=loud, q=q, lowhit=lowhit, chr_s=chr_s, em=em, pre=pre, wpen=wpen, st1=st1,
                    after1=after1, dur1=dur1, meter_ev=meter_ev, tied=tied, bpb=bpb, how=how, phase=phase,
                    meter_close=meter_close, lift=meter_ev[bpb]['lift'], mode=mode, six_as_3=six_as_3 and not a.meter)

    # a bar-line slip (slip_edit()): the beats are laid again once over the slipped stretch and the meter and
    # pass 2 run again on them
    slip, slip_ev = None, None
    for _attempt in range(2):
        if slip is None:
            grids = {m: on_grid(m) for m in ('mel', 'cqt')}
            pick = 'cqt' if grids['cqt']['lift'] > CQT_LIFT * grids['mel']['lift'] else 'mel'
        else:
            grids[pick] = on_grid(pick, slip)
        G = grids[pick]
        (raw, sm, drop0, drop1, beats, npre, npost, B, bl, H, CH, loud, q, lowhit, chr_s, em, pre, wpen, st1, after1, dur1,
         meter_ev, tied, bpb, how, phase) = (G[k] for k in (
            'raw', 'sm', 'drop0', 'drop1', 'beats', 'npre', 'npost', 'B', 'bl', 'H', 'CH', 'loud', 'q', 'lowhit', 'chr_s',
            'em', 'pre', 'wpen', 'st1', 'after1', 'dur1', 'meter_ev', 'tied', 'bpb', 'how', 'phase'))
        grid_ev = {m: {'beats': len(g['raw']), 'beatsPerBar': g['bpb'], 'lift': g['lift']} for m, g in grids.items()}
        grid_ev['chosen'] = pick
        grid_ev['rule'] = ('librosa beats on the default (mel) onset envelope, unless the note-onset (CQT, median) '
                           'envelope makes the chart\'s chord changes land on beat 1 over %.2f x as regularly' % CQT_LIFT)
        if G['meter_close'] and slip is None:
            flag('meter', ('The chords change every 6 beats, but the bass accents every 3 (chords held two bars?), and only '
                           'just: which meter? ' if G['six_as_3'] else
                           'The chord changes fit %s beats a bar alike and the bass hits barely choose: which meter? '
                           % ' or '.join(str(k) for k in tied)) +
                 'Answer "3/4", "4/4", "6/4" (six quarter beats) or "6/8" (six eighths felt as two big beats, as Luna and Ella).', '%d/4' % bpb, {str(k): meter_ev[k] for k in tied}, 0.4, 'jonathan')

        # pass 2: with bar lines. Beat 1 = the beat the changes land on most; the search runs again until that beat
        # stops moving (the first pass, with no bar lines, can split its changes between two beats of the bar).
        st_prev, after_prev = st1, after1
        phases = [phase]
        # a chord on a line with no words (an intro, a solo: one chord name a bar, as the chart writes them) lasts at
        # least half a bar per name; a chord over sung words can be as short as a beat
        # the same name written 2+ times in a row with no words is that many bars (a turnaround's "Edim7 Edim7 B7 B7",
        # Frances Limon 2026-12-17; Intro, Junior H): all its bars but one beat (a push), so a held pair cannot shrink
        def min_beats(g):
            n = sum(1 for i in g['toks'] if toks[i]['lyricless'])
            return max(1, (n * bpb) // 2 if n < 2 else n * bpb - 1)
        mins = [min_beats(g) for g in groups]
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
        if slip is not None:
            break
        slip = slip_edit(np, st2, after2, beats, phase, bpb)
        if slip is None:
            break
        slip_ev = {'from': r3(slip[0]), 'to': r3(slip[1]), 'beatsDropped': slip[2]}
    meter_ev['slip'] = slip_ev
    # --LAYOUT (2026-12-18): the web tab's bar counts are a PRIOR, never an order. Each chart chord group the layout
    # places gets the tab's length less half a bar as its fewest beats (a push or a pickup may take a beat or two).
    # First the record measures the parts with the looser of the two minimums (today's or the tab's), so the tab cannot
    # bend the measurement; a part measured more than LAY_SLACK_BARS from the tab's length (the first part: up to
    # LAY_LEAD_BARS longer, a count-in or vamp the tab lacks, the one constant offset), the tab's meter not the one
    # counted, or the whole song far off, keeps today's search there and raises ONE layout-disagrees flag. Elsewhere the
    # search runs again with the tab's minimums, so a chord the chart writes again at a line start is not held for
    # whole bars and a repeated part lands on its own bars.
    lay_used, lay_off, lay_ev = set(), {}, None
    if LAY is not None:
        entry_l = wpen + mcost[pos][:, None]
        grp_of = {}
        for j, g in enumerate(groups):
            for p_, i in enumerate(g['toks']):
                grp_of[i] = (j, p_)
        Lg = [None] * M
        if LAY['num'] == bpb:
            for j, g in enumerate(groups):
                tp, te = [LAY['tokPos'][i] for i in g['toks']], LAY['tokEnd'][g['toks'][-1]]
                if all(v is not None for v in tp) and te is not None and te > tp[0]:
                    Lg[j] = int(round(te - tp[0]))
        lmin = [max(1, L_ - max(1, bpb // 2)) if L_ else None for L_ in Lg]
        stM, afM = viterbi(np, em, pre, entry_l, [min(m_, l_) if l_ else m_ for m_, l_ in zip(mins, lmin)])
        enM = list(stM[1:]) + [afM]

        def lay_start(i):
            j, p_ = grp_of[i]
            if p_ and LAY['tokPos'][i] is not None and Lg[j]:
                return int(stM[j] + round(LAY['tokPos'][i] - LAY['tokPos'][groups[j]['toks'][0]]))
            return int(stM[j] + round((enM[j] - stM[j]) * p_ / float(len(groups[j]['toks']))))
        bt_ = lambda i: r3(float(beats[min(max(0, int(i)), B - 1)]))
        secs_l = [(k, p) for k, p in enumerate(LAY['parts']) if LAY['secTok0'][k] is not None]
        starts_l = [lay_start(LAY['secTok0'][k]) for k, _ in secs_l] + [int(afM)]
        bad_l, offset, whole = [], 0, None
        for q, (k, p) in enumerate(secs_l[:-1]):
            mb = (starts_l[q + 1] - starts_l[q]) / float(bpb)
            d_ = mb - p['bars'] if k + 1 == secs_l[q + 1][0] else 0.0   # (a part with no chords between: not judged)
            if q == 0 and 0 <= d_ <= LAY_LEAD_BARS:
                offset = int(round(d_))
            elif abs(d_) > LAY_SLACK_BARS:
                bad_l.append({'section': p['section'], 'layoutBars': p['bars'], 'measuredBars': round(mb, 2),
                              'layoutFromBar': p['fromBar'], 'from': bt_(starts_l[q]), 'to': bt_(starts_l[q + 1]), 'k': k, 'd': d_})
        tot_l = sum(p['bars'] for p in LAY['parts'])
        tot_m = (int(afM) - starts_l[0]) / float(bpb) if starts_l else 0.0
        tot_err = tot_m - tot_l - offset - sum(b_['d'] for b_ in bad_l)
        if LAY['num'] != bpb:
            whole = 'the tab is in %s, the record counts %d beats a bar' % (LAY['meter'] or 'no meter', bpb)
        elif abs(tot_err) > max(LAY_TOTAL_BARS, 0.1 * tot_l):
            whole = 'the record measures %.1f bars from the first part to its last chord, the tab %d (+%d count-in)' % (tot_m, tot_l, offset)
        elif len(bad_l) * 2 > max(1, len(secs_l) - 1):
            whole = '%d of %d parts measure more than %d bars from the tab' % (len(bad_l), len(secs_l) - 1, LAY_SLACK_BARS)
        bad_k = {b_['k'] for b_ in bad_l}
        if not whole:
            blk_k = {rows[toks[t0]['row']]['block']: k for k, t0 in enumerate(LAY['secTok0']) if t0 is not None}
            sec_of_tok = {i: blk_k[rows[t['row']]['block']] for i, t in enumerate(toks)}
            for j, g in enumerate(groups):
                if lmin[j] and not any(sec_of_tok.get(i) in bad_k for i in g['toks']):
                    lay_used.add(j)
                    for i in g['toks'][1:]:
                        if LAY['tokPos'][i] is not None:
                            lay_off[i] = int(round(LAY['tokPos'][i] - LAY['tokPos'][g['toks'][0]]))
            if lay_used:
                mins = [lmin[j] if j in lay_used else mins[j] for j in range(M)]
                st2, after2 = viterbi(np, em, pre, entry_l, mins)
        src = ('merged: Songsterr\'s parts and bars with Ultimate Guitar\'s chord names' if LAY['source'] == 'merge' else
               'Songsterr song %s revision %s' % (LAY['songId'], LAY['revisionId']) if LAY['source'] == 'songsterr' else
               str(LAY['source'] or 'unknown'))
        if whole or bad_l:
            b0 = bad_l[0] if bad_l else None
            flag('layout-disagrees',
                 ('The record disagrees with the web layout (%s): %s. The record\'s measurement is kept %s (the search as '
                  'without a layout). Keep it ("measured") unless your own evidence backs the tab.'
                  % (src, whole if whole else '@%s measures %g bars (%.1f-%.1f s) where the tab has %d%s' % (
                      b0['section'], round(b0['measuredBars'], 1), b0['from'], b0['to'], b0['layoutBars'],
                      ('; also ' + ', '.join('@%s %g for %d' % (x['section'], round(x['measuredBars'], 1), x['layoutBars']) for x in bad_l[1:])) if len(bad_l) > 1 else ''),
                     'for the whole song' if whole else 'for ' + ', '.join('@' + x['section'] for x in bad_l))),
                 'measured',
                 {'section': None if whole else b0['section'], 'layoutBars': None if whole else b0['layoutBars'],
                  'measuredBars': None if whole else b0['measuredBars'], 'from': None if whole else b0['from'],
                  'to': None if whole else b0['to'], 'whole': whole, 'offsetBars': offset, 'source': src,
                  'parts': [{k_: x[k_] for k_ in ('section', 'layoutBars', 'measuredBars', 'from', 'to')} for x in bad_l]}, 0.5)
        lay_ev = {'source': src, 'meter': LAY['meter'], 'parts': len(LAY['parts']), 'partsWithChordsMatched': LAY['mapped'],
                  'groupsWithPrior': len(lay_used), 'groups': M, 'offsetBars': offset, 'disagrees': whole or [x['section'] for x in bad_l],
                  'rule': 'a prior: each chord group the tab places lasts at least its tab length less half a bar; a part the record '
                          'measures more than %d bars off (the first: up to %d longer, a count-in), another meter, or the song '
                          '%d bars or 10%% off, keeps the search without it there (a layout-disagrees flag)' % (LAY_SLACK_BARS, LAY_LEAD_BARS, LAY_TOTAL_BARS)}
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
            if 0 < anchor_i - j < 2 * bpb:   # under two bars, as spec-v2 takes it (review m3)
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
            elif ti in lay_off and s + lay_off[ti] < e:   # --layout: the chord written again at a line start, at its tab place
                ct[ti] = (s + lay_off[ti], 'layout')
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
        if chart == NC:
            agree = b1 is None
        elif chart and b1:
            agree = NAMES[info[chart][1]] == b1
        elif chart:
            agree = max(fit, key=fit.get) == chart
        else:
            agree = True
        bars.append({'bar': k + 1, 't': r3(barTimes[k]), 'bassRoot': b1, 'bassBar': broot, 'bassBeats': roots,
                     'fit': fit, 'chart': chart, 'chords': cl, 'agree': bool(agree)})
        if not agree and chart and chart != NC and b1:
            other = [c for c in names if NAMES[info[c][1]] == b1 and c != chart]
            if other and broot == b1:
                disagree.append((k + 1, chart, b1, other[0], float(barTimes[k])))
    for bn, chart, b1, oth, t in disagree:
        flag('chord-vs-bass', 'Bar %d: the chart has %s but the bass plays %s all bar (%s fits). Keep the chart?' % (bn, chart, b1, oth),
             chart, {'bar': bn, 't': r3(t), 'chart': chart, 'bassRoot': b1, 'fits': oth}, 0.6)

    # CHART-LACKS-BARS (fix round 6, R4-2; fix round 7, R5-3): the search has no prior on how long a chord group lasts,
    # so a record that plays bars the chart lacks (an intro, a break, a repeat) gets the chart stretched over them with
    # no question (Ella's 10-bar requinto: the chart laid 8 bars early and one Verse 2 Em line stretched to 12 bars).
    # Three signs: (a) loud bars before the chart's first chord beyond LACK_ALLOW_BARS; (b) a chord group lasting
    # LACK_STRETCH x the median of the same line's other repeats (below) and at least LACK_ALLOW_BARS longer; (c) after
    # the search, a section whose chord stands more than SUNG_OFF_BARS (1.5) bars from where its first sung line starts (below, after the
    # sections). For (b) the missing bars are found by trying them: a stand-in group of exactly the extra bars is put
    # before each section's first group and right after the stretched one, the search runs again, and every place that
    # ends the stretch is ranked by the evidence: the sung lines, where the record's sound changes, how
    # regular the chart's repeats stay. Up to LACK_PLACES places go in the question, with their bars, times and evidence.
    # Owner jonathan: only he knows what the record plays.
    lack_n = [0]

    def span_root(i0, i1):
        """the bass root heard most over beats i0..i1 (the first heard on a tie), or None"""
        seg = [int(np.argmax(H[i])) for i in range(max(0, i0), min(B, i1)) if H[i].sum() >= 0.3]
        return NAMES[max(set(seg), key=lambda r: (seg.count(r), -seg.index(r)))] if seg else None
    chart_roots = {NAMES[info[c][1]] for c in names}

    def foreign_bars(i0, i1):
        """bars (of bpb beats from i0) whose bass root is no chart chord's bass: music the chart has no chord for"""
        return sum(1 for k in range(i0, i1, bpb) if span_root(k, min(i1, k + bpb)) not in chart_roots | {None})

    # R5-4: the name a proposed part gets is one the chart does not use ("Instrumental", "Instrumental 2", …)
    chart_secs = []
    for r_ in rows:
        if r_['section'] not in chart_secs:
            chart_secs.append(r_['section'])

    def free_name(base='Instrumental'):
        n_, k_ = base, 2
        while n_ in chart_secs:
            n_, k_ = '%s %d' % (base, k_), k_ + 1
        return n_
    blk = [rows[t['row']]['block'] for t in toks]           # a chord's @Section block (a repeated name is two)
    sung_any = any(ln['t'] is not None for ln in lines)     # the record's singing was found at all

    # where the record's sound changes (R5-3): the timbre (MFCC 2-20, a mean a beat) of NOV_W bars before a bar line
    # against the NOV_W bars after it, over the median of every bar line's. A part the chart lacks (a solo, a break)
    # starts and ends where the sound changes; a place inside a verse does not.
    NOV_W = 4
    nov_c = []

    def novelty(i):
        if not nov_c:
            mf = librosa.feature.mfcc(y=y, sr=SR, n_mfcc=20, hop_length=512)[1:]
            ft = librosa.frames_to_time(np.arange(mf.shape[1]), sr=SR, hop_length=512)
            ed = np.concatenate([beats, [beat_time(B)]])
            Fb = np.array([mf[:, (ft >= ed[k]) & (ft < ed[k + 1])].mean(1) if ((ft >= ed[k]) & (ft < ed[k + 1])).any()
                           else np.zeros(mf.shape[0]) for k in range(B)])
            Fb = (Fb - Fb.mean(0)) / (Fb.std(0) + 1e-9)
            w = NOV_W * bpb

            def raw_nov(k):
                a_, b_ = Fb[max(0, k - w):k], Fb[k:k + w]
                return float(np.linalg.norm(a_.mean(0) - b_.mean(0))) if len(a_) and len(b_) else 0.0
            med_ = float(np.median([raw_nov(anchor_i + q * bpb) for q in range(nbars)])) or 1.0
            nov_c.append((raw_nov, med_))
        raw_nov, med_ = nov_c[0]
        return round(raw_nov(int(i)) / med_, 2) if 0 < int(i) < B else None   # the record's own start or end: no change to measure

    def sung_offsets(gs, gd):
        """(c): each @Section block whose singing was found: from the block's first chord to where its first sung line
        starts, against what the chart's lines before that line usually take (each chord group's median over its
        repeats, its own length when it has none). gs, gd: each chord group's start and length in beats.
        [{ section, block, fromBeat, sectionBar, sungBar, sungT, expectedBars, offBars }]"""
        out_ = []
        for b_ in sorted(set(blk)):
            lns = [ln for ln in lines if rows[ln['row']]['block'] == b_ and ln['t'] is not None]
            tb_ = [i_ for i_ in range(len(toks)) if blk[i_] == b_]
            if not lns or not tb_:
                continue
            ln0 = lns[0]
            # the block's start is its FIRST chord's, even when that chord carries on the group before it (equal
            # chords merge across @Section blocks: a Chorus that starts on the Verse's last C; review M3, 2026-12-17):
            # its word when found inside the group, else the group's beats shared out, as chordTimes does
            j0 = next(j_ for j_ in range(M) if tb_[0] in groups[j_]['toks'])
            gt = groups[j0]['toks']
            pos_ = gt.index(tb_[0])
            start = int(gs[j0])
            if pos_:
                e_ = gs[j0] + max(1, gd[j0])
                wt = toks[tb_[0]]['wordT']
                if wt is not None and beats[gs[j0]] <= wt < beat_time(e_):
                    start = int(np.argmin(np.abs(beats - wt)))
                else:
                    start = int(gs[j0] + round(gd[j0] * pos_ / float(len(gt))))
            if pos_:   # the carried group: its share for this block's chords before the line
                exp = sum(typical(j0, gd) / float(len(gt)) for i_ in gt[pos_:] if toks[i_]['row'] < ln0['row'])
            else:
                exp = typical(j0, gd) if toks[gt[0]]['row'] < ln0['row'] else 0.0
            exp += sum(typical(j_, gd) for j_ in range(j0 + 1, M)
                       if blk[groups[j_]['toks'][0]] == b_ and toks[groups[j_]['toks'][0]]['row'] < ln0['row'])
            sb_ = int(np.argmin(np.abs(beats - ln0['t'])))
            if pickup and tb_[0] == 0 and sb_ < start:   # the chart's first line opens on the sung pickup (its words before the first chord)
                sb_ = min(start, sb_ + pickup)
            out_.append({'section': rows[ln0['row']]['section'], 'block': b_, 'fromBeat': start,
                         'sectionBar': (start - anchor_i) // bpb + 1, 'sungBar': (sb_ - anchor_i) // bpb + 1,
                         'sungT': ln0['t'], 'row': ln0['row'], 'expectedBars': round(exp / float(bpb), 2),
                         'offBars': round((sb_ - start - exp) / float(bpb), 2)})
        return out_

    def typical(j_, gd):
        oth_ = [gd[k_] for k_ in range(M) if k_ != j_ and rep[k_] == rep[j_]]
        return float(np.median(oth_)) if oth_ else float(gd[j_])

    def place_of(s_b, e_b, before):
        """one place for the missing bars: its span (on while the bass plays a root no chart chord has), the bass
        heard, the line (a chart chord per bass root, one name a change; a bar with no root heard keeps the name
        before it), the bars said in words (never a bar number under 1), and where the line goes in the chart"""
        s_b, e_b = max(0, int(s_b)), min(B, int(e_b))
        # the part goes on while the bass after it plays a root no chart chord has (Ella's requinto ends on B, B)
        while e_b + bpb <= B and span_root(e_b, e_b + bpb) not in chart_roots | {None}:
            e_b += bpb
        nb = max(1, int(round((e_b - s_b) / float(bpb))))
        roots = [span_root(s_b + k * bpb, min(e_b, s_b + (k + 1) * bpb)) for k in range(nb)]
        named = []
        for r in roots:
            same = [c for c in names if r is not None and NAMES[info[c][1]] == r]
            if same or r is not None:
                named.append(same[0] if same else r)
        if not named:   # no root heard at all: the chord the chart plays next
            named = [toks[before['chordIndex']]['chord'] if before['chordIndex'] < len(toks) else toks[-1]['chord']]
        lv = float(np.median(loud[s_b:e_b]) / (np.median(loud) + 1e-12)) if e_b > s_b else 0.0
        b0, b1_ = bar_beat(s_b)[0], bar_beat(max(s_b, e_b - 1))[0]
        t0, t1 = beat_time(s_b) + shift, beat_time(e_b) + shift
        heading = before['chordIndex'] == 0 or before['sectionStart']
        where = ('before the chart\'s first line (@%s)' % before['section'] if before['chordIndex'] == 0 else
                 'before @%s' % before['section'] if before['sectionStart'] else
                 'inside @%s, before chart chord %d (%s)' % (before['section'], before['chordIndex'] + 1,
                                                            toks[before['chordIndex']]['chord'])
                 if before['chordIndex'] < len(toks) else 'after the chart\'s last chord')
        bars_said = ('bars %d-%d' % (b0, b1_) if b0 >= 1 else
                     'the %d bar%s before the chart\'s first chord' % (nb, '' if nb == 1 else 's') if b1_ < 1 else
                     'the %d bar%s from %d bar%s before the chart\'s first chord' % (nb, '' if nb == 1 else 's', 1 - b0, '' if b0 == 0 else 's'))
        line = '! ' + '  '.join(n_ for i_, n_ in enumerate(named) if i_ == 0 or n_ != named[i_ - 1])
        return {'where': where, 'beforeChordIndex': before['chordIndex'],
                'beforeSection': before['section'] if before['sectionStart'] else None,
                'section': free_name() if heading else None, 'line': line, 'bars': nb, 'barsSaid': bars_said,
                'fromBar': b0, 'toBar': b1_, 'from': r3(t0), 'to': r3(t1), 'loudness': round(lv, 2), 'bassRoots': roots,
                's_b': s_b, 'e_b': e_b}

    def place_text(p):
        add = ('"@%s" then "%s"' % (p['section'], p['line']) if p['section'] else
               '"%s" alone (no heading: the bars stay in @%s)' % (p['line'], toks[p['beforeChordIndex']]['section']))
        ev = p.get('evidence') or {}
        bits = []
        sc_ = [('%.1f x the usual where it %s' % (v_, w_)) for v_, w_ in zip(ev.get('soundChange') or [], ('starts', 'ends')) if v_ is not None]
        if sc_:
            bits.append('the record\'s sound changes ' + ', '.join(sc_))
        if ev.get('sungOff') is not None:
            bits.append('with it %s' % ('every sung section starts with its singing' if not ev['sungOff'] else
                                        '%d sung section%s still more than a bar off (%g bars in all)'
                                        % (ev['sungOff'], '' if ev['sungOff'] == 1 else 's', ev['sungOffBars'])))
        if ev.get('irregular') is not None:
            bits.append('the chart\'s repeated lines %.1f bars off their usual lengths' % ev['irregular'])
        if ev.get('barsBySinging'):
            bits.append('%d bars by the singing (the length that puts the sections nearest it)%s' % (
                ev['barsBySinging'], '' if p['bars'] == ev['barsBySinging'] else ', then on while the bass plays a root no chart chord has'))
        if ev.get('barsBySound'):
            bits.append('%d bars, to where the sound changes%s' % (
                ev['barsBySound'], '' if p['bars'] == ev['barsBySound'] else ', then on while the bass plays a root no chart chord has'))
        return '%s: %s (%d bar%s, %.1f-%.1f s, loudness %.2f x the song\'s median; the bass plays %s): add %s%s' % (
            p['where'], p['barsSaid'], p['bars'], '' if p['bars'] == 1 else 's', p['from'], p['to'], p['loudness'],
            ' '.join(r or '-' for r in p['bassRoots']), add, ('; ' + ', '.join(bits)) if bits else '')

    def lack_flag(why, places, cf_starts=None, confidence=0.5, extra_note=''):
        p = places[0]
        lack_n[0] += 1
        alt = ''
        if len(places) > 1:
            alt = (' Other places the evidence allows: %s. The evidence %s.'
                   % ('; '.join('(%d) %s' % (i_ + 2, place_text(q)) for i_, q in enumerate(places[1:])),
                      'disagrees on the place, so look at the times' if confidence < 0.5 else 'ranks them in this order'))
        unsung = ('' if sung_any else ' The record has no singing the words were found in (a backing track), so the '
                  'place could not be checked against the sung lines: listen at the times given.')
        flag('chart-lacks-bars', '%s Does the record play a part the chart has no line for (an intro, a break, a solo, an '
             'extra verse)? Proposed, (1) %s.%s%s%s Answer "no" (the chart is complete, build it as laid out), the line '
             '("! Em Am …", his chords), or { "line": "! …", "section": "<a name the chart does not use>", "before": '
             '"@<Section>" } to put it before another section (the proposed place when "before" is left out).'
             % (why, place_text(p), alt, unsung, extra_note),
             {k: p[k] for k in ('section', 'line', 'bars', 'where', 'beforeChordIndex', 'beforeSection')} | {
                 'places': [{k: q[k] for k in ('where', 'beforeChordIndex', 'beforeSection', 'section', 'line', 'bars',
                                              'fromBar', 'toBar', 'from', 'to')} | ({'evidence': q['evidence']} if 'evidence' in q else {})
                            for q in places]},
             {'fromBar': p['fromBar'], 'toBar': p['toBar'], 'from': p['from'], 'to': p['to'], 'loudness': p['loudness'],
              'bassRoots': p['bassRoots'], 'why': why, 'sungLinesFound': bool(sung_any), 'counterfactualStarts': cf_starts},
             confidence, 'jonathan')

    LACK_ALLOW_BARS, LACK_STRETCH, LACK_EM, LACK_PLACES, LACK_SOUND = 2, 2.0, -3.0, 3, 1.5
    SUNG_OFF_BARS = 1.5   # check (c): a sung section further than this from its singing is asked about (R6-m5)
    sec_first = [j for j in range(M) if j == 0 or blk[groups[j]['toks'][0]] != blk[groups[j - 1]['toks'][0]]]

    def before_of(k):
        ti = groups[k]['toks'][0] if k < M else len(toks)
        return {'chordIndex': ti, 'sectionStart': k in sec_first, 'section': toks[ti]['section'] if ti < len(toks) else None}
    # (a) loud bars before the chart's first chord
    # the sung pickup's beats are in the chart (its words before the first chord): not a part it lacks
    lead = [i for i in range(0, anchor_i - pickup) if loud[i] >= QUIET * np.median(loud)]
    if len(lead) > LACK_ALLOW_BARS * bpb:
        lack_flag('The record plays %d loud beats before the chart\'s first chord.' % len(lead),
                  [place_of(anchor_i - ((anchor_i - lead[0] + bpb - 1) // bpb) * bpb, anchor_i, before_of(0))])
    # (b) a group stretched over bars its repeats do not take
    gdur = [max(1, group_end[j] - st2[j]) for j in range(M)]
    gkey = [(g['chord'], len(g['toks']), all(toks[i]['lyricless'] for i in g['toks'])) for g in groups]
    entry2 = wpen + mcost[pos][:, None]

    def path_score(em_, entry_, gst, aft):
        s = float(pre[:gst[0]].sum() + pre[aft:].sum())
        ends = list(gst[1:]) + [aft]
        for j_, (a_, b_) in enumerate(zip(gst, ends)):
            s += float(em_[a_:max(a_ + 1, b_), j_].sum() - entry_[min(a_, len(entry_) - 1), j_])
        return s

    def irregular(gd):
        """how far the chord groups are from their repeats: the sum over groups with 2+ repeats of |length - the
        median of its key's lengths|, in bars"""
        tot = 0.0
        for kk in set(gkey):
            ds = [gd[i] for i in range(M) if gkey[i] == kk]
            if len(ds) >= 3:
                m_ = float(np.median(ds))
                tot += sum(abs(d - m_) for d in ds) / bpb
        return round(tot, 3)
    # a line's repeats: the same chord group between the same chord groups (Ella's Em-Em line between D and Am, 9
    # times). Not "any group of the same chord": Just Like Heaven's one D over three sung lines (4 bars) and Ain't No
    # Sunshine's held Am under "I know" (7 bars) are as long as the chart means them.
    sec_of = [toks[g['toks'][0]]['section'] for g in groups]
    nk = [(g['chord'], len(g['toks'])) for g in groups]
    rep = [(nk[j - 1] if j else None, gkey[j], nk[j + 1] if j + 1 < M else None) for j in range(M)]
    # a line the singing runs through is as long as the singing makes it: its lyric lines (from its first chord's row to
    # the next line's) were found in the singing and the last of them ends within LACK_ALLOW_BARS of the group's end
    # (Ain't No Sunshine's Bridge Am, held under 26 "I know"s, 7 bars). Ella's backing track has no singing to anchor.
    def sung_through(j):
        r0 = toks[groups[j]['toks'][0]]['row']
        r1 = toks[groups[j + 1]['toks'][0]]['row'] if j + 1 < M else len(rows)
        ends = [ln['end'] for ln in lines if r0 <= ln['row'] <= r1 and ln['t'] is not None and ln['end'] is not None]
        return bool(ends) and max(ends) >= beat_time(group_end[j]) - LACK_ALLOW_BARS * bpb * bl
    stretched = []
    for j in range(M):
        if sung_through(j):
            continue
        if j in lay_used and abs(gdur[j] - Lg[j]) <= bpb:   # --layout: the tab accounts for its bars
            continue
        oth = [gdur[k] for k in range(M) if k != j and rep[k] == rep[j]]
        if oth:
            med = float(np.median(oth))
            if gdur[j] >= LACK_STRETCH * med and gdur[j] - med >= LACK_ALLOW_BARS * bpb:
                stretched.append((gdur[j] - med, j, med, oth))
    for _x, j, med, oth in sorted(stretched, key=lambda v: (-v[0], v[1])):   # the most bars over first
        extra = int(round((gdur[j] - med) / bpb))
        why = ('The chart\'s %s line in %s (bars %d-%d) is stretched over %d bars where its other %d repeat%s (between the '
               'same chords) take%s %g.' % (groups[j]['chord'], sec_of[j], bar_beat(st2[j])[0], bar_beat(group_end[j] - 1)[0],
                                             gdur[j] // bpb, len(oth), '' if len(oth) == 1 else 's', 's' if len(oth) == 1 else '', med / bpb))
        cands = []
        for k in sorted(set([k for k in sec_first if k <= j] + [j + 1])):
            if k > M:
                continue
            # the stand-in takes exactly the extra bars (it scores LACK_EM a beat, worse than any chord, so it never
            # stretches past its minimum): the question is only WHERE they go
            emk = np.insert(em, k, LACK_EM, axis=1)
            enk = np.insert(entry2, k, entry2[:, min(k, M - 1)] if k < M else entry2[:, M - 1], axis=1)
            mk = list(mins[:k]) + [extra * bpb] + list(mins[k:])
            sk, ak = viterbi(np, emk, pre, enk, mk)
            endk = list(sk[1:]) + [ak]
            jj = j if k > j else j + 1
            if (endk[jj] - sk[jj]) >= 1.5 * med:
                continue
            gd = [max(1, e_ - s_) for i_, (s_, e_) in enumerate(zip(sk, endk)) if i_ != k]
            gs = [s_ for i_, s_ in enumerate(sk) if i_ != k]
            off = [o for o in sung_offsets(gs, gd) if abs(o['offBars']) > 1] if sung_any else []
            cands.append({'k': k, 'sk': sk, 'ak': ak, 'endk': endk, 'evidence': {
                'sungOff': len(off) if sung_any else None, 'sungOffBars': round(sum(abs(o['offBars']) for o in off), 2) if sung_any else None,
                'irregular': irregular(gd), 'fit': round(path_score(emk, enk, sk, ak), 2)}})
        if cands:
            cands.sort(key=lambda c: (c['evidence']['sungOff'] or 0, c['evidence']['sungOffBars'] or 0,
                                      c['evidence']['irregular'], -c['evidence']['fit']))
            places = []
            for c in cands:
                k, sk, endk = c['k'], c['sk'], c['endk']
                e_b = endk[k]
                if c is cands[0]:
                    # how many bars: the stretch says `extra`, but the bars it lacks can be more (some soak into the
                    # chords around them). With singing, the length up to 2 x extra that leaves the sections closest
                    # to their sung lines; without, the bar line up to 2 x extra bars on where the sound changes most
                    # (at least LACK_SOUND x the usual and more than at `extra`).
                    if sung_any:
                        bestL = (c['evidence']['sungOff'], c['evidence']['sungOffBars'], extra, sk, endk)
                        for L in range(extra + 1, 2 * extra + 1):
                            emL = np.insert(em, k, LACK_EM, axis=1)
                            enL = np.insert(entry2, k, entry2[:, min(k, M - 1)] if k < M else entry2[:, M - 1], axis=1)
                            sL, aL = viterbi(np, emL, pre, enL, list(mins[:k]) + [L * bpb] + list(mins[k:]))
                            eL = list(sL[1:]) + [aL]
                            gdL = [max(1, e_ - s_) for i_, (s_, e_) in enumerate(zip(sL, eL)) if i_ != k]
                            gsL = [s_ for i_, s_ in enumerate(sL) if i_ != k]
                            offL = [o for o in sung_offsets(gsL, gdL) if abs(o['offBars']) > 1]
                            sc_ = (len(offL), round(sum(abs(o['offBars']) for o in offL), 2))
                            if sc_ < bestL[:2]:
                                bestL = (sc_[0], sc_[1], L, sL, eL)
                        if bestL[2] != extra:
                            c['evidence'].update({'sungOff': bestL[0], 'sungOffBars': bestL[1], 'barsBySinging': bestL[2]})
                            sk, endk = bestL[3], bestL[4]
                            e_b = endk[k]
                    else:
                        base = novelty(sk[k] + extra * bpb)
                        ends = [(novelty(sk[k] + L * bpb), L) for L in range(extra + 1, 2 * extra + 1) if sk[k] + L * bpb <= B]
                        ends = [(v_, L) for v_, L in ends if v_ is not None]
                        top = max(ends, default=(0.0, extra))
                        if top[0] >= LACK_SOUND and top[0] > (base or 0.0) + 0.2:
                            Ls = max(L for v, L in ends if v == top[0])
                            e_b = sk[k] + Ls * bpb
                            c['evidence']['barsBySound'] = Ls
                p = place_of(sk[k], e_b, before_of(k))
                c['evidence']['soundChange'] = [novelty(p['s_b']), novelty(p['e_b'])]
                p['evidence'] = c['evidence']
                p['_cf'] = [int(v) for v in sk]
                places.append(p)
            # the evidence disagrees: the place where the record's sound changes most is not the first, or (with
            # singing) the sung lines and the chart's repeats pick different places. Up to LACK_PLACES places are
            # named, the sound's pick among them; the confidence drops.
            by_sound = max(places, key=lambda q: float(np.mean([v_ for v_ in q['evidence']['soundChange'] if v_ is not None] or [0.0])))
            by_rep = min(places, key=lambda q: (q['evidence']['irregular'], -q['evidence']['fit']))
            agree = by_sound is places[0] and by_rep is places[0]
            # R6-m4 (fix round 8): the first place, the sound's pick and the repeats' pick always shown, then the rest
            # by rank up to LACK_PLACES, in rank order
            must = [places[0]] + [q for q in (by_sound, by_rep) if q is not places[0]]
            keep = []
            for q in must + places[1:]:
                if len(keep) < LACK_PLACES and not any(q is k_ for k_ in keep):
                    keep.append(q)
            shown = [q for q in places if any(q is k_ for k_ in keep)]
            for q in places:
                q['evidence'] = {k_: v_ for k_, v_ in q['evidence'].items() if v_ is not None}
            lack_flag(why, shown, places[0]['_cf'], 0.5 if agree else 0.3)
        else:
            lack_flag(why + ' No one place for the missing bars ends the stretch.',
                      [place_of(group_end[j] - extra * bpb, group_end[j], before_of(j + 1))])
        break   # one stretch is enough to ask: his answer changes the chart and prepare runs again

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
                     % (rows[ln['row']]['line'], ln['section'] or 'no section'), 'keep', {'row': ln['row'] + 1, 'line': rows[ln['row']]['line'],
                     'section': ln['section'], 'bestScore': ln['score']}, 0.5)

    # 9. sections: one per @Section heading (R5-4: a name the chart uses twice is two sections, never one)
    sections, seen = [], []
    for ri, row in enumerate(rows):
        if row['block'] in seen:
            continue
        seen.append(row['block'])
        first = next((c for c, t in zip(chordTimes, toks) if rows[t['row']]['block'] == row['block']), None)
        sung = next((ln for ln in lines if rows[ln['row']]['block'] == row['block'] and ln['t'] is not None), None)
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
        elif any(rows[ln['row']]['block'] == row['block'] and ln['sung'] for ln in lines):
            ev.append('its lines were not found in the singing')
        else:
            ev.append('no words: the band alone')
        sections.append({'name': row['section'] or '(no section)', 'fromBar': fb, 'evidence': '; '.join(ev)})
    for i, s in enumerate(sections):
        nxt = sections[i + 1]['fromBar'] if i + 1 < len(sections) else nbars + 1
        s['bars'] = (nxt - s['fromBar']) if (s['fromBar'] and nxt) else None

    # (c) CHART-LACKS-BARS against the singing (R5-3): every section whose singing was found starts within 1.5 bars of
    # where it should, by its first sung line: from the section's first chord to that line's start, the chart's lines
    # before it take what they usually take (their repeats' median), give or take a bar. More is bars the chart lacks
    # (a part soaked into the section: Just Like Heaven without its Interlude puts Verse 2 4 bars early); less is a
    # section laid out after its singing. R6-m5 (fix round 8): "off" is more than SUNG_OFF_BARS = 1.5 bars. A correct
    # chart is off by up to a bar: the offset runs from the line's first word found (a sung pickup, a word found a beat
    # early), measured -1.0 on Just Like Heaven's Chorus 2 and at most 0.75 on Ain't No Sunshine; a part the chart lacks
    # is whole bars, 2 at the least (its 4-bar answer for the 8-bar Interlude left Verse 2 3.25 bars off). 1.5 is
    # halfway, the same on every song. Raised when no other chart-lacks-bars question is open (one at a time: his
    # answer changes the chart and prepare runs again, and this check runs again on it).
    if sung_any and not lack_n[0]:
        offs = [o for o in sung_offsets(st2, gdur) if abs(o['offBars']) > SUNG_OFF_BARS]
        if offs:
            o = offs[0]
            more = ('; also ' + '; '.join('@%s (bar %d, sung from bar %d, %+g bars)' % (q['section'], q['sectionBar'], q['sungBar'], q['offBars'])
                                          for q in offs[1:])) if len(offs) > 1 else ''
            # the line by its place in the section, never its words (review m5: one word per flag at most)
            nth = 1 + sum(1 for r_ in range(o['row']) if rows[r_]['block'] == o['block'] and (rows[r_]['lyric'] or '').strip())
            why = ('@%s starts at bar %d, but its first sung line found (its lyric line %d) starts at %.1f s (bar %d), and the chart\'s '
                   'lines before it usually take %g bar%s: the section stands %g bars %s its singing%s.'
                   % (o['section'], o['sectionBar'], nth, o['sungT'], o['sungBar'],
                      o['expectedBars'], '' if o['expectedBars'] == 1 else 's', round(abs(o['offBars']), 1),
                      'ahead of' if o['offBars'] > 0 else 'behind', more))
            gi0 = next(j for j in range(M) if blk[groups[j]['toks'][0]] == o['block'])
            if o['offBars'] > 0:
                nbx = int(round(o['offBars']))
                p = place_of(o['fromBeat'], o['fromBeat'] + nbx * bpb, before_of(gi0))
                lack_flag(why + ' The chart lacks bars before the singing.', [p], None, 0.4)
            else:
                lack_n[0] += 1
                flag('chart-lacks-bars', why + ' The chart\'s part before it may hold bars the record does not play, or a '
                     'line found in the wrong place. Answer "no" to build it as laid out, or the lead changes chart.txt '
                     'and prepare runs again.', 'no',
                     {'section': o['section'], 'sectionBar': o['sectionBar'], 'sungBar': o['sungBar'], 'offBars': o['offBars'],
                      'why': why, 'sungLinesFound': True}, 0.4, 'jonathan')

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
            # the proposal is the record's OWN offset, as level.mjs's "cents" (+26 = bring it down 26; review M1)
            flag('tuning-shift', 'The record is %+.1f cents from A = 440: shift it %s %.1f cents to A = 440 before levelling?'
                 % (cents, 'down' if cents > 0 else 'up', abs(cents)),
                 {'cents': round(cents, 1)}, {'cents': round(cents, 1), 'crest': round(crest, 2)}, 0.9)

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
    if lay_ev is not None:
        result['layout'] = lay_ev
    with open(os.path.join(out, 'analysis.json'), 'w') as fh:
        json.dump(result, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    write_txt(result, os.path.join(out, 'analysis.txt'), slug, a.six_eight)
    if a.track:
        compare_track(np, a.track, result)
    # R4-3 (fix round 6): a 6/8 build says 6/8, never "6/4 at 185" (the six counted beats are eighths)
    print('song-analyze: %s: %s, %d bars (%s, largest gap %.0f ms), %d chart chords, %d flags -> %s'
          % (slug, ('6/8 (six tracked eighths a bar), %.1f eighths a minute (%.1f big beats)' % (60.0 / bl, 20.0 / bl))
             if a.six_eight else '%d/4, %.1f a minute' % (bpb, 60.0 / bl), nbars, chosen, gap * 1000, len(toks), len(flags), out))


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


def write_txt(r, path, slug, six_eight=False):
    L = ['# %s: the record measured against the chart (tools/song-analyze.py). Numbers: analysis.json.' % slug,
         'FILE      %s, %.2f s' % (r['record']['file'], r['record']['durationSec']),
         'TUNING    %+.1f cents from A = 440' % r['tuning']['cents'],
         'DISTORTED %s (crest %.2f; under %.1f = distorted)' % ('yes' if r['distortion']['distorted'] else 'no',
                                                                 r['distortion']['value'], r['distortion']['threshold']),
         ('METER     6/8: six tracked eighths a bar (two big beats), from %s' % r['meter']['how'] if six_eight else
          'METER     %d beats a bar, from %s' % (r['meter']['beatsPerBar'], r['meter']['how'])),
         ('TEMPO     %.1f eighths a minute (%.1f big beats), %s' % (r['tempo']['bpm'], r['tempo']['bpm'] / 3,
                                                                    'steady' if r['tempo']['steady'] else 'drifting') if six_eight else
          'TEMPO     %.1f a minute, %s' % (r['tempo']['bpm'], 'steady' if r['tempo']['steady'] else 'drifting')),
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
