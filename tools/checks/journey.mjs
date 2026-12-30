/* tools/checks/journey.mjs — Song Journey pages and figures: tab cards, tab-ascii, layers and links, orphan assets,
   figure sizes, visibility helpers, gate-safe nav.
   Sections: 1v, 1x, 1q, 1z, 1al, 1ab, 1ab3, 1ab2, 1ac, 1aa.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, warn, err, head, TALLY, MODULE_FILES, TAB_PAGES, SHELL_FILES, decodeHtmlEntities, loadConstObject,
  stripJsComments, topLevelFunctionDecls, maskComments } from './lib.mjs';
import { readJsString, lineLookup, isQuote, blankHtmlComments } from './wording.mjs';

/* Per-page tab-card counts, pinned. See the note where they're compared. */
const JOURNEY_TAB_COUNTS = {
  'all-along-the-watchtower.html': 10,
  'let-it-be.html': 12,
  'luna.html': 13,
  'seven-nation-army.html': 11,
  'sweet-child-o-mine.html': 13,
  'the-cure.html': 13,
};
/* ════════════════════════════════════════════════════════════════════
   1v. FIGURES RESERVE THEIR SPACE — an <img> with no width/height has no
   intrinsic size until it loads, so the card it sits in grows the moment
   it arrives and everything below jumps. The 2026-09-05 CLS pass gave all
   47 module-data figures a width/height pair and stopped there; the ten
   img/ca-*.svg class-activity figures are emitted by the RENDERERS, not
   written in the data, so they kept jumping in both the student card and
   the teacher console preview.

   Three things, because a size is only right if it matches the art:
   1. every <img> written into module data or class-activities.js carries
      width AND height;
   2. every img/ca-*.svg really is the 640x244 board the renderers assume;
   3. BOTH renderers emit that pair — caStepHtml() in app.js and
      teacherActivityStepHtml() in teacher.js (the preview inside
      renderTeacherActivityDetail) are separate code paths (CLAUDE.md's
      two-renderer rule), and a fix to one is invisible in the other.

   Part 3 RUNS the two renderers (2026-12-03, todo.md 2b; it used to find
   the <img> line in each source by regex). Both walk THE STEP PLAN
   (caStepPlan / CA_STEP_PARTS in app/activities.js), each with its own
   table of drawers (CA_STEP_PART_HTML, TEACHER_STEP_PART_HTML). It fails
   when:
   - either table lacks a name CA_STEP_PARTS has, or has one it lacks
     (a new step field wired into one side only);
   - a step made of every field (each field's value taken from the real
     data, the figure from img/) does not plan every name, or either
     renderer leaves out a part, draws one out of plan order, or draws a
     part as nothing (the student's round count, drawn in the done row, is
     looked for there);
   - the figure either one draws is not CA_FIGURE_BOX, or the app's
     CA_FIGURE_SIZE is not;
   - over every step of every activity, a part the step's plan names is
     missing from either renderer's output (denominators printed);
   - a step carries a key the plan does not cover and NOT_DRAWN does not
     allow, or its plan differs from the fields it holds; a key NOT_DRAWN
     allows is read by one renderer only (review R1-1, R2-3);
   - the console screen stops routing its steps through stepCard /
     stepInnerHtml to teacherActivityStepHtml() (R1-2, R2-1);
   - a live snippet or strum drawer no longer calls buildSnippet() /
     buildStrum() (R2-2: a duplicate key keeps the last entry).
   ════════════════════════════════════════════════════════════════════ */
const CA_FIGURE_BOX = [640, 244];
function checkFigureDimensions(ctx) {
  head('1v. Figures carry their intrinsic size');
  let bad = 0, imgs = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  for (const f of [...MODULE_FILES, 'class-activities.js']) {
    let src;
    try { src = maskComments(readFileSync(join(ROOT, f), 'utf8')); } catch { continue; }
    for (const m of src.matchAll(/<img\b[^>]*>/g)) {
      imgs++;
      const miss = [['width', /\bwidth\s*=/], ['height', /\bheight\s*=/]].filter(([, re]) => !re.test(m[0])).map(([a]) => a);
      if (miss.length)
        flag(`${f}: <img> with no ${miss.join('/')} — "${m[0].slice(0, 70)}…". Without both, the card resizes when the figure loads and everything under it jumps.`);
    }
  }

  const [W, H] = CA_FIGURE_BOX;
  let cas = 0;
  try {
    for (const f of readdirSync(join(ROOT, 'img')).filter(x => /^ca-.*\.svg$/.test(x)).sort()) {
      cas++;
      const vb = (readFileSync(join(ROOT, 'img', f), 'utf8').match(/viewBox\s*=\s*"([^"]+)"/) || [])[1] || '';
      const n = vb.trim().split(/[\s,]+/).map(Number);
      if (n.length !== 4 || n[2] !== W || n[3] !== H)
        flag(`img/${f}: viewBox "${vb}" is not the ${W}x${H} board both class-activity renderers hardcode — either redraw it to the board or teach the renderers (and CA_FIGURE_BOX here) about a per-figure size.`);
    }
  } catch { flag('img/ is unreadable — class-activity figure sizes NOT checked'); }

  /* 3. The two step renderers, run (see the header). */
  let planNames = 0, synthParts = 0, realSteps = 0, realParts = 0, offPlan = '';
  const run = (what, code) => { try { return vm.runInContext(code, ctx); } catch (e) { flag(`1v: ${what} — ${e.message}`); return null; } };
  if (!ctx) flag('1v: the app\'s render context (0b) is unavailable — the two step renderers were NOT run');
  else {
    const P = run('the app has no step plan (CA_STEP_PARTS, CA_STEP_PART_HTML, caStepPlan, caStepHtml, CA_FIGURE_SIZE)',
      '({ parts: CA_STEP_PARTS, draw: CA_STEP_PART_HTML, plan: caStepPlan, step: caStepHtml, size: CA_FIGURE_SIZE, acts: CLASS_ACTIVITIES })');
    let tch = '';
    try { tch = siteSource('teacher.js', ROOT); } catch { flag('teacher.js unreadable — 1v cannot run the console preview'); }
    /* The console's drawers and its step renderer, cut from the console script and run in the app's context
       (they use only app helpers): from `const TEACHER_STEP_PART_HTML` to the end of teacherActivityStepHtml(). */
    const tFrom = tch.indexOf('const TEACHER_STEP_PART_HTML'), tFn = tch.indexOf('function teacherActivityStepHtml(');
    const tTo = tFn < 0 ? -1 : tch.indexOf('\n}', tFn);
    if (tFrom < 0 || tFn < tFrom || tTo < 0) flag('teacher.js: no TEACHER_STEP_PART_HTML followed by teacherActivityStepHtml() — the console preview no longer draws steps through the step plan (or moved); update 1v with it');
    const T = (tFrom < 0 || tFn < tFrom || tTo < 0) ? null
      : run('the console\'s step renderer would not run', `(() => { ${tch.slice(tFrom, tTo + 2)}\n return { draw: TEACHER_STEP_PART_HTML, step: teacherActivityStepHtml }; })()`);
    /* The console screen reaches its steps only through renderTeacherActivityDetail()'s stepInnerHtml (review R1-2,
       2026-12-03): it must hand every step to teacherActivityStepHtml(), and be used by both the full list and the
       one-step preview. Cut to the next top-level function (jsFunctionBody stops early in template literals). */
    {
      const dFrom = tch.indexOf('function renderTeacherActivityDetail(');
      const dTo = dFrom < 0 ? -1 : tch.indexOf('\nfunction ', dFrom + 1);
      const detail = dFrom < 0 ? '' : stripJsComments(tch.slice(dFrom, dTo < 0 ? tch.length : dTo));
      if (!detail) flag('teacher.js: no renderTeacherActivityDetail() — 1v cannot tell how the console preview draws its steps');
      else {
        if (!/const stepInnerHtml\s*=\s*\(\s*s\s*,\s*si\s*,\s*pos\s*\)\s*=>\s*teacherActivityStepHtml\(\s*a\s*,\s*s\s*,\s*si\s*,\s*pos\s*\)\s*;/.test(detail))
          flag('teacher.js: renderTeacherActivityDetail()\'s stepInnerHtml no longer hands each step to teacherActivityStepHtml(a,s,si,pos) — the preview the teacher sees would not draw the step plan (1v runs teacherActivityStepHtml only)');
        const uses = (detail.match(/\bstepInnerHtml\(/g) || []).length;
        if (uses < 2) flag(`teacher.js: renderTeacherActivityDetail() calls stepInnerHtml ${uses} time(s); the full list and the one-step preview should both draw through it (2)`);
        /* The full list reaches stepInnerHtml only through stepCard (review R2-1): stepCard must call it, the
           no-paths list must map every step through stepCard, and each path's steps and the shared tail too. */
        const cards = (detail.match(/\bstepCard\(/g) || []).length;
        if (!/const stepCard\s*=\s*\(\s*s\s*,\s*si\s*,\s*pos\s*\)\s*=>[^\n]*\bstepInnerHtml\(\s*s\s*,\s*si\s*,\s*pos\s*\)/.test(detail)
            || !/const stepsHtml\s*=\s*!hasPaths\s*\?\s*\(a\.steps\s*\|\|\s*\[\]\)\.map\(\(\s*s\s*,\s*si\s*\)\s*=>\s*stepCard\(\s*s\s*,\s*si\s*,\s*si\s*\)\)/.test(detail)
            || cards < 3)
          flag(`teacher.js: renderTeacherActivityDetail()'s full list no longer draws every step with stepCard → stepInnerHtml (${cards} stepCard calls; want the no-paths list, each path's steps and the shared tail)`);
      }
    }
    if (P && T) {
      const names = P.parts.map(p => p[0]);
      planNames = names.length;
      for (const [side, tbl] of [['app.js CA_STEP_PART_HTML', P.draw], ['teacher.js TEACHER_STEP_PART_HTML', T.draw]]) {
        const keys = Object.keys(tbl);
        const miss = names.filter(n => !keys.includes(n)), extra = keys.filter(k => !names.includes(k));
        if (miss.length) flag(`1v: ${side} has no drawer for ${miss.join(', ')} — a step field in CA_STEP_PARTS that this renderer would not draw (CLAUDE.md: a step-field change edits both renderers)`);
        if (extra.length) flag(`1v: ${side} draws ${extra.join(', ')}, which CA_STEP_PARTS does not plan — put the field in the plan (app/activities.js) so both renderers see it`);
      }
      /* The LIVE drawers, as the browser keeps them (review R2-2: a duplicate key keeps the last entry, which
         1d's and 1ak's text pins would not see). */
      if (!/buildSnippet\s*\(/.test(String(P.draw.snippet)) || !/buildSnippet\s*\(/.test(String(T.draw.snippet)))
        flag('1v: a snippet drawer (CA_STEP_PART_HTML / TEACHER_STEP_PART_HTML) no longer calls buildSnippet() — the step would lose its snippet player');
      if (!/buildStrum\(\s*step\.strum\s*,/.test(String(P.draw.strum)) || !/buildStrum\(\s*s\.strum\s*,/.test(String(T.draw.strum)))
        flag('1v: a strum drawer (CA_STEP_PART_HTML / TEACHER_STEP_PART_HTML) no longer calls buildStrum(<step>.strum, …)');
      /* The chord charts (step.chordCharts, 2026-12-03): one builder on both sides, so the two can't drift. Its note
         (step.chartNote, 2026-12-11) goes to the same builder as its second argument, on both sides. */
      if (!/caChordChartsHtml\(\s*step\.chordCharts\s*[,)]/.test(String(P.draw.chordCharts)) || !/caChordChartsHtml\(\s*s\.chordCharts\s*[,)]/.test(String(T.draw.chordCharts)))
        flag('1v: a chordCharts drawer (CA_STEP_PART_HTML / TEACHER_STEP_PART_HTML) no longer calls caChordChartsHtml(<step>.chordCharts) — the two renderers would draw the charts differently, or not at all');
      if (!/caChordChartsHtml\(\s*step\.chordCharts\s*,[^)]*step\.chartNote/.test(String(P.draw.chordCharts)) || !/caChordChartsHtml\(\s*s\.chordCharts\s*,[^)]*s\.chartNote/.test(String(T.draw.chordCharts)))
        flag('1v: a chordCharts drawer (CA_STEP_PART_HTML / TEACHER_STEP_PART_HTML) no longer passes <step>.chartNote to caChordChartsHtml — the note under the charts would be lost on that side');
      if (P.size.width !== W || P.size.height !== H) flag(`1v: app.js CA_FIGURE_SIZE is ${P.size.width}x${P.size.height}, not the ${W}x${H} board every img/ca-*.svg is drawn on`);
      /* The opening tag of each part as that side draws it; '' = draws nothing. The student's round count is
         drawn in the done row (caListenRoundsRowHtml), so it is looked for there. */
      const ELSEWHERE = { listenRounds: 'class="sc-rounds' };
      const opening = (html) => { const h = String(html == null ? '' : html); const k = h.indexOf('>'); return k < 0 ? h : h.slice(0, k + 1); };
      const sideParts = (a, st, si) => {
        const plan = P.plan(st);
        const sHtml = P.step(a, st, si, true, false, {}), tHtml = T.step(a, st, si, si);
        const out = [];
        for (const [side, html, draw] of [['the student\'s card (caStepHtml)', sHtml, n => P.draw[n](a, st, si, false)], ['the console preview (teacherActivityStepHtml)', tHtml, n => T.draw[n](a, st, si)]]) {
          let last = -1;
          for (const n of plan) {
            const isStudentElsewhere = side.startsWith('the student') && ELSEWHERE[n];
            const tag = isStudentElsewhere ? ELSEWHERE[n] : opening(draw(n));
            if (!tag) { out.push(`${side} draws ${n} as nothing`); continue; }
            const at = html.indexOf(tag);
            if (at < 0) { out.push(`${side} leaves out ${n} (${tag.slice(0, 60)}…)`); continue; }
            if (!isStudentElsewhere) { if (at < last) out.push(`${side} draws ${n} before a part the plan puts ahead of it`); last = at; }
          }
        }
        return { plan, sHtml, tHtml, out };
      };
      /* A step made of every field, each value taken from the real data. */
      let figure = 'img/ca-plan-test.svg';
      try { const f = readdirSync(join(ROOT, 'img')).filter(x => /^ca-.*\.svg$/.test(x)).sort()[0]; if (f) figure = 'img/' + f; } catch { /* the name is enough */ }
      const pick = f => { for (const a of P.acts) for (const st of a.steps || []) if (st && st[f]) return st[f]; return undefined; };
      const all = { text: 'Play it.', label: 'Every field', figure, video: pick('video') || { id: 'aaaaaaaaaaa', start: 5 }, link: pick('link') || { href: 'tuning-sim.html', label: 'Open it' }, chordCharts: pick('chordCharts') || ['Em', 'Am'], chartNote: pick('chartNote') || 'A note on the chart.', tab: pick('tab'), strum: pick('strum'), listenRounds: 2, snippet: pick('snippet'), drill: pick('drill') };
      const lacking = names.filter(n => all[n] === undefined);
      if (lacking.length) flag(`1v: no activity step has ${lacking.join(', ')} to build the every-field step from — add a value for it here`);
      const synth = { id: 'ca-plan-test', title: 'Plan test', steps: [all, { text: 'The last step.' }] };
      try {
        const r = sideParts(synth, all, 0);
        synthParts = r.plan.length;
        if (r.plan.join() !== names.join()) flag(`1v: the every-field step plans [${r.plan.join(', ')}], not every name of CA_STEP_PARTS [${names.join(', ')}]`);
        for (const o of r.out) flag(`1v: every-field step: ${o}`);
        /* Each chord chart drawn on both sides: one box per name, an SVG chord box in it and the name under it. */
        for (const [side, html] of [['caStepHtml', r.sHtml], ['teacherActivityStepHtml', r.tHtml]]) {
          const boxes = [...html.matchAll(/<div class="chord-box">(<svg[\s\S]*?<\/svg>)<div class="chord-box-label">([^<]*)<\/div><\/div>/g)];
          const got = boxes.map(m => m[2]).join(), want = all.chordCharts.join();
          if (got !== want || boxes.some(m => !/role="img"/.test(m[1]))) flag(`1v: ${side} draws the chord charts [${got}] (${boxes.length} boxes), not one labelled chord box per name [${want}]`);
          /* The chart note (step.chartNote, 2026-12-11), escaped, right after the charts' box. */
          const noteHtml = String(all.chartNote).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');   // escHtml (app/boot.js)
          if (!html.includes(`</div><p class="ca-chart-note">${noteHtml}</p>`)) flag(`1v: ${side} does not draw the step's chartNote ("${all.chartNote}") as <p class="ca-chart-note"> after the charts`);
        }
        for (const [side, html] of [['caStepHtml', r.sHtml], ['teacherActivityStepHtml', r.tHtml]]) {
          const img = (html.match(/<img\b[^>]*>/) || [''])[0];
          if (!new RegExp(`width="${W}"`).test(img) || !new RegExp(`height="${H}"`).test(img))
            flag(`1v: ${side} draws a class-activity figure without width="${W}" height="${H}" ("${img.slice(0, 90)}") — CLAUDE.md's two-renderer rule says both draw the board size`);
        }
      } catch (e) { flag(`1v: a renderer threw on the every-field step — ${e.message}`); }
      /* Every real step. */
      const NOT_DRAWN = /^(label|text|path|figureAlt)(?:_power)?(?:_es)?$/, offPlanKeys = new Set();
      /* Keys a part's own drawer reads (checked above on both sides), not parts of their own. */
      const PART_KEYS = { chartNote: 'chordCharts', chartNote_es: 'chordCharts' };
      for (const a of P.acts) (a.steps || []).forEach((st, si) => {
        if (!st) return;
        realSteps++;
        /* The plan against the step itself (review R1-1, 2026-12-03): a field the step carries that no plan name
           covers is drawn by neither renderer as far as this check knows, and a plan test that hides a field
           the step has would drop it on both sides. The keys allowed outside the plan are a whitelist. */
        const unplanned = Object.keys(st).filter(k => !names.includes(k) && !NOT_DRAWN.test(k) && !(PART_KEYS[k] && st[PART_KEYS[k]]));
        for (const k of Object.keys(st)) { const m = NOT_DRAWN.exec(k); if (m) offPlanKeys.add(m[1]); }
        if (unplanned.length) flag(`1v: ${a.id} step ${si + 1} carries ${unplanned.join(', ')}, which CA_STEP_PARTS does not plan: neither renderer is checked to draw it (add it to the plan and both drawer tables; NOT_DRAWN here is only for a key NEITHER renderer reads, and a key that changes how a part draws goes to that part's drawer on both sides)`);
        const present = names.filter(n => n === 'video' ? !!(st.video && st.video.id) : !!st[n]);
        if (present.join() !== P.plan(st).join()) flag(`1v: ${a.id} step ${si + 1} carries [${present.join(', ')}] but caStepPlan() gives [${P.plan(st).join(', ')}]: a CA_STEP_PARTS test hides a field the step has`);
        try {
          const r = sideParts(a, st, si);
          realParts += r.plan.length;
          for (const o of r.out) flag(`1v: ${a.id} step ${si + 1}: ${o}`);
        } catch (e) { flag(`1v: a renderer threw on ${a.id} step ${si + 1} — ${e.message}`); }
      });
      /* A key allowed outside the plan must be read by both renderers or by neither (review R2-3): one read on
         one side only is a field that changes how one renderer draws, the bug the two-renderer rule exists for. */
      const srcOf = fns => fns.map(String).join('\n');
      const stuSrc = srcOf([...Object.values(P.draw), P.step, run('the app has no caStepHeadText()', 'caStepHeadText')]);
      const conSrc = srcOf([...Object.values(T.draw), T.step]);
      offPlan = [...offPlanKeys].sort().join(', ');
      for (const k of offPlanKeys) {
        const re = new RegExp(`\\.${k}\\b|['"]${k}['"]`);
        if (re.test(stuSrc) !== re.test(conSrc)) flag(`1v: step key ${k} is outside the step plan but only ${re.test(stuSrc) ? 'the student\'s card' : 'the console preview'} reads it — draw it on both sides (in the drawer of the part it changes) or on neither`);
      }
    }
  }

  if (bad === 0) ok(`${imgs} figures in module data carry width+height; ${cas ? `${cas} class-activity figures match the ${W}x${H} board` : `no img/ca-*.svg on disk (the figure part is drawn on the made-up step only)`}; both step renderers run over the ${planNames}-part step plan: an every-field step (${synthParts} parts) and ${realSteps} activity steps (${realParts} parts) drawn in full and in plan order on both sides, the figure at ${W}x${H}; the step keys outside the plan (${offPlan || 'none'}) read alike by both`);
}

/* ── 1x. Orphaned assets and content pools ──────────────────────────────
   The mirror image of checkPrecacheCoverage: that one proves every path the
   site *references* exists on disk, this one proves every file on disk is
   still referenced by something. Both directions rot — a figure gets redrawn
   under a new name, a deck gets retired from the step that used it — and the
   leftovers are invisible until someone goes looking. A by-hand sweep on
   2026-09-09 found none, so this starts clean and stays that way.

   Reference sources are SHELL_FILES, deliberately NOT sw.js: the ASSETS
   precache list mirrors the references, so counting it would let a dead file
   keep itself alive and the check could never fail. Totals aren't pinned —
   adding a figure or a deck is ordinary content work, and a file going
   *missing* is already caught by checkPrecacheCoverage. */
function checkOrphanAssets() {
  head('1x. Orphaned assets and content pools');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  /* Two reference shapes, both matched whole so a name can never be kept alive
     by a longer one containing it (img/ca-hb-a.svg vs img/ca-hb-a-full.svg):

       - a prefixed path, how most step data stores it (figure: 'img/…')
       - a bare filename in its own string literal, how a helper that prepends
         the directory takes it — module-13.js's m13Photo('m13-step-1-….png')
         builds `img/${file}`, so the path never appears in the source at all.

     The bare form is matched only as a complete quoted literal ending in an
     asset extension, so it stays exact rather than a substring search. */
  const refs = new Set(), bare = new Set();
  for (const f of SHELL_FILES) {
    let src;
    try { src = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/\b(?:img|audio)\/[A-Za-z0-9._%-]+\.[A-Za-z0-9]+/g)) refs.add(m[0]);
    for (const m of src.matchAll(/['"`]([A-Za-z0-9._%-]+\.(?:svg|png|jpe?g|gif|webp|avif|mp3|m4a|wav|ogg))['"`]/g)) bare.add(m[1]);
  }

  let assets = 0;
  for (const [dir, skip] of [['img', /\.md$/], ['audio', null]]) {
    let files;
    try { files = readdirSync(join(ROOT, dir)).filter(f => !(skip && skip.test(f))).sort(); }
    catch { flag(`${dir}/ is unreadable — orphaned assets NOT checked`); continue; }
    for (const f of files) {
      assets++;
      if (!refs.has(`${dir}/${f}`) && !bare.has(f))
        flag(`${dir}/${f} is not referenced by any shipped file — delete it, or wire it up. Either way it is still in the repo every student clones.`);
    }
  }

  /* DECKS / EAR_POOLS are defined in app.js and addressed from step data by id
     (drill: { type:'deck', deck:'numerals-C' } / pool:'…'), so only the step
     data is scanned — app.js's own definition would otherwise count as a use. */
  let pools = 0;
  let steps = '';
  for (const f of [...MODULE_FILES, 'class-activities.js']) {
    try { steps += maskComments(readFileSync(join(ROOT, f), 'utf8')); } catch { /* covered by 0/1 */ }
  }
  for (const [name, field] of [['DECKS', 'deck'], ['EAR_POOLS', 'pool']]) {
    let obj;
    try { obj = loadConstObject(siteSource('app.js', ROOT), name); }
    catch (e) { warn(`could not enumerate ${name} from app.js: ${e.message}`); TALLY.warnings++; continue; }
    for (const id of Object.keys(obj)) {
      pools++;
      const lit = id.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
      if (!new RegExp(`${field}\\s*:\\s*['"\`]${lit}['"\`]`).test(steps))
        flag(`app.js ${name}['${id}'] is defined but no step uses ${field}:'${id}' — a retired pool still carries its i18n keys and reads as live content.`);
    }
  }

  if (bad === 0) ok(`${assets} files in img/ and audio/ are all referenced; ${pools} DECKS/EAR_POOLS ids are all in use`);
}

/* ════════════════════════════════════════════════════════════════════
   1q. JOURNEY-PAGE TAB CARDS MUST KEEP THE APP'S SHAPE — a tab inside a
   set is rendered by buildTab() in app.js; a tab on a tabs/*.html Journey
   page is hand-typed HTML. Until 2026-09-04 the Journey ones were bare
   <pre class="tab"> dark panels that looked nothing like the app card, and
   all 63 were converted to the same head/body/board markup.

   Nothing generates that markup, so the next hand-written tab can easily
   be typed the old way and be the one block on the site that still looks
   wrong. Two things are greppable: the retired <pre class="tab"> form, and
   whether each card carries the four parts the CSS styles.

   HONEST LIMIT: this checks structure, not appearance — the tab-card rules
   in tabs/journey-theme.css are a hand-kept copy of the .tab rules in
   styles.css (the Journey pages don't load styles.css), and only an eye on
   both can tell you they still match.
   ════════════════════════════════════════════════════════════════════ */

function checkJourneyTabCards() {
  head('1q. Journey-page tab cards');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  let files = [];
  try { files = readdirSync(join(ROOT, 'tabs')).filter(f => f.endsWith('.html')).sort(); }
  catch { ok('no tabs/ directory'); return; }

  let cards = 0;
  for (const f of files) {
    const src = readFileSync(join(ROOT, 'tabs', f), 'utf8');
    for (const _ of src.matchAll(/<pre class="tab"/g))
      flag(`tabs/${f}: a bare <pre class="tab"> — Journey tabs use the app's card markup (see the 2026-09-04 conversion), not a raw dark panel`);
    /* [^>]* — the opening tag was matched exactly, so a card that grew any
       extra attribute (an id, a data-*) became invisible to every check
       below AND to the total, which would just quietly read 62. */
    let pageCards = 0;
    for (const m of src.matchAll(/<div class="tab"[^>]*>([\s\S]*?)<\/pre><\/div>/g)) {
      cards++; pageCards++;
      for (const part of ['tab-head', 'tab-title', 'tab-body', 'tab-ascii']) {
        if (!m[1].includes(`class="${part}"`) && !m[1].includes(` ${part}"`))
          flag(`tabs/${f}: a tab card is missing its .${part} — the card needs head + title + body + board to match the app`);
      }
      if (!/<span class="tab-title" data-es="/.test(m[1]))
        flag(`tabs/${f}: a tab card's title has no data-es — its heading would stay in English in Spanish mode`);
    }
    /* Pinned counts. Without them a card could vanish — deleted, or just
       stopped matching — and 1q would still say "all good", only with a
       smaller number nobody reads. Editing a page's tabs means editing this
       number in the same commit, on purpose. */
    const want = JOURNEY_TAB_COUNTS[f];
    if (want === undefined)
      flag(`tabs/${f}: no pinned tab-card count — add one to JOURNEY_TAB_COUNTS so a card can't disappear silently`);
    else if (want !== pageCards)
      flag(`tabs/${f}: ${pageCards} tab cards, expected ${want} — if that change is deliberate, update JOURNEY_TAB_COUNTS in checks.mjs in the same commit`);
  }

  // The CSS the cards depend on has to exist, or every one of them renders bare.
  let css = '';
  try { css = readFileSync(join(ROOT, 'tabs', 'journey-theme.css'), 'utf8'); } catch {}
  for (const sel of ['.tab{', '.tab-head{', '.tab-body{', '.tab-ascii{'])
    if (!css.includes(sel)) flag(`tabs/journey-theme.css: no ${sel.slice(0, -1)} rule — the Journey tab cards render unstyled without it`);

  if (bad === 0) ok(`Journey tab cards match the app's markup (${cards} cards across ${files.length} pages)`);
}

/* ════════════════════════════════════════════════════════════════════
   1z. JOURNEY TAB-ASCII COLUMN ALIGNMENT — a Journey page's <pre
   class="tab-ascii"> block is hand-typed text (these pages have no
   app.js to compute it, unlike an in-module tab's structured
   fret/string data — see the note on checkJourneyTabCards above), so
   nothing stops one string's dash padding from drifting out of step
   with the rest when a fret number's digit count changes (7 → 10). On
   2026-09-10 "the cure"'s Layer 3 power-chord tab shipped with its
   A-string row 1-2 characters short per cell, so its fret numbers sat
   left of the low-E row they're meant to stack on — two notes played
   together read as two different beats.

   Every string row in a block must have the same length between each
   pair of "|"s as every other string row, column for column — that's
   the only way two simultaneous notes land in the same character
   column. <span class="hl"> wrappers are stripped first since they add
   no visible width.
   ════════════════════════════════════════════════════════════════════ */
function checkTabAsciiAlignment() {
  head('1z. Journey tab-ascii column alignment');
  let bad = 0, blocks = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/<pre class="tab-ascii">([\s\S]*?)<\/pre>/g)) {
      blocks++;
      const startLine = src.slice(0, m.index).split('\n').length; // 1-based line of the <pre> tag; block line 0 shares it
      const blockLines = m[1].replace(/<span[^>]*>/g, '').replace(/<\/span>/g, '').split('\n');
      const rows = [];
      blockLines.forEach((line, li) => {
        if (!/^[a-zA-Z] \|/.test(line)) return; // a string row: one letter, space, pipe
        const parts = line.split('|');
        rows.push({ letter: line[0], line: startLine + li, segs: parts.slice(1, -1).map(s => s.length) });
      });
      if (rows.length < 2) continue;
      const ncols = Math.max(...rows.map(r => r.segs.length));
      for (let c = 0; c < ncols; c++) {
        const lens = rows.map(r => r.segs[c]).filter(x => x !== undefined);
        if (new Set(lens).size > 1) {
          const detail = rows.map(r => `${r.letter}=${r.segs[c] ?? '—'}`).join(', ');
          flag(`${file}:${rows[0].line}: tab-ascii cell ${c + 1} isn't the same width on every string (${detail}) — fret numbers will drift instead of stacking on the same beat`);
        }
      }
    }
  }
  if (bad === 0) ok(`${blocks} Journey tab-ascii blocks — every string row lines up column-for-column`);
}

/* ════════════════════════════════════════════════════════════════════
   1ab. JOURNEY_LAYERS ↔ tabs/*.html — the "Take It to a Song" link card
   (Today-first work order, Phase 3b) opens tabs/<slug>.html#layer-<n> off
   app.js's JOURNEY_LAYERS map. Rebuilds the real map from every Journey
   page's own .layer-num/.layer-unit spans and fails on any drift — a
   relabeled or reordered layer silently pointing a module's link card at
   the wrong (or a bonus) layer would otherwise only surface as a wrong
   card in the room. Pins the song count: six pages, no more, no fewer,
   without a deliberate update here.
   ════════════════════════════════════════════════════════════════════ */
const JOURNEY_LAYERS_SONG_COUNT = 6;
/* ════════════════════════════════════════════════════════════════════
   1al. ENGLISH WORDS INSIDE A JOURNEY TAB-ASCII BLOCK — journey.js
   translates a page by swapping innerHTML on every [data-es], so a word
   sitting as a bare text node inside <pre class="tab-ascii"> has no twin
   to swap and stays English for a Spanish reader. tabs/the-cure.html
   already shows the fix: wrap the token in its own
   <span data-es="…">…</span>. On 2026-09-18 ten of these were found and
   wrapped — (loop) x8, (rest), (roll ↑) — which is why this exists.

   What is legitimately English-free-of-a-twin inside these blocks, and so
   allowed: chord and note symbols (Am, C#m, G/B, A5, Em7, x/o markers),
   the string-name letters that open each row, fret/beat digits, and tab
   punctuation. So the rule is: a run of 3+ ASCII letters that is not a
   chord symbol and is not inside a data-es span is prose, and fails.
   ════════════════════════════════════════════════════════════════════ */
function checkTabAsciiEnglish() {
  head('1al. English words inside Journey tab-ascii blocks');
  let bad = 0, blocks = 0, wrapped = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  // A chord/note symbol: root letter, optional accidental, optional
  // quality/extension, optional /bass. Also the bare string-name letters.
  const CHORD = /^(?:[A-Ga-g](?:#|b)?(?:m|maj|min|sus|add|dim|aug|M)?\d*(?:\/[A-Ga-g](?:#|b)?)?)$/;
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/<pre class="tab-ascii">([\s\S]*?)<\/pre>/g)) {
      blocks++;
      const startLine = src.slice(0, m.index).split('\n').length;
      // Drop every <span …>…</span> that carries a data-es: those ARE
      // translated. Keep other spans' text (e.g. .hl fret highlights),
      // which is digits and so can't trip the letter rule below.
      let body = m[1].replace(/<span[^>]*data-es=(?:"[^"]*"|'[^']*')[^>]*>[\s\S]*?<\/span>/g,
        () => { wrapped++; return ' '; });
      body = body.replace(/<[^>]+>/g, ' ').replace(/&[a-zA-Z]+;|&#x?[0-9A-Fa-f]+;/g, ' ');
      body.split('\n').forEach((line, li) => {
        // A string row opens "e |" / "B |" — strip that leading label so the
        // single letter isn't read as a word.
        const text = /^[a-zA-Z] \|/.test(line) ? line.slice(1) : line;
        for (const w of text.match(/[A-Za-z]{3,}/g) || []) {
          if (CHORD.test(w)) continue;
          flag(`${file}:${startLine + li}: tab-ascii holds the English word "${w}" with no data-es twin — `
             + `wrap it (<span data-es="…">${w}</span>), the way tabs/the-cure.html does, or a Spanish reader sees English inside the tab`);
        }
      });
    }
  }
  if (bad === 0) ok(`${blocks} Journey tab-ascii blocks — no untranslated English prose (${wrapped} translated spans)`);
}

function checkJourneyLayers() {
  head('1ab. JOURNEY_LAYERS ↔ tabs/*.html layer-unit spans');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let JOURNEY_LAYERS;
  try {
    JOURNEY_LAYERS = loadConstObject(siteSource('app.js', ROOT), 'JOURNEY_LAYERS');
  } catch (e) { flag(`app.js: could not load JOURNEY_LAYERS — ${e.message}`); return; }

  const real = {};
  const layerRe = /<span class="layer-num"[^>]*>(\d+)<\/span>.*?<span class="layer-unit"[^>]*>([^<]*)<\/span>/g;
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    const slug = file.replace(/^tabs\//, '').replace(/\.html$/, '');
    const map = {};
    for (const m of src.matchAll(layerRe)) {
      const layerNum = Number(m[1]);
      const mod = m[2].match(/^Module (\d+)$/);
      if (mod) map[Number(mod[1])] = layerNum;   // "Extra"/"Bonus" layers carry no module number — left out on purpose
    }
    if (Object.keys(map).length) real[slug] = map;
  }

  const slugs = new Set([...Object.keys(real), ...Object.keys(JOURNEY_LAYERS)]);
  for (const slug of slugs) {
    const r = real[slug], j = JOURNEY_LAYERS[slug];
    if (!r) { flag(`JOURNEY_LAYERS has '${slug}' but no tabs/${slug}.html layer-unit spans were found`); continue; }
    if (!j) { flag(`tabs/${slug}.html has layer-unit spans but JOURNEY_LAYERS['${slug}'] is missing`); continue; }
    const mods = new Set([...Object.keys(r), ...Object.keys(j)].map(Number));
    for (const mod of mods) {
      if (r[mod] !== j[mod]) {
        flag(`${slug}: Module ${mod} is Layer ${r[mod] ?? '—'} on the page but JOURNEY_LAYERS says Layer ${j[mod] ?? '—'}`);
      }
    }
  }
  if (Object.keys(real).length !== JOURNEY_LAYERS_SONG_COUNT) {
    flag(`${Object.keys(real).length} Journey pages have layer-unit spans, expected ${JOURNEY_LAYERS_SONG_COUNT} — update JOURNEY_LAYERS_SONG_COUNT in checks.mjs if a song was genuinely added or removed.`);
  }
  if (bad === 0) ok(`JOURNEY_LAYERS matches all ${JOURNEY_LAYERS_SONG_COUNT} Journey pages' layer-unit spans`);
}

/* ════════════════════════════════════════════════════════════════════
   1ab2. MODULE FILES ↔ JOURNEY LAYERS — 1ab proves the six pages and
   JOURNEY_LAYERS agree; nothing proved the MODULE files agree with
   either. Added 2026-10-12, when Open Chords and Pentatonic Scales
   swapped places (Module 4 ↔ 5) and every page swapped Layers 4 and 5 to
   match: a set names its layer by NUMBER in two places — its
   `songThread` entries (the "About this set" line, deep-linked to
   #layer-N) and its take-to-song text ("this is Layer N of 5") — so
   moving a module's content without moving those numbers links every
   one of its sets to the other skill's layer, with all of 1ab green.
   Four rules:
   - a songThread entry with a `layer` and no `bonus` must be the layer
     JOURNEY_LAYERS gives that song for the set's module;
   - a `bonus` entry must name a layer the page marks .bonus;
   - RULE X: any "Layer N" / "Capa N" (N ≤ 5) in module-M.js for M ≤ 5 —
     "Layer N of 5" or free-form ("play this loop there, Layer 4") — must
     have N = M, and "Layer N of 5" must have N = M in every module. The
     one exception is a REVISIT ("revisit" / "back to" / "vuelve a (la)"),
     and only when N < M: a revisit points back, so "revisit Layer 5 of 5"
     in Module 4 is a wrong number, not a revisit. (A plural "Layers 2 and
     3" names several layers on purpose and is left to RULE Y.)
   - a tabs/<slug>.html#layer-N link in a module file must name a layer
     that page has.
   And the rules that tie the NUMBERS to the SKILL, which nothing else
   does (every rule above holds just as well with the pages and the
   modules each numbered 1..5 but in different orders):
   - a core layer whose title names a skill in LAYER_SKILL_WORDS must
     carry the "Module N" whose MODULE_MANIFEST name says the same skill
     — and there must be exactly CORE_LAYER_TITLES of them (3 skills × 6
     pages): the title regex reads a title with no markup in it, so one
     that gains a <small> would drop out of the count silently;
   - RULE Y: a "Layer N" / "Capa N" (or "Layers 3 · 4", "Capas 2 y 3")
     with a SKILL CUE within LAYER_CUE_WINDOW characters — pentatonic /
     box / caja / scale / escala; open chords / strum / rasgue- / acordes
     al aire / chord shapes / formas de acordes; power chords / acordes de
     potencia — must name the layer whose TITLE carries that skill on that
     page (the layer titles are read from each page's own headings, so
     the rule follows the pages). The nearest cue wins, and a cue counts
     only for the mention nearest to it, so "the Layer 2 riff and the
     Layer 5 box" ties "box" to Layer 5 alone. Read on the six Journey
     pages (English text and every data-es value, inline scripts and
     comments blanked), in every string literal of the module files,
     class-activities.js, i18n.js and app.js (comments stripped; a
     tabs/<slug>.html link in the same string picks the page, otherwise
     any page's layer is accepted), and in Watchtower's song-anatomy rows,
     where a cue anywhere in a row's description must be one of the
     layers the row lists. It is what guards the free-form numbers RULE X
     can't (Modules 6+, the bonus-layer intros that say "Best once Layer
     5's box feels automatic", the anatomy rows): a number with no cue
     word near it is still unguarded there — add the cue word to the
     sentence rather than widening the list.
   Added 2026-10-12 after the Module 4/5 swap review: RULE X, RULE Y, the
   N < M limit on "revisit" (it used to skip the check outright) and the
   CORE_LAYER_TITLES pin were each proved red by mutation.
   ════════════════════════════════════════════════════════════════════ */
const LAYER_SKILL_WORDS = ['Power Chords', 'Pentatonic', 'Open Chords'];
const CORE_LAYER_TITLES = 18;    // 3 skill layers × 6 Journey pages
const LAYER_CUE_WINDOW = 40;
const LAYER_CUES = [
  { skill: 'Pentatonic',   re: /pentat[oó]nic\w*|\bbox(?:es)?\b|\bcajas?\b|\bscales?\b|\bescalas?\b/gi },
  { skill: 'Open Chords',  re: /\bopen[- ]chords?\b|\bstrum\w*|\brasgue\w*|\bacordes al aire\b|\bchord shapes?\b|\bformas? (?:\S+ )?del? acordes?\b/gi },
  { skill: 'Power Chords', re: /\bpower[- ]chords?\b|\bacordes? de potencia\b/gi },
];
const LAYER_MENTION_RE = /\b(?:Layers?|Capas?) (\d+)((?:\s*(?:·|&middot;|,|and|&amp;|&|or|y|o)\s*\d+)*)/gi;
/* Block-level tags become a \u0001 boundary a cue never reaches across;
   every other tag becomes spaces. Same length either way, so an offset
   in the masked text is an offset in the source (and gives its line). */
const LAYER_BLOCK_TAG_RE = /<\/(?:p|div|li|ol|ul|h\d|summary|td|tr)>|<br\s*\/?>|<(?:p|div|li|ol|ul|h\d|summary|td|tr)\b[^>]*>/gi;
const maskLayerHtml = s => s
  .replace(LAYER_BLOCK_TAG_RE, m => '\u0001' + m.slice(1).replace(/[^\n]/g, ' '))
  .replace(/<[^>]*>/g, m => m.replace(/[^\n]/g, ' '));
/* Every "Layer N" in `text` (already masked) that has a skill cue tied to
   it: [{ at, nums, raw, skill, word, ctx }]. */
function layerCueMentions(text) {
  const out = [];
  let base = 0;
  for (const seg of text.split('\u0001')) {
    const mentions = [...seg.matchAll(LAYER_MENTION_RE)].map(m => ({
      s: m.index, e: m.index + m[0].length, raw: m[0].replace(/\s+/g, ' '),
      nums: (m[1] + m[2]).match(/\d+/g).map(Number), cues: [],
    }));
    if (mentions.length) {
      for (const cue of LAYER_CUES) {
        for (const c of seg.matchAll(cue.re)) {
          const cs = c.index, ce = c.index + c[0].length;
          let near = null, dist = Infinity;
          for (const m of mentions) {
            const d = ce <= m.s ? m.s - ce : cs >= m.e ? cs - m.e : 0;
            if (d < dist) { dist = d; near = m; }
          }
          if (near && dist <= LAYER_CUE_WINDOW) near.cues.push({ skill: cue.skill, word: c[0], d: dist });
        }
      }
      for (const m of mentions) {
        if (!m.cues.length) continue;
        const cue = m.cues.sort((a, b) => a.d - b.d)[0];
        const ctx = seg.slice(Math.max(0, m.s - LAYER_CUE_WINDOW), m.e + LAYER_CUE_WINDOW).replace(/\s+/g, ' ').trim();
        out.push({ at: base + m.s, nums: m.nums, raw: m.raw, skill: cue.skill, word: cue.word, ctx });
      }
    }
    base += seg.length + 1;
  }
  return out;
}
/* ════════════════════════════════════════════════════════════════════
   1ab3. SKILL → SONG JOURNEY LINKS (2026-10-18). A skill about one core song
   carries `journey: [{ song, layer }]` and its checklist row links to that
   page (skillJourneyHtml() in app.js) — the replacement for the "Take It to a
   Song" box, which is switched off. The failures are silent: an unknown song
   id renders nothing, and a layer the page does not have opens the page at
   the top with no hint that the link meant something else. So this checks the
   field against the real pages and then reads the real rendered checklist.
   Pinned at 14 skills / 16 links so a link cannot disappear unnoticed; adding
   one is a deliberate edit to these two numbers.
   ════════════════════════════════════════════════════════════════════ */
const SKILL_JOURNEY_SKILLS = 14, SKILL_JOURNEY_LINKS = 16;
function checkSkillJourneyLinks(sets, ctx) {
  head('1ab3. Skill → Song Journey links');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!sets || !sets.length || !ctx) { flag('1ab3: no parsed SETS — it cannot see the skill links it guards'); return; }
  let SJ, buildChecklist;
  try { SJ = vm.runInContext('SONG_JOURNEYS', ctx); buildChecklist = vm.runInContext('buildChecklist', ctx); }
  catch { flag('1ab3: SONG_JOURNEYS / buildChecklist not found in app.js'); return; }
  const layersOf = slug => {
    let src = '';
    try { src = readFileSync(join(ROOT, 'tabs', `${slug}.html`), 'utf8'); } catch { /* reported by the caller */ }
    return new Set([...src.matchAll(/<section class="layer[^"]*" id="layer-(\d+)"/g)].map(m => Number(m[1])));
  };
  let skills = 0, links = 0;
  for (const w of sets) {
    let want = 0;
    for (const sk of (w.skills || [])) {
      if (sk.journey === undefined) continue;
      skills++;
      const where = `${sk.id} (module-${w.moduleNum}.js)`;
      if (!Array.isArray(sk.journey) || !sk.journey.length) { flag(`${where}: journey must be a non-empty array of { song, layer }`); continue; }
      const seen = new Set();
      for (const j of sk.journey) {
        links++; want++;
        const sg = j && SJ.find(x => x.id === j.song);
        if (!sg) { flag(`${where}: journey song "${j && j.song}" is not a SONG_JOURNEYS id`); continue; }
        if (!Number.isInteger(j.layer) || !layersOf(sg.id).has(j.layer)) flag(`${where}: ${sg.id} has no layer ${j.layer} — the link would open the page at the top`);
        if (seen.has(j.song)) flag(`${where}: journey names ${j.song} twice`);
        seen.add(j.song);
      }
    }
    if (want) {
      let html = '';
      try { html = buildChecklist(w); } catch (e) { flag(`${w.id}: buildChecklist threw (${e.message}) — 1ab3 cannot read its skill links`); continue; }
      const got = (html.match(/class="sk-where-btn sk-song-btn"/g) || []).length;
      if (got !== want) flag(`${w.id}: ${want} skill journey link(s) in the data but ${got} rendered in the checklist`);
      if (!/data-i18n="ca\.openJourney" data-i18n-params=/.test(html)) flag(`${w.id}: the skill link label lost data-i18n-params — it would stay in its first language`);
    }
  }
  if (skills !== SKILL_JOURNEY_SKILLS || links !== SKILL_JOURNEY_LINKS) flag(`${skills} skills / ${links} links carry a journey field, pinned at ${SKILL_JOURNEY_SKILLS} / ${SKILL_JOURNEY_LINKS} — bump SKILL_JOURNEY_* in the same edit if that is on purpose`);
  if (!bad) ok(`${skills} skills carry ${links} Song Journey links — every song and layer exists, every link renders in the checklist (pinned)`);
}
function checkModuleJourneyLayers(sets, ctx) {
  head('1ab2. Module files name the right Journey layer');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!sets || !sets.length || !ctx) { flag('1ab2: no parsed SETS — it cannot see the songThread layers it guards'); return; }
  let JL;
  try { JL = vm.runInContext('JOURNEY_LAYERS', ctx); } catch { flag('1ab2: JOURNEY_LAYERS not found in app.js'); return; }
  const pageLayers = {};   // slug -> { all: Set, bonus: Set }
  const layersOf = slug => {
    if (pageLayers[slug]) return pageLayers[slug];
    let src = '';
    try { src = readFileSync(join(ROOT, 'tabs', `${slug}.html`), 'utf8'); } catch { /* reported below */ }
    const all = new Set([...src.matchAll(/<section class="layer[^"]*" id="layer-(\d+)"/g)].map(m => Number(m[1])));
    const bonus = new Set([...src.matchAll(/<section class="layer[^"]*\bbonus\b[^"]*" id="layer-(\d+)"/g)].map(m => Number(m[1])));
    return (pageLayers[slug] = { all, bonus });
  };
  let threads = 0, texts = 0, free = 0, links = 0;
  for (const s of sets) {
    const mod = Number(s.moduleNum);
    for (const e of (Array.isArray(s.songThread) ? s.songThread : [])) {
      if (!e || !e.journey || e.layer == null) continue;
      const slug = String(e.journey).replace(/^tabs\//, '').replace(/\.html$/, '');
      const L = layersOf(slug);
      threads++;
      if (!L.all.size) { flag(`${s.id}: songThread names ${e.journey} — no such Journey page (or it has no layers)`); continue; }
      if (e.bonus) {
        if (!L.bonus.has(Number(e.layer))) flag(`${s.id}: songThread marks "${slug}" layer ${e.layer} as bonus, but that page's bonus layers are ${[...L.bonus].join(', ') || 'none'}`);
      } else {
        const want = (JL[slug] || {})[mod];
        if (Number(e.layer) !== want) flag(`${s.id} (Module ${mod}): songThread says "${slug}" layer ${e.layer}, but Module ${mod} is Layer ${want ?? '—'} on that page (JOURNEY_LAYERS) — the "About this set" link opens the wrong layer`);
      }
    }
  }
  // RULE X (+ "Layer N of 5" in every module), on comment-stripped source.
  const LAYER_REF_RE = /(\b(?:revisit|back to|vuelve(?: a)?)(?: (?:the|la|el))? )?\b(?:Layer|Capa) (\d+)( (?:of|de) 5\b)?/gi;
  for (const file of MODULE_FILES) {
    const mod = Number(file.match(/\d+/)[0]);
    let src;
    try { src = stripJsComments(readFileSync(join(ROOT, file), 'utf8')); } catch { continue; }
    const lineOf = lineLookup(src);
    for (const m of src.matchAll(LAYER_REF_RE)) {
      const n = Number(m[2]), ofFive = !!m[3], back = m[1] ? m[1].trim() : '';
      if (ofFive) texts++;
      else if (mod <= 5 && n <= 5) free++;
      else continue;              // a bonus layer, or a free-form number in Modules 6+: RULE Y's
      if (n === mod || (back && n < mod)) continue;
      flag(`${file}:${lineOf(m.index)}: "${m[0].trim()}" — a Module ${mod} set builds Layer ${mod}; ${back
        ? `"${back}" only excuses an EARLIER layer (a revisit points back, never forward)`
        : 'say "revisit" if it points back on purpose'}`);
    }
    for (const m of src.matchAll(/tabs\/([a-z0-9-]+)\.html#layer-(\d+)/g)) {
      links++;
      const L = layersOf(m[1]);
      if (!L.all.has(Number(m[2]))) flag(`${file}:${lineOf(m.index)}: links ${m[0]} — that page has layers ${[...L.all].join(', ') || 'none'}`);
    }
  }
  let manifest = [];
  try { manifest = vm.runInContext('MODULE_MANIFEST', ctx) || []; } catch { /* flagged below */ }
  const modName = {};
  for (const m of manifest) modName[Number(m.num)] = String(m.name || '');
  let tied = 0;
  const skillLayer = {};   // slug -> { skill word -> layer number }, from the page's own headings
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let src;
    try { src = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    const re = /<span class="layer-num"[^>]*>(\d+)<\/span><span class="layer-title"[^>]*>([^<]*)<\/span><span class="layer-unit"[^>]*>Module (\d+)<\/span>/g;
    for (const m of src.matchAll(re)) {
      const word = LAYER_SKILL_WORDS.find(w => m[2].includes(w));
      if (!word) continue;
      tied++;
      const mod = Number(m[3]);
      if (!(modName[mod] || '').includes(word)) {
        const owner = Object.keys(modName).find(k => modName[k].includes(word));
        flag(`${file}: Layer ${m[1]} "${m[2].replace(/&nbsp;.*$/, '').trim()}" says Module ${mod}, but Module ${mod} is "${modName[mod] || '?'}"${owner ? ` — ${word} is Module ${owner}` : ''} (MODULE_MANIFEST)`);
      }
    }
    // RULE Y's map reads markup inside a title too (tags dropped), so it
    // never loses a layer the pinned count above is there to notice.
    const slug = file.replace(/^tabs\//, '').replace(/\.html$/, ''), map = {};
    for (const m of src.matchAll(/<span class="layer-num"[^>]*>(\d+)<\/span>\s*<span class="layer-title"[^>]*>((?:(?!<\/span>)[\s\S])*)<\/span>/g)) {
      const word = LAYER_SKILL_WORDS.find(w => m[2].replace(/<[^>]*>/g, '').includes(w));
      if (word) map[word] = Number(m[1]);
    }
    for (const w of LAYER_SKILL_WORDS) if (map[w] == null) flag(`${file}: no layer title names "${w}" — RULE Y cannot tell which layer a "${w}" cue points to`);
    skillLayer[slug] = map;
  }
  if (!tied) flag('1ab2 matched no core layer title to a module — it cannot see what it is supposed to guard');
  else if (tied !== CORE_LAYER_TITLES) flag(`1ab2 read ${tied} core layer titles (Power Chords / Pentatonic / Open Chords), expected ${CORE_LAYER_TITLES} (3 × 6 pages) — a title with markup inside it is invisible to this check; if a page or skill layer was genuinely added or removed, update CORE_LAYER_TITLES`);
  if (!threads) flag('1ab2 found no songThread entry with a layer — it cannot see what it is supposed to guard');
  if (!texts) flag('1ab2 found no "Layer N of 5" text in the module files — it cannot see what it is supposed to guard');

  // RULE Y
  let cued = 0;
  const wantFor = (slug, skill) => {
    if (slug && skillLayer[slug]) return new Set([skillLayer[slug][skill]]);
    return new Set(Object.values(skillLayer).map(m => m[skill]).filter(v => v != null));
  };
  const judge = (where, slug, hit) => {
    cued++;
    const want = wantFor(slug, hit.skill);
    if (hit.nums.some(n => want.has(n))) return;
    flag(`${where}: "${hit.raw}" sits next to "${hit.word}", but ${hit.skill} is Layer ${[...want].join('/') || '—'} on ${slug ? `tabs/${slug}.html` : 'the Journey pages'} (read from the layer titles) — "…${hit.ctx}…"`);
  };
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    const slug = file.replace(/^tabs\//, '').replace(/\.html$/, '');
    raw = blankHtmlComments(raw).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, m => m.replace(/[^\n]/g, ' '));
    const lineAt = lineLookup(raw);
    // Song-anatomy rows: a cue in the description must be among the listed layers.
    for (const row of raw.matchAll(/<div class="anatomy-row">([\s\S]*?)<\/div>/g)) {
      const d = row[1].match(/<span data-es="([^"]*)">([\s\S]*?)<\/span>/);
      const l = row[1].match(/<span class="an-layers" data-es="([^"]*)">([\s\S]*?)<\/span>/);
      if (!d || !l) { flag(`${file}:${lineAt(row.index)}: an anatomy row 1ab2 cannot read (description or an-layers span missing)`); continue; }
      for (const [desc, list, lang] of [[decodeHtmlEntities(d[1]), decodeHtmlEntities(l[1]), 'es'], [d[2], decodeHtmlEntities(l[2]), 'en']]) {
        const nums = (list.match(/\d+/g) || []).map(Number);
        for (const cue of LAYER_CUES) {
          for (const c of desc.matchAll(cue.re)) {
            judge(`${file}:${lineAt(row.index)} (anatomy row${lang === 'es' ? ', es' : ''})`, slug,
              { raw: list.replace(/<[^>]*>/g, '').replace(/&middot;/g, '·').trim(), nums, skill: cue.skill, word: c[0], ctx: desc.replace(/<[^>]*>/g, '').trim() });
          }
        }
      }
    }
    const body = raw.replace(/<div class="anatomy-row">[\s\S]*?<\/div>/g, m => m.replace(/[^\n]/g, ' '));
    for (const m of body.matchAll(/\bdata-es="([^"]*)"/g)) {
      for (const hit of layerCueMentions(maskLayerHtml(decodeHtmlEntities(m[1])))) judge(`${file}:${lineAt(m.index)} (es)`, slug, hit);
    }
    const en = maskLayerHtml(body.replace(/\bdata-es="[^"]*"/g, m => m.replace(/[^\n]/g, ' ')));
    for (const hit of layerCueMentions(en)) judge(`${file}:${lineAt(hit.at)}`, slug, hit);
  }
  for (const file of [...MODULE_FILES, 'class-activities.js', 'i18n.js', 'app.js']) {
    let src;
    try { src = stripJsComments(siteText(file, ROOT)); } catch { continue; }
    const lineOf = lineLookup(src);
    for (let i = 0; i < src.length; ) {
      if (!isQuote(src[i])) { i++; continue; }
      const { text, end } = readJsString(src, i);
      if (/\b(?:Layer|Capa)s? \d/i.test(text)) {
        const link = text.match(/tabs\/([a-z0-9-]+)\.html/);
        for (const hit of layerCueMentions(maskLayerHtml(decodeHtmlEntities(text)))) judge(`${file}:${lineOf(i)}`, link ? link[1] : null, hit);
      }
      i = end;
    }
  }
  if (!cued) flag('1ab2 RULE Y tied no "Layer N" to a skill cue anywhere — it cannot see what it is supposed to guard');
  if (bad === 0) ok(`${threads} songThread layers, ${texts} "Layer N of 5" mentions, ${free} other Module 1–5 layer numbers and ${links} #layer-N links in the module files name the right Journey layer; ${tied} core layer titles (pinned) sit on the module that teaches them; ${cued} layer numbers next to a skill cue name the layer with that skill`);
}

/* ════════════════════════════════════════════════════════════════════
   1ac. visibleSteps/visibleSections ACTUALLY USED — the render-time-hiding
   helpers (Today-first work order, Phase 3) are only as good as every place
   that used to iterate `.sections`/`.steps` raw switching over to them. This
   can't prove NO raw iteration slipped back in (that needs a real parser),
   but it proves the positive: each function below still calls
   visibleSteps(/visibleSections( at least once. A regression that deletes
   the call — the shape a careless revert takes — fails here even though a
   narrower "no raw .sections./.steps." scan would also flag ordinary
   presence checks (`if (stn.sections)`) as false positives.
   HONEST LIMIT: doesn't catch a raw iteration added ALONGSIDE a leftover,
   unrelated call to the helper elsewhere in the same function.
   ════════════════════════════════════════════════════════════════════ */
const VISIBLE_HELPER_CALLERS = [
  { file: 'app.js', fn: 'resumeLessonCounts' },
  // buildLesson() was split into parts (2026-12-03, todo.md 2c): each part that walks the ladder's steps is listed.
  { file: 'app.js', fn: 'lessonLadderHtml' },
  { file: 'app.js', fn: 'lessonStepCounts' },
  { file: 'app.js', fn: 'lessonPartStepCounts' },
  { file: 'app.js', fn: 'lessonJourneyReadyByPart' },
  { file: 'app.js', fn: 'buildSearchIndex' },
  { file: 'app.js', fn: 'moduleStepsFlat' },   // Daily 5 candidates — a retired section's step must never be dealt
  { file: 'app.js', fn: 'skillTaughtStation' }, // checklist "Show me where" — a hidden step must not be the place it points
  // The teacher's response audit walks ALL storage sections on purpose
  // (retired prompts still hold real answers) — so it must call
  // storageSections(, and must NOT be narrowed back to visibleSections(.
  { file: 'teacher.js', fn: 'setShortResponses', helper: 'storageSections', forbid: 'visibleSections' },
];
function checkVisibleHelperUsage() {
  head('1ac. Section/step counters call visibleSteps()/visibleSections()');
  let bad = 0;
  for (const { file, fn } of VISIBLE_HELPER_CALLERS) {
    let src;
    try { src = siteText(file, ROOT); } catch { err(`${file} unreadable — 1ac cannot check ${fn}()`); TALLY.problems++; bad++; continue; }
    const decls = topLevelFunctionDecls(src).filter(d => d.name === fn);
    if (!decls.length) { err(`${file}: no top-level function '${fn}' found — 1ac's whitelist is stale`); TALLY.problems++; bad++; continue; }
    /* 2026-10-12, two blind spots closed together:
       · Comments are blanked — a leftover `// visibleSteps(` note kept a
         reverted function green.
       · The body runs from the declaration to its OWN closing brace, which
         this codebase writes flush at column 0 (the convention
         topLevelFunctionDecls relies on). functionBodyAt's brace count is
         not used: a nested template literal (`${a ? `x` : ''}`) reads to it
         as the end of the outer one, and it returned only the first 181 of
         buildLesson's 454 lines (2026-10-12) — green solely because they
         open with a comment naming visibleSteps(. */
    const from = decls[0].index, close = src.slice(from).search(/\n\}/);
    const body = stripJsComments(close < 0 ? src.slice(from) : src.slice(from, from + close + 2));
    const { helper, forbid } = VISIBLE_HELPER_CALLERS.find(c => c.file === file && c.fn === fn);
    const want = helper ? new RegExp(`\\b${helper}\\s*\\(`) : /\bvisible(Steps|Sections)\s*\(/;
    if (!want.test(body)) {
      err(`${file}: ${fn}() no longer calls ${helper ? helper + '(' : 'visibleSteps(/visibleSections('} — ${helper ? 'retired prompts would vanish from the audit' : 'a hidden step or section would count again'}`);
      TALLY.problems++; bad++;
    }
    if (forbid && new RegExp(`\\b${forbid}\\s*\\(`).test(body)) {
      err(`${file}: ${fn}() calls ${forbid}( — this audit must walk every storage section, not just the rendered ones`);
      TALLY.problems++; bad++;
    }
  }
  if (bad === 0) ok(`${VISIBLE_HELPER_CALLERS.length} section/step counters all call visibleSteps()/visibleSections()`);
}

/* ════════════════════════════════════════════════════════════════════
   1aa. GATE-SAFE NAV — the activity gate (app.js applyActivityGate,
   Today-first work order, Phase 1) hides every rail .nav-btn except In class
   while it's on (Live quiz lost its rail button 2026-09-29). The CSS that does it keys off
   data-gate="hide" (styles.css body.ca-gated [data-gate="hide"]), not a
   hand-kept id list — so a new nav item with no data-gate attribute at all
   would silently leak past the gate, reachable while the rest of the site
   is supposed to be blocked. Every .nav-btn must carry data-gate="keep" or
   data-gate="hide" so there is no third, unguarded state.
   ════════════════════════════════════════════════════════════════════ */
function checkGateSafeNav() {
  head('1aa. Gate-safe nav — every rail .nav-btn is tagged keep/hide');
  let bad = 0, total = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let src;
  try { src = readFileSync(join(ROOT, 'index.html'), 'utf8'); }
  catch { flag('index.html unreadable — 1aa cannot check this'); return; }
  src.split('\n').forEach((line, li) => {
    for (const m of line.matchAll(/<button\b[^>]*\bclass="[^"]*\bnav-btn\b[^"]*"[^>]*>/g)) {
      total++;
      if (!/\bdata-gate="(?:keep|hide)"/.test(m[0]))
        flag(`index.html:${li + 1}: a .nav-btn with no data-gate="keep"/"hide" — the activity gate hides nav items by this attribute, not a hand-kept id list, so a new one with none of it would leak straight past the gate. "${m[0].slice(0, 90)}…"`);
    }
  });
  if (!total) { flag('index.html: no .nav-btn found at all — 1aa cannot see what it is supposed to guard'); return; }
  if (bad === 0) ok(`${total} rail nav buttons all carry data-gate="keep"/"hide"`);
}

export { checkFigureDimensions, checkOrphanAssets, checkJourneyTabCards, checkTabAsciiAlignment,
  checkTabAsciiEnglish, checkJourneyLayers, checkSkillJourneyLinks, checkModuleJourneyLayers,
  checkVisibleHelperUsage, checkGateSafeNav };
