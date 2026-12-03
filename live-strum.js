/* ════════════════════════════════════════════════════════════════════
   Guitar Class — LIVE GAME "Which strum is it?"  (2026-12-03)

   Jonathan, 2026-12-03 (the website ideas list, item 5: "Which strum is it?",
   one pattern sounds, four are shown). One more game of the Live In-Class
   Games bank (LIVE_QUIZZES['strum'], live-quiz.js), so it keeps everything a
   live game already has: the invite, the lobby, the rounds, the Top 3, the
   final board, Preview, Hide names, the Saw chase. This file holds only what
   is new; live-quiz.js and live-quiz-teacher.js call into it from behind
   `typeof` guards. It loads after live-saw.js on index.html only (the Journey
   pages show the "a game is running" banner and nothing else).

   ── One round ──
   The teacher presses "Play a strum". The console picks four strum patterns
   and one of them to play, opens the question with the four patterns in
   `target.opts` (A to D, in that order), and plays the chosen one on the room
   speakers: a bar of count-in clicks, then the pattern twice with a click on
   every beat (two bars). Each student taps A, B, C or D on their own screen.
   No mic: the answer is a tap, so it works in a loud room.

   ── Who decides what is correct ──
   The app does, at Reveal, like "Higher or lower?": an ordinary choice quiz
   (no type of its own) with `strum:true`. The console keeps WHICH pattern it
   played in memory (lqSmRound) and Reveal scores through lqTeacherReveal, the
   same writer the teacher's own mark uses. The four patterns are in the public
   doc (every student draws them), the played one is NEVER there before
   Reveal. Nothing is stored on the device, so a console reload in the middle
   of a round forgets it: the strip then shows the plain "Mark the correct
   answer" buttons for that one round.

   ── The patterns ──
   LQ_SM_PATTERNS: eight patterns the site already teaches, none invented: the
   four of Strum Hero / Pattern Detective (all downs, down-ups, Old Faithful,
   reggae; SH_PATTERNS in coach-strum.js) and the four others on the strumming
   cards (class-activities.js `strum.pattern`). checks.mjs 1ga pins each one
   to its source. Written 8 slots a bar, 1 + 2 + 3 + 4 +: D down, U up, '.' the
   hand moves and misses. No two of them hit the same slots, so each one sounds
   different against the beat clicks even with up and down sounding alike.
   Every round: a played pattern that is not the one before; four patterns on
   screen in a random order; the right letter never three rounds running.
   Two levels in the strip: Mixed (the three others at random) and Close (the
   three that differ from the played one in the fewest slots).

   ── The sound ──
   The site's own recorded guitar notes (playNote, app/audio-ui.js), an A5
   power chord, each strum a little louder down than up (▶ Play strum's
   STRUM_DOWN_GAIN / STRUM_UP_GAIN, app/tab.js) and spread a few ms, low to
   high down and high to low up; the clicks are a practice card's (pcClick,
   app/cards.js). The first click sounds LQ_SM_LEAD after the press, so the
   games' music (this quiz is `quiet`) has faded. Stopped on every way out by
   lqSmStopAudio (lqStopGameAudio, live-quiz-teacher.js).
   After any change: node tools/live-strum-sim.mjs (checks.mjs 1ga runs it).
   ════════════════════════════════════════════════════════════════════ */

// [pattern, where the site teaches it]: the source is for the reader and checks.mjs 1ga.
const LQ_SM_PATTERNS = [
  ['D.D.D.D.', 'all downs (Strum Hero; the strumming cards)'],
  ['DUDUDUDU', 'down-ups (Strum Hero)'],
  ['D.DU.UDU', 'Old Faithful (Strum Hero; the strumming cards)'],
  ['.U.U.U.U', 'reggae (Strum Hero)'],
  ['D..U..DU', 'the strumming cards'],
  ['D.DUD.DU', 'the strumming cards'],
  ['D.DU.UD.', 'the strumming cards'],
  ['D.....DU', 'the strumming cards']
];
const LQ_SM_IDS = ['a', 'b', 'c', 'd'];   // the four choices, in screen order (LIVE_QUIZZES['strum'].choices)
const LQ_SM_BPM = 80;
const LQ_SM_BARS = 2;                     // the pattern plays twice
const LQ_SM_LEAD = 0.9;                   // s from the press to the first count-in click (the music fades out first)
const LQ_SM_DAMP_TC = 0.025;              // a strum damps the one before it (playSequence's PLAY_SEQ_DAMP_TC)
const LQ_SM_SPREAD = 0.012;               // s between the strings of one strum
const LQ_SM_CHORD = 'A5';
const LQ_SM_CHORD_FALLBACK = [45, 52, 57];  // A5 on the low E string, if CHORD_DIAGRAMS is not there
const LQ_SM_LEVELS = { mixed: 'Mixed', close: 'Close' };
let lqTSmLevel = 'mixed';

function lqSmPatterns(){ return LQ_SM_PATTERNS.map(p => p[0]); }
function lqSmIsPattern(p){ return typeof p === 'string' && lqSmPatterns().includes(p); }
// How many of the 8 slots the two patterns strike differently (placement only; up and down are not counted).
function lqSmDiff(a, b){
  let n = 0;
  for(let i = 0; i < 8; i++) if((a[i] !== '.') !== (b[i] !== '.')) n++;
  return n;
}
// The four patterns of a round from the doc, or null when it does not hold four known, different ones.
function lqSmOpts(s){
  const o = s && s.target && Array.isArray(s.target.opts) ? s.target.opts : null;
  if(!o || o.length !== LQ_SM_IDS.length || !o.every(lqSmIsPattern) || new Set(o).size !== o.length) return null;
  return o;
}

/* ── Picking a round ── */
// This game's earlier rounds: { sessionId, items: [{ played, ans }] }, in this tab's memory only.
let lqSmHist = { sessionId: null, items: [] };
// The open round: { key: '<sessionId>#<qIndex>', played, ans, opts }, or null.
let lqSmRound = null;
/* One new round for `level`, given the rounds so far. Pure apart from `rand` (a 0..1 source, Math.random unless a
   test passes one). Returns { played, opts: [4 patterns, A to D], ans: 'a'..'d' }. */
function lqSmPick(level, items, rand){
  const rnd = rand || Math.random;
  const any = n => Math.min(n - 1, Math.floor(rnd() * n));
  const all = lqSmPatterns();
  const last = items.length ? items[items.length - 1] : null;
  const pool = all.filter(p => !last || p !== last.played);
  const played = pool[any(pool.length)];
  let others = all.filter(p => p !== played);
  if(level === 'close'){
    // The three nearest; ties broken at random (a shuffle first, then a stable sort by distance).
    others = lqSmShuffle(others, rnd).sort((x, y) => lqSmDiff(x, played) - lqSmDiff(y, played)).slice(0, 3);
  } else {
    others = lqSmShuffle(others, rnd).slice(0, 3);
  }
  // The right letter never three rounds running: with the last two on the same letter, that letter is not used.
  const lastTwo = items.slice(-2).map(x => x.ans);
  const banned = lastTwo.length === 2 && lastTwo[0] === lastTwo[1] ? lastTwo[0] : null;
  const slots = LQ_SM_IDS.map((id, i) => i).filter(i => LQ_SM_IDS[i] !== banned);
  const at = slots[any(slots.length)];
  const rest = lqSmShuffle(others, rnd);
  const opts = [];
  for(let i = 0; i < LQ_SM_IDS.length; i++) opts.push(i === at ? played : rest.shift());
  return { played, opts, ans: LQ_SM_IDS[at] };
}
function lqSmShuffle(list, rnd){
  const a = list.slice();
  for(let i = a.length - 1; i > 0; i--){ const j = Math.min(i, Math.floor(rnd() * (i + 1))); const x = a[i]; a[i] = a[j]; a[j] = x; }
  return a;
}

/* ── Drawing a pattern ── */
// One bar of D / U with the count under it (Strum Radar's strip, .sr-strip; nothing lights up). Built from a
// pattern string checked against LQ_SM_PATTERNS, so only D, U and '.' ever reach the page.
function lqSmStripHtml(p, cls){
  if(!lqSmIsPattern(p)) return '';
  const counts = ['1', '+', '2', '+', '3', '+', '4', '+'];
  return `<span class="sr-strip lq-sm-strip${cls ? ' ' + cls : ''}" aria-hidden="true">` + p.split('').map((c, i) =>
    `<span class="sr-slot"><span class="sr-slot-glyph${c === '.' ? ' skip' : ''}">${c === '.' ? '·' : c}</span><span class="sr-slot-count">${counts[i]}</span></span>`).join('') + `</span>`;
}
// A screen reader's name for a pattern: "Down on 1, down on 2, up on the and of 2, …".
function lqSmSpoken(p, lang){
  const tr = (k, params) => lang ? tIn(k, lang, params) : t(k, params);
  const beats = ['1', '2', '3', '4'];
  const parts = [];
  p.split('').forEach((c, i) => {
    if(c === '.') return;
    const beat = beats[Math.floor(i / 2)];
    parts.push(tr(c === 'D' ? (i % 2 ? 'lq.strum.downAnd' : 'lq.strum.down') : (i % 2 ? 'lq.strum.upAnd' : 'lq.strum.up'), { n: beat }));
  });
  return parts.join(', ');
}
function lqSmLetter(id){ return String(id || '').toUpperCase(); }
function lqSmColor(quiz, id){ const c = (quiz.choices || []).find(x => x.id === id); return c ? c.color : '#555'; }

/* ── The student's screen ── */
function lqSmStudentQuestionHtml(s, quiz){
  const head = lqQNumHtml(s);
  const opts = lqSmOpts(s);
  if(!opts) return head + `<div class="lq-prompt" data-i18n="lq.noTapYet">${escHtml(t('lq.noTapYet'))}</div>`;
  const top = head + `<div class="lq-prompt" data-i18n="${escAttr(quiz.promptKey)}">${escHtml(t(quiz.promptKey))}</div>` + lqTimerHtml(s);
  const mine = (lqMyAnswer && lqMyAnswer.qIndex === s.qIndex) ? lqMyAnswer.choice : null;
  if(mine){
    const i = LQ_SM_IDS.indexOf(mine);
    const err = lqSendError ? `<p class="lq-note lq-note-bad" data-i18n="lq.saveFailed">${escHtml(t('lq.saveFailed'))}</p>` : '';
    return top + `<div class="lq-locked">` + lqLockedLblHtml(quiz)
      + `<div class="lq-locked-pick lq-sm-locked" style="background:${lqSmColor(quiz, mine)}"><span class="lq-sm-letter">${escHtml(lqSmLetter(mine))}</span>${i >= 0 ? lqSmStripHtml(opts[i]) : ''}</div>`
      + `<div class="lq-locked-wait" data-i18n="lq.lockedWait">${escHtml(t('lq.lockedWait'))}</div>${err}</div>`;
  }
  const btns = LQ_SM_IDS.map((id, i) =>
    `<button type="button" class="lq-choice lq-sm-choice" style="--lq-c:${lqSmColor(quiz, id)}" onclick="lqAnswer('${id}')" aria-label="${escAttr(lqSmLetter(id) + ': ' + lqSmSpoken(opts[i]))}">`
    + `<span class="lq-sm-letter">${escHtml(lqSmLetter(id))}</span>${lqSmStripHtml(opts[i])}</button>`).join('');
  return top + `<div class="lq-choices lq-sm-choices">${btns}</div>`;
}
// Reveal: the verdict, the right letter and its pattern, "n of m correct" (countOnly), the score.
function lqSmStudentRevealHtml(s, quiz){
  const mine = (lqMyAnswer && lqMyAnswer.qIndex === s.qIndex) ? lqMyAnswer.choice : null;
  const me = (s.scores || {})[lqUid()] || null;
  let verdict;
  if(!mine) verdict = `<div class="lq-verdict lq-v-none" data-i18n="lq.noAnswer">${escHtml(t('lq.noAnswer'))}</div>`;
  else if(mine === s.correct) verdict = lqCorrectVerdictHtml(me);
  else verdict = `<div class="lq-verdict lq-v-no" data-i18n="lq.wrong">${escHtml(t('lq.wrong'))}</div>`;
  const opts = lqSmOpts(s), i = LQ_SM_IDS.indexOf(s.correct);
  const answer = i >= 0
    ? `<div class="lq-answer" data-i18n="lq.answerIs" data-i18n-params="${escAttr(JSON.stringify({ answer: lqSmLetter(s.correct) }))}">${escHtml(t('lq.answerIs', { answer: lqSmLetter(s.correct) }))}</div>`
      + (opts ? `<div class="lq-sm-reveal">${lqSmStripHtml(opts[i], 'lq-sm-right')}</div>` : '')
    : '';
  return verdict + answer + lqRightCountHtml(s) + lqScoreLineHtml(s);
}

/* ── The stage (the projector) ── */
// The four patterns, none marked, with the timer and the answered count under them. Nothing here says which one
// sounded: the doc does not know it before Reveal.
function lqSmStageOptsHtml(opts, right){
  return `<div class="lq-sm-opts">` + LQ_SM_IDS.map((id, i) =>
    `<div class="lq-sm-opt${right && id === right ? ' right' : ''}${right && id !== right ? ' dim' : ''}"><span class="lq-sm-letter">${escHtml(lqSmLetter(id))}</span>${lqSmStripHtml(opts[i])}</div>`).join('') + `</div>`;
}
function lqSmStageQuestionHtml(s, quiz){
  const opts = lqSmOpts(s);
  if(!opts) return lqStageQNumHtml(s) + lqBilingual('lq.noTapYet', 'lq-st-prompt');
  const inCount = lqRoundAnswers(s, s.qIndex).length;
  const roster = lqRoster(s).length;
  const timer = Number(s.limitSec)
    ? `<div class="lq-st-timer" id="lq-st-timer">${escHtml(lqFmtLeft(Number(s.limitSec), Number(s.limitSec)))}</div>` : '';
  return lqStageQNumHtml(s)
    + lqBilingual(quiz.promptKey, 'lq-st-prompt')
    + lqSmStageOptsHtml(opts, null)
    + timer
    + `<div class="lq-st-count"><span class="lq-st-big">${inCount}${roster ? ' / ' + roster : ''}</span>`
    + `${lqBilingual('lq.stageAnswered', 'lq-st-cap')}</div>`;
}
// Reveal: the four patterns again, the right one green and the others faded, then "n / m correct" and the Top 3.
function lqSmStageRevealHtml(s, quiz){
  const opts = lqSmOpts(s);
  const answer = LQ_SM_IDS.includes(s.correct) ? `<div class="lq-st-answer">${escHtml(lqSmLetter(s.correct))}</div>` : '';
  const lb = lqStageTopHtml(lqRankedNamed(s));
  return lqBilingualParams('lq.stageAnswerLabel', 'lq-st-qnum', { n: Number(s.qIndex) + 1 }, { n: Number(s.qIndex) + 1 })
    + answer
    + (opts ? lqSmStageOptsHtml(opts, LQ_SM_IDS.includes(s.correct) ? s.correct : null) : '')
    + `<div class="lq-st-split">${lqStageRightCountHtml(s)}<ol class="lq-lb lq-lb-stage">${lb}</ol></div>`;
}

/* ── The sound (console only) ── */
let lqSmVoices = [];     // [{ src, gain }] from playNote: every strum scheduled, so Stop can cut them
let lqSmClicks = [];     // the clicks' oscillators
let lqSmTimers = [];     // the wait for the recorded notes
let lqSmTok = null;      // this press's own token: a later press or a Stop makes an earlier press's load do nothing

function lqSmChordMidis(){
  const m = typeof chordMidis === 'function' ? chordMidis(LQ_SM_CHORD) : [];
  return m && m.length ? m.slice().sort((a, b) => a - b) : LQ_SM_CHORD_FALLBACK.slice();
}
// Plays `p`: a bar of count-in clicks, then the pattern LQ_SM_BARS times with a click on every beat. Cuts anything
// still sounding first. Waits for the recorded notes (at most GUITAR_NOTE_WAIT_MS), then plays on the synth.
function lqSmPlay(p){
  lqSmStopAudio();
  if(!lqSmIsPattern(p) || typeof getAudioCtx !== 'function' || typeof playNote !== 'function') return false;
  const ctx = getAudioCtx();
  if(ctx.state === 'suspended') ctx.resume();
  const midis = lqSmChordMidis();
  const tok = lqSmTok = {};
  let go = synth => {
    go = () => {};
    if(lqSmTok !== tok) return;
    lqSmSchedule(p, midis, synth);
  };
  const ready = typeof guitarNotesReadyFor !== 'function' || guitarNotesReadyFor(midis);
  if(ready) go(false);
  else {
    loadGuitarNotesFor(midis).then(() => go(false));
    lqSmTimers.push(setTimeout(() => go(!guitarNotesReadyFor(midis)), typeof GUITAR_NOTE_WAIT_MS === 'number' ? GUITAR_NOTE_WAIT_MS : 1500));
  }
  return true;
}
function lqSmSchedule(p, midis, synth){
  const ctx = getAudioCtx();
  const beat = 60 / LQ_SM_BPM;
  const t0 = ctx.currentTime + LQ_SM_LEAD, tL = t0 + 4 * beat;
  const click = typeof pcClick === 'function' ? pcClick : null;
  const clickGain = typeof STRUM_CLICK_GAIN === 'number' ? STRUM_CLICK_GAIN : 1.2;
  if(click){
    for(let k = 0; k < 4; k++) lqSmClicks.push(click(t0 + k * beat, true));
    for(let k = 0; k < 4 * LQ_SM_BARS; k++) lqSmClicks.push(click(tL + k * beat, false, clickGain));
  }
  const down = typeof STRUM_DOWN_GAIN === 'number' ? STRUM_DOWN_GAIN : 1.25, up = typeof STRUM_UP_GAIN === 'number' ? STRUM_UP_GAIN : 0.8;
  let prev = [];
  const damp = at => prev.forEach(v => { try { v.gain.gain.setTargetAtTime(0, at, LQ_SM_DAMP_TC); v.src.stop(at + LQ_SM_DAMP_TC * 8); } catch(e){} });
  for(let b = 0; b < LQ_SM_BARS; b++){
    p.split('').forEach((c, i) => {
      if(c === '.') return;
      const at = tL + (b * 8 + i) * beat / 2;
      damp(at);
      const order = c === 'D' ? midis : midis.slice().reverse();
      const vg = (typeof chordGain === 'function' ? chordGain(order.length, true) : 0.3) * (c === 'D' ? down : up);
      prev = order.map((m, j) => playNote(m, vg, at + j * LQ_SM_SPREAD, synth));
      lqSmVoices.push(...prev);
    });
  }
  damp(tL + LQ_SM_BARS * 4 * beat + 0.3);
}
// Every way out calls this (lqStopGameAudio): a new round, End, Clear, Exit preview, leaving the view.
function lqSmStopAudio(){
  lqSmTok = null;
  lqSmTimers.forEach(clearTimeout); lqSmTimers = [];
  lqSmClicks.forEach(o => { try { o.stop(0); } catch(e){} try { o.disconnect(); } catch(e){} }); lqSmClicks = [];
  lqSmVoices.forEach(v => { try { v.src.stop(0); } catch(e){} try { v.gain.disconnect(); } catch(e){} }); lqSmVoices = [];
}

/* ── The round (console only) ── */
function lqSmRoundKey(s){ return s ? s.sessionId + '#' + s.qIndex : null; }
// The open round, or null (a console that did not open it, or reloaded since).
function lqSmCurrent(s){ return lqSmRound && s && lqSmRound.key === lqSmRoundKey(s) ? lqSmRound : null; }

let lqSmOpening = false;
// "Play a strum": picks the round, opens the next question with the four patterns, and plays the chosen one.
async function lqTeacherOpenStrum(){
  const s = lqTSession;
  if(!s || lqSmOpening || lqTBusy || !lqQuiz(s.quizId).strum) return;
  if(s.state !== 'lobby' && s.state !== 'reveal') return;
  const next = s.state === 'lobby' ? 0 : Number(s.qIndex) + 1;
  if(Number(s.totalQ) > 0 && next >= Number(s.totalQ)) return;
  lqSmOpening = true;
  try {
    if(lqSmHist.sessionId !== s.sessionId) lqSmHist = { sessionId: s.sessionId, items: [] };
    const r = lqSmPick(lqTSmLevel, lqSmHist.items);
    // Set BEFORE the write: the snapshot that paints the question's strip can arrive before the write resolves.
    lqSmRound = { key: s.sessionId + '#' + next, played: r.played, ans: r.ans, opts: r.opts };
    const ok = await lqTeacherNext({ opts: r.opts });
    if(ok !== true){ lqSmRound = null; return; }
    lqSmHist.items.push({ played: r.played, ans: r.ans });
    lqSmPlay(r.played);
  } finally {
    lqSmOpening = false;
  }
}
// "Play again": the same pattern.
function lqTeacherSmReplay(){
  const r = lqSmCurrent(lqTSession);
  if(r) lqSmPlay(r.played);
}
// Reveal: the app scores it, from the letter the played pattern was given.
async function lqTeacherRevealStrum(){
  const s = lqTSession;
  if(!s || s.state !== 'question') return;
  const r = lqSmCurrent(s);
  if(!r){ console.warn('[live-strum] no strum kept for this round: mark it by hand'); return; }
  lqSmStopAudio();
  await lqTeacherReveal(r.ans);
}

/* ── The strip ── */
// Lobby and between questions: the level chips (the selected one `.go`) and the one button that plays.
function lqSmPickerHtml(busy){
  const chips = Object.keys(LQ_SM_LEVELS).map(k =>
    `<button type="button" class="lq-ctl${k === lqTSmLevel ? ' go' : ' ghost'}" onclick="lqTSmLevel='${k}';lqPaintControls()">${escHtml(LQ_SM_LEVELS[k])}</button>`).join('');
  return `<div class="lq-ctl-marks">${chips}</div>`
    + `<div class="lq-ctl-marks"><button type="button" class="lq-ctl go" onclick="lqTeacherOpenStrum()"${busy}>Play a strum</button></div>`;
}
// While a question is open: Play again and Reveal. A round this console has no strum for gets the plain mark buttons.
function lqSmQuestionHeadHtml(s, quiz, busy){
  if(!lqSmCurrent(s)){
    const picks = quiz.choices.map(c =>
      `<button type="button" class="lq-ctl mark" style="--lq-c:${c.color}" onclick="lqTeacherReveal('${c.id}')"${busy}>${escHtml(tIn(c.key, 'en'))}</button>`).join('');
    return `<span class="lq-ctl-lbl">This page reloaded, so it no longer knows which strum played. Mark the correct answer:</span><div class="lq-ctl-marks">${picks}</div>`;
  }
  return `<button type="button" class="lq-ctl ghost" onclick="lqTeacherSmReplay()">Play again</button>`
    + `<button type="button" class="lq-ctl go" onclick="lqTeacherRevealStrum()"${busy}>Reveal</button>`;
}
