/* ══════════════════════════════════════════════════════════════════════
   fingerview-video.js — Fretboard Animation (first called Finger View): Save video (teacher only). Loaded on
   demand by fingerview-ui.js, and only when fvTeacher() is true: isGatePreviewer()
   && !isGuestUser() (the teacher's account, the localhost dev bypass; a guest
   link's visitor is a gate previewer too and is left out). A student's or a
   guest's account never loads this file and never sees the button. Without it
   the view works exactly as before.

   One press records the view's stage canvas and the song's own recording into
   ONE video file, in real time, in the page's memory:
     a title card (FV_VIDEO.titleSec: the song's title; the part's name unless
     Whole song; the speed's name unless Normal; the site's name), then the
     song from the start of its lead-in to the end of the part picked, at the
     speed and Guitar setting picked, then the last picture held
     (FV_VIDEO.holdSec). Nothing is uploaded or sent anywhere: the file is a
     blob: address until the Download link saves it.

   What it uses (nothing copied):
     the picture  the view's own fvDraw() on the view's canvas, through
                  canvas.captureStream(FV_VIDEO.fps)
     the sound    a fresh Audio element for this run (snippetSrc(), the same
                  file the view would play; a private song loads first through
                  songFileWaitThen()), connected with createMediaElementSource()
                  on the site's getAudioCtx() to a MediaStreamAudioDestinationNode
                  AND to the speakers, so the teacher hears it while it records
     the file     MediaRecorder, recorded in one piece (start() with no slice):
                  MP4 (H.264 + AAC) where the browser can make one, else WebM
                  (VP9 or VP8 + Opus), FV_VIDEO.types in order
   No microphone, camera or screen capture; no encoder library; no second
   AudioContext.

   Picture and sound: during a save the picture reads the run's element with no
   speaker-delay shift (snipLatency() is about the speakers; a file has none):
   window bars at currentTime + (pcLead() + FV_VIDEO.syncSec) x rate.
   tools/fingerview-e2e.mjs --video measures it in the saved file.

   A run stops and its video is thrown away when the tab is hidden, the page
   leaves, the site's silencers stop the song (stopCardAudio() -> fvStop() ->
   fvVideoHook('stop')), the song or part changes, or Stop and discard is
   pressed. The view is as it was before the press when a run ends: the run
   has its own element and state and never moves the view's place.
   tools/checks/fingerview.mjs (1ge) pins FV_VIDEO and where MediaRecorder and
   captureStream may appear.
   ══════════════════════════════════════════════════════════════════════ */

/* The video's numbers (1ge pins every one). types: asked for in this order, the first the browser says it can record. */
const FV_VIDEO = Object.freeze({
  w: 1280, h: 720, fps: 30, videoBps: 2500000, audioBps: 128000, titleSec: 2, holdSec: 1, syncSec: 0,
  types: Object.freeze(['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'])
});
const FV_VIDEO_SPEEDS = ['slowest', 'slower', 'slow', 'normal'];   // the file name's speed, by the view's stop

/* The one run (or its result): { state: 'idle'|'loading'|'saving'|'ready'|'stopped', ... }. */
let fvV = { state: 'idle' };

/* The type this browser can record, or '' (no MediaRecorder, no canvas capture, or no type). */
function fvVideoType(){
  if(typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  if(typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return '';
  if(typeof MediaStreamAudioDestinationNode === 'undefined') return '';
  return FV_VIDEO.types.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch(e){ return false; } }) || '';
}
function fvVideoClock(sec){
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
/* The run's plan from the view as it stands: the window bars it plays, the file seconds, the real length. */
function fvVideoPlan(){
  const s = fvS;
  const from = fvPartFrom() - fvLeadInBars(), to = fvPartTo();
  const rate = pcRate(s.root);
  const t0 = Math.max(0, fvTimeAt(from)), t1 = fvTimeAt(to);
  const songSec = Math.max(0, t1 - t0) / rate;
  return { from, to, rate, t0, songSec, total: FV_VIDEO.titleSec + songSec + FV_VIDEO.holdSec };
}
function fvVideoName(type){
  const s = fvS, part = s.part == null ? 'whole' : 'part' + (s.part + 1);
  const lang = typeof getLang === 'function' && getLang() === 'es' ? 'es' : 'en';
  const gp = (s.gpart && s.gpart !== 'rhythm' ? s.gpart + '-' : '') + (s.chords === 'power' ? 'power-' : '');
  return `fretboard-animation-${s.id}-${gp}${part}-${FV_VIDEO_SPEEDS[s.stop] || 'normal'}-${lang}.${/mp4/.test(type) ? 'mp4' : 'webm'}`;
}
function fvVideoPrivate(){
  const tr = fvS && fvS.ok && fvS.ok.L.tr;
  return !!tr && String(tr.src || '').startsWith('private:');
}

/* ── The panel under the controls ── */
function fvVideoMount(){
  const s = fvS;
  if(!s || !s.ok || !fvTeacher()) return;
  const slot = s.root.querySelector('.fv-video');
  if(!slot) return;
  slot.innerHTML = `<div class="fv-row"><button type="button" class="fv-btn fv-vsave" data-vact="save">${fvEsc(t('fv.video.save'))}</button>`
    + `<button type="button" class="fv-btn fv-vstop" data-vact="stop" hidden>${fvEsc(t('fv.video.stop'))}</button>`
    + `<a class="fv-btn fv-vget" hidden>${fvEsc(t('fv.video.download'))}</a></div>`
    + `<p class="fv-vline" role="status"></p>`
    + (fvVideoPrivate() ? `<p class="fv-vnote">${fvEsc(t('fv.video.privateNote'))}</p>` : '');
  slot.querySelector('[data-vact="save"]').addEventListener('click', fvVideoSave);
  slot.querySelector('[data-vact="stop"]').addEventListener('click', () => fvVideoEnd('discard'));
  if(!s.videoKeys){
    s.videoKeys = true;
    /* While a video is made, the view's keys (Space, the arrows) do nothing; Esc still closes (and throws the run away).
       On the capture phase, so it runs before the view's own key listener on the same element. */
    const keys = e => {
      if(fvV.state !== 'saving' && fvV.state !== 'loading') return;
      if(e.key !== 'Escape' && e.key !== 'Tab'){ e.stopPropagation(); if(e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); }
    };
    s.root.addEventListener('keydown', keys, true);
    s.listeners.push(() => s.root.removeEventListener('keydown', keys, true));
  }
  if(window.__fv && !window.__fv.video) window.__fv.video = () => ({ state: fvV.state, type: fvV.type || fvVideoType(), name: fvV.name || null, url: fvV.url || null, size: fvV.size || 0,
    total: fvV.total || (fvV.plan && fvV.plan.total) || null, phase: fvV.phase || null, why: fvV.why || null, constants: FV_VIDEO });
  /* The saved file itself, for a tool to read (the page's address rules let no fetch() read a blob: address). */
  if(window.__fv && !window.__fv.videoBlob) window.__fv.videoBlob = () => fvV.blob || null;
  fvVideoPaint();
}
/* The panel's state; fvPaintControls() calls it first and stops when it answers true (a run is on: every other
   control stays off). Never per frame: the counting line only when its text changes. */
function fvVideoPaint(){
  const s = fvS;
  if(!s || !s.root) return false;
  const slot = s.root.querySelector('.fv-video');
  if(!slot || !slot.firstChild) return false;
  const save = slot.querySelector('.fv-vsave'), stop = slot.querySelector('.fv-vstop'), get = slot.querySelector('.fv-vget'), line = slot.querySelector('.fv-vline');
  const type = fvVideoType(), busy = fvV.state === 'saving' || fvV.state === 'loading';
  save.hidden = busy;
  save.disabled = !type || !s.ok;
  stop.hidden = !busy;
  const ready = fvV.state === 'ready' && fvV.url && fvV.id === s.id;
  get.hidden = !ready;
  if(ready){ get.href = fvV.url; get.setAttribute('download', fvV.name); } else { get.removeAttribute('href'); get.removeAttribute('download'); }
  let txt;
  if(!type) txt = t('fv.video.unsupported');
  else if(fvV.state === 'saving') txt = t('fv.video.saving', { now: fvVideoClock(fvV.elapsed || 0), total: fvVideoClock(fvV.plan.total) });
  else if(ready) txt = t('fv.video.ready');
  else if(fvV.state === 'stopped' && fvV.why) txt = t(fvV.why);
  else txt = t('fv.video.about', { time: fvVideoClock(fvVideoPlan().total) });
  if(line.textContent !== txt) line.textContent = txt;
  /* While it runs, every other control of the view is off (the speed slider too: a new stop swaps the bar lines the
     run's picture reads while its sound keeps the first file). */
  s.root.querySelectorAll('button, select, input').forEach(b => {
    if(b === stop || b === save) return;
    if(busy){ if(!b.disabled){ b.disabled = true; b.dataset.fvVideoOff = '1'; } }
    else if(b.dataset.fvVideoOff){ b.disabled = false; delete b.dataset.fvVideoOff; }
  });
  return busy;
}

/* The view tells the run what happened: 'stop' (fvStop: a silencer, a hidden tab, pagehide, a language change, a new
   song or part, Close) or 'close' (the view is closing: free the file). */
function fvVideoHook(what){
  if(fvV.state === 'saving' || fvV.state === 'loading'){
    const why = document.hidden ? 'fv.video.hidden' : 'fv.video.stopped';
    fvVideoEnd('abort', why);
  }
  if(what === 'close') fvVideoFree();
}
function fvVideoFree(){
  if(fvV.url){ try { URL.revokeObjectURL(fvV.url); } catch(e){ /* gone */ } }
  fvV = { state: 'idle' };
}

/* ── One save run ── */
function fvVideoSave(){
  const s = fvS;
  if(!s || !s.ok || fvV.state === 'saving' || fvV.state === 'loading') return;
  if(window.coachMicLive) return;            // never play into a live mic
  const type = fvVideoType();
  if(!type){ fvPaintControls(); return; }
  fvStop();                                  // the view's own song, if it plays
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();   // the site's one-sound rule (before this run is marked running)
  fvVideoFree();                             // a new save frees the last file
  fvSetRootClock();
  const d = s.root.dataset;
  const src = snippetSrc(s.ok.L.tr, d.slow === '1', d.guitar === '1');
  /* A song that needs sign-in: load it first, then this press again (the view's loading line). */
  if(songFileNeedsLoad(src)){
    const wait = fvV = { state: 'loading', id: s.id };
    fvVideoPaint();
    /* done() comes first, loaded or not; restart() only once the file is on this device. */
    songFileWaitThen(s.root, src, () => { if(fvS === s && wait.over && fvV.state === 'idle') fvVideoSave(); },
      { done: () => { if(fvV === wait){ wait.over = true; fvV = { state: 'idle' }; if(fvS === s) fvPaintControls(); } } });
    return;
  }
  const plan = fvVideoPlan();
  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = false;
  audio.src = src;
  slowestApplyRate(audio, plan.rate);
  const run = fvV = { state: 'saving', id: s.id, type, plan, audio, elapsed: 0, name: fvVideoName(type), chunks: [], phase: 'prep', raf: 0, nodes: [] };
  s.recording = true;
  fvPaintControls();
  audio.addEventListener('error', () => { if(fvV === run) fvVideoEnd('abort', 'fv.video.stopped'); }, { once: true });
  const ready = () => {
    if(fvV !== run) return;
    try { audio.currentTime = plan.t0; } catch(e){ /* not seekable yet */ }
    /* The element must be where the lead-in starts: a file that cannot seek there would put the wrong bars in the video. */
    const go = () => {
      if(fvV !== run || run.phase !== 'prep') return;
      if(Math.abs(audio.currentTime - plan.t0) > 0.25){ fvVideoEnd('abort', 'fv.video.stopped'); return; }
      fvVideoRecord(run);
    };
    if(!audio.seeking && audio.readyState >= 3) go();
    else { audio.addEventListener('seeked', () => { if(audio.readyState >= 3) go(); else audio.addEventListener('canplay', go, { once: true }); }, { once: true }); }
  };
  if(audio.readyState >= 1) ready();
  else audio.addEventListener('loadedmetadata', ready, { once: true });
}
/* The element is at the lead-in's start: wire the sound, start the recorder, the title card, then the song. */
function fvVideoRecord(run){
  const s = fvS, ctx = getAudioCtx();
  try { if(ctx.state === 'suspended') ctx.resume(); } catch(e){ /* resumes on play */ }
  const dest = ctx.createMediaStreamDestination();
  const srcNode = ctx.createMediaElementSource(run.audio);
  srcNode.connect(dest);
  srcNode.connect(ctx.destination);
  run.nodes = [srcNode, dest];
  const pic = s.canvas.captureStream(FV_VIDEO.fps);
  const stream = new MediaStream([...pic.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  run.stream = stream;
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: run.type, videoBitsPerSecond: FV_VIDEO.videoBps, audioBitsPerSecond: FV_VIDEO.audioBps }); }
  catch(e){ fvVideoEnd('abort', 'fv.video.unsupported'); return; }
  run.rec = rec;
  rec.ondataavailable = e => { if(e.data && e.data.size) run.chunks.push(e.data); };
  rec.onstop = () => fvVideoDone(run);
  rec.start();
  run.phase = 'title';
  run.t0 = performance.now();
  const tick = () => {
    if(fvV !== run || !fvS) return;
    run.raf = 0;
    const now = performance.now(), el = (now - run.t0) / 1000;
    if(run.phase === 'title'){
      fvVideoTitle();
      if(el >= FV_VIDEO.titleSec){
        run.phase = 'song';
        run.audio.play().catch(() => { if(fvV === run) fvVideoEnd('abort', 'fv.video.stopped'); });
      }
    } else if(run.phase === 'song'){
      const a = run.audio;
      const bars = snipBarsAt(fvS.win, a.currentTime + (pcLead() + FV_VIDEO.syncSec) * run.plan.rate);
      if(bars >= run.plan.to || a.ended){
        try { a.pause(); } catch(e){ /* gone */ }
        run.phase = 'hold';
        run.holdAt = now;
        fvDraw(run.plan.to);
      } else fvDraw(a.paused && a.currentTime < run.plan.t0 + 0.01 ? run.plan.from : Math.max(run.plan.from, bars));
    } else if(run.phase === 'hold'){
      fvDraw(run.plan.to);
      if(now - run.holdAt >= FV_VIDEO.holdSec * 1000){ run.phase = 'stopping'; try { run.rec.stop(); } catch(e){ fvVideoEnd('abort', 'fv.video.stopped'); } return; }
    }
    const sec = Math.floor(el);
    if(sec !== run.elapsed){ run.elapsed = sec; fvVideoPaint(); }
    run.raf = requestAnimationFrame(tick);
  };
  run.raf = requestAnimationFrame(tick);
}
/* The title card, on the stage canvas, in the page's language. */
function fvVideoTitle(){
  const s = fvS, g = s.g, W = FV_STAGE.W, H = FV_STAGE.H;
  const font = (sz, b) => `${b ? 'bold ' : ''}${sz}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  g.save();
  g.fillStyle = FV_STAGE.bg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = FV_STAGE.text; g.font = font(64, true);
  g.fillText(caTitle(s.ok.v), W / 2, H * 0.4, W - 120);
  const sub = [];
  if(s.gpart && s.gpart !== 'rhythm') sub.push(t(caCardViewLabel(fvGuitarParts(s.ok.a), s.gpart)));   // GUITAR PARTS (fingerview-ui.js): Lead, Advanced rhythm
  if(s.chords === 'power') sub.push(t('ca.chordPower'));   // THE CHORDS ROW (fingerview-ui.js): only the non-default version is named
  if(s.part != null) sub.push(tf(s.ok.L.sections[s.part].s, 'label') || String(s.part + 1));
  if(s.stop !== 3){ const r = pcRate(s.root); if(r > 0 && r !== 1) sub.push(String(+r.toFixed(2)) + '\u00d7'); }   // the slider's own number (0.65×): the card's speed words went with its old buttons
  if(sub.length){ g.fillStyle = FV_STAGE.text2; g.font = font(40); g.fillText(sub.join(' · '), W / 2, H * 0.4 + 80, W - 120); }
  g.fillStyle = FV_STAGE.dot; g.font = font(32, true);
  g.fillText(t('app.title'), W / 2, H - 90, W - 120);
  g.restore();
  s.drawn = { title: true };
}
/* End a run: 'discard' (Stop and discard) and 'abort' throw the video away; the recorder's own stop keeps it. */
function fvVideoEnd(how, why){
  const run = fvV;
  if(run.state !== 'saving' && run.state !== 'loading') return;
  if(run.state === 'loading'){ try { songFileCancelWait(); } catch(e){ /* none */ } }
  run.discard = true;
  fvVideoTeardown(run);
  fvV = how === 'abort' ? { state: 'stopped', why: why || 'fv.video.stopped' } : { state: 'idle' };
  fvVideoRestore();
}
function fvVideoTeardown(run){
  if(run.raf){ cancelAnimationFrame(run.raf); run.raf = 0; }
  if(run.rec && run.rec.state !== 'inactive'){ try { run.rec.stop(); } catch(e){ /* gone */ } }
  if(run.audio){ try { run.audio.pause(); run.audio.removeAttribute('src'); run.audio.load(); } catch(e){ /* gone */ } }
  (run.nodes || []).forEach(n => { try { n.disconnect(); } catch(e){ /* gone */ } });
  if(run.stream) run.stream.getTracks().forEach(tr => { try { tr.stop(); } catch(e){ /* gone */ } });
}
/* The recorder has handed over the whole file. */
function fvVideoDone(run){
  if(run.discard || fvV !== run){ run.chunks = []; return; }
  fvVideoTeardown(run);
  const blob = new Blob(run.chunks, { type: run.type.split(';')[0] });
  run.chunks = [];
  fvV = { state: 'ready', id: run.id, blob, url: URL.createObjectURL(blob), name: run.name, type: run.type, size: blob.size, total: run.plan.total };
  fvVideoRestore();
}
/* The view as it was before the press. */
function fvVideoRestore(){
  const s = fvS;
  if(!s) return;
  s.recording = false;
  if(s.root && s.root.isConnected){ fvDraw(s.pos); fvPaintControls(); }
}
