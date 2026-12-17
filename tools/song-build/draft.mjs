/* tools/song-build/draft.mjs — the spec-v2 draft of tools/song-build.mjs (the play-along builder, Part 4, 2026-12-17):
   Part 2's analysis.json + the chart + the answers -> the spec tools/new-playalong.mjs takes (its header, "SPEC
   VERSION 2"), and the chart edits an answer can make. `prepare` calls draftSpec() with every flag's PROPOSED value;
   `apply` calls it with decisions.json's answers, so accepting every proposal gives prepare's spec back. Pure: no
   file is read or written here (the caller passes what it read). Never a lyric: only chord names and numbers. */
import { parseChart, chordLine } from '../song-chart.mjs';

export const kebab = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const songKey = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const list = (xs, and) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ` ${and} ` + xs[xs.length - 1];
const uniq = (xs) => [...new Set(xs)];

/* A chart name the card can play: sevenths and other colours folded to the plain chord (the site's shape picker takes
   "^[A-G][#b]?(m|5)?$"). Returns { name, kind } — kind null when nothing was folded. */
export function foldName(n) {
  if (/^[A-G][#b]?(m|5)?$/.test(n)) return { name: n, kind: null };
  const m = /^([A-G][#b]?)(m(?!aj))?(.*)$/.exec(n);
  if (!m) return { name: n, kind: 'no-shape' };
  const rest = m[3].replace(/^\//, '/');
  const seventh = /^(7|maj7|M7|m7|9|11|13)$/.test(rest) || /^(7|maj7)\//.test(rest);
  return { name: m[1] + (m[2] || ''), kind: seventh ? 'seventh-folded' : 'chord-folded' };
}

const LABEL_ES = { Intro: 'Intro', Chorus: 'Coro', Interlude: 'Interludio', Solo: 'Solo', Bridge: 'Puente', Ending: 'Final', Outro: 'Final', Break: 'Pausa', 'Pre-Chorus': 'Pre-coro', Riff: 'Riff', Refrain: 'Estribillo' };
export const labelEs = (l) => LABEL_ES[l] || l.replace(/^Verse\b/, 'Estrofa').replace(/^Chorus\b/, 'Coro').replace(/^Bridge\b/, 'Puente').replace(/^Interlude\b/, 'Interludio').replace(/^Outro\b/, 'Final');
const fem = (es) => /^(Intro|Estrofa|Parte)\b/.test(es);

/* The level by rule (work order Part 4): every chord open and taught -> Full only; otherwise both, opening on Full
   unless a chord has no open shape the class knows, then on Power. ctx.openShapes: CHORD_DIAGRAMS position 0;
   ctx.taught: CHORD_NAMES (app/chordlinks.js) — the open chords Module 4 ("Open Chords") teaches. */
export function levelRule(names, ctx, custom = {}) {
  const openTaught = names.filter(n => ctx.openShapes[n] && ctx.taught.includes(n));
  const notOpen = names.filter(n => !openTaught.includes(n) && !custom[n]);
  if (!notOpen.length) return { versions: 'full', chordStart: 'full', openTaught, notOpen };
  return { versions: 'both', chordStart: notOpen.some(n => !ctx.openShapes[n]) ? 'power' : 'full', openTaught, notOpen };
}
/* The Songs page's Difficulty by rule (a proposal only): 4 chords or fewer, every one open and taught -> easy; a custom
   shape, an arpeggio or 7+ chords -> hard; else medium. */
export function songsLevelRule(names, lv, custom = {}) {
  if (Object.keys(custom).length || names.length >= 7) return 'hard';
  return names.length <= 4 && !lv.notOpen.length ? 'easy' : 'medium';
}

/* answers: { kind -> [values in flag order] } is awkward for sections; the caller passes a plain object `A` built from
   the flags (see song-build.mjs answersByKind). Fields used:
     A.sections   [{ name, fromBar }]       the section starts (section-start flags)
     A.lastBar    the card's last bar (record-longer)
     A.beatMap    'map' | 'grid'
     A.cents      a pitch shift in cents, or 0
     A.hz         the file name's tuning (440, or the record's own when left as recorded)
     A.level      { versions, chordStart }
     A.genre, A.songsLevel  (only when the song is not on the Songs page yet)
     A.song, A.artist, A.lang
     A.fold       { chartName: cardName }  (seventh-folded / chord-folded)
     A.barChord   { bar: { from, to } }    (chord-vs-bass answered with the bass's chord)
   ctx: { analysis, id, slug, placement: { library, alsoOnSongs, forUnit } | null, customShapes, onSongsPage } */
export function draftSpec(ctx, A) {
  const an = ctx.analysis, bpb = an.meter.beatsPerBar, bm = an.beatMap;
  const lastBar = A.lastBar || an.bars.length;
  const bar = (b) => an.bars[b - 1];
  const nameOf = (n, b) => {
    if (n == null) return '-';
    if (A.barChord[b] && A.barChord[b].from === n) n = A.barChord[b].to;
    return A.fold[n] || n;
  };
  const barStr = (b) => {
    const ch = bar(b).chords.map(([n, beats]) => [nameOf(n, b), beats]);
    const merged = [];
    for (const [n, beats] of ch) { const l = merged[merged.length - 1]; if (l && l[0] === n) l[1] += beats; else merged.push([n, beats]); }
    return merged.length === 1 ? (merged[0][0] === '-' ? '-' : merged[0][0]) : merged.map(([n, x]) => `${n}:${+x.toFixed(6)}`).join(' ');
  };
  const secs = A.sections.filter(s => s.fromBar <= lastBar).map((s, i, all) => ({ label: s.name, fromBar: s.fromBar, bars: (i + 1 < all.length ? all[i + 1].fromBar : lastBar + 1) - s.fromBar }));
  const names = uniq(secs.flatMap(s => Array.from({ length: s.bars }, (_, k) => barStr(s.fromBar + k))).flatMap(x => x.split(/\s+/).map(t => t.split(':')[0])).filter(n => n !== '-'));
  const lv = A.level;
  const withPower = lv.versions === 'both';
  const pw = (n) => /^[A-G][#b]?/.exec(n)[0] + '5';
  const sections_ = [];
  const sections = secs.map((s, i) => {
    const chart = Array.from({ length: s.bars }, (_, k) => barStr(s.fromBar + k));
    const ch = uniq(chart.flatMap(x => x.split(/\s+/).map(t => t.split(':')[0])).filter(n => n !== '-'));
    const es = labelEs(s.label);
    const out = { label: s.label, label_es: es, fromBar: s.fromBar, bars: s.bars, chart };
    /* "the same chords as" an earlier section: the same bars, or one of the two is the other with bars before it
       (a first verse a bar shorter than the second) */
    const tail = (x, y) => x.length <= y.length && JSON.stringify(y.slice(y.length - x.length)) === JSON.stringify(x);
    const twin = secs.slice(0, i).find((p, j) => tail(sections_[j].chart, chart) || tail(chart, sections_[j].chart));
    if (twin) {
      out.caption = `${s.label} · the same chords as ${twin.label}`;
      out.caption_es = `${es} · los mismos acordes ${fem(labelEs(twin.label)) ? 'de la' : 'del'} ${labelEs(twin.label)}`;
    } else {
      out.caption = `${s.label} · ${list(ch, 'and')}`;
      out.caption_es = `${es} · ${list(ch, 'y')}`;
      if (withPower) { out.caption_power = `${s.label} · ${list(uniq(ch.map(pw)), 'and')}`; out.caption_power_es = `${es} · ${list(uniq(ch.map(pw)), 'y')}`; }
    }
    sections_.push(out);
    return out;
  });
  const T = bm.barTimes || [];
  const useMap = A.beatMap === 'map';
  const span = T.length > 1 ? (T[T.length - 1] - T[0]) / (T.length - 1) : null;
  const bpm = span ? Math.round(60 * bpb / span) : Math.round(an.tempo.bpm);
  const fileSlug = ctx.fileSlug || `${kebab(A.artist)}-${kebab(A.song)}`;
  const S = {
    specVersion: 2,
    id: ctx.id,
    song: A.song,
    artist: A.artist,
    slug: ctx.slug || kebab(A.song),
    fileSlug,
    key: ctx.key,
    bpm,
    hz: A.hz,
    feltBpm: bpm,
    beatsPerBar: bpb,
    anchor: bm.anchor,
    durationSec: an.record.durationSec,
    oneFile: true,
  };
  if (A.cents) S.cents = A.cents;
  if (bm.pickupBeats) { S.pickupBeats = bm.pickupBeats; S.pickupAt = bm.pickupAt; }
  if (useMap) S.barTimes = T.slice(0, lastBar + 1);
  S.songLang = A.lang;
  const pl = ctx.placement || { library: true };
  S.library = pl.library !== false;
  if (pl.alsoOnSongs) S.alsoOnSongs = true;
  if (pl.forUnit != null) S.forUnit = pl.forUnit;
  if (A.genre) S.genre = A.genre;
  if (A.songsLevel) S.level = A.songsLevel;
  S.versions = lv.versions;
  S.chordStart = lv.chordStart;
  if (ctx.customShapes && Object.keys(ctx.customShapes).length) S.customShapes = ctx.customShapes;
  S.lyricsSheet = `${fileSlug}-lyrics-sheet`;
  const base = lv.versions === 'power' ? uniq(names.map(pw)) : names;
  S.intro = `Play ${A.song} with the band: ${list(base, 'and')}.`;
  S.intro_es = `Toca ${A.song} con la banda: ${list(base, 'y')}.`;
  if (withPower) { S.intro_power = `Play ${A.song} with the band: ${list(uniq(names.map(pw)), 'and')}.`; S.intro_power_es = `Toca ${A.song} con la banda: ${list(uniq(names.map(pw)), 'y')}.`; }
  S.trackComment = `Measured by tools/song-build.mjs (tools/song-analyze.py: ${useMap ? `a beat map of ${S.barTimes.length} bar lines, the largest gap from a steady grid ${bm.maxGapMs} ms` : 'a steady grid'}; beat 1 from the bass).`;
  S.sections = sections;
  return { S, names, songKey: songKey(A.song) };
}

/* ── chart edits an answer can make (chord names only; the words are never touched) ── */
/* Move chord k (0-based, chart order) over the word at { line, col } (line: the lyric line's number in the file). */
export function moveChord(text, k, to) {
  const P = parseChart(text);
  const c = P.chords[k];
  if (!c) return { error: `the chart has no chord ${k + 1}` };
  const ri = P.rows.findIndex(r => r.kind === 'cl' && r.lyricLine === to.line);
  if (ri < 0) return { error: `line ${to.line} has no chord line above it` };
  const place = P.chords.map(x => ({ row: x.row, col: x.col }));
  place[k] = { row: ri, col: to.col };
  const key = (p) => p.row * 100000 + p.col;
  if ((k > 0 && key(place[k - 1]) >= key(place[k])) || (k + 1 < place.length && key(place[k + 1]) <= key(place[k]))) return { error: `chord ${k + 1} would pass or land on the chord beside it` };
  return { text: rewrite(P, text, place, P.chords.map(x => x.name)) };
}
/* Rename chord k (chord-vs-bass answered with the bass's chord). */
export function renameChord(text, k, name) {
  const P = parseChart(text);
  if (!P.chords[k]) return { error: `the chart has no chord ${k + 1}` };
  const names = P.chords.map(x => x.name); names[k] = name;
  return { text: rewrite(P, text, P.chords.map(x => ({ row: x.row, col: x.col })), names) };
}
function rewrite(P, text, place, names) {
  const lines = P.lines.slice();
  const byRow = new Map();
  P.chords.forEach((c, k) => { const p = place[k]; (byRow.get(p.row) || byRow.set(p.row, []).get(p.row)).push({ col: p.col, name: names[k] }); });
  P.rows.forEach((r, ri) => { if (r.kind === 'cl') lines[r.line - 1] = byRow.has(ri) ? chordLine(byRow.get(ri).sort((a, b) => a.col - b.col)) : '!'; });
  return lines.filter(t => t !== '!').join('\n') + (text.endsWith('\n') ? '\n' : '');
}
