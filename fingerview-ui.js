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
   name, "Next: G" and what the fingers do at the change ("Finger 1 stays
   down.", a green ring on it) at the stage's foot; the next shape's places
   as dark discs in the last counted beat. A Part picker and a Song picker; a
   song behind the sign-in loads through songFileWaitThen().

   Save video (Part 3): for the teacher's account only (isGatePreviewer()), a
   slot under the controls and fingerview-video.js, loaded on demand here; the
   view calls fvVideoHook() from fvStop() and fvClose(), and fvPaintControls()
   asks fvVideoPaint() first. A student's account never loads that file.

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
   the last counted beat before the change. */
const FV_DEFAULTS = Object.freeze({ stop: 3, guitar: true, travel: true, leadInBars: 1, laneBeats: 8, part: 'whole', nextBeats: 1 });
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

let fvS = null;   // the open view, or null

/* ── Who may open which card ──
   The same test the site's own card links use (caCardLinkHtml), plus a
   "Keep practicing" pin (caIsPinOnly: the page opens a pinned card too, so a
   reload after a Section pick on its view still opens it), and the teacher's
   account / the dev bypass for any card (isGatePreviewer). Returns
   { a: the raw entry, v: what the card would play (caView), L, T } or null. */
function fvCanOpen(id, gpart){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id);
  if(!raw || raw.view !== 'card' || !raw.card) return null;
  let may = !!(fvS && fvS.fromCard === id);   /* opened by the song's own button: the card is on screen (fvLaunchFromCard) */
  try { may = may || caIsVisible(raw) || caIsPlayAlongOnly(raw) || caIsPinOnly(raw) || (isGatePreviewer() && !isGuestUser()); } catch(e){ /* may stays */ }
  if(!may) return null;
  const v = fvCardView(raw, gpart), L = v && pcLayout(v);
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
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'fv-title');
  document.body.appendChild(root);
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  fvS = { root, id, debug: !!opts.debug, reduce, playing: false, audio: null, raf: 0, pos: 0, ended: false,
          stop: FV_DEFAULTS.stop, guitar: FV_DEFAULTS.guitar, part: null, neck: null, ok: null, drawn: null, last: null, listeners: [],
          fromCard: opts.fromCard ? id : null };
  fvListen(document, 'visibilitychange', () => { if(document.hidden) fvStop(); });
  fvListen(window, 'pagehide', () => fvStop());
  fvListen(window, 'gc-langchange', () => { fvStop(); fvRender(); });
  fvListen(root, 'keydown', fvKeydown);
  fvWatchSignOut();
  fvLoadSong(id, opts.part, opts.gpart);
  if(fvS.debug) fvDebugHook();
}
/* Show song `id` at its start, on Normal, the Guitar switch as the card opens and the part `part` (a section
   number from 1, as &part= gives it; anything else is Whole song); guitar part `gpart` (GUITAR PARTS; &gpart=), else
   the one the card shows. `keep` (a Part switch press): the speed, the Guitar switch and the section stay. */
function fvLoadSong(id, part, gpart, keep){
  const s = fvS;
  fvStop();
  s.id = id;
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id);
  const parts = raw ? fvGuitarParts(raw) : [];
  s.gpart = !parts.length ? null : parts.includes(gpart) ? gpart : fvCardPart(raw);
  s.ok = fvCanOpen(id, s.gpart);
  if(!keep){
    s.stop = FV_DEFAULTS.stop;
    s.guitar = FV_DEFAULTS.guitar;
  }
  const sec = keep ? s.part : null;
  s.part = null;
  s.ended = false;
  s.src = null;
  if(s.ok){
    const n = parseInt(part, 10), secs = s.ok.L.sections;
    if(secs.length > 1 && n >= 1 && n <= secs.length && String(n) === String(part).trim()) s.part = n - 1;
    if(keep && sec != null && sec < secs.length) s.part = sec;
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
  fvLoadSong(s.id, null, name, true);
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
  s.pos = fvPartFrom() - fvLeadInBars();
  s.ended = false;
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
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch(e){ /* history not available */ }
}
function fvListen(target, type, fn){
  target.addEventListener(type, fn);
  fvS.listeners.push(() => target.removeEventListener(type, fn));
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
  s.listeners.forEach(f => f());
  if(s.root && s.root.parentNode) s.root.parentNode.removeChild(s.root);
  if(typeof closeOverlay === 'function') closeOverlay();
  try { delete window.__fv; } catch(e){ /* gone */ }
  /* Drop the flag from the address without a reload, so a reload does not reopen the view. */
  try {
    const u = new URL(window.location.href);
    ['fv', 'fvdebug', 'part', 'gpart'].forEach(k => u.searchParams.delete(k));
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

/* ── Play, pause, the ways out ── */
function fvPlay(){
  if(!fvS || !fvS.ok) return;
  if(window.coachMicLive) return;          // never play into a live mic (pcStart's guard)
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();   // the site's one-sound rule; calls fvStop() too
  if(!fvS) return;
  if(fvS.ended || fvS.pos >= fvPartTo() - 1e-6 || fvS.pos < fvPartFrom() - fvLeadInBars() - 1e-6){ fvS.pos = fvPartFrom() - fvLeadInBars(); fvS.ended = false; }
  fvSetRootClock();
  const s = fvS, from = s.pos, d = s.root.dataset;
  const src = snippetSrc(s.ok.L.tr, d.slow === '1', d.guitar === '1');
  /* A song that needs sign-in (SONG FILES): load it first, then the same press again (pcStart's gate). */
  if(songFileNeedsLoad(src)){ s.src = src; songFileWaitThen(s.root, src, () => fvPlay(), fvWaitUi()); return; }
  s.src = src;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = false;
  audio.src = s.src;
  slowestApplyRate(audio, pcRate(s.root));
  s.audio = audio;
  s.playing = true;
  audio.addEventListener('error', () => { if(fvS === s && s.audio === audio){ fvStop(); if(typeof songLoadFailed === 'function') songLoadFailed(); } }, { once: true });
  const begin = () => {
    if(fvS !== s || s.audio !== audio) return;
    /* Heard bars `from` = the file at fvTimeAt(from) less the lead shift (THE LEAD). */
    try { audio.currentTime = Math.max(0, fvTimeAt(from) - pcLeadShift(s.root)); } catch(e){ /* not seekable yet */ }
    audio.play().catch(() => {});
    if(!s.raf) s.raf = requestAnimationFrame(fvFrame);
  };
  if(audio.readyState >= 1) begin();
  else audio.addEventListener('loadedmetadata', begin, { once: true });
  fvPaintControls();
}
function fvFrame(){
  const s = fvS;
  if(!s) return;
  s.raf = 0;
  if(!s.playing || !s.audio) return;
  const a = s.audio;
  const bars = snipBarsAt(s.win, a.currentTime + pcLeadShift(s.root));
  if(bars >= fvPartTo() || a.ended){
    fvStop();
    s.pos = fvPartTo();
    s.ended = true;
    fvDraw(s.pos);
    fvPaintControls();
    return;
  }
  /* While a seek is still landing, keep the place the element was sent to. */
  if(!a.seeking) s.pos = bars;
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
  if(s.raf){ cancelAnimationFrame(s.raf); s.raf = 0; }
  if(s.audio){ try { s.audio.pause(); s.audio.removeAttribute('src'); s.audio.load(); } catch(e){ /* gone */ } s.audio = null; }
  if(typeof killRingingPlucks === 'function') { try { killRingingPlucks(); } catch(e){ /* not loaded */ } }
  if(was && s.root && s.root.isConnected){ fvDraw(s.pos); fvPaintControls(); }
}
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
  fvStop();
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
/* Never while a video is being saved (its controls are off; this holds if one is reached anyway). */
function fvSetStop(i){ if(!fvS || fvS.recording || fvS.stop === i) return; fvS.stop = i; fvRetrack(); }
function fvSetGuitar(on){ if(!fvS || fvS.recording || fvS.guitar === on) return; fvS.guitar = on; fvRetrack(); }
/* Back one / Next one: pause, move to that note's or chord's start, show it, sound it once through playNote().
   A chord is the card's own notes (its midi list), strummed from the lowest string up as strumChord() does. */
function fvStepBy(dir){
  if(!fvS || !fvS.ok) return;
  fvStop();
  const T = fvS.ok.T, i = FV_CORE.fvStep(T, fvS.pos, dir);
  if(i < 0) return;
  const ev = T.events[i];
  fvS.pos = ev.at;
  fvS.ended = false;
  if(!window.coachMicLive) fvSound(ev);
  fvDraw(fvS.pos);
  fvPaintControls(true);
}
function fvSound(ev){
  if(ev.kind !== 'chord'){ ev.midi.forEach(m => playNote(m, null)); return; }
  const midis = ev.midi.slice().sort((a, b) => a - b);
  if(!midis.length) return;
  const ctx = getAudioCtx(), t0 = ctx.currentTime, g = chordGain(midis.length, true);
  midis.forEach((m, k) => playNote(m, g, t0 + k * FV_STRUM_SEC));
}
function fvKeydown(e){
  if(!fvS) return;
  if(e.key === 'Escape'){ e.preventDefault(); fvClose(); return; }
  if(e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const onButton = e.target && e.target.closest && e.target.closest('button, select, input');
  if((e.key === ' ' || e.key === 'Spacebar') && !onButton){ e.preventDefault(); fvToggle(); return; }
  if(e.key === 'ArrowLeft' && !(e.target && e.target.tagName === 'SELECT')){ e.preventDefault(); fvStepBy(-1); return; }
  if(e.key === 'ArrowRight' && !(e.target && e.target.tagName === 'SELECT')){ e.preventDefault(); fvStepBy(1); return; }
}

/* ── The page around the stage ── */
function fvEsc(s){ return typeof escHtml === 'function' ? escHtml(s) : String(s); }
function fvRender(){
  const s = fvS;
  if(!s) return;
  const close = `<button type="button" class="fv-close" data-act="close">${fvEsc(t('gate.closeAria'))}</button>`;
  if(!s.ok){
    s.root.innerHTML = `<div class="fv-box fv-cant"><div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(t('fv.title'))}</h2>${close}</div>`
      + `<p class="fv-cant-line">${fvEsc(t('fv.cantOpen'))}</p></div>`;
    fvWire();
    if(typeof openOverlay === 'function' && !s.overlayOpen){ openOverlay(s.root, s.root.querySelector('.fv-close')); s.overlayOpen = true; }
    return;
  }
  /* The speed and Guitar controls are the play-along card's own (pcSpeed3Html / pcSpeedSwitchHtml / pcGuitarSwitchHtml,
     app/cards.js), the same look (Jonathan, 2026-12-12: "make the speed selector look like the play along. no need for
     different looks"). Their inline handlers look for a card (.pc) and do nothing here; fvWire() listens instead. */
  const tr = s.ok.L.tr, card = s.ok.v.card;
  const speed = (card.slowest || pcOneFile(tr)) ? pcSpeed3Html(tr, true, card, false, s.stop) : pcSpeedSwitchHtml(true, false);
  const guitar = s.hasFull ? pcGuitarSwitchHtml() : '';
  const T = s.ok.T;
  /* The legend: only the lines this song uses (code-hygiene rule 5). */
  const notes = T.events.filter(e => e.kind === 'note'), chords = T.events.filter(e => e.kind === 'chord');
  const hasOpen = T.events.some(e => e.kind !== 'rest' && e.places.some(p => p.f === 0));
  const legendKeys = [];
  if(chords.some(e => e.fingers)) legendKeys.push('fv.legend.fingers');
  if(hasOpen) legendKeys.push('fv.legend.open');
  if(chords.some(e => e.muted.length)) legendKeys.push('fv.legend.x');
  if(notes.length > 1) legendKeys.push('fv.legend.ring');
  if(T.changes > 0 && chords.length) legendKeys.push('fv.legend.rings');
  const legend = legendKeys.map(k => `<li>${fvEsc(t(k))}</li>`).join('');
  const chordSteps = T.hasChords && !T.hasNotes;
  const songs = fvSongList();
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
  s.root.innerHTML = `<div class="fv-box">`
    /* The heading is the view's name: the Song picker beside it names the song (2026-12-13, "eliminate redundancies":
       the song's title was there twice). */
    + `<div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(t('fv.title'))}</h2>${songPick}${partPick}${close}</div>`
    + `<div class="fv-main">`
    +   `<div class="fv-stagecol"><canvas class="fv-stage" width="${FV_STAGE.W}" height="${FV_STAGE.H}" role="img" aria-label="${fvEsc(t('fv.stageName'))}"></canvas>`
    +   `<p class="fv-now" aria-live="off"></p></div>`
    +   `<div class="fv-ctrls">`
    +     gpartRow
    +     `<p class="fv-dir">${fvEsc(t(T.hasChords ? 'fv.directions.chords' : 'fv.directions.riff'))}</p>`
    +     `<div class="fv-row"><button type="button" class="fv-play" data-act="play"></button><button type="button" class="fv-btn" data-act="over">${fvEsc(t('rep.startOver'))}</button></div>`
    +     `<div class="sf-line" role="status"></div>`
    +     `<div class="fv-speed">${speed}${guitar}</div>`
    +     `<div class="fv-row"><button type="button" class="fv-btn" data-act="prev">&#x2190; ${fvEsc(t(chordSteps ? 'fv.prevChord' : 'fv.prevNote'))}</button><button type="button" class="fv-btn" data-act="next">${fvEsc(t(chordSteps ? 'fv.nextChord' : 'fv.nextNote'))} &#x2192;</button></div>`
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
  if(typeof openOverlay === 'function' && !s.overlayOpen){ openOverlay(s.root, s.root.querySelector('.fv-play')); s.overlayOpen = true; }
  else { const p = s.root.querySelector('.fv-play'); if(p) try { p.focus({ preventScroll: true }); } catch(e){ p.focus(); } }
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
  fvS.root.querySelectorAll('[data-gpart]').forEach(b => b.addEventListener('click', () => fvPickGuitarPart(b.dataset.gpart)));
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
  if(typeof fvVideoPaint === 'function' && fvVideoPaint()) return;   // a video is being saved: its panel only
  const q = sel => s.root.querySelector(sel);
  const play = q('.fv-play');
  if(play){
    const on = s.playing || !!s.waiting;
    play.innerHTML = (on ? '' : '&#x25B6; ') + fvEsc(t(on ? 'qs.pause' : 'ca.cardPlay'));
    play.classList.toggle('playing', on);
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
  const T = s.ok.T, prev = q('[data-act="prev"]'), next = q('[data-act="next"]');
  /* While the song plays a press pauses it and steps from where it is, so both stay on. */
  if(prev) prev.disabled = !s.playing && FV_CORE.fvStep(T, s.pos, -1) < 0;
  if(next) next.disabled = !s.playing && FV_CORE.fvStep(T, s.pos, 1) < 0;
  const now = q('.fv-now');
  if(now) now.setAttribute('aria-live', s.playing ? 'off' : 'polite');
  if(stepped && now) now.textContent = fvNowText(s.last);
}
function fvStringName(si){
  return t(['fret.stringLowE', 'fret.stringA', 'fret.stringD', 'fret.stringG', 'fret.stringB', 'fret.stringHighE'][si]);
}
/* The "now" line: what is sounding, in words. */
function fvNowText(st){
  if(!st || st.cur < 0) return '';
  const ev = fvS.ok.T.events[st.cur], p = ev.places[0];
  if(ev.kind === 'chord') return ev.name;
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
  /* Each event's own camera target (a followed song): toward its places, held back until it fits. */
  const aim = T.events.map(e => {
    if(!follow || e.kind === 'rest' || !e.places.length) return null;
    const x = Math.max(xa, Math.min(xb, e.places.reduce((t, p) => t + fvSpotX(p.f), 0) / e.places.length));
    for(let w = 1; w > 0.01; w -= 0.2){ const tx = mid + 0.55 * w * (x - mid); if(fits(fvCamera(tx, dist), e)) return tx; }
    return mid;
  });
  s.neck = { ready: true, maxFret, lastFret: Math.max(15, maxFret + 1), xEnd: fvFX(Math.max(16.4, maxFret + 5)), lo, hi, xa, xb,
             mid, dist, follow, aim, count: 6 * (maxFret + 1), want: 6 * (maxFret + 1) };
  if(done) done();
}
/* Where the camera aims at `bars`: the sounding (or last) event's own target; before the first, the first's. */
function fvAimAt(bars){
  const T = fvS.ok.T, nk = fvS.neck;
  let k = FV_CORE.startedAt(T, bars);
  while(k >= 0 && nk.aim[k] == null) k--;
  if(k < 0) k = nk.aim.findIndex(x => x != null);
  return k >= 0 ? nk.aim[k] : nk.mid;
}
/* The camera at `bars` (a pure function of the place in the song and the speed, so a paused frame, a video frame and
   a playing frame at the same place agree): a followed song's aim, smoothed over +/- followSec. */
function fvCamAt(bars){
  const nk = fvS.neck;
  if(!nk.follow) return fvCamera(nk.mid, nk.dist);
  const spb = fvSecPerBar();
  let acc = 0, wsum = 0;
  for(let j = -14; j <= 14; j++){
    const tau = j * FV_CAM.followSec / 14, w = Math.exp(-tau * tau / 0.5);
    acc += fvSteadyAim(bars + tau / spb, spb) * w; wsum += w;
  }
  return fvCamera(acc / wsum, nk.dist);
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

/* ── The stage, one frame ── */
function fvDraw(bars){
  const s = fvS;
  if(!s || !s.ok || !s.g || !s.neck) return;
  const g = s.g, W = FV_STAGE.W, H = FV_STAGE.H, T = s.ok.T, nk = s.neck;
  const spb = fvSecPerBar();
  const laneAhead = FV_LANE_BEATS / T.bpb;
  const headX = FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt;
  const pxPerBar = (FV_LANE.right - headX) / laneAhead;
  const travel = FV_TRAVEL && !s.reduce;
  const moving = s.playing || !!s.recording;   // a video being saved draws as the song playing
  const opts = { travel, travelBars: FV_TRAVEL_SEC / spb, trailBars: 0,
                 laneAhead, laneBehind: (headX - FV_LANE.left) / pxPerBar, nextBeats: FV_NEXT_BEATS };
  const st = FV_CORE.fvStateAt(T, bars, opts);
  s.last = st;
  const c = s.cam = fvCamAt(bars);
  const drawn = { bars, headX, cam: { tx: c.tx, dist: c.dist }, laneY: {}, lane: [], names: [], frets: [], dot: null, ring: null, trail: 0, streak: false,
                  streaks: 0, chord: null, hold: null, rings: [], label: null, stayLine: '' };
  const curEv = st.cur >= 0 ? T.events[st.cur] : null;
  /* Seconds since the last pick or strum that is still sounding (a chord carried on is strummed again). */
  const lastEv = st.last >= 0 ? T.events[st.last] : null;
  const sinceSec = curEv && lastEv && lastEv.kind !== 'rest' ? (bars - lastEv.at) * spb : -1;

  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.drawImage(fvNeckLayer(c), 0, 0);

  /* Fret numbers along the far edge: the frets played now gold, the rest dim. */
  const lit = {};
  if(curEv) curEv.places.forEach(p => { if(p.f > 0) lit[p.f] = true; });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for(let i = 1; i <= nk.lastFret && fvFX(i) < nk.xEnd; i++){
    const xm = (fvFX(i) + fvFX(i - 1)) / 2, q = fvP(c, xm, fvEdge(xm, 1) + 0.42, 0.25);
    if(q[1] < FV_LANE.band || q[0] < 10 || q[0] > W - 10 || q[1] > H - 10) continue;
    g.font = fvFont(Math.max(20, q[2] * 0.4), 800);
    g.fillStyle = lit[i] ? FV_STAGE.dot : FV_STAGE.text3;
    g.fillText(String(i), q[0], q[1]);
    drawn.frets.push({ f: i, x: q[0], y: q[1], lit: !!lit[i] });
  }

  fvDrawStrings(g, c, curEv, sinceSec, moving, drawn);

  /* What comes next: quiet dark discs at the next note's or chord's places that differ from now, fading as the
     fingers arrive. */
  const chord = st.chord, ck = chord && chord.k >= 0 ? fvEase(chord.k) : -1;
  const hold = st.hold, hk = hold && hold.k >= 0 ? fvEase(hold.k) : -1;   // HELD SHAPES (fingerview-core.js)
  const ghosts = [];
  if(st.ring) ghosts.push({ p: st.ring, a: st.dot && st.dot.k < 1 ? 1 - fvEase(st.dot.k) : 1, kind: 'ring' });
  st.rings.forEach(r => ghosts.push({ p: r, a: ck >= 0 ? 1 - ck : hk >= 0 ? 1 - hk : 1, kind: 'rings' }));
  ghosts.forEach(gh => {
    const pl = fvPlaceIn(c, gh.p);
    if(gh.kind === 'ring') drawn.ring = { x: pl.x, y: pl.y, s: gh.p.s, f: gh.p.f };
    else drawn.rings.push({ s: gh.p.s, f: gh.p.f, x: pl.x, y: pl.y, finger: gh.p.finger || null });
    if(gh.a <= 0.03) return;
    if(gh.p.f === 0){ fvNutRing(g, c, gh.p.s, FV_STAGE.nextEdge, 0.75 * gh.a); return; }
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
    const k = d.k < 1 && !same ? fvEase(d.k) : 1;
    const lifted = k < 1;
    discs.push({ x: fvLerp(A.x, B.x, k), y: fvLerp(A.y, B.y, k), lift: litLeaves ? hk * 0.9 : lifted ? Math.sin(Math.PI * k) : 0, a: litLeaves ? 1 - hk : 1,
                 finger: lifted ? null : d.to.finger,
                 open: !lifted && d.to.f === 0, s: d.to.s, from: lifted ? A : null, to: B, k, tag: 'note', f: d.to.f });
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
  const streaks = discs.filter(d => d.from).map(d => ({ A: d.from, B: d.to, p: d.k, after: 0 }));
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
  streaks.forEach(sk => { if(fvStreak(g, c, sk)) drawn.streaks++; });
  drawn.streak = drawn.streaks > 0;

  /* Open strings played: a gold ring at the nut. Strings not played in a chord: a small dim X there. */
  const ringIn = Math.min(1, Math.max(0, sinceSec) / 0.12);
  const openNow = chord ? chord.open : (st.dot && st.dot.k === 1 && st.dot.to.f === 0 ? [st.dot.to.s] : []);
  openNow.forEach(si => fvNutRing(g, c, si, FV_STAGE.dot, moving ? ringIn : 1));
  if(chord) chord.muted.forEach(si => fvNutX(g, c, si));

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
    fvDisc(g, c, d.x, d.y, z, R, press > 0.5 ? FV_STAGE.dot : FV_STAGE.dotLift, FV_STAGE.dotEdge, d.finger, FV_STAGE.ink, d.a * fvLerp(0.8, 1, press));
  });

  /* What the tools read back. */
  const q0 = d => { const q = fvP(c, d.x, d.y, FV_NECK.discZ + FV_NECK.lift * d.lift); return { x: q[0], y: q[1], r: FV_NECK.disc * q[2] }; };
  const dd = discs.find(d => d.tag === 'note');
  if(dd){
    const q = dd.open ? fvPlaceIn(c, st.dot.to) : q0(dd);
    drawn.dot = { x: q.x, y: q.y, r: q.r, k: st.dot.k, s: st.dot.to.s, f: st.dot.to.f, lifted: dd.lift > 0, open: !!dd.open };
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
  if(chord) fvDrawChordName(g, st, chord, drawn);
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
/* A ring at the nut on string si (an open string played; the next note's open string, quieter). */
function fvNutRing(g, c, si, colour, alpha){
  fvOnBoard(g, c, -0.5, fvSY(si, 0), 0.07, () => { g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.stroke(); });
}
/* A small dim X at the nut on a string a chord does not play. */
function fvNutX(g, c, si){
  fvOnBoard(g, c, -0.5, fvSY(si, 0), 0.07, () => {
    g.globalAlpha = 0.6; g.strokeStyle = FV_STAGE.text; g.lineWidth = 3; g.lineCap = 'round';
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
function fvDrawStrings(g, c, ev, sinceSec, moving, drawn){
  const s = fvS, XE = s.neck.xEnd;
  drawn.hot = [];
  for(let si = 0; si < 6; si++){
    let glow = 0, amp = 0, from = 0;
    const pl = ev ? ev.places.find(p => p.s === si) : null;
    if(pl && sinceSec >= 0){
      const dt = sinceSec - (ev.kind === 'chord' ? si * 0.018 : 0);
      if(dt >= 0){ glow = Math.exp(-dt / 0.6); amp = FV_SHAKE.amp * Math.exp(-dt / FV_SHAKE.decaySec); }
      from = pl.f > 0 ? fvFX(pl.f) : 0;
    }
    const hot = Math.min(1, glow * 4.2);
    const shake = moving && !s.reduce && amp > 0.001;
    const tSec = (s.pos || 0) * fvSecPerBar();
    const pts = [fvP(c, -0.28, fvSY(si, 0), 0.09)];
    const N = shake ? 28 : 8;
    pts.push(fvP(c, from, fvSY(si, from), 0.09));
    for(let k = 1; k <= N; k++){
      const u = k / N, x = from + (XE + 6 - from) * u;
      pts.push(fvP(c, x, fvSY(si, x) + (shake ? amp * Math.sin(Math.PI * u) * Math.sin(tSec * 70 + si * 1.7 + u * 4) : 0), 0.09));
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
  const lift = Math.sin(Math.PI * p);
  const h = fvP(c, fvLerp(A.x, B.x, p), fvLerp(A.y, B.y, p), FV_NECK.discZ + FV_NECK.lift * lift);
  const tl = fvP(c, fvLerp(A.x, B.x, tp), fvLerp(A.y, B.y, tp), FV_NECK.discZ + FV_NECK.lift * Math.sin(Math.PI * tp));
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
/* The TAB at the top: the numbers slide right to left through the gold playhead and turn gold on it when HEARD;
   passed ones dim; the chords' names above their columns. */
function fvDrawLane(g, st, drawn, headX, pxPerBar){
  const L = FV_LANE, P = fvPaint();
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
  g.beginPath(); g.rect(L.left - 4, laneTop - 4, L.right - L.left + 8, laneBot - laneTop + 8); g.clip();
  const names = [];
  st.lane.forEach(n => {
    const x = headX + n.dx * pxPerBar, on = n.i === st.cur;
    const edgeA = Math.max(0, Math.min(1, (x - L.left + 10) / 90, (L.right + 10 - x) / 90));
    const alpha = edgeA * (n.passed && !on ? 0.35 : 1);
    g.globalAlpha = alpha;
    g.font = fvFont(22, 800);
    n.places.forEach(p => {
      const letter = FV_CORE.LANE_ORDER[5 - p.s], y = drawn.laneY[letter];
      const txt = String(p.f), w = g.measureText(txt).width + 8;
      g.fillStyle = FV_STAGE.bg; g.fillRect(x - w / 2, y - 11, w, 22);
      g.fillStyle = on ? FV_STAGE.dot : FV_STAGE.text;
      g.fillText(txt, x, y + 1);
      drawn.lane.push({ i: n.i, x, y, text: txt, on });
    });
    if(n.kind === 'chord') names.push({ i: n.i, x, name: n.name, on, alpha });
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
  g.beginPath(); g.moveTo(headX, laneTop); g.lineTo(headX, laneBot); g.stroke();
}
/* The chord's name, "Next: G", and what the fingers do at the change (only where the site knows the fingers of both
   chords). Bottom left, under nothing. */
function fvDrawChordName(g, st, chord, drawn){
  const x = 48, y = 668;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = fvFont(46, 800); g.fillStyle = FV_STAGE.dot;
  g.fillText(chord.name, x, y);
  const w = g.measureText(chord.name).width;
  let next = '';
  if(st.nextName){
    next = t('fv.next', { chord: st.nextName });
    g.font = fvFont(22, 500); g.fillStyle = FV_STAGE.text2;
    g.fillText(next, x + w + 18, y - 2);
  }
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
      return { id: s.id, open: !!s.ok, playing: s.playing, waiting: !!s.waiting, recording: !!s.recording, part: s.part, pos: s.pos, ended: s.ended, stop: s.stop, guitar: s.guitar,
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
