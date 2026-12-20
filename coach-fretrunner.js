/* ════════════════════════════════════════════════════════════════════
   NOTE RUNNER: FRETBOARD — Note Runner with the notes shown on a guitar
   neck instead of as fret numbers (Jonathan, 2026-12-13: "use the code
   for fretboard animation to make a note runner version of the game with
   the fretboard view instead of the fret number"). Built ON Note Runner,
   the way the Finger Gym is (coach-more.js): the game puts `fb: true` and
   its own level object (`lv`) on the shared `nr` state and renders into
   the same #nr-body, so the count-in, the mic grading (onset + YIN, the
   mic offset) and the results maths are Note Runner's own code. The hooks
   in coach-noterunner.js are nrGen()'s `lv.fb` branch, nrRenderReady()'s
   and nrRenderPlay()'s redirects, the neck frame and the lap line in
   nrLoop(), no recording in nrStart(), and the early return in nrFinish().

   The screen is the neck with the notes falling onto it (Jonathan,
   2026-12-13: the first version kept Note Runner's scrolling track over a
   smaller neck, "it's confusing now. a fretboard only version would be
   good"; then "is there a way for the notes to be coming towards the user?
   like guitar hero?", and of two drawings he picked "Falling notes"). Above
   the neck (trainerFretboardSvg(), the same drawing as the hidden Fretboard
   Animation view) each fret has a faint column; every note falls straight
   down its fret's column, FB_FALL.beats ahead of its beat, and lands on its
   string ON its beat, where it grows for a moment (the Fretboard
   Animation's pulse; none with reduced motion) and then goes. A note is the
   Animation's purple dot (an open string carries a white O), fainter the
   farther it has to fall, and nothing else is drawn. The count-in and the
   four beat dots over the neck keep the time. The stage keeps the id
   nr-track, which nrLoop() looks for, and holds Note Runner's count-in
   digit and combo pop.

   Steps (Jonathan, 2026-12-13: "will it get progressively harder?", "like it
   will show some notes in a riff, skipping some to build the player up?"):
   each level is played in up to three steps, FB_STEPS: only the notes on
   beats 1 and 3, then every note on a beat, then every note. A step that
   would play the same notes as the next one is left out (Seven Nation Army
   is all on the beat: two steps). 80% offers the next step; every step is
   open.

   Levels (Jonathan, 2026-12-13: "use the songs we have on the site and
   notes from the Em and Am pentatonic scales to start with"): the Em
   pentatonic in open position and the Am pentatonic at fret 5, each up and
   down and then as mixed notes, and the four class-song riffs Riff Runner
   plays (RN_SONGS, coach-runner.js: read from the site's own journey
   pages). Every level is open. Nothing is saved: no bests, no XP, no
   recording (a Note Runner take would overwrite the student's own).
   ════════════════════════════════════════════════════════════════════ */

/* Each scale as [string, fret], low to high (string 6 = low E). */
const FB_EM_PENTA = [[6,0],[6,3],[5,0],[5,2],[4,0],[4,2],[3,0],[3,2],[2,0],[2,3],[1,0],[1,3]];
const FB_AM_PENTA = [[6,5],[6,8],[5,5],[5,7],[4,5],[4,7],[3,5],[3,7],[2,5],[2,8],[1,5],[1,8]];
/* Up the scale and back down to the root, one note a beat, and one beat of
   rest at the end: 12 + 11 + 1 = 24 beats, 6 bars. */
const FB_RUN_BARS = 6;
const FB_LEVELS = [
  { id: 'em-run', nameKey: 'games.fb.lv.emRun', metaKey: 'games.fb.meta.em', scale: FB_EM_PENTA, run: true, bpm: 66, bars: FB_RUN_BARS },
  { id: 'em-mix', nameKey: 'games.fb.lv.emMix', metaKey: 'games.fb.meta.em', scale: FB_EM_PENTA, tiers: ['q'], bpm: 66, bars: 4 },
  { id: 'am-run', nameKey: 'games.fb.lv.amRun', metaKey: 'games.fb.meta.am', scale: FB_AM_PENTA, run: true, bpm: 66, bars: FB_RUN_BARS },
  { id: 'am-mix', nameKey: 'games.fb.lv.amMix', metaKey: 'games.fb.meta.am', scale: FB_AM_PENTA, tiers: ['q'], bpm: 66, bars: 4 }
].concat(RN_SONGS.map(song => ({ id: 'song-' + song.id, song, bpm: song.bpm,
    bars: song.loopBeats * song.laps / 4 }))).map(l => ({ fb: true, ...l }));
/* How long a landed note stays on the neck after its beat, in beats (or half
   the gap to the next note, when that is shorter); the line under the neck
   names a note until then too. */
const FB_HOLD_BEATS = 0.35;
/* The fall: a note appears `beats` before its beat, `units` (the neck
   drawing's own units; the neck is 200 tall) above the neck, drawn at
   `farAlpha` there and `nearAlpha` just before it lands, and `size` of a
   landed dot all the way down, so a note passing over other strings never
   looks fretted there (the Fretboard Animation's rule for a gliding dot).
   It lands full size and solid. */
const FB_FALL = Object.freeze({ beats: 4, units: 150, farAlpha: 0.3, nearAlpha: 0.7, size: 0.7 });
/* The steps, easiest first: which notes each one keeps (beats count from the round's start; beat 0 is a bar's 1). */
const FB_STEPS = [
  { id: 'strong', keep: b => Number.isInteger(b) && b % 2 === 0 },
  { id: 'beat',   keep: b => Number.isInteger(b) },
  { id: 'all',    keep: () => true }
];
/* On its beat the purple dot grows by `grow` and shrinks back over `ms`: the Fretboard Animation's pulse (0.35, 0.18 s). */
const FB_PULSE = Object.freeze({ grow: 0.35, ms: 180 });

function fbIsSong(lv){ return !!lv.song; }
function fbName(lv){ return lv.song ? lv.song.title : t(lv.nameKey); }

/* One round's notes for the level's step (lv.step, an FB_STEPS id; the last
   step when none), in time order: { string, fret, midi, beat, dur }. */
function fbGen(lv){
  const st = FB_STEPS.find(x => x.id === lv.step) || FB_STEPS[FB_STEPS.length - 1];
  return fbGenAll(lv).filter(n => n.rest || st.keep(n.beat));
}
/* The steps this level has: a step is left out when it keeps the same notes as the next one. */
function fbSteps(lv){
  const all = fbGenAll(lv).filter(n => !n.rest);
  const counts = FB_STEPS.map(st => all.filter(n => st.keep(n.beat)).length);
  return FB_STEPS.filter((st, i) => i === FB_STEPS.length - 1 || (counts[i] > 0 && counts[i] < counts[i + 1]));
}
function fbStepName(lv, id){ return t(id === 'all' ? (lv.song ? 'games.fb.step.allRiff' : 'games.fb.step.allScale') : 'games.fb.step.' + id); }
/* Every note of one round, in time order. */
function fbGenAll(lv){
  const note = (p, beat, dur) => ({ string: p[0], fret: p[1], midi: STRING_OPEN_MIDI[p[0]] + p[1], beat, dur });
  if (lv.song){
    const song = lv.song, out = [];
    for (let lap = 0; lap < song.laps; lap++)
      song.notes.forEach(n => out.push(note(n, lap * song.loopBeats + n[2], 1)));
    out.sort((a, b) => a.beat - b.beat);
    /* A note lasts until the next one (at most a bar), so a long note gets Note Runner's tail. */
    out.forEach((n, i) => {
      const end = i + 1 < out.length ? out[i + 1].beat : song.loopBeats * song.laps;
      n.dur = Math.max(0.25, Math.min(4, end - n.beat));
    });
    return out;
  }
  const sc = lv.scale;
  if (lv.run){
    const out = [];
    for (let i = 0; i < sc.length * 2 - 1; i++) out.push(note(sc[i < sc.length ? i : 2 * sc.length - 2 - i], i, 1));
    return out;
  }
  /* Mixed notes: a walk through the scale in steps of one to three notes,
     never the same note three times running, from anywhere in the scale. */
  const out = [];
  let idx = Math.floor(Math.random() * sc.length), same = 0;
  for (let b = 0; b < lv.bars; b++){
    const tier = NR_RHYTHMS[lv.tiers[Math.min(lv.tiers.length - 1, Math.floor(b * lv.tiers.length / lv.bars))]];
    const pat = tier.patterns[Math.floor(Math.random() * tier.patterns.length)];
    (pat.rests || []).forEach(beat => out.push({ rest: true, beat: b * 4 + beat }));
    pat.ev.forEach(ev => {
      out.push(note(sc[idx], b * 4 + ev[0], ev[1]));
      /* Every place a step can reach; after one repeat, the same note is not among them. */
      const moves = [...new Set([1, -1, 2, -2, 3, -3, 0].map(d => Math.max(0, Math.min(sc.length - 1, idx + d))))]
        .filter(j => same < 1 || j !== idx);
      const next = moves[Math.floor(Math.random() * moves.length)];
      same = next === idx ? same + 1 : 0;
      idx = next;
    });
  }
  out.sort((a, b) => a.beat - b.beat);
  return out;
}

/* "Frets 0 to 3 · 23 notes · 66 BPM" (the notes of the step lv.step, or of the whole level). */
function fbMeta(lv){
  const notes = fbGen(lv).filter(n => !n.rest).length;
  return [lv.song ? t(lv.song.subKey) : t(lv.metaKey), t('games.fb.meta.notes', {n: notes}), lv.bpm + ' BPM'].join(' &middot; ');
}

function fbSetup(){
  nr = { fb: true, phase: 'home', level: 0, lv: FB_LEVELS[0], timeouts: [], pv: null, micOn: false };
  fbRenderHome();
}

function fbRenderHome(){
  const body = nrBody();
  if (!body || !nr || !nr.fb) return;
  nrHearStop();
  nr.phase = 'home';
  const card = i => {
    const lv = FB_LEVELS[i];
    return `<button type="button" class="rn-song" onclick="fbPick(${i})">
       <span class="rn-song-title">${fbName(lv)}</span>
       <span class="rn-song-sub">${fbMeta(lv)}</span></button>`;
  };
  const idx = FB_LEVELS.map((_, i) => i);
  body.innerHTML =
    `<div class="coach-tip rn-center">${t('games.fb.homeIntro')}</div>
     <h4 class="fb-head">${t('games.fb.headScales')}</h4>
     <div class="rn-songs">${idx.filter(i => !fbIsSong(FB_LEVELS[i])).map(card).join('')}</div>
     <h4 class="fb-head">${t('games.fb.headSongs')}</h4>
     <div class="rn-songs">${idx.filter(i => fbIsSong(FB_LEVELS[i])).map(card).join('')}</div>`;
}

/* Level i at step `step` (an FB_STEPS id; the level's first step when none or not its own). */
function fbPick(i, step){
  if (!nr || !nr.fb || !FB_LEVELS[i]) return;
  nrHearStop();
  const steps = fbSteps(FB_LEVELS[i]);
  nr.level = i;
  nr.lv = { ...FB_LEVELS[i], step: (steps.find(st => st.id === step) || steps[0]).id };
  nr.phase = 'ready';
  fbRenderReady();
}

function fbRenderReady(msg){
  const body = nrBody();
  if (!body || !nr || !nr.fb) return;
  const lv = nr.lv;
  body.innerHTML =
    `${msg ? `<div class="coach-tip rn-center">${msg}</div>` : ''}
     <div class="coach-tip rn-center"><strong>${fbName(lv)}</strong><br>${fbMeta(lv)}</div>
     ${fbStepsHtml(lv)}
     <div class="coach-tip rn-center">${t('games.fb.readyHow')}</div>
     ${coachSetupLineHtml(true)}
     <div class="rn-center">
       <button type="button" class="tp-btn" id="nr-hear" onclick="nrHear()">${gcIco('speaker')} ${t('games.nr.hearButton')}</button>
       <button type="button" class="tp-btn" onclick="fbRenderHome()">&#x2190; ${t('games.nr.allLevelsButton')}</button>
     </div>
     <div class="rn-center"><button type="button" class="coach-start" onclick="nrStart()">${gcIco('guitar')} ${t('games.nr.startButton')}</button></div>
     <div class="nr-slider"><label for="nr-off">${t('games.nr.offsetLabel')}</label>
       <input type="range" id="nr-off" min="0" max="250" step="5" value="${nrOffset()}" oninput="nrSetOffset(this.value)">
       <span id="nr-off-lbl">${nrOffset()} ms</span></div>
     <div class="coach-tip rn-center">${t('games.nr.offsetTip')}</div>
     <div class="coach-tip rn-center">${t('games.fb.clickNote')}</div>`;
}

/* The step picker: one button a step, the chosen one pressed. */
function fbStepsHtml(lv){
  const steps = fbSteps(lv);
  if (steps.length < 2) return '';
  return `<div class="rn-center fb-steps" role="group" aria-label="${escAttr(t('games.fb.stepsLabel'))}">${steps.map((st, j) =>
    `<button type="button" class="tp-btn fb-step${st.id === lv.step ? ' on' : ''}" aria-pressed="${st.id === lv.step}" onclick="fbPick(${nr.level}, ${jsonAttrArg(st.id)})">${t('games.fb.stepN', {n: j + 1})}: ${fbStepName(lv, st.id)}</button>`).join('')}</div>`;
}

/* ── The play screen: the score, the beat dots, the falling notes and the neck ── */
function fbRenderPlay(){
  const body = nrBody();
  if (!body || !nr) return;
  const s = nr;
  const neck = fbNeck(s);
  s.fbNeck = neck;
  s.fbK = -1;
  body.innerHTML =
    `<div class="sh-hud">
       <span class="sh-score" id="nr-score">${t('games.common.score', {n: 0})}</span>
       <span class="sh-combo" id="nr-combo">&nbsp;</span>
       <span class="sh-bar" id="nr-bar">${t('games.nr.getReady')}</span>
     </div>
     <div class="cc-beats fb-beats" id="nr-beats">${'<span class="cc-pip"></span>'.repeat(4)}</div>
     <div class="fb-stage" id="nr-track"><div class="fb-neck">${neck.svg}</div><div class="rn-count" id="nr-count">&nbsp;</div></div>
     <p class="fb-now" id="fb-now" aria-live="off"></p>
     <div class="fb-foot">
       <button type="button" class="tp-btn coach-stop" onclick="nrFinish()">&#x25A0; ${t('games.common.stop')}</button>
       <span class="coach-tip">${t('games.fb.tipPlay')}</span>
     </div>`;
  s.fbEls = s.playable.map((_, i) => document.getElementById('fb-n-' + i));
  s.fbShown = s.playable.map(() => '');
  fbNeckFrame(s, -Infinity);
}

/* The neck for this round's notes: the site's own drawing (theme 'css', so
   it follows the site's palette), its places read back from a probe with a
   dot on every string and fret (as the Fretboard Animation does), drawn
   with FB_FALL.units of room above it: a faint column over every fret (its
   lines on the fret wires) and one hidden dot a note. */
function fbNeck(s){
  const maxFret = Math.max(12, ...s.notes.filter(n => !n.rest).map(n => n.fret));
  const labels = [6, 5, 4, 3, 2, 1].map(fretStringName);
  const spec = { maxFret, fretNumbers: true, stringLabels: labels, label: t('games.fb.neckLabel') };
  const all = [];
  for (let si = 0; si < 6; si++) for (let f = 0; f <= maxFret; f++) all.push({ s: si, f, style: 'plain' });
  const probe = trainerFretboardSvg({ ...spec, dots: all });
  const circles = [...probe.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].slice(-all.length);
  const places = {};
  all.forEach((d, i) => {
    const c = circles[i];
    if (c) places[(6 - d.s) + ':' + d.f] = { x: +c[1], y: +c[2], r: +c[3] * 1.15 };   // keyed by site string number
  });
  const r = (places['1:1'] || { r: 14 }).r;
  /* The columns: a line on every fret wire, from the nut to the last fret's far
     edge, from the neck's top up. A fretted dot sits half a fret past its wire
     (the open-string dot sits left of the nut, at no fixed distance). */
  const half = (places['1:2'].x - places['1:1'].x) / 2;
  const xs = [];
  for (let f = 1; f <= maxFret; f++) xs.push(places['1:' + f].x - half);
  xs.push(places['1:' + maxFret].x + half);
  const top = Math.min(...Object.values(places).map(p => p.y));
  const cols = xs.map(x => `<line x1="${x}" y1="${top}" x2="${x}" y2="${-FB_FALL.units}" class="fb-col"/>`).join('');
  const dots = s.playable.map((n, i) => `<g id="fb-n-${i}" class="fb-note" style="display:none"><circle r="${r}"/>${n.fret === 0
    ? `<text text-anchor="middle" dominant-baseline="central" font-size="${Math.round(r * 1.1)}" font-weight="700">O</text>` : ''}</g>`).join('');
  const svg = trainerFretboardSvg({ ...spec, dots: [] })
    .replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/, (m, w, h) => `viewBox="0 ${-FB_FALL.units} ${w} ${+h + FB_FALL.units}"`)
    .replace(/<\/svg>$/, cols + dots + '</svg>');
  return { svg, places, maxFret, top };
}

/* One frame, at beat curBeat of the round (nrLoop() passes the scroll's
   beat): every note within FB_FALL.beats of its beat is drawn on its way
   down its column, a landed note stays on its place for its hold (growing
   for a moment on its beat), and the line under the neck names the note
   being played or coming next. Only notes whose picture changed are written. */
function fbNeckFrame(s, curBeat){
  if (!s || !s.fb || !s.fbNeck || !s.fbEls) return;
  const P = s.playable, nk = s.fbNeck, pulseOk = nrRaceMotionOk();
  for (let i = 0; i < P.length; i++){
    const n = P[i], g = s.fbEls[i];
    if (!g) continue;
    const p = nk.places[n.string + ':' + n.fret], nx = P[i + 1];
    const dt = n.beat - curBeat;
    const hold = Math.min(FB_HOLD_BEATS, nx ? (nx.beat - n.beat) / 2 : FB_HOLD_BEATS);
    let want = '';
    if (p && dt <= FB_FALL.beats && dt > -hold){
      if (dt >= 0){
        const k = dt / FB_FALL.beats;
        const y = p.y - k * (p.y + FB_FALL.units - p.r);
        want = `translate(${p.x} ${y.toFixed(1)}) scale(${FB_FALL.size})|${(FB_FALL.nearAlpha - k * (FB_FALL.nearAlpha - FB_FALL.farAlpha)).toFixed(2)}`;
      } else {
        const ms = -dt * s.beatMs;
        const grow = pulseOk && ms < FB_PULSE.ms ? FB_PULSE.grow * (1 - ms / FB_PULSE.ms) : 0;
        want = `translate(${p.x} ${p.y}) scale(${(1 + grow).toFixed(3)})|1`;
      }
    }
    if (want === s.fbShown[i]) continue;
    s.fbShown[i] = want;
    if (!want){ g.style.display = 'none'; continue; }
    const parts = want.split('|');
    g.style.display = '';
    g.setAttribute('transform', parts[0]);
    g.setAttribute('opacity', parts[1]);
  }
  /* The line under the neck: the note on the neck now, else the next to land. */
  let k = Math.max(0, s.fbK);
  while (k < P.length){
    const n = P[k], nx = P[k + 1];
    if (curBeat >= n.beat + Math.min(FB_HOLD_BEATS, nx ? (nx.beat - n.beat) / 2 : FB_HOLD_BEATS)) k++; else break;
  }
  if (k !== s.fbK){
    s.fbK = k;
    const now = document.getElementById('fb-now');
    if (now) now.textContent = P[k] ? fbPlaceText(P[k]) : '';
  }
}
/* "A string, fret 7" / "A string, open": under the neck, for a screen reader
   when the round is over, and for anyone who wants it in words. */
function fbPlaceText(n){
  return n.fret === 0 ? t('games.wait.stringOpen', { string: fretStringName(n.string) })
    : t('games.wait.stringFret', { string: fretStringName(n.string), fret: n.fret });
}

/* The lap line over the track: a song's time through the riff, a scale's bar. */
function fbBarText(s, beat){
  const lv = nrLv(s);
  if (lv.song){
    const lap = Math.min(lv.song.laps, Math.floor(beat / lv.song.loopBeats) + 1);
    return t('games.fb.lapOf', {lap, total: lv.song.laps});
  }
  return t('games.nr.barOfTotal', {bar: Math.floor(beat / 4) + 1, total: lv.bars});
}

/* Called from nrFinish() once the shared results maths is done (s.acc, s.passed). Nothing is saved. */
function fbRenderDone(nPerfect, nGood, nPitch, total){
  const body = nrBody();
  if (!body || !nr || !nr.fb) return;
  const s = nr;
  const nxt = s.level + 1 < FB_LEVELS.length ? s.level + 1 : -1;
  const steps = fbSteps(s.lv), sj = steps.findIndex(st => st.id === s.lv.step);
  const nextStep = sj >= 0 && sj + 1 < steps.length ? steps[sj + 1] : null;
  let biasLine = '';
  if (s.errs.length >= 4){
    const med = tunerMedian(s.errs) * 1000;
    biasLine = `<div class="coach-tip rn-center">${Math.abs(med) > 25
      ? (med < 0 ? t('games.nr.biasEarly', {ms: Math.round(-med)}) : t('games.nr.biasLate', {ms: Math.round(med)}))
      : t('games.nr.biasTight')}</div>`;
  }
  const marks = s.playable.map(n => {
    const cls = n.result === 'perfect' ? 'p' : n.result === 'good' ? 'g' : n.result === 'pitch' ? 'a' : 'm';
    const sym = n.result === 'perfect' ? '&#x2605;' : n.result === 'good' ? '&#x2713;' : n.result === 'pitch' ? '~' : '&middot;';
    return `<span class="nr-mark ${cls}" title="${escAttr(fbPlaceText(n))}">${sym}</span>`;
  }).join('');
  body.innerHTML =
    `<div class="nr-acc ${s.passed ? 'pass' : ''}">${s.acc}%</div>
     <div class="coach-tip rn-center">${t('games.nr.resLine', {hits: nPerfect + nGood, total, perfects: nPerfect})}${nPitch ? ' ' + t(nPitch === 1 ? 'games.nr.resPitchOne' : 'games.nr.resPitch', {n: nPitch}) : ''}</div>
     <div class="coach-tip rn-center">${s.passed ? t('games.fb.pass', {pct: NR_PASS}) : t('games.fb.fail', {pct: NR_PASS})}</div>
     <div class="nr-marks">${marks}</div>
     ${biasLine}
     <div class="rn-center">
       <button type="button" class="coach-start" onclick="fbPick(${s.level}, ${jsonAttrArg(s.lv.step)})">&#x21BB; ${t('games.nr.tryAgainButton')}</button>
       ${s.passed && nextStep ? `<button type="button" class="coach-start" onclick="fbPick(${s.level}, ${jsonAttrArg(nextStep.id)})">${t('games.fb.nextStep', {name: fbStepName(s.lv, nextStep.id)})} &#x2192;</button>`
         : nxt >= 0 ? `<button type="button" class="coach-start" onclick="fbPick(${nxt})">${t('games.nr.nextLevelButton')} &#x2192;</button>` : ''}
       <button type="button" class="tp-btn" onclick="fbRenderHome()">&#x2190; ${t('games.nr.allLevelsButton')}</button>
     </div>`;
}
