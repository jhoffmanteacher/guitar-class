/* tools/song-build/card-v2.mjs — the CARD MODE of tools/new-playalong.mjs for a spec with "specVersion": 2 (2026-12-17,
   work order "play-along builder", Part 1). The fields and what is written: new-playalong.mjs's header, "SPEC VERSION 2".
   It types what every song since ca-89 had typed by hand: ONE private file (no slow tier), a beat map, the
   Lyrics/Chords view on a PRIVATE sheet, songLang, custom shapes with fingers, stabs and rests, held-shape arpeggios,
   6/4, and every pin a new song moves. Nothing is written until the validator (spec-v2.mjs) passes and, without
   --dry-run, the audio is in place. Never sw.js, never audio/, never a lyric. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, rmSync, copyFileSync } from 'node:fs';
import { join, basename, isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { addSongFile, songFilesDir, readSongFiles, SONG_ID_RE } from '../song-files.mjs';
import { model } from './spec-v2.mjs';
import { partJs, PART_NAMES, EXPECT_END } from './parts.mjs';
import { runLevelPy } from './level.mjs';
import { remeter } from './meters.mjs';

const NUM_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
const NUM_ES = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis'];
const LABEL_ES = { Intro: 'Intro', Chorus: 'Coro', Interlude: 'Interludio', Solo: 'Solo', Bridge: 'Puente', Ending: 'Final', Outro: 'Final', Break: 'Pausa', 'Pre-Chorus': 'Pre-coro', Riff: 'Riff' };
const labelEs = (l) => LABEL_ES[l] || (/^Verse( \d+)?$/.test(l) ? l.replace('Verse', 'Estrofa') : /^Chorus \d+$/.test(l) ? l.replace('Chorus', 'Coro') : /^Solo \d+$/.test(l) ? l : null);
const list = (xs, and) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ` ${and} ` + xs[xs.length - 1];
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const wrap = (text, ind, w = 112) => {
  const out = []; let line = '';
  const pre = () => out.length ? ind + '   ' : ind;
  for (const word of String(text).trim().split(/\s+/)) {
    if ((pre() + line + ' ' + word).length > w && line) { out.push(pre() + line); line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) out.push(pre() + line);
  return out.join('\n');
};
/* "Intro" -> the intro / la intro; "Verse 1" -> verse 1 / la estrofa 1 (a section named in a sentence). */
const theEn = (l) => /^(Verse|Chorus|Solo|Bridge|Part)\b/.test(l) ? l.toLowerCase() : 'the ' + l.toLowerCase();
const femEs = (l) => /^(Intro|Estrofa|Parte)\b/.test(l);   // la intro, la estrofa; el coro, el tema, el puente, el final, el solo
const theEs = (l) => (femEs(l) ? 'la ' : 'el ') + l.toLowerCase();
/* A songsSongKey (app/explore.js) of a title: accents and case folded, every run of other characters one space. */
const songKey = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export async function runV2(c) {
  const { S, ROOT, HERE, DRY, FROM, rd, die, fb } = c;
  const SHEET = c.sheet;   // --sheet <pdf>: the lyric sheet to put on SONG_FILES as S.lyricsSheet
  for (const k of ['song', 'artist', 'slug', 'fileSlug', 'key', 'bpm', 'feltBpm', 'beatsPerBar', 'anchor', 'durationSec', 'sections', 'songLang'])
    if (S[k] == null) die(`the spec has no "${k}"`);
  const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const date = S.date || localDay(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) die(`"date" must be YYYY-MM-DD (got ${JSON.stringify(date)})`);

  /* ── the validator: everything refused at once, nothing written ── */
  /* THE PARTS (solos S5): "parts" names part files, a path relative to the spec's own folder (or absolute) */
  const partTexts = {};
  for (const [k, v] of Object.entries(S.parts && typeof S.parts === 'object' && !Array.isArray(S.parts) ? S.parts : {})) {
    const f = typeof v === 'string' && v.trim() ? (isAbsolute(v) ? v : join(c.specDir || '.', v)) : null;
    if (f && existsSync(f)) partTexts[k] = readFileSync(f, 'utf8');
  }
  const { refusals, m } = model(S, fb, { partTexts });
  const hz = S.hz || 440;
  const fileName = `${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${hz}hz-full.mp3`;
  const audioId = S.audioId || fileName.replace(/\.mp3$/, '').toLowerCase();
  if (!SONG_ID_RE.test(audioId)) refusals.push(`The file's id "${audioId}" is not ${SONG_ID_RE}: pick a fileSlug of lower-case letters, digits and dashes.`);
  let listed = {};
  try { listed = readSongFiles(ROOT); } catch (e) { refusals.push(e.message); }
  if (listed[audioId] && listed[audioId].file !== fileName) refusals.push(`"${audioId}" is already on the SONG_FILES list for ${listed[audioId].file}.`);
  if (existsSync(join(ROOT, 'audio', fileName))) refusals.push(`audio/${fileName} is in the public folder: a new song is private, never in audio/.`);
  if (S.lyricsSheet != null) {
    if (!SONG_ID_RE.test(S.lyricsSheet) || !/-lyrics-sheet$/.test(S.lyricsSheet)) refusals.push(`"lyricsSheet" is the sheet's SONG_FILES id, like "${S.fileSlug}-lyrics-sheet" (no "private:").`);
    else if (!listed[S.lyricsSheet] && !SHEET) refusals.push(`The lyric sheet "${S.lyricsSheet}" is not on the SONG_FILES list: give its pdf with --sheet <file>.pdf (named ${S.lyricsSheet}.pdf).`);
    if (SHEET && basename(SHEET) !== S.lyricsSheet + '.pdf') refusals.push(`--sheet ${SHEET}: the pdf must be named ${S.lyricsSheet}.pdf (its SONG_FILES name).`);
  } else if (SHEET) refusals.push('--sheet without "lyricsSheet" in the spec.');
  const onSongs = S.library !== false || S.alsoOnSongs === true;
  const explore = rd('app/explore.js');
  const key = songKey(S.song);
  const hasGenre = new RegExp(`'${key}'`).test(explore.slice(explore.indexOf('const SONG_GENRES = {'), explore.indexOf('};', explore.indexOf('const SONG_GENRES = {'))));
  const hasLevel = new RegExp(`'${key}'`).test(explore.slice(explore.indexOf('const SONG_LEVELS = {'), explore.indexOf('};', explore.indexOf('const SONG_LEVELS = {'))));
  if (onSongs && !hasGenre && !S.genre) refusals.push(`"${S.song}" has no genre on the Songs page (SONG_GENRES, app/explore.js): give "genre" (rock, pop, latin, regional, soul, blues, reggae, folk, traditional or tv; checks.mjs 1es allows no 'other' for a listed song).`);
  if (onSongs && !hasLevel && !S.level) refusals.push(`"${S.song}" has no level on the Songs page (SONG_LEVELS, app/explore.js): give "level" (easy, medium or hard).`);
  if (S.genre && !/^(rock|pop|latin|regional|soul|blues|reggae|folk|traditional|tv)$/.test(S.genre)) refusals.push(`"genre" is "${S.genre}": rock, pop, latin, regional, soul, blues, reggae, folk, traditional or tv (1es allows no 'other').`);
  if (S.level && !/^(easy|medium|hard)$/.test(S.level)) refusals.push(`"level" is "${S.level}": easy, medium or hard.`);
  if (!(S.intro && S.intro_es) && !(S.loop || []).length) refusals.push('The spec has no loop to write the intro from: give "intro" and "intro_es".');
  if (m && m.arpeggio && !(S.directions && S.directions_es)) refusals.push('An arpeggio card says how to pick it: give "directions" and "directions_es".');
  if (m) for (const s of m.secs) {
    s.label_es = s.label_es || labelEs(s.label);
    for (const k of ['label_es', 'caption', 'caption_es']) if (!s[k]) refusals.push(`Section "${s.label}" has no ${k}.`);
    if (!!s.caption_power !== !!s.caption_power_es) refusals.push(`Section "${s.label}": caption_power and caption_power_es go together.`);
  }
  if (refusals.length) {
    console.error(`new-playalong (spec v2): the spec is refused, nothing written (${refusals.length} reason${refusals.length === 1 ? '' : 's'}):`);
    for (const r of refusals) console.error('  - ' + r);
    process.exit(2);
  }
  /* A SONG IN MORE THAN ONE METER (tools/song-build/meters.mjs, 2026-12-18): a section's own "meter" re-counts its bars
     on the song's pulse; the track then carries meterChanges and its meter is bar 1's (METER CHANGES, app/cards.js). */
  const RM = remeter(S, m.secs);
  if (RM.refusals.length) {
    console.error(`new-playalong (spec v2): the spec is refused, nothing written (${RM.refusals.length} reason${RM.refusals.length === 1 ? '' : 's'}):`);
    for (const r of RM.refusals) console.error('  - ' + r);
    process.exit(2);
  }
  if (RM.meterChanges) {
    m.secs = RM.secs;
    m.lastBar = RM.secs[RM.secs.length - 1].fromBar + RM.secs[RM.secs.length - 1].bars - 1;   // the card's bars, re-counted
    Object.assign(S, { barTimes: RM.barTimes, beatsPerBar: RM.top.beatsPerBar, countSix: RM.top.countSix || undefined, meterChanges: RM.meterChanges });
  }
  const { secs, names, FULL, POWER, fullPos, powPos, versions, base } = m;
  const partNames = PART_NAMES.filter(k => m.parts[k]);
  /* a part with any technique mark is a REAL LEAD to tools/fingerview-proof.mjs (lead.realLeads); one without draws as before */
  const techParts = partNames.filter(k => m.parts[k].counts.tech > 0);
  const withPower = versions === 'both';
  const chordStart = S.chordStart || (withPower ? 'full' : null);
  const library = S.library !== false;
  const chordGrid = !m.arpeggio;

  /* ── the id ── */
  const ca = rd('class-activities.js');
  const said = [...ca.matchAll(/the next new activity is `ca-(\d+)`/g)].map(x => Number(x[1]));
  const cards = [...ca.matchAll(/\bid:\s*'ca-(\d+)'/g)].map(x => Number(x[1]));
  if (!said.length) die('class-activities.js has no "the next new activity is `ca-N`" line (the RETIRED IDS note)');
  const next = said[said.length - 1];
  if (!S.id && cards.some(n => n >= next)) die(`the RETIRED IDS note says ca-${next} is next, but ca-${Math.max(...cards)} is a card: fix the note first`);
  const id = S.id || `ca-${next}`;   // an "id" in the spec (a card rebuilt under its own id) leaves the RETIRED IDS note alone
  if (new RegExp(`id:\\s*'${id}'`).test(ca)) die(`${id} is already a card`);
  const snip = rd('app/snippets.js');
  if (new RegExp(`^  '${S.slug}': \\{`, 'm').test(snip)) die(`'${S.slug}' is already in SNIPPET_TRACKS`);

  /* ── text ── */
  const loopNames = [...new Set(m.loop.flatMap(b => b.trim().split(/\s+/).map(t => t.split(':')[0].replace(/^\^/, '')).filter(t => t !== '-')))];
  const L = m.loop.length;
  const powName = (n) => POWER[n] ? POWER[n].note : n;
  const defIntro = (xs, es) => es
    ? `Toca ${S.song} con la banda: ${list(xs, 'y')} en la misma vuelta de ${NUM_ES[L] || L} compases de principio a fin.`
    : `Play ${S.song} with the band: ${list(xs, 'and')} in the same ${NUM_EN[L] || L}-bar loop all the way through.`;
  const baseNames = versions === 'power' ? loopNames.map(powName) : loopNames;
  const intro = S.intro || (L ? defIntro(baseNames, false) : null);
  const intro_es = S.intro_es || (L ? defIntro(baseNames, true) : null);
  if (!intro || !intro_es) die('no loop to write the intro from: give intro and intro_es');
  const intro_power = S.intro_power || (withPower && L ? defIntro(loopNames.map(powName), false) : null);
  const intro_power_es = S.intro_power_es || (withPower && L ? defIntro(loopNames.map(powName), true) : null);
  const first = secs[0], second = secs[1];
  /* 1cs: one line at 1366x657 is 110 characters; a long first label ("Instrumental", the line a chart-lacks-bars answer
     adds) says "from the first chord" instead (fix round 6) */
  const dEn = `Play with the band from ${theEn(first.label)} to the last chord without stopping, changing right when the band does.`;
  const dEs = `Toca con la banda ${femEs(first.label_es) ? 'de la' : 'del'} ${first.label_es.toLowerCase()} al último acorde sin parar, cambiando justo cuando cambia la banda.`;
  const long = dEn.length > 110 || dEs.length > 110;   // both languages say the same thing
  const directions = S.directions || (long ? 'Play with the band from the first chord to the last without stopping, changing right when the band does.' : dEn);
  const directions_es = S.directions_es || (long ? 'Toca con la banda del primer acorde al último sin parar, cambiando justo cuando cambia la banda.' : dEs);
  /* the checks (kept as data, not shown: schema "checks"): the first two sections, the whole song, Normal */
  const vv = second && /^Verse \d+$/.test(first.label) && /^Verse \d+$/.test(second.label);
  const n1 = first.label.replace(/^Verse /, ''), n2 = second ? second.label.replace(/^Verse /, '') : '';
  const checks = S.checks || [
    vv ? { label: `Verses ${n1} and ${n2}, slower`, label_es: `Estrofas ${n1} y ${n2}, más lentas`, text: `Play verses ${n1} and ${n2} with the band without stopping.`, text_es: `Toca las estrofas ${n1} y ${n2} con la banda, sin detenerte.` }
      : { label: `${first.label} and ${second ? second.label.toLowerCase() : 'the next part'}, slower`, label_es: `${first.label_es} y ${second ? second.label_es.toLowerCase() : 'lo que sigue'}, más ${femEs(first.label_es) && (!second || femEs(second.label_es)) ? 'lentas' : 'lentos'}`,
        text: `Play ${theEn(first.label)} and ${second ? theEn(second.label) : 'what follows'} with the band without stopping.`, text_es: `Toca ${theEs(first.label_es)} y ${second ? theEs(second.label_es) : 'la parte que sigue'} con la banda, sin detenerte.` },
    { label: 'The whole song, slower', label_es: 'La canción completa, más lenta', text: `Play with the band from ${theEn(first.label)} to the last chord without stopping.`, text_es: `Toca con la banda desde ${theEs(first.label_es)} hasta el último acorde, sin detenerte.` },
    { levelUp: true, text: 'Slide the speed to Normal and play the whole song with the band.', text_es: 'Desliza la velocidad a «Normal» y toca la canción completa con la banda.' },
  ];

  /* ── the track ── */
  const feltJs = typeof S.feltBpm === 'string' ? S.feltBpm : String(S.feltBpm);
  const feltNum = Number(Function(`"use strict";return (${feltJs});`)());
  if (!(feltNum > 0)) die('feltBpm is not a positive number');
  const bt = S.barTimes ? S.barTimes.map(x => x.toFixed(3)) : null;
  /* durationSec: the SONG_FILES list's length of the file (counted from its frames, as checks.mjs reads it), once it is listed */
  let durSec = listed[audioId] ? listed[audioId].durationSec : S.durationSec;
  const trackJsOf = () => [
    wrap(`/* ${S.song} — ${S.artist} (${id}, ${date}; Jonathan uploaded the record). The RECORD, ONE file and no slow tier (ONE-FILE SPEEDS, app/cards.js: this file at 0.65 / 0.85 / 0.9 / 1, pitch held; checks.mjs 1ak ONE_FILE_CODED_TRACKS). PRIVATE (app/songfiles.js); never in audio/. Written by tools/new-playalong.mjs (spec v2). ${S.trackComment || ''} */`, '  '),
    `  '${S.slug}': {`,
    `    src:     ${q('private:' + audioId)},`,
    `    trackBpm: ${S.bpm},`,
    `    feltBpm: ${feltJs},`,
    `    beatsPerBar: ${S.beatsPerBar},`,
    ...(S.countSix ? ['    countSix: true,                     // chord grid counts the bar 1-6 — see COUNT IN SIX'] : []),
    ...(S.meterChanges ? [`    meterChanges: [${S.meterChanges.map(c => `{ bar: ${c.bar}, beatsPerBar: ${c.beatsPerBar}${c.countSix ? ', countSix: true' : ''} }`).join(', ')}],   // the meter from each bar on — see METER CHANGES (app/cards.js)`] : []),
    `    durationSec: ${durSec},`,
    `    anchor: ${Number(S.anchor).toFixed(3)},`,
    `    anchorVerified: true,`,
    ...(S.pickupBeats != null ? [`    pickupBeats: ${S.pickupBeats},`, `    pickupAt: ${Number(S.pickupAt).toFixed(3)},`] : []),
    ...(bt ? ['    barTimes: [', ...Array.from({ length: Math.ceil(bt.length / 10) }, (_, i) => '      ' + bt.slice(i * 10, i * 10 + 10).join(', ') + ','), '    ],'] : []),
    `  },`,
  ].join('\n');
  const trackJs = trackJsOf();

  /* ── the card ── */
  const pairs = (fr) => '[' + fr.map(([s, f]) => `[${q(s)}, ${f}]`).join(', ') + ']';
  /* A beat as the file writes it. 6/8 (fix round 5, R3-1): a length of k eighths is k thirds of a big beat, written
     "k / 3" (exact in JS: 1bv's sum of starts x 3 lands on a whole eighth column; 0.666667 x 3 does not). Whole big
     beats stay plain numbers ("4", as ella's 8 · 6 · 2). */
  const beatJs = (b, six = S.countSix) => {   // six: this section's meter is 6/8 (METER CHANGES)
    if (six && Math.abs(b * 3 - Math.round(b * 3)) < 1e-4) { const k = Math.round(b * 3); return k % 3 ? `${k} / 3` : String(k / 3); }
    return String(+b.toFixed(6));
  };
  const chordJs = (sh, beats, six) => `{ frets: ${pairs(sh.frets)}, note: ${q(sh.note)}, midi: [${sh.midi.join(', ')}]${sh.fingers ? `, fingers: ${pairs(sh.fingers)}` : ''}${beats != null ? `, beats: ${beatJs(beats, six)}` : ''} }`;
  const noteJs = (n, six) => n.rest ? `{ rest: true, beats: ${beatJs(n.beats, six)} }`
    : n.string ? `{ string: ${q(n.string)}, fret: ${n.fret}, note: ${q(n.note)}, midi: ${n.midi}, beats: ${beatJs(n.beats, six)}${n.finger ? `, finger: ${n.finger}` : ''} }`
    : chordJs(base(n.name), n.beats, six);
  const secJs = secs.map(s => [
    '        {',
    `          label: ${q(s.label)}, label_es: ${q(s.label_es)},`,
    `          caption: ${q(s.caption)}, caption_es: ${q(s.caption_es)},`,
    ...(withPower && s.caption_power ? [`          caption_power: ${q(s.caption_power)}, caption_power_es: ${q(s.caption_power_es)},`] : []),
    `          fromBar: ${s.fromBar}, bars: ${s.bars},`,
    ...(s.rows_ ? [`          rows: [${s.rows_.join(', ')}],   // a row per chord`, `          holdRows: true,   // each row is one chord shape held down for its bars`] : []),
    '          notes: [',
    s.notes_.map(n => '            ' + noteJs(n, s.meter_ ? s.meter_.countSix : S.countSix)).join(',\n'),
    '          ]',
    '        }',
  ].join('\n')).join(',\n');
  const powerMap = withPower ? [
    chordStart === 'power'
      ? `    chordStart: 'power',   // opens on Power chords until the student picks — see CHORD VERSIONS in the schema doc`
      : null,
    `    chordVersions: {${chordStart === 'power' ? '' : '    // no chordStart: opens on the class setting, Full chords by default — see CHORD VERSIONS in the schema doc'}`,
    '      power: {',
    /* a power chord the chart names (B5) is already a power chord: no rename (Everlong, 2026-12-17: card-views 1cc
       counted B5 -> B5 as a name the view "did not rename") */
    ...names.filter(n => !/^[A-G][#b]?5$/.test(n)).map(n => `        ${q(n)}: ${chordJs(POWER[n])},`),
    '      },',
    '    },',
  ].filter(x => x != null) : [];
  const shapesNote = Object.keys(m.CUSTOM).length ? ` Shapes from Jonathan's tab (customShapes): ${Object.entries(m.CUSTOM).map(([n, sh]) => `${n} ${sh.frets.map(([s, f]) => s + f).join(' ')}`).join('; ')}.` : '';
  const sheetNote = S.lyricsSheet ? ` Opens on its Lyrics/Chords view: his chart as a PRIVATE sheet ('private:${S.lyricsSheet}' on SONG_FILES, read loose; THE LYRICS VIEW above). The song is not public domain: never a sheet in sheets/, never lyrics in this file.` : ' No lyrics: the song is not public domain.';
  const cardJs = [
    wrap(`/* "${S.song}" — Play Along (Jonathan, ${date}). A practice card on the RECORD (track '${S.slug}' in app/snippets.js — its comment has how the grid was found), bars ${first.fromBar}-${m.lastBar}, the whole song, and it loops. Written by tools/new-playalong.mjs (spec v2).${sheetNote}${shapesNote} ${S.cardComment || ''} */`, '  '),
    '  {',
    `    id:    '${id}',`,
    ...(S.forUnit != null ? [`    forUnit: ${S.forUnit},   // the console's Built column groups it — see FOR UNIT in the schema doc`] : []),
    `    view:  'card',    // one screen: Play song + tab + checks — see CARD in the schema doc`,
    library ? `    library: true,    // on the Songs page's More Play Along songs list for everyone — see LIBRARY in the schema doc`
      : `    library: false,   // starts as a class activity; the console can move it to the Songs page — see LIBRARY in the schema doc`,
    ...(S.alsoOnSongs ? [`    alsoOnSongs: true,   // also a row on the Songs page's More Play Along songs, and still a class activity — see ALSO ON SONGS in the schema doc`] : []),
    `    songLang: '${S.songLang}',      // the song's language: the Songs page's Spanish / English buttons (songsLibLangOf, app/explore.js)`,
    `    added: '${date}',    // the Songs page's "Date added" — see LIBRARY in the schema doc`,
    `    optional: true,   // Optional until switched to Required on the board — see OPTIONAL in the schema doc`,
    ...powerMap,
    `    title:    ${q(`"${S.song}" - ${S.artist} — Play Along`)},`,
    `    title_es: ${q(`"${S.song}" - ${S.artist} — Toca con la canción`)},`,
    `    intro:    ${q(intro)},`,
    `    intro_es: ${q(intro_es)},`,
    ...(intro_power && withPower ? [`    intro_power:    ${q(intro_power)},`, `    intro_power_es: ${q(intro_power_es)},`] : []),
    '    card: {',
    `      track: ${q(S.slug)},`,
    ...(chordGrid ? [`      chordGrid: true,  // chord grid: each chord once, cursor on the beats only (2026-10-26) — see CARD in the schema doc`] : []),
    ...(chordGrid && m.rhythm ? [`      restWord: false,  // the rests between stabs stay empty (no "Stop") — see CARD in the schema doc`] : []),
    `      slowest: true,    // one file: the four stops 0.65 / 0.85 / 0.9 / 1 (ONE-FILE SPEEDS, app/cards.js)`,
    `      caption:    ${q(S.caption || 'The song in order')},`,
    `      caption_es: ${q(S.caption_es || 'La canción en orden')},`,
    `      directions:    ${q(directions)},`,
    `      directions_es: ${q(directions_es)},`,
    ...(S.lyricsSheet || partNames.length ? ['      otherViews: {'] : []),
    ...(S.lyricsSheet ? [
      '        lyrics: {',
      `          sheet: ${q('private:' + S.lyricsSheet)},   // his chart retyped, behind the sign-in (THE LYRICS VIEW above)`,
      `          sheetRead: 'loose',`,
      ...(S.sheetChordsOnly ? [
      `          caption:    'Chords',`,
      `          caption_es: 'Acordes',`,
      `          directions:    'Play the whole song from the sheet with the band without stopping, changing when the next chord lights up.',`,
      `          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando cuando se ilumine el siguiente acorde.',`] : [
      `          caption:    'Lyrics and chords',`,
      `          caption_es: 'Letra y acordes',`,
      `          directions:    'Play the whole song from the sheet with the band without stopping, changing on the word under each chord.',`,
      `          directions_es: 'Toca toda la canción con la hoja y la banda sin detenerte, cambiando de acorde en la palabra bajo cada nombre.',`]),
      '        },'] : []),
    ...partNames.map(k => partJs(k, m.parts[k].part, secs)),
    ...(S.lyricsSheet || partNames.length ? ['      },'] : []),
    '      sections: [',
    secJs,
    '      ],',
    '      checks: [',
    checks.map((k, i) => k.levelUp
      ? `        { levelUp: true,\n          text:    ${q(k.text)},\n          text_es: ${q(k.text_es)} }`
      : `        { label: ${q(k.label)}, label_es: ${q(k.label_es)},\n          text:    ${q(k.text)},\n          text_es: ${q(k.text_es)} }`).join(',\n'),
    '      ]',
    '    },',
    `    // No help ladder: a practice card is its checks and nothing else (Jonathan, 2026-10-07).`,
    '    steps: [],',
    '  },',
  ].join('\n');

  /* ── the pins a new card moves (found by building a throwaway song and running checks.mjs until clean) ── */
  const meterName = S.meterChanges ? 'mixed' : S.countSix ? '6/8' : `${S.beatsPerBar}/4`;   // 'mixed': playalong-loop counts one meter and leaves the track to tools/meter-change-proof.mjs
  const r3 = (x) => Number(Number(x).toFixed(3));
  const clockPin = createHash('sha1').update(JSON.stringify([r3(S.anchor), S.barTimes ? S.barTimes.map(r3) : null, S.bpm, undefined, feltNum, S.beatsPerBar, !!S.countSix, ...(S.meterChanges ? [S.meterChanges] : [])])).digest('hex').slice(0, 12);
  const dirStrings = 2 * ((intro ? 1 : 0) + (intro_power && withPower ? 1 : 0) + checks.filter(k => k.text).length);
  const edits = [];
  /* An edit is a function of the file's text, run now to prove it lands and again at write time on the file as it is
     then (tools/song-files.mjs moves SONG_FILES_PIN in tools/checks.mjs in between). */
  const edit = (file, fn, what) => {
    const prev = edits.find(e => e.file === file);
    const before = prev ? prev.fns.reduce((t, f) => f(t), rd(file)) : rd(file);
    if (fn(before) === before) die(`${file}: could not place ${what}`);
    if (prev) { prev.fns.push(fn); prev.what += '; ' + what; } else edits.push({ file, fns: [fn], what });
  };
  edit('app/snippets.js', (s) => { const i = s.indexOf('const SNIPPET_TRACKS = {'); const j = s.indexOf('\n};', i); return i < 0 || j < 0 ? s : s.slice(0, j) + '\n' + trackJsOf() + s.slice(j); }, 'the track');
  edit('class-activities.js', (s) => {
    const i = s.indexOf('window.CLASS_ACTIVITIES = ['); const j = s.indexOf('\n];', i);
    let t = i < 0 || j < 0 ? s : s.slice(0, j) + '\n' + cardJs + s.slice(j);
    const k = t.lastIndexOf('the next new activity is `');
    /* review m6 (2026-12-17): song-build always names the id, so "no id" cannot tell a new card from a rebuild; a
       card at or past the note's next id is new and joins the note (a rebuilt ca-89 is below it and leaves it alone) */
    if (k >= 0 && (!S.id || Number(id.slice(3)) >= next)) { const x = /the next new activity is `ca-(\d+)`\./.exec(t.slice(k)); if (x) t = t.slice(0, k) + `\`${id}\` is the "${S.song}" play-along card (${date});\n   the next new activity is \`ca-${Number(id.slice(3)) + 1}\`.` + t.slice(k + x[0].length); }
    return t;
  }, 'the card and the next id');
  edit('tools/checks.mjs', (s) => {
    let t = s;
    if (chordGrid) t = t.replace(/(const CHORD_GRID_CARDS = \[[^\]]*?)(\];)/, (x, a, b) => `${a}, '${id}'${b}`);
    return t.replace(/const NO_CHECKLIST_CARDS = (\d+), NO_CHECKLIST_EXTRA = (\d+);/, (x, cc, e) => library ? `const NO_CHECKLIST_CARDS = ${cc}, NO_CHECKLIST_EXTRA = ${Number(e) + 2};` : `const NO_CHECKLIST_CARDS = ${Number(cc) + 2}, NO_CHECKLIST_EXTRA = ${e};`)
      .replace(/const ONE_LINE_2A = (\d+),/, (x, n) => `const ONE_LINE_2A = ${Number(n) + dirStrings},`);
  }, `${chordGrid ? 'CHORD_GRID_CARDS, ' : ''}1ct and 1cs pins`);
  edit('tools/checks/activities-page.mjs', (s) => s.replace(/const CARD_DIRECTIONS = (\d+);/, (x, n) => `const CARD_DIRECTIONS = ${Number(n) + 2};`), "1cs CARD_DIRECTIONS (the card's directions, EN + ES)");
  edit('tools/checks/audio.mjs', (s) => s.replace(/(const ONE_FILE_CODED_TRACKS = \[[^\]]*?)(\];)/, (x, a, b) => `${a}, '${S.slug}'${b}`), 'ONE_FILE_CODED_TRACKS (1ak)');
  edit('tools/playalong-loop.mjs', (s) => s
    .replace(/(const METER = \{[\s\S]*?)(\n\};)/, (x, a, b) => `${a}\n  '${S.slug}': '${meterName}',${b}`)
    .replace(/(const CLOCK_PINS = \{[\s\S]*?)(\n\};)/, (x, a, b) => `${a}\n  '${S.slug}': '${clockPin}',   // ${date}: written by tools/new-playalong.mjs (spec v2) from the spec's anchor${S.barTimes ? ' and beat map' : ''}; one file (${id})${b}`), 'METER and CLOCK_PINS');
  const sfBase = audioId.replace(/-backing-.*$/, '');
  if (!new RegExp(`^  '${sfBase}': \\[`, 'm').test(rd('teacher-songfiles.js'))) edit('teacher-songfiles.js', (s) => {
    const i = s.indexOf('const TEACHER_SF_SONGS = {'), j = s.indexOf('\n};', i);
    const lines = s.slice(i, j).split('\n'), row = `  ${q(sfBase)}: [${q(S.artist.replace(/'/g, '’'))}, ${q(S.song.replace(/'/g, '’'))}],`;
    let at = lines.findIndex((l, n) => n > 0 && /^  '/.test(l) && l.slice(3) > sfBase);
    if (at < 0) at = lines.length;
    lines.splice(at, 0, row);
    return s.slice(0, i) + lines.join('\n') + s.slice(j);
  }, 'TEACHER_SF_SONGS (1dy)');
  const addKey = (s, constName, group) => {
    const i = s.indexOf(`const ${constName} = {`), j = s.indexOf('\n};', i);
    const block = s.slice(i, j), g = block.indexOf(`  '${group}': [`);
    if (g < 0) return s;
    const end = block.indexOf('],', g), arr = block.slice(g, end);
    const items = [...arr.matchAll(/'([^']+)'/g)].slice(1).map(x => x[1]);
    const after = items.find(x => x > key);
    const nb = after ? block.slice(0, g) + arr.replace(`'${after}'`, `'${key}', '${after}'`) + block.slice(end) : block.slice(0, end) + `, '${key}'` + block.slice(end);
    return s.slice(0, i) + nb + s.slice(j);
  };
  if (onSongs && !hasGenre) edit('app/explore.js', (s) => addKey(s, 'SONG_GENRES', S.genre), `SONG_GENRES '${S.genre}' (1es)`);
  if (onSongs && !hasLevel) edit('app/explore.js', (s) => addKey(s, 'SONG_LEVELS', S.level), `SONG_LEVELS '${S.level}' (1es)`);
  if (S.lyricsSheet) edit('tools/sheet-align-test.mjs', (s) => s.replace(/const PRIVATE_SHEET_CARDS = (\d+);/, (x, n) => `const PRIVATE_SHEET_CARDS = ${Number(n) + 1};`), 'PRIVATE_SHEET_CARDS');

  /* the pins the throwaway song found (2026-12-17): each moves by exactly what one new card adds */
  if (withPower) edit('tools/checks/card-views.mjs', chordStart === 'power'
    ? (s) => s.replace(/(own: \{ [^}]*?)( \},\n\s+lap: )/, (x, a, b) => `${a}, '${id}': 'power'${b}`)
    : (s) => s.replace(/(follow: \[[^\]]*?)(\],)/, (x, a, b) => `${a}, '${id}'${b}`), `1cc Songs open on (${chordStart === 'power' ? 'own' : 'follow'})`);
  /* 1er's EXPECT: the views in the switch's order (CA_CARD_VIEW_NAMES: the parts, lyrics, the card's own), parts: true
     with a part (as ca-90 and ca-93) */
  const ownView = chordGrid ? 'chords' : 'tab';
  const viewList = [...partNames, ...(S.lyricsSheet ? ['lyrics'] : []), ownView];
  const expectJs = `'${id}': { own: '${ownView}', list: [${viewList.map(v => `'${v}'`).join(', ')}]${partNames.length ? ', parts: true' : ''} }`;
  if (S.lyricsSheet || partNames.length) edit('tools/checks/card-views.mjs', (s) => s.replace(EXPECT_END, (x, a, b) => `${a}, ${expectJs}${b}`), `1er EXPECT ${expectJs} (${S.lyricsSheet ? 'the Lyrics/Chords switch' : ''}${S.lyricsSheet && partNames.length ? '; ' : ''}${partNames.length ? 'the Part switch: ' + partNames.join(', ') : ''})`);
  if (techParts.length) edit('tools/fingerview-proof.mjs', (s) => s.replace(/(const REAL_LEADS = \[[^\]]*?)(\];)/, (x, a, b) => `${a}${/\[\s*$/.test(a) ? '' : ', '}${techParts.map(k => `'${id}:${k}'`).join(', ')}${b}`), `REAL_LEADS (lead.realLeads: ${techParts.map(k => id + ':' + k).join(', ')})`);
  edit('tools/checks/cards.mjs', (s) => s
    .replace(/const EB_CARDS_WITH = (\d+),/, (x, n) => `const EB_CARDS_WITH = ${Number(n) + 1},`)
    .replace(/const FJ_RELEASE_CARDS = (\d+), FJ_ASSERTS = (\d+);/, (x, r, n) => `const FJ_RELEASE_CARDS = ${r}, FJ_ASSERTS = ${Number(n) + 3};`)
    .replace(/FT_ASSERTS = (\d+);/, (x, n) => `FT_ASSERTS = ${Number(n) + 4};`), '1eb EB_CARDS_WITH +1, 1fj FJ_ASSERTS +3, 1ft FT_ASSERTS +4');
  edit('tools/built-songs-sim.mjs', (s) => s.replace(/(const ONE_FILE_CODED_CARDS = \[[^\]]*?)(\];)/, (x, a, b) => `${a}, '${id}'${b}`), "ONE_FILE_CODED_CARDS (1em's built-songs-sim)");
  /* The technique kinds the parts use, in words, for the CHANGELOG line (bends, vibrato, hammer-ons, pull-offs, slides). */
  const techWords = cs => list([['bend', 'bends'], ['vibrato', 'vibrato'], ['h', 'hammer-ons'], ['p', 'pull-offs'], ['slide', 'slides']].filter(([k]) => cs.some(c => (c[k] || 0) + (k === 'bend' ? (c.prebend || 0) : 0) > 0)).map(x => x[1]), 'and');
  /* the builder's songs have no loop: every chord of the song, by its power name (six at most fit a sentence) */
  const pwNames = [...new Set((loopNames.length ? loopNames : names).map(powName))];
  const pw = withPower && pwNames.length && pwNames.length <= 6 ? ` (${list(pwNames, 'and')})` : '';
  const changelog = [
    `## ${date} — A new Play Along song: "${S.song}"`,
    '',
    `- **"${S.song}" by ${S.artist} is ${library || S.alsoOnSongs ? 'on the Songs page under "More Play Along songs."' : 'a new class activity.'}** You play along with the real recording for the whole song.`,
    ...(S.lyricsSheet ? [`- It opens on ${S.sheetChordsOnly ? 'a sheet of the chord names that lights up each chord as the band plays it' : 'the lyrics with the chord names over the words'}; the Tab button shows the chord grid.`] : []),
    ...(partNames.length ? [`- **${list(partNames.map(k => k === 'lead' ? 'Lead' : 'Advanced'), 'and')}**: pick ${partNames.length === 1 ? 'it' : 'one'} with the Part switch at the top of the card and play ${partNames.length === 1 ? 'that part' : 'a part'} note by note from its TAB${techParts.length ? `, with its ${techWords(partNames.map(k => m.parts[k].counts))} marked` : ''}.`] : []),
    ...(withPower ? [`- **Pick Power chords or Full chords at the top of the card.** ${chordStart === 'power' ? `It opens on Power chords${pw}.` : `It opens on Full chords, or on Power chords${pw} when your teacher sets songs to open on Power chords.`}`] : []),
    '- It has the same speed slider, Metronome and "Tap a section to start the song there" as the other Play Along songs.',
    '',
  ].join('\n');
  edit('CHANGELOG.md', (s) => { const i = s.indexOf('\n## '); return i < 0 ? s : s.slice(0, i + 1) + changelog + '\n' + s.slice(i + 1); }, 'the changelog draft');

  const sumNotes = secs.reduce((a, s) => a + s.notes_.length, 0);
  console.log(`new-playalong (spec v2): ${id}, track '${S.slug}' (${meterName}, ${secs.length} sections, ${sumNotes} notes${S.barTimes ? `, a beat map of ${S.barTimes.length} bar lines` : ''}${S.pickupBeats ? `, a ${S.pickupBeats}-beat pickup` : ''}), one private file "${audioId}"${S.lyricsSheet ? `, the Lyrics/Chords view on "${S.lyricsSheet}"` : ''}`);
  console.log(`  full chords: ${versions === 'power' ? '-' : names.map(n => `${n} ${m.CUSTOM[n] ? 'custom ' + m.CUSTOM[n].frets.map(([s, f]) => s + f).join(' ') + (m.CUSTOM[n].fingers ? ' fingers ' + m.CUSTOM[n].fingers.map(([s, f]) => s + f).join(' ') : '') : fullPos[n]}`).join(', ')}`);
  console.log(`  power chords: ${!withPower && versions !== 'power' ? '-' : Object.entries(powPos).map(([n, w]) => `${POWER[n].note} ${w}`).join(', ')}`);
  for (const k of partNames) { const pc = m.parts[k].counts; console.log(`  part ${k}: bars ${pc.fromBar}-${pc.toBar}, ${pc.notes} notes (${pc.short} shorter than a beat); bends ${pc.bend} (pre-bends ${pc.prebend}), releases ${pc.release}, vibrato ${pc.vibrato}, hammer-ons ${pc.h}, pull-offs ${pc.p}, slides ${pc.slide}`); }
  if (DRY) {
    console.log(`\n── the one file: ${FROM ? `levelled from ${FROM} (tools/song-build/level.mjs: one gain to the cure, -1 dBFS, 192k CBR${S.cents ? `, shifted ${S.cents} cents` : ''})` : (listed[audioId] ? 'already on the SONG_FILES list' : 'needs --from <upload.mp3>')} -> ${join(songFilesDir(), fileName)}, SONG_FILES "${audioId}"`);
    console.log('\n── app/snippets.js, last in SNIPPET_TRACKS ──\n' + trackJs);
    console.log('\n── class-activities.js, last in the array ──\n' + cardJs);
    console.log('\n── the pins ──\n' + edits.filter(e => !/^(app\/snippets|class-activities|CHANGELOG)/.test(e.file)).map(e => `  ${e.file}: ${e.what}`).join('\n')
      + `\n  tools/playalong-loop.mjs: METER '${S.slug}': '${meterName}', CLOCK_PINS '${S.slug}': '${clockPin}'; checks.mjs ONE_LINE_2A +${dirStrings}`
      + `\n  after writing: SONG_FILES_PIN (tools/song-files.mjs, once per new entry)${chordGrid ? ', 1bv CHORD_GRID_HELD_LABELS (node tools/song-build/held-rows.mjs --move-pin: its rows that open on a held chord)' : ''}${S.lyricsSheet ? ', tools/private-sheets.json and SHEET_ALIGN_PIN +1 (node tools/sheet-align-test.mjs --private-sheets)' : ''}, FV_PROOF_PIN (node tools/fingerview-proof.mjs --json)`);
    console.log('\n── CHANGELOG.md, on top ──\n' + changelog);
    console.log('(dry run: nothing written)');
    process.exit(0);
  }

  /* ── the audio: ONE levelled copy, then the list ── */
  const dir = songFilesDir(), disk = join(dir, fileName);
  if (FROM) {
    if (!existsSync(FROM)) die(`no file at ${FROM}`);
    if (existsSync(disk)) die(`${disk} is already there: move it away first (nothing written)`);
    mkdirSync(dir, { recursive: true });
    const stageDir = join(dir, `.v2-${S.slug}-${process.pid}`);
    mkdirSync(stageDir, { recursive: true });
    try {
      const stage = join(stageDir, 'stage.mp3');
      console.log(`  levelling ${FROM} (a minute or two)…`);
      const res = runLevelPy(ROOT, { src: FROM, out: stage, cents: S.cents || 0, asRecorded: !S.cents && (S.hz || 440) !== 440, acceptSpread: !!c.acceptSpread });   // --accept-spread: Jonathan's yes (decisions.json "after"); asRecorded: a distorted record left at its own pitch (review M2)
      if (!res) die('the audio step did not finish (its output is above); nothing written');
      if (!res.ok) die(`the one file fails, nothing written: ${res.why}`);
      renameSync(stage, disk);
      console.log(`  the copy: ${res.afterI.toFixed(2)} LUFS at ${res.gainDb >= 0 ? '+' : ''}${res.gainDb.toFixed(2)} dB, ${res.frames}, ${res.sr} Hz, ${res.durOut.toFixed(3)} s, tuning ${res.centsOut >= 0 ? '+' : ''}${Number(res.centsOut).toFixed(1)} cents; spec durationSec ${S.durationSec}`);
    } finally { rmSync(stageDir, { recursive: true, force: true }); }
  }
  if (!listed[audioId]) {
    if (!existsSync(disk)) die(`${disk} is not there and "${audioId}" is not on the SONG_FILES list: use --from <upload.mp3>`);
    let r; try { r = addSongFile(ROOT, disk, { id: audioId }); } catch (e) { die(`the SONG_FILES list: ${e.message}`); }
    console.log(`  added "${r.id}" on the SONG_FILES list: ${r.entry.file}, ${r.entry.bytes} bytes, ${r.entry.durationSec} s`);
    durSec = r.entry.durationSec;
    if (durSec !== S.durationSec) console.log(`  the track's durationSec is the list's ${durSec} s (the spec said ${S.durationSec})`);
  }
  if (S.lyricsSheet && !listed[S.lyricsSheet]) {
    let r; try { r = addSongFile(ROOT, SHEET, { id: S.lyricsSheet }); } catch (e) { die(`the SONG_FILES list (the sheet): ${e.message}`); }
    console.log(`  added "${r.id}" on the SONG_FILES list: ${r.entry.file}, ${r.entry.bytes} bytes`);
  }
  for (const e of edits) {
    const before = rd(e.file), after = e.fns.reduce((t, f) => f(t), before);
    writeFileSync(join(ROOT, e.file), after); console.log(`  wrote ${e.file}: ${e.what}`);
  }

  /* ── the pins only a run can find ── */
  if (S.lyricsSheet) {
    /* tools/private-sheets.json: the sheet's chord names as the app reads the pdf (no words), unless it already has
       the listed pdf. Then 1ev's case count: one more card read against its private sheet. */
    let privSheets = {};
    try { privSheets = JSON.parse(rd('tools/private-sheets.json')); } catch { /* none yet */ }
    const sheetList = readSongFiles(ROOT)[S.lyricsSheet];
    if (privSheets[S.lyricsSheet] && sheetList && privSheets[S.lyricsSheet].sha256 === sheetList.sha256) console.log(`  tools/private-sheets.json already reads "${S.lyricsSheet}" (the listed pdf)`);
    else {
      const sheetDir = SHEET ? join(SHEET, '..') : dir;
      const r = spawnSync(process.execPath, [join(ROOT, 'tools/sheet-align-test.mjs'), '--private-sheets', sheetDir], { cwd: ROOT, encoding: 'utf8' });
      if (r.status !== 0) die(`node tools/sheet-align-test.mjs --private-sheets ${sheetDir} failed:\n${(r.stdout || '') + (r.stderr || '')}`);
      console.log('  ' + (r.stdout || '').trim().split('\n').pop());
    }
    const f = join(ROOT, 'tools/checks/audio.mjs'), t = readFileSync(f, 'utf8');
    writeFileSync(f, t.replace(/const SHEET_ALIGN_PIN = (\d+);   \/\/ /, (x, n) => `const SHEET_ALIGN_PIN = ${Number(n) + 1};   // ${date}: +1, ${id}'s private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). `));
    console.log('  wrote tools/checks/audio.mjs: SHEET_ALIGN_PIN +1');
  }
  const fv = spawnSync(process.execPath, [join(ROOT, 'tools/fingerview-proof.mjs'), '--json'], { cwd: ROOT, encoding: 'utf8' });
  const fvLine = (fv.stdout || '').split('\n').find(l => l.startsWith('FV_PINS '));
  if (fvLine) {
    const now = JSON.parse(fvLine.slice(8)), f = join(ROOT, 'tools/checks/fingerview.mjs'), t = readFileSync(f, 'utf8');
    /* review m8 (2026-12-17): a new card only ADDS to these counts. A count that fell is another card's regression
       (a red main): left pinned, so checks.mjs 1ge reports it, never hidden by this re-pin */
    let u = t, moved = [], fell = [];
    for (const [k, v] of Object.entries(now)) if (/^(single|hold)\./.test(k) || ['lead.realNone', 'lead.realLeads', 'lead.realTechEvents'].includes(k)) u = u.replace(new RegExp(`'${k.replace('.', '\\.')}': (\\d+)`), (x, o) => { if (v < Number(o)) { fell.push(`${k} ${o} -> ${v}`); return x; } if (Number(o) !== v) moved.push(`${k} ${o} -> ${v}`); return `'${k}': ${v}`; });
    if (fell.length) console.log(`  ! FV_PROOF_PIN counts FELL (${fell.join(', ')}): a new card only adds, so another card lost something; left pinned for checks.mjs 1ge to report`);
    if (moved.length) { writeFileSync(f, u); console.log(`  wrote tools/checks/fingerview.mjs: FV_PROOF_PIN ${moved.join(', ')} (${id}; node tools/fingerview-proof.mjs --json)`); }
  } else console.log('  ! node tools/fingerview-proof.mjs --json printed no FV_PINS line: run it and read its counts');
  /* 1bv's CHORD_GRID_HELD_LABELS (fix round 2, 2026-12-17): rows that open on a held "(Chord)", every chord-grid card,
     Full view and (chordVersions) Power view. A song whose rows start mid-chord moves it, by a count only the renderer
     knows (the reuse apply of a test song stopped at "206 … pinned at 205"). Counted by tools/song-build/held-rows.mjs
     on the card as written; the pin moves by THIS card's rows only, and only when the others still add up to it. */
  if (chordGrid) {
    const hr = spawnSync(process.execPath, [join(HERE, 'tools/song-build/held-rows.mjs'), '--root', ROOT, '--id', id, '--move-pin', '--note', `${date}: +N, ${id} (${S.song})`], { cwd: ROOT, encoding: 'utf8' });
    const said = (hr.stdout || '').split('\n').filter(l => /^  /.test(l));
    if (hr.status !== 0) die(`node tools/song-build/held-rows.mjs --move-pin failed:\n${((hr.stderr || '') + (hr.stdout || '')).trim()}`);
    for (const l of said) console.log(l);
  }
  console.log(`next: node tools/checks.mjs (it writes sw.js), then upload "${audioId}"${S.lyricsSheet && !listed[S.lyricsSheet] ? ` and "${S.lyricsSheet}"` : ''} with node tools/song-upload.mjs once the list is live on main`);
  void copyFileSync; void HERE;
}
