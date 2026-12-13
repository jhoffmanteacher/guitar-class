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

   The screen is the neck alone (Jonathan, 2026-12-13, on the first version,
   which kept Note Runner's scrolling track over a smaller neck: "it's
   confusing now. a fretboard only version would be good"). No track, no
   race lane. The neck (trainerFretboardSvg(), the same drawing as the
   hidden Fretboard Animation view) is drawn in the Fretboard Animation's
   quiet style: the note to play now is one solid purple dot (an open string
   carries a white O), the note after it a very faded green dot (FV_NEXT_FADE's
   22%), and nothing else (Jonathan, 2026-12-12: "there's a lot going on so
   it's confusing"). The time: the count-in, the four beat dots over the
   neck, and the purple dot itself, which moves to its note FB_HOLD_BEATS
   after the note before it (or halfway between them, when that comes
   sooner), so it is there ahead of its beat, and grows for a moment ON its
   beat (the Fretboard Animation's pulse, FV_PULSE_SEC; none with reduced
   motion). The neck keeps the id nr-track, which nrLoop() looks for, and
   holds Note Runner's count-in digit and combo pop. With no track, the
   mixed-note levels are quarter notes only: a rhythm can't be read off a
   dot.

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
/* How long the purple dot stays on a note after its beat, in beats (or half
   the gap to the next note, when that is shorter). */
const FB_HOLD_BEATS = 0.35;
/* The next note's dot: the Fretboard Animation's FV_NEXT_FADE (disc, and its O). */
const FB_NEXT_FADE = Object.freeze({ disc: 0.22, mark: 0.6 });
/* On its beat the purple dot grows by `grow` and shrinks back over `ms`: the Fretboard Animation's pulse (0.35, 0.18 s). */
const FB_PULSE = Object.freeze({ grow: 0.35, ms: 180 });

function fbIsSong(lv){ return !!lv.song; }
function fbName(lv){ return lv.song ? lv.song.title : t(lv.nameKey); }

/* One round's notes, in time order: { string, fret, midi, beat, dur }. */
function fbGen(lv){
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
      let next = idx, tries = 0;
      do {
        next = Math.max(0, Math.min(sc.length - 1, idx + [1, -1, 2, -2, 3, -3, 0][Math.floor(Math.random() * 7)]));
      } while (++tries < 8 && next === idx && same >= 1);
      same = next === idx ? same + 1 : 0;
      idx = next;
    });
  }
  out.sort((a, b) => a.beat - b.beat);
  return out;
}

/* "Frets 0 to 3 · 23 notes · 66 BPM" */
function fbMeta(lv){
  const notes = lv.song ? lv.song.notes.length * lv.song.laps : lv.run ? lv.scale.length * 2 - 1 : lv.bars * 4;
  const parts = [lv.song ? t(lv.song.subKey) : t(lv.metaKey)];
  if (notes) parts.push(t('games.fb.meta.notes', {n: notes}));
  parts.push(lv.bpm + ' BPM');
  return parts.join(' &middot; ');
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

function fbPick(i){
  if (!nr || !nr.fb || !FB_LEVELS[i]) return;
  nrHearStop();
  nr.level = i;
  nr.lv = FB_LEVELS[i];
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
     <div class="coach-tip rn-center">${t('games.fb.readyHow')}</div>
     ${coachSetupLineHtml(true)}
     <div class="rn-center">
       <button type="button" class="tp-btn" id="nr-hear" onclick="nrHear()">&#x1F50A; ${t('games.nr.hearButton')}</button>
       <button type="button" class="tp-btn" onclick="fbRenderHome()">&#x2190; ${t('games.nr.allLevelsButton')}</button>
     </div>
     <div class="rn-center"><button type="button" class="coach-start" onclick="nrStart()">&#x1F3B8; ${t('games.nr.startButton')}</button></div>
     <div class="nr-slider"><label for="nr-off">${t('games.nr.offsetLabel')}</label>
       <input type="range" id="nr-off" min="0" max="250" step="5" value="${nrOffset()}" oninput="nrSetOffset(this.value)">
       <span id="nr-off-lbl">${nrOffset()} ms</span></div>
     <div class="coach-tip rn-center">${t('games.nr.offsetTip')}</div>
     <div class="coach-tip rn-center">${t('games.fb.clickNote')}</div>`;
}

/* ── The play screen: the score, the beat dots and the neck ── */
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
  fbNeckFrame(s, -Infinity);
}

/* The neck for this round's notes: the site's own drawing (theme 'css', so
   it follows the site's palette), its places read back from a probe with a
   dot on every string and fret (as fvBuildNeck() does), and two marks of
   our own at the end: the next note's faded dot under the purple one. */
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
  const mark = (id, cls) => `<g id="${id}" class="${cls}" style="display:none"><circle r="${r}"/><text text-anchor="middle" dominant-baseline="central" font-size="${Math.round(r * 1.1)}" font-weight="700"></text></g>`;
  const svg = trainerFretboardSvg({ ...spec, dots: [] })
    .replace(/<\/svg>$/, mark('fb-next', 'fb-dot-next') + mark('fb-cur', 'fb-dot-cur') + '</svg>');
  return { svg, places, maxFret };
}

/* Which note the purple dot is on: the first one whose beat (plus the hold)
   is still to come. Called every frame from nrLoop() with the scroll's beat;
   the neck changes only when that note changes. */
function fbNeckFrame(s, curBeat){
  if (!s || !s.fb || !s.fbNeck) return;
  const P = s.playable || s.notes.filter(n => !n.rest);
  let k = Math.max(0, s.fbK);
  while (k < P.length){
    const n = P[k], nx = P[k + 1];
    const hold = Math.min(FB_HOLD_BEATS, nx ? (nx.beat - n.beat) / 2 : FB_HOLD_BEATS);
    if (curBeat >= n.beat + hold) k++; else break;
  }
  if (k !== s.fbK){
    s.fbK = k;
    fbNeckDots(s, P, k);
  }
  /* The pulse on the beat: the purple dot grows, then shrinks back. */
  const n = P[k], g = s.fbCur;
  if (!n || !g) return;
  const ms = (curBeat - n.beat) * s.beatMs;
  const grow = nrRaceMotionOk() && ms >= 0 && ms < FB_PULSE.ms ? FB_PULSE.grow * (1 - ms / FB_PULSE.ms) : 0;
  if (grow !== s.fbGrow){
    s.fbGrow = grow;
    g.setAttribute('transform', 'translate(' + s.fbCurAt.x + ' ' + s.fbCurAt.y + ') scale(' + (1 + grow) + ')');
  }
}
function fbNeckDots(s, P, k){
  s.fbCur = fbSetDot('fb-cur', P[k], 1, 1);
  s.fbCurAt = s.fbCur && s.fbNeck.places[P[k].string + ':' + P[k].fret];
  s.fbGrow = 0;
  const nx = P[k + 1];
  fbSetDot('fb-next', nx && !(P[k] && nx.string === P[k].string && nx.fret === P[k].fret) ? nx : null, FB_NEXT_FADE.disc, FB_NEXT_FADE.mark);
  const now = document.getElementById('fb-now');
  if (now) now.textContent = P[k] ? fbPlaceText(P[k]) : '';
}
/* Shows note n's dot (or hides it, with no n); returns the dot's <g>, or null when hidden. */
function fbSetDot(id, n, discAlpha, markAlpha){
  const g = document.getElementById(id);
  if (!g) return null;
  const p = n && nr && nr.fbNeck && nr.fbNeck.places[n.string + ':' + n.fret];
  if (!p){ g.style.display = 'none'; return null; }
  g.style.display = '';
  g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
  g.querySelector('circle').setAttribute('fill-opacity', String(discAlpha));
  const tx = g.querySelector('text');
  tx.textContent = n.fret === 0 ? 'O' : '';
  tx.setAttribute('fill-opacity', String(markAlpha));
  return g;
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
       <button type="button" class="coach-start" onclick="fbPick(${s.level})">&#x21BB; ${t('games.nr.tryAgainButton')}</button>
       ${nxt >= 0 ? `<button type="button" class="coach-start" onclick="fbPick(${nxt})">${t('games.nr.nextLevelButton')} &#x2192;</button>` : ''}
       <button type="button" class="tp-btn" onclick="fbRenderHome()">&#x2190; ${t('games.nr.allLevelsButton')}</button>
     </div>`;
}
