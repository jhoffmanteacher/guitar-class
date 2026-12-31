/* tools/checks/audio.mjs — audio and song files: snippets, the site's own click, the private list, recorded notes,
   loudness, the loaders, the song builder, built songs.
   Sections: 1ak, 1bk, 1dz, 1bj, 1bu, 1ev, 1fw, 1dx, 1dy, 1en, 1em.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { meterAt, meterProblems, isMixed } from '../meter-changes.mjs';
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { siteSource } from '../site-src.mjs';
import { createHash } from 'node:crypto';
import { join, isAbsolute, relative } from 'node:path';
import { AUDIO_BLOCK_RE } from '../sw-audio-map.mjs';
import { readSongFiles, resolveAudio, privateId, songFilesDir, localMismatch, isAwaiting,
  SONG_FILE_PREFIX, isSheetName, SHEET_SECONDS } from '../song-files.mjs';
import { cpus } from 'node:os';
import vm from 'node:vm';
import { SONG_FILES_PIN } from '../checks.mjs';
import { ROOT, CHECK_ONLY, C, ok, warn, err, head, TALLY, TAB_PAGES, loadConstObject, stripJsComments,
  topLevelFunctionDecls, functionBodyAt, jsFunctionBody, htmlTagAttrs } from './lib.mjs';
import { playalongBoxTag } from './content.mjs';

/* ═════════════════════════════════════════════════════════════════
   1ak. BACKING-TRACK SNIPPETS — a class-activity step's `snippet`
   ({ track, fromBar, bars }) loops a WINDOW of a real backing-track mp3,
   placed by bar arithmetic off SNIPPET_TRACKS in app.js. None of it fails
   loudly in the room: a window past the end of the file is a play button
   that produces silence, and a typo'd track name is a card that renders
   nothing at all. Both look identical from the console board's preview
   tile, so they are checked here.

   NOT checked, deliberately: whether `bars` agrees with the step's own tab.
   There is no uniform beats-per-note convention to read it off — "the cure"
   tabs write ONE note per bar (caption "4 beats each", no `beats` field),
   while Seven Nation Army's riff writes seven notes across two bars — so a
   note count maps to bars only if the tab declares which it is, and none do.
   An earlier version of this comment claimed the check existed; it never
   did. Don't re-add it without giving tabs that declaration first, because
   the plausible-looking `notes.length / beatsPerBar` rule is wrong for
   every "the cure" snippet on the site. `fromBar` is unguardable the same
   way and for a deeper reason: only the recording knows where a section
   starts (on 2026-09-18 a chorus window sat 8 bars early, at the repeat of
   the verse, and only measuring the mp3 found it).

   Also pins the two-renderers rule for this field. buildSnippet() is called
   by caStepHtml() in app.js and renderTeacherActivityDetail() in
   teacher.js; drop either call and the day's loop is silently missing from
   one of the two places it has to be (CLAUDE.md), which is exactly how the
   ca-11 drills shipped invisible to the teacher in August.

   ANCHOR: a track's `anchor` is its first downbeat in seconds and the one
   number here that has to be measured by ear (?snipcal=1 on localhost).
   While `anchorVerified` is false this WARNS rather than fails — an
   unmeasured anchor is a snippet that starts in the wrong place, not a
   broken build, and failing the push would block the very session doing the
   measuring. It stays noisy on every push until someone flips it.
   ═════════════════════════════════════════════════════════════════ */
/* Duration of an mp3, in seconds, by walking its frame headers — no decode
   and no dependency. Layer III only, MPEG 1 / 2 / 2.5, CBR or VBR (it sums
   real frames rather than trusting the first one's bitrate).

   Used by 1ak to compare a full mix against its rhythm-down twin. Two mixes
   of the same song at the same tempo are the same performance with different
   stems muted, so they have to be the same length; a mismatch means one of
   them was trimmed or stretched differently, and THAT is the failure nobody
   can hear — both files play fine on their own, and the Guitar toggle just
   jumps the loop somewhere into the song. */
const MP3_BITRATES = {
  1: [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0],   // MPEG 1 Layer III
  2: [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0],       // MPEG 2/2.5 Layer III
};
const MP3_RATES = { 3: [44100,48000,32000], 2: [22050,24000,16000], 0: [11025,12000,8000] };
function mp3DurationSec(file) {
  let buf;
  try { buf = readFileSync(file); } catch { return null; }
  let i = 0;
  // Skip an ID3v2 tag if there is one (syncsafe size, 7 bits per byte).
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33)
    i = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
  let samples = 0, rate = 0, frames = 0;
  while (i < buf.length - 4) {
    if (buf[i] !== 0xFF || (buf[i + 1] & 0xE0) !== 0xE0) { i++; continue; }
    const verBits = (buf[i + 1] >> 3) & 3;          // 3=MPEG1, 2=MPEG2, 0=MPEG2.5
    const layer = (buf[i + 1] >> 1) & 3;            // 1 = Layer III
    const brIdx = (buf[i + 2] >> 4) & 15;
    const srIdx = (buf[i + 2] >> 2) & 3;
    const pad = (buf[i + 2] >> 1) & 1;
    if (layer !== 1 || verBits === 1 || srIdx === 3 || brIdx === 0 || brIdx === 15) { i++; continue; }
    const sr = (MP3_RATES[verBits] || [])[srIdx];
    const br = MP3_BITRATES[verBits === 3 ? 1 : 2][brIdx] * 1000;
    if (!sr || !br) { i++; continue; }
    const spf = verBits === 3 ? 1152 : 576;         // samples per frame
    const len = Math.floor(spf / 8 * br / sr) + pad;
    if (len < 4) { i++; continue; }
    samples += spf; rate = sr; frames++;
    i += len;
  }
  return (frames && rate) ? samples / rate : null;
}
/* SONG FILES (2026-11-14; app/songfiles.js, tools/song-files.mjs). A track path may be 'private:<id>': the mp3 is
   not in the repo but in the private song folder on Jonathan's Mac, and the list (SONG_FILES) holds its size,
   SHA-256 and length. audioInfo(path, base) is how an audio check opens a SNIPPET_TRACKS or Song Journey path
   (base 'tabs' for a page's data-audio*): a public path is the file under ROOT; a private one is the folder's copy
   when it is there and matches the list, otherwise the list's entry, whose durationSec stands in for the file's
   length (counted the same way as mp3DurationSec). A copy that does not match is reported, never read. Each
   check says in its ok line how many private files it took from the list instead of the file (privateNote). */
let songFilesCache;
function songFilesList() {
  if (songFilesCache === undefined) { try { songFilesCache = { list: readSongFiles(ROOT) }; } catch (e) { songFilesCache = { list: {}, err: e.message }; } }
  return songFilesCache;
}
function audioInfo(path, base = '', tally = null) {
  if (privateId(path) === null) {
    const file = join(ROOT, base, path);
    const exists = existsSync(file);
    return { exists, file, sec: exists ? mp3DurationSec(file) : null };
  }
  const L = songFilesList();
  let r;
  try { r = resolveAudio(ROOT, path, { list: L.list }); }
  catch (e) { return { exists: false, file: null, sec: null, err: L.err ? `${path}: the SONG_FILES list cannot be read (${L.err})` : e.message }; }
  if (tally) tally[r.file ? 'folder' : 'list'].add(r.id);
  return r.file ? { exists: true, file: r.file, sec: mp3DurationSec(r.file), id: r.id }
    : { exists: true, file: null, sec: r.entry.durationSec, id: r.id, fromList: true };
}
const newTally = () => ({ folder: new Set(), list: new Set() });
function privateNote(t) {
  const a = t.folder.size, b = t.list.size;
  if (!a && !b) return '';
  return ` (private files: ${a} read from the private folder, ${b} checked from the SONG_FILES list instead of the file)`;
}
/* The source of one top-level `function name(...) { ... }`, brace-matched.
   Null when there is no such function — a caller that renames one should be
   told its check went blind, not quietly pass. Brace counting ignores braces
   inside strings, template literals and comments (skipStringOrComment). */
/* The source of one entry of a top-level `const NAME = { … };` table, comments
   stripped: from `  key:` to the next entry or the table's end. Null when the
   table or the entry is missing. For THE STEP PLAN's two drawer tables
   (CA_STEP_PART_HTML, TEACHER_STEP_PART_HTML; 2026-12-03), whose entries the
   1d and 1ak builder pins read. */
function constTableEntry(src, name, key) {
  const from = src.indexOf(`const ${name} = {`);
  if (from < 0) return null;
  const to = src.indexOf('\n};', from);
  const body = stripJsComments(src.slice(from, to < 0 ? src.length : to));
  const m = new RegExp(`\\n[ \\t]*${key}[ \\t]*:`).exec(body);
  if (!m) return null;
  const rest = body.slice(m.index + 1);
  const next = rest.slice(1).search(/\n[ \t]*[A-Za-z_$][\w$]*[ \t]*:[ \t]*\(/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}
const SNIPPET_TRACK_FIELDS = ['src', 'srcSlow',
                              'trackBpm', 'trackBpmSlow', 'feltBpm', 'beatsPerBar', 'durationSec'];
/* Gone since 2026-10-01: the site makes its own click on snippets, practice
   cards and Song Journey pages, so no track names a metronome mix. A field
   that comes back would point at a file 1bk refuses to have in audio/. */
const SNIPPET_METRONOME_FIELDS = ['srcMetronome', 'srcSlowMetronome', 'srcFullMetronome', 'srcFullSlowMetronome'];
/* PER-FILE OFFSETS (fileOffset, 2026-11-16): the keys a track may give, and the
   numbers pinned per track. "the cure": cross-correlating its files against
   each other (fast rhythm-down 25.06 ms after the fast full mix, 29 of 29
   windows; slow full mix 26.4 ms before the fast full mix scaled; slow
   rhythm-down 50 ms after the slow full mix), the fast full mix the reference. */
const SNIPPET_FILE_OFFSET_KEYS = ['src', 'srcSlow', 'srcFull', 'srcFullSlow'];
/* ONE-FILE CODED TRACKS (2026-12-03, ca-77 "Stand By Me"): a coded track with ONE file and no slow tier, played the way
   a built song's is (ONE-FILE SPEEDS in app/cards.js: that file at 0.65 / 0.85 / 0.9 / 1, pitch held; app/builtsongs.js,
   Jonathan 2026-11-14: "the browser slows the one file"). Every other coded track keeps srcSlow and trackBpmSlow. A
   track named here must have neither, nor a defaultSlow, a full-mix pair or a fileOffset (each assumes a slow file),
   and no step snippet may play it (a step snippet's turtle would switch to a slow tier that is not there). Adding a
   name is a decision, made in the same commit as its track; tools/built-songs-sim.mjs's zero case pins the cards that play
   one (ONE_FILE_CODED_CARDS there). */
const ONE_FILE_CODED_TRACKS = ['stand-by-me', 'bad-moon-rising', 'la-bamba', 'i-was-made-for-lovin-you', 'aint-no-sunshine', 'just-like-heaven', 'maggot-brain', 'middle-of-the-road', 'everlong', 'island-in-the-sun', 'frances-limon', 'intro', 'lets-go', 'iris', 'wayfaring-stranger', 'las-noches'];   // 2026-12-16: + 'middle-of-the-road' (ca-94). 2026-12-14: + 'maggot-brain' (ca-93). 2026-12-12: + 'just-like-heaven' (ca-90). 2026-12-10: + 'aint-no-sunshine' (ca-89). 2026-12-08: + 'i-was-made-for-lovin-you' (ca-88). 2026-12-07: + 'la-bamba' (ca-59, La Bamba on the record). - 'highway-to-hell' (it has a slow tier and a full mix now). 2026-12-03: + 'bad-moon-rising' (ca-78, Bad Moon Rising)
const SNIPPET_FILE_OFFSET_PINS = { 'the-cure': { src: 0.0251, srcSlow: 0.0236, srcFullSlow: -0.0264 },
  'luna': { srcSlow: -0.029, srcFullSlow: -0.031 }, 'seven-nation-army': { srcSlow: -0.0095, srcFullSlow: -0.032 } };   // luna, seven-nation-army: 2026-11-17, measured with tools/beat-audit.py
function checkBackingSnippets() {
  head('1ak. Backing-track snippets');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  let appSrc, teacherSrc, TRACKS;
  try { appSrc = siteSource('app.js', ROOT); }
  catch { flag('app.js unreadable — 1ak cannot check this'); return; }
  try { teacherSrc = siteSource('teacher.js', ROOT); }
  catch { flag('teacher.js unreadable — 1ak cannot check this'); return; }
  try { TRACKS = loadConstObject(appSrc, 'SNIPPET_TRACKS'); }
  catch (e) { flag(`app.js: could not load SNIPPET_TRACKS — ${e.message}`); return; }

  /* Two renderers, one builder — both sides must call it, INSIDE the
     function that renders a step and with comments stripped first. The
     first cut of this searched app.js from caStepHtml() to the end of the
     file and matched the words "see buildSnippet()" in the comment sitting
     directly above the call: deleting the call left the check green. That
     is the exact shape of dead ratchet the 2026-09-07 review found five of
     — so this one is proved by deleting each call in turn and watching it
     go red. */
  /* Since THE STEP PLAN (2026-12-03) each renderer draws a step's snippet with
     the `snippet` drawer of its own table (1v runs both renderers); the drawer
     is the place that must call the builder. */
  const drawerCalls = (src, table) => { const e = constTableEntry(src, table, 'snippet'); return e === null ? null : /buildSnippet\s*\(/.test(e); };
  const appDraws = drawerCalls(appSrc, 'CA_STEP_PART_HTML'), tchDraws = drawerCalls(teacherSrc, 'TEACHER_STEP_PART_HTML');
  if (appDraws === null)
    flag('app.js: no CA_STEP_PART_HTML.snippet drawer found — 1ak cannot tell whether students get the snippet');
  else if (!appDraws)
    flag('app.js: caStepHtml()\'s snippet drawer (CA_STEP_PART_HTML.snippet) never calls buildSnippet() — a step\'s snippet would be invisible to students');
  if (tchDraws === null)
    flag('teacher.js: no TEACHER_STEP_PART_HTML.snippet drawer found — 1ak cannot tell whether the console preview gets the snippet');
  else if (!tchDraws)
    flag('teacher.js: the console preview\'s snippet drawer (TEACHER_STEP_PART_HTML.snippet) never calls buildSnippet() — the console preview would not play the day\'s loop (two renderers, see CLAUDE.md)');

  /* The window is per FILE (snipFileOffset): every call of snippetWindow()
     in the app passes the Guitar state of the file it times (its 4th
     argument), and so does every call of pcWindow(), the practice card's
     wrapper (its 3rd; review R1-1, 2026-11-16: Build up speed's next stop
     dropped it and nothing went red). One that leaves it out times every
     file as the rhythm-down mix, 25 to 50 ms off on "the cure"'s full mixes,
     and nothing else would notice. */
  {
    const code = stripJsComments(appSrc);
    for (const [fn, want, min, who] of [['snippetWindow', 4, 4, 'snipToggle, snipSetTier, pcWindow, chcStart'], ['pcWindow', 3, 3, 'pcStart, pcRetrack, pcLoopNext']]) {
      let calls = 0;
      for (const m of code.matchAll(new RegExp('(?<![\\w.])' + fn + '\\s*\\(', 'g'))) {
        if (/function\s+$/.test(code.slice(Math.max(0, m.index - 12), m.index))) continue;   // the definition
        let i = m.index + m[0].length, depth = 1, commas = 0;
        for (; i < code.length && depth; i++) {
          const c = code[i];
          if ('([{'.includes(c)) depth++;
          else if (')]}'.includes(c)) depth--;
          else if (c === ',' && depth === 1) commas++;
        }
        calls++;
        if (commas + 1 < want) flag(`app.js: a ${fn}() call passes ${commas + 1} argument(s): "${code.slice(m.index, i).replace(/\s+/g, ' ').slice(0, 120)}" — pass the Guitar state of the file it times (argument ${want}), or the window misses that file's fileOffset`);
      }
      if (calls < min) flag(`app.js: found ${calls} ${fn}() call(s), expected at least ${min} (${who}) — 1ak's argument check has gone blind`);
    }
  }

  // Every track is fully specified, and its files exist (a 'private:<id>' path: on the SONG_FILES list — audioInfo).
  const trackNames = Object.keys(TRACKS);
  const tally = newTally();
  const info = p => audioInfo(p, '', tally);
  let unverified = 0;
  for (const name of ONE_FILE_CODED_TRACKS)
    if (!TRACKS[name]) flag(`ONE_FILE_CODED_TRACKS names '${name}', which is not in SNIPPET_TRACKS — take it off the list with its track`);
  for (const [name, tr] of Object.entries(TRACKS)) {
    const oneFile = ONE_FILE_CODED_TRACKS.includes(name);
    if (oneFile) for (const f of ['srcSlow', 'trackBpmSlow', 'defaultSlow', 'srcFull', 'srcFullSlow', 'fileOffset'])
      if (tr[f] !== undefined) flag(`SNIPPET_TRACKS['${name}'].${f}: '${name}' is a ONE-FILE track (ONE_FILE_CODED_TRACKS), which has no slow tier — a ${f} would point the speed control or the Guitar switch at a file the one-file stops never play; take it off the list (and give it both slow fields) or remove the field`);
    for (const f of SNIPPET_TRACK_FIELDS) {
      if (oneFile && (f === 'srcSlow' || f === 'trackBpmSlow')) continue;   // reported above when present
      if (tr[f] === undefined) { flag(`SNIPPET_TRACKS['${name}']: missing ${f}`); continue; }
      if (f.startsWith('src')) {
        const ai = info(tr[f]);
        if (!ai.exists) flag(`SNIPPET_TRACKS['${name}'].${f}: ${ai.err || `${tr[f]} does not exist`}`);
      } else if (!(Number(tr[f]) > 0)) {
        flag(`SNIPPET_TRACKS['${name}'].${f}: "${tr[f]}" is not a positive number`);
      }
    }
    for (const f of SNIPPET_METRONOME_FIELDS) {
      if (tr[f] !== undefined)
        flag(`SNIPPET_TRACKS['${name}'].${f}: metronome mixes are retired — the site makes the click (snipScheduleClick / pcScheduleClick), so nothing reads this path. Delete the field; a Moises metronome export is only a measuring input for tools/beat-map.py and stays out of audio/`);
    }
    /* The OPTIONAL full mix (the Guitar toggle). Both tempo tiers or neither:
       a toggle that dies the moment Slow is pressed is worse than no toggle.
       Any path declared has to point at a file that is actually there — a
       typo'd full-mix name is a Play button that 404s, and only in the one
       mode a student reaches by pressing the button that is on by default. */
    const FULL_PAIRS = [['srcFull', 'srcFullSlow']];
    for (const [fast, slow] of FULL_PAIRS) {
      if (!!tr[fast] !== !!tr[slow])
        flag(`SNIPPET_TRACKS['${name}']: has ${tr[fast] ? fast : slow} but not ${tr[fast] ? slow : fast} — a full mix needs both tempo tiers or neither, or the toggle breaks on Slow`);
    }
    /* defaultSlow (optional) opens the card on the slow tier — buildSnippet
       writes data-slow AND the turtle's aria-pressed from it, so a non-boolean
       here would light the button without moving the engine, or the reverse.
       It also has to be a tier the track can actually play: the slow sources
       are required above, but a truthy value on a track whose slow files were
       removed would open every card on a 404. */
    if (tr.defaultSlow !== undefined) {
      if (typeof tr.defaultSlow !== 'boolean')
        flag(`SNIPPET_TRACKS['${name}'].defaultSlow: ${JSON.stringify(tr.defaultSlow)} is not a boolean — buildSnippet tests it with === true, so anything else silently means "fast" for the engine while the turtle may still light up`);
      else if (tr.defaultSlow && !tr.srcSlow)
        flag(`SNIPPET_TRACKS['${name}']: defaultSlow is true but there is no srcSlow — every card on this track would open on a tier with no file`);
    }
    for (const f of FULL_PAIRS.flat()) {
      const ai = tr[f] ? info(tr[f]) : null;
      if (ai && !ai.exists) flag(`SNIPPET_TRACKS['${name}'].${f}: ${ai.err || `${tr[f]} does not exist`}`);
    }
    /* A full mix and its rhythm-down twin are the same performance at the
       same tempo with different stems muted, so they are the same length.
       A mismatch means one was trimmed, stretched or count-in'd differently
       — and that is the one failure nobody can hear: both files play fine
       alone, and the Guitar toggle simply jumps the loop somewhere else in
       the song. 0.25 s of slack absorbs mp3 encoder padding (~50 ms) while
       still catching a real re-trim. */
    const TWINS = [['srcFull', 'src'], ['srcFullSlow', 'srcSlow']];
    for (const [full, plain] of TWINS) {
      if (!tr[full] || !tr[plain]) continue;
      const fa = info(tr[full]), pa = info(tr[plain]);
      if (!fa.exists || !pa.exists) continue;
      const a = fa.sec, b = pa.sec;
      if (a === null || b === null) { flag(`SNIPPET_TRACKS['${name}']: could not read the length of ${a === null ? tr[full] : tr[plain]} — not a readable mp3?`); continue; }
      if (Math.abs(a - b) > 0.25)
        flag(`SNIPPET_TRACKS['${name}']: ${full} is ${a.toFixed(2)}s but ${plain} is ${b.toFixed(2)}s (${(a - b > 0 ? '+' : '')}${(a - b).toFixed(2)}s) — the two mixes must be the same performance, so the Guitar toggle would jump the loop. Re-export the full mix at the same tempo with no count-in and no re-trim.`);
    }
    /* durationSec is hand-typed and is what catches a window running off the
       end of the track, so a typo there quietly disarms that check. */
    const realDur = tr.src ? info(tr.src).sec : null;
    if (realDur !== null && Math.abs(realDur - Number(tr.durationSec)) > 1.5)
      flag(`SNIPPET_TRACKS['${name}'].durationSec says ${tr.durationSec} but ${tr.src} is ${realDur.toFixed(1)}s — fix the number, it is what stops a window running past the end`);
    if (!(Number(tr.anchor) >= 0)) flag(`SNIPPET_TRACKS['${name}'].anchor: "${tr.anchor}" is not a number ≥ 0`);
    /* barTimes (optional) — a live-band track's beat map, one downbeat per
       bar on the fast file. It replaces the grid, so it has to agree with
       the fields the rest of 1ak still reads: bar 1 IS the anchor, every bar
       is within reach of the nominal length (a missed click makes a double
       bar, a doubled click a half one), and the list ends inside the file. */
    if (tr.barTimes !== undefined) {
      const bt = tr.barTimes;
      if (!Array.isArray(bt) || bt.length < 2 || bt.some(v => !(Number(v) >= 0)))
        flag(`SNIPPET_TRACKS['${name}'].barTimes: not a list of at least two times in seconds`);
      else {
        if (Math.abs(bt[0] - Number(tr.anchor)) > 0.002)
          flag(`SNIPPET_TRACKS['${name}']: barTimes[0] is ${bt[0]} but anchor is ${tr.anchor} — bar 1 is the anchor, they must agree`);
        // A bar's nominal length is its OWN meter's (METER CHANGES, app/cards.js): one meter, the track's.
        const nominalAt = bar => { const m = meterAt(tr, bar); return Number(m.beatsPerBar) * 60 / Number(m.feltBpm); };
        for (let i = 0; i < bt.length - 1; i++) {
          const g = bt[i + 1] - bt[i], nominal = nominalAt(i + 1);
          if (!(g > nominal * 0.7 && g < nominal * 1.4)) {
            flag(`SNIPPET_TRACKS['${name}'].barTimes: bar ${i + 1} is ${g.toFixed(3)}s against a nominal ${nominal.toFixed(3)}s — a missed or doubled click, or a list out of order; re-run tools/beat-map.py${isMixed(tr) && (tr.meterChanges || []).some(c => c && !(c.feltBpm > 0)) ? ` (or, on this track whose meter changes, a change whose felt beat is not the track's: give that change its own feltBpm)` : ''}`);
            break;
          }
        }
        if (bt[bt.length - 1] > Number(tr.durationSec) + 1.5)
          flag(`SNIPPET_TRACKS['${name}'].barTimes: last downbeat ${bt[bt.length - 1]}s is past durationSec ${tr.durationSec}`);
      }
    }
    /* METER CHANGES (app/cards.js, 2026-12-18): a track whose meter changes partway (Iris: 4/4 and 6/8). The list's
       rules: tools/meter-changes.mjs meterProblems. */
    for (const m of meterProblems(tr)) flag(`SNIPPET_TRACKS['${name}']: ${m}`);
    /* fileOffset (optional; Jonathan, 2026-11-16, "the cure" only): seconds
       added to every bar line of ONE file (snipFileOffset in app/snippets.js),
       because a track's four files are not always on one timeline. Only the
       four path names, each a number under 0.1 s in size and naming a path the
       track has: a bigger number is a bar-sized mistake, not an encoder delay,
       and an unknown key is a typo snipFileOffset would silently read as 0. */
    if (tr.fileOffset !== undefined) {
      const fo = tr.fileOffset;
      if (!fo || typeof fo !== 'object' || Array.isArray(fo)) flag(`SNIPPET_TRACKS['${name}'].fileOffset: not an object of per-file seconds`);
      else for (const [k, v] of Object.entries(fo)) {
        if (!SNIPPET_FILE_OFFSET_KEYS.includes(k)) flag(`SNIPPET_TRACKS['${name}'].fileOffset.${k}: not one of ${SNIPPET_FILE_OFFSET_KEYS.join(', ')} — snipFileOffset would never read it`);
        else if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) >= 0.1) flag(`SNIPPET_TRACKS['${name}'].fileOffset.${k}: ${JSON.stringify(v)} is not a number of seconds under 0.1 in size`);
        else if (!tr[k]) flag(`SNIPPET_TRACKS['${name}'].fileOffset.${k}: the track has no ${k} file`);
      }
    }
    // The pinned offsets: changing one moves every highlight on that file (re-measure by cross-correlation, then re-pin).
    if (JSON.stringify(tr.fileOffset ?? null) !== JSON.stringify(SNIPPET_FILE_OFFSET_PINS[name] ?? null))
      flag(`SNIPPET_TRACKS['${name}'].fileOffset is ${JSON.stringify(tr.fileOffset ?? null)} but 1ak pins ${JSON.stringify(SNIPPET_FILE_OFFSET_PINS[name] ?? null)} — a per-file offset is measured (cross-correlating the files); change the pin in the same commit, with the measurement`);
    // The slow tier is DERIVED from these two, never measured separately —
    // a slow file that is not a straight time-stretch would put every
    // window on that song out by a growing amount as it plays.
    if (!oneFile && Number(tr.trackBpmSlow) >= Number(tr.trackBpm))
      flag(`SNIPPET_TRACKS['${name}']: trackBpmSlow (${tr.trackBpmSlow}) must be below trackBpm (${tr.trackBpm}) — the Slow toggle is the slower file`);
    /* A SUNG PICKUP (pcPickup, app/cards.js): words the record sings before bar 1. Both fields or neither; fewer
       beats than a bar; the first beat inside the file and before bar 1, about pickupBeats beats before it. */
    if (tr.pickupBeats !== undefined || tr.pickupAt !== undefined) {
      const bar1 = Array.isArray(tr.barTimes) && tr.barTimes.length ? tr.barTimes[0] : tr.anchor;
      const bpb = Number(tr.beatsPerBar), beat = (Array.isArray(tr.barTimes) && tr.barTimes.length > 1 ? tr.barTimes[1] - tr.barTimes[0] : bpb * 60 / tr.feltBpm) / bpb;
      const pb = tr.pickupBeats, pa = tr.pickupAt;
      if (!Number.isInteger(pb) || pb < 1 || pb >= bpb) flag(`SNIPPET_TRACKS['${name}'].pickupBeats: ${JSON.stringify(pb)} is not a whole number of beats from 1 to ${bpb - 1} — pcPickup would ignore the pickup`);
      else if (typeof pa !== 'number' || !Number.isFinite(pa) || pa < 0 || pa >= bar1) flag(`SNIPPET_TRACKS['${name}'].pickupAt: ${JSON.stringify(pa)} is not a time in the file before bar 1 (${bar1} s)`);
      else if (Math.abs((bar1 - pa) / beat - pb) > 0.25) flag(`SNIPPET_TRACKS['${name}']: the pickup at ${pa} s is ${((bar1 - pa) / beat).toFixed(2)} beats before bar 1, not ${pb} — the band would come in off the count-in's click`);
    }
    if (!tr.anchorVerified) unverified++;
  }

  // Every step's snippet resolves, and its window lands inside the file.
  let src;
  try { src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8'); }
  catch { flag('class-activities.js unreadable — 1ak cannot check the steps'); return; }
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { filename: 'class-activities.js' }); }
  catch { flag('class-activities.js failed to load — 1ak cannot check the steps'); return; }
  const activities = sandbox.CLASS_ACTIVITIES || [];

  let snippets = 0;
  for (const a of activities) {
    for (const [si, step] of (a.steps || []).entries()) {
      const sn = step && step.snippet;
      if (!sn) continue;
      snippets++;
      const where = `${a.id} step ${si + 1}`;
      const tr = TRACKS[sn.track];
      if (!tr) {
        flag(`${where}: snippet track "${sn.track}" is not in SNIPPET_TRACKS (have: ${trackNames.join(', ') || 'none'})`);
        continue;
      }
      if (isMixed(tr))
        flag(`${where}: snippet track "${sn.track}" changes meter (meterChanges): the snippet player counts one meter — play this song on its practice card`);
      if (ONE_FILE_CODED_TRACKS.includes(sn.track))
        flag(`${where}: snippet track "${sn.track}" is a ONE-FILE track (ONE_FILE_CODED_TRACKS): a step snippet's Slow turtle would play the record-speed file with the slow tier's bar lines — use a track with a slow file`);
      if (!Number.isInteger(sn.fromBar) || sn.fromBar < 1)
        flag(`${where}: fromBar "${sn.fromBar}" is not a bar number — bars count from 1`);
      if (!Number.isInteger(sn.bars) || sn.bars < 1)
        flag(`${where}: bars "${sn.bars}" is not a positive whole number of bars`);
      if (sn.label === undefined || sn.label_es === undefined)
        flag(`${where}: snippet needs both label and label_es — never ship an English-only string`);
      if (!Number.isInteger(sn.fromBar) || !Number.isInteger(sn.bars)) continue;
      // The fast file is the one anchor/durationSec are measured against;
      // the slow tier is the same music, so checking one covers both.
      if (Array.isArray(tr.barTimes) && tr.barTimes.length > 1) {
        const lastBar = tr.barTimes.length - 1;   // bars that have both edges measured
        if (sn.fromBar - 1 + sn.bars > lastBar)
          flag(`${where}: bars ${sn.fromBar}–${sn.fromBar + sn.bars - 1} run past the last measured bar of ${sn.track} (bar ${lastBar}) — the loop would end on a guessed bar line`);
        continue;
      }
      const barSec = tr.beatsPerBar * 60 / tr.feltBpm;
      const end = Number(tr.anchor) + (sn.fromBar - 1 + sn.bars) * barSec;
      if (end > Number(tr.durationSec))
        flag(`${where}: bars ${sn.fromBar}–${sn.fromBar + sn.bars - 1} end at ${end.toFixed(1)}s, past the end of ${sn.track} (${tr.durationSec}s) — the loop would play silence`);
    }
  }

  if (unverified) {
    warn(`${unverified} snippet track${unverified > 1 ? 's have' : ' has'} anchorVerified:false — ${unverified > 1 ? 'their first downbeats have' : 'its first downbeat has'} not been measured, so every snippet on ${unverified > 1 ? 'those songs starts' : 'that song starts'} in the wrong place. Measure ${unverified > 1 ? 'them' : 'it'} by adding ?snipcal=1 to the URL (works on the live site too) and pressing Find the first click — see SNIPPET_TRACKS in app.js.`);
    TALLY.warnings++;
  }
  /* A track whose src IS the record (`-full.mp3` — Las Mañanitas, 2026-10-14:
     the uploaded recording, no Moises stems) already plays the part; there is
     nothing for a Guitar toggle to switch to, so it isn't counted as missing. */
  const nameOf = p => { const id = privateId(p); const e = id === null ? null : songFilesList().list[id]; return e ? e.file : (p || ''); };   // a private path: its listed file name
  const isRecord = tr => /-full\.mp3$/.test(nameOf(tr.src)) && (tr.srcSlow === undefined || /-full\.mp3$/.test(nameOf(tr.srcSlow)));   // a one-file track: its one file
  const withFull = Object.values(TRACKS).filter(tr => (tr.srcFull && tr.srcFullSlow) || isRecord(tr)).length;
  if (withFull < trackNames.length) {
    warn(`${trackNames.length - withFull} of ${trackNames.length} snippet track${trackNames.length === 1 ? '' : 's'} have no full mix exported, so their cards show no Guitar toggle — students hear the rhythm-down mix only and cannot check the part they are learning against the record.`);
    TALLY.warnings++;
  }
  if (bad === 0) ok(`${snippets} backing-track snippet${snippets === 1 ? '' : 's'} across ${trackNames.length} track${trackNames.length === 1 ? '' : 's'} (${withFull} with a full mix; ${ONE_FILE_CODED_TRACKS.length} one-file: ${ONE_FILE_CODED_TRACKS.join(', ')}) — every window lands inside its file, both renderers build them${privateNote(tally)}`);
}

/* ════════════════════════════════════════════════════════════════════
   1bk. THE SITE MAKES ITS OWN CLICK — no metronome mixes (2026-10-01).
   Every Metronome button used to swap to a second copy of the track with a
   Moises click baked in: 21 files, 219 MB, half of audio/. Practice cards
   never used them, "the cure"'s Song Journey page stopped on 2026-09-27,
   and from 2026-10-01 the other Song Journey pages and the step snippet
   make the click too, so the files are gone (Let It Be's one is all that is
   left — that page still swaps files, by Jonathan's call to leave the song
   alone for now).

   A Song Journey page gets its click one of two ways (tabs/journey.js):
   data-click-anchor + counted data-bpm / data-bpm-slow for a steady track,
   or data-click-bars — every bar's downbeat on the fast file — for a band
   that drifts. Those numbers are a hand-kept copy of SNIPPET_TRACKS in
   app.js (the pages have no app.js), which is the drift this guards:
     - a page with either may not ALSO name a metronome file;
     - data-click-bars rises, ends inside the file, and comes with a whole
       data-click-beats;
     - against SNIPPET_TRACKS[<page slug>]: the list IS barTimes, number
       for number — or, on a steady track, holds `anchor` and runs on at
       the track's bar length from there; data-click-anchor IS `anchor`;
       and a page with a slow tier scales by trackBpm / trackBpmSlow;
     - the number of pages making their own click is pinned;
     - (review B R1-3, 2026-12-03) EVERY page with a play-along box, click or
       not: each declared data-audio / -slow / -full / -slow-full IS
       SNIPPET_TRACKS[<page slug>]'s src / srcSlow / srcFull / srcFullSlow
       ('../' stripped; a 'private:<id>' compared as is), so a page cannot play
       another song's file or two tiers swapped. A tier the page leaves out is
       allowed (Let It Be, Luna). The number of pages compared is pinned;
     - audio/ holds no metronome mix but the allow-listed one. A Moises
       metronome export is a measuring input for tools/beat-map.py and
       stays out of the repo.
   ════════════════════════════════════════════════════════════════════ */
const JOURNEY_AUDIO_PAGES = 6;   // every Song Journey page with a play-along box: its data-audio* are SNIPPET_TRACKS' paths (2026-12-03)
const JOURNEY_CLICK_PAGES = 5;   // the-cure (anchor), seven-nation-army, sweet-child-o-mine, all-along-the-watchtower, luna (bars)
const METRONOME_MIXES_ALLOWED = ['the-beatles-let-it-be-backing-C-71bpm-440hz-rhythm-down-metronome.mp3'];
function checkSiteMadeClick() {
  head('1bk. The site makes its own click');
  let bad = 0, clickPages = 0, audioPages = 0, audioAttrs = 0;
  const tally = newTally();
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let TRACKS = {};
  try { TRACKS = loadConstObject(siteSource('app.js', ROOT), 'SNIPPET_TRACKS'); }
  catch (e) { flag(`app.js: could not load SNIPPET_TRACKS — ${e.message}`); return; }
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  for (const page of TAB_PAGES.filter(p => p.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, page), 'utf8'); } catch { continue; }
    const box = playalongBoxTag(src);
    if (!box) continue;
    const d = {};
    for (const [k, v] of Object.entries(htmlTagAttrs(box))) if (/^data-[a-z-]+$/.test(k)) d[k.slice(5)] = v;
    const slug = page.replace(/^.*\//, '').replace(/\.html$/, '');
    const tr = TRACKS[slug];
    /* The page's files ARE the track's (review B R1-3): the same song, each tier on its own key. */
    audioPages++;
    if (!tr) flag(`${page}: a play-along box but no SNIPPET_TRACKS['${slug}'] to check its data-audio* against`);
    else if (isMixed(tr)) flag(`${page}: SNIPPET_TRACKS['${slug}'] changes meter (meterChanges), but a Song Journey page clicks one meter (data-click-beats)`);
    else for (const [attr, key] of [['audio', 'src'], ['audio-slow', 'srcSlow'], ['audio-full', 'srcFull'], ['audio-slow-full', 'srcFullSlow']]) {
      if (d[attr] === undefined) continue;
      audioAttrs++;
      const got = d[attr].replace(/^(\.\.\/)+/, '');
      if (got !== tr[key]) flag(`${page}: data-${attr} is "${d[attr]}" but SNIPPET_TRACKS['${slug}'].${key} is ${JSON.stringify(tr[key] === undefined ? null : tr[key])} — the page plays the track's own files, each tier on its own key ('../' + the path, or the same 'private:<id>')`);
    }
    const hasBars = d['click-bars'] !== undefined, hasAnchor = d['click-anchor'] !== undefined;
    if (!hasBars && !hasAnchor) continue;
    clickPages++;
    for (const k of Object.keys(d)) {
      if (/^audio.*metronome$/.test(k))
        flag(`${page}: makes its own click (data-click-${hasBars ? 'bars' : 'anchor'}) but still names data-${k} — journey.js would never play that file; delete the attribute`);
    }
    if (hasBars && hasAnchor)
      flag(`${page}: declares both data-click-bars and data-click-anchor — journey.js uses the bar list and ignores the anchor; keep one`);
    if (d['audio-slow'] !== undefined) {
      const bpm = Number(d.bpm), slow = Number(d['bpm-slow']);
      if (!(bpm > 0) || !(slow > 0)) flag(`${page}: has a Slow tier but no data-bpm / data-bpm-slow — the click cannot be rescaled onto the slow file`);
      else if (tr && !near(bpm / slow, tr.trackBpm / tr.trackBpmSlow, 1e-6))
        flag(`${page}: data-bpm / data-bpm-slow is ${bpm}/${slow} but SNIPPET_TRACKS['${slug}'] stretches by ${tr.trackBpm}/${tr.trackBpmSlow} — the click would slide off the slow file`);
    }
    if (hasAnchor && !hasBars) {
      if (!tr) flag(`${page}: data-click-anchor with no SNIPPET_TRACKS['${slug}'] to check it against`);
      else if (!near(Number(d['click-anchor']), tr.anchor, 0.0005))
        flag(`${page}: data-click-anchor is ${d['click-anchor']} but SNIPPET_TRACKS['${slug}'].anchor is ${tr.anchor} — one measured number, two copies`);
    }
    /* data-click-offsets (PER-FILE OFFSETS in tabs/journey.js): four numbers in the order data-audio,
       data-audio-slow, data-audio-full, data-audio-slow-full, a copy of SNIPPET_TRACKS[slug].fileOffset. A track
       with offsets and a page without them (or the reverse) puts the page's click 25-50 ms off on some files. */
    if (tr) {
      const fo = tr.fileOffset || {}, want = ['src', 'srcSlow', 'srcFull', 'srcFullSlow'].map(k => Number(fo[k] || 0));
      const has = d['click-offsets'] !== undefined, got = has ? d['click-offsets'].split(',').map(Number) : [0, 0, 0, 0];
      if (got.length !== 4 || got.some(v => !Number.isFinite(v)))
        flag(`${page}: data-click-offsets "${d['click-offsets']}" is not four numbers (data-audio, data-audio-slow, data-audio-full, data-audio-slow-full)`);
      else if (got.some((v, i) => !near(v, want[i], 0.00005)))
        flag(`${page}: data-click-offsets is ${has ? d['click-offsets'] : '(absent)'} but SNIPPET_TRACKS['${slug}'].fileOffset gives ${want.join(',')} (src, srcSlow, srcFull, srcFullSlow) — the page's numbers are a copy; re-copy them`);
    }
    if (!hasBars) continue;
    const raw = d['click-bars'].split(',');
    const bars = raw.map(Number);
    if (bars.length < 2 || bars.some(v => !Number.isFinite(v))) { flag(`${page}: data-click-bars is not a list of numbers`); continue; }
    if (!/^[1-9]\d*$/.test(d['click-beats'] || ''))
      flag(`${page}: data-click-bars needs data-click-beats (clicks per bar, a whole number) — got "${d['click-beats']}"`);
    const dip = bars.findIndex((v, i) => i > 0 && v <= bars[i - 1]);
    if (dip > 0) flag(`${page}: data-click-bars goes backwards at entry ${dip + 1} (${bars[dip - 1]} → ${bars[dip]})`);
    const dur = d.audio ? audioInfo(d.audio, 'tabs', tally).sec : null;
    if (dur !== null && bars[bars.length - 1] > dur)
      flag(`${page}: data-click-bars runs to ${bars[bars.length - 1]}s but ${d.audio} is ${dur.toFixed(1)}s long`);
    if (!tr) { flag(`${page}: data-click-bars with no SNIPPET_TRACKS['${slug}'] to check it against`); continue; }
    if (Array.isArray(tr.barTimes) && tr.barTimes.length > 1) {
      if (bars.length !== tr.barTimes.length)
        flag(`${page}: data-click-bars has ${bars.length} downbeats but SNIPPET_TRACKS['${slug}'].barTimes has ${tr.barTimes.length} — the page's list is a copy of that one; re-copy it`);
      else {
        const off = bars.findIndex((v, i) => !near(v, tr.barTimes[i], 0.0005));
        if (off >= 0) flag(`${page}: data-click-bars entry ${off + 1} is ${bars[off]} but barTimes has ${tr.barTimes[off]} — the page's list is a copy of SNIPPET_TRACKS['${slug}'].barTimes; re-copy it`);
      }
    } else {
      const at = bars.findIndex(v => near(v, tr.anchor, 0.0015));
      const bar = tr.beatsPerBar * 60 / tr.feltBpm;
      if (at < 0) flag(`${page}: data-click-bars never lands on SNIPPET_TRACKS['${slug}'].anchor (${tr.anchor}) — a steady track's list must pass through its one measured downbeat`);
      else {
        const off = bars.findIndex((v, i) => i > at && !near(v - bars[i - 1], bar, 0.002));
        if (off >= 0) flag(`${page}: data-click-bars entry ${off + 1} is ${(bars[off] - bars[off - 1]).toFixed(3)}s after the one before, but a bar of this steady track is ${bar.toFixed(3)}s`);
      }
    }
  }
  if (audioPages !== JOURNEY_AUDIO_PAGES)
    flag(`${audioPages} Song Journey page(s) have a play-along box, expected ${JOURNEY_AUDIO_PAGES} — if that change is on purpose, update JOURNEY_AUDIO_PAGES`);
  if (clickPages !== JOURNEY_CLICK_PAGES)
    flag(`${clickPages} Song Journey page(s) make their own click, expected ${JOURNEY_CLICK_PAGES} — if that change is on purpose, update JOURNEY_CLICK_PAGES`);
  /* snippetSrc(track, slow, guitar) lost its `metro` argument with the files.
     A caller still passing four would hand `false` to `guitar` and silently
     play the rhythm-down mix with the Guitar button lit — which is exactly
     what the two practice-card callers did in the working copy on
     2026-10-01, caught by a browser test before it was committed. */
  const appSrc = stripJsComments(siteSource('app.js', ROOT));
  const calls = [...appSrc.matchAll(/\bsnippetSrc\(([^()]*)\)/g)];
  if (!calls.length) flag('app.js: no snippetSrc() call found — 1bk cannot check its callers');
  for (const m of calls) {
    if (m[1].split(',').length !== 3)
      flag(`app.js: snippetSrc(${m[1].trim()}) — it takes (track, slow, guitar); a fourth argument is the retired \`metro\` flag and shifts \`guitar\` out`);
  }
  let mixes = [];
  try { mixes = readdirSync(join(ROOT, 'audio')).filter(f => /metronome\.(mp3|m4a|wav|ogg)$/i.test(f)); } catch { /* no audio/ */ }
  for (const f of mixes) {
    if (!METRONOME_MIXES_ALLOWED.includes(f))
      flag(`audio/${f}: a metronome mix — the site makes its own click, so nothing plays this file. A Moises metronome export is only a measuring input for tools/beat-map.py; keep it out of the repo`);
  }
  for (const f of METRONOME_MIXES_ALLOWED) {
    if (!mixes.includes(f)) flag(`audio/${f} is on METRONOME_MIXES_ALLOWED but is not in audio/ — if its page now makes its own click, drop it from the list`);
  }
  if (bad === 0) ok(`${audioPages} Song Journey pages' ${audioAttrs} data-audio* paths are their SNIPPET_TRACKS paths (pinned pages); ${clickPages} make their own click (pinned), every beat map agrees with SNIPPET_TRACKS; audio/ holds ${mixes.length} metronome mix (allow-listed)${privateNote(tally)}`);
}

/* ════════════════════════════════════════════════════════════════════
   1dz. SONG FILES — the list of private song files (2026-11-14). From now
   on a song recording (and, in Step 2, the 26 record-derived files) is not
   in audio/ but behind the sign-in: a SNIPPET_TRACKS path or a Song Journey
   page's data-audio* is 'private:<id>', and SONG_FILES in app/songfiles.js
   (strict JSON between its markers; written only by tools/song-files.mjs)
   holds each file's name, size, SHA-256 and length. The site throws away a
   download that is not what the list says, so the list IS the file as far
   as students are concerned. This fails:
     - a list that does not parse, or an entry of the wrong shape;
     - a 'private:<id>' path (SNIPPET_TRACKS, tabs/*.html data-audio*) whose
       id is not on the list (the card would say "can't load" forever);
     - a listed file that is also in audio/, or (with --check) in sw.js's
       AUDIO_HASHES (a private song must not be public too);
     - a private folder inside the site folder (it would ship);
     - with the private folder on this machine (GC_SONG_FILES_DIR or
       ~/Documents/guitar-class-song-files/): a local copy whose size or
       SHA-256 is not the list's (a re-export nobody registered: the console
       would upload a file the site then refuses).
   AWAITING SWITCH (2026-11-17, step 2 of private song audio; tools/song-files.mjs's header): an entry with
   "awaitingSwitch": true is a file the site STILL PLAYS from audio/, listed early so the console can upload and
   verify it. For such an entry the rule above is replaced by: it passes ONLY while audio/<file> exists with the
   entry's exact bytes and SHA-256 AND some public path (SNIPPET_TRACKS or a Song Journey data-audio*) is
   'audio/<file>'; it fails when any 'private:<id>' path names it (a switched track drops the flag in the same
   commit), when audio/ has no such file, or when the file differs by even one byte. The private folder is not
   compared for it (its bytes are audio/'s), and AUDIO_HASHES may list it.
   Warns: a listed file the folder does not have, an entry no path names.
   Pinned: SONG_FILES_PIN, the number of entries, so one cannot drop off
   unnoticed. The audio checks (1ak, 1be, 1bk, the key versions, 1bu) take
   a private path through audioInfo() above.
   ════════════════════════════════════════════════════════════════════ */
function checkSongFiles() {
  head('1dz. Song files: the private list');
  let bad = 0;
  const flag = m => { err(`1dz: ${m}`); TALLY.problems++; bad++; };
  let list;
  try { list = readSongFiles(ROOT); }
  catch (e) { flag(e.message); return; }
  const ids = Object.keys(list);
  if (ids.length !== SONG_FILES_PIN)
    flag(`${ids.length} entr${ids.length === 1 ? 'y is' : 'ies are'} on the SONG_FILES list, pinned ${SONG_FILES_PIN} — if that change is on purpose (a song added with tools/song-files.mjs --add, or retired), update SONG_FILES_PIN`);
  const used = new Map();
  let paths = 0;
  const usePath = (v, where) => {
    if (typeof v !== 'string' || !v.startsWith(SONG_FILE_PREFIX)) return;
    paths++;
    const id = privateId(v);
    if (!Object.prototype.hasOwnProperty.call(list, id)) flag(`${where} is "${v}", but "${id}" is not on the SONG_FILES list in app/songfiles.js — add it with node tools/song-files.mjs --add <mp3> --id ${id}`);
    else if (isAwaiting(list[id])) flag(`${where} is "${v}", but "${id}" is still awaitingSwitch on the SONG_FILES list — a switched track drops the flag in the same commit: node tools/song-files.mjs --switch ${id}`);
    else used.set(id, where);
  };
  /* The public paths, by file name: an awaiting entry must be one the site plays. */
  const publicUse = new Map();
  const notePublic = (v, where) => { if (typeof v === 'string' && /^(\.\.\/)?audio\/[^/]+$/.test(v)) { const f = v.replace(/^(\.\.\/)?audio\//, ''); if (!publicUse.has(f)) publicUse.set(f, where); } };
  let TRACKS;
  try { TRACKS = loadConstObject(siteSource('app.js', ROOT), 'SNIPPET_TRACKS'); }
  catch (e) { flag(`could not load SNIPPET_TRACKS — ${e.message}`); return; }
  for (const [name, tr] of Object.entries(TRACKS))
    for (const [k, v] of Object.entries(tr)) { usePath(v, `SNIPPET_TRACKS['${name}'].${k}`); notePublic(v, `SNIPPET_TRACKS['${name}'].${k}`); }
  let pages = 0;
  for (const page of TAB_PAGES.filter(p => p.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, page), 'utf8'); } catch { continue; }
    pages++;
    for (const m of src.matchAll(/\bdata-(audio[a-z-]*)="([^"]*)"/g)) { usePath(m[2], `${page} data-${m[1]}`); notePublic(m[2], `${page} data-${m[1]}`); }
  }
  if (!pages) flag('read no tabs/*.html page — TAB_PAGES is empty, so the data-audio* paths were not checked');
  /* A coded card's PRIVATE LYRIC SHEET (2026-12-07, ca-77): a `sheet: 'private:<id>'` in class-activities.js (a card's
     or a view's) names a .pdf on the list, and a track or page path never names one (a song is an .mp3). */
  let sheets = 0;
  try {
    for (const m of readFileSync(join(ROOT, 'class-activities.js'), 'utf8').matchAll(/\bsheet:\s*'(private:[^']*)'/g)) {
      sheets++;
      const id = privateId(m[1]);
      if (Object.prototype.hasOwnProperty.call(list, id) && !isSheetName(list[id].file)) flag(`class-activities.js sheet "${m[1]}" names "${id}", whose file ${list[id].file} is not a .pdf`);
      usePath(m[1], `class-activities.js sheet`);
    }
  } catch (e) { flag('could not read class-activities.js — ' + e.message); }
  for (const [id, where] of used) if (isSheetName(list[id].file) && where !== 'class-activities.js sheet') flag(`${where} names "${id}", a lyric sheet (.pdf): a song path names an .mp3`);
  /* The Live In-Class Games music (teacher-livemusic.js, 2026-11-20) plays one private song on the console: its
     path is the LQM_SRC line. A file without that line fails, so this cannot go blind. */
  try {
    const m = /^const LQM_SRC = '([^']+)';/m.exec(readFileSync(join(ROOT, 'teacher-livemusic.js'), 'utf8'));
    if (!m) flag('teacher-livemusic.js has no "const LQM_SRC = \'private:<id>\';" line — the games\' music must name its song file so this list check can see it');
    else if (!m[1].startsWith(SONG_FILE_PREFIX)) flag(`teacher-livemusic.js LQM_SRC is "${m[1]}": the games' music is a full record, so it must be a private song file ('private:<id>'), never a public audio/ path`);
    else usePath(m[1], 'teacher-livemusic.js LQM_SRC');
  } catch (e) { flag('could not read teacher-livemusic.js — ' + e.message); }
  let audioNames = [];
  try { audioNames = readdirSync(join(ROOT, 'audio')); } catch { /* no audio/ */ }
  let swBlock = '';
  try { swBlock = (AUDIO_BLOCK_RE.exec(readFileSync(join(ROOT, 'sw.js'), 'utf8')) || [''])[0]; } catch { /* reported by the sw checks */ }
  let awaiting = 0;
  for (const id of ids) {
    const f = list[id].file;
    if (isAwaiting(list[id])) {
      awaiting++;
      if (!audioNames.includes(f)) { flag(`"${id}" is awaitingSwitch, but audio/${f} is not here — an awaiting entry must describe the public file the site plays (put it back, or finish the switch: --switch ${id} and point its track at 'private:${id}')`); continue; }
      const why = localMismatch(join(ROOT, 'audio', f), list[id]);
      if (why) flag(`"${id}" is awaitingSwitch, but audio/${f} ${why} — the class plays a different file than the one the console would upload. Re-list it: node tools/song-files.mjs --add audio/${f} --awaiting, then upload it again`);
      if (!publicUse.has(f)) flag(`"${id}" is awaitingSwitch, but no SNIPPET_TRACKS path or Song Journey page plays audio/${f}`);
      used.set(id, publicUse.get(f) || 'awaiting');
      continue;
    }
    if (audioNames.includes(f)) flag(`audio/${f} is on the SONG_FILES list as "${id}": a private song must not be public too — take it out of audio/`);
    /* Without --check this run rewrites the block from audio/ at its end (syncAudioHashes), so only --check
       (GitHub, the hooks) reads the block as it stands. */
    if (CHECK_ONLY && swBlock.includes(JSON.stringify(`audio/${f}`))) flag(`sw.js's AUDIO_HASHES lists audio/${f}, which is the private "${id}" — run node tools/checks.mjs (without --check) to rewrite the block`);
  }
  const dir = songFilesDir();
  const inRoot = relative(ROOT, dir);
  if (!inRoot || (!inRoot.startsWith('..') && !isAbsolute(inRoot)))
    flag(`the private song folder ${dir} is inside the site folder: everything in it would ship. Point GC_SONG_FILES_DIR outside the repo`);
  const folder = existsSync(dir);
  let matches = 0, missing = 0;
  if (folder) {
    for (const id of ids) {
      if (isAwaiting(list[id])) continue;   // its bytes are audio/'s, checked above
      const local = join(dir, list[id].file);
      if (!existsSync(local)) { missing++; continue; }
      const why = localMismatch(local, list[id]);
      if (why) flag(`the private folder's ${list[id].file} ${why} — the console would upload a file the site refuses. Register the new export with node tools/song-files.mjs --add, or put the listed file back`);
      else {
        /* The list's length too (review B R1-6): with the folder here the audio checks read the copy, without it
           (GitHub) the list's durationSec, so the two must agree or the Mac and GitHub disagree. */
        const sec = isSheetName(list[id].file) ? SHEET_SECONDS : mp3DurationSec(local);   // a lyric sheet (.pdf) is listed as 1 s
        if (sec === null || Math.abs(sec - list[id].durationSec) > 0.002) flag(`SONG_FILES "${id}" durationSec is ${list[id].durationSec} s but the private folder's matching copy is ${sec === null ? 'unreadable' : sec.toFixed(3) + ' s'} by its frames — checks without the folder (GitHub) use the list's number. Re-register it with node tools/song-files.mjs --add`);
        else matches++;
      }
    }
    if (missing) { warn(`1dz: ${missing} listed song file${missing === 1 ? ' is' : 's are'} not in the private folder ${dir}: the checks use the list for ${missing === 1 ? 'it' : 'them'}`); TALLY.warnings++; }
  }
  const unused = ids.filter(id => !used.has(id));
  if (unused.length) { warn(`1dz: on the SONG_FILES list but named by no track or page: ${unused.join(', ')}`); TALLY.warnings++; }
  const sw = ids.length - awaiting;
  if (bad === 0) ok(`${ids.length} song file${ids.length === 1 ? '' : 's'} on the list (pinned): ${awaiting} awaiting a switch (each matches its audio/ file byte for byte and is played by a public path; no private path names one), ${sw} switched; ${paths} private path${paths === 1 ? '' : 's'} in SNIPPET_TRACKS, ${pages} Song Journey pages and ${sheets} card lyric sheet${sheets === 1 ? '' : 's'} (a .pdf each), every one on the list; no switched file in audio/ or AUDIO_HASHES; ${folder ? `the private folder is here: ${matches} of ${sw} switched match the list` : 'no private folder on this machine: checked from the list'}`);
}

const GUITAR_NOTE_COUNT = 35;
function checkGuitarNotes() {
  head('1bj. Recorded guitar notes');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let src, files;
  try {
    src = siteSource('app.js', ROOT);
    files = loadConstObject(src, 'GUITAR_NOTE_FILES');
  } catch (e) { flag(`could not read GUITAR_NOTE_FILES from app.js: ${e.message}`); return; }
  const range = /const GUITAR_NOTE_LOW = (\d+), GUITAR_NOTE_HIGH = (\d+);/.exec(src);
  if (!range) { flag('app.js: could not find "const GUITAR_NOTE_LOW = N, GUITAR_NOTE_HIGH = N;"'); return; }
  const lo = Number(range[1]), hi = Number(range[2]);
  const NAMES = ['c', 'cs', 'd', 'ds', 'e', 'f', 'fs', 'g', 'gs', 'a', 'as', 'b'];
  for (let m = lo; m <= hi; m++) {
    if (!files[m]) flag(`GUITAR_NOTE_FILES has no file for midi ${m} — that note plays the synth on every device`);
  }
  for (const [k, path] of Object.entries(files)) {
    const m = Number(k);
    if (m < lo || m > hi) flag(`GUITAR_NOTE_FILES[${k}] is outside GUITAR_NOTE_LOW..HIGH (${lo}–${hi}) — playNote() never reaches it`);
    const want = `audio/guitar-note-${m}-${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}.mp3`;
    if (path !== want) flag(`GUITAR_NOTE_FILES[${k}] is '${path}' — a note's file is named for its own pitch, want '${want}'`);
    if (!existsSync(join(ROOT, path))) flag(`GUITAR_NOTE_FILES[${k}]: ${path} does not exist — that note falls back to the synth on every device`);
  }
  const n = Object.keys(files).length;
  if (n !== GUITAR_NOTE_COUNT) flag(`GUITAR_NOTE_FILES has ${n} notes, pinned at ${GUITAR_NOTE_COUNT} — bump GUITAR_NOTE_COUNT in the same edit if the range changed on purpose`);
  /* Both callers of the voice must stay on it: Riff Runner built its own
     synth buffer until this change, which is exactly how one corner of the
     site would quietly keep the old sound. */
  let coach = '';
  try { coach = stripJsComments(siteSource('coach.js', ROOT)); } catch { /* covered by 0 */ }
  if (/ksPluck(?:Cached|Buffer)\s*\(/.test(coach)) flag('coach.js builds its own synth buffer (ksPluckCached/ksPluckBuffer) — play notes through playNote() so they get the recorded guitar');
  const appCode = stripJsComments(src);
  const ksCalls = [...appCode.matchAll(/ksPluckCached\s*\(/g)].length;
  if (ksCalls !== 2) flag(`app.js has ${ksCalls} "ksPluckCached(" sites, want 2 — the definition and playNote()'s fallback. Any other caller gets the synth even when the recorded note is loaded`);
  if (bad === 0) ok(`${n} recorded guitar notes (pinned), midi ${lo}–${hi} with no gaps, every file present and named for its pitch; playNote() is the only way to a synth buffer`);
}

/* ════════════════════════════════════════════════════════════════════
   1bu. Every song plays at "the cure"'s loudness  (SOFT — warns only)

   Jonathan's standing rule (2026-10-25): every backing track plays at the
   same loudness as "the cure", so nobody in the room reaches for the volume
   between songs. tools/loudness.py does the levelling — one gain per song,
   worked out from its record-tempo full mix — and a new song goes through
   it before it ships (audio-and-snippets skill, "Backing tracks"). This
   catches a song that skipped that step: more than 1 LU from "the cure" on
   that same file is a warning, never a failure.

   Which file stands for each song lives in ONE place: this shells out to
   `tools/loudness.py --list-reference-files` rather than keeping a second
   copy of the rule. The measurement is the same one loudness.py makes
   (ffmpeg ebur128, integrated). No ffmpeg on PATH, or no Python, and the
   check says so in one line and moves on — usually the Windows machine.

   SPEED: the hooks run this on every commit, and a cold measurement of
   eleven tracks is ~30 s of decoding. So each result is cached in
   tools/.loudness-cache.json (gitignored), keyed by path, size and mtime: a
   warm run measures nothing and costs the Python call (~0.2 s), and a
   changed file is the only one re-measured. A cache that cannot be read or
   written just means measuring.
   ════════════════════════════════════════════════════════════════════ */
const LOUDNESS_TOLERANCE_LU = 1;
const LOUDNESS_CACHE = join(ROOT, 'tools', '.loudness-cache.json');
function measureLufs(file) {
  return new Promise(resolve => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-v', 'error', '-i', file, '-af',
      'ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.I:file=-', '-f', 'null', '-']);
    let tail = '';   // ebur128 prints the running value every 100 ms; the last one is the integrated loudness
    p.stdout.on('data', d => { tail = (tail + d).slice(-200); });
    p.on('error', () => resolve(null));
    p.on('close', code => {
      const m = /lavfi\.r128\.I=(-?[\d.]+)\s*$/.exec(tail);
      resolve(code === 0 && m ? Number(m[1]) : null);
    });
  });
}
async function checkBackingLoudness() {
  head('1bu. Every song plays at "the cure"\'s loudness (soft)');
  const runs = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', timeout: 30000 }); return !r.error && r.status === 0 ? r : null; };
  if (!runs('ffmpeg', ['-hide_banner', '-version'])) {
    warn('1bu skipped: ffmpeg is not on PATH, so backing-track loudness was not measured');
    return;
  }
  let list = null;
  // Windows: python.exe is often installed per-user but not on PATH (the bare names hit the Store stub).
  const winPy = [];
  if (process.env.LOCALAPPDATA) {
    const base = join(process.env.LOCALAPPDATA, 'Programs', 'Python');
    try { for (const d of readdirSync(base).sort().reverse()) winPy.push([join(base, d, 'python.exe')]); } catch { /* no per-user Python */ }
  }
  for (const [cmd, ...pre] of [['python3'], ['python'], ['py', '-3'], ...winPy]) {
    const r = runs(cmd, [...pre, join(ROOT, 'tools', 'loudness.py'), '--list-reference-files']);
    if (r) { try { list = JSON.parse(r.stdout); break; } catch { /* try the next name */ } }
  }
  if (!list) {
    warn('1bu skipped: no Python on PATH (or in %LOCALAPPDATA%\Programs\Python) to run tools/loudness.py (it picks each song\'s file), so backing-track loudness was not measured');
    return;
  }
  if (!list.reference) {
    warn('1bu: tools/loudness.py found no "the cure" record-tempo full mix in audio/ — nothing to measure against'); TALLY.warnings++;
    return;
  }
  let cache = {};
  try { cache = JSON.parse(readFileSync(LOUDNESS_CACHE, 'utf8')); } catch { /* none yet, or unreadable: measure */ }
  const files = [list.reference, ...Object.values(list.songs)];
  /* A private song's level file (SONG FILES) comes as an absolute path in the private folder, and only when it is
     there and matches the list; privateNotMeasured names the others (folder absent: the list has no loudness). */
  const at = f => isAbsolute(f) ? f : join(ROOT, f);
  const notMeasured = Object.keys(list.privateNotMeasured || {}).length;
  const keyOf = f => { try { const s = statSync(at(f)); return `${s.size}:${s.mtimeMs}`; } catch { return null; } };
  const lufs = {}, todo = [];
  for (const f of files) {
    const k = keyOf(f);
    if (k && cache[f] && cache[f].key === k && Number.isFinite(cache[f].lufs)) lufs[f] = cache[f].lufs;
    else todo.push(f);
  }
  const workers = Math.max(1, Math.min(todo.length, cpus().length || 1));
  let next = 0, changed = false;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < todo.length) {
      const f = todo[next++];
      const v = await measureLufs(at(f));
      if (v === null) continue;
      lufs[f] = v;
      cache[f] = { key: keyOf(f), lufs: v };
      changed = true;
    }
  }));
  if (changed) { try { writeFileSync(LOUDNESS_CACHE, JSON.stringify(cache, null, 1) + '\n'); } catch { /* read-only: measure next time */ } }
  const ref = lufs[list.reference];
  if (ref === undefined) { warn(`1bu: could not measure ${list.reference} — nothing to measure against`); TALLY.warnings++; return; }
  let off = 0;
  for (const [slug, f] of Object.entries(list.songs)) {
    if (lufs[f] === undefined) { warn(`1bu: could not measure ${f}`); TALLY.warnings++; off++; continue; }
    const d = lufs[f] - ref;
    if (Math.abs(d) > LOUDNESS_TOLERANCE_LU) {
      warn(`1bu: ${slug} plays ${Math.abs(d).toFixed(1)} LU ${d > 0 ? 'louder' : 'quieter'} than "the cure" (${f}: ${lufs[f].toFixed(1)} against ${ref.toFixed(1)} LUFS) — level it with: python3 tools/loudness.py ${slug}`);
      TALLY.warnings++; off++;
    }
  }
  const n = Object.keys(list.songs).length;
  if (off === 0) ok(`${n} songs within ±${LOUDNESS_TOLERANCE_LU} LU of "the cure" (${ref.toFixed(1)} LUFS), each on its record-tempo full mix (${todo.length} measured, ${files.length - todo.length} from the cache)${notMeasured ? `; ${notMeasured} private song${notMeasured === 1 ? '' : 's'} not measured (${Object.values(list.privateNotMeasured).join('; ')})` : ''}`);
}

/* ════════════════════════════════════════════════════════════════════
   1dx. SONG FILES — the loader (2026-11-14, app/songfiles.js): song
   recordings behind the sign-in, read from the database in pieces, checked
   against the site's own list (size and SHA-256), kept on the device in
   IndexedDB, and counted against a monthly limit (Jonathan, 2026-11-13).
   RUN by tools/song-files-sim.mjs (Node, a few seconds: a fake Firestore, a
   fake IndexedDB shared by two "tabs", a Web Locks stand-in): pieces out of
   order, a missing piece, a wrong length, one wrong byte, the rules
   refusing, offline with and without the copy, a full device, two tabs
   asking at once, the limit at and one byte over, the card's loading line,
   a stop during the load. The case count is pinned (SONG_FILES_SIM_PIN) so a
   deleted case fails here; `node tools/song-files-sim.mjs --breaks` turns
   25 broken copies of the loader red, one at a time.
   Then source pins for what a run of the loader alone cannot see, read with
   comments stripped:
     - SONG_FILES_MONTH_LIMIT is 6 GiB (6 * 1024 * 1024 * 1024) (the list's
       entries are pinned once, by 1dz's SONG_FILES_PIN, which the recipe
       moves; the sims bring their own made-up list, review B3);
     - snippetSrc() returns both paths through songFileSrc(), so a private
       path becomes the device copy and a public one comes back unchanged;
     - every place a player is about to load a file asks songFileNeedsLoad()
       first: snipToggle, snipSetTier, twinPark (app/snippets.js), pcStart,
       pcRetrack (app/cards.js), qsPlay (app/quicksongs.js, 2026-12-09);
       snipToggle, snipSetTier, pcStart, pcRetrack and qsPlay hand the wait to
       songFileWaitThen();
     - (2026-12-03) EVERY snippetSrc() call in the site scripts asks
       songFileNeedsLoad() in its own function before it sets a src, is
       twinPark's path argument, or is on SNIP_SRC_ELSEWHERE with the
       function that asks for it (the count of calls pinned);
     - snipStop(), pcStop() and qsStop() call songFileCancelWait() as their FIRST
       statement, so every stop path (stopCardAudio, stopAllDemoAudio,
       playSequence, a card leaving the screen) also cancels a song still
       loading, whatever early return is added later (review B minor 1);
     - app/activities-2.js and app/activities-list.js cancel a song still
       loading in a closing fold, step or card beside each of their stop
       lines (songFileCancelWaitIn, SONG_FILES_CLOSE_PIN of them; review B1);
     - index.html loads app/songfiles.js before app/snippets.js;
     - THE SONG JOURNEY PAGES (2026-12-03; until then nothing under tabs/
       could name a 'private:' file): every page with a play-along box loads
       ../app/songfiles.js after ../i18n.js and before journey.js; a
       'private:<id>' there only as the whole value of data-audio,
       data-audio-slow, data-audio-full or data-audio-slow-full, only for a
       SONG_FILES id without awaitingSwitch; no 'private:<id>' in any other
       file under tabs/; songFileHost() takes the page's window.SONG_FILE_HOST;
       and tabs/journey.js's player hooks: needsLoad / srcOf map every src it
       sets (3 sets, pinned), the wait goes through songFileWaitThen, and each
       stop calls the cancel (switchSrc both ways, authChange, closing the box,
       the pill, stopJourneyAudio, the auth handler, pagehide). The player is
       RUN by tools/journey-songfiles-loop.mjs (headless Chrome), not here.
   ════════════════════════════════════════════════════════════════════ */
const SONG_FILES_SIM_PIN = 186;   // 184 -> 186 (2026-12-21, site review): a speed change that loads its file keeps the section playing (pcRetrack, 2 cases). 183 -> 184 (2026-12-12, guest link round 4: a guest whose count read fails offline is 'offline', not 'clock', 1 case). 181 -> 183 (2026-12-12, guest link round 3: a guest whose count READ is refused stops with clock; a student does not, 2 cases). 177 -> 181 (2026-12-12, guest link round 2: a guest READS the month's count and honours the limit but never raises it, and its skipped count is not remembered as counted, 4 cases). 174 -> 177 (2026-12-12, the guest link: a guest neither reads nor raises the month's count, 3 cases). 170 -> 174 (2026-12-03, review A2 R2-5): a wait ended on a hidden console tab keeps its file loading (songFileStopWaitKeepLoading, 4 cases). 162 -> 170 (2026-12-03, the Song Journey pages): a page's own host, window.SONG_FILE_HOST (8 cases). 161 -> 162 (2026-11-25, review round 2 core R2-3): no progress call after a missing piece. 145 -> 161 (2026-11-25, review round 2 app R2-2, R2-5): all 16 Firestore error codes, each never 'failed' (16 cases replace R1-3's 3), and 3 device-side failures that must stay 'failed'. 143 -> 145 (2026-11-25, review round 1 core R1-6): stop reading after a failed piece, the IndexedDB handle closed. 140 -> 143 (2026-11-25, review R1-3): Firestore's own failures (resource-exhausted, deadline-exceeded, internal) are 'server', the card's line only (3 cases); 133 -> 140 (2026-11-25, the song help pop-up): a full device remembered (sfQuotaHit, 2 cases), songFilesClearDevice (4 cases), a failed wait hands its code to songLoadFailed; 121 -> 133 (2026-11-18, private chord sheets, P1): a .pdf read as bytes (songFileLoadBytes), typed by its name, one shared download, the sign-in rule, a built sheet entry, the sheet card's lines in EN + ES (12 cases); 113 -> 121 (2026-11-14, Song builder Part a2): a built song's audio entry (8 cases); -> 113 (2026-11-14, plant-a-fault gaps 33147bfb56 and 6eb5c43dc5): a blocked IndexedDB open (2 cases), the loading line announced (role="status"); 81 -> 84 (2026-11-14): a sign-out in the same tab stops handing out the loaded copy; -> 101 (review round 1): L1-L5, A2, m4-m6, B1, B4; the "ships empty" case gone (B3); -> 109 (round 2): m1, m6, the three missed plants, two cards waiting for one song
const SONG_FILES_CLOSE_PIN = 7;   // 7th: the Semester 1 fold (caOnSemester1Toggle, 2026-12-18)
/* Every snippetSrc() call (review B R1-1, 2026-12-03): Watchtower's switch to private files reached Call the chord
   (app/drills-call.js) and the console's Hear the chord change (live-changes.js), two players outside the five pinned
   sites, and both handed a raw 'private:' path to <audio>. Now a call passes 1dx only when its own top-level function
   asks songFileNeedsLoad( before it sets any src, or it is twinPark's path argument (twinPark asks, pinned), or it is
   listed here: the function that asks for it instead (`via`: [function in the same file, what it must contain, and
   what that must come before]) and why. An entry that matches no call fails, so the list cannot go stale.
   (review B2 R2-1) `callers`: every top-level function, in any site script, that may name the listed function; a
   mention anywhere else (another function, top-level code, an .html page) fails, and so does a listed caller that no
   longer names it. A listed function sets no src itself unless `setsSrc` says it does (after its caller's gate). */
const SNIP_SRC_ELSEWHERE = [
  { file: 'app/cards-loop.js', fn: 'pcLoopNext', via: [['pcBuildWaitStep', 'songFileNeedsLoad(nx.src)', 'songFileWaitThen(']],
    callers: ['pcSparePark', 'pcSpareReady', 'pcFrame'],
    why: 'returns the next speed stop\'s path: pcBuildWaitStep loads a private one before that lap plays (a spare parked on it errors and is dropped, pcAudioError)' },
  { file: 'app/echo.js', fn: 'echoStartRecord', via: [['echoStart', 'songFileNeedsLoad', 'echoStartRecord(']], callers: ['echoStart'], setsSrc: true,
    why: 'echoStart loads both of a record phrase\'s files before it calls echoStartRecord' },
  { file: 'live-changes.js', fn: 'lqCcPlan', via: [['lqTeacherOpenChanges', 'lqCcLoadFor(', '.src = plan.src'], ['lqCcLoadFor', 'songFileNeedsLoad(src)', 'songFileLoad(']],
    callers: ['lqTeacherOpenChanges'],
    why: 'returns the round\'s path in its plan: lqTeacherOpenChanges asks lqCcLoadFor first, and sets the src only when no load is needed' },
  { file: 'live-changes.js', fn: 'lqCcPickSong', via: [['lqCcLoadFor', 'songFileNeedsLoad(src)', 'songFileLoad(']], callers: ['lqCcPickerHtml'],
    why: 'hands the path to lqCcLoadFor, which only loads it (no <audio>); its one caller is the strip\'s song button (lqCcPickerHtml\'s onclick)' },
  { file: 'fingerview-ui.js', fn: 'fvLapNext', via: [['fvSparePark', 'songFileNeedsLoad(nx.src)', 'sp.src = nx.src'], ['fvPlay', 'songFileNeedsLoad(src)', 'audio.src = ']],
    callers: ['fvSparePark', 'fvLapTick'],
    why: 'returns the next round\'s path (Loop this part, Build up speed): fvSparePark asks before the spare gets it, and a round whose file is not ready starts through fvPlay, which asks (fvLapTick)' },
];
const SNIP_SRC_CALLS_PIN = 17;   // snippetSrc( calls outside its own definition (2026-12-03): cards 4, snippets 3, echo 3, live-changes 2, cards-loop 1, drills-call 1; fingerview-ui 2 (2026-12-12, fvPlay asks first; 2026-12-31, fvLapNext, SNIP_SRC_ELSEWHERE), fingerview-video 1 (2026-12-12, fvVideoSave asks first)
/* 1ev. THE LOOSE READ of a lyric sheet (2026-11-18, app/cards-sheet.js pcSheetAlign; the Lyrics view of a private
   song, card.sheetRead 'loose'). RUN by tools/sheet-align-test.mjs (Node, under a second): made-up layouts and
   made-up chord lines (no lyrics) through the real pcSheetAlign, rule by rule (R1 names folded, R2 the chord boxes
   above the first header, R3 a name written again, R4 "(Repeat to end)"), each with planted faults that must be a
   mismatch naming the place; a made-up sheet written as a real pdf (its marks and lines read by pcSheetModel); then the coded sheets (ca-54's own; the Lyrics views of ca-29, ca-30, ca-33 and ca-60), their real PDFs read through
   the vendored pdf.js and the app's own pcSheetModel: the loose read gives pcSheetMap's map exactly, and pcSheetAlign
   counts 0 names the dot never reaches (its unlit). On a coded sheet that read already lights every name, so the 0 is
   a self-test of pcSheetAlign's count (with its exact made-up cases), not a guard on the data; the private sheets,
   where a name can stay unlit, are not in the repo and are not read here (review 2026-12-13 R3-2). The case
   count is pinned (SHEET_ALIGN_PIN) so a deleted case fails here; `node tools/sheet-align-test.mjs --breaks` turns
   26 broken copies of pcSheetAlign red, one at a time. The source pin: pcSheetDraw uses pcSheetAlign only where
   card.sheetRead is 'loose', and the view switch carries sheetRead (CA_CARD_VIEW_FIELDS). */
const SHEET_ALIGN_PIN = 78;   // 2026-12-25: +1, ca-103's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-25: +1, ca-102's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-100's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-99's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-98's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-97's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-96's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-17: +1, ca-95's private lyric sheet read against tools/private-sheets.json (tools/new-playalong.mjs). 2026-12-16: +1, ca-94 (Middle of the Road) read against its private sheet. 2026-12-14 (review 2026-12-07 RP-3, 2026-12-13 Q1-5): +8, the 7 cards with a PRIVATE lyric sheet read against tools/private-sheets.json (the sheet's chord names as pcSheetRead gave them, tied to the SONG_FILES sha256; Full and Power, ok and every name lit) and their count; +1, three laps of unlit names (a count capped at two). 2026-12-13 review R3-2: +2, unlit's exact lists: the sheet's last name never lit ([3]) and two laps written out ([1,4]). 2026-12-13 review (Ella ca-39, a held chord named twice): +5, pcSheetAlign's unlit (names the dot never reaches): 3 made-up cases, exact and R2 lit in full; every coded sheet read also needs 0 unlit. 2026-12-13: +1, ca-60's Lyrics view (sheets/house-of-the-rising-sun.pdf) read too: the coded sheets are now ca-54's own and every sheets/ Lyrics view (ca-38, ca-44 and ca-45 retired into the views of ca-29, ca-30 and ca-33). 2026-12-11: +4, each coded sheet card's full-chord sheet (sheet_full) read against the card in Full chords, every name exactly its change's chord. 2026-12-07: +5, a chord held over a bar line named at one line's end and the next's start (Let It Be ca-62): 3 cases and 2 planted. 2026-12-01: -1, ca-56 deleted with its card (folded into ca-54; Jonathan: "remove the leftover activity"), not a lost case. 2026-11-30: +1, ca-56's sheet (the memory fade on ca-54's sheet). 2026-11-24: +1, ca-54's sheet (the four coded sheet cards)
function checkSheetAlign() {
  head('1ev. Lyric sheets: the loose read (pcSheetAlign) is run on made-up chord lines and on the four coded sheets');
  let bad = 0;
  const fail = m => { err('1ev: ' + m); TALLY.problems++; bad++; };
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'sheet-align-test.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /sheet-align-test: (\d+) cases, (\d+) failed \((\d+) of (\d+) sheet cards identical\)/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/sheet-align-test.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else {
    if (+m[1] !== SHEET_ALIGN_PIN || +m[2] !== 0) fail(`sheet-align-test ran ${m[1]} cases (${m[2]} failed); pinned at ${SHEET_ALIGN_PIN}. If you changed the test on purpose, re-pin SHEET_ALIGN_PIN (never lower it to hide a deleted case)`);
    if (+m[3] !== 9 || +m[4] !== 9) fail(`${m[3]} of ${m[4]} coded sheet reads are the same through the loose read (expected 9 of 9: ca-54's sheet and the Lyrics views of ca-29, ca-30 and ca-33, each in power and in full chords, and ca-60's, written in full; ca-56 deleted 2026-12-01)`);
  }
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return ''; } };
  /* The judge is pcSheetFits (2026-12-07: shared with the console's Lyric sheets check, teacher-sheets.js); pcSheetDraw
     asks it about its own card. */
  const csSrc = stripJsComments(read('app/cards-sheet.js'));
  const draw = jsFunctionBody(csSrc, 'pcSheetDraw') || '', fits = jsFunctionBody(csSrc, 'pcSheetFits') || '';
  if (!/pcSheetFits\(a\.card, L, model\)/.test(draw) || !/const loose = card\.sheetRead === 'loose';/.test(fits) || !/loose \? pcSheetAlign\(L, model\) : pcSheetMap\(L\)/.test(fits)) fail('app/cards-sheet.js: pcSheetDraw must use pcSheetAlign only where card.sheetRead is \'loose\' (every coded sheet card keeps pcSheetMap)');
  if (!/const CA_CARD_VIEW_FIELDS = \[[^\]]*'sheetRead'/.test(stripJsComments(read('app/cards-views.js')))) fail('app/cards-views.js: CA_CARD_VIEW_FIELDS must carry sheetRead, or a Lyrics view would be read one name per change');
  if (!bad) ok(`sheet-align-test: ${m[1]} cases pass (pinned ${SHEET_ALIGN_PIN}); ${m[3]} of ${m[4]} coded sheet cards identical to pcSheetMap; pcSheetDraw reads loose only on sheetRead 'loose'`);
}

/* 1fw. TEXT SHEETS (2026-12-07, app/sheet-text.js; Jonathan: "can we make it possible for me to edit the lyrics/chord
   sheets?"): a lyric sheet typed in Manage → Lyric sheets (teacher-sheets.js) is made into a pdf in memory and read by
   the card's own reader. RUN by tools/sheet-text-test.mjs (Node, the whole app and the vendored pdf.js): the ids, the
   line kinds, the pdf's offsets and lengths, the chord names read back in the text's order, the loose read's marks,
   Windows-1252 letters, chord columns, page breaks, the shrink of a wide line, pcSheetModel with and without an edit,
   signed in and out, and the length cap. The case count is pinned (SHEET_TEXT_PIN); `node tools/sheet-text-test.mjs
   --breaks` turns 15 broken copies of app/sheet-text.js red. The console page itself (the seed read off each pdf, the
   check, Save, Use the original pdf, the card drawn from an edit) is tools/sheet-edit-smoke.mjs (headless Chrome, by
   hand). Source pins: pcSheetModel asks sheetEditGet and reads an edit one column; pcSheetDraw draws the pdf when an edit
   does not fit its card; the console part is loaded. */
const SHEET_TEXT_PIN = 23;   // 2026-12-13 review R3-1: +2, the seed keeps a later page's "Hello, hello" and "Hello (hello)" (the title said again, not a running head). 2026-12-07 review R2-6: +1, Unicode line breaks and spaces; 2026-12-13 +1, a 180-letter chord line (Dec 7 item 9); 2026-12-13 +3, the console's seed keeps a later page's line that starts with the title, drops the bare running head and House of the Rising Sun's (Friday check 2026-12-12)
function checkSheetText() {
  head('1fw. Lyric sheets typed in the console: made into a pdf the card reads (sheet-text-test)');
  let bad = 0;
  const fail = m => { err('1fw: ' + m); TALLY.problems++; bad++; };
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'sheet-text-test.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /sheet-text-test: (\d+) cases, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/sheet-text-test.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== SHEET_TEXT_PIN || +m[2] !== 0) fail(`sheet-text-test ran ${m[1]} cases (${m[2]} failed); pinned at ${SHEET_TEXT_PIN}. If you changed the test on purpose, re-pin SHEET_TEXT_PIN (never lower it to hide a deleted case)`);
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return ''; } };
  const model = jsFunctionBody(stripJsComments(read('app/cards-sheet.js')), 'pcSheetModel') || '';
  if (!/sheetEditGet\(url\)/.test(model) || !/const one = ed \? true : cols === 1/.test(model) || !/sheetTextPdf\(ed\.text\)/.test(model)) fail('app/cards-sheet.js: pcSheetModel must ask sheetEditGet(url) and draw an edit from sheetTextPdf(ed.text), read one column');
  /* An edit that no longer follows its card is not drawn: the pdf is (review R1-2/R2-5; the browser proof is
     sheet-edit-smoke's "draws the pdf, dot on, when the stored edit does not follow it"). */
  const draw = jsFunctionBody(stripJsComments(read('app/cards-sheet.js')), 'pcSheetDraw') || '';
  if (!/if\(!fit\.ok && model\.edited\)\{/.test(draw) || !/model = await pcSheetModel\(a\.card\.sheet, a\.card\.sheetColumns, true\)/.test(draw) || !/fit = pcSheetFits\(a\.card, L, model\);\n  \}/.test(draw)) fail('app/cards-sheet.js: pcSheetDraw must draw the pdf (pcSheetModel(…, true)) when an edit does not fit its card, and judge that pdf again');
  if (!/'teacher-sheets\.js'/.test(read('app/boot.js'))) fail('app/boot.js: TEACHER_JS_PARTS must load teacher-sheets.js (Manage → Lyric sheets)');
  if (!bad) ok(`sheet-text-test: ${m[1]} of ${SHEET_TEXT_PIN} cases pass; pcSheetModel draws an edit from its text; the console part is loaded`);
}
function checkSongFilesLoader() {
  head('1dx. Song files: the loader is run (pieces, checks, device copy, two tabs, the monthly limit); the player hooks are pinned');
  let bad = 0;
  const fail = m => { err('1dx: ' + m); TALLY.problems++; bad++; };
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'song-files-sim.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /song-files-sim: (\d+) cases, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/song-files-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== SONG_FILES_SIM_PIN || +m[2] !== 0) fail(`song-files-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${SONG_FILES_SIM_PIN}. If you changed the simulation on purpose, re-pin SONG_FILES_SIM_PIN (never lower it to hide a deleted case)`);
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return ''; } };
  const sf = stripJsComments(read('app/songfiles.js')), sn = stripJsComments(read('app/snippets.js')), cd = stripJsComments(read('app/cards.js')), qs = stripJsComments(read('app/quicksongs.js'));
  if (!/const SONG_FILES_MONTH_LIMIT = 6 \* 1024 \* 1024 \* 1024;/.test(sf)) fail('app/songfiles.js: SONG_FILES_MONTH_LIMIT is not 6 GiB (6 * 1024 * 1024 * 1024; Jonathan, 2026-11-13). A change is his call: re-pin here with his words');
  const body = (src, name) => { const d = topLevelFunctionDecls(src).find(x => x.name === name); return d ? functionBodyAt(src, d.index) : ''; };
  const ss = body(sn, 'snippetSrc');
  if ((ss.match(/return songFileSrc\(/g) || []).length !== 2 || /return (?!songFileSrc\()/.test(ss)) fail('app/snippets.js: snippetSrc() must return BOTH its paths through songFileSrc(...) (a private path becomes the device copy; a public one is unchanged)');
  for (const [file, src, name, wait] of [['app/snippets.js', sn, 'snipToggle', true], ['app/snippets.js', sn, 'snipSetTier', true], ['app/snippets.js', sn, 'twinPark', false], ['app/cards.js', cd, 'pcStart', true], ['app/cards.js', cd, 'pcRetrack', true], ['app/quicksongs.js', qs, 'qsPlay', true]]) {
    const b = body(src, name);
    if (!b) { fail(`${file}: no ${name}()`); continue; }
    const i = b.indexOf('songFileNeedsLoad('), j = b.search(/\.src = /);
    if (i < 0) fail(`${file}: ${name}() no longer asks songFileNeedsLoad() before loading a file: a private song would load a 'private:' address and fail`);
    else if (j >= 0 && j < i) fail(`${file}: ${name}() sets an element's src before it asks songFileNeedsLoad()`);
    if (wait && !/songFileWaitThen\(/.test(b)) fail(`${file}: ${name}() no longer hands a private song to songFileWaitThen() (the loading line, then the press again)`);
  }
  /* Every snippetSrc() call, in every site script (SNIP_SRC_ELSEWHERE above). */
  const SRC_SET = /\.src\s*=(?!=)|\.setAttribute\(\s*['"]src['"]|\[\s*['"]src['"]\s*\]\s*=(?!=)|new Audio\(\s*[^)\s]/;
  const siteJs = [];
  for (const d of ['', 'app/', 'tabs/']) { try { for (const f of readdirSync(join(ROOT, d || '.'))) if (f.endsWith('.js')) siteJs.push(d + f); } catch {} }
  let snipCalls = 0, snipAsk = 0, snipTwin = 0;
  const elseUsed = new Set();
  for (const file of siteJs.sort()) {
    const s = stripJsComments(read(file));
    if (!s.includes('snippetSrc(')) continue;
    const decls = topLevelFunctionDecls(s).map(d => ({ ...d, body: functionBodyAt(s, d.index) }));
    for (const mm of s.matchAll(/\bsnippetSrc\(/g)) {
      const at = mm.index;
      if (/function\s+$/.test(s.slice(Math.max(0, at - 12), at))) continue;   // its own definition
      snipCalls++;
      const d = decls.filter(x => x.index <= at && at < x.index + x.body.length).pop();
      const where = `${file}:${s.slice(0, at).split('\n').length}`;
      if (/twinPark\(\s*[A-Za-z_.]+\s*,\s*$/.test(s.slice(Math.max(0, at - 40), at))) { snipTwin++; continue; }
      if (d) {
        const ask = d.body.indexOf('songFileNeedsLoad('), set = d.body.search(SRC_SET);
        if (ask >= 0 && (set < 0 || ask < set)) { snipAsk++; continue; }
      }
      const e = d && SNIP_SRC_ELSEWHERE.find(x => x.file === file && x.fn === d.name);
      if (!e) { fail(`${where}: ${d ? d.name + '()' : 'top-level code'} calls snippetSrc() but never asks songFileNeedsLoad() before it sets a src: a private song would reach <audio> as a 'private:' address and fail. Gate it (songFileNeedsLoad / songFileWaitThen, as pcStart does), or list it in SNIP_SRC_ELSEWHERE with the function that asks for it`); continue; }
      elseUsed.add(e);
      for (const [vfn, asks, then] of e.via) {
        const vd = decls.find(x => x.name === vfn), vb = vd ? vd.body : '';
        const ia = vb.indexOf(asks), it = then ? vb.indexOf(then) : -1;
        if (ia < 0 || (then && !(it > ia))) fail(`${where}: SNIP_SRC_ELSEWHERE says ${vfn}() asks for ${d.name}()'s path (${asks}${then ? ' before ' + then : ''}), but ${vd ? 'it no longer does' : 'there is no ' + vfn + '() in ' + file}`);
      }
    }
  }
  for (const e of SNIP_SRC_ELSEWHERE) if (!elseUsed.has(e)) fail(`SNIP_SRC_ELSEWHERE lists ${e.file} ${e.fn}(), but no snippetSrc() call there needs it: take the entry out`);
  /* Who may reach a listed function (review B2 R2-1): a second caller would skip the gate its `via` proves. */
  const sitePages = [];
  for (const d of ['', 'tabs/']) { try { for (const f of readdirSync(join(ROOT, d || '.'))) if (f.endsWith('.html')) sitePages.push(d + f); } catch {} }
  let callerRefs = 0;
  for (const e of SNIP_SRC_ELSEWHERE) {
    const word = new RegExp(`\\b${e.fn}\\b`, 'g'), seen = new Set();
    const own = stripJsComments(read(e.file)), od = topLevelFunctionDecls(own).find(x => x.name === e.fn);
    if (od && !e.setsSrc && functionBodyAt(own, od.index).search(SRC_SET) >= 0) fail(`${e.file}: ${e.fn}() is on SNIP_SRC_ELSEWHERE as a function that only returns or loads a path, but it sets a src itself: a private song would reach <audio> as a 'private:' address. Gate it, or leave the src to its caller`);
    for (const file of siteJs) {
      const s = stripJsComments(read(file));
      if (!s.includes(e.fn)) continue;
      const decls = topLevelFunctionDecls(s).map(d => ({ ...d, end: d.index + functionBodyAt(s, d.index).length }));
      for (const mm of s.matchAll(word)) {
        if (/function\s+$/.test(s.slice(Math.max(0, mm.index - 12), mm.index))) continue;   // its own definition
        const d = decls.filter(x => x.index <= mm.index && mm.index < x.end).pop();
        callerRefs++;
        if (d && e.callers.includes(d.name)) { seen.add(d.name); continue; }
        fail(`${file}:${s.slice(0, mm.index).split('\n').length}: ${d ? d.name + '()' : 'top-level code'} names ${e.fn}(), which is on SNIP_SRC_ELSEWHERE only through ${e.callers.join(', ')} (the gate is proved for those): a new caller can hand a 'private:' path to <audio>. Gate it as they do, then add it to that entry's callers`);
      }
    }
    for (const page of sitePages) {
      const n = (read(page).match(word) || []).length;
      if (n) fail(`${page} names ${e.fn}() ${n} time(s): it is on SNIP_SRC_ELSEWHERE only through ${e.callers.join(', ')} (the gate is proved for those)`);
    }
    for (const c of e.callers) if (!seen.has(c)) fail(`SNIP_SRC_ELSEWHERE lists ${c}() as a caller of ${e.fn}(), but it no longer names it: take it out of callers`);
  }
  if (snipCalls !== SNIP_SRC_CALLS_PIN) fail(`read ${snipCalls} snippetSrc() calls in ${siteJs.length} site scripts; pinned at ${SNIP_SRC_CALLS_PIN}. A new call is checked above; then re-pin (never lower it to hide one this check stopped reading)`);
  for (const [file, src, name] of [['app/snippets.js', sn, 'snipStop'], ['app/cards.js', cd, 'pcStop'], ['app/quicksongs.js', qs, 'qsStop']]) {
    const b = body(src, name);
    const first = (b.slice(b.indexOf('{') + 1).trim().match(/^[^;]*;/) || [''])[0];
    if (first !== 'songFileCancelWait();') fail(`${file}: ${name}()'s first statement must be songFileCancelWait(); (found ${JSON.stringify(first.slice(0, 60))}), so every stop also cancels a song still loading`);
  }
  const ac = stripJsComments(read('app/activities-2.js')) + stripJsComments(read('app/activities-list.js'));
  const nClose = (ac.match(/songFileCancelWaitIn\(/g) || []).length;
  if (nClose !== SONG_FILES_CLOSE_PIN) fail(`app/activities-2.js and app/activities-list.js call songFileCancelWaitIn() ${nClose} times; pinned at ${SONG_FILES_CLOSE_PIN} (one beside each fold / step / card close that stops a song). A new close path needs one too: then re-pin`);
  /* THE SONG JOURNEY PAGES (2026-12-03; tabs/journey.js ensurePlayer, PRIVATE SONG FILES). Every page with a
     play-along box loads ../app/songfiles.js after ../i18n.js and before journey.js (so a song switched later needs
     no page edit). A 'private:' on a page is allowed ONLY as the whole value of data-audio, data-audio-slow,
     data-audio-full or data-audio-slow-full, only for an id on SONG_FILES WITHOUT awaitingSwitch; any other
     'private:' in a page (another attribute, the metronome files, text), and any 'private:<id>' in another file
     under tabs/ (journey.js, a stylesheet), fails. */
  let list = {};
  try { list = readSongFiles(ROOT); } catch (e) { fail('the SONG_FILES list cannot be read: ' + e.message); }
  const JP_ATTRS = ['audio', 'audio-slow', 'audio-full', 'audio-slow-full'];
  let jpPages = 0, jpPrivate = 0;
  const tabFiles = [];
  const walkTabs = d => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) walkTabs(p); else tabFiles.push(p); } };
  try { walkTabs('tabs'); } catch {}
  for (const page of tabFiles.sort()) {
    const src = read(page);
    if (!page.endsWith('.html')) {
      const hit = /private:[A-Za-z0-9]/.exec(stripJsComments(src)) || /private:[A-Za-z0-9]/.exec(src);
      if (hit) fail(`${page} names a private song file (${JSON.stringify(src.slice(hit.index, hit.index + 40))}): a page names its song only in its play-along box's data-audio* attributes`);
      continue;
    }
    if (!playalongBoxTag(src)) { if (/private:/.test(src)) fail(`${page} names a 'private:' file but has no play-along box`); continue; }
    jpPages++;
    const live = src.replace(/<!--[\s\S]*?-->/g, '');   // a tag inside an HTML comment loads nothing (review B R1-4)
    const iI = live.indexOf('<script src="../i18n.js"></script>'), iS = live.indexOf('<script src="../app/songfiles.js"></script>'), iJ = live.indexOf('<script src="journey.js"></script>');
    const loads = iI >= 0 && iS > iI && iJ > iS;
    if (!loads) fail(`${page} must load <script src="../app/songfiles.js"></script> after ../i18n.js and before journey.js (the private song loader the play-along player uses)`);
    let allowed = 0;
    for (const mm of src.matchAll(/\bdata-([a-z-]+)\s*=\s*(?:"private:([^"]*)"|'private:([^']*)'|private:([^\s"'=<>`]+))/gi)) {
      const attr = mm[1].toLowerCase();
      if (!JP_ATTRS.includes(attr)) continue;
      allowed++; jpPrivate++;
      const id = mm[2] ?? mm[3] ?? mm[4], e = Object.prototype.hasOwnProperty.call(list, id) ? list[id] : null;
      if (!e) fail(`${page} data-${attr} is "private:${id}", but "${id}" is not on the SONG_FILES list`);
      else if (isAwaiting(e)) fail(`${page} data-${attr} is "private:${id}", but "${id}" is still awaitingSwitch on the SONG_FILES list (switch it with node tools/song-files.mjs --switch ${id} in the same commit)`);
      if (!loads) fail(`${page} data-${attr} is private, but the page does not load ../app/songfiles.js before journey.js: the song could never play`);
    }
    const all = (src.match(/private:/g) || []).length;
    if (all !== allowed) fail(`${page} has ${all - allowed} 'private:' outside data-audio / data-audio-slow / data-audio-full / data-audio-slow-full (the only four attributes the Journey player reads a private song from)`);
  }
  if (!jpPages) fail('read no Song Journey page with a play-along box under tabs/ — this check went blind');
  /* The Journey player's hooks, read from tabs/journey.js with comments stripped (the player itself is RUN by
     tools/journey-songfiles-loop.mjs, headless Chrome, not here): */
  /* stripJsComments stops stripping in journey.js after a regex literal that holds a quote (wsEsc's /"/g), so a
     whole-line // comment is dropped here too: the auth handler's pin crosses some. */
  const jr = stripJsComments(read('tabs/journey.js')).replace(/^[ \t]*\/\/[^\n]*$/gm, '');
  const jb = name => { const d = topLevelFunctionDecls(jr).find(x => x.name === name); return d ? functionBodyAt(jr, d.index) : ''; };
  const ep = jb('ensurePlayer');
  if (!ep) fail('tabs/journey.js: no ensurePlayer()');
  else {
    /* a private path never goes in the element: every src it sets is mapped (srcOf: songFileSrc) and asked first */
    if (!/var needsLoad = function\(p\)\{ return jpIsPrivate\(p\) && \(!canLoad \|\| songFileNeedsLoad\(p\)\); \};/.test(ep)) fail('tabs/journey.js ensurePlayer: needsLoad(p) must be `jpIsPrivate(p) && (!canLoad || songFileNeedsLoad(p))`');
    if (!/var srcOf = function\(p\)\{ return jpIsPrivate\(p\) \? songFileSrc\(p\) : p; \};/.test(ep)) fail('tabs/journey.js ensurePlayer: srcOf(p) must map a private path through songFileSrc()');
    const sets = [...ep.matchAll(/\ba\.src = ([^;]+);/g)].map(x => x[1]);
    const okSets = ['srcOf(p)', 'srcOf(currentSrc())', 's'];
    /* any other way to give the element a src (review B R1-5): a.src= without the spaces, a['src'] =, setAttribute('src', …) */
    const anySet = (ep.match(/\ba\.src\s*=(?!=)|\ba\[\s*['"`]src['"`]\s*\]\s*=(?!=)|\.setAttribute\(\s*['"`]src['"`]/g) || []).length;
    if (anySet !== sets.length) fail(`tabs/journey.js ensurePlayer gives an element a src ${anySet - sets.length} other way(s) than \`a.src = …;\` (a['src'] =, setAttribute('src', …), a.src= ): only the 3 pinned sets may, each after needsLoad()`);
    if (sets.length !== 3 || sets.some(v => !okSets.includes(v))) fail(`tabs/journey.js ensurePlayer sets a.src ${sets.length} times (${sets.join(' | ')}); pinned 3: srcOf(p) in switchSrc, srcOf(currentSrc()) at build, s in setSrcFor, each after needsLoad() — never a raw path`);
    if (!/if\(!needsLoad\(currentSrc\(\)\)\) a\.src = srcOf\(currentSrc\(\)\);/.test(ep)) fail('tabs/journey.js ensurePlayer: the first src is set only when needsLoad() says the file is here');
    if (!/if\(p === null \|\| needsLoad\(p\)\)\{/.test(ep)) fail('tabs/journey.js setSrcFor() must ask needsLoad() before it sets a src');
    if (!/songFileWaitThen\(host, p, function\(\)\{/.test(ep)) fail('tabs/journey.js playWanted() no longer hands a private song to songFileWaitThen() (the loading line, then the press again)');
    /* the stop paths each cancel the wait: switchSrc both ways, authChange, and the handle's cancel itself */
    const sw = (/var switchSrc = function\(rescale\)\{([\s\S]*?)\n  \};/.exec(ep) || ['', ''])[1];
    /* review R1-1 (2026-12-03): ONE cancel(), after "was playing" is read and before the new pending switch is made
       (cancel() clears a pending switch's play, so after it would lose the play; before the read, a playing song
       would read as stopped), on both paths, so two loads never race to start. */
    const swC = (sw.match(/\bcancel\(\);/g) || []).length, iW = sw.indexOf('var wasPlaying ='), iC = sw.search(/\bcancel\(\);/), iP = sw.indexOf('pendingSwitch = makeResume(');
    if (swC !== 1 || !(iW >= 0 && iW < iC && iC < iP)) fail(`tabs/journey.js switchSrc() must call cancel() once (found ${swC}), after \`var wasPlaying =\` and before \`pendingSwitch = makeResume(\`, so the old wait ends on both paths and two loads never race to start`);
    if (!/var cancel = function\(\)\{\s*if\(pendingSwitch\) pendingSwitch\.play = false;/.test(ep)) fail('tabs/journey.js cancel() must open with `if(pendingSwitch) pendingSwitch.play = false;`: a stop takes back a pending Slow / Guitar switch\'s play (review R1-1)');
    if (!/var authChange = function\(signedOut\)\{\s*cancel\(\);/.test(ep)) fail('tabs/journey.js authChange() must open with cancel(): a sign-in change stops a song still loading');
    if (!/if\(waitHost && canLoad && songFileWaitingFor\(waitHost\)\) songFileCancelWait\(\);/.test(ep)) fail('tabs/journey.js cancel() no longer calls songFileCancelWait() for its own wait');
    if (!/jpPlayer = \{ play: playWanted, busy: busy, cancel: cancel, authChange: authChange, authSettled: onAuthSettled \};/.test(ep)) fail('tabs/journey.js ensurePlayer no longer hands out jpPlayer { play, busy, cancel, authChange, authSettled }');
  }
  const tp = jb('togglePlayalong'), tf = jb('toggleTrackFab'), sj = jb('stopJourneyAudio'), sa = jb('jpSongAuth');
  if (!/if\(jpPlayer && !opening\) jpPlayer\.cancel\(\);/.test(tp)) fail('tabs/journey.js togglePlayalong(): closing the box must call jpPlayer.cancel()');
  if (!/if\(jpPlayer\.busy\(\)\)\{ jpPlayer\.cancel\(\); return; \}/.test(tf)) fail('tabs/journey.js toggleTrackFab(): a press while a song loads must call jpPlayer.cancel()');
  if ((sj.slice(sj.indexOf('{') + 1).trim().match(/^[^;]*;/) || [''])[0] !== 'if(jpPlayer) jpPlayer.cancel();') fail('tabs/journey.js stopJourneyAudio()\'s first statement must be `if(jpPlayer) jpPlayer.cancel();` (the tuner stops a song still loading)');
  if (!/if\(jpPlayer\) jpPlayer\.authChange\(!user\);/.test(sa)) fail('tabs/journey.js jpSongAuth() must call jpPlayer.authChange(!user)');
  if (!/firebase\.auth\(\)\.onAuthStateChanged\(function\(user\)\{\s*loadGen\+\+;\s*jpSongAuth\(user\);/.test(jr)) fail('tabs/journey.js: the auth handler must call jpSongAuth(user) right after loadGen++ (a sign-in change cancels a song still loading)');
  if (!/window\.addEventListener\('pagehide', function\(\)\{ if\(jpPlayer\) jpPlayer\.cancel\(\); \}\);/.test(jr)) fail('tabs/journey.js: pagehide must call jpPlayer.cancel()');
  if (!/return \(cur && cur\.uid === fbUser\.uid\) \? cur : null;/.test(jr) || !/window\.SONG_FILE_HOST = \{/.test(jr)) fail('tabs/journey.js: window.SONG_FILE_HOST.user() must hand songfiles.js the signed-in student only while this page\'s Firestore handle is theirs (cur.uid === fbUser.uid)');
  if (!/const h = typeof window !== 'undefined' && window\.SONG_FILE_HOST;\s*if\(h\) return \{ user: h\.user\(\) \|\| null, db: \(\) => h\.db\(\) \};/.test(sf)) fail('app/songfiles.js songFileHost() no longer takes a page\'s own window.SONG_FILE_HOST (the Song Journey pages)');
  const html = read('index.html'), a = html.indexOf('src="app/songfiles.js"'), b2 = html.indexOf('src="app/snippets.js"');
  if (a < 0 || b2 < 0 || a > b2) fail('index.html must load app/songfiles.js before app/snippets.js');
  if (!bad) ok(`song-files-sim: ${m[1]} cases pass (pinned ${SONG_FILES_SIM_PIN}); the limit is 6 GiB; snippetSrc maps both paths; 6 player sites ask songFileNeedsLoad() first; ${snipCalls} snippetSrc() calls (pinned): ${snipAsk} ask in their own function, ${snipTwin} through twinPark, ${elseUsed.size} listed with the function that asks (their ${callerRefs} mentions all from their listed callers); snipStop, pcStop and qsStop open with songFileCancelWait(); ${nClose} close paths cancel a waiting song (pinned); songfiles.js loads before snippets.js; ${jpPages} Song Journey pages load songfiles.js before journey.js, ${jpPrivate} private data-audio* path${jpPrivate === 1 ? '' : 's'} (switched ids only, nothing private elsewhere under tabs/); the Journey player's src, wait and 7 stop hooks pinned`);
}

/* ════════════════════════════════════════════════════════════════════
   1dy. SONG FILES IN THE CONSOLE (2026-11-14) — Manage → "Song files"
   (teacher-songfiles.js), the only writer of the songFiles store. RUN by
   tools/song-files-console-sim.mjs (Node, under a second: the whole console
   script and app/songfiles.js in a vm, a stub Firestore that checks every
   write against firestore.rules' "SONG FILES" block, written out again in the
   sim): renderTeacherManage draws the slot and mounts the section; a made-up
   2,000,123-byte file on the list uploads as exactly 3 pieces with the right
   bytes, the head written 'uploading' first and 'ready' last, stale pieces
   3..5 of an earlier longer upload deleted, the other song untouched; a file
   not on the list, one over 36,000,000 bytes (not even read) and one whose
   length cannot be read write nothing; one upload at a time; Verify reads the
   song back, fails on a flipped byte and a missing piece, counts the month
   once, and the month's limit refuses it without a read; Delete asks one
   OK / Cancel pop-up and deletes only that song's docs; leaving Manage mid-upload
   stops the writes (the head stays 'uploading'); a stale read never paints;
   every store value escaped, no inline handler. Its count of cases is pinned
   so deleting one to get green fails here. `--breaks` plants faults in
   teacher-songfiles.js and teacher-builtsongs.js (each must turn a case red);
   not run here. Since 2026-11-14 it also runs Manage → Built songs' Import
   (teacher-builtsongs.js) against the rules' BUILT SONGS shape.
   ════════════════════════════════════════════════════════════════════ */
const SONG_FILES_CONSOLE_SIM_PIN = 173;   // 170 -> 173 (2026-12-13, review R4-8): two refused lengths that read the same as m:ss show their tenths (the stored audio and an .mp3), lengths that read apart show m:ss alone. 168 -> 170 (2026-12-13, Dec 7 item 18): a song file alone whose audio length is not the stored audio's is refused; within 0.5 s it imports. 166 -> 168 (2026-12-12, Friday check R1-3): "Find a song" keeps its focus and caret through a Verify's repaints, and never takes the focus unasked. 165 -> 166 (2026-12-12, Friday check R1-2): a stray copy of a listed song gets its own "Not on the list" group. 158 -> 165 (2026-12-10): NAMES AND GROUPS, 7 cases (each file under its song in plain words, the order inside a song, an unnamed id's own group, the title sort kept in this browser, Find a song, nothing written, a built song's group line escaped). 149 -> 158 (2026-12-07): DOWNLOAD, 9 cases (offered on a ready row only, saves the whole file under its name, counts the month, a damaged copy and the limit save nothing, a stray pdf under a bad name, no write outside the rules). 144 -> 149 (2026-12-07): one file when one is needed: a song file alone turns Import on, imports with its audio and sheet stored, is refused without its audio stored; Song files uploads a listed .pdf (length 1) and its drop takes .mp3 and .pdf. 130 -> 144 (2026-12-03): REMEMBERED CHECKS, 14 cases (Verify new / Re-check all, a pass kept in this browser across a reload, a new upload elsewhere, a failed Verify, an upload here and Delete forget it, junk or blocked storage). 131 -> 130 (2026-12-01): Delete is an OK / Cancel pop-up, no typed id; the wrong-id and Cancel cases became one. 125 -> 131 (2026-11-30): Built songs one drop box (6). 115 -> 125 (2026-11-18, lyrics sheets P4): Import's optional .pdf (2), its refusals (4), Song files' sheet row and Delete refusal (2), the Lyrics column (2); 109 -> 115 (2026-11-17, private song audio step 2a): AWAITING SWITCH, 6 cases (an awaiting upload accepted, a file not on the list refused, Verify all over a mix); 88 -> 109 (W21, 2026-11-17): many files at once and the drop zone (21 cases); 57 -> 84 (2026-11-14, Song builder Part a2): Manage → Built songs' Import (27 cases); -> 88 (review round 1: before the rules are published, Delete as on main and Import refused; an Import during Delete's check); 52 -> 57 (review round 1, 2026-11-14): the paste-2 line, a Verify text escaped, a read during a write, a re-upload asked first (2)
function checkSongFilesConsole() {
  head('1dy. Song files in the console: upload, verify, delete and the escaping are run against the rules\' shape');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'song-files-console-sim.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /song-files-console-sim: (\d+) cases, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    err('1dy: tools/song-files-console-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : '')); TALLY.problems++;
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|could not|would not|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  if (+m[1] !== SONG_FILES_CONSOLE_SIM_PIN || +m[2] !== 0) { err(`1dy: song-files-console-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${SONG_FILES_CONSOLE_SIM_PIN} — if you changed the simulation on purpose, re-pin SONG_FILES_CONSOLE_SIM_PIN (never lower it to hide a deleted case)`); TALLY.problems++; return; }
  ok(`song-files-console-sim: ${m[1]} cases pass (pinned ${SONG_FILES_CONSOLE_SIM_PIN}): upload in 3 pieces (uploading → ready, stale pieces removed), refusals write nothing, Verify / Download / the month's limit / Delete, leaving Manage stops the upload, every write in the rules' shape, store values escaped`);

  /* The page's names (2026-12-10): every song on SONG_FILES should have its "Artist – Song title" in TEACHER_SF_SONGS
     (teacher-songfiles.js), or Manage → Song files shows its id's words instead. A WARNING only: a new song's entry
     never fails the push; add the song's line to the table. */
  try {
    const sf = readFileSync(join(ROOT, 'teacher-songfiles.js'), 'utf8');
    const tbl = /const TEACHER_SF_SONGS = \{([\s\S]*?)\n\};/.exec(sf), kindRe = /const TEACHER_SF_KIND_RE = (\/.+\/);\n/.exec(sf);
    if (!tbl || !kindRe) { err('1dy: teacher-songfiles.js has no TEACHER_SF_SONGS table or TEACHER_SF_KIND_RE (the Song files page\'s names)'); TALLY.problems++; return; }
    const named = new Set([...tbl[1].matchAll(/^\s*'([a-z0-9-]+)':/gm)].map(x => x[1]));
    const re = vm.runInNewContext(kindRe[1]);
    const ids = Object.keys(readSongFiles(ROOT));
    const missing = [...new Set(ids.map(id => { const k = re.exec(id); return k ? k[1] : id; }).filter(b => !named.has(b)))];
    if (missing.length) warn(`1dy: ${missing.length} song${missing.length === 1 ? '' : 's'} on SONG_FILES with no name on Manage → Song files (add "'<slug>': ['Artist', 'Song title']," to TEACHER_SF_SONGS in teacher-songfiles.js): ${missing.join(', ')}`);
    else ok(`Song files page: all ${ids.length} SONG_FILES ids are named (${named.size} songs in TEACHER_SF_SONGS)`);
  } catch (e) { err('1dy: could not read the Song files page\'s names: ' + e.message); TALLY.problems++; }
}

/* ════════════════════════════════════════════════════════════════════
   1en. THE SONG BUILDER (2026-11-15, Song builder Part b) — the console's
   Song builder view (teacher-sb-core.js, teacher-sb-beat.js) and its sound
   code (teacher-sb-dsp.js). Two tools, each RUN and its case count pinned so
   deleting a case to get green fails here:
   - tools/sb-dsp-test.mjs (quick mode, Node only, about 45 s, generated
     signals): loudness, peaks and the limiter, the codec delay, pitch and the
     10-cent block, taps, the beat grid (4 click tracks, a soft intro, taps 4%
     slow or 5% fast, and since 2026-11-15 a strummed record that drifts: the
     beat track, the pins, a pickup, "send to Claude" over SB_PINS_MAX pins).
     Its `--break=<name>` faults each turn it red; not run
     here. Its result is kept in tools/.sb-dsp-cache.json (gitignored), keyed by
     the SHA-256 of teacher-sb-dsp.js, the test and vendor/lamejs/lame.min.js:
     an unchanged trio with a passing run on file is not run again (the Stop
     hook runs this file every turn). A fresh checkout (GitHub) always runs it.
   - tools/song-builder-sim.mjs (Node, about 4 s): the whole console script
     against a stub Firestore that checks every write against the rules: drafts
     saved and resumed, refused uploads write nothing, the levelled copy stored
     before the draft names it, a damaged copy loaded once, Delete draft, every
     write on the builder's own paths.
     Since Part c (2026-11-16, teacher-sb-chart.js): the chart reader on
     made-up charts (each accepted format, each refusal, the folds), the 39
     chord shapes, every accepted chart as a song builtSongCheck passes and the
     real card renders (tools/sim-app-page.mjs), the grid's edits, and the Chart
     and Level flow.
   - Quick songs stage 3 (2026-12-10, teacher-quicksong-listen.js: the quick
     song page places the chords in time by listening to its recording):
     tools/quick-song-listen-sim.mjs (Node, about 5 s, synthesized chord
     recordings: the chord names' notes, a right chart placed within 0.5 s,
     uneven lengths, a silent lead-in, repeats, wrong charts refused by the
     confidence, too short, silence, the job run in pieces, the three rates,
     stereo); its `--breaks` (not run here) plants faults. And EXECUTED (the
     part run in a bare vm): the switch "Mark the chords as the song plays" is
     on by default (TQS_MARK_DEFAULT), and the confidence gate TQL_MIN_CONF is
     the measured 0.33 (review 3, R3-5: no synthesized case sits near it). The
     page's side is in quick-song-console-sim (block 15).
   - The AUTO PRACTICE CARD's engine (2026-12-11, stage A,
     teacher-quicksong-card.js: the builder's draft made from a recording and
     a pasted chart with no taps): tools/quick-song-card-sim.mjs (Node, about
     15 s; skipped while its inputs are unchanged since a passing run, as
     sb-dsp-test is): 4/4, 3/4 and 6/8 at three tempos each behind a quiet
     intro, the meter and tempo (or 'tap' asked where two tempos fit), bar 1
     and every bar line within 30 ms, every bar's chord, the builder's
     sbSongWhy clean; a pickup, a slowing record, a file cut mid-bar at either
     end, a wrong chart and a chart in shorthand ('chart' asked), silence. Its
     `--breaks` (not run here) plants 16 faults, each caught. The measured side
     on the site's own records is tools/quick-song-card-report.mjs (a report).
   ════════════════════════════════════════════════════════════════════ */
const QUICK_SONG_LISTEN_SIM_PIN = 47;    // 40 -> 47 (2026-12-10, Jonathan: "it is forcing me to put a chord chart", none removed): the free guess (tqlGuess) gets three known progressions back, silence none, chords hold, a blip goes; the guess written over the words and alone, read back by the sheet's rules (7). 40 (2026-12-10, stage 3 review 7, the lead's decision, count unchanged, no case removed): a line of chord names drawn as words, and tab, never refuses the times, so the form case (6 such lines found) became the drawn case (34 such charts and 14 others, none found, the first such line named for the page's note) and the asWords case became the case of 4 parts with nothing chord-like, still found; the part case lost its tab intro and its "Guitar Solo" / "Solo de guitarra" headings stand over nothing (tab now writes a part), and gained 2 charts with a footer under the last chord line (R7-2); the pieces case also counts every FFT frame as work (R7-5). 40 (2026-12-10, stage 3 review 5, count unchanged, none removed): the form case now finds only chords between bars, dashes or slashes and keeps 8 labelled / N.C. lines quiet (R5-1); 6 more headings found in the part case, 2 more written charts (R5-2); 3 written charts for "NC", a held chord, an N.C. bridge (R5-3); the pieces case measured in WORK (samples and FFT frames at a slow computer's cost), the wall clock printed only, so a busy computer cannot fail it. 36 -> 40 (2026-12-10, stage 3 review 4, none removed): 61 written charts with short sung part-name lines, N.C., a cappella, [oh yeah], [Capo 2] under [Intro] not found (R4-1, 1); 12 with credits, footers, a held chord, a title "Twice" not found (R4-2, 1); 7 parts written as words told apart from 3 empty or words-only parts (R4-3, 1); 6 lines of chords read as words found, 4 written charts not (R4-4, 1; its ad lib and % marks join the mark case). 22 -> 36 (2026-12-10, stage 3 review 3, none removed): shorthand charts found with their line and 18 written-out charts not (R3-1, 5), the page's features job in pieces of at most 20 ms (R3-2, 1; in work since review 5), the page's times strictly increasing inside the recording or none (N1, 5), how close: mean error and bias, the first chord at 0, half-second chords placed (R3-5, 3). 2026-12-10, quick songs stage 3 (teacher-quicksong-listen.js): 2 chord names (28 named, 2,000 made up), 3 a right chart (even, the rules, the same twice), 1 uneven, 1 a silent lead-in, 2 repeats, 4 wrong charts (another key, shuffled, one chord, the right key's other song), 1 a chart missing its intro, 3 too short / silence / no chords, 4 the job in pieces, three rates, stereo, the default
const QUICK_SONG_CARD_SIM_PIN = 114;   // 106 -> 114 (2026-12-13, Friday check 2026-12-12, none removed): a chart of power chords only (E5 A5, 7 song cases) gets Full only, no Full / Power switch that changes nothing (1). 101 -> 106 (2026-12-12, Friday check R1-1/R1-4/R1-6, none removed): a chord line the builder cannot read, refused (Ddim) or taken as words ("Em Cdim"), asks 'chart' naming its line (2); the chords before the first header an Intro, a chart with no header one Verse (2); a lyric joined at the trimmed end within BS_MAX_LYRIC (1). 101: 2026-12-11, the auto practice card stage A (teacher-quicksong-card.js): 9 meter/tempo songs (66: 7 to 9 cases each: meter, tempo or 'tap' asked and answered, bar 1, every bar line, every chord, the builder's sbSongWhy, sections), the draft's level, shape and song (3), a pickup (7), a record slowing 3% (7), a file starting a fifth of a beat and one 15 ms into bar 1 (2 each), one ending mid-bar (3), a wrong chart and one in shorthand asking 'chart', an untaught chord kept (3), silence (1), tqcBarString (7)
const QUICK_SONG_WAITS = { publish: 30000, read: 90000 };  // 2026-12-10, stage 3 review 4 (R4-5): TQS_WAITS, how long Publish waits for the chords and the stored copy may take to be read back (ms); the console sim shortens them on purpose, so only this pin sees them
const QUICK_SONG_MARK_DEFAULT = true;    // 2026-12-10, Jonathan: "let's auto place chords too": the switch starts on
const QUICK_SONG_GUESS_PEN = 0.7;        // 2026-12-10, Jonathan: "it is forcing me to put a chord chart": TQL_GUESS_PEN, what changing chord costs in the free guess, measured on the public tracks by tools/quick-song-listen-report.mjs --guess (0.3 to 2 tried: 0.7 the most bars right, 712 of 909)
const QUICK_SONG_MIN_CONF = 0.33;        // 2026-12-10, stage 3 review 3 (R3-5): TQL_MIN_CONF, the confidence under which no times are kept, measured on the public tracks by tools/quick-song-listen-report.mjs: other songs' charts at most 0.262, right charts at least 0.419, charts missing their intro, a repeat or the last fifth 0.355 up; the synthesized cases cannot see it move
const QUICK_SONG_CONSOLE_SIM_PIN = 262;  // 258 -> 262 (2026-12-12, Jonathan: a chord sheet whose draft was saved in the 7 steps opens in the steps; 3 cases and the new world's over-all check, none removed). 257 -> 258 (2026-12-12, Friday check R1-8, none removed): a Moises pdf whose "Key:" line is past its first three lines keeps its title and key, and the line says only that the footer was left out. 256 -> 257 (2026-12-12, Friday check R1-3, none removed): the chords placed while Publish's writes run leave the page with changes and Publish on (the clean mark is what was written). 251 -> 256 (2026-12-12, Friday check R1-2, none removed): block 18, Fix by hand on a song published as a chord sheet: the steps open at once, left without a save the page holds Fix by hand's draft, Publish then writes the card and replaces it, Fix by hand works again (4), and the world's rules check (1). 218 -> 251 (2026-12-11, auto practice card stage B, none removed; 5 case names and 4 expected texts follow the page's new wording: New song, + Another song, Leave this song?, the song is being saved; R2-11 allows the one delete of the card's draft): block 18 (tools/quick-song-card-cases.mjs), 33: the Practice card switch shown and off by default, worked out once with one summary line, the card preview of the exact doc, Publish (upload, then builtSongs + list + songDrafts in one transaction; the draft with auto), an edit, a text-only edit, card -> sheet (draft deleted), sheet -> card, reopened with the stored beat reused and worked out again on a change, 'tap' (TAP starts the record, eight taps answer), 'meter' (three buttons), 'chart' (published as a sheet), a slowing end's one "Check bars 14-17 by ear" line and Listen there, Fix by hand on a new song and on the published card, a save in the steps keeps the song in the steps, the rules' shapes per store. 181 -> 218 (2026-12-10, Jonathan's three asks, none removed; block 16's 3 exact-text cases rewritten: the words heard into a box with no chord line now get the chords guessed over them): block 17 (tools/quick-song-drop-guess-cases.mjs), 37: files dropped on the page (11: capture phase, taken once, the outline, text drags left alone, a pdf, an mp3, both in order, other files named, busy), cuss words masked (3 tables: 53 hits, 6 punctuation lines, 50 words never masked), the words heard masked and the chords guessed over them, placed and published (8), "Guess the chords by listening" (13: shown only without a chord line, an empty box filled, placed, published, the question's three answers, asked again, drawn again while typing, escaped), each block's write shapes. 179 -> 181 (2026-12-10, a Moises pdf, none removed): its part names made [Verse] / [Chorus] headers and its title, key and footer lines left out, said on the line (1); another pdf's "Coro 2:" made a header, its title kept (1). 178 -> 179 (2026-12-10, review 6 R6-8, none removed): the question quotes a pasted "<img …>" first line escaped. 175 -> 178 (2026-12-10, review 6 R6-10, none removed): the words tab reloaded or gone quiet while it works is said (a second answer from the same load is not). 172 -> 175 (2026-12-10, review 6 R6-4, none removed): the question over a box typed in while it shows is asked again with the new count, never acted on (3). 170 -> 172 (2026-12-10, review 6 R6-2, none removed): the lines the words tab left out listed under the result (escaped, timed, with why; also when no words were heard), and a list that is not clean read bounded. 132 (2026-12-10, stage 3 review 7, the lead's decision: a line of chord names drawn as words never refuses the times): the 2 lines for a part written as words and a line of chords read as words removed (no longer reachable), 2 added: an intro as bars placed with the switch on and one note naming its line; the note only beside times (not with the switch off, not beside a finding). 132 -> 170 (2026-12-10, stage 4, none removed): block 16 the words by listening (tools/quick-song-lyrics-cases.mjs), 38: the block only with a recording, the language choice and its default, the tab opened and handed the recording (this job's id, the bytes transferred), the words into an empty box, the question over text (In place of, Under them, Nowhere), refused or mismatched words, Cancel, another mp3, the recording removed, leaving, a blocked pop-up, a silent tab, a closed tab, a stored-only recording read once, its failed read, nothing written. 130 -> 132 (2026-12-10, stage 3 review 4, none removed): the line for a part whose chords are written as words (R4-3, 1) and for a line of chords read as words (R4-4, 1). 114 -> 130 (2026-12-10, stage 3 review 3, none removed): a chart that says it skips chords gets no times, the line names it, Publish writes a still sheet, written out it is placed (R3-1, 4); Publish's wait: the switch off, the time limit and the later Publish, an mp3 or a pdf started, the stored copy's read bounded (R3-3, 6); leaving stops a features job, a stored read, Publish's wait, and coming back places again (R3-4, 4); a stated length shorter than the sound, and one with no room (N1, 2); the ok line rewritten (R3-1(c), same count). 92 -> 114 (2026-12-10, quick songs stage 3): block 4's "times removed" line replaced by the stored-only read (1 rewritten, 1 added); M8 rewritten (the old times never carried; same count); block 15 the chords placed by listening, 21 added (worked out after levelling, the preview marks, words keep, chord names re-placed after typing stops, Publish carries them and waits, the switch off and on, a poor match, a new recording, the stored copy read once, a failed read and its retry, escaping, a published song without times, leaving, stage 2's line gone). 57 -> 92 (2026-12-09, stage 2 review 2): 6 removed with Unpublish (the feature is gone, R2-11; no check loosened), 41 added: R2-1 3, R2-2 2, R2-3 and M10 3, R2-4 1, R2-10 2, R2-11 and R2-8 10, R2-9 1, R2-5 sign-out 4, R2-6 the update reload 2, R2-7 mutations M2 M5 M18 M30 M8 M35 M37 M28 M13 M25 13. 2026-12-09, quick songs stage 2 (teacher-quicksong.js): 19 publish / edit / recording / Unpublish / Delete, 12 a second song, refusals, escaping, leaving, a request, 6 faults, 9 times and the reserved id, 4 pdfs, 5 the rules' shapes (one per store), 2 over every write
const SB_DSP_TEST_PIN = 45;          // 35 -> 37 (2026-11-15, the browser walk): a soft intro's bar 1; taps 4% slow or 5% fast; -> 45 (2026-11-15, the beat track): a strummed record that drifts (7), a steady record's 2 pins (1)
const SONG_BUILDER_SIM_PIN = 240;    // 239 -> 240 (2026-12-10, a Moises pdf): chord names set in a wider font than the words under them still sit over their words (1). 238 -> 239 (2026-12-03, review R1-1): G C D Em at capo 4, D5 with no spot under the cap (1). 237 -> 238 (2026-12-03, rf-console): the capo counts toward "none above fret 10" (1). 236 -> 237 (2026-12-03, rf-console): the power row of an imported A5 / A / Am at every level (1). 220 -> 236 (2026-11-25, review round 2: the sheet Add with no draft copy here, one notice row per song, Delete in a transaction, a refused Level or Clear). 197 -> 220 (2026-11-25, review round 1: two console tabs on one song, an edit during a save, the upload order when levelling again). 180 -> 197 (2026-11-25, sweep TEACHER-SB-1..5, 7): edits survive the re-read and a song switch, Level it again leaves a live file alone, leave mid-encode, whole-beat moves, thirds, the 260 limit. 178 -> 180 (2026-11-23, power spots): no power chord above fret 10, the Level step's "Where the power chords sit" (2); 177 -> 178 (2026-11-20, song.capo): an imported song's capo kept through the rebuilt draft, its save and Publish (1); 160 -> 177 (2026-11-18, lyrics sheets P4, teacher-sb-sheet.js): the Lyrics sheet row, its refusals, Add, Edit / Publish with a sheet, Replace, two gaps another tab makes, Check it again, Export's .pdf, Remove, both chord sets, Delete, the rules (17); 2026-11-15: first count 32; -> 36 the same day: Clear this step (Volume, Beat) and Level it again (4); -> 39: the beat track saved and found again, the "send to Claude" line (3); -> 57 (2026-11-16, Part c): the chart reader, the shapes, chart to song, the grid, the Chart and Level flow (18); -> 73 (2026-11-16, pdfs): the text of a page, the pdf flow with a made-up pdf.js (16); -> 74: ½ beat; -> 101 (2026-11-16, Part d): the listens, Publish and its blockers, Export, the student page's merge, a reload, Edit and republish, Unpublish, Delete, the health line (27); -> 113 (2026-11-16, Jonathan's answers): an imported song's Edit and Unpublish through a rebuilt draft, the round trips, Export's mp3 and its pair through Import, Edit's choice of step (12); -> 120 (review round 1): one transaction for the song and the list, a new mp3 not published until levelled, edit numbers from the clock, the drift tied to its copy, the preview's language (7); -> 123 (fewer clicks, 2026-11-16): the listen cases gone (-2), a step-1 chart read at once, Volume by itself, Full by default (+5); -> 124: a first Publish asks nothing, an edit asks once (1); -> 138 (review round 2): an Import over a builder draft in this tab and after a reload, an Import in one transaction, a chart's bar count against the recording, a reopened Preview downloads nothing, edit-with-no-change on four imported songs, an imported song with no gain, sub-millisecond bar times, a drift check of another copy, a beat map's bar count, Delete against a Publish in another tab, the step-1 chart read, the rules (14); -> 152 (review round 3): the draft written in Publish's transaction and never stale after a code change, an unchanged Import keeps the draft, a stale draft shows no steps and says Edit starts from the import, Import against Delete, Unpublish and Edit of a stale draft with their copies, the Import hook, the first ▶ on a reopened Preview, a chord not in bar 1, sbPubNorm against the student's card, a recording one bar longer, the rules (14)
function checkSongBuilder() {
  head('1en. Song builder: the sound code and the drafts are run, their case counts pinned');
  let bad = 0;
  const run = (tool, re, pin, name, cache) => {
    let key = null, cached = null;
    if (cache) {
      key = createHash('sha256').update(cache.inputs.map(f => readFileSync(join(ROOT, f))).reduce((a, b) => Buffer.concat([a, b]))).digest('hex');
      try { cached = JSON.parse(readFileSync(cache.file, 'utf8')); } catch { /* none yet: run it */ }
      if (cached && cached.key === key && cached.cases === pin) return { cases: pin, cached: true };
    }
    const r = spawnSync(process.execPath, [join(ROOT, 'tools', tool)], { encoding: 'utf8', timeout: 300000 });
    const m = re.exec(r.stdout || '');
    if (r.status !== 0 || !m) {
      err(`1en: tools/${tool} failed (exit ${r.status})` + (r.error ? ': ' + r.error.message : '')); TALLY.problems++; bad++;
      for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|threw|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
      return null;
    }
    if (+m[1] !== pin || +m[2] !== 0) { err(`1en: ${tool} ran ${m[1]} cases (${m[2]} failed); pinned at ${pin} — if you changed it on purpose, re-pin ${name} (never lower it to hide a deleted case)`); TALLY.problems++; bad++; return null; }
    if (cache) { try { writeFileSync(cache.file, JSON.stringify({ key, cases: +m[1] }) + '\n'); } catch { /* read-only: run it next time */ } }
    return { cases: +m[1], cached: false };
  };
  const dsp = run('sb-dsp-test.mjs', /sb-dsp-test: (\d+) cases, (\d+) failed/, SB_DSP_TEST_PIN, 'SB_DSP_TEST_PIN',
    { file: join(ROOT, 'tools', '.sb-dsp-cache.json'), inputs: ['teacher-sb-dsp.js', 'tools/sb-dsp-test.mjs', 'vendor/lamejs/lame.min.js'] });
  const sim = run('song-builder-sim.mjs', /song-builder-sim: (\d+) cases, (\d+) failed/, SONG_BUILDER_SIM_PIN, 'SONG_BUILDER_SIM_PIN');
  /* The quick song page (teacher-quicksong.js, stage 2 of quick songs) lives in the Song builder view: its own sim, the
     exact documents each action writes on the same stub store (tools/sb-world.mjs). */
  const qsc = run('quick-song-console-sim.mjs', /quick-song-console-sim: (\d+) cases, (\d+) failed/, QUICK_SONG_CONSOLE_SIM_PIN, 'QUICK_SONG_CONSOLE_SIM_PIN');
  if (!bad) ok(`quick-song-console-sim: ${qsc.cases} cases pass (pinned ${QUICK_SONG_CONSOLE_SIM_PIN}): the quick song page's Publish (the recording uploaded before one transaction), edit, recording replaced and removed, Delete… (no Unpublish: no other path deletes the song), the refusals by field, a failed upload, a lost race, another tab's change, leaving with changes asked, the reserved no-recording id never written; stage 3: the chords placed by listening, never stale, Publish carries them, the switch, a poor match, the stored copy read once; files dropped on the page, cuss words masked in the words heard, the chords guessed by listening with no chart; the Practice card switch (its draft in songDrafts, the questions, the check-by-ear line, Fix by hand)`);
  /* Stage 3: the listening maths on synthesized recordings, and the switch's default, executed. */
  const qsl = run('quick-song-listen-sim.mjs', /quick-song-listen-sim: (\d+) cases, (\d+) failed/, QUICK_SONG_LISTEN_SIM_PIN, 'QUICK_SONG_LISTEN_SIM_PIN');
  /* The auto practice card's engine (stage A, 2026-12-11) on synthesized recordings: skipped while its inputs are
     the same as at a passing run (it takes about 15 s). */
  const qcs = run('quick-song-card-sim.mjs', /quick-song-card-sim: (\d+) cases, (\d+) failed/, QUICK_SONG_CARD_SIM_PIN, 'QUICK_SONG_CARD_SIM_PIN',
    { file: join(ROOT, 'tools', '.quick-song-card-cache.json'), inputs: ['teacher-quicksong-card.js', 'teacher-quicksong-listen.js', 'teacher-sb-dsp.js', 'teacher-sb-beat.js', 'teacher-sb-chart.js',
      'app/builtsongs.js', 'app/quicksongs.js', 'app/songfiles.js', 'guitar-diagrams.js', 'i18n.js', 'tools/quick-song-card-sim.mjs', 'tools/quick-song-card-report.mjs', 'tools/quick-song-listen-sim.mjs'] });
  if (!bad) ok(`quick-song-card-sim: ${qcs.cases} cases pass (pinned ${QUICK_SONG_CARD_SIM_PIN}${qcs.cached ? '; unchanged since a passing run, not run again' : ''}): the auto practice card's engine makes the builder's draft from a recording and a chart with no taps: 4/4, 3/4 and 6/8 at three tempos (the meter, the tempo or 'tap' asked, bar 1 and every bar line within 30 ms, every chord, sbSongWhy clean), a pickup, a slowing record, files cut mid-bar, a wrong chart and one in shorthand asking 'chart', silence`);
  let markDefault, minConf, waits, guessPen;
  try {
    const box = {};
    vm.createContext(box);
    vm.runInContext(readFileSync(join(ROOT, 'teacher-quicksong-listen.js'), 'utf8'), box, { filename: 'teacher-quicksong-listen.js' });
    markDefault = vm.runInContext('TQS_MARK_DEFAULT', box);
    minConf = vm.runInContext('TQL_MIN_CONF', box);
    waits = vm.runInContext('JSON.stringify(TQS_WAITS)', box);
    guessPen = vm.runInContext('TQL_GUESS_PEN', box);
  } catch (e) { markDefault = minConf = waits = guessPen = 'the part would not run: ' + (e && e.message); }
  if (guessPen !== QUICK_SONG_GUESS_PEN) { err(`1en: the free chord guess costs ${JSON.stringify(guessPen)} to change chord (TQL_GUESS_PEN); pinned ${QUICK_SONG_GUESS_PEN}, measured on the public tracks (tools/quick-song-listen-report.mjs --guess): a change is re-measured and re-pinned with its numbers`); TALLY.problems++; bad++; }
  if (minConf !== QUICK_SONG_MIN_CONF) { err(`1en: the quick song page keeps times from a confidence of ${JSON.stringify(minConf)} (TQL_MIN_CONF); pinned ${QUICK_SONG_MIN_CONF}, measured between other songs' charts (at most 0.262) and right or partial ones (0.355 up) on the public tracks. Re-run node tools/quick-song-listen-report.mjs and re-pin QUICK_SONG_MIN_CONF with its numbers, never to get green`); TALLY.problems++; bad++; }
  if (waits !== JSON.stringify(QUICK_SONG_WAITS)) { err(`1en: the quick song page waits ${waits} (TQS_WAITS, ms); pinned ${JSON.stringify(QUICK_SONG_WAITS)}: Publish waits up to 30 s for the chords to be placed, then publishes without times and says so, and the stored copy may take 90 s to be read back. A shorter wait sends most Publishes out without times; a longer one leaves Jonathan waiting. Re-pin QUICK_SONG_WAITS only with the reason`); TALLY.problems++; bad++; }
  if (markDefault !== QUICK_SONG_MARK_DEFAULT) { err(`1en: the quick song page's switch "Mark the chords as the song plays" starts ${JSON.stringify(markDefault)}; pinned ${QUICK_SONG_MARK_DEFAULT} (Jonathan, 2026-12-10: the chords placed automatically). A change of default is his call: re-pin QUICK_SONG_MARK_DEFAULT only on his word`); TALLY.problems++; bad++; }
  if (!bad) ok(`quick-song-listen-sim: ${qsl.cases} cases pass (pinned ${QUICK_SONG_LISTEN_SIM_PIN}): chord names to notes, a right chart placed within 0.5 s, a silent lead-in, repeats, wrong charts refused (confidence under TQL_MIN_CONF, executed: ${QUICK_SONG_MIN_CONF}), the job in pieces, three rates, stereo; "Mark the chords as the song plays" starts on (executed, pinned ${QUICK_SONG_MARK_DEFAULT}); Publish's waits ${waits} ms (executed, pinned); the free chord guess, its change cost ${guessPen} (executed, pinned)`);
  if (!bad) ok(`sb-dsp-test: ${dsp.cases} cases pass (pinned ${SB_DSP_TEST_PIN}${dsp.cached ? '; unchanged since a passing run, not run again' : ''}); song-builder-sim: ${sim.cases} cases pass (pinned ${SONG_BUILDER_SIM_PIN}): drafts saved and resumed, refusals write nothing, the copy stored before the draft names it, a damaged copy loaded once, Delete draft, every write on the builder's own paths; Part d: Publish once no blocker is left (no listen gate), Edit, Unpublish, Delete, an Import over a draft, the student page's merge`);
}

/* ════════════════════════════════════════════════════════════════════
   1em. BUILT SONGS (2026-11-14, Song builder Part a2) — a Play Along song
   Jonathan adds in the console lives in the database (app/builtsongs.js:
   the format, the validator, the merge; teacher-builtsongs.js: Import).
   RUN by tools/built-songs-sim.mjs (Node, about 15 s: the whole app script
   in a vm, a fake Firestore and IndexedDB): with no built song,
   CLASS_ACTIVITIES and SNIPPET_TRACKS are deep-equal before and after the
   merge (the list missing, empty, refused, offline, signed out, no
   IndexedDB) and every coded card keeps its two-file stops; the made-up
   fixtures merge as one library card and one one-file track each, render in
   English and Spanish, never reach In-Class Activities or the board; one
   broken doc per validator rule is left out alone; the device copy, sign-out,
   a deep link, Hidden. Its case count is pinned (BUILT_SONGS_SIM_PIN) so a
   deleted case fails here; `--breaks` (not run here) plants 28 faults (app/builtsongs.js, app/cards.js, app/activities-2.js, app/songfiles.js).
   And, EXECUTED here in the 0b render context: the ONE-FILE SPEEDS (app/
   cards.js, Jonathan 2026-11-14: "the browser slows the one file"): a track
   with no srcSlow renders the four stops 0.65 / 0.85 / 0.9 / 1, all on the one
   file (data-slow stays empty), opening on 0.85; and index.html loads
   app/builtsongs.js right after app/snippets.js.
   QUICK SONGS (2026-12-09, app/quicksongs.js: a chord sheet typed as text,
   with its recording when it has one; a built song doc with song.kind
   'sheet'): RUN by tools/quick-songs-sim.mjs (Node, a few seconds): with no
   quick song the page is byte for byte the page before quick songs (its
   state, the Songs list, every card in both languages); made-up quick
   songs merge, list, open and leave; one bad doc per refusal; an old page
   refuses them without throwing; the player on a virtual clock; the
   console. Its case count is pinned (QUICK_SONGS_SIM_PIN); `--breaks` (not
   run here) plants 36 faults; `--old <ref>` proves the page before quick
   songs is the site at <ref>. EXECUTED here in the 0b render context: a
   quick song opens on Normal (QS_START_RATE 1) with the one-file stops, and
   its line rules are app/cards-sheet.js's (QS_CHORD_RE, QS_HEAD_RE); and
   index.html loads app/quicksongs.js right after app/builtsongs.js.
   ════════════════════════════════════════════════════════════════════ */
const QUICK_SONGS_SIM_PIN = 223;   // 208 -> 223 (2026-12-09, stage 2 review 2, R2-9): 3 titles of only invisible characters refused, 12 real titles passing; 0 removed. 195 -> 208 (2026-12-09, stage 1 review): a seek while loading honoured (2), a chord in the last 0.25 s (1), a doc changed while open redraws (2), bidi/control in title and artist (3), the metronome stop, selfUntil, the seek clamp, busyReason, the sign-out stop (5). 2026-12-09, quick songs stage 1 (the reader): 1 old page, 6 equal, 35 merge, 35 view, 58 refused, 8 passing, 3 old, 3 lines, 34 player, 12 console
const BUILT_SONGS_SIM_PIN = 181;   // 180 -> 181 (2026-12-03, ca-77, ca-78, ca-79): the one-file coded cards (ONE_FILE_CODED_CARDS) keep the one-file stops; the two-file case counts 32 (ca-76 added). 178 -> 180 (2026-11-25, review round 1 core R1-6): the list store handle closed on the late, blocked and throw paths. 171 -> 178 (2026-11-23, "Date added"): the day of savedAt on the activity, none without one, the doc format unchanged, kept offline and from the device copy with no doc read, an older copy read again once and not twice, a later merge that learns the day; 163 -> 171 (2026-11-20, song.capo): the capo checked (6 bad values), named first in both directions lines, chords drawn as written and sounding higher, no capo line without one, the short line (8); 148 -> 163 (2026-11-18, private chord sheets P3): song.sheet checked, expanded to a loose Lyrics view, its pdf entry handed to the loader, its id clashes refused (9 cases), and 6 broken sheet docs refused alone; 2026-11-14, Song builder Part a2: 14 zero, 63 merge and directions, 44 refused, 27 store, deep-link and tab-return cases (136 -> 139: the 15-minute tab-return throttle; -> 148, review round 1: Object.prototype names, the lyric cap, the directions line)
const ONE_FILE_STOPS = '0.65,0.85,0.9,1', ONE_FILE_OPEN = '1';   // Jonathan, 2026-11-20: every play-along opens on Normal, 1× (was 0.85, 2026-11-14)
function checkBuiltSongs(ctx) {
  head('1em. Built songs and quick songs: the merge is run (0 songs changes nothing; fixtures, refusals, device copy); the one-file stops are pinned');
  let bad = 0;
  const fail = m => { err('1em: ' + m); TALLY.problems++; bad++; };
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'built-songs-sim.mjs')], { encoding: 'utf8', timeout: 180000 });
  const m = /built-songs-sim: (\d+) cases, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/built-songs-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== BUILT_SONGS_SIM_PIN || +m[2] !== 0) fail(`built-songs-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${BUILT_SONGS_SIM_PIN}. If you changed the simulation on purpose, re-pin BUILT_SONGS_SIM_PIN (never lower it to hide a deleted case)`);
  let stops = '', open = '', slow = '';
  if (!ctx) fail('cannot pin the one-file stops: the 0b render context is unavailable');
  else {
    try {
      const out = vm.runInContext(`(() => {
        SNIPPET_TRACKS.__oneFileProbe = { src: 'audio/one-file-probe.mp3', trackBpm: 100, feltBpm: 100, beatsPerBar: 4, durationSec: 60, anchor: 0.5, anchorVerified: true };
        const a = { id: '__oneFileProbe', view: 'card', library: true, optional: true, title: 'x', card: { track: '__oneFileProbe', slowest: true, chordGrid: true, sections: [{ label: 'A', fromBar: 1, bars: 1, notes: [{ rest: true, beats: 4 }] }], checks: [] }, steps: [] };
        try { const h = caCardBodyHtml(a);
          return { stops: [...h.matchAll(/class="pc-speed-tick[^"]*"[^>]*data-rate="([^"]+)"/g)].map(x => x[1]).join(','),
                   open: ((/class="pc-speed-tick on"[^>]*data-rate="([^"]+)"/.exec(h) || [])[1] || '') + '|' + ((/<div class="pc" data-id="__oneFileProbe" data-slow="" data-rate="([^"]+)"/.exec(h) || [])[1] || ''),
                   slow: /data-one-file="1"/.test(h) ? 'one' : 'two' };
        } finally { delete SNIPPET_TRACKS.__oneFileProbe; } })()`, ctx);
      stops = out.stops; open = out.open; slow = out.slow;
    } catch (e) { fail('the one-file probe card would not render: ' + e.message); }
    if (stops !== ONE_FILE_STOPS) fail(`a one-file track renders the stops ${stops || '(none)'}; pinned ${ONE_FILE_STOPS} (PC_ONE_FILE_RATES in app/cards.js; a change is Jonathan's call)`);
    if (open !== ONE_FILE_OPEN + '|' + ONE_FILE_OPEN) fail(`a one-file card opens on ${open || '(nothing)'} (the lit tick | the card's data-rate with data-slow=""); pinned ${ONE_FILE_OPEN}`);
    if (slow !== 'one') fail('a one-file card\'s slider is not marked data-one-file="1", so a stop would ask for a slow file it does not have');
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  if (!/<script defer src="app\/snippets\.js"><\/script>\s*<script defer src="app\/builtsongs\.js"><\/script>/.test(html)) fail('index.html must load app/builtsongs.js right after app/snippets.js');
  /* QUICK SONGS (see the header) */
  const q = spawnSync(process.execPath, [join(ROOT, 'tools', 'quick-songs-sim.mjs')], { encoding: 'utf8', timeout: 180000 });
  const qm = /quick-songs-sim: (\d+) cases, (\d+) failed/.exec(q.stdout || '');
  if (q.status !== 0 || !qm) {
    fail('tools/quick-songs-sim.mjs failed (exit ' + q.status + ')' + (q.error ? ': ' + q.error.message : ''));
    for (const l of ((q.stdout || '') + (q.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+qm[1] !== QUICK_SONGS_SIM_PIN || +qm[2] !== 0) fail(`quick-songs-sim ran ${qm[1]} cases (${qm[2]} failed); pinned at ${QUICK_SONGS_SIM_PIN}. If you changed the simulation on purpose, re-pin QUICK_SONGS_SIM_PIN (never lower it to hide a deleted case)`);
  let qs = null;
  if (ctx) {
    try { qs = vm.runInContext(`({ start: QS_START_RATE, rates: JSON.stringify(qsRates()), chord: QS_CHORD_RE.source === PC_SHEET_CHORD_RE.source && QS_CHORD_RE.flags === PC_SHEET_CHORD_RE.flags,
      head: QS_HEAD_RE.source === PC_SHEET_HEAD_RE.source && QS_HEAD_RE.flags === PC_SHEET_HEAD_RE.flags, max: QS_MAX_TEXT === SHEET_EDIT_MAX,
      open: (/<div class="qs" data-id="sb-probe0001" data-rate="([^"]+)"/.exec(qsViewHtml(quickSongExpand('sb-probe0001', { v: 1, title: 'Probe', artist: '', audio: { id: 'probe-x', bytes: 9, sha256: '${'a'.repeat(64)}', durationSec: 9, centsOff: 0 }, song: { kind: 'sheet', text: 'G C' } }).activity)) || [])[1] })`, ctx); }
    catch (e) { fail('the quick song probe would not run: ' + e.message); }
  }
  if (qs) {
    if (qs.start !== 1 || qs.open !== '1') fail(`a quick song opens at ${qs.start} (QS_START_RATE) and its view at ${qs.open}; pinned 1, Normal (Jonathan, 2026-11-20: every play-along opens on Normal)`);
    if (qs.rates !== JSON.stringify(ONE_FILE_STOPS.split(',').map(Number))) fail(`a quick song's speeds are ${qs.rates}; pinned the one-file stops ${ONE_FILE_STOPS}`);
    if (!qs.chord || !qs.head || !qs.max) fail('app/quicksongs.js: QS_CHORD_RE, QS_HEAD_RE and QS_MAX_TEXT must be app/cards-sheet.js\'s PC_SHEET_CHORD_RE, PC_SHEET_HEAD_RE and app/sheet-text.js\'s SHEET_EDIT_MAX (a sheet would read one way here and another in the console)');
  }
  if (!/<script defer src="app\/builtsongs\.js"><\/script>\s*<script defer src="app\/quicksongs\.js"><\/script>/.test(html)) fail('index.html must load app/quicksongs.js right after app/builtsongs.js');
  if (!bad) ok(`built-songs-sim: ${m[1]} cases pass (pinned ${BUILT_SONGS_SIM_PIN}); a one-file track's stops are ${stops}, opening on ${ONE_FILE_OPEN} (executed); app/builtsongs.js loads right after app/snippets.js; quick-songs-sim: ${qm[1]} cases pass (pinned ${QUICK_SONGS_SIM_PIN}); a quick song opens on Normal with the one-file stops, its line rules app/cards-sheet.js's (executed); app/quicksongs.js loads right after app/builtsongs.js`);
}

export { audioInfo, newTally, privateNote, constTableEntry, checkBackingSnippets, checkSiteMadeClick, checkSongFiles,
  checkGuitarNotes, checkBackingLoudness, checkSheetAlign, checkSheetText, checkSongFilesLoader, checkSongFilesConsole,
  checkSongBuilder, checkBuiltSongs };
