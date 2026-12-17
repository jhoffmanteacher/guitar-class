/* tools/activity-build/validate.mjs — the spec is checked before anything is written. Each refusal is one plain
   sentence that says what is wrong and where. Returns the list; an empty list means the spec may be written. */
import { stepLine } from './entry.mjs';

export const CAP_2A = 105;   // checks.mjs 1cs: intro and step text, EN and ES, at most this many characters
const PRAISE = [
  'great job', 'good job', 'nice job', 'nice work', 'great work', 'well done', 'awesome', 'amazing', 'fantastic',
  'excellent', 'perfect', 'superb', 'bravo', 'way to go', 'you rock', 'good work',
  'buen trabajo', 'excelente', 'genial', 'increíble', 'fantástico', 'fantástica', 'perfecto', 'perfecta', 'muy bien',
  'bien hecho', 'estupendo', 'estupenda', 'maravilloso', 'maravillosa',
];
const PAIRS_TOP = ['title', 'intro'];
const PAIRS_STEP = ['label', 'text', 'gotIt', 'chartNote'];
const PAIRS_BOARD = ['caption'];
const has = (v) => typeof v === 'string' && v.trim() !== '';

/* Every student-facing string of the spec, with a name for where it is. */
function studentStrings(spec) {
  const out = [];
  const add = (where, v) => { if (typeof v === 'string') out.push([where, v]); };
  for (const f of PAIRS_TOP) { add(f, spec[f]); add(f + '_es', spec[f + '_es']); }
  (spec.steps || []).forEach((s, i) => {
    for (const f of PAIRS_STEP) { add(`step ${i + 1} ${f}`, s[f]); add(`step ${i + 1} ${f}_es`, s[f + '_es']); }
    for (const b of ['strum', 'tab']) if (s[b]) for (const f of PAIRS_BOARD) { add(`step ${i + 1} ${b} ${f}`, s[b][f]); add(`step ${i + 1} ${b} ${f}_es`, s[b][f + '_es']); }
  });
  return out;
}

export function validateSpec(spec, reader) {
  const no = [];
  const steps = Array.isArray(spec.steps) ? spec.steps : [];
  if (!['ladder', 'chords'].includes(spec.kind)) no.push(`The spec's "kind" is ${JSON.stringify(spec.kind)}; it must be "ladder" (a plain step ladder) or "chords" (chord-shape steps with a chart beside the directions).`);
  if (!has(spec.title)) no.push('The spec has no English title.');
  if (!steps.length) no.push('The spec has no steps.');

  /* 1. English with no Spanish (and the other way round). */
  const pairCheck = (obj, f, where) => {
    if (has(obj[f]) && !has(obj[f + '_es'])) no.push(`${where} has English ${f} but no Spanish (${f}_es): every student string ships with its Spanish twin in the same edit.`);
    if (!has(obj[f]) && has(obj[f + '_es'])) no.push(`${where} has Spanish ${f}_es but no English ${f}.`);
  };
  for (const f of PAIRS_TOP) pairCheck(spec, f, 'The activity');
  steps.forEach((s, i) => {
    for (const f of PAIRS_STEP) pairCheck(s, f, `Step ${i + 1}`);
    for (const b of ['strum', 'tab']) if (s[b]) for (const f of PAIRS_BOARD) pairCheck(s[b], f, `Step ${i + 1}'s ${b} board`);
    if (!has(s.label)) no.push(`Step ${i + 1} has no label.`);
  });

  /* 2. "!" or praise in student text; 3. "Station B/C". */
  for (const [where, v] of studentStrings(spec)) {
    if (/[!¡]/.test(v)) no.push(`The ${where} has an exclamation mark: student text is plain, no "!".`);
    const low = v.toLowerCase();
    const p = PRAISE.find((w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'u').test(low));
    if (p) no.push(`The ${where} praises the student ("${p}"): student text has no praise words.`);
    if (/\b(station|estaci[oó]n)\s+[BC]\b/i.test(v)) no.push(`The ${where} says "Station B/C": students read Checkpoint / Punto de control and Wrap-Up / Cierre, never Station B or C.`);
    if (/you(?:'|’)ve got it when:|lo tienes cuando:/i.test(v)) no.push(`The ${where} has a "You've got it when:" label: an activity step is one line, so put the finish line in "gotIt" and the tool joins it to the direction.`);
    if (/\bsong journey\b|recorrido de la canci[oó]n/i.test(v)) {
      const m = /^step (\d+)/.exec(where);
      if (!m || Number(m[1]) !== steps.length) no.push(`The ${where} names the Song Journey page: only the LAST step may (1ba).`);
      else if (!spec.journey) no.push(`The ${where} names the Song Journey page but the spec has no "journey", so no button would render.`);
    }
  }

  /* 4. Chord names with no diagram in guitar-diagrams.js. */
  let cd = {};
  try { cd = reader.chordDiagrams(); } catch (e) { no.push(e.message); }
  steps.forEach((s, i) => {
    if (s.chordCharts) {
      if (!Array.isArray(s.chordCharts) || s.chordCharts.length < 1 || s.chordCharts.length > 4) no.push(`Step ${i + 1}'s chordCharts must list 1 to 4 chord names.`);
      else {
        for (const c of s.chordCharts) if (!cd[c]) no.push(`Step ${i + 1} charts the chord "${c}", which has no diagram in guitar-diagrams.js (CHORD_DIAGRAMS): add the shape there first, or chart another chord.`);
        if (new Set(s.chordCharts).size !== s.chordCharts.length) no.push(`Step ${i + 1}'s chordCharts names a chord twice.`);
      }
    }
    if (has(s.chartNote) && !s.chordCharts) no.push(`Step ${i + 1} has a chartNote but no chordCharts: the note is drawn under the charts.`);
    if (s.strum) {
      const st = s.strum;
      if (typeof st.pattern !== 'string' || !/^[DU][DU.\-]{7}$/.test(st.pattern)) no.push(`Step ${i + 1}'s strum pattern ${JSON.stringify(st.pattern)} is not 8 eighth notes of D, U, . and - starting on D or U.`);
      if (!Array.isArray(st.bars) || !st.bars.length) no.push(`Step ${i + 1}'s strum board has no bars.`);
      else for (const c of new Set(st.bars)) if (!(st.chords && st.chords[c]) && !reader.strumChord(c, cd)) no.push(`Step ${i + 1}'s strum board plays "${c}", which has no open-position diagram in guitar-diagrams.js: give its frets in the step's strum.chords, or play another chord.`);
      if (st.barsPerRow != null && ![1, 2, 4].includes(st.barsPerRow)) no.push(`Step ${i + 1}'s barsPerRow must be 1, 2 or 4.`);
    }
    if (s.tab) {
      if (!Array.isArray(s.tab.notes) || !s.tab.notes.length) no.push(`Step ${i + 1}'s tab has no notes.`);
      else for (const n of s.tab.notes) {
        const x = typeof n === 'string' ? { string: n[0], fret: Number(n.slice(1)) } : n;
        if (!['E', 'A', 'D', 'G', 'B', 'e'].includes(x.string) || !Number.isInteger(x.fret) || x.fret < 0 || x.fret > 22) { no.push(`Step ${i + 1}'s tab note ${JSON.stringify(n)} is not a string (E A D G B e) and a fret 0 to 22.`); break; }
      }
    }
    if (spec.kind === 'chords' && !s.chordCharts && !s.tab && !s.strum) no.push(`Step ${i + 1} of a chord-shape activity has no chart, tab or strum board.`);
    if (!has(s.text) && !s.tab && !s.strum) no.push(`Step ${i + 1} has no direction and nothing to play.`);
  });
  if (spec.kind === 'chords' && !steps.some((s) => s.chordCharts)) no.push('A chord-shape activity ("kind": "chords") needs a chart on at least one step; use "kind": "ladder" for a plain step ladder.');

  /* 5. Four steps; one line per direction (two lines a page is the tab's rule, CA_TAB_LINES_PER_PAGE). */
  if (steps.length > 4 && !has(spec.stepsOverFour)) no.push(`The activity has ${steps.length} steps; the rule is four at most (skill in-class-activities, guide/directions.md). If Jonathan asked for more, say so in "stepsOverFour".`);
  const lineCheck = (where, v) => {
    if (!has(v)) return;
    if (/\n|<br|<ol|<ul|<li|<p\b/i.test(v)) no.push(`The ${where} has a line break or a list: every direction is ONE line.`);
    if (v.length > CAP_2A) no.push(`The ${where} is ${v.length} characters; a direction is one line of at most ${CAP_2A} (checks.mjs 1cs).`);
  };
  lineCheck('intro', spec.intro); lineCheck('intro_es', spec.intro_es);
  steps.forEach((s, i) => {
    lineCheck(`step ${i + 1} text`, has(s.text) ? stepLine(s.text, s.gotIt) : '');
    lineCheck(`step ${i + 1} text_es`, has(s.text_es) ? stepLine(s.text_es, s.gotIt_es) : '');
  });

  /* 6. A digit in the title is a SERIES number, never a day number (1l). */
  const series = new Map();
  let acts = [];
  try { acts = reader.activities(); } catch (e) { no.push(`class-activities.js did not run: ${e.message}`); }
  const POS_RE = /(?:^|\s)(\d+)(?=\s*(?:[—–:-]\s|$))/;   // checks.mjs 1l's series position
  for (const a of acts) for (const f of ['title', 'title_es']) {
    const m = POS_RE.exec(a[f] || ''); if (!m) continue;
    const k = `${f}::${a[f].slice(0, m.index).trim().toLowerCase()}`; series.set(k, (series.get(k) || 0) + 1);
  }
  for (const f of ['title', 'title_es']) {
    const t = spec[f]; if (!has(t)) continue;
    if (/\b(day|d[ií]a|class|clase|lesson|lecci[oó]n|week|semana)\s*#?\d/i.test(t)) { no.push(`The ${f} "${t}" names a day, class or week number: a digit in a title is a series number (1l), and the console board dates the card.`); continue; }
    const m = POS_RE.exec(t);
    if (m) {
      const name = t.slice(0, m.index).trim();
      const have = series.get(`${f}::${name.toLowerCase()}`) || 0;
      if (Number(m[1]) !== have + 1) no.push(`The ${f} "${t}" ends in ${m[1]}, which reads as a day number: a number there is a series number and the "${name}" series has ${have} card${have === 1 ? '' : 's'}, so the next is ${have + 1}.`);
    } else if (/\d/.test(t.replace(/"[^"]*"|“[^”]*”/g, '')) && !/\d+\s*(bpm|chords?|acordes?|strings?|cuerdas?|bars?|compases?|frets?|trastes?)\b/i.test(t)) {
      no.push(`The ${f} "${t}" has a digit that is not a series number at the end: it reads as a day number. Reword it, or end the title with the series number.`);
    }
  }
  if (spec.title && acts.some((a) => a.title === spec.title)) no.push(`An activity titled "${spec.title}" already exists.`);
  if (spec.forUnit != null && !(Number.isInteger(spec.forUnit) && spec.forUnit >= 1 && spec.forUnit <= 13)) no.push('"forUnit" must be a unit number 1 to 13.');
  if (has(spec.note) && /\*\//.test(spec.note)) no.push('The note has "*/", which would end the comment header early.');
  return no;
}
