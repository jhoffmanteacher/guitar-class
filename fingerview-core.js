/* ══════════════════════════════════════════════════════════════════════
   fingerview-core.js — Finger View: the pure engine. NO DOM, NO clock, NO
   audio, NO site global, NO prose. Hidden (fingerview-site-adapter.js opens
   it from ?fv=<card id>; nothing links to it).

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
   carries one (1..4); none is ever worked out here.

   ── What fvStateAt() answers (the view draws only this) ──
     cur     the event sounding now (a note), or -1 (a rest, a gap, before the
             first note, after the last)
     next    the next note to sound after this place, or -1
     dot     the bright dot: { from, to, k } (k 0..1 along a travel; k = 1 is
             sitting on `to`), or null when nothing is bright
     ring    the place of the next note while it differs from the bright one
             (or, with nothing bright, the next note's place), or null
     pulse   bars since the sounding note began (the view turns it into a
             short pulse), or -1
     trail   [{ dot, age }] where the dot was a little earlier, age 0..1
     lane    [{ i, dx, places, passed }] the numbers in the TAB lane, dx in
             bars from the playhead (0 = on it)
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
  function placeOfNote(n) {
    if (!n || typeof n.string !== 'string' || !Object.prototype.hasOwnProperty.call(STRING_INDEX, n.string)) return null;
    var f = Number(n.fret);
    if (!(f >= 0) || Math.floor(f) !== f) return null;
    var p = { s: STRING_INDEX[n.string], f: f };
    if (n.finger === 1 || n.finger === 2 || n.finger === 3 || n.finger === 4) p.finger = n.finger;
    return p;
  }

  /* One event per note and per rest, every pass of every section, in play
     order. L is pcLayout(a): { sections: [{ notes, fromBar, bars, reps,
     beatEnds }], firstBar, tr: { beatsPerBar } }. A chord note makes
     hasChords true and is left out (Part 1 opens single-note cards only). */
  function fvTimeline(L) {
    var bpb = L && L.tr && L.tr.beatsPerBar > 0 ? L.tr.beatsPerBar : 4;
    var events = [], bad = 0, hasChords = false, maxFret = 0;
    (L && L.sections || []).forEach(function (S, si) {
      var notes = S.notes || [];
      for (var rep = 0; rep < S.reps; rep++) {
        var passAt = (S.fromBar - L.firstBar) + rep * S.bars;
        for (var ni = 0; ni < notes.length; ni++) {
          var n = notes[ni];
          var b0 = ni ? S.beatEnds[ni - 1] : 0, b1 = S.beatEnds[ni];
          var ev = { i: events.length, si: si, rep: rep, ni: ni, at: passAt + b0 / bpb, len: (b1 - b0) / bpb, places: [], midi: [] };
          if (n && n.rest) ev.kind = 'rest';
          else if (n && Array.isArray(n.frets)) { hasChords = true; continue; }
          else {
            var p = placeOfNote(n);
            if (!p) { bad++; continue; }
            ev.kind = 'note';
            ev.places = [p];
            ev.midi = [Number(n.midi)];
            ev.name = n.note || '';
            if (p.f > maxFret) maxFret = p.f;
          }
          events.push(ev);
        }
      }
    });
    events.forEach(function (e, i) { e.i = i; });
    var last = (L && L.sections || [])[(L && L.sections || []).length - 1];
    var endBars = last ? (last.fromBar - L.firstBar) + last.bars * last.reps : 0;
    return { events: events, bpb: bpb, endBars: endBars, maxFret: maxFret, bad: bad, hasChords: hasChords,
             sounding: events.filter(function (e) { return e.kind !== 'rest'; }).length };
  }

  /* Index of the last event that has started by `bars` (-1 before the first). */
  function startedAt(T, bars) {
    var ev = T.events, lo = 0, hi = ev.length - 1, ans = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (ev[mid].at <= bars + EPS) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }
  function nextSounding(T, from) {
    for (var i = from; i < T.events.length; i++) if (T.events[i].kind !== 'rest') return i;
    return -1;
  }
  function prevSounding(T, from) {
    for (var i = from; i >= 0; i--) if (T.events[i].kind !== 'rest') return i;
    return -1;
  }

  /* Where the bright dot is at `bars`, or null. o.travel (on/off) and
     o.travelBars (the travel's length; never more than a third of the gap). */
  function dotAt(T, bars, o) {
    var k = startedAt(T, bars), ev = T.events;
    var cur = k >= 0 && ev[k].kind !== 'rest' && bars < ev[k].at + ev[k].len - EPS ? k : -1;
    if (cur < 0) return null;
    var here = ev[cur].places[0];
    var nx = cur + 1 < ev.length ? cur + 1 : -1;
    if (o && o.travel && nx >= 0 && ev[nx].kind !== 'rest') {
      var gap = ev[nx].at - ev[cur].at;
      var tw = Math.min(o.travelBars || 0, gap / 3);
      if (tw > 0 && bars > ev[nx].at - tw) {
        return { from: here, to: ev[nx].places[0], k: Math.min(1, Math.max(0, (bars - (ev[nx].at - tw)) / tw)) };
      }
    }
    return { from: here, to: here, k: 1 };
  }

  /* Everything the picture needs at `bars`. o: { travel, travelBars,
     trailBars, laneAhead, laneBehind } (bars). */
  function fvStateAt(T, bars, o) {
    o = o || {};
    var ev = T.events, k = startedAt(T, bars);
    var cur = k >= 0 && ev[k].kind !== 'rest' && bars < ev[k].at + ev[k].len - EPS ? k : -1;
    var next = nextSounding(T, k + 1);
    var dot = dotAt(T, bars, o);
    var here = cur >= 0 ? ev[cur].places[0] : null;
    var ring = null;
    if (next >= 0) {
      var np = ev[next].places[0];
      if (!here || !samePlace(here, np)) ring = np;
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
      if (dx < -behind || ev[i].kind === 'rest') continue;
      lane.push({ i: i, dx: dx, places: ev[i].places, passed: dx < -EPS });
    }
    return { cur: cur, last: k, next: next, dot: dot, ring: ring, pulse: cur >= 0 ? bars - ev[cur].at : -1, trail: trail, lane: lane };
  }

  /* Back one / Next one from a place: the sounding event to step to, or -1. */
  function fvStep(T, bars, dir) {
    var k = startedAt(T, bars);
    if (dir > 0) return nextSounding(T, k + 1);
    var onStart = k >= 0 && Math.abs(T.events[k].at - bars) < 1e-6;
    return prevSounding(T, onStart ? k - 1 : k);
  }
  function fvFirst(T) { return nextSounding(T, 0); }
  function fvLast(T) { return prevSounding(T, T.events.length - 1); }

  return {
    LANE_ORDER: LANE_ORDER, STRING_INDEX: STRING_INDEX,
    fvTimeline: fvTimeline, fvStateAt: fvStateAt, fvStep: fvStep, fvFirst: fvFirst, fvLast: fvLast,
    samePlace: samePlace, startedAt: startedAt
  };
});
