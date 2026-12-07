/* ════════════════════════════════════════════════════════════════════
   Guitar Class — LIVE GAME "Spot the mistake"  (2026-12-03)

   Jonathan, 2026-12-03 (the website ideas list, item 5: "Spot the mistake on
   the projector: the site plays a riff with one wrong note, the class taps
   where"; it was noted as a later step when the single-student drill was
   built, app/drills-spot.js, ca-57). One more game of the Live In-Class Games
   bank (LIVE_QUIZZES['spot'], type 'spot', live-quiz.js), so it keeps
   everything a live game already has: the invite, the lobby, the rounds, the
   Top 3, the final board, Preview, Hide names, the Saw chase. This file holds
   only what is new; live-quiz.js and live-quiz-teacher.js call into it from
   behind `typeof` guards. It loads after live-strum.js on index.html only.

   ── One round ──
   The teacher picks a line in the strip (or Random line). The console opens
   the question with the LINE in `target` ({ line: '<id>' }, the tab everyone
   draws: not the answer) and plays it once on the room speakers, a bar of
   count-in clicks and then the line at the card's Slower tempo, with ONE note
   or chord changed. Each student sees the same tab and taps where it went
   wrong; the answer id is 'p<position>' (0-based). No mic.

   ── The lines ──
   LQ_SP_LINES: card sections the class already plays, read by reference
   through the drill's own model (spotModel, app/drills-spot.js: nothing
   copied, so a change to the card moves the game too). Notes lines: a
   position is a note. Chord lines: a position is one chord of the line (the
   same chord strummed again is the same chord). A line spotModel refuses is
   left out of the strip (checks.mjs 1gb fails the push on one).

   ── The mistake and who decides what is correct ──
   The drill's own rule (spotPick, app/drills-spot.js): a note moves one or two
   frets on its own string, or a chord is played as another chord of the
   line; never the position the round before changed on the same line. The
   console keeps the round in memory (lqSpRound) and Reveal scores it here
   (lqTeacherRevealSpot through lqScoreRound). The position is NEVER in the
   public doc before Reveal; Reveal writes it as `correct` and adds what was
   played there to `target` (`played`: the fret, or the chord's name), so the
   screens can say what it was. Nothing is stored on the device: a console
   reload in the middle of a round forgets it, and the strip then offers
   "Skip this round" (a Reveal that scores nobody).

   ── The sound (console only) ──
   The site's own recorded guitar notes (playNote), each note damping the one
   before (as the drill does); the clicks are a practice card's (pcClick). The
   first click sounds LQ_SP_LEAD after the press, so the games' music (this
   quiz is `quiet`) has faded. After Reveal, "Hear it" plays the wrong version
   of that spot, then the right one. Stopped on every way out by
   lqSpStopAudio (lqStopGameAudio, live-quiz-teacher.js).
   After any change: node tools/live-spot-sim.mjs (checks.mjs 1gb runs it).
   ════════════════════════════════════════════════════════════════════ */

// The lines the strip offers: { id, label (the strip, English: the console), card, section, chords? }.
const LQ_SP_LINES = [
  { id: 'sna-riff',      label: 'Seven Nation Army: riff',         card: 'ca-10', section: 'The riff' },
  { id: 'sna-ga',        label: 'Seven Nation Army: G – A',        card: 'ca-25', section: 'G – A' },
  { id: 'cure-intro',    label: '"the cure": Intro',               card: 'ca-13', section: 'Intro' },
  { id: 'cure-chorus',   label: '"the cure": Chorus',              card: 'ca-24', section: 'Chorus 1' },
  { id: 'wt-verse',      label: 'Watchtower: Verse',               card: 'ca-26', section: 'Verse 1' },
  { id: 'luna-loop',     label: 'Luna: the loop',                  card: 'ca-20', section: 'The loop' },
  { id: 'scom-solo',     label: 'Sweet Child: Solo 2',             card: 'ca-28', section: 'Solo 2' },
  { id: 'wt-pc',         label: 'Watchtower: Verse, power chords', card: 'ca-29', section: 'Verse 1', chords: true },
  { id: 'cure-chorus-pc', label: '"the cure": Chorus, power chords', card: 'ca-30', section: 'Chorus 1', chords: true },
  { id: 'cure-refrain-pc', label: '"the cure": Refrain, power chords', card: 'ca-30', section: 'Refrain 1', chords: true },
  /* Stand By Me (Jonathan, 2026-12-07: the Unit 4 song, "plus a few games"): the intro of its Unit 4 Play Along card,
     open chords, the eight-bar loop once (G Em C D G: five chords to tap). */
  { id: 'sbm-intro',     label: 'Stand By Me: Intro, open chords', card: 'ca-77', section: 'Intro', chords: true }
];
const LQ_SP_LEAD = 0.9;          // s from the press to the first count-in click (the music fades out first)
const LQ_SP_DAMP_TC = 0.025;     // a note damps the one before it (the drill's SPOT_DAMP_TC)
const LQ_SP_REVEAL_GAP = 0.75;   // "Hear it": seconds between the wrong and the right version
let lqTSpLine = 'random';        // the strip's pick: a line id or 'random'

function lqSpLineOf(id){ return LQ_SP_LINES.find(l => l.id === id) || null; }
// The drill's model for a line, or null (spotModel missing, as on a Journey page, or the card no longer has it).
const lqSpModels = {};
function lqSpModel(id){
  const l = lqSpLineOf(id);
  if(!l || typeof spotModel !== 'function') return null;
  if(!lqSpModels[id]) lqSpModels[id] = spotModel({ type: 'spot', card: l.card, section: l.section, chords: l.chords === true, rounds: 10 }) || null;
  return lqSpModels[id];
}
// The lines the strip may offer: those the drill's model draws.
function lqSpLines(){ return LQ_SP_LINES.filter(l => lqSpModel(l.id)); }
function lqSpPosId(i){ return 'p' + i; }
function lqSpPosOf(id){ const m = /^p(\d{1,2})$/.exec(String(id || '')); return m ? Number(m[1]) : -1; }
// The line of a round from the doc, with its model, or null.
function lqSpRoundLine(s){
  const id = s && s.target ? s.target.line : null;
  const M = lqSpModel(id);
  return M ? { id, M } : null;
}
// "Seven Nation Army · The riff" over the tab (the drill's own head line, spot.head).
function lqSpHeadText(M, lang){
  const p = { song: M.song, section: typeof tf === 'function' ? tf(M.S.s, 'label') : M.S.s.label };
  if(lang){ if(lang === 'en') p.section = M.S.s.label; return tIn('spot.head', lang, p); }
  return t('spot.head', p);
}
/* The tab, drawn by the drill's own spotLineHtml. `live`: tap targets (a question waiting for a tap). `pick`: the
   position this student tapped (-1 for none). `right`: the position that was wrong, known only at Reveal (-1 before). */
function lqSpTabHtml(M, live, pick, right){
  if(typeof spotLineHtml !== 'function') return '';
  const locked = right < 0 && pick >= 0;
  const st = { M, answer: right >= 0 ? { pick, right: pick === right } : null, wrong: { pos: right } };
  let html = spotLineHtml(st, live || locked);
  /* Locked in: every tap target off, the student's own pick with a neutral outline (never the drill's green or red:
     nobody knows yet). */
  if(locked) html = html.replace(/<button type="button" class="spot-col" style="([^"]*)" data-spot-pick="(\d+)"/g, (m, sty, i) =>
    `<button type="button" class="spot-col${Number(i) === pick ? ' lq-sp-picked' : ''}" style="${sty}" data-spot-pick="${i}" disabled`);
  return `<div class="lq-sp" onclick="lqSpTap(event)">${html}</div>`;
}

/* ── The student's screen ── */
function lqSpStudentQuestionHtml(s, quiz){
  const head = lqQNumHtml(s);
  const R = lqSpRoundLine(s);
  if(!R) return head + `<div class="lq-prompt" data-i18n="lq.noTapYet">${escHtml(t('lq.noTapYet'))}</div>`;
  const key = R.M.chords ? 'lq.prompt.spotChords' : quiz.promptKey;
  const top = head + `<div class="lq-sp-head">${escHtml(lqSpHeadText(R.M))}</div>`
    + `<div class="lq-prompt" data-i18n="${escAttr(key)}">${escHtml(t(key))}</div>` + lqTimerHtml(s);
  const mine = (lqMyAnswer && lqMyAnswer.qIndex === s.qIndex) ? lqMyAnswer.choice : null;
  if(mine){
    const err = lqSendError ? `<p class="lq-note lq-note-bad" data-i18n="lq.saveFailed">${escHtml(t('lq.saveFailed'))}</p>` : '';
    return top + lqSpTabHtml(R.M, false, lqSpPosOf(mine), -1) + `<div class="lq-locked">` + lqLockedLblHtml(quiz)
      + `<div class="lq-locked-wait" data-i18n="lq.lockedWait">${escHtml(t('lq.lockedWait'))}</div>${err}</div>`;
  }
  return top + lqSpTabHtml(R.M, true, -1, -1);
}
// What was played at the wrong spot, in words: "Note 3: it played fret 7, the tab says 5." (null before Reveal).
function lqSpAnswerParams(s, M){
  const pos = lqSpPosOf(s.correct), it = pos >= 0 ? M.items[pos] : null;
  const played = s.target ? s.target.played : null;
  if(!it || played == null) return null;
  return M.chords ? { key: 'lq.spot.answerChord', p: { n: pos + 1, wrong: String(played), right: it.name } }
    : { key: 'lq.spot.answerNote', p: { n: pos + 1, wrong: Number(played), right: it.fret } };
}
function lqSpStudentRevealHtml(s, quiz){
  const R = lqSpRoundLine(s);
  const mine = (lqMyAnswer && lqMyAnswer.qIndex === s.qIndex) ? lqMyAnswer.choice : null;
  const me = (s.scores || {})[lqUid()] || null;
  let verdict;
  // "Skip this round" (lqTeacherSkipSpot) reveals with correct: null and an empty tally: nobody was scored, so say so plainly.
  if(s.correct == null) return `<div class="lq-verdict lq-v-none" data-i18n="lq.spot.skipped">${escHtml(t('lq.spot.skipped'))}</div>` + lqScoreLineHtml(s);
  if(!mine) verdict = `<div class="lq-verdict lq-v-none" data-i18n="lq.noAnswer">${escHtml(t('lq.noAnswer'))}</div>`;
  else if(mine === s.correct) verdict = lqCorrectVerdictHtml(me);
  else verdict = `<div class="lq-verdict lq-v-no" data-i18n="lq.wrong">${escHtml(t('lq.wrong'))}</div>`;
  if(!R) return verdict + lqRightCountHtml(s) + lqScoreLineHtml(s);
  const a = lqSpAnswerParams(s, R.M);
  const answer = a ? `<div class="lq-answer" data-i18n="${a.key}" data-i18n-params="${escAttr(JSON.stringify(a.p))}">${escHtml(t(a.key, a.p))}</div>` : '';
  return verdict + answer + lqSpTabHtml(R.M, false, lqSpPosOf(mine), lqSpPosOf(s.correct)) + lqRightCountHtml(s) + lqScoreLineHtml(s);
}
// A tap on the tab: the drill's tap targets carry data-spot-pick; the answer goes through lqAnswer like any choice.
function lqSpTap(ev){
  const el = ev && ev.target && ev.target.closest ? ev.target.closest('[data-spot-pick]') : null;
  if(!el || el.disabled) return;
  const i = parseInt(el.getAttribute('data-spot-pick'), 10);
  const s = typeof lqSession !== 'undefined' && lqSessionIsLive(lqSession) ? lqSession : null;
  const R = lqSpRoundLine(s);
  if(!R || !(i >= 0 && i < R.M.items.length)) return;
  lqAnswer(lqSpPosId(i));
}

/* ── The stage (the projector) ── */
// The line, no marker: the tab is the question, and nothing on it says where the mistake is.
function lqSpStageQuestionHtml(s, quiz){
  const R = lqSpRoundLine(s);
  if(!R) return lqStageQNumHtml(s) + lqBilingual('lq.noTapYet', 'lq-st-prompt');
  const inCount = lqRoundAnswers(s, s.qIndex).length;
  const roster = lqRoster(s).length;
  const timer = Number(s.limitSec)
    ? `<div class="lq-st-timer" id="lq-st-timer">${escHtml(lqFmtLeft(Number(s.limitSec), Number(s.limitSec)))}</div>` : '';
  return lqStageQNumHtml(s)
    + `<div class="lq-st-sphead">${escHtml(lqSpHeadText(R.M, 'en'))}</div>`
    + lqBilingual(R.M.chords ? 'lq.prompt.spotChords' : quiz.promptKey, 'lq-st-prompt')
    + `<div class="lq-st-sptab">${lqSpTabHtml(R.M, false, -1, -1)}</div>`
    + timer
    + `<div class="lq-st-count"><span class="lq-st-big">${inCount}${roster ? ' / ' + roster : ''}</span>`
    + `${lqBilingual('lq.stageAnswered', 'lq-st-cap')}</div>`;
}
// Reveal: what was played where, the tab with that spot outlined, "n / m correct" and the Top 3.
function lqSpStageRevealHtml(s, quiz){
  const R = lqSpRoundLine(s);
  const a = R ? lqSpAnswerParams(s, R.M) : null;
  const answer = a ? lqBilingualParams(a.key, 'lq-st-answer lq-st-spanswer', a.p, a.p) : '';
  const lb = lqStageTopHtml(lqRankedNamed(s));
  return lqBilingualParams('lq.stageAnswerLabel', 'lq-st-qnum', { n: Number(s.qIndex) + 1 }, { n: Number(s.qIndex) + 1 })
    + answer
    + (R ? `<div class="lq-st-sptab">${lqSpTabHtml(R.M, false, -1, lqSpPosOf(s.correct))}</div>` : '')
    + `<div class="lq-st-split">${s.correct == null ? lqBilingual('lq.spot.skipped', 'lq-st-cap') : lqStageRightCountHtml(s)}<ol class="lq-lb lq-lb-stage">${lb}</ol></div>`;
}

/* ── The sound (console only) ── */
let lqSpVoices = [], lqSpClicks = [], lqSpTimers = [], lqSpTok = null;
// Plays `line` (spotLine's shape: { at, beats, midi }) after a bar of count-in. Cuts anything still sounding first.
function lqSpPlay(M, line){
  lqSpStopAudio();
  if(!M || typeof getAudioCtx !== 'function' || typeof playNote !== 'function') return false;
  const ctx = getAudioCtx();
  if(ctx.state === 'suspended') ctx.resume();
  const midis = line.filter(x => x.midi.length).map(x => x.midi);
  const tok = lqSpTok = {};
  let go = synth => {
    go = () => {};
    if(lqSpTok !== tok) return;
    lqSpSchedule(M, line, synth);
  };
  if(typeof guitarNotesReadyFor !== 'function' || guitarNotesReadyFor(midis)) go(false);
  else {
    loadGuitarNotesFor(midis).then(() => go(false));
    lqSpTimers.push(setTimeout(() => go(!guitarNotesReadyFor(midis)), typeof GUITAR_NOTE_WAIT_MS === 'number' ? GUITAR_NOTE_WAIT_MS : 1500));
  }
  return true;
}
function lqSpGain(M, n){ return (typeof chordGain === 'function' ? chordGain(n) : 0.3) * (M.chords && typeof STRUM_DOWN_GAIN === 'number' ? STRUM_DOWN_GAIN : 1); }
function lqSpDamp(list, at){ list.forEach(v => { try { v.gain.gain.setTargetAtTime(0, at, LQ_SP_DAMP_TC); v.src.stop(at + LQ_SP_DAMP_TC * 8); } catch(e){} }); }
function lqSpSchedule(M, line, synth){
  const ctx = getAudioCtx(), beat = 60 / M.bpm;
  const t0 = ctx.currentTime + LQ_SP_LEAD, tL = t0 + M.bpb * beat;
  if(typeof pcClick === 'function') for(let k = 0; k < M.bpb; k++) lqSpClicks.push(pcClick(t0 + k * beat, true));
  let prev = [];
  line.forEach(x => {
    const at = tL + x.at * beat;
    lqSpDamp(prev, at);
    prev = x.midi.map(m => playNote(m, lqSpGain(M, x.midi.length), at, synth));
    lqSpVoices.push(...prev);
  });
  lqSpDamp(prev, tL + M.total * beat + 0.4);
}
// "Hear it" (after Reveal): the wrong version of the spot, then the right one.
function lqSpPlayPair(M, wrongMidi, rightMidi){
  lqSpStopAudio();
  if(!M || typeof getAudioCtx !== 'function' || typeof playNote !== 'function') return false;
  const ctx = getAudioCtx();
  if(ctx.state === 'suspended') ctx.resume();
  const t0 = ctx.currentTime + 0.05;
  const a = wrongMidi.map(m => playNote(m, lqSpGain(M, wrongMidi.length), t0));
  const b = rightMidi.map(m => playNote(m, lqSpGain(M, rightMidi.length), t0 + LQ_SP_REVEAL_GAP));
  lqSpDamp(a, t0 + LQ_SP_REVEAL_GAP);
  lqSpDamp(b, t0 + 2 * LQ_SP_REVEAL_GAP + 0.4);
  lqSpVoices.push(...a, ...b);
  return true;
}
// Every way out calls this (lqStopGameAudio): a new round, End, Clear, Exit preview, leaving the view.
function lqSpStopAudio(){
  lqSpTok = null;
  lqSpTimers.forEach(clearTimeout); lqSpTimers = [];
  lqSpClicks.forEach(o => { try { o.stop(0); } catch(e){} try { o.disconnect(); } catch(e){} }); lqSpClicks = [];
  lqSpVoices.forEach(v => { try { v.src.stop(0); } catch(e){} try { v.gain.disconnect(); } catch(e){} }); lqSpVoices = [];
}

/* ── The round (console only) ── */
// This game's earlier rounds: { sessionId, items: [{ line, pos }] }, in this tab's memory only.
let lqSpHist = { sessionId: null, items: [] };
// The open round: { key: '<sessionId>#<qIndex>', line, wrong (spotPick's { pos, midi, fret? | name? }) }, or null.
let lqSpRound = null;
function lqSpRoundKey(s){ return s ? s.sessionId + '#' + s.qIndex : null; }
function lqSpCurrent(s){ return lqSpRound && s && lqSpRound.key === lqSpRoundKey(s) ? lqSpRound : null; }
/* The line for the next round: `want` (a line id) or, for 'random', any line but the last one asked. Pure apart from
   `rand`. */
function lqSpChooseLine(want, items, rand){
  const lines = lqSpLines().map(l => l.id);
  if(want !== 'random') return lines.includes(want) ? want : null;
  const last = items.length ? items[items.length - 1].line : null;
  const pool = lines.filter(id => id !== last);
  const from = pool.length ? pool : lines;
  return from.length ? from[Math.min(from.length - 1, Math.floor((rand || Math.random)() * from.length))] : null;
}
// The mistake for `line`: the drill's own rule, never the position the last round on the same line changed.
function lqSpChooseWrong(line, items, rand){
  const M = lqSpModel(line);
  if(!M || typeof spotPick !== 'function') return null;
  let prev = -1;
  for(let i = items.length - 1; i >= 0; i--) if(items[i].line === line){ prev = items[i].pos; break; }
  return spotPick(M, prev, rand);
}

let lqSpOpening = false;
// "Play the line": picks the line and the mistake, opens the next question with the line, and plays it.
async function lqTeacherOpenSpot(){
  const s = lqTSession;
  if(!s || lqSpOpening || lqTBusy || lqType(lqQuiz(s.quizId)) !== 'spot') return;
  if(s.state !== 'lobby' && s.state !== 'reveal') return;
  const next = s.state === 'lobby' ? 0 : Number(s.qIndex) + 1;
  if(Number(s.totalQ) > 0 && next >= Number(s.totalQ)) return;
  if(lqSpHist.sessionId !== s.sessionId) lqSpHist = { sessionId: s.sessionId, items: [] };
  const line = lqSpChooseLine(lqTSpLine, lqSpHist.items);
  const wrong = line ? lqSpChooseWrong(line, lqSpHist.items) : null;
  if(!wrong) return;
  lqSpOpening = true;
  try {
    // Set BEFORE the write: the snapshot that paints the question's strip can arrive before the write resolves.
    lqSpRound = { key: s.sessionId + '#' + next, line, wrong };
    const ok = await lqTeacherNext({ line });
    if(ok !== true){ lqSpRound = null; return; }
    lqSpHist.items.push({ line, pos: wrong.pos });
    lqSpPlay(lqSpModel(line), spotLine(lqSpModel(line), wrong));
  } finally {
    lqSpOpening = false;
  }
}
// "Play again": the same line with the same mistake.
function lqTeacherSpReplay(){
  const r = lqSpCurrent(lqTSession), M = r ? lqSpModel(r.line) : null;
  if(M) lqSpPlay(M, spotLine(M, r.wrong));
}
/* Reveal: scored here, from the position kept in memory. The tally holds a count per position (zeros included), so
   lqRightCount reads "n of m correct" off it; this write is the first time the doc holds the position or what was
   played there. */
async function lqTeacherRevealSpot(){
  const s = lqTSession;
  if(!s || s.state !== 'question') return;
  const r = lqSpCurrent(s), M = r ? lqSpModel(r.line) : null;
  if(!M){ console.warn('[live-spot] no mistake kept for this round: skip it'); return; }
  lqSpStopAudio();
  const correct = lqSpPosId(r.wrong.pos);
  const keys = M.items.map((it, i) => lqSpPosId(i));
  const { tally, scores } = lqScoreRound(s, lqRoundAnswers(s, s.qIndex), a => a.choice === correct, keys);
  const played = M.chords ? String(r.wrong.name) : Number(r.wrong.fret);
  await lqWrite({ state: 'reveal', correct, tally, scores, target: { line: r.line, played } }, 'fields');
}
/* "Skip this round": a console that no longer knows the mistake (it reloaded) closes the round with nobody scored, so
   the game can go on. Every player's last result is cleared, as a Reveal does. */
async function lqTeacherSkipSpot(){
  const s = lqTSession;
  if(!s || s.state !== 'question') return;
  lqSpStopAudio();
  const { scores } = lqScoreRound(s, [], () => false, []);
  await lqWrite({ state: 'reveal', correct: null, tally: {}, scores }, 'fields');
}
// "Hear it" after Reveal: the wrong version of the spot, then the right one (this console's round only).
function lqTeacherSpHear(){
  const s = lqTSession;
  const r = s && s.state === 'reveal' ? lqSpCurrent(s) : null, M = r ? lqSpModel(r.line) : null;
  if(M) lqSpPlayPair(M, r.wrong.midi, M.items[r.wrong.pos].midi);
}

/* ── The strip ── */
// Lobby and between questions: one button per line and Random line (the pick is `.go`), then Play the line.
function lqSpPickerHtml(busy){
  const chips = [{ id: 'random', label: 'Random line' }].concat(lqSpLines()).map(l =>
    `<button type="button" class="lq-ctl${l.id === lqTSpLine ? ' go' : ' ghost'}" onclick="lqTSpLine=${jsonAttrArg(l.id)};lqPaintControls()">${escHtml(l.label)}</button>`).join('');
  const hear = (lqTSession && lqTSession.state === 'reveal' && lqSpCurrent(lqTSession))
    ? `<button type="button" class="lq-ctl ghost" onclick="lqTeacherSpHear()">Hear it: wrong, then right</button>` : '';
  return `<div class="lq-ctl-marks">${chips}</div>`
    + `<div class="lq-ctl-marks"><button type="button" class="lq-ctl go" onclick="lqTeacherOpenSpot()"${busy}>Play the line</button>${hear}</div>`;
}
// While a question is open: Play again and Reveal; a round this console has no mistake for gets Skip this round.
function lqSpQuestionHeadHtml(s, quiz, busy){
  if(!lqSpCurrent(s)){
    return `<span class="lq-ctl-lbl">This page reloaded, so it no longer knows where the mistake was.</span>`
      + `<button type="button" class="lq-ctl go" onclick="lqTeacherSkipSpot()"${busy}>Skip this round</button>`;
  }
  return `<button type="button" class="lq-ctl ghost" onclick="lqTeacherSpReplay()">Play again</button>`
    + `<button type="button" class="lq-ctl go" onclick="lqTeacherRevealSpot()"${busy}>Reveal</button>`;
}
