#!/usr/bin/env python3
"""tools/song-build/closed-loop/synth.py: render a synthetic band record from a KNOWN chart, plus the chart.txt, a
words.json (as song-check.py writes it, the word under each chord sung on its beat) and truth.json (bar times, chord per
bar, section starts, meter, cents, pickup). Made-up chords and made-up words only. Usage: synth.py case.json outdir

From the review's closed-loop prototype (2026-12-17). Case keys: bpm, bpb, countIn, sections [{name, bars, sung?,
inChart?}], feel (rock|waltz|six8), drift/driftBars, a section's own keys "words" (sections with the same value sing the same made-up words)
and "misheard" (words.json gets other words there, as Whisper does on a loud band), tempoStep [fromBar, factor], tempoBump [fromBar, toBar, factor] (faster for those bars, then back), cents, distort (tanh drive: a
heavily distorted record), pickupBeats (sung words before the first chord, on the count-in), barsPerLine, vocab.
A bar is "Am", "Am:2 G:2" (beats), "Edim7@C#" (the bass plays C#; the chart says Edim7), or "N.C." (a stop: no bass, no chords, the drums go on)."""
import json, sys, os, subprocess
import numpy as np
SR = 44100
PC = {'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
def chord_pcs(n):
    import re
    if n == 'N.C.':
        return None, []
    m = re.match(r'^([A-G][#b]?)(dim7|m?)', n); r = PC[m.group(1)]
    if m.group(2) == 'dim7':   # four equal tones (Edim7 = E G Bb Db)
        return r, [r, (r + 3) % 12, (r + 6) % 12, (r + 9) % 12]
    return r, [r, (r + (3 if m.group(2) else 4)) % 12, (r + 7) % 12]
def hz(midi): return 440.0 * 2 ** ((midi - 69) / 12)
def main():
    case = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    bpm, bpb = case['bpm'], case['bpb']; drift = case.get('drift', 0.0); per = case.get('driftBars', 16)
    cents = case.get('cents', 0.0); k = 2 ** (cents / 1200)
    rng = np.random.default_rng(1)
    # bars: list of (section, [(chord, beats)])
    bars = []
    BASS_OVER = {}
    for s in case['sections']:
        for b in s['bars']:
            toks = []
            for t in b.split():
                n, _, bt = t.partition(':'); n, _, bo = n.partition('@')
                if bo: BASS_OVER[(len(bars), len(toks))] = PC[bo]   # "Edim7@C#": the bass plays C# (an inversion)
                toks.append([n, float(bt) if bt else None])
            free = [x for x in toks if x[1] is None]; fixed = sum(x[1] for x in toks if x[1] is not None)
            for x in free: x[1] = (bpb - fixed) / len(free)
            bars.append((s['name'], toks))
    cin = case.get('countIn', bpb); tail = case.get('tailBeats', bpb * 2)
    nbeats = cin + len(bars) * bpb + tail
    d = 60.0 / bpm * (1 + drift * np.sin(2 * np.pi * np.arange(nbeats) / (per * bpb)))
    if case.get('tempoStep'):  # (fromBar, factor): a real tempo change
        fb, fac = case['tempoStep']; d[cin + (fb - 1) * bpb:] /= fac
    if case.get('tempoBump'):  # (fromBar, toBar, factor): a section played faster, then the old tempo again
        fb, tb, fac = case['tempoBump']; d[cin + (fb - 1) * bpb:cin + tb * bpb] /= fac
    t0 = 1.5
    beat_t = t0 + np.concatenate([[0], np.cumsum(d)])[:nbeats + 1]
    dur = beat_t[-1] + 2.5
    y = np.zeros(int(dur * SR) + SR)
    gtr = np.zeros_like(y)   # the chords, apart: a distorted record clips them (a fuzz guitar), not the drums
    def add(t, sig, buf=None):
        buf = y if buf is None else buf
        i = int(t * SR); buf[i:i + len(sig)] += sig[:max(0, len(buf) - i)]
    def tone(f, length, amp, decay, harm=4):
        tt = np.arange(int(length * SR)) / SR; s = np.zeros_like(tt)
        for h in range(1, harm + 1): s += np.sin(2 * np.pi * f * k * h * tt) / h ** 1.3
        return amp * s * np.exp(-tt * decay) * np.minimum(1, tt / 0.004)
    def noise(length, amp, decay, hp):
        n = rng.standard_normal(int(length * SR)); tt = np.arange(len(n)) / SR
        if hp: n = np.diff(np.concatenate([[0], n]))
        return amp * n * np.exp(-tt * decay)
    def kick():
        tt = np.arange(int(0.18 * SR)) / SR; f = 45 + 70 * np.exp(-tt * 30)
        return 0.9 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 18)
    feel = case.get('feel', 'rock')
    # drums over every beat (count-in included), until the tail ends
    for i in range(nbeats):
        t = beat_t[i]; pos = (i - cin) % bpb
        if feel == 'waltz':
            if pos == 0: add(t, kick())
            else: add(t, noise(0.12, 0.25, 30, True))
        elif feel == 'six8':
            if pos == 0: add(t, kick())
            elif pos == 3: add(t, noise(0.15, 0.35, 25, True))
        else:
            if pos % 2 == 0: add(t, kick())
            else: add(t, noise(0.15, 0.35, 25, True))
            add(t + d[i] / 2, noise(0.04, 0.08, 80, True))
        add(t, noise(0.04, 0.08, 80, True))
    truth_chords, truth_bars = [], []
    for bi, (sec, toks) in enumerate(bars):
        b0 = cin + bi * bpb; truth_bars.append(float(beat_t[b0])); at = 0.0
        for ti, (n, bt) in enumerate(toks):
            st = b0 + at; r, pcs = chord_pcs(n)
            if (bi, ti) in BASS_OVER: r = BASS_OVER[(bi, ti)]
            if r is None:   # N.C.: a stop
                truth_chords.append({'bar': bi + 1, 'beat': at + 1, 'chord': n, 't': float(np.interp(st, np.arange(len(beat_t)), beat_t))})
                at += bt
                continue
            truth_chords.append({'bar': bi + 1, 'beat': at + 1, 'chord': n, 't': float(np.interp(st, np.arange(len(beat_t)), beat_t))})
            nb = int(round(bt))
            for j in range(nb):
                bi_ = int(st) + j; t = beat_t[bi_]; ln = d[bi_] * 0.95
                last = (j == nb - 1 and nb == bpb and bpb == 4)
                bass = 36 + ((r - 0) % 12) if r >= 4 else 48 + r - 12  # E2..D#3 range
                bass = 28 + (r - 4) % 12  # E1=28 .. D#2
                bass += 12
                if feel == 'waltz' and (j % bpb) != 0: pass
                elif feel == 'six8' and (j % 3) != 0: pass
                else: add(t, tone(hz(bass + (7 if last else 0)), ln, 0.55, 3.0, 5))
                if feel == 'waltz' and (j % bpb) == 0: continue
                if feel == 'six8' and (j % 3) == 0: continue
                for p in pcs: add(t, tone(hz(60 + (p - 0) % 12), ln, 0.12, 5.0, 3), gtr)
            at += bt
    end_b = cin + len(bars) * bpb; truth_bars.append(float(beat_t[end_b]))
    # last chord rings over the tail
    r, pcs = chord_pcs(bars[-1][1][-1][0])
    for p in pcs: add(beat_t[end_b], tone(hz(60 + p), 2.0, 0.12, 1.5, 3), gtr)
    if r is not None:
        add(beat_t[end_b], tone(hz(28 + (r - 4) % 12 + 12), 2.0, 0.5, 1.5, 5))
    if case.get('distort'):   # a heavily distorted record: the guitar driven into a hard-ish clip, and loud (crest under 3.0)
        g = np.tanh(gtr / (np.abs(gtr).max() + 1e-12) * float(case['distort']))
        y = y / np.abs(y).max() + g * 0.6
    else:
        y = y + gtr
    y = y / np.abs(y).max() * 0.7
    pcm = (y * 32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ac', '2',
                    '-c:a', 'libmp3lame', '-b:a', '192k', os.path.join(out, 'record.mp3')], input=pcm, check=True)
    # the chart: one lyric line per 2 bars, a made-up word per beat, the chord name over the word on its beat
    words_vocab = case.get('vocab', 'sun rain wind moon star road town home sky fire tree rose'.split())
    chart = ['# synthetic chart (closed-loop prototype)']
    segs, wi = [], 0
    lpb = case.get('barsPerLine', 2)
    cur = None
    bi = 0
    secs_truth = []
    pick = int(case.get('pickupBeats', 0))
    shared = {}
    for s in case['sections']:
        if s.get('words'):   # a repeated section: its words start at the same place in the list each time
            wi = shared.setdefault(s['words'], wi)
        sb = list(range(bi, bi + len(s['bars']))); bi += len(s['bars'])
        if s.get('inChart', True) is False:   # played on the record, missing from the chart (and not sung)
            continue
        chart.append('@' + s['name'] + (' [%s]' % s['meter'] if s.get('meter') else '')); secs_truth.append({'name': s['name'], 'fromBar': sb[0] + 1})
        for L in range(0, len(sb), lpb):
            line_bars = sb[L:L + lpb]; cl = ''; ly = ''; seg = []
            if pick and not segs and L == 0:   # the sung pickup: words on the count-in, before the first chord
                for j in range(pick):
                    w = words_vocab[wi % len(words_vocab)]; wi += 1
                    ly += w + ' '
                    t = float(beat_t[cin - pick + j])
                    seg.append({'start': round(t, 2), 'end': round(t + d[0] * 0.8, 2), 'word': w, 'probability': 0.9})
            for b in line_bars:
                toks = bars[b][1]; at = 0.0
                beat_start = {}
                for n, bt in toks: beat_start[int(round(at))] = n; at += bt
                for j in range(bpb):
                    w = words_vocab[wi % len(words_vocab)]; wi += 1
                    col = len(ly)
                    if j in beat_start:
                        cl = cl.ljust(col) + beat_start[j] + ' '
                    ly += w + ' '
                    t = float(beat_t[cin + b * bpb + j])
                    if s.get('sung', True): seg.append({'start': round(t, 2), 'end': round(t + d[0] * 0.8, 2), 'word': 'zz' + 'aeiou'[j % 5] * 3 if s.get('misheard') else w, 'probability': 0.9})
            chart.append('!' + cl.rstrip()); chart.append(ly.rstrip() if s.get('sung', True) else '')
            if not s.get('sung', True): chart.pop()
            if seg: segs.append({'start': seg[0]['start'], 'end': seg[-1]['end'], 'text': ' '.join(x['word'] for x in seg), 'words': seg})
        chart.append('')
    open(os.path.join(out, 'chart.txt'), 'w').write('\n'.join(chart) + '\n')
    json.dump({'model': 'synthetic', 'language': 'en', 'duration': round(dur, 2), 'segments': segs}, open(os.path.join(out, 'words.json'), 'w'), indent=1)
    json.dump({'bpm': bpb and 60 * bpb / np.median(np.diff(truth_bars)), 'beatsPerBar': bpb, 'barTimes': truth_bars, 'chords': truth_chords,
               'sections': secs_truth, 'cents': cents, 'feel': feel, 'pickupBeats': pick,
               'distort': bool(case.get('distort'))}, open(os.path.join(out, 'truth.json'), 'w'), indent=1)
    print('rendered', out, '%.1f s' % dur, len(bars), 'bars')
main()
