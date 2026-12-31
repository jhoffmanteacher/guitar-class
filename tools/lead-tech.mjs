/* tools/lead-tech.mjs — the lead-technique fields on a card note (bends, vibrato, slides, hammer-ons, pull-offs, muted notes):
   the rules every note must follow. Used by checks.mjs 1bf (every view's sections, parts included), and meant
   for the play-along builder's card writer (WORK-ORDER-solos.md, S5). The fields and what they draw: LEAD MARKS in
   app/cards-lead.js; the schema: docs/class-activities-schema.md (CARD, "Lead technique"). */

export const TECH_FIELDS = ['bend', 'release', 'prebend', 'vibrato', 'into', 'mute'];
export const BEND_AMOUNTS = [0.5, 1, 1.5, 2];
export const INTO = ['h', 'p', 'slide'];

const hasTech = n => !!n && typeof n === 'object' && TECH_FIELDS.some(k => k in n);

/* One section's notes in order → a list of "notes[i]: problem" lines (empty when all is well). */
export function techProblems(notes) {
  const out = [];
  (Array.isArray(notes) ? notes : []).forEach((n, i) => {
    if (!hasTech(n)) return;
    const w = `notes[${i}]`;
    if (n.rest === true || Array.isArray(n.frets)) { out.push(`${w}: ${n.rest ? 'a rest' : 'a chord'} carries no technique (bend, release, prebend, vibrato, into): only a single note does`); return; }
    /* A muted note (an X on the TAB: the hand touches the string and does not press) carries nothing else. */
    if ('mute' in n) {
      if (n.mute !== true) out.push(`${w}: mute is true or left out`);
      const other = TECH_FIELDS.filter(k => k !== 'mute' && k in n);
      if (other.length) { out.push(`${w}: a muted note carries no other technique (${other.join(', ')})`); return; }
      return;
    }
    if ('bend' in n && !BEND_AMOUNTS.includes(n.bend)) out.push(`${w}: bend ${JSON.stringify(n.bend)} is not one of ${BEND_AMOUNTS.join(', ')} (whole steps)`);
    for (const f of ['release', 'prebend']) if (f in n) {
      if (n[f] !== true) out.push(`${w}: ${f} is true or left out`);
      else if (!('bend' in n)) out.push(`${w}: ${f} only goes with a bend`);
    }
    if ('vibrato' in n && n.vibrato !== true) out.push(`${w}: vibrato is true or left out`);
    if ('into' in n) {
      if (!INTO.includes(n.into)) { out.push(`${w}: into ${JSON.stringify(n.into)} is not h, p or slide`); return; }
      const p = notes[i - 1];
      if (!p) { out.push(`${w}: into '${n.into}' on the first note of a section: nothing to come from`); return; }
      if (p.rest === true) { out.push(`${w}: into '${n.into}' right after a rest: the string has stopped`); return; }
      if (Array.isArray(p.frets)) { out.push(`${w}: into '${n.into}' after a chord: only from a single note`); return; }
      if (p.mute === true) { out.push(`${w}: into '${n.into}' right after a muted note: nothing is ringing`); return; }
      if (p.string !== n.string) { out.push(`${w}: into '${n.into}' from the ${p.string} string to the ${n.string} string: it stays on one string`); return; }
      if (n.into === 'h' && !(n.fret > p.fret)) out.push(`${w}: a hammer-on goes to a higher fret (${p.fret} → ${n.fret})`);
      if (n.into === 'p' && !(n.fret < p.fret)) out.push(`${w}: a pull-off goes to a lower fret (${p.fret} → ${n.fret})`);
      if (n.into === 'slide' && n.fret === p.fret) out.push(`${w}: a slide goes to another fret (${p.fret} → ${n.fret})`);
    }
  });
  return out;
}

/* How many notes carry each mark, for counts in reports. */
export function techCounts(notes) {
  const c = { bend: 0, release: 0, prebend: 0, vibrato: 0, h: 0, p: 0, slide: 0, mute: 0, short: 0 };
  (notes || []).forEach(n => {
    if (!n || n.rest) return;
    if (n.bend) c.bend++;
    if (n.release) c.release++;
    if (n.prebend) c.prebend++;
    if (n.vibrato) c.vibrato++;
    if (n.mute === true) c.mute++;
    if (n.into) c[n.into]++;
    if (n.beats > 0 && n.beats < 1) c.short++;
  });
  return c;
}
