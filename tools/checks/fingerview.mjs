/* tools/checks/fingerview.mjs — Finger View, now Fretboard Animation (2026-12-12; one door since 2026-12-13).
   Sections: 1ge.
   Part of tools/checks.mjs: tools/checks.mjs imports this and runs it in its main(), in its fixed order. Shared helpers
   and the run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import vm from 'node:vm';
import { siteParts } from '../site-src.mjs';
import { ROOT, C, ok, err, head, TALLY, SHELL_FILES, SHELL_NOT_PRECACHED, stripJsComments } from './lib.mjs';

/* ═════════════════════════════════════════════════════════════════
   1ge. FINGER VIEW. A view inside the app that shows where the fingers go while a practice card's song plays
   (fingerview-site-adapter.js, fingerview-core.js, fingerview-ui.js, fingerview.css). Jonathan named it "Fretboard
   Animation" (2026-12-12). Since 2026-12-13 one door opens it: the "Fretboard Animation" button in every practice
   card's song (fvCardButtonHtml, app/cards-views.js, calling fvLaunchFromCard). Nothing else links to it.
   What it promises is pinned here, each by running or reading the real files:
     - nothing else links to it: `fv=`, `fvOpen`, `fvLaunchFromCard` or a Finger View file name in class-activities.js,
       a module-N.js, tabs/*, an app / arcade / console part or the text of an i18n.js string fails. Allowed:
       index.html's one tag, sw.js's two list lines, the one guarded line in stopCardAudio() (FV_SILENCER_LINE), the
       lines of fvCardButtonHtml() (exactly one fvLaunchFromCard( call), the fv.* keys;
     - the adapter does nothing at all without the flag (RUN in a vm whose window records every call: no listener,
       timer, storage read, request or element), and nothing on the teacher console; with the flag it waits (positive
       control, so the recorder is not blind); it loads each on-demand file by a literal name;
     - the adapter is in sw.js PRECACHE_CRITICAL (above trainer-site-adapter.js, which stays last) and ASSETS; the
       three on-demand files are in no sw.js list and in SHELL_FILES and SHELL_NOT_PRECACHED;
     - a Finger View file writes no storage, names no Firebase or Firestore, asks for no microphone, calls no fetch(
       and names no outside address; it makes no sound but playNote() and the song's Audio element (no AudioContext
       of its own, no createBufferSource( or createOscillator(): "playNote() is the only door");
     - FV_DEFAULTS is the pinned object (RUN: the ui file in a vm); so is FV_STAGE, the stage's own dark palette (the
       angled-neck look, 2026-12-14), and .fv-stage's CSS ground is its bg;
     - every fv.* string has English and Spanish and no "!";
     - tools/fingerview-proof.mjs runs (about half a second) and its counts are the pinned ones;
     - Save video (Part 3, fingerview-video.js): FV_VIDEO is the pinned object (RUN in a vm); MediaRecorder and
       captureStream appear in no other site file; fingerview-ui.js loads it in exactly one place, behind
       fvTeacher() (isGatePreviewer() && !isGuestUser(): the teacher's account or the dev bypass, never a guest), and draws its slot only there; the
       file asks the same before it draws a button; no screen capture.
   The browser side (real clicks, the song's clock, the eight ways out, layout at 1366x657) is
   tools/fingerview-e2e.mjs, which needs Chrome and does not run here. */
const FV_DEFAULTS_PIN = '{"stop":3,"guitar":true,"travel":true,"leadInBars":1,"laneBeats":8,"part":"whole","nextBeats":1,"loop":false,"build":false}';   // 2026-12-12, Part 1: opens on Normal and "Record plays it", the dot travels, one bar of lead-in, 8 beats in the lane; Part 2: the Part picker on Whole song, the next chord's rings in the last beat (work order defaults; Jonathan may change any); 2026-12-31 ("Build 1 to 4"): Loop this part and Build up speed, off. From a song's button the speed, section and both switches are the card's (fvCardState; tools/fingerview-e2e.mjs)
const FV_SILENCER_LINE = "if(typeof fvStop === 'function') fvStop();";
const FV_ON_DEMAND = ['fingerview-core.js', 'fingerview-ui.js', 'fingerview.css', 'fingerview-video.js', 'fingerview-game.js'];
const FV_BUTTON_FILE = 'app/cards-views.js';   // the song's Fretboard Animation button (fvCardButtonHtml)
const FV_GAME_DOOR_FILE = 'coach-hub.js';   // the What's Next? game's Start button (fvnSetup)
const FV_FILES = ['fingerview-site-adapter.js', 'fingerview-core.js', 'fingerview-ui.js', 'fingerview.css', 'fingerview-video.js', 'fingerview-game.js'];
/* Part 3 (2026-12-12): the video's numbers (work order defaults: 1280x720, 30 pictures a second, about 2.5 Mbit/s
   picture and 128 kbit/s sound, a 2-second title card, a 1-second hold, MP4 first, then WebM). */
const FV_VIDEO_PIN = '{"w":1280,"h":720,"fps":30,"videoBps":2500000,"audioBps":128000,"titleSec":2,"holdSec":1,"syncSec":0,"types":["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]}';
/* tools/fingerview-proof.mjs --json, its FV_PINS line (2026-12-12, Part 1: first pin; 2026-12-14: single +1 card, +528 notes, ca-93 Maggot Brain, 88 bars x 6 arpeggio notes; hold.* the same day: its held shapes, 44 rows, 43 changes). */
const FV_PROOF_PIN = { 'ca10.midi': 7, 'ca10.noteFiles': 5, 'ca10.events': 84, 'ca10.dot': 84, 'ca10.lane': 84, 'ca10.pcLocate': 84, 'ca10.ring': 71, 'ca10.noRing': 12,
  'ca10.lands': 83, 'ca10.stops': 8, 'ca10.timing': 672, 'single.cards': 11, 'single.events': 2372, 'single.ok': 2372, 'hold.cards': 1, 'hold.notes': 528, 'hold.ok': 528, 'hold.still': 484, 'hold.glide': 43, 'neck.places': 78,
  /* Part 2 (2026-12-12): the two chord songs, and ca-35's longer neck. */
  'ca89.starts': 65, 'ca89.changes': 64, 'ca89.shapes': 65, 'ca89.library': 4, 'ca89.rings': 176, 'ca89.timing': 260,
  'ca62.starts': 132, 'ca62.changes': 127, 'ca62.shapes': 132, 'ca62.library': 4, 'ca62.rings': 355, 'ca62.timing': 528, 'neck35.places': 90,
  /* 2026-12-17 (play-along builder Part 1): A CHORD'S OWN FINGERS, section 11's made-up cases (10 notes and one change). */
  'own.ok': 11,
  /* 2026-12-17 (solos S3): LEAD TECHNIQUE, section 12 (tools/fingerview-lead-fixture.mjs's made-up lick: 23 notes with a
     technique; 39 real cards and parts with none; 20 hand-worked cases; the sound's plan against the picture's curve at
     72,360 moments and 72 vibrato starts) and THE CLOSE CAMERA, section 13 (the lick's frames at Normal and Slowest, all
     in the middle 70%, no reversal, at most about 10 frets while the hand stays; ca-10, ca-13, ca-25 at Normal, 10 frames
     a second). */
  'lead.carried': 23, 'lead.realNone': 47, 'lead.realLeads': 2, 'lead.realTechEvents': 182, 'lead.cases': 20, 'lead.agree': 72360, 'lead.vibAgree': 72, 'cam.fixture': 1446, 'cam.riffs': 3409 };
/* The stage's own palette (THE LOOK, Jonathan 2026-12-14: "lock this in as the way to make the animations"; the
   approved mock-up's colours, page-draft-4.html): a dark stage, the same in the site's light and dark palettes. Until
   2026-12-14 the stage drew styles.css's light palette and this pinned each colour to its :root token. */
/* WHAT'S NEXT? (fingerview-game.js, 2026-12-18): the song quiz's and the two-chord drill's numbers, RUN. Each is a
   default a student meets (where the song stops, the speeds, how often a change is asked, the drill's ladder). */
const FV_GAME_PIN = '{"askBeats":0.9,"runUpBeats":1,"showMs":1100,"choices":3,"minChanges":3,"passPct":80,"learn":2,"fill":["Em","Am","C","G","D","E","A","Dm"]}';
const FV_DRILL_PIN = '{"chords":["Em","Am","Dm","C","F","G","D","A","E"],"first":["Em","Am"],"pools":[["Em","Am","Dm","C"],["Em","Am","Dm","C","F","G"],["Em","Am","Dm","C","F","G","D","A","E"]],"startBpm":50,"stepBpm":6,"topBpm":92,"roundBars":4,"bpb":4,"aheadSec":0.15,"leadSec":0.15}';
const FV_SHAKE_PIN = '{"amp":0.012,"decaySec":0.22}';
/* LEAD TECHNIQUE (solos S3, 2026-12-17): a bent note's disc and string move across the strings, perStep string spacings a
   whole step (a full bend = 0.9 of a spacing); vibrato moves them the same way by its cents: FV_LEAD's vibCents / 200 x
   perStep = 22 / 200 x 0.9 = 0.099 of a spacing, about 0.038 in at fret 14, against FV_SHAKE's 0.012 in on the
   played strings only: one disc and its string, never the stage. The curve's numbers (fingerview-core.js FV_LEAD) are
   the sound's too (leadPitchPlan, app/audio-ui.js: fingerview-proof section 12 holds them together). */
const FV_BEND_PIN = '{"perStep":0.9}';
const FV_VIB_MAX_SPACING = 0.1;
const FV_LEAD_PIN = '{"slideBeats":0.25,"slideFrac":0.3,"riseFrac":0.35,"riseMin":0.25,"riseMax":1.25,"relGap":0.05,"relAt":0.6,"relBeats":0.4,"relFrac":0.3,"vibHz":5.5,"vibCents":22}';
/* THE CLOSE CAMERA (solos S3): a followed part of single notes only stays close on the hand (fingerview-proof section 13). */
const FV_CLOSE_PIN = '{"windowSec":1.2,"contextSec":2.5,"stayFrets":7,"smoothSec":0.8,"frets":10,"band":0.7,"margin":24,"before":1.5,"gridSec":0.05}';
const FV_STAGE_PIN = '{"W":1280,"H":720,"bg":"#15131f","glowIn":"#4b3f7e","glowMid":"#2a2348","glowOut":"#13111c","text":"#ffffff","text2":"rgba(255,255,255,0.7)","text3":"rgba(255,255,255,0.55)","line":"rgba(255,255,255,0.28)","dot":"#f5b52e","dotLift":"#ffd676","dotEdge":"#fff6da","ink":"#2a1c05","next":"rgba(16,13,24,0.8)","nextEdge":"rgba(255,255,255,0.75)","nextInk":"rgba(255,255,255,0.9)","stay":"#9be36a"}';

export function checkFingerView() {
  head('1ge. Fretboard Animation (?fv=, and the song\'s own button): linked from nowhere else, quiet without its flag, playNote() its only voice, defaults and proof counts pinned');
  let bad = 0;
  const fail = m => { err('1ge: ' + m); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return null; } };
  for (const f of FV_FILES) if (read(f) == null) fail(`${f} is missing`);
  if (bad) return;

  /* ── Nothing links to it ── */
  const LINK = /[?&]fv=|\bfvOpen\b|\bfvLaunchFromCard\b|\bfvLaunchGame\b|fingerview/i;
  /* THE ONE DOOR (Jonathan, 2026-12-13, "yes" to a button, "not the card but within the song"): the song's
     "Fretboard Animation" button, fvCardButtonHtml() in app/cards-views.js, calls fvLaunchFromCard(). Only lines
     inside that function may name it; every other line in a student-side file still may not. */
  const cv = read(FV_BUTTON_FILE) || '';
  const btnFn = /\nfunction fvCardButtonHtml\(a, preview\)\{\n([\s\S]*?)\n\}\n/.exec(cv);
  const btnLines = new Set();
  if (btnFn) { const from = cv.slice(0, btnFn.index + 1).split('\n').length + 1, n = btnFn[1].split('\n').length; for (let k = 0; k < n; k++) btnLines.add(from + k); }
  let doors = 0;
  /* THE GAME'S DOOR (Jonathan, 2026-12-18, "Start building a game with the fretboard animator"): the Games page's
     What's Next? card, fvnSetup() in coach-hub.js, calls fvLaunchGame() (the view in game mode, fingerview-game.js).
     Only lines inside that function may name it. */
  const hub = read(FV_GAME_DOOR_FILE) || '';
  const gameFn = /\nfunction fvnSetup\(\)\{\n([\s\S]*?)\n\}\n/.exec(hub);
  const gameLines = new Set();
  if (gameFn) { const from = hub.slice(0, gameFn.index + 1).split('\n').length + 1, n = gameFn[1].split('\n').length; for (let k = 0; k < n; k++) gameLines.add(from + k); }
  let gameDoors = 0;
  /* THE SECOND GAME DOOR (Jonathan, 2026-12-30, "a button each way"): Change Up's done screen opens the drill on the switch that went wrong most,
     through fvnPractice(from, to) in the same file: one call, fvLaunchGame('drill', [from, to]). */
  const practiceFn = /\nfunction fvnPractice\(from, to\)\{\n([\s\S]*?)\n\}\n/.exec(hub);
  const practiceLines = new Set();
  if (practiceFn) { const from = hub.slice(0, practiceFn.index + 1).split('\n').length + 1, n = practiceFn[1].split('\n').length; for (let k = 0; k < n; k++) practiceLines.add(from + k); }
  let practiceDoors = 0;
  const studentFiles = ['class-activities.js', ...readdirSync(ROOT).filter(f => /^module-\d+\.js$/.test(f)),
    ...(existsSync(join(ROOT, 'tabs')) ? readdirSync(join(ROOT, 'tabs')).filter(f => /\.(js|html|css)$/.test(f)).map(f => 'tabs/' + f) : []),
    ...siteParts('app.js', ROOT), ...siteParts('coach.js', ROOT), ...siteParts('teacher.js', ROOT)];
  let scanned = 0, silencer = 0;
  for (const f of studentFiles) {
    const src = read(f);
    if (src == null) continue;
    scanned++;
    src.split('\n').forEach((line, i) => {
      if (!LINK.test(line)) return;
      if (f === 'app/audio-ui.js' && line.trim().startsWith(FV_SILENCER_LINE)) { silencer++; return; }
      if (f === FV_BUTTON_FILE && btnLines.has(i + 1)) { if (/fvLaunchFromCard\(/.test(line)) doors++; return; }
      if (f === FV_GAME_DOOR_FILE && gameLines.has(i + 1)) { if (/fvLaunchGame\(/.test(line) && !/fvLaunchFromCard|fvOpen|[?&]fv=|fingerview/i.test(line)) { gameDoors++; return; } }
      if (f === FV_GAME_DOOR_FILE && practiceLines.has(i + 1) && line.trim() === "if (typeof fvLaunchGame === 'function') fvLaunchGame('drill', [from, to]);") { practiceDoors++; return; }
      fail(`${f}:${i + 1} names Finger View (a second door into the view): ${line.trim().slice(0, 120)}`);
    });
  }
  if (!gameFn || gameDoors !== 1) fail(`fvnSetup() (${FV_GAME_DOOR_FILE}) must hold exactly one call fvLaunchGame(), the What's Next? game's Start button (found ${gameFn ? gameDoors : 'no such function'})`);
  if (!practiceFn || practiceDoors !== 1) fail(`fvnPractice(from, to) (${FV_GAME_DOOR_FILE}) must hold exactly one call fvLaunchGame('drill', [from, to]), the button from Change Up's done screen (found ${practiceFn ? practiceDoors : 'no such function'})`);
  if (!btnFn || doors !== 1) fail(`fvCardButtonHtml() (${FV_BUTTON_FILE}) must hold exactly one call fvLaunchFromCard(…), the song's button (found ${btnFn ? doors : 'no such function'})`);
  /* stopCardAudio() holds the one line, inside that function. */
  const au = read('app/audio-ui.js') || '';
  const sca = /function stopCardAudio\(\)\{([\s\S]*?)\n\}/.exec(au);
  if (silencer !== 1 || !sca || !sca[1].includes(FV_SILENCER_LINE)) fail(`stopCardAudio() (app/audio-ui.js) must hold exactly one "${FV_SILENCER_LINE}" (found ${silencer} in the file${sca && sca[1].includes(FV_SILENCER_LINE) ? ', in the function' : ', none in the function'})`);
  /* i18n: no string's TEXT names the view's address or files. */
  const i18nCtx = { window: {}, document: { documentElement: {}, querySelectorAll: () => [] }, localStorage: { getItem: () => null, setItem() {} }, CustomEvent: class {} };
  i18nCtx.window = i18nCtx;
  let dict = null;
  try {
    const src = read('i18n.js').replace(/const I18N = \{/, 'const I18N = globalThis.__I18N = {');
    vm.createContext(i18nCtx); vm.runInContext(src, i18nCtx);
    dict = i18nCtx.__I18N;
  } catch (e) { fail('i18n.js could not be read in a vm: ' + e.message); }
  let fvKeys = 0;
  if (dict) {
    for (const [k, v] of Object.entries(dict)) {
      for (const lang of ['en', 'es']) if (v && typeof v[lang] === 'string' && LINK.test(v[lang])) fail(`i18n.js '${k}' (${lang}) names Finger View's address or files: ${v[lang].slice(0, 80)}`);
      if (!k.startsWith('fv.')) continue;
      fvKeys++;
      if (!v || typeof v.en !== 'string' || !v.en || typeof v.es !== 'string' || !v.es) fail(`i18n.js '${k}' needs both English and Spanish`);
      else if (/!/.test(v.en + v.es)) fail(`i18n.js '${k}' holds an exclamation point (student text is plain)`);
    }
  }
  const index = read('index.html') || '';
  const tags = [...index.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*\bsrc="([^"]*fingerview[^"]*)"/g)].map(m => m[1]);
  if (tags.length !== 1 || tags[0] !== 'fingerview-site-adapter.js') fail(`index.html must load exactly one Finger View script, fingerview-site-adapter.js (found: ${tags.join(', ') || 'none'})`);

  /* ── sw.js lists ── */
  const sw = read('sw.js') || '';
  const list = name => { const m = new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];').exec(sw); return m ? [...m[1].matchAll(/'\.\/([^']+)'/g)].map(x => x[1]) : null; };
  const pre = list('PRECACHE_CRITICAL'), assets = list('ASSETS');
  if (!pre || !assets) fail('sw.js PRECACHE_CRITICAL or ASSETS could not be read');
  else {
    if (!pre.includes('fingerview-site-adapter.js') || !assets.includes('fingerview-site-adapter.js')) fail('fingerview-site-adapter.js must be in sw.js PRECACHE_CRITICAL and ASSETS: every page loads it');
    if (pre[pre.length - 1] !== 'trainer-site-adapter.js') fail("sw.js PRECACHE_CRITICAL must end with './trainer-site-adapter.js' (tools/sw-audio-proof.mjs plants a fault on that line): put new lines above it");
    for (const f of FV_ON_DEMAND) if (pre.includes(f) || assets.includes(f)) fail(`${f} is in an sw.js list: it loads only with ?fv=, so no student's install downloads it (SHELL_NOT_PRECACHED)`);
  }
  for (const f of FV_FILES) if (!SHELL_FILES.includes(f)) fail(`${f} is not in SHELL_FILES (tools/checks/lib.mjs): an edit would not retire the cached copy`);
  for (const f of FV_ON_DEMAND) if (!SHELL_NOT_PRECACHED.includes(f)) fail(`${f} is not in SHELL_NOT_PRECACHED (tools/checks/lib.mjs)`);
  if (SHELL_NOT_PRECACHED.includes('fingerview-site-adapter.js')) fail('fingerview-site-adapter.js is in SHELL_NOT_PRECACHED: every page loads it, so it is precached');

  /* ── The adapter, RUN: quiet without the flag ── */
  const adapter = read('fingerview-site-adapter.js');
  const runAdapter = (href, teacher) => {
    const calls = [];
    const rec = name => function () { calls.push(name); return name === 'setInterval' || name === 'setTimeout' ? 1 : undefined; };
    const el = () => new Proxy({}, { get: (t, k) => { calls.push('element.' + String(k)); return () => el(); }, set: (t, k) => { calls.push('element.' + String(k) + '='); return true; } });
    const ctx = {
      location: { href }, setInterval: rec('setInterval'), setTimeout: rec('setTimeout'), addEventListener: rec('addEventListener'),
      fetch: rec('fetch'), loadScriptOnce: rec('loadScriptOnce'),
      document: new Proxy({}, { get: (t, k) => { calls.push('document.' + String(k)); return typeof k === 'string' ? () => el() : undefined; } }),
      localStorage: new Proxy({}, { get: (t, k) => { calls.push('localStorage.' + String(k)); return () => null; } }),
      sessionStorage: new Proxy({}, { get: (t, k) => { calls.push('sessionStorage.' + String(k)); return () => null; } }),
    };
    if (teacher) ctx.IS_TEACHER_MODE = true;
    ctx.window = ctx;
    try { vm.createContext(ctx); vm.runInContext(adapter, ctx); } catch (e) { calls.push('threw: ' + e.message); }
    return calls;
  };
  const none = runAdapter('https://example.test/index.html', false);
  const other = runAdapter('https://example.test/index.html?hif=1#ca-10', false);
  const teacher = runAdapter('https://example.test/index.html?teacher&fv=ca-10', true);
  const flagged = runAdapter('https://example.test/index.html?fv=ca-10', false);
  if (none.length) fail(`the adapter does something without fv= in the address: ${none.slice(0, 4).join(', ')}`);
  if (other.length) fail(`the adapter does something with another flag and no fv=: ${other.slice(0, 4).join(', ')}`);
  if (teacher.length) fail(`the adapter does something on the teacher console: ${teacher.slice(0, 4).join(', ')}`);
  if (!flagged.includes('setInterval')) fail('with ?fv= the adapter does not start waiting for sign-in (the recorder above may be blind)');
  const adCode = stripJsComments(adapter);
  for (const f of ['fingerview-core.js', 'fingerview-ui.js']) if (!adCode.includes(`loadScriptOnce('${f}')`)) fail(`the adapter must load ${f} with a literal loadScriptOnce('${f}') (tools/never-blocks.mjs and tools/lint.mjs read it)`);
  if (!/loadCss\('fingerview\.css'\)/.test(adCode)) fail("the adapter must load fingerview.css by its literal name");

  /* ── What the files may not do ── */
  const BANNED = [
    [/\b(localStorage|sessionStorage|indexedDB)\b/, 'touches storage'],
    [/firebase|firestore|ensureDb\b|\.collection\(/i, 'names Firebase or Firestore'],
    [/getUserMedia|getDisplayMedia|coachAcquireMic|mediaDevices/, 'asks for the microphone, the camera or the screen'],
    [/\bfetch\(|XMLHttpRequest|sendBeacon/, 'sends a request'],
    [/https?:\/\//, 'names an outside address'],
    [/new\s+(window\.)?(webkit)?AudioContext|createBufferSource\(|createOscillator\(/, "makes sound its own way (playNote() is the only door)"],
  ];
  for (const f of FV_FILES) {
    const code = f.endsWith('.css') ? read(f).replace(/\/\*[\s\S]*?\*\//g, '') : stripJsComments(read(f));
    for (const [re, what] of BANNED) { const m = re.exec(code); if (m) fail(`${f} ${what}: "${m[0]}"`); }
  }

  /* ── FV_DEFAULTS and the stage colours, RUN ── */
  let defaults = null, stage = null, shake = null, bend = null, close = null, lead = null;
  try {
    const ctx = {}; ctx.self = ctx; vm.createContext(ctx);
    vm.runInContext(read('fingerview-core.js') + '\n;globalThis.__l = FV_CORE.FV_LEAD;', ctx);
    lead = ctx.__l;
  } catch (e) { fail('fingerview-core.js could not be run in a vm: ' + e.message); }
  try {
    const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(read('fingerview-ui.js') + '\n;globalThis.__d = JSON.stringify(FV_DEFAULTS); globalThis.__s = FV_STAGE; globalThis.__k = JSON.stringify(FV_SHAKE); globalThis.__b = JSON.stringify(FV_BEND); globalThis.__c = JSON.stringify(FV_CLOSE);', ctx);
    defaults = ctx.__d; stage = ctx.__s; shake = ctx.__k; bend = ctx.__b; close = ctx.__c;
  } catch (e) { fail('fingerview-ui.js could not be run in a vm: ' + e.message); }
  try {
    const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(read('fingerview-game.js') + '\n;globalThis.__g = JSON.stringify(FV_GAME); globalThis.__r = JSON.stringify(FV_DRILL);', ctx);
    if (ctx.__g !== FV_GAME_PIN) fail(`FV_GAME (fingerview-game.js) changed.\n      want: ${FV_GAME_PIN}\n      have: ${ctx.__g}\n      What's Next?'s numbers are what a student meets: rerun node tools/fvgame-e2e.mjs, then re-pin FV_GAME_PIN with a reason in the commit`);
    if (ctx.__r !== FV_DRILL_PIN) fail(`FV_DRILL (fingerview-game.js) changed.\n      want: ${FV_DRILL_PIN}\n      have: ${ctx.__r}\n      The two-chord drill's chords and speed ladder (its directions name roundBars, stepBpm and topBpm): rerun node tools/fvgame-e2e.mjs, then re-pin FV_DRILL_PIN with a reason in the commit`);
  } catch (e) { fail('fingerview-game.js could not be run in a vm: ' + e.message); }
  if (defaults != null && defaults !== FV_DEFAULTS_PIN) fail(`FV_DEFAULTS changed.\n      want: ${FV_DEFAULTS_PIN}\n      have: ${defaults}\n      A default is Jonathan's call: re-pin FV_DEFAULTS_PIN (tools/checks/fingerview.mjs) only with his say-so, and say so in the commit`);
  if (stage && JSON.stringify(stage) !== FV_STAGE_PIN) fail(`FV_STAGE changed.\n      want: ${FV_STAGE_PIN}\n      have: ${JSON.stringify(stage)}\n      The stage's look is Jonathan's (2026-12-14): re-pin FV_STAGE_PIN (tools/checks/fingerview.mjs) only with his say-so`);
  /* String shake: small and short (Jonathan 2026-12-14, "less string vibration ... looks like the whole image is vibrating"). */
  if (bend != null && bend !== FV_BEND_PIN) fail(`FV_BEND changed.\n      want: ${FV_BEND_PIN}\n      have: ${bend}\n      How far a bent note's disc moves across the strings: re-pin FV_BEND_PIN (tools/checks/fingerview.mjs) with a reason in the commit`);
  if (lead && JSON.stringify(lead) !== FV_LEAD_PIN) fail(`FV_LEAD (fingerview-core.js) changed.\n      want: ${FV_LEAD_PIN}\n      have: ${JSON.stringify(lead)}\n      The bend curve is the sound's too: change leadPitchPlan (app/audio-ui.js) in the same edit (fingerview-proof section 12), then re-pin FV_LEAD_PIN`);
  if (lead && bend) {
    const vibSpacing = lead.vibCents / 200 * JSON.parse(bend).perStep;
    if (!(vibSpacing <= FV_VIB_MAX_SPACING)) fail(`vibrato moves a disc ${vibSpacing.toFixed(3)} of a string spacing (FV_LEAD.vibCents / 200 x FV_BEND.perStep): more than ${FV_VIB_MAX_SPACING}, the "subtle" limit next to FV_SHAKE (Jonathan 2026-12-14: the stage must not look like it shakes)`);
  }
  if (close != null && close !== FV_CLOSE_PIN) fail(`FV_CLOSE changed.\n      want: ${FV_CLOSE_PIN}\n      have: ${close}\n      The close camera: rerun node tools/fingerview-proof.mjs --camera, then re-pin FV_CLOSE_PIN (tools/checks/fingerview.mjs) with the numbers in the commit`);
  if (shake != null && shake !== FV_SHAKE_PIN) fail(`FV_SHAKE changed.\n      want: ${FV_SHAKE_PIN}\n      have: ${shake}\n      He asked for less string shake (2026-12-14): re-pin FV_SHAKE_PIN (tools/checks/fingerview.mjs) only with his say-so`);
  /* The canvas's CSS ground is the stage's own dark, so nothing flashes white before the first frame. */
  const fvCss = read('fingerview.css') || '';
  const stageCss = /\.fv-stage\{[^}]*background:\s*(#[0-9a-fA-F]{3,8})/.exec(fvCss);
  if (!stageCss) fail('fingerview.css: .fv-stage has no background colour');
  else if (stage && stageCss[1].toLowerCase() !== String(stage.bg).toLowerCase()) fail(`fingerview.css .fv-stage background is ${stageCss[1]}, FV_STAGE.bg is ${stage.bg}: the canvas's ground must be the stage's own dark (no white flash)`);

  /* ── Save video (Part 3): teacher only, its numbers pinned ── */
  let video = null;
  try {
    const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(read('fingerview-video.js') + '\n;globalThis.__v = JSON.stringify(FV_VIDEO);', ctx);
    video = ctx.__v;
  } catch (e) { fail('fingerview-video.js could not be run in a vm: ' + e.message); }
  if (video != null && video !== FV_VIDEO_PIN) fail(`FV_VIDEO changed.\n      want: ${FV_VIDEO_PIN}\n      have: ${video}\n      Re-pin FV_VIDEO_PIN (tools/checks/fingerview.mjs) only with a measured reason (syncSec: tools/fingerview-e2e.mjs --video) or Jonathan's say-so`);
  /* Of the Finger View files, only the teacher-only one records (the site's own Record and compare, app/cards-rec.js,
     has its own MediaRecorder; it is not Finger View's). */
  const recorderFiles = FV_FILES.filter(f => f.endsWith('.js') && /\bMediaRecorder\b|\bcaptureStream\b/.test(stripJsComments(read(f))));
  const strayRec = recorderFiles.filter(f => f !== 'fingerview-video.js');
  if (strayRec.length) fail(`MediaRecorder or captureStream appears in ${strayRec.join(', ')}: of the Finger View files only fingerview-video.js (teacher only) may record`);
  if (!recorderFiles.includes('fingerview-video.js')) fail('fingerview-video.js names no MediaRecorder or captureStream (the scan above may be blind)');
  const uiCode = stripJsComments(read('fingerview-ui.js'));
  const loads = uiCode.split('\n').filter(l => l.includes("'fingerview-video.js'"));
  if (loads.length !== 1 || !/^\s*if\(fvTeacher\(\)\) loadScriptOnce\('fingerview-video\.js'\)/.test(loads[0])) fail(`fingerview-ui.js must load fingerview-video.js in exactly one place, as "if(fvTeacher()) loadScriptOnce('fingerview-video.js')…" (found ${loads.length}: ${loads.map(l => l.trim().slice(0, 80)).join(' | ')})`);
  if (!/function fvTeacher\(\)\{ try \{ return isGatePreviewer\(\) && !isGuestUser\(\); \} catch\(e\)\{ return false; \} \}/.test(uiCode)) fail('fingerview-ui.js: fvTeacher() must be exactly isGatePreviewer() && !isGuestUser() (false when it throws): the teacher\'s account or the dev bypass');
  const slots = uiCode.split('\n').filter(l => l.includes('fv-video'));
  if (slots.length !== 1 || !/\(fvTeacher\(\) \? `<div class="fv-video"><\/div>` : ''\)/.test(slots[0])) fail('fingerview-ui.js must draw the Save video slot in one place, only when fvTeacher()');
  for (const f of ['fingerview-site-adapter.js', 'fingerview-core.js', 'index.html', 'sw.js', ...studentFiles]) {
    const src = read(f);
    if (src && src.includes('fingerview-video')) fail(`${f} names fingerview-video.js: only fingerview-ui.js loads it, for the teacher`);
  }
  const vidCode = stripJsComments(read('fingerview-video.js'));
  const mount = /function fvVideoMount\(\)\{([\s\S]*?)\n\}/.exec(vidCode);
  if (!mount || !/if\(!s \|\| !s\.ok \|\| !fvTeacher\(\)\) return;/.test(mount[1])) fail('fingerview-video.js: fvVideoMount() must return before drawing anything unless fvTeacher()');

  /* ── The proof tool ── */
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'fingerview-proof.mjs'), '--json'], { encoding: 'utf8', timeout: 120000 });
  const ms = Date.now() - t0;
  const pinLine = ((r.stdout || '').split('\n').find(l => l.startsWith('FV_PINS ')) || '').slice(8);
  let got = null; try { got = JSON.parse(pinLine); } catch { /* none */ }
  if (r.status !== 0 || !got) {
    fail(`tools/fingerview-proof.mjs failed (exit ${r.status})` + (r.error ? ': ' + r.error.message : '') + ' — replay: node tools/fingerview-proof.mjs');
    for (const l of ((r.stdout || '') + (r.stderr || '')).split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else {
    for (const [k, v] of Object.entries(FV_PROOF_PIN)) if (got[k] !== v) fail(`fingerview-proof's ${k} is ${got[k]}; pinned at ${v}: if a card changed on purpose, re-pin FV_PROOF_PIN (never lower one to hide a lost case)`);
    for (const k of Object.keys(got)) if (!(k in FV_PROOF_PIN)) fail(`fingerview-proof reports ${k} = ${got[k]}, which FV_PROOF_PIN does not pin`);
  }
  if (!bad) ok(`1ge: one door to Fretboard Animation, the song's button (fvCardButtonHtml), nothing else links to it (${scanned} student-side files and every i18n string read; the one stopCardAudio() line); the adapter is quiet without fv= and on the console (run 4 ways); `
    + `no storage, Firebase, microphone, request or second voice in its ${FV_FILES.length} files; FV_DEFAULTS, FV_VIDEO and the stage's dark palette (and its CSS ground) pinned; Save video teacher-only (one guarded load, recorder in 1 file); ${fvKeys} fv.* strings in both languages; `
    + `fingerview-proof: ${got['ca10.dot']} of 84 riff notes, ${got['single.ok']} of ${got['single.events']} single-note card notes, ${got['ca10.timing']} note times within 1 ms (${ms} ms)`);
}
