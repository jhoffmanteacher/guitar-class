/* tools/activity-build/entry.mjs — turns a spec into the activity (as data) and into the JS text that
   class-activities.js holds, in the file's own style: two-space indent, single quotes, aligned `label:` / `label_es:`
   pairs, a comment header with the id, title and date, and "Unplaced: BUILT until Jonathan puts it on the console
   board." The data and the text are made from the same object, and new-activity.mjs checks that the text, run in
   vm, gives back exactly that object. */
import { noteName, OPEN_MIDI } from './site.mjs';

/* A JS single-quoted string as the file writes it (`don\'t`). */
export const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k));

/* The finish line ("You've got it when", as a clause): an activity step is ONE line, so `gotIt` is joined to
   `text` with ", " (1cs; the "You've got it when:" label is not allowed in an activity, activities-page.mjs). */
export function stepLine(text, gotIt) {
  if (!gotIt) return text;
  return `${String(text).replace(/[\s.,;]+$/, '')}, ${gotIt}`;
}

/* The strum board: chords from CHORD_DIAGRAMS in order of first use, unless the spec gives its own. */
function strumOf(st, reader, cd) {
  const order = [...new Set(st.bars)];
  const chords = {};
  for (const name of order) {
    const own = st.chords && st.chords[name];
    const c = own ? { frets: own.frets, midi: own.midi || own.frets.map(([s, f]) => OPEN_MIDI[s] + f) } : reader.strumChord(name, cd);
    chords[name] = c;
  }
  const out = {};
  if (st.caption != null) { out.caption = st.caption; out.caption_es = st.caption_es; }
  out.pattern = st.pattern;
  out.chords = chords;
  out.bars = st.bars;
  if (st.barsPerRow != null) out.barsPerRow = st.barsPerRow;
  if (st.bpm != null) out.bpm = st.bpm;
  if (st.hideNames) out.hideNames = true;
  return out;
}

/* A tab: notes as { string, fret } (or "E3"), note name and midi worked out. */
function tabOf(tb) {
  const out = {};
  if (tb.hideNames) out.hideNames = true;
  if (tb.controlsBelow) out.controlsBelow = true;
  if (tb.caption != null) { out.caption = tb.caption; out.caption_es = tb.caption_es; }
  out.notes = tb.notes.map((n) => {
    const x = typeof n === 'string' ? { string: n[0], fret: Number(n.slice(1)) } : n;
    const midi = OPEN_MIDI[x.string] + x.fret;
    const o = { string: x.string, fret: x.fret, note: noteName(midi), midi };
    if (x.beats != null) o.beats = x.beats;
    if (x.finger != null) o.finger = x.finger;
    return o;
  });
  return out;
}

export function buildActivity(spec, id, reader) {
  const cd = reader.chordDiagrams();
  const a = { id };
  if (spec.journey) { a.journey = spec.journey; if (spec.journeyLayer != null) a.journeyLayer = spec.journeyLayer; }
  if (spec.forUnit != null) a.forUnit = spec.forUnit;
  a.view = 'focus';
  a.title = spec.title; a.title_es = spec.title_es;
  if (spec.intro) { a.intro = spec.intro; a.intro_es = spec.intro_es; }
  a.steps = spec.steps.map((s) => {
    const o = { label: s.label, label_es: s.label_es };
    if (s.text != null) { o.text = stepLine(s.text, s.gotIt); o.text_es = stepLine(s.text_es, s.gotIt_es); }
    if (s.chordCharts) {
      o.chordCharts = s.chordCharts;
      if (s.chartNote) { o.chartNote = s.chartNote; o.chartNote_es = s.chartNote_es; }
    }
    if (s.tab) o.tab = tabOf(s.tab);
    if (s.strum) o.strum = strumOf(s.strum, reader, cd);
    return o;
  });
  return a;
}

/* Wraps a comment's words at `width`, continuation lines indented to sit under the text after "/* ". */
function wrapComment(words, first, indent, width = 118) {
  const lines = []; let line = first;
  for (const w of words.split(/\s+/).filter(Boolean)) {
    if ((line + ' ' + w).length > width && line.trim().length > 2) { lines.push(line); line = indent + w; }
    else line += (line.endsWith(' ') || line === indent ? '' : ' ') + w;
  }
  lines.push(line + ' */');
  return lines.join('\n');
}

export function activityJs(a, spec, { date, unitName }) {
  const L = [];
  const head = `ca-${a.id.slice(3)} — ${a.title} (${date}).${spec.note ? ' ' + spec.note : ''} Written by tools/new-activity.mjs. ${a.journey ? '' : 'No `journey`. '}Unplaced: BUILT until Jonathan puts it on the console board.`;
  L.push(wrapComment(head, '  /*', '     '));
  L.push('  {');
  L.push(`    id:    ${q(a.id)},`);
  if (a.journey) {
    L.push(`    journey: ${q(a.journey)},   // the button renders in the LAST step only — see JOURNEY in the schema doc`);
    if (a.journeyLayer != null) L.push(`    journeyLayer: ${a.journeyLayer},`);
  }
  if (a.forUnit != null) L.push(`    forUnit: ${a.forUnit},   // built for Unit ${a.forUnit}${unitName ? ', ' + unitName : ''} (FOR UNIT above): the console's Built column groups it`);
  L.push(`    view:  'focus',   // one step at a time — see VIEW in the schema doc`);
  L.push(`    title:    ${q(a.title)},`);
  L.push(`    title_es: ${q(a.title_es)},`);
  if (a.intro != null) { L.push(`    intro:    ${q(a.intro)},`); L.push(`    intro_es: ${q(a.intro_es)},`); }
  L.push('    steps: [');
  for (const s of a.steps) {
    L.push('      {');
    L.push(`        label:    ${q(s.label)},`);
    L.push(`        label_es: ${q(s.label_es)},`);
    if (s.text != null) { L.push(`        text:    ${q(s.text)},`); L.push(`        text_es: ${q(s.text_es)},`); }
    if (s.chordCharts) {
      L.push(`        chordCharts: [${s.chordCharts.map(q).join(', ')}],`);
      if (s.chartNote != null) { L.push(`        chartNote:    ${q(s.chartNote)},`); L.push(`        chartNote_es: ${q(s.chartNote_es)},`); }
    }
    if (s.tab) {
      const t = s.tab;
      L.push('        tab: {');
      if (t.hideNames) L.push('          hideNames: true,');
      if (t.controlsBelow) L.push('          controlsBelow: true,');
      if (t.caption != null) { L.push(`          caption: ${q(t.caption)},`); L.push(`          caption_es: ${q(t.caption_es)},`); }
      L.push('          notes: [');
      L.push(t.notes.map((n) => `            { string: ${q(n.string)}, fret: ${n.fret}, note: ${q(n.note)}, midi: ${n.midi}${n.beats != null ? `, beats: ${n.beats}` : ''}${n.finger != null ? `, finger: ${n.finger}` : ''} }`).join(',\n'));
      L.push('          ]');
      L.push('        },');
    }
    if (s.strum) {
      const st = s.strum;
      L.push('        strum: {');
      if (st.caption != null) { L.push(`          caption:    ${q(st.caption)},`); L.push(`          caption_es: ${q(st.caption_es)},`); }
      L.push(`          pattern: ${q(st.pattern)},`);
      const names = Object.keys(st.chords), w = Math.max(...names.map((n) => key(n).length));
      L.push('          chords: {');
      L.push(names.map((n) => `            ${(key(n) + ':').padEnd(w + 1)} { frets: [${st.chords[n].frets.map(([x, f]) => `[${q(x)}, ${f}]`).join(', ')}], midi: [${st.chords[n].midi.join(', ')}] }`).join(',\n'));
      L.push('          },');
      L.push(`          bars: [${st.bars.map(q).join(', ')}],`);
      if (st.barsPerRow != null) L.push(`          barsPerRow: ${st.barsPerRow},`);
      if (st.bpm != null) L.push(`          bpm: ${st.bpm},`);
      if (st.hideNames) L.push('          hideNames: true,');
      L.push('        },');
    }
    L.push('      },');
  }
  L.push('    ],');
  L.push('  },');
  return L.join('\n');
}
