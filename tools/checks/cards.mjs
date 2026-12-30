/* tools/checks/cards.mjs — practice cards: the card data and player, keys, fold, full screen, loop and speed ladder,
   release day, record and compare, memory fade, song help.
   Sections: 1bf, 1gj, 1gk, 1eb, 1fe, 1fc, 1fj, 1ft, 1fm, 1db, 1ct, 1cr2, 1cr.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { meterAt, meterBreakIn, meterName, isMixed } from '../meter-changes.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { siteSource } from '../site-src.mjs';
import { appPage } from '../sim-app-page.mjs';
import { join } from 'node:path';
import { AUDIO_CACHE_NAME, AUDIO_HASH_CACHE_NAME } from '../sw-audio-map.mjs';
import vm from 'node:vm';
import { NO_CHECKLIST_CARDS, NO_CHECKLIST_EXTRA } from '../checks.mjs';
import { ROOT, ok, err, head, TALLY, cssRuleMap, loadConstObject, stripJsComments, jsFunctionBody } from './lib.mjs';
import { EC_OPEN_MIDI, EC_NOTE_NAMES, ecNorm, caChordProblems } from './activities.mjs';
import { techProblems } from '../lead-tech.mjs';
import { spawnSync } from 'node:child_process';

/* ════════════════════════════════════════════════════════════════════
   1bf. PRACTICE CARDS (view:'card' — Jonathan, 2026-09-27). The card's
   player follows the tab note by note over the real record, so a tab that
   doesn't add up to its bars puts the highlight on the wrong note, and a
   window past the end of the file plays silence. Checked here:
   - `card.track` is a SNIPPET_TRACKS key.
   - Sections: label/caption with _es twins; fromBar/bars (and optional
     reps) whole numbers; repLabel + _es when reps > 1; back to back with
     no gap or overlap (the loop runs from a tapped section to the end);
     each note's midi is what its string + fret sound and its name matches;
     each section's beats add up to bars x the track's beatsPerBar; the
     whole window lands inside the file (or its measured bars).
   - Checks: 2–6 of them, exactly one `levelUp` and it is the last; every
     numbered check has label + text with _es twins, the Level up text.
   - Help steps carry no snippet, drill or video (the card renders their
     text and tab only), and the renderer pins: both card builders call
     caCardBodyHtml (through their shared body, caCardBodyBlockHtml), the
     console preview calls it with preview:true, and
     every silencer that stops a snippet also stops a card (pcStop).
   ════════════════════════════════════════════════════════════════════ */
const PC_SHEET_AFTER_PIN = 0.1;   // PC_SHEET_SOLID_AFTER: the sheet dot stays filled this long after its beat is heard, under any &lead= (W17)
const PC_LEAD_PIN = 0;   // ON the heard beat: Jonathan, 2026-11-17 ("exactly on the beat and not ahead of it for everything"); it was 0.06 for one day
function checkPracticeCards(ctx) {
  head('1bf. Practice cards');
  let bad = 0, cards = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let appSrc = '', teacherSrc = '', TRACKS = {};
  try { appSrc = siteSource('app.js', ROOT); } catch { flag('app.js unreadable — 1bf cannot check this'); return; }
  try { teacherSrc = siteSource('teacher.js', ROOT); } catch { flag('teacher.js unreadable — 1bf cannot check this'); return; }
  try { TRACKS = loadConstObject(appSrc, 'SNIPPET_TRACKS'); } catch (e) { flag(`app.js: could not load SNIPPET_TRACKS — ${e.message}`); return; }
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  const has = v => v !== undefined && v !== null && v !== '';
  const twin = (where, o, f) => {
    if (!has(o && o[f])) flag(`${where}: missing "${f}"`);
    else if (!has(o[f + '_es'])) flag(`${where}: missing "${f}_es"`);
  };
  /* Recording versions (1cc): a version is a card of its own as far as
     bars, beats and the end of the track go, so it goes through every rule
     below as a virtual activity. */
  const cardViews = [];
  const helpSnips = [];   // help steps with a snippet: pcHelpHtml must draw it (the pin after the loop)
  for (const a of activities) {
    cardViews.push(a);
    if (a && a.view === 'card' && a.card && a.recordingVersions && typeof a.recordingVersions === 'object')
      for (const [r, v] of Object.entries(a.recordingVersions))
        cardViews.push({ ...a, id: a.id + ' [' + r + ']', card: { ...a.card, ...(v && v.card), track: v && v.track }, __rec: true });
    /* Card views (1er): each of a card's other views goes through the same rules AS IT IS DRAWN (W23 R1-5): the
       app's own caCardViewCard builds it (the card's display fields dropped, the view's put in, chordGrid on for
       Chords only), so a Tab view is checked without the host's chordGrid and a Chords view with it. */
    /* A card with recordings too (BOTH SWITCHES, 1er): each recording's views, over that recording's card. */
    const viewHosts = a && a.view === 'card' && a.card ? [['', a.card]] : [];
    if (viewHosts.length && a.recordingVersions && typeof a.recordingVersions === 'object')
      for (const [r, v] of Object.entries(a.recordingVersions)) if (v && v.card && v.card.otherViews) viewHosts.push([' [' + r + ']', { ...a.card, ...v.card, track: v.track }]);
    for (const [rt, hc] of viewHosts) if (hc.otherViews && typeof hc.otherViews === 'object')
      for (const nm of Object.keys(hc.otherViews)) {
        let vc = null;
        try { vc = ctx ? vm.runInContext('caCardViewCard', ctx)(hc, nm) : null; } catch (e) { flag(`${a.id}${rt} [view ${nm}]: caCardViewCard() threw ${e.message}`); continue; }
        if (!vc || !Array.isArray(vc.sections)) { flag(`${a.id}${rt} [view ${nm}]: caCardViewCard() is not in the app script (or the 0b context is unavailable): 1bf cannot check the view as it is drawn`); continue; }
        cardViews.push({ ...a, id: a.id + rt + ' [view ' + nm + ']', card: vc, __rec: true, __view: nm });
      }
  }
  let viewsDrawn = 0;
  for (const a of cardViews) {
    if (!a || a.view !== 'card' || !a.card) continue;
    if (!a.__rec) cards++;
    const c = a.card, w = a.id;
    /* A view as drawn (W23 R1-5): Chords is a chord grid, and every section of it that is not chordGrid:false holds
       only chords and rests, each starting on an eighth (the grid's columns; three to a beat on a 6/8 track), the
       rules 1bv holds for the cards whose OWN view is a grid; Tab is drawn note by note (no chordGrid); Lyrics is a
       sheet. */
    if (a.__view) {
      viewsDrawn++;
      const trv = TRACKS[c.track];
      const perBeatOf = sec => trv && sec && meterAt(trv, sec.fromBar).countSix ? 3 : 2;   // the section's own meter (METER CHANGES)
      if (a.__view === 'chords') {
        if (c.chordGrid !== true) flag(`${w}: a Chords view drawn without card.chordGrid — it would not be a chord grid`);
        else (c.sections || []).forEach((sec, si) => {
          if (!sec || sec.chordGrid === false) return;
          let at = 0;
          const perBeat = perBeatOf(sec);
          (sec.notes || []).forEach((n, ni) => {
            if (!n.rest && !Array.isArray(n.frets)) flag(`${w} · card.sections[${si}] · notes[${ni}]: a single note in a Chords view — a chord-grid section holds only chords and rests`);
            if (Math.abs(at * perBeat - Math.round(at * perBeat)) > 1e-6) flag(`${w} · card.sections[${si}] · notes[${ni}]: starts at beat ${at}, between two eighth-note columns of the chord grid`);
            at += n.beats > 0 ? n.beats : 1;
          });
        });
      } else if (a.__view === 'tab' && c.chordGrid) flag(`${w}: a Tab view drawn with card.chordGrid on — it would draw the chord grid, not the tab`);
      else if (a.__view === 'lyrics' && !c.sheet) flag(`${w}: a Lyrics view drawn with no card.sheet`);
    }
    const tr = TRACKS[c.track];
    if (!tr) { flag(`${w}: card.track "${c.track}" is not in SNIPPET_TRACKS (have: ${Object.keys(TRACKS).join(', ')})`); continue; }
    if (has(c.caption) && !has(c.caption_es)) flag(`${w}: card.caption has no caption_es`);
    const secs = Array.isArray(c.sections) ? c.sections : [];
    if (!secs.length) flag(`${w}: card.sections should be a non-empty array`);
    let nextBar = null, endBar = 0;
    secs.forEach((sec, si) => {
      const sw = `${w} · card.sections[${si}]`;
      if (!sec || typeof sec !== 'object') { flag(`${sw}: not an object`); return; }
      twin(sw, sec, 'label');
      twin(sw, sec, 'caption');
      const reps = sec.reps === undefined ? 1 : sec.reps;
      if (!Number.isInteger(sec.fromBar) || sec.fromBar < 1) { flag(`${sw}: fromBar "${sec.fromBar}" is not a bar number — bars count from 1`); return; }
      if (!Number.isInteger(sec.bars) || sec.bars < 1) { flag(`${sw}: bars "${sec.bars}" is not a positive whole number`); return; }
      if (!Number.isInteger(reps) || reps < 1) { flag(`${sw}: reps "${sec.reps}" is not a positive whole number`); return; }
      if (reps > 1) twin(sw, sec, 'repLabel');
      if (nextBar !== null && sec.fromBar !== nextBar) flag(`${sw}: starts at bar ${sec.fromBar}, but the section before it ends at bar ${nextBar - 1} — sections run back to back`);
      nextBar = sec.fromBar + sec.bars * reps;
      endBar = nextBar - 1;
      const notes = Array.isArray(sec.notes) ? sec.notes : [];
      if (!notes.length) { flag(`${sw}: notes should be a non-empty array`); return; }
      let beats = 0;
      notes.forEach((n, ni) => {
        const nw = `${sw} · notes[${ni}]`;
        if (n && n.rest === true) {
          // A rest (ca-41's verses, 2026-10-25): beats and nothing else.
          if ('string' in n || 'fret' in n || 'frets' in n || 'midi' in n || 'note' in n) flag(`${nw}: a rest carries beats only — no string, fret, frets, midi or note`);
          if (!(n.beats > 0)) flag(`${nw}: a rest needs beats (a positive number)`);
          beats += n.beats > 0 ? n.beats : 0;
          return;
        }
        if (n && Array.isArray(n.frets)) {
          // A power chord on the card (ca-29..ca-33): same checks as a step tab's chord.
          caChordProblems(n).forEach(p => flag(`${nw}: ${p}`));
          if ('beats' in n && !(n.beats > 0)) flag(`${nw}: beats "${n.beats}" is not a positive number`);
          beats += n.beats > 0 ? n.beats : 1;
          return;
        }
        if (!n || !/^[eBGDAE]$/.test(n.string || '') || !Number.isInteger(n.fret) || n.fret < 0) { flag(`${nw}: needs a string (e/B/G/D/A/E) and a whole-number fret`); return; }
        const want = EC_OPEN_MIDI[n.string] + n.fret;
        if (n.midi !== want) flag(`${nw}: midi ${n.midi} is not ${n.string}-string fret ${n.fret} (${want})`);
        if (ecNorm(n.note) !== EC_NOTE_NAMES[want % 12]) flag(`${nw}: note "${n.note}" is not ${n.string}-string fret ${n.fret} (${EC_NOTE_NAMES[want % 12]})`);
        if ('beats' in n && !(n.beats > 0)) flag(`${nw}: beats "${n.beats}" is not a positive number`);
        beats += n.beats > 0 ? n.beats : 1;
      });
      // Lead technique on a note (bend, release, prebend, vibrato, into: LEAD MARKS, app/cards-lead.js; rules in tools/lead-tech.mjs).
      techProblems(notes).forEach(p => flag(`${sw} · ${p}`));
      if ('rows' in sec) {
        // Notes per tab row (pcTabHtml): must account for every note, or the renderer ignores it silently.
        const okRows = Array.isArray(sec.rows) && sec.rows.length > 0 && sec.rows.every(r => Number.isInteger(r) && r > 0 && r <= 12);
        if (!okRows) flag(`${sw}: rows must be a list of whole numbers from 1 to 12 (notes per tab row)`);
        else if (sec.rows.reduce((x, y) => x + y, 0) !== (sec.notes || []).length) flag(`${sw}: rows add up to ${sec.rows.reduce((x, y) => x + y, 0)}, but the section has ${(sec.notes || []).length} notes — the tab would fall back to even rows`);
      }
      if ('rowLabels' in sec || 'rowLabels_es' in sec) {
        // A line over each row (the lyric — ca-35). pcTabHtml drops the
        // labels silently unless there is exactly one per row, and Spanish
        // needs its own list like every other display string.
        const n = Array.isArray(sec.rows) ? sec.rows.length : -1;
        for (const f of ['rowLabels', 'rowLabels_es']) {
          const v = sec[f];
          if (!Array.isArray(v) || v.length !== n || v.some(x => typeof x !== 'string' || !x.trim()))
            flag(`${sw}: ${f} must be a list of ${n < 0 ? 'strings, one per row — and the section needs rows' : `${n} non-empty strings, one per row`}`);
        }
      }
      /* METER CHANGES (app/cards.js): a section is one meter, its own; the beats it adds up to are that meter's. */
      const brk = meterBreakIn(tr, sec.fromBar, sec.fromBar + sec.bars * reps - 1);
      if (brk) flag(`${sw}: bars ${sec.fromBar}-${sec.fromBar + sec.bars * reps - 1} cross ${c.track}'s meter change at bar ${brk} — a section is one meter: end it at bar ${brk - 1}`);
      const secMeter = meterAt(tr, sec.fromBar);
      const wantBeats = sec.bars * secMeter.beatsPerBar;
      if (Math.abs(beats - wantBeats) > 1e-6) flag(`${sw}: notes add up to ${beats} beats, but ${sec.bars} bar${sec.bars === 1 ? '' : 's'} of ${c.track}${isMixed(tr) ? ` (${meterName(secMeter)} here)` : ''} is ${wantBeats} — the highlight would drift off the music`);
    });
    if (secs.length && endBar) {
      if (Array.isArray(tr.barTimes) && tr.barTimes.length > 1) {
        if (endBar > tr.barTimes.length - 1) flag(`${w}: the card runs to bar ${endBar}, past the last measured bar of ${c.track} (${tr.barTimes.length - 1})`);
      } else {
        const end = Number(tr.anchor) + endBar * tr.beatsPerBar * 60 / tr.feltBpm;
        if (end > Number(tr.durationSec)) flag(`${w}: the card runs to bar ${endBar}, ${end.toFixed(1)}s — past the end of ${c.track} (${tr.durationSec}s)`);
      }
    }
    const checks = Array.isArray(c.checks) ? c.checks : [];
    if (checks.length < 2 || checks.length > 6) flag(`${w}: card.checks has ${checks.length} — a card has 2–6 checks`);
    const lvl = checks.map((x, i) => (x && x.levelUp) ? i : -1).filter(i => i >= 0);
    /* A card with `rounds` (ca-54, the speed ladder, 2026-11-24) is the one exception: record speed is its target, so its
       last round's check is a plain check and it has no Level up (1fc pins which cards carry rounds). */
    if (c.rounds) { if (lvl.length) flag(`${w}: a rounds card ends on its last round's check — it has no levelUp check`); }
    else if (lvl.length !== 1 || lvl[0] !== checks.length - 1) flag(`${w}: card.checks needs exactly one levelUp check, and it goes last`);
    // `slot` pinned a check's tick key (`<id>:c<slot or index>`) while cards had checklists. Nothing reads those
    // ticks since 2026-11-10, but saved ones stay in progress: keep two checks off one key all the same.
    const tickSlots = checks.map((x, ci) => (x && Number.isInteger(x.slot)) ? x.slot : ci);
    if (new Set(tickSlots).size !== tickSlots.length) flag(`${w}: two checks share a tick key — fix the slot numbers`);
    checks.forEach((x, ci) => {
      const cw = `${w} · card.checks[${ci}]`;
      if (!x || typeof x !== 'object') { flag(`${cw}: not an object`); return; }
      twin(cw, x, 'text');
      if (!x.levelUp) twin(cw, x, 'label');
      if ('levelUp' in x && x.levelUp !== true) flag(`${cw}: levelUp should be true or left off`);
      if ('slot' in x && !(Number.isInteger(x.slot) && x.slot >= 0)) flag(`${cw}: slot must be a whole number, 0 or more`);
      /* `card: '<id>'` — the Level up opens another practice card instead
         of the Song Journey page (caCardLinkHtml in app.js). */
      if ('card' in x) {
        const to = activities.find(b => b && b.id === x.card);
        if (!x.levelUp) flag(`${cw}: card: only renders on the Level up check`);
        else if (!to || to.view !== 'card' || !to.card) flag(`${cw}: card: '${x.card}' is not a practice card in class-activities.js — the button would never render`);
        else if (x.card === a.id) flag(`${cw}: card: points at its own activity`);
      }
    });
    /* The help ladder (pcHelpHtml) draws a step's text, tab and snippet (the snippet since 2026-12-07, ca-35: the old
       ca-34's intro and outro with the band); a drill or a video would vanish. */
    (a.steps || []).forEach((st, si) => {
      if (st && (st.drill || st.video)) flag(`${w} help step ${si + 1}: a practice card's help steps render their text, tab and snippet only — move the ${st.drill ? 'drill' : 'video'} or drop it`);
      if (st && st.snippet) helpSnips.push(`${w} help step ${si + 1}`);
    });
  }
  // Renderer pins, comments stripped (the 1ak lesson).
  const body = (src, fn) => { const b = jsFunctionBody(src, fn); return b === null ? null : stripJsComments(b); };
  // The two student card builders share one body, caCardBodyBlockHtml
  // (2026-10-25), and that body is what calls caCardBodyHtml(a).
  if (helpSnips.length) {
    const help = body(appSrc, 'pcHelpHtml');
    if (help === null || !/buildSnippet\(\s*st\.snippet\b/.test(help)) flag(`app.js: pcHelpHtml() no longer draws a help step's snippet (buildSnippet(st.snippet, …)) — ${helpSnips.join(', ')} would lose the band`);
  }
  const blk = body(appSrc, 'caCardBodyBlockHtml');
  if (blk === null) flag('app.js: no caCardBodyBlockHtml() found — 1bf cannot tell whether students get the practice card');
  else if (!/caCardBodyHtml\(\s*a\s*\)/.test(blk)) flag('app.js: caCardBodyBlockHtml() never calls caCardBodyHtml(a) — a practice card would render empty');
  for (const fn of ['caActivityCardHtml', 'caHeroCardHtml']) {
    const b = body(appSrc, fn);
    if (b === null) flag(`app.js: no ${fn}() found — 1bf cannot tell whether students get the practice card`);
    else if (!/caCardBodyBlockHtml\(\s*a\s*,/.test(b)) flag(`app.js: ${fn}() never calls caCardBodyBlockHtml(a, …) — a practice card would render empty there`);
  }
  const tb = body(teacherSrc, 'renderTeacherActivityDetail');
  if (tb === null || !/caCardBodyHtml\(\s*a\s*,\s*\{\s*preview\s*:\s*true\s*\}\s*\)/.test(tb)) flag('teacher.js: renderTeacherActivityDetail() must call caCardBodyHtml(a,{preview:true}) — the console preview would not show the practice card');
  /* …and by RENDERING (2026-10-25). A source pin can't see a wrong
     argument (the hero passing false for `card`), an inverted `card ?` or
     a call left inside a comment — all three stayed green. So both student
     builders render a practice card, which must come out as the card
     (class="pc", no step ladder), and an ordinary activity, which must come
     out as its ladder (class="ca-steps", no card). */
  if (!ctx) flag('1bf cannot render the card builders — the 0b render context is unavailable');
  else {
    const acts = vm.runInContext('window.CLASS_ACTIVITIES || []', ctx);
    const pcA = acts.find(a => a.view === 'card' && a.card && a.kind !== 'check');
    const ladA = acts.find(a => a.view !== 'card' && a.kind !== 'check' && (a.steps || []).length);
    if (!pcA || !ladA) flag(`1bf found ${pcA ? '' : 'no practice card'}${!pcA && !ladA ? ' and ' : ''}${ladA ? '' : 'no ordinary activity'} to render`);
    else for (const fn of ['caActivityCardHtml', 'caHeroCardHtml']) {
      const draw = a => { try { return String(vm.runInContext(fn, ctx)(a)); } catch (e) { return `THREW ${e.message}`; } };
      const c = draw(pcA), l = draw(ladA);
      if (!/class="pc"/.test(c) || /class="ca-steps"/.test(c)) flag(`app.js: ${fn}(${pcA.id}) does not draw the practice card${c.startsWith('THREW') ? ` (${c})` : ''} — expected class="pc" and no step ladder`);
      if (!/class="ca-steps"/.test(l) || /class="pc"/.test(l)) flag(`app.js: ${fn}(${ladA.id}) does not draw its step ladder${l.startsWith('THREW') ? ` (${l})` : ''} — expected class="ca-steps" and no practice card`);
    }
  }
  for (const fn of ['stopCardAudio', 'playSequence', 'renderClassActivities']) {
    const b = body(appSrc, fn);
    if (b === null || !/\bpcStop\(\)/.test(b)) flag(`app.js: ${fn}() must call pcStop() beside snipStop() — a practice card's song would keep playing under other sound`);
    /* 2026-12-09: a quick song's recording (app/quicksongs.js) is stopped by the same three. */
    if (b === null || !/\bqsStop\(\)/.test(b)) flag(`app.js: ${fn}() must call qsStop() beside pcStop() — a quick song's recording would keep playing under other sound`);
  }
  /* THE LEAD (app/cards.js, 2026-11-16): every highlight PC_LEAD before the HEARD beat. Pinned by running the page's
     own functions: the default with no ?snipcal=1&lead= override, the cursor's shift from the decoder at two rates,
     and the sheet dot still filled when the beat is heard at every tempo from 50 to 200 BPM. A new number is
     Jonathan's (he picks it by eye with the override): re-pin PC_LEAD_PIN, LEAD_PINS in tools/playalong-loop.mjs and
     SMOKE_PC_LEAD in tools/smoke.mjs. */
  let leadSaid = '';
  if (ctx) {
    try {
      /* W17 (2026-11-17): pcLeadBars is probed, not only pcLeadShift: it is what pcFrame calls. Its expected value is
         worked out here from the pinned lead, the latency and snipBarsAt (the clock), never from pcLeadBars or
         pcLeadShift: at two rates, with a URL lead, and on both sides of where the pass began (st.passFrom). The sheet
         dot's floor (lead + PC_SHEET_SOLID_AFTER) never acts at PC_LEAD 0; it acts under ?snipcal=1&lead=, so the
         hollow count runs at every lead the override allows (0, 100, 200, 300 ms), where the dot can be (0.9 beat). */
      const L = vm.runInContext(`(() => { const lat = snipLatency(), r = rate => pcLeadShift({ dataset: { rate: String(rate) } });
        const PIN = ${PC_LEAD_PIN}, was = window.__pcLead;
        const a = (window.CLASS_ACTIVITIES || []).find(x => x.view === 'card' && x.card && x.kind !== 'check' && !x.card.wholeSong);
        const Lay = pcLayout(a), win = pcWindow(Lay, false), bars = [];
        const want = (rate, lead, ct, from) => { const rd = snipBarsAt(win, ct + (lead - lat) * rate); return rd < from && snipBarsAt(win, ct) >= from - 1e-6 ? from : rd; };
        const probe = (rate, lead, ct, from) => { const st = { win, root: { dataset: { rate: String(rate) } }, passFrom: from }; if (lead === PIN) delete window.__pcLead; else window.__pcLead = lead;
          const got = pcLeadBars(st, ct), exp = want(rate, lead, ct, from); if (!(Math.abs(got - exp) < 1e-9)) bars.push(\`rate \${rate}, lead \${lead * 1000} ms, decoder \${ct.toFixed(3)} s, pass from bar \${from}: pcLeadBars \${got.toFixed(4)}, expected \${exp.toFixed(4)}\`); };
        let n = 0;
        try {
          const B2 = snipTimeAtBars(win, 2);
          for (const rate of [1, 0.8]) for (const lead of [PIN, 0.2]) for (const dt of [-0.3, -0.01, 0.01, 0.05, 0.3]) { probe(rate, lead, B2 + dt, 0); probe(rate, lead, B2 + dt, 2); n += 2; }
        } finally { if (was === undefined) delete window.__pcLead; else window.__pcLead = was; }
        let hollow = 0, tried = 0;
        try { for (const lead of [0, 0.1, 0.2, 0.3]) { window.__pcLead = lead; for (let bpm = 50; bpm <= 200; bpm += 5) { const b = 60 / bpm; if (0.9 * b <= lead + ${PC_SHEET_AFTER_PIN}) continue; tried++; if (!(pcSheetSolidSec(b) >= lead + ${PC_SHEET_AFTER_PIN} - 1e-9)) hollow++; } } }
        finally { if (was === undefined) delete window.__pcLead; else window.__pcLead = was; }
        return { lead: pcLead(), override: typeof window.__pcLead, lat, s1: r(1), s08: r(0.8), hollow, tried, bars, n, card: a && a.id }; })()`, ctx);
      if (L.lead !== PC_LEAD_PIN || L.override !== 'undefined') flag(`app/cards.js: pcLead() reads ${L.lead} s (window.__pcLead is ${L.override}); pinned ${PC_LEAD_PIN} s with no URL override — PC_LEAD is Jonathan's number (THE LEAD)`);
      if (Math.abs(L.s1 - (PC_LEAD_PIN - L.lat)) > 1e-9 || Math.abs(L.s08 - (PC_LEAD_PIN - L.lat) * 0.8) > 1e-9) flag(`app/cards.js: pcLeadShift() is ${L.s1} s at rate 1 and ${L.s08} at 0.8; THE LEAD wants (PC_LEAD - snipLatency()) x rate = ${(PC_LEAD_PIN - L.lat).toFixed(3)} and ${((PC_LEAD_PIN - L.lat) * 0.8).toFixed(3)}`);
      if (L.bars.length) flag(`app/cards.js: pcLeadBars (what pcFrame reads) is off THE LEAD at ${L.bars.length} of ${L.n} probes on ${L.card}: ${L.bars.slice(0, 2).join('; ')}`);
      if (L.hollow) flag(`app/cards-sheet.js: the lyric sheet's dot goes hollow less than ${PC_SHEET_AFTER_PIN * 1000} ms after its beat is heard at ${L.hollow} of ${L.tried} (lead, tempo) pairs from 0 to 300 ms and 50 to 200 BPM (pcSheetSolidSec's floor of lead + PC_SHEET_SOLID_AFTER)`);
      leadSaid = `; every highlight ${L.lead * 1000} ms before the heard beat (the cursor reads ${((L.s1) * 1000).toFixed(0)} ms from the decoder at rate 1; pcLeadBars on THE LEAD at ${L.n} of ${L.n} probes), the sheet dot filled through the heard beat at ${L.tried} of ${L.tried} (lead, tempo) pairs`;
    } catch (e) { flag('1bf could not run THE LEAD (pcLead / pcLeadShift / pcLeadBars / pcSheetSolidSec): ' + e.message); }
    /* W17: a lap starts a new pass, so st.passFrom goes back to the looped section's first bar on BOTH lap paths of
       pcFrame (the spare's handoff and the seek). Run pcFrame across the end of the window with a pass that began a
       lap later (a lyric-sheet tap starts at rep > 0) and read st.passFrom after the lap. */
    try {
      const P = vm.runInContext(`(() => {
        const a = (window.CLASS_ACTIVITIES || []).find(x => x.view === 'card' && x.card && x.kind !== 'check' && !x.card.wholeSong);
        if (!a) return { none: true };
        const Lay = pcLayout(a), win = pcWindow(Lay, false), start = Lay.sections[0].fromBar - Lay.firstBar, out = [];
        const AudioWas = Audio, setWas = setTimeout, rafWas = requestAnimationFrame, timers = [];
        const fakeAudio = () => ({ currentTime: 0, paused: false, ended: false, seeking: false, readyState: 4, playbackRate: 1, src: 'x.mp3', muted: false,
          play(){ return Promise.resolve(); }, pause(){}, load(){}, addEventListener(){}, removeEventListener(){}, removeAttribute(){}, setAttribute(){} });
        Audio = function(){ return fakeAudio(); }; setTimeout = (fn) => { timers.push(fn); return timers.length; }; requestAnimationFrame = () => 0;
        const root = { isConnected: true, dataset: {}, querySelector(){ return null; }, querySelectorAll(){ return []; }, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } } };
        try {
          for (const path of ['seek', 'spare']) {
            const audio = fakeAudio();
            const st = { root, L: Lay, audio, win, loopFrom: 0, fromRep: 1, wholeSong: false, sheet: false, raf: 0, timers: [], lastBeat: -1, counting: false, si: -1, seq: -1, rep: -1, beat: -1, key: '', row: null,
                         loopSi: -1, build: null, laps: 0, spare: null, passFrom: start + Lay.sections[0].bars };
            pcState = st; timers.length = 0;
            if (path === 'spare') { const sp = fakeAudio(); sp.currentTime = pcLoopStart(st); st.spare = sp; audio.currentTime = pcLoopEnd(st) - 0.05; }
            else audio.currentTime = pcLoopEnd(st) - 0.01;
            pcFrame();
            for (let i = 0; i < timers.length && i < 20; i++) timers[i]();
            const lapped = path === 'spare' ? st.audio !== audio : audio.currentTime < pcLoopEnd(st) - 1;
            out.push({ path, lapped, passFrom: st.passFrom, want: start });
          }
        } finally { Audio = AudioWas; setTimeout = setWas; requestAnimationFrame = rafWas; pcState = null; }
        return { card: a.id, out }; })()`, ctx);
      if (P.none) flag('1bf found no looping practice card to run a lap through pcFrame');
      else for (const o of P.out) {
        if (!o.lapped) flag(`1bf: pcFrame did not lap on ${P.card} by the ${o.path} path — the passFrom test cannot see a lap`);
        else if (o.passFrom !== o.want) flag(`app/cards.js: after a lap by the ${o.path} path, st.passFrom is ${o.passFrom} on ${P.card}; a lap starts a new pass at the section's first bar (${o.want}), or the cursor holds on the old pass's first bar for a frame (THE LEAD)`);
      }
      if (!P.none && P.out.every(o => o.lapped && o.passFrom === o.want)) leadSaid += `; st.passFrom back at the lap's first bar on both lap paths (seek, spare)`;
    } catch (e) { flag('1bf could not run a lap through pcFrame (the passFrom reset): ' + e.message); }
    /* W17: &lead= (app/boot.js) is read only with snipcal=1, and capped at 300 ms. The block that reads the URL is run
       in its own small context against made-up addresses. */
    try {
      const bootSrc = siteSource('app.js', ROOT);
      const i0 = bootSrc.indexOf('function snipUrlParam('), i1 = bootSrc.indexOf('function devBypass(', i0);
      if (i0 < 0 || i1 < 0) flag('1bf: could not find the URL block in app/boot.js (snipUrlParam ... devBypass) — the &lead test cannot run');
      else {
        const leadAt = href => { const w = { location: { href } }; w.window = w; vm.createContext(w); vm.runInContext(bootSrc.slice(i0, i1), w); return w.__pcLead; };
        const cases = [['https://x/index.html?lead=200#class-activities', undefined], ['https://x/index.html#class-activities?snipcal=0&lead=200', undefined],
          ['https://x/index.html?snipcal=1&lead=200', 0.2], ['https://x/index.html#class-activities?snipcal=1&lead=900', 0.3],
          ['https://x/index.html?snipcal=1&lead=300', 0.3], ['https://x/index.html?snipcal=1&lead=', undefined], ['https://x/index.html?snipcal=1&lead=-5', undefined]];
        const off = cases.filter(([h, w]) => leadAt(h) !== w);
        if (off.length) flag(`app/boot.js: &lead= read wrong at ${off.length} of ${cases.length} addresses: ${off.slice(0, 2).map(([h, w]) => `${h.replace('https://x/', '')} gave ${leadAt(h)}, expected ${w}`).join('; ')} (only with snipcal=1, at most 300 ms)`);
        else leadSaid += `; &lead= read only with snipcal=1 and capped at 300 ms (${cases.length} of ${cases.length} addresses)`;
      }
    } catch (e) { flag('1bf could not run the &lead= URL block: ' + e.message); }
  }
  /* METER CHANGES (app/cards.js, 2026-12-18): a made-up 4/4 - 6/8 - 4/4 card through the real grid, cursor, click,
     count-in, sheet and Fretboard Animator code, and every one-meter card's cursor against the code before it
     (tools/meter-change-proof.mjs, about a second). */
  {
    const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'meter-change-proof.mjs'), '--json'], { encoding: 'utf8', timeout: 120000 });
    let got = null; try { got = JSON.parse(((r.stdout || '').trim().split('\n').filter(l => l.startsWith('{')).pop()) || ''); } catch { /* none */ }
    if (r.status !== 0 || !got || got.fails) {
      flag(`tools/meter-change-proof.mjs failed (exit ${r.status}) — a song card that changes meter would count wrong; replay: node tools/meter-change-proof.mjs`);
      for (const l of ((r.stdout || '') + (r.stderr || '')).split('\n').filter(l => /✗|Error/.test(l)).slice(0, 6)) console.log(`      ${l}`);
    } else leadSaid += `; a meter change: ${got.passes} proofs on a 4/4-6/8-4/4 card (${got.clicks} clicks on the beat map), ${got.cards} one-meter cards' cursor as before`;
  }
  if (cards === 0) { flag('1bf found no practice card — it cannot see what it is supposed to guard'); return; }
  if (bad === 0) ok(`${cards} practice card${cards === 1 ? '' : 's'} — sections add up to their bars and land inside the track, one Level up each, both renderers and every silencer wired; ${viewsDrawn} card views checked as drawn (caCardViewCard: Chords a grid of chords and rests on the eighths, Tab no grid, Lyrics a sheet)${leadSaid}`);
}
/* 1cr. AN OPEN ACTIVITY FILLS THE PAGE (Jonathan, 2026-11-10: "an open
   activity should fill the page"). With a card open on the In class page the
   site header and the left menu fold away, full screen or not
   (body.ca-fold); full screen adds only the zoom (body.ca-full). The rail's
   tools go with the rail, so the open card's bar carries three round copies
   of them (Tuner, Timer, Metro; the fourth, Record, was removed with the
   dock's button 2026-11-14) before Print and Full screen, each
   running the dock's own togglePopup(). Runs the REAL caSyncSolo(),
   caSyncTopbar() and caBarTool() in the 0b render context (a card open, a
   card open in full screen, no card), and reads the real styles.css rules
   that do the folding. tools/smoke.mjs (foldWalk) clicks it all in a real
   browser. Pinned: 21 assertions (22 with the Record button).
   Look 1 (Jonathan, 2026-11-17): an open Focus ladder past its path picker
   fills the screen (body.ca-wide, set by the real caSyncSolo); a practice
   card, an exit check and the path picker do not, and keep the 1000px
   column. styles.css lifts the column only under body.ca-wide and pins the
   open step's Got it row (.ca-focus-nav) to the bottom, position:fixed.
   tools/smoke.mjs (wideStepWalk) presses Got it in a real browser and
   checks the button did not move. 28 assertions since then. */
const FOLD_ASSERTS = 28;
/* 1db. THE PRACTICE-CARD KEYS AND THE TICK POP (2026-11-13).
   Keys (KEYS in app/cards.js): Space or K press the card's Play / Stop, the
   arrows its Previous / Next pager (stopped) or the neighbouring section chip
   (playing), < , > . one stop of its own speed control, each by calling the
   function that control already calls. Nothing while typing or on an
   <audio> / <video> player, with Ctrl / Cmd / Alt, on a repeat, in teacher
   mode, in a dialog, the drawer, a tool popup (metronome, timer, tuner),
   the video viewer, the live quiz's join banner, the search panel,
   with a "Turn on the microphone" panel on screen, a live mic or a
   Call-the-chord round; Space on a focused button / link / summary keeps its
   meaning; with two cards on screen only the playing one, else the last
   touched, answers; an untouched card answers only while its player is in
   the window; Shift + Space / an arrow / K is the page's (< and > need
   Shift). After a POINTER press on a card control the focus is let go once
   the press is over, in the mouse order (focus, pointerup, click) and the
   touchscreen order (pointerup, a turn, focus, click): pcKeyPointerUp and
   pcKeyClick, so Space then plays or stops instead of pressing that control
   again; a control reached with Tab (its Enter / Space click included), a
   text field, a control outside the cards and the preview keep it (the
   page's blur() hands the focus back to <body>, as Chrome's does). The tick pop (TICK POP in
   app/lesson.js): a lesson step's "Mark done" and a checklist "I've got it!"
   turned ON get .tick-pop on that one tick (the band's pill when One-step view
   hid the row), never on an untick, a peeked set, a refused Coach gate or
   under reduced motion, and it comes off on the element's own animationend or
   TICK_POP_MS; a pop that throws comes after the tick was handed to the save
   (checklist and step), and tickPop(null / {} / a throwing element) never
   throws. Run on the REAL pcKeydown / toggleStepDone / toggleSkill /
   coachGateMarkAnyway in the 0b render context, on a small page (DB_PAGE_TEST
   below: elements, selectors, layout = not hidden / not in a closed details /
   not a collapsed step in One-step view) with the pc* control functions
   recorded and a fake clock. The same click sequence is run with the pop
   switched off: what is left to save must be identical. Also: the strings in
   both languages, the tooltips on a rendered card and on the two-way speed
   switch (none in the console's preview, where the keys are off), the five
   listeners in app/start.js, the CSS (keyframes transform and opacity only;
   every declaration of every .tick-pop rule pinned in DB_POP_CSS; off under
   reduced motion), teacher mode (the real pcKeydown / pcKeyLetGo text run
   with IS_TEACHER_MODE true: nothing happens) and no set ever renders with the
   class. Pinned counts below; the page test was proved red by 28 mutations
   (2026-11-13, one per guard), the 2026-11-13 fix round's cases by more. */
const DB_CASES = 807, DB_KEY_PRESSES = 370, DB_TICK_CHECKS = 36, DB_SEQ_CLICKS = 12;
/* Every .tick-pop rule in styles.css and what it sets (position and display with their values): the pop scales and
   fades (the keyframes, checked apart), its ring is placed absolutely on ::after, and reduced motion turns both off. */
const DB_POP_CSS = {
  '.tick-pop': 'animation position:relative',
  '.tick-pop::after': 'animation border border-radius content display:none inset opacity pointer-events position:absolute',
  '.prog-pill-wrap.tick-pop::after': 'border-radius',
  '.tick-pop,.tick-pop::after': 'animation',
};
const DB_KEYS = { ' ': 'play', 'Spacebar': 'play', 'k': 'play', 'K': 'play', 'ArrowLeft': 'prev', 'ArrowRight': 'next', '<': 'slower', ',': 'slower', '>': 'faster', '.': 'faster', 'l': 'loop', 'L': 'loop' };
const DB_PAGE_TEST_SRC = String.raw`(function(){
  /* A small page: elements, compound + descendant selectors, layout = "not hidden, not in a closed details,
     not a collapsed step in One-step view". Enough for pcKeydown, toggleStepDone and toggleSkill. */
  const out = { bad: [], cases: 0, keyCases: 0, tickCases: 0, saveSame: null };
  const R = window;
  const saved = {};
  ['document', 'matchMedia', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'CSS', 'coachMicLive', 'innerWidth', 'innerHeight'].forEach(k => { saved[k] = R[k]; });
  const savedFns = {};
  const stubFn = (name, fn) => { if(!(name in savedFns)) savedFns[name] = R[name]; R[name] = fn; };
  const lsBefore = JSON.stringify(R.localStorage && R.localStorage._d || {});
  // The app state this test moves, put back in finally.
  const keep = { pcState, pcKeyLast: typeof pcKeyLast === 'undefined' ? null : pcKeyLast, chcLive, completed: JSON.stringify(completed), deletes: [...completedDeletes.entries()],
    progress: JSON.stringify(progress), games: JSON.stringify(games) };

  function splitTop(s, sep){
    const outp = []; let d = 0, cur = '';
    for(const ch of s){
      if(ch === '[' || ch === '(') d++;
      if(ch === ']' || ch === ')') d--;
      if(d === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)){ if(cur.trim()) outp.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if(cur.trim()) outp.push(cur.trim());
    return outp;
  }
  function compound(s){
    const tests = []; let rest = s;
    while(rest.length){
      let m;
      if((m = /^(\*|[a-zA-Z][\w-]*)/.exec(rest))){ const tg = m[1].toUpperCase(); if(tg !== '*') tests.push(e => e.tagName === tg); }
      else if((m = /^#([\w-]+)/.exec(rest))){ const id = m[1]; tests.push(e => e.getAttribute('id') === id); }
      else if((m = /^\.([\w-]+)/.exec(rest))){ const c = m[1]; tests.push(e => e._cls.has(c)); }
      else if((m = /^\[([\w-]+)(?:="([^"]*)")?\]/.exec(rest))){ const a = m[1], v = m[2]; tests.push(e => { const x = e.getAttribute(a); return x !== null && (v === undefined || x === v); }); }
      else if((m = /^:not\(([^)]*)\)/.exec(rest))){ const inner = compound(m[1]); tests.push(e => !inner(e)); }
      else throw new Error('mini DOM: selector not understood: ' + s);
      rest = rest.slice(m[0].length);
    }
    return e => tests.every(f => f(e));
  }
  function matcher(sel){
    const alts = splitTop(sel, ',').map(alt => splitTop(alt, ' ').map(compound));
    return el => alts.some(chain => {
      if(!chain[chain.length - 1](el)) return false;
      let i = chain.length - 2, e = el.parentNode;
      while(i >= 0 && e && e.tagName){ if(chain[i](e)) i--; e = e.parentNode; }
      return i < 0;
    });
  }
  let reflows = 0;
  class El {
    constructor(tag, cls, attrs){
      this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this._attrs = {}; this._cls = new Set(cls || []);
      this.style = {}; this._html = ''; this.textContent = ''; this._ls = {};
      const cl = this._cls;
      this.classList = { add: (...c) => c.forEach(x => cl.add(x)), remove: (...c) => c.forEach(x => cl.delete(x)), contains: c => cl.has(c),
        toggle: (c, on) => { const v = on === undefined ? !cl.has(c) : !!on; if(v) cl.add(c); else cl.delete(c); return v; } };
      const self = this;
      this.dataset = new Proxy({}, {
        get: (o, k) => { const v = self._attrs['data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase())]; return v === undefined ? undefined : v; },
        set: (o, k, v) => { self._attrs['data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase())] = String(v); return true; },
      });
      for(const [k, v] of Object.entries(attrs || {})) this.setAttribute(k, v);
    }
    setAttribute(k, v){ if(k === 'class') { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); return; } this._attrs[k] = String(v); }
    getAttribute(k){ if(k === 'class') return [...this._cls].join(' '); return k in this._attrs ? this._attrs[k] : null; }
    hasAttribute(k){ return this.getAttribute(k) !== null; }
    removeAttribute(k){ delete this._attrs[k]; }
    get hidden(){ return this.hasAttribute('hidden'); } set hidden(v){ if(v) this._attrs.hidden = ''; else delete this._attrs.hidden; }
    get disabled(){ return this.hasAttribute('disabled'); } set disabled(v){ if(v) this._attrs.disabled = ''; else delete this._attrs.disabled; }
    get open(){ return this.hasAttribute('open'); } set open(v){ if(v) this._attrs.open = ''; else delete this._attrs.open; }
    get inert(){ return this.hasAttribute('inert'); } set inert(v){ if(v) this._attrs.inert = ''; else delete this._attrs.inert; }
    get id(){ return this._attrs.id || ''; } set id(v){ this._attrs.id = String(v); }
    get className(){ return [...this._cls].join(' '); } set className(v){ this.setAttribute('class', v); }
    get value(){ return this._attrs.value || ''; } set value(v){ this._attrs.value = String(v); }
    get min(){ return this._attrs.min || ''; } get max(){ return this._attrs.max || ''; }
    get isContentEditable(){ let e = this; while(e && e.tagName){ const c = e.getAttribute('contenteditable'); if(c !== null) return c !== 'false'; e = e.parentNode; } return false; }
    get innerHTML(){ return this._html; } set innerHTML(v){ this._html = String(v); }
    get offsetWidth(){ reflows++; return 10; }
    get offsetHeight(){ return 10; }
    get isConnected(){ let e = this; while(e){ if(e === DOC.documentElement) return true; e = e.parentNode; } return false; }
    get nextElementSibling(){ const p = this.parentNode; if(!p) return null; return p.children[p.children.indexOf(this) + 1] || null; }
    appendChild(c){ if(c.parentNode) c.remove(); c.parentNode = this; this.children.push(c); return c; }
    remove(){ if(this.parentNode){ this.parentNode.children = this.parentNode.children.filter(x => x !== this); this.parentNode = null; } }
    contains(o){ let e = o; while(e){ if(e === this) return true; e = e.parentNode; } return false; }
    matches(sel){ return matcher(sel)(this); }
    closest(sel){ const m = matcher(sel); let e = this; while(e && e.tagName){ if(m(e)) return e; e = e.parentNode; } return null; }
    querySelectorAll(sel){ const m = matcher(sel), o = []; const walk = e => e.children.forEach(c => { if(m(c)) o.push(c); walk(c); }); walk(this); return o; }
    querySelector(sel){ return this.querySelectorAll(sel)[0] || null; }
    addEventListener(t, fn){ (this._ls[t] = this._ls[t] || []).push(fn); }
    removeEventListener(t, fn){ this._ls[t] = (this._ls[t] || []).filter(f => f !== fn); }
    fire(t, ev){ (this._ls[t] || []).slice().forEach(f => f(ev)); }
    getClientRects(){
      if(!this.isConnected) return [];
      let e = this;
      while(e && e.tagName){
        if(e.hidden || e.style.display === 'none') return [];
        if(e.parentNode && e.parentNode.tagName === 'DETAILS' && !e.parentNode.open && e.tagName !== 'SUMMARY') return [];
        if(e.tagName === 'LI' && e._cls.has('step') && e._cls.has('collapsed') && e.closest('.dp.focus')) return [];
        e = e.parentNode;
      }
      return [{ top: 0, left: 0, width: 10, height: 10 }];
    }
    getBoundingClientRect(){ return this._rect || { top: 0, left: 0, width: 10, height: 10, bottom: 10, right: 10 }; }
    // Chrome's focus: blur() hands the focus back to <body> only if this element had it.
    focus(){ DOC.activeElement = this; } blur(){ if(DOC.activeElement === this) DOC.activeElement = DOC.body; }
    scrollIntoView(){} scrollBy(){}
    click(){}
  }
  const E = (tag, cls, attrs, kids) => { const e = new El(tag, cls, attrs); (kids || []).forEach(k => e.appendChild(k)); return e; };
  const html = E('html'), body = E('body');
  html.appendChild(body);
  const DOC = {
    documentElement: html, body, head: E('head'), activeElement: body, _ls: {},
    getElementById: id => html.querySelector('#' + id),
    querySelector: s => html.querySelector(s), querySelectorAll: s => html.querySelectorAll(s),
    contains: n => html.contains(n),
    createElement: t => new El(t), addEventListener(t, f){ (this._ls[t] = this._ls[t] || []).push(f); }, removeEventListener(t, f){ this._ls[t] = (this._ls[t] || []).filter(x => x !== f); },
  };
  let reduce = false;
  let clock = 0, tid = 0; const timers = [];
  const fakeSet = (fn, ms) => { const id = ++tid; timers.push({ id, at: clock + (ms || 0), fn }); return id; };
  const fakeClear = id => { const i = timers.findIndex(x => x.id === id); if(i >= 0) timers.splice(i, 1); };
  const advance = ms => { clock += ms; timers.sort((a, b) => a.at - b.at); while(timers.length && timers[0].at <= clock){ const x = timers.shift(); x.fn(); } };
  R.document = DOC;
  R.matchMedia = q => ({ matches: reduce && /reduce/.test(q), addEventListener(){}, addListener(){} });
  R.setTimeout = fakeSet; R.clearTimeout = fakeClear;
  R.requestAnimationFrame = () => 0;
  R.CSS = { escape: s => String(s) };
  R.coachMicLive = false;
  R.innerWidth = 1366; R.innerHeight = 657;
  const check = (cond, msg) => { out.cases++; if(!cond) out.bad.push(msg); };

  try {
    /* ══ The save, byte for byte: one click sequence, what it leaves to be saved (window.__DB_SEQ) ══ */
    if(R.__DB_SEQ){
      ['renderPills', 'populateModuleDropdown', 'renderProgressStrip', 'refreshReviewCards'].forEach(n => stubFn(n, () => {}));
      const qlog = [];
      stubFn('queueSave', (...k) => qlog.push(k.join(',')));
      // __DB_NOPOP: the same clicks with the pop switched off, to compare what is left to save.
      if(R.__DB_NOPOP) stubFn('tickPop', () => {});
      body.appendChild(E('div', [], { id: 'app' }));
      const sets = SETS;
      const w = sets.find(x => (x.skills || []).some(s => !skillIsCoachGated(s.id) && !skillIsDrillGated(s.id)));
      const plain = w.skills.find(s => !skillIsCoachGated(s.id) && !skillIsDrillGated(s.id));
      const gw = sets.find(x => (x.skills || []).some(s => skillIsCoachGated(s.id)));
      const gated = gw.skills.find(s => skillIsCoachGated(s.id));
      const wp = body.appendChild(E('div', ['week-panel', 'active'], { 'data-id': w.id }));
      const pw = wp.appendChild(E('div', ['set-eyebrow'])).appendChild(E('span', ['se-chrome'])).appendChild(E('span', ['prog-pill-wrap']));
      pw.appendChild(E('span', ['prog-pill'])); pw.appendChild(E('span', ['prog-mini'], {}, [E('i')]));
      const dp = wp.appendChild(E('div', ['dp']));
      const ul = dp.appendChild(E('ul', ['steps']));
      const rows = [0, 1, 2].map(i => { const li = ul.appendChild(E('li', ['step'].concat(i ? ['collapsed'] : ['cur']), { 'data-num': String(i + 1) }));
        const head = li.appendChild(E('div', ['step-head'])); head.appendChild(E('span', ['step-status'])); head.appendChild(E('span', ['step-label']));
        const btn = li.appendChild(E('div', ['step-detail'])).appendChild(E('button', ['step-done-btn'])); return { li, btn, key: w.id + '-b-sec0-' + i }; });
      const row = wp.appendChild(E('div', ['skill-row'], { 'data-sid': plain.id }));
      row.appendChild(E('div', ['skchk-cell', 'working-col'], {}, [E('div', ['skbox'])])); row.appendChild(E('div', ['skchk-cell', 'gotit-col'], {}, [E('div', ['skbox'])]));
      const gp = body.appendChild(E('div', ['week-panel'], { 'data-id': gw.id }));
      const grow = gp.appendChild(E('div', ['skill-row'], { 'data-sid': gated.id }));
      grow.appendChild(E('div', ['skchk-cell', 'working-col'], {}, [E('div', ['skbox'])])); grow.appendChild(E('div', ['skchk-cell', 'gotit-col'], {}, [E('div', ['skbox'])]));
      for(const k of Object.keys(completed)) delete completed[k]; completedDeletes.clear();
      delete progress[plain.id]; delete progress[gated.id]; if(games && games.coachSkill) delete games.coachSkill[gated.id];
      const snap = () => JSON.stringify({ completed, deletes: [...completedDeletes.keys()], plain: progress[plain.id] || null, gated: progress[gated.id] || null, coach: (games && games.coachSkill && games.coachSkill[gated.id]) || null, q: qlog.slice() });
      const steps = [];
      toggleStepDone(rows[0].btn, rows[0].key); steps.push(snap());
      toggleStepDone(rows[0].btn, rows[0].key); steps.push(snap());
      rows[0].li.classList.remove('collapsed'); toggleStepDone(rows[0].btn, rows[0].key); steps.push(snap());
      dp.classList.add('focus'); rows[1].li.classList.remove('collapsed'); toggleStepDone(rows[1].btn, rows[1].key); steps.push(snap());
      rows[2].li.classList.remove('collapsed'); toggleStepDone(rows[2].btn, rows[2].key); steps.push(snap());
      wp.classList.add('set-peek'); toggleStepDone(rows[0].btn, rows[0].key); toggleSkill(plain.id, w.id, 'gotit'); steps.push(snap()); wp.classList.remove('set-peek');
      toggleSkill(plain.id, w.id, 'gotit'); steps.push(snap());
      toggleSkill(plain.id, w.id, 'gotit'); steps.push(snap());
      toggleSkill(plain.id, w.id, 'working'); steps.push(snap());
      toggleSkill(plain.id, w.id, 'gotit'); steps.push(snap());
      toggleSkill(gated.id, gw.id, 'gotit'); steps.push(snap());
      coachGateMarkAnyway(gated.id, gw.id); steps.push(snap());
      advance(5000);
      out.seq = steps;
      return JSON.stringify(out);
    }
    /* ══ B14: the keys ══ */
    if(typeof pcKeydown !== 'function' || typeof pcKeyNote !== 'function'){ out.bad.push('pcKeydown / pcKeyNote are not defined'); }
    else {
      const app = body.appendChild(E('div', [], { id: 'app' }));
      const screen = app.appendChild(E('div', ['page-screen', 'ca-screen'], { id: 'class-activities-screen' }));
      const games = body.appendChild(E('div', ['games-screen'], { id: 'games-screen', role: 'dialog', 'aria-modal': 'true', hidden: '' }));
      const lq = body.appendChild(E('div', ['games-screen', 'lq-screen'], { id: 'live-quiz-screen', role: 'dialog', 'aria-modal': 'true', hidden: '' }));
      const tuner = body.appendChild(E('div', ['tool-popup'], { id: 'tuner-popup', role: 'dialog' }));
      const metro = body.appendChild(E('div', ['tool-popup'], { id: 'metro-popup', role: 'dialog' }));
      const search = body.appendChild(E('div', ['daily5-panel'], { id: 'search-panel', hidden: '' }));
      const radios = body.appendChild(E('div', ['timer-presets'], { role: 'radiogroup' }));
      const radioBtn = radios.appendChild(E('button'));
      const textIn = body.appendChild(E('input', [], { type: 'text' }));
      const area = body.appendChild(E('textarea'));
      const sel = body.appendChild(E('select'));
      const editable = body.appendChild(E('div', [], { contenteditable: 'true' }));
      const editKid = editable.appendChild(E('span'));
      const link = body.appendChild(E('a', [], { href: '#songs-hub' }));
      const roleBtn = body.appendChild(E('div', ['skchk-cell'], { role: 'button', tabindex: '0' }));
      const plainBtn = body.appendChild(E('button', ['tp-btn']));
      // A card: player with the four-stop slider, three sections (chips + pager).
      function card(id, kind){
        const det = screen.appendChild(E('details', ['ca-card'], { 'data-id': id }));
        det.appendChild(E('summary', ['ca-card-summary']));
        const body2 = det.appendChild(E('div', ['ca-card-body']));
        const pc = body2.appendChild(E('div', ['pc'], { 'data-id': id, 'data-slow': '1' }));
        const player = pc.appendChild(E('div', ['pc-player']));
        const play = player.appendChild(E('button', ['pc-play']));
        player.appendChild(E('button', ['snip-toggle', 'pc-metro']));
        let range = null, sw = null;
        if(kind === 'switch'){ sw = player.appendChild(E('button', ['pc-speed'], { role: 'switch' })); player.appendChild(E('button', ['pc-speed', 'pc-guitar'], { role: 'switch' })); }
        else {
          const g = player.appendChild(E('span', ['pc-speed4'], { role: 'group' }));
          const rail = g.appendChild(E('span', ['pc-speed-rail']));
          range = rail.appendChild(E('input', ['pc-speed-range'], { type: 'range', min: '0', max: '3', value: '1' }));
          player.appendChild(E('button', ['pc-speed', 'pc-guitar'], { role: 'switch' }));
        }
        const tab = pc.appendChild(E('div', ['tab', 'pc-tab']));
        const tbody = tab.appendChild(E('div', ['tab-body']));
        const chips = [], pages = [];
        let prev = null, next = null;
        if(kind !== 'single'){
          const secs = tbody.appendChild(E('div', ['pc-secs']));
          for(let i = 0; i < 3; i++) chips.push(secs.appendChild(E('button', ['pc-sec'].concat(i ? [] : ['cur']), { 'data-sec': String(i) })));
          secs.appendChild(E('button', ['pc-loop-sw'], { 'data-loop-sw': 'loop', role: 'switch' }));   // Loop this part (app/cards-loop.js): L
          for(let i = 0; i < 3; i++) pages.push(tbody.appendChild(E('div', ['tab-page', 'pc-page'], i ? { 'data-page': String(i), hidden: '' } : { 'data-page': '0' })));
          if(kind !== 'sheet'){
            const pager = tbody.appendChild(E('div', ['tab-pager', 'pc-pager']));
            prev = pager.appendChild(E('button', ['tab-pager-btn'], { disabled: '' }));
            next = pager.appendChild(E('button', ['tab-pager-btn']));
          }
        } else pages.push(tbody.appendChild(E('div', ['tab-page', 'pc-page'], { 'data-page': '0' })));
        const tabBody = tbody;
        return { det, pc, play, range, sw, chips, prev, next, tabBody, id };
      }
      const A = card('ca-18');
      const B = card('ca-24');
      const S = card('ca-10', 'switch');
      const One = card('ca-36', 'single');
      const Sheet = card('ca-33', 'sheet');   // a lyric sheet (ca-33's Lyrics/Chords view)
      const ALL = [A, B, S, One, Sheet];
      const only = (...open) => { ALL.forEach(c => { c.det.open = open.includes(c); }); };
      const log = [];
      const who = el => { const c = ALL.find(x => x.pc.contains(el)); return c ? c.id : '?'; };
      stubFn('pcToggle', b => log.push('pcToggle:' + who(b) + (b.classList.contains('pc-play') ? '' : ':NOT-THE-PLAY-BUTTON')));
      stubFn('pcFromSection', (b, si) => log.push('pcFromSection:' + who(b) + ':' + si + (b.getAttribute('data-sec') === String(si) ? '' : ':WRONG-CHIP')));
      stubFn('pcPage', (b, dir) => { const c = ALL.find(x => x.pc.contains(b)); log.push('pcPage:' + who(b) + ':' + dir + (c && b === (dir < 0 ? c.prev : c.next) ? '' : ':WRONG-BUTTON')); });
      stubFn('pcSetSpeedTo', r => log.push('pcSetSpeedTo:' + who(r) + ':' + r.value));
      stubFn('pcSetSpeed', b => log.push('pcSetSpeed:' + who(b) + (b.classList.contains('pc-guitar') ? ':GUITAR' : '')));
      stubFn('pcSetLoopSw', b => log.push('pcSetLoopSw:' + who(b) + (b.getAttribute('data-loop-sw') === 'loop' ? '' : ':NOT-THE-LOOP-SWITCH')));
      const ev = o => Object.assign({ key: ' ', code: 'Space', target: body, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isComposing: false,
        defaultPrevented: false, prevented: 0, preventDefault(){ this.prevented++; this.defaultPrevented = true; } }, o || {});
      const press = (o, expect, what) => {
        out.keyCases++;
        log.length = 0;
        const e = ev(o);
        pcKeydown(e);
        const got = log.join(' | ');
        check(got === (expect || ''), what + ': expected [' + (expect || 'nothing') + '], got [' + (got || 'nothing') + ']');
        check(expect ? e.prevented === 1 : e.prevented === 0, what + ': ' + (expect ? 'the key was not cancelled (Space would scroll the page)' : 'a key that did nothing was cancelled'));
      };
      pcState = null; pcKeyLast = null; chcLive = null;
      only(A);
      // The map: one card open, nothing touched → that card answers.
      press({}, 'pcToggle:ca-18', 'Space, one card on screen');
      press({ key: 'Spacebar' }, 'pcToggle:ca-18', 'old-style Spacebar key');
      press({ key: 'k', code: 'KeyK' }, 'pcToggle:ca-18', 'k');
      press({ key: 'K', code: 'KeyK' }, 'pcToggle:ca-18', 'K (Caps Lock on, no Shift)');
      press({ key: 'l', code: 'KeyL' }, 'pcSetLoopSw:ca-18', 'l: the Loop this part switch');
      press({ key: 'L', code: 'KeyL' }, 'pcSetLoopSw:ca-18', 'L (Caps Lock on, no Shift)');
      press({ key: 'L', code: 'KeyL', shiftKey: true }, '', 'Shift+L');
      // Shift belongs to the page (Shift+Space scrolls up, Shift+arrows select), except for < and >, which need it.
      press({ key: 'K', code: 'KeyK', shiftKey: true }, '', 'Shift+K');
      press({ key: ' ', code: 'Space', shiftKey: true }, '', 'Shift+Space');
      press({ key: 'ArrowRight', code: 'ArrowRight', shiftKey: true }, '', 'Shift+Right');
      press({ key: 'ArrowLeft', code: 'ArrowLeft', shiftKey: true }, '', 'Shift+Left');
      press({ key: 'ArrowRight', code: 'ArrowRight' }, 'pcPage:ca-18:1', 'Right, stopped');
      press({ key: 'ArrowLeft', code: 'ArrowLeft' }, '', 'Left, stopped, on the first page (Previous is disabled)');
      A.prev.disabled = false;
      press({ key: 'ArrowLeft', code: 'ArrowLeft' }, 'pcPage:ca-18:-1', 'Left, stopped, Previous enabled');
      A.next.disabled = true;
      press({ key: 'ArrowRight', code: 'ArrowRight' }, '', 'Right, stopped, on the last page (Next is disabled)');
      A.next.disabled = false;
      press({ key: '<', code: 'Comma', shiftKey: true }, 'pcSetSpeedTo:ca-18:0', '< from Slower');
      check(A.range.value === '0', '< did not move the slider to Slowest');
      press({ key: '<', code: 'Comma', shiftKey: true }, '', '< at Slowest (the slider\'s own end)');
      press({ key: '.', code: 'Period' }, 'pcSetSpeedTo:ca-18:1', '. faster');
      press({ key: '>', code: 'Period', shiftKey: true }, 'pcSetSpeedTo:ca-18:2', '> faster');
      press({ key: '>', code: 'Period', shiftKey: true }, 'pcSetSpeedTo:ca-18:3', '> to Normal');
      press({ key: '>', code: 'Period', shiftKey: true }, '', '> at Normal (the slider\'s own end)');
      press({ key: ',', code: 'Comma' }, 'pcSetSpeedTo:ca-18:2', ', slower');
      // Playing: the arrows go to the neighbouring section chip, from the section playing.
      pcState = { root: A.pc, si: 1, loopFrom: 0 };
      press({ key: 'ArrowRight', code: 'ArrowRight' }, 'pcFromSection:ca-18:2', 'Right while section 2 of 3 plays');
      press({ key: 'ArrowLeft', code: 'ArrowLeft' }, 'pcFromSection:ca-18:0', 'Left while section 2 of 3 plays');
      pcState = { root: A.pc, si: 2, loopFrom: 2 };
      press({ key: 'ArrowRight', code: 'ArrowRight' }, '', 'Right while the last section plays');
      pcState = { root: A.pc, si: -1, loopFrom: 0 };
      press({ key: 'ArrowRight', code: 'ArrowRight' }, 'pcFromSection:ca-18:1', 'Right during the count-in (from the section counted in)');
      press({}, 'pcToggle:ca-18', 'Space while playing (Stop)');
      pcState = null;
      // The two-way speed switch.
      pcKeyLast = null; only(S);
      press({ key: '<', code: 'Comma', shiftKey: true }, '', '< on the two-way switch already on Slower');
      press({ key: '>', code: 'Period', shiftKey: true }, 'pcSetSpeed:ca-10', '> on the two-way switch (Slower → Normal)');
      S.pc.dataset.slow = '';
      press({ key: '>', code: 'Period', shiftKey: true }, '', '> on the two-way switch already on Normal');
      press({ key: '<', code: 'Comma', shiftKey: true }, 'pcSetSpeed:ca-10', '< on the two-way switch (Normal → Slower)');
      S.pc.dataset.slow = '1';
      // One section: no pager, no chips → the arrows do nothing; Space still plays.
      only(One);
      press({ key: 'ArrowRight', code: 'ArrowRight' }, '', 'Right on a one-section card');
      press({}, 'pcToggle:ca-36', 'Space on a one-section card');
      press({ key: 'l', code: 'KeyL' }, '', 'L on a one-section card (no Loop switch: the key does nothing and is not cancelled)');
      // A lyric sheet: chips, no pager.
      only(Sheet);
      press({ key: 'ArrowRight', code: 'ArrowRight' }, '', 'Right on a stopped lyric sheet (no pager)');
      pcState = { root: Sheet.pc, si: 0, loopFrom: 0 };
      press({ key: 'ArrowRight', code: 'ArrowRight' }, 'pcFromSection:ca-33:1', 'Right on a playing lyric sheet');
      pcState = null;

      // The traps.
      only(A); pcKeyLast = null;
      const ALLKEYS = [{}, { key: 'k', code: 'KeyK' }, { key: 'l', code: 'KeyL' }, { key: 'ArrowRight', code: 'ArrowRight' }, { key: '<', code: 'Comma' }, { key: '>', code: 'Period' }, { key: ',', code: 'Comma' }, { key: '.', code: 'Period' }];
      const none = (o, what) => ALLKEYS.forEach(k => press(Object.assign({}, k, o), '', what + ' [' + (k.key || ' ') + ']'));
      [['an input', textIn], ['a textarea', area], ['a select', sel], ['contenteditable', editable], ['inside contenteditable', editKid], ['the speed slider', A.range]].forEach(([w, el]) => none({ target: el }, 'typing in ' + w));
      none({ ctrlKey: true }, 'Ctrl held'); none({ metaKey: true }, 'Cmd held'); none({ altKey: true }, 'Alt held');
      none({ repeat: true }, 'a held key (repeat)');
      none({ isComposing: true }, 'mid-composition (IME)');
      none({ defaultPrevented: true }, 'a key another handler already took');
      // Space on a focused button / link / summary keeps its own meaning.
      [['the card\'s own Play button', A.play], ['a section chip', A.chips[1]], ['another button', plainBtn], ['a link', link], ['a <summary>', A.det.querySelector('summary')], ['a role=button div', roleBtn]].forEach(([w, el]) => press({ target: el }, '', 'Space on ' + w));
      press({ key: 'k', code: 'KeyK', target: plainBtn }, 'pcToggle:ca-18', 'K on a focused button (K has no meaning of its own)');
      press({ key: 'ArrowRight', code: 'ArrowRight', target: radioBtn }, '', 'Right inside a radio group (the tool popups use the arrows)');
      // Dialogs, the drawer, the tools, the mic.
      const gate = (what, on, off) => { on(); none({}, what); off(); };
      gate('the games screen open', () => { games.hidden = false; }, () => { games.hidden = true; });
      gate('the live quiz open', () => { lq.hidden = false; }, () => { lq.hidden = true; });
      let inv = null;
      gate('the live-quiz invite', () => { inv = body.appendChild(E('div', ['lq-invite'], { role: 'dialog', 'aria-modal': 'true' })); }, () => inv.remove());
      let ov = null;
      gate('a check-off gate (#app inert)', () => { ov = body.appendChild(E('div', ['daily5-overlay'], {}, [E('div', ['daily5-modal'], { role: 'dialog', 'aria-modal': 'true' })])); app.inert = true; }, () => { ov.remove(); app.inert = false; });
      gate('#app inert alone', () => { app.inert = true; }, () => { app.inert = false; });
      gate('the nav drawer open', () => body.classList.add('rail-open'), () => body.classList.remove('rail-open'));
      gate('the tuner open', () => tuner.classList.add('open'), () => tuner.classList.remove('open'));
      gate('the metronome open', () => metro.classList.add('open'), () => metro.classList.remove('open'));
      gate('the search panel open', () => { search.hidden = false; }, () => { search.hidden = true; });
      gate('a mic listening', () => { R.coachMicLive = true; }, () => { R.coachMicLive = false; });
      gate('a Call-the-chord round', () => { chcLive = 'chk'; }, () => { chcLive = null; });
      press({}, 'pcToggle:ca-18', 'Space once every dialog, tool and mic is closed again');
      // No player on screen.
      only();
      none({}, 'every card closed');
      only(A); screen.hidden = true; none({}, 'In-Class Activities not the page on screen'); screen.hidden = false;
      A.pc.dataset.preview = '1'; none({}, 'the console preview'); delete A.pc._attrs['data-preview'];
      const detached = card('ca-99'); detached.det.open = true; detached.det.remove();
      pcKeyLast = detached.pc; press({}, 'pcToggle:ca-18', 'last-touched card no longer in the page (falls back to the one on screen)');
      pcState = { root: detached.pc, si: 0, loopFrom: 0 }; press({}, 'pcToggle:ca-18', 'pcState on a card no longer in the page'); pcState = null;
      // Two cards on screen: which one answers.
      only(A, B); pcKeyLast = null;
      none({}, 'two cards, none playing, none touched');
      pcKeyNote({ target: B.tabBody });
      press({}, 'pcToggle:ca-24', 'two cards, B last touched (a pointerdown inside it)');
      pcKeyNote({ target: A.chips[2] });
      press({ key: 'k' }, 'pcToggle:ca-18', 'two cards, A last focused (a focusin on its chip)');
      pcKeyNote({ target: plainBtn });
      press({ key: 'k' }, 'pcToggle:ca-18', 'a touch outside every card keeps the last card');
      pcState = { root: B.pc, si: 0, loopFrom: 0 };
      press({ key: 'k' }, 'pcToggle:ca-24', 'two cards, B playing, A last touched: the playing one answers');
      press({ key: 'ArrowRight' }, 'pcFromSection:ca-24:1', 'two cards, B playing: Right moves B');
      pcState = null;
      B.det.open = false;
      press({ key: 'k' }, 'pcToggle:ca-18', 'B closed again');

      // An <audio> / <video> player has the focus (the video viewer's backing track, Record Yourself): its keys.
      const media = body.appendChild(E('div', [], { id: 'rp-iframe-wrap' }));
      const audioEl = media.appendChild(E('audio', [], { controls: '' })), videoEl = media.appendChild(E('video', [], { controls: '' }));
      none({ target: audioEl }, 'an <audio> player focused'); none({ target: videoEl }, 'a <video> player focused');
      media.remove();
      // Scrolled out of view: a card nobody touched does not answer (Space scrolls the page); a touched or playing one does.
      only(A); pcKeyLast = null;
      const player = A.pc.querySelector('.pc-player');
      [['below the window', { top: 900, bottom: 960, left: 0, right: 300, width: 300, height: 60 }], ['above the window', { top: -400, bottom: -340, left: 0, right: 300, width: 300, height: 60 }]].forEach(([w, r]) => {
        player._rect = r; none({}, 'the only card, untouched, its player ' + w); });
      player._rect = { top: 640, bottom: 700, left: 0, right: 300, width: 300, height: 60 };
      press({}, 'pcToggle:ca-18', 'the only card, untouched, its player half inside the window');
      player._rect = { top: 900, bottom: 960, left: 0, right: 300, width: 300, height: 60 };
      pcState = { root: A.pc, si: 0, loopFrom: 0 };
      press({}, 'pcToggle:ca-18', 'a playing card scrolled out of view still answers (Stop)');
      pcState = null;
      pcKeyNote({ target: A.tabBody });
      press({}, 'pcToggle:ca-18', 'a touched card scrolled out of view still answers');
      player._rect = null; pcKeyLast = null;
      // The overlays: each one's own "is it open" state.
      const metroPop = body.appendChild(E('div', ['tool-popup'], { id: 'metro-popup', role: 'dialog' }));
      const timerPop = body.appendChild(E('div', ['tool-popup'], { id: 'timer-popup', role: 'dialog' }));
      const viewer = body.appendChild(E('div', ['video-overlay'], { id: 'video-overlay', hidden: '' }));
      viewer.appendChild(E('div', ['video-modal'], { role: 'dialog' }));
      press({}, 'pcToggle:ca-18', 'Space with the closed metronome, timer and video viewer in the page');
      gate('the metronome open', () => metroPop.classList.add('open'), () => metroPop.classList.remove('open'));
      gate('the timer open', () => timerPop.classList.add('open'), () => timerPop.classList.remove('open'));
      gate('the video viewer open', () => { viewer.hidden = false; }, () => { viewer.hidden = true; });
      let banner = null;
      gate('the live quiz join banner', () => { banner = body.appendChild(E('div', ['lq-banner'], { id: 'lq-banner' })); }, () => banner.remove());
      let ask = null;
      gate('a "Turn on the microphone" panel on screen', () => { ask = A.tabBody.appendChild(E('div', ['micrec-ask', 'micpre-ask'], { role: 'group' })); }, () => ask.remove());
      const hiddenHost = body.appendChild(E('div', [], { hidden: '' }));
      hiddenHost.appendChild(E('div', ['micrec-ask'], { role: 'group' }));
      press({}, 'pcToggle:ca-18', 'Space with a microphone panel in the page but not on screen');
      hiddenHost.remove();
      press({}, 'pcToggle:ca-18', 'Space once every overlay is closed again');

      // A mouse or touch press on a card control: the focus is let go once the press is over, so the keys reach the player.
      /* A mouse press: pointerdown, the focus, pointerup, then its click (detail 1), all in one turn. */
      const pointer = (el, upOn) => { DOC.activeElement = body; pcKeyNote({ type: 'pointerdown', target: el }); el.focus();
        pcKeyPointerUp({ type: 'pointerup', target: upOn || el }); pcKeyClick({ type: 'click', target: upOn || el, detail: 1 }); const held = DOC.activeElement === el; advance(0); return held; };
      /* A touchscreen tap: pointerdown, pointerup, a turn later the focus (Chrome's compatibility mouse events), then the click. */
      const tap = el => { DOC.activeElement = body; pcKeyNote({ type: 'pointerdown', target: el }); pcKeyPointerUp({ type: 'pointerup', target: el }); advance(0);
        el.focus(); pcKeyClick({ type: 'click', target: el, detail: 1 }); const held = DOC.activeElement === el; advance(0); return held; };
      only(A); pcKeyLast = null;
      [['Play', A.play], ['Metronome', A.pc.querySelector('.pc-metro')], ['a section chip', A.chips[1]], ['the Guitar switch', A.pc.querySelector('.pc-guitar')],
       ['the speed slider', A.range], ['Next', A.next]].forEach(([w, el]) => {
        const held = pointer(el);
        check(held, 'pointer on ' + w + ': the focus went before the press was over (its click / change must run on it first)');
        check(DOC.activeElement === body, 'pointer on ' + w + ': the control kept the focus, so Space ' + (el === A.range ? 'and every key stay in the slider' : 'presses it again'));
        press({ target: DOC.activeElement }, 'pcToggle:ca-18', 'Space after a pointer press on ' + w);
      });
      [['a section chip', A.chips[1]], ['Metronome', A.pc.querySelector('.pc-metro')], ['the speed slider', A.range]].forEach(([w, el]) => {
        const held = tap(el);
        check(held, 'a tap on ' + w + ': the focus went before the tap\'s click had run');
        check(DOC.activeElement === body, 'a tap on ' + w + ' (touchscreen order: the focus comes after pointerup): the control kept the focus');
        press({ target: DOC.activeElement }, 'pcToggle:ca-18', 'Space after a tap on ' + w);
      });
      // Enter or Space on a chip reached with Tab makes a click with no pointer press: the chip keeps its focus.
      for (const k of ['Enter', ' ']) {
        DOC.activeElement = body; A.chips[1].focus(); pcKeyNote({ type: 'focusin', target: A.chips[1] });
        pcKeydown(ev({ key: k, code: k === ' ' ? 'Space' : 'Enter', target: A.chips[1] })); pcKeyClick({ type: 'click', target: A.chips[1], detail: 0 }); advance(0);
        check(DOC.activeElement === A.chips[1], (k === ' ' ? 'Space' : 'Enter') + ' on a chip reached with Tab: its click took the focus away');
      }
      // ... even right after a pointer press that ended with no click of its own (a slider drag released off the card).
      DOC.activeElement = body; pcKeyNote({ type: 'pointerdown', target: A.range }); A.range.focus(); pcKeyPointerUp({ type: 'pointerup', target: body }); advance(0);
      A.chips[1].focus(); pcKeyNote({ type: 'focusin', target: A.chips[1] });
      pcKeydown(ev({ key: 'Enter', code: 'Enter', target: A.chips[1] })); pcKeyClick({ type: 'click', target: A.chips[1], detail: 0 }); advance(0);
      check(DOC.activeElement === A.chips[1], 'Enter on a chip after a pointer press with no click: its click took the focus away');
      // ... and a click the page's own code makes (.click(), detail 0) before any key handler has run.
      DOC.activeElement = body; pcKeyNote({ type: 'pointerdown', target: A.range }); A.range.focus(); pcKeyPointerUp({ type: 'pointerup', target: body }); advance(0);
      A.chips[1].focus(); pcKeyClick({ type: 'click', target: A.chips[1], detail: 0 }); advance(0);
      check(DOC.activeElement === A.chips[1], 'a click made by code (detail 0) after a pointer press with no click took the focus away');
      DOC.activeElement = body;
      pointer(A.range, body);
      check(DOC.activeElement === body, 'a slider drag released outside the card kept the focus in the slider');
      press({ key: '>', code: 'Period', shiftKey: true, target: DOC.activeElement }, 'pcSetSpeedTo:ca-18:' + (Number(A.range.value) + 1), '> after a slider drag released outside the card');
      // Kept: a control reached with Tab, a field typed in, anything outside a card, the preview, the focus already moved on.
      DOC.activeElement = body; A.chips[1].focus(); pcKeyNote({ type: 'focusin', target: A.chips[1] }); advance(0);
      check(DOC.activeElement === A.chips[1], 'a chip reached with Tab lost its focus');
      press({ target: A.chips[1] }, '', 'Space on a chip reached with Tab (it presses the chip)');
      const field = A.tabBody.appendChild(E('input', [], { type: 'text' }));
      pointer(field); check(DOC.activeElement === field, 'a text field inside the card lost its focus after a click');
      field.remove();
      pointer(plainBtn); check(DOC.activeElement === plainBtn, 'a button outside every card lost its focus after a click');
      A.pc.dataset.preview = '1'; pointer(A.chips[0]); check(DOC.activeElement === A.chips[0], 'a control in the console preview lost its focus'); delete A.pc._attrs['data-preview'];
      DOC.activeElement = body; pcKeyNote({ type: 'pointerdown', target: A.chips[2] }); A.chips[2].focus(); pcKeyPointerUp({ type: 'pointerup', target: A.chips[2] });
      plainBtn.focus(); pcKeyClick({ type: 'click', target: A.chips[2], detail: 1 }); advance(0);
      check(DOC.activeElement === plainBtn, 'the focus the click moved outside the card (a dialog it opened) was taken away');
      DOC.activeElement = body;

      /* The "More practice help" ladder (pcHelpHtml, ca-35; Friday check 2026-12-12): its band snippets and tabs are
         players of their own. A press there keeps its focus (Space presses that snippet's button, as in a lesson step)
         and does not make the card "last touched"; no card key acts from inside it; and while a band snippet sounds
         (snipState) and no card plays, the keys leave it alone (Space used to stop it and start the whole card). */
      const help = A.pc.appendChild(E('div', ['pc-help']));
      const hStep = help.appendChild(E('details', ['pc-help-step'], { open: '' }));
      hStep.appendChild(E('summary'));
      const hBody = hStep.appendChild(E('div', ['pc-help-body']));
      const snipBtn = hBody.appendChild(E('div', ['snip'])).appendChild(E('button', ['snip-play']));
      const hTabBody = hBody.appendChild(E('div', ['tab'])).appendChild(E('div', ['tab-body']));
      const snipKeep = snipState;
      try {
        only(A); pcKeyLast = null; snipState = null;
        const held = pointer(snipBtn);
        check(held && DOC.activeElement === snipBtn, 'a pointer press on a help snippet\'s button let its focus go (Space must press THAT button, not the card)');
        check(pcKeyLast === null, 'a pointer press on a help snippet made the card the last touched');
        press({ target: snipBtn }, '', 'Space on a help snippet\'s button (it presses the snippet)');
        [['ArrowRight', 'ArrowRight'], ['ArrowLeft', 'ArrowLeft'], ['l', 'KeyL'], ['k', 'KeyK'], ['>', 'Period']].forEach(([k, c]) =>
          press({ key: k, code: c, shiftKey: k === '>', target: snipBtn }, '', k + ' on a help snippet\'s button'));
        press({ key: 'ArrowRight', code: 'ArrowRight', target: hTabBody }, '', 'Right inside a help step\'s tab');
        snipState = { card: snipBtn.parentNode };
        press({}, '', 'Space while a band snippet sounds and no card plays');
        press({ key: 'ArrowRight', code: 'ArrowRight' }, '', 'Right while a band snippet sounds and no card plays');
        pcState = { root: A.pc, si: 0, loopFrom: 0 };
        press({}, 'pcToggle:ca-18', 'Space on a playing card while snipState is set (Stop still answers)');
        pcState = null; snipState = null;
        press({}, 'pcToggle:ca-18', 'Space once the snippet has stopped');
        only(A, B); pcKeyNote({ target: B.tabBody }); pcKeyNote({ type: 'pointerdown', target: snipBtn }); pcKeyPointerUp({ type: 'pointerup', target: snipBtn }); advance(0);
        press({}, '', 'two cards on screen, the last press on A\'s help ladder: no card is "last touched"');
      } finally { snipState = snipKeep; help.remove(); only(A); pcKeyLast = null; DOC.activeElement = body; }
    }

    /* ══ B15: the tick ══ */
    if(typeof tickPop !== 'function') out.bad.push('tickPop is not defined');
    else {
      ['renderPills', 'populateModuleDropdown', 'renderProgressStrip', 'refreshReviewCards'].forEach(n => stubFn(n, () => {}));
      const qlog = [];
      stubFn('queueSave', (...k) => qlog.push(k.join(',')));
      const wp = body.appendChild(E('div', ['week-panel', 'active'], { 'data-id': 'm1w1' }));
      const band = wp.appendChild(E('div', ['set-eyebrow']));
      const chrome = band.appendChild(E('span', ['se-chrome']));
      const pillWrap = chrome.appendChild(E('span', ['prog-pill-wrap']));
      pillWrap.appendChild(E('span', ['prog-pill']));
      pillWrap.appendChild(E('span', ['prog-mini'], {}, [E('i')]));
      const dp = wp.appendChild(E('div', ['dp'], { id: 'm1w1-dp-b' }));
      const ul = dp.appendChild(E('ul', ['steps']));
      const rows = [0, 1, 2].map(i => {
        const li = ul.appendChild(E('li', ['step'].concat(i ? ['collapsed'] : ['cur']), { 'data-num': String(i + 1) }));
        const head = li.appendChild(E('div', ['step-head']));
        const status = head.appendChild(E('span', ['step-status']));
        head.appendChild(E('span', ['step-label']));
        const det = li.appendChild(E('div', ['step-detail']));
        const btn = det.appendChild(E('button', ['step-done-btn']));
        return { li, status, btn, key: 'm1w1-b-sec0-' + i };
      });
      const cl = wp.appendChild(E('div', ['checklist']));
      const skill = sid => { const row = cl.appendChild(E('div', ['skill-row'], { 'data-sid': sid }));
        const wk = row.appendChild(E('div', ['skchk-cell', 'working-col'])); wk.appendChild(E('div', ['skbox']));
        const gi = row.appendChild(E('div', ['skchk-cell', 'gotit-col'])); const box = gi.appendChild(E('div', ['skbox'])); return box; };
      const has = el => !!el && el.classList.contains('tick-pop');
      const tick = (cond, msg) => { out.tickCases++; check(cond, msg); };
      const resetData = () => { for(const k of Object.keys(completed)) delete completed[k]; completedDeletes.clear(); qlog.length = 0; };
      resetData();
      // Lesson step, All-steps view: the ✓ circle pops.
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(has(rows[0].status), 'All-steps view: marking a step done did not pop its ✓ circle');
      tick(!has(pillWrap), 'All-steps view: the pill popped too (one control only)');
      tick(completed[rows[0].key] === true, 'the step was not saved as done');
      // animationend from the ring (::after) or a child does not end it; the element's own does.
      rows[0].status.fire('animationend', { target: rows[0].status, pseudoElement: '::after' });
      tick(has(rows[0].status), 'the ring\'s animationend (::after) removed the class early');
      rows[0].status.fire('animationend', { target: rows[0].status.parentNode, pseudoElement: '' });
      tick(has(rows[0].status), 'another element\'s animationend removed the class');
      rows[0].status.fire('animationend', { target: rows[0].status, pseudoElement: '' });
      tick(!has(rows[0].status), 'the class stayed after the animation ended');
      tick((rows[0].status._ls.animationend || []).length === 0, 'the animationend listener was not removed');
      advance(1000);
      // Untick: nothing.
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(!has(rows[0].status) && !has(pillWrap), 'unticking a step popped something');
      tick(!(rows[0].key in completed) && completedDeletes.has(rows[0].key), 'the untick was not saved as a delete');
      // Timeout fallback (no animationend ever comes).
      rows[0].li.classList.remove('collapsed');
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(has(rows[0].status), 're-tick did not pop');
      advance(TICK_POP_MS - 1);
      tick(has(rows[0].status), 'the class went before the fallback time');
      advance(1);
      tick(!has(rows[0].status), 'the fallback timer did not remove the class');
      // A quick on/off/on restarts it (and reads the width once to do so).
      toggleStepDone(rows[0].btn, rows[0].key);
      rows[0].li.classList.remove('collapsed');
      const r0 = reflows;
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(has(rows[0].status) && reflows === r0, 'first tick of the pair');
      advance(100);
      toggleStepDone(rows[0].btn, rows[0].key);
      rows[0].li.classList.remove('collapsed');
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(has(rows[0].status) && reflows === r0 + 1, 'a re-tick inside the animation did not restart it (reflows ' + (reflows - r0) + ')');
      advance(TICK_POP_MS);
      tick(!has(rows[0].status), 'the restarted pop was not cleaned up');
      // One-step view: the row hides as the next step opens, so the pill pops instead.
      dp.classList.add('focus');
      rows.forEach(r => { r.li.classList.remove('step-done', 'cur'); r.li.classList.add('collapsed'); });
      rows[1].li.classList.remove('collapsed');
      toggleStepDone(rows[1].btn, rows[1].key);
      tick(rows[1].status.getClientRects().length === 0, 'fixture: the done row should be hidden in One-step view');
      tick(!has(rows[1].status) && has(pillWrap), 'One-step view: the pill did not pop when the ticked row hid (status ' + has(rows[1].status) + ', pill ' + has(pillWrap) + ')');
      advance(TICK_POP_MS);
      tick(!has(pillWrap), 'the pill kept the class');
      // One-step view, last step: it stays open with its ✓, so the circle pops.
      rows[2].li.classList.remove('collapsed');
      rows[0].li.classList.add('step-done');
      toggleStepDone(rows[2].btn, rows[2].key);
      tick(has(rows[2].status) && !has(pillWrap), 'One-step view, last step: its own ✓ did not pop');
      advance(TICK_POP_MS);
      dp.classList.remove('focus');
      // A peeked (read-only) set: nothing, not even a write.
      wp.classList.add('set-peek');
      resetData();
      rows[0].li.classList.remove('step-done', 'collapsed');
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(!has(rows[0].status) && !has(pillWrap) && !Object.keys(completed).length && !qlog.length, 'a peeked set popped or saved');
      wp.classList.remove('set-peek');
      // Reduced motion: never added.
      reduce = true;
      toggleStepDone(rows[0].btn, rows[0].key);
      tick(!has(rows[0].status) && !has(pillWrap) && completed[rows[0].key] === true, 'reduced motion: the class was added (or the tick not saved)');
      reduce = false;
      advance(TICK_POP_MS);

      // The checklist.
      const sets = typeof SETS !== 'undefined' ? SETS : [];
      const w = sets.find(x => (x.skills || []).some(s => !skillIsCoachGated(s.id) && !skillIsDrillGated(s.id)));
      const plain = w && w.skills.find(s => !skillIsCoachGated(s.id) && !skillIsDrillGated(s.id));
      const gw = sets.find(x => (x.skills || []).some(s => skillIsCoachGated(s.id)));
      const gated = gw && gw.skills.find(s => skillIsCoachGated(s.id));
      if(!plain || !gated) out.bad.push('no plain or Coach-gated skill in SETS to test with');
      else {
        wp.setAttribute('data-id', w.id);
        const box = skill(plain.id);
        const savedProg = progress[plain.id], savedGate = progress[gated.id];
        const savedCoach = games && games.coachSkill;
        delete progress[plain.id];
        toggleSkill(plain.id, w.id, 'gotit');
        tick(has(box) && progress[plain.id] === 'gotit', 'checklist: "I\'ve got it!" did not pop its box');
        advance(TICK_POP_MS);
        toggleSkill(plain.id, w.id, 'gotit');
        tick(!has(box) && progress[plain.id] === 'working', 'checklist: unticking popped');
        toggleSkill(plain.id, w.id, 'working');
        toggleSkill(plain.id, w.id, 'working');
        tick(!has(box), 'checklist: "Still working" popped the got-it box');
        progress[plain.id] = 'working';
        toggleSkill(plain.id, w.id, 'gotit');
        tick(has(box), 'checklist: working → got it did not pop');
        advance(TICK_POP_MS);
        // Peeked set.
        wp.classList.add('set-peek');
        delete progress[plain.id];
        tick(toggleSkill(plain.id, w.id, 'gotit') === false && !has(box) && !progress[plain.id], 'checklist: a peeked set ticked or popped');
        wp.classList.remove('set-peek');
        // The Coach gate refuses: nothing; "Mark it anyway": the pop, after the gate accepted.
        wp.setAttribute('data-id', gw.id);
        const gbox = skill(gated.id);
        delete progress[gated.id];
        if(games && games.coachSkill) delete games.coachSkill[gated.id];
        const refused = toggleSkill(gated.id, gw.id, 'gotit');
        tick(refused === false && !has(gbox) && !progress[gated.id], 'checklist: the Coach gate refused, but the box popped or ticked');
        tick(!!DOC.getElementById('coach-gate-overlay'), 'fixture: the Coach gate did not open');
        coachGateMarkAnyway(gated.id, gw.id);
        tick(has(gbox) && progress[gated.id] === 'gotit', 'checklist: "Mark it anyway" did not pop after the gate accepted');
        tick(!DOC.getElementById('coach-gate-overlay'), 'the gate stayed open');
        advance(TICK_POP_MS);
        tick(!has(gbox), 'checklist: the box kept the class');
        /* The pop can never stand in the save's way: a pop that throws comes after the save was queued (a checklist
           tick, a lesson step), and tickPop itself throws on nothing. */
        const realPop = R.tickPop;
        R.tickPop = () => { throw new Error('a broken pop'); };
        wp.setAttribute('data-id', w.id); delete progress[plain.id]; qlog.length = 0;
        let threw = false; try { toggleSkill(plain.id, w.id, 'gotit'); } catch(e){ threw = true; }
        tick(progress[plain.id] === 'gotit' && qlog.length > 0, 'checklist: with a pop that throws, the tick was not handed to the save (the pop must come after saveProgress()) ' + JSON.stringify({ threw, q: qlog }));
        resetData(); rows[0].li.classList.remove('step-done', 'collapsed');
        threw = false; try { toggleStepDone(rows[0].btn, rows[0].key); } catch(e){ threw = true; }
        tick(completed[rows[0].key] === true && qlog.indexOf('completed') >= 0, 'lesson step: with a pop that throws, the step was not handed to the save ' + JSON.stringify({ threw, q: qlog }));
        R.tickPop = realPop;
        const nasty = { classList: { add(){ throw new Error('x'); }, remove(){}, contains: () => false }, addEventListener(){ throw new Error('y'); }, removeEventListener(){} };
        for (const [w2, el] of [['null', null], ['{}', {}], ['an element whose listeners throw', nasty]]) {
          let t2 = ''; try { tickPop(el); } catch(e){ t2 = e.message; }
          tick(!t2, 'tickPop(' + w2 + ') threw "' + t2 + '" (its body must swallow its own errors)');
        }
        advance(TICK_POP_MS);
        if(savedProg === undefined) delete progress[plain.id]; else progress[plain.id] = savedProg;
        if(savedGate === undefined) delete progress[gated.id]; else progress[gated.id] = savedGate;
        if(games && games.coachSkill && savedCoach) games.coachSkill = savedCoach;
      }
    }
  } catch(e) {
    out.bad.push('the test threw: ' + (e && e.stack || e));
  } finally {
    Object.keys(saved).forEach(k => { R[k] = saved[k]; });
    Object.keys(savedFns).forEach(k => { R[k] = savedFns[k]; });
    pcState = keep.pcState; chcLive = keep.chcLive;
    if(typeof pcKeyLast !== 'undefined') pcKeyLast = keep.pcKeyLast;
    completed = JSON.parse(keep.completed); completedDeletes = new Map(keep.deletes);
    progress = JSON.parse(keep.progress); games = JSON.parse(keep.games);
  }
  out.storageUntouched = JSON.stringify(R.localStorage && R.localStorage._d || {}) === lsBefore;
  return JSON.stringify(out);
})()`;
/* 1eb. LOOP THIS PART / BUILD UP SPEED (app/cards-loop.js; Jonathan, 2026-11-14). Every practice card is rendered
   in its first view, student and console preview, in both languages: a card with section buttons (more than one
   section) carries exactly one switch group, inside its .pc-secs row, with Loop this part, Build up speed and Stay at
   this speed in that order, every one OFF (aria-checked="false"), Stay hidden, and the card element carries no
   data-loop / data-build; a card with one section carries none of it. The counts are pinned (EB_CARDS_WITH /
   EB_CARDS_WITHOUT). Nothing is stored: app/cards-loop.js (comments stripped) names no storage or save call, and
   caOnToggle resets the switches when a card closes (pcLoopReset), so every opening starts off. Every string the
   part uses is in i18n.js in English and Spanish. The behaviour itself (laps on the bar line, the steps) is
   tools/playalong-loop.mjs's (R15) and the smoke's. */
const EB_CARDS_WITH = 43, EB_CARDS_WITHOUT = 3;   // 2026-12-16: +1, ca-94 (Middle of the Road, a new Play Along card with sections). 2026-12-14: +1, ca-93 (Maggot Brain, a new Play Along card with sections). 2026-12-13: -3, ca-38, ca-44 and ca-45 retired into ca-29, ca-30 and ca-33's Lyrics/Chords views. 2026-12-12: +1, ca-90 (Just Like Heaven, a new Play Along card with section buttons). 2026-12-10: +1, ca-89 (Ain't No Sunshine, a new Play Along card with section buttons). 2026-12-08: +1, ca-88 (I Was Made For Lovin' You, a new Play Along card with section buttons). 2026-12-03: +1, ca-79 (Highway to Hell, a new Play Along card with section buttons). 2026-12-03: +1, ca-78 (Bad Moon Rising, a new Play Along card with section buttons). 2026-12-03: +1, ca-77 (Stand By Me, a new Play Along card with section buttons). 2026-12-03: +1, ca-76 (Cielito Lindo Play Along, section buttons).  2026-12-01: +4, ca-59..ca-62 (four new Play Along cards, each with section buttons).  2026-12-01: -1, ca-56 deleted. 2026-11-30: +1, ca-58 (the Watchtower strum pattern, ca-40's sections).  2026-11-26: ca-56 (the memory fade) draws no section buttons and no switches. 2026-11-24: ca-54 (the speed ladder, ONE round) draws no section buttons and no switches (1fc)
const EB_STRINGS = ['pc.loop', 'pc.build', 'pc.buildTitle', 'pc.hold', 'pc.holdTitle', 'pc.looping', 'pc.lapOf', 'pc.lapAt', 'pc.keys.loop'];
function checkLoopSpeed(ctx, i18nTable) {
  head('1eb. Loop this part / Build up speed: only on cards with section buttons, off by default, nothing stored');
  let bad = 0, renders = 0;
  const flag = m => { err('1eb: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['pcLoopHtml', 'pcSetLoopSw', 'pcLoopReset', 'caCardBodyHtml', 'pcLayout']) if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1eb)'); return; }
  const acts = run('(window.CLASS_ACTIVITIES || []).filter(a => a && a.view === "card" && a.card)');
  const saveLang = run('getLang()');
  let nWith = 0, nWithout = 0;
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + JSON.stringify(lang) + ')');
      for (const a of acts) {
        ctx.__ebCard = a;
        // A one-round card (ca-54) and a memory fade (ca-56) draw no section buttons and so no switches: Play starts them (1fc, 1fm).
        const n = run('(() => { const L = pcLayout(caView(window.__ebCard)); return !L ? 0 : pcOneRound(L) || window.__ebCard.card.fade ? 1 : L.sections.length; })()');
        for (const preview of [false, true]) {
          const html = String(run('caCardBodyHtml(window.__ebCard' + (preview ? ', { preview: true }' : '') + ')'));
          renders++;
          const where = `${a.id} (${lang}${preview ? ', console preview' : ''})`;
          const groups = (html.match(/<span class="pc-loop">/g) || []).length;
          const sws = [...html.matchAll(/<button type="button" class="pc-loop-sw"([^>]*)>/g)].map(m => m[1]);
          const rootTag = (/<div class="pc"[^>]*>/.exec(html) || [''])[0];
          if (/data-(loop|build|hold)=/.test(rootTag)) flag(`${where}: the card element is drawn with a Loop / Build flag set: ${rootTag}`);
          if (n <= 1) {
            if (groups || sws.length || /pc-loop/.test(html)) flag(`${where}: one section, and the Loop / Build switches are drawn (only cards with section buttons get them)`);
            if (lang === 'en' && !preview) nWithout++;
            continue;
          }
          if (lang === 'en' && !preview) nWith++;
          if (groups !== 1) { flag(`${where}: ${groups} Loop / Build groups, want 1`); continue; }
          const secsAt = html.indexOf('<div class="pc-secs">'), grpAt = html.indexOf('<span class="pc-loop">');
          const lastChip = html.lastIndexOf('class="pc-sec'), closeAt = html.indexOf('</div>', grpAt);
          if (secsAt < 0 || grpAt < secsAt || grpAt < lastChip || html.slice(grpAt, closeAt).includes('<div')) flag(`${where}: the switch group is not at the end of the section buttons' row`);
          const names = sws.map(x => (/data-loop-sw="(\w+)"/.exec(x) || [])[1]);
          if (names.join(',') !== 'loop,build,hold') flag(`${where}: the switches are [${names.join(', ')}], want [loop, build, hold]`);
          sws.forEach((x, i) => {
            if (!/role="switch" aria-checked="false"/.test(x)) flag(`${where}: the ${names[i]} switch is not drawn OFF (${x.slice(0, 80)})`);
            // A rounds card (ca-54) hides Loop and Build too: its round buttons turn them on (1fc).
            const wantHidden = names[i] === 'hold' || !!(a.card && a.card.rounds);
            if (wantHidden !== / hidden(?=[ >])/.test(x + '>')) flag(`${where}: the ${names[i]} switch is ${wantHidden ? 'not hidden (Stay at this speed shows only while Build is on; a rounds card hides all three until a round starts)' : 'hidden'}`);
          });
          const keyTitle = sws[0] && / title="/.test(sws[0]);
          if (preview === keyTitle) flag(`${where}: the Loop switch ${preview ? 'names its key in the console preview (the keys are off there)' : 'does not name its key (pc.keys.loop)'}`);
        }
      }
    }
  } catch (e) { flag('rendering the cards threw: ' + e.message); }
  finally { run('setLang(' + JSON.stringify(saveLang) + ')'); delete ctx.__ebCard; }
  if (nWith !== EB_CARDS_WITH || nWithout !== EB_CARDS_WITHOUT) flag(`${nWith} cards drew the switches and ${nWithout} did not; pinned ${EB_CARDS_WITH} and ${EB_CARDS_WITHOUT} (a new card or a section change: re-pin)`);
  /* Nothing stored, and the reset on close. */
  const loopSrc = stripJsComments(readFileSync(join(ROOT, 'app/cards-loop.js'), 'utf8'));
  const store = loopSrc.match(/\b(localStorage|sessionStorage|indexedDB|flushSave|saveProgress|scheduleSave|markDirty|setDoc|updateDoc|progress\s*\[|completed\s*\[|classActivities\s*\[)/g);
  if (store) flag(`app/cards-loop.js names a store or a save (${[...new Set(store)].join(', ')}): the switches store nothing`);
  const ac = stripJsComments(readFileSync(join(ROOT, 'app/activities-2.js'), 'utf8'));
  const onToggle = (/function caOnToggle\(details\)\{[\s\S]*?\n\}/.exec(ac) || [''])[0];
  if (!/if\(!details\.open\) pcLoopReset\(details\);/.test(onToggle)) flag('caOnToggle (app/activities-2.js) no longer calls pcLoopReset(details) when a card closes: the switches would stay on for the next opening');
  for (const k of EB_STRINGS) { const e = i18nTable && i18nTable[k]; if (!e || !e.en || !e.es) flag(`${k} is missing in English or Spanish`); }
  if (!bad) ok(`1eb: ${renders} renders of ${acts.length} practice cards (both languages, student and preview): ${nWith} with section buttons draw Loop / Build / Stay, all off, Stay hidden; ${nWithout} with one section draw none · cards-loop.js stores nothing · reset on close · ${EB_STRINGS.length} strings in both languages`);
}
/* 1fe. THE SONG HELP POP-UP (app/songhelp.js, Jonathan, 2026-11-25): what a song that does not load shows, by cause.
   RUN, not read, in the 0b render context: (1) songHelpRoute on every case (10 codes x offline x teacher x closed once
   x another dialog open = 160; 'server', any Firestore error code, is the card's line only: reviews R1-3, R2-5), its four totals pinned and the brief's named cases spelled out; (2) songLoadFailed with
   spies on gateToast and songHelpOpen: the pop-up opens 'unknown', or 'full' once the page saw a QuotaExceededError,
   the toast gets a Help button after a close, offline keeps today's toast, sf.limit shows nothing extra; (3) the
   pop-up drawn in both languages and both states, its lines in the pinned order (full: the line, the Downloads
   steps, then the main button (it reloads, so the steps come first: the lead, 2026-11-25), then play / restart / teacher; unknown: play, the button, Downloads, restart, teacher), every
   line in English and Spanish; (4) the button's work on a fake CacheStorage: the two audio caches go (the names
   sw.js and tools/sw-audio-map.mjs pin), the shell cache and anything else stay, localStorage is untouched, and the
   order is stop the audio, clear, send unsaved progress AND wait for it (a save already on the wire lands first),
   mark the reload as the update's (so the student lands back where they were), reload; a send that fails leaves the
   work unsaved, so the button reloads NOTHING, comes back usable (a stand-in button and note line), and the line under it
   says songHelp.notSaved, or save.notSavedYet when offline, and a later press works (never reload over unsaved work,
   the update reload's rule in app/start.js; reviews R1-1, R2-1, R2-6); a cache delete that throws at once still lets
   the clear resolve and the press reload (R1-4, R2-1); a close while the press clears or waits for the save cancels it:
   no reload, and the button is drawn ready again (R2-7); (5) the three <audio> error sites call songLoadFailed()
   and none shows the old toast itself. */
const SH_ROUTES = { popup: 2, 'toast-help': 6, toast: 12, none: 140 };
const SH_ORDER = {
  full: ['songHelp.full', 'songHelp.downloads', 'songHelp.dl1', 'songHelp.dl2', 'songHelp.dl3', 'songHelp.dl4', 'songHelp.dl5', 'songHelp.clearBtn', 'songHelp.keeps', 'songHelp.then', 'songHelp.play', 'songHelp.restart', 'songHelp.teacher', 'songHelp.close'],
  unknown: ['songHelp.title', 'songHelp.tryOrder', 'songHelp.play', 'songHelp.clearBtn', 'songHelp.keeps', 'songHelp.downloads', 'songHelp.dl1', 'songHelp.dl2', 'songHelp.dl3', 'songHelp.dl4', 'songHelp.dl5', 'songHelp.restart', 'songHelp.teacher', 'songHelp.close'],
};
async function checkSongHelp(ctx, i18nTable) {
  head('1fe. Song help pop-up: a song that does not load shows what fits the cause (run in the render context)');
  let bad = 0, asserts = 0;
  const flag = m => { err('1fe: ' + m); TALLY.problems++; bad++; };
  const is = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['songHelpRoute', 'songLoadFailed', 'songHelpHtml', 'songHelpClearSaved', 'songHelpClearAndReload', 'songHelpIsFull', 'songFilesClearDevice'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1fe)'); return; }
  // 1. The route, every case.
  const CODES = ['', 'failed', 'offline', 'limit', 'clock', 'signin', 'denied', 'notready', 'cancelled', 'server'];
  const tally = { popup: 0, 'toast-help': 0, toast: 0, none: 0 };
  let cases = 0;
  for (const code of CODES) for (const offline of [false, true]) for (const teacher of [false, true]) for (const closedOnce of [false, true]) for (const otherOverlay of [false, true]) {
    ctx.__shO = { code, offline, teacher, closedOnce, otherOverlay };
    const r = run('songHelpRoute(window.__shO)'); cases++;
    if (!(r in tally)) { flag(`songHelpRoute(${JSON.stringify(ctx.__shO)}) gave ${r}`); continue; }
    tally[r]++;
  }
  is(JSON.stringify(tally) === JSON.stringify(SH_ROUTES), `the ${cases} route cases give ${JSON.stringify(tally)}, pinned ${JSON.stringify(SH_ROUTES)}`);
  const R = o => { ctx.__shO = Object.assign({ code: '', offline: false, teacher: false, closedOnce: false, otherOverlay: false }, o); return run('songHelpRoute(window.__shO)'); };
  is(R({ offline: true }) === 'toast', 'offline, an <audio> error: today\'s toast only (clearing space does not fix Wi-Fi)');
  is(R({ code: 'clock' }) === 'none' && R({ code: 'limit' }) === 'none', 'sf.clock and sf.limit: their own line, no pop-up');
  is(R({ code: 'server' }) === 'none', 'a failure on Firestore\'s side (server): the card\'s "press play again later" line (sf.server), no pop-up (emptying Downloads cannot fix it)');
  is(R({}) === 'popup' && R({ code: 'failed' }) === 'popup', 'an <audio> error or a private song\'s "failed", online: the pop-up');
  is(R({ closedOnce: true }) === 'toast-help' && R({ otherOverlay: true }) === 'toast-help', 'closed once, or another dialog open: the toast with Help, never a second pop-up');
  is(R({ teacher: true }) === 'toast' && R({ teacher: true, code: 'failed' }) === 'none', 'the teacher console: today\'s toast, never the pop-up');
  // 2. songLoadFailed, with spies.
  const saved = { gateToast: ctx.gateToast, songHelpOpen: ctx.songHelpOpen, qsa: ctx.document.querySelectorAll, online: ctx.navigator.onLine };
  const calls = [];
  ctx.gateToast = (msg, action) => calls.push(['toast', msg, action ? action.label : null]);
  ctx.songHelpOpen = state => calls.push(['open', state]);
  /* The page as index.html has it: the Games and Live In-Class Games screens carry aria-modal="true", hidden. */
  const dlg = (shown, own) => ({ hidden: !shown, closest: s => (own && s === '#song-help-overlay') || (!shown && s === '[hidden]') ? {} : null, getClientRects: () => shown ? [{}] : [] });
  let modals = [dlg(false), dlg(false)];
  ctx.document.querySelectorAll = sel => sel === '[aria-modal="true"]' ? modals : [];
  const settle = () => new Promise(r => setTimeout(r, 0));
  try {
    run('setLang("en"); songHelpClosedOnce = false; sfQuotaHit = false;');
    const step = async (expr, want, label) => { calls.length = 0; const r = run(expr); await settle(); is(r === want[0] && JSON.stringify(calls) === JSON.stringify(want[1]), `${label}: ${expr} gave ${r} ${JSON.stringify(calls)}`); };
    await step('songLoadFailed()', ['popup', [['open', 'unknown']]], 'an <audio> error opens the pop-up, unknown cause (the hidden Games screens do not count as an open dialog)');
    modals = [dlg(false), dlg(true)];
    await step('songLoadFailed()', ['toast-help', [['toast', run('t("ca.snipLoadFailed")'), 'Help']]], 'another dialog shown: the toast with Help, never the pop-up on top of it');
    modals = [dlg(false), dlg(true, true)];
    await step('songLoadFailed()', ['popup', [['open', 'unknown']]], 'the song help pop-up itself does not count as another dialog');
    modals = [dlg(false), dlg(false)];
    await step('songLoadFailed("limit")', ['none', []], 'the monthly limit: nothing beyond the card\'s own line');
    run('sfQuotaHit = true');
    await step('songLoadFailed("failed")', ['popup', [['open', 'full']]], 'after a QuotaExceededError: the pop-up opens "This Chromebook is full."');
    run('sfQuotaHit = false; songHelpClosedOnce = true');
    await step('songLoadFailed()', ['toast-help', [['toast', run('t("ca.snipLoadFailed")'), 'Help']]], 'after a close: the old toast with a Help button');
    run('songHelpClosedOnce = false'); ctx.navigator.onLine = false;
    await step('songLoadFailed()', ['toast', [['toast', run('t("ca.snipLoadFailed")'), null]]], 'offline: today\'s toast, no Help');
  } finally {
    Object.assign(ctx, { gateToast: saved.gateToast, songHelpOpen: saved.songHelpOpen });
    ctx.document.querySelectorAll = saved.qsa; ctx.navigator.onLine = saved.online;
    run('songHelpClosedOnce = false; sfQuotaHit = false;');
  }
  // 3. The pop-up, both languages, both states.
  let drawn = 0;
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + JSON.stringify(lang) + ')');
      for (const state of ['full', 'unknown']) {
        const html = String(run(`songHelpHtml(${JSON.stringify(state)})`)); drawn++;
        const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]);
        is(JSON.stringify(keys) === JSON.stringify(SH_ORDER[state]), `${state} (${lang}): the lines are ${keys.join(' > ')}, pinned ${SH_ORDER[state].join(' > ')}`);
        for (const m of html.matchAll(/data-i18n="([^"]+)">([^<]*)</g)) {
          const e = i18nTable && i18nTable[m[1]];
          is(!!(e && e.en && e.es && e.en !== e.es), `${m[1]}: missing, or the same, in English and Spanish`);
          is(m[2] === String(run(`escHtml(t(${JSON.stringify(m[1])}))`)), `${state} (${lang}): ${m[1]} draws "${m[2]}"`);
        }
        is((html.match(/id="song-help-clear"/g) || []).length === 1 && /onclick="songHelpClearAndReload\(\)"/.test(html), `${state} (${lang}): one main button, id song-help-clear, calling songHelpClearAndReload()`);
        is((html.match(/<li>/g) || []).length === (state === 'full' ? 8 : 10), `${state} (${lang}): ${(html.match(/<li>/g) || []).length} list lines, pinned ${state === 'full' ? 8 : 10}`);
        is((html.match(/onclick="songHelpClose\(\)"/g) || []).length === 2, `${state} (${lang}): the ✕ and the Close button both close it`);
        for (const h of html.matchAll(/ onclick="([^"]*)"/g)) { try { new Function(h[1]); } catch { flag(`${state} (${lang}): a handler does not compile: ${h[1]}`); } }
      }
    }
  } finally { run('setLang("en")'); }
  // 4. The main button's work, on fakes.
  const names = JSON.parse(run('JSON.stringify(SONG_HELP_AUDIO_CACHES)'));
  const swSrc = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const swName = re => (re.exec(swSrc) || [])[1];
  const shell = swName(/const CACHE_VERSION = '([^']+)'/);
  is(JSON.stringify(names) === JSON.stringify([AUDIO_CACHE_NAME, AUDIO_HASH_CACHE_NAME]) && names[0] === swName(/const AUDIO_CACHE = '([^']+)'/) && names[1] === swName(/const AUDIO_HASH_CACHE = '([^']+)'/),
    `SONG_HELP_AUDIO_CACHES is ${JSON.stringify(names)}; it must be sw.js's AUDIO_CACHE and AUDIO_HASH_CACHE (tools/sw-audio-map.mjs)`);
  is(!!shell && !names.includes(shell) && !names.some(n => /^guitar-class-\d{4}-\d{2}-\d{2}-[0-9a-f]+$/.test(n)), `the pop-up's cache names must never be the shell cache (${shell})`);
  const store = new Set([...names, shell, 'guitar-class-2026-01-01-0123456789', 'someone-else']);
  const log = [];
  const savedR = { caches: ctx.caches, stopCardAudio: ctx.stopCardAudio, flushSave: ctx.flushSave, swResumeSave: ctx.swResumeSave, reload: ctx.location.reload,
    gid: ctx.document.getElementById, qs: ctx.document.querySelector, rel: ctx.document.removeEventListener, closeOverlay: ctx.closeOverlay, online: ctx.navigator.onLine };
  /* Stand-ins for the pop-up's button, its note line and the overlay (review R2-1, R2-7). */
  const shEl = () => ({ disabled: false, textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, remove() { this.removed = true; } });
  let shBtn = shEl(), shNote = shEl(), shOv = shEl();
  ctx.document.getElementById = id => id === 'song-help-clear' ? shBtn : id === 'song-help-overlay' ? (shOv.removed ? null : shOv) : (savedR.gid ? savedR.gid(id) : null);
  ctx.document.querySelector = sel => sel === '#song-help-overlay .song-help-note' ? (shOv.removed ? null : shNote) : (savedR.qs ? savedR.qs(sel) : null);
  ctx.document.removeEventListener = () => {};
  ctx.closeOverlay = () => {};
  const shFresh = () => { shBtn = shEl(); shNote = shEl(); shOv = shEl(); shBtn.textContent = run('t("songHelp.clearBtn")'); shNote.attrs['data-i18n'] = 'songHelp.keeps'; };
  const defer = () => { let res; const pr = new Promise(r => { res = r; }); pr.res = res; return pr; };
  const shSettle = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };
  ctx.caches = { delete: async n => { log.push('delete ' + n); return store.delete(n); }, keys: async () => [...store] };
  ctx.stopCardAudio = () => log.push('stop');
  /* The fake send lands (the test key is saved) unless flushFails: then it stays unsaved, as after a failed write. */
  let flushFails = false;
  ctx.flushSave = async () => { log.push('flush'); if (!flushFails) run('_dirtyKeys.delete("1fe-test")'); };
  ctx.swResumeSave = () => log.push('resume ' + ctx.sessionStorage.getItem('gcSwUpdating'));
  ctx.location.reload = () => log.push('reload');
  ctx.localStorage.setItem('1fe-keep', '1');
  const lsBefore = JSON.stringify(ctx.localStorage._d);
  try {
    const r = await run('songHelpClearSaved()');
    is(JSON.stringify(r.caches) === JSON.stringify(names) && r.songFiles === false && store.size === 3 && store.has(shell), `songHelpClearSaved deleted ${JSON.stringify(r.caches)} (songFiles ${r.songFiles}); left ${[...store].join(', ')}`);
    names.forEach(n => store.add(n)); log.length = 0;
    run('songHelpBusy = false; _dirtyKeys.add("1fe-test")');
    flushFails = true;
    for (const online of [true, false]) {
      names.forEach(n => store.add(n)); log.length = 0; shFresh(); ctx.navigator.onLine = online;
      await run('songHelpClearAndReload()');
      const wantFail = ['stop', ...names.map(n => 'delete ' + n), 'flush'];
      is(JSON.stringify(log) === JSON.stringify(wantFail) && run('songHelpBusy') === false && run('_dirtyKeys.has("1fe-test")'),
        `a send that fails (${online ? 'online' : 'offline'}): the main button ran ${log.join(' > ')} (busy ${run('songHelpBusy')}); pinned ${wantFail.join(' > ')}, no reload over unsaved work, and the button free again`);
      is(shBtn.disabled === false && shBtn.attrs['data-i18n'] === 'songHelp.clearBtn' && shBtn.textContent === run('t("songHelp.clearBtn")'),
        `a send that fails (${online ? 'online' : 'offline'}): the button must come back usable (disabled ${shBtn.disabled}, ${shBtn.attrs['data-i18n']}, "${shBtn.textContent}")`);
      const noteKey = online ? 'songHelp.notSaved' : 'save.notSavedYet';
      is(shNote.attrs['data-i18n'] === noteKey && shNote.attrs.role === 'alert' && shNote.textContent === run(`t(${JSON.stringify(noteKey)})`),
        `a send that fails (${online ? 'online' : 'offline'}): the line under the button must say ${noteKey} (role alert); it says ${shNote.attrs['data-i18n']} "${shNote.textContent}"`);
    }
    ctx.navigator.onLine = savedR.online;
    for (const k of ['songHelp.notSaved', 'save.notSavedYet']) { const e = i18nTable && i18nTable[k]; is(!!(e && e.en && e.es && e.en !== e.es), `${k}: missing, or the same, in English and Spanish`); }
    flushFails = false;
    /* A cache delete that throws at once (a SecurityError): the clear still resolves, deletes the other cache, and the
       press still reloads (review R1-4, R2-1). */
    names.forEach(n => store.add(n)); log.length = 0; shFresh();
    const delOk = ctx.caches.delete;
    ctx.caches.delete = n => { if (n === names[0]) { log.push('throw ' + n); throw Object.assign(new Error('blocked'), { name: 'SecurityError' }); } return delOk(n); };
    let thr = null, rT = null;
    try { rT = await run('songHelpClearSaved()'); } catch (e) { thr = e; }
    is(!thr && rT && JSON.stringify(rT.caches) === JSON.stringify(names.slice(1)) && !store.has(names[1]),
      `a cache delete that throws at once: songHelpClearSaved must resolve and still delete the others; it ${thr ? 'rejected (' + thr.name + ')' : 'gave ' + JSON.stringify(rT && rT.caches)}`);
    names.forEach(n => store.add(n)); log.length = 0; shFresh();
    run('songHelpBusy = false; _dirtyKeys.add("1fe-test")');
    await run('songHelpClearAndReload()');
    const wantThrow = ['stop', 'throw ' + names[0], ...names.slice(1).map(n => 'delete ' + n), 'flush', 'resume 1', 'reload'];
    is(JSON.stringify(log) === JSON.stringify(wantThrow), `a cache delete that throws at once: the main button ran ${log.join(' > ')}; pinned ${wantThrow.join(' > ')}`);
    ctx.caches.delete = delOk;
    run('songHelpBusy = false'); ctx.sessionStorage.removeItem('gcSwUpdating');
    /* Closed mid-clear (review R2-7): a close while the caches are still clearing, or while the save is still being
       waited for, cancels the press: no reload ever lands, and a pop-up opened again shows the button ready. */
    for (const stage of ['clearing', 'saving']) {
      names.forEach(n => store.add(n)); log.length = 0; shFresh();
      const gate = defer();
      if (stage === 'clearing') ctx.caches.delete = n => { log.push('delete ' + n); return gate.then(() => store.delete(n)); };
      else ctx.flushSave = () => { log.push('flush'); return gate.then(() => run('_dirtyKeys.delete("1fe-test")')); };
      run('_dirtyKeys.add("1fe-test")');
      const pr = run('songHelpClearAndReload()');
      await shSettle();
      const working = String(run('songHelpClearHtml()'));
      is(/ disabled /.test(working) && /data-i18n="songHelp\.clearing"/.test(working), `closed mid-clear (${stage}): while the press works, a drawing of the button must show it working (disabled, songHelp.clearing): ${working.slice(0, 160)}`);
      run('songHelpClose()');
      gate.res();
      await pr; await shSettle();
      const want = stage === 'clearing' ? ['stop', ...names.map(n => 'delete ' + n)] : ['stop', ...names.map(n => 'delete ' + n), 'flush'];
      is(JSON.stringify(log) === JSON.stringify(want) && run('songHelpBusy') === false,
        `closed mid-clear (${stage}): the press ran ${log.join(' > ')} (busy ${run('songHelpBusy')}); pinned ${want.join(' > ')}: no reload after a close`);
      const again = String(run('songHelpClearHtml()'));
      is(!/ disabled/.test(again) && /data-i18n="songHelp\.clearBtn"/.test(again), `closed mid-clear (${stage}): the pop-up opened again must show the button ready: ${again.slice(0, 160)}`);
      ctx.caches.delete = delOk; ctx.flushSave = async () => { log.push('flush'); if (!flushFails) run('_dirtyKeys.delete("1fe-test")'); };
      /* The reopened button works: a press reloads (and the cancelled press, done by now, adds nothing). */
      names.forEach(n => store.add(n)); log.length = 0; shFresh(); run('songHelpClosedOnce = false');
      run('_dirtyKeys.add("1fe-test")');
      await run('songHelpClearAndReload()'); await shSettle();
      const wantAgain = ['stop', ...names.map(n => 'delete ' + n), 'flush', 'resume 1', 'reload'];
      is(JSON.stringify(log) === JSON.stringify(wantAgain), `closed mid-clear (${stage}), opened again: a press ran ${log.join(' > ')}; pinned ${wantAgain.join(' > ')}`);
      run('songHelpBusy = false'); ctx.sessionStorage.removeItem('gcSwUpdating');
    }
    /* A save already on the wire (_flushP) with nothing else dirty: the reload waits for it to land. */
    names.forEach(n => store.add(n)); log.length = 0;
    ctx.__shWire = () => log.push('landed');
    run('_dirtyKeys.delete("1fe-test"); _flushP = new Promise(r => setTimeout(() => { __shWire(); _flushP = null; r(); }, 5))');
    await run('songHelpClearAndReload()');
    const wantWire = ['stop', ...names.map(n => 'delete ' + n), 'landed', 'flush', 'resume 1', 'reload'];
    is(JSON.stringify(log) === JSON.stringify(wantWire), `a save on the wire: the main button ran ${log.join(' > ')}; pinned ${wantWire.join(' > ')}`);
    names.forEach(n => store.add(n)); log.length = 0;
    run('songHelpBusy = false; _dirtyKeys.add("1fe-test")');
    await run('songHelpClearAndReload()');
    const want = ['stop', ...names.map(n => 'delete ' + n), 'flush', 'resume 1', 'reload'];
    is(JSON.stringify(log) === JSON.stringify(want), `the main button ran ${log.join(' > ')}; pinned ${want.join(' > ')}`);
    is(JSON.stringify(ctx.localStorage._d) === lsBefore && ctx.localStorage.getItem('1fe-keep') === '1', 'the main button changed localStorage');
    log.length = 0;
    await run('songHelpClearAndReload()');
    is(log.length === 0, `a second press while the first is on its way does nothing: ${log.join(' > ')}`);
  } finally {
    ctx.caches = savedR.caches; ctx.stopCardAudio = savedR.stopCardAudio; ctx.flushSave = savedR.flushSave; ctx.swResumeSave = savedR.swResumeSave; ctx.location.reload = savedR.reload;
    if (savedR.caches === undefined) delete ctx.caches;
    ctx.document.getElementById = savedR.gid; ctx.document.querySelector = savedR.qs; ctx.document.removeEventListener = savedR.rel; ctx.closeOverlay = savedR.closeOverlay; ctx.navigator.onLine = savedR.online;
    if (savedR.rel === undefined) delete ctx.document.removeEventListener;
    if (savedR.qs === undefined) delete ctx.document.querySelector;
    run('songHelpBusy = false; songHelpClosedOnce = false; _dirtyKeys.delete("1fe-test"); _flushP = null');
    delete ctx.__shWire;
    ctx.sessionStorage.removeItem('gcSwUpdating'); ctx.localStorage.removeItem('1fe-keep');
  }
  // 5. The three <audio> error sites.
  const sites = { 'app/snippets.js': 'function snipAudioError', 'app/cards.js': 'function pcAudioError', 'app/drills-call.js': "audio.addEventListener('error'," };
  let oldToasts = 0;
  for (const f of readdirSync(join(ROOT, 'app')).filter(x => x.endsWith('.js'))) oldToasts += (stripJsComments(readFileSync(join(ROOT, 'app', f), 'utf8')).match(/gateToast\(t\('ca\.snipLoadFailed'\)\)/g) || []).length;
  is(oldToasts === 0, `${oldToasts} place(s) in app/*.js still show the old toast themselves (gateToast(t('ca.snipLoadFailed'))): send them through songLoadFailed()`);
  for (const [f, anchor] of Object.entries(sites)) {
    const src = stripJsComments(readFileSync(join(ROOT, f), 'utf8'));
    const at = src.indexOf(anchor);
    is(at >= 0 && /songLoadFailed\(\)/.test(src.slice(at, at + 600)), `${f}: the <audio> error (${anchor}) no longer calls songLoadFailed()`);
  }
  if (!bad) ok(`1fe: ${cases} route cases (${Object.entries(tally).map(([k, v]) => k + ' ' + v).join(', ')}) · songLoadFailed: 7 cases with spies (incl. the hidden aria-modal screens) · ${drawn} drawings (EN + ES, full + unknown) in the pinned order · the button: 2 audio caches deleted, the shell cache and 2 others kept, stop > clear > flush and wait (a save on the wire lands first) > update-reload mark > reload, a failed send reloads nothing and gives the button back with its line (songHelp.notSaved online, save.notSavedYet offline), a delete that throws at once, closed mid-clear (clearing, saving): no reload, opened again ready, localStorage untouched · 3 <audio> error sites · ${asserts} asserts`);
}
/* 1fc. THE SPEED LADDER (ca-54, Jonathan, 2026-11-24): card.rounds, card.slowestRate 0.9, card.startStop 'slowest',
   card.buildLaps 1. Three decisions are pinned here, and each is the ONE exception to a rule every other card keeps:
   (1) the bottom stop is the slow file at 0.9 (90 BPM), not SLOWEST_RATE 0.8 (80); the card opens on it, not on Normal;
   (2) a round climbs after ONE time through a stop (Build up speed's usual is PC_BUILD_LAPS, 2) and, since 2026-11-24, STOPS and asks
   (Got it / Practice again) instead of rolling on; (3) its ONE round's lap is the verse AND the chorus. No other card may carry any of these settings. The
   code is run, not read: the card is drawn in both languages and the real pcLoopNext / pcLoopEndBars / pcLoopStatus
   run on a fake card element built from what was drawn, so the stop ticks, the BPM each stop plays and the laps a
   stop lasts come out of the real functions. Another slowest card is drawn beside it and must be unchanged. */
const FC_CARD = 'ca-54', FC_ASSERTS = 84;   // 2026-12-09: +14, THE LADDER REMEMBERS (4, plus 10 for each ladder card: a second ladder adds 10)
function checkSpeedLadder(ctx, i18nTable) {
  head('1fc. The speed ladder (ca-54): one round, bottom stop 90, opens there, stops and asks after each stop; no other card has these settings');
  let bad = 0, asserts = 0;
  const flag = m => { err('1fc: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['pcLoopNext', 'pcLoopEndBars', 'pcLoopStatus', 'pcRoundsOf', 'pcRoundIn', 'pcBuildLaps', 'pcSlowestRate', 'pcBuildStops', 'pcFromRound', 'pcLadderPause', 'pcStopBpm', 'pcLadderGo', 'caCardBodyHtml', 'pcLayout'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1fc)'); return; }
  const is = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  const acts = run('(window.CLASS_ACTIVITIES || []).filter(a => a && a.card)');
  // 1. No other card carries a ladder setting.
  for (const f of ['rounds', 'slowestRate', 'startStop', 'buildLaps']) {
    const ids = acts.filter(a => a.card[f] !== undefined).map(a => a.id);
    is(ids.length === 1 && ids[0] === FC_CARD, `card.${f} is on [${ids.join(', ')}], pinned to [${FC_CARD}] alone`);
  }
  const card = acts.find(a => a.id === FC_CARD), other = acts.find(a => a.id === 'ca-33');
  if (!card || !other) { flag(`${FC_CARD} or ca-33 not found`); return; }
  is(card.card.slowestRate === 0.9 && card.card.startStop === 'slowest' && card.card.buildLaps === 1, `${FC_CARD}: slowestRate ${card.card.slowestRate}, startStop ${card.card.startStop}, buildLaps ${card.card.buildLaps}; pinned 0.9, 'slowest', 1`);
  const rr = JSON.stringify((card.card.rounds || []).map(r => [r.from, r.to, r.startStop]));
  is(rr === '[[0,1,0]]', `${FC_CARD}: the rounds are ${rr}, pinned ONE round: verse + chorus as one lap from the bottom stop (2026-11-24: no separate verse and chorus parts)`);
  is(!(card.card.checks || []).some(x => x && x.levelUp) && (card.card.checks || []).length === 2, `${FC_CARD}: two plain checks (up to 112, record speed) and no Level up`);
  is(card.card.sections.length === 2 && card.card.sections[0] === other.card.sections.find(x => x.label === 'Verse 1') && card.card.sections[1] === other.card.sections.find(x => x.label === 'Chorus 1'), `${FC_CARD}: its sections are ca-33's Verse 1 and Chorus 1 (the same objects)`);
  // 2. pcRoundsOf refuses a malformed list (the card then draws its section chips).
  is(run('pcRoundsOf({ rounds: [{ from: 0, to: 2 }] }, 2)') === null && run('pcRoundsOf({ rounds: [{ from: 1, to: 0 }] }, 2)') === null && run('pcRoundsOf({ rounds: [{ from: 0, to: 0, startStop: 4 }] }, 2)') === null && run('pcRoundsOf({ rounds: [] }, 2)') === null && run('pcRoundsOf({}, 2)') === null && run('pcRoundsOf({ rounds: [{ from: 0, to: 1, startStop: 1 }] }, 2).length') === 1, 'pcRoundsOf accepts or refuses a rounds list the wrong way');
  is(run('pcBuildLaps({ dataset: {} })') === run('PC_BUILD_LAPS') && run('pcBuildLaps({ dataset: { buildLaps: "1" } })') === 1 && run('pcBuildLaps(null)') === run('PC_BUILD_LAPS'), 'pcBuildLaps: a card without data-build-laps must climb after PC_BUILD_LAPS laps, one with "1" after one');
  is(run('pcSlowestRate({})') === run('SLOWEST_RATE') && run('SLOWEST_RATE') === 0.8 && run('pcSlowestRate({ slowestRate: 0.9 })') === 0.9 && run('pcSlowestRate({ slowestRate: 1.2 })') === 0.8, 'pcSlowestRate: the usual bottom stop is SLOWEST_RATE (0.8), 0.9 only where the card says so');
  const saveLang = run('getLang()');
  let rendered = 0;
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + JSON.stringify(lang) + ')');
      for (const preview of [false, true]) {
        ctx.__fcCard = card;
        const html = String(run('caCardBodyHtml(window.__fcCard' + (preview ? ', { preview: true }' : '') + ')'));
        rendered++;
        const w = `${FC_CARD} (${lang}${preview ? ', console preview' : ''})`;
        const root = (/<div class="pc"[^>]*>/.exec(html) || [''])[0];
        is(/ data-slow="1" data-rate="0.9"/.test(root) && / data-build-laps="1"/.test(root), `${w}: the card element opens on the slow file at 0.9 with data-build-laps 1: ${root}`);
        const ticks = [...html.matchAll(/<span class="pc-speed-tick[^"]*"[^>]*data-speed="(\w+)" data-rate="([\d.]+)" data-label="([^"]*)"/g)].map(m => [m[1], m[2], m[3]]);
        is(ticks.length === 4 && ticks.map(x => x[0] + ':' + x[1]).join(' ') === 'slowest:0.9 slower:1 slow:0.9000 normal:1', `${w}: the four stops are ${ticks.map(x => x[0] + ':' + x[1]).join(' ')}`);
        is(ticks.length === 4 && ticks.map(x => x[2].split(', ')[1]).join(' ') === '0.7× 0.8× 0.9× 1×', `${w}: the stops read ${ticks.map(x => x[2]).join(' | ')}`);
        is(/<input type="range" class="pc-speed-range" min="0" max="3" step="1" value="0"/.test(html) && /pc-speed-tick on" style="--i:0"/.test(html), `${w}: the slider opens on its first stop`);
        is(!/class="pc-sec/.test(html) && !/class="pc-secs"/.test(html) && !/class="pc-hint"/.test(html), `${w}: no round buttons, no section chips and no hint (one round: Play starts it)`);
        is(!/pc-loop/.test(html), `${w}: no Loop / Build / Stay switch is drawn`);
        const ask = (/<div class="pc-ask"[^>]*>[\s\S]*?<\/div><\/div>/.exec(html) || [''])[0];
        is(/ hidden>/.test(ask) && (ask.match(/<button type="button" class="pc-ask-btn/g) || []).length === 2 && />(Got it|Lo tengo)<\/button>/.test(ask) && />(Practice again|Practicar otra vez)<\/button>/.test(ask), `${w}: the prompt is drawn hidden with its two buttons, Got it and Practice again: ${ask}`);
        /* THE STAIRCASE AND THE POP-UP (2026-12-01, app/cards-loop.js): the card element says data-ladder (styles.css hides the
           slider behind the staircase and pops the prompt up), the staircase reads the same tempos pcStopBpm names, the first
           step is lit, the top step has the flag, and the prompt has its title line. */
        const rungs = [...html.matchAll(/<button type="button" class="pc-rung( now)?" style="--i:(\d)" data-rung="\d"[^>]*>(?:<span class="pc-rung-bpm">(\d+)<\/span>)(<span class="pc-rung-flag")?/g)].map(m => (m[1] ? '*' : '') + m[3] + (m[4] ? 'F' : ''));
        is(/ data-ladder="1"/.test(root) && rungs.join(' ') === '*90 100 112 125F' && /<p class="pc-ask-head"><\/p>/.test(ask), `${w}: data-ladder on the card, the staircase reads ${rungs.join(' ')} (want *90 100 112 125F: the first lit, the flag on top) and the prompt has its title line`);
      }
    }
    // 3. Another slowest card is untouched.
    ctx.__fcOther = other;
    const oh = String(run('caCardBodyHtml(window.__fcOther)'));
    const oroot = (/<div class="pc"[^>]*>/.exec(oh) || [''])[0];
    is(/ data-slow="" data-rate="1"/.test(oroot) && !/data-build-laps/.test(oroot), `ca-33: still opens on Normal with the usual build: ${oroot}`);
    is(/data-speed="slowest" data-rate="0.8"/.test(oh) && /value="3"/.test(oh) && !/pc-round/.test(oh), 'ca-33: its bottom stop is still 0.8 and it still opens on Normal');
    is(!/data-ladder/.test(oroot) && !/pc-rung/.test(oh) && !/pc-ask/.test(oh), 'ca-33: no staircase, no data-ladder and no prompt (the speed ladder\'s look is ca-54\'s alone)');
    // 4. The real stop logic, on a fake card element made of what was drawn (English).
    run('setLang("en")');
    ctx.__fcCard = card;
    const html = String(run('caCardBodyHtml(window.__fcCard)'));
    ctx.__fcTicks = [...html.matchAll(/data-speed="(\w+)" data-rate="([\d.]+)"/g)].map(m => ({ dataset: { speed: m[1], rate: m[2] } }));
    ctx.__fcStatus = { innerHTML: '' };
    run(`window.__fcMk = function(round, stop, laps, hold){
      const root = { dataset: { loop: '1', build: '1', buildLaps: '1', round: String(round), hold: hold ? '1' : '' },
        querySelectorAll(sel){ return sel === '.pc-speed4 .pc-speed-tick' ? window.__fcTicks : []; },
        querySelector(sel){ return sel === '.pc-status' ? window.__fcStatus : null; } };
      const L = pcLayout(caView(window.__fcCard)), r = L.rounds[round];
      return { root, L, loopSi: r.from, loopTo: r.to, build: { stop, laps }, counting: false, laps: 0 };
    };`);
    const next = (round, stop, laps, hold) => run(`(() => { const st = window.__fcMk(${round}, ${stop}, ${laps}, ${!!hold}); const n = pcLoopNext(st); return n ? { stop: n.stop, slow: n.slow, rate: n.rate } : null; })()`);
    // One lap a stop: from every stop of every round the next lap is the next stop; the top stop has none; Stay holds.
    for (const round of [0]) {
      const first = 0;
      const got = []; for (let st = first; st <= 3; st++) { const n = next(round, st, 0); got.push(n ? n.stop : null); }
      const want = []; for (let st = first; st < 3; st++) want.push(st + 1); want.push(null);
      is(JSON.stringify(got) === JSON.stringify(want), `round ${round + 1}: the stops it climbs to are ${JSON.stringify(got)}, want ${JSON.stringify(want)} (one time through each)`);
      is(next(round, first, 0, true) === null, `round ${round + 1}: Stay at this speed must hold the stop`);
    }
    is(JSON.stringify(next(0, 0, 0)) === '{"stop":1,"slow":true,"rate":"1"}' && JSON.stringify(next(0, 1, 0)) === '{"stop":2,"slow":false,"rate":"0.9000"}', 'the climb is 90 (slow file x0.9) -> 100 (slow file) -> 112 (fast file x0.9) -> 125 (fast file)');
    // Build's usual two laps is unchanged where a card has no data-build-laps (the fake element, without it).
    is(run(`(() => { const st = window.__fcMk(0, 0, 0); delete st.root.dataset.buildLaps; return pcLoopNext(st) === null; })()`) && run(`(() => { const st = window.__fcMk(0, 0, 1); delete st.root.dataset.buildLaps; const n = pcLoopNext(st); return !!n && n.stop === 1; })()`), 'with no data-build-laps a card still climbs after TWO laps (Build up speed, unchanged)');
    // A lap is the round's sections: the verse is 16 bars, the chorus ends at bar 24 of the window, verse + chorus is 24.
    const ends = [0].map(r => run(`pcLoopEndBars(window.__fcMk(${r}, 0, 0))`));
    is(JSON.stringify(ends) === '[24]', `a lap ends at window bar ${JSON.stringify(ends)}, pinned [24] (verse + chorus: the lap runs to the end of the card)`);
    is(run(`(() => { const st = window.__fcMk(0, 0, 0); delete st.loopTo; return pcLoopEndBars(st); })()`) === 16 && run(`(() => { const st = window.__fcMk(0, 0, 0); st.loopSi = 1; delete st.loopTo; return pcLoopEndBars(st); })()`) === 24, 'a loop with no loopTo (every other card) still ends at its own section');
    // The status line: the round and the BPM of the stop playing, in both languages.
    const status = (round, stop, lang) => { run(`setLang(${JSON.stringify(lang)})`); ctx.__fcStatus.innerHTML = ''; return run(`(() => { const st = window.__fcMk(${round}, ${stop}, 0); pcState = st; try { pcLoopStatus(st); } finally { pcState = null; } return window.__fcStatus.innerHTML; })()`); };
    const en = [[0, 0], [0, 1], [0, 2], [0, 3]].map(([r, st]) => status(r, st, 'en'));
    is(en.join('|') === 'Verse + Chorus at 90 BPM|Verse + Chorus at 100 BPM|Verse + Chorus at 112 BPM|Verse + Chorus at 125 BPM', `the status line reads: ${en.join(' | ')}`);
    const es = [[0, 0], [0, 1]].map(([r, st]) => status(r, st, 'es'));
    is(es.join('|') === 'Estrofa + coro a 90 BPM|Estrofa + coro a 100 BPM', `the Spanish status line reads: ${es.join(' | ')}`);
    /* The stop-and-ask (pcLadderPause / pcStopBpm, app/cards-loop.js): with the prompt on the card a ladder never climbs by
       itself (pcLoopNext null at every stop) and its prompt names the tempo just played; with Build off (a speed picked by hand)
       it never asks. The browser tools (smoke.mjs, speed-ladder-loop.mjs) press the buttons. */
    ctx.__fcAsk = {};
    const paused = (stop, build) => run(`(() => { const st = window.__fcMk(0, ${stop}, 0); const q = st.root.querySelector; st.root.querySelector = sel => sel === '.pc-ask' ? window.__fcAsk : q.call(st.root, sel); ${build ? '' : 'st.build = null;'} return [pcLadderPause(st), pcLoopNext(st) === null]; })()`);
    is(JSON.stringify([0, 1, 2, 3].map(x => paused(x, true))) === JSON.stringify([[true, true], [true, true], [true, true], [true, true]]) && paused(1, false)[0] === false, 'a ladder with its prompt on the card pauses at every stop and never climbs by itself; with Build off (a hand-picked speed) it never pauses');
    is(JSON.stringify([0, 1, 2, 3].map(x => run(`pcStopBpm(window.__fcMk(0, ${x}, 0).root, window.__fcMk(0, ${x}, 0).L, ${x})`))) === '[90,100,112,125]', 'the prompt names the tempo just played: 90 100 112 125');
    for (const k of ['pc.roundAt', 'ca.roundHint', 'ca.roundDirections', 'pc.askGot', 'pc.askAgain', 'pc.askNext', 'pc.askLast', 'pc.askHeadNext', 'pc.askHeadTop', 'pc.ladderDone', 'pc.ladderAria', 'pc.rungAria', 'pc.rungTopAria']) { const e = i18nTable && i18nTable[k]; is(!!(e && e.en && e.es), `${k} is missing in English or Spanish`); }
    /* 5. THE LADDER REMEMBERS (Jonathan, 2026-12-09: "remember last tempo selected. make this a rule for future speed ladder
       activities"; "it should advance speed when clicking 'got it'"). Run on EVERY ladder card (one round, the four stops:
       pcLadderOpenStop), so a new ladder is held to it with no change here: a stop stored for the signed-in student is the
       stop the card draws on (slider, lit step, data-slow / data-rate as pcBuildShow sets them, the fade's time through);
       another student, the console preview, a stored value that is not a stop, and a card never played open on the first
       stop; signed out nothing is written to localStorage; Play starts at the stop shown (pcLadderShown); Got it plays the
       next stop up and Practice again the same one (pcLadderGo, with pcRoundStart caught). tools/speed-ladder-loop.mjs
       presses all of it in Chrome, across a close, a reload and a second student. */
    const ladders = acts.filter(a => run(`pcLadderOpenStop(caView(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(a.id)})), pcLayout(caView(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(a.id)}))), false)`) >= 0).map(a => a.id);
    is(ladders.length >= 1 && ladders.includes(FC_CARD), `the speed ladders found are [${ladders.join(', ')}]; ${FC_CARD} must be one`);
    is(run('typeof localStorage') === 'object' && run('typeof pcLadderMemSet') === 'function' && run('typeof pcLadderShown') === 'function', 'localStorage, pcLadderMemSet and pcLadderShown must exist in the render context');
    run(`window.__fcUser = currentUser; window.__fcMem = Object.assign({}, PC_LADDER_MEM); for (const k in PC_LADDER_MEM) delete PC_LADDER_MEM[k];`);
    try {
      const KEY = 'gc-ladderStop:fc-a';
      const opens = (id, preview) => {
        const h = String(run(`caCardBodyHtml(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)})${preview ? ', { preview: true }' : ''})`));
        const root = (/<div class="pc"[^>]*>/.exec(h) || [''])[0];
        return { stop: +((/class="pc-speed-range"[^>]*value="(\d)"/.exec(h) || [])[1] ?? -1), now: [...h.matchAll(/class="pc-rung now"[^>]*data-rung="(\d)"/g)].map(m => +m[1]).join(','),
          attrs: ((/ data-slow="[^"]*" data-rate="[^"]*"/.exec(root) || [''])[0]), pass: (/class="fade-bar" data-pass="(\d)"/.exec(h) || [])[1] || '',
          // what pcBuildShow would set on each stop, read off the ticks drawn (a slow-file stop is slowest / slower on two files)
          ticks: [...h.matchAll(/data-speed="(\w+)" data-rate="([\d.]+)"/g)].map(m => ` data-slow="${!/data-one-file="1"/.test(h) && (m[1] === 'slowest' || m[1] === 'slower') ? '1' : ''}" data-rate="${m[2]}"`) };
      };
      for (const id of ladders) {
        run(`currentUser = { uid: 'fc-a' }; localStorage.removeItem(${JSON.stringify(KEY)}); for (const k in PC_LADDER_MEM) delete PC_LADDER_MEM[k];`);
        const fresh = opens(id), first = fresh.stop;
        is(first >= 0 && fresh.now === String(first), `${id}: never played, it opens on its first stop with that step lit: ${JSON.stringify(fresh)}`);
        for (const want of [0, 1, 2, 3]) {
          run(`for (const k in PC_LADDER_MEM) delete PC_LADDER_MEM[k]; localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify({ ${JSON.stringify(id)}: ${want} }));`);
          const o = opens(id), shown = o.ticks[want];
          is(o.stop === want && o.now === String(want) && o.attrs === shown && (!o.pass || o.pass === String(want + 1)), `${id}: stored stop ${want} must draw on stop ${want} (slider ${o.stop}, lit step ${o.now}, ${o.attrs} want ${shown}, fade time ${o.pass || '-'})`);
        }
        run(`localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify({ ${JSON.stringify(id)}: 2 }))`);
        is(opens(id, true).stop === first, `${id}: the console preview opens on the first stop whatever is stored`);
        run(`currentUser = { uid: 'fc-b' }`);
        is(opens(id).stop === first, `${id}: another student on the same Chromebook opens on the first stop`);
        run(`currentUser = { uid: 'fc-a' }`);
        const junk = ['"7"', '[2]', '{ x: 1 }', '"x"'].map(v => { run(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify('{"' + id + '":')} + JSON.stringify(${v}) + '}')`); return opens(id).stop; });
        run(`localStorage.setItem(${JSON.stringify(KEY)}, 'not json')`); junk.push(opens(id).stop);
        is(junk.every(x => x === first), `${id}: a stored value that is not a stop (7, [2], an object, "x", not JSON) opens on the first stop: ${junk.join(',')}`);
        run(`localStorage.removeItem(${JSON.stringify(KEY)}); pcLadderMemSet(${JSON.stringify(id)}, 1)`);
        is(JSON.stringify(JSON.parse(run(`localStorage.getItem(${JSON.stringify(KEY)})`) || 'null')) === JSON.stringify({ [id]: 1 }) && opens(id).stop === 1, `${id}: pcLadderMemSet stores ${KEY} = {"${id}":1} and the card opens there`);
        run(`currentUser = null; for (const k in PC_LADDER_MEM) delete PC_LADDER_MEM[k]; pcLadderMemSet(${JSON.stringify(id)}, 3)`);
        const unscoped = run(`Object.keys(localStorage).filter(k => k === 'gc-ladderStop' || k.indexOf('gc-ladderStop:') === 0 && k !== ${JSON.stringify(KEY)})`);
        is(unscoped.length === 0 && opens(id).stop === 3, `${id}: signed out, a stop is kept for this page only (opens on ${opens(id).stop}, want 3) and no localStorage key is written: [${unscoped.join(', ')}]`);
      }
      run(`localStorage.removeItem(${JSON.stringify(KEY)})`);
      // Play starts at the stop shown; Got it plays the next stop up, Practice again the same stop (pcRoundStart caught).
      is(JSON.stringify(run(`pcLadderShown({ querySelector: () => ({ value: '2' }) })`)) === '{"stop":2,"laps":0}' && run(`pcLadderShown({ querySelector: () => null })`) === null && run(`pcLadderShown({ querySelector: () => ({ value: '9' }) })`) === null, 'pcLadderShown: Play starts at the slider\'s stop (2 -> {stop:2}); no slider or a stop out of range -> null (the round\'s own startStop)');
      const go = (stop, again, last) => run(`(() => { const orig = pcRoundStart; let got = null;
        const el = { hidden: false, dataset: { stop: '${stop}', last: '${last ? 1 : ''}' } };
        const root = { dataset: { round: '0', ladderTop: '' }, querySelector: sel => sel === '.pc-ask' ? el : null, querySelectorAll: () => [] };
        pcRoundStart = (r, ri, L, keep) => { got = keep ? keep.stop : 'none'; };
        try { pcLadderGo({ closest: () => root }, ${!!again}); } finally { pcRoundStart = orig; }
        return [got, root.dataset.ladderTop]; })()`);
      const gots = [0, 1, 2].map(x => go(x, false)), agains = [0, 1, 2, 3].map(x => go(x, true));
      is(JSON.stringify(gots) === '[[1,"0"],[2,"1"],[3,"2"]]' && JSON.stringify(agains.map(x => x[0])) === '[0,1,2,3]', `Got it must play the next stop up and mark the step cleared (${JSON.stringify(gots)}), Practice again the same stop (${JSON.stringify(agains.map(x => x[0]))})`);
    } finally { run(`currentUser = window.__fcUser; for (const k in PC_LADDER_MEM) delete PC_LADDER_MEM[k]; Object.assign(PC_LADDER_MEM, window.__fcMem); delete window.__fcUser; delete window.__fcMem;`); }
    is(rendered === 4, `rendered ${rendered} of 4 ladder cards`);
  } catch (e) { flag('running the ladder threw: ' + e.message); }
  finally { run('setLang(' + JSON.stringify(saveLang) + ')'); run('pcState = null'); for (const k of ['__fcCard', '__fcOther', '__fcTicks', '__fcStatus', '__fcMk', '__fcAsk']) delete ctx[k]; }
  if (asserts !== FC_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FC_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1fc: ${asserts} assertions on the real code — rounds, slowestRate, startStop and buildLaps are on ${FC_CARD} alone; its card draws in EN + ES (student and preview) on 90 · 100 · 112 · 125 (0.7× 0.8× 0.9× 1×), opens on the first stop, no round buttons or switches, a hidden prompt with Got it and Practice again; one lap a stop; the lap ends at bar 24 (verse + chorus); with the prompt on the card it pauses at every stop and never climbs by itself; the status line names the BPM; ca-33 still opens on Normal at 0.8 with two laps`);
}
/* 1fj. RELEASE DAY (Jonathan, 2026-11-27: on the day a card is released "it starts slow and climbs"). On the day a class
   card's release date (caDate) is the device's today (caTodayStr), a card that shows the Build up speed switch is drawn
   with Loop and Build up speed ON, on its bottom stop (pcReleaseDay, app/cards.js); a closed card opens that way again
   (pcLoopReset, app/cards-loop.js). Every other day it is drawn byte for byte as with no date at all (Normal, switches
   off), and never on a library card, ca-54's rounds or the console preview. RUN, not read: every view:'card' entry is
   drawn with its date set to today, to yesterday and to nothing. The real browser walk is tools/smoke.mjs. */
const FJ_RELEASE_CARDS = 0, FJ_ASSERTS = 149;   // 2026-12-30: +4, where Play starts with Loop this part on. 2026-12-16: +3, ca-94 (Middle of the Road). 2026-12-14: +3, ca-93 (Maggot Brain). 2026-12-13: -9, ca-38, ca-44 and ca-45 retired (Lyrics/Chords views of ca-29, ca-30, ca-33). 2026-12-12: +3, ca-90 (Just Like Heaven) drawn today / yesterday / undated. 2026-12-10: +3, ca-89 (Ain't No Sunshine) drawn today / yesterday / undated. 2026-12-08: +3, ca-88 (I Was Made For Lovin' You) drawn today / yesterday / undated. 2026-12-03: +3, ca-79 (Highway to Hell) drawn today / yesterday / undated. 2026-12-03: +3, ca-78 (Bad Moon Rising) drawn today / yesterday / undated. 2026-12-03: +3, ca-77 (Stand By Me) drawn today / yesterday / undated. 2026-12-03: +3, ca-76 (Cielito Lindo Play Along) drawn today / yesterday / undated.  2026-12-01: +12, ca-59..ca-62 (four new Play Along cards) drawn today / yesterday / undated.  2026-12-01: -3, ca-56 deleted (folded into ca-54). 2026-11-30: +3, ca-58 drawn today / yesterday / undated.  2026-11-29: release day switched off (PC_RELEASE_DAY_SLOW false): every card draws as undated; was 18 cards, 144
function checkReleaseDay(ctx) {
  head('1fj. Release day: a class card dated today opens with Build up speed on, on its bottom stop; every other day as before');
  let bad = 0, asserts = 0, on = 0;
  const flag = m => { err('1fj: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['pcReleaseDay', 'pcShowsBuild', 'pcBottomStopAttrs', 'pcLoopReset', 'caCardBodyHtml', 'caDate', 'caTodayStr'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1fj)'); return; }
  const is = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  const TODAY = '2026-11-27', YESTERDAY = '2026-11-26';
  run('window.__fjDates = activityDates; window.__fjToday = caTodayStr; activityDates = {}; caTodayStr = () => ' + JSON.stringify(TODAY));
  try {
    const cards = run('(window.CLASS_ACTIVITIES || []).filter(a => a && a.view === "card" && a.card)');
    /* Switched off 2026-11-29 (Jonathan: cards open at Normal; speed-up practice gets its own activities). */
    const RELEASE_ON = run('PC_RELEASE_DAY_SLOW');
    is(RELEASE_ON === false, `PC_RELEASE_DAY_SLOW is ${RELEASE_ON}, pinned false (Jonathan, 2026-11-29: every card opens at Normal on its release day too)`);
    const draw = (id, date, preview) => {
      run('activityDates = ' + (date ? JSON.stringify({ [id]: date }) : '{}'));
      return String(run('caCardBodyHtml(CLASS_ACTIVITIES.find(x => x.id === ' + JSON.stringify(id) + ')' + (preview ? ', { preview: true }' : '') + ')'));
    };
    const rootOf = h => (/<div class="pc"[^>]*>/.exec(h) || [''])[0];
    for (const a of cards) {
      const none = draw(a.id, null), yest = draw(a.id, YESTERDAY), today = draw(a.id, TODAY);
      is(yest === none, `${a.id}: dated yesterday it must draw byte for byte as with no date (Normal, switches off)`);
      is(draw(a.id, TODAY, true) === draw(a.id, null, true), `${a.id}: the console preview must not change on its release day`);
      const lib = a.library === true || !!run('caIsLibraryCard(CLASS_ACTIVITIES.find(x => x.id === ' + JSON.stringify(a.id) + '))');
      const hasBuild = /data-loop-sw="build"/.test(none) && !/data-loop-sw="build"[^>]* hidden/.test(none);
      if (!RELEASE_ON) { is(today === none, `${a.id}: release day is switched off (PC_RELEASE_DAY_SLOW), so dated today it must draw byte for byte as undated (Normal, switches off)`); continue; }
      if (lib || !hasBuild || a.card.rounds) { is(today === none, `${a.id}: ${lib ? 'a library card' : a.card.rounds ? 'a rounds card (its own startStop)' : 'a card with no Build up speed switch'} must not change on its release day`); continue; }
      on++;
      const r = rootOf(today);
      const four = /class="pc-speed4"/.test(today), one = /data-one-file="1"/.test(today);
      const want = four ? (one ? ' data-slow="" data-rate="0.65"' : ` data-slow="1" data-rate="${a.card.slowestRate || 0.8}"`) : ' data-slow="1" data-rate="1"';
      is(r.includes(want + ' data-loop="1" data-build="1" data-release="1"'), `${a.id}: dated today the card must open on its bottom stop with Loop and Build on (${want.trim()} data-loop="1" data-build="1" data-release="1"): ${r}`);
      is(four ? /<input type="range" class="pc-speed-range" min="0" max="3" step="1" value="0"/.test(today) && /pc-speed-tick on" style="--i:0"/.test(today) : /class="pc-speed" role="switch" aria-checked="false"/.test(today), `${a.id}: dated today the speed control must show the bottom stop`);
      is(/aria-checked="true" data-loop-sw="loop"/.test(today) && /aria-checked="true" data-loop-sw="build"/.test(today) && /aria-checked="false" data-loop-sw="hold"[^>]*onclick/.test(today) && !/data-loop-sw="hold"[^>]* hidden/.test(today), `${a.id}: dated today Loop and Build up speed must be drawn on, Stay at this speed shown and off`);
      is(/ data-slow="" data-rate="1"/.test(rootOf(none)) && !/data-release|data-loop="1"/.test(rootOf(none)) && /value="3"/.test(none), `${a.id}: with no date (and so every other day) it must still open on Normal with the switches off: ${rootOf(none)}`);
    }
    // A card that closes is drawn again in its release-day state when it opens (pcLoopReset), on a fake card element.
    const reset = run(`(() => {
      const ticks = ['slowest', 'slower', 'slow', 'normal'].map((sp, i) => ({ dataset: { speed: sp, rate: ['0.8', '1', '0.9', '1'][i] } }));
      const sw = {}; ['loop', 'build', 'hold'].forEach(n => { sw[n] = { hidden: n === 'hold', attrs: {}, setAttribute(k, v){ this.attrs[k] = v; } }; });
      const range = { value: '3', setAttribute(){}, closest(){ return wrap; } };
      const wrap = { querySelectorAll(sel){ return sel === '.pc-speed-tick' ? ticks.map(t => Object.assign(t, { classList: { toggle(){} } })) : []; } };
      const mk = rel => ({ dataset: { loop: '', build: '', hold: '', release: rel ? '1' : '', slow: '', rate: '1' },
        querySelector(sel){ const m = /data-loop-sw="(\\w+)"/.exec(sel); if(m) return sw[m[1]]; return sel === '.pc-speed-range' ? range : null; },
        querySelectorAll(sel){ return sel === '.pc-speed4 .pc-speed-tick' ? ticks : []; } });
      const out = [];
      for (const rel of [true, false]) {
        const root = mk(rel);
        pcLoopReset({ querySelectorAll(){ return [root]; } });
        out.push([root.dataset.loop, root.dataset.build, root.dataset.slow, root.dataset.rate, range.value, sw.build.attrs['aria-checked'] || 'unset']);
        range.value = '3'; sw.build.attrs = {};
      }
      return JSON.stringify(out);
    })()`);
    is(reset === JSON.stringify([['1', '1', '1', '0.8', '0', 'true'], ['', '', '', '1', '3', 'unset']]), `pcLoopReset: a closed release-day card must come back with Loop and Build on at the bottom stop, any other card untouched; got ${reset}`);
    /* Play on a release-day card laps the WHOLE card (Friday check 2026-11-30: it looped the Intro alone, 18 of 18
       cards). pcReleaseLapsAll picks the lap pcStart writes as st.loopTo; pcLoopEndBars (app/cards-loop.js) ends it. */
    if (run('typeof pcReleaseLapsAll') !== 'function' || run('typeof pcLoopEndBars') !== 'function') flag('pcReleaseLapsAll() or pcLoopEndBars() not found (renamed? update 1fj)');
    else {
      const rel = { dataset: { release: '1' } }, plain = { dataset: { release: '' } };
      run('window.__fjRel = ' + JSON.stringify(rel) + '; window.__fjPlain = ' + JSON.stringify(plain));
      is(run('pcReleaseLapsAll(__fjRel, true, 0, null)') === true, 'release day: Play from the top must lap the whole card');
      is(run('pcReleaseLapsAll(__fjRel, false, 0, null)') === false && run('pcReleaseLapsAll(__fjRel, true, 1, null)') === false, 'release day: a section tapped must keep its own lap');
      is(run('pcReleaseLapsAll(__fjRel, true, 0, { endBars: 4 })') === false && run('pcReleaseLapsAll(__fjPlain, true, 0, null)') === false, 'Record mine, and every other day, must keep the one-section lap');
      const id = cards.find(a => a.id === 'ca-13') ? 'ca-13' : null;
      const ends = id && JSON.parse(run(`(() => { const L = pcLayout(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(id)}));
        const st = (to) => ({ L, loopSi: 0, loopTo: to, recPass: null });
        return JSON.stringify([pcLoopEndBars(st(L.sections.length - 1)), L.totalBars, pcLoopEndBars(st(0)), L.sections.length]); })()`));
      is(!!ends && ends[3] > 1 && ends[0] === ends[1] && ends[2] < ends[1], `release day on ca-13: the whole-card lap must end at the card's end (got ${ends && ends[0]} of ${ends && ends[1]} bars; the Intro lap ends at ${ends && ends[2]})`);
      /* Where Play starts (2026-12-30: Loop turned on while stopped on Verse 2, and Play looped Verse 1). The real pcToggle
         with pcStart recorded: the lit section with Loop on, the top with Loop off, on a release day, or with none lit. */
      const starts = (loop, release, lit) => run(`(() => { const orig = pcStart; let si = 'none';
        const root = { dataset: { id: 'ca-13', loop: '${loop}', release: '${release}' }, querySelector: sel => sel === '.pc-sec.cur[data-sec]' && ${lit} >= 0 ? { dataset: { sec: '${lit}' } } : null, querySelectorAll: () => [] };
        pcStart = (r, i) => { si = i; };
        try { pcToggle({ closest: () => root }); } finally { pcStart = orig; }
        return si; })()`);
      is(starts('1', '', 1) === 1, `Loop this part on, section 2 lit: Play must loop section 2 (index 1), started ${starts('1', '', 1)}`);
      is(starts('', '', 1) === 0, 'Loop off: Play must start at the top whatever section is lit');
      is(starts('1', '1', 1) === 0, 'release day (Loop on from the start): Play must stay the whole card from the top');
      is(starts('1', '', -1) === 0, 'Loop on with no section lit: Play must start at the top');
      run('delete window.__fjRel; delete window.__fjPlain');
    }
    is(on === FJ_RELEASE_CARDS, `${on} cards start slow on their release day, pinned ${FJ_RELEASE_CARDS} (0 while PC_RELEASE_DAY_SLOW is off; the class cards with a Build up speed switch when on) — update the pin with the change`);
  } catch (e) { flag('drawing the cards threw: ' + e.message); }
  finally { run('activityDates = window.__fjDates; caTodayStr = window.__fjToday; delete window.__fjDates; delete window.__fjToday'); }
  if (asserts !== FJ_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FJ_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1fj: ${asserts} assertions on the real code — release day ${run('PC_RELEASE_DAY_SLOW') ? 'on' : 'switched off (PC_RELEASE_DAY_SLOW false): every card dated today draws as undated, at Normal'}; ${on} class cards dated today open with Loop and Build up speed on, on their bottom stop; dated yesterday every card draws byte for byte as undated (Normal); library cards, ca-54, one-section cards and the console preview never change; a closed release-day card opens that way again`);
}
/* 1ft. RECORD AND COMPARE (card.recordCompare; Jonathan, 2026-11-27, WORK-ORDER-spot-record-wording Part 3). Record
   mine / Play mine / Play the model on a practice card: one passage, recorded in memory only, played back on the device.
   RUN, not read, in the 0b context:
   - recordCompare is `true` on exactly FT_CARDS (ca-18 and ca-54): a recorder on another card is a decision;
   - every view:'card' entry drawn EN + ES, student and console preview: the row (three buttons, pcRecRecord /
     pcRecPlayMine / pcRecModel, Play mine disabled until a take, the red label hidden, one hint line naming the
     passage) on the pinned cards' student card only; never in the preview; no raw pc.rec* key;
   - the passage (pcRecPass): ca-18 before any tap is the Chorus (window bars 20..28), a tap picks Intro (..4) or the
     2 Verses with both reps (..20); ca-54 is one time through its round, Verse + Chorus (..24); the cap is 90 s (75 until 2026-11-30);
   - the four files of both cards play with no private-song wait (a recording pass never falls back to a plain play);
     and a pcStart that does wait for a private song restarts the same run (keepBuild and recPass passed through);
   - app/cards-rec.js (comments left out) has no fetch, XHR, beacon, socket, Firebase / Firestore, localStorage,
     sessionStorage, IndexedDB, Cache Storage, download attribute or <a> link: nothing of a take is saved or sent.
   The browser walks: tools/smoke.mjs recordCompareWalk, tools/stop-loop.mjs rec@card / model@card. */
const FT_CARDS = ['ca-18', 'ca-54'], FT_ASSERTS = 231;   // 2026-12-16: +4, ca-94 (Middle of the Road). 2026-12-14: +4, ca-93 (Maggot Brain). 2026-12-13: -12, ca-38, ca-44 and ca-45 retired (Lyrics/Chords views of ca-29, ca-30, ca-33). 2026-12-12: +4, ca-90 (Just Like Heaven) drawn EN + ES, student and preview. 2026-12-10: +4, ca-89 (Ain't No Sunshine) drawn EN + ES, student and preview. 2026-12-08: +4, ca-88 (I Was Made For Lovin' You) drawn EN + ES, student and preview. 2026-12-03: +4, ca-79 (Highway to Hell) drawn EN + ES, student and preview. 2026-12-03: +4, ca-78 (Bad Moon Rising) drawn EN + ES, student and preview. 2026-12-03: +4, ca-77 (Stand By Me) drawn EN + ES, student and preview. 2026-12-03: +4, ca-76 drawn EN + ES, student and preview. 2026-12-03: +1, pcStart's song-file wait restarts the same run (keepBuild, recPass). 2026-12-01: +16, ca-59..ca-62 drawn EN + ES, student and preview.  2026-12-01: -4, ca-56 deleted (folded into ca-54). 2026-11-30: +4, ca-58 drawn EN + ES, student and preview
function checkRecordCompare(ctx, i18nTable) {
  head('1ft. Record and compare: Record mine / Play mine / Play the model on ca-18 and ca-54 only; one passage; nothing saved or sent');
  let bad = 0, asserts = 0;
  const flag = m => { err('1ft: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['pcRecRowHtml', 'pcRecPass', 'pcRecRecord', 'pcRecPlayMine', 'pcRecModel', 'pcRecPassStopped', 'pcRecBandIn', 'pcRecStopAll', 'pcRecReset', 'caCardBodyHtml'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1ft)'); return; }
  const is = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  const J = JSON.stringify;
  try {
    const on = JSON.parse(run('JSON.stringify((window.CLASS_ACTIVITIES || []).filter(a => a && a.card && "recordCompare" in a.card).map(a => [a.id, a.card.recordCompare]))'));
    is(J(on) === J(FT_CARDS.map(id => [id, true])), `card.recordCompare is on ${J(on)}, pinned true on ${J(FT_CARDS)} only — a recorder on another card is Jonathan's decision`);
    is(run('PC_REC_MAX_SECS') === 90, `PC_REC_MAX_SECS is ${run('PC_REC_MAX_SECS')}, pinned 90 (Jonathan, 2026-11-30; 75 cut ca-18 2 Verses short at Slowest)`);
    const ids = JSON.parse(run('JSON.stringify((window.CLASS_ACTIVITIES || []).filter(a => a && a.view === "card" && a.card).map(a => a.id))'));
    for (const lang of ['en', 'es']) {
      run(`setLang(${J(lang)})`);
      for (const id of ids) {
        const pin = FT_CARDS.includes(id);
        const html = String(run(`caCardBodyHtml(CLASS_ACTIVITIES.find(x => x.id === ${J(id)}))`));
        const prev = String(run(`caCardBodyHtml(CLASS_ACTIVITIES.find(x => x.id === ${J(id)}), { preview: true })`));
        is(!/pc-rec/.test(prev), `${id} ${lang}: the console preview must draw no recorder row`);
        if (!pin) { is(!/pc-rec/.test(html), `${id} ${lang}: a card without recordCompare must draw no recorder row`); continue; }
        const row = (/<div class="pc-rec"[\s\S]*?<\/div><p class="pc-rec-hint"[^>]*>[^<]*<\/p>/.exec(html) || [''])[0];
        const btns = [...row.matchAll(/<button\b([^>]*)>([^<]*)<\/button>/g)].map(m => ({ attrs: m[1], text: m[2] }));
        is(btns.length === 3 && /onclick="pcRecRecord\(this\)"/.test(btns[0].attrs) && /onclick="pcRecPlayMine\(this\)"/.test(btns[1].attrs) && /onclick="pcRecModel\(this\)"/.test(btns[2].attrs),
          `${id} ${lang}: the row must hold three buttons, Record mine (pcRecRecord), Play mine (pcRecPlayMine), Play the model (pcRecModel): ${row.slice(0, 300)}`);
        const words = lang === 'en' ? ['Record mine', 'Play mine', 'Play the model'] : ['Grabarme', 'Escucharme', 'Escuchar el modelo'];
        is(btns.length === 3 && btns.every((b, k) => b.text === words[k]), `${id} ${lang}: the buttons must read ${J(words)}, found ${J(btns.map(b => b.text))}`);
        is(btns.length === 3 && /\bdisabled\b/.test(btns[1].attrs) && !/\bdisabled\b/.test(btns[0].attrs + btns[2].attrs), `${id} ${lang}: Play mine starts disabled (no take yet), the other two enabled`);
        is(/<span class="pc-rec-live" hidden>/.test(row), `${id} ${lang}: the red Recording label must be drawn hidden`);
        const hint = (/<p class="pc-rec-hint"[^>]*>([^<]*)<\/p>/.exec(row) || [])[1] || '';
        const part = id === 'ca-18' ? (lang === 'en' ? 'Chorus' : 'Coro') : (lang === 'en' ? 'Verse + Chorus' : 'Estrofa + coro');
        is(hint.includes(part) && !/pc\.rec/.test(hint), `${id} ${lang}: the hint must name the passage "${part}", found "${hint}"`);
        is(html.indexOf('class="pc-player"') >= 0 && html.indexOf('class="pc-rec"') > html.indexOf('class="pc-player"'), `${id} ${lang}: the row sits under the player`);
      }
    }
    run('setLang("en")');
    const pass = (id, rec) => JSON.parse(run(`(() => { const a = caView(CLASS_ACTIVITIES.find(x => x.id === ${J(id)})); return JSON.stringify(pcRecPass({ dataset: ${rec === null ? '{}' : J({ recSec: String(rec) })} }, a, pcLayout(a))); })()`));
    const p18 = pass('ca-18', null), p0 = pass('ca-18', 0), p1 = pass('ca-18', 1), p54 = pass('ca-54', null);
    is(p18.label === 'Chorus' && p18.from === 2 && p18.to === 2 && p18.endBars === 28, `ca-18 before any tap must record the Chorus to window bar 28: ${J(p18)}`);
    is(p0.label === 'Intro' && p0.endBars === 4, `ca-18 after a tap on Intro must record the Intro to bar 4: ${J(p0)}`);
    is(p1.from === 1 && p1.endBars === 20, `ca-18 after a tap on 2 Verses must record both reps, to bar 20: ${J(p1)}`);
    is(p54.from === 0 && p54.to === 1 && p54.endBars === 24 && p54.label === 'Verse + Chorus', `ca-54 must record one time through its round, verse and chorus, to bar 24: ${J(p54)}`);
    const priv = JSON.parse(run(`JSON.stringify(${J(FT_CARDS)}.flatMap(id => { const t = SNIPPET_TRACKS[CLASS_ACTIVITIES.find(x => x.id === id).card.track]; return [[1,1],[1,0],[0,1],[0,0]].map(([s, g]) => [id, snippetSrc(t, !!s, !!g), songFileNeedsLoad(snippetSrc(t, !!s, !!g))]); }))`));
    is(priv.length === 8 && priv.every(r => r[2] === false), `every file of ca-18 and ca-54 must play with no private-song wait (a recording pass is never turned into a plain play): ${J(priv.filter(r => r[2] !== false))}`);
    /* A start that waits for a private song (pcStart's songFileWaitThen) starts the SAME run once it loads: the retry gets
       the Build stop it was given (keepBuild) and the recording pass (recPass), not a plain play from the slowest stop
       (Fable review 2026-11-30). The real pcStart, the song file stubbed as not loaded, its restart called by hand. */
    const retry = JSON.parse(run(`(() => { const real = { pcStart, songFileNeedsLoad, songFileWaitThen, stopAllDemoAudio }; let again = null, seen = null;
      const root = { dataset: { id: 'ca-18', slow: '1', guitar: '1' }, querySelector: () => null };
      const keep = { stop: 2, laps: 1 }, pass = { endBars: 28, rec: true, label: 'Chorus' };
      songFileNeedsLoad = () => true; songFileWaitThen = (r, src, f) => { again = f; }; stopAllDemoAudio = () => {};
      try {
        pcStart(root, 2, 0, keep, pass);
        pcStart = (...args) => { seen = args; };
        if(again) again();
        return JSON.stringify({ waited: !!again, keep: !!seen && seen[3] === keep, pass: !!seen && seen[4] === pass, si: seen && seen[1] });
      } finally { pcStart = real.pcStart; songFileNeedsLoad = real.songFileNeedsLoad; songFileWaitThen = real.songFileWaitThen; stopAllDemoAudio = real.stopAllDemoAudio; } })()`));
    is(retry.waited && retry.keep && retry.pass && retry.si === 2, `pcStart's private-song wait must restart the same run (the same section, keepBuild and recPass passed through): ${J(retry)}`);
  } catch (e) { flag('running the recorder code threw: ' + e.message); }
  finally { try { run('setLang("en")'); } catch { /* the context is gone */ } }
  // Nothing saved or sent: the part's code, comments left out.
  let code = '';
  try { code = stripJsComments(readFileSync(join(ROOT, 'app/cards-rec.js'), 'utf8')); } catch { flag('app/cards-rec.js is missing'); }
  const SENDS = [['fetch(', /\bfetch\s*\(/], ['XMLHttpRequest', /XMLHttpRequest/], ['sendBeacon', /sendBeacon/], ['WebSocket', /WebSocket/], ['Firebase / Firestore', /firebase|firestore|\bdb\s*\.\s*(collection|doc)|\.set\s*\(|\.update\s*\(|setDoc|addDoc|ensureDb/i],
    ['localStorage', /localStorage/], ['sessionStorage', /sessionStorage/], ['IndexedDB', /indexedDB|IDB[A-Z]/], ['Cache Storage', /\bcaches\s*\./], ['a download', /\.download\b|\bdownload\s*=|download=/], ['an <a> link', /<a[\s>]|createElement\(\s*['"]a['"]\s*\)/],
    ['a save or a usage count', /queueSave|flushSave|saveProgress|countToolOpen|markDirty/]];
  for (const [what, re] of SENDS) is(code.length > 0 && !re.test(code), `app/cards-rec.js uses ${what}: a take is kept in memory and played on the device only (work order Part 3: nothing saved, uploaded or downloaded)`);
  for (const k of ['pc.recGroup', 'pc.recMine', 'pc.recPlayMine', 'pc.recModel', 'pc.recLive', 'pc.recHint', 'pc.recHintPick'])
    is(!!(i18nTable && i18nTable[k] && i18nTable[k].en && i18nTable[k].es), `i18n.js ${k} must have English and Spanish`);
  if (asserts !== FT_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FT_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1ft: ${asserts} assertions on the real code — recordCompare on ${FT_CARDS.join(' and ')} only; the row drawn on their student cards EN + ES and on no other card or preview; ca-18 records the Chorus (bars 20-28) before a tap, the section tapped after; ca-54 one time through verse + chorus (24 bars); cap 90 s; no private-song wait; app/cards-rec.js has none of ${SENDS.length} ways to save or send`);
}
/* 1fm. MEMORY FADE (app/fade.js; Jonathan, 2026-11-26: "a memory fade activity for sweet child of mine").
   card.fade is on the pinned cards alone (FM_CARDS: a new fade card is a decision). Since 2026-12-01 no card has it: ca-56,
   the one fade card, was deleted before any student saw it and folded into ca-54 as FADE AS YOU CLIMB (card.fadeClimb).
   So the lap fade is run on a TEST COPY of ca-54 (ca-fm-test: its sheet and ca-33's Verse 1 and Chorus 1, with
   card.fade and without the ladder), put in CLASS_ACTIVITIES for the run and taken out after; and ca-54's climb is run
   too (the step sets the time: FM_PLAN by stop, Practice again keeps it, the lap hooks leave it alone). RUN, not read: the card is drawn
   in the 0b render context (EN + ES, student and console preview) and parsed into tools/sim-dom.mjs, where the REAL
   fadeStarted / pcLoopLapDone (its fade hook) / fadeShowIt / fadeReset run on it: what opens (time 1 of 4, every name
   shown, Show it off and disabled, the loop on), which chord changes are blank on each time through (pinned FM_PLAN),
   the frets blank with their name, the cursor's data-beat cells and the count row never touched, Show it for one time
   through, the last time through ending the loop, and pcFrame's end on that last time through landing in fadeSongEnd
   (the done line). A page WITHOUT app/fade.js still draws the card with no fade bar and loops it (the hooks are
   guarded). The browser walk (the cursor against the beat map on blank bars) is tools/playalong-loop.mjs (R18). */
const FM_CARDS = [], FM_ASSERTS = 68;   // 2026-12-05: +1, Practice again ends Show it (fadeClimbAgain in pcLadderGo). 2026-12-01: +6, ca-56 gone, the test copy, ca-54's climb (four)   // 2026-11-30: +1, the sheet names' change numbers
// Hidden chord changes (0-based, drawing order) on each time through of the test copy (and on each step of ca-54's climb) (verse D5 C5 G5 D5, chorus A5 C5 D5): the rule in app/fade.js.
const FM_PLAN = [[], [1, 3, 5], [1, 2, 3, 5, 6], [0, 1, 2, 3, 4, 5, 6]];
// Since 2026-11-30 the card is ca-54's lyric sheet: its 14 names (both laps of each section) take these change numbers (fadeSheetGroups).
const FM_SHEET = 'sheets/sweet-child-o-mine-verse-chorus.pdf', FM_GROUPS = [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 4, 5, 6];
async function checkMemoryFade(ctx, i18nTable) {
  head('1fm. Memory fade (a test copy; ca-54 fades as it climbs): the names fade time by time, the cursor and count untouched, Show it, the end');
  let bad = 0, asserts = 0;
  const flag = m => { err('1fm: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['fadeBarHtml', 'fadeStarted', 'fadeLapDone', 'fadeSongEnd', 'fadeShowIt', 'fadeReset', 'fadePassesOf', 'pcLoopLapDone', 'pcLoopReset', 'pcFrame', 'caCardBodyHtml', 'pcLayout'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1fm)'); return; }
  const is = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  const { MDocument } = await import('../sim-dom.mjs');
  const acts = run('(window.CLASS_ACTIVITIES || []).filter(a => a && a.card)');
  const fadeIds = acts.filter(a => a.card.fade !== undefined).map(a => a.id);
  is(JSON.stringify(fadeIds) === JSON.stringify(FM_CARDS), `card.fade is on [${fadeIds.join(', ')}], pinned [${FM_CARDS.join(', ')}] (a new fade card is a decision: pin it here)`);
  const ladder = acts.find(a => a.id === 'ca-54'), host = acts.find(a => a.id === 'ca-33');
  if (!ladder || !host) { flag('ca-54 or ca-33 not found'); return; }
  is(!acts.some(a => a.id === 'ca-56') && ladder.card.fadeClimb === true && acts.filter(a => a.card.fadeClimb !== undefined).length === 1, 'ca-56 is gone (deleted 2026-12-01) and card.fadeClimb is on ca-54 alone');
  /* The test copy: ca-54 without the ladder, with card.fade (four times through), in the list while the check runs. */
  run(`(() => { const L = window.CLASS_ACTIVITIES.find(a => a.id === 'ca-54'); const c = Object.assign({}, L.card, { fade: { passes: 4 } });
    for (const k of ['fadeClimb', 'rounds', 'startStop', 'slowestRate', 'buildLaps', 'recordCompare']) delete c[k];
    window.__fmTest = Object.assign({}, L, { id: 'ca-fm-test', title: 'test', card: c }); window.CLASS_ACTIVITIES.push(window.__fmTest);
    /* Pinned on the card's own power chords (ca-54 opens on Full chords since 2026-12-11; the fade is the same in both). */
    caChordModes['ca-fm-test'] = 'power'; caChordModes['ca-54'] = 'power'; })()`);
  const card = run('window.__fmTest');
  const own = ['Verse 1', 'Chorus 1'].map(l => host.card.sections.find(x => x.label === l)), S = card.card.sections || [];
  is(S.length === 2 && own.every((v, i) => v && S[i] && S[i].notes === v.notes && S[i].fromBar === v.fromBar && S[i].bars === v.bars && S[i].reps === v.reps && S[i].label === v.label), 'the test copy plays ca-33\'s Verse 1 then Chorus 1: the same notes arrays, fromBar, bars, reps and labels');
  is(![card.card.caption, card.card.caption_es, ladder.intro, ladder.intro_es].some(x => /\b[A-G][#b]?5\b/.test(String(x || ''))), 'ca-54: its caption or intro names a chord (the card is hiding them)');
  is(card.card.sheet === FM_SHEET && ladder.card.sheet === FM_SHEET && !card.card.chordGrid && fadeIds.length === 0 && run('fadePassesOf(window.__fmTest.card)') === 4 && run('fadePassesOf(window.CLASS_ACTIVITIES.find(a => a.id === "ca-54").card)') === 0, 'the test copy: ca-54\'s verse-and-chorus lyric sheet (no grid), four times through; ca-54 itself has no card.fade');
  is(run('[fadePassesOf({ fade: {} }), fadePassesOf({ fade: { passes: 1 } }), fadePassesOf({ fade: { passes: 9 } }), fadePassesOf({ fade: { passes: 2.5 } }), fadePassesOf({}), fadePassesOf({ fade: { passes: 3 } })].join()') === '4,0,0,0,0,3', 'fadePassesOf: the default is 4, a count outside 2..8 or not whole is no fade');
  const saveLang = run('getLang()');
  const parse = html => { const doc = new MDocument(); doc.body.innerHTML = html; return { doc, root: doc.body.querySelector('.pc') }; };
  /* The sheet's name buttons as pcSheetDraw makes them once pdf.js has drawn (one per name, data-tok in order); the
     map is the real pcSheetMap. tools/sheet-align-test.mjs proves the real PDF has these 14 names in this order. */
  const withHits = html => html.replace('<div class="pc-sheet-paper">', '<div class="pc-sheet-paper">' + FM_GROUPS.map((g, i) => `<button type="button" class="pc-sheet-hit" data-tok="${i}" aria-label="x"></button>`).join(''));
  const hiddenIdx = root => { const h = new Set(); root.querySelectorAll('.pc-sheet-hit.fade-hid').forEach(b => h.add(Number(b.dataset.fade))); return [...h].sort((x, y) => x - y); };
  const fretsHid = root => root.querySelectorAll('.pc-sheet-hit.fade-hid').length;
  let rendered = 0;
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + JSON.stringify(lang) + ')');
      for (const preview of [false, true]) {
        ctx.__fmCard = card;
        const html = String(run('caCardBodyHtml(window.__fmCard' + (preview ? ', { preview: true }' : '') + ')'));
        rendered++;
        const w = `the test copy (${lang}${preview ? ', console preview' : ''})`;
        const { root } = parse(html);
        const bars = root ? root.querySelectorAll('.fade-bar') : [];
        const b = bars[0], btn = b && b.querySelector('.fade-show');
        is(bars.length === 1 && b.dataset.pass === '1' && b.dataset.passes === '4' && b.dataset.show === '' && b.dataset.done === '', `${w}: one fade bar, on time 1 of 4, Show it off`);
        is(!!b && b.querySelector('.fade-pass').textContent === (lang === 'en' ? 'Time 1 of 4' : 'Vez 1 de 4'), `${w}: the counter reads "${b && b.querySelector('.fade-pass').textContent}"`);
        is(!!btn && btn.getAttribute('aria-pressed') === 'false' && btn.hasAttribute('disabled'), `${w}: Show it is drawn off and disabled (nothing is hidden on time 1)`);
        is(!/fade-hid/.test(html) && root.querySelector('.pc-dir').textContent === run('t("ca.fadeDirections", {n: 4})'), `${w}: nothing drawn hidden, and the directions line is ca.fadeDirections with 4`);
      }
    }
    // The real logic on the drawn card (English).
    run('setLang("en")');
    ctx.__fmCard = card;
    const { doc, root } = parse(withHits(String(run('caCardBodyHtml(window.__fmCard)'))));
    ctx.__fmRoot = root;
    run(`(() => { const L = pcLayout(caView(window.__fmCard)), m = pcSheetMap(L); window.__fmRoot.querySelector('.pc-sheet-paper')._sheet = { ok: true, map: m, model: { toks: m.start } }; })()`);
    const beats0 = root.querySelectorAll('.pc-sheet .pc-strip-cell').length, counts0 = root.querySelectorAll('.pc-sheet-bar').length;
    is(run('pcSheetMap(pcLayout(caView(window.__fmCard))).start.map(x => x.name).join(" ")') === 'D5 C5 G5 D5 D5 C5 G5 D5 A5 C5 D5 A5 C5 D5', `the sheet's names, by the card: ${run('pcSheetMap(pcLayout(caView(window.__fmCard))).start.map(x => x.name).join(" ")')} (the verse twice, D5 named again, the chorus twice)`);
    run(`window.__fmSt = { root: window.__fmRoot, L: pcLayout(caView(window.__fmCard)), loopFrom: 0, loopSi: -1, loopTo: 0, wholeSong: false, laps: 0, build: null, counting: false };`);
    run('fadeStarted(window.__fmSt)');
    const fades = []; root.querySelectorAll('.pc-sheet-hit').forEach(b => fades.push(Number(b.dataset.fade)));
    is(JSON.stringify(fades) === JSON.stringify(FM_GROUPS), `each sheet name takes its grid change number: [${fades}], pinned [${FM_GROUPS}] (lap 2 hides what lap 1 hides)`);
    is(run('window.__fmSt.loopTo') === 1 && run('pcLoopEndBars(window.__fmSt)') === run('window.__fmSt.L.totalBars') && root.querySelectorAll('.pc-sec, .pc-loop-sw').length === 0, 'one time through is the verse and the chorus: the loop ends at the card\'s end, and no section buttons or Loop switches are drawn');
    is(run('window.__fmSt.loopSi') === 0 && run('window.__fmSt.wholeSong') === false, 'fadeStarted on time 1: the loop is on (loopSi 0), the song does not stop at its end');
    /* The real pcStart calls it (a stand-in <audio> that never loads, so nothing plays): the loop on at time 1; at time 4
       of 4 the loop off and the song ending at its end. pcStop after each. */
    const viaStart = pass => run(`(() => { const A0 = window.Audio; window.Audio = function(){ return { readyState: 0, preload: '', loop: false, src: '', currentTime: 0, playbackRate: 1, defaultPlaybackRate: 1, addEventListener(){}, removeEventListener(){}, pause(){}, play(){ return Promise.resolve(); }, load(){} }; };
      const F0 = pcFollow; pcFollow = () => {};   /* the scroll (no layout here); not what is tested */
      const bar = window.__fmRoot.querySelector('.fade-bar'), was = bar.dataset.pass; bar.dataset.pass = '${pass}';
      try { pcStart(window.__fmRoot, 0); const st = pcState; return st ? [st.loopSi, st.wholeSong] : null; }
      finally { try { pcStop(); } catch (e) {} window.Audio = A0; pcFollow = F0; bar.dataset.pass = was; fadeApply(window.__fmRoot); } })()`);
    is(JSON.stringify(viaStart(1)) === '[0,false]' && JSON.stringify(viaStart(4)) === '[-1,true]', `pcStart (its fade hook): time 1 loops, time 4 of 4 stops at its end — got ${JSON.stringify(viaStart(1))} / ${JSON.stringify(viaStart(4))}`);
    for (let p = 1; p <= 4; p++) {
      if (p > 1) run('pcLoopLapDone(window.__fmSt, null)');
      const h = hiddenIdx(root);
      is(JSON.stringify(h) === JSON.stringify(FM_PLAN[p - 1]), `time ${p}: changes [${h}] are blank, pinned [${FM_PLAN[p - 1]}]`);
      const want = FM_GROUPS.filter(g => FM_PLAN[p - 1].includes(g)).length;   // every name of a hidden change, on both laps
      is(fretsHid(root) === want && root.querySelectorAll('.pc-sheet-hit.fade-hid[aria-hidden="true"][tabindex="-1"]').length === want, `time ${p}: ${fretsHid(root)} sheet names blank, want ${want} (every name of each blank change, out of the tab order)`);
      is(root.querySelector('.fade-pass').textContent === `Time ${p} of 4`, `time ${p}: the counter reads "${root.querySelector('.fade-pass').textContent}"`);
      is(root.querySelectorAll('.pc-sheet .pc-strip-cell').length === beats0 && root.querySelectorAll('.pc-sheet-bar .fade-hid, .pc-sheet-bar.fade-hid').length === 0, `time ${p}: "This bar" (the count) was touched`);
      if (p === 2) {
        const btn = root.querySelector('.fade-show');
        is(!btn.hasAttribute('disabled'), 'time 2: Show it is enabled (names are hidden)');
        run('fadeShowIt(window.__fmRoot.querySelector(".fade-show"))');
        is(hiddenIdx(root).length === 0 && fretsHid(root) === 0 && btn.getAttribute('aria-pressed') === 'true', 'Show it: every name back, the button pressed');
        run('pcLoopLapDone(window.__fmSt, null)'); p++;
        is(JSON.stringify(hiddenIdx(root)) === JSON.stringify(FM_PLAN[2]) && btn.getAttribute('aria-pressed') === 'false', 'Show it lasts one time through: time 3 hides again and the button is off');
        is(root.querySelector('.fade-pass').textContent === 'Time 3 of 4', 'after Show it the counter still moves on (no penalty)');
        is(run('window.__fmSt.loopSi') === 0, 'time 3: still looping');
      }
    }
    is(run('window.__fmSt.loopSi') === -1 && run('window.__fmSt.wholeSong') === true, 'time 4 of 4: the loop is off, the song stops at its end');
    // pcFrame's end on the last time through: pcStop, then fadeSongEnd (the done line).
    ctx.__fmLog = [];
    run(`(() => { const st = window.__fmSt; st.win = pcWindow(st.L, false, false); const end = st.win.end;
      st.audio = { currentTime: end, playbackRate: 1, ended: false, paused: false, seeking: false, src: 'x', pause(){}, play(){ return Promise.resolve(); } };
      st.timers = []; st.clicks = []; st.leaving = null; st.spare = null; st.raf = 0; st.sheet = false; st.passFrom = 0;
      window.__fmRoot.isConnected = true; pcState = st; pcFrame(); })()`);
    is(run('pcState') === null, 'pcFrame at the end of the last time through stops the song');
    const bar = root.querySelector('.fade-bar');
    is(bar.dataset.done === '1' && root.querySelector('.fade-pass').textContent === run('t("fade.done")') && hiddenIdx(root).length === 7, `the end: the bar says done ("${root.querySelector('.fade-pass').textContent}") and the names stay blank`);
    // Play after the end starts at time 1; fadeReset (a card closing) too.
    run('fadeStarted(window.__fmSt)');
    is(bar.dataset.pass === '1' && bar.dataset.done === '' && hiddenIdx(root).length === 0 && run('window.__fmSt.loopSi') === 0, 'Play after the end: time 1, every name back, looping');
    run('pcLoopLapDone(window.__fmSt, null)'); run('pcLoopLapDone(window.__fmSt, null)');
    is(bar.dataset.pass === '3', 'two times through later: time 3');
    run('fadeStarted(window.__fmSt)');
    is(bar.dataset.pass === '3' && JSON.stringify(hiddenIdx(root)) === JSON.stringify(FM_PLAN[2]), 'Play after a Stop goes on at the time the student was on');
    run('pcLoopReset({ querySelectorAll: sel => sel === ".pc" ? [window.__fmRoot] : [] })');
    is(bar.dataset.pass === '1' && hiddenIdx(root).length === 0, 'closing the card (pcLoopReset) goes back to time 1');
    /* FADE AS YOU CLIMB (ca-54, 2026-12-01): the bar says data-climb and its one line; each step of the ladder is that time
       through (fadeClimbTo, as pcLadderPaint calls it); the lap hooks leave it alone; Show it lasts until the step changes. */
    ctx.__fmLad = ladder;
    const lad = parse(withHits(String(run('caCardBodyHtml(window.__fmLad)')))).root;
    ctx.__fmLRoot = lad;
    run(`(() => { const L = pcLayout(caView(window.__fmLad)), m = pcSheetMap(L); window.__fmLRoot.querySelector('.pc-sheet-paper')._sheet = { ok: true, map: m, model: { toks: m.start } }; })()`);
    const lbar = lad.querySelector('.fade-bar');
    is(!!lbar && lbar.dataset.climb === '1' && lbar.dataset.passes === '4' && lad.querySelector('.fade-pass').textContent === run('t("fade.climb")') && lad.querySelector('.pc-dir').textContent === run('t("ca.roundDirections")'), 'ca-54: a climb bar (data-climb, four steps, the fade.climb line) and the ladder\'s own directions line');
    const climbHid = []; for (let st = 0; st < 4; st++) { run(`fadeClimbTo(window.__fmLRoot, ${st})`); climbHid.push(hiddenIdx(lad)); }
    is(JSON.stringify(climbHid) === JSON.stringify(FM_PLAN), `ca-54: steps 90 / 100 / 112 / 125 blank changes ${JSON.stringify(climbHid)}, pinned ${JSON.stringify(FM_PLAN)}`);
    run('fadeClimbTo(window.__fmLRoot, 1)'); run('fadeShowIt(window.__fmLRoot.querySelector(".fade-show"))'); run('fadeClimbTo(window.__fmLRoot, 1)');
    const keptShow = hiddenIdx(lad).length === 0;
    /* Practice again ends Show it (Jonathan, 2026-12-05: it lasts one time through, as its tooltip says):
       fadeClimbAgain, called by pcLadderGo(btn, true). */
    run('fadeClimbAgain(window.__fmLRoot)'); run('fadeClimbTo(window.__fmLRoot, 1)');
    const againHid = JSON.stringify(hiddenIdx(lad)) === JSON.stringify(FM_PLAN[1]);
    run('fadeShowIt(window.__fmLRoot.querySelector(".fade-show"))');
    run('fadeClimbTo(window.__fmLRoot, 2)');
    is(keptShow && againHid && JSON.stringify(hiddenIdx(lad)) === JSON.stringify(FM_PLAN[2]), 'ca-54: Show it holds through a repaint of the same step, Practice again hides the names again, and the next step hides again');
    is(/if\(again && typeof fadeClimbAgain === 'function'\) fadeClimbAgain\(root\);/.test(readFileSync(join(ROOT, 'app/cards-loop.js'), 'utf8')), 'pcLadderGo calls fadeClimbAgain on Practice again (app/cards-loop.js)');
    run(`window.__fmLSt = { root: window.__fmLRoot, L: pcLayout(caView(window.__fmLad)), loopFrom: 0, loopSi: 0, loopTo: 1, wholeSong: false, laps: 0, build: { stop: 2, laps: 0 }, counting: false };`);
    run('fadeStarted(window.__fmLSt)'); run('fadeLapDone(window.__fmLSt)');
    is(lbar.dataset.pass === '3' && run('window.__fmLSt.loopSi') === 0 && run('window.__fmLSt.wholeSong') === false && run('fadeSongEnd(window.__fmLSt)') === false && lad.querySelector('.fade-pass').textContent === run('t("fade.climb")'), 'ca-54: fadeStarted / fadeLapDone / fadeSongEnd leave a climb alone (the step, the loop and the line unchanged)');
    // Another card is untouched by the hooks.
    const other = acts.find(a => a.id === 'ca-33');
    ctx.__fmOther = other;
    const oh = String(run('caCardBodyHtml(window.__fmOther)'));
    is(!/fade-/.test(oh) && run('fadeBarHtml(window.__fmOther)') === '', 'ca-33 draws no fade bar');
    const o = parse(oh).root;
    ctx.__fmORoot = o;
    run(`window.__fmOSt = { root: window.__fmORoot, L: pcLayout(caView(window.__fmOther)), loopFrom: 1, loopSi: -1, loopTo: 1, wholeSong: true, laps: 0, build: null };`);
    run('fadeStarted(window.__fmOSt)');
    is(run('window.__fmOSt.loopSi') === -1 && run('window.__fmOSt.wholeSong') === true, 'fadeStarted on another card changes nothing');
    is(run('fadeSongEnd(window.__fmOSt)') === false, 'fadeSongEnd on another card is not handled (the usual end line shows)');
    for (const k of ['ca.fadeDirections', 'fade.pass', 'fade.show', 'fade.showTitle', 'fade.done', 'fade.climb']) { const e = i18nTable && i18nTable[k]; is(!!(e && e.en && e.es), `${k} is missing in English or Spanish`); }
    is(rendered === 4 && counts0 > 0 && beats0 > 0, `rendered ${rendered} of 4 fade cards, ${beats0} beat cells, ${counts0} count cells`);
    is((doc.selectorProblems || []).length === 0, `sim-dom could not read a selector: ${(doc.selectorProblems || []).join(', ')}`);
  } catch (e) { flag('running the fade threw: ' + (e && e.stack || e)); }
  finally { run('setLang(' + JSON.stringify(saveLang) + ')'); run('pcState = null'); run('window.CLASS_ACTIVITIES = window.CLASS_ACTIVITIES.filter(a => a.id !== "ca-fm-test"); delete window.__fmTest; delete caChordModes["ca-fm-test"]; delete caChordModes["ca-54"]'); for (const k of ['__fmCard', '__fmRoot', '__fmSt', '__fmLog', '__fmOther', '__fmORoot', '__fmOSt', '__fmLad', '__fmLRoot', '__fmLSt']) delete ctx[k]; }
  // A page without app/fade.js (a failed load) still draws ca-54 with no fade bar: every hook is guarded.
  try {
    const P = appPage(ROOT, { without: ['app/fade.js'] });
    const r = P.run(`(() => { const a = window.CLASS_ACTIVITIES.find(x => x.id === 'ca-54'); const h = caCardBodyHtml(a); return { h: String(h), fade: typeof fadeStarted }; })()`);
    is(r.fade === 'undefined' && /<div class="pc" data-id="ca-54"/.test(r.h) && !/fade-bar/.test(r.h), 'a page without app/fade.js draws ca-54 with no fade bar');
  } catch (e) { asserts++; flag('a page without app/fade.js: ' + e.message); }
  if (asserts !== FM_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FM_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1fm: ${asserts} assertions on the real code — card.fade on no card (ca-56 deleted), card.fadeClimb on ca-54 alone, a test copy ca-33's Verse 1 and Chorus 1 as one time through, under captions naming no chord; drawn EN + ES (student and preview) on time 1 of 4, Show it off; times 1-4 blank changes ${FM_PLAN.map(x => '[' + x + ']').join(' ')} with their frets, the beat cells and count row untouched; Show it for one time through; the last time through stops the loop and ends in the done line; Play after the end or a Stop, and closing the card, behave; a page without app/fade.js still draws the card`);
}
function checkCardKeysAndTickPop(ctx, sets, i18nTable) {
  head('1db. Practice-card keys (Space/K, arrows, < >) and the tick pop on a check-off');
  let bad = 0, teacherKeys = 0;
  const flag = m => { err('1db: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['pcKeydown', 'pcKeyNote', 'pcKeyPointerUp', 'pcKeyClick', 'pcKeyLetGo', 'tickPop', 'toggleStepDone', 'toggleSkill', 'caCardBodyHtml']) if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in app.js (renamed? update 1db)'); return; }
  // The key map.
  const map = JSON.parse(run('JSON.stringify(PC_KEYS)'));
  if (JSON.stringify(map) !== JSON.stringify(DB_KEYS)) flag('PC_KEYS is ' + JSON.stringify(map) + ', pinned ' + JSON.stringify(DB_KEYS));
  // The page.
  let res;
  try { res = JSON.parse(run(DB_PAGE_TEST_SRC)); } catch (e) { flag('the page test threw: ' + e.message); return; }
  for (const m of res.bad.slice(0, 20)) flag(m);
  if (res.bad.length > 20) flag('... and ' + (res.bad.length - 20) + ' more');
  if (res.cases !== DB_CASES || res.keyCases !== DB_KEY_PRESSES || res.tickCases !== DB_TICK_CHECKS) flag('ran ' + res.cases + ' checks (' + res.keyCases + ' key presses, ' + res.tickCases + ' tick checks), pinned ' + DB_CASES + ' (' + DB_KEY_PRESSES + ', ' + DB_TICK_CHECKS + ')');
  if (!res.storageUntouched) flag('a key press or a tick wrote to localStorage (nothing may persist)');
  // The save: the same clicks with and without the pop.
  let seqA, seqB;
  try {
    ctx.__DB_SEQ = true;
    seqA = JSON.parse(run(DB_PAGE_TEST_SRC));
    ctx.__DB_NOPOP = true;
    seqB = JSON.parse(run(DB_PAGE_TEST_SRC));
  } catch (e) { flag('the save sequence threw: ' + e.message); }
  finally { delete ctx.__DB_SEQ; delete ctx.__DB_NOPOP; }
  if (seqA && seqB) {
    for (const m of seqA.bad.concat(seqB.bad)) flag('save sequence: ' + m);
    const n = (seqA.seq || []).length;
    if (n !== DB_SEQ_CLICKS || (seqB.seq || []).length !== n) flag('the save sequence took ' + n + ' snapshots, pinned ' + DB_SEQ_CLICKS);
    (seqA.seq || []).forEach((x, i) => { if (x !== (seqB.seq || [])[i]) flag('click ' + (i + 1) + ' leaves different data to save with the pop than without: ' + x + ' vs ' + (seqB.seq || [])[i]); });
  }
  // The strings, both languages.
  const KEYS = { 'pc.keys.play': [/space bar/, /K/], 'pc.keys.prev': [/←/], 'pc.keys.next': [/→/], 'pc.keys.section': [/←/, /→/], 'pc.keys.speed': [/</, />/], 'pc.keys.loop': [/\bL key\b/] };
  const ES = { 'pc.keys.play': [/barra espaciadora/, /K/], 'pc.keys.prev': [/←/], 'pc.keys.next': [/→/], 'pc.keys.section': [/←/, /→/], 'pc.keys.speed': [/</, />/], 'pc.keys.loop': [/\btecla L\b/] };
  for (const k of Object.keys(KEYS)) {
    const e = i18nTable && i18nTable[k];
    if (!e || !e.en || !e.es) { flag(k + ' is missing in English or Spanish'); continue; }
    if (!KEYS[k].every(re => re.test(e.en))) flag(k + ' (en) "' + e.en + '" does not name its key');
    if (!ES[k].every(re => re.test(e.es))) flag(k + ' (es) "' + e.es + '" does not name its key');
  }
  // The tooltips on a rendered card: a tab card with sections and the four-stop slider, and a lyric sheet.
  const acts = run('window.CLASS_ACTIVITIES || []');
  const tabCard = acts.find(a => a && a.view === 'card' && a.card && !a.card.sheet && a.card.slowest && (a.card.sections || []).length > 2 && !a.teacherOnly);
  // The lyric sheet: a whole-song card's Lyrics/Chords view, the view it opens on (the "Lyrics and Chords" cards, ca-38,
  // ca-44 and ca-45, were retired into those views on 2026-12-13).
  const sheetCard = acts.find(a => a && a.view === 'card' && a.card && a.card.otherViews && a.card.otherViews.lyrics && (a.card.sections || []).length > 1);
  const saveLang = run('getLang()');
  let tips = 0, previews = 0;
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + JSON.stringify(lang) + ')');
      const ta = k => run('escAttr(t(' + JSON.stringify(k) + '))');
      for (const [a, kind] of [[tabCard, 'tab'], [sheetCard, 'lyric-sheet']]) {
        if (!a) { flag('no ' + kind + ' practice card to render'); continue; }
        ctx.__dbCard = a;
        const html = String(run('caCardBodyHtml(window.__dbCard)'));
        const n = run('pcLayout(caView(window.__dbCard)).sections.length');
        const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const want = [['class="pc-play" title="' + esc(ta('pc.keys.play')) + '"', 1], ['data-sec="\\d+" title="' + esc(ta('pc.keys.section')) + '"', n > 1 ? n : 0], ['data-loop-sw="loop" title="' + esc(ta('pc.keys.loop')) + '"', n > 1 ? 1 : 0]];
        if (a === tabCard) want.push(['title="' + esc(ta('pc.keys.prev')) + '" onclick="pcPage\\(this,-1\\)"', 1], ['title="' + esc(ta('pc.keys.next')) + '" onclick="pcPage\\(this,1\\)"', 1], ['class="pc-speed4"[^>]*title="' + esc(ta('pc.keys.speed')) + '"', 1]);
        for (const [re, count] of want) {
          const got = (html.match(new RegExp(re, 'g')) || []).length;
          tips += got;
          if (got !== count) flag(a.id + ' (' + lang + '): ' + got + ' controls carry ' + re.slice(0, 60) + '…, want ' + count);
        }
        // The console's preview (keys off there): no control names a key.
        const prev = String(run('caCardBodyHtml(window.__dbCard, { preview: true })'));
        const hints = ['pc.keys.play', 'pc.keys.prev', 'pc.keys.next', 'pc.keys.section', 'pc.keys.speed', 'pc.keys.loop'].filter(k => prev.includes('title="' + ta(k) + '"'));
        previews++;
        if (hints.length) flag(a.id + ' (' + lang + '): the console preview shows the key tooltips ' + hints.join(', ') + ' (the keys are off there)');
      }
      /* The two-way Slower / Normal switch (a card without card.slowest; none today, so it is rendered on its own). */
      const sw = String(run('pcSpeedSwitchHtml()')), swPrev = String(run('pcSpeedSwitchHtml(true)'));
      const swWant = 'title="' + ta('pc.keys.speed') + '" onclick="pcSetSpeed(this)"';
      if (sw.split(swWant).length !== 2) flag('the two-way speed switch (' + lang + ') does not carry the speed keys tooltip once: ' + sw.slice(0, 200));
      else tips++;
      if (/title=/.test(swPrev)) flag('the two-way speed switch in the console preview (' + lang + ') carries a tooltip: ' + swPrev.slice(0, 200));
    }
  } catch (e) { flag('rendering the tooltips threw: ' + e.message); }
  finally { run('setLang(' + JSON.stringify(saveLang) + ')'); delete ctx.__dbCard; }
  // The listeners: registered once, in app/start.js, after the role="button" Space handler (app/audio-ui.js).
  const startSrc = stripJsComments(readFileSync(join(ROOT, 'app/start.js'), 'utf8'));
  const app = stripJsComments(siteSource('app.js', ROOT));
  for (const re of [/document\.addEventListener\('keydown', pcKeydown\);/, /document\.addEventListener\('pointerdown', pcKeyNote, \{ capture: true, passive: true \}\);/, /document\.addEventListener\('focusin', pcKeyNote\);/, /document\.addEventListener\('pointerup', pcKeyPointerUp, \{ capture: true, passive: true \}\);/, /document\.addEventListener\('click', pcKeyClick, \{ capture: true, passive: true \}\);/]) {
    if (!re.test(startSrc)) flag('app/start.js no longer registers ' + re.source.replace(/\\/g, ''));
    const all = app.match(new RegExp(re.source, 'g')) || [];
    if (all.length !== 1) flag(all.length + ' copies of ' + re.source.replace(/\\/g, '') + ' in the app script, want 1');
  }
  const roleBtnAt = app.indexOf("const el=e.target.closest('[role=\"button\"]');"), keysAt = app.indexOf("document.addEventListener('keydown', pcKeydown);");
  if (roleBtnAt < 0 || keysAt < roleBtnAt) flag('the keys listener must be registered after the role="button" Space handler, so a Space it took arrives cancelled');
  // The CSS: one block, transform and opacity only, off under reduced motion.
  const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
  const kf = name => { const m = new RegExp('@keyframes ' + name + '\\{((?:[^{}]*\\{[^}]*\\})*)\\}').exec(css); return m ? m[1] : null; };
  for (const name of ['tickPop', 'tickRing']) {
    const body = kf(name);
    if (!body) { flag('@keyframes ' + name + ' is gone from styles.css'); continue; }
    const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map(m => m[1]).filter(p => p !== 'from' && p !== 'to');
    if (!props.length || props.some(p => p !== 'transform' && p !== 'opacity')) flag('@keyframes ' + name + ' animates ' + [...new Set(props)].join(', ') + ' — transform and opacity only (no layout shift)');
  }
  if (!/\.tick-pop\{[^}]*animation:tickPop /.test(css) || !/\.tick-pop::after\{[^}]*animation:tickRing /.test(css)) flag('styles.css: .tick-pop / .tick-pop::after no longer run tickPop / tickRing');
  /* Every rule whose selector names .tick-pop, every declaration: nothing that moves the page around it. */
  const popRules = {};
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (!/tick-pop/.test(sel)) continue;
    const props = popRules[sel] = popRules[sel] || new Set();
    for (const d of m[2].split(';')) { const k = d.split(':')[0].trim(); if (k) props.add(k + (k === 'position' || k === 'display' ? ':' + d.slice(d.indexOf(':') + 1).trim() : '')); }
  }
  const popGot = Object.fromEntries(Object.entries(popRules).map(([k, v]) => [k, [...v].sort().join(' ')]));
  if (JSON.stringify(popGot) !== JSON.stringify(DB_POP_CSS)) flag('styles.css: the .tick-pop rules set ' + JSON.stringify(popGot) + ', pinned ' + JSON.stringify(DB_POP_CSS) + ' (transform / opacity animations, a ring placed absolutely, nothing that moves the page)');
  if (!/@media \(prefers-reduced-motion:reduce\)\{\.tick-pop,\.tick-pop::after\{animation:none\}/.test(css)) flag('styles.css: .tick-pop is not switched off under prefers-reduced-motion');
  // Teacher mode (IS_TEACHER_MODE is a const in the page, so run the real function text with it true): no key acts, no focus is let go.
  try {
    const kd = jsFunctionBody(app, 'pcKeydown'), pu = jsFunctionBody(app, 'pcKeyLetGo');
    if (!kd || !pu) flag('pcKeydown / pcKeyLetGo not found for the teacher-mode run');
    else {
      const did = [];
      const btn = { tagName: 'BUTTON', classList: { contains: () => true }, blur: () => did.push('blur'), matches: () => false, getAttribute: () => null, closest: () => null };
      const root = { querySelector: () => btn, querySelectorAll: () => [btn, btn], dataset: {}, contains: () => true };
      const sb = { IS_TEACHER_MODE: true, PC_KEYS: DB_KEYS, pcState: null, pcKeyPressRoot: root, pcKeyBlocked: () => false, pcKeyRoot: () => root,
        pcToggle: () => did.push('pcToggle'), pcPage: () => did.push('pcPage'), pcFromSection: () => did.push('pcFromSection'), pcSetSpeedTo: () => did.push('pcSetSpeedTo'), pcSetSpeed: () => did.push('pcSetSpeed'),
        document: { activeElement: btn, body: {} }, setTimeout: f => f(), window: {} };
      let pressed = 0, cancelled = 0;
      for (const key of Object.keys(DB_KEYS)) {
        const e = { key, target: { closest: () => null }, preventDefault: () => { cancelled++; } };
        vm.runInNewContext('(function pcKeydown(e)' + kd + ')(e)', Object.assign({}, sb, { e }));
        pressed++;
      }
      vm.runInNewContext('(function pcKeyLetGo(r)' + pu + ')(pcKeyPressRoot)', sb);
      if (did.length || cancelled) flag('teacher mode: ' + pressed + ' keys did ' + (did.join(', ') || 'nothing') + ' and cancelled ' + cancelled + ' (nothing may happen in the console)');
      else teacherKeys = pressed;
    }
  } catch (e) { flag('the teacher-mode run threw: ' + e.message); }
  // No set ever renders with the class (a tick painted on page load never pops).
  let setsSeen = 0;
  for (const w of sets || []) { let h = ''; try { h = String(run('buildSet')(w)); } catch { continue; } setsSeen++; if (/tick-pop/.test(h)) flag(w.id + ' renders with tick-pop on the page'); }
  if (!setsSeen) flag('no set rendered — the initial-paint check saw nothing');
  if (!bad) ok('1db: ' + res.cases + ' checks on the real code (' + res.keyCases + ' key presses: the map, Space on a button, typing, media players, Ctrl/Cmd/Alt, repeats, the dialogs, drawer, tools, viewer, quiz banner, mic panel, a live mic and a Call-the-chord round, no card, two cards, scrolled out of view, after a pointer press; ' + res.tickCases + ' tick checks: on, off, One-step view, peeked, refused gate, Mark it anyway, reduced motion, animationend, fallback); the same ' + DB_SEQ_CLICKS + ' clicks leave identical data to save with and without the pop; ' + Object.keys(KEYS).length + ' strings EN + ES; ' + tips + ' tooltips on 2 rendered cards and the two-way switch, none in ' + previews + ' console previews; 5 listeners in app/start.js; CSS transform/opacity only, ' + Object.keys(DB_POP_CSS).length + ' .tick-pop rules pinned, off under reduced motion; teacher mode: ' + teacherKeys + ' keys and a pointer press do nothing; ' + setsSeen + ' sets render without it');
}
/* 1ct. NO CHECKLIST ON A PRACTICE CARD; NO MARK COMPLETE ON AN EXTRA SONG
   (Jonathan, 2026-11-10: "get rid of the checklists on the activities. only
   have mark complete or next step" and "remove mark complete from the extra
   songs since they're extra"). Every practice card (view: 'card') is rendered
   through the REAL caCardBodyBlockHtml in English and Spanish: no checklist
   (.pc-checks / .pc-check / role="checkbox"), exactly one Mark complete
   button, none at all on an extra song (caIsLibraryCard: the Songs page's
   More Play Along songs), and the card counts no ticks (caTickKeys = [], so
   no "n of m", no nudge). A Focus ladder still ends in "Got it — next step"
   and Mark complete. Pinned card counts. */
function checkNoChecklist(ctx) {
  head('1ct. Practice cards have no checklist, only Mark complete; extra songs have neither');
  let bad = 0, cards = 0, extra = 0;
  const flag = m => { err('1ct: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['caCardBodyBlockHtml', 'caTickKeys', 'caIsLibraryCard', 'caIsCard']) if (run(`typeof ${fn}`) !== 'function') { flag(`${fn}() not found in app.js (renamed? update 1ct)`); return; }
  const block = run('caCardBodyBlockHtml'), ticks = run('caTickKeys'), isExtra = run('caIsLibraryCard');
  const acts = run('window.CLASS_ACTIVITIES || []');
  const saveLang = run('getLang()');
  try {
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      for (const a of acts) {
        if (!a || a.view !== 'card' || a.teacherOnly) continue;
        const html = String(block(a, false, false, true));
        const marks = (html.match(/class="ca-mark-btn[ "]/g) || []).length;
        if (/class="pc-checks?[ "]|role="checkbox"/.test(html)) flag(`${a.id} (${lang}) still draws a checklist`);
        if (isExtra(a)) { extra++; if (marks) flag(`${a.id} (${lang}) is an extra song (More Play Along songs) but shows Mark complete`); }
        else { cards++; if (marks !== 1) flag(`${a.id} (${lang}) shows ${marks} Mark complete buttons, want 1`); }
        if (lang === 'en' && ticks(a).length) flag(`${a.id}: caTickKeys gives ${ticks(a).length} ticks for a practice card, want 0 (no checklist, no "n of m", no nudge)`);
      }
      const ladder = acts.find(x => x && x.view === 'focus' && !x.teacherOnly && !(x.paths && x.paths.length) && (x.steps || []).length > 1);
      if (ladder) {
        const html = String(block(ladder, false, true, false));
        if (!/ca-focus-next/.test(html)) flag(`${ladder.id} (${lang}): a Focus ladder lost "Got it — next step"`);
      }
    }
  } catch (e) { flag('rendering the cards threw: ' + e.message); }
  finally { run(`setLang(${JSON.stringify(saveLang)})`); }
  if (cards !== NO_CHECKLIST_CARDS || extra !== NO_CHECKLIST_EXTRA) flag(`rendered ${cards} practice cards and ${extra} extra songs (EN + ES), pinned ${NO_CHECKLIST_CARDS} / ${NO_CHECKLIST_EXTRA} — update the pins on purpose`);
  if (!bad) ok(`1ct: ${cards} practice card renders end in one Mark complete and ${extra} extra-song renders in none, EN + ES; no checklist, no ticks counted`);
}
/* 1cr2. A play-along tap asks for full screen, and leaving In class leaves it (Friday check 2026-11-23: the
   browser's Back from a play-along opened on Songs left the page in full screen with no Exit button).
   Runs the REAL caSongFullscreen and syncExploreNav in the 0b context: each of the four taps that open a card
   (caCardMarkOpening, songsHubOpenCard, caOpenPin, caOpenLinkedCard) asks before it routes; syncExploreNav
   exits the page's full screen on every hash off In class, never on '#class-activities…' (the card's own hash,
   also in the gap where routeExploreHash has closed the old page and not yet opened In class), and never the
   live-quiz stage's own full screen. tools/smoke.mjs (fullscreenBackWalk) clicks it in a real browser. */
function checkFullscreenBack(ctx) {
  head('1cr2. A play-along tap asks for full screen; any route off In class (Back included) leaves it');
  let bad = 0, cases = 0;
  const flag = m => { err('1cr2: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  const want = (cond, msg) => { cases++; if (!cond) flag(msg); };
  const taps = ['caCardMarkOpening', 'songsHubOpenCard', 'caOpenPin', 'caOpenLinkedCard'];
  for (const fn of ['caSongFullscreen', 'syncExploreNav', ...taps]) if (run(`typeof ${fn}`) !== 'function') { flag(`${fn}() not found (renamed? update 1cr2 with it)`); return; }
  // Each tap asks for full screen, and before it routes (the browser only grants it inside the tap).
  for (const fn of taps) {
    const src = String(run(`String(${fn})`)).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    const at = src.indexOf('caSongFullscreen(');
    const route = Math.min(...['goExploreHash(', 'caFocusActivity('].map(s => src.indexOf(s)).filter(i => i >= 0), Infinity);
    want(at >= 0 && at < route, `${fn}() must call caSongFullscreen() before it routes to the card (a play-along tap opens in full screen)`);
  }
  const doc = ctx.document, keepBody = doc.body, keepGid = doc.getElementById, keepHash = ctx.location.hash;
  const keep = { fse: doc.fullscreenElement, fsen: doc.fullscreenEnabled, rfs: doc.documentElement.requestFullscreen, efs: doc.exitFullscreen };
  const set = new Set();
  const body = { classList: { contains: c => set.has(c), toggle: (c, on) => { const v = on === undefined ? !set.has(c) : !!on; v ? set.add(c) : set.delete(c); return v; }, add: c => set.add(c), remove: c => set.delete(c) }, style: { setProperty() {} } };
  let asked = 0, exits = 0;
  try {
    doc.body = body;
    doc.fullscreenEnabled = true;
    doc.documentElement.requestFullscreen = () => { asked++; return Promise.resolve(); };
    doc.exitFullscreen = () => { exits++; return Promise.resolve(); };
    // caSongFullscreen: a play-along card asks; another kind of card does not; already full screen does not.
    const ids = run(`(() => { const L = window.CLASS_ACTIVITIES || []; const c = L.find(x => caIsCard(x)); const o = L.find(x => !caIsCard(x)); return [c && c.id, o && o.id]; })()`);
    want(ids.every(Boolean), `need a play-along card and another activity, found ${JSON.stringify(ids)}`);
    const ask = (id, fse) => { asked = 0; doc.fullscreenElement = fse; run(`caSongFullscreen((window.CLASS_ACTIVITIES || []).find(x => x.id === ${JSON.stringify(id)}))`); return asked; };
    want(ask(ids[0], null) === 1, `caSongFullscreen(${ids[0]}) in the normal window must ask for full screen once`);
    want(ask(ids[1], null) === 0, `caSongFullscreen(${ids[1]}) is not a play-along: it must not ask for full screen`);
    want(ask(ids[0], doc.documentElement) === 0, 'caSongFullscreen() already in full screen must not ask again');
    // syncExploreNav for real: every screen hidden except `open`.
    let open = null;
    doc.getElementById = id => { if (id === 'rail-collapse-btn') return null; const e = keepGid(id); e.hasAttribute = a => a === 'hidden' && id !== open; return e; };
    const sync = (hash, screen, fse) => { exits = 0; ctx.location.hash = hash; open = screen; doc.fullscreenElement = fse; run('syncExploreNav()'); return exits; };
    const page = doc.documentElement, stage = { id: 'lq-shell' };
    const card = '#class-activities/' + ids[0];
    for (const [hash, screen] of [['#songs', 'songs-screen'], ['', null], ['#my-progress', 'my-progress-screen'], ['#games', 'games-screen'], ['#live-quiz', 'live-quiz-screen'], ['#search', null]])
      want(sync(hash, screen, page) === 1, `Back (or any route) to '${hash}' in full screen: syncExploreNav must leave full screen once — the page stays full screen with no Exit button`);
    want(sync(card, null, page) === 0, `the gap while a tap routes to ${card} (old page closed, In class not yet open): syncExploreNav left full screen — it cancels the play-along's own full screen`);
    want(sync(card, 'class-activities-screen', page) === 0, `a card open on In class (${card}) in full screen: syncExploreNav must not leave it`);
    want(sync('#class-activities', 'class-activities-screen', page) === 0, 'In class itself in full screen: syncExploreNav must not leave it (its own buttons do)');
    want(sync('#songs', 'songs-screen', null) === 0, 'not in full screen: syncExploreNav must not call exitFullscreen()');
    want(sync('#live-quiz', 'live-quiz-screen', stage) === 0, 'the live-quiz stage\'s own full screen (lq-shell): syncExploreNav must leave it alone');
  } catch (e) { flag('the page threw — ' + e.message); }
  finally {
    doc.body = keepBody; doc.getElementById = keepGid; ctx.location.hash = keepHash;
    doc.fullscreenElement = keep.fse; doc.fullscreenEnabled = keep.fsen; doc.documentElement.requestFullscreen = keep.rfs; doc.exitFullscreen = keep.efs;
    set.clear();
  }
  if (!bad) ok(`1cr2: ${cases} cases — 4 of 4 play-along taps ask for full screen before they route; syncExploreNav leaves it on 6 of 6 routes off In class and keeps it on In class, in the tap's routing gap and for the live-quiz stage`);
}
function checkFoldedActivity(ctx) {
  head('1cr. An open activity folds the header and the menu away (no full screen needed); the bar carries the three tools; an open Focus step fills the screen');
  let bad = 0, asserts = 0;
  const flag = m => { err('1cr: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const want = (cond, msg) => { asserts++; if (!cond) flag(msg); };
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['caSyncSolo', 'caSyncTopbar', 'caBarTool', 'caBarFabsHtml']) {
    if (run(`typeof ${fn}`) !== 'function') { flag(`${fn}() not found in app.js (renamed? update this check with it)`); return; }
  }
  const mkCls = () => { const s = new Set(); return { s, add: (...c) => c.forEach(x => s.add(x)), remove: (...c) => c.forEach(x => s.delete(x)), contains: c => s.has(c), toggle: (c, on) => { const v = on === undefined ? !s.has(c) : !!on; v ? s.add(c) : s.delete(c); return v; } }; };
  const style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' };
  const pageBody = { classList: mkCls(), style };
  const screen = { classList: mkCls(), hasAttribute: () => false };
  const caBody = { contains: el => el === card, querySelectorAll: () => [] };
  const card = { classList: mkCls(), parentElement: caBody };
  const mkHtmlEl = () => ({ hidden: true, innerHTML: '', classList: mkCls(), children: [], contains: () => false, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }) });
  const bar = mkHtmlEl(), title = mkHtmlEl();
  // The dock's own buttons: the bar must copy each one's icon.
  const dock = w => ({ querySelector: s => (s === 'svg' ? { outerHTML: `<svg data-dock="${w}"></svg>` } : null) });
  const doc = ctx.document;
  const keep = { body: doc.body, gid: doc.getElementById, qs: doc.querySelector, fse: doc.fullscreenElement, fsen: doc.fullscreenEnabled, rfs: doc.documentElement.requestFullscreen, css: ctx.CSS };
  const ids = { 'class-activities-screen': screen, 'class-activities-body': caBody, 'ca-bar-open': bar, 'ca-page-title': title,
    'fab-tuner': dock('tuner'), 'fab-timer': dock('timer'), 'fab-metro': dock('metro') };
  const a = run(`((window.CLASS_ACTIVITIES || []).find(x => x && x.kind !== 'check' && !x.teacherOnly && x.view !== 'card') || {}).id || null`);
  if (!a) { flag('no Focus/ladder activity to open'); return; }
  card.dataset = { id: a };
  let savedOpen, savedToggle;
  try {
    savedOpen = run('caOpenId'); savedToggle = run('typeof togglePopup === "function" ? togglePopup : null');
    doc.body = pageBody;
    doc.getElementById = id => (id in ids ? ids[id] : keep.gid(id));
    doc.querySelector = s => (s.startsWith('.ca-card[open]') ? card : null);
    doc.fullscreenEnabled = true; doc.documentElement.requestFullscreen = () => Promise.resolve();
    if (!ctx.CSS) ctx.CSS = { escape: s => String(s) };
    const classes = () => ({ fold: pageBody.classList.contains('ca-fold'), full: pageBody.classList.contains('ca-full'), solo: screen.classList.contains('ca-solo') });
    // 1. A card open, normal window: folded, not full.
    doc.fullscreenElement = null;
    run('caSyncSolo')(card);
    let c = classes();
    want(c.solo, 'a card open did not set .ca-solo on the screen');
    want(c.fold, 'a card open in the normal window did not set body.ca-fold — the header and the menu stay on screen');
    want(!c.full, 'a card open in the normal window set body.ca-full — the activity would be zoomed without Full screen');
    // 2. Full screen on top: folded and full.
    doc.fullscreenElement = {};
    run('caSyncSolo')(card);
    c = classes();
    want(c.fold && c.full, `a card open in full screen should be folded AND full, got ${JSON.stringify(c)}`);
    // 3. No card: neither (the list, the header and the menu come back).
    run('caSyncSolo')(null);
    c = classes();
    want(!c.fold && !c.full && !c.solo, `no open card left ${JSON.stringify(c)} on — "All activities" must bring the header and the menu back`);
    // 4. The bar: three tool buttons, in order, before Print and Full screen (no Record since 2026-11-14).
    doc.fullscreenElement = null;
    run(`caOpenId = ${JSON.stringify(a)}`);
    run('caSyncTopbar()');
    const html = String(bar.innerHTML);
    want(pageBody.classList.contains('ca-fold'), 'caSyncTopbar() with a card open did not fold the page');
    const fabs = /<span class="fab-buttons ca-bar-fabs">([\s\S]*?)<\/span>/.exec(html);
    want(!!fabs, 'the open card\'s bar has no .fab-buttons.ca-bar-fabs group (fab-tools.js\'s click-away listener needs .fab-buttons)');
    const btns = fabs ? [...fabs[1].matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)] : [];
    want(btns.length === 3, `the bar has ${btns.length} tool buttons, want 3 (Tuner, Timer, Metro; Record was removed 2026-11-14)`);
    const tools = ['tuner', 'timer', 'metro'];
    btns.forEach((b, i) => {
      const w = tools[i];
      want(new RegExp(`data-tool="${w}"`).test(b[1]) && new RegExp(`aria-controls="${w}-popup"`).test(b[1]) && /aria-expanded="(true|false)"/.test(b[1]) && /\btitle="[^"]+"/.test(b[1]) && b[2].includes(`data-dock="${w}"`),
        `tool button ${i + 1} should be ${w}: data-tool, aria-controls="${w}-popup", aria-expanded, a title and the dock's own icon — got <button${b[1]}>`);
    });
    const at = s => html.indexOf(s);
    want(at('ca-bar-fabs') >= 0 && at('ca-bar-fabs') < at('ca-print-btn') && at('ca-print-btn') < at('class="ca-bar-full"') && at('<span class="ca-bar-tools">') >= 0 && at('<span class="ca-bar-tools">') < at('ca-bar-fabs'),
      'the bar\'s order should be .ca-bar-tools: Tuner Timer Metro, then Print, then Full screen');
    // 5. Each button runs the dock's togglePopup with its own tool.
    const calls = [];
    ctx.__fold = calls;
    run('togglePopup = w => __fold.push(w)');
    for (const w of tools) run(`caBarTool(${JSON.stringify(w)})`);
    want(JSON.stringify(calls) === JSON.stringify(tools), `caBarTool() should call togglePopup with tuner, timer, metro — called ${JSON.stringify(calls)}`);
    want(btns.every((b, i) => b[1].includes(`onclick="caBarTool(&quot;${tools[i]}&quot;)"`)), 'each tool button\'s onclick should be caBarTool(<its tool>) via jsonAttrArg');
    // 7. Look 1 (2026-11-17): wide for an open Focus ladder past its path picker; not for a practice card, an exit check or the path picker.
    const pick = run(`(() => { const L = window.CLASS_ACTIVITIES || []; const f = L.find(x => x.view === 'focus' && !x.teacherOnly && !(x.paths && x.paths.length));
      const c = L.find(x => x.view === 'card' && !x.teacherOnly); const k = L.find(x => x.kind === 'check'); const p = L.find(x => x.view === 'focus' && x.paths && x.paths.length && !caPathKey(x));
      return [f && f.id, c && c.id, k && k.id, p && p.id]; })()`);
    want(pick.every(Boolean), `need a Focus ladder, a practice card, an exit check and an unpicked paths activity to open, found ${JSON.stringify(pick)}`);
    const wideFor = id => { card.dataset = { id }; doc.fullscreenElement = null; run('caSyncSolo')(card); return pageBody.classList.contains('ca-wide'); };
    want(wideFor(pick[0]) === true, `an open Focus step (${pick[0]}) must fill the screen: caSyncSolo did not set body.ca-wide`);
    want(wideFor(pick[1]) === false, `a practice card (${pick[1]}) must keep the 1000px column, but caSyncSolo set body.ca-wide`);
    want(wideFor(pick[2]) === false, `an exit check (${pick[2]}) must keep the 1000px column, but caSyncSolo set body.ca-wide`);
    want(wideFor(pick[3]) === false, `the path picker (${pick[3]}, no path picked) must keep today's width, but caSyncSolo set body.ca-wide`);
    run('caSyncSolo')(null);
  } catch (e) {
    flag('the page threw — ' + e.message);
  } finally {
    doc.body = keep.body; doc.getElementById = keep.gid; doc.querySelector = keep.qs; doc.fullscreenElement = keep.fse; doc.fullscreenEnabled = keep.fsen;
    doc.documentElement.requestFullscreen = keep.rfs; ctx.CSS = keep.css; delete ctx.__fold;
    try { ctx.__r = [savedOpen, savedToggle]; run('caOpenId = __r[0]; if (__r[1]) togglePopup = __r[1]; delete window.__r;'); } catch (e) { flag('could not restore the state it stubbed: ' + e.message); }
  }
  // 6. The CSS that does the folding, read from styles.css.
  const rules = cssRuleMap(readFileSync(join(ROOT, 'styles.css'), 'utf8'));
  const on = 'body.ca-fold:has(#class-activities-screen:not([hidden]))';
  const decl = (sel, prop) => { const m = rules.get(sel); const d = m && m.get(''); return d ? d.get(prop) : undefined; };
  want(decl(on, '--hdr') === '0px', `${on} must set --hdr:0px (#app's height is worked out from it)`);
  want(decl(on + ' .header', 'visibility') === 'hidden' && decl(on + ' .header', 'position') === 'absolute', `${on} .header must be visibility:hidden and position:absolute (out of the flow, still measurable for --hdr) — the header stays when a card is open`);
  want(decl(on + ' .rail', 'visibility') === 'hidden' && decl(on + ' .rail', 'width') === '0', `${on} .rail must be visibility:hidden and width:0 — the menu stays when a card is open`);
  want(/^none/.test(decl(on + ' .rail-backdrop', 'display') || ''), `${on} .rail-backdrop must be display:none`);
  want(decl(on + ' .rail-tools .tool-popup.open', 'visibility') === 'visible' && decl(on + ' .rail-tools .tool-popup.open', 'position') === 'fixed',
    'an open tool popup must be visibility:visible and position:fixed in the folded view, or the bar\'s tool buttons open nothing a student can see');
  want(/zoom/.test([...(rules.get('body.ca-full:has(#class-activities-screen:not([hidden])) .app-layout .main') || new Map()).values()].map(d => [...d.keys()].join()).join()),
    'the zoom must stay on body.ca-full (Full screen) — .app-layout .main');
  const foldZoom = [...rules.keys()].filter(s => s.startsWith('body.ca-fold') && [...rules.get(s).values()].some(d => d.has('zoom')));
  want(!foldZoom.length, `the folded view must stay at normal size (1×), but these rules zoom it: ${foldZoom.join(', ')}`);
  // Look 1: the wide column and the pinned Got it, read from styles.css (above 760px only).
  const wm = '@media screen and (min-width:761px)';
  const wdecl = (sel, prop) => { const m = rules.get(sel); const d = m && m.get(wm); return d ? d.get(prop) : undefined; };
  want(wdecl('body.ca-wide:has(#class-activities-screen:not([hidden])) .app-layout .main', 'max-width') === 'none',
    'an open Focus step must lift the 1000px column: body.ca-wide:has(#class-activities-screen:not([hidden])) .app-layout .main{max-width:none} inside @media screen and (min-width:761px)');
  const navSel = 'body.ca-wide:has(#class-activities-screen:not([hidden])) .ca-solo-card .ca-step:not(.ca-step-collapsed) .ca-focus-nav';
  want(wdecl(navSel, 'position') === 'fixed' && wdecl(navSel, 'bottom') === '0',
    `an open Focus step's Got it row must be pinned to the bottom (position:fixed; bottom:0) — ${navSel}`);
  if (asserts !== FOLD_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FOLD_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1cr: a card open folds the page with no full screen, full screen adds the zoom, no card unfolds it; the bar's 3 tool buttons run togglePopup; an open Focus step is wide with Got it pinned, a practice card, an exit check and the path picker are not; 9 CSS rules read (${asserts} assertions)`);
}

/* ════════════════════════════════════════════════════════════════════
   1gj. A GUITAR PART THROUGH THE PLAY-ALONG BUILDER (solos S5, 2026-12-17).
   tools/song-build/parts-proof.mjs runs (Node, well under a second): the
   spec's "parts" branch and its refusals, the part reader against
   ca-93's shipped Lead (every note, row and caption), the written
   JavaScript read back at full precision, the lead audit's flags and
   their owners, and the card writer's dry run with a part (otherViews,
   1er's EXPECT, REAL_LEADS). Its case count is pinned: never lower it
   to hide a deleted case.
   ════════════════════════════════════════════════════════════════════ */
const PARTS_PROOF_PIN = 53;   // 2026-12-17 (solos S5): first pin 51; 2026-12-18 review round 1: +2 (EXPECT_END, a caption keeps its #)
function checkBuilderParts() {
  head('1gj. A guitar part through the play-along builder: tools/song-build/parts-proof.mjs runs, its case count pinned');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/song-build/parts-proof.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /parts-proof: (\d+) cases, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    err(`1gj: tools/song-build/parts-proof.mjs failed (exit ${r.status})${r.error ? ': ' + r.error.message : ''}`); TALLY.problems++;
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|threw|Error/.test(l)).slice(0, 8)) console.log('      ' + l);
    return;
  }
  if (+m[1] !== PARTS_PROOF_PIN) { err(`1gj: parts-proof ran ${m[1]} cases, pinned at ${PARTS_PROOF_PIN}: re-pin PARTS_PROOF_PIN only for a case added on purpose (never lower it to hide a deleted case)`); TALLY.problems++; return; }
  ok(`1gj: parts-proof: ${m[1]} cases pass (pinned ${PARTS_PROOF_PIN}): ca-93's Lead rebuilt from its part file note for note, every refusal of the parts branch, the audit's flag owners, the writer's dry run with a part`);
}

/* ════════════════════════════════════════════════════════════════════
   1gk. A section caption that says "the same chords as <section>" (ES "los
   mismos acordes de la / del / que <sección>") names a section of the same
   view that plays exactly the same set of chords. Friday check 2026-12-19:
   ca-97's Chorus 1, Chorus 2, Solo and Chorus 3 said "the same chords as
   Intro" in both languages, but the Intro also has C7 and A7 (the builder
   took a section that is only the Intro's last bars as its twin; fixed in
   tools/song-build/draft.mjs the same day).
   ════════════════════════════════════════════════════════════════════ */
function checkSameChordsCaptions() {
  head('1gk. "The same chords as <section>" captions: that section plays the same chords (EN and ES)');
  const ctx = { window: {}, console: { log() {}, warn() {} } };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), ctx);
  const CA = ctx.window.CLASS_ACTIVITIES || [];
  const setOf = S => [...new Set((S.notes || []).filter(x => x && !x.rest && Array.isArray(x.frets) && x.note).map(x => x.note))].sort().join(' ');
  let n = 0; const bad = [];
  for (const a of CA) {
    if (!a || a.view !== 'card' || !a.card) continue;
    const views = [['card', a.card.sections]].concat(Object.entries(a.card.otherViews || {}).map(([k, v]) => [k, v && v.sections]));
    for (const [vk, secs] of views) {
      (secs || []).forEach((S, i) => {
        for (const [lang, cap, key] of [['en', S.caption, 'label'], ['es', S.caption_es, 'label_es']]) {
          if (typeof cap !== 'string') continue;
          const m = lang === 'en' ? /the same chords as (?:the )?(.+)$/i.exec(cap) : /mismos acordes (?:que (?:el |la |los |las )?|de la |del |de los |de las )(.+)$/i.exec(cap);
          if (!m) continue;
          n++;
          const ref = m[1].trim().toLowerCase();
          const R = secs.find(T => T !== S && String(T[key] || '').toLowerCase() === ref);
          if (!R) continue;   // "the first chorus" and the like: not a section name, not this check's business
          if (setOf(S) !== setOf(R)) bad.push(`${a.id} ${vk} sec${i} [${lang}] "${cap}": {${setOf(S)}} vs ${R.label} {${setOf(R)}}`);
        }
      });
    }
  }
  if (bad.length) { err(`1gk: ${bad.length} of ${n} "same chords as" captions name a section with other chords: write the chords out instead`); TALLY.problems++; for (const l of bad.slice(0, 8)) console.log('      ' + l); return; }
  ok(`1gk: ${n} of ${n} "same chords as" captions name a section with the same chords`);
}

export { checkPracticeCards, checkBuilderParts, checkSameChordsCaptions, checkLoopSpeed, checkSongHelp, checkSpeedLadder, checkReleaseDay, checkRecordCompare,
  checkMemoryFade, checkCardKeysAndTickPop, checkNoChecklist, checkFullscreenBack, checkFoldedActivity };
