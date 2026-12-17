/* tools/activity-build/site.mjs — reads what the activity writer needs from a site checkout (the one at --root).
   Nothing here writes. Every read is by pattern or by running the file in a vm sandbox, never by line number, so a
   checkout where other threads have added cards and pins reads the same way. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export const OPEN_MIDI = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
export const STRING_OF_NUMBER = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'e' };
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = (midi) => NOTE_NAMES[midi % 12];

export function siteReader(root) {
  const abs = (f) => path.join(root, f);
  const rd = (f) => fs.readFileSync(abs(f), 'utf8');
  const exists = (f) => fs.existsSync(abs(f));

  /* class-activities.js run as the site runs it: the array as data (vm, not text). */
  function activities(text) {
    const ctx = { window: {}, console: { log() {}, warn() {}, error() {} } };
    vm.createContext(ctx);
    vm.runInContext(text == null ? rd('class-activities.js') : text, ctx, { filename: 'class-activities.js' });
    return ctx.window.CLASS_ACTIVITIES || ctx.CLASS_ACTIVITIES;
  }

  /* guitar-diagrams.js's CHORD_DIAGRAMS: the site's one source for chord shapes. */
  function chordDiagrams() {
    const ctx = { window: {}, document: undefined, console: { log() {}, warn() {}, error() {} } };
    vm.createContext(ctx);
    vm.runInContext(rd('guitar-diagrams.js') + '\n;this.__CD = typeof CHORD_DIAGRAMS !== "undefined" ? CHORD_DIAGRAMS : null;', ctx, { filename: 'guitar-diagrams.js' });
    if (!ctx.__CD) throw new Error('guitar-diagrams.js: CHORD_DIAGRAMS was not found, so no chord name can be checked.');
    return ctx.__CD;
  }

  /* A chord's strum-board entry from CHORD_DIAGRAMS: frets low string to high, X strings left out, midi from the
     open strings. The same arithmetic checks.mjs 1d uses to recompute every chord's midi. */
  function strumChord(name, cd = chordDiagrams()) {
    const d = cd[name];
    if (!d || !Array.isArray(d.chord)) return null;
    if (d.position && d.position !== 0) return null;   // only open-position shapes: a moved shape's frets are relative
    const frets = [], midi = [];
    for (const [num, fret] of [...d.chord].sort((a, b) => b[0] - a[0])) {
      if (fret === 'x' || fret === 'X' || typeof fret !== 'number') continue;
      const s = STRING_OF_NUMBER[num];
      frets.push([s, fret]);
      midi.push(OPEN_MIDI[s] + fret);
    }
    return { frets, midi };
  }

  /* MODULE_MANIFEST's unit name for forUnit's comment ("Open Chords"). */
  function unitName(num) {
    const m = new RegExp(`\\{ num: ${num}, name: '((?:\\\\.|[^'\\\\])*)'`).exec(rd('config-main.js'));
    return m ? m[1].replace(/\\'/g, "'") : null;
  }

  /* The next free id: max-EVER-used + 1 over every `ca-N` named in class-activities.js (cards, RETIRED IDS note,
     comments) and in tools/checks.mjs (a pin there can reserve an id for a card still to land, as SONG_FILES did for
     ca-94), and never below the number the RETIRED IDS note names. The same rule as tools/song-build.mjs. The files
     in tools/checks/ are left out: they hold MADE-UP ids for their own stand-in cards (ca-98, ca-901, ca-9941…). */
  function nextId() {
    let max = 0;
    for (const f of ['class-activities.js', 'tools/checks.mjs']) if (exists(f)) for (const m of rd(f).replace(/the next new activity is `ca-\d+`/g, '').matchAll(/\bca-(\d+)\b/g)) max = Math.max(max, Number(m[1]));
    const note = /the next new activity is `ca-(\d+)`\./.exec(rd('class-activities.js'));
    const n = Math.max(max + 1, note ? Number(note[1]) : 0);
    return { id: `ca-${n}`, num: n, noteSays: note ? Number(note[1]) : null };
  }

  return { root, abs, rd, exists, activities, chordDiagrams, strumChord, unitName, nextId };
}
