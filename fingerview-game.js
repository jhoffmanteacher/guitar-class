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
    const ev = T.events[i], ask = ev.at - FV_GAME.askBeats * fvGameBeat(ev);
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
    const tail = [g.learned ? t('fvg.learned') : '', pass && up < 0 ? t('fvg.top') : ''].filter(Boolean).join(' ');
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
