/* Made-up Songsterr answers for the selftest (invented songs, invented tabs). Each track's newLyrics getter throws:
   the extractor must never read it. `string` is 0-based from the HIGH string (tuning[0] = 64, high e), as on the
   real site (read 2026-12-17); the extractor only ever uses tuning[note.string], so the order is not assumed. */
export const SENT = 'ZZLYRICZZ';
const STD = [64, 59, 55, 50, 45, 40], BASS = [43, 38, 33, 28];

/* pitches → notes on distinct strings, lowest pitch on the lowest free string that can play it. */
function notes(pitches, tuning = STD, extra = {}) {
  const used = new Set();
  return [...pitches].sort((a, b) => a - b).map(p => {
    for (let s = tuning.length - 1; s >= 0; s--) {
      const f = p - tuning[s];
      if (!used.has(s) && f >= 0 && f <= 14) { used.add(s); return { string: s, fret: f, ...extra }; }
    }
    throw new Error('no string for ' + p);
  });
}
const beat = (dur, pitches, o = {}) => (pitches ? { duration: dur, notes: notes(pitches, o.tuning), ...(o.dots ? { dots: o.dots } : {}) } : { duration: dur, rest: true, notes: [] });
const bar = (beats, o = {}) => ({ voices: [{ beats }], ...(o.marker ? { marker: { text: o.marker } } : {}), ...(o.sig ? { signature: o.sig } : {}) });
const whole = (p, o) => bar([beat([1, 2], p), beat([1, 2], p)], o);
const split = (p, q, o) => bar([beat([1, 2], p), beat([1, 2], q)], o);
const riff = (ps, o) => bar(ps.map(p => beat([1, 8], [p])), o);
const rest = (o) => bar([beat([1, 1], null)], o);
const C = {
  Em: [40, 47, 52, 55, 59, 64], C: [48, 52, 55, 60, 64], G: [43, 47, 50, 55, 59, 67], D: [50, 57, 62, 66], Am: [45, 52, 57, 60, 64],
  B7: [47, 51, 57, 59, 66], Cmaj7: [48, 52, 55, 59, 64], Dsus4: [50, 57, 62, 67], GB: [47, 50, 55, 59, 67], Am7: [45, 52, 55, 60, 64],
  Dsus2: [50, 57, 62, 64], E5: [40, 47, 52], A5: [45, 52, 57], Bdim: [47, 50, 53], E7: [40, 47, 50, 56, 59, 64],
  Asus4: [45, 52, 57, 62, 64], A: [45, 52, 57, 61, 64],
};
function track(measures, tuning = STD) {
  const t = { name: 'made up', tuning, strings: tuning.length, measures, automations: { tempo: [{ measure: 0, position: 0, bpm: 112 }, { measure: 36, position: 0, bpm: 100 }] } };
  Object.defineProperty(t, 'newLyrics', { enumerable: true, get() { throw new Error(`newLyrics was read (${SENT})`); } });
  return t;
}

/* "Harbor Lights Parade" by The Made Up Tide: 42 bars, every chord quality the namer knows. */
export function harbor() {
  const verse = (n, o5) => [whole(C.Em, { marker: n }), whole(C.C), whole(C.G), whole(C.D), whole(C.Em), split(C.Am, C.B7),
    bar([beat([1, 4], C.Cmaj7, { dots: 1 }), beat([1, 8], C.Cmaj7), beat([1, 2], C.Cmaj7)]), split(C.Dsus4, C.D)].map((b, i) => (i === 0 && o5 ? { ...b, ...o5 } : b));
  const chorus = (n) => [whole(C.GB, { marker: n }), whole(C.C), whole(C.Am7), whole(C.Dsus2)];
  const g1 = [
    riff([40, 43, 45, 47, 40, 43, 45, 47], { marker: 'Intro', sig: [4, 4] }), riff([40, 43, 45, 47, 40, 43, 45, 47]),
    riff([45, 48, 50, 48, 45, 48, 50, 48]), riff([43, 47, 50, 47, 43, 47, 50, 47]),
    ...verse('Verse 1'), ...chorus('Chorus'),
    whole(C.E5, { marker: 'Refrain' }), whole(C.A5), whole(C.E5), whole(C.A5),
    ...verse('Verse 2'), ...chorus('Chorus'), ...chorus().map(b => ({ ...b, marker: undefined })),
    whole(C.Bdim, { marker: 'Bridge' }), whole(C.E7), split(C.Asus4, C.A), rest(),
    rest({ marker: 'Outro', sig: [2, 4] }), rest(),
  ];
  /* A dead note (an F that would spoil the C) must be skipped. */
  g1[5] = bar([{ duration: [1, 2], notes: [...notes(C.C), { string: 5, fret: 1, dead: true }] }, beat([1, 2], C.C)]);
  const g2 = g1.map((b, i) => ({ ...(i >= 40 ? bar([beat([1, 4], C.Em), beat([1, 4], C.Em)]) : rest()), ...(b.signature ? { signature: b.signature } : {}) }));
  const roots = [28, 28, 33, 31, 28, 36, 31, 38, 28, [33, 35], 36, 38, 35, 36, 33, 38, 28, 33, 28, 33, 28, 36, 31, 38, 28, [33, 35], 36, 38,
    35, 36, 33, 38, 35, 36, 33, 38, 35, 28, 33, null, 28, 28];
  const bass = roots.map(r => (r == null ? rest() : bar(Array.isArray(r) ? r.map(x => beat([1, 2], [x], { tuning: BASS })) : [beat([1, 1], [r], { tuning: BASS })])));
  const tracks = [
    { instrumentId: 1024, instrument: 'Drums', views: 900, name: 'Drums', tuning: [] },
    { instrumentId: 29, instrument: 'Overdriven Guitar', views: 500, name: 'Lead', tuning: STD },
    { instrumentId: 25, instrument: 'Acoustic Guitar (steel)', views: 300, name: 'Rhythm', tuning: STD },
    { instrumentId: 33, instrument: 'Electric Bass (finger)', views: 200, name: 'Bass', tuning: BASS },
    { instrumentId: 52, instrument: 'Choir Aahs', views: 50, name: 'Vocals', isVocalTrack: true, tuning: [] },
    { instrumentId: 27, instrument: 'Electric Guitar (clean)', views: 10, name: 'Empty', isEmpty: true, tuning: STD },
  ];
  return { id: 99001, meta: { title: 'Harbor Lights Parade', artist: 'The Made Up Tide', revisionId: 555, image: 'img1', tracks, popularTrackGuitar: 1, popularTrackBass: 3, defaultTrack: 1 },
    data: { 1: track(g1), 2: track(g2), 3: track(bass.map((b, i) => (i ? b : { ...b, signature: [4, 4] })), BASS) } };
}

/* "Cluster Waltz" by Nobody Real: no markers, no bass, one bar of notes that name no chord. */
export function cluster() {
  const tracks = [{ instrumentId: 24, instrument: 'Acoustic Guitar (nylon)', views: 5, name: 'Guitar', tuning: STD }];
  const m = [whole(C.C, { sig: [4, 4] }), whole([48, 49, 50, 55]), whole(C.G)];
  return { id: 99002, meta: { title: 'Cluster Waltz', artist: 'Nobody Real', revisionId: 7, image: 'img2', tracks, popularTrackGuitar: 0 }, data: { 0: track(m) } };
}

/* "Lantern Drift" by The Pretend Pines: 16 bars that imitate a real strummed tab (2026-12-17). Two chords a bar
   (Em Am | D G, a C in the chorus). The acoustic ends every half with an open-string strum (D G B E), so each half's
   pitch-class SET is a superset of its chord; the bass plays the root on each half's downbeat then a LOWER passing
   note, so the lowest note is not the root; bar 7 anticipates its Am an eighth early (held over the half); a second,
   clean guitar plays triads in the chorus and a single-note fill in bar 4. */
export function lantern() {
  const V = { Em: [40, 47, 52, 55, 59, 64], Am: [45, 52, 57, 60, 64], D: [50, 57, 62, 66], G: [43, 47, 50, 55, 59, 67], C: [48, 52, 55, 60, 64] };
  const OPEN = [50, 55, 59, 64], e8 = [1, 8];
  const halfStrum = c => [beat(e8, V[c]), beat(e8, V[c]), beat(e8, V[c]), beat(e8, OPEN)];
  const strum = (a, b, o) => bar([...halfStrum(a), ...halfStrum(b)], o);
  const plan = [['Em', 'Am'], ['D', 'G'], ['Em', 'Am'], ['D', 'G'], ['Em', 'Am'], ['D', 'G'], ['Em', 'Am'], ['D', 'G'],
    ['C', 'Am'], ['D', 'G'], ['C', 'Am'], ['D', 'G'], ['Em', 'Am'], ['D', 'G'], ['Em', 'Am'], ['D', 'G']];
  const marks = { 0: 'Intro', 4: 'Verse', 8: 'Chorus', 12: 'Outro' };
  const ac = plan.map(([a, b], i) => strum(a, b, { marker: marks[i], ...(i ? {} : { sig: [4, 4] }) }));
  /* Bar 7: the Am comes an eighth early and rings over the half. */
  ac[6] = bar([beat(e8, V.Em), beat(e8, V.Em), beat(e8, V.Em), beat([1, 4], V.Am), beat(e8, V.Am), beat(e8, V.Am), beat(e8, OPEN)]);
  const cl = plan.map(([a, b], i) => (i >= 8 && i < 12 ? bar([beat([1, 2], V[a].slice(-3)), beat([1, 2], V[b].slice(-3))]) : i === 3 ? riff([62, 64, 66, 67, 69, 71, 74, 76]) : rest()));
  const ROOT = { Em: 40, Am: 33, D: 38, G: 31, C: 36 }, LOWER = { Em: 33, Am: 28, D: 33, G: 30, C: 31 };
  const bh = c => [beat([1, 4], [ROOT[c]], { dots: 1, tuning: BASS }), beat(e8, [LOWER[c]], { tuning: BASS })];
  const bass = plan.map(([a, b]) => bar([...bh(a), ...bh(b)]));
  bass[6] = bar([beat([1, 4], [40], { tuning: BASS }), beat(e8, [33], { tuning: BASS }), beat([1, 4], [33], { tuning: BASS }), beat([1, 8], [28], { tuning: BASS }), beat([1, 4], [33], { tuning: BASS })]);
  const tracks = [
    { instrumentId: 25, instrument: 'Acoustic Guitar (steel)', views: 400, name: 'Strum', tuning: STD },
    { instrumentId: 27, instrument: 'Electric Guitar (clean)', views: 100, name: 'Clean', tuning: STD },
    { instrumentId: 34, instrument: 'Electric Bass (pick)', views: 90, name: 'Bass', tuning: BASS },
  ];
  return { id: 99003, meta: { title: 'Lantern Drift', artist: 'The Pretend Pines', revisionId: 12, image: 'img3', tracks, popularTrackGuitar: 0, popularTrackBass: 2 },
    data: { 0: track(ac), 1: track(cl), 2: track(bass, BASS) } };
}

/* A fetch that answers only what the page itself would fetch. */
export function fakeFetch(song, log = []) {
  return async (u) => {
    log.push(u);
    let body = null;
    if (u === '/api/meta/' + song.id) body = song.meta;
    const m = u.match(/^https:\/\/dqsljvtekg760\.cloudfront\.net\/(\d+)\/(\d+)\/([^/]+)\/(\d+)\.json$/);
    if (m && +m[1] === song.id && +m[2] === song.meta.revisionId && m[3] === song.meta.image) body = song.data[m[4]] || null;
    return { ok: !!body, status: body ? 200 : 404, json: async () => body };
  };
}
