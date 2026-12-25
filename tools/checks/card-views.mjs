/* tools/checks/card-views.mjs — practice-card views: recording versions, chords/tab/lyrics views, lyric sheets, chord
   grids.
   Sections: 1cc, 1er, 1bf2, 1bv.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, existsSync } from 'node:fs';
import { siteSource } from '../site-src.mjs';
import { appPage } from '../sim-app-page.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { CHORD_GRID_CARDS } from '../checks.mjs';
import { ROOT, ok, err, head, TALLY, loadConstObject, stripJsComments, jsFunctionBody } from './lib.mjs';
import { loadI18nTable } from './i18n.mjs';
import { FIXTURES as BUILT_FIXTURES } from '../built-songs-fixtures.mjs';

/* 1cc. RECORDING VERSIONS (Jonathan, 2026-10-30 — ca-26, ca-29, ca-40; caView
   in app.js). A card can play another RECORDING of its song: the Jimi
   Hendrix / Neil Young switch on the Watchtower play-alongs. The other
   recording has its own tempo, bar map, form and chord rhythm, so a version
   replaces the card's sections, not just its track. What can go wrong is
   quiet — a version whose sections run off the end of its track or add up to
   the wrong beats (1bf checks that, over every version, below), a switch
   whose pressed button is the wrong one, a Guitar switch offered on a
   recording with no full mix, a second card of the song that offers other
   recordings (one stored choice drives every card of the group). Checked
   here by RENDERING each card in each recording through the real app.js in
   the 0b context, not by finding the calls:
   - the shape: a practice card, recording / recordingGroup / label(+_es), no
     key / chord / bass versions beside it, every version has its own track
     (in SNIPPET_TRACKS, not the card's), label(+_es) and a card with sections;
   - every card of a recordingGroup offers the same recordings and default;
   - caCardBodyHtml() in each recording: pcLayout lands on that recording's
     track and sections, the switch has exactly one pressed button and it is
     the recording shown, the section chips are that recording's, and the
     Guitar switch appears only where that track has a full mix;
   - nothing stored -> the card's own recording (or recordingStart), and that
     default is Jimi on every card (Jonathan's call, 2026-10-30, pinned: a data
     edit that made Neil the opening recording would otherwise pass);
   - a version's card overrides display only: no checks / track / sheet /
     wholeSong / slowest (a version's own checks would change what each
     <id>:c<n> tick key means);
   - caTeacherRedraw() (every switch's redraw in the console): on the Teacher
     view songs tab it restarts that tab's card instead of opening the activity
     detail page (review R1-1, a switch on ca-40 threw the projector card away);
   - the Neil versions of ca-29 and ca-40 are a down-up strum on every eighth
     (Jonathan, 2026-10-30): card.everyStrum true, 16 chord names a section x 8
     sections = 128 each (pinned; computed from the notes for every every-strum
     card, Jimi's ca-29 included), and the directions line says "each strum
     has its chord name" (ca.cardStrumDirections), never "each chord is shown
     once" — read back from the render in English and Spanish;
   - a version may carry its own title / intro (+_es, both or neither); ca-40's
     Neil version must, and caTitle() / the card's intro show the recording on
     screen in both languages;
   - the renderer is wired: caView() lays recordingVersions over the card,
     caCardBodyHtml() draws caRecordingSwitchHtml();
   - BOTH SWITCHES (Jonathan, 2026-11-18): a card with the Chords / Tab / Lyrics switch too (ca-29) names its
     recording row "Recording" (no other card does), and caSetRecordingMode lets the views follow the recording
     (caCardViewsFollowRecording; 1er runs it and checks the views in each recording).
   Pinned: 3 cards, 1 group, 2 recordings each. */
/* A check about a card's chords or tab draws every card in its OWN view. A card with a lyrics view OPENS on that one
   (app/cards-views.js caCardViewDefault), which 1er pins; here each such card has its own view picked, then let go. */
function inOwnViews(ctx, fn) {
  if (!ctx) return fn();
  vm.runInContext('(window.CLASS_ACTIVITIES || []).forEach(a => { if (a && caCardViewList(a).length) caCardViewModes[a.id] = caCardViewOwn(caCardViewHost(a)); })', ctx);
  try { return fn(); } finally { vm.runInContext('Object.keys(caCardViewModes).forEach(k => delete caCardViewModes[k])', ctx); }
}
function checkRecordingVersions(ctx) {
  head('1cc. Recording versions: a card that plays another recording');
  // strum: the Neil versions of ca-29 and ca-40 draw a strum on every eighth, each with its chord name (16 x 8 sections); titled: ca-40's Neil version has its own title and intro
  // named: the cards whose recording switch sits beside a Chords / Tab / Lyrics switch and carries its name (2026-11-18)
  const EXPECT = { cards: 3, groups: 1, start: 'jimi', strum: { 'ca-29': 128, 'ca-40': 128 }, titled: ['ca-40'], named: ['ca-29'],
                   // SONGS OPEN ON (2026-12-12): the cards with both chord versions that open on the class setting (Full unless it says Power) ...
                   follow: ['ca-29', 'ca-30', 'ca-31', 'ca-32', 'ca-33', 'ca-39', 'ca-54', 'ca-58', 'ca-60', 'ca-62', 'ca-76', 'ca-77', 'ca-78', 'ca-79', 'ca-88', 'ca-89', 'ca-90', 'ca-95', 'ca-35', 'ca-36', 'ca-51', 'ca-59', 'ca-61', 'ca-98', 'ca-99', 'ca-100', 'ca-103'],   // ca-90 (Just Like Heaven, 81341b91): written in full chords, no chordStart ("opening on Full chords"), so it follows
                   // ... and the ones whose own chordStart keeps them where they are, whatever the setting.
                   // (none since 2026-12-17: Jonathan, "everything should default to full chord version"; ca-35, ca-36, ca-51, ca-59 and ca-61 had chordStart 'power')
                   own: {},
                   lap: 'A5 A5 A5 A5 G5 G5 G5 F5 F5 F5 F5 F5 F5 G5 G5 G5' };   // the bass's chord on each of a lap's 16 eighths (A 1 + 2 + · G 3 + 4 · F + after 4 ... · G + after 3 in bar 2)
  let bad = 0, n = 0, rendered = 0, strumRenders = 0, strumNames = 0, readbacks = 0, consoleReads = 0, named = 0, opens = 0, openCards = 0, builtOpens = 0, consoleOpens = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let appSrc = '', TRACKS = {}, activities = [];
  try { appSrc = siteSource('app.js', ROOT); TRACKS = loadConstObject(appSrc, 'SNIPPET_TRACKS'); }
  catch (e) { flag('app.js: could not read SNIPPET_TRACKS \u2014 ' + e.message); return; }
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  const has = v => v !== undefined && v !== null && v !== '';
  const groups = {};
  for (const a of activities) {
    if (!a || !['recording', 'recordingVersions', 'recordingGroup', 'recordingStart', 'recordingLabel'].some(f => f in a)) continue;
    n++;
    const w = a.id, rv = a.recordingVersions;
    if (a.view !== 'card' || !a.card) { flag(w + ': recording versions only render on a practice card (view:\'card\')'); continue; }
    /* chordVersions.full (a power-chord card shown in full chords, 2026-12-11) goes with recordings: caView renames the
       recording's own card through the same map (run below, in Full). A power map still cannot. */
    for (const f of ['keyVersions', 'chordVersions', 'bassNotes'])
      if (f in a && !(f === 'chordVersions' && a.chordVersions && a.chordVersions.full && !a.chordVersions.power)) flag(w + ': recording versions and ' + f + ' cannot be combined \u2014 caView lays the recording over the card after the chord / key rename, so its sections would keep the old chords');
    if (!has(a.recording) || !has(a.recordingGroup) || !has(a.recordingLabel) || !has(a.recordingLabel_es)) flag(w + ': needs recording, recordingGroup, recordingLabel and recordingLabel_es');
    if ((a.recordingStart || a.recording) !== EXPECT.start) flag(w + ': opens on \'' + (a.recordingStart || a.recording) + '\', but the switch opens on \'' + EXPECT.start + '\' (Jonathan, 2026-10-30: Jimi the default) \u2014 change the pin on purpose');
    if (!rv || typeof rv !== 'object' || !Object.keys(rv).length) { flag(w + ': needs a non-empty recordingVersions map'); continue; }
    if (rv[a.recording]) flag(w + ': recordingVersions has \'' + a.recording + '\', the recording the data is already for');
    if ('recordingStart' in a && a.recordingStart !== a.recording && !rv[a.recordingStart]) flag(w + ': recordingStart \'' + a.recordingStart + '\' is neither the card\'s recording nor a recordingVersions entry');
    for (const [r, v] of Object.entries(rv)) {
      const vw = w + ' \u00b7 recordingVersions.' + r;
      if (!v || typeof v !== 'object') { flag(vw + ' is not an object'); continue; }
      if (!has(v.label) || !has(v.label_es)) flag(vw + ': needs label and label_es');
      for (const f of ['title', 'intro']) {
        if (has(v[f]) && !has(v[f + '_es'])) flag(vw + ': ' + f + ' has no ' + f + '_es');
        if (has(v[f + '_es']) && !has(v[f])) flag(vw + ': ' + f + '_es without ' + f);
      }
      if (EXPECT.titled.includes(w) && (!has(v.title) || !has(v.intro))) flag(vw + ': needs its own title and intro \u2014 the card\'s name says how it is played, and this recording is not played that way');
      for (const f of ['title', 'title_es', 'intro', 'intro_es']) {
        if (has(v[f]) && v[f] === a[f]) flag(vw + ': ' + f + ' is the card\'s own \u2014 a version carries its own only to say something else (ca-40: "1 Strum per Chord" is Jimi\'s)');
      }
      if (EXPECT.strum[w] && v.card && Array.isArray(v.card.sections)) v.card.sections.forEach((sc, si) => {
        const seq = (sc.notes || []).map(nt => nt.note).join(' ');
        if (seq !== EXPECT.lap) flag(vw + ' \u00b7 section ' + (si + 1) + ' plays \'' + seq + '\', expected \'' + EXPECT.lap + '\' (a chord on the wrong eighth is a chord change the record does not make)');
        if ((sc.notes || []).some(nt => nt.beats !== 0.5)) flag(vw + ' \u00b7 section ' + (si + 1) + ': every strum is half a beat \u2014 a down-up strum on every eighth');
      });
      if (EXPECT.strum[w] && v.card && v.card.everyStrum !== true) flag(vw + ': card.everyStrum must be true \u2014 this recording is a down-up strum on every eighth, the grid would fold A5 x4 into one name');
      if (!TRACKS[v.track]) flag(vw + ': track \'' + v.track + '\' is not in SNIPPET_TRACKS');
      else if (v.track === a.card.track) flag(vw + ': plays the same track as the card \u2014 a recording version is another track');
      if (!v.card || typeof v.card !== 'object' || !Array.isArray(v.card.sections) || !v.card.sections.length) flag(vw + ': needs a card with sections (the build at the end of class-activities.js fills it in)');
      else {
        for (const k of ['checks', 'track', 'sheet', 'sheetChords', 'sheetColumns', 'wholeSong', 'slowest']) {
          if (k in v.card) flag(vw + ': card.' + k + ' \u2014 a version changes what the card shows, not its checks or how it plays (the card\'s own ' + k + ' stays; a version\'s track is recordingVersions.' + r + '.track)');
        }
        if (has(v.card.caption) && !has(v.card.caption_es)) flag(vw + ': card.caption has no caption_es');
      }
    }
    (groups[a.recordingGroup] = groups[a.recordingGroup] || []).push(a);
  }
  const sig = a => JSON.stringify([a.recording, a.recordingStart || a.recording, Object.keys(a.recordingVersions || {}).sort(), Object.values(a.recordingVersions || {}).map(v => v && v.track)]);
  for (const [g, list] of Object.entries(groups))
    if (new Set(list.map(sig)).size > 1) flag('recordingGroup \'' + g + '\': ' + list.map(a => a.id).join(', ') + ' do not offer the same recordings and default \u2014 one stored choice drives every card of the group');

  // The renderer, by running it.
  const body = fn => { const b = jsFunctionBody(appSrc, fn); return b === null ? null : stripJsComments(b); };
  const cv = body('caView'), cb = body('caCardBodyHtml');
  if (cv === null || !/recordingVersions/.test(cv) || !/rv\.track/.test(cv)) flag('app.js: caView() must lay recordingVersions over the card and play the version\'s track \u2014 the switch would change nothing');
  if (cb === null || !/caRecordingSwitchHtml\(/.test(cb)) flag('app.js: caCardBodyHtml() must draw caRecordingSwitchHtml() \u2014 a card would have no switch');
  if (!ctx) flag('1cc cannot render the cards \u2014 the 0b render context is unavailable');
  else {
    const J = JSON.stringify;
    const acts = vm.runInContext('window.CLASS_ACTIVITIES || []', ctx);
    {
      // Said once: an every-strum card must never tell the student each chord is shown once, in either language (the render read-back below compares with this table, so a wrong string in it needs its own guard).
      const I18Nt = loadI18nTable(), SD = I18Nt['ca.cardStrumDirections'], CD = I18Nt['ca.cardChordDirections'];
      if (!SD || !CD || SD.es === CD.es || SD.en === CD.en || /once|one time|each (chord )?name starts/i.test(SD.en) || /una (sola )?vez|solo una vez|donde empieza cada/i.test(SD.es)
        || !/every strum shows its chord name/.test(SD.en) || !/cada rasgueo muestra el nombre de su acorde/.test(SD.es)) flag('i18n ca.cardStrumDirections says each chord is shown once (or copies ca.cardChordDirections) \u2014 on an every-strum card every strum has its name');
    }
    for (const a of acts.filter(x => x && x.recordingVersions)) {
      const g = a.recordingGroup;
      // The pins below are the card's own chords: on a card that opens on Full chords (chordVersions.full) they run in Power; Full is read after.
      const ownChords = !!(a.chordVersions && a.chordVersions.full);
      const show = (r) => {
        if (r !== null) vm.runInContext('caRecordingModes[' + J(g) + '] = ' + J(r), ctx);
        if (ownChords) vm.runInContext('caChordModes[' + J(a.id) + '] = "power"', ctx);
        try {
          const html = String(vm.runInContext('caCardBodyHtml(CLASS_ACTIVITIES.find(x => x.id === ' + J(a.id) + '))', ctx));
          const L = vm.runInContext('(function(){ const L = pcLayout(caView(CLASS_ACTIVITIES.find(x => x.id === ' + J(a.id) + '))); return L && { track: Object.keys(SNIPPET_TRACKS).find(k => SNIPPET_TRACKS[k] === L.tr), sections: L.sections.length, first: L.sections[0].s.label }; })()', ctx);
          const text = {};
          for (const lang of ['en', 'es']) {
            try { text[lang] = vm.runInContext('(function(){ setLang(' + J(lang) + '); const x = CLASS_ACTIVITIES.find(x => x.id === ' + J(a.id) + '); const m = /<p class="pc-dir">([^<]*)<\\/p>/.exec(String(caCardBodyHtml(x))); return { title: caTitle(x), intro: tf(caView(x), \'intro\'), dir: m ? m[1] : null }; })()', ctx); }
            finally { vm.runInContext("setLang('en')", ctx); }
          }
          return { html, L, text };
        } finally { vm.runInContext('delete caRecordingModes[' + J(g) + ']', ctx); if (ownChords) vm.runInContext('delete caChordModes[' + J(a.id) + ']', ctx); }
      };
      /* In Full (nothing stored: such a card opens on Full chords), each recording: every note of its sections is a full
         shape (no power chord left, the recording's own card renamed too), the same count of notes, and the title and
         intro are the _full words in EN and ES (a version's own, renamed, where it has them). */
      if (ownChords) for (const r of [a.recording, ...Object.keys(a.recordingVersions)]) {
        let got;
        try {
          got = vm.runInContext('(function(){ caRecordingModes[' + J(g) + '] = ' + J(r) + '; try { const x = CLASS_ACTIVITIES.find(x => x.id === ' + J(a.id) + '); const v = caView(x); const out = { notes: v.card.sections.flatMap(s => s.notes).filter(n => !n.rest).map(n => n.note) };'
            + ' for (const lang of ["en", "es"]) { setLang(lang); out[lang] = { title: caTitle(x), intro: tf(caView(x), "intro") }; } return out; } finally { setLang("en"); delete caRecordingModes[' + J(g) + ']; } })()', ctx);
        } catch (e) { flag(a.id + ' [' + r + ', full]: rendering threw ' + e.message); continue; }
        rendered++;
        const secs = r === a.recording ? a.card.sections : a.recordingVersions[r].card.sections;
        const want = secs.flatMap(sc => sc.notes).filter(nt => !nt.rest).length;
        const left = got.notes.filter(nm => /^[A-G][#b]?5$/.test(nm));
        if (got.notes.length !== want) flag(a.id + ' [' + r + ', full]: ' + got.notes.length + ' notes, the recording has ' + want);
        if (left.length) flag(a.id + ' [' + r + ', full]: ' + left.length + ' power chords left in Full (' + [...new Set(left)].join(' ') + ') \u2014 the recording\'s card was not renamed');
        const rvv = r === a.recording ? {} : a.recordingVersions[r];
        for (const lang of ['en', 'es']) for (const f of ['title', 'intro']) {
          const k = f + (lang === 'es' ? '_es' : ''), kf = f + '_full' + (lang === 'es' ? '_es' : '');
          const want_ = has(rvv[k]) ? null : a[kf];
          readbacks++;
          if (want_ !== null && got[lang][f] !== want_) flag(a.id + ' [' + r + ', full]: the ' + lang + ' ' + f + ' reads \'' + got[lang][f] + '\', expected \'' + want_ + '\'');
          if (/power chords|acordes de potencia/i.test(got[lang][f] || '')) flag(a.id + ' [' + r + ', full]: the ' + lang + ' ' + f + ' says power chords in Full');
        }
      }
      const want = r => r === a.recording ? { track: a.card.track, secs: a.card.sections, label: a.recordingLabel } : { track: a.recordingVersions[r].track, secs: a.recordingVersions[r].card.sections, label: a.recordingVersions[r].label };
      const cases = [[a.recording, a.recording]].concat(Object.keys(a.recordingVersions).map(r => [r, r]), [[null, a.recordingStart || a.recording]]);
      for (const [pick, shown] of cases) {
        const w = a.id + ' [' + (pick === null ? 'nothing stored' : pick) + ']';
        let out;
        try { out = show(pick); } catch (e) { flag(w + ': rendering threw ' + e.message); continue; }
        rendered++;
        const exp = want(shown), { html, L, text } = out;
        if (!L) { flag(w + ': pcLayout found no layout'); continue; }
        if (L.track !== exp.track) flag(w + ': plays track \'' + L.track + '\', expected \'' + exp.track + '\'');
        if (L.sections !== exp.secs.length) flag(w + ': ' + L.sections + ' sections, expected ' + exp.secs.length);
        if (L.first !== exp.secs[0].label) flag(w + ': first section is \'' + L.first + '\', expected \'' + exp.secs[0].label + '\'');
        const chips = (html.match(/data-sec="\d+"/g) || []).length;
        if (chips !== exp.secs.length) flag(w + ': ' + chips + ' section chips, expected ' + exp.secs.length);
        const sw = (html.match(/<div class="ca-chord-switch ca-key-switch ca-rec-switch"[\s\S]*?<\/div>/) || [''])[0];
        const pressed = [...sw.matchAll(/aria-pressed="true"[^>]*>([^<]*)</g)].map(m => m[1]);
        if (!sw) flag(w + ': no recording switch drawn');
        else if (pressed.length !== 1 || pressed[0] !== exp.label) flag(w + ': the switch shows ' + J(pressed) + ' pressed, expected ' + J([exp.label]));
        // Named "Recording" only where the card has the Chords / Tab / Lyrics switch too (ca-29; CARD VIEWS, 1er), never elsewhere.
        const recLab = [...sw.matchAll(/<span class="ca-switch-label"[^>]*>([^<]*)</g)].map(m => m[1]), wantLab = EXPECT.named.includes(a.id) ? [loadI18nTable()['ca.recordingVersion'].en] : [];
        if (J(recLab) !== J(wantLab)) flag(w + ': the recording switch is named ' + J(recLab) + ', expected ' + J(wantLab) + ' (a name only beside the view switch)');
        named += recLab.length;
        // The chord names and the directions that describe them: a strum on every eighth names every strum, so the card must not say "shown once".
        const vcard = shown === a.recording ? a.card : { ...a.card, ...a.recordingVersions[shown].card };
        const gridSecs = vcard.chordGrid ? exp.secs.filter(sc => sc.chordGrid !== false) : [];
        const allGrid = gridSecs.length > 0 && gridSecs.length === exp.secs.length;
        const names = (html.match(/class="tab-note-btn tab-chord-btn"/g) || []).length;
        if (allGrid && vcard.everyStrum) {
          const strums = gridSecs.reduce((x, sc) => x + sc.notes.filter(nt => !nt.rest).length, 0);
          strumRenders++; strumNames += names;
          if (names !== strums) flag(w + ': draws ' + names + ' chord names, expected one per strum (' + strums + ')');
          if (shown !== a.recording && EXPECT.strum[a.id] && names !== EXPECT.strum[a.id]) flag(w + ': draws ' + names + ' chord names, pinned at ' + EXPECT.strum[a.id] + ' (16 strums x 8 sections) \u2014 a lap lost a strum, or the card\'s parts changed (update the pin only for an intended content change)');
        }
        if (gridSecs.length && !allGrid && vcard.everyStrum) flag(w + ': a card with chord-grid AND single-note sections cannot be every-strum \u2014 no directions line describes it (the mixed one says each chord is shown once)');
        if (gridSecs.length && !(gridSecs.length && !allGrid && vcard.everyStrum)) {
          const dirKey = allGrid ? (vcard.everyStrum ? 'ca.cardStrumDirections' : 'ca.cardChordDirections') : 'ca.cardChordMixedDirections';
          const I18N = loadI18nTable();
          for (const lang of ['en', 'es']) {
            readbacks++;
            const own = vcard[lang === 'es' ? 'directions_es' : 'directions'];   // the card's own line (card.directions, 2026-11-27) replaces the key; 1bv pins the key on a copy without it
            if (own ? text[lang].dir !== own || (vcard.everyStrum && /once|una vez/i.test(own)) : (!text[lang].dir || text[lang].dir !== I18N[dirKey][lang])) flag(w + ': the ' + lang + ' directions read \'' + text[lang].dir + '\', expected ' + (own ? 'its card.directions' : dirKey) + ' (' + (allGrid ? (vcard.everyStrum ? 'every strum is named' : 'each chord once') : 'chords and single notes') + ')');
          }
        }
        // The title and intro follow the recording (a version-level title / intro), else they are the card's own.
        const rvv = shown === a.recording ? {} : a.recordingVersions[shown];
        for (const lang of ['en', 'es']) {
          const sfx = lang === 'es' ? '_es' : '';
          for (const f of ['title', 'intro']) {
            readbacks++;
            const want_ = has(rvv[f + sfx]) ? rvv[f + sfx] : a[f + sfx];
            if (text[lang][f] !== want_) flag(w + ': the ' + lang + ' ' + f + ' reads \'' + text[lang][f] + '\', expected \'' + want_ + '\'');
          }
        }
        const tr = TRACKS[exp.track];
        const hasFull = !!(tr && tr.srcFull && tr.srcFullSlow);
        if (/data-guitar="1"/.test(html) !== hasFull) flag(w + ': the Guitar switch is ' + (hasFull ? 'missing' : 'offered') + ' but ' + exp.track + (hasFull ? ' has' : ' has no') + ' full mix');
      }
    }
    /* SONGS OPEN ON (Jonathan, 2026-12-12: "a switch to turn on which of either full and power chords are default for all
       songs"; caChordMode in app/activities.js, the console's Songs view). With nothing stored for a card, a card with
       both chord versions opens on the class setting (config/class.chordDefault, handed to a student page by
       caSetClassChordStart; the console reads teacherClassConfig): 'power' opens it on Power chords, absent, 'full' or
       anything else on Full. A card whose own data names chordStart keeps it; a pick wins over both (one a press stored holds only under the
       class setting it was made under: checkSongsOpenOnLoad, below). RUN on
       every such card, with the setting absent, 'full', 'power' and junk, and with a pick stored over 'power': the mode,
       and the notes as caView draws them (none of the names that mode's map renames left: no power chord in Full on a
       card written in power chords, no full chord in Power on a card written in full chords; the same count). The same
       on a built song of each start (a Song builder start of 'full' follows the setting, 'power' keeps it: app/builtsongs.js)
       and in a console page (IS_TEACHER_MODE: the setting read from teacherClassConfig). THE DEFAULT is pinned twice: a
       page that has read no setting opens every card that follows it on Full (caClassChordStart's first value), and the
       console's Songs open on shows Full pressed on a doc without the field (teacherSongsChordHtml, run). Pinned: the
       cards that follow the setting and the ones that keep their own start (EXPECT.follow / EXPECT.own). It was OPENS
       ON FULL CHORDS (e5be2a31 and d374b4f8, 2026-12-11): the ten whole-song cards and ca-39 open on Full chords with
       nothing stored, still true with the setting absent. */
    {
      const ABSENT = '(absent)';
      const both = vm.runInContext('(window.CLASS_ACTIVITIES || []).filter(a => caHasChordVersions(a)).map(a => a.id)', ctx);
      const pinned = EXPECT.follow.concat(Object.keys(EXPECT.own)).sort();
      if (J([...both].sort()) !== J(pinned)) flag('Songs open on: the cards with both chord versions are ' + J([...both].sort()) + ', pinned ' + J(pinned) + ' — put a new card in 1cc\'s follow list (it opens on the class setting) or its own list (its chordStart keeps it), on purpose');
      for (const id of EXPECT.follow) { const a = acts.find(x => x && x.id === id); if (a && 'chordStart' in a) flag(id + ': pinned to follow Songs open on, but its data names chordStart ' + J(a.chordStart) + ' (which wins over the class setting)'); }
      for (const [id, st] of Object.entries(EXPECT.own)) { const a = acts.find(x => x && x.id === id); if (a && a.chordStart !== st) flag(id + ': pinned to keep chordStart ' + J(st) + ', its data says ' + J(a && a.chordStart)); }
      const first = vm.runInContext('caClassChordStart', ctx);
      if (first !== 'full') flag('Songs open on: a page that has read no setting holds ' + J(first) + ' — the default is Full chords (Jonathan, 2026-12-12: "now that we\'re passing the power chords unit, we can show the real chord names"); change it only on purpose');
      /* One card under one setting: the mode, and the chord notes caView draws (the names the mode's map renames: none
         left; a single note of a tab, ca-35's requinto, is not a chord and keeps its name). */
      const probe = (c, setting, pick, ids, built) => vm.runInContext('(function(){ const was = caClassChordStart; caSetClassChordStart(' + (setting === ABSENT ? 'undefined' : J(setting)) + ');'
        + ' try { return ' + J(ids) + '.map(id => { const a = ' + (built ? 'window.__ccBuilt[id]' : '(window.CLASS_ACTIVITIES || []).find(x => x.id === id)') + '; const had = caChordModes[id]; ' + (pick ? 'caChordModes[id] = ' + J(pick) : 'delete caChordModes[id]') + ';'
        + ' try { const m = caChordMode(a), map = caChordMap(a, m) || {}, v = caView(a), notes = n => n.card.sections.flatMap(s => s.notes).filter(t => !t.rest && Array.isArray(t.frets)).map(t => t.note);'
        + ' const got = notes(v); return { id, mode: m, n: got.length, n0: notes(a).length, left: got.filter(t => Object.prototype.hasOwnProperty.call(map, t)) }; }'
        + ' finally { if (had === undefined) delete caChordModes[id]; else caChordModes[id] = had; } }); } finally { caClassChordStart = was; } })()', c);
      const judge = (where, r, setting, pick, ownStart) => {
        const want = pick || ownStart || (setting === 'power' ? 'power' : 'full');
        if (r.mode !== want) flag(where + ': opens on ' + r.mode + ' chords, expected ' + want + (pick ? ' (the stored pick)' : ownStart ? ' (its own chordStart)' : ' (the class setting ' + setting + ')'));
        if (!r.n || r.n !== r.n0) flag(where + ': caView draws ' + r.n + ' notes, the card has ' + r.n0);
        if (r.left.length) flag(where + ': ' + r.left.length + ' notes still named ' + [...new Set(r.left)].join(' ') + ' in ' + r.mode + ' chords — the view did not rename them');
      };
      const SETTINGS = [ABSENT, 'full', 'power', 'junk'];
      for (const setting of SETTINGS) {
        let rs;
        try { rs = probe(ctx, setting, null, both); } catch (e) { flag('Songs open on [' + setting + ']: rendering threw ' + e.message); continue; }
        for (const r of rs) { opens++; judge(r.id + ' [setting ' + setting + ', nothing stored]', r, setting, null, EXPECT.own[r.id] || null); }
      }
      for (const pick of ['full', 'power']) {
        let rs;
        try { rs = probe(ctx, pick === 'full' ? 'power' : 'full', pick, both); } catch (e) { flag('Songs open on [pick ' + pick + ']: rendering threw ' + e.message); continue; }
        for (const r of rs) { opens++; judge(r.id + ' [' + pick + ' picked]', r, pick === 'full' ? 'power' : 'full', pick, null); }
      }
      openCards = both.length;
      /* A built song of each start (the made-up fixtures; app/builtsongs.js): 'full' follows the setting, 'power' keeps Power. */
      try {
        const bs = Object.values(BUILT_FIXTURES).filter(f => f.doc.song.level && f.doc.song.level.versions === 'both');
        const starts = new Set(bs.map(f => f.doc.song.level.start));
        if (!starts.has('full') || !starts.has('power')) flag('Songs open on: the built-song fixtures no longer hold a both-versions song of each start (full and power) — 1cc cannot check app/builtsongs.js');
        vm.runInContext('window.__ccBuilt = {}', ctx);
        for (const f of bs) vm.runInContext('window.__ccBuilt[' + J(f.id) + '] = builtSongExpand(' + J(f.id) + ', ' + J(f.doc) + ').activity', ctx);
        try {
          for (const setting of SETTINGS) for (const r of probe(ctx, setting, null, bs.map(f => f.id), true)) {
            const f = bs.find(x => x.id === r.id);
            builtOpens++;
            judge('built song ' + r.id + ' (Song builder opens on ' + f.doc.song.level.start + ') [setting ' + setting + ']', r, setting, null, f.doc.song.level.start === 'power' ? 'power' : null);
          }
        } finally { vm.runInContext('delete window.__ccBuilt', ctx); }
      } catch (e) { flag('Songs open on: the built songs could not be checked — ' + e.message); }
      /* A console page (IS_TEACHER_MODE): caChordMode reads the console's own teacherClassConfig, and the Songs view's
         switch (teacherSongsChordHtml, lifted out of teacher.js and run) shows the setting, Full on a doc without it. */
      try {
        const T = appPage(ROOT, { search: '?teacher' });
        if (T.run('IS_TEACHER_MODE') !== true) flag('Songs open on: the console page did not start in teacher mode (sim-app-page opts.search)');
        const tsrc = siteSource('teacher.js', ROOT);
        const lift = nm => { const m = new RegExp('function\\s+' + nm + '\\s*\\(').exec(tsrc), b = jsFunctionBody(tsrc, nm); return m && b ? tsrc.slice(m.index, tsrc.indexOf('{', m.index)) + b : null; };
        const lifted = ['teacherActivityRenamed', 'teacherActivityTitle', 'teacherSongsChordHtml'].map(lift);
        if (lifted.some(x => !x)) flag('teacher.js: teacherSongsChordHtml / teacherActivityTitle not found — 1cc cannot run the Songs open on switch (renamed? update this check with it)');
        else {
          vm.runInContext(lifted.join('\n'), T.ctx);
          for (const [doc, want] of [[{}, 'full'], [{ chordDefault: 'full' }, 'full'], [{ chordDefault: 'power' }, 'power'], [{ chordDefault: 'junk' }, 'full']]) {
            T.run('globalThis.teacherClassConfig = ' + J(doc));
            const h = String(T.run('teacherSongsChordHtml(teacherClassConfig)'));
            const pressed = [...h.matchAll(/data-state="(full|power)" aria-pressed="true"/g)].map(m => m[1]);
            if (J(pressed) !== J([want])) flag('the console\'s Songs open on, config/class ' + J(doc) + ': pressed ' + J(pressed) + ', expected ' + J([want]));
            const named = [...h.matchAll(/(\d+) songs always open on power chords|One song always opens on power chords/g)];
            const nOwn = Object.keys(EXPECT.own).length;
            if (nOwn ? (named.length !== 1 || (named[0][1] ? +named[0][1] : 1) !== nOwn) : named.length !== 0) flag('the console\'s Songs open on note does not name the ' + Object.keys(EXPECT.own).length + ' songs that keep their own power chords');
            for (const r of probe(T.ctx, ABSENT, null, both)) { consoleOpens++; judge(r.id + ' [console, config/class ' + J(doc) + ']', r, want, null, EXPECT.own[r.id] || null); }
          }
        }
      } catch (e) { flag('Songs open on: the console page could not be checked — ' + e.message); }
    }
  }
  // The four switches must go through caTeacherRedraw: running it (below) proves
  // the helper, this proves they call it.
  for (const fn of ['caSetKeyMode', 'caSetRecordingMode', 'caSetChordMode', 'caSetBassMode']) {
    const sb = body(fn);
    if (sb === null) flag('app.js: ' + fn + '() not found — 1cc cannot read what its teacher-console redraw calls');
    else if (!/caTeacherRedraw\(id\)/.test(sb)) flag('app.js: ' + fn + '() must redraw the teacher console through caTeacherRedraw(id) — on Teacher view songs a switch would replace the projector card');
    else if (/renderTeacherActivityDetail\(id\)/.test(sb)) flag('app.js: ' + fn + '() still calls renderTeacherActivityDetail(id) directly — use caTeacherRedraw(id)');
    if (fn === 'caSetRecordingMode' && sb !== null && !/caCardViewsFollowRecording\(a\.recordingGroup\)/.test(sb)) flag('app.js: caSetRecordingMode() must call caCardViewsFollowRecording(a.recordingGroup) — a card view the new recording lacks would stay chosen (1er runs it)');
  }
  if (ctx) {
    let calls = null;
    try {
      calls = vm.runInContext('(function(){ const calls = []; const oldQ = document.querySelector; const marker = { removed: false, removeAttribute(n){ if (n === \'data-tvs\') this.removed = true; } };'
        + ' document.querySelector = s => s === \'[data-tvs]\' ? marker : oldQ.call(document, s);'
        + ' globalThis.teacherView = \'tsongs\'; globalThis.renderTeacherViewSongs = () => calls.push(\'tsongs:\' + marker.removed); globalThis.renderTeacherActivityDetail = id => calls.push(\'detail:\' + id);'
        + ' try { caTeacherRedraw(\'ca-40\'); globalThis.teacherView = \'activities\'; caTeacherRedraw(\'ca-26\'); }'
        + ' finally { document.querySelector = oldQ; delete globalThis.teacherView; delete globalThis.renderTeacherViewSongs; delete globalThis.renderTeacherActivityDetail; }'
        + ' return calls; })()', ctx);
    } catch (e) { flag('caTeacherRedraw threw ' + e.message); }
    if (calls && JSON.stringify(calls) !== JSON.stringify(['tsongs:true', 'detail:ca-26'])) flag('caTeacherRedraw: expected the Teacher view songs tab to restart (after dropping its data-tvs marker) and any other console page to open the activity detail, got ' + JSON.stringify(calls));
  }
  /* The console is where ca-40 lives (Teacher view songs and the activity detail page; it is teacher-only), so what the console reads
     has to follow the recording too: teacherActivityTitle is run for real (its two functions lifted out of teacher.js into the render
     context), and the two renderers must draw the caView copy (a `const a=raw` there shows Jimi's intro over a Neil card). */
  {
    let tsrc = '';
    try { tsrc = siteSource('teacher.js', ROOT); } catch { flag('teacher.js could not be read \u2014 1cc cannot check the console'); }
    if (tsrc) {
      for (const fn of ['renderTeacherViewSongs', 'renderTeacherActivityDetail']) {
        const tb = jsFunctionBody(tsrc, fn);
        if (tb === null || !/caView\(raw\)/.test(stripJsComments(tb))) flag('teacher.js: ' + fn + '() must draw caView(raw) \u2014 the console would show Jimi\'s title and intro over a Neil card');
      }
      const fnText = nm => { const m = new RegExp('function\\s+' + nm + '\\s*\\(').exec(tsrc), b = jsFunctionBody(tsrc, nm); return m && b ? tsrc.slice(m.index, tsrc.indexOf('{', m.index)) + b : null; };
      const lifted = ['teacherActivityRenamed', 'teacherActivityTitle'].map(fnText);
      if (ctx && lifted.some(f => !f)) flag('teacher.js: teacherActivityRenamed / teacherActivityTitle not found \u2014 1cc cannot run the console title (renamed? update this check with it)');
      else if (ctx) {
        const acts2 = vm.runInContext('window.CLASS_ACTIVITIES || []', ctx);
        for (const a of acts2.filter(x => x && x.recordingVersions)) {
          for (const r of [a.recording, ...Object.keys(a.recordingVersions)]) {
            const rvv = r === a.recording ? {} : a.recordingVersions[r];
            const want = has(rvv.title) ? rvv.title : a.title;
            let got;
            // In the card's own chords (Power on a card that opens on Full: 1cc reads Full above).
            const pin = a.chordVersions && a.chordVersions.full ? ' caChordModes[' + JSON.stringify(a.id) + '] = "power";' : '';
            try { got = vm.runInContext('(function(){ ' + lifted.join('\n') + pin + ' caRecordingModes[' + JSON.stringify(a.recordingGroup) + '] = ' + JSON.stringify(r) + '; try { return teacherActivityTitle(window.CLASS_ACTIVITIES.find(x => x.id === ' + JSON.stringify(a.id) + '), {}); } finally { delete caRecordingModes[' + JSON.stringify(a.recordingGroup) + ']; delete caChordModes[' + JSON.stringify(a.id) + ']; } })()', ctx); }
            catch (e) { flag(a.id + ' [' + r + ']: teacherActivityTitle threw ' + e.message); continue; }
            consoleReads++;
            if (got !== want) flag(a.id + ' [' + r + ']: the console title reads \'' + got + '\', expected \'' + want + '\' \u2014 a list row, the picker or the page head would name the wrong recording');
          }
        }
      }
    }
  }
  if (n !== EXPECT.cards) flag('1cc sees ' + n + ' card' + (n === 1 ? '' : 's') + ' with recording versions, expected ' + EXPECT.cards + ' (ca-26, ca-29, ca-40) \u2014 change the pin on purpose, or restore the card');
  if (Object.keys(groups).length !== EXPECT.groups) flag('1cc sees ' + Object.keys(groups).length + ' recording groups, expected ' + EXPECT.groups);
  const wantOpens = (EXPECT.follow.length + Object.keys(EXPECT.own).length) * 6;
  if (ctx && opens !== wantOpens) flag('1cc ran Songs open on ' + opens + ' times, expected ' + wantOpens + ' (each card with both chord versions: four settings and two picks)');
  if (bad === 0) ok(n + ' cards with recording versions, ' + rendered + ' renders (each recording + nothing stored) \u2014 right track, sections, switch and Guitar switch every time; the switch named "Recording" on ' + EXPECT.named.join(', ') + ' only (' + named + ' renders); ' + strumRenders + ' every-strum renders draw ' + strumNames + ' chord names (the Neil cards pinned at 128 each, every lap A5 x4 G5 x3 F5 x6 G5 x3); ' + readbacks + ' title / intro / directions read-backs in EN + ES; ' + consoleReads + ' console titles run through teacherActivityTitle; Songs open on: ' + openCards + ' cards with both chord versions, ' + opens + ' opens (setting absent / full / power / junk, a pick over each), ' + EXPECT.follow.length + ' follow the setting, Full by default, and ' + Object.keys(EXPECT.own).length + ' keep their own power chords (' + Object.keys(EXPECT.own).join(', ') + '); ' + builtOpens + ' built-song opens; ' + consoleOpens + ' console opens and the console switch pressed right on 4 docs');
}

/* 1cc, SONGS OPEN ON on a student page (review R1-2, 2026-12-12). ONE line in loadClassConfig (app/save.js) hands
   config/class.chordDefault to the cards (caSetClassChordStart); without it students stay on Full whatever the console
   says, and the console's own previews (teacherClassConfig) would never show it. RUN the real loadClassConfig in a page
   of its own, a made-up user and a stub database, one read after another as tab returns do: a doc that says Power opens
   ca-29 on Power; a failed read after it keeps Power (the last value); a doc without the field opens it on Full. */
async function checkSongsOpenOnLoad() {
  const J = JSON.stringify;
  let bad = 0;
  const flag = m => { err('1cc: ' + m); TALLY.problems++; bad++; };
  let P;
  try { P = appPage(ROOT); } catch (e) { flag('Songs open on: the app page did not load — ' + e.message); return; }
  P.run('currentUser = { uid: "made-up-uid", email: "made-up@example.test" }; ensureDb = async () => {};'
    + ' db = { collection: () => ({ doc: () => ({ get: async () => { if (globalThis.__ccDoc === "FAIL") throw new Error("offline (made up)"); return { exists: true, data: () => globalThis.__ccDoc }; } }) }) };');
  const READS = [[{ chordDefault: 'power' }, 'power', 'a doc that says Power'], ['FAIL', 'power', 'a failed read after Power'], [{}, 'full', 'a doc without the field']];
  for (const [doc, want, what] of READS) {
    P.ctx.__ccDoc = doc;
    try { await P.run('loadClassConfig()'); } catch (e) { flag('Songs open on: loadClassConfig threw on ' + what + ' — ' + e.message); continue; }
    const got = P.run('caChordMode(CLASS_ACTIVITIES.find(a => a.id === "ca-29"))');
    if (got !== want) flag('Songs open on: after loadClassConfig reads ' + what + ', ca-29 opens on ' + got + ' chords, expected ' + want + ' — app/save.js must hand config/class.chordDefault to caSetClassChordStart on every successful read');
  }
  if (!bad) ok('1cc: Songs open on, the real loadClassConfig (stub database): ' + READS.length + ' of ' + READS.length + ' reads open ca-29 right (' + READS.map(r => r[2] + ' -> ' + r[1]).join('; ') + ')');
  /* A PICK HOLDS ONLY UNDER THE SETTING IT WAS MADE UNDER (review R1-5, caChordMode), and A PRESS IS JUDGED BY THE CARD
     AS DRAWN (review R1-1, caSetChordMode). Each case a page of its own (opts.local: what this browser stored before,
     as on a reload), the setting brought by the real loadClassConfig, a press made by running the switch's own onclick
     from caChordSwitchHtml. ca-29 and ca-35 follow the setting (ca-35 kept its own Power until 2026-12-17). */
  const page = (local) => {
    const Q = appPage(ROOT, local ? { local: { caChordModes: local } } : {});
    Q.run('currentUser = { uid: "made-up-uid", email: "made-up@example.test" }; ensureDb = async () => {};'
      + ' db = { collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => globalThis.__ccDoc }) }) }) };');
    return Q;
  };
  const setting = async (Q, v) => { Q.ctx.__ccDoc = v === 'power' ? { chordDefault: 'power' } : {}; await Q.run('loadClassConfig()'); };
  const mode = (Q, id) => Q.run('caChordMode(CLASS_ACTIVITIES.find(a => a.id === ' + J(id) + '))');
  const unAttr = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const presses = (Q, id) => {
    const h = String(Q.run('caChordSwitchHtml(CLASS_ACTIVITIES.find(a => a.id === ' + J(id) + '))'));
    const on = {};
    for (const m of h.matchAll(/onclick="([^"]*)">([^<]*)</g)) on[/power/i.test(m[2]) ? 'power' : 'full'] = unAttr(m[1]);
    return on;
  };
  const stored = (Q, id) => { const v = JSON.parse(Q.ctx.localStorage.getItem('caChordModes') || '{}')[id]; return v === undefined ? 'nothing' : J(v); };
  let cases = 0;
  const expect = (what, got, want) => { cases++; if (got !== want) flag('Songs open on: ' + what + ' — got ' + got + ', expected ' + want); };
  try {
    let Q = page(J({ 'ca-29': 'full', 'ca-35': 'full' }));
    await setting(Q, 'full');
    expect('a pick stored before picks carried a setting (ca-29 Full), class on Full: ca-29 opens on', mode(Q, 'ca-29'), 'full');
    expect('the same old pick on ca-35 (Full), class on Full: ca-35 opens on', mode(Q, 'ca-35'), 'full');
    await setting(Q, 'power');
    expect('the old ca-29 Full pick counts as made under Full; the class flips to Power: ca-29 opens on', mode(Q, 'ca-29'), 'power');
    expect('the old ca-35 Full pick, the class flips to Power: ca-35 opens on (the class setting)', mode(Q, 'ca-35'), 'power');
    Q = page(null);
    await setting(Q, 'full');
    /* (Until 2026-12-17 ca-35 opened on its own Power and this pressed Full; every card now opens on the setting, so the
       pick pressed against the setting is Power.) */
    Q.run(presses(Q, 'ca-35').power);
    expect('class on Full, a press of Power on ca-35: stored', stored(Q, 'ca-35'), J({ mode: 'power', under: 'full' }));
    expect('class on Full, after the press: ca-35 opens on', mode(Q, 'ca-35'), 'power');
    await setting(Q, 'power');
    expect('a pick made under Full, the class flips to Power: ca-35 opens on (the setting; the pick waits)', mode(Q, 'ca-35'), 'power');
    await setting(Q, 'full');
    expect('the class flips back to Full: ca-35 opens on (the pick holds again)', mode(Q, 'ca-35'), 'power');
    Q = page(null);
    await setting(Q, 'power');
    Q.run(presses(Q, 'ca-29').full);
    expect('class on Power, a press of Full on ca-29: stored', stored(Q, 'ca-29'), J({ mode: 'full', under: 'power' }));
    await setting(Q, 'power');
    expect('a pick made under Power, another read of Power: ca-29 opens on', mode(Q, 'ca-29'), 'full');
    Q = page(Q.ctx.localStorage.getItem('caChordModes'));
    await setting(Q, 'power');
    expect('the same pick after a reload, class on Power: ca-29 opens on', mode(Q, 'ca-29'), 'full');
    /* R1-1: ca-29 drawn on Full, then a tab return brings Power while the card stays drawn (its redraw held). */
    for (const btn of ['power', 'full']) {
      Q = page(null);
      await setting(Q, 'full');
      const drawn = presses(Q, 'ca-29');
      await setting(Q, 'power');
      Q.run(drawn[btn]);
      expect('ca-29 drawn on Full, the class then set to Power, a press of the drawn card\'s ' + btn + ' button: stored', stored(Q, 'ca-29'), btn === 'power' ? J({ mode: 'power', under: 'power' }) : 'nothing');
    }
  } catch (e) { flag('Songs open on: the stored-pick cases threw — ' + e.message); }
  if (cases !== 13) flag('Songs open on: ' + cases + ' stored-pick cases ran, expected 13');
  else if (!bad) ok('1cc: Songs open on, stored picks: ' + cases + ' of 13 cases (an old pick reads as made under Full; a pick holds only under the setting it was made under, through a reload; a press on a card drawn before the setting changed is judged by the card as drawn)');
}

/* 1er. CARD VIEWS (Jonathan, 2026-11-17: "chords/tab switch"; app/cards-views.js). A practice card with
   `card.otherViews` shows the same song as chords, tab or the lyric sheet, with a switch, and the song keeps playing
   through a press. What can go wrong is quiet: a view whose sections do not line up with the card's (the highlight
   would jump to another place in the song on a press), a lyric view whose sheet does not match its notes (the dot on
   the wrong chords), a misspelt key the engine ignores, a default that is not the card's own view, a switch that
   loses its pressed button, or a press that saves to the student's progress. Checked here, by RUNNING the app's own
   code in the 0b context:
   - the shape: a map of tab / chords / lyrics, never the card's own view; each view only the keys that view uses
     (unknown keys refused); caption with caption_es; lyrics has sheet (a PDF in the repo) and sheetChords; not with
     keyVersions / bassNotes (caView would lay two things over one card; recordings: BOTH SWITCHES); chordVersions
     (the Full / Power switch) only beside a view list of lyrics alone (2026-12-07, ca-60: caView renames the chords,
     then lays the view over them, as a built song with a sheet does), and every rule below that locates the song or
     counts the sheet's chords runs in Full AND in Power;
   - a lyrics view read LOOSE (sheetRead 'loose', pcSheetAlign; a built song's, and a coded card's private sheet,
     'private:<id>'): no sheetChords, and no count, since the loose read aligns the sheet to the notes itself;
   - the sections: the card's own, section for section (label, fromBar, bars, reps), and every 16th of the song
     located (pcLocate) at the same section, lap and beat in every view as in the card's own;
   - a lyrics view: the app's pcSheetMap over that view's layout counts exactly sheetChords chord changes;
   - the render, EN and ES, student and console preview: nothing stored, each view stored, junk stored -> one
     switch, the views in order (Chords, Tab, Lyrics) with their i18n labels, ONE pressed button, and it is the view
     drawn (a sheet, a chord grid on beats, a tab on notes), with one section button per section; nothing stored
     opens on the lyrics view when the card has one, else on the card's own view (pinned: EXPECT), where caView()
     hands back the card itself, unchanged;
   - no card without the field draws a switch;
   - nothing is saved: app/cards-views.js (comments stripped) names no progress write, sessionStorage, Firestore or
     localStorage (since 2026-12-11 the choice lasts for the page only: every load opens on the lyrics view), and its
     press neither stops the song nor redraws the page (no stopCardAudio, pcStop, renderClassActivities). What a press
     does in a browser mid-song is tools/playalong-loop.mjs R17 and tools/smoke.mjs (click, reload, back to the default).
   - a power-chord card's Tab (tabOwn) is the card's own chords written as tab: no sections of its own, the card's
     notes, every one a chord shape, every fret drawn (Jonathan, 2026-11-18; it was the roots card's tab);
   - BOTH SWITCHES (Jonathan, 2026-11-18; ca-29, Watchtower): a card with the Jimi / Neil recording switch has views in
     each recording, its own: every rule above runs in each recording (the stored choice set), against that
     recording's sections; a version's card names its own otherViews; the two rows carry their names ("Recording",
     "Show the song as", EN + ES) and no other card does; a recording press keeps a view the new recording has, else
     the card's own (caCardViewsFollowRecording, run, and its call in caSetRecordingMode). One line at 1366x657 is
     measured in a browser (the W23 follow-up screenshots; tools/smoke.mjs checks the view switch is one line).
   - THE PARTS (Jonathan, 2026-12-12, Just Like Heaven ca-90): `advanced` and `lead` are views that are another guitar
     part, drawn as tab, allowed beside the Full / Power switch (with a lyrics view): every rule above runs on them;
     the render draws the "Part" row (Rhythm and each part) and, in Rhythm only, the "Show the song as" row, each named,
     ONE pressed part and, in Rhythm, ONE pressed view; data-part on the switch while a part shows (the CSS hides the
     Chords row then); and in Full AND Power each part plays its notes exactly as written (never renamed by caView).
   - THE CHORDS ROW (Jonathan, 2026-12-12; caChordSwitchHtml): on every card with the Full / Power switch, in every
     render below, the switch is ONE row of its own: the first switch on the card, its name first ("Chords", EN + ES,
     i18n ca.chordVersion), then the two buttons with one pressed; on a card with the recording switch too (ca-29)
     the Recording and "Show the song as" switches come right after it, side by side (adjacent: the CSS sibling rule
     puts the two on one line); on a card with parts (ca-90) the Part switch comes right after it (both children of
     .pc: the CSS that hides the Chords row while a part shows reads them as siblings), so the row names read
     "Chords", "Part" and, in Rhythm, "Show the song as". Each row measured one line at 1366x657, EN and ES, on every
     card with the row (2026-12-12, the follow-up screenshots). Since e5be2a31 (2026-12-11) the pair had sat unnamed on
     ca-29's Recording row and pushed "Show the song as" to a second line.
   Pinned: five cards, each Chords as its own view (ca-30 and ca-33 then Tab and Lyrics, ca-32 then Tab, ca-29 Tab and
   Lyrics on Jimi's recording and Tab on Neil's, ca-60 then Lyrics, with the Full / Power switch). */
function checkCardViews(ctx, i18nTable) {
  head('1er. Card views: one practice card as chords, tab or lyrics, with a switch');
  // tabOwn: the Tab view is the card's own power chords written as tab (Jonathan, 2026-11-18, W23 question 3): no sections of its own, every note a chord shape, every fret drawn.
  // rec: a card with the Jimi / Neil switch too (Jonathan, 2026-11-18, W23 question 1): each other recording's own views.
  const EXPECT = { 'ca-29': { own: 'chords', list: ['lyrics', 'chords', 'tab'], tabOwn: true, rec: { neil: { own: 'chords', list: ['chords', 'tab'], tabOwn: true } } },
    'ca-30': { own: 'chords', list: ['lyrics', 'chords', 'tab'], tabOwn: true }, 'ca-32': { own: 'chords', list: ['chords', 'tab'], tabOwn: true }, 'ca-33': { own: 'chords', list: ['lyrics', 'chords', 'tab'], tabOwn: true },
    'ca-60': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-62': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-77': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-79': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-88': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-90': { own: 'chords', list: ['advanced', 'lead', 'lyrics', 'chords'], parts: true }, 'ca-93': { own: 'tab', list: ['lead', 'tab'], parts: true }, 'ca-89': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-39': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-94': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-95': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-96': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-97': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-98': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-99': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-100': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-102': { own: 'chords', list: ['lyrics', 'chords'] }, 'ca-103': { own: 'chords', list: ['lyrics', 'chords'] } };   // 2026-12-16: ca-94, Middle of the Road, Jonathan's chart retyped as a PRIVATE lyric sheet read loose. 2026-12-11: ca-39, Ella, Jonathan's chart retyped as a PRIVATE lyric sheet read loose; every list starts with lyrics (Lyrics/Chords on the left)   // 2026-12-10: ca-89, Ain't No Sunshine, Jonathan's chart retyped as a PRIVATE lyric sheet read loose   // 2026-12-08: ca-88, I Was Made For Lovin' You, Jonathan's chart retyped as a PRIVATE lyric sheet read loose   // 2026-12-07: ca-62, Let It Be, Jonathan's chart as a PRIVATE lyric sheet read loose, opening on Full chords   // 2026-12-07: ca-79, Highway to Hell, Jonathan's chart retyped as text, a PRIVATE lyric sheet read loose   // 2026-12-07: ca-77, Stand By Me, Jonathan's chart as a PRIVATE lyric sheet read loose, with the Full / Power switch   // 2026-12-07: House of the Rising Sun, Jonathan's lyric sheet, with the Full / Power switch   // 2026-12-01: ca-54 (lyrics, chords, tab since 2026-11-24) is the lyric sheet only
  const PART_VIEWS = ['advanced', 'lead'];   // THE PARTS (app/cards-views.js CA_CARD_PART_VIEWS)
  const VIEW_KEYS = { advanced: ['directions', 'directions_es'], lead: ['directions', 'directions_es'], tab: ['counts'], chords: ['everyStrum', 'restWord'], lyrics: ['sheet', 'sheetChords', 'sheetColumns', 'sheetNamedAgain', 'sheetRead', 'directions', 'directions_es'] };   // directions: the Lyrics view says how to read the sheet (Jonathan, 2026-11-30)
  const COMMON = ['caption', 'caption_es', 'sections'];
  // The button names (Jonathan, 2026-12-11): Lyrics/Chords; the chord grid is the Tab, or the Chord tab beside a Tab of every strum.
  const LABEL = (list, v) => v === 'advanced' ? 'ca.viewAdvanced' : v === 'lead' ? 'ca.viewLead' : v === 'lyrics' ? 'ca.viewLyrics' : v === 'tab' ? 'ca.viewTab' : list.includes('tab') ? 'ca.viewChordTab' : 'ca.viewTab';
  let bad = 0, renders = 0, located = 0, swOff = 0, labelled = 0, follows = 0;
  const flag = m => { err('1er: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  /* THE CHORDS ROW in one render (header): the card's Full / Power switch is its own row, the first switch, its name
     first, two buttons, one pressed. Returns the html without that row. `where` null: read only. */
  let chordRows = 0;
  const chordsRow = (html, where) => {
    const m = /<div class="ca-chord-switch ca-chords-row"[^>]*>([\s\S]*?)<\/div>/.exec(html);
    if (!where) return { rest: m ? html.replace(m[0], '') : html };
    const has = run('caHasChordVersions(window.__eqCard)');
    if (!m) { if (has) flag(`${where}: no Chords row (ca-chords-row) on a card with the Full / Power switch`); return { rest: html }; }
    if (!has) flag(`${where}: a Chords row on a card without chordVersions`);
    chordRows++;
    const lang = run('getLang()'), name = i18nTable['ca.chordVersion'][lang];
    const first = html.search(/<div class="(?:ca-chord-switch|ca-view-switch)/);   // the part switch (ca-90) is a ca-view-switch alone
    if (first !== m.index) flag(`${where}: the Chords row is not the card's first switch row`);
    if (!new RegExp('^<span class="ca-switch-label"[^>]*>' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</span><button').test(m[1])) flag(`${where}: the Chords row does not start with its name "${name}" (i18n ca.chordVersion, ${lang})`);
    const btns = [...m[1].matchAll(/<button [^>]*aria-pressed="(true|false)"/g)].map(b => b[1]);
    if (btns.length !== 2 || btns.filter(b => b === 'true').length !== 1) flag(`${where}: the Chords row has ${btns.length} buttons (${btns.join(', ')}), want Full chords and Power chords with one pressed`);
    if ((html.match(/ca-chords-row/g) || []).length !== 1) flag(`${where}: ${(html.match(/ca-chords-row/g) || []).length} Chords rows, want 1`);
    return { rest: html.replace(m[0], '') };
  };
  for (const fn of ['caCardViewList', 'caCardViewMode', 'caCardViewCard', 'caViewSwitchHtml', 'caSetCardView', 'caView', 'caCardBodyHtml', 'pcLayout', 'pcLocate', 'pcSheetMap'])
    if (run('typeof ' + fn) !== 'function') { flag(fn + '() not found in the app script (renamed? update 1er)'); return; }
  const J = JSON.stringify;
  const acts = run('(window.CLASS_ACTIVITIES || []).filter(a => a && a.view === "card" && a.card)');
  const withViews = acts.filter(a => a.card.otherViews !== undefined);
  const ownOf = c => c.sheet ? 'lyrics' : c.chordGrid ? 'chords' : 'tab';
  const sig = s => J([s.label, s.fromBar, s.bars, s.reps === undefined ? 1 : s.reps]);
  for (const a of withViews) {
    const w0 = a.id, c0 = a.card;
    if (!c0.otherViews || typeof c0.otherViews !== 'object' || Array.isArray(c0.otherViews) || !Object.keys(c0.otherViews).length) { flag(`${w0}: card.otherViews must be a non-empty map of views (tab / chords / lyrics)`); continue; }
    if (c0.otherViews && c0.otherViews.lyrics && ownOf(c0) !== 'lyrics' && !(c0.otherViews.lyrics.directions && c0.otherViews.lyrics.directions_es))
      flag(`${w0}: its Lyrics view needs its own directions / directions_es, the line that says how to read the sheet (Jonathan, 2026-11-30)`);
    for (const f of ['keyVersions', 'bassNotes'])
      if (a[f]) flag(`${w0}: otherViews cannot go with ${f} — caView would lay two things over one card`);
    // The Full / Power switch goes with a lyric sheet only (2026-12-07): the sheet keeps its names, the notes are renamed one for one.
    /* A power-chord card with the Full chords switch (chordVersions.full, 2026-12-11) keeps every view it had: caView
       renames its notes, its recording's and its views' words through one map, and every rule below runs in Full AND
       in Power (the tab view is then the card's own chords as drawn, full shapes or power shapes). */
    const fullCard = !!(a.chordVersions && a.chordVersions.full && !a.chordVersions.power);
    if (a.chordVersions && !fullCard && J(Object.keys(c0.otherViews).filter(k => !PART_VIEWS.includes(k))) !== J(['lyrics'])) flag(`${w0}: otherViews ${J(Object.keys(c0.otherViews))} with chordVersions — beside the Full / Power switch a card may list only a lyrics view (and parts: THE PARTS)`);
    if (PART_VIEWS.some(k => k in c0.otherViews) && !(EXPECT[w0] && EXPECT[w0].parts)) flag(`${w0}: has a part view (${PART_VIEWS.filter(k => k in c0.otherViews).join(', ')}) but is not pinned with parts: true in 1er's EXPECT`);
    if (PART_VIEWS.some(k => k in c0.otherViews) && a.recordingVersions) flag(`${w0}: parts and recordings on one card — not built (THE PARTS)`);
    if (a.chordVersions && !fullCard && a.recordingVersions) flag(`${w0}: otherViews with chordVersions and recordingVersions — three switches over one card`);
    /* RECORDINGS (app/cards-views.js, 2026-11-18): each recording has its own views over its own sections. The card's
       otherViews are its own recording's; a version's card names its own (an empty map for none), never the card's
       inherited, or the card's views would be offered over another form. */
    const hosts = [[w0, c0, c0.otherViews]];
    if (a.recordingVersions) for (const [r, rv] of Object.entries(a.recordingVersions)) {
      const vc = rv && rv.card;
      if (!vc || !Object.prototype.hasOwnProperty.call(vc, 'otherViews') || !vc.otherViews || typeof vc.otherViews !== 'object' || Array.isArray(vc.otherViews)) { flag(`${w0} [${r}]: a card with views and recordings needs recordingVersions.${r}.card.otherViews, that recording's own views ({} for none)`); continue; }
      if (Object.keys(vc.otherViews).length) hosts.push([`${w0} [${r}]`, { ...c0, ...vc }, vc.otherViews]);
    }
    for (const [w, c, ov] of hosts) {
    const own = ownOf(c);
    for (const [nm, v] of Object.entries(ov)) {
      const vw = `${w} · otherViews.${nm}`;
      if (!VIEW_KEYS[nm]) { flag(`${vw}: not a view — a view is tab, chords, lyrics or a part (advanced, lead)`); continue; }
      if (PART_VIEWS.includes(nm) && !(v && Array.isArray(v.sections) && v.sections.every(x => x && Array.isArray(x.notes) && x.notes.length))) flag(`${vw}: a part has sections of its own, each with its notes`);
      if (PART_VIEWS.includes(nm) && v && !(v.directions && v.directions_es)) flag(`${vw}: a part needs its own directions / directions_es (how to play it)`);
      if (nm === own) { flag(`${vw}: is the card's own view (${own}) — list only the OTHER views`); continue; }
      if (!v || typeof v !== 'object') { flag(`${vw}: not an object`); continue; }
      // On a power-chord card with the Full chords switch (chordVersions.full) a view's words may have their _full twins.
      const fullK = a.chordVersions && a.chordVersions.full ? COMMON.concat(VIEW_KEYS[nm]).filter(k => /^(caption|directions|sheet|sheetColumns)(_es)?$/.test(k)).map(k => k.replace(/(_es)?$/, '_full$1')) : [];
      for (const k of Object.keys(v)) if (!COMMON.includes(k) && !VIEW_KEYS[nm].includes(k) && !fullK.includes(k)) flag(`${vw}: unknown key "${k}" — a ${nm} view takes ${COMMON.concat(VIEW_KEYS[nm]).join(', ')}`);
      if (('caption' in v) !== ('caption_es' in v)) flag(`${vw}: caption and caption_es go together`);
      if (nm === 'lyrics') {
        const loose = v.sheetRead === 'loose';
        if (v.sheetRead !== undefined && !loose) flag(`${vw}: sheetRead is ${J(v.sheetRead)} — it is 'loose' or left out`);
        const priv = loose && typeof v.sheet === 'string' && /^private:[a-z0-9-]+$/.test(v.sheet);
        if (!priv && (typeof v.sheet !== 'string' || !/^sheets\/[^/]+\.pdf$/i.test(v.sheet) || !existsSync(join(ROOT, v.sheet)))) flag(`${vw}: sheet "${v.sheet}" must be a PDF in sheets/ that is in the repo${loose ? ", or a private song file ('private:<id>')" : ''}`);
        if (loose && 'sheetChords' in v) flag(`${vw}: a loose read takes no sheetChords — it aligns the sheet to the notes itself`);
        if (!loose && !Number.isInteger(v.sheetChords)) flag(`${vw}: needs sheetChords (how many chord names the sheet has)`);
      }
      const secs = v.sections === undefined ? c.sections : v.sections;
      if (!Array.isArray(secs) || secs.length !== c.sections.length) { flag(`${vw}: ${Array.isArray(secs) ? secs.length : 'no'} sections, the card has ${c.sections.length} — a view has the card's sections, section for section`); continue; }
      secs.forEach((s, si) => { if (sig(s) !== sig(c.sections[si])) flag(`${vw}: section ${si + 1} is ${sig(s)}, the card's is ${sig(c.sections[si])} (label, fromBar, bars, reps) — a press would move the song to another place`); });
    }
    }
  }
  // The recordings a card is checked in: each of them on a card with recordings (the stored choice set in the 0b context), else the card as it is.
  const recsOf = a => a.recordingVersions ? [a.recording, ...Object.keys(a.recordingVersions)] : [null];
  const inRec = (a, r, fn) => {
    if (r === null) return fn();
    run(`caRecordingModes[${J(a.recordingGroup)}] = ${J(r)}`);
    try { return fn(); } finally { run(`delete caRecordingModes[${J(a.recordingGroup)}]`); }
  };
  const expOf = (a, r) => { const e = EXPECT[a.id]; return e && r !== null && r !== a.recording ? (e.rec && e.rec[r]) || { own: '?', list: [] } : e; };
  /* A power-chord card's Tab (tabOwn): the card's own chords as tab, so it cannot drift from them: the view gives no
     sections, the view as drawn plays the card's own notes, every one a chord shape (frets), and the tab draws every
     fret of every shape (renderTabSystem, one .tab-fret per string a chord sounds). */
  let tabFrets = 0;
  for (const a of withViews) for (const rec of recsOf(a)) for (const cm of (a.chordVersions && a.chordVersions.full ? ['full', 'power'] : [null])) {
    const exp = expOf(a, rec);
    if (!exp || !exp.tabOwn) continue;
    const at = a.id + (rec === null || rec === a.recording ? '' : ` [${rec}]`) + (cm === null ? '' : ` [${cm}]`);
    if (cm !== null) run(`caChordModes[${J(a.id)}] = ${J(cm)}`);
    try {
    const hostCard = rec === null || rec === a.recording ? a.card : { ...a.card, ...a.recordingVersions[rec].card };
    const ov = hostCard.otherViews && hostCard.otherViews.tab;
    if (!ov) { flag(`${at}: pinned with its power chords as Tab, but it has no Tab view`); continue; }
    if ('sections' in ov) flag(`${at} · otherViews.tab: has sections of its own — the Tab view is the card's own power chords written as tab, so it cannot drift from them`);
    ctx.__eqCard = a;
    try {
      const r = inRec(a, rec, () => run(`(() => { caCardViewModes[window.__eqCard.id] = 'tab'; try { const v = caView(window.__eqCard); const html = String(caCardBodyHtml(window.__eqCard));
        /* The card's own view in the same chord mode: its notes as caView draws them (the power chords, or their full shapes in Full). */
        const ownNotes = (() => { caCardViewModes[window.__eqCard.id] = caCardViewOwn(caCardViewHost(window.__eqCard)); try { return caView(window.__eqCard).card.sections.map(s => s.notes); } finally { caCardViewModes[window.__eqCard.id] = 'tab'; } })();
        const same = JSON.stringify(v.card.sections.map(s => s.notes)) === JSON.stringify(ownNotes);
        const notes = v.card.sections.flatMap(s => s.notes).filter(n => !n.rest);
        return { same, single: notes.filter(n => !Array.isArray(n.frets)).length, want: notes.reduce((x, n) => x + (Array.isArray(n.frets) ? n.frets.length : 1), 0),
          drawn: (html.match(/<span class="tab-fret">/g) || []).length, grid: v.card.chordGrid === true }; } finally { delete caCardViewModes[window.__eqCard.id]; } })()`));
      if (!r.same) flag(`${at} [tab]: the Tab view does not play the card's own notes — it must be the card's own chords as drawn, not another card's tab`);
      if (r.single) flag(`${at} [tab]: ${r.single} single notes in the Tab view — on a chord card every note is a chord shape`);
      if (r.grid) flag(`${at} [tab]: drawn as a chord grid, not a tab`);
      if (r.drawn !== r.want) flag(`${at} [tab]: the tab draws ${r.drawn} frets, the card's chords sound ${r.want} strings — every shape must be written out`);
      tabFrets += r.drawn;
    } catch (e) { flag(`${at} [tab]: rendering threw ${e.message}`); }
    } finally { if (cm !== null) run(`delete caChordModes[${J(a.id)}]`); }
  }
  /* THE PARTS: in Full AND Power each part plays its notes exactly as written (caView takes it from the card as
     written: a part named 'A' must never turn into the A5 shape). */
  let partsAsWritten = 0;
  for (const a of withViews.filter(x => EXPECT[x.id] && EXPECT[x.id].parts)) for (const cm of (a.chordVersions ? ['full', 'power'] : [null])) for (const nm of PART_VIEWS.filter(k => k in a.card.otherViews)) {
    ctx.__eqCard = a;
    if (cm !== null) run(`caChordModes[${J(a.id)}] = ${J(cm)}`);
    try {
      const same = run(`(() => { caCardViewModes[window.__eqCard.id] = ${J(nm)}; try { const v = caView(window.__eqCard); return v.card.chordGrid !== true && JSON.stringify(v.card.sections.map(s => s.notes)) === JSON.stringify(window.__eqCard.card.otherViews[${J(nm)}].sections.map(s => s.notes)); } finally { delete caCardViewModes[window.__eqCard.id]; } })()`);
      if (!same) flag(`${a.id} [${cm}] [${nm}]: the part does not play its notes as written (renamed by the chord switch, or drawn as a chord grid)`);
      partsAsWritten++;
    } catch (e) { flag(`${a.id} [${nm}]: rendering threw ${e.message}`); }
    finally { if (cm !== null) run(`delete caChordModes[${J(a.id)}]`); }
  }
  // Every 16th of the song, located in every view: same section, lap and beat as the card's own view (in each recording;
  // on a card with the Full / Power switch, in each chord mode: caChordModes set in the 0b context).
  let powerRuns = 0;
  for (const a of withViews) for (const rec of recsOf(a)) for (const cm of (a.chordVersions ? ['full', 'power'] : [null])) {
    const tag = a.id + (rec === null || rec === a.recording ? '' : ` [${rec}]`) + (cm === null ? '' : ` [${cm}]`);
    if (rec !== null) run(`caRecordingModes[${J(a.recordingGroup)}] = ${J(rec)}`);
    if (cm !== null) { run(`caChordModes[${J(a.id)}] = ${J(cm)}`); if (cm === 'power') powerRuns++; }
    try {
    ctx.__eqCard = a;
    let L0;
    try { L0 = run('(() => { delete caCardViewModes[window.__eqCard.id]; return pcLayout(caView(window.__eqCard)); })()'); } catch (e) { flag(`${tag}: pcLayout threw ${e.message}`); continue; }
    if (!L0) { flag(`${tag}: no layout`); continue; }
    for (const nm of run('caCardViewList(window.__eqCard)')) {
      let L1, info;
      try {
        L1 = run(`(() => { caCardViewModes[window.__eqCard.id] = ${J(nm)}; try { return pcLayout(caView(window.__eqCard)); } finally { delete caCardViewModes[window.__eqCard.id]; } })()`);
      } catch (e) { flag(`${tag} [${nm}]: pcLayout threw ${e.message}`); continue; }
      if (!L1) { flag(`${tag} [${nm}]: no layout`); continue; }
      if (L1.firstBar !== L0.firstBar || L1.totalBars !== L0.totalBars || L1.tr !== L0.tr) { flag(`${tag} [${nm}]: the window is bars ${L1.firstBar}+${L1.totalBars}, the card's own ${L0.firstBar}+${L0.totalBars} (or another track)`); continue; }
      const bpb = L0.tr.beatsPerBar, steps = Math.round(L0.totalBars * bpb * 4);
      ctx.__eqL0 = L0; ctx.__eqL1 = L1;
      const r = run(`(() => { const out = { n: 0, off: [] }; for (let k = 0; k < ${steps}; k++) { const b = k / ${bpb * 4} + 1e-7;
        const x = pcLocate(window.__eqL0, b), y = pcLocate(window.__eqL1, b); out.n++;
        /* the whole beat: a chord grid on a track counted in six (COUNT IN SIX) gives its cursor's step, three a beat */
        const wb = (L, q) => q && (L.sections[q.si].grid && L.sections[q.si].six ? Math.floor(q.beat / 3) : q.beat);
        const p = [x && x.si, x && x.rep, wb(window.__eqL0, x), y && y.si, y && y.rep, wb(window.__eqL1, y)];
        if (p[0] !== p[3] || p[1] !== p[4] || p[2] !== p[5]) out.off.push([b, p]); } return out; })()`);
      located += r.n;
      r.off.slice(0, 3).forEach(([b, p]) => flag(`${tag} [${nm}]: at ${b.toFixed(3)} bars into the song the card's own view is section ${p[0]} lap ${p[1]} beat ${p[2]}, this view section ${p[3]} lap ${p[4]} beat ${p[5]}`));
      if (r.off.length > 3) flag(`${tag} [${nm}]: ${r.off.length} of ${r.n} sixteenths land on another place in all`);
      if (r.n !== steps || !steps) flag(`${tag} [${nm}]: located ${r.n} sixteenths, want ${steps}`);
      if (nm === 'lyrics') {
        info = run(`(() => { caCardViewModes[window.__eqCard.id] = 'lyrics'; try { const v = caView(window.__eqCard); return { loose: v.card.sheetRead === 'loose', n: pcSheetMap(pcLayout(v)).count, want: v.card.sheetChords }; } finally { delete caCardViewModes[window.__eqCard.id]; } })()`);
        if (!info.loose && info.n !== info.want) flag(`${tag} [lyrics]: the view's notes make ${info.n} chord changes, sheetChords says ${info.want} — the dot would walk onto the wrong chords`);
      }
    }
    } finally { if (rec !== null) run(`delete caRecordingModes[${J(a.recordingGroup)}]`); if (cm !== null) run(`delete caChordModes[${J(a.id)}]`); }
  }
  const wantPower = withViews.filter(a => a.chordVersions).reduce((x, a) => x + recsOf(a).length, 0);
  if (powerRuns !== wantPower) flag(`${powerRuns} card recordings located in Power, ${wantPower} have the Full / Power switch and views`);
  // The render: every stored state, both languages, student and console preview.
  const saveLang = run('getLang()');
  try {
    for (const lang of ['en', 'es']) {
      run('setLang(' + J(lang) + ')');
      for (const a of acts) for (const rec of recsOf(a)) {
        ctx.__eqCard = a;
        if (rec !== null) run(`caRecordingModes[${J(a.recordingGroup)}] = ${J(rec)}`);
        try {
        const tag = a.id + (rec === null ? '' : ` [${rec}]`), mainRec = rec === null || rec === a.recording;
        const exp = expOf(a, rec);
        if (!exp) {
          const h = String(run('caCardBodyHtml(window.__eqCard)'));
          if (/ca-view-switch/.test(chordsRow(h, tag + ' (' + lang + ')').rest) || /ca-switch-label/.test(chordsRow(h, null).rest)) flag(`${tag} (${lang}): draws a Chords / Tab / Lyrics switch (or a row name other than its Chords row's), but it has no otherViews (or is not pinned in 1er's EXPECT)`);
          else swOff++;
          continue;
        }
        const list = run('caCardViewList(window.__eqCard)');
        if (J(list) !== J(exp.list)) flag(`${tag}: the switch offers ${J(list)}, pinned ${J(exp.list)}`);
        const hostOwn = ownOf(mainRec ? a.card : { ...a.card, ...a.recordingVersions[rec].card });
        if (hostOwn !== exp.own) flag(`${tag}: its own view is ${hostOwn}, pinned ${exp.own} — the default is the card's own view`);
        const allViews = [...new Set([exp, ...Object.values(EXPECT[a.id].rec || {})].flatMap(e => e.list))];
        for (const stored of [null, 'junk', ...allViews]) {
          // What a card opens on (Jonathan, 2026-11-30): its lyric sheet when it has one, else its own view.
          const opens = exp.list.includes('lyrics') ? 'lyrics' : exp.own;
          const shown = stored && exp.list.includes(stored) ? stored : opens;
          for (const preview of [false, true]) {
            const where = `${tag} [${stored === null ? 'nothing stored' : stored}] (${lang}${preview ? ', console' : ''})`;
            let html, same;
            try {
              html = String(run(`(() => { ${stored === null ? 'delete caCardViewModes[window.__eqCard.id]' : 'caCardViewModes[window.__eqCard.id] = ' + J(stored)}; try { return caCardBodyHtml(window.__eqCard${preview ? ', { preview: true }' : ''}); } finally { delete caCardViewModes[window.__eqCard.id]; } })()`));
              /* With nothing stored the card's own view is exactly today's card; a power-chord card that opens on Full
                 chords (chordVersions.full) is today's card with every power chord renamed: no power chord left, the same notes count. */
              const opensFull = !!(a.chordVersions && a.chordVersions.full);
              same = stored === null && mainRec && opens === exp.own ? (opensFull
                ? run('(() => { const v = caView(window.__eqCard), n = s => s.card.sections.flatMap(x => x.notes).filter(t => !t.rest); return v !== window.__eqCard && n(v).length === n(window.__eqCard).length && !n(v).some(t => /^[A-G][#b]?5$/.test(t.note)); })()')
                : run('caView(window.__eqCard) === window.__eqCard')) : true;
            } catch (e) { flag(`${where}: rendering threw ${e.message}`); continue; }
            /* The row names drawn (i18n, this language), in order: the Chords row's, then each row of a card with both
               switches (RECORDINGS) or with parts (THE PARTS); no other name on a card with the view switch alone. */
            const labs = [...html.matchAll(/<span class="ca-switch-label"[^>]*>([^<]*)</g)].map(m => m[1]);
            const partShown = exp.parts && PART_VIEWS.includes(shown);
            /* THE PARTS: the "Show the song as" row draws only in Rhythm, and only when Rhythm has two views or more (ca-93 has
               its tab alone: the Part row's Rhythm button is then the whole switch for it). */
            const viewRow = exp.parts && !partShown && exp.list.filter(n => !PART_VIEWS.includes(n)).length > 1;
            chordsRow(html, where);
            /* The Chords row's name first on every card with the Full / Power switch; then RECORDINGS: "Recording" and
               "Show the song as"; THE PARTS: "Part" always, "Show the song as" in Rhythm only. */
            const wantLabs = (run('caHasChordVersions(window.__eqCard)') ? [i18nTable['ca.chordVersion'][lang]] : []).concat(a.recordingVersions ? [i18nTable['ca.recordingVersion'][lang], i18nTable['ca.viewSwitch'][lang]] : exp.parts ? [i18nTable['ca.partSwitch'][lang], ...(viewRow ? [i18nTable['ca.viewSwitch'][lang]] : [])] : []);
            /* ca-29: Recording and "Show the song as" side by side right under the Chords row (one line: the CSS sibling rule). */
            if (a.recordingVersions && !/<\/div><div class="ca-chord-switch ca-key-switch ca-rec-switch"[\s\S]*?<\/button><\/div><div class="ca-chord-switch ca-view-switch"/.test(html)) flag(`${where}: the Recording switch is not right after the Chords row with "Show the song as" right after it — the two would not share one line`);
            /* ca-90: the Part switch right after the Chords row, both children of .pc (the CSS hides the Chords row by that while a part shows). */
            if (exp.parts && a.chordVersions && !/^<div class="pc"[^>]*><div class="ca-chord-switch ca-chords-row"[^>]*>(?:(?!<\/?div)[\s\S])*<\/div><div class="ca-view-switch ca-part-switch"/.test(html)) flag(`${where}: the Part switch is not right after the Chords row, both children of the card — the CSS would not hide the Chords row while a part shows`);

            if (J(labs) !== J(wantLabs)) flag(`${where}: the switch rows are named ${J(labs)}, want ${J(wantLabs)}`);
            labelled += labs.length;
            renders++;
            if (!same) flag(`${where}: caView() does not hand back the card itself with nothing stored — the card's own view must be exactly today's (on a card that opens on Full chords: today's card with every power chord renamed)`);
            const sws = exp.parts ? html.match(/<div class="ca-view-switch ca-part-switch"[^>]*>(?:<div class="ca-part-row"[\s\S]*?<\/div>)+<\/div>/g) || [] : html.match(/<div class="ca-chord-switch ca-view-switch"[\s\S]*?<\/div>/g) || [];
            if (sws.length !== 1 || (exp.parts && (html.match(/class="ca-view-switch/g) || []).length !== 1)) { flag(`${where}: ${sws.length} view switches, want 1`); continue; }
            const btns = [...sws[0].matchAll(/<button [^>]*aria-pressed="(true|false)"[^>]*data-view="([a-z]+)"[^>]*>([^<]*)</g)];
            const wantBtns = exp.parts ? exp.list.filter(n => PART_VIEWS.includes(n)).concat(viewRow ? exp.list.filter(n => !PART_VIEWS.includes(n)) : []) : exp.list;
            if (J(btns.map(m => m[2])) !== J(wantBtns)) flag(`${where}: the switch's buttons are ${J(btns.map(m => m[2]))}, want ${J(wantBtns)}`);
            btns.forEach(m => { const k = LABEL(exp.list, m[2]), want = i18nTable[k] && i18nTable[k][lang]; if (m[3] !== want) flag(`${where}: the ${m[2]} button reads "${m[3]}", want "${want}" (i18n ${k})`); });
            const pressed = btns.filter(m => m[1] === 'true').map(m => m[2]);
            if (J(pressed) !== J(exp.parts && !partShown && !viewRow ? [] : [shown])) flag(`${where}: pressed ${J(pressed)}, want ${J([shown])}`);
            if (exp.parts) {
              // The Rhythm button: first in the Part row, pressed exactly when no part shows; data-part on the switch exactly when one does.
              const rb = /<button [^>]*aria-pressed="(true|false)"[^>]*data-part="rhythm"[^>]*>([^<]*)</.exec(sws[0]);
              if (!rb) flag(`${where}: no Rhythm button in the Part row`);
              else {
                if ((rb[1] === 'true') === partShown) flag(`${where}: the Rhythm button is ${rb[1] === 'true' ? '' : 'not '}pressed with ${shown} shown`);
                if (rb[2] !== i18nTable['ca.viewRhythm'][lang]) flag(`${where}: the Rhythm button reads "${rb[2]}", want "${i18nTable['ca.viewRhythm'][lang]}"`);
              }
              const dp = /^<div class="ca-view-switch ca-part-switch"(?: data-part="([a-z]+)")?>/.exec(sws[0]);
              if (!dp || (dp[1] || '') !== (partShown ? shown : '')) flag(`${where}: the switch's data-part is ${J(dp && dp[1])}, want ${J(partShown ? shown : null)} (the CSS hides Full / Power by it)`);
            }
            const isSheet = /<div class="pc-sheet"/.test(html), isTab = /<div class="tab pc-tab/.test(html);
            const beats = /data-beat="/.test(html), seqs = /data-seq="/.test(html);
            const drew = isSheet && !isTab ? 'lyrics' : isTab && !isSheet && beats ? 'chords' : isTab && !isSheet && seqs && !beats ? 'tab' : 'something else';
            if (drew !== (PART_VIEWS.includes(shown) ? 'tab' : shown)) flag(`${where}: draws ${drew}, want ${shown}`);
            const nSecs = (mainRec ? a.card : a.recordingVersions[rec].card).sections.length;
            // A rounds card (ca-54) has one button per round where the others have one per section (1fc).
            const nRounds = mainRec && Array.isArray(a.card.rounds) && a.card.rounds.length > 1 ? a.card.rounds.length : 0;   // ONE round: no buttons at all
            if (mainRec && Array.isArray(a.card.rounds) && a.card.rounds.length === 1) { if (/class="pc-sec/.test(html)) flag(`${where}: a one-round card draws section buttons`); continue; }
            const chips = nRounds ? (html.match(/class="pc-sec pc-round"[^>]*data-round="\d+"|class="pc-sec pc-round" data-round="\d+"/g) || []).length : (html.match(/class="pc-sec[ "][^>]*data-sec="\d+"/g) || []).length;
            if (chips !== (nRounds || nSecs)) flag(`${where}: ${chips} ${nRounds ? 'round' : 'section'} buttons, the card has ${nRounds || nSecs}`);
          }
        }
        } finally { if (rec !== null) run(`delete caRecordingModes[${J(a.recordingGroup)}]`); }
      }
    }
  } finally { run('setLang(' + J(saveLang) + ')'); delete ctx.__eqCard; delete ctx.__eqL0; delete ctx.__eqL1; }
  /* A recording press keeps the stored view where the new recording has it, else the card's own
     (caCardViewsFollowRecording, run here for every recording x every view stored; caSetRecordingMode must call it
     once the new recording is stored, before the redraw). */
  for (const a of withViews.filter(x => x.recordingVersions)) {
    ctx.__eqCard = a;
    const exps = recsOf(a).map(r => [r, expOf(a, r)]);
    for (const [r, e] of exps) for (const stored of [...new Set(exps.flatMap(([, x]) => x.list))]) {
      let got;
      try { got = inRec(a, r, () => run(`(() => { caCardViewModes[window.__eqCard.id] = ${J(stored)}; try { caCardViewsFollowRecording(window.__eqCard.recordingGroup); return Object.prototype.hasOwnProperty.call(caCardViewModes, window.__eqCard.id) ? caCardViewModes[window.__eqCard.id] : null; } finally { delete caCardViewModes[window.__eqCard.id]; } })()`)); }
      catch (e2) { flag(`${a.id}: caCardViewsFollowRecording threw ${e2.message}`); continue; }
      follows++;
      const want = e.list.includes(stored) ? stored : null;
      if (got !== want) flag(`${a.id}: ${stored} stored, then the recording switched to ${r}: the stored view is ${got === null ? 'gone' : got}, want ${want === null ? 'gone (the card\'s own, ' + e.own + ')' : want}`);
    }
  }
  {
    const rs = jsFunctionBody(siteSource('app.js', ROOT), 'caSetRecordingMode'), rsb = rs === null ? '' : stripJsComments(rs);
    const iSet = rsb.indexOf('caRecordingModes[a.recordingGroup] = r'), iFol = rsb.indexOf('caCardViewsFollowRecording(a.recordingGroup)'), iStop = rsb.indexOf('stopCardAudio(');
    if (!(iSet >= 0 && iFol > iSet && iStop > iFol)) flag('app/activities.js: caSetRecordingMode() must call caCardViewsFollowRecording(a.recordingGroup) after storing the new recording and before the redraw — a view the new recording lacks would stay stored');
  }
  for (const id of Object.keys(EXPECT)) if (!withViews.some(a => a.id === id)) flag(`${id} is pinned with views but has no card.otherViews — restore it, or change the pin on purpose`);
  if (withViews.length !== Object.keys(EXPECT).length) flag(`${withViews.length} cards have otherViews, ${Object.keys(EXPECT).length} pinned (${Object.keys(EXPECT).join(', ')}) — pin a new one in EXPECT`);
  // Nothing saved, the song not stopped, the page not redrawn.
  let vsrc = '';
  try { vsrc = stripJsComments(readFileSync(join(ROOT, 'app/cards-views.js'), 'utf8')); } catch (e) { flag('app/cards-views.js unreadable: ' + e.message); }
  const store = vsrc.match(/\b(flushSave|saveProgress|scheduleSave|progress\/|caSteps|onCaStepChange|sessionStorage|firestore|firebase|db\.collection|setDoc|updateDoc)\b/g);
  if (store) flag(`app/cards-views.js names a save or another store (${[...new Set(store)].join(', ')}): the choice is a localStorage convenience only`);
  // THE CHOICE (Jonathan, 2026-12-11: Lyrics/Chords "automatically selected"): kept for the page only, never in localStorage.
  if (/\blocalStorage\b/.test(vsrc)) flag('app/cards-views.js touches localStorage — the view choice is kept for the page only, so every load opens on the view the card opens on (Jonathan, 2026-12-11)');
  const press = jsFunctionBody(vsrc, 'caSetCardView'), swap = jsFunctionBody(vsrc, 'caCardViewSwap');
  if (press === null || swap === null) flag('app/cards-views.js: caSetCardView() / caCardViewSwap() not found');
  else if (/\b(stopCardAudio|pcStop|pcStart|renderClassActivities|caTeacherRedraw|stopAllDemoAudio)\s*\(/.test(press + swap)) flag('app/cards-views.js: a view press stops the song or redraws the page — it swaps the view in place, the song keeps playing');
  const cb = jsFunctionBody(siteSource('app.js', ROOT), 'caCardBodyHtml');
  if (cb === null || !/caViewSwitchHtml\(a\)/.test(stripJsComments(cb))) flag('app/cards.js: caCardBodyHtml() must draw caViewSwitchHtml(a) — the card would have no switch');
  if (cb !== null && !/typeof caViewSwitchHtml === 'function' \? caViewSwitchHtml\(a\)/.test(stripJsComments(cb))) flag("app/cards.js: the caViewSwitchHtml(a) call must stay behind typeof — a page with the new cards.js and no app/cards-views.js would draw no practice card (W23 R1-1)");
  /* The lyric sheet is app/cards-sheet.js, a later part (W24, 2026-11-18). A page with the new cards.js and no
     cards-sheet.js must still draw every card and Stop every song (W24 review R1-1): each `sheet` flag taken from a
     card is false without pcSheetHtml, and pcStop's pcSheetStopped stays behind typeof. RUN, not read (W24 R2-1):
     the app parts load in a vm WITHOUT cards-sheet.js (timers fire at once), every card is drawn in every view it
     offers, every view switch is pressed, and pcStop runs on a playing card. The two `st.sheet` flags (pcStart, the
     view swap) need a playing card the vm cannot make, so they stay pinned by text. */
  {
    let P = null;
    try { P = appPage(ROOT, { without: ['app/cards-sheet.js'] }); } catch (e) { flag(`the app parts do not load without app/cards-sheet.js: ${e.message} (W24 R1-1)`); }
    if (P) {
      P.ctx.setTimeout = fn => { fn(); return 0; };
      const r = P.run(`(() => {
        const out = { cards: 0, renders: 0, presses: 0, fails: [] };
        if (typeof pcSheetHtml !== 'undefined') out.fails.push('pcSheetHtml is defined: cards-sheet.js was not left out');
        for (const a of (window.CLASS_ACTIVITIES || []).filter(x => x.card)) {
          out.cards++;
          const views = typeof caCardViewList === 'function' ? caCardViewList(a) : [];
          for (const v of (views.length ? views : [null])) {
            try { if (v) caSetCardView(a.id, v, null); out.presses += v ? 1 : 0; caCardBodyHtml(a); out.renders++; }
            catch (e) { out.fails.push(a.id + (v ? ' (' + v + ')' : '') + ': ' + e.message); }
          }
        }
        let synced = false; const o = pcSyncBarStop; pcSyncBarStop = () => { synced = true; };
        const stubRoot = { isConnected: true, dataset: { playing: '1', unfold: '1' }, querySelector(){ return null; }, querySelectorAll(){ return []; } };   // WHILE THE SONG PLAYS: a playing card is folded (data-playing)
        pcState = { timers: [], clicks: [], audio: { pause(){}, src: '' }, root: stubRoot };
        try { pcStop(); if (!synced) out.fails.push('pcStop did not reach pcSyncBarStop'); } catch (e) { out.fails.push('pcStop: ' + e.message); }
        if ('playing' in stubRoot.dataset) out.fails.push('pcStop left the card folded (data-playing is still set: WHILE THE SONG PLAYS, styles.css)');
        // Show controls (a262e69e) starts closed on the next play: Stop clears data-unfold (pcMoreSet(root, false)).
        if ('unfold' in stubRoot.dataset) out.fails.push('pcStop left Show controls open (data-unfold is still set): the next Play would start unfolded');
        pcSyncBarStop = o;
        return out;
      })()`);
      if (r.fails.length) flag(`a page without app/cards-sheet.js breaks at ${r.fails.length} of ${r.renders + r.fails.length} renders/presses + Stop: ${r.fails.slice(0, 3).join('; ')} (W24 R1-1)`);
      else ok(`1er: without app/cards-sheet.js, ${r.cards} cards draw in every view (${r.renders} renders, ${r.presses} switch presses) and Stop runs (W24 R1-1)`);
    }
    for (const f of ['app/cards.js', 'app/cards-views.js']) {
      const s = stripJsComments(readFileSync(join(ROOT, f), 'utf8'));
      const bare = [...s.matchAll(/\bst\.sheet\s*=\s*([^;\n]*)|\bsheet:\s*([^,\n]*)/g)].map(m => m[1] ?? m[2]).filter(v => /\bcard\b/.test(v) && !/typeof\s+pcSheetHtml\s*===?\s*(['"])function\1/.test(v));
      if (bare.length) flag(`${f}: ${bare.length} st.sheet flag(s) taken from a card without typeof pcSheetHtml: ${bare.join(' | ')} (W24 R1-1)`);
    }
  }
  if (!bad) ok(`1er: ${withViews.length} card${withViews.length === 1 ? "" : "s"} with views (${withViews.map(a => a.id + ': ' + EXPECT[a.id].list.join(' / ') + Object.entries(EXPECT[a.id].rec || {}).map(([r, e]) => ', ' + r + ' ' + e.list.join(' / ')).join('')).join('; ')}), shape and sections line up in each recording; Tab on the power-chord cards is the card's own chords as tab (${tabFrets} frets drawn); ${labelled} switch-row names (Chords, Recording, Part, Show the song as); ${partsAsWritten} part renders play their notes as written (Full and Power); ${follows} recording presses keep a view the new recording has, else the card's own; ${located} sixteenths located at the same section, lap and beat in every view; ${renders} renders (nothing / junk / each view stored, EN + ES, student + console): one switch, one pressed button, the view drawn, default the card's own; ${swOff} renders of the other cards draw no view switch; ${chordRows} renders draw the Chords row (its own row, first, named, one of two pressed; on ca-29 Recording and "Show the song as" side by side under it; on ca-90 the Part switch right under it); nothing saved, the song not stopped`);
}


/* 1bf2. LYRIC-SHEET CARDS (card.sheet — first ca-38, Jonathan 2026-10-19; since 2026-12-13 ca-54 alone: the
   Watchtower, "the cure" and Sweet Child sheets are Lyrics VIEWS of ca-29, ca-30 and ca-33, whose chord count 1er
   holds). The card draws a chord sheet PDF and walks a dot over its chord names in reading order: name n is the
   card's n-th chord CHANGE. If the card's notes change (ca-54 shares ca-33's sections, so a ca-33 edit counts) the
   dot walks onto the wrong chords with nothing to say so but the console preview. Checked here, without opening the
   PDF (the preview compares the PDF itself; 1ev reads the coded PDFs through pdf.js in Node):
   - the PDF exists under sheets/ and pdf.js is vendored where app.js loads it;
   - `sheetChords` is set and equals the chord changes the notes make;
   - `sheetColumns` is 1 or left out (ca-54's sheet is one column);
   - `sheetNamedAgain` names real sections that start on a still-ringing chord;
   - the renderer is wired: caCardBodyHtml() builds pcSheetHtml(), pcFrame()
     feeds pcSheetStrip(), pcStop() calls pcSheetStopped(). */
function checkSheetCards() {
  head('1bf2. Lyric-sheet practice cards');
  let bad = 0, n = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  for (const a of activities) {
    if (!a || !a.card || !a.card.sheet) continue;
    n++;
    const c = a.card, w = a.id;
    if (a.view !== 'card') flag(`${w}: card.sheet only renders on a view:'card' activity`);
    if (typeof c.sheet !== 'string' || !/^sheets\/[^/]+\.pdf$/i.test(c.sheet)) { flag(`${w}: card.sheet "${c.sheet}" should be a PDF in sheets/ (sheets/<name>.pdf)`); continue; }
    if (!existsSync(join(ROOT, c.sheet))) flag(`${w}: ${c.sheet} is not in the repo — the card would say the sheet did not load`);
    // sheetColumns (2026-11-03, ca-44): 1 = one column of chords over lyrics; left out = two columns. Any other value would read as two.
    if (c.sheetColumns !== undefined && c.sheetColumns !== 1) flag(`${w}: card.sheetColumns is ${JSON.stringify(c.sheetColumns)} — it is 1 (a one-column sheet) or left out (two columns)`);
    /* sheetNamedAgain (2026-11-03, ca-45): English section labels where the
       sheet names the first chord of EVERY lap, even when it is still
       ringing — the dot steps onto that name. Each must be a section of this
       card with at least one lap that starts on the chord still ringing
       (else the entry does nothing). */
    const again = c.sheetNamedAgain === undefined ? [] : c.sheetNamedAgain;
    if (!Array.isArray(again) || again.some(l => typeof l !== 'string')) flag(`${w}: card.sheetNamedAgain should be a list of section labels`);
    const secs = Array.isArray(c.sections) ? c.sections : [];
    if (Array.isArray(again)) for (const l of again) if (!secs.some(s => s && s.label === l)) flag(`${w}: card.sheetNamedAgain names "${l}", which is not a section of this card`);
    let changes = 0, prev = null;
    for (const s of secs) {
      const reps = Number.isInteger(s && s.reps) ? s.reps : 1;
      const named = Array.isArray(again) && again.includes(s.label);
      const first = (s.notes || [])[0];
      let ringing = 0;
      for (let r = 0; r < reps; r++) (s.notes || []).forEach((nt, ni) => {
        if (named && ni === 0 && first && !first.rest && nt.note === prev) ringing++;
        if (!nt.rest && (nt.note !== prev || (named && ni === 0))) { changes++; prev = nt.note; }
      });
      if (named && ringing === 0) flag(`${w}: card.sheetNamedAgain names "${s.label}", but no lap of it starts on the chord still ringing — every lap is a change already`);
    }
    if (!Number.isInteger(c.sheetChords)) flag(`${w}: card.sheetChords should say how many chord names the sheet has (the notes make ${changes} chord changes)`);
    else if (c.sheetChords !== changes) flag(`${w}: the notes make ${changes} chord changes but card.sheetChords is ${c.sheetChords} — the dot would walk onto the wrong chords. Fix the notes, or the sheet and this number`);
  }
  for (const f of ['vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js']) {
    if (n && !existsSync(join(ROOT, f))) flag(`${f} is missing — no chord sheet can draw`);
  }
  let appSrc = '';
  try { appSrc = siteSource('app.js', ROOT); } catch { flag('app.js unreadable — 1bf2 cannot check the renderer'); return; }
  const body = fn => { const b = jsFunctionBody(appSrc, fn); return b === null ? null : stripJsComments(b); };
  const pins = [['caCardBodyHtml', /pcSheetHtml\(/, 'build the sheet (pcSheetHtml)'], ['pcFrame', /pcSheetStrip\(/, 'feed "This bar" (pcSheetStrip)'], ['pcPaint', /pcSheetPaint\(/, 'move the dot (pcSheetPaint)'], ['pcStop', /pcSheetStopped\(/, 'reset the sheet (pcSheetStopped)']];
  for (const [fn, re, what] of pins) {
    const b = body(fn);
    if (b === null || !re.test(b)) flag(`app.js: ${fn}() must ${what} — a lyric-sheet card would not work`);
  }
  if (n === 0) { flag('1bf2 found no lyric-sheet card — it cannot see what it is supposed to guard'); return; }
  if (bad === 0) ok(`${n} lyric-sheet card${n === 1 ? '' : 's'} — sheet in the repo, chord count matches the notes, pdf.js vendored, renderer wired`);
}

/* 1bv. CHORD-GRID PRACTICE CARDS (card.chordGrid — Jonathan, 2026-10-26).
   The record's strumming is not consistent through a song, so a chord card's
   TAB shows each chord ONCE, where it really starts (a beat or a "+"), four
   bars to a row, and the cursor moves on the BEATS only. It is display only —
   no `notes` array changed — so what can go wrong is quiet: a card opted in
   that is really a riff (ca-31's triplets), a chord that starts between two
   eighths, a lyric line that loses its row, a "+" column that gets a
   data-beat (the cursor would land on it), or a repaint keyed on the note
   again (the cursor would step on a "+"). Checked by RENDERING and EXECUTING
   the real app.js in the 0b context, not by finding the calls:
   - the opted-in cards are exactly the eleven below (ca-31 and every
     single-note card stay out); every section of one that is not
     `chordGrid:false` holds only chords (`frets`) and rests, and every
     chord (and rest) starts on the eighth grid;
   - every lyric line (`rowLabels`) of such a section starts on a bar line,
     so pcGridRows keeps its label;
   - ca-29 renders exactly one chord-name button per STRUM (98 for its
     7 sections), data-beat sits on every BEAT column and never on a "+"
     (even columns only, counting up beat by beat, never on a faint "+"
     count cell), and an all-grid card draws no Counts switch;
   - a single-note card (ca-10) renders with no data-beat at all;
   - pcLocate + pcLocKey: on ca-29 the repaint key is the same at a beat and
     at the "+" after it, and steps once per beat; on ca-10 it still steps
     per note. */
const CHORD_GRID_BASS_CARDS = ['ca-35'];   // practice cards with an alternating-bass switch (bassNotes) — see BASS NOTES in 1bv
const CHORD_GRID_BASS_START = { 'ca-35': 'on' };   // how each opens (Jonathan, 2026-10-27: start on Alternating bass) — a decision, not a default
const CHORD_GRID_BASS_MARKS = 160;          // bass notes drawn, every bass card x chord view, bass on — see BASS NOTES in 1bv
const CHORD_GRID_HELD_LABELS = 256;   // 2026-12-25: +6, ca-102 (Wayfaring Stranger), whose rows open on a held chord 6 time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). 2026-12-17: +2, ca-100 (Iris), whose rows open on a held chord 2 time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). 2026-12-17: +2, ca-99 (Let's Go), whose rows open on a held chord 2 time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). 2026-12-17: +11, ca-97 (Francés Limón), whose rows open on a held chord 11 time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). 2026-12-17: +30, ca-95 (Everlong), whose rows open on a held chord 30 time(s), counted in each chord view it draws (tools/song-build/held-rows.mjs). 2026-12-16: +9, ca-94 (Middle of the Road), whose E rings across a row start in each chorus-riff tag. 2026-12-12: +2, ca-90 (Just Like Heaven), whose last D holds two bars over a row start. 2026-12-11: +2, the power-chord whole-song cards (ca-29 to ca-33) now draw in Full AND Power (chordVersions.full), so their held rows are counted in both views. 2026-12-10: +2, ca-89 (Ain't No Sunshine), whose long Am chords run over row starts. 2026-12-08: +6, ca-88 (I Was Made For Lovin' You), whose long Em and Am chords run over row starts. 2026-12-07: +12, ca-60 (House of the Rising Sun, the whole song from Jonathan's chart), whose six verses start on E and hold E for two bars across a row line, so the third row of each opens on (E), in both views. 2026-12-03: +22, ca-79 (Highway to Hell), whose riff and held chords open rows on a held label, in both views. 2026-12-03: +20, ca-78 (Bad Moon Rising), whose verse lines end and begin on D, so every row after the first of each verse opens on a held (D), in both views. 2026-12-03: +8, ca-77 (Stand By Me), whose four 16-bar sections hold G across their two laps of the loop, so the third row opens on (G), in both views. 92 -> 122 (2026-12-03): ca-76 (Cielito Lindo), whose verse holds G for six bars and D7 for eight and whose chorus holds G and D7 four bars each, so its rows open mid-chord.  54 -> 92 (2026-12-01): the four new cards ca-59..ca-62, mostly "De Colores" (ca-61), whose verse holds D for six bars and A for eight, so its rows open mid-chord.  rows (both views) that open on a held "(Chord)" — see the column-0 check below
function checkChordGridCards(ctx) {
  head('1bv. Chord-grid practice cards');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1bv cannot run — the 0b render context is unavailable'); return; }
  const acts = vm.runInContext('window.CLASS_ACTIVITIES || []', ctx);
  const fn = name => vm.runInContext(`typeof ${name} === "function" ? ${name} : null`, ctx);
  const [pcChordGrid, pcGridRows, pcLayout, pcLocate, pcLocKey, caCardBodyHtml] = ['pcChordGrid', 'pcGridRows', 'pcLayout', 'pcLocate', 'pcLocKey', 'caCardBodyHtml'].map(fn);
  if (![pcChordGrid, pcGridRows, pcLayout, pcLocate, pcLocKey, caCardBodyHtml].every(Boolean)) { flag('app.js: pcChordGrid / pcGridRows / pcLayout / pcLocate / pcLocKey / caCardBodyHtml is gone — the chord grid has no renderer'); return; }
  const optedIn = acts.filter(a => a && a.card && a.card.chordGrid).map(a => a.id);
  if ([...optedIn].sort().join() !== [...CHORD_GRID_CARDS].sort().join()) flag(`the cards with card.chordGrid are [${optedIn.join(', ')}], expected [${CHORD_GRID_CARDS.join(', ')}] — turning a card on or off is a decision (the work order's table); update CHORD_GRID_CARDS in the same edit`);
  let sections = 0, events = 0, labelled = 0;
  for (const a of acts.filter(x => x && x.card && x.card.chordGrid)) {
    const L = pcLayout(a);
    L.sections.forEach((S, si) => {
      const w = `${a.id} · ${S.s.label}`, bpb = S.bpb;   // the section's own meter (METER CHANGES, app/cards.js)
      if (!S.grid) { if (S.s.chordGrid !== false) flag(`${w}: not drawn as a grid, though card.chordGrid is on and the section does not opt out`); return; }
      sections++;
      S.notes.forEach((n, ni) => { if (!n.rest && !Array.isArray(n.frets)) flag(`${w}: note ${ni + 1} is a single note — a chord-grid section holds only chords and rests (put chordGrid:false on this section)`); });
      /* The fold, worked out independently: one event per run of the same chord
         name or of rests, beats adding up, and every event carrying its bar
         (the lyric sheet's "This bar" strip reads it). */
      const evs = pcChordGrid(S.notes, bpb);
      let runs = 0, prevKey = null, total = 0;
      S.notes.forEach(n => { const k = n.rest ? '\u0000rest' : n.note; if (k !== prevKey) { runs++; prevKey = k; } total += n.beats > 0 ? n.beats : 1; });
      if (evs.length !== runs) flag(`${w}: the fold makes ${evs.length} events from ${runs} runs of the same chord or rest — a rest must end a chord and never join it`);
      if (Math.abs(evs.reduce((x, e) => x + e.beats, 0) - total) > 1e-6) flag(`${w}: the folded events add up to ${evs.reduce((x, e) => x + e.beats, 0)} beats, the notes to ${total}`);
      for (const ev of evs) if (ev.bar !== Math.floor(ev.start / bpb + 1e-6)) flag(`${w}: ${ev.name || 'a rest'} says it is in bar ${ev.bar}, but it starts at beat ${ev.start} (${bpb} to a bar)`);
      for (const ev of evs) {
        events++;
        const g = S.six ? 3 : 2;   // grid columns per beat: three on a 6/8 section (COUNT IN SIX)
        if (Math.abs(ev.start * g - Math.round(ev.start * g)) > 1e-6) flag(`${w}: ${ev.rest ? 'a rest' : ev.name} starts at beat ${ev.start}, between two eighth-note columns — the grid cannot place it`);
      }
      const rl = S.s.rowLabels;
      if (Array.isArray(rl) && Array.isArray(S.s.rows) && rl.length === S.s.rows.length) {
        labelled += rl.length;
        const kept = pcGridRows(S, bpb).filter(r => r.label).length;
        if (kept !== rl.length) flag(`${w}: ${rl.length - kept} of ${rl.length} lyric lines lost their row — a line must start on a bar line to keep its label on a four-bar grid`);
      }
    });
  }
  // ca-29 as rendered.
  const c29 = acts.find(a => a.id === 'ca-29');
  const norm = html => String(html);
  if (!c29) flag('ca-29 is gone — 1bv renders it');
  else {
    let html = '';
    try { html = norm(caCardBodyHtml(c29)); } catch (e) { flag(`caCardBodyHtml(ca-29) threw: ${e.message}`); }
    const grids = html.split('class="tab-grid chord-grid"').slice(1);
    const names = (html.match(/class="tab-note-btn tab-chord-btn"/g) || []).length;
    if (grids.length !== 7) flag(`ca-29 renders ${grids.length} chord-grid rows, expected 7 (one per section: each is 2 bars)`);
    if (names !== 98) flag(`ca-29 renders ${names} chord-name buttons, expected 98 — one per strum (A5 x4, G5 x4, F5 x3, G5 x3 in each of its 7 sections; card.everyStrum)`);
    let beatsSeen = 0;
    grids.forEach((g, gi) => {
      // The first string row only: label, then one cell per column.
      const rowE = g.split('tab-str-label">e<')[1] || '';
      const cells = (rowE.split('tab-str-label">B<')[0].match(/<div class="tab-cell"[^>]*>/g) || []);
      const beats = [];
      cells.forEach((c, i) => { const m = /data-beat="(\d+)"/.exec(c); if (m) { beats.push(+m[1]); if (i % 2) flag(`ca-29 row ${gi + 1}: data-beat on column ${i} — a "+" column; the cursor would land on it`); } else if (i % 2 === 0) flag(`ca-29 row ${gi + 1}: beat column ${i} has no data-beat — the cursor would skip it`); });
      if (beats.join() !== [0, 1, 2, 3, 4, 5, 6, 7].join()) flag(`ca-29 row ${gi + 1}: data-beat runs [${beats.join(',')}], expected 0..7`);
      beatsSeen += beats.length;
      // The count row: beats carry data-beat, the faint "+" never does.
      for (const m of g.matchAll(/<div class="tab-count tab-count-held"[^>]*>/g)) if (/data-beat/.test(m[0])) flag(`ca-29 row ${gi + 1}: a "+" count cell carries data-beat`);
    });
    const attrs = (html.match(/data-beat="/g) || []).length;
    if (attrs !== 7 * 8 * 7) flag(`ca-29 renders ${attrs} data-beat attributes, expected ${7 * 8 * 7} (7 sections x 8 beats x (6 string cells + 1 count cell))`);
    if (/pc-counts/.test(html)) flag('ca-29 draws a Counts switch — a card made only of chord grids always shows its count and needs none');
    /* Its own line (card.directions, 2026-11-27) on the card; the every-strum key on a copy without one. Neither may say each chord is shown once. */
    const dir29 = (/<p class="pc-dir">([^<]*)<\/p>/.exec(html) || [])[1] || '';
    const html29k = String(caCardBodyHtml({ ...c29, card: { ...c29.card, directions: undefined, directions_es: undefined } }));
    if (dir29 !== c29.card.directions || /once|where each chord name starts/.test(dir29) || !/every strum shows its chord name/.test(html29k) || /where each chord name starts/.test(html29k)) flag('ca-29 does not show its own directions line, or (without one) the every-strum directions (ca.cardStrumDirections) \u2014 every strum has its chord name, so the each-chord-once line would be false');
    if (c29.card.restWord !== false) flag('ca-29 lost card.restWord:false — the bar-2 rest would draw the word "Stop" again');
    if (/class="tab-rest-lab"/.test(html)) flag('ca-29 draws a rest word — the bar-2 rest is left empty (card.restWord:false)');
    if (!c29.card.everyStrum) flag("ca-29 lost card.everyStrum — the grid would fold A5 x4 into one name again");
    // The cursor: one repaint key per beat, none on a "+".
    const L = pcLayout(c29), S0 = L.sections[0], bpb = L.tr.beatsPerBar;
    const keys = [];
    for (let i = 0; i < S0.bars * bpb * 2; i++) { const loc = pcLocate(L, i / 2 / bpb); keys.push(pcLocKey(L, loc)); if (loc.beat !== Math.floor(i / 2)) flag(`pcLocate(ca-29, eighth ${i}) says beat ${loc.beat}, expected ${Math.floor(i / 2)}`); }
    for (let b = 0; b < S0.bars * bpb; b++) if (keys[2 * b] !== keys[2 * b + 1]) flag(`ca-29: the repaint key changes at the "+" after beat ${b} — the cursor would step onto a "+"`);
    if (new Set(keys).size !== S0.bars * bpb) flag(`ca-29: ${new Set(keys).size} repaint keys across ${S0.bars * bpb} beats — the cursor must step once per beat`);
  }
  /* Every opted-in card, both views where it has one, rendered: the rows are
     four bars wide, every bar after the first in a row has a bar line, and on
     each section's page data-beat on the first string runs 0..bars x beats
     once, in order, across ALL its rows (a counter that restarted on each
     row lit several rows at once and went dark after beat 15 — the reviewer's
     M19). A rest draws its word. Bar lines, rest words and the staff's
     closing edge are counted, not just present. */
  let rowsSeen = 0, restWords = 0, col0Rows = 0, heldLabels = 0;
  for (const a of acts.filter(x => x && x.card && x.card.chordGrid)) {
    for (const mode of ['full', 'power']) {
      if (mode === 'power' && !a.chordVersions) continue;
      let html = '', L = null;
      try {
        vm.runInContext(`caChordModes[${JSON.stringify(a.id)}] = ${JSON.stringify(mode)}`, ctx);
        html = String(caCardBodyHtml(a));
        // The layout of the view just rendered (the chord names differ between views).
        L = pcLayout(vm.runInContext(`caView(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(a.id)}))`, ctx));
      } catch (e) { flag(`caCardBodyHtml(${a.id}, ${mode}) threw: ${e.message}`); continue; }
      finally { try { vm.runInContext(`delete caChordModes[${JSON.stringify(a.id)}]`, ctx); } catch {} }
      const pages = html.split('<div class="tab-page pc-page"').slice(1);
      if (pages.length !== L.sections.length) flag(`${a.id} (${mode}): ${pages.length} section pages for ${L.sections.length} sections`);
      pages.forEach((pg, si) => {
        const S = L.sections[si];
        if (!S || !S.grid) { if (S && /chord-grid/.test(pg)) flag(`${a.id} · ${S.s.label}: a note-by-note section drew a chord grid`); return; }
        const bpb = S.bpb, sub = S.six ? 3 : 2;   // the section's own meter (METER CHANGES); columns per beat: 3 on a 6/8 section, every column counted (COUNT IN SIX)
        const grids = pg.split('class="tab-grid chord-grid"').slice(1);
        const need = Math.ceil(S.bars / 4);
        if (grids.length < need) flag(`${a.id} · ${S.s.label} (${mode}): ${grids.length} rows for ${S.bars} bars — four bars to a row needs at least ${need}`);
        const cols = Math.min(4, S.bars) * bpb * sub;
        const beats = [];
        grids.forEach((g, gi) => {
          rowsSeen++;
          const head = /grid-template-columns:28px repeat\((\d+),1fr\)/.exec(g);
          if (!head || +head[1] !== cols) flag(`${a.id} · ${S.s.label} row ${gi + 1}: ${head ? head[1] : '?'} columns, expected ${cols} (min(4, ${S.bars} bars) x ${bpb} beats x ${sub})`);
          const rowE = g.split('tab-str-label">e<')[1] || '';
          const cells = rowE.split('tab-str-label">B<')[0].match(/<div class="tab-cell[^"]*"[^>]*>/g) || [];
          if (cells.length !== cols) flag(`${a.id} · ${S.s.label} row ${gi + 1}: ${cells.length} string cells, expected ${cols}`);
          const used = cells.filter(c => !/tab-pad/.test(c)).length;
          cells.forEach((c, i) => { const m = /data-beat="(\d+)"/.exec(c); if (m) beats.push(+m[1]); else if ((sub === 3 || i % 2 === 0) && !/tab-pad/.test(c)) flag(`${a.id} · ${S.s.label} row ${gi + 1}: beat column ${i} has no data-beat`); });
          const lines = (g.match(/class="tab-bar-line"/g) || []).length;
          if (lines !== Math.ceil(used / (bpb * sub)) - 1) flag(`${a.id} · ${S.s.label} row ${gi + 1}: ${lines} bar lines for ${used / (bpb * sub)} bars — one between each pair`);
          if (!new RegExp(`class="tab-box" style="grid-column:2/${used + 2};`).test(g)) flag(`${a.id} · ${S.s.label} row ${gi + 1}: the staff does not end at the row's last bar (${used} columns)`);
          if (!/tab-chord-pad/.test(g)) flag(`${a.id} · ${S.s.label} row ${gi + 1}: no name-row pad — rows with no chord start would be shorter`);
          if (sub === 3) {   // COUNT IN SIX: the count row reads 1-6 in every bar, with no "+"
            const nums = [...g.matchAll(/<div class="tab-count"[^>]*data-beat="\d+"[^>]*>(\d)<\/div>/g)].map(m => m[1]).join('');
            if (/tab-count-held/.test(g) || nums !== '123456'.repeat(used / 6)) flag(`${a.id} · ${S.s.label} row ${gi + 1}: a 6/8 count row reads "${nums}", expected 1-6 in each of ${used / 6} bars`);
          }
        });
        if (beats.join() !== Array.from({ length: S.bars * bpb * (sub === 3 ? 3 : 1) }, (_, i) => i).join()) flag(`${a.id} · ${S.s.label} (${mode}): data-beat runs [${beats.slice(0, 20).join(',')}${beats.length > 20 ? '…' : ''}] over ${beats.length} counted columns, expected 0..${S.bars * bpb * (sub === 3 ? 3 : 1) - 1} once each, in order`);
        const rests = S.notes.some(n => n.rest);
        const quiet = a.card.restWord === false;   // card.restWord:false — the rest is left empty, no word (ca-29)
        // The rest word sits at the rest's own column (or at column 1 of a row that starts inside it).
        const restEvs = pcChordGrid(S.notes, bpb).filter(e => e.rest);
        pcGridRows(S, bpb).forEach((row, ri) => {
          const want = [];
          for (const e of quiet ? [] : restEvs) {
            if (e.start >= row.b0 - 1e-6 && e.start < row.b1 - 1e-6) want.push(Math.round((e.start - row.b0) * sub) + 2);
            else if (e.start < row.b0 && e.start + e.beats > row.b0 + 1e-6) want.push(2);
          }
          const got = [...(grids[ri] || '').matchAll(/class="tab-rest-lab" style="grid-row:7;grid-column:(\d+)"/g)].map(m => +m[1]);
          if (want.sort().join() !== got.sort().join()) flag(`${a.id} · ${S.s.label} (${mode}) row ${ri + 1}: rest words sit in grid columns [${got}], expected [${want}] — a rest word must sit where the rest starts`);
        });
        /* Every row opens on a label at column 0 (grid column 2): the chord that
           starts there, the rest word, or — when a chord is still ringing from
           the row before (a lyric line or a four-bar wrap that starts
           mid-chord) — that chord's name in parentheses. Worked out here from
           the fold and the rows, then read off the rendered row (CA-1: 6 of
           ca-35's 12 lyric lines opened on nothing). */
        const evs0 = pcChordGrid(S.notes, bpb);
        pcGridRows(S, bpb).forEach((row, ri) => {
          col0Rows++;
          const g = grids[ri] || '';
          const starts = evs0.find(e => Math.abs(e.start - row.b0) < 1e-6);
          const ring = starts || evs0.find(e => e.start < row.b0 - 1e-6 && e.start + e.beats > row.b0 + 1e-6);
          const btn = /class="tab-note-btn tab-chord-btn" style="grid-row:7;grid-column:2"[^>]*>([^<]*)</.exec(g);
          const rest = /class="tab-rest-lab" style="grid-row:7;grid-column:2"/.test(g);
          const where = `${a.id} · ${S.s.label} (${mode}) row ${ri + 1}`;
          if (!ring) { flag(`${where}: no chord or rest starts at or rings through the row's first beat`); return; }
          if (ring.rest) { if (!rest && !quiet) flag(`${where}: opens inside a rest but draws no rest word at column 0`); return; }
          const want = starts ? ring.name : `(${ring.name})`;
          if (!btn) flag(`${where}: opens with no chord name at column 0 — expected "${want}" (a row that starts mid-chord names the held chord in parentheses)`);
          else if (btn[1] !== want) flag(`${where}: column 0 reads "${btn[1]}", expected "${want}"`);
          else if (!starts) heldLabels++;
        });
        const words = (pg.match(/class="tab-rest-lab"/g) || []).length;
        restWords += words;
        if (quiet && words) flag(`${a.id} · ${S.s.label}: card.restWord is false but ${words} rest word(s) are drawn`);
        if (rests && !words && !quiet) flag(`${a.id} · ${S.s.label}: has a rest but draws no rest word — a silent bar would look like a held chord`);
      });
    }
  }
  /* BASS NOTES (2026-10-27, ca-35): every card with bassNotes, in every
     chord view, with the bass on and off, rendered. On: exactly one bass
     mark per bar of every grid section whose beat 1 is a chord, on the
     string and fret worked out here from the notes — the root in the first
     bar of each run of a chord, then 5th, root, 5th… until the name
     changes — and the bass directions at the end of the card's directions
     line (an open card shows no intro). Off: no mark and no bass
     directions. The Spanish view is rendered too. The total is pinned. */
  let bassMarks = 0;
  const bassCards = acts.filter(x => x && x.bassNotes);
  if (bassCards.map(x => x.id).join() !== CHORD_GRID_BASS_CARDS.join()) flag(`the cards with bassNotes are [${bassCards.map(x => x.id).join(', ')}], expected [${CHORD_GRID_BASS_CARDS.join(', ')}] — update CHORD_GRID_BASS_CARDS in the same edit`);
  for (const a of bassCards) {
    /* The card's own start (bassStart) with no choice saved: the pressed
       button and the marks follow it (review R1-4 — '|| "off"' in caBassMode
       stayed green while every render above set the mode explicitly). */
    {
      const start = a.bassStart === 'on' ? 'on' : 'off';
      if (CHORD_GRID_BASS_START[a.id] && CHORD_GRID_BASS_START[a.id] !== start) flag(`${a.id}: opens on bass ${start}, pinned at ${CHORD_GRID_BASS_START[a.id]} (Jonathan's choice) — change CHORD_GRID_BASS_START only when he asks`);
      let h = '';
      try { vm.runInContext(`delete caBassModes[${JSON.stringify(a.id)}]`, ctx); h = String(caCardBodyHtml(a)); }
      catch (e) { flag(`caCardBodyHtml(${a.id}, no saved bass choice) threw: ${e.message}`); }
      const sw0 = /class="ca-chord-switch ca-bass-switch"[\s\S]*?<\/div>/.exec(h);
      const p0 = sw0 ? [...sw0[0].matchAll(/aria-pressed="(true|false)"[^>]*onclick="caSetBassMode\([^,]*,'(on|off)'\)/g)].filter(m => m[1] === 'true').map(m => m[2]) : [];
      if (p0.join() !== start) flag(`${a.id}: with no saved choice the bass switch shows [${p0.join(', ')}] pressed, expected ${start} (bassStart)`);
      if (/tab-bass/.test(h) !== (start === 'on')) flag(`${a.id}: with no saved choice the TAB ${start === 'on' ? 'draws no' : 'draws'} bass notes, but bassStart is ${start}`);
    }
    for (const mode of ['full', 'power']) {
      if (mode === 'power' && !a.chordVersions) continue;
      for (const bass of ['on', 'off']) {
        const tag = `${a.id} (${mode}, bass ${bass})`;
        let html = '', view = null;
        try {
          vm.runInContext(`caChordModes[${JSON.stringify(a.id)}] = ${JSON.stringify(mode)}; caBassModes[${JSON.stringify(a.id)}] = ${JSON.stringify(bass)}`, ctx);
          html = String(caCardBodyHtml(a));
          view = vm.runInContext(`caView(CLASS_ACTIVITIES.find(x => x.id === ${JSON.stringify(a.id)}))`, ctx);
        } catch (e) { flag(`caCardBodyHtml(${tag}) threw: ${e.message}`); continue; }
        finally { try { vm.runInContext(`delete caChordModes[${JSON.stringify(a.id)}]; delete caBassModes[${JSON.stringify(a.id)}]`, ctx); } catch {} }
        const sw = /class="ca-chord-switch ca-bass-switch"[\s\S]*?<\/div>/.exec(html);
        const pressed = sw ? [...sw[0].matchAll(/aria-pressed="(true|false)"[^>]*onclick="caSetBassMode\([^,]*,'(on|off)'\)/g)].filter(m => m[1] === 'true').map(m => m[2]) : [];
        if (!sw) flag(`${tag}: no Strum only / Alternating bass switch`);
        else if (pressed.join() !== bass) flag(`${tag}: the switch shows [${pressed.join(', ')}] pressed, expected ${bass}`);
        const dirOf = h => { const m = /<p class="pc-dir">([\s\S]*?)<\/p>/.exec(h); return m ? m[1] : ''; };
        const esc = vm.runInContext('escHtml', ctx);
        let htmlEs = '';
        try {
          vm.runInContext(`caChordModes[${JSON.stringify(a.id)}] = ${JSON.stringify(mode)}; caBassModes[${JSON.stringify(a.id)}] = ${JSON.stringify(bass)}; setLang('es')`, ctx);
          htmlEs = String(caCardBodyHtml(a));
        } catch (e) { flag(`caCardBodyHtml(${tag}, es) threw: ${e.message}`); }
        finally { try { vm.runInContext(`setLang('en'); delete caChordModes[${JSON.stringify(a.id)}]; delete caBassModes[${JSON.stringify(a.id)}]`, ctx); } catch {} }
        for (const [sfx, h] of [['', html], ['_es', htmlEs]]) {
          const dir = dirOf(h), add = a['bassDirections' + sfx] ? esc(a['bassDirections' + sfx]) : '';
          if (bass === 'on' && (!add || !dir.endsWith(' ' + add))) flag(`${tag}${sfx}: the directions line does not end with bassDirections${sfx}`);
          if (bass === 'off' && add && dir.includes(add)) flag(`${tag}${sfx}: the directions line shows the bass directions with the bass off`);
        }
        const L = pcLayout(view);
        const pages = html.split('<div class="tab-page pc-page"').slice(1);
        const want = [], got = [];
        L.sections.forEach((S, si) => {
          const bpb = S.bpb;   // the section's own meter (METER CHANGES, app/cards.js)
          if (!S.grid) { if (/tab-bass/.test(pages[si] || '')) flag(`${tag} · ${S.s.label}: a note-by-note section drew a bass note`); return; }
          // Runs of one chord name (or of rests), worked out without the renderer.
          const runs = [];
          let pos = 0;
          S.notes.forEach(n => {
            const key = n.rest ? null : n.note, len = n.beats > 0 ? n.beats : 1, last = runs[runs.length - 1];
            if (last && last.key === key) last.beats += len; else runs.push({ key, start: pos, beats: len });
            pos += len;
          });
          if (bass === 'on') for (let m = 0; m < S.bars; m++) {
            const p = m * bpb, r = runs.find(x => x.start <= p + 1e-6 && p < x.start + x.beats - 1e-6);
            if (!r || r.key === null) continue;
            const b = a.bassNotes[r.key];
            if (!b) { flag(`${tag} · ${S.s.label}: bar ${m + 1} is ${r.key}, which has no bass note`); continue; }
            const before = m - Math.ceil(r.start / bpb - 1e-6);
            const pick = before % 2 ? b.fifth : b.root;
            want.push(`${si}:${m}:${pick[0]}${pick[1]}`);
          }
          const grids = (pages[si] || '').split('class="tab-grid chord-grid"').slice(1);
          const rows = pcGridRows(S, bpb);
          grids.forEach((g, gi) => {
            const b0 = rows[gi] ? rows[gi].b0 : NaN;
            g.split('<div class="tab-str-label">').slice(1).forEach(piece => {
              const lab = piece.slice(0, piece.indexOf('<'));
              [...piece.matchAll(/<div class="tab-cell[^"]*"[^>]*>(?:<span class="tab-fret([^"]*)">([^<]*)<\/span>)?<\/div>/g)].forEach((c, i) => {
                if (!/tab-bass/.test(c[1] || '')) return;
                const bar = (b0 + i / 2) / bpb;
                if (Math.abs(bar - Math.round(bar)) > 1e-6) flag(`${tag} · ${S.s.label} row ${gi + 1}: a bass note on column ${i}, which is not beat 1 of a bar`);
                got.push(`${si}:${Math.round(bar)}:${lab}${c[2]}`);
              });
            });
          });
        });
        const ws = [...want].sort(), gs = [...got].sort();
        if (ws.join() !== gs.join()) {
          const miss = ws.filter(x => !gs.includes(x)), extra = gs.filter(x => !ws.includes(x));
          flag(`${tag}: ${gs.length} bass notes drawn, ${ws.length} expected (section:bar:string+fret) — missing [${miss.slice(0, 6).join(' ')}${miss.length > 6 ? ' …' : ''}], unexpected [${extra.slice(0, 6).join(' ')}${extra.length > 6 ? ' …' : ''}]`);
        }
        bassMarks += gs.length;
      }
    }
  }
  if (bassMarks !== CHORD_GRID_BASS_MARKS) flag(`${bassMarks} bass notes drawn across every view, pinned at ${CHORD_GRID_BASS_MARKS} — a bar lost (or gained) its bass note, or the card's bars changed (update the pin only for an intended content change)`);
  if (heldLabels !== CHORD_GRID_HELD_LABELS) flag(`${heldLabels} rows across both views open on a held "(Chord)" label, pinned at ${CHORD_GRID_HELD_LABELS} — a row that starts mid-chord lost its label, or the cards' rows changed (update the pin only for an intended content change)`);
  // The new words are English AND Spanish (1e checks the key exists; this checks the Spanish is not the English).
  const I18N = loadI18nTable();
  for (const k of ['ca.cardChordDirections', 'ca.cardStrumDirections', 'ca.cardChordMixedDirections', 'ca.cardCountsAriaGrid', 'tab.restStop', 'ca.sheetDirections', 'ca.bassVersion', 'ca.bassOff', 'ca.bassOn']) {
    if (!I18N[k] || !I18N[k].es || I18N[k].es === I18N[k].en) flag(`i18n ${k}: the Spanish is missing or just the English`);
  }
  /* Directions: all-grid, mixed and single-note cards each say their own thing. These cards carry their own line now
     (card.directions, 2026-11-27), so the fallback key is read on a copy without it; the real card shows its own. */
  const dirOf = (id, own) => { const a0 = acts.find(x => x.id === id); const a = a0 && (own ? a0 : { ...a0, card: { ...a0.card, directions: undefined, directions_es: undefined } }); return a ? (/<p class="pc-dir">([^<]*)<\/p>/.exec(String(caCardBodyHtml(a))) || [])[1] : null; };
  for (const id of ['ca-41', 'ca-29', 'ca-40', 'ca-10']) { const a = acts.find(x => x.id === id); if (!a || !a.card.directions || dirOf(id, true) !== a.card.directions) flag(`${id}: the directions line is not its own card.directions`); }
  if (!/single notes/.test(dirOf('ca-41') || '')) flag('ca-41 (grid + single-note sections) does not say what to do in a section of single notes');
  if (/single notes/.test(dirOf('ca-29') || '')) flag('ca-29 (all grid) shows the mixed-card directions');
  if (!/where each chord name starts/.test(dirOf('ca-40') || '')) flag('ca-40 on Jimi (one strum per chord, each chord shown once) does not show the each-chord-once directions (ca.cardChordDirections)');
  if (/where each chord name starts/.test(dirOf('ca-10') || '')) flag('ca-10 (single notes) shows the chord-card directions');
  // The sheet's "This bar" strip is fed by the beat, and the narrow-screen guard is in the stylesheet (the real overflow test is smoke.mjs).
  try {
    const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
    if (!/\.tab-grid\.chord-grid > \*\{min-width:0\}/.test(css)) flag('styles.css: .tab-grid.chord-grid > *{min-width:0} is gone — 32 columns overflow a 390px phone (smoke.mjs measures it in a real browser)');
  } catch { flag('styles.css unreadable'); }
  // ca-41: mixed card keeps the switch for its single-note verses.
  const c41 = acts.find(a => a.id === 'ca-41');
  if (c41) { let h = ''; try { h = String(caCardBodyHtml(c41)); } catch (e) { flag(`caCardBodyHtml(ca-41) threw: ${e.message}`); } if (!/pc-counts/.test(h)) flag('ca-41 lost its Counts switch — its single-note verses still need it'); }
  // A single-note card is untouched.
  const c10 = acts.find(a => a.id === 'ca-10');
  if (!c10) flag('ca-10 is gone — 1bv renders it');
  else {
    let html = '';
    try { html = String(caCardBodyHtml(c10)); } catch (e) { flag(`caCardBodyHtml(ca-10) threw: ${e.message}`); }
    if (/data-beat|chord-grid/.test(html)) flag('ca-10 (a single-note card) renders chord-grid markup — single-note cards keep the note-by-note highlight');
    if (!c10.card.directions || !html.includes('<p class="pc-dir">' + c10.card.directions + '</p>')) flag('ca-10 lost its own directions line (card.directions)');
    const L = pcLayout(c10);
    const ks = new Set(); for (let i = 0; i < L.sections[0].bars * L.tr.beatsPerBar * 8; i++) ks.add(pcLocKey(L, pcLocate(L, i / 8 / L.tr.beatsPerBar)));
    if (ks.size !== L.sections[0].notes.length) flag(`ca-10: ${ks.size} repaint keys over ${L.sections[0].notes.length} notes — a single-note card must still step per note`);
  }
  // COUNT IN SIX: on a 6/8 card the cursor steps six times a bar (ca-51).
  { const c51 = acts.find(a => a.id === 'ca-51'); const L = c51 && pcLayout(c51);
    if (!L || !L.tr.countSix) flag('ca-51 lost countSix — the 6/8 chord grid would count 1 + 2 +');
    else { const ks = new Set(); for (let i = 0; i < 8 * 24; i++) ks.add(pcLocKey(L, pcLocate(L, i / 24)));
      if (ks.size !== 8 * 6) flag(`ca-51: ${ks.size} cursor steps over 8 bars, expected ${8 * 6} (six a bar)`); } }
  // CLICK IN SIX: the in-song click, the snippet Metronome and the count-in
  // sound six a bar on a countSix track, four a bar on a 4/4 card (ca-36),
  // and every click of each the same (EVERY CLICK THE SAME, 2026-11-25: no
  // accent on 1, or on 1 and 4). Executed through the real pcClick on a
  // recording AudioContext: a = the first click's pitch, wave, peak and
  // length; any other letter = a click unlike it.
  { const run = src => vm.runInContext(src, ctx);
    const saved = run('({ g: getAudioCtx, r: pcRate, sr: snipRate, l: snipLatency, s: pcStatus })');
    try {
      run('globalThis.__clk = []; getAudioCtx = () => ({ currentTime: 0, destination: {}, resume(){}, outputLatency: 0, createGain(){ const g = { connect(){}, gain: { pk: 0, setValueAtTime(v){ g.gain.pk = Math.max(g.gain.pk, v); }, exponentialRampToValueAtTime(v){ g.gain.pk = Math.max(g.gain.pk, v); } } }; return g; }, createOscillator(){ const o = { type: "sine", frequency: { value: 0 }, g: null, connect(x){ o.g = x; }, disconnect(){}, start(at){ o.at = at; }, stop(t){ if (o.at != null && !o.done){ o.done = true; __clk.push([o.frequency.value, o.type, o.g ? o.g.gain.pk.toFixed(5) : "", (t - o.at).toFixed(4)].join("/")); } } }; return o; } }); pcRate = () => 1; snipRate = () => 1; snipLatency = () => 0; pcStatus = () => {};');
      const pattern = (id, how) => {
        const act = acts.find(a => a.id === id); const L = act && pcLayout(act);
        if (!L) return 'no card';
        run('__clk.length = 0');
        const win = vm.runInContext('pcWindow', ctx)(L, false);
        if (how === 'countin') {
          const st = { root: {}, L, win, timers: [] };
          vm.runInContext('pcCountIn', ctx)(st, 0);
          st.timers.forEach(clearTimeout);
        } else {
          const st = how === 'snip' ? { tr: L.tr, win, card: {}, spec: { bars: 2 }, lastBeat: -1 } : { L, win, root: {}, lastBeat: -1 };
          const f = vm.runInContext(how === 'snip' ? 'snipScheduleClick' : 'pcScheduleClick', ctx);
          for (let i = 0; i <= 2 * 480; i++) f(st, vm.runInContext('snipTimeAtBars', ctx)(win, i / 480) - 0.05);
        }
        const seen = []; return run('__clk.slice()').map(k => { if (!seen.includes(k)) seen.push(k); return 'abcdefgh'[seen.indexOf(k)] || 'z'; }).join('');
      };
      const want = { 'ca-51': ['aaaaaaaaaaaa', 'aaaaaa'], 'ca-36': ['aaaaaaaa', 'aaaa'] };
      for (const [id, [song, ci]] of Object.entries(want)) {
        for (const how of ['song', 'snip']) { const got = pattern(id, how); if (!got.startsWith(song) || /[^a]/.test(got)) flag(`${id}: ${how === 'snip' ? 'snippet Metronome' : 'in-song click'} over 2 bars is "${got}", expected "${song}" (a letter other than a = a click unlike the first) — see CLICK IN SIX`); }
        const got = pattern(id, 'countin'); if (got !== ci) flag(`${id}: count-in clicks "${got}", expected "${ci}" (a letter other than a = a click unlike the first) — see CLICK IN SIX`);
      }
    } catch (e) { flag(`CLICK IN SIX check could not run: ${e.message}`); }
    finally { ctx.__saved = saved; run('getAudioCtx = __saved.g; pcRate = __saved.r; snipRate = __saved.sr; snipLatency = __saved.l; pcStatus = __saved.s; delete globalThis.__saved; delete globalThis.__clk;'); }
  }
  if (bad === 0) ok(`${CHORD_GRID_CARDS.length} chord-grid cards (pinned) — ${sections} grid sections, ${events} chord/rest onsets all on the eighth grid, ${labelled} lyric lines keep their row; ca-29 renders 98 chord names (one per strum) and 392 data-beat on beat columns only; ${rowsSeen} grid rows across both views each 4 bars wide with their bar lines, staff edge and 0..N beat run; ${col0Rows} rows open on a label at column 0 (${heldLabels} held "(Chord)", pinned); ${restWords} rest words; ${bassMarks} alternating-bass notes (pinned) on beat 1, root / 5th as worked out from the notes, across ${CHORD_GRID_BASS_CARDS.length} bass card(s) x chord views, none with the bass off, the directions in EN + ES; the cursor steps once per beat; the 6/8 click and count-in sound six a bar (1 and 4 accented), 4/4 four; ca-10 untouched`);
}

export { inOwnViews, checkRecordingVersions, checkSongsOpenOnLoad, checkCardViews, checkSheetCards, checkChordGridCards };
