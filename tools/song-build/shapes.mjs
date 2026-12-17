/* tools/song-build/shapes.mjs — the fretboard of tools/new-playalong.mjs: the chord library's open shapes, the E- and
   A-shape barres, the power chords and the position picker (moved here unchanged from new-playalong.mjs, 2026-12-17,
   so the spec-v2 card writer uses the same picker), plus CUSTOM SHAPES (spec v2: a shape and its fingers typed from
   Jonathan's tab, six places low E to high e).

   fretboard(diagramsSrc, die): diagramsSrc is guitar-diagrams.js's text (CHORD_DIAGRAMS, position 0 only), die(msg)
   ends the run with a plain sentence. Every function below is the one new-playalong.mjs had, word for word. */
export function fretboard(diagramsSrc, die) {
  const STR = ['E', 'A', 'D', 'G', 'B', 'e'], OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pcOf = (r) => (PC[r[0]] + (r[1] === '#' ? 1 : r[1] === 'b' ? -1 : 0) + 12) % 12;
  function parseChord(name) {
    const m = /^([A-G][#b]?)(m|5)?$/.exec(name);
    return m ? { root: m[1], q: m[2] || '' } : null;
  }
  /* Open shapes: the site's own chord library (guitar-diagrams.js CHORD_DIAGRAMS), position 0 only, so a full
     chord here draws what the chord pop-up draws. Barre chords: the E shape (root on the low E) or the A shape
     (root on the A string), major or minor. */
  function openShapes() {
    const src = diagramsSrc;
    const body = src.slice(src.indexOf('var CHORD_DIAGRAMS = {'), src.indexOf('};', src.indexOf('var CHORD_DIAGRAMS = {')));
    const out = {};
    for (const m of body.matchAll(/'([^']+)'\s*:\s*\{\s*position:(\d+),\s*chord:(\[\[[^\n]*?\]\])\s*\}/g)) {
      if (m[2] !== '0') continue;
      const rows = JSON.parse(m[3].replace(/'/g, '"'));
      const frets = rows.filter(r => r[1] !== 'x').map(r => [STR[6 - r[0]], r[1]]).sort((a, b) => STR.indexOf(a[0]) - STR.indexOf(b[0]));
      out[m[1]] = frets;
    }
    return out;
  }
  const OPEN_SHAPES = openShapes();
  const mk = (frets, note) => ({ frets, note, midi: frets.map(([s, f]) => OPEN[s] + f) });
  function barre(c, where) {   // where: 'E<fret>' | 'A<fret>'
    const s = where[0], f = Number(where.slice(1)), minor = c.q === 'm';
    const fr = s === 'E'
      ? [['E', f], ['A', f + 2], ['D', f + 2], ['G', f + (minor ? 0 : 1)], ['B', f], ['e', f]]
      : [['A', f], ['D', f + 2], ['G', f + 2], ['B', f + (minor ? 1 : 2)], ['e', f]];
    return fr;
  }
  const rootFret = (c, s) => { const f = (pcOf(c.root) - (OPEN[s] % 12) + 12) % 12; return f === 0 ? 12 : f; };
  /* Pick one position per chord so the hand moves least: every combination of E-string / A-string roots, the one
     with the smallest span of root frets, then the lowest. Fret 0 is never picked for a power chord (no open A5 /
     E5 on a play-along since the Watchtower retired it) and a full chord with an open shape uses it. */
  function choosePositions(chords, fixed, allowOpen) {
    const opts = chords.map(n => {
      if (fixed[n]) { if (!allowOpen && Number(String(fixed[n]).slice(1)) + 2 > 10) die(`powerShapes "${n}": ${fixed[n]} goes above fret 10 (the classical guitars cannot reach it)`); return [fixed[n]]; }
      if (allowOpen && OPEN_SHAPES[n]) return ['open'];
      const c = parseChord(n);
      if (!c) die(`cannot place "${n}": write the plain chord (C#m, not C#m7) or give its shape in "shapes"`);
      /* A power chord never goes above fret 10 (Jonathan, 2026-11-23: the classical guitars cannot reach it): its top
         fret is the root + 2, so the root stays at fret 8 or lower. Every root has such a spot on one of the two strings. */
      const at = ['E', 'A'].map(s => s + rootFret(c, s)).filter(w => allowOpen || Number(w.slice(1)) + 2 <= 10);
      if (!at.length) die(`"${n}": no power-chord spot at fret 10 or under`);
      return at;
    });
    let best = null;
    const walk = (i, pick) => {
      if (i === chords.length) {
        const fr = pick.filter(p => p !== 'open').map(p => Number(p.slice(1)));
        const span = fr.length ? Math.max(...fr) - Math.min(...fr) : 0, low = fr.reduce((a, b) => a + b, 0);
        if (!best || span < best.span || (span === best.span && low < best.low)) best = { span, low, pick: pick.slice() };
        return;
      }
      for (const o of opts[i]) { pick.push(o); walk(i + 1, pick); pick.pop(); }
    };
    walk(0, []);
    return Object.fromEntries(chords.map((n, i) => [n, best.pick[i]]));
  }
  function fullShape(n, where) {
    if (where === 'open') return mk(OPEN_SHAPES[n], n);
    const c = parseChord(n);
    if (!c || c.q === '5') die(`"${n}" has no full-chord shape here; give it in "shapes"`);
    return mk(barre(c, where), n);
  }
  function powerShape(n, where) {
    const c = parseChord(n);
    const s = where[0], f = Number(where.slice(1));
    const up = STR[STR.indexOf(s) + 1], up2 = STR[STR.indexOf(s) + 2];
    const frets = [[up2, f + 2], [up, f + 2], [s, f]];   // high to low, as ca-51
    return mk(frets, c.root + '5');
  }

  return { STR, OPEN, PC, pcOf, parseChord, OPEN_SHAPES, mk, barre, rootFret, choosePositions, fullShape, powerShape };
}
