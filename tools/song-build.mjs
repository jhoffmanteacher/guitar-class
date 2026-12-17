#!/usr/bin/env node
/* song-build.mjs — ONE COMMAND for a new play-along song: prepare, then apply, then upload (the play-along builder,
   Part 4, 2026-12-17). It runs the Part 1-3 tools in the right order and carries their numbers between them, so a
   thread runs three commands instead of eight. The full story, the flag-owner table and the folder layout:
   tools/song-build/README.md.

     node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt> --song "<title>" --artist "<artist>"
          --lang en|es [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <site copy>]
          [--words <whisper words.json>] [--rebuild ca-N]
     node tools/song-build.mjs apply <dir> [--root <site copy>] [--skip-links] [--keep-going]
     node tools/song-build.mjs upload <dir>

   prepare  changes NO repo file (git status is compared before and after). Copies the inputs into <dir>/in/, measures
            (playalong-measure.py), the song check (Whisper words; cached in <dir>/words.json and reused, so a
            re-run is byte-identical), analyze (song-analyze.py), the chart (mask, chord over word, the sheet), drafts
            spec.json, the card --dry-run, the sheet check, a Fretboard Animation readiness line, and ends with
            FLAGS.json (one entry per judgment call) and REPORT.md. Same inputs -> byte-identical FLAGS.json and
            spec.json. Default <dir>: /tmp/song-build/<song as kebab>/ (never inside the checkout).
            A chart pdf with no text layer stops at once with exit 3 and "this chart is a picture: the first pass reads
            it": FLAGS.json then holds one "chart-picture" flag; the first pass types chart.txt and prepare runs again
            with it.
            --words seeds the Whisper cache from an earlier run (song-check.py's shape). --rebuild ca-N rebuilds a
            SHIPPED card (proofs, the Part 6 run): its id, track key and place on the site (library, alsoOnSongs,
            forUnit) are read from this checkout; the music still comes from the record and the chart.
   apply    reads <dir>/decisions.json (one answer per flag id; refuses with a sentence when one is missing, is
            "ask-jonathan", settles a Jonathan flag without "by": "jonathan", or asks for a change apply cannot make),
            then builds for real, stopping at the first failure and naming the step: the spec and chart from the
            answers, the sheet pdf and its check, the card writer with --from (pitch shift if decided, one level with
            loudness.py's rules) into a private folder <dir>/private/, the card, track, pins, both SONG_FILES entries
            and tools/private-sheets.json (tools/new-playalong.mjs spec v2), beat-audit.py (a constant offset it reports
            is applied once to the anchor and the clock pin, then it runs once more), the full checks.mjs, and
            playalong-loop.mjs --only <id> --shots <dir>/shots. It writes only the files listed in ALLOWED below and
            uploads nothing.
   upload   only once the SONG_FILES entries are on origin/main: song-upload.mjs --dry-run, then the upload and its
            read-back, from the copies in <dir>/private/.
   Nothing here pushes. Exit: 0 done; 1 a step failed (named); 2 usage or refused; 3 the chart is a picture. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename, extname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { mergeFlags, flagsText, sha256, checkDecisions, changed, same, JONATHAN, FIRST_PASS } from './song-build/flags.mjs';
import { draftSpec, foldName, levelRule, songsLevelRule, kebab, moveChord, renameChord } from './song-build/draft.mjs';
import { parseChart, maskChart, maskFlags, validateChart, checkSheet, PICTURE } from './song-chart.mjs';
import { placeChords, sungWordsOf } from './song-words.mjs';
import { fretboard } from './song-build/shapes.mjs';
import { model } from './song-build/spec-v2.mjs';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const J = (x) => JSON.stringify(x, null, 1) + '\n';
const VENV_PY = join(homedir(), '.cache/gc-song-check/venv/bin/python');
const PY = existsSync(VENV_PY) ? VENV_PY : 'python3';
const fileSha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
/* What apply may write (the card writer's files, the private list, the pins; sw.js is checks.mjs's). */
export const ALLOWED = ['app/snippets.js', 'class-activities.js', 'CHANGELOG.md', 'app/songfiles.js', 'teacher-songfiles.js',
  'app/explore.js', 'tools/private-sheets.json', 'tools/checks.mjs', 'tools/checks/activities-page.mjs', 'tools/checks/audio.mjs',
  'tools/checks/card-views.mjs', 'tools/checks/cards.mjs', 'tools/checks/fingerview.mjs', 'tools/playalong-loop.mjs',
  'tools/sheet-align-test.mjs', 'tools/built-songs-sim.mjs', 'sw.js'];

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const VALUED = ['--song', '--artist', '--lang', '--tab', '--shapes', '--out', '--root', '--words', '--rebuild'];
const pos = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !VALUED.includes(all[i - 1]));
let LOG = null;
const say = (m) => { console.log(m); if (LOG) LOG.push(m); };
const die = (m, code = 2) => { console.error('song-build: ' + m); if (LOG) LOG.push('STOP: ' + m); process.exit(code); };
function run(what, bin, args, o = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 256 << 20, ...o });
  if (o.log) writeFileSync(o.log, (r.stdout || '') + (r.stderr || ''));
  return r;
}
const gitStatus = (root) => { const r = spawnSync('git', ['-C', root, 'status', '--porcelain'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout : null; };
const inside = (p, root) => { const r = relative(root, p); return !r.startsWith('..') && !isAbsolute(r); };

/* The site's numbers prepare needs: the open shapes, the taught chords, the Songs page's lists, the ids. */
function siteFacts(root) {
  const rd = (f) => readFileSync(join(root, f), 'utf8');
  const fb = fretboard(rd('guitar-diagrams.js'), (m) => die(m, 1));
  const ctx = { window: {}, console }; ctx.self = ctx.window; vm.createContext(ctx);
  vm.runInContext(rd('guitar-diagrams.js') + ';this.__CD = CHORD_DIAGRAMS;', ctx);
  const taught = vm.runInNewContext(/^const CHORD_NAMES = (\[[^\]]*\]);/m.exec(rd('app/chordlinks.js'))[1]);
  const explore = rd('app/explore.js');
  const block = (name) => { const i = explore.indexOf(`const ${name} = {`); return explore.slice(i, explore.indexOf('};', i)); };
  return { fb, lib: ctx.__CD, taught, openShapes: fb.OPEN_SHAPES, genres: block('SONG_GENRES'), levels: block('SONG_LEVELS'), rd };
}
/* THE ID: max-ever-used + 1, worked out here (the RETIRED IDS note in class-activities.js names the next id, but it
   can lag a card that already took it): every `ca-N` named anywhere in class-activities.js (the cards, the RETIRED IDS
   paragraph, comments) and in tools/checks.mjs (a pin can name an id reserved for a card still to land), plus one. */
export function nextId(root) {
  const nums = [];
  for (const f of ['class-activities.js', 'tools/checks.mjs']) for (const m of readFileSync(join(root, f), 'utf8').matchAll(/\bca-(\d+)\b/g)) nums.push(Number(m[1]));
  return `ca-${Math.max(...nums.filter(n => n < 9000)) + 1}`;
}
function loadCards(root) {
  const ctx = { window: {}, console }; ctx.self = ctx.window; vm.createContext(ctx);
  vm.runInContext(readFileSync(join(root, 'class-activities.js'), 'utf8'), ctx, { filename: 'class-activities.js' });
  return ctx.window.CLASS_ACTIVITIES;
}
/* The card and the track out of new-playalong's dry run (the JS it would write, run in a vm). */
function dryParts(out) {
  const a = out.indexOf('── app/snippets.js, last in SNIPPET_TRACKS ──\n'), b = out.indexOf('\n── class-activities.js, last in the array ──\n'), c = out.indexOf('\n── the pins ──');
  if (a < 0 || b < 0 || c < 0) return null;
  const trackJs = out.slice(out.indexOf('\n', a) + 1, b), cardJs = out.slice(out.indexOf('\n', b + 1) + 1, c);
  const track = vm.runInNewContext('({' + trackJs + '})');
  const card = vm.runInNewContext('[' + cardJs + ']')[0];
  const key = Object.keys(track)[0];
  return { track: { key, track: track[key] }, card };
}

/* ═══ the answers -> what draftSpec needs, and the chart ═══ */
const HANDLED = new Set(['title-artist', 'language', 'section-start', 'record-longer', 'beat-map', 'audit-shift', 'chord-level', 'genre',
  'songs-level', 'seventh-folded', 'chord-folded', 'chord-vs-bass', 'tuning-shift', 'tuning-distorted', 'chord-word-unclear', 'chord-word-blocked']);
function resolveAnswers(prep, flags, ans, chartText) {
  const refusals = [];
  const an = prep.analysis;
  const of = (kind) => flags.filter(f => f.kind === kind);
  const val = (f) => ans[f.id];
  for (const f of changed(flags, ans)) if (!HANDLED.has(f.kind)) refusals.push(`Flag ${f.id} (${f.kind}) is answered ${JSON.stringify(val(f))}, not the proposal: apply cannot make that change itself. Change the input (chart.txt, shapes.json) and run prepare again.`);
  const ta = of('title-artist')[0], A = { fold: {}, barChord: {} };
  A.song = val(ta).song; A.artist = val(ta).artist;
  A.lang = val(of('language')[0]);
  if (!['en', 'es'].includes(A.lang)) refusals.push(`The language answer is "${A.lang}": en or es.`);
  A.sections = of('section-start').map(f => ({ name: f.evidence.section, fromBar: val(f) }));
  A.sections.forEach((s, i) => { if (!Number.isInteger(s.fromBar) || s.fromBar < 1 || (i && s.fromBar <= A.sections[i - 1].fromBar)) refusals.push(`Section "${s.name}" starts at ${JSON.stringify(s.fromBar)}: a whole bar number after the section before.`); });
  const rl = of('record-longer')[0];
  A.lastBar = rl && val(rl) && val(rl).lastBar ? val(rl).lastBar : an.bars.length;
  if (!(A.lastBar >= 1 && A.lastBar <= an.bars.length)) refusals.push(`The last bar ${A.lastBar} is past the record's ${an.bars.length} measured bars.`);
  A.beatMap = val(of('beat-map')[0]);
  if (!['map', 'grid'].includes(A.beatMap)) refusals.push(`The beat-map answer is "${A.beatMap}": map or grid.`);
  A.level = val(of('chord-level')[0]);
  if (!A.level || !['full', 'both', 'power'].includes(A.level.versions)) refusals.push('The chord-level answer needs { "versions": "full" | "both" | "power", "chordStart": "full" | "power" }.');
  const g = of('genre')[0], sl = of('songs-level')[0];
  if (g) A.genre = val(g);
  if (sl) A.songsLevel = val(sl);
  for (const f of [...of('seventh-folded'), ...of('chord-folded')]) A.fold[f.evidence.chart] = val(f);
  for (const f of of('no-shape')) if (typeof val(f) === 'string') A.fold[f.evidence.chart] = val(f);
  A.cents = 0; A.hz = 440;
  const ts = of('tuning-shift')[0], td = of('tuning-distorted')[0];
  if (ts && val(ts) && typeof val(ts) === 'object' && typeof val(ts).cents === 'number') A.cents = val(ts).cents;
  if (td) { const v = val(td); if (v && typeof v === 'object' && typeof v.cents === 'number') A.cents = v.cents; else A.hz = Math.round(an.tuning.refHz); }
  /* the chart: proposals that move a chord, answers that move or rename one */
  let text = chartText;
  for (const f of of('chord-vs-bass')) {
    const v = val(f);
    if (v === f.proposed) continue;
    A.barChord[f.evidence.bar] = { from: f.evidence.chart, to: v };
    for (const c of an.chordTimes.filter(c => c.bar === f.evidence.bar && c.chord === f.evidence.chart)) { const r = renameChord(text, c.i, v); if (r.error) refusals.push(`Flag ${f.id}: ${r.error}.`); else text = r.text; }
  }
  for (const f of [...of('chord-word-unclear'), ...of('chord-word-blocked')]) {
    const v = val(f);
    if (v == null || v === 'keep') continue;
    if (typeof v !== 'object' || !Number.isInteger(v.line) || !Number.isInteger(v.col)) { refusals.push(`Flag ${f.id}: the answer is { "line": n, "col": n } (a word's place) or "keep".`); continue; }
    const r = moveChord(text, f.evidence.chordIndex, v);
    if (r.error) refusals.push(`Flag ${f.id}: ${r.error}.`); else text = r.text;
  }
  return { A, refusals, chart: text };
}

/* ═══ prepare ═══ */
async function prepare() {
  const [rec, chart] = pos;
  const song = opt('--song'), artist = opt('--artist'), lang = opt('--lang');
  if (!rec || !chart || !song || !artist || !lang) die('usage: node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt> --song "<title>" --artist "<artist>" --lang en|es [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <dir>] [--words <words.json>] [--rebuild ca-N]');
  if (!['en', 'es'].includes(lang)) die('--lang is en or es');
  const ROOT = resolve(opt('--root') || HERE);
  const DIR = resolve(opt('--out') || join('/tmp/song-build', kebab(song)));
  for (const r of [HERE, ROOT]) if (inside(DIR, r)) die(`the working folder ${DIR} is inside the checkout ${r}: working files never go in the repo`);
  for (const p of [rec, chart, opt('--tab'), opt('--shapes'), opt('--words')].filter(Boolean)) if (!existsSync(p)) die(`no file at ${p}`);
  if (opt('--rebuild') && loadCards(ROOT).some(x => x.id === opt('--rebuild'))) die(`--rebuild ${opt('--rebuild')}: ${ROOT} still has that card: rebuild into a copy with the card and its track taken out`);
  const before = [gitStatus(HERE), gitStatus(ROOT)];
  LOG = [];
  const t0 = Date.now();
  const W = (...p) => join(DIR, ...p);
  for (const d of ['in', 'work', 'work/sheet']) mkdirSync(W(d), { recursive: true });
  const step = (m) => say(`· ${m}`);

  /* 1. the inputs, copied */
  const recIn = W('in', basename(rec));
  if (resolve(rec) !== recIn) copyFileSync(rec, recIn);
  const chartExt = extname(chart).toLowerCase() === '.pdf' ? '.pdf' : '.txt';
  const chartIn = W('in', 'chart' + chartExt);
  if (resolve(chart) !== chartIn) copyFileSync(chart, chartIn);
  const tabIn = opt('--tab') ? W('in', 'tab' + extname(opt('--tab')).toLowerCase()) : null;
  if (tabIn && resolve(opt('--tab')) !== tabIn) copyFileSync(opt('--tab'), tabIn);
  const shapesIn = opt('--shapes') ? W('in', 'shapes.json') : null;
  if (shapesIn && resolve(opt('--shapes')) !== shapesIn) copyFileSync(opt('--shapes'), shapesIn);
  step(`inputs copied to ${W('in')}`);

  /* 2. the chart as text (a picture stops here: the first pass reads it) */
  const chartTxt = W('work', 'chart.txt');
  if (chartExt === '.pdf') {
    const r = run('from-pdf', process.execPath, [join(HERE, 'tools/song-chart.mjs'), 'from-pdf', chartIn, chartTxt]);
    if (r.status === 2) {
      const flags = mergeFlags([['song-build', [{ kind: 'chart-picture', question: `${PICTURE}: type chart.txt from in/chart.pdf in the format of tools/song-chart.mjs's header, list the chords back, then run prepare again with that chart.txt.`, proposed: null, evidence: { pages: (/\((\d+) page/.exec(r.stdout) || [])[1] | 0 }, confidence: 1, owner: 'first-pass' }]]]);
      writeFileSync(W('FLAGS.json'), flagsText(flags));
      writeFileSync(W('prep.json'), J({ status: 'chart-picture' }));
      writeFileSync(W('REPORT.md'), `# ${song} — ${artist}: prepare stopped\n\n${PICTURE}. The chart (in/chart.pdf) has no text layer. Type chart.txt from it, then run prepare again with the chart.txt.\n`);
      console.log(`song-build: ${PICTURE} (${chart})`);
      process.exit(3);
    }
    if (r.status !== 0) die(`the chart pdf could not be read (tools/song-chart.mjs from-pdf):\n${r.stdout}${r.stderr}`, 1);
  } else copyFileSync(chartIn, chartTxt);
  const chartText = readFileSync(chartTxt, 'utf8');
  const v = validateChart(chartText);
  if (v.errors.length) die(`the chart does not pass tools/song-chart.mjs validate:\n  ${v.errors.join('\n  ')}`, 1);
  step(`chart: ${parseChart(chartText).chords.length} chord names, ${parseChart(chartText).sections.length} sections`);

  /* 3. measure (playalong-measure.py) — evidence for the first pass; cached by the record's hash */
  const recSha = fileSha(recIn);
  if (!(existsSync(W('work', 'measure.txt')) && existsSync(W('work', 'measure.sha')) && readFileSync(W('work', 'measure.sha'), 'utf8') === recSha)) {
    const r = run('measure', 'python3', [join(HERE, 'tools/playalong-measure.py'), recIn]);
    if (r.status !== 0) die(`playalong-measure.py failed:\n${r.stdout}${r.stderr}`, 1);
    writeFileSync(W('work', 'measure.txt'), r.stdout); writeFileSync(W('work', 'measure.sha'), recSha);
  }
  step('measured (work/measure.txt)');

  /* 4. the song check: Whisper's words, cached in the folder */
  let wordsFrom;
  if (existsSync(W('words.json'))) wordsFrom = 'the cache (words.json, reused)';
  else if (opt('--words')) { copyFileSync(opt('--words'), W('words.json')); wordsFrom = `seeded from ${basename(opt('--words'))}`; }
  else {
    const slug = kebab(song);
    const r = run('song-check', PY, ['-I', join(HERE, 'tools/song-check.py'), recIn, '--slug', slug, '--lang', lang, '--chart', chartTxt, '--no-measure', '--out', W('work', 'song-check')]);
    if (r.status !== 0) die(`song-check.py failed:\n${(r.stdout || '').slice(-2000)}${(r.stderr || '').slice(-2000)}`, 1);
    copyFileSync(W('work', 'song-check', `${slug}.words.json`), W('words.json'));
    wordsFrom = 'Whisper, this run (song-check.py; now cached)';
  }
  const wordsJson = JSON.parse(readFileSync(W('words.json'), 'utf8'));
  step(`words: ${wordsFrom}`);

  /* 5. analyze (song-analyze.py) */
  const r5 = run('analyze', PY, ['-I', join(HERE, 'tools/song-analyze.py'), recIn, '--chart', chartTxt, '--words', W('words.json'), '--out', W('work', 'analysis'), '--lang', lang, '--slug', kebab(song)]);
  if (r5.status !== 0) die(`song-analyze.py failed:\n${(r5.stdout || '').slice(-3000)}${(r5.stderr || '').slice(-3000)}`, 1);
  const an = JSON.parse(readFileSync(W('work', 'analysis', 'analysis.json'), 'utf8'));
  step((r5.stdout || '').trim().split('\n').pop());

  /* 6. the chart: masked, chords over the sung word */
  const mk = maskChart(chartText);
  writeFileSync(W('work', 'masked.txt'), mk.text);
  const pl = placeChords(mk.text, an.chordTimes, sungWordsOf(wordsJson));
  writeFileSync(W('work', 'placed.txt'), pl.text);
  writeFileSync(W('work', 'placed-report.txt'), pl.report.join('\n') + '\n');
  const c = pl.counts;
  step(`chart: ${mk.masked.length} words masked; chords over words: ${c.kept} kept, ${c.moved} moved, ${c.unclear} unclear, ${c.blocked} blocked, ${c.band} band alone`);
  const wordFlags = pl.flags.map(f => {
    const k = /^Chord (\d+) /.exec(f.question);
    const ev = k ? { chordIndex: Number(k[1]) - 1, ...f.evidence } : f.evidence;
    return { ...f, evidence: ev, proposed: f.proposed == null || f.kind === 'chord-word-missing' ? 'keep' : f.proposed };
  });

  /* 7. the site's facts, the id, the placement */
  const site = siteFacts(ROOT);
  let id, slug = null, placement = null;
  if (opt('--rebuild')) {
    const card = loadCards(HERE).find(x => x.id === opt('--rebuild'));
    if (!card) die(`--rebuild ${opt('--rebuild')}: no such card in this checkout`);
    id = card.id; slug = card.card && card.card.track;
    placement = { library: card.library !== false, alsoOnSongs: !!card.alsoOnSongs, forUnit: card.forUnit == null ? null : card.forUnit };
    if (loadCards(ROOT).some(x => x.id === id)) die(`--rebuild ${id}: ${ROOT} still has that card: rebuild into a copy with the card and its track taken out`);
  } else id = nextId(ROOT);
  const onSongs = !placement || placement.library || placement.alsoOnSongs;

  /* 8. the flags of this part (the judgment calls the spec needs) */
  const own = [];
  const F = (kind, question, proposed, evidence, confidence, owner = 'first-pass') => own.push({ kind, question, proposed, evidence, confidence, owner });
  const header = chartText.split('\n').filter(l => l.startsWith('#')).join(' ').toLowerCase();
  F('title-artist', `The title and the artist, as the card and the file names will show them: "${song}" by ${artist}. Right?`, { song, artist }, { titleInChartHeader: header.includes(song.toLowerCase()), artistInChartHeader: header.includes(artist.toLowerCase()) }, 0.8);
  F('language', `The song's language for the Songs page: ${lang}. Right?`, lang, { asked: lang, whisper: wordsJson.language || null }, wordsJson.language && wordsJson.language !== lang ? 0.4 : 0.9);
  const secs = an.sections;
  for (const s of secs) F('section-start', `Where does ${s.name} start? The code says bar ${s.fromBar}.`, s.fromBar, { section: s.name, bar: s.fromBar, t: an.beatMap.barTimes ? an.beatMap.barTimes[s.fromBar - 1] : null, why: s.evidence }, 0.8);
  const bm = an.beatMap;
  F('beat-map', `A beat map (one time per bar) or a steady grid? The code picked "${bm.chosen}": the bar lines stray up to ${bm.maxGapMs} ms from a straight line.`, bm.chosen, { maxGapMs: bm.maxGapMs, bars: (bm.barTimes || []).length - 1, gridBpm: bm.gridBpm || null }, 0.9);
  F('audit-shift', 'After the card is written, beat-audit.py measures the map against the record. If it reports a constant offset, move the anchor (and the clock pin) by it once and audit again?', 'apply-once', { analysisShiftMs: bm.shiftMs == null ? null : bm.shiftMs, audit: bm.audit || null }, 0.9);
  const shapes = shapesIn ? JSON.parse(readFileSync(shapesIn, 'utf8')) : {};
  const chartNames = [...new Set(parseChart(chartText).chords.map(x => x.name))];
  const folded = {};
  for (const n of chartNames) {
    if (shapes[n]) { folded[n] = n; continue; }
    const f = foldName(n);
    folded[n] = f.name;
    if (f.kind === 'no-shape') F('no-shape', `The chart has "${n}", which the site cannot play and his tab does not show. Which shape?`, null, { chart: n }, 0.2, 'jonathan');
    else if (f.kind) F(f.kind, `The chart has "${n}"; the card would play ${f.name}. Fold it?`, f.name, { chart: n, card: f.name }, 0.8);
  }
  if (shapesIn) {
    for (const n of chartNames) if (!shapes[n]) F('no-shape', `The chart has ${n} but his tab shows no shape for it. Which shape?`, site.openShapes[folded[n]] ? folded[n] : null, { chart: n, inTab: false, siteHasOpenShape: !!site.openShapes[folded[n]] }, 0.3, 'jonathan');
    for (const n of Object.keys(shapes)) if (!chartNames.includes(n)) F('chart-tab-disagree', `His tab has a shape for ${n}, which the chart never names. Leave it out?`, 'leave-out', { tab: n }, 0.6);
  }
  const cardNames = [...new Set(an.bars.flatMap(b => b.chords.map(([n]) => n)).filter(Boolean).map(n => folded[n] || foldName(n).name))];
  const custom = Object.fromEntries(Object.entries(shapes).filter(([n]) => chartNames.includes(n)));
  const lv = levelRule(cardNames, site, custom);
  F('chord-level', `Full chords only, or Full and Power? The code says ${lv.versions === 'full' ? 'Full only: every chord is an open chord the class has learned' : `both, opening on ${lv.chordStart === 'power' ? 'Power' : 'Full'}: ${lv.notOpen.join(', ')} ${lv.notOpen.length === 1 ? 'is' : 'are'} not an open chord the class knows`}.`, { versions: lv.versions, chordStart: lv.chordStart }, { chords: cardNames, openAndTaught: lv.openTaught, notOpenOrNotTaught: lv.notOpen }, 0.7);
  const skey = String(song).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (onSongs && !new RegExp(`'${skey}'`).test(site.genres)) F('genre', `The Songs page's Genre for "${song}" (rock, pop, latin, regional, soul, blues, reggae, folk, traditional, tv, other)?`, 'other', { onSongsPage: false }, 0.2);
  if (onSongs && !new RegExp(`'${skey}'`).test(site.levels)) F('songs-level', `The Songs page's Difficulty for "${song}"? By the rule (chords, shapes): ${songsLevelRule(cardNames, lv, custom)}.`, songsLevelRule(cardNames, lv, custom), { chords: cardNames.length, notOpen: lv.notOpen.length, custom: Object.keys(custom).length }, 0.6);

  const flags = mergeFlags([['song-build', own], ['song-analyze', an.flags], ['song-chart', maskFlags(mk.masked)], ['song-words', wordFlags]]);
  const fText = flagsText(flags), fSha = sha256(fText);

  /* 9. the spec with every proposal taken (what apply builds when the first pass accepts them all) */
  const key = (() => { const t = {}; an.bars.forEach(b => b.chords.forEach(([n, x]) => { if (n) { const m = folded[n] || foldName(n).name; t[m] = (t[m] || 0) + x; } })); return Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]; })();
  const prep = { status: 'prepared', tool: 'song-build', version: 1, song, artist, lang, id, slug, placement, key,
    customShapes: Object.keys(custom).length ? Object.fromEntries(Object.entries(custom).map(([n, d]) => [folded[n] || n, d])) : null,
    record: basename(recIn), recordSha256: recSha, chart: 'work/chart.txt', tab: tabIn ? basename(tabIn) : null, wordsFrom, flagsSha256: fSha, root: ROOT };
  const ans0 = Object.fromEntries(flags.map(f => [f.id, f.proposed]));
  const res = resolveAnswers({ analysis: an }, flags, ans0, pl.text);
  if (res.refusals.length) die(`the proposals do not make a spec (a bug in song-build):\n  ${res.refusals.join('\n  ')}`, 1);
  const { S } = draftSpec({ analysis: an, id, slug, placement, key, customShapes: prep.customShapes }, res.A);
  writeFileSync(W('work', 'final-chart.txt'), res.chart);
  writeFileSync(W('spec.json'), J(S));
  step(`spec.json drafted: ${id}, ${S.sections.length} sections, ${cardNames.join(' ')}, ${S.versions}${S.versions === 'both' ? ' (opens on ' + S.chordStart + ')' : ''}`);

  /* 10. the sheet, the dry run, the sheet check, Fretboard Animation */
  const sheetPdf = W('work', 'sheet', `${S.lyricsSheet}.pdf`);
  const rs = run('sheet', PY, ['-I', join(HERE, 'tools/song-sheet.py'), W('work', 'final-chart.txt'), sheetPdf, '--title', song, '--artist', artist]);
  if (rs.status !== 0) die(`song-sheet.py failed:\n${rs.stdout}${rs.stderr}`, 1);
  const dry = run('dry-run', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('spec.json'), '--dry-run', '--root', ROOT, '--sheet', sheetPdf]);
  writeFileSync(W('dry-run.txt'), (dry.stdout || '') + (dry.stderr || ''));
  const errors = [];
  let sheetLine = 'not run (the dry run refused)', fvLine = 'not counted (the dry run refused)';
  if (dry.status !== 0) errors.push(`The card's dry run refused the spec (dry-run.txt):\n${(dry.stderr || dry.stdout).trim()}`);
  else {
    const parts = dryParts(dry.stdout);
    const ck = await checkSheet(readFileSync(sheetPdf), { card: id, activity: parts.card, track: parts.track });
    if (ck.error) errors.push('The sheet check could not run: ' + ck.error);
    else {
      sheetLine = ck.modes.map(m => `${m.mode}: ${m.ok ? 'follows' : 'does NOT follow (' + m.why + ')'} (${m.names} chord names, ${m.changes} changes${m.loose ? `, loose read, ${m.unlit} never lit` : ''})`).join('; ');
      if (ck.modes.some(m => !m.ok)) errors.push('The lyric sheet does not follow the card: ' + sheetLine);
    }
    const { m } = model(S, site.fb);
    const FV = createRequire(import.meta.url)(join(ROOT, 'fingerview-core.js'));
    const SI = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
    const has = (sh) => { if (sh.fingers && sh.fingers.length) return true; const fr = {}; sh.frets.forEach(([s, f]) => { fr[SI[s]] = f; }); const lf = FV.libraryFingers(site.lib, sh.note, fr); return !!(lf && Object.keys(lf).length); };
    const full = Object.values(m.FULL || {}), pow = Object.values(m.POWER || {});
    fvLine = `${full.filter(has).length} of ${full.length} full chords have finger numbers${pow.length ? `; ${pow.filter(has).length} of ${pow.length} power chords` : ''}` +
      (full.some(sh => !has(sh)) ? ` (plain dots: ${full.filter(sh => !has(sh)).map(sh => sh.note).join(', ')})` : '');
  }
  step(`sheet check: ${sheetLine}`);
  step(`Fretboard Animation: ${fvLine}`);

  /* 11. FLAGS.json, REPORT.md, prep.json */
  writeFileSync(W('FLAGS.json'), fText);
  writeFileSync(W('prep.json'), J({ ...prep, analysis: 'work/analysis/analysis.json', sheet: relative(DIR, sheetPdf), errors }));
  const byOwner = (o) => flags.filter(f => f.owner === o);
  const kinds = {}; flags.forEach(f => { kinds[f.kind] = kinds[f.kind] || { 'first-pass': 0, jonathan: 0 }; kinds[f.kind][f.owner]++; });
  const T = an.beatMap.barTimes || [];
  const md = [
    `# ${song} — ${artist}: prepared`, '',
    `Folder ${DIR}. Record ${basename(recIn)} (sha256 ${recSha.slice(0, 12)}…, ${an.record.durationSec} s). Words: ${wordsFrom}.`, '',
    '## The song', '',
    `- Card ${id}${opt('--rebuild') ? ' (a rebuild: id, track key and place on the site from the shipped card)' : ' (the id worked out by song-build: max-ever-used + 1 over every ca-N named in class-activities.js — the cards, the RETIRED IDS paragraph — and tools/checks.mjs; the RETIRED IDS note is left alone, the spec names the id)'}, track '${S.slug}', file ${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${S.hz}hz-full.mp3 (private).`,
    `- Tempo ${S.bpm} a minute (the beat map's average; measured ${an.tempo.bpm}, ${an.tempo.steady ? 'steady' : 'not steady'}), meter ${an.meter.beatsPerBar} beats a bar (${an.meter.how}).`,
    `- Beat map: ${bm.chosen === 'map' ? `${T.length} bar lines` : 'a steady grid'}, anchor ${bm.anchor} s${bm.pickupBeats ? `, a ${bm.pickupBeats}-beat sung pickup from ${bm.pickupAt} s` : ''}; the largest gap from a steady grid ${bm.maxGapMs} ms.`,
    `- Key ${key}. Tuning ${an.tuning.cents >= 0 ? '+' : ''}${an.tuning.cents} cents (${an.distortion.distorted ? 'heavily distorted' : 'not distorted'}, crest ${an.distortion.value}).`,
    `- Chords on the card: ${cardNames.join(', ')}. Level: ${S.versions}${S.versions === 'both' ? `, opens on ${S.chordStart}` : ''}.`,
    `- Fretboard Animation: ${fvLine}.`,
    `- Lyric sheet: ${S.lyricsSheet}.pdf, ${mk.masked.length} words masked; chords over the sung word: ${c.kept} kept, ${c.moved} moved, ${c.unclear} unclear, ${c.blocked} blocked. Sheet check: ${sheetLine}.`,
    '', '## Sections', '', '| Section | From bar | Bars | Chords |', '|---|---|---|---|',
    ...S.sections.map(s => `| ${s.label} | ${s.fromBar} | ${s.bars} | ${[...new Set(s.chart.flatMap(x => x.split(/\s+/).map(t => t.split(':')[0])))].join(' ')} |`),
    '', `## Flags: ${flags.length} (${byOwner('first-pass').length} for the first pass, ${byOwner('jonathan').length} for Jonathan)`, '',
    '| Kind | First pass | Jonathan |', '|---|---|---|', ...Object.entries(kinds).map(([k, n]) => `| ${k} | ${n['first-pass']} | ${n.jonathan} |`), '',
    ...flags.map(f => `- **${f.id}** (${f.owner}, ${f.confidence}): ${f.question} Proposed: \`${JSON.stringify(f.proposed)}\`.`),
    '', ...(errors.length ? ['## Errors (apply will refuse until fixed)', '', ...errors.map(e => '- ' + e), ''] : []),
    'Next: the first pass writes decisions.json (`{ "flags": "' + fSha + '", "answers": { "<id>": { "answer": "accept", "by": "first-pass", "why": "…" } } }`), then `node tools/song-build.mjs apply ' + DIR + '`.', '',
  ].join('\n');
  writeFileSync(W('REPORT.md'), md);
  const after = [gitStatus(HERE), gitStatus(ROOT)];
  if (after[0] !== before[0] || after[1] !== before[1]) die('git status changed during prepare: it must change no repo file (a bug)', 1);
  writeFileSync(W('prepare.log'), LOG.join('\n') + '\n');
  say(`song-build prepare: ${flags.length} flags (${byOwner('first-pass').length} first pass, ${byOwner('jonathan').length} Jonathan), FLAGS.json sha256 ${fSha}; ${Math.round((Date.now() - t0) / 1000)} s; git status unchanged (${before[0] === '' ? 'clean' : 'as it was'}).`);
  if (errors.length) { console.error('song-build: prepare found errors (REPORT.md):\n  ' + errors.join('\n  ')); process.exit(1); }
}

/* ═══ apply ═══ */
async function apply() {
  const DIR = resolve(pos[0] || die('usage: node tools/song-build.mjs apply <dir> [--root <dir>] [--skip-links] [--keep-going]'));
  const W = (...p) => join(DIR, ...p);
  if (!existsSync(W('prep.json'))) die(`${DIR} has no prep.json: run prepare first`);
  const prep = JSON.parse(readFileSync(W('prep.json'), 'utf8'));
  if (prep.status === 'chart-picture') die(`prepare stopped: ${PICTURE}. Type chart.txt and run prepare again.`);
  if (prep.errors && prep.errors.length) die(`prepare found errors (REPORT.md): ${prep.errors[0].split('\n')[0]} Fix the input and run prepare again.`);
  const ROOT = resolve(opt('--root') || prep.root || HERE);
  const KEEP = argv.includes('--keep-going');
  LOG = [];
  const t0 = Date.now();
  const stepFail = (name, msg) => { say(`✗ ${name}: ${msg}`); writeFileSync(W('apply.log'), LOG.join('\n') + '\n'); console.error(`song-build apply: stopped at "${name}".`); process.exit(1); };
  const fText = readFileSync(W('FLAGS.json'), 'utf8');
  const flags = JSON.parse(fText).flags;

  /* 1. the decisions */
  if (!existsSync(W('decisions.json'))) die('apply refused: no decisions.json in the folder. The first pass writes it: one answer per flag id in FLAGS.json.');
  const D = JSON.parse(readFileSync(W('decisions.json'), 'utf8'));
  const chk = checkDecisions(flags, sha256(fText), D);
  const an = JSON.parse(readFileSync(W(prep.analysis), 'utf8'));
  const res = chk.refusals.length ? { refusals: [] } : resolveAnswers({ analysis: an }, flags, chk.answers, readFileSync(W('work', 'placed.txt'), 'utf8'));
  const refusals = [...chk.refusals, ...res.refusals];
  if (refusals.length) { console.error(`song-build: apply refused, nothing built (${refusals.length} reason${refusals.length === 1 ? '' : 's'}):`); refusals.forEach(r => console.error('  - ' + r)); process.exit(2); }
  const st = gitStatus(ROOT);
  if (st === null) die(`${ROOT} is not a git checkout`);
  if (st.trim()) die(`${ROOT} has uncommitted changes: apply needs a clean tree so it can show exactly what it wrote.\n${st}`);
  if (loadCards(ROOT).some(x => x.id === prep.id)) die(`${prep.id} is already a card in ${ROOT}: run prepare again for a new id`);
  const { S } = draftSpec({ analysis: an, id: prep.id, slug: prep.slug, placement: prep.placement, key: prep.key, customShapes: prep.customShapes }, res.A);
  writeFileSync(W('work', 'apply-spec.json'), J(S));
  writeFileSync(W('work', 'apply-chart.txt'), res.chart);
  say(`· decisions: ${flags.length} of ${flags.length} answered, ${changed(flags, chk.answers).length} differ from the proposal`);

  /* 2. the sheet and its check (before anything is written) */
  const PRIV = W('private');
  mkdirSync(join(W('work'), 'apply-sheet'), { recursive: true });
  const sheetPdf = W('work', 'apply-sheet', `${S.lyricsSheet}.pdf`);
  const rs = run('sheet', PY, ['-I', join(HERE, 'tools/song-sheet.py'), W('work', 'apply-chart.txt'), sheetPdf, '--title', S.song, '--artist', S.artist]);
  if (rs.status !== 0) stepFail('the sheet pdf', rs.stdout + rs.stderr);
  const dry = run('dry-run', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('work', 'apply-spec.json'), '--dry-run', '--root', ROOT, '--sheet', sheetPdf]);
  if (dry.status !== 0) stepFail('the card dry run', (dry.stderr || dry.stdout).trim());
  const parts = dryParts(dry.stdout);
  const ck = await checkSheet(readFileSync(sheetPdf), { card: S.id, activity: parts.card, track: parts.track });
  if (ck.error || ck.modes.some(m => !m.ok)) stepFail('the sheet check', ck.error || ck.modes.map(m => `${m.mode}: ${m.ok ? 'follows' : m.why}`).join('; '));
  say(`· the sheet follows the card (${ck.modes.map(m => m.mode).join(', ')})`);

  /* 3. level (pitch shift if decided) into the private folder, write the card, track, pins, lists */
  mkdirSync(PRIV, { recursive: true });
  const ENV = { ...process.env, GC_SONG_FILES_DIR: PRIV };
  const snap = Object.fromEntries(ALLOWED.map(f => [f, existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : null]));
  const fileName = `${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${S.hz}hz-full.mp3`;
  const recIn = W('in', prep.record);
  const write = (spec, tag) => {
    writeFileSync(W('work', `apply-spec${tag}.json`), J(spec));
    for (const f of [fileName, `${S.lyricsSheet}.pdf`]) rmSync(join(PRIV, f), { force: true });
    const r = run('card', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('work', `apply-spec${tag}.json`), '--root', ROOT, '--from', recIn, '--sheet', sheetPdf], { env: ENV, cwd: ROOT });
    writeFileSync(W('work', `card${tag}.log`), (r.stdout || '') + (r.stderr || ''));
    if (r.status !== 0) {
      const out = (r.stderr || '') + (r.stdout || '');
      if (/LU from the cure/.test(out)) writeFileSync(W('apply-flags.json'), J([{ kind: 'loudness-spread', owner: 'jonathan', question: 'The levelled file is outside the loudness test: level it anyway (--accept-spread is his call)?', evidence: { log: `work/card${tag}.log` } }]));
      stepFail('level and write the card (tools/new-playalong.mjs)', out.trim().split('\n').slice(-6).join('\n'));
    }
    say(`· ${(r.stdout || '').split('\n').find(l => l.includes('the copy:')) || 'levelled'}`.trim());
  };
  write(S, '');
  say(`· wrote ${S.id}, track '${S.slug}', the pins and both SONG_FILES entries (work/card.log)`);

  /* 4. beat-audit.py; one shift of a constant offset, then once more */
  const audit = (tag) => {
    const out = W('work', `audit${tag}.json`);
    const r = run('audit', 'python3', [join(ROOT, 'tools/beat-audit.py'), '--only', S.slug, '--root', ROOT, '--stage', '1', '--json', out], { env: ENV, cwd: ROOT });
    writeFileSync(W('work', `audit${tag}.txt`), (r.stdout || '') + (r.stderr || ''));
    if (r.status >= 2 || !existsSync(out)) stepFail('beat-audit.py', `exit ${r.status}: ${(r.stdout || '').trim().split('\n').slice(-4).join(' | ')}`);
    const tr = JSON.parse(readFileSync(out, 'utf8')).tracks.find(t => t.slug === S.slug);
    const f = tr && tr.files.find(x => x.bars);
    if (!f) stepFail('beat-audit.py', 'it measured no file of the track');
    const unclear = f.bars.filter(b => !b.clear).length;
    return { constMs: f.constant_ms, bars: f.bars.length, unclear, exit: r.status };
  };
  let a1 = audit('');
  say(`· beat-audit: constant ${a1.constMs} ms, cannot tell on ${a1.unclear} of ${a1.bars} bars (exit ${a1.exit})`);
  if (a1.unclear > 0.75 * a1.bars) {
    writeFileSync(W('apply-flags.json'), J([{ kind: 'audit-cannot-tell', owner: 'jonathan', question: `beat-audit.py cannot tell on ${a1.unclear} of ${a1.bars} bars (over 75%): the map needs ears. Ship it as measured?`, evidence: { unclear: a1.unclear, bars: a1.bars } }]));
    stepFail('beat-audit.py', `cannot tell on ${a1.unclear} of ${a1.bars} bars (over 75%): Jonathan's (apply-flags.json)`);
  }
  const shiftAns = chk.answers[flags.find(f => f.kind === 'audit-shift').id];
  let shifted = 0;
  if (a1.constMs != null && Math.abs(a1.constMs) >= 45 && shiftAns === 'apply-once') {
    shifted = a1.constMs / 1000;
    const r3 = (x) => Math.round((x + shifted) * 1000) / 1000;
    const S2 = { ...S, anchor: r3(S.anchor) };
    if (S.barTimes) S2.barTimes = S.barTimes.map(r3);
    if (S.pickupAt != null) S2.pickupAt = r3(S.pickupAt);
    for (const [f, b] of Object.entries(snap)) { if (b == null) rmSync(join(ROOT, f), { force: true }); else writeFileSync(join(ROOT, f), b); }
    say(`· the audit's constant ${a1.constMs} ms applied once to the anchor and every bar line; written again`);
    write(S2, '-shifted');
    a1 = audit('-shifted');
    say(`· beat-audit again: constant ${a1.constMs} ms, cannot tell on ${a1.unclear} of ${a1.bars} bars (exit ${a1.exit})`);
  } else say(`· no shift (${a1.constMs == null ? 'no constant measured' : Math.abs(a1.constMs) < 45 ? 'the constant is under the 45 ms it reports' : 'the answer was not to shift'})`);

  /* 5. the full checks (they write sw.js), then the play-along loop with screenshots */
  const ca = ['tools/checks.mjs', ...(argv.includes('--skip-links') ? ['--skip-links'] : [])];
  const rc = run('checks', process.execPath, ca, { cwd: ROOT, log: W('work', 'checks.txt') });
  say(`· node ${ca.join(' ')}: exit ${rc.status} (work/checks.txt)`);
  if (rc.status !== 0) {
    const bad = ((rc.stdout || '') + (rc.stderr || '')).split('\n').filter(l => l.includes('✗')).slice(0, 12).join('\n');
    if (!KEEP) stepFail('node tools/checks.mjs', bad);
    say(bad);
  }
  /* The loop's browser is its own business (tools/chrome-wall.mjs): a cloud container running as root needs the thread's
     two-line no-sandbox wrapper in the environment's browser variable (docs/claude-md-rationale.md); this tool starts no browser. */
  const env2 = { ...ENV };
  rmSync(W('shots'), { recursive: true, force: true });
  const rl = run('loop', process.execPath, ['tools/playalong-loop.mjs', '--only', S.id, '--shots', W('shots')], { cwd: ROOT, env: env2, log: W('work', 'playalong-loop.txt') });
  const shots = existsSync(W('shots')) ? readdirSync(W('shots')).filter(f => f.endsWith('.png')).sort() : [];
  say(`· playalong-loop --only ${S.id}: exit ${rl.status}; ${shots.length} screenshots in shots/ (work/playalong-loop.txt)`);
  if (rl.status !== 0 && !KEEP) stepFail('playalong-loop.mjs', ((rl.stdout || '') + (rl.stderr || '')).trim().split('\n').slice(-8).join('\n'));

  /* 6. what it wrote: only the allowed files */
  const now = gitStatus(ROOT).split('\n').filter(Boolean).map(l => l.slice(3));
  const extra = now.filter(f => !ALLOWED.includes(f));
  if (extra.length) stepFail('the files written', `apply wrote files outside its list: ${extra.join(', ')}`);
  const files = [fileName, `${S.lyricsSheet}.pdf`].map(f => ({ file: f, path: join(PRIV, f), sha256: fileSha(join(PRIV, f)), bytes: statSync(join(PRIV, f)).size }));
  writeFileSync(W('apply.json'), J({ id: S.id, slug: S.slug, root: ROOT, privateDir: PRIV, shiftedMs: Math.round(shifted * 1000), files, written: now, checksExit: rc.status, loopExit: rl.status, shots }));
  say(`song-build apply: ${S.id} built in ${ROOT} (${now.length} files: ${now.join(', ')}); private files in ${PRIV}; nothing uploaded, nothing pushed; ${Math.round((Date.now() - t0) / 1000)} s.`);
  say('Next: land the SONG_FILES entries (app/songfiles.js) and the TEACHER_SF_SONGS line on main, then `node tools/song-build.mjs upload ' + DIR + '`, then land the card.');
  writeFileSync(W('apply.log'), LOG.join('\n') + '\n');
  if (rc.status !== 0 || rl.status !== 0) process.exit(1);
}

/* ═══ upload ═══ */
function upload() {
  const DIR = resolve(pos[0] || die('usage: node tools/song-build.mjs upload <dir>'));
  if (!existsSync(join(DIR, 'apply.json'))) die('no apply.json: run apply first');
  const A = JSON.parse(readFileSync(join(DIR, 'apply.json'), 'utf8'));
  spawnSync('git', ['-C', HERE, 'fetch', '-q', 'origin'], { stdio: 'inherit' });
  const main = spawnSync('git', ['-C', HERE, 'show', 'origin/main:app/songfiles.js'], { encoding: 'utf8' }).stdout || '';
  const missing = A.files.filter(f => !main.includes(f.sha256));
  if (missing.length) die(`not on origin/main's SONG_FILES list yet: ${missing.map(f => f.file).join(', ')}. Land the list entries first (CLAUDE.md step 8), then upload.`);
  const paths = A.files.map(f => f.path);
  for (const f of A.files) if (fileSha(f.path) !== f.sha256) die(`${f.path} changed since apply (sha256): upload only the listed bytes`);
  const d = spawnSync(process.execPath, [join(HERE, 'tools/song-upload.mjs'), ...paths, '--dry-run'], { stdio: 'inherit' });
  if (d.status !== 0) die('song-upload.mjs --dry-run failed', 1);
  const u = spawnSync(process.execPath, [join(HERE, 'tools/song-upload.mjs'), ...paths], { stdio: 'inherit' });
  if (u.status !== 0) die('song-upload.mjs failed (its message is above)', 1);
  console.log(`song-build upload: ${paths.length} files uploaded and read back.`);
}

if (cmd === 'prepare') await prepare();
else if (cmd === 'apply') await apply();
else if (cmd === 'upload') upload();
else { console.log('usage: node tools/song-build.mjs prepare|apply|upload … (see the header and tools/song-build/README.md)'); process.exit(2); }
void same; void JONATHAN; void FIRST_PASS;
