/* ══════════════════════════════════════════════════════════════════════
   fingerview-ui.js — Fretboard Animation (first called Finger View): the view.
   Loaded on demand by fingerview-site-adapter.js (the song's "Fretboard
   Animation" button on a practice card, or ?fv=<card id> in the address),
   after fingerview-core.js.

   An overlay over the app (role="dialog", aria-modal, openOverlay()) with ONE
   canvas, 1280x720, always light: the TAB lane at the top (fret numbers
   slide right to left through a fixed playhead and sit on it when their note
   is HEARD), the neck under it (trainerFretboardSvg(), guitar-diagrams.js,
   drawn as a data: image so the canvas stays readable by code), and the
   finger dot. "A dot is a finger that is down, and the bright one is the note
   sounding now."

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
     the neck      trainerFretboardSvg(), its dots' places read back from it
   Its own transport: it never drives the card's player and never sets
   pcState. Nothing is saved or sent; the microphone is never asked for.

   Chord songs (Part 2): a chord's fretted places are dots, its open strings
   an O and its unplayed strings an X at the nut, with the finger number in a
   dot only when the card's shape is exactly CHORD_DIAGRAMS' (the engine reads
   both, the view types none). "Next: G" beside the chord's name; the next
   shape's places as green dots (FV_STAGE.next) in the last counted beat. Every
   place is a filled dot, an open string's too (Jonathan: colours, not filled
   against not filled). A Part picker and a Song
   picker; a song behind the sign-in loads through songFileWaitThen().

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
/* The dot travels to the next place. (No trail of discs behind it since 2026-12-12: Jonathan, "there's a lot going on
   so it's confusing"; the streak below shows the move.) */
const FV_TRAVEL = FV_DEFAULTS.travel;
const FV_TRAVEL_SEC = 0.12, FV_PULSE_SEC = 0.18;
/* The next note's or chord's green dots are very faded (Jonathan, 2026-12-12: "the upcoming fret should be very faded
   as well"): the disc at `disc`, its finger number or O, in the same green, at `mark`. */
const FV_NEXT_FADE = Object.freeze({ disc: 0.22, mark: 0.6 });
/* A dot on its way to the next place is a finger in the air: smaller and faded, with a faint streak back to where it
   left, so a paused picture or a video frame never shows it as a note fretted between the two (Jonathan, 2026-12-12:
   "there's nothing fretted at the 8th fret"; "maybe a movement line blurring dot a little would be helpful"). */
const FV_LIFT = Object.freeze({ scale: 0.7, alpha: 0.45, streak: 0.35 });
/* The streak: from nothing where the finger left to FV_LIFT.streak at the dot, as wide as the dot. */
function fvStreak(g, ax, ay, x, y, r){
  if(Math.hypot(x - ax, y - ay) < 1) return false;
  const grad = g.createLinearGradient(ax, ay, x, y), h = FV_STAGE.dot;
  const rgb = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');   // the dot's own colour
  grad.addColorStop(0, 'rgba(' + rgb + ',0)');
  grad.addColorStop(1, 'rgba(' + rgb + ',' + FV_LIFT.streak + ')');
  g.save();
  g.strokeStyle = grad; g.lineWidth = r * 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke();
  g.restore();
  return true;
}
/* The stage: the site's LIGHT palette (styles.css :root), in both palettes, so
   a video of it looks the same for everyone. */
const FV_STAGE = Object.freeze({
  W: 1280, H: 720,
  bg: '#ffffff', ground: '#f7f6f2', text: '#1e1c28', text2: '#545266', text3: '#575569',
  dot: '#5b52a8', dotSoft: '#eeedfe', line: '#c5c0ee',
  /* The next note's or chord's places: filled, in their own colour (Jonathan, 2026-12-12: "could the fingers be
     different colors instead of filled and not filled"). Every place is a filled dot now, open strings too. */
  next: '#3b6d11'
});
/* Where things sit on the canvas (canvas pixels). */
const FV_LANE = Object.freeze({ left: 76, right: 1252, top: 72, gap: 46, headAt: 0.25, letterX: 40 });
const FV_NECK = Object.freeze({ x: 20, y: 360, w: 1240 });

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

/* ── The neck: the site's own drawing, and its dot places ── */
function fvBuildNeck(done){
  const s = fvS, T = s.ok.T;
  const maxFret = Math.max(12, T.maxFret);
  const labels = [0, 1, 2, 3, 4, 5].map(fvStringName);
  const svg = trainerFretboardSvg({ maxFret, fretNumbers: false, stringLabels: labels, dots: [] }, { theme: 'web' });
  /* Every place: one call with a dot at every string and fret, its circles read back in order. */
  const all = [];
  for(let si = 0; si < 6; si++) for(let f = 0; f <= maxFret; f++) all.push({ s: si, f, style: 'plain' });
  const probe = trainerFretboardSvg({ maxFret, fretNumbers: false, dots: all }, { theme: 'web' });
  const circles = [...probe.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].slice(-all.length);
  const k = FV_NECK.w / 900;
  const places = {};
  all.forEach((d, i) => {
    const c = circles[i];
    places[d.s + ':' + d.f] = { x: FV_NECK.x + parseFloat(c[1]) * k, y: FV_NECK.y + parseFloat(c[2]) * k, r: parseFloat(c[3]) * k };
  });
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  const h = (vb ? parseFloat(vb[2]) : 200) * k;
  const img = new Image();
  s.neck = { img, ready: false, places, maxFret, h, count: circles.length, want: all.length };
  img.onload = () => { if(fvS === s){ s.neck.ready = true; done(); } };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function fvPlace(p){ return fvS.neck && fvS.neck.places[p.s + ':' + p.f]; }

/* ── The stage, one frame ── */
function fvDraw(bars){
  const s = fvS;
  if(!s || !s.ok || !s.g) return;
  const g = s.g, W = FV_STAGE.W, H = FV_STAGE.H, T = s.ok.T;
  const spb = fvSecPerBar();
  const laneAhead = FV_LANE_BEATS / T.bpb;
  const headX = FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt;
  const pxPerBar = (FV_LANE.right - headX) / laneAhead;
  const travel = FV_TRAVEL && !s.reduce;
  const moving = s.playing || !!s.recording;   // a video being saved draws as the song playing
  const st = FV_CORE.fvStateAt(T, bars, {
    travel, travelBars: FV_TRAVEL_SEC / spb, trailBars: 0,
    laneAhead, laneBehind: (headX - FV_LANE.left) / pxPerBar, nextBeats: FV_NEXT_BEATS
  });
  s.last = st;
  const drawn = { bars, headX, laneY: {}, lane: [], names: [], dot: null, ring: null, trail: 0, streak: false, chord: null, rings: [], label: null };

  g.save();
  g.fillStyle = FV_STAGE.bg;
  g.fillRect(0, 0, W, H);

  /* TAB lane: e B G D A E, top to bottom (the neck's order too). */
  const font = sz => `${sz}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  FV_CORE.LANE_ORDER.forEach((letter, row) => {
    const y = FV_LANE.top + row * FV_LANE.gap;
    drawn.laneY[letter] = y;
    g.strokeStyle = FV_STAGE.line; g.lineWidth = 2;
    g.beginPath(); g.moveTo(FV_LANE.left, y); g.lineTo(FV_LANE.right, y); g.stroke();
    g.fillStyle = FV_STAGE.text2; g.font = font(24); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, FV_LANE.letterX, y);
  });
  const laneTop = FV_LANE.top - 26, laneBot = FV_LANE.top + 5 * FV_LANE.gap + 26;
  g.strokeStyle = FV_STAGE.dot; g.lineWidth = 3;
  g.beginPath(); g.moveTo(headX, laneTop); g.lineTo(headX, laneBot); g.stroke();
  /* The numbers: on the playhead when HEARD; passed ones fade. (The clip reaches up over the chord names.) */
  g.save();
  g.beginPath(); g.rect(FV_LANE.left, laneTop - 32, FV_LANE.right - FV_LANE.left, laneBot - laneTop + 36); g.clip();
  const names = [];
  st.lane.forEach(n => {
    const x = headX + n.dx * pxPerBar;
    n.places.forEach(p => {
      const letter = FV_CORE.LANE_ORDER[5 - p.s], y = drawn.laneY[letter];
      const on = n.i === st.cur;
      /* Passed numbers fade toward the left edge; the last stretch on the right fades in, so none is cut off. */
      const fromRight = FV_LANE.right - x;
      const alpha = n.passed && !on ? Math.max(0.15, 0.55 + n.dx * pxPerBar / (headX - FV_LANE.left) * 0.4) : Math.max(0, Math.min(1, (fromRight - 10) / 60));
      g.globalAlpha = alpha;
      g.font = 'bold ' + font(30);
      const txt = String(p.f), w = g.measureText(txt).width + 12;
      g.fillStyle = FV_STAGE.bg; g.fillRect(x - w / 2, y - 18, w, 36);
      g.fillStyle = on ? FV_STAGE.dot : FV_STAGE.text;
      g.fillText(txt, x, y + 1);
      drawn.lane.push({ i: n.i, x, y, text: txt, on });
    });
    if(n.kind === 'chord') names.push({ i: n.i, x, name: n.name, on: n.i === st.cur, alpha: g.globalAlpha });
  });
  /* The chords' names above the lane, over their stacks. Where two would touch (chords a beat or less apart), the one
     sounding now is kept, then each from the left that has room. */
  g.font = 'bold ' + font(24);
  names.forEach(nm => { nm.w = g.measureText(nm.name).width; });
  const placed = [];
  const fits = nm => placed.every(o => nm.x + nm.w / 2 + 8 <= o.x - o.w / 2 || nm.x - nm.w / 2 - 8 >= o.x + o.w / 2);
  names.filter(nm => nm.on).concat(names.filter(nm => !nm.on)).forEach(nm => {
    if(!fits(nm)) return;
    placed.push(nm);
    g.globalAlpha = nm.alpha;
    g.fillStyle = nm.on ? FV_STAGE.dot : FV_STAGE.text;
    g.fillText(nm.name, nm.x, laneTop - 12);
    drawn.names.push({ i: nm.i, x: nm.x, name: nm.name, on: nm.on });
  });
  g.restore();
  g.globalAlpha = 1;

  /* The neck, and its fret numbers (drawn here, large enough to read on a projector). */
  const nk = s.neck;
  if(nk && nk.ready) g.drawImage(nk.img, FV_NECK.x, FV_NECK.y, FV_NECK.w, nk.h);
  if(nk){
    g.fillStyle = FV_STAGE.text2; g.font = font(22); g.textAlign = 'center'; g.textBaseline = 'middle';
    for(let f = 0; f <= nk.maxFret; f++){ const p = nk.places['0:' + f]; if(p) g.fillText(String(f), p.x, FV_NECK.y + nk.h + 22); }
  }

  /* The next note's place: a green dot (FV_STAGE.next); drawn.ring keeps its old name for the tools. */
  if(nk && st.ring){
    const p = fvPlace(st.ring);
    if(p){
      fvNextDot(g, p, st.ring.f === 0 ? 'O' : '', font(20));
      drawn.ring = { x: p.x, y: p.y, s: st.ring.s, f: st.ring.f };
    }
  }
  /* The dot. */
  const at = d => {
    const a = fvPlace(d.from), b = fvPlace(d.to);
    if(!a || !b) return null;
    const k = d.k < 1 ? d.k * d.k * (3 - 2 * d.k) : 1;   // ease in and out; lands exactly on k = 1
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: b.r };
  };
  if(nk && st.dot){
    const q = at(st.dot);
    if(q){
      const ps = st.pulse * spb, lifted = st.dot.k < 1;
      const grow = !lifted && moving && !s.reduce && ps >= 0 && ps < FV_PULSE_SEC ? 0.35 * (1 - ps / FV_PULSE_SEC) : 0;
      const r = q.r * 1.15 * (1 + grow) * (lifted ? FV_LIFT.scale : 1);
      const to = st.dot.to, open = st.dot.k === 1 && to.f === 0;
      if(lifted){ const a = fvPlace(st.dot.from); if(a && fvStreak(g, a.x, a.y, q.x, q.y, r)) drawn.streak = true; g.globalAlpha = FV_LIFT.alpha; }
      if(grow > 0){ g.globalAlpha = 0.25; g.fillStyle = FV_STAGE.dot; g.beginPath(); g.arc(q.x, q.y, r * 1.35, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      if(open){
        g.fillStyle = FV_STAGE.dot; g.strokeStyle = FV_STAGE.bg; g.lineWidth = 3;
        g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = FV_STAGE.bg; g.font = 'bold ' + font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('O', q.x, q.y + 1);
      } else {
        g.fillStyle = FV_STAGE.dot; g.strokeStyle = FV_STAGE.bg; g.lineWidth = 3;
        g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        const fing = st.dot.k === 1 ? to.finger : null;
        if(fing){ g.fillStyle = FV_STAGE.bg; g.font = 'bold ' + font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(fing), q.x, q.y + 1); }
      }
      g.globalAlpha = 1;
      drawn.dot = { x: q.x, y: q.y, r, k: st.dot.k, s: to.s, f: to.f, lifted };
    }
  }
  if(nk) fvDrawChord(st, drawn, spb, font);
  g.restore();
  s.drawn = drawn;

  /* The "now" line follows every note while the song plays (read aloud only when paused or stepped). */
  const now = s.root.querySelector('.fv-now');
  if(now){ const txt = fvNowText(st); if(now.textContent !== txt) now.textContent = txt; }
  const prevKey = s.navKey, key = String(st.last);
  if(prevKey !== key){ s.navKey = key; if(!moving) fvPaintControls(); }
}

/* A next note's or chord's place: a very faded green disc, its finger number or O in the same green. */
function fvNextDot(g, p, mark, fontCss){
  g.save();
  g.globalAlpha = FV_NEXT_FADE.disc;
  g.fillStyle = FV_STAGE.next;
  g.beginPath(); g.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2); g.fill();
  if(mark){
    g.globalAlpha = FV_NEXT_FADE.mark;
    g.font = fontCss.startsWith('bold') ? fontCss : 'bold ' + fontCss;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(mark, p.x, p.y + 1);
  }
  g.restore();
}
/* A chord on the neck: its dots (finger numbers only when the engine found the library's exact shape), O and X at
   the nut, a finger on its way to the next chord, the next chord's rings, and the chord's name with "Next: G". */
function fvDrawChord(st, drawn, spb, font){
  const s = fvS, g = s.g;
  const disc = (x, y, r, fing) => {
    g.fillStyle = FV_STAGE.dot; g.strokeStyle = FV_STAGE.bg; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    if(fing){ g.fillStyle = FV_STAGE.bg; g.font = 'bold ' + font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(fing), x, y + 1); }
  };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  /* The next chord's green dots first, so a finger arriving covers its dot. */
  st.rings.forEach(r => {
    const p = fvPlace(r);
    if(!p) return;
    fvNextDot(g, p, r.finger ? String(r.finger) : '', 'bold ' + font(22));
    drawn.rings.push({ s: r.s, f: r.f, x: p.x, y: p.y, finger: r.finger || null });
  });
  const c = st.chord;
  if(c){
    const ps = st.pulse * spb;
    const grow = (s.playing || s.recording) && !s.reduce && ps >= 0 && ps < FV_PULSE_SEC ? 0.25 * (1 - ps / FV_PULSE_SEC) : 0;
    const out = { i: c.i, name: c.name, dots: [], open: [], muted: [], moving: [] };
    c.open.forEach(si => {
      const p = fvPlace({ s: si, f: 0 });
      if(!p) return;
      g.fillStyle = FV_STAGE.dot; g.strokeStyle = FV_STAGE.bg; g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = FV_STAGE.bg; g.font = 'bold ' + font(20); g.fillText('O', p.x, p.y + 1);
      out.open.push({ s: si, x: p.x, y: p.y });
    });
    c.muted.forEach(si => {
      const p = fvPlace({ s: si, f: 0 });
      if(!p) return;
      g.fillStyle = FV_STAGE.text2; g.font = 'bold ' + font(24); g.fillText('X', p.x, p.y + 1);
      out.muted.push({ s: si, x: p.x, y: p.y });
    });
    c.dots.forEach(d => {
      const p = fvPlace(d);
      if(!p) return;
      const r = p.r * 1.15 * (1 + grow);
      disc(p.x, p.y, r, d.finger);
      out.dots.push({ s: d.s, f: d.f, x: p.x, y: p.y, r, finger: d.finger || null });
    });
    c.moving.forEach(m => {
      const a = fvPlace(m.from), b = fvPlace(m.to);
      if(!a || !b) return;
      const k = m.k < 1 ? m.k * m.k * (3 - 2 * m.k) : 1;
      const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, lifted = m.k < 1;
      if(lifted){ fvStreak(g, a.x, a.y, x, y, b.r * 1.15 * FV_LIFT.scale); g.globalAlpha = FV_LIFT.alpha; }
      disc(x, y, b.r * 1.15 * (lifted ? FV_LIFT.scale : 1), m.finger);
      g.globalAlpha = 1;
      out.moving.push({ from: m.from, to: m.to, k: m.k, x, y, finger: m.finger, lifted });
    });
    drawn.chord = out;
    /* The chord's name, and the next one's, under the neck. */
    const y = FV_STAGE.H - 30;
    g.textAlign = 'left';
    g.fillStyle = FV_STAGE.dot; g.font = 'bold ' + font(36);
    g.fillText(c.name, FV_NECK.x + 20, y);
    const w = g.measureText(c.name).width;
    let next = '';
    if(st.nextName){
      next = t('fv.next', { chord: st.nextName });
      g.fillStyle = FV_STAGE.text2; g.font = font(28);
      g.fillText(next, FV_NECK.x + 20 + w + 28, y + 1);
    }
    drawn.label = { name: c.name, next };
    g.textAlign = 'center';
  }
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
    places: () => fvS && fvS.neck ? fvS.neck.places : null,
    win: () => fvS ? fvS.win : null,
    seek: bars => { if(!fvS || !fvS.ok) return; fvStop(); fvS.pos = bars; fvS.ended = false; fvDraw(bars); fvPaintControls(); return fvS.drawn; }
  };
}
