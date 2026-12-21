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
  /* a diminished, half-diminished or augmented chord is not its root's major or minor, and the site has no shape
     for it: his call (review m1, 2026-12-17) */
  if (/^(dim|aug|\+|°|ø)|b5|#5/.test(m[3])) return { name: n, kind: 'no-shape' };
  /* a sus chord has no third, and the plain major it folded to adds one: Everlong's Bsus2 went out as B, its D# against
     the song's D (site review 2026-12-21). His call too: a shape, or the power chord. */
  if (/sus/.test(m[3])) return { name: n, kind: 'no-shape' };
  const rest = m[3].replace(/^\//, '/');
  const seventh = /^(7|maj7|M7|m7|9|11|13)$/.test(rest) || /^(7|maj7)\//.test(rest);
  return { name: m[1] + (m[2] || ''), kind: seventh ? 'seventh-folded' : 'chord-folded' };
}

const LABEL_ES = { Intro: 'Intro', Chorus: 'Coro', Interlude: 'Interludio', Solo: 'Solo', Bridge: 'Puente', Ending: 'Final', Outro: 'Final', Break: 'Pausa', 'Pre-Chorus': 'Pre-coro', Riff: 'Riff', Refrain: 'Estribillo' };
export const labelEs = (l) => LABEL_ES[l] || l.replace(/^Pre-Chorus\b/, 'Pre-coro').replace(/^Break\b/, 'Pausa').replace(/^Verse\b/, 'Estrofa').replace(/^Chorus\b/, 'Coro').replace(/^Bridge\b/, 'Puente').replace(/^Interlude\b/, 'Interludio').replace(/^Outro\b/, 'Final');
const fem = (es) => /^(Intro|Estrofa|Parte)\b/.test(es);

/* The level by rule (work order Part 4): every chord open and taught -> Full only; otherwise both, always opening on
   Full (Jonathan, 2026-12-17: "everything should default to full chord version"; it used to open on Power when a chord
   had no open shape the class knows). ctx.openShapes: CHORD_DIAGRAMS position 0;
   ctx.taught: CHORD_NAMES (app/chordlinks.js) — the open chords Module 4 ("Open Chords") teaches. */
export function levelRule(names, ctx, custom = {}) {
  const openTaught = names.filter(n => ctx.openShapes[n] && ctx.taught.includes(n));
  const notOpen = names.filter(n => !openTaught.includes(n) && !custom[n]);
  if (!notOpen.length) return { versions: 'full', chordStart: 'full', openTaught, notOpen };
  return { versions: 'both', chordStart: 'full', openTaught, notOpen };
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
     A.sectionMeters [meter|null]         each section's meter from his chart marks (meter-sections), or none
     A.lastBar    the card's last bar (record-longer)
     A.beatMap    'map' | 'grid'
     A.cents      a pitch shift in cents, or 0
     A.hz         the file name's tuning (440, or the record's own when left as recorded)
     A.level      { versions, chordStart }
     A.genre, A.songsLevel  (only when the song is not on the Songs page yet)
     A.song, A.artist, A.lang
     A.fold       { chartName: cardName }  (seventh-folded / chord-folded)
     A.barChord   { bar: { from, to } }    (chord-vs-bass answered with the bass's chord)
   ctx: { analysis, id, slug, placement: { library, alsoOnSongs, forUnit } | null, customShapes, onSongsPage, meter }
     ctx.meter    the meter by name ("3/4", "4/4", "6/4", "6/8"; song-build.mjs METERS), or null: the analysis's count / 4.
   Returns { S, names, songKey, problems }: problems are sentences the caller refuses with.
   SIX_EIGHT (fix round 3, R2-1; round 5, R3-1/R3-3): the site's 6/8 is beatsPerBar 2 + countSix, two big beats of
   three eighths (luna, ella, arsenal-efectivo, perdon-mama). With --meter 6/8 song-analyze.py tracks the EIGHTH note
   (the level is his answer: his big beats a minute x 3, prepare --felt-bpm, or the analyzer's counted beat when he
   confirmed the reading the meter flag named) and counts 6 a bar; so a chord's beats are divided by 3 (big beats;
   an eighth is 1/3; the last chord of a bar takes what is left, so the bar sums exactly), the file's bpm is the
   eighths a minute (as ella's 185) and feltBpm is "<bpm> / 3". card-v2.mjs writes a beat that is k thirds as
   "k / 3" (exact: 1bv places every start on an eighth column). No tempo range decides the level here: the meter
   flag asks it. */
export function draftSpec(ctx, A) {
  const an = ctx.analysis, bm = an.beatMap;
  const problems = [];
  const six8 = ctx.meter === '6/8';
  const counted = an.meter.beatsPerBar;
  if (six8 && counted !== 6) problems.push(`The meter is 6/8, but the analysis counted ${counted} beats a bar, not 6 eighths: run prepare again with --meter 6/8.`);
  const unit = six8 ? 3 : 1;   // tracked beats (eighths) in one card beat (a big beat)
  const bpb = six8 ? 2 : counted;
  const lastBar = A.lastBar || an.bars.length;
  const bar = (b) => an.bars[b - 1];
  const nameOf = (n, b) => {
    if (n == null || n === 'N.C.') return '-';   // N.C.: the card rests (review M5)
    if (A.barChord[b] && A.barChord[b].from === n) n = A.barChord[b].to;
    return A.fold[n] || n;
  };
  /* RESTRIKE (fix round 5, found on Ella): his chart names the same chord twice in a row (a verse's Em on two lines);
     the sheet lights a name only where a note starts, so the card starts a new note there ("^Em" in the spec's chart,
     spec-v2.mjs), as ca-39 was written by hand. Where: analysis.chordTimes, each chart chord's bar and beat. */
  const restrike = {};
  (an.chordTimes || []).forEach((c, k, all) => {
    if (!k || c.bar < 1 || nameOf(c.chord, c.bar) !== nameOf(all[k - 1].chord, all[k - 1].bar)) return;
    (restrike[c.bar] = restrike[c.bar] || new Set()).add(c.beat - 1);
  });
  /* ...and where the site's loose read LIGHTS them (app/cards-sheet.js pcSheetAlign): a run of k names over one change
     of B bars gives name j to the notes that start j x B / k bars in, so name j needs a note starting at bar
     ceil(j x B / k) of the change. A restrike from the chart's words can sit a bar early of that (a song that ends
     on its last chord named twice and held into the record's last bar: name 2 never lit, the sheet check refused;
     closed loop distorted44, 2026-12-17). Add the note there too; an extra restrike lights nothing wrong. */
  {
    // a rest is no change on the site (pcSheetChanges): C, N.C., C is ONE change of C, named twice
    const ctAll = (an.chordTimes || []).filter(c => c.bar >= 1 && nameOf(c.chord, c.bar) !== '-');
    const abs = (c) => (c.bar - 1) * counted + (c.beat - 1);
    const end = lastBar * counted;
    for (let k0 = 0; k0 < ctAll.length;) {
      let k1 = k0 + 1;
      while (k1 < ctAll.length && nameOf(ctAll[k1].chord, ctAll[k1].bar) === nameOf(ctAll[k0].chord, ctAll[k0].bar)) k1++;
      const kk = k1 - k0, from = abs(ctAll[k0]), to = k1 < ctAll.length ? abs(ctAll[k1]) : end;
      const B = Math.max(1, Math.ceil((to - from) / counted - 1e-6));
      if (kk > 1 && kk <= B) {
        for (let j = 1; j < kk; j++) {
          const at = from + Math.ceil(j * B / kk - 1e-6) * counted;
          if (at >= to || at > end - 1) continue;
          const bar_ = Math.floor(at / counted) + 1, beat_ = at - (bar_ - 1) * counted;
          (restrike[bar_] = restrike[bar_] || new Set()).add(beat_);
        }
      }
      k0 = k1;
    }
  }
  const barStr = (b) => {
    const seg = [];
    let at = 0;
    for (const [n0, beats] of bar(b).chords) {
      const n = nameOf(n0, b), cut = [...(restrike[b] || [])].filter(x => x > at && x < at + beats).sort((x, y) => x - y);
      let from = at;
      for (const x of [...cut, at + beats]) { seg.push([n, x - from, from === at ? (restrike[b] || new Set()).has(at) : true]); from = x; }
      at += beats;
    }
    const merged = [];
    for (const [n, beats, re] of seg) { const l = merged[merged.length - 1]; if (l && l[0] === n && !(re && n !== '-')) l[1] += beats; else merged.push([n, beats, re && n !== '-' && (!l || l[0] === n)]); }
    const tok = ([n, , re]) => (re ? '^' : '') + n;
    if (merged.length === 1) return merged[0][0] === '-' ? '-' : tok(merged[0]);
    /* 6/8: thirds of a big beat; the last chord takes what is left of the bar (no ":beats"), so the bar adds up exactly */
    if (six8) return merged.map((m, i) => i === merged.length - 1 ? tok(m) : `${tok(m)}:${+(m[1] / unit).toFixed(6)}`).join(' ');
    return merged.map((m) => `${tok(m)}:${+m[1].toFixed(6)}`).join(' ');
  };
  const nameIn = (t) => t.split(':')[0].replace(/^\^/, '');
  const secs = A.sections.map((s, k) => ({ ...s, meter: A.sectionMeters ? A.sectionMeters[k] : null })).filter(s => s.fromBar <= lastBar).map((s, i, all) => ({ label: s.name, fromBar: s.fromBar, bars: (i + 1 < all.length ? all[i + 1].fromBar : lastBar + 1) - s.fromBar, meter: s.meter }));
  const names = uniq(secs.flatMap(s => Array.from({ length: s.bars }, (_, k) => barStr(s.fromBar + k))).flatMap(x => x.split(/\s+/).map(nameIn)).filter(n => n !== '-'));
  const lv = A.level;
  const withPower = lv.versions === 'both';
  const pw = (n) => /^[A-G][#b]?/.exec(n)[0] + '5';
  const sections_ = [];
  const sections = secs.map((s, i) => {
    const chart = Array.from({ length: s.bars }, (_, k) => barStr(s.fromBar + k));
    const ch = uniq(chart.flatMap(x => x.split(/\s+/).map(nameIn)).filter(n => n !== '-'));
    const es = labelEs(s.label);
    const out = { label: s.label, label_es: es, fromBar: s.fromBar, bars: s.bars, chart, ...(s.meter ? { meter: s.meter } : {}) };   // meter: his chart's mark (meter-sections; card-v2 re-counts the bars, meters.mjs)
    /* "the same chords as" an earlier section: the same bars, or one of the two is the other with bars before it
       (a first verse a bar shorter than the second) */
    const tail = (x, y) => x.length <= y.length && JSON.stringify(y.slice(y.length - x.length)) === JSON.stringify(x);
    /* ...and the same chords: a chorus that is only the last bars of a longer intro is not "the same chords as" it when
       the intro has chords the chorus never plays (Francés Limón, Friday check 2026-12-19) */
    const chordsOf = (c) => uniq(c.flatMap(x => x.split(/\s+/).map(nameIn)).filter(n => n !== '-')).sort().join(' ');
    const twin = secs.slice(0, i).find((p, j) => chordsOf(sections_[j].chart) === chordsOf(chart)
      && (tail(sections_[j].chart, chart) || tail(chart, sections_[j].chart)));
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
  const bpm = span ? Math.round(60 * counted / span) : Math.round(an.tempo.bpm);   // 6/8: the eighths a minute
  if (six8 && bm.pickupBeats && bm.pickupBeats % unit) problems.push(`The meter is 6/8, but the sung pickup is ${bm.pickupBeats} eighths, not whole big beats: ask the lead.`);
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
    feltBpm: six8 ? `${bpm} / 3` : bpm,
    beatsPerBar: bpb,
    ...(six8 ? { countSix: true } : {}),
    anchor: bm.anchor,
    durationSec: an.record.durationSec,
    oneFile: true,
  };
  if (A.cents) S.cents = A.cents;
  if (bm.pickupBeats) { S.pickupBeats = six8 ? Math.round(bm.pickupBeats / unit) : bm.pickupBeats; S.pickupAt = bm.pickupAt; }
  if (useMap) {
    S.barTimes = T.slice(0, lastBar + 1);
    /* a record that stops inside its last bar (Island in the Sun's video mp3, 2026-12-17: the closing bar line 2 s past
       the file, so the card was refused): that bar line goes at the file's end, the bar before it plays as measured */
    const n = S.barTimes.length, dur = S.durationSec;
    if (n > 1 && dur && S.barTimes[n - 1] > dur && S.barTimes[n - 2] < dur) S.barTimes[n - 1] = +dur.toFixed(3);
  }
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
  // a chart with no words (chords and sections only: words are never copied from web pages, 2026-12-17)
  if (ctx.chordsOnly) S.sheetChordsOnly = true;
  const base = lv.versions === 'power' ? uniq(names.map(pw)) : names;
  S.intro = `Play ${A.song} with the band: ${list(base, 'and')}.`;
  S.intro_es = `Toca ${A.song} con la banda: ${list(base, 'y')}.`;
  if (withPower) { S.intro_power = `Play ${A.song} with the band: ${list(uniq(names.map(pw)), 'and')}.`; S.intro_power_es = `Toca ${A.song} con la banda: ${list(uniq(names.map(pw)), 'y')}.`; }
  S.trackComment = `Measured by tools/song-build.mjs (tools/song-analyze.py: ${useMap ? `a beat map of ${S.barTimes.length} bar lines, the largest gap from a steady grid ${bm.maxGapMs} ms` : 'a steady grid'}; beat 1 from the bass${six8 ? '; 6/8: six tracked eighths a bar, counted as two big beats' : ''}).`;
  S.sections = sections;
  return { S, names, songKey: songKey(A.song), problems };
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
