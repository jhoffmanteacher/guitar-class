/* chart-import/songsterr.mjs — a Songsterr capture (songsterr-extract.js) → chart.txt, IMPORT.md, import.json.
   Chords are named from the notes of each half bar; the parts come from the tab's markers. Bars are counted from 1.
   Tempo and meter are HINTS (import.json, IMPORT.md): nothing here passes them to the builder; the record decides. */
import { validateChart } from '../song-chart.mjs';
import { NC, Refusal, unpack, houseNames, cleanHead, spellPc } from './common.mjs';

/* Intervals over the root → the name's quality. Dyads (a third alone) count only when their root is the lowest note. */
const QUAL = { '0,4,7': '', '0,3,7': 'm', '0,7': '5', '0,4,7,10': '7', '0,3,7,10': 'm7', '0,4,7,11': 'maj7', '0,5,7': 'sus4',
  '0,2,7': 'sus2', '0,3,6': 'dim', '0,2,4,7': 'add9', '0,2,3,7': 'madd9', '0,5,7,10': '7sus4', '0,4,10': '7', '0,3,10': 'm7',
  '0,4,11': 'maj7' };
const DYAD = { '0,4': '', '0,3': 'm' };
export function nameSet(pcs, lowest, bassPc) {
  const set = [...new Set(pcs)];
  for (const root of [lowest, ...set.filter(p => p !== lowest).sort((a, b) => a - b)]) {
    const key = set.map(p => (p - root + 12) % 12).sort((a, b) => a - b).join(',');
    const q = QUAL[key] ?? (root === lowest ? DYAD[key] : undefined);
    if (q === undefined) continue;
    const name = spellPc(root) + q;
    return root !== lowest && bassPc === lowest ? `${name}/${spellPc(lowest)}` : name;
  }
  return null;
}

const tok = t => (t === '-' ? null : { mono: t[0] === 'm', pcs: [...t.replace(/^m/, '')].map(c => parseInt(c, 16)) });
export function parseSongsterrCapture(file) {
  const lines = unpack(file);
  const H = (lines[0] || '').match(/^H (.*)$/);
  if (!H) throw new Refusal('the capture has no H line after its P line');
  const f = H[1].split(' | '), get = p => (f.find(x => x.startsWith(p + ' ')) || '').slice(p.length + 1).trim();
  const head = { title: f[0] || '', artist: f[1] || '', rev: get('rev'), bpm: +get('bpm') || null, sig: get('sig'), bars: +get('bars'), id: get('id') };
  if (!(head.bars > 0)) throw new Refusal('the H line has no bar count');
  const tempo = [], meter = [], markers = [], tracks = [];
  lines.slice(1).forEach((t, k) => {
    let m;
    if ((m = t.match(/^T (\d+) ([\d.]+)$/))) tempo.push({ bar: +m[1], bpm: +m[2] });
    else if ((m = t.match(/^S (\d+) (\d+\/\d+)$/))) meter.push({ bar: +m[1], sig: m[2] });
    else if ((m = t.match(/^M (\d+) (.{1,40})$/))) markers.push({ bar: +m[1], name: cleanHead(m[2]) });
    else if ((m = t.match(/^K (\d+) (.*?) \| tuning ([\d,]*) \| capo (\d+|\?)( \| bass)?$/))) {
      tracks.push({ idx: +m[1], instrument: m[2].slice(0, 40), tuning: m[3], capo: m[4] === '?' ? null : +m[4], bass: !!m[5], halves: Array.from({ length: head.bars }, () => [null, null]) });
    } else if ((m = t.match(/^B (\d+)(?:-(\d+))? (-|m?[0-9a-b]+)(?: (-|m?[0-9a-b]+))?$/)) && tracks.length) {
      const a = tok(m[3]), b = m[4] ? tok(m[4]) : a;
      for (let bar = +m[1]; bar <= +(m[2] || m[1]); bar++) if (bar <= head.bars) tracks[tracks.length - 1].halves[bar - 1] = [a, b];
    } else throw new Refusal(`capture line ${k + 3} is not one of the Songsterr line kinds (H T S M K B): refused, nothing written`);
  });
  if (!tracks.some(t => !t.bass)) throw new Refusal('the capture has no guitar track');
  return { head, tempo, meter, markers, tracks };
}

/* Every half bar's event: { bar, half, name } (a change or a hold), riff and refused bars, from the capture. */
export function nameHalves(cap) {
  const gts = cap.tracks.filter(t => !t.bass), bass = cap.tracks.find(t => t.bass);
  const shift = t => t.capo || 0;
  const bassAt = (b, h) => { const x = bass && bass.halves[b][h]; return x ? (x.pcs[0] + shift(bass)) % 12 : null; };
  const ev = [], riffN = [], riffPow = [], refused = [];
  for (let b = 0; b < cap.head.bars; b++) {
    const halves = [0, 1].map(h => { const t = gts.find(g => g.halves[b][h]); return t ? { ...t.halves[b][h], pcs: t.halves[b][h].pcs.map(p => (p + shift(t)) % 12) } : null; });
    const riff = x => x && (x.mono || new Set(x.pcs).size < 2);
    if (halves.every(x => !x)) { ev.push({ bar: b + 1, half: 0, name: NC, rest: true }); continue; }
    if (halves.every(x => !x || riff(x))) { ev.push({ bar: b + 1, half: 0, riff: true, bassPc: bassAt(b, 0) ?? bassAt(b, 1) }); continue; }
    halves.forEach((x, h) => {
      if (!x || riff(x)) return;
      const name = nameSet(x.pcs, x.pcs[0], bassAt(b, h));
      if (name) ev.push({ bar: b + 1, half: h, name });
      else {
        const notes = [...new Set(x.pcs)].map(p => spellPc(p)).join(' '), last = refused[refused.length - 1];
        if (!(h && last && last.bar === b + 1 && last.notes === notes)) refused.push({ bar: b + 1, half: h, notes });
      }
    });
  }
  /* A riff bar takes its bass note as a power chord when a riff bar next to it has the same bass note. */
  ev.forEach((e, i) => {
    if (!e.riff) return;
    const same = o => o && o.riff && o.bassPc != null && o.bassPc === e.bassPc && Math.abs(o.bar - e.bar) === 1;
    if (same(ev[i - 1]) || same(ev[i + 1])) { e.name = spellPc(e.bassPc) + '5'; riffPow.push(e.bar); } else { e.name = NC; riffN.push(e.bar); }
  });
  return { ev, riffN, riffPow, refused };
}

/* Parts from the markers (house names), bars before the first marker as Intro, none at all as one Song. */
export function partsOf(cap) {
  const mk = cap.markers.filter(m => m.bar >= 1 && m.bar <= cap.head.bars).sort((a, b) => a.bar - b.bar);
  if (!mk.length) mk.push({ bar: 1, name: 'Song' });
  if (mk[0].bar > 1) mk.unshift({ bar: 1, name: 'Intro' });
  const names = houseNames(mk.map(m => m.name));
  return mk.map((m, i) => ({ section: names[i], fromBar: m.bar, bars: (mk[i + 1] ? mk[i + 1].bar : cap.head.bars + 1) - m.bar }));
}

/* layout: [{ section, fromBar, bars, chords: [{ bar, beat, name }] }]: the chord in force when the part starts, then
   each change. beatOf(bar, half) gives the beat a half bar starts on. */
export function layoutOf(parts, ev, beatOf) {
  const named = ev.filter(e => e.name);
  let k = 0, cur = null;
  return parts.map(p => {
    const chords = [], end = p.fromBar + p.bars;
    while (k < named.length && named[k].bar < p.fromBar) cur = named[k++].name;
    if (cur && !(named[k] && named[k].bar === p.fromBar && named[k].half === 0)) chords.push({ bar: p.fromBar, beat: 1, name: cur });
    for (; k < named.length && named[k].bar < end; k++) {
      const e = named[k];
      if (e.name !== cur || !chords.length) chords.push({ bar: e.bar, beat: beatOf(e.bar, e.half), name: e.name });
      cur = e.name;
    }
    return { ...p, chords };
  });
}

/* chart.txt from a layout: one @Section a part, one chord line each 4 bars: the chord in force at the line's start,
   then one name per change. notesAt(bar) → '# …' comment lines to put before the line holding that bar. */
export function chartFromLayout(layout, top, notesAt = () => []) {
  const out = [...top];
  let cur = null;
  for (const p of layout) {
    out.push('', '@' + p.section);
    for (let b = p.fromBar; b < p.fromBar + p.bars; b += 4) {
      const inLine = p.chords.filter(c => c.bar >= b && c.bar < b + 4), names = [];
      if (cur && !(inLine[0] && inLine[0].bar === b && inLine[0].beat === 1)) names.push(cur);
      for (const c of inLine) { if (c.name !== names[names.length - 1]) names.push(c.name); cur = c.name; }
      for (let x = b; x < Math.min(b + 4, p.fromBar + p.bars); x++) out.push(...notesAt(x));
      out.push('!' + (names.length ? names.join(' ') : NC));
    }
  }
  return out.join('\n') + '\n';
}

export const ranges = (bars) => {
  const r = [];
  for (const b of bars) { const l = r[r.length - 1]; if (l && l[1] === b - 1) l[1] = b; else r.push([b, b]); }
  return r.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', ');
};
export function beatFn(cap) {
  return (bar, half) => {
    const sig = [...cap.meter].filter(m => m.bar <= bar).pop();
    const n = +((sig ? sig.sig : cap.head.sig) || '4/4').split('/')[0];
    return half ? 1 + n / 2 : 1;
  };
}

export function convertSongsterr(file, { date } = {}) {
  const cap = parseSongsterrCapture(file), h = cap.head;
  const { ev, riffN, riffPow, refused } = nameHalves(cap);
  const layout = layoutOf(partsOf(cap), ev, beatFn(cap));
  const gts = cap.tracks.filter(t => !t.bass), capo = gts[0].capo;
  const top = [`# From Songsterr: song ${h.id}, revision ${h.rev}, read ${date}. Chords worked out from the tab's notes; sections from its markers.`,
    `# "${h.title}" - ${h.artist}`,
    capo == null ? '# capo not read (the tab gave none): check the page' : capo ? `# Capo ${capo}: names are the sounding pitch` : '# No capo on the tab',
    `# Hints only (the record decides): ${h.bpm || '?'} BPM, ${h.sig || '?'}, ${h.bars} bars`];
  const notesAt = bar => refused.filter(r => r.bar === bar).map(r => `# bar ${r.bar}${r.half ? ' (second half)' : ''}: notes ${r.notes} name no chord`);
  const chart = chartFromLayout(layout, top, notesAt);
  const v = validateChart(chart);
  const namedBars = new Set(ev.filter(e => e.name && e.name !== NC).map(e => e.bar));
  const distinct = [...new Set(ev.filter(e => e.name && e.name !== NC).map(e => e.name))];
  const json = { source: 'songsterr', date, title: h.title, artist: h.artist, songId: h.id, revisionId: h.rev, bpm: h.bpm, meter: h.sig,
    tempoChanges: cap.tempo, meterChanges: cap.meter, barsTotal: h.bars, capo,
    tracks: cap.tracks.map(t => ({ idx: t.idx, instrument: t.instrument, role: t.bass ? 'bass' : 'guitar', tuning: t.tuning, capo: t.capo })),
    counts: { namedBars: namedBars.size, riffBarsNC: riffN.length, riffBarsPower: riffPow.length, refused: refused.length },
    riffBars: riffN, riffPower: riffPow, refused, distinct, layout, validate: { errors: v.errors, warnings: v.warnings.length } };
  const md = ['# Chart import: Songsterr', '',
    `"${h.title}" - ${h.artist}: song ${h.id}, revision ${h.rev}, read ${date}. Chords from the tab's notes, sections from its markers; bars counted from 1.`, '',
    `Hints only (nothing passes them to the builder): ${h.bpm || '?'} BPM${cap.tempo.length ? ` (changes: ${cap.tempo.map(t => `bar ${t.bar} ${t.bpm}`).join(', ')})` : ''}, ${h.sig || '?'}${cap.meter.length ? ` (changes: ${cap.meter.map(m => `bar ${m.bar} ${m.sig}`).join(', ')})` : ''}, ${h.bars} bars.`,
    capo == null ? 'Capo: not read (the tab gave none).' : `Capo: ${capo}.`, '',
    `${namedBars.size} of ${h.bars} bars have a chord name; ${riffN.length} riff bars left N.C.; ${riffPow.length} riff bars named from the bass; ${refused.length} half bars refused.`,
    `Distinct chords: ${distinct.join(' ') || '(none)'}`, '', '| Part | First bar | Bars |', '|---|---|---|',
    ...layout.map(p => `| ${p.section} | ${p.fromBar} | ${p.bars} |`)];
  if (riffN.length) md.push('', `Riff bars (single notes, left N.C.): ${ranges(riffN)}`);
  if (riffPow.length) md.push('', `Riff bars named from the bass as a power chord: ${ranges(riffPow)}`);
  if (refused.length) md.push('', '## Refused (notes that name no chord: fix by hand)', ...refused.map(r => `- bar ${r.bar}${r.half ? ' (second half)' : ''}: ${r.notes}`));
  if (v.errors.length) md.push('', '## validate errors', ...v.errors.map(e => `- ${e}`));
  return { chart, md: md.join('\n') + '\n', json, exit: refused.length || v.errors.length ? 1 : 0, errors: v.errors };
}
