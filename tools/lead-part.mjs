#!/usr/bin/env node
/* lead-part.mjs — a lead part written as text, one bar a line, read into card notes (solos, WORK-ORDER-solos.md S4;
   the play-along builder's spec takes the same files in S5). The fields it writes: LEAD TECHNIQUE in
   docs/class-activities-schema.md; the rules: tools/lead-tech.mjs.

     node tools/lead-part.mjs <part.txt> [--json <out.json>]   check it, count it, and write {fromBar, beatsPerBar, notes}

   The file:
     bpb 6                    beats a bar (first line that is not a comment)
     # a comment
     17 B15b1:3 B15pb1~:3     bar number, then the bar's notes in order; they add up to bpb (a tie may run past it)

   A note:  [h|p|/]<string><fret>[b<amt>|pb<amt>][r][~]:<beats>
     string   e B G D A E      fret   0-24
     b1       bend a whole step ("full"); b.5 / b0.5 half, b1.5, b2     pb1  pre-bend (struck already bent)
     r        release: the bend comes back down inside this note       ~    vibrato
     h p /    on the note ARRIVED at: hammer-on, pull-off, slide (no new pick)
     beats    a number or a fraction: 1, 0.5, 1.5, 1/3, 2/3, 0.25
   A rest:  r:<beats>
   Two or more strings struck together (a double stop, as Just Like Heaven's B14 over the open e; solos S5):
            e0+B14:0.5   the places joined by "+", top string first as the TAB shows them; no technique mark. Card
            data { frets: [['e', 0], ['B', 14]], note, midi: [64, 73], beats }: a root and its fifth is named as a
            power chord ("E5"), any other shape by its highest FRETTED pitch (the melody over open strings, as ca-90:
            B14 over the open e is "C#"; all open: the top pitch), and tools/lead-audit.py checks that pitch.
   A tie:   =[r][~]:<beats>   the note before keeps sounding (no new pick), this many beats longer; r / ~ add a
            release / vibrato to it. A tie may cross a bar line (the bar it starts in counts its beats).

   THE CARD'S WORDS (solos S5, 2026-12-17: the play-along builder's spec takes a part file as "parts": { "lead": file };
   tools/song-build/parts.mjs reads these lines; a part file without them still checks here). EN | ES, one line each:
     caption Lead · the solo | Punteo · el solo                    the part's caption (the Part switch's name stays the site's)
     directions Play the solo with the record. | Toca el solo con la grabación.
     @Solo 1 | Solo 1 · bends at the 15th fret | Solo 1 · bends en el traste 15
              the caption of the card's section with that label (the builder's sections: REPORT.md); a section the part
              plays in needs one, a section where it only rests gets "<label> · rest for N bars" / "descansa N compases"
   The bars are the CARD's bar numbers (bar 1 = the card's bar 1); bars before the first one written and after the last
   are rests.
   Exit 0 when the part is sound, 1 when a bar does not add up or a note breaks a rule. */
import { readFileSync, writeFileSync } from 'node:fs';
import { techProblems, techCounts } from './lead-tech.mjs';

const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TOK = /^(?:(r)|(=)(r?)(~?)|([hp/]?)([eBGDAE])(\d{1,2})(?:(pb|b)(\d*\.?\d+))?(r?)(~?)):(\d+(?:\.\d+)?(?:\/\d+)?)$/;
const num = s => s.includes('/') ? Number(s.split('/')[0]) / Number(s.split('/')[1]) : Number(s);

export const BEAT_GRID = 3360;   // beats are whole 1/3360ths of a beat: lcm of 32 and the tuplets 3, 5, 7
export function parseLeadPart(text) {
  const problems = [];
  let bpb = 0, fromBar = 0, lastBar = 0;
  const notes = [];
  const words = { caption: null, directions: null, sections: {} };
  /* "EN | ES" -> [en, es], or null when either side is empty */
  const pair = (str, at, what) => {
    const p = str.split('|').map(x => x.trim());
    if (p.length !== 2 || !p[0] || !p[1]) { problems.push(`${at}: ${what} is "<English> | <Spanish>"`); return null; }
    return p;
  };
  text.split('\n').forEach((raw, li) => {
    /* A comment: a line starting with #, or " # ..." after a bar's notes. A caption / directions / @section line keeps
       a # inside a word ("Do#", "F#"); " # ..." with a space on each side is a comment there too. */
    const t = raw.trim();
    const line = /^#/.test(t) ? '' : /^(caption|directions)\s|^@/.test(t) ? t.replace(/\s+#(\s.*)?$/, '') : t.replace(/\s#.*$/, '').trim();
    if (!line) return;
    const at = `line ${li + 1}`;
    if (/^bpb\s+\d+$/.test(line)) { bpb = Number(line.split(/\s+/)[1]); return; }
    const w = /^(caption|directions)\s+(.*)$/.exec(line);
    if (w) { if (words[w[1]]) problems.push(`${at}: a second "${w[1]}" line`); else words[w[1]] = pair(w[2], at, `"${w[1]}"`); return; }
    if (line.startsWith('@')) {
      const p = line.slice(1).split('|').map(x => x.trim());
      if (p.length !== 3 || p.some(x => !x)) { problems.push(`${at}: a section caption is "@<section label> | <English caption> | <Spanish caption>"`); return; }
      if (words.sections[p[0]]) problems.push(`${at}: a second caption for the section "${p[0]}"`);
      else words.sections[p[0]] = [p[1], p[2]];
      return;
    }
    if (!bpb) { problems.push(`${at}: the file starts with "bpb <beats a bar>"`); return; }
    const [b, ...toks] = line.split(/\s+/);
    const bar = Number(b);
    if (!Number.isInteger(bar) || bar < 1) { problems.push(`${at}: "${b}" is not a bar number`); return; }
    if (!fromBar) fromBar = bar;
    else if (bar !== lastBar + 1) problems.push(`${at}: bar ${bar} after bar ${lastBar}: bars run one after another`);
    lastBar = bar;
    let sum = 0;
    toks.forEach(tk => {
      const dy = /^((?:[eBGDAE]\d{1,2})(?:\+[eBGDAE]\d{1,2})+):(\d+(?:\.\d+)?(?:\/\d+)?)$/.exec(tk);
      if (dy) {
        const beats = num(dy[2]);
        if (!(beats > 0)) { problems.push(`${at}: "${tk}": beats must be more than 0`); return; }
        const frets = dy[1].split('+').map(x => [x[0], Number(x.slice(1))]);
        if (new Set(frets.map(f => f[0])).size !== frets.length) { problems.push(`${at}: "${tk}": a string named twice`); return; }
        const midi = frets.map(([st, f]) => OPEN[st] + f);
        const lo = Math.min(...midi), hi = Math.max(...midi);
        sum += beats;
        const fretted = midi.filter((x, i) => frets[i][1] > 0), mel = fretted.length ? Math.max(...fretted) : hi;
        notes.push({ frets, note: frets.length === 2 && hi - lo === 7 ? NAMES[lo % 12] + '5' : NAMES[mel % 12], midi, beats, bar });
        return;
      }
      const m = TOK.exec(tk);
      if (!m) { problems.push(`${at}: "${tk}" is not a note, a rest or a tie`); return; }
      const beats = num(m[12]);
      if (!(beats > 0)) { problems.push(`${at}: "${tk}": beats must be more than 0`); return; }
      sum += beats;
      if (m[1]) { notes.push({ rest: true, beats, bar }); return; }
      if (m[2]) {
        const p = notes[notes.length - 1];
        if (!p || p.rest) { problems.push(`${at}: "${tk}": a tie needs a note before it`); return; }
        p.beats += beats;
        if (m[3]) { if (!p.bend) problems.push(`${at}: "${tk}": a release needs a bend`); else p.release = true; }
        if (m[4]) p.vibrato = true;
        return;
      }
      const s = m[6], fret = Number(m[7]), midi = OPEN[s] + fret;
      const n = { string: s, fret, note: NAMES[midi % 12], midi, beats };
      if (m[5]) n.into = m[5] === '/' ? 'slide' : m[5];
      if (m[8]) { n.bend = Number(m[9]); if (m[8] === 'pb') n.prebend = true; }
      if (m[10]) n.release = true;
      if (m[11]) n.vibrato = true;
      n.bar = bar;
      notes.push(n);
    });
    if (Math.abs(sum - bpb) > 1e-6) problems.push(`${at}: bar ${bar} adds up to ${+sum.toFixed(4)} beats, not ${bpb}`);
  });
  /* Rests in a row become one; the bar a note starts in is kept out of the card notes. */
  const out = [];
  notes.forEach(n => { const p = out[out.length - 1]; if (n.rest && p && p.rest) p.beats += n.beats; else out.push({ ...n }); });
  out.forEach(n => delete n.bar);
  /* Beats on the 1/3360 grid (every tuplet of 2-8 and 1/32 of a beat), in FULL precision: 1/3 is 0.3333333333333333.
     A 9-digit rounding (0.333333333, S4) let a note's start drift 3e-9 early over a run of triplets, under the site's
     1e-9: a note on the downbeat counted in the bar before (playalong-loop, ca-93 Solo 2 part 2, 2026-12-18). */
  out.forEach(n => { const q = Math.round(n.beats * BEAT_GRID) / BEAT_GRID; if (Math.abs(n.beats - q) < 1e-9) n.beats = q; });
  techProblems(out).forEach(p => problems.push(p));
  return { bpb, fromBar, toBar: lastBar, notes: out, problems, words };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const file = args.find(a => !a.startsWith('--'));
  const j = args.indexOf('--json');
  if (!file) { console.log('usage: node tools/lead-part.mjs <part.txt> [--json <out.json>]'); process.exit(2); }
  const r = parseLeadPart(readFileSync(file, 'utf8'));
  const c = techCounts(r.notes);
  const played = r.notes.filter(n => !n.rest).length;
  console.log(`bars ${r.fromBar}-${r.toBar} (${r.bpb}/4): ${played} notes, ${c.short} shorter than a beat; bends ${c.bend} (pre-bends ${c.prebend}), releases ${c.release}, vibrato ${c.vibrato}, hammer-ons ${c.h}, pull-offs ${c.p}, slides ${c.slide}`);
  r.problems.forEach(p => console.log('✗ ' + p));
  if (j >= 0) writeFileSync(args[j + 1], JSON.stringify({ fromBar: r.fromBar, beatsPerBar: r.bpb, notes: r.notes }, null, 1));
  console.log(r.problems.length ? `✗ ${r.problems.length} problems` : '✓ the part adds up and follows the rules');
  process.exit(r.problems.length ? 1 : 0);
}
