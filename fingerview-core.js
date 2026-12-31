/* ══════════════════════════════════════════════════════════════════════
   fingerview-core.js — Finger View: the pure engine. NO DOM, NO clock, NO
   audio, NO site global, NO prose. Loaded on demand by
   fingerview-site-adapter.js (a practice card's "Fretboard Animation" button,
   or ?fv=<card id>).

   Loads two ways, like trainer-core.js: as a classic <script> (one global,
   FV_CORE) and from Node (require) so tools/fingerview-proof.mjs runs the
   real engine against every card.

   It works in BARS from the start of the card's window (pcLayout's firstBar
   is bar 0), never in seconds: the site's own snipBarsAt() / snipTimeAtBars()
   turn a file's clock into bars, so no time arithmetic is copied here. The
   layout it reads is pcLayout(a)'s own (sections with fromBar, bars, reps,
   notes and beatEnds), so where a note starts is the site's answer too.

   ── Conventions ──
   A place on the neck is { s, f } with s the string INDEX 0..5 = low E, A, D,
   G, B, high e (the order trainerFretboardSvg() draws, high e on top), f the
   fret (0 = open). A note's `finger` is shown only when the card note itself
   carries one (1..4), a chord's when the note carries `fingers` or its shape is
   the library's; none is ever worked out here.

   ── Chords (Part 2) ──
   One event per chord START inside a section pass: neighbours with the same
   name AND the same frets are one chord (a Lead part plays one name in a new
   voicing next to the old one: that is a new start). A start that only
   carries the same chord on (same name and frets, across a pass or section
   line, no rest between) is marked `carry`: it is not a change, so it gets
   no rings, no new stack in the lane and no step. Its
   places are the card's own frets (a card's `frets` lists only the strings it
   plays); its fingers come from the chord library (passed in, never typed
   here) and only when the card's shape is EXACTLY the library's shape, unless the note carries its own `fingers`
   (A CHORD'S OWN FINGERS, below: those win).

   ── What fvStateAt() answers (the view draws only this) ──
     cur     the event sounding now (a note, or the first event of the chord
             sounding now), or -1 (a rest, a gap, before the first, after the
             last)
     next    the next note to sound after this place, or -1
     dot     the bright dot: { from, to, k } (k 0..1 along a travel; k = 1 is
             sitting on `to`), or null when nothing is bright
     ring    the place of the next note while it differs from the bright one
             (or, with nothing bright, the next note's place), or null
     pulse   bars since the sounding note began (the view turns it into a
             short pulse), or -1
     trail   [{ dot, age }] where the dot was a little earlier, age 0..1
     lane    [{ i, dx, places, passed, kind, name }] the numbers in the TAB
             lane, dx in bars from the playhead (0 = on it)
     chord   the chord sounding now, or null: { i, name, dots: [{ s, f,
             finger? }] (the fretted places still in place), open: [s],
             muted: [s], moving: [{ from, to, k, finger }] (a finger with one
             dot in both shapes, on its way to the next chord's place),
             k (0..1 along the change into the next chord, -1 outside it),
             stay (dots the next chord holds with the same finger: they do
             not move), leave (during the change, dots that neither move nor
             stay: they lift away), arrive (during the change, the next
             chord's places no dot moves to and none holds: they come down),
             nextFingers (the next chord has fingers: its own or the library's) }
     hold    a note picked from a held shape (HELD SHAPES, a section's
             holdRows), or null: { key, dots (the shape's places still down),
             lit (the place picked now), moving, stay, leave, arrive, k } as
             chord has them; the fingers move only when the shape changes
     soon    true in the next chord's last counted beat(s) (the rings' time)
     rings   the next chord's fretted places during its last counted beat(s)
             before the change, less those the same finger already holds
     nextName the next chord's name while a chord sounds, or null
     lead    a note with a lead technique sounding now (LEAD TECHNIQUE,
             solos S3), or null: { steps (whole steps bent now), vib (true
             once its vibrato wobbles), vibCents, slideK (0..1 along a slide
             into it), into ('h' | 'p' | 'slide' | null), t (beats into the
             note), t0, arrive, relFrom, relTo, bend }. dot.slide is true
             while the dot slides flat along the string into a slide note.

   ── Lead technique (solos S3, 2026-12-17) ──
   A note's tech (bend, release, prebend, vibrato, h, p, slide) rides on its
   timeline event as ev.tech ({ from: { place, midi } } for h, p and slide:
   the note before it on the same string), and T.hasTech is set. leadCurve()
   is the ONE bend and slide curve, counted in beats (FV_LEAD's numbers): a
   slide takes min(0.25, 0.3 x len) beats; a bend rises over clamp(0.35 x
   len, 0.25, 1.25) beats from its start; a prebend is up already; a release
   starts at max(arrive + 0.05, 0.6 x len) and takes min(0.4, 0.3 x len)
   beats; vibrato is +/- 22 cents at 5.5 Hz in real seconds. The sound
   (leadPitchPlan() in app/audio-ui.js) follows the same rule, pinned within
   1 cent by tools/fingerview-proof.mjs. The dot never glides or lifts into
   a hammer-on, pull-off or slide; a note with no technique is unchanged.
   ══════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FV_CORE = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* The TAB letters, top line first (the site's TAB_STRINGS), and each one's
     string index (0 = low E). */
  var LANE_ORDER = ['e', 'B', 'G', 'D', 'A', 'E'];
  var STRING_INDEX = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
  var EPS = 1e-9;

  function samePlace(a, b) { return !!a && !!b && a.s === b.s && a.f === b.f; }
  /* Two chords' places (low E first, as chordShape() lists them) are the same frets. */
  function sameShape(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (!samePlace(a[i], b[i])) return false;
    return true;
  }
  /* The chord library's fingers for a card shape, or null when the shapes
     differ in any string. lib is CHORD_DIAGRAMS: { name: { chord: [[string
     number 6..1 (6 = low E), fret or 'x', finger]] } }. */
  function libraryFingers(lib, name, frets) {
    var d = lib && Object.prototype.hasOwnProperty.call(lib, name) ? lib[name] : null;
    if (!d || !Array.isArray(d.chord) || d.chord.length !== 6) return null;
    var want = {};
    for (var i = 0; i < d.chord.length; i++) {
      var row = d.chord[i], si = 6 - Number(row[0]);
      if (!(si >= 0 && si <= 5) || Object.prototype.hasOwnProperty.call(want, si)) return null;
      want[si] = row[1] === 'x' ? null : { f: Number(row[1]), finger: Number(row[2]) || 0 };
    }
    for (var s = 0; s < 6; s++) {
      var w = want[s], has = Object.prototype.hasOwnProperty.call(frets, s);
      if (w === null ? has : (!has || frets[s] !== w.f)) return null;
    }
    var out = {};
    for (var s2 = 0; s2 < 6; s2++) if (want[s2] && want[s2].f > 0 && want[s2].finger > 0) out[s2] = want[s2].finger;
    return out;
  }
  /* A CHORD'S OWN FINGERS (2026-12-17, play-along builder Part 1): a card chord note may carry `fingers`, pairs like
     its `frets` ([['D', 3], ['G', 2], ['B', 1]], a custom shape from Jonathan's tab). They win over the library's;
     then libraryFingers(); then none. Used only when every pair is a string the note frets above 0, with a finger 1..4,
     once each, and every fretted string has one: anything else is ignored whole (the library's, or plain dots). */
  function ownFingers(n, frets) {
    if (!n || !Array.isArray(n.fingers) || !n.fingers.length) return null;
    var out = {};
    for (var i = 0; i < n.fingers.length; i++) {
      var pair = n.fingers[i];
      if (!Array.isArray(pair) || !Object.prototype.hasOwnProperty.call(STRING_INDEX, pair[0])) return null;
      var si = STRING_INDEX[pair[0]], f = pair[1];
      if (!(f === 1 || f === 2 || f === 3 || f === 4) || Object.prototype.hasOwnProperty.call(out, si)) return null;
      if (!Object.prototype.hasOwnProperty.call(frets, si) || !(frets[si] > 0)) return null;
      out[si] = f;
    }
    for (var s = 0; s < 6; s++) if (Object.prototype.hasOwnProperty.call(frets, s) && frets[s] > 0 && !out[s]) return null;
    return out;
  }
  /* A card chord note's places (low E first), or null when a fret is not a string and a whole fret. */
  function chordShape(n, lib) {
    var frets = {}, places = [];
    for (var i = 0; i < n.frets.length; i++) {
      var pair = n.frets[i];
      if (!Array.isArray(pair) || !Object.prototype.hasOwnProperty.call(STRING_INDEX, pair[0])) return null;
      var si = STRING_INDEX[pair[0]], f = Number(pair[1]);
      if (!(f >= 0) || Math.floor(f) !== f || Object.prototype.hasOwnProperty.call(frets, si)) return null;
      frets[si] = f;
    }
    var fing = ownFingers(n, frets) || libraryFingers(lib, String(n.note || ''), frets);
    var muted = [];
    for (var s = 0; s < 6; s++) {
      if (!Object.prototype.hasOwnProperty.call(frets, s)) { muted.push(s); continue; }
      var p = { s: s, f: frets[s] };
      if (fing && fing[s]) p.finger = fing[s];
      places.push(p);
    }
    if (!places.length) return null;
    return { places: places, muted: muted, fingers: !!fing };
  }
  function placeOfNote(n) {
    if (!n || typeof n.string !== 'string' || !Object.prototype.hasOwnProperty.call(STRING_INDEX, n.string)) return null;
    var f = Number(n.fret);
    if (!(f >= 0) || Math.floor(f) !== f) return null;
    var p = { s: STRING_INDEX[n.string], f: f };
    if (n.finger === 1 || n.finger === 2 || n.finger === 3 || n.finger === 4) p.finger = n.finger;
    return p;
  }

  /* HELD SHAPES (Jonathan, 2026-12-14, Maggot Brain ca-93: "should maggot brain show the whole bar shape with the
     note being played highlighted?"). A section with `holdRows: true` is an arpeggio picked from a chord shape held
     down: each tab row (section.rows, notes per row) is one shape. The shape = every fretted place a row's notes
     use, each with the note's own finger. Returns an array (one per note: the row's shape { key, places }) or null.
     The shape object is shared by the row's notes, so the same row twice (reps) is the same object. */
  function holdShapesOf(S, notes) {
    var raw = S && S.s;
    if (!raw || raw.holdRows !== true || !Array.isArray(raw.rows)) return null;
    var out = [], at = 0;
    raw.rows.forEach(function (cnt) {
      var places = [];
      for (var j = at; j < at + cnt && j < notes.length; j++) {
        var p = notes[j] && !notes[j].rest && !Array.isArray(notes[j].frets) ? placeOfNote(notes[j]) : null;
        if (p && p.f > 0 && !places.some(function (q) { return samePlace(q, p); })) places.push(p);
      }
      places.sort(function (a, b) { return a.s - b.s; });
      var shape = places.length ? { key: places.map(function (p) { return p.s + ':' + p.f + ':' + (p.finger || 0); }).join(' '), places: places } : null;
      for (var k = at; k < at + cnt; k++) out[k] = shape;
      at += cnt;
    });
    return out;
  }

  /* ── LEAD TECHNIQUE (solos, 2026-12-17; WORK-ORDER-solos.md S3) ──
     A single card note may carry bend (0.5 | 1 | 1.5 | 2 whole steps), release, prebend, vibrato and into ('h' |
     'p' | 'slide'): LEAD MARKS in app/cards-lead.js, the schema in docs/class-activities-schema.md. ONE curve says
     how far the string is bent at each moment of the note, in BEATS (so a slower speed is a slower bend); the
     picture uses it here and the sound uses the same rule (leadPitchPlan in app/audio-ui.js; tools/fingerview-proof.mjs
     holds the two together within 1 cent). For a note of `len` beats, t beats after it starts:
       slide (into 'slide', the note before it a single note on the same string): the pitch starts at the note
             before it and glides to this one, and the dot with it, over min(slideBeats, slideFrac x len) beats
       t0    the slide's length for a slide, else 0
       bend  rises linearly from 0 to `bend` whole steps over clamp(riseFrac x len, riseMin, riseMax) beats from t0;
             a prebend is at `bend` from the start; `arrive` = when it is fully bent (t0 for a prebend or no bend)
       release  back to 0 linearly from max(arrive + relGap, relAt x len), over min(relBeats, relFrac x len) beats
       vibrato  from `arrive` on, +/- vibCents at vibHz in REAL seconds (secPerBeat turns beats into seconds) */
  var FV_LEAD = { slideBeats: 0.25, slideFrac: 0.3, riseFrac: 0.35, riseMin: 0.25, riseMax: 1.25, relGap: 0.05, relAt: 0.6,
                  relBeats: 0.4, relFrac: 0.3, vibHz: 5.5, vibCents: 22 };
  var BENDS = [0.5, 1, 1.5, 2];
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  /* A card note's technique, or null: { midi, bend?, release?, prebend?, vibrato?, into? } (only the values the
     validator allows; anything else is left out). */
  function techOf(n) {
    if (!n) return null;
    var t = { midi: Number(n.midi) }, any = false;
    /* A muted note (the X on a TAB) carries nothing else. */
    if (n.mute === true) return { midi: Number(n.midi), mute: true };
    if (BENDS.indexOf(n.bend) >= 0) { t.bend = n.bend; any = true; if (n.release === true) t.release = true; if (n.prebend === true) t.prebend = true; }
    if (n.vibrato === true) { t.vibrato = true; any = true; }
    if (n.into === 'h' || n.into === 'p' || n.into === 'slide') { t.into = n.into; any = true; }
    return any ? t : null;
  }
  /* The curve at t beats into a note of len beats. tech: { midi, bend?, release?, prebend?, vibrato?, into?, from? (the
     note before it: a midi number, or { midi }) }. Returns { steps (whole steps bent now), slideK (0..1 along the
     slide; 1 = arrived, and 1 when there is no slide), slideCents (the slide's pitch from this note now), cents
     (steps x 200 + slideCents, the vibrato left out), vib (on now), vibCents (its cents now, 0 without secPerBeat),
     t0, arrive, relFrom, relTo (-1 without a release) }. */
  function leadCurve(tech, len, t, secPerBeat) {
    tech = tech || {};
    len = len > 0 ? len : 0;
    t = t > 0 ? t : 0;
    var L = FV_LEAD, from = tech.from, fromMidi = typeof from === 'number' ? from : from && typeof from.midi === 'number' ? from.midi : NaN;
    var slide = tech.into === 'slide' && isFinite(fromMidi) && fromMidi !== tech.midi ? Math.min(L.slideBeats, L.slideFrac * len) : 0;
    var slideK = slide > 0 ? clamp01(t / slide) : 1;
    var slideCents = slide > 0 ? (1 - slideK) * (fromMidi - tech.midi) * 100 : 0;
    var t0 = slide, b = BENDS.indexOf(tech.bend) >= 0 ? tech.bend : 0, steps = 0, arrive = t0, relFrom = -1, relTo = -1;
    if (b) {
      if (tech.prebend) steps = b;
      else {
        var rise = Math.min(L.riseMax, Math.max(L.riseMin, L.riseFrac * len));
        arrive = t0 + rise;
        steps = t <= t0 ? 0 : b * Math.min(1, (t - t0) / rise);
      }
      if (tech.release) {
        relFrom = Math.max(arrive + L.relGap, L.relAt * len);
        var rl = Math.min(L.relBeats, L.relFrac * len);
        relTo = relFrom + rl;
        if (t >= relFrom) steps = rl > 0 ? b * Math.max(0, 1 - (t - relFrom) / rl) : 0;
      }
    }
    var vib = !!tech.vibrato && t >= arrive - EPS;
    var vibCents = vib && secPerBeat > 0 ? L.vibCents * Math.sin(2 * Math.PI * L.vibHz * (t - arrive) * secPerBeat) : 0;
    return { steps: steps, slideK: slideK, slideCents: slideCents, cents: steps * 200 + slideCents, vib: vib, vibCents: vibCents,
             t0: t0, arrive: arrive, relFrom: relFrom, relTo: relTo };
  }
  /* A note arrived at without a new pick, from the note just before it on the same string (h, p or slide). */
  function legatoIn(e) { return !!(e && e.kind === 'note' && e.tech && e.tech.into && e.tech.from); }

  /* One event per note, per rest and per chord start, every pass of every
     section, in play order. L is pcLayout(a): { sections: [{ notes, fromBar,
     bars, reps, beatEnds, bpb }], firstBar, tr: { beatsPerBar } }. o.chords is the
     chord library (CHORD_DIAGRAMS) for the fingers. A section's beats are its OWN
     meter's (S.bpb; METER CHANGES, app/cards.js): each event keeps it as e.bpb, and
     T.bpb is the track's meter from bar 1 (bpbOf picks the event's). */
  function fvTimeline(L, o) {
    var lib = o && o.chords;
    var bpb = L && L.tr && L.tr.beatsPerBar > 0 ? L.tr.beatsPerBar : 4;
    var events = [], bad = 0, hasChords = false, hasNotes = false, hasHolds = false, hasTech = false, maxFret = 0;
    var prevSounding = null;   // the last event in play order (a rest included), for `carry`
    (L && L.sections || []).forEach(function (S, si) {
      var notes = S.notes || [];
      var sb = S.bpb > 0 ? S.bpb : bpb;
      var rowShapes = holdShapesOf(S, notes);   // HELD SHAPES (below): one per tab row, or null
      for (var rep = 0; rep < S.reps; rep++) {
        var passAt = (S.fromBar - L.firstBar) + rep * S.bars;
        var inPass = null;       // the chord event this pass is holding (same name and frets fold into it)
        for (var ni = 0; ni < notes.length; ni++) {
          var n = notes[ni];
          var b0 = ni ? S.beatEnds[ni - 1] : 0, b1 = S.beatEnds[ni];
          var ev = { i: events.length, si: si, rep: rep, ni: ni, at: passAt + b0 / sb, len: (b1 - b0) / sb, bpb: sb, places: [], midi: [] };
          if (n && n.rest) { ev.kind = 'rest'; inPass = null; }
          else if (n && Array.isArray(n.frets)) {
            hasChords = true;
            var name = String(n.note || '');
            var sh = chordShape(n, lib);
            if (inPass && inPass.name === name && sh && sameShape(inPass.places, sh.places)) { inPass.len = ev.at + ev.len - inPass.at; continue; }
            if (!sh) { bad++; inPass = null; prevSounding = null; continue; }
            ev.kind = 'chord';
            ev.name = name;
            ev.places = sh.places;
            ev.muted = sh.muted;
            ev.fingers = sh.fingers;
            ev.midi = (Array.isArray(n.midi) ? n.midi : []).map(Number);
            ev.carry = !!(prevSounding && prevSounding.kind === 'chord' && prevSounding.name === name
                          && sameShape(prevSounding.places, sh.places)
                          && Math.abs(prevSounding.at + prevSounding.len - ev.at) < 1e-6);
            sh.places.forEach(function (p) { if (p.f > maxFret) maxFret = p.f; });
            inPass = ev;
            prevSounding = ev;
            events.push(ev);
            continue;
          }
          else {
            hasNotes = true;
            inPass = null;
            var p = placeOfNote(n);
            if (!p) { bad++; continue; }
            ev.kind = 'note';
            ev.places = [p];
            ev.midi = [Number(n.midi)];
            ev.name = n.note || '';
            if (rowShapes && rowShapes[ni]) { ev.hold = rowShapes[ni]; hasHolds = true; }
            if (p.f > maxFret) maxFret = p.f;
            /* LEAD TECHNIQUE: the note's own fields; for h, p or slide also where it comes from (the note just before it in
               this pass, a single note on the same string). */
            var tech = techOf(n);
            if (tech) {
              var pv = events.length ? events[events.length - 1] : null;
              if (tech.into && pv && pv.kind === 'note' && pv.si === si && pv.rep === rep && pv.ni === ni - 1 && pv.places[0].s === p.s)
                tech.from = { place: pv.places[0], midi: pv.midi[0] };
              ev.tech = tech;
              hasTech = true;
            }
          }
          prevSounding = ev;
          events.push(ev);
        }
      }
    });
    events.forEach(function (e, i) { e.i = i; });
    /* A chord's head: the first event of the run of starts it carries on through. */
    events.forEach(function (e, i) { e.head = e.kind === 'chord' && e.carry ? events[i - 1].head : i; });
    var last = (L && L.sections || [])[(L && L.sections || []).length - 1];
    var endBars = last ? (last.fromBar - L.firstBar) + last.bars * last.reps : 0;
    return { events: events, bpb: bpb, endBars: endBars, maxFret: maxFret, bad: bad, hasChords: hasChords, hasNotes: hasNotes, hasHolds: hasHolds, hasTech: hasTech,
             sounding: events.filter(function (e) { return e.kind !== 'rest'; }).length,
             changes: events.filter(function (e, i) { return e.kind === 'chord' && !e.carry && i > 0 && events.slice(0, i).some(function (x) { return x.kind !== 'rest'; }); }).length };
  }

  /* Beats a bar for event e: its section's meter, else the track's (METER CHANGES). */
  function bpbOf(T, e) { return e && e.bpb > 0 ? e.bpb : T.bpb; }

  /* Index of the last event that has started by `bars` (-1 before the first). */
  function startedAt(T, bars) {
    var ev = T.events, lo = 0, hi = ev.length - 1, ans = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (ev[mid].at <= bars + EPS) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }
  /* A place a step lands on and the lane shows: a note, or a chord that changes (not a carry). */
  function isStep(e) { return e.kind === 'note' || (e.kind === 'chord' && !e.carry); }
  function nextSounding(T, from) {
    for (var i = Math.max(0, from); i < T.events.length; i++) if (isStep(T.events[i])) return i;
    return -1;
  }
  function prevSounding(T, from) {
    for (var i = from; i >= 0; i--) if (isStep(T.events[i])) return i;
    return -1;
  }
  /* The event sounding at `bars` (a chord answers with its head), or -1; k = startedAt(T, bars). */
  function soundingAt(T, bars, k) {
    var e = k >= 0 ? T.events[k] : null;
    if (!e || e.kind === 'rest' || bars >= e.at + e.len - EPS) return -1;
    return e.kind === 'chord' ? e.head : k;
  }

  /* Where the bright dot is at `bars` while a NOTE sounds, or null. o.travel
     (on/off) and o.travelBars (the travel's length; never more than a third
     of the gap). It travels only to a next note, never into a chord. */
  function dotAt(T, bars, o) {
    var k = startedAt(T, bars), ev = T.events;
    var cur = soundingAt(T, bars, k);
    if (cur < 0 || ev[cur].kind !== 'note') return null;
    var here = ev[cur].places[0];
    var nx = cur + 1 < ev.length ? cur + 1 : -1;
    /* LEAD TECHNIQUE: a slide glides along the string after the note starts, on the board (no lift); a hammer-on or
       pull-off has no glide before it: the dot is on the new fret at its start. */
    var tc = ev[cur].tech;
    if (o && o.travel && tc && tc.into === 'slide' && tc.from) {
      var sk = leadCurve(tc, ev[cur].len * bpbOf(T, ev[cur]), (bars - ev[cur].at) * bpbOf(T, ev[cur])).slideK;
      if (sk < 1) return { from: tc.from.place, to: here, k: sk, slide: true };
    }
    if (o && o.travel && nx >= 0 && ev[nx].kind === 'note' && !ev[cur].hold && !legatoIn(ev[nx])) {
      var gap = ev[nx].at - ev[cur].at;
      var tw = Math.min(o.travelBars || 0, gap / 3);
      /* A bend let down inside the note is down before the finger leaves (no glide while it comes down). */
      if (tc && tc.bend && tc.release) tw = Math.min(tw, ev[nx].at - (ev[cur].at + leadCurve(tc, ev[cur].len * bpbOf(T, ev[cur]), 0).relTo / bpbOf(T, ev[cur])));
      if (tw > 0 && bars > ev[nx].at - tw) {
        return { from: here, to: ev[nx].places[0], k: Math.min(1, Math.max(0, (bars - (ev[nx].at - tw)) / tw)) };
      }
    }
    return { from: here, to: here, k: 1 };
  }
  /* Does `held` (a chord's dots, or a note's one place) already have this finger on this string and fret? */
  function holds(held, p) {
    for (var i = 0; i < held.length; i++) if (samePlace(held[i], p) && (held[i].finger || 0) === (p.finger || 0)) return true;
    return false;
  }
  /* The chord picture at `bars` for the chord whose head is h. */
  function chordAt(T, bars, h, next, o) {
    var ev = T.events, c = ev[h];
    var dots = c.places.filter(function (p) { return p.f > 0; });
    var open = c.places.filter(function (p) { return p.f === 0; }).map(function (p) { return p.s; });
    var moving = [], stay = [], leave = [], arrive = [], k = -1;
    var nx = next >= 0 ? ev[next] : null;
    var nxDots = nx && nx.kind === 'chord' ? nx.places.filter(function (p) { return p.f > 0; }) : null;
    if (nxDots) stay = dots.filter(function (p) { return holds(nxDots, p); });
    if (o.travel && nxDots) {
      var tw = Math.min(o.travelBars || 0, (nx.at - c.at) / 3);
      if (tw > 0 && bars > nx.at - tw) k = Math.min(1, Math.max(0, (bars - (nx.at - tw)) / tw));
    }
    if (k >= 0) {
      if (c.fingers && nx.fingers) {
        for (var f = 1; f <= 4; f++) {
          var a = dots.filter(function (p) { return p.finger === f; }), b = nxDots.filter(function (p) { return p.finger === f; });
          if (a.length === 1 && b.length === 1 && !samePlace(a[0], b[0])) moving.push({ from: a[0], to: b[0], k: k, finger: f });
        }
      }
      var all = dots;
      dots = dots.filter(function (p) { return !moving.some(function (m) { return m.from === p; }); });
      leave = dots.filter(function (p) { return stay.indexOf(p) < 0; });
      arrive = nxDots.filter(function (p) { return !holds(all, p) && !moving.some(function (m) { return m.to === p; }); });
    }
    return { i: h, name: c.name, dots: dots, open: open, muted: c.muted.slice(), moving: moving, fingers: !!c.fingers,
             k: k, stay: stay, leave: leave, arrive: arrive, nextFingers: !!(nxDots && nx.fingers) };
  }

  /* The held shape at `bars` while note `cur` sounds (HELD SHAPES), or null: { key, dots (the places still down), lit
     (the place picked now), moving, stay, leave, arrive, k } as chordAt has them. The fingers move only when the next
     note starts a different shape: a finger with one place in both shapes glides, the rest lift off or come down. */
  function holdAt(T, bars, cur, o) {
    var ev = T.events, c = ev[cur], h = c.hold;
    if (!h) return null;
    var dots = h.places.slice(), moving = [], stay = [], leave = [], arrive = [], k = -1;
    var nx = cur + 1 < ev.length && ev[cur + 1].kind === 'note' && ev[cur + 1].hold && ev[cur + 1].hold.key !== h.key ? ev[cur + 1] : null;
    var nxDots = nx ? nx.hold.places : null;
    if (nxDots) stay = dots.filter(function (p) { return holds(nxDots, p); });
    if (o.travel && nxDots) {
      var tw = Math.min(o.travelBars || 0, (nx.at - c.at) / 3);
      if (tw > 0 && bars > nx.at - tw) k = Math.min(1, Math.max(0, (bars - (nx.at - tw)) / tw));
    }
    if (k >= 0) {
      for (var f = 1; f <= 4; f++) {
        var a = dots.filter(function (p) { return p.finger === f && !holds(nxDots, p); }),
            b = nxDots.filter(function (p) { return p.finger === f && !holds(h.places, p); });
        /* Pair the nearest places first: a finger laying down a small barre glides to its nearest place and the
           rest of the barre comes down; a barre lifting to one place glides from its nearest and the rest lift. */
        while (a.length && b.length) {
          var bi = 0, bj = 0, bd = Infinity;
          a.forEach(function (p, i) { b.forEach(function (q, j) { var d = Math.abs(p.s - q.s) + 0.3 * Math.abs(p.f - q.f); if (d < bd) { bd = d; bi = i; bj = j; } }); });
          moving.push({ from: a[bi], to: b[bj], k: k, finger: f });
          a.splice(bi, 1); b.splice(bj, 1);
        }
      }
      dots = dots.filter(function (p) { return !moving.some(function (m) { return m.from === p; }); });
      leave = dots.filter(function (p) { return stay.indexOf(p) < 0; });
      arrive = nxDots.filter(function (p) { return !holds(h.places, p) && !moving.some(function (m) { return m.to === p; }); });
    }
    return { key: h.key, dots: dots, lit: c.places[0], moving: moving, stay: stay, leave: leave, arrive: arrive, k: k };
  }

  /* Everything the picture needs at `bars`. o: { travel, travelBars,
     trailBars, laneAhead, laneBehind, nextBeats } (bars, except nextBeats:
     counted beats). */
  function fvStateAt(T, bars, o) {
    o = o || {};
    var ev = T.events, k = startedAt(T, bars);
    var cur = soundingAt(T, bars, k);
    var next = nextSounding(T, k + 1);
    var curEv = cur >= 0 ? ev[cur] : null, nxEv = next >= 0 ? ev[next] : null;
    var dot = dotAt(T, bars, o);
    var here = curEv && curEv.kind === 'note' ? curEv.places[0] : null;
    var ring = null;
    if (nxEv && nxEv.kind === 'note') {
      var np = nxEv.places[0];
      if (!here || !samePlace(here, np)) ring = np;
    }
    var chord = curEv && curEv.kind === 'chord' ? chordAt(T, bars, cur, next, o) : null;
    /* LEAD TECHNIQUE: the sounding note's bend, vibrato and slide now (null for a note with none). */
    var lead = null;
    if (curEv && curEv.kind === 'note' && curEv.tech) {
      var cb = bpbOf(T, curEv);
      var lc = leadCurve(curEv.tech, curEv.len * cb, (bars - curEv.at) * cb, cb !== T.bpb && o.secPerBeat > 0 ? o.secPerBeat * T.bpb / cb : o.secPerBeat);
      lead = { steps: lc.steps, vib: lc.vib, vibCents: lc.vibCents, slideK: lc.slideK, into: curEv.tech.into || null,
               t: (bars - curEv.at) * cb, t0: lc.t0, arrive: lc.arrive, relFrom: lc.relFrom, relTo: lc.relTo, bend: curEv.tech.bend || 0 };
    }
    var hold = curEv && curEv.kind === 'note' && curEv.hold ? holdAt(T, bars, cur, o) : null;
    /* Inside a held shape the next note is already down: no ring for it. */
    if (hold && ring && nxEv.hold && nxEv.hold.key === curEv.hold.key) ring = null;
    /* The next held shape's new places: rings over its last counted beat(s), as a chord's. */
    if (hold && nxEv && nxEv.hold && nxEv.hold.key !== curEv.hold.key) ring = null;
    /* The next chord's rings: its last counted beat(s) before the change, or the whole of a shorter chord or note. */
    var rings = [], soon = false;
    var nxShape = hold && nxEv && nxEv.hold && nxEv.hold.key !== hold.key;
    if ((nxEv && nxEv.kind === 'chord') || nxShape) {
      var nb = (o.nextBeats > 0 ? o.nextBeats : 1) / bpbOf(T, curEv);
      var w = curEv ? Math.min(nb, nxEv.at - curEv.at) : nb;
      if (bars >= nxEv.at - w - EPS) {
        var held = chord ? curEv.places : hold ? curEv.hold.places : (here ? [here] : []);
        rings = (nxShape ? nxEv.hold.places : nxEv.places).filter(function (p) { return p.f > 0 && !holds(held, p); });
        soon = true;
      }
    }
    var trail = [];
    if (o.travel && o.trailBars > 0 && dot) {
      for (var j = 1; j <= 5; j++) {
        var back = o.trailBars * j / 5, d = dotAt(T, bars - back, o);
        if (d && !(d.k === 1 && samePlace(d.to, dot.to) && dot.k === 1)) trail.push({ dot: d, age: j / 5 });
      }
    }
    var lane = [];
    var ahead = o.laneAhead > 0 ? o.laneAhead : 2, behind = o.laneBehind > 0 ? o.laneBehind : 0.75;
    for (var i = Math.max(0, startedAt(T, bars - behind)); i < ev.length; i++) {
      var dx = ev[i].at - bars;
      if (dx > ahead) break;
      if (dx < -behind || !isStep(ev[i])) continue;
      lane.push({ i: i, dx: dx, places: ev[i].places, passed: dx < -EPS, kind: ev[i].kind, name: ev[i].name || '' });
    }
    return { cur: cur, last: k, next: next, dot: dot, ring: ring, pulse: cur >= 0 ? bars - ev[cur].at : -1, trail: trail, lane: lane,
             chord: chord, hold: hold, rings: rings, soon: soon, nextName: chord && nxEv && nxEv.kind === 'chord' ? nxEv.name : null, lead: lead };
  }

  /* Back one / Next one from a place: the event to step to (a note or a chord that changes), or -1. */
  function fvStep(T, bars, dir) {
    var k = startedAt(T, bars);
    if (dir > 0) return nextSounding(T, k + 1);
    var h = k >= 0 ? (T.events[k].kind === 'chord' ? T.events[k].head : k) : -1;
    var onStart = h >= 0 && Math.abs(T.events[h].at - bars) < 1e-6;
    return prevSounding(T, onStart ? h - 1 : h);
  }
  function fvFirst(T) { return nextSounding(T, 0); }
  function fvLast(T) { return prevSounding(T, T.events.length - 1); }

  return {
    LANE_ORDER: LANE_ORDER, STRING_INDEX: STRING_INDEX, FV_LEAD: FV_LEAD, leadCurve: leadCurve, legatoIn: legatoIn,
    fvTimeline: fvTimeline, fvStateAt: fvStateAt, fvStep: fvStep, fvFirst: fvFirst, fvLast: fvLast,
    samePlace: samePlace, startedAt: startedAt, libraryFingers: libraryFingers, ownFingers: ownFingers, isStep: isStep
  };
});
