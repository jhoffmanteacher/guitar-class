#!/usr/bin/env python3
"""lead-audit.py - checks a lead part against the record, note by note (WORK-ORDER-solos.md S4).

For each note of the part: is its pitch heard in the lead's range while it sounds, and does a picked note start
within a sixteenth of an onset? A bent note is checked at its bend's TARGET (over the note's last 40%; a release's 30-60%) and,
unless it is a pre-bend, at its fretted pitch at the start. A hammer-on, pull-off, slide or pre-bend re-pick is not
held to an onset (no pick). Prints "N of N notes found" and every note it could not find, with its bar and beat.

    python3 tools/lead-audit.py --mp3 <record> --part <part.json> --track <track.json> [--cents -28] [--json out]

  part.json   {"notes": [ {bar, beat, beats, midi, bend?, prebend?, release?, into?}, ... ]}  (bar from 1, beat from 0)
              or the card's own form: {"fromBar": 17, "beatsPerBar": 6, "notes": [card notes, rests included]}
  track.json  the SNIPPET_TRACKS entry: beatsPerBar and barTimes (barTimes[b - 1] = when bar b starts, seconds)
  --cents     how far the record sits from A440 (Maggot Brain's as-recorded file: about -28)
  --json      every note's row: bar, beat, midi, ok, detail (the printed words) and checks (S5: each test as
              {check: pitch|target|fretted|onset, heard, rank/below or ms/within}; the builder reads a bent note's
              "target" from it), plus string, fret and bend

Heard = the target pitch is one of the three strongest pitches between MIDI 55 and 96 in the note's averaged
constant-Q spectrum (a third of a semitone a bin, tuned to the record), or within 6 dB of the strongest; the
octave above counts too (a fuzz lead's octave can outweigh its fundamental). Needs numpy,
scipy and librosa (the builder's venv if there is one: python3 -m venv /tmp/venv && /tmp/venv/bin/pip install librosa).
Reads the record from wherever it is given; no record is committed. Not part of checks.mjs.
"""
import argparse, json, sys
import numpy as np
import librosa

LOW, HIGH, BPS = 55, 96, 3   # MIDI range, bins per semitone

def notes_from(part):
    if 'fromBar' in part:
        bpb, out, at = part['beatsPerBar'], [], 0.0
        for n in part['notes']:
            if not n.get('rest'):
                k = int((at + 1e-6) // bpb)   # thirds add up to 47.9999999: that note starts bar 9, not beat 7 of bar 8 (S5)
                o = dict(n); o['bar'] = part['fromBar'] + k; o['beat'] = max(0.0, at - k * bpb)
                out.append(o)
            at += n.get('beats', 1)
        return out
    return part['notes']

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mp3', required=True); ap.add_argument('--part', required=True); ap.add_argument('--track', required=True)
    ap.add_argument('--cents', type=float, default=0.0); ap.add_argument('--json')
    a = ap.parse_args()
    part = json.load(open(a.part)); tr = json.load(open(a.track))
    bpb, bt = tr['beatsPerBar'], tr['barTimes']
    notes = notes_from(part)

    def when(bar, beat):
        b = bar - 1 + beat / bpb
        i = min(int(b), len(bt) - 2)
        return bt[i] + (b - i) * (bt[i + 1] - bt[i])

    t0 = max(0.0, when(notes[0]['bar'], notes[0]['beat']) - 2)
    t1 = when(notes[-1]['bar'], notes[-1]['beat'] + notes[-1].get('beats', 1)) + 2
    y, sr = librosa.load(a.mp3, sr=22050, mono=True, offset=t0, duration=t1 - t0)
    hop = 256
    fmin = librosa.midi_to_hz(LOW - 0.5 / BPS) * 2 ** (a.cents / 1200)
    C = np.abs(librosa.cqt(y, sr=sr, hop_length=hop, fmin=fmin, n_bins=(HIGH - LOW) * BPS, bins_per_octave=12 * BPS))
    S = librosa.amplitude_to_db(C, ref=np.max)
    ons = librosa.onset.onset_detect(y=y, sr=sr, hop_length=hop, units='time', backtrack=False, delta=0.02, wait=2) + t0   # low threshold: the fuzz guitars' picks are soft
    fr = lambda t: int(round((t - t0) * sr / hop))

    def heard(midi, ta, tb):
        """The pitch's rank among the strongest pitches in [ta, tb], and its level below the strongest (dB)."""
        if tb - ta < 0.04: ta, tb = ta - 0.02, tb + 0.02
        spec = S[:, fr(ta):max(fr(ta) + 1, fr(tb))].mean(axis=1)
        semi = spec.reshape(-1, BPS).max(axis=1)          # one value per semitone, LOW..HIGH-1
        k = int(round(midi)) - LOW
        if k < 0 or k >= len(semi): return 99, 99.0
        order = list(np.argsort(-semi))
        return order.index(k) + 1, float(semi.max() - semi[k])

    beat_sec = lambda n: (when(n['bar'], n['beat'] + 1) - when(n['bar'], n['beat']))
    found, misses, rows = 0, [], []
    for n in notes:
        ta = when(n['bar'], n['beat']); tb = when(n['bar'], n['beat'] + n.get('beats', 1))
        midi = n['midi']; bend = n.get('bend', 0) * 2
        if isinstance(midi, list):   # strings struck together (S5): the melody, the highest fretted pitch (all open: the top)
            fretted = [m for (s, f), m in zip(n['frets'], n['midi']) if f > 0]
            midi = max(fretted or n['midi'])
        checks = []
        if bend:
            # A bend on a long note can take most of it to arrive (Maggot Brain's slow bends): the target is checked
            # over the note's last 40% (before a release, the 30-60% stretch); a pre-bend from the start.
            if n.get('prebend'): x, z = ta, (tb if not n.get('release') else ta + 0.6 * (tb - ta))
            elif n.get('release'): x, z = ta + 0.3 * (tb - ta), ta + 0.6 * (tb - ta)
            else: x, z = ta + 0.6 * (tb - ta), tb
            checks.append(('target', midi + bend, x, max(z, x + 0.05)))
            if not n.get('prebend'): checks.append(('fretted', midi, ta, min(tb, ta + 0.08)))
        else:
            checks.append(('pitch', midi, ta + 0.03 * (tb - ta), tb - 0.1 * (tb - ta)))
        ok = True; detail = []; parts = []
        for name, m, x, z in checks:
            rank, below = heard(m, x, z)
            # A fuzz lead's octave can outweigh its fundamental: the octave above counts as hearing the note.
            r8, b8 = heard(m + 12, x, z)
            if r8 < rank and (r8 <= 3 or b8 <= 6): rank, below = r8, b8
            good = rank <= 3 or below <= 6
            ok = ok and (good or name == 'fretted')   # the fretted start of a bend is too short to hold it to
            detail.append(f"{name} {librosa.midi_to_note(m, unicode=False)} rank {rank}, {below:.0f} dB under the top")
            parts.append({'check': name, 'midi': int(round(m)), 'rank': int(rank), 'below': round(float(below), 1), 'heard': bool(good)})
        picked = not (n.get('into') or n.get('prebend'))
        if picked:
            sixteenth = beat_sec(n) / 4
            near = np.min(np.abs(ons - ta)) if len(ons) else 9
            on_ok = near <= sixteenth
            detail.append(f"onset {near * 1000:.0f} ms away (a sixteenth is {sixteenth * 1000:.0f})")
            parts.append({'check': 'onset', 'ms': int(round(near * 1000)), 'within': int(round(sixteenth * 1000)), 'heard': bool(on_ok)})
            ok = ok and on_ok
        rows.append({'bar': n['bar'], 'beat': round(float(n['beat']), 3), 'midi': midi, 'ok': bool(ok), 'detail': detail, 'checks': parts,
                     **({'string': n['string'], 'fret': n['fret']} if 'string' in n else {}), **({'bend': n['bend']} if n.get('bend') else {})})
        if ok: found += 1
        else: misses.append(rows[-1])
    print(f"{found} of {len(notes)} notes found")
    for r in misses:
        print(f"  not found: bar {r['bar']} beat {r['beat'] + 1:g} {librosa.midi_to_note(r['midi'], unicode=False)}: " + '; '.join(r['detail']))
    if a.json: json.dump(rows, open(a.json, 'w'), indent=1)
    return 0

if __name__ == '__main__':
    sys.exit(main())
