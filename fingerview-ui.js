/* ══════════════════════════════════════════════════════════════════════
   fingerview-ui.js — Finger View: the view. Loaded on demand by
   fingerview-site-adapter.js (only with ?fv=<card id> in the address), after
   fingerview-core.js. Hidden from students: nothing on the site links here.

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

   Every way out stops the sound and the frame loop (code-hygiene rule 4):
   Pause, the end of the part, Close, Esc, a hidden tab, pagehide, a language
   change (redrawn, place kept), a sign-out, and the site's own silencers:
   stopCardAudio() calls fvStop().
   ══════════════════════════════════════════════════════════════════════ */

/* The view's defaults (checks.mjs 1ge pins every one). stop: the speed stop it
   opens on (3 = Normal, as every play-along card opens: PC_START_NORMAL);
   guitar: the Guitar switch on "Record plays it", as the card opens. */
const FV_DEFAULTS = Object.freeze({ stop: 3, guitar: true, travel: true, leadInBars: 1, laneBeats: 8 });
/* Counted beats of music shown to the right of the playhead. */
const FV_LANE_BEATS = FV_DEFAULTS.laneBeats;
/* Play starts the record this many bars before the part (or at the file's start). */
const FV_LEAD_IN_BARS = FV_DEFAULTS.leadInBars;
/* The dot travels to the next place, with a short trail. */
const FV_TRAVEL = FV_DEFAULTS.travel;
const FV_TRAVEL_SEC = 0.12, FV_TRAIL_SEC = 0.25, FV_PULSE_SEC = 0.18;
/* The stage: the site's LIGHT palette (styles.css :root), in both palettes, so
   a video of it looks the same for everyone. */
const FV_STAGE = Object.freeze({
  W: 1280, H: 720,
  bg: '#ffffff', ground: '#f7f6f2', text: '#1e1c28', text2: '#545266', text3: '#575569',
  dot: '#5b52a8', dotSoft: '#eeedfe', line: '#c5c0ee'
});
/* Where things sit on the canvas (canvas pixels). */
const FV_LANE = Object.freeze({ left: 76, right: 1252, top: 72, gap: 46, headAt: 0.25, letterX: 40 });
const FV_NECK = Object.freeze({ x: 20, y: 360, w: 1240 });

let fvS = null;   // the open view, or null

/* ── Who may open which card ──
   The same test the site's own card links use (caCardLinkHtml), and the
   teacher's account / the dev bypass for any card (isGatePreviewer). Returns
   { a: the raw entry, v: what the card would play (caView), L, T } or null. */
function fvCanOpen(id){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id);
  if(!raw || raw.view !== 'card' || !raw.card) return null;
  let may = false;
  try { may = caIsVisible(raw) || caIsPlayAlongOnly(raw) || isGatePreviewer(); } catch(e){ may = false; }
  if(!may) return null;
  const v = caView(raw), L = v && pcLayout(v);
  if(!L) return null;
  const T = FV_CORE.fvTimeline(L);
  if(T.hasChords || T.bad || !T.sounding) return null;   // chord songs: Part 2
  return { a: raw, v, L, T };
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
          stop: FV_DEFAULTS.stop, guitar: FV_DEFAULTS.guitar, neck: null, ok: null, drawn: null, last: null, listeners: [] };
  fvS.ok = fvCanOpen(id);
  fvListen(document, 'visibilitychange', () => { if(document.hidden) fvStop(); });
  fvListen(window, 'pagehide', () => fvStop());
  fvListen(window, 'gc-langchange', () => { fvStop(); fvRender(); });
  fvListen(root, 'keydown', fvKeydown);
  fvWatchSignOut();
  if(fvS.ok){
    const L = fvS.ok.L;
    fvS.pos = fvPartFrom() - fvLeadInBars();
    fvS.hasFull = snippetHasFull(L.tr);
    fvSetRootClock();
  }
  fvRender();
  if(fvS.debug) fvDebugHook();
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
  const s = fvS;
  fvS = null;
  s.listeners.forEach(f => f());
  if(s.root && s.root.parentNode) s.root.parentNode.removeChild(s.root);
  if(typeof closeOverlay === 'function') closeOverlay();
  try { delete window.__fv; } catch(e){ /* gone */ }
  /* Drop the flag from the address without a reload, so a reload does not reopen the view. */
  try {
    const u = new URL(window.location.href);
    ['fv', 'fvdebug', 'part'].forEach(k => u.searchParams.delete(k));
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
function fvPartFrom(){ return 0; }
function fvPartTo(){ return fvS.ok.T.endBars; }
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
  if(fvS.ended || fvS.pos >= fvPartTo() - 1e-6){ fvS.pos = fvPartFrom() - fvLeadInBars(); fvS.ended = false; }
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
function fvSetStop(i){ if(!fvS || fvS.stop === i) return; fvS.stop = i; fvRetrack(); }
function fvSetGuitar(on){ if(!fvS || fvS.guitar === on) return; fvS.guitar = on; fvRetrack(); }
/* Back one / Next one: pause, move to that note's start, show it, sound it once through playNote(). */
function fvStepBy(dir){
  if(!fvS || !fvS.ok) return;
  fvStop();
  const T = fvS.ok.T, i = FV_CORE.fvStep(T, fvS.pos, dir);
  if(i < 0) return;
  const ev = T.events[i];
  fvS.pos = ev.at;
  fvS.ended = false;
  if(!window.coachMicLive) ev.midi.forEach(m => playNote(m, null));
  fvDraw(fvS.pos);
  fvPaintControls(true);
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
const FV_STOP_KEYS = ['ca.cardSlowest', 'ca.cardSlower', 'ca.cardSlow', 'ca.cardNormal'];
function fvStops(){
  const c = fvS.ok.v.card, tr = fvS.ok.L.tr;
  /* The card shows four stops when it has `slowest` or one file; else its two-way switch (Slower, Normal). */
  return (c.slowest || !tr.srcSlow) ? [0, 1, 2, 3] : [1, 3];
}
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
  const v = s.ok.v;
  const stops = fvStops().map(i => `<button type="button" class="fv-seg" data-act="stop" data-stop="${i}" aria-pressed="false">${fvEsc(t(FV_STOP_KEYS[i]))}</button>`).join('');
  const guitar = s.hasFull
    ? `<div class="fv-group" role="group" aria-label="${fvEsc(t('ca.cardGuitarAria'))}"><span class="fv-lab">${fvEsc(t('ca.cardGuitarAria'))}</span><div class="fv-segs fv-segs-2">`
      + `<button type="button" class="fv-seg" data-act="guitar" data-on="1" aria-pressed="false">${fvEsc(t('ca.snipGuitarOn'))}</button>`
      + `<button type="button" class="fv-seg" data-act="guitar" data-on="" aria-pressed="false">${fvEsc(t('ca.snipGuitarOff'))}</button></div></div>`
    : '';
  const T = s.ok.T;
  const hasOpen = T.events.some(e => e.places.some(p => p.f === 0));
  const legend = (hasOpen ? `<li>${fvEsc(t('fv.legend.open'))}</li>` : '') + (T.sounding > 1 ? `<li>${fvEsc(t('fv.legend.ring'))}</li>` : '');
  s.root.innerHTML = `<div class="fv-box">`
    + `<div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(caTitle(v))}</h2><span class="fv-tag">${fvEsc(t('fv.title'))}</span>${close}</div>`
    + `<div class="fv-main">`
    +   `<div class="fv-stagecol"><canvas class="fv-stage" width="${FV_STAGE.W}" height="${FV_STAGE.H}" role="img" aria-label="${fvEsc(t('fv.stageName'))}"></canvas>`
    +   `<p class="fv-now" aria-live="off"></p></div>`
    +   `<div class="fv-ctrls">`
    +     `<p class="fv-dir">${fvEsc(t('fv.directions.riff'))}</p>`
    +     `<div class="fv-row"><button type="button" class="fv-play" data-act="play"></button><button type="button" class="fv-btn" data-act="over">${fvEsc(t('rep.startOver'))}</button></div>`
    +     `<div class="sf-line" role="status"></div>`
    +     `<div class="fv-group" role="group" aria-label="${fvEsc(t('ca.cardSpeedLabel'))}"><span class="fv-lab">${fvEsc(t('ca.cardSpeedLabel'))}</span><div class="fv-segs">${stops}</div></div>`
    +     guitar
    +     `<div class="fv-row"><button type="button" class="fv-btn" data-act="prev">&#x2190; ${fvEsc(t('fv.prevNote'))}</button><button type="button" class="fv-btn" data-act="next">${fvEsc(t('fv.nextNote'))} &#x2192;</button></div>`
    +     (legend ? `<ul class="fv-legend">${legend}</ul>` : '')
    +   `</div>`
    + `</div></div>`;
  s.canvas = s.root.querySelector('.fv-stage');
  s.g = s.canvas.getContext('2d');
  fvWire();
  fvBuildNeck(() => { if(fvS === s) fvDraw(s.pos); });
  fvDraw(s.pos);
  fvPaintControls();
  if(typeof openOverlay === 'function' && !s.overlayOpen){ openOverlay(s.root, s.root.querySelector('.fv-play')); s.overlayOpen = true; }
  else { const p = s.root.querySelector('.fv-play'); if(p) try { p.focus({ preventScroll: true }); } catch(e){ p.focus(); } }
}
function fvWire(){
  fvS.root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', fvAct));
}
function fvAct(e){
  const b = e.currentTarget, act = b.dataset.act;
  if(act === 'close') fvClose();
  else if(act === 'play') fvToggle();
  else if(act === 'over') fvStartOver();
  else if(act === 'stop') fvSetStop(parseInt(b.dataset.stop, 10));
  else if(act === 'guitar') fvSetGuitar(b.dataset.on === '1');
  else if(act === 'prev') fvStepBy(-1);
  else if(act === 'next') fvStepBy(1);
}
/* The controls' state. Never called per frame: only when something changes. */
function fvPaintControls(stepped){
  const s = fvS;
  if(!s || !s.ok || !s.root.isConnected) return;
  const q = sel => s.root.querySelector(sel);
  const play = q('.fv-play');
  if(play){
    const on = s.playing || !!s.waiting;
    play.innerHTML = (on ? '' : '&#x25B6; ') + fvEsc(t(on ? 'qs.pause' : 'ca.cardPlay'));
    play.classList.toggle('playing', on);
  }
  s.root.querySelectorAll('[data-act="stop"]').forEach(b => b.setAttribute('aria-pressed', String(parseInt(b.dataset.stop, 10) === s.stop)));
  s.root.querySelectorAll('[data-act="guitar"]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.on === '1') === s.guitar)));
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
  /* The trail is movement: drawn only while the song plays (a paused or stepped picture shows where the finger is). */
  const st = FV_CORE.fvStateAt(T, bars, {
    travel, travelBars: FV_TRAVEL_SEC / spb, trailBars: s.playing ? FV_TRAIL_SEC / spb : 0,
    laneAhead, laneBehind: (headX - FV_LANE.left) / pxPerBar
  });
  s.last = st;
  const drawn = { bars, headX, laneY: {}, lane: [], dot: null, ring: null, trail: 0 };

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
  /* The numbers: on the playhead when HEARD; passed ones fade. */
  g.save();
  g.beginPath(); g.rect(FV_LANE.left, laneTop - 4, FV_LANE.right - FV_LANE.left, laneBot - laneTop + 8); g.clip();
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

  /* The ring: the next note's place. */
  if(nk && st.ring){
    const p = fvPlace(st.ring);
    if(p){
      g.strokeStyle = FV_STAGE.dot; g.lineWidth = 3; g.globalAlpha = 0.75;
      g.beginPath(); g.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2); g.stroke();
      if(st.ring.f === 0){ g.fillStyle = FV_STAGE.dot; g.font = 'bold ' + font(20); g.fillText('O', p.x, p.y + 1); }
      g.globalAlpha = 1;
      drawn.ring = { x: p.x, y: p.y, s: st.ring.s, f: st.ring.f };
    }
  }
  /* The trail, then the dot. */
  const at = d => {
    const a = fvPlace(d.from), b = fvPlace(d.to);
    if(!a || !b) return null;
    const k = d.k < 1 ? d.k * d.k * (3 - 2 * d.k) : 1;   // ease in and out; lands exactly on k = 1
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: b.r };
  };
  if(nk && st.trail.length){
    st.trail.forEach(tp => {
      const q = at(tp.dot);
      if(!q) return;
      g.globalAlpha = 0.35 * (1 - tp.age);
      g.fillStyle = FV_STAGE.dot;
      g.beginPath(); g.arc(q.x, q.y, q.r * (1.1 - 0.4 * tp.age), 0, Math.PI * 2); g.fill();
      drawn.trail++;
    });
    g.globalAlpha = 1;
  }
  if(nk && st.dot){
    const q = at(st.dot);
    if(q){
      const ps = st.pulse * spb;
      const grow = s.playing && !s.reduce && ps >= 0 && ps < FV_PULSE_SEC ? 0.35 * (1 - ps / FV_PULSE_SEC) : 0;
      const r = q.r * 1.15 * (1 + grow);
      const to = st.dot.to, open = st.dot.k === 1 && to.f === 0;
      if(grow > 0){ g.globalAlpha = 0.25; g.fillStyle = FV_STAGE.dot; g.beginPath(); g.arc(q.x, q.y, r * 1.35, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      if(open){
        g.fillStyle = FV_STAGE.dotSoft; g.strokeStyle = FV_STAGE.dot; g.lineWidth = 5;
        g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = FV_STAGE.dot; g.font = 'bold ' + font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('O', q.x, q.y + 1);
      } else {
        g.fillStyle = FV_STAGE.dot; g.strokeStyle = FV_STAGE.bg; g.lineWidth = 3;
        g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        const fing = st.dot.k === 1 ? to.finger : null;
        if(fing){ g.fillStyle = FV_STAGE.bg; g.font = 'bold ' + font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(fing), q.x, q.y + 1); }
      }
      drawn.dot = { x: q.x, y: q.y, r, k: st.dot.k, s: to.s, f: to.f };
    }
  }
  g.restore();
  s.drawn = drawn;

  /* The "now" line follows every note while the song plays (read aloud only when paused or stepped). */
  const now = s.root.querySelector('.fv-now');
  if(now){ const txt = fvNowText(st); if(now.textContent !== txt) now.textContent = txt; }
  const prevKey = s.navKey, key = String(st.last);
  if(prevKey !== key){ s.navKey = key; if(!s.playing) fvPaintControls(); }
}

/* ── &fvdebug=1: a read-only hook for tools ── */
function fvDebugHook(){
  window.__fv = {
    defaults: FV_DEFAULTS,
    state: () => {
      const s = fvS;
      if(!s) return null;
      return { id: s.id, open: !!s.ok, playing: s.playing, pos: s.pos, ended: s.ended, stop: s.stop, guitar: s.guitar,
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
