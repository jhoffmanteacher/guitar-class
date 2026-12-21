/* ════════════════════════════════════════════════════════════════════
   coach-recordings.js — the consented mic recordings of the arcade (micRec*):
   the one-time question, the capture, the local-recording mode and the save
   to micTakes. Loaded after coach-core.js and coach-score.js
   (COACH_JS_PARTS in app/boot.js). Nothing here is detection or grading:
   the detectors stay in coach-core.js, the scoring criteria are in
   coach-score.js. Every caller is in coach-core.js or a later part and
   runs after load, except three typeof-guarded ones that can run before
   this part has loaded (or after it failed to): coachMicOff()'s teardown call
   (in coach-score.js; reached by coachClose / coachStopAll),
   coachFootText() in coach-core.js, and micRecFootSync() in app/save.js.
   Also the teacher's TEST TAKES page (#test-takes, at the end of this part): his own labelled Change Up takes, saved
   as files on his own computer, never uploaded.
   ════════════════════════════════════════════════════════════════════ */
/* ══════════ Consented mic recordings ══════════
   Real classroom audio to tune the listening on. The Coach footer promises
   no sound is recorded or uploaded, and for anyone who doesn't say yes that
   stays exactly true: nothing here runs unless
     · the teacher has turned collection on (config/class.micSampling —
       app.js reads it into micSampling) and fewer than its `max` takes
       have been saved (micTakesMeta/count, read into micTakesCount);
     · and this student, on this device, has answered "Yes, save it" to the
       one-time question (localStorage, keyed by uid so the next student on
       a shared Chromebook is asked for themselves — "No thanks" is never
       asked again; with the storage full, the answer is kept for the
       page's life instead: micRecAnswerMem, where a "no" from any place
       wins, and its one known limit).
   Then a Listening Coach take, a strum-pattern check round (saved under the
   Coach's id, marked game 'strumcheck'), a Note Runner round (not a Finger Gym
   round, which shares Note Runner's engine), a Power Chord Switch game
   (not Change Up: a student's Change Up never records; only the teacher's own
   test take does, on #test-takes, below), or one of the three one-note games (since 2026-12-07:
   Note Hunt 'fret', Riff Runner's Wait Mode 'rnw', Pentatonic Simon Guitar
   Hero 'psg'; from the moment they listen, see micRecNoteStart) records the RAW mic
   (before COACH_MIC_GAIN and the filters) from the count-in to the end, at
   most MICREC_MAX_SEC (the strum-pattern check: its whole round, up to its
   own SC_REC_MAX_SEC, through micRecStart's cap), with a visible "Recording this take for your
   teacher" label the whole time, and saves it to micTakes/<uid>-<mode>
   (one per student per game, the next saved take overwrites it, except a short one-note run: micRecKeepsLonger). Teacher preview
   and the dev bypass never upload. Every way out of a take ends up in
   coachMicOff(), which tears the capture down. */
const MICREC_MAX_SEC = 30;
const MICREC_MIN_STOPPED_SEC = 10;   // a Stopped Power Chord Switch game is saved only after this many seconds of play, count-in not included (see ccFinish); a Stopped Riff Runner Wait Mode take after this many seconds of audio (micRecNoteEnd)
const MICREC_RATE = 24000;            // saved sample rate: 16-bit mono
const MICREC_CHUNK = 600000;          // bytes per chunks/{i} doc (Firestore's cap is 1 MB)
const MICREC_ASK_KEY = 'micRecConsent';
let micRec = null;                    // the capture in progress, or a stopped one awaiting save

/* An answer this page could not write to localStorage (storage full: getItem works, setItem throws), by key: kept for
   the page's life so the question does not come back on every Start (Dec 7 review item 5). Not kept past a reload.
   A "no" wins wherever it is (2026-12-13 review R4-1, R4-2): kept here (a "Stop recording" that could not be written
   still stops over an older stored yes), in storage (a "No thanks" or a Stop another tab wrote later stops a yes kept
   here), or sent by another tab of this browser that could not write it (BroadcastChannel 'micRecAnswer', heard from
   this page's first read of the answer or its first kept answer: micRecHearNo). A "no" that does not fit first
   removes the stored answer (which frees the room it needs) and is written again, so a tab that has not read its
   answer yet reads the "no" too; only if that also fails is it kept here and sent. A "yes" is never sent: a tab
   records only on its own "yes" or a stored one. A capture already running is not stopped by another tab's "no"
   (with working storage it is not either); that tab's next Start reads it.
   KNOWN LIMIT: a teacher's Delete applied by another page of this student (progressClearDevice in app/save.js)
   removes only a stored answer, so a "yes" kept here still records in this page until it is reloaded, even after
   storage frees (a kept "yes" is never written later: writing it would undo the Delete). */
const micRecAnswerMem = {};
let micRecAnswerChan = null;
function micRecAskKey(){ return MICREC_ASK_KEY + ':' + (currentUser ? currentUser.uid : ''); }
function micRecHearNo(){
  if (micRecAnswerChan || typeof BroadcastChannel !== 'function') return micRecAnswerChan;
  try {
    micRecAnswerChan = new BroadcastChannel('micRecAnswer');
    micRecAnswerChan.onmessage = e => {
      const d = e && e.data;
      if (d && d.answer === 'no' && typeof d.k === 'string' && d.k.indexOf(MICREC_ASK_KEY + ':') === 0) micRecAnswerMem[d.k] = 'no';
    };
  } catch(e){ micRecAnswerChan = null; }
  return micRecAnswerChan;
}
function micRecAnswer(){
  micRecHearNo();
  const k = micRecAskKey(), kept = micRecAnswerMem[k] || '';
  let stored;
  try { stored = localStorage.getItem(k) || ''; }
  catch(e){ stored = 'no'; }          // can't remember an answer: never ask, never record
  return kept === 'no' || stored === 'no' ? 'no' : (kept || stored);
}
function micRecRemember(answer){
  const k = micRecAskKey();
  try { localStorage.setItem(k, answer); delete micRecAnswerMem[k]; return; } catch(e){ /* storage full: below */ }
  if (answer === 'no'){
    try { localStorage.removeItem(k); localStorage.setItem(k, 'no'); delete micRecAnswerMem[k]; return; } catch(e){ /* kept and sent below */ }
  }
  micRecAnswerMem[k] = answer;
  const ch = micRecHearNo();
  if (ch && answer === 'no'){ try { ch.postMessage({ k, answer }); } catch(e){ /* the other tabs read it at their reload */ } }
}
function micRecOpen(){
  return typeof micSampling !== 'undefined' && micSampling && micSampling.on === true &&
    typeof micTakesCount === 'number' && micTakesCount < (micSampling.max || 0) &&
    !IS_TEACHER_MODE && typeof currentUser !== 'undefined' && !!currentUser &&
    !(typeof isGatePreviewer === 'function' && isGatePreviewer());   // the teacher's own account, previewing
}
function micRecShouldAsk(){ return micRecOpen() && micRecAnswer() === ''; }
function micRecWanted(){ return micRecLocal() || micRecTestOn() || (micRecOpen() && micRecAnswer() === 'yes'); }
/* LOCAL RECORDING MODE (a mock site to record many takes on: on the real site a student account keeps one take per game, and the
   teacher's own account records only its test takes, on the #test-takes page, to files: micRecTestOn below). Only on the site served
   from this computer (the host is exactly localhost, 127.0.0.1
   or [::1]) AND signed in with the dev-bypass button: every listening round records (no question, no class switch, no counter, no
   Firestore), the usual red label shows, and each take is offered as two files, a .wav (the same 24 kHz 16-bit mono the site uploads)
   and a .json (the take document the site would write, without uid and name), named take-<game>-<YYYYMMDD-HHMMSS>, behind two links
   the user clicks (micRecLocalOffer). This mode itself is never on the real site: both conditions, read at call time. checks.mjs 1eh pins it. */
function micRecLocal(){
  try { return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && typeof isDevBypassUser === 'function' && isDevBypassUser(); }
  catch(e){ return false; }
}
const MICREC_LOCAL_KEEP = 6;
let micRecLocalTakes = [];
function micRecWavBlob(pcm, rate){
  const len = pcm.length * 2, h = new DataView(new ArrayBuffer(44));
  const str = (o, s) => { for (let k = 0; k < s.length; k++) h.setUint8(o + k, s.charCodeAt(k)); };
  str(0, 'RIFF'); h.setUint32(4, 36 + len, true); str(8, 'WAVE'); str(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, len, true);
  return new Blob([h.buffer, new Uint8Array(pcm.buffer, pcm.byteOffset, len)], { type: 'audio/wav' });
}
function micRecLocalOffer(doc, pcm, rec){
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const game = String(doc.game || rec.mode || 'take').replace(/[^A-Za-z0-9]/g, '');
  const base0 = `take-${game}-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  let base = base0;
  for (let k = 2; micRecLocalTakes.some(x => x.base === base); k++) base = base0 + '-' + k;   // two takes in one second
  const json = Object.assign({}, doc, { wav: base + '.wav', localTake: true, savedAtLocal: d.toISOString() });
  delete json.uid; delete json.name;
  micRecLocalTakes.unshift({ base, wav: URL.createObjectURL(micRecWavBlob(pcm, MICREC_RATE)),
    json: URL.createObjectURL(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' })) });
  while (micRecLocalTakes.length > MICREC_LOCAL_KEEP){ const old = micRecLocalTakes.pop(); try { URL.revokeObjectURL(old.wav); URL.revokeObjectURL(old.json); } catch(e){} }
  micRecLocalRender();
}
/* The takes of this page load, newest first, in a small fixed box (English: never shown to a student). Gone on reload. */
function micRecLocalRender(){
  /* A page place for them (the strum-pattern check's row, data-micrec-local): the newest take's two links there, compact. */
  const slot = document.querySelector('[data-micrec-local]');
  if (slot && micRecLocalTakes.length){
    const x = micRecLocalTakes[0];
    slot.innerHTML = `<a href="${escAttr(x.wav)}" download="${escAttr(x.base)}.wav">Save this take (sound)</a> · <a href="${escAttr(x.json)}" download="${escAttr(x.base)}.json">Save this take (details)</a>`;
    return;
  }
  let box = document.getElementById('micrec-local');
  if (!box){ box = document.createElement('div'); box.id = 'micrec-local'; box.className = 'micrec-local'; document.body.appendChild(box); }
  box.innerHTML = '<b>Local recording mode</b> (this computer only). Save each take: the sound and the details.<ul>' +
    micRecLocalTakes.map(x => `<li>${escHtml(x.base)}: <a href="${escAttr(x.wav)}" download="${escAttr(x.base)}.wav">Save this take (sound)</a> · <a href="${escAttr(x.json)}" download="${escAttr(x.base)}.json">Save this take (details)</a></li>`).join('') + '</ul>';
}

function micRecAskHtml(game){
  return `<div class="micrec-ask" role="group" aria-label="${escHtml(t('micrec.ask'))}">
       <p class="micrec-q">${gcIco('mic')} ${escHtml(t('micrec.ask'))}</p>
       <div class="micrec-btns">
         <button type="button" class="coach-start" onclick="micRecConsent(true,'${game}')">${escHtml(t('micrec.yes'))}</button>
         <button type="button" class="tp-btn" onclick="micRecConsent(false,'${game}')">${escHtml(t('micrec.no'))}</button>
       </div>
     </div>`;
}
/* The answer is remembered, then the take the student pressed Start for
   goes ahead (still inside their click, so the mic prompt can open). */
function micRecConsent(yes, game){
  micRecRemember(yes ? 'yes' : 'no');
  micRecFootSync();
  if (game === 'nr') nrStart(); else if (game === 'pw') ccStart(!!(cc && cc.pendingAgain)); else if (game === 'sc') scStart();
  else if (game === 'fret') fretStart(); else if (game === 'rnw') rnStart(); else if (game === 'psg') psgStart(); else coachStartCheck();
}
function micRecBadgeHtml(){
  return `<div class="micrec-on" id="micrec-on"><span class="micrec-dot"></span>${escHtml(t('micrec.recording'))}<button type="button" class="micrec-stop" title="${escAttr(t('micrec.stopTitle'))}" onclick="micRecRevoke()">${escHtml(t('micrec.stop'))}</button></div>`;
}
/* A "yes" can be taken back: this take is dropped unsaved and none after it
   is recorded (the answer becomes "no", which is never asked again). */
function micRecRevoke(){
  micRecRemember('no');
  micRecAbort();
  micRecFootSync();
}
function micRecFootSync(){
  // Only footers rendered with records=true (data-rec): the rest never record.
  document.querySelectorAll('.coach-foot-txt[data-rec]').forEach(el => { el.textContent = coachFootText(true); });
}

/* Start capturing. A separate source node off the raw stream, into a
   ScriptProcessor whose output goes to a zero gain — so nothing is heard
   and the listening chain is untouched. */
/* `maxSec` (optional): this take's own cap, for a take longer than
   MICREC_MAX_SEC by design. Only the strum-pattern check passes one
   (coach-strumcheck.js: eight bars at the step's tempo, at most
   SC_REC_MAX_SEC); every other caller keeps MICREC_MAX_SEC. */
function micRecStart(mode, maxSec){
  micRecAbort();
  const capSec = maxSec > 0 ? maxSec : MICREC_MAX_SEC;
  if (!micRecWanted() || !coachCtx || !coachStream) return false;
  try {
    const ctx = coachCtx, srcRate = ctx.sampleRate;
    const src = ctx.createMediaStreamSource(coachStream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    const rec = { mode, ctx, src, proc, mute, srcRate, bufs: [], n: 0,
      cap: Math.ceil(capSec * srcRate), capSec, live: true,
      perf0: performance.now(), ctx0: ctx.currentTime, firstPlay: null, got: 0, startMin: null,
      frames: 0, frameSum: 0, frameMax: 0, lastFrameT: 0,
      looks: mode === 'cu' ? [] : null,   // the teacher's test take only (micRecTestLooks); a student's take never keeps them
      track: (coachStream.getAudioTracks()[0] || {}).label || '',
      settings: micRecTrackSettings(coachStream) };
    proc.onaudioprocess = e => {
      if (micRec !== rec || !rec.live) return;
      if (rec.firstPlay == null) rec.firstPlay = e.playbackTime;
      const x = e.inputBuffer.getChannelData(0);
      // a start candidate: now less everything captured so far; one buffer's can be late or early, micRecStartPerf keeps the earliest
      rec.got += x.length;
      const startBy = performance.now() - rec.got / rec.srcRate * 1000;
      if (rec.startMin == null || startBy < rec.startMin) rec.startMin = startBy;
      const take = Math.min(x.length, rec.cap - rec.n);
      if (take > 0){ rec.bufs.push(x.slice(0, take)); rec.n += take; }
      if (rec.n >= rec.cap) micRecCapEnd(rec);   // the cap: stop listening, keep what we have
    };
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    // Belt and braces: whatever happens, the capture stops a minute after
    // its cap, 30 s unless the caller gave one (what it holds is still saved if the take finishes).
    rec.timer = setTimeout(() => micRecCapEnd(rec), (capSec + 60) * 1000);
    micRec = rec;
    return true;
  } catch(e){ micRecAbort(); return false; }
}
// Called by coachReadFrame on every detection frame while capturing.
function micRecFrame(nowT){
  const r = micRec;
  if (r.lastFrameT){
    const d = nowT - r.lastFrameT;
    r.frames++; r.frameSum += d; if (d > r.frameMax) r.frameMax = d;
  }
  r.lastFrameT = nowT;
  if (r.looks) r.looks.push([nowT, coachReadCtxT, coachHfRms]);
}
function micRecTeardown(rec){
  if (!rec || !rec.live) return;
  rec.live = false;
  try { rec.proc.onaudioprocess = null; } catch(e){}
  try { rec.src.disconnect(); } catch(e){}
  try { rec.proc.disconnect(); } catch(e){}
  try { rec.mute.disconnect(); } catch(e){}
}
/* A capture that ends on its own (the cap, or the timer after it) keeps its audio for
   the take's finish, but the red "Recording this take" label goes now: nothing is
   being recorded any more. Only this capture's label: a newer one draws its own. */
/* `rec.onCap` (the one-note games only, micRecNoteStart): the take is saved here and then, not at the game's end. */
function micRecCapEnd(rec){
  micRecTeardown(rec);
  if (micRec !== rec) return;
  const el = document.getElementById('micrec-on');
  if (el) el.remove();
  const f = rec.onCap;
  rec.onCap = null;
  if (typeof f === 'function'){ try { f(); } catch(e){} }
}
/* Stop and hand back the capture for micRecSave (the take's own finish
   calls this BEFORE coachMicOff). Null when nothing was recording. */
function micRecStop(){
  const rec = micRec;
  if (!rec) return null;
  micRecTeardown(rec);
  clearTimeout(rec.timer);
  micRec = null;
  return rec.n ? rec : null;
}
// Every other exit: tear down and throw the audio away.
function micRecAbort(){
  const rec = micRec;
  if (!rec) return;
  micRecTeardown(rec);
  clearTimeout(rec.timer);
  micRec = null;
  const el = document.getElementById('micrec-on');
  if (el) el.remove();
}
/* ══ The one-note games (2026-12-07): Note Hunt 'fret', Riff Runner's Wait Mode 'rnw', Pentatonic Simon Guitar Hero 'psg' ══
   Recorded so the one-note listeners (coachSettlePitch / coachIdleTick in coach-core.js) can be replayed on real classroom audio
   (tools/mic-sim/onenote-summary.mjs says what a replay reads). Nothing here changes what a game hears or decides: each game only
   reports what it did, into a timeline on its own state (st.recLog), while its capture runs:
     'prompt'   what the game waits for from now on: `targets`, the midis it hands coachSettlePitch (its octave rule included), and the
                note's `midi`, `string`, `fret` (Riff Runner: also its `label` and `power`); `floorT` and `needSilence` as they stand
     'ok' / 'wrong'  a note coachSettlePitch settled and what the game made of it: `midi`, the pluck it was dated from (`attackT`), the
                readings that settled it, and the `floorT` the game set after it (no pluck dated before it: its cooldown or armAt)
     'skip'     the student gave up on the note (Note Hunt's and Riff Runner's Skip)
     'show' / 'demo' / 'turn'   Pentatonic Simon Guitar Hero: its playback starts (the loop stops reading the mic), each reference
                note it plays through the speakers, and the student's turn (the loop reads again, deaf until floorT)
     'level'    Note Hunt: a new round at another level, mid-take
   Times are performance.now() while logged; saved, every one (t, attackT, floorT) is on the recording's clock, the clock of every
   take's `t` (micRecStartPerf). The game's own settings come from its `fields` function, read when the take is saved.
   WHEN A TAKE IS SAVED (the most usable notes): at the 30 s cap, then and there (micRecCapEnd -> onCap), while the game plays on
   unrecorded: nothing after the cap is in the audio anyway, and a student who leaves later (the back button, another game: that
   drops a capture still running) keeps the take; else when the game ends on its own (Note Hunt's tenth note, Simon's wrong note,
   Riff Runner's last note). Riff Runner's Stop saves only after MICREC_MIN_STOPPED_SEC of audio: each student has ONE take per game
   and an accidental Stop must not replace a whole take. For the same reason a game that ends on its own in under
   MICREC_MIN_STOPPED_SEC (Simon's first note wrong) does not replace a take of at least that length this device saved
   (micRecKeepsLonger, 2026-12-07). Every other way out drops it (coachMicOff -> micRecAbort). */
const MICREC_NOTE_LOG_MAX = 400;
function micRecNoteStart(st, mode, fields){
  st.recLog = null;
  if (!micRecStart(mode)) return false;
  st.recLog = []; st.recMode = mode; st.recFields = fields;
  micRec.onCap = () => micRecNoteEnd(st, 'cap');
  return true;
}
function micRecNoteOn(st){ return !!(st && st.recLog && micRec && micRec.live && micRec.mode === st.recMode); }
/* The pluck a settled note came from, read off the listener's state BEFORE the game's judge clears it (micRecNoteLog keeps it only while
   a take runs). */
function micRecNoteHeard(st){
  return st ? { attackT: st.attackT || null, readings: (st.readings || []).map(r => Math.round(r * 100) / 100) } : null;
}
function micRecNoteLog(st, ev, heard){
  if (!micRecNoteOn(st) || st.recLog.length >= MICREC_NOTE_LOG_MAX) return;
  // playback: the loop stops reading the mic, so the next frame's gap is no frame time (micRecFrame)
  if (ev.kind === 'show') micRec.lastFrameT = 0;
  st.recLog.push(Object.assign({ t: performance.now() }, heard || {}, ev));
}
/* The red label, for a game screen that is drawn again while the take runs (Note Hunt). */
function micRecNoteBadge(mode){ return micRec && micRec.live && micRec.mode === mode ? micRecBadgeHtml() : ''; }
/* The take's end, BEFORE the game's coachMicOff: `how` is 'end' (the game ended on its own), 'stop' (Riff Runner's Stop) or 'cap'. */
function micRecNoteEnd(st, how){
  if (!st || !st.recLog || !micRec || micRec.mode !== st.recMode) return;
  const log = st.recLog;
  st.recLog = null;
  const rec = micRecStop();
  if (!rec || (how === 'stop' && rec.n / rec.srcRate < MICREC_MIN_STOPPED_SEC)) return;
  const t0 = micRecStartPerf(rec), rel = x => x == null ? null : Math.round((x - t0) * 10) / 10;
  let fields = {};
  try { fields = Object.assign({}, typeof st.recFields === 'function' ? st.recFields() : st.recFields); } catch(e){}
  const ev = log.map(e => Object.assign({}, e, 'attackT' in e ? { attackT: rel(e.attackT) } : {}, 'floorT' in e ? { floorT: rel(e.floorT) } : {}));
  let i = 0;
  micRecSave(rec, {
    /* A game that ended on its own after a short run (Simon's first note wrong: 2 s) keeps a longer take saved before it
       (micRecKeepsLonger, read when the save runs, after any save still uploading). Jonathan was asked (2026-12-07 review,
       item 3) and had not answered; keeping the longer take is the default until he says otherwise. */
    keepLonger: how === 'end',
    fields: Object.assign(fields, { game: rec.mode, ended: how, eventTimes: 'page (performance.now() when the game read the frame; no mic delay taken off)',
      /* the listeners' numbers the take was heard with (coach-core.js), so a replay can tell a take made under another rule */
      listener: { pitchGate: COACH_PITCH_GATE, onsetRatio: CHK_ONSET_RATIO, hfRatio: CHK_HF_RATIO, refractMs: COACH_ONSET_REFRACT,
        attackSkipMs: COACH_ATTACK_SKIP, standout: COACH_STANDOUT, standoutTarget: COACH_STANDOUT_TARGET, ownMs: COACH_OWN_MS, ownFloor: COACH_OWN_FLOOR } }),
    expected: ev.filter(e => e.kind === 'prompt').map(e => Object.assign({ i: i++ }, e)),
    events: ev.filter(e => e.kind !== 'prompt')
  });
}
/* The recording's start on the performance.now() clock (when its first sample was on the page, where the game's analyser reads it), so a
   take's saved times line up with its audio. Since 2026-11-16 (recClock 2): the earliest, over every buffer, of "now less the samples
   captured so far" (startMin): within one audio burst (2-23 ms) of the truth while the device clock keeps pace with performance.now()
   (tools/mic-sim/micrec-clock.mjs); early by drift x the take's length when it runs fast (500 ppm over 60 s: about 28 ms, still nearer
   than micRecStartPerfV1, the estimate before, which stays for a capture with no buffer timing; recClockShiftMs saves the gap). */
function micRecStartPerf(rec){
  return rec.startMin != null ? rec.startMin : micRecStartPerfV1(rec);
}
/* Every take saved before 2026-11-16: the first buffer's playbackTime taken as the end of its input, mapped through (perf0, ctx0) read at
   micRecStart. Chromium's playbackTime is when the OUTPUT buffer plays, one buffer (4096 samples: 85 ms at 48 kHz) after the input ended,
   plus the first handler's delay; and a context whose device has not started yet reads currentTime 0, which puts the stamp early by that
   wait. On the 46 take summaries (replayed through the real game code): 92 ms late on the median take, about 130 ms early on 2 of 43. */
function micRecStartPerfV1(rec){
  const firstEnd = rec.firstPlay != null ? rec.firstPlay : rec.ctx0;
  return rec.perf0 + (firstEnd - rec.ctx0) * 1000 - 4096 / rec.srcRate * 1000;
}
// Box-filtered resample to MICREC_RATE (or `rate`: the teacher's test take keeps the mic's own), as 16-bit little-endian PCM.
function micRecPcm16(rec, rate){
  const all = new Float32Array(rec.n);
  let o = 0;
  rec.bufs.forEach(b => { all.set(b, o); o += b.length; });
  const ratio = rec.srcRate / (rate || MICREC_RATE);
  const outN = Math.floor(rec.n / ratio);
  const out = new Int16Array(outN);
  for (let i = 0; i < outN; i++){
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let k = a; k < b && k < all.length; k++) s += all[k];
    const v = Math.max(-1, Math.min(1, s / (b - a)));
    out[i] = v < 0 ? v * 32768 : v * 32767;
  }
  return out;
}
/* What the browser really gave the mic: the
   site asks for echo cancellation, noise suppression, automatic gain and
   voice isolation off (coachAcquireMicInner), but Chromium on ChromeOS may
   force automatic gain on whatever a page asks. Saved with each take as one
   map, `micSettings`, so a take made with processing on can be told apart.
   Only these keys, and only a true/false or a number (Firestore refuses
   `undefined`, and a browser may leave any of them out). Nothing that names
   the device: getSettings() also returns deviceId and groupId, which stay
   behind; the device is already in micLabel (micRecMicName). null when the
   browser reports none of them. */
const MICREC_SETTING_KEYS = ['echoCancellation', 'noiseSuppression', 'autoGainControl', 'voiceIsolation', 'sampleRate', 'channelCount', 'latency'];
function micRecTrackSettings(stream){
  try {
    const tr = stream && stream.getAudioTracks()[0];
    const got = tr && typeof tr.getSettings === 'function' ? tr.getSettings() : null;
    if (!got) return null;
    const out = {};
    MICREC_SETTING_KEYS.forEach(k => {
      const v = got[k];
      if (typeof v === 'boolean' || (typeof v === 'number' && isFinite(v))) out[k] = v;
    });
    return Object.keys(out).length ? out : null;
  } catch(e){ return null; }
}
/* Save a stopped capture with the take's metadata. Times in `meta` are
   performance.now() values; they are made relative to the recording's
   start here. Quiet on failure — a lost recording costs the student
   nothing. */
/* Saves run one after another: two takes in quick succession write the
   same chunk docs, and overlapping writes could splice them together. */
let micRecSaving = Promise.resolve();
/* The mic's device label can carry its owner's name ("Maria's AirPods",
   "AirPods de María"). Keep the device, drop the owner — BEFORE upload.
   Same rule, same two regexes, as teacher.js micEvalMicName (which cleans
   it again for display, and documents why the Spanish strip is
   case-sensitive); change one and change the other. */
function micRecMicName(label){
  return String(label || '')
    .replace(/^.*?['’]s\s+/i, '')
    .replace(/\s+de\s+\p{Lu}[^\s()]*(?:\s+\p{Lu}[^\s()]*)*/gu, '');
}
/* The length of each take this device saved, by take id (<uid>-<mode>): { id: seconds } in localStorage, per device like
   micRecSaved (the uid is in the id, so the next student on a shared Chromebook has ids of their own). A take shorter than
   MICREC_MIN_STOPPED_SEC never replaces one of at least that length; a take of that length or more always saves. */
const MICREC_SEC_KEY = 'micRecSavedSec';
function micRecSavedSec(){
  try { const v = JSON.parse(localStorage.getItem(MICREC_SEC_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  catch(e){ return {}; }
}
function micRecKeepsLonger(rec){
  if (!rec || !rec.n || !currentUser || rec.n / rec.srcRate >= MICREC_MIN_STOPPED_SEC) return false;
  const had = micRecSavedSec()[currentUser.uid + '-' + rec.mode];
  return typeof had === 'number' && had >= MICREC_MIN_STOPPED_SEC;
}
function micRecSave(rec, meta){
  micRecSaving = micRecSaving.then(() => micRecSaveNow(rec, meta)).catch(() => {});
  return micRecSaving;
}
async function micRecSaveNow(rec, meta){
  if (!rec || !rec.n || IS_TEACHER_MODE || !currentUser) return;
  const t0 = micRecStartPerf(rec);
  const rel = x => x == null ? null : Math.round((x - t0) * 10) / 10;
  const doc = Object.assign({}, meta.fields);
  doc.expected = (meta.expected || []).map(e => Object.assign({}, e, { t: rel(e.t) }));
  doc.events = (meta.events || []).map(e => Object.assign({}, e, { t: rel(e.t) }));
  /* Power Chord Switch: the tempo changes made while playing (ccLiveBpm), on the same clock; the field is left out when there were none. */
  if (meta.tempoChanges && meta.tempoChanges.length) doc.tempoChanges = meta.tempoChanges.map(e => Object.assign({}, e, { t: rel(e.t) }));
  /* No name on a take: the uid alone ties it to the student; the console looks the name up on its roster (teacherMicWho). */
  Object.assign(doc, {
    uid: currentUser.uid,
    period: (typeof periodOverride !== 'undefined' && periodOverride) || (typeof studentPeriod !== 'undefined' && studentPeriod) || '',
    mode: rec.mode,
    micLatencyMs: coachMicLatencyMs(),
    sampleRate: MICREC_RATE,
    srcSampleRate: rec.srcRate,
    durationSec: Math.round(rec.n / rec.srcRate * 100) / 100,
    micLabel: micRecMicName(rec.track),
    userAgent: (navigator.userAgent || '').slice(0, 300),
    frameMeanMs: rec.frames ? Math.round(rec.frameSum / rec.frames * 10) / 10 : null,
    frameMaxMs: Math.round(rec.frameMax * 10) / 10,
    lang: typeof getLang === 'function' ? getLang() : ''
  });
  if (rec.settings) doc.micSettings = rec.settings;   // left out when the browser reported none (micRecTrackSettings)
  /* The start the times rest on (micRecStartPerf): recClock 2 and the old estimate less the new one (old t = t - shift); neither field on a
     take timed by the old estimate. */
  if (rec.startMin != null){
    const shift = Math.round((micRecStartPerfV1(rec) - rec.startMin) * 10) / 10;
    doc.recClock = 2;
    if (isFinite(shift)) doc.recClockShiftMs = shift;
  }
  const pcm = micRecPcm16(rec);
  if (isLookOnlyUser()){
    if (micRecLocal()){ micRecLocalOffer(doc, pcm, rec); return; }   // local recording mode: files, never Firestore
    console.info('[micRec] dev bypass — not uploading', doc, pcm.length + ' samples'); return;
  }
  if (meta.keepLonger && micRecKeepsLonger(rec)) return;
  let stage = 'save';   // 'count' once the take itself is written: a counter failure must not read as a lost take
  try {
    if (typeof ensureDb === 'function') await ensureDb();
    if (!db) return;
    const id = currentUser.uid + '-' + rec.mode;
    const ref = db.collection('micTakes').doc(id);
    const bytes = new Uint8Array(pcm.buffer);
    const nChunks = Math.ceil(bytes.length / MICREC_CHUNK);
    for (let i = 0; i < nChunks; i++){
      await ref.collection('chunks').doc(String(i)).set({ i,
        pcm: firebase.firestore.Blob.fromUint8Array(bytes.subarray(i * MICREC_CHUNK, (i + 1) * MICREC_CHUNK)) });
    }
    doc.chunks = nChunks;
    doc.bytes = bytes.length;
    doc.savedAt = firebase.firestore.FieldValue.serverTimestamp();
    await ref.set(doc);
    try { const sec = micRecSavedSec(); sec[id] = doc.durationSec; localStorage.setItem(MICREC_SEC_KEY, JSON.stringify(sec)); } catch(e){}
    // Count it once per take id (an overwrite of the same student's game
    // is not a new take). Remembered on this device, so a second device
    // can over-count by one — the quota only decides when asking stops.
    stage = 'count';
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem('micRecSaved') || '[]'); } catch(e){}
    if (saved.indexOf(id) < 0){
      const cRef = db.collection('micTakesMeta').doc('count');
      await db.runTransaction(async tx => {
        const c = await tx.get(cRef);
        if (c.exists) tx.update(cRef, { n: (c.data().n || 0) + 1 });
        else tx.set(cRef, { n: 1 });
      });
      micTakesCount++;
      saved.push(id);
      try { localStorage.setItem('micRecSaved', JSON.stringify(saved)); } catch(e){}
    }
  } catch(e){
    console.warn(stage === 'count' ? '[micRec] take saved, take counter failed' : '[micRec] save failed', e);
    /* Seen by the teacher in Tools -> Error log (SITE_ERRORS, anonymous): the game, the error's code and the field Firestore names; never
       the error's own text, which carries the document path (the uid). Nothing is shown to the student. */
    try { const f = /in field ([\w.`[\]]+)/.exec(String(e && e.message || '')); if (typeof SITE_ERRORS !== 'undefined') SITE_ERRORS.report('error', { message: (stage === 'count' ? '[micRec] take saved, counter failed: ' : '[micRec] save failed: ') + rec.mode + ' ' + String((e && (e.code || e.name)) || 'error').slice(0, 40) + (f ? ' in field ' + f[1] : '') }); } catch(_){}
  }
}

/* ══════════ TEST TAKES (#test-takes, 2026-12-14) ══════════
   The teacher's own page for recording KNOWN open-chord takes in Change Up, so its chord check can be measured in a quiet room on a
   real guitar with the answer known (tools/mic-sim/cu-takes.mjs scores them). Ten rows: five kinds of playing on two loops. Record
   plays ONE round of Change Up (coach-chords.js ccTestStart: every 2 beats, 60 BPM, the row's loop) and records it the way the games
   record (micRecStart('cu'): the raw mic, the red label, the 30 s cap); Save downloads the take as two files,
   take-cu-<kind>-<loop>-<YYYYMMDD-HHMMSS>.wav and .json, and the intake is ONE command on his Mac (tools/mic-sim/local-takes-in.mjs).
     WHO: only the teacher's own sign-in (testTakesAllowed, app/shell.js: his email, never a guest or the dev bypass on the real site;
     on this computer's own host the dev bypass too, for the smoke). Anyone else typing #test-takes gets what any unknown address
     gives (routeExploreHash), and nothing records: micRecTestOn reads the same test, the address and a running test round at call time.
     NOTHING LEAVES THE DEVICE: no upload, no Firestore, no micTakes document or count, nothing of the page's own in localStorage or
     sessionStorage (turning the mic on sets the device's gc-mic-ok flag, coachMicOkSet, and his practice minutes count, as in any mic
     game: neither holds anything of a take); the takes live in this page's memory (blob links) until a reload, and a sign-in that may not open the page drops them
     (testTakesClosePanel(true)). No consent question: it is the teacher's own audio. checks.mjs (1eh, "TEST TAKES") pins all of it.
     English only, like the local-recording box: no student ever sees it. */
const TT_LOOPS = [{ id: 'loop1', chords: ['G', 'D', 'Em', 'C'] }, { id: 'loop2', chords: ['Am', 'Dm', 'C', 'F'] }];
/* `want`: what the game should say for every change of the kind (the answer key; tools/mic-sim/cu-takes.mjs reads answerKey). */
const TT_KINDS = [
  { key: 'right',  line: 'Play the chord shown.', want: 'right' },
  { key: 'soft',   line: 'Play the chord shown, softly, with your thumb.', want: 'right' },
  { key: 'allSix', line: 'Play the chord shown, strumming all six strings.', want: 'right' },
  { key: 'ahead',  line: 'At each change, play the chord after the one shown.', want: 'wrong chord' },
  { key: 'behind', line: 'At each change, keep the chord you just had: play each chord one change late.', want: 'wrong chord' }
];
const TT_ROWS = TT_LOOPS.flatMap(loop => TT_KINDS.map(kind => ({ loop, kind })));
let ttTakes = {};      // row index -> { base, wav, json, sec, heard, saved }: this page load only
let ttRun = null;      // { row, tt } while a row's round is starting or running
let ttCheck = 'nine'; // which chord check the next round uses: 'nine' (coach-opencheck.js, what students have since 2026-12-21) or 'today' (the old vote, to compare)
let ttNote = '';       // one line over the list: why the last take was not kept
function ttLoopText(loop){ return loop.chords.join(' – '); }
/* A round starting or running, a take not saved yet, or one saved under TT_SAVE_HOLD_MS ago (Chrome may still be asking whether
   the site may download several files, holding the .json back): the site update's reload waits for it (app/start.js busyReason, at most its 5 minutes). Never a leave-page question: Sign out and the account-swap reloads must always go through, or the next
   person on a shared Chromebook would inherit this page's state (review round 2, 2026-12-14; checks 1gi bans it here). */
const TT_SAVE_HOLD_MS = 60 * 1000;
function testTakesBusy(){ const now = Date.now(); return !!ttRun || Object.keys(ttTakes).some(k => !ttTakes[k].saved || now - (ttTakes[k].savedAt || 0) < TT_SAVE_HOLD_MS); }
/* Recording is wanted for a test take only while ITS round runs on this page, for the teacher (micRecWanted). */
function micRecTestOn(){
  try {
    return !!ttRun && typeof testTakesAllowed === 'function' && testTakesAllowed() && exploreHashBase(location.hash) === '#test-takes' &&
      typeof cc !== 'undefined' && !!cc && cc.testTake === ttRun.tt;
  } catch(e){ return false; }
}
function micRecTestBadgeHtml(){
  return '<div class="micrec-on" id="micrec-on"><span class="micrec-dot"></span>Recording</div>';
}
function ttScreen(){
  let s = document.getElementById('test-takes-screen');
  if (s) return s;
  const games = document.getElementById('games-screen');
  s = document.createElement('div');
  s.className = 'games-screen tt-screen'; s.id = 'test-takes-screen'; s.hidden = true;
  s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Test takes');
  s.innerHTML = '<div class="games-shell"><div class="games-topbar"><div class="games-topbar-btns">' +
    '<button type="button" class="games-exit" id="tt-exit" onclick="testTakesExit()">&larr; Main site</button></div>' +
    '<div class="games-logo" role="heading" aria-level="2">Test takes</div></div>' +
    '<div class="games-stage"><div class="games-panel" id="test-takes-panel"></div></div></div>';
  if (games && games.parentNode) games.parentNode.insertBefore(s, games.nextSibling); else document.body.appendChild(s);
  return s;
}
function openTestTakesScreen(){
  if (typeof testTakesAllowed !== 'function' || !testTakesAllowed()) return;
  const s = ttScreen();
  if (s.hasAttribute('hidden')){
    coachClose();
    coachEvictTuner();
    s.removeAttribute('hidden');
    if (typeof syncExploreNav === 'function') syncExploreNav();
    const x = document.getElementById('tt-exit');
    if (x) x.focus();
  }
  testTakesRender();
}
/* Closed by the router when the address leaves #test-takes, with `drop` when the signed-in account may not open it: the round stops and,
   with `drop`, the takes go too (a shared Chromebook's next account must never find the teacher's takes). */
function testTakesClosePanel(drop){
  if (ttRun) testTakesAbort(true);
  if (drop) testTakesDrop();
  const s = document.getElementById('test-takes-screen');
  if (!s || s.hasAttribute('hidden')) return;
  s.setAttribute('hidden', '');
  const p = document.getElementById('test-takes-panel');
  if (p) p.innerHTML = '';
  if (typeof syncExploreNav === 'function') syncExploreNav();
}
function testTakesPickCheck(v){ if (!ttRun && (v === 'today' || v === 'nine')){ ttCheck = v; testTakesRender(); } }
function testTakesExit(){ if (typeof exitOverlayHash === 'function') exitOverlayHash(); }
function testTakesDrop(){
  Object.keys(ttTakes).forEach(k => { try { URL.revokeObjectURL(ttTakes[k].wav); URL.revokeObjectURL(ttTakes[k].json); } catch(e){} });
  ttTakes = {}; ttNote = ''; ttCheck = 'nine';
}
function testTakesRender(){
  const p = document.getElementById('test-takes-panel');
  if (!p || ttRun) return;
  const done = TT_ROWS.filter((r, i) => ttTakes[i] && ttTakes[i].saved).length;
  const rows = TT_ROWS.map((r, i) => {
    const x = ttTakes[i];
    /* Saved: the two files again, one link each (a single download Chrome never blocks), in case it blocked the second of the pair */
    const files = x && x.saved ? ` · if a file is missing from Downloads: <a href="${x.wav}" download="${escHtml(x.base)}.wav">sound (.wav)</a>, <a href="${x.json}" download="${escHtml(x.base)}.json">details (.json)</a>` : '';
    const heard = x ? `<span class="tt-heard">${x.check === 'nine' ? 'New check' : 'The game'} said: ${x.heard.ok} right · ${x.heard.off} wrong chord · ${x.heard.miss} no strum (${x.sec} s)${x.sounded ? ` · sounded like another chord: ${escHtml(x.sounded)}` : ''}${x.byVote ? ` · ${x.byVote} decided by today's check (the new one had no sound to judge)` : ''}${files}</span>` : '';
    const acts = !x ? `<button type="button" class="coach-start tt-rec" onclick="testTakesRecord(${i})">&#x25CF; Record</button>`
      : (x.saved ? `<span class="tt-tick">&#x2714; Saved</span>` : '') +
        `<button type="button" class="${x.saved ? 'tp-btn' : 'coach-start'} tt-save" onclick="testTakesSave(${i})">Save${x.saved ? ' again' : ''} (2 files)</button>` +
        `<button type="button" class="tp-btn tt-rec" onclick="testTakesRecord(${i})">Record again</button>`;
    return `<li class="tt-row${x && x.saved ? ' tt-done' : ''}"><span class="tt-n">${i + 1}.</span><span class="tt-loop">${escHtml(ttLoopText(r.loop))}</span>` +
      `<div class="tt-what"><span class="tt-line">${escHtml(r.kind.line)}</span> <span class="tt-want">The game should say: ${escHtml(r.kind.want)}</span></div>` +
      `<div class="tt-act">${acts}</div>${heard}</li>`;
  }).join('');
  p.innerHTML = `<div class="tt-page">
    <p class="tt-quiet"><b>Quiet room:</b> no fan, no music, no talking. Tune first. Laptop on the desk, as students use it. Strum on every click.</p>
    <p class="tt-how">Change Up, open chords, a change every 2 beats at 60 BPM. <b>Record</b> plays one round (11 changes, about 30 seconds) and records it; then <b>Save</b> downloads the take as two files, the sound and its details. The first time, Chrome asks whether this site may download several files: say Allow. Nothing is uploaded. The takes stay on this page only until it is reloaded, so save each one. ${done} of ${TT_ROWS.length} saved.</p>
    ${ttNote ? `<p class="tt-note" role="status">${escHtml(ttNote)}</p>` : ''}
    <div class="tt-check" role="group" aria-label="Chord check"><span>Chord check:</span>${[['nine', 'New check (what students have)'], ['today', 'Old check (the vote, before 12-21)']].map(([v, l]) =>
      `<button type="button" class="${ttCheck === v ? 'coach-start' : 'tp-btn'}" data-check="${v}" aria-pressed="${ttCheck === v}" onclick="testTakesPickCheck('${v}')">${l}</button>`).join('')}</div>
    <ol class="tt-list">${rows}</ol>
    <p class="tt-cmd">Then copy the downloaded files into one folder on your Mac (on a shared Chromebook, delete them from its Downloads afterwards), and in the guitar-class folder run:<br><code>node tools/mic-sim/local-takes-in.mjs &lt;the folder&gt;</code></p>
  </div>`;
}
/* One row's round: the page gives way to Change Up's own count-in and play screen (ccTestStart). Still inside the click, so the mic prompt can open. */
function testTakesRecord(i){
  const r = TT_ROWS[i], p = document.getElementById('test-takes-panel');
  if (!r || !p || ttRun || typeof testTakesAllowed !== 'function' || !testTakesAllowed()) return;
  if (ttCheck === 'nine' && typeof ocJudge !== 'function'){ ttNote = 'The new check did not load: reload this page, then try again.'; testTakesRender(); return; }
  const tt = { row: i, kind: r.kind.key, loop: r.loop.id, chords: r.loop.chords.slice(), check: ttCheck };
  ttRun = { row: i, tt };
  ttNote = '';
  p.innerHTML = `<div class="tt-run"><div class="tt-run-head">Take ${i + 1} of ${TT_ROWS.length} · ${escHtml(ttLoopText(r.loop))} · <b>${escHtml(r.kind.line)}</b></div>` +
    `<div id="cc-body"></div><button type="button" class="tp-btn tt-cancel" onclick="testTakesAbort()">Cancel this take</button></div>`;
  ccTestStart(tt);
}
/* Cancel (the button, the router): the round stops and its capture is dropped (ccStop -> coachMicOff -> micRecAbort). */
function testTakesAbort(quiet){
  if (ttRun){ ttRun = null; if (!quiet) ttNote = 'Take cancelled: nothing was kept.'; }
  if (typeof cc !== 'undefined' && cc && cc.testTake) ccStop();
  testTakesRender();
}
/* The round went away without finishing (coach-chords.js ccStop): the tab was hidden, the mic was taken, the panel was closed. */
function testTakesStopped(tt){
  if (!ttRun || ttRun.tt !== tt) return;
  ttRun = null;
  ttNote = 'The take stopped before the round ended (the tab was hidden, or something else took the microphone): nothing was kept. Press Record to play it again.';
  testTakesRender();
}
function testTakesSay(msg){ if (msg) ttNote = String(msg); testTakesRender(); }
/* The round's end (coach-chords.js ccFinish). `rec` / `meta`: the stopped capture and what ccRecMeta says, or null when nothing was kept;
   `why` then: 'short' (stopped before the round's end: only a whole round is kept, so no unplayed change reads as "no strum")
   or 'norec' (the recording never started). */
function testTakesRoundEnd(tt, rec, meta, why){
  if (!ttRun || ttRun.tt !== tt){ ccStop(); return; }
  ttRun = null;
  if (rec && meta && typeof testTakesAllowed === 'function' && testTakesAllowed()){
    const d = new Date(), doc = micRecTestDoc(rec, meta, tt, d), old = ttTakes[tt.row];
    if (old){ try { URL.revokeObjectURL(old.wav); URL.revokeObjectURL(old.json); } catch(e){} }
    const heard = { ok: 0, off: 0, miss: 0 };
    (doc.expected || []).forEach(e => { heard[e.verdict === 'ok' ? 'ok' : e.verdict === 'off' ? 'off' : 'miss']++; });
    ttTakes[tt.row] = { base: doc.wav.replace(/\.wav$/, ''), sec: Math.round(doc.durationSec), heard, saved: false, check: tt.check,
      sounded: (doc.expected || []).filter(e => e.verdict === 'off' && e.heard && e.heard !== e.to).map(e => `${e.from} to ${e.to}, ${e.heard}`).join('; '),
      byVote: (doc.expected || []).filter(e => e.byVote).length,
      wav: URL.createObjectURL(micRecWavBlob(micRecPcm16(rec, doc.sampleRate), doc.sampleRate)),
      json: URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })) };
  } else ttNote = why === 'norec' ? 'The recording did not start (the microphone was busy): nothing was kept. Press Record to play it again.'
    : 'That take was stopped before the round ended: nothing was kept. Press Record to play it again.';
  ccStop();
  testTakesRender();
}
/* The take document: what micRecSaveNow would write for a student's take (the same fields, times on the recording's clock), WITHOUT the
   uid, name, email or period, plus the answer key and the marks local-takes-in.mjs reads. Built here, not in micRecSaveNow, so the
   students' save path is not touched. */
/* Every look the game took at the sound (2026-12-18): evenly spaced frames reproduced only 85% of the first ten takes' verdicts, because
   the audio reaches the page in lumps, so a look's clock time does not say which sound it saw. Three lists, one entry a look:
     t    the look's time, ms on the take's clock;
     ctx  the mic's own audio clock at that look, in samples since the capture started (which sound was the newest);
     hf   the difference level the game read (coachHfRms), by which tools/mic-sim/cu-takes.mjs lines `ctx` up with the recording and
          proves the replay looks at the same sound. */
function micRecTestLooks(rec, rel){
  const L = rec.looks || [];
  return { t: L.map(x => rel(x[0])), ctx: L.map(x => Math.round((x[1] - rec.ctx0) * rec.srcRate)), hf: L.map(x => Number(x[2].toPrecision(5))) };
}
function micRecTestDoc(rec, meta, tt, d){
  const t0 = micRecStartPerf(rec), rel = x => x == null ? null : Math.round((x - t0) * 10) / 10, p2 = n => String(n).padStart(2, '0');
  const base = `take-cu-${tt.kind}-${tt.loop}-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  const doc = Object.assign({}, meta.fields);
  doc.expected = (meta.expected || []).map(e => Object.assign({}, e, { t: rel(e.t) }));
  doc.events = (meta.events || []).map(e => Object.assign({}, e, { t: rel(e.t) }));
  if (meta.tempoChanges && meta.tempoChanges.length) doc.tempoChanges = meta.tempoChanges.map(e => Object.assign({}, e, { t: rel(e.t) }));
  Object.assign(doc, {
    mode: rec.mode,
    micLatencyMs: coachMicLatencyMs(),
    sampleRate: rec.srcRate,   // the mic's own rate, not MICREC_RATE: the replay then works from the very sound the game heard
    srcSampleRate: rec.srcRate,
    durationSec: Math.round(rec.n / rec.srcRate * 100) / 100,
    micLabel: micRecMicName(rec.track),
    userAgent: (navigator.userAgent || '').slice(0, 300),
    frameMeanMs: rec.frames ? Math.round(rec.frameSum / rec.frames * 10) / 10 : null,
    frameMaxMs: Math.round(rec.frameMax * 10) / 10,
    lang: typeof getLang === 'function' ? getLang() : ''
  });
  if (rec.settings) doc.micSettings = rec.settings;
  if (rec.startMin != null){
    const shift = Math.round((micRecStartPerfV1(rec) - rec.startMin) * 10) / 10;
    doc.recClock = 2;
    if (isFinite(shift)) doc.recClockShiftMs = shift;
  }
  doc.looks = micRecTestLooks(rec, rel);
  ['uid', 'name', 'email', 'period'].forEach(k => { delete doc[k]; });
  return Object.assign(doc, { answerKey: tt.kind, loop: tt.loop, loopChords: tt.chords.join('-'), testTake: true, localTake: true, chordCheck: tt.check === 'nine' ? 'nine' : 'today',
    wav: base + '.wav', savedAtLocal: d.toISOString() });
}
/* Save: both files with one click (two downloads from this page's memory; Chrome asks once whether the site may download several). */
function testTakesSave(i){
  const x = ttTakes[i];
  if (!x || typeof testTakesAllowed !== 'function' || !testTakesAllowed()) return;
  [[x.wav, x.base + '.wav'], [x.json, x.base + '.json']].forEach(([href, name]) => {
    const a = document.createElement('a');
    a.href = href; a.download = name; a.hidden = true;
    document.body.appendChild(a); a.click(); a.remove();
  });
  x.saved = true;
  x.savedAt = Date.now();
  testTakesRender();
}
