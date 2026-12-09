/* ══ MEMORY FADE — a play-along whose chord names leave, time by time (Jonathan, 2026-11-26; was ca-56, deleted 2026-12-01: ca-54 fades as it climbs, below) ══════════════
   A practice card with `card.fade` ({ passes: N }, 2 to 8, default FADE_PASSES) on a chord grid or a lyric sheet (THE LYRIC SHEET, below). Play plays the card's
   sections with the record on a loop (the card's own lap: THE SPARE in app/cards.js, ONE time through = every
   section in order, all their reps; the card draws no section buttons); after each time through more chord names are hidden, until the last time through shows
   none, and after the last the song stops by itself. Nothing here plays, times or loops anything: the player does,
   and this part only says which names show.
     WHICH NAMES     the chord CHANGES of the card, in drawing order (a chord still ringing at a row start shares its
                     change's data-seq, so it shows and hides with it): on time p of N (1-based) change i shows when
                     p < N and i is a multiple of 2^(p-1). Four times through the verse (D5 C5 G5 D5): all four, then
                     D5 and G5, then D5, then none.
     A HIDDEN NAME   keeps its box (the same size, no jump): the name button gets .fade-hid (styles.css: blank, a
                     faint box), aria-hidden and no tab stop; the frets of that chord (the .tab-fret in each .tab-cell
                     carrying its data-seq) are blanked too, or the shape would give the name away. The cells, the
                     cursor (.beat-now on the data-beat cells) and the count row are never touched.
     SHOW IT         brings every name back for the rest of this time through (no penalty, nothing saved); the next
                     time through hides again. Off while nothing is hidden (time 1).
     THE COUNTER     "Time 2 of 4" in the bar under the player (.fade-bar); after the last time through it says the
                     student played it from memory. Play then starts again at time 1; Play after a Stop goes on at
                     the time the student was on.
   The state is the bar's data-pass / data-show / data-done: a redraw, or closing the card (pcLoopReset ->
   fadeReset), starts at time 1. Nothing is stored (no progress write, no localStorage). The player calls in through
   four hooks, each guarded with typeof: pcStart -> fadeStarted (the loop on, or the last time through stopping at
   the end), pcLoopLapDone -> fadeLapDone (app/cards-loop.js), pcFrame's end -> fadeSongEnd, pcLoopReset -> fadeReset.
   Nothing is started here, so nothing has to be stopped. checks.mjs 1fm; tools/playalong-loop.mjs walks it (R18). */
const FADE_PASSES = 4;
// The card's number of times through, or 0 (not a fade card).
function fadePassesOf(c){
  const f = c && c.fade;
  if(!f) return 0;
  const n = f.passes === undefined ? FADE_PASSES : f.passes;
  return Number.isInteger(n) && n >= 2 && n <= 8 ? n : 0;
}
// Change i (0-based) shows on time p of n.
function fadeKept(i, p, n){ return p < n && i % Math.pow(2, p - 1) === 0; }
/* FADE AS YOU CLIMB (ca-54, the speed ladder).
   A card with `card.fadeClimb: true` (and NOT card.fade) gets the same bar, the same names hidden by the same rule, but
   the time through is the LADDER'S STEP, not a lap: step i of 4 (90, 100, 112, 125 on ca-54) is time i + 1, so every
   name shows at 90, half at 100, about a quarter at 112 and none at 125. Practice again plays the same step, so the
   same names. The bar has data-climb="1": fadeStarted / fadeLapDone / fadeSongEnd leave it alone (the ladder loops,
   stops and asks; this only says which names show), and pcLadderPaint (app/cards-loop.js) sets data-pass from the
   speed control on every speed change (fadeClimbTo). Show it works as on ca-56; the counter is one fixed line. */
function fadeClimbOf(c){ return !!(c && c.fadeClimb === true && !c.fade); }
function fadeClimbTo(root, stop){
  const bar = fadeBar(root);
  if(!bar || bar.dataset.climb !== '1') return;
  const p = String(Math.max(1, Math.min(parseInt(bar.dataset.passes, 10) || FADE_PASSES, stop + 1)));
  if(bar.dataset.pass !== p){ bar.dataset.pass = p; bar.dataset.show = ''; }
  fadeApply(root);
}
/* The bar under the player: the counter and Show it. '' on any other card. */
function fadeBarHtml(a, preview, L){
  const climb = fadeClimbOf(a && a.card);
  const n = climb ? 4 : fadePassesOf(a && a.card);
  if(!n) return '';
  /* A speed ladder opens on the stop its student left it on (THE LADDER REMEMBERS, app/cards.js; L.ladderStop): the bar
     starts on that step's time through, and the sheet's first draw (pcSheetDraw -> fadeApply) hides those names. */
  const pass = climb && L && L.ladderStop > 0 ? Math.min(n, L.ladderStop + 1) : 1;
  return `<div class="fade-bar" data-pass="${pass}" data-passes="${n}" data-show="" data-done=""${climb ? ' data-climb="1"' : ''}>`
    + `<span class="fade-pass" aria-live="polite">${escHtml(climb ? t('fade.climb') : t('fade.pass', {n: 1, total: n}))}</span>`
    + `<button type="button" class="fade-show" aria-pressed="false" title="${escAttr(t('fade.showTitle'))}" disabled onclick="fadeShowIt(this)">${escHtml(t('fade.show'))}</button>`
    + `</div>`;
}
function fadeBar(root){ return root ? root.querySelector('.fade-bar') : null; }
/* Every copy of card `id` on the page drawn again from its bar (a ladder drawn above its first step, THE LADDER REMEMBERS
   in app/cards.js, queued by caCardBodyHtml once its HTML is in the page; a view swap draws it again too). */
function fadeApplyCard(id){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  document.querySelectorAll('.pc').forEach(root => { if(root.dataset.id === id) fadeApply(root); });
}
// The directions line's own key and count (caCardBodyHtml reads it before any other).
function fadeDirections(a){ const n = fadePassesOf(a && a.card); return n ? t('ca.fadeDirections', {n}) : ''; }
/* Draw the bar's state onto the chart: which names and frets are blank, the counter, Show it. */
function fadeApply(root){
  const bar = fadeBar(root);
  if(!bar) return;
  const n = parseInt(bar.dataset.passes, 10) || FADE_PASSES;
  const p = Math.max(1, Math.min(n, parseInt(bar.dataset.pass, 10) || 1));
  const show = bar.dataset.show === '1', done = bar.dataset.done === '1';
  const order = [];
  root.querySelectorAll('.pc-tab .tab-chord-btn').forEach(b => { const s = b.dataset.seq; if(!order.includes(s)) order.push(s); });
  const sheet = fadeSheetApply(root, p, n, show);   // THE LYRIC SHEET: its names, by the same change numbers
  order.forEach((s, i) => {
    const hide = !show && !fadeKept(i, p, n);
    root.querySelectorAll(`.pc-tab .tab-chord-btn[data-seq="${s}"]`).forEach(b => {
      b.classList.toggle('fade-hid', hide);
      if(hide){ b.setAttribute('aria-hidden', 'true'); b.setAttribute('tabindex', '-1'); } else { b.removeAttribute('aria-hidden'); b.removeAttribute('tabindex'); }
    });
    root.querySelectorAll(`.pc-tab .tab-cell[data-seq="${s}"] .tab-fret`).forEach(f => f.classList.toggle('fade-hid', hide));
  });
  const txt = bar.querySelector('.fade-pass');
  if(txt) txt.textContent = bar.dataset.climb === '1' ? t('fade.climb') : done ? t('fade.done') : t('fade.pass', {n: p, total: n});
  bar.classList.toggle('fade-done', done);
  const btn = bar.querySelector('.fade-show');
  if(btn){
    btn.setAttribute('aria-pressed', show ? 'true' : 'false');
    btn.disabled = !(order.length ? order : sheet).some((s, i) => !fadeKept(i, p, n));   // nothing hidden on this time through: nothing to show
  }
}
/* THE LYRIC SHEET (it reads ca-54's verse-and-chorus sheet). The sheet names every chord change of every lap (14
   names on that sheet); each name takes the number of its change in the card's chord grid (fadeSheetGroups: the
   section's own changes, counted the way the grid draws them, so lap 2 of the verse hides what lap 1 hides), and the
   rule above hides it. A hidden name is its .pc-sheet-hit button (pcSheetDraw: one per name, over it) drawn as a
   blank paper box (styles.css .pc-sheet-hit.fade-hid); the dot, the pill and "This bar" are never touched. The
   buttons come after pdf.js draws, so pcSheetDraw calls fadeApply once they are there. Returns the change numbers
   (an array as long as the grid's changes), or [] with no sheet drawn. */
function fadeSheetGroups(L, map){
  const off = [], local = [];
  let total = 0;
  L.sections.forEach((S, si) => {
    let prev = null, c = -1;
    local[si] = S.notes.map(nt => { if(!nt.rest && nt.note !== prev){ c++; prev = nt.note; } return Math.max(0, c); });
    off[si] = total; total += c + 1;
  });
  const group = [];
  L.sections.forEach((S, si) => (map.tok[si] || []).forEach(row => row.forEach((ti, ni) => {
    if(ti >= 0 && group[ti] === undefined && !S.notes[ni].rest) group[ti] = off[si] + local[si][ni];
  })));
  return { group, total };
}
function fadeSheetApply(root, p, n, show){
  const paper = root.querySelector('.pc-sheet-paper'), sh = paper && paper._sheet;
  if(!sh || !sh.ok || !sh.map || !sh.map.tok) return [];
  const a = typeof pcActivity === 'function' ? pcActivity(root) : null, L = a && pcLayout(a);
  if(!L) return [];
  const { group, total } = fadeSheetGroups(L, sh.map);
  paper.querySelectorAll('.pc-sheet-hit').forEach(b => {
    const g = group[Number(b.dataset.tok)];
    const hide = g !== undefined && !show && !fadeKept(g, p, n);
    b.classList.toggle('fade-hid', hide);
    if(hide){ b.setAttribute('aria-hidden', 'true'); b.setAttribute('tabindex', '-1'); } else { b.removeAttribute('aria-hidden'); b.removeAttribute('tabindex'); }   // its label names the chord
    if(g !== undefined) b.dataset.fade = String(g);
  });
  return Array.from({ length: total }, (x, i) => i);
}
/* pcStart, right after the player's state is made: the loop is on, or, on the last time through, off so the song
   stops at the end of the card (the whole-song stop in pcFrame). After a finished run Play starts at time 1. */
function fadeStarted(st){
  const bar = fadeBar(st && st.root);
  if(!bar || bar.dataset.climb === '1') return;   // FADE AS YOU CLIMB: the ladder's step sets the names, not the lap
  if(bar.dataset.done === '1'){ bar.dataset.pass = '1'; bar.dataset.done = ''; bar.dataset.show = ''; }
  const n = parseInt(bar.dataset.passes, 10) || FADE_PASSES, p = parseInt(bar.dataset.pass, 10) || 1;
  st.loopTo = st.L.sections.length - 1;   // one time through is every section of the card, in order
  if(p < n){ st.loopSi = st.loopFrom; st.wholeSong = false; }
  else { st.loopSi = -1; st.wholeSong = true; }
  fadeApply(st.root);
}
/* pcLoopLapDone: one time through is over. The next time hides more; the last one stops at its end. */
function fadeLapDone(st){
  const bar = fadeBar(st && st.root);
  if(!bar || bar.dataset.climb === '1') return;   // FADE AS YOU CLIMB: the ladder's step sets the names, not the lap
  const n = parseInt(bar.dataset.passes, 10) || FADE_PASSES;
  const p = Math.min(n, (parseInt(bar.dataset.pass, 10) || 1) + 1);
  bar.dataset.pass = String(p);
  bar.dataset.show = '';
  if(p >= n){
    st.loopSi = -1; st.wholeSong = true;   // this time through is the last: no spare, the song stops at the end
    pcStatus(st.root, escHtml(t('ca.cardPlayingFrom', {section: tf(st.L.sections[st.loopFrom].s, 'label')})));
  }
  fadeApply(st.root);
}
/* pcFrame, at the end of the last time through (after pcStop): say it is done. true = handled. */
function fadeSongEnd(st){
  const bar = fadeBar(st && st.root);
  if(!bar || bar.dataset.climb === '1') return false;
  bar.dataset.done = '1';
  bar.dataset.show = '';
  fadeApply(st.root);
  return true;
}
// Show it: every name back until the next time through; a second press hides them again.
function fadeShowIt(btn){
  const root = btn.closest('.pc'), bar = fadeBar(root);
  if(!bar) return;
  bar.dataset.show = bar.dataset.show === '1' ? '' : '1';
  fadeApply(root);
}
/* Practice again on the ladder (pcLadderGo, app/cards-loop.js): the same step plays once more, so Show it ends, as its
   tooltip says ("until the next time through"; Jonathan, 2026-12-05). */
function fadeClimbAgain(root){
  const bar = fadeBar(root);
  if(!bar || bar.dataset.climb !== '1' || bar.dataset.show !== '1') return;
  bar.dataset.show = '';
  fadeApply(root);
}
// pcLoopReset (a card closing): back to time 1.
function fadeReset(root){
  const bar = fadeBar(root);
  if(!bar) return;
  bar.dataset.pass = '1'; bar.dataset.show = ''; bar.dataset.done = '';
  fadeApply(root);
}
