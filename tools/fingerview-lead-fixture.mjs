/* tools/fingerview-lead-fixture.mjs — a MADE-UP lick for the Fretboard Animation's lead technique (WORK-ORDER-solos.md
   S3). It lives only here: never in class-activities.js. It carries every mark (a bend, a release, a held bend re-picked
   bent, vibrato, a slide up and down, hammer-ons and pull-offs) and a move from frets 14-17 down to frets 3-5, so the
   close camera pans. Put on a page as a copy of ca-93 (Maggot Brain: 6/4, 131 bpm) whose otherViews.lead is the lick,
   id FIXTURE_ID, opened with the card's Part switch on Lead (&gpart=lead).

   Used by tools/fingerview-proof.mjs (Node, section 12) and tools/fingerview-lead-shots.mjs (Chrome). */

const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const N = (s, f, beats, x = {}) => ({ string: s, fret: f, note: NAMES[(OPEN[s] + f) % 12], midi: OPEN[s] + f, beats, ...x });
const R = beats => ({ rest: true, beats });

export const FIXTURE_ID = 'ca-lead-fixture';

/* 7 bars of 6/4 (42 beats, about 19 s at Normal). Bars 1-4 high (frets 14-17), the move in bar 4, bars 5-7 low (3-5). */
export const LICK = [
  // 1: a full bend held two beats; the same bend re-picked bent, then let down; a hammer-on
  N('B', 15, 2, { bend: 1 }), N('B', 15, 2, { bend: 1, prebend: true, release: true }), N('G', 14, 1), N('G', 16, 1, { into: 'h' }),
  // 2: a pull-off, a slide up, a long vibrato
  N('G', 14, 1, { into: 'p' }), N('G', 16, 1, { into: 'slide' }), N('B', 17, 3, { vibrato: true }), N('B', 15, 1),
  // 3: a full bend, re-picked bent twice, the last let down; vibrato
  N('B', 17, 1.5, { bend: 1 }), N('B', 17, 1.5, { bend: 1, prebend: true }), N('B', 17, 1, { bend: 1, prebend: true, release: true }), N('G', 14, 2, { vibrato: true }),
  // 4: a pull-off, a half-step bend and release, then the move down
  N('G', 16, 1), N('G', 14, 1, { into: 'p' }), N('B', 15, 2, { bend: 0.5, release: true }), R(1), N('A', 5, 1),
  // 5: hammer-on and pull-off, a slide down and back up, vibrato
  N('A', 3, 0.5), N('A', 5, 0.5, { into: 'h' }), N('A', 3, 1, { into: 'p' }), N('D', 5, 1), N('D', 3, 1, { into: 'slide' }), N('D', 5, 1, { into: 'slide' }), N('D', 5, 1, { vibrato: true }),
  // 6: a bend on a low string (it pulls toward the high strings), re-picked bent and let down
  N('D', 5, 2, { bend: 1 }), N('D', 5, 1, { bend: 1, prebend: true, release: true }), N('G', 4, 1), N('A', 5, 1), N('A', 3, 1, { into: 'p' }),
  // 7: hammer-on, pull-off, a long vibrato
  N('E', 3, 1), N('E', 5, 1, { into: 'h' }), N('E', 3, 1, { into: 'p' }), N('A', 5, 3, { vibrato: true }),
];

export const LICK_SECTION = { label: 'Lick', label_es: 'Frase', caption: 'Made-up lick (test only)', caption_es: 'Frase inventada (solo prueba)', fromBar: 1, bars: 7,
  rows: [4, 4, 4, 5, 7, 5, 4], notes: LICK };

/* JS for a page (the vm of tools/sim-app-page.mjs, or Chrome): adds the fixture card to CLASS_ACTIVITIES (once). */
export const INSTALL_JS = `(() => {
  if ((window.CLASS_ACTIVITIES || []).some(x => x && x.id === ${JSON.stringify(FIXTURE_ID)})) return true;
  const base = CLASS_ACTIVITIES.find(x => x.id === 'ca-93');
  const a = JSON.parse(JSON.stringify(base));
  a.id = ${JSON.stringify(FIXTURE_ID)};
  a.title = 'Lead fixture (made up)'; a.title_es = 'Prueba de punteo (inventada)';
  a.card.otherViews = Object.assign({}, a.card.otherViews || {}, { lead: { caption: 'Lead · made-up lick', caption_es: 'Punteo · frase inventada',
    directions: 'Test only.', directions_es: 'Solo prueba.', sections: [${JSON.stringify(LICK_SECTION)}] } });
  CLASS_ACTIVITIES.push(a);
  return true;
})()`;
