/* tools/song-build/meters.mjs — a song in more than one meter (2026-12-18, Jonathan: Iris is 6/8 and 4/4).

   The builder measures and places every chord in ONE meter, the song's (its --meter / the meter flag): the beat map's
   bars are that meter's. A spec section may then name its own meter ("meter": "4/4" on a section of a 6/8 song). This
   file re-counts those sections' bars ON THE SAME PULSE, before the card is written (card-v2.mjs):
     - the pulse is the counted beat: a quarter in 4/4, 3/4 and 6/4, the big (dotted-quarter) beat in 6/8. A 4/4 bar
       on a 6/8 song's pulse is two 6/8 bars (Iris: the 4/4 riff and the 12/8 verse are one pulse; Songsterr);
     - a section's notes keep their beats (they are pulses); its bars become (bars x the song's beats a bar) / the
       section's, which must be whole; its bar lines are every <section's beats>-th pulse, each pulse timed inside its
       measured bar by straight division (the beat map measures downbeats only);
     - every note must start where the section's grid has a column: on an eighth of a 4/4, 3/4 or 6/4 beat, on a third
       of a 6/8 big beat (1bv / 1bf); else the section is refused (the chord sits between the new meter's eighths);
     - the track's meter is bar 1's; `meterChanges` lists each later bar whose meter differs (METER CHANGES,
       app/cards.js, checked by tools/meter-changes.mjs).
   A change of pulse (a 4/4 quarter that is not the 6/8 big beat) is not built: the meter-sections flag asks Jonathan.
   Not with a rhythm, an arpeggio, held rows, a sung pickup or a guitar part in v1 (each counts the song's one meter).

   remeter(S, secs) -> { refusals, secs, barTimes, top: { beatsPerBar, countSix }, meterChanges }
     S: the spec (beatsPerBar, countSix, barTimes, or a steady grid's anchor and feltBpm); secs: the model's sections (fromBar, bars, notes_ with beats, meter?).
   Pure: reads and writes no file. */
export const SITE_METERS = { '4/4': { beatsPerBar: 4, countSix: false }, '3/4': { beatsPerBar: 3, countSix: false },
  '6/4': { beatsPerBar: 6, countSix: false }, '6/8': { beatsPerBar: 2, countSix: true } };
export const meterNameOf = (m) => m.countSix ? '6/8' : `${m.beatsPerBar}/4`;
const r6 = (x) => Math.round(x * 1e6) / 1e6;

export function remeter(S, secs) {
  const refusals = [];
  const base = { beatsPerBar: S.beatsPerBar, countSix: !!S.countSix };
  const meterOf = (s) => s.meter == null ? base : SITE_METERS[s.meter];
  for (const s of secs) if (s.meter != null && !SITE_METERS[s.meter]) refusals.push(`Section "${s.label}": meter "${s.meter}" is not one the site counts (4/4, 3/4, 6/4 or 6/8).`);
  if (refusals.length) return { refusals };
  if (!secs.some(s => s.meter != null && meterNameOf(meterOf(s)) !== meterNameOf(base))) return { refusals, secs, barTimes: S.barTimes, top: base, meterChanges: null };
  /* the site needs a beat map on a mixed track (tools/meter-changes.mjs): a steady grid (anchor + feltBpm, no barTimes)
     is written out as one, its bars as the grid times them, up to the far edge of the last section */
  let bt = S.barTimes;
  if (!Array.isArray(bt) || bt.length < 2) {
    const felt = typeof S.feltBpm === 'string' ? Number(Function(`"use strict";return (${S.feltBpm});`)()) : Number(S.feltBpm || S.bpm);
    const end = secs[secs.length - 1].fromBar + secs[secs.length - 1].bars;
    if (!(felt > 0) || !Number.isFinite(Number(S.anchor))) return { refusals: ['A song in more than one meter needs a beat map (barTimes) or a steady grid (anchor and feltBpm): every bar is timed.'] };
    bt = Array.from({ length: end }, (_, i) => Number(S.anchor) + i * S.beatsPerBar * 60 / felt);
  }
  for (const k of ['rhythm', 'arpeggio', 'holdRows', 'pickupBeats', 'parts']) if (S[k] != null || secs.some(s => s.s ? s.s[k] != null : s[k] != null))
    refusals.push(`"${k}" with a section in another meter is not built yet (each counts the song's one meter): build this song in one meter, or leave "${k}" out.`);
  const b1 = base.beatsPerBar;
  const avg = (bt[bt.length - 1] - bt[0]) / (bt.length - 1);
  const edge = (i) => i < bt.length ? bt[i] : bt[bt.length - 1] + (i - bt.length + 1) * avg;   // song bar i+1's downbeat (0-based)
  const pulseAt = (p) => { const i = Math.floor(p / b1 + 1e-9), f = p / b1 - i; return edge(i) + f * (edge(i + 1) - edge(i)); };   // pulse p from bar 1
  const out = [], times = [], meters = [];
  const first = secs[0].fromBar;
  for (let b = 1; b < first; b++) { times.push(edge(b - 1)); meters.push(base); }   // bars before the first section, as measured
  let newBar = first, oldNext = first;
  for (const s of secs) {
    if (s.fromBar !== oldNext) { refusals.push(`Section "${s.label}" starts at bar ${s.fromBar}, not right after the section before it (bar ${oldNext}): a song in more than one meter needs its sections back to back.`); break; }
    oldNext = s.fromBar + s.bars;
    const m = meterOf(s), b2 = m.beatsPerBar, pulses = s.bars * b1;
    if (Math.abs(pulses / b2 - Math.round(pulses / b2)) > 1e-9) { refusals.push(`Section "${s.label}" (${meterNameOf(m)}): its ${s.bars} bar${s.bars === 1 ? '' : 's'} of ${meterNameOf(base)} are ${pulses} beats, not a whole number of ${meterNameOf(m)} bars (${b2} beats each): the section starts or ends inside a ${meterNameOf(m)} bar.`); continue; }
    const bars = Math.round(pulses / b2), p0 = (s.fromBar - 1) * b1;
    for (let k = 0; k < bars; k++) { times.push(pulseAt(p0 + k * b2)); meters.push(m); }
    const per = m.countSix ? 3 : 2;   // grid columns a beat (COUNT IN SIX)
    let at = 0;
    for (const n of s.notes_ || []) {
      if (Math.abs(at * per - Math.round(at * per)) > 1e-4) { refusals.push(`Section "${s.label}" (${meterNameOf(m)}): ${n.rest ? 'a rest' : n.name || n.note || 'a note'} starts at beat ${r6(at)}, between two ${m.countSix ? 'eighths of a 6/8 big beat' : 'eighths'}: the record's chords there do not sit on the ${meterNameOf(m)} grid.`); break; }
      at += n.beats;
    }
    out.push({ ...s, fromBar: newBar, bars, meter_: m });
    newBar += bars;
  }
  if (refusals.length) return { refusals };
  const lastOld = secs[secs.length - 1].fromBar + secs[secs.length - 1].bars;   // the old bar after the last section
  for (let i = lastOld - 1; i < bt.length; i++) { times.push(edge(i)); if (i < bt.length - 1) meters.push(base); }   // its far edge, then any measured bars after it
  const top = meters[0];
  const meterChanges = [];
  for (let b = 2; b <= meters.length; b++) {
    const a = meters[b - 2], c = meters[b - 1];
    if (a.beatsPerBar !== c.beatsPerBar || a.countSix !== c.countSix) meterChanges.push(c.countSix ? { bar: b, beatsPerBar: c.beatsPerBar, countSix: true } : { bar: b, beatsPerBar: c.beatsPerBar });
  }
  return { refusals, secs: out, barTimes: times.map(x => Math.round(x * 1000) / 1000), top, meterChanges: meterChanges.length ? meterChanges : null };
}
