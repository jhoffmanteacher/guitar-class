/* chart-import/songsterr.mjs — a Songsterr capture (songsterr-extract.js) → chart.txt, IMPORT.md, import.json.
   Chords are named per half bar by the best TEMPLATE MATCH on the guitars' summed pitch-class weights (never an exact
   set: strummed parts ring open strings and the neighbouring chords' notes), with the bass's downbeat note as a prior
   for the root. The parts come from the tab's markers. Bars are counted from 1. Reads capture v1 (a bare pitch-class
   set a half, every pc weighing the same; the bass's LOWEST note) and v2 ("v 2" in the H line: weights, and the
   notes on each half's first onset). Tempo and meter are HINTS (import.json, IMPORT.md): nothing here passes them to
   the builder; the record decides. */
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { validateChart, parseChart } from '../song-chart.mjs';
import { NC, Refusal, unpack, houseNames, cleanHead, spellPc, parseName, transpose, spelling } from './common.mjs';

/* ── Templates: [quality, core intervals, extension intervals, cost]. An extension (a 7th, a 9th) counts only when it
   weighs at least half the core tones' mean; the cost makes the simpler chord win a near tie (Em over Em7). ── */
const Q = [['', [0, 4, 7], [], 0], ['m', [0, 3, 7], [], 0], ['5', [0, 7], [], 0.02], ['7', [0, 4, 7], [10], 0.1],
  ['m7', [0, 3, 7], [10], 0.1], ['maj7', [0, 4, 7], [11], 0.1], ['sus4', [0, 5, 7], [], 0.08], ['sus2', [0, 2, 7], [], 0.08],
  ['dim', [0, 3, 6], [], 0.08], ['add9', [0, 4, 7], [2], 0.1], ['madd9', [0, 3, 7], [2], 0.1], ['7sus4', [0, 5, 7], [10], 0.15]];
/* Qualities only a chart's vocabulary brings (--vocab): templates for them, never proposed on their own. */
const MORE = { 6: [[0, 4, 7], [9]], m6: [[0, 3, 7], [9]], 9: [[0, 4, 7], [10, 2]], m9: [[0, 3, 7], [10, 2]], maj9: [[0, 4, 7], [11, 2]],
  aug: [[0, 4, 8], []], '+': [[0, 4, 8], []], dim7: [[0, 3, 6], [9]], m7b5: [[0, 3, 6], [10]], '7sus2': [[0, 2, 7], [10]], sus: [[0, 5, 7], []] };
/* The thresholds (README "What the tools decide"). */
export const LOW = 0.35, MARGIN = 0.1, UNSURE_SHARE = 0.15, OUTSIDE = 0.3;

const templateOf = (rest) => {
  const q = Q.find(x => x[0] === rest);
  if (q) return { core: q[1], ext: q[2], cost: q[3] };
  if (MORE[rest]) return { core: MORE[rest][0], ext: MORE[rest][1], cost: 0.1 };
  const minor = /^m(?!aj)/.test(rest), sus = rest.match(/^sus(2|4)/);
  return { core: sus ? [0, sus[1] === '2' ? 2 : 5, 7] : /^5/.test(rest) ? [0, 7] : minor ? [0, 3, 7] : [0, 4, 7], ext: [], cost: 0.1 };
};
/* Candidates: every root × every quality, or (vocab) only the names given. A v1 capture has no weights, so a 7th or a
   9th cannot be told from a passing note: without a vocabulary it is offered triads, power, sus and dim only. */
export function candidates(vocab, v1 = false) {
  if (vocab && vocab.length) {
    return vocab.filter(n => n !== NC).map(n => { const p = parseName(n); return p && { name: n, root: p.root, bass: p.bass, ...templateOf(p.rest) }; }).filter(Boolean);
  }
  const all = [];
  for (let r = 0; r < 12; r++) for (const [q, core, ext, cost] of Q) if (!(v1 && ext.length)) all.push({ name: spellPc(r) + q, root: r, bass: null, core, ext, cost });
  return all;
}

/* Score: weight on the chord's tones minus weight off them (h sums to 1), a penalty per missing core tone (more for
   a missing root) and per extension too light to be real, minus the cost, plus the bass and low-note priors. */
export function scoreChord(h, c, pri) {
  const at = i => h[(c.root + i) % 12], tones = new Set([...c.core, ...c.ext].map(i => (c.root + i) % 12));
  let s = 0;
  for (let p = 0; p < 12; p++) s += tones.has(p) ? h[p] : -h[p];
  const coreMean = c.core.reduce((a, i) => a + at(i), 0) / c.core.length;
  for (const i of c.core) if (at(i) < 0.04) s -= i === 0 ? 0.25 : 0.1;
  for (const i of c.ext) if (at(i) < 0.5 * coreMean) s -= 0.3;
  const bp = c.bass ?? c.root;
  if (pri.bassDown === bp) s += pri.v2 ? 0.15 : 0.05;
  if (pri.v2 && pri.bassLong === bp) s += 0.05;
  /* v1 gives the bass's LOWEST note, often the fifth or a passing note: it counts a little when it is a chord tone. */
  if (!pri.v2 && pri.bassDown != null && tones.has(pri.bassDown)) s += 0.04;
  if (pri.lows.length) s += (pri.v2 ? 0.05 : 0.02) * pri.lows.filter(l => l === c.root).length / pri.lows.length;
  return s - c.cost;
}
/* One half bar → { name, score, runner: { name, score } | null, unsure }. */
export function nameHalf(h, pri, cands) {
  const sc = cands.map(c => ({ c, s: scoreChord(h, c, pri) })).sort((a, b) => b.s - a.s);
  const top = sc[0], near = sc.filter(x => x.s >= top.s - 0.05 && x.c.root === top.c.root && x.c.bass === top.c.bass);
  const pick = near.sort((a, b) => a.c.cost - b.c.cost || b.s - a.s)[0];
  const run = sc.find(x => x.c.root !== pick.c.root);
  let name = pick.c.name;
  const tones = [...pick.c.core, ...pick.c.ext].map(i => (pick.c.root + i) % 12);
  if (!cands.fixed && pri.v2 && pri.bassDown != null && pri.bassDown === pri.bassLong && pri.bassDown !== pick.c.root && tones.includes(pri.bassDown)) name += '/' + spellPc(pri.bassDown);
  const r2 = x => Math.round(x * 100) / 100;
  return { name, score: r2(top.s), runner: run ? { name: run.c.name, score: r2(run.s) } : null,
    unsure: top.s < LOW || !!(run && run.s >= top.s - MARGIN) };
}

/* ── The capture ── */
const hexPc = c => parseInt(c, 16);
function guitarTok(t, v2, shift) {
  if (t === '-') return null;
  const mono = t[0] === 'm', s = t.replace(/^m/, ''), w = new Array(12).fill(0);
  if (v2) { for (let i = 1; i < s.length; i += 2) w[(hexPc(s[i]) + shift) % 12] += +s[i + 1]; }
  else for (const c of s) w[(hexPc(c) + shift) % 12] = 1;
  return { mono, low: (hexPc(s[0]) + shift) % 12, w };
}
function bassTok(t, v2, shift) {
  if (t === '-') return null;
  const down = (hexPc(t[0]) + shift) % 12;
  return { down, long: v2 && t[1] ? (hexPc(t[1]) + shift) % 12 : down };
}
export function parseSongsterrCapture(file) {
  const lines = unpack(file);
  const H = (lines[0] || '').match(/^H (.*)$/);
  if (!H) throw new Refusal('the capture has no H line after its P line');
  const f = H[1].split(' | '), get = p => (f.find(x => x.startsWith(p + ' ')) || '').slice(p.length + 1).trim();
  const head = { title: f[0] || '', artist: f[1] || '', rev: get('rev'), bpm: +get('bpm') || null, sig: get('sig'), bars: +get('bars'), id: get('id'), v: +get('v') || 1 };
  if (!(head.bars > 0)) throw new Refusal('the H line has no bar count');
  if (head.v > 2) throw new Refusal(`capture version ${head.v} is newer than this reader (v1, v2)`);
  const v2 = head.v === 2, gTok = v2 ? /^(-|m?[0-9a-b](?:[0-9a-b][1-9])+)$/ : /^(-|m?[0-9a-b]+)$/, bTok = v2 ? /^(-|[0-9a-b]{1,2})$/ : gTok;
  const tempo = [], meter = [], markers = [], tracks = [];
  lines.slice(1).forEach((t, k) => {
    let m;
    const bad = () => new Refusal(`capture line ${k + 3} is not one of the Songsterr line kinds (H T S M K B): refused, nothing written`);
    if ((m = t.match(/^T (\d+) ([\d.]+)$/))) tempo.push({ bar: +m[1], bpm: +m[2] });
    else if ((m = t.match(/^S (\d+) (\d+\/\d+)$/))) meter.push({ bar: +m[1], sig: m[2] });
    else if ((m = t.match(/^M (\d+) (.{1,40})$/))) markers.push({ bar: +m[1], name: cleanHead(m[2]) });
    else if ((m = t.match(/^K (\d+) (.*?) \| tuning ([\d,]*) \| capo (\d+|\?)( \| bass)?$/))) {
      tracks.push({ idx: +m[1], instrument: m[2].slice(0, 40), tuning: m[3], capo: m[4] === '?' ? null : +m[4], bass: !!m[5], halves: Array.from({ length: head.bars }, () => [null, null]) });
    } else if ((m = t.match(/^B (\d+)(?:-(\d+))? (.+)$/)) && tracks.length) {
      const tr = tracks[tracks.length - 1], from = +m[1], to = +(m[2] || m[1]), shift = tr.capo || 0;
      const rep = m[3].match(/^=(\d)$/);
      if (rep) {
        if (from - +rep[1] < 1) throw bad();
        for (let bar = from; bar <= Math.min(to, head.bars); bar++) tr.halves[bar - 1] = tr.halves[bar - 1 - +rep[1]];
        return;
      }
      const ts = m[3].split(' ');
      if (ts.length > 2 || !ts.every(x => (tr.bass ? bTok : gTok).test(x))) throw bad();
      const p = x => (tr.bass ? bassTok : guitarTok)(x, v2, shift), a = p(ts[0]), b = ts[1] ? p(ts[1]) : a;
      for (let bar = from; bar <= Math.min(to, head.bars); bar++) tr.halves[bar - 1] = [a, b];
    } else throw bad();
  });
  if (!tracks.some(t => !t.bass)) throw new Refusal('the capture has no guitar track');
  return { head, tempo, meter, markers, tracks };
}

/* Every half bar's event: { bar, half, name } (a change or a hold), riff bars, unsure half bars. Guitar halves of
   chords are summed (each track's weights normalised, so each guitar votes once); a single-note line sounding
   beside a chord part is a lead and is left out; a bar where every guitar plays single notes is a riff bar. */
export function nameHalves(cap, vocab = null) {
  const gts = cap.tracks.filter(t => !t.bass), bass = cap.tracks.find(t => t.bass), v2 = cap.head.v === 2;
  const cands = candidates(vocab, !v2);
  if (vocab && vocab.length) cands.fixed = true;
  const freeCands = candidates(null, !v2), outside = [];
  if (!cands.length) throw new Refusal('the vocabulary has no chord name');
  const bassAt = (b, h) => { const x = bass && bass.halves[b][h]; return x || null; };
  const ev = [], riffN = [], riffPow = [], unsure = [], halfNames = [];
  let namedHalves = 0;
  const riff = x => x && (x.mono || x.w.filter(v => v > 0).length < 2);
  for (let b = 0; b < cap.head.bars; b++) {
    const per = [0, 1].map(h => gts.map(g => g.halves[b][h]).filter(Boolean));
    halfNames.push([null, null]);
    if (per.every(x => !x.length)) { ev.push({ bar: b + 1, half: 0, name: NC, rest: true }); halfNames[b] = [NC, NC]; continue; }
    if (per.every(x => x.every(riff))) { const bp = (bassAt(b, 0) || bassAt(b, 1) || {}).down; ev.push({ bar: b + 1, half: 0, riff: true, bassPc: bp ?? null }); continue; }
    per.forEach((xs, h) => {
      const ch = xs.filter(x => !riff(x));
      if (!ch.length) return;
      const hist = new Array(12).fill(0);
      for (const x of ch) { const tot = x.w.reduce((a, v) => a + v, 0); x.w.forEach((v, p) => { hist[p] += v / tot / ch.length; }); }
      const bx = bassAt(b, h);
      const pri = { v2, bassDown: bx ? bx.down : null, bassLong: bx ? bx.long : null, lows: ch.map(x => x.low) };
      let r = nameHalf(hist, pri, cands);
      /* With a vocabulary: a half that fits none of the chart's chords (best under LOW) and that a chord outside it fits
         by OUTSIDE more keeps the outside name, listed (a part the chart leaves out can use chords it never names). */
      if (cands.fixed) {
        const free = nameHalf(hist, pri, freeCands);
        if (free.score >= r.score + OUTSIDE) { outside.push({ bar: b + 1, half: h, name: free.name, chart: r.name }); r = { ...free, unsure: false }; }
      }
      namedHalves++;
      halfNames[b][h] = r.name;
      ev.push({ bar: b + 1, half: h, name: r.name });
      if (r.unsure) unsure.push({ bar: b + 1, half: h, name: r.name, score: r.score, runner: r.runner });
    });
  }
  /* A riff bar takes its bass note as a power chord (or, with a vocabulary, the first name on that root) when a riff
     bar next to it has the same bass note. */
  ev.forEach((e, i) => {
    if (!e.riff) return;
    const same = o => o && o.riff && o.bassPc != null && o.bassPc === e.bassPc && Math.abs(o.bar - e.bar) === 1;
    const onRoot = cands.fixed ? (cands.find(c => c.root === e.bassPc && c.bass == null) || {}).name : spellPc(e.bassPc) + '5';
    if ((same(ev[i - 1]) || same(ev[i + 1])) && onRoot) { e.name = onRoot; riffPow.push(e.bar); } else { e.name = NC; riffN.push(e.bar); }
    halfNames[e.bar - 1] = [e.name, e.name];
  });
  return { ev, riffN, riffPow, unsure, namedHalves, halfNames, outside };
}

/* --vocab: a chord.txt or an Ultimate Guitar output folder → its distinct chord names at the SOUNDING pitch (a capo
   chart's shapes moved up; its import.json, or its "# Capo N: the names are the shapes" line, says so). */
export function vocabFrom(path) {
  let chartPath = path, json = null;
  if (existsSync(path) && statSync(path).isDirectory()) chartPath = join(path, 'chart.txt');
  if (!existsSync(chartPath)) throw new Refusal(`--vocab ${path}: no chart.txt there`);
  const jp = join(dirname(chartPath), 'import.json');
  if (existsSync(jp)) { try { json = JSON.parse(readFileSync(jp, 'utf8')); } catch { json = null; } }
  const text = readFileSync(chartPath, 'utf8');
  let shift = 0, key = '';
  if (json && json.source === 'ultimate-guitar') { shift = json.capo && !json.sounding ? json.capo : 0; key = json.key || ''; }
  else { const m = text.match(/^# Capo (\d+): the names are the shapes/m); shift = m ? +m[1] : 0; }
  return vocabOf(text, shift, key);
}
export function vocabOf(chartText, shift = 0, key = '') {
  const names = parseChart(chartText).sections.flatMap(s => s.rows.flatMap(r => r.chords.map(c => c.name))).filter(n => n && n !== NC);
  const table = spelling(key, shift);
  return [...new Set(names)].map(n => (shift ? transpose(n, shift, table) : n));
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


export function convertSongsterr(file, { date, vocab = null } = {}) {
  const cap = parseSongsterrCapture(file), h = cap.head;
  const { ev, riffN, riffPow, unsure, namedHalves, halfNames, outside } = nameHalves(cap, vocab);
  const layout = layoutOf(partsOf(cap), ev, beatFn(cap));
  const gts = cap.tracks.filter(t => !t.bass), capo = gts[0].capo;
  const share = namedHalves ? unsure.length / namedHalves : 0, pct = Math.round(share * 100);
  const how = vocab && vocab.length ? `the chart's chords only (${vocab.join(' ')})` : 'any chord';
  const top = [`# From Songsterr: song ${h.id}, revision ${h.rev}, read ${date}. Chords worked out from the tab's notes (capture v${h.v}, ${vocab && vocab.length ? 'chart vocabulary' : 'any chord'}); sections from its markers.`,
    `# "${h.title}" - ${h.artist}`,
    capo == null ? '# capo not read (the tab gave none): check the page' : capo ? `# Capo ${capo}: names are the sounding pitch` : '# No capo on the tab',
    `# Hints only (the record decides): ${h.bpm || '?'} BPM, ${h.sig || '?'}, ${h.bars} bars`];
  const unsureAt = bar => unsure.filter(u => u.bar === bar).map(u => `# bar ${u.bar}${u.half ? ' (second half)' : ''}: unsure ${u.name}${u.runner ? ' or ' + u.runner.name : ''}`);
  const chart = chartFromLayout(layout, top, unsureAt);
  const v = validateChart(chart);
  const namedBars = new Set(ev.filter(e => e.name && e.name !== NC).map(e => e.bar));
  const distinct = [...new Set(ev.filter(e => e.name && e.name !== NC).map(e => e.name))];
  const lines = String(file).replace(/^\uFEFF/, '');
  const json = { source: 'songsterr', date, title: h.title, artist: h.artist, songId: h.id, revisionId: h.rev, captureVersion: h.v, bpm: h.bpm, meter: h.sig,
    tempoChanges: cap.tempo, meterChanges: cap.meter, barsTotal: h.bars, capo, vocab: vocab && vocab.length ? vocab : null,
    tracks: cap.tracks.map(t => ({ idx: t.idx, instrument: t.instrument, role: t.bass ? 'bass' : 'guitar', tuning: t.tuning, capo: t.capo })),
    counts: { namedBars: namedBars.size, riffBarsNC: riffN.length, riffBarsPower: riffPow.length, namedHalves, unsure: unsure.length, unsurePct: pct },
    thresholds: { low: LOW, margin: MARGIN, unsureShare: UNSURE_SHARE, outside: OUTSIDE },
    riffBars: riffN, riffPower: riffPow, unsure, outside, distinct, halfNames, layout, validate: { errors: v.errors, warnings: v.warnings.length },
    capture: lines };
  const md = ['# Chart import: Songsterr', '',
    `"${h.title}" - ${h.artist}: song ${h.id}, revision ${h.rev}, read ${date}. Capture v${h.v}. Chords from the tab's notes by best template match (${how}); sections from its markers; bars counted from 1.`, '',
    `Hints only (nothing passes them to the builder): ${h.bpm || '?'} BPM${cap.tempo.length ? ` (changes: ${cap.tempo.map(t => `bar ${t.bar} ${t.bpm}`).join(', ')})` : ''}, ${h.sig || '?'}${cap.meter.length ? ` (changes: ${cap.meter.map(m => `bar ${m.bar} ${m.sig}`).join(', ')})` : ''}, ${h.bars} bars.`,
    capo == null ? 'Capo: not read (the tab gave none).' : `Capo: ${capo}.`, '',
    `${namedBars.size} of ${h.bars} bars have a chord name; ${riffN.length} riff bars left N.C.; ${riffPow.length} riff bars named from the bass.`,
    `${unsure.length} of ${namedHalves} named half bars unsure (${pct}%; exit 1 at ${Math.round(UNSURE_SHARE * 100)}% or more).`,
    `Distinct chords: ${distinct.join(' ') || '(none)'}`, '', '| Part | First bar | Bars |', '|---|---|---|',
    ...layout.map(p => `| ${p.section} | ${p.fromBar} | ${p.bars} |`)];
  if (riffN.length) md.push('', `Riff bars (single notes, left N.C.): ${ranges(riffN)}`);
  if (riffPow.length) md.push('', `Riff bars named from the bass: ${ranges(riffPow)}`);
  if (unsure.length) md.push('', `## Unsure (the best name is written; check these by ear or against a chart)`, '',
    `A half bar is unsure when its best score is under ${LOW} or a chord on another root scores within ${MARGIN} of it.`, '',
    ...unsure.map(u => `- bar ${u.bar}${u.half ? ' (second half)' : ''}: ${u.name} (${u.score})${u.runner ? `, runner-up ${u.runner.name} (${u.runner.score})` : ''}`));
  if (outside.length) md.push('', `## Outside the chart's chords (no chart chord fits: under ${LOW}; this one fits by ${OUTSIDE} more)`, '',
    ...outside.map(o => `- bar ${o.bar}${o.half ? ' (second half)' : ''}: ${o.name} (the chart's best: ${o.chart})`));
  if (v.errors.length) md.push('', '## validate errors', ...v.errors.map(e => `- ${e}`));
  return { chart, md: md.join('\n') + '\n', json, exit: share >= UNSURE_SHARE || v.errors.length ? 1 : 0, errors: v.errors };
}
