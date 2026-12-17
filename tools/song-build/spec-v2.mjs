/* tools/song-build/spec-v2.mjs — SPEC VERSION 2 of tools/new-playalong.mjs (2026-12-17, work order "play-along
   builder", Part 1): the model (every section's notes, every shape) and the validator that runs before anything is
   written. The fields are listed in new-playalong.mjs's header ("SPEC VERSION 2"); this file is the code.

   model(S, fb, ctx) -> { refusals: [sentence, ...], m }   (fb: tools/song-build/shapes.mjs's fretboard)
   ctx.partTexts: { lead: <text>, advanced: <text> }, the files "parts" names, read by the caller (card-v2.mjs). Without
   it the parts are checked for their shape only (prepare's Fretboard Animation count). m.parts: { <name>: partView() }.
   Every refusal is one plain sentence; the caller prints them all and writes nothing. m is null when anything was
   refused. Nothing here reads or writes a file. */

import { partView, PART_NAMES } from './parts.mjs';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const num = (x) => typeof x === 'number' && isFinite(x);

/* "Am", "Am:2", "-", "-:1.5" -> { name | rest, beats|null }. "^Am" (fix round 5): the same chord struck again, a new
   note even right after Am (his chart names it twice in a row, and the sheet lights a name only where a note starts). */
function parseTok(t) {
  const m = /^(\^?)([^:\s^]+)(?::(\d+(?:\.\d+)?|\.\d+))?$/.exec(t);
  if (!m || (m[1] && m[2] === '-')) return null;
  const beats = m[3] == null ? null : Number(m[3]);
  return m[2] === '-' ? { rest: true, beats } : { name: m[2], beats, ...(m[1] ? { restrike: true } : {}) };
}
/* One bar of the chart: its tokens with beats. Tokens without ":beats" share what is left of the bar evenly. */
export function parseBar(str, bpb) {
  const toks = String(str).trim().split(/\s+/).filter(Boolean).map(parseTok);
  if (!toks.length || toks.some(t => !t)) return null;
  const fixed = toks.filter(t => t.beats != null).reduce((a, t) => a + t.beats, 0), free = toks.filter(t => t.beats == null).length;
  const each = free ? (bpb - fixed) / free : 0;
  return toks.map(t => ({ ...t, beats: t.beats == null ? each : t.beats }));
}
/* A rhythm: "-1 x.5 -1.5 x.5 -.5" (x = the chord sounds, - = a rest, then its beats). */
export function parseRhythm(str) {
  const out = [];
  for (const t of String(str).trim().split(/[\s,]+/).filter(Boolean)) {
    const m = /^([x-])(\d+(?:\.\d+)?|\.\d+)$/.exec(t);
    if (!m) return null;
    out.push({ hit: m[1] === 'x', beats: Number(m[2]) });
  }
  return out.length ? out : null;
}
/* A custom shape: frets "x x 7 6 5 x" and fingers "- - 3 2 1 -", six places low E to high e. */
function parseCustom(name, def, fb, refuse) {
  const STR = fb.STR;
  if (!def || typeof def.frets !== 'string') { refuse(`customShapes "${name}" has no "frets" (six places, low E to high e, like "x x 7 6 5 x").`); return null; }
  const fr = def.frets.trim().split(/\s+/);
  if (fr.length !== 6 || fr.some(x => !/^(x|\d{1,2})$/.test(x))) { refuse(`customShapes "${name}": "${def.frets}" is not six places low E to high e, each a fret number or x.`); return null; }
  let fi = null;
  if (def.fingers != null) {
    fi = String(def.fingers).trim().split(/\s+/);
    if (fi.length !== 6 || fi.some(x => !/^(-|[1-4])$/.test(x))) { refuse(`customShapes "${name}": fingers "${def.fingers}" is not six places, each 1 to 4 or -.`); return null; }
  }
  const frets = [], fingers = [];
  let bad = false;
  fr.forEach((x, i) => {
    const f = fi ? fi[i] : '-';
    if (x === 'x') { if (f !== '-') { refuse(`customShapes "${name}": the ${STR[i]} string is muted (x) but has finger ${f}; a muted string takes "-".`); bad = true; } return; }
    const n = Number(x);
    if (n === 0 && f !== '-') { refuse(`customShapes "${name}": the ${STR[i]} string is open (0) but has finger ${f}; an open string takes "-".`); bad = true; }
    if (n > 0 && fi && f === '-') { refuse(`customShapes "${name}": the ${STR[i]} string is fretted at ${n} with no finger; give 1 to 4, or leave "fingers" out for the whole shape.`); bad = true; }
    frets.push([STR[i], n]);
    if (n > 0 && f !== '-') fingers.push([STR[i], Number(f)]);
  });
  if (bad) return null;
  if (!frets.length) { refuse(`customShapes "${name}" plays no string.`); return null; }
  if (frets.some(([, f]) => f > 0) && Math.max(...frets.map(([, f]) => f)) > 12) { refuse(`customShapes "${name}" goes above fret 12.`); return null; }
  const shape = fb.mk(frets, name);
  if (fingers.length) shape.fingers = fingers;
  shape.custom = true;
  return shape;
}

export function model(S, fb, ctx = {}) {
  const refusals = [];
  const refuse = (m) => refusals.push(m);
  const bpb = S.beatsPerBar;
  const versions = S.versions || 'both';
  if (!['both', 'power', 'full'].includes(versions)) refuse(`"versions" is "${versions}"; it is both, power or full.`);
  /* the site's four meters (playalong-loop.mjs METERS): 4/4, 3/4, 6/4 = beatsPerBar 4, 3, 6; 6/8 = beatsPerBar 2 +
     countSix (luna, ella, arsenal-efectivo, perdon-mama; draft.mjs SIX_EIGHT, fix round 5) */
  if (!(S.countSix ? bpb === 2 : [3, 4, 6].includes(bpb))) refuse(`"beatsPerBar" ${bpb}${S.countSix ? ' with "countSix"' : ''} is no meter the site counts: 4/4, 3/4 or 6/4 (beatsPerBar 4, 3 or 6), or 6/8 (beatsPerBar 2 and "countSix": true).`);
  /* 6/8 (fix round 5, R3-1): every chord, rest and note starts on an eighth, a third of a big beat (1bv) */
  const offEighth = (x) => Math.abs(x * 3 - Math.round(x * 3)) > 1e-4;
  if (S.oneFile !== true) refuse('A spec-v2 song is ONE file (Jonathan, 2026-12-17: no slow file for a new song): set "oneFile": true.');
  if (!['en', 'es'].includes(S.songLang)) refuse('"songLang" is the song\'s language for the Songs page\'s buttons: "en" or "es".');
  if (!Array.isArray(S.sections) || !S.sections.length) { refuse('The spec has no sections.'); return { refusals, m: null }; }
  /* THE PARTS (solos S5): a guitar part comes in as "parts", a part file each, never as card data */
  if (S.otherViews != null) refuse('"otherViews" is not a spec field: a guitar part goes in "parts": { "lead": "<part file>", "advanced": "<part file>" } (tools/lead-part.mjs\'s format), and the Lyrics view comes from "lyricsSheet".');
  if (S.parts != null) {
    if (typeof S.parts !== 'object' || Array.isArray(S.parts) || !Object.keys(S.parts).length) refuse('"parts" is { "lead": "<part file>", "advanced": "<part file>" } (one or both).');
    else for (const [k, v] of Object.entries(S.parts)) {
      if (!PART_NAMES.includes(k)) refuse(`"parts" has "${k}": a part is "lead" or "advanced" (THE PARTS, app/cards-views.js).`);
      else if (typeof v !== 'string' || !v.trim()) refuse(`"parts.${k}" is the part file's path (tools/lead-part.mjs's format).`);
      else if (ctx.partTexts && typeof ctx.partTexts[k] !== 'string') refuse(`"parts.${k}": the part file ${v} could not be read.`);
    }
  }

  /* custom shapes first: a broken one is refused once, whatever uses it */
  const CUSTOM = {};
  for (const [n, d] of Object.entries(S.customShapes || {})) { const sh = parseCustom(n, d, fb, refuse); if (sh) CUSTOM[n] = sh; }

  /* sections: back to back, none inside another */
  const secs = S.sections.map((s, i) => ({ ...s, i }));
  for (const s of secs) if (!(Number.isInteger(s.fromBar) && s.fromBar >= 1 && Number.isInteger(s.bars) && s.bars >= 1)) refuse(`Section "${s.label}": fromBar and bars must be whole numbers from 1.`);
  for (let i = 1; i < secs.length; i++) {
    const a = secs[i - 1], b = secs[i], aEnd = a.fromBar + a.bars - 1;
    if (b.fromBar <= aEnd) refuse(`Section "${b.label}" starts at bar ${b.fromBar}, inside "${a.label}" (bars ${a.fromBar}-${aEnd}): sections may not overlap.`);
    else if (b.fromBar !== aEnd + 1) refuse(`Section "${b.label}" starts at bar ${b.fromBar}, but "${a.label}" ends at bar ${aEnd}: sections are back to back (${b.fromBar - 1 === aEnd + 1 ? `bar ${aEnd + 1} belongs` : `bars ${aEnd + 1}-${b.fromBar - 1} belong`} to no section).`);
  }
  const lastBar = secs[secs.length - 1].fromBar + secs[secs.length - 1].bars - 1;

  /* the beat map */
  if (!num(S.anchor)) refuse('"anchor" is not a number.');
  if (S.barTimes != null) {
    const bt = S.barTimes;
    if (!Array.isArray(bt) || bt.some(x => !num(x))) refuse('"barTimes" is not a list of seconds.');
    else {
      if (Math.abs(bt[0] - S.anchor) > 0.0005) refuse(`barTimes[0] is ${bt[0]} but the anchor is ${S.anchor}: barTimes are the song bars from bar 1, so the first is the anchor.`);
      for (let i = 1; i < bt.length; i++) if (!(bt[i] > bt[i - 1])) { refuse(`barTimes goes back at entry ${i} (${bt[i - 1]} then ${bt[i]}).`); break; }
      if (bt.length < lastBar + 1) refuse(`barTimes has ${bt.length} bar lines, but the song runs to bar ${lastBar}: it needs ${lastBar + 1} (each bar's downbeat and the far edge of the last bar).`);
      if (num(S.durationSec) && bt[bt.length - 1] > S.durationSec) refuse(`barTimes ends at ${bt[bt.length - 1]} s, past the file's ${S.durationSec} s.`);
    }
  }
  if ((S.pickupBeats != null) !== (S.pickupAt != null)) refuse('"pickupBeats" and "pickupAt" go together (A SUNG PICKUP, app/cards.js).');
  if (S.pickupBeats != null && !(Number.isInteger(S.pickupBeats) && S.pickupBeats >= 1 && S.pickupBeats < bpb * 2)) refuse(`"pickupBeats" is ${S.pickupBeats}: a whole number of beats, 1 to ${bpb * 2 - 1}.`);
  if (S.pickupAt != null && !(num(S.pickupAt) && S.pickupAt >= 0 && num(S.anchor) && S.pickupAt < S.anchor)) refuse(`"pickupAt" (${S.pickupAt}) must be a time before the anchor (${S.anchor}).`);

  /* the bars of each section */
  const loop = (S.loop || []).map(String);
  const loopFrom = S.loopFrom || 1;
  const rhythmOf = (s) => s.rhythm != null ? s.rhythm : S.rhythm;
  const arpOf = (s) => s.arpeggio != null ? s.arpeggio : S.arpeggio;
  for (const s of secs) {
    const src = s.chart ? s.chart.map(String) : loop;
    s.barStrs = [];
    if (!src.length) { refuse(`Section "${s.label}" has no chart and the spec no loop.`); continue; }
    if (s.chart && s.chart.length !== s.bars) refuse(`Section "${s.label}": its chart has ${s.chart.length} bars, the section ${s.bars}.`);
    for (let b = s.fromBar; b < s.fromBar + s.bars; b++) {
      const lf = s.loopFrom || loopFrom;   // a section's own loopFrom: where the loop starts again after a chorus
      const i = s.chart ? b - s.fromBar : (((b - lf) % src.length) + src.length) % src.length;
      if (i < src.length) s.barStrs.push({ bar: b, str: src[i] });
    }
    const rh = rhythmOf(s), arp = arpOf(s);
    if (rh != null) {
      s.rhythm_ = parseRhythm(rh);
      if (!s.rhythm_) refuse(`Section "${s.label}": rhythm "${rh}" is not a list like "-1 x.5 -1.5 x.5 -.5" (x = the chord sounds, - = a rest, then its beats).`);
      else { const t = r6(s.rhythm_.reduce((a, x) => a + x.beats, 0)); if (t !== bpb) refuse(`Section "${s.label}": rhythm "${rh}" adds up to ${t} beats, not ${bpb}.`); }
    }
    if (arp != null) {
      const steps = Array.isArray(arp) ? arp.map(String) : String(arp).trim().split(/\s+/);
      s.arp_ = steps;
      if (rh != null) refuse(`Section "${s.label}" has both a rhythm and an arpeggio: pick one.`);
      if (steps.some(x => x !== 'bass' && !fb.STR.includes(x))) refuse(`Section "${s.label}": arpeggio "${steps.join(' ')}" names a string that is not bass, E, A, D, G, B or e.`);
      /* R4-4 (fix round 6): a 6/8 bar (2 big beats) splits into whole eighths a note (2, 3 or 6 notes), written as
         exact thirds; the thousandths test would refuse 6 notes (1/3 of a big beat each) */
      const splits = S.countSix ? Number.isInteger(r6(bpb * 3 / steps.length)) : Number.isInteger(r6(bpb / steps.length) * 1000);
      if (!steps.length || !splits) refuse(`Section "${s.label}": an arpeggio of ${steps.length} notes does not split a ${bpb}-beat bar.`);
    }
    const hold = s.holdRows != null ? s.holdRows : S.holdRows;
    if (hold && !s.arp_) refuse(`Section "${s.label}": holdRows is for an arpeggio picked from a held shape; this section has no arpeggio.`);
    s.hold_ = !!hold;
  }

  /* every bar: its tokens add up to the bar */
  for (const s of secs) {
    s.bars_ = [];
    for (const { bar, str } of s.barStrs) {
      const toks = parseBar(str, bpb);
      if (!toks) { refuse(`Section "${s.label}", bar ${bar}: "${str}" is not chords like "Am", "Am G" or "Am:3 G:1".`); continue; }
      if (s.rhythm_ || s.arp_) { s.bars_.push({ bar, toks }); continue; }   // there the chart gives only the order
      const t = r6(toks.reduce((a, x) => a + x.beats, 0));
      if (t !== bpb || toks.some(x => !(x.beats > 0))) refuse(`Section "${s.label}", bar ${bar}: "${str}" adds up to ${t} beats, not ${bpb}.`);
      s.bars_.push({ bar, toks });
    }
  }

  /* the chord names and their shapes */
  const names = [...new Set(secs.flatMap(s => s.bars_.flatMap(b => b.toks.filter(t => !t.rest).map(t => t.name))))];
  const fullNames = [], noShape = [];
  for (const n of names) {
    if (CUSTOM[n]) continue;
    if (S.customOnly) { noShape.push(n); continue; }
    if (versions === 'power') continue;
    const c = fb.parseChord(n);
    if (fb.OPEN_SHAPES[n] || (S.shapes && S.shapes[n]) || (c && c.q !== '5')) fullNames.push(n);
    else noShape.push(n);
  }
  for (const n of noShape) refuse(`The chart has "${n}" but no shape for it${S.customOnly ? ' in customShapes (this song takes its shapes from his tab only)' : ''}: give it in "customShapes" from Jonathan's tab, or ask him (never invent a shape).`);
  if (versions !== 'full') for (const n of names) { const c = fb.parseChord(n); if (!c) refuse(`"${n}" has no power chord here: set "versions": "full", or name a plain chord (C#m, not C#m7).`); }
  for (const n of Object.keys(CUSTOM)) if (!names.includes(n)) refuse(`customShapes "${n}" is no chord of the chart.`);
  if (refusals.length) return { refusals, m: null };

  let fullPos = {}, powPos = {};
  const dieTo = (m) => { throw new Error(m); };
  try {
    fullPos = versions === 'power' ? {} : fb.choosePositions(fullNames, S.shapes || {}, true);
    powPos = versions === 'full' ? {} : fb.choosePositions(names, S.powerShapes || {}, false);
  } catch (e) { refuse(e.message); return { refusals, m: null }; }
  void dieTo;
  const FULL = Object.fromEntries(names.filter(n => versions !== 'power').map(n => [n, CUSTOM[n] || fb.fullShape(n, fullPos[n])]));
  const POWER = Object.fromEntries(Object.entries(powPos).map(([n, w]) => [n, fb.powerShape(n, w)]));
  const base = (n) => versions === 'power' ? POWER[n] : FULL[n];

  /* the notes */
  const pcName = (midi) => NOTE_NAMES[midi % 12];
  for (const s of secs) {
    const notes = [];
    const rows = [];
    const pushRest = (beats) => { const l = notes[notes.length - 1]; if (l && l.rest) l.beats = r6(l.beats + beats); else notes.push({ rest: true, beats }); };
    for (const { bar, toks } of s.bars_) {
      const chords = toks.filter(t => !t.rest);
      if (s.arp_) {
        if (toks.length !== 1 || toks[0].rest) { refuse(`Section "${s.label}", bar ${bar}: an arpeggio bar is ONE chord.`); continue; }
        const sh = base(toks[0].name), step = r6(bpb / s.arp_.length);
        const played = sh.frets.slice().sort((a, b) => fb.STR.indexOf(a[0]) - fb.STR.indexOf(b[0]));
        for (const [k, st] of s.arp_.entries()) {
          const at = st === 'bass' ? played[0] : played.find(p => p[0] === st);
          if (!at) { refuse(`Section "${s.label}", bar ${bar}: the arpeggio picks the ${st} string, which the ${toks[0].name} shape (${sh.frets.map(([x, f]) => x + f).join(' ')}) does not play.`); break; }
          const midi = fb.OPEN[at[0]] + at[1];
          const fg = (sh.fingers || []).find(p => p[0] === at[0]);
          notes.push(Object.assign({ string: at[0], fret: at[1], note: pcName(midi), midi, beats: k === s.arp_.length - 1 ? r6(bpb - step * k) : step }, fg ? { finger: fg[1] } : {}, { _chord: toks[0].name }));
        }
        continue;
      }
      if (s.rhythm_) {
        const hits = s.rhythm_.filter(x => x.hit).length;
        if (toks.some(t => t.rest)) { refuse(`Section "${s.label}", bar ${bar}: with a rhythm, a bar names chords only (the rhythm has the rests).`); continue; }
        if (!chords.length || hits % chords.length) { refuse(`Section "${s.label}", bar ${bar}: "${toks.map(t => t.name).join(' ')}" is ${chords.length} chords for the rhythm's ${hits} hits: each chord takes the same number of hits.`); continue; }
        const per = hits / chords.length;
        let h = 0;
        for (const x of s.rhythm_) {
          if (!x.hit) { pushRest(x.beats); continue; }
          notes.push({ name: chords[Math.floor(h / per)].name, beats: x.beats, stab: true });
          h++;
        }
        continue;
      }
      for (const t of toks) {
        if (t.rest) { pushRest(t.beats); continue; }
        const l = notes[notes.length - 1];
        if (l && !l.rest && !l.stab && !t.restrike && l.name === t.name) l.beats = r6(l.beats + t.beats); else notes.push({ name: t.name, beats: t.beats });
      }
    }
    if (s.hold_) {
      let run = null;
      for (const n of notes) { if (run && run.chord === n._chord) run.n++; else { run = { chord: n._chord, n: 1 }; rows.push(run); } }
    }
    s.notes_ = notes;
    s.rows_ = s.hold_ ? rows.map(r => r.n) : null;
    const total = r6(notes.reduce((a, n) => a + n.beats, 0));
    if (total !== s.bars * bpb) refuse(`Section "${s.label}": its notes add up to ${total} beats, not ${s.bars} bars x ${bpb}.`);
    if (S.countSix) {
      let at = 0;
      for (const n of notes) { if (offEighth(at)) { refuse(`Section "${s.label}": a ${n.rest ? 'rest' : n.name || n.note} starts at big beat ${r6(at)} of the section, between two eighth notes: a 6/8 card's chords start on an eighth (a third of a big beat; 1bv).`); break; } at += n.beats; }
    }
  }
  /* the parts: each read against the card's sections (tools/song-build/parts.mjs) */
  const parts = {};
  if (S.parts && ctx.partTexts && !refusals.length) for (const k of PART_NAMES.filter(x => x in S.parts)) {
    const r = partView(k, ctx.partTexts[k], { bpb, secs });
    r.refusals.forEach(refuse);
    parts[k] = r;
  }
  if (refusals.length) return { refusals, m: null };
  return { refusals, m: { parts, secs, names, FULL, POWER, fullPos, powPos, versions, base, lastBar, loop, CUSTOM, arpeggio: secs.some(s => s.arp_), rhythm: secs.some(s => s.rhythm_) } };
}
