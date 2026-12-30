/* tools/checks/coach-verdicts.mjs — the arcade's verdict lines, run in the real site scripts (1ca's sandbox), with
   the Power Chord Switch and Change Up runs.
   Sections: 1ca, 1ck, 1du, 1ew.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, MODULE_FILES, stripJsComments, jsFunctionBody } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   1ca. Coach and arcade verdict lines are true at 0, 1 and many
   (2026-10-26 audit, findings 20-22). A line the code CHOOSES can be false
   in a case nobody tried: "Everything was right." over a missed note, "The
   8 notes I heard all counted" over two wrong ones, "twice through" on a
   7-chord drill the 32-beat cap cuts to one pass, Note Runner's "Ladder
   complete" on the power-chord branch's last level, "1 rounds cleared",
   "1 correctas". So this RUNS coach.js (with app.js, as index.html loads
   them) in a vm and renders:
   - the Coach report over fixed takes, EN and ES: "Everything was right"
     only when every beat was right, "all counted" only when every timed
     hit was right, never "the other 1"; controls must still show both;
   - the chord card's description for 1-10 chords, EN and ES, against the
     beats the drill really has (the "then play X once more" list too);
   - Note Runner's done screen on every level (first clear and re-clear,
     EN and ES): "Ladder complete" only on the melody ladder's top level,
     "Next level" to the level the data says it opens, and an unlock line
     naming every level it opens;
   - ten arcade done screens at 0, 1 and many, EN and ES: right grammar
     ("1 cards", or "1 was" when 2 were) AND the real count in the line
     (rounds, right answers, cards, messy changes); the chord card names its
     first pass in order, and the unlock line names exactly what opened.
   It reads Note Runner's saved bests where coach.js does (games.nr.levels);
   with the wrong field every level but the first is locked and the Next
   button never draws (the first version of this check had that hole).
   Every total is pinned, so a renamed function cannot turn this into a
   check of nothing.
   ════════════════════════════════════════════════════════════════════ */
let COACH_SANDBOX = null;   // 1ca's loaded site scripts (checkCoachVerdicts), reused by checkCountIn
function checkCoachVerdicts() {
  head('1ca. Coach and arcade verdict lines are true at 0, 1 and many');
  const EXPECT = { reports: 20, descs: 20, nrLevels: 15, doneScreens: 88, pwLoops: 12, pwHints: 44, pwViews: 34, pwMemory: 6, pwGates: 3, pwBack: 16 };
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const bodies = {};
  const el = id => ({
    id, style: { setProperty(){}, removeProperty(){}, getPropertyValue(){ return ''; } }, dataset: {}, children: [], _h: '',
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    get innerHTML(){ return this._h; }, set innerHTML(v){ this._h = v; if (id) bodies[id] = v; },
    textContent: '', value: '', hidden: false, checked: false, isConnected: true,
    addEventListener(){}, removeEventListener(){}, appendChild(){}, removeChild(){}, remove(){},
    setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){}, hasAttribute(){ return false; },
    querySelector(){ return null; }, querySelectorAll(){ return []; }, closest(){ return null; },
    focus(){}, blur(){}, click(){}, scrollIntoView(){}, insertAdjacentHTML(){}, insertAdjacentElement(){},
    cloneNode(){ return el(''); }, contains(){ return false; },
    getBoundingClientRect(){ return { top:0, left:0, width:0, height:0, bottom:0, right:0 }; },
  });
  const els = {};
  const storage = () => ({ _d:{}, getItem(k){ return this._d[k] ?? null; }, setItem(k,v){ this._d[k]=String(v); },
                           removeItem(k){ delete this._d[k]; }, clear(){ this._d={}; } });
  const param = () => ({ value: 1, setValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){},
                         linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  const actx = {
    currentTime: 0, state: 'running', resume(){ return Promise.resolve(); }, destination: {}, sampleRate: 44100,
    createOscillator(){ return { connect(){}, start(){}, stop(){}, frequency: param() }; },
    createGain(){ return { connect(){}, disconnect(){}, context: actx, gain: param() }; },
    createBufferSource(){ return { connect(){}, playbackRate: param(), start(){}, stop(){} }; },
    createBuffer(){ return { getChannelData(){ return new Float32Array(16); } }; },
    createDynamicsCompressor(){ return { connect(){}, threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }; },
    close(){},
  };
  const ctx = {
    console: { log(){}, warn(){}, error(){}, info(){} },
    document: {
      documentElement: el(''), head: el(''), body: el(''),
      getElementById(id){ return els[id] || (els[id] = el(id)); },
      querySelector(){ return null; }, querySelectorAll(){ return []; },
      createElement(){ return el(''); }, createDocumentFragment(){ return el(''); },
      addEventListener(){}, removeEventListener(){},
      fonts: { ready: Promise.resolve() }, hidden: false, visibilityState: 'visible',
    },
    localStorage: storage(), sessionStorage: storage(),
    location: { hostname:'localhost', href:'http://localhost/', pathname:'/', search:'', hash:'', reload(){} },
    history: { scrollRestoration:'auto', replaceState(){}, pushState(){} },
    navigator: { userAgent:'node', platform:'node', language:'en', onLine:true },
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){},
    requestAnimationFrame: () => 0, cancelAnimationFrame(){},
    matchMedia: () => ({ matches:false, addEventListener(){}, addListener(){} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    fetch: () => Promise.reject(new Error('no network in 1ca')),
    CustomEvent: class { constructor(t, o){ this.type = t; Object.assign(this, o || {}); } },
    Image: class {}, Audio: class { play(){ return Promise.resolve(); } pause(){} },
    AudioContext: class { constructor(){ return actx; } },
    performance: { now: () => 0 },
    URLSearchParams, URL, TextEncoder, TextDecoder,
    addEventListener(){}, removeEventListener(){}, dispatchEvent(){}, scrollTo(){},
    innerWidth: 1366, innerHeight: 657, devicePixelRatio: 1,
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  const FILES = ['i18n.js', 'guitar-diagrams.js', 'class-activities.js', 'config-main.js',
    ...MODULE_FILES, 'app.js', 'fab-tools.js', 'tuner.js', 'coach.js'];
  try {
    vm.createContext(ctx);
    for (const f of FILES) vm.runInContext(siteText(f, ROOT), ctx, { filename: f });
  } catch (e) { flag(`1ca: could not load coach.js with the site's scripts (${e.message}) — verdict lines NOT checked`); return; }
  const run = code => vm.runInContext(code, ctx);
  COACH_SANDBOX = { run, els };   // checkCountIn (1ck, the count-in) runs the real coachCountIn in these same scripts after this check
  const text = id => (bodies[id] || '').replace(/<[^>]+>/g, ' ').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ');
  const rep = (n, s) => Array(n).fill(s);
  const right = s => s === 'ok' || s === 'oct';
  let songCounts = null;
  const counts = { reports: 0, descs: 0, nrLevels: 0, doneScreens: 0, pwLoops: 0, pwHints: 0, pwViews: 0, pwMemory: 0, pwGates: 0, pwLive: 0, pwBack: 0 };
  try {
    /* Coach report. [mode, slot states, timing offset ms, must show Great line, must show "all counted"] */
    const TAKES = [
      ['melody', [...rep(9, 'ok'), 'miss'], 0, false, false],
      ['melody', [...rep(7, 'ok'), ...rep(3, 'dim')], 0, false, false],
      ['chords', [...rep(9, 'ok'), ...rep(7, 'dim')], 0, false, false],
      ['melody', [...rep(12, 'ok'), 'miss'], 0, false, false],
      ['melody', [...rep(6, 'ok'), 'wrong', 'wrong'], 600, false, false],
      ['melody', [...rep(6, 'ok'), 'dim', 'dim'], 600, false, false],
      ['melody', rep(10, 'ok'), 0, true, false],
      ['chords', rep(16, 'ok'), 0, true, false],
      ['melody', rep(8, 'ok'), 600, false, true],
      ['melody', [...rep(14, 'ok'), 'miss', 'miss'], 0, false, false],
    ];
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const great = run(`t('coach.overall.great')`);
      const COUNTED = lang === 'es' ? /contaron todas/ : /all counted/;
      for (const [mode, states, devMs, wantGreat, wantCounted] of TAKES) {
        ctx.__fx = { mode, states, devMs };
        run(`coach = { mode: __fx.mode, bpm: 60, beatMs: 1000, events: [], streakKey: 'k', drillId: null, skillIds: [],
          timeouts: [], card: { isConnected: false },
          slots: __fx.states.map((st, i) => ({ label: 'A',
            chordName: __fx.mode === 'chords' ? (i < __fx.states.length / 2 ? 'C' : 'G') : undefined,
            isChange: __fx.mode === 'chords' && i === __fx.states.length / 2,
            state: st, hit: st === 'miss' ? null : { devMs: __fx.devMs, midi: 57, t: i * 1000 } })) };
          coachRenderReport(); coach = null;`);
        counts.reports++;
        const out = text('coach-body'), what = `${lang} ${mode} take [${states.join(',')}]`;
        const hasGreat = out.includes(great);
        if (hasGreat && !states.every(right)) flag(`1ca: ${what} says "${great}" with beats that were not heard right`);
        if (wantGreat && !hasGreat) flag(`1ca: ${what} — a perfect take no longer says "${great}" (control)`);
        const hasCounted = COUNTED.test(out);
        if (hasCounted && states.some(s => s !== 'miss' && !right(s))) flag(`1ca: ${what} says "${COUNTED.source}" over wrong or unclear notes`);
        if (wantCounted && !hasCounted) flag(`1ca: ${what} — an all-right late take no longer says "${COUNTED.source}" (control)`);
        if (/\b(other|otras) 1\b/.test(out)) flag(`1ca: ${what} reads "${out.match(/\b(other|otras) 1\b/)[0]}"`);
        const unheard = states.filter(s => !right(s)).length;
        if (unheard !== 1 && /\bother one\b|\bla otra con claridad\b/.test(out)) flag(`1ca: ${what} says "the other one" with ${unheard} unheard notes`);
      }
    }
    run(`setLang('en')`);

    /* Chord card description vs the beats the drill really has, EN and ES:
       "twice through" exactly when two passes fit, every named chord is in
       the drill, and a "then play X once more" list is exactly the chords
       after the first pass. */
    const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Cm', 'Dm', 'Em'];
    const TWICE = /twice through|dos vueltas/;
    const THEN = /(?:then play|y luego toca) (.+?) (?:once more|una vez más)/;
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      for (let k = 1; k <= NAMES.length; k++) {
        ctx.__btn = { dataset: { chords: JSON.stringify(NAMES.slice(0, k).map((n, i) => ({ n, m: [48 + i, 52 + i, 55 + i] }))) },
          closest(){ return null; }, parentElement: { insertAdjacentElement(){}, closest(){ return null; } } };
        run('coachOpen(__btn)');
        const desc = run('coach.desc'), beats = run('coach.slots.map(s => s.chordName)');
        run('coachClose()');
        counts.descs++;
        const what = `${lang} ${k}-chord Coach card ("${desc}")`;
        const listed = desc.split(' — ')[0].split(' → ');
        if (k > 1 && TWICE.test(desc) !== (beats.length >= 2 * 4 * k)) flag(`1ca: ${what} ${TWICE.test(desc) ? 'says' : 'lost'} "twice through" with ${beats.length} beats`);
        /* The names, in order, are the drill's first pass (8 chords at most). */
        const firstPass = [...new Set(beats.slice(0, 4 * k))].join(' → ');
        if (listed.join(' → ') !== firstPass) flag(`1ca: ${what} names ${listed.join(' → ')}, but the drill's first pass is ${firstPass}`);
        const after = [...new Set(beats.slice(4 * k))];
        const m = desc.match(THEN);
        const want = beats.length > 4 * k && beats.length < 8 * k ? after.join(' → ') : null;
        if ((m ? m[1] : null) !== want) flag(`1ca: ${what} — after the first pass the drill plays ${want || 'nothing'}`);
      }
    }
    run(`setLang('en')`);

    /* Note Runner: "Ladder complete" only on the melody ladder's top level. */
    const levels = run('NR_LEVELS.map(l => !!l.chords)');
    const top = levels.lastIndexOf(false);
    /* What each level opens, read off the data (`after`, else the level
       before). Every level is cleared, so every "Next level" button shows. */
    const opens = run('NR_LEVELS.map((_, i) => NR_LEVELS.map((l, j) => j).filter(j => (NR_LEVELS[j].after !== undefined ? NR_LEVELS[j].after : j - 1) === i))');
    run(`games.nr = { levels: {} }; NR_LEVELS.forEach((_, i) => { games.nr.levels[i] = 100; });`);
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const LADDER = new RegExp(run(`t('games.nr.passLadderDone')`).split(' — ')[0]);
      for (const prev of [0, 100]) {
        for (let i = 0; i < levels.length; i++) {
          run(`nr = { level: ${i}, adaptive: false, passed: true, prevBest: ${prev}, acc: 100, errs: [], playable: [], micSuspect: false, timeouts: [] };
            nrRenderDone(0, 0, 0, 0); nr = null;`);
          if (prev === 0 && lang === 'en') counts.nrLevels++;
          const html = bodies['nr-body'] || '', out = text('nr-body');
          const what = `${lang} Note Runner Level ${i + 1} (${prev ? 're-clear' : 'first clear'})`;
          if (LADDER.test(out) !== (i === top)) flag(`1ca: ${what} ${i === top ? 'lost' : 'says'} "${LADDER.source}"`);
          const next = html.match(/onclick="nrPick\((\d+)\)">[^<]*/g) || [];
          const nextTo = next.map(b => +b.match(/\d+/)[0]).filter(j => j !== i);
          const wantNext = opens[i].length ? opens[i][0] : null;
          if ((nextTo[0] ?? null) !== wantNext) flag(`1ca: ${what} Next goes to ${nextTo.length ? 'Level ' + (nextTo[0] + 1) : 'nothing'}, the data says ${wantNext == null ? 'nothing' : 'Level ' + (wantNext + 1)}`);
          if (prev === 0) {
            const status = (out.match(/[^.!]*\b(?:unlocked|desbloquead[oa]s?)\b[^.!]*!?/i) || [''])[0];
            /* The unlock line names exactly the levels this one opens. */
            const named = (status.match(/\d+/g) || []).map(Number).sort((a, b) => a - b).join(',');
            const opened = opens[i].map(j => j + 1).sort((a, b) => a - b).join(',');
            if (named !== opened) flag(`1ca: ${what} opens ${opened ? 'Level ' + opened : 'nothing'} but the unlock line ("${status.trim()}") names ${named || 'nothing'}`);
          }
        }
      }
    }
    run(`setLang('en')`);

    /* Arcade done screens at 0, 1 and many. */
    const BAD = /\b1 (rounds|rondas|were|llegaron|correctas|cards|tarjetas)\b|\b0 correcta\b/;
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      /* `want` = [regex with one number group, the real count]: the line must
         show that count, and every number the regex finds must be it. A
         reworded line that loses the count fails too (loud, not blind). */
      const shot = (code, id, what, wants = []) => {
        run(code); counts.doneScreens++;
        const out = text(id);
        if (BAD.test(out)) flag(`1ca: ${lang} ${what} reads "${out.match(BAD)[0]}"`);
        for (const [re, n] of wants) {
          const found = [...out.matchAll(re)].map(m => +(m[1] ?? m[2]));
          if (!found.length || found.some(x => x !== n)) flag(`1ca: ${lang} ${what} shows ${found.length ? found.join('/') : 'no count'} where the real count is ${n} ("${out.slice(0, 140)}")`);
        }
      };
      const ROUNDS = /\b(\d+) (?:rounds?|rondas?)\b/g;
      const RIGHT = /\b(\d+) right\b|\baciertos: (\d+)/g;
      const CARDS = /\b(\d+) (?:cards?|tarjetas?)\b/g;
      const MESSY = /\((\d+) (?:were|was|llegaron|llegó|sounded|sonaron|sonó)/g;   // Power Chord Switch's own lines since 2026-11-14 ("sounded messy": it does not grade timing)
      for (const k of [0, 1, 2, 5]) {
        shot(`ps = { phase: 'done', round: ${k}, prevBest: 0, timeouts: [] }; psRenderDone();`, 'ps-body', `Simon, ${k} rounds`, [[ROUNDS, k]]);
        shot(`psg = { phase: 'done', round: ${k}, prevBest: 0, heard: [], timeouts: [] }; psgRenderDone();`, 'psg-body', `Simon Guitar, ${k} rounds`, [[ROUNDS, k]]);
        for (const g of ['fz', 'pd', 'ntr', 'cb', 'cd']) for (const ans of [1, 5]) {
          if (k > ans) continue;
          shot(`${g} = { phase: 'done', answered: ${ans}, correct: ${k}, score: 0, prevBest: 0, levels: [], topLevel: 1, timeouts: [], noteTimeouts: [] }; ${g}RenderDone();`,
            `${g}-body`, `${g} ${ans} answered, ${k} right`, [[RIGHT, k], [CARDS, ans]]);
        }
        if (k <= 3) {
          shot(`cc = { phase: 'done', progIdx: 0, rateIdx: 0, bpm: 60, bpc: 4, chords: ['C', 'G'], timeouts: [],
            changes: Array.from({ length: 8 }, (_, i) => ({ from: 'C', to: 'G', result: i < ${k} ? 'off' : i < ${k} + 4 ? 'ok' : 'miss' })) }; ccRenderDone();`,
            'cc-body', `Change Up, ${k} messy`, k ? [[MESSY, k]] : []);
          /* 4 good changes of 8 keeps the verdict in the band that names the messy ones. */
          if (k >= 2 && /\(1 (was|llegó)\b/.test(text('cc-body'))) flag(`1ca: ${lang} Change Up with ${k} messy changes says "${text('cc-body').match(/\(1 (was|llegó)\b/)[0]}"`);
          /* The way back to the setup screen: Change Up has loops to pick, Power Chord Switch has chords (it has no loops of its own to
             pick since 2026-10-30), so each game's done screen says its own word and never the other's. */
          const WORD_LOOP = run(`t('games.cc.pickDifferentLoop')`), WORD_CHORDS = run(`t('games.pw.pickDifferent')`);
          if (!text('cc-body').includes(WORD_LOOP) || text('cc-body').includes(WORD_CHORDS)) flag(`1ca: ${lang} Change Up's done screen does not say "${WORD_LOOP}" (or says Power Chord Switch's "${WORD_CHORDS}")`);
          /* The same done screen for Power Chord Switch, and its way back ("Pick different chords",
             at the top since 2026-11-05: see "the way back to the chords" below) must send you back to Power Chord Switch. */
          shot(`cc = { phase: 'done', mode: 'power', progIdx: 0, rateIdx: 2, bpm: 60, bpc: 1, chords: ['F5', 'G5'], timeouts: [],
            changes: Array.from({ length: 8 }, (_, i) => ({ from: 'F5', to: 'G5', result: i < ${k} ? 'off' : i < ${k} + 4 ? 'ok' : 'miss' })) }; ccRenderDone();`,
            'cc-body', `Power Chord Switch, ${k} messy`, k ? [[MESSY, k]] : []);
          if (k >= 2 && /\(1 (sounded|sonó)\b/.test(text('cc-body'))) flag(`1ca: ${lang} Power Chord Switch with ${k} messy changes says "${text('cc-body').match(/\(1 (sounded|sonó)\b/)[0]}"`);
          if (/on time|a tiempo/.test(text('cc-body'))) flag(`1ca: ${lang} Power Chord Switch's done screen says "on time" (it grades the chord, not the timing, since 2026-11-14): ${text('cc-body').slice(0, 160)}`);
          if (!/ccSetup\(&quot;power&quot;\)/.test(bodies['cc-body'])) flag(`1ca: ${lang} Power Chord Switch's "Pick different chords" button no longer returns to Power Chord Switch`);
          if (!text('cc-body').includes(WORD_CHORDS) || text('cc-body').includes(WORD_LOOP)) flag(`1ca: ${lang} Power Chord Switch's done screen does not say "${WORD_CHORDS}" (or says Change Up's "${WORD_LOOP}") \u2014 it has no loops to pick`);
          if (WORD_CHORDS === WORD_LOOP || /loop|secuencia/i.test(WORD_CHORDS)) flag(`1ca: ${lang} games.pw.pickDifferent reads "${WORD_CHORDS}" \u2014 Power Chord Switch has chords to pick, not loops`);
        }
      }
    }
    run(`setLang('en')`);

    /* Power Chord Switch is Change Up's engine on the three-finger power
       chords (hub key 'power', ccSetup('power')). Four things must hold, and
       each is executed here, not read off the source:
       1. Every chord in every loop is the three-finger shape (fingers 1·3·4,
          root then +2 frets on the next two strings), and each loop does what
          its group's title says: "low E" loops stay on the low E string, "A
          string" loops on the A string, "jump" loops use both.
       2. The "next:" hint names the move the DIAGRAMS show (up/down, how many
          frets, or which string and fret) — worked out here from
          CHORD_DIAGRAMS, not from pwMoveHint — for every adjacent pair of
          every loop (the last chord wraps to the first), both languages, and
          1 fret never reads "1 frets".
       3. The two games never share state: Change Up lists none of the power
          loops and the other way round, each keeps its own remembered loop,
          and a best saves to games.pw (not games.cc) and is compared with
          its own game's best only.
       4. The play screen and every beat tick show that same hint. */
    const DIAG = JSON.parse(run('JSON.stringify(CHORD_DIAGRAMS)'));
    const LOOPS = JSON.parse(run('JSON.stringify(CC_POWER_PROGRESSIONS)'));
    const GROUP_IDS = JSON.parse(run('JSON.stringify(CC_POWER_GROUPS.map(g => g.id))'));
    const OPEN_LOOPS = run('CC_PROGRESSIONS.filter(p => !p.own).length');   // `own`: the pairs only the "Pick any two" lists reach (1gr)
    const played = n => (DIAG[n] ? DIAG[n].chord : []).filter(c => c[1] !== 'x');
    const rootOf = n => { const r = played(n)[0]; return r ? { string: r[0], fret: r[1] } : null; };
    const STR = { 6: ['low E', 'Mi grave'], 5: ['A', 'La'] };
    const hintFor = (a, b, lang) => {
      const x = rootOf(a), y = rootOf(b);
      if (!x || !y) return null;
      if (x.string !== y.string) return lang === 'en' ? `move to the ${STR[y.string][0]} string, fret ${y.fret}` : `pasa a la cuerda ${STR[y.string][1]}, traste ${y.fret}`;
      const d = y.fret - x.fret, n = Math.abs(d);
      if (!d) return '';
      return lang === 'en' ? `slide ${d > 0 ? 'up' : 'down'} ${n} ${n === 1 ? 'fret' : 'frets'}` : `${d > 0 ? 'sube' : 'baja'} ${n} ${n === 1 ? 'traste' : 'trastes'}`;
    };
    const GROUP_OK = {
      low: s => s.every(x => x === 6),
      a: s => s.every(x => x === 5),
      jump: s => s.includes(6) && s.includes(5),
      random: () => true,   // the computer's pick: its pool and every pair it can draw are proved below
    };
    const isShape = n => {
      const p = played(n);
      return p.length === 3 && p.map(c => c[2]).join(',') === '1,3,4' &&
        p[1][1] === p[0][1] + 2 && p[2][1] === p[0][1] + 2 && p[1][0] === p[0][0] - 1 && p[2][0] === p[0][0] - 2;
    };
    for (const lp of LOOPS) {
      /* A song is not a pair (2026-11-02): its walk is 22 or 12 chords with a shape of its own. Skipped here ON PURPOSE and
         proved by 1ck below (its card, its switches, its shortest walk, its hints); the other groups are checked as before. */
      if (lp.group === 'song') { counts.pwSongEntries = (counts.pwSongEntries || 0) + 1; continue; }
      counts.pwLoops++;
      const name = lp.chords.join(' – ');
      if (lp.chords.length !== 2) flag(`1ca: Power Chord Switch loop ${name} has ${lp.chords.length} chords — the game is two chords`);
      for (const n of new Set(lp.chords)) {
        if (!isShape(n)) flag(`1ca: Power Chord Switch loop ${name}: ${n} is not the three-finger power chord (fingers 1·3·4, root then +2 frets on the next two strings)`);
      }
      if (!!lp.random !== (lp.group === 'random')) flag(`1ca: Power Chord Switch loop ${name} is ${lp.random ? '' : 'not '}random but sits in group "${lp.group}"`);
      if (!GROUP_IDS.includes(lp.group)) flag(`1ca: Power Chord Switch loop ${name} is in group "${lp.group}", which has no title`);
      else if (!GROUP_OK[lp.group](lp.chords.map(n => (rootOf(n) || {}).string))) {
        flag(`1ca: Power Chord Switch loop ${name} is under "${lp.group}" but its roots are on strings ${lp.chords.map(n => (rootOf(n) || {}).string).join(',')}`);
      }
      if (lp.random) continue;   // placeholder chords: the draw itself is proved after this loop
      for (let i = 0; i < lp.chords.length; i++) {
        const a = lp.chords[i], b = lp.chords[(i + 1) % lp.chords.length];
        if (a === b) { flag(`1ca: Power Chord Switch loop ${name} holds ${a} across a change — nothing to grade`); continue; }
        for (const lang of ['en', 'es']) {
          run(`setLang(${JSON.stringify(lang)})`);
          const got = run(`pwMoveHint(${JSON.stringify(a)}, ${JSON.stringify(b)})`), want = hintFor(a, b, lang);
          counts.pwHints++;
          if (!want || got !== want) flag(`1ca: ${lang} ${a} → ${b} hint is "${got}", the diagrams say "${want}"`);
        }
      }
    }
    run(`setLang('en')`);

    /* The computer's pick: it is the FIRST choice (the game opens on it), and it
       draws ONE OF THE LISTED PAIRS in a random order (Jonathan, 2026-10-30; the
       old pool of six chords could draw four jumps the list does not teach). The
       draws are executed here: every one is a listed pair, none holds a chord
       twice, and over 3000 draws each of the 11 pairs comes up, in both orders.
       Every listed pair's hint is proved in the loop above. Change Up's Random 4
       is untouched and the two never share a best-score key. */
    if (!LOOPS[0] || !LOOPS[0].random) flag('1ca: Power Chord Switch does not open with "the computer picks" as its first choice');
    if (run('typeof CC_POWER_RANDOM_POOL') !== 'undefined') flag("1ca: CC_POWER_RANDOM_POOL is back \u2014 the computer must draw from the listed pairs, never from a pool of single chords (it could draw a pair the list does not teach)");
    const LISTED = LOOPS.filter(l => !l.random && l.group !== 'song').map(l => l.chords);
    const pairKey = d => [...d].sort().join('');
    const listedKeys = new Set(LISTED.map(pairKey));
    if (LISTED.length !== 11 || listedKeys.size !== 11) flag(`1ca: Power Chord Switch lists ${LISTED.length} pairs (${listedKeys.size} different), pinned at 11 \u2014 change the pin and the draw's maths on purpose`);
    const draws = JSON.parse(run(`ccSetup('power'); JSON.stringify(Array.from({ length: 3000 }, () => ccPickChords(CC_POWER_PROGRESSIONS[0])))`));
    counts.pwViews++;
    const seenPairs = new Set(), seenOrders = new Set();
    for (const d of draws) {
      if (d.length !== 2 || d[0] === d[1] || !listedKeys.has(pairKey(d))) { flag(`1ca: the computer drew ${JSON.stringify(d)} \u2014 it must be one of the ${LISTED.length} listed pairs, two different chords`); break; }
      seenPairs.add(pairKey(d)); seenOrders.add(d.join('>'));
    }
    counts.pwDraws = (counts.pwDraws || 0) + draws.length;
    if (seenPairs.size !== listedKeys.size || seenOrders.size !== listedKeys.size * 2) flag(`1ca: 3000 draws gave ${seenPairs.size} of ${listedKeys.size} pairs and ${seenOrders.size} of ${listedKeys.size * 2} orders \u2014 the computer's pick is not random over the listed pairs`);
    /* Again / -10 / +10 replay the pair just played (the done screen's advice names
       that pair's worst switch); only Start on the setup screen draws a new one.
       Change Up's Random 4 keeps drawing each start, and a fixed pair is its own. */
    const rc = JSON.parse(run(`(function(){
      ccSetup('power'); const rnd = CC_POWER_PROGRESSIONS[0]; cc.chords = ['G5', 'C5'];
      const kept = [], fresh = [];
      for (let i = 0; i < 80; i++){ kept.push(ccRoundChords(rnd, true).join('>')); fresh.push(ccRoundChords(rnd, false).join('>')); }
      const fixedDef = CC_POWER_PROGRESSIONS[3]; cc.chords = ['X5', 'Y5'];
      const fixed = ccRoundChords(fixedDef, true).join('>');
      ccSetup(); const four = CC_PROGRESSIONS.find(p => p.random); cc.chords = ['C', 'G', 'Am', 'F'];
      const open = []; for (let i = 0; i < 80; i++) open.push(ccRoundChords(four, true).join('>'));
      return JSON.stringify({ kept: [...new Set(kept)], fresh: [...new Set(fresh)].length, fixed, fixedWant: fixedDef.chords.join('>'), open: [...new Set(open)].length });
    })()`));
    if (JSON.stringify(rc.kept) !== '["G5>C5"]') flag(`1ca: Again in Power Chord Switch drew ${JSON.stringify(rc.kept)}, expected to replay the pair just played ["G5>C5"]`);
    if (rc.fresh < 2) flag('1ca: Start on the setup screen no longer draws a new pair each time in Power Chord Switch');
    if (rc.fixed !== rc.fixedWant) flag(`1ca: a fixed pair came back as ${rc.fixed}, expected its own ${rc.fixedWant}`);
    if (rc.open < 2) flag("1ca: Change Up's Random 4 stopped drawing new chords on Again \u2014 Change Up is unchanged");
    run(`ccSetup('power'); globalThis.__realStart = ccStart; globalThis.__arg = 'unset'; ccStart = a => { globalThis.__arg = a; }; cc.phase = 'done'; ccAgain(0); ccStart = __realStart;`);
    if (run('globalThis.__arg') !== true) flag(`1ca: ccAgain starts the next round with ccStart(${run('globalThis.__arg')}), expected ccStart(true) \u2014 Again would draw a new random pair`);
    run(`ccSetup('power')`);
    if (!/onclick="ccStart\(\)"/.test(bodies['cc-body'])) flag('1ca: the setup screen\'s Start must call ccStart() with no argument \u2014 only Start draws a new pair');
    const coachSrc = siteSource('coach.js', ROOT);
    const startBody = jsFunctionBody(coachSrc, 'ccStart');
    /* ccStart hands `again === true` to ccPrepare, which takes the round's chords from ccRoundChords (split out 2026-11-03 so 1ck can run it without a microphone). */
    const prepBody = jsFunctionBody(coachSrc, 'ccPrepare');
    if (startBody === null || prepBody === null || !/ccPrepare\(again === true\)/.test(stripJsComments(startBody)) || !/ccRoundChords\(progDef, again\)/.test(stripJsComments(prepBody))) flag('1ca: ccStart() must call ccPrepare(again === true), and ccPrepare must take its round\'s chords from ccRoundChords(progDef, again) \u2014 Again would draw a new pair, or Start would replay the old one');
    /* Change Up's Start sits in a bar that sticks to the bottom of the games
       screen (the real layout is measured in smoke.mjs at 1366x657): its 80px
       charts pushed the tempo row and Start down a 657px screen (Friday check
       R1-3, 2026-10-31). Power Chord Switch wraps Start in the same bar but is now
       laid out in two columns that fit 657px without scrolling (Jonathan,
       2026-10-31), so ITS bar is static — the sticky rule must stay unscoped
       (Change Up) and the power override must not make it sticky again. */
    const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
    if (!/#cc-body \.cc-startbar\{[^}]*position:sticky;[^}]*bottom:0;[^}]*background:var\(--bg\)/.test(css)) flag('1ca: styles.css lost #cc-body .cc-startbar{position:sticky;bottom:0;background:var(--bg)} \u2014 Change Up\'s Start would scroll off a 657px screen under the charts');
    const pwBar = css.match(/#cc-body\.cc-power \.cc-startbar\{([^}]*)\}/);
    if (!pwBar || !/position:static/.test(pwBar[1]) || /position:sticky/.test(pwBar[1])) flag('1ca: styles.css must give #cc-body.cc-power .cc-startbar{position:static} \u2014 Power Chord Switch fits 657px in two columns and does not need Start to stick');
    if (!/\.games-shell\{max-width:1240px;/.test(css)) flag('1ca: styles.css .games-shell is no longer max-width:1240px \u2014 the games stopped using the width of a 1366px screen');
    /* Games opens inside the normal shell: the list is in-column (Part C, 2026-12-20) and a running game fills the same
       column, header and rail beside it, no dialog (Jonathan, 2026-12-30). */
    const gamesHtml = readFileSync(join(ROOT, 'index.html'), 'utf8'), gamesHub = readFileSync(join(ROOT, 'coach-hub.js'), 'utf8');
    if (!/<div class="games-screen games-in-column" id="games-screen"[^>]*role="region"/.test(gamesHtml) || /games-main-btn/.test(gamesHtml)) flag('1ca: the Games screen must start as the in-column region (class games-in-column, role=region) with no "Main site" button \u2014 the header and rail stay on screen over the games list');
    if (!/\.games-screen\.games-in-column\{position:static;/.test(css) || !/\.games-in-column \.games-topbar-btns,\.games-in-column \.pm-strip-games\{display:none !important\}/.test(css)) flag('1ca: styles.css lost the in-column Games rules (.games-screen.games-in-column)');
    if (!/function gamesSyncTopbar\(inGame\)\{[\s\S]*?'games-playing', !!inGame\)[\s\S]*?'games-in-column', !inGame\)/.test(gamesHub)) flag('1ca: coach-hub.js gamesSyncTopbar() must toggle games-playing / games-in-column so a running game gets the whole column');
    { const sync = /function gamesSyncTopbar\(inGame\)\{[\s\S]*?\n\}\n/.exec(gamesHub);
      if (!sync || /aria-modal|dialog/.test(stripJsComments(sync[0]))) flag('1ca: coach-hub.js gamesSyncTopbar() must not make a running game a dialog: the header and the rail beside it stay usable'); }
    if (!/\.games-screen\.games-playing\{position:absolute;/.test(css) || !/\.app-layout \.main:has\(> \.games-playing:not\(\[hidden\]\)\),body\.main-layer \.app-layout \.main\{[^}]*position:relative;/.test(css)) flag('1ca: styles.css lost the running game inside the main column (.games-screen.games-playing) \u2014 it would cover the header and the rail again');
    if (!/<div class="games-now" id="games-now">/.test(gamesHtml)) flag('1ca: index.html lost #games-now, the running game\'s name beside "All games"');
    /* The list sits beside the rail (2026-12-21 reviews): Escape aimed at a rail tool popup must not also leave it, but Escape
       anywhere else on the list (after "All games", a tap on the rail's Games button, a click in the header) must go back.
       The real listener is RUN here on a made-up page (a mutation that always or never leaves is red either way); the rail's
       own Games button keeps the page like Songs, it is navigation (no aria-expanded / aria-controls), and a hidden screen
       drops its dialog claim. */
    const gamesAudio = readFileSync(join(ROOT, 'app/audio-ui.js'), 'utf8'), gamesBoot = readFileSync(join(ROOT, 'app/boot.js'), 'utf8'), gamesShell = readFileSync(join(ROOT, 'app/shell.js'), 'utf8');
    const escL = /document\.addEventListener\('keydown',e=>\{\n  if\(e\.key!=='Escape'\) return;\n  const vo=[\s\S]*?\n\}\);/.exec(gamesAudio);
    if (!escL) flag("1ca: app/audio-ui.js's Escape listener (the one that closes the video overlay and the Games list) was not found: renamed? this check went blind");
    else {
      const el = (cls, attrs, parent) => ({ cls, attrs: attrs || {}, parent: parent || null, closest(sel) {
        const parts = sel.split(',').map(x => x.trim());
        for (let n = this; n; n = n.parent) for (const p of parts) {
          if (p[0] === '.' && n.cls.includes(p.slice(1))) return n;
          const m = /^\[([\w-]+)\$="([^"]*)"\]$/.exec(p);
          if (m && String(n.attrs[m[1]] || '').endsWith(m[2])) return n;
        }
        return null; } });
      /* The opener sits OUTSIDE .rail-tools, like the card bar's (app/activities-2.js aria-controls="<tool>-popup"), so only the aria-controls term can spare it. */
      const rail = el(['rail-tools']), popup = el(['tool-popup'], {}, rail), inPopup = el([], {}, popup), opener = el(['fab'], { 'aria-controls': 'metro-popup' });
      const gamesBtn = el(['rail-btn'], { id: 'games-btn' }), body = el([]), screenKid = el([]);
      let closed = 0, playing = false, hidden = false, popOpen = false, winOpen = false, active = body;
      const gsEl = { hasAttribute: () => hidden, classList: { contains: c => playing && c === 'games-playing' }, contains: x => x === screenKid };
      const ectx = vm.createContext({ document: { getElementById: id => id === 'games-screen' ? gsEl : null, querySelector: q => (popOpen && q === '.tool-popup.open') || (winOpen && ['#fv-root', '.daily5-overlay', '.lq-invite'].every(x => q.split(', ').includes(x))) ? popup : null, get activeElement() { return active; }, body: { classList: { contains: () => false } }, addEventListener: (t, f) => { ectx.__f = f; } },
        closeGamesScreen: () => { closed++; }, closeRail: () => {}, clearPanel: () => {} });
      vm.runInContext(escL[0], ectx);
      const press = (focus, o = {}) => { active = focus; playing = !!o.playing; hidden = !!o.hidden; popOpen = !!o.popOpen; winOpen = !!o.winOpen; closed = 0; ectx.__f({ key: 'Escape', target: o.target }); return closed; };
      const got = { popup: press(inPopup), opener: press(opener), body: press(body), gamesBtn: press(gamesBtn), screen: press(screenKid), playingInPopup: press(inPopup, { playing: true }), hiddenScreen: press(body, { hidden: true }), bodyPopupOpen: press(body, { popOpen: true }), listPopupOpen: press(screenKid, { popOpen: true }), playingPopupOpen: press(body, { playing: true, popOpen: true }), windowOver: press(body, { winOpen: true }), windowOverGame: press(body, { playing: true, winOpen: true }), windowJustGone: press(body, { target: el([], {}, el(['daily5-overlay'])) }) };
      const want = { popup: 0, opener: 0, body: 1, gamesBtn: 1, screen: 1, playingInPopup: 0, hiddenScreen: 0, bodyPopupOpen: 0, listPopupOpen: 0, playingPopupOpen: 0, windowOver: 0, windowOverGame: 0, windowJustGone: 0 };
      if (!/if\(full === lastRoutedHash\) return;\n  lastRoutedHash = full;[\s\S]{0,500}?\n  if\(typeof fvClose === 'function'\) fvClose\(\);/.test(gamesShell)) flag('1ca: routeExploreHash() (app/shell.js) must close the Fretboard Animator on a change of address, or a live game opens behind it');
      if (JSON.stringify(got) !== JSON.stringify(want)) flag(`1ca: Escape on the Games list closes it (1) or not (0): ${JSON.stringify(got)}, want ${JSON.stringify(want)} (inside a tool popup, on its opener, or with a popup open and focus on the page the popup alone closes; after All games, on the rail's Games button or on the list it goes back; a running game the same; the Fretboard Animator, a pop-up or a live invite over it takes the key)`);
    }
    const togGames = /function toggleGames\(\)\{[\s\S]*?\n\}/.exec(gamesBoot);
    if (!togGames) flag('1ca: app/boot.js toggleGames() not found');
    else {
      const calls = [];
      let hid = false, game = false;
      const tctx = vm.createContext({ gamesShow: v => calls.push('show:' + v), document: { getElementById: () => ({ hasAttribute: () => hid, classList: { contains: c => game && c === 'games-playing' } }) }, goExploreHash: h => calls.push('go:' + h), scrollPaneTop: a => calls.push('top:' + a), closeGamesScreen: () => calls.push('close'), exitExploreHash: () => calls.push('exit'), history: { back: () => calls.push('back'), go: () => calls.push('back') } });
      vm.runInContext(togGames[0], tctx);
      hid = false; vm.runInContext('toggleGames()', tctx); const open = calls.splice(0).join();
      game = true; vm.runInContext('toggleGames()', tctx); const inGame = calls.splice(0).join(); game = false;
      if (inGame !== 'show:hub') flag(`1ca: app/boot.js toggleGames() with a game on screen must go back to the list (got "${inGame}", want "show:hub")`);
      hid = true; vm.runInContext('toggleGames()', tctx); const shut = calls.splice(0).join();
      if (open !== 'top:true' || shut !== 'go:games') flag(`1ca: app/boot.js toggleGames() with the list open must only scroll it to the top (got "${open}", want "top:true"), and with it shut open it through the hash router (got "${shut}", want "go:games") (like toggleSongsHub; it must not close, go back or leave the page)`);
    }
    const exploreNav = /function syncExploreNav\(\)\{[\s\S]*?\n\}\n/.exec(gamesShell);
    if (!exploreNav || /aria-expanded|aria-controls/.test(stripJsComments(exploreNav[0]))) flag('1ca: app/shell.js syncExploreNav() must not set aria-expanded / aria-controls on the rail buttons — Games is in-column navigation like Songs');
    const gamesBtn = /<button[^>]*id="games-btn"[^>]*>/.exec(gamesHtml);
    if (!gamesBtn || /aria-expanded|aria-controls/.test(gamesBtn[0])) flag('1ca: index.html #games-btn must carry no aria-expanded / aria-controls — Games is in-column navigation like Songs');
    const gamesClose = /function gamesClosePanel\(\)\{[\s\S]*?\n\}\n/.exec(gamesHub);
    if (!gamesClose || !/gamesSyncTopbar\(false\)/.test(stripJsComments(gamesClose[0]))) flag('1ca: coach-hub.js gamesClosePanel() must call gamesSyncTopbar(false) (as code, not in a comment) so a closed screen does not keep the running-game look after Back from a running game');
    if (!/#cb-body \.cb-cols,#fz-body \.cb-cols\{display:grid;grid-template-columns:/.test(css)) flag('1ca: styles.css lost the two-column play screen of Chord Blitz and Fret Zap (.cb-cols)');
    if (!/\.lq-screen \.games-shell\{max-width:760px;/.test(css)) flag('1ca: styles.css lost .lq-screen .games-shell{max-width:760px} \u2014 the live quiz would widen with the games');
    if (!/#cc-body\.cc-open-setup \.cc-cols\{display:grid;grid-template-columns:/.test(css) || !/#cc-body\.cc-open-setup \.cc-up-groups\{display:grid;grid-template-columns:repeat\(3,/.test(css)) flag("1ca: styles.css lost Change Up's wide setup (.cc-open-setup .cc-up-groups / .cc-cols)");
    if (!/#cc-body\.cc-power \.cc-cols\{display:grid;grid-template-columns:/.test(css) || !/#cc-body\.cc-power \.cc-groups\{display:grid;grid-template-columns:repeat\(5,/.test(css) || !/#cc-body\.cc-power \.cc-groups\.cc-groups-songs\{display:block\}/.test(css)) flag('1ca: styles.css lost Power Chord Switch\'s two-column layout (.cc-cols), its five choice columns (.cc-groups: four pair groups and Songs) or the block layout of the songs view (.cc-groups-songs)');
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      run(`ccSetup('power')`);
      if (!/<div class="cc-startbar"><button type="button" class="coach-start" onclick="ccStart\(\)">/.test(bodies['cc-body'])) flag(`1ca: ${lang} Power Chord Switch's Start is not inside .cc-startbar`);
      run(`ccSetup()`);
      if (!/<div class="cc-startbar"><button type="button" class="coach-start" onclick="ccStart\(\)">/.test(bodies['cc-body'])) flag(`1ca: ${lang} Change Up's Start is not inside the sticky .cc-startbar`);
    }
    run(`setLang('en')`);
    const four = JSON.parse(run(`ccSetup(); JSON.stringify(ccPickChords(CC_PROGRESSIONS.find(p => p.random)))`));
    if (four.length !== 4 || new Set(four).size !== 4) flag(`1ca: Change Up's Random 4 drew ${JSON.stringify(four)}`);
    if (JSON.stringify(JSON.parse(run(`JSON.stringify(ccPickChords({ chords: ['F5', 'G5'] }))`))) !== '["F5","G5"]') flag('1ca: ccPickChords changed a fixed pair');
    if (run(`ccBestKey(CC_PROGRESSIONS.find(p => p.random), 2) === ccBestKey(CC_POWER_PROGRESSIONS[0], 2)`)) flag("1ca: Change Up's Random 4 and Power Chord Switch's random pair share a best-score key");

    /* 3. Two games, one engine, no shared state. */
    const pillCount = html => (html.match(/onclick="ccPickProg\(/g) || []).length;
    const POWER_NAME = /\b[A-G][#b]?5\b/;
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      run(`ccSetup('power')`); counts.pwViews++;
      const pw = bodies['cc-body'], pwText = text('cc-body');
      if (run('cc.mode') !== 'power') flag(`1ca: ${lang} ccSetup('power') left mode "${run('cc.mode')}"`);
      /* The pairs view lists the computer's pick and the pairs; the songs are reached by one button per song (ccPickSong) and listed in the songs view (2026-11-03). */
      const NON_SONG = LOOPS.filter(l => l.group !== 'song').length, SONG_N = LOOPS.length - NON_SONG;
      if (pillCount(pw) !== NON_SONG) flag(`1ca: ${lang} Power Chord Switch lists ${pillCount(pw)} loops on its pairs view, the data has ${NON_SONG}`);
      if ((pw.match(/onclick="ccPickSong\(/g) || []).length !== 2) flag(`1ca: ${lang} Power Chord Switch's pairs view has ${(pw.match(/onclick="ccPickSong\(/g) || []).length} song buttons, expected 2`);
      run(`ccPickProg(3); ccPickProg(${LOOPS.findIndex(l => l.group === 'song')})`);
      const songsView = bodies['cc-body'];
      /* pillCount counts the ccPickProg buttons: the 16 song switches. The way back (ccPickView) is not one of them: since 2026-11-05 it is the
         .cc-back-btn at the top of the left column, not a pill in the list (checked in full under "the way back to the chords" below). */
      if (pillCount(songsView) !== SONG_N || !/onclick="ccPickView\('pairs'\)"/.test(songsView)) flag(`1ca: ${lang} Power Chord Switch's songs view lists ${pillCount(songsView)} switches (the data has ${SONG_N}) or has no way back to the pairs`);
      run(`ccPickView('pairs')`);
      if (run('cc.progIdx') !== 3) flag(`1ca: ${lang} the songs view's back button left progIdx ${run('cc.progIdx')}, not the last pair (3)`);
      run(`ccPickProg(0)`);
      if ((pw.match(/cc-group-title/g) || []).length !== GROUP_IDS.length + 2) flag(`1ca: ${lang} Power Chord Switch shows ${(pw.match(/cc-group-title/g) || []).length} group titles, expected ${GROUP_IDS.length} loop groups + the speed row + the tempo row`);
      /* "How fast the chord switches" and the tempo buttons are the first things on
         the screen, above every loop (the big charts push anything lower off a
         657px screen), and a fresh game opens on every beat with the computer's
         pick chosen. Change Up keeps its tempo below the loops. */
      /* Every beat is the first (leftmost) speed button in Power Chord Switch, Every
         bar the first in Change Up: display order only, the index still names the
         CC_RATES entry that the remembered pick and best-score keys use. */
      const pwFirstRate = (pw.match(/ccPickRate\((\d+)\)/) || [])[1];
      if (Number(pwFirstRate) !== run('CC_BEAT_IDX')) flag(`1ca: ${lang} Power Chord Switch's first speed button is rate ${pwFirstRate}, expected Every beat (${run('CC_BEAT_IDX')}) on the far left`);
      run(`ccSetup()`);
      const cuFirstRate = (bodies['cc-body'].match(/ccPickRate\((\d+)\)/) || [])[1];
      if (Number(cuFirstRate) !== 0) flag(`1ca: ${lang} Change Up's first speed button is rate ${cuFirstRate}, expected Every bar (0) on the far left`);
      run(`ccSetup('power')`);
      const firstRate = pw.indexOf('ccPickRate('), firstProg = pw.indexOf('ccPickProg('), firstBpm = pw.indexOf('ccNudgeBpm(');
      if (firstRate < 0 || firstRate > firstProg) flag(`1ca: ${lang} Power Chord Switch's speed row is not above its chord choices`);
      if (firstBpm < 0 || firstBpm > firstProg || firstBpm < firstRate) flag(`1ca: ${lang} Power Chord Switch's tempo buttons are not between the speed row and the chord choices`);
      if (run('CC_RATES[cc.rateIdx].id') !== 'beat') flag(`1ca: ${lang} Power Chord Switch opens on speed "${run('CC_RATES[cc.rateIdx].id')}" — it must open on every beat`);
      if (run('cc.progIdx') !== 0 || !pw.includes('class="ts-btn active" onclick="ccPickProg(0)"')) flag(`1ca: ${lang} Power Chord Switch does not open with the computer's pick selected`);
      /* The columns run: the computer's pick, the songs, then the specific chord pairs (Jonathan, 2026-11-05). Checked on the DATA and on the drawn
         screen: each group's title must appear in that order in the text of the setup. */
      const WANT_ORDER = ['random', 'song', 'low', 'a', 'jump'];
      if (GROUP_IDS.join() !== WANT_ORDER.join()) flag(`1ca: Power Chord Switch's choice columns are ${GROUP_IDS.join(', ')}, want ${WANT_ORDER.join(', ')} (the computer's pick, songs, then the specific pairs)`);
      const titleAt = WANT_ORDER.map(g => pwText.indexOf(String(run(`t(CC_POWER_GROUPS.find(g => g.id === ${JSON.stringify(g)}).titleKey)`)).replace(/\s+/g, ' ')));
      if (titleAt.some(i => i < 0) || titleAt.some((i, k) => k && i <= titleAt[k - 1])) flag(`1ca: ${lang} Power Chord Switch draws its choice columns out of order (title positions ${titleAt.join(', ')} for ${WANT_ORDER.join(', ')})`);
      counts.pwViews++;
      for (const g of GROUP_IDS) {
        const title = run(`t(CC_POWER_GROUPS.find(g => g.id === ${JSON.stringify(g)}).titleKey)`);
        /* text() turns every whitespace character (a no-break space too) into a plain space, so compare the title through the same step. */
        if (!pwText.includes(String(title).replace(/\s+/g, ' '))) flag(`1ca: ${lang} Power Chord Switch lost its "${title}" group`);
        /* "low E" / "Mi grave" must not break across two lines in the narrow pair columns (2026-11-01): tools/smoke.mjs measures it in a browser; this is the source pin. */
        if (g === 'low' && !/(low|Mi)\u00a0(E|grave)/.test(title)) flag(`1ca: ${lang} Power Chord Switch's "${title}" group title joins "low E" / "Mi grave" with an ordinary space — use a no-break space (\\u00a0) so the title cannot break between the two words`);
      }
      if (lang === 'es' && /power/i.test(pwText)) flag(`1ca: Spanish Power Chord Switch setup says "${pwText.match(/\S*power\S*/i)[0]}" — the glossary word is "acorde de potencia"`);
      /* Which strings NOT to strum (2026-11-25, COACH-A-1 and review R1-4): the ones marked X. True for the three-finger
         shapes and the open-root ones (E5, A5 open), which "the three strings with dots" got wrong. */
      if (!/strings marked X|cuerdas marcadas con X/.test(pwText)) flag(`1ca: ${lang} Power Chord Switch setup no longer says not to strum the strings marked X`);
      run(`ccSetup()`);
      const open = bodies['cc-body'];
      if (run('cc.mode') !== 'open') flag(`1ca: ccSetup() with no argument left mode "${run('cc.mode')}" — Change Up must stay the default`);
      if (pillCount(open) !== OPEN_LOOPS) flag(`1ca: ${lang} Change Up lists ${pillCount(open)} loops, the data has ${OPEN_LOOPS}`);
      /* A class song's loop names the song under its chords (songKey: Stand By Me's G – Em – C – D, 2026-12-07): on its own pill, once. */
      for (const k of JSON.parse(run(`JSON.stringify(CC_PROGRESSIONS.map((p, i) => p.songKey ? [i, t(p.songKey)] : null).filter(Boolean))`))) {
        const pill = (open.match(new RegExp(`onclick="ccPickProg\\(${k[0]}\\)">[^<]*<span class="cc-rate-sub">([^<]*)</span></button>`)) || [])[1];
        if (pill !== k[1] || open.split(k[1]).length !== 2) flag(`1ca: ${lang} Change Up's loop ${k[0]} does not name its song "${k[1]}" on its own pill, once (found ${JSON.stringify(pill)})`);
      }
      if ((open.match(/ccPickRate[(]/g) || []).length !== 3) flag(`1ca: ${lang} Change Up lists ${(open.match(/ccPickRate[(]/g) || []).length} speeds, expected its three`);
      if (open.indexOf('ccPickRate(') < open.lastIndexOf('ccPickProg(')) flag(`1ca: ${lang} Change Up's speed row moved above its loops — only Power Chord Switch puts the speed first`);
      if (open.indexOf('ccNudgeBpm(') < open.lastIndexOf('ccPickRate(')) flag(`1ca: ${lang} Change Up's tempo buttons moved above its speed row — only Power Chord Switch puts the tempo first`);
      if (POWER_NAME.test(text('cc-body'))) flag(`1ca: ${lang} Change Up shows a power chord ("${text('cc-body').match(POWER_NAME)[0]}")`);
    }
    run(`setLang('en')`);
    /* The way back to the chords (Jonathan, 2026-11-05: "consistent and at the top and more obvious"). Rendered in EN and ES on the songs
       view (three switches: the first, the fifth, with the open A5, and the last) and on a pair's and a song switch's done screen. Each must
       draw exactly ONE way back, and it must be the first interactive element of its screen (the songs view: of its left column,
       .cc-col-set; the done screen: of the whole report, above the verdict), a <button> whose class is exactly "cc-back-btn" and whose text
       is exactly "◀ " + games.pw.pickDifferent, so all five read and look the same. Its onclick is RUN: on the songs view it goes back to the
       last pair picked, on the done screen to Power Chord Switch's setup. The pairs view, Change Up's setup and Change Up's done screen
       have none (Change Up keeps its "Pick a different loop" at the bottom, after the verdict). tools/smoke.mjs measures it at 1366x657. */
    {
      const SONG_IDX = LOOPS.map((l, i) => l.song ? i : -1).filter(i => i >= 0);
      const decode = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      /* The first interactive element at or after `from`: its tag, class, onclick (un-escaped, as the browser runs it) and text. */
      const firstCtl = (html, from) => {
        const m = html.slice(from).match(/<(button|input|select|textarea|a)\b[^>]*>/);
        if (!m) return null;
        const start = from + m.index, open = m[0], tag = m[1];
        const inner = tag === 'input' ? '' : html.slice(start + open.length, html.indexOf(`</${tag}>`, start));
        return { tag, start, cls: (open.match(/\bclass="([^"]*)"/) || [])[1] || '', onclick: decode((open.match(/\bonclick="([^"]*)"/) || [])[1] || ''), text: decode(inner.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() };
      };
      const backCount = html => (html.match(/\bcc-back-btn\b/g) || []).length;
      const oldPill = html => /class="[^"]*\bcc-back\b(?!-)/.test(html);
      const drawn = [];
      /* The picks below are remembered (sessionStorage); put them back afterwards so the memory checks that follow start where they did. */
      run(`globalThis.__pwBackSS = JSON.stringify(sessionStorage._d)`);
      const isBack = (lang, what, html, b) => {
        const want = '\u25C0 ' + run(`t('games.pw.pickDifferent')`);
        if (!b || b.tag !== 'button' || b.cls !== 'cc-back-btn' || b.text !== want) flag(`1ca: ${lang} Power Chord Switch's ${what}: the first control is ${b ? `<${b.tag} class="${b.cls}"> "${b.text}"` : 'missing'}, expected <button class="cc-back-btn"> "${want}"`);
        if (backCount(html) !== 1) flag(`1ca: ${lang} Power Chord Switch's ${what} draws ${backCount(html)} .cc-back-btn, expected exactly 1`);
        if (oldPill(html) || /ccPickView\(/.test(html.replace(/<button type="button" class="cc-back-btn"[^>]*>/, ''))) flag(`1ca: ${lang} Power Chord Switch's ${what} still has a second way back (the old "Chord pairs" pill or another ccPickView button)`);
        if (b) drawn.push(`${b.tag}.${b.cls}|${b.text}|${lang}`);
        counts.pwBack++;
      };
      for (const lang of ['en', 'es']) {
        run(`setLang(${JSON.stringify(lang)})`);
        run(`ccSetup('power'); ccPickProg(3)`);
        if (backCount(bodies['cc-body']) || oldPill(bodies['cc-body']) || /ccPickView\(/.test(bodies['cc-body'])) flag(`1ca: ${lang} Power Chord Switch's pairs view has a way back to the pairs`);
        counts.pwBack++;
        for (const k of [0, 4, SONG_IDX.length - 1]) {
          run(`ccPickProg(3); ccPickProg(${SONG_IDX[k]})`);
          const html = bodies['cc-body'], col = html.indexOf('<div class="cc-col-set">'), b = col < 0 ? null : firstCtl(html, col);
          isBack(lang, `songs view (switch ${k + 1})`, html, b);
          if (b) {
            run(b.onclick);
            if (run('cc.progIdx') !== 3 || run('cc.mode') !== 'power') flag(`1ca: ${lang} the songs view's way back ran "${b.onclick}" and left choice ${run('cc.progIdx')} in mode ${run('cc.mode')}, expected the last pair (3) in Power Chord Switch`);
          }
        }
        const ladderLog = `[30, 35, 40].map(bpm => ({ bpm, changes: Array.from({ length: 8 }, (_, i) => ({ from: 'B5', to: 'A5o', result: i % 4 ? 'miss' : 'ok' })) }))`;
        for (const [what, pick, extra] of [['done screen (a pair)', 1, `cc.ladder = false;`], ['done screen (a song switch)', SONG_IDX[4], `cc.ladder = true; cc.stageLog = ${ladderLog};`]]) {
          run(`ccSetup('power'); ccPickProg(${pick}); cc.phase = 'done'; cc.nextBpm = null; cc.bpm = 30; cc.bpc = 1; ${extra}
            cc.changes = cc.ladder ? cc.stageLog.reduce((a, s) => a.concat(s.changes), []) : Array.from({ length: 8 }, (_, i) => ({ from: 'F5', to: 'G5', result: i % 4 ? 'miss' : 'ok' })); ccRenderDone();`);
          const html = bodies['cc-body'], b = firstCtl(html, 0), verdictAt = html.indexOf('class="coach-overall"');
          isBack(lang, what, html, b);
          if (b && (verdictAt < 0 || b.start > verdictAt)) flag(`1ca: ${lang} Power Chord Switch's ${what}: the way back is not above the verdict`);
          if (/cc-change-loop/.test(html)) flag(`1ca: ${lang} Power Chord Switch's ${what} still draws the bottom .cc-change-loop button`);
          if (b) {
            run(`ccPickProg(${SONG_IDX[0]}); cc.phase = 'done';`);
            run(b.onclick);
            if (run('cc.phase') !== 'setup' || run('cc.mode') !== 'power') flag(`1ca: ${lang} Power Chord Switch's ${what}: the way back ran "${b.onclick}" and left phase ${run('cc.phase')}, mode ${run('cc.mode')}, expected Power Chord Switch's setup`);
          }
        }
        run(`ccSetup()`);
        if (backCount(bodies['cc-body']) || oldPill(bodies['cc-body'])) flag(`1ca: ${lang} Change Up's setup draws Power Chord Switch's way back`);
        run(`ccSetup(); ccPickProg(1); cc.phase = 'done'; cc.bpm = 60; cc.bpc = 4; cc.changes = Array.from({ length: 8 }, () => ({ from: 'C', to: 'G', result: 'miss' })); ccRenderDone();`);
        const cu = bodies['cc-body'], cuBtn = cu.indexOf('class="tp-btn cc-change-loop"');
        if (backCount(cu) || cuBtn < 0 || cuBtn < cu.indexOf('class="coach-overall"')) flag(`1ca: ${lang} Change Up's done screen lost its "Pick a different loop" at the bottom, or draws Power Chord Switch's .cc-back-btn`);
        counts.pwBack += 2;
      }
      if (new Set(drawn.map(d => d.replace(/\|[^|]*\|(en|es)$/, ''))).size !== 1) flag(`1ca: Power Chord Switch's ways back differ: ${[...new Set(drawn)].join(' / ')}`);
      if (drawn.length !== 10) flag(`1ca: the way back was found on ${drawn.length} of 10 screens (3 songs views and 2 done screens, EN + ES)`);
      run(`setLang('en'); sessionStorage._d = JSON.parse(__pwBackSS); cc = null;`);
    }
    /* Each game remembers its own loop. */
    run(`ccSetup('power'); ccPickProg(3); ccSetup();`);
    if (run('cc.progIdx') !== 0) flag(`1ca: picking Power Chord Switch loop 4 moved Change Up's remembered loop to ${run('cc.progIdx')}`);
    run(`ccSetup('power');`);
    if (run('cc.progIdx') !== 3) flag(`1ca: Power Chord Switch forgot its remembered loop (got ${run('cc.progIdx')}, picked 3)`);
    /* ...and its own tempo and speed, including the done screen's −5 / +5 row: it takes more than one tap (Jonathan, 2026-11-05), and
       Again plays the tempo it shows (ccAgain re-starts the round, so ccStart is stubbed for that one call). */
    run(`ccSetup('power'); ccNudgeBpm(5); ccPickRate(1); globalThis.__realStart = ccStart; ccStart = () => {};
      cc.phase = 'done'; cc.nextBpm = cc.bpm; ccDoneNudge(5); ccDoneNudge(5); ccAgain(0); ccStart = __realStart;`);
    run(`ccSetup('power')`);
    const pwMemory = { bpm: run('cc.bpm'), rate: run('cc.rateIdx') };
    run(`ccSetup()`);
    const ccMemory = { bpm: run('cc.bpm'), rate: run('cc.rateIdx') };
    counts.pwMemory += 2;
    /* Power Chord Switch OPENS on 30 BPM (Jonathan, 2026-11-05; 55 from 2026-11-04); Change Up opens on 60. A fresh session, nothing remembered. */
    const pwOpens = JSON.parse(run(`sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('ccBpm'); const __a = (ccSetup('power'), cc.bpm), __b = (ccSetup(), cc.bpm); JSON.stringify({ pw: __a, cc: __b, start: CC_POWER_START_BPM })`));
    counts.pwMemory += 1;
    if (pwOpens.pw !== 30 || pwOpens.start !== 30 || pwOpens.cc !== 60) flag(`1ca: a fresh Power Chord Switch opens on ${pwOpens.pw} BPM (CC_POWER_START_BPM ${pwOpens.start}) and Change Up on ${pwOpens.cc}; they must be 30 and 60`);
    if (pwMemory.bpm !== 45 || pwMemory.rate !== 1) flag(`1ca: Power Chord Switch reopened at ${pwMemory.bpm} BPM, speed ${pwMemory.rate}; it was set to 45 BPM (30 + 5, then the done screen's +5 tapped twice and Again), speed 1 (it opens on 2, every beat, so only a remembered pick gives 1)`);
    if (ccMemory.bpm !== 60 || ccMemory.rate !== 0) flag(`1ca: Change Up opened at ${ccMemory.bpm} BPM, speed ${ccMemory.rate} after Power Chord Switch's tempo was changed — it must keep its own (60, 0)`);
    /* The floor: −5 taps never take Power Chord Switch below 30 (Change Up's floor stays 40). */
    run(`ccSetup('power'); cc.phase = 'done'; cc.nextBpm = 40; for (let k = 0; k < 8; k++) ccDoneNudge(-5);`);
    if (run('cc.nextBpm') !== 10) flag(`1ca: eight −5 taps from 40 on the Power Chord Switch done screen gave ${run('cc.nextBpm')} BPM, want 10 (its floor)`);
    /* Each tap shows the new tempo, on the row and on the Again button. */
    if (els['cc-done-bpm'].textContent !== '10 BPM' || !String(els['cc-done-again'].innerHTML).includes(String(run(`t('games.common.again', { bpm: 10 })`)))) flag(`1ca: after the −5 taps the done screen shows "${els['cc-done-bpm'].textContent}" and Again reads "${els['cc-done-again'].innerHTML}", want 10 BPM on both`);
    run(`ccSetup('power'); for (let k = 0; k < 10; k++) ccNudgeBpm(-5);`);
    if (run('cc.bpm') !== 10) flag(`1ca: ten −5 taps on the Power Chord Switch setup gave ${run('cc.bpm')} BPM, want 10 (its floor)`);
    run(`ccSetup(); for (let k = 0; k < 10; k++) ccNudgeBpm(-5);`);
    if (run('cc.bpm') !== 40) flag(`1ca: ten −5 taps on the Change Up setup gave ${run('cc.bpm')} BPM, want 40 (its floor)`);
    counts.pwMemory += 3;
    run(`sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('ccBpm');`);
    /* Power Chord Switch's tempo controls (Jonathan, 2026-11-05: more control over the BPM before starting and while playing, in steps of 5).
       SETUP: −5 · tempo · +5 and a 10..140 slider in steps of 5, opening on 30; Change Up keeps −5 / +5 and has no slider; neither game has a ±1 button.
       PLAY: ccLiveBpm changes the round's tempo at once WITHOUT moving the beat the student is on (the grid is re-anchored), the changes
       still to come are due at the new tempo, graded ones keep their time, the round counts at its LOWEST tempo, and a take saved after a
       change says so (retimed rounds are left out of the console's replay). The clock is stubbed, so every number below is exact. */
    run(`setLang('en'); ccSetup('power')`);
    const pwSetupHtml = bodies['cc-body'];
    for (const h of ['ccNudgeBpm(-5)', 'ccNudgeBpm(5)']) if (!pwSetupHtml.includes(`onclick="${h}"`)) flag(`1ca: Power Chord Switch's setup has no ${h} button`);
    if (/ccNudgeBpm\((-1|1)\)/.test(pwSetupHtml)) flag("1ca: Power Chord Switch's setup has a ±1 tempo button — Jonathan asked for steps of 5 only");
    if (!/<input type="range" class="cc-bpm-slider" id="cc-bpm-slider" min="10" max="140" step="5" value="30"[^>]*oninput="ccSetBpm\(this\.value\)">/.test(pwSetupHtml)) flag('1ca: Power Chord Switch\'s setup has no 30..140 tempo slider in steps of 5 calling ccSetBpm(this.value)');
    run(`ccSetup()`);
    if (/ccNudgeBpm\((-1|1)\)|cc-bpm-slider/.test(bodies['cc-body'])) flag("1ca: Change Up's setup grew a ±1 button or the slider — only Power Chord Switch has the slider");
    let nLive = 0;   // every assertion of this block is counted and pinned below
    const lv = (bad, msg) => { nLive++; if (bad) flag(msg); };
    const setBpm = (mode, v) => run(`ccSetup(${mode ? "'power'" : ''}); ccSetBpm(${v}); cc.bpm`);
    const setCases = [[true, 85, 85], [true, 87, 85], [true, 1000, 140], [true, -3, 10], [true, 62.6, 65], [true, "'93'", 95], [true, "'abc'", 95], [false, 10, 40], [false, 87, 85]];
    for (const [pw, v, want] of setCases) { const got = setBpm(pw, v); lv(got !== want, `1ca: ccSetBpm(${v}) on ${pw ? 'Power Chord Switch' : 'Change Up'} gave ${got} BPM, want ${want}`); }
    run(`ccSetup('power'); ccSetBpm(60); ccNudgeBpm(5); ccNudgeBpm(5); ccNudgeBpm(-5);`);
    lv(run('cc.bpm') !== 65 || run(`sessionStorage.getItem('pwBpm')`) !== '65', `1ca: 60 then +5, +5, −5 on the setup gave ${run('cc.bpm')} (remembered ${run(`sessionStorage.getItem('pwBpm')`)}), want 65 and 65`);
    /* A started round, in the middle of its third beat: 60 BPM, the grid started 2.5 beats ago. */
    const live = js => JSON.parse(run(`JSON.stringify((function(){ const keep = { pn: performance.now, rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, cu: currentUser };
      performance.now = () => 10000; coachAnalyser = {}; coachReadFrame = () => 0; coachHfRms = 0; currentUser = null;
      try { ${js} } finally { performance.now = keep.pn; coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; currentUser = keep.cu; ccStop(); }
    })())`));
    const startPair = `sessionStorage.removeItem('pwBpm'); ccSetup('power'); ccPickRate(2); ccPickProg(1); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.phase = 'play'; ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs;`;
    const l1 = live(`${startPair} cc.changes[0].result = 'ok'; const t0 = cc.changes[0].t, tNext = cc.changes[3].t;
      const pos = () => (10000 - cc.listenStart - cc.gridOffset) / cc.beatMs; const p0 = pos(); ccLiveBpm(30);
      return { p0, p1: pos(), bpm: cc.stageBpms[0], beatMs: cc.beatMs, low: cc.roundLow, ccBpm: cc.bpm, stored: sessionStorage.getItem('pwBpm'),
        graded: cc.changes[0].t === t0 && cc.changes[0].bpm === 60, due: cc.changes[3].t === cc.listenStart + cc.changes[3].beat * cc.beatMs, moved: cc.changes[3].t !== tNext, dueBpm: cc.changes[3].bpm,
        stage: document.getElementById('cc-stage').textContent, tempoLog: cc.tempoLog.length };`);
    lv(Math.abs(l1.p0 - 2.5) > 1e-9 || Math.abs(l1.p1 - l1.p0) > 1e-9, `1ca: +30 BPM mid-round moved the beat the student is on from ${l1.p0} to ${l1.p1} (the grid must be re-anchored)`);
    lv(l1.bpm !== 90 || Math.abs(l1.beatMs - 60000 / 90) > 1e-9 || l1.low !== 60 || l1.ccBpm !== 90 || l1.stored !== '90', `1ca: after +30 from 60 the round is at ${l1.bpm} BPM (beat ${l1.beatMs} ms), lowest ${l1.low}, cc.bpm ${l1.ccBpm}, remembered ${l1.stored}; want 90, ${60000 / 90}, 60, 90, 90`);
    lv(!l1.graded || !l1.due || !l1.moved || l1.dueBpm !== 90, `1ca: after a live tempo change a graded change keeps its time (${l1.graded}), the changes ahead are due on the new grid (${l1.due}), at the new tempo (${l1.moved}, bpm ${l1.dueBpm})`);
    lv(l1.stage !== '90 BPM' || l1.tempoLog !== 1, `1ca: after +30 the play screen's tempo line says "${l1.stage}" and ${l1.tempoLog} change is logged, want "90 BPM" and 1`);
    const l2 = live(`${startPair} const out = []; for (const d of [30, 1000, -5, -1000, 5, -5, 0]) { ccLiveBpm(d); out.push(cc.stageBpms[0]); } const low = cc.roundLow, n = cc.tempoLog.length, score = ccScoreBpm();
      cc.phase = 'countin'; const before = cc.stageBpms[0]; ccLiveBpm(5); const noPlay = cc.stageBpms[0] === before; cc.phase = 'play';
      ccSetup(); cc.phase = 'play'; cc.stageBpms = [60]; cc.changes = []; cc.beatMs = 1000; ccLiveBpm(5); const openMode = cc.stageBpms[0];
      return { out, low, n, score, noPlay, openMode };`);
    lv(JSON.stringify(l2.out) !== '[90,140,135,10,15,10,10]', `1ca: live changes +30, +1000, −5, −1000, +5, −5, 0 from 60 gave ${JSON.stringify(l2.out)}, want [90,140,135,10,15,10,10] (held to 10..140)`);
    lv(l2.low !== 10 || l2.score !== 10 || l2.n !== 6, `1ca: a pair slowed to 10 mid-round counts at ${l2.score} BPM (lowest ${l2.low}, ${l2.n} logged), want 10, 10 and 6 (a change that moves nothing is not logged)`);
    lv(!l2.noPlay, '1ca: ccLiveBpm changed the tempo during the count-in — it works on the play screen only');
    lv(l2.openMode !== 60, `1ca: ccLiveBpm changed Change Up's tempo (${l2.openMode}) — Change Up has no live tempo`);
    /* A song switch: the rounds after the one being played move by the same amount (a +10 then a −5 keeps the steps, and +5 then −5 changes
       nothing); the round counts at its lowest tempo. */
    const l3 = live(`const li = CC_POWER_PROGRESSIONS.findIndex(p => p.ladder); sessionStorage.removeItem('pwBpm'); ccSetup('power'); ccPickRate(2); ccPickProg(li); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.phase = 'play'; ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs;
      const a = cc.stageBpms.slice(); ccLiveBpm(10); const b = cc.stageBpms.slice(); ccLiveBpm(-5); const c = cc.stageBpms.slice(); const nextTxt = document.getElementById('cc-next-bpm').textContent, stageTxt = document.getElementById('cc-stage').textContent;
      cc.changes.forEach(ch => { ch.result = 'ok'; }); ccStageEnd(); const d = { stage: cc.stage, log: cc.stageLog.map(sg => sg.bpm), beatMs: cc.beatMs, low: cc.roundLow, start: cc.startBpms.slice() };
      cc.phase = 'play'; ccLiveBpm(1000); const e = cc.stageBpms.slice();
      return { a, b, c, nextTxt, stageTxt, d, e, bpmUnchanged: cc.bpm, stored: sessionStorage.getItem('pwBpm') };`);
    lv(JSON.stringify(l3.a) !== '[60,65,70]' || JSON.stringify(l3.b) !== '[70,75,80]' || JSON.stringify(l3.c) !== '[65,70,75]', `1ca: a song switch's rounds went ${JSON.stringify(l3.a)}, then +10 live ${JSON.stringify(l3.b)} (want [70,75,80]), then −5 ${JSON.stringify(l3.c)} (want [65,70,75])`);
    lv(l3.nextTxt !== 'Next round: 70 BPM' || l3.stageTxt !== 'Round 1 of 3 · 65 BPM', `1ca: after the live changes a song switch reads "${l3.stageTxt}" and "${l3.nextTxt}"`);
    lv(l3.d.stage !== 1 || JSON.stringify(l3.d.log) !== '[60]' || Math.abs(l3.d.beatMs - 60000 / 70) > 1e-9 || l3.d.low !== 70 || l3.d.start[0] !== 60 || l3.d.start[1] !== 70, `1ca: a song switch round played at 60, sped to 70, then slowed to 65 is logged ${JSON.stringify(l3.d.log)} (want its lowest, [60]); round 2 starts at beat ${l3.d.beatMs} ms (want ${60000 / 70}), lowest ${l3.d.low} (want 70)`);
    lv(JSON.stringify(l3.e) !== '[65,135,140]' || l3.bpmUnchanged !== 60, `1ca: +1000 in round 2 of a song switch left the rounds at ${JSON.stringify(l3.e)} (want [65,135,140]: round 2 stops where round 3 reaches 140; round 1's kept) and cc.bpm ${l3.bpmUnchanged} (want 60: a song switch's base tempo stays the setup's)`);
    /* The saved take: the start tempo, the changes, and a retimed flag on the rounds that had one; no undefined anywhere (Firestore refuses it). */
    const l4 = live(`${startPair} const none = ccRecMeta(true); ccLiveBpm(30); ccLiveBpm(-10); const m = ccRecMeta(true);
      return { none: { bpm: none.fields.bpm, stageBpms: none.fields.stageBpms, retimed: none.expected.some(e => 'retimed' in e), tempo: none.tempoChanges.length }, bpm: m.fields.bpm, stageBpms: m.fields.stageBpms, retimed: m.expected.every(e => e.retimed === true), n: m.expected.length, tempo: m.tempoChanges.map(c => [c.from, c.to]), undef: JSON.stringify(m, (k, v) => v === undefined ? '__undefined__' : v).includes('__undefined__') };`);
    lv(l4.none.bpm !== 60 || JSON.stringify(l4.none.stageBpms) !== '[60]' || l4.none.retimed || l4.none.tempo !== 0, `1ca: a take saved with no live change says ${JSON.stringify(l4.none)}, want start tempo 60, no retimed flag, no tempo changes`);
    lv(l4.bpm !== 60 || JSON.stringify(l4.stageBpms) !== '[60]' || !l4.retimed || !l4.n || JSON.stringify(l4.tempo) !== '[[60,90],[90,80]]' || l4.undef, `1ca: a take saved after 60 → 90 → 80 says start ${l4.bpm} (${JSON.stringify(l4.stageBpms)}), every change retimed ${l4.retimed} of ${l4.n}, tempo changes ${JSON.stringify(l4.tempo)}, undefined values ${l4.undef}; want 60, [60], true, [[60,90],[90,80]], false`);
    /* The done screen opens on the tempo the round COUNTED at: a round started at 40, sped to 90 and played well (85%+) says 45, not 95. */
    run(`ccSetup('power'); cc.bpm = 90; cc.roundLow = 40; cc.ladder = false; cc.phase = 'done'; cc.nextBpm = null; cc.changes = ${JSON.stringify(Array.from({ length: 10 }, () => ({ from: 'F5', to: 'G5', result: 'ok' })))}; ccRenderDone();`);
    lv(run('cc.nextBpm') !== 45, `1ca: a pair started at 40, sped to 90 and played well opens the done screen on ${run('cc.nextBpm')} BPM, want 45 (5 above the lowest tempo it ran at)`);

    /* ── What the 2026-11-05 review showed the block above could not see (each case below turns a mutation red that stayed green before) ── */
    // A grid already shifted by gridOffset (the student plays behind the dots): the beat the student is on must still not move.
    const l5 = live(`${startPair} cc.gridOffset = 120; cc.listenStart = 10000 - 2.5 * cc.beatMs - 120;
      const pos = () => (10000 - cc.listenStart - cc.gridOffset) / cc.beatMs; const p0 = pos(); ccLiveBpm(30); const p1 = pos(); ccLiveBpm(-10); return { p0, p1, p2: pos(), g: cc.gridOffset };`);
    lv(Math.abs(l5.p0 - 2.5) > 1e-9 || Math.abs(l5.p1 - l5.p0) > 1e-9 || Math.abs(l5.p2 - l5.p0) > 1e-9 || l5.g !== 120, `1ca: with the grid already moved 120 ms (gridOffset) a live tempo change moved the beat the student is on: ${JSON.stringify(l5)}`);
    // A second game after a live change starts clean: no tempo log, no retimed flag, its own lowest tempo.
    const l6 = live(`${startPair} ccLiveBpm(30); cc.phase = 'done'; ccPrepare(true); ccBeginStage(); cc.phase = 'play'; const m = ccRecMeta(false);
      return { log: cc.tempoLog.length, stages: cc.retimedStages.length, retimed: m.expected.some(e => 'retimed' in e), tempo: m.tempoChanges.length, low: cc.roundLow, start: m.fields.stageBpms };`);
    lv(l6.log !== 0 || l6.stages !== 0 || l6.retimed || l6.tempo !== 0 || l6.low !== 90 || JSON.stringify(l6.start) !== '[90]', `1ca: a second game after a live change carried state over: ${JSON.stringify(l6)} (want 0 logged, 0 retimed rounds, no flag, lowest 90, start [90])`);
    // A song switch ended with Stop (ccFinish, not ccStageEnd) after live changes in rounds 1 and 2: each round logged at its lowest tempo, both rounds
    // flagged, round 3 not, and "Again" starts from round 1's counted tempo (50 + 5), not the setup's 60.
    const ladderPlay = `const li = CC_POWER_PROGRESSIONS.findIndex(p => p.ladder); sessionStorage.removeItem('pwBpm'); ccSetup('power'); ccPickRate(2); ccPickProg(li); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.phase = 'play'; ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs;`;
    const pattern = `const m = ccRecMeta(false); const at = s => m.expected.filter(e => e.stage === s); const flags = [0, 1, 2].map(s => !at(s).length ? 'absent' : at(s).every(e => e.retimed === true) ? 'all' : at(s).some(e => 'retimed' in e) ? 'some' : 'none');`;
    const l7 = live(`${ladderPlay} ccLiveBpm(-10); cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd(); cc.phase = 'play'; ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs; ccLiveBpm(-5);
      cc.changes.forEach(c => { c.result = 'ok'; }); ccFinish(false); ${pattern}
      return { phase: cc.phase, log: cc.stageLog.map(sg => sg.bpm), next: cc.nextBpm, flags, tempo: m.tempoChanges.map(c => [c.stage, c.from, c.to]), start: m.fields.stageBpms, n: m.expected.length };`);
    lv(l7.phase !== 'done' || JSON.stringify(l7.log) !== '[50,50]' || l7.next !== 55 || JSON.stringify(l7.flags) !== '["all","all","absent"]' || JSON.stringify(l7.tempo) !== '[[0,60,50],[1,55,50]]' || JSON.stringify(l7.start) !== '[60,55,55]' || l7.n !== 14, `1ca: a song switch Stopped in round 2 after live changes in rounds 1 and 2 gave ${JSON.stringify(l7)}; want rounds logged [50,50], Again from 55, flags ["all","all","absent"], tempo changes [[0,60,50],[1,55,50]], start tempos [60,55,55], 14 changes`);
    // Only round 2 retimed: round 1's changes must not carry the flag.
    const l8 = live(`${ladderPlay} cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd(); cc.phase = 'play'; ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs; ccLiveBpm(5);
      cc.changes.forEach(c => { c.result = 'ok'; }); ccFinish(false); ${pattern}
      return { log: cc.stageLog.map(sg => sg.bpm), next: cc.nextBpm, flags, tempo: m.tempoChanges.map(c => [c.stage, c.from, c.to]) };`);
    lv(JSON.stringify(l8.log) !== '[60,65]' || l8.next !== 65 || JSON.stringify(l8.flags) !== '["none","all","absent"]' || JSON.stringify(l8.tempo) !== '[[1,65,70]]', `1ca: a song switch retimed in round 2 only gave ${JSON.stringify(l8)}; want rounds logged [60,65], Again from 65, flags ["none","all","absent"], tempo changes [[1,65,70]]`);
    // Near the top: a song switch at 130 (rounds 130 / 135 / 140) cannot be sped up (round 3 would pass 140), and +5 then −5 changes nothing.
    const l10 = live(`${ladderPlay.replace('cc.bpm = 60', 'cc.bpm = 130')} const a = cc.stageBpms.slice(); ccLiveBpm(5); const b = cc.stageBpms.slice(); ccLiveBpm(-5); ccLiveBpm(5); const c = cc.stageBpms.slice(); ccLiveBpm(1000); const d = cc.stageBpms.slice(); return { a, b, c, d, log: cc.tempoLog.length };`);
    lv(JSON.stringify(l10.a) !== '[130,135,140]' || JSON.stringify(l10.b) !== '[130,135,140]' || JSON.stringify(l10.c) !== '[130,135,140]' || JSON.stringify(l10.d) !== '[130,135,140]' || l10.log !== 2, `1ca: a song switch at 130 went ${JSON.stringify([l10.a, l10.b, l10.c, l10.d])} (want [130,135,140] each time: round 3 may not pass 140, so a speed-up is held and +5 then −5 changes nothing) with ${l10.log} changes logged (want 2: the −5 and the +5 back)`);
    // The real save path (micRecSaveNow, run up to the dev-bypass log, which prints the document it would write): tempoChanges on the take's clock, the retimed flag, no undefined.
    const saveDoc = withLive => live(`const keepFns = { p: micRecPcm16, n: micRecMicName, ci: console.info, cu: currentUser, host: location.hostname }; currentUser = { uid: 'dev-user', displayName: 'x' }; micRecPcm16 = () => new Int16Array(4); micRecMicName = () => 'mic';
      location.hostname = 'site.example';   // not this computer: the dev-bypass log path (local recording mode is 1eh's)
      let seen = null; console.info = (a, d) => { seen = d; };
      try { ${startPair} ${withLive ? 'ccLiveBpm(30); ccLiveBpm(-10);' : ''} const rec = { n: 48000, srcRate: 48000, perf0: 9000, ctx0: 0, firstPlay: 0, mode: 'pw', frames: 0, frameSum: 0, frameMax: 0, track: null }; micRecSaveNow(rec, ccRecMeta(true)); }
      finally { micRecPcm16 = keepFns.p; micRecMicName = keepFns.n; console.info = keepFns.ci; currentUser = keepFns.cu; location.hostname = keepFns.host; }
      return { got: seen !== null, has: !!seen && 'tempoChanges' in seen, tc: seen && seen.tempoChanges, flagged: !!seen && seen.expected.length > 0 && seen.expected.every(e => e.retimed === true), bpm: seen && seen.bpm,
        undef: JSON.stringify(seen, (k, v) => v === undefined ? '__u' : v).includes('__u'), cap: seen && seen.gridStepCapMs };`);
    const sd1 = saveDoc(true), sd0 = saveDoc(false);
    const capV = +run('CC_GRID_STEP_CAP_MS');   // the document micRecSaveNow really writes must carry the cap the console replays with (a deleted or renamed field = every new take replayed uncapped)
    lv(!sd1.got || !sd1.has || JSON.stringify(sd1.tc) !== '[{"t":1085.3,"stage":0,"from":60,"to":90},{"t":1085.3,"stage":0,"from":90,"to":80}]' || !sd1.flagged || sd1.undef || sd1.bpm !== 60 || sd1.cap !== capV, `1ca: the saved take after 60 → 90 → 80 is ${JSON.stringify(sd1)}; want tempoChanges on the recording's clock (t 1085.3 ms: now 10000 less the take's start 8914.7), every change flagged retimed, start bpm 60, no undefined`);
    lv(!sd0.got || sd0.has || sd0.flagged || sd0.undef || sd0.bpm !== 60 || sd0.cap !== capV, `1ca: the saved take with no live change is ${JSON.stringify(sd0)}; want no tempoChanges field, no retimed flag, start bpm 60, no undefined`);
    counts.pwLive = nLive;
    if (nLive !== 32) flag(`1ca: the tempo-controls block ran ${nLive} assertions, pinned 32 \u2014 the check went partly blind (or one was added: re-pin on purpose)`);
    run(`sessionStorage.removeItem('pwBpm'); sessionStorage.removeItem('ccBpm'); ccSetup('power');`);
    /* The pitch gate each game reads strums with. ccLoop is run once per mode
       against a stubbed mic reader, and records the third argument it hands to
       coachPitchReadings: Change Up (with no mode, and with 'open') must keep
       0.55, Power Chord Switch must read with Riff Runner's RNW_POWER_CLARITY
       (tools/mic-sim/power-switch.mjs measured why) and then the 0.55 chord
       gate where those find nothing (rule A, 2026-11-18). A run that never
       reaches the reader is a failure too, not a pass. */
    run(`globalThis.__orig = { rf: coachReadFrame, pr: coachPitchReadings, an: coachAnalyser, oa: coachOnsetAt, hf: coachHfRms };`);
    const gateSeen = mode => {
      run(`ccSetup(${mode === null ? '' : JSON.stringify(mode)});
        coachAnalyser = {}; coachReadFrame = () => 0.5; coachOnsetAt = 1000; coachHfRms = 0;
        globalThis.__gates = []; coachPitchReadings = (since, minEnd, gate) => { __gates.push(gate); return []; };
        Object.assign(cc, { phase: 'play', beatMs: 500, bpc: 4, slots: 8, listenStart: 1000 - coachMicLatencyMs(), gridOffset: 0,
          smoothRms: 0, smoothHf: 0, lastOnsetT: -1e9, lastPitchT: 0, lastBeat: -1,
          seq: ['F5', 'G5', 'F5', 'G5', 'F5', 'G5', 'F5', 'G5'], classes: { F5: [5, 0], G5: [7, 2] },
          changes: [{ beat: 0, from: 'F5', to: 'G5', result: null, pend: null }] });
        ccLoop();`);
      const gates = JSON.parse(run('JSON.stringify(__gates)'));
      run(`ccStop(); coachReadFrame = __orig.rf; coachPitchReadings = __orig.pr; coachAnalyser = __orig.an; coachOnsetAt = __orig.oa; coachHfRms = __orig.hf;`);
      return gates;
    };
    const POWER_GATE = JSON.stringify(JSON.parse(run('JSON.stringify(RNW_POWER_CLARITY)')).concat([0.55]));
    for (const [mode, want] of [[null, '0.55'], ['open', '0.55'], ['power', POWER_GATE]]) {
      counts.pwGates++;
      const seen = gateSeen(mode).map(g => JSON.stringify(g));
      if (!seen.length) flag(`1ca: ccLoop in mode ${JSON.stringify(mode)} never read pitch — the gate check went blind`);
      else if (seen.some(g => g !== want)) flag(`1ca: ccLoop in mode ${JSON.stringify(mode)} read pitch with gate ${seen.join(', ')}; it must be ${want}`);
    }
    /* A best saves under the game's own key and is beaten only by its own game's best. */
    const finish = (mode, bpm, saved) => {
      run(`currentUser = { uid: 'pw-check' }; games = ${JSON.stringify(saved)}; globalThis.__saves = 0; saveGames = () => { __saves++; };
        cc = { phase: 'play', mode: ${JSON.stringify(mode)}, progIdx: 0, rateIdx: ${mode === 'power' ? 2 : 0}, bpm: ${bpm}, bpc: ${mode === 'power' ? 1 : 4}, chords: ['F5', 'G5'], timeouts: [], micOn: false,
          changes: Array.from({ length: 8 }, () => ({ from: 'F5', to: 'G5', result: 'ok' })) };
        ccFinish(true);`);
      counts.pwViews++;
      return JSON.parse(run('JSON.stringify({ isNewBest: cc.isNewBest, games, saves: __saves })'));
    };
    const cleanPw = finish('power', 90, {}), cleanOpen = finish('open', 90, {});
    if (!cleanPw.games.pw || cleanPw.games.pw.bestBpm !== 90 || cleanPw.games.cc) flag(`1ca: a clean Power Chord Switch round saved ${JSON.stringify(cleanPw.games)} — expected games.pw.bestBpm 90 and no games.cc`);
    if (!cleanOpen.games.cc || cleanOpen.games.cc.bestBpm !== 90 || cleanOpen.games.pw) flag(`1ca: a clean Change Up round saved ${JSON.stringify(cleanOpen.games)} — expected games.cc.bestBpm 90 and no games.pw`);
    if (!finish('power', 90, { cc: { bestBpm: 100 } }).isNewBest) flag(`1ca: Change Up's best (100 BPM) hid a Power Chord Switch best at 90 — the two games share a record`);
    if (finish('power', 90, { pw: { bestBpm: 100 } }).isNewBest) flag(`1ca: Power Chord Switch called 90 BPM a new best over its own 100`);
    if (!finish('open', 90, { pw: { bestBpm: 100 } }).isNewBest) flag(`1ca: a Power Chord Switch best (100 BPM) hid a Change Up best at 90 — the two games share a record`);
    run(`currentUser = null; games = {};`);

    /* 4. The play screen and each beat tick carry the hint. */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)})`);
      const nextWord = run(`t('games.common.next')`), lastOne = run(`t('games.cc.lastOne')`);
      LOOPS.forEach((lp, i) => {
        if (lp.group === 'song') return;   // a song's play screen and every beat tick are run in 1ck
        run(`ccSetup('power'); cc.progIdx = ${i}; cc.chords = ${JSON.stringify(lp.chords)}; cc.bpc = 1; cc.slots = 16;
          cc.seq = Array.from({ length: 16 }, (_, k) => cc.chords[k % cc.chords.length]);
          cc.changes = Array.from({ length: 15 }, (_, k) => ({ from: cc.seq[k], to: cc.seq[k + 1], result: null }));
          ccRenderPlay();`);
        counts.pwViews++;
        const seq = Array.from({ length: 16 }, (_, k) => lp.chords[k % lp.chords.length]);
        const shown = (bodies['cc-body'].match(/id="cc-next">([^<]*)</) || [])[1];
        const line = k => k + 1 >= 16 ? lastOne : `${nextWord} ${seq[k + 1]} — ${hintFor(seq[k], seq[k + 1], lang)}`;
        if (shown !== line(0).replace(/&/g, '&amp;')) flag(`1ca: ${lang} ${lp.chords.join('–')} play screen opens on "${shown}", expected "${line(0)}"`);
        for (let k = 0; k < 16; k++) {
          run(`ccBeatTick(${k})`);
          const got = els['cc-next'].textContent;
          if (got !== line(k)) flag(`1ca: ${lang} ${lp.chords.join('–')} beat ${k} shows "${got}", expected "${line(k)}"`);
        }
      });
    }
    /* ── 1ck. Power Chord Switch's SONG switches (2026-11-03) ──────────────────
       Each song gives one activity per DISTINCT chord switch its power-chord card
       plays (coach.js CC_POWER_PROGRESSIONS, group 'song', `ladder`): the pair
       goes back and forth 4 times (8 chords) in each of 3 rounds, every round
       faster than the last. "A switch" = two different chords one after the other
       INSIDE a section of the card's notes, either way round. NOT counted: a
       lap's wrap-around, or the step from one section to the next — the card never
       plays those as a chord change. Proved here from the data and by running coach.js:
       1. the card exists and is the song's (card.track === song);
       2. the song's entries are EXACTLY the card's distinct switches, once each
          (Sweet Child 10, "the cure" 6), with the shape rule applied;
       3. Sweet Child: the open A5 ('A5o') only next to C5, B5 and E5, the fret-5 A5
          only next to G5 (Jonathan's call, 2026-11-02), both used; A5o has the same
          pitches as A5 and is graded as A5; "the cure" uses the normal shapes only;
       4. every chord has a diagram that draws six strings;
       5. the round is 8 chords X Y X Y X Y X Y at every speed, in 3 rounds, and
          a pair's round is unchanged (the speed's own slot count);
       6. the ladder is RUN: ccPrepare gives the three tempos (base, +15, +30,
          never over the maximum), each ccStageEnd starts the next round at ITS
          tempo with a fresh set of changes, the last one finishes the game with
          all 21 changes, the BPM buttons on the play screen move only the rounds
          still to come and stay inside 40..140 (and do nothing in the last round),
          a Stop in a count-in leaves the round never played out of the report, and
          the score is the fastest round with 85% right;
       7. the "next:" hint on every beat of every entry is the move the DIAGRAMS
          show (both languages; independent of pwMoveHint);
       8. no player-facing text shows the key "A5o"; a done screen names it "A5 (open)";
       9. the computer's pick never draws a song, every song entry has its own best
          key, and the pair keys are unchanged; the songs sit at the END of the list
          so a remembered pick (an index) still names the same pair.
       Totals are pinned below. */
    const SONGS = LOOPS.map((l, i) => ({ ...l, idx: i })).filter(l => l.group === 'song');
    const SLUGS = [...new Set(SONGS.map(s => s.song))];
    const CARDS = JSON.parse(run(`JSON.stringify(CLASS_ACTIVITIES.filter(a => ${JSON.stringify([...new Set(SONGS.map(s => s.card))])}.includes(a.id)))`));
    const song = { songs: 0, entries: 0, cardSwitches: 0, hints: 0, setups: 0, dones: 0, rounds: 0, nudges: 0 };
    const baseOf = (k, s) => (s.shapes && s.shapes[k] && s.shapes[k].base) || k;
    const ukey = (a, b) => [a, b].sort().join('>');
    const cardSwitchSet = card => {
      const set = new Set();
      for (const sec of card.card.sections) {
        const seq = sec.notes.map(n => n.note);
        for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) set.add(ukey(seq[i - 1], seq[i]));
      }
      return set;
    };
    /* The shape rule: a card switch with A5 is the open A5 ('A5o') next to C5, B5 and E5, the fret-5 A5 next to G5. */
    const shapedKey = (e, usesOpen) => {
      const [a, b] = e.split('>');
      if (!usesOpen) return e;
      const pick = (x, other) => (x === 'A5' ? (['C5', 'B5', 'E5'].includes(other) ? 'A5o' : other === 'G5' ? 'A5' : '?') : x);
      return ukey(pick(a, b), pick(b, a));
    };
    const firstSong = LOOPS.findIndex(l => l.group === 'song');
    if (!SONGS.length) flag('1ck: Power Chord Switch has no song entries (group "song")');
    if (firstSong < 0 || LOOPS.slice(firstSong).some(l => l.group !== 'song') || LOOPS.slice(0, firstSong).some(l => l.group === 'song')) flag('1ck: the songs must sit at the END of CC_POWER_PROGRESSIONS — inserting them earlier changes what a remembered pick (pwProg, an index) points at');
    const DIAG_ALL = JSON.parse(run('JSON.stringify(CHORD_DIAGRAMS)'));
    const songShape = (k, s) => (s.shapes && s.shapes[k]) || DIAG_ALL[k];
    const rootFor = (k, s) => { const sh = songShape(k, s); const r = sh && sh.chord.find(c => c[1] !== 'x'); return r ? { string: r[0], fret: r[1] } : null; };
    const fingerFret = (k, s) => { const sh = songShape(k, s); const f = sh && sh.chord.find(c => c[1] !== 'x' && c[1] > 0); return f ? f[1] : 0; };
    const songHint = (a, b, lang, s) => {
      const x = rootFor(a, s), y = rootFor(b, s);
      if (!x || !y) return null;
      const str = n => (n === 6 ? (lang === 'en' ? 'low E' : 'Mi grave') : lang === 'en' ? 'A' : 'La');
      if (y.fret === 0) return lang === 'en' ? `open ${str(y.string)} string, fingers on fret ${fingerFret(b, s)}` : `cuerda ${str(y.string)} al aire, dedos en el traste ${fingerFret(b, s)}`;
      if (x.string !== y.string || x.fret === 0) return lang === 'en' ? `move to the ${str(y.string)} string, fret ${y.fret}` : `pasa a la cuerda ${str(y.string)}, traste ${y.fret}`;
      const d = y.fret - x.fret, n = Math.abs(d);
      if (!d) return '';
      return lang === 'en' ? `slide ${d > 0 ? 'up' : 'down'} ${n} ${n === 1 ? 'fret' : 'frets'}` : `${d > 0 ? 'sube' : 'baja'} ${n} ${n === 1 ? 'traste' : 'trastes'}`;
    };
    /* Stubs for the stage machine: no microphone, no clock. Restored afterwards. */
    run(`globalThis.__ccLoop = ccLoop; globalThis.__coachCountIn = coachCountIn; globalThis.__saveGames = saveGames;
      ccLoop = () => {}; coachCountIn = (st) => { st.listenStart = 0; }; saveGames = () => {};`);
    for (const slug of SLUGS) {
      song.songs++;
      const entries = SONGS.filter(s => s.song === slug);
      const tag = `1ck: ${slug}`;
      const card = CARDS.find(c => c.id === entries[0].card);
      if (!card || !card.card || !Array.isArray(card.card.sections)) { flag(`${tag}: its card ${entries[0].card} does not exist`); continue; }
      if (card.card.track !== slug) flag(`${tag}: card ${card.id} plays track "${card.card.track}", not "${slug}"`);
      if (entries.some(e => e.card !== card.id)) flag(`${tag}: its entries name different cards`);
      const usesOpen = entries.some(e => e.shapes && e.shapes.A5o);
      const cardSet = cardSwitchSet(card); song.cardSwitches += cardSet.size;
      const want = new Set([...cardSet].map(e => shapedKey(e, usesOpen)));
      const got = entries.map(e => ukey(e.chords[0], e.chords[1]));
      for (const k of want) if (!got.includes(k)) flag(`${tag}: card ${card.id} plays ${k.replace('>', ' ↔ ')} and there is no activity for it`);
      for (const k of got) if (!want.has(k)) flag(`${tag}: the activity ${k.replace('>', ' ↔ ')} is a switch card ${card.id} never plays`);
      if (new Set(got).size !== got.length) flag(`${tag}: a switch is listed twice (${got.join(', ')})`);
      for (const e of entries) {
        song.entries++;
        const etag = `${tag} ${e.chords.join('↔')}`;
        if (e.chords.length !== 2 || e.chords[0] === e.chords[1]) flag(`${etag}: a song switch is two different chords`);
        if (!e.ladder) flag(`${etag}: not a ladder (3 rounds)`);
        for (const k of e.chords) {
          const sh = songShape(k, e);
          if (!sh || !Array.isArray(sh.chord) || sh.chord.length !== 6) flag(`${etag}: ${k} has no diagram (a shapes entry or CHORD_DIAGRAMS)`);
          if (k === 'A5o' && !(e.shapes && e.shapes.A5o)) flag(`${etag}: uses A5o without the shape`);
        }
        if (slug === 'sweet-child-o-mine') {
          const [a, b] = e.chords, other = a === 'A5o' || a === 'A5' ? b : a;
          if (e.chords.includes('A5o') && !['C5', 'B5', 'E5'].includes(other)) flag(`${etag}: the open A5 belongs only next to C5, B5 or E5`);
          if (e.chords.includes('A5') && other !== 'G5') flag(`${etag}: the fret-5 A5 belongs only next to G5`);
        } else if (e.shapes || e.chords.some(k => !DIAG_ALL[k])) flag(`${etag}: it must use the game's normal shapes only (CHORD_DIAGRAMS), no shapes of its own`);
        if (e.shapes && e.shapes.A5o) {
          const a5o = e.shapes.A5o, pitches = ch => run(`JSON.stringify(chordSpecMidis(${JSON.stringify(ch)}))`);
          if (a5o.base !== 'A5') flag(`${etag}: A5o has no base "A5"`);
          else if (pitches(a5o.chord) !== run('JSON.stringify(chordMidis("A5"))')) flag(`${etag}: the open A5 plays ${pitches(a5o.chord)}, the library A5 plays ${run('JSON.stringify(chordMidis("A5"))')}`);
        }
        /* 5. The round at every speed: 8 chords X Y X Y …, 3 rounds; the grading's pitch classes for A5o are A5's. */
        for (let r = 0; r < 3; r++) {
          const plan = JSON.parse(run(`JSON.stringify(ccRoundPlan(CC_POWER_PROGRESSIONS[${e.idx}], CC_POWER_PROGRESSIONS[${e.idx}].chords, CC_RATES[${r}]))`));
          const wantSeq = Array.from({ length: 8 }, (_, i) => e.chords[i % 2]);
          if (plan.slots !== 8 || plan.seq.join() !== wantSeq.join() || !plan.ladder || plan.rounds !== 3) flag(`${etag}: at speed ${r} the round is ${plan.slots} chords (${plan.seq.join(' ')}) in ${plan.rounds} rounds, expected 8 (${wantSeq.join(' ')}) in 3`);
          for (const k of e.chords) if (JSON.stringify(plan.classes[k]) !== JSON.stringify(plan.classes[baseOf(k, e)] || plan.classes[k])) flag(`${etag}: ${k} would be graded on ${JSON.stringify(plan.classes[k])}, not ${baseOf(k, e)}'s`);
          if (e.shapes && e.shapes.A5o) {
            const libA5 = JSON.parse(run('JSON.stringify(chordMidis("A5").map(m => ((m % 12) + 12) % 12))'));
            if (JSON.stringify(plan.classes.A5o) !== JSON.stringify(libA5)) flag(`${etag}: A5o is graded on ${JSON.stringify(plan.classes.A5o)}, A5 on ${JSON.stringify(libA5)}`);
          }
        }
        /* 6. The ladder, run: Start → round 1 → … → round 3 → done. */
        run(`setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup('power'); ccPickRate(2); ccPickProg(${e.idx}); cc.bpm = 60; ccPrepare(false); ccBeginStage();`);
        const st = () => JSON.parse(run('JSON.stringify({ stage: cc.stage, phase: cc.phase, bpms: cc.stageBpms, beatMs: cc.beatMs, n: cc.changes.length, fresh: cc.changes.every(c => c.result === null), log: cc.stageLog.length })'));
        let s0 = st();
        if (JSON.stringify(s0.bpms) !== '[60,65,70]' || s0.stage !== 0 || s0.phase !== 'countin' || s0.beatMs !== 1000 || s0.n !== 7) flag(`${etag}: Start gave ${JSON.stringify(s0)}, expected rounds at [60,65,70], round 1 counting in at 1000 ms a beat with 7 changes`);
        if (!text('cc-body').includes('Round 1 of 3 · 60 BPM')) flag(`${etag}: the count-in does not say "Round 1 of 3 · 60 BPM" (${text('cc-body').slice(0, 80)})`);
        /* The play screen's BPM buttons: only the rounds still to come, inside 10..140 (Power Chord Switch's floor and ceiling). */
        run(`cc.phase = 'play'; ccRenderPlay();`);
        if (!/id="cc-next-bpm">Next round: 65 BPM</.test(bodies['cc-body']) || !/onclick="ccNudgeNext\(5\)"[^>]*>\+5</.test(bodies['cc-body'])) flag(`${etag}: the play screen has no "Next round: 65 BPM" with its +5 button`);
        if (/ccNudgeNext\([-−]?5\)" disabled/.test(bodies['cc-body'])) flag(`${etag}: the BPM buttons are disabled in round 1`);
        run(`ccNudgeNext(5)`); song.nudges++;
        if (run('JSON.stringify(cc.stageBpms)') !== '[60,70,75]') flag(`${etag}: +5 on the play screen left the rounds at ${run('JSON.stringify(cc.stageBpms)')}, expected [60,70,75]`);
        if (els['cc-next-bpm'].textContent !== 'Next round: 70 BPM') flag(`${etag}: after +5 the readout says "${els['cc-next-bpm'].textContent}"`);
        run(`for (let i = 0; i < 40; i++) ccNudgeNext(5);`);
        if (Math.max(...JSON.parse(run('JSON.stringify(cc.stageBpms)'))) > 140) flag(`${etag}: the BPM buttons went past 140: ${run('JSON.stringify(cc.stageBpms)')}`);
        run(`for (let i = 0; i < 60; i++) ccNudgeNext(-5);`);
        if (Math.min(...JSON.parse(run('JSON.stringify(cc.stageBpms.slice(1))'))) < 10 || run('cc.stageBpms[0]') !== 60) flag(`${etag}: the BPM buttons went under 10, or moved the round being played: ${run('JSON.stringify(cc.stageBpms)')}`);
        run(`cc.stageBpms = [60, 65, 70];`);
        /* Round 1 → 2: this round's changes are kept, the next starts at its own tempo. */
        run(`cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd();`);
        s0 = st(); song.rounds++;
        if (s0.stage !== 1 || s0.phase !== 'countin' || s0.beatMs !== 60000 / 65 || s0.n !== 7 || !s0.fresh || s0.log !== 1) flag(`${etag}: after round 1 the state is ${JSON.stringify(s0)}, expected round 2 counting in at 60000/65 ms a beat with 7 fresh changes and 1 round kept`);
        if (!text('cc-body').includes('Round 2 of 3 · 65 BPM')) flag(`${etag}: round 2's count-in does not say "Round 2 of 3 · 65 BPM"`);
        run(`cc.phase = 'play'; ccRenderPlay(); cc.changes.forEach((c, i) => { c.result = i === 0 ? 'miss' : 'ok'; }); ccStageEnd();`);
        s0 = st(); song.rounds++;
        if (s0.stage !== 2 || s0.beatMs !== 60000 / 70 || s0.log !== 2) flag(`${etag}: after round 2 the state is ${JSON.stringify(s0)}, expected round 3 at 70 BPM with 2 rounds kept`);
        run(`cc.phase = 'play'; ccRenderPlay();`);
        if (!/id="cc-next-bpm">Last round</.test(bodies['cc-body']) || (bodies['cc-body'].match(/ disabled>/g) || []).length !== 2) flag(`${etag}: in the last round the BPM buttons are not both disabled with "Last round" beside them`);
        run(`ccNudgeNext(5)`); song.nudges++;
        if (run('JSON.stringify(cc.stageBpms)') !== '[60,65,70]') flag(`${etag}: +5 in the last round moved ${run('JSON.stringify(cc.stageBpms)')}`);
        /* Round 3 → done: all 21 changes, scored at the fastest round with 85% right. */
        run(`cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd();`); song.rounds++;
        const fin = JSON.parse(run('JSON.stringify({ phase: cc.phase, n: cc.changes.length, log: cc.stageLog.length, score: ccScoreBpm(), best: cc.isNewBest, saved: games.pw && games.pw.bestBpm })'));
        if (fin.phase !== 'done' || fin.n !== 21 || fin.log !== 3 || fin.score !== 70 || fin.best !== true || fin.saved !== 70) flag(`${etag}: the finished game is ${JSON.stringify(fin)}, expected done, 21 changes, 3 rounds, scored at 70 BPM and saved as the best`);
        const doneTxt = text('cc-body');
        for (const w of ['Round 1 · 60 BPM: 7 of 7', 'Round 2 · 65 BPM: 6 of 7', 'Round 3 · 70 BPM: 7 of 7', 'Again from 65 BPM']) if (!doneTxt.includes(w)) flag(`${etag}: the done screen does not say "${w}"`);
        /* Scores: round 3 not clean → round 2's tempo; no round clean → 0. */
        const score = marks => run(`cc.ladder = true; cc.stageBpms = [60, 65, 70]; cc.stageLog = ${JSON.stringify(marks)}.map((n, k) => ({ bpm: cc.stageBpms[k], changes: Array.from({ length: 7 }, (_, i) => ({ result: i < n ? 'ok' : 'miss' })) })); ccScoreBpm()`);
        if (score([7, 7, 4]) !== 65 || score([7, 5, 7]) !== 70 || score([4, 4, 4]) !== 0 || score([6, 7, 3]) !== 65) flag(`${etag}: ccScoreBpm gave ${score([7, 7, 4])}/${score([7, 5, 7])}/${score([4, 4, 4])}/${score([6, 7, 3])}, expected 65/70/0/65`);
        /* Stop during round 2's count-in: round 1 is reported, round 2 (never played) is not. */
        run(`ccSetup('power'); ccPickProg(${e.idx}); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd(); ccFinish(false);`);
        const early = JSON.parse(run('JSON.stringify({ n: cc.changes.length, ok: cc.changes.filter(c => c.result === "ok").length, log: cc.stageLog.length })'));
        if (early.n !== 7 || early.ok !== 7 || early.log !== 1) flag(`${etag}: a Stop in round 2's count-in reports ${JSON.stringify(early)}, expected only round 1 (7 changes, 7 right)`);
        /* Another Start gives a clean slate (Again). */
        run(`cc.phase = 'setup'; ccPrepare(true);`);
        if (run('cc.stage') !== 0 || run('cc.stageLog.length') !== 0) flag(`${etag}: Again did not start from round 1 with nothing kept`);
        run(`ccStop(); cc = null;`);
      }
      /* Screens, both languages: setup (every speed), the play screen's "next:" on every beat, the done screen. */
      for (const lang of ['en', 'es']) {
        run(`setLang(${JSON.stringify(lang)})`);
        const nextWord = run(`t('games.common.next')`), lastOne = run(`t('games.cc.lastOne')`);
        const shownName = k => run(`pwChordName(${JSON.stringify(k)})`);
        for (const e of entries) {
          const etag = `${tag} ${e.chords.join('↔')} (${lang})`;
          const title = run(`t(${JSON.stringify(e.titleKey)})`);
          for (let r = 0; r < 3; r++) {
            run(`ccSetup('power'); cc.bpm = 60; ccPickRate(${r}); ccPickProg(${e.idx})`); song.setups++;
            const setup = bodies['cc-body'], flat = text('cc-body');
            const startLabel = run(`t('games.pw.ladder.start', { n: 3 })`);
            if (!setup.includes(`${startLabel}</button>`)) flag(`${etag}, speed ${r}: the Start button does not read "${startLabel}"`);
            if (!flat.includes(String(title).replace(/\s+/g, ' '))) flag(`${etag}: the setup does not show the song's name "${title}"`);
            const ladderLine = [1, 2, 3].map(n => run(`t('games.pw.ladder.roundBpm', { n: ${n}, bpm: ${[60, 65, 70][n - 1]} })`)).join(' · ');
            if (!flat.includes(ladderLine)) flag(`${etag}: the setup does not list the three tempos ("${ladderLine}")`);
            const boxes = (setup.match(/id="cc-dia-[^"]+"/g) || []);
            if (boxes.length !== 2) flag(`${etag}: the chart preview draws ${boxes.length} boxes, a switch has 2`);
            if (/A5o/.test(flat) || (e.shapes && e.shapes.A5o && !flat.includes(shownName('A5o').replace(/\s+/g, ' ')))) flag(`${etag}: the setup shows the key "A5o", or never names it "${shownName('A5o')}"`);
          }
          run(`ccSetup('power'); ccPickRate(2); ccPickProg(${e.idx}); ccPrepare(false); ccBeginStage(); cc.phase = 'play'; ccRenderPlay();`);
          const seq = Array.from({ length: 8 }, (_, k) => e.chords[k % 2]);
          for (let k = 0; k < 8; k++) {
            run(`ccBeatTick(${k})`);
            const hint = k + 1 < 8 ? songHint(seq[k], seq[k + 1], lang, e) : null;
            const wantTxt = k + 1 >= 8 ? lastOne : `${nextWord} ${shownName(seq[k + 1])} — ${hint}`;
            if (k + 1 < 8 && !hint) flag(`${etag}: no hint worked out for ${seq[k]} → ${seq[k + 1]}`);
            if (els['cc-next'].textContent !== wantTxt) flag(`${etag} chord ${k}: "next:" shows "${els['cc-next'].textContent}", the diagrams say "${wantTxt}"`);
            if (els['cc-chord'].dataset.key !== seq[k]) flag(`${etag} chord ${k}: the big chord's key is "${els['cc-chord'].dataset.key}", expected ${seq[k]}`);
            if (/A5o/.test(els['cc-next'].textContent)) flag(`${etag} chord ${k}: "next:" shows the key "A5o"`);
            if (k + 1 < 8) song.hints++;
          }
          if (/A5o/.test(bodies['cc-body'].replace(/\s(id|data-key|onclick)="[^"]*"/g, ''))) flag(`${etag}: the play screen shows the key "A5o" (outside ids)`);
          /* Done screen: three rounds, every change missed, then a round that hurt on one switch. */
          run(`cc.phase = 'play'; cc.stageLog = [60, 65, 70].map(b => ({ bpm: b, changes: Array.from({ length: 7 }, (_, i) => ({ from: cc.seq[i], to: cc.seq[i + 1], result: 'miss' })) })); cc.changes = cc.stageLog.reduce((a, sg) => a.concat(sg.changes), []); ccRenderDone();`); song.dones++;
          const doneHtml = bodies['cc-body'], doneText = text('cc-body');
          if (/A5o/.test(doneHtml.replace(/\s(id|data-key|onclick)="[^"]*"/g, ''))) flag(`${etag}: the done screen shows the key "A5o"`);
          if (e.shapes && e.shapes.A5o && !doneText.includes(shownName('A5o').replace(/\s+/g, ' '))) flag(`${etag}: the done screen never says "${shownName('A5o')}"`);
          const roundsHtml = (doneHtml.match(/<div class="cc-rounds">(.*?)<\/div>/) || [])[1] || '';
          if ((roundsHtml.match(/<span>/g) || []).length !== 3) flag(`${etag}: the done screen lists ${(roundsHtml.match(/<span>/g) || []).length} rounds, expected 3`);
        }
      }
    }
    /* 10. Recorded takes and the clearer feedback (2026-11-03). Power Chord Switch records a consented take like the Listening Coach and Note
       Runner: one capture for the WHOLE game (started once, in round 1), saved only when the game is played to the end, never in Change Up; the one-time
       question comes first and its answer starts the game; the rules accept the take id; the teacher console names the take and does not try to measure it.
       The done screen counts what went right and wrong, and every chip carries a symbol as well as a colour. */
    song.recChecks = 0;
    run(`globalThis.__saves = []; globalThis.__starts = 0; globalThis.__orig = { micRecStop, micRecSave, micRecStart, micRecShouldAsk, micRecAbort, micRecWanted };
      /* The stand-ins keep micRec honest: a stop after coachMicOff (which aborts) finds nothing to save. */
      micRecStart = (mode) => { __starts++; micRec = { live: true, mode, n: (globalThis.__recSec || 30), srcRate: 1 }; return true; };
      micRecStop = () => { const r = micRec; micRec = null; return r; };
      micRecAbort = () => { micRec = null; };
      micRecSave = (rec, meta) => { __saves.push(meta); };`);
    const take = (mode, finish) => {
      run(`micRec = null; __saves = []; __starts = 0; setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup(${JSON.stringify(mode)}); cc.micOn = true; ccPickRate(2); ccPickProg(${mode === 'power' ? SONGS[0].idx : 1}); cc.bpm = 60; ccPrepare(false); ccBeginStage();
        cc.phase = 'play'; cc.firstPlayAt = performance.now() - (globalThis.__playSec || 0) * 1000; cc.changes.forEach(c => { c.result = 'ok'; }); ${finish}`);
      song.recChecks++;
      return JSON.parse(run('JSON.stringify({ saves: __saves, starts: __starts })'));
    };
    const full = take('power', 'ccStageEnd(); cc.phase = "play"; cc.changes.forEach(c => { c.result = "ok"; }); ccStageEnd(); cc.phase = "play"; cc.changes.forEach(c => { c.result = "ok"; }); ccStageEnd();');
    if (full.starts !== 1) flag(`1ck: a three-round game started ${full.starts} captures, expected ONE for the whole game`);
    if (full.saves.length !== 1) flag(`1ck: a game played to the end saved ${full.saves.length} takes, expected 1`);
    else {
      const m = full.saves[0];
      if (m.fields.game !== 'pw' || JSON.stringify(m.fields.stageBpms) !== '[60,65,70]' || m.fields.bpm !== 60 || m.fields.progression !== SONGS[0].chords.join('-')) flag(`1ck: the saved take's fields are ${JSON.stringify(m.fields)}`);
      if (m.expected.length !== 21 || m.expected.some(e => !Number.isFinite(e.t) || !['ok', 'off', 'miss'].includes(e.verdict) || ![0, 1, 2].includes(e.stage))) flag(`1ck: the saved take lists ${m.expected.length} changes (expected 21, each with a time, a verdict and a round)`);
      if (!Array.isArray(m.events)) flag('1ck: the saved take has no events list');
    }
    if (full.saves.length === 1 && full.saves[0].fields.complete !== true) flag('1ck: a game played to the end is not marked complete:true in the saved take');
    /* Pitch readings in the take (2026-11-05): ccResolvePend keeps the readings a change's chord check had and ccRecMeta saves them, so the
       console can ask what "no readable pitch, no tick" would do to a take. The real ccResolvePend and ccRecMeta are run on three kinds of change
       per round (no strum in its window, a strum with no pitch read, a strum with four readings) and the saved take is read back: null, [] and
       the readings rounded to 2 places, in the right slots of all 21; no key missing (Firestore refuses undefined); the grading (no strum =
       miss, no pitch read = wrong chord since rule A, 2026-11-18: before, ok on timing alone). */
    song.readingChecks = 0;
    const rd = take('power', `const feed = [null, [], [45.123, 45.02, 45.98, 47.0]];
      for (let r = 0; r < 3; r++) {
        cc.phase = "play";
        cc.changes.forEach((c, i) => { c.result = null; c.readings = undefined; const f = feed[i % 3]; c.pend = f ? { t: 0, readings: f.slice() } : null; });
        ccStageEnd();
      }`);
    if (rd.saves.length !== 1) flag(`1ck: the readings take saved ${rd.saves.length} takes, expected 1`);
    else {
      const m = rd.saves[0];
      if (typeof m.fields.changeReadings !== 'string' || m.fields.changeReadings.length < 40) flag('1ck: the saved take does not say what its per-change readings mean (fields.changeReadings)');
      if (m.expected.length !== 21) flag(`1ck: the readings take lists ${m.expected.length} changes, expected 21`);
      m.expected.forEach((e, k) => {
        const kind = (k % 7) % 3;
        const want = kind === 0 ? null : kind === 1 ? [] : [45.12, 45.02, 45.98, 47];
        if (!Object.prototype.hasOwnProperty.call(e, 'readings')) { flag(`1ck: saved change ${k} has no readings key (undefined is refused by Firestore, null is not)`); return; }
        if (JSON.stringify(e.readings) !== JSON.stringify(want)) flag(`1ck: saved change ${k} (${['no strum', 'a strum, no pitch read', 'four readings'][kind]}) saved readings ${JSON.stringify(e.readings)}, expected ${JSON.stringify(want)}`);
        if (kind === 0 && e.verdict !== 'miss') flag(`1ck: saved change ${k} had no strum and is graded "${e.verdict}", expected miss`);
        if (kind === 1 && e.verdict !== 'off') flag(`1ck: saved change ${k} had a strum but no pitch read and is graded "${e.verdict}", expected off (rule A: no pitch is never the chord)`);
        if (kind === 2 && !['ok', 'off'].includes(e.verdict)) flag(`1ck: saved change ${k} had four readings and is graded "${e.verdict}"`);
        song.readingChecks++;
      });
    }
    /* Strum ratios (Jonathan's picks: 2.2 / 2.67 on 2026-11-05 from the 12 real takes, 1.8 / 2.19 on 2026-11-07 from 34): Power Chord Switch grades a strum with its OWN, stricter jump ratios
       (CC_POWER_ONSET_RATIO 1.8 / CC_POWER_HF_RATIO 2.19), Change Up and every other loop with the shared CHK_* ones (1.4 / 1.7). The real ccLoop is RUN
       on scripted frames (the level jumps by a factor over its smoothed level, on one channel at a time) in both games, just below and just above each
       threshold, and the saved take must say which ratios it was graded with (the console tells those takes from the older ones by it). */
    const cSrc2 = siteSource('coach.js', ROOT);
    const ratioConst = n => { const m = cSrc2.match(new RegExp('^const ' + n + '\\s*=\\s*([\\d.]+);', 'm')); return m ? Number(m[1]) : NaN; };
    const R = { cu: ratioConst('CHK_ONSET_RATIO'), cuHf: ratioConst('CHK_HF_RATIO'), pw: ratioConst('CC_POWER_ONSET_RATIO'), pwHf: ratioConst('CC_POWER_HF_RATIO') };
    if (R.pw !== 1.8 || R.pwHf !== 2.19 || R.cu !== 1.4 || R.cuHf !== 1.7) flag(`1ck: the strum ratios are Power Chord Switch ${R.pw} / ${R.pwHf}, shared ${R.cu} / ${R.cuHf}; pinned 1.8 / 2.19 and 1.4 / 1.7 (re-pin on purpose, with the real-take numbers in WORKFLOW.md)`);
    song.ratioChecks = 0;
    /* One run: a game started this way (mode, which entry, speed, round, recording or not), one frame whose level jumps by rJ (full band) and hJ (attack
       channel) over its smoothed level; did ccLoop log an onset? The ratios must not depend on how a game was started, so Power Chord Switch is run as a
       song switch (rounds 1, 2 and 3), as a pair, and as the computer's pick, at three speeds, each with a recording live and without (students who said
       no are not recorded), and Change Up as a pair and as the computer's pick at three speeds. The two lines that choose the ratios are also pinned by
       their text, so a ratio keyed on anything else cannot hide in a way none of these runs happens to reach. */
    const strumFires = (mode, prog, live, rJ, hJ, rate = 2, stage = 0) => JSON.parse(run(`(function(){
      const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pn: performance.now };
      try {
        micRec = null; setLang('en'); ccSetup(${JSON.stringify(mode)}); ccPickRate(${rate}); ccPickProg(${prog}); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.stage = ${stage};
        micRec = ${live ? "{ live: true, mode: 'pw', n: 1, srcRate: 1 }" : 'null'};
        cc.phase = 'play'; cc.smoothRms = 0.01; cc.smoothHf = 0.002; cc.lastOnsetT = -1e9; cc.listenStart = 0; cc.changes = [];
        coachAnalyser = {}; coachReadFrame = () => 0.01 * ${rJ}; coachHfRms = 0.002 * ${hJ}; coachOnsetAt = 5000; performance.now = () => 5000;
        __ccLoop();   // the real function: this stretch of the check runs with ccLoop stubbed out (saved as __ccLoop, put back below)
        return JSON.stringify(cc.lastOnsetT === 5000);
      } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; performance.now = keep.pn; micRec = null; cc = null; ccStop(); }
    })()`));
    const up = (x, d) => Math.round((x + d) * 100) / 100;
    // an onset needs the full-band jump over the full-band ratio OR the attack-channel jump over its ratio (the floors are far below these levels)
    const wantFire = (rJ, hJ, full, hf) => rJ > full || hJ > hf;
    // [full-band jump, attack-channel jump]: just below and just above each of the four thresholds, between the two games', and well above all
    const ratioCases = [[1.2, 1.2], [up(R.cu, -0.05), 1], [up(R.cu, 0.05), 1], [1, up(R.cuHf, -0.05)], [1, up(R.cuHf, 0.05)],
      [up(R.pw, -0.05), 1], [up(R.pw, 0.05), 1], [1, up(R.pwHf, -0.05)], [1, up(R.pwHf, 0.05)], [(R.cu + R.pw) / 2, (R.cuHf + R.pwHf) / 2], [3, 3]];
    // [entry index, recording live, speed index (0 every bar, 1 every 2 beats, 2 every beat), round 0..2, what it is]
    const pwStarts = [[SONGS[0].idx, true, 2, 0, 'a song switch, recording'], [SONGS[0].idx, false, 2, 0, 'a song switch, not recording'],
      [1, true, 2, 0, 'a pair, recording'], [1, false, 2, 0, 'a pair, not recording'], [0, true, 2, 0, "the computer's pick, recording"], [0, false, 2, 0, "the computer's pick, not recording"],
      [SONGS[0].idx, true, 2, 1, 'a song switch, round 2'], [SONGS[0].idx, true, 2, 2, 'a song switch, round 3'],
      [1, true, 0, 0, 'a pair, every bar'], [1, true, 1, 0, 'a pair, every 2 beats'], [0, true, 0, 0, "the computer's pick, every bar"]];
    const cuStarts = [[1, 2, 'a pair, every beat'], [1, 1, 'a pair, every 2 beats'], [1, 0, 'a pair, every bar'], [0, 2, "the computer's pick"]];
    for (const [rJ, hJ] of ratioCases) {
      const wantCu = wantFire(rJ, hJ, R.cu, R.cuHf), wantPw = wantFire(rJ, hJ, R.pw, R.pwHf);
      for (const [prog, rate, what] of cuStarts) {
        const gotCu = strumFires('open', prog, false, rJ, hJ, rate);
        if (gotCu !== wantCu) flag(`1ck: a strum that jumps the level ${rJ}x (full band) and ${hJ}x (attack channel) fires in Change Up (${what}): ${gotCu}, want ${wantCu} (ratios ${R.cu} / ${R.cuHf})`);
        song.ratioChecks++;
      }
      for (const [prog, live, rate, stage, what] of pwStarts) {
        const gotPw = strumFires('power', prog, live, rJ, hJ, rate, stage);
        if (gotPw !== wantPw) flag(`1ck: a strum that jumps the level ${rJ}x (full band) and ${hJ}x (attack channel) fires in Power Chord Switch (${what}): ${gotPw}, want ${wantPw} (ratios ${R.pw} / ${R.pwHf})`);
        song.ratioChecks++;
      }
    }
    // the two lines that choose the ratios, by their text: nothing else may decide it
    const ccLoopSrc = jsFunctionBody(cSrc2, 'ccLoop') || '';
    for (const line of ['const onsetRatio = ccIsPower() ? CC_POWER_ONSET_RATIO : CHK_ONSET_RATIO;', 'const hfRatio = ccIsPower() ? CC_POWER_HF_RATIO : CHK_HF_RATIO;'])
      if (!ccLoopSrc.includes(line)) flag(`1ck: ccLoop no longer chooses its strum ratios with exactly "${line}" (the game alone must decide; re-pin on purpose)`);
    /* The grid step cap (2026-11-07). Each strum ccLoop hears pulls the beat grid a quarter of the way to its nearest beat; uncapped, ONE stray sound
       half a beat off moved it by 749 ms at 10 BPM (125 ms at 60), so the highlight jumped and the "no strum by then" cut-off moved with it. It now moves
       CC_GRID_STEP_CAP_MS (60) at most, in both games. 60 comes from tools/grid-sim.mjs (the real ccLoop on 21,888 scripted games per version; WORKFLOW.md,
       "Grid step cap"): no cap leaves all grading alone; at 60 ms 72 wrong changes turned right and 4 right ones turned wrong. Here the real ccLoop is run: a stray sound just under half a beat off the
       grid, early and late, at several tempos and speeds in both games, must move the grid by min(cap, a quarter of its distance); a student really 150 ms late
       must still pull the grid to within 20 ms of that in 16 strums (a cap that is too small stops following a real player); one 300 ms late moves it exactly
       the cap on its first strum; and the console's replay (teacher.js micEvalTakePw) uses the cap each take saved (gridStepCapMs; none = uncapped). The 150-ms-late run catches a cap
       under about 8 ms; the pin on the number (60) is what holds the value. */
    song.gridChecks = 0;
    const GRID_CAP = Number((cSrc2.match(/^const CC_GRID_STEP_CAP_MS = (\d+);/m) || [])[1]);
    if (GRID_CAP !== 60) flag(`1ck: CC_GRID_STEP_CAP_MS is ${GRID_CAP}, pinned 60 (re-pin on purpose, with a tools/grid-sim.mjs run recorded in WORKFLOW.md)`);
    if (!/gridStepCapMs: CC_GRID_STEP_CAP_MS,/.test(jsFunctionBody(cSrc2, 'ccRecMeta') || '')) flag('1ck: ccRecMeta no longer saves "gridStepCapMs: CC_GRID_STEP_CAP_MS" in the take (the console replays the grid with it; a take without it is replayed uncapped)');
    if (!/const gridCap = num\(d\.gridStepCapMs\) && d\.gridStepCapMs >= 0 && d\.gridStepCapMs <= 10000 \? d\.gridStepCapMs : Infinity;/.test(siteSource('teacher.js', ROOT))) flag('1ck: teacher.js micEvalTakePw no longer takes its grid cap from the take (d.gridStepCapMs, none = uncapped), or reads it another way (re-pin on purpose)');
    if (!/cc\.gridOffset \+= Math\.max\(-CC_GRID_STEP_CAP_MS, Math\.min\(CC_GRID_STEP_CAP_MS, dev \* 0\.25\)\);/.test(ccLoopSrc)) flag('1ck: ccLoop no longer moves the grid with exactly "cc.gridOffset += Math.max(-CC_GRID_STEP_CAP_MS, Math.min(CC_GRID_STEP_CAP_MS, dev * 0.25));" (the only place it moves; re-pin on purpose)');
    // "the only place it moves": exactly one assignment to cc.gridOffset in ccLoop (a second, uncapped one for one speed, one kind of game or one round would pass the line pin above)
    { const nAssign = (ccLoopSrc.match(/cc\.gridOffset\s*[-+*\/]?=(?!=)/g) || []).length; if (nAssign !== 1) flag(`1ck: ccLoop assigns cc.gridOffset ${nAssign} times, expected exactly 1 (the capped line)`); }
    // the grid after each of these strums (played times in ms from the first beat), the real ccLoop, one frame per strum
    const gridRun = (mode, rate, bpm, played, real) => JSON.parse(run(`(function(){
      const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pn: performance.now, pr: coachPitchReadings };
      try {
        micRec = null; setLang('en'); ccSetup(${JSON.stringify(mode)}); ccPickRate(${rate}); ccPickProg(1); cc.bpm = ${bpm}; ccPrepare(false); ccBeginStage();
        cc.phase = 'play'; cc.listenStart = 0; cc.gridOffset = 0; ${real ? '' : 'cc.changes = [];'}
        coachPitchReadings = () => [];
        coachAnalyser = {}; coachHfRms = 0; const lat = coachMicLatencyMs(), out = [];
        for (const p of ${JSON.stringify(played)}){
          cc.smoothRms = 0.01; cc.smoothHf = 0; cc.lastOnsetT = -1e9;
          coachReadFrame = () => 0.05; coachOnsetAt = p + lat; performance.now = () => p + lat;
          __ccLoop();
          out.push(cc.gridOffset);
        }
        return JSON.stringify({ g: out, pend: cc.changes.filter(c => c.pend).length, pendBeats: cc.changes.filter(c => c.pend).map(c => c.beat) });
      } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; performance.now = keep.pn; coachPitchReadings = keep.pr; micRec = null; cc = null; ccStop(); }
    })()`));
    const gridAfter = (mode, rate, bpm, played) => gridRun(mode, rate, bpm, played, false).g;
    for (const [mode, rate, bpm] of [['power', 2, 10], ['power', 2, 30], ['power', 2, 60], ['power', 2, 140], ['power', 0, 10], ['power', 0, 60], ['power', 0, 140], ['power', 1, 10], ['power', 1, 60], ['open', 1, 40], ['open', 2, 40], ['open', 2, 60], ['open', 2, 140], ['open', 0, 40], ['open', 0, 140]]) {
      const beatMs = 60000 / bpm;
      for (const sign of [1, -1]) {
        const p = sign * 0.49 * beatMs, want = sign * Math.min(GRID_CAP, 0.25 * Math.abs(p));
        const got = gridAfter(mode, rate, bpm, [p])[0];
        if (!(Math.abs(got - want) < 0.01)) flag(`1ck: ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} at ${bpm} BPM (speed ${rate}): one stray sound ${sign > 0 ? 'late' : 'early'} by ${Math.round(Math.abs(p))} ms moved the grid ${Math.round(got * 10) / 10} ms, expected ${Math.round(want * 10) / 10} (a quarter of the way, never more than ${GRID_CAP})`);
        song.gridChecks++;
      }
    }
    /* The same stray sound with the round's real changes open: a change whose window holds it TAKES it (pend), which is the common case at "every beat" (about
       half of all stray sounds), and the grid must still move by the capped step, not the old one. (The first version of this block ran with no changes at all
       and could not see a break in that path: a reviewer's mutant that gave the uncapped step back on a taken strum stayed green.) The change under test is
       the one due at the beat nearest the stray: beat 3 at every beat (stray 0.49 beat before or after it), beat 4 at every bar. */
    for (const [mode, rate, bpm, nearBeat] of [['power', 2, 10, 3], ['power', 2, 30, 3], ['power', 2, 60, 3], ['power', 0, 10, 4], ['power', 0, 30, 4], ['power', 0, 60, 4], ['power', 1, 10, 4], ['power', 1, 60, 4], ['open', 1, 40, 4], ['open', 2, 40, 3], ['open', 2, 60, 3], ['open', 0, 40, 4], ['open', 0, 60, 4]]) {
      const beatMs = 60000 / bpm;
      for (const sign of [1, -1]) {
        const p = (nearBeat + sign * 0.49) * beatMs, want = sign * Math.min(GRID_CAP, 0.25 * 0.49 * beatMs);
        const r = gridRun(mode, rate, bpm, [p], true);
        // Change Up: that change alone takes it; Power Chord Switch (the span rule, coach-chords.js ccSpanRule): that change takes it, and so may the one before, whose span it is in too
        const takenHere = r.pendBeats.includes(nearBeat) && (mode === 'power' ? r.pend <= 2 : r.pend === 1);
        if (!takenHere) flag(`1ck: ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} at ${bpm} BPM (speed ${rate}): the stray sound ${sign > 0 ? 'after' : 'before'} beat ${nearBeat} was not taken by the change due there (${r.pend} open checks, on beats ${r.pendBeats.join(', ')}), so this run does not test the path it exists for`);
        if (!(Math.abs(r.g[0] - want) < 0.01)) flag(`1ck: ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} at ${bpm} BPM (speed ${rate}): a stray sound a change TOOK moved the grid ${Math.round(r.g[0] * 10) / 10} ms, expected ${Math.round(want * 10) / 10} (the cap applies to a taken strum too)`);
        song.gridChecks++;
      }
    }
    for (const mode of ['power', 'open']) {
      const late = Array.from({ length: 16 }, (_, k) => k * 1000 + 150);
      const g = gridAfter(mode, 2, 60, late);
      if (!(g[15] >= 130 && g[15] <= 150.01)) flag(`1ck: ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'}: a player 150 ms late on every beat has the grid at ${Math.round(g[15] * 10) / 10} ms after 16 strums, expected 130 to 150 (the cap must not stop it following a real player)`);
      const far = gridAfter(mode, 2, 60, [300])[0];
      if (!(Math.abs(far - GRID_CAP) < 0.01)) flag(`1ck: ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'}: a first strum 300 ms late moved the grid ${Math.round(far * 10) / 10} ms, expected exactly the cap, ${GRID_CAP}`);
      song.gridChecks += 2;
    }
    /* ── 1du. Which strum decides a change (2026-11-13; Power Chord Switch reworked 2026-11-14) ───────────────
       CHANGE UP: the strum NEAREST the change decides it. Until 2026-11-13 the FIRST sound inside a change's window (half a beat each side)
       decided it, and at slow tempos in a loud room that was mostly a neighbour or the old chord still ringing (tools/mic-sim/change-window.mjs:
       at 30 BPM and under, 98 of 120 heard changes on the 33 real takes). ccLoop lets a closer sound replace the one being checked or already
       checked, and HOLDS the verdict (ccHoldFinal) until no closer one can come. The real ccLoop is run here on scripted frames, the change under
       test being the third one, with pitch readings of the new chord's tones ("new") or only the old chord's own tones ("old", which the
       chord-tone vote marks wrong):
         A  the old chord 0.8 window early, then the new one on time: right, never shown before the change (the first-strum rule said wrong)
         B  the new chord on time, then the old one 0.8 window late: right (a "farthest wins" slip says wrong)
         C  the new chord alone, 0.6 window early: right, shown no sooner than 0.6 window after the change (grid moves aside, +-100 ms)
         D  C Stopped 400 ms after that strum, where the hold is still waiting (0.6 window > 450 ms): nothing shown before the Stop, right after
            it (ccFinish finishes the hold; a lost hold would be "no strum")
         E  the old chord 0.7 window early, then the Stop click 0.1 window early (closer, so it takes the change) and ccFinish 100 ms later: the
            click is dropped (the last sound within 300 ms of the Stop) and the old chord's held verdict stands: wrong (review R1-1; where the
            old chord's check had ended before the click, 0.6 window > 400 ms). Since rule A (2026-11-18) the click carries a reading of the new
            chord (still ringing): a click with no pitch is never right, so it would prove nothing
         F  E on the LAST change with the new chord: the game counts as finished (every change graded, checked or held) and awards XP once
       Change Up every bar at 40 and 60, every beat at 90.
       POWER CHORD SWITCH (2026-11-14, Jonathan: "it should say correct for the right chord played at any time before the switch"): ANY strum
       from `win` before the change (the early allowance) to the next change that reads as the new chord makes it right at once; wrong / no
       strum only when that span ends (coach-chords.js ccSpanRule). Same harness, every beat at 15, 30 and 60 BPM and every bar at 30; the
       span after the change is bpc beats:
         P1  the old chord 0.8 window early, then the new one on time: right, shown after the new strum (the old one went to the change before)
         P2  the new chord on time, then the old one 0.8 window late: right, and it stays right
         P3  the new chord alone, 0.6 window early (the early allowance): right, shown about 340 ms after the strum, before the change
         P4  the new chord alone at 0.9 of the span (late, still in it): right
         P5  the old chord 0.1 window after the change, then the new one at 0.7 of the span: nothing shown in between (no wrong chord locked
             while the span is open), then right
         P6  the old chord alone 0.1 window after the change: wrong chord, shown only when the span ends (+-100 ms)
         P7  nothing played: no strum, shown when the span ends
         P8  ONE strum that reads as both chords (4 readings, 2 of each; until rule A, 2026-11-18, a strum with no pitch) 0.5 window before
             the change, the change before still open: it goes to that earlier change (right) and not to this one too (no strum): one strum is
             never right for two changes
         P9  the NEW chord 0.5 window early, the change before still open: right here, and it does not make the change before wrong (no strum)
         P10 the old chord 0.1 window after the change, Stopped 500 ms after it (the span still open): nothing shown before the Stop, wrong after
         P11 the old chord 0.2 window after the change, then the Stop click 0.3 window after it (dropped by ccFinish): wrong (the real strum's
             held verdict outlives the dropped click; where 0.1 window gives its check 3 readings, 0.1 window > 170 ms). The click carries a
             reading of the new chord (rule A, as E)
         P12 P11 on the LAST change with the new chord (the click 200 ms after the strum, so its check has readings): right, the game counts as
             finished and awards XP once
         P13 at 15 BPM: the old chord 200 ms after the change, +5 pressed 500 ms after it, the new chord at 0.8 of the new span: right
         P14 a Stop click 0.3 window before the change (in its span and the one before's), carrying a reading of the new chord: dropped from
             both, neither is right
         P15 the new chord 0.3 window early, the change before not played: the big line ends on this change's tick, not the older "–"
         P16 Again after a round shown to its last change: the first change's tick shows (the big line starts afresh each round) */
    song.pickChecks = 0;
    /* o: last (the change under test is the round's last, else the third), stopAt (ms from the change's time at the start, window units in
       stopWin), stopAfterFirst (ms after the first strum), finishLag (ms from the stop to ccFinish's clock, 400), press { ms, d } (ccLiveBpm(d)
       that many ms from the change), until (ms after the change to run to, else window + 800), probe (ms from the change: the result then).
       A strum is { at (window units), gap (units of the span, bpc beats), ms, tones: new / old / none, afterPress (placed from the change's
       time after the press), n (how many pitch readings, 5; tones mix = new, old, new, old ...) }. Also returned: prev, the result of the change
       before; gap, the span in ms. */
    const pickRun = (mode, rate, bpm, strums, o = {}) => JSON.parse(run(`(function(){
      const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pn: performance.now, pr: coachPitchReadings, ax: awardArcadeXp };
      try {
        micRec = null; setLang('en'); ccSetup(${JSON.stringify(mode)}); ccPickRate(${rate}); ccPickProg(1); cc.bpm = ${bpm}; ccPrepare(false); ccBeginStage();
        cc.phase = 'play'; cc.listenStart = 0; cc.gridOffset = 0; cc.lastPitchT = 0;
        coachAnalyser = {}; coachHfRms = 0; const lat = coachMicLatencyMs();
        let xp = 0; awardArcadeXp = () => { xp++; };
        const o = ${JSON.stringify(o)}, K = o.last ? cc.changes.length - 1 : 2, c = cc.changes[K];
        const winOf = () => Math.min(cc.beatMs * cc.bpc * 0.5, Math.max(220, cc.beatMs * 0.5)), dueOf = () => cc.listenStart + c.beat * cc.beatMs;
        let T = dueOf(), win = winOf();
        const T0 = T, win0 = win;
        const nw = cc.classes[c.to], od = cc.classes[c.from].filter(x => nw.indexOf(x) < 0);
        const S = [], reads = [];
        const add = s => {
          const p = T + (s.at || 0) * win + (s.gap || 0) * cc.bpc * cc.beatMs + (s.ms || 0);
          S.push(p); S.sort((a, b) => a - b);
          /* tones: new / old (the change's new chord, the old chord's own tones), mix (new, old, new, old ...), none (no pitch); n: how many readings (5) */
          if (s.tones !== 'none') { const tones = s.tones === 'new' ? nw : s.tones === 'old' ? od : null; [80, 120, 160, 220, 280].slice(0, s.n || 5).forEach((d, j) => reads.push({ t: p + lat + d, midi: 48 + (tones ? tones[j % tones.length] : j % 2 ? od[(j >> 1) % od.length] : nw[(j >> 1) % nw.length]) })); }
          reads.sort((a, b) => a.t - b.t);
        };
        const plan = ${JSON.stringify(strums)};
        plan.filter(s => !s.afterPress).forEach(add);
        const first = S[0];
        coachPitchReadings = (since, from) => reads.filter(r => r.t > since && r.t >= from && r.t <= performance.now());
        let firstAt = null, pressed = !o.press, probe;
        const frame = (t, onset) => {
          cc.smoothRms = onset ? 0.01 : 1; if (onset) cc.lastOnsetT = -1e9;
          coachReadFrame = () => 0.05; coachOnsetAt = t + lat; performance.now = () => t + lat;
          __ccLoop();
          if (firstAt === null && cc.changes[K].result !== null) firstAt = t - T;
          if (o.probe != null && probe === undefined && t >= T + o.probe) probe = cc.changes[K].result;
        };
        const stop = o.stopAfterFirst != null ? first + o.stopAfterFirst : o.stopAt != null || o.stopWin != null ? T0 + (o.stopWin || 0) * win0 + (o.stopAt || 0) : null;
        let t = T - win - 200;
        for (; stop != null ? t <= stop : t <= T + (o.until != null ? o.until : win + 800); t += 20){
          if (!pressed && t >= T0 + o.press.ms){ performance.now = () => t + lat; ccLiveBpm(o.press.d); pressed = true; T = dueOf(); win = winOf(); plan.filter(s => s.afterPress).forEach(add); }
          while (S.length && S[0] <= t) frame(S.shift(), true);
          frame(t, false);
        }
        const before = cc.changes[K].result;
        if (stop != null){ performance.now = () => t + lat + (o.finishLag == null ? 400 : o.finishLag); ccFinish(false); }
        return JSON.stringify({ result: cc.changes[K].result, before, firstAt, win: win0, gap: cc.bpc * cc.beatMs, xp, moved: Math.round(T - T0), prev: cc.changes[K - 1].result, probe: probe === undefined ? 'unset' : probe,
          big: (document.getElementById('cc-last') || {}).textContent || '', okLine: globalThis.t('games.pw.last.ok', { chord: pwChordName(c.to) }) });   /* globalThis.t: the loop's own t is its clock */
      } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; performance.now = keep.pn; coachPitchReadings = keep.pr; awardArcadeXp = keep.ax; micRec = null; cc = null; ccStop(); }
    })()`));
    /* RULE A (2026-11-18, Jonathan; coach-core.js coachToneCredit, coach-chords.js ccToneOk): a strum with no pitch reading is never the
       chord, and one with 1 or 2 readings counts only when at least half of them are the new chord's notes; 3+ keep the chord-tone vote.
       Before it, under 3 readings passed on timing alone. Each case is one strum 30 ms after the change, in both games (1ew prints the count). */
    const RULE_A = [['none', 5, 'off', 'a strum with no pitch reading'], ['new', 1, 'ok', 'one reading of the new chord'], ['old', 1, 'off', "one reading of the old chord's own tones"],
      ['mix', 2, 'ok', 'two readings, one of the new chord and one of the old'], ['old', 2, 'off', "two readings of the old chord's own tones"]];
    song.ruleA = 0;
    for (const [mode, rate, bpm] of [['open', 0, 40], ['open', 0, 60], ['open', 2, 90]]) {
      const tag = `1du: Change Up at ${bpm} BPM (speed ${rate})`;
      const a = pickRun(mode, rate, bpm, [{ at: -0.8, tones: 'old' }, { at: 0, ms: 30, tones: 'new' }]);
      if (a.result !== 'ok' || a.firstAt == null || a.firstAt < 0) flag(`${tag}: the old chord 0.8 window early then the new one on time gave "${a.result}" shown ${a.firstAt} ms from the change, expected "ok" shown after it (the strum nearest the change decides it)`);
      const b = pickRun(mode, rate, bpm, [{ at: 0, ms: 30, tones: 'new' }, { at: 0.8, tones: 'old' }]);
      if (b.result !== 'ok') flag(`${tag}: the new chord on time then the old one 0.8 window late gave "${b.result}", expected "ok" (the nearer strum decides)`);
      const c = pickRun(mode, rate, bpm, [{ at: -0.6, tones: 'new' }]);
      if (c.result !== 'ok' || c.firstAt == null || Math.abs(c.firstAt - 0.6 * c.win) > 100) flag(`${tag}: the new chord alone 0.6 window early gave "${c.result}" shown ${c.firstAt} ms after the change, expected "ok" shown about ${Math.round(0.6 * c.win)} ms after it (held until no closer strum can come)`);
      song.pickChecks += 3;
      if (0.6 * c.win > 450) {
        const d = pickRun(mode, rate, bpm, [{ at: -0.6, tones: 'new' }], { stopAfterFirst: 400 });
        if (d.before !== null || d.result !== 'ok') flag(`${tag}: Stopped 400 ms after a strum 0.6 window early, the change showed "${d.before}" before the Stop and "${d.result}" after, expected nothing, then "ok" (ccFinish must finish a held verdict)`);
        song.pickChecks++;
      }
      if (0.6 * c.win > 400) {
        const e = pickRun(mode, rate, bpm, [{ at: -0.7, tones: 'old' }, { at: -0.1, tones: 'new' }], { stopWin: -0.1, stopAt: 40, finishLag: 100 });
        if (e.result !== 'off') flag(`${tag}: the old chord 0.7 window early, then a Stop click 0.1 window early that took the change (the new chord still ringing in it) and was dropped, gave "${e.result}", expected "off" (the held verdict of the real strum must outlive the dropped click)`);
        song.pickChecks++;
      }
      const f = pickRun(mode, rate, bpm, [{ at: -0.7, tones: 'new' }, { at: -0.1, tones: 'none' }], { last: true, stopWin: -0.1, stopAt: 40, finishLag: 100 });
      if (f.result !== 'ok' || f.xp !== 1) flag(`${tag}: the LAST change strummed right 0.7 window early, then the Stop click: the change came out "${f.result}" and XP was awarded ${f.xp} times, expected "ok" and once (a held last change still finishes the game)`);
      song.pickChecks++;
      for (const [tones, n, want, what] of RULE_A) {
        const a = pickRun(mode, rate, bpm, [{ at: 0, ms: 30, tones, n }]);
        if (a.result !== want) flag(`1ew: Change Up at ${bpm} BPM (speed ${rate}): ${what}, on time, gave "${a.result}", expected "${want}" (rule A: no pitch is never the chord; 1 or 2 readings must be half the new chord's notes)`);
        song.ruleA++;
      }
    }
    for (const [rate, bpm] of [[2, 15], [2, 30], [2, 60], [0, 30]]) {
      const tag = `1du: Power Chord Switch at ${bpm} BPM (speed ${rate})`;
      const G = pickRun('power', rate, bpm, [], { until: 0 }).gap, U = G + 400;   // U: run on past the span's end
      const R = (strums, o = {}) => pickRun('power', rate, bpm, strums, Object.assign({ until: U }, o));
      const p1 = R([{ at: -0.8, tones: 'old' }, { at: 0, ms: 30, tones: 'new' }]);
      if (p1.result !== 'ok' || p1.firstAt == null || p1.firstAt < 30) flag(`${tag}: P1 the old chord 0.8 window early then the new one on time gave "${p1.result}" shown ${p1.firstAt} ms from the change, expected "ok" shown after the new strum`);
      const p2 = R([{ at: 0, ms: 30, tones: 'new' }, { at: 0.8, tones: 'old' }]);
      if (p2.result !== 'ok') flag(`${tag}: P2 the new chord on time then the old one 0.8 window late gave "${p2.result}", expected "ok" (a right change stays right)`);
      const p3 = R([{ at: -0.6, tones: 'new' }]);
      const p3want = -0.6 * p3.win + 340;
      if (p3.result !== 'ok' || p3.firstAt == null || Math.abs(p3.firstAt - p3want) > 60) flag(`${tag}: P3 the new chord alone 0.6 window early (the early allowance) gave "${p3.result}" shown ${p3.firstAt} ms from the change, expected "ok" shown about ${Math.round(p3want)} ms from it (340 ms after the strum)`);
      const p4 = R([{ gap: 0.9, tones: 'new' }]);
      if (p4.result !== 'ok') flag(`${tag}: P4 the new chord alone at 0.9 of the span (${Math.round(0.9 * G)} ms late) gave "${p4.result}", expected "ok" (timing is not graded)`);
      const p5 = R([{ at: 0.1, tones: 'old' }, { gap: 0.7, tones: 'new' }], { probe: Math.round(0.7 * G) - 10 });
      if (p5.probe !== null || p5.result !== 'ok') flag(`${tag}: P5 the old chord 0.1 window after the change, then the new one at 0.7 of the span: "${p5.probe}" just before the new strum and "${p5.result}" after, expected nothing, then "ok" (a wrong chord must not lock while the span is open)`);
      const p6 = R([{ at: 0.1, tones: 'old' }]);
      if (p6.result !== 'off' || p6.firstAt == null || Math.abs(p6.firstAt - G) > 100) flag(`${tag}: P6 the old chord alone after the change gave "${p6.result}" shown ${p6.firstAt} ms from the change, expected "off" shown when the span ends (${Math.round(G)} ms)`);
      const p7 = R([]);
      if (p7.result !== 'miss' || p7.firstAt == null || Math.abs(p7.firstAt - G) > 100) flag(`${tag}: P7 nothing played gave "${p7.result}" shown ${p7.firstAt} ms from the change, expected "miss" shown when the span ends (${Math.round(G)} ms)`);
      const p8 = R([{ at: -0.5, tones: 'mix', n: 4 }]);
      if (p8.prev !== 'ok' || p8.result !== 'miss') flag(`${tag}: P8 one strum that reads as both chords (4 readings, 2 of each) 0.5 window before the change gave the change before "${p8.prev}" and this one "${p8.result}", expected "ok" and "miss" (one strum is right for one change at most, the earliest)`);
      const p9 = R([{ at: -0.5, tones: 'new' }]);
      if (p9.result !== 'ok' || p9.prev !== 'miss') flag(`${tag}: P9 the new chord 0.5 window early gave this change "${p9.result}" and the change before "${p9.prev}", expected "ok" and "miss" (an early strum of the next chord never makes the current one wrong)`);
      song.pickChecks += 9;
      // P15 (review R1-1): the change before is finished when its span ends, which comes after this change's early tick: the big line must stay on the tick
      const p15 = R([{ at: -0.3, tones: 'new' }]);
      if (p15.result !== 'ok' || p15.big !== p15.okLine) flag(`${tag}: P15 the new chord 0.3 window early, the change before not played: this change "${p15.result}" and the big line ends on "${p15.big}", expected "ok" and "${p15.okLine}" (an older change's result must not cover a newer tick)`);
      // P14 (review R1-3): a Stop click inside TWO open spans (the change before is still open) is dropped from both: neither change is right
      const p14 = pickRun('power', rate, bpm, [{ at: -0.3, tones: 'new' }], { stopWin: -0.3, stopAt: 20, finishLag: 100 });
      if (p14.result === 'ok' || p14.prev === 'ok') flag(`${tag}: P14 a Stop click 0.3 window before the change, in this change's and the one before's span, gave "${p14.prev}" / "${p14.result}", expected neither "ok" (ccFinish must drop every check of the click)`);
      song.pickChecks += 2;
      const p10 = pickRun('power', rate, bpm, [{ at: 0.1, tones: 'old' }], { stopAfterFirst: 500 });
      if (p10.before !== null || p10.result !== 'off') flag(`${tag}: P10 Stopped 500 ms after the old chord, its span still open: "${p10.before}" before the Stop and "${p10.result}" after, expected nothing, then "off" (ccFinish must finish a held wrong chord)`);
      song.pickChecks++;
      if (0.1 * p1.win > 170) {
        const p11 = pickRun('power', rate, bpm, [{ at: 0.2, tones: 'old' }, { at: 0.3, tones: 'new' }], { stopWin: 0.3, stopAt: 40, finishLag: 100 });
        if (p11.result !== 'off') flag(`${tag}: P11 the old chord 0.2 window after the change, then a Stop click 0.3 window after it that was dropped, gave "${p11.result}", expected "off" (the real strum's held verdict must outlive the dropped click)`);
        song.pickChecks++;
      }
      // the click 200 ms after the strum: since rule A the strum needs a pitch reading (the first comes 80 ms after it) before the click finishes its check
      const p12 = pickRun('power', rate, bpm, [{ at: 0.2, tones: 'new' }, { at: 0.2, ms: 200, tones: 'none' }], { last: true, stopWin: 0.2, stopAt: 240, finishLag: 100 });
      if (p12.result !== 'ok' || p12.xp !== 1) flag(`${tag}: P12 the LAST change strummed right, then the Stop click: the change came out "${p12.result}" and XP was awarded ${p12.xp} times, expected "ok" and once (the game counts as finished)`);
      song.pickChecks++;
      for (const [tones, n, want, what] of RULE_A) {
        const a = R([{ at: 0, ms: 30, tones, n }]);
        if (a.result !== want) flag(`1ew: Power Chord Switch at ${bpm} BPM (speed ${rate}): ${what}, on time and nothing after it in the span, gave "${a.result}", expected "${want}" (rule A: no pitch is never the chord; 1 or 2 readings must be half the new chord's notes)`);
        song.ruleA++;
      }
      // a strum with no pitch never locks the change: the new chord later in the span is still right
      const a6 = R([{ at: 0, ms: 30, tones: 'none' }, { gap: 0.7, tones: 'new' }], { probe: Math.round(0.7 * G) - 10 });
      if (a6.probe !== null || a6.result !== 'ok') flag(`1ew: Power Chord Switch at ${bpm} BPM (speed ${rate}): a strum with no pitch on time, then the new chord at 0.7 of the span: "${a6.probe}" before the new strum and "${a6.result}" after, expected nothing, then "ok"`);
      song.ruleA++;
    }
    {
      const g = pickRun('power', 2, 15, [{ ms: 200, tones: 'old' }, { afterPress: true, gap: 0.8, tones: 'new' }], { press: { ms: 500, d: 5 }, until: 5000 });
      if (g.result !== 'ok' || g.moved === 0) flag(`1du: Power Chord Switch at 15 BPM: P13 the old chord 200 ms after the change, +5 pressed 500 ms after it (the change moved ${g.moved} ms), the new chord at 0.8 of the new span gave "${g.result}", expected "ok"`);
      song.pickChecks++;
      /* P16 (review R2): the big line's "newest change shown" starts again with each round (ccBeginStage resets cc.lastShown): after a round shown to its
         last change (no strum heard), Again's first change must still show its tick. */
      const again = JSON.parse(run(`(function(){
        try {
          micRec = null; setLang('en'); ccSetup('power'); ccPickRate(2); ccPickProg(1); cc.bpm = 30; ccPrepare(false); ccBeginStage();
          cc.changes.forEach((c, i) => { c.result = i === cc.changes.length - 1 ? 'miss' : 'ok'; ccChipRefresh(i); });   /* ends on a "no strum" line, so a stale line cannot read like the tick */
          ccPrepare(true); ccBeginStage();
          const c = cc.changes[0]; c.result = 'ok'; ccChipRefresh(0);
          return JSON.stringify({ big: (document.getElementById('cc-last') || {}).textContent || '', want: t('games.pw.last.ok', { chord: pwChordName(c.to) }) });
        } finally { micRec = null; cc = null; ccStop(); }
      })()`));
      if (again.big !== again.want) flag(`1du: Power Chord Switch: P16 after a round shown to its last change, Again's first change came out right but the big line reads "${again.big}", expected "${again.want}" (ccBeginStage must start the big line afresh)`);
      song.pickChecks++;
    }
    if (full.saves.length === 1 && full.saves[0].fields.changePick !== 'span') flag(`1du: the saved take says changePick ${JSON.stringify(full.saves[0].fields.changePick)}, want "span" (the console judges a take by the rule it names: span, nearest, or none = the first strum)`);
    if (full.saves.length === 1 && full.saves[0].fields.toneRule !== 'pitch') flag(`1ew: the saved take says toneRule ${JSON.stringify(full.saves[0].fields.toneRule)}, want "pitch" (rule A: the console and tools/mic-sim replay a take under the chord check it was graded with; none = under 3 readings passed on timing alone)`);
    if (full.saves.length === 1 && full.saves[0].fields.chordCheck !== 'fit') flag(`1gi: the saved take says chordCheck ${JSON.stringify(full.saves[0].fields.chordCheck)}, want "fit" (the whole-strum check, coach-opencheck.js ocPowerOk: tools/mic-sim replay a take under the chord check it was graded with)`);
    /* 1ew. RULE A: the shared helper and the two other games that call it (2026-11-18, Jonathan). coachToneCredit (coach-core.js) against the
       rule written out here, for every list of 0, 1 or 2 pitch classes (157) and three chords (F5, G5, C major): no reading = false, 1 or 2 =
       at least half chord tones; 3 to 6 readings = null (the game's own vote decides). The Listening Coach's chord mode through the real
       coachMatchEvent, a one-slot round: every list of 0 to 3 readings (1,885) gives the slot the verdict the 20% vote gave it before rule A (the
       slot verdicts do not change); and the real coachScorePitch on rounds of unclear strums: level 1 when the unclear strums had no pitch or 1-2
       readings off the chord, level 2 when they are the vote's grey zone (6 readings, one a chord tone), the same "notes not clear" sentence
       either way, and a round only half unclear keeps its ratio (Great). Note Runner's chord notes through the real nrFinalizeEvent: every list
       of 0 to 3 readings (1,885) is right exactly when the 20% vote with Note Runner's 2-reading floor said so (no change there either; its
       half credit is a timing reward and never counts in the accuracy). */
    song.ruleAHelper = 0; song.ruleACoach = 0; song.ruleANr = 0;
    {
      const lists = [[]];
      for (let a = 0; a < 12; a++) { lists.push([a]); for (let b = 0; b < 12; b++) lists.push([a, b]); }
      const chords = [[5, 0], [7, 2], [0, 4, 7]];
      const got = JSON.parse(run(`JSON.stringify(${JSON.stringify(lists)}.map(l => ${JSON.stringify(chords)}.map(w => coachToneCredit(l, w))))`));
      lists.forEach((l, i) => chords.forEach((w, k) => {
        const want = l.length === 0 ? false : l.filter(c => w.includes(c)).length * 2 >= l.length;
        if (got[i][k] !== want) flag(`1ew: coachToneCredit(${JSON.stringify(l)}, ${JSON.stringify(w)}) gave ${JSON.stringify(got[i][k])}, rule A says ${want} (no reading is never the chord; 1 or 2 must be at least half chord tones)`);
        song.ruleAHelper++;
      }));
      const many = [[0, 4, 7], [1, 2, 3], [0, 1, 2, 3], [5, 5, 5, 5, 5], [0, 1, 2, 3, 5, 6]];
      JSON.parse(run(`JSON.stringify(${JSON.stringify(many)}.map(l => coachToneCredit(l, [0, 4, 7])))`)).forEach((v, i) => {
        if (v !== null) flag(`1ew: coachToneCredit with ${many[i].length} readings gave ${JSON.stringify(v)}, want null (3 or more: the game's own chord-tone vote decides)`);
        song.ruleAHelper++;
      });
      // the Coach, chord mode: one slot of C, an event exactly on its beat with these readings
      const lists3 = lists.slice();
      for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) for (let c = 0; c < 12; c++) lists3.push([a, b, c]);
      const states = JSON.parse(run(`(function(){
        const keep = coach;
        try {
          return JSON.stringify(${JSON.stringify(lists3)}.map(l => {
            coach = { mode: 'chords', phase: 'listening', listenStart: 0, gridOffset: 0, beatMs: 1000, pulseStreak: 0, pulseMuted: true, lastMatchT: 0, events: [],
              slots: [{ state: 'pending', classes: [0, 4, 7], label: 'C', chordName: 'C', midi: 48 }] };
            coachMatchEvent({ t: 0, midi: null, devMs: null, slot: -1, readings: l.map(c => 48 + c), classes: l });
            return coach.slots[0].state;
          }));
        } finally { coach = keep; }
      })()`));
      lists3.forEach((l, i) => {
        const n = l.length, share = n ? l.filter(c => [0, 4, 7].includes(c)).length / n : 0;
        const want = n < 1 ? 'dim' : share >= 0.20 ? 'ok' : share <= 0.10 && n >= 3 ? 'wrong' : 'dim';
        if (states[i] !== want) flag(`1ew: the Listening Coach (chords) gave a strum with readings ${JSON.stringify(l)} on a C slot "${states[i]}"; the 20% vote gave "${want}" before rule A, and rule A changes no slot verdict there`);
        song.ruleACoach++;
      });
      // coachScorePitch on ten-slot chord rounds: [what, slots as [state, readings (pitch classes)] x count]
      const R10 = (...parts) => parts.flatMap(([k, st, cls]) => Array.from({ length: k }, () => [st, cls]));
      const grey = [0, 1, 2, 3, 5, 6];
      const rounds = [
        ['10 unclear strums with no pitch (desk taps, muted strums)', R10([10, 'dim', []]), 1],
        ['10 unclear strums with one reading off the chord', R10([10, 'dim', [1]]), 1],
        ['10 unclear strums with two readings off the chord', R10([10, 'dim', [1, 2]]), 1],
        ['10 unclear strums in the vote\'s grey zone (6 readings, one a chord tone)', R10([10, 'dim', grey]), 2],
        ['7 unclear with no pitch and 3 right', R10([7, 'dim', []], [3, 'ok', [0, 4, 7]]), 2],
        ['9 unclear with no pitch and 1 right', R10([9, 'dim', []], [1, 'ok', [0, 4, 7]]), 2],
        ['7 unclear with no pitch and 3 wrong', R10([7, 'dim', []], [3, 'wrong', [1, 2, 3]]), 1],
        ['7 unclear in the grey zone and 3 right', R10([7, 'dim', grey], [3, 'ok', [0, 4, 7]]), 2],
        ['4 unclear in the grey zone, 4 with no pitch and 2 right', R10([4, 'dim', grey], [4, 'dim', []], [2, 'ok', [0, 4, 7]]), 2],
        ['4 unclear in the grey zone, 5 with no pitch and 1 wrong', R10([4, 'dim', grey], [5, 'dim', []], [1, 'wrong', [1, 2, 3]]), 1]];
      const half = R10([5, 'dim', []], [5, 'ok', [0, 4, 7]]);
      const scored = JSON.parse(run(`(function(){
        const keep = coach;
        try {
          setLang('en');
          const one = sl => { coach = { mode: 'chords', phase: 'done', beatMs: 1000, slots: sl.map(([st, cls]) => ({ state: st, classes: [0, 4, 7], label: 'C', midi: 48, hit: { classes: cls, readings: cls.map(c => 48 + c) } })) }; const r = coachScorePitch(); return { level: r.level, sentence: r.sentence }; };
          return JSON.stringify({ rounds: ${JSON.stringify(rounds.map(r => r[1]))}.map(one), half: one(${JSON.stringify(half)}), dimLine: t('coach.crit.pitch.dimChords'), noneLine: t('coach.crit.pitch.dimChordsNone') });
        } finally { coach = keep; }
      })()`));
      rounds.forEach(([what, , want], i) => {
        const r = scored.rounds[i];
        const wantLine = want === 2 ? scored.dimLine : scored.noneLine;   // level 2 "I mostly scored your timing"; level 1 "the chord sound gets no credit"
        if (r.level !== want || r.sentence !== wantLine) flag(`1ew: the Listening Coach (chords), ${what}: the right-chord score is level ${r.level} saying "${r.sentence}", want level ${want} saying "${wantLine}" (rule A: an unclear strum with no pitch, or 1-2 readings off the chord, earns no credit; one right strum keeps level 2, as melody's quietMost)`);
        song.ruleACoach++;
      });
      if (scored.half.level !== 3) flag(`1ew: the Listening Coach (chords), 5 unclear strums with no pitch and 5 right: level ${scored.half.level}, want 3 (a round under 60% unclear keeps its ratio of the strums it could read, as before rule A)`);
      song.ruleACoach++;
      // Note Runner: one chord note (E5: E and B), one event exactly on it with these readings
      const nrOk = JSON.parse(run(`(function(){
        const keep = nr;
        try {
          const off = nrOffset();
          return JSON.stringify(${JSON.stringify(lists3)}.map(l => {
            const n = { t: 1000, midi: 40, chord: true, name: 'E5', result: null };
            nr = { phase: 'play', pendings: [{ t: 1000 + off, at: 1000 + off, readings: l.map(c => 48 + c) }], evLog: null, listenStart: 0, goodMs: 180, perfectMs: 60,
              playable: [n], notes: [n], els: [], errs: [], score: 0, combo: 0, missStreak: 0, maxCombo: 0, looks: [], timeouts: [], raceSlip: 0 };
            nrFinalizeEvent();
            return n.result;
          }));
        } finally { nr = keep; }
      })()`));
      lists3.forEach((l, i) => {
        const n = l.length, want = n >= 2 && l.filter(c => c === 4 || c === 11).length / n >= 0.20;
        const right = nrOk[i] === 'perfect' || nrOk[i] === 'good';
        if (right !== want || !['perfect', 'good', 'pitch'].includes(nrOk[i])) flag(`1ew: Note Runner graded an E5 strum with readings ${JSON.stringify(l)} "${nrOk[i]}"; the 20% vote with its 2-reading floor says ${want ? 'right' : 'not right (half credit)'}, and rule A changes nothing there`);
        song.ruleANr++;
      });
    }
    if (full.saves.length === 1 && full.saves[0].fields.gridStepCapMs !== GRID_CAP) flag(`1ck: the saved take records gridStepCapMs ${full.saves[0].fields.gridStepCapMs}, want ${GRID_CAP} (the console replays a take without it uncapped)`);
    if (full.saves.length === 1 && (full.saves[0].fields.onsetRatio !== R.pw || full.saves[0].fields.hfRatio !== R.pwHf)) flag(`1ck: the saved take records strum ratios ${full.saves[0].fields.onsetRatio} / ${full.saves[0].fields.hfRatio}, want ${R.pw} / ${R.pwHf}`);
    /* The "strum a little firmer" hint (2026-11-05). Power Chord Switch hears a strum only above its own, stricter ratios, so a soft strum shows "no strum
       heard", and "Drop 10 BPM and try again" (what the done screen said below half right, whatever the cause) cannot help it. The real done screen is
       rendered in both languages: the hint replaces the tempo advice when at least two changes went unheard and they outnumber the "chord sounded wrong"
       ones, below 85% right, in Power Chord Switch only; a single miss, a tie, mostly wrong chords, a game at 85% or better and Change Up keep what they had. */
    song.hintChecks = 0;
    const doneText = (mode, lang, results) => {
      const [f, g] = mode === 'power' ? ['F5', 'G5'] : ['C', 'G'];
      run(`micRec = null; setLang(${JSON.stringify(lang)}); ccSetup(${JSON.stringify(mode)}); cc.bpm = 60; ccPickRate(2); ccPickProg(1); ccPrepare(false); ccBeginStage(); cc.phase = 'play';
        cc.changes = ${JSON.stringify(results.map((r, i) => ({ from: i % 2 ? g : f, to: i % 2 ? f : g, result: r })))}; cc.nextBpm = null; cc.unreached = 0; ccRenderDone();`);
      const html = bodies['cc-body'] || '';
      /* Change Up: the highlighted one of its three buttons (ccAgain's argument). Power Chord Switch has one Again button and a −5 / +5
         row (2026-11-05): what it recommends is the tempo that row opens on, minus the tempo just played; the row's readout and the
         Again label must both show it. */
      if (mode !== 'power') return { txt: text('cc-body'), big: (/class="coach-start" onclick="ccAgain\((-?\d+)\)"/.exec(html) || [])[1] };
      const next = run('cc.nextBpm'), shown = (/id="cc-done-bpm">(\d+) BPM</.exec(html) || [])[1], again = /id="cc-done-again" onclick="ccAgain\(0\)"/.test(html) && html.includes(String(run('ccDoneAgainText()')));
      return { txt: text('cc-body'), big: +shown === next && again ? String(next - 60) : `readout ${shown} / nextBpm ${next} / Again label ${again}` };
    };
    const times = (n, r) => Array(n).fill(r);
    /* Power Chord Switch's tempo steps are 5 (2026-11-05), Change Up's 10. */
    const WORDS = { en: { hint: 'Strum a little firmer, and keep the guitar close to the mic', low: n => `Drop ${n} BPM and try again`, fast: 'this speed is too fast for now', up: n => `Level up: try it ${n} BPM faster`, top: 'The tempo cannot go higher. Play it again.', steady: 'Try it again at this speed until it feels steady.' },
      es: { hint: 'Rasguea un poco más fuerte y mantén la guitarra cerca del micrófono', low: n => `Baja ${n} BPM e inténtalo de nuevo`, fast: 'esta velocidad es demasiado rápida por ahora', up: n => `Sube de nivel: pruébalo ${n} BPM más rápido`, top: 'El tempo no puede subir más. Tócalo otra vez.', steady: 'Inténtalo de nuevo a esta velocidad hasta que se sienta estable.' } };
    // [game, results, shows the hint, shows "Drop N BPM", the recommended step (Change Up: the highlighted ccAgain(-10/0/10); Power Chord Switch: the done row's tempo minus 60: -5/0/5), why]
    const hintCases = [
      ['power', [...times(4, 'ok'), ...times(12, 'miss')], true, false, '0', '4 right, 12 not heard'],
      ['power', [...times(10, 'ok'), ...times(6, 'miss')], true, false, '0', '10 right, 6 not heard (between half and 85%)'],
      ['power', times(16, 'miss'), true, false, '0', 'nothing heard'],
      ['power', [...times(4, 'ok'), ...times(2, 'miss'), ...times(10, 'off')], false, true, '-5', '2 not heard but 10 wrong chords'],
      ['power', [...times(5, 'ok'), ...times(5, 'miss'), ...times(5, 'off')], false, true, '-5', 'not heard ties wrong chords'],
      ['power', [...times(10, 'ok'), 'miss', ...times(5, 'off')], false, false, '0', 'a single miss among wrong chords'],
      ['power', [...times(3, 'ok'), 'miss'], false, false, '0', 'one miss and nothing else wrong'],
      ['power', [...times(14, 'ok'), ...times(2, 'miss')], false, false, '5', '14 of 16 right'],
      ['power', times(16, 'ok'), false, false, '5', 'all right'],
      ['open', [...times(4, 'ok'), ...times(12, 'miss')], false, true, '-10', 'Change Up keeps its advice and its button']];
    for (const lang of ['en', 'es']) {
      const W = WORDS[lang];
      for (const [mode, results, wantHint, wantLow, wantBig, why] of hintCases) {
        const { txt: raw, big } = doneText(mode, lang, results), txt = raw.replace(/\s+/g, ' ');
        const step = mode === 'power' ? 5 : 10, low = W.low(step), up = W.up(step);
        const gotHint = txt.includes(W.hint), gotLow = txt.includes(low);
        if (gotHint !== wantHint || gotLow !== wantLow) flag(`1ck (${lang}): the ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} done screen after "${why}" shows the firmer hint: ${gotHint} (want ${wantHint}), "${low}": ${gotLow} (want ${wantLow})`);
        // "Level up: try it N BPM faster" is said exactly when the step up is recommended, and never with the other step's number
        if (txt.includes(up) !== (+wantBig > 0) || txt.includes(W.up(15 - step)) || txt.includes(W.low(15 - step))) flag(`1ck (${lang}): the ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} done screen after "${why}" says "${up}": ${txt.includes(up)} (want ${+wantBig > 0}), or names the other game's ${15 - step} BPM step`);
        if (wantHint && gotLow) flag(`1ck (${lang}): "${why}" shows both the hint and the tempo advice`);
        // the headline agrees with the advice: "this speed is too fast" is said exactly when "Drop 10 BPM" is
        if (txt.includes(W.fast) !== wantLow) flag(`1ck (${lang}): the ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} done screen after "${why}" says "${W.fast}": ${txt.includes(W.fast)}, want ${wantLow} (it must agree with the tempo advice)`);
        if (big !== wantBig) flag(`1ck (${lang}): the ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} done screen after "${why}" highlights the button ccAgain(${big}), want ccAgain(${wantBig})`);
        song.hintChecks++;
      }
    }
    /* The top tempo (2026-11-07). "Level up: try it 5 BPM faster" was said at 140 BPM (a pair) and 130 (a song switch's first round, whose rounds run 130 / 135 / 140),
       where the done row cannot go up. The real done screen is rendered for a pair and for a song switch, at the top, one step below it (the old line is still true
       there) and at the top with under half right (the advice is "Drop 5 BPM", not the top line), in both languages: the top line is said exactly when the step up
       is blocked and the game was good enough to recommend it, and the row's tempo then equals the tempo played. */
    song.topChecks = 0;
    const topScreen = (lang, mode, ladder, bpm, ok, bad, opt = {}) => {
      const SW = SONGS[0], rate = opt.rate == null ? 2 : opt.rate, prog = ladder ? SW.idx : opt.prog == null ? 1 : opt.prog;
      // live: tempo changes made on the play screen (ccLiveBpm), next: the play screen's Next round buttons (ccNudgeNext), rounds: how many rounds a Stopped song switch got through, unreached: changes a Stop left unplayed
      run(`(function(){ const keep = { pn: performance.now, rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms };
        performance.now = () => 10000; coachAnalyser = {}; coachReadFrame = () => 0; coachHfRms = 0;
        try {
        micRec = null; setLang(${JSON.stringify(lang)}); ccSetup(${JSON.stringify(mode)}); ccPickRate(${rate}); ccPickProg(${prog}); cc.bpm = ${bpm}; ccPrepare(false); ccBeginStage(); cc.phase = 'play';
        ${(opt.live || []).length ? `ccRenderPlay(); cc.listenStart = 10000 - 2.5 * cc.beatMs; ${opt.live.map(d => `ccLiveBpm(${d});`).join(' ')}` : ''}
        ${(opt.next || []).length ? `ccRenderPlay(); ${opt.next.map(d => `ccNudgeNext(${d});`).join(' ')}` : ''}
        globalThis.__topMk = (bpm, n, ok) => Array.from({ length: n }, (_, i) => ({ from: cc.seq[i % 2], to: cc.seq[(i + 1) % 2], result: i < ok ? 'ok' : ${JSON.stringify(bad)}, bpm }));
        ${ladder ? `cc.stageLog = cc.stageBpms.slice(0, ${opt.rounds || 3}).map((b, k) => ({ bpm: k === 0 ? ccRoundBpm() : b, changes: __topMk(b, 7, ${ok}) })); cc.changes = cc.stageLog.reduce((a, sg) => a.concat(sg.changes), []); cc.stage = cc.stageLog.length - 1; cc.roundLow = cc.stageLog[cc.stage].bpm;`
                 : `cc.changes = __topMk(${bpm}, 15, ${ok});`}
        cc.nextBpm = null; cc.unreached = ${opt.unreached || 0}; ccRenderDone();
        } finally { performance.now = keep.pn; coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; }
      })()`);
      const html = bodies['cc-body'] || '';
      /* Change Up's step buttons (2026-11-16): what each one says, and what the real ccAgain does to the tempo for that button after its clamp
         (ccStart stubbed; the tempo, the phase and the session's saved tempo are put back). */
      const labels = Object.fromEntries([...html.matchAll(/onclick="ccAgain\((-?\d+)\)">([^<]*)</g)].map(m => [m[1], m[2].replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim()]));
      const taken = mode === 'power' ? {} : Object.fromEntries(Object.keys(labels).map(d => [d, run(`(function(){ const s = ccStart, b = cc.bpm, ph = cc.phase, k = ccSk('Bpm'), was = sessionStorage.getItem(k);
        ccStart = () => {}; try { cc.phase = 'done'; ccAgain(${d}); return cc.bpm - b; } finally { ccStart = s; cc.bpm = b; cc.phase = ph; if (was == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, was); } })()`)]));
      return { labels, taken, steps: [...html.matchAll(/onclick="ccAgain\((-?\d+)\)"/g)].map(m => m[1]).join(), big: (/class="coach-start" onclick="ccAgain\((-?\d+)\)"/.exec(html) || [])[1], txt: text('cc-body').replace(/\s+/g, ' '), advice: ((/class="coach-crit-note">([^<]*)</.exec(html) || [])[1] || '').replace(/&#39;|&apos;/g, "'"), shown: +((/id="cc-done-bpm">(\d+) BPM</.exec(html) || [])[1]), played: +run('ccDonePlayedBpm()'), stages: JSON.parse(run('JSON.stringify(cc.stageBpms)')) };
    };
    COACH_SANDBOX.ccDoneScreen = topScreen;   // 1ep (checkClampedSteps) renders Change Up's and Power Chord Switch's done screens through this same helper
    /* [game, song switch?, start BPM, changes right (of 15, or of 7 per round), what the rest are, the line it must say, why]. The lines: top = the top-tempo line;
       up = "Level up: try it N BPM faster"; low = "Drop 5 BPM"; hint = "Strum a little firmer"; none = the practice-this-switch line. The 85% boundary
       (13 of 15, 18 of 21), the middle branch, the firmer branch and Change Up at 140 are rendered too: a reviewer's mutants that put the top line in
       those places, or on a perfect game only, or in Change Up, stayed green when only 100% and 20% were rendered. */
    // [game, song switch?, start BPM, changes right (of 15, or of 7 per round), what the rest are, the line it must say, why, options {rate, prog, rounds, live}]
    const topCases = [
      ['power', false, 140, 15, 'off', 'top', 'a pair at 140, all right'], ['power', false, 135, 15, 'off', 'up', 'a pair at 135, all right'], ['power', false, 135, 13, 'off', 'up', 'a pair at 135, 13 of 15 right'],
      ['power', false, 140, 13, 'off', 'top', 'a pair at 140, 13 of 15 right (just over 85%)'], ['power', false, 140, 10, 'off', 'none', 'a pair at 140, 10 of 15 right, 5 wrong chords'],
      ['power', false, 140, 10, 'miss', 'hint', 'a pair at 140, 10 right and 5 not heard (between half and 85%)'], ['power', false, 140, 3, 'miss', 'hint', 'a pair at 140, 3 right and 12 not heard'],
      ['power', false, 140, 3, 'off', 'low', 'a pair at 140, under half right'],
      ['power', false, 140, 15, 'off', 'top', 'a pair at 140 played Every bar', { rate: 0 }], ['power', false, 140, 15, 'off', 'top', 'a pair at 140 played Every 2 beats', { rate: 1 }],
      ['power', false, 140, 15, 'off', 'top', "the computer's pick at 140", { prog: 0 }],
      ['power', false, 140, 15, 'off', 'up', 'a pair started at 140, slowed 10 and sped up 10 on the play screen (counted at its lowest, 130)', { live: [-10, 10] }],
      ['power', true, 130, 7, 'off', 'top', 'a song switch from 130 (rounds 130 / 135 / 140), all right'], ['power', true, 130, 6, 'off', 'top', 'a song switch from 130, 6 of 7 right in each round'],
      ['power', true, 130, 7, 'off', 'top', 'a song switch from 130 Stopped in round 2 (two rounds reported)', { rounds: 2 }], ['power', true, 130, 7, 'off', 'top', 'a song switch from 130 Stopped in round 1', { rounds: 1 }],
      ['power', true, 130, 7, 'off', 'up', 'a song switch from 130, round 1 slowed 10 and sped back 10 on the play screen (round 1 counted at its lowest, 120)', { live: [-10, 10] }],
      ['power', false, 135, 15, 'off', 'up', 'a pair at 135 played Every bar', { rate: 0 }], ['power', false, 135, 15, 'off', 'up', "the computer's pick at 135", { prog: 0 }],
      ['power', true, 130, 7, 'off', 'top', "a song switch from 130 with the Next round buttons pressed twice (rounds 130 / 125 / 130)", { next: [-5, -5] }],
      ['power', true, 130, 6, 'miss', 'top', 'a song switch from 130 Stopped late: 18 of 21 right, the 3 never reached', { unreached: 3 }],
      ['power', true, 125, 7, 'off', 'up', 'a song switch from 125, all right'], ['power', true, 125, 6, 'off', 'up', 'a song switch from 125, 6 of 7 right in each round'],
      ['power', true, 130, 1, 'off', 'low', 'a song switch from 130, under half right'],
      // 2026-11-09 (Jonathan): Change Up at its top (140) says the top line too, and neither game says "Drop N BPM" or "too fast" at its lowest tempo
      // (Power Chord Switch 10, Change Up 40): "Try it again at this speed until it feels steady." under the plain count; one step above, both lines are unchanged.
      ['open', false, 140, 15, 'off', 'top', 'Change Up at 140, all right'], ['open', false, 140, 13, 'off', 'top', 'Change Up at 140, 13 of 15 right'],
      ['open', false, 130, 15, 'off', 'upCU', 'Change Up at 130, all right (its own "Level up" line)'],
      ['open', false, 40, 3, 'off', 'steady', 'Change Up at 40 (its lowest), under half right'], ['open', false, 50, 3, 'off', 'low', 'Change Up at 50, under half right'],
      // 2026-11-16 (Friday check): one 5 BPM step from the end, +10 / -10 are clamped to 5, so the line and the button say 5 ("try it 10 BPM faster" at 135 went to 140)
      ['open', false, 135, 15, 'off', 'upCU', 'Change Up at 135, all right (only 5 BPM are left to its top)'], ['open', false, 45, 3, 'off', 'low', 'Change Up at 45, under half right (only 5 BPM are left to its lowest)'],
      ['power', false, 10, 3, 'off', 'steady', 'a pair at 10 (the lowest), under half right'], ['power', false, 15, 3, 'off', 'low', 'a pair at 15, under half right'],
      ['power', false, 10, 3, 'miss', 'hint', 'a pair at 10, 3 right and 12 not heard (the firmer hint wins)']];
    for (const lang of ['en', 'es']) {
      const W = WORDS[lang];
      for (const [mode, ladder, bpm, ok, bad, want, what, opt] of topCases) {
        /* Change Up's step is 10, or what is left to its top (140) / lowest (40) when that is less. At the top and the lowest themselves the 10 is kept, so the
           "never says Level up at the top" tests below still look for a real line. */
        const stepUp = mode === 'power' ? 5 : Math.min(10, 140 - bpm) || 10, stepDown = mode === 'power' ? 5 : Math.min(10, bpm - 40) || 10;
        const r = topScreen(lang, mode, ladder, bpm, ok, bad, opt), up = W.up(stepUp), low = W.low(stepDown);
        const nz = x => x.replace(/\.$/, ''), adv = nz(r.advice);   // the advice line is compared whole, without its closing full stop
        const got = adv === nz(W.top) ? 'top' : adv === nz(up) ? (mode === 'power' ? 'up' : 'upCU') : adv === nz(low) ? 'low' : adv === nz(W.steady) ? 'steady' : r.advice.includes(W.hint) ? 'hint' : 'none';
        if (got !== want) flag(`1ck (${lang}): the ${mode === 'power' ? 'Power Chord Switch' : 'Change Up'} done screen after ${what} says "${r.advice}" (= "${got}"; top = "${W.top}", up = "${up}", low = "${low}"), want "${want}"`);
        // the top line is the WHOLE advice, never followed or preceded by another line, and no other element of the screen carries the Level up line
        if (want === 'top' && r.txt.includes(nz(up))) flag(`1ck (${lang}): ${what}: the screen says the top-tempo line and also "${up}"`);
        if (r.txt.includes(nz(W.top)) && adv !== nz(W.top)) flag(`1ck (${lang}): ${what}: the top-tempo line appears with other text in the advice ("${r.advice}")`);
        // "this speed is too fast" goes with "Drop N BPM" only, never with the lowest tempo's line
        if (r.txt.includes(W.fast) !== (want === 'low')) flag(`1ck (${lang}): ${what}: the headline says "${W.fast}": ${r.txt.includes(W.fast)}, want ${want === 'low'}`);
        // Change Up lights the button its advice names: +10 for its "Level up", -10 for "Drop 10 BPM", the same tempo otherwise (never a step the tempo cannot take)
        if (mode === 'open') { const wantBig = want === 'upCU' ? '10' : want === 'low' ? '-10' : '0'; if (r.big !== wantBig) flag(`1ck (${lang}): ${what}: Change Up lights ccAgain(${r.big}), want ccAgain(${wantBig})`);
          // and shows only the steps the tempo can take: no +10 at 140, no -10 at 40 (2026-11-09)
          const wantSteps = (bpm <= 40 ? ['0', '10'] : bpm >= 140 ? ['-10', '0'] : ['-10', '0', '10']).join();
          if (r.steps !== wantSteps) flag(`1ck (${lang}): ${what}: Change Up's buttons are ccAgain(${r.steps}), want ccAgain(${wantSteps})`);
          // each step button names the step it really takes (ccAgain clamps +10 / -10 at 140 / 40); the advice line above is held to the same number
          for (const d of ['-10', '10']) {
            if (!(d in r.labels)) continue;
            const real = r.taken[d], wantReal = d === '10' ? stepUp : -stepDown, wantLabel = `${real < 0 ? '−' : '+'}${Math.abs(real)} BPM`;
            if (real !== wantReal) flag(`1ck (${lang}): ${what}: ccAgain(${d}) moves the tempo by ${real}, expected ${wantReal}`);
            if (r.labels[d] !== wantLabel) flag(`1ck (${lang}): ${what}: the button that moves the tempo by ${real} says "${r.labels[d]}", want "${wantLabel}"`);
          }
          if (/\{\w+\}/.test(r.txt)) flag(`1ck (${lang}): ${what}: the done screen shows an unfilled placeholder ("${(r.txt.match(/\{\w+\}/) || [])[0]}")`); }
        // Power Chord Switch's row opens on the tempo the advice names: the tempo played for top, hint, steady and the practice line; 5 more for "Level up"; 5 fewer for "Drop 5 BPM"
        if (mode === 'power') {
          const wantShown = want === 'up' ? r.played + 5 : want === 'low' ? r.played - 5 : r.played;
          if (r.shown !== wantShown) flag(`1ck (${lang}): ${what}: the done row opens on ${r.shown} BPM, want ${wantShown} (the tempo played is ${r.played})`);
        }
        if (ladder && !(opt && opt.next) && r.stages.join() !== [bpm, bpm + 5, bpm + 10].join()) flag(`1ck (${lang}): ${what}: the rounds ran at ${r.stages.join(' / ')}, expected ${bpm} / ${bpm + 5} / ${bpm + 10}`);
        song.topChecks++;
      }
    }
    run("setLang('en');");
    /* Save on Stop (2026-11-04): a Stopped game with enough play is saved, marked complete:false; one with almost none is dropped,
       because each student has ONE take per game and a new take overwrites it. */
    run('globalThis.__recSec = 30; globalThis.__playSec = 20;');
    const stopLong = take('power', 'ccFinish(false);');
    if (stopLong.saves.length !== 1 || stopLong.saves[0].fields.complete !== false) flag(`1ck: a game Stopped after 20 s of play saved ${stopLong.saves.length} takes (complete:${stopLong.saves[0] && stopLong.saves[0].fields.complete}), expected 1 with complete:false`);
    run('globalThis.__recSec = 3; globalThis.__playSec = 3;');
    if (take('power', 'ccFinish(false);').saves.length !== 0) flag('1ck: a game Stopped after 3 s of play was saved (it would overwrite the last full take with a stub)');
    /* The audio runs from the count-in, which was 24 s at 10 BPM (12 s since the 2-click count-in, 2026-11-09): 30 s of audio could hold under 2 s of play
       (Friday check 2026-11-06). The rule is play time, not audio length, whatever the count-in. */
    run('globalThis.__recSec = 30; globalThis.__playSec = 1.6;');
    if (take('power', 'ccFinish(false);').saves.length !== 0) flag('1ck: a game Stopped 1.6 s into play was saved because its audio was 30 s long (the audio is mostly count-in; it would overwrite the last full take with a stub)');
    run('globalThis.__recSec = 30; globalThis.__playSec = 0;');
    if (!/const MICREC_MIN_STOPPED_SEC = 10;/.test(siteSource('coach.js', ROOT))) flag('1ck: MICREC_MIN_STOPPED_SEC is no longer 10');
    const cu = take('open', 'ccFinish(true);');
    if (cu.saves.length !== 0 || cu.starts !== 0) flag(`1ck: Change Up started ${cu.starts} captures and saved ${cu.saves.length} takes — it must never record`);
    /* Real games, Friday check 2026-11-06 (reviewed round 1: the hand-set fields above let six breaks of the Stop fixes through). A game is
       started with the real ccPrepare / ccBeginStage, the count-in's OWN callback is fired at a faked clock (so firstPlayAt is set by the code,
       not by this check), and the Stop is the real ccFinish(false). What a Stop must do: save only after MICREC_MIN_STOPPED_SEC (10 s) of play
       counted from the first count-in's end, in a pair and across a song switch's rounds; say "strum firmer" for changes the mic really missed and
       not for changes the student never got to; and a song switch near the top must show the tempo it will really play. */
    song.stopChecks = 0;
    run(`globalThis.__keepCI = coachCountIn; globalThis.__keepPN = performance.now; globalThis.__t = 1000; globalThis.__cbs = [];
      coachCountIn = (st, id, cb) => { st.listenStart = __t + 24000; __cbs.push(cb); }; performance.now = () => __t;`);
    const PAIR = 1, SW = SONGS[0].idx;
    const game = (prog, bpm, body) => {
      run(`micRec = null; __saves = []; __starts = 0; __cbs = []; __t = 1000; setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup('power'); cc.micOn = true; ccPickRate(2); ccPickProg(${prog}); cc.bpm = ${bpm};
        ccPrepare(false); cc.firstPlayAt = null; cc.unreached = 0; ccBeginStage(); ${body}`);
      song.stopChecks++;
      return { saves: JSON.parse(run('JSON.stringify(__saves)')), txt: text('cc-body').replace(/\s+/g, ' '), html: bodies['cc-body'] || '' };
    };
    // a stubbed 24 s count-in (10 BPM's before 2026-11-09; the real one is run in checkCountIn) ends at 25 s, play runs from there; results[i] null = a change the student never got to
    const play = (results, playSec) => `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = ${JSON.stringify(results)}[i] === undefined ? null : ${JSON.stringify(results)}[i]; }); __t = ${25000 + playSec * 1000}; ccFinish(false);`;
    const HINT = 'Strum a little firmer';
    const n4 = Array(4).fill('ok');
    for (const [playSec, want] of [[20, 1], [10, 1], [9.9, 0], [1.6, 0]]) {
      const g = game(PAIR, 10, play(n4, playSec));
      if (g.saves.length !== want) flag(`1ck: a pair Stopped ${playSec} s into play (count-in over at 25 s) saved ${g.saves.length} takes, expected ${want} (10 s of play saves)`);
      if (g.saves.length === 1 && g.saves[0].fields.complete !== false) flag('1ck: a Stopped take is not marked complete:false');
    }
    {
      // 4 right then Stop: the 11 changes never reached are not strums the mic missed; 2 right, 10 not heard, then Stop: the mic did miss those
      const reached = game(PAIR, 30, play(n4, 20)), missed = game(PAIR, 30, play(['ok', 'ok', ...Array(10).fill('miss')], 20));
      if (reached.txt.includes(HINT)) flag('1ck: a Stopped game (4 right, 11 changes never reached) tells the student to strum firmer');
      if (!missed.txt.includes(HINT)) flag('1ck: a Stopped game with 10 strums graded "no strum heard" no longer shows the strum-firmer hint (Stop hid a true hint)');
    }
    {
      // a song switch: the 10 s run from the FIRST count-in's end, across rounds (round 2's own count-in is not a fresh start)
      const sw2 = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); __t = 40000; ccStageEnd(); __cbs[1](); __t = 45000; ccFinish(false);`);
      if (sw2.saves.length !== 1) flag(`1ck: a song switch Stopped 5 s into round 2 (20 s after the first count-in) saved ${sw2.saves.length} takes, expected 1`);
      const ci = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); __t = 45000; ccStageEnd(); ccFinish(false);`);
      if (ci.saves.length !== 1) flag(`1ck: a song switch Stopped in round 2's count-in (20 s of play before it) saved ${ci.saves.length} takes, expected 1`);
      if (ci.txt.includes(HINT)) flag("1ck: a song switch Stopped in round 2's count-in tells the student to strum firmer (round 2 was never played)");
      const r2 = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); __t = 40000; ccStageEnd(); __cbs[1](); cc.changes.forEach((c, i) => { c.result = i === 0 ? 'ok' : 'miss'; }); __t = 100000; ccFinish(false);`);
      if (!r2.txt.includes(HINT)) flag('1ck: a song switch Stopped in round 2 after 6 strums were not heard no longer shows the strum-firmer hint');
    }
    {
      // Stop in the first count-in: nothing was played, so nothing was "not heard"; a Stop in round 2's count-in after 3 unheard strums in round 1 still hints
      for (const [prog, what] of [[PAIR, 'a pair'], [SW, 'a song switch']]) {
        const g = game(prog, 30, `__t = 5000; ccFinish(false);`);
        if (g.txt.includes(HINT)) flag(`1ck: ${what} Stopped in the first count-in tells the student to strum firmer (nothing was played)`);
        if (g.saves.length !== 0) flag(`1ck: ${what} Stopped in the first count-in saved ${g.saves.length} takes`);
      }
      const r1 = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); __t = 45000; ccStageEnd(); ccFinish(false);`);
      if (!r1.txt.includes(HINT)) flag("1ck: a song switch with 3 strums not heard in round 1, Stopped in round 2's count-in, no longer shows the strum-firmer hint");
      // a Stop while a strum's pitch check is still open: that change counts as heard (it resolves), so 2 not heard + 2 right still hints
      const pend = game(PAIR, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 2 ? 'ok' : i < 4 ? 'miss' : null; }); cc.changes[4].pend = { t: __t, readings: [] }; __t = 100000; ccFinish(false);`);
      if (!pend.txt.includes(HINT)) flag('1ck: a Stop with a strum check still open (2 right, 2 not heard) no longer shows the strum-firmer hint');
      // the hand going for Stop: at 60 BPM the changes that fell due in the last seconds were swept as misses before the Stop, and are not strums the mic missed
      const reach = game(PAIR, 60, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i < 9 ? 'miss' : null; }); __t = 33000; ccFinish(false);`);
      if (reach.txt.includes(HINT)) flag('1ck: a Stop 3 s after the last strum (4 right, the changes since then swept as misses) tells the student to strum firmer');
      // misses BEFORE the last heard strum are real even inside the window (i > lastHeard), with a heard strum being ok, off or an open check
      const WORKED = 'changes worked';
      for (const [res, pendAt, what] of [[['ok', 'miss', 'ok', 'miss', 'ok'], -1, 'ok'], [['ok', 'miss', 'miss', null], 3, 'an open check'], [['ok', 'miss', 'miss', 'off'], -1, 'off']]) {
        const g = game(PAIR, 60, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = ${JSON.stringify(res)}[i] === undefined ? null : ${JSON.stringify(res)}[i]; }); if (${pendAt} >= 0) cc.changes[${pendAt}].pend = { t: __t, readings: [] }; __t = 30500; ccFinish(false);`);
        if (!g.txt.includes(HINT) || !g.html.includes('coach-overall')) flag(`1ck R3: 2 misses inside the last 4 s but before a heard strum (${what}) no longer show the hint`);
      }
      // the window, at 120 BPM (change i due at 25000 + (i + 1) * 500; the Stop's clock is 50 ms behind): 2 misses due 3.4 s and 3.9 s before the Stop are a reach,
      // 2 due 4.0 s and 4.5 s before it are not (CC_STOP_REACH_MS is 4000 and the test is <)
      const edge = (stopT) => game(PAIR, 120, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i < 6 ? 'miss' : null; }); __t = ${stopT} + 50; ccFinish(false);`);
      const inW = edge(25000 + 6 * 500 + 3400), outW = edge(25000 + 6 * 500 + 4000);
      if (inW.txt.includes(HINT) || !inW.html.includes('coach-overall')) flag('1ck R3: 2 misses that fell due 3.4 s and 3.9 s before the Stop (a reach) show the hint');
      if (!outW.txt.includes(HINT)) flag('1ck R3: 2 misses that fell due 4.0 s and 4.5 s before the Stop no longer show the hint (window wider than 4 s, or <= for <)');
      // a song switch Stopped early in round 2's PLAY: round 2's changes were never reached
      const r2early = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); __t = 43000; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      if (r2early.txt.includes(HINT) || !r2early.html.includes('coach-overall')) flag("1ck R3: a song switch Stopped 0.5 s into round 2's play (round 1 all right) tells the student to strum firmer");
      // R3-1: a Stop after the last change was swept (the 'every change graded' rule makes it complete) is still a Stop: 12 right at 90 BPM, the last 3 swept while the hand went for Stop
      const r31 = game(PAIR, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 12 ? 'ok' : 'miss'; }); __t = 25000 + 15 * 60000 / 90 + 700; ccFinish(false);`);
      if (r31.txt.includes(HINT) || !r31.html.includes('coach-overall')) flag('1ck R3-1: a Stop 0.7 s after the last change was swept (12 right, the last 3 not played) tells the student to strum firmer');
      // R3-2: a song switch whose round 1 ended while the hand went for Stop (the count-in has no Stop button): Stop 0.5 s into round 2's play
      const r32 = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      if (r32.txt.includes(HINT) || !r32.html.includes('coach-overall')) flag("1ck R3-2: a song switch Stopped 0.5 s into round 2, round 1's last 3 changes swept while the hand went for Stop, tells the student to strum firmer");
      // the natural end keeps its misses: a soft strummer at 60 BPM whose last 3 changes were not heard, played to the end
      const nat = game(PAIR, 60, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 12 ? 'ok' : 'miss'; }); __t = 25000 + 17000; ccStageEnd();`);
      if (!nat.txt.includes(HINT)) flag('1ck R3: a game played to the end with its last 3 strums not heard (all in the last 4 s) no longer shows the hint');
      // Song-switch round boundaries (review round 4): the previous round's tail gets the window only when nothing of the current round was heard, and only
      // the round just before; the round-end time is refreshed every round and every game. res() sets results by index (undefined = not reached).
      const res = arr => `cc.changes.forEach((c, i) => { c.result = ${JSON.stringify(arr)}[i] === undefined ? null : ${JSON.stringify(arr)}[i]; });`;
      const toR2 = (arr, bpm) => `__t = 25000; __cbs[0](); ${res(arr)} __t = 25000 + 9 * 60000 / ${bpm}; ccStageEnd(); __t = cc.listenStart; __cbs[1]();`;
      const sw = (name, bpm, body, wantHint) => {
        const g = game(SW, bpm, body);
        if (!g.html.includes('coach-overall') || g.txt.includes(HINT) !== wantHint) flag(`1ck round boundary: ${name} ${wantHint ? 'no longer shows' : 'shows'} the strum-firmer hint`);
        return g;
      };
      const ok7 = Array(7).fill('ok'), tail3 = ['ok', 'ok', 'ok', 'ok', 'miss', 'miss', 'miss'];
      sw("a song switch at 90 BPM Stopped 0.5 s into round 3 after round 2's last 3 changes were swept while the hand went for Stop", 90,
        `${toR2(ok7, 90)} ${res(tail3)} __t = cc.listenStart + 9 * 60000 / 95; ccStageEnd(); __t = cc.listenStart; __cbs[2](); __t += 500; ccFinish(false);`, false);
      sw("a song switch at 30 BPM Stopped 0.5 s into round 3 with round 2's last 3 changes swept (only the last is inside the window)", 30,
        `${toR2(ok7, 30)} ${res(tail3)} __t = cc.listenStart + 9 * 60000 / 35; ccStageEnd(); __t = cc.listenStart; __cbs[2](); __t += 500; ccFinish(false);`, true);
      sw("an Again game (same cc, a second game) Stopped 0.5 s into its round 2 after unheard strums", 30,
        `${toR2(ok7, 30)} __t += 500; ccFinish(false); cc.phase = 'setup'; cc.micOn = true; cc.firstPlayAt = null; cc.unreached = 0; __cbs = []; __t = 200000; ccPrepare(true); ccBeginStage();
         __t = 224000; __cbs[0](); ${res(tail3)} __t = 224000 + 9 * 2000; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`, true);
      sw("a song switch with a strum heard in round 2 (an open check) before the Stop and 3 unheard strums at the end of round 1", 90,
        `${toR2(tail3, 90)} cc.changes[0].pend = { t: __t + 100, readings: [] }; __t += 700; ccFinish(false);`, true);
      sw("a song switch whose round 1 has a miss before a heard strum (ok), Stopped 0.5 s into round 2", 90,
        `${toR2(['ok', 'miss', 'ok', 'ok', 'miss', 'ok', 'miss'], 90)} __t += 500; ccFinish(false);`, true);
      sw("a song switch whose round 1 has a miss before a heard wrong chord (off), Stopped 0.5 s into round 2", 90,
        `${toR2(['ok', 'miss', 'ok', 'ok', 'miss', 'off', 'miss'], 90)} __t += 500; ccFinish(false);`, true);
    }
    {
      // The Stopped-game headline (Jonathan, 2026-11-07): a Stop with changes still ahead, where every change the student REACHED was right, says
      // neither "too fast" nor "Drop 5 BPM", counts the changes reached, does not call the rest "no strum heard", and leaves the tempo row where it was.
      const TOOFAST = 'too fast', DROP = 'Drop ';
      const clean = game(PAIR, 30, play(n4, 20));
      if (!clean.txt.includes('4 of 4 changes worked before you stopped.')) flag(`1ck stopped-clean: 4 right then Stop does not read "4 of 4 changes worked before you stopped." (${clean.txt.slice(0, 160)})`);
      if (clean.txt.includes(TOOFAST) || clean.txt.includes(DROP)) flag('1ck stopped-clean: 4 right then Stop still says "too fast" or "Drop ..."');
      if (!clean.txt.includes('Every change you reached worked. Play it again, to the end.')) flag('1ck stopped-clean: the advice line is not "Every change you reached worked. Play it again, to the end."');
      if (!clean.txt.includes('– 0 no strum heard · 11 not reached')) flag('1ck stopped-clean: the breakdown still counts the 11 changes never reached as "no strum heard"');
      const chipsOf = html => ({ pending: (html.match(/coach-chip notreached/g) || []).length, miss: (html.match(/coach-chip miss/g) || []).length, ok: (html.match(/coach-chip ok/g) || []).length });
      const cc1 = chipsOf(clean.html);
      if (cc1.ok !== 4 || cc1.pending !== 11 || cc1.miss !== 0) flag(`1ck stopped-clean: the chips are ${JSON.stringify(cc1)}, expected 4 right, 11 not reached, 0 "no strum heard"`);
      if ((/id="cc-done-bpm">(\d+) BPM</.exec(clean.html) || [])[1] !== '30') flag('1ck stopped-clean: the Again row is not on the tempo that was played (30)');
      run("setLang('es'); ccRenderDone();");
      const cleanEs = text('cc-body').replace(/\s+/g, ' ');
      if (!cleanEs.includes('4 de 4 cambios funcionaron antes de que pararas.') || !cleanEs.includes('Todos los cambios a los que llegaste funcionaron. Tócalo otra vez, hasta el final.') || cleanEs.includes('demasiado rápida') || cleanEs.includes('Baja '))
        flag(`1ck stopped-clean (Spanish): ${cleanEs.slice(0, 200)}`);
      run("setLang('en');");
      // a song switch Stopped in round 2 (round 1 all right, 3 of round 2 right): the reached changes are all right, even across the round boundary
      const swc = game(SW, 30, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); __t = 40000; ccStageEnd(); __t = cc.listenStart; __cbs[1](); cc.changes.forEach((c, i) => { c.result = i < 3 ? 'ok' : null; }); __t += 3000; ccFinish(false);`);
      if (!swc.txt.includes('10 of 10 changes worked before you stopped.') || swc.txt.includes(TOOFAST) || swc.txt.includes(DROP)) flag(`1ck stopped-clean: a song switch with round 1 and 3 changes of round 2 right, Stopped: ${swc.txt.slice(0, 200)}`);
      // what must NOT change: one reached change graded wrong, a game played to the end, nothing reached, 85% or better, and a hearing problem
      // the previous round's swept tail (round 1's last 3 changes, swept while the hand went for Stop) is not "no strum heard" either: 4 right, 10 never reached
      const prevTail = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      const cp = chipsOf(prevTail.html);
      if (!prevTail.txt.includes('4 of 4 changes worked before you stopped.') || cp.pending !== 10 || cp.miss !== 0 || cp.ok !== 4) flag(`1ck stopped-clean: a song switch Stopped 0.5 s into round 2 with round 1's last 3 changes swept reads "${prevTail.txt.slice(0, 120)}" with chips ${JSON.stringify(cp)}; expected 4 of 4 reached, 4 right, 10 not reached, 0 "no strum heard"`);
      const off1 = game(PAIR, 30, play(['ok', 'ok', 'ok', 'off'], 20));
      if (!off1.txt.includes(TOOFAST) || off1.txt.includes('before you stopped')) flag('1ck stopped-clean: 3 right and 1 "chord sounded wrong", then Stop, no longer reads as a low game (it was not "every change reached right")');
      const endLow = game(PAIR, 60, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'off'; }); __t = 25000 + 17000; ccStageEnd();`);
      if (!endLow.txt.includes(TOOFAST) || endLow.txt.includes('before you stopped')) flag('1ck stopped-clean: a game played to the end with 4 of 15 right and 11 on time but the wrong chord no longer says "too fast" (nothing was left unreached)');
      // a Stop before the first change (Jonathan, 2026-11-07: neutral screen, no tempo advice): in the count-in (not reachable from the buttons) and a second into play
      for (const [what, body] of [['in the first count-in', `__t = 5000; ccFinish(false);`], ['a second into play', `__t = 25000; __cbs[0](); __t = 26000 + coachMicLatencyMs(); ccFinish(false);`]]) {
        const g0 = game(PAIR, 30, body), c0 = chipsOf(g0.html);
        if (!g0.txt.includes('You stopped before the first change.') || !g0.txt.includes('Play it again, to the end.') || g0.txt.includes(TOOFAST) || g0.txt.includes(DROP) || g0.txt.includes('before you stopped') || !g0.txt.includes('– 0 no strum heard · 15 not reached') || c0.pending !== 15 || c0.miss !== 0 || (/id="cc-done-bpm">(\d+) BPM</.exec(g0.html) || [])[1] !== '30')
          flag(`1ck stopped-early: a pair Stopped ${what} (nothing reached) must read the neutral screen, 15 grey chips, tempo row on 30: ${g0.txt.slice(0, 220)} ${JSON.stringify(c0)}`);
      }
      run("setLang('es'); ccRenderDone();");
      if (!text('cc-body').replace(/\s+/g, ' ').includes('Paraste antes del primer cambio. ') && !text('cc-body').replace(/\s+/g, ' ').includes('Paraste antes del primer cambio.')) flag('1ck stopped-early (Spanish): "Paraste antes del primer cambio." is missing');
      if (!text('cc-body').replace(/\s+/g, ' ').includes('Tócalo otra vez, hasta el final.') || text('cc-body').includes('Baja ')) flag('1ck stopped-early (Spanish): the advice is not "Tócalo otra vez, hasta el final."');
      run("setLang('en');");
      const sw0 = game(SW, 30, `__t = 25000; __cbs[0](); __t = 25500 + coachMicLatencyMs(); ccFinish(false);`);
      if (!sw0.txt.includes('You stopped before the first change.') || sw0.txt.includes(TOOFAST) || sw0.txt.includes(DROP)) flag(`1ck stopped-early: a song switch Stopped half a second into round 1 must read the neutral screen: ${sw0.txt.slice(0, 200)}`);
      // R3-2 (review round 3, Jonathan 2026-11-08): changes that FELL DUE in silence before the Stop are not "before the first change": the headline is "No strum was heard before you stopped." (same advice, same grey chips)
      const silent = (ms) => game(PAIR, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { if (c.t < 25000 + ${ms}) c.result = 'miss'; }); __t = 25000 + ${ms} + coachMicLatencyMs(); ccFinish(false);`);
      for (const [ms, due] of [[2100, 1], [5900, 2]]) {
        const sl = silent(ms);
        if (!sl.txt.includes('No strum was heard before you stopped.') || sl.txt.includes('before the first change') || sl.txt.includes(TOOFAST) || sl.txt.includes(DROP) || !sl.txt.includes('Play it again, to the end.'))
          flag(`1ck stopped-early: ${due} change(s) fell due in silence, then Stop, must read "No strum was heard before you stopped." (neutral, no tempo advice): ${sl.txt.slice(0, 200)}`);
      }
      if (!silent(1900).txt.includes('You stopped before the first change.')) flag('1ck stopped-early: a Stop 100 ms BEFORE the first change falls due no longer reads "You stopped before the first change."');
      silent(5900); run("setLang('es'); ccRenderDone();");
      if (!text('cc-body').replace(/\s+/g, ' ').includes('No se oyó ningún rasgueo antes de que pararas.')) flag('1ck stopped-early (Spanish): "No se oyó ningún rasgueo antes de que pararas." is missing');
      run("setLang('en');");
      if (sw0.html.includes('cc-rounds')) flag('1ck stopped-early: a song switch Stopped before any change was reached draws an empty rounds line (the empty div leaves a 12 px gap; review round 3, F9)');
      const none = game(PAIR, 30, `__t = 5000; ccFinish(false);`);
      if (none.txt.includes('before you stopped')) flag('1ck stopped-clean: a Stop in the first count-in (nothing reached) says "changes worked before you stopped"');
      const hi = game(PAIR, 30, play(Array(14).fill('ok'), 40));
      if (hi.txt.includes('before you stopped') || !hi.html.includes('coach-overall')) flag('1ck stopped-clean: a Stop with 14 of 15 right (85% or better of ALL changes) no longer keeps the great screen');
      const heard = game(PAIR, 30, play(['ok', 'ok', ...Array(10).fill('miss')], 20));
      if (heard.txt.includes('before you stopped') || !heard.txt.includes(HINT)) flag('1ck stopped-clean: 2 right and 10 not heard, then Stop, lost the strum-firmer screen');
            // the song-switch setup: a tempo of 135 or 140 chosen for a pair reads 130 on a song switch (round 1 plays at most 130), in the readout, the slider and the session
      // 85% or better of ALL changes keeps the good-score headline, but the never-reached changes are still not "no strum heard" (review R1-1)
      const hi13 = game(PAIR, 30, play(Array(13).fill('ok'), 40)), ch13 = chipsOf(hi13.html);
      if (!hi13.txt.includes('13 of 15 changes right') || hi13.txt.includes('before you stopped') || !hi13.txt.includes('– 0 no strum heard · 2 not reached') || ch13.pending !== 2 || ch13.miss !== 0)
        flag(`1ck stopped-clean: 13 right then Stop (87% of all) must keep the good-score headline but not call the 2 never reached "no strum heard": ${hi13.txt.slice(0, 220)} ${JSON.stringify(ch13)}`);
      const twelve = game(PAIR, 30, play(Array(12).fill('ok'), 40));
      if (!twelve.txt.includes('12 of 12 changes worked before you stopped.')) flag('1ck stopped-clean: 12 right and 3 never reached does not read "12 of 12 changes worked before you stopped."');
      const one = game(PAIR, 30, play(['ok'], 20));
      if (!one.txt.includes('1 of 1 change worked before you stopped.')) flag(`1ck stopped-clean: 1 right then Stop does not read "1 of 1 change worked before you stopped." (${one.txt.slice(0, 120)})`);
      run("setLang('es'); ccRenderDone();");
      if (!text('cc-body').replace(/\s+/g, ' ').includes('1 de 1 cambio funcionó antes de que pararas.')) flag('1ck stopped-clean (Spanish): 1 right then Stop does not read "1 de 1 cambio funcionó antes de que pararas."');
      if (!text('cc-body').replace(/\s+/g, ' ').includes('· 14 sin alcanzar')) flag('1ck stopped-clean (Spanish): the breakdown of 1 right and 14 never reached does not end with "· 14 sin alcanzar" (review round 3, F39)');
      run("setLang('en');");
      // one change the student REACHED and got wrong, among 4 right: not "every change reached" (the reviewer's mutant "ok >= reached - 1" passed every other test)
      const oneMiss = game(PAIR, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i === 4 ? 'miss' : null; }); cc.lastOnsetT = cc.changes[3].t + 400 + coachMicLatencyMs(); __t = cc.changes[4].t + 8000 + coachMicLatencyMs(); ccFinish(false);`);
      if (oneMiss.txt.includes('before you stopped') || !oneMiss.txt.includes(TOOFAST)) flag(`1ck stopped-clean: 4 right and 1 change reached and not heard (due 8 s before the Stop), then Stop, no longer reads as a low game: ${oneMiss.txt.slice(0, 200)}`);
      // a strum heard AFTER change 5 fell due, outside every window (a late one): change 5 was reached, so this is not "every change reached" (review R1-4)
      const late = game(PAIR, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i === 4 ? 'miss' : null; }); cc.lastOnsetT = cc.changes[4].t + 700 + coachMicLatencyMs(); __t = cc.changes[4].t + 1500 + coachMicLatencyMs(); ccFinish(false);`);
      if (late.txt.includes('before you stopped') || !late.txt.includes(TOOFAST)) flag(`1ck stopped-clean: 4 right, then a strum 0.7 s after change 5 fell due (outside its window) and Stop, reads "before you stopped" although the student tried change 5: ${late.txt.slice(0, 200)}`);
      // the same Stop with the last strum BEFORE change 5 fell due is the old reach case: change 5 was never reached, still clean
      const early5 = game(PAIR, 30, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i === 4 ? 'miss' : null; }); cc.lastOnsetT = cc.changes[3].t + 300 + coachMicLatencyMs(); __t = cc.changes[4].t + 1500 + coachMicLatencyMs(); ccFinish(false);`);
      if (!early5.txt.includes('4 of 4 changes worked before you stopped.')) flag(`1ck stopped-clean: 4 right, the last strum before change 5 fell due, Stop 1.5 s after it: not clean ("${early5.txt.slice(0, 160)}")`);
      // a Stop that is NOT all-right keeps counting the never-reached changes as before (out of scope on purpose): 3 right, 1 off, then Stop
      if (!game(PAIR, 30, play(['ok', 'ok', 'ok', 'off'], 20)).txt.includes('– 11 no strum heard')) flag('1ck stopped-clean: the breakdown of a Stop with one wrong change changed (it must still read "11 no strum heard")');
      // Change Up (not Power Chord Switch) takes the same branch: headline, advice, grey chips, the Again button highlighted
      run(`setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup('open'); ccPickRate(2); ccPickProg(0); cc.bpm = 60; cc.micOn = true; ccPrepare(false); cc.firstPlayAt = null; cc.unreached = 0; ccBeginStage(); __t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; }); __t = 25000 + 20000; ccFinish(false);`);
      const cuHtml = bodies['cc-body'] || '', cuTxt = text('cc-body').replace(/\s+/g, ' '), cuChips = chipsOf(cuHtml), cuAgain = /coach-start" onclick="ccAgain\(0\)"/.test(cuHtml);
      if (!cuTxt.includes('4 of 4 changes worked before you stopped.') || cuTxt.includes(TOOFAST) || cuTxt.includes('Drop ') || cuChips.pending < 1 || cuChips.miss !== 0 || !cuAgain)
        flag(`1ck stopped-clean (Change Up): ${cuTxt.slice(0, 200)} chips ${JSON.stringify(cuChips)}, Again highlighted ${cuAgain}`);
      song.stopChecks++;
      // a song switch: the rounds line counts only the changes reached in each round, and a round with none reached is not listed (review R1-5)
      const swr = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      if (!swr.txt.includes('Round 1 · 90 BPM: 4 of 4') || /Round 2/.test(swr.txt)) flag(`1ck stopped-clean: the rounds line of a song switch stopped 0.5 s into round 2 should read only "Round 1 · 90 BPM: 4 of 4": ${swr.txt.slice(0, 220)}`);
      // ---- review round 2: the cases above set results by hand with no onsets; a real game cannot be in that state (every right change needs a strum heard). These set the
      // last strum the mic heard (cc.lastOnsetT, arrival time; cc.prevOnsetT the one before it) the way ccLoop does, so the strum-time logic of ccFinish runs.
      if (!(Number(run('coachMicLatencyMs()')) > 0)) flag('1ck stopped-clean: the mic latency is 0 in this harness, so the strum-time cases below would be blind to a wrong sign');
      const gameR = (prog, bpm, rate, body, mode = 'power') => {
        run(`micRec = null; __saves = []; __starts = 0; __cbs = []; __t = 1000; setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup(${JSON.stringify(mode)}); cc.micOn = true; ccPickRate(${rate}); ccPickProg(${prog}); cc.bpm = ${bpm};
          ccPrepare(false); cc.firstPlayAt = null; cc.unreached = 0; ccBeginStage(); ${body}`);
        song.stopChecks++;
        return { txt: text('cc-body').replace(/\s+/g, ' '), html: bodies['cc-body'] || '' };
      };
      const LAT = 'coachMicLatencyMs()';
      // R2-1: the Stop click itself is heard (Every bar, 60 BPM; 3 right, change 4 swept while the hand went for Stop). A sound in the last 300 ms before the Stop is not a strum.
      const clickAt = ms => gameR(PAIR, 60, 0, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 3 ? 'ok' : i === 3 ? 'miss' : null; }); __t = cc.changes[3].t + 2500 + ${LAT}; cc.prevOnsetT = cc.changes[2].t + 40 + ${LAT}; cc.lastOnsetT = __t - ${ms}; ccFinish(false);`);
      const click120 = clickAt(120), click250 = clickAt(250), click400 = clickAt(400);
      for (const [g, ms] of [[click120, 120], [click250, 250]]) if (!g.txt.includes('3 of 3 changes worked before you stopped.')) flag(`1ck R2-1: a click ${ms} ms before the Stop (the Stop click) turns "3 of 3 changes worked before you stopped." into: ${g.txt.slice(0, 160)}`);
      if (click400.txt.includes('before you stopped')) flag('1ck R2-1: a sound 400 ms before the Stop (a strum, not the click) after change 4 fell due still reads "before you stopped"');
      // ---- review round 4: scripted runs of the REAL ccLoop. hit(t) = a strum played at t (the clock of c.t); stopAt(t) = the Stop pressed at t. Results of the first changes are set by hand.
      // Every sound heard reads as the chord of the change it opened (one pitch reading of its chord, in the strum's own frame): since rule A (2026-11-18) a sound with no
      // pitch is never the chord, and these cases (here, loopClick and R3-3 below) used one, which passed on timing alone. A Stop click that is not dropped still counts.
      const loopGame = (mode, prog, bpm, rate, body, recLive) => {
        run(`micRec = ${recLive ? '{ live: true, mode: "power", n: 30, srcRate: 1 }' : 'null'}; __saves = []; __starts = 0; __cbs = []; __t = 1000; setLang('en'); currentUser = { uid: 'pw-check' }; games = {}; ccSetup(${JSON.stringify(mode)}); cc.micOn = true; ccPickRate(${rate}); ccPickProg(${prog}); cc.bpm = ${bpm};
          ccPrepare(false); cc.firstPlayAt = null; cc.unreached = 0; ccBeginStage(); __t = 25000; __cbs[0](); ${recLive ? 'cc.firstPlayAt = 1000;' : ''}
          (function(){ const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pr: coachPitchReadings };
            try { const lat = coachMicLatencyMs();
              coachPitchReadings = () => { const c = cc.changes.find(x => x.pend); return c ? [{ t: performance.now(), midi: 48 + cc.classes[c.to][0] }] : []; }; coachAnalyser = {}; coachHfRms = 0; cc.smoothRms = 0.01; cc.smoothHf = 0;
              const hit = t => { __t = t + lat; cc.smoothRms = 0.01; coachReadFrame = () => 0.05; coachOnsetAt = __t; __ccLoop(); };
              const stopAt = t => { __t = t + lat; ccFinish(false); };
              const quiet = (from, to, step) => { for (let t = from; t <= to; t += step){ if (!cc || cc.phase !== 'play') break; __t = t + lat; coachReadFrame = () => 0.01; coachOnsetAt = 0; __ccLoop(); } };   // frames with no sound: ccLoop sweeps overdue changes
              ${body}
            } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; coachPitchReadings = keep.pr; }
          })();`);
        song.stopChecks++;
        return { txt: text('cc-body').replace(/\s+/g, ' '), html: bodies['cc-body'] || '', saves: JSON.parse(run('JSON.stringify(__saves)')) };
      };
      // R4-1: the first chord was strummed (heard), the change was missed, Stop: "No strum was heard" would be false. Three speeds; not the silent line, not "before the first change", and no "not reached" count under it.
      for (const [rate, label, strumBeat, stopBeat] of [[0, 'Every bar', 0.1, 5.5], [2, 'Every beat', 0.1, 2.5], [1, 'Every 2 beats', 0.1, 4.5]]) {
        const fz = loopGame('power', PAIR, 60, rate, `const c0 = cc.changes[0], b = cc.beatMs, ls = cc.listenStart; hit(ls + ${strumBeat} * b); stopAt(ls + ${stopBeat} * b);`);
        if (!fz.txt.includes('No change was heard before you stopped.') || fz.txt.includes('No strum was heard') || fz.txt.includes('before the first change') || fz.txt.includes('not reached') || fz.txt.includes(TOOFAST))
          flag(`1ck R4-1: ${label}: the first chord strummed (heard), no change heard, then Stop must read "No change was heard before you stopped." (not "No strum was heard"; no "not reached" count): ${fz.txt.slice(0, 220)}`);
      }
      { const sl4 = loopGame('power', PAIR, 60, 2, `const b = cc.beatMs, ls = cc.listenStart; stopAt(ls + 2.5 * b);`);
        if (!sl4.txt.includes('No strum was heard before you stopped.') || sl4.txt.includes('not reached')) flag(`1ck R4-1: nothing heard at all, two changes due, then Stop must read "No strum was heard before you stopped." with no "not reached" count under it: ${sl4.txt.slice(0, 200)}`);
        // the Stop click alone (the only sound) is not a strum: still the silent line
        const ck4 = loopGame('power', PAIR, 60, 2, `const b = cc.beatMs, ls = cc.listenStart; hit(ls + 2.4 * b); stopAt(ls + 2.5 * b);`);
        if (!ck4.txt.includes('No strum was heard before you stopped.')) flag(`1ck R4-1: a Stop click as the only sound heard turns the silent line into: ${ck4.txt.slice(0, 200)}`); }
      // R4-3: a REAL strum on change 5 (inside its window) and the click 180 ms later, the Stop 100 ms after the click: only the click's check is dropped, so "5 of 5", not "4 of 15 - too fast, Drop 5 BPM"
      for (const [rate, bpm, mode] of [[2, 60, 'power'], [2, 90, 'power'], [1, 60, 'power'], [2, 60, 'open']]) {
        const sc = loopGame(mode, mode === 'open' ? 0 : PAIR, bpm, rate, `cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; }); const c4 = cc.changes[4]; cc.lastOnsetT = cc.changes[3].t + 40 + lat; hit(c4.t + 150); hit(c4.t + 330); stopAt(c4.t + 430);`);
        if (!sc.txt.includes('5 of 5 changes worked before you stopped.') || sc.txt.includes('too fast') || sc.txt.includes('Drop '))
          flag(`1ck R4-3: ${mode === 'open' ? 'Change Up' : 'Power Chord Switch'} at ${bpm} BPM (speed ${rate}): a real strum on change 5, the Stop click 180 ms later, must read "5 of 5 changes worked before you stopped.": ${sc.txt.slice(0, 200)}`);
      }
      // Change Up: the click is dropped there too (the same ccLoop and ccFinish)
      for (const [rate, beatsAfter] of [[2, 1.5], [2, 2.2], [1, 1.7]]) {
        const cu = loopGame('open', 0, 60, rate, `cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; }); const c3 = cc.changes[3].t; cc.lastOnsetT = c3 + 40 + lat; hit(c3 + ${beatsAfter} * cc.beatMs - 120); stopAt(c3 + ${beatsAfter} * cc.beatMs);`);
        if (!cu.txt.includes('4 of 4 changes worked before you stopped.') || cu.txt.includes('too fast')) flag(`1ck R4-3: Change Up, speed ${rate}, 4 right then the Stop click ${beatsAfter} beats after the last strum: ${cu.txt.slice(0, 200)}`);
      }
      // R4-5: the dropped click leaves the saved take too: the take's events hold only the real strum (the console replays them), and it is the REAL strum that is left, in a pair and in a song switch
      for (const [prog, bpm, what] of [[PAIR, 60, 'a pair'], [SW, 90, 'a song switch']]) {
        const ev = loopGame('power', prog, bpm, 2, `cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; }); const c3 = cc.changes[3].t, b = cc.beatMs; cc.lastOnsetT = c3 + 40 + lat; hit(c3 + 1.3 * b); hit(c3 + 1.7 * b); stopAt(c3 + 1.8 * b);`, true);
        const m = ev.saves[0], c3 = Number(run('cc.changes[3].t')), b = Number(run('cc.beatMs'));
        if (!m || !Array.isArray(m.events) || m.events.length !== 1 || Math.abs(m.events[0].t - (c3 + 1.3 * b)) > 1)
          flag(`1ck R4-5: ${what} Stopped right after a real strum (played at change 4 + 1.3 beats) and the Stop click saves ${m && m.events ? m.events.length : 'no'} events, expected exactly the real strum: ${JSON.stringify(m && m.events).slice(0, 200)}`);
      }
      // R4-6 (M9): a song switch whose round 1 went by in silence (every change swept), Stopped 0.3 beats into round 2: changes HAD fallen due, so "before the first change" is false; no strum at all was heard
      { const m9 = loopGame('power', SW, 130, 2, `cc.changes.forEach(c => { c.result = 'miss'; }); __t = cc.listenStart + 9 * cc.beatMs; ccStageEnd(); __t = cc.listenStart; __cbs[1](); stopAt(cc.listenStart + 0.3 * cc.beatMs);`);
        if (!m9.txt.includes('No strum was heard before you stopped.') || m9.txt.includes('before the first change')) flag(`1ck R4-6: a song switch whose round 1 went by in silence, Stopped 0.3 beats into round 2, must read "No strum was heard before you stopped.": ${m9.txt.slice(0, 260)}`); }
      // ---- review round 5 (R5-1): the paths the first round-4 cases did not reach.
      // "Again": a second game on the SAME cc must not inherit the first game's strum count (loopGame starts every game with ccSetup, a fresh cc)
      { const ag = loopGame('power', PAIR, 60, 2, `const c0 = cc.changes[0], b0 = cc.beatMs; hit(c0.t + 0.1 * b0); hit(c0.t + 1.1 * b0); hit(c0.t + 2.1 * b0); stopAt(c0.t + 4 * b0);
          cc.phase = 'setup'; cc.micOn = true; cc.firstPlayAt = null; cc.unreached = 0; __cbs = []; __t = 200000; ccPrepare(true); ccBeginStage(); __t = 224000; __cbs[0](); stopAt(cc.listenStart + 2.5 * cc.beatMs);`);
        if (!ag.txt.includes('No strum was heard before you stopped.')) flag(`1ck R5-1: a silent second game (Again) after a game with strums must read "No strum was heard before you stopped." (the strum count carried over): ${ag.txt.slice(0, 200)}`); }
      // a song switch: round 1's first chord strummed, then silence; round 1's count must survive into round 2 (it is not reset per round): "No change was heard", not "No strum was heard"
      { const a3 = loopGame('power', SW, 130, 2, `hit(cc.listenStart + 0.1 * cc.beatMs); cc.changes.forEach(c => { c.result = 'miss'; }); __t = cc.listenStart + 9 * cc.beatMs; ccStageEnd(); __t = cc.listenStart; __cbs[1](); stopAt(cc.listenStart + 0.3 * cc.beatMs);`);
        if (!a3.txt.includes('No change was heard before you stopped.')) flag(`1ck R5-1: a song switch whose round 1 had a strum on its first chord, then silence, Stopped 0.3 beats into round 2, must read "No change was heard before you stopped.": ${a3.txt.slice(0, 220)}`); }
      // the Stop click in a LATER round of a song switch is dropped too: round 1 all right (7), round 2 three right, the click inside change 4's window, the Stop 120 ms later = 10 of 10
      { const lr = loopGame('power', SW, 130, 2, `cc.changes.forEach(c => { c.result = 'ok'; }); __t = cc.listenStart + 9 * cc.beatMs; ccStageEnd(); __t = cc.listenStart; __cbs[1](); cc.changes.forEach((c, i) => { c.result = i < 3 ? 'ok' : null; }); const c2 = cc.changes[2], c3 = cc.changes[3]; cc.lastOnsetT = c2.t + 40 + lat; hit(c3.t + 100); stopAt(c3.t + 220);`);
        if (!lr.txt.includes('10 of 10 changes worked before you stopped.')) flag(`1ck R5-1: a song switch, round 1 all right and 3 right in round 2, then the Stop click inside change 4's window, must read "10 of 10 changes worked before you stopped.": ${lr.txt.slice(0, 220)}`); }
      // the click window is on the ARRIVAL clock at any mic offset: a click 280 ms before the Stop with the Note Runner offset at 150 ms is still the click
      { const keepOff = run('nrOffsetMs'); run('nrOffsetMs = 150;');
        try { const l150 = loopGame('power', PAIR, 60, 2, `cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; }); const c3 = cc.changes[3].t, st = c3 + 1.5 * cc.beatMs; cc.lastOnsetT = c3 + 40 + lat; hit(st - 280); stopAt(st);`);
          if (!l150.txt.includes('4 of 4 changes worked before you stopped.')) flag(`1ck R5-1: with the mic offset at 150 ms, a click 280 ms before the Stop must be dropped ("4 of 4 changes worked before you stopped."): ${l150.txt.slice(0, 200)}`);
        } finally { run(`nrOffsetMs = ${keepOff === null || keepOff === undefined ? 'null' : keepOff};`); } }
      // the new "No change was heard" headline in Spanish
      { loopGame('power', PAIR, 60, 2, `const c0 = cc.changes[0], b = cc.beatMs; hit(cc.listenStart + 0.1 * b); stopAt(c0.t + 1.5 * b);`);
        run("setLang('es'); ccRenderDone();");
        if (!text('cc-body').replace(/\s+/g, ' ').includes('No se oyó ningún cambio antes de que pararas.')) flag('1ck R5-1 (Spanish): "No se oyó ningún cambio antes de que pararas." is missing from the first-chord-then-frozen screen');
        run("setLang('en');"); }
      // ---- 2026-11-09 (Jonathan): a Stop in a game where the mic heard NOTHING at all is neutral even when a change is more than 4 s past due (it used to read "this speed is too fast", "Drop 5 BPM"):
      // quiet frames sweep the overdue changes the way a real silent game does. Power Chord Switch with two or more unheard changes keeps its "strum a little firmer" screen.
      const SILENT = 'No strum was heard before you stopped.';
      for (const [what, mode, prog, bpm, rate, afterBeats, readout] of [['Power Chord Switch pair, Every beat, 30 BPM, 4.4 s after change 1', 'power', PAIR, 30, 2, 2.2, '30'], ['Change Up, Every bar, 60 BPM, 6 s after change 1', 'open', 0, 60, 0, 6, '60']]) {
        const sg = loopGame(mode, prog, bpm, rate, `const c0 = cc.changes[0], b = cc.beatMs; quiet(c0.t - b, c0.t + ${afterBeats} * b, b / 2); stopAt(c0.t + ${afterBeats} * b);`);
        const bpmShown = (/id="cc-done-bpm">(\d+) BPM</.exec(sg.html) || [])[1];
        const sgChips = chipsOf(sg.html);
        const sgTotal = Number(run('cc.changes.length'));
        if (sgChips.miss !== 0 || sgChips.ok !== 0 || sgChips.pending !== sgTotal || !sg.txt.includes(`· ${sgTotal} not reached`) || /– [1-9]\d* no strum heard/.test(sg.txt) || /Round \d/.test(sg.txt))
          flag(`1ck silent-stop: ${what}: the silent screen must draw every change grey "not reached" and count them so in the breakdown, never red "no strum heard" (review 2026-11-09): chips ${JSON.stringify(sgChips)}: ${sg.txt.slice(0, 220)}`);
        if (!sg.txt.includes(SILENT) || sg.txt.includes(TOOFAST) || sg.txt.includes(DROP) || !sg.txt.includes('Play it again, to the end.') || (mode === 'power' && bpmShown !== readout))
          flag(`1ck silent-stop: ${what}, nothing heard, then Stop must read "${SILENT}" with no tempo advice${mode === 'power' ? ` and the tempo row on ${readout}` : ''}: ${sg.txt.slice(0, 220)} (row ${bpmShown})`);
      }
      { const sw12 = loopGame('power', SW, 120, 2, `cc.changes.forEach(c => { c.result = 'miss'; }); __t = cc.listenStart + 9 * cc.beatMs; ccStageEnd(); __t = cc.listenStart; __cbs[1](); stopAt(cc.listenStart + 0.2 * cc.beatMs);`);
        if (!sw12.txt.includes(SILENT) || sw12.txt.includes(TOOFAST) || sw12.txt.includes(DROP)) flag(`1ck silent-stop: a song switch at 120 BPM whose round 1 went by in silence, Stopped 0.2 beats into round 2, must read "${SILENT}" with no tempo advice: ${sw12.txt.slice(0, 240)}`); }
      { const fm = loopGame('power', PAIR, 30, 2, `const c0 = cc.changes[0], b = cc.beatMs; quiet(c0.t - b, c0.t + 3.2 * b, b / 2); stopAt(c0.t + 3.2 * b);`);
        if (fm.txt.includes(SILENT) || !fm.txt.includes(HINT) || fm.txt.includes(TOOFAST)) flag(`1ck silent-stop: Power Chord Switch with two unheard changes more than 4 s past due must keep the "strum a little firmer" screen, not the silent line or "too fast": ${fm.txt.slice(0, 240)}`); }
      // a strum WAS heard (late, outside every window, so no change was graded) and the Stop comes long after: the student tried, so the old "too fast" screen stays; only total silence is neutral
      // (Change Up since 2026-11-14: in Power Chord Switch no strum after the first change is outside every change any more, ccSpanRule; there the
      // same late strum counts for change 1, below)
      { const lt = loopGame('open', 0, 60, 0, `const c0 = cc.changes[0], b = cc.beatMs; quiet(c0.t - b, c0.t + b, b / 2); hit(c0.t + 1.5 * b); stopAt(c0.t + 3 * b);`);
        if (lt.txt.includes(SILENT) || !lt.txt.includes(TOOFAST)) flag(`1ck silent-stop: Change Up: a strum heard 1.5 beats after change 1 fell due (no change graded), then Stop 3 beats after it, must keep the "too fast" screen, not the silent one: ${lt.txt.slice(0, 240)}`); }
      { const lp = loopGame('power', PAIR, 30, 0, `const c0 = cc.changes[0], b = cc.beatMs; quiet(c0.t - b, c0.t + b, b / 2); hit(c0.t + 1.5 * b); stopAt(c0.t + 3 * b);`);
        if (lp.txt.includes(SILENT) || !lp.txt.includes('1 of 1 change worked before you stopped.')) flag(`1ck silent-stop: Power Chord Switch: a strum of the new chord 1.5 beats after change 1 (inside its span) then Stop must count change 1 right ("1 of 1 change worked before you stopped."): ${lp.txt.slice(0, 240)}`); }
      // a game that RUNS TO THE END in silence (nobody pressed Stop) never says "before you stopped": Change Up keeps its old screen there
      { const en = loopGame('open', 0, 60, 0, `const b = cc.beatMs; quiet(cc.listenStart, cc.listenStart + 80 * b, b / 2);`);   // ccLoop ends the game itself when the time runs out
        if (en.txt.includes(SILENT) || en.txt.includes('before you stopped')) flag(`1ck silent-stop: a Change Up game that ran to its end in silence reads "before you stopped" although nobody pressed Stop: ${en.txt.slice(0, 240)}`); }
      // R3-1 (review round 3): the same Stop click, heard by the REAL ccLoop. When the click lands inside a change's window (always at "Every beat", half the time at "Every 2 beats", a quarter at "Every bar") ccLoop matches the
      // click to a change as an open check and ccFinish used to grade it (a ✓ on a change never played; "5 of 15, too fast" after 4 right). R2-1 above sets the onset times by hand and
      // never runs ccLoop. 4 right, then the click 120 ms before the Stop, `beatsAfter` beats after change 4's strum.
      const loopClick = (rate, beatsAfter, clickMs) => gameR(PAIR, 60, rate, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : null; });
        (function(){ const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pr: coachPitchReadings };
          try { const lat = coachMicLatencyMs(), c3 = cc.changes[3].t;
            coachPitchReadings = () => { const c = cc.changes.find(x => x.pend); return c ? [{ t: performance.now(), midi: 48 + cc.classes[c.to][0] }] : []; }; coachAnalyser = {}; coachHfRms = 0; cc.smoothRms = 0.01; cc.smoothHf = 0; cc.lastOnsetT = c3 + 40 + lat;
            const stopT = c3 + ${beatsAfter} * cc.beatMs + lat;
            __t = stopT - ${clickMs}; coachReadFrame = () => 0.05; coachOnsetAt = __t; __ccLoop();
            __t = stopT; ccFinish(false);
          } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; coachPitchReadings = keep.pr; }
        })();`);
      for (const [rate, beatsAfter] of [[2, 1.5], [2, 2.2], [1, 1.7], [1, 2.6]]) {
        const lc = loopClick(rate, beatsAfter, 120);
        if (!lc.txt.includes('4 of 4 changes worked before you stopped.') || lc.txt.includes('too fast') || lc.txt.includes('Drop '))
          flag(`1ck R3-1: 4 right, then the Stop click (120 ms before the Stop, heard by the real ccLoop) ${beatsAfter} beats after the last strum, "${rate === 2 ? 'Every beat' : 'Every 2 beats'}" is graded as a change: ${lc.txt.slice(0, 200)}`);
      }
      // R3-3 (F4): ccLoop must record the strum BEFORE the latest one (cc.prevOnsetT), because ccFinish falls back to it when the latest sound is the Stop click. "Every bar", 60 BPM: changes 1-3 right,
      // change 4 strummed 0.7 beat late (outside its window, so no open check), then the click and the Stop. The late strum means change 4 was tried: "too fast", not "3 of 3 before you stopped".
      // Change Up since 2026-11-14 (in Power Chord Switch the late strum is inside change 4's span and counts: the second run below).
      for (const [mode, prog] of [['open', 0], ['power', PAIR]]) { const f4 = gameR(prog, 60, 0, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 3 ? 'ok' : null; });
          (function(){ const keep = { rf: coachReadFrame, an: coachAnalyser, hf: coachHfRms, at: coachOnsetAt, pr: coachPitchReadings };
            try { const lat = coachMicLatencyMs(), c3 = cc.changes[3].t;
              coachPitchReadings = () => { const c = cc.changes.find(x => x.pend); return c ? [{ t: performance.now(), midi: 48 + cc.classes[c.to][0] }] : []; }; coachAnalyser = {}; coachHfRms = 0; cc.smoothRms = 0.01; cc.smoothHf = 0; cc.lastOnsetT = cc.changes[2].t + 40 + lat;
              __t = c3 + 0.7 * cc.beatMs + lat; coachReadFrame = () => 0.05; coachOnsetAt = __t; __ccLoop();
              coachReadFrame = () => 0.01; cc.smoothRms = 0.01;
              const stopT = c3 + 2.6 * cc.beatMs + lat;
              __t = stopT - 120; coachReadFrame = () => 0.05; coachOnsetAt = __t; __ccLoop();
              __t = stopT; ccFinish(false);
            } finally { coachReadFrame = keep.rf; coachAnalyser = keep.an; coachHfRms = keep.hf; coachOnsetAt = keep.at; coachPitchReadings = keep.pr; }
          })();`, mode);
        if (mode === 'open' && (f4.txt.includes('before you stopped') || !f4.txt.includes('too fast'))) flag(`1ck R3-3: Change Up: 3 right, a late strum on change 4 (outside its window), then the Stop click, reads clean (the strum before the click is not remembered): ${f4.txt.slice(0, 200)}`);
        if (mode === 'power' && !f4.txt.includes('4 of 4 changes worked before you stopped.')) flag(`1ck R3-3: Power Chord Switch: 3 right, a strum 0.7 beat after change 4 (inside its span), then the Stop click: change 4 must count ("4 of 4 changes worked before you stopped."): ${f4.txt.slice(0, 200)}`); }
      // the same sound 400 ms before the Stop is a strum (a hand cannot do both): the change it matched stays a real try, so the clean screen is not shown
      { const st400 = loopClick(2, 1.5, 400).txt;
        if (!st400.includes('5 of 5 changes worked before you stopped.')) flag(`1ck R3-1: a sound 400 ms before the Stop (a real strum, heard by the real ccLoop) must stay a try that is graded (5 of 5), not be dropped like the Stop click: ${st400.slice(0, 200)}`); }
      // the clock of the strum time: played = arrival - latency. A strum that PLAYED just before change 5 fell due (arrived after it) leaves 5 never reached; one played 300 ms after it reached it
      const strumAt = off => gameR(PAIR, 30, 0, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : i === 4 ? 'miss' : null; }); cc.lastOnsetT = cc.changes[4].t + ${off}; __t = cc.changes[4].t + 1500 + ${LAT}; ccFinish(false);`);
      const before5 = strumAt(`${LAT} / 2`), after5 = strumAt(`300 + ${LAT}`);
      if (!before5.txt.includes('4 of 4 changes worked before you stopped.')) flag(`1ck round 2: a strum played just before change 5 fell due (it arrives after it) makes change 5 "reached" (the latency has the wrong sign): ${before5.txt.slice(0, 160)}`);
      if (after5.txt.includes('before you stopped')) flag(`1ck round 2: a strum played 300 ms after change 5 fell due still leaves change 5 "never reached": ${after5.txt.slice(0, 160)}`);
      // a song switch: round 1's last strum was LATE (after change 5 fell due), then the Stop 0.5 s into round 2: change 5 was reached, so not clean
      const prevLate = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); cc.lastOnsetT = cc.changes[4].t + 700 + ${LAT}; __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      if (prevLate.txt.includes('before you stopped')) flag(`1ck round 2: a song switch whose round 1 ended with a late strum after change 5, Stopped 0.5 s into round 2, reads "before you stopped" (round 1's last strum is not remembered): ${prevLate.txt.slice(0, 160)}`);
      // a song switch: a strum already heard in round 2 (outside every window) means the hand was playing, not going for Stop: round 1's swept tail is not a reach
      const r2strum = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 4 ? 'ok' : 'miss'; }); cc.lastOnsetT = cc.changes[3].t + 40 + ${LAT}; __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); cc.lastOnsetT = __t + 100; __t += 600; ccFinish(false);`);
      if (r2strum.txt.includes('before you stopped')) flag(`1ck round 2: a song switch with a strum heard in round 2 (outside every window), Stopped 0.6 s in, still treats round 1's swept tail as never reached: ${r2strum.txt.slice(0, 160)}`);
      // nothing reached is ONLY "no change reached": 6 changes heard and not a strum (all due long before the Stop) is the strum-firmer screen (Power Chord Switch)
      const sixMiss = game(PAIR, 60, play(Array(6).fill('miss'), 20));
      if (sixMiss.txt.includes('You stopped before the first change.') || !sixMiss.txt.includes(HINT)) flag(`1ck stopped-early: 6 changes not heard (due long before the Stop), then Stop, reads "You stopped before the first change." or loses the strum-firmer hint: ${sixMiss.txt.slice(0, 200)}`);
      // out-of-scope Stops keep everything as it was: no grey chips, no "not reached", rounds line with full totals
      const offStop = game(PAIR, 30, play(['ok', 'ok', 'ok', 'off'], 20)), offChips = chipsOf(offStop.html);
      if (offChips.pending !== 0 || offStop.txt.includes('not reached')) flag(`1ck round 2: a Stop with a wrong change among the reached ones got grey chips or "not reached": ${JSON.stringify(offChips)} ${offStop.txt.slice(0, 160)}`);
      if (heard.txt.includes('not reached') || chipsOf(heard.html).pending !== 0) flag('1ck round 2: a Stop with 10 strums not heard got "not reached" or grey chips');
      const swOff = game(SW, 90, `__t = 25000; __cbs[0](); cc.changes.forEach((c, i) => { c.result = i < 3 ? 'ok' : i === 3 ? 'off' : 'miss'; }); cc.lastOnsetT = cc.changes[3].t + 40 + ${LAT}; __t = 25000 + 9 * 60000 / 90; ccStageEnd(); __t = cc.listenStart; __cbs[1](); __t += 500; ccFinish(false);`);
      if (!swOff.txt.includes('Round 1 · 90 BPM: 3 of 7') || !swOff.txt.includes('Round 2 · 95 BPM: 0 of 7')) flag(`1ck round 2: the rounds line of a Stop with a wrong change must keep full totals (Round 1: 3 of 7, Round 2: 0 of 7): ${swOff.txt.slice(0, 220)}`);
      const setupOf = () => { const h = bodies['cc-body'] || ''; return JSON.stringify([run('cc.bpm'), (/id="cc-bpm-readout">(\d+) BPM</.exec(h) || [])[1], (/id="cc-bpm-slider"[^>]* max="(\d+)"/.exec(h) || [])[1], (/id="cc-bpm-slider"[^>]* value="(\d+)"/.exec(h) || [])[1], run("sessionStorage.getItem('pwBpm')"), /(\d+) BPM[^<]*[^\d]*?(\d+) BPM[^<]*[^\d]*?(\d+) BPM/.exec((/id="cc-ladder-note">(.*?)<\/div>/s.exec(h) || [])[1] || '') ? 'rounds' : 'none']); };
      run(`setLang('en'); ccSetup('power'); ccPickRate(2); ccPickProg(${PAIR}); ccSetBpm(140); ccRenderSetup();`);   // ccSetBpm only updates the readout in place, so draw the screen the student would see
      const pairSetup = setupOf();
      run(`ccPickProg(${SW});`);
      const swSetup = setupOf(), swNote = (/id="cc-ladder-note">(.*?)<\/div>/s.exec(bodies['cc-body'] || '') || [])[1] || '';
      run('ccPickRate(1);'); const swRedraw = setupOf();   // a redraw of the song switch's setup (a speed click) must not bring the pair's 140 back
      if (!swRedraw.startsWith('[130,"130","130","130"')) flag(`1ck song-switch setup: after a speed click on a song switch the setup reads ${swRedraw}, expected 130 (the held pair tempo came back onto the song switch)`);
      run(`ccNudgeBpm(5);`); const swNudge = run('cc.bpm'); run(`ccSetBpm(140);`); const swSet = run('cc.bpm'); run('ccRenderSetup();'); const swAfter = setupOf();
      run(`ccPickProg(${PAIR});`); const pairAgain = (/id="cc-bpm-slider"[^>]* max="(\d+)"/.exec(bodies['cc-body'] || '') || [])[1];
      if (!pairSetup.startsWith('[140,"140","140","140"')) flag(`1ck song-switch setup: a pair at 140 reads ${pairSetup}, expected 140 on the readout, slider top and value`);
      if (!swSetup.startsWith('[130,"130","130","130","130"') || !/130 BPM.*135 BPM.*140 BPM/.test(swNote.replace(/<[^>]*>/g, ''))) flag(`1ck song-switch setup: a song switch after a pair at 140 reads ${swSetup} with rounds "${swNote.replace(/<[^>]*>/g, '')}", expected 130 on the readout, slider top and value and the session, and rounds 130 / 135 / 140`);
      if (!swAfter.startsWith('[130,"130","130","130"') || Number(swNudge) !== 130 || Number(swSet) !== 130) flag(`1ck song-switch setup: +5 at 130 gives ${swNudge} and setting 140 gives ${swSet}; a song switch stays at 130`);
      run(`ccSetup('power'); ccPickRate(2); ccPickProg(${PAIR}); ccSetBpm(140); ccPickProg(${SW}); ccPickProg(${PAIR}); ccRenderSetup();`);   // looking at a song switch and coming back, setting no tempo there
      const pairBack = JSON.stringify([run('cc.bpm'), (/id="cc-bpm-readout">(\d+) BPM</.exec(bodies['cc-body'] || '') || [])[1], (/id="cc-bpm-slider"[^>]* value="(\d+)"/.exec(bodies['cc-body'] || '') || [])[1]]);
      if (pairBack !== '[140,"140","140"]') flag(`1ck song-switch setup: a pair at 140, a look at a song switch and back reads ${pairBack}; the pair's 140 must come back (review R1-6)`);
      run(`ccPickProg(${SW}); ccSetBpm(125); ccPickProg(${PAIR});`);
      if (Number(run('cc.bpm')) !== 125) flag(`1ck song-switch setup: a tempo set on the song switch (125) is replaced by the held pair tempo: ${run('cc.bpm')}`);
      if (String(pairAgain) !== '140') flag(`1ck song-switch setup: back on a pair the slider's top is ${pairAgain}, expected 140`);
      song.stopChecks += 1;
    }
    {
      // near the top: a song switch cannot start above 130, so the Again row and its button must say 130 after a perfect game at 140
      const top = game(SW, 140, `__t = 25000; __cbs[0](); for (let k = 0; k < 3; k++) { cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd(); if (k < 2) __cbs[k + 1](); }`);
      const shown = (/id="cc-done-bpm">(\d+) BPM</.exec(top.html) || [])[1], label = run('ccDoneAgainText()'), played = run('JSON.stringify(ccLadderBpms(cc.nextBpm))');
      if (shown !== '130' || !String(label).includes('130') || played !== '[130,135,140]') flag(`1ck: after a perfect song switch at the top the done screen reads ${shown} BPM, its button "${label}", and Again plays ${played}; want 130 and [130,135,140]`);
      run('ccDoneNudge(5)');
      if (run('cc.nextBpm') !== 130 && run('cc.nextBpm') !== '130') flag(`1ck: +5 on a song switch's done row at 130 gives ${run('cc.nextBpm')}; it must stay at 130 (135 plays as 130)`);
      // a pair may go to 140: perfect at 135 recommends 140, and +5 stays there
      game(PAIR, 135, `__t = 25000; __cbs[0](); cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd();`);
      const pairTop = [run('cc.nextBpm')]; run('ccDoneNudge(5)'); pairTop.push(run('cc.nextBpm'));
      if (pairTop.map(Number).join() !== '140,140') flag(`1ck: a perfect pair at 135 recommends ${pairTop[0]} and +5 then gives ${pairTop[1]}; a pair goes up to 140 (want 140 and 140)`);
    }
    // The real ccStart (Again): its resets run before its first await, so with the microphone calls left hanging it can be called here. A second game must not inherit
    // the first game's play time (a count-in Stop would then save a stub over the full take) or its never-reached count.
    run(`globalThis.__keepSt = { a: micRecShouldAsk, e: coachEnsureRunning, m: coachAcquireMic, s: coachStream };
      micRecShouldAsk = () => false; coachEnsureRunning = () => new Promise(() => {}); coachAcquireMic = () => new Promise(() => {}); coachStream = null;
      ccSetup('power'); cc.phase = 'done'; cc.firstPlayAt = 5000; cc.unreached = 7; cc.nextBpm = 77; ccStart(true);`);
    const afterStart = JSON.parse(run('JSON.stringify([cc.firstPlayAt, cc.unreached, cc.nextBpm])'));
    if (afterStart[0] !== null || afterStart[1] !== 0 || afterStart[2] !== null) flag(`1ck: ccStart (Again) leaves firstPlayAt/unreached/nextBpm at ${JSON.stringify(afterStart)}, expected [null,0,null] (a second game would inherit the first game's; the done row's tempo opens fresh after each game)`);
    song.stopChecks++;
    run(`micRecShouldAsk = __keepSt.a; coachEnsureRunning = __keepSt.e; coachAcquireMic = __keepSt.m; coachStream = __keepSt.s;`);
    run(`coachCountIn = __keepCI; performance.now = __keepPN; micRec = null; cc = null; ccStop();`);
    /* The red label is on every screen of a recorded take (each screen replaces #cc-body); every round starts on a clean grid (a leftover
       gridOffset or onset time from round 1 would grade round 2 late); a ladder is always three rising tempos; and a student who said yes is not
       told "no sound is recorded" on any Power Chord Switch screen (Change Up, which never records, still says it). */
    run(`micRec = null; setLang('en'); ccSetup('power'); ccPickRate(2); ccPickProg(${SONGS[0].idx}); cc.bpm = 60; ccPrepare(false); ccBeginStage();`);
    const hasLabel = () => /id="micrec-on"/.test(bodies['cc-body']);
    const seen = [hasLabel()];
    run(`cc.phase = 'play'; ccRenderPlay();`); seen.push(hasLabel());
    run(`cc.gridOffset = 123; cc.lastOnsetT = 5; cc.smoothRms = 9; cc.smoothHf = 9; cc.lastPitchT = 7; cc.lastBeat = 11; cc.changes.forEach(c => { c.result = 'ok'; }); ccStageEnd();`);
    seen.push(hasLabel());
    run(`cc.phase = 'play'; ccRenderPlay();`); seen.push(hasLabel());
    song.recChecks++;
    if (!seen.every(Boolean)) flag(`1ck: the "Recording this take" label is missing on screen(s) ${seen.map((v, i) => (v ? '' : ['round 1 count-in', 'round 1 play', 'round 2 count-in', 'round 2 play'][i])).filter(Boolean).join(', ')} of a recorded take`);
    const fresh = run('JSON.stringify([cc.gridOffset, cc.lastOnsetT, cc.smoothRms, cc.smoothHf, cc.lastPitchT, cc.lastBeat])');
    if (fresh !== JSON.stringify([0, -1e9, 0, 0, 0, -1])) flag(`1ck: round 2 starts with a leftover grid from round 1 (gridOffset, lastOnsetT, smoothRms, smoothHf, lastPitchT, lastBeat = ${fresh})`);
    /* Bases 10..140 in 5s (the floor is 10 since 2026-11-05). Each round is 5 BPM faster (2026-11-05, Jonathan: "don't increase it so quickly"; it was 15). */
    const ladders = JSON.parse(run('JSON.stringify(Array.from({ length: 27 }, (_, k) => ccLadderBpms(10 + k * 5)))'));
    song.recChecks++;
    ladders.forEach((l, k) => { if (!(l[0] < l[1] && l[1] < l[2]) || l[2] > 140 || l[0] > 10 + k * 5 || l[0] < 10 || l[1] - l[0] !== 5 || l[2] - l[1] !== 5) flag(`1ck: a base of ${10 + k * 5} BPM gives rounds ${l.join('/')} — three tempos 5 apart between 10 and 140 are needed`); });
    if (JSON.stringify(ladders[0]) !== '[10,15,20]' || JSON.stringify(ladders[4]) !== '[30,35,40]' || JSON.stringify(ladders[10]) !== '[60,65,70]' || JSON.stringify(ladders[24]) !== '[130,135,140]' || JSON.stringify(ladders[26]) !== '[130,135,140]') flag(`1ck: ladder tempos for bases 10/30/60/130/140 are ${[0, 4, 10, 24, 26].map(i => ladders[i].join('/')).join(' | ')}`);
    run(`micRecWanted = () => true;`);
    const foot = (setup, kind) => {
      run(setup); song.recChecks++;
      return { html: bodies['cc-body'], flat: text('cc-body'), kind };
    };
    const footRec = String(run(`t('coach.footRec')`)).replace(/\s+/g, ' '), footNone = String(run(`t('coach.foot')`)).replace(/\s+/g, ' ');
    const screens = [
      foot(`ccSetup('power'); ccPickProg(1);`, 'Power Chord Switch setup'),
      foot(`ccSetup('power'); cc.phase = 'play'; cc.ladder = false; cc.bpm = 60; cc.rateIdx = 2; cc.bpc = 1; cc.changes = [{ from: 'F5', to: 'G5', result: 'ok' }]; ccRenderDone();`, 'Power Chord Switch done screen')
    ];
    for (const sc of screens) if (!/data-rec/.test(sc.html) || !sc.flat.includes(footRec) || sc.flat.includes(footNone)) flag(`1ck: the ${sc.kind} does not tell a student who said yes that takes are saved (data-rec, "${footRec.slice(0, 40)}…")`);
    const cuScreen = foot(`ccSetup('open');`, 'Change Up setup');
    if (/data-rec/.test(cuScreen.html) || cuScreen.flat.includes(footRec) || !cuScreen.flat.includes(footNone)) flag('1ck: Change Up never records, so its footer must keep saying no sound is recorded');
    run(`micRecWanted = __orig.micRecWanted;`);
    run('micRecStop = __orig.micRecStop; micRecSave = __orig.micRecSave; micRecStart = __orig.micRecStart; micRecAbort = __orig.micRecAbort; micRec = null;');
    /* The question first: with an unanswered consent, Start asks and does not start. */
    run("micRecShouldAsk = () => true; ccSetup('power'); ccStart(true);"); song.recChecks++;
    if (!/micRecConsent\(true,'pw'\)/.test(bodies['cc-body']) || run('cc.phase') !== 'setup') flag('1ck: Start with an unanswered consent does not ask first (or started anyway)');
    if (run('cc.pendingAgain') !== true) flag('1ck: a replay (Again) that has to ask the consent question forgets it was a replay');
    run('micRecShouldAsk = __orig.micRecShouldAsk;');
    const consentBody = jsFunctionBody(siteSource('coach.js', ROOT), 'micRecConsent'), startSrc = jsFunctionBody(siteSource('coach.js', ROOT), 'ccStart');
    if (!consentBody || !/game === 'pw'\) ccStart\(!!\(cc && cc\.pendingAgain\)\)/.test(consentBody)) flag("1ck: micRecConsent does not start Power Chord Switch for game 'pw' (passing on whether it was a replay)");
    const startCode = startSrc ? stripJsComments(startSrc) : '';
    if (!/if \(ccIsPower\(\) && micRecShouldAsk\(\) && ccBody\(\)\)\{/.test(startCode) || (startCode.match(/micRecShouldAsk/g) || []).length !== 1) flag('1ck: ccStart must ask the consent question for Power Chord Switch only, in one place (Change Up never records)');
    const loopCode = stripJsComments(jsFunctionBody(siteSource('coach.js', ROOT), 'ccLoop') || '');
    if (!/if \(micRec && micRec\.live\) cc\.evLog\.push\(\{ t: at - lat, stage: cc\.stage \}\)/.test(loopCode)) flag('1ck: ccLoop no longer logs each strum heard (cc.evLog) while a take is recording');
    const rulesTxt = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');
    if ((rulesTxt.match(/takeId\.matches\(request\.auth\.uid \+ '-\(coach\|nr\|pw\|fret\|rnw\|psg\)'\)/g) || []).length !== 2 || /\(coach\|nr\|pw\|fret\|rnw\|psg\)[^']/.test(rulesTxt.replace(/\(coach\|nr\|pw\|fret\|rnw\|psg\)'\)/g, ''))) flag("1ck: firestore.rules must accept exactly the take id '<uid>-(coach|nr|pw|fret|rnw|psg)' on the take AND its chunks (two anchored matches, no wildcard after the id) — publish it in the console before the code writes");
    /* Evaluate-all MEASURES Power Chord Switch takes since 2026-11-04 (teacher.js micEvalTakePw): 1cl runs it. */
    /* The clearer feedback. */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)}); ccSetup('power'); cc.phase = 'play'; cc.ladder = false; cc.bpm = 60; cc.rateIdx = 2; cc.bpc = 1;
        cc.changes = [{ from: 'F5', to: 'G5', result: 'ok' }, { from: 'G5', to: 'F5', result: 'off' }, { from: 'F5', to: 'G5', result: 'miss' }, { from: 'G5', to: 'F5', result: 'ok' }]; ccRenderDone();`); song.recChecks++;
      const html = bodies['cc-body'], flat = text('cc-body');
      const wantLine = run("t('games.pw.breakdown', { ok: 2, off: 1, miss: 1 })");   // Power Chord Switch's own line since 2026-11-14 (no "on time")
      if (!flat.includes(String(wantLine).replace(/\s+/g, ' ')) || !/\u2713 2\b/.test(wantLine) || !/\u2717 1\b/.test(wantLine) || !/\u2013 1\b/.test(wantLine)) flag(`1ck: (${lang}) the done screen does not count right / wrong chord / no strum (2 / 1 / 1): "${wantLine}"`);
      const chips = (html.match(/<span class="coach-chip [^"]*">([^<]*)</g) || []).map(x => x.replace(/^.*">/, '').replace(/<$/, ''));
      if (chips.join('|') !== '\u2713 G5|\u2717 F5|\u2013 G5|\u2713 F5') flag(`1ck: (${lang}) the done screen's chips read ${JSON.stringify(chips)}, expected ✓ G5|✗ F5|– G5|✓ F5`);
    }
    /* The big line on the play screen: every result says its symbol, the chord and the words, in both languages, and the row is there from the start. */
    for (const lang of ['en', 'es']) {
      run(`setLang(${JSON.stringify(lang)}); ccSetup('power'); ccPickRate(2); ccPickProg(1); cc.bpm = 60; ccPrepare(false); ccBeginStage(); cc.phase = 'play'; ccRenderPlay();`);
      if (!/id="cc-last"/.test(bodies['cc-body'])) flag(`1ck: (${lang}) the play screen has no big last-change line`);
      /* a wrong change with no pitch reading at all says "notes not heard clearly" (quiet), in the wrong colour (rule A, review 2026-11-18 R1-1) */
      for (const [res, sym, cls, key, rd] of [['ok', '\u2713', 'ok', 'ok', [48]], ['off', '\u2717', 'wrong', 'wrong', [49, 50]], ['off', '\u2717', 'wrong', 'quiet', []], ['miss', '\u2013', 'miss', 'miss', undefined]]) {
        run(`cc.lastShown = null; cc.changes[0].result = ${JSON.stringify(res)}; cc.changes[0].readings = ${JSON.stringify(rd)}; ccChipRefresh(0);`); song.recChecks++;
        const got = els['cc-last'].textContent, want = run(`t('games.pw.last.${key}', { chord: pwChordName(cc.changes[0].to) })`);
        if (got !== want || !got.startsWith(sym) || !got.includes(run('cc.changes[0].to')) || els['cc-last'].className !== 'cc-last ' + cls) flag(`1ck: (${lang}) a "${res}" change (${key}) shows "${got}" in class "${els['cc-last'].className}", expected "${want}" in "cc-last ${cls}"`);
        if (key !== 'quiet' && got === run(`t('games.pw.last.quiet', { chord: pwChordName(cc.changes[0].to) })`)) flag(`1ck: (${lang}) a "${res}" change with readings ${JSON.stringify(rd)} says the notes were not heard`);
      }
      /* Power Chord Switch's done screen: strums heard with no notes count with the unheard ones for "strum a little firmer" (R1-1); 1 or 2
         readings off the chord are a wrong chord and do not. */
      for (const [rd, wantFirmer] of [[[], true], [[49], false]]) {
        run(`ccSetup('power'); cc.phase = 'play'; cc.ladder = false; cc.bpm = 60; cc.rateIdx = 2; cc.bpc = 1;
          cc.changes = [{ from: 'F5', to: 'G5', result: 'ok' }, { from: 'G5', to: 'F5', result: 'off', readings: ${JSON.stringify(rd)} }, { from: 'F5', to: 'G5', result: 'off', readings: ${JSON.stringify(rd)} }, { from: 'G5', to: 'F5', result: 'off', readings: [49, 50, 51] }]; ccRenderDone();`); song.recChecks++;
        const firmerLine = run("t('games.pw.advice.firmer')");
        if (text('cc-body').includes(String(firmerLine).replace(/\s+/g, ' ')) !== wantFirmer) flag(`1ck: (${lang}) 1 right, 2 wrong with readings ${JSON.stringify(rd)} and 1 wrong chord: the done screen ${wantFirmer ? 'does not say' : 'says'} "strum a little firmer"`);
      }
    }
    run("setLang('en')");
    run(`ccLoop = globalThis.__ccLoop; coachCountIn = globalThis.__coachCountIn; saveGames = globalThis.__saveGames; currentUser = null; games = {};`);
    run(`setLang('en')`);
    /* The computer never picks a song, best keys, pair keys unchanged. */
    const songDraws = JSON.parse(run(`JSON.stringify(Array.from({ length: 2000 }, () => ccRandomPair()))`));
    const pairKeys = new Set(LOOPS.filter(l => l.group !== 'song' && !l.random).map(l => [...l.chords].sort().join()));
    if (songDraws.some(d => d.length !== 2 || !pairKeys.has([...d].sort().join()))) flag('1ck: ccRandomPair drew something that is not a listed pair (a song?)');
    const bestKeys = SONGS.map(s => run(`ccBestKey(CC_POWER_PROGRESSIONS[${s.idx}], 2)`));
    if (new Set(bestKeys).size !== SONGS.length || bestKeys.some((k, i) => k !== `ccBest:SONG:${SONGS[i].song}:${SONGS[i].chords.join('-')}:beat`)) flag(`1ck: song best-score keys are ${JSON.stringify(bestKeys)}, expected ccBest:SONG:<slug>:<a>-<b>:beat, one each`);
    const pk = run(`ccBestKey({ chords: ['F5', 'G5'] }, 2)`);
    if (pk !== 'ccBest:F5-G5:beat') flag(`1ck: a pair's best-score key changed to "${pk}" (a student's saved bests would be lost)`);
    const pairPlan = JSON.parse(run(`JSON.stringify(ccRoundPlan(CC_POWER_PROGRESSIONS[1], CC_POWER_PROGRESSIONS[1].chords, CC_RATES[1]))`));
    if (pairPlan.slots !== 12 || pairPlan.ladder || pairPlan.rounds !== 1) flag(`1ck: a pair's round changed (${pairPlan.slots} slots at "Every 2 beats", expected 12, one round)`);
    const SONG_PIN = { recChecks: 26, readingChecks: 21, ratioChecks: 165, gridChecks: 60, pickChecks: 68, hintChecks: 20, topChecks: 68, stopChecks: 101, songs: 2, entries: 16, cardSwitches: 16, hints: 16 * 7 * 2, setups: 16 * 3 * 2, dones: 16 * 2, rounds: 16 * 3, nudges: 16 * 2 };
    for (const [k, n] of Object.entries(SONG_PIN)) if (song[k] !== n) flag(`1ck: ${song[k]} ${k}, pinned ${n} — the check went partly blind (or grew: re-pin on purpose)`);
    songCounts = song;
    run(`setLang('en'); cc = null; ccStop();`);
  } catch (e) { flag(`1ca: rendering threw (${e.message}) — a coach.js function was renamed or now needs more of the page`); return; }

  for (const [k, n] of Object.entries(EXPECT)) {
    if (counts[k] !== n) flag(`1ca: rendered ${counts[k]} ${k}, pinned ${n} — the check went partly blind (or grew: re-pin EXPECT on purpose)`);
  }
  if (bad === 0 && songCounts) { head('1ck. Power Chord Switch song switches: each activity is checked against its card and the three rounds are run'); ok(`${songCounts.songs} songs, ${songCounts.entries} switch activities (${songCounts.cardSwitches} distinct card switches, each once; Sweet Child's open A5 only next to C5/B5/E5, the fret-5 A5 only next to G5, same pitches as A5); the ladder run for every one (${songCounts.rounds} round changes: 60/65/70 BPM, 21 changes, the BPM buttons ${songCounts.nudges} times: only later rounds, 10..140, off in the last); ${songCounts.hints} "next:" hints (EN+ES) match the diagrams, ${songCounts.setups} setup and ${songCounts.dones} done screens never show the key "A5o", the computer never picks a song, best keys are per switch and the pair keys are unchanged; a saved take carries each change's pitch readings (${songCounts.readingChecks} of 21 changes read back: no strum null, strum with no pitch [], four readings rounded; graded miss, wrong chord (rule A: no pitch is never the chord) and by the vote); the real ccLoop run on scripted frames: Power Chord Switch grades a strum with its own ratios (1.8 / 2.19) and Change Up with the shared ones (1.4 / 1.7) — ${songCounts.ratioChecks} runs just below and above every threshold: Change Up as a pair and as the computer's pick at three speeds, and Power Chord Switch as a song switch (all three rounds), a pair and the computer's pick at three speeds, with a recording live and without; the two lines that choose the ratios are pinned by text; and the saved take records the ratios; the grid moves at most 60 ms for one strum in both games (${songCounts.gridChecks} real ccLoop runs: a stray sound just under half a beat early and late at 10 to 140 BPM and two speeds, with no change open and with the change due next TAKING it, a player 150 ms late still pulls it to within 20 ms in 16 strums, one 300 ms late moves it exactly 60, the take saves the cap (in the document micRecSaveNow writes too) and the console replays an older take, which has none, uncapped); the done screen's tempo-cannot-go-higher line replaces "Level up" exactly when the step up is blocked (${songCounts.topChecks} renders: a pair at 140 and one step below, at 13 of 15 right (just over 85%), 10 of 15, firmer (two ways) and under half, at every switch speed and as the computer's pick, and after a live slow-down; a song switch from 130 and 125, all right, 6 of 7 and under half, Stopped in round 1 or 2 or late, with the Next round buttons pressed, and after a live slow-down of round 1; Change Up at 140 and 40, and one 5 BPM step from each (135, 45: the line and the button name the step ccAgain really takes); EN + ES; the advice line is compared whole); the done screen's "strum a little firmer" hint shows exactly when it is true (${songCounts.stopChecks} real games (the count-in's own callback at a faked clock, the real Stop: saved only after 10 s of play, across a song switch's rounds; "strum firmer" for strums the mic missed and not for changes never reached; the top song switch says 130; a Stop where every change reached was right says neither "too fast" nor "Drop", counts the changes reached, in a pair and across a song switch's rounds, EN + ES, and changes nothing for a wrong change, a full game, nothing reached, 85% or a hearing problem; the song-switch setup tops out at 130 on the readout, the slider and the session), ${songCounts.hintChecks} renders, EN + ES: nothing heard, many heard, a single miss, a tie, mostly wrong chords, 85% and better, Change Up)`); }
  if (bad === 0 && songCounts) { head('1du. Change Up: the strum nearest the chord change decides it; Power Chord Switch: any strum while the chord is the current one'); ok(`${songCounts.pickChecks} real ccLoop runs on scripted frames. Change Up (40 to 90 BPM, every beat and every bar): an early wrong chord then the right one on time is right and never shown before the change; the right one on time then a late wrong one is right; a lone early strum is held and shown about as long after the change as it came before; a Stop while it is held still shows it right; a Stop click that took a change and is dropped leaves the real strum's held verdict, and on the last change the game still counts as finished and awards XP once. Power Chord Switch (15 to 60 BPM, every beat and every bar): the right chord anywhere from the early allowance to the next change is right, shown about 340 ms after its strum; a wrong chord is not shown until the span ends, and a later right one still wins; wrong chord and no strum show when the span ends; one strum is right for one change at most and an early strum of the next chord never makes the current one wrong; Stop finishes a held wrong chord, a dropped Stop click leaves the real strum's verdict, a right last change finishes the game and awards XP once; a tempo press mid-span; the saved take says changePick "span"`); }
  if (bad === 0 && songCounts) { head('1ew. Rule A: a strum with no pitch is never the chord; 1 or 2 readings must be half its notes (coachToneCredit, one helper)'); ok(`${songCounts.ruleA} real ccLoop runs (Change Up at 40, 60 and 90 BPM; Power Chord Switch at 15, 30 and 60 BPM, every beat and every bar): a strum with no pitch, one or two readings of the old chord: wrong chord; one reading of the new chord, or one of each: right; a strum with no pitch never locks a Power Chord Switch change (the new chord later in the span is right); Power Chord Switch reads with its two power gates and then 0.55; the saved take says toneRule "pitch". The helper against the rule written out: ${songCounts.ruleAHelper} cases. The Listening Coach (chords): ${songCounts.ruleACoach} cases (every 0-3 reading strum keeps the slot verdict it had; unclear strums with no pitch or off the chord and none right score level 1 with the no-credit line, the grey zone or one right strum level 2). Note Runner chord notes: ${songCounts.ruleANr} strums graded as before (its 2-reading floor; its half credit is a timing reward)`); }
  if (bad === 0) ok(`${counts.reports} Coach reports, ${counts.descs} chord-card descriptions, ${counts.nrLevels} Note Runner levels ×2 and ${counts.doneScreens} arcade done screens read true; Power Chord Switch: ${counts.pwLoops} loops are three-finger shapes in the right group, ${counts.pwDraws} random draws all listed pairs (11 of 11 and both orders seen), the Again button replays the pair and Start draws, Start sticks in Change Up and not in Power Chord Switch (two columns that fit 657px), Every beat is the first speed button there, the live quiz keeps its 760px shell, ${counts.pwHints} slide hints match the diagrams (EN+ES), ${counts.pwViews} screens/rounds, ${counts.pwMemory} remembered tempo/speed pairs and ${counts.pwGates} pitch gates keep it apart from Change Up; the way back to the chords is one \u25C0 Pick different chords button, first on the songs view and the done screen, run and found absent where it must be (${counts.pwBack} screens, EN + ES); tempo controls: setup −5 +5 and a 10..140 slider in steps of 5, the live change keeps the beat the student is on (re-anchored, exact on a fixed clock), holds 30..140, counts the round at its lowest tempo, moves a song switch's later rounds by the same amount, and the saved take says so (${counts.pwLive} assertions)`);
}

export { COACH_SANDBOX, checkCoachVerdicts };
