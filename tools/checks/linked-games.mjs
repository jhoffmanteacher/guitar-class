/* tools/checks/linked-games.mjs — Open Chord Practice (the Fretboard Animator's chord drill) and Open Chord Check (Change Up) as one flow.
   Sections: 1gr.
   Part of tools/checks.mjs, which imports this and runs it in its main(). Shared helpers and the run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, decodeHtmlEntities } from './lib.mjs';
import { COACH_SANDBOX } from './coach-verdicts.mjs';

/* ════════════════════════════════════════════════════════════════════
   1gr. THE TWO OPEN-CHORD GAMES HOLD THE SAME CHORDS (Jonathan, 2026-12-30: "Link them, add a hide switch": "a button each way, the same
   chords in both, and a switch to hide the fretboard or chord charts"). RUN in 1ca's loaded scripts (COACH_SANDBOX), against the drill's own
   numbers (FV_DRILL, fingerview-game.js):
     - the nine chords are the same nine in the same order, every one of the 36 pairs is one loop, and the drill's three random sets are three
       Random 4 loops;
     - ccOpenAsked opens each of the 72 ordered pairs and the 3 sets on exactly those chords, one bar each, the charts hidden when the fretboard
       was, and is used up by that one opening;
     - the two lists pick any pair, swap when one takes the other's chord, and go blank on a longer loop;
     - the charts show by default; hidden, the count-in and the play screen draw none and name the first chord; the choice outlives the done
       screen and "Pick a different loop", and ends when the game is left;
     - the done screen's button opens the practice on the switch missed most, only below 85%, never on a change a Stop left unplayed, never in
       Power Chord Switch.
   The buttons themselves, clicked in a browser: tools/fvgame-e2e.mjs. */
export function checkLinkedGames() {
  head('1gr. Open Chord Practice and Open Chord Check: the same chords, a button each way, the charts switch (run)');
  let bad = 0;
  const fail = m => { err('1gr: ' + m); TALLY.problems++; bad++; };
  if (!COACH_SANDBOX) { fail("1ca's sandbox did not load, so the two games were NOT run"); return; }
  const { run } = COACH_SANDBOX;
  const json = code => JSON.parse(run(`JSON.stringify((() => { ${code} })())`));
  let D = null;
  try {
    const g = {}; g.window = g; vm.createContext(g);
    vm.runInContext(readFileSync(join(ROOT, 'fingerview-game.js'), 'utf8') + '\n;globalThis.__d = JSON.stringify(FV_DRILL);', g);
    D = JSON.parse(g.__d);
  } catch (e) { fail('fingerview-game.js could not be run: ' + e.message); return; }
  const n = { pairs: 0, opened: 0, sets: 0, picks: 0, screens: 0, done: 0 };
  const key = c => c.slice().sort().join(' ');
  run(`globalThis.__lg = { ss: JSON.stringify(sessionStorage._d), open: gamesOpenGame, loop: ccLoop, count: coachCountIn, lang: getLang() };
    gamesOpenGame = k => { __lg.opened = k; ccStop(); ccSetup(); }; ccLoop = () => {}; coachCountIn = () => {}; sessionStorage._d = {}; setLang('en'); ccStop();`);
  try {
    /* The same chords. */
    const own = json('return CC_OWN_CHORDS'), progs = json('return CC_PROGRESSIONS'), nine = json('return CC_RANDOM_POOL');
    if (own.join() !== D.chords.join()) fail(`the check's lists hold ${own.join(' ')}, the practice's pickers ${D.chords.join(' ')}: keep them the same nine in the same order`);
    D.chords.forEach((a, i) => D.chords.slice(i + 1).forEach(b => {
      const at = progs.map((p, k) => !p.random && p.chords.length === 2 && key(p.chords) === key([a, b]) ? k : -1).filter(k => k >= 0);
      if (at.length !== 1) fail(`${a} and ${b} are ${at.length} loops of the check, want exactly 1`); else n.pairs++;
    }));
    const firstOwn = progs.findIndex(p => p.own);
    if (firstOwn < 0 || progs.slice(firstOwn).some(p => !p.own)) fail('the pairs without a button must come after every loop that has one: a remembered pick (ccProg) is an index into CC_PROGRESSIONS');
    const sets = progs.filter(p => p.random).map(p => key(p.pool || nine));
    if (new Set(sets).size !== sets.length || sets.slice().sort().join('|') !== D.pools.map(key).sort().join('|')) fail(`the check's Random 4 sets (${sets.join(' / ')}) are not the practice's random sets (${D.pools.map(key).join(' / ')})`);
    /* Opened from the practice. */
    const opened = (pair, pool, hide) => json(`sessionStorage._d = { ccRate: '2', ccBpm: '75' }; __lg.opened = null; ccStop(); const r = ccOpenAsked(${JSON.stringify(pair)}, ${JSON.stringify(pool)}, ${hide});
      const def = cc && ccProgs()[cc.progIdx], round = cc && ccPickChords(def); return { r, game: __lg.opened, left: ccAsked, mode: cc && cc.mode, rate: cc && cc.rateIdx, bpm: cc && cc.bpm, hide: cc && cc.hideCharts, round, saved: sessionStorage._d.ccProg, idx: cc && cc.progIdx,
        shown: cc && ccOwnShown() }`);
    for (const a of D.chords) for (const b of D.chords) {
      if (a === b) continue;
      const hide = n.opened % 2 === 1, o = opened([a, b], null, hide);
      if (!o.r || o.game !== 'cc' || o.mode !== 'open' || o.left !== null || o.rate !== 0 || o.bpm !== 75 || o.hide !== hide || String(o.round) !== `${a},${b}` || String(o.shown) !== `${a},${b}` || o.saved !== String(o.idx))
        fail(`the practice on ${a} and ${b} (${hide ? 'fretboard hidden' : 'fretboard shown'}) opened the check as ${JSON.stringify(o)}`);
      else n.opened++;
    }
    for (const pool of D.pools) {
      const o = opened([D.first[0], D.first[1]], pool, false);
      if (!o.r || !Array.isArray(o.round) || new Set(o.round).size !== 4 || o.round.some(c => !pool.includes(c)) || o.hide) fail(`the practice's random set ${pool.join(' ')} opened the check as ${JSON.stringify(o)}`);
      else n.sets++;
    }
    const kept = json(`ccStop(); ccSetup(); ccSetCharts(null); ccOpenAsked(['Em', 'Am'], null, false); return cc.hideCharts`);
    if (kept !== true) fail('charts hidden in the check, then the practice and back: the check showed them again');
    const no = json(`ccStop(); __lg.opened = null; return { r: ccOpenAsked(['Em', 'B7'], null, false), game: __lg.opened, left: ccAsked }`);
    if (no.r !== false || no.game !== null || no.left !== null) fail(`a chord the check does not have still opened it: ${JSON.stringify(no)}`);
    if (new Set(D.pools.map(p => run(`ccBestKey(CC_PROGRESSIONS.find(q => q.random && (q.pool || CC_RANDOM_POOL).length === ${p.length}), 0)`))).size !== D.pools.length) fail('two Random 4 sets share one best-today key');
    /* The two lists. */
    const picks = json(`sessionStorage._d = {}; ccStop(); ccSetup(); const out = [], at = () => out.push(ccOwnShown().join() + ' ' + ccPickChords(ccProgs()[cc.progIdx]).join('-'));
      at(); ccPickOwn(0, 'Dm'); at(); ccPickOwn(1, 'C'); at(); ccPickOwn(0, 'C'); at(); ccPickProg(CC_PROGRESSIONS.findIndex(p => p.chords.length === 3)); at(); ccPickOwn(1, 'F'); at(); ccPickOwn(0, 'F'); at(); ccPickOwn(1, 'A'); at();
      ccPickOwn(1, 'nope'); at(); ccPickProg(1); at(); return out`);
    const wantPicks = ['Am,Em Am-Em', 'Dm,Em Dm-Em', 'Dm,C Dm-C', 'C,Dm C-Dm', ', A-D-E', ',F A-D-E', 'F, A-D-E', 'F,A F-A', 'F,A F-A', 'G,C G-C'];
    if (picks.join('|') !== wantPicks.join('|')) fail(`the two lists went ${picks.join(' | ')}\n      want ${wantPicks.join(' | ')}`); else n.picks = picks.length;
    /* The charts switch: each screen in both states and languages. */
    const body = `document.getElementById('cc-body').innerHTML`;
    for (const lang of ['en', 'es']) {
      const s = json(`setLang('${lang}'); sessionStorage._d = {}; ccStop(); ccSetup(); const out = {}, look = k => { const h = ${body}; out[k] = { charts: (h.match(/id="cc-dia-/g) || []).length, name: /id="cc-chord"/.test(h), sw: (h.match(/class="cc-show-sw" role="switch" aria-checked="(true|false)"/) || [])[1] || null }; };
        const play = k => { cc.phase = 'setup'; ccPrepare(false); ccBeginStage(); look(k + ' count-in'); cc.phase = 'play'; ccRenderPlay(); look(k + ' play'); };
        look('setup'); play('shown'); cc.phase = 'done'; ccRenderDone(); look('done'); ccSetCharts(null); play('hidden'); cc.phase = 'done'; ccRenderDone(); look('hidden done'); ccSetup(cc.mode); look('hidden setup');
        ccSetup('power'); look('power'); ccStop(); ccSetup(); look('reopened'); return out`);
      const want = { setup: [2, false, 'true'], 'shown count-in': [2, false, null], 'shown play': [2, true, null], done: [0, false, 'true'], 'hidden count-in': [0, true, null], 'hidden play': [0, true, null],
        'hidden done': [0, false, 'false'], 'hidden setup': [2, false, 'false'], power: [null, false, null], reopened: [2, false, 'true'] };
      for (const [k, [charts, name, sw]] of Object.entries(want)) {
        const g = s[k];
        if ((charts !== null && g.charts !== charts) || g.name !== name || g.sw !== sw) fail(`${lang}, ${k}: ${g.charts} charts, chord name ${g.name}, switch ${g.sw}; want ${charts}, ${name}, ${sw}`); else n.screens++;
      }
    }
    /* The done screen's button to the practice. */
    const button = (setup, results) => {
      const h = run(`(() => { setLang('en'); ${setup}; cc.phase = 'done'; cc.bpm = 60; cc.bpc = 4; cc.changes = ${JSON.stringify(results)}; cc.unreached = cc.changes.filter(c => c.neverReached).length; ccRenderDone(); return ${body}; })()`);
      const m = /<button type="button" class="tp-btn cc-practice" onclick="([^"]*)">([\s\S]*?)<\/button>/.exec(h);
      return m ? decodeHtmlEntities(m[1]) + ' ' + decodeHtmlEntities(m[2].replace(/<[^>]+>/g, '')).trim() : null;
    };
    const ch = (from, to, result, neverReached) => ({ from, to, result, ...(neverReached ? { neverReached } : {}) });
    const open = `ccSetup(); ccPickProg(CC_PROGRESSIONS.findIndex(p => p.chords.join() === 'Am,C,G'))`;
    const seven = r => [['Am', 'C'], ['C', 'G'], ['G', 'Am'], ['Am', 'C'], ['C', 'G'], ['G', 'Am'], ['Am', 'C']].map(([a, b], i) => ch(a, b, r[i]));
    const CG = 'fvnPractice("C", "G") Practice C → G with the fretboard';
    const cases = [
      ['5 of 7, C to G missed twice', open, seven(['ok', 'off', 'ok', 'ok', 'miss', 'ok', 'ok']), CG],
      ['2 of 7', open, seven(['off', 'off', 'ok', 'ok', 'off', 'miss', 'off']).map((c, i) => i === 0 || i === 6 ? { ...c, result: 'ok' } : c), CG],
      ['7 of 7', open, seven(Array(7).fill('ok')), null],
      ['6 of 7 (over 85%)', open, seven(['ok', 'off', 'ok', 'ok', 'ok', 'ok', 'ok']), null],
      ['stopped: the changes not reached are not the ones to practice', open, [ch('Am', 'C', 'ok'), ch('C', 'G', 'off'), ch('G', 'Am', 'ok'), ch('Am', 'C', 'ok'), ch('Am', 'C', 'miss', true), ch('Am', 'C', 'miss', true)], CG],
      ['stopped with every reached change right', open, [ch('Am', 'C', 'ok'), ch('C', 'G', 'ok'), ch('G', 'Am', 'miss', true), ch('Am', 'C', 'miss', true), ch('C', 'G', 'miss', true)], null],
      ['Power Chord Switch, 1 of 4', `ccSetup('power'); ccPickProg(1)`, [ch('F5', 'G5', 'ok'), ch('G5', 'F5', 'off'), ch('F5', 'G5', 'off'), ch('G5', 'F5', 'off')], null],
    ];
    for (const [what, setup, results, want] of cases) { const got = button(setup, results); if (got !== want) fail(`done screen, ${what}: the practice button is ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); else n.done++; }
  } catch (e) { fail(`could not run the two games (${e.message}): a function was renamed or now needs more of the page; NOT fully checked`); }
  finally { run(`gamesOpenGame = __lg.open; ccLoop = __lg.loop; coachCountIn = __lg.count; ccStop(); cc = null; ccAsked = null; setLang(__lg.lang); sessionStorage._d = JSON.parse(__lg.ss);`); }
  const PIN = { pairs: 36, opened: 72, sets: 3, picks: 10, screens: 20, done: 7 };
  if (!bad && JSON.stringify(n) !== JSON.stringify(PIN)) fail(`ran ${JSON.stringify(n)}, pinned ${JSON.stringify(PIN)}: a case was lost`);
  if (!bad) ok(`1gr: ${n.pairs} of 36 pairs and the ${n.sets} random sets are in both games; the check opened on ${n.opened} of 72 ordered pairs from the practice, the fretboard's switch carried over; ${n.picks} list picks; the charts switch on ${n.screens} screens (EN + ES); the practice button right on ${n.done} done screens`);
}
