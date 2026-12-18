/* tools/song-build/parts.mjs — a GUITAR PART through the play-along builder (solos S5, 2026-12-17): the spec's
   "parts": { "lead": "<part file>", "advanced": "<part file>" } in tools/lead-part.mjs's text format, turned into the
   card's otherViews.<part> (THE PARTS, app/cards-views.js). spec-v2.mjs's model() calls partView() for each part
   (its refusals join the spec's); card-v2.mjs writes partJs(). Pure: the caller reads the files.

   The rules, each a refusal in one sentence:
   - the part file passes tools/lead-part.mjs (every bar adds up to its "bpb"; the technique rules of
     tools/lead-tech.mjs), and its bpb is the card's beatsPerBar;
   - its bars are the card's bar numbers and lie inside the card (bars before the first written and after the last
     are rests);
   - the part has the CARD's sections, section for section (1er: a view's sections are the card's: label, fromBar,
     bars), so no note may sound across a section line (a rest is split there), and lead-tech's rules hold in each
     section on its own (a hammer-on cannot open a section);
   - its words: "caption" and "directions" (EN | ES), and an "@<label> | caption | caption_es" line for each section it
     plays in (a section where it only rests gets "<label> · rest for N bars" / "<label_es> · descansa N compases");
     an "@" line naming no section of the card is refused; an "@" line on a rest-only section replaces the template;
   - THE ROWS (as Maggot Brain's lead, S4): a TAB row is two bars; a row with more than 12 notes (1bf's limit) splits
     at the bar, then the half bar (an even bpb), then the beat; a beat with more than 12 notes is refused. A row with
     no note starting in it (inside a long note or rest) is left out.
   Beats are kept on tools/lead-part.mjs's beat grid (BEAT_GRID, full precision) and written in full: a
   6-digit rounding made a section add up to 95.999995 and 1bf refused it (S4). */
import { parseLeadPart, BEAT_GRID } from '../lead-part.mjs';
import { techProblems, techCounts, TECH_FIELDS } from '../lead-tech.mjs';

/* The end of 1er's EXPECT map in tools/checks/card-views.mjs: its last entry ("... ] }" or "... ], parts: true }", as
   card-v2.mjs writes them), then " };   // ". parts-proof checks it matches both (review R1-1, 2026-12-18). */
export const EXPECT_END = /(\](?:, parts: true)? \})( \};   \/\/ )/;

export const PART_NAMES = ['advanced', 'lead'];   // CA_CARD_PART_VIEWS (app/cards-views.js), in the switch's order
export const ROW_MAX = 12;                         // 1bf: notes per TAB row
const EPS = 1e-6;
const r9 = (x) => { const q = Math.round(x * BEAT_GRID) / BEAT_GRID; return Math.abs(x - q) < 1e-9 ? q : x; };   // snapped to lead-part.mjs's beat grid when on it, full precision (not 9 digits: see BEAT_GRID)

/* One part. secs: the card's sections [{ label, fromBar, bars }] in order; bpb: the card's beatsPerBar.
   -> { refusals: [sentence], part: { caption, directions, sections: [{ label, rest, caption, caption_es, rows, notes }] },
        counts (techCounts + notes), audit: { fromBar, beatsPerBar, notes } (tools/lead-audit.py's input) } */
export function partView(name, text, { bpb, secs }) {
  const refusals = [];
  const R = (m) => refusals.push(`Part "${name}": ${m}`);
  const P = parseLeadPart(String(text));
  P.problems.forEach(p => R(p));
  if (P.problems.length) return { refusals, part: null };
  if (P.bpb !== bpb) { R(`the file counts ${P.bpb} beats a bar ("bpb ${P.bpb}"), the card ${bpb}.`); return { refusals, part: null }; }
  if (!P.notes.some(n => !n.rest)) { R('the file has no note to play.'); return { refusals, part: null }; }
  const W = P.words;
  if (!W.caption) R('the file has no "caption <English> | <Spanish>" line (the part\'s caption, as "Lead · the solo | Punteo · el solo").');
  if (!W.directions) R('the file has no "directions <English> | <Spanish>" line (how to play the part, one sentence each).');
  const first = secs[0].fromBar, last = secs[secs.length - 1].fromBar + secs[secs.length - 1].bars - 1;
  if (P.fromBar < first || P.toBar > last) { R(`its bars run ${P.fromBar}-${P.toBar}, but the card's bars are ${first}-${last}: a part file uses the card's bar numbers.`); return { refusals, part: null }; }
  for (const label of Object.keys(W.sections)) if (!secs.some(s => s.label === label)) R(`"@${label}" names no section of the card (its sections: ${secs.map(s => s.label).join(', ')}).`);

  /* the events on the card's beat line (0 = the card's first bar), rests filling before and after */
  const total = (last - first + 1) * bpb;
  const ev = [];
  let t = (P.fromBar - first) * bpb;
  if (t > 0) ev.push({ at: 0, n: { rest: true, beats: t } });
  for (const n of P.notes) { ev.push({ at: t, n }); t = r9(t + n.beats); }
  if (t > total + EPS) { R(`its notes run ${r9(t - total)} beats past the card's last bar (${last}).`); return { refusals, part: null }; }
  if (t < total - EPS) ev.push({ at: t, n: { rest: true, beats: r9(total - t) } });

  const where = (x) => { const b = Math.floor(x / bpb + EPS); return `bar ${first + b} beat ${r9(x - b * bpb) + 1}`; };
  const sections = [];
  for (const s of secs) {
    const a = (s.fromBar - first) * bpb, b = a + s.bars * bpb;
    const notes = [], starts = [];
    for (const { at, n } of ev) {
      const end = r9(at + n.beats);
      if (end <= a + EPS || at >= b - EPS) continue;
      if (n.rest) {
        const x = Math.max(at, a), y = Math.min(end, b);
        const prev = notes[notes.length - 1];
        if (prev && prev.rest) prev.beats = r9(prev.beats + (y - x)); else { notes.push({ rest: true, beats: r9(y - x) }); starts.push(x); }
        continue;
      }
      if (at < a - EPS || end > b + EPS) { R(`the ${n.frets ? n.frets.map(([x, f]) => x + f).join('+') : n.string + n.fret} at ${where(at)} sounds across the line between two sections (${s.label} ${at < a - EPS ? 'starts' : 'ends'} at bar ${at < a - EPS ? s.fromBar : s.fromBar + s.bars}): a card's part has the card's sections, so end the note there (a tie may not cross a section line).`); continue; }
      notes.push({ ...n }); starts.push(at);
    }
    techProblems(notes).forEach(p => R(`section "${s.label}", ${p}`));
    const plays = notes.some(n => !n.rest);
    const cap = W.sections[s.label];
    if (plays && !cap) R(`it plays in "${s.label}" but has no caption for it: add "@${s.label} | <English caption> | <Spanish caption>" (as "${s.label} · <what the part does>").`);
    /* THE ROWS: two bars a row; over 12 notes split at the bar, the half bar, the beat */
    const widths = [2 * bpb, bpb, ...(bpb % 2 === 0 && bpb > 2 ? [bpb / 2] : []), 1].filter((w, i, xs) => xs.indexOf(w) === i);
    const rows = [];
    const split = (x, y, k) => {
      const ins = starts.filter(st => st >= x - EPS && st < y - EPS).length;
      if (!ins) return;
      if (ins <= ROW_MAX) { rows.push(ins); return; }
      if (k + 1 >= widths.length) { R(`${where(x)} holds ${ins} notes in one beat: a TAB row takes ${ROW_MAX} at most.`); rows.push(ins); return; }
      for (let z = x; z < y - EPS; z += widths[k + 1]) split(z, Math.min(y, z + widths[k + 1]), k + 1);
    };
    for (let x = a; x < b - EPS; x += widths[0]) split(x, Math.min(b, x + widths[0]), 0);
    sections.push({ label: s.label, rest: !plays, caption: cap ? cap[0] : null, caption_es: cap ? cap[1] : null, bars: s.bars, rows, notes });
  }
  const c = techCounts(P.notes);
  return {
    refusals,
    part: refusals.length ? null : { caption: W.caption, directions: W.directions, sections },
    counts: { ...c, notes: P.notes.filter(n => !n.rest).length, tech: P.notes.filter(n => !n.rest && TECH_FIELDS.some(k => k in n)).length, fromBar: P.fromBar, toBar: P.toBar },
    audit: { fromBar: P.fromBar, beatsPerBar: P.bpb, notes: P.notes },
  };
}

/* A rest-only section's caption (no student text invented: the same two templates every time). */
export const restCaption = (label, labelEs, bars) => [`${label} · rest for ${bars === 1 ? 'one bar' : bars + ' bars'}`, `${labelEs} · descansa ${bars === 1 ? 'un compás' : bars + ' compases'}`];

/* A card note as the file writes it: the fields in the order lead-part.mjs made them, every number in full. */
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const valJs = (v) => typeof v === 'string' ? q(v) : Array.isArray(v) ? '[' + v.map(valJs).join(', ') + ']' : String(v);
export const partNoteJs = (n) => '{ ' + Object.entries(n).map(([k, v]) => `${k}: ${valJs(v)}`).join(', ') + ' }';

/* otherViews.<name> as card-v2.mjs writes it. secs: the card's sections with label_es; part: partView()'s. */
export function partJs(name, part, secs, ind = '        ') {
  const I = ind;
  return [
    `${I}${name}: {   // THE PARTS (app/cards-views.js): written by tools/new-playalong.mjs (spec v2) from the part file (tools/lead-part.mjs; solos S5)`,
    `${I}  caption:    ${q(part.caption[0])},`,
    `${I}  caption_es: ${q(part.caption[1])},`,
    `${I}  directions:    ${q(part.directions[0])},`,
    `${I}  directions_es: ${q(part.directions[1])},`,
    `${I}  sections: [`,
    part.sections.map((ps, i) => {
      const s = secs[i];
      const [cap, capEs] = ps.caption ? [ps.caption, ps.caption_es] : restCaption(s.label, s.label_es, s.bars);
      return [
        `${I}    {`,
        `${I}      label: ${q(s.label)}, label_es: ${q(s.label_es)},`,
        `${I}      caption: ${q(cap)}, caption_es: ${q(capEs)},`,
        `${I}      fromBar: ${s.fromBar}, bars: ${s.bars},`,
        `${I}      rows: [${ps.rows.join(', ')}],   // a row per two bars, split at the bar, half bar or beat where it holds more than ${ROW_MAX} notes`,
        `${I}      notes: [`,
        ps.notes.map(n => `${I}        ${partNoteJs(n)}`).join(',\n'),
        `${I}      ]`,
        `${I}    }`,
      ].join('\n');
    }).join(',\n'),
    `${I}  ]`,
    `${I}},`,
  ].join('\n');
}

/* THE LEAD AUDIT'S FLAGS (prepare, S5). rows: tools/lead-audit.py --json (one per played note: bar, beat, midi, ok,
   detail, checks, string, fret, bend). ctx: { file (in the folder), id, record (the levelled copy's name), dir }.
   - lead-audit: the notes it could not find, one flag per part with every miss in evidence.misses (bar, beat, the note
     on its string and fret, why). Owner jonathan when under LEAD_FOUND_MIN of the notes are found; else the first
     pass, which reads the tab again at each bar listed (a misread note is fixed in the part file and prepare runs
     again; a note it reads the same is answered "build").
   - lead-bend: any bend whose TARGET is not heard (the audit's "target" test): always jonathan.
   No miss, no flag. Both propose "build" (the part as written). Jonathan's flags come with a Save video of the part:
   the card is not on the site before apply, so evidence.video says how the thread films it after a trial apply. */
export const LEAD_FOUND_MIN = 0.9;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const pitch = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export function leadFlags(name, rows, ctx) {
  const n = rows.length, found = rows.filter(r => r.ok).length, pct = n ? Math.round(found / n * 1000) / 10 : 0;
  const at = (r) => `bar ${r.bar} beat ${Math.round((r.beat + 1) * 1000) / 1000}`;
  const what = (r) => `${r.string ? r.string + r.fret : pitch(r.midi)}${r.bend ? ` bent ${r.bend === 1 ? 'a whole step' : r.bend + ' steps'}` : ''}`;
  const miss = rows.filter(r => !r.ok).map(r => ({ bar: r.bar, beat: Math.round((r.beat + 1) * 1000) / 1000, note: what(r), why: (r.checks || []).filter(c => !c.heard && c.check !== 'fretted').map(c => c.check === 'onset' ? `no pick within ${c.within} ms (nearest ${c.ms} ms)` : `${c.check} ${pitch(c.midi)} not heard (rank ${c.rank}, ${c.below} dB under the strongest)`).join('; ') }));
  const bends = rows.filter(r => r.bend), bendMiss = bends.filter(r => (r.checks || []).some(c => c.check === 'target' && !c.heard));
  const low = n > 0 && found / n < LEAD_FOUND_MIN;
  const firstBar = rows.length ? rows[0].bar : 1;
  const video = { by: 'the thread', when: 'after apply --trial (the card is then in the checkout); show it to Jonathan with this question', command: `node tools/fingerview-lead-shots.mjs --video ${ctx.dir}/work/lead/${name}-video.webm --card ${ctx.id} --part ${name} --from-bar ${firstBar} --record ${ctx.dir}/private/${ctx.record} --root <the checkout apply built into> --sec 60` };
  const flags = [];
  if (miss.length) flags.push({
    kind: 'lead-audit', proposed: 'build', confidence: Math.round(found / Math.max(1, n) * 100) / 100, owner: low ? 'jonathan' : 'first-pass',
    question: low
      ? `The ${name} part (${ctx.file}) against the record: tools/lead-audit.py found ${found} of ${n} notes (${pct}%), under ${LEAD_FOUND_MIN * 100}%. Build it as written, or have the tab read again at the bars listed? Watch the Save video of the part first.`
      : `The ${name} part (${ctx.file}) against the record: tools/lead-audit.py found ${found} of ${n} notes (${pct}%). Read the tab again at each bar listed: fix a misread note in the part file you gave prepare (--${name}; ${ctx.file} is prepare's copy and is overwritten) and run prepare again; answer "build" when the tab says what the part says.`,
    evidence: { part: name, file: ctx.file, notes: n, found, pct, misses: miss, ...(low ? { video } : {}) },
  });
  if (bendMiss.length) flags.push({
    kind: 'lead-bend', proposed: 'build', confidence: Math.round((1 - bendMiss.length / bends.length) * 100) / 100, owner: 'jonathan',
    question: `The ${name} part (${ctx.file}): ${bendMiss.length} of ${bends.length} bends do not reach a pitch the record plays (the bend's target is not heard): ${bendMiss.slice(0, 6).map(r => `${at(r)} ${what(r)}`).join(', ')}${bendMiss.length > 6 ? ', …' : ''}. Build them as the tab writes them, or have those bars read again? Watch the Save video of the part first.`,
    evidence: { part: name, file: ctx.file, bends: bends.length, notHeard: bendMiss.map(r => ({ bar: r.bar, beat: Math.round((r.beat + 1) * 1000) / 1000, note: what(r), target: pitch(r.midi + 2 * r.bend) })), video },
  });
  return { flags, line: `${name}: ${found} of ${n} notes found${bends.length ? `, ${bends.length - bendMiss.length} of ${bends.length} bends' targets heard` : ''}`, found, n, bends: bends.length, bendMiss: bendMiss.length };
}
