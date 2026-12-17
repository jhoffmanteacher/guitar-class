#!/usr/bin/env python3
"""tools/song-closed-loop.py: the play-along builder's closed loop (review-xhigh, 2026-12-17; Jonathan's pick
"Fixes + closed-loop test").

Renders a made-up band record from a KNOWN chart (made-up chords and made-up words: no real song, no real lyric),
runs `node tools/song-build.mjs prepare` on it, and checks what the builder read against what was played:
  - prepare's exit (0 unless the case expects a stop) and, for a stop, the words its message must hold;
  - the meter (beats a bar);
  - every bar line, within 40 ms;
  - every chord per bar, and every chart chord on its beat (half a beat);
  - every section start;
  - the sung pickup;
  - EXACTLY the questions it asks Jonathan (owner "jonathan" in FLAGS.json), by kind, and any it must also raise;
  - for the tuning cases, the level step (tools/song-build/level.mjs) with the proposal, or with "leave".
WHY: the throwaway version of this loop, written for the xhigh review, found four MAJOR bugs that seven review rounds
and three real-song proofs had missed (the shift's sign, a distorted record that could never build, a section that
starts on the last section's chord, a 3/4 counted 6). A known answer exposes a rule or plumbing error at once.

Usage:
  python3 tools/song-closed-loop.py                  every case in tools/song-build/closed-loop/
  python3 tools/song-closed-loop.py --only a,b       those cases (file names without .json)
  python3 tools/song-closed-loop.py --keep DIR       keep the records and prepare folders in DIR (else a temp folder)
  python3 tools/song-closed-loop.py --list           the cases and what each proves
Exit 0 every case passed; 1 a case failed (each failure printed); 2 usage.

WHEN: after any change to tools/song-analyze.py, tools/song-build.mjs, tools/song-build/ or tools/song-chart.mjs.
Not in checks.mjs: it needs the venv (tools/song_common.py) and ffmpeg, and takes about a minute a case. The cases run
one after another: two song-analyze.py runs at once broke librosa's cache (the analyzer now waits for the other).

LIMITS: a clean sine bass, triads and a drum kit, no voice. It proves the rules and the plumbing, not the accuracy on
a real mix: the real-song regressions (Ain't No Sunshine, Just Like Heaven, Maggot Brain: the same analysis.json
before and after a change) stay, and a real record outranks a made-up one when a threshold is tuned.

A CASE (tools/song-build/closed-loop/<name>.json):
  about        one line: what it proves
  bpm, bpb     the tempo and the beats a bar
  countIn      drum beats before the first bar (default one bar)
  introBars    bars the band plays after the count-in that the chart LACKS (["Em", "Em"]: no words)
  feel         rock (default) | waltz (bass on 1, comping on 2 and 3) | six8 (bass on 1 and 4 of six eighths)
  drift        tempo drift, a fraction (0.04: +-4%, one cycle every driftBars bars, default 16)
  tempoStep    [fromBar, factor]: a real tempo change
  cents        the record's tuning, cents from A = 440
  distort      a fuzz guitar: the triads held and driven this hard into tanh, the drums quieter (crest under 3.0)
  pickupWords  words sung on the beats just before bar 1 (a sung pickup)
  barsPerLine  bars per chart line (default 2)
  sections     [{ name, bars: ["Am", "G:2 C:2", "N.C."], sung: true }]: "N.C." is a stop (the band silent)
  prepare      more prepare arguments (["--meter", "3/4"])
  expect       { exit: 0, beatsPerBar, pickupBeats, jonathan: ["meter"], include: ["tuning-shift"],
                 question: { "meter": ["3/4", "6/8"] }, message: ["ask Jonathan that question first"],
                 proposed: { "tuning-shift": { "cents": 25 } } (numbers within 2), level: "proposal" | "leave",
                 beatMap: "map" | "grid", steady: false, barMs: 40, barLines: true, chords: true, sections: true }
  A check set to false is not made (a case whose point is elsewhere, or a stop before the analysis).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CASES = os.path.join(HERE, 'song-build', 'closed-loop')
_sc = importlib.util.spec_from_file_location('song_common', os.path.join(HERE, 'song_common.py'))
SC = importlib.util.module_from_spec(_sc)
_sc.loader.exec_module(SC)

SR = 44100
BAR_MS = 40          # every bar line within this of the played one
PC = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8,
      'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
NC = 'N.C.'
VOCAB = 'sun rain wind moon star road town home sky fire tree rose lake hill bird song day night gold blue'.split()


def chord_pcs(n):
    m = re.match(r'^([A-G][#b]?)(m?)', n)
    r = PC[m.group(1)]
    return r, [r, (r + (3 if m.group(2) else 4)) % 12, (r + 7) % 12]


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12.0)


def bars_of(case, key='sections'):
    """[(section, [[chord, beats], ...])] with free lengths shared out over the bar"""
    bpb, out = case['bpb'], []
    for s in case[key]:
        for b in s['bars']:
            toks = []
            for t in b.split():
                n, _, bt = t.partition(':')
                toks.append([n, float(bt) if bt else None])
            free = [x for x in toks if x[1] is None]
            fixed = sum(x[1] for x in toks if x[1] is not None)
            for x in free:
                x[1] = (bpb - fixed) / len(free)
            out.append((s['name'], toks))
    return out


def render(np, case, out):
    """record.mp3, chart.txt, words.json (song-check.py's shape) and truth.json into `out`"""
    os.makedirs(out, exist_ok=True)
    bpm, bpb = case['bpm'], case['bpb']
    drift, per = case.get('drift', 0.0), case.get('driftBars', 16)
    cents = case.get('cents', 0.0)
    k = 2 ** (cents / 1200.0)
    rng = np.random.default_rng(1)
    bars = bars_of(case)
    intro = bars_of({'bpb': bpb, 'intro': [{'name': 'intro', 'bars': case.get('introBars', [])}]}, 'intro')
    cin = case.get('countIn', bpb)
    lead = cin + len(intro) * bpb          # the beat bar 1 starts on
    tail = case.get('tailBeats', bpb * 2)
    nbeats = lead + len(bars) * bpb + tail
    d = 60.0 / bpm * (1 + drift * np.sin(2 * np.pi * np.arange(nbeats) / (per * bpb)))
    if case.get('tempoStep'):
        fb, fac = case['tempoStep']
        d[lead + (fb - 1) * bpb:] /= fac
    t0 = 1.5
    beat_t = t0 + np.concatenate([[0], np.cumsum(d)])[:nbeats + 1]
    dur = beat_t[-1] + 2.5
    y = np.zeros(int(dur * SR) + SR)

    def add(t, sig):
        i = int(t * SR)
        y[i:i + len(sig)] += sig[:max(0, len(y) - i)]

    def tone(f, length, amp, decay, harm=4):
        tt = np.arange(int(length * SR)) / SR
        s = np.zeros_like(tt)
        for h in range(1, harm + 1):
            s += np.sin(2 * np.pi * f * k * h * tt) / h ** 1.3
        return amp * s * np.exp(-tt * decay) * np.minimum(1, tt / 0.004)

    def noise(length, amp, decay):
        n = np.diff(np.concatenate([[0], rng.standard_normal(int(length * SR))]))
        return kit * amp * n * np.exp(-np.arange(len(n)) / SR * decay)

    def kick():
        tt = np.arange(int(0.18 * SR)) / SR
        f = 45 + 70 * np.exp(-tt * 30)
        return kit * 0.9 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 18)

    feel = case.get('feel', 'rock')
    dist = case.get('distort', 0)
    kit = 0.3 if dist else 1.0   # the drums under a fuzz guitar
    # which beats are a stop (N.C.): the whole band rests there
    stop = np.zeros(nbeats, bool)
    for bi, (_s, toks) in enumerate(bars):
        at = 0.0
        for n, bt in toks:
            if n == NC:
                st = lead + bi * bpb + int(round(at))
                stop[st:st + int(round(bt))] = True
            at += bt
    for i in range(nbeats - tail // 2):
        if stop[i]:
            continue
        t, pos = beat_t[i], (i - lead) % bpb
        if feel == 'waltz':
            add(t, kick() if pos == 0 else noise(0.12, 0.25, 30))
        elif feel == 'six8':
            if pos == 0:
                add(t, kick())
            elif pos == 3:
                add(t, noise(0.15, 0.35, 25))
        else:
            add(t, kick() if pos % 2 == 0 else noise(0.15, 0.35, 25))
            add(t + d[i] / 2, noise(0.04, 0.08, 80))
        add(t, noise(0.04, 0.08, 80))

    def play(b0, toks):
        at = 0.0
        for n, bt in toks:
            st, nb = b0 + at, int(round(bt))
            if n != NC:
                r, pcs = chord_pcs(n)
                for j in range(nb):
                    bi_ = int(st) + j
                    t, ln = beat_t[bi_], d[bi_] * 0.95
                    bass = 28 + (r - 4) % 12 + 12
                    if not ((feel == 'waltz' and j % bpb) or (feel == 'six8' and j % 3)):
                        add(t, tone(hz(bass), ln, 0.55, 3.0, 5))
                    if (feel == 'waltz' and j % bpb == 0) or (feel == 'six8' and j % 3 == 0):
                        continue
                    if dist:   # a fuzz guitar: the triad held at full level, squashed (tanh): a flat, dense sound
                        g = sum(tone(hz(60 + p), ln, 1.0, 0.0, 1) for p in pcs)
                        add(t, 0.3 * np.tanh(dist * g) / np.tanh(dist))
                        continue
                    for p in pcs:
                        add(t, tone(hz(60 + p), ln, 0.12, 5.0, 3))
            at += bt

    for ii, (_s, toks) in enumerate(intro):
        play(cin + ii * bpb, toks)
    truth_chords, truth_bars = [], []
    for bi, (_s, toks) in enumerate(bars):
        b0 = lead + bi * bpb
        truth_bars.append(float(beat_t[b0]))
        at = 0.0
        for n, bt in toks:
            truth_chords.append({'bar': bi + 1, 'beat': at + 1, 'chord': n})
            at += bt
        play(b0, toks)
    end_b = lead + len(bars) * bpb
    truth_bars.append(float(beat_t[end_b]))
    last = next(n for _s, toks in reversed(bars) for n, _b in reversed(toks) if n != NC)
    r, pcs = chord_pcs(last)
    for p in pcs:
        add(beat_t[end_b], tone(hz(60 + p), 2.0, 0.12, 1.5, 3))
    add(beat_t[end_b], tone(hz(28 + (r - 4) % 12 + 12), 2.0, 0.5, 1.5, 5))
    y = y / np.abs(y).max() * 0.7
    pcm = (y * 32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ac', '2',
                    '-c:a', 'libmp3lame', '-b:a', '192k', os.path.join(out, 'record.mp3')], input=pcm, check=True)

    # the chart: a made-up word a beat, each chord name over the word on its beat; Whisper's words on those beats
    chart, segs, wi, bi, secs = ['# made-up chart (tools/song-closed-loop.py)'], [], 0, 0, []
    lpb = case.get('barsPerLine', 2)
    npk = case.get('pickupWords', 0)
    for s in case['sections']:
        sung = s.get('sung', True)
        chart.append('@' + s['name'])
        secs.append({'name': s['name'], 'fromBar': bi + 1})
        sb = list(range(bi, bi + len(s['bars'])))
        bi += len(s['bars'])
        for L in range(0, len(sb), lpb):
            cl, ly, seg = '', '', []
            if npk and L == 0 and sb[0] == 0 and sung:   # the pickup: words before bar 1, on the first line
                for j in range(npk):
                    w = VOCAB[wi % len(VOCAB)]
                    wi += 1
                    t = float(beat_t[lead - npk + j])
                    seg.append({'start': round(t, 2), 'end': round(t + d[0] * 0.8, 2), 'word': w, 'probability': 0.9})
                    ly += w + ' '
            for b in sb[L:L + lpb]:
                at, starts = 0.0, {}
                for n, bt in bars[b][1]:
                    starts[int(round(at))] = n
                    at += bt
                for j in range(bpb):
                    w = VOCAB[wi % len(VOCAB)]
                    wi += 1
                    if j in starts:
                        cl = cl.ljust(len(ly)) + starts[j] + ' '
                    ly += w + ' '
                    t = float(beat_t[lead + b * bpb + j])
                    seg.append({'start': round(t, 2), 'end': round(t + d[0] * 0.8, 2), 'word': w, 'probability': 0.9})
            chart.append('!' + cl.rstrip())
            if sung:
                chart.append(ly.rstrip())
                segs.append({'start': seg[0]['start'], 'end': seg[-1]['end'], 'text': ' '.join(x['word'] for x in seg),
                             'words': seg})
        chart.append('')
    with open(os.path.join(out, 'chart.txt'), 'w') as f:
        f.write('\n'.join(chart) + '\n')
    json.dump({'model': 'synthetic', 'language': 'en', 'duration': round(dur, 2), 'segments': segs},
              open(os.path.join(out, 'words.json'), 'w'), indent=1)
    truth = {'beatsPerBar': bpb, 'barTimes': truth_bars, 'chords': truth_chords, 'sections': secs, 'cents': cents,
             'pickupBeats': npk}
    json.dump(truth, open(os.path.join(out, 'truth.json'), 'w'), indent=1)
    return truth


NEAR = 2.0   # a proposed number (cents) within this of the case's


def close(got, want):
    if isinstance(want, dict):
        return isinstance(got, dict) and set(got) == set(want) and all(close(got[k], want[k]) for k in want)
    if isinstance(want, (int, float)) and isinstance(got, (int, float)):
        return abs(got - want) <= NEAR
    return got == want


def compare(np, case, truth, an, flags, res, fails):
    """every check the case asks for; failures appended to `fails`"""
    ex = case.get('expect', {})
    want_exit = ex.get('exit', 0)
    if res['exit'] != want_exit:
        fails.append('prepare exit %s, expected %s: %s' % (res['exit'], want_exit, res['tail']))
    for m in ex.get('message', []):
        if m not in res['all']:
            fails.append('prepare\'s output lacks "%s"' % m)
    if flags is None:
        if ex.get('jonathan') is not None or ex.get('include'):
            fails.append('no FLAGS.json (%s)' % res['tail'])
        return
    jon = sorted(f['kind'] for f in flags if f.get('owner') == 'jonathan')
    if jon != sorted(ex.get('jonathan', [])):
        fails.append('questions for Jonathan %s, expected %s: %s' % (jon, sorted(ex.get('jonathan', [])), '; '.join(
            '%s: %s' % (f['id'], f['question'][:160]) for f in flags if f.get('owner') == 'jonathan')))
    kinds = {f['kind'] for f in flags}
    for kd in ex.get('include', []):
        if kd not in kinds:
            fails.append('no %s flag' % kd)
    for kd, words in ex.get('question', {}).items():
        qs = [f['question'] for f in flags if f['kind'] == kd]
        for w in words:
            if not any(w in q for q in qs):
                fails.append('the %s question does not name "%s": %s' % (kd, w, qs[:1]))
    for kd, prop in ex.get('proposed', {}).items():
        got = [f['proposed'] for f in flags if f['kind'] == kd]
        if not any(close(g, prop) for g in got):
            fails.append('%s proposes %s, expected %s (numbers within %g)' % (kd, got, prop, NEAR))
    if an is None:
        return
    bpb = an['meter']['beatsPerBar']
    if bpb != ex.get('beatsPerBar', truth['beatsPerBar']):
        fails.append('meter %d a bar, expected %d (%s)' % (bpb, ex.get('beatsPerBar', truth['beatsPerBar']),
                                                         an['meter'].get('how', '')[:100]))
        return
    bm = an['beatMap']
    if 'beatMap' in ex and bm['chosen'] != ex['beatMap']:
        fails.append('beat map "%s", expected "%s" (largest gap %s ms)' % (bm['chosen'], ex['beatMap'], bm.get('maxGapMs')))
    if 'steady' in ex and an['tempo']['steady'] != ex['steady']:
        fails.append('tempo read as %s, expected %s' % ('steady' if an['tempo']['steady'] else 'not steady',
                                                        'steady' if ex['steady'] else 'not steady'))
    if bm.get('pickupBeats', 0) != ex.get('pickupBeats', truth['pickupBeats']):
        fails.append('pickup %s beats, expected %s' % (bm.get('pickupBeats'), ex.get('pickupBeats', truth['pickupBeats'])))
    if ex.get('barLines', True):
        tb, mb = np.array(truth['barTimes']), np.array(bm['barTimes'])
        n = min(len(tb), len(mb))
        e = np.abs(mb[:n] - tb[:n]) * 1000
        lim = ex.get('barMs', BAR_MS)
        off = int((e > lim).sum())
        if off or n < len(tb) - 1:
            fails.append('bar lines: %d of %d over %d ms (largest %.0f ms), %d bars read for %d played'
                         % (off, n, lim, e.max(), len(mb) - 1, len(tb) - 1))
        res['barLines'] = 'largest %.0f ms over %d' % (e.max(), n)
    if ex.get('chords', True):
        want = {}
        for c in truth['chords']:
            if c['chord'] != NC:
                want.setdefault(c['bar'], []).append(c['chord'])
        bad = []
        for b in an['bars']:
            got = [x[0] for x in b['chords'] if x[0]]
            got = [g for i, g in enumerate(got) if i == 0 or g != got[i - 1]]
            w = want.get(b['bar'], [])
            w = [g for i, g in enumerate(w) if i == 0 or g != w[i - 1]]
            if got != w and b['bar'] <= len(truth['barTimes']) - 1:
                bad.append('bar %d %s read %s' % (b['bar'], w or '-', got or '-'))
        if bad:
            fails.append('chords per bar: %d wrong (%s)' % (len(bad), ', '.join(bad[:5])))
        ct, tc = an.get('chordTimes', []), truth['chords']
        if len(ct) != len(tc):
            fails.append('%d chart chords read, %d played' % (len(ct), len(tc)))
        else:
            off = [(c['bar'] - t['bar']) * bpb + (c['beat'] - t['beat']) for c, t in zip(ct, tc)]
            wrong = [(t['chord'], t['bar'], round(o, 2)) for o, t in zip(off, tc) if abs(o) >= 0.5]
            if wrong:
                fails.append('chart chords off their beat: %d of %d (%s)' % (len(wrong), len(tc), wrong[:5]))
            res['chords'] = '%d of %d on the beat' % (len(tc) - len(wrong), len(tc))
    if ex.get('sections', True):
        got = [s['fromBar'] for s in an['sections']]
        w = [s['fromBar'] for s in truth['sections']]
        if got != w:
            fails.append('sections start at %s, expected %s' % (got, w))


def level(case, out, flags, fails, res):
    """the level step with the proposal ("proposal": the tuning-shift's cents) or as recorded ("leave")"""
    how = case['expect']['level']
    a = {'src': os.path.join(out, 'record.mp3'), 'out': os.path.join(out, 'levelled.mp3')}
    if how == 'proposal':
        f = next((f for f in flags or [] if f['kind'] in ('tuning-shift', 'tuning-distorted') and isinstance(f.get('proposed'), dict)), None)
        if not f:
            fails.append('level: no tuning flag with a proposal')
            return
        a['cents'] = f['proposed']['cents']
    else:
        f = next((f for f in flags or [] if f['kind'] == 'tuning-distorted'), None)
        if not f:
            fails.append('level: no tuning-distorted flag to leave')
            return
        a['hz'] = round(440.0 * 2 ** (f['evidence']['cents'] / 1200.0))
    js = ("import { runLevelPy } from %s; console.log(JSON.stringify(runLevelPy(%s, JSON.parse(process.argv[1]))));"
          % (json.dumps('file://' + os.path.join(HERE, 'song-build', 'level.mjs')), json.dumps(ROOT)))
    r = subprocess.run(['node', '--input-type=module', '-e', js, json.dumps(a)], capture_output=True, text=True, cwd=ROOT)
    line = (r.stdout or '').strip().split('\n')[-1]
    try:
        lv = json.loads(line)
    except ValueError:
        lv = None
    if not lv or not lv.get('ok'):
        fails.append('level (%s %s): %s' % (how, {k: v for k, v in a.items() if k in ('cents', 'hz')},
                                           (lv or {}).get('why') or (r.stdout + r.stderr)[-300:]))
    else:
        res['level'] = 'ok: copy %+.1f cents%s' % (lv['centsOut'], ' (as recorded, %d Hz)' % a['hz'] if 'hz' in a else ', shifted %+g' % a['cents'])


def run_case(np, name, case, work):
    out, prep = os.path.join(work, name, 'record'), os.path.join(work, name, 'prepare')
    shutil.rmtree(os.path.join(work, name), ignore_errors=True)
    truth = render(np, case, out)
    cmd = ['node', os.path.join(ROOT, 'tools', 'song-build.mjs'), 'prepare', os.path.join(out, 'record.mp3'),
           os.path.join(out, 'chart.txt'), '--song', 'Closed loop ' + name, '--artist', 'Test Band', '--lang', 'en',
           '--words', os.path.join(out, 'words.json'), '--out', prep] + case.get('prepare', [])
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=ROOT)
    allout = (r.stdout or '') + (r.stderr or '')
    res = {'exit': r.returncode, 'all': allout, 'tail': ' '.join(allout.strip().split('\n')[-2:])[-400:]}
    fl = os.path.join(prep, 'FLAGS.json')
    flags = json.load(open(fl))['flags'] if os.path.exists(fl) else None
    ap = os.path.join(prep, 'work', 'analysis', 'analysis.json')
    an = json.load(open(ap)) if os.path.exists(ap) else None
    fails = []
    compare(np, case, truth, an, flags, res, fails)
    if case.get('expect', {}).get('level'):
        level(case, out, flags, fails, res)
    return fails, res


def main(argv):
    if '-h' in argv or '--help' in argv:
        print(__doc__)
        return 0
    names = sorted(f[:-5] for f in os.listdir(CASES) if f.endswith('.json'))
    if '--list' in argv:
        for n in names:
            print('%-16s %s' % (n, json.load(open(os.path.join(CASES, n + '.json'))).get('about', '')))
        return 0
    only, keep = None, None
    if '--only' in argv:
        only = argv[argv.index('--only') + 1].split(',')
        bad = [n for n in only if n not in names]
        if bad:
            print('song-closed-loop: no case %s (--list)' % ', '.join(bad), file=sys.stderr)
            return 2
    if '--keep' in argv:
        keep = os.path.abspath(argv[argv.index('--keep') + 1])
        if keep == ROOT or keep.startswith(ROOT + os.sep):
            print('song-closed-loop: --keep goes outside the checkout', file=sys.stderr)
            return 2
    SC.bootstrap(__file__, argv, '--setup' in argv, ['numpy', 'librosa'], list(SC.ANALYZE_PINS),
                 'song-closed-loop: the venv is not there. In a cloud thread it sets itself up; elsewhere pass --setup '
                 'to make ' + SC.VENV, 'song-closed-loop: making or completing ' + SC.VENV + ' (about a minute, once)')
    import numpy as np
    import time
    work = keep or tempfile.mkdtemp(prefix='song-closed-loop-')
    failed = 0
    for n in only or names:
        case = json.load(open(os.path.join(CASES, n + '.json')))
        t0 = time.time()
        fails, res = run_case(np, n, case, work)
        took = time.time() - t0
        if fails:
            failed += 1
            print('✗ %s (%.0f s): %s' % (n, took, case.get('about', '')))
            for f in fails:
                print('    - ' + f)
        else:
            bits = [res[k] for k in ('barLines', 'chords', 'level') if k in res]
            print('✓ %s (%.0f s): %s%s' % (n, took, case.get('about', ''), (' [' + '; '.join(bits) + ']') if bits else ''))
        sys.stdout.flush()
    if not keep:
        shutil.rmtree(work, ignore_errors=True)
    print('%d of %d cases passed%s' % (len(only or names) - failed, len(only or names), '' if not keep else ' (kept in %s)' % keep))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
