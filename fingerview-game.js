/* ══════════════════════════════════════════════════════════════════════
   fingerview-game.js — "What's Next?", the Fretboard Animator's game
   (Jonathan, 2026-12-18: "Start building a game with the fretboard
   animator"). Loaded on demand, after fingerview-ui.js, only when the view
   opens in game mode: the Games page card (gamesShow('fvnext'), coach-hub.js)
   calls fvLaunchGame() (fingerview-site-adapter.js), or the address carries
   ?fv=<card id>&fvgame=next.

   The game: a class song plays in the animator as it always does. A little
   less than a beat before each chord change (FV_GAME.askBeats) the song
   stops and the stage asks "What chord comes next?" with three names. The
   next chord's dark dots are already on the neck (the view's own rings), so
   a student can read the shape or remember the song. Any answer shows the
   right one, then the song backs up FV_GAME.runUpBeats and plays on into
   the change. A change (one chord to the next, "C to G") answered right
   FV_GAME.learn times is not asked again that round: a song has 2 to 30
   different changes but plays them 25 to 330 times (Let It Be: 8 in 127).
   The round ends once every change in the song (or the Section picked) is
   learned, or at the end of the song: "You named N of M chord changes" and
   Play again.

   What the game hides in the view (fingerview-ui.js reads fvS.game): the
   chord names in the TAB lane that are still ahead of the playhead (a "?"),
   the "Next: G" line, the Back one / Next chord buttons and the arrow keys
   (each would give the answer away). Songs: the view's own Song list, less
   the songs with fewer than FV_GAME.minChanges chord changes (a riff has
   none).

   Saves nothing: no best, no XP, no write. A save would make it a save-path
   change (save-loop.mjs, shared-chromebook-loop.mjs).

   Hooks in fingerview-ui.js (each `typeof … === 'function'`-guarded, so the
   view works without this file): fvOpen (fvGameNew, the first song),
   fvLoadSong / fvPickPart / fvPlay from the start (fvGameReset), fvFrame
   (fvGameTick, fvGameEnd), fvRender (fvGameSongs, fvGameHtml), fvPaintControls
   (fvGamePaint), fvKeydown (fvGameKey).
   ══════════════════════════════════════════════════════════════════════ */

/* askBeats: how far before a change the song stops, in beats (inside the view's one-beat rings window, so the next
   chord's dark dots are showing). runUpBeats: how far before the stop the song starts again after an answer.
   showMs: how long the right answer stays up before the song goes on. fill: names that make up the three choices
   when the song has fewer than three other chords (the class's open chords, Unit 4). */
const FV_GAME = Object.freeze({ askBeats: 0.9, runUpBeats: 1, showMs: 1100, choices: 3, minChanges: 3, passPct: 80, learn: 2,
  fill: Object.freeze(['Em', 'Am', 'C', 'G', 'D', 'E', 'A', 'Dm']) });

/* SPEEDING UP (Jonathan, 2026-12-18: "And speeding up changes"): a new song starts on the card's slowest stop
   (Slowest on the four-stop slider, Slower on the two-stop switch). A run with at least FV_GAME.passPct of its
   changes right offers "Play again faster", one stop up, until Normal. The student's own speed pick still works. */
function fvGameSlider(){ const s = fvS; return !!(s.ok.v.card.slowest || pcOneFile(s.ok.L.tr)); }
function fvGameFirstStop(){ return fvGameSlider() ? 0 : 1; }
function fvGameNextStop(){ const st = fvS.stop; return st >= 3 ? -1 : fvGameSlider() ? st + 1 : 3; }
function fvGameNew(){ return { asked: 0, right: 0, done: new Set(), hits: new Map(), q: null, over: false, learned: false, timer: 0 }; }
function fvGameReset(){
  const g = fvS && fvS.game;
  if(!g) return;
  if(g.timer) clearTimeout(g.timer);
  fvS.game = fvGameNew();
}

/* The chord changes the game asks about, in play order: chord starts that are not a carry and have something
   sounding before them (the song's first chord is not a change), inside the part playing. */
function fvGameChanges(T, from, to){
  const out = [];
  let before = false;
  T.events.forEach((e, i) => {
    if(e.kind === 'chord' && !e.carry && before && e.at >= from - 1e-6 && e.at < to - 1e-6) out.push(i);
    if(e.kind !== 'rest') before = true;
  });
  return out;
}
/* The Song list for the game: the view's own list, less songs with too few chord changes to ask about. */
function fvGameSongs(){
  return fvSongList().filter(x => {
    const ok = fvCanOpen(x.id);
    return ok && fvGameChanges(ok.T, 0, ok.T.endBars).length >= FV_GAME.minChanges;
  });
}
/* A change's name for the "learned" count: the chord before it and its own, "C>G". */
function fvGameKeyOf(T, i){
  for(let k = i - 1; k >= 0; k--) if(T.events[k].kind === 'chord') return T.events[k].name + '>' + T.events[i].name;
  return '>' + T.events[i].name;
}
function fvGameLearned(g, key){ return (g.hits.get(key) || 0) >= FV_GAME.learn; }
function fvGameAllLearned(){
  const s = fvS, g = s.game, T = s.ok.T;
  return fvGameChanges(T, fvPartFrom(), fvPartTo()).every(i => fvGameLearned(g, fvGameKeyOf(T, i)));
}
function fvGameBeat(ev){ return 1 / (ev.bpb > 0 ? ev.bpb : fvS.ok.T.bpb); }

/* Each frame while the song plays: stop for the next change not yet asked once the song is askBeats before it.
   True when it stopped (the frame loop then draws and goes no further). */
function fvGameTick(bars){
  const s = fvS, g = s && s.game;
  if(!g || g.q || !s.ok || s.recording) return false;   // a video being saved plays straight through
  const T = s.ok.T;
  for(const i of fvGameChanges(T, fvPartFrom(), fvPartTo())){
    if(g.done.has(i)) continue;
    /* Never stop before the chord just ahead of this change has sounded: the dark dots would show that chord, not the
       one asked (a change under askBeats after the one before it, e.g. Seven Nation Army, Las Mañanitas). */
    const ev = T.events[i], pv = T.events[i - 1],
      ask = Math.max(ev.at - FV_GAME.askBeats * fvGameBeat(ev), pv ? pv.at + 1e-4 : -Infinity);
    if(bars < ask) return false;
    if(bars >= ev.at || fvGameLearned(g, fvGameKeyOf(T, i))){ g.done.add(i); continue; }   // started past it, or learned: not asked
    fvGameAsk(i, ask);
    return true;
  }
  return false;
}
function fvGameAsk(i, at){
  const s = fvS, g = s.game, T = s.ok.T, ev = T.events[i];
  fvStop();
  s.pos = at;
  const right = ev.name;
  const song = [...new Set(T.events.filter(e => e.kind === 'chord' && e.name !== right).map(e => e.name))];
  const pool = fvGameShuffle(song).concat(fvGameShuffle(FV_GAME.fill.filter(n => n !== right && !song.includes(n))));
  const opts = fvGameShuffle([right].concat(pool.slice(0, FV_GAME.choices - 1)));
  g.q = { i, at, right, opts, picked: null };
  fvDraw(s.pos);
  fvPaintControls();
  const first = s.root.querySelector('.fvg-opt');
  if(first) try { first.focus({ preventScroll: true }); } catch(e){ first.focus(); }
}
function fvGameShuffle(a){
  const b = a.slice();
  for(let k = b.length - 1; k > 0; k--){ const j = Math.floor(Math.random() * (k + 1)); [b[k], b[j]] = [b[j], b[k]]; }
  return b;
}
/* An answer: count it, show the right one for showMs, then back up runUpBeats and play on into the change. */
function fvGameAnswer(name){
  const s = fvS, g = s && s.game, q = g && g.q;
  if(!q || q.picked != null) return;
  q.picked = name;
  g.asked++;
  if(name === q.right){
    g.right++;
    const key = fvGameKeyOf(s.ok.T, q.i);
    g.hits.set(key, (g.hits.get(key) || 0) + 1);
  }
  g.done.add(q.i);
  fvGamePaint();
  g.timer = setTimeout(() => {
    if(fvS !== s || s.game !== g) return;
    g.timer = 0;
    g.q = null;
    /* Every change learned: the round is over here, the song stays stopped. */
    if(fvGameAllLearned()){ g.learned = true; fvGameEnd(); return; }
    s.pos = Math.max(fvPartFrom() - fvLeadInBars(), q.at - FV_GAME.runUpBeats * fvGameBeat(s.ok.T.events[q.i]));
    if(document.hidden){ fvDraw(s.pos); fvPaintControls(); return; }   // the tab was hidden while the answer showed: stay stopped
    fvPlay();
  }, FV_GAME.showMs);
}
function fvGameEnd(){
  const g = fvS && fvS.game;
  if(!g) return;
  g.over = true;
  fvPaintControls();   // Play back on; it paints the game's boxes too (fvGamePaint)
}
/* 1, 2, 3 answer; Space and the arrows do nothing while a question is up. True when the key was the game's. */
function fvGameKey(e){
  const g = fvS && fvS.game;
  if(!g) return false;
  if(e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); return true; }
  if(!g.q) return false;
  const n = parseInt(e.key, 10);
  if(n >= 1 && n <= g.q.opts.length){ e.preventDefault(); fvGameAnswer(g.q.opts[n - 1]); return true; }
  if(e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); return true; }
  return false;
}

/* The game's two boxes: the score line in the controls column, the question over the stage. */
function fvGameHtml(){
  return `<div class="fvg-box" hidden></div>`;
}
function fvGameScoreHtml(){
  return `<p class="fvg-score" role="status" aria-live="polite"></p>`;
}
function fvGamePaint(){
  const s = fvS, g = s && s.game;
  if(!g || !s.root || !s.root.isConnected) return;
  const score = s.root.querySelector('.fvg-score');
  if(score) score.textContent = g.asked ? t('fvg.score', { right: g.right, asked: g.asked }) : '';
  const box = s.root.querySelector('.fvg-box');
  if(!box) return;
  if(g.q){
    const q = g.q;
    const head = q.picked == null ? t('fvg.ask') : q.picked === q.right ? t('fvg.right') : t('fvg.wrong', { chord: q.right });
    box.className = 'fvg-box' + (q.picked == null ? '' : q.picked === q.right ? ' fvg-good' : ' fvg-bad');
    box.innerHTML = `<p class="fvg-head" role="status">${fvEsc(head)}</p><div class="fvg-opts">`
      + q.opts.map((n, k) => {
        const cls = q.picked == null ? '' : n === q.right ? ' fvg-is-right' : n === q.picked ? ' fvg-is-wrong' : '';
        return `<button type="button" class="fvg-opt${cls}" data-fvg="${fvEsc(n)}"${q.picked != null ? ' disabled' : ''}><span class="fvg-key" aria-hidden="true">${k + 1}</span>${fvEsc(n)}</button>`;
      }).join('') + `</div>`;
    box.querySelectorAll('[data-fvg]').forEach(b => b.addEventListener('click', () => fvGameAnswer(b.dataset.fvg)));
    box.hidden = false;
  } else if(g.over){
    const pass = g.asked > 0 && g.right * 100 >= FV_GAME.passPct * g.asked, up = pass ? fvGameNextStop() : -1;
    const tail = [g.learned ? t(fvS.part == null ? 'fvg.learned' : 'fvg.learnedPart') : '', pass && up < 0 ? t('fvg.top') : ''].filter(Boolean).join(' ');
    box.className = 'fvg-box fvg-end';
    box.innerHTML = `<p class="fvg-head" role="status">${fvEsc(g.asked ? t('fvg.done', { right: g.right, asked: g.asked }) : t('fvg.over'))}${tail ? ' ' + fvEsc(tail) : ''}</p>`
      + `<div class="fvg-opts">`
      + (up >= 0 ? `<button type="button" class="fv-play fvg-faster">${fvEsc(t('fvg.faster'))}</button>` : '')
      + `<button type="button" class="${up >= 0 ? 'fv-btn' : 'fv-play'} fvg-again">${fvEsc(t('fvg.again'))}</button></div>`;
    const go = stop => { fvGameReset(); if(stop >= 0) fvSetStop(stop); fvGamePaint(); fvStartOver(); };
    box.querySelector('.fvg-again').addEventListener('click', () => go(-1));
    const faster = box.querySelector('.fvg-faster');
    if(faster) faster.addEventListener('click', () => go(up));
    box.hidden = false;
    const first = faster || box.querySelector('.fvg-again');
    try { first.focus({ preventScroll: true }); } catch(e){ first.focus(); }
  } else {
    box.hidden = true;
    box.innerHTML = '';
  }
}

/* ══ TWO-CHORD DRILL (Jonathan, 2026-12-18: "Chord change", "And speeding up changes", then "Both" on the card) ══
   The game's second mode: the student picks two chords (the class's open chords, Em to Am first) and the animator
   switches between them, one bar each, to a click, a round of FV_DRILL.roundBars bars at a time, each round
   FV_DRILL.stepBpm faster, from the start speed picked up to FV_DRILL.topBpm. The student plays along on a guitar:
   nothing listens and nothing is graded or saved. One bar of clicks counts in.

   RANDOM CHORDS (Jonathan, 2026-12-18: "build it so it just teaches chord switching independent of songs. make it so
   studnets can pick the chords or it chooses random chords. kind of like power chord switch"): the Chords picker's
   other choices (FV_DRILL.pools) let the drill pick every bar's chord from a set, never the same chord twice in a
   row, a new order each time Start is pressed (d.seq, kept while the student only looks).

   The view draws it as it draws a song: the drill builds a layout of its own (one rest bar, then a section per
   round) and runs the view's own engine on it (FV_CORE.fvTimeline), so the fingers, the rings and "Finger 1 stays
   down." are the animator's. Its clock is the site's audio clock (getAudioCtx().currentTime), not a song file: the
   clicks are the play-along card's own (pcClick, app/cards.js) and each chord is strummed through playNote(), both
   scheduled at most FV_DRILL.aheadSec ahead from the frame loop, so a stop leaves at most that much behind (and
   fvStop's killRingingPlucks() cuts the plucks). Hooks in fingerview-ui.js: fvOpen (fvDrillNew, fvDrillLoad),
   fvRender (fvDrillRender), fvPlay (fvDrillPlay), fvStop (fvDrillHalt), fvStartOver (fvDrillStartOver),
   fvPaintControls (fvDrillPaint), fvDraw (fvDrillDrawNames).

   THE FRETBOARD SWITCH and THE BUTTON TO THE CHECK (Jonathan, 2026-12-30: "Link them, add a hide switch"). "Show the
   fretboard" is on as the drill opens; off (d.hide), the stage shows the chord names only, sliding to the gold line,
   so the student plays the shapes from memory. It can be turned while the drill plays. "Check it with the mic" closes
   the view and opens Change Up on the same chords (coach-chords.js ccOpenAsked); Change Up's own button comes back
   here (fvnPractice, coach-hub.js). */
const FV_DRILL = Object.freeze({ chords: Object.freeze(['Em', 'Am', 'Dm', 'C', 'F', 'G', 'D', 'A', 'E']), first: Object.freeze(['Em', 'Am']),
  pools: Object.freeze([Object.freeze(['Em', 'Am', 'Dm', 'C']), Object.freeze(['Em', 'Am', 'Dm', 'C', 'F', 'G']), Object.freeze(['Em', 'Am', 'Dm', 'C', 'F', 'G', 'D', 'A', 'E'])]),
  startBpm: 50, stepBpm: 6, topBpm: 92, roundBars: 4, bpb: 4, aheadSec: 0.15, leadSec: 0.15 });
const FV_DRILL_STRINGS = ['e', 'B', 'G', 'D', 'A', 'E'];   // CHORD_DIAGRAMS string 1..6 -> the card's string letters

function fvDrillChords(){ return FV_DRILL.chords.filter(n => typeof CHORD_DIAGRAMS !== 'undefined' && CHORD_DIAGRAMS[n]); }
function fvDrillSpeeds(){ const out = []; for(let b = FV_DRILL.startBpm; b <= FV_DRILL.topBpm; b += FV_DRILL.stepBpm) out.push(b); return out; }
/* pool: -1 the two chords picked (a, b), else the index of the set in FV_DRILL.pools the drill picks from. */
/* `pair` (optional): the two chords Change Up's button asks for (fvnPractice, coach-hub.js). hide: THE FRETBOARD SWITCH, off as the drill opens. */
function fvDrillNew(pair){
  const names = fvDrillChords(), two = Array.isArray(pair) && pair[0] !== pair[1] && names.includes(pair[0]) && names.includes(pair[1]) ? pair : FV_DRILL.first;
  return { pool: -1, a: two[0], b: two[1], seq: null, from: 0, t0: 0, sched: 0, clicks: [], round: -1, over: false, hide: false };
}
function fvDrillPool(d){ return d.pool >= 0 ? FV_DRILL.pools[d.pool].filter(n => typeof CHORD_DIAGRAMS !== 'undefined' && CHORD_DIAGRAMS[n]) : null; }
/* Every bar's chord, rounds x roundBars of them: A B A B..., or (RANDOM CHORDS) a random one from the set, never the
   one before it. */
function fvDrillSeq(d, n){
  const pool = fvDrillPool(d), out = [];
  for(let k = 0; k < n; k++){
    if(!pool){ out.push(k % 2 ? d.b : d.a); continue; }
    const pick = pool.filter(c => c !== out[k - 1]);
    out.push(pick[Math.floor(Math.random() * pick.length)]);
  }
  return out;
}
/* A card chord note for library chord `name`: its frets as [string letter, fret], its sounding notes. */
function fvDrillNote(name){
  const cfg = CHORD_DIAGRAMS[name];
  const frets = cfg.chord.filter(r => r[1] !== 'x' && r[1] != null).map(r => [FV_DRILL_STRINGS[r[0] - 1], Number(r[1])]);
  return { note: name, frets, midi: chordMidis(name) };
}
/* The drill's layout and clock: bar 0 the count-in (a rest), then one section a round, A B A B, each at its speed.
   edges[k] is bar k's start in seconds from the count-in. */
function fvDrillLoad(){
  const s = fvS, d = s.drill, speeds = fvDrillSpeeds().slice(d.from);
  const R = FV_DRILL.roundBars, bpb = FV_DRILL.bpb;
  if(!d.seq || d.seq.length !== speeds.length * R) d.seq = fvDrillSeq(d, speeds.length * R);
  const ends = [];
  for(let k = 0; k < R; k++) ends.push((k + 1) * bpb);
  const sections = [{ s: { label: '' }, fromBar: 0, bars: 1, reps: 1, notes: [{ rest: true }], beatEnds: [bpb], bpb }];
  speeds.forEach((bpm, r) => sections.push({ s: { label: String(bpm) }, fromBar: 1 + r * R, bars: R, reps: 1,
    notes: d.seq.slice(r * R, (r + 1) * R).map(fvDrillNote), beatEnds: ends, bpb, bpm }));
  const L = { firstBar: 0, tr: { beatsPerBar: bpb }, sections };
  const T = FV_CORE.fvTimeline(L, { chords: CHORD_DIAGRAMS });
  const edges = [0];
  const barSec = bpm => bpb * 60 / bpm;
  edges.push(barSec(speeds[0]));
  speeds.forEach(bpm => { for(let k = 0; k < R; k++) edges.push(edges[edges.length - 1] + barSec(bpm)); });
  d.speeds = speeds;
  d.edges = edges;
  s.ok = { a: null, v: { card: {} }, L, T };
  s.win = { edges, bar: barSec(speeds[0]) };
  s.root.dataset.rate = '1';
  s.root.dataset.slow = '';
  s.pos = 0;
  s.ended = false;
  s.neck = null;
  d.round = -1;
  d.over = false;
}
/* Bars at `sec` seconds from the count-in, along the edges. */
function fvDrillBarsAt(sec){
  const e = fvS.drill.edges;
  if(sec <= 0) return 0;
  let k = 0;
  while(k + 1 < e.length && e[k + 1] <= sec) k++;
  if(k + 1 >= e.length) return k;
  return k + (sec - e[k]) / (e[k + 1] - e[k]);
}
function fvDrillRoundAt(bars){ return bars < 1 ? -1 : Math.min(fvS.drill.speeds.length - 1, Math.floor((bars - 1) / FV_DRILL.roundBars)); }

function fvDrillPlay(){
  const s = fvS, d = s && s.drill;
  if(!d || s.playing) return;
  if(window.coachMicLive) return;
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();   // the one-sound rule; it calls fvStop() too
  if(fvS !== s) return;
  if(d.over) d.seq = null;   // RANDOM CHORDS: a new order for a new run (kept while the student only looked)
  fvDrillLoad();
  const ctx = getAudioCtx();
  if(ctx.state === 'suspended') ctx.resume();
  d.t0 = ctx.currentTime + FV_DRILL.leadSec;
  d.sched = 0;          // the next beat (from the count-in's first) not yet scheduled
  d.strummed = -1;      // the last chord event strummed
  d.clicks = [];
  s.playing = true;
  fvBuildNeck(() => { if(fvS === s) fvDraw(s.pos); });
  s.raf = requestAnimationFrame(fvDrillFrame);
  fvPaintControls();
}
function fvDrillStartOver(){ if(!fvS || !fvS.drill) return; fvStop(); fvS.drill.seq = null; fvDrillPlay(); }
/* fvStop's hook: the clicks already scheduled are cut. */
function fvDrillHalt(){
  const d = fvS && fvS.drill;
  if(!d) return;
  d.clicks.forEach(o => { try { o.stop(); } catch(e){ /* done */ } });
  d.clicks = [];
}
function fvDrillFrame(){
  const s = fvS, d = s && s.drill;
  if(!d) return;
  s.raf = 0;
  if(!s.playing) return;
  const ctx = getAudioCtx(), now = ctx.currentTime - d.t0;
  /* Schedule what falls in the next aheadSec: every beat's click, each chord start's strum. */
  const e = d.edges, bpb = FV_DRILL.bpb, beats = (e.length - 1) * bpb;
  while(d.sched < beats){
    const bar = Math.floor(d.sched / bpb), at = e[bar] + (d.sched % bpb) / bpb * (e[bar + 1] - e[bar]);
    if(at > now + FV_DRILL.aheadSec) break;
    if(at >= now - 0.05) d.clicks.push(pcClick(d.t0 + at, bar === 0));
    d.sched++;
  }
  const T = s.ok.T;
  for(let i = Math.max(0, d.strummed + 1); i < T.events.length; i++){
    const ev = T.events[i];
    const at = e[Math.floor(ev.at)];
    if(at > now + FV_DRILL.aheadSec) break;
    d.strummed = i;
    if(ev.kind !== 'chord' || at < now - 0.05) continue;
    const midis = ev.midi.slice().sort((x, y) => x - y), g = chordGain(midis.length, true);
    midis.forEach((m, k) => playNote(m, g, d.t0 + at + k * FV_STRUM_SEC));
  }
  d.clicks = d.clicks.filter(Boolean).slice(-16);
  const bars = fvDrillBarsAt(now);
  s.pos = Math.max(0, bars);
  const k = Math.min(e.length - 2, Math.max(0, Math.floor(bars)));
  s.win.bar = e[k + 1] - e[k];
  const r = fvDrillRoundAt(bars);
  if(r !== d.round){ d.round = r; fvDrillPaint(); }
  if(bars >= e.length - 1){
    fvStop();
    s.pos = e.length - 1;
    s.ended = true;
    d.over = true;
    fvDraw(s.pos);
    fvPaintControls();
    return;
  }
  fvDraw(s.pos);
  s.raf = requestAnimationFrame(fvDrillFrame);
}

/* The drill's page: the view's own head, stage and Play / Start over, with the two chord pickers and the start speed
   in place of the song's controls. */
function fvDrillRender(){
  const s = fvS, d = s.drill;
  const close = `<button type="button" class="fv-close" data-act="close">${fvEsc(t('gate.closeAria'))}</button>`;
  const names = fvDrillChords();
  const pick = (k, cur) => `<label class="fv-pick"><span class="fv-lab">${fvEsc(t(k === 'a' ? 'fvd.first' : 'fvd.second'))}</span><select class="fv-select" data-drill="${k}">`
    + names.map(n => `<option value="${fvEsc(n)}"${n === cur ? ' selected' : ''}>${fvEsc(n)}</option>`).join('') + `</select></label>`;
  const poolPick = `<label class="fv-pick"><span class="fv-lab">${fvEsc(t('fvd.chords'))}</span><select class="fv-select" data-drill="pool">`
    + `<option value="-1"${d.pool < 0 ? ' selected' : ''}>${fvEsc(t('fvd.pickTwo'))}</option>`
    + FV_DRILL.pools.map((p, i) => `<option value="${i}"${i === d.pool ? ' selected' : ''}>${fvEsc(t('fvd.random', { chords: p.join(' ') }))}</option>`).join('') + `</select></label>`;
  const speeds = fvDrillSpeeds();
  const speedPick = `<label class="fv-pick"><span class="fv-lab">${fvEsc(t('fvd.startAt'))}</span><select class="fv-select" data-drill="from">`
    + speeds.map((b, i) => `<option value="${i}"${i === d.from ? ' selected' : ''}>${fvEsc(t('fvd.bpm', { bpm: b }))}</option>`).join('') + `</select></label>`;
  s.root.innerHTML = `<div class="fv-box">`
    + `<div class="fv-head"><h2 id="fv-title" class="fv-title">${fvEsc(t('fvd.title'))}</h2>${poolPick}${d.pool < 0 ? pick('a', d.a) + pick('b', d.b) : ''}${speedPick}${close}</div>`
    + `<div class="fv-main">`
    +   `<div class="fv-stagecol"><canvas class="fv-stage" width="${FV_STAGE.W}" height="${FV_STAGE.H}" role="img" aria-label="${fvEsc(t('fv.stageName'))}"></canvas>`
    +   `<p class="fv-now" aria-live="off"></p></div>`
    +   `<div class="fv-ctrls">`
    +     `<p class="fv-dir">${fvEsc(t(d.pool < 0 ? 'fvd.directions' : 'fvd.directionsRandom', { bars: FV_DRILL.roundBars, step: FV_DRILL.stepBpm, top: FV_DRILL.topBpm }))}</p>`
    +     `<div class="fv-row"><button type="button" class="fv-play" data-act="play"></button><button type="button" class="fv-btn" data-act="over">${fvEsc(t('rep.startOver'))}</button></div>`
    +     `<p class="fvg-score fvd-round" role="status" aria-live="polite"></p>`
    +     `<div class="fvd-check"><button type="button" class="fv-btn fvd-tocheck">${fvEsc(t('fvd.check'))}</button><p class="fvd-need">${fvEsc(t('games.hub.needsQuiet'))}</p></div>`
    +     `<button type="button" class="cc-show-sw fvd-neck" role="switch" aria-checked="${!d.hide}"><span class="cc-show-track" aria-hidden="true"><span class="cc-show-knob"></span></span>${fvEsc(t('fvd.showNeck'))}</button>`
    +     `<ul class="fv-legend"${d.hide ? ' hidden' : ''}><li>${fvEsc(t('fv.legend.fingers'))}</li><li>${fvEsc(t('fv.legend.rings'))}</li></ul>`
    +   `</div>`
    + `</div></div>`;
  s.canvas = s.root.querySelector('.fv-stage');
  s.g = s.canvas.getContext('2d');
  s.paint = null;
  fvWire();
  s.root.querySelectorAll('[data-drill]').forEach(sel => sel.addEventListener('change', e => fvDrillPick(e.currentTarget.dataset.drill, e.currentTarget.value)));
  s.root.querySelector('.fvd-neck').addEventListener('click', fvDrillShowNeck);
  s.root.querySelector('.fvd-tocheck').addEventListener('click', fvDrillCheck);
  fvBuildNeck(() => { if(fvS === s) fvDraw(s.pos); });
  fvDraw(s.pos);
  fvPaintControls();
  if(typeof openOverlay === 'function' && !s.overlayOpen){ openOverlay(s.root, s.root.querySelector('.fv-play')); s.overlayOpen = true; }
}
/* A chord or the start speed picked: stop, the drill rebuilt and redrawn at its count-in. The two chords stay
   different: picking the other one's chord swaps them. */
function fvDrillPick(which, v){
  const s = fvS, d = s && s.drill;
  if(!d) return;
  fvStop();
  d.seq = null;
  if(which === 'from'){ const n = parseInt(v, 10); if(n >= 0 && n < fvDrillSpeeds().length) d.from = n; }
  else if(which === 'pool'){ const n = parseInt(v, 10); d.pool = n >= 0 && n < FV_DRILL.pools.length ? n : -1; }
  else if(fvDrillChords().includes(v)){
    const other = which === 'a' ? 'b' : 'a';
    if(d[other] === v) d[other] = d[which];
    d[which] = v;
  }
  fvDrillLoad();
  fvDrillRender();
  // The redraw replaced the list just used: focus goes back to it, or Space, Tab and Escape stop reaching the view.
  const again = s.root.querySelector(`[data-drill="${which}"]`);
  if(again) again.focus();
}
/* The switch: the picture changes at once, playing or not; the drill keeps its place. */
function fvDrillShowNeck(){
  const s = fvS, d = s && s.drill;
  if(!d) return;
  d.hide = !d.hide;
  s.root.querySelector('.fvd-neck').setAttribute('aria-checked', String(!d.hide));
  s.root.querySelector('.fv-legend').hidden = d.hide;
  fvDraw(s.pos);
}
/* Close the view and open Change Up on these chords, its charts hidden if the fretboard is. */
function fvDrillCheck(){
  const d = fvS && fvS.drill;
  if(!d || typeof ccOpenAsked !== 'function') return;
  const pair = [d.a, d.b], pool = d.pool >= 0 ? FV_DRILL.pools[d.pool].slice() : null, hide = d.hide;
  fvClose();
  ccOpenAsked(pair, pool, hide);
}
/* The stage with the fretboard hidden: the chord names slide right to left to the gold line as they do over the TAB; the
   chord to play now is large in the middle, the next one under it (in the count-in, only the first chord to come). */
const FV_NAMES = Object.freeze({ laneY: 110, lineTop: 62, lineBot: 158, nowY: 420, nextY: 560 });
function fvDrillDrawNames(bars){
  const s = fvS, g = s.g, T = s.ok.T, N = FV_NAMES;
  const laneAhead = FV_LANE_BEATS / T.bpb, headX = FV_LANE.left + (FV_LANE.right - FV_LANE.left) * FV_LANE.headAt;
  const pxPerBar = (FV_LANE.right - headX) / laneAhead;
  const st = FV_CORE.fvStateAt(T, bars, { travel: false, travelBars: 0, trailBars: 0, laneAhead, laneBehind: (headX - FV_LANE.left) / pxPerBar, nextBeats: FV_NEXT_BEATS, secPerBeat: fvSecPerBarAt(bars) / T.bpb });
  const cur = st.cur >= 0 && T.events[st.cur].kind === 'chord' ? T.events[st.cur] : null;
  const to = T.events.find(e => e.kind === 'chord' && e.at > bars + 1e-9 && e !== cur);
  s.last = st;
  const drawn = { bars, headX, hidden: true, lane: [], rings: [], frets: [], names: [], chord: null, label: null };
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.drawImage(fvPaint().ground, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = fvFont(44, 800);
  st.lane.filter(n => n.kind === 'chord').forEach(n => {
    const x = headX + n.dx * pxPerBar, on = n.i === st.cur;
    g.globalAlpha = Math.max(0, Math.min(1, (x - FV_LANE.left + 10) / 90, (FV_LANE.right + 10 - x) / 90)) * (n.passed && !on ? 0.35 : 1);
    g.fillStyle = on ? FV_STAGE.dot : FV_STAGE.text;
    g.fillText(n.name, x, N.laneY);
    drawn.names.push({ i: n.i, x, name: n.name, on });
  });
  g.globalAlpha = 1;
  g.strokeStyle = FV_STAGE.dot; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(headX, N.lineTop); g.lineTo(headX, N.lineBot); g.stroke();
  const next = to ? t('fv.next', { chord: to.name }) : '';
  if(cur){ g.font = fvFont(230, 800); g.fillStyle = FV_STAGE.dot; g.fillText(cur.name, FV_STAGE.W / 2, N.nowY); }
  if(next){ g.font = fvFont(cur ? 52 : 84, 700); g.fillStyle = cur ? FV_STAGE.text2 : FV_STAGE.text; g.fillText(next, FV_STAGE.W / 2, cur ? N.nextY : N.nowY); }
  g.restore();
  drawn.label = { name: cur ? cur.name : '', next };
  s.drawn = drawn;
  const now = s.root.querySelector('.fv-now');
  if(now){ const txt = fvNowText(st); if(now.textContent !== txt) now.textContent = txt; now.classList.add('fv-now-sr'); }
}
function fvDrillPaint(){
  const s = fvS, d = s && s.drill;
  if(!d || !s.root.isConnected) return;
  const play = s.root.querySelector('.fv-play');
  if(play){
    play.innerHTML = (s.playing ? '' : '&#x25B6; ') + fvEsc(t(s.playing ? 'qs.pause' : 'fvd.start'));
    play.classList.toggle('playing', s.playing);
  }
  s.root.querySelector('.fv-ctrls').classList.toggle('fvd-over', d.over && !s.playing);   // every round played: the check is the next step, so its button takes Start's colour
  const line = s.root.querySelector('.fvd-round');
  if(!line) return;
  const n = d.speeds ? d.speeds.length : 0;
  if(d.over) line.textContent = t('fvd.done', { bpm: d.speeds[n - 1] });
  else if(s.playing && d.round < 0) line.textContent = t('fvd.countIn');
  else if(s.playing) line.textContent = t('fvd.round', { n: d.round + 1, of: n, bpm: d.speeds[d.round] });
  else line.textContent = '';
}
