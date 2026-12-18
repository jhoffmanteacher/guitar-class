#!/usr/bin/env python3
"""song-sheet.py: THE LYRIC SHEET PDF from a chart.txt, in the look every private lyric sheet has had since 2026-12-10
(two columns, bold chord names over the words, a small capital section head). One renderer in place of the four
near-copies of render.py the song threads wrote by hand (Ain't No Sunshine, Just Like Heaven, Ella, Let It Be; the
play-along builder, Part 3, 2026-12-17).

  python3 tools/song-sheet.py <chart.txt> <out.pdf> --title "Song" --artist "Artist"

THE CHART FORMAT is written down in the header of tools/song-chart.mjs (validate a chart there first:
`node tools/song-chart.mjs validate <chart.txt>`). In short: '#' a comment, '@Name' a section, '!' a chord line whose
columns sit over the lyric line below it, '~' half a line of space, any other line a lyric line; blank lines are not
drawn (sections carry their own space).

THE SAME BYTES EVERY TIME: reportlab with invariant=1 (no creation date, a fixed document id), so the pdf's sha256
depends only on the chart, the title and the artist. The listed hash on SONG_FILES (app/songfiles.js) is that file's,
so a sheet made again from the same chart needs no new entry. Proof (2026-12-17): Ain't No Sunshine, Just Like Heaven
and Ella made here are byte-identical to the pdfs on SONG_FILES (reportlab 5.1.3).

WORDS: the chart's words go only into the pdf. Never into the repo, a commit or a log; this script prints counts only.

SET-UP: needs reportlab, which lives in the song tools' own venv (~/.cache/gc-song-check/venv, the one
tools/song-check.py makes). If reportlab is not importable here the script re-runs itself in that venv; in a cloud
thread (CLAUDE_CODE_REMOTE=true) it installs REPORTLAB_PIN there first; anywhere else only with --setup. Nothing in
tools/checks.mjs needs it.
"""
import os
import re
import subprocess
import sys

VENV = os.path.expanduser('~/.cache/gc-song-check/venv')
REPORTLAB_PIN = 'reportlab==5.1.3'   # the version that made the listed sheets byte for byte

# The look (points, US letter). Unchanged from the render.py copies: a change here changes every sheet's bytes.
LM, COL2, TOP, BOT = 43, 319, 112, 40
FS, LEAD, HEADFS = 9, 11.2, 6.8


def bootstrap(argv, setup):
    """Re-run inside the song tools' venv when reportlab is not importable here, making it there first if allowed."""
    try:
        import reportlab  # noqa: F401
        return
    except ImportError:
        pass
    py = os.path.join(VENV, 'bin', 'python')
    inside = os.path.realpath(sys.prefix) == os.path.realpath(VENV)
    if os.path.exists(py) and not inside:
        r = subprocess.run([py, '-I', '-c', 'import reportlab'], capture_output=True)
        if r.returncode == 0:
            os.execv(py, [py, '-I', os.path.abspath(__file__)] + argv)
    if not (setup or os.environ.get('CLAUDE_CODE_REMOTE') == 'true'):
        sys.exit('song-sheet: reportlab is not installed. In a cloud thread it sets itself up; elsewhere pass --setup '
                 'to install it into ' + VENV)
    if not os.path.exists(py):
        print('song-sheet: making ' + VENV, flush=True)
        subprocess.run([sys.executable, '-m', 'venv', VENV], check=True)
    print('song-sheet: installing ' + REPORTLAB_PIN + ' into ' + VENV, flush=True)
    subprocess.run([py, '-m', 'pip', 'install', '-q', REPORTLAB_PIN], check=True)
    os.execv(py, [py, '-I', os.path.abspath(__file__)] + argv)


def parse(path):
    """chart.txt -> [(section title, [items])]; item = ('cl', chord line, lyric | None) | ('ly', text) | ('gap',).
    '#' lines are dropped before anything else, so a comment between a chord line and its words does not part them."""
    secs, cur = [], None
    lines = [ln.rstrip('\n') for ln in open(path, encoding='utf-8') if not ln.startswith('#')]
    i = 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('@'):
            cur = (re.sub(r'\s*\[\s*\d+\s*/\s*\d+\s*\]\s*$', '', ln[1:]), [])   # "@Verse [6/8]": the meter mark is never printed
            secs.append(cur)
        elif cur is None and ln.strip():
            sys.exit('song-sheet: line "%s..." comes before the first @Section: every chart starts with one'
                     % ln[:1])
        elif ln.startswith('!'):
            nxt = lines[i + 1] if i + 1 < len(lines) else ''
            lyr = nxt if nxt.strip() and nxt[0] not in '!@' and nxt != '~' else None
            cur[1].append(('cl', ln[1:], lyr))
            if lyr is not None:
                i += 1
        elif ln == '~':
            cur[1].append(('gap',))
        elif ln.strip():
            cur[1].append(('ly', ln))
        i += 1
    return secs


def render(src, out, title, artist):
    from reportlab.pdfgen import canvas
    from reportlab.pdfbase.pdfmetrics import stringWidth
    from reportlab.lib.pagesizes import letter
    W, H = letter
    ch_adv = stringWidth('0', 'Courier', FS) * 0.92   # chord-only lines: one column of the chart = this many points
    secs = parse(src)

    def sec_height(items):
        h = LEAD * 1.25   # head
        for it in items:
            h += LEAD * 0.5 if it[0] == 'gap' else LEAD * (2 if it[0] == 'cl' and it[2] is not None else 1)
        return h + LEAD * 0.7

    c = canvas.Canvas(out, pagesize=letter, invariant=1)
    c.setTitle(title)
    c.setAuthor(artist)
    c.setCreator('guitar-class')
    c.setProducer('guitar-class')
    c.setFont('Helvetica-Bold', 19)
    c.drawString(LM, H - 62, title)
    c.setFont('Helvetica', 9)
    c.drawString(LM, H - 76, artist)
    c.setLineWidth(0.8)
    c.line(LM, H - 86, W - LM, H - 86)
    st = {'col': 0, 'y': H - TOP}

    def x0():
        return LM if st['col'] == 0 else COL2

    def chord_xs(cl, lyr):
        toks, j = [], 0
        while j < len(cl):
            if cl[j] != ' ':
                k = j
                while k < len(cl) and cl[k] != ' ':
                    k += 1
                toks.append((j, cl[j:k]))
                j = k
            else:
                j += 1
        res, last = [], -1e9
        for col_i, name in toks:
            if lyr is None:
                x = col_i * ch_adv
            else:
                pre = lyr[:col_i] + ' ' * max(0, col_i - len(lyr))
                x = stringWidth(pre, 'Helvetica', FS)
            x = max(x, last + 5)   # two names never touch: a name pushed right of the one before
            res.append((x, name))
            last = x + stringWidth(name, 'Helvetica-Bold', FS)
        return res

    pages = 1
    for name, items in secs:
        need = sec_height(items)
        if st['y'] - need < BOT:
            if st['col'] == 0:
                st['col'], st['y'] = 1, H - TOP
            else:
                c.showPage()
                pages += 1
                st['col'], st['y'] = 0, H - 62
        c.setFont('Helvetica-Bold', HEADFS)
        c.drawString(x0(), st['y'], name.upper())
        st['y'] -= LEAD * 1.25
        for it in items:
            if it[0] == 'gap':
                st['y'] -= LEAD * 0.5
                continue
            if it[0] == 'cl':
                c.setFont('Helvetica-Bold', FS)
                for x, nm in chord_xs(it[1], it[2]):
                    c.drawString(x0() + x, st['y'], nm)
                st['y'] -= LEAD
                if it[2] is not None:
                    c.setFont('Helvetica', FS)
                    c.drawString(x0(), st['y'], it[2])
                    st['y'] -= LEAD
            else:
                c.setFont('Helvetica', FS)
                c.drawString(x0(), st['y'], it[1])
                st['y'] -= LEAD
        st['y'] -= LEAD * 0.7
    c.save()
    nch = sum(len(it[1].split()) for _, items in secs for it in items if it[0] == 'cl')
    return len(secs), nch, pages


def main(argv):
    import argparse
    ap = argparse.ArgumentParser(description='chart.txt -> the private lyric sheet pdf (invariant bytes)')
    ap.add_argument('chart')
    ap.add_argument('out')
    ap.add_argument('--title', required=True)
    ap.add_argument('--artist', required=True)
    ap.add_argument('--setup', action='store_true', help='allow installing reportlab into the venv outside a cloud thread')
    a = ap.parse_args(argv)
    bootstrap(argv, a.setup)
    for s in (a.title, a.artist):
        try:
            s.encode('cp1252')
        except UnicodeEncodeError:
            sys.exit('song-sheet: the title or artist has a character the sheet font cannot draw')
    n_sec, n_ch, pages = render(a.chart, a.out, a.title, a.artist)
    import hashlib
    sha = hashlib.sha256(open(a.out, 'rb').read()).hexdigest()
    print('song-sheet: %s: %d sections, %d chord names, %d page%s, %d bytes, sha256 %s'
          % (a.out, n_sec, n_ch, pages, '' if pages == 1 else 's', os.path.getsize(a.out), sha))


if __name__ == '__main__':
    main(sys.argv[1:])
