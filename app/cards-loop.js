/* ══ LOOP THIS PART / BUILD UP SPEED — two switches on a practice card ══════
   Only on a card with section buttons (the .pc-secs row, more than one section): pcLoopHtml sits at
   the end of that row, so a card with one section renders exactly what it did before. Both switches
   are OFF every time a card is drawn or opened (pcLoopReset on close) — except on a card's RELEASE DAY (app/cards.js),
   when Loop and Build up speed are ON every time it is drawn or opened, on the bottom stop — and NOTHING is stored: no
   progress write, no localStorage / sessionStorage key. The state is the card element's data-loop /
   data-build / data-hold and, while it plays, pcState (loopSi, build, laps).
     Loop this part   the section being played (the one tapped, or the one playing when the switch is
                      turned on; turned on while stopped, the one whose button is lit: pcLoopPlaySec) repeats, all its reps, until Stop or the switch is turned off. The lap
                      is the card's own lap (THE SPARE in app/cards.js): pcLoopEnd() is the section's
                      last bar line instead of the window's, pcLoopStart() its first, both read off the
                      same window (snippet windows are bars, never seconds). A whole-song card loops too
                      while it is on. The Metronome stops queuing at the section's end (the next lap
                      clicks its own downbeat) and a lead never looks past it (pcLoopClamp), so the
                      cursor, the sheet's dot and "This bar" stay in the section.
     Build up speed   turns Loop on and starts every play at the card's slowest stop; after every
                      PC_BUILD_LAPS (2) whole laps it moves one stop up the card's OWN speed control
                      (the four-stop slider, or the two-way switch) until Normal, then keeps looping at
                      Normal. The step happens on the lap's bar line: the spare waits on the next stop's
                      file and place (pcLoopNext, read by pcSparePark / pcSpareReady), and the control
                      on screen moves in the same instant. With no spare ready the lap seeks and the
                      step goes through pcRetrack, the speed switch's own path. Cards do not listen: a
                      lap is one time through, nothing judges it.
     Stay at this speed  (shown while Build is on) holds the stop; laps keep counting. Released, the
                      lap playing is the last one at that stop if two were already played.
     TAKE-OVER RULE   a speed the student picks by hand (a tap or drag on the control, or the < >
                      keys) turns Build up speed OFF and leaves Loop on: a plain loop at that speed.
                      Turning Loop off turns Build off too. Turning Build on while a song plays starts
                      the section again from a count-in at the slowest stop.
   The line saying where the student is ("Round 1 of 2 at Slowest", "Looping: Chorus"; "Round", not "Lap": a section
   with reps already shows its own "Lap 2 of 3" badge) is the card's own
   status line (pcStatus), the one that reads "Playing from: …" without Loop. Key: L presses Loop
   (KEYS in app/cards.js). Everything this starts is the card's own audio, stopped by pcStop.
   ROUNDS (ca-54, the speed ladder): a card with `card.rounds` is the exception to "always from the
   slowest stop, after PC_BUILD_LAPS laps" above (and to the switches being on screen); it is the only card that is. Its Loop and Build switches are not shown; a round button
   (pcFromRound, app/cards.js) turns both on and starts the round, which loops the sections from..to as ONE lap (st.loopTo)
   from the round's own stop (root.dataset.round -> startStop), moving up after `card.buildLaps` laps (root.dataset.buildLaps,
   1 there: pcBuildLaps). The take-over rule works as above; Stay at this speed is not shown (every rounds card has the
   prompt below, and "Practice again" is its Stay). Every other card is unchanged.
   THE LADDER STOPS AND ASKS: a rounds card does not roll into the next stop by itself. At
   the end of ONE time through (pcFrame -> pcLadderAsk) it stops and shows the prompt under the player (.pc-ask):
   "Got it" plays the next stop up from a count-in, "Practice again" plays the same stop again; at the top stop "Got it"
   just closes the prompt. A one-round card (ca-54) has no round buttons: Play is the ladder from the stop the staircase
   shows, the one its student last played or picked (THE LADDER REMEMBERS, app/cards.js; the bottom stop the first time). */
const PC_BUILD_LAPS = 2;
// Laps a stop plays before Build moves up: the card's own (data-build-laps, ROUNDS above), else PC_BUILD_LAPS.
function pcBuildLaps(root){
  const n = root ? parseInt(root.dataset.buildLaps, 10) : 0;
  return n >= 1 ? n : PC_BUILD_LAPS;
}
const PC_SPEED_KEYS = { slowest: 'ca.cardSlowest', slower: 'ca.cardSlower', slow: 'ca.cardSlow', normal: 'ca.cardNormal' };
function pcLoopHtml(L, preview){
  /* Classes of their own (not .pc-speed / .pc-guitar, which the player, the keys and the tools look up as the speed
     and Guitar switches); the look is the Guitar switch's chip and green track (styles.css). */
  const on = !!(L && L.release);   // RELEASE DAY (app/cards.js): Loop and Build drawn on, Stay at this speed shown
  const sw = (name, label, title, extra) => `<button type="button" class="pc-loop-sw" role="switch" aria-checked="${on && name !== 'hold'}" data-loop-sw="${name}"${title}${extra || ''} onclick="pcSetLoopSw(this)">`
    + `<span class="pc-loop-lab">${escHtml(t(label))}</span>`
    + `<span class="pc-loop-track" aria-hidden="true"><span class="pc-loop-knob"></span></span></button>`;
  const tr = L && L.tr;
  const canBuild = !!(tr && (tr.srcSlow || pcOneFile(tr)));   // a slow file, or the one-file stops (ONE-FILE SPEEDS, app/cards.js)
  const hide = L && L.rounds ? ' hidden' : '';   // ROUNDS: the round buttons turn Loop and Build on; only Stay at this speed shows
  return `<span class="pc-loop">`
    + sw('loop', 'pc.loop', pcKeyTitle('pc.keys.loop', preview), hide)
    + (canBuild ? sw('build', 'pc.build', ` title="${escAttr(t('pc.buildTitle'))}"`, hide)
      + sw('hold', 'pc.hold', ` title="${escAttr(t('pc.holdTitle'))}"`, on ? '' : ' hidden') : '')
    + `</span>`;
}
function pcLoopFlag(root, name){ return !!root && root.dataset[name] === '1'; }
// One switch on screen and its data- flag together, so the two can never disagree.
function pcLoopSet(root, name, on){
  root.dataset[name] = on ? '1' : '';
  const b = root.querySelector(`.pc-loop-sw[data-loop-sw="${name}"]`);
  if(b) b.setAttribute('aria-checked', on ? 'true' : 'false');
  if(name === 'build'){ const h = root.querySelector('.pc-loop-sw[data-loop-sw="hold"]'); if(h) h.hidden = !on || !!root.querySelector('.pc-ask'); if(!on) pcLoopSet(root, 'hold', false); }   // a ladder has no Stay at this speed: Practice again is it
}
/* The card's speed stops, slowest first: the slider's ticks, or the two-way switch's Slower / Normal. */
function pcBuildStops(root){
  const ticks = root.querySelectorAll('.pc-speed4 .pc-speed-tick');
  const one = !!root.querySelector('.pc-speed4[data-one-file="1"]');   // ONE-FILE SPEEDS: no stop is a slow file
  if(ticks.length) return Array.from(ticks).map(tk => ({ slow: !one && (tk.dataset.speed === 'slowest' || tk.dataset.speed === 'slower'), rate: tk.dataset.rate || '1', key: PC_SPEED_KEYS[tk.dataset.speed] || 'ca.cardNormal' }));
  return [{ slow: true, rate: '1', key: 'ca.cardSlower' }, { slow: false, rate: '1', key: 'ca.cardNormal' }];
}
/* Put the card's speed control on stop i and set what it plays (data-slow / data-rate), as a press would,
   WITHOUT pcSetSpeedTo / pcSetSpeed: those are the student's hand (the take-over) and retrack the song. */
function pcBuildShow(root, i){
  const stops = pcBuildStops(root), s = stops[Math.max(0, Math.min(stops.length - 1, i))];
  root.dataset.slow = s.slow ? '1' : '';
  const range = root.querySelector('.pc-speed-range');
  if(range){ range.value = String(i); pcSpeedShow(range); root.dataset.rate = s.rate; return; }
  const sw = root.querySelector('.pc-player .pc-speed:not(.pc-guitar)');
  if(!sw) return;
  sw.setAttribute('aria-checked', s.slow ? 'false' : 'true');   // checked = Normal
  const labs = sw.querySelectorAll('.pc-speed-lab');
  if(labs[0]) labs[0].classList.toggle('on', s.slow);
  if(labs[1]) labs[1].classList.toggle('on', !s.slow);
}
/* pcStart: with Build on, the play begins at the slowest stop (or at `keep`'s stop after a private song
   loaded; or at `start`, a round's own first stop, ROUNDS), and the speed control shows it before the file is chosen.
   Returns the build state or null. */
function pcBuildBegin(root, keep, start){
  if(!pcLoopFlag(root, 'loop') || !pcLoopFlag(root, 'build')) return null;
  const b = { stop: keep ? keep.stop : (start > 0 ? start | 0 : 0), laps: keep ? keep.laps : 0 };
  pcBuildShow(root, b.stop);
  return b;
}
// The section the lap returns to, and where it ends (bars into the window; the card's end without Loop).
function pcLoopSec(st){ return st.loopSi >= 0 ? st.loopSi : st.loopFrom; }
function pcLoopEndBars(st){
  if(st.recPass) return st.recPass.endBars;   // one time through a passage (RECORD AND COMPARE, app/cards-rec.js)
  if(!(st.loopSi >= 0)) return st.L.totalBars;
  const S = st.L.sections[st.loopTo > st.loopSi ? st.loopTo : st.loopSi];   // a round's lap runs to its last section (ROUNDS)
  return S.fromBar + S.bars * S.reps - st.L.firstBar;
}
function pcLoopEnd(st){ return st.loopSi >= 0 || st.recPass ? snipTimeAtBars(st.win, pcLoopEndBars(st)) : st.win.end; }
/* A position the cursor reads (with its lead) past the end of a looped section that is not the card's
   last stays on the section's last place, as the card's own lap does at the end of the window. Held
   PC_LOOP_CLAMP bars (~0.2 ms) short of the bar line: closer, a lyric sheet's "This bar" rounds into
   the bar after it. */
const PC_LOOP_CLAMP = 1e-4;
function pcLoopClamp(st, bars){
  if(!(st.loopSi >= 0)) return bars;
  const e = pcLoopEndBars(st);
  return e < st.L.totalBars && bars > e - PC_LOOP_CLAMP ? e - PC_LOOP_CLAMP : bars;
}
/* The lap coming up is one stop faster: { stop, slow, rate, src, win }; else null. */
function pcLoopNext(st){
  const b = st.build;
  if(!b || !(st.loopSi >= 0) || pcLoopFlag(st.root, 'hold') || b.laps + 1 < pcBuildLaps(st.root) || pcLadderPause(st)) return null;   // a ladder moves up only when the student says so (pcLadderGo)
  const stops = pcBuildStops(st.root), nx = stops[b.stop + 1];
  if(!nx) return null;
  return { stop: b.stop + 1, slow: nx.slow, rate: nx.rate, src: snippetSrc(st.L.tr, nx.slow, st.root.dataset.guitar === '1'), win: pcWindow(st.L, nx.slow, st.root.dataset.guitar === '1') };
}
/* A lap is over (pcFrame: the spare took over, or the seek). Counts it, moves Build to `nx`'s stop, re-parks
   the twin on the new stop's other mix, and says where the student is. */
function pcLoopLapDone(st, nx){
  if(!(st.loopSi >= 0)) return;
  st.laps++;
  const b = st.build;
  if(b){ if(nx){ b.stop = nx.stop; b.laps = 0; } else b.laps++; }
  if(nx && st.twin) pcParkTwin(st);
  if(typeof fadeLapDone === 'function') fadeLapDone(st);   // MEMORY FADE (app/fade.js): the next time through hides more
  pcLoopStatus(st);
}
/* The next stop is a private song not loaded yet (SONG FILES): stop, load it, then play the section from a
   count-in at that stop. true = handled. */
function pcBuildWaitStep(st, nx){
  if(!songFileNeedsLoad(nx.src)) return false;
  const root = st.root, si = pcLoopSec(st), keep = { stop: nx.stop, laps: 0 };
  pcStop();
  pcBuildShow(root, nx.stop);
  songFileWaitThen(root, nx.src, () => pcStart(root, si, 0, keep), pcWaitUi(root));
  return true;
}
// The tempo of speed stop i in BPM ("90"): the file it plays times its rate.
function pcStopBpm(root, L, i){
  const stops = pcBuildStops(root), s = stops[Math.max(0, Math.min(stops.length - 1, i))];
  return Math.floor((s.slow ? L.tr.trackBpmSlow : L.tr.trackBpm) * parseFloat(s.rate) + 1e-6);
}
/* THE LADDER STOPS AND ASKS (above). pcLadderPause: this play is a ladder's and Build is still climbing (a speed
   picked by hand took Build off: then it is a plain loop and never asks). */
function pcLadderPause(st){ return !!(st && st.L.rounds && st.build && st.loopSi >= 0 && st.root.querySelector('.pc-ask')); }
/* THE POP-UP AND THE STAIRCASE. No praise and no exclamation points: the card is not listening, so it cannot know how
   the student is doing. On a ONE-round card (ca-54, pcOneRound) the prompt is a pop-up centred on the screen
   (styles.css, .pc[data-ladder] .pc-ask) whose title names the next speed (pc.askHeadNext; pc.askHeadTop at the top),
   no praise, and the speed slider gives way to a staircase of the four tempos (pcLadderRungsHtml, in the player row):
   the stop playing is lit, the stops a "Got it" cleared are green with a check, the top one carries a flag; a tap on a
   step plays the ladder from there (pcLadderRung). Got it at the top turns every step green and the status line says
   so (pc.ladderDone). The cleared steps (data-ladder-top) are on the card only: they are not stored, and closing the
   card clears them (pcLoopReset). The step playing IS kept (THE LADDER REMEMBERS, app/cards.js): pcLadderPaint stores it
   (pcLadderRemember), the card opens on it and Play starts there. A rounds card with more than one round keeps the bar under the player as before. */
function pcLadderAskHtml(L){
  if(!(L && L.rounds)) return '';
  return `<div class="pc-ask" role="status" aria-live="polite" onkeydown="pcLadderAskKey(event)" hidden><div class="pc-ask-box"><p class="pc-ask-head"></p><p class="pc-ask-msg"></p>`
    + `<div class="pc-ask-btns"><button type="button" class="pc-ask-btn pc-ask-got" onclick="pcLadderGo(this,false)">${escHtml(t('pc.askGot'))}</button>`
    + `<button type="button" class="pc-ask-btn pc-ask-again" onclick="pcLadderGo(this,true)">${escHtml(t('pc.askAgain'))}</button></div></div></div>`;
}
/* The staircase's BPMs, bottom stop first, worked out as pcStopBpm does from the stops pcSpeed3Html draws (checks.mjs
   1fc compares the two on the rendered card). */
function pcLadderBpms(c, tr){
  const one = pcOneFile(tr);
  const rates = one ? PC_ONE_FILE_RATES : [pcSlowestRate(c), 1, pcSlowRate(tr), 1];
  const files = one ? [tr.trackBpm, tr.trackBpm, tr.trackBpm, tr.trackBpm] : [tr.trackBpmSlow, tr.trackBpmSlow, tr.trackBpm, tr.trackBpm];
  return rates.map((r, i) => Math.floor(files[i] * r + 1e-6));
}
function pcLadderRungsHtml(a, L){
  if(!pcOneRound(L)) return '';
  const bpms = pcLadderBpms(a.card, L.tr), start = L.ladderStop >= 0 ? L.ladderStop : pcStartsSlowest(a.card, L.tr) ? 0 : 3;   // THE LADDER REMEMBERS (caCardBodyHtml sets L.ladderStop)
  return `<span class="pc-rungs" role="group" aria-label="${escAttr(t('pc.ladderAria'))}"><span class="pc-rungs-lab" aria-hidden="true">BPM</span>`
    + bpms.map((bpm, i) => {
      const top = i === bpms.length - 1;
      return `<button type="button" class="pc-rung${i === start ? ' now' : ''}" style="--i:${i}" data-rung="${i}" aria-label="${escAttr(t(top ? 'pc.rungTopAria' : 'pc.rungAria', {bpm}))}" onclick="pcLadderRung(this,${i})">`
        + `<span class="pc-rung-bpm">${bpm}</span>${top ? '<span class="pc-rung-flag" aria-hidden="true">' + gcIco('flag') + '</span>' : ''}<span class="pc-rung-ok" aria-hidden="true">&#x2713;</span></button>`;
    }).join('')
    + `</span>`;
}
/* The staircase shows the stop on the speed control (now) and the stops cleared (done). Called by pcBuildShow and
   pcSpeedShow (app/cards.js), so it follows every way the speed changes. */
function pcLadderPaint(root){
  const rungs = root && root.querySelectorAll('.pc-rung');
  if(!rungs || !rungs.length) return;
  const r = root.querySelector('.pc-speed-range'), now = r ? parseInt(r.value, 10) || 0 : -1;
  const top = parseInt(root.dataset.ladderTop, 10), done = top >= 0 ? top : -1;
  rungs.forEach((b, i) => {
    b.classList.toggle('now', i === now);
    b.classList.toggle('done', i <= done);
    if(i === now) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  root.classList.toggle('pc-ladder-top', done >= rungs.length - 1);
  if(now >= 0 && typeof fadeClimbTo === 'function') fadeClimbTo(root, now);   // FADE AS YOU CLIMB (app/fade.js): fewer chord names each step up
  pcLadderRemember(root, now);
}
// THE LADDER REMEMBERS (app/cards.js): the stop on screen is the one this card opens on next time. Not the console preview.
function pcLadderRemember(root, now){
  if(!root || root.dataset.preview === '1' || !root.dataset.id || typeof pcLadderMemSet !== 'function') return;
  pcLadderMemSet(root.dataset.id, now);
}
// A tap on a step: the ladder from that tempo, from a count-in.
function pcLadderRung(btn, i){
  const root = btn.closest('.pc');
  if(!root) return;
  pcRoundStart(root, 0, null, { stop: i, laps: 0 });
}
function pcLadderAskHide(root){
  const el = root && root.querySelector('.pc-ask');
  if(el){ el.hidden = true; el.dataset.stop = ''; }
}
// The stop is over: stop the song and ask. The prompt says the tempo just played and what each button does.
function pcLadderAsk(st){
  const root = st.root, stop = st.build.stop;
  pcStop();
  const el = pcLadderAskShow(root, st.L, stop);
  const first = el && el.querySelector('.pc-ask-got');
  if(first) try { first.focus(); } catch(e) {}
}
/* The prompt for `stop`, shown (pcLadderAsk; and Record mine / Play the model pressed while the ladder plays,
   pcRecLadderHold in app/cards-rec.js). Returns it, or null on a card without one. */
function pcLadderAskShow(root, L, stop){
  const el = root.querySelector('.pc-ask');
  if(!el) return null;
  const last = stop >= pcBuildStops(root).length - 1, bpm = pcStopBpm(root, L, stop);
  el.dataset.stop = String(stop);
  el.dataset.last = last ? '1' : '';
  const head = el.querySelector('.pc-ask-head');
  if(head) head.textContent = last ? t('pc.askHeadTop', {bpm}) : t('pc.askHeadNext', {next: pcStopBpm(root, L, stop + 1)});
  el.querySelector('.pc-ask-msg').textContent = t(last ? 'pc.askLast' : 'pc.askNext', {bpm});
  el.hidden = false;
  /* On the one-round ladder (ca-54) the prompt is a pop-up over the page: a dialog that keeps the keyboard inside it
     (pcLadderAskKey) until a button is pressed (Friday check 2026-12-05: Tab reached Record mine under the dim layer).
     It asks for a choice, so it is an alertdialog and Escape does not close it. A bar card keeps role="status". */
  if(root.hasAttribute('data-ladder')){
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.removeAttribute('aria-live');
    el.setAttribute('aria-label', head ? head.textContent : t(last ? 'pc.askLast' : 'pc.askNext', {bpm}));
    if(!el.contains(document.activeElement)){ const b = el.querySelector('.pc-ask-got'); if(b) try { b.focus(); } catch(e) {} }
  }
  return el;
}
// Tab and Shift+Tab go round the pop-up's buttons only while it is a dialog (pcLadderAskShow).
function pcLadderAskKey(ev){
  if(!ev || ev.key !== 'Tab') return;
  const el = ev.currentTarget;
  if(!el || el.hidden || el.getAttribute('role') !== 'alertdialog') return;
  const btns = [...el.querySelectorAll('button')];
  if(!btns.length) return;
  ev.preventDefault();
  const i = btns.indexOf(document.activeElement);
  btns[i < 0 ? 0 : (i + (ev.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
}
// Got it (again = false): the next stop up, or, at the top, done. Practice again (again = true): this stop once more.
function pcLadderGo(btn, again){
  const root = btn.closest('.pc'), el = root && root.querySelector('.pc-ask');
  if(!el || el.hidden) return;
  const stop = parseInt(el.dataset.stop, 10) || 0;
  if(!again) root.dataset.ladderTop = String(Math.max(stop, parseInt(root.dataset.ladderTop, 10) >= 0 ? parseInt(root.dataset.ladderTop, 10) : -1));   // THE STAIRCASE: this step is cleared
  if(!again && el.dataset.last === '1'){
    pcLadderAskHide(root);
    pcLadderPaint(root);
    if(root.querySelector('.pc-rung')) pcStatus(root, escHtml(t('pc.ladderDone', {bpm: pcStopBpm(root, pcLayout(pcActivity(root)), stop)})));
    const p = root.querySelector('.pc-play'); if(p) try { p.focus(); } catch(e) {}
    return;
  }
  if(again && typeof fadeClimbAgain === 'function') fadeClimbAgain(root);   // Show it lasts one time through (app/fade.js)
  pcRoundStart(root, parseInt(root.dataset.round, 10) || 0, null, { stop: again ? stop : stop + 1, laps: 0 });
}
function pcLoopStatus(st){
  if(!(st.loopSi >= 0) || st.counting || pcState !== st) return;
  const b = st.build;
  let txt;
  /* ROUNDS: the round and the speed in BPM ("Verse at 90 BPM"); "Round" already means a lap on the other cards. */
  const rd0 = st.L.rounds ? st.L.rounds[parseInt(st.root.dataset.round, 10)] : null, rd = rd0 && st.loopSi >= rd0.from && st.loopSi <= rd0.to ? rd0 : null;
  if(b && rd){
    txt = t('pc.roundAt', {what: tf(rd, 'what'), bpm: pcStopBpm(st.root, st.L, b.stop)});
  } else if(b){
    const stops = pcBuildStops(st.root), speed = t(stops[Math.min(b.stop, stops.length - 1)].key), n = b.laps + 1, total = pcBuildLaps(st.root);
    txt = pcLoopFlag(st.root, 'hold') || b.stop >= stops.length - 1 || total < 2 ? t('pc.lapAt', {n, speed}) : t('pc.lapOf', {n, total, speed});
  } else txt = t('pc.looping', {section: rd ? tf(rd, 'what') : st.L.sections.slice(st.loopSi, Math.max(st.loopTo, st.loopSi) + 1).map(S => tf(S.s, 'label')).join(' + ')});   // a memory fade loops more than one section
  pcStatus(st.root, escHtml(txt));
}
// The section playing now, read off the file (not the cursor's lead); during the count-in, the one counted in.
function pcLoopNowSec(st){
  if(st.counting) return st.loopFrom;
  const loc = pcLocate(st.L, snipBarsAt(st.win, st.audio.currentTime));
  return loc ? loc.si : st.loopFrom;
}
/* The three switches' one handler. */
function pcSetLoopSw(btn){
  const root = btn.closest('.pc');
  if(!root) return;
  const name = btn.dataset.loopSw, on = !pcLoopFlag(root, name);
  const st = pcState && pcState.root === root ? pcState : null;
  if(name === 'loop'){
    pcLoopSet(root, 'loop', on);
    if(!on) pcLoopSet(root, 'build', false);
    if(!st) return;
    pcCancelHandoff(st);
    if(on){ st.loopSi = pcLoopNowSec(st); st.laps = 0; }
    else {
      st.loopSi = -1; st.build = null;
      if(!st.counting) pcStatus(root, escHtml(t('ca.cardPlayingFrom', {section: tf(st.L.sections[pcLoopNowSec(st)].s, 'label')})));
    }
    pcSparePark(st);                   // the lap's start moved (a whole-song card gets its spare now)
    pcLoopStatus(st);
  } else if(name === 'build'){
    pcLoopSet(root, 'build', on);
    if(on){
      pcLoopSet(root, 'loop', true);
      if(st) pcStart(root, pcLoopNowSec(st));   // again from a count-in, at the slowest stop
      else pcBuildShow(root, 0);       // stopped: the control shows the speed Play will start at
      return;
    }
    if(!st) return;
    pcCancelHandoff(st);
    st.build = null;
    pcSparePark(st);
    pcLoopStatus(st);
  } else if(name === 'hold'){
    pcLoopSet(root, 'hold', on);
    if(!st || !st.build) return;
    if(!on) st.build.laps = Math.min(st.build.laps, pcBuildLaps(root) - 1);   // the lap playing is the last at this stop
    pcCancelHandoff(st);
    pcSparePark(st);                   // the next lap's stop changed
    pcLoopStatus(st);
  }
}
/* A speed picked by hand while Build is on: Build off, Loop stays on (the take-over rule). */
function pcBuildTakeover(root){
  if(!pcLoopFlag(root, 'build')) return;
  pcLoopSet(root, 'build', false);
  const st = pcState && pcState.root === root ? pcState : null;
  if(!st) return;
  pcCancelHandoff(st);
  st.build = null;
  pcLoopStatus(st);
}
/* Both switches off when a card closes (caOnToggle), so every opening starts with them off; a RELEASE DAY card
   (data-release, app/cards.js) gets them back on, on its bottom stop, as it was drawn. */
function pcLoopReset(scope){
  if(!scope) return;
  scope.querySelectorAll('.pc').forEach(root => {
    if(root.dataset.loop || root.dataset.build){ pcLoopSet(root, 'loop', false); pcLoopSet(root, 'build', false); }
    if(root.dataset.release === '1'){ pcLoopSet(root, 'loop', true); pcLoopSet(root, 'build', true); pcBuildShow(root, 0); }
    pcLadderAskHide(root);
    if(root.dataset.ladderTop){ root.dataset.ladderTop = ''; pcLadderPaint(root); }   // THE STAIRCASE: no step cleared when a card opens
    if(typeof fadeReset === 'function') fadeReset(root);   // MEMORY FADE (app/fade.js): back to time 1
    if(root.querySelector('.pc-rung')) pcLadderPaint(root);   // a speed ladder stays on its stop (THE LADDER REMEMBERS): its fade follows that stop, not time 1
    if(typeof pcRecReset === 'function') pcRecReset(root);   // RECORD AND COMPARE (app/cards-rec.js): the take is gone when the card closes
    if(root.dataset.round){ root.dataset.round = ''; root.querySelectorAll('.pc-round.cur').forEach(b => b.classList.remove('cur')); }   // ROUNDS: no round is picked when a card opens
  });
}
