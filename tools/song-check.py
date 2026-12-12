#!/usr/bin/env python3
"""song-check.py: THE SONG CHECK for one record, in one command, with no computer of Jonathan's connected.
"Song check" (his name, 2026-12-12) = the whole audio analysis before a song or play-along build: the tempo, beats
and bar lines read off the bass (tools/playalong-measure.py), plus WHERE THE SINGING FALLS (Whisper), checked
against his chart. Runs in a cloud thread: the Whisper model comes from Hugging Face (the Default cloud environment
allows huggingface.co and its file hosts since 2026-12-12; about 1 minute, 1.6 GB, once per container).

  python3 tools/song-check.py <record.mp3> [--slug S] [--lang en|es] [--chart chart.txt]
         [--track <SNIPPET_TRACKS key> | --grid ANCHOR,BPM,BEATS_PER_BAR] [--out DIR]
         [--measure "--pulses-per-bar 4 --meter 4/4"] [--no-measure] [--no-whisper]

WHAT IT WRITES (into --out, default /tmp/song-check/<slug>/; never beside the record)
  <slug>.measure.txt   tools/playalong-measure.py's report (tuning, tempo, steady or not, meter evidence, anchor).
  <slug>.words.json    every sung word with start/end/probability (the same shape as the Mac's whisper-times.py).
  <slug>.lines.txt     each sung line: start-end, and bar.beat when a grid is known.
  <slug>.gaps.txt      the band-alone stretches (intro, breaks of GAP_S or more, outro) and every word held past
                       LONG_WORD_S, marked "?" (Whisper stretches the first word after a pause back across the
                       pause: a "?" is a hidden break OR a held note; check it against the chart).
  <slug>.chart.txt     with --chart: each chart lyric line found on the record (time, bar.beat, match score), each
                       chord over the word it sits on and when that word is sung, chart lines the record never sings,
                       and sung lines the chart lacks.
THE GRID (for bar.beat): --track reads app/snippets.js (barTimes if the track has them, else anchor + feltBpm +
beatsPerBar: the same arithmetic as snipWindow). --grid takes the numbers playalong-measure prints. Bar 1 = the
anchor; a time before it reads "pickup".
TIMING, NOT WORDS: Whisper mishears words on a band mix; line starts and ends are what it is for. A word's start is
reliable to a tenth or two of a second (2026-12-12, this script in the cloud vs the office PC's earlier run: Ain't
No Sunshine, line starts within 0.1 s on 9 of the first 10 lines (the other heard one more word), the PC run blurred
the bridge's "I know"s, this one kept all 26; Just Like Heaven, 20 of 29 line starts within 0.2 s, the rest split differently, and 36 of 38 chart lines
found). Crowd noise or a fade after the song becomes invented lines: lines.txt marks the ones it can tell ("??");
ignore anything past the song's end. A BACKING TRACK WITH NO VOICE gives only stock phrases ("Suscribete", "Thanks
for watching"): lines.txt then says NO SINGING? (Ella's full-mix backing file, 15 of 15 lines).
SPEED (cloud container, 4 cores, large-v3-turbo int8): about half the song's length (3:20 record, 105 s; a 2:06 one,
45 to 71 s), plus, once per container, about 30 s of set-up and 1 minute to download the model.
SET-UP: needs faster-whisper. In a cloud thread (CLAUDE_CODE_REMOTE=true) the script makes its own venv in
~/.cache/gc-song-check/venv the first time (about 30 s). Anywhere else it installs nothing unless --setup is given:
Jonathan's Mac and office PC have their own copy (~/Downloads/claude-work/whisper-times.py).
"""
import argparse
import difflib
import json
import os
import re
import shlex
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODEL = 'large-v3-turbo'
FW_PIN = 'faster-whisper==1.2.1'
VENV = os.path.expanduser('~/.cache/gc-song-check/venv')
GAP_S = 1.5        # a break between sung lines this long or longer is listed
LONG_WORD_S = 2.0  # a word held this long is marked "?"
BPB = [4]          # beats per bar of the grid in use (set in main)
FAST_S = 0.12      # a line averaging less than this per word was not sung (an invented line)
FOUND = 0.55       # a chart line matching the record at least this well counts as found


def bootstrap(argv, setup):
    """Re-run inside a venv that has faster-whisper, making it first if allowed."""
    try:
        import faster_whisper  # noqa: F401
        return
    except ImportError:
        pass
    py = os.path.join(VENV, 'bin', 'python')
    # (sys.prefix, not the interpreter's path: a venv's python is a link to the system one)
    if os.path.exists(py) and os.path.realpath(sys.prefix) != os.path.realpath(VENV):
        os.execv(py, [py, '-I', os.path.abspath(__file__)] + argv)
    if not (setup or os.environ.get('CLAUDE_CODE_REMOTE') == 'true'):
        sys.exit('song-check: faster-whisper is not installed. In a cloud thread it sets itself up; on a computer of '
                 "Jonathan's use its own whisper-times.py, or pass --setup to make " + VENV)
    print('song-check: first run in this container: making ' + VENV + ' (about 30 s)', flush=True)
    subprocess.run([sys.executable, '-m', 'venv', VENV], check=True)
    subprocess.run([py, '-m', 'pip', 'install', '-q', FW_PIN], check=True)
    # hf_xet would fetch from hosts the cloud allowlist does not name; plain downloads are enough.
    subprocess.run([py, '-m', 'pip', 'uninstall', '-y', '-q', 'hf_xet'], check=False)
    os.execv(py, [py, '-I', os.path.abspath(__file__)] + argv)


def fmt(t):
    return '%d:%05.2f' % (int(t // 60), t - 60 * int(t // 60))


# ---------- the grid ----------
def grid_from_track(slug):
    js = r"""
const fs=require('fs'),vm=require('vm');const ctx={console};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[1],'utf8').replace(/^const SNIPPET_TRACKS/m,'this.ST'),ctx);
const t=(ctx.ST||{})[process.argv[2]];
console.log(JSON.stringify(t?{barTimes:t.barTimes||null,anchor:t.anchor,feltBpm:t.feltBpm,beatsPerBar:t.beatsPerBar}:null));
"""
    r = subprocess.run(['node', '-e', js, os.path.join(ROOT, 'app', 'snippets.js'), slug],
                       capture_output=True, text=True)
    t = json.loads(r.stdout.strip() or 'null') if r.returncode == 0 else None
    if not t:
        sys.exit('song-check: no SNIPPET_TRACKS entry %r in app/snippets.js %s' % (slug, r.stderr[-300:]))
    return t


def make_bar_of(grid):
    """t -> (bar, beat) with bar 1 at the anchor, beats counted from 1. None when there is no grid."""
    if not grid:
        return None
    bpb = grid['beatsPerBar']
    bt = grid.get('barTimes')
    if bt and len(bt) > 1:
        avg = (bt[-1] - bt[0]) / (len(bt) - 1)

        def bar_of(t):
            if t < bt[0]:
                return 0, 1 + (t - bt[0]) / (avg / bpb)
            for i in range(len(bt) - 1):
                if t < bt[i + 1]:
                    return i + 1, 1 + (t - bt[i]) / ((bt[i + 1] - bt[i]) / bpb)
            k = int((t - bt[-1]) // avg)
            return len(bt) + k, 1 + (t - bt[-1] - k * avg) / (avg / bpb)
        return bar_of
    beat = 60.0 / grid['feltBpm']
    bar = bpb * beat
    a = grid['anchor']

    def bar_of(t):
        k = int((t - a) // bar)
        return k + 1, 1 + (t - a - k * bar) / beat
    return bar_of


def bb(bar_of, t):
    if not bar_of:
        return ''
    b, beat = bar_of(t)
    beat = round(beat, 1)
    if beat >= BPB[0] + 1:   # 4.96 in a bar of 4 reads as the next bar's beat 1
        b, beat = b + 1, 1.0
    if b < 1:
        return 'pickup'
    return 'bar %d beat %.1f' % (b, beat)


# ---------- Whisper ----------
def transcribe(path, lang):
    import numpy as np
    from faster_whisper import WhisperModel
    t0 = time.time()
    model = WhisperModel(MODEL, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() or 4)
    t1 = time.time()
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, np.float32)
    # Plain settings on purpose: hallucination_silence_threshold=2 dropped the invented lines over Ain't No
    # Sunshine's fade but also lost 14 of the bridge's 26 "I know"s (2026-12-12). Invented lines are flagged instead.
    segs, info = model.transcribe(audio, language=lang, word_timestamps=True)
    out = []
    for s in segs:
        words = [{'start': round(w.start, 2), 'end': round(w.end, 2), 'word': w.word.strip(),
                  'probability': round(w.probability, 3)} for w in (s.words or [])]
        if words:
            out.append({'start': words[0]['start'], 'end': words[-1]['end'], 'text': s.text.strip(), 'words': words})
    t2 = time.time()
    print('song-check: Whisper model ready in %.0f s, listened in %.0f s (%s, language %s)'
          % (t1 - t0, t2 - t1, fmt(len(audio) / 16000.0), info.language), flush=True)
    return {'model': MODEL, 'language': info.language, 'duration': round(len(audio) / 16000.0, 2), 'segments': out}


# What Whisper writes over music with no voice (YouTube subtitle credits it learned from).
STOCK = re.compile(r'suscr[ií]bete|gracias por ver|thanks? (you )?for watching|subtit|amara\.org|like and subscribe'
                   r'|please subscribe', re.I)


def invented(s):
    if STOCK.search(s['text']):
        return 'a stock phrase Whisper writes over music with no voice'
    if (s['end'] - s['start']) / max(1, len(s['words'])) < FAST_S:
        return 'too fast to be sung: Whisper made it up'
    return ''


def write_lines_and_gaps(W, bar_of, slug, out):
    segs = W['segments']
    L = ['# %s: sung lines (Whisper %s). Times are the record\'s; words are rough, timing is the point.'
         % (slug, W['model'])]
    nfake = 0
    for s in segs:
        why = invented(s)
        nfake += bool(why)
        L.append('%s-%s  %-18s %s%s' % (fmt(s['start']), fmt(s['end']), bb(bar_of, s['start']), s['text'],
                                        '   ?? ' + why if why else ''))
    if not segs or nfake * 2 >= len(segs):
        msg = ('NO SINGING? %d of %d lines look invented. Whisper writes stock phrases over a track with no voice: '
               'is this the backing track? Run the song check on the record itself.' % (nfake, len(segs)))
        L.insert(1, '# ' + msg)
        print('song-check: ' + msg, flush=True)
    open(os.path.join(out, slug + '.lines.txt'), 'w').write('\n'.join(L) + '\n')
    G = ['# %s: band-alone stretches (%.1f s or more) and held words ("?" = a hidden break or a held note)'
         % (slug, GAP_S)]
    prev = 0.0
    for s in segs + [{'start': W['duration'], 'end': W['duration'], 'words': [], 'last': True}]:
        if s['start'] - prev >= GAP_S:
            what = 'intro' if prev == 0.0 else ('outro' if s.get('last') else 'gap')
            G.append('%-5s %s-%s  %5.2f s  %s -> %s' % (what, fmt(prev), fmt(s['start']), s['start'] - prev,
                                                         bb(bar_of, prev) or '-', bb(bar_of, s['start']) or '-'))
        for w in s['words']:
            if w['end'] - w['start'] >= LONG_WORD_S:
                G.append('?     %s-%s  %5.2f s  "%s" held (%s)' % (fmt(w['start']), fmt(w['end']),
                                                                   w['end'] - w['start'], w['word'],
                                                                   bb(bar_of, w['start']) or '-'))
        prev = max(prev, s['end'])
    open(os.path.join(out, slug + '.gaps.txt'), 'w').write('\n'.join(G) + '\n')


# ---------- the chart ----------
def norm(w):
    return re.sub(r"[^a-z0-9ñáéíóúü]", '', w.lower().replace("'", ''))


def parse_chart(path):
    """Jonathan's text chart as the song threads keep it: '#' comments, '@Section', '!' chord lines whose columns
    sit over the lyric line below (column k of the text after '!' = lyric column k), plain lyric lines."""
    rows, sec = [], ''
    lines = open(path, encoding='utf-8').read().split('\n')
    i = 0
    while i < len(lines):
        ln = lines[i].rstrip()
        if ln.startswith('#') or not ln.strip():
            i += 1
            continue
        if ln.startswith('@'):
            sec = ln[1:].strip()
            i += 1
            continue
        chords, lyric = [], ln
        if ln.startswith('!'):
            body = ln[1:]
            chords = [(m.start(), m.group()) for m in re.finditer(r'\S+', body)]
            nxt = lines[i + 1].rstrip() if i + 1 < len(lines) else ''
            if nxt and not nxt.startswith(('!', '@', '#')):
                lyric = nxt
                i += 1
            else:
                lyric = ''
        words = [(m.start(), m.end(), m.group()) for m in re.finditer(r'\S+', lyric)]
        rows.append({'section': sec, 'lyric': lyric, 'words': words, 'chords': chords})
        i += 1
    return rows


def check_chart(W, chart_path, bar_of, slug, out):
    rec = [w for s in W['segments'] for w in s['words']]
    rn = [norm(w['word']) for w in rec]
    rows = parse_chart(chart_path)
    used = [False] * len(rec)
    pos = 0
    R = ['# %s: chart %s against the record. score = how well the chart line\'s words match what was sung (1 = all).'
         % (slug, os.path.basename(chart_path))]
    lastsec = None
    for row in rows:
        if row['section'] != lastsec:
            R.append('')
            R.append('@' + (row['section'] or '(no section)'))
            lastsec = row['section']
        if not row['words']:
            R.append('  [band] %s' % ' '.join(c for _, c in row['chords']))
            continue
        cw = [norm(w) for _, _, w in row['words']]
        n = len(cw)
        best = (0.0, None)
        # search forward from the end of the last match, so repeated lines land in order
        for st in range(pos, len(rec)):
            for ln in (n - 1, n, n + 1, n + 2):
                if ln < 1 or st + ln > len(rec):
                    continue
                sc = difflib.SequenceMatcher(None, cw, rn[st:st + ln], autojunk=False).ratio()
                if sc > best[0] + 1e-9:
                    best = (sc, (st, ln))
            if best[0] >= 0.9 and st > best[1][0] + 8:
                break
        sc, hit = best
        if sc < FOUND or hit is None:
            R.append('  NOT SUNG? (best %.2f) %s' % (sc, row['lyric'].strip()))
            continue
        st, ln = hit
        for k in range(st, st + ln):
            used[k] = True
        pos = st + ln
        a, b = rec[st], rec[st + ln - 1]
        R.append('  %s-%s  %-18s %.2f  %s' % (fmt(a['start']), fmt(b['end']), bb(bar_of, a['start']), sc,
                                              row['lyric'].strip()))
        if row['chords']:
            sm = difflib.SequenceMatcher(None, cw, rn[st:st + ln], autojunk=False)
            cmap = {}
            for tag, i1, i2, j1, j2 in sm.get_opcodes():
                if tag in ('equal', 'replace'):
                    for d in range(min(i2 - i1, j2 - j1)):
                        cmap[i1 + d] = st + j1 + d
            parts = []
            for col, ch in row['chords']:
                wi = None
                for k, (c0, c1, _) in enumerate(row['words']):
                    if c0 <= col < c1 or (col < c0):
                        wi = k
                        break
                if wi is None:
                    parts.append('%s after the line' % ch)
                elif wi not in cmap:
                    parts.append('%s over "%s" (not heard)' % (ch, row['words'][wi][2]))
                else:
                    w = rec[cmap[wi]]
                    parts.append('%s over "%s" %s %s' % (ch, row['words'][wi][2], fmt(w['start']),
                                                         bb(bar_of, w['start'])))
            R.append('      ' + ' | '.join(parts))
    extra, run = [], []
    for k, w in enumerate(rec + [None]):
        if w is not None and not used[k]:
            run.append(w)
        elif run:
            if len(run) >= 3:
                extra.append('  %s-%s  %-18s %s' % (fmt(run[0]['start']), fmt(run[-1]['end']),
                                                    bb(bar_of, run[0]['start']),
                                                    ' '.join(x['word'] for x in run)))
            run = []
    R.append('')
    R.append('# Sung on the record but on no chart line (3+ words in a row):')
    R.extend(extra or ['  none'])
    open(os.path.join(out, slug + '.chart.txt'), 'w').write('\n'.join(R) + '\n')


def main():
    argv = sys.argv[1:]
    ap = argparse.ArgumentParser(description='The song check: tempo and bars from the bass, singing from Whisper.')
    ap.add_argument('record')
    ap.add_argument('--slug')
    ap.add_argument('--lang', default=None, help='en or es (default: Whisper guesses)')
    ap.add_argument('--chart')
    ap.add_argument('--track', help='SNIPPET_TRACKS key in app/snippets.js for bar numbers')
    ap.add_argument('--grid', help='ANCHOR,BPM,BEATS_PER_BAR as playalong-measure prints them')
    ap.add_argument('--out')
    ap.add_argument('--measure', default='', help='extra arguments for playalong-measure.py, quoted')
    ap.add_argument('--no-measure', action='store_true')
    ap.add_argument('--no-whisper', action='store_true')
    ap.add_argument('--words', help='reuse a words.json from an earlier run instead of listening again')
    ap.add_argument('--setup', action='store_true', help='allow making the venv outside a cloud thread')
    a = ap.parse_args(argv)
    rec = os.path.abspath(a.record)
    if not os.path.exists(rec):
        sys.exit('song-check: no such file ' + rec)
    slug = a.slug or re.sub(r'[^a-z0-9]+', '-', os.path.splitext(os.path.basename(rec))[0].lower()).strip('-')
    out = os.path.abspath(a.out or os.path.join('/tmp/song-check', slug))
    if os.path.dirname(rec) == out:
        sys.exit('song-check: --out must not be the folder the record is in')
    if not (a.no_whisper or a.words):
        os.environ.setdefault('HF_HUB_DISABLE_XET', '1')
        bootstrap(argv, a.setup)
    os.makedirs(out, exist_ok=True)

    grid = None
    if a.track:
        grid = grid_from_track(a.track)
    elif a.grid:
        an, bpm, bpb = a.grid.split(',')
        num, _, den = bpm.partition('/')
        grid = {'anchor': float(an), 'feltBpm': float(num) / float(den or 1), 'beatsPerBar': int(bpb)}
    bar_of = make_bar_of(grid)
    if grid:
        BPB[0] = grid['beatsPerBar']

    if not a.no_measure:
        t0 = time.time()
        r = subprocess.run([sys.executable, os.path.join(HERE, 'playalong-measure.py'), rec] + shlex.split(a.measure),
                           capture_output=True, text=True)
        open(os.path.join(out, slug + '.measure.txt'), 'w').write(r.stdout + (r.stderr and '\n' + r.stderr))
        print('song-check: tempo and bars measured in %.0f s%s' % (time.time() - t0,
              '' if r.returncode == 0 else ' (playalong-measure FAILED, see measure.txt)'), flush=True)

    W = None
    if a.words:
        W = json.load(open(a.words))
    elif not a.no_whisper:
        W = transcribe(rec, a.lang)
        json.dump(W, open(os.path.join(out, slug + '.words.json'), 'w'), indent=1, ensure_ascii=False)
    if W:
        W.setdefault('model', MODEL)
        write_lines_and_gaps(W, bar_of, slug, out)
        if a.chart:
            check_chart(W, a.chart, bar_of, slug, out)
    print('song-check: wrote ' + ', '.join(sorted(f for f in os.listdir(out) if f.startswith(slug + '.'))) +
          ' in ' + out)


if __name__ == '__main__':
    main()
