#!/usr/bin/env node
/* quick-song-listen-sim.mjs — the quick song page's chord placing (teacher-quicksong-listen.js, quick songs stage 3,
   2026-12-10), RUN in Node on sound this tool SYNTHESIZES itself: no files, no ffmpeg, a few seconds. checks.mjs 1en
   runs it and pins the case count (QUICK_SONG_LISTEN_SIM_PIN).

     node tools/quick-song-listen-sim.mjs            every case; the last line is "quick-song-listen-sim: N cases, M failed"
     node tools/quick-song-listen-sim.mjs --breaks   also broken copies of the listening code (each must turn a case red)

   The code is the page's own file run in a bare vm (its maths is pure: arrays in, arrays out). The sound: guitar-like
   strummed chords (each note a fundamental and four harmonics, a strum of staggered attacks every beat, a decay), a
   bass note, white noise 30 dB down, a silent lead-in where a case asks; the chord voicings are written out here
   (VOICING), not taken from the code under test. The truth is the synthesis's own chord starts.

   WHAT IS PROVED: chord names to notes (major, minor, 7ths, sus, dim, aug, add, power, slash bass; 2,000 generated
   names QS_CHORD_RE takes never throw and give a unit template); a right chart is placed (each chord within 0.5 s of
   its start), with a confidence over TQL_MIN_CONF, on even and uneven chord lengths, after a silent lead-in (the first
   chord not pulled to 0), at 32, 44.1 and 48 kHz and in stereo; repeats in a row get their own starts, shared evenly,
   strictly increasing; the times obey quickSongCheck's rules (one per chord name, never going back, inside the
   recording); a WRONG chart (another song's chords, the same chords shuffled, one chord on another chord) is refused
   (confidence under TQL_MIN_CONF); a chart missing its intro is still placed; a chart with more chords than the
   recording has room for, silence, no chords: no times, no throw; the features in pieces equal the features in one
   run; the page's features job on a 6-minute 44.1 kHz stereo recording works in pieces of about TQS_LISTEN_MS (review 3,
   R3-2: each piece at most 20 ms of WORK, its samples and FFT frames at a slow computer's cost, so a busy computer
   cannot fail it; review 5, N5-4. The wall clock's pieces are printed, not a case); the same input gives the same answer; SHORTHAND (review 3, R3-1): a chart that says it leaves chords out ("x2",
   "Repeat chorus", "(bis)", a part with no chord line, a verse without its chords) is found with its line, and 18 charts
   that write every chord out are not (sung words like "Repeat after me" included); the page's times (tqsListenClamp,
   review 3, N1) are strictly increasing, a hundredth apart, inside the recording's stated length, a placement that
   already is left as it is, and none when the length has no room; how close (review 3, R3-5): on chords that start on
   the 0.25 s grid a right placement is exact (mean error and bias at most 0.1 s), the first chord at 0 when the
   recording starts with it, and quick changes (0.5 and 0.75 s a chord) placed; a 6-minute recording's time in Node
   (printed). THE FREE GUESS (2026-12-10, tqlGuess: no chart given): three known progressions come back in order, each
   chord within 0.5 s; silence gives none and a silent lead-in none in it; chords hold (2 s a hair nearer another chord
   stay put); a half-second blip goes; the guess written over the words (tqlChordsOverWords, the lead's join.py rule,
   character by character) and alone (tqlChordsOnly, 4 a row, a blank line where the music stops), read back by the
   sheet's own line rules. */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'teacher-quicksong-listen.js';

/* ── the synthesizer (shared with tools/quick-song-console-sim.mjs and tools/quick-song-console-shots.mjs) ── */
/* MIDI notes of each chord as a guitar plays it (low to high). Written out by hand: never the code under test. */
export const VOICING = {
  G: [43, 47, 50, 55, 59, 67], C: [48, 52, 55, 60, 64], D: [50, 57, 62, 66], Em: [40, 47, 52, 55, 59, 64],
  Am: [45, 52, 57, 60, 64], F: [41, 48, 53, 57, 60, 65], 'D/F#': [42, 50, 57, 62, 66], Bm: [47, 54, 59, 62, 66],
  A: [45, 52, 57, 61, 64], E: [40, 47, 52, 56, 59, 64], Dm: [50, 57, 62, 65], A5: [45, 52, 57], E5: [40, 47, 52],
  D7: [50, 57, 60, 66], Cmaj7: [48, 52, 55, 59, 64], Bb: [46, 53, 58, 62, 65], Eb: [51, 55, 58, 63, 67],
};
/* One period of a plucked-string-like wave: a fundamental and four harmonics (1, 1/2, 1/3, 1/4, 1/5). */
const WT = 4096, WAVE = Float64Array.from({ length: WT }, (_, i) => { const w = 2 * Math.PI * i / WT; return Math.sin(w) + 0.5 * Math.sin(2 * w) + 0.33 * Math.sin(3 * w) + 0.25 * Math.sin(4 * w) + 0.2 * Math.sin(5 * w); });
function rand(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* chords: [[name, seconds], ...]. → { chans: [Float32Array] (one, or two for stereo), fs, starts: [seconds], sec }. */
export function synth(chords, o = {}){
  const fs = o.fs || 22050, lead = o.lead || 0, tail = o.tail == null ? 1 : o.tail, beat = o.beat || 0.5, r = rand(o.seed || 7);
  const total = lead + chords.reduce((a, c) => a + c[1], 0) + tail, n = Math.round(total * fs), x = new Float32Array(n);
  const starts = [];
  let at = lead;
  for(const [name, len] of chords){
    starts.push(at);
    const notes = VOICING[name];
    if(!notes) throw new Error('no voicing for ' + name);
    for(let b = at; b < at + len - 1e-9; b += beat){
      const end = Math.min(at + len, b + beat);
      notes.forEach((m, k) => {
        const f = 440 * Math.pow(2, (m - 69) / 12), t0 = b + 0.012 * k, i0 = Math.round(t0 * fs), i1 = Math.min(n, Math.round(end * fs));
        const amp = (k === 0 ? 0.16 : 0.1) * (0.85 + 0.3 * r()), inc = f / fs * WT, att = Math.round(0.005 * fs), dec = Math.exp(-1 / (0.6 * fs));
        let ph = 0, env = 1;
        for(let i = i0; i < i1; i++){
          const j = i - i0;
          x[i] += amp * (j < att ? j / att : 1) * env * WAVE[ph | 0];
          env *= dec; ph += inc; if(ph >= WT) ph -= WT;
        }
      });
    }
    at += len;
  }
  const noise = o.noise == null ? 0.004 : o.noise;
  for(let i = 0; i < n; i++) x[i] += noise * (r() * 2 - 1);
  if(o.silent) x.fill(0);
  if(o.stereo){ const y = new Float32Array(n); for(let i = 0; i < n; i++) y[i] = x[i] * 0.8; return { chans: [x, y], fs, starts, sec: n / fs }; }
  return { chans: [x], fs, starts, sec: n / fs };
}
/* 16-bit stereo WAV bytes of a synth() result (the shots tool hands it to ffmpeg to make an mp3). */
export function wavOf(s){
  const n = s.chans[0].length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(s.fs, 24); b.writeUInt32LE(s.fs * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for(let i = 0; i < n; i++){ for(let c = 0; c < 2; c++){ const v = Math.max(-1, Math.min(1, (s.chans[c] || s.chans[0])[i])); b.writeInt16LE(Math.round(v * 32767), 44 + i * 4 + c * 2); } }
  return b;
}
/* A progression repeated to `sec` seconds, each chord `each` beats of `beat` seconds (or a list of lengths). */
export function song(names, reps, lens, beat = 0.5){
  const out = [];
  for(let r = 0; r < reps; r++) names.forEach((n, i) => out.push([n, (Array.isArray(lens) ? lens[(r * names.length + i) % lens.length] : lens) * beat]));
  return out;
}

/* ── the code ── */
function load(src){
  const box = { Math, Float32Array, Float64Array, Uint8Array, Uint32Array, Int32Array, Map, Set, Array, Object, Number, String, JSON };
  vm.createContext(box);
  vm.runInContext(src, box, { filename: FILE });
  Object.assign(box, vm.runInContext('({ TQL_STEP, TQL_MIN_CONF, TQL_MIN_STEPS, TQL_RATE, TQL_NFFT, TQL_HOP, TQS_MARK_DEFAULT, TQS_LISTEN_MS, TQL_GUESS_ROW, TQL_GUESS_GAP_SEC })', box));
  return box;
}
const QS_CHORD_RE = /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/;
/* The sheet's own line rules (app/quicksongs.js's qsLines, in a vm of their own: the listening file stays alone in its
   vm, proving it pure), for the shorthand cases. */
const QS = (() => { const b = { Object, String, Array }; vm.createContext(b); vm.runInContext(readFileSync(join(ROOT, 'app/quicksongs.js'), 'utf8'), b, { filename: 'app/quicksongs.js' }); return vm.runInContext('({ qsLines, chord: w => QS_CHORD_RE.test(w) })', b); })();

/* Charts that say they leave chords out (review 3, R3-1): [chart, line, why]. Made-up words. */
const V = 'G        D\nMade up words for the first line\nEm       C\nMade up words for the second line';
const SKIPS = [
  [`[Verse 1]\n${V}\n\n[Chorus x2]\nC   G\nSing it loud and sing it clear`, 7, 'mark'], [`[Verse 1]\n${V}\nx2`, 6, 'mark'],
  [`[Verse 1]\n${V}\n\n[Chorus]\nC   G\nOh oh oh oh (x4)`, 9, 'mark'], [`[Verse 1]\n${V}\nC  G\nhey hey hey x3`, 7, 'mark'], [`[Verse 1]\n${V}\n2x`, 6, 'mark'],
  [`[Verse 1]\n${V}\n(x 3)`, 6, 'mark'], [`[Intro]\nG  D  Em  C  (x2)\n\n[Verse 1]\n${V}`, 2, 'mark'], [`[Intro]\n| G | D | Em | C | x2\n[Verse 1]\n${V}`, 2, 'mark'],
  [`[Verse 1]\n${V}\n\nRepeat chorus`, 7, 'mark'], [`[Verse 1]\n${V}\n\n[Repeat Chorus]`, 7, 'mark'], [`[Verso 1]\n${V}\n\nRepetir coro`, 7, 'mark'],
  [`[Verso 1]\n${V}\n\nSe repite el coro`, 7, 'mark'], [`[Coro]\n${V}\nCielito lindo (bis)`, 6, 'mark'], [`[Coro]\n${V}\ncanta y no llores bis`, 6, 'mark'],
  [`[Verse 1]\n${V}\nD.C. al Coda`, 6, 'mark'], [`[Verse 1]\n${V}\n(D.S.)`, 6, 'mark'], [`[Verse 1]\n${V}\nG  C  D  etc.`, 6, 'mark'], [`[Verse 1]\n${V}\nG  C  D ...`, 6, 'mark'],
  [`[Verse 1]\n${V}\n\nChorus twice`, 7, 'mark'], [`[Coro]\n${V}\n(2 veces)`, 6, 'mark'], [`[Outro]\n${V}\nRepeat to fade`, 6, 'mark'],
  [`[Verse 1]\n${V}\n\n[Verse 2]\n(same chords as verse 1)\nOther words for verse two go here\nAnd the second line of verse two`, 8, 'mark'],
  [`[Verse 1]\n${V}\n\n[Chorus]\n\n[Verse 2]\n${V}`, 7, 'part'], [`[Verse 1]\n${V}\n\n[Chorus]`, 7, 'part'],
  [`[Verse 1]\n${V}\n\n[Verse 2]\nOther made up words for verse two\nAnd one more made up line here`, 7, 'part'],
  [`Verse 1:\n${V}\n\nChorus:\nC   G\nSing it loud and sing it clear\n\nVerse 2:\n${V}\n\nChorus\n\nVerse 3:\n${V}`, 17, 'part'], [`${V}\n\nCORO`, 6, 'part'],
  /* review 5, R5-2: a bare name after an instrumental's chord line or a turnaround, and names with a word that says which */
  [`[Verse 1]\n${V}\n\n[Solo]\nG  D  Em  C\n\nChorus`, 10, 'part'], [`[Verse 1]\n${V}\nG  D\n\nCHORUS:\n\n[Verse 2]\n${V}`, 8, 'part'],
  /* review 7, R7-2: the same with a footer under the last chord line (it is not the layout's lyric) */
  [`[Verse 1]\n${V}\n\n[Solo]\nG  D  Em  C\n\nChorus\n\n[Outro]\nG  D  Em  C\n\n*thanks to Sam for the corrections*`, 10, 'part'],
  [`[Verse 1]\n${V}\nG  D\n\nCHORUS:\n\n[Outro]\nG  D\n\nLast update: May 2024`, 8, 'part'],
  [`[Verse 1]\n${V}\n\nPre Chorus\n\n[Chorus]\nC  G\nSing it loud`, 7, 'part'], [`[Verse 1]\n${V}\n\nLast Chorus`, 7, 'part'],
  [`[Verse 1]\n${V}\n\nGuitar Solo\n\n[Verse 2]\n${V}`, 7, 'part'], [`[Verso 1]\n${V}\n\nSolo de guitarra\n\n[Verso 2]\n${V}`, 7, 'part'],
  [`${V}\n\nOther made up words for verse two\nAnd one more made up line here\n\n${V}`, 6, 'words'], [`Intro x2\nG  D  Em  C\n\n[Verse 1]\n${V}`, 1, 'mark'],
  [`[Coro]\nG        D\noh oh oh (bis) canta conmigo\nEm       C\ny no llores`, 3, 'mark'], [`[Verse 1]\nG        D\nSing it loud (x2) and sing it clear\nEm       C\nall the way down`, 3, 'mark'],
  [`[Outro]\n${V}\nad lib`, 6, 'mark'], [`[Outro]\nG  D  (ad lib)`, 2, 'mark'], [`[Verse 1]\n${V}\n%`, 6, 'mark'], [`[Verse 1]\n${V}\n| % | % |`, 6, 'mark'],
];
/* Charts that write every chord out, with the words a sung line may hold: no shorthand. */
const NO_SKIPS = [
  `[Intro]\nG  D  Em  C\n\n[Verse 1]\n${V}\n\n[Chorus]\nC   G\nSing it loud and sing it clear\n\n[Verse 2]\n${V}\n\n[Outro]\nG`,
  `[Verse 1]\nG        D\nRepeat after me\nEm       C\nI said it once and I said it twice`,
  `[Verse 1]\nG        D\nI repeat the words you said to me\nEm       C\nWashington D.C. is far away`,
  `[Verso 1]\nG        D\nQuiero repetir tu nombre otra vez\nEm       C\nbisabuela canta en la cocina`,
  `[Verse 1]\nG        D\nHold me close (repeat after me)\nEm       C\nNever let me go (ooh ooh)`,
  `[Capo 2]\n[Tuning: standard]\n\n[Verse 1]\n${V}`, `[Chords]\nG: 320003\nC: x32010\n\n[Verse 1]\n${V}`,
  `Capo 2\nStandard tuning, strum down down up\n\n[Verse 1]\n${V}`, `[Verse 1]\n${V}\n\nchordario.com`, `[Verse 1]\n${V}\n\nwww.chordario.com\nhttps://example.com/song`,
  `${V}\n\n${V}\n\nC     G\nOne more line of words here`, `Chorus:\n\nC   G\nSing it loud and sing it clear`, `[Verse 1]\n${V}\n\n[End]`,
  `[Verse 1]\nG\nFirst made up line of the verse\nSecond made up line of the verse`, `# My Song\n\n[Verse 1]\n${V}`,
  `[Verse 1]\nG        D\nAnd then she said...\nEm       C\nwait for me...`, `[Verse 1]\n${V}\nYeah\nOh`,
  `[Verse 1]\nG        D\nAll the times we had together\nEm       C\nTwo times two is four`,
  /* a blank line under each chord line: a sung "Solo de guitarra" or "Last Chorus" across a blank is that line's words */
  ...['Solo de guitarra', 'Last Chorus'].map(c => `[Verso 1]\nG        D\n\nCaminaré contigo siempre\n\nEm       C\n\n${c}\n\n[Coro]\n\nC        G\nCanta conmigo esta canción`),
];

/* Written charts whose short sung lines hold a part's name ("hasta el final", "the chorus", "Solo"), or whose part says
   no chord plays (N.C., a cappella, drums), or with a sung line in square brackets: none found (review 4, R4-1: each one
   was taken for a part with no chord line, and the chart lost its times). The reviewer's 14, then the closing lines in
   four layouts (under their chord line before a heading; ending the song; under a held chord; a blank line under every
   line), then other forms. Made-up words. */
const CO = 'C        G\nCanta conmigo esta canción', CH = 'C        G\nSing it loud and sing it clear', VE = 'G        D\nPalabras inventadas del verso\nEm       C\ny otra línea más del verso';
const R4_WRITTEN = [
  `[Verso 1]\nG              D\nCaminaré contigo siempre\nEm             C\nhasta el final\n\n[Coro]\n${CO}`,
  `[Verso 1]\nG              D\nal final\nEm             C\ny no puedo olvidar\n\n[Coro]\n${CO}`,
  `[Coro]\nG              D\nYo te quise\nEm             C\nsolo una vez\n\n[Verso 2]\nG              D\nOtra palabra nueva aqui\nEm             C\ny no puedo olvidar`,
  `[Verso 1]\nG              D\nCaminaré contigo siempre\nEm             C\ny solo`, `[Coro]\nG              D\nCaminaré contigo siempre\nEm             C\nhasta el final`,
  ...['the final', 'all of the break', 'solo', 'on the hook', 'and the outro', 'to the bridge', 'the chorus'].map(c => `[Verse 1]\nG              D\nThis is the end of it all\nEm             C\n${c}\n\n[Chorus]\n${CH}`),
  `[Verse 1]\n${V}\n\n[Bridge]\nN.C.\nwords sung with no chord at all\nand more words with no chord\n\n[Chorus]\nC  G\nSing it loud`,
  `[Verse 1]\n${V}\nC        D\nand then the break\n\n[Chorus]\n${CH}`,
  ...['Solo', 'Final', 'FINAL', 'Coro', 'Bridge', 'Break', 'Verse 2', 'Coro:'].flatMap(c => [
    `[Verse 1]\nG        D\nMade up words for the line\nEm       C\n${c}\n\n[Chorus]\n${CH}`, `[Verso 1]\n${VE}\n\n[Coro]\n${CO}\nAm       D\n${c}`,
    `[Verso 1]\nG        D\nCaminaré contigo siempre\nsiempre siempre\n${c}\n\n[Coro]\n${CO}`, `[Verso 1]\nG        D\n\nCaminaré contigo siempre\n\nEm       C\n\n${c}\n\n[Coro]\n\n${CO}`]),
  `[Verse 1]\n${V}\n\n[Bridge]\nN.C.\nwords we sing alone up here\nand more of them for the bridge\n\n[Chorus]\n${CH}`,
  `[Verse 1]\n${V}\n\n[Bridge]\n[N.C.]\nwords we sing alone up here\nand more of them for the bridge\n\n[Chorus]\n${CH}`,
  `[Verse 1]\n${V}\n\n[Bridge - a cappella]\nwords we sing alone up here\nand more of them for the bridge\n\n[Chorus]\n${CH}`,
  `[Verso 1]\n${VE}\n\n[Puente]\n(a capela)\npalabras que cantamos solos\ny otra línea del puente\n\n[Coro]\n${CO}`,
  `[Intro]\n[Capo 2]\nG  D  Em  C\n\n[Verse 1]\n${V}`,
  /* review 5, R5-3: a bridge marked "NC" (no dots), and one marked N.C. on its own line, each of two sung stanzas */
  `[Verse 1]\n${V}\n\n[Puente]\nNC\nwords we sing alone up here\nand more of them for the bridge\n\nanother stanza we sing up here\nand its second line goes here\n\n[Chorus]\n${CH}`,
  `[Verse 1]\n${V}\n\n[Bridge]\nN.C.\nwords we sing alone up here\nand more of them for the bridge\n\nanother stanza we sing up here\nand its second line goes here\n\n[Chorus]\n${CH}`,
  `[Intro]\n(drums)\n\n[Verse 1]\n${V}`, `[Verse 1]\n${V}\n[oh yeah]\n\n[Chorus]\n${CH}`, `[Verse 1]\n${V}\n\n[Chorus]\n[oh yeah]\n${CH}`,
  `Hook\nA Made Up Band\n\n[Verse 1]\n${V}`, `Breakdown\n\n[Verse 1]\n${V}`,
  ...['hasta el final', 'the chorus', 'y solo'].map(c => `[Verso 1]\nG        D\nCaminaré contigo siempre\n\n${c}\n\n[Coro]\n${CO}`),
  `Verso 1\n${VE}\n\nCoro\n${CO}\nAm       D\nFinal\n\nVerso 2\n${VE}\n\nCoro\n${CO}\nAm       D\nFinal`,
  `VERSE 1\n${V}\nC        D\nthe end\n\nCHORUS\n${CH}\nAm       D\nto the bridge\n\nBRIDGE\nAm  F\nSomething else is happening here\nC        D\nsolo\n\nCHORUS\n${CH}`,
];
/* Written charts with credits or a pdf's footer after the chart or at a page break, a chord held across a blank line, or
   a title that reads like a mark (review 4, R4-2); a url footer at a page break, short ad-lib lines ("Yeah", "Oh yeah")
   between parts, a preamble of two lines (review 4, R4-5: the url exemption, the three-word rule and the preamble rule
   each had no case): none found. */
const R4_FOOTERS = [
  `[Verse 1]\n${V}\n\nWords and music by Somebody Else\nAll rights reserved, used by permission`,
  `[Verse 1]\n${V}\n\nPrinted from my chord book app\nPage 1 of 2 for this song`,
  `[Verse 1]\n${V}\n\nPrinted from my chord book app today\nPage 1 of 2 of this song\n\n[Chorus]\n${CH}`,
  `[Verso 1]\n${VE}\n\nLetra y música de Alguien Más\nTodos los derechos reservados`,
  `[Verse 1]\n${V}\n\nThanks to everyone who sent corrections in\nPlease rate this tab if you liked it`,
  `[Verse 1]\nG\nMade up words for the first line\n\nsecond line still on the G chord\nthird line still on the G chord\n\nD\nand the change comes here`,
  /* review 5, R5-3: the same held chord after a written verse of two chord lines (the held block counts from its own) */
  `[Verse 1]\n${V}\n\n[Verse 2]\nG\nMade up words for the first line\n\nsecond line still on the G chord\nthird line still on the G chord\n\nD\nand the change comes here`,
  `[Verse 1]\n${V}\n\nsee more at www.chordsite.com today\nhttps://example.com/song made with love\n\n[Chorus]\n${CH}`,
  `[Verse 1]\n${V}\n\nYeah\nOh\n\n[Chorus]\n${CH}`, `[Verse 1]\n${V}\n\nOh yeah\nCome on\n\n[Chorus]\n${CH}`,
  `My Song\nA Made Up Band from Nowhere\nfrom their first record of songs\n\n[Verse 1]\n${V}`,
  ...['Twice', 'Two Times\nA Made Up Band', '2 Times', 'Repeat', 'Bis', 'Etc.'].map(t => `${t}\n\n[Verse 1]\n${V}`),
];
/* Lines of chord names the sheet draws as words, and tab: never found (the lead, review 7: four review rounds each found a
   written chart refused by such a rule, so such a line is its part's chord line and the times are kept); the first
   such line is named for the page's note (seen.drawn), tab never (no chord names to write): [chart, line named or 0].
   Review 4's bars, dashes and slashes (found as 'form' until review 7) and its parts written so (found with asWords),
   then review 7's: a quick change or walk inside a verse's chord line (R7-1), two labelled lines between parts
   (R7-3), "D*" marks (R7-4), a note after the chords (N7-1), a label without a colon. */
const DRAWN = [
  [`| G | D | Em | C |\n\n[Verse 1]\n${V}`, 1], [`G - D - Em - C\n\n[Verse 1]\n${V}`, 1], [`[Verse 1]\n${V}\nG / / / D / / /\nmore words for the second line`, 6],
  [`[Verse 1]\n${V}\nG-D-Em-C\nmore words for the second line`, 6],
  [`[Intro]\n| G | D | Em | C |\n\n[Verse 1]\n${V}`, 2], [`[Intro]\nG - D - Em - C\n\n[Verse 1]\n${V}`, 2], [`[Intro]\n|: G D Em C :|\n\n[Verse 1]\n${V}`, 2],
  [`[Verse 1]\n${V}\n\n[Instrumental]\nG / / / D / / /\n\n[Verse 2]\n${V}`, 8], [`[Verse 1]\n${V}\n\n[Ending]\nG (let ring)`, 8],
  [`[Riff]\ne|-----0-----3-----|\nB|---1---1-----0---|\n\n[Verse 1]\n${V}`, 0], [`[Intro]\nIntro: G D Em C\n\n[Verse 1]\n${V}`, 2], [`[Verse 1]\n${V}\n\n[Solo]\ne|-----0-----3-----|\nB|---1---1-----0---|\n\n[Verse 2]\n${V}`, 0],
  [`[Intro]\ne|-----0-----3-----|\nB|---1---1-----0---|\n\n[Verse 1]\n${V}`, 0], [`[Verse 1]\n${V}\n\nGuitar Solo\ne|-----0-----3-----|\nB|---1---1-----0---|\n\n[Verse 2]\n${V}`, 0],
  ...['C        G/B      Am     G-A-B', 'C        Am       F-G', 'G   Em   C-D   G', 'Am   G   F-E', 'C   G/B   Am   G   F-G-C', 'F  Am-G-F-E'].flatMap(c => [
    [`[Verse 1]\n${c}\nI keep on walking down the line\nC  G  F\nUntil the morning comes\n\n[Chorus]\n${CH}`, 2], [`[Verse 1]\n${c}\nI keep on walking down the line\n\n[Chorus]\n${CH}`, 2]]),
  ...[['Interludio', 'Solo'], ['Intro', 'Solo'], ['Instrumental', 'Puente']].map(([a, b]) => [`[Verso 1]\n${VE}\n\n[Coro]\n${VE}\n\n${a}: Am  F  C  G\n${b}: Em  C  G  D\n\n[Verso 2]\n${VE}`, 13]),
  [`[Intro]\nD*  A*  Bm  G\n\n[Verse 1]\n${V}`, 2], [`[Verse 1]\n${V}\n\n[Outro]\nD*`, 8], [`[Verse 1]\n${V}\n\n[Outro]\nG  A  D  G  (fade out)`, 8],
  [`[Verse 1]\n${V}\n\n[Solo]\nBm  G  D  A  [let ring]\n\n[Verse 2]\n${V}`, 8], [`[Intro]\nIntro Am F C G\n\n[Verse 1]\n${V}`, 2],
];

function runCases(src){
  const L = load(src);
  const out = [];
  const ok = (c, name) => { out.push({ ok: !!c, name }); return !!c; };
  const pcs = name => { const p = L.tqlParse(name); return p ? [...new Set(p.tones.map(([iv]) => (p.root + iv) % 12))].sort((a, b) => a - b).join(',') + (p.bass !== p.root ? '/' + p.bass : '') : 'null'; };
  /* times against the truth: how many chord starts within `tol` seconds */
  const near = (times, starts, tol = 0.5) => times ? times.filter((t, i) => Math.abs(t - starts[i]) <= tol).length : 0;
  const rules = (times, tokens, sec) => !!times && times.length === tokens.length && times.every((t, i) => Number.isFinite(t) && t >= 0 && t <= sec && (!i || t >= times[i - 1]));
  const strictly = times => !!times && times.every((t, i) => !i || t > times[i - 1]);
  const place = (s, tokens) => L.tqlPlace(L.tqlFeatures(s.chans, s.fs), tokens);

  /* 1. chord names → notes */
  const want = { C: '0,4,7', Am: '0,4,9', A5: '4,9', 'D/F#': '2,6,9/6', Cmaj7: '0,4,7,11', Bdim: '2,5,11', Dsus4: '2,7,9', Asus2: '4,9,11', E7: '2,4,8,11',
    Cadd9: '0,2,4,7', 'C+': '0,4,8', Caug: '0,4,8', 'C°7': '0,3,6,9', Bø7: '2,5,9,11', Am7: '0,4,7,9', F6: '0,2,5,9', Bbmaj9: '0,2,5,9,10', Ebm: '3,6,10', 'G/B': '2,7,11/11',
    Cmaj: '0,4,7', Amin: '0,4,9', C9: '0,2,4,7,10', A7sus4: '2,4,7,9', 'F#m7': '1,4,6,9', Gm11: '0,2,5,7,10', C13: '0,4,7,9,10', Csus: '0,5,7', 'Db/Ab': '1,5,8/8' };
  const got = Object.entries(want).map(([n, w]) => [n, pcs(n), w]).filter(([, g, w]) => g !== w);
  ok(!got.length, `${Object.keys(want).length} chord names give their notes (major, minor, 7ths, sus, dim, half-dim, aug, add, 6, 9, 11, 13, power, slash bass)${got.length ? ': ✗ ' + got.map(g => g.join(' → ') ).join('; ') : ''}`);
  {
    const r = rand(99), parts = ['', 'm', 'maj', 'min', 'dim', 'aug', 'sus', 'add', '+', '°', 'ø', '2', '4', '5', '6', '7', '9', '11', '13'];
    let n = 0, bad = [];
    for(let i = 0; i < 2000; i++){
      let name = 'ABCDEFG'[Math.floor(r() * 7)] + ['', '#', 'b'][Math.floor(r() * 3)];
      for(let k = Math.floor(r() * 4); k > 0; k--) name += parts[Math.floor(r() * parts.length)];
      if(r() < 0.3) name += '/' + 'ABCDEFG'[Math.floor(r() * 7)] + ['', '#', 'b'][Math.floor(r() * 3)];
      if(!QS_CHORD_RE.test(name)) continue;
      n++;
      try { const t = L.tqlTemplate(name); const len = Math.sqrt(t.reduce((a, v) => a + v * v, 0)); if(!(Math.abs(len - 1) < 1e-9) || t.some(v => !Number.isFinite(v) || v < 0)) bad.push(name); } catch(e){ bad.push(name + ' threw'); }
    }
    ok(n > 1500 && !bad.length, `${n} generated chord names QS_CHORD_RE takes: each a unit 12-note template, none throws${bad.length ? ': ✗ ' + bad.slice(0, 4).join(', ') : ''}`);
    ok(L.tqlTemplate('H') === null && L.tqlParse('') === null && L.tqlTemplate('xyz') === null, 'a name with no root gives no template (never throws)');
  }

  /* 2. a right chart, even lengths (G D Em C, 4 beats each, 8 times) */
  const prog = ['G', 'D', 'Em', 'C'];
  {
    const s = synth(song(prog, 8, 4), { seed: 1 }), tokens = song(prog, 8, 4).map(c => c[0]);
    const res = place(s, tokens);
    const nr = near(res.times, s.starts);
    ok(res.ok && res.conf >= L.TQL_MIN_CONF && nr >= tokens.length - 1, `a right chart, even lengths: ${nr} of ${tokens.length} chords within 0.5 s of their start; confidence ${res.conf} (at least ${L.TQL_MIN_CONF})`);
    ok(rules(res.times, tokens, s.sec) && strictly(res.times), `its times obey quickSongCheck's rules (one per chord name, ${res.times ? res.times.length : 0}; never going back; inside the ${s.sec.toFixed(1)} s recording) and go strictly up`);
    const again = place(s, tokens);
    ok(JSON.stringify(again) === JSON.stringify(res), 'the same recording and chart twice: the same times and the same confidence (the shuffles are seeded)');
  }
  /* 3. uneven lengths (1 to 10 beats) */
  {
    const lens = [2, 8, 3, 6, 1.5, 10, 4, 2, 5, 3, 7, 2];
    const ch = song(['G', 'C', 'D', 'Em', 'Am', 'F', 'C', 'G', 'D', 'Bm', 'Em', 'D'], 2, lens), tokens = ch.map(c => c[0]);
    const s = synth(ch, { seed: 2 }), res = place(s, tokens), nr = near(res.times, s.starts);
    ok(res.ok && nr >= tokens.length - 2, `uneven lengths (0.75 s to 5 s): ${nr} of ${tokens.length} chords within 0.5 s; confidence ${res.conf}`);
  }
  /* 4. a silent lead-in (6 s): the first chord is placed where it starts, not at 0 */
  {
    const ch = song(prog, 6, 4), tokens = ch.map(c => c[0]), s = synth(ch, { seed: 3, lead: 6 }), res = place(s, tokens);
    ok(res.ok && res.times && Math.abs(res.times[0] - 6) <= 0.5 && near(res.times, s.starts) >= tokens.length - 1,
      `a 6 s silent lead-in: the first chord at ${res.times ? res.times[0] : '-'} s (truth 6 s); ${near(res.times, s.starts)} of ${tokens.length} within 0.5 s`);
  }
  /* 5. repeats in a row: "G G C C D D G G" with each name its own start, shared evenly */
  {
    const ch = song(['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'], 4, 4), tokens = ch.map(c => c[0]), s = synth(ch, { seed: 4 });
    const res = place(s, tokens), nr = near(res.times, s.starts, 0.6);
    ok(rules(res.times, tokens, s.sec) && strictly(res.times) && nr >= tokens.length - 2,
      `repeats in a row (G G C C D D G G, 4 times): one start per chord name (${res.times ? res.times.length : 0} of ${tokens.length}), strictly increasing, ${nr} within 0.6 s (the repeat's start shared evenly)`);
    const merged = song(['G', 'C', 'D', 'G'], 4, 8), s2 = synth(merged, { seed: 4 });
    const r2 = place(s2, merged.map(c => c[0]));
    ok(res.times && r2.times && res.times.filter((t, i) => i % 2 === 0).every((t, i) => Math.abs(t - r2.times[i]) <= 0.5), 'the first of each repeated pair starts where the chord itself starts (as a chart that writes it once)');
  }
  /* 6. wrong charts: another song's chords; the same chords shuffled; one chord on another chord */
  {
    const ch = song(prog, 8, 4), s = synth(ch, { seed: 5 }), feat = L.tqlFeatures(s.chans, s.fs);
    const other = song(['Am', 'F', 'C', 'G'], 8, 4).map(c => c[0]).map(n => ({ Am: 'Bb', F: 'Eb', C: 'F', G: 'Dm' })[n]);
    const r1 = L.tqlPlace(feat, other);
    ok(!r1.ok && r1.conf < L.TQL_MIN_CONF, `another song's chart (Bb Eb F Dm on a song in G): refused, confidence ${r1.conf} (under ${L.TQL_MIN_CONF})`);
    const r = rand(17), sh = ch.map(c => c[0]);
    for(let i = sh.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
    const r2 = L.tqlPlace(feat, sh);
    ok(!r2.ok && r2.conf < L.TQL_MIN_CONF, `the same 32 chord names in a shuffled order: refused, confidence ${r2.conf}`);
    const one = synth([['A', 20]], { seed: 6 }), r3 = place(one, ['Eb']), r4 = place(one, ['A']);
    ok(!r3.ok && r4.ok, `a one-chord chart: Eb on a recording of A refused (${r3.conf}); A on it kept (${r4.conf})`);
    const r5 = L.tqlPlace(feat, song(['Am', 'F', 'C', 'G'], 8, 4).map(c => c[0]));
    ok(!r5.ok, `a chart of the right key but another song (Am F C G on G D Em C): refused, confidence ${r5.conf}`);
  }
  /* 7. a chart missing its intro (the first 4 chords, a different riff, left out): still placed */
  {
    const ch = [...song(['Am', 'F'], 2, 4), ...song(prog, 6, 4)], tokens = ch.map(c => c[0]).slice(4), s = synth(ch, { seed: 8 });
    const res = place(s, tokens), nr = near(res.times, s.starts.slice(4));
    ok(res.ok && nr >= tokens.length - 6, `a chart without its intro: still placed (confidence ${res.conf}); ${nr} of ${tokens.length} chords within 0.5 s (the intro's 8 s is marked with the verse's first chords)`);
  }
  /* 8. no times: more chords than room, silence, no chords */
  {
    const s = synth(song(prog, 2, 4), { seed: 9 }), feat = L.tqlFeatures(s.chans, s.fs), many = Array.from({ length: Math.ceil(feat.N / 2) + 3 }, (_, i) => prog[i % 4]);
    const r1 = L.tqlPlace(feat, many);
    ok(r1.times === null && !r1.ok && r1.why === 'too short', `${many.length} chords for ${feat.N} steps (${(feat.N * L.TQL_STEP).toFixed(1)} s, half a second each at least): no times ("${r1.why}")`);
    const quiet = synth(song(prog, 4, 4), { silent: true }), r2 = place(quiet, song(prog, 4, 4).map(c => c[0]));
    ok(!r2.ok && r2.conf === 0, `a silent recording: no times kept (confidence ${r2.conf}), nothing thrown`);
    const r3 = L.tqlPlace(feat, []), r4 = L.tqlPlace(null, ['G']);
    ok(r3.times === null && r3.why === 'no chords' && r4.times === null, 'no chord names, or no features: no times, nothing thrown');
  }
  /* 9. the features: in pieces = in one run; sample rates; stereo */
  {
    const s = synth(song(prog, 3, 4), { seed: 10, fs: 44100 });
    const a = L.tqlFeatures(s.chans, s.fs), job = L.tqlFeatJob(s.chans, s.fs);
    let pieces = 0, prog0 = job.progress(), rising = true, last = 0;
    const steps = [];
    while(!job.run(7)){ pieces++; const p = job.progress(); if(p < last) rising = false; steps.push(p - last); last = p; if(pieces > 100000) break; }
    const b = job.result();
    /* every piece the same 7 units, the last one too (no piece does the rest of the job: R3-2's 20 ms rests on it) */
    steps.push(job.progress() - last);
    const unit = steps.slice().sort((x, y) => x - y)[steps.length >> 1], even = steps.every(d => d <= unit * 1.01);
    ok(b && a.N === b.N && a.X.every((v, i) => v === b.X[i]) && pieces > 10 && prog0 === 0 && rising && even && job.progress() === 1,
      `the features in ${pieces + 1} pieces of 7 equal the features in one run (${a.N} steps x 12); progress goes 0 to 1, no piece more than 7 units (the largest ${(Math.max(...steps) / unit).toFixed(2)} x the usual)`);
    const ch = song(prog, 6, 4), tokens = ch.map(c => c[0]);
    const per = [32000, 44100, 48000].map(fs => { const t = synth(ch, { seed: 11, fs }); return { fs, res: place(t, tokens), starts: t.starts }; });
    ok(per.every(p => p.res.ok && near(p.res.times, p.starts) >= tokens.length - 1) && per[0].res.times.every((t, i) => Math.abs(t - per[1].res.times[i]) <= 0.25 && Math.abs(t - per[2].res.times[i]) <= 0.25),
      `the builder's three rates (32, 44.1, 48 kHz): each placed (${per.map(p => near(p.res.times, p.starts)).join(', ')} of ${tokens.length}), the same times within a step`);
    const st = synth(ch, { seed: 11, stereo: true }), mono = synth(ch, { seed: 11 });
    const rs = place(st, tokens), rm = place(mono, tokens);
    ok(rs.ok && JSON.stringify(rs.times) === JSON.stringify(rm.times), 'stereo: the same times as mono');
  }
  /* 10. shorthand (review 3, R3-1): a chart that says it leaves chords out is found, with its line; a chart that writes
     every chord out is not, whatever its sung words say */
  {
    const sk = t => L.tqlSkips(QS.qsLines(t), QS.chord);
    const miss = (why, re) => SKIPS.filter(([t, , w]) => w === why).filter(([t, line]) => { const r = sk(t); return !r || r.line !== line || r.why !== why; }).map(([t]) => t.split('\n').filter(x => re.test(x))[0] || t.slice(0, 30));
    const n = why => SKIPS.filter(c => c[2] === why).length;
    const m1 = miss('mark', /x\s?\d|\dx|repe|bis|D\.|etc|\.\.\.|twice|veces|same/i);
    ok(!m1.length, `${n('mark')} charts with a line that says to repeat (x2, 2x, x 3, (x4), [Chorus x2], Repeat chorus, Repetir coro, Se repite el coro, (bis), bis, D.C., D.S., etc., "G C D ...", twice, 2 veces, same chords as, Repeat to fade): each found on its own line${m1.length ? ': ✗ ' + m1.join(' | ') : ''}`);
    const m2 = miss('part', /\[|^[A-Z]+:?$|Chorus$/);
    ok(!m2.length, `${n('part')} charts with a part that has no chord line ([Chorus] empty or last, [Verse 2] words only, a bare "Chorus" or "CORO" (after a lyric, an instrumental's chord line or a turnaround, with a footer under the last chord line too), "Pre Chorus", "Last Chorus", "Guitar Solo", "Solo de guitarra"): each found at its heading${m2.length ? ': ✗ ' + m2.join(' | ') : ''}`);
    const notForm = [`[Verse 1]\nG        D\nA B C, easy as 1 2 3\nEm       C\nOh - oh - oh`, `[Verse 1]\nG        D\nD-day is coming\nEm       C\nA - E - I - O - U`,
      `[Verse 1]\nG        D\nI give you 100 %\nEm       C\nwe ad lib all night long`, `Chords: G D Em C\nTuning: E A D G B E\nC: x32010\n\n[Verse 1]\n${V}`,
      `My Song\n\nSTRUMMING PATTERN\nMAIN PATTERN 144 bpm\n1 & 2 & 3 & 4 &\n|   A   |\n\nINTRO\nA5   C5\n\n[Verse 1]\n${V}`, `Strum:\n| D D D D |\n\n[Verse 1]\n${V}`,
      /* chords after a part's name or beside "N.C." (review 5, R5-1): words on the sheet, but the usual way to write an
         intro, an ending or a stop, so not found (the placement has no chords there, like a chart without its intro) */
      `Intro: G D Em C\n\n[Verse 1]\n${V}`, `INTRO: G  D  Em  C\n\nVerse 1\n${V}`, `Coro: Am F C G\n\n[Verso 1]\n${V}`, `[Intro] Am  F  C  G\n\n[Primera Parte]\n${V}\n\n[Final] Am  F  C  G`,
      `[Verse 1]\n${V}\n\nFinal: G D G`, `[Verse 1]\nG    D    N.C.\nMade up words for the first line\nEm       C\nMade up words for the second line`,
      `[Verse 1]\n${V}\nN.C.   G   D\nand then it all went quiet now\n\n[Chorus]\nC  G\nHold on`, `[Verse 1]\n${V}\nG  D  (N.C.)\nand then it all went quiet now`]
      .map((t, i) => [t, i < 6 ? 0 : [1, 1, 1, 1, 7, 2, 6, 6][i - 6]]);
    const dr = [...DRAWN, ...notForm].filter(([t, line]) => { const seen = {}, r = L.tqlSkips(QS.qsLines(t), QS.chord, seen); return r || (seen.drawn ? seen.drawn.line : 0) !== line; });
    ok(!dr.length, `${DRAWN.length + notForm.length} written charts, none found (the lead, review 7: a line of chord names drawn as words never refuses the times): ${DRAWN.length} with such a line or tab (bars, dashes, slashes, "G-D-Em-C", |: :|, "G (let ring)", "Intro: G D Em C", tab riffs, intros and solos, a quick change or walk in a verse's chord line "C  Am  F-G", two labelled lines between parts, "D*", "(fade out)", "Intro Am F C G"), each named by its first such line and tab by none; 8 with chords after a part's name or beside "N.C." named the same; 6 not named: "A B C", "Oh - oh - oh", "D-day", "100 %", "we ad lib", "Chords: G D Em C", "Tuning: E A D G B E", a strumming box "|   A   |" (the-cure's sheet), "| D D D D |"${dr.length ? ': ✗ ' + dr.map(([t, line]) => { const seen = {}, r = L.tqlSkips(QS.qsLines(t), QS.chord, seen); return JSON.stringify({ found: r, named: seen.drawn, want: line }); }).join(' | ') : ''}`);
    const m3 = miss('words', /./);
    ok(!m3.length, `${n('words')} chart with a verse written without its chords (no headings): found at its first line${m3.length ? ': ✗ ' + m3.join(' | ') : ''}`);
    const fa = NO_SKIPS.map(t => [t, sk(t)]).filter(([, r]) => r);
    ok(!fa.length, `${NO_SKIPS.length} charts that write every chord out (a sung "Repeat after me", "repetir", "Washington D.C.", "twice", "...", a backing vocal in brackets, [Capo 2], [Chords], a preamble, footers, a held chord, a title, a sung "Solo de guitarra" in a sheet with a blank line under each chord line): none found${fa.length ? ': ✗ ' + fa.map(([t, r]) => JSON.stringify(r)).join(' | ') : ''}`);
    ok(L.tqlSkips(null, QS.chord) === null && L.tqlSkips([], QS.chord) === null, 'no lines: nothing found, nothing thrown');
    const plainParts = [`[Verse 1]\n${V}\n\n[Chorus]`, `[Verse 1]\n${V}\n\n[Verse 2]\nOther made up words for verse two\nAnd one more made up line here`, `[Verse 1]\n${V}\n\n[Instrumental]\n(guitar solo over the verse)\n\n[Verse 2]\n${V}`,
      `[Verse 1]\n${V}\n\n[Solo]\n\n[Verse 2]\n${V}`].map(sk);
    ok(plainParts.every(r => r && r.why === 'part' && r.line === 7 && !('asWords' in r)), `a part with nothing chord-like under it (an empty [Chorus], a [Verse 2] of words only, a "(guitar solo …)" note, an empty [Solo]): still found at its heading (${plainParts.map(r => r && r.why + '@' + r.line).join(', ')})`);
    const f5 = R4_FOOTERS.map(t => [t, sk(t)]).filter(([, r]) => r);
    ok(!f5.length, `${R4_FOOTERS.length} written charts with credits or a pdf's footer after the chart or at a page break, a url footer, ad-lib lines between parts, a preamble, a chord held across a blank line, a title "Twice", "Two Times", "Repeat", "Bis": none found${f5.length ? ': ✗ ' + f5.map(([, r]) => JSON.stringify(r)).join(' | ') : ''}`);
    const f4 = R4_WRITTEN.map(t => [t, sk(t)]).filter(([, r]) => r);
    ok(!f4.length, `${R4_WRITTEN.length} written charts with a short sung line of a part's name ("hasta el final", "the chorus", "Solo", "Coro:"; four layouts), a part marked N.C., a cappella or (drums), a sung [oh yeah], a title "Hook": none found${f4.length ? ': ✗ ' + f4.slice(0, 4).map(([, r]) => JSON.stringify(r)).join(' | ') + (f4.length > 4 ? ` (+${f4.length - 4})` : '') : ''}`);
  }
  /* 11. the switch's default (checks.mjs pins it too) */
  ok(L.TQS_MARK_DEFAULT === true, `"Mark the chords as the song plays" is on by default (TQS_MARK_DEFAULT ${L.TQS_MARK_DEFAULT})`);
  /* 12. the page's times (tqsListenClamp, review 3, N1): strictly increasing, a hundredth apart at least, inside the
     recording's length; a placement that already is, left exactly as it is; none when the length has no room */
  {
    const s = synth([['G', 1]], { seed: 12, lead: 1, tail: 1 }), many = Array.from({ length: 280 }, () => 'G'), r = place(s, many);
    const ties = r.times ? r.times.filter((t, i) => i && t === r.times[i - 1]).length : -1, c = r.times && L.tqsListenClamp(r.times, s.sec);
    ok(ties > 0 && rules(c, many, s.sec) && strictly(c) && c.every((t, i) => !i || Math.round((t - c[i - 1]) * 100) >= 1),
      `280 chord names on one chord (1 s, silence around it; 3 s in all): ${ties} of tqlPlace's times tie at a hundredth; the page's are strictly increasing, a hundredth apart at least, inside the ${s.sec.toFixed(2)} s recording`);
    const past = L.tqsListenClamp([0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5], 8.6);
    ok(JSON.stringify(past) === '[0,1.5,3,4.5,6,7.5,8.59,8.6]', `features that run past the recording's stated length (8.6 s): the last times pulled inside it, a hundredth apart (${JSON.stringify(past)})`);
    const first = L.tqsListenClamp([0, 0, 0, 1], 5);
    ok(JSON.stringify(first) === '[0,0.01,0.02,1]', `three chords tied at the very start: moved later a hundredth each, not refused (${JSON.stringify(first)})`);
    const s2 = synth(song(prog, 4, 4), { seed: 1 }), t2 = song(prog, 4, 4).map(c => c[0]), r2 = place(s2, t2), c2 = r2.times && L.tqsListenClamp(r2.times, s2.sec);
    ok(strictly(r2.times) && JSON.stringify(c2) === JSON.stringify(r2.times), `a placement already strictly increasing inside its recording (${t2.length} chords): left exactly as it is`);
    ok(L.tqsListenClamp([0, 0, 0.01, 0.01], 0.02) === null && L.tqsListenClamp([1, 2], undefined) === null && JSON.stringify(L.tqsListenClamp([3], 0)) === '[0]',
      'no room (4 chord names in 0.02 s; no length at all): no times; one chord name in a 0 s recording: at 0');
  }
  /* 13. how close (review 3, R3-5: the cases above allow 0.5 s, so a start a step late or rounded to whole seconds
     passed): these chords start on the 0.25 s grid, so a right placement is exact; the first chord at 0 when the
     recording starts with it; quick changes (half a second and 0.75 s a chord, the shortest the page places) placed */
  {
    const err = (times, starts) => times ? times.map((t, i) => t - starts[i]) : [9];
    const mae = e => e.reduce((a, x) => a + Math.abs(x), 0) / e.length, bias = e => e.reduce((a, x) => a + x, 0) / e.length;
    const lens = [2, 8, 3, 6, 1.5, 10, 4, 2, 5, 3, 7, 2];
    const ch = song(['G', 'C', 'D', 'Em', 'Am', 'F', 'C', 'G', 'D', 'Bm', 'Em', 'D'], 2, lens), s = synth(ch, { seed: 2 }), r = place(s, ch.map(c => c[0])), e = err(r.times, s.starts);
    ok(r.ok && mae(e) <= 0.1 && Math.abs(bias(e)) <= 0.1, `uneven lengths, chords starting on the 0.25 s grid: mean error ${mae(e).toFixed(3)} s, late or early on average by ${bias(e).toFixed(3)} s (each at most 0.1)`);
    const ev = song(prog, 8, 4), se = synth(ev, { seed: 1 }), re = place(se, ev.map(c => c[0]));
    ok(re.ok && re.times && re.times[0] === 0, `a recording that starts on its first chord: that chord marked from 0 s (${re.times && re.times[0]}), not a step late`);
    const q = [1, 1.5].map(b => { const c = song(prog, 8, b), t = synth(c, { seed: 13 }), rr = place(t, c.map(x => x[0])), ee = err(rr.times, t.starts); return { b, ok: rr.ok, within: ee.filter(x => Math.abs(x) < 0.25).length, n: c.length, mae: mae(ee) }; });
    ok(q.every(x => x.ok && x.within === x.n && x.mae <= 0.1), `quick changes (${q.map(x => `${x.b * 0.5} s a chord: ${x.ok ? 'placed' : 'refused'}, ${x.within} of ${x.n} within 0.25 s`).join('; ')}): the shortest chord the page places is half a second (TQL_MIN_STEPS ${L.TQL_MIN_STEPS} steps)`);
  }
  /* 14. THE FREE GUESS (2026-12-10, Jonathan: "it is forcing me to put a chord chart"): the chords by listening with no
     chart given (tqlGuess), and the guess written as a chart (tqlChordsOverWords: the lead's join.py rule; tqlChordsOnly) */
  {
    const guess = s => L.tqlGuess(L.tqlFeatures(s.chans, s.fs));
    const names = g => g.map(c => c.name).join(' ');
    const within = (g, starts) => g.filter((c, i) => i < starts.length && Math.abs(c.start - starts[i]) <= 0.5).length;
    /* known progressions come back, each chord within 0.5 s of where it starts: majors and minors, in two keys */
    const runs = [[['G', 'D', 'Em', 'C'], 1], [['Bm', 'A', 'D', 'G'], 3], [['Am', 'F', 'C', 'G'], 4]].map(([p, seed]) => {
      const ch = song(p, 3, 4), sy = synth(ch, { seed }), g = guess(sy);
      return { p, g, n: ch.length, ok: names(g) === ch.map(c => c[0]).join(' ') && within(g, sy.starts) === ch.length && g.every((c, i) => c.end > c.start && (!i || c.start >= g[i - 1].end)) };
    });
    ok(runs.every(r => r.ok), `a known progression comes back by listening alone: ${runs.map(r => `${r.p.join(' ')} x3: ${r.ok ? `${r.n} of ${r.n} chords, in order, each within 0.5 s` : '✗ ' + names(r.g).slice(0, 60)}`).join('; ')}`);
    /* silence: no chords; a silent lead-in: the first chord where the music starts */
    const quiet = guess(synth(song(['G', 'C'], 2, 4), { seed: 5, silent: true }));
    const lead = synth(song(['G', 'C', 'D', 'G'], 1, 4), { seed: 6, lead: 4 }), gl = guess(lead);
    ok(quiet.length === 0 && gl.length === 4 && Math.abs(gl[0].start - 4) <= 0.5 && names(gl) === 'G C D G', `silence gives no chord (${quiet.length}); a 4 s silent lead-in: no chord in it, the first at ${gl[0] && gl[0].start} s (${names(gl)})`);
    /* chords hold: 2 s that fit Em only a little better than the G around them (made-up 12-note vectors, the G's and
       Em's notes mixed 48 / 52) stay G, as changing twice costs more than they gain; 2 s that are clearly Em change */
    {
      const N = 24, mk = mix => { const X = new Float32Array(N * 12), g = L.tqlTemplate('G'), e = L.tqlTemplate('Em');
        for(let t = 0; t < N; t++){ const w = t >= 8 && t < 16 ? mix : 0; for(let i = 0; i < 12; i++) X[t * 12 + i] = (1 - w) * g[i] + w * e[i]; }
        return { X, N, step: L.TQL_STEP, sec: N * L.TQL_STEP }; };
      const near = L.tqlGuess(mk(0.52)), far = L.tqlGuess(mk(1));
      ok(names(near) === 'G' && names(far) === 'G Em G', `chords hold: 2 s a hair nearer Em inside G stay G (${names(near)}); 2 s of Em change (${names(far)})`);
    }
    /* a blip: a chord of half a second between two long ones is dropped; nothing shorter than TQL_GUESS_MIN_SEC is left */
    const bl = synth([['G', 4], ['C', 0.5], ['G', 4], ['D', 4]], { seed: 8 }), gb = guess(bl);
    ok(names(gb) === 'G D' && gb.every(c => c.end - c.start >= 1), `a half-second chord between two of 4 s is a blip and goes (${names(gb)}); every chord left lasts a second or more`);
    /* the guess as a chart, on a hand-made guess (the join rule, character by character) */
    const G = [{ start: 0, end: 2, name: 'G' }, { start: 2, end: 4, name: 'C' }, { start: 4, end: 7, name: 'D' }, { start: 7, end: 8, name: 'Em' }, { start: 8, end: 11, name: 'G' }, { start: 11, end: 12, name: 'Bb' },
      { start: 12, end: 13, name: 'C' }, { start: 13, end: 14, name: 'D' }, { start: 14, end: 15, name: 'Em' }, { start: 15, end: 16, name: 'Am' }, { start: 16, end: 18, name: 'F#m' },
      { start: 18, end: 19, name: 'Bm' }, { start: 19, end: 20, name: 'A' }];
    const words = [{ text: 'Made up words for the first line', start: 4, end: 8 }, { text: 'and a second', start: 8 }, { text: '', start: null },
      { text: 'Heard with no time', start: null }, { text: 'Short end', start: 10.5, end: 14 }];
    const over = L.tqlChordsOverWords(words, G);
    const WANT = 'G   C\n\nD' + ' '.repeat(27) + 'Em\nMade up words for the first line\nG\nand a second\n\nHeard with no time\nG     D\nShort end\n\nEm   Am   F#m   Bm\nA';
    ok(over === WANT, 'over the words: the intro as a row of its own; the chord at the line\'s start at column 0 and a change at its share of the line (7 s of 4 to 8 s: column 24), moved on to the next word ("Em" over "line"); a line with no end ends at the next line\'s start (10.5 s: the change at 11 s is not over it); a line with no time gets no row; a blank line kept; two changes moved to the same word, the later wins ("D" over "end"); the outro 4 names a row, then the rest: ' + JSON.stringify(over).slice(0, 160));
    const qsl = QS.qsLines(over), rows = qsl.filter(l => l.kind === 'chords');
    ok(rows.length === 6 && qsl.filter(l => l.kind === 'words').map(l => l.s).join('|') === 'Made up words for the first line|and a second|Heard with no time|Short end',
      `the sheet's own line rules read it: ${rows.length} chord lines, the 4 lines of words as they were`);
    const only = L.tqlChordsOnly([...G.slice(0, 5), { start: 15, end: 17, name: 'Bbm' }, { start: 17, end: 18, name: 'Ebm' }, { start: 18, end: 19, name: 'C#m' }, { start: 19, end: 20, name: 'G#m' }, { start: 20, end: 21, name: 'Ab' }]);
    ok(only === 'G   C   D   Em\nG\n\nBbm   Ebm   C#m   G#m\nAb' && QS.qsLines(only).every(l => l.kind === 'chords' || l.kind === 'gap') && L.tqlChordsOnly([]) === '' && L.tqlChordsOverWords([], []) === '',
      `chord names alone: ${L.TQL_GUESS_ROW} a row, a blank line where the music stops for ${L.TQL_GUESS_GAP_SEC} s or more, every name a chord the sheet reads (sharps and flats too); none for no guess`);
  }
  return { out, L };
}

/* Broken copies of the code: each must turn at least one case red. */
const BREAKS = [
  ['the order not tested (confidence = fit alone)', 'const conf = order * fit;', 'const conf = fit;'],
  ['every placement kept, whatever its confidence', 'ok: c >= TQL_MIN_CONF', 'ok: true'],
  ['repeats in a row all start together', 'times[k++] = Math.round((a + (b - a) * r / n) * 100) / 100;', 'times[k++] = Math.round(a * 100) / 100;'],
  ['no minimum length for a chord', ', M = o.minSteps || TQL_MIN_STEPS;', ', M = 1;'],
  ['no silence allowed before the first chord', '    D2[0] = D[0];\n', '    D2[0] = NEG;\n'],
  ['the slash bass ignored', 'return { root, bass: bassPc == null ? root : bassPc, tones };', 'return { root, bass: root, tones };'],
  ['a minor chord heard as major', "if(t === 'm' || t === 'min'){ if(!i) third = 3; }", "if(t === 'm' || t === 'min'){ if(!i) third = 4; }"],
  ['frame times on the wrong rate', 'const at = (f * hop + nfft / 2) / rate, kk', 'const at = (f * hop + nfft / 2) / fs, kk'],
  ['the FFT frames not counted as work (review 7, R7-5)', 'f++; nf++;', 'f++;'],
  ['run(n) does not stop after n pieces', '        if(f < frames){ frame(); left--; continue; }', '        if(f < frames){ frame(); continue; }'],
  ['the page\'s job never looks at the clock (review 3, R3-2: pieces counted in units only)', 'while(!done && now() - t0 < TQS_LISTEN_MS) done', 'for(let u = 0; u < 24 && !done; u++) done'],
  ['the page\'s job looks at the clock too seldom (review 5)', 'const TQS_LISTEN_STEP = 8;', 'const TQS_LISTEN_STEP = 48;'],
  ['a unit of the downsampling far bigger than an FFT frame (review 5)', 'const PIECE = 2048;', 'const PIECE = 65536;'],
  ['the page\'s pieces twice as long (review 5)', 'const TQS_LISTEN_MS = 12;', 'const TQS_LISTEN_MS = 20;'],
  ['the switch off by default', 'const TQS_MARK_DEFAULT = true;', 'const TQS_MARK_DEFAULT = false;'],
  ['a seventh left out', "else if(n === 7) extra.push(seventh());", "else if(n === 7) void 0;"],
  ['a sung "repeat" taken for a mark (every word of the line not tested)', ": ts.every(ok)) return 'all';", ": true) return 'all';"],
  ['a part with no chord line not found', "if(part && !part.chords && !part.mark) take(", "if(false) take("],
  ['a short sung line taken for a heading anywhere (review 4, R4-1)', " || i <= firstChord || !lines[i - 1] || lines[i - 1].kind !== 'gap') return false;", ') return false;'],
  ['a bare part name under any chord line across a blank taken for its words (review 5, R5-2)', '    if(spaced) for(let j = i - 1;', '    for(let j = i - 1;'],
  ['"Pre Chorus", "Guitar Solo" not taken for a part\'s name (review 5, R5-2)', "const TQL_PART_WITH = new Set('guitar guitarra de pre post last double'.split(' '));", 'const TQL_PART_WITH = new Set();'],
  ['a footer under the last chord line makes the sheet "spaced" (review 7, R7-2)', "l.kind === 'chords' && i !== lastChord && lines[i + 1]", "l.kind === 'chords' && lines[i + 1]"],
  ['a part name across a blank taken for a heading in a sheet with a blank line under each chord line (review 5, R5-2)', "&& lines[i + 2] && lines[i + 2].kind === 'words' && !nameOnly(lines[i + 2].s));", '&& false);'],
  ['a footer after the last chord line taken for a verse (review 4, R4-2)', ' && block.last < lastChord && heldBy >= 2) take(', ' && heldBy >= 2) take('],
  ['a chord held across a blank line taken for a verse without its chords (review 4, R4-2)', ' && heldBy >= 2) take(', ') take('],
  ['a strumming box taken for chords read as words (review 4, R4-4)', "return n.size >= 2 && (sep ? 'sep' : nc && 'nc');", "return n.size >= 1 && (sep ? 'sep' : nc && 'nc');"],
  ['a line of chord names drawn as words not its part\'s chord line (the lead, review 7)', "if(l.kind === 'chords' || nc || drawn || (l.kind", "if(l.kind === 'chords' || nc || (l.kind"],
  ['tab not its part\'s chord line (review 7)', " || drawn || (l.kind === 'words' && tabOf(l.s))){", ' || drawn){'],
  ['the last line drawn as words named, not the first (review 7)', 'if(drawn && seen && !seen.drawn) seen.drawn', 'if(drawn && seen) seen.drawn'],
  ['a chord with a mark after it ("D*") not drawn as words (review 7, R7-4)', "\n    || (ws => ws.some(w => /[*~^!>]$/.test(w))", "\n    || (ws => false"],
  ['a part\'s name without a colon not a label ("Intro Am F C G", review 7)', '(?:\\s*[:–—-]|\\s+(?=\\S)))', '\\s*[:–—-])'],
  ['"%" on a line of its own not a mark (review 4, R4-4)', '    if(/^[\\s|:\\/]*%[\\s|:\\/%]*$/.test(s)) return true;\n', ''],
  ['a title that reads like a mark taken for one (review 4, R4-2)', '&& (i > firstChord || named(l.s));', ';'],
  ['the words of an a cappella part not taken as written (review 4, R4-1)', 'chords: !!(part && part.nc), nc: 0 };', 'chords: false, nc: 0 };'],
  ['[Capo 2] under a heading ends its part (review 4, R4-1)', "if(l.kind === 'head' && !nc && infoOf(l)){ endBlock(); return; }", "if(l.kind === 'head' && !nc && infoOf(l)){ endBlock(); endPart(); return; }"],
  ['"N.C." not taken as written (review 4, R4-1)', "if(l.kind === 'chords' || nc || drawn", "if(l.kind === 'chords' || drawn"],
  ['"NC" without dots not taken as N.C. (review 5, R5-3, G2)', '(?:[Nn]\\.\\s?[Cc]\\.?|NC)(?=', '(?:[Nn]\\.\\s?[Cc]\\.?)(?='],
  ['a held chord counted from the largest block before it, not its own (review 5, R5-3, G8)', ' if(block && block.nc) heldBy = block.nc;', ' if(block && block.nc) heldBy = Math.max(heldBy, block.nc);'],
  ['an N.C. line under a heading does not make its part written (review 5, R5-3, G16)', '    if(nc && part) part.nc = true;\n', ''],
  ['two chords left at the same hundredth (the page\'s times only never going back)', 'c[i] = Math.max(c[i], i ? c[i - 1] + 1 : 0);', 'c[i] = Math.max(c[i], i ? c[i - 1] : 0);'],
  /* the free guess (2026-12-10) */
  ['the guess: no cost for changing chord', 'const TQL_GUESS_PEN = 0.7;', 'const TQL_GUESS_PEN = 0;'],
  ['the guess: blips kept', 'const TQL_GUESS_MIN_SEC = 1;', 'const TQL_GUESS_MIN_SEC = 0;'],
  ['the guess: a silent step given a chord', '    silent[t] = any ? 0 : 1;', '    silent[t] = 0;'],
  ['the guess: a change not moved on to a word', 'marks.set(starts.find(s => s >= pos) ?? starts[starts.length - 1], c.name);', 'marks.set(pos, c.name);'],
  ['the guess: a line with no end not ended by the next line', 'guessEnd = Math.min(next == null ? Infinity : next, ', 'guessEnd = Math.min(Infinity, '],
  ['the guess: every name of a stretch on one row', "for(let i = 0; i < names.length; i += TQL_GUESS_ROW) out.push(names.slice(i, i + TQL_GUESS_ROW).join('   '));", "out.push(names.join('   '));"],
  ['the guess: no blank line where the music stops', "out.push(...tqlNameRows(run), ''); run = [];", 'out.push(...tqlNameRows(run)); run = [];'],
  ['the guess: no intro row before the first words', '    gap(prevEnd, a);\n', ''],
];

/* The page's features job (tqsListenFeatRun: pieces of about TQS_LISTEN_MS, then a turn of the event loop), timed by
   the gaps it leaves: each piece runs from one of its setTimeout calls firing to the next call (review 3, R3-2). The
   wall clock: printed only (a busy computer stretches every piece; review 5, N5-4: 9 of 132 runs failed under load). */
async function pieceTimes(L, chans, fs){
  const times = [];
  let mark = performance.now();
  L.performance = performance;
  L.setTimeout = (fn, ms) => { times.push(performance.now() - mark); return setTimeout(() => { mark = performance.now(); fn(); }, ms); };
  const feat = await L.tqsListenFeatRun(chans, fs, null, () => true);
  times.push(performance.now() - mark);
  return { times, feat };
}
/* The same pieces measured in WORK (review 5): the clock the page reads is the work its job has done (job.work(): input
   samples taken down, FFT frames made) at a slow computer's cost, so every run gives the same pieces, however busy the
   computer. WORK_MS: headless Chrome at CPU x4 took 4.9 to 5.4 s for a 6-minute 44.1 kHz stereo recording (2026-12-10,
   the header of tqsListenFeatRun), split as Node splits it (the downsampling about a third): 15.9 million samples x
   0.00012 ms + 7,766 frames x 0.45 ms = 5.4 s. A piece the page cuts short at TQS_LISTEN_MS (12) is then at most
   about 14.4 ms; one that does too much between looks at the clock (bigger steps, a unit that is not one, no look at
   the clock) is over 20. */
const WORK_MS = { sample: 0.00012, frame: 0.45 };
async function pieceWork(L, chans, fs){
  const real = vm.runInContext('tqlFeatJob', L);
  let job = null, mark = 0;
  const clock = () => { if(!job) return 0; const w = job.work(); return w.samples * WORK_MS.sample + w.frames * WORK_MS.frame; };
  const pieces = [];
  L.__workJob = (c, f, o) => (job = real(c, f, o));
  vm.runInContext('tqlFeatJob = __workJob', L);
  L.performance = { now: clock };
  L.setTimeout = (fn, ms) => { pieces.push(clock() - mark); return setTimeout(() => { mark = clock(); fn(); }, ms); };
  try {
    const feat = await L.tqsListenFeatRun(chans, fs, null, () => true);
    pieces.push(clock() - mark);
    return { pieces, feat, work: job.work() };
  } finally { L.__workJob = real; vm.runInContext('tqlFeatJob = __workJob', L); L.performance = performance; }
}
/* the case: every piece of the page's job on a 6-minute recording at most 20 ms of a slow computer's work; all its input
   samples and every FFT frame counted as work (review 7, R7-5: with the frames uncounted, two thirds of the job, the
   case still passed) */
async function pieceCase(L, s){
  const { pieces, feat, work } = await pieceWork(L, s.chans, s.fs), most = Math.max(...pieces);
  const frames = 1 + Math.floor((Math.floor(s.chans[0].length / Math.round(s.fs / L.TQL_RATE)) - L.TQL_NFFT) / L.TQL_HOP);
  return { ok: most <= 20 && !!feat && feat.N === Math.floor(s.sec / L.TQL_STEP) && work.samples === s.chans[0].length && work.frames === frames,
    name: `the page's features job on a 6-minute 44.1 kHz stereo recording, measured in work (${work.samples} samples, ${work.frames} FFT frames of ${frames}) at a slow computer's cost: ${pieces.length} pieces, the largest ${most.toFixed(1)} ms of work (at most 20; TQS_LISTEN_MS ${L.TQS_LISTEN_MS}): a key typed meanwhile waits no longer, however busy the computer` };
}
/* the 6-minute recording the piece case and the printed times use */
const SIX = () => { const ch = song(['G', 'D', 'Em', 'C', 'Am', 'F', 'C', 'G'], 45, 2); return { ch, s: synth(ch, { seed: 12, fs: 44100, stereo: true }) }; };

async function main(){
  const args = process.argv.slice(2);
  const src = readFileSync(join(ROOT, FILE), 'utf8');
  const t0 = Date.now();
  let res;
  try { res = runCases(src); }
  catch(e){ console.log('quick-song-listen-sim: the code would not run: ' + (e && e.stack || e)); return 1; }
  /* a 6-minute recording: the page's pieces in work (a case), and the times (printed, not a case: machines differ) */
  const six = SIX();
  {
    const L = res.L, { ch, s } = six;
    res.out.push(await pieceCase(L, s));
    const { times } = await pieceTimes(L, s.chans, s.fs), top = times.slice().sort((x, y) => y - x).slice(0, 3);
    const a = Date.now(), feat = L.tqlFeatures(s.chans, s.fs), b = Date.now(), p = L.tqlPlace(feat, ch.map(c => c[0])), c = Date.now();
    res.timing = `  · a ${(s.sec / 60).toFixed(1)}-minute recording at 44.1 kHz stereo, ${ch.length} chord names: features ${((b - a) / 1000).toFixed(2)} s in one run (${(times.reduce((x, y) => x + y, 0) / 1000).toFixed(2)} s in the page's ${times.length} pieces, the 3 longest ${top.map(x => x.toFixed(0)).join(', ')} ms by the clock), placement with its shuffles ${((c - b) / 1000).toFixed(2)} s in Node (confidence ${p.conf})`;
  }
  for(const r of res.out) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}`);
  console.log(res.timing);
  const fails = res.out.filter(r => !r.ok).length;
  console.log(`quick-song-listen-sim: ${res.out.length} cases, ${fails} failed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  let missed = 0;
  if(args.includes('--breaks')){
    console.log('\n== broken copies of ' + FILE + ' (each must turn at least one case red)');
    for(const [name, from, to] of BREAKS){
      const n = src.split(from).length - 1;
      if(n !== 1){ console.log(`  ✗ ${name}: its text is in ${FILE} ${n} times (must be once)`); missed++; continue; }
      let red = null;
      try {
        const b = runCases(src.replace(from, () => to));
        red = b.out.find(r => !r.ok);
        if(!red){ const pc = await pieceCase(b.L, six.s); if(!pc.ok) red = pc; }
      } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
      if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 100)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
    }
    console.log(`${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
  }
  return fails || missed ? 1 : 0;
}
if(resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) process.exitCode = await main();
