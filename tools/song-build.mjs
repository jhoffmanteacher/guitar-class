#!/usr/bin/env node
/* song-build.mjs — ONE COMMAND for a new play-along song: prepare, then apply, then upload (the play-along builder,
   Part 4, 2026-12-17). It runs the Part 1-3 tools in the right order and carries their numbers between them, so a
   thread runs three commands instead of eight. The full story, the flag-owner table and the folder layout:
   tools/song-build/README.md.

     node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt> --song "<title>" --artist "<artist>"
          --lang en|es [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <site copy>]
          [--words <whisper words.json>] [--place-by-record|--place-by-words] [--layout <import.json>] [--rebuild ca-N] [--meter 3/4|4/4|6/4|6/8 [--felt-bpm N]] [--beat-bpm N]
          [--lead <part.txt>] [--advanced <part.txt>]
     node tools/song-build.mjs apply <dir> [--trial] [--dry-run] [--root <site copy>] [--skip-links] [--keep-going] [--replace <id>[,<id>]]
     node tools/song-build.mjs list <dir> [--root <fresh origin/main checkout>]
     node tools/song-build.mjs upload <dir> [--no-wait] [--wait-secs N] [--poll-secs N] [--zip-to <dir>]

   prepare  changes NO repo file (git status is compared before and after). Copies the inputs into <dir>/in/, measures
            (playalong-measure.py), the song check (Whisper words; cached in <dir>/words.json and reused, so a
            re-run is byte-identical), analyze (song-analyze.py), the chart (mask, chord over word, the sheet), drafts
            spec.json, the card --dry-run, the sheet check, a Fretboard Animation readiness line, and ends with
            FLAGS.json (one entry per judgment call) and REPORT.md. Same inputs -> byte-identical FLAGS.json and
            spec.json. Default <dir>: /tmp/song-build/<song as kebab>/ (never inside the checkout).
            A chart pdf with no text layer, or a chart that is an image, stops at once with exit 3 and "this chart is a
            picture: the first pass reads it": FLAGS.json then holds one "chart-picture" flag and <dir>/PICTURE.json
            remembers it; the first pass types chart.txt and prepare runs again with it into the SAME folder. A chart
            read from a picture, or --shapes (a tab the first pass read), goes live like any other (Jonathan,
            2026-12-17: "No, just go"): no question; REPORT.md and prep.json's "pictureRead" list the chords and shapes
            read, and the build-song report gives them to him in one line to spot-check.
            --meter 3/4|4/4|6/4|6/8: the meter by its name (never a bare count), Jonathan's answer to a meter flag, run
            only by the thread. song-analyze.py counts 3, 4 or 6 beats a bar. The meter flag is raised again proposing
            the forced meter (evidence.forced), so apply still needs his answer ("by": "jonathan", "askedOn",
            "askedProposal", "askedQuestion"; an "accept" only for this very question) in the new decisions.json. A record counted 6 a bar, or where 6 fits, asks him "6/4 or 6/8?" (SIX_COUNT).
            6/8 (fix round 5) is the site's 6/8 (beatsPerBar 2 + countSix, draft.mjs SIX_EIGHT): song-analyze.py tracks
            the EIGHTH note and counts 6. Which pulse is the eighth is HIS answer, never a tempo window: the meter flag
            names the reading (big beats a minute, a bar in seconds) and the other readings (SIX_EIGHT_READINGS);
            --felt-bpm N (his big beats a minute, 6/8 only) makes song-analyze.py track the eighth at 3 x N
            (--beat-bpm), and prepare stops if the tracker did not follow.
            HOW THE CHORDS ARE PLACED (tools/song-build/place.mjs, 2026-12-21): by the sung words; when that run shows
            trouble, by the record alone as well (song-analyze.py --no-whisper), and the better of the two is kept.
            For a song whose repeated sections share their words, where the sung-line match can land a chorus on the
            wrong repeat (Island in the Sun and Everlong, 2026-12-17: every section after the first repeat a part
            late). A switch to the record raises one first-pass flag, placed-by; prep.json keeps "placeByRecord":
            true. --place-by-record or --place-by-words forces one way and runs only that.
            FLAGS-OPEN.json: the flags that need an answer; the ones the code settled (settle.mjs) stay in FLAGS.json.
            --layout <import.json>: chart-import's import.json (the merged one, with the merged chart.txt of the same
            run): the web tab's parts and bar counts, copied to in/layout.json (its sha256 in prep.json "layout"; apply
            refuses it changed) and given to song-analyze.py as a PRIOR on how long each chart chord lasts. The record
            still decides: where it disagrees, song-analyze.py keeps its own measurement there and raises one
            "layout-disagrees" flag (first pass). The tab's tempo and meter are never passed on.
            --words seeds the Whisper cache from an earlier run (song-check.py's shape). --rebuild ca-N rebuilds a
            SHIPPED card (proofs, the Part 6 run): its id, track key and place on the site (library, alsoOnSongs,
            forUnit) are read from this checkout; the music still comes from the record and the chart.
            --lead / --advanced <part.txt> (solos S5): a guitar part in tools/lead-part.mjs's format (the card's bar
            numbers; its words: "caption", "directions", "@<section> | caption | caption_es"), copied to
            in/part-<name>.txt; the spec gets "parts" and the card otherViews.<name> (tools/song-build/parts.mjs).
            tools/lead-audit.py checks it against the record into work/lead/: its misses are flags (lead-audit,
            lead-bend; README "Guitar parts").
   apply    reads <dir>/decisions.json (one answer per flag id; refuses with a sentence when one is missing, is
            "ask-jonathan", settles a Jonathan flag without "by": "jonathan", his "askedOn" day and the question he saw, leaves an "added"
            question unanswered, or asks for a change apply cannot make; with --trial the first pass's "recommend"
            stands in for each answer still waiting for Jonathan, for checking only: TRIAL.json, and apply.json says
            "trial": true, so list and upload refuse the folder). --dry-run stops after the sheet check (the answers
            carry, the dry-run card is right) and writes nothing in the repo.
            then builds for real, stopping at the first failure and naming the step: the spec and chart from the
            answers, the sheet pdf and its check, the card writer with --from (pitch shift if decided, one level with
            loudness.py's rules) into a private folder <dir>/private/, the card, track, pins, both SONG_FILES entries
            and tools/private-sheets.json (tools/new-playalong.mjs spec v2), beat-audit.py (a constant offset it reports
            is applied once to the anchor and the clock pin, then it runs once more), the full checks.mjs, and
            playalong-loop.mjs --only <id> --shots <dir>/shots. It writes only the files listed in ALLOWED below and
            uploads nothing.
            ONE LANDING A SONG (Jonathan, 2026-12-18): apply on a fresh origin/main writes the card AND both SONG_FILES entries
            (and the TEACHER_SF_SONGS line, the pin): commit them together with sw.js, push once, then `upload` right
            after (it waits for the list on main). Students may see the card's "not ready" line (sf.notReady) for the few
            minutes between the push and the upload; the entry is on main before any upload, as the uploader needs.
            --replace <id>[,<id>] (this song's own audio id and sheet id only; both files already listed): a rebuild whose
            song is on main with OTHER bytes for the same id (a new sheet, a re-level). song-files.mjs replaceSongFile swaps
            that entry's sha256, bytes and length (its id and file name stay) IN PLACE (SONG_FILES_PIN does not move; a dated note on it
            says what changed; it counts "0 of main's entries dropped" and that no other entry moved), prints old -> new,
            and `upload` overwrites the stored copy. A replaced audio must keep its length (the card's track length comes
            from the list). Without --replace, a listed id with other bytes stays a refusal. apply.json "replaced" lists
            the swaps. A replaced SHEET with a console edit (sheetEdits/<id>): tell Jonathan to press "Use the original pdf".
   list     (a song whose card must WAIT; off the main path) LANDS THE LIST AHEAD OF THE CARD: onto a clean checkout at
            origin/main (--root, default this one) it adds
            ONLY apply's two SONG_FILES entries (tools/song-files.mjs, which moves SONG_FILES_PIN once per new entry),
            the TEACHER_SF_SONGS line, and a dated note on the pin; every entry already there stays (it counts them).
            Not tools/private-sheets.json (1ev fails an entry no card uses: it lands with the card) and not sw.js
            (the full checks.mjs rewrites CACHE_VERSION). After the list lands, apply runs again on a fresh branch from
            origin/main: it finds its two files listed and reuses <dir>/private/'s copies (no new level; their hashes
            must match the list).
   upload   only once the SONG_FILES entries are on origin/main: no token -> one zip of <dir>/private/ and exit 3 (the ask
            for Jonathan is printed); else it WAITS (default) until every file is on the list song-upload.mjs reads (live
            main lags a push by minutes; --wait-secs 600, --poll-secs 60), then song-upload.mjs --dry-run, the upload and
            its read-back, from the copies in <dir>/private/, and writes <dir>/upload.json. A re-run finishes a part-way
            upload. Header of the upload function; tools/song-build/upload-loop.mjs proves it offline.
   Nothing here pushes. Exit: 0 done; 1 a step failed (named); 2 usage or refused; 3 the chart is a picture (prepare), or no uploader token
   (upload: the zip is written, Jonathan uploads it). */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, rmSync, readdirSync, statSync, unlinkSync, renameSync } from 'node:fs';
import { join, resolve, dirname, basename, extname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { hasTrouble, measureOf, recordIsBetter, nearIsGood, placedFlag } from './song-build/place.mjs';
import { settle, openFlags } from './song-build/settle.mjs';
import { mergeFlags, flagsText, sha256, checkDecisions, changed, same, JONATHAN, FIRST_PASS } from './song-build/flags.mjs';
import { draftSpec, foldName, levelRule, songsLevelRule, kebab, moveChord, renameChord } from './song-build/draft.mjs';
import { parseChart, maskChart, maskFlags, validateChart, checkSheet, PICTURE, maybeCuss, foldWord, NC, sheetChart } from './song-chart.mjs';
import { readSongFiles, addSongFile, replaceSongFile } from './song-files.mjs';
import { loadList, matchEntry } from './song-upload.mjs';
import { writeZip } from './song-build/zip.mjs';
import { placeChords, sungWordsOf } from './song-words.mjs';
import { fretboard } from './song-build/shapes.mjs';
import { model } from './song-build/spec-v2.mjs';
import { PART_NAMES, leadFlags } from './song-build/parts.mjs';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const J = (x) => JSON.stringify(x, null, 1) + '\n';
const VENV_PY = join(homedir(), '.cache/gc-song-check/venv/bin/python');
const PY = existsSync(VENV_PY) ? VENV_PY : 'python3';
const fileSha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
/* What apply may write (the card writer's files, the private list, the pins; sw.js is checks.mjs's). */
export const ALLOWED = ['app/snippets.js', 'class-activities.js', 'CHANGELOG.md', 'app/songfiles.js', 'teacher-songfiles.js',
  'app/explore.js', 'tools/private-sheets.json', 'tools/checks.mjs', 'tools/checks/activities-page.mjs', 'tools/checks/audio.mjs',
  'tools/checks/card-views.mjs', 'tools/checks/cards.mjs', 'tools/checks/fingerview.mjs', 'tools/playalong-loop.mjs',
  'tools/sheet-align-test.mjs', 'tools/built-songs-sim.mjs', 'tools/fingerview-proof.mjs', 'sw.js'];   // fingerview-proof.mjs: REAL_LEADS, a part with technique (S5)

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const VALUED = ['--song', '--artist', '--lang', '--tab', '--shapes', '--out', '--root', '--words', '--rebuild', '--meter', '--felt-bpm', '--beat-bpm', '--layout', '--lead', '--advanced', '--emulator', '--project', '--list-file', '--wait-secs', '--poll-secs', '--zip-to', '--replace'];
const IMAGE = /\.(png|jpe?g|webp|gif|heic|tiff?)$/i;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* THE METER is answered by its NAME, never a bare count (fix round 3, R2-1): the site counts four meters. 4/4, 3/4
   and 6/4 are beatsPerBar 4, 3 and 6 quarter beats (6/4: Maggot Brain); song-analyze.py counts 3, 4 or 6 of its
   tracked beats a bar (METERS[name] is what --meter hands it). 6/8 is six eighths felt as TWO big beats, beatsPerBar 2
   + countSix (luna, ella, arsenal-efectivo, perdon-mama): the tracked beat is the eighth (draft.mjs SIX_EIGHT). A
   count of 6, or 6 fitting, asks him "6/4 or 6/8?" (SIX_COUNT). Fix round 4 refused 6/8; round 5 (Jonathan,
   2026-12-17: "Keep fixing 6/8 first") builds it: thirds written exactly (card-v2.mjs, R3-1) and the beat level his
   answer (SIX_EIGHT_READINGS, --felt-bpm; R3-3). */
export const METERS = { '3/4': 3, '4/4': 4, '6/4': 6, '6/8': 6 };
const METER_TIE = 0.10;   // song-analyze.py METER_TIE: a count within 10% of the best chord-change lift fits too
export const meterName = (v) => { const t = typeof v === 'string' ? v.replace(/\s+/g, '') : null; return t && Object.prototype.hasOwnProperty.call(METERS, t) ? t : null; };
const METER_WORDS = '"3/4", "4/4", "6/4" (six quarter beats, as Maggot Brain) or "6/8" (six eighths felt as two big beats, as Luna and Ella)';
/* SIX_EIGHT_READINGS (fix round 5, R3-3): which pulse of the record is the 6/8's eighth note cannot be read off a tempo
   range (Luna's record tracks at 256 a minute: as eighths 85 big beats, as sixteenths 42.7, the truth). So the meter
   flag NAMES the level, with the evidence: the tracked beat T as the eighth (the analyzer's counted beat: big beats
   T / 3), as a pair of eighths (the pulse the analyzer took for a quarter, as Perdón Mamá's 115: 2T / 3) and as a
   sixteenth (T / 6), each with its bar in seconds. "fitsSite" marks a reading inside the site's 6/8s (42.7 to 79.3 big
   beats a minute) give or take 10%; it only says which readings the question must name, it never picks: two that fit
   are a question in so many words, and his answer settles it ("6/8" = the reading the flag proposes; another is
   { "meter": "6/8", "feltBpm": N }, a prepare input: --felt-bpm N). */
const SIX_EIGHT_SITE = [42.7 * 0.9, 79.3 * 1.1];
const r1 = (x) => Math.round(x * 10) / 10;
function sixEightReadings(trackedBpm) {
  return [['the eighth note', 1], ['a pair of eighths', 2], ['a sixteenth', 0.5]].map(([as, k]) => {
    const felt = trackedBpm * k / 3;
    return { trackedAs: as, eighthBpm: r1(trackedBpm * k), feltBpm: r1(felt), barSec: Math.round(2 * 60 / felt * 1000) / 1000, fitsSite: felt >= SIX_EIGHT_SITE[0] && felt <= SIX_EIGHT_SITE[1] };
  });
}
const readingText = (r) => `${r.feltBpm} big beats a minute (the tracked beat as ${r.trackedAs}; a bar ${r.barSec} s)`;
/* his meter answer: "6/8" (spaces ignored) or { "meter": "6/8", "feltBpm": N } (6/8 only) -> { meter, feltBpm } | null */
export function meterAnswer(v) {
  if (typeof v === 'string') { const m = meterName(v); return m ? { meter: m, feltBpm: null } : null; }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const m = meterName(v.meter), keys = Object.keys(v).filter(k => k !== 'meter' && k !== 'feltBpm');
    if (!m || keys.length) return null;
    if (v.feltBpm == null) return { meter: m, feltBpm: null };
    if (m !== '6/8' || typeof v.feltBpm !== 'number' || !(v.feltBpm > 0)) return null;
    return { meter: m, feltBpm: v.feltBpm };
  }
  return null;
}
/* R4-1 (fix round 6): what a bare "6/8" on a meter flag stands for. The reading his question NAMED (the forced flag:
   readings[0], the level prepare built; SIX_COUNT and the analyzer's flag: proposedReading, the pair of eighths on a
   3-count) is his answer only when it is the one reading that fits the site's 6/8s. -> { ok, felt, named } or
   { ok: false, why, readings }. */
function bareSixEight(f, prep) {
  const se = f.evidence && f.evidence.sixEight;
  let readings, named;
  if (se && Array.isArray(se.readings)) { readings = se.readings; named = f.evidence.forced ? se.readings[0] : (se.proposedReading || se.readings[0]); }
  else {
    const an = prep.analysis;
    readings = sixEightReadings(an.tempo.bpm);
    named = an.meter.beatsPerBar === 3 ? readings[1] : readings[0];
  }
  const fit = readings.filter(r => r.fitsSite);
  if (named.fitsSite && fit.length === 1) return { ok: true, felt: named.feltBpm, named };
  const why = !named.fitsSite
    ? `the reading his question named, ${readingText(named)}, is outside every 6/8 on the site (42.7 to 79.3 big beats a minute)${fit.length ? `, and ${fit.map(readingText).join('; or ')} ${fit.length > 1 ? 'fit' : 'fits'}` : ''}`
    : `${fit.length} readings fit a 6/8 on the site: ${fit.map(readingText).join('; or ')}`;
  return { ok: false, why, readings };
}
/* how his 6/8 answer is written, in every meter flag that names 6/8 (R4-1): a bare "6/8" only when the named reading is
   the one that fits; otherwise the object, which names the big beat */
function sixEightHow(named, readings) {
  const fit = readings.filter(r => r.fitsSite);
  const obj = '{ "meter": "6/8", "feltBpm": <N> } (N = his big beats a minute; prepare runs again with --felt-bpm N)';
  return named.fitsSite && fit.length === 1
    ? `For 6/8 answer "6/8" (${named.feltBpm} big beats a minute), or ${obj} for another big beat.`
    : `For 6/8 answer ${obj}: a bare "6/8" is refused here, because ${named.fitsSite ? 'more than one reading fits' : `${named.feltBpm} big beats a minute is outside every 6/8 on the site`}.`;
}
const CHORD_NAME = /^[A-G][#b]?(m|5)?$/;   // the site's shape picker (draft.mjs foldName)
const FRETS = /^(x|\d{1,2})( (x|\d{1,2})){5}$/;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/* a chord name's root as a pitch class (C# and Db alike), or null */
const pitchClass = (name) => { const m = /^([A-G])([#b]?)/.exec(String(name)); return m ? (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12 : null; };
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
  /* review m6 (2026-12-17): the note's own "the next new activity is `ca-N`" is not a used id (counting it skipped
     ca-95), and the id is never below the number it names: tools/activity-build/site.mjs's rule */
  const nums = [];
  for (const f of ['class-activities.js', 'tools/checks.mjs']) for (const m of readFileSync(join(root, f), 'utf8').replace(/the next new activity is `ca-\d+`/g, '').matchAll(/\bca-(\d+)\b/g)) nums.push(Number(m[1]));
  const note = /the next new activity is `ca-(\d+)`\./.exec(readFileSync(join(root, 'class-activities.js'), 'utf8'));
  return `ca-${Math.max(Math.max(...nums.filter(n => n < 9000)) + 1, note ? Number(note[1]) : 0)}`;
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

/* One tolerance for a 6/8 beat level (R5-m6, fix round 7): how far the tracker may land from the eighth he gave
   (prepare) and how close his feltBpm must be to the level prepare built to be no change (apply). */
const LEVEL_TOL = 0.04;

/* ═══ the answers -> what draftSpec needs, and the chart ═══ */
const HANDLED = new Set(['title-artist', 'language', 'section-start', 'record-longer', 'beat-map', 'audit-shift', 'chord-level', 'genre',
  'songs-level', 'seventh-folded', 'chord-folded', 'chord-vs-bass', 'tuning-shift', 'tuning-distorted', 'chord-word-unclear', 'chord-word-blocked',
  'no-shape', 'maybe-cuss', 'tempo-change', 'chart-lacks-bars', 'meter-sections']);
/* added: the first pass's added questions with their values ([{ kind, value, word }], checkDecisions). */
function resolveAnswers(prep, flags, ans, chartText, added = [], drafting = false) {
  const refusals = [];
  const an = prep.analysis;
  const of = (kind) => flags.filter(f => f.kind === kind);
  const val = (f) => ans[f.id];
  /* R4-1: a bare "6/8" that IS the proposal (the forced 6/8 flag proposes "6/8"; the thread carries his earlier bare
     answer to it) is read the same way as a changed one: never a level the question could not name */
  const moved = new Set(changed(flags, ans).map(f => f.id));
  /* R5-1 (fix round 7): never while prepare drafts from the proposals: they are not his answers (the forced flag's
     "6/8" proposal would refuse the very question that asks him the level) */
  for (const f of drafting ? [] : of('meter')) {
    const a = moved.has(f.id) ? null : meterAnswer(val(f));
    if (!a || a.meter !== '6/8' || a.feltBpm != null) continue;
    const b = bareSixEight(f, prep);
    if (!b.ok) refusals.push(`Flag ${f.id} (meter) is answered ${JSON.stringify(val(f))}: a bare "6/8" does not say which pulse is the big beat here: ${b.why}. Ask him again (the thread, never the first pass); his answer names the big beat: { "meter": "6/8", "feltBpm": N } (the readings: ${b.readings.map(readingText).join('; ')}).`);
    else if (prep.sixEight && Math.abs(b.felt / prep.sixEight.feltBpm - 1) > LEVEL_TOL) refusals.push(`Flag ${f.id} (meter) is answered "6/8": the reading it names, ${readingText(b.named)}, is not the level prepare built (${prep.sixEight.feltBpm}). The THREAD runs prepare again into the same folder with --meter 6/8 --felt-bpm ${b.felt}.`);
  }
  for (const f of changed(flags, ans)) {
    if (HANDLED.has(f.kind)) continue;
    if (f.kind === 'meter') {
      const a = meterAnswer(val(f));
      if (!a) { refusals.push(`Flag ${f.id} (meter) is answered ${JSON.stringify(val(f))}: the answer is a meter by its name, ${METER_WORDS}; for 6/8 at another beat level, { "meter": "6/8", "feltBpm": <his big beats a minute> }.`); continue; }
      const m = a.meter, built = prep.meter || meterName(f.proposed);
      /* R4-1 (fix round 6): a bare "6/8" names no beat level. It stands for the reading his question named only when
         that reading is the ONE that fits the site's 6/8s; then it is { feltBpm: that reading } (so prepare tracks the
         level he was shown, never whatever the tracker counted). Two readings that fit, or a named one that does not,
         refuse it: his answer names the big beat. On the forced flag too (a carried bare "6/8"). */
      let felt = a.feltBpm, readAs = null;
      if (m === '6/8' && felt == null) {
        const b = bareSixEight(f, prep);
        if (!b.ok) { refusals.push(`Flag ${f.id} (meter) is answered ${JSON.stringify(val(f))}: a bare "6/8" does not say which pulse is the big beat here: ${b.why}. Ask him again (the thread, never the first pass); his answer names the big beat: { "meter": "6/8", "feltBpm": N } (the readings: ${b.readings.map(readingText).join('; ')}).`); continue; }
        felt = b.felt; readAs = b.named;
      }
      /* R3-4: "3 / 4" is "3/4": the same meter as the proposal (or the one prepare was forced to) is no change.
         6/8 at a beat level (R3-3, fix round 5): his feltBpm within LEVEL_TOL of the reading prepare built is no
         change (R5-m6: the same tolerance prepare allows the tracker, so a carried answer never loops). */
      const sameLevel = felt == null || (prep.sixEight && Math.abs(felt / prep.sixEight.feltBpm - 1) <= LEVEL_TOL);
      if (m === built && sameLevel) continue;
      const cmd = `--meter ${m}${felt != null ? ` --felt-bpm ${felt}` : ''}`;
      const bare = readAs ? ` His bare "6/8" is read as the reading his question named, ${readingText(readAs)}, the only one that fits a 6/8 on the site: --felt-bpm ${felt}.` : '';
      refusals.push(`Flag ${f.id} (meter) is answered ${JSON.stringify(val(f))}: ${m === built ? `6/8 at ${felt} big beats a minute (prepare tracked ${prep.sixEight ? prep.sixEight.feltBpm : '?'}) changes the length of every bar` : `${m} changes how every bar is counted`}, so it is a prepare input.${bare} The THREAD (never the first pass) runs prepare again into the same folder with ${cmd}; the meter flag stays, proposing ${m}, and his answer, as he gave it (with "by": "jonathan", "askedOn", "askedProposal" and "askedQuestion"; an object keeps its feltBpm), is carried into the new decisions.json (the forced meter flag restates it; any other answer is carried only where its question comes back unchanged); then the first pass answers the new flags.`);
    } else if (f.kind === 'beat-level' && typeof val(f) === 'number' && val(f) > 0) {
      refusals.push(`Flag ${f.id} (beat-level) is answered ${val(f)}, not the proposal: the counted beat is a prepare input. The THREAD runs prepare again into the same folder with --beat-bpm ${val(f)} (and the --meter it had, if any).`);
    } else if (f.kind === 'placed-by') refusals.push(`Flag ${f.id} (placed-by) is answered ${JSON.stringify(val(f))}, not "record": how the chords are placed is a prepare input. Run prepare again into the same folder with --place-by-words.`);
    else if (/^lead-/.test(f.kind)) refusals.push(`Flag ${f.id} (${f.kind}) is answered ${JSON.stringify(val(f))}, not "build": apply builds a part only as its file writes it. Read the tab again at the bars named, change the part file you gave prepare with --${(f.evidence && f.evidence.part) || 'lead'} (${(f.evidence && f.evidence.file) || 'in/part-<name>.txt'} is prepare's copy: an edit there is overwritten), and run prepare again with it; to build the song without the part, run prepare again without --${(f.evidence && f.evidence.part) || 'lead'}.`);
    else refusals.push(`Flag ${f.id} (${f.kind}) is answered ${JSON.stringify(val(f))}, not the proposal: apply cannot make that change itself. Change the input (chart.txt, shapes.json) and run prepare again.`);
  }
  const ta = of('title-artist')[0], A = { fold: {}, barChord: {}, custom: {}, mask: new Set() };
  A.song = val(ta).song; A.artist = val(ta).artist;
  A.lang = val(of('language')[0]);
  if (!['en', 'es'].includes(A.lang)) refusals.push(`The language answer is "${A.lang}": en or es.`);
  A.sections = of('section-start').map(f => ({ name: f.evidence.section, fromBar: val(f) }));
  /* METER SECTIONS (2026-12-18): his "@Verse [6/8]" marks, answered "no" (one meter throughout) or with the proposal
     (each chart section's meter, in chart order, one per section-start flag); meters.mjs re-counts them in card-v2 */
  for (const f of of('meter-sections')) {
    if (val(f) === 'no') continue;
    if (!same(val(f), f.proposed)) { refusals.push(`Flag ${f.id} (meter-sections) is answered ${JSON.stringify(val(f))}: the answer is the proposal (build the marked meters) or "no" (one meter throughout). Another meter for a section: change its mark in the chart and run prepare again.`); continue; }
    if (f.proposed.length !== A.sections.length) { refusals.push(`Flag ${f.id} (meter-sections): the chart has ${f.proposed.length} sections with lines, the record ${A.sections.length}: the meters cannot be matched to the sections. Run prepare again.`); continue; }
    A.sectionMeters = f.proposed.map(x => x.meter);
  }
  A.sections.forEach((s, i) => { if (!Number.isInteger(s.fromBar) || s.fromBar < 1 || (i && s.fromBar <= A.sections[i - 1].fromBar)) refusals.push(`Section "${s.name}" starts at ${JSON.stringify(s.fromBar)}: a whole bar number after the section before.`); });
  const rl = of('record-longer')[0];
  A.lastBar = rl && val(rl) && val(rl).lastBar ? val(rl).lastBar : an.bars.length;
  if (!(A.lastBar >= 1 && A.lastBar <= an.bars.length)) refusals.push(`The last bar ${A.lastBar} is past the record's ${an.bars.length} measured bars.`);
  A.beatMap = val(of('beat-map')[0]);
  if (!['map', 'grid'].includes(A.beatMap)) refusals.push(`The beat-map answer is "${A.beatMap}": map or grid.`);
  /* tempo-change (Jonathan's, a flag or an added question): "as-mapped" builds it, the beat map following the record */
  for (const [what, v] of [...of('tempo-change').map(f => [f.id, val(f)]), ...added.filter(q => q.kind === 'tempo-change').map((q, i) => [`added tempo-change ${i + 1}`, q.value])]) {
    if (v !== 'as-mapped') refusals.push(`${what} (tempo-change) is answered ${JSON.stringify(v)}: apply builds a tempo change only "as-mapped" (the beat map follows the record). Anything else (end the card before it, leave the song) goes to the lead.`);
    else if (A.beatMap !== 'map') refusals.push(`${what} (tempo-change): "as-mapped" needs the beat map (beat-map "map"), not "${A.beatMap}".`);
  }
  /* chart-lacks-bars (fix round 6, R4-2; Jonathan's): the record plays bars the chart has no line for. "no" builds the
     chart as laid out. Any other answer (the proposal, or his { "line": "! Em Am …", "section"?, "before"? }, or the
     line alone) is a part added to the chart, a prepare input: apply writes the chart with the line added
     (<dir>/chart-next.txt) and the record of his answer (<dir>/chart-next.json: flag id, askedOn, the line, the place),
     and the thread runs prepare again with it into the same folder; prepare carries that record (prep.json
     "chartAnswers"). Fix round 7: only HIS answer (prep.his: "by": "jonathan" with "askedOn") changes the chart (R5-2);
     a trial, whose stand-in is the first pass's recommendation, builds the chart as given and says so. "before":
     "@<Section>" puts the line before another section (R5-3: the question names up to 3 places). A heading's name is
     one the chart does not use when he names none (R5-4: "Instrumental 2"); a place inside a section takes the line
     alone (R5-m4). Two such answers fold into one chart (R5-m3). */
  A.trialNotes = [];
  const adds = [];
  for (const f of of('chart-lacks-bars')) {
    const v = val(f), p = f.proposed && typeof f.proposed === 'object' ? f.proposed : {};
    if (drafting || v === 'no') continue;
    const his = prep.his && prep.his[f.id];
    if (!his) { A.trialNotes.push(`${f.id} (chart-lacks-bars) is not answered by Jonathan yet: built from the chart as given (as "no"); no chart-next.txt is written. His answer comes first.`); continue; }
    const o = v && typeof v === 'object' ? v : { line: v };
    const line = typeof o.line === 'string' ? o.line.trim() : null;
    if (!line || !/^!\s*\S/.test(line) || /(^|\s)\?(\s|$)/.test(line)) { refusals.push(`Flag ${f.id} (chart-lacks-bars) is answered ${JSON.stringify(v)}: the answer is "no" (the chart is complete) or the line to add, "! Em Am …" (chord names in order, no "?"), alone or as { "line": "! …", "section"?: "<name>", "before"?: "@<Section>" }.`); continue; }
    let place = p;
    /* R6-m1 (fix round 8): a flag with no place (check (c)'s "behind" question proposes "no") takes a line only with
       his "before": else the line would land after the chart's last line */
    if (o.before == null && !Number.isInteger(p.beforeChordIndex)) { refusals.push(`Flag ${f.id} (chart-lacks-bars) names no place: answer "no", or { "line": "! …", "before": "@<Section>" }.`); continue; }
    if (o.before != null) {
      const want = String(o.before).replace(/^@/, '').trim();
      const pc = parseChart(prep.chartRaw || '');
      const hits = pc.sections.filter(x => x.name === want && x.rows.some(r => r.chords.length));
      const listed = (p.places || []).find(q => q.beforeSection === want);
      if (listed) place = listed;
      else if (hits.length === 1) {
        const ci = pc.chords.findIndex(c => pc.rows[c.row] === hits[0].rows.find(r => r.chords.length));
        place = { where: `before @${want}`, beforeChordIndex: ci, beforeSection: want, section: null };
      } else { refusals.push(`Flag ${f.id} (chart-lacks-bars): "before": ${JSON.stringify(o.before)} names ${hits.length ? 'a section the chart has twice' : 'no section of the chart with chords'}: name one ${hits.length ? 'of the places the question lists' : `of ${pc.sections.map(x => '@' + x.name).join(', ')}`}.`); continue; }
    }
    const heading = place.beforeSection != null || place.beforeChordIndex === 0;
    if (!heading && o.section != null) { refusals.push(`Flag ${f.id} (chart-lacks-bars): the place ${place.where} is inside a section, so the line goes in alone (its bars stay in that section); a "section" name needs a place before a section ("before": "@<Section>").`); continue; }
    /* his own name for the part: one he gave, never the proposal's own (an answer that IS the proposal names none) */
    const own = !same(v, f.proposed) && o.section != null && String(o.section).trim() ? String(o.section).trim() : null;
    /* R7-m2: his answer already went into this chart (chart-next.json, carried as prep.chartAnswers) and the same
       question came back: adding his line again would put the part in twice */
    if ((prep.chartAnswers || []).some(c => c.flag === f.id && c.askedOn === his.askedOn && same(c.answer, his.answer))) { refusals.push(`Flag ${f.id} (chart-lacks-bars): his answer of ${his.askedOn} is already in this chart and the question came back after it: ask him again (never carry a chart-lacks-bars answer into the next decisions.json).`); continue; }
    adds.push({ f, his, v, line, heading, own, place });
  }
  if (adds.length && prep.chartRaw == null) for (const x of adds) refusals.push(`Flag ${x.f.id} (chart-lacks-bars): add ${x.heading ? `"@${x.own || x.place.section || 'Instrumental'}" then ` : ''}"${x.line}" to the chart ${x.place.where}, then run prepare again into the same folder.`);
  else if (adds.length) {
    const used = new Set(parseChart(prep.chartRaw).sections.map(x => x.name));
    for (const x of adds) {
      if (!x.heading) { x.section = null; continue; }
        let n = x.own || (x.place.section && !used.has(x.place.section) ? x.place.section : null);
      if (!n) { const base = String(x.place.section || 'Instrumental').replace(/\s+\d+$/, ''); n = base; for (let k = 2; used.has(n); k++) n = `${base} ${k}`; }
      x.section = n; used.add(n);
    }
    /* from the latest place back, so each chord index still names the chord it named in the chart he was asked about;
       two at one chord go in the later flag first, so the earlier flag's ends on top (R6-m2) */
    let text = prep.chartRaw, bad = null;
    adds.forEach((x, k) => { x.order = k; });
    for (const x of [...adds].sort((a, b) => b.place.beforeChordIndex - a.place.beforeChordIndex || b.order - a.order)) {
      const r = addChartLine(text, x.place.beforeChordIndex, x.section, x.line);
      if (r.error) { bad = `Flag ${x.f.id} (chart-lacks-bars): ${r.error}; the lead puts "${x.line}" in chart.txt and prepare runs again.`; break; }
      text = r.text;
    }
    if (bad) refusals.push(bad);
    else {
      A.chartNext = text;
      A.chartNextRecord = adds.map(x => ({ flag: x.f.id, askedOn: x.his.askedOn, answer: x.his.answer, line: x.line, section: x.section, where: x.place.where, bars: x.place.bars == null ? null : x.place.bars }));
      for (const x of adds) refusals.push(`Flag ${x.f.id} (chart-lacks-bars) is answered ${same(x.v, x.f.proposed) ? 'with the proposal' : JSON.stringify(x.v)} (Jonathan, ${x.his.askedOn}): the record plays a part the chart lacks, so it is a prepare input. Apply wrote the chart with ${x.section ? `"@${x.section}" and ` : ''}"${x.line}" added ${x.place.where} to chart-next.txt in this folder, and his answer to chart-next.json. The THREAD (never the first pass) runs prepare again into the same folder with chart-next.txt as the chart (the --meter / --felt-bpm the meter answer gives, if any; else the ones this prepare had), carries only his answers whose question comes back unchanged (with "askedProposal" and "askedQuestion" equal to the new flag's "proposed" and "question"; apply refuses any other, a new chart-lacks-bars-1 above all: ask him that one), and the first pass answers the new flags.`);
    }
  }
  added.forEach((q, i) => { if (q.kind === 'other' && q.value !== 'go') refusals.push(`Added question ${i + 1} is answered ${JSON.stringify(q.value)}, not "go": his answer changes an input. Change chart.txt or shapes.json as he says and run prepare again (or ask the lead).`); });
  A.level = val(of('chord-level')[0]);
  if (!A.level || !['full', 'both', 'power'].includes(A.level.versions)) refusals.push('The chord-level answer needs { "versions": "full" | "both" | "power", "chordStart": "full" | "power" }.');
  const g = of('genre')[0], sl = of('songs-level')[0];
  if (g) A.genre = val(g);
  if (sl) A.songsLevel = val(sl);
  for (const f of [...of('seventh-folded'), ...of('chord-folded')]) A.fold[f.evidence.chart] = val(f);
  /* no-shape (Jonathan's): a chord the site plays ("E5", "E") is played in its place; a shape ({ "frets": "x x 9 9 9 x",
     "fingers"? }) becomes a custom shape under the chart chord's card name, as a tab shape would. */
  for (const f of of('no-shape')) {
    const v = val(f), n = f.evidence.chart;
    if (v === null && drafting) continue;   // prepare's draft: no shape proposed (the card shows the gap until he answers)
    if (typeof v === 'string') {
      const own = prep.customShapes && prep.customShapes[v];
      /* R2-10: a chord name must keep the chart chord's root (E for E7sus4: "E", "Em" or "E5"); another root is a change
         to chart.txt (the sheet would name one chord and the card play another) */
      if (CHORD_NAME.test(v) && !own && pitchClass(v) !== pitchClass(n)) { refusals.push(`Flag ${f.id} (no-shape, ${n}): "${v}" is a chord on another root than ${n}: a different chord is a change to chart.txt (the sheet shows the chart's chords); change it there and run prepare again.`); continue; }
      if (CHORD_NAME.test(v) || own) {
        if (v !== n) A.fold[n] = v;
        /* a power chord he names ("E5") on a card with a Full view: the Full view needs a shape, so it takes the site's
           own power-chord shape for it (shapes.mjs: the E or A string, never above fret 10), as a custom shape */
        if (!own && /5$/.test(v) && A.level && A.level.versions !== 'power' && prep.fb) {
          const sh = prep.fb.powerShape(v, prep.fb.choosePositions([v], {}, false)[v]);
          A.custom[v] = { frets: prep.fb.STR.map(q => { const x = sh.frets.find(([k]) => k === q); return x ? String(x[1]) : 'x'; }).join(' ') };
        }
      } else refusals.push(`Flag ${f.id} (no-shape, ${n}): "${v}" is no chord the site can play (a name like E, Em or E5, or a shape { "frets": "x x 9 9 9 x" }).`);
    } else if (v && typeof v === 'object' && typeof v.frets === 'string' && FRETS.test(v.frets.trim())) {
      const name = A.fold[n] || foldName(n).name;
      if (!CHORD_NAME.test(name) && !/^[A-G][#b]?m?7?9?sus[24]?$/.test(name)) { refusals.push(`Flag ${f.id} (no-shape): the chart's "${n}" has no card name to put the shape under.`); continue; }
      if (name !== n) A.fold[n] = name;
      A.custom[name] = v.fingers ? { frets: v.frets.trim(), fingers: String(v.fingers).trim() } : { frets: v.frets.trim() };
    } else refusals.push(`Flag ${f.id} (no-shape, ${n}): the answer is a chord name ("E5") or a shape ({ "frets": "x x 9 9 9 x" }), not ${JSON.stringify(v)}.`);
  }
  /* A power chord the CHART names ("B5", Everlong 2026-12-17, the builder's first real run): the chart itself says
     which chord, so there is no question to ask. On a card with a Full view it takes the site's own power-chord shape
     (the same one a no-shape answer "B5" gives), unless his tab or an answer gave it a shape. */
  if (A.level && A.level.versions !== 'power' && prep.fb) {
    for (const n of new Set(parseChart(String(chartText)).chords.map(x => x.name))) {
      if (!/^[A-G][#b]?5$/.test(n) || A.custom[n] || (prep.customShapes && prep.customShapes[n])) continue;
      const sh = prep.fb.powerShape(n, prep.fb.choosePositions([n], {}, false)[n]);
      A.custom[n] = { frets: prep.fb.STR.map(q => { const x = sh.frets.find(([k]) => k === q); return x ? String(x[1]) : 'x'; }).join(' ') };
    }
  }
  /* maybe-cuss (Jonathan's, a flag or an added question): "mask" masks the word as *** on the sheet; "keep" leaves it */
  const cussAns = [...of('maybe-cuss').map(f => [f.id, f.evidence.word, val(f)]), ...added.filter(q => q.kind === 'maybe-cuss').map((q, i) => [`added maybe-cuss ${i + 1}`, q.word, q.value])];
  /* R2-2 (fix round 3): the word must be one the site's masking sees, a whole token of letters on a lyric line or a
     section name (song-chart.mjs maskLine splits on anything but letters and digits, so "hell's" is "hell" + "s"), and
     it must be on the chart: checked for every answer, "keep" too, so the trial build catches it before he is asked. */
  /* R3-5 (fix round 4): the console's own key (teacher-quicksong-lyrics.js tqsCussKey): accents off but ñ kept, so
     "ano" never masks "año" (song-chart.mjs foldWord is the same) */
  const fold = foldWord;
  const onChart = new Set(String(chartText).replace(/\r\n?/g, '\n').split('\n').filter(t => !t.startsWith('!') && !t.startsWith('#') && t !== '~').flatMap(t => [...t.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map(m => fold(m[0]))));
  /* R3-8 (fix round 4): two of his answers on one word must agree (a flag "keep" and an added "mask" on "HELL") */
  const said = new Map();
  for (const [what, word, v] of cussAns) if (v === 'mask' || v === 'keep') { const w = fold(word); if (!said.has(w)) said.set(w, []); said.get(w).push([what, v]); }
  for (const [w, list] of said) if (new Set(list.map(x => x[1])).size > 1) refusals.push(`His answers disagree on "${w}": ${list.map(([what, v]) => `${what} says "${v}"`).join(', ')}. Ask him once which it is and write that one answer on every question about the word.`);
  for (const [what, word, v] of cussAns) {
    const w = fold(word);
    if (!/^[\p{L}\p{M}]+$/u.test(String(word))) { refusals.push(`${what} (maybe-cuss): "${word}" is not one word of letters as the site's masking reads it (an apostrophe or a quote splits a word: for "hell's" name "hell", which masks it as ***'s).`); continue; }
    if (!onChart.has(w)) { refusals.push(`${what} (maybe-cuss): "${word}" is not a word on the chart's lyric lines or section names, so nothing would be masked: name the word as the chart spells it.`); continue; }
    if (v === 'mask') A.mask.add(w);
    else if (v !== 'keep') refusals.push(`${what} (maybe-cuss): the answer is "mask" or "keep", not ${JSON.stringify(v)}.`);
  }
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
  /* after the moves: their lines and columns are the placed chart's. Each word he said to mask must have masked at
     least once (never "masked" in the log when nothing was); A.masked counts the places. */
  A.masked = 0;
  if (A.mask.size) {
    const mk = maskChart(text, A.mask);
    const hit = mk.masked.filter(m => A.mask.has(fold(m.word)));
    for (const w of A.mask) if (!hit.some(m => fold(m.word) === w)) refusals.push(`"${w}" (maybe-cuss, his "mask") masked nowhere on the chart: nothing would be masked; ask the lead.`);
    A.masked = hit.length;
    text = mk.text;
  }
  return { A, refusals, chart: text };
}

/* chart-lacks-bars: the chart text with his line put in before chart chord ci (0-based, the order song-analyze.py
   reads them). With a section name, a new "@section" before the section that chord starts (or before the chord's
   line). Without, the line alone before the chord, inside its section: a chord mid-way along a chord line with no
   words splits that line at the chord (the chords before it stay above, R5-m4); mid-way along a sung line it cannot
   go (an error). Returns { text } or { error }. */
export function addChartLine(text, ci, section, line) {
  const pc = parseChart(text), lines = pc.lines.slice();
  let at = lines.length, put = section != null ? [`@${section}`, line, ''] : [line];
  if (ci < pc.chords.length) {
    const ch = pc.chords[ci], row = pc.rows[ch.row];
    at = ch.line - 1;
    /* a section starts before this chord when no row of it above has chords (R6-m3: its first row may be a lyric line
       with no chord line, which stays in that section) */
    const hold = section != null ? pc.sections.find(x => x.rows.includes(row)) : null;
    const sec = hold && hold.rows.slice(0, hold.rows.indexOf(row)).every(r => !r.chords.length) ? hold : null;
    if (sec) at = sec.line - 1;
    else if (row.chords[0].col !== ch.col) {
      if (section != null) return { error: `chart chord ${ci + 1} (${ch.name}) is mid-way along line ${ch.line}, so a new section cannot start there` };
      if (row.lyric != null) return { error: `chart chord ${ci + 1} (${ch.name}) is mid-way along a sung line (line ${ch.line}), so a line cannot go in before it` };
      const src = lines[at], cut = 1 + ch.col;
      lines.splice(at, 1, src.slice(0, cut).trimEnd(), line, '!' + src.slice(cut));
      return { text: lines.join('\n') + '\n' };
    }
  }
  lines.splice(at, 0, ...put);
  return { text: lines.join('\n') + '\n' };
}

/* ═══ prepare ═══ */
async function prepare() {
  const [rec, chart] = pos;
  const song = opt('--song'), artist = opt('--artist'), lang = opt('--lang');
  if (!rec || !chart || !song || !artist || !lang) die('usage: node tools/song-build.mjs prepare <record.mp3> <chart.pdf|chart.txt> --song "<title>" --artist "<artist>" --lang en|es [--tab <image>] [--shapes shapes.json] [--out <dir>] [--root <dir>] [--words <words.json>] [--layout <import.json>] [--rebuild ca-N]');
  if (!['en', 'es'].includes(lang)) die('--lang is en or es');
  const METER = opt('--meter') == null ? null : meterName(opt('--meter'));
  if (opt('--meter') != null && !METER) die(`--meter is a meter by its name, ${METER_WORDS}: Jonathan's answer to a meter flag, carried by the thread`);
  const FELT = opt('--felt-bpm') == null ? null : Number(opt('--felt-bpm'));
  if (FELT != null && (METER !== '6/8' || !(FELT > 0))) die('--felt-bpm N goes with --meter 6/8 only: his big beats a minute (a number), carried by the thread from his meter answer');
  /* --beat-bpm N (review m4, 2026-12-17): a beat-level answer other than the analyzer's reading (half or double time),
     for any meter but 6/8 (there the level is --felt-bpm) */
  const BEATBPM = opt('--beat-bpm') == null ? null : Number(opt('--beat-bpm'));
  if (BEATBPM != null && (METER === '6/8' || !(BEATBPM > 0))) die('--beat-bpm N is the counted beat a minute (a number), from a beat-level answer; with --meter 6/8 use --felt-bpm');
  const ROOT = resolve(opt('--root') || HERE);
  const DIR = resolve(opt('--out') || join('/tmp/song-build', kebab(song)));
  for (const r of [HERE, ROOT]) if (inside(DIR, r)) die(`the working folder ${DIR} is inside the checkout ${r}: working files never go in the repo`);
  for (const p of [rec, chart, opt('--tab'), opt('--shapes'), opt('--words'), opt('--layout'), opt('--lead'), opt('--advanced')].filter(Boolean)) if (!existsSync(p)) die(`no file at ${p}`);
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
  const chartExt = extname(chart).toLowerCase() === '.pdf' ? '.pdf' : IMAGE.test(chart) ? extname(chart).toLowerCase() : '.txt';
  const chartIn = W('in', 'chart' + chartExt);
  if (resolve(chart) !== chartIn) copyFileSync(chart, chartIn);
  const tabIn = opt('--tab') ? W('in', 'tab' + extname(opt('--tab')).toLowerCase()) : null;
  if (tabIn && resolve(opt('--tab')) !== tabIn) copyFileSync(opt('--tab'), tabIn);
  const shapesIn = opt('--shapes') ? W('in', 'shapes.json') : null;
  if (shapesIn && resolve(opt('--shapes')) !== shapesIn) copyFileSync(opt('--shapes'), shapesIn);
  /* --layout (2026-12-18): chart-import's import.json, a prior for song-analyze.py (never an order) */
  const layoutIn = opt('--layout') ? W('in', 'layout.json') : null;
  if (layoutIn && resolve(opt('--layout')) !== layoutIn) copyFileSync(opt('--layout'), layoutIn);
  let layoutFrom = null;
  if (layoutIn) {
    let L = null;
    try { L = JSON.parse(readFileSync(layoutIn, 'utf8')); } catch { /* refused below */ }
    if (!L || !Array.isArray(L.layout) || !L.layout.length) die(`--layout ${opt('--layout')} is not a chart-import import.json (no "layout" list of parts)`);
    layoutFrom = L.source === 'merge' ? `merged (Songsterr's parts and bars, Ultimate Guitar's chord names; chart-import ${L.date || '?'})`
      : L.source === 'songsterr' ? `Songsterr song ${L.songId} revision ${L.revisionId} (chart-import ${L.date || '?'})` : `${L.source || 'an unnamed source'}`;
  }
  /* the guitar parts (solos S5): in/part-<name>.txt, named in the spec relative to the folder */
  const PARTS = {};
  for (const k of PART_NAMES) if (opt('--' + k)) {
    const f = W('in', `part-${k}.txt`);
    if (resolve(opt('--' + k)) !== f) copyFileSync(opt('--' + k), f);
    PARTS[k] = `in/part-${k}.txt`;
  }
  step(`inputs copied to ${W('in')}`);

  /* 2. the chart as text (a picture stops here: the first pass reads it; PICTURE.json remembers it for the next run) */
  const chartTxt = W('work', 'chart.txt');
  if (chartExt !== '.txt') {
    const r = chartExt === '.pdf' ? run('from-pdf', process.execPath, [join(HERE, 'tools/song-chart.mjs'), 'from-pdf', chartIn, chartTxt]) : { status: 2, stdout: '' };
    if (r.status === 2) {
      writeFileSync(W('PICTURE.json'), J({ chart: relative(DIR, chartIn), why: 'the chart is a picture: the first pass types chart.txt from it; every later prepare in this folder lists the chords read in REPORT.md for his spot-check (no question: Jonathan, 2026-12-17, "No, just go")' }));
      const flags = mergeFlags([['song-build', [{ kind: 'chart-picture', question: `${PICTURE}: type chart.txt from ${relative(DIR, chartIn)} in the format of tools/song-chart.mjs's header, list the chords you read in your output, then run prepare again with that chart.txt.`, proposed: null, evidence: { pages: (/\((\d+) page/.exec(r.stdout) || [])[1] | 0 }, confidence: 1, owner: 'first-pass' }]]]);
      writeFileSync(W('FLAGS.json'), flagsText(flags));
      writeFileSync(W('prep.json'), J({ status: 'chart-picture' }));
      writeFileSync(W('REPORT.md'), `# ${song} — ${artist}: prepare stopped\n\n${PICTURE}. The chart (${relative(DIR, chartIn)}) has no text layer. Type chart.txt from it, then run prepare again into this folder with the chart.txt.\n`);
      console.log(`song-build: ${PICTURE} (${chart})`);
      process.exit(3);
    }
    if (r.status !== 0) die(`the chart pdf could not be read (tools/song-chart.mjs from-pdf):\n${r.stdout}${r.stderr}`, 1);
  } else copyFileSync(chartIn, chartTxt);
  const chartText = readFileSync(chartTxt, 'utf8');
  const v = validateChart(chartText);
  if (v.errors.length) die(`the chart does not pass tools/song-chart.mjs validate:\n  ${v.errors.join('\n  ')}`, 1);
  step(`chart: ${parseChart(chartText).chords.length} chord names, ${parseChart(chartText).sections.length} sections`);
  /* R5-2 (fix round 7): a chart apply wrote from Jonathan's chart-lacks-bars answer (chart-next.txt) carries the record
     of that answer (chart-next.json beside it, or in this folder): the flag id and the day he was asked, into prep.json
     "chartAnswers", REPORT.md and apply.json, so the build shows the added part was his. */
  let chartAnswers = null;
  for (const jp of [join(dirname(resolve(chart)), 'chart-next.json'), W('chart-next.json')]) {
    if (chartAnswers || !existsSync(jp)) continue;
    const cn = JSON.parse(readFileSync(jp, 'utf8'));
    if (cn.chartNextSha256 === sha256(chartText)) chartAnswers = [...(cn.earlier || []), ...(cn.answers || [])];
  }
  if (chartAnswers) step(`chart: carries Jonathan's chart-lacks-bars answer${chartAnswers.length === 1 ? '' : 's'}: ${chartAnswers.map(a => `${a.flag} (asked ${a.askedOn}): ${a.section ? `@${a.section} ` : ''}"${a.line}" ${a.where}`).join('; ')}`);

  /* 3. measure (playalong-measure.py) — evidence for the first pass; cached by the record's hash */
  const recSha = fileSha(recIn);
  if (!(existsSync(W('work', 'measure.txt')) && existsSync(W('work', 'measure.sha')) && readFileSync(W('work', 'measure.sha'), 'utf8') === recSha)) {
    const r = run('measure', 'python3', [join(HERE, 'tools/playalong-measure.py'), recIn]);
    if (r.status !== 0) die(`playalong-measure.py failed:\n${r.stdout}${r.stderr}`, 1);
    writeFileSync(W('work', 'measure.txt'), r.stdout); writeFileSync(W('work', 'measure.sha'), recSha);
  }
  step('measured (work/measure.txt)');

  /* 4. the song check: Whisper's words, cached in the folder */
  /* review m2 (2026-12-17): the cache is the words of ONE record (words.sha beside it, as measure.sha): another mp3
     prepared into the same folder (a new master, a trimmed file) is listened to again */
  let wordsFrom;
  const wordsSha = W('work', 'words.sha');
  const wordsMine = existsSync(W('words.json')) && (!existsSync(wordsSha) ? !existsSync(W('prep.json')) || JSON.parse(readFileSync(W('prep.json'), 'utf8')).recordSha256 === recSha : readFileSync(wordsSha, 'utf8') === recSha);
  if (existsSync(W('words.json')) && wordsMine) wordsFrom = 'the cache (words.json, reused)';
  else if (opt('--words')) { copyFileSync(opt('--words'), W('words.json')); wordsFrom = `seeded from ${basename(opt('--words'))}`; }
  else {
    const slug = kebab(song);
    const r = run('song-check', PY, ['-I', join(HERE, 'tools/song-check.py'), recIn, '--slug', slug, '--lang', lang, '--chart', chartTxt, '--no-measure', '--out', W('work', 'song-check')]);
    if (r.status !== 0) die(`song-check.py failed:\n${(r.stdout || '').slice(-2000)}${(r.stderr || '').slice(-2000)}`, 1);
    copyFileSync(W('work', 'song-check', `${slug}.words.json`), W('words.json'));
    wordsFrom = `Whisper, this run (song-check.py; now cached)${existsSync(W('words.json')) && !wordsMine ? '; the cached words were another record\'s' : ''}`;
  }
  writeFileSync(wordsSha, recSha);
  const wordsJson = JSON.parse(readFileSync(W('words.json'), 'utf8'));
  step(`words: ${wordsFrom}`);

  /* 5. analyze (song-analyze.py) */
  /* The chords are placed by the sung words, or by the record alone (place.mjs): by the words first, then, when that
     run shows trouble, by the record too, and the better one is kept. */
  const FORCE = argv.includes('--place-by-record') ? 'record' : argv.includes('--place-by-words') ? 'words' : null;
  if (argv.includes('--place-by-record') && argv.includes('--place-by-words')) die('--place-by-record and --place-by-words: give one');
  const AN = W('work', 'analysis'), ANR = W('work', 'analysis-record'), ANW = W('work', 'analysis-words'), ANN = W('work', 'analysis-near');
  for (const d of [ANR, ANW, ANN]) rmSync(d, { recursive: true, force: true });   // an earlier prepare's
  const analyze = (by, out) => run(by === 'words' ? 'analyze' : `analyze-${by}`, PY, ['-I', join(HERE, 'tools/song-analyze.py'), recIn, '--chart', chartTxt, ...(by === 'record' ? ['--no-whisper'] : ['--words', W('words.json'), ...(by === 'near' ? ['--near', join(ANR, 'analysis.json')] : [])]), '--out', out, '--lang', lang, '--slug', kebab(song), ...(METER ? ['--meter', String(METERS[METER])] : []), ...(METER === '6/8' ? ['--six-eight'] : []), ...(FELT ? ['--beat-bpm', String(r1(3 * FELT))] : BEATBPM ? ['--beat-bpm', String(BEATBPM)] : []), ...(layoutIn ? ['--layout', layoutIn] : [])]);
  let r5 = analyze(FORCE || 'words', AN), placedBy = FORCE || 'words', placed = null;
  /* review m7: two analyzer runs at once in one container corrupted librosa's numba cache, and every later run died
     with a segfault (exit 139) and no message */
  const segv = r5.status === 139 || r5.signal === 'SIGSEGV' ? '\nA crash (segfault): two song-analyze.py runs at once can corrupt librosa\'s numba cache. Delete the *.nbi and *.nbc files under ~/.cache/gc-song-check/venv and run again, one analyzer at a time.' : '';
  if (r5.status !== 0) die(`song-analyze.py failed:\n${(r5.stdout || '').slice(-3000)}${(r5.stderr || '').slice(-3000)}${segv}`, 1);
  const chartHasWords = parseChart(chartText).rows.some(r => r.lyric && r.lyric.trim());   // no words: both ways are one
  if (!FORCE && chartHasWords) {
    const read = (d) => JSON.parse(readFileSync(join(d, 'analysis.json'), 'utf8')), w = read(AN);
    if (hasTrouble(w)) {
      const rr = analyze('record', ANR);
      if (rr.status !== 0) step(`placing by the record alone failed (exit ${rr.status}); the words' placement is kept`);
      else {
        const r = read(ANR), masked = maskChart(chartText).text, sung = sungWordsOf(wordsJson);
        const m = (x) => measureOf(x, placeChords(masked, x.chordTimes, sung).counts), mw = m(w), mr = m(r);
        const better = recordIsBetter(mw, mr);
        if (better) {
          /* the record found the right repeats; now the sung lines that agree with it say where bar 1 is */
          let from = ANR, won = r, mBest = mr, by = 'the record alone';
          const rn = analyze('near', ANN);
          if (rn.status === 0) { const n = read(ANN), mn = m(n); if (nearIsGood(mr, mn)) { from = ANN; won = n; mBest = mn; by = 'the record, with each sung line looked for near its place there'; } }
          else step(`the third placement (--near) failed (exit ${rn.status}); the record's is kept`);
          r5 = from === ANN ? rn : rr;
          placed = placedFlag(mw, mBest, w, won, by); placedBy = 'record';
          renameSync(AN, ANW); renameSync(from, AN);
        }
        step(`chords placed both ways: bars off the bass ${mw.off} by the words, ${mr.off} by the record (of ${mw.bars}); chords on their sung word ${mw.fit} and ${mr.fit}: kept ${better ? 'the record\'s' : 'the words\''}`);
      }
    }
  }
  const an = JSON.parse(readFileSync(W('work', 'analysis', 'analysis.json'), 'utf8'));
  const analysisSha = fileSha(W('work', 'analysis', 'analysis.json'));   // R3-7: apply builds from these bytes only
  step((r5.stdout || '').trim().split('\n').pop() + (METER ? ` [--meter ${METER}${FELT ? ` --felt-bpm ${FELT}: the eighth tracked at ${r1(3 * FELT)}` : ''}]` : ''));
  /* 6/8 at his level (--felt-bpm): the tracker must have followed the eighth he gave, or every bar is the wrong length */
  if (BEATBPM && Math.abs(an.tempo.bpm / BEATBPM - 1) > LEVEL_TOL) die(`--beat-bpm ${BEATBPM}: song-analyze.py tracked ${an.tempo.bpm} a minute, not the beat he gave: the bars would be the wrong length. Ask the lead (a beat map measured by hand).`, 1);
  if (FELT && Math.abs(an.tempo.bpm / (3 * FELT) - 1) > LEVEL_TOL) die(`--felt-bpm ${FELT}: song-analyze.py was asked to track the eighth note at ${r1(3 * FELT)} a minute but tracked ${an.tempo.bpm}: the beat tracker did not follow, so the bars would be the wrong length. Ask the lead (a beat map measured by hand).`, 1);
  const sixEight = METER === '6/8' ? { trackedBpm: an.tempo.bpm, eighthBpm: an.tempo.bpm, feltBpm: r1(an.tempo.bpm / 3), forcedFelt: FELT, readings: sixEightReadings(an.tempo.bpm) } : null;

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
  /* METER SECTIONS (2026-12-18): "@Verse [6/8]" marks (song-chart.mjs). The site counts each section in its own
     meter; the builder measures in the song's one meter and re-counts the marked sections on the SAME PULSE (a 6/8
     big beat = a 4/4 quarter: tools/song-build/meters.mjs). Whether the pulse is shared is his to hear: one question. */
  {
    let cur = null;
    const withRows = parseChart(chartText).sections.filter(s => s.rows.length);
    const marks = withRows.map(s => { if (s.meter) cur = s.meter; return { section: s.name, meter: cur }; });
    if (marks.some(m => m.meter)) F('meter-sections', `His chart marks sections in another meter (${withRows.filter(s => s.meter).map(s => `@${s.name} [${s.meter}]`).join(', ')}). Build each section in its marked meter, every bar re-counted on the song's beat (a 4/4 quarter = a 6/8 big beat = the beat the record keeps)? Answer the proposal, or "no" for one meter throughout.`,
      marks, { marked: withRows.filter(s => s.meter).map(s => ({ section: s.name, line: s.line, meter: s.meter })), songMeter: METER || null, recordSections: secs.length }, 0.5, 'jonathan');
  }
  for (const s of secs) F('section-start', `Where does ${s.name} start? The code says bar ${s.fromBar}.`, s.fromBar, { section: s.name, bar: s.fromBar, t: an.beatMap.barTimes ? an.beatMap.barTimes[s.fromBar - 1] : null, why: s.evidence }, 0.8);
  const bm = an.beatMap;
  F('beat-map', `A beat map (one time per bar) or a steady grid? The code picked "${bm.chosen}": the bar lines stray up to ${bm.maxGapMs} ms from a straight line.`, bm.chosen, { maxGapMs: bm.maxGapMs, bars: (bm.barTimes || []).length - 1, gridBpm: bm.gridBpm || null }, 0.9);
  /* TEMPO-CHANGE (R1-4): with a beat map, any 8 bars in a row whose median bar is more than 8% longer or shorter than
     the song's median bar (Ain't No Sunshine, the loosest record measured so far, peaks at 5.5%; Maggot Brain 3.5%,
     Just Like Heaven 1.9%). One flag, at the worst window. */
  const tempoUnit = METER === '6/8' ? 3 : 1;   // R3-6: a 6/8's tempo is told in the big beats the room counts
  {
    const T0 = bm.barTimes || [], d = T0.slice(1).map((t, i) => t - T0[i]);
    const med = (xs) => { const q = [...xs].sort((a, b) => a - b); return q[Math.floor(q.length / 2)]; };
    if (bm.chosen === 'map' && d.length >= 16) {
      const m = med(d);
      let worst = 0, at = 0;
      for (let i = 0; i + 8 <= d.length; i++) { const r = med(d.slice(i, i + 8)) / m - 1; if (Math.abs(r) > Math.abs(worst)) { worst = r; at = i + 1; } }
      if (Math.abs(worst) > 0.08) F('tempo-change', `The tempo moves: bars ${at}-${at + 7} run ${Math.round(Math.abs(worst) * 100)}% ${worst > 0 ? 'slower' : 'faster'} than the song's usual bar. Build it as measured (the beat map follows the record)?`,
        'as-mapped', { fromBar: at, bars: 8, percent: Math.round(worst * 1000) / 10, songBpm: Math.round(60 * an.meter.beatsPerBar / m / tempoUnit), windowBpm: Math.round(60 * an.meter.beatsPerBar / (m * (1 + worst)) / tempoUnit), ...(tempoUnit === 3 ? { counted: 'big beats a minute (6/8)' } : {}), t: T0[at - 1] }, 0.5, 'jonathan');
    }
  }
  /* A FORCED METER (R2-3, fix round 3): --meter is only Jonathan's answer to a meter flag, so the flag is never dropped:
     prepare raises it again (owner jonathan) proposing the forced meter, with evidence.forced. apply still needs HIS
     answer ("by": "jonathan", "askedOn", "askedProposal", "askedQuestion"; R7-1: an "accept" counts only for the
     question he saw): the thread carries it into the new decisions.json. A --meter nobody asked
     him about therefore builds nothing until he is asked. */
  if (METER) {
    const ev = (an.meter.evidence && an.meter.evidence.perBeatsPerBar) || {};
    const fit = Object.fromEntries(['3', '4', '6'].filter(k => ev[k]).map(k => [k, { lift: ev[k].lift, lowAccent: ev[k].lowAccent }]));
    if (METER === '6/8') {
      /* R3-3 (fix round 5): the beat level is in his question, with every reading the evidence allows */
      const [here, ...other] = sixEight.readings, also = other.filter(r => r.fitsSite);
      const q = `The meter was forced to 6/8 (prepare --meter${FELT ? ` --felt-bpm ${FELT}` : ''}): is it 6/8 at about ${readingText(here)}? `
        + (FELT ? 'That is the big beat he gave. ' : '')
        + (!here.fitsSite ? `That is outside every 6/8 on the site (42.7 to 79.3 big beats a minute). ` : '')
        + (also.length ? `${also.length > 1 || here.fitsSite ? 'Another reading fits as well' : 'This one fits a 6/8'}: ${also.map(readingText).join('; or ')}. Which does the room count? ` : '')
        + `${sixEightHow(here, sixEight.readings)} Or another meter by its name (${METER_WORDS}).`;
      F('meter', q, METER, { forced: true, counted: 6, by: 'prepare --meter', fit, sixEight, beatLevel: an.meter.evidence ? an.meter.evidence.beatLevel : null, twoFit: (here.fitsSite ? 1 : 0) + also.length > 1 }, (here.fitsSite ? 1 : 0) + also.length > 1 || !here.fitsSite ? 0.4 : 0.9, 'jonathan');
    } else F('meter', `The meter was forced to ${METER} (prepare --meter): is ${METER} his answer? Answer ${METER_WORDS}.`, METER,
      { forced: true, counted: METERS[METER], by: 'prepare --meter', fit }, 1, 'jonathan');
  }
  /* SIX_COUNT (fix round 4, R3-2): song-analyze.py raises its meter flag only when two counts tie AND the bass barely
     chooses. A record it counts 6 a bar, or where 6 fits as well (within METER_TIE of the best chord-change lift: 3/4
     and 6/8 both fitting), would otherwise go out as 6/4 or 3/4 with no question, and on the site a 6-count is 6/8
     four times out of five. So prepare asks Jonathan "6/4 or 6/8?" (owner jonathan), proposing the analyzer's count,
     and names the 6/8 reading (big beats a minute, a bar in seconds; SIX_EIGHT_READINGS); his "6/8" is a prepare input
     (--meter 6/8). Never with --meter (that flag is his answer already) and never beside the analyzer's own meter flag
     (it names 6/8 too). */
  const sixCount = (() => {
    if (METER || (an.flags || []).some(f => f.kind === 'meter')) return null;
    const ev = (an.meter.evidence && an.meter.evidence.perBeatsPerBar) || {};
    const lift = (k) => ev[k] && typeof ev[k].lift === 'number' ? ev[k].lift : null;
    const best = Math.max(...['3', '4', '6'].map(lift).filter(x => x != null));
    const fits = ['3', '4', '6'].filter(k => lift(k) != null && lift(k) >= (1 - METER_TIE) * best).map(Number);
    const bpb = an.meter.beatsPerBar;
    return bpb === 6 || fits.includes(6) ? { bpb, fits } : null;
  })();
  if (sixCount) {
    const { bpb, fits } = sixCount, ev = an.meter.evidence.perBeatsPerBar;
    /* as 6/8 the six counted beats are eighths (bpb 6) or the three counted are pairs of eighths (bpb 3) */
    const rd = sixEightReadings(an.tempo.bpm), as8 = bpb === 3 ? rd[1] : rd[0], other = rd.filter(r => r !== as8 && r.fitsSite);
    const six8 = `6/8 (two big beats of three, as Luna and Ella: here about ${readingText(as8)}${other.length ? `, or ${other.map(readingText).join(' or ')}` : ''})`;
    /* review M4: 3/4 is named whenever 6 is counted (a waltz whose chords last two bars counts 6 by its changes) */
    F('meter', bpb === 6
      ? `The record counts six beats a bar: 6/4 (six quarter beats, as Maggot Brain), 3/4 (three beats, the chords held two bars) or ${six8}? ${sixEightHow(as8, rd)}`
      : fits.includes(3)
        ? `The chord changes fit ${fits.join(' and ')} beats a bar alike (the code took ${bpb}): ${bpb}/4 or ${six8}? ${sixEightHow(as8, rd)}`
        : `The chords change every 6 beats, but the bass accents every 3 (the code took 3/4, the chords held two bars): 3/4, 6/4 (six quarter beats) or ${six8}? ${sixEightHow(as8, rd)}`,
      `${bpb}/4`, { counted: bpb, fits, sixFits: true, fit: Object.fromEntries(fits.map(k => [String(k), { lift: ev[k].lift, lowAccent: ev[k].lowAccent }])), sixEight: { trackedBpm: an.tempo.bpm, proposedReading: as8, readings: rd } }, 0.4, 'jonathan');
  }
  F('audit-shift', 'After the card is written, beat-audit.py measures the map against the record. If it reports a constant offset, move the anchor (and the clock pin) by it once and audit again?', 'apply-once', { analysisShiftMs: bm.shiftMs == null ? null : bm.shiftMs, audit: bm.audit || null }, 0.9);
  const shapes = shapesIn ? JSON.parse(readFileSync(shapesIn, 'utf8')) : {};
  const chartNames = [...new Set(parseChart(chartText).chords.map(x => x.name))].filter(n => n !== NC);   // N.C.: a rest, no shape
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
  /* PICTURE-READ (R1-5): a chart typed from a picture (PICTURE.json, left by the run that stopped with exit 3) or shapes
     read from his tab (--shapes) go live like any other song. Jonathan, 2026-12-17: "No, just go" (no read-back
     question; the round-1 picture-read flag is gone). What was read is written down for his spot-check: one line in
     REPORT.md and prep.json "pictureRead", which the build-song report gives him. A chord his tab has no shape for is
     still his question (no-shape, above). */
  const fromPicture = existsSync(W('PICTURE.json')), tabRead = Object.keys(shapes).length > 0;
  const pictureRead = fromPicture || tabRead ? {
    from: [fromPicture ? 'chart picture' : null, tabRead ? 'tab' : null].filter(Boolean),
    chords: chartNames,
    shapes: tabRead ? Object.fromEntries(Object.entries(shapes).map(([n, d]) => [n, d.frets])) : null,
  } : null;
  const pictureLine = pictureRead ? `Read from ${pictureRead.from.map(x => `your ${x}`).join(' and ')} (spot-check): chords ${pictureRead.chords.join(', ')}${pictureRead.shapes ? `; shapes (low E to high e) ${Object.entries(pictureRead.shapes).map(([n, f]) => `${n} ${f}`).join(', ')}` : ''}.` : null;
  /* MAYBE-CUSS (R1-4): a word on song-chart.mjs's MAYBE_CUSS list that the console's list does not mask, one flag per word */
  for (const m of maybeCuss(chartText)) F('maybe-cuss', `The word "${m.word}" (chart line${m.lines.length > 1 ? 's' : ''} ${m.lines.join(', ')}) is not on the console's cuss-word list but a class may hear it as one. Mask it as *** on the lyric sheet?`, 'mask', { word: m.word, lines: m.lines }, 0.5, 'jonathan');
  const cardNames = [...new Set(an.bars.flatMap(b => b.chords.map(([n]) => n)).filter(n => n && n !== NC).map(n => folded[n] || foldName(n).name))];
  const custom = Object.fromEntries(Object.entries(shapes).filter(([n]) => chartNames.includes(n)));
  const lv = levelRule(cardNames, site, custom);
  F('chord-level', `Full chords only, or Full and Power? The code says ${lv.versions === 'full' ? 'Full only: every chord is an open chord the class has learned' : `both, opening on ${lv.chordStart === 'power' ? 'Power' : 'Full'}: ${lv.notOpen.join(', ')} ${lv.notOpen.length === 1 ? 'is' : 'are'} not an open chord the class knows`}.`, { versions: lv.versions, chordStart: lv.chordStart }, { chords: cardNames, openAndTaught: lv.openTaught, notOpenOrNotTaught: lv.notOpen }, 0.7);
  const skey = String(song).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  /* No "other": checks.mjs 1es needs every song on the list in SONG_GENRES ("none falls to Other"), and the card writer
     cannot place 'other' (fix round 2026-12-17: a brand-new song's prepare stopped at its own dry run). The code cannot
     tell a genre: the proposal is a placeholder the first pass must check. */
  if (onSongs && !new RegExp(`'${skey}'`).test(site.genres)) F('genre', `The Songs page's Genre for "${song}": rock, pop, latin, regional, soul, blues, reggae, folk, traditional or tv? The code cannot tell; "rock" is only a placeholder.`, 'rock', { onSongsPage: false, placeholder: true }, 0.1);
  if (onSongs && !new RegExp(`'${skey}'`).test(site.levels)) F('songs-level', `The Songs page's Difficulty for "${song}"? By the rule (chords, shapes): ${songsLevelRule(cardNames, lv, custom)}.`, songsLevelRule(cardNames, lv, custom), { chords: cardNames.length, notOpen: lv.notOpen.length, custom: Object.keys(custom).length }, 0.6);

  /* the analyzer's own meter flag (tied counts, the bass barely choosing) names 6/8 too: when 3 or 6 is among the tied
     counts it gets the 6/8 readings, as SIX_COUNT's (R3-3, fix round 5: the beat level is his answer, never a window) */
  const anFlags = (an.flags || []).filter(f => !(METER && f.kind === 'meter')).map(f => {
    const tied = f.kind === 'meter' ? Object.keys(f.evidence || {}).map(Number).filter(k => [3, 6].includes(k)) : [];
    if (!tied.length) return f;
    const bpb = an.meter.beatsPerBar, rd = sixEightReadings(an.tempo.bpm), as8 = bpb === 3 ? rd[1] : rd[0], other = rd.filter(r => r !== as8 && r.fitsSite);
    return { ...f, question: `${f.question} As 6/8 here: about ${readingText(as8)}${other.length ? `, or ${other.map(readingText).join(' or ')}` : ''}. ${sixEightHow(as8, rd)}`,
      evidence: { ...f.evidence, sixEight: { trackedBpm: an.tempo.bpm, proposedReading: as8, readings: rd } } };
  });
  if (placed) own.push(placed);
  const flagGroups = [['song-build', own], ['song-analyze', anFlags], ['song-chart', maskFlags(mk.masked)], ['song-words', wordFlags]];
  const sure = (groups) => settle(mergeFlags(groups), { an, chart: mk.text });
  let flags = sure(flagGroups);
  let fText = flagsText(flags), fSha = sha256(fText);

  /* 9. the spec with every proposal taken (what apply builds when the first pass accepts them all) */
  const key = (() => { const t = {}; an.bars.forEach(b => b.chords.forEach(([n, x]) => { if (n && n !== NC) { const m = folded[n] || foldName(n).name; t[m] = (t[m] || 0) + x; } })); return Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]; })();
  const prep = { status: 'prepared', tool: 'song-build', version: 1, song, artist, lang, id, slug, placement, key, meter: METER, ...(sixEight ? { sixEight } : {}),
    customShapes: Object.keys(custom).length ? Object.fromEntries(Object.entries(custom).map(([n, d]) => [folded[n] || n, d])) : null,
    record: basename(recIn), recordSha256: recSha, chart: 'work/chart.txt', tab: tabIn ? basename(tabIn) : null, wordsFrom, flagsSha256: fSha, analysisSha256: analysisSha, root: ROOT, ...(chartAnswers ? { chartAnswers } : {}),
    ...(layoutIn ? { layout: { file: relative(DIR, layoutIn), sha256: fileSha(layoutIn), from: layoutFrom } } : {}) };
  const ans0 = Object.fromEntries(flags.map(f => [f.id, f.proposed]));
  const res = resolveAnswers({ analysis: an, customShapes: prep.customShapes, fb: site.fb, meter: METER, sixEight }, flags, ans0, pl.text, [], true);
  if (res.refusals.length) die(`the proposals do not make a spec (a bug in song-build):\n  ${res.refusals.join('\n  ')}`, 1);
  const { S, problems: draftProblems } = draftSpec({ analysis: an, id, slug, placement, key, meter: METER, customShapes: { ...(prep.customShapes || {}), ...res.A.custom }, chordsOnly: !parseChart(res.chart).rows.some(r => r.lyric && r.lyric.trim()) }, res.A);
  writeFileSync(W('work', 'final-chart.txt'), res.chart);
  if (Object.keys(PARTS).length) S.parts = { ...PARTS };   // relative to the folder: spec.json's own (new-playalong.mjs reads them from there)
  writeFileSync(W('spec.json'), J(S));
  step(`spec.json drafted: ${id}, ${S.sections.length} sections, ${cardNames.join(' ')}, ${S.versions}${S.versions === 'both' ? ' (opens on ' + S.chordStart + ')' : ''}`);

  /* 10. the sheet, the dry run, the sheet check, Fretboard Animation */
  const sheetPdf = W('work', 'sheet', `${S.lyricsSheet}.pdf`);
  writeFileSync(W('work', 'sheet-chart.txt'), sheetChart(res.chart));   // the printed chart: no "N.C." (song-chart.mjs sheetChart)
  const rs = run('sheet', PY, ['-I', join(HERE, 'tools/song-sheet.py'), W('work', 'sheet-chart.txt'), sheetPdf, '--title', song, '--artist', artist]);
  if (rs.status !== 0) die(`song-sheet.py failed:\n${rs.stdout}${rs.stderr}`, 1);
  const dry = run('dry-run', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('spec.json'), '--dry-run', '--root', ROOT, '--sheet', sheetPdf]);
  writeFileSync(W('dry-run.txt'), (dry.stdout || '') + (dry.stderr || ''));
  const errors = [...draftProblems];
  let sheetLine = 'not run (the dry run refused)', fvLine = 'not counted (the dry run refused)';
  const leadGroups = [], leadLines = [];
  if (dry.status !== 0) errors.push(`The card's dry run refused the spec (dry-run.txt):\n${(dry.stderr || dry.stdout).trim()}`);
  else {
    const parts = dryParts(dry.stdout);
    const ck = await checkSheet(readFileSync(sheetPdf), { card: id, activity: parts.card, track: parts.track });
    if (ck.error) errors.push('The sheet check could not run: ' + ck.error);
    else {
      sheetLine = ck.modes.map(m => `${m.mode}: ${m.ok ? 'follows' : 'does NOT follow' + (m.why ? ' (' + m.why + ')' : '')} (${m.names} chord names, ${m.changes} changes${m.loose ? `, loose read, ${m.unlit} never lit` : ''})`).join('; ');
      /* R6-m6 (fix round 8): with his --felt-bpm on a 6/8 the likely cause is the big beat level, which is his call */
      const lvl = METER === '6/8' && FELT ? ` With --felt-bpm ${FELT} the bars may be at the wrong big beat: the meter flag in FLAGS.json names the readings (${sixEight.readings.map(readingText).join('; ')}); ask Jonathan which the room counts (never pick), then prepare again with that --felt-bpm.` : '';
      /* review M4 (2026-12-17): with a meter question open the likely cause is the count (a 3/4 read as 6), not his
         chart: never "fix" his repeated chord names */
      const mtr = !lvl && flags.some(f => f.kind === 'meter') ? ` A meter question is open (FLAGS.json): the bars may be counted wrong (a 3/4 with chords held two bars read as 6), not the chart. Do not change his chart's chord names; ask Jonathan which meter the room counts (never pick), then prepare again with --meter <his answer>.` : '';
      if (ck.modes.some(m => !m.ok)) errors.push('The lyric sheet does not follow the card: ' + sheetLine + '.' + lvl + mtr);
    }
    const partTexts = Object.fromEntries(Object.entries(PARTS).map(([k, f]) => [k, readFileSync(W(f), 'utf8')]));
    const { m } = model(S, site.fb, { partTexts });
    /* the guitar parts against the record (tools/lead-audit.py): its misses are flags (parts.mjs leadFlags) */
    for (const k of Object.keys(PARTS)) {
      const pv = m.parts[k];
      mkdirSync(W('work', 'lead'), { recursive: true });
      writeFileSync(W('work', 'lead', `${k}-part.json`), J(pv.audit));
      const felt = Number(Function(`"use strict";return (${S.feltBpm});`)());
      const bt = S.barTimes || Array.from({ length: S.sections.reduce((a, x) => Math.max(a, x.fromBar + x.bars), 1) }, (_, i) => Math.round((S.anchor + i * S.beatsPerBar * 60 / felt) * 1000) / 1000);
      writeFileSync(W('work', 'lead', 'track.json'), J({ beatsPerBar: S.beatsPerBar, barTimes: bt }));
      const ra = run(`lead-audit ${k}`, PY, ['-I', join(HERE, 'tools/lead-audit.py'), '--mp3', recIn, '--part', W('work', 'lead', `${k}-part.json`), '--track', W('work', 'lead', 'track.json'), '--cents', String(an.tuning.cents), '--json', W('work', 'lead', `${k}-audit.json`)]);
      writeFileSync(W('work', 'lead', `${k}-audit.txt`), (ra.stdout || '') + (ra.stderr || ''));
      if (ra.status !== 0) { errors.push(`tools/lead-audit.py failed on the ${k} part (work/lead/${k}-audit.txt): ${(ra.stderr || ra.stdout || '').trim().split('\n').pop()}`); continue; }
      const lf = leadFlags(k, JSON.parse(readFileSync(W('work', 'lead', `${k}-audit.json`), 'utf8')), { file: PARTS[k], id, record: `${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${S.hz || 440}hz-full.mp3`, dir: DIR });
      leadGroups.push(...lf.flags);
      const pc = pv.counts;
      leadLines.push(`${lf.line} (tools/lead-audit.py on the record at ${an.tuning.cents} cents, against this beat map); ${pc.notes} notes, bars ${pc.fromBar}-${pc.toBar}, ${pc.short} shorter than a beat; bends ${pc.bend} (pre-bends ${pc.prebend}), releases ${pc.release}, vibrato ${pc.vibrato}, hammer-ons ${pc.h}, pull-offs ${pc.p}, slides ${pc.slide}`);
      step(`${k} part: ${leadLines[leadLines.length - 1]}; ${lf.flags.length ? lf.flags.map(f => `${f.kind} (${f.owner})`).join(', ') : 'no question'}`);
    }
    const FV = createRequire(import.meta.url)(join(ROOT, 'fingerview-core.js'));
    const SI = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
    const has = (sh) => { if (sh.fingers && sh.fingers.length) return true; const fr = {}; sh.frets.forEach(([s, f]) => { fr[SI[s]] = f; }); const lf = FV.libraryFingers(site.lib, sh.note, fr); return !!(lf && Object.keys(lf).length); };
    const full = Object.values(m.FULL || {}), pow = Object.values(m.POWER || {});
    fvLine = `${full.filter(has).length} of ${full.length} full chords have finger numbers${pow.length ? `; ${pow.filter(has).length} of ${pow.length} power chords` : ''}` +
      (full.some(sh => !has(sh)) ? ` (plain dots: ${full.filter(sh => !has(sh)).map(sh => sh.note).join(', ')})` : '');
  }
  step(`sheet check: ${sheetLine}`);
  step(`Fretboard Animation: ${fvLine}`);

  /* 11. FLAGS.json, REPORT.md, prep.json (the parts' flags join last: their ids follow every other kind's) */
  if (leadGroups.length) { flags = sure([...flagGroups, ['lead-audit', leadGroups]]); fText = flagsText(flags); fSha = sha256(fText); prep.flagsSha256 = fSha; }
  if (Object.keys(PARTS).length) prep.parts = Object.fromEntries(Object.entries(PARTS).map(([k, f]) => [k, { file: f, sha256: fileSha(W(f)) }]));
  writeFileSync(W('FLAGS.json'), fText);
  writeFileSync(W('FLAGS-OPEN.json'), J({ note: 'The flags that need an answer. decisions.json carries the sha256 of FLAGS.json, not of this file.', flagsJsonSha256: fSha, settled: flags.length - openFlags(flags).length, flags: openFlags(flags) }));
  writeFileSync(W('prep.json'), J({ ...prep, ...(placedBy === 'record' ? { placeByRecord: true } : {}), analysis: 'work/analysis/analysis.json', sheet: relative(DIR, sheetPdf), ...(pictureRead ? { pictureRead } : {}), errors }));
  const byOwner = (o) => flags.filter(f => f.owner === o);
  const kinds = {}; flags.forEach(f => { kinds[f.kind] = kinds[f.kind] || { 'first-pass': 0, jonathan: 0 }; kinds[f.kind][f.owner]++; });
  const T = an.beatMap.barTimes || [];
  const md = [
    `# ${song} — ${artist}: prepared`, '',
    `Folder ${DIR}. Record ${basename(recIn)} (sha256 ${recSha.slice(0, 12)}…, ${an.record.durationSec} s). Words: ${wordsFrom}.`, '',
    '## The song', '',
    `- Card ${id}${opt('--rebuild') ? ' (a rebuild: id, track key and place on the site from the shipped card)' : ' (the id worked out by song-build: max-ever-used + 1 over every ca-N named in class-activities.js — the cards, the RETIRED IDS paragraph — and tools/checks.mjs; the RETIRED IDS note is left alone, the spec names the id)'}, track '${S.slug}', file ${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${S.hz}hz-full.mp3 (private).`,
    `- Tempo ${METER === '6/8' ? `${S.bpm} eighths a minute, big beats ${r1(S.bpm / 3)} (feltBpm "${S.feltBpm}")` : `${S.bpm} a minute`} (the beat map's average; measured ${an.tempo.bpm}, ${an.tempo.steady ? 'steady' : 'not steady'}), meter ${METER || `${an.meter.beatsPerBar}/4`}${METER ? ` (forced by --meter${FELT ? ` --felt-bpm ${FELT}` : ''}: the meter flag asks Jonathan to confirm it${METER === '6/8' ? ', and the beat level' : ''})` : ` (${an.meter.how})`}${sixCount ? `; the meter flag asks Jonathan ${an.meter.beatsPerBar}/4 or 6/8, so this tempo counts the tracked beat, ${an.meter.beatsPerBar} a bar` : ''}.`,
    ...(pictureLine ? [`- ${pictureLine} No question: it goes live (Jonathan, 2026-12-17: "No, just go"); this line goes in the report to him.`] : []),
    ...(chartAnswers ? chartAnswers.map(a => `- Added to the chart on Jonathan's answer to ${a.flag} (asked ${a.askedOn}): ${a.section ? `"@${a.section}" and ` : ''}"${a.line}" ${a.where}.`) : []),
    ...(layoutIn ? [`- Web layout used as a prior: ${layoutFrom}, ${an.layout ? `${an.layout.groupsWithPrior} of ${an.layout.groups} chord groups placed by it${an.layout.offsetBars ? `, the first part ${an.layout.offsetBars} bar${an.layout.offsetBars === 1 ? '' : 's'} longer (a count-in the tab lacks)` : ''}${an.layout.disagrees && an.layout.disagrees.length ? `; the record disagrees (${typeof an.layout.disagrees === 'string' ? an.layout.disagrees : an.layout.disagrees.map(x => '@' + x).join(', ')}): measured kept, see layout-disagrees` : ''}` : 'not read'}.`] : []),
    `- Beat map: ${bm.chosen === 'map' ? `${T.length} bar lines` : 'a steady grid'}, anchor ${bm.anchor} s${bm.pickupBeats ? `, a ${bm.pickupBeats}-beat sung pickup from ${bm.pickupAt} s` : ''}; the largest gap from a steady grid ${bm.maxGapMs} ms.`,
    `- Key ${key}. Tuning ${an.tuning.cents >= 0 ? '+' : ''}${an.tuning.cents} cents (${an.distortion.distorted ? 'heavily distorted' : 'not distorted'}, crest ${an.distortion.value}).`,
    `- Chords on the card: ${cardNames.join(', ')}. Level: ${S.versions}${S.versions === 'both' ? `, opens on ${S.chordStart}` : ''}.`,
    `- Fretboard Animation: ${fvLine}.`,
    ...(Object.keys(PARTS).length ? leadLines.length ? leadLines.map(l => `- Part ${l}.`) : [`- Parts ${Object.keys(PARTS).join(', ')}: not audited (the dry run refused; Errors below).`] : ['- No guitar part (no --lead / --advanced): solo not built.']),
    `- Lyric sheet: ${S.lyricsSheet}.pdf, ${mk.masked.length} words masked; chords over the sung word: ${c.kept} kept, ${c.moved} moved, ${c.unclear} unclear, ${c.blocked} blocked. Sheet check: ${sheetLine}.`,
    '', '## Sections', '', '| Section | From bar | Bars | Chords |', '|---|---|---|---|',
    ...S.sections.map(s => `| ${s.label} | ${s.fromBar} | ${s.bars} | ${[...new Set(s.chart.flatMap(x => x.split(/\s+/).map(t => t.split(':')[0].replace(/^\^/, ''))))].join(' ')} |`),
    '', `## Flags: ${flags.length} (${byOwner('first-pass').length} for the first pass, ${byOwner('jonathan').length} for Jonathan)`, '',
    '| Kind | First pass | Jonathan |', '|---|---|---|', ...Object.entries(kinds).map(([k, n]) => `| ${k} | ${n['first-pass']} | ${n.jonathan} |`), '',
    `Settled by the code, no answer needed: ${flags.length - openFlags(flags).length}. To answer: ${openFlags(flags).length} (FLAGS-OPEN.json).`, '',
    ...openFlags(flags).map(f => `- **${f.id}** (${f.owner}, ${f.confidence}): ${f.question} Proposed: \`${JSON.stringify(f.proposed)}\`.`),
    ...(flags.some(f => f.settled) ? ['', '## Settled by the code', '', ...flags.filter(f => f.settled).map(f => `- ${f.id}: \`${JSON.stringify(f.proposed)}\` (${f.settled})`)] : []),
    '', ...(errors.length ? ['## Errors (apply will refuse until fixed)', '', ...errors.map(e => '- ' + e), ''] : []),
    'Next: the first pass writes decisions.json (`{ "flags": "' + fSha + '", "answers": { "<id>": { "answer": "accept", "by": "first-pass", "why": "…" } } }`), then `node tools/song-build.mjs apply ' + DIR + '`.', '',
  ].join('\n');
  writeFileSync(W('REPORT.md'), md);
  const after = [gitStatus(HERE), gitStatus(ROOT)];
  if (after[0] !== before[0] || after[1] !== before[1]) die('git status changed during prepare: it must change no repo file (a bug)', 1);
  writeFileSync(W('prepare.log'), LOG.join('\n') + '\n');
  say(`song-build prepare: ${flags.length} flags (${flags.length - openFlags(flags).length} settled by the code, ${byOwner('first-pass').filter(f => !f.settled).length} first pass, ${byOwner('jonathan').length} Jonathan), FLAGS.json sha256 ${fSha}; ${Math.round((Date.now() - t0) / 1000)} s; git status unchanged (${before[0] === '' ? 'clean' : 'as it was'}).`);
  if (errors.length) { console.error('song-build: prepare found errors (REPORT.md):\n  ' + errors.join('\n  ')); process.exit(1); }
}

/* ═══ apply ═══ */
async function apply() {
  const DIR = resolve(pos[0] || die('usage: node tools/song-build.mjs apply <dir> [--trial] [--dry-run] [--root <dir>] [--skip-links] [--keep-going]'));
  const W = (...p) => join(DIR, ...p);
  if (!existsSync(W('prep.json'))) die(`${DIR} has no prep.json: run prepare first`);
  const prep = JSON.parse(readFileSync(W('prep.json'), 'utf8'));
  if (prep.status === 'chart-picture') die(`prepare stopped: ${PICTURE}. Type chart.txt and run prepare again.`);
  if (prep.errors && prep.errors.length) die(`prepare found errors (REPORT.md): ${prep.errors[0].split('\n')[0]}${/ask Jonathan which (the room counts|meter the room counts)/.test(prep.errors[0]) ? '' : ' Fix the input and run prepare again.'}`);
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
  const TRIAL = argv.includes('--trial');
  const chk = checkDecisions(flags, sha256(fText), D, TRIAL);
  /* R3-7 (fix round 4): apply builds from the analysis prepare made, byte for byte (song-analyze.py run again into the
     folder, with --meter or not, would change the count with no flag) */
  if (!prep.analysisSha256 || !existsSync(W(prep.analysis)) || fileSha(W(prep.analysis)) !== prep.analysisSha256) die(`${prep.analysis} is not the analysis prepare made (sha256 ${prep.analysisSha256 ? 'changed' : 'not recorded: a folder from before fix round 4'}): run prepare again into this folder; never run song-analyze.py with --out inside it.`);
  if (prep.layout && (!existsSync(W(prep.layout.file)) || fileSha(W(prep.layout.file)) !== prep.layout.sha256)) die(`${prep.layout.file} is not the layout prepare read (sha256 changed): run prepare again into this folder with the --layout it needs.`);
  const an = JSON.parse(readFileSync(W(prep.analysis), 'utf8'));
  const DRY = argv.includes('--dry-run');
  const fb = fretboard(readFileSync(join(ROOT, 'guitar-diagrams.js'), 'utf8'), (m) => die(m, 1));
  const res = chk.refusals.length ? { refusals: [] } : resolveAnswers({ analysis: an, customShapes: prep.customShapes, fb, meter: meterName(prep.meter), sixEight: prep.sixEight || null, chartRaw: readFileSync(W('work', 'chart.txt'), 'utf8'), his: chk.his }, flags, chk.answers, readFileSync(W('work', 'placed.txt'), 'utf8'), chk.added);
  /* R5-2: only from his answer: the chart he answered, the record of that answer (and the ones before it) */
  if (res.A && res.A.chartNext) {
    writeFileSync(W('chart-next.txt'), res.A.chartNext);
    writeFileSync(W('chart-next.json'), J({ chartNextSha256: sha256(res.A.chartNext), answeredOnChartSha256: fileSha(W('work', 'chart.txt')), answers: res.A.chartNextRecord, earlier: prep.chartAnswers || [] }));
  }
  if (res.A) for (const n of res.A.trialNotes || []) say(`· TRIAL: ${n}`);
  const refusals = [...chk.refusals, ...res.refusals];
  if (refusals.length) { console.error(`song-build: apply refused, nothing built (${refusals.length} reason${refusals.length === 1 ? '' : 's'}):`); refusals.forEach(r => console.error('  - ' + r)); process.exit(2); }
  const st = gitStatus(ROOT);
  if (st === null) die(`${ROOT} is not a git checkout`);
  if (st.trim() && !DRY) die(`${ROOT} has uncommitted changes: apply needs a clean tree so it can show exactly what it wrote.\n${st}`);
  if (loadCards(ROOT).some(x => x.id === prep.id)) die(`${prep.id} is already a card in ${ROOT}: run prepare again for a new id`);
  const custom = { ...(prep.customShapes || {}), ...res.A.custom };
  const { S, problems: draftProblems } = draftSpec({ analysis: an, id: prep.id, slug: prep.slug, placement: prep.placement, key: prep.key, meter: meterName(prep.meter), customShapes: Object.keys(custom).length ? custom : null, chordsOnly: !parseChart(res.chart).rows.some(r => r.lyric && r.lyric.trim()) }, res.A);
  if (draftProblems.length) { console.error('song-build: apply refused, nothing built:'); draftProblems.forEach(r => console.error('  - ' + r)); process.exit(2); }
  /* the guitar parts (S5): the files prepare audited, byte for byte (a changed part was never checked against the
     record: run prepare again), named relative to work/, the apply spec's folder */
  if (prep.parts) {
    const moved = Object.entries(prep.parts).filter(([, p]) => !existsSync(W(p.file)) || fileSha(W(p.file)) !== p.sha256);
    if (moved.length) die(`apply refused: ${moved.map(([k, p]) => `the ${k} part (${p.file})`).join(' and ')} changed since prepare checked it against the record: run prepare again (with --${moved[0][0]} <the part file>).`);
    S.parts = Object.fromEntries(Object.entries(prep.parts).map(([k, p]) => [k, relative(W('work'), W(p.file))]));
  }
  writeFileSync(W('work', 'apply-spec.json'), J(S));
  writeFileSync(W('work', 'apply-chart.txt'), res.chart);
  const auto = flags.filter(f => f.settled && !Object.prototype.hasOwnProperty.call(D.answers, f.id)).length;
  say(`· decisions: ${flags.length - auto} of ${flags.length} answered${auto ? `, ${auto} settled by the code` : ''}, ${changed(flags, chk.answers).length} differ from the proposal${chk.added.length ? `; ${chk.added.length} added question${chk.added.length === 1 ? '' : 's'} answered` : ''}`);
  for (const f of changed(flags, chk.answers)) say(`  ${f.id}: ${JSON.stringify(chk.answers[f.id])} (proposed ${JSON.stringify(f.proposed)})`);
  for (const a of prep.chartAnswers || []) say(`· the chart carries Jonathan's answer to ${a.flag} (asked ${a.askedOn}): ${a.section ? `@${a.section} ` : ''}"${a.line}" ${a.where}`);
  if (Object.keys(res.A.custom).length) say(`· custom shapes from his answers: ${Object.entries(res.A.custom).map(([n, d]) => `${n} ${d.frets}`).join(', ')}`);
  if (res.A.mask.size) say(`· masked on his answer: ${res.A.mask.size} word${res.A.mask.size === 1 ? '' : 's'} (${[...res.A.mask].join(', ')}), ${res.A.masked} place${res.A.masked === 1 ? '' : 's'} on the sheet`);

  /* 2. the sheet and its check (before anything is written) */
  const PRIV = W('private');
  mkdirSync(join(W('work'), 'apply-sheet'), { recursive: true });
  const sheetPdf = W('work', 'apply-sheet', `${S.lyricsSheet}.pdf`);
  writeFileSync(W('work', 'apply-sheet-chart.txt'), sheetChart(readFileSync(W('work', 'apply-chart.txt'), 'utf8')));
  const rs = run('sheet', PY, ['-I', join(HERE, 'tools/song-sheet.py'), W('work', 'apply-sheet-chart.txt'), sheetPdf, '--title', S.song, '--artist', S.artist]);
  if (rs.status !== 0) stepFail('the sheet pdf', rs.stdout + rs.stderr);
  const dry = run('dry-run', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('work', 'apply-spec.json'), '--dry-run', '--root', ROOT, '--sheet', sheetPdf]);
  if (dry.status !== 0) stepFail('the card dry run', (dry.stderr || dry.stdout).trim());
  const parts = dryParts(dry.stdout);
  const ck = await checkSheet(readFileSync(sheetPdf), { card: S.id, activity: parts.card, track: parts.track });
  if (ck.error || ck.modes.some(m => !m.ok)) stepFail('the sheet check', ck.error || ck.modes.map(m => `${m.mode}: ${m.ok ? 'follows' : m.why}`).join('; '));
  say(`· the sheet follows the card (${ck.modes.map(m => m.mode).join(', ')})`);
  if (DRY) { say(`song-build apply --dry-run: the answers carry; the dry-run card (work/apply-spec.json) and the sheet check pass. Nothing written in ${ROOT}; TRIAL.json and apply.json untouched.`); return; }
  /* A build starts: the last build's apply.json goes (a run that stops leaves none, so list and upload refuse it);
     TRIAL.json is written now for a trial and taken away only when a real build finishes (R1-6). */
  rmSync(W('apply.json'), { force: true });
  rmSync(W('apply-flags.json'), { force: true });   // R2-6: this build's questions only
  if (TRIAL) { writeFileSync(W('TRIAL.json'), J({ trial: true, why: 'built with the first pass\'s recommendations for answers still waiting for Jonathan; list and upload refuse this folder until apply runs again without --trial and finishes' })); say('· TRIAL build: recommendations stand in for Jonathan\'s answers; nothing from this run may land or upload'); }

  /* 3. level (pitch shift if decided) into the private folder, write the card, track, pins, lists */
  mkdirSync(PRIV, { recursive: true });
  const ENV = { ...process.env, GC_SONG_FILES_DIR: PRIV };
  const snap = Object.fromEntries(ALLOWED.map(f => [f, existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : null]));
  const fileName = `${S.fileSlug}-backing-${S.key}-${S.bpm}bpm-${S.hz}hz-full.mp3`;
  const audioId = fileName.replace(/\.mp3$/, '').toLowerCase();   // card-v2's SONG_FILES id
  const recIn = W('in', prep.record);
  /* THE LIST ALREADY LANDED (R1-1/R1-2): when this checkout's SONG_FILES already has both files (song-build list landed
     them, then upload), apply builds the card from <dir>/private/'s copies, which must be the listed bytes: no new
     level, no new list entry, no pin move. The sheet drawn now must be the listed one too (song-sheet.py is
     byte-identical for the same chart), or the answers changed since the list landed. */
  const listed0 = readSongFiles(ROOT);
  const onList = [audioId, S.lyricsSheet].filter(id => listed0[id]);
  if (onList.length === 1) stepFail('the SONG_FILES list', `only "${onList[0]}" of this song's two files is on ${ROOT}'s list: list both (song-build list) or neither`);
  const REUSE = onList.length === 2;
  const privSheet = join(PRIV, `${S.lyricsSheet}.pdf`);
  /* --replace <id>[,<id>] (2026-12-18): a rebuild whose song is already on main with OTHER bytes for the same id (a new
     sheet, a re-level). Only this song's two ids, both listed under the file name this build makes; the listed entry is
     swapped in place by song-files.mjs replaceSongFile (SONG_FILES_PIN does not move) and upload overwrites. */
  const REPLACE = (opt('--replace') || '').split(',').map(x => x.trim()).filter(Boolean);
  const mine = [audioId, S.lyricsSheet];
  for (const id of REPLACE) {
    if (!mine.includes(id)) stepFail('--replace', `"${id}" is not one of this song's two files (${mine.join(', ')}): --replace swaps this song's own entries only`);
    if (!listed0[id]) stepFail('--replace', `"${id}" is not on ${ROOT}'s SONG_FILES list: there is nothing to replace (without --replace apply lists it)`);
  }
  const replaceAudio = REPLACE.includes(audioId), replaceSheet = REPLACE.includes(S.lyricsSheet);
  if (REUSE) {
    for (const [id, f] of [[audioId, join(PRIV, fileName)], [S.lyricsSheet, privSheet]]) {
      if (listed0[id].file !== basename(f)) stepFail('the SONG_FILES list', `"${id}" is listed as ${listed0[id].file}, not ${basename(f)}: the answers changed since the list landed (a new tempo, key or Hz)${REPLACE.includes(id) ? ' (--replace keeps the file name: a new name is another entry)' : ''}`);
      if (REPLACE.includes(id)) continue;   // swapped below, from this build's own bytes
      if (!existsSync(f) || fileSha(f) !== listed0[id].sha256) stepFail('the SONG_FILES list', `"${id}" is listed, but ${f} is ${existsSync(f) ? 'not the listed bytes' : 'missing'}: the list landed from another build (new bytes for a listed id need --replace ${id})`);
    }
    if (!replaceSheet && fileSha(sheetPdf) !== listed0[S.lyricsSheet].sha256) stepFail('the SONG_FILES list', `the lyric sheet drawn from these answers is not the listed one: the answers changed since the list landed (a new sheet for a listed id needs --replace ${S.lyricsSheet})`);
    say(`· both files are already on the SONG_FILES list: the card is built from ${[!replaceAudio && "<dir>/private/'s listed audio (no new level)", !replaceSheet && "its listed sheet"].filter(Boolean).join(' and ') || 'this build'}${REPLACE.length ? `; --replace ${REPLACE.join(', ')}: ${REPLACE.length === 1 ? 'that entry is' : 'those entries are'} swapped for this build's bytes` : ''}`);
  } else if (REPLACE.length) stepFail('--replace', 'a replace needs both of this song\'s files already listed');
  const replaced = [];
  /* swap one listed entry for this build's file (the list, the private copy, the pin note); it counts the others */
  const swap = (id, file, keepLength = false) => {
    let r; try { r = replaceSongFile(ROOT, id, file, { dir: PRIV, date: today(), keepLength }); } catch (e) { stepFail('the SONG_FILES list (--replace)', e.message); }
    if (r.same) say(`· --replace "${id}": the list already has these bytes (nothing to swap)`);
    else say(`· --replace "${id}": ${r.was.sha256.slice(0, 12)}… -> ${r.entry.sha256.slice(0, 12)}… (${r.was.bytes} -> ${r.entry.bytes} bytes); SONG_FILES ${r.total} entries, ${r.dropped} of main's dropped, ${r.moved} others moved; SONG_FILES_PIN unchanged`);
    if (!replaced.some(x => x.id === id)) replaced.push({ id, file: r.entry.file, from: r.was.sha256, to: r.entry.sha256, same: r.same });
    return r;
  };
  /* apply-flags.json: every question for Jonathan this build met, appended (a trial can meet both), one per kind */
  const addApplyFlag = (q) => { const cur = existsSync(W('apply-flags.json')) ? JSON.parse(readFileSync(W('apply-flags.json'), 'utf8')) : []; writeFileSync(W('apply-flags.json'), J([...cur.filter(x => x.kind !== q.kind), q])); };
  let acceptSpread = !!chk.after.spread;
  if (acceptSpread) say('· loudness test: Jonathan said level it anyway (decisions.json "after")');
  const write = (spec, tag) => {
    writeFileSync(W('work', `apply-spec${tag}.json`), J(spec));
    const newAudio = !REUSE || replaceAudio, newSheet = !REUSE || replaceSheet;
    for (const [f, fresh] of [[fileName, newAudio], [`${S.lyricsSheet}.pdf`, newSheet]]) if (fresh) {
      /* a replace keeps the listed copy aside (<file>.before-replace) so a stop part-way still leaves main's bytes in the folder */
      if (REUSE && existsSync(join(PRIV, f))) renameSync(join(PRIV, f), join(PRIV, f + '.before-replace')); else rmSync(join(PRIV, f), { force: true });
    }
    /* a replaced sheet is swapped BEFORE the card is written, so the card's private-sheets.json read sees the new listed pdf */
    if (replaceSheet) swap(S.lyricsSheet, sheetPdf);
    const r = run('card', process.execPath, [join(HERE, 'tools/new-playalong.mjs'), W('work', `apply-spec${tag}.json`), '--root', ROOT,
      ...(newAudio ? ['--from', recIn] : []), '--sheet', newSheet ? sheetPdf : privSheet, ...(acceptSpread ? ['--accept-spread'] : [])], { env: ENV, cwd: ROOT });
    writeFileSync(W('work', `card${tag}.log`), (r.stdout || '') + (r.stderr || ''));
    if (r.status !== 0) {
      const out = (r.stderr || '') + (r.stdout || '');
      if (/LU from the cure/.test(out)) {
        addApplyFlag({ kind: 'loudness-spread', owner: 'jonathan', question: 'The levelled file is outside the loudness test: level it anyway?', evidence: { log: `work/card${tag}.log` }, answer: 'decisions.json "after": { "loudness-spread": { "answer": "yes", "by": "jonathan", "askedOn": "YYYY-MM-DD", "why": "his words" } }' });
        if (TRIAL && !acceptSpread) {
          for (const [f, b] of Object.entries(snap)) { if (b == null) rmSync(join(ROOT, f), { force: true }); else writeFileSync(join(ROOT, f), b); }
          acceptSpread = true;
          say('· TRIAL: the levelled file is outside the loudness test (a question for Jonathan, apply-flags.json); levelled anyway for the trial');
          return write(spec, tag);
        }
      }
      stepFail('level and write the card (tools/new-playalong.mjs)', out.trim().split('\n').slice(-6).join('\n'));
    }
    if (replaceAudio) {
      const x = swap(audioId, join(PRIV, fileName), true);   // replaceSongFile refuses a new length before it writes anything
      if (!x.same && x.entry.durationSec !== x.was.durationSec) stepFail('--replace', `"${audioId}" is ${x.entry.durationSec} s now, ${x.was.durationSec} s on the list: the card's track length was written from the list, so a change of length is not a replace (rebuild it as a new song)`);
    }
    say(`· ${(r.stdout || '').split('\n').find(l => l.includes('the copy:')) || (REUSE && !replaceAudio ? 'the listed copy' : 'levelled')}`.trim());
  };
  write(S, '');
  say(`· wrote ${S.id}, track '${S.slug}', the pins${REUSE ? ' (both SONG_FILES entries were already listed)' : ' and both SONG_FILES entries'} (work/card.log)`);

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
    addApplyFlag({ kind: 'audit-cannot-tell', owner: 'jonathan', question: `beat-audit.py cannot tell on ${a1.unclear} of ${a1.bars} bars (over 75%): the map needs ears. Ship it as measured?`, evidence: { unclear: a1.unclear, bars: a1.bars }, answer: 'decisions.json "after": { "audit-cannot-tell": { "answer": "yes", "by": "jonathan", "askedOn": "YYYY-MM-DD", "why": "his words" } }' });
    if (chk.after.audit) say('· beat-audit cannot tell on over 75% of the bars: Jonathan said ship it as measured (decisions.json "after")');
    else if (TRIAL) say('· TRIAL: beat-audit cannot tell on over 75% of the bars (a question for Jonathan, apply-flags.json); built on for the trial');
    else stepFail('beat-audit.py', `cannot tell on ${a1.unclear} of ${a1.bars} bars (over 75%): Jonathan's (apply-flags.json)`);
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
  const files = [[audioId, fileName], [S.lyricsSheet, `${S.lyricsSheet}.pdf`]].map(([id, f]) => ({ id, file: f, path: join(PRIV, f), sha256: fileSha(join(PRIV, f)), bytes: statSync(join(PRIV, f)).size }));
  /* the TEACHER_SF_SONGS line apply added (song-build list lands it ahead of the card) */
  const sfRows = (t) => { const i = t.indexOf('const TEACHER_SF_SONGS = {'); return t.slice(i, t.indexOf('\n};', i)).split('\n').filter(l => /^  '/.test(l)); };
  const rowsBefore = new Set(sfRows(String(snap['teacher-songfiles.js'])));
  const teacherSfRows = sfRows(readFileSync(join(ROOT, 'teacher-songfiles.js'), 'utf8')).filter(l => !rowsBefore.has(l));
  writeFileSync(W('apply.json'), J({ id: S.id, slug: S.slug, song: S.song, trial: TRIAL, root: ROOT, privateDir: PRIV, reusedListed: REUSE, replaced, shiftedMs: Math.round(shifted * 1000), files, teacherSfRows, written: now, checksExit: rc.status, loopExit: rl.status, shots, ...(prep.chartAnswers ? { chartAnswers: prep.chartAnswers } : {}) }));
  if (!TRIAL && existsSync(W('TRIAL.json'))) unlinkSync(W('TRIAL.json'));   // only now: a real build finished (R1-6)
  say(`song-build apply: ${S.id} built in ${ROOT} (${now.length} files: ${now.join(', ')}); private files in ${PRIV}; nothing uploaded, nothing pushed; ${Math.round((Date.now() - t0) / 1000)} s.`);
  say(TRIAL ? 'TRIAL: throw these repo changes away; nothing lands or uploads until Jonathan has answered and apply runs again without --trial.'
    : 'Next (one landing, skill build-song 4a): look at the PNGs in shots/, then commit the card, the SONG_FILES entries and sw.js together (' + (argv.includes('--skip-links') ? 'run the FULL node tools/checks.mjs first: this apply skipped the links' : 'the full checks already ran') + '), tell the coordinator, push, `node tools/song-build.mjs upload ' + DIR + '` right after (it waits for the list on main), then `node tools/checks.mjs --live`, `node tools/live-files.mjs` and GitHub\'s Browser tests.'
      + (replaced.some(r => !r.same) ? ` REPLACED ${replaced.filter(r => !r.same).map(r => `"${r.id}"`).join(', ')}: the upload overwrites the stored copy.${replaced.some(r => r.id === S.lyricsSheet && !r.same) ? ` Tell Jonathan: if the console has an edit on "${S.lyricsSheet}" (Manage → lyric sheet edits), press "Use the original pdf" on that sheet, or the old edit keeps showing over the new pdf.` : ''}` : ''));
  writeFileSync(W('apply.log'), LOG.join('\n') + '\n');
  if (rc.status !== 0 || rl.status !== 0) process.exit(1);
}

/* ═══ upload ═══
   upload <dir> [--no-wait] [--wait-secs N] [--poll-secs N] [--zip-to <dir>]
   1. refuses a trial / failed build / a file changed since apply; origin/main must list every sha256 (the push is not
      there at all: stop at once, nothing to wait for);
   2. no uploader token in the environment: the files of <dir>/private/ go into ONE zip, the two-line ask for Jonathan is
      printed, exit 3 ("needs Jonathan");
   3. WAITS (default on; --no-wait skips) until every file is on THE LIST song-upload.mjs reads (its own loadList: live
      main from raw.githubusercontent.com, which can lag a push by minutes), one line a poll, up to --wait-secs (600),
      every --poll-secs (60); a timeout is exit 1 with a plain sentence;
   4. song-upload.mjs --dry-run, then the upload and its read-back; a re-run finishes a part-way upload (song-upload
      skips a copy that reads back good and writes again one that does not);
   5. <dir>/upload.json: the main commit, the time, and per file its id, sha256 and "uploaded" / "already there, verified".
   Testing only (the real project is never touched; song-upload.mjs enforces 127.0.0.1/localhost): --emulator
   <auth:port>,<firestore:port> --project <id> --list-file <songfiles.js> are handed to song-upload.mjs, and the list
   wait then reads that file; the origin/main check is skipped (tools/song-build/upload-loop.mjs). */
async function upload() {
  const DIR = resolve(pos[0] || die('usage: node tools/song-build.mjs upload <dir> [--no-wait] [--wait-secs N] [--poll-secs N] [--zip-to <dir>]'));
  if (!existsSync(join(DIR, 'apply.json'))) die('no apply.json: run apply first');
  if (existsSync(join(DIR, 'TRIAL.json'))) die('this folder holds a TRIAL build (apply --trial): run apply again without --trial once Jonathan has answered, then upload');
  const A = JSON.parse(readFileSync(join(DIR, 'apply.json'), 'utf8'));
  if (A.trial !== false) die('apply.json is not from a finished real build (a trial, or an older apply): run apply without --trial first');
  if (A.checksExit !== 0 || A.loopExit !== 0) die(`apply.json records a build that did not pass (checks.mjs exit ${A.checksExit}, playalong-loop.mjs exit ${A.loopExit}; --keep-going carried it on): fix it and run apply again without --keep-going`);
  const TEST = opt('--emulator') ? ['--emulator', opt('--emulator'), '--project', opt('--project') || '', '--list-file', opt('--list-file') || ''] : [];
  if (TEST.length && (!opt('--project') || !opt('--list-file'))) die('a test run (--emulator) needs --project and --list-file too', 2);
  const paths = A.files.map(f => f.path);
  for (const f of A.files) if (!existsSync(f.path) || fileSha(f.path) !== f.sha256) die(`${f.path} ${existsSync(f.path) ? 'changed since apply (sha256): upload only the listed bytes' : 'is missing: run apply again'}`);
  let mainCommit = 'test';
  if (!TEST.length) {
    spawnSync('git', ['-C', HERE, 'fetch', '-q', 'origin'], { stdio: 'inherit' });
    const main = spawnSync('git', ['-C', HERE, 'show', 'origin/main:app/songfiles.js'], { encoding: 'utf8' }).stdout || '';
    const missing = A.files.filter(f => !main.includes(f.sha256));
    if (missing.length) die(`not on origin/main's SONG_FILES list: ${missing.map(f => f.file).join(', ')}. Push the card with its list entries first (skill build-song 4a), then upload.`);
    mainCommit = spawnSync('git', ['-C', HERE, 'rev-parse', 'origin/main'], { encoding: 'utf8' }).stdout.trim();
  }
  /* 2. no token: the zip and the ask */
  const tokenVar = TEST.length ? 'GC_SONG_UPLOADER_TEST_TOKEN' : 'GC_SONG_UPLOADER_TOKEN';
  const haveToken = !!(process.env[tokenVar] || '').trim() && (TEST.length || !!(process.env.GC_SONG_UPLOADER_API_KEY || '').trim());
  if (!haveToken) {
    const slug = A.slug || basename(DIR);
    const zipDir = opt('--zip-to') ? resolve(opt('--zip-to')) : !TEST.length && existsSync('/mnt/project-files') ? join('/mnt/project-files', slug) : DIR;   // a test run never writes to the shared folder
    mkdirSync(zipDir, { recursive: true });
    const zipPath = join(zipDir, `${slug}-files.zip`);
    writeZip(zipPath, A.files.map(f => ({ name: basename(f.path), data: readFileSync(f.path) })));
    console.log(`song-build upload: no uploader token in this session (${tokenVar}${TEST.length ? '' : ' and GC_SONG_UPLOADER_API_KEY'}), so nothing was uploaded.`);
    console.log(`The ${A.files.length} private file${A.files.length === 1 ? '' : 's'} are zipped, bytes unchanged, in ${zipPath}`);
    console.log(`ASK JONATHAN: "Unzip ${basename(zipPath)} (your Downloads folder, or where the project files land)."`);
    console.log('              "Then Manage → Song files → Upload each file, and press Verify."');
    writeFileSync(join(DIR, 'upload.json'), J({ main: mainCommit, at: new Date().toISOString(), ok: false, needsJonathan: true, zip: zipPath, files: A.files.map(f => ({ id: f.id, sha256: f.sha256, status: 'not uploaded (zip for Jonathan)' })) }));
    process.exit(3);
  }
  /* 3. wait for the list song-upload reads */
  const lister = { emulator: opt('--emulator'), listFile: opt('--list-file') };
  if (!argv.includes('--no-wait')) {
    const maxSec = Number(opt('--wait-secs') ?? 600), pollSec = Number(opt('--poll-secs') ?? 60);
    if (!(maxSec >= 0) || !(pollSec > 0)) die('--wait-secs needs a number of seconds, --poll-secs a number above 0');
    const t0 = Date.now();
    let miss;
    for (let n = 1; ; n++) {
      let note = '';
      try { const live = await loadList(lister); miss = A.files.filter(f => !matchEntry(live, f.sha256, f.bytes)); }
      catch (e) { miss = A.files; note = ` (${String(e.message).slice(0, 120)})`; }
      if (!miss.length) { say(n === 1 ? '· the list song-upload reads has every file' : `· the list song-upload reads has every file now (${Math.round((Date.now() - t0) / 1000)} s)`); break; }
      const left = maxSec - (Date.now() - t0) / 1000;
      if (left <= 0) die(`still not on the list song-upload reads after ${Math.round((Date.now() - t0) / 1000)} s: ${miss.map(f => f.file).join(', ')}${note}. GitHub's raw copy of main can lag a push by minutes: check that the push is on main (git log origin/main), then run upload again (nothing was written).`, 1);
      say(`· waiting for the list on main: ${miss.length} of ${A.files.length} file${A.files.length === 1 ? '' : 's'} not there yet (${Math.round((Date.now() - t0) / 1000)} s of ${maxSec})${note}`);
      await new Promise(r => setTimeout(r, Math.min(pollSec, Math.max(left, 0.05)) * 1000));
    }
  }
  /* 4. dry run, then the upload; song-upload's own words are shown as they come and read for each file's result */
  const runUp = (extra) => new Promise((res) => {
    const c = spawn(process.execPath, [join(HERE, 'tools/song-upload.mjs'), ...paths, ...TEST, ...extra], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    c.stdout.on('data', d => { out += d; process.stdout.write(d); });
    c.stderr.on('data', d => { process.stderr.write(d); });
    c.on('close', code => res({ status: code, out }));
  });
  const d = await runUp(['--dry-run']);
  if (d.status !== 0) die('song-upload.mjs --dry-run failed (its message is above)', 1);
  const u = await runUp([]);
  const statusOf = (f) => u.out.includes(`${f.id} is already uploaded and verified; skipped`) ? 'already there, verified'
    : new RegExp(`^${f.id} verified:`, 'm').test(u.out) ? 'uploaded' : 'not done';
  const rows = A.files.map(f => ({ id: f.id, sha256: f.sha256, status: statusOf(f) }));
  const ok = u.status === 0 && rows.every(r => r.status !== 'not done');
  writeFileSync(join(DIR, 'upload.json'), J({ main: mainCommit, at: new Date().toISOString(), ok, files: rows }));
  if (!ok) die('song-upload.mjs failed (its message is above); run upload again, it finishes what is left', 1);
  console.log(`song-build upload: ${rows.filter(r => r.status === 'uploaded').length} uploaded, ${rows.filter(r => r.status !== 'uploaded').length} already there, all read back (upload.json).`);
}

/* ═══ list: the two SONG_FILES entries, the TEACHER_SF_SONGS line and the pin, onto a fresh origin/main (R1-1/R1-2) ═══ */
function list() {
  const DIR = resolve(pos[0] || die('usage: node tools/song-build.mjs list <dir> [--root <fresh origin/main checkout>]'));
  const ROOT = resolve(opt('--root') || HERE);
  if (existsSync(join(DIR, 'TRIAL.json'))) die('this folder holds a TRIAL build (apply --trial): nothing from it lands. Run apply without --trial once Jonathan has answered.');
  if (!existsSync(join(DIR, 'apply.json'))) die('no apply.json: run apply (without --trial) first, and let it finish');
  const A = JSON.parse(readFileSync(join(DIR, 'apply.json'), 'utf8'));
  if (A.trial !== false) die('apply.json is not from a finished real build (a trial, or an older apply): run apply without --trial first');
  if (A.checksExit !== 0 || A.loopExit !== 0) die(`apply.json records a build that did not pass (checks.mjs exit ${A.checksExit}, playalong-loop.mjs exit ${A.loopExit}; --keep-going carried it on): fix it and run apply again without --keep-going`);
  const git = (...a) => spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' });
  const st = gitStatus(ROOT);
  if (st === null) die(`${ROOT} is not a git checkout`);
  if (st.trim()) die(`${ROOT} has uncommitted changes: list writes onto a clean checkout of origin/main.\n${st}`);
  const head = git('rev-parse', 'HEAD').stdout.trim(), main = git('rev-parse', 'origin/main').stdout.trim();
  if (!main || head !== main) die(`${ROOT} is at ${head.slice(0, 8)}, not origin/main (${main.slice(0, 8) || 'none'}): git fetch, then git checkout -B <branch> origin/main, then list`);
  const before = readSongFiles(ROOT);
  const pinOf = () => Number(/const SONG_FILES_PIN = (\d+);/.exec(readFileSync(join(ROOT, 'tools/checks.mjs'), 'utf8'))[1]);
  const pin0 = pinOf();
  /* every file is checked before the first one is listed (R2-4): a refusal leaves the checkout as it was */
  for (const f of A.files) {
    if (!f.id) die('apply.json names no SONG_FILES id: run apply again (this version records them)');
    if (!existsSync(f.path) || fileSha(f.path) !== f.sha256) die(`${f.path} is ${existsSync(f.path) ? 'not the bytes apply measured' : 'missing'}: run apply again`);
    if (before[f.id] && (before[f.id].sha256 !== f.sha256 || before[f.id].file !== f.file)) die(`"${f.id}" is already on origin/main's list for other bytes (${before[f.id].file}): that is a replacement, not a new entry: apply --replace ${f.id} (see the header)`);
  }
  let added = 0;
  for (const f of A.files) {
    if (before[f.id]) { say(`· "${f.id}" is already listed (the same bytes)`); continue; }
    let r; try { r = addSongFile(ROOT, f.path, { id: f.id, dir: dirname(f.path) }); } catch (e) { die(`the SONG_FILES list: ${e.message}`); }
    added++;
    say(`· listed "${r.id}": ${r.entry.file}, ${r.entry.bytes} bytes`);
  }
  const after = readSongFiles(ROOT);
  const dropped = Object.keys(before).filter(id => !after[id] || after[id].sha256 !== before[id].sha256);
  if (dropped.length) die(`a bug: ${dropped.length} entr${dropped.length === 1 ? 'y' : 'ies'} of origin/main's list changed or went (${dropped.join(', ')})`);
  const pin1 = pinOf();
  if (pin1 !== pin0 + added) die(`a bug: SONG_FILES_PIN moved ${pin0} -> ${pin1} for ${added} new entries`);
  if (added) {
    const cf = join(ROOT, 'tools/checks.mjs'), t = readFileSync(cf, 'utf8');
    writeFileSync(cf, t.replace(/const SONG_FILES_PIN = (\d+);   \/\/ /, (x, n) => `${x}${pin0} -> ${n} (${today()}): ${A.song || A.id}'s one file and its lyrics sheet (${A.id}; listed ahead of the card so they can be uploaded first); `));
  }
  /* the TEACHER_SF_SONGS line, at its sorted place, unless main has the song already */
  let rows = 0;
  for (const row of A.teacherSfRows || []) {
    const key = /^  '([^']+)'/.exec(row)[1], f = join(ROOT, 'teacher-songfiles.js'), t = readFileSync(f, 'utf8');
    if (new RegExp(`^  '${key}': \\[`, 'm').test(t)) { say(`· TEACHER_SF_SONGS already has '${key}'`); continue; }
    const i = t.indexOf('const TEACHER_SF_SONGS = {'), j = t.indexOf('\n};', i), lines = t.slice(i, j).split('\n');
    let at = lines.findIndex((l, n) => n > 0 && /^  '/.test(l) && l.slice(3) > key);
    if (at < 0) at = lines.length;
    lines.splice(at, 0, row);
    writeFileSync(f, t.slice(0, i) + lines.join('\n') + t.slice(j));
    rows++;
  }
  const changedFiles = gitStatus(ROOT).split('\n').filter(Boolean).map(l => l.slice(3));
  const extra = changedFiles.filter(f => !['app/songfiles.js', 'teacher-songfiles.js', 'tools/checks.mjs'].includes(f));
  if (extra.length) die(`a bug: list wrote ${extra.join(', ')}`);
  say(`song-build list: SONG_FILES ${Object.keys(before).length} -> ${Object.keys(after).length} entries (${added} added, 0 of origin/main's dropped); SONG_FILES_PIN ${pin0} -> ${pin1}; TEACHER_SF_SONGS +${rows}. Files: ${changedFiles.join(', ') || 'none'}.`);
  say('Next (a song whose card waits; the main path is one landing, see the header): node tools/checks.mjs (full: it rewrites sw.js\'s CACHE_VERSION), commit "Song files: list <song>\'s one file and lyrics sheet ahead of its card" with sw.js, land it, then upload.');
}

if (cmd === 'prepare') await prepare();
else if (cmd === 'apply') await apply();
else if (cmd === 'list') list();
else if (cmd === 'upload') await upload();
else { console.log('usage: node tools/song-build.mjs prepare|apply|list|upload … (see the header and tools/song-build/README.md)'); process.exit(2); }
void same; void JONATHAN; void FIRST_PASS;
