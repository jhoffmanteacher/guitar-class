/* fv-clip/plan.mjs — the chord table, the plan (bars and beats in seconds), the made-up card and track, and the
   serve-time patches for tools/fv-clip.mjs. No browser, no ffmpeg: tools/fv-clip/selftest.mjs runs all of it.

   Everything is read from the checkout at run time (nothing copied):
     CHORD_DIAGRAMS    guitar-diagrams.js (the view shows finger numbers only for an EXACT library shape, so the
                       made-up card's frets are the library's own rows)
     the samples       audio/guitar-note-<midi>-<name>.mp3
     the lead-in       FV_DEFAULTS.leadInBars in fingerview-ui.js (the view plays that many bars before bar 1: the
                       count-in sits there) */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export const CARD_ID = 'ca-fvclip';
export const TRACK_ID = 'fv-clip';
export const AUDIO_PATH = 'audio/fv-clip-made-up.wav';   // answered by the tool's own server only; never a file
export const BPM_MIN = 40, BPM_MAX = 160, BPM_DEFAULT = 70;
export const STRUMS = ['whole', 'halves', 'quarters', 'eighths'];
export const BEATS_PER_BAR = 4;
export const TITLE_SEC = 2, HOLD_SEC = 1, PAD_SEC = 2;   // FV_VIDEO.titleSec / holdSec (read again from the page)

const STRING_NAMES = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'e' };
const OPEN_MIDI = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };

export class Refusal extends Error {}

/* CHORD_DIAGRAMS from guitar-diagrams.js, run in a sandbox (its Node entry point). */
export function chordLibrary(root) {
  const src = readFileSync(join(root, 'guitar-diagrams.js'), 'utf8');
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(src, sandbox, { filename: 'guitar-diagrams.js' });
  const lib = sandbox.module.exports.CHORD_DIAGRAMS;
  if (!lib || typeof lib !== 'object') throw new Error('fv-clip: guitar-diagrams.js has no CHORD_DIAGRAMS export: the file changed shape');
  return lib;
}

/* audio/guitar-note-<midi>-<name>.mp3, by MIDI number. */
export function sampleFiles(root) {
  const out = {};
  for (const f of readdirSync(join(root, 'audio'))) {
    const m = /^guitar-note-(\d+)-[a-z0-9]+\.mp3$/.exec(f);
    if (m) out[+m[1]] = join('audio', f);
  }
  return out;
}

/* The view's lead-in bars (FV_DEFAULTS.leadInBars). */
export function viewLeadInBars(root) {
  const src = readFileSync(join(root, 'fingerview-ui.js'), 'utf8');
  const m = /const FV_DEFAULTS = Object\.freeze\(\{[^}]*\bleadInBars:\s*(\d+)/.exec(src);
  if (!m) throw new Error('fv-clip: FV_DEFAULTS.leadInBars not found in fingerview-ui.js: the file changed shape');
  return +m[1];
}

/* Every library name and whether it can be used, with the reason when not. Usable: position 0, not a power chord, a
   finger on every fretted string, a sample for every sounding pitch. */
export function chordTable(lib, samples) {
  return Object.keys(lib).map((name) => {
    const d = lib[name], rows = Array.isArray(d.chord) ? d.chord : [];
    const why = [];
    if (d.position !== 0) why.push(`position ${d.position} (a barre or up-the-neck shape: not in version 1)`);
    if (/5$/.test(name)) why.push('a power chord (not in version 1)');
    const strings = [];
    for (const r of rows) {
      const [sn, fret, finger] = r;
      if (fret === 'x') continue;
      const f = Number(fret);
      if (f > 0 && !(Number(finger) >= 1 && Number(finger) <= 4)) why.push(`no finger on string ${sn}`);
      strings.push({ sn, s: STRING_NAMES[sn], f, finger: Number(finger) || 0, midi: OPEN_MIDI[sn] + f });
    }
    if (rows.length !== 6) why.push('not six strings in the library');
    strings.sort((a, b) => b.sn - a.sn);   // low E first
    const missing = strings.filter((x) => !samples[x.midi]).map((x) => x.midi);
    if (missing.length) why.push(`no sample for MIDI ${missing.join(', ')}`);
    return { name, position: d.position, strings, usable: !why.length, why: why.join('; ') };
  });
}
export function usableNames(table) { return table.filter((c) => c.usable).map((c) => c.name); }

/* "Em Am Em", "Em,Am,Em", "Em>Am>Em", "Em:2,Am:4" -> [{ name, bars }]. */
export function parseChords(text, barsDefault, table) {
  const list = String(text || '').split(/[\s,>]+/).map((x) => x.trim()).filter(Boolean);
  if (!list.length) throw new Refusal('fv-clip: --chords is empty (example: --chords "Em Am Em")');
  const byName = new Map(table.map((c) => [c.name, c]));
  return list.map((tok) => {
    const m = /^([^:]+)(?::(\d+))?$/.exec(tok);
    const name = m ? m[1] : tok, bars = m && m[2] ? +m[2] : barsDefault;
    const c = byName.get(name);
    if (!c) throw new Refusal(`fv-clip: "${name}" is not in CHORD_DIAGRAMS. Usable: ${usableNames(table).join(' ')}`);
    if (!c.usable) throw new Refusal(`fv-clip: "${name}" cannot be used: ${c.why}. Usable: ${usableNames(table).join(' ')}`);
    if (!(Number.isInteger(bars) && bars >= 1 && bars <= 32)) throw new Refusal(`fv-clip: bars for ${name} must be 1 to 32 (got ${m && m[2] ? m[2] : barsDefault})`);
    return { name, bars };
  });
}

/* The default title: "Em to Am and Back" (two chords back and forth), "Em to Am to Dm and Back" (back to the first),
   else "G to D", "Em to Am to Dm". Repeats of the same chord in a row count once. */
export function defaultTitle(names) {
  const seq = names.filter((n, i) => i === 0 || n !== names[i - 1]);
  if (seq.length === 1) return seq[0];
  const two = new Set(seq).size === 2 && seq.every((n, i) => n === seq[i % 2]);
  if (two) return `${seq[0]} to ${seq[1]}${seq.length > 2 ? ' and Back' : ''}`;
  if (seq.length > 2 && seq[seq.length - 1] === seq[0]) return seq.slice(0, -1).join(' to ') + ' and Back';
  return seq.join(' to ');
}

/* The plan: every time in seconds from the start of the audio file. Bar 1 beat 1 sits at leadIn bars (the count-in
   is the view's own lead-in). */
export function makePlan({ chords, loops, bpm, strum, leadIn, click, title }) {
  if (!(Number.isFinite(bpm) && bpm >= BPM_MIN && bpm <= BPM_MAX)) throw new Refusal(`fv-clip: --bpm must be ${BPM_MIN} to ${BPM_MAX} (got ${bpm})`);
  if (!STRUMS.includes(strum)) throw new Refusal(`fv-clip: --strum must be one of ${STRUMS.join(', ')} (got ${strum})`);
  if (!(Number.isInteger(loops) && loops >= 1 && loops <= 16)) throw new Refusal(`fv-clip: --loops must be 1 to 16 (got ${loops})`);
  const beat = 60 / bpm, bar = beat * BEATS_PER_BAR, anchor = leadIn * bar;
  const seq = [];
  for (let l = 0; l < loops; l++) for (const c of chords) seq.push({ ...c });
  let at = 0;
  const blocks = seq.map((c) => { const b = { name: c.name, bars: c.bars, fromBar: at, start: anchor + at * bar }; at += c.bars; return b; });
  const totalBars = at;
  const strumBeats = { whole: [[0, 'down']], halves: [[0, 'down'], [2, 'down']], quarters: [[0, 'down'], [1, 'down'], [2, 'down'], [3, 'down']],
    eighths: [0, 1, 2, 3].flatMap((b) => [[b, 'down'], [b + 0.5, 'up']]) }[strum];
  const strums = [];
  blocks.forEach((b) => { for (let k = 0; k < b.bars; k++) for (const [bt, dir] of strumBeats) strums.push({ t: b.start + k * bar + bt * beat, dir, name: b.name }); });
  const clicks = click ? Array.from({ length: leadIn * BEATS_PER_BAR }, (_, i) => ({ t: i * beat, accent: i % BEATS_PER_BAR === 0 })) : [];
  const songEnd = anchor + totalBars * bar;
  /* The title names the chords as given: --loops does not make "G D" a back-and-forth. */
  return {
    title: title || defaultTitle(chords.map((c) => c.name)), bpm, strum, loops, leadIn, beat, bar, anchor, totalBars, blocks, strums, clicks,
    chords: chords.map((c) => `${c.name}:${c.bars}`), audioSec: songEnd + PAD_SEC,
    /* The video: the title card, the lead-in and every bar (the view plays from leadIn bars before bar 1), the hold. */
    videoSec: TITLE_SEC + songEnd + HOLD_SEC,
    firstStrumInVideo: TITLE_SEC + anchor,
  };
}

/* The made-up card (view: 'card'), its frets and MIDI from the library rows, one note per bar. */
export function makeCard(plan, table) {
  const byName = new Map(table.map((c) => [c.name, c]));
  const notes = [];
  for (const b of plan.blocks) {
    const c = byName.get(b.name);
    for (let k = 0; k < b.bars; k++) notes.push({ frets: c.strings.map((x) => [x.s, x.f]), note: c.name, midi: c.strings.map((x) => x.midi), beats: BEATS_PER_BAR });
  }
  return {
    id: CARD_ID, view: 'card', optional: true,
    title: plan.title, title_es: plan.titleEs || plan.title,
    intro: 'Made-up card for tools/fv-clip.mjs (served in memory only).', intro_es: 'Tarjeta inventada para tools/fv-clip.mjs.',
    card: {
      track: TRACK_ID, chordGrid: true,
      caption: plan.title, caption_es: plan.titleEs || plan.title,
      directions: 'Made up.', directions_es: 'Inventada.',
      sections: [{ label: 'Chords', label_es: 'Acordes', fromBar: 1, bars: plan.totalBars, notes }],
    },
  };
}
export function makeTrack(plan) {
  return { src: AUDIO_PATH, trackBpm: plan.bpm, feltBpm: plan.bpm, beatsPerBar: BEATS_PER_BAR, anchor: plan.anchor, durationSec: Math.ceil(plan.audioSec) };
}

/* THE SERVE-TIME PATCHES: one statement appended to each file's own text, after a string anchor that must occur
   exactly once (a file that changed shape fails loudly, never a silent half-patch). */
const ANCHORS = { 'class-activities.js': 'window.CLASS_ACTIVITIES = [', 'app/snippets.js': 'const SNIPPET_TRACKS = {' };
function once(text, anchor, file) {
  const n = text.split(anchor).length - 1;
  if (n !== 1) throw new Error(`fv-clip: the serve-time patch expects "${anchor}" once in ${file}, found ${n}: the file changed shape`);
}
export function patchActivities(text, card) {
  once(text, ANCHORS['class-activities.js'], 'class-activities.js');
  if (text.includes(`'${CARD_ID}'`) || text.includes(`"${CARD_ID}"`)) throw new Error(`fv-clip: class-activities.js already names ${CARD_ID}`);
  return `${text}\n;/* tools/fv-clip.mjs: served in memory only */ window.CLASS_ACTIVITIES.push(${JSON.stringify(card)});\n`;
}
export function patchSnippets(text, track) {
  once(text, ANCHORS['app/snippets.js'], 'app/snippets.js');
  if (text.includes(`'${TRACK_ID}'`)) throw new Error(`fv-clip: app/snippets.js already names ${TRACK_ID}`);
  return `${text}\n;/* tools/fv-clip.mjs: served in memory only */ SNIPPET_TRACKS[${JSON.stringify(TRACK_ID)}] = ${JSON.stringify(track)};\n`;
}
export const PATCHED_FILES = Object.keys(ANCHORS);
