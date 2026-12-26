/* ══ LOOP MAKER (Games page, GAMES_META 'loopmaker'; 2026-12-26) ═══════════════════════════════════════════
   The student picks a chord for each of four bars and a beat; the site loops them with drums, a bass and a
   strummed guitar, and the student plays along. No mic, no score, nothing saved: the loop lives in `lm` until the
   page is reloaded or another student signs in (gamesResetForUser).

   SOUND. One audio-clock scheduler (lmTick, every LM_TICK_MS) puts down each sixteenth note that starts within the
   next LM_AHEAD seconds, so a chord, beat, speed or guitar change made while it plays is heard at once (a chord: on
   that bar's next strum). Drums and bass are made here (oscillators and one noise buffer) and go through `bus`;
   the guitar is the site's recorded notes (playNote), each strum damping the one before it.
   PICTURE. lmFrame lights the bar and the strum slot whose time has come on the same clock.
   STOP. lmStop ends all of it: the timer, the frame loop, the bus and every scheduled voice. Every way out reaches
   it: Stop, gamesStopMic (All games, leaving the page, the tuner, a Coach check, a language switch), a hidden tab
   (below; a browser slows a hidden tab's timers, so the beat would stumble), and the box leaving the page (lmFrame). */
const LM_BARS = 4, LM_STEPS = 16;            // sixteenth notes in a 4/4 bar
const LM_TICK_MS = 25, LM_AHEAD = 0.12;      // seconds scheduled ahead of the clock
const LM_MIN_BPM = 60, LM_MAX_BPM = 130;
const LM_DAMP_TC = 0.025;                    // a strum damps the one before it (playSequence's PLAY_SEQ_DAMP_TC)
/* Chords the student can pick: CHORD_DIAGRAMS names. Open chords are in the order the class learns them. */
const LM_CHORDS = {
  power: ['E5', 'F5', 'G5', 'A5', 'B5', 'C5', 'D5'],
  open: ['Em', 'Am', 'Dm', 'C', 'F', 'G', 'D', 'A', 'Bm', 'E', 'B7']
};
/* "Surprise me" picks from these. The first power loop is what the game opens on. */
const LM_SURPRISES = {
  power: [['A5', 'F5', 'C5', 'G5'], ['D5', 'C5', 'G5', 'D5'], ['E5', 'G5', 'A5', 'G5'], ['A5', 'G5', 'F5', 'G5'], ['G5', 'C5', 'D5', 'C5'], ['A5', 'C5', 'D5', 'C5']],
  open: [['Em', 'C', 'G', 'D'], ['Am', 'F', 'C', 'G'], ['G', 'D', 'Em', 'C'], ['C', 'Am', 'F', 'G'], ['Em', 'D', 'C', 'D'], ['Am', 'Dm', 'G', 'C'], ['Am', 'G', 'F', 'G']]
};
/* A beat: its own tempo, the guitar's strum (eight slots a bar, the strum board's format: D down, U up, . a miss) and
   which sixteenths (0 to 15) each drum plays. bass: [sixteenth, semitones above the chord's root, length in sixteenths]. */
const LM_BEATS = [
  { id: 'rock', name: 'Rock', bpm: 100, strum: 'D.DUD.DU', kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [[0, 0, 4], [4, 0, 2], [6, 0, 2], [8, 0, 4], [12, 0, 2], [14, 0, 2]] },
  { id: 'hiphop', name: 'Hip-hop', bpm: 80, strum: 'D..U.UD.', kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    bass: [[0, 0, 6], [7, 0, 3], [10, 0, 5]] },
  { id: 'reggaeton', name: 'Reggaeton', bpm: 90, strum: 'D..U..D.', kick: [0, 4, 8, 12], snare: [3, 6, 11, 14], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [[0, 0, 3], [3, 0, 3], [6, 0, 2], [8, 0, 3], [11, 0, 3], [14, 0, 2]] },
  { id: 'cumbia', name: 'Cumbia', bpm: 90, strum: '.U.U.U.U', kick: [0, 8], conga: [4, 12, 14], hat: [0, 4, 6, 8, 12, 14],
    bass: [[0, 0, 7], [8, 7, 4], [12, 0, 4]] }
];
/* A chord's root as the bass plays it (E1 to D2); every chord in LM_CHORDS has a plain fifth, 7 semitones up. */
const LM_BASS_ROOT = { E: 28, F: 29, G: 31, A: 33, B: 35, C: 36, D: 38 };

let lm = null;
function lmFresh(){ return { loop: LM_SURPRISES.power[0].slice(), set: 'power', sel: 0, beat: 0, bpm: LM_BEATS[0].bpm, guitar: true, run: null }; }
function lmResetForUser(){ lmStop(); lm = null; }
function lmBody(){ return document.getElementById('lm-body'); }
function lmBarLabel(i){ return t('games.lm.barLabel', { n: i + 1, chord: lm.loop[i] }); }

function lmSetup(){
  if (!lm) lm = lmFresh();
  const body = lmBody();
  if (!body) return;
  body.addEventListener('click', lmClick);
  body.addEventListener('input', lmInput);
  lmRender();
}

function lmPill(attr, val, on, label){
  return `<button type="button" class="ts-btn${on ? ' active' : ''}" aria-pressed="${on}" data-lm-${attr}="${escAttr(val)}">${escHtml(label)}</button>`;
}
function lmRender(){
  const body = lmBody();
  if (!body || !lm) return;
  const B = LM_BEATS[lm.beat];
  const bars = lm.loop.map((name, i) =>
    `<button type="button" class="lm-bar${i === lm.sel ? ' sel' : ''}" data-lm-bar="${i}" aria-pressed="${i === lm.sel}" aria-label="${escAttr(lmBarLabel(i))}">
       <span class="lm-bar-n">${escHtml(t('games.lm.bar', { n: i + 1 }))}</span>
       <span class="lm-bar-name">${escHtml(name)}</span>
       <span class="lm-bar-dia" aria-hidden="true">${localChordSvg(name) || ''}</span>
     </button>`).join('');
  const strum = STRUM_COUNT.map((count, k) => {
    const c = B.strum[k];
    const word = c === 'D' ? t('strum.down') : c === 'U' ? t('strum.up') : t('strum.miss');
    return `<div class="strum-cell${c === '.' ? ' strum-cell--miss' : ''}" data-lm-slot="${k}">` +
      `<span class="strum-dir" role="img" aria-label="${escAttr(word)}">${c === 'D' ? '&#x2193;' : c === 'U' ? '&#x2191;' : '&middot;'}</span>` +
      `<span class="strum-count">${count}</span></div>`;
  }).join('');
  const chords = LM_CHORDS[lm.set].map(n =>
    `<button type="button" class="lm-chord${n === lm.loop[lm.sel] ? ' active' : ''}" aria-pressed="${n === lm.loop[lm.sel]}" data-lm-chord="${escAttr(n)}">${escHtml(n)}</button>`).join('');
  const group = (title, html) => `<div class="cc-group"><div class="cc-group-title">${escHtml(title)}</div>${html}</div>`;
  body.innerHTML =
    `<div class="coach-tip">${escHtml(t('games.lm.tip'))}</div>
     <div class="lm-cols">
       <div class="lm-main">
         <div class="lm-bars">${bars}</div>
         <div class="cc-group-title">${escHtml(t('games.lm.strum'))}</div>
         <div class="strum-row lm-strum" style="--strum-cols:${STRUM_SLOTS}">${strum}</div>
         <div class="lm-actions">
           <button type="button" class="coach-start" data-lm-play="1">${lmPlayLabel()}</button>
           <button type="button" class="tp-btn" data-lm-surprise="1">${escHtml(t('games.lm.surprise'))}</button>
         </div>
       </div>
       <div class="lm-side">
         ${group(t('games.lm.chordFor', { n: lm.sel + 1 }),
           `<div class="fret-levels">${lmPill('set', 'power', lm.set === 'power', t('games.lm.power'))}${lmPill('set', 'open', lm.set === 'open', t('games.lm.open'))}</div>
            <div class="lm-chords">${chords}</div>`)}
         ${group(t('games.lm.beat'), `<div class="fret-levels">${LM_BEATS.map((b, i) => lmPill('beat', String(i), i === lm.beat, b.name)).join('')}</div>`)}
         ${group(t('games.lm.speed'),
           `<div class="lm-speed"><input type="range" id="lm-bpm" min="${LM_MIN_BPM}" max="${LM_MAX_BPM}" step="1" value="${lm.bpm}" aria-label="${escAttr(t('games.lm.speed'))}"><output for="lm-bpm" id="lm-bpm-out">${lm.bpm} BPM</output></div>`)}
         ${group(t('games.lm.guitar'),
           `<div class="fret-levels">${lmPill('guitar', '1', lm.guitar, t('games.lm.guitarOn'))}${lmPill('guitar', '0', !lm.guitar, t('games.lm.guitarOff'))}</div>`)}
       </div>
     </div>`;
}
function lmPlayLabel(){ return lm.run ? '&#x25A0; ' + escHtml(t('games.common.stop')) : '&#x25B6; ' + escHtml(t('games.lm.play')); }
/* Draws again and puts the keyboard's place back on the same control. */
function lmRedraw(sel){
  lmRender();
  const el = sel && lmBody() && lmBody().querySelector(sel);
  if (el) el.focus({ preventScroll: true });
}

function lmClick(ev){
  const el = ev.target && ev.target.closest ? ev.target.closest('button') : null;
  if (!el || !lm) return;
  const d = el.dataset;
  if (d.lmPlay){
    if (lm.run) lmStop(); else lmPlay();
    el.innerHTML = lmPlayLabel();
  } else if (d.lmSurprise){
    const list = LM_SURPRISES[lm.set].filter(p => p.join() !== lm.loop.join());
    lm.loop = list[Math.floor(Math.random() * list.length)].slice();
    lm.sel = 0;
    lmRedraw('[data-lm-surprise]');
  } else if (d.lmBar){
    lm.sel = Number(d.lmBar);
    lm.set = LM_CHORDS.open.includes(lm.loop[lm.sel]) ? 'open' : 'power';
    lmRedraw(`[data-lm-bar="${lm.sel}"]`);
  } else if (d.lmChord){
    lm.loop[lm.sel] = d.lmChord;
    lm.sel = (lm.sel + 1) % LM_BARS;   // the next tap fills the next bar
    if (!lm.run) strumChord(d.lmChord);
    lmRedraw(`[data-lm-chord="${d.lmChord}"]`);
  } else if (d.lmSet){
    lm.set = d.lmSet;
    lmRedraw(`[data-lm-set="${lm.set}"]`);
  } else if (d.lmBeat){
    lm.beat = Number(d.lmBeat);
    lm.bpm = LM_BEATS[lm.beat].bpm;
    lmRedraw(`[data-lm-beat="${lm.beat}"]`);
  } else if (d.lmGuitar){
    lm.guitar = d.lmGuitar === '1';
    if (!lm.guitar && lm.run) lmDamp(lm.run, getAudioCtx().currentTime);
    lmRedraw(`[data-lm-guitar="${d.lmGuitar}"]`);
  }
}
function lmInput(ev){
  if (!lm || !ev.target || ev.target.id !== 'lm-bpm') return;
  lm.bpm = Math.max(LM_MIN_BPM, Math.min(LM_MAX_BPM, Number(ev.target.value) || LM_BEATS[lm.beat].bpm));
  const out = document.getElementById('lm-bpm-out');
  if (out) out.textContent = lm.bpm + ' BPM';
}

function lmPlay(){
  if (!lm || lm.run || window.coachMicLive) return;   // never play into a live mic
  stopAllDemoAudio();
  const ctx = getAudioCtx();
  try { ctx.resume(); } catch(e){}
  const bus = ctx.createDynamicsCompressor();          // evens out the drums and the bass; the guitar goes its own way (playNote)
  bus.connect(ctx.destination);
  const R = lm.run = { bus, step: -LM_STEPS, next: 0, timer: 0, raf: 0, wait: 0, strum: [], voices: new Set(), marks: [], lit: null };
  let go = () => {
    go = () => {};
    if (!lm || lm.run !== R) return;                   // stopped while the notes were loading
    R.next = ctx.currentTime + 0.1;
    R.timer = setInterval(() => lmTick(R), LM_TICK_MS);
    lmTick(R);
    R.raf = requestAnimationFrame(() => lmFrame(R));
  };
  const midis = lm.loop.map(chordMidis);
  if (guitarNotesReadyFor(midis)) return go();
  loadGuitarNotesFor(midis).then(() => go());
  R.wait = setTimeout(() => go(), GUITAR_NOTE_WAIT_MS);
}
function lmStop(){
  const R = lm && lm.run;
  if (!R) return;
  lm.run = null;
  clearInterval(R.timer);
  clearTimeout(R.wait);
  cancelAnimationFrame(R.raf);
  lmLight(null);
  const now = getAudioCtx().currentTime;
  lmDamp(R, now);
  R.voices.forEach(v => { try { v.stop(now); } catch(e){} });
  R.voices.clear();
  try { R.bus.disconnect(); } catch(e){}
}
/* The strum still ringing (or waiting to sound) fades out from `at`. */
function lmDamp(R, at){
  R.strum.forEach(v => { try { v.gain.gain.setTargetAtTime(0, at, LM_DAMP_TC); v.src.stop(at + LM_DAMP_TC * 8); } catch(e){} });
  R.strum = [];
}

function lmTick(R){
  if (!lm || lm.run !== R) return;
  const now = getAudioCtx().currentTime;
  if (R.next < now - 0.05) R.next = now + 0.05;        // a stall: carry on from here, never a burst of late notes
  while (R.next < now + LM_AHEAD){
    lmStep(R, R.step, R.next);
    R.step++;
    R.next += 15 / lm.bpm;
  }
}
/* One sixteenth note. Steps below 0 are the count-in bar: a click on each beat. */
function lmStep(R, step, at){
  if (step < 0){
    if (step % 4 === 0) lmTone(R, at, 1000, 1000, 0.05, 0.2, 'sine');
    return;
  }
  const B = LM_BEATS[lm.beat], s = step % LM_STEPS, bar = Math.floor(step / LM_STEPS) % LM_BARS;
  const name = lm.loop[bar], sixteenth = 15 / lm.bpm;
  if (B.kick.includes(s)) lmTone(R, at, 150, 48, 0.22, 0.8, 'sine');
  if (B.snare && B.snare.includes(s)){ lmNoise(R, at, 'bandpass', 1900, 0.15, 0.5); lmTone(R, at, 210, 150, 0.09, 0.25, 'triangle'); }
  if (B.conga && B.conga.includes(s)) lmTone(R, at, 330, 230, 0.16, 0.4, 'sine');
  if (B.hat.includes(s)) lmNoise(R, at, 'highpass', 7000, B.conga && s % 8 === 0 ? 0.14 : 0.04, 0.16);
  B.bass.forEach(([on, up, len]) => { if (on === s) lmBass(R, at, LM_BASS_ROOT[name[0]] + up, len * sixteenth * 0.9); });
  if (s % 2) return;
  const c = B.strum[s / 2];
  if (c !== '.' && lm.guitar){
    lmDamp(R, at);
    const midis = chordMidis(name), vg = chordGain(midis.length) * (c === 'D' ? STRUM_DOWN_GAIN : STRUM_UP_GAIN) * 0.7;   // 0.7: with the drums, under clipping on six-string chords
    R.strum = midis.map(m => playNote(m, vg, at));
  }
  R.marks.push({ at, bar, slot: s / 2 });
}
function lmKeep(R, src, end){
  R.voices.add(src);
  src.onended = () => R.voices.delete(src);
  src.stop(end);
}
function lmTone(R, at, from, to, dur, peak, type){
  const ctx = getAudioCtx(), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.6);
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(R.bus);
  o.start(at);
  lmKeep(R, o, at + dur);
}
let lmNoiseBuf = null;
function lmNoise(R, at, type, freq, dur, peak){
  const ctx = getAudioCtx();
  if (!lmNoiseBuf){
    lmNoiseBuf = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.3), ctx.sampleRate);
    const d = lmNoiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = lmNoiseBuf;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  n.connect(f); f.connect(g); g.connect(R.bus);
  n.start(at);
  lmKeep(R, n, at + dur);
}
/* A sawtooth through a lowpass: its upper harmonics are what a Chromebook speaker can play of a note this low. */
function lmBass(R, at, midi, dur){
  const ctx = getAudioCtx(), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
  f.type = 'lowpass';
  f.frequency.value = 520;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.42, at + 0.012);
  g.gain.setValueAtTime(0.42, at + Math.max(0.02, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.05, dur));
  o.connect(f); f.connect(g); g.connect(R.bus);
  o.start(at);
  lmKeep(R, o, at + Math.max(0.05, dur) + 0.02);
}

function lmFrame(R){
  if (!lm || lm.run !== R) return;
  if (!lmBody()){ lmStop(); return; }
  const now = getAudioCtx().currentTime;
  while (R.marks.length && R.marks[0].at <= now) R.lit = R.marks.shift();
  if (R.lit) lmLight(R.lit);
  R.raf = requestAnimationFrame(() => lmFrame(R));
}
/* Lights one bar and one strum slot (null: none). Reads the page each time: a pick while it plays draws it again. */
function lmLight(m){
  const body = lmBody();
  if (!body) return;
  body.querySelectorAll('.lm-bar').forEach((el, i) => el.classList.toggle('now', !!m && i === m.bar));
  body.querySelectorAll('.lm-strum .strum-cell').forEach((el, k) => el.classList.toggle('beat-now', !!m && k === m.slot));
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !lm || !lm.run) return;
  const inside = lmBody() && lmBody().contains(document.activeElement);
  lmStop();
  if (inside) lmRedraw('[data-lm-play]'); else lmRender();
});
