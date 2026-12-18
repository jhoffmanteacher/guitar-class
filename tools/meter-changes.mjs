/* meter-changes.mjs — a track's meter by bar, for the checks and tools (2026-12-18).

   METER CHANGES (app/cards.js, trackMeterAt): a SNIPPET_TRACKS entry may carry
   `meterChanges: [{ bar, beatsPerBar, countSix?, feltBpm? }]`; from song bar `bar` on, bars count in that meter until
   the next change. The track's own beatsPerBar / countSix / feltBpm are the meter from bar 1. This is the same rule as
   the site's, written again for Node (the site's copy is the one that runs; 1ak's break-it proves the two agree on the
   proof card, tools/meter-change-proof.mjs).

   meterProblems(tr) lists what is wrong with a track's list (empty when it is fine or absent):
     - not a list; an entry that is not { bar, beatsPerBar } with a whole bar after 1, in rising order;
     - a meter the site does not count: 4/4, 3/4, 6/4 (beatsPerBar 4, 3, 6) or 6/8 (beatsPerBar 2 + countSix);
     - a change that names the meter already playing (no change);
     - a track with changes and no barTimes (every bar's length then comes from its own downbeats, never from
       beatsPerBar x feltBpm), or a change past the last measured bar. */
export const SITE_METERS = [[4, false], [3, false], [6, false], [2, true]];
export const meterName = (m) => m.countSix ? '6/8' : `${m.beatsPerBar}/4`;
export function meterAt(tr, bar) {
  let m = { beatsPerBar: tr && tr.beatsPerBar > 0 ? tr.beatsPerBar : 4, countSix: !!(tr && tr.countSix), feltBpm: tr && tr.feltBpm };
  for (const c of (tr && Array.isArray(tr.meterChanges) ? tr.meterChanges : []))
    if (c && bar >= c.bar) m = { beatsPerBar: c.beatsPerBar > 0 ? c.beatsPerBar : 4, countSix: !!c.countSix, feltBpm: c.feltBpm > 0 ? c.feltBpm : tr.feltBpm };
  return m;
}
export const isMixed = (tr) => !!(tr && Array.isArray(tr.meterChanges) && tr.meterChanges.length);
const siteMeter = (bpb, six) => SITE_METERS.some(([b, s]) => b === bpb && s === !!six);
export function meterProblems(tr) {
  const out = [];
  if (!tr || tr.meterChanges === undefined) return out;
  const ch = tr.meterChanges;
  if (!Array.isArray(ch) || !ch.length) return ['meterChanges is not a list of changes (leave it out for a song in one meter)'];
  let last = 1;
  ch.forEach((c, i) => {
    const at = `meterChanges[${i}]`;
    if (!c || typeof c !== 'object') { out.push(`${at} is not { bar, beatsPerBar }`); return; }
    const extra = Object.keys(c).filter(k => !['bar', 'beatsPerBar', 'countSix', 'feltBpm'].includes(k));
    if (extra.length) out.push(`${at} has ${extra.join(', ')}: a change is { bar, beatsPerBar, countSix?, feltBpm? }`);
    if (!Number.isInteger(c.bar) || c.bar <= last) out.push(`${at}.bar ${JSON.stringify(c.bar)} is not a whole bar after ${last}: changes go in rising order, after bar 1 (bar 1's meter is the track's own)`);
    else last = c.bar;
    if (!siteMeter(c.beatsPerBar, c.countSix)) out.push(`${at}: beatsPerBar ${JSON.stringify(c.beatsPerBar)}${c.countSix ? ' with countSix' : ''} is no meter the site counts (4/4, 3/4, 6/4 = 4, 3, 6; 6/8 = 2 with countSix: true)`);
    if (c.countSix !== undefined && c.countSix !== true) out.push(`${at}.countSix: true or left out`);
    if (c.feltBpm !== undefined && !(Number(c.feltBpm) > 0)) out.push(`${at}.feltBpm ${JSON.stringify(c.feltBpm)} is not a tempo`);
    if (Number.isInteger(c.bar)) {
      const was = meterAt(tr, c.bar - 1);
      if (was.beatsPerBar === c.beatsPerBar && was.countSix === !!c.countSix) out.push(`${at}: bar ${c.bar} is already ${meterName(was)} — not a change`);
    }
  });
  if (!(Array.isArray(tr.barTimes) && tr.barTimes.length > 1)) out.push('meterChanges needs barTimes: a track that changes meter is timed bar by bar from its own downbeats');
  else { const lastBar = tr.barTimes.length - 1; ch.forEach((c, i) => { if (c && Number.isInteger(c.bar) && c.bar > lastBar) out.push(`meterChanges[${i}].bar ${c.bar} is past the last measured bar (${lastBar})`); }); }
  return out;
}
/* The bars from..to (song bars, inclusive) are all one meter? Returns the bar where another starts, or 0. */
export function meterBreakIn(tr, from, to) {
  if (!isMixed(tr)) return 0;
  const m0 = meterAt(tr, from);
  for (const c of tr.meterChanges) if (c && c.bar > from && c.bar <= to) {
    const m = meterAt(tr, c.bar);
    if (m.beatsPerBar !== m0.beatsPerBar || m.countSix !== m0.countSix) return c.bar;
  }
  return 0;
}
