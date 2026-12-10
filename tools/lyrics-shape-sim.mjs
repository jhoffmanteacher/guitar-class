#!/usr/bin/env node
/* lyrics-shape-sim.mjs — the words by listening's pure part (lyrics/shape.js, quick songs stage 4, 2026-12-10), RUN in
   Node on made-up heard pieces: no model, no browser, well under a second. checks.mjs 1gd runs it and pins the case
   count (LYRICS_SHAPE_SIM_PIN).

     node tools/lyrics-shape-sim.mjs            every case; the last line is "lyrics-shape-sim: N cases, M failed"
     node tools/lyrics-shape-sim.mjs --breaks   also broken copies of lyrics/shape.js (each must turn a case red)

   The code is the page's own file run in a bare vm. The heard pieces are written here by hand, in English and in
   Spanish, the way Whisper hands them over ({ start, end, text }, a leading space, a closing period), with the junk
   Whisper is known to make up on music mixed in (openai/whisper discussion 679; arXiv 2501.11378; the scraibe list of
   subtitle credits): "Thanks for watching", "Please subscribe", the Amara.org credit in English and Spanish, "Gracias
   por ver", a web address, a copyright line, "[Music]" / "(música)" / "♪", a lone "Thank you" at the end, a line
   looping, a word looping inside a line, words heard in the silent lead-in. Every lyric here is made up.

   WHAT IS PROVED: the cleaning (control and text-direction characters, sound tags, speaker dash, "#", closing period
   and comma; "(oh yeah)" and "..." kept; accents, ¿ and ¡ kept); each junk kind dropped with its reason and listed, and
   the sung words around it kept; a "Thank you" in the middle of the song kept; one sung phrase a line (two sentences in
   a piece are two lines, a long piece cut at its comma or evenly, each line's start worked out and in order); a blank
   line at a gap of LY_GAP_SEC or more (a piece's end not trusted past its words), none at a shorter gap; loops (the
   same line again within LY_LOOP_SEC, more than LY_MAX_RUN times in a row, a phrase or one word over and over inside a
   line) cut, a chorus sung 4 times kept; pieces timed past the recording's end dropped as silence (R6-3); no chord line, heading or title in any result (the chart's OWN line rules,
   app/quicksongs.js qsLines, run over every result; a lyric "A" or "E" alone written small), no character the chart
   refuses (QS_CTRL_RE); the quiet stretches (lyFrames, lySilence, lyTrim: a silent lead-in and tail found in a made-up
   recording, a recording with no sound at all gives nothing to hear); the windows count (lyWindows: the pipeline's own
   walk); Auto's looks (lyLangWindows, lyLangPick) and the language choice (lyLangOf: anything unknown is Auto); bad
   input (no pieces, nulls, NaN starts, out-of-order pieces) never throws; the same input gives the same answer. */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'lyrics/shape.js';
const NAMES = ['lyShape', 'lyClean', 'lyJunk', 'lyDeloop', 'lySplit', 'lyNotChords', 'lyKey', 'lyMono', 'lyFrames', 'lySilence', 'lyTrim',
  'lyWindows', 'lyLangOf', 'lyLangWindows', 'lyLangPick', 'LY_GAP_SEC', 'LY_MAX_RUN', 'LY_LOOP_SEC', 'LY_MAX_REPEAT', 'LY_MAX_WORD',
  'LY_LINE_MAX_WORDS', 'LY_FRAME_SEC', 'LY_WIN_SEC', 'LY_STRIDE_SEC'];

function load(src){
  const box = {};
  vm.createContext(box);
  vm.runInContext(src + '\n;this.__ly = {' + NAMES.join(', ') + '};', box, { filename: FILE });
  return box.__ly;
}
/* The chart's own line rules (app/quicksongs.js: qsLines, QS_CTRL_RE), never a copy. */
function chart(){
  const box = { window: {} };
  vm.createContext(box);
  vm.runInContext(readFileSync(join(ROOT, 'app/quicksongs.js'), 'utf8') + '\n;this.__qs = { qsLines, QS_CTRL_RE, QS_MAX_TEXT };', box, { filename: 'app/quicksongs.js' });
  return box.__qs;
}
const QS = chart();
const bs = String.fromCharCode(92);
const ch = n => String.fromCharCode(n);

/* Pieces: [start, end, text] → [{ start, end, text }] with Whisper's leading space. */
const P = rows => rows.map(([start, end, text]) => ({ start, end, text: ' ' + text }));
const words = r => r.lines.filter(l => l.text).map(l => l.text);
const whys = r => r.dropped.map(d => d.why + ':' + d.text);

function runCases(src){
  const L = load(src), out = [];
  const ok = (cond, name) => out.push({ ok: !!cond, name });
  const every = [];
  const shape = (segs, o) => { const r = L.lyShape(segs, o); every.push(r); return r; };

  /* 1. an English song: lines, starts, a blank line at the gap, the credit and the lone "Thank you" dropped */
  {
    const r = shape(P([
      [0.0, 4.2, 'Morning light across the kitchen floor.'],
      [4.6, 8.9, 'Coffee cooling where you left it by the door.'],
      [9.3, 13.0, 'I keep the radio low, I keep the window wide.'],
      [21.0, 24.5, 'Oh, the river knows my name.'],
      [24.9, 28.0, 'Oh, the river knows my name.'],
      [29.0, 31.0, 'Thanks for watching!'],
      [31.5, 33.0, 'Thank you.'],
    ]), { durSec: 34 });
    ok(r.text === 'Morning light across the kitchen floor\nCoffee cooling where you left it by the door\nI keep the radio low, I keep the window wide\n\nOh, the river knows my name\nOh, the river knows my name',
      'an English song: one phrase a line, the closing periods gone, a blank line at the 8 s gap, the chorus twice: ' + JSON.stringify(r.text).slice(0, 80));
    ok(JSON.stringify(r.lines.map(l => l.start)) === JSON.stringify([0, 4.6, 9.3, null, 21, 24.9]), 'each line keeps its start second (the blank line none): ' + JSON.stringify(r.lines.map(l => l.start)));
    ok(JSON.stringify(whys(r)) === JSON.stringify(['credit:Thanks for watching!', 'filler:Thank you']), '"Thanks for watching!" dropped as a credit, the lone "Thank you" at the end as filler, both listed: ' + JSON.stringify(whys(r)));
  }
  /* 2. a Spanish song: accents, ¿ and ¡ kept; the Amara credit, "Gracias por ver" and the lone "Gracias" dropped */
  {
    const r = shape(P([
      [0.5, 3.0, 'Subtítulos realizados por la comunidad de Amara.org'],
      [6.2, 10.1, '¿Dónde está la canción que cantábamos ayer?'],
      [10.4, 14.0, '¡Ay, corazón! No me dejes de querer.'],
      [14.3, 18.2, 'Mañana el sol saldrá por la montaña.'],
      [19.0, 21.0, 'Gracias por ver el video.'],
      [22.0, 23.0, 'Gracias.'],
    ]), { durSec: 24 });
    ok(words(r).join('|') === '¿Dónde está la canción que cantábamos ayer?|¡Ay, corazón! No me dejes de querer|Mañana el sol saldrá por la montaña',
      'a Spanish song: accents, ¿ and ¡ kept, a closing "?" kept, the closing period gone: ' + words(r).join(' | ').slice(0, 90));
    ok(JSON.stringify(r.dropped.map(d => d.why)) === JSON.stringify(['credit', 'credit', 'filler']), 'the Amara.org credit and "Gracias por ver el video" dropped as credits, the lone "Gracias" at the end as filler: ' + JSON.stringify(whys(r)));
  }
  /* 3. credits, one at a time between two sung lines: each dropped, the sung lines kept */
  {
    const credits = ['Please subscribe to my channel.', 'Subtitles by the Amara.org community', 'Transcribed by ESO, translated by —',
      'www.example-lyrics.com', 'Visit https://example.org for more', '© 2019 Made Up Records', 'Copyright 2021, all rights reserved.',
      'Thank you so much for watching!', 'Thanks for listening.', 'Like and share!', '¡Suscríbete al canal!', 'Suscríbanse y denle like',
      'Subtitulado por la comunidad de Amara.org', 'Subtítulos en español de Amara.org', 'Más información www.alimmenta.com',
      'Gracias por escuchar', 'No olvides darle like y suscribirte', 'Untertitel im Auftrag des ZDF', 'Sous-titres réalisés par la communauté d\'Amara.org',
      'Captions by an example company', 'Dale like al video', 'Subtítulos por una persona de ejemplo'];
    const miss = credits.filter(c => {
      const r = shape(P([[1, 4, 'We sang it in the morning'], [5, 7, c], [8, 11, 'We sang it in the night']]), { durSec: 12 });
      return !(words(r).join('|') === 'We sang it in the morning|We sang it in the night' && r.dropped.length === 1 && r.dropped[0].why === 'credit');
    });
    ok(!miss.length, `${credits.length - miss.length} of ${credits.length} made-up credits (English, Spanish, German, French, web addresses, ©) dropped as credits, the sung lines either side kept` + (miss.length ? ': missed ' + JSON.stringify(miss) : ''));
    const sung = ['Thank you for the summer, thank you for the rain', 'Subway lights are flashing', 'I like the way you share your bread', 'Gracias a la vida que me ha dado tanto',
      'Like a river to the sea', 'Mira la luna', 'The end of the road is where I start', 'You watched the rain all night'];
    const lost = sung.filter(t => L.lyJunk(L.lyClean(t)));
    ok(!lost.length, `${sung.length - lost.length} of ${sung.length} sung lines that share a word with a credit ("thank you for", "like", "gracias a la vida", "subway") kept` + (lost.length ? ': dropped ' + JSON.stringify(lost) : ''));
  }
  /* 4. sound tags and ♪ */
  {
    const r = shape(P([[0, 2, '[Music]'], [2, 4, '♪♪'], [4, 6, '(música)'], [6, 8, '*applause*'], [8, 10, '[MUSIC PLAYING]'], [10, 12, '(guitar strumming)'],
      [12, 15, '♪ Hold on to the light ♪'], [15, 18, 'Hold on (oh yeah), hold on'], [18, 21, '(Música de fondo) Ven a bailar conmigo']]), { durSec: 22 });
    ok(words(r).join('|') === 'Hold on to the light|Hold on (oh yeah), hold on|Ven a bailar conmigo', 'sound tags and ♪ out ("[Music]", "(música)", "*applause*", "(guitar strumming)", "(Música de fondo)"), sung words in brackets kept ("(oh yeah)"): ' + words(r).join(' | '));
    ok(r.dropped.length === 6 && r.dropped.every(d => d.why === 'tag'), `a piece that was only tags listed as a tag (${r.dropped.length} of 6): ` + JSON.stringify(whys(r)).slice(0, 120));
  }
  /* 5. cleaning one line */
  {
    const c = [
      ['- Hold my hand.', 'Hold my hand'], ['— Ven aquí.', 'Ven aquí'], ['# Hashtag love', 'Hashtag love'], ['Wait for me...', 'Wait for me...'],
      ['Are you there?', 'Are you there?'], ['Run,', 'Run'], ['  two   spaces\there  ', 'two spaces here'], ['Cafe' + ch(0x301) + ' con leche.', 'Café con leche'],
      ['Left' + ch(0x202e) + 'right' + ch(0x200b) + ' side' + ch(0xfeff), 'Leftright side'], ['Line' + ch(0x2028) + 'two', 'Line two'], ['A' + ch(0) + 'B' + ch(0x7) + 'C', 'ABC'],
      ['soft' + ch(0xad) + 'ly', 'softly'], ['Mr. Brown.', 'Mr. Brown'],
    ];
    const bad = c.filter(([a, b]) => L.lyClean(a) !== b);
    ok(!bad.length, `${c.length - bad.length} of ${c.length} lines cleaned (speaker dash, "#", "...", "?", closing comma, spaces and tabs, NFC accents, text-direction and zero-width marks, line separator, control characters, soft hyphen)` + (bad.length ? ': ' + JSON.stringify(bad.map(([a]) => [a, L.lyClean(a)])) : ''));
  }
  /* 6. silence: a piece heard in the silent lead-in or a silent gap dropped; the frames themselves */
  {
    const fs = 16000, sec = 40, mono = new Float32Array(fs * sec);
    let seed = 5;
    const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296 - 0.5; };
    for(let i = 0; i < mono.length; i++){ const t = i / fs; if((t >= 6 && t < 20) || (t >= 26 && t < 36)) mono[i] = 0.3 * Math.sin(2 * Math.PI * 220 * t) + 0.05 * rnd(); else mono[i] = 0.00001 * rnd(); }
    const db = L.lyFrames(mono, fs), s = L.lySilence(db), trim = L.lyTrim(s.silent, sec);
    ok(db.length === sec / L.LY_FRAME_SEC && trim && trim.from === 5.5 && trim.to === 36.5, `the quiet stretches: ${db.length} frames, the sound heard from ${trim && trim.from} s to ${trim && trim.to} s (6 to 36 with half a second either side)`);
    const r = shape(P([[0.5, 3.5, 'Ooh, I saw you there'], [7, 10, 'Walking in the rain again'], [21, 24.5, 'I said I love you'], [27, 30, 'Walking in the rain again']]), { silent: s.silent, durSec: sec });
    ok(words(r).join('|') === 'Walking in the rain again|Walking in the rain again' && r.dropped.length === 2 && r.dropped.every(d => d.why === 'silence'),
      'words heard in the silent lead-in and in a silent gap dropped as silence, the sung lines kept: ' + JSON.stringify(whys(r)));
    /* review 6, R6-3: Whisper times what it makes up in the zero-padded last window past the recording's end */
    const past = shape(P([[27, 30, 'Walking in the rain again'], [36.6, 38, 'See you'], [41, 43, 'In the next one'], [52, 55, 'I hope you liked it']]), { silent: s.silent, durSec: sec });
    ok(words(past).join('|') === 'Walking in the rain again' && JSON.stringify(past.dropped.map(d => d.why)) === JSON.stringify(['silence', 'silence', 'silence']),
      'pieces timed in the silent tail and past the recording\'s end (41 s and 52 s of a 40 s recording) dropped as silence: ' + JSON.stringify(whys(past)));
    const r2 = shape(P([[0.5, 3.5, 'Ooh, I saw you there']]), { durSec: sec });
    ok(words(r2).length === 1, 'without the frames, nothing is dropped for silence');
    const quiet = L.lyTrim(L.lySilence(L.lyFrames(new Float32Array(fs * 3), fs)).silent, 3);
    ok(quiet === null, 'a recording with no sound at all: nothing to hear (null)');
    const stereo = L.lyMono([Float32Array.from([1, 0.5, 0]), Float32Array.from([0, 0.5, 1])]);
    ok(Array.from(stereo).join(',') === '0.5,0.5,0.5', 'two channels averaged to one: ' + Array.from(stereo).join(','));
  }
  /* 7. filler: a "Thank you" first or last dropped, one in the middle kept */
  {
    const r = shape(P([[0, 1.5, 'Thank you.'], [2, 5, 'Hold me close tonight'], [5.5, 7, 'Thank you'], [7.5, 11, 'For every single day'], [12, 13, 'Bye.'], [13.5, 14, 'You']]), { durSec: 15 });
    ok(words(r).join('|') === 'Hold me close tonight|Thank you|For every single day', 'a lone "Thank you" first, "Bye" and "You" last dropped as filler; a "Thank you" between sung lines kept: ' + words(r).join(' | '));
    const only = shape(P([[0, 1, 'Thank you.']]), { durSec: 2 });
    ok(only.text === '' && only.lines.length === 0 && only.dropped.length === 1, 'a recording where only "Thank you." was heard: no words, one listed as dropped');
  }
  /* 8. loops */
  {
    const seven = P([1, 4, 7, 10, 13, 16, 19].map(t => [t, t + 2.5, 'Round and round we go']));
    const r = shape(seven, { durSec: 22 });
    ok(words(r).length === L.LY_MAX_RUN && r.dropped.length === 7 - L.LY_MAX_RUN && r.dropped.every(d => d.why === 'loop'), `the same line 7 times in a row: ${words(r).length} kept (LY_MAX_RUN ${L.LY_MAX_RUN}), ${r.dropped.length} dropped as a loop`);
    const four = shape(P([1, 4, 7, 10].map(t => [t, t + 2.5, 'Round and round we go'])), { durSec: 14 });
    ok(words(four).length === 4 && !four.dropped.length, 'a chorus line sung 4 times in a row: all 4 kept');
    const soon = shape(P([[1, 1.5, 'Never let me go'], [1.6, 3, 'Never let me go.'], [5.5, 8, 'Hold me']]), { durSec: 9 });
    ok(words(soon).join('|') === 'Never let me go|Hold me' && soon.dropped.length === 1 && soon.dropped[0].why === 'loop', `the same line again 0.6 s after it started (under LY_LOOP_SEC ${L.LY_LOOP_SEC}): dropped as a loop`);
    const phrase = L.lyDeloop(Array(9).fill('I love you').join(' ') + ' forever');
    ok(phrase === Array(L.LY_MAX_REPEAT).fill('I love you').join(' ') + ' forever', `a phrase 9 times inside a line: cut to ${L.LY_MAX_REPEAT} (${phrase.split(' ').length} words)`);
    const one = L.lyDeloop(Array(20).fill('na').join(' ') + ' hey');
    ok(one === Array(L.LY_MAX_WORD).fill('na').join(' ') + ' hey', `one word 20 times inside a line: cut to ${L.LY_MAX_WORD}`);
    const keep = L.lyDeloop('na na na na, hey hey, goodbye');
    ok(keep === 'na na na na, hey hey, goodbye', 'a line that repeats a little ("na na na na, hey hey") left as it is');
    const r2 = shape(P([[0, 30, Array(40).fill('la').join(' ')]]), { durSec: 31 });
    ok(words(r2).join(' ').split(' ').length === L.LY_MAX_WORD, 'a 30-second piece of 40 "la": one line of ' + L.LY_MAX_WORD);
  }
  /* 9. one sung phrase a line */
  {
    const r = shape(P([[10, 18, 'We drove all night. The sea was grey and wide.']]), { durSec: 20 });
    ok(words(r).join('|') === 'We drove all night|The sea was grey and wide' && r.lines[1].start > 10 && r.lines[1].start < 18,
      `two sentences in one piece: two lines, the second starting inside the piece (${r.lines[1] && r.lines[1].start} s)`);
    const short = shape(P([[10, 14, 'Oh no. Not again, my friend.']]), { durSec: 20 });
    ok(words(short).length === 1, 'a two-word sentence is not made a line of its own: ' + words(short).join(' | '));
    const long = 'When the summer ends and the leaves come down, I will walk the road that takes me back to my old town';
    const r2 = shape(P([[30, 40, long]]), { durSec: 41 });
    ok(words(r2).join('|') === 'When the summer ends and the leaves come down|I will walk the road that takes me back to my old town', `a ${long.split(' ').length}-word piece cut at its comma: ` + words(r2).join(' | '));
    const flat = Array.from({ length: 30 }, (_, i) => 'word' + i).join(' ');
    const r3 = shape(P([[0, 15, flat]]), { durSec: 16 });
    ok(words(r3).length === 3 && words(r3).every(w => w.split(' ').length <= L.LY_LINE_MAX_WORDS) && words(r3).join(' ') === flat,
      `a 30-word piece with no comma: ${words(r3).length} lines of ${words(r3).map(w => w.split(' ').length).join(', ')} words (at most LY_LINE_MAX_WORDS ${L.LY_LINE_MAX_WORDS}), no word lost`);
    const st = r3.lines.map(l => l.start);
    ok(st.every((x, i) => !i || x > st[i - 1]) && st[0] === 0 && st[st.length - 1] < 15, 'the cut lines\' starts in order inside the piece: ' + JSON.stringify(st));
  }
  /* 10. blank lines */
  {
    const r = shape(P([[0, 3, 'First line here'], [3.5, 6, 'Second line here'], [8.5, 11, 'Third line here'], [11.5, 14, 'Fourth line here']]), { durSec: 15 });
    ok(!r.lines.some(l => !l.text), 'gaps under LY_GAP_SEC: no blank line');
    const g = shape(P([[0, 3, 'First line here'], [6.2, 9, 'After a gap']]), { durSec: 10 });
    ok(g.lines.length === 3 && g.lines[1].text === '', `a gap of ${6.2 - 3} s (LY_GAP_SEC ${L.LY_GAP_SEC}): a blank line`);
    const lng = shape(P([[10, 40, 'Hold on'], [41, 44, 'The verse goes on']]), { durSec: 45 });
    ok(lng.lines.length === 3 && lng.lines[1].text === '', 'a 2-word piece Whisper closed 30 s later: its end not trusted, a blank line before the next (it started 31 s after)');
    const noEnd = shape([{ start: 2, end: null, text: ' Open ended line' }, { start: 3, end: undefined, text: ' Next line' }], { durSec: 5 });
    ok(words(noEnd).length === 2 && !noEnd.lines.some(l => !l.text), 'pieces the model did not close (end null): their end is the next start, no throw');
  }
  /* 11. the chart reads every result as words */
  {
    const r = shape(P([[0, 1, 'A'], [2, 3, 'E'], [4, 5, 'Am I wrong'], [6, 7, 'C D'], [8, 9, 'Bb'], [10, 11, 'Do re mi']]), { durSec: 12 });
    ok(words(r).join('|') === 'a|e|Am I wrong|c D|bb|Do re mi', 'lines the chart would read as chords ("A", "E", "C D", "Bb") get a small first letter; "Am I wrong" and "Do re mi" left: ' + words(r).join(' | '));
    const kinds = new Set(), refused = [];
    for(const x of every.concat([r])){
      for(const l of QS.qsLines(x.text)) kinds.add(l.kind);
      if(QS.QS_CTRL_RE.test(x.text)) refused.push(x.text.slice(0, 30));
    }
    ok([...kinds].every(k => k === 'words' || k === 'gap') && !refused.length, `${every.length + 1} results read with the chart's own line rules (app/quicksongs.js qsLines): only ${[...kinds].sort().join(' and ')} lines, no chord line, heading or title; none has a character QS_CTRL_RE refuses`);
  }
  /* 12. windows, languages */
  {
    const w = [[10, 1], [30, 1], [30.01, 2], [50, 2], [50.5, 3], [240, 12], [360, 18]].map(([s, n]) => [s, n, L.lyWindows(s)]);
    ok(w.every(([, n, g]) => n === g), 'windows the engine hears (30 s, each the next 20 s on): ' + w.map(([s, n, g]) => `${s} s → ${g}${g === n ? '' : ' (want ' + n + ')'}`).join(', '));
    ok(L.lyLangOf('auto') === null && L.lyLangOf('en') === 'english' && L.lyLangOf('es') === 'spanish' && L.lyLangOf('fr') === null && L.lyLangOf('__proto__') === null && L.lyLangOf(undefined) === null,
      'the language choice: Auto none, English, Spanish; anything else (fr, __proto__, nothing) is Auto');
    const lw = L.lyLangWindows(200), one = L.lyLangWindows(20);
    ok(lw.length === 3 && lw.every(x => x.to - x.from === L.LY_WIN_SEC && x.from >= 0 && x.to <= 200) && lw[0].from < lw[1].from && lw[1].from < lw[2].from && one.length === 1 && one[0].to === 20,
      'Auto asks at 3 windows spread over a 200 s stretch, ' + JSON.stringify(lw) + '; a 20 s stretch: one window, the whole of it');
    ok(L.lyLangPick([2.5, -0.4, 1]) === 'es' && L.lyLangPick([-3, 0.5, 0.5]) === 'en' && L.lyLangPick([]) === 'en' && L.lyLangPick([NaN, 1]) === 'es',
      'Auto\'s answer: the sum of the looks\' log odds (Spanish over English) decides; no answer or a tie is English');
  }
  /* 13. bad input never throws; the same input gives the same answer */
  {
    let threw = '';
    const bad = [null, undefined, [], [null], [{}], [{ start: NaN, end: 2, text: 'x' }], [{ start: -1, end: 2, text: 'x' }], [{ start: 1, end: 0.5, text: 'Backwards end here' }],
      [{ start: 3, end: 4, text: 7 }], 'text', [{ start: '2', end: '3', text: ' Strings for numbers' }]];
    for(const b of bad){ try { L.lyShape(b, {}); L.lyShape(b); } catch(e){ threw += String(e && e.message || e) + '; '; } }
    ok(!threw, `${bad.length} kinds of bad input (none, nulls, NaN or negative starts, an end before its start, a number for text, strings for numbers): no throw` + (threw ? ': ' + threw : ''));
    const out1 = L.lyShape(P([[0, 3, 'One line here'], [5, 8, 'Two lines here'], [4, 4.5, 'Out of order']]), { durSec: 9 });
    ok(words(out1).join('|') === 'One line here|Out of order|Two lines here', 'pieces out of order put in order by their starts');
    const a = JSON.stringify(L.lyShape(P([[0, 3, 'Same in, same out.'], [9, 12, 'Again.']]), { durSec: 13 })), b2 = JSON.stringify(L.lyShape(P([[0, 3, 'Same in, same out.'], [9, 12, 'Again.']]), { durSec: 13 }));
    ok(a === b2, 'the same input gives the same answer');
  }
  return { out, L };
}

/* Broken copies of lyrics/shape.js: each must turn at least one case red. */
const BREAKS = [
  ['credits not dropped', "if(junk){ drop(g, junk, text); continue; }", "if(false){ drop(g, junk, text); continue; }"],
  ['a Spanish subtitle credit not known', '/\\bamara ?org\\b/, /\\bsubt[ií]tul/', '/\\bamara ?org\\b/'],
  ['a web address not a credit', "if(/https?:|www\\.|\\b[a-z0-9-]+\\.(?:com|net|org|tv|es|mx)\\b|©/i.test(raw)) return 'credit';", ''],
  ['silence not tested', 'return n > 0 && s / n >= 0.8;', 'return false;'],
  ['frames past the recording\'s end not counted (R6-3)', "for(let f = a; f < b; f++){ n++; s += f < silent.length ? silent[f] : 1; }", "for(let f = a; f < b && f < silent.length; f++){ n++; s += silent[f]; }"],
  ['the lone "Thank you" at the end kept', "while(keep.length && LY_FILLER.has(lyKey(keep[keep.length - 1].text)))", "while(false)"],
  ['a "Thank you" dropped anywhere (not only first or last)', "    keep.push(Object.assign({}, g, { text: lyDeloop(text) }));", "    if(!LY_FILLER.has(lyKey(text))) keep.push(Object.assign({}, g, { text: lyDeloop(text) })); else drop(g, 'filler', text);"],
  ['no limit on a line in a row', 'if(soon || run > LY_MAX_RUN){', 'if(soon){'],
  ['a line again too soon kept', 'const soon = same && l.start - prev.start < LY_LOOP_SEC;', 'const soon = false;'],
  ['a phrase looping inside a line kept', 'if(reps > most){', 'if(false){'],
  ['sound tags kept', "s = s.replace(/\\[[^\\]]*\\]/g, ' ');", ''],
  ['every bracketed text taken for a sound tag', "LY_SOUND_RE.test(String(a != null ? a : b).trim()) ? ' ' : m", "' '"],
  ['text-direction marks kept', "replace(LY_CTRL_RE, '')", "replace(/[" + bs + "u0000-" + bs + "u0008]/g, '')"],
  ['the closing period kept', ".replace(/([^.])\\.$/, '$1')", ''],
  ['no blank line at a gap', 'if(i && l.start - out[i - 1].end >= LY_GAP_SEC)', 'if(false)'],
  ['a piece\'s end always trusted', 'end: Math.min(nextAt, Math.max(sung, start))', 'end: nextAt'],
  ['two sentences in a piece left on one line', "if(words(a) >= 3 && words(rest) >= 3){", "if(false){"],
  ['a long piece not cut', 'if(ws.length <= LY_LINE_MAX_WORDS){ out.push(p); return; }', 'out.push(p); return;'],
  ['a cut line starts with its piece', 'const start = g.start + span * p.at,', 'const start = g.start,'],
  ['a lyric "A" left for the chart to read as a chord', 'res.push({ text: lyNotChords(l.text),', 'res.push({ text: l.text,'],
  ['the lead-in pad not added', 'const from = Math.max(0, a * LY_FRAME_SEC - LY_EDGE_PAD_SEC)', 'const from = Math.max(0, a * LY_FRAME_SEC)'],
  ['silence measured from the loudest frame', 'sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))]', 'sorted[sorted.length - 1] + 50'],
  ['windows counted without the overlap', 'const jump = LY_WIN_SEC - 2 * LY_STRIDE_SEC;', 'const jump = LY_WIN_SEC;'],
  ['Auto decided by the first look alone', "const sum = (odds || []).filter(x => isFinite(x)).reduce((a, x) => a + x, 0);", "const sum = (odds || [])[0] || 0;"],
  ['an unknown language choice passed on', 'return Object.prototype.hasOwnProperty.call(LY_LANGS, choice) ? LY_LANGS[choice] : null;', 'return LY_LANGS[choice] || choice || null;'],
  ['pieces not put in order', '    .sort((a, b) => a.start - b.start);\n', '\n'],
];

function main(){
  const args = process.argv.slice(2);
  const src = readFileSync(join(ROOT, FILE), 'utf8');
  const t0 = Date.now();
  let res;
  try { res = runCases(src); }
  catch(e){ console.log('lyrics-shape-sim: the code would not run: ' + (e && e.stack || e)); return 1; }
  for(const r of res.out) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}`);
  const fails = res.out.filter(r => !r.ok).length;
  console.log(`lyrics-shape-sim: ${res.out.length} cases, ${fails} failed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  let missed = 0;
  if(args.includes('--breaks')){
    console.log('\n== broken copies of ' + FILE + ' (each must turn at least one case red)');
    for(const [name, from, to] of BREAKS){
      const n = src.split(from).length - 1;
      if(n !== 1){ console.log(`  ✗ ${name}: its text is in ${FILE} ${n} times (must be once)`); missed++; continue; }
      let red = null;
      try { red = runCases(src.replace(from, () => to)).out.find(r => !r.ok); } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
      if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 100)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
    }
    console.log(`${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
  }
  return fails || missed ? 1 : 0;
}
if(resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) process.exitCode = main();
