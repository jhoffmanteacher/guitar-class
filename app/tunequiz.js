/* ══ THE TUNING QUIZ — four questions, then six strings to tune on a drawn guitar (step.drill, type 'tunequiz'; ca-92) ══
   The end of "Tuning, Part 1". A new student passes it before a real guitar: Part 2 (ca-101, `needsPass: 'ca-92'`)
   stays locked until then (Jonathan, 2026-12-22). No mic and no guitar needed.

   THE QUESTIONS: one of each kind in TQ_KINDS, in a new order each time. Each shows a tuner and the string being tuned,
   and asks what to do. A miss says why and puts a NEW question of the same kind at the end, so the part ends only with
   four right.
     needle  the right letter, needle off center                    tighten or loosen
     low     the letter just before the string's own                tighten
     high    the letter just after it                               loosen
     far     a letter 3 letters away, the farthest there is         stop and ask (Module 1's rule: strings break)
   THE CIRCLE is A to G, A at the top, no sharps (Jonathan, 2026-12-22), so the questions show plain letters and are
   either next door or 3 letters away: the Tuning Simulator and Module 1 say more than 1 letter away is stop and ask.
   The tuner over the guitar still shows a sharp when a string is on one, as the real Tuner does.

   THE GUITAR: tuning-guitar.js (built from tools/tuning-guitar/), 794 KB, loaded when the quiz starts and never before.
   It draws the guitar in 3D, or flat where 3D runs slowly, and sounds the strings. This file owns the numbers: st.g.c[i]
   is how far string i is from its own note, in cents (100 = one note). Three strings start under half a note off, three
   start about 1 note off, never more than 1 letter (past that is "stop and ask"). "Check my guitar" passes when all six are within TQ_OK. A string more than TQ_SNAP too
   high breaks: a new guitar, the questions stay done.

   WHAT IS SAVED: only the pass, `<activity id>:pass` in caSteps (tuneQuizPassed, app/activities.js), with the step's tick
   and the card's own Mark complete. A quiz in progress is on screen only. In the console's preview nothing is saved. */
const TQ_KINDS = ['needle', 'low', 'high', 'far'];
const TQ_NOTES = ['E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C', 'C#', 'D', 'D#'];   // what the tuner can show, going up
const TQ_CIRCLE = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];                               // the circle beside it, clockwise from the top
const TQ_STRINGS = ['E', 'A', 'D', 'G', 'B', 'E'];                                   // low E first
const TQ_STARTS = [25, 35, 45, 90, 110, 145];                                        // how far off the strings start, in cents
const TQ_OK = 5;             // cents: in tune
const TQ_SNAP = 250;         // cents too high: the string breaks
const TQ_LOW = -500;         // cents: as loose as a string goes
const TQ_STEP = 2;           // cents a tick while Tighten or Loosen is held
const TQ_TICK_MS = 45;
const TQ_RING_MS = 3500;     // how long the tuner goes on reading a plucked string
const tuneQuizzes = {};

function tqBox(key){ return document.getElementById('tqz-' + key); }
/* Pure: a question of one kind. `rnd` returns [0, 1). */
function tqQuestion(kind, rnd){
  const r = typeof rnd === 'function' ? rnd : Math.random;
  const any = n => Math.min(n - 1, Math.floor(r() * n));
  const s = any(6), own = TQ_CIRCLE.indexOf(TQ_STRINGS[s]);
  if(kind === 'needle'){
    const sharp = any(2) === 1;
    return { kind, s, shows: TQ_STRINGS[s], pos: sharp ? 78 : 22, up: sharp, answer: sharp ? 1 : 0 };
  }
  const up = kind === 'far' ? any(2) === 1 : kind === 'high';
  return { kind, s, shows: TQ_CIRCLE[(own + (up ? 1 : -1) * (kind === 'far' ? 3 : 1) + 7) % 7], pos: 50, up, answer: kind === 'far' ? 3 : up ? 1 : 0 };
}
function tqShuffle(list, r){
  const a = list.slice();
  for(let i = a.length - 1; i > 0; i--){ const j = Math.min(i, Math.floor(r() * (i + 1))); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* Pure: the guitar a student gets, every string out of tune. */
function tqGuitar(rnd){
  const r = typeof rnd === 'function' ? rnd : Math.random;
  return { c: tqShuffle(TQ_STARTS, r).map(x => (x + Math.floor(r() * 9) - 4) * (r() < .5 ? -1 : 1)), s: 0, on: false, broke: false, msg: null };
}
/* Pure: what a tuner shows for one string: the nearest letter, and how far off that letter it is. */
function tqRead(g){
  const n = Math.round(g.c[g.s] / 100);
  return { note: TQ_NOTES[((TQ_NOTES.indexOf(TQ_STRINGS[g.s]) + n) % 12 + 12) % 12], cents: g.c[g.s] - n * 100 };
}
/* Pure: the strings that are not in tune. */
function tqOff(g){ return g.c.map((c, i) => Math.abs(c) > TQ_OK ? i : -1).filter(i => i >= 0); }
function tqNew(key, drill){ return { key, drill, phase: 'setup', q: [], i: 0, right: 0, pick: null, g: null, guitar: null, host: null, failed: false, hold: 0, quiet: 0, ending: 0 }; }
function tqName(i){ return t('tq.string' + i); }

function renderTuneQuiz(drill, key){
  if(!tuneQuizzes[key]) tuneQuizzes[key] = tqNew(key, drill);
  const st = tuneQuizzes[key];
  tqRelease(st);
  if(st.guitar) st.guitar.setText(tqGuitarText());                       // a language switch redraws the card
  if(st.phase === 'tune') setTimeout(() => tqAttach(key), 0);            // the box is on the page only after this returns
  return `<div class="sdr tqz" id="tqz-${escAttr(key)}" onclick="tqClick(event)" onpointerdown="tqDown(event)" onkeydown="tqKey(event)">${tqScreenHtml(st)}</div>`;
}
function tqRepaint(key){
  const box = tqBox(key), st = tuneQuizzes[key];
  if(!box || !st) return;
  if(st.host) tqPark().append(st.host);                                  // the guitar is moved, never redrawn from nothing
  box.innerHTML = tqScreenHtml(st);
  if(st.phase === 'tune') tqAttach(key);
}
/* The needle's side in words, for a screen reader: the picture alone says it otherwise. */
function tqNeedleSay(pos){ return t(pos < 50 ? 'tq.needleLeft' : pos > 50 ? 'tq.needleRight' : 'tq.needleMid'); }
function tqLcdHtml(note, pos, mode){
  return `<div class="tqz-tuner"><div class="tqz-lcd" data-mode="${mode}"><div class="tqz-letter notranslate" translate="no">${escHtml(note)}</div>`
    + `<div class="tqz-meter" role="img" aria-label="${mode === 'off' ? '' : escAttr(tqNeedleSay(pos))}"><b></b><i style="left:${pos}%"></i></div>`
    + `<div class="tqz-ends"><span>${escHtml(t('tq.flat'))}</span><span>${escHtml(t('tq.mid'))}</span><span>${escHtml(t('tq.sharp'))}</span></div></div></div>`;
}
function tqRingHtml(){
  return `<svg class="tqz-ring notranslate" translate="no" viewBox="0 0 224 224" role="img" aria-label="${escAttr(t('tq.circle', { notes: TQ_CIRCLE.join(' ') }))}">`
    + TQ_CIRCLE.map((w, i) => {
      const a = i * Math.PI * 2 / 7, x = (112 + 88 * Math.sin(a)).toFixed(1), y = (112 - 88 * Math.cos(a)).toFixed(1);
      return `<g${TQ_STRINGS.includes(w) ? ' class="is-string"' : ''}><circle cx="${x}" cy="${y}" r="22"/><text x="${x}" y="${y}" font-size="20" dy=".35em">${w}</text></g>`;
    }).join('') + '</svg>';
}
function tqWhy(q){
  if(q.kind === 'needle') return t(q.up ? 'tq.whySharp' : 'tq.whyFlat');
  const p = { x: q.shows, y: TQ_STRINGS[q.s] };
  return t(q.kind === 'far' ? 'tq.whyFar' : q.up ? 'tq.whyHigh' : 'tq.whyLow', p);
}
function tqScreenHtml(st){
  if(st.phase === 'setup') return `<div class="sdr-intro">${escHtml(t('tq.intro'))}</div><button type="button" class="ca-mark-btn" data-tq="start">${escHtml(t('tq.start'))}</button>`;
  if(st.phase === 'won') return `<div class="tqz-head" tabindex="-1">${escHtml(t('tq.pass'))}</div><div class="sdr-intro">${escHtml(t('tq.passNext'))}</div><button type="button" class="btn-out" data-tq="start">${escHtml(t('tq.again'))}</button>`;
  if(st.phase === 'ask'){
    const q = st.q[st.i], done = st.pick !== null;
    const opts = ['tq.tightenIt', 'tq.loosenIt', 'tq.leaveIt', 'tq.stopAsk'].map((k, i) =>
      `<button type="button" class="tqz-opt${!done ? '' : i === q.answer ? ' is-right' : i === st.pick ? ' is-wrong' : ''}" data-tq="pick" data-n="${i}"${done ? ' disabled' : ''}>${escHtml(t(k))}</button>`).join('');
    const say = !done ? '' : st.pick === q.answer ? `${t('tq.right')} ${tqWhy(q)}` : `${t('tq.wrong')} ${tqWhy(q)} ${t('tq.another')}`;
    return `<div class="tqz-count">${escHtml(t('tq.count', { n: st.right, total: TQ_KINDS.length }))}</div><div class="tqz-head" tabindex="-1">${escHtml(t('tq.ask', { s: tqName(q.s) }))}</div>`
      + `<div class="tqz-ask">${tqLcdHtml(q.shows, q.pos, q.pos < 50 ? 'flat' : q.pos > 50 ? 'sharp' : 'in')}${tqRingHtml()}<div class="tqz-opts">${opts}</div></div>`
      + `<div class="tqz-say" aria-live="polite">${escHtml(say)}</div>`
      + (done ? `<button type="button" class="ca-mark-btn" data-tq="next">${escHtml(t(st.right === TQ_KINDS.length ? 'tq.toGuitar' : 'tq.next'))}</button>` : '');
  }
  const g = st.g;
  if(g.broke) return `<div class="tqz-head" tabindex="-1">${escHtml(t('tq.snap', { s: tqName(g.s) }))}</div><button type="button" class="ca-mark-btn" data-tq="fresh">${escHtml(t('tq.fresh'))}</button>`;
  if(st.failed) return `<div class="tqz-head" tabindex="-1">${escHtml(t('tq.noLoad'))}</div><button type="button" class="ca-mark-btn" data-tq="retry">${escHtml(t('tq.retry'))}</button>`;
  return `<div class="tqz-head" tabindex="-1">${escHtml(t('tq.tune'))}</div><div class="tqz-hint" aria-live="polite">${escHtml(tqLine(g))}</div>`
    + `<div class="tqz-bench"><div>${tqLcdHtml('–', 50, 'off')}<button type="button" class="btn-out" data-tq="pluck">${escHtml(t('tq.pluck'))}</button><button type="button" class="ca-mark-btn" data-tq="check">${escHtml(t('tq.check'))}</button></div>`
    + `<div><div class="tqz-guitar">${st.guitar ? '' : `<div class="tqz-wait">${escHtml(t('tq.loading'))}</div>`}</div><div class="tqz-turn"><button type="button" class="btn-out" data-tq="turn" data-n="-1">${escHtml(t('tq.loosen'))}</button><button type="button" class="btn-out" data-tq="turn" data-n="1">${escHtml(t('tq.tighten'))}</button><button type="button" class="btn-out" data-tq="strum">${escHtml(t('tq.strum'))}</button></div></div>${tqRingHtml()}</div>`;
}
/* The line over the guitar: the directions, or what Check found. */
function tqLine(g){ return !g.msg ? t('tq.hint') : g.msg === 'pass' ? t('tq.pass') : t('tq.off', { list: g.msg.map(tqName).join(', ') }); }
/* The tuner and the line follow the string without a redraw: a redraw would take the button from under a held finger. */
function tqPaint(st){
  const box = tqBox(st.key), g = st.g;
  const lcd = box && box.querySelector('.tqz-bench .tqz-lcd');
  if(!lcd || !g) return;
  const r = tqRead(g);
  lcd.dataset.mode = !g.on ? 'off' : Math.abs(r.cents) <= TQ_OK ? 'in' : r.cents < 0 ? 'flat' : 'sharp';
  lcd.querySelector('.tqz-letter').textContent = g.on ? r.note : '–';
  const pos = !g.on || Math.abs(r.cents) <= TQ_OK ? 50 : 50 + r.cents;
  lcd.querySelector('.tqz-meter i').style.left = (g.on ? 50 + r.cents : 50) + '%';
  lcd.querySelector('.tqz-meter').setAttribute('aria-label', g.on ? tqNeedleSay(pos) : '');
  const line = box.querySelector('.tqz-hint'), say = tqLine(g);
  if(line.textContent !== say) line.textContent = say;                   // a screen reader hears it only when it changes
}

/* ── The guitar ── */
function tqGuitarText(){ return { loading: t('tq.loading'), names: [0, 1, 2, 3, 4, 5].map(tqName), peg: n => t('tq.peg', { s: n }) }; }
/* Where the guitar waits while the card is redrawn: off screen, at its real size, so its speed test means something. */
function tqPark(){
  let p = document.getElementById('tqz-park');
  if(!p){ p = document.createElement('div'); p.id = 'tqz-park'; p.setAttribute('aria-hidden', 'true'); p.inert = true; document.body.append(p); }
  return p;
}
/* Is the card with this quiz open? A guitar that arrives after the student closed the card is not built; opening the
   card again builds it. */
function tqOpen(key){ const box = tqBox(key), card = box && box.closest('details'); return !!box && (!card || card.open); }
function tqLoad(st){
  st.failed = false;
  return loadScriptOnce('tuning-guitar.js').then(() => {
    if(tuneQuizzes[st.key] !== st || st.guitar || st.phase === 'won' || st.phase === 'setup' || !tqOpen(st.key)) return;
    st.host = document.createElement('div');
    st.host.className = 'tqz-host';
    tqPark().append(st.host);
    st.guitar = window.TuningGuitar.create(st.host, { text: tqGuitarText(), audio: getAudioCtx, cents: i => st.g ? st.g.c[i] : 0, onPick: i => tqPicked(st, i) });
    if(st.phase === 'tune') tqAttach(st.key);
  }).catch(() => { st.failed = true; if(st.phase === 'tune') tqRepaint(st.key); });
}
function tqAttach(key){
  const st = tuneQuizzes[key], box = tqBox(key), slot = box && box.querySelector('.tqz-guitar');
  if(!st || !slot || !st.g) return;
  if(!st.guitar){ tqLoad(st); return; }
  if(st.host.parentElement !== slot) slot.replaceChildren(st.host);
  if(st.guitar.selected !== st.g.s) st.guitar.select(st.g.s);
  tqPaint(st);
}
function tqDrop(st){
  tqRelease(st); clearTimeout(st.quiet); clearTimeout(st.ending); st.ending = 0;
  if(st.g){ st.g.on = false; if(st.g.msg === 'pass') st.g.msg = null; }
  if(st.guitar) st.guitar.destroy();
  if(st.host) st.host.remove();
  st.guitar = st.host = null;
}
function tqRing(st){
  st.g.on = true; st.g.msg = null;
  clearTimeout(st.quiet);
  st.quiet = setTimeout(() => { if(st.g){ st.g.on = false; tqPaint(st); } }, TQ_RING_MS);
  tqPaint(st);
}
function tqPicked(st, i){ if(!st.g || st.g.broke || st.ending) return; st.g.s = i; tqRing(st); }
function tqRelease(st){ clearInterval(st.hold); st.hold = 0; }
function tqTurn(st, dir){
  const g = st.g;
  if(!g || g.broke || st.ending || !st.guitar || !tqBox(st.key)){ tqRelease(st); return; }
  const was = g.c[g.s];
  g.c[g.s] = Math.max(TQ_LOW, was + dir * TQ_STEP);
  if(!g.on) st.guitar.pluck(g.s);
  st.guitar.turned(g.s, g.c[g.s] - was);
  if(g.c[g.s] > TQ_SNAP){ tqRelease(st); clearTimeout(st.quiet); g.broke = true; g.on = false; st.guitar.hush(); tqRepaint(st.key); tqFocus(st.key); return; }
  tqRing(st);
}
function tqFocus(key){ const b = tqBox(key), h = b && b.querySelector('.tqz-head'); if(h) h.focus({ preventScroll: true }); }

/* ── Taps ── */
function tqOf(e){ const b = e.target.closest('[data-tq]'), box = b && b.closest('.tqz'); return b ? { b, st: tuneQuizzes[box.id.slice(4)] } : {}; }
/* Tighten and Loosen turn for as long as they are held. A key press arrives as a click (detail 0) and turns one step. */
function tqDown(e){
  const { b, st } = tqOf(e);
  if(!st || e.button || b.dataset.tq !== 'turn') return;
  const dir = Number(b.dataset.n), from = Date.now();
  tqRelease(st);
  tqTurn(st, dir);
  if(st.g.broke) return;
  st.hold = setInterval(() => { if(Date.now() - from > 300) tqTurn(st, dir); }, TQ_TICK_MS);
  const up = () => { tqRelease(st); ['pointerup', 'pointercancel', 'blur'].forEach(n => window.removeEventListener(n, up)); };
  ['pointerup', 'pointercancel', 'blur'].forEach(n => window.addEventListener(n, up));
}
/* Holding Enter repeats the key, and each repeat clicks the button in focus. An answer moves the focus to Next, so without
   this a held Enter would skip the reason. A repeat counts only on Tighten and Loosen, which are meant to be held. */
function tqKey(e){
  if(!e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
  const b = e.target.closest('[data-tq]');
  if(b && b.dataset.tq !== 'turn') e.preventDefault();
}
function tqClick(e){
  const { b, st } = tqOf(e);
  if(!st || st.ending) return;
  const what = b.dataset.tq, key = st.key;
  if(what === 'turn'){ if(e.detail === 0) tqTurn(st, Number(b.dataset.n)); return; }
  if(what === 'pluck'){ if(st.guitar){ st.guitar.pluck(st.g.s); tqRing(st); } return; }
  if(what === 'strum'){ if(st.guitar){ st.g.on = false; tqPaint(st); st.guitar.strum(); } return; }
  if(what === 'check'){ tqCheck(st); return; }
  if(what === 'start'){
    stopCardAudio();
    Object.assign(st, { phase: 'ask', q: tqShuffle(TQ_KINDS, Math.random).map(k => tqQuestion(k)), i: 0, right: 0, pick: null, g: null });
    tqLoad(st);                                                          // it loads while the questions are answered
  } else if(what === 'pick'){
    if(st.pick !== null) return;
    const q = st.q[st.i];
    st.pick = Number(b.dataset.n);
    if(st.pick === q.answer) st.right++; else st.q.push(tqQuestion(q.kind));
  } else if(what === 'next'){
    if(st.right === TQ_KINDS.length){ st.phase = 'tune'; st.g = tqGuitar(); } else { st.i++; st.pick = null; }
  } else if(what === 'fresh') st.g = tqGuitar();
  else if(what === 'retry') tqLoad(st);
  tqRepaint(key);
  const box = tqBox(key), nx = what === 'pick' && box && box.querySelector('[data-tq="next"]');
  if(nx) nx.focus({ preventScroll: true }); else tqFocus(key);
}
function tqCheck(st){
  const g = st.g, off = tqOff(g);
  if(!st.guitar) return;
  clearTimeout(st.quiet); g.on = false;
  if(off.length){ g.msg = off; tqPaint(st); return; }
  g.msg = 'pass'; tqPaint(st);
  /* The pass is filed now, not after the strum: a student who closes the lid during it has still passed. */
  tqFile(st.key);
  st.ending = setTimeout(() => { tqDrop(st); st.phase = 'won'; st.g = null; tqShowPass(st.key); }, st.guitar.strum() || 1);
}
/* The student's card key is `ca-92-s3`; the console preview's starts `ca-preview-`, and files nothing. */
function tqCardOf(key){ const m = /^(ca-\d+)-s(\d+)$/.exec(key); return m && !IS_TEACHER_MODE ? { id: m[1], si: Number(m[2]) } : null; }
function tqFile(key){
  const c = tqCardOf(key);
  if(!c) return;
  if(!tuneQuizPassed(c.id)) onCaStepChange(tuneQuizPassKey(c.id), true);
  if(caStepDone[`${c.id}:${c.si}`] !== true) onCaStepChange(`${c.id}:${c.si}`, true);
  if(classActivities[c.id] !== true) onClassActivityChange(c.id, true);
}
function tqShowPass(key){
  const c = tqCardOf(key);
  if(c && caOpenId === c.id) renderClassActivities();                    // the card's tick, its Mark complete and Part 2's lock
  else tqRepaint(key);
  tqFocus(key);
}
/* A card opened by its own title is not redrawn, so its guitar is put back here (caOnToggle). */
function tuneQuizResumeIn(card){
  Object.keys(tuneQuizzes).forEach(k => { if(tuneQuizzes[k].phase === 'tune' && drillBoxInScope(tqBox(k), card)) tqAttach(k); });
}
/* `scope` (a closing card): the guitar goes, so its 3D picture is not kept for a card nobody sees; the questions and the
   strings stay where they were. Without it (another sound starts, a hidden tab): only the sound and the turning stop. */
function tuneQuizStopAll(scope){
  Object.keys(tuneQuizzes).forEach(k => {
    const st = tuneQuizzes[k];
    if(scope && !drillBoxInScope(tqBox(k), scope)) return;
    tqRelease(st);
    if(st.guitar) st.guitar.hush();
    if(st.g){ clearTimeout(st.quiet); st.g.on = false; tqPaint(st); }
    if(!scope) return;
    if(st.ending){ tqDrop(st); st.phase = 'won'; st.g = null; tqRepaint(k); }   // passed already, closed during the strum
    else tqDrop(st);
  });
}
