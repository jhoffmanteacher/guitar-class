/* ════════════════════════════════════════════════════════════════════
   Guitar Class — LISTENING COACH

   The site hears you play and gives rubric feedback. Two entry points,
   both rendered by app.js:
     · "🎤 Listening Coach" next to every ▶ Play button — melody mode
       (data-midis = answer key)
     · "🎤 Listening Coach" under a step's chord diagrams — chord mode
       (data-chords = [{n:name, m:[midis]}])

   Flow: inline card → 4-click count-in → mic listens while the student
   plays one note/strum per beat → report card scoring FIVE criteria on a
   three-level scale (Not yet / You're getting it / Great), one plain
   sentence each:
     1. Right notes (pitch)   2. On the beat (timing)   3. Steady tempo
     4. Chord changes         5. Played it through (completion)

   Criteria 2, 3 and 4 are `soft`: they all measure WHERE in the bar the
   notes landed, so they coach rather than fail. A note played at the right
   pitch counts as the right note no matter how loosely it sat against the
   click — see the timing-forgiveness block above COACH_MATCH_FRAC.

   Detection reuses the tuner's approach: mic → highpass/lowpass →
   AnalyserNode. Onsets come from RMS jumps (energy flux + refractory
   window); pitch from a trimmed YIN (tau capped at the guitar's range so
   it's cheap enough to run ~20×/s on a Chromebook). Pitch-class is
   compared first, octave second — an octave-off correct note still counts
   (HPS/YIN octave slips are the classic false negative).

   Honesty rules: never claim a chord NAME
   from audio — chord feedback is about timing + "chord-tone" plausibility,
   hedged in the wording. A too-quiet/unclear take gets "I couldn't hear
   that clearly", never a wrong verdict; so does a take whose sounds it
   could not read as notes, and the notes decide the level ("Right notes"
   at Not yet is never Good: coachRenderReport). Mic runs
   only while a check is active, with a visible indicator; no sound is recorded or uploaded
   (scores and practice minutes are saved, so the footer says "no sound").

   Loaded as a plain <script> AFTER app.js and tuner.js — uses their
   globals at call time: escHtml/escAttr/beep/ordinal (app.js),
   NOTES/tunerRunning/closePopup (tuner.js / app.js).
   ════════════════════════════════════════════════════════════════════ */

/* ── Tunables ── */
const COACH_FFT           = 4096;   // analyser buffer (85ms @ 48k — enough for low E)
const COACH_PITCH_GATE    = 0.004;  // RMS floor for pitch readings
/* Onset thresholds, shared by every mic flow — the Listening Coach's chord
   and melody modes (coachLoop), Change Up (ccLoop), Note Runner, and Strum
   Radar (srLoop). These started as the forgiving "check-flow" values while
   the rhythm games kept a stricter set (0.010/2.2× RMS, 0.002/2.6× HF), on
   the theory that a stray onset there would be a false strum. Real-guitar
   testing killed that theory twice: moderate strums at normal playing volume
   slip under the strict floors and score as misses ("the radar barely heard
   the pattern"), while the sensitive values stay safe everywhere because
   every flow only grades an onset that lands near a scheduled beat — a stray
   onset with no nearby slot is counted as an "extra" at most, never a hit. */
const CHK_ONSET_FLOOR     = 0.003;  // absolute RMS floor for an onset
const CHK_ONSET_RATIO     = 1.4;    // RMS jump over the smoothed level
const CHK_HF_FLOOR        = 0.0008; // absolute floor for the pick-attack channel
const CHK_HF_RATIO        = 1.7;    // HF jump over its smoothed level
/* Power Chord Switch ONLY: a strum has to jump the level more than the shared
   ratios above. Measured on 12 real takes (186 changes, 52 false hits, 132 real strums; the console's
   strum what-if): 1.8 / 2.19 hears 14 fewer false hits and loses 1 real strum, 2.2 / 2.67 hears 30 fewer
   and loses 4, 2.6 / 3.16 hears 38 fewer and loses 9 (the shared 1.4 / 1.7: none, none). 2.2 is where the
   trade bends. The false hits are room noise and a chord left ringing; the lost strums are soft ones.
   Change Up and every other loop keep CHK_ONSET_RATIO / CHK_HF_RATIO. Each saved take records the ratios
   it was graded with (ccRecMeta), so the console can tell these takes from the older ones.
   Lowered 2.2 / 2.67 -> 1.8 / 2.19 from "Evaluate all recordings" on 34 takes. At 2.2 (14 takes) false hits were
   12 of 97 (27% at 1.4) but 6 of 75 real strums were missed, 5 of them at 35-40 BPM, normal loudness, 175-300 ms early (the previous chord
   still ringing). The what-if on the 7 takes graded at 1.4: 1.8 removes 11 of 31 false hits and loses 0 of 81 real strums; 2.2 removes 21 and
   loses 3. For students who were playing, both leave the same 4 false hits. "No readable pitch, no tick" was rejected (removes 2 of 12 false
   hits, loses 10 of 46 real rights). Roll back: set the two numbers below back to 2.2 / 2.67 and re-pin 1ck and check 2d in tools/checks.mjs. */
const CC_POWER_ONSET_RATIO = 1.8;   // RMS jump over the smoothed level, Power Chord Switch
const CC_POWER_HF_RATIO    = 2.19;  // HF jump over its smoothed level (1.7 x 1.8 / 1.4, the what-if's scaling)
const COACH_ONSET_REFRACT = 140;    // ms — one strum = one onset, not six
const COACH_ATTACK_SKIP   = 70;     // ms after an onset before pitch readings start —
                                    // the analyser window still holds the pick scrape
                                    // (and the PREVIOUS note) until then
const COACH_EVENT_TAIL    = 340;    // ms of pitch readings collected after an onset
/* THE SECOND LOOK (Listening Coach melody + Note Runner melody). A note
   the site heard but read fewer than 2 pitches for in its
   COACH_EVENT_TAIL comes out "unclear" — 51 of 112 notes in the
   2026-10-16 period 4 takes, the biggest single reason a note went
   uncounted (tools/mic-sim: eval-takes.mjs, per-note reason). Such an
   event keeps reading up to COACH_LOOK_TAIL after its onset (never past
   60 ms before the next written note), and turns RIGHT when the note or
   its octave is at least COACH_VOTE_SHARE of at least COACH_LOOK_MIN
   readings. Otherwise it stays unclear — the extra readings can never
   produce a wrong verdict, and an event that already had 2+ readings is
   never touched. 2026-10-16 period 4 takes, replayed on the site's own
   schedule (whatif-tail.mjs): right 30 -> 35, wrong 12 -> 12, unclear
   52 -> 47; 4 of the 5 are clearly the right note in the recording, 1 is
   mixed. Two readings instead of three gave right 40 but credited 3 notes
   the recording says were a different pitch; a full verdict on the
   longer tail gave right 40 / wrong 19 — honest wrongs, but wrongs. */
const COACH_LOOK_TAIL     = 600;
const COACH_LOOK_MIN      = 3;
const COACH_MAX_SLOTS     = 32;
const COACH_BEATS_PER_CHORD = 4;
/* How long the listening window stays open — see coachListenDeadline. The
   original rule closed it a flat 1.5 beats after the last slot, measured
   from the RIGID listenStart, which is the one grid the scorer never reads:
   coachMatchEvent eases gridOffset toward the student, so a player sitting
   behind the click kept getting matched on the adapted grid right up until
   the window shut on the rigid one — and the tail of the drill came back
   "miss" for notes they were still in the middle of playing (student issue
   report). The deadline now rides the same adapted grid the
   matcher does, the grace after the last slot is wider, and a take that is
   still landing notes holds the mic open past it. */
const COACH_TAIL_BEATS    = 3;      // grace beats after the final slot
const COACH_STALL_BEATS   = 2.5;    // ...and keep listening this long after the last matched note
const COACH_MAX_LISTEN_X  = 2.5;    // backstop: never listen past this × the nominal window
/* Visual beat-pulse fade (listening phase only — see coachPulseFadeThreshold
   and coachMatchEvent). No audio: the mic is live the whole time the Coach
   is listening, so an audible click here (unlike Riff Runner's, which is
   keys/taps only) could bleed from the speakers back into the pitch/onset
   detector. A "tight" hit is one whose timing deviation is well inside the
   coachMatchWinMs() window coachMatchEvent already requires just to MATCH a slot
   — a fraction of that, not the whole thing, so "tight" stays meaningfully
   stricter than merely "counted". */
const COACH_PULSE_TIGHT_FRAC = 0.2;   // fraction of coach.beatMs counted as "tight" timing
/* ── Timing forgiveness ──
   A note played at the right pitch is the right note, even when it lands
   off the pulse. Three separate knobs used to punish loose timing on top of
   the "On the beat" criterion that exists to talk about it:
     · the match window — a hit outside it doesn't land on ANY slot, so a
       note the student really played came back "miss" and dragged the
       pitch ratio and the completion score down with it;
     · the "on the beat" threshold, tight enough that an ordinary beginner
       take read Needs work;
     · the overall level, which took the worst of all five criteria, so
       loose timing alone could sink a take with every note right.
   The fix is not to stop measuring timing — it's to stop double-counting
   it. The window is wider, the threshold is wider, timing/tempo/changes
   are flagged `soft` so they coach rather than fail (see
   coachRenderReport), and the report says outright that the notes counted
   and the beat is the next thing to work on. */
const COACH_MATCH_FRAC    = 0.9;    // slot match window, as a fraction of a beat (was 0.75)
const COACH_MATCH_MIN_MS  = 320;    // ...with an absolute floor, so fast tempos stay reachable
const COACH_ON_BEAT_FRAC  = 0.25;   // "on the beat" for the timing criterion (was 0.18)
const COACH_ON_BEAT_MIN_MS = 120;   // ...and its absolute floor (was 90)

/* Half-width of the window an onset must land in to be matched to a slot.
   Capped at a full beat: wider than that and a hit could leapfrog the slot
   on the far side of the one it belongs to. */
function coachMatchWinMs(){
  return Math.min(coach.beatMs, Math.max(coach.beatMs * COACH_MATCH_FRAC, COACH_MATCH_MIN_MS));
}

/* How close to the beat still counts as "on" it. Shared by the timing
   criterion and the per-chip `loose` marker so the report and the strip
   can never disagree about which hits were on the pulse. */
function coachOnBeatMs(){
  return Math.max(COACH_ON_BEAT_MIN_MS, coach.beatMs * COACH_ON_BEAT_FRAC);
}
/* Chromebook built-in mics commonly capture noticeably quieter than a
   MacBook's, and getUserMedia is requested with autoGainControl:false (see
   coachAcquireMicInner) — deliberately, since browser AGC pumps up the
   background noise floor right along with a quiet player, which is the
   opposite of what we want in a loud classroom. A fixed GainNode instead:
   it multiplies the whole signal by a constant, so it helps a quiet mic
   clear the ABSOLUTE floors above (COACH_PITCH_GATE, *_ONSET_FLOOR,
   *_HF_FLOOR) without weakening the RATIO checks (*_ONSET_RATIO, *_HF_RATIO)
   that actually separate a real strum from steady room noise — multiplying
   both the signal and its smoothed baseline by the same constant leaves
   their ratio unchanged. 3× is a middle-of-the-road boost: enough to lift a
   quiet Chromebook capture into the working range, unlikely to push a
   normal laptop mic into float clipping (GainNode output isn't hard-clipped
   before the analyser the way speaker playback would be). */
const COACH_MIC_GAIN = 3;

/* `records` is true ONLY where a consented recording can actually run —
   the Listening Coach card (micRecStart('coach')), the strum-pattern check
   (coach-strumcheck.js, micRecStart('coach', its own cap)), Note Runner
   (micRecStart('nr')), Power Chord Switch (micRecStart('pw'); not a student's Change Up, which never
   records: only the teacher's own test take on #test-takes does, micRecStart('cu'), and that page draws no footer),
   and since 2026-12-07 Note Hunt, Riff Runner's Wait Mode and Pentatonic Simon
   Guitar Hero (micRecNoteStart: 'fret', 'rnw', 'psg'; Riff Runner draws no footer).
   Every other screen never records, so it always says
   "no sound is recorded"; the data-rec mark is what micRecFootSync re-words. */
function coachFootHtml(records){ return '<div class="coach-foot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> <span class="coach-foot-txt"' + (records ? ' data-rec="1"' : '') + '>' + coachFootText(records) + '</span></div>'; }
/* "No sound is recorded" is only true for a student who has not said yes to
   the consented recordings below — one who has, while collection is open,
   is told their takes are saved instead (micRecFootSync re-words it live).
   Only on a screen that records (`records`); elsewhere it stays "no sound". */
function coachFootText(records){ return t(records && typeof micRecWanted === 'function' && micRecWanted() ? 'coach.footRec' : 'coach.foot'); }

/* The set-up line every mic game's set-up screen and the Coach's ready
   screen carry (what Yousician, Simply Guitar, Fender and MakeMusic all
   tell players): tune first, the guitar a hand to
   an arm's length from the mic, the volume at half (the count-in click must
   not drown the guitar). No link to the tuner: opening it from a game's
   set-up sends the games screen back to the hub (fab-tools.js togglePopup →
   gamesStopMic). `center` matches the rn-center tips of Riff Runner's Wait
   Mode, Note Runner and Finger Gym. Not on In-Class Activity directions.
   `.coach-setup-line` lets one screen tighten its spacing (styles.css,
   Power Chord Switch). It must stay on one row in the narrowest place it
   sits, a 509px column, in both languages (tools/smoke.mjs setupScreensWalk). */
function coachSetupLineHtml(center){
  return `<div class="coach-tip coach-setup-line${center ? ' rn-center' : ''}">${gcIco('sliders')} ${escHtml(t('micpre.setup'))}</div>`;
}
/* A setup screen's mic advice: ONE short line stays open (quiet room, tune
   first); the longer mic/room tips ride in a closed fold under it, so Start is
   not buried in small grey text. `innerHtml` is the mic advice only
   (coachSetupLineHtml() and the like); the rules of the game stay outside it. Markup only: nothing here touches listening or scoring. */
function coachMicFoldHtml(innerHtml){
  return `<div class="coach-tip coach-mic-short">${gcIco('mic')} ${escHtml(t('micpre.short'))}</div>`
    + `<details class="coach-mic-fold"><summary>${escHtml(t('micpre.fold'))}</summary>${innerHtml}</details>`;
}

let coach = null;            // active check session (null = no card open)
let coachStream = null, coachCtx = null, coachAnalyser = null, coachRaf = null,
    coachFrameBuf = null;
window.coachMicLive = false; // read by app.js to silence ▶ Play while listening

/* ══════════ Opening a card ══════════ */

/* onclick target for every coach button app.js renders. */
function coachOpen(btn){
  /* The strum-pattern check's own button, its check already open: Stop / another round, with nothing evicted (coach-strumcheck.js). */
  if (btn.dataset.strumcheck && typeof scButton === 'function' && scButton(btn)) return;
  if (typeof stopAnyRec === 'function') stopAnyRec();   // an in-progress self-recording also owns the mic
  gamesStopMic();                     // a running game owns the shared mic — evict it
                                      // cleanly (its UI resets) before coachClose()
                                      // tears the stream down
  coachClose();                       // one card at a time
  /* The strum-pattern check on an In-Class Activity (coach-strumcheck.js)
     is its own card: same evictions above, its own session. */
  if (btn.dataset.strumcheck && typeof scOpen === 'function'){
    if (typeof countToolOpen === 'function') countToolOpen('strum-check', btn);   // usage counts (app/save.js)
    scOpen(btn);
    return;
  }
  let slots, mode, desc, tabNotes = null, tabDerived = false, hideNames = false, chordShapes = null;
  if (btn.dataset.chords){
    let chords;
    try { chords = JSON.parse(btn.dataset.chords); } catch(e){ return; }
    if (!Array.isArray(chords) || !chords.length) return;
    mode = 'chords';
    /* The step's own diagrams by name (app.js data-chord-shapes): a barre C
       at fret 3 or a B5 at fret 7 on the low E must not be drawn as the
       library's open C or A-string B5. Kept out of data-chords on purpose:
       that JSON is the drill and streak key. */
    try { chordShapes = btn.dataset.chordShapes ? JSON.parse(btn.dataset.chordShapes) : null; } catch(e){ chordShapes = null; }
    slots = coachChordSlots(chords);
    desc = coachChordDesc(chords, slots.length);
  } else {
    let midis;
    try { midis = JSON.parse(btn.dataset.midis || '[]'); } catch(e){ return; }
    if (!Array.isArray(midis) || !midis.length) return;
    // Held notes ({midi,beats}) aren't one-pick-per-beat — the caller should
    // have suppressed the button already, but bail out rather than render NaNs.
    if (midis.some(m => m && typeof m === 'object' && !Array.isArray(m))) return;
    mode = 'melody';
    /* Show WHERE to play it: a real TAB spec passes through verbatim
       (data-tabnotes); bare midi drills get a derived fingering. */
    if (btn.dataset.tabnotes){
      try { tabNotes = JSON.parse(btn.dataset.tabnotes).slice(0, COACH_MAX_SLOTS); } catch(e){ tabNotes = null; }
      hideNames = btn.dataset.hideNames === '1';
    }
    if (!tabNotes){
      tabNotes = coachDeriveTabNotes(midis.slice(0, COACH_MAX_SLOTS));
      tabDerived = !!tabNotes;
    }
    slots = midis.slice(0, COACH_MAX_SLOTS).map(m => {
      const arr = (Array.isArray(m) ? m : [m]).map(Number);
      const root = Math.min.apply(null, arr);   // tab midi arrays aren't root-first
      return {
        midi: root,
        midis: arr,                                  // coachMelodyVote's targets
        classes: arr.map(x => ((x % 12) + 12) % 12),
        label: coachNoteName(root),
        isChange: false, chordName: null,
        state: 'pending', hit: null
      };
    });
    /* hideNames (sight-reading, e.g. ca-21): the Ready screen's "You'll
       play:" line must not spell out the note names either, or it gives
       away the answer the tab board hides. */
    desc = hideNames
      ? t('coach.desc.melodyHidden', { count: slots.length })
      : t('coach.desc.melody', { count: slots.length,
          list: slots.slice(0, 10).map(s => s.label).join('–') + (slots.length > 10 ? '…' : '') });
  }

  /* BPM: start from the sibling ▶ Play slider when there is one (shared
     reader in app.js). Capped: one hit per click, keep it humane. */
  let bpm = readGroupBpm(btn, 60);
  if (!(bpm >= 30)) bpm = 60;
  bpm = Math.min(120, bpm);

  const card = document.createElement('div');
  card.className = 'coach-card';
  card.id = 'coach-card';
  card.innerHTML =
    `<div class="coach-head">
       <span class="coach-title">${gcIco('mic')} ${t('coach.title')}</span>
       <span class="coach-mic" id="coach-mic" hidden><span class="coach-mic-dot"></span>${t('coach.micOn')}</span>
       <button type="button" class="coach-x" onclick="coachClose()" aria-label="${t('coach.closeAria')}">&#x2715;</button>
     </div>
     <div class="coach-body" id="coach-body"></div>
     ${coachFootHtml(true)}`;
  const anchor = btn.closest('.bpm-control-group') || btn.parentElement;
  anchor.insertAdjacentElement('afterend', card);

  /* The card renders THIS tab's own board, and the page's copy of the same
     board sits directly underneath it, so the listening screen would show
     the identical TAB twice. Hide the page's for as long as the
     card is open; coachClose puts it back. Only when the card actually has
     a board of its own to replace it with. */
  const hiddenTabs = [];
  if (mode === 'melody' && tabNotes){
    const tabBody = anchor.closest('.tab-body');
    if (tabBody){
      /* A class, not [hidden]: .tab-board sets its own display, which
         out-specifies the UA's [hidden]{display:none} — the attribute does
         nothing here. */
      tabBody.querySelectorAll(':scope > .tab-board, :scope > .tab-phrase').forEach(el => {
        if (card.contains(el)) return;
        el.classList.add('coach-dup-hidden');
        hiddenTabs.push(el);
      });
    }
  }

  coach = {
    phase: 'ready', mode, slots, desc, bpm, tabNotes, tabDerived, hideNames, hiddenTabs, chordShapes,
    beatMs: 60000 / bpm,
    card, streakKey: 'coachStreak:' + (btn.dataset.chords || btn.dataset.midis),
    drillId: btn.dataset.chords || btn.dataset.midis,
    /* Checklist skills this drill vouches for (app.js coachSkillsAttr). The
       report writes its level to each, and the "I've got it!" gate reads it. */
    skillIds: (btn.dataset.coachskills || '').split(',').filter(Boolean),
    events: [], pendings: [], looks: [],
    gridOffset: 0, listenStart: 0, timeouts: [],
    smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, lastPitchT: 0, lastMatchT: 0,
    pulseStreak: 0, pulseMuted: false   // visual beat-pulse fade state
  };
  // Usage counts (app/save.js): a Listening Coach card opened; not from a locked set's read-only preview (btn is passed).
  if (typeof countToolOpen === 'function') countToolOpen('coach', btn);
  coachRenderReady();
  card.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
}

/* The card's one-line description, read off the slots the drill really has.
   COACH_MAX_SLOTS cuts the second pass short from 5 chords up (7 power
   chords: one pass, then the first one again; 8 chords: one pass), so
   "twice through" is said only when both passes fit. */
function coachChordDesc(chords, slotCount){
  const per = COACH_BEATS_PER_CHORD;
  if (chords.length === 1) return t('coach.desc.chordsOne', { names: chords[0].n });
  const shown = Math.min(chords.length, Math.floor(slotCount / per));
  const names = chords.slice(0, shown).map(c => c.n).join(' → ');
  const passes = Math.floor(slotCount / (chords.length * per));
  if (passes >= 2) return t('coach.desc.chordsMulti', { names });
  const again = (slotCount - chords.length * per) / per;
  if (passes === 1 && again > 0){
    return t('coach.desc.chordsOnceThen', { names,
      again: chords.slice(0, again).map(c => c.n).join(' → ') });
  }
  return t('coach.desc.chordsOnce', { names });
}

function coachChordSlots(chords){
  /* 1 chord: 8 strums; 2+ chords: 2 passes through the loop, cut off at
     COACH_MAX_SLOTS from 5 chords up (coachChordDesc says so). */
  const cycles = 2;
  const slots = [];
  for (let c = 0; c < cycles && slots.length < COACH_MAX_SLOTS; c++){
    chords.forEach(ch => {
      for (let b = 0; b < COACH_BEATS_PER_CHORD; b++){
        if (slots.length >= COACH_MAX_SLOTS) return;
        const midis = (ch.m || []).map(Number);
        slots.push({
          midi: midis.length ? Math.min.apply(null, midis) : null,
          classes: midis.map(x => ((x % 12) + 12) % 12),
          label: b === 0 ? ch.n : '·',
          isChange: b === 0 && slots.length > 0 && slots[slots.length - 1].chordName !== ch.n,
          chordName: ch.n,
          state: 'pending', hit: null
        });
      }
    });
  }
  return slots;
}

function coachNoteName(midi){
  return NOTES[((midi % 12) + 12) % 12].replace('#', '♯');
}

/* Derive a fingering for a bare midi list: find the lowest 4-fret box
   (open position first) that fits EVERY note — so a Pattern-1 climb lands
   on the frets 5–8 box, not a scattered lowest-fret mapping. Notes are
   placed thickest-string-first inside the box, the way scale boxes are
   taught. Returns [{string,fret,note,midi},…] for renderTabBlock, or null
   (mini-chords / out-of-range) — then the card just shows no tab. */
function coachDeriveTabNotes(midis){
  const flat = [];
  for (const m of midis){
    if (Array.isArray(m)) return null;
    const n = Number(m);
    if (!isFinite(n) || n < 40 || n > 88) return null;
    flat.push(n);
  }
  const labels = ['e','B','G','D','A','E'];      // TAB_STRINGS order (1st → 6th)
  const opens  = [64, 59, 55, 50, 45, 40];
  const tryPos = p => {
    const out = [];
    for (const m of flat){
      let pick = null;
      for (let si = 5; si >= 0; si--){
        const fret = m - opens[si];
        if (fret >= p && fret <= p + 3){
          pick = { string: labels[si], fret, note: coachNoteName(m), midi: m };
          break;
        }
      }
      if (!pick) return null;
      out.push(pick);
    }
    return out;
  };
  for (let p = 0; p <= 12; p++){
    const out = tryPos(p);
    if (out) return out;
  }
  /* No single box fits — greedy lowest-fret fallback so SOMETHING useful shows. */
  return flat.map(m => {
    let best = null;
    for (let si = 5; si >= 0; si--){
      const fret = m - opens[si];
      if (fret >= 0 && (!best || fret < best.fret)) best = { string: labels[si], fret, note: coachNoteName(m), midi: m };
    }
    return best;
  });
}

/* The expected notes as a real TAB grid (reuses app.js's renderTabBlock —
   same board students read everywhere else, speaker buttons included). */
function coachTabHtml(){
  if (!coach || !coach.tabNotes || coach.mode !== 'melody' || typeof renderTabBlock !== 'function') return '';
  return `<div class="coach-tab">${renderTabBlock(coach.tabNotes, 0, 0, coach.hideNames)}` +
    (coach.tabDerived ? `<div class="coach-tab-hint">${t('coach.tabHint')}</div>` : '') +
    `</div>`;
}

/* ══════════ Card phases ══════════ */

function coachBody(){ return document.getElementById('coach-body'); }

function coachRenderReady(msg){
  if (!coach) return;
  const body = coachBody();
  if (!body) return;   // card panel isn't in the DOM (e.g. replaced by a language switch)
  coach.phase = 'ready';
  body.innerHTML =
    (msg ? `<div class="coach-note">${escHtml(msg)}</div>` : '') +
    `<div class="coach-target">${t('coach.target.label')} <strong>${escHtml(coach.desc)}</strong></div>
     ${coachTabHtml()}
     <div class="coach-bpm-row">
       <button type="button" class="tp-btn" onclick="coachNudgeBpm(-5)">&#x2212;5</button>
       <span class="coach-bpm-readout" id="coach-bpm-readout">${coach.bpm} BPM</span>
       <button type="button" class="tp-btn" onclick="coachNudgeBpm(5)">+5</button>
     </div>
     <div class="coach-tip">${t(coach.mode === 'chords' ? 'coach.tip.readyChords' : 'coach.tip.readyMelody')}</div>
     ${coachMicFoldHtml(coachSetupLineHtml())}
     <button type="button" class="coach-start" onclick="coachStartCheck()">&#x25B6; ${t('coach.start')}</button>`;
}

function coachNudgeBpm(d){
  if (!coach || coach.phase !== 'ready') return;
  coach.bpm = Math.min(120, Math.max(30, coach.bpm + d));   // floor matches coachOpen's accepted minimum, or "−" could raise the tempo on a slow step
  coach.beatMs = 60000 / coach.bpm;
  const el = document.getElementById('coach-bpm-readout');
  if (el) el.textContent = coach.bpm + ' BPM';
}

async function coachStartCheck(){
  if (!coach || (coach.phase !== 'ready' && coach.phase !== 'report')) return;
  // Collection is on and this device hasn't answered yet: ask first.
  if (micRecShouldAsk() && coachBody()){ coachBody().innerHTML = micRecAskHtml('coach'); return; }

  /* One mic owner at a time — the tuner hands over. */
  coachEvictTuner();

  /* The games share the mic pipeline — hand it over cleanly first. */
  if (typeof gamesStopMic === 'function') gamesStopMic();

  const session = coach;
  if (!coachStream && !(await coachAcquireMic({ el: coachBody(), records: true }))){
    if (coach === session) coachRenderReady(coachMicFailMsg());
    return;
  }
  await coachEnsureRunning();
  if (coach !== session){ coachReleaseMicIfIdle(); return; }   // card closed during the prompt
  if (!coachBody()){ coachReleaseMicIfIdle(); return; }   // card panel was replaced in the DOM during the prompt (e.g. a language switch rebuilt the module panel)
  if (document.hidden){   // tab was backgrounded while the prompt was open
    coachMicOff();
    coachRenderReady(t('coach.paused.backgrounded'));
    return;
  }
  /* AFTER the guards: silence anything the site itself is playing (demo
     sequences, chord strums, metronome) — including audio started while the
     permission prompt was open — so the mic doesn't score the speakers. */
  stopAllDemoAudio();
  const micEl = document.getElementById('coach-mic');
  if (micEl){
    micEl.hidden = false;
    /* Surface the active capture device so a wrong-mic pickup (AirPods,
       iPhone Continuity camera mic) is self-evident rather than reading as
       a "couldn't hear" false failure. */
    const track = coachStream && coachStream.getAudioTracks()[0];
    const label = track && track.label ? track.label : '';
    micEl.innerHTML = '<span class="coach-mic-dot"></span>' +
      (label ? t('coach.micOnDevice', { device: escHtml(label) }) : t('coach.micOn')) +
      '<span class="coach-mic-level" id="coach-mic-level"><i></i><i></i><i></i></span>';
    coachMicLevelLast = -1;   // new <i> elements — force the next frame to (re)apply lit classes
  }

  /* Fresh attempt state */
  coach.slots.forEach(s => { s.state = 'pending'; s.hit = null; s.loose = false; });
  coach.events = []; coach.pendings = []; coach.looks = [];
  coach.gridOffset = 0; coach.smoothRms = 0; coach.smoothHf = 0; coach.lastOnsetT = -1e9;
  coach.lastPulse = -1; coach.frameNo = 0; coach.lastPitchT = 0; coach.lastMatchT = 0;
  coach.pulseStreak = 0; coach.pulseMuted = false;

  /* Count-in: 4 clicks, last one higher = "go". The tab stays on screen so
     the fretting hand can get in position while the clicks run. */
  coach.phase = 'countin';
  /* Same lane the listening screen uses, with the count digit sitting in the
     exact spot the note readout will appear — so the eye is already in the
     right place on beat 1 instead of hunting for what moved. */
  const firstLabel = coach.mode === 'chords'
    ? (coach.slots[0].chordName || coach.slots[0].label)
    : (coach.hideNames ? '' : coach.slots[0].label);
  coachBody().innerHTML =
    coachChordsHtml(coach.slots[0] && coach.slots[0].chordName) +
    `<div class="coach-lane" id="coach-lane">
       <div class="coach-lane-head">
         <span class="coach-lane-now" id="coach-count">&nbsp;</span>
         <span class="coach-lane-lbl">${t('coach.lane.countIn')}</span>
         <span class="coach-lane-next">${firstLabel ? t('games.common.next') + ' ' + escHtml(firstLabel) : ''}</span>
       </div>
       ${coach.mode === 'melody' ? (coachTabHtml() || coachStripHtml()) : coachStripHtml()}
     </div>`;
  // A consented recording runs from here to the end of the take.
  if (micRecStart('coach')){
    if (micEl) micEl.insertAdjacentHTML('beforeend', micRecBadgeHtml());
    else coachBody().insertAdjacentHTML('afterbegin', micRecBadgeHtml());
  }
  coachCountIn(coach, 'coach-count', () => {
    if (!coach || !coachBody()) return;   // card panel may have been replaced in the DOM during the count-in (e.g. a language switch rebuilt the module panel)
    coach.phase = 'listening';
    coachRenderListening();
  });

  if (coachRaf) cancelAnimationFrame(coachRaf);
  coachLoop();
}

/* Mic pipeline shared by the Coach card and Note Hunt: raw-audio capture →
   band-limit to the guitar's range (same as the tuner) → analyser.
   Returns false if the mic is denied. Single-flight: while a permission
   prompt is pending, concurrent callers await the SAME acquisition — a
   double-click can never open a second stream and orphan the first. */
/* The tuner-eviction snippet, in one place for every call site. */
function coachEvictTuner(){
  if (typeof tunerRunning !== 'undefined' && tunerRunning && typeof closePopup === 'function'){
    closePopup('tuner');
  }
}

/* Why the last coachAcquireMic() failed: the getUserMedia error's name, or
   'setup' when the mic opened but the audio graph behind it didn't. One
   "access denied — check browser permissions" line for every failure would
   send a student whose mic was simply missing, or held by another app (a
   video call), to a permission setting that was already on. */
let coachMicFailName = '', coachMicRetry = false;   // coachMicRetry: that refusal left the question open (the box closed with X)
/* The line for a failed coachAcquireMic(). A refusal gets the tuner's
   lock-icon steps (tools.micDenied, one wording for every mic feature),
   or micpre.again when the browser's box was only closed (coachMicRetry),
   plus the caller's `extraKey` when it goes on without the mic (Note Call:
   tap the frets; its Start does not ask again, so never micpre.again). No
   mic, a busy mic, a failed setup each say so; a given-up start ('cancelled',
   see coachMicAsk) says nothing. */
function coachMicFailMsg(extraKey){
  if (coachMicFailName === 'cancelled') return '';
  if (/^(NotAllowedError|SecurityError|PermissionDeniedError)$/.test(coachMicFailName)) return t(coachMicRetry && !extraKey ? 'micpre.again' : 'tools.micDenied') + (extraKey ? ' ' + t(extraKey) : '');
  return t(coachMicFailName === 'setup' ? 'coach.mic.failed' : 'coach.mic.unavailable');
}

/* ── Before the browser asks ──
   Opened straight from Start, the browser's own "Allow microphone?" box
   has nothing on the page saying why. So, for a caller with a place for
   it (`ask.el`), coachAcquireMic asks the Permissions API first.
   Only `prompt` changes anything: a panel there, one line and one button,
   "Turn on the microphone"; only its click goes on to getUserMedia. Every
   other answer (granted, denied, no API, a throw, no answer in
   COACH_MIC_PERM_WAIT_MS) goes straight to getUserMedia as before, which
   stays the only judge of a refusal: a managed Chromebook's policy can
   allow the mic while the API says otherwise. Once
   getUserMedia has given this browser the mic, the panel never shows again
   (COACH_MIC_OK_KEY, removed by a refusal); a question that went unanswered
   is not asked again on this page. No `ask` (the trainer): no question.
   The panel holds no mic and starts nothing. Its wait ends with the click,
   or is given up ('cancelled') by another start, coachMicOff(),
   gamesStopMic() (leaving a game, the tuner, a Coach check), ncStopAll, or
   its place leaving the page before it was drawn; a hidden tab keeps it.
   A given-up start returns false, coachMicFailName 'cancelled'; each
   caller's own "still mine?" guard decides what to draw. Nothing here
   touches the constraints or the audio graph. */
const COACH_MIC_PERM_WAIT_MS = 1500;
const COACH_MIC_OK_KEY = 'gc-mic-ok';   // device-level, not a student's: '1' = this browser has given this site the mic
let coachMicAsk = null;        // the panel waiting for its click: { resolve }
let coachMicPermSlow = false;  // the question once went unanswered: skipped for the rest of this page
function coachMicOkGet(){ try { return localStorage.getItem(COACH_MIC_OK_KEY) === '1'; } catch(e){ return false; } }
function coachMicOkSet(on){ try { if (on) localStorage.setItem(COACH_MIC_OK_KEY, '1'); else localStorage.removeItem(COACH_MIC_OK_KEY); } catch(e){} }
async function coachMicPermState(){
  if (coachMicPermSlow) return '';
  let timer = null;
  try {
    if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return '';
    const late = new Promise(res => { timer = setTimeout(() => { coachMicPermSlow = true; res(null); }, COACH_MIC_PERM_WAIT_MS); });
    const st = await Promise.race([navigator.permissions.query({ name: 'microphone' }), late]);
    const s = st && st.state;
    return s === 'granted' || s === 'prompt' || s === 'denied' ? s : '';
  } catch(e){ return ''; }
  finally { clearTimeout(timer); }
}
/* `records`: the screen can record a consented take (the Coach, Note
   Runner, Power Chord Switch, Note Hunt, Riff Runner's Wait Mode, Pentatonic
   Simon Guitar Hero). Its line holds whatever the student or the
   teacher chooses while the panel waits; elsewhere "no sound is recorded"
   is true. Both say "sound": scores are saved. */
function coachMicAskHtml(records){
  const line = t(records ? 'micpre.lineRec' : 'micpre.line');
  return `<div class="micrec-ask micpre-ask" role="group" aria-label="${escHtml(line)}">
       <p class="micrec-q">${gcIco('mic')} ${escHtml(line)}</p>
       <div class="micrec-btns">
         <button type="button" class="coach-start" onclick="coachMicAskGo()">${escHtml(t('micpre.button'))}</button>
       </div>
     </div>`;
}
function coachMicAskGo(){
  const a = coachMicAsk;
  if (a){ coachMicAsk = null; a.resolve(true); }
}
/* The acquisition waiting on the panel is over: a start that asks next must
   not be handed that given-up promise, so the single-flight slot is freed
   here, in the same tick (its own .finally only clears it if still its own). */
function coachMicAskCancel(){
  const a = coachMicAsk;
  if (a){ coachMicAsk = null; coachAcquirePending = null; a.resolve(false); }
}
let coachAcquirePending = null;
function coachAcquireMic(ask){
  /* An older start still waiting on its panel gives way: it returns false
     ('cancelled') and this start asks again in its own place. */
  coachMicAskCancel();
  if (coachAcquirePending) return coachAcquirePending;
  const p = coachAcquireMicInner(ask).finally(() => { if (coachAcquirePending === p) coachAcquirePending = null; });
  coachAcquirePending = p;
  return p;
}
async function coachAcquireMicInner(ask){
  coachMicFailName = ''; coachMicRetry = false;
  if (ask && ask.el && !coachMicOkGet() && (await coachMicPermState()) === 'prompt'){
    if (!ask.el.isConnected){ coachMicFailName = 'cancelled'; return false; }
    const go = await new Promise(resolve => {
      coachMicAsk = { resolve };
      ask.el.innerHTML = coachMicAskHtml(!!ask.records);
    });
    if (!go){ coachMicFailName = 'cancelled'; return false; }
    // The panel may have waited a while: the tuner can have opened since the
    // caller's own coachEvictTuner(). One mic owner at a time, as before.
    coachEvictTuner();
  }
  // One mic owner at a time: the rail/module recorder holds a plain
  // {audio:true} stream (all processing on) — stop it before opening this
  // processing-off stream, or two sessions with conflicting constraints
  // share the device and the recorder captures the game's reference tones.
  // Covers every coachAcquireMic call site (games included), not just
  // coachOpen's own stopAnyRec.
  if (typeof stopAnyRec === 'function') stopAnyRec();
  try {
    /* voiceIsolation: ChromeOS (and Chrome on newer platforms) can run a
       speech-only filter on the built-in mic, which treats a held guitar
       note as noise to remove. Asked off by name; a browser that doesn't
       know the constraint ignores it. */
    coachStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false,
               voiceIsolation: false },
      video: false
    });
  } catch(e) {
    coachMicFailName = (e && e.name) || 'Error';
    if (coachMicFailName === 'NotAllowedError'){ coachMicOkSet(false); if (ask) coachMicRetry = (await coachMicPermState()) === 'prompt'; }
    return false;
  }
  coachMicOkSet(true);
  // getUserMedia already succeeded and coachStream is live at this point —
  // if any node construction below throws (e.g. a browser's audio-context
  // limit after many opens/closes in one session), fall through to the catch
  // and release the stream rather than leaving the mic hot with no caller
  // able to retry (coachAcquireMic has no try/catch around this call).
  try {
    coachCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = coachCtx.createMediaStreamSource(coachStream);
    // Boost quiet mics (Chromebooks especially) BEFORE any thresholding —
    // see COACH_MIC_GAIN's comment for why a fixed gain beats re-enabling AGC.
    const gainNode = coachCtx.createGain();
    gainNode.gain.value = COACH_MIC_GAIN;
    const hp = coachCtx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 70; hp.Q.value = 0.7;
    const lp = coachCtx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.7;
    coachAnalyser = coachCtx.createAnalyser();
    coachAnalyser.fftSize = COACH_FFT;
    coachAnalyser.smoothingTimeConstant = 0;
    src.connect(gainNode); gainNode.connect(hp); hp.connect(lp); lp.connect(coachAnalyser);
    coachFrameBuf = new Float32Array(COACH_FFT);
    // Safari creates a context `suspended` when construction happens after an
    // awaited getUserMedia — the user-gesture window has already closed by
    // then. A suspended context's analyser reads all zeros: RMS 0, no onsets,
    // no pitch, every take reports "couldn't hear." Chrome credits the page's
    // earlier gesture and is unaffected either way.
    if (coachCtx.state !== 'running'){
      try { await coachCtx.resume(); } catch(e){}
    }
    // Belt-and-suspenders: Safari can also suspend a live context on an audio
    // route change (AirPods connecting/disconnecting mid-session).
    coachCtx.onstatechange = () => {
      if (coachCtx && coachCtx.state === 'suspended') coachCtx.resume().catch(()=>{});
    };
  } catch(e) {
    coachMicOff();
    coachMicFailName = 'setup';
    return false;
  }
  window.coachMicLive = true;   // cleared in coachMicOff — set/clear live in ONE pair
  return true;
}

/* Re-resume at every check start, not just at acquisition — covers the same
   Safari route-change suspension as coachAcquireMicInner's statechange
   listener, for the case where it fires between checks rather than during
   one. Silent on failure; the mic-level chip is what surfaces a still-dead
   context to the student. */
async function coachEnsureRunning(){
  if (coachCtx && coachCtx.state !== 'running'){
    try { await coachCtx.resume(); } catch(e){}
  }
}

/* A stale caller (its card/panel closed during the permission prompt) must
   not tear down the stream directly — a newer session may have adopted it via
   the shared single-flight acquisition. Defer one tick: if nothing is
   actively listening by then, the stream is orphaned and gets released. */
function coachReleaseMicIfIdle(){
  setTimeout(() => {
    const active = (coach && (coach.phase === 'countin' || coach.phase === 'listening')) ||
                   (typeof scMicActive === 'function' && scMicActive()) ||   // the strum-pattern check (coach-strumcheck.js)
                   fretRunning || (cc && cc.micOn) || (sr && sr.micOn) || (rn && rn.micOn) ||
                   (nr && nr.micOn) || psgRunning ||
                   (typeof ncMicActive === 'function' && ncMicActive());   // Note Call (app.js)
    if (!active) coachMicOff();
  }, 0);
}

/* One analyser read per frame, shared by all three loops (they're mutually
   exclusive). Reuses a single buffer — a fresh 16KB Float32Array per rAF
   frame is real GC pressure on a Chromebook. Returns the RMS of the newest
   ~21ms; the samples stay in coachFrameBuf for the pitch detector.
   Also computes the RMS of the first-difference signal (coachHfRms): a pick
   attack is broadband, so it jumps in this channel even while the PREVIOUS
   string is still ringing — where the full-band RMS barely moves. That
   ringing bed is exactly a scale climb, so the coach's onset detector
   checks both channels.

   CATCH-UP (Chromebooks). The levels used to come from the
   newest 1024 samples only. At 60 fps that is every sample; on a busy
   classroom Chromebook frames arrive 30–80 ms apart, so most of the audio
   between two frames was never looked at — a short pick attack that fell
   in the gap left no onset at all, and one that was caught was stamped
   with the frame's time, up to a whole frame late. Now every 1024-sample
   window that ENDS inside the audio that arrived since the last read is
   measured (hop 512), the frame reports the loudest of them, and
   coachOnsetAt is the moment the jump arrived rather than the moment the
   frame ran. At 60 fps there is one window and nothing changes. A gap
   longer than COACH_CATCHUP_MAX_MS means the caller wasn't reading (a
   game's listen-to-me phase, a paused loop) — that old audio is not
   scanned, or a game's own reference tone would read as a pluck.
   One limit under that: the analyser only holds COACH_FFT samples (about
   85 ms at 48 kHz), so a gap between ~85 and 150 ms (a frame rate under
   ~12 fps) is scanned only as far back as the buffer still reaches — the
   start of that gap is already gone. The loop stops at the buffer's start
   rather than reading past it. */
const COACH_LVL_WIN = 1024, COACH_LVL_HOP = 512;
const COACH_CATCHUP_MAX_MS = 150;
let coachHfRms = 0;
let coachBgRms = 0, coachBgPrev = 0;
let coachOnsetAt = 0;          // performance.now() time the frame's jump arrived
let coachReadCtx = null, coachReadCtxT = 0;
function coachReadFrame(){
  coachAnalyser.getFloatTimeDomainData(coachFrameBuf);
  const buf = coachFrameBuf, L = buf.length, N = COACH_LVL_WIN;
  const sr = coachCtx.sampleRate, ct = coachCtx.currentTime;
  const nowT = performance.now();
  let fresh = 0, cold = true, gapMs = 16.667;
  if (coachReadCtx === coachCtx){
    gapMs = (ct - coachReadCtxT) * 1000;
    if (gapMs > 0 && gapMs <= COACH_CATCHUP_MAX_MS) fresh = Math.round(gapMs / 1000 * sr);
    cold = gapMs > 1000;
  }
  coachReadCtx = coachCtx; coachReadCtxT = ct;
  /* The easings follow the audio that actually went by, capped at 1 s —
     separately from the catch-up scan's 150 ms limit. Falling back to the
     60 fps step (18%) for a gap over 150 ms would let a 160 ms stall just
     after a pluck leave the smoothed level at a third of the note, and the
     next frame fire the phantom second onset again; and a frame with no new
     audio (gap 0) would ease as if 16.7 ms had passed. */
  const dt = Math.max(0, Math.min(gapMs, 1000));
  coachSmoothA = 1 - Math.pow(0.82, dt / 16.667);
  const bgA = 1 - Math.pow(0.5, dt / 400);
  // Window ends, newest first: always the newest; older ones only while
  // they still end a hop past the previous read's newest window (so a
  // 60 fps frame, whose fresh audio the newest window already covers,
  // reads exactly one) and start inside the buffer.
  let rms = 0, hf = 0;
  const wins = [];
  for (let end = L; end === L || (end > L - fresh + COACH_LVL_HOP && end - N >= 1); end -= COACH_LVL_HOP){
    let sum = 0, dsum = 0;
    for (let i = end - N; i < end; i++){
      const v = buf[i];
      sum += v * v;
      const d = v - buf[i - 1];
      dsum += d * d;
    }
    const w = { end, rms: Math.sqrt(sum / N), hf: Math.sqrt(dsum / N) };
    wins.push(w);
    if (w.rms > rms) rms = w.rms;
    if (w.hf > hf) hf = w.hf;
  }
  // Arrival = the OLDEST window already near the frame's peak — where the
  // jump began, not where it topped out.
  let arrive = wins[0];
  for (let k = wins.length - 1; k >= 0; k--){
    const w = wins[k];
    if (w.rms >= rms * 0.8 || w.hf >= hf * 0.8){ arrive = w; break; }
  }
  coachOnsetAt = nowT - (L - arrive.end) / sr * 1000;
  coachHfRms = hf;
  // The room's level, slow (half-life 400 ms) — coachSettlePitch compares a
  // pluck against the value from BEFORE the pluck's own frame (coachIdleTick
  // records it on that frame for a pluck it adopts).
  /* A cold start (first read on this mic, or after a second or more of
     not reading) seeds the room level from this frame: starting from 0 —
     or from an old session's level — made the first pluck in a loud room
     "stand out" against nothing, so a neighbour's note could settle as the
     student's wrong note and end a Simon run. */
  if (cold) coachBgRms = rms;
  coachBgPrev = coachBgRms;
  coachBgRms += (rms - coachBgRms) * bgA;
  coachUpdateMicLevel(rms);
  if (micRec && micRec.live) micRecFrame(nowT);
  return rms;
}

/* The onset detectors' smoothed levels (smoothRms / smoothHf on each
   loop's state) ease toward the frame's level. That easing was 18% PER
   FRAME — tuned at 60 fps, where the level has settled ~140 ms after a
   pluck. At a Chromebook's 20 fps it was still under half the note's level
   when the refractory window ran out, so the same ringing note fired a
   SECOND onset ~200 ms later — and in the Listening Coach that phantom took
   the next note's slot, so every note after it was graded against the
   wrong answer (found by running the real Coach at 20 fps).
   Now the easing is per unit of TIME: 18% per 16.7 ms, whatever the frame
   rate — identical at 60 fps. */
let coachSmoothA = 0.18;
function coachSmooth(st, rms, hf){
  st.smoothRms += (rms - st.smoothRms) * coachSmoothA;
  st.smoothHf += (hf - st.smoothHf) * coachSmoothA;
}

/* The mic hears a note after it is played — the device's input path, plus
   the speaker delay on the count-in click the student is playing along to.
   Classroom Chromebooks measured 40–120 ms. Default 50: the 70 confirmed
   at school also covered the frame lag a once-per-frame reader adds
   (~15–35 ms at Chromebook frame rates, by simulation), which
   coachReadFrame's catch-up does not have. One number per MACHINE: Note Runner's slider sets it
   (nrMicOffset, localStorage) and every beat-graded flow reads it here. */
function coachMicLatencyMs(){ return nrOffset(); }

/* YIN readings for every analyser window that ends after `sinceT` + 40 ms
   and no earlier than `minEndT` (both performance.now() times), oldest
   first. A 60 fps frame yields at most one — the old one-reading-per-frame
   behaviour; a slow Chromebook frame holds two unread windows (48 kHz) and
   gets both, so a 3-reading consensus doesn't take 3 slow frames. Each
   entry is { t: window end, midi: number|null } — callers advance their
   spacing clock to t whether or not a pitch was found, as before.
   `clarity` is coachDetectPitch's gate — or an array of gates, strictest
   first, where a window the first finds no pitch in is read again at the
   next (coachDetectPitch walks the list itself). Only the power-chord
   listeners pass an array: Riff Runner's Wait Mode and Note Call's power
   mode RNW_POWER_CLARITY, Power Chord Switch that list and then the 0.55
   chord gate (rule A: ccLoop); every other caller passes a
   number or nothing. */
function coachPitchReadings(sinceT, minEndT, clarity){
  const out = [];
  const buf = coachFrameBuf, L = buf.length, sr = coachCtx.sampleRate;
  const W = Math.min(L, sr > 60000 ? 4096 : 2048);
  const step = Math.ceil(0.040 * sr);
  const nowT = performance.now();
  for (let end = L; end - W >= 0; end -= step){
    const endT = nowT - (L - end) / sr * 1000;
    if (endT < minEndT || endT - (sinceT || 0) < 40) break;
    const f = coachDetectPitch(buf, sr, clarity, end);
    out.unshift({ t: endT, midi: f > 0 ? 69 + 12 * Math.log2(f / 440) : null });
  }
  return out;
}

/* LOUD ROOMS. With twenty guitars going, YIN locks onto
   whichever note is loudest in each window, so a student's readings come
   back as their own note mixed with their neighbours'. Asking "do the
   readings agree on ONE note?" then fails a student who played the right
   thing. But every listener here already knows the note it is waiting
   for, so it can also ask "is THAT note a big share of what was heard?" —
   the same vote the chord checks use.

   The vote counts the EXACT note or the octave above it (the 2nd harmonic
   a Chromebook mic hears on low strings) — never the pitch class. Swept in
   simulation with other guitars 40% / 70% as loud as the student, 160
   notes each: right notes 148 -> 154 and 92 -> 106; a note a half step off
   passed 3 and 6 more times than before (of 160); a note a fifth or a
   fourth off, no more than before. Counting the pitch class instead
   passed far more wrong notes a fifth off (YIN reads those an octave
   below the target), and a lower bar than half passed more half-steps.
   A wrong verdict still needs the readings to agree on the wrong note.

   coachTargetShare: fraction of `readings` (fractional midis) within 0.6
   semitone of any of the exact midis in `targets`. */
const COACH_VOTE_SHARE = 0.5;
/* How far off a reading may sit and still count for the target. A loud
   room pulls a student's note sharp or flat (it beats against a
   neighbour's nearby note), and some right notes still fail on readings
   0.6–0.8 semitone off. 0.75 was tried in the in-page Note Runner test
   and made no measurable difference, so it stays at the safer 0.6 until
   real classroom recordings say otherwise. */
const COACH_VOTE_TOL = 0.6;
function coachTargetShare(readings, targets){
  if (!readings.length || !targets || !targets.length) return 0;
  let hit = 0;
  for (let k = 0; k < readings.length; k++){
    const r = readings[k];
    if (targets.some(m => Math.abs(r - m) <= COACH_VOTE_TOL)) hit++;
  }
  return hit / readings.length;
}

/* The one-pluck-one-answer listeners (Note Hunt, Pentatonic Simon Guitar
   Hero, Riff Runner's Wait Mode, Note Call in app.js) all settle a note the
   same way: readings from COACH_ATTACK_SKIP after st.attackT, >= 40 ms
   apart, the last five kept. The note is settled when
     · 3 of those 5 sit on one of `targets` (exact midis — the octave still
       matters to every judge) — the loud-room vote above; or
     · the LATEST FOUR agree within 0.6 semitone — the note, right or
       wrong. One more than the vote needs on purpose: in a loud room a
       neighbour's note can hold for three readings, and a wrong verdict
       costs the student a try (and ends a Simon run). Requiring EVERY kept
       reading to agree would let one stray reading block the answer until
       five clean ones had followed it.

   LOUD ROOMS, part 2. These loops have no onset detector of their own:
   the first frame over the gate after silence was the pluck. In a loud
   room the level never falls back under the gate, so the "pluck" was
   whatever the room was doing when listening began, and the readings
   that settled were a neighbour's note — a "wrong note" hint for a
   student who hadn't played yet. So, in here:
     · a new onset (coachOnsetTick, the same detector as the Coach)
       restarts the readings at that pluck — and the callers run it on the
       frames they aren't listening too (coachIdleTick), so a new pluck
       also ends their wait for silence;
     · a NON-target note is only reported when its pluck stood out — at
       least COACH_STANDOUT x the room's level just before it
       (coachBgPrev). The student's guitar, nearest the mic, does; a
       neighbour's mostly doesn't. A quiet room clears it by miles;
     · the target vote has a lower bar of its own, COACH_STANDOUT_TARGET:
       without one, a neighbour who happened to play the target note
       answered for a student who had played a wrong one.
   Tuned with tools/mic-sim/tune.mjs (synthetic guitars, not
   real ones — 240 prompts per cell at 20 fps; a quiet room, one neighbour
   at half the student's level plucking every 150–550 ms, and a classroom
   of 6–10 neighbours at 0.08–0.35 of the student's level over a din).
   Columns: right notes counted first time / false "wrong note" hints on
   right notes / wrong notes counted right:
                          quiet          one neighbour   classroom
     no gating            100 / 0 / 0    13 / 86 / 17    69 / 18 / 5
     2026-10-07 code       93 / 0 / 0    50 / 13 / 15    67 /  5 / 2
     now (3x and 2x)      100 / 0 / 0    42 /  3 / 0     76 /  0 / 0
     now, at 60 fps       100 / 0 / 0    41 /  1 / 0     76 /  1 / 0
   (The quiet-room and classroom gains are mostly coachIdleTick; the
   bars below are what took wrong-counted-right to 0.) The cost: next to
   one loud neighbour a few right notes wait for a clearer pluck, and a
   wrong note there usually gets no "wrong note" hint at all (5% caught,
   against 36% before) — the game just keeps listening. At 2.5x / 1.75x
   the classroom read 81 / 2 / 1. Removed in the same pass: a learned "how
   loud are this student's right notes" level (COACH_MY_FRAC, a 30 s fade,
   a pull-down), which with these bars changed nothing in any room except
   costing a student who played softer after a loud note a few percent —
   the lockout a review had traced to it.
   The student's own last note is not "the room" (2026-12-07; COACH_OWN_MS,
   COACH_OWN_FLOOR). In a quiet room the level just before a pluck is
   mostly the student's OWN last note, still ringing, so a right note
   played about a second after it often failed the 2x bar. Now, for a
   pluck within COACH_OWN_MS of the student's last RIGHT note (a target
   this returned, by either rule) while the room before it is no louder
   than that note's attack, the target vote measures it against the room
   as it was under that note, floored at COACH_OWN_FLOOR x the room now
   (so the bar is never under 1.4x). Never for a target in the same pitch
   class as that last right note: on a repeated note the readings are the
   student's own note still ringing, and a knock over it would pass. A wrong
   verdict never counts as the student's own, but it does not end the window
   either: a student who plays a wrong note within COACH_OWN_MS of a right
   one, and then a neighbour who plays the target, is credited as often as if
   the student had played nothing (Wait Mode, 0.6-0.9x, 9 -> 47 of 64 at 20
   fps). The 3x bar is untouched. Measured in a quiet room (scratch harnesses
   around the real loops, paired seeds; both sides with coachIdleTick's fix
   below): Wait Mode, plucks for 384 right notes 1.0 s apart, 922 -> 514 at 20
   fps and 805 -> 482 at 60; 0.7 s apart 1,104 -> 716 and 1,010 -> 649.
   Pentatonic Simon Guitar Hero, the next pad 0.6 / 0.7 / 0.9 s after the
   last, 1,500 trials at 20 fps: 4,146 / 2,591 / 1,920 -> 3,098 / 2,109 /
   1,653 plucks (and 1,316 -> 1,436 pads heard at 0.6 s). Knocks: no change in
   these cases (Simon, 6-80 ms knocks after a right note, next pad repeated or
   not, and a knock while the pad before last rings under the last, when both
   die away alike: of the runs that got that far both ways, the same ones
   ended or passed. When the pad before last rings on longer than the last (a
   lower string; tau 1.2 s against 0.6 s), a knock is taken for it more often:
   a 20 ms knock at 0.7-1.5x the pluck, 2 -> 13 of 170 runs; at 1.5-3x, 26 ->
   41; it ended no run; Wait Mode within noise). The cost, accepted because
   Jonathan chose to tune these games for a quieter room (students play one at
   a time): another guitar playing the student's next note within about a
   second of the student's right note passes as the student's far more often
   (one at 0.6-0.9x the student's level, 150-1200 ms after: Wait Mode 108 ->
   448 of 768, Simon 306 -> 650 of 1,200 at 20 fps; at
   0.3-0.6x, 5 -> 127 and 5 -> 278). In the louder rooms (tune.mjs's one
   loud neighbour and classroom, in Wait Mode, 2,880 notes each): wrong
   notes counted right stay 0 (of 960); a note credited to a student who
   played nothing, next to one loud neighbour 14 -> 17 (10 -> 15 with
   one more guitar playing the target), in the classroom 2 -> 0 (1 -> 4).
   Floors 0.9 and 0.5 were measured too (Wait Mode plucks 1.0 s / 0.7 s
   apart at 20 fps, 514 / 716 at 0.7): 0.9 gave less (795 / 1,006) and
   moved the louder rooms by one note; 0.5 more (460 / 527) for three
   times the classroom cost (1 -> 12). The tune.mjs rooms above are
   unchanged: their notes come 2-3 s apart.
   `rms` is this frame's level; `floorT` (optional) is the earliest time a
   pluck may be dated, for a game that has just played its own note.
   `clarity` (optional) goes to coachPitchReadings — left out, the 0.22
   single-note gate; only the power-chord listeners pass one
   (RNW_POWER_CLARITY: Riff Runner's Wait Mode, Note Call's power mode).
   Returns that midi, or null while it's unsettled. st carries
   { attackT, lastPitchT, readings }; this adds its own fields. */
const COACH_STANDOUT = 3;
const COACH_STANDOUT_TARGET = 2;
const COACH_OWN_MS = 1500;
const COACH_OWN_FLOOR = 0.7;
/* The onset detector the one-note listeners share. Returns true when this
   frame holds a new pluck (dated st.onsetT). `detect` false = only keep
   the smoothed levels current — callers run this on every frame they read,
   listening or not, so the level a new pluck is compared against is the
   room's level NOW, not whatever it was the last time they listened. */
function coachOnsetTick(st, rms, floorT, detect){
  if (st.smoothRms == null){ st.smoothRms = rms; st.smoothHf = coachHfRms; st.onsetT = -1e9; }
  const at = Math.max(coachOnsetAt, floorT || 0);
  let hit = false;
  if (detect !== false && at - st.onsetT > COACH_ONSET_REFRACT &&
      ((rms > CHK_ONSET_FLOOR && rms > st.smoothRms * CHK_ONSET_RATIO) ||
       (coachHfRms > CHK_HF_FLOOR && coachHfRms > st.smoothHf * CHK_HF_RATIO))){
    st.onsetT = at;
    hit = true;
  }
  coachSmooth(st, rms, coachHfRms);
  return hit;
}
/* The frames a one-note listener is NOT settling a pluck (waiting for the
   last note to die, a cooldown, under the gate): keep the onset detector
   current, and let a NEW pluck end the wait for silence. In a loud room the
   level never falls under the gate, so "wait for silence" alone would mean
   "wait the full 2.5 s" — and a right note played in that time would have
   died down by the time listening came back.
   A pluck adopted here takes its room level HERE, on its own frame, from
   before that frame (2026-12-07). It was taken on coachSettlePitch's next
   frame, when the room level already held the pluck, so a right note
   played while the last one rang was often refused. Quiet room, right
   notes only, 20 fps: Riff Runner's Wait Mode (a reviewer's probe, 384
   notes a cell) 1.3 s apart 642 plucks before, 530 after, 1.0 s apart
   964 -> 922; Pentatonic Simon Guitar Hero (the next pad played 0.7 s
   after the last, and again every 0.7 s until heard, 1,500 trials)
   2,996 -> 2,591 plucks, 0.9 s apart 2,335 -> 1,920. At 60 fps it
   changes little (Wait Mode 1.0 s apart 816 -> 805).
   The pluck's own first frame is still left out of its loudness
   (attackLvl starts at 0; coachSettlePitch raises it from the next
   frame): counting it let a knock (a desk bump, a pick click) over the
   student's ringing note pass the bars, and the readings after it are
   that ringing note. Simon, a 6 ms knock at 1.5-3x the student's pluck
   amplitude and nobody playing, 600 trials (20 and 60 fps): a repeated
   pad accepted 93 times before, 400 counting that frame, 102 as written;
   a run ended on a false "wrong" 25 / 144 / 35. A longer knock spans two
   frames and still passes more often than before: 20 / 40 / 80 ms at
   20 fps ended 29 / 73 / 151 runs of 300 before, 45 / 104 / 224 after.
   The other cost, accepted on 2026-12-07 because Jonathan chose to tune
   these games for a quieter room (students play one at a time): another
   guitar playing the student's next note soon after the student's right
   note passes as the student's a little more often (one at 0.6-0.9x the
   student's level, 150-1200 ms after: Wait Mode 96 -> 108 of 768; Simon
   194 -> 306 of 1,200 at 20 fps, 393 -> 413 at 60 fps). A second rule
   from the same day goes further for the target vote only: the student's
   own last right note is left out of the room level (COACH_OWN_MS, in
   the COACH_STANDOUT comment above). */
function coachIdleTick(st, rms, floorT){
  const now = performance.now();
  if (coachOnsetTick(st, rms, floorT, now >= (floorT || 0)) && st.needSilence){
    st.needSilence = false;
    st.attackT = st.onsetT; st.readings = [];
    st.seenAttackT = st.attackT;
    st.attackLvl = 0; st.preBg = coachBgPrev;
  }
}
function coachSettlePitch(st, targets, rms, floorT, clarity){
  if (coachOnsetTick(st, rms, floorT)){
    st.attackT = st.onsetT; st.readings = [];
    st.seenAttackT = null;               // a new pluck: measure it below
  }
  if (st.seenAttackT !== st.attackT){    // first frame of this pluck (ours, or the caller's stand-in)
    st.seenAttackT = st.attackT;
    st.attackLvl = rms; st.preBg = coachBgPrev;
  } else if (rms > st.attackLvl) st.attackLvl = rms;
  const standsOut = st.attackLvl >= COACH_STANDOUT * st.preBg;
  const targetStandsOut = st.attackLvl >= COACH_STANDOUT_TARGET * st.preBg;
  const ownRings = st.ownT != null && st.attackT - st.ownT < COACH_OWN_MS && st.preBg <= st.ownLvl;
  const roomBg = ownRings ? Math.min(st.preBg, Math.max(st.ownBg, COACH_OWN_FLOOR * st.preBg)) : st.preBg;
  const overRoom = st.attackLvl >= COACH_STANDOUT_TARGET * roomBg;
  const rs = coachPitchReadings(st.lastPitchT, st.attackT + COACH_ATTACK_SKIP, clarity);
  for (let k = 0; k < rs.length; k++){
    st.lastPitchT = rs[k].t;
    if (rs[k].midi == null) continue;
    st.readings.push(rs[k].midi);
    if (st.readings.length > 5) st.readings.shift();
    const r = st.readings;
    let m = null;
    if (targets) for (let j = 0; j < targets.length && m == null; j++){
      const sameAsOwn = st.ownMidis && st.ownMidis.some(o => (targets[j] - o) % 12 === 0);
      if ((targetStandsOut || (overRoom && !sameAsOwn)) &&
          r.filter(x => Math.abs(x - targets[j]) <= 0.6).length >= 3) m = targets[j];
    }
    if (m == null && standsOut && r.length >= 4){
      const l4 = r.slice(-4);
      if (Math.max.apply(null, l4) - Math.min.apply(null, l4) < 0.6) m = Math.round(tunerMedian(l4));
    }
    if (m == null) continue;
    if (targets && targets.indexOf(m) >= 0){
      st.ownT = st.attackT; st.ownLvl = st.attackLvl; st.ownBg = roomBg; st.ownMidis = targets.slice();
    }
    return m;
  }
  return null;
}

/* Peripheral 3-bar level chip next to the mic indicator, driven off the RMS
   this frame already computed (no extra analyser read). A flat chip during
   a take means no signal is reaching the analyser at all — a suspended
   context, a muted device, or Voice Isolation stripping the guitar out —
   versus a moving chip with a "couldn't hear" verdict, which means the
   student really was playing quietly. Segment thresholds are well below the
   pitch/onset gates on purpose: this is a presence indicator, not a
   loudness judgement. */
let coachMicLevelLast = -1;
function coachUpdateMicLevel(rms){
  const el = document.getElementById('coach-mic-level');
  if (!el) return;
  const level = rms >= 0.01 ? 3 : rms >= 0.003 ? 2 : rms >= 0.001 ? 1 : 0;
  if (level === coachMicLevelLast) return;
  coachMicLevelLast = level;
  const bars = el.children;
  for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('lit', i < level);
}

/* Shared count-in: schedules the beeps + count digits on state's beat
   grid, sets state.listenStart, and fires onGo after the last beat.
   `beats` clicks (optional, 4 by default), the last one high = "go". Power
   Chord Switch and Change Up pass ccCountInBeats (2 below 60 BPM);
   the Listening Coach, Strum Radar and Note Runner count 4. The digits are
   the END of a bar: 2 clicks show 3, 4.

   The beeps are on the AUDIO clock. The graders (the Coach, Change Up,
   Strum Radar, Note Runner) time the student against listenStart — so with
   a setTimeout per beep, a timeout that fired late on a busy Chromebook
   would play a beep late, the student's pulse would follow the beep, and
   the whole take would sit late against a grid they never heard. Each beep
   is handed to Web Audio COACH_COUNTIN_AHEAD before it is due, at its exact
   time, so a stall shorter than that moves nothing. listenStart is still a
   performance.now() time, as every caller expects: the audio-clock moment
   one beat after the last click, converted through one (performance.now(),
   currentTime) pair read back to back — the clock bridge Strum Hero uses.
   Beat 1 is queued COACH_COUNTIN_LEAD ahead so it is never in the past.
   Each beep is queued just in time rather than all up front so that
   clearing state.timeouts (every stop path does) still cancels the beeps
   not yet queued — at most the one due within COACH_COUNTIN_AHEAD can
   still sound. A context that isn't running yet (its clock stands still)
   takes the setTimeout path below. */
const COACH_COUNTIN_LEAD = 0.1, COACH_COUNTIN_AHEAD = 0.2;   // seconds
/* A RECORDED take (micRec live) waits longer for its first beep. The
   capture's first buffers are digital silence: 43-118 ms of exact zeros at
   the start of every 2026-10-16 Chromebook take, with stray zero runs to
   ~280 ms — and the first beep, 0.1 s after micRecStart plus ~140 ms of
   speaker delay, fell inside it, so no recording ever held all four beeps
   and the eval could not measure the mic delay (teacher.js micEvalTake
   now uses beeps 2-4). 0.4 s puts beep 1 past the silence with room to
   spare. Takes that are not recorded keep 0.1 s. */
const COACH_COUNTIN_REC_LEAD = 0.4;
// beep() (app.js) with a start time: same voice, same envelope.
function coachBeepAt(ac, at, freq, dur){
  const o = ac.createOscillator(), g = ac.createGain();
  o.connect(g); g.connect(ac.destination);
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.4, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.start(at); o.stop(at + dur);
}
function coachCountIn(state, countElId, onGo, beats){
  const n = Number.isInteger(beats) && beats >= 1 && beats <= 4 ? beats : 4;
  const ac = typeof getAudioCtx === 'function' ? getAudioCtx() : null;
  if (ac && ac.state === 'suspended') ac.resume();
  state.timeouts.forEach(clearTimeout);
  state.timeouts = [];
  const showCount = i => { const el = document.getElementById(countElId); if (el) el.textContent = String(4 - n + i + 1); };
  if (ac && ac.state === 'running'){
    const perf0 = performance.now(), ctx0 = ac.currentTime;
    const lead = micRec && micRec.live ? COACH_COUNTIN_REC_LEAD : COACH_COUNTIN_LEAD;
    const beat = state.beatMs / 1000, a0 = ctx0 + lead;
    state.listenStart = perf0 + (a0 + n * beat - ctx0) * 1000;
    for (let i = 0; i < n; i++){
      const at = a0 + i * beat, dueMs = (at - ctx0) * 1000;
      const queue = () => coachBeepAt(ac, at, i === n - 1 ? 990 : 660, 0.08);
      if (dueMs <= COACH_COUNTIN_AHEAD * 1000) queue();
      else state.timeouts.push(setTimeout(queue, dueMs - COACH_COUNTIN_AHEAD * 1000));
      state.timeouts.push(setTimeout(() => showCount(i), dueMs));
    }
    state.timeouts.push(setTimeout(onGo, state.listenStart - perf0));
    return;
  }
  const t0 = performance.now();
  state.listenStart = t0 + n * state.beatMs;
  for (let i = 0; i < n; i++){
    state.timeouts.push(setTimeout(() => {
      beep(i === n - 1 ? 990 : 660, 0.08);
      showCount(i);
    }, Math.round(i * state.beatMs)));
  }
  state.timeouts.push(setTimeout(onGo, Math.round(n * state.beatMs)));
}

/* Listening screen — ONE moving thing. A mic dot pulsing at its own rate,
   a metronome dot pulsing at the tempo, a note readout swapping every beat
   and a chip strip recoloring as it graded are four animations competing.
   So the TAB itself is the metronome. One green column steps across it,
   one column per beat, and darkens on the beat; the big readout above just
   names the column the beat is sitting on. Chord mode gets the identical
   treatment with the chip strip as its lane. Per-note GRADING is not
   painted mid-play — it belongs to the report card, which still renders
   the full strip. */
function coachRenderListening(){
  const laneBody = coach.mode === 'melody'
    ? (coachTabHtml() || coachStripHtml())
    : coachStripHtml();
  coachBody().innerHTML =
    `${coachChordsHtml(coach.slots[0] && coach.slots[0].chordName)}
     <div class="coach-lane" id="coach-lane">
       ${coachLaneHeadHtml()}
       ${laneBody}
     </div>
     <div class="coach-lane-foot">
       <span class="rn-metro-status" id="coach-pulse-status">${t('coach.pulse.on')}</span>
     </div>
     <button type="button" class="tp-btn coach-stop" onclick="coachFinish()">&#x25A0; ${t('coach.done.button')}</button>`;
}

/* Moves the beat column and fires the one flash on the lane. No separate
   metronome dot: a dot and the note readout were two things to watch, and
   students watched neither. */
function coachBeatRefresh(cur){
  if (!coach || !coach.card) return;
  coach.card.querySelectorAll('.coach-col').forEach(el => el.classList.remove('coach-col'));
  coach.card.querySelectorAll('.coach-lane [data-seq="' + cur + '"]')
    .forEach(el => el.classList.add('coach-col'));
  /* A melody TAB wider than its box would otherwise walk off the right edge
     as the beat column advances, leaving the player scrolling to find where
     the beat currently is. Follow it — one marker per column (the note
     button row), 'nearest' so it only moves once the column nears the edge
     rather than re-centering every beat. */
  const marker = coach.card.querySelector('.coach-lane .tab-note-btn[data-seq="' + cur + '"]');
  if (marker) marker.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
  if (coach.pulseMuted) return;   // steady player — the flash fades, the column stays
  const lane = document.getElementById('coach-lane');
  if (lane){ lane.classList.add('beat'); setTimeout(() => lane.classList.remove('beat'), 90); }
}

/* Big current/next readout — same pattern as Change Up: the player needs to
   see what's coming before its beat arrives, or the chip strip alone only
   reveals a change the instant it's due, which makes every hit late by
   reaction time (visual cues need lead time the way a metronome beep
   doesn't — you can't react to a beep in advance, but you CAN read an
   upcoming label). Covers both modes: chords show the chord name, melody
   shows the note name — a real-guitar test found the chip strip alone made
   it hard to play on the beat. */
/* Chord diagrams for the coach card — visible from the count-in on, so the
   fretting hand can set up the first shape before beat 1 (same reason the
   melody TAB stays up during the count-in). */
function coachChordsHtml(curName){
  if (coach.mode !== 'chords') return '';
  const names = [];
  coach.slots.forEach(s => { if (s.chordName && names.indexOf(s.chordName) < 0) names.push(s.chordName); });
  return ccDiagramsHtml(names, curName, 'coach-dia', coach.chordShapes);
}

/* Lane header: what the beat column is sitting on, and what's coming.
   Always rendered, single-chord and single-note drills included, or those
   checks would have no readout at all.
   The lead time matters — you can react to a beep as it happens, but a
   visual cue you only see the instant it's due makes every hit late. */
function coachLaneHeadHtml(){
  const first = coach.slots[0];
  const hide = coach.mode === 'melody' && coach.hideNames;
  const cur = coach.mode === 'chords' ? (first.chordName || first.label) : (hide ? '' : first.label);
  const nxt = coach.mode === 'chords' ? coachNextChord(0) : (hide ? null : (coach.slots[1] ? coach.slots[1].label : null));
  return `<div class="coach-lane-head">
            <span class="coach-lane-now" id="coach-chord">${escHtml(cur)}</span>
            <span class="coach-lane-lbl">${t(coach.mode === 'chords' ? 'coach.lane.strumNow' : 'coach.lane.playNow')}</span>
            <span class="coach-lane-next" id="coach-next">${nxt ? t('games.common.next') + ' ' + escHtml(nxt) : ''}</span>
          </div>`;
}

function coachNextChord(cur){
  const name = coach.slots[cur].chordName;
  for (let i = cur + 1; i < coach.slots.length; i++){
    if (coach.slots[i].chordName !== name) return coach.slots[i].chordName;
  }
  return null;
}

function coachStripHtml(){
  /* data-seq mirrors the TAB's beat addressing so the listening lane can
     light chord-mode's strip with the exact same column code. */
  return `<div class="coach-strip">` + coach.slots.map((s, i) =>
    `<span class="coach-chip ${coachChipClasses(s)}" id="coach-chip-${i}" data-seq="${i}" title="${escAttr(coachChipTitle(s))}">${escHtml(s.label)}</span>`
  ).join('') + `</div>`;
}

/* A chip's classes: its pitch verdict, plus `loose` when the note counted
   but sat off the pulse (dashed outline — still green, still correct). */
function coachChipClasses(s){
  return s.state + (s.loose && (s.state === 'ok' || s.state === 'oct') ? ' loose' : '');
}

function coachChipTitle(s){
  const base = s.chordName || s.label;
  return s.loose && (s.state === 'ok' || s.state === 'oct')
    ? base + ' — ' + t('coach.chip.loose') : base;
}

function coachChipRefresh(i){
  /* Grading colors are the REPORT's job: recoloring chips under the player
     mid-take is a third competing animation on the listening screen, and it
     fights the beat column for attention. The
     slot's state is still recorded — coachRenderReport re-renders the whole
     strip from it a beat later. */
  if (coach.phase === 'listening') return;
  const el = document.getElementById('coach-chip-' + i);
  if (el) el.className = 'coach-chip ' + coachChipClasses(coach.slots[i]);
}

/* Reflects coach.pulseMuted into the status text — fires once, right when
   the streak crosses the fade threshold (same pattern as Riff Runner's
   rnMetroStatusRefresh; no need to poll it every frame). */
function coachPulseStatusRefresh(){
  const el = document.getElementById('coach-pulse-status');
  if (!el || !coach) return;
  el.textContent = t(coach.pulseMuted ? 'coach.pulse.off' : 'coach.pulse.on');
  el.classList.toggle('rn-metro-off', !!coach.pulseMuted);
}

/* How many CONSECUTIVE tight-timing hits (see COACH_PULSE_TIGHT_FRAC) before
   the visual beat pulse fades out — same spirit as Riff Runner's
   RN_METRONOME_FADE_COMBO (8), but scaled to the drill length: a short
   chord/note check can have far fewer slots than a Riff Runner round (as
   few as 2 — see coachMinHeard's comment), so a flat 8 could be literally
   unreachable. Roughly half the drill, floored at 3 (mirrors coachMinHeard's
   reasoning), capped at Riff Runner's 8, and never above the slot count
   itself so the fade stays achievable even on the shortest drills. */
function coachPulseFadeThreshold(slotCount){
  return Math.min(slotCount, Math.max(3, Math.min(8, Math.ceil(slotCount * 0.5))));
}

/* When the listening window closes — the moment coachLoop stops the mic and
   grades what it heard. Three clocks; the take runs to whichever
   of them makes sense:

     · nominal — the last slot plus COACH_TAIL_BEATS of grace, measured on
       the ADAPTED grid (listenStart + gridOffset). gridOffset is the
       matcher's running estimate of how far behind (or ahead) the student
       actually is, so a player dragging half a beat gets that half beat
       back at the end instead of having it eaten.
     · stall — the mic stays open COACH_STALL_BEATS past the last note that
       MATCHED a slot. Someone still working through the drill is still
       playing it; ending on them is exactly the "it cut me off" complaint.
       Keyed to a matched event, not a raw onset, so a noisy classroom
       can't hold the window open by itself.
     · hard — a backstop at COACH_MAX_LISTEN_X × the nominal window, in case
       something keeps feeding matches forever.

   The stall clock can only be pushed once per slot (every match fills one,
   and a full board ends the take through allHit), so the extension is
   bounded even before the backstop. Nothing here softens the grading: the
   tempo criterion reads raw event times, so a student who dragged still
   gets told they dragged — they just get graded on the whole take. */
function coachListenDeadline(){
  const nominalLen = (coach.slots.length + COACH_TAIL_BEATS) * coach.beatMs;
  const nominal = coach.listenStart + coach.gridOffset + nominalLen;
  const stall   = coach.lastMatchT ? coach.lastMatchT + COACH_STALL_BEATS * coach.beatMs : 0;
  const hard    = coach.listenStart + nominalLen * COACH_MAX_LISTEN_X;
  return Math.min(hard, Math.max(nominal, stall));
}

/* ══════════ Detection loop ══════════ */

function coachLoop(){
  if (!coach) return;
  if (!coachAnalyser){ coachInterrupt(t('coach.interrupt.micLost')); return; }   // mic was torn down by something other than coachInterrupt/coachClose — don't freeze mid-take
  if (!coach.card.isConnected){ coachStopAll(); return; }   // set re-rendered under us

  // No notes to score during the count-in, but keep the level trackers
  // warm (room noise, count-in beep leakage) so beat 1 starts against a
  // settled baseline — from a cold zero, the very first frame of mic hiss
  // read as an onset.
  if (coach.phase !== 'listening'){
    if (coach.phase === 'countin'){
      const r = coachReadFrame();
      coachSmooth(coach, r, coachHfRms);
    }
    coachRaf = requestAnimationFrame(coachLoop);
    return;
  }
  const now = performance.now();
  const rms = coachReadFrame();
  const at = coachOnsetAt;

  {
    /* Onset: a fast jump over the smoothed level, past an absolute floor,
       outside the refractory window. Two channels: full-band RMS (clean,
       separated notes) OR the HF pick-attack channel (a new pluck over a
       still-ringing string — a scale climb — barely moves the full-band
       level, but the attack is loud and broadband in the difference signal).
       Two times per event: `at`, when the sound reached the analyser (the
       clock the attack skip and the tail run on), and `t`, when the student
       played it — `at` minus the device's mic delay — which is what the
       beat grid scores. Scored on arrival time, a Chromebook player who was
       dead on the click would read as late. */
    const hf = coachHfRms;
    if (at - coach.lastOnsetT > COACH_ONSET_REFRACT &&
        ((rms > CHK_ONSET_FLOOR && rms > coach.smoothRms * CHK_ONSET_RATIO) ||
         (hf > CHK_HF_FLOOR && hf > coach.smoothHf * CHK_HF_RATIO))){
      coach.lastOnsetT = at;
      /* Events OVERLAP: a new onset does not close the one before it. In a
         loud room a neighbour's pluck lands a moment after the student's and
         would cut the student's note off after one or two readings —
         "couldn't hear it" for a note played well. Each
         event keeps its own COACH_EVENT_TAIL; the readings feed every event
         still open. */
      coach.pendings.push({ t: at - coachMicLatencyMs(), at, readings: [] });
    }
    coachSmooth(coach, rms, hf);

    /* Pitch readings (trimmed YIN, ~every 40ms) feed the pending event —
       but not until the pick attack has left the analysis window: early
       windows still hold the scrape and the previous note, and those junk
       readings were poisoning the median on real takes. */
    /* Half the usual gate here: readings start after the attack, and a
       palm-muted or lightly-plucked note has already decayed by then — the
       consensus filter below keeps low-level junk from becoming a verdict. */
    if ((coach.pendings.length || coach.looks.length) && rms > COACH_PITCH_GATE * 0.5){
      /* Chords aren't cleanly periodic, so YIN's strict single-note clarity
         gate rejects most chord frames (they logged 0 pitch reads). A looser
         gate for chord mode lets it lock onto the dominant chord tone — which
         real data showed is reliably one of the chord's notes. Melody stays
         strict (accuracy matters when the exact note is the answer). */
      const ps = coach.pendings, lk = coach.looks;
      const from = Math.min(ps.length ? ps[0].at + COACH_ATTACK_SKIP : Infinity,
                            lk.length ? Math.min.apply(null, lk.map(L => L.at)) + COACH_EVENT_TAIL : Infinity);
      coachPitchReadings(coach.lastPitchT, from, coach.mode === 'chords' ? 0.55 : 0.22).forEach(r => {
        coach.lastPitchT = r.t;
        if (r.midi == null) return;
        ps.forEach(p => {
          if (r.t >= p.at + COACH_ATTACK_SKIP && r.t - p.at <= COACH_EVENT_TAIL) p.readings.push(r.midi);
        });
        coachLookFeed(lk, r.t, r.midi);
      });
    }
    while (coach.pendings.length && now - coach.pendings[0].at > COACH_EVENT_TAIL) coachFinalizeEvent();
    if (coach.looks.length) coachLookResolve(false);

    /* Beat pulse on the current slot — on the ADAPTED grid (listenStart +
       gridOffset), the same grid the scoring reads. On the rigid grid the
       highlight drifts away from the player as gridOffset follows their
       actual timing, so the visible chord change lags the strums it's
       grading. */
    const cur = Math.floor((now - coach.listenStart - coach.gridOffset) / coach.beatMs);
    if (cur !== coach.lastPulse && cur >= 0 && cur < coach.slots.length){
      coach.lastPulse = cur;
      coachBeatRefresh(cur);
      const chordEl = document.getElementById('coach-chord');
      if (chordEl){
        /* hideNames (sight-reading, e.g. ca-21): this per-beat DOM update
           would otherwise print every upcoming note name live as the piece
           played: the same leak the Ready screen and the count-in above
           guard against. */
        const hide = coach.mode === 'melody' && coach.hideNames;
        const name = hide ? '' : (coach.mode === 'chords' ? coach.slots[cur].chordName : coach.slots[cur].label);
        if (chordEl.textContent !== name){
          chordEl.textContent = name;
          if (coach.mode === 'chords'){
            coach.card.querySelectorAll('.cc-dia').forEach(el => el.classList.remove('cur'));
            const dia = document.getElementById('coach-dia-' + name);
            if (dia) dia.classList.add('cur');
          }
        }
        const nextEl = document.getElementById('coach-next');
        if (nextEl){
          const nx = hide ? null : (coach.mode === 'chords' ? coachNextChord(cur) : (coach.slots[cur + 1] ? coach.slots[cur + 1].label : null));
          nextEl.textContent = nx ? t('games.common.next') + ' ' + nx
            : (hide ? '' : (coach.mode === 'chords' ? t('coach.lastChord') : t('coach.lastNote')));
        }
      }
    }

    /* Done? Everything matched, or the listening window (see
       coachListenDeadline) has closed — except never mid-note: an onset
       whose pitch readings are still being collected gets its full
       COACH_EVENT_TAIL before the take is graded, so the last note of a
       drill isn't scored off half a window. */
    /* A full board ends the take only once the last slot's window has
       passed: since a nearer event can take a slot over (coachMatchEvent),
       a neighbour's pluck that fills the last slot early must not end the
       take before the student's own last note arrives. Half a beat (where
       an event stops landing on the last slot) or half the window,
       whichever is longer, plus a frame for the onset to be seen. */
    const lastBeatT = coach.listenStart + coach.gridOffset + (coach.slots.length - 1) * coach.beatMs;
    const allHit = coach.slots.every(s => s.state !== 'pending') &&
      now - coachMicLatencyMs() > lastBeatT + Math.max(coachMatchWinMs(), coach.beatMs) * 0.5 + 60;
    // Only an event that could still land on a slot holds the take open —
    // in a loud room there is nearly always SOME neighbour's pluck pending.
    // ...and so does a second look still reading (at most COACH_LOOK_TAIL).
    const pendingEvent = coach.pendings.some(p => p.t <= lastBeatT + coachMatchWinMs()) || coach.looks.length > 0;
    if ((allHit || now > coachListenDeadline()) && !pendingEvent){
      coachFinish(true);
      return;
    }
  }
  coachRaf = requestAnimationFrame(coachLoop);
}

/* YIN, trimmed to the guitar's range: tau only up to ~sr/60Hz, so it's a
   fraction of the tuner's full scan — cheap enough for a Chromebook at 20Hz.
   `end` (default: the whole buffer) picks an older window for
   coachPitchReadings' catch-up.

   It stops as soon as the answer is known: YIN takes the FIRST
   dip under `clarity` and walks down it, so every tau past the bottom of
   that dip was computed and never read. The result is identical; the cost
   falls with the pitch — a note on the B string needs about a fifth of the
   work of a full scan — which is frame time a Chromebook gets back for
   listening. Only a frame with no pitch at all still scans the whole range.

   `clarity` may be a list of gates, strictest first (coachPitchReadings):
   a window with no pitch at one gate is read at the next. d[] is filled
   only as far as a gate needs it and kept for the next one, so a pitchless
   window — where the first gate already scanned every tau — is not
   computed twice. Same answer as one call per gate. */
let coachYinD = null;
function coachDetectPitch(buf, sampleRate, clarity, end){
  const tiers = Array.isArray(clarity) ? clarity : null;
  if (end == null) end = buf.length;
  // Window scales with sample rate: at 88.2/96kHz a fixed 2048 caps maxTau
  // below low E's 82Hz period — the whole 6th string would be undetectable.
  const W = Math.min(end, sampleRate > 60000 ? 4096 : 2048);
  const start = end - W;
  const half = Math.floor(W / 2);
  const maxTau = Math.min(half - 1, Math.ceil(sampleRate / 60));
  if (!coachYinD || coachYinD.length < maxTau + 1) coachYinD = new Float32Array(maxTau + 1);
  const d = coachYinD;
  d[0] = 1;
  const tauMin = Math.max(2, Math.floor(sampleRate / 1400));
  let runSum = 0, filled = 0;  // d[1..filled] hold this window's values
  for (let q = 0, nq = tiers ? tiers.length || 1 : 1; q < nq; q++){   // [] reads once at the default gate
    const gate = (tiers ? tiers[q] : clarity) || 0.22;   // YIN accept threshold; higher = more permissive (chords)
    let cur = -1;    // cur: bottom-so-far of the first dip under gate
    for (let tau = 1; tau <= maxTau; tau++){
      if (tau > filled){
        let s = 0;
        for (let i = 0; i < half; i++){
          const diff = buf[start + i] - buf[start + i + tau];
          s += diff * diff;
        }
        runSum += s;
        d[tau] = runSum ? s * tau / runSum : 1;
        filled = tau;
      }
      if (cur >= 0){
        if (d[tau] < d[cur]){ cur = tau; continue; }   // still descending
        break;                                          // d[cur + 1] is known: done
      }
      if (tau >= tauMin && d[tau] < gate) cur = tau;
    }
    if (cur < 0) continue;
    const x0 = d[cur - 1], x2 = cur < maxTau ? d[cur + 1] : d[cur];
    const denom = 2 * (2 * d[cur] - x0 - x2);
    const refined = denom ? cur + (x2 - x0) / denom : cur;
    const freq = sampleRate / refined;
    if (freq >= 60 && freq <= 1400) return freq;
  }
  return -1;
}

function coachFinalizeEvent(){
  const p = coach.pendings.shift();   // oldest first — events finalize in onset order
  if (!p) return;
  /* Consensus median: readings must agree (within ±0.6 semitone of the
     median) to be trusted. One harmonic slip or scrape reading can't drag
     a 2-reading median to a wrong note — if the readings disagree,
     the honest answer is "unclear" (dim), never a wrong verdict. */
  let midi = null;
  if (p.readings.length >= 2){
    const med = tunerMedian(p.readings);
    const tight = p.readings.filter(r => Math.abs(r - med) <= 0.6);
    if (tight.length >= 2 && tight.length * 2 >= p.readings.length){
      midi = Math.round(tunerMedian(tight));
    }
  }
  /* Chord strums are polyphonic: the pitch detector legitimately hops
     between chord tones, so single-pitch consensus is the WRONG test there
     — real strums were failing it and scoring "unclear". Keep the raw
     pitch classes; the matcher scores them as a chord-tone vote. */
  const ev = { t: p.t, midi, devMs: null, slot: -1, readings: p.readings };
  if (coach.mode === 'chords'){
    ev.classes = p.readings.map(r => ((Math.round(r) % 12) + 12) % 12);
  }
  coach.events.push(ev);
  coachMatchEvent(ev);
  // Heard, matched, but too few readings to say: take a second look (COACH_LOOK_TAIL).
  if (coach.mode === 'melody' && ev.slot >= 0 && p.readings.length < 2 && coach.slots[ev.slot].state === 'dim'){
    const next = coach.listenStart + coach.gridOffset + (ev.slot + 1) * coach.beatMs + coachMicLatencyMs() - 60;
    const end = ev.slot + 1 < coach.slots.length ? Math.min(p.at + COACH_LOOK_TAIL, next) : p.at + COACH_LOOK_TAIL;
    if (end > p.at + COACH_EVENT_TAIL) coach.looks.push({ ev, at: p.at, end, own: p.readings, extra: [] });
  }
}

/* Melody: the readings didn't agree on one note, but the slot's note (or
   the octave above) is half or more of them — a neighbour's guitar was
   mixed in. See coachTargetShare for the loud-room numbers; two readings
   minimum, the same floor the consensus has. */
function coachMelodyVote(ev, slot){
  const rd = ev.readings || [];
  if (rd.length < 2 || !slot.midis) return false;
  const want = [];
  slot.midis.forEach(m => want.push(m, m + 12));
  return coachTargetShare(rd, want) >= COACH_VOTE_SHARE;
}

/* The second look (see COACH_LOOK_TAIL), shared by coachLoop and nrLoop.
   coachLookFeed adds a reading (arrival time t, midi) to every open look
   whose window it falls in — after the event's own tail, up to its end.
   coachLookPass: does the event's own readings plus the look's make the
   note? `targets` are exact midis; the octave above counts too. */
function coachLookFeed(looks, t, midi){
  for (let k = 0; k < looks.length; k++){
    const L = looks[k];
    if (t > L.at + COACH_EVENT_TAIL && t <= L.end) L.extra.push(midi);
  }
}
function coachLookPass(L, targets){
  const rd = (L.own || []).concat(L.extra);
  if (rd.length < COACH_LOOK_MIN) return false;
  const want = [];
  targets.forEach(m => want.push(m, m + 12));
  return coachTargetShare(rd, want) >= COACH_VOTE_SHARE;
}
// The Coach's side: resolve looks whose window has closed (all of them when `all`).
function coachLookResolve(all){
  const now = performance.now();
  coach.looks = coach.looks.filter(L => {
    if (!all && now <= L.end) return true;
    const s = coach.slots[L.ev.slot];
    // still this event's slot, still unclear: a nearer event may have taken it since
    if (s && s.hit === L.ev && s.state === 'dim' && coachLookPass(L, s.midis || [s.midi])){
      s.state = 'ok';
      s.secondLook = true;
      L.ev.look = L.extra.slice();
      coachChipRefresh(L.ev.slot);
    }
    return false;
  });
}

/* Fraction of an event's pitch readings that are tones of the slot's chord. */
function coachToneShare(ev, slot){
  const cls = ev.classes || [];
  if (!cls.length) return 0;
  return cls.filter(c => slot.classes.indexOf(c) >= 0).length / cls.length;
}

/* NO PITCH IS NEVER THE CHORD; A FEW READINGS MUST HIT IT (rule A). The one rule for a strum that gave few pitch
   readings, in every game that grades a strummed chord: Power Chord Switch and Change Up (ccToneOk, coach-chords.js; since 2026-12-21
   only for a strum the whole-strum check, coach-opencheck.js, had no sound for, or in Power Chord Switch no reading), the Listening
   Coach's chord mode (coachMatchEvent and coachScorePitch, here) and Note Runner's chords (nrFinalizeEvent).
   `pcs`: the pitch class (0-11) of each reading the sound gave; `want`: the chord's pitch classes. Returns
     false  no reading at all: a tap, a muted scratch, a bump, a click is never the chord (before, Power Chord Switch and Change Up passed
            it "on timing alone", and the Coach scored a round of them as level 2);
     true / false  1 or 2 readings: right only when at least half of them are the chord's notes;
     null   3 readings or more: the game's own chord-tone vote decides, with its own thresholds.
   Measured on Power Chord Switch at 30 BPM (closed loop and the 41 real take summaries; WORKFLOW.md "Power Chord Switch: where
   we stopped"): real takes right / wrong / no strum 322 / 49 / 45 -> 296 / 77 / 43 of 416; nothing played, 1080 changes in 72 games,
   596 marked right and 31 games at 85% -> 196 and 2; desk taps and muted strums 479 -> 267 of 540; the right chord once a beat 253 -> 252
   of 270. */
const COACH_TONE_FEW = 3;
function coachToneCredit(pcs, want){
  const n = pcs.length;
  if (n >= COACH_TONE_FEW) return null;
  let hit = 0;
  for (let k = 0; k < n; k++) if (want.indexOf(pcs[k]) >= 0) hit++;
  return n > 0 && hit * 2 >= n;
}

/* Greedy time-window matcher: an event lands on the nearest unfilled slot
   within ±1 slot of where the grid says it should be, if it falls inside
   coachMatchWinMs() of that slot. The grid offset then eases toward the
   student (EMA), so mild drift keeps matching — the drift itself is scored
   by the tempo criterion, local scatter by the timing one. A matched hit
   is judged on PITCH alone; how far off the beat it was only sets s.loose. */
function coachMatchEvent(ev){
  const rel = ev.t - coach.listenStart - coach.gridOffset;
  const guess = Math.round(rel / coach.beatMs);
  let best = -1, bestScore = Infinity;
  for (let i = Math.max(0, guess - 1); i <= Math.min(coach.slots.length - 1, guess + 1); i++){
    const s = coach.slots[i];
    let dev = rel - i * coach.beatMs;
    /* NEAREST WINS, not first. The window is nearly a beat wide, so in a
       loud room a neighbour's pluck often lands in it before the student's.
       With the first event keeping the slot, run as the real Coach at 20
       fps with other guitars at half the student's level, 10 of 40 right
       notes were marked right and 18 of 40 WRONG notes right. A later event
       closer to this slot's beat takes it over, and the earlier one becomes
       an extra. Only the nearest beat:
       a filled neighbouring slot is never reopened.
       The distance is measured on the grid as it was BEFORE the incumbent
       nudged it (its gridDelta comes off first, as it will if this event
       wins).
       Pitch plays no part, on purpose. A review asked for "a wrong-sounding
       event never takes a slot from a right one" (so a neighbour's wrong
       note nearer the beat can't turn the student's right note "wrong");
       in the in-page loud-room test that let a neighbour's RIGHT note,
       landing first, keep the slot against the student's own nearer
       WRONG note — wrong notes counted right went 0/96 -> 38/96. A wrong
       note counted right is the worse mistake, so the nearest event wins. */
    const classOk = coach.mode === 'chords'
      ? coachToneShare(ev, s) >= 0.20
      : (ev.midi != null && s.classes.indexOf(((ev.midi % 12) + 12) % 12) >= 0) || coachMelodyVote(ev, s);
    if (s.state !== 'pending'){
      if (i !== guess || !s.hit) continue;
      dev += s.hit.gridDelta || 0;
      if (!(Math.abs(dev) < Math.abs(s.hit.devMs))) continue;
    }
    if (Math.abs(dev) > coachMatchWinMs()) continue;
    /* A slot that isn't the nearest beat only takes an event that IS its
       note. The window is nearly a beat wide, so an extra onset just after
       a matched note — a neighbour's pluck in a loud room, a phantom
       re-trigger — would land on the NEXT slot as "wrong" and push every
       later note one slot along. A real early note still matches. */
    if (i !== guess && !classOk && coach.slots[guess] && coach.slots[guess].state !== 'pending') continue;
    const score = Math.abs(dev) + (classOk ? 0 : coach.beatMs * 0.6);
    if (score < bestScore){ bestScore = score; best = i; }
  }
  if (best < 0) return;   // unmatched onset — an extra strum between beats
  const s = coach.slots[best];
  if (s.hit){                       // taking over from a farther event
    coach.gridOffset -= s.hit.gridDelta || 0;
    s.hit.slot = -1; s.hit.devMs = null;
    s.hit = null;
  }
  const dev = ev.t - coach.listenStart - coach.gridOffset - best * coach.beatMs;
  ev.devMs = dev; ev.slot = best;
  if (coach.mode === 'chords'){
    /* Chord-tone vote: ok when ≥20% of the readings land on chord tones — a
       clean strum easily clears that, and a laptop mic hearing a full 6-string
       chord (where the detector locks onto whichever tone is loudest) rarely
       climbs higher. "Wrong" only on strong contrary evidence — the honest
       default for a murky strum is dim, never an accusation.
       Under 3 readings the shared rule A decides (coachToneCredit): no reading is never the chord, 1 or 2 must be half chord tones;
       either way such a sound is dim, never wrong (the same verdicts as the 20% vote gave them). */
    const share = coachToneShare(ev, s);
    const n = (ev.classes || []).length;
    const few = coachToneCredit(ev.classes || [], s.classes);
    if (few !== null) s.state = few ? 'ok' : 'dim';
    else if (share >= 0.20) s.state = 'ok';
    else if (share <= 0.10 && n >= 3) s.state = 'wrong';
    else s.state = 'dim';
  }
  else if (ev.midi != null && (ev.midi === s.midi || s.classes.indexOf(((ev.midi % 12) + 12) % 12) >= 0)){
    s.state = (coach.mode === 'melody' && ev.midi !== s.midi &&
               Math.abs(ev.midi - s.midi) % 12 === 0) ? 'oct' : 'ok';
  }
  else if (coachMelodyVote(ev, s)) s.state = 'ok';       // loud room: the note was there
  else if (ev.midi == null) s.state = 'dim';            // heard it, pitch unclear
  else s.state = 'wrong';
  s.hit = ev;
  /* Counted, but not on the pulse: the slot keeps its pitch verdict (ok /
     oct / wrong — timing never turns a right note into a wrong one), and
     the strip marks it so the student can SEE which notes were the loose
     ones. Scored by coachScoreTiming, never by coachScorePitch. */
  s.loose = Math.abs(dev) > coachOnBeatMs();
  coach.lastMatchT = ev.t;      // feeds coachListenDeadline's stall clock
  ev.gridDelta = dev * 0.15;    // kept so a nearer event can take the slot back
  coach.gridOffset += ev.gridDelta;
  coachChipRefresh(best);

  /* Visual beat-pulse fade: a correct AND tight-timing hit extends the
     streak; anything else (wrong, dim, or matched-but-loose timing) resets
     it. Once muted, stays muted for the rest of THIS attempt (matches Riff
     Runner — coachStartCheck resets both fields for a fresh try). */
  const onTime = (s.state === 'ok' || s.state === 'oct') && Math.abs(dev) <= coach.beatMs * COACH_PULSE_TIGHT_FRAC;
  coach.pulseStreak = onTime ? coach.pulseStreak + 1 : 0;
  if (!coach.pulseMuted && coach.pulseStreak >= coachPulseFadeThreshold(coach.slots.length)){
    coach.pulseMuted = true;
    coachPulseStatusRefresh();
  }
}

/* ══════════ Teardown ══════════ */

/* Full stop: mic off, timers cleared, card removed. Safe to call anytime. */
function coachClose(){
  if (typeof scClose === 'function') scClose();   // the strum-pattern check's card (coach-strumcheck.js): one card at a time
  if (coachRaf){ cancelAnimationFrame(coachRaf); coachRaf = null; }
  if (coach){
    coach.timeouts.forEach(clearTimeout);
    (coach.hiddenTabs || []).forEach(el => el.classList.remove('coach-dup-hidden'));
    if (coach.card && coach.card.isConnected) coach.card.remove();
  }
  /* typeof: coachMicOff lives in coach-score.js, which loads after this part, and a page can call
     coachClose() / coachStopAll() between the two, or after it failed to load. No mic is open then: every mic start
     waits for all the arcade parts. */
  if (typeof coachMicOff === 'function') coachMicOff();
  coach = null;
}
function coachStopAll(){ coachClose(); }

/* Called by app.js when the tuner opens (the tuner takes the mic) and by the
   hidden-tab handler below. */
function coachInterrupt(msg){
  if (typeof scInterrupt === 'function') scInterrupt(msg);   // the strum-pattern check (coach-strumcheck.js) takes the same exits
  if (!coach) return;
  if (coach.phase === 'listening' || coach.phase === 'countin'){
    coach.timeouts.forEach(clearTimeout);
    coach.timeouts = [];
    if (coachRaf){ cancelAnimationFrame(coachRaf); coachRaf = null; }
    coachMicOff();
    coachRenderReady(msg || t('coach.interrupt.tunerTook'));
  }
}

/* Privacy + battery: the mic (and its analysis loops) never runs in a tab the
   student isn't looking at. Switching tabs or locking the phone shuts it all
   down cleanly; the student restarts with one tap when they're back. */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  coachInterrupt(t('coach.paused.backgrounded'));
  gamesHideStop();
  coachEvictTuner();
});
/* The hidden-tab half of gamesStopMic: only what holds the mic stops.
   Not gamesStopMic itself, which ends EVERY game — a student halfway
   through a Riff Roulette card who flipped to another tab to look at a
   chord chart would come back to the hub with the card gone, though that
   game never opens the mic. A game that does hold it (the six below — the
   same flags coachReleaseMicIfIdle reads) still gets the full gamesStopMic,
   and so does a mic left live by anything this list doesn't know, so the
   "never listening in a hidden tab" promise holds. Only one game
   runs at a time (gamesShow stops the last before opening the next), so
   with the mic held the game being stopped is the one holding it. Note
   Call (app.js) always stops: its own mic start relies on this call to
   cancel itself when the tab is hidden mid-start. */
function gamesHideStop(){
  if (typeof ncStopAll === 'function') ncStopAll();
  /* Same gap as in gamesStopMic(): a tab hidden while the later arcade files are still loading. The game state
     read below (fretRunning, cc…) is declared in those files; no game can be running yet. */
  if (typeof bcStop !== 'function') return;
  const micHeld = fretRunning || psgRunning || (cc && cc.micOn) || (sr && sr.micOn) ||
                  (rn && rn.micOn) || (nr && nr.micOn) || window.coachMicLive;
  if (micHeld) gamesStopMic();
}
