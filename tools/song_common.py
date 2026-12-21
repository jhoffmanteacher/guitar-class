"""song_common.py: what tools/song-check.py and tools/song-analyze.py share, written once (play-along builder Part 2,
2026-12-17): the tool-owned venv (made on first use) and the reader of Jonathan's text chart.

THE VENV. One venv for both tools, ~/.cache/gc-song-check/venv (the path song-check.py has always used). Nothing
is installed into the system Python, and nothing in checks.mjs, the hooks or GitHub's workflows needs it. In a cloud
thread (CLAUDE_CODE_REMOTE=true) a tool makes or completes the venv itself; anywhere else only with --setup. Each
tool names the modules it needs and the pinned packages that give them; a venv song-check made (faster-whisper only)
gets librosa added the first time song-analyze runs.

THE CHART. '#' comments, '@Section' lines, '!' chord lines whose chord columns sit over the lyric line below (column
k of the text after '!' = lyric column k), plain lyric lines. parse_chart() returns one row per lyric or chord line.
match_line() and word_map() find a chart line among the words Whisper heard (song-check's matcher, unchanged).
Imported by path (importlib), never by name: a venv python runs with -I, which leaves tools/ off sys.path.
"""
import difflib
import os
import re
import subprocess
import sys

VENV = os.path.expanduser('~/.cache/gc-song-check/venv')
FW_PIN = 'faster-whisper==1.2.1'
# song-analyze.py: librosa and everything under it, pinned so the same record gives the same numbers (2026-12-17,
# the set pip chose for librosa 0.11.0 beside faster-whisper 1.2.1 on Python 3.13).
ANALYZE_PINS = ['librosa==0.11.0', 'numpy==2.5.5', 'scipy==1.18.1', 'numba==0.68.1', 'llvmlite==0.50.0',
                'soxr==1.2.0', 'soundfile==0.14.0', 'audioread==3.1.0', 'scikit-learn==1.10.0', 'joblib==1.6.0',
                'pooch==1.9.0', 'lazy-loader==0.6', 'msgpack==1.2.4', 'decorator==5.3.2', 'threadpoolctl==3.8.0']


def _have(modules):
    for m in modules:
        try:
            __import__(m)
        except ImportError:
            return False
    return True


def bootstrap(script, argv, setup, modules, pins, missing_msg, making_msg):
    """Re-run `script` inside the venv once it has every module in `modules`, making or completing it first if
    allowed (a cloud thread, or --setup). `pins` are the pip requirements that give those modules."""
    if _have(modules):
        return
    py = os.path.join(VENV, 'bin', 'python')
    inside = os.path.realpath(sys.prefix) == os.path.realpath(VENV)
    # (sys.prefix, not the interpreter's path: a venv's python is a link to the system one)
    if os.path.exists(py) and not inside:
        os.execv(py, [py, '-I', os.path.abspath(script)] + argv)
    if not (setup or os.environ.get('CLAUDE_CODE_REMOTE') == 'true'):
        sys.exit(missing_msg)
    print(making_msg, flush=True)
    subprocess.run([sys.executable if not inside else py, '-m', 'venv', VENV], check=True)
    subprocess.run([py, '-m', 'pip', 'install', '-q'] + list(pins), check=True)
    # hf_xet would fetch from hosts the cloud allowlist does not name; plain downloads are enough.
    subprocess.run([py, '-m', 'pip', 'uninstall', '-y', '-q', 'hf_xet'], check=False)
    os.execv(py, [py, '-I', os.path.abspath(script)] + argv)


# ---------- the chart ----------
def norm(w):
    return re.sub(r"[^a-z0-9ñáéíóúü]", '', w.lower().replace("'", ''))


def parse_chart(path):
    """Jonathan's text chart as the song threads keep it: '#' comments, '@Section', '!' chord lines whose columns
    sit over the lyric line below (column k of the text after '!' = lyric column k), plain lyric lines."""
    rows, sec, block = [], '', 0   # block: which @Section heading a row is under (a name used twice is two blocks)
    lines = open(path, encoding='utf-8').read().split('\n')
    i = 0
    while i < len(lines):
        ln = lines[i].rstrip()
        if ln.startswith('#') or not ln.strip():
            i += 1
            continue
        if ln.startswith('@'):
            sec = re.sub(r'\s*\[\s*\d+\s*/\s*\d+\s*\]$', '', ln[1:].strip())   # "@Verse [6/8]": the meter mark (song-chart.mjs) is not the name
            block += 1
            i += 1
            continue
        chords, lyric, at = [], ln, i + 1   # at: the lyric's line in the file, as song-chart.mjs counts it
        if ln.startswith('!'):
            body = ln[1:]
            chords = [(m.start(), m.group()) for m in re.finditer(r'\S+', body)]
            nxt = lines[i + 1].rstrip() if i + 1 < len(lines) else ''
            if nxt and not nxt.startswith(('!', '@', '#')):
                lyric = nxt
                i += 1
                at = i + 1
            else:
                lyric = ''
        words = [(m.start(), m.end(), m.group()) for m in re.finditer(r'\S+', lyric)]
        rows.append({'section': sec, 'block': block, 'lyric': lyric, 'words': words, 'chords': chords, 'line': at})
        i += 1
    return rows


def match_line(cw, rn, pos):
    """Where chart line `cw` (normalised words) is sung among the record's words `rn`, searching forward from `pos`
    so repeated lines land in order: (score 0..1, (start, length) or None)."""
    n = len(cw)
    best = (0.0, None)
    for st in range(pos, len(rn)):
        for ln in (n - 1, n, n + 1, n + 2):
            if ln < 1 or st + ln > len(rn):
                continue
            sc = difflib.SequenceMatcher(None, cw, rn[st:st + ln], autojunk=False).ratio()
            if sc > best[0] + 1e-9:
                best = (sc, (st, ln))
        if best[0] >= 0.9 and st > best[1][0] + 8:
            break
    return best


def word_map(cw, rn, st, ln):
    """Chart word index -> record word index, for a line found at (st, ln)."""
    sm = difflib.SequenceMatcher(None, cw, rn[st:st + ln], autojunk=False)
    cmap = {}
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag in ('equal', 'replace'):
            for d in range(min(i2 - i1, j2 - j1)):
                cmap[i1 + d] = st + j1 + d
    return cmap


def chord_word(row, col):
    """The index of the lyric word chord column `col` sits over (the first word that starts at or after it, or
    that contains it); None when the chord is after the line's last word."""
    for k, (c0, c1, _) in enumerate(row['words']):
        if c0 <= col < c1 or (col < c0):
            return k
    return None
