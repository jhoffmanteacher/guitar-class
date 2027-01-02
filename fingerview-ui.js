/* ══════════════════════════════════════════════════════════════════════
   fingerview-ui.js — Fretboard Animation (first called Finger View): the view.
   Loaded on demand by fingerview-site-adapter.js (the song's "Fretboard
   Animation" button on a practice card, or ?fv=<card id> in the address),
   after fingerview-core.js.

   An overlay over the app (role="dialog", aria-modal, openOverlay()) with ONE
   canvas, 1280x720, its own dark stage in both site palettes (THE LOOK,
   2026-12-14, below): the TAB at the top (fret numbers slide right to left
   through a fixed gold playhead and turn gold on it when their note is
   HEARD), an angled wooden neck in perspective under it, drawn here from
   real fret spacing, and gold discs lying on the board where the fingers
   are now. "A gold disc is a finger that is down now; a dark one is where a
   finger goes next."

   Everything it plays or reads is the site's own; nothing is copied:
     the card      caView() of the CLASS_ACTIVITIES entry, pcLayout()
     the song      snippetSrc(), pcStopAttrs() (the card's four speed stops),
                   slowestApplyRate(), pcWindow() (the bar lines of the FILE
                   that plays), snipBarsAt() / snipTimeAtBars()
     the lead      pcLeadShift() on the view's root, which carries the card's
                   data-slow / data-rate / data-guitar: the picture reads the
                   HEARD beat, exactly as the card's cursor does (THE LEAD,
                   app/cards.js)
     a step's note playNote() (app/audio-ui.js): the only door for a note
   Its own transport: it never drives the card's player and never sets
   pcState. Nothing is saved or sent; the microphone is never asked for.

   Chord songs (Part 2): a chord's fretted places are gold discs, its open
   strings a gold ring and its unplayed strings a small X at the nut, with
   the finger number in a disc only when the card's shape is exactly
   CHORD_DIAGRAMS' (the engine reads both, the view types none). The chord's
   name and what the fingers do at the change ("Finger 1 stays down.", a
   green ring on it) at the stage's foot; the next chord as a small chord
   chart, "Next: G", at the right the whole time (THE NEXT CHART), and its
   places as dark discs in the last counted beat. A Part picker and a Song picker; a
   song behind the sign-in loads through songFileWaitThen().

   Save video (Part 3): for the teacher's account only (isGatePreviewer()), a
   slot under the controls and fingerview-video.js, loaded on demand here; the
   view calls fvVideoHook() from fvStop() and fvClose(), and fvPaintControls()
   asks fvVideoPaint() first. A student's account never loads that file.

   Lead technique (solos S3, 2026-12-17): the engine's `lead` (fvStateAt())
   bends a disc across the strings toward the middle of the neck (FV_BEND,
   its string drawn bent to it, the white streak showing the push), wavers it
   for vibrato and slides it flat along the string; fvDrawLeadMarks() draws
   the card TAB's marks in the lane (bend arrow and amount via tabBendLabel(),
   release arrow, a dashed line while a bend is held, a wavy line for
   vibrato, an h/p arc, a slanted slide line), gold while sounding. fvSound()
   plays a technique note through playNoteShaped() with its length at the
   speed. A part of single notes only, followed, gets THE CLOSE CAMERA
   (FV_CLOSE, fvCloseCamAt()); chord songs and held shapes keep fvCamAt().

   Loop this part and Build up speed (LOOP AND BUILD, below) are the card's
   own switches and rules, and the view opened from a song starts at the speed
   and section its card is on (fvCardState()).

   Every way out stops the sound and the frame loop (code-hygiene rule 4):
   Pause, the end of the part, Close, Esc, a hidden tab, pagehide, a language
   change (redrawn, place kept), a sign-out, a step, a new part or song, and
   the site's own silencers: stopCardAudio() calls fvStop(). fvStop() also
   cancels a private song's wait.
   ══════════════════════════════════════════════════════════════════════ */

/* The view's defaults (checks.mjs 1ge pins every one). stop: the speed stop it
   opens on (3 = Normal, as every play-along card opens: PC_START_NORMAL);
   guitar: the Guitar switch on "Record plays it", as the card opens; part:
   the Part picker on Whole song; nextBeats: the next chord's rings show in
   the last counted beat before the change; loop, build: LOOP AND BUILD's two
   switches, off. Opened from a song's own button, the speed, the section and
   the two switches are the card's instead (fvCardState). */
const FV_DEFAULTS = Object.freeze({ stop: 3, guitar: true, travel: true, leadInBars: 1, laneBeats: 8, part: 'whole', nextBeats: 1, loop: false, build: false });
/* Counted beats before a chord change in which the next chord's rings show. */
const FV_NEXT_BEATS = FV_DEFAULTS.nextBeats;
/* A step strums the card's chord from the lowest string up, as strumChord() does. */
const FV_STRUM_SEC = 0.035;
/* Counted beats of music shown to the right of the playhead. */
const FV_LANE_BEATS = FV_DEFAULTS.laneBeats;
/* Play starts the record this many bars before the part (or at the file's start). */
const FV_LEAD_IN_BARS = FV_DEFAULTS.leadInBars;
/* THE LOOK (Jonathan, 2026-12-14: "lock this in as the way to make the animations"; ported from the approved mock-up,
   fingering-view/finger-movement-draft/page-draft-4.html). A dark stage; an angled wooden neck in perspective (real
   fret spacing, the nut far upper-left, the low E string nearest the viewer); the TAB scrolling past a gold playhead
   at the top; what sounds now as gold glowing discs lying on the board (the finger number inside only where the site
   knows it); what comes next as quiet dark discs. Before the next note or chord each disc LIFTS off the board (higher,
   a shadow under it, no glow: a moving disc never looks fretted, Jonathan 2026-12-12) and glides to its place, landing
   on the beat, with a white streak behind it that shows the motion. No hand, finger shape or pointer ever ("super
   creepy"). */
const FV_TRAVEL = FV_DEFAULTS.travel;
/* The glide: at most this long (and never more than a third of the gap, fingerview-core.js); the strum's glow pulse;
   the streak's fade after landing. */
const FV_TRAVEL_SEC = 0.42, FV_PULSE_SEC = 0.3, FV_STREAK_FADE_SEC = 0.38;
/* The stage's own palette, the same in the site's light and dark palettes (a video of it looks the same for everyone).
   bg is also .fv-stage's CSS background (fingerview.css) and the video's title card. checks.mjs 1ge pins it. */
const FV_STAGE = Object.freeze({
  W: 1280, H: 720,
  bg: '#15131f', glowIn: '#4b3f7e', glowMid: '#2a2348', glowOut: '#13111c',
  text: '#ffffff', text2: 'rgba(255,255,255,0.7)', text3: 'rgba(255,255,255,0.55)', line: 'rgba(255,255,255,0.28)',
  dot: '#f5b52e', dotLift: '#ffd676', dotEdge: '#fff6da', ink: '#2a1c05',
  next: 'rgba(16,13,24,0.8)', nextEdge: 'rgba(255,255,255,0.75)', nextInk: 'rgba(255,255,255,0.9)', stay: '#9be36a'
});
/* The TAB lane (canvas pixels): its lines, the playhead at `headAt` of the width, and the dark band behind it. */
const FV_LANE = Object.freeze({ left: 52, right: 1232, top: 70, gap: 26, headAt: 0.25, letterX: 30, band: 262 });
/* The neck, in inches (x along the neck from the nut, y across it, the far side high e; z up), and the camera: close on
   the frets a song uses (`dist`, more for each inch past `closeSpan`); a song whose frets span more than `followSpan`
   also follows the note along the neck (smoothed over +/- `followSec`). */
const FV_NECK = Object.freeze({ scale: 25.5, disc: 0.27, discZ: 0.1, lift: 0.5 });
const FV_CAM = Object.freeze({ dist: 8.8, closeSpan: 4.1, perInch: 0.48, followSpan: 7, followSec: 1.4, focal: 1150, cx: 600, cy: 480 });

/* THE CLOSE CAMERA (solos, 2026-12-17; WORK-ORDER-solos.md S3): for a part of single notes only (no chord, no held
   shape) that is followed (its frets span more than followSpan), the camera stays close on the hand. At each moment the
   places played within +/- windowSec (real seconds at this speed) set the view: they sit inside the middle `band` of
   the stage's width (less `margin` px each side) and below the TAB band, and the view is never narrower
   than `frets` frets of the neck's middle line below the TAB (from up to `before` frets ahead of the nut): as close as
   that while the hand stays in a small area, further back while it ranges. When the frets played within +/- contextSec
   stay within stayFrets, all of them are framed: a riff that goes back and forth between two places is seen from one
   place, not hunted. Worked out every gridSec seconds and smoothed over +/- smoothSec (fvCamAt()'s bell, narrower),
   so the camera reaches about 2 s ahead and behind, and stays a pure function of the place in the song and the speed. Chord songs and held shapes keep
   fvCamAt()'s camera exactly. */
const FV_CLOSE = Object.freeze({ windowSec: 1.2, contextSec: 2.5, stayFrets: 7, smoothSec: 0.8, frets: 10, band: 0.7, margin: 24, before: 1.5, gridSec: 0.05 });
/* A bent note's disc moves ACROSS the strings, toward the middle of the neck (G, B and e push toward the low strings;
   low E, A and D pull toward the high ones): perStep string spacings for each whole step bent (a full bend, one whole
   step, = 0.9 of a spacing); its string is drawn bent to the disc. Vibrato moves both along the same line by its cents
   the same way (22 cents = 0.11 of a whole step = about 0.1 of a spacing). checks.mjs 1ge pins it next to FV_SHAKE. */
const FV_BEND = Object.freeze({ perStep: 0.9 });
const FV_PULLED_SEC = 0.45;   // a pulled-off finger's dark disc fades away over this (A PULL-OFF, fvDraw)

let fvS = null;   // the open view, or null

/* ── Who may open which card ──
   The same test the site's own card links use (caCardLinkHtml), plus a
   "Keep practicing" pin (caIsPinOnly: the page opens a pinned card too, so a
   reload after a Section pick on its view still opens it), and the teacher's
   account / the dev bypass for any card (isGatePreviewer). Returns
   { a: the raw entry, v: what the card would play (caView), L, T } or null. */
function fvCanOpen(id, gpart, chords){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id);
  if(!raw || raw.view !== 'card' || !raw.card) return null;
  let may = !!(fvS && fvS.fromCard === id);   /* opened by the song's own button: the card is on screen (fvLaunchFromCard) */
  try { may = may || caIsVisible(raw) || caIsPlayAlongOnly(raw) || caIsPinOnly(raw) || (isGatePreviewer() && !isGuestUser()); } catch(e){ /* may stays */ }
  if(!may) return null;
  const v = fvChordView(raw, chords, () => fvCardView(raw, gpart)), L = v && pcLayout(v);
  if(!L) return null;
  const T = FV_CORE.fvTimeline(L, { chords: typeof CHORD_DIAGRAMS !== 'undefined' ? CHORD_DIAGRAMS : null });
  if(T.bad || !T.sounding) return null;
  return { a: raw, v, L, T };
}
/* GUITAR PARTS (Jonathan, 2026-12-13: "for just like heaven make fretboard animation for rhythm advanced and lead
   tab"). A card whose song has other guitar parts (THE PARTS, app/cards-views.js: ca-90's Advanced rhythm and Lead)
   gets the card's own Part switch here too: Rhythm, then each part. Rhythm is the card's rhythm view (the one shown,
   else the card's own). The view opens on the part the card shows. */
function fvGuitarParts(raw){
  if(typeof caCardViewList !== 'function' || typeof caCardViewIsPart !== 'function') return [];
  const parts = caCardViewList(raw).filter(caCardViewIsPart);
  return parts.length ? ['rhythm', ...parts] : [];
}
function fvCardPart(raw){
  return fvGuitarParts(raw).length && caCardViewIsPart(caCardViewMode(raw)) ? caCardViewMode(raw) : 'rhythm';
}
/* What the card plays for guitar part `gpart` (null: what it plays now): caView() itself, with the card's stored view
   set to that part for the one call and put back at once, so the card behind keeps its own choice. */
function fvCardView(raw, gpart){
  const parts = fvGuitarParts(raw);
  if(!parts.length || !gpart || typeof caCardViewModes === 'undefined') return caView(raw);
  const cur = caCardViewMode(raw);
  const want = parts.includes(gpart) && gpart !== 'rhythm' ? gpart : (caCardViewIsPart(cur) ? caCardViewOwn(caCardViewHost(raw)) : cur);
  const had = Object.prototype.hasOwnProperty.call(caCardViewModes, raw.id), keep = caCardViewModes[raw.id];
  caCardViewModes[raw.id] = want;
  try { return caView(raw); }
  finally { if(had) caCardViewModes[raw.id] = keep; else delete caCardViewModes[raw.id]; }
}
/* THE CHORDS ROW (Jonathan, 2026-12-17: "fretboard animator needs full chord/power chord switch on it"). A card with
   both chord versions (caHasChordVersions) gets the card's own Chords: Full / Power pair here too, the same strings and
   look (caChordSwitchHtml, app/activities.js). The view opens on what the card shows (caChordMode); a press here
   changes only the view, never the student's stored pick, so the card behind keeps its own choice. fvChordView runs
   `build` with the card's chord mode set to `chords` for the one call and put back at once (as fvCardView does for
   the guitar part); null or a card with one version: the card as it is. */
function fvChordView(raw, chords, build){
  if((chords !== 'full' && chords !== 'power') || typeof caHasChordVersions !== 'function' || !caHasChordVersions(raw) || typeof caChordModes === 'undefined') return build();
  const had = Object.prototype.hasOwnProperty.call(caChordModes, raw.id), keep = caChordModes[raw.id];
  caChordModes[raw.id] = { mode: chords, under: caClassChordDefault() };
  try { return build(); }
  finally { if(had) caChordModes[raw.id] = keep; else delete caChordModes[raw.id]; }
}
/* The Song picker's list (Jonathan, 2026-12-13: "the song list on the fingerboard animation page should only have
   full song versions", "eliminate redundancies"): ONE entry per song, the whole song, as the Songs page has it: each
   Core song's best whole-song card (songsCoreBestCard, its Songs tile) and each library song's main card
   (songsLibSongs); no riff, section, strum or drill card, no second version of a song. Named by the song alone (the
   part of the title before " — "), sorted by that name. The song on screen is always in the list, under its own
   title when it is not a whole song (a riff card's button). */
function fvSongName(a){
  const full = caTitle(a), cut = full.indexOf(' \u2014 ');
  return cut > 0 ? full.slice(0, cut) : full;
}
function fvSongList(){
  const acts = window.CLASS_ACTIVITIES || [];
  const picked = [];
  const add = a => { if(a && a.view === 'card' && a.card && !picked.includes(a)) picked.push(a); };
  if(typeof songsCoreBestCard === 'function') [...new Set(acts.filter(a => a && a.card && a.card.wholeSong && a.journey).map(a => a.journey))].forEach(slug => add(songsCoreBestCard(slug)));
  if(typeof songsLibSongs === 'function') songsLibSongs().forEach(x => add(x.main));
  const seen = new Set(), out = [];
  picked.filter(a => fvCanOpen(a.id)).forEach(a => {
    const name = fvSongName(a), key = (a.card.track || '') + '|' + name.replace(/["\u201c\u201d]/g, '').toLowerCase();
    if(seen.has(key)) return;
    seen.add(key);
    out.push({ id: a.id, title: name });
  });
  const bare = x => x.title.replace(/^["\u201c]/, '');
  out.sort((x, y) => bare(x).localeCompare(bare(y), undefined, { sensitivity: 'base' }));
  const cur = fvS && fvS.id;
  if(cur && !out.some(x => x.id === cur)){
    const a = acts.find(x => x && x.id === cur);
    if(a && fvCanOpen(cur)) out.unshift({ id: cur, title: caTitle(a) });
  }
  return out;
}

/* ── Opening and closing ── */
function fvOpen(id, opts){
  opts = opts || {};
  if(fvS) fvClose();
  const root = document.createElement('div');
  root.id = 'fv-root';
  root.className = 'fv';
  /* THE GAMES STAY IN THE SITE (Jonathan, 2026-12-30): opened as a game (the Games page's Open Chord Practice), the view
     fills the main column with the header and the rail beside it (.fv-in, mainLayerOpen in app/shell.js): a region, not
     a modal. From a song's button it lies over the whole page as before. */
  const inSite = !!opts.game && typeof mainLayerOpen === 'function' && mainLayerOpen(root);
  if(inSite) root.classList.add('fv-in');
  root.setAttribute('role', inSite ? 'region' : 'dialog');
  if(!inSite) root.setAttribute('aria-modal', 'true');
  root.tabIndex = -1;   // a click on the neck keeps the focus in here, so Escape and Space still reach fvKeydown
  root.setAttribute('aria-labelledby', 'fv-title');
  if(!inSite) document.body.appendChild(root);
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  fvS = { root, id, debug: !!opts.debug, reduce, playing: false, audio: null, raf: 0, pos: 0, ended: false,
          stop: FV_DEFAULTS.stop, guitar: FV_DEFAULTS.guitar, part: null, neck: null, ok: null, drawn: null, last: null, listeners: [],
          fromCard: opts.fromCard ? id : null, game: null, inSite,
          loop: FV_DEFAULTS.loop, build: FV_DEFAULTS.build, loopWhole: false, climb: 0, laps: 0, loopT: null, spare: null, leaving: null, hand: [] };
  /* WHAT'S NEXT? (fingerview-game.js): the game's state, and a song it can ask about (the Games card opens on the
     first one in its list). */
  if(opts.game === 'next' && typeof fvGameNew === 'function'){
    fvS.game = fvGameNew();
    const list = fvGameSongs();
    if(!list.some(x => x.id === id) && list.length) id = list[0].id;
  }
  fvListen(document, 'visibilitychange', () => { if(document.hidden) fvStop(); });
  fvListen(window, 'pagehide', () => fvStop());
  fvListen(window, 'gc-langchange', () => { fvStop(); fvRender(); });
  fvListen(root, 'keydown', fvKeydown);
  /* In the site's column the focus can be on the header or the rail (a click there): the keys still play the game. Not
     from a tool popup, which has its own, nor Escape while one is open (it closes the popup). Caught before the page's
     own Escape, which would close Games as well. */
  if(fvS.inSite) fvListen(document, 'keydown', e => {
    if(!fvS || root.contains(e.target) || (e.target.closest && e.target.closest('.tool-popup, input, select, textarea'))) return;
    if(e.key === 'Escape'){ if(document.querySelector('.tool-popup.open, .daily5-overlay, .lq-invite')) return; e.stopPropagation(); }
    fvKeydown(e);
  }, true);
  fvWatchSignOut();
  /* THE TWO-CHORD DRILL (fingerview-game.js): no song; the drill's own layout and clock. */
  if(opts.game === 'drill' && typeof fvDrillNew === 'function'){ fvS.drill = fvDrillNew(opts.pair); fvDrillLoad(); fvRender(); }
  else fvLoadSong(id, opts.part, opts.gpart, false, opts.chords, opts.card);
  if(fvS.debug) fvDebugHook();
}
/* Show song `id` at its start, on Normal, the Guitar switch as the card opens and the part `part` (a section
   number from 1, as &part= gives it; anything else is Whole song); guitar part `gpart` (GUITAR PARTS; &gpart=), else
   the one the card shows; chord version `chords` ('full' / 'power'; THE CHORDS ROW; &chords=), else the one the card
   shows. `keep` (a Part or Chords switch press): the speed, the Guitar switch, the section and LOOP AND BUILD stay.
   `card` (the song's button): the speed, section, Loop and Build its card is on (fvCardState), in place of the
   defaults. */
function fvLoadSong(id, part, gpart, keep, chords, card){
  const s = fvS;
  fvStop();
  s.id = id;
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id);
  const parts = raw ? fvGuitarParts(raw) : [];
  s.gpart = !parts.length ? null : parts.includes(gpart) ? gpart : fvCardPart(raw);
  const two = !!raw && typeof caHasChordVersions === 'function' && caHasChordVersions(raw);
  s.chords = !two ? null : chords === 'full' || chords === 'power' ? chords : caChordMode(raw);
  s.ok = fvCanOpen(id, s.gpart, s.chords);
  if(!keep){
    s.stop = s.ok && s.game && typeof fvGameFirstStop === 'function' ? fvGameFirstStop() : FV_DEFAULTS.stop;   // WHAT'S NEXT?: the slowest stop
    s.guitar = FV_DEFAULTS.guitar;
    s.loop = FV_DEFAULTS.loop;
    s.build = FV_DEFAULTS.build;
    s.loopWhole = false;
    if(s.ok && card && !s.game){ s.stop = card.stop; s.loop = card.loop; s.build = card.build; }
  }
  const sec = keep ? s.part : card ? card.part : null;
  s.part = null;
  if(s.game && typeof fvGameReset === 'function') fvGameReset();
  s.ended = false;
  s.src = null;
  s.loopT = null;
  if(s.ok){
    const n = parseInt(part, 10), secs = s.ok.L.sections;
    if(secs.length > 1 && n >= 1 && n <= secs.length && String(n) === String(part).trim()) s.part = n - 1;
    if(sec != null && secs.length > 1 && sec < secs.length) s.part = sec;
    fvLoopReset();
    s.pos = fvPartFrom() - fvLeadInBars();
    s.hasFull = snippetHasFull(s.ok.L.tr);
    fvSetRootClock();
  }
  fvRender();
}
/* The Part switch (GUITAR PARTS): stop, show that guitar part of the same song at the same section and speed. */
function fvPickGuitarPart(name){
  const s = fvS;
  if(!s || !s.ok || !name || name === s.gpart) return;
  fvLoadSong(s.id, null, name, true, s.chords);
  fvSetAddress();
}
/* The Chords row (THE CHORDS ROW): stop, show the same song in the other chord version at the same section and speed. */
function fvPickChords(mode){
  const s = fvS;
  if(!s || !s.ok || !s.chords || (mode !== 'full' && mode !== 'power') || mode === s.chords) return;
  fvLoadSong(s.id, null, s.gpart, true, mode);
  fvSetAddress();
}
/* The Song picker: stop, show that song, its id in the address without a reload. */
function fvPickSong(id){
  if(!fvS || !id || id === fvS.id) return;
  fvLoadSong(id, null);
  fvSetAddress();
}
/* The Part picker: stop, go to the part's start (one bar of lead-in), its number in the address. */
function fvPickPart(v){
  const s = fvS;
  if(!s || !s.ok) return;
  fvStop();
  const n = parseInt(v, 10);
  s.part = n >= 0 && n < s.ok.L.sections.length ? n : null;
  s.loopWhole = false;
  fvLoopReset();                           // LOOP AND BUILD: the new part is the one that repeats; Whole song plays through
  if(s.game && typeof fvGameReset === 'function') fvGameReset();
  s.pos = fvPartFrom() - fvLeadInBars();
  s.ended = false;
  fvSetRootClock();
  fvDraw(s.pos);
  fvPaintControls(true);
  fvSetAddress();
}
function fvSetAddress(){
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('fv', fvS.id);
    if(fvS.part == null) u.searchParams.delete('part'); else u.searchParams.set('part', String(fvS.part + 1));
    if(!fvS.gpart || fvS.gpart === 'rhythm') u.searchParams.delete('gpart'); else u.searchParams.set('gpart', fvS.gpart);
    if(!fvS.chords) u.searchParams.delete('chords'); else u.searchParams.set('chords', fvS.chords);
    if(!fvS.game) u.searchParams.delete('fvgame'); else u.searchParams.set('fvgame', 'next');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch(e){ /* history not available */ }
}
function fvListen(target, type, fn, capture){
  target.addEventListener(type, fn, !!capture);
  fvS.listeners.push(() => target.removeEventListener(type, fn, !!capture));
}
/* A real sign-out closes the view (not the dev bypass, where Firebase reports no user from the start). */
function fvWatchSignOut(){
  try {
    const real = !(typeof isDevBypassUser === 'function' && isDevBypassUser());
    if(real && typeof auth !== 'undefined' && auth && auth.onAuthStateChanged){
      const off = auth.onAuthStateChanged(u => { if(!u) fvClose(); });
      fvS.listeners.push(() => { try { off(); } catch(e){ /* gone */ } });
    }
  } catch(e){ /* auth not available */ }
}
function fvClose(){
  if(!fvS) return;
  fvStop();
  if(typeof fvVideoHook === 'function') fvVideoHook('close');   // frees a saved video's memory
  const s = fvS;
  fvS = null;
  if(s.game && s.game.timer) clearTimeout(s.game.timer);
  s.listeners.forEach(f => f());
  if(s.inSite) mainLayerClose(s.root);
  else {
    if(s.root && s.root.parentNode) s.root.parentNode.removeChild(s.root);
    if(typeof closeOverlay === 'function') closeOverlay();
  }
  try { delete window.__fv; } catch(e){ /* gone */ }
  /* Drop the flag from the address without a reload, so a reload does not reopen the view. */
  try {
    const u = new URL(window.location.href);
    ['fv', 'fvdebug', 'part', 'gpart', 'chords', 'fvgame'].forEach(k => u.searchParams.delete(k));
    history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash);
  } catch(e){ /* history not available */ }
}

/* ── The song's clock: the card's own speed stops and files ── */
function fvStopInfo(i){
  const L = fvS.ok.L, attrs = pcStopAttrs(fvS.ok.v.card, L.tr, i) || '';
  const rate = parseFloat((/data-rate="([^"]*)"/.exec(attrs) || [])[1]);
  return { slow: /data-slow="1"/.test(attrs), rate: rate > 0 ? rate : 1 };
}
/* The view's root carries the card's data-slow / data-rate / data-guitar, so
   pcLeadShift(root) reads it exactly as it reads a card. */
function fvSetRootClock(){
  const info = fvStopInfo(fvS.stop), d = fvS.root.dataset;
  d.slow = info.slow ? '1' : '';
  d.rate = String(info.rate);
  d.guitar = fvS.hasFull && fvS.guitar ? '1' : '';
  fvS.win = pcWindow(fvS.ok.L, info.slow, d.guitar === '1');
}
/* The part playing, in window bars: Whole song, or one section (all its passes) from its first bar to its last. */
function fvPartFrom(){
  const s = fvS, L = s.ok.L;
  return s.part == null ? 0 : L.sections[s.part].fromBar - L.firstBar;
}
function fvPartTo(){
  const s = fvS, L = s.ok.L;
  if(s.part == null) return s.ok.T.endBars;
  const S = L.sections[s.part];
  return S.fromBar - L.firstBar + S.bars * S.reps;
}
function fvLeadInBars(){ return FV_LEAD_IN_BARS; }
/* File seconds at window bars `b`, on the file playing. snipTimeAtBars() holds
   everything at 0 or more; before bar 0 (the lead-in) the first bar's length
   is carried back, as snipBarsAt() reads that stretch. */
function fvTimeAt(b){
  const w = fvS.win;
  if(b >= 0) return snipTimeAtBars(w, b);
  return w.edges[0] + b * (w.edges[1] - w.edges[0]);
}
/* Real seconds per bar near here (for the travel, trail and pulse lengths). */
function fvSecPerBar(){
  const w = fvS.win;
  return (w && w.bar > 0 ? w.bar : 2) / pcRate(fvS.root);
}
/* The seconds of the bar `bars` falls in: on a track whose meter changes (METER CHANGES, app/cards.js) a 6/8 bar is
   shorter than a 4/4 one; one meter, the average bar (fvSecPerBar), as before. */
function fvSecPerBarAt(bars){
  const w = fvS.win, e = w && w.edges, i = Math.floor(bars + 1e-9);
  if(!fvS.ok || !trackMeterMixed(fvS.ok.L.tr) || !Array.isArray(e) || !(i >= 0 && i + 1 < e.length)) return fvSecPerBar();
  return (e[i + 1] - e[i]) / pcRate(fvS.root);
}

/* ── Play, pause, the ways out ── */
function fvPlay(){
  if(!fvS || !fvS.ok) return;
  if(fvS.drill){ if(typeof fvDrillPlay === 'function') fvDrillPlay(); return; }   // THE TWO-CHORD DRILL: its own clock
  if(window.coachMicLive) return;          // never play into a live mic (pcStart's guard)
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();   // the site's one-sound rule; calls fvStop() too
  if(!fvS || (fvS.game && fvS.game.q)) return;   // WHAT'S NEXT?: a question is up
  if(fvS.loopT && fvS.pos >= fvPartTo() - 1e-6 && fvS.pos < fvPartTo() + 0.5){ fvS.pos = Math.max(fvPartFrom(), fvS.pos - fvS.loopT.len); fvS.laps++; }   // LOOP AND BUILD: paused as the lap came round
  if(fvS.ended || (fvS.game && fvS.game.over) || fvS.pos >= fvPartTo() - 1e-6 || fvS.pos < fvPartFrom() - fvLeadInBars() - 1e-6){
    fvS.pos = fvPartFrom() - fvLeadInBars(); fvS.ended = false; fvS.laps = 0;
    if(fvS.game && typeof fvGameReset === 'function') fvGameReset();
  }
  fvSetRootClock();
  const s = fvS, from = s.pos, d = s.root.dataset;
  const src = snippetSrc(s.ok.L.tr, d.slow === '1', d.guitar === '1');
  /* A song that needs sign-in (SONG FILES): load it first, then the same press again (pcStart's gate). */
  if(songFileNeedsLoad(src)){ s.src = src; songFileWaitThen(s.root, src, () => fvPlay(), fvWaitUi()); return; }
  s.src = src;
  const audio = fvNewAudio();
  audio.src = s.src;
  slowestApplyRate(audio, pcRate(s.root));
  s.audio = audio;
  s.playing = true;
  const begin = () => {
    if(fvS !== s || s.audio !== audio) return;
    /* Heard bars `from` = the file at fvTimeAt(from) less the lead shift (THE LEAD). */
    try { audio.currentTime = Math.max(0, fvTimeAt(from) - pcLeadShift(s.root)); } catch(e){ /* not seekable yet */ }
    audio.play().catch(() => {});
    fvSparePark();                         // LOOP AND BUILD: the lap's own element, loading while this one plays
    if(!s.raf) s.raf = requestAnimationFrame(fvFrame);
  };
  if(audio.readyState >= 1) begin();
  else audio.addEventListener('loadedmetadata', begin, { once: true });
  fvPaintControls();
}
/* One <audio> element of the view's. The one playing that fails stops the song and says so; a lap's spare that fails is
   only dropped (the lap seeks instead). */
function fvNewAudio(){
  const s = fvS, el = new Audio();
  el.preload = 'auto';
  el.loop = false;
  el.addEventListener('error', () => {
    if(fvS !== s) return;
    if(s.spare === el) s.spare = null;
    else if(s.leaving === el) s.leaving = null;
    else if(s.audio === el){ fvStop(); if(typeof songLoadFailed === 'function') songLoadFailed(); }
  }, { once: true });
  return el;
}
function fvFrame(){
  const s = fvS;
  if(!s) return;
  s.raf = 0;
  if(!s.playing || !s.audio) return;
  if(s.loopT && !fvLapTick()) return;      // LOOP AND BUILD: the part comes round again
  const a = s.audio;
  const bars = snipBarsAt(s.win, a.currentTime + pcLeadShift(s.root));
  if(!s.loopT && (bars >= fvPartTo() || a.ended)){
    fvStop();
    s.pos = fvPartTo();
    s.ended = true;
    fvDraw(s.pos);
    fvPaintControls();
    if(s.game && typeof fvGameEnd === 'function') fvGameEnd();
    return;
  }
  /* While a seek is still landing, keep the place the element was sent to. */
  if(!a.seeking) s.pos = bars;
  if(s.game && typeof fvGameTick === 'function' && fvGameTick(s.pos)) return;   // WHAT'S NEXT?: stopped for a question
  fvDraw(s.pos);
  s.raf = requestAnimationFrame(fvFrame);
}
/* Stops every sound and the frame loop; keeps the place. The site's
   silencers call it (stopCardAudio, app/audio-ui.js). */
function fvStop(){
  const s = fvS;
  if(!s) return;
  if(s.waiting) songFileCancelWait();   // a song still loading for the view: its wait ends here too
  if(typeof fvVideoHook === 'function') fvVideoHook('stop');   // a video being saved is thrown away (fingerview-video.js, teacher only)
  const was = s.playing;
  s.playing = false;
  fvLapCancel();
  if(s.raf){ cancelAnimationFrame(s.raf); s.raf = 0; }
  if(s.drill && typeof fvDrillHalt === 'function') fvDrillHalt();   // THE TWO-CHORD DRILL: its scheduled clicks
  if(s.audio){ fvDropAudio(s.audio); s.audio = null; }
  if(typeof killRingingPlucks === 'function') { try { killRingingPlucks(); } catch(e){ /* not loaded */ } }
  if(was && s.root && s.root.isConnected){ fvDraw(s.pos); fvPaintControls(); }
}
function fvDropAudio(el){ try { el.pause(); el.removeAttribute('src'); el.load(); } catch(e){ /* gone */ } }
function fvToggle(){
  if(!fvS) return;
  if(fvS.playing || fvS.waiting) fvStop(); else fvPlay();
}
/* The Play button while a private song loads: it reads as playing, and a press cancels the load. */
function fvWaitUi(){
  const s = fvS;
  const set = on => { if(fvS === s){ s.waiting = on; fvPaintControls(); } };
  return { wait: () => set(true), done: () => set(false) };
}
function fvStartOver(){
  if(!fvS || !fvS.ok) return;
  if(fvS.drill){ if(typeof fvDrillStartOver === 'function') fvDrillStartOver(); return; }
  fvStop();
  if(fvS.game && typeof fvGameReset === 'function') fvGameReset();
  fvLoopReset();                           // LOOP AND BUILD: round 1 again, at the slowest speed with Build up speed on
  fvS.pos = fvPartFrom() - fvLeadInBars();
  fvS.ended = false;
  fvPlay();
}
/* A speed or Guitar change keeps the place in the song: same bar, the new file or rate. */
function fvRetrack(){
  if(!fvS || !fvS.ok) return;
  const was = fvS.playing || fvS.waiting;
  if(was) fvStop();
  fvSetRootClock();
  if(was) fvPlay(); else { fvDraw(fvS.pos); fvPaintControls(); }
}
/* Never while a video is being saved (its controls are off; this holds if one is reached anyway). A speed picked by hand
   turns Build up speed off and leaves Loop on (LOOP AND BUILD: the card's take-over rule). */
function fvSetStop(i){ if(!fvS || fvS.recording || fvS.stop === i) return; fvS.build = false; fvS.stop = i; fvRetrack(); }
function fvSetGuitar(on){ if(!fvS || fvS.recording || fvS.guitar === on) return; fvS.guitar = on; fvRetrack(); }
/* ── LOOP AND BUILD: Loop this part and Build up speed ──
   (Jonathan, 2026-12-31: "Build 1 to 4".) The song card's two switches (app/cards-loop.js), its look, strings and rules:
     Loop this part   the section picked repeats until the switch is turned off. With Whole song picked it is the section
                      playing (or shown) now, and the Section list says which; turned off, the list goes back to Whole
                      song and the song goes on. Picking Whole song turns it off. A song of one section repeats whole.
     Build up speed   turns Loop on and starts the section at the slowest speed; after every PC_BUILD_LAPS rounds it moves
                      one stop up the speed control until Normal, then keeps looping. The line under the switches says
                      the round. Pause and Play keep the round; Start over starts the climb again. A speed picked by hand
                      turns it off and leaves Loop on (the card's third switch, Stay at this speed, is not needed here).
   Both are off when the view opens, unless its card has them on (fvCardState). Not in the games. Nothing is stored.
   THE LAP has no gap: a second <audio> waits at the section's first bar and overlaps the first by PC_SPARE_START, as
   the card's does (THE SPARE, app/cards.js); with none ready the song seeks.
   THE PICTURE knows it repeats: fvLoopTimeline() is the song up to the section and then the section over and over, so
   near the end the TAB, the dark dots, the glide and the Next chart already show the section's first notes. The place
   drawn is the place in the song plus whole rounds (fvLoopAt); past `n` rounds every round looks the same, so it stays
   on round n. */
/* The speed control's stops, slowest first: the four of the slider, or the two-way switch's Slower and Normal. */
function fvStops(){ return fvS.ok.v.card.slowest || pcOneFile(fvS.ok.L.tr) ? [0, 1, 2, 3] : [1, 3]; }
/* The section at window bars `b`. */
function fvSecAt(b){
  const L = fvS.ok.L;
  let k = 0;
  L.sections.forEach((S, i) => { if(S.fromBar - L.firstBar <= b + 1e-6) k = i; });
  return k;
}
function fvLoopTimeline(){
  const s = fvS, L = s.ok.L, from = fvPartFrom(), len = fvPartTo() - from, n = Math.max(1, Math.ceil(8 / len));   // 8 bars of rounds each side: more than the TAB or a camera looks at
  const own = s.part == null ? L.sections : [L.sections[s.part]], secs = s.part == null ? [] : L.sections.slice(0, s.part);
  for(let k = 0; k <= 2 * n; k++) own.forEach(S => secs.push(Object.assign({}, S, { fromBar: S.fromBar + k * len })));
  return { T: FV_CORE.fvTimeline({ firstBar: L.firstBar, tr: L.tr, sections: secs }, { chords: typeof CHORD_DIAGRAMS !== 'undefined' ? CHORD_DIAGRAMS : null }), from, len, n };
}
/* The timeline the picture reads, the place in it of window bars `pos`, and the song's own bar at a place in it. A video
   being saved is one time through (fingerview-video.js): the song's own. */
function fvT(){ const s = fvS; return s.loopT && !s.recording ? s.loopT.T : s.ok.T; }
function fvLoopAt(pos){ const s = fvS, lp = s.loopT; return lp && !s.recording ? pos + Math.min(s.laps, lp.n) * lp.len : pos; }
function fvLoopBar(b){
  const lp = fvS.loopT;
  return lp && !fvS.recording && b > lp.from ? b - Math.floor((b - lp.from) / lp.len + 1e-9) * lp.len : b;
}
/* Round 1 of the part now picked (a new song, part or version; Start over). */
function fvLoopReset(){
  const s = fvS;
  if(s.part == null && s.ok.L.sections.length > 1) s.loop = s.build = false;
  s.laps = 0;
  if(s.build){ s.stop = fvStops()[0]; s.climb = 0; }
  s.loopT = s.loop && !s.game && !s.drill ? fvLoopTimeline() : null;
}
function fvSetLoop(on){
  const s = fvS;
  if(!s || !s.ok || s.recording || s.game || s.drill || s.loop === on) return;
  s.loop = on;
  if(on){
    if(s.part == null && s.ok.L.sections.length > 1){ s.part = fvSecAt(Math.min(s.pos, s.ok.T.endBars - 0.01)); s.loopWhole = true; }
    s.laps = 0;
    s.loopT = fvLoopTimeline();
    if(s.ended){ s.pos = fvPartFrom() - fvLeadInBars(); s.ended = false; }
    fvSparePark();
  } else {
    s.build = false;
    if(s.loopWhole) s.part = null;
    s.loopWhole = false;
    s.loopT = null;
    fvLapCancel();
  }
  if(!s.playing) fvDraw(s.pos);
  fvPaintControls();
}
function fvSetBuild(on){
  const s = fvS;
  if(!s || !s.ok || s.recording || s.game || s.drill || s.build === on) return;
  if(!on){ s.build = false; fvLapCancel(); fvSparePark(); fvPaintControls(); return; }
  fvSetLoop(true);
  const was = s.playing || s.waiting;
  fvStop();
  s.build = true;
  fvLoopReset();
  s.pos = fvPartFrom() - fvLeadInBars();
  s.ended = false;
  fvSetRootClock();
  if(was) fvPlay(); else { fvDraw(s.pos); fvPaintControls(); }
}
/* The round coming up: { stop, up (one stop faster), rate, src, win }. */
function fvLapNext(){
  const s = fvS, stops = fvStops(), faster = stops[stops.indexOf(s.stop) + 1];
  const up = s.build && s.climb + 1 >= PC_BUILD_LAPS && faster !== undefined;
  const stop = up ? faster : s.stop, info = fvStopInfo(stop), guitar = s.root.dataset.guitar === '1';
  return { stop, up, rate: info.rate, src: snippetSrc(s.ok.L.tr, info.slow, guitar), win: pcWindow(s.ok.L, info.slow, guitar) };
}
function fvSparePark(){
  const s = fvS;
  if(!s || !s.playing || !s.audio || !s.loopT || s.leaving) return;
  const nx = fvLapNext();
  if(songFileNeedsLoad(nx.src)) return;    // a private song's next file, not on this device yet: the lap loads it (fvLapTick)
  const sp = s.spare || (s.spare = fvNewAudio());
  slowestApplyRate(sp, nx.rate);
  /* Where it waits is read when the file is in, not when it was asked for. */
  const seek = () => { if(fvS === s && s.spare === sp && s.loopT){ try { sp.currentTime = snipTimeAtBars(fvLapNext().win, s.loopT.from); } catch(e){ /* the lap seeks instead */ } } };
  if(!twinSrcIs(sp, nx.src)){ sp.addEventListener('loadedmetadata', seek, { once: true }); sp.src = nx.src; sp.load(); }
  else if(sp.readyState >= 1) seek();
}
function fvSpareReady(nx){
  const sp = fvS.spare;
  return !!sp && twinSrcIs(sp, nx.src) && sp.readyState >= 3 && !sp.seeking && Math.abs(sp.currentTime - snipTimeAtBars(nx.win, fvS.loopT.from)) < 0.05;
}
/* Every frame of a looping part (pcFrame's lap, app/cards.js). False: this frame is over (the song stopped to load). */
function fvLapTick(){
  const s = fvS, old = s.audio, end = fvTimeAt(fvPartTo()), left = (end - old.currentTime) / (old.playbackRate || 1);
  if(s.leaving || left > PC_LAP_LEAD) return true;
  if(!old.ended && fvSpareReady(fvLapNext())){
    s.leaving = old;
    s.hand = [setTimeout(() => {
      if(fvS !== s || s.leaving !== old) return;
      const nx = fvLapNext(), sp = s.spare;
      if(!fvSpareReady(nx)){ s.leaving = null; return; }
      slowestApplyRate(sp, nx.rate);
      sp.play().catch(() => {});
      s.audio = sp; s.spare = null;
      fvLapDone(nx);
    }, Math.max(0, (left - PC_SPARE_START) * 1000)), setTimeout(() => {
      if(fvS !== s || s.leaving !== old) return;
      s.leaving = null;
      if(s.audio === old) return;          // the spare never started: the seek below
      try { old.pause(); } catch(e){ /* gone */ }
      s.spare = old;
      fvSparePark();
    }, Math.max(0, left * 1000 - 4))];
    return true;
  }
  if(left > 0.02 && !old.ended) return true;
  const nx = fvLapNext(), same = twinSrcIs(old, nx.src);
  if(!same){                               // the next speed is another file and it is not ready: start it at the section
    fvStop();
    fvLapDone(nx);
    s.pos = s.loopT.from - (songFileNeedsLoad(nx.src) ? fvLeadInBars() : 0);   // it has to download first: a silence, so a lead-in as on any Play
    fvPlay();
    return false;
  }
  try { old.currentTime = snipTimeAtBars(nx.win, s.loopT.from); } catch(e){ /* tried again next frame */ }
  slowestApplyRate(old, nx.rate);
  if(old.paused) old.play().catch(() => {});
  fvLapDone(nx);
  fvSparePark();
  return true;
}
function fvLapDone(nx){
  const s = fvS;
  s.laps++;
  s.climb = nx.up ? 0 : s.climb + 1;
  if(nx.up){ s.stop = nx.stop; fvSetRootClock(); }
  s.src = nx.src;
  if(s.build) fvPaintControls();
}
/* No lap coming: the two timers, the element on its way out and the spare. */
function fvLapCancel(){
  const s = fvS;
  (s.hand || []).forEach(clearTimeout);
  s.hand = [];
  if(s.leaving && s.leaving !== s.audio) fvDropAudio(s.leaving);
  s.leaving = null;
  if(s.spare){ const sp = s.spare; s.spare = null; fvDropAudio(sp); }
}
/* "Round 1 of 2 at Slowest", the card's own line (pcLoopStatus), while Build up speed is on. */
function fvRoundText(){
  const s = fvS;
  if(!s.build) return '';
  const stops = fvStops(), v = { n: s.climb + 1, total: PC_BUILD_LAPS, speed: t(['ca.cardSlowest', 'ca.cardSlower', 'ca.cardSlow', 'ca.cardNormal'][s.stop]) };
  return t(s.stop === stops[stops.length - 1] ? 'pc.lapAt' : 'pc.lapOf', v);
}
/* What the song's card is on (its button was pressed: fvLaunchFromCard, before the card's song is stopped): the speed
   stop, the section, Loop and Build. The section is the lit button's; the first one counts only with Loop on (it is lit
   on a card nobody has touched, whose Play is the whole song), and a song that has played to its end is the whole song.
   null: the defaults. */
function fvCardState(id){
  const root = [...document.querySelectorAll('.pc')].find(r => r.dataset.id === id && r.getClientRects().length);
  if(!root) return null;
  const range = root.querySelector('.pc-speed-range'), two = root.querySelector('.pc-player .pc-speed:not(.pc-guitar)');
  const cur = root.querySelector('.pc-sec.cur[data-sec]'), line = root.querySelector('.pc-status');
  const loop = !!cur && root.dataset.loop === '1', sec = cur ? Number(cur.dataset.sec) || 0 : 0;
  const first = !sec && (!loop || root.dataset.release === '1'), over = !loop && !!line && line.textContent === t('ca.cardSongEnd');
  const part = first || over ? null : sec;
  return { stop: range ? Number(range.value) : two && two.getAttribute('aria-checked') === 'false' ? 1 : 3,
           part, loop: part != null && loop, build: part != null && loop && root.dataset.build === '1' && root.dataset.hold !== '1' };   // Stay at this speed: a plain loop at the card's speed
}
/* Back one / Next one: pause, move to that note's or chord's start, show it, sound it once through playNote().
   A chord is the card's own notes (its midi list), strummed from the lowest string up as strumChord() does. In a part
   that repeats (LOOP AND BUILD) a step past either end comes round to the other. */
function fvStepBy(dir){
  if(!fvS || !fvS.ok || fvS.game || fvS.drill) return;   // WHAT'S NEXT?: a step would show the answer
  fvStop();
  const T = fvT(), lp = fvS.loopT;
  let i = FV_CORE.fvStep(T, fvLoopAt(fvS.pos), dir);
  /* In a part that repeats: on from its lead-in is its first note, back from its first note is its last. */
  if(lp && (i < 0 || T.events[i].at < lp.from - 1e-6)){
    if(dir < 0) fvS.laps = lp.n;
    i = FV_CORE.fvStep(T, dir > 0 ? lp.from - 1e-3 : fvLoopAt(Math.max(fvS.pos, lp.from)), dir);
  }
  if(i < 0 || (lp && T.events[i].at < lp.from - 1e-6)) return;   // a part where nothing is played
  const ev = T.events[i];
  fvS.pos = fvLoopBar(ev.at);
  if(lp) fvS.laps = Math.round((ev.at - fvS.pos) / lp.len);
  fvS.ended = false;
  if(!window.coachMicLive) fvSound(ev);
  fvDraw(fvS.pos);
  fvPaintControls(true);
}
function fvSound(ev){
  /* LEAD TECHNIQUE: a note with a bend, vibrato, hammer-on, pull-off or slide sounds through playNoteShaped()
     (LEAD SOUNDS, app/audio-ui.js), its length and beat at the current speed. */
  if(ev.kind === 'note' && ev.tech && typeof playNoteShaped === 'function'){
    const spb = fvSecPerBarAt(ev.at), tc = ev.tech, shape = {};
    ['bend', 'release', 'prebend', 'vibrato', 'into', 'mute'].forEach(k => { if(tc[k] !== undefined) shape[k] = tc[k]; });
    if(tc.from) shape.from = tc.from.midi;
    playNoteShaped(ev.midi[0], shape, null, 0, ev.len * spb, pcRate(fvS.root), spb / (ev.bpb > 0 ? ev.bpb : fvS.ok.T.bpb));   // the event's own meter (METER CHANGES)
    return;
  }
  if(ev.kind !== 'chord'){ ev.midi.forEach(m => playNote(m, null)); return; }
  const midis = ev.midi.slice().sort((a, b) => a - b);
  if(!midis.length) return;
  const ctx = getAudioCtx(), t0 = ctx.currentTime, g = chordGain(midis.length, true);
  midis.forEach((m, k) => playNote(m, g, t0 + k * FV_STRUM_SEC));
}
function fvKeydown(e){
  if(!fvS) return;
  if(document.querySelector('.daily5-overlay, .lq-invite')) return;   // a pop-up over the view (a live game's invite) has the keys
  if(e.key === 'Escape' && fvS.inSite && document.querySelector('.tool-popup.open')) return;   // it closes the popup only (fab-tools.js)
  if(e.key === 'Escape'){ e.preventDefault(); fvClose(); return; }
  if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const onArrows = e.target && e.target.matches && e.target.matches('select, input') && /^Arrow/.test(e.key);   // a list or the speed slider moves itself
  if(onArrows) return;
  if(fvS.game && typeof fvGameKey === 'function' && fvGameKey(e)) return;   // WHAT'S NEXT?: 1, 2, 3 answer
  const onButton = e.target && e.target.closest && e.target.closest('button, select, input');
  if((e.key === ' ' || e.key === 'Spacebar') && !onButton){ e.preventDefault(); fvToggle(); return; }
  if(e.key === 'ArrowLeft'){ e.preventDefault(); fvStepBy(-1); return; }
  if(e.key === 'ArrowRight'){ e.preventDefault(); fvStepBy(1); return; }
  if(e.key.toLowerCase() === 'l' && !e.shiftKey && !(e.target && e.target.matches && e.target.matches('select, input'))){ e.preventDefault(); fvSetLoop(!fvS.loop); }   // the card's key for Loop this part
}

/* ── The page around the stage ── */
/* Once per opening: focus on `first`. Over the whole page it is a modal (openOverlay); in the site's column only the
   focus moves (mainLayerOpen has made what is under it inert). */
function fvTakeFocus(first){
  const s = fvS;
  if(s.overlayOpen) return false;
  if(s.inSite){ if(first) first.focus({ preventScroll: true }); }
  else if(typeof openOverlay === 'function') openOverlay(s.root, first);
  else return false;
  s.overlayOpen = true;
  return true;
}
function fvEsc(s){ return typeof escHtml === 'function' ? escHtml(s) : String(s); }
function fvRender(){
  const s = fvS;
  if(!s) return;
  if(s.drill && typeof fvDrillRender === 'function'){ fvDrillRender(); return; }   // THE TWO-CHORD DRILL
  const close = `<button type="button" class="fv-close" data-act="close">${fvEsc(t('gate.closeAria'))}</button>`;
  if(!s.ok){
    s.root.innerHTML = `<div class="fv-box fv-cant"><div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(t('fv.title'))}</h2>${close}</div>`
      + `<p class="fv-cant-line">${fvEsc(t('fv.cantOpen'))}</p></div>`;
    fvWire();
    fvTakeFocus(s.root.querySelector('.fv-close'));
    return;
  }
  /* The speed and Guitar controls are the play-along card's own (pcSpeed3Html / pcSpeedSwitchHtml / pcGuitarSwitchHtml,
     app/cards.js), the same look (Jonathan, 2026-12-12: "make the speed selector look like the play along. no need for
     different looks"). Their inline handlers look for a card (.pc) and do nothing here; fvWire() listens instead. */
  const tr = s.ok.L.tr, card = s.ok.v.card;
  const speed = (card.slowest || pcOneFile(tr)) ? pcSpeed3Html(tr, true, card, false, s.stop) : pcSpeedSwitchHtml(true, false);
  const guitar = s.hasFull ? pcGuitarSwitchHtml() : '';
  /* LOOP AND BUILD: the card's own two switches (pcLoopHtml, app/cards-loop.js), as a plain card draws them; fvWire()
     listens. Its third switch, Stay at this speed, stays hidden. */
  const loop = s.game ? '' : `<div class="fv-loop">${pcLoopHtml(Object.assign({}, s.ok.L, { rounds: null, release: false }), false)}<p class="fv-round" role="status"></p></div>`;
  const T = s.ok.T;
  /* The legend: only the lines this song uses (code-hygiene rule 5). */
  const notes = T.events.filter(e => e.kind === 'note'), chords = T.events.filter(e => e.kind === 'chord');
  const hasOpen = T.events.some(e => e.kind !== 'rest' && e.places.some(p => p.f === 0));
  const legendKeys = [];
  if(chords.some(e => e.fingers)) legendKeys.push('fv.legend.fingers');
  if(hasOpen) legendKeys.push('fv.legend.open');
  if(chords.some(e => e.muted.length)) legendKeys.push('fv.legend.x');
  if(notes.some(e => e.tech && e.tech.mute)) legendKeys.push('fv.legend.mute');
  if(notes.length > 1) legendKeys.push('fv.legend.ring');
  if(T.changes > 0 && chords.length) legendKeys.push('fv.legend.rings');
  const legend = legendKeys.map(k => `<li>${fvEsc(t(k))}</li>`).join('');
  const chordSteps = T.hasChords && !T.hasNotes;
  const game = !!s.game && typeof fvGameHtml === 'function';   // WHAT'S NEXT? (fingerview-game.js)
  const songs = game ? fvGameSongs() : fvSongList();
  const songPick = `<label class="fv-pick"><span class="fv-lab">${fvEsc(t('fv.song'))}</span><select class="fv-select" data-pick="song">`
    + songs.map(x => `<option value="${fvEsc(x.id)}"${x.id === s.id ? ' selected' : ''}>${fvEsc(x.title)}</option>`).join('') + `</select></label>`;
  const secs = s.ok.L.sections;
  const partPick = secs.length > 1
    ? `<label class="fv-pick"><span class="fv-lab">${fvEsc(t('fv.part'))}</span><select class="fv-select" data-pick="part">`
      + `<option value=""${s.part == null ? ' selected' : ''}>${fvEsc(t('fv.partWhole'))}</option>`
      + secs.map((S, i) => `<option value="${i}"${s.part === i ? ' selected' : ''}>${fvEsc(tf(S.s, 'label') || String(i + 1))}</option>`).join('') + `</select></label>`
    : '';
  /* GUITAR PARTS: the card's own Part switch, the same look (the card's .ca-part-row, its strings). */
  const gparts = fvGuitarParts(s.ok.a);
  const gpartRow = gparts.length
    ? `<div class="ca-part-row fv-gparts" role="group" aria-label="${fvEsc(t('ca.partSwitch'))}"><span class="ca-switch-label" aria-hidden="true">${fvEsc(t('ca.partSwitch'))}</span>`
      + gparts.map(n => `<button type="button" class="snip-toggle${n === s.gpart ? ' on' : ''}" aria-pressed="${n === s.gpart ? 'true' : 'false'}" data-gpart="${n}">${fvEsc(t(n === 'rhythm' ? 'ca.viewRhythm' : caCardViewLabel(gparts, n)))}</button>`).join('')
      + `</div>`
    : '';
  /* THE CHORDS ROW: the card's own pair, the same look (.ca-chords-row) and strings, in the heading beside the Song
     picker (it changes which song is drawn, and the controls column has no height to spare at 1366x657). */
  const chordRow = s.chords
    ? `<div class="ca-chord-switch ca-chords-row fv-chords" role="group" aria-label="${fvEsc(t('ca.chordVersion'))}"><span class="ca-switch-label" aria-hidden="true">${fvEsc(t('ca.chordVersion'))}</span>`
      + ['full', 'power'].map(m => `<button type="button" class="snip-toggle${m === s.chords ? ' on' : ''}" aria-pressed="${m === s.chords ? 'true' : 'false'}" data-chords="${m}">${fvEsc(t(m === 'power' ? 'ca.chordPower' : 'ca.chordFull'))}</button>`).join('')
      + `</div>`
    : '';
  s.root.innerHTML = `<div class="fv-box">`
    /* The heading is the view's name: the Song picker beside it names the song (2026-12-13, "eliminate redundancies":
       the song's title was there twice). */
    + `<div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(t(game ? 'fvg.title' : 'fv.title'))}</h2>${chordRow}${songPick}${partPick}${close}</div>`
    + `<div class="fv-main">`
    +   `<div class="fv-stagecol"><canvas class="fv-stage" width="${FV_STAGE.W}" height="${FV_STAGE.H}" role="img" aria-label="${fvEsc(t('fv.stageName'))}"></canvas>${game ? fvGameHtml() : ''}`
    +   `<p class="fv-now" aria-live="off"></p></div>`
    +   `<div class="fv-ctrls">`
    +     gpartRow
    +     `<p class="fv-dir">${fvEsc(t(game ? 'fvg.directions' : T.hasChords ? 'fv.directions.chords' : 'fv.directions.riff'))}</p>`
    +     `<div class="fv-row"><button type="button" class="fv-play" data-act="play"></button><button type="button" class="fv-btn" data-act="over">${fvEsc(t('rep.startOver'))}</button></div>`
    +     `<div class="sf-line" role="status"></div>`
    +     `<div class="fv-speed">${speed}${guitar}</div>${loop}`
    +     (game ? fvGameScoreHtml() : `<div class="fv-row"><button type="button" class="fv-btn" data-act="prev">&#x2190; ${fvEsc(t(chordSteps ? 'fv.prevChord' : 'fv.prevNote'))}</button><button type="button" class="fv-btn" data-act="next">${fvEsc(t(chordSteps ? 'fv.nextChord' : 'fv.nextNote'))} &#x2192;</button></div>`)
    +     (legend ? `<ul class="fv-legend">${legend}</ul>` : '')
    +     (fvTeacher() ? `<div class="fv-video"></div>` : '')
    +   `</div>`
    + `</div></div>`;
  s.canvas = s.root.querySelector('.fv-stage');
  s.g = s.canvas.getContext('2d');
  s.paint = null;   // the still layers belong to the old canvas
  fvWire();
  /* Save video: the teacher's account only. A literal name, so tools/lint.mjs and tools/never-blocks.mjs find it. */
  if(fvTeacher()) loadScriptOnce('fingerview-video.js').then(() => { if(fvS === s && typeof fvVideoMount === 'function') fvVideoMount(); }).catch(() => { /* the view works without it */ });
  fvBuildNeck(() => { if(fvS === s) fvDraw(s.pos); });
  fvDraw(s.pos);
  fvPaintControls();
  if(!fvTakeFocus(s.root.querySelector('.fv-play'))){ const p = s.root.querySelector('.fv-play'); if(p) try { p.focus({ preventScroll: true }); } catch(e){ p.focus(); } }
}
/* The teacher's account or the dev bypass: a gate previewer that is not a guest (a guest link's visitor is a gate
   previewer too, app/guest.js, and gets no Save video). */
function fvTeacher(){ try { return isGatePreviewer() && !isGuestUser(); } catch(e){ return false; } }
function fvWire(){
  fvS.root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', fvAct));
  const range = fvS.root.querySelector('.fv-speed .pc-speed-range');
  if(range) range.addEventListener('change', () => fvSetStop(parseInt(range.value, 10)));
  const two = fvS.root.querySelector('.fv-speed .pc-speed:not(.pc-guitar)');
  if(two) two.addEventListener('click', () => fvSetStop(fvS.stop === 3 ? 1 : 3));
  const gtr = fvS.root.querySelector('.fv-speed .pc-guitar');
  if(gtr) gtr.addEventListener('click', () => fvSetGuitar(!fvS.guitar));
  const sw = (name, fn) => { const b = fvS.root.querySelector(`.fv-loop [data-loop-sw="${name}"]`); if(b) b.addEventListener('click', fn); };
  sw('loop', () => fvSetLoop(!fvS.loop));
  sw('build', () => fvSetBuild(!fvS.build));
  fvS.root.querySelectorAll('[data-gpart]').forEach(b => b.addEventListener('click', () => fvPickGuitarPart(b.dataset.gpart)));
  fvS.root.querySelectorAll('[data-chords]').forEach(b => b.addEventListener('click', () => fvPickChords(b.dataset.chords)));
  fvS.root.querySelectorAll('[data-pick]').forEach(sel => sel.addEventListener('change', e => {
    const el = e.currentTarget;
    if(el.dataset.pick === 'song') fvPickSong(el.value); else fvPickPart(el.value === '' ? null : el.value);
  }));
}
function fvAct(e){
  const b = e.currentTarget, act = b.dataset.act;
  if(act === 'close') fvClose();
  else if(act === 'play') fvToggle();
  else if(act === 'over') fvStartOver();
  else if(act === 'prev') fvStepBy(-1);
  else if(act === 'next') fvStepBy(1);
}
/* The controls' state. Never called per frame: only when something changes. */
function fvPaintControls(stepped){
  const s = fvS;
  if(!s || !s.ok || !s.root.isConnected) return;
  if(s.drill){ if(typeof fvDrillPaint === 'function') fvDrillPaint(); return; }   // THE TWO-CHORD DRILL
  if(typeof fvVideoPaint === 'function' && fvVideoPaint()) return;   // a video is being saved: its panel only
  const q = sel => s.root.querySelector(sel);
  const play = q('.fv-play');
  if(play){
    const on = s.playing || !!s.waiting;
    play.innerHTML = (on ? '' : '&#x25B6; ') + fvEsc(t(on ? 'qs.pause' : 'ca.cardPlay'));
    play.classList.toggle('playing', on);
    play.disabled = !!(s.game && s.game.q);   // WHAT'S NEXT?: a question is up
  }
  /* The card's controls, painted the way the card paints them (pcSpeedShow, pcSetSpeed, pcSetGuitar). */
  const range = q('.fv-speed .pc-speed-range');
  if(range && parseInt(range.value, 10) !== s.stop){ range.value = String(s.stop); pcSpeedShow(range); }
  const sw = (b, on) => {
    if(!b) return;
    b.setAttribute('aria-checked', String(on));
    const labs = b.querySelectorAll('.pc-speed-lab');
    if(labs[0]) labs[0].classList.toggle('on', !on);
    if(labs[1]) labs[1].classList.toggle('on', on);
  };
  sw(q('.fv-speed .pc-speed:not(.pc-guitar)'), s.stop === 3);
  sw(q('.fv-speed .pc-guitar'), s.guitar);
  /* LOOP AND BUILD: the two switches, the section that repeats in the Section list, and the round. */
  const loopSw = (name, on) => { const b = q(`.fv-loop [data-loop-sw="${name}"]`); if(b) b.setAttribute('aria-checked', String(on)); };
  loopSw('loop', s.loop);
  loopSw('build', s.build);
  const partSel = q('[data-pick="part"]'), partVal = s.part == null ? '' : String(s.part);
  if(partSel && partSel.value !== partVal) partSel.value = partVal;
  const round = q('.fv-round'), roundText = fvRoundText();
  if(round && round.textContent !== roundText) round.textContent = roundText;
  const T = s.ok.T, prev = q('[data-act="prev"]'), next = q('[data-act="next"]');
  /* While the song plays a press pauses it and steps from where it is, so both stay on. */
  if(prev) prev.disabled = !s.playing && !s.loopT && FV_CORE.fvStep(T, s.pos, -1) < 0;
  if(next) next.disabled = !s.playing && !s.loopT && FV_CORE.fvStep(T, s.pos, 1) < 0;
  const now = q('.fv-now');
  if(now) now.setAttribute('aria-live', s.playing ? 'off' : 'polite');
  if(stepped && now) now.textContent = fvNowText(s.last);
  if(s.game && typeof fvGamePaint === 'function') fvGamePaint();
}
function fvStringName(si){
  return t(['fret.stringLowE', 'fret.stringA', 'fret.stringD', 'fret.stringG', 'fret.stringB', 'fret.stringHighE'][si]);
}
/* The "now" line: what is sounding, in words. */
function fvNowText(st){
  if(!st || st.cur < 0) return '';
  const ev = fvT().events[st.cur], p = ev.places[0];
  if(ev.kind === 'chord') return ev.name;
  if(fvIsMuted(ev)) return t('fv.nowMute', { string: fvStringName(p.s) });
  return p.f === 0 ? t('games.wait.stringOpen', { string: fvStringName(p.s) }) : t('games.wait.stringFret', { string: fvStringName(p.s), fret: p.f });
}

/* ── The neck: geometry in inches, the camera, the projection ──
   Pure arithmetic (no canvas), so tools/fingerview-proof.mjs can run it in Node. */
/* Where fret f's wire is, from the nut (real fret spacing on a 25.5-inch scale). */
function fvFX(f){ return FV_NECK.scale * (1 - Math.pow(2, -f / 12)); }
/* The board's width at x; string s (0 = low E, the near side) across it. */
function fvNW(x){ return 1.72 + 0.036 * x; }
function fvSY(s, x){ return (s - 2.5) / 5 * (fvNW(x) - 0.3); }
function fvEdge(x, side){ return side * fvNW(x) / 2; }
/* Where a finger sits for fret f: a little behind the wire; an open string at the nut. */
function fvSpotX(f){ return f <= 0 ? -0.5 : fvFX(f) - 0.4 * (fvFX(f) - fvFX(f - 1)); }
/* A camera looking at the neck at x = tx from `dist` inches, from above the player's side, toward the bridge. */
function fvCamera(tx, dist){
  const T = [tx, 0, 0], d = [0.72, -0.95, 0.9], n = Math.hypot(d[0], d[1], d[2]);
  const E = [T[0] + d[0] / n * dist, T[1] + d[1] / n * dist, T[2] + d[2] / n * dist];
  let f = [T[0] - E[0], T[1] - E[1], T[2] - E[2]];
  const fn = Math.hypot(f[0], f[1], f[2]);
  f = [f[0] / fn, f[1] / fn, f[2] / fn];
  let r = [f[1], -f[0], 0];
  const rn = Math.hypot(r[0], r[1]);
  r = [r[0] / rn, r[1] / rn, 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { tx, dist, E, f, r, u };
}
/* A point of the neck on the canvas: [x, y, pixels per inch there]. */
function fvP(c, x, y, z){
  const dx = x - c.E[0], dy = y - c.E[1], dz = (z || 0) - c.E[2];
  const zs = Math.max(0.5, dx * c.f[0] + dy * c.f[1] + dz * c.f[2]);
  return [FV_CAM.cx + FV_CAM.focal * (dx * c.r[0] + dy * c.r[1] + dz * c.r[2]) / zs, FV_CAM.cy - FV_CAM.focal * (dx * c.u[0] + dy * c.u[1] + dz * c.u[2]) / zs, FV_CAM.focal / zs];
}
/* The song's neck: how far it runs, the frets the song uses, and its camera (the frets in use in view; a song that
   travels far along the neck is seen from further back and followed). From the loaded song's own places: the camera
   backs off until every event's places are whole discs on the canvas below the TAB band, and a followed song's camera
   leans toward each event only as far as that event still fits (tools/fingerview-proof.mjs checks every card). */
function fvBuildNeck(done){
  const s = fvS, T = s.ok.T;
  const fr = [];
  T.events.forEach(e => e.places.forEach(p => { if(p.f > 0) fr.push(p.f); }));
  const lo = fr.length ? Math.min(...fr) : 1, hi = fr.length ? Math.max(...fr) : 3;
  const maxFret = Math.max(12, T.maxFret);
  const xa = fvFX(Math.max(0, lo - 1)), xb = fvFX(Math.max(3, hi));
  const span = xb - xa, mid = (xa + xb) / 2, follow = span > FV_CAM.followSpan;
  const evs = T.events.filter(e => e.kind !== 'rest');
  const fits = (c, e) => e.places.every(p => { const q = fvPlaceIn(c, p); return q.x - q.r > 12 && q.x + q.r < FV_STAGE.W - 12 && q.y - q.r > FV_LANE.band + 8 && q.y + q.r < FV_STAGE.H - 12; });
  let dist = FV_CAM.dist + Math.max(0, span - FV_CAM.closeSpan) * FV_CAM.perInch;
  for(let n = 0; n < 30 && !evs.every(e => fits(fvCamera(mid, dist), e)); n++) dist += 0.25;
  s.neck = { ready: true, maxFret, lastFret: Math.max(15, maxFret + 1), xEnd: fvFX(Math.max(16.4, maxFret + 5)), lo, hi, xa, xb,
             mid, dist, follow, fits, count: 6 * (maxFret + 1), want: 6 * (maxFret + 1), close: follow && fvCloseCam(T), closeCache: null };
  s.neck.aims = fvAims(T);
  if(done) done();
}
/* A timeline's camera targets and ranges under the song's camera, one of each per event: the song's own, and a looping
   part's (LOOP AND BUILD), whose events are its own. */
function fvAims(T){
  const { mid, dist, follow, xa, xb, fits } = fvS.neck;
  /* Each event's own camera target (a followed song): toward its places, held back until it fits. */
  const aim = T.events.map(e => {
    if(!follow || e.kind === 'rest' || !e.places.length) return null;
    const x = Math.max(xa, Math.min(xb, e.places.reduce((t, p) => t + fvSpotX(p.f), 0) / e.places.length));
    for(let w = 1; w > 0.01; w -= 0.2){ const tx = mid + 0.55 * w * (x - mid); if(fits(fvCamera(tx, dist), e)) return tx; }
    return mid;
  });
  /* Each event's camera range: the targets along the neck where all its places fit (fvCamAt keeps the smoothed camera
     inside the sounding event's range, so a smoothed aim never cuts off what is being played: Just Like Heaven's Lead,
     B12 over the open e next to B14 over it, 2026-12-18). */
  const range = T.events.map(e => {
    if(!follow || e.kind === 'rest' || !e.places.length) return null;
    let a = null, b = null;
    for(let k = 0; k <= 48; k++){ const tx = xa + (xb - xa) * k / 48; if(fits(fvCamera(tx, dist), e)){ if(a == null) a = tx; b = tx; } }
    return a == null ? null : [a, b];
  });
  return { aim, range };
}
function fvAimsNow(){
  const s = fvS;
  if(!s.loopT || s.recording) return s.neck.aims;
  if(s.loopT.neck !== s.neck){ s.loopT.neck = s.neck; s.loopT.aims = fvAims(s.loopT.T); }
  return s.loopT.aims;
}
/* Where the camera aims at `bars`: the sounding (or last) event's own target; before the first, the first's. */
function fvAimAt(bars){
  const aim = fvAimsNow().aim;
  let k = FV_CORE.startedAt(fvT(), bars);
  while(k >= 0 && aim[k] == null) k--;
  if(k < 0) k = aim.findIndex(x => x != null);
  return k >= 0 ? aim[k] : fvS.neck.mid;
}
/* The camera at `bars` of the timeline drawn (a pure function of the place in it and the speed, so a paused frame, a video
   frame and a playing frame at the same place agree): a followed song's aim, smoothed over +/- followSec. */
function fvCamAt(bars){
  const nk = fvS.neck;
  if(nk.close) return fvCloseCamAt(bars);
  if(!nk.follow) return fvCamera(nk.mid, nk.dist);
  const spb = fvSecPerBar();
  let acc = 0, wsum = 0;
  for(let j = -14; j <= 14; j++){
    const tau = j * FV_CAM.followSec / 14, w = Math.exp(-tau * tau / 0.5);
    acc += fvSteadyAim(bars + tau / spb, spb) * w; wsum += w;
  }
  let tx = acc / wsum;
  const k = FV_CORE.startedAt(fvT(), bars), R = k >= 0 ? fvAimsNow().range[k] : null;
  if(R) tx = Math.max(R[0], Math.min(R[1], tx));
  return fvCamera(tx, nk.dist);
}
/* The middle of where the hand goes over the next and last 1.5 s, so a quick back-and-forth loop
   (Middle of the Road: A G | D C every half bar) holds the camera still while a real move still pans. */
function fvSteadyAim(b, spb){
  let lo = Infinity, hi = -Infinity;
  for(let j = -8; j <= 8; j++){
    const a = fvAimAt(b + j * 1.5 / 8 / spb);
    if(a < lo) lo = a;
    if(a > hi) hi = a;
  }
  return (lo + hi) / 2;
}
/* THE CLOSE CAMERA (FV_CLOSE): a part of single notes only, no chord and no held shape. */
function fvCloseCam(T){ return !T.hasChords && !T.hasHolds && T.hasNotes; }
/* The camera that fits the places played within +/- windowSec of `bars` (spb: seconds a bar at this speed): { tx, dist }.
   The places' centres inside the middle band, every disc whole below the TAB, and at least FV_CLOSE.frets frets wide
   (fret positions measured along the neck's middle line). */
function fvClosePlaces(T, bars, W){
  const ev = T.events, places = [];
  for(let i = Math.max(0, FV_CORE.startedAt(T, bars - W)); i < ev.length && ev[i].at <= bars + W; i++){
    const e = ev[i];
    if(e.kind !== 'rest' && e.at + e.len >= bars - W) e.places.forEach(p => places.push(p));
  }
  return places;
}
function fvCloseRaw(bars, spb){
  const T = fvT(), ev = T.events;
  const places = fvClosePlaces(T, bars, FV_CLOSE.windowSec / spb);
  if(!places.length){
    let k = FV_CORE.startedAt(T, bars);
    while(k >= 0 && ev[k].kind === 'rest') k--;
    if(k < 0) k = ev.findIndex(e => e.kind !== 'rest');
    if(k >= 0) ev[k].places.forEach(p => places.push(p));
  }
  /* A hand that stays within `stayFrets` over the wider context (a riff going back and forth) is framed as one place. */
  const ctxPlaces = fvClosePlaces(T, bars, FV_CLOSE.contextSec / spb), cf = ctxPlaces.map(p => p.f);
  if(ctxPlaces.length && Math.max(...cf) - Math.min(...cf) <= FV_CLOSE.stayFrets) ctxPlaces.forEach(p => places.push(p));
  /* Each place once. */
  const seen = new Set();
  for(let i = places.length - 1; i >= 0; i--){ const k = places[i].s * 100 + places[i].f; if(seen.has(k)) places.splice(i, 1); else seen.add(k); }
  const frets = places.map(p => p.f);
  const lo = Math.min(...frets), hi = Math.max(...frets), mid = (Math.max(0, lo) + hi) / 2, nf = FV_CLOSE.frets;
  const L = FV_STAGE.W * (1 - FV_CLOSE.band) / 2 + FV_CLOSE.margin, R = FV_STAGE.W - L;
  /* Each place's spot on the board, worked out once (fvPlaceIn's arithmetic). */
  const spots = places.map(p => { const x = fvSpotX(p.f); return [x, fvSY(p.s, x)]; });
  const onStage = (c, sp) => { const q = fvP(c, sp[0], sp[1], FV_NECK.discZ); return { x: q[0], y: q[1], r: FV_NECK.disc * q[2] }; };
  const inBand = c => spots.every(sp => { const q = onStage(c, sp); return q.x >= L && q.x <= R && q.y - q.r > FV_LANE.band + 8 && q.y + q.r < FV_STAGE.H - 12; });
  /* The closest view from fret f0: nf frets of the neck's middle line from f0 on the stage, below the TAB (inside
     the stage's rectangle), the line's ends centred across it; the least distance that holds them (a bisection). */
  const span = f0 => [fvFX(f0), fvFX(f0 + nf)];
  const memo = new Map();
  const endsIn = (c, e) => e.every(x => { const q = fvP(c, x, 0, 0); return q[0] >= 0 && q[0] <= FV_STAGE.W && q[1] >= FV_LANE.band && q[1] <= FV_STAGE.H; });
  const centreEnds = (d, e, tx) => {
    for(let n = 0; n < 4; n++){
      const c0 = fvCamera(tx, d), m0 = (fvP(c0, e[0], 0, 0)[0] + fvP(c0, e[1], 0, 0)[0]) / 2 - FV_STAGE.W / 2;
      if(Math.abs(m0) < 0.5) break;
      const c1 = fvCamera(tx + 0.01, d), m1 = (fvP(c1, e[0], 0, 0)[0] + fvP(c1, e[1], 0, 0)[0]) / 2 - FV_STAGE.W / 2;
      const sl = (m1 - m0) / 0.01;
      if(!sl) break;
      tx -= m0 / sl;
    }
    return tx;
  };
  const frame = f0 => {
    if(memo.has(f0)) return memo.get(f0);
    const e = span(f0);
    let a = 2, b = 60, tx = centreEnds(b, e, (e[0] + e[1]) / 2), best = { tx, dist: b };
    for(let n = 0; n < 12; n++){
      const m = (a + b) / 2, t = centreEnds(m, e, tx);
      if(endsIn(fvCamera(t, m), e)){ b = m; tx = t; best = { tx: t, dist: m }; } else a = m;
    }
    memo.set(f0, best);
    return best;
  };
  /* The closest view's first fret that centres these places on the stage (the near frets look bigger: a bisection). */
  const centreOf = f0 => { const c = frame(f0), cam = fvCamera(c.tx, c.dist); let a = Infinity, b = -Infinity; spots.forEach(sp => { const x = onStage(cam, sp).x; a = Math.min(a, x); b = Math.max(b, x); }); return (a + b) / 2 - FV_STAGE.W / 2; };
  /* Near the nut the view may start up to `before` frets before it (the headstock's side), so the hand is not pushed to
     the stage's edge. */
  const fmin = -FV_CLOSE.before;
  let fw = Math.max(fmin, mid - nf / 2);
  if(hi - lo <= nf){
    let a = Math.max(fmin, hi - nf), b = Math.max(fmin, lo);
    if(centreOf(a) <= 0) fw = a;
    else if(centreOf(b) >= 0) fw = b;
    else { for(let n = 0; n < 10; n++){ const m = (a + b) / 2; if(centreOf(m) > 0) a = m; else b = m; } fw = (a + b) / 2; }
    const cw = frame(fw);
    if(inBand(fvCamera(cw.tx, cw.dist))) return cw;
  }
  /* The hand ranges (or the closest view cannot hold it): back off until everything fits, centred. */
  const ends = span(fw);
  const across = c => {
    let a = Infinity, b = -Infinity;
    spots.forEach(sp => { const x = onStage(c, sp).x; a = Math.min(a, x); b = Math.max(b, x); });
    ends.forEach(x => { const q = fvP(c, x, 0, 0); a = Math.min(a, q[0]); b = Math.max(b, q[0]); });
    return [a, b];
  };
  /* At distance d, the target along the neck that centres all of it on the stage (a few secant steps from the last). */
  let warm = fvLerp(fvSpotX(lo), fvSpotX(hi), 0.5);
  const centre = d => {
    let tx = warm, e0 = null, t0 = 0;
    for(let n = 0; n < 6; n++){
      const r = across(fvCamera(tx, d)), e = (r[0] + r[1]) / 2 - FV_STAGE.W / 2;
      if(Math.abs(e) < 0.5) break;
      const slope = e0 == null || Math.abs(tx - t0) < 1e-6 ? -60 : (e - e0) / (tx - t0);
      t0 = tx; e0 = e;
      tx -= e / (Math.abs(slope) > 1e-3 ? slope : -60);
    }
    warm = tx;
    return tx;
  };
  const fits = d => {
    const tx = centre(d), c = fvCamera(tx, d);
    return inBand(c) && endsIn(c, ends) ? tx : null;
  };
  let a = 3, b = 60, tx = fits(b);
  if(tx == null) return { tx: fvSpotX(mid), dist: b };
  for(let n = 0; n < 14; n++){ const m = (a + b) / 2, t = fits(m); if(t == null) a = m; else { b = m; tx = t; } }
  return { tx, dist: b };
}
/* The close camera at `bars`: the raw camera every gridSec seconds (kept per speed), each value read between two grid
   points, smoothed over +/- followSec with fvCamAt()'s weights. */
function fvCloseCamAt(bars){
  const nk = fvS.neck, spb = fvSecPerBar(), key = spb.toFixed(6);
  const T = fvT();
  if(!nk.closeCache || nk.closeCache.key !== key || nk.closeCache.T !== T) nk.closeCache = { key, T, grid: new Map() };
  /* In a part that repeats, a whole number of steps a round, counted from the part's start: every round is seen alike. */
  const lp = T === fvS.ok.T ? null : fvS.loopT, org = lp ? lp.from : 0;
  const G = nk.closeCache.grid, step = lp ? lp.len / Math.max(1, Math.round(lp.len * spb / FV_CLOSE.gridSec)) : FV_CLOSE.gridSec / spb;
  const raw = i => { let v = G.get(i); if(!v){ v = fvCloseRaw(org + i * step, spb); G.set(i, v); } return v; };
  const at = b => { const u = (b - org) / step, i = Math.floor(u), k = u - i, A = raw(i), B = raw(i + 1); return { tx: fvLerp(A.tx, B.tx, k), dist: fvLerp(A.dist, B.dist, k) }; };
  let tx = 0, dist = 0, wsum = 0;
  const sd = FV_CLOSE.smoothSec;
  for(let j = -14; j <= 14; j++){
    const tau = j * sd / 14, w = Math.exp(-tau * tau / (0.5 * sd * sd / (FV_CAM.followSec * FV_CAM.followSec))), r = at(bars + tau / spb);
    tx += r.tx * w; dist += r.dist * w; wsum += w;
  }
  return fvCamera(tx / wsum, dist / wsum);
}
/* A place { s, f } on the canvas under camera c (the disc's centre on the board; an open string's ring at the nut). */
function fvPlaceIn(c, p){
  const x = fvSpotX(p.f), q = fvP(c, x, fvSY(p.s, x), FV_NECK.discZ);
  return { x: q[0], y: q[1], r: FV_NECK.disc * q[2] };
}
function fvPlace(p){ return fvS.cam ? fvPlaceIn(fvS.cam, p) : null; }
/* Every place on the neck under the frame's camera (for tools). */
function fvPlaces(){
  const s = fvS, out = {};
  if(!s || !s.neck || !s.cam) return null;
  for(let si = 0; si < 6; si++) for(let f = 0; f <= s.neck.maxFret; f++) out[si + ':' + f] = fvPlaceIn(s.cam, { s: si, f });
  return out;
}

/* ── Drawing helpers on the stage's context g, under camera c ── */
function fvPoly(g, c, pts, fill){
  g.beginPath();
  pts.forEach((p, i) => { const q = fvP(c, p[0], p[1], p[2]); if(i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
  g.closePath();
  g.fillStyle = fill; g.fill();
}
/* Draw in a patch of the board's own plane: one unit is a hundredth of an inch, x toward the bridge, y toward the
   player (so text and discs lie on the board in perspective). */
function fvOnBoard(g, c, x, y, z, fn){
  const o = fvP(c, x, y, z), a = fvP(c, x + 0.01, y, z), b = fvP(c, x, y - 0.01, z);
  g.save();
  g.setTransform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]);
  fn();
  g.restore();
}
function fvFont(sz, w){ return `${w || 600} ${Math.round(sz)}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; }
function fvEase(p){ p = Math.max(0, Math.min(1, p)); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
function fvLerp(a, b, p){ return a + (b - a) * p; }

/* The still layers, drawn once and reused while the camera stays: the dark ground (its own canvas, once per view),
   and the neck for one camera (redrawn only when the camera moves: never for a song seen close, gently while a
   travelling riff is followed). */
function fvCanvas(){ const c = document.createElement('canvas'); c.width = FV_STAGE.W; c.height = FV_STAGE.H; return c; }
function fvPaint(){
  const s = fvS;
  if(s.paint) return s.paint;
  const W = FV_STAGE.W, H = FV_STAGE.H;
  const ground = fvCanvas(), gg = ground.getContext('2d');
  const gr = gg.createRadialGradient(700, 420, 60, 700, 420, 900);
  gr.addColorStop(0, FV_STAGE.glowIn); gr.addColorStop(0.55, FV_STAGE.glowMid); gr.addColorStop(1, FV_STAGE.glowOut);
  gg.fillStyle = gr; gg.fillRect(0, 0, W, H);
  /* A gold glow, drawn once and scaled under each fretted disc. */
  const glow = document.createElement('canvas'); glow.width = glow.height = 128;
  const lg = glow.getContext('2d'), rg = lg.createRadialGradient(64, 64, 2, 64, 64, 64);
  rg.addColorStop(0, 'rgba(245,181,46,0.55)'); rg.addColorStop(1, 'rgba(245,181,46,0)');
  lg.fillStyle = rg; lg.fillRect(0, 0, 128, 128);
  /* The band behind the TAB (the same gradient every frame). */
  const g = s.g, band = g.createLinearGradient(0, 0, 0, FV_LANE.band);
  band.addColorStop(0, 'rgba(10,8,16,0.85)'); band.addColorStop(0.85, 'rgba(10,8,16,0.6)'); band.addColorStop(1, 'rgba(10,8,16,0)');
  s.paint = { ground, glow, band, neck: fvCanvas(), neckKey: '' };
  return s.paint;
}
function fvNeckLayer(c){
  const s = fvS, nk = s.neck, P = fvPaint();
  const key = c.tx.toFixed(4) + '|' + c.dist.toFixed(4) + '|' + nk.xEnd;
  if(P.neckKey === key) return P.neck;
  P.neckKey = key;
  const g = P.neck.getContext('2d'), XE = nk.xEnd, x0 = -0.28;
  /* The wood runs on past the last fret, under the strings, out of the picture. */
  const XB = XE + 6;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, FV_STAGE.W, FV_STAGE.H);
  g.drawImage(P.ground, 0, 0);
  /* The headstock's stub and the neck's near side. */
  fvPoly(g, c, [[-1.9, 0.9, -0.03], [x0, fvEdge(0, 1), 0], [x0, fvEdge(0, -1), 0], [-1.9, -0.9, -0.03]], '#d2ad78');
  fvPoly(g, c, [[-1.9, -0.9, -0.03], [x0, fvEdge(0, -1), 0], [XB, fvEdge(XB, -1), 0], [XB, fvEdge(XB, -1), -0.75], [x0, fvEdge(0, -1), -0.75], [-1.9, -0.9, -0.72]], '#c9a26b');
  fvPoly(g, c, [[x0, fvEdge(0, -1), -0.22], [XB, fvEdge(XB, -1), -0.22], [XB, fvEdge(XB, -1), -0.75], [x0, fvEdge(0, -1), -0.75]], 'rgba(120,84,40,0.35)');
  /* The board, darker toward the nut. */
  const a = fvP(c, 0, 0, 0), b = fvP(c, XB, 0, 0), wood = g.createLinearGradient(a[0], a[1], b[0], b[1]);
  wood.addColorStop(0, '#2c1f1a'); wood.addColorStop(1, '#4a342a');
  fvPoly(g, c, [[x0, fvEdge(0, 1), 0], [XB, fvEdge(XB, 1), 0], [XB, fvEdge(XB, -1), 0], [x0, fvEdge(0, -1), 0]], wood);
  fvPoly(g, c, [[x0, fvEdge(0, -1), 0], [XB, fvEdge(XB, -1), 0], [XB, fvEdge(XB, -1), -0.22], [x0, fvEdge(0, -1), -0.22]], '#241915');
  /* Side dots and inlays (3, 5, 7, 9, two at 12, 15, 17, 19, 21: as many as the neck has). */
  const marks = [3, 5, 7, 9, 12, 15, 17, 19, 21].filter(f => fvFX(f) < XE);
  marks.forEach(f => {
    const q = fvP(c, (fvFX(f) + fvFX(f - 1)) / 2, fvEdge(fvFX(f), -1), -0.11);
    g.fillStyle = '#1a1310'; g.beginPath(); g.arc(q[0], q[1], q[2] * 0.045, 0, Math.PI * 2); g.fill();
  });
  const inlay = (f, y) => fvOnBoard(g, c, (fvFX(f) + fvFX(f - 1)) / 2, y, 0, () => { g.fillStyle = '#e9e2cf'; g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); });
  marks.forEach(f => { if(f % 12 === 0){ inlay(f, 0.5); inlay(f, -0.5); } else inlay(f, 0); });
  /* The nut and the frets. */
  fvPoly(g, c, [[x0, fvEdge(0, 1), 0.06], [0.02, fvEdge(0, 1), 0.06], [0.02, fvEdge(0, -1), 0.06], [x0, fvEdge(0, -1), 0.06]], '#efe6cf');
  g.lineCap = 'round';
  for(let i = 1; fvFX(i) < XE; i++){
    const x = fvFX(i), p1 = fvP(c, x, fvEdge(x, 1), 0.03), p2 = fvP(c, x, fvEdge(x, -1), 0.03);
    g.strokeStyle = '#55575f'; g.lineWidth = p2[2] * 0.11; g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
    g.strokeStyle = '#c9ccd4'; g.lineWidth = p2[2] * 0.045; g.beginPath(); g.moveTo(p1[0], p1[1] - p1[2] * 0.02); g.lineTo(p2[0], p2[1] - p2[2] * 0.02); g.stroke();
  }
  return P.neck;
}

/* ── The stage, one frame ── at window bars `pos` (in a part that repeats, `bars` is the place in its rounds: fvLoopAt) */
function fvDraw(pos){
  const s = fvS;
  if(!s || !s.ok || !s.g || !s.neck) return;
  if(s.drill && s.drill.hide){ fvDrillDrawNames(pos); return; }   // THE FRETBOARD SWITCH (fingerview-game.js): chord names only
  const g = s.g, W = FV_STAGE.W, H = FV_STAGE.H, T = fvT(), nk = s.neck, bars = fvLoopAt(pos);
  const spb = fvSecPerBar();
  const laneAhead = FV_LANE_BEATS / T.bpb;
  const headX = FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt;
  const pxPerBar = (FV_LANE.right - headX) / laneAhead;
  const travel = FV_TRAVEL && !s.reduce;
  const moving = s.playing || !!s.recording;   // a video being saved draws as the song playing
  const opts = { travel, travelBars: FV_TRAVEL_SEC / spb, trailBars: 0,
                 laneAhead, laneBehind: (headX - FV_LANE.left) / pxPerBar, nextBeats: FV_NEXT_BEATS, secPerBeat: fvSecPerBarAt(pos) / T.bpb };
  const st = FV_CORE.fvStateAt(T, bars, opts);
  s.last = st;
  const c = s.cam = fvCamAt(bars);
  const drawn = { bars: pos, at: bars, headX, cam: { tx: c.tx, dist: c.dist }, laneY: {}, lane: [], marks: [], names: [], frets: [], dot: null, ring: null, trail: 0, streak: false,
                  streaks: 0, chord: null, hold: null, rings: [], label: null, stayLine: '', next: null, beats: [], barLines: [], nut: [] };
  const curEv = st.cur >= 0 ? T.events[st.cur] : null;
  /* Seconds since the last pick or strum that is still sounding (a chord carried on is strummed again). */
  const lastEv = st.last >= 0 ? T.events[st.last] : null;
  const sinceSec = curEv && lastEv && lastEv.kind !== 'rest' ? (bars - lastEv.at) * spb : -1;
  /* LEAD TECHNIQUE (FV_BEND): how far across the strings the sounding note's disc and string are pushed now, in inches
     at neck position x (0 for every note without a bend or vibrato). Toward the middle of the neck. */
  const lead = st.lead, leadS = lead ? curEv.places[0].s : -1;
  const bendU = lead ? FV_BEND.perStep * (lead.steps + (s.reduce ? 0 : lead.vibCents / 200)) : 0;
  const bendY = x => bendU ? (leadS >= 3 ? -1 : 1) * bendU * (fvNW(x) - 0.3) / 5 : 0;
  const slideK = st.dot && st.dot.slide ? st.dot.k : 1;

  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.drawImage(fvNeckLayer(c), 0, 0);

  /* Fret numbers along the far edge: the frets played now gold, the rest dim. A muted note lights none. */
  const lit = {}, mutedNow = fvIsMuted(curEv);
  if(curEv && !mutedNow) curEv.places.forEach(p => { if(p.f > 0) lit[p.f] = true; });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for(let i = 1; i <= nk.lastFret && fvFX(i) < nk.xEnd; i++){
    const xm = (fvFX(i) + fvFX(i - 1)) / 2, q = fvP(c, xm, fvEdge(xm, 1) + 0.42, 0.25);
    if(q[1] < FV_LANE.band || q[0] < 10 || q[0] > W - 10 || q[1] > H - 10) continue;
    g.font = fvFont(Math.max(20, q[2] * 0.4), 800);
    g.fillStyle = lit[i] ? FV_STAGE.dot : FV_STAGE.text3;
    g.fillText(String(i), q[0], q[1]);
    drawn.frets.push({ f: i, x: q[0], y: q[1], lit: !!lit[i] });
  }

  let bent = null;
  /* The disc is on its way to the next note: the string is let go. */
  const away = st.dot && st.dot.k < 1 && !st.dot.slide;
  if(lead && !away && (bendU || slideK < 1)){
    const pl = curEv.places[0], fx = slideK < 1 ? fvLerp(fvFX(st.dot.from.f), fvFX(pl.f), slideK) : fvFX(pl.f);
    bent = { s: pl.s, x: fx, dy: bendY(fvSpotX(pl.f)) };
  }
  fvDrawStrings(g, c, curEv, sinceSec, moving, drawn, bent);

  /* What comes next: quiet dark discs at the next note's or chord's places that differ from now, fading as the
     fingers arrive. */
  const chord = st.chord, ck = chord && chord.k >= 0 ? fvEase(chord.k) : -1;
  const hold = st.hold, hk = hold && hold.k >= 0 ? fvEase(hold.k) : -1;   // HELD SHAPES (fingerview-core.js)
  const ghosts = [];
  if(st.ring) ghosts.push({ p: st.ring, a: st.dot && st.dot.k < 1 && !st.dot.slide ? 1 - fvEase(st.dot.k) : 1, kind: 'ring' });
  st.rings.forEach(r => ghosts.push({ p: r, a: ck >= 0 ? 1 - ck : hk >= 0 ? 1 - hk : 1, kind: 'rings' }));
  ghosts.forEach(gh => {
    const pl = fvPlaceIn(c, gh.p);
    if(gh.kind === 'ring') drawn.ring = { x: pl.x, y: pl.y, s: gh.p.s, f: gh.p.f };
    else drawn.rings.push({ s: gh.p.s, f: gh.p.f, x: pl.x, y: pl.y, finger: gh.p.finger || null });
    if(gh.a <= 0.03) return;
    if(gh.p.f === 0){ fvNutPlate(g, c, gh.p.s, gh.a); fvNutRing(g, c, gh.p.s, FV_STAGE.nextEdge, 0.75 * gh.a); return; }
    const x = fvSpotX(gh.p.f);
    fvDisc(g, c, x, fvSY(gh.p.s, x), FV_NECK.discZ, FV_NECK.disc * 0.9, FV_STAGE.next, FV_STAGE.nextEdge, gh.p.finger, FV_STAGE.nextInk, 0.75 * gh.a);
  });

  /* What sounds now, and what moves: every disc as { x, y (inches), lift 0..1, a, finger, stay, from (where a moving
     one left) }. */
  const discs = [];
  const at = p => { const x = fvSpotX(p.f); return { x, y: fvSY(p.s, x) }; };
  /* A held shape: the picked note bright, the rest of the shape dim with its finger numbers; at a shape change the
     fingers glide (or lift off and come down) as a chord's do. */
  const litGoes = hold && hk >= 0 && hold.moving.some(m => FV_CORE.samePlace(m.from, hold.lit));
  const litLeaves = hold && hk >= 0 && hold.leave.some(p => FV_CORE.samePlace(p, hold.lit));
  if(hold){
    const stayOn = st.soon || hk >= 0;
    hold.dots.forEach(p => {
      if(FV_CORE.samePlace(p, hold.lit)) return;
      const A = at(p), leaving = hk >= 0 && hold.leave.indexOf(p) >= 0;
      discs.push({ x: A.x, y: A.y, lift: leaving ? hk * 0.9 : 0, a: (leaving ? 1 - hk : 1) * FV_HELD_DIM, dim: true, finger: p.finger, s: p.s, f: p.f,
                   tag: 'held', stay: stayOn && hold.stay.indexOf(p) >= 0 });
    });
    hold.moving.forEach(m => {
      const A = at(m.from), B = at(m.to), k = fvEase(m.k);
      discs.push({ x: fvLerp(A.x, B.x, k), y: fvLerp(A.y, B.y, k), lift: Math.sin(Math.PI * k), a: fvLerp(FV_MOVING_LIT, FV_HELD_DIM, k), dim: true, finger: m.finger,
                   from: A, to: B, k, tag: 'moving', m });
    });
    if(hk >= 0) hold.arrive.forEach(p => {
      const A = at(p);
      discs.push({ x: A.x, y: A.y, lift: (1 - hk) * 0.9, a: hk * FV_HELD_DIM, dim: true, finger: p.finger, s: p.s, f: p.f, tag: 'arrive' });
    });
  }
  if(st.dot && !litGoes){
    const d = st.dot, A = at(d.from), B = at(d.to), same = FV_CORE.samePlace(d.from, d.to);
    /* A slide (LEAD TECHNIQUE) glides on the board, linearly as its pitch does: no lift. */
    const k = d.k < 1 && !same ? (d.slide ? d.k : fvEase(d.k)) : 1;
    const lifted = k < 1 && !d.slide;
    const x = fvLerp(A.x, B.x, k);
    /* A bent note's disc sits pushed across the strings; leaving it, it glides from there. */
    const y = lead ? (lifted ? fvLerp(A.y + bendY(A.x), B.y, k) : fvLerp(A.y, B.y, k) + bendY(x)) : fvLerp(A.y, B.y, k);
    discs.push({ x, y, lift: litLeaves ? hk * 0.9 : lifted ? Math.sin(Math.PI * k) : 0, a: litLeaves ? 1 - hk : 1,
                 finger: lifted ? null : mutedNow ? 'X' : d.to.finger, dim: mutedNow && !lifted,
                 open: !lifted && d.to.f === 0, s: d.to.s, from: lifted ? (lead ? { x: A.x, y: A.y + bendY(A.x) } : A) : d.slide && k < 1 ? A : null, flat: !!d.slide, to: B, k, tag: 'note', f: d.to.f });
  }
  if(chord){
    const stayOn = chord.fingers && chord.nextFingers && (st.soon || chord.k >= 0);
    chord.dots.forEach(p => {
      const A = at(p), leaving = ck >= 0 && chord.leave.indexOf(p) >= 0;
      discs.push({ x: A.x, y: A.y, lift: leaving ? ck * 0.9 : 0, a: leaving ? 1 - ck : 1, finger: p.finger, s: p.s, f: p.f, tag: 'dot',
                   stay: stayOn && chord.stay.indexOf(p) >= 0, leaving });
    });
    chord.moving.forEach(m => {
      const A = at(m.from), B = at(m.to), k = fvEase(m.k);
      discs.push({ x: fvLerp(A.x, B.x, k), y: fvLerp(A.y, B.y, k), lift: Math.sin(Math.PI * k), a: 1, finger: m.finger, from: A, to: B, k, tag: 'moving', m });
    });
    if(ck >= 0) chord.arrive.forEach(p => {
      const A = at(p);
      discs.push({ x: A.x, y: A.y, lift: (1 - ck) * 0.9, a: ck, finger: p.finger, s: p.s, f: p.f, tag: 'arrive' });
    });
  }
  /* The streaks: behind each disc on its way, and for a moment after it lands (the glide that just ended, read from
     the engine a hair before this note or chord began). */
  const streaks = discs.filter(d => d.from).map(d => d.flat ? { A: d.from, B: d.to, p: d.k, after: 0, flat: true } : { A: d.from, B: d.to, p: d.k, after: 0 });
  if(travel && curEv && st.last === st.cur){
    const dt = (bars - curEv.at) * spb;
    if(dt >= 0 && dt < FV_STREAK_FADE_SEC){
      const before = FV_CORE.fvStateAt(T, curEv.at - 1e-7, opts);
      const ended = [];
      if(curEv.kind === 'note' && before.dot && before.dot.k < 1 && !FV_CORE.samePlace(before.dot.from, before.dot.to)) ended.push(before.dot);
      if(curEv.kind === 'chord' && before.chord && before.chord.k >= 0) before.chord.moving.forEach(m => ended.push(m));
      if(curEv.hold && before.hold && before.hold.k >= 0) before.hold.moving.forEach(m => ended.push(m));
      ended.forEach(m => streaks.push({ A: at(m.from), B: at(m.to), p: 1, after: dt / FV_STREAK_FADE_SEC }));
    }
  }
  /* LEAD TECHNIQUE: the push of a bend (and the way back of a release) shows as the same white streak, across the
     strings and flat on the board, fading as a glide's does once the string is up (or back); a slide's fades after it
     lands. */
  if(travel && lead){
    const pl = curEv.places[0], P = at(pl), sec = opts.secPerBeat;
    const up = { x: P.x, y: P.y + (leadS >= 3 ? -1 : 1) * FV_BEND.perStep * lead.bend * (fvNW(P.x) - 0.3) / 5 };
    const now = { x: P.x, y: P.y + bendY(P.x) };
    const fade = (since, A, B) => { const after = since * sec / FV_STREAK_FADE_SEC; if(after >= 0 && after < 1) streaks.push({ A, B, p: 1, after, flat: true }); };
    if(lead.bend && lead.arrive > lead.t0){
      if(lead.t > lead.t0 && lead.t < lead.arrive) streaks.push({ A: P, B: now, p: 1, after: 0, flat: true });
      else if(lead.relFrom < 0 || lead.t < lead.relFrom) fade(lead.t - lead.arrive, P, up);
    }
    if(lead.relFrom >= 0){
      if(lead.t > lead.relFrom && lead.t < lead.relTo) streaks.push({ A: up, B: now, p: 1, after: 0, flat: true });
      else fade(lead.t - lead.relTo, up, P);
    }
    if(lead.into === 'slide' && st.dot && !st.dot.slide && curEv.tech.from) fade(lead.t - lead.t0, at(curEv.tech.from.place), P);
  }
  /* A PULL-OFF: the finger that lets go is no longer fretting, so its place turns dark at once (a next-note disc,
     lifted a little) and fades away over FV_PULLED_SEC; the place pulled to is the gold one (Jonathan, 2026-12-17:
     "on a pull off, the yellow mark should go dark since it's no longer fretting"). */
  drawn.pulled = null;
  if(lead && lead.into === 'p' && curEv.tech.from && curEv.tech.from.place.f > 0){
    const gone = lead.t * opts.secPerBeat / FV_PULLED_SEC;
    if(gone >= 0 && gone < 1){
      const fp = curEv.tech.from.place, x = fvSpotX(fp.f), a = 0.85 * (1 - gone);
      fvDisc(g, c, x, fvSY(fp.s, x), FV_NECK.discZ + 0.25 * FV_NECK.lift, FV_NECK.disc * 0.9, FV_STAGE.next, FV_STAGE.nextEdge, null, FV_STAGE.nextInk, a);
      drawn.pulled = { s: fp.s, f: fp.f, a };
    }
  }
  streaks.forEach(sk => { if(fvStreak(g, c, sk)) drawn.streaks++; });
  drawn.streak = drawn.streaks > 0;

  /* Open strings played: a gold ring at the nut. Strings not played in a chord: a small dim X there. */
  const ringIn = Math.min(1, Math.max(0, sinceSec) / 0.12);
  const openDot = !chord && st.dot && st.dot.k === 1 && st.dot.to.f === 0 ? [st.dot.to.s] : [];
  const openNow = chord ? chord.open : mutedNow ? [] : openDot, xNow = chord ? chord.muted : mutedNow ? openDot : [];   // a muted note on an open string: the X, never "play it open"
  openNow.concat(xNow).forEach(si => { fvNutPlate(g, c, si, 1); drawn.nut.push(si); });
  openNow.forEach(si => fvNutRing(g, c, si, FV_STAGE.dot, moving ? ringIn : 1));
  xNow.forEach(si => fvNutX(g, c, si));

  /* The discs, far side first. */
  const pulse = moving && !s.reduce && sinceSec >= 0 && sinceSec < FV_PULSE_SEC ? 1 - sinceSec / FV_PULSE_SEC : 0;
  const glow = fvPaint().glow;
  discs.filter(d => !d.open).sort((a, b) => b.y - a.y).forEach(d => {
    if(d.a <= 0.03) return;
    const z = FV_NECK.discZ + FV_NECK.lift * d.lift, press = 1 - d.lift, R = FV_NECK.disc;
    if(d.lift > 0.04) fvOnBoard(g, c, d.x + 0.1 * d.lift, d.y - 0.12 * d.lift, FV_NECK.discZ, () => {
      g.globalAlpha = 0.4 * d.lift * d.a; g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, R * 95, 0, Math.PI * 2); g.fill();
    });
    if(press > 0.85 && !d.dim){
      const q = fvP(c, d.x, d.y, z), rr = q[2] * (0.62 + 0.2 * pulse);
      g.globalAlpha = d.a; g.drawImage(glow, q[0] - rr, q[1] - rr, rr * 2, rr * 2); g.globalAlpha = 1;
    }
    if(d.stay) fvOnBoard(g, c, d.x, d.y, z, () => { g.strokeStyle = FV_STAGE.stay; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R * 100 + 9, 0, Math.PI * 2); g.stroke(); });
    fvDisc(g, c, d.x, d.y, z, R, d.finger === 'X' ? FV_MUTE_DOT : press > 0.5 ? FV_STAGE.dot : FV_STAGE.dotLift, FV_STAGE.dotEdge, d.finger, FV_STAGE.ink, d.a * fvLerp(0.8, 1, press));
  });

  /* What the tools read back. */
  const q0 = d => { const q = fvP(c, d.x, d.y, FV_NECK.discZ + FV_NECK.lift * d.lift); return { x: q[0], y: q[1], r: FV_NECK.disc * q[2] }; };
  const dd = discs.find(d => d.tag === 'note');
  if(dd){
    const q = dd.open ? fvPlaceIn(c, st.dot.to) : q0(dd);
    drawn.dot = { x: q.x, y: q.y, r: q.r, k: st.dot.k, s: st.dot.to.s, f: st.dot.to.f, lifted: dd.lift > 0, open: !!dd.open };
    /* LEAD TECHNIQUE: how far the disc is pushed across the strings now (px on the canvas, and in string spacings). */
    if(lead){
      const rest = fvP(c, dd.x, dd.y - bendY(dd.x), FV_NECK.discZ + FV_NECK.lift * dd.lift);
      drawn.dot.bend = { steps: lead.steps, vib: lead.vib, spacings: bendU, px: Math.hypot(q.x - rest[0], q.y - rest[1]), slide: !!st.dot.slide };
    }
  }
  if(chord){
    const out = { i: chord.i, name: chord.name, dots: [], open: [], muted: [], moving: [], stay: [] };
    discs.forEach(d => {
      if(d.tag === 'dot'){ const q = q0(d); out.dots.push({ s: d.s, f: d.f, x: q.x, y: q.y, r: q.r, finger: d.finger || null, stay: !!d.stay, lifted: d.lift > 0 }); if(d.stay) out.stay.push(d.finger); }
      else if(d.tag === 'moving'){ const q = q0(d); out.moving.push({ from: d.m.from, to: d.m.to, k: d.m.k, x: q.x, y: q.y, finger: d.finger, lifted: d.lift > 0 }); }
    });
    chord.open.forEach(si => { const q = fvPlaceIn(c, { s: si, f: 0 }); out.open.push({ s: si, x: q.x, y: q.y }); });
    chord.muted.forEach(si => { const q = fvPlaceIn(c, { s: si, f: 0 }); out.muted.push({ s: si, x: q.x, y: q.y }); });
    drawn.chord = out;
  }
  if(hold){
    const out = { key: hold.key, lit: { s: hold.lit.s, f: hold.lit.f }, dots: [], moving: 0, stay: [] };
    discs.forEach(d => {
      if(d.tag === 'held'){ const q = q0(d); out.dots.push({ s: d.s, f: d.f, x: q.x, y: q.y, r: q.r, finger: d.finger || null, a: d.a, stay: !!d.stay }); if(d.stay) out.stay.push(d.finger); }
      else if(d.tag === 'moving') out.moving++;
    });
    drawn.hold = out;
  }

  fvDrawLane(g, st, drawn, headX, pxPerBar);
  /* "Open" at the nut, in the row of fret numbers (Jonathan, 2026-12-30): gold while an open string is played. Drawn
     while the nut is in the picture, after the TAB's band (the band fades out over the top of the neck, and with the
     close camera the nut sits just under the TAB's last line). */
  {
    const openLit = !!(curEv && !mutedNow && curEv.places.some(p => p.f === 0)), under = FV_LANE.top + 5 * FV_LANE.gap + 42;   // never into the row of beats above it
    const q = fvP(c, -0.5, fvEdge(-0.5, 1) + 0.42, 0.25), label = t('fv.open');
    g.font = fvFont(Math.max(17, q[2] * 0.3), 800);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const half = g.measureText(label).width / 2;
    if(!(q[1] - 14 < FV_LANE.top + 5 * FV_LANE.gap + 22 || q[0] - half < 6 || q[0] + half > W - 6 || q[1] > H - 10)){
      g.globalAlpha = 1;
      g.fillStyle = openLit ? FV_STAGE.dot : FV_STAGE.text3;
      g.fillText(label, q[0], Math.max(under, q[1]));
      drawn.open = { x: q[0], y: Math.max(under, q[1]), lit: openLit, text: label, half };
    }
  }
  const nextWords = fvDrawNext(g, st, drawn);
  if(chord) fvDrawChordName(g, st, chord, drawn, nextWords);
  g.restore();
  s.drawn = drawn;

  /* The "now" line follows every note while the song plays (read aloud only when paused or stepped). A chord's name is
     on the stage itself, so the line keeps it for a screen reader only (not shown twice). */
  const now = s.root.querySelector('.fv-now');
  if(now){
    const txt = fvNowText(st);
    if(now.textContent !== txt) now.textContent = txt;
    now.classList.toggle('fv-now-sr', !!(curEv && curEv.kind === 'chord'));
  }
  const prevKey = s.navKey, key = String(st.last);
  if(prevKey !== key){ s.navKey = key; if(!moving) fvPaintControls(); }
}

/* A disc lying on the board at (x, y, z), radius R inches, with its finger number when the site knows it. */
function fvDisc(g, c, x, y, z, R, fill, edge, label, ink, alpha){
  fvOnBoard(g, c, x, y, z, () => {
    const r = R * 100;
    g.globalAlpha = alpha;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill();
    g.strokeStyle = edge; g.lineWidth = 3; g.stroke();
    if(label){ g.fillStyle = ink; g.font = fvFont(r * 1.25, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(label), 0, r * 0.06); }
  });
}
/* THE NUT'S MARKS (Jonathan, 2026-12-31, "clearer open strings"): each ring and X lies on a dark disc of its own, because
   gold and white on the tan headstock were too close to it to read (1.15:1 and 1.6:1; now about 9:1 and 15:1). */
const FV_NUT_PLATE = '#1b1510';
function fvNutPlate(g, c, si, alpha){
  fvOnBoard(g, c, -0.5, fvSY(si, 0), 0.065, () => { g.globalAlpha = 0.92 * alpha; g.fillStyle = FV_NUT_PLATE; g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill(); });
}
/* A ring at the nut on string si (an open string played; the next note's open string, quieter). */
function fvNutRing(g, c, si, colour, alpha){
  fvOnBoard(g, c, -0.5, fvSY(si, 0), 0.07, () => { g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = 4.5; g.beginPath(); g.arc(0, 0, 9.5, 0, Math.PI * 2); g.stroke(); });
}
/* A small X at the nut on a string a chord does not play. */
function fvNutX(g, c, si){
  fvOnBoard(g, c, -0.5, fvSY(si, 0), 0.07, () => {
    g.globalAlpha = 0.95; g.strokeStyle = FV_STAGE.text; g.lineWidth = 3.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 7); g.moveTo(7, -7); g.lineTo(-7, 7); g.stroke();
  });
}
/* The six strings: wound ones thicker and bronze. A string played now glows gold and shakes after the pick or strum,
   from its fretted place toward the bridge (a chord strummed from the low E up). */
/* String shake: a small, quick shimmer on the played strings only (Jonathan 2026-12-14: "less string vibration ... it
   makes it look like the whole image is vibrating"; was 0.05 in, 0.6 s). The gold glow keeps its own 0.6 s fade. */
/* HELD SHAPES: the rest of a held shape is drawn at this strength under the bright picked note (Jonathan, 2026-12-14:
   "show the whole bar shape with the note being played highlighted"); a finger on its way to the next shape starts
   at FV_MOVING_LIT and settles to the held strength as it lands. */
const FV_HELD_DIM = 0.42, FV_MOVING_LIT = 0.85;
const FV_SHAKE = Object.freeze({ amp: 0.012, decaySec: 0.22 });
function fvDrawStrings(g, c, ev, sinceSec, moving, drawn, bent){
  const s = fvS, XE = s.neck.xEnd;
  drawn.hot = [];
  for(let si = 0; si < 6; si++){
    let glow = 0, amp = 0, from = 0;
    const pl = ev ? ev.places.find(p => p.s === si) : null;
    if(pl && sinceSec >= 0){
      const dt = sinceSec - (ev.kind === 'chord' ? si * 0.018 : 0);
      if(dt >= 0){ glow = Math.exp(-dt / 0.6); amp = FV_SHAKE.amp * Math.exp(-dt / FV_SHAKE.decaySec); }
      from = pl.f > 0 ? fvFX(pl.f) : 0;
      /* A muted note: a quick glint, no shake (nothing rings). */
      if(fvIsMuted(ev)){ glow = dt >= 0 ? Math.exp(-dt / 0.1) : 0; amp = 0; }
    }
    const hot = Math.min(1, glow * 4.2);
    const shake = moving && !s.reduce && amp > 0.001;
    const tSec = (s.pos || 0) * fvSecPerBar();
    /* LEAD TECHNIQUE: a bent (or sliding) string runs straight from the nut to the finger's place, pushed across by
       bent.dy, and straight on to the bridge. */
    const bd = bent && bent.s === si ? bent : null;
    if(bd) from = bd.x;
    const dy0 = bd ? bd.dy : 0;
    const pts = [fvP(c, -0.28, fvSY(si, 0), 0.09)];
    const N = shake ? 28 : 8;
    pts.push(fvP(c, from, fvSY(si, from) + dy0, 0.09));
    for(let k = 1; k <= N; k++){
      const u = k / N, x = from + (XE + 6 - from) * u;
      pts.push(fvP(c, x, fvSY(si, x) + dy0 * (1 - u) + (shake ? amp * Math.sin(Math.PI * u) * Math.sin(tSec * 70 + si * 1.7 + u * 4) : 0), 0.09));
    }
    const wid = [0.05, 0.04, 0.03, 0.02, 0.016, 0.012][si];
    const run = (style, mul, add) => {
      g.strokeStyle = style; g.lineCap = 'butt';
      for(let k = 1; k < pts.length; k++){
        g.lineWidth = Math.max(1, (pts[k][2] + pts[k - 1][2]) / 2 * wid * mul + add);
        g.beginPath(); g.moveTo(pts[k - 1][0], pts[k - 1][1]); g.lineTo(pts[k][0], pts[k][1]); g.stroke();
      }
    };
    run('rgba(0,0,0,0.35)', 1.2, 1.5);
    if(hot > 0.05) run('rgba(245,181,46,' + (0.28 * hot).toFixed(3) + ')', 1, 7);
    run(si <= 2 ? '#b9a98a' : '#d9dbe2', 1, 0);
    if(hot > 0.05){ run('rgba(255,214,118,' + (0.9 * hot).toFixed(3) + ')', 1, 0); drawn.hot.push(si); }
  }
}
/* The white streak behind a moving disc: wide at the disc, tapering to nothing where it came from, under the disc;
   it fades out within FV_STREAK_FADE_SEC after landing. It shows motion; it is not a finger or a pointer. */
function fvStreak(g, c, sk){
  const { A, B, p, after } = sk;
  const tp = after > 0 ? fvLerp(0.35, 1, fvEase(after)) : Math.max(0, p - 0.8);
  /* A flat streak (a slide, a bend's push: LEAD TECHNIQUE) stays on the board. */
  const lf = sk.flat ? 0 : FV_NECK.lift;
  const h = fvP(c, fvLerp(A.x, B.x, p), fvLerp(A.y, B.y, p), FV_NECK.discZ + lf * Math.sin(Math.PI * p));
  const tl = fvP(c, fvLerp(A.x, B.x, tp), fvLerp(A.y, B.y, tp), FV_NECK.discZ + lf * Math.sin(Math.PI * tp));
  const len = Math.hypot(h[0] - tl[0], h[1] - tl[1]);
  if(len < 3) return false;
  const ang = Math.atan2(h[1] - tl[1], h[0] - tl[0]), rb = h[2] * 0.2, al = 0.9 * (1 - after) * Math.min(1, p * 4);
  if(al <= 0.01) return false;
  g.save();
  g.translate(tl[0], tl[1]); g.rotate(ang);
  const gr = g.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,' + (0.55 * al).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,' + al.toFixed(3) + ')');
  g.fillStyle = gr; g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, rb * 0.75, len, rb);
  g.arc(len, 0, rb, Math.PI / 2, -Math.PI / 2, true);
  g.quadraticCurveTo(len * 0.5, -rb * 0.75, 0, 0);
  g.fill();
  g.restore();
  return true;
}
/* A MUTED note (mute: true on the card note, 2026-12-30): X in the TAB lane where its fret number goes, an X in its
   disc on the neck, no glow, no fret number lit, and no string shake: the hand touches the string and does not press. */
const FV_MUTE_DOT = '#cfc9de';   // a muted note's disc: pale, never the gold of a pressed note
function fvIsMuted(ev){ return !!(ev && ev.kind === 'note' && ev.tech && ev.tech.mute); }
/* BAR LINES AND BEATS in the TAB (Jonathan, 2026-12-31): a line where each bar starts, a little left of its first beat so
   it never runs through a fret number, and under the lines the beats counted as the card counts them (1 2 3 4; six in
   6/8), the beat playing gold. Each bar in its own meter (METER CHANGES, app/cards.js). Not before the lead-in or after
   the song's last bar. */
const FV_BEATS = Object.freeze({ lineDx: -19, y: 24, now: 22, size: 19, passed: 0.3, ahead: 0.6, line: 0.75 });
function fvDrawBeats(g, bars, headX, pxPerBar, drawn){
  const s = fvS, L = FV_LANE, B = FV_BEATS, tr = s.ok.L.tr, first = s.ok.L.firstBar, end = s.loopT && !s.recording ? Infinity : s.ok.T.endBars;
  const bot = L.top + 5 * L.gap, y = bot + B.y, xAt = b => headX + (b - bars) * pxPerBar, inside = x => x >= L.left - 0.01 && x <= L.right + 0.01;
  let now = null;
  g.strokeStyle = FV_STAGE.text; g.fillStyle = FV_STAGE.text; g.lineWidth = 2; g.font = fvFont(B.size, 600);
  for(let b = Math.max(-fvLeadInBars(), Math.floor(bars - (headX - L.left) / pxPerBar - 1e-4)); b <= end && xAt(b) + B.lineDx <= L.right + 0.01; b++){
    const lx = xAt(b) + B.lineDx;
    if(inside(lx)){
      g.globalAlpha = b < bars - 1e-6 ? B.passed : B.line;
      g.beginPath(); g.moveTo(lx, L.top); g.lineTo(lx, bot); g.stroke();
      drawn.barLines.push({ b, x: lx });
    }
    if(b >= end) break;
    const m = trackMeterAt(tr, fvLoopBar(b) + first), n = m.beatsPerBar * (m.countSix ? 3 : 1);
    for(let k = 0; k < n; k++){
      const x = xAt(b + k / n), on = bars >= b + k / n - 1e-6 && bars < b + (k + 1) / n - 1e-6;
      if(!inside(x)) continue;
      drawn.beats.push({ b, n: k + 1, of: n, x, on });
      if(on){ now = { x, n: k + 1 }; continue; }
      g.globalAlpha = x < headX ? B.passed : B.ahead;
      g.fillText(String(k + 1), x, y);
    }
  }
  g.globalAlpha = 1;
  if(now){ g.fillStyle = FV_STAGE.dot; g.font = fvFont(B.now, 800); g.fillText(String(now.n), now.x, y); }
}
/* The TAB at the top: the numbers slide right to left through the gold playhead and turn gold on it when HEARD;
   passed ones dim; the chords' names above their columns. */
function fvDrawLane(g, st, drawn, headX, pxPerBar){
  const L = FV_LANE, P = fvPaint(), T = fvT();
  g.fillStyle = P.band; g.fillRect(0, 0, FV_STAGE.W, L.band);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  FV_CORE.LANE_ORDER.forEach((letter, row) => {
    const y = L.top + row * L.gap;
    drawn.laneY[letter] = y;
    g.strokeStyle = FV_STAGE.line; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(L.left, y); g.lineTo(L.right, y); g.stroke();
    g.fillStyle = FV_STAGE.text3; g.font = fvFont(19, 600);
    g.fillText(letter, L.letterX, y + 1);
  });
  const laneTop = L.top - 44, laneBot = L.top + 5 * L.gap + 22;
  g.save();
  g.beginPath(); g.rect(L.left - 4, laneTop - 4, L.right - L.left + 8, laneBot - laneTop + 24); g.clip();
  fvDrawBeats(g, drawn.at, headX, pxPerBar, drawn);
  const names = [];
  st.lane.forEach(n => {
    const x = headX + n.dx * pxPerBar, on = n.i === st.cur;
    const edgeA = Math.max(0, Math.min(1, (x - L.left + 10) / 90, (L.right + 10 - x) / 90));
    const alpha = edgeA * (n.passed && !on ? 0.35 : 1);
    g.globalAlpha = alpha;
    g.font = fvFont(22, 800);
    n.places.forEach(p => {
      const letter = FV_CORE.LANE_ORDER[5 - p.s], y = drawn.laneY[letter];
      const txt = n.kind === 'note' && fvIsMuted(T.events[n.i]) ? 'X' : String(p.f), w = g.measureText(txt).width + 8;
      g.fillStyle = FV_STAGE.bg; g.fillRect(x - w / 2, y - 11, w, 22);
      g.fillStyle = on ? FV_STAGE.dot : FV_STAGE.text;
      g.fillText(txt, x, y + 1);
      drawn.lane.push({ i: n.i, x, y, text: txt, on });
      if(n.kind === 'note' && T.events[n.i].tech) fvDrawLeadMarks(g, T, n.i, x, y, w, on, pxPerBar, drawn);
      g.font = fvFont(22, 800);
    });
    /* WHAT'S NEXT?: a chord still ahead of the playhead is a "?" (its name would be the answer). */
    if(n.kind === 'chord') names.push({ i: n.i, x, name: fvS.game && !on && !n.passed ? '?' : n.name, on, alpha });
  });
  /* Where two names would touch (chords a beat or less apart), the one sounding now is kept, then each from the left
     that has room. */
  g.font = fvFont(22, 800);
  names.forEach(nm => { nm.w = g.measureText(nm.name).width; });
  const placed = [];
  const fits = nm => placed.every(o => nm.x + nm.w / 2 + 8 <= o.x - o.w / 2 || nm.x - nm.w / 2 - 8 >= o.x + o.w / 2);
  names.filter(nm => nm.on).concat(names.filter(nm => !nm.on)).forEach(nm => {
    if(!fits(nm)) return;
    placed.push(nm);
    g.globalAlpha = nm.alpha;
    g.fillStyle = nm.on ? FV_STAGE.dot : FV_STAGE.text;
    g.fillText(nm.name, nm.x, L.top - 26);
    drawn.names.push({ i: nm.i, x: nm.x, name: nm.name, on: nm.on });
  });
  g.restore();
  g.globalAlpha = 1;
  g.strokeStyle = FV_STAGE.dot; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(headX, laneTop); g.lineTo(headX, laneBot - 12); g.stroke();   // stops above the beat being counted
}
/* LEAD MARKS in the lane (LEAD TECHNIQUE; the card TAB's marks, app/cards-lead.js, in the lane's colours, gold while
   the note sounds): a bend's arrow up with its amount ("full", "½", "1½", "2"; Spanish "1" for full: tabBendLabel()),
   straight up for a prebend; a release's arrow down; a dashed line while a bent note is held (2 beats or more, or the
   next note re-picks it bent); a wavy line for vibrato to the note's end; an arc with h or p from the note before it;
   a short slanted line for a slide. Above the string's line, never over a fret number. */
function fvDrawLeadMarks(g, T, i, x, y, w, on, pxPerBar, drawn){
  const ev = T.events[i], tc = ev.tech, col = on ? FV_STAGE.dot : FV_STAGE.text;
  const end = x + ev.len * pxPerBar - 10;
  let mx = x + w / 2 + 1;
  const kinds = [];
  g.save();
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
  const head = (ax, ay, dx, dy) => {
    const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
    g.beginPath(); g.moveTo(ax - 6 * ux - 4 * uy, ay - 6 * uy + 4 * ux); g.lineTo(ax, ay); g.lineTo(ax - 6 * ux + 4 * uy, ay - 6 * uy - 4 * ux); g.stroke();
  };
  if(tc.bend){
    const top = y - 21;
    g.beginPath();
    if(tc.prebend){ g.moveTo(mx + 5, y - 3); g.lineTo(mx + 5, top); g.stroke(); head(mx + 5, top, 0, -1); }
    else { g.moveTo(mx, y - 3); g.quadraticCurveTo(mx + 8, y - 4, mx + 8, top); g.stroke(); head(mx + 8, top, 0, -1); }
    const lab = typeof tabBendLabel === 'function' ? tabBendLabel(tc.bend) : String(tc.bend);
    g.font = fvFont(15, 800); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(lab, mx + (tc.prebend ? 5 : 8), top - 4);
    kinds.push(tc.prebend ? 'prebend' : 'bend');
    mx += 14;
    if(tc.release){
      g.beginPath(); g.moveTo(mx, top); g.quadraticCurveTo(mx + 7, top, mx + 7, y - 5); g.stroke(); head(mx + 7, y - 5, 0, 1);
      kinds.push('release');
      mx += 12;
    } else {
      const nx = T.events[i + 1];
      const repick = nx && nx.kind === 'note' && nx.tech && nx.tech.bend && nx.tech.prebend && FV_CORE.samePlace(nx.places[0], ev.places[0]);
      if(ev.len * (ev.bpb > 0 ? ev.bpb : T.bpb) >= 2 - 1e-9 || repick){
        g.setLineDash([5, 4]); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(mx, top + 1); g.lineTo(Math.max(mx + 8, end), top + 1); g.stroke();
        g.setLineDash([]); g.lineWidth = 2;
        kinds.push('hold');
      }
    }
  }
  if(tc.vibrato){
    const a = mx + 2, b = Math.max(a + 24, end), vy = y - 12;
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(a, vy);
    for(let px = a; px <= b; px += 1) g.lineTo(px, vy + 3 * Math.sin((px - a) / 5 * Math.PI));
    g.stroke(); g.lineWidth = 2;
    kinds.push('vibrato');
  }
  if(tc.into && tc.from){
    const pv = T.events[i - 1], px = x - (ev.at - pv.at) * pxPerBar;
    if(tc.into === 'slide'){
      const upward = ev.places[0].f > pv.places[0].f, sx = x - w / 2 - 3;
      g.beginPath(); g.moveTo(sx - 14, y + (upward ? 7 : -7)); g.lineTo(sx, y + (upward ? -7 : 7)); g.stroke();
      kinds.push('slide');
    } else {
      const a = px + 10, b = x - 10, top = y - 21;
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(a, y - 12); g.quadraticCurveTo((a + b) / 2, top - 6, b, y - 12); g.stroke();
      g.font = fvFont(15, 800); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText(tc.into, (a + b) / 2, top - 7);
      kinds.push(tc.into);
    }
  }
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if(drawn) drawn.marks.push({ i, x, y, on, kinds });
}
/* THE NEXT CHART (Jonathan, 2026-12-31): the next chord as a small chord chart, "Next: G" over it, on the stage's right
   from the moment the chord before it starts (and in the lead-in or a rest before it), so a beginner has the whole chord
   to read it; the dark discs on the neck still come in the last beat. A place no disc and no fret number uses in any
   song. White, never gold: gold is what to play now. Strings left to right from the low E, as every chord chart on the
   site; the finger numbers only where the neck has them; from the first fret, or, for a chord past fret 4, from its
   lowest fret, whose number is beside it. Not in What's Next?, where it would be the answer. */
const FV_NEXT = Object.freeze({ x: 1104, y: 338, w: 130, h: 104, left: 42, right: 20, rows: 4, panel: '#100d18', panelA: 0.55, dotR: 12, size: 19 });
function fvDrawNext(g, st, drawn){
  const s = fvS, N = FV_NEXT, ev = st.next >= 0 ? fvT().events[st.next] : null;
  if(!ev || ev.kind !== 'chord' || s.game) return '';
  const words = t('fv.next', { chord: ev.name }), down = ev.places.filter(p => p.f > 0).map(p => p.f);
  const hi = Math.max(1, ...down), base = hi > N.rows ? Math.min(...down) : 1, rows = Math.max(N.rows, hi - base + 1);
  const sx = N.w / 5, fy = N.h / rows, at = p => [N.x + p.s * sx, N.y + (p.f - base + 0.5) * fy], box = { x: N.x - N.left, y: N.y - 70, w: N.w + N.left + N.right, h: N.h + 84 }, r = Math.min(N.dotR, fy / 2 - 1);
  const line = (x1, y1, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  g.save();
  g.globalAlpha = N.panelA; g.fillStyle = N.panel; g.beginPath(); g.roundRect(box.x, box.y, box.w, box.h, 14); g.fill();
  g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'butt';
  g.fillStyle = FV_STAGE.text; g.font = fvFont(24, 800); g.fillText(words, N.x + N.w / 2, N.y - 47, N.w + 28);
  g.strokeStyle = FV_STAGE.text2;
  for(let i = 0; i < 6; i++) line(N.x + i * sx, N.y, N.x + i * sx, N.y + N.h, 2);
  for(let i = 0; i <= rows; i++) line(N.x - 1, N.y + i * fy, N.x + N.w + 1, N.y + i * fy, i === 0 && base === 1 ? 6 : 2);
  if(base > 1){ g.font = fvFont(N.size, 700); g.textAlign = 'right'; g.fillText(String(base), N.x - 14, N.y + fy / 2); g.textAlign = 'center'; }
  for(let si = 0; si < 6; si++){
    const p = ev.places.find(q => q.s === si), x = N.x + si * sx;
    if(!p){ g.strokeStyle = FV_STAGE.text2; line(x - 5, N.y - 23, x + 5, N.y - 13, 2.5); line(x + 5, N.y - 23, x - 5, N.y - 13, 2.5); }
    else if(p.f === 0){ g.strokeStyle = FV_STAGE.text; g.lineWidth = 2.5; g.beginPath(); g.arc(x, N.y - 18, 6.5, 0, Math.PI * 2); g.stroke(); }
    else {
      const [dx, dy] = at(p);
      g.fillStyle = FV_STAGE.text; g.beginPath(); g.arc(dx, dy, r, 0, Math.PI * 2); g.fill();
      if(p.finger){ g.fillStyle = FV_STAGE.bg; g.font = fvFont(N.size, 800); g.fillText(String(p.finger), dx, dy + 1); }
    }
  }
  g.restore();
  drawn.next = { name: ev.name, words, base, rows, box,
                 dots: ev.places.filter(p => p.f > 0).map(p => ({ s: p.s, f: p.f, finger: p.finger || null, x: at(p)[0], y: at(p)[1] })),
                 open: ev.places.filter(p => p.f === 0).map(p => p.s), muted: ev.muted.slice() };
  return words;
}
/* The chord's name and what the fingers do at the change (only where the site knows the fingers of both chords). Bottom
   left, under nothing. */
function fvDrawChordName(g, st, chord, drawn, next){
  const x = 48, y = 668;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = fvFont(46, 800); g.fillStyle = FV_STAGE.dot;
  g.fillText(chord.name, x, y);
  drawn.label = { name: chord.name, next };
  if(st.nextName && chord.fingers && chord.nextFingers){
    const keep = [...new Set(chord.stay.map(p => p.finger).filter(Boolean))].sort((a, b) => a - b);
    const line = fvStayLine(keep);
    g.font = fvFont(20, 600); g.fillStyle = keep.length ? FV_STAGE.stay : FV_STAGE.text2;
    g.fillText(line, x, y + 30);
    drawn.stayLine = line;
  }
}
/* "Finger 1 stays down." / "Fingers 1 and 2 stay down." / "Every finger moves." */
function fvStayLine(keep){
  if(!keep.length) return t('fv.stay.none');
  if(keep.length === 1) return t('fv.stay.one', { n: keep[0] });
  return t('fv.stay.many', { list: keep.slice(0, -1).join(', '), last: keep[keep.length - 1] });
}

/* ── &fvdebug=1: a read-only hook for tools ── */
function fvDebugHook(){
  window.__fv = {
    defaults: FV_DEFAULTS,
    state: () => {
      const s = fvS;
      if(!s) return null;
      return { id: s.id, open: !!s.ok, playing: s.playing, waiting: !!s.waiting, recording: !!s.recording, part: s.part, pos: s.pos, ended: s.ended, stop: s.stop, guitar: s.guitar, chords: s.chords, gpart: s.gpart,
               loop: s.loop, build: s.build, laps: s.laps, climb: s.climb, spare: !!(s.spare && s.spare.readyState >= 3),
               slow: s.root.dataset.slow, rate: s.root.dataset.rate, src: s.src, raf: !!s.raf,
               audio: s.audio ? { paused: s.audio.paused, src: s.audio.src, rate: s.audio.playbackRate, t: s.audio.currentTime } : null,
               neck: s.neck ? { ready: s.neck.ready, count: s.neck.count, want: s.neck.want, maxFret: s.neck.maxFret } : null };
    },
    timeline: () => fvS && fvS.ok ? fvS.ok.T : null,
    engine: () => fvS ? fvS.last : null,
    drawn: () => fvS ? fvS.drawn : null,
    places: () => fvPlaces(),
    /* A place on the canvas under the camera the stage has at `bars` (the camera follows a travelling riff). */
    placeAt: (bars, si, f) => fvS && fvS.neck ? fvPlaceIn(fvCamAt(bars), { s: si, f }) : null,
    win: () => fvS ? fvS.win : null,
    seek: bars => { if(!fvS || !fvS.ok) return; fvStop(); fvS.pos = bars; fvS.ended = false; fvDraw(bars); fvPaintControls(); return fvS.drawn; }
  };
}
