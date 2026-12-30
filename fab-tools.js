/* ══════════════════════════════════════════════════════════════
   Floating Tuner / Timer / Metronome tools — shared by index.html
   AND every tabs/*.html Song Journey page, so the same practice
   aids are available wherever a student is reading or practicing.
   Self-contained: no dependency on app.js. Pairs with tuner.js
   (the actual pitch-detection engine, also dependency-free) —
   both must be loaded on any page that includes the fab-group
   markup. flashClass is a plain global (not prefixed) because
   tuner.js calls it directly by that name.
   ══════════════════════════════════════════════════════════════ */
function flashClass(el, cls, ms){
  if(!el) return;
  el.classList.remove(cls); void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(()=>el.classList.remove(cls), ms);
}
let toolsAudioCtx = null;
function toolsGetAudioCtx(){ if(!toolsAudioCtx) toolsAudioCtx = new (window.AudioContext||window.webkitAudioContext)(); return toolsAudioCtx; }
// `at` (an AudioContext time) and `dest` are optional: the metronome passes
// both so each click sounds at its exact time through its own bus; the
// timer's alarm passes neither and sounds now, as before.
function toolsBeep(freq,dur,gain,at,dest){
  const ctx=toolsGetAudioCtx(), o=ctx.createOscillator(), g=ctx.createGain();
  const t0 = at==null ? ctx.currentTime : at;
  o.connect(g); g.connect(dest||ctx.destination);
  o.frequency.value=freq;
  g.gain.setValueAtTime(gain==null?0.4:gain,t0);
  g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  o.start(t0); o.stop(t0+dur);
}

// Start/Stop/Pause/Reset labels are set dynamically here as the tool runs, so
// each one carries its own data-i18n key (i18n.js is loaded before this file
// on every page that uses it) — a later pure language switch can still find
// and retranslate whichever label is currently showing. translate="no" is
// set directly here too, not left for the next setLang() call to add — this
// button can be rebuilt (e.g. an auto stopMetro()) with no language switch in
// between, and an unmarked span in that window is one Google Translate could
// still grab if it re-scans the page.
function toolLabelHtml(icon, key){ return `${icon} <span data-i18n="${key}" translate="no" class="notranslate">${t(key)}</span>`; }

/* ── Metronome ── */
/* No time-signature buttons, and every click the same sound (Jonathan,
   2026-11-25: "get rid of the metronome buttons and make each click sound the
   same so there is no distinct first beat click sound"). The meter is picked
   by the page instead (same day: "the click should still be in 6/8 on every
   6"): 4 = one click per BPM beat (the default), 6 = 6/8, three clicks per
   BPM big beat (metroClickSec). setMetroMeter takes only those two. */
let metroRunning=false, metroInterval=null, metroMeter=4;
function getMetroMeter(){ return metroMeter; }
function setMetroMeter(n){
  const m = n === 6 ? 6 : 4;
  if(m === metroMeter) return;
  metroMeter = m;
  if(metroRunning){ stopMetro(); startMetro(); }
}
/* A page whose play-along is in 6/8 says so in its own data: the Song Journey
   play-along frame's data-click-beats="6" (Luna). Read once at load (this
   file is deferred, so the page is parsed); every other page stays on 4. */
function metroMeterFromPage(){
  const f = document.querySelector('.playalong-frame[data-click-beats]');
  if(f && parseInt(f.dataset.clickBeats, 10) === 6) setMetroMeter(6);
}
metroMeterFromPage();
/* ── Shared "selected button" ARIA helpers ──
   Several button groups on the site show which option is picked with a CSS
   class only (.active on the tuner's string locks, .sel on the timer presets)
   — invisible to a screen reader. These helpers mirror that class onto ARIA
   as a radiogroup, and are wired from a delegated onclick /
   onkeydown on the GROUP element in index.html, so they run after the button's
   own handler has bubbled and the owning script (tuner.js, the timer) needs no
   change. Both no-op on any page that doesn't have the group. */
/* Radiogroup flavour (WAI-ARIA roving tabindex): only the selected option
   is tabbable; radioGroupKeydown moves the selection with the arrow keys so
   the others stay reachable. */
function syncRadioGroupAria(groupSel, itemSel, onClass){
  const g = document.querySelector(groupSel);
  if(!g) return;
  g.querySelectorAll(itemSel).forEach(b => {
    /* Only for buttons actually marked up as radios. The tabs/*.html Journey
       pages ship the same tuner/timer markup WITHOUT the radiogroup wiring, and
       a roving tabindex there would strand the unselected options with no
       arrow-key handler to reach them. */
    if(b.getAttribute('role') !== 'radio') return;
    const on = b.classList.contains(onClass);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
  });
}
function radioGroupKeydown(e, groupSel, itemSel, onClass){
  const nav = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
  if(!nav.includes(e.key)) return;
  const g = document.querySelector(groupSel);
  if(!g) return;
  const items = Array.from(g.querySelectorAll(itemSel));
  if(!items.length) return;
  e.preventDefault();
  let idx = items.findIndex(b => b.classList.contains(onClass));
  if(idx < 0) idx = 0;
  let next;
  if(e.key === 'Home') next = 0;
  else if(e.key === 'End') next = items.length - 1;
  else if(e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % items.length;
  else next = (idx - 1 + items.length) % items.length;
  items[next].click();   // let the group's own onclick do the real work
  syncRadioGroupAria(groupSel, itemSel, onClass);
  items[next].focus();
}

/* The click runs on the AUDIO clock, not on a timer (2026-10-12). It was
   setInterval(tick, beatMs): each click sounded whenever the main thread got
   round to it, so on a busy Chromebook the beat wobbled with page load, and
   a slider drag (one clearInterval/setInterval per input event) held the
   next click back until the drag stopped. Now a 25 ms timer only looks
   ahead: every click due in the next METRO_AHEAD seconds is handed to Web
   Audio at its exact time, so a late timer changes when a click is queued,
   never when it sounds. The same "two clocks" scheduler as Strum Hero's
   shSchedule (coach-strum.js) and the practice card's pcScheduleClick (app/cards.js).
   The horizon is 200 ms, not their ~100, so a main-thread stall of up to
   ~175 ms still lands every click on time; a longer one skips the clicks
   whose time has already gone rather than playing them late, so the grid
   never shifts. Every click goes through metroBus, which Stop disconnects —
   that silences the ones already queued.
   metroNextAt is the time of the NEXT click to queue, metroLastAt the time
   of the last one queued. */
const METRO_TICK_MS = 25, METRO_AHEAD = 0.2, METRO_LEAD = 0.05;
let metroNextAt = 0, metroLastAt = 0, metroBus = null;
const metroDotTimers = new Set();
function metroGetBus(){
  if(!metroBus){
    const ctx = toolsGetAudioCtx();
    metroBus = ctx.createGain();
    metroBus.gain.value = 1;
    metroBus.connect(ctx.destination);
  }
  return metroBus;
}
function metroBusKill(){
  if(!metroBus) return;
  try { metroBus.disconnect(); } catch(e){}
  metroBus = null;
}
function metroAdvance(){
  metroLastAt = metroNextAt;
  metroNextAt += metroClickSec();
}
function metroSchedule(){
  if(!metroRunning) return;
  const now = toolsGetAudioCtx().currentTime;
  // The Coach's mic opened after a click was queued: drop what's queued.
  if(window.coachMicLive) metroBusKill();
  while(metroNextAt < now) metroAdvance();   // a stall past the horizon: skip, don't play late
  while(metroNextAt < now + METRO_AHEAD){
    metroClickAt(metroNextAt);
    metroAdvance();
  }
}
/* Every click is the same tone and the same dot flash — no louder or higher
   beat 1 (Jonathan, 2026-11-06 and 2026-11-25). Silent while the Coach's mic is
   live (an audible click would be heard as a note); the dot still flashes. */
function metroClickAt(at){
  const ctx = toolsGetAudioCtx();
  if(!window.coachMicLive){
    toolsBeep(880, 0.06, 0.4, at, metroGetBus());
  }
  // The dot flashes when the click is due, not when it was queued.
  const id = setTimeout(() => { metroDotTimers.delete(id); metroFlashDot(); }, Math.max(0, (at - ctx.currentTime) * 1000));
  metroDotTimers.add(id);
}
function metroFlashDot(){
  syncMetroMutedNote();
  const dot=document.getElementById('metro-dot'); if(dot){ dot.classList.add('flash'); setTimeout(()=>dot.classList.remove('flash'),80); }
}
/* Shows a small note in the popup when the click is running silent because
   the Listening Coach's mic is live (an audible click would bleed into its
   pitch/onset detection). Without this the Start button just looked broken —
   the dot flashes, the button says Stop, but nothing plays and nothing says
   why. Checked on every click (so it appears/disappears live) and when the
   popup opens. */
function syncMetroMutedNote(){
  const note = document.getElementById('metro-muted-note');
  if(note) note.hidden = !window.coachMicLive;
}
function getBpm(){ return parseInt(document.getElementById('bpm-slider').value); }
/* Time between clicks. In 6/8 the BPM counts the two BIG beats of the bar
   (Jonathan, 2026-10-10), each split into three clicks — so 60 means 60 big
   beats a minute, the same number the Luna page's "60, then 70, then 80"
   targets use. Otherwise one click per beat. In seconds, unrounded: a click
   time rounded to the millisecond drifts off the beat bar by bar. */
function metroClickSec(){ return 60 / getBpm() / (getMetroMeter() === 6 ? 3 : 1); }
/* Retime a running click to the current BPM WITHOUT restarting it: a slider
   drag fires many input events a second, and a restart per event was a
   machine-gun burst (and, on the old timer, held the click back for the
   whole drag). The beat keeps its phase — the next click comes one NEW beat
   after the last one queued; clicks already handed to Web Audio keep their
   times. Only when that moment has already gone (a big jump faster after a
   long slow beat) does the next click come straight away. The ±1/±5 buttons and the tempo
   ladder retime the same way. */
function retimeMetro(){
  if(!metroRunning) return;
  const now = toolsGetAudioCtx().currentTime;
  metroNextAt = Math.max(metroLastAt + metroClickSec(), now + METRO_LEAD);
  metroSchedule();
}
function onBpmSlider(val){ document.getElementById('bpm-display').textContent=val; retimeMetro(); ladderCleans=0; ladderShowDefault(); }
function nudgeBpm(d){ const s=document.getElementById('bpm-slider'); s.value=Math.min(220,Math.max(40,getBpm()+d)); document.getElementById('bpm-display').textContent=s.value; retimeMetro(); ladderCleans=0; ladderShowDefault(); }

/* ── Tempo ladder ──
   Self-report, not mic detection — matches the site's self-check philosophy
   and works with both hands on the guitar between passes. Two clean laps in
   a row bump the BPM +5; a miss drops it 5 and resets the streak. Runs
   independently of metroRunning: a student may ladder against a backing
   track with the click off. */
let ladderOn=false, ladderCleans=0, ladderFlashTimeout=null;
function ladderSetBpm(v){
  const s=document.getElementById('bpm-slider');
  if(!s) return v;
  v=Math.min(220,Math.max(40,v));
  s.value=v;
  onBpmSlider(v);
  return v;
}
// Rewrites data-i18n/-params on #ladder-status so a later language switch
// (setLang's applyI18n sweep) can still recompute whichever line is showing.
function ladderSetStatus(key, params){
  const el=document.getElementById('ladder-status');
  if(!el) return;
  el.setAttribute('data-i18n', key);
  el.setAttribute('data-i18n-params', JSON.stringify(params));
  el.textContent=t(key, params);
}
// Also called from onBpmSlider/nudgeBpm (declared above, runs after this
// file's globals exist) so the "…at {bpm} BPM" line tracks a manual tempo
// change instead of quoting whatever the BPM was when the ladder opened.
// Those callers also zero ladderCleans first — a lap proven at the old
// tempo mustn't count toward a +5 bump at the new one. (The ladder's own
// bump path resets the streak before moving the slider, so the extra zero
// there is a no-op.) Overwriting a still-flashing up/down message is
// deliberate — a manual BPM change makes that message stale too.
function ladderShowDefault(){ ladderSetStatus('tools.ladderStatus', {n:ladderCleans, bpm:getBpm()}); }
function toggleLadder(){
  ladderOn=!ladderOn;
  ladderCleans=0;
  clearTimeout(ladderFlashTimeout);
  const btn=document.getElementById('ladder-toggle'), box=document.getElementById('ladder-box');
  if(btn) btn.setAttribute('aria-pressed', ladderOn?'true':'false');
  if(box) box.hidden=!ladderOn;
  if(ladderOn) ladderShowDefault();
}
// Swaps the status line to the up/down message, then reverts to the plain
// count after ~2.5s — the timeout id is tracked so rapid taps don't stack
// multiple reverts on top of each other.
function ladderFlashStatus(key, bpm){
  ladderSetStatus(key, {bpm});
  flashClass(document.getElementById('ladder-status'), 'flash', 500);
  clearTimeout(ladderFlashTimeout);
  ladderFlashTimeout=setTimeout(ladderShowDefault, 2500);
}
// At the slider's 40/220 clamp there's nothing left to change — say so
// instead of announcing a tempo move that didn't happen.
function ladderClean(){
  ladderCleans++;
  if(ladderCleans>=2){
    ladderCleans=0;
    const before=getBpm();
    const after=ladderSetBpm(before+5);
    ladderFlashStatus(after>before ? 'tools.ladderUp' : 'tools.ladderMax', after);
  } else {
    ladderShowDefault();
  }
}
function ladderMiss(){
  ladderCleans=0;
  const before=getBpm();
  const after=ladderSetBpm(before-5);
  ladderFlashStatus(after<before ? 'tools.ladderDown' : 'tools.ladderMin', after);
}

function startMetro(){
  // Runs even while the Coach's mic is live — metroClickAt() itself stays
  // silent in that case (see its comment), so this just keeps the visible
  // dot/button state honest instead of the Start button silently doing nothing.
  metroRunning = true;
  document.getElementById('metro-btn').innerHTML=toolLabelHtml('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M9 5v14M15 5v14"/></svg>','tools.stop');
  const ctx = toolsGetAudioCtx();
  // Start is a click, so a context the browser left suspended may resume here.
  if(ctx.state === 'suspended'){ try { const p = ctx.resume(); if(p && p.catch) p.catch(()=>{}); } catch(e){} }
  // The first click straight away — METRO_LEAD only keeps it from being queued in the past.
  metroNextAt = ctx.currentTime + METRO_LEAD;
  metroLastAt = metroNextAt - metroClickSec();
  clearInterval(metroInterval);
  metroInterval = setInterval(metroSchedule, METRO_TICK_MS);
  metroSchedule();
}
function stopMetro(){
  clearInterval(metroInterval);
  metroInterval = null;
  metroRunning=false;
  metroBusKill();                          // clicks already queued go silent too
  metroDotTimers.forEach(clearTimeout);
  metroDotTimers.clear();
  document.getElementById('metro-btn').innerHTML=toolLabelHtml('&#x25B6;','tools.start');
}
function toggleMetro(){ if(metroRunning) stopMetro(); else startMetro(); }
/* A hidden tab stops the click (2026-11-25): nobody is there to hear it or to
   press its Stop. stopMetro also drops the queued clicks and the dot's flash
   timers. It does not start again by itself: the popup shows Start. Not in the
   console: its Metronome is the room's, and Jonathan may switch the
   projector's tab to his slides (code-hygiene rule 4). This file also loads on
   the Journey pages, which have no IS_TEACHER_MODE. */
document.addEventListener('visibilitychange', () => {
  if(!document.hidden || !metroRunning) return;
  if(typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE) return;
  stopMetro();
});

/* ── Timer ── */
// timerEndAt: wall-clock deadline while running. The countdown is recomputed
// from it on every tick instead of decrementing per tick — a hidden/suspended
// tab throttles or stalls setInterval, and counting ticks made the timer run
// long and ring late. Paused state keeps only timerSecs (remaining seconds).
let timerRunning=false, timerInterval=null, timerSecs=30, timerSelected=30, timerEndAt=0;
function setTimerSecs(secs){ timerSelected=secs; timerSecs=secs; if(timerRunning){ clearInterval(timerInterval); timerRunning=false; document.getElementById('timer-btn').innerHTML=toolLabelHtml('&#x25B6;','tools.start'); } updateTimerDisplay(); [30,60,120,180,240,300].forEach(s=>{ const el=document.getElementById('tp-'+s); if(!el) return; const on = s===secs; el.classList.toggle('sel',on);
  /* ARIA half of the selection, so it isn't carried by the .sel class alone.
     Guarded on role="radio" defensively — every popup that ships this preset
     markup (index.html and all 6 tabs/*.html Journey pages, since 2026-08-20)
     carries the radiogroup wiring, but the check stays so a future popup that
     reuses .timer-presets without it can't strand tabIndex=-1 on unreachable
     buttons. */
  if(el.getAttribute('role')==='radio'){ el.setAttribute('aria-checked', on?'true':'false'); el.tabIndex = on?0:-1; } }); }
function updateTimerDisplay(){ const m=Math.floor(timerSecs/60),s=timerSecs%60; document.getElementById('timer-display').textContent=m+':'+(s<10?'0':'')+s; }
// Flash the display when time's up — visible across a loud room without headphones.
function flashTimerDisplay(){ flashClass(document.getElementById('timer-display'),'timer-done-flash',2400); }
// Pulse the floating timer button too — it's visible even when the popup is closed.
// The timer FAB is now permanently docked in the rail, so this alone still
// lands the classroom cue — no separate launcher to also flash.
function flashTimerFab(){ fabOpeners('timer').forEach(el=>flashClass(el,'fab-timer-done',3600)); }
function resetTimer(){ if(timerRunning){ clearInterval(timerInterval); timerRunning=false; } timerSecs=timerSelected; updateTimerDisplay(); document.getElementById('timer-btn').innerHTML=toolLabelHtml('&#x25B6;','tools.start'); }
function toggleTimer(){ if(timerRunning){ /* pause: bank the true remaining seconds off the deadline (the last tick may be stale if the tab was hidden) */ timerSecs=Math.max(0,Math.ceil((timerEndAt-Date.now())/1000)); updateTimerDisplay(); clearInterval(timerInterval); timerRunning=false; document.getElementById('timer-btn').innerHTML=toolLabelHtml('&#x25B6;','tools.start'); } else { if(timerSecs<=0){ timerSecs=timerSelected; updateTimerDisplay(); } /* already rang — Start means restart, not re-fire the alarm a second later */ timerRunning=true; timerEndAt=Date.now()+timerSecs*1000; document.getElementById('timer-btn').innerHTML=toolLabelHtml('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M9 5v14M15 5v14"/></svg>','tools.pause'); timerInterval=setInterval(()=>{ timerSecs=Math.max(0,Math.ceil((timerEndAt-Date.now())/1000)); updateTimerDisplay(); if(timerSecs<=0){ clearInterval(timerInterval); timerRunning=false; document.getElementById('timer-btn').innerHTML=toolLabelHtml('&#x25B6;','tools.start'); [0,0.35,0.7].forEach(d=>setTimeout(()=>toolsBeep(660,0.3),d*1000)); flashTimerDisplay(); flashTimerFab(); } },1000); } }

/* ── Popup logic ── */
/* Every button that opens a tool's popup: the dock's #fab-<which> and, on the
   main site's In class page while an activity is open, that card's bar copy
   (app/activities-2.js caBarFabsHtml — the rail is folded away then). A Journey page has
   only the dock's, so nothing changes there. */
function fabOpeners(which){ return Array.from(document.querySelectorAll('[aria-controls="'+which+'-popup"]')); }
function setFabExpanded(which, isOpen){ fabOpeners(which).forEach(f=>f.setAttribute('aria-expanded', isOpen?'true':'false')); }
function togglePopup(which){
  const open=document.getElementById(which+'-popup').classList.toggle('open');
  setFabExpanded(which, open);
  // Usage counts (app/save.js countToolOpen, main site only: a Journey page has no such function and counts nothing).
  if(open && typeof countToolOpen==='function') countToolOpen({ tuner: 'tuner', metro: 'metronome', timer: 'timer' }[which]);
  // All three rail-tool popups share one absolute box in .rail-tools — opening
  // a second one on top of a still-open one hid the first with no way to
  // close it (click-away bails when the click path contains .fab*). Closing
  // siblings here covers it; stopAudio=false leaves a running metronome click
  // alone (deliberate, see closePopup above), while closePopup already stops
  // the tuner engine, so the tuner-specific stopTuner() below is redundant.
  if(open){
    ['metro','timer','tuner','rec'].filter(w=>w!==which).forEach(w=>{
      const el = document.getElementById(w+'-popup');
      if(el && el.classList.contains('open')) closePopup(w, false);
    });
  }
  // The tuner has no Start/Stop button — opening it starts listening, closing stops.
  // One mic owner at a time: the tuner interrupts a live Listening Coach check
  // and stops any running game mic (app.js/coach.js only — guarded, since
  // journey pages don't have those features). A running metronome stops too:
  // its clicks (880/1320Hz) sit inside the tuner's 70–1500Hz bandpass and
  // echoCancellation is off, so they'd be heard as pitch.
  if(which==='tuner'){
    if(open){
      if(typeof coachInterrupt==='function') coachInterrupt();
      if(typeof gamesStopMic==='function') gamesStopMic(false, true);   // a game beside the rail: back to its own first screen
      if(typeof stopAllDemoAudio==='function') stopAllDemoAudio();
      if(typeof stopJourneyAudio==='function') stopJourneyAudio();   // Journey pages: the backing track (no app.js there)
      if(metroRunning) stopMetro();
      startTuner();
    } else { stopTuner(); }
  }
  if(which==='metro' && open){
    syncMetroMutedNote();
  }
  // Switched off 2026-11-14: the dock's Record button and #rec-popup were
  // removed (Jonathan: "we only need metronome and tuner"), so nothing calls
  // togglePopup('rec') now; kept so putting the popup back restores it. The
  // 'rec' entries in the popup loops here are null-guarded for the same reason.
  // Populates the idle recorder body on open. Guarded: refreshRecUI lives in
  // app/review.js, which the tabs/*.html Journey pages don't load, but they still
  // load this file verbatim for the shared Tuner/Timer/Metronome. Idle-only
  // (!recState.fab): re-opening the popup during a recording or a playing
  // preview must not innerHTML-rebuild the body — that would reset the
  // take's timer display or stop the <audio> mid-listen-back.
  if(which==='rec' && open && typeof refreshRecUI==='function' && !recState.fab){
    refreshRecUI('fab');
  }
  /* Keyboard: the popups sit BEFORE .fab-buttons in the source, so after
     pressing Enter on a FAB the next Tab went to the next FAB, not into the
     popup that just opened — the popup's controls were only reachable by
     shift-tabbing backwards past its ✕, which nobody guesses. Moving focus to
     the popup's first control (its ✕, which is first in the popup) fixes it
     without reordering the DOM: .fab-group is a flex column and the popups
     render above the pills purely by source order, so swapping them would move
     the popups below the pills (or need a CSS `order` that puts visual and
     focus order back out of step). closePopup hands focus back to the FAB.
     Not focus-TRAPPED: these are non-modal — a click anywhere else closes them
     and the page behind stays usable. */
  if(open){
    const first = document.querySelector('#'+which+'-popup .tp-close');
    if(first) first.focus();
  }
}
function closePopup(which, stopAudio){
  if(stopAudio===undefined) stopAudio=true;
  const el = document.getElementById(which+'-popup');
  /* Only pull focus back to the FAB if it was actually inside the popup —
     Escape and ✕ qualify; the click-away listener below does not (the student
     has already clicked somewhere else and focus belongs there), and neither
     does toggling the popup shut from the FAB itself. */
  const hadFocus = el && el.contains(document.activeElement);
  if(el) el.classList.remove('open');
  setFabExpanded(which, false);
  // stopAudio=false (used by Escape, below) skips killing a running metronome
  // click — same reasoning as the click-away listener: the student shouldn't
  // silently lose the click they're practicing to just for dismissing the popup.
  // The tuner always stops: it's the one holding the mic.
  if(which==='tuner') stopTuner();
  if(which==='metro' && stopAudio) stopMetro();
  // Back to the opener the student can see (the dock's, or the card bar's
  // while the rail is folded away); a hidden one can't take focus.
  if(hadFocus){ const fab = fabOpeners(which).find(b=>b.getClientRects().length && getComputedStyle(b).visibility!=='hidden'); if(fab) fab.focus(); }
}
// Uses composedPath() (the propagation path captured at dispatch time), not
// e.target.closest(): Start/Stop/Pause buttons replace their own innerHTML
// on click (see toolLabelHtml call sites), which detaches whichever child
// node the click actually landed on. closest() on a detached node can't walk
// back up to .tool-popup, so it looked like a click "outside" and this
// listener closed (and stopped) the tool that was just started.
document.addEventListener('click',e=>{
  const path = e.composedPath();
  const inside = path.some(el=>el.classList && (el.classList.contains('tool-popup')||el.classList.contains('fab')||el.classList.contains('fab-buttons')||el.classList.contains('fab-group')));
  if(!inside){
    // Only the tuner stops on a click-away — it's holding the mic, so leaving
    // it listening in the background is a real cost. A running metronome or
    // timer keeps running: the student tapping a lesson step or a Journey page
    // shouldn't silently kill the click they're practicing to. Those popups
    // just slide shut visually. Only when the tuner is open (a pending start
    // counts — the popup opens first): every close already ran stopTuner(),
    // and this listener sees every click on the page.
    const tp = document.getElementById('tuner-popup');
    if(tp && tp.classList.contains('open')) closePopup('tuner');
    ['metro','timer','rec'].forEach(w=>{
      const el = document.getElementById(w+'-popup');
      if(el) el.classList.remove('open');
      setFabExpanded(w, false);
    });
  }
});
// Escape closes any open tool popup (a11y). Mirrors the click-away listener
// above: a running metronome/timer keeps running (stopAudio=false) so
// dismissing the popup with Escape can't silently kill the click a student is
// practicing to — only the tuner (mic-holding) always stops.
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape') return;
  ['metro','timer','tuner','rec'].forEach(w=>{ const el=document.getElementById(w+'-popup'); if(el&&el.classList.contains('open')) closePopup(w, w==='tuner'); });
});

/* ── Focus trap for the full-screen overlays (a11y) ──
   .games-screen here is the live quiz and the teacher's test takes: position:fixed;inset:0;z-index:120 and
   aria-modal="true" (Games itself, its list and a running game, is an in-column page beside the rail since
   2026-12-30, .games-in-column / .games-playing, and is not trapped). aria-modal removes the page behind it from the
   accessibility TREE but does nothing to TAB ORDER, and body{overflow:hidden}
   doesn't either — so one Shift+Tab off "Back to practice" landed on the
   header's Español toggle: focused, invisible behind an opaque overlay, no way
   to tell where you were. Keep Tab inside whichever overlay is open.
   Deliberately NOT applied to #video-overlay: that one is a non-modal floating
   mini-player (z-index 90, no aria-modal) whose whole point is that the step
   behind it stays usable — trapping there would be a bug, not a fix.
   Also NOT applied to .page-screen (Songs / Keep practicing / My progress /
   In-Class Activities): those are role="region", in-column panels that replace
   the practice panels while the rail and header stay put and reachable — not
   modal, so trapping there would make the rail/header/tools keyboard-unreachable.
   Lives in this file because it's the shared, dependency-free tools script;
   the tabs/*.html Journey pages have no such overlays, so it returns on the
   first querySelector there.
   .daily5-overlay is in the list too — the Daily 5, Songs hub, Report-a-problem
   and the two check-off gates are all aria-modal="true" popups with the same
   gap, and one of them can open ON TOP of a full-screen overlay (z-index 150
   over 120). They're appended to <body> after #app, so the LAST match in
   document order is the topmost one — trap that, or a modal stacked over the
   games screen would be the one thing Tab couldn't reach.
   .lq-invite (live-quiz.js's join dialog) belongs here too — same
   role="dialog" aria-modal="true" shape, appended to <body> the same way,
   and it auto-pops on ANY page (including the six Journey pages, which have
   no games-screen/daily5-overlay at all) the moment the teacher starts a
   game, so a keyboard student mid-lesson can hit it with no warning. It has
   no [hidden] toggle — lqSyncInvite() removes the element outright when it
   isn't showing — so the selector needs no :not([hidden]) qualifier. */
// .fv is the Fretboard Animator over the page (fingerview-ui.js), appended to <body> too; .fv-in is its games, inside the
// main column with the rail beside them, so not a modal.
const MODAL_OVERLAY_SEL = '.games-screen:not([hidden]):not(.games-in-column):not(.games-playing), .fv:not(.fv-in), .daily5-overlay, .lq-invite';
const MODAL_FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';
document.addEventListener('keydown', e => {
  if(e.key !== 'Tab') return;
  const open = document.querySelectorAll(MODAL_OVERLAY_SEL);
  if(!open.length) return;
  const modal = open[open.length - 1];
  // Skip anything hidden (a collapsed game panel, a display:none row) — landing
  // focus on it would look identical to losing focus altogether.
  const items = Array.from(modal.querySelectorAll(MODAL_FOCUSABLE_SEL))
    .filter(el => el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  if(!items.length) return;
  const first = items[0], last = items[items.length - 1];
  const active = document.activeElement;
  if(!modal.contains(active)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && active === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && active === last){ e.preventDefault(); first.focus(); }
});
